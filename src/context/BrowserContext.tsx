import React, { createContext, useContext, useEffect, useMemo, useState, useCallback } from 'react';
import { flushSync } from 'react-dom';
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
import { matchPasswordsForUrl } from '../utils/passwordMatch';
import { applyDarkPaletteToRoot, DARK_PALETTES, getDarkPalette, type DarkPaletteId } from '../utils/darkPalettes';
import { getClickOrigin, runThemeRevealTransition, type ThemeTransitionOrigin } from '../utils/themeTransition';
import {
  buildGoogleSearchUrl,
  detectNetworkRegionWeb,
  getRegionProfileForCountry,
  inferRegionFromEnvironment,
  normalizeUrlForRegion,
  type NetworkRegionState,
} from '../utils/networkRegion';
import type { User } from 'firebase/auth';
import type { AuditViewportPreset, SiteAuditReport } from '../types/audit';
import type { ProfileItem, SplitViewState, WorkspaceItem, WorkspacePurpose } from '../types/powerTools';
import type {
  BangItem,
  BookmarkItem,
  BrowserTab,
  CloudDeviceInfo,
  CloudSyncStatus,
  DownloadItem,
  ExtensionItem,
  HistoryEntryPoint,
  HistoryItem,
  LangCode,
  PasswordEntry,
  PrivacySettings,
  ReadingListItem,
  RouteId,
  ShieldsState,
  SyncSettings,
} from '../types/rustnet';
import {
  decryptCloudVaultDocs,
  deleteBookmarkFromCloud,
  deleteHistoryFromCloud,
  deleteReadingItemFromCloud,
  deleteVaultEntryFromCloud,
  ensureUserAccountDoc,
  initCloudConnectionProbe,
  pushBookmarksBatchToCloud,
  pushHistoryBatchToCloud,
  pushVaultBatchToCloud,
  refreshVerifiedUser,
  registerDeviceInCloud,
  resendVerification,
  saveSyncPrefsToCloud,
  saveVaultConfigToCloud,
  signInWithEmail,
  signInWithGooglePopup,
  signOutCloud,
  signUpWithEmail,
  subscribeAuthState,
  subscribeUserCloudCollections,
  upsertBookmarkToCloud,
  upsertReadingItemToCloud,
  type CloudUserDoc,
  type RawVaultCloudDoc,
} from '../services/cloudSync';
import {
  createVaultVerifier,
  deriveVaultKey,
  generateSaltB64,
  verifyVaultKey,
} from '../utils/vaultCrypto';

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
  toggleTheme: (ev?: ThemeTransitionOrigin | React.MouseEvent) => void;
  darkPalette: DarkPaletteId;
  setDarkPalette: (palette: DarkPaletteId, ev?: ThemeTransitionOrigin | React.MouseEvent) => void;
  setupCompleted: boolean;
  completeSetup: (selectedLang: LangCode, selectedPalette?: DarkPaletteId) => void;
  openSetup: () => void;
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
  importBookmarksBatch: (items: Array<Omit<BookmarkItem, 'id'>>) => number;
  isCurrentBookmarked: boolean;
  toggleCurrentBookmark: () => void;
  readingList: ReadingListItem[];
  saveToReadingList: (item: Omit<ReadingListItem, 'id'>) => void;
  removeReadingItem: (id: string) => void;
  downloads: DownloadItem[];
  downloadsOpen: boolean;
  setDownloadsOpen: React.Dispatch<React.SetStateAction<boolean>>;
  passwordsOpen: boolean;
  setPasswordsOpen: React.Dispatch<React.SetStateAction<boolean>>;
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
  importHistoryBatch: (items: HistoryItem[]) => number;
  removeHistoryItem: (id: string) => void;
  clearHistory: () => void;
  clearAllBrowsingData: () => void;
  vaultPasswords: PasswordEntry[];
  addVaultPassword: (entry: Omit<PasswordEntry, 'id'>) => Promise<void>;
  importVaultPasswords: (entries: PasswordEntry[], sourceLabel?: string) => Promise<number>;
  deleteVaultPassword: (id: string) => Promise<void>;
  authUser: User | null;
  authReady: boolean;
  cloudProfile: CloudUserDoc | null;
  cloudDevices: CloudDeviceInfo[];
  cloudSyncStatus: CloudSyncStatus;
  vaultUnlocked: boolean;
  signUpCloudAccount: (email: string, password: string, displayName: string) => Promise<{ ok: boolean; error?: string }>;
  signInCloudAccount: (email: string, password: string) => Promise<{ ok: boolean; error?: string }>;
  signInWithGoogleAccount: () => Promise<{ ok: boolean; error?: string }>;
  resendCloudVerification: () => Promise<{ ok: boolean; error?: string }>;
  refreshCloudVerification: () => Promise<boolean>;
  signOutCloudAccount: () => Promise<void>;
  setupOrUnlockVault: (passphrase: string) => Promise<{ ok: boolean; error?: string }>;
  lockVault: () => void;
  syncNowToCloud: () => Promise<void>;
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
  activeWorkspaceId: string;
  activeWorkspace: WorkspaceItem;
  workspaceTabs: BrowserTab[];
  workspaceManagerOpen: boolean;
  setWorkspaceManagerOpen: React.Dispatch<React.SetStateAction<boolean>>;
  switchWorkspace: (id: string) => void;
  createWorkspace: (input: {
    name: string;
    purpose?: WorkspacePurpose;
    description?: string;
    icon?: string;
    color?: string;
    pinnedDefault?: boolean;
    isStartup?: boolean;
    switchTo?: boolean;
  }) => WorkspaceItem | null;
  updateWorkspace: (
    id: string,
    patch: Partial<Pick<WorkspaceItem, 'name' | 'purpose' | 'description' | 'icon' | 'color' | 'pinnedDefault' | 'isStartup'>>
  ) => void;
  moveTabToWorkspace: (tabId: string, targetWorkspaceId: string) => void;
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
  networkRegion: NetworkRegionState;
  refreshNetworkRegion: () => Promise<NetworkRegionState>;
  setNetworkRegionCountry: (mode: string) => Promise<NetworkRegionState>;
  clearGoogleLangCookies: () => Promise<void>;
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

function makeTab(
  id: string,
  route: RouteId,
  query = 'rust programming language',
  articleId = 'memory-safety',
  isPrivate = false,
  workspaceId?: string
): BrowserTab {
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
    workspaceId,
    history: [entry],
    historyIndex: 0,
  };
}

const DEFAULT_WORKSPACES: WorkspaceItem[] = [
  {
    id: 'ws-work',
    name: 'Trabajo',
    purpose: 'work',
    description: 'Productividad y enfoque',
    icon: 'work',
    color: '#3B82F6',
    pinnedDefault: true,
    isStartup: true,
    tabs: [],
    createdAt: new Date().toLocaleDateString(),
  },
  {
    id: 'ws-chill',
    name: 'Chill',
    purpose: 'chill',
    description: 'Streaming, música y ocio',
    icon: 'weekend',
    color: '#A855F7',
    pinnedDefault: true,
    isStartup: false,
    tabs: [],
    createdAt: new Date().toLocaleDateString(),
  },
];

function inferPurposeFromName(name: string): WorkspacePurpose {
  const n = name.toLowerCase();
  if (n.includes('trabaj') || n.includes('work') || n.includes('ofi')) return 'work';
  if (n.includes('chill') || n.includes('ocio') || n.includes('relax') || n.includes('stream')) return 'chill';
  if (n.includes('estud') || n.includes('study') || n.includes('uni')) return 'study';
  if (n.includes('dev') || n.includes('code') || n.includes('prog')) return 'dev';
  if (n.includes('gam') || n.includes('jueg')) return 'gaming';
  if (n.includes('pers') || n.includes('casa') || n.includes('home')) return 'personal';
  return 'custom';
}

function loadInitialWorkspaces(): WorkspaceItem[] {
  const saved = readJson<WorkspaceItem[]>('rustnet_workspaces', []);
  if (!Array.isArray(saved) || saved.length === 0) {
    return DEFAULT_WORKSPACES.map((w) => ({ ...w, tabs: [...w.tabs] }));
  }
  const normalized = saved.map((w) => ({
    ...w,
    icon: w.icon || 'workspaces',
    color: w.color || '#3B82F6',
    purpose: w.purpose || inferPurposeFromName(w.name || ''),
    pinnedDefault: w.pinnedDefault !== undefined ? Boolean(w.pinnedDefault) : true,
    isStartup: Boolean(w.isStartup),
    tabs: Array.isArray(w.tabs) ? w.tabs : [],
  }));
  if (!normalized.some((w) => w.isStartup)) {
    normalized[0].isStartup = true;
    normalized[0].pinnedDefault = true;
  }
  return normalized;
}

interface PersistedWorkspaceTabsPayload {
  tabs?: BrowserTab[];
  activeByWorkspace?: Record<string, string>;
}

function loadInitialTabsState(wsList: WorkspaceItem[]): {
  tabs: BrowserTab[];
  activeWorkspaceId: string;
  activeTabId: string;
} {
  const startupWs = wsList.find((w) => w.isStartup);
  const savedWsId = localStorage.getItem('rustnet_active_workspace_id');
  const activeWorkspaceId =
    (startupWs && startupWs.id) ||
    (savedWsId && wsList.some((w) => w.id === savedWsId) ? savedWsId : wsList[0].id);

  const fallbackWsId = wsList[0].id;
  const persisted = readJson<PersistedWorkspaceTabsPayload | null>('rustnet_workspace_tabs_v1', null);
  const pinnedIds = new Set(wsList.filter((w) => w.pinnedDefault !== false).map((w) => w.id));
  pinnedIds.add(activeWorkspaceId);

  let nextTabs: BrowserTab[] = [];
  if (persisted && Array.isArray(persisted.tabs) && persisted.tabs.length > 0) {
    const STARTUP_EXCLUDED_ROUTES = new Set<RouteId>(['reader', 'audit', 'settings-account']);
    nextTabs = persisted.tabs
      .map((t) => {
        const wsId = t.workspaceId && wsList.some((w) => w.id === t.workspaceId) ? t.workspaceId : fallbackWsId;
        return {
          ...t,
          workspaceId: wsId,
          webLoading: false,
          suspended: false,
          audible: false,
          history: Array.isArray(t.history) && t.history.length > 0
            ? t.history
            : [{ route: t.route, url: t.url, query: t.query, articleId: t.articleId, title: t.title, webUrl: t.webUrl }],
          historyIndex: typeof t.historyIndex === 'number' ? Math.max(0, t.historyIndex) : 0,
        };
      })
      .filter((t) => {
        if (!pinnedIds.has(t.workspaceId || fallbackWsId)) return false;
        // Never restore legacy demo tabs or transient Reader/Tool tabs on cold launch
        if (t.id === 'tab-2' && t.route === 'reader') return false;
        if (t.id === 'tab-3' && t.route === 'search' && t.query === 'crates.io — tokio') return false;
        if (STARTUP_EXCLUDED_ROUTES.has(t.route)) return false;
        return true;
      });
  } else {
    const workWs = wsList.find((w) => w.id === 'ws-work') || wsList[0];
    const chillWs = wsList.find((w) => w.id === 'ws-chill');
    nextTabs = [makeTab('tab-1', 'newtab', '', 'memory-safety', false, workWs.id)];
    if (chillWs && chillWs.id !== workWs.id) {
      nextTabs.push(makeTab('tab-chill-1', 'newtab', '', 'memory-safety', false, chillWs.id));
    }
  }

  // Ensure every pinned default workspace (and the active workspace) has at least 1 live tab
  for (const ws of wsList) {
    if (!pinnedIds.has(ws.id)) continue;
    const hasTab = nextTabs.some((t) => t.workspaceId === ws.id);
    if (!hasTab) {
      if (ws.tabs && ws.tabs.length > 0) {
        const hydrated = ws.tabs.map((snap, idx) => {
          const tid = `tab-${ws.id}-${idx}-${Date.now().toString(36)}`;
          const isHttp = /^https?:\/\//i.test(snap.url);
          const tab = makeTab(
            tid,
            isHttp ? 'web' : ((snap.route === 'web' ? 'newtab' : snap.route || 'newtab') as RouteId),
            snap.url,
            'memory-safety',
            Boolean(snap.isPrivate),
            ws.id
          );
          tab.title = snap.title || tab.title;
          if (isHttp) tab.webUrl = snap.url;
          return tab;
        });
        nextTabs.push(...hydrated);
      } else {
        nextTabs.push(makeTab(`tab-${ws.id}-init`, 'newtab', 'rust async', 'memory-safety', false, ws.id));
      }
    }
  }

  const wsTabs = nextTabs.filter((t) => t.workspaceId === activeWorkspaceId);
  const preferredTabId =
    persisted?.activeByWorkspace?.[activeWorkspaceId] ||
    wsList.find((w) => w.id === activeWorkspaceId)?.lastActiveTabId;
  const activeTabId =
    (preferredTabId && wsTabs.some((t) => t.id === preferredTabId) ? preferredTabId : wsTabs[0]?.id) ||
    nextTabs[0].id;

  return { tabs: nextTabs, activeWorkspaceId, activeTabId };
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

  const [darkPalette, setDarkPaletteState] = useState<DarkPaletteId>(() => {
    const saved = localStorage.getItem('rustnet_dark_palette');
    return DARK_PALETTES.some((p) => p.id === saved) ? (saved as DarkPaletteId) : 'obsidian-cyan';
  });

  const [setupCompleted, setSetupCompleted] = useState<boolean>(() => {
    return localStorage.getItem('rustnet_setup_done') === '1';
  });

  const initialWorkspaceBundle = React.useMemo(() => {
    const ws = loadInitialWorkspaces();
    const state = loadInitialTabsState(ws);
    return { ws, ...state };
  }, []);

  const [workspaces, setWorkspaces] = useState<WorkspaceItem[]>(() => initialWorkspaceBundle.ws);
  const [activeWorkspaceId, setActiveWorkspaceId] = useState<string>(() => initialWorkspaceBundle.activeWorkspaceId);
  const [workspaceManagerOpen, setWorkspaceManagerOpen] = useState(false);

  const [tabs, setTabs] = useState<BrowserTab[]>(() => initialWorkspaceBundle.tabs);
  const [activeTabId, setActiveTabId] = useState<string>(() => initialWorkspaceBundle.activeTabId);
  const activeWorkspaceIdRef = React.useRef(activeWorkspaceId);
  activeWorkspaceIdRef.current = activeWorkspaceId;
  const [omniboxFocusNonce, setOmniboxFocusNonce] = useState<number>(1);

  const [shieldsOpen, setShieldsOpen] = useState(false);
  const [safetyOpen, setSafetyOpen] = useState(false);
  const [downloadsOpen, setDownloadsOpen] = useState(false);
  const [passwordsOpen, setPasswordsOpen] = useState(false);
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
  const [vaultPasswords, setVaultPasswords] = useState<PasswordEntry[]>(() =>
    readJson<PasswordEntry[]>('rustnet_vault_passwords_v1', [])
  );
  const [authUser, setAuthUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [cloudProfile, setCloudProfile] = useState<CloudUserDoc | null>(null);
  const [cloudDevices, setCloudDevices] = useState<CloudDeviceInfo[]>([]);
  const [cloudSyncStatus, setCloudSyncStatus] = useState<CloudSyncStatus>('offline');
  const [vaultKey, setVaultKey] = useState<CryptoKey | null>(null);
  const rawVaultCloudRef = React.useRef<RawVaultCloudDoc[]>([]);
  const vaultKeyRef = React.useRef<CryptoKey | null>(null);
  vaultKeyRef.current = vaultKey;
  const vaultPasswordsRef = React.useRef<PasswordEntry[]>(vaultPasswords);
  vaultPasswordsRef.current = vaultPasswords;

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

  const [networkRegion, setNetworkRegion] = useState<NetworkRegionState>(() => {
    const saved = readJson<NetworkRegionState | null>('rustnet_network_region_v1', null);
    if (saved && saved.countryCode) return saved;
    return inferRegionFromEnvironment(lang);
  });
  const networkRegionRef = React.useRef<NetworkRegionState>(networkRegion);
  networkRegionRef.current = networkRegion;

  const pushRegionToBridge = useCallback((reg: NetworkRegionState) => {
    getDesktopBridge()?.setRegionConfig?.({
      countryCode: reg.countryCode,
      hl: reg.hl,
      gl: reg.gl,
      googleDomain: reg.googleDomain,
      acceptLanguage: reg.acceptLanguage,
    });
  }, []);

  const refreshNetworkRegion = useCallback(async (): Promise<NetworkRegionState> => {
    const bridge = getDesktopBridge();
    let next: NetworkRegionState;
    if (bridge?.refreshNetworkRegion) {
      next = await bridge.refreshNetworkRegion();
    } else {
      next = await detectNetworkRegionWeb(lang);
    }
    if (next && next.countryCode) {
      setNetworkRegion(next);
      try {
        localStorage.setItem('rustnet_network_region_v1', JSON.stringify(next));
      } catch {}
      pushRegionToBridge(next);
    }
    return next || networkRegionRef.current;
  }, [lang, pushRegionToBridge]);

  const setNetworkRegionCountry = useCallback(
    async (mode: string): Promise<NetworkRegionState> => {
      const clean = String(mode || 'auto').trim();
      const bridge = getDesktopBridge();
      let next: NetworkRegionState;
      if (bridge?.setNetworkRegionOverride) {
        next = await bridge.setNetworkRegionOverride(clean);
      } else if (!clean || clean.toLowerCase() === 'auto') {
        next = await detectNetworkRegionWeb(lang);
      } else {
        const prof = getRegionProfileForCountry(clean);
        next = {
          ...prof,
          mode: clean.toUpperCase(),
          ip: networkRegionRef.current.ip || '',
          source: 'manual',
          detectedAt: Date.now(),
        };
      }
      setNetworkRegion(next);
      try {
        localStorage.setItem('rustnet_network_region_v1', JSON.stringify(next));
      } catch {}
      pushRegionToBridge(next);
      return next;
    },
    [lang, pushRegionToBridge]
  );

  const showToast = useCallback((msg: string) => {
    setToast(msg);
  }, []);

  const clearGoogleLangCookies = useCallback(async (): Promise<void> => {
    const bridge = getDesktopBridge();
    if (bridge?.clearGoogleLangCookies) {
      await bridge.clearGoogleLangCookies().catch(() => {});
    }
    showToast(
      lang === 'es'
        ? `Idioma de Google/Gmail sincronizado con ${networkRegionRef.current.countryName}`
        : `Google/Gmail locale synced to ${networkRegionRef.current.countryName}`
    );
  }, [lang, showToast]);

  useEffect(() => {
    installLocalAuditCollectors();
    initCloudConnectionProbe();
    pushRegionToBridge(networkRegionRef.current);

    const bridge = getDesktopBridge();
    if (bridge?.getBootstrapPrefs && localStorage.getItem('rustnet_setup_done') !== '1') {
      bridge
        .getBootstrapPrefs()
        .then((prefs) => {
          if (!prefs) return;
          if (prefs.lang && prefs.lang in I18N) {
            const nextLang = prefs.lang as LangCode;
            setLangState(nextLang);
            localStorage.setItem('rustnet_lang', nextLang);
          }
          if (prefs.paletteId && DARK_PALETTES.some((p) => p.id === prefs.paletteId)) {
            const nextPalette = prefs.paletteId as DarkPaletteId;
            setIsDark(true);
            setDarkPaletteState(nextPalette);
            localStorage.setItem('rustnet_theme', 'dark');
            localStorage.setItem('rustnet_dark_palette', nextPalette);
          }
          if (prefs.setupCompleted) {
            localStorage.setItem('rustnet_setup_done', '1');
            setSetupCompleted(true);
          }
        })
        .catch(() => {});
    }

    const unsubRegion = bridge?.onRegionUpdated?.((reg) => {
      if (reg && reg.countryCode) {
        setNetworkRegion(reg);
        try {
          localStorage.setItem('rustnet_network_region_v1', JSON.stringify(reg));
        } catch {}
      }
    });

    if (bridge?.getNetworkRegion) {
      bridge
        .getNetworkRegion()
        .then((reg) => {
          if (reg && reg.countryCode) {
            setNetworkRegion(reg);
            try {
              localStorage.setItem('rustnet_network_region_v1', JSON.stringify(reg));
            } catch {}
          }
        })
        .catch(() => {});
    } else if (networkRegionRef.current.mode === 'auto') {
      detectNetworkRegionWeb(lang)
        .then((reg) => {
          setNetworkRegion(reg);
          try {
            localStorage.setItem('rustnet_network_region_v1', JSON.stringify(reg));
          } catch {}
          pushRegionToBridge(reg);
        })
        .catch(() => {});
    }

    return () => {
      if (unsubRegion) unsubRegion();
    };
  }, []);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 2600);
    return () => window.clearTimeout(timer);
  }, [toast]);

  // Apply theme class & active dark palette tokens to document root
  useEffect(() => {
    document.documentElement.classList.toggle('dark', isDark);
    localStorage.setItem('rustnet_theme', isDark ? 'dark' : 'light');
    localStorage.setItem('rustnet_dark_palette', darkPalette);
    applyDarkPaletteToRoot(darkPalette, isDark);
  }, [isDark, darkPalette]);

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
    try {
      localStorage.setItem('rustnet_vault_passwords_v1', JSON.stringify(vaultPasswords));
    } catch {}
  }, [vaultPasswords]);
  useEffect(() => {
    localStorage.setItem('rustnet_extensions', JSON.stringify(extensions));
  }, [extensions]);
  useEffect(() => {
    localStorage.setItem('rustnet_workspaces', JSON.stringify(workspaces));
  }, [workspaces]);
  useEffect(() => {
    localStorage.setItem('rustnet_active_workspace_id', activeWorkspaceId);
  }, [activeWorkspaceId]);
  useEffect(() => {
    try {
      const pinnedIds = new Set(workspaces.filter((w) => w.pinnedDefault !== false).map((w) => w.id));
      pinnedIds.add(activeWorkspaceId);
      const persistableTabs = tabs
        .filter((t) => pinnedIds.has(t.workspaceId || workspaces[0]?.id || 'ws-work'))
        .map((t) => ({
          ...t,
          webLoading: false,
          suspended: false,
          audible: false,
          history: (t.history || []).slice(-12),
        }));
      const activeByWorkspace: Record<string, string> = {};
      for (const ws of workspaces) {
        if (ws.id === activeWorkspaceId) activeByWorkspace[ws.id] = activeTabId;
        else if (ws.lastActiveTabId) activeByWorkspace[ws.id] = ws.lastActiveTabId;
      }
      localStorage.setItem(
        'rustnet_workspace_tabs_v1',
        JSON.stringify({ tabs: persistableTabs, activeByWorkspace })
      );
    } catch {
      // Ignore quota errors
    }
  }, [tabs, activeWorkspaceId, activeTabId, workspaces]);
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

  const toggleTheme = useCallback(
    (ev?: ThemeTransitionOrigin | React.MouseEvent) => {
      const nextDark = !isDark;
      const spec = getDarkPalette(darkPalette);
      const origin = getClickOrigin(ev);
      runThemeRevealTransition(
        {
          origin,
          accent: nextDark ? spec.tokens.accent : '#0060AC',
          accentSoft: nextDark ? spec.tokens.accentSoft : '#60A5FA',
        },
        () => {
          flushSync(() => {
            setIsDark(nextDark);
          });
          document.documentElement.classList.toggle('dark', nextDark);
          localStorage.setItem('rustnet_theme', nextDark ? 'dark' : 'light');
          applyDarkPaletteToRoot(darkPalette, nextDark);
        }
      );
    },
    [darkPalette, isDark]
  );

  const setDarkPalette = useCallback(
    (palette: DarkPaletteId, ev?: ThemeTransitionOrigin | React.MouseEvent) => {
      if (isDark && darkPalette === palette) return;
      const spec = getDarkPalette(palette);
      const origin = getClickOrigin(ev);
      runThemeRevealTransition(
        {
          origin,
          accent: spec.tokens.accent,
          accentSoft: spec.tokens.accentSoft,
        },
        () => {
          flushSync(() => {
            setDarkPaletteState(palette);
            setIsDark(true);
          });
          document.documentElement.classList.toggle('dark', true);
          localStorage.setItem('rustnet_theme', 'dark');
          localStorage.setItem('rustnet_dark_palette', palette);
          applyDarkPaletteToRoot(palette, true);
        }
      );
    },
    [darkPalette, isDark]
  );

  const completeSetup = useCallback((selectedLang: LangCode, selectedPalette?: DarkPaletteId) => {
    setLangState(selectedLang);
    if (selectedPalette) {
      setDarkPaletteState(selectedPalette);
      setIsDark(true);
    }
    try {
      localStorage.setItem('rustnet_lang', selectedLang);
      if (selectedPalette) {
        localStorage.setItem('rustnet_dark_palette', selectedPalette);
        localStorage.setItem('rustnet_theme', 'dark');
      }
      localStorage.setItem('rustnet_setup_done', '1');
    } catch {}
    getDesktopBridge()?.setLang?.(selectedLang);
    setSetupCompleted(true);
  }, []);

  const openSetup = useCallback(() => {
    setSetupCompleted(false);
  }, []);

  const defaultWorkspaceId = workspaces[0]?.id || 'ws-work';
  const activeWorkspace = useMemo(
    () => workspaces.find((w) => w.id === activeWorkspaceId) || workspaces[0] || DEFAULT_WORKSPACES[0],
    [workspaces, activeWorkspaceId]
  );
  const workspaceTabs = useMemo(
    () => tabs.filter((tab) => (tab.workspaceId || defaultWorkspaceId) === activeWorkspaceId),
    [tabs, activeWorkspaceId, defaultWorkspaceId]
  );
  const activeTab =
    workspaceTabs.find((tab) => tab.id === activeTabId) ||
    workspaceTabs[0] ||
    tabs.find((tab) => tab.id === activeTabId) ||
    tabs[0];

  const selectTab = useCallback((id: string) => {
    const target = tabs.find((t) => t.id === id);
    if (target) {
      const targetWs = target.workspaceId || defaultWorkspaceId;
      if (targetWs !== activeWorkspaceId) {
        setWorkspaces((prev) =>
          prev.map((w) => (w.id === activeWorkspaceId ? { ...w, lastActiveTabId: activeTabId } : w))
        );
        setActiveWorkspaceId(targetWs);
      }
    }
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
  }, [activeProfileId, activeTabId, activeWorkspaceId, defaultWorkspaceId, tabs]);

  const addNewTab = useCallback((options?: { isPrivate?: boolean; route?: RouteId; query?: string; articleId?: string; workspaceId?: string }) => {
    const id = `tab-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    const isPrivate = Boolean(options?.isPrivate);
    const route = options?.route || (isPrivate ? 'private' : 'newtab');
    const wsId = options?.workspaceId || activeWorkspaceId;
    const tab = makeTab(id, route, options?.query || 'rust programming language', options?.articleId || 'memory-safety', isPrivate, wsId);
    setTabs((prev) => [...prev, tab]);
    if (wsId === activeWorkspaceId) {
      setActiveTabId(id);
    }
    setShieldsOpen(false);
    setSafetyOpen(false);
    if (route === 'newtab' || route === 'private') {
      setOmniboxFocusNonce((n) => n + 1);
    }
  }, [activeWorkspaceId]);

  const isDesktop = isDesktopBrowser();

  const closeTab = useCallback(
    (id: string) => {
      getDesktopBridge()?.closeTab(id);
      setTabs((prev) => {
        const closing = prev.find((t) => t.id === id);
        if (!closing) return prev;
        const wsId = closing.workspaceId || defaultWorkspaceId;
        const sameWsTabs = prev.filter((t) => (t.workspaceId || defaultWorkspaceId) === wsId);
        if (sameWsTabs.length === 1) {
          const fresh = makeTab(`tab-${Date.now()}`, 'newtab', 'rust programming language', 'memory-safety', false, wsId);
          if (wsId === activeWorkspaceId || activeTabId === id) {
            setActiveTabId(fresh.id);
            setOmniboxFocusNonce((n) => n + 1);
          }
          return prev.map((t) => (t.id === id ? fresh : t));
        }
        const idx = sameWsTabs.findIndex((t) => t.id === id);
        const nextSameWs = sameWsTabs.filter((t) => t.id !== id);
        const next = prev.filter((t) => t.id !== id);
        if (activeTabId === id) {
          const neighbor = nextSameWs[Math.max(0, idx - 1)] || nextSameWs[0];
          setActiveTabId(neighbor.id);
        }
        return next;
      });
    },
    [activeTabId, activeWorkspaceId, defaultWorkspaceId]
  );

  const closeTabsByGroup = useCallback((isPrivate: boolean) => {
    setTabs((prev) => {
      const closing = prev.filter(
        (t) => (t.workspaceId || defaultWorkspaceId) === activeWorkspaceId && Boolean(t.isPrivate) === isPrivate
      );
      const bridge = getDesktopBridge();
      closing.forEach((t) => bridge?.closeTab(t.id));
      const closingIds = new Set(closing.map((t) => t.id));
      const remaining = prev.filter((t) => !closingIds.has(t.id));
      const remainingInWs = remaining.filter((t) => (t.workspaceId || defaultWorkspaceId) === activeWorkspaceId);
      if (remainingInWs.length === 0) {
        const fresh = makeTab(`tab-${Date.now()}`, 'newtab', 'rust programming language', 'memory-safety', false, activeWorkspaceId);
        setActiveTabId(fresh.id);
        return [...remaining, fresh];
      }
      if (!remainingInWs.some((t) => t.id === activeTabId)) {
        setActiveTabId(remainingInWs[0].id);
      }
      return remaining;
    });
  }, [activeTabId, activeWorkspaceId, defaultWorkspaceId]);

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
      !setupCompleted ||
        shieldsOpen ||
        safetyOpen ||
        downloadsOpen ||
        passwordsOpen ||
        tabSwitcherOpen ||
        mobileMenuOpen ||
        contextMenuOpen ||
        commandPaletteOpen ||
        workspaceManagerOpen
    );
  }, [
    setupCompleted,
    shieldsOpen,
    safetyOpen,
    downloadsOpen,
    passwordsOpen,
    tabSwitcherOpen,
    mobileMenuOpen,
    contextMenuOpen,
    commandPaletteOpen,
    workspaceManagerOpen,
  ]);

  const tRef = React.useRef(t);
  tRef.current = t;

  // Push only matching credentials for the active tab's domain (never the full vault)
  // so dynamically opened SPA login modals (e.g. Kick.com) show a 1-click autofill prompt.
  useEffect(() => {
    const bridge = getDesktopBridge();
    if (!bridge?.injectAutofillSuggestions) return;
    if (activeTab.route !== 'web' || activeTab.webLoading) return;
    const currentUrl = activeTab.webUrl || activeTab.url || '';
    if (!/^https?:\/\//i.test(currentUrl)) return;
    const matches = matchPasswordsForUrl(currentUrl, vaultPasswords).slice(0, 8).map((entry) => ({
      username: entry.username,
      secret: entry.secret,
      domain: entry.domain,
    }));
    const timer = window.setTimeout(() => {
      bridge.injectAutofillSuggestions?.(activeTab.id, matches).catch(() => {});
    }, 350);
    return () => window.clearTimeout(timer);
  }, [activeTab.id, activeTab.route, activeTab.webUrl, activeTab.url, activeTab.webLoading, vaultPasswords]);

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
      const tab = makeTab(id, 'web', url, undefined, isPrivate, activeWorkspaceIdRef.current);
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
          error: dl.error,
          isReal: true,
        };
        if (exists) return prev.map((item) => (item.id === dl.id ? entry : item));
        return [entry, ...prev];
      });

      if (dl.status === 'cancelled' && dl.error && dl.error !== 'Descarga cancelada') {
        setToast(dl.error);
      }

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
      // Reuse an already-open tab in the active workspace so each window stays independent
      const existing = workspaceTabs.find((tab) =>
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
    [workspaceTabs, lang, addNewTab]
  );

  const openWebUrl = useCallback(
    (rawUrl: string, options?: { newTab?: boolean; isPrivate?: boolean }) => {
      const normalized = normalizeExternalUrl(rawUrl);
      if (!normalized) return;
      const safe = normalizeUrlForRegion(normalized, networkRegionRef.current);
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
        const tab = makeTab(id, 'web', safe, undefined, isPrivate, activeWorkspaceId);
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
    [activeTab.id, activeTab.isPrivate, activeProfileId, activeWorkspaceId, navigate]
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
          return openWebUrl(buildGoogleSearchUrl(value, networkRegionRef.current));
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

  const toggleSync = useCallback(
    (field: keyof SyncSettings) => {
      setSync((prev) => {
        const next = { ...prev, [field]: !prev[field] };
        if (authUser?.emailVerified) {
          saveSyncPrefsToCloud(authUser.uid, next).catch(() => {});
        }
        return next;
      });
    },
    [authUser]
  );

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
      const item: BookmarkItem = { id: `bm_${Date.now()}`, ...bm };
      setBookmarks((prev) => [item, ...prev]);
      if (authUser?.emailVerified && sync.bookmarks) {
        upsertBookmarkToCloud(authUser.uid, item).catch(() => {});
      }
      showToast(`${t('bookmarkedToast')} "${bm.title}"`);
    },
    [authUser, showToast, sync.bookmarks, t]
  );

  const deleteBookmark = useCallback(
    (id: string) => {
      setBookmarks((prev) => prev.filter((b) => b.id !== id));
      if (authUser?.emailVerified && sync.bookmarks) {
        deleteBookmarkFromCloud(authUser.uid, id).catch(() => {});
      }
    },
    [authUser, sync.bookmarks]
  );

  const importBookmarksBatch = useCallback(
    (items: Array<Omit<BookmarkItem, 'id'>>): number => {
      if (!items.length) return 0;
      const addedList: BookmarkItem[] = [];
      setBookmarks((prev) => {
        const seen = new Set(prev.map((b) => b.url.trim().replace(/\/+$/, '').toLowerCase()));
        for (let i = 0; i < items.length; i += 1) {
          const norm = items[i].url.trim().replace(/\/+$/, '').toLowerCase();
          if (!norm || seen.has(norm)) continue;
          seen.add(norm);
          addedList.push({
            id: `bm_imp_${Date.now().toString(36)}_${i}`,
            title: items[i].title,
            url: items[i].url,
            folder: items[i].folder || 'Importados',
            icon: items[i].icon || 'star',
          });
        }
        return addedList.length > 0 ? [...addedList, ...prev] : prev;
      });
      if (addedList.length > 0 && authUser?.emailVerified && sync.bookmarks) {
        pushBookmarksBatchToCloud(authUser.uid, addedList).catch(() => {});
      }
      return addedList.length;
    },
    [authUser, sync.bookmarks]
  );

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
      if (authUser?.emailVerified && sync.bookmarks) {
        deleteBookmarkFromCloud(authUser.uid, existing.id).catch(() => {});
      }
      showToast(lang === 'es' ? `Eliminado de Favoritos: "${existing.title}"` : `Removed from Favorites: "${existing.title}"`);
      return;
    }
    const cleanTitle = (activeTab.title || rawUrl).trim();
    const newItem: BookmarkItem = {
      id: `bm_${Date.now()}`,
      title: cleanTitle,
      url: rawUrl,
      folder: lang === 'es' ? 'Favoritos' : 'Favorites',
      icon: 'star',
    };
    setBookmarks((prev) => [newItem, ...prev]);
    if (authUser?.emailVerified && sync.bookmarks) {
      upsertBookmarkToCloud(authUser.uid, newItem).catch(() => {});
    }
    showToast(lang === 'es' ? `★ Guardado en Favoritos: "${cleanTitle}"` : `★ Added to Favorites: "${cleanTitle}"`);
  }, [activeTab.title, activeTab.url, authUser, bookmarks, lang, normalizeBmUrl, openSettingsTab, showToast, sync.bookmarks]);

  const saveToReadingList = useCallback(
    (item: Omit<ReadingListItem, 'id'>) => {
      const created: ReadingListItem = { id: `rl_${Date.now()}`, ...item };
      let added = false;
      setReadingList((prev) => {
        if (prev.some((r) => r.articleId === item.articleId)) {
          showToast(t('alreadyInReadingToast'));
          return prev;
        }
        added = true;
        showToast(t('savedToReadingToast'));
        return [created, ...prev];
      });
      if (added && authUser?.emailVerified && sync.bookmarks) {
        upsertReadingItemToCloud(authUser.uid, created).catch(() => {});
      }
    },
    [authUser, showToast, sync.bookmarks, t]
  );

  const removeReadingItem = useCallback(
    (id: string) => {
      setReadingList((prev) => prev.filter((r) => r.id !== id));
      if (authUser?.emailVerified && sync.bookmarks) {
        deleteReadingItemFromCloud(authUser.uid, id).catch(() => {});
      }
    },
    [authUser, sync.bookmarks]
  );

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

  const importHistoryBatch = useCallback(
    (items: HistoryItem[]): number => {
      if (!items.length) return 0;
      const added: HistoryItem[] = [];
      setHistoryItems((prev) => {
        const seen = new Set(prev.map((h) => h.url.trim().toLowerCase()));
        for (let i = 0; i < items.length; i += 1) {
          const norm = items[i].url.trim().toLowerCase();
          if (!norm || seen.has(norm)) continue;
          seen.add(norm);
          added.push({
            ...items[i],
            id: items[i].id || `hist_imp_${Date.now().toString(36)}_${i}`,
          });
        }
        return added.length > 0 ? [...added, ...prev].slice(0, 150) : prev;
      });
      if (added.length > 0 && authUser?.emailVerified && sync.history) {
        pushHistoryBatchToCloud(authUser.uid, added).catch(() => {});
      }
      return added.length;
    },
    [authUser, sync.history]
  );

  const removeHistoryItem = useCallback(
    (id: string) => {
      setHistoryItems((prev) => prev.filter((h) => h.id !== id));
      if (authUser?.emailVerified && sync.history) {
        deleteHistoryFromCloud(authUser.uid, id).catch(() => {});
      }
    },
    [authUser, sync.history]
  );

  const clearHistory = useCallback(() => {
    setHistoryItems([]);
    showToast(t('historyClearedToast'));
  }, [showToast, t]);

  const clearAllBrowsingData = useCallback(() => {
    setHistoryItems([]);
    setDownloads([]);
    showToast(t('allDataClearedToast'));
  }, [showToast, t]);

  const importVaultPasswords = useCallback(
    async (entries: PasswordEntry[], sourceLabel?: string): Promise<number> => {
      if (!entries.length) return 0;
      const byKey = new Map<string, PasswordEntry>();
      vaultPasswordsRef.current.forEach((p) => {
        byKey.set(`${p.domain.toLowerCase()}|${p.username.toLowerCase()}`, p);
      });
      const newlyAdded: PasswordEntry[] = [];
      const now = Date.now();
      entries.forEach((entry, idx) => {
        const domain = String(entry.domain || '').trim();
        const username = String(entry.username || '').trim() || '(sin usuario)';
        if (!domain || !entry.secret) return;
        const key = `${domain.toLowerCase()}|${username.toLowerCase()}`;
        const cleanEntry: PasswordEntry = {
          id: entry.id || `pw_${now.toString(36)}_${idx}`,
          domain,
          username,
          secret: entry.secret,
          sourceBrowser: entry.sourceBrowser || sourceLabel,
          updatedAt: now,
        };
        if (!byKey.has(key)) {
          newlyAdded.push(cleanEntry);
          byKey.set(key, cleanEntry);
        } else {
          const existing = byKey.get(key)!;
          if (existing.secret !== cleanEntry.secret) {
            const updated = {
              ...existing,
              secret: cleanEntry.secret,
              sourceBrowser: cleanEntry.sourceBrowser,
              updatedAt: now,
            };
            newlyAdded.push(updated);
            byKey.set(key, updated);
          }
        }
      });
      const nextList = Array.from(byKey.values());
      vaultPasswordsRef.current = nextList;
      setVaultPasswords(nextList);
      try {
        localStorage.setItem('rustnet_vault_passwords_v1', JSON.stringify(nextList));
      } catch {}
      if (newlyAdded.length > 0 && authUser?.emailVerified && sync.passwords && vaultKeyRef.current) {
        pushVaultBatchToCloud(authUser.uid, vaultKeyRef.current, newlyAdded).catch(() => {});
      }
      return newlyAdded.length;
    },
    [authUser, sync.passwords]
  );

  const addVaultPassword = useCallback(
    async (entry: Omit<PasswordEntry, 'id'>) => {
      const clean: PasswordEntry = {
        id: `pw_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
        domain: entry.domain.trim(),
        username: entry.username.trim() || '(sin usuario)',
        secret: entry.secret,
        sourceBrowser: entry.sourceBrowser || 'RustNet',
        updatedAt: Date.now(),
      };
      setVaultPasswords((prev) => [clean, ...prev]);
      if (authUser?.emailVerified && sync.passwords && vaultKeyRef.current) {
        await pushVaultBatchToCloud(authUser.uid, vaultKeyRef.current, [clean]).catch(() => {});
      }
      showToast(`Contraseña guardada para ${clean.domain}`);
    },
    [authUser, showToast, sync.passwords]
  );

  const deleteVaultPassword = useCallback(
    async (id: string) => {
      setVaultPasswords((prev) => prev.filter((p) => p.id !== id));
      if (authUser?.emailVerified && sync.passwords) {
        await deleteVaultEntryFromCloud(authUser.uid, id).catch(() => {});
      }
    },
    [authUser, sync.passwords]
  );

  // Firebase Auth & real-time Firestore cross-device sync (Windows PC <-> Android)
  useEffect(() => {
    let unsubCollections: (() => void) | null = null;
    const unsubAuth = subscribeAuthState(async (user) => {
      setAuthUser(user);
      setAuthReady(true);
      if (unsubCollections) {
        unsubCollections();
        unsubCollections = null;
      }
      if (!user) {
        setCloudProfile(null);
        setCloudDevices([]);
        setVaultKey(null);
        rawVaultCloudRef.current = [];
        setCloudSyncStatus('offline');
        return;
      }
      if (!user.emailVerified) {
        setCloudProfile(null);
        setCloudDevices([]);
        setVaultKey(null);
        setCloudSyncStatus('unverified');
        return;
      }

      setCloudSyncStatus('syncing');
      try {
        const docProfile = await ensureUserAccountDoc(user, sync);
        setCloudProfile(docProfile);
        if (docProfile?.syncPrefs) {
          setSync(docProfile.syncPrefs);
        }
        await registerDeviceInCloud(user.uid, tabs.length, workspaces.length);
        setCloudSyncStatus(vaultKeyRef.current ? 'synced' : 'locked');

        unsubCollections = subscribeUserCloudCollections(user.uid, {
          onBookmarks: (cloudBms) => {
            if (cloudBms.length === 0) return;
            setBookmarks((prev) => {
              const map = new Map<string, BookmarkItem>();
              prev.forEach((b) => map.set(b.url.trim().replace(/\/+$/, '').toLowerCase(), b));
              cloudBms.forEach((b) => map.set(b.url.trim().replace(/\/+$/, '').toLowerCase(), b));
              return Array.from(map.values());
            });
          },
          onReadingList: (cloudRl) => {
            if (cloudRl.length === 0) return;
            setReadingList((prev) => {
              const map = new Map<string, ReadingListItem>();
              prev.forEach((r) => map.set(r.articleId, r));
              cloudRl.forEach((r) => map.set(r.articleId, r));
              return Array.from(map.values());
            });
          },
          onHistory: (cloudHist) => {
            if (cloudHist.length === 0) return;
            setHistoryItems((prev) => {
              const map = new Map<string, HistoryItem>();
              cloudHist.forEach((h) => map.set(h.url.trim().toLowerCase(), h));
              prev.forEach((h) => {
                const k = h.url.trim().toLowerCase();
                if (!map.has(k)) map.set(k, h);
              });
              return Array.from(map.values()).slice(0, 150);
            });
          },
          onVaultRaw: async (rawDocs) => {
            rawVaultCloudRef.current = rawDocs;
            if (!vaultKeyRef.current) return;
            const decrypted = await decryptCloudVaultDocs(vaultKeyRef.current, rawDocs);
            if (decrypted.length > 0) {
              setVaultPasswords((prev) => {
                const map = new Map<string, PasswordEntry>();
                prev.forEach((p) => map.set(`${p.domain.toLowerCase()}|${p.username.toLowerCase()}`, p));
                decrypted.forEach((p) => map.set(`${p.domain.toLowerCase()}|${p.username.toLowerCase()}`, p));
                return Array.from(map.values());
              });
            }
            setCloudSyncStatus('synced');
          },
          onDevices: (devs) => {
            setCloudDevices(devs);
          },
          onError: () => {
            setCloudSyncStatus('error');
          },
        });
      } catch {
        setCloudSyncStatus('error');
      }
    });

    return () => {
      if (unsubCollections) unsubCollections();
      unsubAuth();
    };
  }, []);

  const signUpCloudAccount = useCallback(async (email: string, password: string, displayName: string) => {
    try {
      await signUpWithEmail(email, password, displayName);
      return { ok: true };
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'No se pudo crear la cuenta';
      return { ok: false, error: msg };
    }
  }, []);

  const signInCloudAccount = useCallback(async (email: string, password: string) => {
    try {
      await signInWithEmail(email, password);
      return { ok: true };
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Credenciales incorrectas';
      return { ok: false, error: msg };
    }
  }, []);

  const signInWithGoogleAccount = useCallback(async () => {
    try {
      await signInWithGooglePopup();
      return { ok: true };
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'No se pudo iniciar sesión con Google';
      return { ok: false, error: msg };
    }
  }, []);

  const resendCloudVerification = useCallback(async () => {
    try {
      await resendVerification();
      showToast('Correo de verificación reenviado (revisa Spam o Promociones)');
      return { ok: true };
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'No se pudo reenviar el correo de verificación';
      showToast(msg);
      return { ok: false, error: msg };
    }
  }, [showToast]);

  const refreshCloudVerification = useCallback(async () => {
    const u = await refreshVerifiedUser();
    if (u?.emailVerified) {
      setAuthUser({ ...u } as User);
      const profile = await ensureUserAccountDoc(u, sync);
      setCloudProfile(profile);
      await registerDeviceInCloud(u.uid, tabs.length, workspaces.length);
      setCloudSyncStatus(vaultKeyRef.current ? 'synced' : 'locked');
      showToast('Correo verificado. ¡Cuenta activa!');
      return true;
    }
    showToast('Todavía falta confirmar el enlace en tu correo');
    return false;
  }, [showToast, sync, tabs.length, workspaces.length]);

  const signOutCloudAccount = useCallback(async () => {
    await signOutCloud();
    setVaultKey(null);
    setCloudProfile(null);
    setCloudDevices([]);
    setCloudSyncStatus('offline');
    showToast('Sesión cerrada en este dispositivo');
  }, [showToast]);

  const setupOrUnlockVault = useCallback(
    async (passphrase: string): Promise<{ ok: boolean; error?: string }> => {
      if (!authUser || !authUser.emailVerified) {
        return { ok: false, error: 'Iniciá sesión y verificá tu correo primero.' };
      }
      const clean = passphrase.trim();
      if (clean.length < 6) {
        return { ok: false, error: 'La clave maestra debe tener al menos 6 caracteres.' };
      }
      try {
        let profile = cloudProfile;
        if (!profile) {
          profile = await ensureUserAccountDoc(authUser, sync);
          setCloudProfile(profile);
        }
        if (profile?.vaultSalt && profile?.vaultVerifier) {
          const derived = await deriveVaultKey(clean, profile.vaultSalt);
          const valid = await verifyVaultKey(derived, profile.vaultVerifier);
          if (!valid) {
            return { ok: false, error: 'Clave maestra de bóveda incorrecta.' };
          }
          setVaultKey(derived);
          vaultKeyRef.current = derived;
          const decrypted = await decryptCloudVaultDocs(derived, rawVaultCloudRef.current);
          if (decrypted.length > 0) {
            setVaultPasswords((prev) => {
              const map = new Map<string, PasswordEntry>();
              prev.forEach((p) => map.set(`${p.domain.toLowerCase()}|${p.username.toLowerCase()}`, p));
              decrypted.forEach((p) => map.set(`${p.domain.toLowerCase()}|${p.username.toLowerCase()}`, p));
              return Array.from(map.values());
            });
          }
          if (sync.passwords && vaultPasswords.length > 0) {
            await pushVaultBatchToCloud(authUser.uid, derived, vaultPasswords);
          }
          setCloudSyncStatus('synced');
          showToast('Bóveda cifrada desbloqueada y sincronizada');
          return { ok: true };
        }
        // First time setting up vault key for this account
        const salt = generateSaltB64();
        const derived = await deriveVaultKey(clean, salt);
        const verifier = await createVaultVerifier(derived);
        await saveVaultConfigToCloud(authUser.uid, salt, verifier);
        setCloudProfile((prev) => (prev ? { ...prev, vaultSalt: salt, vaultVerifier: verifier } : prev));
        setVaultKey(derived);
        vaultKeyRef.current = derived;
        if (sync.passwords && vaultPasswords.length > 0) {
          await pushVaultBatchToCloud(authUser.uid, derived, vaultPasswords);
        }
        setCloudSyncStatus('synced');
        showToast('Bóveda E2EE configurada y sincronizada');
        return { ok: true };
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Error al desbloquear bóveda';
        return { ok: false, error: msg };
      }
    },
    [authUser, cloudProfile, showToast, sync, vaultPasswords]
  );

  const lockVault = useCallback(() => {
    setVaultKey(null);
    vaultKeyRef.current = null;
    if (authUser?.emailVerified) setCloudSyncStatus('locked');
  }, [authUser]);

  const syncNowToCloud = useCallback(async () => {
    if (!authUser || !authUser.emailVerified) {
      showToast('Iniciá sesión para sincronizar entre PC y Android');
      return;
    }
    setCloudSyncStatus('syncing');
    try {
      await ensureUserAccountDoc(authUser, sync);
      await registerDeviceInCloud(authUser.uid, tabs.length, workspaces.length);
      if (sync.bookmarks && bookmarks.length > 0) {
        await pushBookmarksBatchToCloud(authUser.uid, bookmarks);
      }
      if (sync.history && historyItems.length > 0) {
        await pushHistoryBatchToCloud(authUser.uid, historyItems);
      }
      if (sync.passwords && vaultKeyRef.current && vaultPasswords.length > 0) {
        await pushVaultBatchToCloud(authUser.uid, vaultKeyRef.current, vaultPasswords);
      }
      setCloudSyncStatus(vaultKeyRef.current ? 'synced' : 'locked');
      showToast('Sincronización completada con tu cuenta RustNet');
    } catch {
      setCloudSyncStatus('error');
      showToast('Error al sincronizar con la nube');
    }
  }, [authUser, bookmarks, historyItems, showToast, sync, tabs.length, vaultPasswords, workspaces.length]);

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

  const hydrateSnapshotTabsForWorkspace = useCallback(
    (ws: WorkspaceItem): BrowserTab[] => {
      const bridge = getDesktopBridge();
      if (!ws.tabs || ws.tabs.length === 0) {
        return [makeTab(`tab-${ws.id}-${Date.now().toString(36)}`, 'newtab', 'rust programming language', 'memory-safety', false, ws.id)];
      }
      return ws.tabs.map((snap, idx) => {
        const tid = `tab-${ws.id}-${Date.now().toString(36)}-${idx}`;
        const isHttp = /^https?:\/\//i.test(snap.url);
        if (isHttp && bridge) {
          const tab = makeTab(tid, 'web', snap.url, undefined, Boolean(snap.isPrivate), ws.id);
          tab.title = snap.title || tab.title;
          tab.webUrl = snap.url;
          tab.profileId = activeProfileId;
          tab.lastActiveAt = Date.now();
          return tab;
        }
        const route = (snap.route || 'newtab') as RouteId;
        const tab = makeTab(tid, route === 'web' ? 'newtab' : route, snap.url, undefined, Boolean(snap.isPrivate), ws.id);
        tab.title = snap.title || tab.title;
        return tab;
      });
    },
    [activeProfileId]
  );

  const switchWorkspace = useCallback(
    (id: string) => {
      const target = workspaces.find((w) => w.id === id);
      if (!target) return;
      if (id === activeWorkspaceId) return;

      setShieldsOpen(false);
      setSafetyOpen(false);
      setDownloadsOpen(false);

      // Save outgoing active tab id
      setWorkspaces((prev) =>
        prev.map((w) => (w.id === activeWorkspaceId ? { ...w, lastActiveTabId: activeTabId } : w))
      );

      const targetTabs = tabs.filter((t) => (t.workspaceId || defaultWorkspaceId) === id);
      if (targetTabs.length > 0) {
        const nextActiveId =
          (target.lastActiveTabId && targetTabs.some((t) => t.id === target.lastActiveTabId)
            ? target.lastActiveTabId
            : targetTabs[0].id);
        setActiveWorkspaceId(id);
        setActiveTabId(nextActiveId);
        const chosen = targetTabs.find((t) => t.id === nextActiveId);
        if (chosen && chosen.suspended && chosen.route === 'web' && chosen.webUrl) {
          getDesktopBridge()?.openUrl(chosen.id, chosen.webUrl, chosen.isPrivate, chosen.profileId || activeProfileId);
          setTabs((prev) => prev.map((t) => (t.id === chosen.id ? { ...t, suspended: false, webLoading: true } : t)));
        }
        return;
      }

      // No live tabs yet in target workspace -> hydrate snapshots or fresh newtab
      const created = hydrateSnapshotTabsForWorkspace(target);
      setTabs((prev) => [...prev, ...created]);
      setActiveWorkspaceId(id);
      const first = created[0];
      setActiveTabId(first.id);
      const bridge = getDesktopBridge();
      if (bridge && first.route === 'web' && first.webUrl) {
        bridge.openUrl(first.id, first.webUrl, first.isPrivate, activeProfileId);
      }
    },
    [activeProfileId, activeTabId, activeWorkspaceId, defaultWorkspaceId, hydrateSnapshotTabsForWorkspace, tabs, workspaces]
  );

  const createWorkspace = useCallback(
    (input: {
      name: string;
      purpose?: WorkspacePurpose;
      description?: string;
      icon?: string;
      color?: string;
      pinnedDefault?: boolean;
      isStartup?: boolean;
      switchTo?: boolean;
    }): WorkspaceItem | null => {
      const clean = input.name.trim();
      if (!clean) return null;
      const id = `ws-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 5)}`;
      const isStartup = Boolean(input.isStartup);
      const pinnedDefault = isStartup ? true : input.pinnedDefault !== false;
      const freshTab = makeTab(`tab-${id}-init`, 'newtab', 'rust programming language', 'memory-safety', false, id);
      const createdWs: WorkspaceItem = {
        id,
        name: clean,
        purpose: input.purpose || inferPurposeFromName(clean),
        description: input.description?.trim() || undefined,
        icon: input.icon || 'workspaces',
        color: input.color || '#3B82F6',
        pinnedDefault,
        isStartup,
        lastActiveTabId: freshTab.id,
        tabs: [],
        createdAt: new Date().toLocaleDateString(),
      };
      setWorkspaces((prev) => {
        const base = isStartup ? prev.map((w) => ({ ...w, isStartup: false })) : prev;
        const outgoing = base.map((w) => (w.id === activeWorkspaceId ? { ...w, lastActiveTabId: activeTabId } : w));
        return [...outgoing, createdWs];
      });
      setTabs((prev) => [...prev, freshTab]);
      if (input.switchTo !== false) {
        setActiveWorkspaceId(id);
        setActiveTabId(freshTab.id);
        setOmniboxFocusNonce((n) => n + 1);
      }
      showToast(lang === 'es' ? `Ventana "${clean}" creada` : `Workspace "${clean}" created`);
      return createdWs;
    },
    [activeTabId, activeWorkspaceId, lang, showToast]
  );

  const updateWorkspace = useCallback(
    (
      id: string,
      patch: Partial<Pick<WorkspaceItem, 'name' | 'purpose' | 'description' | 'icon' | 'color' | 'pinnedDefault' | 'isStartup'>>
    ) => {
      setWorkspaces((prev) => {
        let next = prev.map((w) => {
          if (w.id !== id) {
            return patch.isStartup === true ? { ...w, isStartup: false } : w;
          }
          const nextStartup = patch.isStartup !== undefined ? patch.isStartup : w.isStartup;
          const nextPinned =
            nextStartup === true
              ? true
              : patch.pinnedDefault !== undefined
              ? patch.pinnedDefault
              : w.pinnedDefault;
          return {
            ...w,
            ...patch,
            name: patch.name !== undefined ? (patch.name.trim() || w.name) : w.name,
            isStartup: nextStartup,
            pinnedDefault: nextPinned,
          };
        });
        if (!next.some((w) => w.isStartup) && next.length > 0) {
          next = next.map((w, idx) => (idx === 0 ? { ...w, isStartup: true, pinnedDefault: true } : w));
        }
        return next;
      });
      showToast(lang === 'es' ? 'Ventana actualizada' : 'Workspace updated');
    },
    [lang, showToast]
  );

  const moveTabToWorkspace = useCallback(
    (tabId: string, targetWorkspaceId: string) => {
      const targetWs = workspaces.find((w) => w.id === targetWorkspaceId);
      if (!targetWs) return;
      const movingTab = tabs.find((t) => t.id === tabId);
      if (!movingTab) return;
      const sourceWsId = movingTab.workspaceId || defaultWorkspaceId;
      if (sourceWsId === targetWorkspaceId) return;

      setTabs((prev) => {
        const updated = prev.map((t) => (t.id === tabId ? { ...t, workspaceId: targetWorkspaceId } : t));
        const remainingInSource = updated.filter((t) => (t.workspaceId || defaultWorkspaceId) === sourceWsId);
        if (remainingInSource.length === 0) {
          const fresh = makeTab(`tab-${sourceWsId}-${Date.now().toString(36)}`, 'newtab', 'rust programming language', 'memory-safety', false, sourceWsId);
          if (activeTabId === tabId) setActiveTabId(fresh.id);
          return [...updated, fresh];
        }
        if (activeTabId === tabId) {
          setActiveTabId(remainingInSource[0].id);
        }
        return updated;
      });
      setWorkspaces((prev) =>
        prev.map((w) => (w.id === targetWorkspaceId ? { ...w, lastActiveTabId: tabId } : w))
      );
      showToast(
        lang === 'es'
          ? `Pestaña movida a "${targetWs.name}"`
          : `Tab moved to "${targetWs.name}"`
      );
    },
    [activeTabId, defaultWorkspaceId, lang, showToast, tabs, workspaces]
  );

  const saveWorkspace = useCallback((name: string, color = '#3B82F6') => {
    const clean = name.trim();
    if (!clean) return;
    const snapTabs = workspaceTabs.map((tab) => ({
      title: tab.title,
      url: tab.webUrl || tab.url,
      route: tab.route,
      isPrivate: tab.isPrivate,
    }));
    const id = `ws-${Date.now().toString(36)}`;
    const snap: WorkspaceItem = {
      id,
      name: clean,
      purpose: inferPurposeFromName(clean),
      icon: 'workspaces',
      color,
      pinnedDefault: true,
      isStartup: false,
      tabs: snapTabs,
      createdAt: new Date().toLocaleDateString(),
    };
    const copiedLiveTabs = hydrateSnapshotTabsForWorkspace(snap);
    snap.lastActiveTabId = copiedLiveTabs[0]?.id;
    setWorkspaces((prev) => [...prev, snap]);
    setTabs((prev) => [...prev, ...copiedLiveTabs]);
    showToast(`Workspace "${clean}" guardado (${snap.tabs.length} pestañas)`);
  }, [hydrateSnapshotTabsForWorkspace, showToast, workspaceTabs]);

  const restoreWorkspace = useCallback((id: string) => {
    switchWorkspace(id);
    const ws = workspaces.find((w) => w.id === id);
    if (ws) showToast(`Workspace "${ws.name}" abierto`);
  }, [showToast, switchWorkspace, workspaces]);

  const deleteWorkspace = useCallback((id: string) => {
    if (workspaces.length <= 1) {
      showToast(lang === 'es' ? 'Debe quedar al menos una ventana de trabajo' : 'At least one workspace is required');
      return;
    }
    const remainingWs = workspaces.filter((w) => w.id !== id);
    const nextWs = remainingWs.find((w) => w.isStartup) || remainingWs[0];
    const bridge = getDesktopBridge();
    const closingTabs = tabs.filter((t) => (t.workspaceId || defaultWorkspaceId) === id);
    closingTabs.forEach((t) => bridge?.closeTab(t.id));

    setWorkspaces(() => {
      if (!remainingWs.some((w) => w.isStartup)) {
        return remainingWs.map((w, idx) => (idx === 0 ? { ...w, isStartup: true, pinnedDefault: true } : w));
      }
      return remainingWs;
    });
    setTabs((prev) => {
      const kept = prev.filter((t) => (t.workspaceId || defaultWorkspaceId) !== id);
      const hasTabInNext = kept.some((t) => (t.workspaceId || defaultWorkspaceId) === nextWs.id);
      if (!hasTabInNext) {
        const fresh = makeTab(`tab-${nextWs.id}-${Date.now().toString(36)}`, 'newtab', 'rust programming language', 'memory-safety', false, nextWs.id);
        if (activeWorkspaceId === id) {
          setActiveWorkspaceId(nextWs.id);
          setActiveTabId(fresh.id);
        }
        return [...kept, fresh];
      }
      if (activeWorkspaceId === id) {
        const targetTabs = kept.filter((t) => (t.workspaceId || defaultWorkspaceId) === nextWs.id);
        setActiveWorkspaceId(nextWs.id);
        setActiveTabId(nextWs.lastActiveTabId && targetTabs.some((t) => t.id === nextWs.lastActiveTabId) ? nextWs.lastActiveTabId : targetTabs[0].id);
      }
      return kept;
    });
  }, [activeWorkspaceId, defaultWorkspaceId, lang, showToast, tabs, workspaces]);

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
        darkPalette,
        setDarkPalette,
        setupCompleted,
        completeSetup,
        openSetup,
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
        importBookmarksBatch,
        isCurrentBookmarked,
        toggleCurrentBookmark,
        readingList,
        saveToReadingList,
        removeReadingItem,
        downloads,
        downloadsOpen,
        setDownloadsOpen,
        passwordsOpen,
        setPasswordsOpen,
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
        importHistoryBatch,
        removeHistoryItem,
        clearHistory,
        clearAllBrowsingData,
        vaultPasswords,
        addVaultPassword,
        importVaultPasswords,
        deleteVaultPassword,
        authUser,
        authReady,
        cloudProfile,
        cloudDevices,
        cloudSyncStatus,
        vaultUnlocked: Boolean(vaultKey),
        signUpCloudAccount,
        signInCloudAccount,
        signInWithGoogleAccount,
        resendCloudVerification,
        refreshCloudVerification,
        signOutCloudAccount,
        setupOrUnlockVault,
        lockVault,
        syncNowToCloud,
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
        activeWorkspaceId,
        activeWorkspace,
        workspaceTabs,
        workspaceManagerOpen,
        setWorkspaceManagerOpen,
        switchWorkspace,
        createWorkspace,
        updateWorkspace,
        moveTabToWorkspace,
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
        networkRegion,
        refreshNetworkRegion,
        setNetworkRegionCountry,
        clearGoogleLangCookies,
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
