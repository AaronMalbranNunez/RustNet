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

export function matchPasswordsForUrl(url: string | undefined | null, entries: PasswordEntry[]): PasswordEntry[] {
  const currentHost = extractHostname(url);
  if (!currentHost || !entries.length) return [];
  const currentRoot = getRootDomain(currentHost);

  const scored: Array<{ entry: PasswordEntry; score: number }> = [];

  for (const entry of entries) {
    const entryHost = extractHostname(entry.domain);
    const entryRaw = (entry.domain || '').toLowerCase().trim();
    const entryRoot = entryHost ? getRootDomain(entryHost) : '';

    let score = 0;
    if (entryHost && entryHost === currentHost) {
      score = 100;
    } else if (entryHost && (currentHost.endsWith(`.${entryHost}`) || entryHost.endsWith(`.${currentHost}`))) {
      score = 80;
    } else if (entryRoot && currentRoot && entryRoot === currentRoot) {
      score = 60;
    } else if (entryRaw && entryRaw.length >= 4 && currentHost.includes(entryRaw.replace(/\.com$|\.net$|\.org$/i, ''))) {
      // Handle entries like "gmail" vs "mail.google.com" or partial labels
      score = 30;
    } else if (
      (currentRoot === 'google.com' && entryRaw.includes('gmail')) ||
      (currentRoot === 'gmail.com' && entryRoot === 'google.com')
    ) {
      score = 55;
    }

    if (score > 0) {
      scored.push({ entry, score });
    }
  }

  return scored
    .sort((a, b) => b.score - a.score || (b.entry.updatedAt || 0) - (a.entry.updatedAt || 0))
    .map((s) => s.entry);
}
