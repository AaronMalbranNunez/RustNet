const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('rustnetDesktop', {
  isDesktop: true,
  openUrl: (tabId, url, isPrivate) => ipcRenderer.send('rustnet:open-url', { tabId, url, isPrivate }),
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
