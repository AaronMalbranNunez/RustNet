// Generates single-source-of-truth browser assets from shared-shields/*.cjs
// into both android-native/generated (Android) and src-tauri/generated (Desktop).
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const root = path.resolve(import.meta.dirname, '..');
const androidOutDir = path.join(root, 'android-native', 'generated');
const tauriOutDir = path.join(root, 'src-tauri', 'generated');

fs.mkdirSync(androidOutDir, { recursive: true });
fs.mkdirSync(tauriOutDir, { recursive: true });

// 1. Built-in ad/tracker/popunder domain list + CSS
const { BUILTIN_AD_DOMAINS, GLOBAL_AD_CSS, YOUTUBE_AD_CSS } = require(
  path.join(root, 'shared-shields', 'adblock-data.cjs')
);
const domains = [...new Set(BUILTIN_AD_DOMAINS.map((d) => String(d).trim().toLowerCase()).filter(Boolean))];
if (domains.length < 50) {
  throw new Error(`Expected >= 50 built-in ad domains, got ${domains.length}`);
}

const domainsText = domains.join('\n') + '\n';
const globalCss = String(GLOBAL_AD_CSS || '');
const youtubeCss = String(YOUTUBE_AD_CSS || '');

// 2. Audit scripts (including YouTube playerResponse extractor + media detector)
const {
  getCollectorBootstrapScript,
  getOverflowCheckScript,
  getAuditScript,
} = require(path.join(root, 'shared-shields', 'audit-scripts.cjs'));

const auditBootstrapJs = getCollectorBootstrapScript();
const overflowCheckJs = getOverflowCheckScript();
const auditEngineJs = getAuditScript();

// 3. Self-contained content shield (YouTube ad-stripper + __rustnetYtPlayerData + anti-popunder + WOT)
const contentShieldJs = `(() => {
  if (window.__rustnetAndroidShieldLoaded) return;
  window.__rustnetAndroidShieldLoaded = true;
  if (typeof window.__rustnetShieldsEnabled !== 'boolean') window.__rustnetShieldsEnabled = true;

  const host = (location.hostname || '').toLowerCase();
  const isYT = host === 'youtube.com' || host.endsWith('.youtube.com') || host.endsWith('.youtube-nocookie.com');
  const isDrmSite = /(^|\\.)(primevideo\\.com|primevideo\\.tv|amazonvideo\\.com|amazon\\.[a-z.]+|disneyplus\\.com|netflix\\.com|max\\.com|hbomax\\.com|starplus\\.com|paramountplus\\.com|tv\\.apple\\.com|hulu\\.com|crunchyroll\\.com|open\\.spotify\\.com)$/i.test(host);
  const isGoogleCore = host === 'google.com' || /^www\\.google\\.[a-z.]+$/.test(host) || /^accounts\\.google\\.[a-z.]+$/.test(host) || host === 'mail.google.com' || host === 'recaptcha.net' || host.endsWith('.recaptcha.net') || host === 'gstatic.com' || host.endsWith('.gstatic.com');

  const ensureCss = () => {
    try {
      if (!window.__rustnetShieldsEnabled || !window.__rustnetAdCssText || isDrmSite || isGoogleCore) {
        const old = document.getElementById('rustnet-ad-css');
        if (old && !window.__rustnetShieldsEnabled) old.remove();
        return;
      }
      let st = document.getElementById('rustnet-ad-css');
      if (!st) {
        st = document.createElement('style');
        st.id = 'rustnet-ad-css';
        (document.head || document.documentElement).appendChild(st);
      }
      if (st.textContent !== window.__rustnetAdCssText) {
        st.textContent = window.__rustnetAdCssText;
      }
    } catch {}
  };
  if (isDrmSite || isGoogleCore) return;
  setInterval(ensureCss, 1000);
  ensureCss();

  if (!isYT) {
    const AD_POP_RE = /(popads|popcash|propellerads|adsterra|exoclick|exosrv|realsrv|magsrv|tsyndicate|trafficjunky|trafficstars|hilltopads|clickadu|clickaine|adcash|galaksion|evadav|monetag|propu\\.sh|ntfc\\.php|notix|highperformanceformat|highrevenuegate|profitable|zoneid=|popunder=|clickid=|bet365|1xbet|caliente\\.mx|stake\\.com|bongacams|stripchat|chaturbate|livejasmin)/i;
    const AD_IFRAME_RE = /(doubleclick|googlesyndication|adnxs|taboola|outbrain|mgid|exoclick|exosrv|realsrv|magsrv|tsyndicate|trafficjunky|trafficstars|popads|popcash|propellerads|propu\\.sh|monetag|ntfc\\.php|notix|hilltopads|clickadu|adcash|galaksion|adsterra|highperformanceformat|highrevenuegate|profitable|a-ads\\.com|adskeeper|pubfuture|bidgear)/i;
    try {
      const origOpen = window.open;
      window.open = function (url, name, specs) {
        if (window.__rustnetShieldsEnabled) {
          const s = String(url || '');
          if (!s || s === 'about:blank' || AD_POP_RE.test(s)) return null;
        }
        return origOpen ? origOpen.call(this, url, name, specs) : null;
      };
    } catch {}
    try {
      if (typeof window.Notification === 'function') {
        window.Notification.requestPermission = function (cb) {
          if (window.__rustnetShieldsEnabled) {
            if (typeof cb === 'function') try { cb('denied'); } catch {}
            return Promise.resolve('denied');
          }
          return Promise.resolve('denied');
        };
      }
    } catch {}
    for (const k of ['popMagic', 'betterJsPop', '_pop', 'aclib']) {
      try {
        Object.defineProperty(window, k, { configurable: true, get: () => undefined, set: () => {} });
      } catch {}
    }
    const trackedShadows = new Set();
    try {
      const origAttach = Element.prototype.attachShadow;
      if (origAttach) {
        Element.prototype.attachShadow = function (init) {
          const sr = origAttach.call(this, init);
          try { this.__rnShadow = sr; trackedShadows.add(this); } catch {}
          return sr;
        };
      }
    } catch {}
    const AD_MODAL_RE = /(haga clic en permitir|pulsa permitir|click allow|tap allow|verify you are human|su dispositivo est[aá] infectado|ganaste un premio|desactiva tu bloqueador|recompensas incre[ií]bles)/i;
    const killOverlays = () => {
      if (!window.__rustnetShieldsEnabled) return;
      ensureCss();
      try {
        for (const f of document.querySelectorAll('iframe[src]')) {
          if (AD_IFRAME_RE.test(f.getAttribute('src') || '')) f.remove();
        }
        for (const sh of Array.from(trackedShadows)) {
          if (!sh.isConnected) { trackedShadows.delete(sh); continue; }
          const txt = (sh.__rnShadow?.textContent || '').toLowerCase();
          if (AD_MODAL_RE.test(txt)) { sh.remove(); trackedShadows.delete(sh); }
        }
        const w = window.innerWidth || 0;
        const h = window.innerHeight || 0;
        if (w < 200 || h < 200) return;
        for (const el of document.querySelectorAll('div, a, section, aside, ins')) {
          if (el.closest('header, nav, main, form')) continue;
          const cs = getComputedStyle(el);
          if (cs.position !== 'fixed' && cs.position !== 'absolute') continue;
          const z = parseInt(cs.zIndex, 10) || 0;
          if (z < 100) continue;
          const r = el.getBoundingClientRect();
          if (r.width >= w * 0.7 && r.height >= h * 0.7) {
            const bg = cs.backgroundColor || '';
            const op = parseFloat(cs.opacity);
            if ((op < 0.08 || bg === 'rgba(0, 0, 0, 0)' || bg === 'transparent') && !el.querySelector('video, iframe, input')) {
              el.remove();
            }
          } else if (z >= 900 && cs.position === 'fixed' && !el.querySelector('video, input, form')) {
            const txt = (el.innerText || '').toLowerCase();
            if (AD_MODAL_RE.test(txt)) el.remove();
            const a = el.tagName === 'A' ? el : el.querySelector('a[href]');
            if (a && AD_POP_RE.test(a.getAttribute('href') || '')) el.remove();
          }
        }
      } catch {}
    };
    const startObs = () => {
      try {
        const obs = new MutationObserver(killOverlays);
        obs.observe(document.documentElement || document.body, { childList: true, subtree: true });
      } catch {}
      setInterval(killOverlays, 600);
      killOverlays();
    };
    if (document.documentElement) startObs();
    else document.addEventListener('DOMContentLoaded', startObs, { once: true });
    return;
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
      if (obj.playerResponse && typeof obj.playerResponse === 'object') stripAds(obj.playerResponse, d + 1);
      if (obj.response && typeof obj.response === 'object') stripAds(obj.response, d + 1);
    } catch {}
    return obj;
  }
  function shouldStripPayload(res) {
    if (!window.__rustnetShieldsEnabled || !res || typeof res !== 'object') return false;
    if (Array.isArray(res)) return res.length > 0 && res.length <= 20;
    return 'adPlacements' in res || 'playerAds' in res || 'adSlots' in res || 'playerResponse' in res || 'response' in res;
  }
  function saveYtData(obj) {
    try {
      const pr = (obj && obj.playerResponse && typeof obj.playerResponse === 'object') ? obj.playerResponse : obj;
      if (pr && pr.videoDetails && pr.videoDetails.videoId) window.__rustnetYtPlayerData = pr;
    } catch {}
  }

  try {
    let _yt = stripAds(window.ytInitialPlayerResponse, 0);
    saveYtData(_yt);
    Object.defineProperty(window, 'ytInitialPlayerResponse', {
      configurable: true,
      enumerable: true,
      get() { return _yt; },
      set(v) { _yt = stripAds(v, 0); saveYtData(_yt); },
    });
  } catch {}

  try {
    const origJson = Response.prototype.json;
    Response.prototype.json = function (...args) {
      return origJson.apply(this, args).then((d) => {
        if (d && typeof d === 'object' && (('streamingData' in d && 'videoDetails' in d) || (d.playerResponse && d.playerResponse.videoDetails))) saveYtData(d);
        if (shouldStripPayload(d)) return stripAds(d, 0);
        return d;
      });
    };
  } catch {}

  try {
    const origParse = JSON.parse;
    JSON.parse = function (...args) {
      const res = origParse.apply(this, args);
      if (res && typeof res === 'object') {
        if (('streamingData' in res && 'videoDetails' in res) || (res.playerResponse && res.playerResponse.videoDetails)) saveYtData(res);
        if (shouldStripPayload(res)) return stripAds(res, 0);
      }
      return res;
    };
  } catch {}

  const skipSels = ['.ytp-skip-ad-button', '.ytp-ad-skip-button', '.ytp-ad-skip-button-modern', '.ytp-ad-skip-button-slot button', '.ytp-ad-overlay-close-button', 'button[id^="skip-button"]'];
  function tickAds() {
    if (!window.__rustnetShieldsEnabled) return;
    for (const s of skipSels) {
      const b = document.querySelector(s);
      if (b && typeof b.click === 'function') b.click();
    }
    const player = document.querySelector('#movie_player');
    const v = document.querySelector('#movie_player video') || document.querySelector('video');
    if (player && player.classList && (player.classList.contains('ad-showing') || player.classList.contains('ad-interrupting')) && v) {
      try {
        v.muted = true;
        v.playbackRate = 16;
        if (isFinite(v.duration) && v.duration > 0) v.currentTime = v.duration;
      } catch {}
    }
  }
  document.addEventListener('loadedmetadata', (ev) => { if (ev.target && ev.target.tagName === 'VIDEO') tickAds(); }, true);
  document.addEventListener('durationchange', (ev) => { if (ev.target && ev.target.tagName === 'VIDEO') tickAds(); }, true);
  setInterval(tickAds, 120);
})();

(() => {
  if (window.__rustnetWotLoaded) return;
  window.__rustnetWotLoaded = true;
  if (typeof window.__rustnetSafetyEnabled !== 'boolean') window.__rustnetSafetyEnabled = true;

  const h = (location.hostname || '').toLowerCase();
  if (!/(^|\\.)(bing\\.com|duckduckgo\\.com|search\\.brave\\.com|ecosia\\.org|startpage\\.com|search\\.yahoo\\.com)$/i.test(h)) return;

  const BAD_HOSTS = /(doubleclick\\.net|popads\\.net|popcash\\.net|propellerads\\.com|adsterra\\.com|exoclick\\.com|trafficjunky\\.net|hilltopads\\.com|clickadu\\.com|bet365\\.com|1xbet\\.com|stake\\.com)/i;
  const RISKY_TLDS = /\\.(tk|ml|ga|cf|gq|top|click|loan|buzz|work|zip|mov|icu|cfd|rest|cam)$/i;
  const SHORTENERS = /(^|\\.)(bit\\.ly|tinyurl\\.com|t\\.co|is\\.gd|goo\\.gl|rb\\.gy|shorturl\\.at|cutt\\.ly)$/i;

  function rateUrl(raw) {
    try {
      const u = new URL(raw, location.href);
      if (u.protocol !== 'http:' && u.protocol !== 'https:') return null;
      const d = u.hostname.toLowerCase().replace(/^www\\./, '');
      if (!d || d === h.replace(/^www\\./, '')) return null;
      if (BAD_HOSTS.test(d) || u.username || u.password || d.includes('xn--')) {
        return { color: '#ef4444', title: 'RustNet: Peligroso' };
      }
      if (u.protocol === 'http:' || RISKY_TLDS.test(d) || SHORTENERS.test(d) || /^(\\d{1,3}\\.){3}\\d{1,3}$/.test(d)) {
        return { color: '#f59e0b', title: 'RustNet: Precaución' };
      }
      return { color: '#10b981', title: 'RustNet: Seguro' };
    } catch {
      return null;
    }
  }

  function annotate() {
    const enabled = window.__rustnetSafetyEnabled !== false;
    document.querySelectorAll('.rustnet-wot-dot').forEach((d) => { d.style.display = enabled ? 'inline-block' : 'none'; });
    if (!enabled) return;
    for (const el of document.querySelectorAll('a h3, .b_algo h2 a, a[data-testid="result-title-a"], .result__a, .snippet-title a')) {
      const link = el.tagName === 'A' ? el : el.closest('a[href]');
      if (!link || link.dataset.rnWotDone) continue;
      const href = link.getAttribute('href') || '';
      if (!href || href.startsWith('#') || href.startsWith('/search')) continue;
      const v = rateUrl(href);
      if (!v) continue;
      link.dataset.rnWotDone = '1';
      const dot = document.createElement('span');
      dot.className = 'rustnet-wot-dot';
      dot.title = v.title;
      dot.style.cssText = 'display:inline-block;width:9px;height:9px;border-radius:9999px;margin-left:7px;vertical-align:middle;background:' + v.color + ';box-shadow:0 0 0 2px rgba(255,255,255,0.28);';
      (el.tagName === 'A' ? link : el).appendChild(dot);
    }
  }
  setInterval(annotate, 900);
  annotate();
})();`;

for (const dir of [androidOutDir, tauriOutDir]) {
  fs.writeFileSync(path.join(dir, 'adblock-domains.txt'), domainsText, 'utf8');
  fs.writeFileSync(path.join(dir, 'global-ad.css'), globalCss, 'utf8');
  fs.writeFileSync(path.join(dir, 'youtube-ad.css'), youtubeCss, 'utf8');
  fs.writeFileSync(path.join(dir, 'audit-bootstrap.js'), auditBootstrapJs, 'utf8');
  fs.writeFileSync(path.join(dir, 'overflow-check.js'), overflowCheckJs, 'utf8');
  fs.writeFileSync(path.join(dir, 'audit-engine.js'), auditEngineJs, 'utf8');
  fs.writeFileSync(path.join(dir, 'content-shield.js'), contentShieldJs, 'utf8');
}

console.log(`PLATFORM_ASSETS_OK domains=${domains.length} dirs=android-native/generated,src-tauri/generated`);
