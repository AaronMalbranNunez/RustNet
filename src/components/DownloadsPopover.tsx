import React, { useEffect, useRef } from 'react';
import { useBrowser } from '../context/BrowserContext';
import { VIDEO_DOWNLOAD_QUALITIES, type VideoDownloadQuality } from '../utils/desktopBridge';

export const DownloadsPopover: React.FC = () => {
  const {
    downloadsOpen,
    setDownloadsOpen,
    downloads,
    toggleDownloadPause,
    cancelDownload,
    showDownloadInFolder,
    openDownloadFile,
    retryDownload,
    openDownloadsFolder,
    openSettingsTab,
    turboDownloadsEnabled,
    toggleTurboDownloads,
    downloadQuality,
    setDownloadQuality,
    t,
  } = useBrowser();

  const panelRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!downloadsOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setDownloadsOpen(false);
    };
    const onMouseDown = (e: MouseEvent) => {
      const target = e.target as HTMLElement;
      if (target.closest('[data-downloads-trigger="true"]')) return;
      if (panelRef.current && !panelRef.current.contains(target)) {
        setDownloadsOpen(false);
      }
    };
    document.addEventListener('keydown', onKeyDown);
    document.addEventListener('mousedown', onMouseDown);
    return () => {
      document.removeEventListener('keydown', onKeyDown);
      document.removeEventListener('mousedown', onMouseDown);
    };
  }, [downloadsOpen, setDownloadsOpen]);

  if (!downloadsOpen) return null;

  const recent = downloads.slice(0, 5);

  return (
    <div
      ref={panelRef}
      role="dialog"
      aria-label={t('downloadsTab')}
      className="fixed top-[calc(env(safe-area-inset-top)+62px)] sm:top-[92px] right-4 sm:right-20 z-50 w-[348px] max-w-[calc(100vw-2rem)] max-h-[calc(100vh-80px)] sm:max-h-[calc(100vh-110px)] overflow-y-auto bg-light-surface-container-lowest/95 dark:bg-dark-surface-container/95 backdrop-blur-xl rounded-xl border border-light-outline-variant/60 dark:border-dark-outline-variant shadow-[0_24px_56px_-12px_rgba(0,0,0,0.45)]"
    >
      <div className="px-4 py-3 border-b border-light-outline-variant/40 dark:border-dark-outline-variant/60 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <span className="material-symbols-outlined text-[18px] text-light-primary dark:text-electric-blue" aria-hidden="true">
            download
          </span>
          <span className="text-[13px] font-semibold text-light-on-surface dark:text-dark-on-surface truncate">
            {t('downloadsTab')}
          </span>
        </div>
        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={() => openDownloadsFolder()}
            title={t('openDownloadsFolder')}
            aria-label={t('openDownloadsFolder')}
            className="w-7 h-7 rounded-md flex items-center justify-center text-light-on-surface-variant dark:text-dark-on-surface-variant hover:bg-light-surface-container-high dark:hover:bg-dark-surface-container-high cursor-pointer"
          >
            <span className="material-symbols-outlined text-[16px]" aria-hidden="true">folder_open</span>
          </button>
          <button
            type="button"
            onClick={() => setDownloadsOpen(false)}
            aria-label={t('close')}
            className="w-7 h-7 rounded-md flex items-center justify-center text-light-on-surface-variant dark:text-dark-on-surface-variant hover:bg-light-surface-container-high dark:hover:bg-dark-surface-container-high cursor-pointer"
          >
            <span className="material-symbols-outlined text-[16px]" aria-hidden="true">close</span>
          </button>
        </div>
      </div>

      {/* Turbo Downloads ON/OFF quick toggle */}
      <div className="px-4 py-2.5 border-b border-light-outline-variant/35 dark:border-dark-outline-variant/55 bg-light-surface-container-low/65 dark:bg-dark-surface-container-low/55 flex items-center justify-between gap-2.5">
        <div className="flex items-center gap-2 min-w-0">
          <span
            className={`material-symbols-outlined text-[18px] shrink-0 ${
              turboDownloadsEnabled
                ? 'text-light-shield-green dark:text-shield-green'
                : 'text-light-on-surface-variant dark:text-dark-on-surface-variant'
            }`}
            aria-hidden="true"
          >
            bolt
          </span>
          <div className="min-w-0">
            <div className="text-[12px] font-semibold text-light-on-surface dark:text-dark-on-surface truncate">
              Descargas Turbo (4x)
            </div>
            <div className="text-[10.5px] text-light-on-surface-variant dark:text-dark-on-surface-variant truncate">
              {turboDownloadsEnabled ? 'Acelera archivos en 4 conexiones' : 'Modo descarga estándar'}
            </div>
          </div>
        </div>
        <button
          type="button"
          onClick={toggleTurboDownloads}
          aria-pressed={turboDownloadsEnabled}
          className={`h-7 px-2.5 rounded-lg text-[11px] font-semibold border transition-colors shrink-0 cursor-pointer inline-flex items-center gap-1.5 ${
            turboDownloadsEnabled
              ? 'bg-light-shield-green-bg dark:bg-shield-green-bg text-light-shield-green dark:text-shield-green border-light-shield-green-border/80 dark:border-shield-green-border/80 hover:brightness-105'
              : 'bg-light-surface-container-high dark:bg-dark-surface-container-high text-light-on-surface-variant dark:text-dark-on-surface-variant border-light-outline-variant/70 dark:border-dark-outline-variant hover:text-light-on-surface dark:hover:text-dark-on-surface'
          }`}
        >
          <span
            className={`w-2 h-2 rounded-full ${
              turboDownloadsEnabled ? 'bg-light-shield-green dark:bg-shield-green' : 'bg-current opacity-50'
            }`}
            aria-hidden="true"
          />
          <span>{turboDownloadsEnabled ? 'Activado' : 'Desactivado'}</span>
        </button>
      </div>

      {/* Default video download quality selector */}
      <div className="px-4 py-2 border-b border-light-outline-variant/35 dark:border-dark-outline-variant/55 bg-light-surface-container-low/40 dark:bg-dark-surface-container-low/35 flex items-center justify-between gap-2.5">
        <div className="flex items-center gap-2 min-w-0">
          <span className="material-symbols-outlined text-[16px] text-light-on-surface-variant dark:text-dark-on-surface-variant shrink-0" aria-hidden="true">
            high_quality
          </span>
          <span className="text-[11.5px] font-medium text-light-on-surface dark:text-dark-on-surface truncate">
            Calidad de video
          </span>
        </div>
        <select
          value={downloadQuality}
          onChange={(e) => setDownloadQuality(e.target.value as VideoDownloadQuality)}
          aria-label="Calidad de descarga de video"
          className="h-7 px-2 rounded-lg bg-light-surface-container-high dark:bg-dark-surface-container-high border border-light-outline-variant/70 dark:border-dark-outline-variant text-[11px] font-semibold text-light-on-surface dark:text-dark-on-surface focus:outline-none focus:border-light-primary dark:focus:border-electric-blue cursor-pointer shrink-0"
        >
          {VIDEO_DOWNLOAD_QUALITIES.map((opt) => (
            <option key={opt.value} value={opt.value}>
              {opt.shortLabel}
            </option>
          ))}
        </select>
      </div>

      <div className="divide-y divide-light-outline-variant/30 dark:divide-dark-outline-variant/50 max-h-[300px] overflow-y-auto">
        {recent.length === 0 ? (
          <div className="px-4 py-6 text-center text-[13px] text-light-on-surface-variant dark:text-dark-on-surface-variant">
            {t('noDownloads')}
          </div>
        ) : (
          recent.map((dl) => {
            const pct = dl.totalMb > 0 ? Math.min(100, Math.round((dl.downloadedMb / dl.totalMb) * 100)) : 0;
            const isActive = dl.status === 'downloading' || dl.status === 'paused';
            return (
              <div key={dl.id} className="px-4 py-3 space-y-2 hover:bg-light-surface-container-low/60 dark:hover:bg-dark-surface-container-high/30 transition-colors">
                <div className="flex items-start justify-between gap-2.5">
                  <div className="flex items-start gap-2.5 min-w-0">
                    <span
                      className={`material-symbols-outlined text-[19px] mt-0.5 shrink-0 ${
                        dl.status === 'completed'
                          ? 'text-light-shield-green dark:text-shield-green'
                          : dl.status === 'cancelled'
                          ? 'text-red-500'
                          : 'text-light-primary dark:text-electric-blue'
                      }`}
                      aria-hidden="true"
                    >
                      {dl.status === 'completed'
                        ? 'check_circle'
                        : dl.status === 'paused'
                        ? 'pause_circle'
                        : dl.status === 'cancelled'
                        ? 'error'
                        : 'downloading'}
                    </span>
                    <div className="min-w-0">
                      <div className="text-[12px] font-semibold font-mono text-light-on-surface dark:text-dark-on-surface truncate">
                        {dl.filename}
                      </div>
                      <div
                        className={`text-[11px] tabular-nums ${
                          dl.status === 'cancelled' && dl.error
                            ? 'text-red-500 dark:text-red-400 line-clamp-2'
                            : 'text-light-on-surface-variant dark:text-dark-on-surface-variant truncate'
                        }`}
                        title={dl.error || undefined}
                      >
                        {isActive
                          ? `${dl.downloadedMb.toFixed(1)} MB${dl.totalMb > 0 ? ` / ${dl.totalMb} MB · ${pct}%` : ''}${dl.status === 'downloading' && dl.speedMbps > 0 ? ` · ${dl.speedMbps} MB/s` : ''}`
                          : dl.status === 'completed'
                          ? `${dl.sizeLabel} · ${t('downloadCompleteShort')}`
                          : dl.error || t('cancel')}
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-0.5 shrink-0">
                    {isActive ? (
                      <>
                        {!dl.id.startsWith('turbo-') && !dl.id.startsWith('ytdlp-') && (
                          <button
                            type="button"
                            onClick={() => toggleDownloadPause(dl.id)}
                            aria-label={dl.status === 'paused' ? t('resumeBtn') : t('pauseBtn')}
                            title={dl.status === 'paused' ? t('resumeBtn') : t('pauseBtn')}
                            className="w-7 h-7 rounded-md flex items-center justify-center text-light-on-surface-variant dark:text-dark-on-surface-variant hover:bg-light-surface-container-high dark:hover:bg-dark-surface-container-high cursor-pointer"
                          >
                            <span className="material-symbols-outlined text-[15px]" aria-hidden="true">
                              {dl.status === 'paused' ? 'play_arrow' : 'pause'}
                            </span>
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => cancelDownload(dl.id)}
                          aria-label={t('cancel')}
                          title={t('cancel')}
                          className="w-7 h-7 rounded-md flex items-center justify-center text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-red-500 hover:bg-red-500/10 cursor-pointer"
                        >
                          <span className="material-symbols-outlined text-[15px]" aria-hidden="true">close</span>
                        </button>
                      </>
                    ) : dl.status === 'cancelled' ? (
                      <button
                        type="button"
                        onClick={() => retryDownload(dl)}
                        aria-label="Reintentar"
                        title="Reintentar"
                        className="w-7 h-7 rounded-md flex items-center justify-center text-light-primary dark:text-electric-blue hover:bg-light-primary/10 dark:hover:bg-electric-blue/15 cursor-pointer"
                      >
                        <span className="material-symbols-outlined text-[16px]" aria-hidden="true">refresh</span>
                      </button>
                    ) : (
                      <>
                        <button
                          type="button"
                          onClick={() => openDownloadFile(dl)}
                          aria-label="Abrir archivo"
                          title="Abrir archivo"
                          className="w-7 h-7 rounded-md flex items-center justify-center text-light-primary dark:text-electric-blue hover:bg-light-primary/10 dark:hover:bg-electric-blue/15 cursor-pointer"
                        >
                          <span className="material-symbols-outlined text-[16px]" aria-hidden="true">open_in_new</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => showDownloadInFolder(dl)}
                          aria-label={t('showInFolder')}
                          title={t('showInFolder')}
                          className="w-7 h-7 rounded-md flex items-center justify-center text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-primary dark:hover:text-electric-blue hover:bg-light-surface-container-high dark:hover:bg-dark-surface-container-high cursor-pointer"
                        >
                          <span className="material-symbols-outlined text-[16px]" aria-hidden="true">folder</span>
                        </button>
                      </>
                    )}
                  </div>
                </div>
                {isActive && (
                  <div className="h-1.5 rounded-full bg-light-surface-container-high dark:bg-dark-surface-container-highest overflow-hidden">
                    <div
                      className="h-full rounded-full bg-light-primary dark:bg-electric-blue transition-all duration-300"
                      style={{ width: `${Math.max(4, pct)}%` }}
                    />
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>

      <button
        type="button"
        onClick={() => {
          setDownloadsOpen(false);
          openSettingsTab('settings-downloads');
        }}
        className="w-full px-4 py-2.5 text-[12px] font-semibold text-light-primary dark:text-electric-blue border-t border-light-outline-variant/40 dark:border-dark-outline-variant/60 hover:bg-light-surface-container-low dark:hover:bg-dark-surface-container-high/50 transition-colors cursor-pointer"
      >
        {t('viewAllDownloads')}
      </button>
    </div>
  );
};
