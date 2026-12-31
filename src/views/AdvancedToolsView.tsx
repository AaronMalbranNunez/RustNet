import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useBrowser } from '../context/BrowserContext';
import { getDesktopBridge } from '../utils/desktopBridge';
import { getPurposeLabel } from '../utils/workspacePresets';
import type {
  BlockLogEntry,
  CustomFilterRule,
  DohProviderId,
  DohSettings,
  DrmStatus,
  NetworkLogEntry,
  SiteOverrideRule,
  SiteStorageSnapshot,
  UserAgentPreset,
  UserScriptRule,
} from '../types/powerTools';

type AdvTab = 'network' | 'storage' | 'rules' | 'scripts' | 'ua' | 'network-cfg' | 'workspaces';

const UA_OPTIONS: Array<{ value: UserAgentPreset; label: string }> = [
  { value: 'default', label: 'Predeterminado (Chrome RustNet)' },
  { value: 'chrome_win', label: 'Chrome 131 · Windows' },
  { value: 'firefox_win', label: 'Firefox 133 · Windows' },
  { value: 'edge_win', label: 'Edge 131 · Windows' },
  { value: 'safari_mac', label: 'Safari 18 · macOS' },
  { value: 'android', label: 'Chrome Mobile · Android 14' },
  { value: 'iphone', label: 'Safari Mobile · iPhone iOS 18' },
  { value: 'custom', label: 'Personalizado...' },
];

export const AdvancedToolsView: React.FC = () => {
  const {
    tabs,
    activeTabId,
    lang,
    workspaces,
    activeWorkspaceId,
    switchWorkspace,
    setWorkspaceManagerOpen,
    saveWorkspace,
    restoreWorkspace,
    deleteWorkspace,
    profiles,
    activeProfileId,
    createProfile,
    switchProfile,
    deleteProfile,
    autoSuspendMinutes,
    setAutoSuspendMinutes,
    clearCurrentSiteData,
    captureScreenshot,
    exportPdf,
    toggleDevTools,
    closeDevTools,
    showToast,
  } = useBrowser();

  const bridge = getDesktopBridge();
  const webTabs = useMemo(() => tabs.filter((t) => t.route === 'web'), [tabs]);
  const [targetTabId, setTargetTabId] = useState<string>(() => webTabs[0]?.id || activeTabId);
  const [tab, setTab] = useState<AdvTab>('network');

  // Network & Block Log
  const [netLog, setNetLog] = useState<NetworkLogEntry[]>([]);
  const [blockLog, setBlockLog] = useState<BlockLogEntry[]>([]);
  const [netFilter, setNetFilter] = useState('');
  const [netOnlyBlocked, setNetOnlyBlocked] = useState(false);
  const [selectedReq, setSelectedReq] = useState<NetworkLogEntry | null>(null);

  // Storage Inspector
  const [storage, setStorage] = useState<SiteStorageSnapshot | null>(null);
  const [storageBusy, setStorageBusy] = useState(false);
  const [newKey, setNewKey] = useState('');
  const [newVal, setNewVal] = useState('');
  const [newStore, setNewStore] = useState<'local' | 'session'>('local');

  // Custom Rules
  const [rules, setRules] = useState<CustomFilterRule[]>([]);
  const [ruleDraft, setRuleDraft] = useState('');
  const [ruleNote, setRuleNote] = useState('');

  // UserScripts & CSS
  const [scripts, setScripts] = useState<UserScriptRule[]>([]);
  const [scriptName, setScriptName] = useState('');
  const [scriptDomain, setScriptDomain] = useState('');
  const [scriptCss, setScriptCss] = useState('');
  const [scriptJs, setScriptJs] = useState('');
  const [scriptDark, setScriptDark] = useState(false);

  // UA & Headers
  const [overrides, setOverrides] = useState<SiteOverrideRule[]>([]);
  const [ovDomain, setOvDomain] = useState('');
  const [ovUa, setOvUa] = useState<UserAgentPreset>('default');
  const [ovCustomUa, setOvCustomUa] = useState('');
  const [ovHeadersText, setOvHeadersText] = useState('');
  const [ovDark, setOvDark] = useState(false);

  // DoH & DRM
  const [doh, setDoh] = useState<DohSettings>({ provider: 'default', customUrl: '' });
  const [drm, setDrm] = useState<DrmStatus | null>(null);
  const [emeResult, setEmeResult] = useState<string>('');
  const [emeTesting, setEmeTesting] = useState(false);

  const testWidevineEme = useCallback(async () => {
    setEmeTesting(true);
    setEmeResult('');
    try {
      if (typeof navigator === 'undefined' || typeof navigator.requestMediaKeySystemAccess !== 'function') {
        setEmeResult('EME no disponible en este entorno.');
        return;
      }
      const access = await navigator.requestMediaKeySystemAccess('com.widevine.alpha', [
        {
          initDataTypes: ['cenc'],
          videoCapabilities: [
            { contentType: 'video/mp4; codecs="avc1.42E01E"', robustness: 'SW_SECURE_DECODE' },
            { contentType: 'video/mp4; codecs="avc1.42E01E"', robustness: 'SW_SECURE_CRYPTO' },
          ],
          audioCapabilities: [{ contentType: 'audio/mp4; codecs="mp4a.40.2"' }],
        },
      ]);
      const cfg = access.getConfiguration();
      setEmeResult(`OK: Widevine disponible (${cfg.videoCapabilities?.[0]?.robustness || 'SW_SECURE'}). Si sigue fallando, verificá el archivo .sig / firma VMP.`);
    } catch (err) {
      setEmeResult(`RECHAZADO: ${err instanceof Error ? err.message : String(err)}`);
    } finally {
      setEmeTesting(false);
    }
  }, []);

  // Workspaces & Profiles form
  const [wsName, setWsName] = useState('');
  const [profileName, setProfileName] = useState('');

  useEffect(() => {
    if (!webTabs.some((t) => t.id === targetTabId) && webTabs[0]) {
      setTargetTabId(webTabs[0].id);
    }
  }, [webTabs, targetTabId]);

  const loadConfig = useCallback(async () => {
    if (!bridge?.getPowerConfig) return;
    const cfg = await bridge.getPowerConfig().catch(() => null);
    if (cfg) {
      setRules(cfg.customRules || []);
      setScripts(cfg.userScripts || []);
      setOverrides(cfg.siteOverrides || []);
      setDoh(cfg.doh || { provider: 'default', customUrl: '' });
    }
    if (bridge.getDrmStatus) {
      const ds = await bridge.getDrmStatus().catch(() => null);
      if (ds) setDrm(ds);
    }
  }, [bridge]);

  const refreshNetwork = useCallback(async () => {
    if (!bridge?.getNetworkLog) return;
    const [nl, bl] = await Promise.all([
      bridge.getNetworkLog(targetTabId).catch(() => []),
      bridge.getBlockLog ? bridge.getBlockLog().catch(() => []) : Promise.resolve([]),
    ]);
    setNetLog(nl || []);
    setBlockLog(bl || []);
  }, [bridge, targetTabId]);

  const refreshStorage = useCallback(async () => {
    if (!bridge?.getSiteStorage) return;
    setStorageBusy(true);
    const snap = await bridge.getSiteStorage(targetTabId).catch(() => null);
    setStorage(snap);
    setStorageBusy(false);
  }, [bridge, targetTabId]);

  useEffect(() => {
    loadConfig();
    refreshNetwork();
  }, [loadConfig, refreshNetwork]);

  useEffect(() => {
    if (tab === 'storage') refreshStorage();
    if (tab === 'network') refreshNetwork();
  }, [tab, refreshNetwork, refreshStorage]);

  const filteredNet = useMemo(() => {
    const q = netFilter.trim().toLowerCase();
    return netLog.filter((item) => {
      if (netOnlyBlocked && !item.blocked) return false;
      if (!q) return true;
      return (
        item.url.toLowerCase().includes(q) ||
        item.host.toLowerCase().includes(q) ||
        item.method.toLowerCase().includes(q) ||
        String(item.status).includes(q) ||
        (item.rule || '').toLowerCase().includes(q)
      );
    });
  }, [netFilter, netLog, netOnlyBlocked]);

  const persistRules = async (next: CustomFilterRule[]) => {
    setRules(next);
    if (bridge?.saveCustomRules) {
      await bridge.saveCustomRules(next);
      showToast('Reglas de bloqueo actualizadas');
    } else {
      showToast('Guardado (requiere app de escritorio para filtrar tráfico real)');
    }
  };

  const handleAddRule = () => {
    const clean = ruleDraft.trim();
    if (!clean) return;
    persistRules([{ id: `r-${Date.now()}`, rule: clean, enabled: true, note: ruleNote.trim() || undefined }, ...rules]);
    setRuleDraft('');
    setRuleNote('');
  };

  const handleBlockHostQuick = (host: string) => {
    if (!host) return;
    const ruleStr = `||${host}^`;
    if (rules.some((r) => r.rule === ruleStr)) {
      showToast(`${host} ya está en reglas`);
      return;
    }
    persistRules([{ id: `r-${Date.now()}`, rule: ruleStr, enabled: true, note: 'Bloqueado desde Monitor de Red' }, ...rules]);
  };

  const handleCopyCurl = (req: NetworkLogEntry) => {
    const headerFlags = Object.entries(req.requestHeaders || {})
      .slice(0, 12)
      .map(([k, v]) => `-H '${k}: ${String(v).replace(/'/g, "'\\''")}'`)
      .join(' ');
    const cmd = `curl -X ${req.method} ${headerFlags} '${req.url}'`;
    navigator.clipboard?.writeText(cmd).then(() => showToast('Comando cURL copiado')).catch(() => {});
  };

  const handleExportHar = () => {
    const har = {
      log: {
        version: '1.2',
        creator: { name: 'RustNet Browser', version: '1.0' },
        entries: netLog.map((n) => ({
          startedDateTime: new Date().toISOString(),
          time: n.durationMs,
          request: {
            method: n.method,
            url: n.url,
            headers: Object.entries(n.requestHeaders || {}).map(([name, value]) => ({ name, value })),
          },
          response: {
            status: n.status,
            headers: Object.entries(n.responseHeaders || {}).map(([name, value]) => ({ name, value })),
            content: { size: n.sizeBytes, mimeType: n.responseHeaders?.['content-type'] || '' },
          },
        })),
      },
    };
    const blob = new Blob([JSON.stringify(har, null, 2)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `rustnet-network-${Date.now()}.har`;
    a.click();
    showToast('Archivo HAR exportado');
  };

  const persistScripts = async (next: UserScriptRule[]) => {
    setScripts(next);
    if (bridge?.saveUserScripts) {
      await bridge.saveUserScripts(next);
      showToast('Scripts / CSS guardados y aplicados');
    }
  };

  const handleAddScript = () => {
    if (!scriptDomain.trim() || (!scriptCss.trim() && !scriptJs.trim() && !scriptDark)) return;
    persistScripts([
      {
        id: `sc-${Date.now()}`,
        name: scriptName.trim() || scriptDomain.trim(),
        domain: scriptDomain.trim(),
        enabled: true,
        darkModeForce: scriptDark,
        css: scriptCss,
        js: scriptJs,
      },
      ...scripts,
    ]);
    setScriptName('');
    setScriptDomain('');
    setScriptCss('');
    setScriptJs('');
    setScriptDark(false);
  };

  const persistOverrides = async (next: SiteOverrideRule[]) => {
    setOverrides(next);
    if (bridge?.saveSiteOverrides) {
      await bridge.saveSiteOverrides(next);
      showToast('Configuración por sitio guardada');
    }
  };

  const handleAddOverride = () => {
    if (!ovDomain.trim()) return;
    const customHeaders = ovHeadersText
      .split('\n')
      .map((line) => line.trim())
      .filter((line) => line.includes(':'))
      .map((line) => {
        const idx = line.indexOf(':');
        return { name: line.slice(0, idx).trim(), value: line.slice(idx + 1).trim() };
      });
    persistOverrides([
      {
        id: `ov-${Date.now()}`,
        domain: ovDomain.trim(),
        userAgentPreset: ovUa,
        customUserAgent: ovUa === 'custom' ? ovCustomUa.trim() : undefined,
        customHeaders,
        forcedDarkMode: ovDark,
      },
      ...overrides,
    ]);
    setOvDomain('');
    setOvCustomUa('');
    setOvHeadersText('');
    setOvDark(false);
  };

  const handleSaveDoh = async (next: DohSettings) => {
    setDoh(next);
    if (!bridge?.saveDoh) {
      showToast('DoH nativo disponible en la app de escritorio');
      return;
    }
    const res = await bridge.saveDoh(next);
    if (res?.ok) showToast(`DNS cifrado aplicado (${next.provider})`);
    else showToast(res?.error || 'Error aplicando DNS');
  };

  const handleExportRulesTxt = () => {
    const content = rules.map((r) => `${r.enabled ? '' : '! '}${r.rule}`).join('\n');
    const blob = new Blob([content], { type: 'text/plain' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'rustnet-filter-rules.txt';
    a.click();
  };

  const handleImportRulesTxt = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    file.text().then((txt) => {
      const imported: CustomFilterRule[] = txt
        .split(/\r?\n/)
        .map((l) => l.trim())
        .filter((l) => l && !l.startsWith('!') && !l.startsWith('#'))
        .map((rule, i) => ({ id: `imp-${Date.now()}-${i}`, rule, enabled: true }));
      if (imported.length > 0) {
        persistRules([...imported, ...rules]);
      }
    });
  };

  const navItems: Array<{ id: AdvTab; icon: string; label: string }> = [
    { id: 'network', icon: 'lan', label: 'Monitor Red' },
    { id: 'storage', icon: 'database', label: 'Storage' },
    { id: 'rules', icon: 'shield', label: 'Reglas Adblock' },
    { id: 'scripts', icon: 'code', label: 'Scripts & CSS' },
    { id: 'ua', icon: 'badge', label: 'UA & Headers' },
    { id: 'network-cfg', icon: 'dns', label: 'DoH & DRM' },
    { id: 'workspaces', icon: 'workspaces', label: 'Workspaces & Perfiles' },
  ];

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-6 space-y-5">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 rounded-2xl border border-light-outline-variant/60 dark:border-dark-outline-variant bg-light-surface-container-lowest/90 dark:bg-dark-surface-container/90 p-5">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <span className="material-symbols-outlined text-[22px] text-light-primary dark:text-electric-blue" aria-hidden="true">terminal</span>
            <h1 className="text-[20px] font-bold font-display text-light-on-surface dark:text-dark-on-surface">
              Consola Avanzada de RustNet
            </h1>
          </div>
          <p className="text-[12px] text-light-on-surface-variant dark:text-dark-on-surface-variant">
            Red en vivo, cookies/storage, reglas uBlock, scripts por sitio, User-Agent, DoH, diagnóstico DRM, workspaces y perfiles.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {webTabs.length > 0 && (
            <select
              value={targetTabId}
              onChange={(e) => setTargetTabId(e.target.value)}
              aria-label="Seleccionar pestaña objetivo"
              className="h-8 px-2.5 rounded-lg bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant/60 dark:border-dark-outline-variant text-[12px] max-w-[200px]"
            >
              {webTabs.map((t) => (
                <option key={t.id} value={t.id}>{t.title}</option>
              ))}
            </select>
          )}
          <button
            type="button"
            onClick={() => captureScreenshot(targetTabId)}
            className="h-8 px-2.5 rounded-lg border border-light-outline-variant/60 dark:border-dark-outline-variant text-[12px] font-medium inline-flex items-center gap-1 hover:bg-light-surface-container-high dark:hover:bg-dark-surface-container-high cursor-pointer"
          >
            <span className="material-symbols-outlined text-[15px]" aria-hidden="true">screenshot_monitor</span>
            <span>PNG</span>
          </button>
          <button
            type="button"
            onClick={() => exportPdf(targetTabId)}
            className="h-8 px-2.5 rounded-lg border border-light-outline-variant/60 dark:border-dark-outline-variant text-[12px] font-medium inline-flex items-center gap-1 hover:bg-light-surface-container-high dark:hover:bg-dark-surface-container-high cursor-pointer"
          >
            <span className="material-symbols-outlined text-[15px]" aria-hidden="true">picture_as_pdf</span>
            <span>PDF</span>
          </button>
          <button
            type="button"
            onClick={toggleDevTools}
            className="h-8 px-2.5 rounded-lg border border-light-outline-variant/60 dark:border-dark-outline-variant text-[12px] font-medium inline-flex items-center gap-1 hover:bg-light-surface-container-high dark:hover:bg-dark-surface-container-high cursor-pointer"
          >
            <span className="material-symbols-outlined text-[15px]" aria-hidden="true">bug_report</span>
            <span>DevTools</span>
          </button>
          <button
            type="button"
            onClick={closeDevTools}
            className="h-8 px-2.5 rounded-lg border border-red-500/40 bg-red-500/10 text-red-600 dark:text-red-400 text-[12px] font-semibold inline-flex items-center gap-1 cursor-pointer"
          >
            <span className="material-symbols-outlined text-[15px]" aria-hidden="true">close</span>
            <span>Cerrar DevTools</span>
          </button>
        </div>
      </div>

      {/* Tabs */}
      <nav className="flex items-center gap-1.5 overflow-x-auto pb-1 border-b border-light-outline-variant/40 dark:border-dark-outline-variant/60">
        {navItems.map((n) => (
          <button
            key={n.id}
            type="button"
            onClick={() => setTab(n.id)}
            className={`h-9 px-3.5 rounded-t-lg text-[12px] font-semibold whitespace-nowrap inline-flex items-center gap-1.5 border-b-2 transition-colors cursor-pointer ${
              tab === n.id
                ? 'border-light-primary dark:border-electric-blue text-light-primary dark:text-electric-blue bg-light-primary/5 dark:bg-electric-blue/10'
                : 'border-transparent text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-on-surface dark:hover:text-dark-on-surface'
            }`}
          >
            <span className="material-symbols-outlined text-[16px]" aria-hidden="true">{n.icon}</span>
            <span>{n.label}</span>
          </button>
        ))}
      </nav>

      {/* Tab 1: Network Monitor & Block Log */}
      {tab === 'network' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <input
                type="text"
                value={netFilter}
                onChange={(e) => setNetFilter(e.target.value)}
                placeholder="Filtrar host, URL, método, regla..."
                className="h-8 w-64 px-3 rounded-lg bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant/60 dark:border-dark-outline-variant text-[12px]"
              />
              <label className="inline-flex items-center gap-1.5 text-[12px] cursor-pointer">
                <input type="checkbox" checked={netOnlyBlocked} onChange={(e) => setNetOnlyBlocked(e.target.checked)} />
                <span>Solo bloqueados</span>
              </label>
            </div>
            <div className="flex items-center gap-2">
              <button type="button" onClick={refreshNetwork} className="h-8 px-3 rounded-lg bg-light-primary dark:bg-electric-blue text-white dark:text-dark-on-primary text-[12px] font-semibold cursor-pointer">
                Actualizar
              </button>
              <button type="button" onClick={handleExportHar} className="h-8 px-3 rounded-lg border border-light-outline-variant/60 dark:border-dark-outline-variant text-[12px] font-medium cursor-pointer">
                Exportar HAR
              </button>
              <button
                type="button"
                onClick={() => bridge?.clearNetworkLog?.(targetTabId).then(refreshNetwork)}
                className="h-8 px-3 rounded-lg border border-light-outline-variant/60 dark:border-dark-outline-variant text-[12px] font-medium cursor-pointer"
              >
                Limpiar
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            <div className="lg:col-span-2 rounded-xl border border-light-outline-variant/50 dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container overflow-x-auto max-h-[460px]">
              <table className="w-full text-left text-[11px] font-mono">
                <thead className="sticky top-0 bg-light-surface-container-low dark:bg-dark-surface-container-low border-b border-light-outline-variant/50 dark:border-dark-outline-variant uppercase text-[10px]">
                  <tr>
                    <th className="px-2.5 py-2">Estado</th>
                    <th className="px-2.5 py-2">Método</th>
                    <th className="px-2.5 py-2">Tipo</th>
                    <th className="px-2.5 py-2">URL</th>
                    <th className="px-2.5 py-2 text-right">ms</th>
                    <th className="px-2.5 py-2 text-right">Acción</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-light-outline-variant/30 dark:divide-dark-outline-variant/50">
                  {filteredNet.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="px-4 py-6 text-center text-light-on-surface-variant dark:text-dark-on-surface-variant font-sans text-[12px]">
                        {bridge ? 'Sin peticiones capturadas todavía. Abrí una web y pulsá Actualizar.' : 'El monitor de red en vivo funciona en la app de escritorio RustNet.'}
                      </td>
                    </tr>
                  ) : (
                    filteredNet.map((req) => (
                      <tr
                        key={req.id}
                        onClick={() => setSelectedReq(req)}
                        className={`cursor-pointer hover:bg-light-primary/5 dark:hover:bg-electric-blue/10 ${selectedReq?.id === req.id ? 'bg-light-primary/10 dark:bg-electric-blue/15' : ''}`}
                      >
                        <td className="px-2.5 py-1.5">
                          <span className={`px-1.5 py-0.5 rounded font-semibold ${
                            req.blocked
                              ? 'bg-red-500/15 text-red-600 dark:text-red-400'
                              : req.status >= 200 && req.status < 300
                              ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                              : 'bg-amber-500/15 text-amber-700 dark:text-amber-300'
                          }`}>
                            {req.blocked ? 'BLOCK' : req.status || '...'}
                          </span>
                        </td>
                        <td className="px-2.5 py-1.5">{req.method}</td>
                        <td className="px-2.5 py-1.5 opacity-75">{req.type}</td>
                        <td className="px-2.5 py-1.5 max-w-[260px] truncate" title={req.url}>{req.url}</td>
                        <td className="px-2.5 py-1.5 text-right tabular-nums">{req.durationMs}</td>
                        <td className="px-2.5 py-1.5 text-right whitespace-nowrap space-x-1">
                          <button type="button" onClick={(e) => { e.stopPropagation(); handleCopyCurl(req); }} className="px-1.5 py-0.5 rounded border border-light-outline-variant/60 dark:border-dark-outline-variant hover:bg-black/5 dark:hover:bg-white/10">cURL</button>
                          <button type="button" onClick={(e) => { e.stopPropagation(); handleBlockHostQuick(req.host); }} className="px-1.5 py-0.5 rounded border border-red-500/40 text-red-600 dark:text-red-400 hover:bg-red-500/10">Block</button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>

            <div className="rounded-xl border border-light-outline-variant/50 dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container p-4 space-y-3 max-h-[460px] overflow-y-auto">
              <h3 className="text-[13px] font-semibold">Detalle / Log de bloqueos ({blockLog.length})</h3>
              {selectedReq ? (
                <div className="space-y-2 text-[11px] font-mono">
                  <div className="break-all font-semibold text-light-primary dark:text-electric-blue">{selectedReq.url}</div>
                  {selectedReq.rule && <div className="text-red-600 dark:text-red-400">Regla: {selectedReq.rule}</div>}
                  <div className="font-sans font-semibold text-[11px] pt-1">Request Headers</div>
                  <pre className="p-2 rounded bg-light-surface-container-low dark:bg-dark-surface-container-low overflow-x-auto max-h-36">
                    {JSON.stringify(selectedReq.requestHeaders || {}, null, 2)}
                  </pre>
                  <div className="font-sans font-semibold text-[11px]">Response Headers</div>
                  <pre className="p-2 rounded bg-light-surface-container-low dark:bg-dark-surface-container-low overflow-x-auto max-h-36">
                    {JSON.stringify(selectedReq.responseHeaders || {}, null, 2)}
                  </pre>
                </div>
              ) : (
                <div className="space-y-1.5 text-[11px] font-mono">
                  {blockLog.slice(0, 20).map((b) => (
                    <div key={b.id} className="p-2 rounded-lg bg-red-500/10 border border-red-500/20">
                      <div className="font-semibold text-red-600 dark:text-red-400 truncate">{b.host}</div>
                      <div className="opacity-80 truncate">{b.rule} · {b.type} · {b.timestamp}</div>
                    </div>
                  ))}
                  {blockLog.length === 0 && (
                    <div className="text-[12px] font-sans text-light-on-surface-variant dark:text-dark-on-surface-variant">
                      Seleccioná una petición para ver sus headers o esperá a que se bloqueen rastreadores.
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Tab 2: Site Storage Inspector */}
      {tab === 'storage' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="text-[13px] font-mono text-light-on-surface-variant dark:text-dark-on-surface-variant">
              Origen: <strong className="text-light-on-surface dark:text-dark-on-surface">{storage?.origin || '—'}</strong>
            </div>
            <div className="flex items-center gap-2">
              <button type="button" onClick={refreshStorage} className="h-8 px-3 rounded-lg bg-light-primary dark:bg-electric-blue text-white dark:text-dark-on-primary text-[12px] font-semibold cursor-pointer">
                {storageBusy ? 'Cargando...' : 'Inspeccionar sitio'}
              </button>
              <button
                type="button"
                onClick={() => clearCurrentSiteData(targetTabId).then(refreshStorage)}
                className="h-8 px-3 rounded-lg border border-red-500/40 bg-red-500/10 text-red-600 dark:text-red-400 text-[12px] font-semibold cursor-pointer"
              >
                Limpiar solo este sitio
              </button>
            </div>
          </div>

          <div className="p-4 rounded-xl border border-light-outline-variant/50 dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container flex flex-wrap gap-2 items-center">
            <select value={newStore} onChange={(e) => setNewStore(e.target.value as 'local' | 'session')} className="h-8 px-2 rounded-lg bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant/60 dark:border-dark-outline-variant text-[12px]">
              <option value="local">localStorage</option>
              <option value="session">sessionStorage</option>
            </select>
            <input type="text" value={newKey} onChange={(e) => setNewKey(e.target.value)} placeholder="Clave" className="h-8 px-2.5 rounded-lg bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant/60 dark:border-dark-outline-variant text-[12px] font-mono" />
            <input type="text" value={newVal} onChange={(e) => setNewVal(e.target.value)} placeholder="Valor" className="h-8 flex-1 min-w-[160px] px-2.5 rounded-lg bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant/60 dark:border-dark-outline-variant text-[12px] font-mono" />
            <button
              type="button"
              onClick={async () => {
                if (!newKey.trim() || !bridge?.setLocalStorage) return;
                await bridge.setLocalStorage(targetTabId, newStore, newKey.trim(), newVal);
                setNewKey('');
                setNewVal('');
                refreshStorage();
              }}
              className="h-8 px-3 rounded-lg bg-light-primary dark:bg-electric-blue text-white dark:text-dark-on-primary text-[12px] font-semibold cursor-pointer"
            >
              Guardar clave
            </button>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <div className="rounded-xl border border-light-outline-variant/50 dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container p-4 space-y-2 max-h-[380px] overflow-y-auto">
              <h3 className="text-[13px] font-semibold">Cookies ({storage?.cookies.length || 0})</h3>
              {(storage?.cookies || []).map((c, idx) => (
                <div key={`${c.name}-${idx}`} className="p-2 rounded-lg bg-light-surface-container-low dark:bg-dark-surface-container-low flex items-start justify-between gap-2 text-[11px] font-mono">
                  <div className="min-w-0">
                    <div className="font-semibold text-light-primary dark:text-electric-blue truncate">
                      {c.name} {c.httpOnly ? '[HttpOnly]' : ''} {c.secure ? '[Secure]' : ''}
                    </div>
                    <div className="break-all opacity-80">{c.value.slice(0, 120)}</div>
                  </div>
                  <button
                    type="button"
                    onClick={() => bridge?.deleteCookie?.(targetTabId, c.name).then(refreshStorage)}
                    className="text-red-500 hover:underline shrink-0 cursor-pointer"
                  >
                    Borrar
                  </button>
                </div>
              ))}
            </div>

            <div className="rounded-xl border border-light-outline-variant/50 dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container p-4 space-y-2 max-h-[380px] overflow-y-auto">
              <h3 className="text-[13px] font-semibold">
                localStorage ({storage?.localStorage.length || 0}) · sessionStorage ({storage?.sessionStorage.length || 0})
              </h3>
              {(storage?.localStorage || []).map((item) => (
                <div key={`l-${item.key}`} className="p-2 rounded-lg bg-light-surface-container-low dark:bg-dark-surface-container-low flex items-start justify-between gap-2 text-[11px] font-mono">
                  <div className="min-w-0">
                    <div className="font-semibold truncate">[local] {item.key}</div>
                    <div className="break-all opacity-80">{item.value.slice(0, 140)}</div>
                  </div>
                  <button type="button" onClick={() => bridge?.deleteLocalStorage?.(targetTabId, 'local', item.key).then(refreshStorage)} className="text-red-500 hover:underline shrink-0 cursor-pointer">Borrar</button>
                </div>
              ))}
              {(storage?.sessionStorage || []).map((item) => (
                <div key={`s-${item.key}`} className="p-2 rounded-lg bg-light-surface-container-low dark:bg-dark-surface-container-low flex items-start justify-between gap-2 text-[11px] font-mono">
                  <div className="min-w-0">
                    <div className="font-semibold truncate">[session] {item.key}</div>
                    <div className="break-all opacity-80">{item.value.slice(0, 140)}</div>
                  </div>
                  <button type="button" onClick={() => bridge?.deleteLocalStorage?.(targetTabId, 'session', item.key).then(refreshStorage)} className="text-red-500 hover:underline shrink-0 cursor-pointer">Borrar</button>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Tab 3: Custom Adblock / Firewall Rules */}
      {tab === 'rules' && (
        <div className="space-y-4">
          <div className="p-4 rounded-xl border border-light-outline-variant/50 dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container space-y-3">
            <p className="text-[12px] text-light-on-surface-variant dark:text-dark-on-surface-variant">
              Soporta sintaxis uBlock (<code className="font-mono">||ads.ejemplo.com^</code>), allowlist (<code className="font-mono">@@||sitio.com^</code>), hosts (<code className="font-mono">0.0.0.0 tracker.com</code>) o patrones de texto.
            </p>
            <div className="flex flex-wrap gap-2">
              <input
                type="text"
                value={ruleDraft}
                onChange={(e) => setRuleDraft(e.target.value)}
                placeholder="Ej: ||publi.ejemplo.com^ o @@||mi-sitio.com^"
                className="flex-1 min-w-[240px] h-9 px-3 rounded-lg bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant/60 dark:border-dark-outline-variant text-[12px] font-mono"
              />
              <input
                type="text"
                value={ruleNote}
                onChange={(e) => setRuleNote(e.target.value)}
                placeholder="Nota opcional"
                className="w-48 h-9 px-3 rounded-lg bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant/60 dark:border-dark-outline-variant text-[12px]"
              />
              <button type="button" onClick={handleAddRule} className="h-9 px-4 rounded-lg bg-light-primary dark:bg-electric-blue text-white dark:text-dark-on-primary text-[12px] font-semibold cursor-pointer">
                Agregar
              </button>
              <button type="button" onClick={handleExportRulesTxt} className="h-9 px-3 rounded-lg border border-light-outline-variant/60 dark:border-dark-outline-variant text-[12px] font-medium cursor-pointer">
                Exportar .txt
              </button>
              <label className="h-9 px-3 rounded-lg border border-light-outline-variant/60 dark:border-dark-outline-variant text-[12px] font-medium inline-flex items-center cursor-pointer">
                Importar .txt
                <input type="file" accept=".txt" onChange={handleImportRulesTxt} className="hidden" />
              </label>
            </div>
          </div>

          <div className="rounded-xl border border-light-outline-variant/50 dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container divide-y divide-light-outline-variant/40 dark:divide-dark-outline-variant/60">
            {rules.length === 0 ? (
              <div className="p-6 text-center text-[12px] text-light-on-surface-variant dark:text-dark-on-surface-variant">Sin reglas personalizadas todavía.</div>
            ) : (
              rules.map((r) => (
                <div key={r.id} className="px-4 py-2.5 flex items-center justify-between gap-3">
                  <label className="flex items-center gap-3 min-w-0 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={r.enabled}
                      onChange={() => persistRules(rules.map((x) => (x.id === r.id ? { ...x, enabled: !x.enabled } : x)))}
                    />
                    <div className="min-w-0">
                      <div className="text-[12px] font-mono font-semibold truncate">{r.rule}</div>
                      {r.note && <div className="text-[11px] opacity-70 truncate">{r.note}</div>}
                    </div>
                  </label>
                  <button type="button" onClick={() => persistRules(rules.filter((x) => x.id !== r.id))} className="text-[12px] text-red-500 hover:underline cursor-pointer">Eliminar</button>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* Tab 4: UserScripts & Custom CSS + Forced Dark Mode */}
      {tab === 'scripts' && (
        <div className="space-y-4">
          <div className="p-4 rounded-xl border border-light-outline-variant/50 dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <input type="text" value={scriptName} onChange={(e) => setScriptName(e.target.value)} placeholder="Nombre (ej: Modo oscuro Wikipedia)" className="h-9 px-3 rounded-lg bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant/60 dark:border-dark-outline-variant text-[12px]" />
              <input type="text" value={scriptDomain} onChange={(e) => setScriptDomain(e.target.value)} placeholder="Dominio (ej: wikipedia.org o *)" className="h-9 px-3 rounded-lg bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant/60 dark:border-dark-outline-variant text-[12px] font-mono" />
            </div>
            <label className="inline-flex items-center gap-2 text-[12px] font-medium cursor-pointer">
              <input type="checkbox" checked={scriptDark} onChange={(e) => setScriptDark(e.target.checked)} />
              <span>Forzar Modo Oscuro en este dominio</span>
            </label>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
              <textarea value={scriptCss} onChange={(e) => setScriptCss(e.target.value)} rows={4} placeholder="CSS personalizado..." className="p-2.5 rounded-lg bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant/60 dark:border-dark-outline-variant text-[12px] font-mono" />
              <textarea value={scriptJs} onChange={(e) => setScriptJs(e.target.value)} rows={4} placeholder="JavaScript personalizado (userscript)..." className="p-2.5 rounded-lg bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant/60 dark:border-dark-outline-variant text-[12px] font-mono" />
            </div>
            <button type="button" onClick={handleAddScript} className="h-9 px-4 rounded-lg bg-light-primary dark:bg-electric-blue text-white dark:text-dark-on-primary text-[12px] font-semibold cursor-pointer">
              Guardar script / CSS
            </button>
          </div>

          <div className="space-y-2">
            {scripts.map((sc) => (
              <div key={sc.id} className="p-3.5 rounded-xl border border-light-outline-variant/50 dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container flex items-center justify-between gap-3">
                <label className="flex items-center gap-3 cursor-pointer">
                  <input type="checkbox" checked={sc.enabled} onChange={() => persistScripts(scripts.map((x) => (x.id === sc.id ? { ...x, enabled: !x.enabled } : x)))} />
                  <div>
                    <div className="text-[13px] font-semibold">{sc.name} <span className="text-[11px] font-mono opacity-70">({sc.domain})</span></div>
                    <div className="text-[11px] opacity-70">
                      {sc.darkModeForce ? 'Dark Forzado · ' : ''}{sc.css ? 'CSS · ' : ''}{sc.js ? 'JS' : ''}
                    </div>
                  </div>
                </label>
                <button type="button" onClick={() => persistScripts(scripts.filter((x) => x.id !== sc.id))} className="text-[12px] text-red-500 hover:underline cursor-pointer">Eliminar</button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Tab 5: Per-Site User-Agent & Headers */}
      {tab === 'ua' && (
        <div className="space-y-4">
          <div className="p-4 rounded-xl border border-light-outline-variant/50 dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <input type="text" value={ovDomain} onChange={(e) => setOvDomain(e.target.value)} placeholder="Dominio (ej: example.com)" className="h-9 px-3 rounded-lg bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant/60 dark:border-dark-outline-variant text-[12px] font-mono" />
              <select value={ovUa} onChange={(e) => setOvUa(e.target.value as UserAgentPreset)} className="h-9 px-3 rounded-lg bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant/60 dark:border-dark-outline-variant text-[12px]">
                {UA_OPTIONS.map((o) => (
                  <option key={o.value} value={o.value}>{o.label}</option>
                ))}
              </select>
            </div>
            {ovUa === 'custom' && (
              <input type="text" value={ovCustomUa} onChange={(e) => setOvCustomUa(e.target.value)} placeholder="User-Agent personalizado completo" className="w-full h-9 px-3 rounded-lg bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant/60 dark:border-dark-outline-variant text-[12px] font-mono" />
            )}
            <textarea value={ovHeadersText} onChange={(e) => setOvHeadersText(e.target.value)} rows={3} placeholder="Headers HTTP extra (uno por línea, ej: Accept-Language: es-AR,es;q=0.9)" className="w-full p-2.5 rounded-lg bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant/60 dark:border-dark-outline-variant text-[12px] font-mono" />
            <label className="inline-flex items-center gap-2 text-[12px] cursor-pointer">
              <input type="checkbox" checked={ovDark} onChange={(e) => setOvDark(e.target.checked)} />
              <span>Forzar modo oscuro también en este sitio</span>
            </label>
            <div>
              <button type="button" onClick={handleAddOverride} className="h-9 px-4 rounded-lg bg-light-primary dark:bg-electric-blue text-white dark:text-dark-on-primary text-[12px] font-semibold cursor-pointer">
                Guardar override por sitio
              </button>
            </div>
          </div>

          <div className="space-y-2">
            {overrides.map((ov) => (
              <div key={ov.id} className="p-3.5 rounded-xl border border-light-outline-variant/50 dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container flex items-center justify-between gap-3">
                <div>
                  <div className="text-[13px] font-mono font-semibold">{ov.domain}</div>
                  <div className="text-[11px] opacity-75">
                    UA: {ov.userAgentPreset} · Headers: {ov.customHeaders?.length || 0}{ov.forcedDarkMode ? ' · Dark Forzado' : ''}
                  </div>
                </div>
                <button type="button" onClick={() => persistOverrides(overrides.filter((x) => x.id !== ov.id))} className="text-[12px] text-red-500 hover:underline cursor-pointer">Eliminar</button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Tab 6: DNS-over-HTTPS & DRM Widevine Diagnostics */}
      {tab === 'network-cfg' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <div className="p-5 rounded-2xl border border-light-outline-variant/50 dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container space-y-4">
            <h3 className="text-[15px] font-semibold flex items-center gap-2">
              <span className="material-symbols-outlined text-[18px] text-light-primary dark:text-electric-blue" aria-hidden="true">dns</span>
              <span>DNS-over-HTTPS (DoH)</span>
            </h3>
            <div className="space-y-2">
              {([
                { id: 'default', label: 'Automático del sistema' },
                { id: 'cloudflare', label: 'Cloudflare (1.1.1.1)' },
                { id: 'quad9', label: 'Quad9 (Privacidad y seguridad)' },
                { id: 'adguard', label: 'AdGuard DNS (Bloqueo de anuncios a nivel DNS)' },
                { id: 'custom', label: 'Servidor DoH personalizado (https://...)' },
              ] as Array<{ id: DohProviderId; label: string }>).map((p) => (
                <label key={p.id} className="flex items-center gap-2.5 p-2.5 rounded-lg bg-light-surface-container-low dark:bg-dark-surface-container-low cursor-pointer text-[13px]">
                  <input
                    type="radio"
                    name="doh"
                    checked={doh.provider === p.id}
                    onChange={() => handleSaveDoh({ ...doh, provider: p.id })}
                  />
                  <span>{p.label}</span>
                </label>
              ))}
            </div>
            {doh.provider === 'custom' && (
              <div className="flex gap-2">
                <input
                  type="text"
                  value={doh.customUrl}
                  onChange={(e) => setDoh({ ...doh, customUrl: e.target.value })}
                  placeholder="https://dns.ejemplo.com/dns-query"
                  className="flex-1 h-9 px-3 rounded-lg bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant/60 dark:border-dark-outline-variant text-[12px] font-mono"
                />
                <button type="button" onClick={() => handleSaveDoh(doh)} className="h-9 px-3 rounded-lg bg-light-primary dark:bg-electric-blue text-white dark:text-dark-on-primary text-[12px] font-semibold cursor-pointer">
                  Aplicar
                </button>
              </div>
            )}
          </div>

          <div className="p-5 rounded-2xl border border-light-outline-variant/50 dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container space-y-3">
            <h3 className="text-[15px] font-semibold flex items-center gap-2">
              <span className="material-symbols-outlined text-[18px] text-amber-500" aria-hidden="true">verified_user</span>
              <span>Diagnóstico DRM / Widevine (Prime Video, Disney+, Netflix)</span>
            </h3>
            <div className={`p-3 rounded-xl border text-[12px] space-y-1.5 ${
              drm?.ready && (drm?.vmpSigPresent || drm?.vmpSignedByBuild)
                ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-700 dark:text-emerald-300'
                : 'bg-amber-500/10 border-amber-500/30 text-amber-800 dark:text-amber-200'
            }`}>
              <div className="font-semibold">{drm?.statusText || (bridge ? 'Consultando estado...' : 'Solo disponible en escritorio Windows')}</div>
              {drm?.electronVersion && <div className="font-mono text-[11px]">Motor: Electron {drm.electronVersion} {drm.ecsTag ? `(${drm.ecsTag})` : ''}</div>}
              {bridge && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-1 text-[11px] font-mono pt-1">
                  <div>castLabs ECS: {drm?.isEcs ? 'SI' : 'NO'}</div>
                  <div>Firma VMP (.sig): {drm?.vmpSigPresent || drm?.vmpSignedByBuild ? 'SI' : 'NO'}</div>
                </div>
              )}
              {drm?.sigFiles && drm.sigFiles.length > 0 && (
                <div className="font-mono text-[10.5px] opacity-80 break-all">Firmas: {drm.sigFiles.join(', ')}</div>
              )}
              {drm?.error && <div className="font-mono text-[11px] text-red-600 dark:text-red-300">Detalle: {drm.error}</div>}
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={testWidevineEme}
                disabled={emeTesting}
                className="h-8 px-3 rounded-lg bg-light-primary dark:bg-electric-blue text-white dark:text-dark-on-primary text-[12px] font-semibold cursor-pointer disabled:opacity-50"
              >
                {emeTesting ? 'Probando...' : 'Probar Widevine (EME)'}
              </button>
              <button
                type="button"
                onClick={loadConfig}
                className="h-8 px-3 rounded-lg border border-light-outline-variant/60 dark:border-dark-outline-variant text-[12px] font-medium cursor-pointer"
              >
                Actualizar estado
              </button>
            </div>
            {emeResult && (
              <div className={`p-2.5 rounded-lg text-[11.5px] font-mono border ${
                emeResult.startsWith('OK:')
                  ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-700 dark:text-emerald-300'
                  : 'bg-red-500/10 border-red-500/30 text-red-700 dark:text-red-300'
              }`}>
                {emeResult}
              </div>
            )}
            <p className="text-[12px] text-light-on-surface-variant dark:text-dark-on-surface-variant leading-relaxed">
              Si <strong>Firma VMP (.sig)</strong> dice <strong>NO</strong>, el instalador se compiló sin firma de producción (o falló silenciosamente en versiones anteriores). Con este ajuste el build de Windows firma en <code>afterSign</code> y verifica los archivos <code>.sig</code>.
            </p>
          </div>
        </div>
      )}

      {/* Tab 7: Workspaces, Isolated Profiles & Auto Tab Suspension */}
      {tab === 'workspaces' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <div className="p-5 rounded-2xl border border-light-outline-variant/50 dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-[15px] font-semibold">Ventanas de Trabajo (Workspaces estilo Zen)</h3>
              <button
                type="button"
                onClick={() => setWorkspaceManagerOpen(true)}
                className="h-7 px-2.5 rounded-lg border border-light-outline-variant/60 dark:border-dark-outline-variant text-[11px] font-semibold inline-flex items-center gap-1 hover:bg-light-surface-container-high dark:hover:bg-dark-surface-container-high cursor-pointer"
              >
                <span className="material-symbols-outlined text-[14px]" aria-hidden="true">tune</span>
                <span>Configurar</span>
              </button>
            </div>
            <div className="flex gap-2">
              <input type="text" value={wsName} onChange={(e) => setWsName(e.target.value)} placeholder="Ej: Trabajo, Estudio, Streaming..." className="flex-1 h-9 px-3 rounded-lg bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant/60 dark:border-dark-outline-variant text-[12px]" />
              <button
                type="button"
                onClick={() => {
                  saveWorkspace(wsName);
                  setWsName('');
                }}
                className="h-9 px-3.5 rounded-lg bg-light-primary dark:bg-electric-blue text-white dark:text-dark-on-primary text-[12px] font-semibold cursor-pointer"
              >
                Guardar snapshot
              </button>
            </div>
            <div className="space-y-2">
              {workspaces.map((ws) => {
                const isWsActive = ws.id === activeWorkspaceId;
                const liveCount = tabs.filter((t) => (t.workspaceId || workspaces[0]?.id) === ws.id).length;
                return (
                  <div
                    key={ws.id}
                    style={isWsActive ? { borderColor: `${ws.color}88` } : undefined}
                    className={`p-3 rounded-xl border flex items-center justify-between gap-2 ${
                      isWsActive
                        ? 'bg-light-surface-container-low dark:bg-dark-surface-container-high/55'
                        : 'border-transparent bg-light-surface-container-low dark:bg-dark-surface-container-low'
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span
                        className="w-8 h-8 rounded-lg flex items-center justify-center shrink-0"
                        style={{ backgroundColor: `${ws.color}20`, color: ws.color }}
                      >
                        <span className="material-symbols-outlined text-[17px]" aria-hidden="true">
                          {ws.icon || 'workspaces'}
                        </span>
                      </span>
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className="text-[13px] font-semibold truncate">{ws.name}</span>
                          <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded" style={{ backgroundColor: `${ws.color}18`, color: ws.color }}>
                            {getPurposeLabel(ws.purpose, lang)}
                          </span>
                          {ws.isStartup && (
                            <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-emerald-500/15 text-emerald-700 dark:text-emerald-300">
                              Inicio
                            </span>
                          )}
                          {ws.pinnedDefault !== false && (
                            <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-black/5 dark:bg-white/10">
                              Fijada
                            </span>
                          )}
                        </div>
                        <div className="text-[11px] opacity-70">{liveCount} pestañas · {ws.description || ws.createdAt}</div>
                      </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => (isWsActive ? setWorkspaceManagerOpen(true) : switchWorkspace(ws.id))}
                        style={!isWsActive ? { backgroundColor: ws.color } : undefined}
                        className={`h-7 px-2.5 rounded-md text-[11px] font-semibold cursor-pointer ${
                          isWsActive
                            ? 'border border-light-outline-variant/60 dark:border-dark-outline-variant text-light-on-surface dark:text-dark-on-surface'
                            : 'text-white'
                        }`}
                      >
                        {isWsActive ? 'Editar' : 'Cambiar'}
                      </button>
                      <button
                        type="button"
                        disabled={workspaces.length <= 1}
                        onClick={() => deleteWorkspace(ws.id)}
                        className="text-[11px] text-red-500 hover:underline disabled:opacity-30 cursor-pointer"
                      >
                        Borrar
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="space-y-4">
            <div className="p-5 rounded-2xl border border-light-outline-variant/50 dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container space-y-3">
              <h3 className="text-[15px] font-semibold">Perfiles aislados (cookies y sesiones separadas)</h3>
              <div className="flex gap-2">
                <input type="text" value={profileName} onChange={(e) => setProfileName(e.target.value)} placeholder="Nuevo perfil (ej: Trabajo, Cliente)" className="flex-1 h-9 px-3 rounded-lg bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant/60 dark:border-dark-outline-variant text-[12px]" />
                <button
                  type="button"
                  onClick={() => {
                    createProfile(profileName);
                    setProfileName('');
                  }}
                  className="h-9 px-3.5 rounded-lg bg-light-primary dark:bg-electric-blue text-white dark:text-dark-on-primary text-[12px] font-semibold cursor-pointer"
                >
                  Crear
                </button>
              </div>
              <div className="space-y-2">
                {profiles.map((p) => (
                  <div key={p.id} className={`p-2.5 rounded-xl flex items-center justify-between gap-2 border ${
                    activeProfileId === p.id
                      ? 'border-light-primary dark:border-electric-blue bg-light-primary/10 dark:bg-electric-blue/10'
                      : 'border-transparent bg-light-surface-container-low dark:bg-dark-surface-container-low'
                  }`}>
                    <span className="text-[13px] font-semibold">{p.name}</span>
                    <div className="flex items-center gap-2">
                      <button type="button" onClick={() => switchProfile(p.id)} className="h-7 px-2.5 rounded-md bg-light-primary dark:bg-electric-blue text-white dark:text-dark-on-primary text-[11px] font-semibold cursor-pointer">
                        {activeProfileId === p.id ? 'Activo' : 'Usar'}
                      </button>
                      {p.id !== 'default' && (
                        <button type="button" onClick={() => deleteProfile(p.id)} className="text-[11px] text-red-500 hover:underline cursor-pointer">Borrar</button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="p-5 rounded-2xl border border-light-outline-variant/50 dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container space-y-2">
              <h3 className="text-[15px] font-semibold">Suspensión automática de pestañas (Ahorro de RAM)</h3>
              <select
                value={autoSuspendMinutes}
                onChange={(e) => setAutoSuspendMinutes(Number(e.target.value))}
                className="w-full h-9 px-3 rounded-lg bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant/60 dark:border-dark-outline-variant text-[12px]"
              >
                <option value={0}>Desactivado</option>
                <option value={5}>Suspender tras 5 min inactiva</option>
                <option value={15}>Suspender tras 15 min inactiva</option>
                <option value={30}>Suspender tras 30 min inactiva</option>
                <option value={60}>Suspender tras 60 min inactiva</option>
              </select>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
