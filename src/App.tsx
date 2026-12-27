/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { BrowserChrome } from './components/BrowserChrome';
import { OfflineIndicator } from './components/OfflineIndicator';
import { BrowserProvider, useBrowser } from './context/BrowserContext';
import { AccountImportView } from './views/AccountImportView';
import { BangsView } from './views/BangsView';
import { BookmarksView } from './views/BookmarksView';
import { DownloadsHistoryView } from './views/DownloadsHistoryView';
import { ExtensionsView } from './views/ExtensionsView';
import { ImageSearchView } from './views/ImageSearchView';
import { NewTabView } from './views/NewTabView';
import { NewsSearchView } from './views/NewsSearchView';
import { PowerToolsView } from './views/PowerToolsView';
import { PrivacySettingsView } from './views/PrivacySettingsView';
import { PrivateWindowView } from './views/PrivateWindowView';
import { ReaderModeView } from './views/ReaderModeView';
import { SearchResultsView } from './views/SearchResultsView';
import { VideoSearchView } from './views/VideoSearchView';

const BrowserViewport: React.FC = () => {
  const { activeTab, toast, reloadPulse } = useBrowser();

  const renderView = () => {
    switch (activeTab.route) {
      case 'newtab':
        return <NewTabView />;
      case 'private':
        return <PrivateWindowView />;
      case 'search':
        return <SearchResultsView />;
      case 'images':
        return <ImageSearchView />;
      case 'news':
        return <NewsSearchView />;
      case 'videos':
        return <VideoSearchView />;
      case 'reader':
        return <ReaderModeView />;
      case 'tools':
        return <PowerToolsView />;
      case 'settings-privacy':
        return <PrivacySettingsView />;
      case 'settings-account':
        return <AccountImportView />;
      case 'settings-extensions':
        return <ExtensionsView />;
      case 'settings-bookmarks':
        return <BookmarksView />;
      case 'settings-bangs':
        return <BangsView />;
      case 'settings-downloads':
        return <DownloadsHistoryView />;
      case 'web':
        return (
          <div className="min-h-[calc(100vh-84px)] flex flex-col items-center justify-center p-8 text-center">
            <div className="w-10 h-10 rounded-full border-2 border-light-primary dark:border-electric-blue border-t-transparent animate-spin mb-4" />
            <p className="text-[14px] font-medium text-light-on-surface dark:text-dark-on-surface">
              Loading {activeTab.webUrl || activeTab.url}…
            </p>
          </div>
        );
      default:
        return <NewTabView />;
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-gradient-to-b from-bg-light-start to-bg-light-end dark:from-bg-deep-start dark:to-bg-deep-end text-light-on-background dark:text-dark-on-background transition-colors duration-[200ms]">
      <BrowserChrome />
      <main key={`${activeTab.id}-${activeTab.route}-${reloadPulse}`} className="flex-1 min-w-0">
        {renderView()}
      </main>

      {/* Non-blocking Offline Indicator */}
      <OfflineIndicator />

      {/* Non-blocking Toast Banner */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-5 right-5 z-50 px-4 py-2.5 rounded-xl bg-dark-surface-container text-dark-on-surface dark:bg-light-surface-container-lowest dark:text-light-on-surface border border-white/10 dark:border-black/10 shadow-[0_14px_36px_-10px_rgba(0,0,0,0.45)] flex items-center gap-2 text-[13px] font-medium max-w-sm"
        >
          <span className="material-symbols-outlined text-[17px] text-shield-green dark:text-light-shield-green icon-filled shrink-0" aria-hidden="true">
            check_circle
          </span>
          <span className="truncate">{toast}</span>
        </div>
      )}
    </div>
  );
};

export default function App() {
  return (
    <BrowserProvider>
      <BrowserViewport />
    </BrowserProvider>
  );
}
