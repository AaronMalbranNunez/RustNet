import React, { useEffect, useMemo, useState } from 'react';
import { SearchHeader } from '../components/SearchHeader';
import { MediaImage } from '../components/ShaderMeshArt';
import { useBrowser } from '../context/BrowserContext';
import { MEDIA_ASSETS, VIDEO_RESULTS } from '../data/seedData';
import type { VideoItem } from '../types/rustnet';
import { buildYouTubeSearchUrl, extractYouTubeVideoId } from '../utils/webSearch';

type DurationFilter = 'all' | 'short' | 'medium' | 'long';

const FILTERS: { id: DurationFilter; label: string }[] = [
  { id: 'all', label: 'All lengths' },
  { id: 'short', label: 'Under 10 min' },
  { id: 'medium', label: '10–30 min' },
  { id: 'long', label: '30+ min' },
];

export const VideoSearchView: React.FC = () => {
  const { activeTab } = useBrowser();
  const [durationFilter, setDurationFilter] = useState<DurationFilter>('all');
  const [previewVideo, setPreviewVideo] = useState<VideoItem | null>(null);
  const [embedVideoId, setEmbedVideoId] = useState<string | null>(null);
  const [urlInput, setUrlInput] = useState('');

  const query = (activeTab.query || 'youtube').trim();
  const isGenericQuery = !query || /^(youtube|rust programming language|videos?)$/i.test(query);
  const queryVideoId = useMemo(() => extractYouTubeVideoId(query), [query]);

  useEffect(() => {
    if (queryVideoId) {
      setEmbedVideoId(queryVideoId);
      setPreviewVideo(null);
    }
  }, [queryVideoId]);

  const filteredVideos = useMemo(() => {
    let list = VIDEO_RESULTS;
    switch (durationFilter) {
      case 'short':
        list = list.filter((v) => v.durationMinutes < 10);
        break;
      case 'medium':
        list = list.filter((v) => v.durationMinutes >= 10 && v.durationMinutes <= 30);
        break;
      case 'long':
        list = list.filter((v) => v.durationMinutes > 30);
        break;
      default:
        break;
    }

    if (!isGenericQuery && !queryVideoId) {
      const terms = query
        .toLowerCase()
        .split(/\s+/)
        .filter((t) => t.length > 1 && t !== 'youtube');
      if (terms.length > 0) {
        const matched = list.filter((v) =>
          terms.some((t) => `${v.title} ${v.channel} ${v.summary}`.toLowerCase().includes(t))
        );
        if (matched.length > 0) return matched;
      }
    }
    return list;
  }, [durationFilter, query, isGenericQuery, queryVideoId]);

  useEffect(() => {
    if (!previewVideo && !embedVideoId) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setPreviewVideo(null);
        setEmbedVideoId(null);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [previewVideo, embedVideoId]);

  const handlePlayUrl = (e: React.FormEvent) => {
    e.preventDefault();
    const id = extractYouTubeVideoId(urlInput);
    if (id) {
      setEmbedVideoId(id);
      setPreviewVideo(null);
      setUrlInput('');
    }
  };

  const ytSearchHref = isGenericQuery || queryVideoId ? 'https://www.youtube.com' : buildYouTubeSearchUrl(query);

  return (
    <div className="min-h-[calc(100vh-84px)]">
      <SearchHeader activeTabRoute="videos" />

      <div className="max-w-7xl mx-auto px-4 sm:px-8 py-6 space-y-6">
        {/* Real YouTube Launcher & Direct Video Player Bar */}
        <section className="p-5 rounded-2xl bg-light-surface-container-lowest/90 dark:bg-dark-surface-container/80 border border-brand-pink/35 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex items-start gap-3.5 min-w-0">
            <div className="w-11 h-11 rounded-xl bg-brand-pink/15 text-brand-pink flex items-center justify-center shrink-0">
              <span className="material-symbols-outlined text-[26px] icon-filled" aria-hidden="true">
                play_circle
              </span>
            </div>
            <div className="min-w-0">
              <h2 className="text-[16px] font-bold font-headline text-light-on-surface dark:text-dark-on-surface">
                {isGenericQuery || queryVideoId
                  ? 'YouTube Direct Access'
                  : `YouTube results for "${query}"`}
              </h2>
              <p className="text-[12px] text-light-on-surface-variant dark:text-dark-on-surface-variant mt-0.5">
                Open YouTube in a real tab, or paste any YouTube video URL to play it right here with privacy-enhanced mode.
              </p>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 shrink-0">
            <form onSubmit={handlePlayUrl} className="flex items-center gap-2">
              <input
                type="text"
                value={urlInput}
                onChange={(e) => setUrlInput(e.target.value)}
                placeholder="Paste youtube.com/watch?v=... link"
                aria-label="Paste YouTube video link"
                className="h-9 px-3 rounded-lg bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant/60 dark:border-dark-outline-variant text-[12px] font-mono text-light-on-surface dark:text-dark-on-surface w-full sm:w-56 focus:outline-none focus:border-brand-pink"
              />
              <button
                type="submit"
                disabled={!extractYouTubeVideoId(urlInput)}
                className="h-9 px-3 rounded-lg bg-light-surface-container-high dark:bg-dark-surface-container-high text-[12px] font-semibold text-light-on-surface dark:text-dark-on-surface disabled:opacity-40 cursor-pointer disabled:cursor-default whitespace-nowrap"
              >
                Play
              </button>
            </form>

            <a
              href={ytSearchHref}
              target="_blank"
              rel="noopener noreferrer"
              className="h-9 px-4 rounded-lg bg-brand-pink text-white text-[13px] font-semibold inline-flex items-center justify-center gap-1.5 hover:brightness-110 transition-all whitespace-nowrap"
            >
              <span className="material-symbols-outlined text-[16px]" aria-hidden="true">open_in_new</span>
              {isGenericQuery || queryVideoId ? 'Open YouTube' : 'Open on YouTube'}
            </a>
          </div>
        </section>

        {/* Duration Filter Buttons */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            {FILTERS.map((f) => {
              const active = f.id === durationFilter;
              return (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setDurationFilter(f.id)}
                  className={`h-8 px-3.5 rounded-full text-[12px] font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                    active
                      ? 'bg-light-primary dark:bg-electric-blue text-white dark:text-dark-on-primary'
                      : 'bg-light-surface-container-lowest/80 dark:bg-dark-surface-container/75 border border-light-outline-variant/60 dark:border-dark-outline-variant text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-on-surface dark:hover:text-dark-on-surface'
                  }`}
                >
                  {f.label}
                </button>
              );
            })}
          </div>
          <span className="text-[12px] text-light-shield-green dark:text-shield-green font-medium tabular-nums">
            {filteredVideos.length} curated videos · Ad-free privacy proxy
          </span>
        </div>

        {/* 3-Column Video Card Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filteredVideos.map((video) => (
            <button
              key={video.id}
              type="button"
              onClick={() => {
                setEmbedVideoId(null);
                setPreviewVideo(video);
              }}
              className="group text-left rounded-xl overflow-hidden bg-light-surface-container-lowest/85 dark:bg-dark-surface-container/75 border border-light-outline-variant/50 dark:border-dark-outline-variant/70 hover:border-light-primary dark:hover:border-electric-blue transition-all cursor-pointer flex flex-col"
            >
              <div className="relative aspect-video overflow-hidden bg-black">
                <MediaImage
                  asset={MEDIA_ASSETS[video.mediaKey]}
                  altOverride={video.alt}
                  className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-300"
                />
                <div className="absolute inset-0 bg-black/20 group-hover:bg-black/10 transition-colors flex items-center justify-center">
                  <div className="w-12 h-12 rounded-full bg-black/65 backdrop-blur-sm text-white flex items-center justify-center group-hover:scale-110 transition-transform">
                    <span className="material-symbols-outlined text-[28px] icon-filled" aria-hidden="true">
                      play_arrow
                    </span>
                  </div>
                </div>
                <span className="absolute bottom-2 right-2 px-2 py-0.5 rounded bg-black/80 text-white text-[11px] font-mono font-semibold tabular-nums">
                  {video.duration}
                </span>
              </div>

              <div className="p-4 flex-1 flex flex-col justify-between gap-2">
                <h2 className="text-[15px] leading-snug font-semibold text-light-on-surface dark:text-dark-on-surface group-hover:text-light-primary dark:group-hover:text-electric-blue transition-colors line-clamp-2">
                  {video.title}
                </h2>
                <div className="text-[12px] text-light-on-surface-variant dark:text-dark-on-surface-variant flex items-center justify-between gap-2">
                  <span className="font-medium truncate">{video.channel}</span>
                  <span className="px-1.5 py-0.5 rounded bg-light-surface-container-high dark:bg-dark-surface-container-high text-[10px] font-semibold shrink-0">
                    {video.platform}
                  </span>
                </div>
                <div className="text-[12px] text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
                  {video.views} · {video.age}
                </div>
              </div>
            </button>
          ))}
        </div>
      </div>

      {/* Real Embedded YouTube Player Modal (youtube-nocookie.com) */}
      {embedVideoId && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="YouTube Privacy Player"
          className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md flex items-center justify-center p-4"
          onClick={() => setEmbedVideoId(null)}
        >
          <div
            className="w-full max-w-4xl bg-light-surface-container-lowest dark:bg-dark-surface-container rounded-2xl border border-light-outline-variant/60 dark:border-dark-outline-variant overflow-hidden shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="relative aspect-video bg-black">
              <iframe
                src={`https://www.youtube-nocookie.com/embed/${embedVideoId}?rel=0&modestbranding=1`}
                title="YouTube video player"
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                allowFullScreen
                className="w-full h-full border-0"
              />
            </div>
            <div className="p-4 flex flex-wrap items-center justify-between gap-3">
              <span className="inline-flex items-center gap-1.5 text-[12px] font-medium text-light-shield-green dark:text-shield-green">
                <span className="material-symbols-outlined text-[15px] icon-filled" aria-hidden="true">verified_user</span>
                Playing via youtube-nocookie.com
              </span>
              <div className="flex items-center gap-2">
                <a
                  href={`https://www.youtube.com/watch?v=${embedVideoId}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="h-9 px-4 rounded-lg bg-brand-pink text-white text-[13px] font-semibold inline-flex items-center gap-1.5"
                >
                  <span className="material-symbols-outlined text-[15px]" aria-hidden="true">open_in_new</span>
                  Watch on YouTube
                </a>
                <button
                  type="button"
                  onClick={() => setEmbedVideoId(null)}
                  className="h-9 px-4 rounded-lg bg-light-surface-container-high dark:bg-dark-surface-container-high text-[13px] font-semibold text-light-on-surface dark:text-dark-on-surface cursor-pointer"
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Curated Video Preview Modal */}
      {previewVideo && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={previewVideo.title}
          className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md flex items-center justify-center p-4"
          onClick={() => setPreviewVideo(null)}
        >
          <div
            className="w-full max-w-3xl bg-light-surface-container-lowest dark:bg-dark-surface-container rounded-2xl border border-light-outline-variant/60 dark:border-dark-outline-variant overflow-hidden shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="relative aspect-video bg-black overflow-hidden">
              <MediaImage
                asset={MEDIA_ASSETS[previewVideo.mediaKey]}
                altOverride={previewVideo.alt}
                className="w-full h-full object-cover opacity-80"
              />
              <div className="absolute inset-0 flex flex-col items-center justify-center bg-black/35 text-white p-4 text-center">
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-shield-green-bg/90 border border-shield-green-border text-shield-green text-[12px] font-semibold mb-3">
                  <span className="material-symbols-outlined text-[15px] icon-filled" aria-hidden="true">
                    verified_user
                  </span>
                  Privacy-Proxied Preview · Cookies &amp; Ads Blocked
                </span>
                <a
                  href={buildYouTubeSearchUrl(`${previewVideo.title} ${previewVideo.channel}`)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="px-5 py-2.5 rounded-full bg-brand-pink text-white text-[13px] font-semibold inline-flex items-center gap-2 hover:brightness-110 transition-all shadow-lg"
                >
                  <span className="material-symbols-outlined text-[20px] icon-filled" aria-hidden="true">
                    play_arrow
                  </span>
                  Find &amp; Watch on YouTube
                </a>
              </div>
              <button
                type="button"
                onClick={() => setPreviewVideo(null)}
                aria-label="Close preview"
                className="absolute top-3 right-3 w-9 h-9 rounded-full bg-black/60 text-white flex items-center justify-center hover:bg-black/80 cursor-pointer"
              >
                <span className="material-symbols-outlined text-[20px]" aria-hidden="true">close</span>
              </button>
            </div>
            <div className="p-6 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-[20px] font-bold font-headline text-light-on-surface dark:text-dark-on-surface">
                  {previewVideo.title}
                </h3>
                <span className="text-[12px] font-mono text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
                  {previewVideo.duration}
                </span>
              </div>
              <div className="text-[13px] text-light-on-surface-variant dark:text-dark-on-surface-variant">
                {previewVideo.channel} · {previewVideo.platform} · {previewVideo.views} · {previewVideo.age}
              </div>
              <p className="text-[14px] leading-relaxed text-light-on-surface dark:text-dark-on-surface">
                {previewVideo.summary}
              </p>
              <div className="pt-2 flex justify-end gap-2">
                <a
                  href={buildYouTubeSearchUrl(`${previewVideo.title} ${previewVideo.channel}`)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="h-9 px-4 rounded-lg bg-brand-pink text-white text-[13px] font-semibold inline-flex items-center gap-1.5"
                >
                  <span className="material-symbols-outlined text-[15px]" aria-hidden="true">open_in_new</span>
                  Open on YouTube
                </a>
                <button
                  type="button"
                  onClick={() => setPreviewVideo(null)}
                  className="h-9 px-5 rounded-lg bg-light-primary dark:bg-electric-blue text-white dark:text-dark-on-primary text-[13px] font-semibold cursor-pointer"
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
