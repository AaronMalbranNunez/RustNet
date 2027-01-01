import { invoke } from '@tauri-apps/api/core';
import { listen } from '@tauri-apps/api/event';
import type { RustNetDesktopBridge } from './desktopBridge';
import type { NetworkRegionState } from './networkRegion';

export function isTauriRuntime(): boolean {
  if (typeof window === 'undefined') return false;
  return '__TAURI_INTERNALS__' in window;
}

function subscribe<T>(eventName: string, cb: (payload: T) => void): () => void {
  let active = true;
  let unlisten: (() => void) | null = null;
  listen<T>(eventName, (event) => {
    if (active) cb(event.payload);
  })
    .then((fn) => {
      if (active) unlisten = fn;
      else fn();
    })
    .catch(() => {});
  return () => {
    active = false;
    if (unlisten) unlisten();
  };
}

export function installTauriBridge(): void {
  if (!isTauriRuntime()) return;
  if (window.rustnetDesktop?.isDesktop) return;

  const bridge: RustNetDesktopBridge = {
    isDesktop: true,
    openUrl: (tabId, url, isPrivate, profileId) => {
      invoke('open_url', { tabId, url, isPrivate: Boolean(isPrivate), profileId: profileId || null }).catch(() => {});
    },
    syncTab: (tabId, visible, pauseMedia) => {
      invoke('sync_tab', { tabId, visible: Boolean(visible), pauseMedia: Boolean(pauseMedia) }).catch(() => {});
    },
    setOverlayOpen: (open) => {
      invoke('set_overlay_open', { open: Boolean(open) }).catch(() => {});
    },
    setChromeHeight: (px) => {
      invoke('set_chrome_height', { px: Number(px) || 84 }).catch(() => {});
    },
    closeTab: (tabId) => {
      invoke('close_tab', { tabId }).catch(() => {});
    },
    goBack: (tabId) => {
      invoke('go_back', { tabId }).catch(() => {});
    },
    goForward: (tabId) => {
      invoke('go_forward', { tabId }).catch(() => {});
    },
    reload: (tabId) => {
      invoke('reload_tab', { tabId }).catch(() => {});
    },
    setShields: (tabId, enabled) => {
      invoke('set_shields', { tabId, enabled: Boolean(enabled) }).catch(() => {});
    },
    setSiteSafety: (enabled) => {
      invoke('set_site_safety', { enabled: Boolean(enabled) }).catch(() => {});
    },
    setTurboDownloads: (enabled) => {
      invoke('set_turbo_downloads', { enabled: Boolean(enabled) }).catch(() => {});
    },
    setLang: (lang) => {
      invoke('set_lang', { lang: String(lang || 'es') }).catch(() => {});
    },
    getDrmStatus: () => invoke('get_drm_status'),
    setTabMuted: (tabId, muted) => invoke('set_tab_muted', { tabId, muted: Boolean(muted) }),
    togglePip: (tabId) => invoke('toggle_pip', { tabId }),
    suspendTab: (tabId) => invoke('suspend_tab', { tabId }),
    captureScreenshot: () => invoke('capture_screenshot'),
    exportPdf: (tabId) => invoke('export_pdf', { tabId }),
    setSplitView: (payload) =>
      invoke('set_split_view', {
        enabled: Boolean(payload.enabled),
        url: payload.url ?? null,
        ratio: typeof payload.ratio === 'number' ? payload.ratio : null,
      }),
    getNetworkLog: (tabId) => invoke('get_network_log', { tabId: tabId ?? null }),
    clearNetworkLog: (tabId) => invoke('clear_network_log', { tabId: tabId ?? null }),
    getBlockLog: () => invoke('get_block_log'),
    clearBlockLog: () => invoke('clear_block_log'),
    getPowerConfig: () => invoke('get_power_config'),
    saveCustomRules: (rules) => invoke('save_custom_rules', { rules }),
    saveUserScripts: (scripts) => invoke('save_user_scripts', { scripts }),
    saveSiteOverrides: (overrides) => invoke('save_site_overrides', { overrides }),
    saveDoh: (cfg) => invoke('save_doh', { cfg }),
    getSiteStorage: (tabId) => invoke('get_site_storage', { tabId: tabId || '' }),
    deleteCookie: (tabId, name) => invoke('delete_cookie', { tabId, name }),
    setLocalStorage: (tabId, store, key, value) => invoke('set_local_storage', { tabId, store, key, value }),
    deleteLocalStorage: (tabId, store, key) => invoke('delete_local_storage', { tabId, store, key }),
    clearSiteData: (tabId, url) => invoke('clear_site_data', { tabId, url: url ?? null }),
    getUnpackedExtensions: () => invoke('get_unpacked_extensions'),
    pickUnpackedExtension: () => invoke('pick_unpacked_extension'),
    removeUnpackedExtension: (id) => invoke('remove_unpacked_extension', { id }),
    setProxy: (cfg) =>
      invoke('set_proxy', {
        enabled: Boolean(cfg.enabled),
        protocol: cfg.protocol,
        host: cfg.host,
        port: Number(cfg.port) || 0,
      }),
    testProxy: (cfg) => invoke('test_proxy', { host: cfg.host, port: Number(cfg.port) || 0 }),
    minimizeWindow: () => {
      invoke('window_minimize').catch(() => {});
    },
    maximizeWindow: () => {
      invoke('window_maximize').catch(() => {});
    },
    closeWindow: () => {
      invoke('window_close').catch(() => {});
    },
    toggleReaderMode: (tabId, isDark, labels) =>
      invoke('toggle_reader_mode', {
        tabId,
        isDark: Boolean(isDark),
        exitLabel: labels.exitLabel,
        noContentLabel: labels.noContentLabel,
      }),
    runAudit: (tabId) => invoke('run_audit', { tabId }),
    setViewportWidth: (tabId, width) => invoke('set_viewport_width', { tabId, width: String(width) }),
    downloadMedia: (tabId, url, filename) =>
      invoke('download_media', { tabId, url, filename: filename ?? null }),
    downloadWithYtDlp: (url, title, quality) =>
      invoke('download_with_ytdlp', { url, title: title ?? null, quality: quality ?? 'best' }),
    turboDownload: (url, filename) =>
      invoke('turbo_download', { url, filename: filename ?? null }),
    openDownloadFile: (id, filename) =>
      invoke('open_download_file', { id, filename: filename ?? null }),
    showDownloadInFolder: (id, filename) =>
      invoke('show_download_in_folder', { id, filename: filename ?? null }),
    openDownloadsFolder: () => invoke('open_downloads_folder'),
    detectBrowsers: () => invoke('detect_browsers'),
    importBrowserData: (options) => invoke('import_browser_data', { options }),
    getNetworkRegion: () => invoke<NetworkRegionState>('get_network_region'),
    refreshNetworkRegion: () => invoke<NetworkRegionState>('refresh_network_region'),
    setNetworkRegionOverride: (mode) => invoke<NetworkRegionState>('set_network_region_override', { mode }),
    clearGoogleLangCookies: () => invoke('clear_google_lang_cookies'),
    getBootstrapPrefs: () => invoke('get_bootstrap_prefs'),
    googleOAuthDesktop: (firebaseConfig) => invoke('google_oauth_desktop', { firebaseConfig }),
    autofillCredentials: (tabId, username, password) =>
      invoke('autofill_credentials', { tabId, username, password }),
    injectAutofillSuggestions: async (tabId, entries) => {
      await invoke('inject_autofill_suggestions', { tabId, entries }).catch(() => {});
    },
    downloadAction: (id, action) => {
      invoke('download_action', { id, action }).catch(() => {});
    },
    onTabUpdated: (cb) => subscribe('rustnet:tab-updated', cb),
    onBlockedCount: (cb) => subscribe('rustnet:blocked-count', cb),
    onOpenUrlInNewTab: (cb) => subscribe('rustnet:open-url-in-new-tab', cb),
    onExitWebView: (cb) => subscribe('rustnet:exit-web-view', cb),
    onDownloadUpdate: (cb) => subscribe('rustnet:download-update', cb),
    onRegionUpdated: (cb) => subscribe('rustnet:region-updated', cb),
    onContextAction: (cb) => subscribe('rustnet:context-action', cb),
  };

  window.rustnetDesktop = bridge;
}

export function startTauriWindowDrag(): void {
  if (!isTauriRuntime()) return;
  invoke('start_dragging').catch(() => {});
}
