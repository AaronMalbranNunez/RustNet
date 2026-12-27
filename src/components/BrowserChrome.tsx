import React, { useEffect, useState } from 'react';
import { useBrowser } from '../context/BrowserContext';
import type { LangCode } from '../types/rustnet';
import { PWAInstallButton } from './PWAInstallButton';
import { ShieldsPopover } from './ShieldsPopover';

export const BrowserChrome: React.FC = () => {
  const {
    tabs,
    activeTab,
    selectTab,
    addNewTab,
    closeTab,
    navigate,
    goBack,
    goForward,
    reloadTab,
    submitOmnibox,
    lang,
    setLang,
    isDark,
    toggleTheme,
    shields,
    shieldsOpen,
    setShieldsOpen,
    currentBlockedCount,
    isDesktop,
  } = useBrowser();

  const [omniboxValue, setOmniboxValue] = useState(activeTab.url);

  useEffect(() => {
    setOmniboxValue(activeTab.url);
  }, [activeTab.id, activeTab.url]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    submitOmnibox(omniboxValue);
  };

  const canGoBack = activeTab.route === 'web' ? true : activeTab.historyIndex > 0;
  const canGoForward = activeTab.route === 'web' ? Boolean(activeTab.canWebGoForward) : activeTab.historyIndex < activeTab.history.length - 1;

  return (
    <header className="sticky top-0 z-40 w-full select-none">
      {/* Row 1: Tab Strip */}
      <div className="h-[38px] px-3 flex items-center gap-2 bg-light-surface-container-high dark:bg-dark-surface-container-lowest border-b border-light-outline-variant/40 dark:border-dark-outline-variant/60">
        {/* Window controls */}
        <div className="flex items-center gap-1.5 px-1 shrink-0" aria-hidden="true">
          <span className="w-2.5 h-2.5 rounded-full bg-red-400/90 dark:bg-red-500/80" />
          <span className="w-2.5 h-2.5 rounded-full bg-amber-400/90 dark:bg-amber-500/80" />
          <span className="w-2.5 h-2.5 rounded-full bg-emerald-400/90 dark:bg-emerald-500/80" />
        </div>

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
                className={`group h-[33px] min-w-[132px] max-w-[216px] px-3 rounded-t-lg flex items-center gap-2 cursor-pointer transition-colors duration-[120ms] shrink-0 ${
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
                  aria-label={`Close tab ${tab.title}`}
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
            aria-label="Open new tab"
            title="New Tab"
            className="h-[28px] w-[28px] mb-0.5 rounded-md flex items-center justify-center text-light-on-surface-variant dark:text-dark-on-surface-variant hover:bg-light-surface-container-lowest/60 dark:hover:bg-dark-surface-container-high transition-colors shrink-0 cursor-pointer"
          >
            <span className="material-symbols-outlined text-[17px]" aria-hidden="true">add</span>
          </button>
        </div>

        {/* Private Tab trigger */}
        <button
          type="button"
          onClick={() => addNewTab({ isPrivate: true, route: 'private' })}
          title="Open Private Tab"
          className="h-[26px] px-2.5 rounded-md inline-flex items-center gap-1.5 text-[11px] font-medium text-brand-purple bg-brand-purple/10 hover:bg-brand-purple/20 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <span className="material-symbols-outlined text-[14px]" aria-hidden="true">visibility_off</span>
          <span className="hidden sm:inline">Private</span>
        </button>
      </div>

      {/* Row 2: Navigation Toolbar */}
      <div className="h-[46px] px-3 flex items-center gap-2 bg-light-surface-container-lowest/95 dark:bg-dark-surface-container/95 backdrop-blur-md border-b border-light-outline-variant/40 dark:border-dark-outline-variant/60">
        {/* Nav buttons */}
        <div className="flex items-center gap-0.5 shrink-0">
          <button
            type="button"
            onClick={goBack}
            disabled={!canGoBack}
            aria-label="Back"
            title="Back"
            className="w-8 h-8 rounded-md flex items-center justify-center text-light-on-surface-variant dark:text-dark-on-surface-variant hover:bg-light-surface-container-high dark:hover:bg-dark-surface-container-high disabled:opacity-35 disabled:hover:bg-transparent transition-colors cursor-pointer disabled:cursor-default"
          >
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">arrow_back</span>
          </button>
          <button
            type="button"
            onClick={goForward}
            disabled={!canGoForward}
            aria-label="Forward"
            title="Forward"
            className="w-8 h-8 rounded-md flex items-center justify-center text-light-on-surface-variant dark:text-dark-on-surface-variant hover:bg-light-surface-container-high dark:hover:bg-dark-surface-container-high disabled:opacity-35 disabled:hover:bg-transparent transition-colors cursor-pointer disabled:cursor-default"
          >
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">arrow_forward</span>
          </button>
          <button
            type="button"
            onClick={reloadTab}
            aria-label="Reload"
            title="Reload"
            className="w-8 h-8 rounded-md flex items-center justify-center text-light-on-surface-variant dark:text-dark-on-surface-variant hover:bg-light-surface-container-high dark:hover:bg-dark-surface-container-high transition-colors cursor-pointer"
          >
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">refresh</span>
          </button>
          <button
            type="button"
            onClick={() => navigate('newtab')}
            aria-label="Home"
            title="New Tab Home"
            className="w-8 h-8 rounded-md flex items-center justify-center text-light-on-surface-variant dark:text-dark-on-surface-variant hover:bg-light-surface-container-high dark:hover:bg-dark-surface-container-high transition-colors cursor-pointer"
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
              aria-label="Address bar and search"
              placeholder="Search RustNet, type !bang, or enter rustnet:// route..."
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
            aria-label="Language"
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
            aria-label={isDark ? 'Switch to light theme' : 'Switch to dark theme'}
            title={isDark ? 'Light Mode' : 'Dark Mode'}
            className="w-8 h-8 rounded-md flex items-center justify-center text-light-on-surface-variant dark:text-dark-on-surface-variant hover:bg-light-surface-container-high dark:hover:bg-dark-surface-container-high transition-colors cursor-pointer"
          >
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
              {isDark ? 'light_mode' : 'dark_mode'}
            </span>
          </button>

          {/* Reader Mode */}
          <button
            type="button"
            onClick={() => navigate('reader', { articleId: activeTab.articleId || 'memory-safety' })}
            aria-label="Reader Mode"
            title="Reader Mode"
            className={`hidden sm:flex w-8 h-8 rounded-md items-center justify-center transition-colors cursor-pointer ${
              activeTab.route === 'reader'
                ? 'bg-light-primary/15 dark:bg-electric-blue/20 text-light-primary dark:text-electric-blue'
                : 'text-light-on-surface-variant dark:text-dark-on-surface-variant hover:bg-light-surface-container-high dark:hover:bg-dark-surface-container-high'
            }`}
          >
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">auto_stories</span>
          </button>

          {/* Power Tools */}
          <button
            type="button"
            onClick={() => navigate('tools')}
            aria-label="Power Tools"
            title="Exclusive Power Tools"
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

          {/* Account / Settings */}
          <button
            type="button"
            onClick={() => navigate('settings-privacy')}
            aria-label="Settings"
            title="Settings & Privacy"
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
              className="h-8 px-3 rounded-full inline-flex items-center gap-1.5 text-[12px] font-semibold bg-brand-purple/15 text-brand-purple border border-brand-purple/40 hover:bg-brand-purple/25 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <span className="material-symbols-outlined text-[15px] icon-filled" aria-hidden="true">visibility_off</span>
              <span>Private Session</span>
            </button>
          ) : (
            <button
              type="button"
              data-shields-trigger="true"
              onClick={() => setShieldsOpen((open) => !open)}
              aria-expanded={shieldsOpen}
              className={`h-8 px-3 rounded-full inline-flex items-center gap-1.5 text-[12px] font-semibold border transition-colors whitespace-nowrap shrink-0 cursor-pointer tabular-nums ${
                shields.siteEnabled
                  ? 'bg-light-shield-green-bg dark:bg-shield-green-bg text-light-shield-green dark:text-shield-green border-light-shield-green-border dark:border-shield-green-border hover:brightness-105'
                  : 'bg-light-surface-container-high dark:bg-dark-surface-container-highest text-light-on-surface-variant dark:text-dark-on-surface-variant border-light-outline-variant dark:border-dark-outline-variant'
              }`}
            >
              <span className="material-symbols-outlined text-[15px] icon-filled" aria-hidden="true">
                {shields.siteEnabled ? 'verified_user' : 'gpp_bad'}
              </span>
              <span className="hidden lg:inline">
                {shields.siteEnabled ? 'Shields Active · ' : 'Shields Off · '}
              </span>
              <span>{shields.siteEnabled ? `${currentBlockedCount} blocked` : '0 blocked'}</span>
            </button>
          )}
        </div>
      </div>

      {/* Shields Popover Overlay */}
      <ShieldsPopover />
    </header>
  );
};
