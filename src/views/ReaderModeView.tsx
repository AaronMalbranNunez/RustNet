import React, { useEffect, useState } from 'react';
import { useBrowser } from '../context/BrowserContext';
import { READER_ARTICLES } from '../data/seedData';

interface QaEntry {
  question: string;
  answer: string;
}

export const ReaderModeView: React.FC = () => {
  const { activeTab, navigate, saveToReadingList, showToast } = useBrowser();
  const article = READER_ARTICLES[activeTab.articleId || 'memory-safety'] || READER_ARTICLES['memory-safety'];

  const [fontScale, setFontScale] = useState(1); // 0.9 to 1.35
  const [questionInput, setQuestionInput] = useState('');
  const [qaHistory, setQaHistory] = useState<QaEntry[]>([]);

  useEffect(() => {
    setQaHistory([]);
    setQuestionInput('');
  }, [article.id]);

  const answerQuestion = (rawQ: string) => {
    const q = rawQ.trim();
    if (!q) return;
    const lower = q.toLowerCase();
    let answer: string;

    if (lower.includes('owner') || lower.includes('borrow') || lower.includes('lifetime')) {
      answer = article.quickAnswers.ownership;
    } else if (lower.includes('c++') || lower.includes('cpp') || lower.includes('compare') || lower.includes('garbage')) {
      answer = article.quickAnswers.cpp;
    } else {
      const words = lower.split(/\s+/).filter((w) => w.length > 3);
      const bestPara = article.paragraphs.find((p) => words.some((w) => p.toLowerCase().includes(w)));
      answer = bestPara
        ? `From this article: ${bestPara}`
        : `Key takeaway: ${article.summaryBullets[0]}`;
    }

    setQaHistory((prev) => [{ question: q, answer }, ...prev].slice(0, 4));
    setQuestionInput('');
  };

  const articleIds = Object.keys(READER_ARTICLES);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-8 py-8">
      {/* Top Reader Controls Strip */}
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-light-outline-variant/40 dark:border-dark-outline-variant/60">
        <div className="flex flex-wrap items-center gap-3 text-[12px]">
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-light-shield-green-bg dark:bg-shield-green-bg border border-light-shield-green-border dark:border-shield-green-border text-light-shield-green dark:text-shield-green font-semibold tabular-nums">
            <span className="material-symbols-outlined text-[14px] icon-filled" aria-hidden="true">
              verified_user
            </span>
            {article.adsStripped} ads &amp; trackers stripped
          </span>
          <span className="font-mono text-light-on-surface-variant dark:text-dark-on-surface-variant">
            {article.domain} · {article.readTime}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex items-center rounded-lg border border-light-outline-variant/60 dark:border-dark-outline-variant overflow-hidden bg-light-surface-container-lowest dark:bg-dark-surface-container">
            <button
              type="button"
              onClick={() => setFontScale((s) => Math.max(0.88, Number((s - 0.1).toFixed(2))))}
              aria-label="Decrease text size"
              className="h-8 px-3 text-[12px] font-semibold text-light-on-surface dark:text-dark-on-surface hover:bg-light-surface-container-high dark:hover:bg-dark-surface-container-high cursor-pointer"
            >
              A-
            </button>
            <div className="w-px h-5 bg-light-outline-variant/50 dark:bg-dark-outline-variant" />
            <button
              type="button"
              onClick={() => setFontScale((s) => Math.min(1.38, Number((s + 0.1).toFixed(2))))}
              aria-label="Increase text size"
              className="h-8 px-3 text-[12px] font-semibold text-light-on-surface dark:text-dark-on-surface hover:bg-light-surface-container-high dark:hover:bg-dark-surface-container-high cursor-pointer"
            >
              A+
            </button>
          </div>

          <button
            type="button"
            onClick={() =>
              saveToReadingList({
                title: article.title,
                source: article.domain,
                readTime: article.readTime,
                url: article.url,
                articleId: article.id,
              })
            }
            className="h-8 px-3.5 rounded-lg bg-light-primary dark:bg-electric-blue text-white dark:text-dark-on-primary text-[12px] font-semibold inline-flex items-center gap-1.5 hover:brightness-110 transition-all whitespace-nowrap cursor-pointer"
          >
            <span className="material-symbols-outlined text-[15px]" aria-hidden="true">
              bookmark_add
            </span>
            Save to Reading List
          </button>

          <button
            type="button"
            onClick={() => showToast(`Copied citation for "${article.title}"`)}
            className="h-8 px-3 rounded-lg bg-light-surface-container-lowest dark:bg-dark-surface-container border border-light-outline-variant/60 dark:border-dark-outline-variant text-[12px] font-medium text-light-on-surface dark:text-dark-on-surface hover:border-light-primary dark:hover:border-electric-blue cursor-pointer"
          >
            Copy
          </button>
        </div>
      </div>

      {/* 8 / 4 Split Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Distraction-Free Article */}
        <article className="lg:col-span-8 p-6 sm:p-10 rounded-2xl bg-light-surface-container-lowest/90 dark:bg-dark-surface-container/75 border border-light-outline-variant/50 dark:border-dark-outline-variant/70 space-y-6">
          <header className="space-y-3">
            <div className="text-[12px] font-semibold uppercase tracking-wider text-light-primary dark:text-electric-blue">
              Reader Mode · Clean Typography
            </div>
            <h1 className="text-[28px] sm:text-[34px] leading-[1.2] font-bold font-headline text-light-on-surface dark:text-dark-on-surface tracking-tight">
              {article.title}
            </h1>
          </header>

          <div
            className="space-y-5 text-light-on-surface dark:text-dark-on-surface leading-[1.75]"
            style={{ fontSize: `${fontScale * 16}px` }}
          >
            {article.paragraphs.map((para, i) => (
              <p key={i}>{para}</p>
            ))}
          </div>

          {article.codeSnippet && (
            <pre className="p-5 rounded-xl bg-[#0B0E17] text-[#E2E8F0] border border-dark-outline-variant overflow-x-auto text-[13px] font-mono leading-relaxed">
              <code>{article.codeSnippet}</code>
            </pre>
          )}

          {/* Article Switcher */}
          <div className="pt-6 border-t border-light-outline-variant/40 dark:border-dark-outline-variant/60">
            <div className="text-[12px] font-semibold uppercase tracking-wider text-light-on-surface-variant dark:text-dark-on-surface-variant mb-3">
              More Saved Articles
            </div>
            <div className="flex flex-wrap gap-2">
              {articleIds.map((id) => {
                const a = READER_ARTICLES[id];
                const isCurrent = a.id === article.id;
                return (
                  <button
                    key={a.id}
                    type="button"
                    onClick={() => navigate('reader', { articleId: a.id })}
                    className={`px-3 py-1.5 rounded-lg text-[12px] font-medium transition-colors cursor-pointer ${
                      isCurrent
                        ? 'bg-light-primary/15 dark:bg-electric-blue/20 text-light-primary dark:text-electric-blue font-semibold'
                        : 'bg-light-surface-container-low dark:bg-dark-surface-container-high text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-on-surface dark:hover:text-dark-on-surface'
                    }`}
                  >
                    {a.domain} · {a.readTime}
                  </button>
                );
              })}
            </div>
          </div>
        </article>

        {/* AI Summary (Local) Panel */}
        <aside className="lg:col-span-4 lg:sticky lg:top-[108px] p-5 rounded-2xl bg-light-surface-container-lowest/95 dark:bg-dark-surface-container/85 backdrop-blur-xl border border-brand-purple/35 shadow-sm space-y-5">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className="material-symbols-outlined text-[20px] text-brand-purple icon-filled" aria-hidden="true">
                auto_awesome
              </span>
              <h2 className="text-[16px] font-bold font-headline text-light-on-surface dark:text-dark-on-surface">
                AI Summary (Local)
              </h2>
            </div>
            <span className="px-2.5 py-0.5 rounded-full bg-brand-purple/15 text-brand-purple text-[11px] font-semibold tabular-nums whitespace-nowrap">
              {article.savedMinutes}
            </span>
          </div>

          <p className="text-[12px] text-light-on-surface-variant dark:text-dark-on-surface-variant">
            Generated on-device from the extracted article text. No page content leaves your browser.
          </p>

          <ul className="space-y-2.5">
            {article.summaryBullets.map((bullet, idx) => (
              <li key={idx} className="flex items-start gap-2.5 text-[13px] leading-relaxed text-light-on-surface dark:text-dark-on-surface">
                <span className="w-1.5 h-1.5 rounded-full bg-brand-purple mt-2 shrink-0" aria-hidden="true" />
                <span>{bullet}</span>
              </li>
            ))}
          </ul>

          {/* Quick Prompt Buttons */}
          <div className="pt-3 border-t border-light-outline-variant/40 dark:border-dark-outline-variant/60 space-y-2">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-light-on-surface-variant dark:text-dark-on-surface-variant">
              Quick Prompts
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => answerQuestion('Explain ownership')}
                className="px-3 py-1.5 rounded-full bg-brand-purple/12 hover:bg-brand-purple/22 text-brand-purple text-[12px] font-semibold transition-colors cursor-pointer"
              >
                Explain ownership
              </button>
              <button
                type="button"
                onClick={() => answerQuestion('Compare vs C++')}
                className="px-3 py-1.5 rounded-full bg-light-primary/12 dark:bg-electric-blue/15 hover:bg-light-primary/20 dark:hover:bg-electric-blue/25 text-light-primary dark:text-electric-blue text-[12px] font-semibold transition-colors cursor-pointer"
              >
                Compare vs C++
              </button>
            </div>
          </div>

          {/* Local Q&A Form */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              answerQuestion(questionInput);
            }}
            className="flex gap-2"
          >
            <input
              type="text"
              value={questionInput}
              onChange={(e) => setQuestionInput(e.target.value)}
              placeholder="Ask about this article..."
              aria-label="Ask a question about this article"
              className="flex-1 h-9 px-3 rounded-lg bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant/60 dark:border-dark-outline-variant text-[13px] text-light-on-surface dark:text-dark-on-surface focus:outline-none focus:border-brand-purple min-w-0"
            />
            <button
              type="submit"
              className="h-9 px-3.5 rounded-lg bg-brand-purple text-white text-[12px] font-semibold hover:brightness-110 transition-all shrink-0 cursor-pointer"
            >
              Ask
            </button>
          </form>

          {qaHistory.length > 0 && (
            <div className="space-y-3 pt-1">
              {qaHistory.map((item, idx) => (
                <div
                  key={idx}
                  className="p-3 rounded-xl bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant/40 dark:border-dark-outline-variant/60 space-y-1.5"
                >
                  <div className="text-[12px] font-semibold text-brand-purple">
                    {item.question}
                  </div>
                  <p className="text-[13px] leading-relaxed text-light-on-surface dark:text-dark-on-surface">
                    {item.answer}
                  </p>
                </div>
              ))}
            </div>
          )}
        </aside>
      </div>
    </div>
  );
};
