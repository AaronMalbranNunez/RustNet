import React from 'react';
import { useBrowser } from '../context/BrowserContext';
import { QUICK_SHORTCUTS } from '../data/seedData';

export const NewTabView: React.FC = () => {
  const { navigate, openWebUrl, isDesktop, submitOmnibox, bookmarks, lang, t } = useBrowser();
  const [query, setQuery] = React.useState('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = query.trim();
    if (!cleaned) return;
    submitOmnibox(cleaned);
  };

  return (
    <div className="min-h-[calc(100vh-84px)] flex flex-col items-center justify-center px-4 sm:px-8 py-12">
      <div className="w-full max-w-2xl flex flex-col items-center">
        {/* Clean Brand Mark */}
        <div className="flex items-center justify-center gap-3 mb-7">
          <img
            src="/pwa-192x192.png"
            alt="RustNet"
            referrerPolicy="no-referrer"
            className="w-10 h-10 rounded-xl shrink-0 object-cover"
          />
          <h1 className="text-[30px] leading-none font-semibold tracking-tight font-display text-light-on-surface dark:text-dark-on-surface">
            RustNet
          </h1>
        </div>

        {/* Clean Empty Google Search Bar */}
        <form onSubmit={handleSubmit} className="w-full">
          <div className="h-12 pl-4 pr-1.5 rounded-full bg-light-surface-container-lowest dark:bg-dark-surface-container border border-light-outline-variant/65 dark:border-dark-outline-variant focus-within:border-light-primary dark:focus-within:border-electric-blue flex items-center gap-3 transition-colors">
            <span
              className="material-symbols-outlined text-[20px] text-light-on-surface-variant dark:text-dark-on-surface-variant shrink-0"
              aria-hidden="true"
            >
              search
            </span>
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              aria-label={t('searchPlaceholder')}
              placeholder={lang === 'es' ? 'Buscar en Google o escribir una dirección' : 'Search Google or enter an address'}
              className="flex-1 bg-transparent text-[14.5px] text-light-on-surface dark:text-dark-on-surface placeholder:text-light-on-surface-variant/65 dark:placeholder:text-dark-on-surface-variant/65 focus:outline-none min-w-0"
            />
            {query && (
              <button
                type="button"
                onClick={() => setQuery('')}
                aria-label="Clear query"
                className="w-7 h-7 rounded-full flex items-center justify-center text-light-on-surface-variant dark:text-dark-on-surface-variant hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer"
              >
                <span className="material-symbols-outlined text-[17px]" aria-hidden="true">close</span>
              </button>
            )}
            <button
              type="submit"
              className="h-9 px-4 rounded-full bg-light-primary dark:bg-electric-blue text-white dark:text-dark-on-primary text-[13px] font-medium hover:brightness-110 transition-all whitespace-nowrap shrink-0 cursor-pointer"
            >
              {t('searchBtn')}
            </button>
          </div>
        </form>

        {/* Quick Shortcuts (clean, minimal) */}
        <div className="mt-9 w-full grid grid-cols-2 sm:grid-cols-4 gap-3">
          {QUICK_SHORTCUTS.map((sc) => (
            <button
              key={sc.id}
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
              className="p-3.5 rounded-xl bg-light-surface-container-lowest/80 dark:bg-dark-surface-container/70 border border-light-outline-variant/45 dark:border-dark-outline-variant/60 hover:border-light-primary/50 dark:hover:border-electric-blue/50 flex flex-col items-center text-center gap-2 transition-colors cursor-pointer"
            >
              <div className="w-10 h-10 rounded-lg bg-light-surface-container-low dark:bg-dark-surface-container-high flex items-center justify-center">
                <span
                  className={`material-symbols-outlined text-[21px] ${sc.iconColor} ${sc.filled ? 'icon-filled' : ''}`}
                  aria-hidden="true"
                >
                  {sc.icon}
                </span>
              </div>
              <span className="text-[12.5px] font-medium text-light-on-surface dark:text-dark-on-surface truncate w-full">
                {sc.label}
              </span>
            </button>
          ))}
        </div>

        {/* User Favorites */}
        {bookmarks.length > 0 && (
          <div className="mt-6 w-full flex flex-wrap justify-center gap-2">
            {bookmarks.slice(0, 6).map((bm) => (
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
                className="h-8 max-w-[180px] px-3 rounded-lg bg-light-surface-container-lowest/75 dark:bg-dark-surface-container/65 border border-light-outline-variant/45 dark:border-dark-outline-variant/60 hover:border-light-primary/50 dark:hover:border-electric-blue/50 inline-flex items-center gap-1.5 text-[12px] text-light-on-surface dark:text-dark-on-surface transition-colors cursor-pointer"
              >
                <span className="material-symbols-outlined text-[14px] text-amber-500 icon-filled shrink-0" aria-hidden="true">
                  {bm.icon === 'star' ? 'star' : bm.icon}
                </span>
                <span className="truncate">{bm.title}</span>
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
