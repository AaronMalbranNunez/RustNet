const { app, BrowserWindow, WebContentsView, ipcMain, session } = require('electron');
const path = require('path');

const CHROME_HEIGHT = 84; // Matches BrowserChrome height (38px tab strip + 46px toolbar)

const TRACKER_PATTERNS = [
  '*://*.doubleclick.net/*',
  '*://*.googlesyndication.com/*',
  '*://*.google-analytics.com/*',
  '*://*.googletagmanager.com/*',
  '*://*.scorecardresearch.com/*',
  '*://*.rubiconproject.com/*',
  '*://*.adnxs.com/*',
  '*://*.pubmatic.com/*',
  '*://*.taboola.com/*',
  '*://*.outbrain.com/*',
  '*://*.criteo.com/*',
  '*://*.amazon-adsystem.com/*',
  '*://*.facebook.net/*',
  '*://*.hotjar.com/*',
  '*://*.mixpanel.com/*',
  '*://*.segment.io/*',
  '*://*.sentry.io/*',
];

/** @type {BrowserWindow | null} */
let mainWindow = null;
/** @type {Map<string, { view: WebContentsView, isPrivate: boolean, blocked: number, shieldsEnabled: boolean, url: string }>} */
const tabViews = new Map();
let activeTabId = null;
let overlayOpen = false;
let currentViewVisible = false;
const wiredSessions = new WeakSet();

function safeHttpUrl(raw) {
  try {
    const u = new URL(raw);
    if (u.protocol === 'http:' || u.protocol === 'https:') {
      return u.toString();
    }
    return null;
  } catch {
    return null;
  }
}

function sendToRenderer(channel, payload) {
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.webContents.send(channel, payload);
  }
}

function wireSessionShields(targetSession, isPrivate) {
  if (wiredSessions.has(targetSession)) return;
  wiredSessions.add(targetSession);

  // Strip invasive headers and block known tracker/ad endpoints
  targetSession.webRequest.onBeforeRequest({ urls: TRACKER_PATTERNS }, (details, callback) => {
    // Match the request back to its owning tab by webContentsId
    let ownerId = null;
    let ownerEntry = null;
    for (const [id, entry] of tabViews.entries()) {
      if (!entry.view.webContents.isDestroyed() && entry.view.webContents.id === details.webContentsId) {
        ownerId = id;
        ownerEntry = entry;
        break;
      }
    }

    if (!ownerEntry || ownerEntry.shieldsEnabled) {
      if (ownerEntry && ownerId) {
        ownerEntry.blocked += 1;
        sendToRenderer('rustnet:blocked-count', { tabId: ownerId, count: ownerEntry.blocked });
      }
      callback({ cancel: true });
      return;
    }

    callback({ cancel: false });
  });

  // Real download progress bridged back to RustNet Downloads view
  targetSession.on('will-download', (_event, item) => {
    const id = `dl-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    const filename = item.getFilename();
    const url = item.getURL();
    let domain = 'download';
    try {
      domain = new URL(url).hostname;
    } catch {
      // ignore
    }
    const totalMb = Number((item.getTotalBytes() / (1024 * 1024)).toFixed(1)) || 1;

    sendToRenderer('rustnet:download-update', {
      id,
      filename,
      url,
      domain,
      totalMb,
      downloadedMb: 0,
      status: 'downloading',
    });

    item.on('updated', () => {
      const receivedMb = Number((item.getReceivedBytes() / (1024 * 1024)).toFixed(1));
      sendToRenderer('rustnet:download-update', {
        id,
        filename,
        url,
        domain,
        totalMb: Number((item.getTotalBytes() / (1024 * 1024)).toFixed(1)) || totalMb,
        downloadedMb: receivedMb,
        status: item.isPaused() ? 'paused' : 'downloading',
      });
    });

    item.once('done', (_ev, state) => {
      sendToRenderer('rustnet:download-update', {
        id,
        filename,
        url,
        domain,
        totalMb,
        downloadedMb: totalMb,
        status: state === 'completed' ? 'completed' : 'cancelled',
      });
    });
  });

  if (isPrivate) {
    // Do not persist cookies or site data for private sessions
    targetSession.setPermissionRequestHandler((_wc, _perm, cb) => cb(false));
  }
}

function layoutActiveView() {
  if (!mainWindow || mainWindow.isDestroyed()) return;
  const [winWidth, winHeight] = mainWindow.getContentSize();
  const bounds = {
    x: 0,
    y: CHROME_HEIGHT,
    width: Math.max(0, winWidth),
    height: Math.max(0, winHeight - CHROME_HEIGHT),
  };

  for (const [id, entry] of tabViews.entries()) {
    const shouldShow = id === activeTabId && currentViewVisible && !overlayOpen;
    if (shouldShow) {
      entry.view.setBounds(bounds);
      entry.view.setVisible(true);
    } else {
      entry.view.setVisible(false);
    }
  }
}

function getOrCreateTabView(tabId, isPrivate) {
  const existing = tabViews.get(tabId);
  if (existing && !existing.view.webContents.isDestroyed()) {
    return existing;
  }

  const targetSession = isPrivate
    ? session.fromPartition(`rustnet-private-${tabId}`)
    : session.fromPartition('persist:rustnet-main');

  wireSessionShields(targetSession, isPrivate);

  const view = new WebContentsView({
    webPreferences: {
      session: targetSession,
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      safeDialogs: true,
    },
  });

  // Use a standard modern Chrome User-Agent so sites like YouTube/Google render normally
  const cleanUA = view.webContents.getUserAgent().replace(/\sElectron\/[^\s]+/i, '');
  view.webContents.setUserAgent(cleanUA);

  const entry = {
    view,
    isPrivate,
    blocked: 0,
    shieldsEnabled: true,
    url: '',
  };

  tabViews.set(tabId, entry);
  mainWindow.contentView.addChildView(view);
  view.setVisible(false);

  const wc = view.webContents;

  const emitNavState = () => {
    if (wc.isDestroyed()) return;
    entry.url = wc.getURL();
    sendToRenderer('rustnet:tab-updated', {
      tabId,
      url: entry.url,
      title: wc.getTitle() || entry.url,
      canGoBack: wc.navigationHistory ? wc.navigationHistory.canGoBack() : wc.canGoBack(),
      canGoForward: wc.navigationHistory ? wc.navigationHistory.canGoForward() : wc.canGoForward(),
      loading: wc.isLoading(),
      blocked: entry.blocked,
    });
  };

  wc.on('did-start-loading', () => {
    sendToRenderer('rustnet:tab-updated', { tabId, loading: true });
  });
  wc.on('did-stop-loading', emitNavState);
  wc.on('did-navigate', (_event, url) => {
    entry.url = url;
    entry.blocked = 0;
    emitNavState();
  });
  wc.on('did-navigate-in-page', emitNavState);
  wc.on('page-title-updated', (_event, title) => {
    sendToRenderer('rustnet:tab-updated', { tabId, title });
  });

  // Redirect target="_blank" links into a new RustNet tab instead of spawning raw windows
  wc.setWindowOpenHandler(({ url }) => {
    const safe = safeHttpUrl(url);
    if (safe) {
      sendToRenderer('rustnet:open-url-in-new-tab', { url: safe, isPrivate });
    }
    return { action: 'deny' };
  });

  return entry;
}

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1360,
    height: 860,
    minWidth: 920,
    minHeight: 620,
    title: 'RustNet Browser',
    backgroundColor: '#0B0E17',
    autoHideMenuBar: true,
    icon: path.join(__dirname, '..', 'public', 'pwa-512x512.png'),
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  });

  const devUrl = process.env.RUSTNET_DEV_URL;
  if (devUrl) {
    mainWindow.loadURL(devUrl);
  } else {
    mainWindow.loadFile(path.join(__dirname, '..', 'dist', 'index.html'));
  }

  mainWindow.on('resize', layoutActiveView);
  mainWindow.on('closed', () => {
    tabViews.clear();
    mainWindow = null;
  });
}

// IPC Handlers
ipcMain.on('rustnet:open-url', (_event, { tabId, url, isPrivate }) => {
  const safe = safeHttpUrl(url);
  if (!safe || !mainWindow) return;
  activeTabId = tabId;
  currentViewVisible = true;
  const entry = getOrCreateTabView(tabId, Boolean(isPrivate));
  entry.url = safe;
  entry.view.webContents.loadURL(safe);
  layoutActiveView();
});

ipcMain.on('rustnet:sync-tab', (_event, { tabId, visible }) => {
  activeTabId = tabId;
  currentViewVisible = Boolean(visible) && tabViews.has(tabId);
  layoutActiveView();
});

ipcMain.on('rustnet:set-overlay', (_event, open) => {
  overlayOpen = Boolean(open);
  layoutActiveView();
});

ipcMain.on('rustnet:close-tab', (_event, { tabId }) => {
  const entry = tabViews.get(tabId);
  if (!entry) return;
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.contentView.removeChildView(entry.view);
  }
  if (entry.isPrivate) {
    entry.view.webContents.session.clearStorageData().catch(() => {});
    entry.view.webContents.session.clearCache().catch(() => {});
  }
  if (!entry.view.webContents.isDestroyed()) {
    entry.view.webContents.close();
  }
  tabViews.delete(tabId);
  if (activeTabId === tabId) {
    activeTabId = null;
    currentViewVisible = false;
  }
  layoutActiveView();
});

ipcMain.on('rustnet:go-back', (_event, { tabId }) => {
  const entry = tabViews.get(tabId);
  if (!entry || entry.view.webContents.isDestroyed()) return;
  const wc = entry.view.webContents;
  if (wc.navigationHistory ? wc.navigationHistory.canGoBack() : wc.canGoBack()) {
    wc.navigationHistory ? wc.navigationHistory.goBack() : wc.goBack();
  } else {
    currentViewVisible = false;
    layoutActiveView();
    sendToRenderer('rustnet:exit-web-view', { tabId });
  }
});

ipcMain.on('rustnet:go-forward', (_event, { tabId }) => {
  const entry = tabViews.get(tabId);
  if (!entry || entry.view.webContents.isDestroyed()) return;
  const wc = entry.view.webContents;
  if (wc.navigationHistory ? wc.navigationHistory.canGoForward() : wc.canGoForward()) {
    wc.navigationHistory ? wc.navigationHistory.goForward() : wc.goForward();
  }
});

ipcMain.on('rustnet:reload', (_event, { tabId }) => {
  const entry = tabViews.get(tabId);
  if (!entry || entry.view.webContents.isDestroyed()) return;
  entry.view.webContents.reload();
});

ipcMain.on('rustnet:set-shields', (_event, { tabId, enabled }) => {
  const entry = tabViews.get(tabId);
  if (entry) {
    entry.shieldsEnabled = Boolean(enabled);
  }
});

app.whenReady().then(() => {
  createWindow();
  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});
