// Fast built-in ad, tracker, popunder & YouTube shield engine (zero external deps)

const AD_DOMAINS = new Set([
  // Google / YouTube Ad & Tracking
  'doubleclick.net',
  'googlesyndication.com',
  'googleadservices.com',
  'adservice.google.com',
  'adservice.google.com.ar',
  'adservice.google.es',
  'adservice.google.com.mx',
  'adservice.google.com.br',
  'google-analytics.com',
  'googletagmanager.com',
  'googletagservices.com',
  '2mdn.net',
  'imasdk.googleapis.com',
  'pagead2.googlesyndication.com',
  'tpc.googlesyndication.com',
  'ade.googlesyndication.com',
  'afs.googlesyndication.com',
  'partner.googleadservices.com',
  'admob.com',

  // Major Display & Programmatic Ad Networks
  'adnxs.com',
  'rubiconproject.com',
  'pubmatic.com',
  'openx.net',
  'casalemedia.com',
  'indexww.com',
  'bidswitch.net',
  'criteo.com',
  'criteo.net',
  'smartadserver.com',
  'advertising.com',
  'adroll.com',
  'adform.net',
  'media.net',
  'yieldmo.com',
  'triplelift.com',
  'sharethrough.com',
  'teads.tv',
  'amazon-adsystem.com',
  'aaxads.com',
  'moatads.com',
  'adsafeprotected.com',
  'doubleverify.com',
  'scorecardresearch.com',
  'quantserve.com',
  'quantcount.com',
  'zedo.com',
  'serving-sys.com',
  'adtech.de',
  'adtechus.com',
  'turn.com',
  'mathtag.com',
  'rlcdn.com',
  'bluekai.com',
  'krxd.net',
  'demdex.net',
  'omtrdc.net',
  'exelator.com',
  'eyeota.net',
  'lijit.com',
  'sovrn.com',
  '33across.com',
  'sonobi.com',
  'gumgum.com',
  'kargo.com',
  'undertone.com',
  'conversantmedia.com',
  'valueclick.com',
  'fastclick.net',
  'tribalfusion.com',
  'inmobi.com',
  'adcolony.com',
  'unityads.unity3d.com',
  'applovin.com',
  'vungle.com',
  'chartboost.com',
  'spotxchange.com',
  'spotx.tv',
  'springserve.com',
  'connatix.com',
  'primis.tech',
  'aniview.com',
  'vidazoo.com',
  'playwire.com',
  'buysellads.com',
  'carbonads.net',
  'ezoic.net',
  'ezojs.com',
  'mediavine.com',
  'adthrive.com',
  'raptive.com',
  'snigelweb.com',
  'nitropay.com',
  'venatusmedia.com',
  'vidoomy.com',
  'richaudience.com',
  'seedtag.com',
  'sunmedia.tv',
  'smartclip.net',
  'stickyadstv.com',
  'freewheel.tv',
  'fwmrm.net',
  'zemanta.com',
  'nativo.com',
  'dianomi.com',
  'ligatus.com',
  'plista.com',
  'outbrain.com',
  'taboola.com',
  'mgid.com',
  'revcontent.com',
  'zergnet.com',
  'content.ad',

  // Popunder / Aggressive Ad Networks
  'popads.net',
  'popcash.net',
  'propellerads.com',
  'propellerclick.com',
  'exoclick.com',
  'exosrv.com',
  'realsrv.com',
  'trafficjunky.net',
  'trafficjunky.com',
  'juicyads.com',
  'adsterra.com',
  'highperformanceformat.com',
  'highcpmgate.com',
  'profitablegatecpm.com',
  'effectivegatecpm.com',
  'topcreativeformat.com',
  'hilltopads.net',
  'clickadu.com',
  'admaven.com',
  'ad-maven.com',
  'onclickmax.com',
  'onclickalgo.com',
  'onclickmega.com',
  'pushwelcome.com',
  'monetag.com',
  'alwingulla.com',
  'ouo.press',
  'ouo.io',
  'bc.vc',
  'a-ads.com',
  'coinzilla.com',
  'bitmedia.io',
  'mellowads.com',
  'yadro.ru',
  'an.yandex.ru',
  'mc.yandex.ru',

  // Trackers, Session Recorders & Analytics Pixels
  'facebook.net',
  'connect.facebook.net',
  'hotjar.com',
  'mixpanel.com',
  'segment.io',
  'segment.com',
  'amplitude.com',
  'clarity.ms',
  'fullstory.com',
  'mouseflow.com',
  'luckyorange.com',
  'crazyegg.com',
  'heapanalytics.com',
  'newrelic.com',
  'nr-data.net',
  'sentry.io',
  'bugsnag.com',
  'appsflyer.com',
  'adjust.com',
  'branch.io',
  'flurry.com',
  'chartbeat.com',
  'chartbeat.net',
  'parsely.com',
  'analytics.tiktok.com',
  'ads-twitter.com',
  'analytics.twitter.com',
  'ct.pinterest.com',
  'snap.licdn.com',
  'px.ads.linkedin.com',
  'sc-static.net',
  'bat.bing.com',
  'c.bing.com',
  'browser-intake-datadoghq.com',
  'onetrust.com',
]);

// High-confidence ad/tracking URL paths (safe against false positives on normal pages)
const AD_PATH_RE =
  /(\/pagead\/|\/api\/stats\/ads|\/api\/stats\/atr|\/get_midroll_info|\/ptracking|\/adserver\/|\/adservice\/|\/adsystem\/|\/prebid[\w.-]*\.js|\/gpt\/pubads|\/show_ads\.js|\/adsbygoogle\.js|\/popunder[\w.-]*\.js|\/pop\.js\?|\/i18n\/pixel|\/doubleclick\.net|\/googlesyndication\.com|\/youtubei\/v1\/log_event)/i;

// Subdomain prefixes that strongly indicate dedicated ad/tracking servers on third-party requests
const AD_SUBDOMAIN_RE = /^(ads?|adserver|adservice|adsystem|pagead\d*|pop|popunder|trk|tracker|telemetry|analytics|pixel|events?|beacon)\./i;

const YOUTUBE_HOST_RE = /(^|\.)(youtube\.com|youtube-nocookie\.com)$/i;

const GLOBAL_AD_CSS = `
  ins.adsbygoogle,
  .adsbygoogle,
  .adsbygoogle-noablate,
  [id^="google_ads_"],
  [id^="div-gpt-ad"],
  [data-ad-slot],
  [data-ad-unit],
  [data-ad-client],
  [data-google-query-id],
  [data-ad-region],
  [id^="taboola-"],
  .trc_rbox_container,
  .taboola-widget,
  .OUTBRAIN,
  [data-widget-id^="outbrain"],
  [id^="mgid"],
  .mgbox,
  [id^="rc-row-container"],
  .rc-widget,
  iframe[src*="doubleclick.net"],
  iframe[src*="googlesyndication.com"],
  iframe[src*="googleadservices.com"],
  iframe[src*="adnxs.com"],
  iframe[src*="taboola.com"],
  iframe[src*="outbrain.com"],
  iframe[src*="mgid.com"],
  iframe[src*="exoclick.com"],
  iframe[src*="trafficjunky"],
  iframe[src*="popads.net"],
  iframe[src*="adsterra"],
  [aria-label="Advertisement"],
  [aria-label="Publicidad"],
  [aria-label="Anuncio"],
  .ad-banner,
  .ad-container,
  .ad-wrapper,
  .ad-slot,
  .ad-unit,
  .ad-leaderboard,
  .ad-skyscraper,
  .ad-box,
  .dfp-ad,
  .banner-ad,
  .sponsored-ad,
  .sponsored-content,
  .native-ad,
  .publi-container,
  .publicidad-banner {
    display: none !important;
    visibility: hidden !important;
    max-height: 0 !important;
    min-height: 0 !important;
    overflow: hidden !important;
    pointer-events: none !important;
  }
`;

const YOUTUBE_AD_CSS = `
  ytd-ad-slot-renderer,
  ytd-in-feed-ad-layout-renderer,
  ytd-banner-promo-renderer,
  ytd-statement-banner-renderer,
  ytd-promoted-sparkles-web-renderer,
  ytd-promoted-sparkles-text-search-renderer,
  ytd-promoted-video-renderer,
  ytd-display-ad-renderer,
  ytd-companion-slot-renderer,
  ytd-action-companion-ad-renderer,
  ytd-merch-shelf-renderer,
  ytd-rich-item-renderer:has(ytd-ad-slot-renderer),
  ytd-rich-section-renderer:has(ytd-statement-banner-renderer),
  ytd-rich-section-renderer:has(ytd-brand-video-shelf-renderer),
  ytd-video-masthead-ad-v3-renderer,
  ytd-primetime-promo-renderer,
  ytd-mealbar-promo-renderer,
  #masthead-ad,
  #player-ads,
  #rendering-content:has(ytd-ad-slot-renderer),
  .ytp-ad-overlay-container,
  .ytp-ad-image-overlay,
  .ytp-ad-text-overlay,
  .ytp-ad-player-overlay-instream-info,
  .ytp-ad-action-interstitial,
  .ytp-ad-module,
  .ytd-player-legacy-desktop-watch-ads-renderer,
  .ytd-merch-shelf-renderer,
  tp-yt-paper-dialog:has(ytd-enforcement-message-view-model) {
    display: none !important;
  }
`;

function matchDomainSet(hostname) {
  let host = hostname.toLowerCase().replace(/\.$/, '');
  while (host) {
    if (AD_DOMAINS.has(host)) return true;
    const dot = host.indexOf('.');
    if (dot === -1) break;
    host = host.slice(dot + 1);
  }
  return false;
}

function isYouTubeHost(rawUrl) {
  try {
    return YOUTUBE_HOST_RE.test(new URL(rawUrl).hostname);
  } catch {
    return false;
  }
}

function isSameSite(hostA, hostB) {
  if (!hostA || !hostB) return false;
  const a = hostA.toLowerCase();
  const b = hostB.toLowerCase();
  if (a === b) return true;
  const partsA = a.split('.');
  const partsB = b.split('.');
  if (partsA.length >= 2 && partsB.length >= 2) {
    const baseA = partsA.slice(-2).join('.');
    const baseB = partsB.slice(-2).join('.');
    return baseA === baseB;
  }
  return false;
}

function shouldBlockRequest(details) {
  const rawUrl = details.url || '';
  if (!rawUrl.startsWith('http://') && !rawUrl.startsWith('https://')) {
    return false;
  }

  let parsed;
  try {
    parsed = new URL(rawUrl);
  } catch {
    return false;
  }

  const host = parsed.hostname.toLowerCase();
  const resourceType = details.resourceType || '';

  // Never cancel top-level page navigation to a normal website
  if (resourceType === 'mainFrame') {
    return false;
  }

  // Direct domain match (O(depth) hash lookups)
  if (matchDomainSet(host)) {
    return true;
  }

  // Known ad / tracker URL path patterns (YouTube ad endpoints, prebid, adsbygoogle, etc.)
  if (AD_PATH_RE.test(rawUrl)) {
    return true;
  }

  // Third-party dedicated ad/tracker subdomains (never block first-party resources)
  if (resourceType === 'script' || resourceType === 'subFrame' || resourceType === 'image' || resourceType === 'xhr' || resourceType === 'other') {
    let referrerHost = '';
    try {
      if (details.referrer) referrerHost = new URL(details.referrer).hostname;
    } catch {
      // ignore
    }
    if (referrerHost && !isSameSite(host, referrerHost) && AD_SUBDOMAIN_RE.test(host)) {
      return true;
    }
  }

  return false;
}

function shouldBlockPopup(rawUrl) {
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return false;
    return matchDomainSet(parsed.hostname) || AD_PATH_RE.test(rawUrl);
  } catch {
    return false;
  }
}

module.exports = {
  GLOBAL_AD_CSS,
  YOUTUBE_AD_CSS,
  isYouTubeHost,
  shouldBlockRequest,
  shouldBlockPopup,
};
