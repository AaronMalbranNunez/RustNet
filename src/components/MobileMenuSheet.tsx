import React, { useEffect } from 'react';
import { useBrowser } from '../context/BrowserContext';
import type { LangCode } from '../types/rustnet';
import { DARK_PALETTES } from '../utils/darkPalettes';

export const MobileMenuSheet: React.FC = () => {
  const {
    activeTab,
    mobileMenuOpen,
    setMobileMenuOpen,
    addNewTab,
    navigate,
    openSettingsTab,
    goBack,
    goForward,
    reloadTab,
    toggleReaderMode,
    runSiteAudit,
    auditRunning,
    viewportPreset,
    setViewportPreset,
    isDark,
    toggleTheme,
    darkPalette,
    setDarkPalette,
    lang,
    setLang,
    turboDownloadsEnabled,
    toggleTurboDownloads,
    setCommandPaletteOpen,
    toggleSplitView,
    triggerPip,
    captureScreenshot,
    exportPdf,
    clearCurrentSiteData,
    closeSiteAudit,
    closeDevTools,
    openSetup,
    workspaces,
    activeWorkspaceId,
    switchWorkspace,
    setWorkspaceManagerOpen,
    t,
  } = useBrowser();

  useEffect(() => {
    if (!mobileMenuOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMobileMenuOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [mobileMenuOpen, setMobileMenuOpen]);

  if (!mobileMenuOpen) return null;

  const canGoBack = activeTab.route === 'web' ? true : activeTab.historyIndex > 0;
  const canGoForward =
    activeTab.route === 'web'
      ? Boolean(activeTab.canWebGoForward)
      : activeTab.historyIndex < activeTab.history.length - 1;

  const runAndClose = (fn: () => void) => {
    setMobileMenuOpen(false);
    fn();
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/45 sm:bg-transparent backdrop-blur-[2px] sm:backdrop-blur-none flex items-end sm:items-start justify-center sm:justify-end sm:pt-[88px] sm:pr-3"
      role="dialog"
      aria-modal="true"
      aria-label="Menú del navegador"
      onClick={(e) => {
        if (e.target === e.currentTarget) setMobileMenuOpen(false);
      }}
    >
      <div className="w-full max-w-lg sm:w-[292px] sm:max-w-[292px] rounded-t-3xl sm:rounded-2xl bg-light-surface-container-lowest/98 dark:bg-dark-surface-container/98 backdrop-blur-xl border-t border-x sm:border border-light-outline-variant/60 dark:border-dark-outline-variant shadow-2xl overflow-hidden pb-[calc(16px+env(safe-area-inset-bottom))] sm:pb-3">
        {/* Drag handle (mobile only) */}
        <div className="pt-2.5 pb-1 flex justify-center sm:hidden">
          <div className="w-10 h-1 rounded-full bg-light-outline-variant/80 dark:bg-dark-outline-variant" />
        </div>

        {/* Firefox Mobile top navigation row */}
        <div className="px-4 py-2.5 grid grid-cols-4 gap-2 border-b border-light-outline-variant/40 dark:border-dark-outline-variant/60">
          <button
            type="button"
            disabled={!canGoBack}
            onClick={() => runAndClose(goBack)}
            aria-label={t('back')}
            className="h-11 rounded-xl flex flex-col items-center justify-center gap-0.5 text-light-on-surface dark:text-dark-on-surface hover:bg-light-surface-container-high dark:hover:bg-dark-surface-container-high disabled:opacity-35 cursor-pointer"
          >
            <span className="material-symbols-outlined text-[20px]" aria-hidden="true">arrow_back</span>
            <span className="text-[10px] font-medium">{t('back')}</span>
          </button>
          <button
            type="button"
            disabled={!canGoForward}
            onClick={() => runAndClose(goForward)}
            aria-label={t('forward')}
            className="h-11 rounded-xl flex flex-col items-center justify-center gap-0.5 text-light-on-surface dark:text-dark-on-surface hover:bg-light-surface-container-high dark:hover:bg-dark-surface-container-high disabled:opacity-35 cursor-pointer"
          >
            <span className="material-symbols-outlined text-[20px]" aria-hidden="true">arrow_forward</span>
            <span className="text-[10px] font-medium">{t('forward')}</span>
          </button>
          <button
            type="button"
            onClick={() => runAndClose(reloadTab)}
            aria-label={t('reload')}
            className="h-11 rounded-xl flex flex-col items-center justify-center gap-0.5 text-light-on-surface dark:text-dark-on-surface hover:bg-light-surface-container-high dark:hover:bg-dark-surface-container-high cursor-pointer"
          >
            <span className="material-symbols-outlined text-[20px]" aria-hidden="true">refresh</span>
            <span className="text-[10px] font-medium">{t('reload')}</span>
          </button>
          <button
            type="button"
            onClick={() => runAndClose(() => navigate('newtab'))}
            aria-label={t('home')}
            className="h-11 rounded-xl flex flex-col items-center justify-center gap-0.5 text-light-on-surface dark:text-dark-on-surface hover:bg-light-surface-container-high dark:hover:bg-dark-surface-container-high cursor-pointer"
          >
            <span className="material-symbols-outlined text-[20px]" aria-hidden="true">home</span>
            <span className="text-[10px] font-medium">{t('home')}</span>
          </button>
        </div>

        {/* Actions list */}
        <div className="px-3 pt-2 max-h-[60vh] overflow-y-auto space-y-1">
          {/* Zen-style Workspaces quick strip */}
          <div className="pb-1.5">
            <div className="flex items-center justify-between px-1 pb-1">
              <span className="text-[10.5px] font-semibold uppercase tracking-wide text-light-on-surface-variant dark:text-dark-on-surface-variant">
                {lang === 'es' ? 'Ventanas' : lang === 'pt' ? 'Janelas' : lang === 'fr' ? 'Espaces' : 'Workspaces'}
              </span>
              <button
                type="button"
                onClick={() => runAndClose(() => setWorkspaceManagerOpen(true))}
                className="text-[11px] font-semibold text-light-primary dark:text-electric-blue hover:underline cursor-pointer"
              >
                {lang === 'es' ? 'Gestionar' : lang === 'pt' ? 'Gerenciar' : lang === 'fr' ? 'Gérer' : 'Manage'}
              </button>
            </div>
            <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
              {workspaces.map((ws) => {
                const active = ws.id === activeWorkspaceId;
                return (
                  <button
                    key={ws.id}
                    type="button"
                    onClick={() => runAndClose(() => switchWorkspace(ws.id))}
                    style={
                      active
                        ? { backgroundColor: `${ws.color}22`, borderColor: `${ws.color}88`, color: ws.color }
                        : undefined
                    }
                    className={`h-8 px-2.5 rounded-lg border text-[12px] font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer ${
                      active
                        ? ''
                        : 'border-light-outline-variant/50 dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface-container-low text-light-on-surface dark:text-dark-on-surface'
                    }`}
                  >
                    <span
                      className="material-symbols-outlined text-[15px]"
                      style={!active ? { color: ws.color } : undefined}
                      aria-hidden="true"
                    >
                      {ws.icon || 'workspaces'}
                    </span>
                    <span>{ws.name}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2 pb-1.5">
            <button
              type="button"
              onClick={() => runAndClose(() => addNewTab())}
              className="h-11 px-3 rounded-xl bg-light-surface-container-high/80 dark:bg-dark-surface-container-high flex items-center gap-2 text-[13px] font-semibold text-light-on-surface dark:text-dark-on-surface cursor-pointer"
            >
              <span className="material-symbols-outlined text-[19px] text-light-primary dark:text-electric-blue" aria-hidden="true">add_box</span>
              <span className="truncate">Nueva pestaña</span>
            </button>
            <button
              type="button"
              onClick={() => runAndClose(() => addNewTab({ isPrivate: true, route: 'private' }))}
              className="h-11 px-3 rounded-xl bg-brand-purple/12 flex items-center gap-2 text-[13px] font-semibold text-brand-purple cursor-pointer"
            >
              <span className="material-symbols-outlined text-[19px]" aria-hidden="true">visibility_off</span>
              <span className="truncate">Privada</span>
            </button>
          </div>

          <button
            type="button"
            onClick={() => runAndClose(() => toggleReaderMode())}
            className="w-full h-11 px-3 rounded-xl flex items-center gap-3 text-[14px] text-light-on-surface dark:text-dark-on-surface hover:bg-light-surface-container-high dark:hover:bg-dark-surface-container-high cursor-pointer"
          >
            <span className="material-symbols-outlined text-[20px] text-light-on-surface-variant dark:text-dark-on-surface-variant" aria-hidden="true">auto_stories</span>
            <span className="flex-1 text-left">
              {activeTab.readerActive || activeTab.route === 'reader' ? t('exitReader') : t('readerMode')}
            </span>
          </button>

          <button
            type="button"
            disabled={auditRunning}
            onClick={() => runAndClose(() => runSiteAudit())}
            className="w-full h-11 px-3 rounded-xl flex items-center gap-3 text-[14px] text-light-on-surface dark:text-dark-on-surface hover:bg-light-surface-container-high dark:hover:bg-dark-surface-container-high disabled:opacity-50 cursor-pointer"
          >
            <span className="material-symbols-outlined text-[20px] text-light-primary dark:text-electric-blue" aria-hidden="true">troubleshoot</span>
            <span className="flex-1 text-left">{t('auditAnalyzeBtn')}</span>
            <span className="text-[11px] text-light-on-surface-variant dark:text-dark-on-surface-variant">Video / SEO</span>
          </button>

          <button
            type="button"
            onClick={() => runAndClose(() => openSettingsTab('settings-downloads'))}
            className="w-full h-11 px-3 rounded-xl flex items-center gap-3 text-[14px] text-light-on-surface dark:text-dark-on-surface hover:bg-light-surface-container-high dark:hover:bg-dark-surface-container-high cursor-pointer"
          >
            <span className="material-symbols-outlined text-[20px] text-light-on-surface-variant dark:text-dark-on-surface-variant" aria-hidden="true">download</span>
            <span className="flex-1 text-left">{t('downloadsTab')}</span>
          </button>

          <button
            type="button"
            onClick={toggleTurboDownloads}
            aria-pressed={turboDownloadsEnabled}
            className="w-full h-11 px-3 rounded-xl flex items-center gap-3 text-[14px] text-light-on-surface dark:text-dark-on-surface hover:bg-light-surface-container-high dark:hover:bg-dark-surface-container-high cursor-pointer"
          >
            <span
              className={`material-symbols-outlined text-[20px] ${
                turboDownloadsEnabled
                  ? 'text-light-shield-green dark:text-shield-green'
                  : 'text-light-on-surface-variant dark:text-dark-on-surface-variant'
              }`}
              aria-hidden="true"
            >
              bolt
            </span>
            <span className="flex-1 text-left">Descargas Turbo (4x)</span>
            <span
              className={`px-2 py-0.5 rounded-md text-[11px] font-semibold border ${
                turboDownloadsEnabled
                  ? 'bg-light-shield-green-bg dark:bg-shield-green-bg text-light-shield-green dark:text-shield-green border-light-shield-green-border/70 dark:border-shield-green-border/70'
                  : 'bg-light-surface-container-high dark:bg-dark-surface-container-high text-light-on-surface-variant dark:text-dark-on-surface-variant border-light-outline-variant/60 dark:border-dark-outline-variant'
              }`}
            >
              {turboDownloadsEnabled ? 'Activado' : 'Desactivado'}
            </span>
          </button>

          <button
            type="button"
            onClick={() => runAndClose(() => openSettingsTab('settings-bookmarks'))}
            className="w-full h-11 px-3 rounded-xl flex items-center gap-3 text-[14px] text-light-on-surface dark:text-dark-on-surface hover:bg-light-surface-container-high dark:hover:bg-dark-surface-container-high cursor-pointer"
          >
            <span className="material-symbols-outlined text-[20px] text-light-on-surface-variant dark:text-dark-on-surface-variant" aria-hidden="true">bookmarks</span>
            <span className="flex-1 text-left">{t('bookmarksTab')}</span>
          </button>

          <button
            type="button"
            onClick={() => runAndClose(() => openSettingsTab('tools'))}
            className="w-full h-11 px-3 rounded-xl flex items-center gap-3 text-[14px] text-light-on-surface dark:text-dark-on-surface hover:bg-light-surface-container-high dark:hover:bg-dark-surface-container-high cursor-pointer"
          >
            <span className="material-symbols-outlined text-[20px] text-light-on-surface-variant dark:text-dark-on-surface-variant" aria-hidden="true">handyman</span>
            <span className="flex-1 text-left">{t('powerTools')}</span>
          </button>

          <button
            type="button"
            onClick={() => runAndClose(() => openSettingsTab('advanced'))}
            className="w-full h-11 px-3 rounded-xl flex items-center gap-3 text-[14px] text-light-on-surface dark:text-dark-on-surface hover:bg-light-surface-container-high dark:hover:bg-dark-surface-container-high cursor-pointer"
          >
            <span className="material-symbols-outlined text-[20px] text-light-primary dark:text-electric-blue" aria-hidden="true">developer_mode</span>
            <span className="flex-1 text-left truncate">Consola Avanzada</span>
            <span className="text-[10.5px] text-light-on-surface-variant dark:text-dark-on-surface-variant">Red / DoH / DRM</span>
          </button>

          <div className="grid grid-cols-2 gap-1.5 py-1">
            <button
              type="button"
              onClick={() => runAndClose(() => setCommandPaletteOpen(true))}
              className="h-9 px-2.5 rounded-xl bg-light-surface-container-low dark:bg-dark-surface-container-low flex items-center gap-2 text-[12px] font-medium text-light-on-surface dark:text-dark-on-surface hover:bg-light-surface-container-high dark:hover:bg-dark-surface-container-high cursor-pointer"
            >
              <span className="material-symbols-outlined text-[17px] text-light-on-surface-variant dark:text-dark-on-surface-variant" aria-hidden="true">terminal</span>
              <span className="truncate">Comandos (Ctrl+K)</span>
            </button>
            <button
              type="button"
              onClick={() => runAndClose(() => toggleSplitView())}
              className="h-9 px-2.5 rounded-xl bg-light-surface-container-low dark:bg-dark-surface-container-low flex items-center gap-2 text-[12px] font-medium text-light-on-surface dark:text-dark-on-surface hover:bg-light-surface-container-high dark:hover:bg-dark-surface-container-high cursor-pointer"
            >
              <span className="material-symbols-outlined text-[17px] text-light-on-surface-variant dark:text-dark-on-surface-variant" aria-hidden="true">splitscreen</span>
              <span className="truncate">Vista dividida</span>
            </button>
            <button
              type="button"
              onClick={() => runAndClose(() => captureScreenshot(activeTab.id))}
              className="h-9 px-2.5 rounded-xl bg-light-surface-container-low dark:bg-dark-surface-container-low flex items-center gap-2 text-[12px] font-medium text-light-on-surface dark:text-dark-on-surface hover:bg-light-surface-container-high dark:hover:bg-dark-surface-container-high cursor-pointer"
            >
              <span className="material-symbols-outlined text-[17px] text-light-on-surface-variant dark:text-dark-on-surface-variant" aria-hidden="true">screenshot</span>
              <span className="truncate">Captura PNG</span>
            </button>
            <button
              type="button"
              onClick={() => runAndClose(() => exportPdf(activeTab.id))}
              className="h-9 px-2.5 rounded-xl bg-light-surface-container-low dark:bg-dark-surface-container-low flex items-center gap-2 text-[12px] font-medium text-light-on-surface dark:text-dark-on-surface hover:bg-light-surface-container-high dark:hover:bg-dark-surface-container-high cursor-pointer"
            >
              <span className="material-symbols-outlined text-[17px] text-light-on-surface-variant dark:text-dark-on-surface-variant" aria-hidden="true">picture_as_pdf</span>
              <span className="truncate">Exportar PDF</span>
            </button>
            {activeTab.route === 'web' && (
              <button
                type="button"
                onClick={() => runAndClose(() => triggerPip(activeTab.id))}
                className="h-9 px-2.5 rounded-xl bg-light-surface-container-low dark:bg-dark-surface-container-low flex items-center gap-2 text-[12px] font-medium text-light-on-surface dark:text-dark-on-surface hover:bg-light-surface-container-high dark:hover:bg-dark-surface-container-high cursor-pointer"
              >
                <span className="material-symbols-outlined text-[17px] text-light-on-surface-variant dark:text-dark-on-surface-variant" aria-hidden="true">picture_in_picture_alt</span>
                <span className="truncate">PiP</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => runAndClose(() => { clearCurrentSiteData(activeTab.id).catch(() => {}); })}
              className="h-9 px-2.5 rounded-xl bg-light-surface-container-low dark:bg-dark-surface-container-low flex items-center gap-2 text-[12px] font-medium text-light-on-surface dark:text-dark-on-surface hover:bg-light-surface-container-high dark:hover:bg-dark-surface-container-high cursor-pointer"
            >
              <span className="material-symbols-outlined text-[17px] text-light-on-surface-variant dark:text-dark-on-surface-variant" aria-hidden="true">delete_sweep</span>
              <span className="truncate">Limpiar sitio</span>
            </button>
          </div>

          <button
            type="button"
            onClick={() =>
              runAndClose(() => {
                closeDevTools();
                if (activeTab.route === 'audit') closeSiteAudit();
              })
            }
            className="w-full h-10 px-3 rounded-xl flex items-center gap-3 text-[13.5px] text-light-on-surface dark:text-dark-on-surface hover:bg-light-surface-container-high dark:hover:bg-dark-surface-container-high cursor-pointer"
          >
            <span className="material-symbols-outlined text-[19px] text-light-on-surface-variant dark:text-dark-on-surface-variant" aria-hidden="true">close</span>
            <span className="flex-1 text-left">Cerrar Inspección / DevTools</span>
          </button>

          <button
            type="button"
            onClick={() => runAndClose(() => openSettingsTab('settings-account'))}
            className="w-full h-10 px-3 rounded-xl flex items-center gap-3 text-[13.5px] text-light-on-surface dark:text-dark-on-surface hover:bg-light-surface-container-high dark:hover:bg-dark-surface-container-high cursor-pointer"
          >
            <span className="material-symbols-outlined text-[19px] text-light-primary dark:text-electric-blue" aria-hidden="true">person</span>
            <span className="flex-1 text-left">
              {lang === 'es' ? 'Cuenta, Sync e Importar' : lang === 'pt' ? 'Conta e Sincronização' : lang === 'fr' ? 'Compte et Sync' : 'Account & Sync'}
            </span>
          </button>

          <button
            type="button"
            onClick={() => runAndClose(() => openSettingsTab('settings-privacy'))}
            className="w-full h-10 px-3 rounded-xl flex items-center gap-3 text-[13.5px] text-light-on-surface dark:text-dark-on-surface hover:bg-light-surface-container-high dark:hover:bg-dark-surface-container-high cursor-pointer"
          >
            <span className="material-symbols-outlined text-[19px] text-light-on-surface-variant dark:text-dark-on-surface-variant" aria-hidden="true">settings</span>
            <span className="flex-1 text-left">{t('settings')}</span>
          </button>

          <button
            type="button"
            onClick={() => runAndClose(openSetup)}
            className="w-full h-10 px-3 rounded-xl flex items-center gap-3 text-[13.5px] text-light-on-surface dark:text-dark-on-surface hover:bg-light-surface-container-high dark:hover:bg-dark-surface-container-high cursor-pointer"
          >
            <span className="material-symbols-outlined text-[19px] text-light-primary dark:text-electric-blue" aria-hidden="true">install_desktop</span>
            <span className="flex-1 text-left">
              {lang === 'es' ? 'Instalador inicial' : lang === 'pt' ? 'Instalador inicial' : lang === 'fr' ? 'Installation initiale' : 'Setup Installer'}
            </span>
          </button>

          {/* Responsive Viewport Simulator (desktop only — tucked away cleanly!) */}
          <div className="hidden sm:flex items-center justify-between gap-2 px-3 py-1.5">
            <span className="text-[11.5px] font-medium text-light-on-surface-variant dark:text-dark-on-surface-variant">
              Vista
            </span>
            <div className="inline-flex items-center rounded-lg border border-light-outline-variant/50 dark:border-dark-outline-variant/70 bg-light-surface-container-low dark:bg-dark-surface-container-low p-0.5">
              {(['auto', 375, 768, 1280] as const).map((w) => {
                const active = viewportPreset === w;
                return (
                  <button
                    key={w}
                    type="button"
                    onClick={() => setViewportPreset(w)}
                    className={`h-6 px-1.5 rounded text-[10px] font-mono font-semibold cursor-pointer ${
                      active
                        ? 'bg-light-primary dark:bg-electric-blue text-white dark:text-dark-on-primary'
                        : 'text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-on-surface dark:hover:text-dark-on-surface'
                    }`}
                  >
                    {w === 'auto' ? 'Auto' : w}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex items-center justify-between gap-2 px-3 py-1.5">
            <span className="text-[11.5px] font-medium text-light-on-surface-variant dark:text-dark-on-surface-variant">
              {lang === 'es' ? 'Tema estudio' : 'Studio theme'}
            </span>
            <div className="flex items-center gap-1.5">
              {DARK_PALETTES.map((pal) => {
                const active = isDark && darkPalette === pal.id;
                return (
                  <button
                    key={pal.id}
                    type="button"
                    onClick={(e) => setDarkPalette(pal.id, e)}
                    title={pal.name[lang]}
                    aria-label={pal.name[lang]}
                    aria-pressed={active}
                    className={`w-6 h-6 rounded-full border-2 transition-transform duration-150 active:scale-90 cursor-pointer flex items-center justify-center ${
                      active ? 'scale-110 border-white shadow-sm' : 'border-white/20 opacity-80 hover:opacity-100 hover:scale-105'
                    }`}
                    style={{ backgroundColor: pal.tokens.accent }}
                  >
                    {active && (
                      <span className="w-2 h-2 rounded-full" style={{ backgroundColor: pal.tokens.onAccent }} />
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="pt-2 mt-1 border-t border-light-outline-variant/40 dark:border-dark-outline-variant/60 flex items-center justify-between gap-2 px-2">
            <button
              type="button"
              onClick={toggleTheme}
              className="h-9 px-3 rounded-xl bg-light-surface-container-high/80 dark:bg-dark-surface-container-high inline-flex items-center gap-2 text-[12px] font-semibold text-light-on-surface dark:text-dark-on-surface cursor-pointer"
            >
              <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                {isDark ? 'light_mode' : 'dark_mode'}
              </span>
              <span>{isDark ? t('lightMode') : t('darkMode')}</span>
            </button>

            <select
              value={lang}
              onChange={(e) => setLang(e.target.value as LangCode)}
              aria-label={t('languageLabel')}
              className="h-9 px-2.5 rounded-xl bg-light-surface-container-high/80 dark:bg-dark-surface-container-high border border-light-outline-variant/50 dark:border-dark-outline-variant text-[12px] font-semibold text-light-on-surface dark:text-dark-on-surface cursor-pointer"
            >
              <option value="en">EN</option>
              <option value="es">ES</option>
              <option value="pt">PT</option>
              <option value="fr">FR</option>
            </select>
          </div>
        </div>
      </div>
    </div>
  );
};
