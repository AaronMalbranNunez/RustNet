// Runs at document_start inside every WebContentsView before site scripts execute.
// Eliminates YouTube's first-load pre-roll ads without requiring a page refresh.
const { ipcRenderer, webFrame } = require('electron');

let shieldsEnabled = true;

function syncMainWorldFlag(enabled) {
  shieldsEnabled = Boolean(enabled);
  try {
    webFrame.executeJavaScript(`window.__rustnetShieldsEnabled = ${shieldsEnabled ? 'true' : 'false'};`);
  } catch {
    // ignore if frame torn down
  }
}

ipcRenderer.on('rustnet:shields-state', (_event, enabled) => {
  syncMainWorldFlag(enabled);
});

const host = (typeof location !== 'undefined' && location.hostname) ? location.hostname.toLowerCase() : '';
const proto = (typeof location !== 'undefined' && location.protocol) ? location.protocol : '';
const isHttpPage = proto === 'http:' || proto === 'https:';
const isYouTube = host === 'youtube.com' || host.endsWith('.youtube.com') || host.endsWith('.youtube-nocookie.com');

// Capture runtime errors and live fetch/XHR network telemetry from document_start (sandbox-safe, no local require)
if (isHttpPage) {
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

    const AD_IFRAME_RE = /(doubleclick|googlesyndication|adnxs|taboola|outbrain|mgid|exoclick|exosrv|realsrv|magsrv|syndication\\.|tsyndicate|trafficjunky|trafficstars|popads|popcash|propellerads|hilltopads|clickadu|adcash|galaksion|adsterra|highperformanceformat|highrevenuegate|profitable|a-ads\\.com|adskeeper|pubfuture|bidgear)/i;
    const AD_LINK_RE = /(bet365|1xbet|caliente\\.mx|codere\\.|stake\\.com|melbet\\.|mostbet\\.|bongacams|stripchat|chaturbate|livejasmin|highperformanceformat|profitablecpmrate|profitablegatecpm)/i;

    const cleanAds = () => {
      if (!window.__rustnetShieldsEnabled || !document.body) return;
      const vw = window.innerWidth || 1280;
      const vh = window.innerHeight || 720;

      // Remove ad-network iframes & betting/cam floating links
      for (const frame of document.querySelectorAll('iframe[src]')) {
        if (AD_IFRAME_RE.test(frame.getAttribute('src') || '')) {
          frame.remove();
        }
      }

      // Remove invisible full-screen click-hijack overlays (common on JKAnime/AnimeFLV/Cuevana)
      for (const el of document.querySelectorAll('div, a, ins, section')) {
        const cs = getComputedStyle(el);
        if (cs.position !== 'fixed' && cs.position !== 'absolute') continue;
        const z = parseInt(cs.zIndex, 10);
        if (!Number.isFinite(z) || z < 50) continue;
        const r = el.getBoundingClientRect();
        if (r.width < vw * 0.55 || r.height < vh * 0.55) continue;
        if (el.querySelector('video, input, select, textarea, form, iframe')) continue;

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
    };

    const startClean = () => {
      if (window.__rustnetCleanObserver) return;
      const target = document.documentElement || document.body;
      if (!target) return;
      const obs = new MutationObserver(cleanAds);
      obs.observe(target, { childList: true, subtree: true });
      window.__rustnetCleanObserver = obs;
      window.setInterval(cleanAds, 550);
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

    const AD_KEYS = ['adPlacements', 'playerAds', 'adSlots', 'adBreakHeartbeatParams'];

    function stripAds(obj) {
      if (!window.__rustnetShieldsEnabled || !obj || typeof obj !== 'object') return obj;
      try {
        for (const k of AD_KEYS) {
          if (k in obj) {
            if (Array.isArray(obj[k])) {
              obj[k] = [];
            } else {
              delete obj[k];
            }
          }
        }
        if (obj.playerResponse && typeof obj.playerResponse === 'object') {
          stripAds(obj.playerResponse);
        }
        if (obj.responseContext && obj.adParams) {
          delete obj.adParams;
        }
      } catch {}
      return obj;
    }

    function saveYtPlayerData(obj) {
      try {
        const pr = (obj && obj.playerResponse && typeof obj.playerResponse === 'object') ? obj.playerResponse : obj;
        if (pr && typeof pr === 'object' && pr.videoDetails && pr.videoDetails.videoId) {
          window.__rustnetYtPlayerData = pr;
        }
      } catch {}
    }

    // 1. Intercept YouTube's initial SSR player object before player reads it
    try {
      let _ytInit = stripAds(window.ytInitialPlayerResponse);
      saveYtPlayerData(_ytInit);
      Object.defineProperty(window, 'ytInitialPlayerResponse', {
        configurable: true,
        enumerable: true,
        get() { return _ytInit; },
        set(val) {
          _ytInit = stripAds(val);
          saveYtPlayerData(_ytInit);
        },
      });
    } catch {}

    // 2. Patch Response.prototype.json for SPA /youtubei/v1/player fetches
    try {
      const origJson = Response.prototype.json;
      Response.prototype.json = function (...args) {
        return origJson.apply(this, args).then((data) => {
          if (data && typeof data === 'object' && (('streamingData' in data && 'videoDetails' in data) || (data.playerResponse && data.playerResponse.videoDetails))) {
            saveYtPlayerData(data);
          }
          if (!window.__rustnetShieldsEnabled) return data;
          if (data && typeof data === 'object' && ('adPlacements' in data || 'playerAds' in data || 'adSlots' in data || 'playerResponse' in data)) {
            return stripAds(data);
          }
          return data;
        });
      };
    } catch {}

    // 3. Patch JSON.parse with fast bailout for inline player payloads
    try {
      const origParse = JSON.parse;
      JSON.parse = function (...args) {
        const res = origParse.apply(this, args);
        if (res && typeof res === 'object') {
          if (('streamingData' in res && 'videoDetails' in res) || (res.playerResponse && res.playerResponse.videoDetails)) {
            saveYtPlayerData(res);
          }
          if (
            window.__rustnetShieldsEnabled &&
            ('adPlacements' in res || 'playerAds' in res || 'adSlots' in res)
          ) {
            return stripAds(res);
          }
        }
        return res;
      };
    } catch {}

    // 4. Backup live DOM skipper / fast-forwarder & anti-adblock dialog closer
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
          if (Number.isFinite(video.duration) && video.duration > 0.2) {
            video.currentTime = Math.max(video.currentTime, video.duration - 0.1);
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
      window.__rustnetYtObserver = obs;
      window.__rustnetYtTimer = window.setInterval(handleAds, 180);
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
