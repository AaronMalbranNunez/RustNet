export type LangCode = 'en' | 'es' | 'pt' | 'fr';

export type RouteId =
  | 'newtab'
  | 'private'
  | 'search'
  | 'images'
  | 'news'
  | 'videos'
  | 'reader'
  | 'tools'
  | 'advanced'
  | 'audit'
  | 'settings-privacy'
  | 'settings-account'
  | 'settings-extensions'
  | 'settings-bookmarks'
  | 'settings-bangs'
  | 'settings-downloads'
  | 'web';

export interface HistoryEntryPoint {
  route: RouteId;
  url: string;
  query?: string;
  articleId?: string;
  title: string;
  webUrl?: string;
}

export interface BrowserTab {
  id: string;
  title: string;
  icon: string;
  route: RouteId;
  url: string;
  query: string;
  articleId?: string;
  isPrivate: boolean;
  history: HistoryEntryPoint[];
  historyIndex: number;
  webUrl?: string;
  webLoading?: boolean;
  webBlocked?: number;
  canWebGoBack?: boolean;
  canWebGoForward?: boolean;
  readerActive?: boolean;
  audible?: boolean;
  muted?: boolean;
  suspended?: boolean;
  profileId?: string;
  workspaceId?: string;
  lastActiveAt?: number;
}

export interface BangItem {
  id: string;
  prefix: string;
  name: string;
  template: string;
  enabled: boolean;
  isCustom?: boolean;
}

export interface BookmarkItem {
  id: string;
  title: string;
  url: string;
  folder: string;
  icon: string;
}

export interface ReadingListItem {
  id: string;
  title: string;
  source: string;
  readTime: string;
  url: string;
  articleId: string;
}

export interface DownloadItem {
  id: string;
  filename: string;
  url: string;
  domain: string;
  sizeLabel: string;
  totalMb: number;
  downloadedMb: number;
  speedMbps: number;
  status: 'downloading' | 'paused' | 'completed' | 'cancelled';
  timestamp: string;
  icon: string;
  sha256Verified: boolean;
  savePath?: string;
  error?: string;
  isReal?: boolean;
}

export interface HistoryItem {
  id: string;
  time: string;
  title: string;
  url: string;
  route: RouteId;
  articleId?: string;
  query?: string;
}

export interface ExtensionItem {
  id: string;
  name: string;
  version: string;
  description: string;
  accessLabel: string;
  enabled: boolean;
  icon: string;
  permissions: string[];
  accentActive?: boolean;
}

export interface ShieldsState {
  siteEnabled: boolean;
  blockTrackers: boolean;
  httpsUpgrade: boolean;
  blockFingerprinting: boolean;
  trackersBlocked: number;
  scriptsBlocked: number;
  fingerprintsBlocked: number;
}

export type SearchEngineId = 'google' | 'rustnet' | 'brave' | 'bing';

export type ProxyProtocol = 'socks5' | 'http' | 'https';

export interface ProxyVpnSettings {
  enabled: boolean;
  protocol: ProxyProtocol;
  host: string;
  port: number;
}

export interface PrivacySettings {
  blockingLevel: 'standard' | 'aggressive';
  searchEngine: SearchEngineId;
  httpsOnly: boolean;
  antiFingerprint: boolean;
  preventWebRtc: boolean;
  stripTrackingParams: boolean;
  privateInstantAnswers: boolean;
  totalBlockedAllTime: number;
  proxyVpn: ProxyVpnSettings;
}

export interface SyncSettings {
  passwords: boolean;
  history: boolean;
  bookmarks: boolean;
  openTabs: boolean;
}

export interface MediaAsset {
  id: string;
  title: string;
  shortTitle: string;
  domain: string;
  dims: string;
  src?: string;
  isShaderMesh?: boolean;
  alt: string;
  region: string[];
  recency: string;
}

export interface WebResultItem {
  id: string;
  displayUrl: string;
  url: string;
  title: string;
  snippet: string;
  keywords: string[];
  articleId?: string;
  route?: RouteId;
}

export interface NewsItem {
  id: string;
  source: string;
  timeAgo: string;
  title: string;
  snippet: string;
  mediaKey: string;
  alt: string;
  featured?: boolean;
  articleId: string;
}

export interface VideoItem {
  id: string;
  title: string;
  channel: string;
  views: string;
  age: string;
  platform: string;
  duration: string;
  durationMinutes: number;
  mediaKey: string;
  alt: string;
  summary: string;
}

export interface ReaderArticle {
  id: string;
  domain: string;
  url: string;
  readTime: string;
  adsStripped: number;
  title: string;
  paragraphs: string[];
  codeSnippet?: string;
  summaryBullets: string[];
  savedMinutes: string;
  quickAnswers: {
    ownership: string;
    cpp: string;
  };
}

export interface PasswordEntry {
  id: string;
  domain: string;
  username: string;
  secret: string;
  sourceBrowser?: string;
  updatedAt?: number;
}

export interface CloudDeviceInfo {
  id: string;
  deviceName: string;
  platform: 'windows' | 'android' | 'macos' | 'linux' | 'web';
  tabsCount: number;
  workspacesCount: number;
  lastSeenAtMs: number;
}

export type CloudSyncStatus = 'offline' | 'unverified' | 'locked' | 'syncing' | 'synced' | 'error';

