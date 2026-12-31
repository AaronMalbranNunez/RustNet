const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('rustnetDesktop', {
  isDesktop: true,
  openUrl: (tabId, url, isPrivate, profileId) =>
    ipcRenderer.send('rustnet:open-url', { tabId, url, isPrivate, profileId }),
  syncTab: (tabId, visible, pauseMedia) =>
    ipcRenderer.send('rustnet:sync-tab', { tabId, visible, pauseMedia: Boolean(pauseMedia) }),
  setOverlayOpen: (open) => ipcRenderer.send('rustnet:set-overlay', open),
  closeTab: (tabId) => ipcRenderer.send('rustnet:close-tab', { tabId }),
  goBack: (tabId) => ipcRenderer.send('rustnet:go-back', { tabId }),
  goForward: (tabId) => ipcRenderer.send('rustnet:go-forward', { tabId }),
  reload: (tabId) => ipcRenderer.send('rustnet:reload', { tabId }),
  setShields: (tabId, enabled) => ipcRenderer.send('rustnet:set-shields', { tabId, enabled }),
  setSiteSafety: (enabled) => ipcRenderer.send('rustnet:set-site-safety', Boolean(enabled)),
  setTurboDownloads: (enabled) => ipcRenderer.send('rustnet:set-turbo-downloads', Boolean(enabled)),
  setLang: (lang) => ipcRenderer.send('rustnet:set-lang', String(lang || 'es')),
  inspectAt: (x, y) => ipcRenderer.send('rustnet:inspect-at', { x, y }),
  toggleDevTools: () => ipcRenderer.invoke('rustnet:toggle-devtools'),
  closeDevTools: () => ipcRenderer.invoke('rustnet:close-devtools'),
  getDrmStatus: () => ipcRenderer.invoke('rustnet:get-drm-status'),
  setTabMuted: (tabId, muted) => ipcRenderer.invoke('rustnet:set-tab-muted', { tabId, muted }),
  togglePip: (tabId) => ipcRenderer.invoke('rustnet:toggle-pip', { tabId }),
  suspendTab: (tabId) => ipcRenderer.invoke('rustnet:suspend-tab', { tabId }),
  captureScreenshot: (tabId) => ipcRenderer.invoke('rustnet:capture-screenshot', { tabId }),
  exportPdf: (tabId) => ipcRenderer.invoke('rustnet:export-pdf', { tabId }),
  setSplitView: (payload) => ipcRenderer.invoke('rustnet:set-split-view', payload),
  getNetworkLog: (tabId) => ipcRenderer.invoke('rustnet:get-network-log', { tabId }),
  clearNetworkLog: (tabId) => ipcRenderer.invoke('rustnet:clear-network-log', { tabId }),
  getBlockLog: () => ipcRenderer.invoke('rustnet:get-block-log'),
  clearBlockLog: () => ipcRenderer.invoke('rustnet:clear-block-log'),
  getPowerConfig: () => ipcRenderer.invoke('rustnet:get-power-config'),
  saveCustomRules: (rules) => ipcRenderer.invoke('rustnet:save-custom-rules', rules),
  saveUserScripts: (scripts) => ipcRenderer.invoke('rustnet:save-user-scripts', scripts),
  saveSiteOverrides: (overrides) => ipcRenderer.invoke('rustnet:save-site-overrides', overrides),
  saveDoh: (cfg) => ipcRenderer.invoke('rustnet:save-doh', cfg),
  getSiteStorage: (tabId) => ipcRenderer.invoke('rustnet:get-site-storage', { tabId }),
  deleteCookie: (tabId, name) => ipcRenderer.invoke('rustnet:delete-cookie', { tabId, name }),
  setLocalStorage: (tabId, store, key, value) =>
    ipcRenderer.invoke('rustnet:set-local-storage', { tabId, store, key, value }),
  deleteLocalStorage: (tabId, store, key) =>
    ipcRenderer.invoke('rustnet:delete-local-storage', { tabId, store, key }),
  clearSiteData: (tabId, url) => ipcRenderer.invoke('rustnet:clear-site-data', { tabId, url }),
  getUnpackedExtensions: () => ipcRenderer.invoke('rustnet:get-unpacked-extensions'),
  pickUnpackedExtension: () => ipcRenderer.invoke('rustnet:pick-unpacked-extension'),
  removeUnpackedExtension: (id) => ipcRenderer.invoke('rustnet:remove-unpacked-extension', { id }),
  setProxy: (cfg) => ipcRenderer.invoke('rustnet:set-proxy', cfg),
  testProxy: (cfg) => ipcRenderer.invoke('rustnet:test-proxy', cfg),
  minimizeWindow: () => ipcRenderer.send('rustnet:window-minimize'),
  maximizeWindow: () => ipcRenderer.send('rustnet:window-maximize'),
  closeWindow: () => ipcRenderer.send('rustnet:window-close'),
  toggleReaderMode: (tabId, isDark, labels) =>
    ipcRenderer.invoke('rustnet:toggle-reader', { tabId, isDark, labels }),
  runAudit: (tabId) => ipcRenderer.invoke('rustnet:run-audit', { tabId }),
  setViewportWidth: (tabId, width) => ipcRenderer.invoke('rustnet:set-viewport', { tabId, width }),
  downloadMedia: (tabId, url, filename) =>
    ipcRenderer.invoke('rustnet:download-media', { tabId, url, filename }),
  downloadWithYtDlp: (url, title, quality) =>
    ipcRenderer.invoke('rustnet:download-with-ytdlp', { url, title, quality }),
  turboDownload: (url, filename) =>
    ipcRenderer.invoke('rustnet:turbo-download', { url, filename }),
  openDownloadFile: (id, filename) =>
    ipcRenderer.invoke('rustnet:open-download-file', { id, filename }),
  showDownloadInFolder: (id, filename) =>
    ipcRenderer.invoke('rustnet:show-download-in-folder', { id, filename }),
  openDownloadsFolder: () => ipcRenderer.invoke('rustnet:open-downloads-folder'),
  downloadAction: (id, action) => ipcRenderer.send('rustnet:download-action', { id, action }),
  onTabUpdated: (callback) => {
    const listener = (_event, payload) => callback(payload);
    ipcRenderer.on('rustnet:tab-updated', listener);
    return () => ipcRenderer.removeListener('rustnet:tab-updated', listener);
  },
  onBlockedCount: (callback) => {
    const listener = (_event, payload) => callback(payload);
    ipcRenderer.on('rustnet:blocked-count', listener);
    return () => ipcRenderer.removeListener('rustnet:blocked-count', listener);
  },
  onOpenUrlInNewTab: (callback) => {
    const listener = (_event, payload) => callback(payload);
    ipcRenderer.on('rustnet:open-url-in-new-tab', listener);
    return () => ipcRenderer.removeListener('rustnet:open-url-in-new-tab', listener);
  },
  onExitWebView: (callback) => {
    const listener = (_event, payload) => callback(payload);
    ipcRenderer.on('rustnet:exit-web-view', listener);
    return () => ipcRenderer.removeListener('rustnet:exit-web-view', listener);
  },
  onDownloadUpdate: (callback) => {
    const listener = (_event, payload) => callback(payload);
    ipcRenderer.on('rustnet:download-update', listener);
    return () => ipcRenderer.removeListener('rustnet:download-update', listener);
  },
  onContextAction: (callback) => {
    const listener = (_event, payload) => callback(payload);
    ipcRenderer.on('rustnet:context-action', listener);
    return () => ipcRenderer.removeListener('rustnet:context-action', listener);
  },
});
