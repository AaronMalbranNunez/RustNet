import React, { useEffect, useMemo, useState } from 'react';
import QRCode from 'qrcode';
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

function decodeBase64Url(segment: string): string {
  const norm = segment.replace(/-/g, '+').replace(/_/g, '/');
  const padded = norm + '='.repeat((4 - (norm.length % 4)) % 4);
  return base64ToUtf8(padded);
}

function computeLineDiff(left: string, right: string): Array<{ kind: 'same' | 'add' | 'del'; text: string; num: number }> {
  const a = left.split('\n');
  const b = right.split('\n');
  const max = Math.max(a.length, b.length);
  const out: Array<{ kind: 'same' | 'add' | 'del'; text: string; num: number }> = [];
  for (let i = 0; i < max; i++) {
    const la = a[i];
    const lb = b[i];
    if (la === lb) {
      out.push({ kind: 'same', text: la ?? '', num: i + 1 });
    } else {
      if (la !== undefined) out.push({ kind: 'del', text: la, num: i + 1 });
      if (lb !== undefined) out.push({ kind: 'add', text: lb, num: i + 1 });
    }
  }
  return out;
}

type DevTab = 'jwt' | 'regex' | 'hash' | 'diff';

export const PowerToolsView: React.FC = () => {
  const { lang, setLang, shields, privacy, activeTab, currentBlockedCount, openSettingsTab, showToast, t } = useBrowser();

  // Tool 1: URL Tracker Stripper
  const [dirtyUrl, setDirtyUrl] = useState(
    'https://blog.rust-lang.org/2026/releases/1.84.0?utm_source=newsletter&utm_medium=email&fbclid=IwAR39xK&gclid=Cj0KCQ'
  );
  const { clean: cleanedUrl, removedCount } = useMemo(() => stripUrlTrackers(dirtyUrl), [dirtyUrl]);

  // Tool 2: JSON & Base64 Scratchpad
  const [scratchpad, setScratchpad] = useState('{"browser":"RustNet","telemetry":false,"shields":"aggressive"}');
  const [scratchStatus, setScratchStatus] = useState('Ready · Valid JSON');

  // Tool 4: Real local QR Code Generator
  const shareArticle = READER_ARTICLES[activeTab.articleId || 'memory-safety'] || READER_ARTICLES['memory-safety'];
  const defaultShareUrl =
    activeTab.route === 'web'
      ? activeTab.webUrl || activeTab.url
      : activeTab.route === 'reader'
      ? shareArticle.url
      : 'https://github.com/AaronMalbranNunez/RustNet';
  const [qrInput, setQrInput] = useState(defaultShareUrl);
  const [qrDataUrl, setQrDataUrl] = useState<string>('');
  const shareTitle = activeTab.route === 'reader' ? shareArticle.title : activeTab.title || 'RustNet Browser';

  useEffect(() => {
    const val = qrInput.trim() || defaultShareUrl;
    let active = true;
    QRCode.toDataURL(val, { width: 220, margin: 1, color: { dark: '#0B0E17', light: '#FFFFFF' } })
      .then((url) => {
        if (active) setQrDataUrl(url);
      })
      .catch(() => {
        if (active) setQrDataUrl('');
      });
    return () => {
      active = false;
    };
  }, [qrInput, defaultShareUrl]);

  // Dev Toolkit state
  const [devTab, setDevTab] = useState<DevTab>('jwt');

  // JWT Decoder
  const [jwtInput, setJwtInput] = useState(
    'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiJydXN0bmV0LXVzZXIiLCJuYW1lIjoiUnVzdE5ldCBEYXNoYm9hcmQiLCJyb2xlIjoiYWR2YW5jZWQiLCJpYXQiOjE3MzU2MDAwMDB9.SflKxwRJSMeKKF2QT4fwpMeJf36POk6yJV_adQssw5c'
  );
  const jwtDecoded = useMemo(() => {
    const parts = jwtInput.trim().split('.');
    if (parts.length < 2) return { ok: false as const, error: 'Formato JWT inválido (se esperan header.payload.signature)' };
    try {
      const header = JSON.parse(decodeBase64Url(parts[0]));
      const payload = JSON.parse(decodeBase64Url(parts[1]));
      const exp = typeof payload.exp === 'number' ? new Date(payload.exp * 1000) : null;
      const expired = exp ? exp.getTime() < Date.now() : false;
      return {
        ok: true as const,
        header: JSON.stringify(header, null, 2),
        payload: JSON.stringify(payload, null, 2),
        signature: parts[2] || '',
        expLabel: exp ? `${exp.toLocaleString()} (${expired ? 'EXPIRADO' : 'VIGENTE'})` : 'Sin expiración (exp)',
        expired,
      };
    } catch {
      return { ok: false as const, error: 'No se pudo decodificar Base64URL/JSON del token' };
    }
  }, [jwtInput]);

  // Regex Tester
  const [regexPattern, setRegexPattern] = useState('\\b[a-z0-9._%+-]+@[a-z0-9.-]+\\.[a-z]{2,}\\b');
  const [regexFlags, setRegexFlags] = useState('gi');
  const [regexText, setRegexText] = useState('Contacto: soporte@rustnet.dev y admin@example.org');
  const regexResult = useMemo(() => {
    if (!regexPattern) return { ok: true as const, matches: [] as Array<{ value: string; index: number; groups: string[] }> };
    try {
      const safeFlags = regexFlags.replace(/[^gimsuy]/g, '');
      const re = new RegExp(regexPattern, safeFlags.includes('g') ? safeFlags : `${safeFlags}g`);
      const matches: Array<{ value: string; index: number; groups: string[] }> = [];
      let m: RegExpExecArray | null;
      let guard = 0;
      while ((m = re.exec(regexText)) !== null && guard < 100) {
        matches.push({ value: m[0], index: m.index, groups: m.slice(1).map((g) => g ?? '') });
        if (m[0].length === 0) re.lastIndex++;
        guard++;
      }
      return { ok: true as const, matches };
    } catch (err) {
      return { ok: false as const, error: String((err as Error)?.message || err) };
    }
  }, [regexPattern, regexFlags, regexText]);

  // Hash Generator (Web Crypto)
  const [hashInput, setHashInput] = useState('RustNet Browser');
  const [hashes, setHashes] = useState<Record<string, string>>({});
  useEffect(() => {
    let active = true;
    const enc = new TextEncoder().encode(hashInput);
    const algos = ['SHA-1', 'SHA-256', 'SHA-384', 'SHA-512'];
    Promise.all(
      algos.map(async (alg) => {
        try {
          const buf = await crypto.subtle.digest(alg, enc);
          const hex = Array.from(new Uint8Array(buf))
            .map((b) => b.toString(16).padStart(2, '0'))
            .join('');
          return [alg, hex] as const;
        } catch {
          return [alg, 'No disponible'] as const;
        }
      })
    ).then((pairs) => {
      if (!active) return;
      const next: Record<string, string> = {};
      pairs.forEach(([k, v]) => (next[k] = v));
      setHashes(next);
    });
    return () => {
      active = false;
    };
  }, [hashInput]);

  // JSON / Text Diff
  const [diffLeft, setDiffLeft] = useState('{\n  "engine": "electron",\n  "adblock": "basic",\n  "doh": "default"\n}');
  const [diffRight, setDiffRight] = useState('{\n  "engine": "electron-castlabs",\n  "adblock": "aggressive+custom",\n  "doh": "cloudflare"\n}');
  const diffLines = useMemo(() => computeLineDiff(diffLeft, diffRight), [diffLeft, diffRight]);

  const copyText = (text: string, label: string) => {
    if (navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(text).catch(() => {});
    }
    showToast(label);
  };

  const handleDownloadQr = () => {
    if (!qrDataUrl) return;
    const a = document.createElement('a');
    a.href = qrDataUrl;
    a.download = 'rustnet-qr.png';
    a.click();
    showToast('QR descargado en PNG');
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
            {t('offline_badge')}
          </div>
          <h1 className="text-[28px] leading-[34px] font-bold font-headline text-light-on-surface dark:text-dark-on-surface tracking-tight">
            {t('page_title')}
          </h1>
          <p className="text-[14px] text-light-on-surface-variant dark:text-dark-on-surface-variant mt-1">
            {t('page_subtitle')}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => openSettingsTab('advanced')}
            className="h-9 px-3.5 rounded-lg bg-light-primary dark:bg-electric-blue text-white dark:text-dark-on-primary text-[12px] font-semibold inline-flex items-center gap-1.5 hover:brightness-110 cursor-pointer"
          >
            <span className="material-symbols-outlined text-[16px]" aria-hidden="true">terminal</span>
            <span>Consola Avanzada</span>
          </button>
          <select
            value={lang}
            onChange={(e) => setLang(e.target.value as LangCode)}
            aria-label={t('languageLabel')}
            className="h-9 px-3 rounded-lg bg-light-surface-container-lowest dark:bg-dark-surface-container border border-light-outline-variant/60 dark:border-dark-outline-variant text-[12px] font-semibold text-light-on-surface dark:text-dark-on-surface cursor-pointer"
          >
            <option value="en">English (EN)</option>
            <option value="es">Español (ES)</option>
            <option value="pt">Português (PT)</option>
            <option value="fr">Français (FR)</option>
          </select>
        </div>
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
                  {t('t1_title')}
                </h2>
              </div>
              <span className="px-2.5 py-0.5 rounded-full bg-light-shield-green-bg dark:bg-shield-green-bg text-light-shield-green dark:text-shield-green text-[11px] font-semibold tabular-nums">
                {removedCount} {t('t1_stripped')}
              </span>
            </div>

            <label className="block text-[12px] font-medium text-light-on-surface-variant dark:text-dark-on-surface-variant">
              {t('t1_label')}
            </label>
            <textarea
              value={dirtyUrl}
              onChange={(e) => setDirtyUrl(e.target.value)}
              rows={2}
              className="w-full p-3 rounded-xl bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant/60 dark:border-dark-outline-variant text-[12px] font-mono text-light-on-surface dark:text-dark-on-surface focus:outline-none focus:border-light-primary dark:focus:border-electric-blue"
            />

            <div className="p-3 rounded-xl bg-light-shield-green-bg/50 dark:bg-shield-green-bg/50 border border-light-shield-green-border/60 dark:border-shield-green-border/60">
              <div className="text-[11px] font-semibold uppercase tracking-wider text-light-shield-green dark:text-shield-green mb-1">
                {t('t1_clean')}
              </div>
              <div className="text-[12px] font-mono break-all text-light-on-surface dark:text-dark-on-surface">
                {cleanedUrl}
              </div>
            </div>
          </div>

          <div className="flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={() => copyText(cleanedUrl, t('t1_copy'))}
              className="h-9 px-4 rounded-lg bg-light-primary dark:bg-electric-blue text-white dark:text-dark-on-primary text-[13px] font-semibold hover:brightness-110 transition-all cursor-pointer"
            >
              {t('t1_copy')}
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
                  {t('t2_title')}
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
              aria-label={t('t2_title')}
              className="w-full p-3 rounded-xl bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant/60 dark:border-dark-outline-variant text-[12px] font-mono text-light-on-surface dark:text-dark-on-surface focus:outline-none focus:border-brand-purple"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleFormatJson}
              className="h-9 px-3.5 rounded-lg bg-light-primary dark:bg-electric-blue text-white dark:text-dark-on-primary text-[12px] font-semibold cursor-pointer"
            >
              {t('t2_fmt')}
            </button>
            <button
              type="button"
              onClick={handleToBase64}
              className="h-9 px-3.5 rounded-lg bg-light-surface-container-low dark:bg-dark-surface-container-high border border-light-outline-variant/60 dark:border-dark-outline-variant text-[12px] font-medium text-light-on-surface dark:text-dark-on-surface cursor-pointer"
            >
              {t('t2_enc')}
            </button>
            <button
              type="button"
              onClick={handleFromBase64}
              className="h-9 px-3.5 rounded-lg bg-light-surface-container-low dark:bg-dark-surface-container-high border border-light-outline-variant/60 dark:border-dark-outline-variant text-[12px] font-medium text-light-on-surface dark:text-dark-on-surface cursor-pointer"
            >
              {t('t2_dec')}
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
                {t('t3_title')}
              </h2>
            </div>
            <span className="text-[12px] font-mono text-light-shield-green dark:text-shield-green font-semibold tabular-nums">
              {privacy.blockingLevel === 'aggressive' ? t('aggressive').toUpperCase() : t('standard').toUpperCase()}
            </span>
          </div>

          <div className="grid grid-cols-3 gap-3 text-center">
            <div className="p-3 rounded-xl bg-light-surface-container-low dark:bg-dark-surface-container-low">
              <div className="text-[22px] font-bold font-display tabular-nums text-light-shield-green dark:text-shield-green">
                {shields.siteEnabled ? currentBlockedCount : 0}
              </div>
              <div className="text-[11px] text-light-on-surface-variant dark:text-dark-on-surface-variant">
                {t('t3_m1')}
              </div>
            </div>
            <div className="p-3 rounded-xl bg-light-surface-container-low dark:bg-dark-surface-container-low">
              <div className="text-[22px] font-bold font-display tabular-nums text-light-on-surface dark:text-dark-on-surface">
                {privacy.totalBlockedAllTime.toLocaleString()}
              </div>
              <div className="text-[11px] text-light-on-surface-variant dark:text-dark-on-surface-variant">
                {t('t3_m2')}
              </div>
            </div>
            <div className="p-3 rounded-xl bg-light-surface-container-low dark:bg-dark-surface-container-low">
              <div className="text-[22px] font-bold font-display tabular-nums text-light-primary dark:text-electric-blue">
                {shields.httpsUpgrade ? 'TLS 1.3' : 'Mixed'}
              </div>
              <div className="text-[11px] text-light-on-surface-variant dark:text-dark-on-surface-variant">
                {t('t3_m3')}
              </div>
            </div>
          </div>

          <div className="space-y-2.5">
            <div>
              <div className="flex justify-between text-[12px] mb-1">
                <span className="font-medium text-light-on-surface dark:text-dark-on-surface">{t('t3_bar1')}</span>
                <span className="font-mono text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">62%</span>
              </div>
              <div className="h-2 rounded-full bg-light-surface-container-high dark:bg-dark-surface-container-highest overflow-hidden">
                <div className="h-full w-[62%] rounded-full bg-light-shield-green dark:bg-shield-green" />
              </div>
            </div>
            <div>
              <div className="flex justify-between text-[12px] mb-1">
                <span className="font-medium text-light-on-surface dark:text-dark-on-surface">{t('t3_bar2')}</span>
                <span className="font-mono text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">26%</span>
              </div>
              <div className="h-2 rounded-full bg-light-surface-container-high dark:bg-dark-surface-container-highest overflow-hidden">
                <div className="h-full w-[26%] rounded-full bg-light-primary dark:bg-electric-blue" />
              </div>
            </div>
            <div>
              <div className="flex justify-between text-[12px] mb-1">
                <span className="font-medium text-light-on-surface dark:text-dark-on-surface">{t('t3_bar3')}</span>
                <span className="font-mono text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">12%</span>
              </div>
              <div className="h-2 rounded-full bg-light-surface-container-high dark:bg-dark-surface-container-highest overflow-hidden">
                <div className="h-full w-[12%] rounded-full bg-brand-purple" />
              </div>
            </div>
          </div>
        </section>

        {/* 4. REAL Local QR Code Generator */}
        <section className="p-6 rounded-2xl bg-light-surface-container-lowest/90 dark:bg-dark-surface-container/80 border border-light-outline-variant/50 dark:border-dark-outline-variant/70 flex flex-col justify-between gap-4">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-lg bg-brand-pink/15 text-brand-pink flex items-center justify-center">
                <span className="material-symbols-outlined text-[20px]" aria-hidden="true">qr_code_2</span>
              </div>
              <h2 className="text-[17px] font-semibold font-headline text-light-on-surface dark:text-dark-on-surface">
                {t('t4_title')}
              </h2>
            </div>
            <span className="text-[11px] font-mono font-semibold text-light-shield-green dark:text-shield-green">
              QR Real 100% local
            </span>
          </div>

          <div className="flex flex-col sm:flex-row items-center gap-5">
            <div className="p-2 rounded-xl bg-white border border-light-outline-variant/60 shrink-0 w-32 h-32 flex items-center justify-center">
              {qrDataUrl ? (
                <img src={qrDataUrl} alt="QR Code" className="w-28 h-28 block" />
              ) : (
                <span className="text-[11px] text-neutral-500">Generando...</span>
              )}
            </div>

            <div className="space-y-2.5 flex-1 min-w-0 w-full">
              <input
                type="text"
                value={qrInput}
                onChange={(e) => setQrInput(e.target.value)}
                placeholder="https://... o cualquier texto"
                aria-label="Texto o URL para código QR"
                className="w-full h-9 px-3 rounded-lg bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant/60 dark:border-dark-outline-variant text-[12px] font-mono text-light-on-surface dark:text-dark-on-surface focus:outline-none focus:border-light-primary dark:focus:border-electric-blue"
              />
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={handleDownloadQr}
                  disabled={!qrDataUrl}
                  className="h-9 px-3.5 rounded-lg bg-light-primary dark:bg-electric-blue text-white dark:text-dark-on-primary text-[12px] font-semibold hover:brightness-110 inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                >
                  <span className="material-symbols-outlined text-[15px]" aria-hidden="true">download</span>
                  <span>Descargar PNG</span>
                </button>
                <button
                  type="button"
                  onClick={() => copyText(`[${shareTitle}](${qrInput})`, t('t4_btn'))}
                  className="h-9 px-3.5 rounded-lg border border-light-outline-variant/60 dark:border-dark-outline-variant text-[12px] font-medium text-light-on-surface dark:text-dark-on-surface hover:bg-light-surface-container-high dark:hover:bg-dark-surface-container-high cursor-pointer"
                >
                  Copiar Markdown
                </button>
              </div>
            </div>
          </div>
        </section>
      </div>

      {/* Dev Toolkit: JWT Decoder, Regex Tester, Hash Generator, JSON/Text Diff */}
      <section className="p-6 rounded-2xl bg-light-surface-container-lowest/90 dark:bg-dark-surface-container/80 border border-light-outline-variant/50 dark:border-dark-outline-variant/70 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-lg bg-amber-500/15 text-amber-600 dark:text-amber-300 flex items-center justify-center">
              <span className="material-symbols-outlined text-[20px]" aria-hidden="true">developer_mode</span>
            </div>
            <div>
              <h2 className="text-[17px] font-semibold font-headline text-light-on-surface dark:text-dark-on-surface">
                Dev Toolkit Local (JWT · Regex · Hash · Diff)
              </h2>
              <p className="text-[12px] text-light-on-surface-variant dark:text-dark-on-surface-variant">
                Procesamiento 100% en tu dispositivo, sin enviar datos a servidores externos.
              </p>
            </div>
          </div>

          <div className="inline-flex rounded-lg border border-light-outline-variant/60 dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface-container-low p-0.5">
            {([
              { id: 'jwt', label: 'JWT' },
              { id: 'regex', label: 'Regex' },
              { id: 'hash', label: 'Hash SHA' },
              { id: 'diff', label: 'Diff' },
            ] as const).map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setDevTab(item.id)}
                className={`h-8 px-3 rounded-md text-[12px] font-semibold transition-colors cursor-pointer ${
                  devTab === item.id
                    ? 'bg-light-primary dark:bg-electric-blue text-white dark:text-dark-on-primary'
                    : 'text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-on-surface dark:hover:text-dark-on-surface'
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>
        </div>

        {devTab === 'jwt' && (
          <div className="space-y-3">
            <textarea
              value={jwtInput}
              onChange={(e) => setJwtInput(e.target.value)}
              rows={3}
              placeholder="Pegá un token JWT (header.payload.signature)..."
              className="w-full p-3 rounded-xl bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant/60 dark:border-dark-outline-variant text-[12px] font-mono break-all"
            />
            {!jwtDecoded.ok ? (
              <div className="p-3 rounded-lg bg-red-500/10 border border-red-500/30 text-[12px] text-red-600 dark:text-red-400">
                {jwtDecoded.error}
              </div>
            ) : (
              <div className="space-y-3">
                <div className={`text-[12px] font-semibold px-3 py-1.5 rounded-lg inline-flex items-center gap-1.5 ${
                  jwtDecoded.expired ? 'bg-red-500/15 text-red-600 dark:text-red-400' : 'bg-light-shield-green-bg dark:bg-shield-green-bg text-light-shield-green dark:text-shield-green'
                }`}>
                  <span className="material-symbols-outlined text-[15px]" aria-hidden="true">schedule</span>
                  <span>{jwtDecoded.expLabel}</span>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  <div>
                    <div className="text-[11px] font-semibold uppercase tracking-wider text-light-on-surface-variant dark:text-dark-on-surface-variant mb-1">Header</div>
                    <pre className="p-3 rounded-xl bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant/50 dark:border-dark-outline-variant text-[12px] font-mono overflow-x-auto">{jwtDecoded.header}</pre>
                  </div>
                  <div>
                    <div className="text-[11px] font-semibold uppercase tracking-wider text-light-on-surface-variant dark:text-dark-on-surface-variant mb-1">Payload</div>
                    <pre className="p-3 rounded-xl bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant/50 dark:border-dark-outline-variant text-[12px] font-mono overflow-x-auto">{jwtDecoded.payload}</pre>
                  </div>
                </div>
              </div>
            )}
          </div>
        )}

        {devTab === 'regex' && (
          <div className="space-y-3">
            <div className="flex flex-col sm:flex-row gap-2">
              <input
                type="text"
                value={regexPattern}
                onChange={(e) => setRegexPattern(e.target.value)}
                placeholder="Expresión regular"
                className="flex-1 h-9 px-3 rounded-lg bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant/60 dark:border-dark-outline-variant text-[12px] font-mono"
              />
              <input
                type="text"
                value={regexFlags}
                onChange={(e) => setRegexFlags(e.target.value)}
                placeholder="gi"
                className="w-24 h-9 px-3 rounded-lg bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant/60 dark:border-dark-outline-variant text-[12px] font-mono"
              />
            </div>
            <textarea
              value={regexText}
              onChange={(e) => setRegexText(e.target.value)}
              rows={3}
              placeholder="Texto de prueba..."
              className="w-full p-3 rounded-xl bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant/60 dark:border-dark-outline-variant text-[12px] font-mono"
            />
            {!regexResult.ok ? (
              <div className="text-[12px] text-red-600 dark:text-red-400 font-mono">{regexResult.error}</div>
            ) : (
              <div className="space-y-1.5">
                <div className="text-[12px] font-semibold text-light-on-surface dark:text-dark-on-surface">
                  Coincidencias: {regexResult.matches.length}
                </div>
                <div className="flex flex-wrap gap-2">
                  {regexResult.matches.map((m, i) => (
                    <span key={i} className="px-2.5 py-1 rounded-md bg-light-primary/15 dark:bg-electric-blue/20 text-light-primary dark:text-electric-blue text-[12px] font-mono">
                      {m.value} <span className="opacity-70">@{m.index}</span>
                    </span>
                  ))}
                  {regexResult.matches.length === 0 && (
                    <span className="text-[12px] text-light-on-surface-variant dark:text-dark-on-surface-variant">Sin coincidencias</span>
                  )}
                </div>
              </div>
            )}
          </div>
        )}

        {devTab === 'hash' && (
          <div className="space-y-3">
            <textarea
              value={hashInput}
              onChange={(e) => setHashInput(e.target.value)}
              rows={2}
              placeholder="Texto a hashear..."
              className="w-full p-3 rounded-xl bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant/60 dark:border-dark-outline-variant text-[12px] font-mono"
            />
            <div className="space-y-2">
              {['SHA-1', 'SHA-256', 'SHA-384', 'SHA-512'].map((alg) => (
                <div key={alg} className="p-2.5 rounded-lg bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant/50 dark:border-dark-outline-variant flex items-center justify-between gap-3">
                  <div className="min-w-0 flex-1">
                    <div className="text-[10px] font-mono font-bold text-light-primary dark:text-electric-blue">{alg}</div>
                    <div className="text-[11px] font-mono break-all text-light-on-surface dark:text-dark-on-surface">{hashes[alg] || '...'}</div>
                  </div>
                  <button
                    type="button"
                    onClick={() => copyText(hashes[alg] || '', `${alg} copiado`)}
                    className="h-7 px-2.5 rounded-md border border-light-outline-variant/60 dark:border-dark-outline-variant text-[11px] font-semibold shrink-0 cursor-pointer hover:bg-light-surface-container-high dark:hover:bg-dark-surface-container-high"
                  >
                    Copiar
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}

        {devTab === 'diff' && (
          <div className="space-y-3">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <textarea
                value={diffLeft}
                onChange={(e) => setDiffLeft(e.target.value)}
                rows={5}
                aria-label="Texto original"
                className="w-full p-3 rounded-xl bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant/60 dark:border-dark-outline-variant text-[12px] font-mono"
              />
              <textarea
                value={diffRight}
                onChange={(e) => setDiffRight(e.target.value)}
                rows={5}
                aria-label="Texto comparado"
                className="w-full p-3 rounded-xl bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant/60 dark:border-dark-outline-variant text-[12px] font-mono"
              />
            </div>
            <div className="rounded-xl border border-light-outline-variant/60 dark:border-dark-outline-variant overflow-hidden font-mono text-[12px]">
              {diffLines.map((line, i) => (
                <div
                  key={i}
                  className={`px-3 py-0.5 flex gap-3 ${
                    line.kind === 'del'
                      ? 'bg-red-500/15 text-red-700 dark:text-red-300'
                      : line.kind === 'add'
                      ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                      : 'text-light-on-surface-variant dark:text-dark-on-surface-variant'
                  }`}
                >
                  <span className="w-6 text-right opacity-60 select-none">{line.num}</span>
                  <span className="w-4 select-none">{line.kind === 'del' ? '-' : line.kind === 'add' ? '+' : ' '}</span>
                  <span className="whitespace-pre-wrap break-all">{line.text}</span>
                </div>
              ))}
            </div>
          </div>
        )}
      </section>
    </div>
  );
};
