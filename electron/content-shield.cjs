// Runs at document_start inside every WebContentsView before site scripts execute.
// Eliminates YouTube's first-load pre-roll ads without requiring a page refresh.
const { ipcRenderer, webFrame } = require('electron');

let shieldsEnabled = true;
let safetyEnabled = true;

function syncMainWorldFlag(enabled) {
  shieldsEnabled = Boolean(enabled);
  try {
    webFrame.executeJavaScript(`window.__rustnetShieldsEnabled = ${shieldsEnabled ? 'true' : 'false'};`);
  } catch {
    // ignore if frame torn down
  }
}

function syncSafetyWorldFlag(enabled) {
  safetyEnabled = Boolean(enabled);
  try {
    webFrame.executeJavaScript(`window.__rustnetSafetyEnabled = ${safetyEnabled ? 'true' : 'false'};`);
  } catch {
    // ignore if frame torn down
  }
}

ipcRenderer.on('rustnet:shields-state', (_event, enabled) => {
  syncMainWorldFlag(enabled);
});

ipcRenderer.on('rustnet:safety-state', (_event, enabled) => {
  syncSafetyWorldFlag(enabled);
});

const host = (typeof location !== 'undefined' && location.hostname) ? location.hostname.toLowerCase() : '';
const proto = (typeof location !== 'undefined' && location.protocol) ? location.protocol : '';
const isHttpPage = proto === 'http:' || proto === 'https:';
const isYouTube = host === 'youtube.com' || host.endsWith('.youtube.com') || host.endsWith('.youtube-nocookie.com');
const isTrustedSearchOrChallenge = /(^|\.)(google\.[a-z.]+|gstatic\.com|recaptcha\.net|googlevideo\.com|accounts\.google\.com|bing\.com|duckduckgo\.com|search\.brave\.com|ecosia\.org|startpage\.com|challenges\.cloudflare\.com|hcaptcha\.com)$/i.test(host);
const isDrmStreamingSite = /(^|\.)(primevideo\.com|primevideo\.tv|amazonvideo\.com|amazon\.[a-z.]+|disneyplus\.com|netflix\.com|max\.com|hbomax\.com|starplus\.com|paramountplus\.com|tv\.apple\.com|hulu\.com|crunchyroll\.com|open\.spotify\.com)$/i.test(host);

// Capture runtime errors and live fetch/XHR network telemetry from document_start (skip on Google/search/captcha & DRM streaming players)
if (isHttpPage && !isTrustedSearchOrChallenge && !isDrmStreamingSite) {
  const auditCollectorScript = `(() => {
    if (window.__rustnetAuditHooked) return;
    window.__rustnetAuditHooked = true;
    const MAX_ERRORS = 100;
    const MAX_NET = 150;
    const state = (window.__rustnetAuditState = { errors: [], network: [] });
    const nowTime = () => new Date().toTimeString().slice(0, 8);
    const pushError = (item) => {
      state.errors.unshift(Object.assign({}, item, { timestamp: nowTime() }));
      if (state.errors.length > MAX_ERRORS) state.errors.length = MAX_ERRORS;
    };
    const pushNet = (item) => {
      state.network.unshift(Object.assign({}, item, { timestamp: nowTime() }));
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
    try {
      const desc = Object.getOwnPropertyDescriptor(window, 'fetch');
      const canOverride = !desc || desc.writable || desc.configurable;
      if (canOverride && typeof window.fetch === 'function') {
        const origFetch = window.fetch.bind(window);
        const wrappedFetch = async function (...args) {
          const start = performance.now();
          const req = args[0];
          const init = args[1] || {};
          const url = typeof req === 'string' ? req : (req && req.url ? String(req.url) : '');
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
            pushNet({ kind: 'fetch', url, method, status: res.status || 0, ok: Boolean(res.ok), durationMs, payloadBytes });
            if (res.status >= 400) {
              pushError({ kind: 'fetch', message: method + ' ' + url + ' -> ' + res.status, source: url, status: res.status });
            }
            return res;
          } catch (err) {
            const durationMs = Math.round(performance.now() - start);
            const msg = String((err && err.message) || err || 'Network error');
            pushNet({ kind: 'fetch', url, method, status: 0, ok: false, durationMs, payloadBytes: 0, error: msg });
            pushError({ kind: 'fetch', message: method + ' ' + url + ' -> ' + msg, source: url, status: 0 });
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
            pushNet({ kind: 'xhr', url: meta.url, method: meta.method, status, ok: status >= 200 && status < 400, durationMs, payloadBytes });
            if (status === 0 || status >= 400) {
              pushError({ kind: 'xhr', message: meta.method + ' ' + meta.url + ' -> ' + (status || 'Network error'), source: meta.url, status });
            }
          });
        }
        return origSend.apply(this, args);
      };
    }
  })();`;
  try {
    webFrame.executeJavaScript(auditCollectorScript);
  } catch {
    // ignore if frame not ready
  }

  // Anti-popunder, rotating ad-script neutralizer & invisible click-hijack overlay killer (JKAnime, Cuevana, etc.)
  const antiPopunderScript = `(() => {
    if (window.__rustnetPopShieldInstalled) return;
    window.__rustnetPopShieldInstalled = true;
    if (window.__rustnetShieldsEnabled === undefined) {
      window.__rustnetShieldsEnabled = true;
    }

    const AD_POP_RE = /(zoneid|zone_id|popunder|clickid|click_id|subid|offer_id|aff_id|adzone|bannerid|afu\\.php|pop\\.php|popads|popcash|adsterra|exoclick|exosrv|realsrv|magsrv|tsyndicate|propellerads|hilltopads|clickadu|clickaine|adcash|galaksion|evadav|monetag|highperformanceformat|highrevenuegate|profitable|bet365|1xbet|caliente\\.mx|stake\\.com|bongacams|stripchat|chaturbate|livejasmin)/i;

    let lastClickedAnchor = null;
    let lastClickAt = 0;

    document.addEventListener('click', (ev) => {
      const target = ev.target && ev.target.closest ? ev.target.closest('a[href]') : null;
      if (target && target.href && /^https?:\\/\\//i.test(target.href)) {
        lastClickedAnchor = target.href;
        lastClickAt = Date.now();
      } else {
        lastClickedAnchor = null;
        lastClickAt = 0;
      }
    }, true);

    const sameBase = (u1, u2) => {
      try {
        const a = new URL(u1).hostname.toLowerCase().split('.').slice(-2).join('.');
        const b = new URL(u2).hostname.toLowerCase().split('.').slice(-2).join('.');
        return a === b;
      } catch {
        return false;
      }
    };

    const makeDummyWin = () => ({
      closed: true,
      focus() {},
      blur() {},
      close() {},
      postMessage() {},
      location: { href: 'about:blank' },
      document: { write() {}, close() {} },
    });

    try {
      const origOpen = window.open;
      window.open = function (url, target, features) {
        if (!window.__rustnetShieldsEnabled) {
          return origOpen ? origOpen.call(window, url, target, features) : null;
        }
        const raw = typeof url === 'string' ? url : '';
        if (!raw || raw === 'about:blank' || AD_POP_RE.test(raw)) {
          return makeDummyWin();
        }
        const resolved = (() => {
          try { return new URL(raw, location.href).href; } catch { return raw; }
        })();
        // Allow same-site popups and genuine clicks on real <a href> links
        const fromRealAnchor = lastClickedAnchor && Date.now() - lastClickAt < 800 && sameBase(resolved, lastClickedAnchor);
        if (!sameBase(resolved, location.href) && !fromRealAnchor) {
          return makeDummyWin();
        }
        return origOpen ? origOpen.call(window, url, target, features) : null;
      };
    } catch {}

    // Safely neutralize common streaming-site popunder loaders
    try {
      const noopObj = new Proxy({}, { get: () => () => {} });
      for (const name of ['aclib', 'popMagic', 'betterJsPop']) {
        if (!(name in window)) {
          Object.defineProperty(window, name, {
            configurable: true,
            get() { return window.__rustnetShieldsEnabled ? noopObj : undefined; },
            set() {},
          });
        }
      }
    } catch {}

    const AD_IFRAME_RE = /(doubleclick|googlesyndication|adnxs|taboola|outbrain|mgid|exoclick|exosrv|realsrv|magsrv|syndication\\.|tsyndicate|trafficjunky|trafficstars|popads|popcash|propellerads|propu\\.sh|monetag|ntfc\\.php|notix|hilltopads|clickadu|adcash|galaksion|adsterra|highperformanceformat|highrevenuegate|profitable|a-ads\\.com|adskeeper|pubfuture|bidgear)/i;
    const AD_LINK_RE = /(bet365|1xbet|caliente\\.mx|codere\\.|stake\\.com|melbet\\.|mostbet\\.|bongacams|stripchat|chaturbate|livejasmin|highperformanceformat|profitablecpmrate|profitablegatecpm|monetag|propu\\.sh|popads|adsterra|exoclick|galaksion)/i;
    const AD_MODAL_TEXT_RE = /(sum[eé]rgete en los juegos|recompensas incre[ií]bles|compite, gana|haga clic en permitir|pulsa permitir|click allow to|tap allow to|press allow to|verify you are human|verify you are not a robot|haz clic en de acuerdo|click agree to continue|su dispositivo est[aá] infectado|ganaste un premio|descarga est[aá] lista|desactiva tu bloqueador)/i;
    const NEGATIVE_BTN_RE = /^(cancelar|bloquear|no gracias|rechazar|ahora no|deny|block|cancel|decline|later)$/i;
    const POSITIVE_BTN_RE = /^(de acuerdo|permitir|aceptar|continuar|jugar|reclamar|allow|agree|accept|continue|ok)$/i;
    const SAFE_MODAL_TEXT_RE = /(cookie|privacidad|privacy|pol[ií]tica|sesi[oó]n|iniciar sesi[oó]n|login|contrase[nñ]a|password|cuenta|account|carrito|pago|comprar|suscri|eliminar|borrar|guardar cambios)/i;

    // Block push notification ad prompts & ad service-worker registrations
    try {
      if (typeof window.Notification === 'function') {
        const origReqPerm = window.Notification.requestPermission;
        window.Notification.requestPermission = function (cb) {
          if (window.__rustnetShieldsEnabled) {
            if (typeof cb === 'function') try { cb('denied'); } catch {}
            return Promise.resolve('denied');
          }
          return origReqPerm ? origReqPerm.apply(window.Notification, arguments) : Promise.resolve('denied');
        };
      }
    } catch {}

    try {
      if (navigator.serviceWorker && typeof navigator.serviceWorker.register === 'function') {
        const origSwReg = navigator.serviceWorker.register.bind(navigator.serviceWorker);
        navigator.serviceWorker.register = function (scriptUrl, options) {
          const s = String(scriptUrl || '');
          if (window.__rustnetShieldsEnabled && (AD_POP_RE.test(s) || /(ntfc|push|zone|monetag|notix|propu)/i.test(s))) {
            return Promise.reject(new DOMException('Blocked by RustNet Shields', 'SecurityError'));
          }
          return origSwReg(scriptUrl, options);
        };
      }
    } catch {}

    // Track Shadow DOM roots so Monetag/PropellerAds shadow-encapsulated push modals cannot hide
    const trackedShadowHosts = new Set();
    try {
      const origAttachShadow = Element.prototype.attachShadow;
      if (typeof origAttachShadow === 'function') {
        Element.prototype.attachShadow = function (init) {
          const sr = origAttachShadow.call(this, init);
          try {
            if (this && sr) {
              this.__rnShadow = sr;
              trackedShadowHosts.add(this);
            }
          } catch {}
          return sr;
        };
      }
    } catch {}

    const isFakeAdModalElement = (el, rootTextSource) => {
      const rawText = (rootTextSource || el.innerText || el.textContent || '').replace(/\\s+/g, ' ').trim();
      const lower = rawText.toLowerCase();
      if (!rawText || rawText.length > 500) return false;
      if (SAFE_MODAL_TEXT_RE.test(lower)) return false;
      if (AD_MODAL_TEXT_RE.test(lower)) return true;

      const btns = Array.from((rootTextSource ? el : el).querySelectorAll('button, a, [role="button"], span, div')).filter((b) => {
        const t = (b.innerText || b.textContent || '').replace(/\\s+/g, ' ').trim();
        return t.length >= 2 && t.length <= 22 && b.children.length === 0;
      });
      let hasNeg = false;
      let hasPos = false;
      for (const b of btns) {
        const t = (b.innerText || b.textContent || '').replace(/\\s+/g, ' ').trim();
        if (NEGATIVE_BTN_RE.test(t)) hasNeg = true;
        if (POSITIVE_BTN_RE.test(t)) hasPos = true;
      }
      return hasNeg && hasPos;
    };

    const removeDimmedBackdrops = () => {
      const vw = window.innerWidth || 1280;
      const vh = window.innerHeight || 720;
      for (const el of document.querySelectorAll('body > div, html > div')) {
        if (el.querySelector('video, input, select, textarea, form, iframe, main, nav, header')) continue;
        const cs = getComputedStyle(el);
        if (cs.position !== 'fixed') continue;
        const z = parseInt(cs.zIndex, 10);
        if (!Number.isFinite(z) || z < 999) continue;
        const r = el.getBoundingClientRect();
        const txt = (el.innerText || '').trim();
        if (r.width >= vw * 0.85 && r.height >= vh * 0.85 && txt.length === 0) {
          el.remove();
        }
      }
    };

    const cleanAds = () => {
      if (!window.__rustnetShieldsEnabled || !document.body) return;
      const vw = window.innerWidth || 1280;
      const vh = window.innerHeight || 720;
      let removedModal = false;

      // Remove ad-network iframes & betting/cam floating links
      for (const frame of document.querySelectorAll('iframe[src]')) {
        if (AD_IFRAME_RE.test(frame.getAttribute('src') || '')) {
          frame.remove();
        }
      }

      // Check Shadow DOM hosts injected dynamically by Monetag / PropellerAds / Galaksion
      for (const hostEl of Array.from(trackedShadowHosts)) {
        if (!hostEl.isConnected) {
          trackedShadowHosts.delete(hostEl);
          continue;
        }
        const sr = hostEl.__rnShadow;
        if (!sr) continue;
        const srText = (sr.textContent || '').replace(/\\s+/g, ' ').trim();
        const srBtns = Array.from(sr.querySelectorAll('button, a, [role="button"], div, span'));
        let hasNeg = false;
        let hasPos = false;
        for (const b of srBtns) {
          const t = (b.textContent || '').replace(/\\s+/g, ' ').trim();
          if (t.length >= 2 && t.length <= 22 && b.children.length === 0) {
            if (NEGATIVE_BTN_RE.test(t)) hasNeg = true;
            if (POSITIVE_BTN_RE.test(t)) hasPos = true;
          }
        }
        const lower = srText.toLowerCase();
        if (!SAFE_MODAL_TEXT_RE.test(lower) && (AD_MODAL_TEXT_RE.test(lower) || (hasNeg && hasPos))) {
          hostEl.remove();
          trackedShadowHosts.delete(hostEl);
          removedModal = true;
        }
      }

      // Remove invisible click-hijack overlays & opaque fake system/game/push modal overlays
      for (const el of document.querySelectorAll('div, aside, section, dialog, a, ins')) {
        if (el.closest('header, nav, main, form')) continue;
        const cs = getComputedStyle(el);
        if (cs.position !== 'fixed' && cs.position !== 'absolute') continue;
        const z = parseInt(cs.zIndex, 10);
        if (!Number.isFinite(z) || z < 50) continue;
        const r = el.getBoundingClientRect();
        if (r.width <= 0 || r.height <= 0) continue;
        if (el.querySelector('video, input, select, textarea, form')) continue;

        // 1) Fake prompt modal (e.g. Monetag games/push dialog with Cancelar / De acuerdo)
        if (z >= 100 && cs.position === 'fixed' && isFakeAdModalElement(el)) {
          el.remove();
          removedModal = true;
          continue;
        }

        // 2) Small floating corner In-Page Push card with third-party/ad link
        if (z >= 9999 && cs.position === 'fixed' && r.width <= 460 && r.height <= 240 && !el.querySelector('iframe')) {
          const a = el.tagName === 'A' ? el : el.querySelector('a[href]');
          const href = a ? (a.getAttribute('href') || '') : '';
          if (href && (AD_LINK_RE.test(href) || (/^https?:\\/\\//i.test(href) && !sameBase(href, location.href)))) {
            el.remove();
            continue;
          }
        }

        // 3) Fullscreen invisible click-hijack layer or betting link overlay
        if (r.width < vw * 0.55 || r.height < vh * 0.55) continue;
        if (el.querySelector('iframe')) continue;

        const isTransparent =
          Number(cs.opacity) < 0.08 ||
          cs.backgroundColor === 'rgba(0, 0, 0, 0)' ||
          cs.backgroundColor === 'transparent';
        const textLen = (el.innerText || '').trim().length;
        if (isTransparent && textLen < 20) {
          el.remove();
          continue;
        }
        const a = el.tagName === 'A' ? el : el.querySelector('a[href]');
        if (a && AD_LINK_RE.test(a.getAttribute('href') || '')) {
          el.remove();
        }
      }

      if (removedModal) {
        removeDimmedBackdrops();
      }
    };

    const startClean = () => {
      if (window.__rustnetCleanObserver) return;
      const target = document.documentElement || document.body;
      if (!target) return;
      const obs = new MutationObserver(() => cleanAds());
      obs.observe(target, { childList: true, subtree: true });
      window.__rustnetCleanObserver = obs;
      window.setInterval(cleanAds, 350);
      cleanAds();
    };

    if (document.documentElement) {
      startClean();
    } else {
      document.addEventListener('DOMContentLoaded', startClean, { once: true });
    }
  })();`;

  try {
    webFrame.executeJavaScript(antiPopunderScript);
  } catch {
    // ignore if frame not ready
  }
}

if (isYouTube) {
  // Inject into the page's MAIN world immediately at document_start
  const ytMainWorldScript = `(() => {
    if (window.__rustnetYtEarlyPatch) return;
    window.__rustnetYtEarlyPatch = true;
    if (window.__rustnetShieldsEnabled === undefined) {
      window.__rustnetShieldsEnabled = true;
    }

    const AD_ARRAY_KEYS = ['adPlacements', 'playerAds', 'adSlots'];
    const AD_DEL_KEYS = ['adBreakHeartbeatParams', 'adBreakParams', 'adParams', 'adRequestConfig'];

    function stripAds(obj, depth) {
      if (!window.__rustnetShieldsEnabled || !obj || typeof obj !== 'object') return obj;
      const d = depth || 0;
      if (d > 6) return obj;
      try {
        if (Array.isArray(obj)) {
          for (let i = 0; i < obj.length && i < 60; i++) {
            if (obj[i] && typeof obj[i] === 'object') stripAds(obj[i], d + 1);
          }
          return obj;
        }
        for (let i = 0; i < AD_ARRAY_KEYS.length; i++) {
          const k = AD_ARRAY_KEYS[i];
          if (k in obj) obj[k] = [];
        }
        for (let i = 0; i < AD_DEL_KEYS.length; i++) {
          const k = AD_DEL_KEYS[i];
          if (k in obj) delete obj[k];
        }
        if (obj.playerResponse && typeof obj.playerResponse === 'object') {
          stripAds(obj.playerResponse, d + 1);
        }
        if (obj.response && typeof obj.response === 'object') {
          stripAds(obj.response, d + 1);
        }
        if (Array.isArray(obj.onResponseReceivedEndpoints)) {
          stripAds(obj.onResponseReceivedEndpoints, d + 1);
        }
      } catch {}
      return obj;
    }

    function shouldStripPayload(res) {
      if (!window.__rustnetShieldsEnabled || !res || typeof res !== 'object') return false;
      if (Array.isArray(res)) return res.length > 0 && res.length <= 20;
      return (
        'adPlacements' in res ||
        'playerAds' in res ||
        'adSlots' in res ||
        'playerResponse' in res ||
        'response' in res ||
        'onResponseReceivedEndpoints' in res
      );
    }

    function saveYtPlayerData(obj) {
      try {
        const pr = (obj && obj.playerResponse && typeof obj.playerResponse === 'object') ? obj.playerResponse : obj;
        if (pr && typeof pr === 'object' && pr.videoDetails && pr.videoDetails.videoId) {
          window.__rustnetYtPlayerData = pr;
        }
      } catch {}
    }

    // 1. Intercept initial SSR player & feed objects before YouTube reads them
    try {
      let _ytInit = stripAds(window.ytInitialPlayerResponse, 0);
      saveYtPlayerData(_ytInit);
      Object.defineProperty(window, 'ytInitialPlayerResponse', {
        configurable: true,
        enumerable: true,
        get() { return _ytInit; },
        set(val) {
          _ytInit = stripAds(val, 0);
          saveYtPlayerData(_ytInit);
        },
      });
    } catch {}

    try {
      let _ytData = stripAds(window.ytInitialData, 0);
      Object.defineProperty(window, 'ytInitialData', {
        configurable: true,
        enumerable: true,
        get() { return _ytData; },
        set(val) { _ytData = stripAds(val, 0); },
      });
    } catch {}

    // 2. Neutralize YouTube ad-break / tracking fetches immediately
    try {
      if (typeof window.fetch === 'function') {
        const origFetch = window.fetch.bind(window);
        const AD_FETCH_RE = /\\/youtubei\\/v1\\/player\\/ad_break|\\/api\\/stats\\/ads|\\/api\\/stats\\/atr|\\/get_midroll_info|\\/ptracking|\\/pagead\\//i;
        window.fetch = function (...args) {
          const req = args[0];
          const u = typeof req === 'string' ? req : (req && req.url ? String(req.url) : '');
          if (window.__rustnetShieldsEnabled && u && AD_FETCH_RE.test(u)) {
            return Promise.resolve(new Response('{}', { status: 200, headers: { 'Content-Type': 'application/json' } }));
          }
          return origFetch(...args);
        };
      }
    } catch {}

    // 3. Patch Response.prototype.json for SPA /youtubei/v1/player fetches
    try {
      const origJson = Response.prototype.json;
      Response.prototype.json = function (...args) {
        return origJson.apply(this, args).then((data) => {
          if (data && typeof data === 'object' && (('streamingData' in data && 'videoDetails' in data) || (data.playerResponse && data.playerResponse.videoDetails))) {
            saveYtPlayerData(data);
          }
          if (shouldStripPayload(data)) {
            return stripAds(data, 0);
          }
          return data;
        });
      };
    } catch {}

    // 4. Patch JSON.parse to catch SPA Response.text() + XHR + inline scripts before player sees ads
    try {
      const origParse = JSON.parse;
      JSON.parse = function (...args) {
        const res = origParse.apply(this, args);
        if (res && typeof res === 'object') {
          if (('streamingData' in res && 'videoDetails' in res) || (res.playerResponse && res.playerResponse.videoDetails)) {
            saveYtPlayerData(res);
          }
          if (shouldStripPayload(res)) {
            return stripAds(res, 0);
          }
        }
        return res;
      };
    } catch {}

    // 5. Zero-delay fallback ad skipper if any SSAI/SABR ad starts
    const skipSelectors = [
      '.ytp-skip-ad-button',
      '.ytp-ad-skip-button',
      '.ytp-ad-skip-button-modern',
      '.ytp-ad-skip-button-slot button',
      '.ytp-ad-overlay-close-button',
      'button[id^="skip-button"]',
    ];
    let savedMuted = null;
    let savedRate = null;

    function handleAds() {
      if (!window.__rustnetShieldsEnabled) return;
      const player = document.querySelector('#movie_player');
      const video = document.querySelector('#movie_player video') || document.querySelector('video');
      const isAd = Boolean(
        player && (player.classList.contains('ad-showing') || player.classList.contains('ad-interrupting'))
      );

      for (const sel of skipSelectors) {
        const btn = document.querySelector(sel);
        if (btn && typeof btn.click === 'function') {
          try { btn.click(); } catch {}
        }
      }

      if (isAd && video) {
        if (savedMuted === null) savedMuted = video.muted;
        if (savedRate === null) savedRate = video.playbackRate || 1;
        try {
          video.muted = true;
          video.playbackRate = 16;
          if (Number.isFinite(video.duration) && video.duration > 0) {
            video.currentTime = video.duration;
          }
        } catch {}
      } else if (!isAd && video && (savedMuted !== null || savedRate !== null)) {
        try {
          if (savedMuted !== null) video.muted = savedMuted;
          if (savedRate !== null) video.playbackRate = savedRate;
        } catch {}
        savedMuted = null;
        savedRate = null;
      }

      const enforcement = document.querySelector('ytd-enforcement-message-view-model');
      if (enforcement) {
        const dialog = enforcement.closest('tp-yt-paper-dialog');
        if (dialog) dialog.remove();
        document.querySelectorAll('tp-yt-iron-overlay-backdrop').forEach((b) => b.remove());
        if (video && video.paused) {
          video.play().catch(() => {});
        }
      }
    }

    const onMediaEvent = (ev) => {
      if (ev && ev.target && ev.target.tagName === 'VIDEO') {
        handleAds();
      }
    };

    const startObserver = () => {
      if (window.__rustnetYtObserver) return;
      const target = document.documentElement || document.body;
      if (!target) return;
      const obs = new MutationObserver(handleAds);
      obs.observe(target, {
        childList: true,
        subtree: true,
        attributes: true,
        attributeFilter: ['class'],
      });
      document.addEventListener('loadedmetadata', onMediaEvent, true);
      document.addEventListener('durationchange', onMediaEvent, true);
      document.addEventListener('playing', onMediaEvent, true);
      window.__rustnetYtObserver = obs;
      window.__rustnetYtTimer = window.setInterval(handleAds, 80);
      handleAds();
    };

    if (document.documentElement) {
      startObserver();
    } else {
      document.addEventListener('DOMContentLoaded', startObserver, { once: true });
    }
  })();`;

  try {
    webFrame.executeJavaScript(ytMainWorldScript);
  } catch {
    // fallback handled by main process
  }
}

const isSearchEngine = /(^|\.)(google\.[a-z.]+|bing\.com|duckduckgo\.com|search\.brave\.com|ecosia\.org|startpage\.com|search\.yahoo\.com)$/i.test(host);
if (isHttpPage && isSearchEngine) {
  const safetyScript = `(() => {
    if (window.__rustnetWotLoaded) return;
    window.__rustnetWotLoaded = true;
    if (window.__rustnetSafetyEnabled === undefined) window.__rustnetSafetyEnabled = true;

    const BAD_HOSTS = /(doubleclick\\.net|popads\\.net|popcash\\.net|propellerads\\.com|adsterra\\.com|exoclick\\.com|trafficjunky\\.net|hilltopads\\.com|clickadu\\.com|bet365\\.com|1xbet\\.com|stake\\.com)/i;
    const RISKY_TLDS = /\\.(tk|ml|ga|cf|gq|top|click|loan|buzz|work|zip|mov|icu|cfd|rest|cam)$/i;
    const SHORTENERS = /(^|\\.)(bit\\.ly|tinyurl\\.com|t\\.co|is\\.gd|goo\\.gl|rb\\.gy|shorturl\\.at|cutt\\.ly)$/i;

    function rateUrl(raw) {
      try {
        const u = new URL(raw, location.href);
        if (u.protocol !== 'http:' && u.protocol !== 'https:') return null;
        const h = u.hostname.toLowerCase().replace(/^www\\./, '');
        if (!h || h === location.hostname.replace(/^www\\./, '')) return null;
        if (BAD_HOSTS.test(h) || u.username || u.password || h.includes('xn--')) {
          return { level: 'red', color: '#ef4444', title: 'RustNet: Sitio de alto riesgo o rastreo agresivo' };
        }
        if (u.protocol === 'http:' || RISKY_TLDS.test(h) || SHORTENERS.test(h) || /^(\\d{1,3}\\.){3}\\d{1,3}$/.test(h)) {
          return { level: 'yellow', color: '#f59e0b', title: 'RustNet: Precaución (sin HTTPS, acortador o dominio poco confiable)' };
        }
        return { level: 'green', color: '#10b981', title: 'RustNet: Sitio seguro (HTTPS)' };
      } catch {
        return null;
      }
    }

    function annotateResults() {
      const enabled = window.__rustnetSafetyEnabled !== false;
      document.querySelectorAll('.rustnet-wot-dot').forEach((d) => {
        d.style.display = enabled ? 'inline-block' : 'none';
      });
      if (!enabled) return;

      const selectors = [
        'a h3',
        '.b_algo h2 a',
        'a[data-testid="result-title-a"]',
        '.result__a',
        '.snippet-title a',
      ];
      for (const el of document.querySelectorAll(selectors.join(','))) {
        const link = el.tagName === 'A' ? el : el.closest('a[href]');
        if (!link || link.dataset.rnWotDone) continue;
        const href = link.getAttribute('href') || '';
        if (!href || href.startsWith('#') || href.startsWith('/search')) continue;
        const verdict = rateUrl(href);
        if (!verdict) continue;
        link.dataset.rnWotDone = '1';

        const dot = document.createElement('span');
        dot.className = 'rustnet-wot-dot';
        dot.title = verdict.title;
        dot.setAttribute('aria-label', verdict.title);
        dot.style.cssText =
          'display:inline-block;width:9px;height:9px;border-radius:9999px;margin-left:7px;vertical-align:middle;flex-shrink:0;' +
          'background:' + verdict.color + ';box-shadow:0 0 0 2px rgba(255,255,255,0.28),0 0 6px ' + verdict.color + '88;';

        const target = el.tagName === 'A' ? link : el;
        target.appendChild(dot);
      }
    }

    const start = () => {
      if (window.__rustnetWotObs) return;
      const root = document.documentElement || document.body;
      if (!root) return;
      const obs = new MutationObserver(annotateResults);
      obs.observe(root, { childList: true, subtree: true });
      window.__rustnetWotObs = obs;
      window.setInterval(annotateResults, 900);
      annotateResults();
    };
    if (document.documentElement) start();
    else document.addEventListener('DOMContentLoaded', start, { once: true });
  })();`;

  try {
    webFrame.executeJavaScript(safetyScript);
  } catch {
    // ignore if frame not ready
  }
}
