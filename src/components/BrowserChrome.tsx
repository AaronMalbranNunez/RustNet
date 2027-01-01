import React, { useCallback, useEffect, useState } from 'react';
import { useBrowser } from '../context/BrowserContext';
import type { LangCode } from '../types/rustnet';
import { PWAInstallButton } from './PWAInstallButton';
import { ShieldsPopover } from './ShieldsPopover';
import { DownloadsPopover } from './DownloadsPopover';
import { PasswordsPopover } from './PasswordsPopover';
import { SafetyPopover } from './SafetyPopover';
import { getDesktopBridge } from '../utils/desktopBridge';
import { startTauriWindowDrag } from '../utils/tauriBridge';
import { matchPasswordsForUrl } from '../utils/passwordMatch';

export const BrowserChrome: React.FC = () => {
  const {
    tabs,
    workspaceTabs,
    workspaces,
    activeWorkspaceId,
    activeWorkspace,
    switchWorkspace,
    setWorkspaceManagerOpen,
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
    isDark,
    toggleTheme,
    t,
    shields,
    shieldsOpen,
    setShieldsOpen,
    safetyOpen,
    setSafetyOpen,
    siteSafety,
    siteSafetyEnabled,
    isCurrentBookmarked,
    toggleCurrentBookmark,
    setTabSwitcherOpen,
    setMobileMenuOpen,
    currentBlockedCount,
    isDesktop,
    showToast,
    runSiteAudit,
    auditRunning,
    downloads,
    downloadsOpen,
    setDownloadsOpen,
    passwordsOpen,
    setPasswordsOpen,
    vaultPasswords,
    downloadsIndicatorVisible,
    turboDownloadsEnabled,
    omniboxFocusNonce,
    setCommandPaletteOpen,
    splitView,
    toggleSplitView,
    toggleTabMute,
    triggerPip,
  } = useBrowser();

  const isBlankTab =
    activeTab.route === 'newtab' ||
    activeTab.route === 'private' ||
    activeTab.url === 'rustnet://newtab' ||
    activeTab.url === 'rustnet://private';
  const displayUrl = isBlankTab ? '' : activeTab.url;
  const matchedPasswordsCount = React.useMemo(
    () => (isBlankTab ? 0 : matchPasswordsForUrl(activeTab.webUrl || activeTab.url, vaultPasswords).length),
    [isBlankTab, activeTab.webUrl, activeTab.url, vaultPasswords]
  );

  const [omniboxValue, setOmniboxValue] = useState(displayUrl);
  const headerRef = React.useRef<HTMLElement | null>(null);
  const pcOmniboxRef = React.useRef<HTMLInputElement | null>(null);
  const mobileOmniboxRef = React.useRef<HTMLInputElement | null>(null);
  const tabStripRef = React.useRef<HTMLDivElement | null>(null);
  const activeTabElRef = React.useRef<HTMLDivElement | null>(null);
  const [canScrollLeft, setCanScrollLeft] = useState(false);
  const [canScrollRight, setCanScrollRight] = useState(false);
  const isAndroid = Boolean(getDesktopBridge()?.isAndroid);

  useEffect(() => {
    setOmniboxValue(displayUrl);
  }, [activeTab.id, displayUrl]);

  useEffect(() => {
    if (!omniboxFocusNonce) return;
    if (!(activeTab.route === 'newtab' || activeTab.route === 'private')) return;
    const focusOmnibox = () => {
      const isPc = !isAndroid && window.innerWidth >= 640;
      const el = isPc ? pcOmniboxRef.current : mobileOmniboxRef.current;
      if (el) {
        el.focus();
      }
    };
    const raf = window.requestAnimationFrame(focusOmnibox);
    const t1 = window.setTimeout(focusOmnibox, 45);
    const t2 = window.setTimeout(focusOmnibox, 120);
    return () => {
      window.cancelAnimationFrame(raf);
      window.clearTimeout(t1);
      window.clearTimeout(t2);
    };
  }, [omniboxFocusNonce, activeTab.id, activeTab.route, isAndroid]);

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

  const updateTabScrollState = useCallback(() => {
    const el = tabStripRef.current;
    if (!el) return;
    setCanScrollLeft(el.scrollLeft > 4);
    setCanScrollRight(el.scrollLeft + el.clientWidth < el.scrollWidth - 4);
  }, []);

  useEffect(() => {
    updateTabScrollState();
    const el = tabStripRef.current;
    if (!el) return;
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(updateTabScrollState) : null;
    ro?.observe(el);
    window.addEventListener('resize', updateTabScrollState);
    return () => {
      ro?.disconnect();
      window.removeEventListener('resize', updateTabScrollState);
    };
  }, [workspaceTabs.length, activeWorkspaceId, updateTabScrollState]);

  useEffect(() => {
    const el = activeTabElRef.current;
    if (el && typeof el.scrollIntoView === 'function') {
      el.scrollIntoView({ inline: 'nearest', block: 'nearest', behavior: 'smooth' });
    }
    const timer = window.setTimeout(updateTabScrollState, 180);
    return () => window.clearTimeout(timer);
  }, [activeTab.id, workspaceTabs.length, activeWorkspaceId, updateTabScrollState]);

  const scrollTabStrip = (delta: number) => {
    const el = tabStripRef.current;
    if (!el) return;
    el.scrollBy({ left: delta, behavior: 'smooth' });
  };

  const handleTabStripWheel = (e: React.WheelEvent<HTMLDivElement>) => {
    const el = tabStripRef.current;
    if (!el || el.scrollWidth <= el.clientWidth) return;
    if (Math.abs(e.deltaY) > Math.abs(e.deltaX)) {
      el.scrollLeft += e.deltaY;
      updateTabScrollState();
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    submitOmnibox(omniboxValue);
  };

  const canGoBack = activeTab.route === 'web' ? true : activeTab.historyIndex > 0;
  const canGoForward = activeTab.route === 'web' ? Boolean(activeTab.canWebGoForward) : activeTab.historyIndex < activeTab.history.length - 1;

  const activeDownloads = downloads.filter((d) => d.status === 'downloading' || d.status === 'paused');
  const isAnyDownloading = activeDownloads.some((d) => d.status === 'downloading');
  const avgDownloadPct = activeDownloads.length
    ? Math.round(
        (activeDownloads.reduce(
          (sum, d) => sum + (d.totalMb > 0 ? Math.min(1, d.downloadedMb / d.totalMb) : 0),
          0
        ) /
          activeDownloads.length) *
          100
      )
    : 100;

  const wsTabCountLabel = workspaceTabs.length > 99 ? '∞' : String(workspaceTabs.length);
  const tabCountLabel = tabs.length > 99 ? '∞' : String(tabs.length);
  const isEs = lang === 'es';
  const safetyDotClass =
    siteSafety.level === 'green'
      ? 'bg-emerald-500'
      : siteSafety.level === 'yellow'
      ? 'bg-amber-400'
      : 'bg-red-500';
  const safetyBadgeClass =
    siteSafety.level === 'green'
      ? 'text-emerald-600 dark:text-emerald-400 bg-emerald-500/12 hover:bg-emerald-500/20'
      : siteSafety.level === 'yellow'
      ? 'text-amber-600 dark:text-amber-400 bg-amber-500/15 hover:bg-amber-500/25'
      : 'text-red-600 dark:text-red-400 bg-red-500/15 hover:bg-red-500/25';
  const safetyLabel = isEs ? siteSafety.labelEs : siteSafety.labelEn;
  const starTooltip = isCurrentBookmarked
    ? (isEs ? 'Quitar de Favoritos' : 'Remove from Favorites')
    : (isEs ? 'Guardar en Favoritos (★)' : 'Save to Favorites (★)');

  return (
    <header ref={headerRef} className="sticky top-0 z-40 w-full select-none pt-[env(safe-area-inset-top)] bg-light-surface-container-high dark:bg-dark-surface-container-lowest">
      {/* ANDROID / MOBILE — Single Firefox-style toolbar (56px exact match for native WebView) */}
      <div className={`${isAndroid ? 'flex' : 'flex sm:hidden'} h-[56px] px-2 items-center gap-1.5 bg-light-surface-container-lowest/98 dark:bg-dark-surface-container/98 backdrop-blur-md border-b border-light-outline-variant/50 dark:border-dark-outline-variant/70`}>
        <button
          type="button"
          onClick={() => navigate('newtab')}
          aria-label={t('home')}
          title={t('home')}
          className="w-9 h-9 rounded-full flex items-center justify-center text-light-on-surface-variant dark:text-dark-on-surface-variant hover:bg-light-surface-container-high dark:hover:bg-dark-surface-container-high shrink-0 cursor-pointer"
        >
          <span className="material-symbols-outlined text-[20px]" aria-hidden="true">home</span>
        </button>

        {/* Firefox-style wide address pill with Traffic Light + Favorite Star */}
        <form onSubmit={handleSubmit} className="flex-1 min-w-0">
          <div className={`h-[38px] pl-1.5 pr-1 rounded-full border flex items-center gap-1.5 transition-colors ${
            activeTab.isPrivate
              ? 'bg-brand-purple/10 border-brand-purple/40 focus-within:border-brand-purple'
              : 'bg-light-surface-container-low dark:bg-dark-surface-container-low border-light-outline-variant/60 dark:border-dark-outline-variant/80 focus-within:border-light-primary dark:focus-within:border-electric-blue'
          }`}>
            <button
              type="button"
              data-safety-trigger="true"
              onClick={() => {
                setShieldsOpen(false);
                setDownloadsOpen(false);
                setMobileMenuOpen(false);
                setSafetyOpen((open) => !open);
              }}
              aria-expanded={safetyOpen}
              aria-label={`${isEs ? 'Seguridad del sitio:' : 'Site safety:'} ${safetyLabel}`}
              title={`${safetyLabel} · ${siteSafety.domain}`}
              className={`h-7 px-1.5 rounded-full flex items-center gap-1 shrink-0 cursor-pointer transition-colors ${
                activeTab.isPrivate
                  ? 'text-brand-purple'
                  : siteSafetyEnabled
                  ? safetyBadgeClass
                  : 'text-light-shield-green dark:text-shield-green'
              }`}
            >
              {!activeTab.isPrivate && siteSafetyEnabled && (
                <span className={`w-2 h-2 rounded-full shrink-0 ${safetyDotClass}`} aria-hidden="true" />
              )}
              <span className="material-symbols-outlined text-[15px]" aria-hidden="true">
                {activeTab.isPrivate ? 'visibility_off' : siteSafety.level === 'red' && siteSafetyEnabled ? 'gpp_maybe' : siteSafety.level === 'yellow' && siteSafetyEnabled ? 'warning' : 'lock'}
              </span>
            </button>
            <input
              ref={mobileOmniboxRef}
              type="text"
              value={omniboxValue}
              onChange={(e) => setOmniboxValue(e.target.value)}
              aria-label={t('omniboxPlaceholder')}
              placeholder={t('omniboxPlaceholder')}
              className="w-full bg-transparent text-[13px] font-mono text-light-on-surface dark:text-dark-on-surface placeholder:text-light-on-surface-variant/70 dark:placeholder:text-dark-on-surface-variant/70 focus:outline-none min-w-0"
            />
            <button
              type="button"
              onClick={toggleCurrentBookmark}
              aria-label={starTooltip}
              aria-pressed={isCurrentBookmarked}
              title={starTooltip}
              className={`w-7 h-7 rounded-full flex items-center justify-center shrink-0 transition-colors cursor-pointer ${
                isCurrentBookmarked
                  ? 'text-amber-500 bg-amber-500/12'
                  : 'text-light-on-surface-variant/75 dark:text-dark-on-surface-variant/75 hover:bg-black/5 dark:hover:bg-white/10'
              }`}
            >
              <span className={`material-symbols-outlined text-[17px] ${isCurrentBookmarked ? 'icon-filled' : ''}`} aria-hidden="true">
                star
              </span>
            </button>
          </div>
        </form>

        {/* Compact Shields icon + count */}
        <button
          type="button"
          data-shields-trigger="true"
          onClick={() => {
            setSafetyOpen(false);
            setDownloadsOpen(false);
            setShieldsOpen((open) => !open);
          }}
          aria-expanded={shieldsOpen}
          aria-label={t('shieldsActive')}
          className={`relative w-9 h-9 rounded-full flex items-center justify-center shrink-0 cursor-pointer ${
            activeTab.isPrivate
              ? 'text-brand-purple bg-brand-purple/12'
              : shields.siteEnabled
              ? 'text-light-shield-green dark:text-shield-green bg-light-shield-green-bg/80 dark:bg-shield-green-bg/80'
              : 'text-light-on-surface-variant dark:text-dark-on-surface-variant bg-light-surface-container-high dark:bg-dark-surface-container-high'
          }`}
        >
          <span className="material-symbols-outlined text-[18px] icon-filled" aria-hidden="true">
            {activeTab.isPrivate ? 'visibility_off' : shields.siteEnabled ? 'verified_user' : 'gpp_bad'}
          </span>
          {!activeTab.isPrivate && shields.siteEnabled && currentBlockedCount > 0 && (
            <span className="absolute -top-0.5 -right-0.5 min-w-[16px] h-[16px] px-1 rounded-full bg-light-shield-green dark:bg-shield-green text-white dark:text-dark-surface-container-lowest text-[9px] font-mono font-bold flex items-center justify-center tabular-nums">
              {currentBlockedCount > 99 ? '99+' : currentBlockedCount}
            </span>
          )}
        </button>

        {/* Auto-appearing Downloads indicator next to tab counter */}
        {(downloadsIndicatorVisible || downloadsOpen) && (
          <button
            type="button"
            data-downloads-trigger="true"
            onClick={() => {
              setSafetyOpen(false);
              setShieldsOpen(false);
              setDownloadsOpen((open) => !open);
            }}
            aria-label={t('downloadsTab')}
            aria-expanded={downloadsOpen}
            className={`relative w-9 h-9 rounded-full flex items-center justify-center shrink-0 cursor-pointer ${
              downloadsOpen || isAnyDownloading
                ? 'bg-light-primary/15 dark:bg-electric-blue/20 text-light-primary dark:text-electric-blue'
                : 'text-light-shield-green dark:text-shield-green'
            }`}
          >
            <span className="material-symbols-outlined text-[19px]" aria-hidden="true">
              {activeDownloads.length > 0 ? 'downloading' : 'download_done'}
            </span>
            {isAnyDownloading && (
              <span
                className="absolute bottom-1 left-2 right-2 h-[2px] rounded-full bg-light-primary/25 dark:bg-electric-blue/25 overflow-hidden"
                aria-hidden="true"
              >
                <span
                  className="block h-full bg-light-primary dark:bg-electric-blue transition-all duration-300"
                  style={{ width: `${Math.max(10, avgDownloadPct)}%` }}
                />
              </span>
            )}
          </button>
        )}

        {/* Firefox Mobile Tab Counter Box [ N ] */}
        <button
          type="button"
          onClick={() => {
            setSafetyOpen(false);
            setShieldsOpen(false);
            setDownloadsOpen(false);
            setMobileMenuOpen(false);
            setTabSwitcherOpen(true);
          }}
          aria-label={`Pestañas abiertas (${tabs.length})`}
          title={`Pestañas abiertas (${tabs.length})`}
          className="w-9 h-9 rounded-full flex items-center justify-center shrink-0 hover:bg-light-surface-container-high dark:hover:bg-dark-surface-container-high cursor-pointer"
        >
          <span
            className={`min-w-[22px] h-[22px] px-1 rounded-[5px] border-2 flex items-center justify-center text-[11px] font-bold font-mono tabular-nums leading-none ${
              activeTab.isPrivate
                ? 'border-brand-purple text-brand-purple'
                : 'border-light-on-surface dark:border-dark-on-surface text-light-on-surface dark:text-dark-on-surface'
            }`}
          >
            {tabCountLabel}
          </span>
        </button>

        {/* Firefox Mobile 3-dot Menu */}
        <button
          type="button"
          onClick={() => {
            setSafetyOpen(false);
            setShieldsOpen(false);
            setDownloadsOpen(false);
            setTabSwitcherOpen(false);
            setMobileMenuOpen(true);
          }}
          aria-label="Menú"
          title="Menú"
          className="w-9 h-9 rounded-full flex items-center justify-center text-light-on-surface dark:text-dark-on-surface hover:bg-light-surface-container-high dark:hover:bg-dark-surface-container-high shrink-0 cursor-pointer"
        >
          <span className="material-symbols-outlined text-[21px]" aria-hidden="true">more_vert</span>
        </button>
      </div>

      {/* DESKTOP / PC — 2-row chrome (exact 84px height for Electron CHROME_HEIGHT) */}
      <div className={isAndroid ? 'hidden' : 'hidden sm:block'}>
        {/* Row 1: Tab Strip (draggable title bar region in desktop app) */}
        <div
          data-tauri-drag-region
          onMouseDown={(e) => {
            if (e.button !== 0) return;
            const target = e.target as HTMLElement | null;
            if (target?.closest('button, input, select, a, [role="tab"]')) return;
            startTauriWindowDrag();
          }}
          className="h-[38px] px-3 flex items-center gap-1.5 bg-light-surface-container-high dark:bg-dark-surface-container-lowest border-b border-light-outline-variant/40 dark:border-dark-outline-variant/60 [-webkit-app-region:drag]"
        >
          {/* Window controls (desktop only): Red = Close, Yellow = Minimize, Green = Maximize */}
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

          {/* Zen-style Workspace Switcher (unified minimalist capsule) */}
          <div className="h-[28px] p-[2px] ml-1.5 mr-1 rounded-[9px] flex items-center gap-0.5 bg-black/[0.045] dark:bg-white/[0.05] border border-light-outline-variant/45 dark:border-white/[0.08] shrink-0 [-webkit-app-region:no-drag]">
            {(() => {
              const visibleWorkspaces =
                workspaces.length <= 4
                  ? workspaces
                  : [
                      activeWorkspace,
                      ...workspaces.filter((w) => w.id !== activeWorkspaceId).slice(0, 2),
                    ].filter(Boolean);
              const hiddenCount = Math.max(0, workspaces.length - visibleWorkspaces.length);

              return (
                <>
                  {visibleWorkspaces.map((ws) => {
                    const isWsActive = ws.id === activeWorkspaceId;
                    const wsCount = tabs.filter((t) => (t.workspaceId || workspaces[0]?.id) === ws.id).length;
                    return (
                      <button
                        key={ws.id}
                        type="button"
                        onClick={() => switchWorkspace(ws.id)}
                        title={`${ws.name}${ws.description ? ` · ${ws.description}` : ''} (${wsCount})`}
                        aria-pressed={isWsActive}
                        className={`h-[22px] px-2 rounded-[7px] inline-flex items-center gap-1.5 text-[11.5px] font-medium transition-all duration-150 whitespace-nowrap shrink-0 cursor-pointer ${
                          isWsActive
                            ? 'bg-light-surface-container-lowest dark:bg-dark-surface-container-high text-light-on-surface dark:text-dark-on-surface shadow-[0_1px_2px_rgba(0,0,0,0.16)] ring-1 ring-black/[0.06] dark:ring-white/[0.09]'
                            : 'text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-on-surface dark:hover:text-dark-on-surface hover:bg-black/[0.04] dark:hover:bg-white/[0.05]'
                        }`}
                      >
                        <span
                          className={`w-[6px] h-[6px] rounded-full shrink-0 transition-opacity ${
                            isWsActive ? 'opacity-100' : 'opacity-65'
                          }`}
                          style={{
                            backgroundColor: ws.color,
                            boxShadow: isWsActive ? `0 0 0 2px ${ws.color}2A` : undefined,
                          }}
                          aria-hidden="true"
                        />
                        <span className={`${isWsActive ? 'inline max-w-[84px]' : 'hidden lg:inline max-w-[68px]'} truncate leading-none`}>
                          {ws.name}
                        </span>
                      </button>
                    );
                  })}

                  <span
                    className="w-px h-3.5 bg-light-outline-variant/55 dark:bg-white/[0.1] mx-0.5 shrink-0"
                    aria-hidden="true"
                  />

                  <button
                    type="button"
                    onClick={() => {
                      setSafetyOpen(false);
                      setShieldsOpen(false);
                      setDownloadsOpen(false);
                      setMobileMenuOpen(false);
                      setWorkspaceManagerOpen(true);
                    }}
                    aria-label={isEs ? 'Gestionar ventanas de trabajo' : 'Manage workspaces'}
                    title={isEs ? 'Gestionar ventanas de trabajo' : 'Manage workspaces'}
                    className={`h-[22px] ${hiddenCount > 0 ? 'px-1.5 gap-0.5' : 'w-[22px]'} rounded-[7px] flex items-center justify-center text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-on-surface dark:hover:text-dark-on-surface hover:bg-black/[0.05] dark:hover:bg-white/[0.07] transition-colors cursor-pointer shrink-0`}
                  >
                    {hiddenCount > 0 ? (
                      <span className="text-[10.5px] font-mono font-semibold leading-none">+{hiddenCount}</span>
                    ) : (
                      <span className="material-symbols-outlined text-[15px]" aria-hidden="true">add</span>
                    )}
                  </button>
                </>
              );
            })()}
          </div>

          {/* Left scroll chevron when many tabs overflow */}
          {canScrollLeft && (
            <button
              type="button"
              onClick={() => scrollTabStrip(-240)}
              aria-label="Desplazar pestañas a la izquierda"
              className="h-[26px] w-[24px] rounded-md flex items-center justify-center text-light-on-surface-variant dark:text-dark-on-surface-variant hover:bg-light-surface-container-lowest/70 dark:hover:bg-dark-surface-container-high shrink-0 cursor-pointer [-webkit-app-region:no-drag]"
            >
              <span className="material-symbols-outlined text-[16px]" aria-hidden="true">chevron_left</span>
            </button>
          )}

          {/* Tab list + inline New Tab (+) button right next to the last tab */}
          <div className="flex-1 min-w-0 flex items-end gap-1 h-full">
            <div
              ref={tabStripRef}
              onScroll={updateTabScrollState}
              onWheel={handleTabStripWheel}
              className="min-w-0 flex items-end gap-1 h-full overflow-x-auto no-scrollbar pt-1"
            >
              {workspaceTabs.map((tab) => {
                const isActive = tab.id === activeTab.id;
                const activeBorder = tab.isPrivate
                  ? 'border-t-2 border-brand-purple'
                  : 'border-t-2';
                const accentStyle =
                  isActive && !tab.isPrivate && activeWorkspace?.color
                    ? { borderTopColor: activeWorkspace.color }
                    : undefined;

                return (
                  <div
                    key={tab.id}
                    ref={isActive ? activeTabElRef : null}
                    onClick={() => selectTab(tab.id)}
                    role="tab"
                    tabIndex={0}
                    aria-selected={isActive}
                    title={tab.title}
                    style={accentStyle}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        selectTab(tab.id);
                      }
                    }}
                    className={`group h-[33px] w-[160px] sm:w-[184px] min-w-[82px] max-w-[208px] shrink px-2.5 rounded-t-lg flex items-center gap-1.5 cursor-pointer transition-colors duration-[120ms] [-webkit-app-region:no-drag] ${
                      isActive
                        ? `bg-light-surface-container-lowest dark:bg-dark-surface-container text-light-on-surface dark:text-dark-on-surface ${activeBorder} shadow-sm`
                        : 'text-light-on-surface-variant dark:text-dark-on-surface-variant hover:bg-light-surface-container-lowest/50 dark:hover:bg-dark-surface-container/40'
                    } ${tab.suspended ? 'opacity-60' : ''}`}
                  >
                    <span
                      className={`material-symbols-outlined text-[15px] shrink-0 ${
                        tab.isPrivate
                          ? 'text-brand-purple'
                          : ''
                      }`}
                      style={
                        isActive && !tab.isPrivate && activeWorkspace?.color
                          ? { color: activeWorkspace.color }
                          : undefined
                      }
                      aria-hidden="true"
                    >
                      {tab.suspended ? 'bedtime' : tab.icon}
                    </span>
                    <span className="text-[12px] font-medium truncate flex-1 min-w-0">{tab.title}</span>
                    {(tab.audible || tab.muted) && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          toggleTabMute(tab.id);
                        }}
                        aria-label={tab.muted ? (isEs ? 'Activar sonido' : 'Unmute tab') : (isEs ? 'Silenciar pestaña' : 'Mute tab')}
                        title={tab.muted ? (isEs ? 'Activar sonido' : 'Unmute tab') : (isEs ? 'Silenciar pestaña' : 'Mute tab')}
                        className={`w-4 h-4 rounded flex items-center justify-center shrink-0 cursor-pointer transition-colors ${
                          tab.muted
                            ? 'text-red-500 hover:bg-red-500/15'
                            : 'text-light-primary dark:text-electric-blue hover:bg-light-primary/15 dark:hover:bg-electric-blue/15'
                        }`}
                      >
                        <span className="material-symbols-outlined text-[13px]" aria-hidden="true">
                          {tab.muted ? 'volume_off' : 'volume_up'}
                        </span>
                      </button>
                    )}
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
            </div>

            {/* Right scroll chevron when many tabs overflow */}
            {canScrollRight && (
              <button
                type="button"
                onClick={() => scrollTabStrip(240)}
                aria-label="Desplazar pestañas a la derecha"
                className="h-[26px] w-[24px] mb-1 rounded-md flex items-center justify-center text-light-on-surface-variant dark:text-dark-on-surface-variant hover:bg-light-surface-container-lowest/70 dark:hover:bg-dark-surface-container-high shrink-0 cursor-pointer [-webkit-app-region:no-drag]"
              >
                <span className="material-symbols-outlined text-[16px]" aria-hidden="true">chevron_right</span>
              </button>
            )}

            {/* New Tab (+) button sits immediately next to the last tab */}
            <button
              type="button"
              onClick={() => addNewTab()}
              aria-label={t('openNewTabLabel')}
              title={t('openNewTabLabel')}
              className="h-[26px] w-[26px] mb-1 rounded-md flex items-center justify-center text-light-on-surface-variant dark:text-dark-on-surface-variant hover:bg-light-surface-container-lowest/70 dark:hover:bg-dark-surface-container-high transition-colors shrink-0 cursor-pointer [-webkit-app-region:no-drag]"
            >
              <span className="material-symbols-outlined text-[17px]" aria-hidden="true">add</span>
            </button>
          </div>

          {/* All Tabs Grid / List button — ensures NO tab is ever lost on PC */}
          <button
            type="button"
            onClick={() => {
              setSafetyOpen(false);
              setShieldsOpen(false);
              setDownloadsOpen(false);
              setTabSwitcherOpen(true);
            }}
            aria-label={`${activeWorkspace?.name}: ${workspaceTabs.length} (${tabs.length} total)`}
            title={`${activeWorkspace?.name}: ${workspaceTabs.length} ${isEs ? 'pestañas' : 'tabs'} (${tabs.length} total)`}
            className="h-[26px] px-1.5 rounded-md inline-flex items-center gap-1 text-[11px] font-semibold font-mono text-light-on-surface-variant dark:text-dark-on-surface-variant hover:bg-light-surface-container-lowest/70 dark:hover:bg-dark-surface-container-high border border-light-outline-variant/50 dark:border-dark-outline-variant/70 transition-colors shrink-0 cursor-pointer [-webkit-app-region:no-drag] tabular-nums"
          >
            <span className="material-symbols-outlined text-[14px]" aria-hidden="true">grid_view</span>
            <span>{wsTabCountLabel}</span>
          </button>

          {/* Private Tab trigger */}
          <button
            type="button"
            onClick={() => addNewTab({ isPrivate: true, route: 'private' })}
            title={t('openPrivateWindow')}
            className="h-[26px] px-2.5 rounded-md inline-flex items-center gap-1.5 text-[11px] font-medium text-brand-purple bg-brand-purple/10 hover:bg-brand-purple/20 transition-colors whitespace-nowrap shrink-0 cursor-pointer [-webkit-app-region:no-drag]"
          >
            <span className="material-symbols-outlined text-[14px]" aria-hidden="true">visibility_off</span>
            <span>{t('privateBtn')}</span>
          </button>
        </div>

        {/* Row 2: Navigation Toolbar (balanced distribution — exact 46px height) */}
        <div className="h-[46px] px-3 flex items-center gap-2 bg-light-surface-container-lowest/95 dark:bg-dark-surface-container/95 backdrop-blur-md border-b border-light-outline-variant/40 dark:border-dark-outline-variant/60">
          {/* Nav buttons */}
          <div className="flex items-center gap-0.5 shrink-0">
            <button
              type="button"
              onClick={goBack}
              disabled={!canGoBack}
              aria-label={t('back')}
              title={t('back')}
              className="w-7 h-7 rounded-md flex items-center justify-center text-light-on-surface-variant dark:text-dark-on-surface-variant hover:bg-light-surface-container-high dark:hover:bg-dark-surface-container-high disabled:opacity-30 disabled:hover:bg-transparent transition-colors cursor-pointer disabled:cursor-default"
            >
              <span className="material-symbols-outlined text-[17px]" aria-hidden="true">arrow_back</span>
            </button>
            <button
              type="button"
              onClick={goForward}
              disabled={!canGoForward}
              aria-label={t('forward')}
              title={t('forward')}
              className="w-7 h-7 rounded-md flex items-center justify-center text-light-on-surface-variant dark:text-dark-on-surface-variant hover:bg-light-surface-container-high dark:hover:bg-dark-surface-container-high disabled:opacity-30 disabled:hover:bg-transparent transition-colors cursor-pointer disabled:cursor-default"
            >
              <span className="material-symbols-outlined text-[17px]" aria-hidden="true">arrow_forward</span>
            </button>
            <button
              type="button"
              onClick={reloadTab}
              aria-label={t('reload')}
              title={t('reload')}
              className="w-7 h-7 rounded-md flex items-center justify-center text-light-on-surface-variant dark:text-dark-on-surface-variant hover:bg-light-surface-container-high dark:hover:bg-dark-surface-container-high transition-colors cursor-pointer"
            >
              <span className="material-symbols-outlined text-[17px]" aria-hidden="true">refresh</span>
            </button>
            <button
              type="button"
              onClick={() => navigate('newtab')}
              aria-label={t('home')}
              title={t('home')}
              className="w-7 h-7 rounded-md flex items-center justify-center text-light-on-surface-variant dark:text-dark-on-surface-variant hover:bg-light-surface-container-high dark:hover:bg-dark-surface-container-high transition-colors cursor-pointer"
            >
              <span className="material-symbols-outlined text-[17px]" aria-hidden="true">home</span>
            </button>
          </div>

          {/* Balanced Omnibox: Traffic-Light Verdict + URL Input + Star Favorite + Reader Mode */}
          <form onSubmit={handleSubmit} className="flex-1 min-w-0 max-w-4xl mx-auto">
            <div className="h-[32px] pl-1.5 pr-1 rounded-full bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant/55 dark:border-dark-outline-variant/75 focus-within:border-light-primary dark:focus-within:border-electric-blue flex items-center gap-1.5 transition-colors">
              <button
                type="button"
                data-safety-trigger="true"
                onClick={() => {
                  setShieldsOpen(false);
                  setDownloadsOpen(false);
                  setMobileMenuOpen(false);
                  setSafetyOpen((open) => !open);
                }}
                aria-expanded={safetyOpen}
                aria-label={`${isEs ? 'Seguridad del sitio:' : 'Site safety:'} ${safetyLabel}`}
                title={`${safetyLabel} (${siteSafety.score}/100) · ${siteSafety.domain}`}
                className={`h-[24px] px-2 rounded-full inline-flex items-center gap-1.5 shrink-0 cursor-pointer transition-colors ${
                  activeTab.isPrivate
                    ? 'text-brand-purple bg-brand-purple/12'
                    : siteSafetyEnabled
                    ? safetyBadgeClass
                    : 'text-light-shield-green dark:text-shield-green hover:bg-black/5 dark:hover:bg-white/10'
                }`}
              >
                {!activeTab.isPrivate && siteSafetyEnabled && (
                  <span className={`w-2 h-2 rounded-full shrink-0 ${safetyDotClass}`} aria-hidden="true" />
                )}
                <span className="material-symbols-outlined text-[14px] shrink-0" aria-hidden="true">
                  {activeTab.isPrivate ? 'visibility_off' : siteSafety.level === 'red' && siteSafetyEnabled ? 'gpp_maybe' : siteSafety.level === 'yellow' && siteSafetyEnabled ? 'warning' : 'lock'}
                </span>
                {!activeTab.isPrivate && siteSafetyEnabled && siteSafety.level !== 'green' && (
                  <span className="text-[10.5px] font-semibold hidden md:inline">{safetyLabel}</span>
                )}
              </button>

              <input
                ref={pcOmniboxRef}
                type="text"
                value={omniboxValue}
                onChange={(e) => setOmniboxValue(e.target.value)}
                aria-label={t('omniboxPlaceholder')}
                placeholder={t('omniboxPlaceholder')}
                className="w-full bg-transparent text-[12.5px] font-mono text-light-on-surface dark:text-dark-on-surface placeholder:text-light-on-surface-variant/65 dark:placeholder:text-dark-on-surface-variant/65 focus:outline-none min-w-0 px-0.5"
              />

              <div className="flex items-center gap-0.5 shrink-0">
                <button
                  type="button"
                  data-passwords-trigger="true"
                  onClick={() => {
                    setSafetyOpen(false);
                    setShieldsOpen(false);
                    setDownloadsOpen(false);
                    setMobileMenuOpen(false);
                    setPasswordsOpen((open) => !open);
                  }}
                  aria-label={isEs ? 'Claves para este sitio' : 'Passwords for this site'}
                  aria-expanded={passwordsOpen}
                  title={
                    matchedPasswordsCount > 0
                      ? isEs
                        ? `${matchedPasswordsCount} clave${matchedPasswordsCount === 1 ? '' : 's'} guardada${matchedPasswordsCount === 1 ? '' : 's'} para este sitio (${vaultPasswords.length} en total)`
                        : `${matchedPasswordsCount} saved password${matchedPasswordsCount === 1 ? '' : 's'} for this site (${vaultPasswords.length} total)`
                      : vaultPasswords.length > 0
                      ? isEs
                        ? `Bóveda (${vaultPasswords.length} claves guardadas)`
                        : `Vault (${vaultPasswords.length} saved passwords)`
                      : isEs
                      ? 'Claves e importar CSV'
                      : 'Passwords & import CSV'
                  }
                  className={`relative h-6 px-1 rounded-full inline-flex items-center justify-center gap-0.5 transition-colors cursor-pointer ${
                    passwordsOpen || matchedPasswordsCount > 0
                      ? 'text-light-primary dark:text-electric-blue bg-light-primary/15 dark:bg-electric-blue/20 hover:brightness-105'
                      : 'text-light-on-surface-variant/75 dark:text-dark-on-surface-variant/75 hover:bg-black/5 dark:hover:bg-white/10'
                  }`}
                >
                  <span className="material-symbols-outlined text-[15px]" aria-hidden="true">vpn_key</span>
                  {matchedPasswordsCount > 0 ? (
                    <span className="text-[10px] font-mono font-bold tabular-nums pr-0.5">
                      {matchedPasswordsCount}
                    </span>
                  ) : vaultPasswords.length > 0 ? (
                    <span
                      className="w-1.5 h-1.5 rounded-full bg-light-primary/70 dark:bg-electric-blue/80"
                      aria-hidden="true"
                    />
                  ) : null}
                </button>

                <button
                  type="button"
                  onClick={toggleCurrentBookmark}
                  aria-label={starTooltip}
                  aria-pressed={isCurrentBookmarked}
                  title={starTooltip}
                  className={`w-6 h-6 rounded-full flex items-center justify-center transition-colors cursor-pointer ${
                    isCurrentBookmarked
                      ? 'text-amber-500 bg-amber-500/15 hover:bg-amber-500/25'
                      : 'text-light-on-surface-variant/75 dark:text-dark-on-surface-variant/75 hover:bg-black/5 dark:hover:bg-white/10 hover:text-amber-500'
                  }`}
                >
                  <span
                    className={`material-symbols-outlined text-[16px] ${isCurrentBookmarked ? 'icon-filled' : ''}`}
                    aria-hidden="true"
                  >
                    star
                  </span>
                </button>

                <button
                  type="button"
                  onClick={toggleReaderMode}
                  aria-label={activeTab.readerActive || activeTab.route === 'reader' ? t('exitReader') : t('readerMode')}
                  aria-pressed={Boolean(activeTab.readerActive || activeTab.route === 'reader')}
                  title={activeTab.readerActive || activeTab.route === 'reader' ? t('exitReader') : t('readerMode')}
                  className={`w-6 h-6 rounded-full flex items-center justify-center transition-colors cursor-pointer ${
                    activeTab.readerActive || activeTab.route === 'reader'
                      ? 'bg-light-primary/15 dark:bg-electric-blue/20 text-light-primary dark:text-electric-blue'
                      : 'text-light-on-surface-variant/75 dark:text-dark-on-surface-variant/75 hover:bg-black/5 dark:hover:bg-white/10'
                  }`}
                >
                  <span className="material-symbols-outlined text-[15px]" aria-hidden="true">auto_stories</span>
                </button>
              </div>
            </div>
          </form>

          {/* Compact Right Controls (quiet, balanced, no visual clutter) */}
          <div className="flex items-center gap-1 shrink-0">
            {/* Split View toggle */}
            <button
              type="button"
              onClick={() => toggleSplitView()}
              aria-label={isEs ? 'Vista dividida' : 'Split View'}
              aria-pressed={splitView.enabled}
              title={isEs ? 'Vista dividida (2 páginas)' : 'Split View (2 pages)'}
              className={`w-7 h-7 rounded-md flex items-center justify-center transition-colors cursor-pointer shrink-0 ${
                splitView.enabled
                  ? 'bg-light-primary/15 dark:bg-electric-blue/20 text-light-primary dark:text-electric-blue'
                  : 'text-light-on-surface-variant dark:text-dark-on-surface-variant hover:bg-light-surface-container-high dark:hover:bg-dark-surface-container-high'
              }`}
            >
              <span className="material-symbols-outlined text-[17px]" aria-hidden="true">splitscreen</span>
            </button>

            {/* Picture-in-Picture (web tabs) */}
            {activeTab.route === 'web' && (
              <button
                type="button"
                onClick={() => triggerPip(activeTab.id)}
                aria-label="Picture-in-Picture"
                title={isEs ? 'Video flotante (PiP)' : 'Picture-in-Picture (PiP)'}
                className="w-7 h-7 rounded-md flex items-center justify-center text-light-on-surface-variant dark:text-dark-on-surface-variant hover:bg-light-surface-container-high dark:hover:bg-dark-surface-container-high transition-colors cursor-pointer shrink-0"
              >
                <span className="material-symbols-outlined text-[17px]" aria-hidden="true">picture_in_picture_alt</span>
              </button>
            )}

            {/* Quick Command Palette (Ctrl+K) */}
            <button
              type="button"
              onClick={() => {
                setSafetyOpen(false);
                setShieldsOpen(false);
                setDownloadsOpen(false);
                setPasswordsOpen(false);
                setMobileMenuOpen(false);
                setCommandPaletteOpen(true);
              }}
              aria-label={isEs ? 'Paleta de comandos (Ctrl+K)' : 'Command Palette (Ctrl+K)'}
              title={isEs ? 'Paleta de comandos (Ctrl+K)' : 'Command Palette (Ctrl+K)'}
              className="w-7 h-7 rounded-md flex items-center justify-center text-light-on-surface-variant dark:text-dark-on-surface-variant hover:bg-light-surface-container-high dark:hover:bg-dark-surface-container-high transition-colors cursor-pointer shrink-0"
            >
              <span className="material-symbols-outlined text-[17px]" aria-hidden="true">terminal</span>
            </button>

            {/* Site Analyzer (icon-only, clean tooltip) */}
            <button
              type="button"
              onClick={() => runSiteAudit()}
              disabled={auditRunning}
              aria-label={t('auditAnalyzeBtn')}
              title={t('auditAnalyzeBtn')}
              className={`w-7 h-7 rounded-md flex items-center justify-center transition-colors cursor-pointer shrink-0 ${
                activeTab.route === 'audit'
                  ? 'bg-light-primary/15 dark:bg-electric-blue/20 text-light-primary dark:text-electric-blue'
                  : 'text-light-on-surface-variant dark:text-dark-on-surface-variant hover:bg-light-surface-container-high dark:hover:bg-dark-surface-container-high'
              }`}
            >
              <span className="material-symbols-outlined text-[17px]" aria-hidden="true">
                {auditRunning ? 'hourglass_top' : 'troubleshoot'}
              </span>
            </button>

            {/* Downloads button (always visible on desktop for 1-click access to downloads & Turbo toggle) */}
            <button
              type="button"
              data-downloads-trigger="true"
              onClick={() => {
                setSafetyOpen(false);
                setShieldsOpen(false);
                setPasswordsOpen(false);
                setMobileMenuOpen(false);
                setDownloadsOpen((open) => !open);
              }}
              aria-label={t('downloadsTab')}
              aria-expanded={downloadsOpen}
              title={`${t('downloadsTab')} · Turbo ${turboDownloadsEnabled ? 'ON (4x)' : 'OFF'}`}
              className={`relative h-7 px-1.5 rounded-md inline-flex items-center gap-1 transition-all cursor-pointer shrink-0 ${
                downloadsOpen || isAnyDownloading
                  ? 'bg-light-primary/15 dark:bg-electric-blue/20 text-light-primary dark:text-electric-blue'
                  : downloadsIndicatorVisible
                  ? 'text-light-shield-green dark:text-shield-green hover:bg-light-surface-container-high dark:hover:bg-dark-surface-container-high'
                  : 'text-light-on-surface-variant dark:text-dark-on-surface-variant hover:bg-light-surface-container-high dark:hover:bg-dark-surface-container-high'
              }`}
            >
              <span className="material-symbols-outlined text-[17px]" aria-hidden="true">
                {activeDownloads.length > 0 ? 'downloading' : downloadsIndicatorVisible ? 'download_done' : 'download'}
              </span>
              {turboDownloadsEnabled && activeDownloads.length === 0 && (
                <span
                  className="w-1.5 h-1.5 rounded-full bg-light-shield-green dark:bg-shield-green shrink-0"
                  aria-hidden="true"
                />
              )}
              {activeDownloads.length > 0 && (
                <span className="text-[10.5px] font-mono font-semibold tabular-nums">
                  {avgDownloadPct}%
                </span>
              )}
              {isAnyDownloading && (
                <span
                  className="absolute bottom-0.5 left-1 right-1 h-[2px] rounded-full bg-light-primary/25 dark:bg-electric-blue/25 overflow-hidden"
                  aria-hidden="true"
                >
                  <span
                    className="block h-full bg-light-primary dark:bg-electric-blue transition-all duration-300"
                    style={{ width: `${Math.max(8, avgDownloadPct)}%` }}
                  />
                </span>
              )}
            </button>

            {/* Compact Shields / Private Badge */}
            {activeTab.isPrivate ? (
              <button
                type="button"
                data-shields-trigger="true"
                onClick={() => {
                  setSafetyOpen(false);
                  setDownloadsOpen(false);
                  setPasswordsOpen(false);
                  setMobileMenuOpen(false);
                  setShieldsOpen((open) => !open);
                }}
                title={t('privateSession')}
                aria-label={t('privateSession')}
                className="h-7 px-2 rounded-full inline-flex items-center gap-1 text-[11px] font-semibold bg-brand-purple/12 text-brand-purple border border-brand-purple/35 hover:bg-brand-purple/20 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <span className="material-symbols-outlined text-[14px] icon-filled" aria-hidden="true">visibility_off</span>
                <span className="hidden lg:inline">{t('privateBtn')}</span>
              </button>
            ) : (
              <button
                type="button"
                data-shields-trigger="true"
                onClick={() => {
                  setSafetyOpen(false);
                  setDownloadsOpen(false);
                  setPasswordsOpen(false);
                  setMobileMenuOpen(false);
                  setShieldsOpen((open) => !open);
                }}
                aria-expanded={shieldsOpen}
                title={`${shields.siteEnabled ? t('shieldsActive') : t('shieldsPaused')} · ${shields.siteEnabled ? currentBlockedCount : 0} ${t('blockedLabel')}`}
                className={`h-7 px-2 rounded-full inline-flex items-center gap-1 text-[11px] font-semibold border transition-colors whitespace-nowrap shrink-0 cursor-pointer tabular-nums ${
                  shields.siteEnabled
                    ? 'bg-light-shield-green-bg/90 dark:bg-shield-green-bg/90 text-light-shield-green dark:text-shield-green border-light-shield-green-border/80 dark:border-shield-green-border/80 hover:brightness-105'
                    : 'bg-light-surface-container-high dark:bg-dark-surface-container-highest text-light-on-surface-variant dark:text-dark-on-surface-variant border-light-outline-variant/80 dark:border-dark-outline-variant'
                }`}
              >
                <span className="material-symbols-outlined text-[14px] icon-filled" aria-hidden="true">
                  {shields.siteEnabled ? 'verified_user' : 'gpp_bad'}
                </span>
                <span>{shields.siteEnabled ? currentBlockedCount : 0}</span>
              </button>
            )}

            {/* Install App (PWA) - only on web preview */}
            {!isDesktop && (
              <div className="hidden xl:flex">
                <PWAInstallButton compact />
              </div>
            )}

            {/* Live Language Selector (EN / ES / PT / FR) */}
            <select
              value={lang}
              onChange={(e) => setLang(e.target.value as LangCode)}
              aria-label={t('languageLabel')}
              title={t('languageLabel')}
              className="hidden md:block h-7 px-1.5 rounded-md bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant/55 dark:border-dark-outline-variant/75 text-[10.5px] font-mono font-semibold text-light-on-surface dark:text-dark-on-surface hover:border-light-primary dark:hover:border-electric-blue cursor-pointer shrink-0 focus:outline-none"
            >
              <option value="en">EN</option>
              <option value="es">ES</option>
              <option value="pt">PT</option>
              <option value="fr">FR</option>
            </select>

            {/* Contrast Light / Dark Theme Toggle (matches reference setup bar) */}
            <button
              type="button"
              onClick={toggleTheme}
              aria-label={isDark ? t('lightMode') : t('darkMode')}
              title={isDark ? t('lightMode') : t('darkMode')}
              className="w-7 h-7 rounded-md flex items-center justify-center text-light-on-surface-variant dark:text-dark-on-surface-variant hover:bg-light-surface-container-high dark:hover:bg-dark-surface-container-high transition-colors cursor-pointer shrink-0"
            >
              <span className="material-symbols-outlined text-[17px]" aria-hidden="true">contrast</span>
            </button>

            {/* Settings quick button */}
            <button
              type="button"
              onClick={() => {
                setSafetyOpen(false);
                setDownloadsOpen(false);
                setMobileMenuOpen(false);
                openSettingsTab('settings-privacy');
              }}
              aria-label={t('settings')}
              title={t('settings')}
              className={`w-7 h-7 rounded-md flex items-center justify-center transition-colors cursor-pointer shrink-0 ${
                activeTab.route.startsWith('settings-')
                  ? 'bg-light-primary/15 dark:bg-electric-blue/20 text-light-primary dark:text-electric-blue'
                  : 'text-light-on-surface-variant dark:text-dark-on-surface-variant hover:bg-light-surface-container-high dark:hover:bg-dark-surface-container-high'
              }`}
            >
              <span className="material-symbols-outlined text-[17px]" aria-hidden="true">settings</span>
            </button>

            {/* Clean More Menu (tucks Theme, Language, Power Tools, Viewport presets, Bookmarks) */}
            <button
              type="button"
              onClick={() => {
                setSafetyOpen(false);
                setShieldsOpen(false);
                setDownloadsOpen(false);
                setTabSwitcherOpen(false);
                setMobileMenuOpen((open) => !open);
              }}
              aria-label="Más opciones"
              title="Más opciones"
              className="w-7 h-7 rounded-md flex items-center justify-center text-light-on-surface-variant dark:text-dark-on-surface-variant hover:bg-light-surface-container-high dark:hover:bg-dark-surface-container-high transition-colors cursor-pointer shrink-0"
            >
              <span className="material-symbols-outlined text-[18px]" aria-hidden="true">more_vert</span>
            </button>
          </div>
        </div>
      </div>

      {/* Safety Traffic-Light, Shields & Downloads Popover Overlays */}
      <SafetyPopover />
      <ShieldsPopover />
      <DownloadsPopover />
      <PasswordsPopover />
    </header>
  );
};
