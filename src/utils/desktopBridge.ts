export interface DesktopTabUpdate {
  tabId: string;
  url?: string;
  title?: string;
  canGoBack?: boolean;
  canGoForward?: boolean;
  loading?: boolean;
  blocked?: number;
}

export interface DesktopDownloadUpdate {
  id: string;
  filename: string;
  url: string;
  domain: string;
  totalMb: number;
  downloadedMb: number;
  status: 'downloading' | 'paused' | 'completed' | 'cancelled';
}

export interface RustNetDesktopBridge {
  isDesktop: true;
  openUrl: (tabId: string, url: string, isPrivate: boolean) => void;
  syncTab: (tabId: string, visible: boolean) => void;
  setOverlayOpen: (open: boolean) => void;
  closeTab: (tabId: string) => void;
  goBack: (tabId: string) => void;
  goForward: (tabId: string) => void;
  reload: (tabId: string) => void;
  setShields: (tabId: string, enabled: boolean) => void;
  onTabUpdated: (cb: (payload: DesktopTabUpdate) => void) => () => void;
  onBlockedCount: (cb: (payload: { tabId: string; count: number }) => void) => () => void;
  onOpenUrlInNewTab: (cb: (payload: { url: string; isPrivate: boolean }) => void) => () => void;
  onExitWebView: (cb: (payload: { tabId: string }) => void) => () => void;
  onDownloadUpdate: (cb: (payload: DesktopDownloadUpdate) => void) => () => void;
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
