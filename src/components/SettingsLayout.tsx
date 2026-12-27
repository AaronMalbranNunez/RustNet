import React from 'react';
import { useBrowser } from '../context/BrowserContext';
import type { RouteId } from '../types/rustnet';

interface SettingsLayoutProps {
  title: string;
  subtitle?: string;
  activeRoute: RouteId;
  headerRight?: React.ReactNode;
  children: React.ReactNode;
}

const NAV_ITEMS: { route: RouteId; label: string; icon: string }[] = [
  { route: 'settings-privacy', label: 'Privacy & Shields', icon: 'verified_user' },
  { route: 'settings-account', label: 'Account & Import', icon: 'person' },
  { route: 'settings-extensions', label: 'Extensions', icon: 'extension' },
  { route: 'settings-bookmarks', label: 'Bookmarks & Reading', icon: 'bookmarks' },
  { route: 'settings-bangs', label: 'Bangs & Shortcuts', icon: 'bolt' },
  { route: 'settings-downloads', label: 'Downloads & History', icon: 'folder_open' },
];

export const SettingsLayout: React.FC<SettingsLayoutProps> = ({
  title,
  subtitle,
  activeRoute,
  headerRight,
  children,
}) => {
  const { navigate } = useBrowser();

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-8 py-8">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Sidebar */}
        <aside className="lg:col-span-3 lg:sticky lg:top-[108px] bg-light-surface-container-lowest/85 dark:bg-dark-surface-container/75 backdrop-blur-xl rounded-xl border border-light-outline-variant/50 dark:border-dark-outline-variant/70 p-4 space-y-5">
          <div className="px-2">
            <h2 className="text-[18px] font-bold font-display text-light-on-surface dark:text-dark-on-surface">
              Settings
            </h2>
            <p className="text-[12px] text-light-on-surface-variant dark:text-dark-on-surface-variant mt-0.5">
              RustNet local browser profile
            </p>
          </div>

          <nav className="space-y-1" aria-label="Settings navigation">
            {NAV_ITEMS.map((item) => {
              const isActive = item.route === activeRoute;
              return (
                <button
                  key={item.route}
                  type="button"
                  onClick={() => navigate(item.route)}
                  className={`w-full px-3 py-2.5 rounded-lg flex items-center gap-2.5 text-[13px] font-medium transition-colors text-left cursor-pointer ${
                    isActive
                      ? 'bg-light-primary/12 dark:bg-electric-blue/15 text-light-primary dark:text-electric-blue font-semibold'
                      : 'text-light-on-surface-variant dark:text-dark-on-surface-variant hover:bg-light-surface-container-high dark:hover:bg-dark-surface-container-high hover:text-light-on-surface dark:hover:text-dark-on-surface'
                  }`}
                >
                  <span
                    className={`material-symbols-outlined text-[18px] shrink-0 ${isActive ? 'icon-filled' : ''}`}
                    aria-hidden="true"
                  >
                    {item.icon}
                  </span>
                  <span className="truncate">{item.label}</span>
                </button>
              );
            })}
          </nav>

          <div className="pt-4 border-t border-light-outline-variant/40 dark:border-dark-outline-variant/60 space-y-1">
            <button
              type="button"
              onClick={() => navigate('tools')}
              className="w-full px-3 py-2 rounded-lg flex items-center gap-2.5 text-[13px] font-medium text-light-on-surface-variant dark:text-dark-on-surface-variant hover:bg-light-surface-container-high dark:hover:bg-dark-surface-container-high hover:text-light-on-surface dark:hover:text-dark-on-surface transition-colors cursor-pointer"
            >
              <span className="material-symbols-outlined text-[17px]" aria-hidden="true">handyman</span>
              Power Tools
            </button>
            <button
              type="button"
              onClick={() => navigate('search')}
              className="w-full px-3 py-2 rounded-lg flex items-center gap-2.5 text-[13px] font-medium text-light-on-surface-variant dark:text-dark-on-surface-variant hover:bg-light-surface-container-high dark:hover:bg-dark-surface-container-high hover:text-light-on-surface dark:hover:text-dark-on-surface transition-colors cursor-pointer"
            >
              <span className="material-symbols-outlined text-[17px]" aria-hidden="true">search</span>
              Search Engine
            </button>
            <button
              type="button"
              onClick={() => navigate('newtab')}
              className="w-full px-3 py-2 rounded-lg flex items-center gap-2.5 text-[13px] font-medium text-light-on-surface-variant dark:text-dark-on-surface-variant hover:bg-light-surface-container-high dark:hover:bg-dark-surface-container-high hover:text-light-on-surface dark:hover:text-dark-on-surface transition-colors cursor-pointer"
            >
              <span className="material-symbols-outlined text-[17px]" aria-hidden="true">home</span>
              New Tab Home
            </button>
          </div>
        </aside>

        {/* Main Content */}
        <section className="lg:col-span-9 space-y-6 min-w-0">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div>
              <h1 className="text-[28px] leading-[34px] font-semibold font-headline text-light-on-surface dark:text-dark-on-surface tracking-tight">
                {title}
              </h1>
              {subtitle && (
                <p className="text-[14px] text-light-on-surface-variant dark:text-dark-on-surface-variant mt-1">
                  {subtitle}
                </p>
              )}
            </div>
            {headerRight && <div className="shrink-0">{headerRight}</div>}
          </div>

          {children}
        </section>
      </div>
    </div>
  );
};
