// Fast built-in + live-synced remote ad, tracker, popunder & streaming-site shield engine
const fs = require('fs');
const https = require('https');

const BUILTIN_AD_DOMAINS = new Set([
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
  'adskeeper.com',
  'adskeeper.co.uk',
  'pubfuture.com',
  'bidgear.com',
  'adtrue.com',
  'optad360.com',

  // Streaming / Anime / Popunder / Aggressive Redirect Networks (JKAnime, AnimeFLV, Cuevana, etc.)
  'popads.net',
  'popcash.net',
  'propellerads.com',
  'propellerclick.com',
  'exoclick.com',
  'exosrv.com',
  'realsrv.com',
  'magsrv.com',
  'tsyndicate.com',
  'adspyglass.com',
  'trafficjunky.net',
  'trafficjunky.com',
  'trafficstars.com',
  'trafficfactory.biz',
  'juicyads.com',
  'plugrush.com',
  'ero-advertising.com',
  'adsterra.com',
  'highperformanceformat.com',
  'highrevenuegate.com',
  'highcpmgate.com',
  'profitablegatecpm.com',
  'profitablecpmrate.com',
  'effectivegatecpm.com',
  'topcreativeformat.com',
  'hilltopads.net',
  'clickadu.com',
  'clickaine.com',
  'admaven.com',
  'ad-maven.com',
  'adcash.com',
  'acscdn.com',
  'onclkds.com',
  'onclickmax.com',
  'onclickalgo.com',
  'onclickmega.com',
  'onclickperformance.com',
  'galaksion.com',
  'evadav.com',
  'richads.com',
  'pushub.net',
  'pushground.com',
  'pushwelcome.com',
  'rollerads.com',
  'kadam.net',
  'bidvertiser.com',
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
  'xlirdr.com',
  'syndication.exosrv.com',
  's.magsrv.com',
  'a.realsrv.com',
  'a.magsrv.com',
  'a.exosrv.com',
  'go.magsrv.com',
  'chaturbate.com',
  'bongacams.com',
  'stripchat.com',
  'livejasmin.com',
  'cam4.com',
  'bet365.com',
  '1xbet.com',
  'caliente.mx',
  'codere.com',
  'stake.com',
  'melbet.com',
  'mostbet.com',
  'bc.game',
  'rushbet.co',
  'betano.com',
  'doradobet.com',
  'betplay.com.co',
  'inkabet.pe',
  'novibet.com',
  'shorte.st',
  'adf.ly',
  'linkvertise.com',
  'shrinkme.io',
  'clk.sh',
  'gplinks.co',
  'ouo.today',
  'cuty.io',
  'exe.io',
  'tzegilo.com',
  'glimtoro.com',
  'al5sm.com',
  'nap5k.com',
  'whoursie.com',
  'dolohen.com',
  'otieu.com',
  'foudrou.com',
  'madurird.com',
  'propu.sh',
  'pushance.com',
  'inpagepush.com',
  'pushmeup.net',
  'pushnest.com',
  'thaudray.com',
  'kulroak.com',
  'bvtpk.com',
  'oacko.com',
  'choupsee.com',
  'gizokraijaw.net',
  'uwoap.com',
  'cdn4ads.com',
  'dclink.net',
  'izooto.com',
  'subscribers.com',
  'gravitec.net',
  'pushnami.com',
  'pushengage.com',
  'webpushs.com',
  'notix.io',
  'notix.co',
  'libtl.com',
  '5gvci.com',
  'quge5.com',
  'stoampaliy.net',
  'aflt.pw',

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

// Populated at runtime from cached public hosts blocklists (adds ~70,000+ domains with 0 installer bloat)
let REMOTE_AD_DOMAINS = new Set();

const REMOTE_BLOCKLIST_URLS = [
  'https://pgl.yoyo.org/adservers/serverlist.php?hostformat=hosts&showintro=0&mimetype=plaintext',
  'https://raw.githubusercontent.com/StevenBlack/hosts/master/hosts',
];

const ONE_DAY_MS = 24 * 60 * 60 * 1000;

function parseHostsDomains(rawText, targetSet) {
  const lines = String(rawText || '').split(/\r?\n/);
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i].trim();
    if (!line || line[0] === '#') continue;
    const parts = line.split(/\s+/);
    if (parts.length < 2) continue;
    const ip = parts[0];
    if (ip !== '0.0.0.0' && ip !== '127.0.0.1') continue;
    const domain = parts[1].toLowerCase().replace(/\.$/, '');
    if (!domain || domain === 'localhost' || domain === 'localhost.localdomain' || domain === 'local' || !domain.includes('.')) {
      continue;
    }
    targetSet.add(domain);
  }
}

function fetchText(url, timeoutMs = 15000) {
  return new Promise((resolve, reject) => {
    const req = https.get(url, { timeout: timeoutMs, headers: { 'User-Agent': 'RustNetBrowser/1.0' } }, (res) => {
      if (res.statusCode >= 300 && res.statusCode < 400 && res.headers.location) {
        res.resume();
        fetchText(res.headers.location, timeoutMs).then(resolve, reject);
        return;
      }
      if (res.statusCode !== 200) {
        res.resume();
        reject(new Error(`HTTP ${res.statusCode}`));
        return;
      }
      const chunks = [];
      let total = 0;
      res.on('data', (chunk) => {
        total += chunk.length;
        if (total > 8 * 1024 * 1024) {
          req.destroy();
          reject(new Error('List too large'));
          return;
        }
        chunks.push(chunk);
      });
      res.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')));
    });
    req.on('timeout', () => {
      req.destroy();
      reject(new Error('Timeout'));
    });
    req.on('error', reject);
  });
}

function loadCachedBlocklist(cacheFilePath) {
  try {
    if (!fs.existsSync(cacheFilePath)) return { loaded: 0, updatedAt: 0 };
    const raw = JSON.parse(fs.readFileSync(cacheFilePath, 'utf8'));
    if (Array.isArray(raw?.domains) && raw.domains.length > 0) {
      REMOTE_AD_DOMAINS = new Set(raw.domains);
      return { loaded: REMOTE_AD_DOMAINS.size, updatedAt: Number(raw.updatedAt) || 0 };
    }
  } catch {
    // ignore corrupt cache
  }
  return { loaded: 0, updatedAt: 0 };
}

async function syncRemoteBlocklist(cacheFilePath) {
  const cached = loadCachedBlocklist(cacheFilePath);
  if (cached.loaded > 1000 && Date.now() - cached.updatedAt < ONE_DAY_MS) {
    return cached.loaded;
  }
  const merged = new Set();
  for (const url of REMOTE_BLOCKLIST_URLS) {
    try {
      const txt = await fetchText(url);
      parseHostsDomains(txt, merged);
    } catch {
      // keep trying next list
    }
  }
  if (merged.size > 500) {
    REMOTE_AD_DOMAINS = merged;
    try {
      fs.writeFileSync(
        cacheFilePath,
        JSON.stringify({ updatedAt: Date.now(), domains: Array.from(merged) }),
        'utf8'
      );
    } catch {
      // ignore disk write error
    }
  }
  return REMOTE_AD_DOMAINS.size;
}

// High-confidence ad/tracker/popunder/in-page-push URL paths
const AD_PATH_RE =
  /(\/youtubei\/v1\/player\/ad_break|\/pagead\/|\/api\/stats\/ads|\/api\/stats\/atr|\/get_midroll_info|\/ptracking|\/adserver\/|\/adservice\/|\/adsystem\/|\/prebid[\w.-]*\.js|\/gpt\/pubads|\/show_ads\.js|\/adsbygoogle\.js|\/popunder[\w.-]*\.js|\/pop\.js\?|\/pop\.php|\/afu\.php|\/apu\.php|\/ntfc\.php|\/tag\.min\.js|\/pfe\/current\/|\/400\/\d+|\/401\/\d+|\/500\/\d+|\/aclib\.js|\/invoke\.js|\/atoptions|\/script\/pop|\/in-page[-_]?push|\/inpage|\/vignette[\w.-]*\.js|\/interstitial[\w.-]*\.js|\/push[-_.]?notif|\/i18n\/pixel|\/doubleclick\.net|\/googlesyndication\.com|\/youtubei\/v1\/log_event|\/banners?\/|\/publicidad\/|\/vast[\w.-]*\.xml|\/vpaid[\w.-]*\.js|\/rtb\/|\/adclick|\/adview)/i;

// Suspicious popunder / affiliate / rotating zone query strings used by streaming-site ads
const AD_QUERY_RE =
  /[?&](zoneid|zone_id|zone|zid|idzone|spot_id|widget_id|popunder|clickid|click_id|subid|sub_id|offer_id|aff_id|campaign_id|creative_id|ad_id|adzone|pubid|bannerid|b_id)=/i;

// Subdomain prefixes that strongly indicate dedicated ad/tracking servers on third-party requests
const AD_SUBDOMAIN_RE = /^(ads?|adserver|adservice|adsystem|pagead\d*|pop|popunder|push|inpage|rotator|delivery|trk|tracker|telemetry|analytics|pixel|events?|beacon|syndication|rtb|clicks?|go|out|track|cdn-ads|banners?)\./i;

const YOUTUBE_HOST_RE = /(^|\.)(youtube\.com|youtube-nocookie\.com)$/i;

const GLOBAL_AD_CSS = `
  ins.adsbygoogle,
  .adsbygoogle,
  .adsbygoogle-noablate,
  [id^="google_ads_"],
  [id^="div-gpt-ad"],
  [id*="ScriptRoot"],
  [id*="adcash"],
  [id*="adsbox"],
  [class*="adsbox"],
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
  iframe[src*="exosrv.com"],
  iframe[src*="realsrv.com"],
  iframe[src*="magsrv.com"],
  iframe[src*="syndication."],
  iframe[src*="tsyndicate"],
  iframe[src*="trafficjunky"],
  iframe[src*="trafficstars"],
  iframe[src*="popads.net"],
  iframe[src*="popcash.net"],
  iframe[src*="propellerads"],
  iframe[src*="hilltopads"],
  iframe[src*="clickadu"],
  iframe[src*="adcash"],
  iframe[src*="galaksion"],
  iframe[src*="adsterra"],
  iframe[src*="highperformanceformat"],
  iframe[src*="highrevenuegate"],
  iframe[src*="profitable"],
  iframe[src*="a-ads.com"],
  iframe[src*="adskeeper"],
  a[href*="bet365"],
  a[href*="1xbet"],
  a[href*="caliente.mx"],
  a[href*="codere."],
  a[href*="stake.com"],
  a[href*="melbet."],
  a[href*="mostbet."],
  a[href*="bongacams"],
  a[href*="stripchat"],
  a[href*="chaturbate"],
  a[href*="livejasmin"],
  a[href*="highperformanceformat"],
  a[href*="profitablecpmrate"],
  a[href*="profitablegatecpm"],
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
  .publicidad,
  .publicidad-banner,
  .ads-container,
  .ads-wrapper,
  .ad_banner,
  #banner_ad,
  div[id^="propu"],
  div[class*="propu"],
  div[id*="monetag"],
  div[class*="monetag"],
  div[id*="in-page-push"],
  div[class*="in-page-push"],
  div[id^="vignette"],
  iframe[src*="ntfc.php"],
  iframe[src*="monetag"],
  iframe[src*="propu.sh"],
  iframe[src*="notix"] {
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
  .html5-video-player.ad-showing .html5-main-video,
  .html5-video-player.ad-interrupting .html5-main-video {
    opacity: 0 !important;
  }
`;

const DRM_SAFE_HOST_RE = /(^|\.)(primevideo\.com|primevideo\.tv|amazonvideo\.com|media-amazon\.com|ssl-images-amazon\.com|images-amazon\.com|aiv-cdn\.net|aiv-delivery\.net|pv-cdn\.net|a2z\.com|atv-ps(?:-eu|-fe)?\.amazon\.[a-z.]+|atv-ext(?:-eu|-fe)?\.amazon\.[a-z.]+|api\.amazon\.[a-z.]+|unagi(?:-na|-eu|-fe)?\.amazon\.[a-z.]+|fls-(?:na|eu|fe)\.amazon\.[a-z.]+|cloudfront\.net|akamaihd\.net|disneyplus\.com|bamgrid\.com|dssott\.com|disneystreaming\.com|netflix\.com|nflxvideo\.net|nflxext\.com|nflxso\.net|nflximg\.net|max\.com|hbomax\.com|warnermediacdn\.com|starplus\.com|paramountplus\.com|hulu\.com|hulustream\.com|tv\.apple\.com|crunchyroll\.com|vrv\.co|open\.spotify\.com|scdn\.co)$/i;
const DRM_REFERRER_HOST_RE = /(^|\.)(primevideo\.com|primevideo\.tv|amazonvideo\.com|disneyplus\.com|netflix\.com|max\.com|hbomax\.com|starplus\.com|paramountplus\.com|hulu\.com|tv\.apple\.com)$/i;
const AD_OVERRIDE_ON_SAFE_RE = /(^|\.)(amazon-adsystem\.com|aaxads\.com|doubleclick\.net|googlesyndication\.com|googleadservices\.com|scorecardresearch\.com|moatads\.com|doubleverify\.com|adsafeprotected\.com)$/i;

// Custom user rules (uBlock/hosts syntax) managed at runtime from Power Tools
let CUSTOM_ALLOW_DOMAINS = new Set();
let CUSTOM_BLOCK_DOMAINS = new Set();
let CUSTOM_ALLOW_PATTERNS = [];
let CUSTOM_BLOCK_PATTERNS = [];

function parseCustomFilterRule(rawLine) {
  const line = String(rawLine || '').trim();
  if (!line || line.startsWith('#') || line.startsWith('!')) return null;

  const isAllow = line.startsWith('@@');
  let body = isAllow ? line.slice(2).trim() : line;

  // Hosts format: "0.0.0.0 example.com" or "127.0.0.1 example.com"
  const hostsMatch = body.match(/^(?:0\.0\.0\.0|127\.0\.0\.1)\s+([a-z0-9.-]+\.[a-z]{2,})$/i);
  if (hostsMatch) {
    return { kind: isAllow ? 'allow-domain' : 'block-domain', value: hostsMatch[1].toLowerCase(), raw: line };
  }

  // uBlock domain syntax: "||example.com^" or "||example.com"
  const ubMatch = body.match(/^\|\|([a-z0-9.-]+\.[a-z]{2,})\^?$/i);
  if (ubMatch) {
    return { kind: isAllow ? 'allow-domain' : 'block-domain', value: ubMatch[1].toLowerCase(), raw: line };
  }

  // Plain domain
  if (/^[a-z0-9.-]+\.[a-z]{2,}$/i.test(body)) {
    return { kind: isAllow ? 'allow-domain' : 'block-domain', value: body.toLowerCase(), raw: line };
  }

  // Substring pattern (safe, no catastrophic regex)
  if (body.length >= 3) {
    return { kind: isAllow ? 'allow-pattern' : 'block-pattern', value: body.toLowerCase(), raw: line };
  }
  return null;
}

function setCustomRules(rulesList) {
  const allowD = new Set();
  const blockD = new Set();
  const allowP = [];
  const blockP = [];

  for (const item of Array.isArray(rulesList) ? rulesList : []) {
    if (item && typeof item === 'object' && item.enabled === false) continue;
    const raw = typeof item === 'string' ? item : item?.rule;
    const parsed = parseCustomFilterRule(raw);
    if (!parsed) continue;
    if (parsed.kind === 'allow-domain') allowD.add(parsed.value);
    else if (parsed.kind === 'block-domain') blockD.add(parsed.value);
    else if (parsed.kind === 'allow-pattern') allowP.push(parsed);
    else if (parsed.kind === 'block-pattern') blockP.push(parsed);
  }

  CUSTOM_ALLOW_DOMAINS = allowD;
  CUSTOM_BLOCK_DOMAINS = blockD;
  CUSTOM_ALLOW_PATTERNS = allowP;
  CUSTOM_BLOCK_PATTERNS = blockP;
}

function findDomainInSet(hostname, domainSet) {
  let host = String(hostname || '').toLowerCase().replace(/\.$/, '');
  while (host) {
    if (domainSet.has(host)) return host;
    const dot = host.indexOf('.');
    if (dot === -1) break;
    host = host.slice(dot + 1);
  }
  return null;
}

function matchDomainSet(hostname) {
  return Boolean(findDomainInSet(hostname, BUILTIN_AD_DOMAINS) || findDomainInSet(hostname, REMOTE_AD_DOMAINS));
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

function evaluateRequest(details) {
  const rawUrl = details.url || '';
  if (!rawUrl.startsWith('http://') && !rawUrl.startsWith('https://')) {
    return { blocked: false, rule: null };
  }

  let parsed;
  try {
    parsed = new URL(rawUrl);
  } catch {
    return { blocked: false, rule: null };
  }

  const host = parsed.hostname.toLowerCase();
  const lowerUrl = rawUrl.toLowerCase();
  const resourceType = details.resourceType || '';

  // Never cancel top-level page navigation to a normal website
  if (resourceType === 'mainFrame') {
    return { blocked: false, rule: null };
  }

  // 1. Custom allowlist always wins (per-domain or pattern)
  const customAllow = findDomainInSet(host, CUSTOM_ALLOW_DOMAINS);
  if (customAllow) {
    return { blocked: false, rule: `@@||${customAllow}^` };
  }
  for (const p of CUSTOM_ALLOW_PATTERNS) {
    if (lowerUrl.includes(p.value)) {
      return { blocked: false, rule: p.raw };
    }
  }

  // 2. Custom blocklist rules (uBlock/hosts syntax)
  const customBlock = findDomainInSet(host, CUSTOM_BLOCK_DOMAINS);
  if (customBlock) {
    return { blocked: true, rule: `custom:||${customBlock}^` };
  }
  for (const p of CUSTOM_BLOCK_PATTERNS) {
    if (lowerUrl.includes(p.value)) {
      return { blocked: true, rule: `custom:${p.raw}` };
    }
  }

  // 3. Protect official DRM streaming video CDNs, players, manifests, and license servers BEFORE AD_PATH_RE
  if (DRM_SAFE_HOST_RE.test(host) && !AD_OVERRIDE_ON_SAFE_RE.test(host)) {
    return { blocked: false, rule: null };
  }

  // 4. Protect core search, auth, static, and challenge scripts from false positives
  if (/(^|\.)(www\.google\.[a-z.]+|accounts\.google\.com|consent\.google\.com|ogs\.google\.com|apis\.google\.com|gstatic\.com|recaptcha\.net|challenges\.cloudflare\.com|hcaptcha\.com)$/i.test(host)) {
    return { blocked: false, rule: null };
  }

  // 5. Known ad / tracker / popunder URL paths
  if (AD_PATH_RE.test(rawUrl)) {
    const m = rawUrl.match(AD_PATH_RE);
    return { blocked: true, rule: `path:${m ? m[0] : 'ad-path'}` };
  }

  // 6. Match built-in list OR live-synced 70k+ hosts blocklist
  const builtinHit = findDomainInSet(host, BUILTIN_AD_DOMAINS);
  if (builtinHit) {
    return { blocked: true, rule: `builtin:||${builtinHit}^` };
  }
  const remoteHit = findDomainInSet(host, REMOTE_AD_DOMAINS);
  if (remoteHit) {
    return { blocked: true, rule: `hosts:${remoteHit}` };
  }

  // 7. Third-party checks (never break first-party scripts/assets or DRM streaming players)
  let referrerHost = '';
  try {
    if (details.referrer) referrerHost = new URL(details.referrer).hostname.toLowerCase();
  } catch {
    // ignore
  }
  if (referrerHost && DRM_REFERRER_HOST_RE.test(referrerHost) && !AD_OVERRIDE_ON_SAFE_RE.test(host) && !findDomainInSet(host, BUILTIN_AD_DOMAINS)) {
    return { blocked: false, rule: null };
  }
  const isThirdParty = Boolean(referrerHost && !isSameSite(host, referrerHost));

  if (isThirdParty && (resourceType === 'script' || resourceType === 'subFrame' || resourceType === 'image' || resourceType === 'xhr' || resourceType === 'other')) {
    if (AD_SUBDOMAIN_RE.test(host)) {
      return { blocked: true, rule: `3p-sub:${host}` };
    }
    if (AD_QUERY_RE.test(rawUrl)) {
      const qm = rawUrl.match(AD_QUERY_RE);
      return { blocked: true, rule: `3p-query:${qm ? qm[1] : 'ad-param'}` };
    }
  }

  return { blocked: false, rule: null };
}

function shouldBlockRequest(details) {
  return evaluateRequest(details).blocked;
}

function shouldBlockPopup(rawUrl, sourceUrl) {
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return false;
    if (findDomainInSet(parsed.hostname, CUSTOM_ALLOW_DOMAINS)) return false;
    if (findDomainInSet(parsed.hostname, CUSTOM_BLOCK_DOMAINS)) return true;
    if (matchDomainSet(parsed.hostname) || AD_PATH_RE.test(rawUrl) || AD_QUERY_RE.test(rawUrl)) {
      return true;
    }
    if (sourceUrl) {
      try {
        const srcHost = new URL(sourceUrl).hostname;
        // Block cross-origin ad/redirect subdomains trying to pop under
        if (!isSameSite(parsed.hostname, srcHost) && AD_SUBDOMAIN_RE.test(parsed.hostname)) {
          return true;
        }
      } catch {
        // ignore
      }
    }
    return false;
  } catch {
    return false;
  }
}

module.exports = {
  GLOBAL_AD_CSS,
  YOUTUBE_AD_CSS,
  isYouTubeHost,
  isSameSite,
  evaluateRequest,
  shouldBlockRequest,
  shouldBlockPopup,
  setCustomRules,
  parseCustomFilterRule,
  loadCachedBlocklist,
  syncRemoteBlocklist,
  getBlocklistSize: () => BUILTIN_AD_DOMAINS.size + REMOTE_AD_DOMAINS.size + CUSTOM_BLOCK_DOMAINS.size,
};
