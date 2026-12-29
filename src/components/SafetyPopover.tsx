import React, { useEffect, useRef } from 'react';
import { useBrowser } from '../context/BrowserContext';

export const SafetyPopover: React.FC = () => {
  const {
    safetyOpen,
    setSafetyOpen,
    siteSafety,
    siteSafetyEnabled,
    openSettingsTab,
    isCurrentBookmarked,
    toggleCurrentBookmark,
    lang,
  } = useBrowser();

  const panelRef = useRef<HTMLDivElement | null>(null);
  const isEs = lang === 'es';

  useEffect(() => {
    if (!safetyOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setSafetyOpen(false);
    };
    const onMouseDown = (e: MouseEvent) => {
      const target = e.target as HTMLElement;
      if (target.closest('[data-safety-trigger="true"]')) return;
      if (panelRef.current && !panelRef.current.contains(target)) {
        setSafetyOpen(false);
      }
    };
    document.addEventListener('keydown', onKeyDown);
    document.addEventListener('mousedown', onMouseDown);
    return () => {
      document.removeEventListener('keydown', onKeyDown);
      document.removeEventListener('mousedown', onMouseDown);
    };
  }, [safetyOpen, setSafetyOpen]);

  if (!safetyOpen) return null;

  const badgeStyles =
    siteSafety.level === 'green'
      ? {
          ring: 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border-emerald-500/35',
          dot: 'bg-emerald-500',
          icon: 'verified_user',
        }
      : siteSafety.level === 'yellow'
      ? {
          ring: 'bg-amber-500/15 text-amber-600 dark:text-amber-400 border-amber-500/35',
          dot: 'bg-amber-500',
          icon: 'warning',
        }
      : {
          ring: 'bg-red-500/15 text-red-600 dark:text-red-400 border-red-500/35',
          dot: 'bg-red-500',
          icon: 'gpp_maybe',
        };

  const label = isEs ? siteSafety.labelEs : siteSafety.labelEn;
  const summary = isEs ? siteSafety.summaryEs : siteSafety.summaryEn;
  const reasons = isEs ? siteSafety.reasonsEs : siteSafety.reasonsEn;

  return (
    <div
      ref={panelRef}
      role="dialog"
      aria-label={isEs ? 'Semáforo de Seguridad Web' : 'Web Safety Traffic Light'}
      className="fixed top-[calc(env(safe-area-inset-top)+62px)] sm:top-[92px] left-3 sm:left-32 z-50 w-[330px] max-w-[calc(100vw-1.5rem)] max-h-[calc(100vh-80px)] overflow-y-auto bg-light-surface-container-lowest/98 dark:bg-dark-surface-container/98 backdrop-blur-xl rounded-xl border border-light-outline-variant/60 dark:border-dark-outline-variant shadow-[0_24px_56px_-12px_rgba(0,0,0,0.45)]"
    >
      {/* Traffic-Light Header */}
      <div className="px-4 py-3.5 border-b border-light-outline-variant/40 dark:border-dark-outline-variant/60 flex items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <div className={`w-10 h-10 rounded-xl border flex items-center justify-center shrink-0 ${badgeStyles.ring}`}>
            <span className="material-symbols-outlined text-[22px] icon-filled" aria-hidden="true">
              {badgeStyles.icon}
            </span>
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <span className={`w-2.5 h-2.5 rounded-full ${badgeStyles.dot}`} aria-hidden="true" />
              <h2 className="text-[14px] font-bold text-light-on-surface dark:text-dark-on-surface leading-tight">
                {label} · {siteSafety.score}/100
              </h2>
            </div>
            <p className="text-[11.5px] font-mono text-light-on-surface-variant dark:text-dark-on-surface-variant truncate mt-0.5">
              {siteSafety.domain}
            </p>
          </div>
        </div>

        {/* Visual mini traffic-light */}
        <div
          className="flex flex-col gap-1 p-1.5 rounded-full bg-light-surface-container-high dark:bg-dark-surface-container-lowest border border-light-outline-variant/50 dark:border-dark-outline-variant/70 shrink-0"
          aria-hidden="true"
        >
          <span className={`w-2 h-2 rounded-full ${siteSafety.level === 'red' ? 'bg-red-500 shadow-[0_0_6px_rgba(239,68,68,0.85)]' : 'bg-red-500/20'}`} />
          <span className={`w-2 h-2 rounded-full ${siteSafety.level === 'yellow' ? 'bg-amber-400 shadow-[0_0_6px_rgba(251,191,36,0.85)]' : 'bg-amber-500/20'}`} />
          <span className={`w-2 h-2 rounded-full ${siteSafety.level === 'green' ? 'bg-emerald-500 shadow-[0_0_6px_rgba(16,185,129,0.85)]' : 'bg-emerald-500/20'}`} />
        </div>
      </div>

      {/* Verdict Summary + Reasons */}
      <div className="px-4 py-3 space-y-2.5 border-b border-light-outline-variant/40 dark:border-dark-outline-variant/60">
        <p className="text-[12.5px] leading-relaxed text-light-on-surface dark:text-dark-on-surface">
          {summary}
        </p>

        <ul className="space-y-1.5 pt-0.5">
          {reasons.map((r) => (
            <li key={r} className="flex items-start gap-2 text-[12px] text-light-on-surface-variant dark:text-dark-on-surface-variant">
              <span className={`w-1.5 h-1.5 rounded-full mt-1.5 shrink-0 ${badgeStyles.dot}`} aria-hidden="true" />
              <span>{r}</span>
            </li>
          ))}
        </ul>
      </div>

      {/* Quick Favorite + Extension Status */}
      <div className="px-4 py-2.5 flex items-center justify-between gap-2 bg-light-surface-container-low/70 dark:bg-dark-surface-container-low/70">
        <button
          type="button"
          onClick={() => toggleCurrentBookmark()}
          className="inline-flex items-center gap-1.5 text-[12px] font-semibold text-light-on-surface dark:text-dark-on-surface hover:text-amber-500 transition-colors cursor-pointer"
        >
          <span
            className={`material-symbols-outlined text-[16px] ${isCurrentBookmarked ? 'text-amber-500 icon-filled' : ''}`}
            aria-hidden="true"
          >
            star
          </span>
          {isCurrentBookmarked
            ? (isEs ? 'En Favoritos' : 'In Favorites')
            : (isEs ? 'Guardar en Favoritos' : 'Save to Favorites')}
        </button>

        <button
          type="button"
          onClick={() => {
            setSafetyOpen(false);
            openSettingsTab('settings-extensions');
          }}
          className="inline-flex items-center gap-1 text-[11.5px] font-medium text-light-primary dark:text-electric-blue hover:underline cursor-pointer"
        >
          <span>{siteSafetyEnabled ? (isEs ? 'Semáforo activo' : 'Advisor ON') : (isEs ? 'Activar extensión' : 'Enable ext')}</span>
          <span className="material-symbols-outlined text-[14px]" aria-hidden="true">extension</span>
        </button>
      </div>
    </div>
  );
};
