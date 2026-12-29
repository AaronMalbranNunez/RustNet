import React, { useEffect, useMemo, useState } from 'react';
import { SearchHeader } from '../components/SearchHeader';
import { useBrowser } from '../context/BrowserContext';
import { WEB_RESULTS } from '../data/seedData';
import { evaluateSiteSafety } from '../utils/siteSafety';
import {
  detectKnownSites,
  fetchLiveGitHubResults,
  fetchLiveWikipediaResults,
  getSafeExternalHref,
  normalizeExternalUrl,
  type LiveSearchResult,
} from '../utils/webSearch';

const SafetyPill: React.FC<{ url: string; lang: string }> = ({ url, lang }) => {
  const res = evaluateSiteSafety(url);
  const label = lang === 'es' ? res.labelEs : res.labelEn;
  const styles =
    res.level === 'green'
      ? 'bg-emerald-500/12 text-emerald-600 dark:text-emerald-400 border-emerald-500/30'
      : res.level === 'yellow'
      ? 'bg-amber-500/12 text-amber-600 dark:text-amber-400 border-amber-500/30'
      : 'bg-red-500/12 text-red-600 dark:text-red-400 border-red-500/30';
  const dot =
    res.level === 'green' ? 'bg-emerald-500' : res.level === 'yellow' ? 'bg-amber-400' : 'bg-red-500';
  return (
    <span
      title={lang === 'es' ? res.summaryEs : res.summaryEn}
      className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full border text-[10px] font-sans font-semibold shrink-0 ${styles}`}
    >
      <span className={`w-1.5 h-1.5 rounded-full ${dot}`} aria-hidden="true" />
      <span>{label}</span>
    </span>
  );
};

export const SearchResultsView: React.FC = () => {
  const { activeTab, navigate, privacy, showToast, currentBlockedCount, siteSafetyEnabled, lang, t } = useBrowser();
  const q = (activeTab.query || 'rust programming language').trim();

  const [liveResults, setLiveResults] = useState<LiveSearchResult[]>([]);
  const [loadingLive, setLoadingLive] = useState(false);

  const directUrl = useMemo(() => normalizeExternalUrl(q), [q]);
  const matchedSites = useMemo(() => detectKnownSites(q), [q]);
  const primarySite = matchedSites[0] || null;
  const isRustQuery = useMemo(() => /\b(rust|cargo|crates|tokio|rustc|async|borrowing|ownership)\b/i.test(q), [q]);

  const localMatches = useMemo(() => {
    const terms = q
      .toLowerCase()
      .split(/\s+/)
      .filter((t) => t.length > 1);
    if (terms.length === 0) return [];
    return WEB_RESULTS.filter((item) => {
      const hay = `${item.title} ${item.snippet} ${item.displayUrl} ${item.keywords.join(' ')}`.toLowerCase();
      return terms.some((term) => hay.includes(term));
    });
  }, [q]);

  useEffect(() => {
    const controller = new AbortController();
    const searchTerm = primarySite && directUrl ? primarySite.name : q;
    if (!searchTerm) {
      setLiveResults([]);
      return;
    }

    setLoadingLive(true);
    const wantsGitHub = /\b(github|repo|code|rust|tokio|cargo|react|typescript|javascript|python|linux|open source)\b/i.test(
      searchTerm
    );

    const tasks: Promise<LiveSearchResult[]>[] = [
      fetchLiveWikipediaResults(searchTerm, lang, controller.signal).catch(() => []),
    ];
    if (wantsGitHub) {
      const ghQuery = searchTerm.replace(/\bgithub\b/gi, '').trim() || 'rust';
      tasks.push(fetchLiveGitHubResults(ghQuery, controller.signal).catch(() => []));
    }

    Promise.all(tasks)
      .then((groups) => {
        if (controller.signal.aborted) return;
        const merged: LiveSearchResult[] = [];
        const gh = groups[1] || [];
        const wiki = groups[0] || [];
        merged.push(...gh, ...wiki);
        setLiveResults(merged);
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoadingLive(false);
      });

    return () => controller.abort();
  }, [q, lang, primarySite, directUrl]);

  const totalCount =
    (directUrl ? 1 : 0) + matchedSites.length + liveResults.length + localMatches.length;

  const siteSearchUrl = primarySite
    ? (() => {
        const stripped = q
          .replace(new RegExp(`\\b${primarySite.name}\\b`, 'gi'), '')
          .replace(new RegExp(primarySite.domain, 'gi'), '')
          .trim();
        return stripped && !directUrl
          ? primarySite.searchTemplate.replace('{q}', encodeURIComponent(stripped))
          : primarySite.url;
      })()
    : null;

  const safeDirectHref = directUrl ? getSafeExternalHref(directUrl) : null;
  const googleFallbackUrl = `https://www.google.com/search?q=${encodeURIComponent(q)}`;

  return (
    <div className="min-h-[calc(100vh-84px)]">
      <SearchHeader activeTabRoute="search" />

      <div className="max-w-7xl mx-auto px-4 sm:px-8 py-6">
        {/* Meta Strip */}
        <div className="mb-5 flex flex-wrap items-center justify-between gap-2 text-[12px] text-light-on-surface-variant dark:text-dark-on-surface-variant">
          <span className="tabular-nums">
            {loadingLive ? (
              <>
                {t('searchingLive')} <strong className="text-light-on-surface dark:text-dark-on-surface">{q}</strong>…
              </>
            ) : (
              <>
                {t('showingResults')} ({totalCount}):{' '}
                <strong className="text-light-on-surface dark:text-dark-on-surface">{q}</strong>
              </>
            )}
          </span>
          <span className="inline-flex items-center gap-1.5 text-light-shield-green dark:text-shield-green font-medium tabular-nums">
            <span className="material-symbols-outlined text-[15px] icon-filled" aria-hidden="true">
              verified_user
            </span>
            {currentBlockedCount} {t('trackersStripped')}
          </span>
        </div>

        {/* 12-Col Layout: 7 Results / 5 Instant Answer */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Web Results */}
          <div className="lg:col-span-7 space-y-5">
            {/* Direct Website Card (for known sites like YouTube, GitHub, Reddit, etc. or typed domains) */}
            {(primarySite || safeDirectHref) && (
              <article className="p-6 rounded-2xl bg-light-surface-container-lowest/95 dark:bg-dark-surface-container/85 border-2 border-light-primary/45 dark:border-electric-blue/45 shadow-sm space-y-4">
                <div className="flex items-start gap-4">
                  <div
                    className={`w-12 h-12 rounded-xl border flex items-center justify-center shrink-0 ${
                      primarySite
                        ? primarySite.accentClass
                        : 'text-light-primary dark:text-electric-blue bg-light-primary/12 dark:bg-electric-blue/15 border-light-primary/30'
                    }`}
                  >
                    <span className="material-symbols-outlined text-[26px] icon-filled" aria-hidden="true">
                      {primarySite ? primarySite.icon : 'language'}
                    </span>
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 text-[12px] font-mono text-light-on-surface-variant dark:text-dark-on-surface-variant">
                      <span className="material-symbols-outlined text-[14px] text-light-shield-green dark:text-shield-green" aria-hidden="true">
                        lock
                      </span>
                      <span className="truncate">{primarySite ? primarySite.domain : safeDirectHref}</span>
                      {siteSafetyEnabled && (
                        <SafetyPill url={siteSearchUrl || safeDirectHref || ''} lang={lang} />
                      )}
                    </div>
                    <h2 className="text-[20px] font-bold font-headline text-light-on-surface dark:text-dark-on-surface mt-0.5">
                      {primarySite ? primarySite.name : new URL(safeDirectHref!).hostname}
                    </h2>
                    <p className="mt-1 text-[13px] leading-relaxed text-light-on-surface-variant dark:text-dark-on-surface-variant">
                      {primarySite
                        ? primarySite.description
                        : 'External website detected. Open it directly in a real browser tab (modern sites block embedding inside preview frames for security).'}
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2.5 pt-1">
                  <a
                    href={siteSearchUrl || safeDirectHref || '#'}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="h-9 px-4 rounded-lg bg-light-primary dark:bg-electric-blue text-white dark:text-dark-on-primary text-[13px] font-semibold inline-flex items-center gap-1.5 hover:brightness-110 transition-all"
                  >
                    <span className="material-symbols-outlined text-[16px]" aria-hidden="true">open_in_new</span>
                    {primarySite ? primarySite.name : t('openWebsite')}
                  </a>
                  {primarySite?.id === 'youtube' && (
                    <button
                      type="button"
                      onClick={() => navigate('videos', { query: q })}
                      className="h-9 px-4 rounded-lg bg-brand-pink/12 text-brand-pink border border-brand-pink/30 text-[13px] font-semibold inline-flex items-center gap-1.5 hover:bg-brand-pink/20 transition-colors cursor-pointer"
                    >
                      <span className="material-symbols-outlined text-[16px]" aria-hidden="true">play_circle</span>
                      {t('videoSearchHub')}
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => showToast(`${t('copyUrl')}: ${siteSearchUrl || safeDirectHref}`)}
                    className="h-9 px-3.5 rounded-lg bg-light-surface-container-low dark:bg-dark-surface-container-high border border-light-outline-variant/60 dark:border-dark-outline-variant text-[12px] font-medium text-light-on-surface dark:text-dark-on-surface cursor-pointer"
                  >
                    {t('copyUrl')}
                  </button>
                </div>
              </article>
            )}

            {/* Live Web Results (GitHub & Wikipedia) */}
            {liveResults.map((item) => {
              const href = getSafeExternalHref(item.url);
              if (!href) return null;
              return (
                <article
                  key={item.id}
                  className="p-5 rounded-xl bg-light-surface-container-lowest/85 dark:bg-dark-surface-container/70 border border-light-outline-variant/45 dark:border-dark-outline-variant/70 hover:border-light-primary/60 dark:hover:border-electric-blue/60 transition-colors"
                >
                  <div className="flex items-center justify-between gap-2 text-[12px] font-mono text-light-on-surface-variant dark:text-dark-on-surface-variant mb-1.5">
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="material-symbols-outlined text-[14px] text-light-shield-green dark:text-shield-green shrink-0" aria-hidden="true">
                        {item.source === 'github' ? 'code' : 'public'}
                      </span>
                      <span className="truncate">{item.displayUrl}</span>
                      {siteSafetyEnabled && <SafetyPill url={href} lang={lang} />}
                    </div>
                    {item.stars !== undefined && (
                      <span className="inline-flex items-center gap-1 text-[11px] font-sans font-semibold text-amber-600 dark:text-amber-400 shrink-0 tabular-nums">
                        <span className="material-symbols-outlined text-[13px] icon-filled" aria-hidden="true">star</span>
                        {item.stars.toLocaleString()}
                      </span>
                    )}
                  </div>
                  <a
                    href={href}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 text-left text-[18px] leading-[24px] font-semibold text-light-primary dark:text-electric-blue hover:underline"
                  >
                    <span>{item.title}</span>
                    <span className="material-symbols-outlined text-[15px] opacity-70 shrink-0" aria-hidden="true">
                      open_in_new
                    </span>
                  </a>
                  <p className="mt-1.5 text-[14px] leading-relaxed text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    {item.snippet}
                  </p>
                </article>
              );
            })}

            {/* Curated Rust / Reader Mode Matches */}
            {localMatches.map((item) => {
              const safeUrl = getSafeExternalHref(item.url);
              return (
                <article
                  key={item.id}
                  className="p-5 rounded-xl bg-light-surface-container-lowest/85 dark:bg-dark-surface-container/70 border border-light-outline-variant/45 dark:border-dark-outline-variant/70 hover:border-light-primary/60 dark:hover:border-electric-blue/60 transition-colors"
                >
                  <div className="flex items-center gap-2 text-[12px] font-mono text-light-on-surface-variant dark:text-dark-on-surface-variant mb-1.5">
                    <span className="material-symbols-outlined text-[14px] text-light-shield-green dark:text-shield-green" aria-hidden="true">
                      lock
                    </span>
                    <span className="truncate">{item.displayUrl}</span>
                    {siteSafetyEnabled && <SafetyPill url={item.url} lang={lang} />}
                  </div>
                  <button
                    type="button"
                    onClick={() => navigate(item.route || 'reader', { articleId: item.articleId || 'memory-safety' })}
                    className="text-left text-[18px] leading-[24px] font-semibold text-light-primary dark:text-electric-blue hover:underline cursor-pointer"
                  >
                    {item.title}
                  </button>
                  <p className="mt-1.5 text-[14px] leading-relaxed text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    {item.snippet}
                  </p>
                  <div className="mt-3 flex flex-wrap items-center gap-4 text-[12px]">
                    <button
                      type="button"
                      onClick={() => navigate('reader', { articleId: item.articleId || 'memory-safety' })}
                      className="inline-flex items-center gap-1 font-medium text-light-primary dark:text-electric-blue hover:underline cursor-pointer"
                    >
                      <span className="material-symbols-outlined text-[15px]" aria-hidden="true">auto_stories</span>
                      {t('openInReader')}
                    </button>
                    {safeUrl && (
                      <a
                        href={safeUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 font-medium text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-on-surface dark:hover:text-dark-on-surface"
                      >
                        <span className="material-symbols-outlined text-[14px]" aria-hidden="true">open_in_new</span>
                        {t('openSite')}
                      </a>
                    )}
                    <button
                      type="button"
                      onClick={() => showToast(`${t('copyLink')}: ${item.url}`)}
                      className="inline-flex items-center gap-1 font-medium text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-on-surface dark:hover:text-dark-on-surface cursor-pointer"
                    >
                      <span className="material-symbols-outlined text-[14px]" aria-hidden="true">link</span>
                      {t('copyLink')}
                    </button>
                  </div>
                </article>
              );
            })}

            {/* Always offer wider web search */}
            <div className="p-4 rounded-xl bg-light-surface-container-low/80 dark:bg-dark-surface-container-low/80 border border-light-outline-variant/40 dark:border-dark-outline-variant/60 flex flex-wrap items-center justify-between gap-3">
              <span className="text-[13px] text-light-on-surface-variant dark:text-dark-on-surface-variant">
                {t('needBroaderResults')} <strong className="text-light-on-surface dark:text-dark-on-surface">{q}</strong>?
              </span>
              <div className="flex flex-wrap gap-2">
                <a
                  href={`https://www.youtube.com/results?search_query=${encodeURIComponent(q)}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="h-8 px-3 rounded-lg bg-brand-pink/12 text-brand-pink text-[12px] font-semibold inline-flex items-center gap-1 hover:bg-brand-pink/20 transition-colors"
                >
                  <span className="material-symbols-outlined text-[14px]" aria-hidden="true">play_circle</span>
                  YouTube
                </a>
                <a
                  href={googleFallbackUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="h-8 px-3 rounded-lg bg-light-primary dark:bg-electric-blue text-white dark:text-dark-on-primary text-[12px] font-semibold inline-flex items-center gap-1 hover:brightness-110 transition-all"
                >
                  <span className="material-symbols-outlined text-[14px]" aria-hidden="true">open_in_new</span>
                  {t('searchOnGoogle')}
                </a>
              </div>
            </div>
          </div>

          {/* Right Sidebar: Instant Answer Card */}
          <aside className="lg:col-span-5 space-y-4">
            {privacy.privateInstantAnswers ? (
              primarySite ? (
                <div className="p-6 rounded-2xl bg-light-surface-container-lowest/90 dark:bg-dark-surface-container/80 backdrop-blur-xl border border-light-outline-variant/60 dark:border-dark-outline-variant shadow-sm space-y-4">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <div className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-brand-purple mb-1">
                        <span className="material-symbols-outlined text-[14px] icon-filled" aria-hidden="true">
                          bolt
                        </span>
                        {t('quickLaunch')}
                      </div>
                      <h2 className="text-[22px] font-bold font-headline text-light-on-surface dark:text-dark-on-surface">
                        {primarySite.name}
                      </h2>
                      <p className="text-[12px] font-mono text-light-on-surface-variant dark:text-dark-on-surface-variant">
                        {primarySite.domain}
                      </p>
                    </div>
                    <div className={`w-11 h-11 rounded-xl border flex items-center justify-center shrink-0 ${primarySite.accentClass}`}>
                      <span className="material-symbols-outlined text-[24px] icon-filled" aria-hidden="true">
                        {primarySite.icon}
                      </span>
                    </div>
                  </div>
                  <p className="text-[14px] leading-relaxed text-light-on-surface dark:text-dark-on-surface">
                    {primarySite.description}
                  </p>
                  <div className="flex flex-wrap gap-2.5 pt-1">
                    <a
                      href={primarySite.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="h-9 px-4 rounded-lg bg-light-primary dark:bg-electric-blue text-white dark:text-dark-on-primary text-[13px] font-semibold inline-flex items-center gap-1.5 hover:brightness-110 transition-all"
                    >
                      <span className="material-symbols-outlined text-[16px]" aria-hidden="true">open_in_new</span>
                      {primarySite.name}
                    </a>
                    {primarySite.id === 'youtube' && (
                      <a
                        href="https://www.youtube.com/feed/trending"
                        target="_blank"
                        rel="noopener noreferrer"
                        className="h-9 px-4 rounded-lg bg-light-surface-container-low dark:bg-dark-surface-container-high border border-light-outline-variant/60 dark:border-dark-outline-variant text-[13px] font-medium text-light-on-surface dark:text-dark-on-surface inline-flex items-center gap-1"
                      >
                        {t('trending')}
                      </a>
                    )}
                  </div>
                </div>
              ) : isRustQuery ? (
                <div className="p-6 rounded-2xl bg-light-surface-container-lowest/90 dark:bg-dark-surface-container/80 backdrop-blur-xl border border-light-outline-variant/60 dark:border-dark-outline-variant shadow-sm space-y-4">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <div className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-brand-purple mb-1">
                        <span className="material-symbols-outlined text-[14px] icon-filled" aria-hidden="true">
                          bolt
                        </span>
                        {t('instantAnswer')}
                      </div>
                      <h2 className="text-[22px] font-bold font-headline text-light-on-surface dark:text-dark-on-surface">
                        Rust Language
                      </h2>
                      <p className="text-[12px] text-light-on-surface-variant dark:text-dark-on-surface-variant">
                        Multi-paradigm systems programming language
                      </p>
                    </div>
                    <div className="w-11 h-11 rounded-xl bg-light-primary/12 dark:bg-electric-blue/15 text-light-primary dark:text-electric-blue flex items-center justify-center shrink-0">
                      <span className="material-symbols-outlined text-[24px]" aria-hidden="true">memory</span>
                    </div>
                  </div>

                  <p className="text-[14px] leading-relaxed text-light-on-surface dark:text-dark-on-surface">
                    Rust emphasizes performance, type safety, and concurrency without a garbage collector. Its borrow checker guarantees memory safety at compile time across threads and async runtimes.
                  </p>

                  <dl className="grid grid-cols-2 gap-3 pt-2 border-t border-light-outline-variant/40 dark:border-dark-outline-variant/60 text-[12px]">
                    <div>
                      <dt className="text-light-on-surface-variant dark:text-dark-on-surface-variant">{t('stableRelease')}</dt>
                      <dd className="font-mono font-semibold text-light-on-surface dark:text-dark-on-surface mt-0.5 tabular-nums">1.84.0</dd>
                    </div>
                    <div>
                      <dt className="text-light-on-surface-variant dark:text-dark-on-surface-variant">{t('licenseLabel')}</dt>
                      <dd className="font-medium text-light-on-surface dark:text-dark-on-surface mt-0.5">MIT / Apache-2.0</dd>
                    </div>
                    <div>
                      <dt className="text-light-on-surface-variant dark:text-dark-on-surface-variant">{t('designedBy')}</dt>
                      <dd className="font-medium text-light-on-surface dark:text-dark-on-surface mt-0.5">Graydon Hoare</dd>
                    </div>
                    <div>
                      <dt className="text-light-on-surface-variant dark:text-dark-on-surface-variant">{t('packageTool')}</dt>
                      <dd className="font-mono font-semibold text-light-on-surface dark:text-dark-on-surface mt-0.5">Cargo</dd>
                    </div>
                  </dl>

                  <div className="pt-2 flex flex-wrap gap-2.5">
                    <button
                      type="button"
                      onClick={() => navigate('reader', { articleId: 'memory-safety' })}
                      className="h-9 px-4 rounded-lg bg-light-primary dark:bg-electric-blue text-white dark:text-dark-on-primary text-[13px] font-semibold hover:brightness-110 transition-all cursor-pointer"
                    >
                      {t('readDocs')}
                    </button>
                    <a
                      href="https://play.rust-lang.org/"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="h-9 px-4 rounded-lg bg-light-surface-container-low dark:bg-dark-surface-container-high border border-light-outline-variant/60 dark:border-dark-outline-variant text-[13px] font-medium text-light-on-surface dark:text-dark-on-surface hover:border-light-primary dark:hover:border-electric-blue transition-colors inline-flex items-center gap-1"
                    >
                      {t('rustPlayground')}
                      <span className="material-symbols-outlined text-[14px]" aria-hidden="true">open_in_new</span>
                    </a>
                  </div>
                </div>
              ) : liveResults.find((r) => r.source === 'wikipedia') ? (
                (() => {
                  const topWiki = liveResults.find((r) => r.source === 'wikipedia')!;
                  return (
                    <div className="p-6 rounded-2xl bg-light-surface-container-lowest/90 dark:bg-dark-surface-container/80 backdrop-blur-xl border border-light-outline-variant/60 dark:border-dark-outline-variant shadow-sm space-y-4">
                      <div>
                        <div className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-brand-purple mb-1">
                          <span className="material-symbols-outlined text-[14px] icon-filled" aria-hidden="true">
                            public
                          </span>
                          {t('wikiSummary')}
                        </div>
                        <h2 className="text-[20px] font-bold font-headline text-light-on-surface dark:text-dark-on-surface">
                          {topWiki.title}
                        </h2>
                      </div>
                      <p className="text-[14px] leading-relaxed text-light-on-surface dark:text-dark-on-surface">
                        {topWiki.snippet}
                      </p>
                      <a
                        href={getSafeExternalHref(topWiki.url) || '#'}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="h-9 px-4 rounded-lg bg-light-primary dark:bg-electric-blue text-white dark:text-dark-on-primary text-[13px] font-semibold inline-flex items-center gap-1.5 hover:brightness-110 transition-all"
                      >
                        <span className="material-symbols-outlined text-[16px]" aria-hidden="true">open_in_new</span>
                        {t('readOnWiki')}
                      </a>
                    </div>
                  );
                })()
              ) : null
            ) : (
              <div className="p-5 rounded-xl bg-light-surface-container-lowest/70 dark:bg-dark-surface-container/60 border border-light-outline-variant/50 dark:border-dark-outline-variant/60 text-[13px] text-light-on-surface-variant dark:text-dark-on-surface-variant">
                {t('instantOffMsg')}{' '}
                <button
                  type="button"
                  onClick={() => navigate('settings-privacy')}
                  className="text-light-primary dark:text-electric-blue hover:underline font-medium cursor-pointer"
                >
                  {t('enableBtn')}
                </button>
              </div>
            )}

            {/* Quick tip */}
            <div className="p-4 rounded-xl bg-light-surface-container-low/80 dark:bg-dark-surface-container-low/80 border border-light-outline-variant/40 dark:border-dark-outline-variant/50 flex items-center justify-between gap-3">
              <div className="text-[12px] text-light-on-surface-variant dark:text-dark-on-surface-variant">
                <span className="font-mono font-semibold text-brand-purple">youtube.com</span> · {t('openWebsite')}
              </div>
              <button
                type="button"
                onClick={() => navigate('settings-bangs')}
                className="text-[12px] font-semibold text-light-primary dark:text-electric-blue hover:underline whitespace-nowrap shrink-0 cursor-pointer"
              >
                {t('allBangs')}
              </button>
            </div>
          </aside>
        </div>
      </div>
    </div>
  );
};
