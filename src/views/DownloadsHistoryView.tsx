import React, { useMemo, useState } from 'react';
import { SettingsLayout } from '../components/SettingsLayout';
import { useBrowser } from '../context/BrowserContext';
import { VIDEO_DOWNLOAD_QUALITIES, type VideoDownloadQuality } from '../utils/desktopBridge';

export const DownloadsHistoryView: React.FC = () => {
  const {
    downloads,
    toggleDownloadPause,
    cancelDownload,
    clearDownloads,
    showDownloadInFolder,
    openDownloadFile,
    retryDownload,
    turboDownloadsEnabled,
    toggleTurboDownloads,
    downloadQuality,
    setDownloadQuality,
    startTurboDownload,
    openDownloadsFolder,
    historyItems,
    removeHistoryItem,
    clearHistory,
    navigate,
    showToast,
    t,
  } = useBrowser();

  const [activeSubTab, setActiveSubTab] = useState<'downloads' | 'history'>('downloads');
  const [filter, setFilter] = useState('');
  const [turboUrl, setTurboUrl] = useState('');
  const [turboBusy, setTurboBusy] = useState(false);

  const handleTurboSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!turboUrl.trim() || turboBusy) return;
    setTurboBusy(true);
    startTurboDownload(turboUrl, undefined, downloadQuality)
      .then((res) => {
        if (res.ok) setTurboUrl('');
        else if (res.error) showToast(res.error);
      })
      .finally(() => setTurboBusy(false));
  };

  const filteredDownloads = useMemo(() => {
    const q = filter.trim().toLowerCase();
    if (!q) return downloads;
    return downloads.filter(
      (d) => d.filename.toLowerCase().includes(q) || d.domain.toLowerCase().includes(q)
    );
  }, [downloads, filter]);

  const activeDownloads = filteredDownloads.filter((d) => d.status === 'downloading' || d.status === 'paused');
  const finishedDownloads = filteredDownloads.filter((d) => d.status === 'completed' || d.status === 'cancelled');

  const filteredHistory = useMemo(() => {
    const q = filter.trim().toLowerCase();
    if (!q) return historyItems;
    return historyItems.filter(
      (h) => h.title.toLowerCase().includes(q) || h.url.toLowerCase().includes(q)
    );
  }, [historyItems, filter]);

  return (
    <SettingsLayout
      activeRoute="settings-downloads"
      title={t('downloadsTitle')}
      subtitle={t('downloadsSubtitle')}
      headerRight={
        <div className="flex flex-wrap items-center gap-2">
          {activeSubTab === 'downloads' && (
            <button
              type="button"
              onClick={() => openDownloadsFolder()}
              className="h-9 px-3.5 rounded-lg bg-light-surface-container-high dark:bg-dark-surface-container-high border border-light-outline-variant/60 dark:border-dark-outline-variant text-[13px] font-semibold text-light-on-surface dark:text-dark-on-surface hover:border-light-primary dark:hover:border-electric-blue transition-colors cursor-pointer whitespace-nowrap inline-flex items-center gap-1.5"
            >
              <span className="material-symbols-outlined text-[16px]" aria-hidden="true">folder_open</span>
              <span>{t('openDownloadsFolder')}</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => (activeSubTab === 'downloads' ? clearDownloads() : clearHistory())}
            className="h-9 px-4 rounded-lg bg-light-surface-container-high dark:bg-dark-surface-container-high border border-light-outline-variant/60 dark:border-dark-outline-variant text-[13px] font-semibold text-light-on-surface dark:text-dark-on-surface hover:border-red-400 hover:text-red-500 transition-colors cursor-pointer whitespace-nowrap"
          >
            {t('clearAll')}
          </button>
        </div>
      }
    >
      {/* Switcher + Filter */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="inline-flex p-1 rounded-xl bg-light-surface-container-high dark:bg-dark-surface-container-low border border-light-outline-variant/50 dark:border-dark-outline-variant/70 self-start">
          <button
            type="button"
            onClick={() => setActiveSubTab('downloads')}
            className={`px-4 py-1.5 rounded-lg text-[13px] font-semibold transition-colors cursor-pointer tabular-nums ${
              activeSubTab === 'downloads'
                ? 'bg-light-surface-container-lowest dark:bg-dark-surface-container text-light-on-surface dark:text-dark-on-surface shadow-sm'
                : 'text-light-on-surface-variant dark:text-dark-on-surface-variant'
            }`}
          >
            {t('downloadsTab')} ({downloads.length})
          </button>
          <button
            type="button"
            onClick={() => setActiveSubTab('history')}
            className={`px-4 py-1.5 rounded-lg text-[13px] font-semibold transition-colors cursor-pointer tabular-nums ${
              activeSubTab === 'history'
                ? 'bg-light-surface-container-lowest dark:bg-dark-surface-container text-light-on-surface dark:text-dark-on-surface shadow-sm'
                : 'text-light-on-surface-variant dark:text-dark-on-surface-variant'
            }`}
          >
            {t('historyTab')} ({historyItems.length})
          </button>
        </div>

        <input
          type="text"
          value={filter}
          onChange={(e) => setFilter(e.target.value)}
          placeholder={activeSubTab === 'downloads' ? t('filterDownloads') : t('filterHistory')}
          aria-label={activeSubTab === 'downloads' ? t('filterDownloads') : t('filterHistory')}
          className="h-9 px-3.5 rounded-lg bg-light-surface-container-lowest dark:bg-dark-surface-container border border-light-outline-variant/60 dark:border-dark-outline-variant text-[13px] text-light-on-surface dark:text-dark-on-surface sm:w-64 focus:outline-none focus:border-light-primary dark:focus:border-electric-blue"
        />
      </div>

      {activeSubTab === 'downloads' ? (
        <div className="space-y-4">
          {/* Turbo Downloads ON/OFF Card */}
          <div className="p-4 rounded-2xl bg-light-surface-container-lowest/95 dark:bg-dark-surface-container/85 border border-light-outline-variant/60 dark:border-dark-outline-variant flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-start gap-3 min-w-0">
              <div
                className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                  turboDownloadsEnabled
                    ? 'bg-light-shield-green-bg dark:bg-shield-green-bg text-light-shield-green dark:text-shield-green'
                    : 'bg-light-surface-container-high dark:bg-dark-surface-container-high text-light-on-surface-variant dark:text-dark-on-surface-variant'
                }`}
              >
                <span className="material-symbols-outlined text-[21px]" aria-hidden="true">bolt</span>
              </div>
              <div className="min-w-0">
                <div className="text-[14px] font-semibold text-light-on-surface dark:text-dark-on-surface">
                  Acelerador de descargas (Turbo 4x)
                </div>
                <p className="text-[12px] text-light-on-surface-variant dark:text-dark-on-surface-variant mt-0.5">
                  {turboDownloadsEnabled
                    ? 'Activado: divide descargas compatibles en 4 conexiones paralelas para mayor velocidad.'
                    : 'Desactivado: las descargas usan una sola conexión estándar del navegador.'}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={toggleTurboDownloads}
              aria-pressed={turboDownloadsEnabled}
              className={`h-9 px-4 rounded-xl text-[13px] font-semibold border inline-flex items-center justify-center gap-2 transition-colors shrink-0 cursor-pointer self-start sm:self-auto ${
                turboDownloadsEnabled
                  ? 'bg-light-shield-green-bg dark:bg-shield-green-bg text-light-shield-green dark:text-shield-green border-light-shield-green-border/80 dark:border-shield-green-border/80 hover:brightness-105'
                  : 'bg-light-surface-container-high dark:bg-dark-surface-container-high text-light-on-surface dark:text-dark-on-surface border-light-outline-variant/70 dark:border-dark-outline-variant hover:border-light-primary dark:hover:border-electric-blue'
              }`}
            >
              <span
                className={`w-2 h-2 rounded-full ${
                  turboDownloadsEnabled ? 'bg-light-shield-green dark:bg-shield-green' : 'bg-current opacity-45'
                }`}
                aria-hidden="true"
              />
              <span>{turboDownloadsEnabled ? 'Activado · Desactivar' : 'Desactivado · Activar'}</span>
            </button>
          </div>

          {/* Direct Link Turbo Downloader Bar */}
          <form
            onSubmit={handleTurboSubmit}
            className="p-3.5 rounded-2xl bg-light-surface-container-lowest/95 dark:bg-dark-surface-container/85 border border-light-outline-variant/60 dark:border-dark-outline-variant flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5"
          >
            <div className="flex items-center gap-2 flex-1 min-w-0 h-10 px-3 rounded-xl bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant/60 dark:border-dark-outline-variant focus-within:border-light-primary dark:focus-within:border-electric-blue">
              <span className="material-symbols-outlined text-[18px] text-light-primary dark:text-electric-blue shrink-0" aria-hidden="true">
                {turboDownloadsEnabled ? 'bolt' : 'link'}
              </span>
              <input
                type="text"
                value={turboUrl}
                onChange={(e) => setTurboUrl(e.target.value)}
                placeholder="Pegá cualquier enlace (archivo, ZIP, MP4 o YouTube) para bajarlo rápido…"
                aria-label="Enlace para descarga rápida"
                className="w-full bg-transparent text-[13px] font-mono text-light-on-surface dark:text-dark-on-surface placeholder:text-light-on-surface-variant/70 focus:outline-none min-w-0"
              />
            </div>
            <select
              value={downloadQuality}
              onChange={(e) => setDownloadQuality(e.target.value as VideoDownloadQuality)}
              aria-label="Calidad de descarga de video"
              title="Calidad de descarga (YouTube)"
              className="h-10 px-3 rounded-xl bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant/60 dark:border-dark-outline-variant text-[12.5px] font-medium text-light-on-surface dark:text-dark-on-surface focus:outline-none focus:border-light-primary dark:focus:border-electric-blue shrink-0 cursor-pointer"
            >
              {VIDEO_DOWNLOAD_QUALITIES.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
            <button
              type="submit"
              disabled={!turboUrl.trim() || turboBusy}
              className="h-10 px-4 rounded-xl bg-light-primary dark:bg-electric-blue text-white dark:text-dark-on-primary text-[13px] font-semibold inline-flex items-center justify-center gap-1.5 hover:brightness-105 disabled:opacity-50 shrink-0 cursor-pointer"
            >
              <span className="material-symbols-outlined text-[17px]" aria-hidden="true">download</span>
              <span>{turboBusy ? 'Iniciando…' : turboDownloadsEnabled ? 'Descargar Turbo' : 'Descargar'}</span>
            </button>
          </form>

          {/* Active Download Card(s) */}
          {activeDownloads.map((dl) => {
            const pct = dl.totalMb > 0 ? Math.min(100, Math.round((dl.downloadedMb / dl.totalMb) * 100)) : 0;
            return (
              <div
                key={dl.id}
                className="p-5 rounded-2xl bg-light-surface-container-lowest/95 dark:bg-dark-surface-container/85 border border-light-primary/40 dark:border-electric-blue/40 space-y-3"
              >
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-10 h-10 rounded-xl bg-light-primary/15 dark:bg-electric-blue/20 text-light-primary dark:text-electric-blue flex items-center justify-center shrink-0">
                      <span className="material-symbols-outlined text-[22px]" aria-hidden="true">
                        {dl.status === 'paused' ? 'pause_circle' : 'downloading'}
                      </span>
                    </div>
                    <div className="min-w-0">
                      <div className="text-[14px] font-semibold font-mono text-light-on-surface dark:text-dark-on-surface truncate">
                        {dl.filename}
                      </div>
                      <div className="text-[12px] text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
                        {dl.domain} · {dl.downloadedMb.toFixed(1)} MB
                        {dl.totalMb > 0 ? ` / ${dl.totalMb} MB` : ''} ·{' '}
                        {dl.status === 'paused'
                          ? t('pausedLabel')
                          : dl.speedMbps > 0
                          ? `${dl.speedMbps} MB/s`
                          : t('inProgress')}
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    {!dl.id.startsWith('turbo-') && !dl.id.startsWith('ytdlp-') && (
                      <button
                        type="button"
                        onClick={() => toggleDownloadPause(dl.id)}
                        className="h-8 px-3 rounded-lg bg-light-surface-container-high dark:bg-dark-surface-container-high text-[12px] font-semibold text-light-on-surface dark:text-dark-on-surface cursor-pointer"
                      >
                        {dl.status === 'paused' ? t('resumeBtn') : t('pauseBtn')}
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => cancelDownload(dl.id)}
                      className="h-8 px-3 rounded-lg bg-red-500/10 text-red-500 text-[12px] font-semibold cursor-pointer"
                    >
                      {t('cancel')}
                    </button>
                  </div>
                </div>
                <div className="h-2 rounded-full bg-light-surface-container-high dark:bg-dark-surface-container-highest overflow-hidden">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-light-primary to-brand-purple dark:from-electric-blue dark:to-brand-purple transition-all duration-500"
                    style={{ width: `${Math.max(4, pct)}%` }}
                  />
                </div>
              </div>
            );
          })}

          {/* Completed & Cancelled Files */}
          <div className="rounded-2xl bg-light-surface-container-lowest/90 dark:bg-dark-surface-container/80 border border-light-outline-variant/50 dark:border-dark-outline-variant/70 divide-y divide-light-outline-variant/30 dark:divide-dark-outline-variant/50 overflow-hidden">
            {finishedDownloads.length === 0 && activeDownloads.length === 0 ? (
              <div className="p-8 text-center text-[14px] text-light-on-surface-variant dark:text-dark-on-surface-variant">
                {t('noDownloads')}
              </div>
            ) : (
              finishedDownloads.map((dl) => (
                <div key={dl.id} className="px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex items-center gap-3.5 min-w-0">
                    <div
                      className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                        dl.status === 'cancelled'
                          ? 'bg-red-500/10 text-red-500'
                          : 'bg-light-surface-container-high dark:bg-dark-surface-container-high text-light-on-surface-variant dark:text-dark-on-surface-variant'
                      }`}
                    >
                      <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
                        {dl.status === 'cancelled' ? 'error' : dl.icon}
                      </span>
                    </div>
                    <div className="min-w-0">
                      <div className="text-[14px] font-semibold font-mono text-light-on-surface dark:text-dark-on-surface truncate">
                        {dl.filename}
                      </div>
                      <div className="flex flex-wrap items-center gap-2 text-[12px] text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
                        <span>{dl.status === 'cancelled' ? (dl.error ? 'Error' : 'Cancelada / Error') : dl.sizeLabel}</span>
                        <span>· {dl.domain}</span>
                        <span>· {dl.timestamp}</span>
                        {dl.sha256Verified && dl.status === 'completed' && (
                          <span className="inline-flex items-center gap-1 text-light-shield-green dark:text-shield-green font-semibold">
                            <span className="material-symbols-outlined text-[13px] icon-filled" aria-hidden="true">verified</span>
                            {t('shaVerified')}
                          </span>
                        )}
                      </div>
                      {dl.status === 'cancelled' && dl.error && (
                        <div className="text-[11.5px] text-red-500 dark:text-red-400 mt-0.5 line-clamp-2">
                          {dl.error}
                        </div>
                      )}
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5 shrink-0 self-start sm:self-auto">
                    {dl.url && (
                      <button
                        type="button"
                        onClick={() =>
                          navigator.clipboard
                            ?.writeText(dl.url)
                            .then(() => showToast(t('auditCopiedUrl')))
                            .catch(() => {})
                        }
                        title={t('copy')}
                        aria-label={t('copy')}
                        className="h-8 w-8 rounded-lg bg-light-surface-container-low dark:bg-dark-surface-container-high border border-light-outline-variant/60 dark:border-dark-outline-variant flex items-center justify-center text-light-on-surface-variant dark:text-dark-on-surface-variant hover:border-light-primary dark:hover:border-electric-blue cursor-pointer"
                      >
                        <span className="material-symbols-outlined text-[15px]" aria-hidden="true">content_copy</span>
                      </button>
                    )}
                    {dl.status === 'cancelled' ? (
                      <button
                        type="button"
                        onClick={() => retryDownload(dl)}
                        className="h-8 px-3 rounded-lg bg-light-primary dark:bg-electric-blue text-white dark:text-dark-on-primary text-[12px] font-semibold inline-flex items-center gap-1 cursor-pointer"
                      >
                        <span className="material-symbols-outlined text-[15px]" aria-hidden="true">refresh</span>
                        <span>Reintentar</span>
                      </button>
                    ) : (
                      <>
                        <button
                          type="button"
                          onClick={() => openDownloadFile(dl)}
                          className="h-8 px-3 rounded-lg bg-light-primary dark:bg-electric-blue text-white dark:text-dark-on-primary text-[12px] font-semibold inline-flex items-center gap-1 cursor-pointer"
                        >
                          <span className="material-symbols-outlined text-[15px]" aria-hidden="true">open_in_new</span>
                          <span>Abrir</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => showDownloadInFolder(dl)}
                          className="h-8 px-3 rounded-lg bg-light-surface-container-low dark:bg-dark-surface-container-high border border-light-outline-variant/60 dark:border-dark-outline-variant text-[12px] font-medium text-light-on-surface dark:text-dark-on-surface hover:border-light-primary dark:hover:border-electric-blue cursor-pointer"
                        >
                          {t('showInFolder')}
                        </button>
                      </>
                    )}
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      ) : (
        <div className="rounded-2xl bg-light-surface-container-lowest/90 dark:bg-dark-surface-container/80 border border-light-outline-variant/50 dark:border-dark-outline-variant/70 divide-y divide-light-outline-variant/30 dark:divide-dark-outline-variant/50 overflow-hidden">
          {filteredHistory.length === 0 ? (
            <div className="p-8 text-center text-[14px] text-light-on-surface-variant dark:text-dark-on-surface-variant">
              {t('noHistory')}
            </div>
          ) : (
            filteredHistory.map((item) => (
              <div key={item.id} className="px-5 py-3.5 flex items-center justify-between gap-4 hover:bg-light-surface-container-low/50 dark:hover:bg-dark-surface-container-high/30 transition-colors">
                <button
                  type="button"
                  onClick={() =>
                    navigate(item.route, {
                      articleId: item.articleId,
                      query: item.query,
                    })
                  }
                  className="flex items-center gap-4 flex-1 min-w-0 text-left cursor-pointer"
                >
                  <span className="font-mono text-[12px] text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums shrink-0">
                    {item.time}
                  </span>
                  <div className="min-w-0">
                    <div className="text-[14px] font-semibold text-light-on-surface dark:text-dark-on-surface truncate">
                      {item.title}
                    </div>
                    <div className="text-[12px] font-mono text-light-on-surface-variant dark:text-dark-on-surface-variant truncate">
                      {item.url}
                    </div>
                  </div>
                </button>
                <button
                  type="button"
                  onClick={() => removeHistoryItem(item.id)}
                  aria-label={`${t('removeLabel')} ${item.title}`}
                  className="w-8 h-8 rounded-lg flex items-center justify-center text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-red-500 hover:bg-red-500/10 cursor-pointer shrink-0"
                >
                  <span className="material-symbols-outlined text-[18px]" aria-hidden="true">close</span>
                </button>
              </div>
            ))
          )}
        </div>
      )}
    </SettingsLayout>
  );
};
