// Generates single-source-of-truth Android browser assets straight from electron/*.cjs
// so Android stays in sync with Windows Electron adblock, audit, and video detection engines.
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const root = path.resolve(import.meta.dirname, '..');
const outDir = path.join(root, 'android-native', 'generated');

fs.mkdirSync(outDir, { recursive: true });

// 1. Extract built-in ad/tracker/popunder domain list + CSS from electron/adblock-engine.cjs
const adblockSrc = fs.readFileSync(path.join(root, 'electron', 'adblock-engine.cjs'), 'utf8');
const domainBlockMatch = adblockSrc.match(/const BUILTIN_AD_DOMAINS = new Set\(\[([\s\S]*?)\]\);/);
const domains = domainBlockMatch
  ? [...new Set([...domainBlockMatch[1].matchAll(/'([^']+)'/g)].map((m) => m[1].trim().toLowerCase()).filter(Boolean))]
  : [];

if (domains.length < 50) {
  throw new Error(`Expected >= 50 built-in ad domains, got ${domains.length}`);
}
fs.writeFileSync(path.join(outDir, 'adblock-domains.txt'), domains.join('\n') + '\n', 'utf8');

const { GLOBAL_AD_CSS, YOUTUBE_AD_CSS } = require(path.join(root, 'electron', 'adblock-engine.cjs'));
fs.writeFileSync(path.join(outDir, 'global-ad.css'), String(GLOBAL_AD_CSS || ''), 'utf8');
fs.writeFileSync(path.join(outDir, 'youtube-ad.css'), String(YOUTUBE_AD_CSS || ''), 'utf8');

// 2. Export audit scripts (including YouTube playerResponse extractor + media detector)
const {
  getCollectorBootstrapScript,
  getOverflowCheckScript,
  getAuditScript,
} = require(path.join(root, 'electron', 'audit-engine.cjs'));

fs.writeFileSync(path.join(outDir, 'audit-bootstrap.js'), getCollectorBootstrapScript(), 'utf8');
fs.writeFileSync(path.join(outDir, 'overflow-check.js'), getOverflowCheckScript(), 'utf8');
fs.writeFileSync(path.join(outDir, 'audit-engine.js'), getAuditScript(), 'utf8');

// 3. Export self-contained Android content shield (YouTube ad-stripper + __rustnetYtPlayerData + JKAnime anti-popunder)
const androidContentShield = `(() => {
  if (window.__rustnetAndroidShieldLoaded) return;
  window.__rustnetAndroidShieldLoaded = true;
  if (typeof window.__rustnetShieldsEnabled !== 'boolean') window.__rustnetShieldsEnabled = true;

  const host = (location.hostname || '').toLowerCase();
  const isYT = host === 'youtube.com' || host.endsWith('.youtube.com') || host.endsWith('.youtube-nocookie.com');

  // Anti-popunder window.open guard for streaming/anime sites
  if (!isYT) {
    try {
      const origOpen = window.open;
      window.open = function (url, name, specs) {
        if (window.__rustnetShieldsEnabled && url) {
          const s = String(url);
          if (/(popads|popcash|propellerads|adsterra|exoclick|trafficjunky|hilltopads|clickadu|zoneid=|popunder=|clickid=|bet365|1xbet|caliente\.mx|stake\.com)/i.test(s)) {
            return null;
          }
        }
        return origOpen ? origOpen.call(this, url, name, specs) : null;
      };
    } catch {}
    // Neutralize common popunder script loaders
    for (const k of ['popMagic', 'betterJsPop', '_pop']) {
      try {
        Object.defineProperty(window, k, { configurable: true, get: () => undefined, set: () => {} });
      } catch {}
    }
    // Remove invisible full-screen click-hijack overlays
    const killOverlays = () => {
      if (!window.__rustnetShieldsEnabled) return;
      try {
        const w = window.innerWidth || 0;
        const h = window.innerHeight || 0;
        if (w < 200 || h < 200) return;
        for (const el of document.querySelectorAll('div, a, section')) {
          const cs = getComputedStyle(el);
          if (cs.position !== 'fixed' && cs.position !== 'absolute') continue;
          const z = parseInt(cs.zIndex, 10) || 0;
          if (z < 900) continue;
          const r = el.getBoundingClientRect();
          if (r.width >= w * 0.75 && r.height >= h * 0.75) {
            const bg = cs.backgroundColor || '';
            const op = parseFloat(cs.opacity);
            if ((op === 0 || bg === 'rgba(0, 0, 0, 0)' || bg === 'transparent') && !el.querySelector('video, iframe, input')) {
              el.remove();
            }
          }
        }
      } catch {}
    };
    setInterval(killOverlays, 1200);
    return;
  }

  // YouTube ad stripper + live playerResponse cache for Analizar -> Multimedia
  const AD_KEYS = ['adPlacements', 'playerAds', 'adSlots', 'adBreakHeartbeatParams'];
  function stripAds(obj) {
    if (!window.__rustnetShieldsEnabled || !obj || typeof obj !== 'object') return obj;
    try {
      for (const k of AD_KEYS) {
        if (k in obj) {
          if (Array.isArray(obj[k])) obj[k] = [];
          else delete obj[k];
        }
      }
      if (obj.playerResponse && typeof obj.playerResponse === 'object') stripAds(obj.playerResponse);
    } catch {}
    return obj;
  }
  function saveYtData(obj) {
    try {
      const pr = (obj && obj.playerResponse && typeof obj.playerResponse === 'object') ? obj.playerResponse : obj;
      if (pr && pr.videoDetails && pr.videoDetails.videoId) window.__rustnetYtPlayerData = pr;
    } catch {}
  }

  try {
    let _yt = stripAds(window.ytInitialPlayerResponse);
    saveYtData(_yt);
    Object.defineProperty(window, 'ytInitialPlayerResponse', {
      configurable: true,
      enumerable: true,
      get() { return _yt; },
      set(v) { _yt = stripAds(v); saveYtData(_yt); },
    });
  } catch {}

  try {
    const origJson = Response.prototype.json;
    Response.prototype.json = function (...args) {
      return origJson.apply(this, args).then((d) => {
        if (d && typeof d === 'object' && (('streamingData' in d && 'videoDetails' in d) || (d.playerResponse && d.playerResponse.videoDetails))) saveYtData(d);
        if (window.__rustnetShieldsEnabled && d && typeof d === 'object' && ('adPlacements' in d || 'playerAds' in d || 'adSlots' in d || 'playerResponse' in d)) return stripAds(d);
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
        if (window.__rustnetShieldsEnabled && ('adPlacements' in res || 'playerAds' in res || 'adSlots' in res)) return stripAds(res);
      }
      return res;
    };
  } catch {}

  const skipSels = ['.ytp-skip-ad-button', '.ytp-ad-skip-button', '.ytp-ad-skip-button-modern', '.ytp-ad-overlay-close-button', 'button[id^="skip-button"]'];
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
        if (isFinite(v.duration) && v.duration > 0) v.currentTime = v.duration;
        else v.playbackRate = 16;
      } catch {}
    }
  }
  setInterval(tickAds, 350);
})();

(() => {
  if (window.__rustnetWotLoaded) return;
  window.__rustnetWotLoaded = true;
  if (typeof window.__rustnetSafetyEnabled !== 'boolean') window.__rustnetSafetyEnabled = true;

  const h = (location.hostname || '').toLowerCase();
  if (!/(^|\\.)(google\\.[a-z.]+|bing\\.com|duckduckgo\\.com|search\\.brave\\.com|ecosia\\.org|startpage\\.com|search\\.yahoo\\.com)$/i.test(h)) return;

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

fs.writeFileSync(path.join(outDir, 'content-shield.js'), androidContentShield, 'utf8');

console.log(`ANDROID_ASSETS_OK domains=${domains.length} out=${outDir}`);
