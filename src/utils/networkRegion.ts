import type { LangCode } from '../types/rustnet';

export interface CountryRegionProfile {
  countryCode: string;
  countryName: string;
  acceptLanguage: string;
  navigatorLanguages: string[];
  hl: string;
  gl: string;
  googleDomain: string;
  uiLang: LangCode;
}

export interface NetworkRegionState extends CountryRegionProfile {
  mode: string; // 'auto' or ISO-3166-1 alpha-2 country code (e.g. 'AR', 'ES', 'US')
  ip: string;
  source: 'ip' | 'timezone' | 'manual' | 'fallback';
  detectedAt: number;
}

export const COUNTRY_REGION_LIST: CountryRegionProfile[] = [
  { countryCode: 'AR', countryName: 'Argentina', acceptLanguage: 'es-AR,es-419;q=0.9,es;q=0.8,en;q=0.7', navigatorLanguages: ['es-AR', 'es-419', 'es', 'en'], hl: 'es-419', gl: 'AR', googleDomain: 'www.google.com.ar', uiLang: 'es' },
  { countryCode: 'ES', countryName: 'España', acceptLanguage: 'es-ES,es;q=0.9,en;q=0.8', navigatorLanguages: ['es-ES', 'es', 'en'], hl: 'es', gl: 'ES', googleDomain: 'www.google.es', uiLang: 'es' },
  { countryCode: 'MX', countryName: 'México', acceptLanguage: 'es-MX,es-419;q=0.9,es;q=0.8,en;q=0.7', navigatorLanguages: ['es-MX', 'es-419', 'es', 'en'], hl: 'es-419', gl: 'MX', googleDomain: 'www.google.com.mx', uiLang: 'es' },
  { countryCode: 'CO', countryName: 'Colombia', acceptLanguage: 'es-CO,es-419;q=0.9,es;q=0.8,en;q=0.7', navigatorLanguages: ['es-CO', 'es-419', 'es', 'en'], hl: 'es-419', gl: 'CO', googleDomain: 'www.google.com.co', uiLang: 'es' },
  { countryCode: 'CL', countryName: 'Chile', acceptLanguage: 'es-CL,es-419;q=0.9,es;q=0.8,en;q=0.7', navigatorLanguages: ['es-CL', 'es-419', 'es', 'en'], hl: 'es-419', gl: 'CL', googleDomain: 'www.google.cl', uiLang: 'es' },
  { countryCode: 'PE', countryName: 'Perú', acceptLanguage: 'es-PE,es-419;q=0.9,es;q=0.8,en;q=0.7', navigatorLanguages: ['es-PE', 'es-419', 'es', 'en'], hl: 'es-419', gl: 'PE', googleDomain: 'www.google.com.pe', uiLang: 'es' },
  { countryCode: 'UY', countryName: 'Uruguay', acceptLanguage: 'es-UY,es-419;q=0.9,es;q=0.8,en;q=0.7', navigatorLanguages: ['es-UY', 'es-419', 'es', 'en'], hl: 'es-419', gl: 'UY', googleDomain: 'www.google.com.uy', uiLang: 'es' },
  { countryCode: 'VE', countryName: 'Venezuela', acceptLanguage: 'es-VE,es-419;q=0.9,es;q=0.8,en;q=0.7', navigatorLanguages: ['es-VE', 'es-419', 'es', 'en'], hl: 'es-419', gl: 'VE', googleDomain: 'www.google.co.ve', uiLang: 'es' },
  { countryCode: 'EC', countryName: 'Ecuador', acceptLanguage: 'es-EC,es-419;q=0.9,es;q=0.8,en;q=0.7', navigatorLanguages: ['es-EC', 'es-419', 'es', 'en'], hl: 'es-419', gl: 'EC', googleDomain: 'www.google.com.ec', uiLang: 'es' },
  { countryCode: 'BO', countryName: 'Bolivia', acceptLanguage: 'es-BO,es-419;q=0.9,es;q=0.8,en;q=0.7', navigatorLanguages: ['es-BO', 'es-419', 'es', 'en'], hl: 'es-419', gl: 'BO', googleDomain: 'www.google.com.bo', uiLang: 'es' },
  { countryCode: 'PY', countryName: 'Paraguay', acceptLanguage: 'es-PY,es-419;q=0.9,es;q=0.8,en;q=0.7', navigatorLanguages: ['es-PY', 'es-419', 'es', 'en'], hl: 'es-419', gl: 'PY', googleDomain: 'www.google.com.py', uiLang: 'es' },
  { countryCode: 'CR', countryName: 'Costa Rica', acceptLanguage: 'es-CR,es-419;q=0.9,es;q=0.8,en;q=0.7', navigatorLanguages: ['es-CR', 'es-419', 'es', 'en'], hl: 'es-419', gl: 'CR', googleDomain: 'www.google.co.cr', uiLang: 'es' },
  { countryCode: 'PA', countryName: 'Panamá', acceptLanguage: 'es-PA,es-419;q=0.9,es;q=0.8,en;q=0.7', navigatorLanguages: ['es-PA', 'es-419', 'es', 'en'], hl: 'es-419', gl: 'PA', googleDomain: 'www.google.com.pa', uiLang: 'es' },
  { countryCode: 'DO', countryName: 'República Dominicana', acceptLanguage: 'es-DO,es-419;q=0.9,es;q=0.8,en;q=0.7', navigatorLanguages: ['es-DO', 'es-419', 'es', 'en'], hl: 'es-419', gl: 'DO', googleDomain: 'www.google.com.do', uiLang: 'es' },
  { countryCode: 'GT', countryName: 'Guatemala', acceptLanguage: 'es-GT,es-419;q=0.9,es;q=0.8,en;q=0.7', navigatorLanguages: ['es-GT', 'es-419', 'es', 'en'], hl: 'es-419', gl: 'GT', googleDomain: 'www.google.com.gt', uiLang: 'es' },
  { countryCode: 'HN', countryName: 'Honduras', acceptLanguage: 'es-HN,es-419;q=0.9,es;q=0.8,en;q=0.7', navigatorLanguages: ['es-HN', 'es-419', 'es', 'en'], hl: 'es-419', gl: 'HN', googleDomain: 'www.google.hn', uiLang: 'es' },
  { countryCode: 'SV', countryName: 'El Salvador', acceptLanguage: 'es-SV,es-419;q=0.9,es;q=0.8,en;q=0.7', navigatorLanguages: ['es-SV', 'es-419', 'es', 'en'], hl: 'es-419', gl: 'SV', googleDomain: 'www.google.com.sv', uiLang: 'es' },
  { countryCode: 'NI', countryName: 'Nicaragua', acceptLanguage: 'es-NI,es-419;q=0.9,es;q=0.8,en;q=0.7', navigatorLanguages: ['es-NI', 'es-419', 'es', 'en'], hl: 'es-419', gl: 'NI', googleDomain: 'www.google.com.ni', uiLang: 'es' },
  { countryCode: 'PR', countryName: 'Puerto Rico', acceptLanguage: 'es-PR,es-419;q=0.9,en-US;q=0.8,en;q=0.7', navigatorLanguages: ['es-PR', 'es-419', 'en-US', 'en'], hl: 'es-419', gl: 'PR', googleDomain: 'www.google.com.pr', uiLang: 'es' },
  { countryCode: 'US', countryName: 'United States', acceptLanguage: 'en-US,en;q=0.9,es;q=0.6', navigatorLanguages: ['en-US', 'en'], hl: 'en', gl: 'US', googleDomain: 'www.google.com', uiLang: 'en' },
  { countryCode: 'GB', countryName: 'United Kingdom', acceptLanguage: 'en-GB,en;q=0.9', navigatorLanguages: ['en-GB', 'en'], hl: 'en-GB', gl: 'GB', googleDomain: 'www.google.co.uk', uiLang: 'en' },
  { countryCode: 'CA', countryName: 'Canada', acceptLanguage: 'en-CA,en;q=0.9,fr-CA;q=0.7', navigatorLanguages: ['en-CA', 'en', 'fr-CA'], hl: 'en', gl: 'CA', googleDomain: 'www.google.ca', uiLang: 'en' },
  { countryCode: 'AU', countryName: 'Australia', acceptLanguage: 'en-AU,en;q=0.9', navigatorLanguages: ['en-AU', 'en'], hl: 'en', gl: 'AU', googleDomain: 'www.google.com.au', uiLang: 'en' },
  { countryCode: 'BR', countryName: 'Brasil', acceptLanguage: 'pt-BR,pt;q=0.9,en;q=0.8', navigatorLanguages: ['pt-BR', 'pt', 'en'], hl: 'pt-BR', gl: 'BR', googleDomain: 'www.google.com.br', uiLang: 'pt' },
  { countryCode: 'PT', countryName: 'Portugal', acceptLanguage: 'pt-PT,pt;q=0.9,en;q=0.8', navigatorLanguages: ['pt-PT', 'pt', 'en'], hl: 'pt-PT', gl: 'PT', googleDomain: 'www.google.pt', uiLang: 'pt' },
  { countryCode: 'FR', countryName: 'France', acceptLanguage: 'fr-FR,fr;q=0.9,en;q=0.8', navigatorLanguages: ['fr-FR', 'fr', 'en'], hl: 'fr', gl: 'FR', googleDomain: 'www.google.fr', uiLang: 'fr' },
  { countryCode: 'DE', countryName: 'Deutschland', acceptLanguage: 'de-DE,de;q=0.9,en;q=0.8', navigatorLanguages: ['de-DE', 'de', 'en'], hl: 'de', gl: 'DE', googleDomain: 'www.google.de', uiLang: 'en' },
  { countryCode: 'IT', countryName: 'Italia', acceptLanguage: 'it-IT,it;q=0.9,en;q=0.8', navigatorLanguages: ['it-IT', 'it', 'en'], hl: 'it', gl: 'IT', googleDomain: 'www.google.it', uiLang: 'en' },
  { countryCode: 'JP', countryName: 'Japan', acceptLanguage: 'ja-JP,ja;q=0.9,en;q=0.8', navigatorLanguages: ['ja-JP', 'ja', 'en'], hl: 'ja', gl: 'JP', googleDomain: 'www.google.co.jp', uiLang: 'en' },
  { countryCode: 'RU', countryName: 'Russia', acceptLanguage: 'ru-RU,ru;q=0.9,en;q=0.7', navigatorLanguages: ['ru-RU', 'ru', 'en'], hl: 'ru', gl: 'RU', googleDomain: 'www.google.ru', uiLang: 'en' },
];

const REGION_BY_CODE = new Map<string, CountryRegionProfile>(
  COUNTRY_REGION_LIST.map((r) => [r.countryCode, r])
);

const TIMEZONE_TO_COUNTRY: Array<[RegExp, string]> = [
  [/^America\/Argentina\//i, 'AR'],
  [/^America\/Buenos_Aires$/i, 'AR'],
  [/^America\/Cordoba$/i, 'AR'],
  [/^America\/Mendoza$/i, 'AR'],
  [/^Europe\/Madrid$/i, 'ES'],
  [/^Atlantic\/Canary$/i, 'ES'],
  [/^America\/Mexico_City$/i, 'MX'],
  [/^America\/Monterrey$/i, 'MX'],
  [/^America\/Tijuana$/i, 'MX'],
  [/^America\/Cancun$/i, 'MX'],
  [/^America\/Bogota$/i, 'CO'],
  [/^America\/Santiago$/i, 'CL'],
  [/^America\/Lima$/i, 'PE'],
  [/^America\/Montevideo$/i, 'UY'],
  [/^America\/Caracas$/i, 'VE'],
  [/^America\/Guayaquil$/i, 'EC'],
  [/^America\/La_Paz$/i, 'BO'],
  [/^America\/Asuncion$/i, 'PY'],
  [/^America\/Costa_Rica$/i, 'CR'],
  [/^America\/Panama$/i, 'PA'],
  [/^America\/Santo_Domingo$/i, 'DO'],
  [/^America\/Guatemala$/i, 'GT'],
  [/^America\/Tegucigalpa$/i, 'HN'],
  [/^America\/El_Salvador$/i, 'SV'],
  [/^America\/Managua$/i, 'NI'],
  [/^America\/Puerto_Rico$/i, 'PR'],
  [/^America\/Sao_Paulo$/i, 'BR'],
  [/^America\/Fortaleza$/i, 'BR'],
  [/^Europe\/Lisbon$/i, 'PT'],
  [/^Europe\/Paris$/i, 'FR'],
  [/^Europe\/London$/i, 'GB'],
  [/^Europe\/Berlin$/i, 'DE'],
  [/^Europe\/Rome$/i, 'IT'],
  [/^Asia\/Tokyo$/i, 'JP'],
  [/^Europe\/Moscow$/i, 'RU'],
  [/^America\/Toronto$/i, 'CA'],
  [/^America\/Vancouver$/i, 'CA'],
  [/^Australia\//i, 'AU'],
  [/^America\/(New_York|Chicago|Denver|Los_Angeles|Phoenix|Detroit)/i, 'US'],
];

export function getRegionProfileForCountry(rawCode: string, fallbackName?: string): CountryRegionProfile {
  const code = String(rawCode || '').trim().toUpperCase();
  const known = REGION_BY_CODE.get(code);
  if (known) return known;
  if (/^[A-Z]{2}$/.test(code)) {
    const navLang = (typeof navigator !== 'undefined' && navigator.language) || 'es-419';
    const baseLang = navLang.split('-')[0].toLowerCase();
    const safeUi: LangCode = baseLang === 'es' || baseLang === 'pt' || baseLang === 'fr' ? baseLang : 'en';
    const hl = safeUi === 'es' ? 'es-419' : safeUi === 'pt' ? 'pt-BR' : safeUi === 'fr' ? 'fr' : 'en';
    return {
      countryCode: code,
      countryName: fallbackName || code,
      acceptLanguage: `${hl},${baseLang};q=0.9,en;q=0.8`,
      navigatorLanguages: [hl, baseLang, 'en'],
      hl,
      gl: code,
      googleDomain: 'www.google.com',
      uiLang: safeUi,
    };
  }
  return REGION_BY_CODE.get('US')!;
}

export function inferRegionFromEnvironment(fallbackUiLang: LangCode = 'es'): NetworkRegionState {
  let code = '';
  try {
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || '';
    for (const [re, cc] of TIMEZONE_TO_COUNTRY) {
      if (re.test(tz)) {
        code = cc;
        break;
      }
    }
  } catch {
    // ignore
  }
  if (!code && typeof navigator !== 'undefined' && navigator.language) {
    const parts = navigator.language.split('-');
    if (parts[1] && REGION_BY_CODE.has(parts[1].toUpperCase())) {
      code = parts[1].toUpperCase();
    } else if (parts[0].toLowerCase() === 'es') {
      code = 'AR';
    } else if (parts[0].toLowerCase() === 'pt') {
      code = 'BR';
    } else if (parts[0].toLowerCase() === 'fr') {
      code = 'FR';
    }
  }
  if (!code) {
    code = fallbackUiLang === 'es' ? 'AR' : fallbackUiLang === 'pt' ? 'BR' : fallbackUiLang === 'fr' ? 'FR' : 'US';
  }
  const prof = getRegionProfileForCountry(code);
  return {
    ...prof,
    mode: 'auto',
    ip: '',
    source: 'timezone',
    detectedAt: Date.now(),
  };
}

async function fetchWithTimeout(url: string, timeoutMs = 4200): Promise<Response> {
  const ctrl = new AbortController();
  const timer = window.setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    return await fetch(url, { signal: ctrl.signal, cache: 'no-store' });
  } finally {
    window.clearTimeout(timer);
  }
}

export async function detectNetworkRegionWeb(fallbackUiLang: LangCode = 'es'): Promise<NetworkRegionState> {
  // 1. Cloudflare edge trace (ultra-fast plain text)
  try {
    const res = await fetchWithTimeout('https://www.cloudflare.com/cdn-cgi/trace', 3800);
    if (res.ok) {
      const txt = await res.text();
      const locMatch = txt.match(/^loc=([A-Z]{2})$/m);
      const ipMatch = txt.match(/^ip=(.+)$/m);
      if (locMatch && locMatch[1]) {
        const prof = getRegionProfileForCountry(locMatch[1]);
        return {
          ...prof,
          mode: 'auto',
          ip: ipMatch ? ipMatch[1].trim() : '',
          source: 'ip',
          detectedAt: Date.now(),
        };
      }
    }
  } catch {
    // try fallback
  }

  // 2. ipwho.is JSON lookup
  try {
    const res = await fetchWithTimeout('https://ipwho.is/', 4200);
    if (res.ok) {
      const data = (await res.json()) as { success?: boolean; ip?: string; country_code?: string; country?: string };
      if (data && data.success !== false && data.country_code) {
        const prof = getRegionProfileForCountry(data.country_code, data.country);
        return {
          ...prof,
          mode: 'auto',
          ip: data.ip || '',
          source: 'ip',
          detectedAt: Date.now(),
        };
      }
    }
  } catch {
    // try fallback
  }

  // 3. ipapi.co fallback
  try {
    const res = await fetchWithTimeout('https://ipapi.co/json/', 4200);
    if (res.ok) {
      const data = (await res.json()) as { ip?: string; country_code?: string; country_name?: string };
      if (data && data.country_code) {
        const prof = getRegionProfileForCountry(data.country_code, data.country_name);
        return {
          ...prof,
          mode: 'auto',
          ip: data.ip || '',
          source: 'ip',
          detectedAt: Date.now(),
        };
      }
    }
  } catch {
    // offline fallback
  }

  return inferRegionFromEnvironment(fallbackUiLang);
}

export function normalizeUrlForRegion(rawUrl: string, region: CountryRegionProfile): string {
  try {
    const u = new URL(rawUrl);
    const host = u.hostname.toLowerCase();
    const isForeignRu = region.countryCode !== 'RU';

    if (isForeignRu && (host === 'google.ru' || host === 'www.google.ru')) {
      u.hostname = region.googleDomain || 'www.google.com';
    } else if (isForeignRu && host === 'mail.google.ru') {
      u.hostname = 'mail.google.com';
    } else if (isForeignRu && host === 'accounts.google.ru') {
      u.hostname = 'accounts.google.com';
    }

    const updatedHost = u.hostname.toLowerCase();
    const isGoogleSite =
      updatedHost === 'mail.google.com' ||
      updatedHost === 'gmail.com' ||
      updatedHost === 'www.gmail.com' ||
      updatedHost.startsWith('accounts.google.') ||
      updatedHost.startsWith('www.google.') ||
      updatedHost === 'google.com';

    if (isGoogleSite) {
      const curHl = (u.searchParams.get('hl') || '').toLowerCase();
      if (isForeignRu && (curHl === 'ru' || curHl.startsWith('ru-'))) {
        u.searchParams.set('hl', region.hl);
      }
      if ((updatedHost === 'mail.google.com' || updatedHost === 'gmail.com' || updatedHost === 'www.gmail.com') && !u.searchParams.get('hl')) {
        u.searchParams.set('hl', region.hl);
      }
      if ((updatedHost.startsWith('www.google.') || updatedHost === 'google.com') && u.pathname.startsWith('/search')) {
        if (!u.searchParams.get('hl')) u.searchParams.set('hl', region.hl);
        if (!u.searchParams.get('gl')) u.searchParams.set('gl', region.gl);
      }
    }
    return u.toString();
  } catch {
    return rawUrl;
  }
}

export function buildGoogleSearchUrl(query: string, region: CountryRegionProfile): string {
  const q = encodeURIComponent(query.trim());
  const domain = region.googleDomain || 'www.google.com';
  return `https://${domain}/search?q=${q}&hl=${encodeURIComponent(region.hl)}&gl=${encodeURIComponent(region.gl)}`;
}
