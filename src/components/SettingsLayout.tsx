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

export const SettingsLayout: React.FC<SettingsLayoutProps> = ({
  title,
  subtitle,
  activeRoute,
  headerRight,
  children,
}) => {
  const { navigate, t } = useBrowser();

  const navItems: { route: RouteId; label: string; icon: string }[] = [
    { route: 'settings-privacy', label: t('navPrivacy'), icon: 'verified_user' },
    { route: 'settings-account', label: t('navAccount'), icon: 'person' },
    { route: 'settings-extensions', label: t('navExtensions'), icon: 'extension' },
    { route: 'settings-bookmarks', label: t('navBookmarks'), icon: 'bookmarks' },
    { route: 'settings-bangs', label: t('navBangs'), icon: 'bolt' },
    { route: 'settings-downloads', label: t('navDownloads'), icon: 'folder_open' },
  ];

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-8 py-8">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <aside className="lg:col-span-3 lg:sticky lg:top-[108px] bg-light-surface-container-lowest/85 dark:bg-dark-surface-container/75 backdrop-blur-xl rounded-xl border border-light-outline-variant/50 dark:border-dark-outline-variant/70 p-4 space-y-5">
          <div className="px-2">
            <h2 className="text-[18px] font-bold font-display text-light-on-surface dark:text-dark-on-surface">
              {t('settingsTitle')}
            </h2>
            <p className="text-[12px] text-light-on-surface-variant dark:text-dark-on-surface-variant mt-0.5">
              {t('settingsSubtitle')}
            </p>
          </div>

          <nav className="flex lg:flex-col gap-1 overflow-x-auto no-scrollbar pb-1 lg:pb-0" aria-label={t('settingsTitle')}>
            {navItems.map((item) => {
              const isActive = item.route === activeRoute;
              return (
                <button
                  key={item.route}
                  type="button"
                  onClick={() => navigate(item.route)}
                  className={`lg:w-full shrink-0 whitespace-nowrap px-3 py-2 lg:py-2.5 rounded-lg flex items-center gap-2 text-[13px] font-medium transition-colors text-left cursor-pointer ${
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
              {t('powerTools')}
            </button>
            <button
              type="button"
              onClick={() => navigate('search')}
              className="w-full px-3 py-2 rounded-lg flex items-center gap-2.5 text-[13px] font-medium text-light-on-surface-variant dark:text-dark-on-surface-variant hover:bg-light-surface-container-high dark:hover:bg-dark-surface-container-high hover:text-light-on-surface dark:hover:text-dark-on-surface transition-colors cursor-pointer"
            >
              <span className="material-symbols-outlined text-[17px]" aria-hidden="true">search</span>
              {t('navSearchEngine')}
            </button>
            <button
              type="button"
              onClick={() => navigate('newtab')}
              className="w-full px-3 py-2 rounded-lg flex items-center gap-2.5 text-[13px] font-medium text-light-on-surface-variant dark:text-dark-on-surface-variant hover:bg-light-surface-container-high dark:hover:bg-dark-surface-container-high hover:text-light-on-surface dark:hover:text-dark-on-surface transition-colors cursor-pointer"
            >
              <span className="material-symbols-outlined text-[17px]" aria-hidden="true">home</span>
              {t('navNewTabHome')}
            </button>
          </div>
        </aside>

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
