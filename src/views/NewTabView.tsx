import React, { useMemo, useRef, useState } from 'react';
import { useBrowser } from '../context/BrowserContext';
import { QUICK_SHORTCUTS, SEARCH_SUGGESTIONS } from '../data/seedData';
import { evaluateSiteSafety } from '../utils/siteSafety';

const BANG_CHIPS = ['!yt', '!gh', '!w', '!r', '!crates'];

export const NewTabView: React.FC = () => {
  const { navigate, openWebUrl, isDesktop, submitOmnibox, addNewTab, bookmarks, siteSafetyEnabled, lang, privacy, t } = useBrowser();
  const [query, setQuery] = useState('rust async');
  const [dropdownOpen, setDropdownOpen] = useState(true);
  const formRef = useRef<HTMLFormElement | null>(null);

  const filteredSuggestions = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return SEARCH_SUGGESTIONS;
    const matches = SEARCH_SUGGESTIONS.filter((s) => s.text.toLowerCase().includes(q));
    return matches.length > 0 ? matches : SEARCH_SUGGESTIONS;
  }, [query]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = query.trim();
    if (!cleaned) return;
    setDropdownOpen(false);
    submitOmnibox(cleaned);
  };

  return (
    <div className="min-h-[calc(100vh-84px)] flex flex-col items-center justify-center px-4 sm:px-8 py-12 relative overflow-x-hidden">
      {/* Subtle ambient glow behind hero */}
      <div
        className="pointer-events-none absolute top-16 left-1/2 -translate-x-1/2 w-[560px] max-w-full h-[260px] rounded-full bg-gradient-to-r from-electric-blue/15 via-brand-purple/15 to-brand-pink/15 blur-3xl"
        aria-hidden="true"
      />

      <div className="relative w-full max-w-2xl flex flex-col items-center">
        {/* Telemetry pill */}
        <div className="mb-5 inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-light-shield-green-bg/90 dark:bg-shield-green-bg/90 border border-light-shield-green-border dark:border-shield-green-border text-[12px] font-medium text-light-shield-green dark:text-shield-green tabular-nums">
          <span className="material-symbols-outlined text-[15px] icon-filled" aria-hidden="true">
            verified_user
          </span>
          <span>{t('telemetryPill')} · {privacy.totalBlockedAllTime.toLocaleString()} {t('blockedLabel')}</span>
        </div>

        {/* Display Brand Logo */}
        <div className="flex items-center justify-center gap-4">
          <img
            src="/pwa-192x192.png"
            alt="RustNet"
            referrerPolicy="no-referrer"
            className="w-12 h-12 sm:w-16 sm:h-16 rounded-2xl shadow-[0_10px_30px_-8px_var(--color-electric-blue)] shrink-0 object-cover"
          />
          <h1 className="text-[48px] sm:text-[56px] leading-none font-bold tracking-[-1.5px] font-display bg-gradient-to-r from-light-primary via-brand-purple to-brand-pink dark:from-electric-blue dark:via-brand-purple dark:to-brand-pink bg-clip-text text-transparent text-center pt-1">
            RustNet
          </h1>
        </div>
        <p className="mt-2 text-[14px] text-light-on-surface-variant dark:text-dark-on-surface-variant text-center">
          {t('newtabSubtitle')}
        </p>

        {/* Large Pill Search Bar + Autocomplete Dropdown */}
        <form
          ref={formRef}
          onSubmit={handleSubmit}
          className="w-full mt-8 relative"
          onBlur={(e) => {
            if (!formRef.current?.contains(e.relatedTarget as Node)) {
              setDropdownOpen(false);
            }
          }}
        >
          <div className="h-14 px-5 rounded-full bg-light-surface-container-lowest/95 dark:bg-dark-surface-container/95 backdrop-blur-xl border border-light-outline-variant/70 dark:border-dark-outline-variant focus-within:border-light-primary dark:focus-within:border-electric-blue shadow-[0_12px_36px_-10px_rgba(15,23,42,0.18)] dark:shadow-[0_16px_42px_-12px_rgba(0,0,0,0.55)] flex items-center gap-3 transition-colors">
            <span className="material-symbols-outlined text-[21px] text-light-primary dark:text-electric-blue shrink-0" aria-hidden="true">
              search
            </span>
            <input
              type="text"
              value={query}
              onFocus={() => setDropdownOpen(true)}
              onChange={(e) => {
                setQuery(e.target.value);
                setDropdownOpen(true);
              }}
              aria-label={t('searchPlaceholder')}
              placeholder={t('searchPlaceholder')}
              className="flex-1 bg-transparent text-[15px] text-light-on-surface dark:text-dark-on-surface placeholder:text-light-on-surface-variant/70 dark:placeholder:text-dark-on-surface-variant/70 focus:outline-none min-w-0"
            />
            {query && (
              <button
                type="button"
                onClick={() => setQuery('')}
                aria-label="Clear query"
                className="text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-on-surface dark:hover:text-dark-on-surface cursor-pointer"
              >
                <span className="material-symbols-outlined text-[18px]" aria-hidden="true">close</span>
              </button>
            )}
            <button
              type="submit"
              className="h-9 px-5 rounded-full bg-light-primary dark:bg-electric-blue text-white dark:text-dark-on-primary text-[13px] font-semibold hover:brightness-110 transition-all whitespace-nowrap shrink-0 cursor-pointer"
            >
              {t('searchBtn')}
            </button>
          </div>

          {dropdownOpen && (
            <div
              role="listbox"
              aria-label="Search suggestions"
              className="mt-2 w-full rounded-2xl bg-light-surface-container-lowest/95 dark:bg-dark-surface-container/95 backdrop-blur-xl border border-light-outline-variant/60 dark:border-dark-outline-variant/80 shadow-[0_18px_40px_-14px_rgba(0,0,0,0.28)] overflow-hidden divide-y divide-light-outline-variant/25 dark:divide-dark-outline-variant/40"
            >
              {filteredSuggestions.map((s) => (
                <button
                  key={s.text}
                  type="button"
                  role="option"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => {
                    setQuery(s.text);
                    setDropdownOpen(false);
                    submitOmnibox(s.text);
                  }}
                  className="w-full px-5 py-3 flex items-center gap-3 text-left hover:bg-light-surface-container-high/70 dark:hover:bg-dark-surface-container-high/70 transition-colors cursor-pointer"
                >
                  <span
                    className={`material-symbols-outlined text-[17px] shrink-0 ${
                      s.type === 'bang'
                        ? 'text-brand-purple'
                        : 'text-light-on-surface-variant dark:text-dark-on-surface-variant'
                    }`}
                    aria-hidden="true"
                  >
                    {s.icon}
                  </span>
                  {s.type === 'bang' && s.prefix ? (
                    <span className="text-[14px] flex-1 truncate">
                      <span className="font-mono font-semibold text-brand-purple">{s.prefix}</span>{' '}
                      <span className="text-light-on-surface dark:text-dark-on-surface">{s.rest}</span>
                    </span>
                  ) : (
                    <span className="text-[14px] text-light-on-surface dark:text-dark-on-surface flex-1 truncate">
                      {s.text}
                    </span>
                  )}
                  <span className="text-[11px] uppercase tracking-wider text-light-on-surface-variant dark:text-dark-on-surface-variant shrink-0">
                    {s.type === 'recent' ? t('recentLabel') : s.type === 'bang' ? t('bangLabel') : t('suggestionLabel')}
                  </span>
                </button>
              ))}
            </div>
          )}
        </form>

        {/* Fast Bang Hints */}
        <div className="mt-5 flex flex-wrap items-center justify-center gap-2">
          <span className="text-[12px] text-light-on-surface-variant dark:text-dark-on-surface-variant mr-1">
            {t('fastBangs')}
          </span>
          {BANG_CHIPS.map((bang) => (
            <button
              key={bang}
              type="button"
              onClick={() => {
                setQuery(`${bang} `);
                setDropdownOpen(true);
              }}
              className="px-2.5 py-1 rounded-md font-mono text-[12px] font-medium bg-light-surface-container-lowest/80 dark:bg-dark-surface-container/80 border border-light-outline-variant/60 dark:border-dark-outline-variant text-light-primary dark:text-electric-blue hover:border-light-primary dark:hover:border-electric-blue transition-colors cursor-pointer"
            >
              {bang}
            </button>
          ))}
          <button
            type="button"
            onClick={() => navigate('settings-bangs')}
            className="px-2.5 py-1 rounded-md text-[12px] font-medium text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-primary dark:hover:text-electric-blue transition-colors cursor-pointer"
          >
            {t('manage')}
          </button>
        </div>

        {/* 4 Quick Shortcut Tiles */}
        <div className="mt-10 w-full grid grid-cols-2 sm:grid-cols-4 gap-4">
          {QUICK_SHORTCUTS.map((sc) => (
            <div
              key={sc.id}
              className="group relative rounded-xl bg-light-surface-container-lowest/85 dark:bg-dark-surface-container/75 backdrop-blur-md border border-light-outline-variant/50 dark:border-dark-outline-variant/70 hover:border-light-primary/60 dark:hover:border-electric-blue/60 hover:-translate-y-0.5 transition-all"
            >
              <a
                href={sc.externalUrl}
                target="_blank"
                rel="noopener noreferrer"
                title={`Open ${sc.label} in new tab`}
                aria-label={`Open ${sc.label} (${sc.domain})`}
                className="absolute top-2.5 right-2.5 w-6 h-6 rounded-md flex items-center justify-center text-light-on-surface-variant dark:text-dark-on-surface-variant opacity-60 hover:opacity-100 hover:bg-light-surface-container-high dark:hover:bg-dark-surface-container-high hover:text-light-primary dark:hover:text-electric-blue transition-all z-10"
              >
                <span className="material-symbols-outlined text-[14px]" aria-hidden="true">
                  open_in_new
                </span>
              </a>
              <button
                type="button"
                onClick={() => {
                  if (isDesktop) {
                    openWebUrl(sc.externalUrl);
                  } else {
                    navigate(sc.route, {
                      query: sc.query,
                      articleId: sc.articleId,
                    });
                  }
                }}
                className="w-full p-4 flex flex-col items-center text-center gap-2.5 cursor-pointer"
              >
                <div className="w-11 h-11 rounded-xl bg-light-surface-container-low dark:bg-dark-surface-container-high flex items-center justify-center">
                  <span
                    className={`material-symbols-outlined text-[24px] ${sc.iconColor} ${sc.filled ? 'icon-filled' : ''}`}
                    aria-hidden="true"
                  >
                    {sc.icon}
                  </span>
                </div>
                <div>
                  <div className="text-[13px] font-semibold text-light-on-surface dark:text-dark-on-surface">
                    {sc.label}
                  </div>
                  <div className="text-[11px] font-mono text-light-on-surface-variant dark:text-dark-on-surface-variant mt-0.5">
                    {sc.domain}
                  </div>
                </div>
              </button>
            </div>
          ))}
        </div>

        {/* User Starred Favorites Strip */}
        {bookmarks.length > 0 && (
          <div className="mt-6 w-full">
            <div className="flex items-center justify-between mb-2 px-0.5">
              <span className="inline-flex items-center gap-1.5 text-[11.5px] font-semibold uppercase tracking-wider text-light-on-surface-variant dark:text-dark-on-surface-variant">
                <span className="material-symbols-outlined text-[14px] text-amber-500 icon-filled" aria-hidden="true">star</span>
                {lang === 'es' ? 'Favoritos' : 'Favorites'}
              </span>
              <button
                type="button"
                onClick={() => navigate('settings-bookmarks')}
                className="text-[11.5px] font-medium text-light-primary dark:text-electric-blue hover:underline cursor-pointer"
              >
                {lang === 'es' ? 'Ver todos' : 'View all'} ({bookmarks.length})
              </button>
            </div>
            <div className="flex flex-wrap gap-2">
              {bookmarks.slice(0, 6).map((bm) => {
                const safety = siteSafetyEnabled ? evaluateSiteSafety(bm.url) : null;
                const dotClass =
                  safety?.level === 'green'
                    ? 'bg-emerald-500'
                    : safety?.level === 'yellow'
                    ? 'bg-amber-400'
                    : 'bg-red-500';
                return (
                  <button
                    key={bm.id}
                    type="button"
                    onClick={() => {
                      if (bm.url.startsWith('http://') || bm.url.startsWith('https://')) {
                        if (isDesktop) openWebUrl(bm.url);
                        else window.open(bm.url, '_blank', 'noopener,noreferrer');
                      } else {
                        submitOmnibox(bm.url);
                      }
                    }}
                    title={bm.url}
                    className="h-8 max-w-[200px] px-3 rounded-full bg-light-surface-container-lowest/85 dark:bg-dark-surface-container/80 border border-light-outline-variant/50 dark:border-dark-outline-variant/70 hover:border-amber-500/60 inline-flex items-center gap-1.5 text-[12px] font-medium text-light-on-surface dark:text-dark-on-surface transition-colors cursor-pointer"
                  >
                    <span className="material-symbols-outlined text-[14px] text-amber-500 icon-filled shrink-0" aria-hidden="true">
                      {bm.icon === 'star' ? 'star' : bm.icon}
                    </span>
                    <span className="truncate">{bm.title}</span>
                    {safety && <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${dotClass}`} aria-hidden="true" />}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Subtle Utility Actions */}
        <div className="mt-8 flex flex-wrap items-center justify-center gap-4 text-[12px]">
          <button
            type="button"
            onClick={() => addNewTab({ isPrivate: true, route: 'private' })}
            className="inline-flex items-center gap-1.5 text-brand-purple hover:underline font-medium cursor-pointer"
          >
            <span className="material-symbols-outlined text-[15px]" aria-hidden="true">visibility_off</span>
            {t('openPrivateWindow')}
          </button>
          <span className="text-light-outline-variant dark:text-dark-outline-variant">·</span>
          <button
            type="button"
            onClick={() => navigate('tools')}
            className="inline-flex items-center gap-1.5 text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-primary dark:hover:text-electric-blue font-medium cursor-pointer"
          >
            <span className="material-symbols-outlined text-[15px]" aria-hidden="true">handyman</span>
            {t('powerTools')}
          </button>
          <span className="text-light-outline-variant dark:text-dark-outline-variant">·</span>
          <button
            type="button"
            onClick={() => navigate('settings-bookmarks')}
            className="inline-flex items-center gap-1.5 text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-primary dark:hover:text-electric-blue font-medium cursor-pointer"
          >
            <span className="material-symbols-outlined text-[15px]" aria-hidden="true">bookmarks</span>
            {t('bookmarksReadingLink')}
          </button>
        </div>
      </div>
    </div>
  );
};
