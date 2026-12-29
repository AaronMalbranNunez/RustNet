import React, { useEffect, useState } from 'react';
import { useBrowser } from '../context/BrowserContext';
import type { LangCode } from '../types/rustnet';
import { PWAInstallButton } from './PWAInstallButton';
import { ShieldsPopover } from './ShieldsPopover';
import { DownloadsPopover } from './DownloadsPopover';
import { getDesktopBridge } from '../utils/desktopBridge';

export const BrowserChrome: React.FC = () => {
  const {
    tabs,
    activeTab,
    selectTab,
    addNewTab,
    closeTab,
    navigate,
    openSettingsTab,
    goBack,
    goForward,
    reloadTab,
    toggleReaderMode,
    submitOmnibox,
    lang,
    setLang,
    t,
    isDark,
    toggleTheme,
    shields,
    shieldsOpen,
    setShieldsOpen,
    currentBlockedCount,
    isDesktop,
    showToast,
    viewportPreset,
    setViewportPreset,
    runSiteAudit,
    auditRunning,
    downloads,
    downloadsOpen,
    setDownloadsOpen,
    downloadsIndicatorVisible,
  } = useBrowser();

  const [omniboxValue, setOmniboxValue] = useState(activeTab.url);
  const headerRef = React.useRef<HTMLElement | null>(null);
  const isAndroid = Boolean(getDesktopBridge()?.isAndroid);

  useEffect(() => {
    setOmniboxValue(activeTab.url);
  }, [activeTab.id, activeTab.url]);

  useEffect(() => {
    const bridge = getDesktopBridge();
    const el = headerRef.current;
    if (!bridge?.setChromeHeight || !el) return;
    const report = () => {
      bridge.setChromeHeight?.(Math.ceil(el.getBoundingClientRect().height));
    };
    report();
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(report) : null;
    ro?.observe(el);
    window.addEventListener('resize', report);
    return () => {
      ro?.disconnect();
      window.removeEventListener('resize', report);
    };
  }, []);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    submitOmnibox(omniboxValue);
  };

  const canGoBack = activeTab.route === 'web' ? true : activeTab.historyIndex > 0;
  const canGoForward = activeTab.route === 'web' ? Boolean(activeTab.canWebGoForward) : activeTab.historyIndex < activeTab.history.length - 1;

  return (
    <header ref={headerRef} className="sticky top-0 z-40 w-full select-none pt-[env(safe-area-inset-top)] bg-light-surface-container-high dark:bg-dark-surface-container-lowest">
      {/* Row 1: Tab Strip (draggable title bar region in desktop app) */}
      <div className="h-[38px] px-3 flex items-center gap-2 bg-light-surface-container-high dark:bg-dark-surface-container-lowest border-b border-light-outline-variant/40 dark:border-dark-outline-variant/60 [-webkit-app-region:drag]">
        {/* Window controls (desktop only): Red = Close, Yellow = Minimize, Green = Maximize */}
        {!isAndroid && (
        <div className="group/win flex items-center gap-1.5 px-1 shrink-0 [-webkit-app-region:no-drag]">
          <button
            type="button"
            onClick={() => {
              const bridge = getDesktopBridge();
              if (bridge) bridge.closeWindow();
              else showToast(t('close'));
            }}
            aria-label={t('close')}
            title={t('close')}
            className="w-3 h-3 rounded-full bg-[#FF5F57] hover:brightness-95 border border-black/10 flex items-center justify-center cursor-pointer transition-all"
          >
            <span className="text-[9px] leading-none font-bold text-black/70 opacity-0 group-hover/win:opacity-100 select-none">×</span>
          </button>
          <button
            type="button"
            onClick={() => {
              const bridge = getDesktopBridge();
              if (bridge) bridge.minimizeWindow();
              else showToast(t('minimizeWindow'));
            }}
            aria-label={t('minimizeWindow')}
            title={t('minimizeWindow')}
            className="w-3 h-3 rounded-full bg-[#FEBC2E] hover:brightness-95 border border-black/10 flex items-center justify-center cursor-pointer transition-all"
          >
            <span className="text-[9px] leading-none font-bold text-black/70 opacity-0 group-hover/win:opacity-100 select-none">−</span>
          </button>
          <button
            type="button"
            onClick={() => {
              const bridge = getDesktopBridge();
              if (bridge) bridge.maximizeWindow();
              else showToast(t('maximizeWindow'));
            }}
            aria-label={t('maximizeWindow')}
            title={t('maximizeWindow')}
            className="w-3 h-3 rounded-full bg-[#28C840] hover:brightness-95 border border-black/10 flex items-center justify-center cursor-pointer transition-all"
          >
            <span className="text-[9px] leading-none font-bold text-black/70 opacity-0 group-hover/win:opacity-100 select-none">+</span>
          </button>
        </div>
        )}

        {/* Tab list */}
        <div className="flex-1 flex items-end gap-1 h-full overflow-x-auto no-scrollbar pt-1">
          {tabs.map((tab) => {
            const isActive = tab.id === activeTab.id;
            const activeBorder = tab.isPrivate
              ? 'border-t-2 border-brand-purple'
              : 'border-t-2 border-light-primary dark:border-electric-blue';

            return (
              <div
                key={tab.id}
                onClick={() => selectTab(tab.id)}
                role="tab"
                tabIndex={0}
                aria-selected={isActive}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    selectTab(tab.id);
                  }
                }}
                className={`group h-[33px] min-w-[100px] sm:min-w-[132px] max-w-[180px] sm:max-w-[216px] px-2.5 sm:px-3 rounded-t-lg flex items-center gap-1.5 sm:gap-2 cursor-pointer transition-colors duration-[120ms] shrink-0 [-webkit-app-region:no-drag] ${
                  isActive
                    ? `bg-light-surface-container-lowest dark:bg-dark-surface-container text-light-on-surface dark:text-dark-on-surface ${activeBorder} shadow-sm`
                    : 'text-light-on-surface-variant dark:text-dark-on-surface-variant hover:bg-light-surface-container-lowest/50 dark:hover:bg-dark-surface-container/40'
                }`}
              >
                <span
                  className={`material-symbols-outlined text-[15px] shrink-0 ${
                    tab.isPrivate
                      ? 'text-brand-purple'
                      : isActive
                      ? 'text-light-primary dark:text-electric-blue'
                      : ''
                  }`}
                  aria-hidden="true"
                >
                  {tab.icon}
                </span>
                <span className="text-[12px] font-medium truncate flex-1">{tab.title}</span>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    closeTab(tab.id);
                  }}
                  aria-label={`${t('closeTabLabel')} ${tab.title}`}
                  className="w-4 h-4 rounded flex items-center justify-center opacity-60 hover:opacity-100 hover:bg-light-surface-container-high dark:hover:bg-dark-surface-container-highest transition-opacity shrink-0 cursor-pointer"
                >
                  <span className="material-symbols-outlined text-[13px]" aria-hidden="true">close</span>
                </button>
              </div>
            );
          })}

          <button
            type="button"
            onClick={() => addNewTab()}
            aria-label={t('openNewTabLabel')}
            title={t('openNewTabLabel')}
            className="h-[28px] w-[28px] mb-0.5 rounded-md flex items-center justify-center text-light-on-surface-variant dark:text-dark-on-surface-variant hover:bg-light-surface-container-lowest/60 dark:hover:bg-dark-surface-container-high transition-colors shrink-0 cursor-pointer [-webkit-app-region:no-drag]"
          >
            <span className="material-symbols-outlined text-[17px]" aria-hidden="true">add</span>
          </button>
        </div>

        {/* Private Tab trigger */}
        <button
          type="button"
          onClick={() => addNewTab({ isPrivate: true, route: 'private' })}
          title={t('openPrivateWindow')}
          className="h-[26px] px-2.5 rounded-md inline-flex items-center gap-1.5 text-[11px] font-medium text-brand-purple bg-brand-purple/10 hover:bg-brand-purple/20 transition-colors whitespace-nowrap shrink-0 cursor-pointer [-webkit-app-region:no-drag]"
        >
          <span className="material-symbols-outlined text-[14px]" aria-hidden="true">visibility_off</span>
          <span className="hidden sm:inline">{t('privateBtn')}</span>
        </button>
      </div>

      {/* Row 2: Navigation Toolbar */}
      <div className="h-[46px] px-2 sm:px-3 flex items-center gap-1.5 sm:gap-2 bg-light-surface-container-lowest/95 dark:bg-dark-surface-container/95 backdrop-blur-md border-b border-light-outline-variant/40 dark:border-dark-outline-variant/60">
        {/* Nav buttons */}
        <div className="flex items-center gap-0.5 shrink-0">
          <button
            type="button"
            onClick={goBack}
            disabled={!canGoBack}
            aria-label={t('back')}
            title={t('back')}
            className="w-8 h-8 rounded-md flex items-center justify-center text-light-on-surface-variant dark:text-dark-on-surface-variant hover:bg-light-surface-container-high dark:hover:bg-dark-surface-container-high disabled:opacity-35 disabled:hover:bg-transparent transition-colors cursor-pointer disabled:cursor-default"
          >
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">arrow_back</span>
          </button>
          <button
            type="button"
            onClick={goForward}
            disabled={!canGoForward}
            aria-label={t('forward')}
            title={t('forward')}
            className="hidden sm:flex w-8 h-8 rounded-md items-center justify-center text-light-on-surface-variant dark:text-dark-on-surface-variant hover:bg-light-surface-container-high dark:hover:bg-dark-surface-container-high disabled:opacity-35 disabled:hover:bg-transparent transition-colors cursor-pointer disabled:cursor-default"
          >
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">arrow_forward</span>
          </button>
          <button
            type="button"
            onClick={reloadTab}
            aria-label={t('reload')}
            title={t('reload')}
            className="w-8 h-8 rounded-md flex items-center justify-center text-light-on-surface-variant dark:text-dark-on-surface-variant hover:bg-light-surface-container-high dark:hover:bg-dark-surface-container-high transition-colors cursor-pointer"
          >
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">refresh</span>
          </button>
          <button
            type="button"
            onClick={() => navigate('newtab')}
            aria-label={t('home')}
            title={t('home')}
            className="hidden sm:flex w-8 h-8 rounded-md items-center justify-center text-light-on-surface-variant dark:text-dark-on-surface-variant hover:bg-light-surface-container-high dark:hover:bg-dark-surface-container-high transition-colors cursor-pointer"
          >
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">home</span>
          </button>
        </div>

        {/* Omnibox */}
        <form onSubmit={handleSubmit} className="flex-1 min-w-0 max-w-3xl mx-auto">
          <div className="h-[34px] px-3 rounded-full bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant/60 dark:border-dark-outline-variant/80 focus-within:border-light-primary dark:focus-within:border-electric-blue flex items-center gap-2 transition-colors">
            <span
              className={`material-symbols-outlined text-[15px] shrink-0 ${
                activeTab.isPrivate
                  ? 'text-brand-purple'
                  : 'text-light-shield-green dark:text-shield-green'
              }`}
              aria-hidden="true"
            >
              {activeTab.isPrivate ? 'visibility_off' : 'lock'}
            </span>
            <input
              type="text"
              value={omniboxValue}
              onChange={(e) => setOmniboxValue(e.target.value)}
              aria-label={t('omniboxPlaceholder')}
              placeholder={t('omniboxPlaceholder')}
              className="w-full bg-transparent text-[13px] font-mono text-light-on-surface dark:text-dark-on-surface placeholder:text-light-on-surface-variant/70 dark:placeholder:text-dark-on-surface-variant/70 focus:outline-none min-w-0"
            />
          </div>
        </form>

        {/* Right Controls */}
        <div className="flex items-center gap-1.5 shrink-0">
          {/* Language */}
          <select
            value={lang}
            onChange={(e) => setLang(e.target.value as LangCode)}
            aria-label={t('languageLabel')}
            className="hidden md:block h-8 px-2 rounded-md bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant/50 dark:border-dark-outline-variant/70 text-[12px] font-semibold text-light-on-surface dark:text-dark-on-surface cursor-pointer"
          >
            <option value="en">EN</option>
            <option value="es">ES</option>
            <option value="pt">PT</option>
            <option value="fr">FR</option>
          </select>

          {/* Theme Toggle */}
          <button
            type="button"
            onClick={toggleTheme}
            aria-label={isDark ? t('lightMode') : t('darkMode')}
            title={isDark ? t('lightMode') : t('darkMode')}
            className="hidden sm:flex w-8 h-8 rounded-md items-center justify-center text-light-on-surface-variant dark:text-dark-on-surface-variant hover:bg-light-surface-container-high dark:hover:bg-dark-surface-container-high transition-colors cursor-pointer"
          >
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
              {isDark ? 'light_mode' : 'dark_mode'}
            </span>
          </button>

          {/* Reader Mode */}
          <button
            type="button"
            onClick={toggleReaderMode}
            aria-label={activeTab.readerActive || activeTab.route === 'reader' ? t('exitReader') : t('readerMode')}
            aria-pressed={Boolean(activeTab.readerActive || activeTab.route === 'reader')}
            title={activeTab.readerActive || activeTab.route === 'reader' ? t('exitReader') : t('readerMode')}
            className={`hidden sm:flex w-8 h-8 rounded-md items-center justify-center transition-colors cursor-pointer ${
              activeTab.readerActive || activeTab.route === 'reader'
                ? 'bg-light-primary/15 dark:bg-electric-blue/20 text-light-primary dark:text-electric-blue'
                : 'text-light-on-surface-variant dark:text-dark-on-surface-variant hover:bg-light-surface-container-high dark:hover:bg-dark-surface-container-high'
            }`}
          >
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">auto_stories</span>
          </button>

          {/* Responsive Viewport Presets */}
          <div className="hidden xl:inline-flex items-center rounded-md border border-light-outline-variant/50 dark:border-dark-outline-variant/70 bg-light-surface-container-low dark:bg-dark-surface-container-low p-0.5">
            {([375, 768, 1280] as const).map((w) => {
              const active = viewportPreset === w;
              return (
                <button
                  key={w}
                  type="button"
                  onClick={() => setViewportPreset(active ? 'auto' : w)}
                  title={`${t('vpSimulate')} ${w}px`}
                  aria-pressed={active}
                  className={`h-7 px-1.5 rounded text-[10px] font-mono font-semibold transition-colors cursor-pointer ${
                    active
                      ? 'bg-light-primary dark:bg-electric-blue text-white dark:text-dark-on-primary'
                      : 'text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-on-surface dark:hover:text-dark-on-surface'
                  }`}
                >
                  {w}
                </button>
              );
            })}
          </div>

          {/* Site Analyzer Button */}
          <button
            type="button"
            onClick={() => runSiteAudit()}
            disabled={auditRunning}
            aria-label={t('auditAnalyzeBtn')}
            title={t('auditAnalyzeBtn')}
            className={`hidden sm:inline-flex h-8 px-2.5 rounded-md items-center gap-1 text-[12px] font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
              activeTab.route === 'audit'
                ? 'bg-light-primary/15 dark:bg-electric-blue/20 text-light-primary dark:text-electric-blue'
                : 'text-light-on-surface-variant dark:text-dark-on-surface-variant hover:bg-light-surface-container-high dark:hover:bg-dark-surface-container-high'
            }`}
          >
            <span className="material-symbols-outlined text-[16px]" aria-hidden="true">troubleshoot</span>
            <span className="hidden lg:inline">{auditRunning ? '…' : t('auditAnalyzeBtn')}</span>
          </button>

          {/* Power Tools */}
          <button
            type="button"
            onClick={() => openSettingsTab('tools')}
            aria-label={t('powerTools')}
            title={t('powerTools')}
            className={`hidden sm:flex w-8 h-8 rounded-md items-center justify-center transition-colors cursor-pointer ${
              activeTab.route === 'tools'
                ? 'bg-light-primary/15 dark:bg-electric-blue/20 text-light-primary dark:text-electric-blue'
                : 'text-light-on-surface-variant dark:text-dark-on-surface-variant hover:bg-light-surface-container-high dark:hover:bg-dark-surface-container-high'
            }`}
          >
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">handyman</span>
          </button>

          {/* Install App (PWA) - only show on web, not inside native Electron */}
          {!isDesktop && (
            <div className="hidden md:flex">
              <PWAInstallButton compact />
            </div>
          )}

          {/* Firefox-style Downloads button (appears next to Settings while downloading, then auto-hides) */}
          {(downloadsIndicatorVisible || downloadsOpen) && (() => {
            const active = downloads.filter((d) => d.status === 'downloading' || d.status === 'paused');
            const isDownloading = active.some((d) => d.status === 'downloading');
            const avgPct = active.length
              ? Math.round(
                  active.reduce((sum, d) => sum + (d.totalMb > 0 ? Math.min(1, d.downloadedMb / d.totalMb) : 0), 0) /
                    active.length *
                    100
                )
              : 100;
            return (
              <button
                type="button"
                data-downloads-trigger="true"
                onClick={() => {
                  setShieldsOpen(false);
                  setDownloadsOpen((open) => !open);
                }}
                aria-label={t('downloadsTab')}
                aria-expanded={downloadsOpen}
                title={t('downloadsTab')}
                className={`relative h-8 px-2 rounded-md inline-flex items-center gap-1 transition-all cursor-pointer shrink-0 ${
                  downloadsOpen || isDownloading
                    ? 'bg-light-primary/15 dark:bg-electric-blue/20 text-light-primary dark:text-electric-blue'
                    : 'text-light-shield-green dark:text-shield-green hover:bg-light-surface-container-high dark:hover:bg-dark-surface-container-high'
                }`}
              >
                <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                  {active.length > 0 ? 'downloading' : 'download_done'}
                </span>
                {active.length > 0 && (
                  <span className="text-[11px] font-mono font-semibold tabular-nums hidden sm:inline">
                    {avgPct}%
                  </span>
                )}
                {isDownloading && (
                  <span
                    className="absolute bottom-0.5 left-1.5 right-1.5 h-[2px] rounded-full bg-light-primary/25 dark:bg-electric-blue/25 overflow-hidden"
                    aria-hidden="true"
                  >
                    <span
                      className="block h-full bg-light-primary dark:bg-electric-blue transition-all duration-300"
                      style={{ width: `${Math.max(8, avgPct)}%` }}
                    />
                  </span>
                )}
              </button>
            );
          })()}

          {/* Account / Settings */}
          <button
            type="button"
            onClick={() => {
              setDownloadsOpen(false);
              openSettingsTab('settings-privacy');
            }}
            aria-label={t('settings')}
            title={t('settings')}
            className={`w-8 h-8 rounded-md flex items-center justify-center transition-colors cursor-pointer ${
              activeTab.route.startsWith('settings-')
                ? 'bg-light-primary/15 dark:bg-electric-blue/20 text-light-primary dark:text-electric-blue'
                : 'text-light-on-surface-variant dark:text-dark-on-surface-variant hover:bg-light-surface-container-high dark:hover:bg-dark-surface-container-high'
            }`}
          >
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">settings</span>
          </button>

          {/* Shields Active / Private Badge */}
          {activeTab.isPrivate ? (
            <button
              type="button"
              data-shields-trigger="true"
              onClick={() => setShieldsOpen((open) => !open)}
              className="h-8 px-2 sm:px-3 rounded-full inline-flex items-center gap-1.5 text-[12px] font-semibold bg-brand-purple/15 text-brand-purple border border-brand-purple/40 hover:bg-brand-purple/25 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <span className="material-symbols-outlined text-[15px] icon-filled" aria-hidden="true">visibility_off</span>
              <span className="hidden sm:inline">{t('privateSession')}</span>
            </button>
          ) : (
            <button
              type="button"
              data-shields-trigger="true"
              onClick={() => setShieldsOpen((open) => !open)}
              aria-expanded={shieldsOpen}
              className={`h-8 px-2 sm:px-3 rounded-full inline-flex items-center gap-1 sm:gap-1.5 text-[12px] font-semibold border transition-colors whitespace-nowrap shrink-0 cursor-pointer tabular-nums ${
                shields.siteEnabled
                  ? 'bg-light-shield-green-bg dark:bg-shield-green-bg text-light-shield-green dark:text-shield-green border-light-shield-green-border dark:border-shield-green-border hover:brightness-105'
                  : 'bg-light-surface-container-high dark:bg-dark-surface-container-highest text-light-on-surface-variant dark:text-dark-on-surface-variant border-light-outline-variant dark:border-dark-outline-variant'
              }`}
            >
              <span className="material-symbols-outlined text-[15px] icon-filled" aria-hidden="true">
                {shields.siteEnabled ? 'verified_user' : 'gpp_bad'}
              </span>
              <span className="hidden lg:inline">
                {shields.siteEnabled ? `${t('shieldsActive')} · ` : `${t('shieldsPaused')} · `}
              </span>
              <span>
                {shields.siteEnabled ? currentBlockedCount : 0}
                <span className="hidden sm:inline"> {t('blockedLabel')}</span>
              </span>
            </button>
          )}
        </div>
      </div>

      {/* Mobile Quick Actions Strip (< 640px only — desktop untouched) */}
      <div className="sm:hidden h-[36px] px-2 flex items-center justify-around bg-light-surface-container-low/95 dark:bg-dark-surface-container-low/95 border-b border-light-outline-variant/40 dark:border-dark-outline-variant/60">
        <button
          type="button"
          onClick={() => navigate('newtab')}
          aria-label={t('home')}
          className="h-8 px-2.5 rounded-md flex items-center justify-center text-light-on-surface-variant dark:text-dark-on-surface-variant hover:bg-light-surface-container-high dark:hover:bg-dark-surface-container-high cursor-pointer"
        >
          <span className="material-symbols-outlined text-[18px]" aria-hidden="true">home</span>
        </button>
        <button
          type="button"
          onClick={goForward}
          disabled={!canGoForward}
          aria-label={t('forward')}
          className="h-8 px-2.5 rounded-md flex items-center justify-center text-light-on-surface-variant dark:text-dark-on-surface-variant disabled:opacity-35 cursor-pointer disabled:cursor-default"
        >
          <span className="material-symbols-outlined text-[18px]" aria-hidden="true">arrow_forward</span>
        </button>
        <button
          type="button"
          onClick={toggleReaderMode}
          aria-label={t('readerMode')}
          className={`h-8 px-2.5 rounded-md flex items-center justify-center cursor-pointer ${
            activeTab.readerActive || activeTab.route === 'reader'
              ? 'text-light-primary dark:text-electric-blue bg-light-primary/10 dark:bg-electric-blue/15'
              : 'text-light-on-surface-variant dark:text-dark-on-surface-variant'
          }`}
        >
          <span className="material-symbols-outlined text-[18px]" aria-hidden="true">auto_stories</span>
        </button>
        <button
          type="button"
          onClick={() => runSiteAudit()}
          disabled={auditRunning}
          aria-label={t('auditAnalyzeBtn')}
          className={`h-8 px-2.5 rounded-md flex items-center gap-1 text-[11px] font-semibold cursor-pointer ${
            activeTab.route === 'audit'
              ? 'text-light-primary dark:text-electric-blue bg-light-primary/10 dark:bg-electric-blue/15'
              : 'text-light-on-surface-variant dark:text-dark-on-surface-variant'
          }`}
        >
          <span className="material-symbols-outlined text-[17px]" aria-hidden="true">troubleshoot</span>
          <span>{auditRunning ? '…' : t('auditAnalyzeBtn')}</span>
        </button>
        <button
          type="button"
          onClick={() => openSettingsTab('tools')}
          aria-label={t('powerTools')}
          className={`h-8 px-2.5 rounded-md flex items-center justify-center cursor-pointer ${
            activeTab.route === 'tools'
              ? 'text-light-primary dark:text-electric-blue bg-light-primary/10 dark:bg-electric-blue/15'
              : 'text-light-on-surface-variant dark:text-dark-on-surface-variant'
          }`}
        >
          <span className="material-symbols-outlined text-[18px]" aria-hidden="true">handyman</span>
        </button>
        <button
          type="button"
          onClick={toggleTheme}
          aria-label={isDark ? t('lightMode') : t('darkMode')}
          className="h-8 px-2.5 rounded-md flex items-center justify-center text-light-on-surface-variant dark:text-dark-on-surface-variant cursor-pointer"
        >
          <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
            {isDark ? 'light_mode' : 'dark_mode'}
          </span>
        </button>
      </div>

      {/* Shields & Downloads Popover Overlays */}
      <ShieldsPopover />
      <DownloadsPopover />
    </header>
  );
};
