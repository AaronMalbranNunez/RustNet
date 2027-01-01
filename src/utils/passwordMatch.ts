import type { PasswordEntry } from '../types/rustnet';

const SECOND_LEVEL_TLDS = new Set([
  'co.uk',
  'org.uk',
  'ac.uk',
  'com.ar',
  'com.mx',
  'com.br',
  'com.co',
  'com.cl',
  'com.pe',
  'com.es',
  'com.au',
  'co.jp',
  'co.nz',
  'co.za',
]);

export function extractHostname(raw: string | undefined | null): string {
  const value = String(raw || '').trim();
  if (!value) return '';
  // Support Chrome/Edge exported android://hash@com.kick.mobile/ URLs
  const androidMatch = value.match(/^android:\/\/[^@]*@([a-z0-9._-]+)/i);
  if (androidMatch?.[1]) {
    const pkgParts = androidMatch[1].toLowerCase().split('.').filter(Boolean);
    const ignore = new Set(['com', 'org', 'net', 'io', 'tv', 'app', 'android', 'mobile', 'client', 'prod', 'www']);
    const meaningful = pkgParts.filter((p) => !ignore.has(p) && p.length >= 2);
    if (meaningful.length > 0) {
      return `${meaningful[0]}.com`;
    }
  }
  try {
    const withProto = /^https?:\/\//i.test(value) ? value : `https://${value}`;
    const u = new URL(withProto);
    if (u.protocol !== 'http:' && u.protocol !== 'https:') return '';
    return u.hostname.toLowerCase().replace(/^www\./, '');
  } catch {
    const cleaned = value
      .toLowerCase()
      .replace(/^https?:\/\//, '')
      .replace(/^www\./, '')
      .split('/')[0]
      .split('?')[0]
      .split(':')[0]
      .trim();
    return cleaned.includes('.') ? cleaned : '';
  }
}

export function getRootDomain(hostname: string): string {
  const clean = hostname.toLowerCase().replace(/^www\./, '').trim();
  if (!clean) return '';
  const parts = clean.split('.').filter(Boolean);
  if (parts.length <= 2) return clean;
  const lastTwo = parts.slice(-2).join('.');
  if (SECOND_LEVEL_TLDS.has(lastTwo) && parts.length >= 3) {
    return parts.slice(-3).join('.');
  }
  return lastTwo;
}

function getBrandLabel(hostnameOrRaw: string): string {
  const host = extractHostname(hostnameOrRaw);
  const root = host ? getRootDomain(host) : '';
  const base = (root || hostnameOrRaw.toLowerCase().trim()).split('.')[0] || '';
  return base.replace(/[^a-z0-9-]/g, '');
}

function normalizeAliasRoot(root: string): string {
  if (root === 'twitter.com' || root === 'x.com') return 'x.com';
  if (root === 'gmail.com') return 'google.com';
  return root;
}

export function matchPasswordsForUrl(url: string | undefined | null, entries: PasswordEntry[]): PasswordEntry[] {
  const currentHost = extractHostname(url);
  if (!currentHost || !entries.length) return [];
  const currentRoot = getRootDomain(currentHost);
  const currentAlias = normalizeAliasRoot(currentRoot);
  const currentBrand = getBrandLabel(currentHost);

  const scored: Array<{ entry: PasswordEntry; score: number }> = [];

  for (const entry of entries) {
    const entryHost = extractHostname(entry.domain);
    const entryRaw = (entry.domain || '').toLowerCase().trim();
    const entryRoot = entryHost ? getRootDomain(entryHost) : '';
    const entryAlias = entryRoot ? normalizeAliasRoot(entryRoot) : '';
    const entryBrand = getBrandLabel(entryRaw);

    let score = 0;
    if (entryHost && entryHost === currentHost) {
      score = 100;
    } else if (entryHost && (currentHost.endsWith(`.${entryHost}`) || entryHost.endsWith(`.${currentHost}`))) {
      score = 85;
    } else if (entryRoot && currentRoot && entryRoot === currentRoot) {
      score = 75;
    } else if (entryAlias && currentAlias && entryAlias === currentAlias) {
      score = 65;
    } else if (
      entryBrand.length >= 3 &&
      currentBrand.length >= 3 &&
      entryBrand === currentBrand
    ) {
      // Matches android://...@com.kick.mobile/, "Kick", "kick.tv", "id.kick.com"
      score = 50;
    } else if (
      entryRaw.length >= 4 &&
      !entryRaw.includes(' ') &&
      currentHost.includes(entryRaw.replace(/\.(com|net|org|tv|io|gg|ar|es|mx)$/i, ''))
    ) {
      score = 30;
    }

    if (score > 0) {
      scored.push({ entry, score });
    }
  }

  return scored
    .sort((a, b) => b.score - a.score || (b.entry.updatedAt || 0) - (a.entry.updatedAt || 0))
    .map((s) => s.entry);
}
