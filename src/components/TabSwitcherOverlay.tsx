import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useBrowser } from '../context/BrowserContext';
import type { BrowserTab } from '../types/rustnet';

function getDisplayHost(url: string, fallback: string): string {
  if (!url) return fallback;
  if (url.startsWith('rustnet://')) return url.replace('rustnet://', '');
  try {
    return new URL(url).hostname.replace(/^www\./, '');
  } catch {
    return fallback;
  }
}

interface SwipeableTabCardProps {
  tab: BrowserTab;
  isActive: boolean;
  host: string;
  onSelect: () => void;
  onClose: () => void;
  closeLabel: string;
}

const SwipeableTabCard: React.FC<SwipeableTabCardProps> = ({
  tab,
  isActive,
  host,
  onSelect,
  onClose,
  closeLabel,
}) => {
  const [offsetX, setOffsetX] = useState(0);
  const [isDragging, setIsDragging] = useState(false);
  const [dismissing, setDismissing] = useState(false);
  const gestureRef = useRef<{
    startX: number;
    startY: number;
    startTime: number;
    lockedAxis: 'x' | 'y' | null;
    suppressClick: boolean;
  }>({
    startX: 0,
    startY: 0,
    startTime: 0,
    lockedAxis: null,
    suppressClick: false,
  });

  const handleTouchStart = (e: React.TouchEvent<HTMLDivElement>) => {
    if (dismissing || e.touches.length !== 1) return;
    const t = e.touches[0];
    gestureRef.current = {
      startX: t.clientX,
      startY: t.clientY,
      startTime: Date.now(),
      lockedAxis: null,
      suppressClick: false,
    };
  };

  const handleTouchMove = (e: React.TouchEvent<HTMLDivElement>) => {
    if (dismissing || e.touches.length !== 1) return;
    const g = gestureRef.current;
    const t = e.touches[0];
    const dx = t.clientX - g.startX;
    const dy = t.clientY - g.startY;

    if (!g.lockedAxis) {
      if (Math.abs(dx) < 8 && Math.abs(dy) < 8) return;
      if (Math.abs(dy) > Math.abs(dx) * 1.1) {
        g.lockedAxis = 'y';
        return;
      }
      g.lockedAxis = 'x';
      g.suppressClick = true;
      setIsDragging(true);
    }

    if (g.lockedAxis === 'x') {
      setOffsetX(dx);
    }
  };

  const finishGesture = () => {
    const g = gestureRef.current;
    if (g.lockedAxis !== 'x') {
      g.lockedAxis = null;
      return;
    }
    setIsDragging(false);
    const elapsed = Math.max(1, Date.now() - g.startTime);
    const velocity = Math.abs(offsetX) / elapsed;
    const shouldClose = Math.abs(offsetX) >= 92 || (Math.abs(offsetX) >= 44 && velocity >= 0.42);

    if (shouldClose) {
      setDismissing(true);
      setOffsetX(offsetX >= 0 ? 360 : -360);
      window.setTimeout(() => {
        onClose();
      }, 170);
    } else {
      setOffsetX(0);
    }

    g.lockedAxis = null;
    window.setTimeout(() => {
      gestureRef.current.suppressClick = false;
    }, 80);
  };

  const progress = Math.min(1, Math.abs(offsetX) / 140);
  const swipeDirection = offsetX >= 0 ? 'right' : 'left';

  return (
    <div className="relative rounded-2xl overflow-hidden touch-pan-y">
      {/* Firefox-style red dismiss background revealed while swiping */}
      <div
        aria-hidden="true"
        className={`absolute inset-0 flex items-center px-5 rounded-2xl bg-red-500/15 dark:bg-red-500/20 text-red-600 dark:text-red-400 transition-opacity ${
          Math.abs(offsetX) > 4 ? 'opacity-100' : 'opacity-0'
        } ${swipeDirection === 'right' ? 'justify-start' : 'justify-end'}`}
      >
        <span className="inline-flex items-center gap-1.5 text-[12px] font-semibold">
          <span className="material-symbols-outlined text-[19px]">delete_sweep</span>
          <span>Cerrar</span>
        </span>
      </div>

      <div
        role="button"
        tabIndex={0}
        onTouchStart={handleTouchStart}
        onTouchMove={handleTouchMove}
        onTouchEnd={finishGesture}
        onTouchCancel={finishGesture}
        onClick={() => {
          if (gestureRef.current.suppressClick || dismissing) return;
          onSelect();
        }}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            onSelect();
          }
        }}
        style={{
          transform: offsetX !== 0 ? `translate3d(${offsetX}px, 0, 0)` : undefined,
          opacity: dismissing ? 0 : Math.max(0.25, 1 - progress * 0.6),
          transition: isDragging ? 'none' : 'transform 180ms cubic-bezier(0.2, 0.8, 0.2, 1), opacity 170ms ease-out',
        }}
        className={`group relative rounded-2xl border overflow-hidden flex flex-col cursor-pointer bg-light-surface-container-lowest dark:bg-dark-surface-container ${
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
              onClose();
            }}
            aria-label={`${closeLabel} ${tab.title}`}
            className="w-6 h-6 rounded-lg flex items-center justify-center text-light-on-surface-variant dark:text-dark-on-surface-variant hover:bg-black/10 dark:hover:bg-white/10 shrink-0 cursor-pointer"
          >
            <span className="material-symbols-outlined text-[15px]" aria-hidden="true">close</span>
          </button>
        </div>

        {/* Preview body */}
        <div
          className={`p-3 min-h-[72px] sm:min-h-[88px] flex flex-col justify-between gap-1.5 sm:gap-2 ${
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
    </div>
  );
};

export const TabSwitcherOverlay: React.FC = () => {
  const {
    tabs,
    workspaceTabs,
    workspaces,
    activeWorkspaceId,
    switchWorkspace,
    setWorkspaceManagerOpen,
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

  const normalTabs = useMemo(() => workspaceTabs.filter((tab) => !tab.isPrivate), [workspaceTabs]);
  const privateTabs = useMemo(() => workspaceTabs.filter((tab) => tab.isPrivate), [workspaceTabs]);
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

        {/* Zen-style Workspace switcher bar */}
        <div className="px-3.5 sm:px-5 py-2 shrink-0 flex items-center justify-between gap-2 bg-light-surface-container-low/90 dark:bg-dark-surface-container-low/90 border-b border-light-outline-variant/40 dark:border-dark-outline-variant/60">
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
            {workspaces.map((ws) => {
              const active = ws.id === activeWorkspaceId;
              const wsCount = tabs.filter((tab) => (tab.workspaceId || workspaces[0]?.id) === ws.id).length;
              return (
                <button
                  key={ws.id}
                  type="button"
                  onClick={() => switchWorkspace(ws.id)}
                  style={
                    active
                      ? { backgroundColor: `${ws.color}22`, borderColor: `${ws.color}88`, color: ws.color }
                      : undefined
                  }
                  className={`h-7 px-2.5 rounded-lg border text-[11.5px] font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer ${
                    active
                      ? ''
                      : 'border-light-outline-variant/50 dark:border-dark-outline-variant text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-on-surface dark:hover:text-dark-on-surface'
                  }`}
                >
                  <span
                    className="material-symbols-outlined text-[14px]"
                    style={!active ? { color: ws.color } : undefined}
                    aria-hidden="true"
                  >
                    {ws.icon || 'workspaces'}
                  </span>
                  <span>{ws.name}</span>
                  <span className="text-[10px] font-mono opacity-75">{wsCount}</span>
                </button>
              );
            })}
          </div>
          <button
            type="button"
            onClick={() => {
              setTabSwitcherOpen(false);
              setWorkspaceManagerOpen(true);
            }}
            className="h-7 px-2 rounded-lg text-[11px] font-semibold text-light-primary dark:text-electric-blue hover:bg-light-primary/10 dark:hover:bg-electric-blue/15 inline-flex items-center gap-1 shrink-0 cursor-pointer"
          >
            <span className="material-symbols-outlined text-[14px]" aria-hidden="true">tune</span>
            <span className="hidden sm:inline">Ventanas</span>
          </button>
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
            <div className="space-y-2.5">
              <p className="sm:hidden text-[11px] text-light-on-surface-variant/80 dark:text-dark-on-surface-variant/80 text-center">
                Deslizá una ventana a la izquierda o derecha para cerrarla
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-2.5 sm:gap-3">
                {filteredTabs.map((tab) => (
                  <SwipeableTabCard
                    key={tab.id}
                    tab={tab}
                    isActive={tab.id === activeTab.id}
                    host={getDisplayHost(tab.url, tab.route)}
                    closeLabel={t('closeTabLabel')}
                    onSelect={() => {
                      selectTab(tab.id);
                      setTabSwitcherOpen(false);
                    }}
                    onClose={() => {
                      closeTab(tab.id);
                      showToast('Ventana cerrada');
                    }}
                  />
                ))}
              </div>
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
