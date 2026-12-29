export type SafetyLevel = 'green' | 'yellow' | 'red';

export interface SiteSafetyResult {
  level: SafetyLevel;
  labelEn: string;
  labelEs: string;
  summaryEn: string;
  summaryEs: string;
  reasonsEn: string[];
  reasonsEs: string[];
  domain: string;
  isHttps: boolean;
  isInternal: boolean;
  score: number;
}

const KNOWN_DANGEROUS_HOSTS = new Set([
  'doubleclick.net',
  'metrics.doubleclick.net',
  'beacon.scorecardresearch.com',
  'pixel.rubiconproject.com',
  'popads.net',
  'popcash.net',
  'propellerads.com',
  'adsterra.com',
  'exoclick.com',
  'trafficjunky.net',
  'hilltopads.com',
  'clickadu.com',
  'juicyads.com',
  'outbrain.com',
  'taboola.com',
  'criteo.com',
  'adnxs.com',
  'pubmatic.com',
  'openx.net',
  'casalemedia.com',
  'adsrvr.org',
  'quantserve.com',
  'bet365.com',
  '1xbet.com',
  'stake.com',
]);

const RISKY_TLDS = new Set([
  'tk',
  'ml',
  'ga',
  'cf',
  'gq',
  'top',
  'click',
  'loan',
  'buzz',
  'work',
  'zip',
  'mov',
  'icu',
  'cfd',
  'rest',
  'cam',
]);

const URL_SHORTENERS = new Set([
  'bit.ly',
  'tinyurl.com',
  't.co',
  'is.gd',
  'goo.gl',
  'ow.ly',
  'rb.gy',
  'shorturl.at',
  'cutt.ly',
  'v.gd',
]);

const TRUSTED_DOMAINS = new Set([
  'rustnet.search',
  'github.com',
  'gitlab.com',
  'youtube.com',
  'youtu.be',
  'wikipedia.org',
  'en.wikipedia.org',
  'es.wikipedia.org',
  'mozilla.org',
  'developer.mozilla.org',
  'rust-lang.org',
  'doc.rust-lang.org',
  'blog.rust-lang.org',
  'crates.io',
  'docs.rs',
  'google.com',
  'www.google.com',
  'duckduckgo.com',
  'search.brave.com',
  'stackoverflow.com',
  'npmjs.com',
  'python.org',
  'nodejs.org',
  'microsoft.com',
  'apple.com',
  'cloudflare.com',
]);

const TRACKING_PARAM_RE = /^(utm_|fbclid|gclid|msclkid|mc_cid|mc_eid|clickid|zoneid|popunder|yclid|_ga)/i;
const SENSITIVE_PATH_RE = /(login|signin|verify|wallet|bank|password|account-update|claim-reward|airdrop|free-nitro|prize)/i;

function hostMatchesSet(host: string, set: Set<string>): boolean {
  if (set.has(host)) return true;
  const parts = host.split('.');
  for (let i = 1; i < parts.length - 1; i++) {
    const sub = parts.slice(i).join('.');
    if (set.has(sub)) return true;
  }
  return false;
}

export function evaluateSiteSafety(
  rawUrl: string,
  context?: { blockedCount?: number; shieldsEnabled?: boolean }
): SiteSafetyResult {
  const input = (rawUrl || '').trim();

  if (!input || input.startsWith('rustnet://')) {
    return {
      level: 'green',
      labelEn: 'Safe',
      labelEs: 'Seguro',
      summaryEn: 'Internal RustNet environment running locally with zero external tracking.',
      summaryEs: 'Entorno interno de RustNet ejecutándose localmente sin rastreo externo.',
      reasonsEn: ['Local sandboxed route', 'Zero third-party scripts', 'Encrypted local state'],
      reasonsEs: ['Ruta local aislada', 'Sin scripts de terceros', 'Estado local cifrado'],
      domain: input || 'rustnet://newtab',
      isHttps: true,
      isInternal: true,
      score: 100,
    };
  }

  let parsed: URL | null = null;
  try {
    parsed = new URL(input.includes('://') ? input : `https://${input}`);
  } catch {
    return {
      level: 'yellow',
      labelEn: 'Caution',
      labelEs: 'Precaución',
      summaryEn: 'Address format could not be verified as a standard domain.',
      summaryEs: 'No se pudo verificar el formato de la dirección como un dominio estándar.',
      reasonsEn: ['Unverified URL format'],
      reasonsEs: ['Formato de URL no verificado'],
      domain: input,
      isHttps: false,
      isInternal: false,
      score: 55,
    };
  }

  const host = parsed.hostname.toLowerCase().replace(/^www\./, '');
  const protocol = parsed.protocol.toLowerCase();
  const isHttps = protocol === 'https:';
  const tld = host.split('.').pop() || '';
  const isIpHost = /^(\d{1,3}\.){3}\d{1,3}$/.test(host) || host.includes(':');
  const hasUserInfo = Boolean(parsed.username || parsed.password);
  const hasPunycode = host.includes('xn--');
  const subdomainDepth = host.split('.').length;

  let score = 95;
  const redFlagsEn: string[] = [];
  const redFlagsEs: string[] = [];
  const warnFlagsEn: string[] = [];
  const warnFlagsEs: string[] = [];
  const goodFlagsEn: string[] = [];
  const goodFlagsEs: string[] = [];

  if (isHttps) {
    goodFlagsEn.push('Encrypted HTTPS connection');
    goodFlagsEs.push('Conexión cifrada HTTPS');
  } else if (protocol === 'http:') {
    score -= 32;
    warnFlagsEn.push('Unencrypted HTTP connection (traffic can be intercepted)');
    warnFlagsEs.push('Conexión HTTP sin cifrar (el tráfico puede ser interceptado)');
  }

  if (hostMatchesSet(host, TRUSTED_DOMAINS)) {
    score = Math.min(100, score + 5);
    goodFlagsEn.push('Recognized & verified domain');
    goodFlagsEs.push('Dominio reconocido y verificado');
  }

  if (hostMatchesSet(host, KNOWN_DANGEROUS_HOSTS)) {
    score -= 75;
    redFlagsEn.push('Known adware, popunder, or aggressive tracker network');
    redFlagsEs.push('Dominio conocido de publicidad agresiva, popunders o rastreo');
  }

  if (hasUserInfo) {
    score -= 60;
    redFlagsEn.push('Contains "@" credentials in URL (common phishing disguise)');
    redFlagsEs.push('Contiene credenciales "@" en la URL (técnica frecuente de phishing)');
  }

  if (hasPunycode) {
    score -= 45;
    redFlagsEn.push('Internationalized punycode domain (possible lookalike spoofing)');
    redFlagsEs.push('Dominio punycode (posible suplantación visual de sitio)');
  }

  if (isIpHost && host !== '127.0.0.1' && host !== 'localhost') {
    score -= isHttps ? 25 : 55;
    const msgEn = 'Direct raw IP host instead of a verified domain name';
    const msgEs = 'Dirección IP directa en lugar de un dominio verificado';
    if (isHttps) {
      warnFlagsEn.push(msgEn);
      warnFlagsEs.push(msgEs);
    } else {
      redFlagsEn.push(msgEn);
      redFlagsEs.push(msgEs);
    }
  }

  if (RISKY_TLDS.has(tld)) {
    score -= 28;
    warnFlagsEn.push(`High-abuse top-level domain (.${tld})`);
    warnFlagsEs.push(`Extensión de dominio con alta tasa de spam/abuso (.${tld})`);
  }

  if (hostMatchesSet(host, URL_SHORTENERS)) {
    score -= 22;
    warnFlagsEn.push('Shortened link masks final destination');
    warnFlagsEs.push('Enlace acortado oculta el destino real');
  }

  if (subdomainDepth >= 4) {
    score -= 18;
    warnFlagsEn.push('Unusually deep subdomain chain');
    warnFlagsEs.push('Cadena inusual de múltiples subdominios');
  }

  const fullPath = `${parsed.pathname}${parsed.search}`.toLowerCase();
  if (!isHttps && SENSITIVE_PATH_RE.test(fullPath)) {
    score -= 40;
    redFlagsEn.push('Sensitive login/account path over unencrypted HTTP');
    redFlagsEs.push('Ruta de acceso o cuenta sensible sobre HTTP sin cifrar');
  } else if (/(claim-reward|airdrop|free-nitro|prize|winner-selected)/i.test(fullPath)) {
    score -= 40;
    redFlagsEn.push('Suspicious promotional/scam URL pattern');
    redFlagsEs.push('Patrón sospechoso de estafa o premio falso en la URL');
  }

  let trackingParamCount = 0;
  parsed.searchParams.forEach((_v, k) => {
    if (TRACKING_PARAM_RE.test(k)) trackingParamCount += 1;
  });
  if (trackingParamCount > 0) {
    score -= Math.min(18, trackingParamCount * 6);
    warnFlagsEn.push(`${trackingParamCount} tracking parameter(s) detected in link`);
    warnFlagsEs.push(`${trackingParamCount} parámetro(s) de rastreo detectados en el enlace`);
  }

  const blocked = context?.blockedCount || 0;
  if (blocked >= 12) {
    score -= 15;
    warnFlagsEn.push(`${blocked} trackers/ads intercepted on this page`);
    warnFlagsEs.push(`${blocked} rastreadores/anuncios interceptados en esta página`);
  } else if (blocked > 0 && context?.shieldsEnabled !== false) {
    goodFlagsEn.push(`${blocked} tracker(s) stripped cleanly by RustNet`);
    goodFlagsEs.push(`${blocked} rastreador(es) bloqueados por RustNet`);
  }

  score = Math.max(0, Math.min(100, score));

  let level: SafetyLevel = 'green';
  if (redFlagsEn.length > 0 || score < 50) {
    level = 'red';
  } else if (warnFlagsEn.length > 0 || score < 82) {
    level = 'yellow';
  }

  const reasonsEn = [...redFlagsEn, ...warnFlagsEn, ...goodFlagsEn];
  const reasonsEs = [...redFlagsEs, ...warnFlagsEs, ...goodFlagsEs];

  if (level === 'red') {
    return {
      level,
      labelEn: 'Dangerous',
      labelEs: 'Peligroso',
      summaryEn: 'High risk detected. Avoid entering passwords, personal data, or downloading files.',
      summaryEs: 'Alto riesgo detectado. Evitá ingresar contraseñas, datos personales o descargar archivos.',
      reasonsEn,
      reasonsEs,
      domain: host || input,
      isHttps,
      isInternal: false,
      score,
    };
  }

  if (level === 'yellow') {
    return {
      level,
      labelEn: 'Caution',
      labelEs: 'Precaución',
      summaryEn: 'Some risk or privacy signals found. Verify the domain before trusting it.',
      summaryEs: 'Se detectaron señales de precaución o falta de cifrado. Verificá el sitio antes de confiar.',
      reasonsEn,
      reasonsEs,
      domain: host || input,
      isHttps,
      isInternal: false,
      score,
    };
  }

  return {
    level,
    labelEn: 'Safe',
    labelEs: 'Seguro',
    summaryEn: 'Clean reputation and encrypted transport with no danger signals detected.',
    summaryEs: 'Reputación limpia y conexión cifrada sin señales de peligro detectadas.',
    reasonsEn: reasonsEn.length > 0 ? reasonsEn : ['Clean HTTPS connection'],
    reasonsEs: reasonsEs.length > 0 ? reasonsEs : ['Conexión HTTPS limpia'],
    domain: host || input,
    isHttps,
    isInternal: false,
    score,
  };
}
