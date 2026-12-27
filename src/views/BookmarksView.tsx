import React, { useMemo, useState } from 'react';
import { SettingsLayout } from '../components/SettingsLayout';
import { useBrowser } from '../context/BrowserContext';
import { getSafeExternalHref } from '../utils/webSearch';

export const BookmarksView: React.FC = () => {
  const { bookmarks, addBookmark, deleteBookmark, readingList, removeReadingItem, navigate } = useBrowser();
  const [activeSubTab, setActiveSubTab] = useState<'bookmarks' | 'reading'>('bookmarks');
  const [filter, setFilter] = useState('');
  const [addOpen, setAddOpen] = useState(false);

  const [newTitle, setNewTitle] = useState('');
  const [newUrl, setNewUrl] = useState('');
  const [newFolder, setNewFolder] = useState('Rust Docs');

  const filteredBookmarks = useMemo(() => {
    const q = filter.trim().toLowerCase();
    if (!q) return bookmarks;
    return bookmarks.filter(
      (b) =>
        b.title.toLowerCase().includes(q) ||
        b.url.toLowerCase().includes(q) ||
        b.folder.toLowerCase().includes(q)
    );
  }, [bookmarks, filter]);

  const filteredReading = useMemo(() => {
    const q = filter.trim().toLowerCase();
    if (!q) return readingList;
    return readingList.filter(
      (r) => r.title.toLowerCase().includes(q) || r.source.toLowerCase().includes(q)
    );
  }, [readingList, filter]);

  const handleAddSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim() || !newUrl.trim()) return;
    addBookmark({
      title: newTitle.trim(),
      url: newUrl.trim().startsWith('http') ? newUrl.trim() : `https://${newUrl.trim()}`,
      folder: newFolder.trim() || 'General',
      icon: 'bookmark',
    });
    setNewTitle('');
    setNewUrl('');
    setAddOpen(false);
  };

  return (
    <SettingsLayout
      activeRoute="settings-bookmarks"
      title="Bookmarks & Reading List"
      subtitle="Locally encrypted saved sites and offline articles for Reader Mode."
      headerRight={
        <button
          type="button"
          onClick={() => setAddOpen(true)}
          className="h-9 px-4 rounded-lg bg-light-primary dark:bg-electric-blue text-white dark:text-dark-on-primary text-[13px] font-semibold inline-flex items-center gap-1.5 hover:brightness-110 transition-all cursor-pointer"
        >
          <span className="material-symbols-outlined text-[16px]" aria-hidden="true">add</span>
          Add Bookmark
        </button>
      }
    >
      {/* Tabs + Filter */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="inline-flex p-1 rounded-xl bg-light-surface-container-high dark:bg-dark-surface-container-low border border-light-outline-variant/50 dark:border-dark-outline-variant/70 self-start">
          <button
            type="button"
            onClick={() => setActiveSubTab('bookmarks')}
            className={`px-4 py-1.5 rounded-lg text-[13px] font-semibold transition-colors cursor-pointer tabular-nums ${
              activeSubTab === 'bookmarks'
                ? 'bg-light-surface-container-lowest dark:bg-dark-surface-container text-light-on-surface dark:text-dark-on-surface shadow-sm'
                : 'text-light-on-surface-variant dark:text-dark-on-surface-variant'
            }`}
          >
            Bookmarks ({bookmarks.length})
          </button>
          <button
            type="button"
            onClick={() => setActiveSubTab('reading')}
            className={`px-4 py-1.5 rounded-lg text-[13px] font-semibold transition-colors cursor-pointer tabular-nums ${
              activeSubTab === 'reading'
                ? 'bg-light-surface-container-lowest dark:bg-dark-surface-container text-light-on-surface dark:text-dark-on-surface shadow-sm'
                : 'text-light-on-surface-variant dark:text-dark-on-surface-variant'
            }`}
          >
            Reading List ({readingList.length})
          </button>
        </div>

        <input
          type="text"
          value={filter}
          onChange={(e) => setFilter(e.target.value)}
          placeholder="Filter saved items..."
          aria-label="Filter bookmarks or reading list"
          className="h-9 px-3.5 rounded-lg bg-light-surface-container-lowest dark:bg-dark-surface-container border border-light-outline-variant/60 dark:border-dark-outline-variant text-[13px] text-light-on-surface dark:text-dark-on-surface sm:w-64 focus:outline-none focus:border-light-primary dark:focus:border-electric-blue"
        />
      </div>

      {/* Content */}
      {activeSubTab === 'bookmarks' ? (
        <div className="rounded-2xl bg-light-surface-container-lowest/90 dark:bg-dark-surface-container/80 border border-light-outline-variant/50 dark:border-dark-outline-variant/70 divide-y divide-light-outline-variant/30 dark:divide-dark-outline-variant/50 overflow-hidden">
          {filteredBookmarks.length === 0 ? (
            <div className="p-8 text-center text-[14px] text-light-on-surface-variant dark:text-dark-on-surface-variant">
              No bookmarks match your filter.
            </div>
          ) : (
            filteredBookmarks.map((bm) => (
              <div
                key={bm.id}
                className="px-5 py-4 flex items-center justify-between gap-4 hover:bg-light-surface-container-low/60 dark:hover:bg-dark-surface-container-high/40 transition-colors"
              >
                <button
                  type="button"
                  onClick={() => navigate('search', { query: bm.title })}
                  className="flex items-center gap-3.5 flex-1 min-w-0 text-left cursor-pointer"
                >
                  <div className="w-9 h-9 rounded-lg bg-light-primary/12 dark:bg-electric-blue/15 text-light-primary dark:text-electric-blue flex items-center justify-center shrink-0">
                    <span className="material-symbols-outlined text-[19px]" aria-hidden="true">
                      {bm.icon}
                    </span>
                  </div>
                  <div className="min-w-0">
                    <div className="text-[14px] font-semibold text-light-on-surface dark:text-dark-on-surface truncate">
                      {bm.title}
                    </div>
                    <div className="text-[12px] font-mono text-light-on-surface-variant dark:text-dark-on-surface-variant truncate">
                      {bm.url}
                    </div>
                  </div>
                </button>
                <div className="flex items-center gap-2 shrink-0">
                  <span className="hidden sm:inline px-2.5 py-0.5 rounded-full bg-light-surface-container-high dark:bg-dark-surface-container-highest text-[11px] font-medium text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    {bm.folder}
                  </span>
                  {getSafeExternalHref(bm.url) && (
                    <a
                      href={getSafeExternalHref(bm.url)!}
                      target="_blank"
                      rel="noopener noreferrer"
                      title={`Open ${bm.title} in new tab`}
                      aria-label={`Open ${bm.title}`}
                      className="w-8 h-8 rounded-lg flex items-center justify-center text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-primary dark:hover:text-electric-blue hover:bg-light-primary/10 transition-colors"
                    >
                      <span className="material-symbols-outlined text-[17px]" aria-hidden="true">open_in_new</span>
                    </a>
                  )}
                  <button
                    type="button"
                    onClick={() => deleteBookmark(bm.id)}
                    aria-label={`Delete bookmark ${bm.title}`}
                    className="w-8 h-8 rounded-lg flex items-center justify-center text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-red-500 hover:bg-red-500/10 transition-colors cursor-pointer"
                  >
                    <span className="material-symbols-outlined text-[18px]" aria-hidden="true">delete</span>
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      ) : (
        <div className="rounded-2xl bg-light-surface-container-lowest/90 dark:bg-dark-surface-container/80 border border-light-outline-variant/50 dark:border-dark-outline-variant/70 divide-y divide-light-outline-variant/30 dark:divide-dark-outline-variant/50 overflow-hidden">
          {filteredReading.length === 0 ? (
            <div className="p-8 text-center text-[14px] text-light-on-surface-variant dark:text-dark-on-surface-variant">
              Your reading list is empty. Save any article from Reader Mode.
            </div>
          ) : (
            filteredReading.map((item) => (
              <div
                key={item.id}
                className="px-5 py-4 flex items-center justify-between gap-4 hover:bg-light-surface-container-low/60 dark:hover:bg-dark-surface-container-high/40 transition-colors"
              >
                <button
                  type="button"
                  onClick={() => navigate('reader', { articleId: item.articleId })}
                  className="flex items-center gap-3.5 flex-1 min-w-0 text-left cursor-pointer"
                >
                  <div className="w-9 h-9 rounded-lg bg-brand-purple/15 text-brand-purple flex items-center justify-center shrink-0">
                    <span className="material-symbols-outlined text-[19px]" aria-hidden="true">auto_stories</span>
                  </div>
                  <div className="min-w-0">
                    <div className="text-[14px] font-semibold text-light-on-surface dark:text-dark-on-surface truncate">
                      {item.title}
                    </div>
                    <div className="text-[12px] text-light-on-surface-variant dark:text-dark-on-surface-variant">
                      {item.source} · {item.readTime}
                    </div>
                  </div>
                </button>
                <button
                  type="button"
                  onClick={() => removeReadingItem(item.id)}
                  aria-label={`Remove ${item.title} from reading list`}
                  className="w-8 h-8 rounded-lg flex items-center justify-center text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-red-500 hover:bg-red-500/10 transition-colors cursor-pointer shrink-0"
                >
                  <span className="material-symbols-outlined text-[18px]" aria-hidden="true">delete</span>
                </button>
              </div>
            ))
          )}
        </div>
      )}

      {/* Add Bookmark Modal */}
      {addOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Add Bookmark"
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setAddOpen(false)}
        >
          <form
            onSubmit={handleAddSubmit}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-2xl bg-light-surface-container-lowest dark:bg-dark-surface-container border border-light-outline-variant/60 dark:border-dark-outline-variant p-6 space-y-4 shadow-2xl"
          >
            <h3 className="text-[19px] font-bold font-headline text-light-on-surface dark:text-dark-on-surface">
              Add Bookmark
            </h3>
            <div className="space-y-3">
              <div>
                <label className="block text-[12px] font-medium text-light-on-surface-variant dark:text-dark-on-surface-variant mb-1">
                  Title
                </label>
                <input
                  type="text"
                  required
                  value={newTitle}
                  onChange={(e) => setNewTitle(e.target.value)}
                  placeholder="Docs.rs — serde"
                  className="w-full h-10 px-3 rounded-lg bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant/60 dark:border-dark-outline-variant text-[13px] text-light-on-surface dark:text-dark-on-surface focus:outline-none focus:border-light-primary dark:focus:border-electric-blue"
                />
              </div>
              <div>
                <label className="block text-[12px] font-medium text-light-on-surface-variant dark:text-dark-on-surface-variant mb-1">
                  URL
                </label>
                <input
                  type="text"
                  required
                  value={newUrl}
                  onChange={(e) => setNewUrl(e.target.value)}
                  placeholder="https://docs.rs/serde"
                  className="w-full h-10 px-3 rounded-lg bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant/60 dark:border-dark-outline-variant text-[13px] font-mono text-light-on-surface dark:text-dark-on-surface focus:outline-none focus:border-light-primary dark:focus:border-electric-blue"
                />
              </div>
              <div>
                <label className="block text-[12px] font-medium text-light-on-surface-variant dark:text-dark-on-surface-variant mb-1">
                  Folder
                </label>
                <input
                  type="text"
                  value={newFolder}
                  onChange={(e) => setNewFolder(e.target.value)}
                  placeholder="Rust Docs"
                  className="w-full h-10 px-3 rounded-lg bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant/60 dark:border-dark-outline-variant text-[13px] text-light-on-surface dark:text-dark-on-surface focus:outline-none focus:border-light-primary dark:focus:border-electric-blue"
                />
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setAddOpen(false)}
                className="h-9 px-4 rounded-lg bg-light-surface-container-high dark:bg-dark-surface-container-high text-[13px] font-semibold text-light-on-surface dark:text-dark-on-surface cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="h-9 px-4 rounded-lg bg-light-primary dark:bg-electric-blue text-white dark:text-dark-on-primary text-[13px] font-semibold cursor-pointer"
              >
                Save Bookmark
              </button>
            </div>
          </form>
        </div>
      )}
    </SettingsLayout>
  );
};
