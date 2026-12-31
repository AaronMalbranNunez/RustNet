const { app, BrowserWindow, WebContentsView, ipcMain, session, shell, Menu, clipboard, dialog, components } = require('electron');
const path = require('path');
const fs = require('fs');
const net = require('net');
const http = require('http');
const https = require('https');
const { spawn, execFileSync } = require('child_process');

app.commandLine.appendSwitch('disable-blink-features', 'AutomationControlled');
if (process.platform === 'linux') {
  app.commandLine.appendSwitch('enable-features', 'VaapiVideoDecoder,VaapiVideoEncoder,CanvasOopRasterization');
}
app.commandLine.appendSwitch('autoplay-policy', 'no-user-gesture-required');

const DRM_STREAMING_HOST_RE = /(^|\.)(primevideo\.com|primevideo\.tv|amazonvideo\.com|disneyplus\.com|netflix\.com|max\.com|hbomax\.com|starplus\.com|paramountplus\.com|hulu\.com|tv\.apple\.com)$/i;
const hasWidevineComponents = Boolean(components && typeof components.whenReady === 'function');
const notifiedDrmHosts = new Set();

function detectDrmBuildInfo() {
  const execSigPath = `${process.execPath}.sig`;
  let vmpSigPresent = false;
  try {
    vmpSigPresent = fs.existsSync(execSigPath);
  } catch {}
  let buildInfo = null;
  try {
    const infoPath = path.join(process.resourcesPath || '', 'drm-build-info.json');
    if (infoPath && fs.existsSync(infoPath)) {
      buildInfo = JSON.parse(fs.readFileSync(infoPath, 'utf8'));
    }
  } catch {}
  const sigFiles = Array.isArray(buildInfo?.sigFiles) ? buildInfo.sigFiles : [];
  if (!vmpSigPresent && sigFiles.length > 0) {
    vmpSigPresent = true;
  }
  return {
    isEcs: Boolean(buildInfo?.isEcs || hasWidevineComponents),
    ecsTag: String(buildInfo?.ecsTag || ''),
    vmpSignedByBuild: Boolean(buildInfo?.vmpSigned),
    vmpSigPresent,
    vmpError: String(buildInfo?.vmpError || ''),
    sigFiles,
  };
}

const initialDrmBuild = detectDrmBuildInfo();
const drmStatus = {
  hasWidevine: hasWidevineComponents,
  ready: false,
  statusText: hasWidevineComponents ? 'Cargando componentes Widevine...' : 'No incluido en este ejecutable (requiere build castLabs ECS + firma EVS)',
  electronVersion: process.versions.electron || '',
  error: initialDrmBuild.vmpError || '',
  isEcs: initialDrmBuild.isEcs,
  ecsTag: initialDrmBuild.ecsTag,
  vmpSignedByBuild: initialDrmBuild.vmpSignedByBuild,
  vmpSigPresent: initialDrmBuild.vmpSigPresent,
  sigFiles: initialDrmBuild.sigFiles,
};

function isDrmStreamingUrl(rawUrl) {
  try {
    return DRM_STREAMING_HOST_RE.test(new URL(String(rawUrl || '')).hostname);
  } catch {
    return false;
  }
}
try {
  const baseUa = String(app.userAgentFallback || '');
  if (baseUa) {
    app.userAgentFallback = baseUa
      .replace(/\sElectron\/[^\s]+/gi, '')
      .replace(/\srustnet-browser\/[^\s]+/gi, '')
      .replace(/\s{2,}/g, ' ')
      .trim();
  }
} catch {}

let currentUiLang = 'es';

const activeYtDlpProcs = new Map();
const activeTurboDownloads = new Map();
let ytDlpInstallPromise = null;
let ffmpegInstallPromise = null;

function isSafeYouTubeUrl(raw) {
  try {
    const u = new URL(String(raw || ''));
    if (u.protocol !== 'https:' && u.protocol !== 'http:') return null;
    const h = u.hostname.toLowerCase();
    if (
      h === 'youtube.com' ||
      h === 'www.youtube.com' ||
      h === 'm.youtube.com' ||
      h === 'music.youtube.com' ||
      h === 'youtu.be'
    ) {
      return u.toString();
    }
    return null;
  } catch {
    return null;
  }
}

function getYtDlpCandidates() {
  const candidates = ['yt-dlp'];
  if (process.platform === 'win32') {
    const localAppData = process.env.LOCALAPPDATA || '';
    const userProfile = process.env.USERPROFILE || '';
    if (localAppData) {
      candidates.push(path.join(localAppData, 'Microsoft', 'WinGet', 'Links', 'yt-dlp.exe'));
      const wingetPkgs = path.join(localAppData, 'Microsoft', 'WinGet', 'Packages');
      if (fs.existsSync(wingetPkgs)) {
        try {
          for (const dir of fs.readdirSync(wingetPkgs)) {
            if (dir.toLowerCase().includes('yt-dlp')) {
              const p = path.join(wingetPkgs, dir, 'yt-dlp.exe');
              if (fs.existsSync(p)) candidates.push(p);
            }
          }
        } catch {}
      }
    }
    if (userProfile) {
      candidates.push(path.join(userProfile, 'scoop', 'shims', 'yt-dlp.exe'));
    }
    candidates.push('C:\\ProgramData\\chocolatey\\bin\\yt-dlp.exe');
  } else {
    candidates.push('/opt/homebrew/bin/yt-dlp', '/usr/local/bin/yt-dlp', '/usr/bin/yt-dlp');
  }
  return [...new Set(candidates)];
}

function getYtDlpBinaryName() {
  if (process.platform === 'win32') return 'yt-dlp.exe';
  if (process.platform === 'darwin') return 'yt-dlp_macos';
  return 'yt-dlp';
}

function getLocalYtDlpPath() {
  try {
    return path.join(app.getPath('userData'), 'bin', getYtDlpBinaryName());
  } catch {
    return '';
  }
}

function getYtDlpDownloadUrl() {
  if (process.platform === 'win32') {
    return 'https://github.com/yt-dlp/yt-dlp/releases/latest/download/yt-dlp.exe';
  }
  if (process.platform === 'darwin') {
    return 'https://github.com/yt-dlp/yt-dlp/releases/latest/download/yt-dlp_macos';
  }
  return 'https://github.com/yt-dlp/yt-dlp/releases/latest/download/yt-dlp_linux';
}

function resolveYtDlpBinary() {
  const local = getLocalYtDlpPath();
  if (local && fs.existsSync(local)) return local;
  const candidates = getYtDlpCandidates();
  for (const c of candidates) {
    if (c === 'yt-dlp') continue;
    if (fs.existsSync(c)) return c;
  }
  return 'yt-dlp';
}

function getFfmpegBinaryName() {
  return process.platform === 'win32' ? 'ffmpeg.exe' : 'ffmpeg';
}

function getLocalFfmpegPath() {
  try {
    return path.join(app.getPath('userData'), 'bin', getFfmpegBinaryName());
  } catch {
    return '';
  }
}

function resolveFfmpegBinary() {
  const local = getLocalFfmpegPath();
  if (local && fs.existsSync(local)) return local;

  const candidates = [];
  if (process.platform === 'win32') {
    const localAppData = process.env.LOCALAPPDATA || '';
    const userProfile = process.env.USERPROFILE || '';
    if (localAppData) {
      candidates.push(path.join(localAppData, 'Microsoft', 'WinGet', 'Links', 'ffmpeg.exe'));
    }
    if (userProfile) {
      candidates.push(path.join(userProfile, 'scoop', 'shims', 'ffmpeg.exe'));
    }
    candidates.push('C:\\ProgramData\\chocolatey\\bin\\ffmpeg.exe');
    candidates.push('C:\\ffmpeg\\bin\\ffmpeg.exe');
  } else {
    candidates.push('/opt/homebrew/bin/ffmpeg', '/usr/local/bin/ffmpeg', '/usr/bin/ffmpeg');
  }

  for (const c of candidates) {
    if (c && fs.existsSync(c)) return c;
  }

  try {
    const cmd = process.platform === 'win32' ? 'where' : 'which';
    const out = execFileSync(cmd, ['ffmpeg'], { encoding: 'utf8', windowsHide: true, timeout: 3000 });
    const first = String(out || '').split(/\r?\n/).map((l) => l.trim()).find(Boolean);
    if (first && fs.existsSync(first)) return first;
  } catch {
    // not in PATH
  }
  return '';
}

function ensureFfmpegBinary() {
  const existing = resolveFfmpegBinary();
  if (existing) return Promise.resolve(existing);
  if (process.platform !== 'win32') return Promise.resolve('');
  const local = getLocalFfmpegPath();
  if (!local) return Promise.resolve('');
  if (ffmpegInstallPromise) return ffmpegInstallPromise;

  const binDir = path.dirname(local);
  const zipPath = path.join(binDir, 'ffmpeg-release.zip');
  const dlUrl = 'https://github.com/yt-dlp/FFmpeg-Builds/releases/latest/download/ffmpeg-master-latest-win64-gpl.zip';
  const setupId = 'rustnet-ffmpeg-setup';
  const setupName = 'Conversor MP4 HD (solo primera vez)';

  ffmpegInstallPromise = (async () => {
    fs.mkdirSync(binDir, { recursive: true });
    sendToRenderer('rustnet:download-update', {
      id: setupId,
      filename: setupName,
      url: dlUrl,
      domain: 'github.com',
      totalMb: 90,
      downloadedMb: 0,
      status: 'downloading',
    });

    try {
      await downloadHttpsToFile(dlUrl, zipPath, (received, total) => {
        sendToRenderer('rustnet:download-update', {
          id: setupId,
          filename: setupName,
          url: dlUrl,
          domain: 'github.com',
          totalMb: total > 0 ? Number((total / (1024 * 1024)).toFixed(1)) : 90,
          downloadedMb: Number((received / (1024 * 1024)).toFixed(1)),
          status: 'downloading',
        });
      });

      const extractWithTar = () =>
        new Promise((res, rej) => {
          const p = spawn(
            'tar.exe',
            ['-xf', zipPath, '-C', binDir, '--strip-components=2', 'ffmpeg-master-latest-win64-gpl/bin/ffmpeg.exe'],
            { shell: false, windowsHide: true }
          );
          p.once('error', rej);
          p.once('close', (code) => (code === 0 && fs.existsSync(local) ? res(local) : rej(new Error('tar failed'))));
        });

      const extractWithPs = () =>
        new Promise((res, rej) => {
          const tmpExtract = path.join(binDir, 'ffmpeg-tmp-extract');
          fs.rmSync(tmpExtract, { recursive: true, force: true });
          const psCmd = `Expand-Archive -LiteralPath '${zipPath.replace(/'/g, "''")}' -DestinationPath '${tmpExtract.replace(/'/g, "''")}' -Force; $f = Get-ChildItem -Path '${tmpExtract.replace(/'/g, "''")}' -Filter 'ffmpeg.exe' -Recurse | Select-Object -First 1; if ($f) { Copy-Item -LiteralPath $f.FullName -Destination '${local.replace(/'/g, "''")}' -Force }`;
          const p = spawn('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', psCmd], {
            shell: false,
            windowsHide: true,
          });
          p.once('error', rej);
          p.once('close', (code) => {
            fs.rmSync(tmpExtract, { recursive: true, force: true });
            if (code === 0 && fs.existsSync(local)) res(local);
            else rej(new Error('powershell extract failed'));
          });
        });

      await extractWithTar().catch(() => extractWithPs());
      fs.unlink(zipPath, () => {});

      const sizeMb = Number((fs.statSync(local).size / (1024 * 1024)).toFixed(1));
      sendToRenderer('rustnet:download-update', {
        id: setupId,
        filename: setupName,
        url: dlUrl,
        domain: 'github.com',
        totalMb: sizeMb,
        downloadedMb: sizeMb,
        status: 'completed',
        savePath: local,
      });
      return local;
    } catch {
      fs.unlink(zipPath, () => {});
      sendToRenderer('rustnet:download-update', {
        id: setupId,
        filename: setupName,
        url: dlUrl,
        domain: 'github.com',
        totalMb: 0,
        downloadedMb: 0,
        status: 'cancelled',
      });
      return '';
    } finally {
      ffmpegInstallPromise = null;
    }
  })();

  return ffmpegInstallPromise;
}

function downloadHttpsToFile(url, destPath, onProgress, redirectsLeft = 6) {
  return new Promise((resolve, reject) => {
    let parsed;
    try {
      parsed = new URL(url);
    } catch {
      return reject(new Error('URL de descarga inválida'));
    }
    if (parsed.protocol !== 'https:') {
      return reject(new Error('Solo se permiten descargas HTTPS seguras'));
    }

    const req = https.get(
      parsed.toString(),
      { headers: { 'User-Agent': 'RustNet-Browser/1.0' } },
      (res) => {
        const status = res.statusCode || 0;
        if (status >= 300 && status < 400 && res.headers.location) {
          res.resume();
          if (redirectsLeft <= 0) {
            return reject(new Error('Demasiadas redirecciones al descargar el motor de video'));
          }
          let nextUrl;
          try {
            nextUrl = new URL(res.headers.location, parsed).toString();
          } catch {
            return reject(new Error('Redirección inválida'));
          }
          return resolve(downloadHttpsToFile(nextUrl, destPath, onProgress, redirectsLeft - 1));
        }
        if (status !== 200) {
          res.resume();
          return reject(new Error(`Error HTTP ${status} al preparar el motor de video`));
        }

        const totalBytes = parseInt(res.headers['content-length'] || '0', 10) || 0;
        let received = 0;
        let lastEmit = 0;
        const tmpPath = `${destPath}.tmp`;
        const file = fs.createWriteStream(tmpPath);

        res.on('data', (chunk) => {
          received += chunk.length;
          const now = Date.now();
          if (typeof onProgress === 'function' && now - lastEmit > 180) {
            lastEmit = now;
            onProgress(received, totalBytes);
          }
        });

        res.pipe(file);

        file.on('finish', () => {
          file.close(() => {
            if (received < 1024 * 1024) {
              fs.unlink(tmpPath, () => {});
              return reject(new Error('El archivo del motor de video se descargó incompleto'));
            }
            try {
              fs.renameSync(tmpPath, destPath);
              if (process.platform !== 'win32') {
                fs.chmodSync(destPath, 0o755);
              }
              resolve(destPath);
            } catch (e) {
              fs.unlink(tmpPath, () => {});
              reject(e);
            }
          });
        });

        file.on('error', (err) => {
          res.resume();
          fs.unlink(tmpPath, () => {});
          reject(err);
        });
      }
    );

    req.setTimeout(30000, () => {
      req.destroy(new Error('Tiempo de espera agotado al preparar el motor de video'));
    });
    req.on('error', reject);
  });
}

function ensureYtDlpBinary() {
  const local = getLocalYtDlpPath();
  if (!local) return Promise.reject(new Error('No se pudo determinar la carpeta de datos'));
  if (fs.existsSync(local)) return Promise.resolve(local);
  if (ytDlpInstallPromise) return ytDlpInstallPromise;

  const setupId = 'rustnet-ytdlp-setup';
  const setupName = 'Motor de video YouTube (solo primera vez)';
  const dlUrl = getYtDlpDownloadUrl();

  ytDlpInstallPromise = (async () => {
    fs.mkdirSync(path.dirname(local), { recursive: true });
    sendToRenderer('rustnet:download-update', {
      id: setupId,
      filename: setupName,
      url: dlUrl,
      domain: 'github.com',
      totalMb: 18,
      downloadedMb: 0,
      status: 'downloading',
    });

    try {
      await downloadHttpsToFile(dlUrl, local, (received, total) => {
        sendToRenderer('rustnet:download-update', {
          id: setupId,
          filename: setupName,
          url: dlUrl,
          domain: 'github.com',
          totalMb: total > 0 ? Number((total / (1024 * 1024)).toFixed(1)) : 18,
          downloadedMb: Number((received / (1024 * 1024)).toFixed(1)),
          status: 'downloading',
        });
      });
      const sizeMb = Number((fs.statSync(local).size / (1024 * 1024)).toFixed(1));
      sendToRenderer('rustnet:download-update', {
        id: setupId,
        filename: setupName,
        url: dlUrl,
        domain: 'github.com',
        totalMb: sizeMb,
        downloadedMb: sizeMb,
        status: 'completed',
        savePath: local,
      });
      return local;
    } catch (err) {
      sendToRenderer('rustnet:download-update', {
        id: setupId,
        filename: setupName,
        url: dlUrl,
        domain: 'github.com',
        totalMb: 0,
        downloadedMb: 0,
        status: 'cancelled',
      });
      throw err;
    } finally {
      ytDlpInstallPromise = null;
    }
  })();

  return ytDlpInstallPromise;
}

function parseSizeToMb(val, unit) {
  const n = parseFloat(val);
  if (!Number.isFinite(n)) return 0;
  const u = String(unit || '').toLowerCase();
  if (u === 'gib' || u === 'gb') return Number((n * 1024).toFixed(1));
  if (u === 'kib' || u === 'kb') return Number((n / 1024).toFixed(2));
  if (u === 'b') return Number((n / (1024 * 1024)).toFixed(2));
  return Number(n.toFixed(1));
}

function sanitizeDownloadTitle(raw) {
  const cleaned = String(raw || 'youtube-video')
    .replace(/[<>:"/\\|?*\x00-\x1f]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
  if (!cleaned) return 'youtube-video';
  const ext = path.extname(cleaned);
  if (ext && ext.length <= 10) {
    const base = cleaned.slice(0, -ext.length).trim().slice(0, 100 - ext.length).trim() || 'youtube-video';
    return `${base}${ext}`;
  }
  return cleaned.slice(0, 100) || 'youtube-video';
}

const {
  GLOBAL_AD_CSS,
  YOUTUBE_AD_CSS,
  isYouTubeHost,
  isSameSite,
  shouldBlockRequest,
  evaluateRequest,
  setCustomRules,
  shouldBlockPopup,
  loadCachedBlocklist,
  syncRemoteBlocklist,
} = require('./adblock-engine.cjs');
const { getAuditScript, getOverflowCheckScript } = require('./audit-engine.cjs');
const { PowerToolsStore } = require('./power-tools.cjs');

const CHROME_HEIGHT = 84; // Matches BrowserChrome height (38px tab strip + 46px toolbar)

let globalSiteSafetyEnabled = true;
let globalTurboDownloadsEnabled = true;
const bypassTurboUrls = new Set();
/** @type {PowerToolsStore | null} */
let powerTools = null;
/** @type {WebContentsView | null} */
let splitView = null;
let splitState = { enabled: false, url: 'about:blank', ratio: 0.5 };

async function applyTabAdShield(entry) {
  const wc = entry?.view?.webContents;
  if (!wc || wc.isDestroyed()) return;

  const enabled = Boolean(entry.shieldsEnabled);
  wc.send('rustnet:shields-state', enabled);
  wc.send('rustnet:safety-state', globalSiteSafetyEnabled);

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
  } else if (isHttp) {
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

  // Apply custom CSS, forced dark mode, and user scripts regardless of adblock toggle
  if (powerTools && isHttp) {
    try {
      const { css, js } = powerTools.getScriptsAndCssForUrl(currentUrl);
      if (entry.customCssKey && entry.customCssText !== css) {
        await wc.removeInsertedCSS(entry.customCssKey).catch(() => {});
        entry.customCssKey = null;
        entry.customCssText = '';
      }
      if (css && !entry.customCssKey) {
        entry.customCssKey = await wc.insertCSS(css, { cssOrigin: 'user' }).catch(() => null);
        entry.customCssText = css;
      }
      if (js && entry.lastJsUrl !== currentUrl) {
        entry.lastJsUrl = currentUrl;
        wc.executeJavaScript(js, true).catch(() => {});
      }
    } catch {}
  } else if (entry.customCssKey) {
    await wc.removeInsertedCSS(entry.customCssKey).catch(() => {});
    entry.customCssKey = null;
    entry.customCssText = '';
  }
}

/** @type {BrowserWindow | null} */
let mainWindow = null;
/** @type {Map<string, { view: WebContentsView, isPrivate: boolean, profileId: string, blocked: number, shieldsEnabled: boolean, url: string, readerActive: boolean, globalCssKey: string | null, ytCssKey: string | null, customCssKey: string | null, customCssText: string, lastJsUrl: string, insertingCss: boolean }>} */
const tabViews = new Map();
let activeTabId = null;
let overlayOpen = false;
let currentViewVisible = false;
/** @type {number | null} */
let viewportWidth = null;
const wiredSessions = new WeakSet();
const activeDownloadItems = new Map();
const downloadSavePaths = new Map();
let activeProxyConfig = { enabled: false, protocol: 'socks5', host: '127.0.0.1', port: 1080 };

function getPartitionForProfile(profileId) {
  const clean = String(profileId || 'default').replace(/[^a-zA-Z0-9_-]/g, '') || 'default';
  return clean === 'default' ? 'persist:rustnet-main' : `persist:rustnet-profile-${clean}`;
}

function getAllActiveSessions() {
  const sessions = new Set([session.fromPartition('persist:rustnet-main')]);
  for (const entry of tabViews.values()) {
    if (!entry.view.webContents.isDestroyed()) {
      sessions.add(entry.view.webContents.session);
    }
  }
  if (splitView && !splitView.webContents.isDestroyed()) {
    sessions.add(splitView.webContents.session);
  }
  return sessions;
}

function toggleDevToolsSmart(preferredWc) {
  const winWc = mainWindow && !mainWindow.isDestroyed() ? mainWindow.webContents : null;
  const activeEntry = activeTabId ? tabViews.get(activeTabId) : null;
  const tabWc = activeEntry && !activeEntry.view.webContents.isDestroyed() ? activeEntry.view.webContents : null;

  const anyOpen =
    (tabWc && tabWc.isDevToolsOpened()) ||
    (winWc && winWc.isDevToolsOpened()) ||
    (splitView && !splitView.webContents.isDestroyed() && splitView.webContents.isDevToolsOpened());

  if (anyOpen) {
    if (tabWc && tabWc.isDevToolsOpened()) tabWc.closeDevTools();
    if (winWc && winWc.isDevToolsOpened()) winWc.closeDevTools();
    if (splitView && !splitView.webContents.isDestroyed() && splitView.webContents.isDevToolsOpened()) {
      splitView.webContents.closeDevTools();
    }
    return false;
  }

  const target = preferredWc && !preferredWc.isDestroyed() ? preferredWc : (currentViewVisible && tabWc ? tabWc : winWc);
  if (target) {
    target.openDevTools({ mode: 'detach' });
    return true;
  }
  return false;
}

function closeAllDevTools() {
  let closedAny = false;
  const winWc = mainWindow && !mainWindow.isDestroyed() ? mainWindow.webContents : null;
  if (winWc && winWc.isDevToolsOpened()) {
    winWc.closeDevTools();
    closedAny = true;
  }
  for (const entry of tabViews.values()) {
    if (!entry.view.webContents.isDestroyed() && entry.view.webContents.isDevToolsOpened()) {
      entry.view.webContents.closeDevTools();
      closedAny = true;
    }
  }
  if (splitView && !splitView.webContents.isDestroyed() && splitView.webContents.isDevToolsOpened()) {
    splitView.webContents.closeDevTools();
    closedAny = true;
  }
  return closedAny;
}

function attachShortcuts(wc) {
  if (!wc || wc.isDestroyed()) return;
  wc.on('before-input-event', (event, input) => {
    if (input.type !== 'keyDown') return;
    const key = String(input.key || '').toLowerCase();
    const isMod = Boolean(input.control || input.meta);
    if (key === 'f12' || (isMod && input.shift && key === 'i') || (isMod && input.alt && key === 'i')) {
      event.preventDefault();
      toggleDevToolsSmart(wc);
      return;
    }
    if (isMod && !input.shift && !input.alt && key === 'k') {
      event.preventDefault();
      sendToRenderer('rustnet:context-action', { action: 'command-palette' });
      return;
    }
    if (key === 'escape' && htmlFullscreenTabId) {
      exitHtmlFullscreen(htmlFullscreenTabId);
    }
  });
}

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

  const pendingDownloadReferers = new Map();
  const pendingDownloadNames = new Map();
  const VIDEO_URL_RE = /\.(mp4|webm|m4v|mov|ogv|mkv|m3u8|mpd)(\?|#|$)|\/videoplayback(\?|\/|$)|\/hls\/|\/playlist\.(m3u8|mpd)|\/master\.(m3u8|mpd)|mime=video|mime%3Dvideo/i;
  const SEGMENT_RE = /\.(ts|m4s|vtt|srt|key)(\?|#|$)/i;
  const EMBED_HOST_RE = /(jkanime\.net\/(um|c|jk|jkplayer)|streamwish|filemoon|mp4upload|doodstream|dood\.|voe\.sx|streamtape|mixdrop|ok\.ru\/videoembed|vidhide|luluvdo|yourupload|uqload|mega\.nz\/embed|youtube\.com\/embed|youtube-nocookie\.com\/embed|player\.vimeo\.com|dailymotion\.com\/embed)/i;
  const YT_ITAG_QUALITY = {
    '18': '360p',
    '22': '720p',
    '37': '1080p',
    '134': '360p video',
    '135': '480p video',
    '136': '720p video',
    '137': '1080p video',
    '243': '360p video',
    '244': '480p video',
    '247': '720p video',
    '248': '1080p video',
    '271': '1440p video',
    '298': '720p60 video',
    '299': '1080p60 video',
    '302': '720p60 video',
    '303': '1080p60 video',
    '308': '1440p60 video',
    '313': '4K video',
    '315': '4K60 video',
    '396': '360p AV1',
    '397': '480p AV1',
    '398': '720p AV1',
    '399': '1080p AV1',
    '400': '1440p AV1',
    '401': '4K AV1',
  };

  function findTabByWebContentsId(wcId) {
    for (const [id, entry] of tabViews.entries()) {
      if (!entry.view.webContents.isDestroyed() && entry.view.webContents.id === wcId) {
        return { id, entry };
      }
    }
    return { id: null, entry: null };
  }

  function normalizeVideoUrl(rawUrl) {
    try {
      const u = new URL(rawUrl);
      // For YouTube/googlevideo chunked streams, drop chunk params so download gets full stream
      if (u.hostname.endsWith('googlevideo.com') && u.pathname.includes('videoplayback')) {
        u.searchParams.delete('range');
        u.searchParams.delete('rn');
        u.searchParams.delete('rbuf');
        u.searchParams.delete('ump');
        return u.toString();
      }
      return rawUrl;
    } catch {
      return rawUrl;
    }
  }

  function recordDetectedVideo(entry, rawUrl, opts = {}) {
    if (!entry || !rawUrl || (!rawUrl.startsWith('http://') && !rawUrl.startsWith('https://'))) return;
    if (SEGMENT_RE.test(rawUrl)) return;
    const ct = String(opts.contentType || '').toLowerCase();
    // Skip audio-only tracks
    if (ct.startsWith('audio/')) return;
    if (rawUrl.includes('googlevideo.com') && /mime(=|%3D)audio/i.test(rawUrl)) return;

    const isSabr = ct.includes('yt-ump') || (rawUrl.includes('googlevideo.com') && /[?&]sabr=1(&|$)/i.test(rawUrl));
    const cleanUrl = normalizeVideoUrl(rawUrl);
    if (!entry.detectedMedia) entry.detectedMedia = new Map();

    // Update size/format if already seen (e.g. captured first in onBeforeRequest, then enriched in onHeadersReceived)
    const existing = entry.detectedMedia.get(cleanUrl);
    if (existing) {
      if (opts.sizeBytes && (!existing.sizeBytes || opts.sizeBytes > existing.sizeBytes)) {
        existing.sizeBytes = opts.sizeBytes;
      }
      if (opts.format && existing.format === 'VIDEO') {
        existing.format = opts.format;
      }
      if (opts.referer && !existing.referer) {
        existing.referer = opts.referer;
      }
      if (isSabr) {
        existing.format = 'SABR';
        existing.isSabr = true;
      }
      return;
    }

    if (entry.detectedMedia.size >= 45) return;

    let filename = opts.isEmbed ? 'reproductor' : 'video.mp4';
    let dimensions;
    let note;
    let referer = opts.referer || undefined;
    try {
      const u = new URL(cleanUrl);
      if (u.hostname.endsWith('googlevideo.com')) {
        const itag = u.searchParams.get('itag') || '';
        const qLabel = YT_ITAG_QUALITY[itag] || '';
        const ext = /webm/i.test(u.searchParams.get('mime') || '') ? 'webm' : 'mp4';
        dimensions = qLabel || undefined;
        filename = isSabr
          ? 'youtube-stream-sabr'
          : `youtube-${qLabel ? qLabel.replace(/\s+/g, '-') : (itag || 'stream')}.${ext}`;
        referer = 'https://www.youtube.com/';
        if (isSabr) {
          note = 'Flujo cifrado/segmentado de YouTube (SABR). Copiá el enlace YOUTUBE principal para descargarlo con yt-dlp.';
        } else if (qLabel.includes('video')) {
          note = 'Pista de solo video capturada de la red (sin audio).';
        }
      } else {
        const seg = u.pathname.split('/').filter(Boolean).pop();
        if (seg && seg.length > 1) filename = decodeURIComponent(seg).slice(0, 80);
      }
    } catch {}

    const extMatch = cleanUrl.match(/\.(mp4|webm|m4v|mov|ogv|mkv|m3u8|mpd)(\?|#|$)/i);
    let format = opts.isEmbed ? 'EMBED' : isSabr ? 'SABR' : 'VIDEO';
    if (!opts.isEmbed && !isSabr) {
      if (extMatch) format = extMatch[1].toUpperCase();
      else if (ct.includes('webm') || /mime(=|%3D)video%2Fwebm/i.test(cleanUrl)) format = 'WEBM';
      else if (ct.includes('mpegurl') || /m3u8|\/hls\//i.test(cleanUrl)) format = 'M3U8';
      else if (ct.includes('dash') || /\.mpd/i.test(cleanUrl)) format = 'MPD';
      else if (ct.includes('mp4') || /videoplayback|mime(=|%3D)video/i.test(cleanUrl)) format = 'MP4';
      else if (ct.startsWith('video/')) format = ct.split('/')[1].split(';')[0].toUpperCase() || 'MP4';
    }

    entry.detectedMedia.set(cleanUrl, {
      kind: 'video',
      url: cleanUrl,
      filename,
      format,
      source: opts.isEmbed ? 'embed' : (cleanUrl.includes('googlevideo.com') ? 'youtube' : 'iframe'),
      dimensions,
      sizeBytes: opts.sizeBytes || undefined,
      referer,
      isEmbed: Boolean(opts.isEmbed),
      isSabr,
      note,
    });
  }

  // Forward saved Referer header on downloads, apply per-site UA/headers, and sanitize Client Hints / UA
  targetSession.webRequest.onBeforeSendHeaders((details, callback) => {
    const requestHeaders = { ...details.requestHeaders };
    const chromeVer = process.versions.chrome || '130.0.0.0';
    const chromeMajor = chromeVer.split('.')[0] || '130';
    const cleanChUa = `"Chromium";v="${chromeMajor}", "Google Chrome";v="${chromeMajor}", "Not?A_Brand";v="99"`;
    const cleanChFull = `"Chromium";v="${chromeVer}", "Google Chrome";v="${chromeVer}", "Not?A_Brand";v="99.0.0.0"`;

    const { id: ownerId, entry: ownerEntry } = findTabByWebContentsId(details.webContentsId);
    const contextUrl = ownerEntry?.url || details.referrer || details.url;
    const customUa = powerTools ? powerTools.resolveUserAgentForUrl(contextUrl) : '';
    const customHeaders = powerTools ? powerTools.getCustomHeadersForUrl(contextUrl) : [];

    for (const key of Object.keys(requestHeaders)) {
      const lower = key.toLowerCase();
      const val = String(requestHeaders[key] || '');
      if (lower === 'sec-ch-ua' && /electron|rustnet/i.test(val)) {
        requestHeaders[key] = cleanChUa;
      } else if (lower === 'sec-ch-ua-full-version-list' && /electron|rustnet/i.test(val)) {
        requestHeaders[key] = cleanChFull;
      } else if (lower === 'user-agent') {
        if (customUa) {
          requestHeaders[key] = customUa;
        } else if (/electron\//i.test(val) || /rustnet-browser\//i.test(val)) {
          requestHeaders[key] = val
            .replace(/\sElectron\/[^\s]+/gi, '')
            .replace(/\srustnet-browser\/[^\s]+/gi, '')
            .replace(/\s{2,}/g, ' ')
            .trim();
        }
      }
    }

    if (customUa && !Object.keys(requestHeaders).some((k) => k.toLowerCase() === 'user-agent')) {
      requestHeaders['User-Agent'] = customUa;
    }
    for (const h of customHeaders) {
      if (h.name && h.value !== undefined) {
        requestHeaders[String(h.name).trim()] = String(h.value);
      }
    }

    const savedReferer = pendingDownloadReferers.get(details.url);
    if (savedReferer) {
      requestHeaders.Referer = savedReferer;
      try {
        requestHeaders.Origin = new URL(savedReferer).origin;
      } catch {}
    }

    if (powerTools && ownerId) {
      powerTools.updateNetworkRequestHeaders(ownerId, details.id, requestHeaders);
    }

    callback({ requestHeaders });
  });

  // Block ads, trackers, analytics, and popunder networks across all sites, AND sniff cached/early video streams
  targetSession.webRequest.onBeforeRequest((details, callback) => {
    const { id: ownerId, entry: ownerEntry } = findTabByWebContentsId(details.webContentsId);

    const evalRes = typeof evaluateRequest === 'function'
      ? evaluateRequest(details)
      : { blocked: shouldBlockRequest(details), rule: 'shield' };

    if (evalRes.blocked && (!ownerEntry || ownerEntry.shieldsEnabled)) {
      if (ownerEntry && ownerId) {
        ownerEntry.blocked += 1;
        sendToRenderer('rustnet:blocked-count', { tabId: ownerId, count: ownerEntry.blocked });
      }
      if (powerTools && ownerId) {
        powerTools.recordNetworkStart(ownerId, details, true, evalRes.rule);
      }
      callback({ cancel: true });
      return;
    }

    if (powerTools && ownerId) {
      powerTools.recordNetworkStart(ownerId, details, false, evalRes.rule);
    }

    // Sniff video/stream requests immediately (catches cached media, extensionless resourceType==='media', and SW YouTube streams)
    if (details.url && (details.url.startsWith('http://') || details.url.startsWith('https://'))) {
      let mediaOwner = ownerEntry;
      if (!mediaOwner && details.url.includes('googlevideo.com') && activeTabId) {
        const activeEntry = tabViews.get(activeTabId);
        if (activeEntry && isYouTubeHost(activeEntry.url || '')) {
          mediaOwner = activeEntry;
        }
      }
      if (mediaOwner) {
        if (details.resourceType === 'media' || VIDEO_URL_RE.test(details.url)) {
          recordDetectedVideo(mediaOwner, details.url, { referer: details.referrer || mediaOwner.url });
        } else if (details.resourceType === 'subFrame' && EMBED_HOST_RE.test(details.url)) {
          recordDetectedVideo(mediaOwner, details.url, { referer: details.referrer || mediaOwner.url, isEmbed: true });
        }
      }
    }

    callback({ cancel: false });
  });

  // Enrich video detections & network monitor from HTTP response headers
  targetSession.webRequest.onHeadersReceived((details, callback) => {
    try {
      const { id: netOwnerId } = findTabByWebContentsId(details.webContentsId);
      if (powerTools && netOwnerId) {
        powerTools.updateNetworkResponse(netOwnerId, details, false);
      }

      const headers = details.responseHeaders || {};
      const getHeader = (name) => {
        const key = Object.keys(headers).find((k) => k.toLowerCase() === name);
        return key ? String(headers[key][0] || '') : '';
      };
      const ct = getHeader('content-type').toLowerCase();
      const cl = Number(getHeader('content-length') || 0) || 0;
      const cr = getHeader('content-range');
      let totalSize = cl;
      const crMatch = cr.match(/\/(\d+)\s*$/);
      if (crMatch) totalSize = Number(crMatch[1]) || totalSize;

      const isVideoMime =
        ct.startsWith('video/') ||
        ct.includes('mpegurl') ||
        ct.includes('dash+xml') ||
        ct.includes('yt-ump');
      const isDisguisedStream =
        details.statusCode === 206 &&
        (ct.includes('octet-stream') || ct.includes('binary') || !ct) &&
        totalSize > 250 * 1024;
      const isMediaType = details.resourceType === 'media';
      const isVideoUrl = VIDEO_URL_RE.test(details.url || '');

      if ((isVideoMime || isDisguisedStream || isMediaType || isVideoUrl) && !SEGMENT_RE.test(details.url || '')) {
        let { entry } = findTabByWebContentsId(details.webContentsId);
        if (!entry && (details.url || '').includes('googlevideo.com') && activeTabId) {
          const activeEntry = tabViews.get(activeTabId);
          if (activeEntry && isYouTubeHost(activeEntry.url || '')) {
            entry = activeEntry;
          }
        }
        if (entry && !shouldBlockRequest(details)) {
          recordDetectedVideo(entry, details.url, {
            contentType: ct,
            sizeBytes: totalSize,
            referer: details.referrer || entry.url,
          });
        }
      }
    } catch {
      // ignore malformed headers
    }
    callback({ cancel: false });
  });

  targetSession.webRequest.onCompleted((details) => {
    const { id: netOwnerId } = findTabByWebContentsId(details.webContentsId);
    if (powerTools && netOwnerId) {
      powerTools.updateNetworkResponse(netOwnerId, details, false);
    }
  });

  targetSession.webRequest.onErrorOccurred((details) => {
    const { id: netOwnerId } = findTabByWebContentsId(details.webContentsId);
    if (powerTools && netOwnerId) {
      powerTools.updateNetworkResponse(netOwnerId, details, true);
    }
  });

  // Expose helpers to register Referer and desired filename before calling downloadURL
  targetSession.__rustnetSetDownloadReferer = (url, referer) => {
    if (!url || !referer) return;
    pendingDownloadReferers.set(url, referer);
    setTimeout(() => pendingDownloadReferers.delete(url), 60000);
  };

  targetSession.__rustnetSetDownloadName = (url, desiredName) => {
    if (!url || !desiredName) return;
    pendingDownloadNames.set(url, desiredName);
    setTimeout(() => pendingDownloadNames.delete(url), 60000);
  };

  // Real download progress bridged back to RustNet Downloads view
  targetSession.on('will-download', (_event, item) => {
    const id = `dl-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    const url = item.getURL();
    let filename = item.getFilename();
    const forcedName = pendingDownloadNames.get(url) || pendingDownloadNames.get(normalizeVideoUrl(url));
    const refererHint = pendingDownloadReferers.get(url) || pendingDownloadReferers.get(normalizeVideoUrl(url)) || '';
    if (forcedName) {
      pendingDownloadNames.delete(url);
      pendingDownloadNames.delete(normalizeVideoUrl(url));
      filename = sanitizeDownloadTitle(forcedName);
      if (!path.extname(filename) && (url.includes('googlevideo.com') || /mime=video/i.test(url))) {
        filename = `${filename}.mp4`;
      }
      try {
        item.setSavePath(uniqueDownloadPath(app.getPath('downloads'), filename));
      } catch {}
    } else if (
      url.includes('googlevideo.com') &&
      (!path.extname(filename) || /^vide[o]?playback/i.test(filename))
    ) {
      const mimeExt = /mime(=|%3D)video%2Fwebm/i.test(url) ? '.webm' : '.mp4';
      filename = `youtube-video${mimeExt}`;
      try {
        item.setSavePath(uniqueDownloadPath(app.getPath('downloads'), filename));
      } catch {}
    }

    let domain = 'download';
    try {
      domain = new URL(url).hostname;
    } catch {
      // ignore
    }
    const initialTotalBytes = item.getTotalBytes();
    const totalMb = Number((initialTotalBytes / (1024 * 1024)).toFixed(1)) || 1;
    const captureSavePath = () => {
      try {
        const sp = item.getSavePath();
        if (sp) {
          downloadSavePaths.set(id, sp);
          return sp;
        }
      } catch {
        // ignore
      }
      return downloadSavePaths.get(id) || '';
    };

    let interceptedByTurbo = false;
    let startedNormalUi = false;

    const emitNormalStart = () => {
      if (startedNormalUi || interceptedByTurbo) return;
      startedNormalUi = true;
      activeDownloadItems.set(id, item);
      captureSavePath();
      sendToRenderer('rustnet:download-update', {
        id,
        filename,
        url,
        domain,
        totalMb: Number((item.getTotalBytes() / (1024 * 1024)).toFixed(1)) || totalMb,
        downloadedMb: Number((item.getReceivedBytes() / (1024 * 1024)).toFixed(1)) || 0,
        status: item.isPaused() ? 'paused' : 'downloading',
        savePath: captureSavePath() || undefined,
      });
    };

    item.on('updated', () => {
      if (interceptedByTurbo || !startedNormalUi) return;
      const receivedMb = Number((item.getReceivedBytes() / (1024 * 1024)).toFixed(1));
      const sp = captureSavePath();
      sendToRenderer('rustnet:download-update', {
        id,
        filename,
        url,
        domain,
        totalMb: Number((item.getTotalBytes() / (1024 * 1024)).toFixed(1)) || totalMb,
        downloadedMb: receivedMb,
        status: item.isPaused() ? 'paused' : 'downloading',
        savePath: sp || undefined,
      });
    });

    item.once('done', (_ev, state) => {
      activeDownloadItems.delete(id);
      if (interceptedByTurbo) return;
      if (!startedNormalUi && state === 'completed') {
        startedNormalUi = true;
      }
      if (!startedNormalUi) return;
      const sp = captureSavePath();
      sendToRenderer('rustnet:download-update', {
        id,
        filename,
        url,
        domain,
        totalMb: Number((item.getTotalBytes() / (1024 * 1024)).toFixed(1)) || totalMb,
        downloadedMb: Number((item.getReceivedBytes() / (1024 * 1024)).toFixed(1)) || totalMb,
        status: state === 'completed' ? 'completed' : 'cancelled',
        savePath: sp || undefined,
      });
    });

    const isHttpDownload = url.startsWith('http://') || url.startsWith('https://');
    const shouldTryTurbo =
      globalTurboDownloadsEnabled &&
      isHttpDownload &&
      !url.includes('googlevideo.com') &&
      !bypassTurboUrls.has(url) &&
      (initialTotalBytes === 0 || initialTotalBytes >= 2 * 1024 * 1024);

    if (shouldTryTurbo) {
      let itemFinishedEarly = false;
      const markEarlyDone = () => {
        itemFinishedEarly = true;
      };
      item.once('done', markEarlyDone);
      try {
        item.pause();
      } catch {}

      (async () => {
        try {
          const cookies = await targetSession.cookies.get({ url }).catch(() => []);
          const cookieHeader = cookies.map((c) => `${c.name}=${c.value}`).join('; ');
          const extraHeaders = {};
          if (cookieHeader) extraHeaders.Cookie = cookieHeader;
          if (refererHint) extraHeaders.Referer = refererHint;
          const ua = targetSession.getUserAgent?.() || app.userAgentFallback;
          if (ua) extraHeaders['User-Agent'] = ua;

          const meta = await probeUrlMeta(url, 6, extraHeaders, 2500);
          if (!itemFinishedEarly && meta && meta.acceptRanges && meta.totalBytes >= 2 * 1024 * 1024) {
            interceptedByTurbo = true;
            item.removeListener('done', markEarlyDone);
            activeDownloadItems.delete(id);
            try {
              item.cancel();
            } catch {}
            startTurboDownloadTask({
              safeUrl: meta.finalUrl || url,
              filename: filename || meta.filename,
              extraHeaders,
              preProbedMeta: meta,
            }).catch(() => {});
            return;
          }
        } catch {
          // Probe failed or server rejected Range -> seamlessly continue standard Chromium download
        }
        item.removeListener('done', markEarlyDone);
        if (!itemFinishedEarly && !interceptedByTurbo) {
          try {
            if (item.isPaused()) item.resume();
          } catch {}
          emitNormalStart();
        }
      })();
      return;
    }

    emitNormalStart();
  });

  if (isPrivate) {
    // Allow DRM Widevine key system even in private tabs, while denying tracking/device permissions
    targetSession.setPermissionRequestHandler((_wc, permission, cb) => {
      cb(permission === 'mediaKeySystem');
    });
  } else {
    targetSession.setPermissionRequestHandler((_wc, permission, cb) => {
      if (permission === 'notifications' || permission === 'midiSysex' || permission === 'openExternal') {
        cb(false);
        return;
      }
      cb(true);
    });
  }
  if (typeof targetSession.setPermissionCheckHandler === 'function') {
    targetSession.setPermissionCheckHandler((_wc, permission) => {
      if (permission === 'notifications') return false;
      return true;
    });
  }
}

let htmlFullscreenTabId = null;
let enteredOsFullscreenForVideo = false;

function exitHtmlFullscreen(tabId) {
  if (!htmlFullscreenTabId) return;
  if (tabId && htmlFullscreenTabId !== tabId) return;
  htmlFullscreenTabId = null;
  if (enteredOsFullscreenForVideo && mainWindow && !mainWindow.isDestroyed() && mainWindow.isFullScreen()) {
    enteredOsFullscreenForVideo = false;
    mainWindow.setFullScreen(false);
  } else {
    enteredOsFullscreenForVideo = false;
  }
  layoutActiveView();
}

function layoutActiveView() {
  if (!mainWindow || mainWindow.isDestroyed()) return;
  const [winWidth, winHeight] = mainWindow.getContentSize();
  const inVideoFullscreen = Boolean(htmlFullscreenTabId && htmlFullscreenTabId === activeTabId && currentViewVisible);
  const topOffset = inVideoFullscreen ? 0 : CHROME_HEIGHT;
  const fullHeight = Math.max(0, winHeight - topOffset);

  const showSplit = Boolean(splitState.enabled && currentViewVisible && !overlayOpen && !inVideoFullscreen && splitView);
  const ratio = Math.min(0.75, Math.max(0.25, Number(splitState.ratio) || 0.5));
  const dividerGap = 4;
  const splitTopBar = 36;

  let mainBounds;
  if (showSplit) {
    const leftWidth = Math.max(280, Math.floor((winWidth - dividerGap) * ratio));
    const rightWidth = Math.max(280, winWidth - leftWidth - dividerGap);
    mainBounds = { x: 0, y: topOffset, width: leftWidth, height: fullHeight };
    splitView.setBounds({
      x: leftWidth + dividerGap,
      y: topOffset + splitTopBar,
      width: rightWidth,
      height: Math.max(0, fullHeight - splitTopBar),
    });
    splitView.setVisible(true);
  } else {
    const targetWidth = inVideoFullscreen
      ? Math.max(0, winWidth)
      : viewportWidth
      ? Math.min(viewportWidth, Math.max(320, winWidth))
      : Math.max(0, winWidth);
    const offsetX = inVideoFullscreen
      ? 0
      : viewportWidth
      ? Math.max(0, Math.floor((winWidth - targetWidth) / 2))
      : 0;
    mainBounds = { x: offsetX, y: topOffset, width: targetWidth, height: fullHeight };
    if (splitView) splitView.setVisible(false);
  }

  for (const [id, entry] of tabViews.entries()) {
    const shouldShow = id === activeTabId && currentViewVisible && (!overlayOpen || inVideoFullscreen);
    if (shouldShow) {
      entry.view.setBounds(mainBounds);
      entry.view.setVisible(true);
    } else {
      entry.view.setVisible(false);
    }
  }
}

function getOrCreateSplitView() {
  if (splitView && !splitView.webContents.isDestroyed()) return splitView;
  const targetSession = session.fromPartition('persist:rustnet-main');
  wireSessionShields(targetSession, false);
  splitView = new WebContentsView({
    webPreferences: {
      session: targetSession,
      preload: path.join(__dirname, 'content-shield.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      safeDialogs: true,
    },
  });
  const cleanUA = splitView.webContents
    .getUserAgent()
    .replace(/\sElectron\/[^\s]+/gi, '')
    .replace(/\srustnet-browser\/[^\s]+/gi, '')
    .replace(/\s{2,}/g, ' ')
    .trim();
  splitView.webContents.setUserAgent(cleanUA);
  attachShortcuts(splitView.webContents);
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.contentView.addChildView(splitView);
  }
  splitView.setVisible(false);
  splitView.webContents.on('did-navigate', (_ev, url) => {
    splitState.url = url;
    sendToRenderer('rustnet:context-action', { action: 'split-url', url });
  });
  splitView.webContents.on('did-navigate-in-page', (_ev, url) => {
    splitState.url = url;
    sendToRenderer('rustnet:context-action', { action: 'split-url', url });
  });
  return splitView;
}

function getOrCreateTabView(tabId, isPrivate, profileId = 'default') {
  const existing = tabViews.get(tabId);
  if (existing && !existing.view.webContents.isDestroyed()) {
    return existing;
  }

  const cleanProfile = String(profileId || 'default').replace(/[^a-zA-Z0-9_-]/g, '') || 'default';
  const targetSession = isPrivate
    ? session.fromPartition(`rustnet-private-${tabId}`)
    : session.fromPartition(getPartitionForProfile(cleanProfile));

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

  // Use a standard modern Chrome User-Agent so sites like YouTube/Google render without CAPTCHA challenges
  const cleanUA = view.webContents
    .getUserAgent()
    .replace(/\sElectron\/[^\s]+/gi, '')
    .replace(/\srustnet-browser\/[^\s]+/gi, '')
    .replace(/\s{2,}/g, ' ')
    .trim();
  view.webContents.setUserAgent(cleanUA);

  const entry = {
    view,
    isPrivate,
    profileId: cleanProfile,
    blocked: 0,
    shieldsEnabled: true,
    url: '',
    readerActive: false,
    globalCssKey: null,
    ytCssKey: null,
    customCssKey: null,
    customCssText: '',
    lastJsUrl: '',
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
    if (!hasWidevineComponents && isDrmStreamingUrl(url)) {
      try {
        const hostKey = new URL(url).hostname.replace(/^www\./i, '').toLowerCase();
        if (!notifiedDrmHosts.has(hostKey)) {
          notifiedDrmHosts.add(hostKey);
          const isEs = currentUiLang === 'es';
          sendToRenderer('rustnet:context-action', {
            action: 'toast',
            message: isEs
              ? 'Esta plataforma usa DRM Widevine (no incluido en Electron estándar). Clic derecho → "Abrir en tu navegador predeterminado (con DRM)".'
              : 'This platform requires Widevine DRM (not bundled in stock Electron). Right-click → "Open in default browser (DRM)".',
          });
        }
      } catch {}
    }
  });
  wc.on('did-navigate-in-page', (_event, url) => {
    if (isYouTubeHost(url || '')) {
      let nextVid = '';
      try {
        const u = new URL(url);
        nextVid = u.searchParams.get('v') || (u.pathname.match(/^\/(shorts|embed|live)\/([a-zA-Z0-9_-]{6,})/) || [])[2] || '';
      } catch {}
      if (entry.lastYtVideoId !== undefined && nextVid !== entry.lastYtVideoId && entry.detectedMedia) {
        entry.detectedMedia.clear();
      }
      entry.lastYtVideoId = nextVid;
    }
    emitNavState();
    applyTabAdShield(entry);
  });
  wc.on('page-title-updated', (_event, title) => {
    sendToRenderer('rustnet:tab-updated', { tabId, title });
  });
  wc.on('media-started-playing', () => {
    sendToRenderer('rustnet:tab-updated', { tabId, audible: true });
  });
  wc.on('media-paused', () => {
    sendToRenderer('rustnet:tab-updated', { tabId, audible: false });
  });
  attachShortcuts(wc);

  // True edge-to-edge HTML5 / YouTube video fullscreen (hides top bar completely)
  wc.on('enter-html-full-screen', () => {
    htmlFullscreenTabId = tabId;
    if (mainWindow && !mainWindow.isDestroyed() && !mainWindow.isFullScreen()) {
      enteredOsFullscreenForVideo = true;
      mainWindow.setFullScreen(true);
    }
    layoutActiveView();
  });
  wc.on('leave-html-full-screen', () => {
    exitHtmlFullscreen(tabId);
  });
  wc.on('destroyed', () => {
    exitHtmlFullscreen(tabId);
  });

  // Classic browser right-click context menu on real webpages
  wc.on('context-menu', (_event, params) => {
    if (!mainWindow || mainWindow.isDestroyed() || wc.isDestroyed()) return;
    const isEs = currentUiLang === 'es';
    const template = [];

    if (params.isEditable) {
      template.push(
        { label: isEs ? 'Deshacer' : 'Undo', accelerator: 'CmdOrCtrl+Z', enabled: params.editFlags.canUndo, click: () => wc.undo() },
        { label: isEs ? 'Rehacer' : 'Redo', accelerator: 'CmdOrCtrl+Y', enabled: params.editFlags.canRedo, click: () => wc.redo() },
        { type: 'separator' },
        { label: isEs ? 'Cortar' : 'Cut', accelerator: 'CmdOrCtrl+X', enabled: params.editFlags.canCut, click: () => wc.cut() },
        { label: isEs ? 'Copiar' : 'Copy', accelerator: 'CmdOrCtrl+C', enabled: params.editFlags.canCopy, click: () => wc.copy() },
        { label: isEs ? 'Pegar' : 'Paste', accelerator: 'CmdOrCtrl+V', enabled: params.editFlags.canPaste, click: () => wc.paste() },
        { label: isEs ? 'Seleccionar todo' : 'Select All', accelerator: 'CmdOrCtrl+A', enabled: params.editFlags.canSelectAll, click: () => wc.selectAll() },
        { type: 'separator' }
      );
    }

    const safeLink = params.linkURL ? safeHttpUrl(params.linkURL) : null;
    if (safeLink) {
      template.push(
        {
          label: isEs ? 'Abrir enlace en una pestaña nueva' : 'Open link in new tab',
          click: () => sendToRenderer('rustnet:open-url-in-new-tab', { url: safeLink, isPrivate }),
        },
        {
          label: isEs ? 'Abrir enlace en pestaña privada' : 'Open link in private tab',
          click: () => sendToRenderer('rustnet:open-url-in-new-tab', { url: safeLink, isPrivate: true }),
        },
        {
          label: isEs ? 'Copiar dirección del enlace' : 'Copy link address',
          click: () => clipboard.writeText(params.linkURL),
        },
        {
          label: isEs ? 'Guardar enlace como...' : 'Save link as...',
          click: () => wc.downloadURL(safeLink),
        },
        { type: 'separator' }
      );
    }

    const safeMedia = params.srcURL ? safeHttpUrl(params.srcURL) : null;
    if (params.mediaType === 'image' && safeMedia) {
      template.push(
        {
          label: isEs ? 'Abrir imagen en pestaña nueva' : 'Open image in new tab',
          click: () => sendToRenderer('rustnet:open-url-in-new-tab', { url: safeMedia, isPrivate }),
        },
        {
          label: isEs ? 'Guardar imagen como...' : 'Save image as...',
          click: () => wc.downloadURL(safeMedia),
        },
        {
          label: isEs ? 'Copiar dirección de la imagen' : 'Copy image address',
          click: () => clipboard.writeText(params.srcURL),
        },
        { type: 'separator' }
      );
    } else if ((params.mediaType === 'video' || params.mediaType === 'audio') && safeMedia) {
      template.push(
        {
          label: isEs ? 'Guardar multimedia como...' : 'Save media as...',
          click: () => wc.downloadURL(safeMedia),
        },
        {
          label: isEs ? 'Copiar dirección del multimedia' : 'Copy media address',
          click: () => clipboard.writeText(params.srcURL),
        },
        { type: 'separator' }
      );
    }

    const sel = (params.selectionText || '').trim();
    if (sel && !params.isEditable) {
      const shortSel = sel.length > 26 ? `${sel.slice(0, 26)}…` : sel;
      template.push(
        { label: isEs ? 'Copiar' : 'Copy', accelerator: 'CmdOrCtrl+C', click: () => wc.copy() },
        {
          label: isEs ? `Buscar "${shortSel}" en la web` : `Search web for "${shortSel}"`,
          click: () =>
            sendToRenderer('rustnet:open-url-in-new-tab', {
              url: `https://www.google.com/search?q=${encodeURIComponent(sel)}`,
              isPrivate,
            }),
        },
        { type: 'separator' }
      );
    }

    const canBack = wc.navigationHistory ? wc.navigationHistory.canGoBack() : wc.canGoBack();
    const canFwd = wc.navigationHistory ? wc.navigationHistory.canGoForward() : wc.canGoForward();
    const pageUrl = wc.getURL() || entry.url || '';
    const langLabels = { es: 'Español', en: 'English', pt: 'Português', fr: 'Français' };
    const targetLangLabel = langLabels[currentUiLang] || 'Español';

    if (isDrmStreamingUrl(pageUrl) && safeHttpUrl(pageUrl)) {
      template.push(
        {
          label: isEs ? 'Abrir en tu navegador predeterminado (con DRM)' : 'Open in default browser (DRM)',
          click: () => {
            const safePage = safeHttpUrl(pageUrl);
            if (safePage) shell.openExternal(safePage).catch(() => {});
          },
        },
        { type: 'separator' }
      );
    }

    template.push(
      { label: isEs ? 'Atrás' : 'Back', enabled: canBack, click: () => (wc.navigationHistory ? wc.navigationHistory.goBack() : wc.goBack()) },
      { label: isEs ? 'Adelante' : 'Forward', enabled: canFwd, click: () => (wc.navigationHistory ? wc.navigationHistory.goForward() : wc.goForward()) },
      { label: isEs ? 'Volver a cargar' : 'Reload', accelerator: 'CmdOrCtrl+R', click: () => wc.reload() },
      { type: 'separator' },
      {
        label: isEs ? 'Guardar como...' : 'Save as...',
        accelerator: 'CmdOrCtrl+S',
        click: async () => {
          try {
            const safeBase = sanitizeDownloadTitle(wc.getTitle() || 'pagina') + '.html';
            const res = await dialog.showSaveDialog(mainWindow, {
              defaultPath: path.join(app.getPath('downloads'), safeBase),
              filters: [
                { name: 'Página web completa', extensions: ['html', 'htm'] },
                { name: 'Solo HTML', extensions: ['html'] },
              ],
            });
            if (!res.canceled && res.filePath) {
              await wc.savePage(res.filePath, 'HTMLComplete');
              sendToRenderer('rustnet:context-action', {
                action: 'toast',
                message: isEs ? `Página guardada: ${path.basename(res.filePath)}` : `Saved page: ${path.basename(res.filePath)}`,
              });
            }
          } catch {}
        },
      },
      {
        label: isEs ? `Traducir al ${targetLangLabel}` : `Translate to ${targetLangLabel}`,
        enabled: Boolean(safeHttpUrl(pageUrl)),
        click: () => {
          const safePage = safeHttpUrl(pageUrl);
          if (!safePage) return;
          const tl = currentUiLang || 'es';
          wc.loadURL(`https://translate.google.com/translate?sl=auto&tl=${encodeURIComponent(tl)}&u=${encodeURIComponent(safePage)}`);
        },
      },
      {
        label: isEs ? 'Guardar en Favoritos (★)' : 'Save to Favorites (★)',
        click: () =>
          sendToRenderer('rustnet:context-action', {
            action: 'bookmark',
            tabId,
            url: pageUrl,
            title: wc.getTitle() || pageUrl,
          }),
      },
      {
        label: isEs ? 'Imprimir...' : 'Print...',
        accelerator: 'CmdOrCtrl+P',
        click: () => wc.print({ printBackground: true }),
      },
      { type: 'separator' },
      {
        label: isEs ? 'Analizar página (Media / SEO)' : 'Analyze Page (Media / SEO)',
        click: () => sendToRenderer('rustnet:context-action', { action: 'audit', tabId }),
      },
      {
        label: isEs ? 'Inspeccionar (DevTools)' : 'Inspect (DevTools)',
        accelerator: 'CmdOrCtrl+Shift+I',
        click: () => {
          wc.inspectElement(params.x, params.y);
        },
      },
      {
        label: isEs ? 'Cerrar DevTools' : 'Close DevTools',
        click: () => closeAllDevTools(),
      }
    );

    const menu = Menu.buildFromTemplate(template);
    menu.popup({ window: mainWindow });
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

function resolveWindowIconPath() {
  const candidates =
    process.platform === 'win32'
      ? [
          path.join(__dirname, '..', 'build', 'icon.ico'),
          path.join(__dirname, '..', 'build', 'icon.png'),
          path.join(__dirname, '..', 'public', 'pwa-512x512.png'),
        ]
      : [
          path.join(__dirname, '..', 'build', 'icon.png'),
          path.join(__dirname, '..', 'public', 'pwa-512x512.png'),
        ];
  for (const p of candidates) {
    if (fs.existsSync(p)) return p;
  }
  return path.join(__dirname, '..', 'public', 'pwa-512x512.png');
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
    icon: resolveWindowIconPath(),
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

  attachShortcuts(mainWindow.webContents);

  mainWindow.on('resize', layoutActiveView);
  mainWindow.on('maximize', layoutActiveView);
  mainWindow.on('unmaximize', layoutActiveView);
  mainWindow.on('restore', layoutActiveView);
  mainWindow.on('leave-full-screen', () => {
    if (htmlFullscreenTabId) {
      htmlFullscreenTabId = null;
      enteredOsFullscreenForVideo = false;
      layoutActiveView();
    }
  });
  mainWindow.on('closed', () => {
    htmlFullscreenTabId = null;
    enteredOsFullscreenForVideo = false;
    tabViews.clear();
    splitView = null;
    mainWindow = null;
  });
}

// IPC Handlers
ipcMain.on('rustnet:open-url', (_event, { tabId, url, isPrivate, profileId }) => {
  const safe = safeHttpUrl(url);
  if (!safe || !mainWindow) return;
  activeTabId = tabId;
  currentViewVisible = true;
  const entry = getOrCreateTabView(tabId, Boolean(isPrivate), profileId || 'default');
  entry.url = safe;
  entry.lastJsUrl = '';
  entry.view.webContents.loadURL(safe);
  layoutActiveView();
});

ipcMain.on('rustnet:sync-tab', (_event, { tabId, visible, pauseMedia }) => {
  if (pauseMedia && tabViews.has(tabId)) {
    pauseMediaInTab(tabId);
  }
  if (htmlFullscreenTabId && (htmlFullscreenTabId !== tabId || !visible)) {
    exitHtmlFullscreen(htmlFullscreenTabId);
  }
  activeTabId = tabId;
  currentViewVisible = Boolean(visible) && tabViews.has(tabId);
  layoutActiveView();
  if (!currentViewVisible && !overlayOpen && mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.webContents.focus();
  }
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
  const sessions = getAllActiveSessions();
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

ipcMain.on('rustnet:set-site-safety', (_event, enabled) => {
  globalSiteSafetyEnabled = Boolean(enabled);
  for (const entry of tabViews.values()) {
    const wc = entry?.view?.webContents;
    if (wc && !wc.isDestroyed()) {
      wc.send('rustnet:safety-state', globalSiteSafetyEnabled);
    }
  }
});

ipcMain.on('rustnet:set-turbo-downloads', (_event, enabled) => {
  globalTurboDownloadsEnabled = Boolean(enabled);
});

ipcMain.on('rustnet:set-lang', (_event, langCode) => {
  if (typeof langCode === 'string' && langCode.trim()) {
    currentUiLang = langCode.trim().toLowerCase();
  }
});

ipcMain.on('rustnet:inspect-at', (_event, { x, y }) => {
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.webContents.inspectElement(Math.round(Number(x) || 0), Math.round(Number(y) || 0));
  }
});

ipcMain.handle('rustnet:toggle-devtools', () => {
  const opened = toggleDevToolsSmart(null);
  return { ok: true, opened };
});

ipcMain.handle('rustnet:close-devtools', () => {
  const closed = closeAllDevTools();
  return { ok: true, closed };
});

// DRM diagnostics
ipcMain.handle('rustnet:get-drm-status', () => {
  return { ...drmStatus };
});

// Per-tab audio mute & Picture-in-Picture & Suspend
ipcMain.handle('rustnet:set-tab-muted', (_event, { tabId, muted }) => {
  const entry = tabViews.get(tabId);
  if (!entry || entry.view.webContents.isDestroyed()) return { ok: false };
  entry.view.webContents.setAudioMuted(Boolean(muted));
  sendToRenderer('rustnet:tab-updated', { tabId, muted: Boolean(muted) });
  return { ok: true, muted: Boolean(muted) };
});

ipcMain.handle('rustnet:toggle-pip', async (_event, { tabId }) => {
  const entry = tabViews.get(tabId);
  if (!entry || entry.view.webContents.isDestroyed()) {
    return { ok: false, error: 'Pestaña sin contenido web' };
  }
  try {
    const res = await entry.view.webContents.executeJavaScript(`(async () => {
      try {
        if (document.pictureInPictureElement) {
          await document.exitPictureInPicture();
          return { ok: true, active: false };
        }
        const videos = Array.from(document.querySelectorAll('video')).filter(v => v.readyState >= 1 || v.currentSrc);
        const video = videos.sort((a, b) => (b.clientWidth * b.clientHeight) - (a.clientWidth * a.clientHeight))[0];
        if (!video) return { ok: false, error: 'No se encontró ningún video activo en la página' };
        video.removeAttribute('disablePictureInPicture');
        await video.requestPictureInPicture();
        return { ok: true, active: true };
      } catch (e) {
        return { ok: false, error: String(e && e.message || e) };
      }
    })()`, true);
    return res || { ok: false, error: 'PiP no disponible' };
  } catch (err) {
    return { ok: false, error: String(err?.message || err) };
  }
});

ipcMain.handle('rustnet:suspend-tab', (_event, { tabId }) => {
  const entry = tabViews.get(tabId);
  if (!entry) return { ok: false };
  try {
    if (mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.contentView.removeChildView(entry.view);
    }
    if (!entry.view.webContents.isDestroyed()) {
      entry.view.webContents.close();
    }
  } catch {}
  tabViews.delete(tabId);
  if (activeTabId === tabId) currentViewVisible = false;
  layoutActiveView();
  return { ok: true };
});

// Capture screenshot PNG & export PDF
ipcMain.handle('rustnet:capture-screenshot', async (_event, { tabId }) => {
  try {
    const entry = tabId ? tabViews.get(tabId) : null;
    const wc =
      entry && !entry.view.webContents.isDestroyed() && currentViewVisible
        ? entry.view.webContents
        : mainWindow && !mainWindow.isDestroyed()
        ? mainWindow.webContents
        : null;
    if (!wc) return { ok: false, error: 'No hay vista disponible' };
    const img = await wc.capturePage();
    const safeName = sanitizeDownloadTitle((wc.getTitle() || 'captura') + '.png');
    const res = await dialog.showSaveDialog(mainWindow, {
      defaultPath: path.join(app.getPath('downloads'), safeName),
      filters: [{ name: 'PNG Image', extensions: ['png'] }],
    });
    if (res.canceled || !res.filePath) return { ok: false, canceled: true };
    fs.writeFileSync(res.filePath, img.toPNG());
    return { ok: true, filePath: res.filePath };
  } catch (err) {
    return { ok: false, error: String(err?.message || err) };
  }
});

ipcMain.handle('rustnet:export-pdf', async (_event, { tabId }) => {
  try {
    const entry = tabId ? tabViews.get(tabId) : null;
    const wc =
      entry && !entry.view.webContents.isDestroyed() && currentViewVisible
        ? entry.view.webContents
        : mainWindow && !mainWindow.isDestroyed()
        ? mainWindow.webContents
        : null;
    if (!wc) return { ok: false, error: 'No hay vista disponible' };
    const safeName = sanitizeDownloadTitle((wc.getTitle() || 'pagina') + '.pdf');
    const res = await dialog.showSaveDialog(mainWindow, {
      defaultPath: path.join(app.getPath('downloads'), safeName),
      filters: [{ name: 'PDF Document', extensions: ['pdf'] }],
    });
    if (res.canceled || !res.filePath) return { ok: false, canceled: true };
    const pdfBuf = await wc.printToPDF({ printBackground: true, preferCSSPageSize: true });
    fs.writeFileSync(res.filePath, pdfBuf);
    return { ok: true, filePath: res.filePath };
  } catch (err) {
    return { ok: false, error: String(err?.message || err) };
  }
});

// Split View IPC
ipcMain.handle('rustnet:set-split-view', (_event, payload) => {
  const enabled = Boolean(payload?.enabled);
  const ratio = Number(payload?.ratio);
  const rawUrl = payload?.url;
  splitState.enabled = enabled;
  if (Number.isFinite(ratio)) splitState.ratio = Math.min(0.75, Math.max(0.25, ratio));
  if (enabled) {
    const sv = getOrCreateSplitView();
    if (rawUrl) {
      const safe = safeHttpUrl(rawUrl);
      if (safe && sv.webContents.getURL() !== safe) {
        splitState.url = safe;
        sv.webContents.loadURL(safe).catch(() => {});
      }
    }
  }
  layoutActiveView();
  return { ok: true, ...splitState };
});

// Power Tools: network log, block log, config, rules, scripts, UA overrides, DoH
ipcMain.handle('rustnet:get-network-log', (_event, { tabId }) => {
  if (!powerTools) return [];
  return powerTools.getNetworkLog(tabId || activeTabId);
});

ipcMain.handle('rustnet:clear-network-log', (_event, { tabId }) => {
  if (powerTools) powerTools.clearNetworkLog(tabId || activeTabId);
  return { ok: true };
});

ipcMain.handle('rustnet:get-block-log', () => {
  return powerTools ? powerTools.getBlockLog() : [];
});

ipcMain.handle('rustnet:clear-block-log', () => {
  if (powerTools) powerTools.clearBlockLog();
  return { ok: true };
});

ipcMain.handle('rustnet:get-power-config', () => {
  return powerTools ? powerTools.config : { customRules: [], userScripts: [], siteOverrides: [], doh: { provider: 'default', customUrl: '' }, unpackedExtensions: [] };
});

ipcMain.handle('rustnet:save-custom-rules', (_event, rules) => {
  if (!powerTools || !Array.isArray(rules)) return { ok: false };
  powerTools.config.customRules = rules;
  powerTools.save();
  if (typeof setCustomRules === 'function') setCustomRules(rules);
  return { ok: true };
});

ipcMain.handle('rustnet:save-user-scripts', (_event, scripts) => {
  if (!powerTools || !Array.isArray(scripts)) return { ok: false };
  powerTools.config.userScripts = scripts;
  powerTools.save();
  for (const entry of tabViews.values()) {
    entry.lastJsUrl = '';
    applyTabAdShield(entry);
  }
  return { ok: true };
});

ipcMain.handle('rustnet:save-site-overrides', (_event, overrides) => {
  if (!powerTools || !Array.isArray(overrides)) return { ok: false };
  powerTools.config.siteOverrides = overrides;
  powerTools.save();
  for (const entry of tabViews.values()) {
    applyTabAdShield(entry);
  }
  return { ok: true };
});

ipcMain.handle('rustnet:save-doh', (_event, dohCfg) => {
  if (!powerTools) return { ok: false };
  powerTools.config.doh = {
    provider: String(dohCfg?.provider || 'default'),
    customUrl: String(dohCfg?.customUrl || ''),
  };
  powerTools.save();
  return powerTools.applyDoh(app);
});

// Site Storage Inspector (Cookies, localStorage, sessionStorage) & Per-Site Clear
ipcMain.handle('rustnet:get-site-storage', async (_event, { tabId }) => {
  const entry = tabViews.get(tabId || activeTabId);
  if (!entry || entry.view.webContents.isDestroyed()) {
    return { ok: false, origin: '', cookies: [], localStorage: [], sessionStorage: [], error: 'Abrí una página web primero' };
  }
  const wc = entry.view.webContents;
  const pageUrl = wc.getURL() || entry.url || '';
  let origin = '';
  try {
    origin = new URL(pageUrl).origin;
  } catch {
    return { ok: false, origin: '', cookies: [], localStorage: [], sessionStorage: [], error: 'URL inválida' };
  }
  try {
    const cookies = await wc.session.cookies.get({ url: pageUrl }).catch(() => []);
    const storage = await wc.executeJavaScript(`(() => {
      const readStore = (s) => {
        const out = [];
        try {
          for (let i = 0; i < Math.min(s.length, 200); i++) {
            const k = s.key(i);
            if (k !== null) out.push({ key: k, value: String(s.getItem(k) || '') });
          }
        } catch {}
        return out;
      };
      return { localStorage: readStore(window.localStorage), sessionStorage: readStore(window.sessionStorage) };
    })()`, true).catch(() => ({ localStorage: [], sessionStorage: [] }));

    return {
      ok: true,
      origin,
      cookies: cookies.map((c) => ({
        name: c.name,
        value: c.value,
        domain: c.domain || '',
        path: c.path || '/',
        secure: Boolean(c.secure),
        httpOnly: Boolean(c.httpOnly),
        sameSite: c.sameSite || 'unspecified',
        expirationDate: c.expirationDate,
      })),
      localStorage: storage.localStorage || [],
      sessionStorage: storage.sessionStorage || [],
    };
  } catch (err) {
    return { ok: false, origin, cookies: [], localStorage: [], sessionStorage: [], error: String(err?.message || err) };
  }
});

ipcMain.handle('rustnet:delete-cookie', async (_event, { tabId, name }) => {
  const entry = tabViews.get(tabId || activeTabId);
  if (!entry || entry.view.webContents.isDestroyed()) return { ok: false };
  const pageUrl = entry.view.webContents.getURL() || entry.url || '';
  try {
    await entry.view.webContents.session.cookies.remove(pageUrl, String(name));
    return { ok: true };
  } catch (err) {
    return { ok: false, error: String(err?.message || err) };
  }
});

ipcMain.handle('rustnet:set-local-storage', async (_event, { tabId, store, key, value }) => {
  const entry = tabViews.get(tabId || activeTabId);
  if (!entry || entry.view.webContents.isDestroyed()) return { ok: false };
  const target = store === 'session' ? 'sessionStorage' : 'localStorage';
  try {
    await entry.view.webContents.executeJavaScript(
      `window.${target}.setItem(${JSON.stringify(String(key))}, ${JSON.stringify(String(value))}); true;`,
      true
    );
    return { ok: true };
  } catch (err) {
    return { ok: false, error: String(err?.message || err) };
  }
});

ipcMain.handle('rustnet:delete-local-storage', async (_event, { tabId, store, key }) => {
  const entry = tabViews.get(tabId || activeTabId);
  if (!entry || entry.view.webContents.isDestroyed()) return { ok: false };
  const target = store === 'session' ? 'sessionStorage' : 'localStorage';
  try {
    await entry.view.webContents.executeJavaScript(
      `window.${target}.removeItem(${JSON.stringify(String(key))}); true;`,
      true
    );
    return { ok: true };
  } catch (err) {
    return { ok: false, error: String(err?.message || err) };
  }
});

ipcMain.handle('rustnet:clear-site-data', async (_event, { tabId, url }) => {
  const entry = tabViews.get(tabId || activeTabId);
  const targetUrl = url || entry?.view?.webContents?.getURL() || entry?.url || '';
  if (!targetUrl || !targetUrl.startsWith('http')) {
    return { ok: false, error: 'URL inválida' };
  }
  try {
    const origin = new URL(targetUrl).origin;
    const ses = entry && !entry.view.webContents.isDestroyed()
      ? entry.view.webContents.session
      : session.fromPartition('persist:rustnet-main');
    await ses.clearStorageData({
      origin,
      storages: ['cookies', 'localstorage', 'indexdb', 'cachestorage', 'serviceworkers', 'shadercache', 'websql'],
    });
    if (entry && !entry.view.webContents.isDestroyed()) {
      await entry.view.webContents.executeJavaScript('try{sessionStorage.clear()}catch{}', true).catch(() => {});
    }
    return { ok: true, origin };
  } catch (err) {
    return { ok: false, error: String(err?.message || err) };
  }
});

// Real unpacked Chromium extensions support
async function loadExtCompat(targetSession, extPath) {
  if (targetSession.extensions && typeof targetSession.extensions.loadExtension === 'function') {
    return await targetSession.extensions.loadExtension(extPath, { allowFileAccess: true });
  }
  return await targetSession.loadExtension(extPath, { allowFileAccess: true });
}

async function removeExtCompat(targetSession, extId) {
  if (targetSession.extensions && typeof targetSession.extensions.removeExtension === 'function') {
    return targetSession.extensions.removeExtension(extId);
  }
  return targetSession.removeExtension(extId);
}

ipcMain.handle('rustnet:get-unpacked-extensions', () => {
  return powerTools ? powerTools.config.unpackedExtensions : [];
});

ipcMain.handle('rustnet:pick-unpacked-extension', async () => {
  if (!mainWindow || mainWindow.isDestroyed()) return { ok: false };
  const picked = await dialog.showOpenDialog(mainWindow, {
    title: 'Seleccionar carpeta de extensión (con manifest.json)',
    properties: ['openDirectory'],
  });
  if (picked.canceled || !picked.filePaths || !picked.filePaths[0]) {
    return { ok: false, canceled: true };
  }
  const extPath = picked.filePaths[0];
  if (!fs.existsSync(path.join(extPath, 'manifest.json'))) {
    return { ok: false, error: 'La carpeta no contiene manifest.json' };
  }
  try {
    const ext = await loadExtCompat(session.fromPartition('persist:rustnet-main'), extPath);
    const info = {
      id: ext.id,
      name: ext.name || path.basename(extPath),
      version: ext.version || '1.0',
      path: extPath,
    };
    if (powerTools) {
      powerTools.config.unpackedExtensions = [
        ...powerTools.config.unpackedExtensions.filter((e) => e.id !== info.id && e.path !== info.path),
        info,
      ];
      powerTools.save();
    }
    return { ok: true, extension: info };
  } catch (err) {
    return { ok: false, error: String(err?.message || err) };
  }
});

ipcMain.handle('rustnet:remove-unpacked-extension', async (_event, { id }) => {
  try {
    if (id) {
      await removeExtCompat(session.fromPartition('persist:rustnet-main'), String(id)).catch(() => {});
    }
    if (powerTools) {
      powerTools.config.unpackedExtensions = powerTools.config.unpackedExtensions.filter((e) => e.id !== id);
      powerTools.save();
    }
    return { ok: true };
  } catch (err) {
    return { ok: false, error: String(err?.message || err) };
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
      const videos = Array.isArray(report.media.videos) ? report.media.videos : [];
      const existing = new Set(videos.map((v) => v.url));
      const pageUrl = entry.view.webContents.getURL() || entry.url || '';
      const isYtPage = isYouTubeHost(pageUrl);
      const hasYouTubeItem = isYtPage || videos.some((v) => v.source === 'youtube' || v.format === 'YOUTUBE');
      for (const item of entry.detectedMedia.values()) {
        if (existing.has(item.url)) continue;
        // On YouTube, hide raw googlevideo/videoplayback byte-range & SABR chunk noise
        if (hasYouTubeItem && (item.isSabr || (item.url && item.url.includes('googlevideo.com/videoplayback')))) {
          continue;
        }
        videos.push(item);
        existing.add(item.url);
      }
      report.media.videos = videos;
    }
    return { ok: true, report };
  } catch (err) {
    return { ok: false, error: String(err?.message || err) };
  }
});

function cleanMediaDownloadUrl(raw) {
  const safe = safeHttpUrl(raw);
  if (!safe) return null;
  try {
    const u = new URL(safe);
    if (u.hostname.endsWith('googlevideo.com') && u.pathname.includes('videoplayback')) {
      u.searchParams.delete('range');
      u.searchParams.delete('rn');
      u.searchParams.delete('rbuf');
      u.searchParams.delete('ump');
      u.searchParams.delete('sabr');
      return u.toString();
    }
  } catch {}
  return safe;
}

ipcMain.handle('rustnet:download-media', async (_event, { tabId, url, filename }) => {
  const safe = cleanMediaDownloadUrl(url);
  if (!safe) return { ok: false, error: 'Invalid media URL' };
  try {
    const entry = tabViews.get(tabId);
    const desiredName = filename ? String(filename).trim() : '';
    const wc =
      entry && !entry.view.webContents.isDestroyed()
        ? entry.view.webContents
        : mainWindow && !mainWindow.isDestroyed()
          ? mainWindow.webContents
          : null;
    if (!wc) return { ok: false, error: 'No window available' };

    const detected = entry?.detectedMedia?.get(safe);
    const isGv = safe.includes('googlevideo.com');
    const ref = isGv
      ? 'https://www.youtube.com/'
      : (detected?.referer || (entry ? wc.getURL() || entry.url : ''));
    if (ref && typeof wc.session.__rustnetSetDownloadReferer === 'function') {
      wc.session.__rustnetSetDownloadReferer(safe, ref);
    }
    if (desiredName && typeof wc.session.__rustnetSetDownloadName === 'function') {
      wc.session.__rustnetSetDownloadName(safe, desiredName);
    }
    wc.downloadURL(safe);
    return { ok: true };
  } catch (err) {
    return { ok: false, error: String(err?.message || err) };
  }
});

const ALLOWED_YTDLP_QUALITIES = new Set(['best', '1080', '720', '480', '360', 'audio']);

function normalizeYtDlpQuality(raw) {
  const q = String(raw || 'best').toLowerCase().trim();
  return ALLOWED_YTDLP_QUALITIES.has(q) ? q : 'best';
}

function buildYtDlpFormatSpec(quality, hasFfmpeg) {
  if (quality === 'audio') {
    return hasFfmpeg ? 'ba/b' : 'ba[ext=m4a]/ba/b';
  }
  if (quality === '1080' || quality === '720' || quality === '480' || quality === '360') {
    const h = Number(quality);
    if (hasFfmpeg) {
      return `bv*[height<=${h}][ext=mp4]+ba[ext=m4a]/bv*[height<=${h}]+ba/b[height<=${h}][ext=mp4]/b[height<=${h}]/b[ext=mp4]/b`;
    }
    return `b[height<=${h}][ext=mp4][vcodec!=none][acodec!=none]/b[height<=${h}][ext=mp4]/b[ext=mp4][vcodec!=none][acodec!=none]/b[ext=mp4]/b`;
  }
  if (hasFfmpeg) {
    return 'bv*[ext=mp4]+ba[ext=m4a]/bv*+ba/b[ext=mp4]/b';
  }
  return 'b[ext=mp4][vcodec!=none][acodec!=none]/b[ext=mp4]/b';
}

function runYtDlpDownload(bin, safeUrl, title, ffmpegBin, allowFallback = true, rawQuality = 'best') {
  const quality = normalizeYtDlpQuality(rawQuality);
  const hasFfmpeg = Boolean(ffmpegBin && fs.existsSync(ffmpegBin));
  const isAudio = quality === 'audio';
  const formatSpec = buildYtDlpFormatSpec(quality, hasFfmpeg);
  const command = isAudio
    ? `yt-dlp -f "${formatSpec}" ${hasFfmpeg ? '-x --audio-format mp3' : ''} "${safeUrl}"`.replace(/\s+/g, ' ')
    : `yt-dlp -f "${formatSpec}" --merge-output-format mp4 "${safeUrl}"`;

  const downloadsDir = app.getPath('downloads');
  const cleanTitle = sanitizeDownloadTitle(String(title || '').replace(/\.(mp4|webm|mkv|mp3|m4a)$/i, ''));
  const qualityTag = quality === 'best' ? '' : isAudio ? ' (audio)' : ` (${quality}p)`;
  const displayExt = isAudio ? (hasFfmpeg ? 'mp3' : 'm4a') : 'mp4';
  const displayFilename = `${cleanTitle}${qualityTag}.${displayExt}`;
  const id = `ytdlp-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
  const outputTemplate = path.join(downloadsDir, `%(title).100s${qualityTag}.%(ext)s`);

  const args = [
    '--newline',
    '--no-warnings',
    '--no-playlist',
    '--no-keep-fragments',
    '--windows-filenames',
  ];

  if (isAudio) {
    if (hasFfmpeg) {
      args.push(
        '--ffmpeg-location',
        path.dirname(ffmpegBin),
        '-f',
        formatSpec,
        '-x',
        '--audio-format',
        'mp3',
        '--audio-quality',
        '0'
      );
    } else {
      args.push('-f', formatSpec);
    }
  } else if (hasFfmpeg) {
    // Only merge separate HD video + audio when ffmpeg exists; otherwise yt-dlp leaves split part files!
    const sortSpec = quality === 'best' ? 'vcodec:h264,res,acodec:m4a' : `vcodec:h264,res:${quality},acodec:m4a`;
    args.push(
      '--ffmpeg-location',
      path.dirname(ffmpegBin),
      '-S',
      sortSpec,
      '-f',
      formatSpec,
      '--merge-output-format',
      'mp4',
      '--remux-video',
      'mp4'
    );
  } else {
    // Guaranteed single pre-muxed .mp4 file with both video & audio (never downloads unmerged parts)
    args.push('-f', formatSpec);
  }

  args.push('--print', 'after_move:RUSTNET_FILE:%(filepath)s', '-o', outputTemplate, safeUrl);

  let proc;
  try {
    proc = spawn(bin, args, { shell: false, windowsHide: true });
  } catch (err) {
    if (err && err.code === 'ENOENT') {
      return Promise.resolve({ ok: false, missingYtDlp: true, command });
    }
    return Promise.resolve({ ok: false, error: String(err?.message || err), command });
  }

  return new Promise((resolve) => {
    let settled = false;
    let totalMb = 0;
    let downloadedMb = 0;
    let finalPath = '';
    let finalFilename = displayFilename;
    let lastErrorLine = '';

    const emitUpdate = (status, extraError) => {
      sendToRenderer('rustnet:download-update', {
        id,
        filename: finalFilename,
        url: safeUrl,
        domain: 'youtube.com',
        totalMb: totalMb || downloadedMb || 0,
        downloadedMb,
        status,
        savePath: finalPath || undefined,
        error: extraError || undefined,
      });
    };

    const handleChunk = (buf, isErr) => {
      const text = buf.toString('utf8');
      for (const rawLine of text.split(/\r?\n/)) {
        const line = rawLine.trim();
        if (!line) continue;
        if (line.startsWith('RUSTNET_FILE:')) {
          const fp = line.slice('RUSTNET_FILE:'.length).trim();
          if (fp) {
            finalPath = fp;
            finalFilename = path.basename(fp) || displayFilename;
            downloadSavePaths.set(id, fp);
          }
          continue;
        }
        const mergeMatch = line.match(/^\[(?:Merger|VideoRemuxer|ExtractAudio)\]\s+(?:Merging formats into|Remuxing video into|Destination:)\s+"?([^"]+)"?$/i);
        if (mergeMatch && mergeMatch[1]) {
          finalPath = mergeMatch[1].trim();
          finalFilename = path.basename(finalPath) || displayFilename;
          downloadSavePaths.set(id, finalPath);
          continue;
        }
        const m = line.match(/\[download\]\s+([\d.]+)%\s+of\s+~?([\d.]+)\s*(B|KiB|MiB|GiB|KB|MB|GB)/i);
        if (m) {
          const pct = Math.min(100, Math.max(0, parseFloat(m[1]) || 0));
          const tot = parseSizeToMb(m[2], m[3]);
          if (tot > 0) {
            totalMb = tot;
            downloadedMb = Number(((tot * pct) / 100).toFixed(1));
          }
          emitUpdate('downloading');
          continue;
        }
        if (isErr && /error:/i.test(line)) {
          lastErrorLine = line;
        }
      }
    };

    proc.once('error', (err) => {
      activeYtDlpProcs.delete(id);
      if (!settled) {
        settled = true;
        if (err && err.code === 'ENOENT') {
          resolve({ ok: false, missingYtDlp: true, command });
        } else {
          resolve({ ok: false, error: String(err?.message || err), command });
        }
      } else {
        emitUpdate('cancelled', String(err?.message || err));
      }
    });

    proc.once('spawn', () => {
      activeYtDlpProcs.set(id, proc);
      emitUpdate('downloading');
      if (!settled) {
        settled = true;
        resolve({ ok: true, id, filename: finalFilename });
      }
    });

    proc.stdout?.on('data', (d) => handleChunk(d, false));
    proc.stderr?.on('data', (d) => handleChunk(d, true));

    proc.once('close', (code) => {
      const wasActive = activeYtDlpProcs.delete(id);
      if (!wasActive && settled) {
        return;
      }
      if (code === 0) {
        if (!totalMb && downloadedMb) totalMb = downloadedMb;
        if (totalMb) downloadedMb = totalMb;
        emitUpdate('completed');
      } else if (hasFfmpeg && allowFallback) {
        // If merged HD or audio conversion failed for any reason, fall back automatically to single direct format
        emitUpdate('cancelled', isAudio ? 'Reintentando en audio directo…' : 'Reintentando en MP4 directo…');
        runYtDlpDownload(bin, safeUrl, title, '', false, quality).catch(() => {});
      } else {
        emitUpdate('cancelled', lastErrorLine || (isAudio ? 'No se pudo descargar el audio' : 'No se pudo descargar el video en MP4'));
        if (!settled) {
          settled = true;
          resolve({ ok: false, error: lastErrorLine || 'No se pudo descargar el video', command });
        }
      }
    });
  });
}

ipcMain.handle('rustnet:download-with-ytdlp', async (_event, { url, title, quality }) => {
  const safeUrl = isSafeYouTubeUrl(url);
  if (!safeUrl) return { ok: false, error: 'URL de YouTube no válida' };

  const safeQuality = normalizeYtDlpQuality(quality);
  const command = `yt-dlp -f "${buildYtDlpFormatSpec(safeQuality, true)}" --merge-output-format mp4 "${safeUrl}"`;
  let bin = resolveYtDlpBinary();
  if (bin === 'yt-dlp') {
    // Check if global yt-dlp exists or install standalone silently
    try {
      await new Promise((res, rej) => {
        const probe = spawn(bin, ['--version'], { shell: false, windowsHide: true });
        probe.once('error', rej);
        probe.once('close', (c) => (c === 0 ? res() : rej(new Error('missing'))));
      });
    } catch {
      try {
        bin = await ensureYtDlpBinary();
      } catch (err) {
        return {
          ok: false,
          error: `No se pudo preparar el descargador automático (${String(err?.message || err)}). Revisá tu conexión y volvé a intentarlo.`,
          command,
        };
      }
    }
  }

  let ffmpegBin = resolveFfmpegBinary();
  if (!ffmpegBin && process.platform === 'win32') {
    // Auto-install static ffmpeg silently once so 1080p merges into a single .mp4 (if it fails, progressive MP4 fallback still works!)
    ffmpegBin = await ensureFfmpegBinary().catch(() => '');
  }

  let result = await runYtDlpDownload(bin, safeUrl, title, ffmpegBin, true, safeQuality);

  // Fallback if global binary vanished
  if (!result.ok && result.missingYtDlp) {
    try {
      bin = await ensureYtDlpBinary();
      result = await runYtDlpDownload(bin, safeUrl, title, ffmpegBin, true, safeQuality);
    } catch (err) {
      return {
        ok: false,
        error: `No se pudo preparar el descargador automático (${String(err?.message || err)}). Revisá tu conexión y volvé a intentarlo.`,
        command,
      };
    }
  }

  return result;
});

function uniqueDownloadPath(dir, rawName) {
  const safe = sanitizeDownloadTitle(path.basename(String(rawName || 'archivo')));
  const ext = path.extname(safe);
  const base = ext ? safe.slice(0, -ext.length) : safe;
  let candidate = path.join(dir, safe);
  let i = 1;
  while (fs.existsSync(candidate) || fs.existsSync(`${candidate}.part`)) {
    candidate = path.join(dir, `${base} (${i})${ext}`);
    i++;
  }
  return candidate;
}

function filenameFromResponse(res, fallbackUrl) {
  const cd = String(res?.headers?.['content-disposition'] || '');
  const utf8Match = cd.match(/filename\*\s*=\s*UTF-8''([^;]+)/i);
  if (utf8Match && utf8Match[1]) {
    try {
      return decodeURIComponent(utf8Match[1].trim().replace(/^"|"$/g, ''));
    } catch {}
  }
  const plainMatch = cd.match(/filename\s*=\s*"?([^";]+)"?/i);
  if (plainMatch && plainMatch[1]) {
    return plainMatch[1].trim();
  }
  try {
    const u = new URL(fallbackUrl);
    const base = decodeURIComponent(path.basename(u.pathname || ''));
    if (base && base !== '/' && base.length <= 140) return base;
  } catch {}
  return `descarga-${Date.now()}`;
}

function probeUrlMeta(rawUrl, redirectsLeft = 6, extraHeaders = {}, timeoutMs = 15000) {
  return new Promise((resolve, reject) => {
    let parsed;
    try {
      parsed = new URL(rawUrl);
    } catch {
      return reject(new Error('Enlace no válido'));
    }
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return reject(new Error('Solo se admiten enlaces http o https'));
    }
    const mod = parsed.protocol === 'https:' ? https : http;
    const reqHeaders = {
      'User-Agent': extraHeaders['User-Agent'] || 'Mozilla/5.0 RustNet-Browser/1.0',
      Range: 'bytes=0-0',
    };
    if (extraHeaders.Cookie) reqHeaders.Cookie = extraHeaders.Cookie;
    if (extraHeaders.Referer) reqHeaders.Referer = extraHeaders.Referer;

    const req = mod.request(
      parsed.toString(),
      {
        method: 'GET',
        headers: reqHeaders,
      },
      (res) => {
        const status = res.statusCode || 0;
        if (status >= 300 && status < 400 && res.headers.location) {
          res.resume();
          if (redirectsLeft <= 0) return reject(new Error('Demasiadas redirecciones'));
          let nextUrl;
          try {
            nextUrl = new URL(res.headers.location, parsed).toString();
          } catch {
            return reject(new Error('Redirección inválida'));
          }
          return resolve(probeUrlMeta(nextUrl, redirectsLeft - 1, extraHeaders, timeoutMs));
        }
        res.resume();
        req.destroy();
        if (status >= 400) {
          return reject(new Error(`El servidor respondió con error ${status}`));
        }
        const cr = String(res.headers['content-range'] || '');
        const crTotal = cr.match(/\/(\d+)$/);
        const totalBytes = crTotal
          ? parseInt(crTotal[1], 10)
          : parseInt(String(res.headers['content-length'] || '0'), 10) || 0;
        const acceptRanges =
          status === 206 || String(res.headers['accept-ranges'] || '').toLowerCase().includes('bytes');
        resolve({
          finalUrl: parsed.toString(),
          totalBytes: Number.isFinite(totalBytes) ? totalBytes : 0,
          acceptRanges,
          filename: filenameFromResponse(res, parsed.toString()),
        });
      }
    );
    req.setTimeout(timeoutMs, () => req.destroy(new Error('Tiempo de espera agotado')));
    req.on('error', reject);
    req.end();
  });
}

async function startTurboDownloadTask({ safeUrl, filename, extraHeaders = {}, preProbedMeta = null }) {
  const id = `turbo-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
  let domain = 'web';
  try {
    domain = new URL(safeUrl).hostname.replace(/^www\./, '');
  } catch {}

  let meta = preProbedMeta;
  if (!meta) {
    if (!globalTurboDownloadsEnabled) {
      try {
        const parsed = new URL(safeUrl);
        meta = {
          finalUrl: safeUrl,
          totalBytes: 0,
          acceptRanges: false,
          filename: filename ? sanitizeDownloadTitle(filename) : decodeURIComponent(parsed.pathname.split('/').pop() || 'download.bin')
        };
      } catch {
        meta = { finalUrl: safeUrl, totalBytes: 0, acceptRanges: false, filename: filename || 'download.bin' };
      }
    } else {
      try {
        meta = await probeUrlMeta(safeUrl, 6, extraHeaders);
      } catch (err) {
        meta = { finalUrl: safeUrl, totalBytes: 0, acceptRanges: false, filename: filename || 'download.bin' };
      }
    }
  }

  const downloadsDir = app.getPath('downloads');
  const chosenName = filename ? sanitizeDownloadTitle(filename) : meta.filename;
  const finalPath = uniqueDownloadPath(downloadsDir, chosenName);
  const partPath = `${finalPath}.part`;
  const displayName = path.basename(finalPath);
  const totalBytes = meta.totalBytes || 0;
  const totalMb = totalBytes > 0 ? Number((totalBytes / (1024 * 1024)).toFixed(1)) : 0;
  const useParallel = globalTurboDownloadsEnabled && meta.acceptRanges && totalBytes >= 2 * 1024 * 1024;
  const connections = useParallel ? 4 : 1;

  const state = {
    cancelled: false,
    reqs: [],
    partPath,
    finalPath,
    displayName,
    url: meta.finalUrl,
    domain,
    totalMb,
  };
  activeTurboDownloads.set(id, state);

  let receivedBytes = 0;
  let speedStartAt = Date.now();
  let speedStartBytes = 0;
  let lastSpeedMbps = 0;
  let lastEmitAt = 0;

  const emitProgress = (status, force = false) => {
    const now = Date.now();
    if (!force && status === 'downloading' && now - lastEmitAt < 180) return;
    lastEmitAt = now;
    const elapsedSec = (now - speedStartAt) / 1000;
    if (elapsedSec >= 0.4) {
      const deltaBytes = receivedBytes - speedStartBytes;
      lastSpeedMbps = Number(Math.max(0, deltaBytes / (1024 * 1024) / elapsedSec).toFixed(1));
      speedStartAt = now;
      speedStartBytes = receivedBytes;
    }
    const dlMb = Number((receivedBytes / (1024 * 1024)).toFixed(1));
    sendToRenderer('rustnet:download-update', {
      id,
      filename: displayName,
      url: meta.finalUrl,
      domain,
      totalMb: status === 'completed' ? (totalMb || dlMb) : totalMb,
      downloadedMb: status === 'completed' ? (totalMb || dlMb) : dlMb,
      speedMbps: status === 'downloading' ? lastSpeedMbps : 0,
      status,
      savePath: status === 'completed' ? finalPath : undefined,
    });
  };

  emitProgress('downloading', true);

  const runChunk = (start, end, fd) =>
    new Promise((resolve, reject) => {
      if (state.cancelled) return reject(new Error('Cancelado'));
      const parsed = new URL(meta.finalUrl);
      const mod = parsed.protocol === 'https:' ? https : http;
      const headers = { 'User-Agent': extraHeaders['User-Agent'] || 'Mozilla/5.0 RustNet-Browser/1.0' };
      if (extraHeaders.Cookie) headers.Cookie = extraHeaders.Cookie;
      if (extraHeaders.Referer) headers.Referer = extraHeaders.Referer;
      if (useParallel) headers.Range = `bytes=${start}-${end}`;
      const req = mod.get(parsed.toString(), { headers }, (res) => {
        const status = res.statusCode || 0;
        if (status >= 400) {
          res.resume();
          return reject(new Error(`HTTP ${status}`));
        }
        let offset = start;
        res.on('data', (chunk) => {
          if (state.cancelled) {
            res.destroy();
            return;
          }
          try {
            fs.writeSync(fd, chunk, 0, chunk.length, offset);
            offset += chunk.length;
            receivedBytes += chunk.length;
            emitProgress('downloading', false);
          } catch (e) {
            res.destroy(e);
          }
        });
        res.on('end', () => resolve());
        res.on('error', reject);
      });
      state.reqs.push(req);
      req.on('error', (err) => {
        if (state.cancelled) return reject(new Error('Cancelado'));
        reject(err);
      });
    });

  (async () => {
    let fd = null;
    try {
      fd = fs.openSync(partPath, 'w');
      if (useParallel) {
        fs.ftruncateSync(fd, totalBytes);
        const chunkSize = Math.ceil(totalBytes / connections);
        const tasks = [];
        for (let i = 0; i < connections; i++) {
          const s = i * chunkSize;
          const e = Math.min(totalBytes - 1, s + chunkSize - 1);
          if (s <= e) tasks.push(runChunk(s, e, fd));
        }
        await Promise.all(tasks);
      } else {
        await runChunk(0, 0, fd);
      }
      fs.closeSync(fd);
      fd = null;
      if (state.cancelled) {
        fs.unlink(partPath, () => {});
        return;
      }
      fs.renameSync(partPath, finalPath);
      downloadSavePaths.set(id, finalPath);
      activeTurboDownloads.delete(id);
      emitProgress('completed', true);
    } catch {
      if (fd !== null) {
        try {
          fs.closeSync(fd);
        } catch {}
      }
      fs.unlink(partPath, () => {});
      if (!state.cancelled) {
        activeTurboDownloads.delete(id);
        emitProgress('cancelled', true);
      }
    }
  })();

  return { ok: true, id, filename: displayName, parallel: useParallel, connections };
}

ipcMain.handle('rustnet:turbo-download', async (_event, { url, filename }) => {
  const safe = safeHttpUrl(url);
  if (!safe) return { ok: false, error: 'Enlace no válido' };
  return startTurboDownloadTask({ safeUrl: safe, filename });
});

ipcMain.handle('rustnet:open-download-file', async (_event, { id, filename }) => {
  try {
    const trackedPath = id ? downloadSavePaths.get(id) : '';
    if (trackedPath && fs.existsSync(trackedPath)) {
      const errMsg = await shell.openPath(trackedPath);
      if (errMsg) return { ok: false, error: errMsg };
      return { ok: true };
    }
    const downloadsDir = app.getPath('downloads');
    if (filename && typeof filename === 'string') {
      const safeName = path.basename(filename);
      const candidate = path.join(downloadsDir, safeName);
      if (candidate.startsWith(downloadsDir) && fs.existsSync(candidate)) {
        const errMsg = await shell.openPath(candidate);
        if (errMsg) return { ok: false, error: errMsg };
        return { ok: true };
      }
    }
    return { ok: false, error: 'El archivo no se encontró en Descargas' };
  } catch (err) {
    return { ok: false, error: String(err?.message || err) };
  }
});

ipcMain.handle('rustnet:show-download-in-folder', async (_event, { id, filename }) => {
  try {
    const trackedPath = id ? downloadSavePaths.get(id) : '';
    if (trackedPath && fs.existsSync(trackedPath)) {
      shell.showItemInFolder(trackedPath);
      return { ok: true, mode: 'file' };
    }
    const downloadsDir = app.getPath('downloads');
    if (filename && typeof filename === 'string') {
      const safeName = path.basename(filename);
      const candidate = path.join(downloadsDir, safeName);
      if (candidate.startsWith(downloadsDir) && fs.existsSync(candidate)) {
        shell.showItemInFolder(candidate);
        return { ok: true, mode: 'file' };
      }
    }
    const errMsg = await shell.openPath(downloadsDir);
    if (errMsg) return { ok: false, error: errMsg };
    return { ok: true, mode: 'folder' };
  } catch (err) {
    return { ok: false, error: String(err?.message || err) };
  }
});

ipcMain.handle('rustnet:open-downloads-folder', async () => {
  try {
    const downloadsDir = app.getPath('downloads');
    const errMsg = await shell.openPath(downloadsDir);
    if (errMsg) return { ok: false, error: errMsg };
    return { ok: true };
  } catch (err) {
    return { ok: false, error: String(err?.message || err) };
  }
});

ipcMain.on('rustnet:download-action', (_event, { id, action }) => {
  const turbo = id ? activeTurboDownloads.get(id) : null;
  if (turbo) {
    if (action === 'cancel') {
      turbo.cancelled = true;
      activeTurboDownloads.delete(id);
      for (const req of turbo.reqs) {
        try {
          req.destroy();
        } catch {}
      }
      fs.unlink(turbo.partPath, () => {});
      sendToRenderer('rustnet:download-update', {
        id,
        filename: turbo.displayName,
        url: turbo.url,
        domain: turbo.domain,
        totalMb: turbo.totalMb,
        downloadedMb: 0,
        speedMbps: 0,
        status: 'cancelled',
      });
    }
    return;
  }
  const ytProc = id ? activeYtDlpProcs.get(id) : null;
  if (ytProc) {
    if (action === 'cancel') {
      activeYtDlpProcs.delete(id);
      try {
        ytProc.kill();
      } catch {}
      sendToRenderer('rustnet:download-update', {
        id,
        filename: 'YouTube video',
        url: '',
        domain: 'youtube.com',
        totalMb: 0,
        downloadedMb: 0,
        status: 'cancelled',
      });
    }
    return;
  }
  const item = id ? activeDownloadItems.get(id) : null;
  if (!item) return;
  try {
    if (action === 'pause' && !item.isPaused()) item.pause();
    else if (action === 'resume' && item.canResume()) item.resume();
    else if (action === 'cancel') {
      item.cancel();
      activeDownloadItems.delete(id);
    }
  } catch {
    // ignore if item already finished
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

app.whenReady().then(async () => {
  powerTools = new PowerToolsStore(app.getPath('userData'));
  if (typeof setCustomRules === 'function') {
    setCustomRules(powerTools.config.customRules);
  }
  powerTools.applyDoh(app);

  if (hasWidevineComponents) {
    try {
      await components.whenReady();
      const statusObj = typeof components.status === 'function' ? components.status() : {};
      const wv = statusObj && (statusObj['oimompecagnajdejgnnjijobebaeigek'] || Object.values(statusObj)[0]);
      drmStatus.ready = true;
      const latestBuild = detectDrmBuildInfo();
      drmStatus.isEcs = latestBuild.isEcs;
      drmStatus.ecsTag = latestBuild.ecsTag;
      drmStatus.vmpSignedByBuild = latestBuild.vmpSignedByBuild;
      drmStatus.vmpSigPresent = latestBuild.vmpSigPresent;
      drmStatus.sigFiles = latestBuild.sigFiles;
      if (!drmStatus.error && latestBuild.vmpError) drmStatus.error = latestBuild.vmpError;
      drmStatus.statusText = wv && wv.status
        ? `Widevine listo (${wv.status}${wv.version ? ` v${wv.version}` : ''})`
        : 'Widevine listo (componentes cargados)';
    } catch (err) {
      drmStatus.ready = false;
      drmStatus.error = String(err?.message || err);
      drmStatus.statusText = 'Error al inicializar Widevine DRM';
    }
  }

  // Load saved unpacked Chromium extensions
  const mainSes = session.fromPartition('persist:rustnet-main');
  for (const ext of powerTools.config.unpackedExtensions || []) {
    if (ext && ext.path && fs.existsSync(path.join(ext.path, 'manifest.json'))) {
      loadExtCompat(mainSes, ext.path).catch(() => {});
    }
  }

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
