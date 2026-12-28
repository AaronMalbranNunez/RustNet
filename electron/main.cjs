const { app, BrowserWindow, WebContentsView, ipcMain, session } = require('electron');
const path = require('path');
const net = require('net');

const {
  GLOBAL_AD_CSS,
  YOUTUBE_AD_CSS,
  isYouTubeHost,
  isSameSite,
  shouldBlockRequest,
  shouldBlockPopup,
  loadCachedBlocklist,
  syncRemoteBlocklist,
} = require('./adblock-engine.cjs');
const { getAuditScript, getOverflowCheckScript } = require('./audit-engine.cjs');

const CHROME_HEIGHT = 84; // Matches BrowserChrome height (38px tab strip + 46px toolbar)

async function applyTabAdShield(entry) {
  const wc = entry?.view?.webContents;
  if (!wc || wc.isDestroyed()) return;

  const enabled = Boolean(entry.shieldsEnabled);
  wc.send('rustnet:shields-state', enabled);

  const currentUrl = wc.getURL() || entry.url || '';
  const isHttp = currentUrl.startsWith('http://') || currentUrl.startsWith('https://');

  if (!enabled) {
    if (entry.globalCssKey) {
      await wc.removeInsertedCSS(entry.globalCssKey).catch(() => {});
      entry.globalCssKey = null;
    }
    if (entry.ytCssKey) {
      await wc.removeInsertedCSS(entry.ytCssKey).catch(() => {});
      entry.ytCssKey = null;
    }
    return;
  }

  if (!isHttp) return;

  if (!entry.globalCssKey && !entry.insertingCss) {
    entry.insertingCss = true;
    try {
      entry.globalCssKey = await wc.insertCSS(GLOBAL_AD_CSS, { cssOrigin: 'user' }).catch(() => null);
      if (isYouTubeHost(currentUrl) && !entry.ytCssKey) {
        entry.ytCssKey = await wc.insertCSS(YOUTUBE_AD_CSS, { cssOrigin: 'user' }).catch(() => null);
      }
    } finally {
      entry.insertingCss = false;
    }
  } else if (isYouTubeHost(currentUrl) && !entry.ytCssKey && !entry.insertingCss) {
    entry.insertingCss = true;
    try {
      entry.ytCssKey = await wc.insertCSS(YOUTUBE_AD_CSS, { cssOrigin: 'user' }).catch(() => null);
    } finally {
      entry.insertingCss = false;
    }
  }
}

/** @type {BrowserWindow | null} */
let mainWindow = null;
/** @type {Map<string, { view: WebContentsView, isPrivate: boolean, blocked: number, shieldsEnabled: boolean, url: string, readerActive: boolean, globalCssKey: string | null, ytCssKey: string | null, insertingCss: boolean }>} */
const tabViews = new Map();
let activeTabId = null;
let overlayOpen = false;
let currentViewVisible = false;
/** @type {number | null} */
let viewportWidth = null;
const wiredSessions = new WeakSet();
let activeProxyConfig = { enabled: false, protocol: 'socks5', host: '127.0.0.1', port: 1080 };

function sanitizeProxyHost(raw) {
  return String(raw || '')
    .trim()
    .replace(/^(socks5h?|https?):\/\//i, '')
    .split('/')[0]
    .replace(/[^a-zA-Z0-9.:[\]-]/g, '');
}

function buildProxyRule(cfg) {
  if (!cfg || !cfg.enabled) return null;
  const proto = ['socks5', 'http', 'https'].includes(cfg.protocol) ? cfg.protocol : 'socks5';
  const host = sanitizeProxyHost(cfg.host);
  const port = Number(cfg.port);
  if (!host || !Number.isInteger(port) || port < 1 || port > 65535) return null;
  return `${proto}://${host}:${port}`;
}

async function applyProxyToSession(targetSession, cfg) {
  const rule = buildProxyRule(cfg);
  if (rule) {
    await targetSession.setProxy({
      mode: 'fixed_servers',
      proxyRules: rule,
      proxyBypassRules: '<local>',
    });
  } else {
    await targetSession.setProxy({ mode: 'direct' });
  }
  await targetSession.closeAllConnections().catch(() => {});
  return rule;
}

function pauseMediaInTab(tabId) {
  const entry = tabViews.get(tabId);
  if (!entry || entry.view.webContents.isDestroyed()) return;
  entry.view.webContents
    .executeJavaScript(
      `document.querySelectorAll('video, audio').forEach((m) => { try { m.pause(); } catch {} });`,
      true
    )
    .catch(() => {});
}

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

  // Block ads, trackers, analytics, and popunder networks across all sites
  targetSession.webRequest.onBeforeRequest((details, callback) => {
    if (!shouldBlockRequest(details)) {
      callback({ cancel: false });
      return;
    }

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

  // Capture real video/stream URLs across all frames & cross-origin iframes (e.g., JKAnime players)
  const videoUrlRe = /\.(mp4|webm|m4v|mov|ogv|mkv|m3u8|mpd)(\?|#|$)/i;
  targetSession.webRequest.onHeadersReceived((details, callback) => {
    try {
      const headers = details.responseHeaders || {};
      const ctKey = Object.keys(headers).find((k) => k.toLowerCase() === 'content-type');
      const clKey = Object.keys(headers).find((k) => k.toLowerCase() === 'content-length');
      const ct = ctKey ? String(headers[ctKey][0] || '').toLowerCase() : '';
      const cl = clKey ? Number(headers[clKey][0] || 0) || 0 : 0;

      const isVideoMime =
        ct.startsWith('video/') ||
        ct.includes('mpegurl') ||
        ct.includes('dash+xml');
      const isVideoUrl = videoUrlRe.test(details.url || '');

      if ((isVideoMime || isVideoUrl) && !details.url.includes('.ts?') && !details.url.endsWith('.ts')) {
        for (const entry of tabViews.values()) {
          if (!entry.view.webContents.isDestroyed() && entry.view.webContents.id === details.webContentsId) {
            if (!entry.detectedMedia) entry.detectedMedia = new Map();
            if (!entry.detectedMedia.has(details.url) && entry.detectedMedia.size < 40) {
              let filename = 'video.mp4';
              try {
                const seg = new URL(details.url).pathname.split('/').filter(Boolean).pop();
                if (seg) filename = decodeURIComponent(seg).slice(0, 80);
              } catch {}
              const extMatch = (details.url || '').match(/\.(mp4|webm|m4v|mov|ogv|mkv|m3u8|mpd)(\?|#|$)/i);
              const format = extMatch
                ? extMatch[1].toUpperCase()
                : ct.includes('webm')
                ? 'WEBM'
                : ct.includes('mpegurl')
                ? 'M3U8'
                : 'MP4';
              entry.detectedMedia.set(details.url, {
                kind: 'video',
                url: details.url,
                filename,
                format,
                source: 'iframe',
                sizeBytes: cl || undefined,
              });
            }
            break;
          }
        }
      }
    } catch {
      // ignore malformed headers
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
  const targetWidth = viewportWidth ? Math.min(viewportWidth, Math.max(320, winWidth)) : Math.max(0, winWidth);
  const offsetX = viewportWidth ? Math.max(0, Math.floor((winWidth - targetWidth) / 2)) : 0;
  const bounds = {
    x: offsetX,
    y: CHROME_HEIGHT,
    width: targetWidth,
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
  if (activeProxyConfig.enabled) {
    applyProxyToSession(targetSession, activeProxyConfig).catch(() => {});
  }

  const view = new WebContentsView({
    webPreferences: {
      session: targetSession,
      preload: path.join(__dirname, 'content-shield.cjs'),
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
    readerActive: false,
    globalCssKey: null,
    ytCssKey: null,
    insertingCss: false,
    detectedMedia: new Map(),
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
      readerActive: entry.readerActive,
    });
  };

  wc.on('did-start-loading', () => {
    sendToRenderer('rustnet:tab-updated', { tabId, loading: true });
  });
  wc.on('did-commit-navigation', (_event, url, isInPlace, isMainFrame) => {
    if (isMainFrame && !isInPlace) {
      entry.url = url;
      entry.globalCssKey = null;
      entry.ytCssKey = null;
      entry.insertingCss = false;
      applyTabAdShield(entry);
    }
  });
  wc.on('did-stop-loading', () => {
    emitNavState();
    applyTabAdShield(entry);
  });
  wc.on('dom-ready', () => {
    applyTabAdShield(entry);
  });
  wc.on('did-navigate', (_event, url) => {
    entry.url = url;
    entry.blocked = 0;
    entry.readerActive = false;
    if (entry.detectedMedia) entry.detectedMedia.clear();
    emitNavState();
  });
  wc.on('did-navigate-in-page', () => {
    emitNavState();
    applyTabAdShield(entry);
  });
  wc.on('page-title-updated', (_event, title) => {
    sendToRenderer('rustnet:tab-updated', { tabId, title });
  });

  // Block ad/popunder popups (including rotating cross-origin popunder storms on streaming sites)
  wc.setWindowOpenHandler(({ url }) => {
    const safe = safeHttpUrl(url);
    if (!safe) {
      return { action: 'deny' };
    }
    const sourceUrl = wc.getURL() || entry.url || '';
    const now = Date.now();
    let crossOrigin = false;
    try {
      crossOrigin = Boolean(sourceUrl) && !isSameSite(new URL(safe).hostname, new URL(sourceUrl).hostname);
    } catch {
      crossOrigin = false;
    }
    const isPopupBurst = crossOrigin && entry.lastPopupAt && now - entry.lastPopupAt < 1800;
    if (entry.shieldsEnabled && (shouldBlockPopup(safe, sourceUrl) || isPopupBurst)) {
      entry.lastPopupAt = now;
      entry.blocked += 1;
      sendToRenderer('rustnet:blocked-count', { tabId, count: entry.blocked });
      return { action: 'deny' };
    }
    entry.lastPopupAt = now;
    sendToRenderer('rustnet:open-url-in-new-tab', { url: safe, isPrivate });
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
    frame: false,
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
  mainWindow.on('maximize', layoutActiveView);
  mainWindow.on('unmaximize', layoutActiveView);
  mainWindow.on('restore', layoutActiveView);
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

ipcMain.on('rustnet:sync-tab', (_event, { tabId, visible, pauseMedia }) => {
  if (pauseMedia && tabViews.has(tabId)) {
    pauseMediaInTab(tabId);
  }
  activeTabId = tabId;
  currentViewVisible = Boolean(visible) && tabViews.has(tabId);
  layoutActiveView();
});

ipcMain.handle('rustnet:set-proxy', async (_event, cfg) => {
  const nextCfg = {
    enabled: Boolean(cfg?.enabled),
    protocol: ['socks5', 'http', 'https'].includes(cfg?.protocol) ? cfg.protocol : 'socks5',
    host: sanitizeProxyHost(cfg?.host || '127.0.0.1'),
    port: Number(cfg?.port) || 1080,
  };
  const rule = buildProxyRule(nextCfg);
  if (nextCfg.enabled && !rule) {
    return { ok: false, active: false, error: 'Invalid proxy host or port' };
  }
  activeProxyConfig = nextCfg;
  const sessions = new Set([session.fromPartition('persist:rustnet-main')]);
  for (const entry of tabViews.values()) {
    if (!entry.view.webContents.isDestroyed()) {
      sessions.add(entry.view.webContents.session);
    }
  }
  try {
    for (const s of sessions) {
      await applyProxyToSession(s, nextCfg);
    }
    return { ok: true, active: Boolean(rule), rule: rule || undefined };
  } catch (err) {
    return { ok: false, active: false, error: String(err?.message || err) };
  }
});

ipcMain.handle('rustnet:test-proxy', async (_event, cfg) => {
  const host = sanitizeProxyHost(cfg?.host || '');
  const port = Number(cfg?.port);
  if (!host || !Number.isInteger(port) || port < 1 || port > 65535) {
    return { ok: false, error: 'Invalid host or port' };
  }
  return await new Promise((resolve) => {
    const start = Date.now();
    const socket = new net.Socket();
    let settled = false;
    const finish = (res) => {
      if (settled) return;
      settled = true;
      socket.destroy();
      resolve(res);
    };
    socket.setTimeout(3000);
    socket.once('connect', () => finish({ ok: true, latencyMs: Date.now() - start }));
    socket.once('timeout', () => finish({ ok: false, error: 'Connection timed out' }));
    socket.once('error', (err) => finish({ ok: false, error: String(err?.code || err?.message || 'Unreachable') }));
    socket.connect(port, host);
  });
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
    applyTabAdShield(entry);
  }
});

// Site Audit & Responsive Viewport Simulator IPC handlers
ipcMain.handle('rustnet:run-audit', async (_event, { tabId }) => {
  const entry = tabViews.get(tabId);
  if (!entry || entry.view.webContents.isDestroyed()) {
    return { ok: false, error: 'Tab view unavailable' };
  }
  try {
    const report = await entry.view.webContents.executeJavaScript(getAuditScript(), true);
    if (report && entry.detectedMedia && entry.detectedMedia.size > 0) {
      if (!report.media) report.media = { videos: [], images: [] };
      const existing = new Set((report.media.videos || []).map((v) => v.url));
      for (const item of entry.detectedMedia.values()) {
        if (!existing.has(item.url)) {
          report.media.videos.unshift(item);
          existing.add(item.url);
        }
      }
    }
    return { ok: true, report };
  } catch (err) {
    return { ok: false, error: String(err?.message || err) };
  }
});

ipcMain.handle('rustnet:download-media', async (_event, { tabId, url }) => {
  const safe = safeHttpUrl(url);
  if (!safe) return { ok: false, error: 'Invalid media URL' };
  try {
    const entry = tabViews.get(tabId);
    if (entry && !entry.view.webContents.isDestroyed()) {
      entry.view.webContents.downloadURL(safe);
    } else if (mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.webContents.downloadURL(safe);
    } else {
      return { ok: false, error: 'No window available' };
    }
    return { ok: true };
  } catch (err) {
    return { ok: false, error: String(err?.message || err) };
  }
});

ipcMain.handle('rustnet:set-viewport', async (_event, { tabId, width }) => {
  const allowed = [375, 768, 1280];
  viewportWidth = allowed.includes(Number(width)) ? Number(width) : null;
  layoutActiveView();

  const entry = tabViews.get(tabId);
  if (!entry || entry.view.webContents.isDestroyed()) {
    return { ok: true, width: viewportWidth ?? 'auto', innerWidth: 0, scrollWidth: 0, overflow: [] };
  }

  // Wait briefly for Chromium layout reflow after setBounds
  await new Promise((resolve) => setTimeout(resolve, 140));
  try {
    const ov = await entry.view.webContents.executeJavaScript(getOverflowCheckScript(), true);
    return { ok: true, width: viewportWidth ?? 'auto', ...ov };
  } catch {
    return { ok: false, width: viewportWidth ?? 'auto', innerWidth: 0, scrollWidth: 0, overflow: [] };
  }
});

// Window control IPC handlers (frameless custom chrome)
ipcMain.on('rustnet:window-minimize', () => {
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.minimize();
  }
});

ipcMain.on('rustnet:window-maximize', () => {
  if (!mainWindow || mainWindow.isDestroyed()) return;
  if (mainWindow.isMaximized()) {
    mainWindow.unmaximize();
  } else {
    mainWindow.maximize();
  }
});

ipcMain.on('rustnet:window-close', () => {
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.close();
  }
});

// Real in-page Reader Mode injected safely via DOM text nodes (no raw innerHTML)
ipcMain.handle('rustnet:toggle-reader', async (_event, { tabId, isDark, labels }) => {
  const entry = tabViews.get(tabId);
  if (!entry || entry.view.webContents.isDestroyed()) {
    return { ok: false, active: false, reason: labels?.noContentLabel || 'No readable article detected' };
  }

  const safeConfig = JSON.stringify({
    isDark: Boolean(isDark),
    exitLabel: String(labels?.exitLabel || 'Exit Reader Mode'),
    minReadLabel: String(labels?.minReadLabel || 'min read'),
    noContentLabel: String(labels?.noContentLabel || 'No readable article detected on this page'),
  });

  const script = `(() => {
    const cfg = ${safeConfig};
    const OVERLAY_ID = 'rustnet-reader-overlay';
    const existing = document.getElementById(OVERLAY_ID);
    const cleanup = () => {
      const el = document.getElementById(OVERLAY_ID);
      if (el) el.remove();
      if (window.__rustnetPrevOverflow !== undefined) {
        document.documentElement.style.overflow = window.__rustnetPrevOverflow;
        delete window.__rustnetPrevOverflow;
      }
      if (window.__rustnetReaderEsc) {
        window.removeEventListener('keydown', window.__rustnetReaderEsc);
        delete window.__rustnetReaderEsc;
      }
      document.title = document.title;
    };

    if (existing) {
      cleanup();
      return { ok: true, active: false };
    }

    const skipSelector = 'nav, header, footer, aside, script, style, noscript, svg, form, button, [role="navigation"], [role="banner"], [role="contentinfo"], .sidebar, .comments, .ad, .ads, .advertisement';
    const rootCandidates = [
      document.querySelector('article'),
      document.querySelector('[role="main"]'),
      document.querySelector('main'),
      document.querySelector('.post-content'),
      document.querySelector('.article-body'),
      document.querySelector('.entry-content'),
      document.querySelector('#content'),
      document.body,
    ].filter(Boolean);

    const root = rootCandidates.find((el) => (el.innerText || '').trim().length > 240) || document.body;
    const h1El = root.querySelector('h1') || document.querySelector('h1');
    const headingText = (h1El && h1El.innerText ? h1El.innerText.trim() : '') || document.title || location.hostname;

    const blocks = [];
    const seen = new Set();
    let wordCount = headingText.split(/\\s+/).filter(Boolean).length;

    const nodes = root.querySelectorAll('h2, h3, h4, p, li, blockquote, pre');
    for (const node of nodes) {
      if (node.closest(skipSelector)) continue;
      if (node.offsetParent === null && getComputedStyle(node).position !== 'fixed') continue;
      const tag = node.tagName.toLowerCase();
      const text = (node.innerText || '').trim();
      if (!text) continue;
      if (tag === 'p' && text.length < 30) continue;
      if (tag === 'li' && text.length < 20) continue;
      if ((tag === 'h2' || tag === 'h3' || tag === 'h4') && text === headingText) continue;
      if (seen.has(text)) continue;
      seen.add(text);
      blocks.push({ tag, text });
      wordCount += text.split(/\\s+/).filter(Boolean).length;
      if (blocks.length >= 250) break;
    }

    if (blocks.length < 2 || wordCount < 35) {
      return { ok: false, active: false, reason: cfg.noContentLabel };
    }

    const minutes = Math.max(1, Math.round(wordCount / 200));
    const palette = cfg.isDark
      ? { bg: '#0F131D', surface: '#151B2B', text: '#E8ECF4', muted: '#9AA5B8', border: 'rgba(255,255,255,0.12)', accent: '#60A5FA', btnBg: '#3B82F6', btnText: '#FFFFFF' }
      : { bg: '#FAF7F2', surface: '#F3EFE6', text: '#1E2430', muted: '#5A6475', border: 'rgba(0,0,0,0.12)', accent: '#1D4ED8', btnBg: '#1D4ED8', btnText: '#FFFFFF' };

    window.__rustnetPrevOverflow = document.documentElement.style.overflow;
    document.documentElement.style.overflow = 'hidden';

    const overlay = document.createElement('div');
    overlay.id = OVERLAY_ID;
    Object.assign(overlay.style, {
      position: 'fixed',
      inset: '0',
      zIndex: '2147483647',
      backgroundColor: palette.bg,
      color: palette.text,
      overflowY: 'auto',
      fontFamily: 'Georgia, "Times New Roman", serif',
      WebkitFontSmoothing: 'antialiased',
    });

    const bar = document.createElement('div');
    Object.assign(bar.style, {
      position: 'sticky',
      top: '0',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: '12px',
      padding: '12px 24px',
      backgroundColor: palette.surface,
      borderBottom: '1px solid ' + palette.border,
      fontFamily: 'system-ui, -apple-system, sans-serif',
      zIndex: '2',
    });

    const meta = document.createElement('div');
    Object.assign(meta.style, {
      fontSize: '13px',
      color: palette.muted,
      fontWeight: '500',
    });
    meta.textContent = location.hostname.replace(/^www\\./, '') + ' · ' + minutes + ' ' + cfg.minReadLabel;

    const actions = document.createElement('div');
    Object.assign(actions.style, { display: 'flex', alignItems: 'center', gap: '8px' });

    let fontSize = 19;
    const articleWrap = document.createElement('article');
    Object.assign(articleWrap.style, {
      maxWidth: '720px',
      margin: '0 auto',
      padding: '48px 24px 96px',
      fontSize: fontSize + 'px',
      lineHeight: '1.78',
    });

    const makeBtn = (label, primary) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.textContent = label;
      Object.assign(b.style, {
        height: '32px',
        padding: primary ? '0 14px' : '0 10px',
        borderRadius: '8px',
        border: primary ? 'none' : '1px solid ' + palette.border,
        backgroundColor: primary ? palette.btnBg : 'transparent',
        color: primary ? palette.btnText : palette.text,
        fontSize: '12px',
        fontWeight: '600',
        cursor: 'pointer',
      });
      return b;
    };

    const btnDec = makeBtn('A-', false);
    btnDec.onclick = () => {
      fontSize = Math.max(15, fontSize - 2);
      articleWrap.style.fontSize = fontSize + 'px';
    };
    const btnInc = makeBtn('A+', false);
    btnInc.onclick = () => {
      fontSize = Math.min(28, fontSize + 2);
      articleWrap.style.fontSize = fontSize + 'px';
    };
    const btnExit = makeBtn(cfg.exitLabel, true);
    btnExit.onclick = () => cleanup();

    actions.appendChild(btnDec);
    actions.appendChild(btnInc);
    actions.appendChild(btnExit);
    bar.appendChild(meta);
    bar.appendChild(actions);

    const h1 = document.createElement('h1');
    h1.textContent = headingText;
    Object.assign(h1.style, {
      fontFamily: 'system-ui, -apple-system, sans-serif',
      fontSize: 'clamp(28px, 4vw, 38px)',
      lineHeight: '1.2',
      fontWeight: '700',
      letterSpacing: '-0.02em',
      margin: '0 0 28px',
      color: palette.text,
    });
    articleWrap.appendChild(h1);

    for (const block of blocks) {
      const el = document.createElement(block.tag === 'li' ? 'p' : block.tag);
      el.textContent = block.tag === 'li' ? '• ' + block.text : block.text;
      if (block.tag === 'h2' || block.tag === 'h3' || block.tag === 'h4') {
        Object.assign(el.style, {
          fontFamily: 'system-ui, -apple-system, sans-serif',
          fontWeight: '700',
          lineHeight: '1.35',
          margin: '32px 0 12px',
          fontSize: block.tag === 'h2' ? '1.3em' : '1.12em',
        });
      } else if (block.tag === 'blockquote') {
        Object.assign(el.style, {
          borderLeft: '3px solid ' + palette.accent,
          paddingLeft: '18px',
          margin: '20px 0',
          color: palette.muted,
          fontStyle: 'italic',
        });
      } else if (block.tag === 'pre') {
        Object.assign(el.style, {
          backgroundColor: palette.surface,
          border: '1px solid ' + palette.border,
          borderRadius: '10px',
          padding: '16px',
          overflowX: 'auto',
          fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace',
          fontSize: '0.82em',
          lineHeight: '1.5',
          margin: '20px 0',
        });
      } else {
        Object.assign(el.style, {
          margin: '0 0 18px',
        });
      }
      articleWrap.appendChild(el);
    }

    overlay.appendChild(bar);
    overlay.appendChild(articleWrap);
    document.body.appendChild(overlay);

    window.__rustnetReaderEsc = (ev) => {
      if (ev.key === 'Escape') cleanup();
    };
    window.addEventListener('keydown', window.__rustnetReaderEsc);

    return { ok: true, active: true };
  })();`;

  try {
    const result = await entry.view.webContents.executeJavaScript(script, true);
    if (result && result.ok) {
      entry.readerActive = Boolean(result.active);
      sendToRenderer('rustnet:tab-updated', { tabId, readerActive: entry.readerActive });
      return result;
    }
    return result || { ok: false, active: false, reason: labels?.noContentLabel };
  } catch {
    return { ok: false, active: false, reason: labels?.noContentLabel };
  }
});

app.whenReady().then(() => {
  const cachePath = path.join(app.getPath('userData'), 'rustnet-blocklist.json');
  loadCachedBlocklist(cachePath);
  syncRemoteBlocklist(cachePath).catch(() => {});

  createWindow();
  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});
