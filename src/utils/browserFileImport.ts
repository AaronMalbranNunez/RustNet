import type { BookmarkItem, PasswordEntry } from '../types/rustnet';

function detectDelimiter(text: string): string {
  const firstLine = text.split(/\r?\n/, 1)[0] || '';
  const commas = (firstLine.match(/,/g) || []).length;
  const semis = (firstLine.match(/;/g) || []).length;
  const tabs = (firstLine.match(/\t/g) || []).length;
  if (semis > commas && semis >= tabs) return ';';
  if (tabs > commas && tabs > semis) return '\t';
  return ',';
}

function parseCsvRows(text: string, delimiter: string): string[][] {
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
    } else if (ch === delimiter) {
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

function normalizeImportedDomain(rawUrl: string, rawName: string): string {
  const trimmed = rawUrl.trim();
  const androidMatch = trimmed.match(/^android:\/\/[^@]*@([a-z0-9._-]+)/i);
  if (androidMatch?.[1]) {
    if (rawName && rawName.includes('.')) return rawName.toLowerCase().replace(/^www\./, '');
    const parts = androidMatch[1].toLowerCase().split('.').filter(Boolean);
    const ignore = new Set(['com', 'org', 'net', 'io', 'tv', 'app', 'android', 'mobile', 'client', 'prod', 'www']);
    const meaningful = parts.filter((p) => !ignore.has(p) && p.length >= 2);
    if (meaningful.length > 0) return `${meaningful[0]}.com`;
    return rawName || androidMatch[1];
  }
  if (trimmed) {
    try {
      const parsed = new URL(/^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`);
      if (parsed.hostname) return parsed.hostname.toLowerCase().replace(/^www\./, '');
    } catch {
      // fall through
    }
  }
  return rawName || trimmed || 'sitio';
}

export function parsePasswordsCsv(csvText: string, sourceLabel = 'CSV'): PasswordEntry[] {
  const cleanText = csvText.replace(/^\uFEFF/, '');
  const delimiter = detectDelimiter(cleanText);
  const rows = parseCsvRows(cleanText, delimiter);
  if (rows.length < 2) return [];

  const header = rows[0].map((h) => h.trim().toLowerCase());
  const urlIdx = header.findIndex((h) =>
    ['url', 'origin', 'website', 'login_uri', 'sitio', 'dominio', 'dirección', 'direccion', 'página', 'pagina'].includes(h)
  );
  const nameIdx = header.findIndex((h) => ['name', 'title', 'nombre', 'título', 'titulo'].includes(h));
  const userIdx = header.findIndex((h) =>
    ['username', 'user', 'login_username', 'email', 'usuario', 'correo', 'nombre de usuario'].includes(h)
  );
  const passIdx = header.findIndex((h) =>
    ['password', 'pass', 'login_password', 'secret', 'contraseña', 'contrasena', 'clave'].includes(h)
  );

  if (passIdx === -1) return [];

  const entries: PasswordEntry[] = [];
  for (let i = 1; i < rows.length; i += 1) {
    const r = rows[i];
    const secret = String(r[passIdx] || '');
    if (!secret) continue;
    const rawUrl = String((urlIdx >= 0 ? r[urlIdx] : '') || '').trim();
    const rawName = String(nameIdx >= 0 ? r[nameIdx] || '' : '').trim();
    const domain = normalizeImportedDomain(rawUrl, rawName);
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
