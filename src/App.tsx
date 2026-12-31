/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { Suspense, lazy, useState } from 'react';
import { BrowserChrome } from './components/BrowserChrome';
import { CommandPalette } from './components/CommandPalette';
import { ContextMenu } from './components/ContextMenu';
import { FirestoreErrorBoundary } from './components/FirestoreErrorBoundary';
import { MobileMenuSheet } from './components/MobileMenuSheet';
import { OfflineIndicator } from './components/OfflineIndicator';
import { SetupInstaller } from './components/SetupInstaller';
import { SplitViewPane } from './components/SplitViewPane';
import { TabSwitcherOverlay } from './components/TabSwitcherOverlay';
import { WorkspaceManagerModal } from './components/WorkspaceManagerModal';
import { BrowserProvider, useBrowser } from './context/BrowserContext';
import { NewTabView } from './views/NewTabView';
import { PrivateWindowView } from './views/PrivateWindowView';
import { ReaderModeView } from './views/ReaderModeView';
import { SearchResultsView } from './views/SearchResultsView';

const AccountImportView = lazy(() => import('./views/AccountImportView').then((m) => ({ default: m.AccountImportView })));
const AdvancedToolsView = lazy(() => import('./views/AdvancedToolsView').then((m) => ({ default: m.AdvancedToolsView })));
const BangsView = lazy(() => import('./views/BangsView').then((m) => ({ default: m.BangsView })));
const BookmarksView = lazy(() => import('./views/BookmarksView').then((m) => ({ default: m.BookmarksView })));
const DownloadsHistoryView = lazy(() => import('./views/DownloadsHistoryView').then((m) => ({ default: m.DownloadsHistoryView })));
const ExtensionsView = lazy(() => import('./views/ExtensionsView').then((m) => ({ default: m.ExtensionsView })));
const ImageSearchView = lazy(() => import('./views/ImageSearchView').then((m) => ({ default: m.ImageSearchView })));
const NewsSearchView = lazy(() => import('./views/NewsSearchView').then((m) => ({ default: m.NewsSearchView })));
const PowerToolsView = lazy(() => import('./views/PowerToolsView').then((m) => ({ default: m.PowerToolsView })));
const PrivacySettingsView = lazy(() => import('./views/PrivacySettingsView').then((m) => ({ default: m.PrivacySettingsView })));
const SiteAuditView = lazy(() => import('./views/SiteAuditView').then((m) => ({ default: m.SiteAuditView })));
const VideoSearchView = lazy(() => import('./views/VideoSearchView').then((m) => ({ default: m.VideoSearchView })));

const ViewChunkFallback: React.FC = () => (
  <div className="min-h-[calc(100vh-84px)] flex items-center justify-center p-8">
    <div className="w-7 h-7 rounded-full border-2 border-light-primary dark:border-electric-blue border-t-transparent animate-spin" />
  </div>
);

const BrowserViewport: React.FC = () => {
  const { activeTab, toast, reloadPulse, toggleReaderMode, viewportPreset, splitView, setupCompleted, t } = useBrowser();
  const [readerScale, setReaderScale] = useState(1);
  const inlineReaderOn = Boolean(activeTab.readerActive && activeTab.route !== 'web' && activeTab.route !== 'reader');
  const previewSimWidth = viewportPreset !== 'auto' && activeTab.route !== 'web' && activeTab.route !== 'audit' ? viewportPreset : undefined;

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
      case 'advanced':
        return <AdvancedToolsView />;
      case 'audit':
        return <SiteAuditView />;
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
              {t('loadingPage')} {activeTab.webUrl || activeTab.url}…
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
      {inlineReaderOn && (
        <div className="sticky top-[56px] sm:top-[84px] z-30 border-b border-light-outline-variant/50 dark:border-dark-outline-variant/70 bg-[#FAF7F2]/95 dark:bg-[#0F131D]/95 backdrop-blur-md px-4 py-2 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-[12px] font-semibold text-light-primary dark:text-electric-blue">
            <span className="material-symbols-outlined text-[16px]" aria-hidden="true">auto_stories</span>
            <span>{t('readerCleanTypo')}</span>
          </div>
          <div className="flex items-center gap-2">
            <div className="inline-flex items-center rounded-lg border border-light-outline-variant/60 dark:border-dark-outline-variant overflow-hidden bg-white dark:bg-dark-surface-container">
              <button
                type="button"
                onClick={() => setReaderScale((s) => Math.max(0.88, Number((s - 0.08).toFixed(2))))}
                className="h-7 px-2.5 text-[11px] font-semibold text-light-on-surface dark:text-dark-on-surface cursor-pointer"
              >
                A-
              </button>
              <button
                type="button"
                onClick={() => setReaderScale((s) => Math.min(1.25, Number((s + 0.08).toFixed(2))))}
                className="h-7 px-2.5 text-[11px] font-semibold text-light-on-surface dark:text-dark-on-surface border-l border-light-outline-variant/50 dark:border-dark-outline-variant cursor-pointer"
              >
                A+
              </button>
            </div>
            <button
              type="button"
              onClick={toggleReaderMode}
              className="h-7 px-3 rounded-lg bg-light-primary dark:bg-electric-blue text-white dark:text-dark-on-primary text-[11px] font-semibold cursor-pointer"
            >
              {t('exitReader')}
            </button>
          </div>
        </div>
      )}
      <main
        key={`${activeTab.id}-${activeTab.route}-${reloadPulse}`}
        className={`flex-1 min-w-0 transition-all ${
          inlineReaderOn ? 'bg-[#FAF7F2] dark:bg-[#0F131D] max-w-5xl w-full mx-auto px-2 sm:px-6' : ''
        } ${previewSimWidth ? 'mx-auto border-x border-light-outline-variant/60 dark:border-dark-outline-variant shadow-xl' : ''}`}
        style={{
          ...(inlineReaderOn ? { zoom: readerScale } : {}),
          ...(previewSimWidth ? { maxWidth: `${previewSimWidth}px`, width: '100%' } : {}),
          ...(splitView.enabled && !previewSimWidth ? { width: `calc(${Math.round(splitView.ratio * 100)}% - 2px)` } : {}),
        }}
      >
        <Suspense fallback={<ViewChunkFallback />}>{renderView()}</Suspense>
      </main>

      {/* Initial Language Setup Installer */}
      {!setupCompleted && <SetupInstaller />}

      {/* Side-by-side Split View pane, Command Palette, Tab Grid Switcher, Mobile Menu & Context Menu */}
      <SplitViewPane />
      <CommandPalette />
      <TabSwitcherOverlay />
      <WorkspaceManagerModal />
      <MobileMenuSheet />
      <ContextMenu />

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
      <FirestoreErrorBoundary>
        <BrowserViewport />
      </FirestoreErrorBoundary>
    </BrowserProvider>
  );
}
