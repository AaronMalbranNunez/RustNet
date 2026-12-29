import React, { useEffect, useMemo, useState } from 'react';
import { useBrowser } from '../context/BrowserContext';

function getDisplayHost(url: string, fallback: string): string {
  if (!url) return fallback;
  if (url.startsWith('rustnet://')) return url.replace('rustnet://', '');
  try {
    return new URL(url).hostname.replace(/^www\./, '');
  } catch {
    return fallback;
  }
}

export const TabSwitcherOverlay: React.FC = () => {
  const {
    tabs,
    activeTab,
    tabSwitcherOpen,
    setTabSwitcherOpen,
    selectTab,
    addNewTab,
    closeTab,
    closeTabsByGroup,
    showToast,
    t,
  } = useBrowser();

  const [group, setGroup] = useState<'normal' | 'private'>(
    activeTab.isPrivate ? 'private' : 'normal'
  );
  const [search, setSearch] = useState('');

  useEffect(() => {
    if (tabSwitcherOpen) {
      setGroup(activeTab.isPrivate ? 'private' : 'normal');
      setSearch('');
    }
  }, [tabSwitcherOpen, activeTab.isPrivate]);

  useEffect(() => {
    if (!tabSwitcherOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setTabSwitcherOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [tabSwitcherOpen, setTabSwitcherOpen]);

  const normalTabs = useMemo(() => tabs.filter((tab) => !tab.isPrivate), [tabs]);
  const privateTabs = useMemo(() => tabs.filter((tab) => tab.isPrivate), [tabs]);
  const groupTabs = group === 'private' ? privateTabs : normalTabs;

  const filteredTabs = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return groupTabs;
    return groupTabs.filter(
      (tab) =>
        tab.title.toLowerCase().includes(q) ||
        tab.url.toLowerCase().includes(q) ||
        getDisplayHost(tab.url, '').toLowerCase().includes(q)
    );
  }, [groupTabs, search]);

  if (!tabSwitcherOpen) return null;

  const isPrivateGroup = group === 'private';

  return (
    <div
      className="fixed inset-0 z-50 bg-black/55 backdrop-blur-sm flex sm:items-center sm:justify-center sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-label="Selector de pestañas"
      onClick={(e) => {
        if (e.target === e.currentTarget) setTabSwitcherOpen(false);
      }}
    >
      <div className="w-full h-full sm:h-auto sm:max-h-[82vh] sm:max-w-4xl flex flex-col sm:rounded-2xl bg-light-surface-container-low dark:bg-dark-surface-container-lowest border-0 sm:border sm:border-light-outline-variant/60 sm:dark:border-dark-outline-variant shadow-2xl overflow-hidden pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)]">
        {/* Header: Normal / Private toggle (Firefox Mobile style) */}
        <div className="px-3.5 sm:px-5 h-[56px] shrink-0 flex items-center justify-between gap-2 bg-light-surface-container-high/90 dark:bg-dark-surface-container border-b border-light-outline-variant/50 dark:border-dark-outline-variant/70">
          <div className="inline-flex items-center p-0.5 rounded-xl bg-black/5 dark:bg-white/5 border border-light-outline-variant/40 dark:border-dark-outline-variant/60">
            <button
              type="button"
              onClick={() => setGroup('normal')}
              className={`h-8 px-3 rounded-lg inline-flex items-center gap-1.5 text-[12px] font-semibold transition-colors cursor-pointer ${
                !isPrivateGroup
                  ? 'bg-light-surface-container-lowest dark:bg-dark-surface-container-high text-light-primary dark:text-electric-blue shadow-sm'
                  : 'text-light-on-surface-variant dark:text-dark-on-surface-variant'
              }`}
            >
              <span className="material-symbols-outlined text-[16px]" aria-hidden="true">tab</span>
              <span>Normales</span>
              <span className="text-[11px] font-mono tabular-nums opacity-80">{normalTabs.length}</span>
            </button>
            <button
              type="button"
              onClick={() => setGroup('private')}
              className={`h-8 px-3 rounded-lg inline-flex items-center gap-1.5 text-[12px] font-semibold transition-colors cursor-pointer ${
                isPrivateGroup
                  ? 'bg-brand-purple/20 text-brand-purple shadow-sm'
                  : 'text-light-on-surface-variant dark:text-dark-on-surface-variant'
              }`}
            >
              <span className="material-symbols-outlined text-[16px]" aria-hidden="true">visibility_off</span>
              <span>Privadas</span>
              <span className="text-[11px] font-mono tabular-nums opacity-80">{privateTabs.length}</span>
            </button>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => {
                addNewTab({ isPrivate: isPrivateGroup, route: isPrivateGroup ? 'private' : 'newtab' });
                setTabSwitcherOpen(false);
              }}
              aria-label={isPrivateGroup ? t('openPrivateWindow') : t('openNewTabLabel')}
              className={`h-9 px-3 rounded-xl inline-flex items-center gap-1 text-[12px] font-semibold cursor-pointer ${
                isPrivateGroup
                  ? 'bg-brand-purple text-white'
                  : 'bg-light-primary dark:bg-electric-blue text-white dark:text-dark-on-primary'
              }`}
            >
              <span className="material-symbols-outlined text-[18px]" aria-hidden="true">add</span>
              <span className="hidden sm:inline">Nueva</span>
            </button>
            <button
              type="button"
              onClick={() => setTabSwitcherOpen(false)}
              aria-label={t('close')}
              className="h-9 w-9 rounded-xl flex items-center justify-center text-light-on-surface-variant dark:text-dark-on-surface-variant hover:bg-black/10 dark:hover:bg-white/10 cursor-pointer"
            >
              <span className="material-symbols-outlined text-[20px]" aria-hidden="true">close</span>
            </button>
          </div>
        </div>

        {/* Search bar when user has many tabs */}
        {groupTabs.length > 4 && (
          <div className="px-3.5 sm:px-5 pt-3 shrink-0">
            <div className="h-9 px-3 rounded-xl bg-light-surface-container-lowest dark:bg-dark-surface-container border border-light-outline-variant/60 dark:border-dark-outline-variant flex items-center gap-2">
              <span className="material-symbols-outlined text-[17px] text-light-on-surface-variant dark:text-dark-on-surface-variant" aria-hidden="true">
                search
              </span>
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Buscar entre tus pestañas abiertas..."
                aria-label="Buscar pestañas"
                className="w-full bg-transparent text-[13px] text-light-on-surface dark:text-dark-on-surface placeholder:text-light-on-surface-variant/70 focus:outline-none"
              />
              {search && (
                <button
                  type="button"
                  onClick={() => setSearch('')}
                  aria-label="Limpiar búsqueda"
                  className="text-light-on-surface-variant hover:text-light-on-surface cursor-pointer"
                >
                  <span className="material-symbols-outlined text-[16px]" aria-hidden="true">close</span>
                </button>
              )}
            </div>
          </div>
        )}

        {/* Card Grid */}
        <div className="flex-1 overflow-y-auto p-3.5 sm:p-5">
          {filteredTabs.length === 0 ? (
            <div className="h-full min-h-[200px] flex flex-col items-center justify-center text-center gap-3 text-light-on-surface-variant dark:text-dark-on-surface-variant">
              <span
                className={`material-symbols-outlined text-[42px] opacity-60 ${
                  isPrivateGroup ? 'text-brand-purple' : ''
                }`}
                aria-hidden="true"
              >
                {isPrivateGroup ? 'visibility_off' : 'tab'}
              </span>
              <p className="text-[13px]">
                {search.trim()
                  ? 'No hay pestañas que coincidan con tu búsqueda.'
                  : isPrivateGroup
                  ? 'No tenés pestañas privadas abiertas.'
                  : 'No hay pestañas abiertas.'}
              </p>
              <button
                type="button"
                onClick={() => {
                  addNewTab({ isPrivate: isPrivateGroup, route: isPrivateGroup ? 'private' : 'newtab' });
                  setTabSwitcherOpen(false);
                }}
                className={`h-9 px-4 rounded-xl text-[13px] font-semibold inline-flex items-center gap-1.5 cursor-pointer ${
                  isPrivateGroup
                    ? 'bg-brand-purple text-white'
                    : 'bg-light-primary dark:bg-electric-blue text-white dark:text-dark-on-primary'
                }`}
              >
                <span className="material-symbols-outlined text-[17px]" aria-hidden="true">add</span>
                <span>{isPrivateGroup ? 'Abrir pestaña privada' : 'Abrir nueva pestaña'}</span>
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
              {filteredTabs.map((tab) => {
                const isActive = tab.id === activeTab.id;
                const host = getDisplayHost(tab.url, tab.route);
                return (
                  <div
                    key={tab.id}
                    role="button"
                    tabIndex={0}
                    onClick={() => {
                      selectTab(tab.id);
                      setTabSwitcherOpen(false);
                    }}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        selectTab(tab.id);
                        setTabSwitcherOpen(false);
                      }
                    }}
                    className={`group relative rounded-2xl border overflow-hidden flex flex-col cursor-pointer transition-all bg-light-surface-container-lowest dark:bg-dark-surface-container ${
                      isActive
                        ? tab.isPrivate
                          ? 'border-brand-purple ring-2 ring-brand-purple/40 shadow-md'
                          : 'border-light-primary dark:border-electric-blue ring-2 ring-light-primary/35 dark:ring-electric-blue/35 shadow-md'
                        : 'border-light-outline-variant/60 dark:border-dark-outline-variant hover:border-light-primary/60 dark:hover:border-electric-blue/60'
                    }`}
                  >
                    {/* Card top strip */}
                    <div className="px-2.5 h-8 flex items-center justify-between gap-1.5 bg-light-surface-container-high/70 dark:bg-dark-surface-container-high/70 border-b border-light-outline-variant/40 dark:border-dark-outline-variant/60">
                      <div className="flex items-center gap-1.5 min-w-0">
                        <span
                          className={`material-symbols-outlined text-[15px] shrink-0 ${
                            tab.isPrivate
                              ? 'text-brand-purple'
                              : isActive
                              ? 'text-light-primary dark:text-electric-blue'
                              : 'text-light-on-surface-variant dark:text-dark-on-surface-variant'
                          }`}
                          aria-hidden="true"
                        >
                          {tab.icon}
                        </span>
                        <span className="text-[11px] font-mono truncate text-light-on-surface-variant dark:text-dark-on-surface-variant">
                          {host}
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          closeTab(tab.id);
                        }}
                        aria-label={`${t('closeTabLabel')} ${tab.title}`}
                        className="w-6 h-6 rounded-lg flex items-center justify-center text-light-on-surface-variant dark:text-dark-on-surface-variant hover:bg-black/10 dark:hover:bg-white/10 shrink-0 cursor-pointer"
                      >
                        <span className="material-symbols-outlined text-[15px]" aria-hidden="true">close</span>
                      </button>
                    </div>

                    {/* Preview body */}
                    <div
                      className={`p-3 min-h-[88px] flex flex-col justify-between gap-2 ${
                        tab.isPrivate
                          ? 'bg-gradient-to-br from-brand-purple/10 via-transparent to-transparent'
                          : 'bg-gradient-to-br from-light-primary/5 dark:from-electric-blue/10 via-transparent to-transparent'
                      }`}
                    >
                      <div className="text-[13px] font-semibold leading-snug text-light-on-surface dark:text-dark-on-surface line-clamp-2 break-words">
                        {tab.title}
                      </div>
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[10px] font-mono text-light-on-surface-variant/80 dark:text-dark-on-surface-variant/80 truncate">
                          {tab.url || 'rustnet://newtab'}
                        </span>
                        {isActive && (
                          <span
                            className={`text-[9px] font-bold uppercase px-1.5 py-0.5 rounded shrink-0 ${
                              tab.isPrivate
                                ? 'bg-brand-purple/20 text-brand-purple'
                                : 'bg-light-primary/15 dark:bg-electric-blue/20 text-light-primary dark:text-electric-blue'
                            }`}
                          >
                            Activa
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Footer action bar (thumb friendly on Android) */}
        <div className="px-4 py-3 shrink-0 flex items-center justify-between gap-3 bg-light-surface-container-high/90 dark:bg-dark-surface-container border-t border-light-outline-variant/50 dark:border-dark-outline-variant/70">
          {groupTabs.length > 0 ? (
            <button
              type="button"
              onClick={() => {
                closeTabsByGroup(isPrivateGroup);
                showToast(
                  isPrivateGroup ? 'Pestañas privadas cerradas' : 'Pestañas cerradas'
                );
                if (!isPrivateGroup) setTabSwitcherOpen(false);
              }}
              className="h-9 px-3 rounded-xl border border-light-outline-variant/60 dark:border-dark-outline-variant text-[12px] font-semibold text-light-on-surface-variant dark:text-dark-on-surface-variant hover:bg-red-500/10 hover:text-red-600 dark:hover:text-red-400 hover:border-red-500/30 inline-flex items-center gap-1.5 cursor-pointer"
            >
              <span className="material-symbols-outlined text-[16px]" aria-hidden="true">delete_sweep</span>
              <span>Cerrar todas</span>
            </button>
          ) : (
            <span />
          )}

          <button
            type="button"
            onClick={() => setTabSwitcherOpen(false)}
            className="h-9 px-4 rounded-xl bg-light-surface-container-lowest dark:bg-dark-surface-container-high border border-light-outline-variant/60 dark:border-dark-outline-variant text-[12px] font-semibold text-light-on-surface dark:text-dark-on-surface cursor-pointer"
          >
            Listo
          </button>
        </div>
      </div>
    </div>
  );
};
