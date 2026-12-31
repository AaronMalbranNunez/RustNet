// RustNet Advanced Power Tools backend store & helpers for Electron
const fs = require('fs');
const path = require('path');

const MAX_NET_ENTRIES_PER_TAB = 250;
const MAX_BLOCK_LOG = 150;

const FORCED_DARK_CSS = `
html {
  filter: invert(0.92) hue-rotate(180deg) !important;
  background: #111318 !important;
}
img, video, picture, canvas, svg, iframe, [style*="background-image"] {
  filter: invert(1) hue-rotate(180deg) !important;
}
`;

const DOH_PROVIDERS = {
  default: { mode: 'automatic', servers: '' },
  cloudflare: { mode: 'secure', servers: 'https://cloudflare-dns.com/dns-query' },
  quad9: { mode: 'secure', servers: 'https://dns.quad9.net/dns-query' },
  adguard: { mode: 'secure', servers: 'https://dns.adguard-dns.com/dns-query' },
};

const UA_PRESETS = {
  default: '',
  chrome_win: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
  firefox_win: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:133.0) Gecko/20100101 Firefox/133.0',
  edge_win: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36 Edg/131.0.0.0',
  safari_mac: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 14_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Safari/605.1.15',
  android: 'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36',
  iphone: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1',
};

function defaultConfig() {
  return {
    customRules: [],
    userScripts: [],
    siteOverrides: [],
    doh: { provider: 'default', customUrl: '' },
    unpackedExtensions: [],
  };
}

class PowerToolsStore {
  constructor(userDataPath) {
    this.configPath = path.join(userDataPath, 'rustnet-power-tools.json');
    this.config = defaultConfig();
    /** @type {Map<string, Array<object>>} */
    this.networkLogs = new Map();
    /** @type {Array<object>} */
    this.blockLog = [];
    this.netSeq = 1;
    this.load();
  }

  load() {
    try {
      if (!fs.existsSync(this.configPath)) return;
      const raw = JSON.parse(fs.readFileSync(this.configPath, 'utf8'));
      this.config = {
        ...defaultConfig(),
        ...(raw && typeof raw === 'object' ? raw : {}),
      };
      if (!Array.isArray(this.config.customRules)) this.config.customRules = [];
      if (!Array.isArray(this.config.userScripts)) this.config.userScripts = [];
      if (!Array.isArray(this.config.siteOverrides)) this.config.siteOverrides = [];
      if (!Array.isArray(this.config.unpackedExtensions)) this.config.unpackedExtensions = [];
      if (!this.config.doh || typeof this.config.doh !== 'object') {
        this.config.doh = { provider: 'default', customUrl: '' };
      }
    } catch {
      this.config = defaultConfig();
    }
  }

  save() {
    try {
      fs.mkdirSync(path.dirname(this.configPath), { recursive: true });
      fs.writeFileSync(this.configPath, JSON.stringify(this.config, null, 2), 'utf8');
    } catch {
      // ignore disk errors
    }
  }

  domainMatchesPattern(rawUrl, pattern) {
    const p = String(pattern || '').trim().toLowerCase().replace(/^\*\./, '');
    if (!p) return false;
    if (p === '*' || p === 'all') return true;
    try {
      const host = new URL(rawUrl).hostname.toLowerCase();
      return host === p || host.endsWith(`.${p}`);
    } catch {
      return String(rawUrl || '').toLowerCase().includes(p);
    }
  }

  getSiteOverrideForUrl(rawUrl) {
    if (!rawUrl || !rawUrl.startsWith('http')) return null;
    for (const item of this.config.siteOverrides) {
      if (item && this.domainMatchesPattern(rawUrl, item.domain)) {
        return item;
      }
    }
    return null;
  }

  resolveUserAgentForUrl(rawUrl) {
    const ov = this.getSiteOverrideForUrl(rawUrl);
    if (!ov) return '';
    if (ov.userAgentPreset === 'custom' && ov.customUserAgent) {
      return String(ov.customUserAgent).trim();
    }
    return UA_PRESETS[ov.userAgentPreset] || '';
  }

  getCustomHeadersForUrl(rawUrl) {
    const ov = this.getSiteOverrideForUrl(rawUrl);
    if (!ov || !Array.isArray(ov.customHeaders)) return [];
    return ov.customHeaders.filter((h) => h && h.name && typeof h.name === 'string');
  }

  getScriptsAndCssForUrl(rawUrl) {
    if (!rawUrl || !rawUrl.startsWith('http')) return { css: '', js: '', darkMode: false };
    const cssParts = [];
    const jsParts = [];
    let darkMode = false;

    const ov = this.getSiteOverrideForUrl(rawUrl);
    if (ov && ov.forcedDarkMode) {
      darkMode = true;
      cssParts.push(FORCED_DARK_CSS);
    }

    for (const rule of this.config.userScripts) {
      if (!rule || rule.enabled === false) continue;
      if (!this.domainMatchesPattern(rawUrl, rule.domain)) continue;
      if (rule.darkModeForce && !darkMode) {
        darkMode = true;
        cssParts.push(FORCED_DARK_CSS);
      }
      if (rule.css && String(rule.css).trim()) cssParts.push(String(rule.css));
      if (rule.js && String(rule.js).trim()) jsParts.push(String(rule.js));
    }

    return {
      css: cssParts.join('\n\n'),
      js: jsParts.join('\n;\n'),
      darkMode,
    };
  }

  recordNetworkStart(tabId, details, blocked = false, rule = null) {
    if (!tabId) return;
    let host = '';
    try {
      host = new URL(details.url).hostname;
    } catch {
      host = '';
    }
    const entry = {
      id: `net-${this.netSeq++}`,
      reqId: details.id,
      tabId,
      method: String(details.method || 'GET').toUpperCase(),
      url: String(details.url || ''),
      host,
      type: String(details.resourceType || 'other'),
      status: blocked ? 0 : 0,
      durationMs: 0,
      sizeBytes: 0,
      blocked: Boolean(blocked),
      rule: rule || null,
      requestHeaders: {},
      responseHeaders: {},
      startedAt: Date.now(),
      timestamp: new Date().toTimeString().slice(0, 8),
    };

    if (!this.networkLogs.has(tabId)) this.networkLogs.set(tabId, []);
    const list = this.networkLogs.get(tabId);
    list.unshift(entry);
    if (list.length > MAX_NET_ENTRIES_PER_TAB) list.length = MAX_NET_ENTRIES_PER_TAB;

    if (blocked) {
      this.blockLog.unshift({
        id: entry.id,
        tabId,
        host,
        url: entry.url,
        rule: rule || 'shield',
        type: entry.type,
        timestamp: entry.timestamp,
      });
      if (this.blockLog.length > MAX_BLOCK_LOG) this.blockLog.length = MAX_BLOCK_LOG;
    }
  }

  updateNetworkRequestHeaders(tabId, reqId, headers) {
    const list = this.networkLogs.get(tabId);
    if (!list) return;
    const item = list.find((n) => n.reqId === reqId);
    if (item && headers) {
      const compact = {};
      for (const [k, v] of Object.entries(headers)) {
        compact[k] = Array.isArray(v) ? v.join(', ') : String(v ?? '');
      }
      item.requestHeaders = compact;
    }
  }

  updateNetworkResponse(tabId, details, isError = false) {
    const list = this.networkLogs.get(tabId);
    if (!list) return;
    const item = list.find((n) => n.reqId === details.id);
    if (!item) return;
    item.durationMs = Math.max(0, Date.now() - item.startedAt);
    if (isError) {
      item.status = item.blocked ? 0 : -1;
      item.error = details.error || 'ERR';
      return;
    }
    if (typeof details.statusCode === 'number') item.status = details.statusCode;
    if (details.responseHeaders) {
      const compact = {};
      for (const [k, v] of Object.entries(details.responseHeaders)) {
        compact[k] = Array.isArray(v) ? v.join(', ') : String(v ?? '');
      }
      item.responseHeaders = compact;
      const clKey = Object.keys(compact).find((k) => k.toLowerCase() === 'content-length');
      if (clKey) item.sizeBytes = Number(compact[clKey]) || item.sizeBytes;
    }
  }

  getNetworkLog(tabId) {
    const list = tabId ? this.networkLogs.get(tabId) : null;
    return (list || []).map(({ startedAt, reqId, ...rest }) => rest);
  }

  clearNetworkLog(tabId) {
    if (tabId) this.networkLogs.delete(tabId);
    else this.networkLogs.clear();
  }

  getBlockLog() {
    return this.blockLog;
  }

  clearBlockLog() {
    this.blockLog = [];
  }

  applyDoh(app) {
    try {
      const doh = this.config.doh || { provider: 'default', customUrl: '' };
      if (doh.provider === 'custom' && doh.customUrl && /^https:\/\//i.test(doh.customUrl)) {
        app.configureHostResolver({
          secureDnsMode: 'secure',
          secureDnsServers: [doh.customUrl.trim()],
        });
        return { ok: true, mode: 'secure', server: doh.customUrl.trim() };
      }
      const preset = DOH_PROVIDERS[doh.provider] || DOH_PROVIDERS.default;
      if (preset.servers) {
        app.configureHostResolver({
          secureDnsMode: 'secure',
          secureDnsServers: [preset.servers],
        });
      } else {
        app.configureHostResolver({
          secureDnsMode: 'automatic',
          secureDnsServers: [],
        });
      }
      return { ok: true, mode: preset.mode, server: preset.servers };
    } catch (err) {
      return { ok: false, error: String(err?.message || err) };
    }
  }
}

module.exports = {
  PowerToolsStore,
  FORCED_DARK_CSS,
  DOH_PROVIDERS,
  UA_PRESETS,
};
