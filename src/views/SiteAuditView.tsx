import React, { useMemo, useState } from 'react';
import { useBrowser } from '../context/BrowserContext';
import type { AuditElementIssue, AuditMediaItem, AuditViewportPreset } from '../types/audit';
import { getDesktopBridge, VIDEO_DOWNLOAD_QUALITIES, type VideoDownloadQuality } from '../utils/desktopBridge';

type AuditSection =
  | 'overview'
  | 'media'
  | 'broken'
  | 'errors'
  | 'a11y'
  | 'network'
  | 'performance'
  | 'storage'
  | 'seo';

function formatBytes(bytes: number): string {
  if (!bytes || bytes <= 0) return '0 B';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

const EmptyClean: React.FC<{ text: string }> = ({ text }) => (
  <div className="flex items-center gap-2.5 px-4 py-3 rounded-lg bg-light-shield-green-bg/70 dark:bg-shield-green-bg/60 border border-light-shield-green-border/60 dark:border-shield-green-border/60 text-[13px] text-light-shield-green dark:text-shield-green">
    <span className="material-symbols-outlined text-[18px] icon-filled" aria-hidden="true">check_circle</span>
    <span>{text}</span>
  </div>
);

const IssueList: React.FC<{
  title: string;
  items: AuditElementIssue[];
  cleanText: string;
  tone?: 'warn' | 'error';
}> = ({ title, items, cleanText, tone = 'warn' }) => (
  <section className="space-y-2">
    <div className="flex items-center justify-between gap-2">
      <h3 className="text-[13px] font-semibold text-light-on-surface dark:text-dark-on-surface">{title}</h3>
      <span
        className={`text-[11px] font-mono font-semibold px-2 py-0.5 rounded-md tabular-nums ${
          items.length === 0
            ? 'bg-light-shield-green-bg dark:bg-shield-green-bg text-light-shield-green dark:text-shield-green'
            : tone === 'error'
            ? 'bg-red-500/15 text-red-600 dark:text-red-400'
            : 'bg-amber-500/15 text-amber-700 dark:text-amber-300'
        }`}
      >
        {items.length}
      </span>
    </div>
    {items.length === 0 ? (
      <EmptyClean text={cleanText} />
    ) : (
      <div className="rounded-xl border border-light-outline-variant/50 dark:border-dark-outline-variant divide-y divide-light-outline-variant/40 dark:divide-dark-outline-variant/60 bg-light-surface-container-lowest dark:bg-dark-surface-container overflow-hidden">
        {items.map((item, i) => (
          <div key={`${item.selector}-${i}`} className="px-4 py-2.5 flex flex-col sm:flex-row sm:items-start justify-between gap-1.5 sm:gap-3">
            <div className="min-w-0">
              <div className="text-[12px] font-mono font-medium text-light-primary dark:text-electric-blue truncate">
                {item.selector}
              </div>
              <div className="text-[13px] text-light-on-surface dark:text-dark-on-surface truncate">
                {item.label || item.selector}
              </div>
            </div>
            <div className="text-[11px] font-mono text-light-on-surface-variant dark:text-dark-on-surface-variant sm:text-right shrink-0 sm:max-w-[260px] break-words">
              {item.detail}
            </div>
          </div>
        ))}
      </div>
    )}
  </section>
);

export const SiteAuditView: React.FC = () => {
  const {
    auditReport,
    auditRunning,
    runSiteAudit,
    closeSiteAudit,
    closeDevTools,
    viewportPreset,
    setViewportPreset,
    openWebUrl,
    downloadQuality,
    setDownloadQuality,
    showToast,
    t,
  } = useBrowser();

  const [section, setSection] = useState<AuditSection>('overview');
  const [netFilter, setNetFilter] = useState('');
  const [mediaFilter, setMediaFilter] = useState<'all' | 'video' | 'image'>('all');
  const [mediaQuery, setMediaQuery] = useState('');
  const [ytDlpBusyUrl, setYtDlpBusyUrl] = useState<string | null>(null);
  const [ytDlpNotice, setYtDlpNotice] = useState<{
    url: string;
    installCommand: string;
    command: string;
    error?: string;
  } | null>(null);

  const counts = useMemo(() => {
    if (!auditReport) {
      return { media: 0, broken: 0, errors: 0, a11y: 0, network: 0, perf: 0, storage: 0, seo: 0 };
    }
    const media = (auditReport.media?.videos.length || 0) + (auditReport.media?.images.length || 0);
    const broken =
      auditReport.broken.buttons.length +
      auditReport.broken.links.length +
      auditReport.broken.images.length +
      auditReport.broken.forms.length +
      auditReport.modals.length;
    const a11y =
      auditReport.accessibility.unlabeledInputs.length +
      auditReport.accessibility.overflow.length +
      auditReport.accessibility.smallText.length +
      auditReport.accessibility.lowContrast.length;
    const perf =
      auditReport.performance.blockingHeadScripts.length +
      auditReport.performance.heavyResources.length;
    const storage =
      auditReport.storage.localStorage.count +
      auditReport.storage.sessionStorage.count +
      auditReport.storage.cookies.count;
    const seo =
      (auditReport.seo.titleOk ? 0 : 1) +
      (auditReport.seo.hasMetaDescription ? 0 : 1) +
      (auditReport.seo.h1Count === 1 ? 0 : 1) +
      auditReport.seo.imagesWithoutAlt.length +
      auditReport.wipText.length;

    return {
      media,
      broken,
      errors: auditReport.runtimeErrors.length,
      a11y,
      network: auditReport.network.length,
      perf,
      storage,
      seo,
    };
  }, [auditReport]);

  const filteredVideos = useMemo(() => {
    const list = auditReport?.media?.videos || [];
    if (mediaFilter === 'image') return [];
    const q = mediaQuery.trim().toLowerCase();
    if (!q) return list;
    return list.filter((m) => m.filename.toLowerCase().includes(q) || m.url.toLowerCase().includes(q) || m.format.toLowerCase().includes(q));
  }, [auditReport, mediaFilter, mediaQuery]);

  const filteredImages = useMemo(() => {
    const list = auditReport?.media?.images || [];
    if (mediaFilter === 'video') return [];
    const q = mediaQuery.trim().toLowerCase();
    if (!q) return list;
    return list.filter((m) => m.filename.toLowerCase().includes(q) || m.url.toLowerCase().includes(q) || m.format.toLowerCase().includes(q));
  }, [auditReport, mediaFilter, mediaQuery]);

  const handleDownloadMedia = (item: AuditMediaItem) => {
    const bridge = getDesktopBridge();
    if (bridge && auditReport?.sourceTabId) {
      bridge
        .downloadMedia(auditReport.sourceTabId, item.url, item.filename)
        .then((res) => {
          showToast(res?.ok ? `${t('auditDownloadStarted')} ${item.filename}` : (res?.error || t('auditDownloadError')));
        })
        .catch(() => showToast(t('auditDownloadError')));
      return;
    }
    try {
      const a = document.createElement('a');
      a.href = item.url;
      a.download = item.filename || 'media';
      a.target = '_blank';
      a.rel = 'noopener noreferrer';
      document.body.appendChild(a);
      a.click();
      a.remove();
      showToast(`${t('auditDownloadStarted')} ${item.filename}`);
    } catch {
      showToast(t('auditDownloadError'));
    }
  };

  const handleCopyUrl = (url: string) => {
    navigator.clipboard?.writeText(url).then(() => showToast(t('auditCopiedUrl'))).catch(() => {});
  };

  const buildYtDlpCommand = (url: string) =>
    `yt-dlp -f "bv*+ba/b" --merge-output-format mp4 "${url}"`;

  const handleCopyYtDlpCommand = (url: string) => {
    navigator.clipboard
      ?.writeText(buildYtDlpCommand(url))
      .then(() => showToast('Comando yt-dlp copiado'))
      .catch(() => {});
  };

  const handleYtDlpDownload = (item: AuditMediaItem) => {
    const bridge = getDesktopBridge();
    if (!bridge?.downloadWithYtDlp) {
      handleCopyYtDlpCommand(item.url);
      return;
    }
    setYtDlpBusyUrl(item.url);
    setYtDlpNotice(null);
    bridge
      .downloadWithYtDlp(item.url, item.filename, downloadQuality)
      .then((res) => {
        if (res?.ok) {
          if (res.hasFfmpeg === false && (downloadQuality === '1080' || downloadQuality === 'best')) {
            showToast('Descargando en mejor MP4 único disponible (instala ffmpeg para 1080p+).');
          } else {
            showToast(`${t('auditDownloadStarted')} ${res.filename || item.filename}`);
          }
        } else {
          setYtDlpNotice({
            url: item.url,
            installCommand: '',
            command: res?.command || buildYtDlpCommand(item.url),
            error: res?.error || 'No se pudo iniciar la descarga del video.',
          });
        }
      })
      .catch(() => {
        setYtDlpNotice({
          url: item.url,
          installCommand: '',
          command: buildYtDlpCommand(item.url),
          error: 'No se pudo iniciar la descarga del video.',
        });
      })
      .finally(() => setYtDlpBusyUrl(null));
  };

  const filteredNetwork = useMemo(() => {
    if (!auditReport) return [];
    const q = netFilter.trim().toLowerCase();
    if (!q) return auditReport.network;
    return auditReport.network.filter(
      (n) =>
        n.url.toLowerCase().includes(q) ||
        n.method.toLowerCase().includes(q) ||
        String(n.status).includes(q)
    );
  }, [auditReport, netFilter]);

  const handleExportJson = () => {
    if (!auditReport) return;
    const blob = new Blob([JSON.stringify(auditReport, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `rustnet-audit-${Date.now()}.json`;
    a.click();
    URL.revokeObjectURL(url);
    showToast(t('auditExported'));
  };

  if (!auditReport) {
    return (
      <div className="max-w-3xl mx-auto px-6 py-20 text-center space-y-5">
        <div className="w-14 h-14 mx-auto rounded-2xl bg-light-primary/10 dark:bg-electric-blue/15 text-light-primary dark:text-electric-blue flex items-center justify-center">
          <span className="material-symbols-outlined text-[30px]" aria-hidden="true">troubleshoot</span>
        </div>
        <div className="space-y-2">
          <h1 className="text-[24px] font-bold font-display text-light-on-surface dark:text-dark-on-surface">
            {t('auditTitle')}
          </h1>
          <p className="text-[14px] text-light-on-surface-variant dark:text-dark-on-surface-variant max-w-md mx-auto">
            {t('auditEmptyDesc')}
          </p>
        </div>
        <div className="flex items-center justify-center gap-2.5 flex-wrap">
          <button
            type="button"
            onClick={() => runSiteAudit()}
            disabled={auditRunning}
            className="h-10 px-5 rounded-xl bg-light-primary dark:bg-electric-blue text-white dark:text-dark-on-primary text-[13px] font-semibold inline-flex items-center gap-2 cursor-pointer hover:brightness-105 transition disabled:opacity-60"
          >
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">search_check</span>
            <span>{auditRunning ? t('auditAnalyzing') : t('auditAnalyzeBtn')}</span>
          </button>
          <button
            type="button"
            onClick={closeSiteAudit}
            className="h-10 px-4 rounded-xl border border-light-outline-variant/70 dark:border-dark-outline-variant text-[13px] font-medium text-light-on-surface dark:text-dark-on-surface hover:bg-light-surface-container-high dark:hover:bg-dark-surface-container-high inline-flex items-center gap-1.5 cursor-pointer"
          >
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">close</span>
            <span>Cerrar</span>
          </button>
        </div>
      </div>
    );
  }

  const scoreColor =
    auditReport.score >= 85
      ? 'text-light-shield-green dark:text-shield-green border-light-shield-green-border dark:border-shield-green-border bg-light-shield-green-bg/60 dark:bg-shield-green-bg/60'
      : auditReport.score >= 60
      ? 'text-amber-700 dark:text-amber-300 border-amber-500/40 bg-amber-500/10'
      : 'text-red-600 dark:text-red-400 border-red-500/40 bg-red-500/10';

  const tabs: Array<{ id: AuditSection; label: string; count?: number }> = [
    { id: 'overview', label: t('auditTabOverview') },
    { id: 'media', label: t('auditTabMedia'), count: counts.media },
    { id: 'broken', label: t('auditTabBroken'), count: counts.broken },
    { id: 'errors', label: t('auditTabErrors'), count: counts.errors },
    { id: 'a11y', label: t('auditTabA11y'), count: counts.a11y },
    { id: 'network', label: t('auditTabNetwork'), count: counts.network },
    { id: 'performance', label: t('auditTabPerf'), count: counts.perf },
    { id: 'storage', label: t('auditTabStorage'), count: counts.storage },
    { id: 'seo', label: t('auditTabSeo'), count: counts.seo },
  ];

  const presets: Array<{ value: AuditViewportPreset; label: string }> = [
    { value: 'auto', label: t('vpAuto') },
    { value: 375, label: '375px' },
    { value: 768, label: '768px' },
    { value: 1280, label: '1280px' },
  ];

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-6 space-y-6">
      {/* Header Summary Card */}
      <div className="rounded-2xl border border-light-outline-variant/60 dark:border-dark-outline-variant bg-light-surface-container-lowest/90 dark:bg-dark-surface-container/90 p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex items-center gap-4 min-w-0">
          <div className={`w-16 h-16 rounded-2xl border-2 flex flex-col items-center justify-center shrink-0 ${scoreColor}`}>
            <span className="text-[24px] font-bold font-display leading-none tabular-nums">
              {auditReport.score}
            </span>
            <span className="text-[10px] font-semibold uppercase tracking-wide opacity-80">/100</span>
          </div>
          <div className="min-w-0 space-y-1">
            <h1 className="text-[18px] font-bold font-display text-light-on-surface dark:text-dark-on-surface truncate">
              {t('auditTitle')}
            </h1>
            <p className="text-[12px] font-mono text-light-on-surface-variant dark:text-dark-on-surface-variant truncate">
              {auditReport.url}
            </p>
            <div className="flex flex-wrap items-center gap-3 text-[11px] text-light-on-surface-variant dark:text-dark-on-surface-variant font-mono tabular-nums">
              <span>{auditReport.timestamp}</span>
              <span>·</span>
              <span>viewport {auditReport.innerWidth}px</span>
              <span>·</span>
              <span>scrollWidth {auditReport.scrollWidth}px</span>
              <span>·</span>
              <span>{auditReport.performance.domNodes} DOM nodes</span>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {/* Responsive simulator presets */}
          <div className="inline-flex items-center rounded-lg border border-light-outline-variant/60 dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface-container-low p-0.5">
            {presets.map((p) => (
              <button
                key={String(p.value)}
                type="button"
                onClick={() => setViewportPreset(p.value)}
                className={`h-7 px-2.5 rounded-md text-[11px] font-mono font-semibold transition-colors cursor-pointer ${
                  viewportPreset === p.value
                    ? 'bg-light-primary dark:bg-electric-blue text-white dark:text-dark-on-primary'
                    : 'text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-on-surface dark:hover:text-dark-on-surface'
                }`}
              >
                {p.label}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => runSiteAudit(auditReport.sourceTabId)}
            disabled={auditRunning}
            className="h-8 px-3.5 rounded-lg bg-light-primary dark:bg-electric-blue text-white dark:text-dark-on-primary text-[12px] font-semibold inline-flex items-center gap-1.5 cursor-pointer hover:brightness-105 disabled:opacity-60"
          >
            <span className="material-symbols-outlined text-[15px]" aria-hidden="true">refresh</span>
            <span>{auditRunning ? t('auditAnalyzing') : t('auditReanalyze')}</span>
          </button>

          <button
            type="button"
            onClick={handleExportJson}
            className="h-8 px-3 rounded-lg border border-light-outline-variant/70 dark:border-dark-outline-variant text-[12px] font-medium text-light-on-surface dark:text-dark-on-surface hover:bg-light-surface-container-high dark:hover:bg-dark-surface-container-high inline-flex items-center gap-1.5 cursor-pointer"
          >
            <span className="material-symbols-outlined text-[15px]" aria-hidden="true">download</span>
            <span>JSON</span>
          </button>

          {getDesktopBridge()?.closeDevTools && (
            <button
              type="button"
              onClick={closeDevTools}
              title="Cerrar ventana DevTools"
              className="h-8 px-2.5 rounded-lg border border-light-outline-variant/70 dark:border-dark-outline-variant text-[12px] font-medium text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-on-surface dark:hover:text-dark-on-surface hover:bg-light-surface-container-high dark:hover:bg-dark-surface-container-high inline-flex items-center gap-1 cursor-pointer"
            >
              <span className="material-symbols-outlined text-[15px]" aria-hidden="true">terminal</span>
              <span>Cerrar DevTools</span>
            </button>
          )}

          <button
            type="button"
            onClick={closeSiteAudit}
            title="Cerrar inspección"
            aria-label="Cerrar inspección"
            className="h-8 px-3 rounded-lg border border-red-500/40 bg-red-500/10 text-red-600 dark:text-red-400 text-[12px] font-semibold inline-flex items-center gap-1 hover:bg-red-500/20 cursor-pointer"
          >
            <span className="material-symbols-outlined text-[16px]" aria-hidden="true">close</span>
            <span>Cerrar</span>
          </button>
        </div>
      </div>

      {/* Category Navigation */}
      <nav className="flex items-center gap-1.5 overflow-x-auto pb-1 border-b border-light-outline-variant/40 dark:border-dark-outline-variant/60">
        {tabs.map((item) => {
          const active = section === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setSection(item.id)}
              className={`h-9 px-3.5 rounded-t-lg text-[12px] font-semibold whitespace-nowrap inline-flex items-center gap-1.5 border-b-2 transition-colors cursor-pointer ${
                active
                  ? 'border-light-primary dark:border-electric-blue text-light-primary dark:text-electric-blue bg-light-primary/5 dark:bg-electric-blue/10'
                  : 'border-transparent text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-on-surface dark:hover:text-dark-on-surface'
              }`}
            >
              <span>{item.label}</span>
              {item.count !== undefined && (
                <span className="text-[10px] font-mono tabular-nums px-1.5 py-0.2 rounded bg-black/5 dark:bg-white/10">
                  {item.count}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      {/* Content */}
      {section === 'overview' && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {[
            { id: 'media' as const, icon: 'perm_media', title: t('auditTabMedia'), value: counts.media, ok: true },
            { id: 'broken' as const, icon: 'link_off', title: t('auditTabBroken'), value: counts.broken, ok: counts.broken === 0 },
            { id: 'errors' as const, icon: 'bug_report', title: t('auditTabErrors'), value: counts.errors, ok: counts.errors === 0 },
            { id: 'a11y' as const, icon: 'accessibility_new', title: t('auditTabA11y'), value: counts.a11y, ok: counts.a11y === 0 },
            { id: 'network' as const, icon: 'lan', title: t('auditTabNetwork'), value: counts.network, ok: true },
            { id: 'performance' as const, icon: 'speed', title: t('auditTabPerf'), value: `${auditReport.performance.loadMs || auditReport.performance.domContentLoadedMs} ms`, ok: counts.perf === 0 },
            { id: 'storage' as const, icon: 'database', title: t('auditTabStorage'), value: formatBytes(auditReport.storage.localStorage.totalBytes + auditReport.storage.sessionStorage.totalBytes + auditReport.storage.cookies.totalBytes), ok: true },
            { id: 'seo' as const, icon: 'travel_explore', title: 'SEO', value: auditReport.seo.titleOk && auditReport.seo.hasMetaDescription && auditReport.seo.h1Count === 1 ? 'OK' : `${counts.seo}`, ok: counts.seo === 0 },
          ].map((card) => (
            <button
              key={card.title}
              type="button"
              onClick={() => setSection(card.id)}
              className="text-left rounded-xl border border-light-outline-variant/50 dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container p-4 hover:border-light-primary/60 dark:hover:border-electric-blue/60 transition-colors cursor-pointer"
            >
              <div className="flex items-center justify-between mb-2">
                <span className="material-symbols-outlined text-[19px] text-light-on-surface-variant dark:text-dark-on-surface-variant" aria-hidden="true">
                  {card.icon}
                </span>
                <span
                  className={`w-2 h-2 rounded-full ${
                    card.ok ? 'bg-light-shield-green dark:bg-shield-green' : 'bg-amber-500'
                  }`}
                />
              </div>
              <div className="text-[22px] font-bold font-display tabular-nums text-light-on-surface dark:text-dark-on-surface">
                {card.value}
              </div>
              <div className="text-[12px] text-light-on-surface-variant dark:text-dark-on-surface-variant mt-0.5">
                {card.title}
              </div>
            </button>
          ))}
        </div>
      )}

      {section === 'media' && (
        <div className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="inline-flex items-center rounded-lg border border-light-outline-variant/60 dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface-container-low p-0.5">
              {([
                { id: 'all', label: `${t('tabAll')} (${counts.media})` },
                { id: 'video', label: `${t('tabVideos')} (${auditReport.media?.videos.length || 0})` },
                { id: 'image', label: `${t('tabImages')} (${auditReport.media?.images.length || 0})` },
              ] as const).map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setMediaFilter(f.id)}
                  className={`h-7 px-3 rounded-md text-[12px] font-semibold transition-colors cursor-pointer ${
                    mediaFilter === f.id
                      ? 'bg-light-primary dark:bg-electric-blue text-white dark:text-dark-on-primary'
                      : 'text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-on-surface dark:hover:text-dark-on-surface'
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>
            <input
              type="text"
              value={mediaQuery}
              onChange={(e) => setMediaQuery(e.target.value)}
              placeholder={t('auditFilterMedia')}
              aria-label={t('auditFilterMedia')}
              className="h-8 w-64 max-w-full px-3 rounded-lg bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant/60 dark:border-dark-outline-variant text-[12px] focus:outline-none focus:border-light-primary dark:focus:border-electric-blue"
            />
          </div>

          {mediaFilter !== 'image' && (
            <section className="space-y-2">
              <div className="flex items-center justify-between">
                <h3 className="text-[13px] font-semibold text-light-on-surface dark:text-dark-on-surface">
                  {t('auditMediaVideos')}
                </h3>
                <span className="text-[11px] font-mono text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
                  {filteredVideos.length}
                </span>
              </div>
              {filteredVideos.length === 0 ? (
                <div className="px-4 py-4 rounded-xl border border-light-outline-variant/50 dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container text-[13px] text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  {t('auditNoVideos')}
                </div>
              ) : (
                <div className="rounded-xl border border-light-outline-variant/50 dark:border-dark-outline-variant divide-y divide-light-outline-variant/40 dark:divide-dark-outline-variant/60 bg-light-surface-container-lowest dark:bg-dark-surface-container overflow-hidden">
                  {filteredVideos.map((vid) => {
                    const canRunYtDlp =
                      vid.format === 'YOUTUBE' && Boolean(getDesktopBridge()?.downloadWithYtDlp);
                    const noticeForThis =
                      ytDlpNotice && ytDlpNotice.url === vid.url ? ytDlpNotice : null;
                    return (
                    <div key={vid.url} className="px-4 py-3 space-y-2.5">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div className="min-w-0 space-y-1">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="text-[10px] font-mono font-bold px-1.5 py-0.5 rounded bg-light-primary/15 dark:bg-electric-blue/20 text-light-primary dark:text-electric-blue">
                            {vid.format}
                          </span>
                          {vid.source.toLowerCase() !== vid.format.toLowerCase() && (
                            <span className="text-[10px] font-mono uppercase px-1.5 py-0.5 rounded bg-black/5 dark:bg-white/10 text-light-on-surface-variant dark:text-dark-on-surface-variant">
                              {vid.source}
                            </span>
                          )}
                          {vid.dimensions && (
                            <span className="text-[11px] font-mono text-light-on-surface-variant dark:text-dark-on-surface-variant">
                              {vid.dimensions}
                            </span>
                          )}
                          {vid.sizeBytes ? (
                            <span className="text-[11px] font-mono text-light-on-surface-variant dark:text-dark-on-surface-variant">
                              {formatBytes(vid.sizeBytes)}
                            </span>
                          ) : null}
                        </div>
                        <div className="text-[13px] font-semibold text-light-on-surface dark:text-dark-on-surface truncate">
                          {vid.filename}
                        </div>
                        <div className="text-[11px] font-mono text-light-on-surface-variant dark:text-dark-on-surface-variant truncate">
                          {vid.url}
                        </div>
                        {vid.format === 'M3U8' && !vid.note && (
                          <div className="text-[11px] text-amber-700 dark:text-amber-300">
                            {t('auditHlsNote')}
                          </div>
                        )}
                        {vid.note && (
                          <div className="text-[11px] text-amber-700 dark:text-amber-300">
                            {vid.note}
                          </div>
                        )}
                      </div>
                      <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => handleCopyUrl(vid.url)}
                          className="h-8 px-2.5 rounded-lg border border-light-outline-variant/60 dark:border-dark-outline-variant text-[12px] font-medium hover:bg-light-surface-container-high dark:hover:bg-dark-surface-container-high inline-flex items-center gap-1 cursor-pointer"
                        >
                          <span className="material-symbols-outlined text-[15px]" aria-hidden="true">content_copy</span>
                          <span>{t('copy')}</span>
                        </button>
                        {canRunYtDlp && (
                          <>
                            <select
                              value={downloadQuality}
                              onChange={(e) => setDownloadQuality(e.target.value as VideoDownloadQuality)}
                              aria-label="Calidad de descarga de video"
                              className="h-8 px-2 rounded-lg bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant/60 dark:border-dark-outline-variant text-[12px] font-medium text-light-on-surface dark:text-dark-on-surface focus:outline-none focus:border-light-primary dark:focus:border-electric-blue cursor-pointer"
                            >
                              {VIDEO_DOWNLOAD_QUALITIES.map((opt) => (
                                <option key={opt.value} value={opt.value}>
                                  {opt.shortLabel}
                                </option>
                              ))}
                            </select>
                            <button
                              type="button"
                              disabled={ytDlpBusyUrl === vid.url}
                              onClick={() => handleYtDlpDownload(vid)}
                              className="h-8 px-3 rounded-lg bg-light-primary dark:bg-electric-blue text-white dark:text-dark-on-primary text-[12px] font-semibold inline-flex items-center gap-1 hover:brightness-105 disabled:opacity-60 cursor-pointer"
                            >
                              <span className="material-symbols-outlined text-[15px]" aria-hidden="true">download</span>
                              <span>
                                {ytDlpBusyUrl === vid.url
                                  ? 'Preparando...'
                                  : downloadQuality === 'audio'
                                  ? 'Descargar Audio'
                                  : downloadQuality === 'best'
                                  ? 'Descargar MP4'
                                  : `Descargar ${downloadQuality}p`}
                              </span>
                            </button>
                          </>
                        )}
                        {vid.format !== 'SABR' && (!canRunYtDlp || !vid.isEmbed) && (
                          <button
                            type="button"
                            onClick={() => (vid.isEmbed ? openWebUrl(vid.url, { newTab: true }) : handleDownloadMedia(vid))}
                            className={`h-8 px-3 rounded-lg text-[12px] font-semibold inline-flex items-center gap-1 cursor-pointer ${
                              canRunYtDlp
                                ? 'border border-light-outline-variant/60 dark:border-dark-outline-variant hover:bg-light-surface-container-high dark:hover:bg-dark-surface-container-high text-light-on-surface dark:text-dark-on-surface'
                                : 'bg-light-primary dark:bg-electric-blue text-white dark:text-dark-on-primary hover:brightness-105'
                            }`}
                          >
                            <span className="material-symbols-outlined text-[15px]" aria-hidden="true">
                              {vid.isEmbed ? 'open_in_new' : 'download'}
                            </span>
                            <span>{vid.isEmbed ? t('openSite') : t('auditDownloadBtn')}</span>
                          </button>
                        )}
                      </div>
                    </div>
                    {noticeForThis && (
                      <div className="rounded-lg border border-amber-500/35 bg-amber-500/10 px-3 py-2.5 text-[12px] space-y-2">
                        <div className="flex items-start justify-between gap-2">
                          <span className="text-amber-800 dark:text-amber-200">
                            {noticeForThis.error || 'No se pudo descargar el video. Verificá tu conexión y volvé a intentarlo.'}
                          </span>
                          <button
                            type="button"
                            onClick={() => setYtDlpNotice(null)}
                            aria-label="Cerrar aviso"
                            className="text-amber-800/80 dark:text-amber-200/80 hover:opacity-100 cursor-pointer shrink-0"
                          >
                            <span className="material-symbols-outlined text-[16px]" aria-hidden="true">close</span>
                          </button>
                        </div>
                        <div className="flex flex-wrap items-center gap-2">
                          <button
                            type="button"
                            onClick={() => handleYtDlpDownload(vid)}
                            className="h-7 px-2.5 rounded-md bg-light-primary dark:bg-electric-blue text-white dark:text-dark-on-primary text-[11px] font-semibold cursor-pointer"
                          >
                            Reintentar
                          </button>
                          <button
                            type="button"
                            onClick={() => handleCopyYtDlpCommand(noticeForThis.url)}
                            className="h-7 px-2.5 rounded-md border border-amber-600/40 dark:border-amber-300/40 text-[11px] font-semibold text-amber-900 dark:text-amber-100 hover:bg-amber-500/15 cursor-pointer"
                          >
                            Copiar enlace yt-dlp
                          </button>
                        </div>
                      </div>
                    )}
                    </div>
                    );
                  })}
                </div>
              )}
            </section>
          )}

          {mediaFilter !== 'video' && (
            <section className="space-y-2">
              <div className="flex items-center justify-between">
                <h3 className="text-[13px] font-semibold text-light-on-surface dark:text-dark-on-surface">
                  {t('auditMediaImages')}
                </h3>
                <span className="text-[11px] font-mono text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
                  {filteredImages.length}
                </span>
              </div>
              {filteredImages.length === 0 ? (
                <div className="px-4 py-4 rounded-xl border border-light-outline-variant/50 dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container text-[13px] text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  {t('auditNoImages')}
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                  {filteredImages.map((img) => (
                    <div
                      key={img.url}
                      className="rounded-xl border border-light-outline-variant/50 dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container overflow-hidden flex flex-col"
                    >
                      <div className="h-32 bg-black/5 dark:bg-black/30 flex items-center justify-center overflow-hidden">
                        <img
                          src={img.url}
                          alt={img.filename}
                          loading="lazy"
                          className="w-full h-full object-contain"
                        />
                      </div>
                      <div className="p-2.5 space-y-2 flex-1 flex flex-col justify-between">
                        <div className="space-y-0.5 min-w-0">
                          <div className="flex items-center justify-between gap-1 text-[10px] font-mono text-light-on-surface-variant dark:text-dark-on-surface-variant">
                            <span className="font-bold text-light-primary dark:text-electric-blue">{img.format}</span>
                            <span>{img.dimensions || (img.sizeBytes ? formatBytes(img.sizeBytes) : '')}</span>
                          </div>
                          <div className="text-[12px] font-medium truncate text-light-on-surface dark:text-dark-on-surface">
                            {img.filename}
                          </div>
                        </div>
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => handleCopyUrl(img.url)}
                            aria-label={t('copyUrl')}
                            title={t('copyUrl')}
                            className="h-7 px-2 rounded-md border border-light-outline-variant/60 dark:border-dark-outline-variant hover:bg-light-surface-container-high dark:hover:bg-dark-surface-container-high inline-flex items-center justify-center cursor-pointer"
                          >
                            <span className="material-symbols-outlined text-[14px]" aria-hidden="true">content_copy</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDownloadMedia(img)}
                            className="flex-1 h-7 px-2.5 rounded-md bg-light-primary dark:bg-electric-blue text-white dark:text-dark-on-primary text-[11px] font-semibold inline-flex items-center justify-center gap-1 hover:brightness-105 cursor-pointer"
                          >
                            <span className="material-symbols-outlined text-[14px]" aria-hidden="true">download</span>
                            <span>{t('auditDownloadBtn')}</span>
                          </button>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>
          )}
        </div>
      )}

      {section === 'broken' && (
        <div className="space-y-5">
          <IssueList title={t('auditButtonsNoAction')} items={auditReport.broken.buttons} cleanText={t('auditClean')} />
          <IssueList title={t('auditEmptyLinks')} items={auditReport.broken.links} cleanText={t('auditClean')} />
          <IssueList title={t('auditBrokenImages')} items={auditReport.broken.images} cleanText={t('auditClean')} tone="error" />
          <IssueList title={t('auditFormsNoAction')} items={auditReport.broken.forms} cleanText={t('auditClean')} />
          <IssueList title={t('auditModals')} items={auditReport.modals} cleanText={t('auditClean')} />
        </div>
      )}

      {section === 'errors' && (
        <section className="space-y-2">
          <h3 className="text-[13px] font-semibold text-light-on-surface dark:text-dark-on-surface">
            {t('auditRuntimeErrors')}
          </h3>
          {auditReport.runtimeErrors.length === 0 ? (
            <EmptyClean text={t('auditClean')} />
          ) : (
            <div className="rounded-xl border border-light-outline-variant/50 dark:border-dark-outline-variant divide-y divide-light-outline-variant/40 dark:divide-dark-outline-variant/60 bg-light-surface-container-lowest dark:bg-dark-surface-container overflow-hidden">
              {auditReport.runtimeErrors.map((err, idx) => (
                <div key={idx} className="px-4 py-3 flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 mb-0.5">
                      <span className="text-[10px] font-mono uppercase font-semibold px-1.5 py-0.5 rounded bg-red-500/15 text-red-600 dark:text-red-400">
                        {err.kind}
                      </span>
                      <span className="text-[11px] font-mono text-light-on-surface-variant dark:text-dark-on-surface-variant">
                        {err.timestamp}
                      </span>
                    </div>
                    <div className="text-[13px] font-mono text-light-on-surface dark:text-dark-on-surface break-all">
                      {err.message}
                    </div>
                    {err.source && (
                      <div className="text-[11px] font-mono text-light-on-surface-variant dark:text-dark-on-surface-variant truncate mt-0.5">
                        {err.source}
                      </div>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      {section === 'a11y' && (
        <div className="space-y-5">
          <IssueList title={t('auditOverflow')} items={auditReport.accessibility.overflow} cleanText={t('auditNoOverflow')} tone="error" />
          <IssueList title={t('auditUnlabeledInputs')} items={auditReport.accessibility.unlabeledInputs} cleanText={t('auditClean')} />
          <IssueList title={t('auditSmallText')} items={auditReport.accessibility.smallText} cleanText={t('auditClean')} />
          <IssueList title={t('auditLowContrast')} items={auditReport.accessibility.lowContrast} cleanText={t('auditClean')} />
        </div>
      )}

      {section === 'network' && (
        <div className="space-y-3">
          <div className="flex items-center justify-between gap-3">
            <h3 className="text-[13px] font-semibold text-light-on-surface dark:text-dark-on-surface">
              {t('auditNetworkInspector')}
            </h3>
            <input
              type="text"
              value={netFilter}
              onChange={(e) => setNetFilter(e.target.value)}
              placeholder={t('auditFilterNetwork')}
              aria-label={t('auditFilterNetwork')}
              className="h-8 w-64 max-w-full px-3 rounded-lg bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant/60 dark:border-dark-outline-variant text-[12px] focus:outline-none focus:border-light-primary dark:focus:border-electric-blue"
            />
          </div>
          {filteredNetwork.length === 0 ? (
            <EmptyClean text={t('auditNoNetwork')} />
          ) : (
            <div className="rounded-xl border border-light-outline-variant/50 dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container overflow-x-auto">
              <table className="w-full text-left text-[12px]">
                <thead className="bg-light-surface-container-low dark:bg-dark-surface-container-low border-b border-light-outline-variant/40 dark:border-dark-outline-variant/60 text-light-on-surface-variant dark:text-dark-on-surface-variant font-mono uppercase text-[10px]">
                  <tr>
                    <th className="px-3 py-2">Method</th>
                    <th className="px-3 py-2">Status</th>
                    <th className="px-3 py-2">URL</th>
                    <th className="px-3 py-2 text-right">Time</th>
                    <th className="px-3 py-2 text-right">Payload</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-light-outline-variant/30 dark:divide-dark-outline-variant/50 font-mono">
                  {filteredNetwork.map((req, idx) => (
                    <tr key={`${req.url}-${idx}`}>
                      <td className="px-3 py-2 font-semibold">{req.method}</td>
                      <td className="px-3 py-2">
                        <span
                          className={`px-1.5 py-0.5 rounded text-[11px] font-semibold ${
                            req.status >= 200 && req.status < 300
                              ? 'bg-light-shield-green-bg dark:bg-shield-green-bg text-light-shield-green dark:text-shield-green'
                              : req.status >= 300 && req.status < 400
                              ? 'bg-amber-500/15 text-amber-700 dark:text-amber-300'
                              : 'bg-red-500/15 text-red-600 dark:text-red-400'
                          }`}
                        >
                          {req.status || 'ERR'}
                        </span>
                      </td>
                      <td className="px-3 py-2 max-w-[420px] truncate text-light-on-surface dark:text-dark-on-surface">
                        {req.url}
                      </td>
                      <td className="px-3 py-2 text-right tabular-nums text-light-on-surface-variant dark:text-dark-on-surface-variant">
                        {req.durationMs} ms
                      </td>
                      <td className="px-3 py-2 text-right tabular-nums text-light-on-surface-variant dark:text-dark-on-surface-variant">
                        {formatBytes(req.payloadBytes)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {section === 'performance' && (
        <div className="space-y-5">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            {[
              { label: 'DOMContentLoaded', val: `${auditReport.performance.domContentLoadedMs} ms` },
              { label: 'Load Event', val: `${auditReport.performance.loadMs} ms` },
              { label: 'DOM Nodes', val: String(auditReport.performance.domNodes) },
            ].map((m) => (
              <div
                key={m.label}
                className="rounded-xl border border-light-outline-variant/50 dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container p-4"
              >
                <div className="text-[11px] uppercase tracking-wider text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  {m.label}
                </div>
                <div className="text-[24px] font-bold font-display tabular-nums text-light-on-surface dark:text-dark-on-surface mt-1">
                  {m.val}
                </div>
              </div>
            ))}
          </div>

          <IssueList
            title={t('auditBlockingScripts')}
            items={auditReport.performance.blockingHeadScripts}
            cleanText={t('auditClean')}
          />

          <section className="space-y-2">
            <h3 className="text-[13px] font-semibold text-light-on-surface dark:text-dark-on-surface">
              {t('auditHeavyResources')} (&gt; 500 KB)
            </h3>
            {auditReport.performance.heavyResources.length === 0 ? (
              <EmptyClean text={t('auditClean')} />
            ) : (
              <div className="rounded-xl border border-light-outline-variant/50 dark:border-dark-outline-variant divide-y divide-light-outline-variant/40 dark:divide-dark-outline-variant/60 bg-light-surface-container-lowest dark:bg-dark-surface-container overflow-hidden">
                {auditReport.performance.heavyResources.map((r, i) => (
                  <div key={i} className="px-4 py-2.5 flex items-center justify-between gap-3 font-mono text-[12px]">
                    <span className="truncate">{r.name}</span>
                    <span className="shrink-0 text-amber-700 dark:text-amber-300 font-semibold tabular-nums">
                      {formatBytes(r.sizeBytes)} · {r.durationMs} ms
                    </span>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      )}

      {section === 'storage' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          {[
            { name: 'localStorage', data: auditReport.storage.localStorage },
            { name: 'sessionStorage', data: auditReport.storage.sessionStorage },
            { name: 'document.cookie', data: auditReport.storage.cookies },
          ].map((store) => (
            <div
              key={store.name}
              className="rounded-xl border border-light-outline-variant/50 dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container overflow-hidden flex flex-col"
            >
              <div className="px-4 py-3 border-b border-light-outline-variant/40 dark:border-dark-outline-variant/60 flex items-center justify-between">
                <h3 className="text-[13px] font-mono font-semibold">{store.name}</h3>
                <span className="text-[11px] font-mono text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
                  {store.data.count} · {formatBytes(store.data.totalBytes)}
                </span>
              </div>
              {store.data.items.length === 0 ? (
                <div className="px-4 py-6 text-[12px] text-light-on-surface-variant dark:text-dark-on-surface-variant text-center">
                  {t('auditEmptyStorage')}
                </div>
              ) : (
                <div className="divide-y divide-light-outline-variant/30 dark:divide-dark-outline-variant/50 max-h-[380px] overflow-y-auto">
                  {store.data.items.map((item, i) => (
                    <div key={`${item.key}-${i}`} className="px-4 py-2.5 space-y-0.5">
                      <div className="flex items-center justify-between gap-2 font-mono text-[12px]">
                        <span className="font-semibold text-light-primary dark:text-electric-blue truncate">
                          {item.key}
                        </span>
                        <span className="text-[10px] text-light-on-surface-variant dark:text-dark-on-surface-variant shrink-0 tabular-nums">
                          {formatBytes(item.sizeBytes)}
                        </span>
                      </div>
                      <div className="text-[11px] font-mono text-light-on-surface-variant dark:text-dark-on-surface-variant truncate">
                        {item.preview || '""'}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {section === 'seo' && (
        <div className="space-y-5">
          <div className="rounded-xl border border-light-outline-variant/50 dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container divide-y divide-light-outline-variant/40 dark:divide-dark-outline-variant/60">
            <div className="px-4 py-3 flex items-start justify-between gap-3">
              <div>
                <div className="text-[12px] font-mono font-semibold">&lt;title&gt; ({auditReport.seo.titleLength} chars)</div>
                <div className="text-[13px] text-light-on-surface-variant dark:text-dark-on-surface-variant mt-0.5">
                  {auditReport.seo.title || '—'}
                </div>
              </div>
              <span className={`text-[11px] font-semibold px-2 py-0.5 rounded ${auditReport.seo.titleOk ? 'bg-light-shield-green-bg text-light-shield-green dark:bg-shield-green-bg dark:text-shield-green' : 'bg-amber-500/15 text-amber-700 dark:text-amber-300'}`}>
                {auditReport.seo.titleOk ? 'OK (10–65)' : '10–65 rec.'}
              </span>
            </div>
            <div className="px-4 py-3 flex items-start justify-between gap-3">
              <div className="min-w-0">
                <div className="text-[12px] font-mono font-semibold">meta description</div>
                <div className="text-[13px] text-light-on-surface-variant dark:text-dark-on-surface-variant mt-0.5">
                  {auditReport.seo.metaDescription || '—'}
                </div>
              </div>
              <span className={`text-[11px] font-semibold px-2 py-0.5 rounded shrink-0 ${auditReport.seo.hasMetaDescription ? 'bg-light-shield-green-bg text-light-shield-green dark:bg-shield-green-bg dark:text-shield-green' : 'bg-amber-500/15 text-amber-700 dark:text-amber-300'}`}>
                {auditReport.seo.hasMetaDescription ? 'OK' : 'Missing'}
              </span>
            </div>
            <div className="px-4 py-3 flex items-start justify-between gap-3">
              <div>
                <div className="text-[12px] font-mono font-semibold">&lt;h1&gt; count: {auditReport.seo.h1Count}</div>
                <div className="text-[13px] text-light-on-surface-variant dark:text-dark-on-surface-variant mt-0.5">
                  {auditReport.seo.h1Texts.join(' · ') || '—'}
                </div>
              </div>
              <span className={`text-[11px] font-semibold px-2 py-0.5 rounded shrink-0 ${auditReport.seo.h1Count === 1 ? 'bg-light-shield-green-bg text-light-shield-green dark:bg-shield-green-bg dark:text-shield-green' : 'bg-amber-500/15 text-amber-700 dark:text-amber-300'}`}>
                {auditReport.seo.h1Count === 1 ? 'OK' : 'Rec: 1'}
              </span>
            </div>
            <div className="px-4 py-3 space-y-1 text-[12px] font-mono">
              <div><strong>og:title:</strong> {auditReport.seo.openGraph.title || '—'}</div>
              <div><strong>og:description:</strong> {auditReport.seo.openGraph.description || '—'}</div>
              <div><strong>og:image:</strong> {auditReport.seo.openGraph.image || '—'}</div>
            </div>
          </div>

          <IssueList
            title={t('auditMissingAlt')}
            items={auditReport.seo.imagesWithoutAlt}
            cleanText={t('auditClean')}
          />

          <section className="space-y-2">
            <h3 className="text-[13px] font-semibold text-light-on-surface dark:text-dark-on-surface">
              {t('auditWipTitle')}
            </h3>
            {auditReport.wipText.length === 0 ? (
              <EmptyClean text={t('auditClean')} />
            ) : (
              <div className="rounded-xl border border-light-outline-variant/50 dark:border-dark-outline-variant divide-y divide-light-outline-variant/40 dark:divide-dark-outline-variant/60 bg-light-surface-container-lowest dark:bg-dark-surface-container overflow-hidden">
                {auditReport.wipText.map((w, idx) => (
                  <div key={idx} className="px-4 py-2.5 flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <span className="text-[10px] font-mono font-semibold px-1.5 py-0.5 rounded bg-amber-500/15 text-amber-700 dark:text-amber-300 mr-2">
                        {w.token}
                      </span>
                      <span className="text-[13px] text-light-on-surface dark:text-dark-on-surface">
                        {w.snippet}
                      </span>
                    </div>
                    <span className="text-[11px] font-mono text-light-on-surface-variant dark:text-dark-on-surface-variant shrink-0">
                      {w.selector}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      )}
    </div>
  );
};
