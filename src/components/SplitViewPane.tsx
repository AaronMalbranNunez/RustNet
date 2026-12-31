import React, { useEffect, useState } from 'react';
import { useBrowser } from '../context/BrowserContext';
import { isDesktopBrowser } from '../utils/desktopBridge';

export const SplitViewPane: React.FC = () => {
  const { splitView, setSplitViewUrl, setSplitViewRatio, toggleSplitView } = useBrowser();
  const [urlDraft, setUrlDraft] = useState(splitView.url);
  const desktop = isDesktopBrowser();

  useEffect(() => {
    setUrlDraft(splitView.url);
  }, [splitView.url]);

  if (!splitView.enabled) return null;

  const leftPct = Math.round(splitView.ratio * 100);

  return (
    <div
      className="fixed top-[84px] right-0 bottom-0 z-20 flex flex-col border-l-4 border-light-outline-variant/80 dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container pointer-events-auto"
      style={{ width: `calc(${100 - leftPct}% - 2px)` }}
    >
      <div className="h-[36px] shrink-0 px-2 flex items-center gap-1.5 border-b border-light-outline-variant/60 dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface-container-low">
        <span className="material-symbols-outlined text-[15px] text-light-primary dark:text-electric-blue shrink-0" aria-hidden="true">splitscreen</span>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            setSplitViewUrl(urlDraft);
          }}
          className="flex-1 min-w-0 flex items-center gap-1"
        >
          <input
            type="text"
            value={urlDraft}
            onChange={(e) => setUrlDraft(e.target.value)}
            placeholder="https://..."
            aria-label="URL del panel dividido"
            className="w-full h-6 px-2 rounded bg-white/80 dark:bg-black/30 border border-light-outline-variant/50 dark:border-dark-outline-variant text-[11px] font-mono focus:outline-none focus:border-light-primary dark:focus:border-electric-blue"
          />
          <button
            type="submit"
            className="h-6 px-2 rounded bg-light-primary dark:bg-electric-blue text-white dark:text-dark-on-primary text-[11px] font-semibold cursor-pointer shrink-0"
          >
            Ir
          </button>
        </form>
        <div className="hidden sm:flex items-center gap-0.5">
          <button
            type="button"
            onClick={() => setSplitViewRatio(splitView.ratio - 0.1)}
            title="Agrandar panel derecho"
            className="w-6 h-6 rounded hover:bg-black/10 dark:hover:bg-white/10 flex items-center justify-center cursor-pointer"
          >
            <span className="material-symbols-outlined text-[14px]" aria-hidden="true">chevron_left</span>
          </button>
          <button
            type="button"
            onClick={() => setSplitViewRatio(splitView.ratio + 0.1)}
            title="Agrandar panel izquierdo"
            className="w-6 h-6 rounded hover:bg-black/10 dark:hover:bg-white/10 flex items-center justify-center cursor-pointer"
          >
            <span className="material-symbols-outlined text-[14px]" aria-hidden="true">chevron_right</span>
          </button>
        </div>
        <button
          type="button"
          onClick={() => toggleSplitView()}
          title="Cerrar vista dividida"
          aria-label="Cerrar vista dividida"
          className="w-6 h-6 rounded hover:bg-red-500/20 text-red-500 flex items-center justify-center cursor-pointer shrink-0"
        >
          <span className="material-symbols-outlined text-[15px]" aria-hidden="true">close</span>
        </button>
      </div>
      {!desktop && (
        <iframe
          src={splitView.url}
          title="Split View"
          sandbox="allow-scripts allow-same-origin allow-forms"
          className="flex-1 w-full bg-white border-0"
        />
      )}
    </div>
  );
};
