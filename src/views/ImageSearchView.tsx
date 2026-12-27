import React, { useEffect, useMemo, useState } from 'react';
import { SearchHeader } from '../components/SearchHeader';
import { MediaImage } from '../components/ShaderMeshArt';
import { useBrowser } from '../context/BrowserContext';
import { IMAGE_GALLERY } from '../data/seedData';
import type { MediaAsset } from '../types/rustnet';

export const ImageSearchView: React.FC = () => {
  const { countryFilter, dateFilter, showToast } = useBrowser();
  const [selected, setSelected] = useState<MediaAsset | null>(null);

  const filteredImages = useMemo(() => {
    const matches = IMAGE_GALLERY.filter((img) => {
      const regionOk = countryFilter === 'Global' || img.region.includes(countryFilter);
      const dateOk = dateFilter === 'Any time' || img.recency === dateFilter;
      return regionOk && dateOk;
    });
    return matches.length > 0 ? matches : IMAGE_GALLERY;
  }, [countryFilter, dateFilter]);

  useEffect(() => {
    if (!selected) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setSelected(null);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [selected]);

  const relatedImages = useMemo(() => {
    if (!selected) return [];
    return IMAGE_GALLERY.filter((i) => i.id !== selected.id).slice(0, 4);
  }, [selected]);

  return (
    <div className="min-h-[calc(100vh-84px)]">
      <SearchHeader activeTabRoute="images" />

      <div className="max-w-7xl mx-auto px-4 sm:px-8 py-6">
        <div className="mb-5 flex flex-wrap items-center justify-between gap-2 text-[12px] text-light-on-surface-variant dark:text-dark-on-surface-variant">
          <span className="tabular-nums">
            Showing {filteredImages.length} high-resolution images · Click any artwork to open the Lightbox viewer
          </span>
          <span className="text-light-shield-green dark:text-shield-green font-medium">
            Proxy-cached · Zero external referrer headers
          </span>
        </div>

        {/* 4-Column Responsive Masonry Grid */}
        <div className="columns-1 sm:columns-2 lg:columns-4 gap-4 space-y-4">
          {filteredImages.map((img) => (
            <button
              key={img.id}
              type="button"
              onClick={() => setSelected(img)}
              className="group block w-full break-inside-avoid rounded-xl overflow-hidden bg-light-surface-container-lowest dark:bg-dark-surface-container border border-light-outline-variant/50 dark:border-dark-outline-variant/70 hover:border-light-primary dark:hover:border-electric-blue text-left transition-all cursor-pointer"
            >
              <div className="relative overflow-hidden">
                <MediaImage
                  asset={img}
                  className={`w-full object-cover transition-transform duration-300 group-hover:scale-[1.03] ${
                    img.isShaderMesh ? 'aspect-square' : 'h-auto'
                  }`}
                />
                <span className="opacity-0 group-hover:opacity-100 transition-opacity absolute bottom-2 right-2 px-2 py-0.5 rounded bg-black/70 text-white text-[11px] font-mono tabular-nums">
                  {img.dims}
                </span>
              </div>
              <div className="p-3">
                <div className="text-[13px] font-semibold text-light-on-surface dark:text-dark-on-surface truncate">
                  {img.shortTitle}
                </div>
                <div className="text-[11px] font-mono text-light-on-surface-variant dark:text-dark-on-surface-variant truncate mt-0.5">
                  {img.domain}
                </div>
              </div>
            </button>
          ))}
        </div>
      </div>

      {/* Modal Lightbox Viewer */}
      {selected && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={selected.title}
          className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md flex items-center justify-center p-4"
          onClick={() => setSelected(null)}
        >
          <div
            className="w-full max-w-5xl max-h-[90vh] bg-light-surface-container-lowest dark:bg-dark-surface-container rounded-2xl border border-light-outline-variant/60 dark:border-dark-outline-variant shadow-2xl overflow-hidden grid grid-cols-1 lg:grid-cols-12"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Preview Image */}
            <div className="lg:col-span-8 bg-[#070A12] flex items-center justify-center max-h-[55vh] lg:max-h-[85vh] overflow-hidden">
              <MediaImage
                asset={selected}
                className={selected.isShaderMesh ? 'w-full h-full min-h-[340px]' : 'w-full h-full object-contain max-h-[80vh]'}
              />
            </div>

            {/* Metadata + Related */}
            <div className="lg:col-span-4 p-5 flex flex-col justify-between gap-5 overflow-y-auto">
              <div className="space-y-4">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h2 className="text-[18px] font-semibold font-headline text-light-on-surface dark:text-dark-on-surface leading-snug">
                      {selected.title}
                    </h2>
                    <p className="text-[12px] font-mono text-light-on-surface-variant dark:text-dark-on-surface-variant mt-1">
                      {selected.domain} · {selected.dims}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setSelected(null)}
                    aria-label="Close lightbox"
                    className="w-8 h-8 rounded-lg flex items-center justify-center text-light-on-surface-variant dark:text-dark-on-surface-variant hover:bg-light-surface-container-high dark:hover:bg-dark-surface-container-high shrink-0 cursor-pointer"
                  >
                    <span className="material-symbols-outlined text-[20px]" aria-hidden="true">close</span>
                  </button>
                </div>

                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => showToast(`Opened ${selected.domain} privately (referrer stripped)`)}
                    className="h-9 px-4 rounded-lg bg-light-primary dark:bg-electric-blue text-white dark:text-dark-on-primary text-[13px] font-semibold hover:brightness-110 transition-all cursor-pointer"
                  >
                    Visit Source
                  </button>
                  <button
                    type="button"
                    onClick={() => showToast(`Saved "${selected.shortTitle}" metadata locally`)}
                    className="h-9 px-3.5 rounded-lg bg-light-surface-container-low dark:bg-dark-surface-container-high border border-light-outline-variant/60 dark:border-dark-outline-variant text-[13px] font-medium text-light-on-surface dark:text-dark-on-surface cursor-pointer"
                  >
                    Copy Info
                  </button>
                </div>

                {/* Related Images */}
                <div className="pt-3 border-t border-light-outline-variant/40 dark:border-dark-outline-variant/60">
                  <h3 className="text-[12px] font-semibold uppercase tracking-wider text-light-on-surface-variant dark:text-dark-on-surface-variant mb-3">
                    Related Images
                  </h3>
                  <div className="grid grid-cols-2 gap-2.5">
                    {relatedImages.map((rel) => (
                      <button
                        key={rel.id}
                        type="button"
                        onClick={() => setSelected(rel)}
                        className="group rounded-lg overflow-hidden border border-light-outline-variant/40 dark:border-dark-outline-variant/60 hover:border-light-primary dark:hover:border-electric-blue transition-colors text-left cursor-pointer"
                      >
                        <MediaImage asset={rel} className="w-full h-20 object-cover" />
                        <div className="px-2 py-1 text-[11px] font-medium text-light-on-surface dark:text-dark-on-surface truncate">
                          {rel.shortTitle}
                        </div>
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
