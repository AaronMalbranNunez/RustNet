export interface DesktopTabUpdate {
  tabId: string;
  url?: string;
  title?: string;
  canGoBack?: boolean;
  canGoForward?: boolean;
  loading?: boolean;
  blocked?: number;
  readerActive?: boolean;
  audible?: boolean;
  muted?: boolean;
}

export interface DesktopDownloadUpdate {
  id: string;
  filename: string;
  url: string;
  domain: string;
  totalMb: number;
  downloadedMb: number;
  speedMbps?: number;
  status: 'downloading' | 'paused' | 'completed' | 'cancelled';
  savePath?: string;
  error?: string;
}

export type VideoDownloadQuality = 'best' | '1080' | '720' | '480' | '360' | 'audio';

export const VIDEO_DOWNLOAD_QUALITIES: ReadonlyArray<{
  value: VideoDownloadQuality;
  label: string;
  shortLabel: string;
}> = [
  { value: 'best', label: 'Mejor calidad (MP4)', shortLabel: 'Auto' },
  { value: '1080', label: '1080p Full HD (MP4)', shortLabel: '1080p' },
  { value: '720', label: '720p HD (MP4)', shortLabel: '720p' },
  { value: '480', label: '480p SD (MP4)', shortLabel: '480p' },
  { value: '360', label: '360p Ligero (MP4)', shortLabel: '360p' },
  { value: 'audio', label: 'Solo audio (MP3/M4A)', shortLabel: 'Audio' },
];

export interface DetectedBrowserProfile {
  id: string;
  browserId: string;
  browserName: string;
  profileFolder: string;
  profileName: string;
  kind: 'chromium' | 'firefox';
  counts: {
    passwords: number;
    history: number;
    bookmarks: number;
  };
}

export interface BrowserImportResult {
  ok: boolean;
  error?: string;
  browserName?: string;
  profileName?: string;
  bookmarks?: Array<{ title: string; url: string; folder: string; icon: string }>;
  history?: Array<{ id: string; time: string; title: string; url: string; route: 'web' }>;
  passwords?: import('../types/rustnet').PasswordEntry[];
  appBoundCount?: number;
  undecryptableCount?: number;
}

export interface RustNetDesktopBridge {
  isDesktop: true;
  isAndroid?: boolean;
  openUrl: (tabId: string, url: string, isPrivate: boolean, profileId?: string) => void;
  syncTab: (tabId: string, visible: boolean, pauseMedia?: boolean) => void;
  setOverlayOpen: (open: boolean) => void;
  setChromeHeight?: (px: number) => void;
  closeTab: (tabId: string) => void;
  goBack: (tabId: string) => void;
  goForward: (tabId: string) => void;
  reload: (tabId: string) => void;
  setShields: (tabId: string, enabled: boolean) => void;
  setSiteSafety?: (enabled: boolean) => void;
  setTurboDownloads?: (enabled: boolean) => void;
  setLang?: (lang: string) => void;
  inspectAt?: (x: number, y: number) => void;
  toggleDevTools?: () => Promise<{ ok: boolean; opened: boolean }>;
  closeDevTools?: () => Promise<{ ok: boolean; closed: boolean }>;
  getDrmStatus?: () => Promise<import('../types/powerTools').DrmStatus>;
  setTabMuted?: (tabId: string, muted: boolean) => Promise<{ ok: boolean; muted?: boolean }>;
  togglePip?: (tabId: string) => Promise<{ ok: boolean; active?: boolean; error?: string }>;
  suspendTab?: (tabId: string) => Promise<{ ok: boolean }>;
  captureScreenshot?: (tabId: string) => Promise<{ ok: boolean; filePath?: string; canceled?: boolean; error?: string }>;
  exportPdf?: (tabId: string) => Promise<{ ok: boolean; filePath?: string; canceled?: boolean; error?: string }>;
  setSplitView?: (payload: { enabled: boolean; url?: string; ratio?: number }) => Promise<{ ok: boolean; enabled: boolean; url: string; ratio: number }>;
  getNetworkLog?: (tabId?: string) => Promise<import('../types/powerTools').NetworkLogEntry[]>;
  clearNetworkLog?: (tabId?: string) => Promise<{ ok: boolean }>;
  getBlockLog?: () => Promise<import('../types/powerTools').BlockLogEntry[]>;
  clearBlockLog?: () => Promise<{ ok: boolean }>;
  getPowerConfig?: () => Promise<{
    customRules: import('../types/powerTools').CustomFilterRule[];
    userScripts: import('../types/powerTools').UserScriptRule[];
    siteOverrides: import('../types/powerTools').SiteOverrideRule[];
    doh: import('../types/powerTools').DohSettings;
    unpackedExtensions: import('../types/powerTools').UnpackedExtensionInfo[];
  }>;
  saveCustomRules?: (rules: import('../types/powerTools').CustomFilterRule[]) => Promise<{ ok: boolean }>;
  saveUserScripts?: (scripts: import('../types/powerTools').UserScriptRule[]) => Promise<{ ok: boolean }>;
  saveSiteOverrides?: (overrides: import('../types/powerTools').SiteOverrideRule[]) => Promise<{ ok: boolean }>;
  saveDoh?: (cfg: import('../types/powerTools').DohSettings) => Promise<{ ok: boolean; mode?: string; server?: string; error?: string }>;
  getSiteStorage?: (tabId?: string) => Promise<import('../types/powerTools').SiteStorageSnapshot>;
  deleteCookie?: (tabId: string, name: string) => Promise<{ ok: boolean; error?: string }>;
  setLocalStorage?: (tabId: string, store: 'local' | 'session', key: string, value: string) => Promise<{ ok: boolean; error?: string }>;
  deleteLocalStorage?: (tabId: string, store: 'local' | 'session', key: string) => Promise<{ ok: boolean; error?: string }>;
  clearSiteData?: (tabId: string, url?: string) => Promise<{ ok: boolean; origin?: string; error?: string }>;
  getUnpackedExtensions?: () => Promise<import('../types/powerTools').UnpackedExtensionInfo[]>;
  pickUnpackedExtension?: () => Promise<{ ok: boolean; canceled?: boolean; extension?: import('../types/powerTools').UnpackedExtensionInfo; error?: string }>;
  removeUnpackedExtension?: (id: string) => Promise<{ ok: boolean; error?: string }>;
  setProxy: (cfg: {
    enabled: boolean;
    protocol: 'socks5' | 'http' | 'https';
    host: string;
    port: number;
  }) => Promise<{ ok: boolean; active: boolean; rule?: string; error?: string }>;
  testProxy: (cfg: {
    host: string;
    port: number;
  }) => Promise<{ ok: boolean; latencyMs?: number; error?: string }>;
  minimizeWindow: () => void;
  maximizeWindow: () => void;
  closeWindow: () => void;
  toggleReaderMode: (
    tabId: string,
    isDark: boolean,
    labels: { exitLabel: string; minReadLabel: string; noContentLabel: string }
  ) => Promise<{ active: boolean; ok: boolean; reason?: string }>;
  runAudit: (tabId: string) => Promise<{ ok: boolean; report?: import('../types/audit').SiteAuditReport; error?: string }>;
  setViewportWidth: (
    tabId: string,
    width: import('../types/audit').AuditViewportPreset
  ) => Promise<import('../types/audit').OverflowCheckResult>;
  downloadMedia: (
    tabId: string,
    url: string,
    filename?: string
  ) => Promise<{ ok: boolean; error?: string }>;
  downloadWithYtDlp?: (
    url: string,
    title?: string,
    quality?: VideoDownloadQuality
  ) => Promise<{
    ok: boolean;
    id?: string;
    filename?: string;
    hasFfmpeg?: boolean;
    missingYtDlp?: boolean;
    installCommand?: string;
    command?: string;
    error?: string;
  }>;
  turboDownload?: (
    url: string,
    filename?: string
  ) => Promise<{
    ok: boolean;
    id?: string;
    filename?: string;
    parallel?: boolean;
    connections?: number;
    error?: string;
  }>;
  openDownloadFile?: (
    id: string,
    filename?: string
  ) => Promise<{ ok: boolean; error?: string }>;
  showDownloadInFolder: (
    id: string,
    filename?: string
  ) => Promise<{ ok: boolean; mode?: 'file' | 'folder'; error?: string }>;
  openDownloadsFolder: () => Promise<{ ok: boolean; error?: string }>;
  detectBrowsers?: () => Promise<DetectedBrowserProfile[]>;
  importBrowserData?: (options: {
    profileId: string;
    passwords: boolean;
    history: boolean;
    bookmarks: boolean;
  }) => Promise<BrowserImportResult>;
  getNetworkRegion?: () => Promise<import('./networkRegion').NetworkRegionState>;
  refreshNetworkRegion?: () => Promise<import('./networkRegion').NetworkRegionState>;
  setNetworkRegionOverride?: (mode: string) => Promise<import('./networkRegion').NetworkRegionState>;
  clearGoogleLangCookies?: () => Promise<{ ok: boolean; error?: string }>;
  getBootstrapPrefs?: () => Promise<{
    lang?: string;
    paletteId?: string;
    autoRegion?: boolean;
    setupCompleted?: boolean;
    installDir?: string;
    version?: string;
  } | null>;
  googleOAuthDesktop?: (firebaseConfig: Record<string, unknown>) => Promise<{
    ok: boolean;
    idToken?: string;
    accessToken?: string;
    error?: string;
  }>;
  autofillCredentials?: (
    tabId: string,
    username: string,
    password: string
  ) => Promise<{ ok: boolean; filledUser?: boolean; filledPass?: boolean; error?: string }>;
  injectAutofillSuggestions?: (
    tabId: string,
    entries: Array<{ username: string; secret: string; domain: string }>
  ) => Promise<void>;
  setRegionConfig?: (cfg: {
    countryCode: string;
    hl: string;
    gl: string;
    googleDomain: string;
    acceptLanguage: string;
  }) => void;
  downloadAction: (id: string, action: 'pause' | 'resume' | 'cancel') => void;
  onTabUpdated: (cb: (payload: DesktopTabUpdate) => void) => () => void;
  onBlockedCount: (cb: (payload: { tabId: string; count: number }) => void) => () => void;
  onOpenUrlInNewTab: (cb: (payload: { url: string; isPrivate: boolean }) => void) => () => void;
  onExitWebView: (cb: (payload: { tabId: string }) => void) => () => void;
  onDownloadUpdate: (cb: (payload: DesktopDownloadUpdate) => void) => () => void;
  onRegionUpdated?: (cb: (payload: import('./networkRegion').NetworkRegionState) => void) => () => void;
  onContextAction?: (
    cb: (payload: { action: 'bookmark' | 'audit' | 'toast' | 'command-palette' | 'split-url'; tabId?: string; url?: string; title?: string; message?: string }) => void
  ) => () => void;
}

declare global {
  interface Window {
    rustnetDesktop?: RustNetDesktopBridge;
  }
}

export function getDesktopBridge(): RustNetDesktopBridge | null {
  if (typeof window === 'undefined') return null;
  return window.rustnetDesktop?.isDesktop ? window.rustnetDesktop : null;
}

export function isDesktopBrowser(): boolean {
  return Boolean(getDesktopBridge());
}
