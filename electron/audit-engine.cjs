// Self-contained site audit & live telemetry collector script for Electron WebContentsView.
// Zero external dependencies. Safe against cross-origin errors and opaque responses.

function getCollectorBootstrapScript() {
  return `(() => {
    if (window.__rustnetAuditHooked) return;
    window.__rustnetAuditHooked = true;

    const MAX_ERRORS = 100;
    const MAX_NET = 150;
    const state = (window.__rustnetAuditState = {
      errors: [],
      network: [],
    });

    const nowTime = () => {
      const d = new Date();
      return d.toTimeString().slice(0, 8);
    };

    const pushError = (item) => {
      state.errors.unshift({ ...item, timestamp: nowTime() });
      if (state.errors.length > MAX_ERRORS) state.errors.length = MAX_ERRORS;
    };

    const pushNet = (item) => {
      state.network.unshift({ ...item, timestamp: nowTime() });
      if (state.network.length > MAX_NET) state.network.length = MAX_NET;
    };

    const isExtErr = (v) => /(chrome|moz|safari-web|edge)-extension:\\/\\//i.test(String(v || ''));

    window.addEventListener('error', (ev) => {
      if (isExtErr(ev && ev.filename) || isExtErr(ev && ev.error && ev.error.stack)) return;
      const msg = ev && ev.message ? String(ev.message) : 'Runtime script error';
      const src = ev && ev.filename ? String(ev.filename) + (ev.lineno ? ':' + ev.lineno : '') : '';
      pushError({ kind: 'error', message: msg, source: src });
    });

    window.addEventListener('unhandledrejection', (ev) => {
      const reason = ev && ev.reason;
      if (isExtErr(reason && reason.stack) || isExtErr(reason)) return;
      const msg = reason && reason.message ? String(reason.message) : String(reason || 'Unhandled rejection');
      pushError({ kind: 'unhandledrejection', message: msg });
    });

    // Wrap window.fetch safely (handles getter-only descriptors)
    try {
      const desc = Object.getOwnPropertyDescriptor(window, 'fetch');
      const canOverride = !desc || desc.writable || desc.configurable;
      if (canOverride && typeof window.fetch === 'function') {
        const origFetch = window.fetch.bind(window);
        const wrappedFetch = async function (...args) {
          const start = performance.now();
          const req = args[0];
          const init = args[1] || {};
          const url = typeof req === 'string' ? req : (req && req.url) ? String(req.url) : '';
          const method = String((init && init.method) || (req && req.method) || 'GET').toUpperCase();
          try {
            const res = await origFetch(...args);
            const durationMs = Math.round(performance.now() - start);
            let payloadBytes = Number(res.headers && res.headers.get ? res.headers.get('content-length') : 0) || 0;
            if (!payloadBytes && res.clone && res.status !== 204 && res.type !== 'opaque') {
              res.clone().text().then((txt) => {
                const entry = state.network.find((n) => n.url === url && n.method === method && !n.payloadBytes);
                if (entry && txt) entry.payloadBytes = txt.length;
              }).catch(() => {});
            }
            pushNet({
              kind: 'fetch',
              url,
              method,
              status: res.status || 0,
              ok: Boolean(res.ok),
              durationMs,
              payloadBytes,
            });
            if (res.status >= 400) {
              pushError({ kind: 'fetch', message: method + ' ' + url + ' → ' + res.status, source: url, status: res.status });
            }
            return res;
          } catch (err) {
            const durationMs = Math.round(performance.now() - start);
            const msg = String((err && err.message) || err || 'Network error');
            pushNet({
              kind: 'fetch',
              url,
              method,
              status: 0,
              ok: false,
              durationMs,
              payloadBytes: 0,
              error: msg,
            });
            pushError({ kind: 'fetch', message: method + ' ' + url + ' → ' + msg, source: url, status: 0 });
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
    } catch {}

    // Wrap XMLHttpRequest
    if (typeof window.XMLHttpRequest === 'function') {
      const origOpen = XMLHttpRequest.prototype.open;
      const origSend = XMLHttpRequest.prototype.send;
      XMLHttpRequest.prototype.open = function (method, url, ...rest) {
        this.__rnMeta = { method: String(method || 'GET').toUpperCase(), url: String(url || ''), start: 0 };
        return origOpen.call(this, method, url, ...rest);
      };
      XMLHttpRequest.prototype.send = function (...args) {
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
            } catch {}
            pushNet({
              kind: 'xhr',
              url: meta.url,
              method: meta.method,
              status,
              ok: status >= 200 && status < 400,
              durationMs,
              payloadBytes,
            });
            if (status === 0 || status >= 400) {
              pushError({
                kind: 'xhr',
                message: meta.method + ' ' + meta.url + ' → ' + (status || 'Network error'),
                source: meta.url,
                status,
              });
            }
          });
        }
        return origSend.apply(this, args);
      };
    }
  })();`;
}

function getOverflowCheckScript() {
  return `(() => {
    const innerWidth = window.innerWidth || document.documentElement.clientWidth || 0;
    const scrollWidth = document.documentElement ? document.documentElement.scrollWidth : innerWidth;
    const selOf = (el) => {
      if (!el || !el.tagName) return 'el';
      let s = el.tagName.toLowerCase();
      if (el.id) s += '#' + el.id;
      else if (el.className && typeof el.className === 'string') {
        const cls = el.className.trim().split(/\\s+/).filter(Boolean).slice(0, 2);
        if (cls.length) s += '.' + cls.join('.');
      }
      return s;
    };
    const overflow = [];
    const seen = new Set();
    const all = document.querySelectorAll('body *');
    for (const el of all) {
      if (overflow.length >= 40) break;
      const tag = el.tagName.toLowerCase();
      if (tag === 'script' || tag === 'style' || tag === 'noscript' || tag === 'meta' || tag === 'link') continue;
      const cs = getComputedStyle(el);
      if (cs.display === 'none' || cs.visibility === 'hidden' || Number(cs.opacity) === 0) continue;
      const rect = el.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) continue;
      if (rect.right > innerWidth + 2) {
        const selector = selOf(el);
        const key = selector + ':' + Math.round(rect.right);
        if (seen.has(key)) continue;
        seen.add(key);
        const overflowPx = Math.round(rect.right - innerWidth);
        overflow.push({
          selector,
          label: (el.innerText || el.getAttribute('aria-label') || selector).trim().slice(0, 48),
          detail: 'right ' + Math.round(rect.right) + 'px > viewport ' + innerWidth + 'px (+' + overflowPx + 'px)',
          rightPx: Math.round(rect.right),
          overflowPx,
          viewportWidth: innerWidth,
        });
      }
    }
    return { innerWidth, scrollWidth, overflow };
  })();`;
}

function getAuditScript() {
  return `(() => {
    const state = window.__rustnetAuditState || { errors: [], network: [] };
    const innerWidth = window.innerWidth || document.documentElement.clientWidth || 0;
    const scrollWidth = document.documentElement ? document.documentElement.scrollWidth : innerWidth;

    const selOf = (el) => {
      if (!el || !el.tagName) return 'el';
      let s = el.tagName.toLowerCase();
      if (el.id) s += '#' + el.id;
      else if (el.className && typeof el.className === 'string') {
        const cls = el.className.trim().split(/\\s+/).filter(Boolean).slice(0, 2);
        if (cls.length) s += '.' + cls.join('.');
      }
      return s;
    };

    const isVisible = (el) => {
      if (!el || el.nodeType !== 1) return false;
      const cs = getComputedStyle(el);
      if (cs.display === 'none' || cs.visibility === 'hidden' || Number(cs.opacity) === 0) return false;
      const r = el.getBoundingClientRect();
      return r.width > 0 && r.height > 0;
    };

    const parseRgba = (str) => {
      const m = String(str || '').match(/rgba?\\((\\d+),\\s*(\\d+),\\s*(\\d+)(?:,\\s*([\\d.]+))?\\)/i);
      if (!m) return null;
      return { r: Number(m[1]), g: Number(m[2]), b: Number(m[3]), a: m[4] === undefined ? 1 : Number(m[4]) };
    };

    const lum = ({ r, g, b }) => {
      const f = (c) => {
        const s = c / 255;
        return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
      };
      return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
    };

    const contrastRatio = (c1, c2) => {
      const l1 = lum(c1);
      const l2 = lum(c2);
      const hi = Math.max(l1, l2);
      const lo = Math.min(l1, l2);
      return Number(((hi + 0.05) / (lo + 0.05)).toFixed(2));
    };

    const getEffectiveBg = (el) => {
      let cur = el;
      while (cur && cur.nodeType === 1) {
        const c = parseRgba(getComputedStyle(cur).backgroundColor);
        if (c && c.a > 0.15) return c;
        cur = cur.parentElement;
      }
      return { r: 255, g: 255, b: 255, a: 1 };
    };

    const byteLen = (s) => {
      try { return new Blob([String(s || '')]).size; } catch { return String(s || '').length; }
    };

    // 1. Broken / incomplete elements
    const buttons = [];
    for (const btn of document.querySelectorAll('button')) {
      if (buttons.length >= 40) break;
      if (btn.disabled) continue;
      const type = (btn.getAttribute('type') || 'submit').toLowerCase();
      const form = btn.closest('form');
      const hasInline = Boolean(btn.getAttribute('onclick') || btn.onclick);
      const hasFormHandler = Boolean(form && (form.getAttribute('action') || form.getAttribute('onsubmit') || form.onsubmit));
      const hasReactHandler = Object.keys(btn).some((k) => k.startsWith('__reactProps') && typeof btn[k]?.onClick === 'function');
      if (!hasInline && !hasReactHandler && !(type === 'submit' && hasFormHandler)) {
        buttons.push({
          selector: selOf(btn),
          label: (btn.innerText || btn.getAttribute('aria-label') || 'button').trim().slice(0, 48),
          detail: 'No onclick handler or active form action detected',
        });
      }
    }

    const links = [];
    for (const a of document.querySelectorAll('a')) {
      if (links.length >= 40) break;
      const href = a.getAttribute('href');
      if (href === '' || href === '#' || href === 'javascript:void(0)' || href === 'javascript:;') {
        links.push({
          selector: selOf(a),
          label: (a.innerText || a.getAttribute('aria-label') || 'a').trim().slice(0, 48),
          detail: 'href="' + (href ?? '') + '"',
        });
      }
    }

    const images = [];
    for (const img of document.querySelectorAll('img')) {
      if (images.length >= 40) break;
      if (img.complete && img.naturalWidth === 0) {
        images.push({
          selector: selOf(img),
          label: (img.alt || img.getAttribute('src') || 'img').slice(0, 48),
          detail: 'complete=true, naturalWidth=0 (' + (img.getAttribute('src') || 'no src').slice(0, 70) + ')',
        });
      }
    }

    const forms = [];
    for (const f of document.querySelectorAll('form')) {
      if (forms.length >= 30) break;
      const hasAction = Boolean((f.getAttribute('action') || '').trim());
      const hasSubmit = Boolean(f.getAttribute('onsubmit') || f.onsubmit);
      const hasReactSubmit = Object.keys(f).some((k) => k.startsWith('__reactProps') && typeof f[k]?.onSubmit === 'function');
      if (!hasAction && !hasSubmit && !hasReactSubmit) {
        forms.push({
          selector: selOf(f),
          label: f.id || f.getAttribute('name') || 'form',
          detail: 'Missing action attribute and onsubmit handler',
        });
      }
    }

    // 2. Modals & hidden controls
    const modals = [];
    for (const m of document.querySelectorAll('[role="dialog"], [aria-modal="true"], .modal')) {
      if (modals.length >= 25) break;
      const closeBtn = m.querySelector('[data-dismiss], .close, [aria-label*="close" i], [aria-label*="cerrar" i], [title*="close" i], [title*="cerrar" i]');
      const id = m.id;
      const hasTrigger = id
        ? Boolean(document.querySelector('[aria-controls="' + id + '"], [data-target="#' + id + '"], [data-bs-target="#' + id + '"], a[href="#' + id + '"]'))
        : false;
      if (!closeBtn || (!isVisible(m) && !hasTrigger)) {
        const missing = [];
        if (!closeBtn) missing.push('missing close button');
        if (!isVisible(m) && !hasTrigger) missing.push('no visible trigger associated');
        modals.push({
          selector: selOf(m),
          label: (m.getAttribute('aria-label') || m.id || 'dialog').slice(0, 48),
          detail: missing.join(' · '),
        });
      }
    }

    // 4. Accessibility & layout
    const unlabeledInputs = [];
    for (const inp of document.querySelectorAll('input, select, textarea')) {
      if (unlabeledInputs.length >= 40) break;
      const t = (inp.getAttribute('type') || '').toLowerCase();
      if (t === 'hidden' || t === 'submit' || t === 'button' || t === 'reset') continue;
      const id = inp.id;
      const hasForLabel = id ? Boolean(document.querySelector('label[for="' + id + '"]')) : false;
      const hasParentLabel = Boolean(inp.closest('label'));
      const hasAria = Boolean((inp.getAttribute('aria-label') || '').trim() || (inp.getAttribute('aria-labelledby') || '').trim());
      const hasPh = Boolean((inp.getAttribute('placeholder') || '').trim());
      if (!hasForLabel && !hasParentLabel && !hasAria && !hasPh) {
        unlabeledInputs.push({
          selector: selOf(inp),
          label: inp.getAttribute('name') || inp.id || inp.tagName.toLowerCase(),
          detail: 'Missing <label for>, aria-label, and placeholder',
        });
      }
    }

    const overflow = [];
    const ovSeen = new Set();
    for (const el of document.querySelectorAll('body *')) {
      if (overflow.length >= 40) break;
      const tag = el.tagName.toLowerCase();
      if (tag === 'script' || tag === 'style' || tag === 'noscript') continue;
      if (!isVisible(el)) continue;
      const rect = el.getBoundingClientRect();
      if (rect.right > innerWidth + 2) {
        const selector = selOf(el);
        const key = selector + ':' + Math.round(rect.right);
        if (ovSeen.has(key)) continue;
        ovSeen.add(key);
        const overflowPx = Math.round(rect.right - innerWidth);
        overflow.push({
          selector,
          label: (el.innerText || el.getAttribute('aria-label') || selector).trim().slice(0, 48),
          detail: 'right ' + Math.round(rect.right) + 'px > ' + innerWidth + 'px (+' + overflowPx + 'px)',
          rightPx: Math.round(rect.right),
          overflowPx,
          viewportWidth: innerWidth,
        });
      }
    }

    const smallText = [];
    const lowContrast = [];
    for (const el of document.querySelectorAll('p, span, a, button, label, li, td, th, h1, h2, h3, h4, h5, h6')) {
      if (smallText.length >= 30 && lowContrast.length >= 30) break;
      if (!isVisible(el)) continue;
      const directText = Array.from(el.childNodes)
        .filter((n) => n.nodeType === 3)
        .map((n) => (n.textContent || '').trim())
        .join(' ')
        .trim();
      if (directText.length < 2) continue;
      const cs = getComputedStyle(el);
      const fs = parseFloat(cs.fontSize) || 14;
      if (fs < 11 && smallText.length < 30) {
        smallText.push({
          selector: selOf(el),
          label: directText.slice(0, 40),
          detail: 'font-size: ' + fs.toFixed(1) + 'px (< 11px)',
        });
      }
      if (lowContrast.length < 30) {
        const fg = parseRgba(cs.color);
        const bg = getEffectiveBg(el);
        if (fg && bg && fg.a > 0.2) {
          const ratio = contrastRatio(fg, bg);
          const isLarge = fs >= 18 || (fs >= 14 && Number(cs.fontWeight) >= 700);
          const required = isLarge ? 3.0 : 4.5;
          if (ratio < required) {
            lowContrast.push({
              selector: selOf(el),
              label: directText.slice(0, 40),
              detail: ratio + ':1 (min ' + required + ':1)',
              ratio,
              required,
              fg: cs.color,
              bg: 'rgb(' + bg.r + ', ' + bg.g + ', ' + bg.b + ')',
            });
          }
        }
      }
    }

    // 6. Performance / Web Vitals
    let domContentLoadedMs = 0;
    let loadMs = 0;
    try {
      const nav = performance.getEntriesByType('navigation')[0];
      if (nav) {
        domContentLoadedMs = Math.round(nav.domContentLoadedEventEnd || nav.domInteractive || 0);
        loadMs = Math.round(nav.loadEventEnd || nav.duration || 0);
      } else if (performance.timing) {
        const base = performance.timing.navigationStart || 0;
        domContentLoadedMs = Math.max(0, Math.round((performance.timing.domContentLoadedEventEnd || 0) - base));
        loadMs = Math.max(0, Math.round((performance.timing.loadEventEnd || 0) - base));
      }
    } catch {}

    const domNodes = document.querySelectorAll('*').length;
    const blockingHeadScripts = [];
    for (const s of document.querySelectorAll('head script[src]')) {
      if (!s.async && !s.defer && s.type !== 'module') {
        blockingHeadScripts.push({
          selector: 'head > script',
          label: (s.getAttribute('src') || '').slice(0, 60),
          detail: 'Render-blocking script in <head> (missing async/defer)',
        });
      }
    }

    const heavyResources = [];
    try {
      const resEntries = performance.getEntriesByType('resource') || [];
      for (const r of resEntries) {
        const sizeBytes = r.transferSize || r.encodedBodySize || r.decodedBodySize || 0;
        if (sizeBytes > 500 * 1024) {
          heavyResources.push({
            name: String(r.name || '').slice(0, 90),
            initiatorType: String(r.initiatorType || 'other'),
            sizeBytes,
            durationMs: Math.round(r.duration || 0),
          });
        }
      }
      heavyResources.sort((a, b) => b.sizeBytes - a.sizeBytes);
    } catch {}

    // 7. Storage Inspector
    const readStorage = (store) => {
      const items = [];
      let totalBytes = 0;
      try {
        for (let i = 0; i < store.length; i++) {
          const key = store.key(i) || '';
          const val = store.getItem(key) || '';
          const sizeBytes = byteLen(key) + byteLen(val);
          totalBytes += sizeBytes;
          if (items.length < 50) {
            items.push({ key, sizeBytes, preview: val.slice(0, 80) });
          }
        }
      } catch {}
      items.sort((a, b) => b.sizeBytes - a.sizeBytes);
      return { count: items.length, totalBytes, items };
    };

    const cookieItems = [];
    let cookieBytes = 0;
    try {
      const raw = document.cookie || '';
      if (raw.trim()) {
        for (const part of raw.split(';')) {
          const idx = part.indexOf('=');
          const key = (idx >= 0 ? part.slice(0, idx) : part).trim();
          const val = (idx >= 0 ? part.slice(idx + 1) : '').trim();
          const sizeBytes = byteLen(key) + byteLen(val);
          cookieBytes += sizeBytes;
          cookieItems.push({ key, sizeBytes, preview: val.slice(0, 80) });
        }
      }
    } catch {}

    // 9. SEO & Metadata
    const title = (document.title || '').trim();
    const titleLength = title.length;
    const titleOk = titleLength >= 10 && titleLength <= 65;
    const metaDescEl = document.querySelector('meta[name="description"]');
    const metaDescription = metaDescEl ? (metaDescEl.getAttribute('content') || '').trim() : '';
    const h1Els = Array.from(document.querySelectorAll('h1'));
    const h1Texts = h1Els.map((h) => (h.innerText || '').trim().slice(0, 60)).filter(Boolean);
    const imagesWithoutAlt = [];
    for (const img of document.querySelectorAll('img')) {
      if (imagesWithoutAlt.length >= 40) break;
      const alt = img.getAttribute('alt');
      if (alt === null || alt.trim() === '') {
        imagesWithoutAlt.push({
          selector: selOf(img),
          label: (img.getAttribute('src') || 'img').slice(0, 60),
          detail: alt === null ? 'Missing alt attribute' : 'Empty alt=""',
        });
      }
    }
    const getOg = (prop) => {
      const el = document.querySelector('meta[property="' + prop + '"]');
      return el ? (el.getAttribute('content') || '').trim() : '';
    };

    // 10. WIP / Placeholder text detector
    const wipRe = /\\b(TODO|FIXME|WIP|undefined|NaN)\\b|Lorem ipsum|\\[object Object\\]/g;
    const wipText = [];
    try {
      const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT, {
        acceptNode(node) {
          const parent = node.parentElement;
          if (!parent) return NodeFilter.FILTER_REJECT;
          const tag = parent.tagName.toLowerCase();
          if (tag === 'script' || tag === 'style' || tag === 'noscript' || tag === 'textarea') return NodeFilter.FILTER_REJECT;
          if (!isVisible(parent)) return NodeFilter.FILTER_REJECT;
          return (node.textContent || '').trim() ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_REJECT;
        },
      });
      let n;
      while ((n = walker.nextNode()) && wipText.length < 40) {
        const text = (n.textContent || '').trim();
        wipRe.lastIndex = 0;
        const m = wipRe.exec(text);
        if (m) {
          wipText.push({
            token: m[0],
            snippet: text.slice(0, 80),
            selector: selOf(n.parentElement),
          });
        }
      }
    } catch {}

    // 11. Downloadable Media Detector (MP4/WebM/M3U8 videos, YouTube streams, embedded players & images)
    const videoMap = new Map();
    const imageMap = new Map();
    const videoExtRe = /\\.(mp4|webm|m4v|mov|ogv|mkv|m3u8|mpd)(\\?|#|$)|\\/videoplayback(\\?|\\/|$)|\\/hls\\/|\\/playlist\\.(m3u8|mpd)|\\/master\\.(m3u8|mpd)|mime=video|mime%3Dvideo/i;
    const imageExtRe = /\\.(png|jpe?g|webp|gif|avif|svg)(\\?|#|$)/i;
    const embedRe = /(jkanime\\.net\\/(um|c|jk|jkplayer)|streamwish|filemoon|mp4upload|doodstream|dood\\.|voe\\.sx|streamtape|mixdrop|ok\\.ru\\/videoembed|vidhide|luluvdo|yourupload|uqload|mega\\.nz\\/embed|youtube\\.com\\/embed|youtube-nocookie\\.com\\/embed|player\\.vimeo\\.com|dailymotion\\.com\\/embed)/i;

    const absUrl = (raw) => {
      if (!raw || typeof raw !== 'string') return '';
      const trimmed = raw.trim();
      if (!trimmed || trimmed.startsWith('blob:')) return '';
      if (trimmed.startsWith('data:image/')) return trimmed.length > 180 ? trimmed : '';
      try {
        const u = new URL(trimmed, location.href);
        if (u.protocol === 'http:' || u.protocol === 'https:') return u.toString();
      } catch {}
      return '';
    };

    const guessName = (rawUrl, fallback) => {
      if (rawUrl.startsWith('data:image/')) {
        const m = rawUrl.match(/^data:image\\/([a-z0-9+]+)/i);
        return fallback + '.' + ((m && m[1]) ? m[1].replace('svg+xml', 'svg') : 'png');
      }
      try {
        const p = new URL(rawUrl).pathname;
        const base = p.split('/').filter(Boolean).pop() || fallback;
        return decodeURIComponent(base).slice(0, 80);
      } catch {
        return fallback;
      }
    };

    const guessFmt = (rawUrl, fallback) => {
      if (rawUrl.startsWith('data:image/')) {
        const m = rawUrl.match(/^data:image\\/([a-z0-9+]+)/i);
        return m ? m[1].replace('svg+xml', 'svg').toUpperCase() : fallback;
      }
      const m = rawUrl.match(/\\.(mp4|webm|m4v|mov|ogv|mkv|m3u8|mpd|png|jpe?g|webp|gif|avif|svg)(\\?|#|$)/i);
      if (m) return m[1].toUpperCase().replace('JPEG', 'JPG');
      if (/m3u8|\\/hls\\//i.test(rawUrl)) return 'M3U8';
      if (/videoplayback|mime=video|mime%3Dvideo/i.test(rawUrl)) return 'MP4';
      return fallback;
    };

    const sanitizeFile = (s) => String(s || 'video').replace(/[\\\\/:*?"<>|]+/g, ' ').replace(/\\s+/g, ' ').trim().slice(0, 64) || 'video';

    const addVideo = (rawUrl, source, sizeBytes, dimensions, isEmbed, opts) => {
      const url = absUrl(rawUrl);
      if (!url || videoMap.has(url) || videoMap.size >= 45) return;
      if (url.includes('googlevideo.com') && /mime(=|%3D)audio/i.test(url)) return;
      const o = opts || {};
      videoMap.set(url, {
        kind: 'video',
        url,
        filename: o.filename || guessName(url, isEmbed ? 'reproductor-' + (videoMap.size + 1) : 'video-' + (videoMap.size + 1) + '.mp4'),
        format: o.format || (isEmbed ? 'EMBED' : guessFmt(url, 'MP4')),
        source,
        sizeBytes: sizeBytes || undefined,
        dimensions: dimensions || undefined,
        isEmbed: Boolean(isEmbed),
        referer: o.referer || undefined,
        note: o.note || undefined,
      });
    };

    const addImage = (rawUrl, source, sizeBytes, dimensions) => {
      const url = absUrl(rawUrl);
      if (!url || imageMap.has(url) || imageMap.size >= 80) return;
      imageMap.set(url, {
        kind: 'image',
        url,
        filename: guessName(url, 'image-' + (imageMap.size + 1)),
        format: guessFmt(url, 'IMG'),
        source,
        sizeBytes: sizeBytes || undefined,
        dimensions: dimensions || undefined,
      });
    };

    // Dedicated YouTube extractor (reads live playerResponse from SPA player, cache, SSR object, or script)
    const extractYouTubeMedia = () => {
      const h = location.hostname.toLowerCase();
      if (!(h === 'youtube.com' || h.endsWith('.youtube.com') || h.endsWith('.youtube-nocookie.com'))) return;
      let vidId = '';
      try {
        const u = new URL(location.href);
        vidId = u.searchParams.get('v') || '';
        if (!vidId) {
          const m = u.pathname.match(/^\\/(shorts|embed|live)\\/([a-zA-Z0-9_-]{6,})/);
          if (m) vidId = m[2];
        }
      } catch {}

      let pr = null;
      const candidates = [];
      try {
        const mp = document.querySelector('#movie_player');
        if (mp && typeof mp.getPlayerResponse === 'function') candidates.push(mp.getPlayerResponse());
      } catch {}
      if (window.__rustnetYtPlayerData) candidates.push(window.__rustnetYtPlayerData);
      if (window.ytInitialPlayerResponse) candidates.push(window.ytInitialPlayerResponse);
      for (const c of candidates) {
        if (c && c.videoDetails && (!vidId || c.videoDetails.videoId === vidId)) {
          pr = c;
          break;
        }
      }
      if (!pr && vidId) {
        for (const sc of document.querySelectorAll('script')) {
          const txt = sc.textContent || '';
          if (txt.includes('ytInitialPlayerResponse') && txt.includes(vidId)) {
            const m = txt.match(/ytInitialPlayerResponse\\s*=\\s*(\\{[\\s\\S]*?\\});/);
            if (m) {
              try {
                const parsed = JSON.parse(m[1]);
                if (parsed && parsed.videoDetails && parsed.videoDetails.videoId === vidId) {
                  pr = parsed;
                  break;
                }
              } catch {}
            }
          }
        }
      }

      if (!vidId && pr && pr.videoDetails && pr.videoDetails.videoId) {
        vidId = pr.videoDetails.videoId;
      }
      if (!vidId && !pr) return;

      const vd = (pr && pr.videoDetails) || {};
      const cleanTitle = sanitizeFile(vd.title || document.title.replace(/\\s*-\\s*YouTube$/i, '') || ('youtube-' + (vidId || 'video')));
      const sd = (pr && pr.streamingData) || {};
      let addedDirect = 0;

      if (sd.hlsManifestUrl) {
        addVideo(sd.hlsManifestUrl, 'youtube', 0, 'LIVE', false, {
          filename: cleanTitle + '.m3u8',
          format: 'M3U8',
          referer: 'https://www.youtube.com/',
        });
        addedDirect++;
      }

      if (Array.isArray(sd.formats)) {
        for (const f of sd.formats) {
          if (f && f.url) {
            const ext = /webm/i.test(f.mimeType || '') ? 'webm' : 'mp4';
            const q = f.qualityLabel || (f.height ? f.height + 'p' : '');
            const dims = f.width && f.height ? f.width + '×' + f.height : (q || undefined);
            addVideo(f.url, 'youtube', Number(f.contentLength || 0) || 0, dims, false, {
              filename: cleanTitle + (q ? ' (' + q + ')' : '') + '.' + ext,
              format: ext.toUpperCase(),
              referer: 'https://www.youtube.com/',
              note: 'Stream directo con audio y video (el enlace puede caducar en unos minutos).',
            });
            addedDirect++;
          }
        }
      }

      if (Array.isArray(sd.adaptiveFormats)) {
        const seenQ = new Set();
        const videos = sd.adaptiveFormats
          .filter((f) => f && f.url && /^video\\//i.test(f.mimeType || ''))
          .sort((a, b) => (b.height || 0) - (a.height || 0));
        for (const f of videos) {
          const q = f.qualityLabel || (f.height ? f.height + 'p' : '');
          const ext = /webm/i.test(f.mimeType || '') ? 'webm' : 'mp4';
          const key = q + '-' + ext;
          if (seenQ.has(key) || seenQ.size >= 4) continue;
          seenQ.add(key);
          const dims = f.width && f.height ? f.width + '×' + f.height : (q || undefined);
          addVideo(f.url, 'youtube', Number(f.contentLength || 0) || 0, dims, false, {
            filename: cleanTitle + (q ? ' (' + q + ' video)' : '') + '.' + ext,
            format: ext.toUpperCase(),
            referer: 'https://www.youtube.com/',
            note: 'Pista HD de solo video (sin audio). Para video + audio usá el enlace de YouTube con yt-dlp.',
          });
          addedDirect++;
        }
      }

      if (vidId) {
        const watchUrl = 'https://www.youtube.com/watch?v=' + vidId;
        addVideo(watchUrl, 'youtube', 0, undefined, true, {
          filename: cleanTitle,
          format: 'YOUTUBE',
          note: addedDirect > 0
            ? 'Enlace principal del video (pulsá "Descargar video" para video + audio en máxima calidad).'
            : 'YouTube cifra la descarga directa (SABR). Pulsá "Descargar video" en PC: RustNet prepara el motor automáticamente sin usar CMD.',
        });
      }
      if (vd.thumbnail && Array.isArray(vd.thumbnail.thumbnails) && vd.thumbnail.thumbnails.length > 0) {
        const best = vd.thumbnail.thumbnails[vd.thumbnail.thumbnails.length - 1];
        if (best && best.url) addImage(best.url, 'dom', 0, best.width && best.height ? best.width + '×' + best.height : undefined);
      }
    };

    extractYouTubeMedia();

    const scanVideosInDoc = (doc) => {
      for (const v of doc.querySelectorAll('video')) {
        const dims = v.videoWidth && v.videoHeight ? v.videoWidth + '×' + v.videoHeight : undefined;
        if (v.currentSrc) addVideo(v.currentSrc, 'dom', 0, dims);
        if (v.getAttribute('src')) addVideo(v.getAttribute('src'), 'dom', 0, dims);
        if (v.getAttribute('poster')) addImage(v.getAttribute('poster'), 'dom');
        for (const s of v.querySelectorAll('source[src]')) {
          addVideo(s.getAttribute('src'), 'dom', 0, dims);
        }
      }
      for (const a of doc.querySelectorAll('a[href]')) {
        const h = a.getAttribute('href') || '';
        if (videoExtRe.test(h)) addVideo(h, 'dom');
      }
    };

    scanVideosInDoc(document);

    // Scan embedded player iframes & same-origin iframe documents
    for (const frame of document.querySelectorAll('iframe[src]')) {
      const src = frame.getAttribute('src') || '';
      if (embedRe.test(src)) {
        addVideo(src, 'embed', 0, undefined, true);
      }
      try {
        if (frame.contentDocument) scanVideosInDoc(frame.contentDocument);
      } catch {}
    }

    for (const img of document.querySelectorAll('img')) {
      if (img.naturalWidth > 0 && img.naturalHeight > 0 && img.naturalWidth < 32 && img.naturalHeight < 32) continue;
      const dims = img.naturalWidth && img.naturalHeight ? img.naturalWidth + '×' + img.naturalHeight : undefined;
      const src = img.currentSrc || img.getAttribute('src') || img.getAttribute('data-src') || '';
      if (src) addImage(src, 'dom', 0, dims);
    }

    for (const el of document.querySelectorAll('[style*="background-image"]')) {
      const bg = getComputedStyle(el).backgroundImage || '';
      const m = bg.match(/url\\(["']?([^"')]+)["']?\\)/i);
      if (m && m[1]) addImage(m[1], 'dom');
    }

    try {
      const entries = performance.getEntriesByType('resource') || [];
      for (const r of entries) {
        const name = String(r.name || '');
        const size = r.transferSize || r.encodedBodySize || r.decodedBodySize || 0;
        if (videoExtRe.test(name) || r.initiatorType === 'video') {
          addVideo(name, 'performance', size);
        } else if (imageExtRe.test(name) || (r.initiatorType === 'img' && size > 1500)) {
          addImage(name, 'performance', size);
        }
      }
    } catch {}

    for (const n of state.network) {
      if (!n || !n.url) continue;
      if (videoExtRe.test(n.url)) addVideo(n.url, 'network', n.payloadBytes);
      else if (imageExtRe.test(n.url)) addImage(n.url, 'network', n.payloadBytes);
    }

    // Score calculation (0 - 100)
    const penalties =
      Math.min(20, buttons.length * 2 + links.length * 2 + images.length * 6 + forms.length * 3) +
      Math.min(10, modals.length * 4) +
      Math.min(20, state.errors.length * 4) +
      Math.min(18, unlabeledInputs.length * 3 + overflow.length * 4 + smallText.length + lowContrast.length) +
      Math.min(10, blockingHeadScripts.length * 3 + heavyResources.length * 3) +
      Math.min(12, (!titleOk ? 4 : 0) + (!metaDescription ? 3 : 0) + (h1Els.length !== 1 ? 3 : 0) + (imagesWithoutAlt.length > 0 ? 2 : 0)) +
      Math.min(10, wipText.length * 2);
    const score = Math.max(0, Math.min(100, Math.round(100 - penalties)));

    return {
      url: location.href,
      title,
      timestamp: new Date().toLocaleTimeString(),
      innerWidth,
      scrollWidth,
      score,
      broken: { buttons, links, images, forms },
      modals,
      runtimeErrors: state.errors.slice(0, 60),
      accessibility: { unlabeledInputs, overflow, smallText, lowContrast },
      network: state.network.slice(0, 80),
      performance: { domContentLoadedMs, loadMs, domNodes, blockingHeadScripts, heavyResources },
      storage: {
        localStorage: readStorage(window.localStorage),
        sessionStorage: readStorage(window.sessionStorage),
        cookies: { count: cookieItems.length, totalBytes: cookieBytes, items: cookieItems },
      },
      seo: {
        title,
        titleLength,
        titleOk,
        metaDescription,
        hasMetaDescription: Boolean(metaDescription),
        h1Count: h1Els.length,
        h1Texts,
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
  })();`;
}

module.exports = {
  getCollectorBootstrapScript,
  getOverflowCheckScript,
  getAuditScript,
};
