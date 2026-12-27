import React, { useMemo, useState } from 'react';
import { useBrowser } from '../context/BrowserContext';
import { READER_ARTICLES } from '../data/seedData';
import type { LangCode } from '../types/rustnet';

const TRACKING_PARAMS = ['utm_source', 'utm_medium', 'utm_campaign', 'utm_term', 'utm_content', 'fbclid', 'gclid', 'mc_eid', 'ref'];

function stripUrlTrackers(raw: string): { clean: string; removedCount: number } {
  const trimmed = raw.trim();
  if (!trimmed) return { clean: '', removedCount: 0 };
  try {
    const parsed = new URL(trimmed.startsWith('http') ? trimmed : `https://${trimmed}`);
    let removedCount = 0;
    TRACKING_PARAMS.forEach((key) => {
      if (parsed.searchParams.has(key)) {
        parsed.searchParams.delete(key);
        removedCount += 1;
      }
    });
    return { clean: parsed.toString(), removedCount };
  } catch {
    return { clean: trimmed, removedCount: 0 };
  }
}

function utf8ToBase64(input: string): string {
  const bytes = new TextEncoder().encode(input);
  let binary = '';
  bytes.forEach((b) => {
    binary += String.fromCharCode(b);
  });
  return btoa(binary);
}

function base64ToUtf8(input: string): string {
  const binary = atob(input.trim());
  const bytes = Uint8Array.from(binary, (c) => c.charCodeAt(0));
  return new TextDecoder().decode(bytes);
}

export const PowerToolsView: React.FC = () => {
  const { lang, setLang, shields, privacy, activeTab, currentBlockedCount, showToast } = useBrowser();

  // Tool 1: URL Tracker Stripper
  const [dirtyUrl, setDirtyUrl] = useState(
    'https://blog.rust-lang.org/2026/releases/1.84.0?utm_source=newsletter&utm_medium=email&fbclid=IwAR39xK&gclid=Cj0KCQ'
  );
  const { clean: cleanedUrl, removedCount } = useMemo(() => stripUrlTrackers(dirtyUrl), [dirtyUrl]);

  // Tool 2: JSON & Base64 Scratchpad
  const [scratchpad, setScratchpad] = useState('{"browser":"RustNet","telemetry":false,"shields":"aggressive"}');
  const [scratchStatus, setScratchStatus] = useState('Ready · Valid JSON');

  // Tool 4: Active URL for QR & Markdown share
  const shareArticle = READER_ARTICLES[activeTab.articleId || 'memory-safety'] || READER_ARTICLES['memory-safety'];
  const shareUrl = activeTab.route === 'reader' ? shareArticle.url : 'https://blog.rust-lang.org/memory-safety';
  const shareTitle = activeTab.route === 'reader' ? shareArticle.title : 'RustNet Browser — Zero Telemetry';

  const copyText = (text: string, label: string) => {
    if (navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(text).catch(() => {});
    }
    showToast(label);
  };

  const handleFormatJson = () => {
    try {
      const parsed = JSON.parse(scratchpad);
      setScratchpad(JSON.stringify(parsed, null, 2));
      setScratchStatus('Formatted · Valid JSON');
    } catch {
      setScratchStatus('Invalid JSON syntax');
    }
  };

  const handleToBase64 = () => {
    try {
      setScratchpad(utf8ToBase64(scratchpad));
      setScratchStatus('Encoded to UTF-8 Base64');
    } catch {
      setScratchStatus('Encoding error');
    }
  };

  const handleFromBase64 = () => {
    try {
      setScratchpad(base64ToUtf8(scratchpad));
      setScratchStatus('Decoded from Base64');
    } catch {
      setScratchStatus('Invalid Base64 string');
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-8 py-8 space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-light-shield-green-bg dark:bg-shield-green-bg border border-light-shield-green-border dark:border-shield-green-border text-light-shield-green dark:text-shield-green text-[12px] font-semibold mb-2">
            <span className="material-symbols-outlined text-[15px] icon-filled" aria-hidden="true">offline_bolt</span>
            Offline-First · Zero Telemetry
          </div>
          <h1 className="text-[28px] leading-[34px] font-bold font-headline text-light-on-surface dark:text-dark-on-surface tracking-tight">
            Exclusive Power Tools
          </h1>
          <p className="text-[14px] text-light-on-surface-variant dark:text-dark-on-surface-variant mt-1">
            Built-in utilities executed locally in memory—no external requests or uploads.
          </p>
        </div>

        <select
          value={lang}
          onChange={(e) => setLang(e.target.value as LangCode)}
          aria-label="Tools language"
          className="h-9 px-3 rounded-lg bg-light-surface-container-lowest dark:bg-dark-surface-container border border-light-outline-variant/60 dark:border-dark-outline-variant text-[12px] font-semibold text-light-on-surface dark:text-dark-on-surface cursor-pointer self-start sm:self-auto"
        >
          <option value="en">English (EN)</option>
          <option value="es">Español (ES)</option>
          <option value="pt">Português (PT)</option>
          <option value="fr">Français (FR)</option>
        </select>
      </div>

      {/* 2x2 Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* 1. URL Tracker Stripper */}
        <section className="p-6 rounded-2xl bg-light-surface-container-lowest/90 dark:bg-dark-surface-container/80 border border-light-outline-variant/50 dark:border-dark-outline-variant/70 flex flex-col justify-between gap-4">
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-lg bg-light-primary/12 dark:bg-electric-blue/15 text-light-primary dark:text-electric-blue flex items-center justify-center">
                  <span className="material-symbols-outlined text-[20px]" aria-hidden="true">link_off</span>
                </div>
                <h2 className="text-[17px] font-semibold font-headline text-light-on-surface dark:text-dark-on-surface">
                  URL Tracker Stripper
                </h2>
              </div>
              <span className="px-2.5 py-0.5 rounded-full bg-light-shield-green-bg dark:bg-shield-green-bg text-light-shield-green dark:text-shield-green text-[11px] font-semibold tabular-nums">
                {removedCount} stripped
              </span>
            </div>

            <label className="block text-[12px] font-medium text-light-on-surface-variant dark:text-dark-on-surface-variant">
              Paste URL with tracking parameters
            </label>
            <textarea
              value={dirtyUrl}
              onChange={(e) => setDirtyUrl(e.target.value)}
              rows={2}
              className="w-full p-3 rounded-xl bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant/60 dark:border-dark-outline-variant text-[12px] font-mono text-light-on-surface dark:text-dark-on-surface focus:outline-none focus:border-light-primary dark:focus:border-electric-blue"
            />

            <div className="p-3 rounded-xl bg-light-shield-green-bg/50 dark:bg-shield-green-bg/50 border border-light-shield-green-border/60 dark:border-shield-green-border/60">
              <div className="text-[11px] font-semibold uppercase tracking-wider text-light-shield-green dark:text-shield-green mb-1">
                Clean URL
              </div>
              <div className="text-[12px] font-mono break-all text-light-on-surface dark:text-dark-on-surface">
                {cleanedUrl || 'Enter a URL above'}
              </div>
            </div>
          </div>

          <div className="flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={() => copyText(cleanedUrl, 'Clean URL copied to clipboard')}
              className="h-9 px-4 rounded-lg bg-light-primary dark:bg-electric-blue text-white dark:text-dark-on-primary text-[13px] font-semibold hover:brightness-110 transition-all cursor-pointer"
            >
              Copy Clean URL
            </button>
          </div>
        </section>

        {/* 2. Offline JSON & Base64 Scratchpad */}
        <section className="p-6 rounded-2xl bg-light-surface-container-lowest/90 dark:bg-dark-surface-container/80 border border-light-outline-variant/50 dark:border-dark-outline-variant/70 flex flex-col justify-between gap-4">
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-lg bg-brand-purple/15 text-brand-purple flex items-center justify-center">
                  <span className="material-symbols-outlined text-[20px]" aria-hidden="true">data_object</span>
                </div>
                <h2 className="text-[17px] font-semibold font-headline text-light-on-surface dark:text-dark-on-surface">
                  Offline JSON &amp; Base64 Scratchpad
                </h2>
              </div>
              <span className="px-2.5 py-0.5 rounded-full bg-light-surface-container-high dark:bg-dark-surface-container-high text-light-on-surface-variant dark:text-dark-on-surface-variant text-[11px] font-medium">
                {scratchStatus}
              </span>
            </div>

            <textarea
              value={scratchpad}
              onChange={(e) => setScratchpad(e.target.value)}
              rows={5}
              aria-label="JSON and Base64 scratchpad"
              className="w-full p-3 rounded-xl bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant/60 dark:border-dark-outline-variant text-[12px] font-mono text-light-on-surface dark:text-dark-on-surface focus:outline-none focus:border-brand-purple"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleFormatJson}
              className="h-9 px-3.5 rounded-lg bg-light-primary dark:bg-electric-blue text-white dark:text-dark-on-primary text-[12px] font-semibold cursor-pointer"
            >
              Format JSON
            </button>
            <button
              type="button"
              onClick={handleToBase64}
              className="h-9 px-3.5 rounded-lg bg-light-surface-container-low dark:bg-dark-surface-container-high border border-light-outline-variant/60 dark:border-dark-outline-variant text-[12px] font-medium text-light-on-surface dark:text-dark-on-surface cursor-pointer"
            >
              To Base64
            </button>
            <button
              type="button"
              onClick={handleFromBase64}
              className="h-9 px-3.5 rounded-lg bg-light-surface-container-low dark:bg-dark-surface-container-high border border-light-outline-variant/60 dark:border-dark-outline-variant text-[12px] font-medium text-light-on-surface dark:text-dark-on-surface cursor-pointer"
            >
              From Base64
            </button>
          </div>
        </section>

        {/* 3. Site Privacy X-Ray */}
        <section className="p-6 rounded-2xl bg-light-surface-container-lowest/90 dark:bg-dark-surface-container/80 border border-light-outline-variant/50 dark:border-dark-outline-variant/70 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-lg bg-light-shield-green-bg dark:bg-shield-green-bg text-light-shield-green dark:text-shield-green flex items-center justify-center">
                <span className="material-symbols-outlined text-[20px] icon-filled" aria-hidden="true">radar</span>
              </div>
              <h2 className="text-[17px] font-semibold font-headline text-light-on-surface dark:text-dark-on-surface">
                Site Privacy X-Ray
              </h2>
            </div>
            <span className="text-[12px] font-mono text-light-shield-green dark:text-shield-green font-semibold tabular-nums">
              {privacy.blockingLevel.toUpperCase()}
            </span>
          </div>

          <div className="grid grid-cols-3 gap-3 text-center">
            <div className="p-3 rounded-xl bg-light-surface-container-low dark:bg-dark-surface-container-low">
              <div className="text-[22px] font-bold font-display tabular-nums text-light-shield-green dark:text-shield-green">
                {shields.siteEnabled ? currentBlockedCount : 0}
              </div>
              <div className="text-[11px] text-light-on-surface-variant dark:text-dark-on-surface-variant">
                Tab Blocked
              </div>
            </div>
            <div className="p-3 rounded-xl bg-light-surface-container-low dark:bg-dark-surface-container-low">
              <div className="text-[22px] font-bold font-display tabular-nums text-light-on-surface dark:text-dark-on-surface">
                {privacy.totalBlockedAllTime.toLocaleString()}
              </div>
              <div className="text-[11px] text-light-on-surface-variant dark:text-dark-on-surface-variant">
                All-Time
              </div>
            </div>
            <div className="p-3 rounded-xl bg-light-surface-container-low dark:bg-dark-surface-container-low">
              <div className="text-[22px] font-bold font-display tabular-nums text-light-primary dark:text-electric-blue">
                {shields.httpsUpgrade ? 'TLS 1.3' : 'Mixed'}
              </div>
              <div className="text-[11px] text-light-on-surface-variant dark:text-dark-on-surface-variant">
                Transport
              </div>
            </div>
          </div>

          <div className="space-y-2.5">
            <div>
              <div className="flex justify-between text-[12px] mb-1">
                <span className="font-medium text-light-on-surface dark:text-dark-on-surface">Ad Networks</span>
                <span className="font-mono text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">62%</span>
              </div>
              <div className="h-2 rounded-full bg-light-surface-container-high dark:bg-dark-surface-container-highest overflow-hidden">
                <div className="h-full w-[62%] rounded-full bg-light-shield-green dark:bg-shield-green" />
              </div>
            </div>
            <div>
              <div className="flex justify-between text-[12px] mb-1">
                <span className="font-medium text-light-on-surface dark:text-dark-on-surface">Analytics Beacons</span>
                <span className="font-mono text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">26%</span>
              </div>
              <div className="h-2 rounded-full bg-light-surface-container-high dark:bg-dark-surface-container-highest overflow-hidden">
                <div className="h-full w-[26%] rounded-full bg-light-primary dark:bg-electric-blue" />
              </div>
            </div>
            <div>
              <div className="flex justify-between text-[12px] mb-1">
                <span className="font-medium text-light-on-surface dark:text-dark-on-surface">Canvas Fingerprinting</span>
                <span className="font-mono text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">12%</span>
              </div>
              <div className="h-2 rounded-full bg-light-surface-container-high dark:bg-dark-surface-container-highest overflow-hidden">
                <div className="h-full w-[12%] rounded-full bg-brand-purple" />
              </div>
            </div>
          </div>
        </section>

        {/* 4. Local Tab QR & Share */}
        <section className="p-6 rounded-2xl bg-light-surface-container-lowest/90 dark:bg-dark-surface-container/80 border border-light-outline-variant/50 dark:border-dark-outline-variant/70 flex flex-col justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-lg bg-brand-pink/15 text-brand-pink flex items-center justify-center">
              <span className="material-symbols-outlined text-[20px]" aria-hidden="true">qr_code_2</span>
            </div>
            <h2 className="text-[17px] font-semibold font-headline text-light-on-surface dark:text-dark-on-surface">
              Local Tab QR &amp; Share
            </h2>
          </div>

          <div className="flex flex-col sm:flex-row items-center gap-5">
            {/* Crisp inline SVG QR preview */}
            <div className="p-2.5 rounded-xl bg-white border border-light-outline-variant/60 shrink-0">
              <svg viewBox="0 0 100 100" className="w-28 h-28 block" aria-label="Local QR code preview">
                <rect width="100" height="100" fill="#FFFFFF" />
                <rect x="6" y="6" width="26" height="26" rx="3" fill="#0B0E17" />
                <rect x="11" y="11" width="16" height="16" rx="1.5" fill="#FFFFFF" />
                <rect x="15" y="15" width="8" height="8" rx="1" fill="#0B0E17" />
                <rect x="68" y="6" width="26" height="26" rx="3" fill="#0B0E17" />
                <rect x="73" y="11" width="16" height="16" rx="1.5" fill="#FFFFFF" />
                <rect x="77" y="15" width="8" height="8" rx="1" fill="#0B0E17" />
                <rect x="6" y="68" width="26" height="26" rx="3" fill="#0B0E17" />
                <rect x="11" y="73" width="16" height="16" rx="1.5" fill="#FFFFFF" />
                <rect x="15" y="77" width="8" height="8" rx="1" fill="#0B0E17" />
                <rect x="40" y="10" width="6" height="6" fill="#0B0E17" />
                <rect x="52" y="10" width="8" height="6" fill="#0B0E17" />
                <rect x="40" y="22" width="12" height="6" fill="#0B0E17" />
                <rect x="10" y="42" width="8" height="6" fill="#0B0E17" />
                <rect x="24" y="42" width="6" height="14" fill="#0B0E17" />
                <rect x="38" y="38" width="18" height="18" rx="3" fill="#0060AC" />
                <rect x="44" y="44" width="6" height="6" fill="#FFFFFF" />
                <rect x="64" y="40" width="6" height="12" fill="#0B0E17" />
                <rect x="76" y="40" width="14" height="6" fill="#0B0E17" />
                <rect x="76" y="54" width="8" height="8" fill="#0B0E17" />
                <rect x="42" y="64" width="12" height="6" fill="#0B0E17" />
                <rect x="62" y="68" width="10" height="10" fill="#0B0E17" />
                <rect x="80" y="74" width="12" height="6" fill="#0B0E17" />
                <rect x="42" y="78" width="8" height="14" fill="#0B0E17" />
                <rect x="58" y="84" width="16" height="8" fill="#0B0E17" />
                <rect x="82" y="86" width="8" height="8" fill="#0B0E17" />
              </svg>
            </div>

            <div className="space-y-2.5 flex-1 min-w-0 text-center sm:text-left">
              <div className="text-[14px] font-semibold text-light-on-surface dark:text-dark-on-surface truncate">
                {shareTitle}
              </div>
              <div className="p-2.5 rounded-lg bg-light-surface-container-low dark:bg-dark-surface-container-low font-mono text-[11px] text-light-on-surface-variant dark:text-dark-on-surface-variant break-all">
                {shareUrl}
              </div>
              <button
                type="button"
                onClick={() => copyText(`[${shareTitle}](${shareUrl})`, 'Markdown link copied to clipboard')}
                className="h-9 px-4 rounded-lg bg-light-primary dark:bg-electric-blue text-white dark:text-dark-on-primary text-[12px] font-semibold hover:brightness-110 transition-all cursor-pointer"
              >
                Copy Markdown Link
              </button>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
};
