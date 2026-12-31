import React, { createContext, useContext, useEffect, useState, useCallback } from 'react';
import { I18N } from '../data/i18n';
import {
  INITIAL_BANGS,
  INITIAL_BOOKMARKS,
  INITIAL_DOWNLOADS,
  INITIAL_EXTENSIONS,
  INITIAL_HISTORY,
  INITIAL_READING_LIST,
  READER_ARTICLES,
} from '../data/seedData';
import { detectKnownSites, extractYouTubeVideoId, normalizeExternalUrl } from '../utils/webSearch';
import { getDesktopBridge, isDesktopBrowser, type VideoDownloadQuality } from '../utils/desktopBridge';
import { checkLocalOverflow, installLocalAuditCollectors, runLocalPageAudit } from '../utils/auditRunner';
import { evaluateSiteSafety, type SiteSafetyResult } from '../utils/siteSafety';
import type { AuditViewportPreset, SiteAuditReport } from '../types/audit';
import type { ProfileItem, SplitViewState, WorkspaceItem } from '../types/powerTools';
import type {
  BangItem,
  BookmarkItem,
  BrowserTab,
  DownloadItem,
  ExtensionItem,
  HistoryEntryPoint,
  HistoryItem,
  LangCode,
  PrivacySettings,
  ReadingListItem,
  RouteId,
  ShieldsState,
  SyncSettings,
} from '../types/rustnet';

interface NavigateOptions {
  query?: string;
  articleId?: string;
  newTab?: boolean;
  isPrivate?: boolean;
  title?: string;
  pushHistory?: boolean;
}

interface BrowserContextValue {
  lang: LangCode;
  setLang: (lang: LangCode) => void;
  t: (key: string) => string;
  isDark: boolean;
  toggleTheme: () => void;
  tabs: BrowserTab[];
  activeTabId: string;
  activeTab: BrowserTab;
  selectTab: (id: string) => void;
  addNewTab: (options?: { isPrivate?: boolean; route?: RouteId; query?: string; articleId?: string }) => void;
  closeTab: (id: string) => void;
  navigate: (route: RouteId, options?: NavigateOptions) => void;
  openSettingsTab: (route: RouteId) => void;
  openWebUrl: (url: string, options?: { newTab?: boolean; isPrivate?: boolean }) => void;
  isDesktop: boolean;
  goBack: () => void;
  goForward: () => void;
  reloadTab: () => void;
  toggleReaderMode: () => void;
  submitOmnibox: (raw: string) => void;
  shieldsOpen: boolean;
  setShieldsOpen: React.Dispatch<React.SetStateAction<boolean>>;
  safetyOpen: boolean;
  setSafetyOpen: React.Dispatch<React.SetStateAction<boolean>>;
  siteSafety: SiteSafetyResult;
  siteSafetyEnabled: boolean;
  tabSwitcherOpen: boolean;
  setTabSwitcherOpen: React.Dispatch<React.SetStateAction<boolean>>;
  mobileMenuOpen: boolean;
  setMobileMenuOpen: React.Dispatch<React.SetStateAction<boolean>>;
  contextMenuOpen: boolean;
  setContextMenuOpen: React.Dispatch<React.SetStateAction<boolean>>;
  closeTabsByGroup: (isPrivate: boolean) => void;
  shields: ShieldsState;
  toggleShieldField: (field: keyof Pick<ShieldsState, 'siteEnabled' | 'blockTrackers' | 'httpsUpgrade' | 'blockFingerprinting'>) => void;
  privacy: PrivacySettings;
  updatePrivacy: (patch: Partial<PrivacySettings>) => void;
  resetAllPreferences: () => void;
  sync: SyncSettings;
  toggleSync: (field: keyof SyncSettings) => void;
  bangs: BangItem[];
  toggleBang: (id: string) => void;
  addBang: (bang: Omit<BangItem, 'id' | 'enabled' | 'isCustom'>) => void;
  deleteBang: (id: string) => void;
  bookmarks: BookmarkItem[];
  addBookmark: (bm: Omit<BookmarkItem, 'id'>) => void;
  deleteBookmark: (id: string) => void;
  isCurrentBookmarked: boolean;
  toggleCurrentBookmark: () => void;
  readingList: ReadingListItem[];
  saveToReadingList: (item: Omit<ReadingListItem, 'id'>) => void;
  removeReadingItem: (id: string) => void;
  downloads: DownloadItem[];
  downloadsOpen: boolean;
  setDownloadsOpen: React.Dispatch<React.SetStateAction<boolean>>;
  downloadsIndicatorVisible: boolean;
  toggleDownloadPause: (id: string) => void;
  cancelDownload: (id: string) => void;
  clearDownloads: () => void;
  showDownloadInFolder: (dl: DownloadItem) => void;
  openDownloadFile: (dl: DownloadItem) => void;
  retryDownload: (dl: DownloadItem) => void;
  turboDownloadsEnabled: boolean;
  toggleTurboDownloads: () => void;
  downloadQuality: VideoDownloadQuality;
  setDownloadQuality: (quality: VideoDownloadQuality) => void;
  startTurboDownload: (url: string, filename?: string, quality?: VideoDownloadQuality) => Promise<{ ok: boolean; error?: string }>;
  openDownloadsFolder: () => void;
  historyItems: HistoryItem[];
  removeHistoryItem: (id: string) => void;
  clearHistory: () => void;
  clearAllBrowsingData: () => void;
  extensions: ExtensionItem[];
  devMode: boolean;
  setDevMode: (val: boolean) => void;
  toggleExtension: (id: string) => void;
  installExtension: (ext: ExtensionItem) => void;
  countryFilter: string;
  setCountryFilter: (val: string) => void;
  dateFilter: string;
  setDateFilter: (val: string) => void;
  toast: string | null;
  showToast: (msg: string) => void;
  reloadPulse: number;
  activeDomain: string;
  currentBlockedCount: number;
  viewportPreset: AuditViewportPreset;
  setViewportPreset: (preset: AuditViewportPreset) => void;
  auditReport: SiteAuditReport | null;
  auditRunning: boolean;
  runSiteAudit: (sourceTabId?: string) => void;
  closeSiteAudit: () => void;
  omniboxFocusNonce: number;
  // Intermediate & Advanced Tools
  workspaces: WorkspaceItem[];
  saveWorkspace: (name: string, color?: string) => void;
  restoreWorkspace: (id: string) => void;
  deleteWorkspace: (id: string) => void;
  profiles: ProfileItem[];
  activeProfileId: string;
  createProfile: (name: string, color?: string) => void;
  switchProfile: (id: string) => void;
  deleteProfile: (id: string) => void;
  splitView: SplitViewState;
  toggleSplitView: (initialUrl?: string) => void;
  setSplitViewUrl: (url: string) => void;
  setSplitViewRatio: (ratio: number) => void;
  commandPaletteOpen: boolean;
  setCommandPaletteOpen: React.Dispatch<React.SetStateAction<boolean>>;
  autoSuspendMinutes: number;
  setAutoSuspendMinutes: (mins: number) => void;
  toggleTabMute: (tabId: string) => void;
  suspendTab: (tabId: string) => void;
  wakeTab: (tabId: string) => void;
  toggleDevTools: () => void;
  closeDevTools: () => void;
  triggerPip: (tabId?: string) => void;
  captureScreenshot: (tabId?: string) => void;
  exportPdf: (tabId?: string) => void;
  clearCurrentSiteData: (tabId?: string) => Promise<void>;
}

const DEFAULT_PRIVACY: PrivacySettings = {
  blockingLevel: 'aggressive',
  searchEngine: 'google',
  httpsOnly: true,
  antiFingerprint: true,
  preventWebRtc: true,
  stripTrackingParams: true,
  privateInstantAnswers: true,
  totalBlockedAllTime: 14290,
  proxyVpn: {
    enabled: false,
    protocol: 'socks5',
    host: '127.0.0.1',
    port: 1080,
  },
};

const DEFAULT_SHIELDS: ShieldsState = {
  siteEnabled: true,
  blockTrackers: true,
  httpsUpgrade: true,
  blockFingerprinting: true,
  trackersBlocked: 128,
  scriptsBlocked: 14,
  fingerprintsBlocked: 3,
};

const DEFAULT_SYNC: SyncSettings = {
  passwords: true,
  history: true,
  bookmarks: true,
  openTabs: false,
};

function getRouteMeta(route: RouteId, query?: string, articleId?: string, lang: LangCode = 'en'): { title: string; icon: string; url: string } {
  const dict = I18N[lang] || I18N.en;
  const q = (query || 'rust programming language').trim();
  const encQ = encodeURIComponent(q).replace(/%20/g, '+');
  switch (route) {
    case 'newtab':
      return { title: dict.tabNewTab || 'New Tab', icon: 'travel_explore', url: 'rustnet://newtab' };
    case 'private':
      return { title: dict.tabPrivate || 'Private Tab', icon: 'visibility_off', url: 'rustnet://private' };
    case 'search':
      return { title: q, icon: 'search', url: `https://rustnet.search/q?text=${encQ}` };
    case 'images':
      return { title: `${q} — ${dict.tabImages || 'Images'}`, icon: 'image', url: `https://rustnet.search/images?q=${encQ}` };
    case 'news':
      return { title: `${q} — ${dict.tabNews || 'News'}`, icon: 'newspaper', url: `https://rustnet.search/news?q=${encQ}` };
    case 'videos':
      return { title: `${q} — ${dict.tabVideos || 'Videos'}`, icon: 'play_circle', url: `https://rustnet.search/videos?q=${encQ}` };
    case 'reader': {
      const art = READER_ARTICLES[articleId || 'memory-safety'] || READER_ARTICLES['memory-safety'];
      return {
        title: `${dict.readerMode || 'Reader'} — ${art.id === 'memory-safety' ? 'Memory Safety in Rust' : art.title}`,
        icon: 'auto_stories',
        url: art.url,
      };
    }
    case 'tools':
      return { title: dict.tabPowerTools || 'Power Tools', icon: 'handyman', url: 'rustnet://tools' };
    case 'advanced':
      return { title: lang === 'es' ? 'Herramientas Avanzadas' : 'Advanced Tools', icon: 'terminal', url: 'rustnet://advanced' };
    case 'audit':
      return { title: dict.tabAudit || 'Site Audit', icon: 'troubleshoot', url: 'rustnet://audit' };
    case 'settings-privacy':
      return { title: dict.tabPrivacy || 'Settings — Privacy & Shields', icon: 'settings', url: 'rustnet://settings/privacy' };
    case 'settings-account':
      return { title: dict.tabAccount || 'Account & Browser Import', icon: 'person', url: 'rustnet://settings/account' };
    case 'settings-extensions':
      return { title: dict.tabExtensions || 'Extensions Manager', icon: 'extension', url: 'rustnet://extensions' };
    case 'settings-bookmarks':
      return { title: dict.tabBookmarks || 'Bookmarks & Reading', icon: 'bookmarks', url: 'rustnet://bookmarks' };
    case 'settings-bangs':
      return { title: dict.tabBangs || 'Settings — Bangs & Shortcuts', icon: 'bolt', url: 'rustnet://settings/bangs' };
    case 'settings-downloads':
      return { title: dict.tabDownloads || 'Downloads & History', icon: 'folder_open', url: 'rustnet://downloads' };
    case 'web': {
      const target = query || 'https://www.youtube.com';
      let host = target;
      try {
        host = new URL(target).hostname.replace(/^www\./, '');
      } catch {
        // keep raw
      }
      return { title: host, icon: 'language', url: target };
    }
  }
}

function makeTab(id: string, route: RouteId, query = 'rust programming language', articleId = 'memory-safety', isPrivate = false): BrowserTab {
  const meta = getRouteMeta(route, query, articleId);
  const entry: HistoryEntryPoint = { route, url: meta.url, query, articleId, title: meta.title };
  return {
    id,
    title: meta.title,
    icon: meta.icon,
    route,
    url: meta.url,
    query,
    articleId,
    isPrivate,
    history: [entry],
    historyIndex: 0,
  };
}

function readJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

const BrowserContext = createContext<BrowserContextValue | null>(null);

export const BrowserProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [lang, setLangState] = useState<LangCode>(() => {
    const saved = localStorage.getItem('rustnet_lang');
    return saved && saved in I18N ? (saved as LangCode) : 'en';
  });

  const [isDark, setIsDark] = useState<boolean>(() => {
    const saved = localStorage.getItem('rustnet_theme');
    return saved ? saved === 'dark' : true;
  });

  const [tabs, setTabs] = useState<BrowserTab[]>(() => [
    makeTab('tab-1', 'newtab', 'rust async'),
    makeTab('tab-2', 'reader', 'rust programming language', 'memory-safety'),
    makeTab('tab-3', 'search', 'crates.io — tokio'),
  ]);
  const [activeTabId, setActiveTabId] = useState<string>('tab-1');
  const [omniboxFocusNonce, setOmniboxFocusNonce] = useState<number>(1);

  const [shieldsOpen, setShieldsOpen] = useState(false);
  const [safetyOpen, setSafetyOpen] = useState(false);
  const [downloadsOpen, setDownloadsOpen] = useState(false);
  const [tabSwitcherOpen, setTabSwitcherOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [contextMenuOpen, setContextMenuOpen] = useState(false);
  const [downloadsIndicatorVisible, setDownloadsIndicatorVisible] = useState(false);
  const dlAutoCloseRef = React.useRef<number | null>(null);
  const dlAutoHideRef = React.useRef<number | null>(null);
  const dlSpeedTrackerRef = React.useRef<Map<string, { mb: number; ts: number; speed: number }>>(new Map());
  const [shields, setShields] = useState<ShieldsState>(() => readJson('rustnet_shields', DEFAULT_SHIELDS));
  const [privacy, setPrivacy] = useState<PrivacySettings>(() => {
    const saved = readJson<Partial<PrivacySettings>>('rustnet_privacy', DEFAULT_PRIVACY);
    const validEngines = new Set(['google', 'brave', 'bing', 'rustnet']);
    const searchEngine = saved.searchEngine && validEngines.has(saved.searchEngine) ? saved.searchEngine : 'google';
    const rawProxy = saved.proxyVpn;
    const validProtos = new Set(['socks5', 'http', 'https']);
    const proxyVpn = {
      enabled: Boolean(rawProxy?.enabled),
      protocol: rawProxy?.protocol && validProtos.has(rawProxy.protocol) ? rawProxy.protocol : 'socks5',
      host: rawProxy?.host || '127.0.0.1',
      port: Number(rawProxy?.port) >= 1 && Number(rawProxy?.port) <= 65535 ? Number(rawProxy?.port) : 1080,
    };
    return { ...DEFAULT_PRIVACY, ...saved, searchEngine, proxyVpn };
  });
  const [sync, setSync] = useState<SyncSettings>(() => readJson('rustnet_sync', DEFAULT_SYNC));
  const [bangs, setBangs] = useState<BangItem[]>(() => readJson('rustnet_bangs', INITIAL_BANGS));
  const [bookmarks, setBookmarks] = useState<BookmarkItem[]>(() => readJson('rustnet_bookmarks', INITIAL_BOOKMARKS));
  const [readingList, setReadingList] = useState<ReadingListItem[]>(() => readJson('rustnet_reading_list', INITIAL_READING_LIST));
  const [downloads, setDownloads] = useState<DownloadItem[]>(() => (getDesktopBridge() ? [] : INITIAL_DOWNLOADS));
  const [turboDownloadsEnabled, setTurboDownloadsEnabled] = useState<boolean>(() => {
    const saved = localStorage.getItem('rustnet_turbo_downloads');
    return saved === null ? true : saved === 'true';
  });
  const [downloadQuality, setDownloadQualityState] = useState<VideoDownloadQuality>(() => {
    const saved = localStorage.getItem('rustnet_download_quality');
    if (saved === 'best' || saved === '1080' || saved === '720' || saved === '480' || saved === '360' || saved === 'audio') {
      return saved;
    }
    return 'best';
  });
  const [historyItems, setHistoryItems] = useState<HistoryItem[]>(() => readJson('rustnet_history', INITIAL_HISTORY));
  const [extensions, setExtensions] = useState<ExtensionItem[]>(() => {
    const saved = readJson<ExtensionItem[]>('rustnet_extensions', INITIAL_EXTENSIONS);
    const existingIds = new Set(saved.map((e) => e.id));
    const missingBuiltins = INITIAL_EXTENSIONS.filter((e) => !existingIds.has(e.id));
    return missingBuiltins.length > 0 ? [...missingBuiltins, ...saved] : saved;
  });
  const [devMode, setDevMode] = useState(false);

  const [countryFilter, setCountryFilter] = useState('Global');
  const [dateFilter, setDateFilter] = useState('Any time');
  const [toast, setToast] = useState<string | null>(null);
  const [reloadPulse, setReloadPulse] = useState(0);
  const [viewportPreset, setViewportPresetState] = useState<AuditViewportPreset>('auto');
  const [auditReport, setAuditReport] = useState<SiteAuditReport | null>(null);
  const [auditRunning, setAuditRunning] = useState(false);

  const [workspaces, setWorkspaces] = useState<WorkspaceItem[]>(() =>
    readJson<WorkspaceItem[]>('rustnet_workspaces', [])
  );
  const [profiles, setProfiles] = useState<ProfileItem[]>(() =>
    readJson<ProfileItem[]>('rustnet_profiles', [
      { id: 'default', name: 'Principal', color: '#3B82F6', icon: 'person' },
    ])
  );
  const [activeProfileId, setActiveProfileId] = useState<string>(() =>
    localStorage.getItem('rustnet_active_profile') || 'default'
  );
  const [splitView, setSplitView] = useState<SplitViewState>({
    enabled: false,
    url: 'https://developer.mozilla.org',
    ratio: 0.5,
  });
  const [commandPaletteOpen, setCommandPaletteOpen] = useState(false);
  const [autoSuspendMinutes, setAutoSuspendMinutesState] = useState<number>(() => {
    const raw = Number(localStorage.getItem('rustnet_auto_suspend_min') || 0);
    return Number.isFinite(raw) && raw >= 0 ? raw : 0;
  });

  useEffect(() => {
    installLocalAuditCollectors();
  }, []);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
  }, []);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 2600);
    return () => window.clearTimeout(timer);
  }, [toast]);

  // Apply theme class to document root
  useEffect(() => {
    document.documentElement.classList.toggle('dark', isDark);
    localStorage.setItem('rustnet_theme', isDark ? 'dark' : 'light');
  }, [isDark]);

  // Apply language & localize built-in tab titles
  useEffect(() => {
    document.documentElement.lang = lang;
    localStorage.setItem('rustnet_lang', lang);
    getDesktopBridge()?.setLang?.(lang);
    setTabs((prev) =>
      prev.map((tab) => {
        if (tab.route === 'web' || tab.route === 'search') return tab;
        const meta = getRouteMeta(tab.route, tab.query, tab.articleId, lang);
        return { ...tab, title: meta.title };
      })
    );
  }, [lang]);

  // Persist user data locally
  useEffect(() => {
    localStorage.setItem('rustnet_shields', JSON.stringify(shields));
  }, [shields]);
  useEffect(() => {
    localStorage.setItem('rustnet_privacy', JSON.stringify(privacy));
  }, [privacy]);
  useEffect(() => {
    localStorage.setItem('rustnet_turbo_downloads', String(turboDownloadsEnabled));
    getDesktopBridge()?.setTurboDownloads?.(turboDownloadsEnabled);
  }, [turboDownloadsEnabled]);
  useEffect(() => {
    localStorage.setItem('rustnet_download_quality', downloadQuality);
  }, [downloadQuality]);
  useEffect(() => {
    localStorage.setItem('rustnet_sync', JSON.stringify(sync));
  }, [sync]);
  useEffect(() => {
    localStorage.setItem('rustnet_bangs', JSON.stringify(bangs));
  }, [bangs]);
  useEffect(() => {
    localStorage.setItem('rustnet_bookmarks', JSON.stringify(bookmarks));
  }, [bookmarks]);
  useEffect(() => {
    localStorage.setItem('rustnet_reading_list', JSON.stringify(readingList));
  }, [readingList]);
  useEffect(() => {
    localStorage.setItem('rustnet_history', JSON.stringify(historyItems));
  }, [historyItems]);
  useEffect(() => {
    localStorage.setItem('rustnet_extensions', JSON.stringify(extensions));
  }, [extensions]);
  useEffect(() => {
    localStorage.setItem('rustnet_workspaces', JSON.stringify(workspaces));
  }, [workspaces]);
  useEffect(() => {
    localStorage.setItem('rustnet_profiles', JSON.stringify(profiles));
  }, [profiles]);
  useEffect(() => {
    localStorage.setItem('rustnet_active_profile', activeProfileId);
  }, [activeProfileId]);
  useEffect(() => {
    localStorage.setItem('rustnet_auto_suspend_min', String(autoSuspendMinutes));
  }, [autoSuspendMinutes]);

  // Global keyboard shortcuts (Ctrl+K / Cmd+K for Command Palette, Escape to close)
  useEffect(() => {
    const onKey = (ev: KeyboardEvent) => {
      const mod = ev.ctrlKey || ev.metaKey;
      const k = ev.key.toLowerCase();
      if (mod && !ev.shiftKey && !ev.altKey && k === 'k') {
        ev.preventDefault();
        setCommandPaletteOpen((prev) => !prev);
      } else if (ev.key === 'Escape' && commandPaletteOpen) {
        setCommandPaletteOpen(false);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [commandPaletteOpen]);

  // Gentle simulated active download progress (web preview only; real desktop downloads use Electron events)
  useEffect(() => {
    const hasSimulatedActive = downloads.some((d) => !d.isReal && d.status === 'downloading');
    if (!hasSimulatedActive) return;
    const timer = window.setInterval(() => {
      setDownloads((prev) =>
        prev.map((d) => {
          if (d.isReal || d.status !== 'downloading') return d;
          const next = Math.min(d.totalMb, d.downloadedMb + 2.4);
          if (next >= d.totalMb) {
            return {
              ...d,
              downloadedMb: d.totalMb,
              speedMbps: 0,
              status: 'completed',
              timestamp: tRef.current('justNow'),
              icon: 'package_2',
              sha256Verified: true,
            };
          }
          return { ...d, downloadedMb: Number(next.toFixed(1)) };
        })
      );
    }, 1500);
    return () => window.clearInterval(timer);
  }, [downloads]);

  // Firefox-style auto-hide for downloads toolbar indicator once all downloads finish
  useEffect(() => {
    const hasActive = downloads.some((d) => d.status === 'downloading' || d.status === 'paused');
    if (hasActive) {
      if (dlAutoHideRef.current) {
        window.clearTimeout(dlAutoHideRef.current);
        dlAutoHideRef.current = null;
      }
      if (downloads.some((d) => d.isReal && d.status === 'downloading')) {
        setDownloadsIndicatorVisible(true);
      }
      return;
    }
    if (downloadsIndicatorVisible && !downloadsOpen) {
      if (dlAutoHideRef.current) window.clearTimeout(dlAutoHideRef.current);
      dlAutoHideRef.current = window.setTimeout(() => {
        setDownloadsIndicatorVisible(false);
        dlAutoHideRef.current = null;
      }, 8000);
    }
    return () => {
      if (dlAutoHideRef.current) {
        window.clearTimeout(dlAutoHideRef.current);
        dlAutoHideRef.current = null;
      }
    };
  }, [downloads, downloadsIndicatorVisible, downloadsOpen]);

  const setLang = useCallback((next: LangCode) => setLangState(next), []);

  const t = useCallback(
    (key: string) => {
      return I18N[lang]?.[key] || I18N.en[key] || key;
    },
    [lang]
  );

  const toggleTheme = useCallback(() => setIsDark((prev) => !prev), []);

  const activeTab = tabs.find((tab) => tab.id === activeTabId) || tabs[0];

  const selectTab = useCallback((id: string) => {
    setActiveTabId(id);
    setShieldsOpen(false);
    setSafetyOpen(false);
    setTabs((prev) =>
      prev.map((tab) => {
        if (tab.id !== id) return tab;
        const updated = { ...tab, lastActiveAt: Date.now() };
        if (tab.suspended && tab.route === 'web' && tab.webUrl) {
          getDesktopBridge()?.openUrl(tab.id, tab.webUrl, tab.isPrivate, tab.profileId || activeProfileId);
          return { ...updated, suspended: false, webLoading: true };
        }
        return updated;
      })
    );
  }, [activeProfileId]);

  const addNewTab = useCallback((options?: { isPrivate?: boolean; route?: RouteId; query?: string; articleId?: string }) => {
    const id = `tab-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    const isPrivate = Boolean(options?.isPrivate);
    const route = options?.route || (isPrivate ? 'private' : 'newtab');
    const tab = makeTab(id, route, options?.query || 'rust programming language', options?.articleId || 'memory-safety', isPrivate);
    setTabs((prev) => [...prev, tab]);
    setActiveTabId(id);
    setShieldsOpen(false);
    setSafetyOpen(false);
    if (route === 'newtab' || route === 'private') {
      setOmniboxFocusNonce((n) => n + 1);
    }
  }, []);

  const isDesktop = isDesktopBrowser();

  const closeTab = useCallback(
    (id: string) => {
      getDesktopBridge()?.closeTab(id);
      setTabs((prev) => {
        if (prev.length === 1) {
          const fresh = makeTab(`tab-${Date.now()}`, 'newtab');
          setActiveTabId(fresh.id);
          setOmniboxFocusNonce((n) => n + 1);
          return [fresh];
        }
        const idx = prev.findIndex((t) => t.id === id);
        const next = prev.filter((t) => t.id !== id);
        if (activeTabId === id) {
          const neighbor = next[Math.max(0, idx - 1)] || next[0];
          setActiveTabId(neighbor.id);
        }
        return next;
      });
    },
    [activeTabId]
  );

  const closeTabsByGroup = useCallback((isPrivate: boolean) => {
    setTabs((prev) => {
      const closing = prev.filter((t) => Boolean(t.isPrivate) === isPrivate);
      const bridge = getDesktopBridge();
      closing.forEach((t) => bridge?.closeTab(t.id));
      const remaining = prev.filter((t) => Boolean(t.isPrivate) !== isPrivate);
      if (remaining.length === 0) {
        const fresh = makeTab(`tab-${Date.now()}`, 'newtab');
        setActiveTabId(fresh.id);
        return [fresh];
      }
      if (!remaining.some((t) => t.id === activeTabId)) {
        setActiveTabId(remaining[0].id);
      }
      return remaining;
    });
  }, [activeTabId]);

  // Sync Electron WebContentsView visibility with active tab & overlays
  const prevTabRouteRef = React.useRef<{ id: string; route: RouteId }>({ id: activeTab.id, route: activeTab.route });
  useEffect(() => {
    const bridge = getDesktopBridge();
    const prev = prevTabRouteRef.current;
    const sameTabLeftWeb = prev.id === activeTab.id && prev.route === 'web' && activeTab.route !== 'web';
    prevTabRouteRef.current = { id: activeTab.id, route: activeTab.route };
    if (!bridge) return;
    bridge.syncTab(activeTab.id, activeTab.route === 'web', sameTabLeftWeb);
  }, [activeTab.id, activeTab.route]);

  useEffect(() => {
    const bridge = getDesktopBridge();
    if (!bridge) return;
    bridge.setProxy(privacy.proxyVpn).catch(() => {});
  }, [privacy.proxyVpn.enabled, privacy.proxyVpn.protocol, privacy.proxyVpn.host, privacy.proxyVpn.port]);

  useEffect(() => {
    const bridge = getDesktopBridge();
    if (!bridge) return;
    bridge.setOverlayOpen(
      shieldsOpen ||
        safetyOpen ||
        downloadsOpen ||
        tabSwitcherOpen ||
        mobileMenuOpen ||
        contextMenuOpen ||
        commandPaletteOpen
    );
  }, [shieldsOpen, safetyOpen, downloadsOpen, tabSwitcherOpen, mobileMenuOpen, contextMenuOpen, commandPaletteOpen]);

  const tRef = React.useRef(t);
  tRef.current = t;

  // Listen for real Chromium tab navigation, blocked trackers, popups, and downloads
  useEffect(() => {
    const bridge = getDesktopBridge();
    if (!bridge) return;

    const unsubUpdate = bridge.onTabUpdated((payload) => {
      setTabs((prev) =>
        prev.map((tab) => {
          if (tab.id !== payload.tabId) return tab;
          return {
            ...tab,
            url: payload.url ?? tab.url,
            webUrl: payload.url ?? tab.webUrl,
            title: payload.title ?? tab.title,
            webLoading: payload.loading ?? tab.webLoading,
            canWebGoBack: payload.canGoBack ?? tab.canWebGoBack,
            canWebGoForward: payload.canGoForward ?? tab.canWebGoForward,
            webBlocked: payload.blocked ?? tab.webBlocked,
            readerActive: payload.readerActive ?? tab.readerActive,
            audible: payload.audible ?? tab.audible,
            muted: payload.muted ?? tab.muted,
          };
        })
      );
    });

    const unsubBlocked = bridge.onBlockedCount(({ tabId, count }) => {
      setTabs((prev) => prev.map((t) => (t.id === tabId ? { ...t, webBlocked: count } : t)));
    });

    const unsubNewTab = bridge.onOpenUrlInNewTab(({ url, isPrivate }) => {
      const id = `tab-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      const tab = makeTab(id, 'web', url, undefined, isPrivate);
      tab.webUrl = url;
      tab.profileId = activeProfileId;
      tab.lastActiveAt = Date.now();
      setTabs((prev) => [...prev, tab]);
      setActiveTabId(id);
      bridge.openUrl(id, url, isPrivate, activeProfileId);
    });

    const unsubExit = bridge.onExitWebView(({ tabId }) => {
      setTabs((prev) =>
        prev.map((t) =>
          t.id === tabId
            ? {
                ...t,
                route: 'newtab',
                title: tRef.current('tabNewTab'),
                icon: 'travel_explore',
                url: 'rustnet://newtab',
                webUrl: undefined,
                webLoading: false,
                readerActive: false,
              }
            : t
        )
      );
    });

    const unsubDl = bridge.onDownloadUpdate((dl) => {
      let isNewStart = false;
      let computedSpeed = typeof dl.speedMbps === 'number' ? dl.speedMbps : 0;
      if (dl.status === 'downloading' && typeof dl.speedMbps !== 'number') {
        const now = Date.now();
        const prevTrack = dlSpeedTrackerRef.current.get(dl.id);
        if (prevTrack && now - prevTrack.ts >= 400) {
          const deltaMb = Math.max(0, dl.downloadedMb - prevTrack.mb);
          const sec = (now - prevTrack.ts) / 1000;
          computedSpeed = Number((deltaMb / sec).toFixed(1));
          dlSpeedTrackerRef.current.set(dl.id, { mb: dl.downloadedMb, ts: now, speed: computedSpeed });
        } else if (prevTrack) {
          computedSpeed = prevTrack.speed;
        } else {
          dlSpeedTrackerRef.current.set(dl.id, { mb: dl.downloadedMb, ts: now, speed: 0 });
        }
      } else if (dl.status !== 'downloading') {
        dlSpeedTrackerRef.current.delete(dl.id);
      }
      setDownloads((prev) => {
        const exists = prev.find((item) => item.id === dl.id);
        isNewStart = !exists && dl.status === 'downloading';
        const entry: DownloadItem = {
          id: dl.id,
          filename: dl.filename,
          url: dl.url,
          domain: dl.domain,
          sizeLabel: dl.totalMb > 0 ? `${dl.totalMb} MB` : dl.downloadedMb > 0 ? `${dl.downloadedMb} MB` : '...',
          totalMb: dl.totalMb,
          downloadedMb: dl.downloadedMb,
          speedMbps: dl.status === 'downloading' ? computedSpeed : 0,
          status: dl.status,
          timestamp: dl.status === 'completed' ? tRef.current('justNow') : tRef.current('inProgress'),
          icon: dl.status === 'completed' ? 'package_2' : dl.status === 'cancelled' ? 'error' : 'downloading',
          sha256Verified: dl.status === 'completed',
          savePath: dl.savePath,
          isReal: true,
        };
        if (exists) return prev.map((item) => (item.id === dl.id ? entry : item));
        return [entry, ...prev];
      });

      setDownloadsIndicatorVisible(true);
      if (isNewStart) {
        setShieldsOpen(false);
        setSafetyOpen(false);
        setDownloadsOpen(true);
        if (dlAutoCloseRef.current) window.clearTimeout(dlAutoCloseRef.current);
        dlAutoCloseRef.current = window.setTimeout(() => {
          setDownloadsOpen(false);
          dlAutoCloseRef.current = null;
        }, 4500);
      }
    });

    return () => {
      unsubUpdate();
      unsubBlocked();
      unsubNewTab();
      unsubExit();
      unsubDl();
    };
  }, [activeProfileId]);

  const navigate = useCallback(
    (route: RouteId, options?: NavigateOptions) => {
      setShieldsOpen(false);
      setSafetyOpen(false);
      if (options?.newTab) {
        addNewTab({
          isPrivate: options.isPrivate,
          route,
          query: options.query,
          articleId: options.articleId,
        });
        return;
      }

      setTabs((prev) =>
        prev.map((tab) => {
          if (tab.id !== activeTabId) return tab;
          const query = options?.query !== undefined ? options.query : tab.query;
          const articleId = options?.articleId !== undefined ? options.articleId : tab.articleId;
          const isPrivate = options?.isPrivate !== undefined ? options.isPrivate : route === 'private' ? true : tab.isPrivate;
          const meta = getRouteMeta(route, query, articleId, lang);
          const entry: HistoryEntryPoint = {
            route,
            url: meta.url,
            query,
            articleId,
            title: options?.title || meta.title,
          };
          const truncated = tab.history.slice(0, tab.historyIndex + 1);
          const shouldPush = options?.pushHistory !== false;
          const nextHistory = shouldPush ? [...truncated, entry] : truncated;
          const nextIndex = shouldPush ? nextHistory.length - 1 : tab.historyIndex;

          // Record history locally ONLY for non-private tabs
          if (!isPrivate && (route === 'search' || route === 'images' || route === 'news' || route === 'videos' || route === 'reader')) {
            const now = new Date();
            const hh = String(now.getHours()).padStart(2, '0');
            const mm = String(now.getMinutes()).padStart(2, '0');
            setHistoryItems((hPrev) => {
              const entryUrl = meta.url;
              if (hPrev[0]?.url === entryUrl) return hPrev;
              return [
                {
                  id: `hist-${Date.now()}`,
                  time: `${hh}:${mm}`,
                  title: entry.title,
                  url: entryUrl,
                  route,
                  articleId,
                  query,
                },
                ...hPrev.slice(0, 29),
              ];
            });
          }

          return {
            ...tab,
            route,
            title: options?.title || meta.title,
            icon: meta.icon,
            url: meta.url,
            query,
            articleId,
            isPrivate,
            history: nextHistory,
            historyIndex: nextIndex,
            readerActive: route === 'reader',
          };
        })
      );
    },
    [activeTabId, addNewTab, lang]
  );

  const openSettingsTab = useCallback(
    (route: RouteId) => {
      setShieldsOpen(false);
      setSafetyOpen(false);
      // Reuse an already-open tab for the same settings/tools group so the video tab stays intact
      const existing = tabs.find((tab) =>
        route.startsWith('settings-') ? tab.route.startsWith('settings-') : tab.route === route
      );
      if (existing) {
        setActiveTabId(existing.id);
        if (existing.route !== route) {
          const meta = getRouteMeta(route, existing.query, existing.articleId, lang);
          setTabs((prev) =>
            prev.map((tab) =>
              tab.id === existing.id
                ? { ...tab, route, url: meta.url, title: meta.title, icon: meta.icon }
                : tab
            )
          );
        }
        return;
      }
      addNewTab({ route });
    },
    [tabs, lang, addNewTab]
  );

  const openWebUrl = useCallback(
    (rawUrl: string, options?: { newTab?: boolean; isPrivate?: boolean }) => {
      const safe = normalizeExternalUrl(rawUrl);
      if (!safe) return;
      const bridge = getDesktopBridge();
      if (!bridge) {
        // Fallback inside normal web browser preview
        navigate('search', { query: safe, newTab: options?.newTab, isPrivate: options?.isPrivate });
        return;
      }

      setShieldsOpen(false);
      setSafetyOpen(false);
      if (options?.newTab) {
        const id = `tab-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
        const isPrivate = Boolean(options.isPrivate);
        const tab = makeTab(id, 'web', safe, undefined, isPrivate);
        tab.webUrl = safe;
        tab.profileId = activeProfileId;
        tab.lastActiveAt = Date.now();
        tab.history = [{ route: 'web', url: safe, query: safe, webUrl: safe, title: tab.title }];
        tab.webLoading = true;
        setTabs((prev) => [...prev, tab]);
        setActiveTabId(id);
        bridge.openUrl(id, safe, isPrivate, activeProfileId);
        return;
      }

      const targetTabId = activeTab.id;
      const isPrivate = options?.isPrivate !== undefined ? options.isPrivate : activeTab.isPrivate;
      const meta = getRouteMeta('web', safe);
      setTabs((prev) =>
        prev.map((tab) => {
          if (tab.id !== targetTabId) return tab;
          const entry: HistoryEntryPoint = {
            route: 'web',
            url: safe,
            query: safe,
            webUrl: safe,
            title: meta.title,
          };
          const truncated = tab.history.slice(0, tab.historyIndex + 1);
          const nextHistory = [...truncated, entry];
          return {
            ...tab,
            route: 'web',
            title: meta.title,
            icon: 'language',
            url: safe,
            webUrl: safe,
            webLoading: true,
            isPrivate,
            history: nextHistory,
            historyIndex: nextHistory.length - 1,
          };
        })
      );
      if (!isPrivate) {
        const now = new Date();
        const hh = String(now.getHours()).padStart(2, '0');
        const mm = String(now.getMinutes()).padStart(2, '0');
        setHistoryItems((hPrev) => [
          {
            id: `hist-${Date.now()}`,
            time: `${hh}:${mm}`,
            title: meta.title,
            url: safe,
            route: 'web',
            query: safe,
          },
          ...hPrev.filter((h) => h.url !== safe).slice(0, 29),
        ]);
      }
      bridge.openUrl(targetTabId, safe, isPrivate, activeProfileId);
    },
    [activeTab.id, activeTab.isPrivate, activeProfileId, navigate]
  );

  const goBack = useCallback(() => {
    setShieldsOpen(false);
    setSafetyOpen(false);
    const bridge = getDesktopBridge();
    if (bridge && activeTab.route === 'web') {
      bridge.goBack(activeTab.id);
      return;
    }
    setTabs((prev) =>
      prev.map((tab) => {
        if (tab.id !== activeTabId || tab.historyIndex <= 0) return tab;
        const nextIndex = tab.historyIndex - 1;
        const entry = tab.history[nextIndex];
        const meta = getRouteMeta(entry.route, entry.query, entry.articleId, lang);
        return {
          ...tab,
          route: entry.route,
          url: entry.url,
          webUrl: entry.webUrl ?? (entry.route === 'web' ? entry.url : tab.webUrl),
          title: entry.title || meta.title,
          icon: meta.icon,
          query: entry.query || tab.query,
          articleId: entry.articleId,
          historyIndex: nextIndex,
        };
      })
    );
  }, [activeTab.id, activeTab.route, activeTabId, lang]);

  const goForward = useCallback(() => {
    setShieldsOpen(false);
    setSafetyOpen(false);
    const bridge = getDesktopBridge();
    if (bridge && activeTab.route === 'web') {
      bridge.goForward(activeTab.id);
      return;
    }
    setTabs((prev) =>
      prev.map((tab) => {
        if (tab.id !== activeTabId || tab.historyIndex >= tab.history.length - 1) return tab;
        const nextIndex = tab.historyIndex + 1;
        const entry = tab.history[nextIndex];
        const meta = getRouteMeta(entry.route, entry.query, entry.articleId, lang);
        return {
          ...tab,
          route: entry.route,
          url: entry.url,
          webUrl: entry.webUrl ?? (entry.route === 'web' ? entry.url : tab.webUrl),
          title: entry.title || meta.title,
          icon: meta.icon,
          query: entry.query || tab.query,
          articleId: entry.articleId,
          historyIndex: nextIndex,
        };
      })
    );
  }, [activeTab.id, activeTab.route, activeTabId, lang]);

  const reloadTab = useCallback(() => {
    const bridge = getDesktopBridge();
    if (bridge && activeTab.route === 'web') {
      bridge.reload(activeTab.id);
      return;
    }
    setReloadPulse((n) => n + 1);
    showToast(t('reloadedToast'));
  }, [activeTab.id, activeTab.route, showToast, t]);

  const toggleReaderMode = useCallback(() => {
    const bridge = getDesktopBridge();
    if (bridge && activeTab.route === 'web') {
      bridge
        .toggleReaderMode(activeTab.id, isDark, {
          exitLabel: t('exitReader'),
          minReadLabel: t('readerMinutesRead'),
          noContentLabel: t('readerNoContent'),
        })
        .then((res) => {
          if (res?.ok) {
            setTabs((prev) =>
              prev.map((tab) => (tab.id === activeTab.id ? { ...tab, readerActive: res.active } : tab))
            );
            showToast(res.active ? t('readerModeOn') : t('readerModeOff'));
          } else {
            showToast(res?.reason || t('readerNoContent'));
          }
        })
        .catch(() => {
          showToast(t('readerNoContent'));
        });
      return;
    }

    // If currently on dedicated Reader article route, toggle back out
    if (activeTab.route === 'reader') {
      if (activeTab.historyIndex > 0) {
        goBack();
      } else {
        navigate('newtab');
      }
      return;
    }

    // Otherwise toggle distraction-free in-page Reader Mode right on the current tab without navigating away
    setTabs((prev) =>
      prev.map((tab) =>
        tab.id === activeTab.id ? { ...tab, readerActive: !tab.readerActive } : tab
      )
    );
    showToast(activeTab.readerActive ? t('readerModeOff') : t('readerModeOn'));
  }, [activeTab.id, activeTab.route, activeTab.historyIndex, activeTab.readerActive, isDark, t, showToast, goBack, navigate]);

  const submitOmnibox = useCallback(
    (rawInput: string) => {
      const value = rawInput.trim();
      if (!value) return;

      // Internal rustnet:// routes
      const lower = value.toLowerCase();
      if (lower === 'rustnet://newtab') return navigate('newtab');
      if (lower === 'rustnet://private') return navigate('private', { isPrivate: true });
      if (lower === 'rustnet://tools') return navigate('tools');
      if (lower === 'rustnet://advanced') return navigate('advanced');
      if (lower === 'rustnet://audit') return navigate('audit');
      if (lower.startsWith('rustnet://reader')) {
        const matched = Object.keys(READER_ARTICLES).find((id) => lower.includes(id));
        return navigate('reader', { articleId: matched || 'memory-safety' });
      }
      if (lower === 'rustnet://settings/privacy') return navigate('settings-privacy');
      if (lower === 'rustnet://settings/account') return navigate('settings-account');
      if (lower === 'rustnet://settings/bangs') return navigate('settings-bangs');
      if (lower === 'rustnet://extensions') return navigate('settings-extensions');
      if (lower === 'rustnet://bookmarks') return navigate('settings-bookmarks');
      if (lower === 'rustnet://downloads') return navigate('settings-downloads');

      // Check !bang shortcuts
      if (value.startsWith('!')) {
        const [prefix, ...restParts] = value.split(/\s+/);
        const queryPart = restParts.join(' ');
        const matchedBang = bangs.find((b) => b.enabled && b.prefix.toLowerCase() === prefix.toLowerCase());
        if (matchedBang) {
          const effectiveQuery = queryPart || (prefix.toLowerCase() === '!yt' ? 'rust programming' : matchedBang.name);
          const targetUrl = matchedBang.template.replace('{q}', encodeURIComponent(effectiveQuery));
          if (isDesktopBrowser()) {
            openWebUrl(targetUrl);
            return;
          }
          showToast(`Bang ${matchedBang.prefix} → ${matchedBang.name}`);
          if (prefix.toLowerCase() === '!yt') {
            navigate('videos', { query: effectiveQuery });
          } else {
            navigate('search', { query: queryPart ? `${matchedBang.name} ${queryPart}` : targetUrl });
          }
          return;
        }
      }

      // Check URL search routes
      if (lower.includes('rustnet.search/images')) {
        const match = value.match(/[?&]q=([^&]+)/);
        const q = match ? decodeURIComponent(match[1].replace(/\+/g, ' ')) : 'nordic aurora night';
        return navigate('images', { query: q });
      }
      if (lower.includes('rustnet.search/news')) {
        const match = value.match(/[?&]q=([^&]+)/);
        const q = match ? decodeURIComponent(match[1].replace(/\+/g, ' ')) : 'rust programming language';
        return navigate('news', { query: q });
      }
      if (lower.includes('rustnet.search/videos')) {
        const match = value.match(/[?&]q=([^&]+)/);
        const q = match ? decodeURIComponent(match[1].replace(/\+/g, ' ')) : 'rust programming language';
        return navigate('videos', { query: q });
      }
      if (lower.includes('rustnet.search')) {
        const match = value.match(/[?&](?:text|q)=([^&]+)/);
        const q = match ? decodeURIComponent(match[1].replace(/\+/g, ' ')) : 'rust programming language';
        return navigate('search', { query: q });
      }

      // Inside real Electron desktop browser: open ANY URL directly in Chromium!
      const extUrl = normalizeExternalUrl(value);
      if (extUrl) {
        if (isDesktopBrowser()) {
          return openWebUrl(extUrl);
        }
        const ytId = extractYouTubeVideoId(value);
        if (ytId) {
          return navigate('videos', { query: value });
        }
        return navigate('search', { query: extUrl });
      }

      // If desktop user types a bare known site name (e.g. "youtube", "github"), open it directly
      if (isDesktopBrowser()) {
        const matched = detectKnownSites(value);
        if (matched.length > 0 && value.toLowerCase().trim() === matched[0].id) {
          return openWebUrl(matched[0].url);
        }
        if (value.toLowerCase().trim() === matched[0]?.name.toLowerCase()) {
          return openWebUrl(matched[0].url);
        }

        const engine = privacy.searchEngine || 'google';
        const enc = encodeURIComponent(value);
        if (engine === 'google') {
          return openWebUrl(`https://www.google.com/search?q=${enc}`);
        }
        if (engine === 'brave') {
          return openWebUrl(`https://search.brave.com/search?q=${enc}`);
        }
        if (engine === 'bing') {
          return openWebUrl(`https://www.bing.com/search?q=${enc}`);
        }
        // 'rustnet' uses built-in search screen below
      }

      navigate('search', { query: value });
    },
    [bangs, navigate, openWebUrl, privacy.searchEngine, showToast]
  );

  const toggleShieldField = useCallback(
    (field: keyof Pick<ShieldsState, 'siteEnabled' | 'blockTrackers' | 'httpsUpgrade' | 'blockFingerprinting'>) => {
      setShields((prev) => {
        const nextVal = !prev[field];
        if (field === 'siteEnabled') {
          getDesktopBridge()?.setShields(activeTab.id, nextVal);
        }
        return { ...prev, [field]: nextVal };
      });
    },
    [activeTab.id]
  );

  const updatePrivacy = useCallback((patch: Partial<PrivacySettings>) => {
    setPrivacy((prev) => ({ ...prev, ...patch }));
  }, []);

  const resetAllPreferences = useCallback(() => {
    setPrivacy(DEFAULT_PRIVACY);
    setShields(DEFAULT_SHIELDS);
    setSync(DEFAULT_SYNC);
    setBangs(INITIAL_BANGS);
    showToast(t('prefsRestoredToast'));
  }, [showToast, t]);

  const toggleSync = useCallback((field: keyof SyncSettings) => {
    setSync((prev) => ({ ...prev, [field]: !prev[field] }));
  }, []);

  const toggleBang = useCallback((id: string) => {
    setBangs((prev) => prev.map((b) => (b.id === id ? { ...b, enabled: !b.enabled } : b)));
  }, []);

  const addBang = useCallback(
    (bang: Omit<BangItem, 'id' | 'enabled' | 'isCustom'>) => {
      const normalizedPrefix = bang.prefix.startsWith('!') ? bang.prefix : `!${bang.prefix}`;
      const newItem: BangItem = {
        id: `bang-${Date.now()}`,
        prefix: normalizedPrefix.toLowerCase(),
        name: bang.name,
        template: bang.template,
        enabled: true,
        isCustom: true,
      };
      setBangs((prev) => [...prev, newItem]);
      showToast(`${t('bangCreatedToast')} ${newItem.prefix}`);
    },
    [showToast, t]
  );

  const deleteBang = useCallback((id: string) => {
    setBangs((prev) => prev.filter((b) => b.id !== id));
  }, []);

  const addBookmark = useCallback(
    (bm: Omit<BookmarkItem, 'id'>) => {
      setBookmarks((prev) => [{ id: `bm-${Date.now()}`, ...bm }, ...prev]);
      showToast(`${t('bookmarkedToast')} "${bm.title}"`);
    },
    [showToast, t]
  );

  const deleteBookmark = useCallback((id: string) => {
    setBookmarks((prev) => prev.filter((b) => b.id !== id));
  }, []);

  const normalizeBmUrl = useCallback((raw: string) => raw.trim().replace(/\/+$/, '').toLowerCase(), []);

  const isCurrentBookmarked = bookmarks.some(
    (b) => normalizeBmUrl(b.url) === normalizeBmUrl(activeTab.url)
  );

  const toggleCurrentBookmark = useCallback(() => {
    const rawUrl = (activeTab.url || '').trim();
    if (!rawUrl || rawUrl === 'rustnet://newtab' || rawUrl === 'rustnet://private') {
      openSettingsTab('settings-bookmarks');
      return;
    }
    const targetNorm = normalizeBmUrl(rawUrl);
    const existing = bookmarks.find((b) => normalizeBmUrl(b.url) === targetNorm);
    if (existing) {
      setBookmarks((prev) => prev.filter((b) => b.id !== existing.id));
      showToast(lang === 'es' ? `Eliminado de Favoritos: "${existing.title}"` : `Removed from Favorites: "${existing.title}"`);
      return;
    }
    const cleanTitle = (activeTab.title || rawUrl).trim();
    const newItem: BookmarkItem = {
      id: `bm-${Date.now()}`,
      title: cleanTitle,
      url: rawUrl,
      folder: lang === 'es' ? 'Favoritos' : 'Favorites',
      icon: 'star',
    };
    setBookmarks((prev) => [newItem, ...prev]);
    showToast(lang === 'es' ? `★ Guardado en Favoritos: "${cleanTitle}"` : `★ Added to Favorites: "${cleanTitle}"`);
  }, [activeTab.title, activeTab.url, bookmarks, lang, normalizeBmUrl, openSettingsTab, showToast]);

  const saveToReadingList = useCallback(
    (item: Omit<ReadingListItem, 'id'>) => {
      setReadingList((prev) => {
        if (prev.some((r) => r.articleId === item.articleId)) {
          showToast(t('alreadyInReadingToast'));
          return prev;
        }
        showToast(t('savedToReadingToast'));
        return [{ id: `rl-${Date.now()}`, ...item }, ...prev];
      });
    },
    [showToast, t]
  );

  const removeReadingItem = useCallback((id: string) => {
    setReadingList((prev) => prev.filter((r) => r.id !== id));
  }, []);

  const toggleDownloadPause = useCallback((id: string) => {
    const bridge = getDesktopBridge();
    setDownloads((prev) =>
      prev.map((d) => {
        if (d.id !== id) return d;
        if (d.status === 'downloading') {
          if (bridge && d.isReal) bridge.downloadAction(id, 'pause');
          return { ...d, status: 'paused', speedMbps: 0 };
        }
        if (d.status === 'paused') {
          if (bridge && d.isReal) bridge.downloadAction(id, 'resume');
          return { ...d, status: 'downloading', speedMbps: d.isReal ? 12.0 : 18.4 };
        }
        return d;
      })
    );
  }, []);

  const cancelDownload = useCallback((id: string) => {
    const bridge = getDesktopBridge();
    if (bridge) bridge.downloadAction(id, 'cancel');
    setDownloads((prev) => prev.filter((d) => d.id !== id));
  }, []);

  const clearDownloads = useCallback(() => {
    setDownloads([]);
    setDownloadsIndicatorVisible(false);
    setDownloadsOpen(false);
    showToast(t('downloadsClearedToast'));
  }, [showToast, t]);

  const showDownloadInFolder = useCallback(
    (dl: DownloadItem) => {
      const bridge = getDesktopBridge();
      if (bridge) {
        bridge
          .showDownloadInFolder(dl.id, dl.filename)
          .then((res) => {
            if (!res?.ok) showToast(res?.error || t('downloadFolderError'));
          })
          .catch(() => showToast(t('downloadFolderError')));
        return;
      }
      showToast(`${t('openedFolderToast')} ${dl.filename}`);
    },
    [showToast, t]
  );

  const openDownloadFile = useCallback(
    (dl: DownloadItem) => {
      const bridge = getDesktopBridge();
      if (bridge?.openDownloadFile) {
        bridge
          .openDownloadFile(dl.id, dl.filename)
          .then((res) => {
            if (!res?.ok) showDownloadInFolder(dl);
          })
          .catch(() => showDownloadInFolder(dl));
        return;
      }
      showDownloadInFolder(dl);
    },
    [showDownloadInFolder]
  );

  const startTurboDownload = useCallback(
    async (rawUrl: string, filename?: string, quality?: VideoDownloadQuality): Promise<{ ok: boolean; error?: string }> => {
      const trimmed = String(rawUrl || '').trim();
      if (!trimmed) return { ok: false, error: 'Pegá un enlace primero' };
      let safe = trimmed;
      if (!/^https?:\/\//i.test(safe)) safe = `https://${safe}`;
      try {
        new URL(safe);
      } catch {
        return { ok: false, error: 'El enlace no es válido' };
      }

      const bridge = getDesktopBridge();
      const chosenQuality = quality || downloadQuality;
      const isYt = /(^|\.)(youtube\.com|youtu\.be)$/i.test(new URL(safe).hostname);
      if (isYt && bridge?.downloadWithYtDlp) {
        const res = await bridge.downloadWithYtDlp(safe, filename, chosenQuality);
        const label =
          chosenQuality === 'audio'
            ? 'audio'
            : chosenQuality === 'best'
            ? 'mejor calidad'
            : `${chosenQuality}p`;
        if (res?.ok) showToast(`Descargando video de YouTube (${label})…`);
        else if (res?.error) showToast(res.error);
        return { ok: Boolean(res?.ok), error: res?.error };
      }
      if (turboDownloadsEnabled && bridge?.turboDownload) {
        const res = await bridge.turboDownload(safe, filename);
        if (res?.ok) {
          showToast(
            res.parallel
              ? `⚡ Descarga Turbo (${res.connections || 4} conexiones): ${res.filename}`
              : `Descargando: ${res.filename}`
          );
        } else if (res?.error) {
          showToast(res.error);
        }
        return { ok: Boolean(res?.ok), error: res?.error };
      }
      if (bridge) {
        const res = await bridge.downloadMedia(activeTabId, safe, filename);
        if (res?.ok) showToast(`Descargando enlace…`);
        else if (res?.error) showToast(res.error);
        return { ok: Boolean(res?.ok), error: res?.error };
      }
      // Browser/web fallback
      try {
        const a = document.createElement('a');
        a.href = safe;
        a.download = filename || '';
        a.target = '_blank';
        a.rel = 'noopener noreferrer';
        document.body.appendChild(a);
        a.click();
        a.remove();
        showToast('Descarga iniciada');
        return { ok: true };
      } catch {
        return { ok: false, error: 'No se pudo iniciar la descarga' };
      }
    },
    [activeTabId, downloadQuality, showToast, turboDownloadsEnabled]
  );

  const setDownloadQuality = useCallback((quality: VideoDownloadQuality) => {
    setDownloadQualityState(quality);
  }, []);

  const toggleTurboDownloads = useCallback(() => {
    setTurboDownloadsEnabled((prev) => {
      const next = !prev;
      showToast(
        next
          ? '⚡ Descargas Turbo (4x) activadas'
          : 'Descargas Turbo desactivadas (descarga normal)'
      );
      return next;
    });
  }, [showToast]);

  const retryDownload = useCallback(
    (dl: DownloadItem) => {
      if (!dl.url) {
        showToast('Este elemento no tiene enlace para reintentar');
        return;
      }
      startTurboDownload(dl.url, dl.filename).catch(() => {});
    },
    [showToast, startTurboDownload]
  );

  const openDownloadsFolder = useCallback(() => {
    const bridge = getDesktopBridge();
    if (bridge) {
      bridge
        .openDownloadsFolder()
        .then((res) => {
          if (!res?.ok) showToast(res?.error || t('downloadFolderError'));
        })
        .catch(() => showToast(t('downloadFolderError')));
      return;
    }
    showToast(t('openDownloadsFolder'));
  }, [showToast, t]);

  const removeHistoryItem = useCallback((id: string) => {
    setHistoryItems((prev) => prev.filter((h) => h.id !== id));
  }, []);

  const clearHistory = useCallback(() => {
    setHistoryItems([]);
    showToast(t('historyClearedToast'));
  }, [showToast, t]);

  const clearAllBrowsingData = useCallback(() => {
    setHistoryItems([]);
    setDownloads([]);
    showToast(t('allDataClearedToast'));
  }, [showToast, t]);

  const toggleExtension = useCallback((id: string) => {
    setExtensions((prev) => prev.map((e) => (e.id === id ? { ...e, enabled: !e.enabled } : e)));
  }, []);

  const installExtension = useCallback(
    (ext: ExtensionItem) => {
      setExtensions((prev) => {
        if (prev.some((e) => e.id === ext.id)) return prev;
        showToast(`${t('installedExtToast')} ${ext.name}`);
        return [...prev, ext];
      });
    },
    [showToast, t]
  );

  const activeDomain =
    activeTab.route === 'search' || activeTab.route === 'images' || activeTab.route === 'news' || activeTab.route === 'videos'
      ? 'rustnet.search'
      : activeTab.route === 'reader'
      ? (READER_ARTICLES[activeTab.articleId || 'memory-safety']?.domain || 'blog.rust-lang.org')
      : activeTab.route === 'newtab'
      ? 'rustnet://newtab'
      : activeTab.url.split('?')[0];

  const currentBlockedCount =
    activeTab.route === 'web'
      ? (activeTab.webBlocked || 0)
      : activeTab.route === 'search' || activeTab.route === 'news' || activeTab.route === 'videos'
      ? 128
      : activeTab.route === 'images'
      ? 94
      : 42;

  const siteSafetyEnabled = Boolean(extensions.find((e) => e.id === 'ext-site-safety')?.enabled ?? true);

  useEffect(() => {
    getDesktopBridge()?.setSiteSafety?.(siteSafetyEnabled);
  }, [siteSafetyEnabled]);

  const siteSafety = evaluateSiteSafety(activeTab.url, {
    blockedCount: activeTab.route === 'web' ? (activeTab.webBlocked || 0) : 0,
    shieldsEnabled: shields.siteEnabled,
  });

  const setViewportPreset = useCallback(
    (preset: AuditViewportPreset) => {
      setViewportPresetState(preset);
      const bridge = getDesktopBridge();
      const targetTab = tabs.find((tab) => tab.id === activeTab.id);
      if (bridge && targetTab?.route === 'web') {
        bridge.setViewportWidth(targetTab.id, preset).then((res) => {
          setAuditReport((prev) =>
            prev
              ? {
                  ...prev,
                  viewportPreset: preset,
                  innerWidth: res.innerWidth || prev.innerWidth,
                  scrollWidth: res.scrollWidth || prev.scrollWidth,
                  accessibility: { ...prev.accessibility, overflow: res.overflow || [] },
                }
              : prev
          );
          const count = res.overflow?.length || 0;
          showToast(
            `${preset === 'auto' ? t('vpAuto') : `${preset}px`} · ${count} ${t('auditOverflowShort')}`
          );
        });
        return;
      }

      window.setTimeout(() => {
        const res = checkLocalOverflow(preset);
        setAuditReport((prev) =>
          prev
            ? {
                ...prev,
                viewportPreset: preset,
                innerWidth: res.innerWidth,
                scrollWidth: res.scrollWidth,
                accessibility: { ...prev.accessibility, overflow: res.overflow },
              }
            : prev
        );
        showToast(
          `${preset === 'auto' ? t('vpAuto') : `${preset}px`} · ${res.overflow.length} ${t('auditOverflowShort')}`
        );
      }, 120);
    },
    [activeTab.id, tabs, showToast, t]
  );

  const runSiteAudit = useCallback(
    (explicitSourceId?: string) => {
      const targetId = explicitSourceId || (activeTab.route === 'audit' && auditReport?.sourceTabId ? auditReport.sourceTabId : activeTab.id);
      const targetTab = tabs.find((tab) => tab.id === targetId) || activeTab;
      const bridge = getDesktopBridge();
      setAuditRunning(true);

      const finishWithReport = (report: SiteAuditReport) => {
        setAuditReport(report);
        setAuditRunning(false);
        openSettingsTab('audit');
        showToast(`${t('auditDoneToast')} ${report.score}/100`);
      };

      if (bridge && targetTab.route === 'web') {
        bridge
          .runAudit(targetTab.id)
          .then((res) => {
            if (res?.ok && res.report) {
              finishWithReport({
                ...res.report,
                viewportPreset,
                sourceTabId: targetTab.id,
                isDesktopWeb: true,
              });
            } else {
              setAuditRunning(false);
              showToast(res?.error || t('auditErrorToast'));
            }
          })
          .catch(() => {
            setAuditRunning(false);
            showToast(t('auditErrorToast'));
          });
        return;
      }

      try {
        const localReport = runLocalPageAudit(targetTab.id, viewportPreset);
        finishWithReport(localReport);
      } catch {
        setAuditRunning(false);
        showToast(t('auditErrorToast'));
      }
    },
    [activeTab, auditReport?.sourceTabId, tabs, viewportPreset, openSettingsTab, showToast, t]
  );

  const closeSiteAudit = useCallback(() => {
    const bridge = getDesktopBridge();
    bridge?.closeDevTools?.().catch(() => {});
    const sourceId = auditReport?.sourceTabId;
    if (sourceId && tabs.some((t) => t.id === sourceId) && sourceId !== activeTabId) {
      setActiveTabId(sourceId);
      setTabs((prev) => {
        const auditTab = prev.find((t) => t.id === activeTabId && t.route === 'audit');
        if (!auditTab) return prev;
        return prev.filter((t) => t.id !== auditTab.id);
      });
      return;
    }
    if (activeTab.route === 'audit') {
      if (activeTab.historyIndex > 0) {
        goBack();
      } else {
        navigate('newtab');
      }
    }
  }, [activeTab.historyIndex, activeTab.route, activeTabId, auditReport?.sourceTabId, goBack, navigate, tabs]);

  const setAutoSuspendMinutes = useCallback((mins: number) => {
    const clean = Math.max(0, Math.round(Number(mins) || 0));
    setAutoSuspendMinutesState(clean);
    showToast(clean === 0 ? 'Suspensión automática desactivada' : `Suspensión automática: ${clean} min`);
  }, [showToast]);

  const toggleTabMute = useCallback((tabId: string) => {
    const target = tabs.find((t) => t.id === tabId);
    if (!target) return;
    const nextMuted = !target.muted;
    getDesktopBridge()?.setTabMuted?.(tabId, nextMuted).catch(() => {});
    setTabs((prev) => prev.map((t) => (t.id === tabId ? { ...t, muted: nextMuted } : t)));
    showToast(nextMuted ? 'Pestaña silenciada' : 'Audio activado');
  }, [showToast, tabs]);

  const suspendTab = useCallback((tabId: string) => {
    const target = tabs.find((t) => t.id === tabId);
    if (!target || target.route !== 'web' || target.suspended) return;
    getDesktopBridge()?.suspendTab?.(tabId).catch(() => {});
    setTabs((prev) => prev.map((t) => (t.id === tabId ? { ...t, suspended: true, audible: false, webLoading: false } : t)));
    showToast('Pestaña suspendida para ahorrar RAM');
  }, [showToast, tabs]);

  const wakeTab = useCallback((tabId: string) => {
    const target = tabs.find((t) => t.id === tabId);
    if (!target || !target.suspended) return;
    setTabs((prev) => prev.map((t) => (t.id === tabId ? { ...t, suspended: false, lastActiveAt: Date.now() } : t)));
    if (target.route === 'web' && target.webUrl) {
      getDesktopBridge()?.openUrl(target.id, target.webUrl, target.isPrivate, target.profileId || activeProfileId);
    }
  }, [activeProfileId, tabs]);

  // Background auto-suspend idle web tabs
  useEffect(() => {
    if (autoSuspendMinutes <= 0) return;
    const thresholdMs = autoSuspendMinutes * 60 * 1000;
    const timer = window.setInterval(() => {
      const now = Date.now();
      setTabs((prev) => {
        let changed = false;
        const next = prev.map((tab) => {
          if (
            tab.id !== activeTabId &&
            tab.route === 'web' &&
            !tab.suspended &&
            !tab.audible &&
            tab.lastActiveAt &&
            now - tab.lastActiveAt >= thresholdMs
          ) {
            changed = true;
            getDesktopBridge()?.suspendTab?.(tab.id).catch(() => {});
            return { ...tab, suspended: true, webLoading: false };
          }
          return tab;
        });
        return changed ? next : prev;
      });
    }, 30000);
    return () => window.clearInterval(timer);
  }, [activeTabId, autoSuspendMinutes]);

  const saveWorkspace = useCallback((name: string, color = '#3B82F6') => {
    const clean = name.trim();
    if (!clean) return;
    const snap: WorkspaceItem = {
      id: `ws-${Date.now()}`,
      name: clean,
      icon: 'workspaces',
      color,
      tabs: tabs.map((tab) => ({
        title: tab.title,
        url: tab.webUrl || tab.url,
        route: tab.route,
        isPrivate: tab.isPrivate,
      })),
      createdAt: new Date().toLocaleDateString(),
    };
    setWorkspaces((prev) => [snap, ...prev]);
    showToast(`Workspace "${clean}" guardado (${snap.tabs.length} pestañas)`);
  }, [showToast, tabs]);

  const restoreWorkspace = useCallback((id: string) => {
    const ws = workspaces.find((w) => w.id === id);
    if (!ws || ws.tabs.length === 0) return;
    const bridge = getDesktopBridge();
    const created: BrowserTab[] = ws.tabs.map((snap, idx) => {
      const tid = `tab-${Date.now()}-${idx}-${Math.random().toString(36).slice(2, 5)}`;
      const isHttp = /^https?:\/\//i.test(snap.url);
      if (isHttp && bridge) {
        const tab = makeTab(tid, 'web', snap.url, undefined, Boolean(snap.isPrivate));
        tab.title = snap.title || tab.title;
        tab.webUrl = snap.url;
        tab.profileId = activeProfileId;
        tab.lastActiveAt = Date.now();
        return tab;
      }
      const route = (snap.route || 'newtab') as RouteId;
      const tab = makeTab(tid, route === 'web' ? 'newtab' : route, snap.url, undefined, Boolean(snap.isPrivate));
      tab.title = snap.title || tab.title;
      return tab;
    });
    setTabs((prev) => [...prev, ...created]);
    const first = created[0];
    setActiveTabId(first.id);
    if (bridge && first.route === 'web' && first.webUrl) {
      bridge.openUrl(first.id, first.webUrl, first.isPrivate, activeProfileId);
    }
    showToast(`Workspace "${ws.name}" restaurado`);
  }, [activeProfileId, showToast, workspaces]);

  const deleteWorkspace = useCallback((id: string) => {
    setWorkspaces((prev) => prev.filter((w) => w.id !== id));
  }, []);

  const createProfile = useCallback((name: string, color = '#10B981') => {
    const clean = name.trim();
    if (!clean) return;
    const id = `p-${Date.now().toString(36)}`;
    setProfiles((prev) => [...prev, { id, name: clean, color, icon: 'account_circle' }]);
    showToast(`Perfil "${clean}" creado`);
  }, [showToast]);

  const switchProfile = useCallback((id: string) => {
    const found = profiles.find((p) => p.id === id);
    if (!found) return;
    setActiveProfileId(id);
    showToast(`Perfil activo: ${found.name} (las nuevas pestañas usarán sesión aislada)`);
  }, [profiles, showToast]);

  const deleteProfile = useCallback((id: string) => {
    if (id === 'default') return;
    setProfiles((prev) => prev.filter((p) => p.id !== id));
    if (activeProfileId === id) setActiveProfileId('default');
  }, [activeProfileId]);

  const toggleSplitView = useCallback((initialUrl?: string) => {
    setSplitView((prev) => {
      const nextEnabled = !prev.enabled;
      const nextUrl = initialUrl ? (normalizeExternalUrl(initialUrl) || prev.url) : prev.url;
      getDesktopBridge()?.setSplitView?.({ enabled: nextEnabled, url: nextUrl, ratio: prev.ratio }).catch(() => {});
      return { ...prev, enabled: nextEnabled, url: nextUrl };
    });
  }, []);

  const setSplitViewUrl = useCallback((rawUrl: string) => {
    const safe = normalizeExternalUrl(rawUrl);
    if (!safe) return;
    setSplitView((prev) => {
      getDesktopBridge()?.setSplitView?.({ enabled: prev.enabled, url: safe, ratio: prev.ratio }).catch(() => {});
      return { ...prev, url: safe };
    });
  }, []);

  const setSplitViewRatio = useCallback((ratio: number) => {
    const clamped = Math.min(0.75, Math.max(0.25, ratio));
    setSplitView((prev) => {
      getDesktopBridge()?.setSplitView?.({ enabled: prev.enabled, ratio: clamped }).catch(() => {});
      return { ...prev, ratio: clamped };
    });
  }, []);

  const toggleDevTools = useCallback(() => {
    const bridge = getDesktopBridge();
    if (!bridge?.toggleDevTools) {
      showToast('DevTools solo está disponible en la app de escritorio');
      return;
    }
    bridge.toggleDevTools().then((res) => {
      if (res?.ok) showToast(res.opened ? 'DevTools abierto (F12 para cerrar)' : 'DevTools cerrado');
    }).catch(() => {});
  }, [showToast]);

  const closeDevTools = useCallback(() => {
    getDesktopBridge()?.closeDevTools?.().then((res) => {
      if (res?.closed) showToast('DevTools cerrado');
    }).catch(() => {});
  }, [showToast]);

  const triggerPip = useCallback((tabId?: string) => {
    const id = tabId || activeTabId;
    const bridge = getDesktopBridge();
    if (!bridge?.togglePip) {
      showToast('Picture-in-Picture disponible en la app de escritorio');
      return;
    }
    bridge.togglePip(id).then((res) => {
      if (res?.ok) showToast(res.active ? 'Video en ventana flotante (PiP)' : 'PiP cerrado');
      else showToast(res?.error || 'No se encontró un video activo');
    }).catch(() => {});
  }, [activeTabId, showToast]);

  const captureScreenshot = useCallback((tabId?: string) => {
    const bridge = getDesktopBridge();
    if (!bridge?.captureScreenshot) {
      showToast('Captura PNG disponible en la app de escritorio');
      return;
    }
    bridge.captureScreenshot(tabId || activeTabId).then((res) => {
      if (res?.ok) showToast(`Captura guardada: ${res.filePath?.split(/[\\/]/).pop() || 'PNG'}`);
      else if (!res?.canceled && res?.error) showToast(res.error);
    }).catch(() => {});
  }, [activeTabId, showToast]);

  const exportPdf = useCallback((tabId?: string) => {
    const bridge = getDesktopBridge();
    if (!bridge?.exportPdf) {
      window.print();
      return;
    }
    bridge.exportPdf(tabId || activeTabId).then((res) => {
      if (res?.ok) showToast(`PDF guardado: ${res.filePath?.split(/[\\/]/).pop() || 'PDF'}`);
      else if (!res?.canceled && res?.error) showToast(res.error);
    }).catch(() => {});
  }, [activeTabId, showToast]);

  const clearCurrentSiteData = useCallback(async (tabId?: string) => {
    const id = tabId || activeTabId;
    const targetTab = tabs.find((t) => t.id === id) || activeTab;
    const url = targetTab.webUrl || targetTab.url;
    const bridge = getDesktopBridge();
    if (!bridge?.clearSiteData) {
      showToast('Limpieza de sitio individual disponible en escritorio');
      return;
    }
    const res = await bridge.clearSiteData(id, url);
    if (res?.ok) showToast(`Cookies y caché borrados para ${res.origin || 'este sitio'}`);
    else showToast(res?.error || 'No se pudo limpiar este sitio');
  }, [activeTab, activeTabId, showToast, tabs]);

  useEffect(() => {
    const bridge = getDesktopBridge();
    if (!bridge?.onContextAction) return;
    return bridge.onContextAction((payload) => {
      if (payload.action === 'toast' && payload.message) {
        showToast(payload.message);
        return;
      }
      if (payload.action === 'command-palette') {
        setCommandPaletteOpen((prev) => !prev);
        return;
      }
      if (payload.action === 'split-url' && payload.url) {
        setSplitView((prev) => ({ ...prev, url: payload.url || prev.url }));
        return;
      }
      if (payload.action === 'audit') {
        runSiteAudit(payload.tabId);
        return;
      }
      if (payload.action === 'bookmark' && payload.url) {
        const cleanUrl = payload.url.trim();
        const norm = cleanUrl.replace(/\/+$/, '').toLowerCase();
        setBookmarks((prev) => {
          if (prev.some((b) => b.url.trim().replace(/\/+$/, '').toLowerCase() === norm)) {
            showToast(lang === 'es' ? 'Ya está guardado en Favoritos' : 'Already in Favorites');
            return prev;
          }
          const title = (payload.title || cleanUrl).trim();
          showToast(lang === 'es' ? `★ Guardado en Favoritos: "${title}"` : `★ Added to Favorites: "${title}"`);
          return [
            {
              id: `bm-${Date.now()}`,
              title,
              url: cleanUrl,
              folder: lang === 'es' ? 'Favoritos' : 'Favorites',
              icon: 'star',
            },
            ...prev,
          ];
        });
      }
    });
  }, [lang, runSiteAudit, showToast]);

  return (
    <BrowserContext.Provider
      value={{
        lang,
        setLang,
        t,
        isDark,
        toggleTheme,
        tabs,
        activeTabId,
        activeTab,
        selectTab,
        addNewTab,
        closeTab,
        navigate,
        openSettingsTab,
        openWebUrl,
        isDesktop,
        goBack,
        goForward,
        reloadTab,
        toggleReaderMode,
        submitOmnibox,
        shieldsOpen,
        setShieldsOpen,
        safetyOpen,
        setSafetyOpen,
        siteSafety,
        siteSafetyEnabled,
        tabSwitcherOpen,
        setTabSwitcherOpen,
        mobileMenuOpen,
        setMobileMenuOpen,
        contextMenuOpen,
        setContextMenuOpen,
        closeTabsByGroup,
        shields,
        toggleShieldField,
        privacy,
        updatePrivacy,
        resetAllPreferences,
        sync,
        toggleSync,
        bangs,
        toggleBang,
        addBang,
        deleteBang,
        bookmarks,
        addBookmark,
        deleteBookmark,
        isCurrentBookmarked,
        toggleCurrentBookmark,
        readingList,
        saveToReadingList,
        removeReadingItem,
        downloads,
        downloadsOpen,
        setDownloadsOpen,
        downloadsIndicatorVisible,
        toggleDownloadPause,
        cancelDownload,
        clearDownloads,
        showDownloadInFolder,
        openDownloadFile,
        retryDownload,
        turboDownloadsEnabled,
        toggleTurboDownloads,
        downloadQuality,
        setDownloadQuality,
        startTurboDownload,
        openDownloadsFolder,
        historyItems,
        removeHistoryItem,
        clearHistory,
        clearAllBrowsingData,
        extensions,
        devMode,
        setDevMode,
        toggleExtension,
        installExtension,
        countryFilter,
        setCountryFilter,
        dateFilter,
        setDateFilter,
        toast,
        showToast,
        reloadPulse,
        activeDomain,
        currentBlockedCount,
        viewportPreset,
        setViewportPreset,
        auditReport,
        auditRunning,
        runSiteAudit,
        closeSiteAudit,
        omniboxFocusNonce,
        workspaces,
        saveWorkspace,
        restoreWorkspace,
        deleteWorkspace,
        profiles,
        activeProfileId,
        createProfile,
        switchProfile,
        deleteProfile,
        splitView,
        toggleSplitView,
        setSplitViewUrl,
        setSplitViewRatio,
        commandPaletteOpen,
        setCommandPaletteOpen,
        autoSuspendMinutes,
        setAutoSuspendMinutes,
        toggleTabMute,
        suspendTab,
        wakeTab,
        toggleDevTools,
        closeDevTools,
        triggerPip,
        captureScreenshot,
        exportPdf,
        clearCurrentSiteData,
      }}
    >
      {children}
    </BrowserContext.Provider>
  );
};

export function useBrowser(): BrowserContextValue {
  const ctx = useContext(BrowserContext);
  if (!ctx) throw new Error('useBrowser must be used inside BrowserProvider');
  return ctx;
}
