import React, { useEffect, useState } from 'react';
import { useBrowser } from '../context/BrowserContext';
import type { RouteId } from '../types/rustnet';

interface SearchHeaderProps {
  activeTabRoute: 'search' | 'images' | 'news' | 'videos';
}

const SEARCH_TABS: { route: 'search' | 'images' | 'news' | 'videos'; label: string; icon: string }[] = [
  { route: 'search', label: 'All', icon: 'search' },
  { route: 'images', label: 'Images', icon: 'image' },
  { route: 'news', label: 'News', icon: 'newspaper' },
  { route: 'videos', label: 'Videos', icon: 'play_circle' },
];

export const SearchHeader: React.FC<SearchHeaderProps> = ({ activeTabRoute }) => {
  const { activeTab, navigate, countryFilter, setCountryFilter, dateFilter, setDateFilter } = useBrowser();
  const [queryInput, setQueryInput] = useState(activeTab.query || 'rust programming language');

  useEffect(() => {
    setQueryInput(activeTab.query || 'rust programming language');
  }, [activeTab.query]);

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = queryInput.trim();
    if (!cleaned) return;
    navigate(activeTabRoute as RouteId, { query: cleaned });
  };

  return (
    <div className="sticky top-[84px] z-30 bg-light-surface-container-lowest/80 dark:bg-dark-surface/80 backdrop-blur-xl border-b border-light-outline-variant/40 dark:border-dark-outline-variant/60">
      <div className="max-w-7xl mx-auto px-4 sm:px-8 pt-4">
        {/* Top Row: Brand + Query + Filters */}
        <div className="flex flex-col md:flex-row md:items-center gap-3 md:gap-5">
          <button
            type="button"
            onClick={() => navigate('newtab')}
            className="text-[24px] font-bold tracking-tight bg-gradient-to-r from-light-primary via-brand-purple to-brand-pink dark:from-electric-blue dark:via-brand-purple dark:to-brand-pink bg-clip-text text-transparent font-display shrink-0 self-start md:self-auto cursor-pointer"
          >
            RustNet
          </button>

          <form onSubmit={handleSearch} className="flex-1 max-w-2xl">
            <div className="h-11 px-4 rounded-full bg-light-surface-container-lowest dark:bg-dark-surface-container border border-light-outline-variant/70 dark:border-dark-outline-variant focus-within:border-light-primary dark:focus-within:border-electric-blue shadow-sm flex items-center gap-2.5">
              <span className="material-symbols-outlined text-[18px] text-light-primary dark:text-electric-blue shrink-0" aria-hidden="true">
                search
              </span>
              <input
                type="text"
                value={queryInput}
                onChange={(e) => setQueryInput(e.target.value)}
                aria-label="Search RustNet"
                className="flex-1 bg-transparent text-[14px] text-light-on-surface dark:text-dark-on-surface focus:outline-none min-w-0"
              />
              {queryInput && (
                <button
                  type="button"
                  onClick={() => setQueryInput('')}
                  aria-label="Clear search"
                  className="text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-on-surface dark:hover:text-dark-on-surface cursor-pointer"
                >
                  <span className="material-symbols-outlined text-[18px]" aria-hidden="true">close</span>
                </button>
              )}
              <button
                type="submit"
                className="h-7 px-3 rounded-full bg-light-primary dark:bg-electric-blue text-white dark:text-dark-on-primary text-[12px] font-semibold whitespace-nowrap shrink-0 cursor-pointer hover:brightness-110 transition-all"
              >
                Search
              </button>
            </div>
          </form>

          <div className="flex items-center gap-2 shrink-0">
            <select
              value={countryFilter}
              onChange={(e) => setCountryFilter(e.target.value)}
              aria-label="Country filter"
              className="h-9 px-3 rounded-lg bg-light-surface-container-low dark:bg-dark-surface-container border border-light-outline-variant/60 dark:border-dark-outline-variant text-[12px] font-medium text-light-on-surface dark:text-dark-on-surface cursor-pointer"
            >
              <option value="Global">Global</option>
              <option value="Argentina">Argentina</option>
              <option value="Spain">Spain</option>
              <option value="Mexico">Mexico</option>
              <option value="USA">USA</option>
            </select>

            <select
              value={dateFilter}
              onChange={(e) => setDateFilter(e.target.value)}
              aria-label="Date filter"
              className="h-9 px-3 rounded-lg bg-light-surface-container-low dark:bg-dark-surface-container border border-light-outline-variant/60 dark:border-dark-outline-variant text-[12px] font-medium text-light-on-surface dark:text-dark-on-surface cursor-pointer"
            >
              <option value="Any time">Any time</option>
              <option value="Past day">Past day</option>
              <option value="Past week">Past week</option>
              <option value="Past month">Past month</option>
            </select>
          </div>
        </div>

        {/* Category Tabs */}
        <nav className="flex items-center gap-6 mt-3 overflow-x-auto no-scrollbar" aria-label="Search categories">
          {SEARCH_TABS.map((tab) => {
            const isActive = tab.route === activeTabRoute;
            return (
              <button
                key={tab.route}
                type="button"
                onClick={() => navigate(tab.route, { query: queryInput.trim() || activeTab.query })}
                className={`pb-2.5 inline-flex items-center gap-1.5 text-[13px] font-semibold border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  isActive
                    ? 'border-light-primary dark:border-electric-blue text-light-primary dark:text-electric-blue'
                    : 'border-transparent text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-on-surface dark:hover:text-dark-on-surface'
                }`}
              >
                <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                  {tab.icon}
                </span>
                {tab.label}
              </button>
            );
          })}
        </nav>
      </div>
    </div>
  );
};
