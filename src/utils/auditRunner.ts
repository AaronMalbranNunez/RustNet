import type {
  AuditContrastIssue,
  AuditElementIssue,
  AuditHeavyResource,
  AuditMediaItem,
  AuditNetworkEntry,
  AuditOverflowIssue,
  AuditRuntimeError,
  AuditStorageEntry,
  AuditViewportPreset,
  AuditWipMatch,
  SiteAuditReport,
} from '../types/audit';

interface LocalTelemetry {
  errors: AuditRuntimeError[];
  network: AuditNetworkEntry[];
}

declare global {
  interface Window {
    __rustnetLocalAuditHooked?: boolean;
    __rustnetLocalAuditState?: LocalTelemetry;
  }
}

function nowTime(): string {
  return new Date().toTimeString().slice(0, 8);
}

function byteLen(s: string): number {
  try {
    return new Blob([s]).size;
  } catch {
    return s.length;
  }
}

function selOf(el: Element | null): string {
  if (!el || !el.tagName) return 'el';
  let s = el.tagName.toLowerCase();
  if (el.id) s += `#${el.id}`;
  else if (typeof el.className === 'string') {
    const cls = el.className.trim().split(/\s+/).filter(Boolean).slice(0, 2);
    if (cls.length) s += `.${cls.join('.')}`;
  }
  return s;
}

function isVisible(el: Element | null): boolean {
  if (!el || el.nodeType !== 1) return false;
  const cs = getComputedStyle(el);
  if (cs.display === 'none' || cs.visibility === 'hidden' || Number(cs.opacity) === 0) return false;
  const r = el.getBoundingClientRect();
  return r.width > 0 && r.height > 0;
}

function parseRgba(str: string): { r: number; g: number; b: number; a: number } | null {
  const m = str.match(/rgba?\((\d+),\s*(\d+),\s*(\d+)(?:,\s*([\d.]+))?\)/i);
  if (!m) return null;
  return { r: Number(m[1]), g: Number(m[2]), b: Number(m[3]), a: m[4] === undefined ? 1 : Number(m[4]) };
}

function lum(c: { r: number; g: number; b: number }): number {
  const f = (v: number) => {
    const s = v / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  };
  return 0.2126 * f(c.r) + 0.7152 * f(c.g) + 0.0722 * f(c.b);
}

function contrastRatio(c1: { r: number; g: number; b: number }, c2: { r: number; g: number; b: number }): number {
  const l1 = lum(c1);
  const l2 = lum(c2);
  return Number(((Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05)).toFixed(2));
}

function getEffectiveBg(el: Element): { r: number; g: number; b: number; a: number } {
  let cur: Element | null = el;
  while (cur) {
    const c = parseRgba(getComputedStyle(cur).backgroundColor);
    if (c && c.a > 0.15) return c;
    cur = cur.parentElement;
  }
  return { r: 255, g: 255, b: 255, a: 1 };
}

export function installLocalAuditCollectors(): void {
  if (typeof window === 'undefined' || window.__rustnetLocalAuditHooked) return;
  window.__rustnetLocalAuditHooked = true;

  const state: LocalTelemetry = { errors: [], network: [] };
  window.__rustnetLocalAuditState = state;

  const pushError = (item: Omit<AuditRuntimeError, 'timestamp'>) => {
    state.errors.unshift({ ...item, timestamp: nowTime() });
    if (state.errors.length > 80) state.errors.length = 80;
  };
  const pushNet = (item: Omit<AuditNetworkEntry, 'timestamp'>) => {
    state.network.unshift({ ...item, timestamp: nowTime() });
    if (state.network.length > 120) state.network.length = 120;
  };

  const isExtensionSource = (val: string) => /^(chrome|moz|safari-web|edge)-extension:\/\//i.test(val) || /(chrome|moz|safari-web|edge)-extension:\/\//i.test(val);

  window.addEventListener('error', (ev) => {
    if (isExtensionSource(ev.filename || '') || isExtensionSource(String(ev.error?.stack || ''))) return;
    pushError({
      kind: 'error',
      message: ev.message || 'Runtime error',
      source: ev.filename ? `${ev.filename}:${ev.lineno}` : undefined,
    });
  });

  window.addEventListener('unhandledrejection', (ev) => {
    const reason = ev.reason as { message?: string; stack?: string } | undefined;
    if (isExtensionSource(String(reason?.stack || '')) || isExtensionSource(String(ev.reason || ''))) return;
    pushError({
      kind: 'unhandledrejection',
      message: reason?.message || String(ev.reason || 'Unhandled rejection'),
    });
  });

  try {
    const desc = Object.getOwnPropertyDescriptor(window, 'fetch');
    const canOverride = !desc || desc.writable || desc.configurable;
    if (canOverride && typeof window.fetch === 'function') {
      const origFetch = window.fetch.bind(window);
      const wrappedFetch: typeof window.fetch = async (input: RequestInfo | URL, init?: RequestInit) => {
        const start = performance.now();
        const url = typeof input === 'string' ? input : input instanceof URL ? input.toString() : input.url;
        const method = String(init?.method || (typeof input === 'object' && 'method' in input ? input.method : 'GET')).toUpperCase();
        try {
          const res = await origFetch(input, init);
          const durationMs = Math.round(performance.now() - start);
          const payloadBytes = Number(res.headers.get('content-length')) || 0;
          pushNet({ kind: 'fetch', url, method, status: res.status, ok: res.ok, durationMs, payloadBytes });
          if (res.status >= 400) {
            pushError({ kind: 'fetch', message: `${method} ${url} → ${res.status}`, source: url, status: res.status });
          }
          return res;
        } catch (err) {
          const durationMs = Math.round(performance.now() - start);
          const msg = err instanceof Error ? err.message : String(err);
          pushNet({ kind: 'fetch', url, method, status: 0, ok: false, durationMs, payloadBytes: 0, error: msg });
          pushError({ kind: 'fetch', message: `${method} ${url} → ${msg}`, source: url, status: 0 });
          throw err;
        }
      };

      if (desc && !desc.writable && desc.configurable) {
        Object.defineProperty(window, 'fetch', {
          value: wrappedFetch,
          configurable: true,
          writable: true,
          enumerable: Boolean(desc.enumerable),
        });
      } else {
        window.fetch = wrappedFetch;
      }
    }
  } catch {
    // Environment locks window.fetch as read-only; keep other collectors running safely.
  }

  // Fallback / complementary XMLHttpRequest capture
  try {
    if (typeof window.XMLHttpRequest === 'function') {
      const origOpen = XMLHttpRequest.prototype.open;
      const origSend = XMLHttpRequest.prototype.send;
      XMLHttpRequest.prototype.open = function (this: XMLHttpRequest & { __rnMeta?: { method: string; url: string; start: number } }, method: string, url: string | URL, ...rest: unknown[]) {
        this.__rnMeta = { method: String(method || 'GET').toUpperCase(), url: String(url || ''), start: 0 };
        return (origOpen as (...a: unknown[]) => void).call(this, method, url, ...rest);
      };
      XMLHttpRequest.prototype.send = function (this: XMLHttpRequest & { __rnMeta?: { method: string; url: string; start: number } }, ...args: Parameters<XMLHttpRequest['send']>) {
        const meta = this.__rnMeta;
        if (meta) {
          meta.start = performance.now();
          this.addEventListener('loadend', () => {
            const durationMs = Math.round(performance.now() - meta.start);
            const status = this.status || 0;
            let payloadBytes = 0;
            try {
              const cl = this.getResponseHeader('content-length');
              payloadBytes = cl ? Number(cl) || 0 : (typeof this.responseText === 'string' ? this.responseText.length : 0);
            } catch {
              // ignore restricted headers
            }
            pushNet({ kind: 'xhr', url: meta.url, method: meta.method, status, ok: status >= 200 && status < 400, durationMs, payloadBytes });
            if (status === 0 || status >= 400) {
              pushError({ kind: 'xhr', message: `${meta.method} ${meta.url} → ${status || 'Network error'}`, source: meta.url, status });
            }
          });
        }
        return origSend.apply(this, args);
      };
    }
  } catch {
    // ignore if XHR cannot be wrapped
  }
}

export function checkLocalOverflow(viewportPreset: AuditViewportPreset): {
  innerWidth: number;
  scrollWidth: number;
  overflow: AuditOverflowIssue[];
} {
  const innerWidth = window.innerWidth || document.documentElement.clientWidth || 0;
  const scrollWidth = document.documentElement.scrollWidth;
  const effectiveWidth = viewportPreset === 'auto' ? innerWidth : Math.min(viewportPreset, innerWidth);
  const overflow: AuditOverflowIssue[] = [];
  const seen = new Set<string>();

  for (const el of Array.from(document.querySelectorAll('main *'))) {
    if (overflow.length >= 40) break;
    const tag = el.tagName.toLowerCase();
    if (tag === 'script' || tag === 'style' || tag === 'noscript') continue;
    if (!isVisible(el)) continue;
    const rect = el.getBoundingClientRect();
    if (rect.right > effectiveWidth + 2) {
      const selector = selOf(el);
      const key = `${selector}:${Math.round(rect.right)}`;
      if (seen.has(key)) continue;
      seen.add(key);
      const overflowPx = Math.round(rect.right - effectiveWidth);
      overflow.push({
        selector,
        label: ((el as HTMLElement).innerText || el.getAttribute('aria-label') || selector).trim().slice(0, 48),
        detail: `right ${Math.round(rect.right)}px > ${effectiveWidth}px (+${overflowPx}px)`,
        rightPx: Math.round(rect.right),
        overflowPx,
        viewportWidth: effectiveWidth,
      });
    }
  }
  return { innerWidth: effectiveWidth, scrollWidth, overflow };
}

export function runLocalPageAudit(sourceTabId: string, viewportPreset: AuditViewportPreset): SiteAuditReport {
  const state = window.__rustnetLocalAuditState || { errors: [], network: [] };
  const root = document.querySelector('main') || document.body;
  const ov = checkLocalOverflow(viewportPreset);

  const buttons: AuditElementIssue[] = [];
  for (const btn of Array.from(root.querySelectorAll('button'))) {
    if (buttons.length >= 30) break;
    if ((btn as HTMLButtonElement).disabled) continue;
    const type = (btn.getAttribute('type') || 'submit').toLowerCase();
    const form = btn.closest('form');
    const hasInline = Boolean(btn.getAttribute('onclick') || (btn as HTMLButtonElement).onclick);
    const hasReact = Object.keys(btn).some((k) => k.startsWith('__reactProps') && typeof (btn as unknown as Record<string, { onClick?: unknown }>)[k]?.onClick === 'function');
    const hasForm = Boolean(form && (form.getAttribute('action') || form.getAttribute('onsubmit')));
    if (!hasInline && !hasReact && !(type === 'submit' && hasForm)) {
      buttons.push({
        selector: selOf(btn),
        label: (btn.innerText || btn.getAttribute('aria-label') || 'button').trim().slice(0, 48),
        detail: 'Sin manejador onclick ni formulario activo',
      });
    }
  }

  const links: AuditElementIssue[] = [];
  for (const a of Array.from(root.querySelectorAll('a'))) {
    if (links.length >= 30) break;
    const href = a.getAttribute('href');
    if (href === '' || href === '#' || href === 'javascript:void(0)') {
      links.push({
        selector: selOf(a),
        label: (a.innerText || a.getAttribute('aria-label') || 'a').trim().slice(0, 48),
        detail: `href="${href ?? ''}"`,
      });
    }
  }

  const images: AuditElementIssue[] = [];
  for (const img of Array.from(root.querySelectorAll('img'))) {
    if (images.length >= 30) break;
    if (img.complete && img.naturalWidth === 0) {
      images.push({
        selector: selOf(img),
        label: (img.alt || img.getAttribute('src') || 'img').slice(0, 48),
        detail: `naturalWidth=0 (${(img.getAttribute('src') || 'sin src').slice(0, 60)})`,
      });
    }
  }

  const forms: AuditElementIssue[] = [];
  for (const f of Array.from(root.querySelectorAll('form'))) {
    if (forms.length >= 20) break;
    const hasAction = Boolean((f.getAttribute('action') || '').trim());
    const hasSubmit = Boolean(f.getAttribute('onsubmit'));
    const hasReact = Object.keys(f).some((k) => k.startsWith('__reactProps') && typeof (f as unknown as Record<string, { onSubmit?: unknown }>)[k]?.onSubmit === 'function');
    if (!hasAction && !hasSubmit && !hasReact) {
      forms.push({
        selector: selOf(f),
        label: f.id || f.getAttribute('name') || 'form',
        detail: 'Sin action ni onsubmit',
      });
    }
  }

  const modals: AuditElementIssue[] = [];
  for (const m of Array.from(document.querySelectorAll('[role="dialog"], [aria-modal="true"], .modal'))) {
    const closeBtn = m.querySelector('[data-dismiss], .close, [aria-label*="close" i], [aria-label*="cerrar" i]');
    if (!closeBtn) {
      modals.push({
        selector: selOf(m),
        label: m.getAttribute('aria-label') || m.id || 'dialog',
        detail: 'Sin botón de cierre detectable',
      });
    }
  }

  const unlabeledInputs: AuditElementIssue[] = [];
  for (const inp of Array.from(root.querySelectorAll('input, select, textarea'))) {
    const type = (inp.getAttribute('type') || '').toLowerCase();
    if (['hidden', 'submit', 'button', 'reset'].includes(type)) continue;
    const id = inp.id;
    const hasFor = id ? Boolean(document.querySelector(`label[for="${id}"]`)) : false;
    const hasWrap = Boolean(inp.closest('label'));
    const hasAria = Boolean((inp.getAttribute('aria-label') || '').trim());
    const hasPh = Boolean((inp.getAttribute('placeholder') || '').trim());
    if (!hasFor && !hasWrap && !hasAria && !hasPh) {
      unlabeledInputs.push({
        selector: selOf(inp),
        label: inp.getAttribute('name') || inp.id || inp.tagName.toLowerCase(),
        detail: 'Sin label, aria-label ni placeholder',
      });
    }
  }

  const smallText: AuditElementIssue[] = [];
  const lowContrast: AuditContrastIssue[] = [];
  for (const el of Array.from(root.querySelectorAll('p, span, a, button, label, li, h1, h2, h3'))) {
    if (smallText.length >= 25 && lowContrast.length >= 25) break;
    if (!isVisible(el)) continue;
    const directText = Array.from(el.childNodes)
      .filter((n) => n.nodeType === 3)
      .map((n) => (n.textContent || '').trim())
      .join(' ')
      .trim();
    if (directText.length < 2) continue;
    const cs = getComputedStyle(el);
    const fs = parseFloat(cs.fontSize) || 14;
    if (fs < 11 && smallText.length < 25) {
      smallText.push({ selector: selOf(el), label: directText.slice(0, 40), detail: `${fs.toFixed(1)}px (< 11px)` });
    }
    if (lowContrast.length < 25) {
      const fg = parseRgba(cs.color);
      const bg = getEffectiveBg(el);
      if (fg && fg.a > 0.2) {
        const ratio = contrastRatio(fg, bg);
        const required = fs >= 18 || (fs >= 14 && Number(cs.fontWeight) >= 700) ? 3.0 : 4.5;
        if (ratio < required) {
          lowContrast.push({
            selector: selOf(el),
            label: directText.slice(0, 40),
            detail: `${ratio}:1 (mín ${required}:1)`,
            ratio,
            required,
            fg: cs.color,
            bg: `rgb(${bg.r}, ${bg.g}, ${bg.b})`,
          });
        }
      }
    }
  }

  const nav = performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming | undefined;
  const domContentLoadedMs = nav ? Math.round(nav.domContentLoadedEventEnd || nav.domInteractive || 0) : 0;
  const loadMs = nav ? Math.round(nav.loadEventEnd || nav.duration || 0) : 0;
  const domNodes = document.querySelectorAll('*').length;
  const blockingHeadScripts: AuditElementIssue[] = [];
  for (const s of Array.from(document.querySelectorAll('head script[src]'))) {
    const sc = s as HTMLScriptElement;
    if (!sc.async && !sc.defer && sc.type !== 'module') {
      blockingHeadScripts.push({
        selector: 'head > script',
        label: (sc.getAttribute('src') || '').slice(0, 60),
        detail: 'Script bloqueante sin async/defer',
      });
    }
  }
  const heavyResources: AuditHeavyResource[] = [];
  for (const r of performance.getEntriesByType('resource') as PerformanceResourceTiming[]) {
    const sizeBytes = r.transferSize || r.encodedBodySize || r.decodedBodySize || 0;
    if (sizeBytes > 500 * 1024) {
      heavyResources.push({ name: r.name.slice(0, 90), initiatorType: r.initiatorType, sizeBytes, durationMs: Math.round(r.duration) });
    }
  }

  const readStore = (store: Storage): { count: number; totalBytes: number; items: AuditStorageEntry[] } => {
    const items: AuditStorageEntry[] = [];
    let totalBytes = 0;
    for (let i = 0; i < store.length; i++) {
      const key = store.key(i) || '';
      const val = store.getItem(key) || '';
      const sizeBytes = byteLen(key) + byteLen(val);
      totalBytes += sizeBytes;
      items.push({ key, sizeBytes, preview: val.slice(0, 80) });
    }
    items.sort((a, b) => b.sizeBytes - a.sizeBytes);
    return { count: items.length, totalBytes, items: items.slice(0, 50) };
  };

  const cookies: AuditStorageEntry[] = [];
  let cookieBytes = 0;
  if (document.cookie.trim()) {
    for (const part of document.cookie.split(';')) {
      const idx = part.indexOf('=');
      const key = (idx >= 0 ? part.slice(0, idx) : part).trim();
      const val = (idx >= 0 ? part.slice(idx + 1) : '').trim();
      const sizeBytes = byteLen(key) + byteLen(val);
      cookieBytes += sizeBytes;
      cookies.push({ key, sizeBytes, preview: val.slice(0, 80) });
    }
  }

  const title = document.title.trim();
  const titleLength = title.length;
  const titleOk = titleLength >= 10 && titleLength <= 65;
  const metaDescription = (document.querySelector('meta[name="description"]')?.getAttribute('content') || '').trim();
  const h1Els = Array.from(document.querySelectorAll('h1'));
  const imagesWithoutAlt: AuditElementIssue[] = [];
  for (const img of Array.from(root.querySelectorAll('img'))) {
    const alt = img.getAttribute('alt');
    if (alt === null || alt.trim() === '') {
      imagesWithoutAlt.push({
        selector: selOf(img),
        label: (img.getAttribute('src') || 'img').slice(0, 60),
        detail: alt === null ? 'Falta atributo alt' : 'alt="" vacío',
      });
    }
  }
  const getOg = (prop: string) => (document.querySelector(`meta[property="${prop}"]`)?.getAttribute('content') || '').trim();

  const wipRe = /\b(TODO|FIXME|WIP|undefined|NaN)\b|Lorem ipsum|\[object Object\]/g;
  const wipText: AuditWipMatch[] = [];
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  let node: Node | null;
  while ((node = walker.nextNode()) && wipText.length < 30) {
    const parent = node.parentElement;
    if (!parent || ['script', 'style', 'noscript', 'textarea'].includes(parent.tagName.toLowerCase()) || !isVisible(parent)) continue;
    const text = (node.textContent || '').trim();
    if (!text) continue;
    wipRe.lastIndex = 0;
    const match = wipRe.exec(text);
    if (match) {
      wipText.push({ token: match[0], snippet: text.slice(0, 80), selector: selOf(parent) });
    }
  }

  const penalties =
    Math.min(20, buttons.length * 2 + links.length * 2 + images.length * 6 + forms.length * 3) +
    Math.min(10, modals.length * 4) +
    Math.min(20, state.errors.length * 4) +
    Math.min(18, unlabeledInputs.length * 3 + ov.overflow.length * 4 + smallText.length + lowContrast.length) +
    Math.min(10, blockingHeadScripts.length * 3 + heavyResources.length * 3) +
    Math.min(12, (!titleOk ? 4 : 0) + (!metaDescription ? 3 : 0) + (h1Els.length !== 1 ? 3 : 0) + (imagesWithoutAlt.length > 0 ? 2 : 0)) +
    Math.min(10, wipText.length * 2);

  // Downloadable media detector (videos, YouTube streams, embeds & images)
  const videoMap = new Map<string, AuditMediaItem>();
  const imageMap = new Map<string, AuditMediaItem>();
  const videoExtRe = /\.(mp4|webm|m4v|mov|ogv|mkv|m3u8|mpd)(\?|#|$)|\/videoplayback(\?|\/|$)|\/hls\/|\/playlist\.(m3u8|mpd)|\/master\.(m3u8|mpd)|mime=video|mime%3Dvideo/i;
  const imageExtRe = /\.(png|jpe?g|webp|gif|avif|svg)(\?|#|$)/i;
  const embedRe = /(jkanime\.net\/(um|c|jk|jkplayer)|streamwish|filemoon|mp4upload|doodstream|dood\.|voe\.sx|streamtape|mixdrop|ok\.ru\/videoembed|vidhide|luluvdo|yourupload|uqload|mega\.nz\/embed|youtube\.com\/embed|youtube-nocookie\.com\/embed|player\.vimeo\.com|dailymotion\.com\/embed)/i;

  const absUrl = (raw: string | null | undefined): string => {
    if (!raw) return '';
    const t = raw.trim();
    if (!t || t.startsWith('blob:')) return '';
    if (t.startsWith('data:image/')) return t.length > 180 ? t : '';
    try {
      const u = new URL(t, location.href);
      return u.protocol === 'http:' || u.protocol === 'https:' ? u.toString() : '';
    } catch {
      return '';
    }
  };
  const guessName = (url: string, fb: string) => {
    if (url.startsWith('data:image/')) {
      const m = url.match(/^data:image\/([a-z0-9+]+)/i);
      return `${fb}.${m ? m[1].replace('svg+xml', 'svg') : 'png'}`;
    }
    try {
      const base = new URL(url).pathname.split('/').filter(Boolean).pop() || fb;
      return decodeURIComponent(base).slice(0, 80);
    } catch {
      return fb;
    }
  };
  const guessFmt = (url: string, fb: string) => {
    if (url.startsWith('data:image/')) {
      const m = url.match(/^data:image\/([a-z0-9+]+)/i);
      return m ? m[1].replace('svg+xml', 'svg').toUpperCase() : fb;
    }
    const m = url.match(/\.(mp4|webm|m4v|mov|ogv|mkv|m3u8|mpd|png|jpe?g|webp|gif|avif|svg)(\?|#|$)/i);
    if (m) return m[1].toUpperCase().replace('JPEG', 'JPG');
    if (/m3u8|\/hls\//i.test(url)) return 'M3U8';
    if (/videoplayback|mime=video|mime%3Dvideo/i.test(url)) return 'MP4';
    return fb;
  };
  const addVideo = (
    raw: string | null | undefined,
    source: AuditMediaItem['source'],
    sizeBytes?: number,
    dimensions?: string,
    isEmbed?: boolean,
    opts?: { filename?: string; format?: string; note?: string; referer?: string }
  ) => {
    const url = absUrl(raw);
    if (!url || videoMap.has(url) || videoMap.size >= 45) return;
    if (url.includes('googlevideo.com') && /mime(=|%3D)audio/i.test(url)) return;
    if (/googlevideo\.com\/videoplayback/i.test(url)) return;
    videoMap.set(url, {
      kind: 'video',
      url,
      filename: opts?.filename || guessName(url, isEmbed ? `reproductor-${videoMap.size + 1}` : `video-${videoMap.size + 1}.mp4`),
      format: opts?.format || (isEmbed ? 'EMBED' : guessFmt(url, 'MP4')),
      source,
      sizeBytes: sizeBytes || undefined,
      dimensions,
      isEmbed: Boolean(isEmbed),
      referer: opts?.referer,
      note: opts?.note,
    });
  };
  const addImage = (raw: string | null | undefined, source: AuditMediaItem['source'], sizeBytes?: number, dimensions?: string) => {
    const url = absUrl(raw);
    if (!url || imageMap.has(url) || imageMap.size >= 80) return;
    imageMap.set(url, { kind: 'image', url, filename: guessName(url, `image-${imageMap.size + 1}`), format: guessFmt(url, 'IMG'), source, sizeBytes: sizeBytes || undefined, dimensions });
  };

  for (const v of Array.from(root.querySelectorAll('video'))) {
    const dims = v.videoWidth && v.videoHeight ? `${v.videoWidth}×${v.videoHeight}` : undefined;
    if (v.currentSrc) addVideo(v.currentSrc, 'dom', 0, dims);
    if (v.getAttribute('src')) addVideo(v.getAttribute('src'), 'dom', 0, dims);
    if (v.getAttribute('poster')) addImage(v.getAttribute('poster'), 'dom');
    for (const s of Array.from(v.querySelectorAll('source[src]'))) addVideo(s.getAttribute('src'), 'dom', 0, dims);
  }
  for (const a of Array.from(root.querySelectorAll('a[href]'))) {
    if (videoExtRe.test(a.getAttribute('href') || '')) addVideo(a.getAttribute('href'), 'dom');
  }
  for (const frame of Array.from(document.querySelectorAll('iframe[src]'))) {
    const src = frame.getAttribute('src') || '';
    if (embedRe.test(src)) {
      const isYt = /youtube(-nocookie)?\.com\/embed\//i.test(src);
      addVideo(src, isYt ? 'youtube' : 'embed', 0, undefined, true, isYt ? {
        format: 'YOUTUBE',
        note: 'Reproductor incrustado de YouTube. Podés abrirlo o copiar el enlace para yt-dlp.',
      } : undefined);
    }
  }
  for (const img of Array.from(root.querySelectorAll('img'))) {
    if (img.naturalWidth > 0 && img.naturalHeight > 0 && img.naturalWidth < 32 && img.naturalHeight < 32) continue;
    const dims = img.naturalWidth && img.naturalHeight ? `${img.naturalWidth}×${img.naturalHeight}` : undefined;
    addImage(img.currentSrc || img.getAttribute('src'), 'dom', 0, dims);
  }
  for (const r of performance.getEntriesByType('resource') as PerformanceResourceTiming[]) {
    const size = r.transferSize || r.encodedBodySize || r.decodedBodySize || 0;
    if (videoExtRe.test(r.name) || r.initiatorType === 'video') addVideo(r.name, 'performance', size);
    else if (imageExtRe.test(r.name) || (r.initiatorType === 'img' && size > 1500)) addImage(r.name, 'performance', size);
  }

  return {
    url: location.href,
    title,
    timestamp: nowTime(),
    viewportPreset,
    innerWidth: ov.innerWidth,
    scrollWidth: ov.scrollWidth,
    score: Math.max(0, Math.min(100, Math.round(100 - penalties))),
    sourceTabId,
    isDesktopWeb: false,
    broken: { buttons, links, images, forms },
    modals,
    runtimeErrors: state.errors.slice(0, 60),
    accessibility: { unlabeledInputs, overflow: ov.overflow, smallText, lowContrast },
    network: state.network.slice(0, 80),
    performance: { domContentLoadedMs, loadMs, domNodes, blockingHeadScripts, heavyResources },
    storage: {
      localStorage: readStore(window.localStorage),
      sessionStorage: readStore(window.sessionStorage),
      cookies: { count: cookies.length, totalBytes: cookieBytes, items: cookies },
    },
    seo: {
      title,
      titleLength,
      titleOk,
      metaDescription,
      hasMetaDescription: Boolean(metaDescription),
      h1Count: h1Els.length,
      h1Texts: h1Els.map((h) => (h.innerText || '').trim().slice(0, 60)).filter(Boolean),
      imagesWithoutAlt,
      openGraph: {
        title: getOg('og:title'),
        description: getOg('og:description'),
        image: getOg('og:image'),
      },
    },
    wipText,
    media: {
      videos: Array.from(videoMap.values()),
      images: Array.from(imageMap.values()),
    },
  };
}
