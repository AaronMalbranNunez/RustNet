export interface CustomFilterRule {
  id: string;
  rule: string;
  enabled: boolean;
  note?: string;
}

export interface BlockLogEntry {
  id: string;
  tabId: string;
  host: string;
  url: string;
  rule: string;
  type: string;
  timestamp: string;
}

export interface UserScriptRule {
  id: string;
  name: string;
  domain: string;
  enabled: boolean;
  darkModeForce?: boolean;
  css: string;
  js: string;
}

export type UserAgentPreset =
  | 'default'
  | 'chrome_win'
  | 'firefox_win'
  | 'edge_win'
  | 'safari_mac'
  | 'android'
  | 'iphone'
  | 'custom';

export interface CustomHeaderEntry {
  name: string;
  value: string;
}

export interface SiteOverrideRule {
  id: string;
  domain: string;
  userAgentPreset: UserAgentPreset;
  customUserAgent?: string;
  customHeaders: CustomHeaderEntry[];
  forcedDarkMode?: boolean;
}

export type DohProviderId = 'default' | 'cloudflare' | 'quad9' | 'adguard' | 'custom';

export interface DohSettings {
  provider: DohProviderId;
  customUrl: string;
}

export interface NetworkLogEntry {
  id: string;
  tabId: string;
  method: string;
  url: string;
  host: string;
  type: string;
  status: number;
  durationMs: number;
  sizeBytes: number;
  blocked: boolean;
  rule: string | null;
  error?: string;
  requestHeaders: Record<string, string>;
  responseHeaders: Record<string, string>;
  timestamp: string;
}

export interface CookieEntry {
  name: string;
  value: string;
  domain: string;
  path: string;
  secure: boolean;
  httpOnly: boolean;
  sameSite?: string;
  expirationDate?: number;
}

export interface StorageEntry {
  key: string;
  value: string;
}

export interface SiteStorageSnapshot {
  ok: boolean;
  origin: string;
  cookies: CookieEntry[];
  localStorage: StorageEntry[];
  sessionStorage: StorageEntry[];
  error?: string;
}

export interface UnpackedExtensionInfo {
  id: string;
  name: string;
  version: string;
  path: string;
}

export interface DrmStatus {
  hasWidevine: boolean;
  ready: boolean;
  statusText: string;
  electronVersion?: string;
  error?: string;
  isEcs?: boolean;
  ecsTag?: string;
  vmpSignedByBuild?: boolean;
  vmpSigPresent?: boolean;
  sigFiles?: string[];
}

export interface WorkspaceTabSnapshot {
  title: string;
  url: string;
  route: string;
  isPrivate?: boolean;
}

export type WorkspacePurpose =
  | 'work'
  | 'chill'
  | 'study'
  | 'dev'
  | 'gaming'
  | 'personal'
  | 'custom';

export interface WorkspaceItem {
  id: string;
  name: string;
  icon: string;
  color: string;
  purpose?: WorkspacePurpose;
  description?: string;
  pinnedDefault?: boolean;
  isStartup?: boolean;
  lastActiveTabId?: string;
  tabs: WorkspaceTabSnapshot[];
  createdAt: string;
}

export interface ProfileItem {
  id: string;
  name: string;
  color: string;
  icon: string;
}

export interface SplitViewState {
  enabled: boolean;
  url: string;
  ratio: number; // 0.3..0.7
}
