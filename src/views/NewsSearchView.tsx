import React from 'react';
import { SearchHeader } from '../components/SearchHeader';
import { MediaImage } from '../components/ShaderMeshArt';
import { useBrowser } from '../context/BrowserContext';
import { MEDIA_ASSETS, NEWS_STORIES, TRENDING_TOPICS } from '../data/seedData';

export const NewsSearchView: React.FC = () => {
  const { navigate, t } = useBrowser();
  const featured = NEWS_STORIES.find((n) => n.featured) || NEWS_STORIES[0];
  const rest = NEWS_STORIES.filter((n) => n.id !== featured.id);

  return (
    <div className="min-h-[calc(100vh-84px)]">
      <SearchHeader activeTabRoute="news" />

      <div className="max-w-7xl mx-auto px-4 sm:px-8 py-6">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Stories Column */}
          <div className="lg:col-span-8 space-y-5">
            {/* Featured Story */}
            <article
              onClick={() => navigate('reader', { articleId: featured.articleId })}
              className="group cursor-pointer rounded-2xl overflow-hidden bg-light-surface-container-lowest/90 dark:bg-dark-surface-container/80 border border-light-outline-variant/50 dark:border-dark-outline-variant/70 hover:border-light-primary/60 dark:hover:border-electric-blue/60 transition-colors grid grid-cols-1 md:grid-cols-12"
            >
              <div className="md:col-span-5 min-h-[220px] overflow-hidden">
                <MediaImage
                  asset={MEDIA_ASSETS[featured.mediaKey]}
                  altOverride={featured.alt}
                  className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-300"
                />
              </div>
              <div className="md:col-span-7 p-6 flex flex-col justify-between gap-4">
                <div>
                  <div className="flex items-center gap-2 text-[12px] mb-2">
                    <span className="px-2 py-0.5 rounded bg-light-primary/12 dark:bg-electric-blue/15 text-light-primary dark:text-electric-blue font-semibold">
                      {t('topStory')}
                    </span>
                    <span className="font-semibold text-light-on-surface dark:text-dark-on-surface">
                      {featured.source}
                    </span>
                    <span className="text-light-on-surface-variant dark:text-dark-on-surface-variant">
                      · {featured.timeAgo}
                    </span>
                  </div>
                  <h2 className="text-[22px] leading-[28px] font-bold font-headline text-light-on-surface dark:text-dark-on-surface group-hover:text-light-primary dark:group-hover:text-electric-blue transition-colors">
                    {featured.title}
                  </h2>
                  <p className="mt-2.5 text-[14px] leading-relaxed text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    {featured.snippet}
                  </p>
                </div>
                <span className="inline-flex items-center gap-1.5 text-[13px] font-semibold text-light-primary dark:text-electric-blue">
                  <span className="material-symbols-outlined text-[16px]" aria-hidden="true">auto_stories</span>
                  {t('readCleanly')}
                </span>
              </div>
            </article>

            {/* Horizontal Story Cards */}
            <div className="space-y-4">
              {rest.map((story) => (
                <article
                  key={story.id}
                  onClick={() => navigate('reader', { articleId: story.articleId })}
                  className="group cursor-pointer p-4 rounded-xl bg-light-surface-container-lowest/85 dark:bg-dark-surface-container/70 border border-light-outline-variant/50 dark:border-dark-outline-variant/70 hover:border-light-primary/60 dark:hover:border-electric-blue/60 transition-colors flex flex-col sm:flex-row gap-4"
                >
                  <div className="sm:w-44 h-32 rounded-lg overflow-hidden shrink-0">
                    <MediaImage
                      asset={MEDIA_ASSETS[story.mediaKey]}
                      altOverride={story.alt}
                      className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-300"
                    />
                  </div>
                  <div className="flex-1 min-w-0 flex flex-col justify-between">
                    <div>
                      <div className="flex items-center gap-2 text-[12px] text-light-on-surface-variant dark:text-dark-on-surface-variant mb-1">
                        <span className="font-semibold text-light-on-surface dark:text-dark-on-surface">
                          {story.source}
                        </span>
                        <span>· {story.timeAgo}</span>
                      </div>
                      <h3 className="text-[17px] leading-[23px] font-semibold text-light-on-surface dark:text-dark-on-surface group-hover:text-light-primary dark:group-hover:text-electric-blue transition-colors">
                        {story.title}
                      </h3>
                      <p className="mt-1.5 text-[13px] leading-relaxed text-light-on-surface-variant dark:text-dark-on-surface-variant">
                        {story.snippet}
                      </p>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          </div>

          {/* Right Sidebar: Trending Topics */}
          <aside className="lg:col-span-4 space-y-4">
            <div className="p-5 rounded-xl bg-light-surface-container-lowest/90 dark:bg-dark-surface-container/80 border border-light-outline-variant/50 dark:border-dark-outline-variant/70 space-y-4">
              <div className="flex items-center gap-2">
                <span className="material-symbols-outlined text-[20px] text-brand-pink" aria-hidden="true">
                  trending_up
                </span>
                <h2 className="text-[16px] font-bold font-headline text-light-on-surface dark:text-dark-on-surface">
                  {t('trendingTopics')}
                </h2>
              </div>

              <div className="divide-y divide-light-outline-variant/30 dark:divide-dark-outline-variant/50">
                {TRENDING_TOPICS.map((topic, idx) => (
                  <button
                    key={topic.id}
                    type="button"
                    onClick={() => navigate('search', { query: topic.query })}
                    className="w-full py-3 flex items-center gap-3 text-left group cursor-pointer"
                  >
                    <span className="w-6 text-[13px] font-mono font-bold text-light-primary dark:text-electric-blue tabular-nums">
                      0{idx + 1}
                    </span>
                    <div className="flex-1 min-w-0">
                      <div className="text-[14px] font-semibold text-light-on-surface dark:text-dark-on-surface group-hover:text-light-primary dark:group-hover:text-electric-blue transition-colors truncate">
                        {topic.title}
                      </div>
                      <div className="text-[12px] text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
                        {topic.count}
                      </div>
                    </div>
                    <span className="material-symbols-outlined text-[16px] text-light-on-surface-variant dark:text-dark-on-surface-variant" aria-hidden="true">
                      chevron_right
                    </span>
                  </button>
                ))}
              </div>
            </div>
          </aside>
        </div>
      </div>
    </div>
  );
};
