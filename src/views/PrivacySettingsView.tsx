import React, { useState } from 'react';
import { InfoTooltip } from '../components/InfoTooltip';
import { SettingsLayout } from '../components/SettingsLayout';
import { ToggleSwitch } from '../components/ToggleSwitch';
import { useBrowser } from '../context/BrowserContext';
import type { ProxyProtocol, SearchEngineId } from '../types/rustnet';
import { DARK_PALETTES } from '../utils/darkPalettes';
import { getDesktopBridge } from '../utils/desktopBridge';
import { COUNTRY_REGION_LIST } from '../utils/networkRegion';

export const PrivacySettingsView: React.FC = () => {
  const {
    privacy,
    updatePrivacy,
    clearAllBrowsingData,
    resetAllPreferences,
    isDesktop,
    isDark,
    toggleTheme,
    darkPalette,
    setDarkPalette,
    lang,
    showToast,
    t,
    networkRegion,
    refreshNetworkRegion,
    setNetworkRegionCountry,
    clearGoogleLangCookies,
  } = useBrowser();
  const [testingProxy, setTestingProxy] = useState(false);
  const [proxyTestMsg, setProxyTestMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [detectingRegion, setDetectingRegion] = useState(false);
  const isEs = lang === 'es';

  const proxy = privacy.proxyVpn;

  const updateProxy = (patch: Partial<typeof proxy>) => {
    setProxyTestMsg(null);
    updatePrivacy({ proxyVpn: { ...proxy, ...patch } });
  };

  const handleToggleProxy = async () => {
    const nextEnabled = !proxy.enabled;
    const nextCfg = { ...proxy, enabled: nextEnabled };
    updatePrivacy({ proxyVpn: nextCfg });
    const bridge = getDesktopBridge();
    if (!bridge) {
      showToast(t('vpnStatusDesktopOnly'));
      return;
    }
    const res = await bridge.setProxy(nextCfg);
    if (!res.ok) {
      showToast(`${t('vpnApplyError')}: ${res.error || ''}`);
    } else if (res.active && res.rule) {
      showToast(`${t('vpnStatusActive')} ${res.rule}`);
    } else {
      showToast(t('vpnStatusOff'));
    }
  };

  const handleTestProxy = async () => {
    const bridge = getDesktopBridge();
    if (!bridge) {
      setProxyTestMsg({ ok: false, text: t('vpnStatusDesktopOnly') });
      return;
    }
    setTestingProxy(true);
    setProxyTestMsg(null);
    try {
      const res = await bridge.testProxy({ host: proxy.host, port: proxy.port });
      if (res.ok) {
        setProxyTestMsg({
          ok: true,
          text: `${t('vpnReachable')} (${res.latencyMs ?? 1} ms)`,
        });
      } else {
        setProxyTestMsg({
          ok: false,
          text: `${t('vpnUnreachable')}${res.error ? `: ${res.error}` : ''}`,
        });
      }
    } finally {
      setTestingProxy(false);
    }
  };

  return (
    <SettingsLayout
      activeRoute="settings-privacy"
      title={t('privacyTitle')}
      subtitle={t('privacySubtitle')}
      headerRight={
        <div className="inline-flex items-center gap-2 px-3.5 py-2 rounded-full bg-light-shield-green-bg dark:bg-shield-green-bg border border-light-shield-green-border dark:border-shield-green-border text-light-shield-green dark:text-shield-green text-[12px] font-semibold tabular-nums">
          <span className="material-symbols-outlined text-[16px] icon-filled" aria-hidden="true">
            verified_user
          </span>
          {privacy.totalBlockedAllTime.toLocaleString()} {t('totalBlocked')}
        </div>
      }
    >
      {/* Appearance & Studio Palette Picker */}
      <div className="p-6 rounded-2xl bg-light-surface-container-lowest/90 dark:bg-dark-surface-container/80 border border-light-outline-variant/50 dark:border-dark-outline-variant/70 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-light-outline-variant/40 dark:border-dark-outline-variant/60">
          <div>
            <h2 className="text-[17px] font-semibold font-headline text-light-on-surface dark:text-dark-on-surface inline-flex items-center gap-2">
              <span className="material-symbols-outlined text-[20px] text-light-primary dark:text-electric-blue" aria-hidden="true">
                palette
              </span>
              {isEs ? 'Apariencia y Paleta del Navegador' : 'Appearance & Studio Palette'}
            </h2>
            <p className="text-[13px] text-light-on-surface-variant dark:text-dark-on-surface-variant mt-0.5">
              {isEs
                ? 'Cambiá el modo claro/oscuro y aplicá cualquiera de las 4 paletas de estudio en todo el navegador.'
                : 'Switch light/dark mode and apply any of the 4 studio palettes across the entire browser.'}
            </p>
          </div>
          <button
            type="button"
            onClick={toggleTheme}
            className="h-9 px-3.5 rounded-lg bg-light-surface-container-high dark:bg-dark-surface-container-high border border-light-outline-variant/60 dark:border-dark-outline-variant text-[12.5px] font-semibold text-light-on-surface dark:text-dark-on-surface hover:border-light-primary dark:hover:border-electric-blue inline-flex items-center gap-2 cursor-pointer self-start sm:self-auto shrink-0"
          >
            <span className="material-symbols-outlined text-[17px]" aria-hidden="true">
              {isDark ? 'light_mode' : 'dark_mode'}
            </span>
            {isDark ? (isEs ? 'Modo Oscuro activo' : 'Dark Mode active') : (isEs ? 'Modo Claro activo' : 'Light Mode active')}
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {DARK_PALETTES.map((pal) => {
            const active = isDark && darkPalette === pal.id;
            return (
              <button
                key={pal.id}
                type="button"
                onClick={(e) => {
                  setDarkPalette(pal.id, e);
                  showToast(`${isEs ? 'Tema aplicado:' : 'Theme applied:'} ${pal.name[lang]}`);
                }}
                aria-pressed={active}
                className="text-left p-3.5 rounded-xl border transition-transform duration-150 hover:-translate-y-0.5 active:scale-[0.985] cursor-pointer flex flex-col gap-2.5"
                style={{
                  backgroundColor: pal.tokens.windowBg,
                  borderColor: active ? pal.tokens.accent : pal.tokens.borderStrong,
                  boxShadow: active ? `0 0 0 1px ${pal.tokens.accent}` : undefined,
                }}
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1">
                    {pal.swatches.map((hex, sIdx) => (
                      <span
                        key={hex}
                        className={`w-3.5 h-3.5 rounded-full border border-white/15 transition-transform duration-200 ${
                          active && sIdx === 2 ? 'scale-115' : ''
                        }`}
                        style={{ backgroundColor: hex }}
                      />
                    ))}
                  </div>
                  {active && (
                    <span
                      className="text-[10px] font-bold uppercase tracking-wider px-1.5 py-0.5 rounded"
                      style={{ backgroundColor: pal.tokens.accent, color: pal.tokens.onAccent }}
                    >
                      {isEs ? 'Activo' : 'Active'}
                    </span>
                  )}
                </div>
                <div>
                  <div className="text-[13px] font-semibold leading-tight" style={{ color: pal.tokens.textPrimary }}>
                    {pal.name[lang]}
                  </div>
                  <div className="text-[11px] mt-0.5 truncate" style={{ color: pal.tokens.textMuted }}>
                    {pal.styleLabel[lang]}
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Global Shields Defaults */}
      <div className="p-6 rounded-2xl bg-light-surface-container-lowest/90 dark:bg-dark-surface-container/80 border border-light-outline-variant/50 dark:border-dark-outline-variant/70 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-light-outline-variant/40 dark:border-dark-outline-variant/60">
          <div>
            <h2 className="text-[17px] font-semibold font-headline text-light-on-surface dark:text-dark-on-surface inline-flex items-center">
              {t('globalShieldsDefaults')}
              <InfoTooltip text={t('tipBlockingLevel')} />
            </h2>
            <p className="text-[13px] text-light-on-surface-variant dark:text-dark-on-surface-variant mt-0.5">
              {t('globalShieldsDesc')}
            </p>
          </div>
          <div className="inline-flex rounded-lg p-1 bg-light-surface-container-high dark:bg-dark-surface-container-low border border-light-outline-variant/50 dark:border-dark-outline-variant/70 shrink-0 self-start sm:self-auto">
            {(['standard', 'aggressive'] as const).map((level) => {
              const active = privacy.blockingLevel === level;
              return (
                <button
                  key={level}
                  type="button"
                  onClick={() => updatePrivacy({ blockingLevel: level })}
                  className={`px-3.5 py-1.5 rounded-md text-[12px] font-semibold transition-colors cursor-pointer ${
                    active
                      ? 'bg-light-primary dark:bg-electric-blue text-white dark:text-dark-on-primary shadow-sm'
                      : 'text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-on-surface dark:hover:text-dark-on-surface'
                  }`}
                >
                  {level === 'standard' ? t('standard') : t('aggressive')}
                </button>
              );
            })}
          </div>
        </div>

        <div className="divide-y divide-light-outline-variant/30 dark:divide-dark-outline-variant/50">
          <div className="py-3.5 flex items-center justify-between gap-4">
            <div>
              <div className="text-[14px] font-semibold text-light-on-surface dark:text-dark-on-surface inline-flex items-center">
                {t('httpsOnlyTitle')}
                <InfoTooltip text={t('tipHttpsOnly')} />
              </div>
              <div className="text-[12px] text-light-on-surface-variant dark:text-dark-on-surface-variant">
                {t('httpsOnlyDesc')}
              </div>
            </div>
            <ToggleSwitch
              checked={privacy.httpsOnly}
              onChange={() => updatePrivacy({ httpsOnly: !privacy.httpsOnly })}
              ariaLabel={t('httpsOnlyTitle')}
              variant="shield"
            />
          </div>

          <div className="py-3.5 flex items-center justify-between gap-4">
            <div>
              <div className="text-[14px] font-semibold text-light-on-surface dark:text-dark-on-surface inline-flex items-center">
                {t('antiFpTitle')}
                <InfoTooltip text={t('tipAntiFp')} />
              </div>
              <div className="text-[12px] text-light-on-surface-variant dark:text-dark-on-surface-variant">
                {t('antiFpDesc')}
              </div>
            </div>
            <ToggleSwitch
              checked={privacy.antiFingerprint}
              onChange={() => updatePrivacy({ antiFingerprint: !privacy.antiFingerprint })}
              ariaLabel={t('antiFpTitle')}
              variant="shield"
            />
          </div>

          <div className="py-3.5 flex items-center justify-between gap-4">
            <div>
              <div className="text-[14px] font-semibold text-light-on-surface dark:text-dark-on-surface inline-flex items-center">
                {t('webrtcTitle')}
                <InfoTooltip text={t('tipWebrtc')} />
              </div>
              <div className="text-[12px] text-light-on-surface-variant dark:text-dark-on-surface-variant">
                {t('webrtcDesc')}
              </div>
            </div>
            <ToggleSwitch
              checked={privacy.preventWebRtc}
              onChange={() => updatePrivacy({ preventWebRtc: !privacy.preventWebRtc })}
              ariaLabel={t('webrtcTitle')}
              variant="shield"
            />
          </div>
        </div>
      </div>

      {/* Network & Rust VPN / Proxy Tunnel */}
      <div className="p-6 rounded-2xl bg-light-surface-container-lowest/90 dark:bg-dark-surface-container/80 border border-light-outline-variant/50 dark:border-dark-outline-variant/70 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-light-outline-variant/40 dark:border-dark-outline-variant/60">
          <div>
            <h2 className="text-[17px] font-semibold font-headline text-light-on-surface dark:text-dark-on-surface inline-flex items-center">
              <span className="material-symbols-outlined text-[20px] text-light-primary dark:text-electric-blue mr-2" aria-hidden="true">
                vpn_lock
              </span>
              {t('vpnSectionTitle')}
              <InfoTooltip text={t('tipVpnEnable')} />
            </h2>
            <p className="text-[13px] text-light-on-surface-variant dark:text-dark-on-surface-variant mt-0.5">
              {t('vpnSectionDesc')}
            </p>
          </div>
          <div className="flex items-center gap-2.5 shrink-0 self-start sm:self-auto">
            <span className="text-[12px] font-semibold text-light-on-surface dark:text-dark-on-surface">
              {t('vpnEnableTitle')}
            </span>
            <ToggleSwitch
              checked={proxy.enabled}
              onChange={handleToggleProxy}
              ariaLabel={t('vpnEnableTitle')}
              variant="shield"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-12 gap-3.5">
          <div className="sm:col-span-3">
            <label className="flex items-center text-[12px] font-semibold text-light-on-surface-variant dark:text-dark-on-surface-variant mb-1">
              {t('vpnProtocolLabel')}
              <InfoTooltip text={t('tipVpnProtocol')} />
            </label>
            <select
              value={proxy.protocol}
              onChange={(e) => updateProxy({ protocol: e.target.value as ProxyProtocol })}
              aria-label={t('vpnProtocolLabel')}
              className="w-full h-9 px-3 rounded-lg bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant/60 dark:border-dark-outline-variant text-[13px] font-mono text-light-on-surface dark:text-dark-on-surface cursor-pointer"
            >
              <option value="socks5">SOCKS5</option>
              <option value="http">HTTP</option>
              <option value="https">HTTPS</option>
            </select>
          </div>

          <div className="sm:col-span-6">
            <label className="flex items-center text-[12px] font-semibold text-light-on-surface-variant dark:text-dark-on-surface-variant mb-1">
              {t('vpnHostLabel')}
              <InfoTooltip text={t('tipVpnHost')} />
            </label>
            <input
              type="text"
              value={proxy.host}
              onChange={(e) => updateProxy({ host: e.target.value })}
              placeholder="127.0.0.1"
              className="w-full h-9 px-3 rounded-lg bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant/60 dark:border-dark-outline-variant text-[13px] font-mono text-light-on-surface dark:text-dark-on-surface focus:outline-none focus:border-light-primary dark:focus:border-electric-blue"
            />
          </div>

          <div className="sm:col-span-3">
            <label className="flex items-center text-[12px] font-semibold text-light-on-surface-variant dark:text-dark-on-surface-variant mb-1">
              {t('vpnPortLabel')}
              <InfoTooltip text={t('tipVpnPort')} align="right" />
            </label>
            <input
              type="number"
              min={1}
              max={65535}
              value={proxy.port}
              onChange={(e) => updateProxy({ port: Number(e.target.value) || 1080 })}
              className="w-full h-9 px-3 rounded-lg bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant/60 dark:border-dark-outline-variant text-[13px] font-mono text-light-on-surface dark:text-dark-on-surface focus:outline-none focus:border-light-primary dark:focus:border-electric-blue"
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <div className="flex flex-wrap items-center gap-2 text-[12px] font-mono">
            {proxyTestMsg ? (
              <span
                className={
                  proxyTestMsg.ok
                    ? 'text-light-shield-green dark:text-shield-green font-semibold'
                    : 'text-red-500 font-semibold'
                }
              >
                {proxyTestMsg.text}
              </span>
            ) : !isDesktop ? (
              <span className="text-light-on-surface-variant dark:text-dark-on-surface-variant">
                {t('vpnStatusDesktopOnly')}
              </span>
            ) : proxy.enabled ? (
              <span className="text-light-shield-green dark:text-shield-green font-semibold">
                {t('vpnStatusActive')} {proxy.protocol}://{proxy.host}:{proxy.port}
              </span>
            ) : (
              <span className="text-light-on-surface-variant dark:text-dark-on-surface-variant">
                {t('vpnStatusOff')}
              </span>
            )}
          </div>

          <button
            type="button"
            disabled={testingProxy}
            onClick={handleTestProxy}
            className="h-9 px-4 rounded-lg bg-light-surface-container-high dark:bg-dark-surface-container-high border border-light-outline-variant/60 dark:border-dark-outline-variant text-[12px] font-semibold text-light-on-surface dark:text-dark-on-surface hover:border-light-primary dark:hover:border-electric-blue disabled:opacity-60 transition-colors cursor-pointer whitespace-nowrap"
          >
            {testingProxy ? t('vpnTesting') : t('vpnTestBtn')}
          </button>
        </div>
      </div>

      {/* Network Region & Google/Gmail Language (IP) */}
      <div className="p-6 rounded-2xl bg-light-surface-container-lowest/90 dark:bg-dark-surface-container/80 border border-light-outline-variant/50 dark:border-dark-outline-variant/70 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-light-outline-variant/40 dark:border-dark-outline-variant/60">
          <div>
            <h2 className="text-[17px] font-semibold font-headline text-light-on-surface dark:text-dark-on-surface inline-flex items-center gap-2">
              <span className="material-symbols-outlined text-[20px] text-light-primary dark:text-electric-blue" aria-hidden="true">
                public
              </span>
              {isEs ? 'Región de Red e Idioma Web (IP)' : 'Network Region & Web Locale (IP)'}
            </h2>
            <p className="text-[13px] text-light-on-surface-variant dark:text-dark-on-surface-variant mt-0.5">
              {isEs
                ? 'Detecta tu país según tu IP/red para abrir Google y Gmail en tu idioma y evitar redirecciones como google.ru.'
                : 'Detects your country from your IP/network so Google and Gmail load in your language and avoid foreign redirects.'}
            </p>
          </div>
          <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-light-surface-container-high dark:bg-dark-surface-container-high border border-light-outline-variant/60 dark:border-dark-outline-variant text-[12px] font-mono text-light-on-surface dark:text-dark-on-surface self-start sm:self-auto shrink-0">
            <span className="font-bold text-light-primary dark:text-electric-blue">{networkRegion.countryCode}</span>
            <span>{networkRegion.countryName}</span>
            {networkRegion.ip && (
              <span className="text-light-on-surface-variant dark:text-dark-on-surface-variant">
                · {networkRegion.ip}
              </span>
            )}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-12 gap-3.5 items-end">
          <div className="sm:col-span-6">
            <label className="block text-[12px] font-semibold text-light-on-surface-variant dark:text-dark-on-surface-variant mb-1">
              {isEs ? 'Modo de región' : 'Region mode'}
            </label>
            <select
              value={networkRegion.mode || 'auto'}
              onChange={async (e) => {
                const mode = e.target.value;
                setDetectingRegion(true);
                try {
                  const res = await setNetworkRegionCountry(mode);
                  showToast(
                    isEs
                      ? `Región actualizada: ${res.countryName} (${res.hl})`
                      : `Region updated: ${res.countryName} (${res.hl})`
                  );
                } finally {
                  setDetectingRegion(false);
                }
              }}
              aria-label={isEs ? 'Modo de región' : 'Region mode'}
              className="w-full h-9 px-3 rounded-lg bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant/60 dark:border-dark-outline-variant text-[13px] text-light-on-surface dark:text-dark-on-surface cursor-pointer"
            >
              <option value="auto">
                {isEs ? 'Automático según mi IP / Red' : 'Automatic (from IP / Network)'}
              </option>
              {COUNTRY_REGION_LIST.map((r) => (
                <option key={r.countryCode} value={r.countryCode}>
                  {r.countryName} ({r.countryCode} · {r.hl})
                </option>
              ))}
            </select>
          </div>

          <div className="sm:col-span-6 flex flex-wrap gap-2 sm:justify-end">
            <button
              type="button"
              disabled={detectingRegion}
              onClick={async () => {
                setDetectingRegion(true);
                try {
                  const res = await refreshNetworkRegion();
                  showToast(
                    isEs
                      ? `IP detectada: ${res.countryName} (${res.ip || res.source})`
                      : `Detected IP: ${res.countryName} (${res.ip || res.source})`
                  );
                } finally {
                  setDetectingRegion(false);
                }
              }}
              className="h-9 px-3.5 rounded-lg bg-light-surface-container-high dark:bg-dark-surface-container-high border border-light-outline-variant/60 dark:border-dark-outline-variant text-[12px] font-semibold text-light-on-surface dark:text-dark-on-surface hover:border-light-primary dark:hover:border-electric-blue disabled:opacity-60 inline-flex items-center gap-1.5 cursor-pointer"
            >
              <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                {detectingRegion ? 'hourglass_top' : 'my_location'}
              </span>
              {isEs ? 'Detectar IP ahora' : 'Detect IP now'}
            </button>

            <button
              type="button"
              onClick={() => clearGoogleLangCookies()}
              className="h-9 px-3.5 rounded-lg bg-light-primary/10 dark:bg-electric-blue/15 border border-light-primary/30 dark:border-electric-blue/35 text-[12px] font-semibold text-light-primary dark:text-electric-blue hover:bg-light-primary/18 dark:hover:bg-electric-blue/25 inline-flex items-center gap-1.5 cursor-pointer"
            >
              <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                translate
              </span>
              {isEs ? 'Limpiar idioma en Google/Gmail' : 'Reset Google/Gmail locale'}
            </button>
          </div>
        </div>

        <div className="text-[11.5px] font-mono text-light-on-surface-variant dark:text-dark-on-surface-variant">
          {isEs ? 'Dominio Google:' : 'Google domain:'} <strong className="text-light-on-surface dark:text-dark-on-surface">{networkRegion.googleDomain}</strong> · hl=<strong className="text-light-on-surface dark:text-dark-on-surface">{networkRegion.hl}</strong> · gl=<strong className="text-light-on-surface dark:text-dark-on-surface">{networkRegion.gl}</strong> · {isEs ? 'Origen:' : 'Source:'} {networkRegion.source}
        </div>
      </div>

      {/* Search & Telemetry */}
      <div className="p-6 rounded-2xl bg-light-surface-container-lowest/90 dark:bg-dark-surface-container/80 border border-light-outline-variant/50 dark:border-dark-outline-variant/70 space-y-2">
        <h2 className="text-[17px] font-semibold font-headline text-light-on-surface dark:text-dark-on-surface pb-2">
          {t('searchTelemetryTitle')}
        </h2>

        <div className="divide-y divide-light-outline-variant/30 dark:divide-dark-outline-variant/50">
          <div className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <div className="text-[14px] font-semibold text-light-on-surface dark:text-dark-on-surface inline-flex items-center">
                {t('defaultSearchEngine')}
                <InfoTooltip text={t('tipSearchEngine')} />
              </div>
              <div className="text-[12px] text-light-on-surface-variant dark:text-dark-on-surface-variant">
                {t('defaultSearchEngineDesc')}
              </div>
            </div>
            <select
              value={privacy.searchEngine || 'google'}
              onChange={(e) => updatePrivacy({ searchEngine: e.target.value as SearchEngineId })}
              aria-label={t('defaultSearchEngine')}
              className="h-9 px-3 rounded-lg bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant/60 dark:border-dark-outline-variant text-[13px] font-semibold text-light-on-surface dark:text-dark-on-surface cursor-pointer self-start sm:self-auto"
            >
              <option value="google">Google</option>
              <option value="rustnet">{t('engineRustNetDesc')}</option>
              <option value="brave">Brave Search</option>
              <option value="bing">Bing</option>
            </select>
          </div>

          <div className="py-3.5 flex items-center justify-between gap-4">
            <div>
              <div className="text-[14px] font-semibold text-light-on-surface dark:text-dark-on-surface inline-flex items-center">
                {t('stripParamsTitle')}
                <InfoTooltip text={t('tipStripParams')} />
              </div>
              <div className="text-[12px] text-light-on-surface-variant dark:text-dark-on-surface-variant">
                {t('stripParamsDesc')}
              </div>
            </div>
            <ToggleSwitch
              checked={privacy.stripTrackingParams}
              onChange={() => updatePrivacy({ stripTrackingParams: !privacy.stripTrackingParams })}
              ariaLabel={t('stripParamsTitle')}
              variant="primary"
            />
          </div>

          <div className="py-3.5 flex items-center justify-between gap-4">
            <div>
              <div className="text-[14px] font-semibold text-light-on-surface dark:text-dark-on-surface inline-flex items-center">
                {t('instantAnswersTitle')}
                <InfoTooltip text={t('tipInstantAnswers')} />
              </div>
              <div className="text-[12px] text-light-on-surface-variant dark:text-dark-on-surface-variant">
                {t('instantAnswersDesc')}
              </div>
            </div>
            <ToggleSwitch
              checked={privacy.privateInstantAnswers}
              onChange={() => updatePrivacy({ privateInstantAnswers: !privacy.privateInstantAnswers })}
              ariaLabel={t('instantAnswersTitle')}
              variant="primary"
            />
          </div>
        </div>
      </div>

      {/* Browsing Data & Reset */}
      <div className="p-6 rounded-2xl bg-light-surface-container-lowest/90 dark:bg-dark-surface-container/80 border border-light-outline-variant/50 dark:border-dark-outline-variant/70 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-[17px] font-semibold font-headline text-light-on-surface dark:text-dark-on-surface inline-flex items-center">
            {t('browsingDataTitle')}
            <InfoTooltip text={t('tipClearData')} />
          </h2>
          <p className="text-[13px] text-light-on-surface-variant dark:text-dark-on-surface-variant mt-0.5">
            {t('browsingDataDesc')}
          </p>
        </div>
        <div className="flex flex-wrap gap-2.5 shrink-0">
          <button
            type="button"
            title={t('tipClearData')}
            onClick={clearAllBrowsingData}
            className="h-9 px-4 rounded-lg bg-light-surface-container-high dark:bg-dark-surface-container-high border border-light-outline-variant/60 dark:border-dark-outline-variant text-[13px] font-semibold text-light-on-surface dark:text-dark-on-surface hover:border-red-400 hover:text-red-500 transition-colors cursor-pointer"
          >
            {t('clearBrowsingData')}
          </button>
          <button
            type="button"
            title={t('tipResetPrefs')}
            onClick={resetAllPreferences}
            className="h-9 px-4 rounded-lg bg-light-primary dark:bg-electric-blue text-white dark:text-dark-on-primary text-[13px] font-semibold hover:brightness-110 transition-all cursor-pointer"
          >
            {t('resetPreferences')}
          </button>
        </div>
      </div>
    </SettingsLayout>
  );
};
