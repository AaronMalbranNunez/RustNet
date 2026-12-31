import type { BookmarkItem, PasswordEntry } from '../types/rustnet';

function parseCsvRows(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let inQuotes = false;

  for (let i = 0; i < text.length; i += 1) {
    const ch = text[i];
    const next = text[i + 1];

    if (inQuotes) {
      if (ch === '"' && next === '"') {
        cell += '"';
        i += 1;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        cell += ch;
      }
      continue;
    }

    if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      row.push(cell);
      cell = '';
    } else if (ch === '\r' && next === '\n') {
      row.push(cell);
      rows.push(row);
      row = [];
      cell = '';
      i += 1;
    } else if (ch === '\n' || ch === '\r') {
      row.push(cell);
      rows.push(row);
      row = [];
      cell = '';
    } else {
      cell += ch;
    }
  }

  if (cell.length > 0 || row.length > 0) {
    row.push(cell);
    rows.push(row);
  }
  return rows;
}

export function parsePasswordsCsv(csvText: string, sourceLabel = 'CSV'): PasswordEntry[] {
  const rows = parseCsvRows(csvText.replace(/^\uFEFF/, ''));
  if (rows.length < 2) return [];

  const header = rows[0].map((h) => h.trim().toLowerCase());
  const urlIdx = header.findIndex((h) => h === 'url' || h === 'origin' || h === 'website' || h === 'login_uri');
  const nameIdx = header.findIndex((h) => h === 'name' || h === 'title');
  const userIdx = header.findIndex((h) => h === 'username' || h === 'user' || h === 'login_username' || h === 'email');
  const passIdx = header.findIndex((h) => h === 'password' || h === 'pass' || h === 'login_password' || h === 'secret');

  if (passIdx === -1) return [];

  const entries: PasswordEntry[] = [];
  for (let i = 1; i < rows.length; i += 1) {
    const r = rows[i];
    const secret = String(r[passIdx] || '');
    if (!secret) continue;
    const rawUrl = String((urlIdx >= 0 ? r[urlIdx] : '') || (nameIdx >= 0 ? r[nameIdx] : '') || '').trim();
    const rawName = String(nameIdx >= 0 ? r[nameIdx] || '' : '').trim();
    let domain = rawName || rawUrl || 'sitio';
    if (rawUrl) {
      try {
        domain = new URL(/^https?:\/\//i.test(rawUrl) ? rawUrl : `https://${rawUrl}`).hostname.replace(/^www\./, '');
      } catch {
        domain = rawName || rawUrl;
      }
    }
    const username = String(userIdx >= 0 ? r[userIdx] || '' : '').trim() || '(sin usuario)';
    entries.push({
      id: `csv_${Date.now().toString(36)}_${i}`,
      domain,
      username,
      secret,
      sourceBrowser: sourceLabel,
    });
  }
  return entries;
}

export function parseBookmarksHtml(htmlText: string): Array<Omit<BookmarkItem, 'id'>> {
  if (!htmlText) return [];
  const doc = new DOMParser().parseFromString(htmlText, 'text/html');
  const links = Array.from(doc.querySelectorAll('a[href]'));
  const results: Array<Omit<BookmarkItem, 'id'>> = [];
  for (const a of links) {
    const href = (a.getAttribute('href') || '').trim();
    if (!/^https?:\/\//i.test(href)) continue;
    const title = (a.textContent || href).trim() || href;
    results.push({
      title: title.slice(0, 200),
      url: href.slice(0, 2048),
      folder: 'Importados',
      icon: 'star',
    });
  }
  return results.slice(0, 400);
}
