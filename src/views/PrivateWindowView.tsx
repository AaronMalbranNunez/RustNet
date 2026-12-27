import React, { useState } from 'react';
import { useBrowser } from '../context/BrowserContext';

const GUARANTEES = [
  {
    icon: 'history_toggle_off',
    title: 'Zero Local History',
    description: 'URLs, searches, and media playback inside this tab are never written to your local history database.',
  },
  {
    icon: 'cookie_off',
    title: 'Auto-Purge Cookies',
    description: 'Session cookies, localStorage, and cached assets vanish immediately when you close this private tab.',
  },
  {
    icon: 'dns',
    title: 'Ephemeral DNS',
    description: 'Queries route over encrypted DNS-over-HTTPS with randomized padding and zero ISP retention.',
  },
];

export const PrivateWindowView: React.FC = () => {
  const { navigate } = useBrowser();
  const [query, setQuery] = useState('');

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = query.trim() || 'rust privacy architecture';
    navigate('search', { query: cleaned, isPrivate: true });
  };

  return (
    <div className="min-h-[calc(100vh-84px)] flex flex-col items-center justify-center px-4 sm:px-8 py-12 relative">
      {/* Purple private aura */}
      <div
        className="pointer-events-none absolute top-14 left-1/2 -translate-x-1/2 w-[540px] h-[280px] rounded-full bg-gradient-to-r from-brand-purple/20 via-brand-pink/15 to-brand-purple/20 blur-3xl"
        aria-hidden="true"
      />

      <div className="relative w-full max-w-3xl flex flex-col items-center">
        <div className="w-16 h-16 rounded-2xl bg-brand-purple/15 border border-brand-purple/40 flex items-center justify-center text-brand-purple mb-5 shadow-lg">
          <span className="material-symbols-outlined text-[34px] icon-filled" aria-hidden="true">
            visibility_off
          </span>
        </div>

        <h1 className="text-[40px] sm:text-[48px] font-bold font-display tracking-tight bg-gradient-to-r from-brand-purple via-brand-pink to-brand-purple bg-clip-text text-transparent text-center">
          RustNet Private
        </h1>
        <p className="mt-2.5 text-[15px] text-light-on-surface-variant dark:text-dark-on-surface-variant text-center max-w-xl">
          You are browsing in an isolated ephemeral session. Trackers, cross-site cookies, and local history entries are blocked for this tab.
        </p>

        {/* Private Search Form */}
        <form onSubmit={handleSearch} className="w-full max-w-2xl mt-8">
          <div className="h-14 px-5 rounded-full bg-light-surface-container-lowest/90 dark:bg-dark-surface-container/90 backdrop-blur-xl border border-brand-purple/45 focus-within:border-brand-purple shadow-[0_14px_40px_-12px_rgba(168,85,247,0.3)] flex items-center gap-3">
            <span className="material-symbols-outlined text-[20px] text-brand-purple shrink-0" aria-hidden="true">
              shield_lock
            </span>
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              aria-label="Private search"
              placeholder="Search privately without leaving a trace..."
              className="flex-1 bg-transparent text-[15px] text-light-on-surface dark:text-dark-on-surface placeholder:text-light-on-surface-variant/70 dark:placeholder:text-dark-on-surface-variant/70 focus:outline-none min-w-0"
            />
            <button
              type="submit"
              className="h-9 px-5 rounded-full bg-brand-purple text-white text-[13px] font-semibold hover:brightness-110 transition-all whitespace-nowrap shrink-0 cursor-pointer"
            >
              Search Privately
            </button>
          </div>
        </form>

        {/* 3 Guarantee Cards */}
        <div className="mt-10 w-full grid grid-cols-1 md:grid-cols-3 gap-4">
          {GUARANTEES.map((g) => (
            <div
              key={g.title}
              className="p-5 rounded-xl bg-light-surface-container-lowest/80 dark:bg-dark-surface-container/75 backdrop-blur-md border border-brand-purple/25 space-y-2.5"
            >
              <div className="w-10 h-10 rounded-lg bg-brand-purple/15 text-brand-purple flex items-center justify-center">
                <span className="material-symbols-outlined text-[22px]" aria-hidden="true">
                  {g.icon}
                </span>
              </div>
              <h2 className="text-[15px] font-semibold text-light-on-surface dark:text-dark-on-surface">
                {g.title}
              </h2>
              <p className="text-[13px] leading-relaxed text-light-on-surface-variant dark:text-dark-on-surface-variant">
                {g.description}
              </p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
