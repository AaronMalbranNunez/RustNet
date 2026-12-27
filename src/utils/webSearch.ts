import type { LangCode } from '../types/rustnet';

export interface KnownSite {
  id: string;
  name: string;
  domain: string;
  url: string;
  searchTemplate: string;
  description: string;
  icon: string;
  accentClass: string;
}

export interface LiveSearchResult {
  id: string;
  title: string;
  url: string;
  displayUrl: string;
  snippet: string;
  source: 'wikipedia' | 'github' | 'site' | 'local';
  stars?: number;
}

const KNOWN_SITES: KnownSite[] = [
  {
    id: 'youtube',
    name: 'YouTube',
    domain: 'youtube.com',
    url: 'https://www.youtube.com',
    searchTemplate: 'https://www.youtube.com/results?search_query={q}',
    description: 'Watch videos, music, tutorials, and live streams directly on YouTube.',
    icon: 'play_circle',
    accentClass: 'text-brand-pink bg-brand-pink/12 border-brand-pink/30',
  },
  {
    id: 'github',
    name: 'GitHub',
    domain: 'github.com',
    url: 'https://github.com',
    searchTemplate: 'https://github.com/search?q={q}',
    description: 'Explore open-source repositories, code, issues, and releases.',
    icon: 'code',
    accentClass: 'text-light-primary dark:text-electric-blue bg-light-primary/12 dark:bg-electric-blue/15 border-light-primary/30 dark:border-electric-blue/30',
  },
  {
    id: 'wikipedia',
    name: 'Wikipedia',
    domain: 'wikipedia.org',
    url: 'https://www.wikipedia.org',
    searchTemplate: 'https://en.wikipedia.org/wiki/Special:Search?search={q}',
    description: 'The free encyclopedia with millions of articles across languages.',
    icon: 'public',
    accentClass: 'text-light-on-surface dark:text-dark-on-surface bg-light-surface-container-high dark:bg-dark-surface-container-high border-light-outline-variant/60 dark:border-dark-outline-variant',
  },
  {
    id: 'google',
    name: 'Google',
    domain: 'google.com',
    url: 'https://www.google.com',
    searchTemplate: 'https://www.google.com/search?q={q}',
    description: 'Search the wider web directly on Google.',
    icon: 'search',
    accentClass: 'text-light-primary dark:text-electric-blue bg-light-primary/12 dark:bg-electric-blue/15 border-light-primary/30 dark:border-electric-blue/30',
  },
  {
    id: 'reddit',
    name: 'Reddit',
    domain: 'reddit.com',
    url: 'https://www.reddit.com',
    searchTemplate: 'https://www.reddit.com/search/?q={q}',
    description: 'Community discussions, forums, and Q&A across thousands of topics.',
    icon: 'forum',
    accentClass: 'text-amber-600 dark:text-amber-400 bg-amber-500/12 border-amber-500/30',
  },
  {
    id: 'stackoverflow',
    name: 'Stack Overflow',
    domain: 'stackoverflow.com',
    url: 'https://stackoverflow.com',
    searchTemplate: 'https://stackoverflow.com/search?q={q}',
    description: 'Programming questions, answers, and code solutions.',
    icon: 'help',
    accentClass: 'text-amber-600 dark:text-amber-400 bg-amber-500/12 border-amber-500/30',
  },
  {
    id: 'mdn',
    name: 'MDN Web Docs',
    domain: 'developer.mozilla.org',
    url: 'https://developer.mozilla.org',
    searchTemplate: 'https://developer.mozilla.org/en-US/search?q={q}',
    description: 'Reference documentation for HTML, CSS, JavaScript, and Web APIs.',
    icon: 'description',
    accentClass: 'text-light-primary dark:text-electric-blue bg-light-primary/12 dark:bg-electric-blue/15 border-light-primary/30 dark:border-electric-blue/30',
  },
  {
    id: 'crates',
    name: 'crates.io',
    domain: 'crates.io',
    url: 'https://crates.io',
    searchTemplate: 'https://crates.io/search?q={q}',
    description: 'The official Rust community package registry.',
    icon: 'inventory_2',
    accentClass: 'text-brand-purple bg-brand-purple/12 border-brand-purple/30',
  },
  {
    id: 'rustbook',
    name: 'The Rust Book',
    domain: 'doc.rust-lang.org',
    url: 'https://doc.rust-lang.org/book/',
    searchTemplate: 'https://doc.rust-lang.org/std/index.html?search={q}',
    description: 'Official documentation and learning guide for Rust.',
    icon: 'menu_book',
    accentClass: 'text-brand-purple bg-brand-purple/12 border-brand-purple/30',
  },
  {
    id: 'twitch',
    name: 'Twitch',
    domain: 'twitch.tv',
    url: 'https://www.twitch.tv',
    searchTemplate: 'https://www.twitch.tv/search?term={q}',
    description: 'Live gaming, coding, and creator broadcasts.',
    icon: 'live_tv',
    accentClass: 'text-brand-purple bg-brand-purple/12 border-brand-purple/30',
  },
  {
    id: 'x',
    name: 'X (Twitter)',
    domain: 'x.com',
    url: 'https://x.com',
    searchTemplate: 'https://x.com/search?q={q}',
    description: 'Real-time news, updates, and public conversations.',
    icon: 'tag',
    accentClass: 'text-light-on-surface dark:text-dark-on-surface bg-light-surface-container-high dark:bg-dark-surface-container-high border-light-outline-variant/60 dark:border-dark-outline-variant',
  },
];

export function getSafeExternalHref(rawUrl: string): string | null {
  const trimmed = rawUrl.trim();
  if (!trimmed) return null;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString();
    }
    return null;
  } catch {
    return null;
  }
}

export function normalizeExternalUrl(raw: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed || /\s/.test(trimmed)) return null;
  if (trimmed.toLowerCase().startsWith('rustnet://')) return null;

  // Explicit http(s) URL
  if (/^https?:\/\//i.test(trimmed)) {
    return getSafeExternalHref(trimmed);
  }

  // Bare domain like youtube.com, www.github.com/rust-lang, youtu.be/abc
  if (/^[a-z0-9-]+(\.[a-z0-9-]+)+(\/.*)?$/i.test(trimmed)) {
    return getSafeExternalHref(`https://${trimmed}`);
  }

  return null;
}

export function extractYouTubeVideoId(raw: string): string | null {
  const urlStr = normalizeExternalUrl(raw);
  if (!urlStr) return null;
  try {
    const u = new URL(urlStr);
    const host = u.hostname.replace(/^www\./i, '').toLowerCase();
    let candidate = '';
    if (host === 'youtu.be') {
      candidate = u.pathname.split('/').filter(Boolean)[0] || '';
    } else if (host === 'youtube.com' || host === 'm.youtube.com' || host === 'music.youtube.com') {
      if (u.pathname === '/watch') {
        candidate = u.searchParams.get('v') || '';
      } else if (u.pathname.startsWith('/shorts/') || u.pathname.startsWith('/embed/') || u.pathname.startsWith('/live/')) {
        candidate = u.pathname.split('/')[2] || '';
      }
    }
    return /^[a-zA-Z0-9_-]{11}$/.test(candidate) ? candidate : null;
  } catch {
    return null;
  }
}

export function detectKnownSites(query: string): KnownSite[] {
  const q = query.trim().toLowerCase();
  if (!q) return [];
  const normalizedUrl = normalizeExternalUrl(q);
  const host = normalizedUrl ? new URL(normalizedUrl).hostname.replace(/^www\./i, '').toLowerCase() : '';

  return KNOWN_SITES.filter((site) => {
    if (host && (host === site.domain || host.endsWith(`.${site.domain}`))) return true;
    const words = q.split(/\s+/);
    return (
      site.id === q ||
      site.name.toLowerCase() === q ||
      site.domain === q ||
      words.includes(site.id) ||
      words.includes(site.name.toLowerCase()) ||
      (site.id === 'youtube' && (q.includes('youtube') || q.includes('youtu.be'))) ||
      (site.id === 'x' && words.includes('twitter')) ||
      (site.id === 'stackoverflow' && q.includes('stack overflow'))
    );
  });
}

export function getKnownSiteById(id: string): KnownSite | undefined {
  return KNOWN_SITES.find((s) => s.id === id);
}

export function buildYouTubeSearchUrl(query: string): string {
  return `https://www.youtube.com/results?search_query=${encodeURIComponent(query.trim() || 'rust programming')}`;
}

export function stripHtmlTags(input: string): string {
  return input
    .replace(/<[^>]*>/g, '')
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .trim();
}

export async function fetchLiveWikipediaResults(query: string, lang: LangCode, signal?: AbortSignal): Promise<LiveSearchResult[]> {
  const clean = query.trim();
  if (!clean) return [];
  const wikiLang = ['en', 'es', 'pt', 'fr'].includes(lang) ? lang : 'en';
  const endpoint = `https://${wikiLang}.wikipedia.org/w/api.php?action=query&list=search&format=json&origin=*&srlimit=6&srsearch=${encodeURIComponent(clean)}`;

  const res = await fetch(endpoint, { signal });
  if (!res.ok) return [];
  const data = (await res.json()) as {
    query?: {
      search?: Array<{ pageid: number; title: string; snippet: string }>;
    };
  };
  const items = data.query?.search || [];
  return items.map((item) => {
    const pageUrl = `https://${wikiLang}.wikipedia.org/wiki/${encodeURIComponent(item.title.replace(/ /g, '_'))}`;
    return {
      id: `wiki-${wikiLang}-${item.pageid}`,
      title: item.title,
      url: pageUrl,
      displayUrl: `${wikiLang}.wikipedia.org › wiki › ${item.title}`,
      snippet: stripHtmlTags(item.snippet),
      source: 'wikipedia',
    };
  });
}

export async function fetchLiveGitHubResults(query: string, signal?: AbortSignal): Promise<LiveSearchResult[]> {
  const clean = query.trim();
  if (!clean) return [];
  const endpoint = `https://api.github.com/search/repositories?q=${encodeURIComponent(clean)}&per_page=4&sort=stars`;

  const res = await fetch(endpoint, {
    signal,
    headers: { Accept: 'application/vnd.github+json' },
  });
  if (!res.ok) return [];
  const data = (await res.json()) as {
    items?: Array<{
      id: number;
      full_name: string;
      html_url: string;
      description: string | null;
      stargazers_count: number;
    }>;
  };
  const items = data.items || [];
  return items.map((repo) => ({
    id: `gh-${repo.id}`,
    title: repo.full_name,
    url: repo.html_url,
    displayUrl: `github.com › ${repo.full_name.replace('/', ' › ')}`,
    snippet: repo.description || 'Open-source repository on GitHub.',
    source: 'github',
    stars: repo.stargazers_count,
  }));
}
