import React, { useState } from 'react';
import { InfoTooltip } from '../components/InfoTooltip';
import { SettingsLayout } from '../components/SettingsLayout';
import { ToggleSwitch } from '../components/ToggleSwitch';
import { useBrowser } from '../context/BrowserContext';
import { BROWSER_IMPORT_DATA, PASSWORD_VAULT_ITEMS, RECOVERY_WORDS } from '../data/seedData';

type SourceBrowser = keyof typeof BROWSER_IMPORT_DATA;

export const AccountImportView: React.FC = () => {
  const { sync, toggleSync, showToast, t } = useBrowser();
  const [source, setSource] = useState<SourceBrowser>('chrome');
  const [importChecks, setImportChecks] = useState({
    pw: true,
    hist: true,
    bm: true,
    af: false,
  });
  const [importSuccess, setImportSuccess] = useState<string | null>(null);
  const [recoveryOpen, setRecoveryOpen] = useState(false);
  const [revealedIds, setRevealedIds] = useState<Record<string, boolean>>({});

  const selectedData = BROWSER_IMPORT_DATA[source];

  const handleImport = () => {
    const parts: string[] = [];
    if (importChecks.pw) parts.push(selectedData.pw);
    if (importChecks.hist) parts.push(selectedData.hist);
    if (importChecks.bm) parts.push(selectedData.bm);
    if (importChecks.af) parts.push(selectedData.af);
    if (parts.length === 0) {
      showToast(t('selectCategoryToast'));
      return;
    }
    const msg = `${t('importedFrom')} ${selectedData.label}: ${parts.join(', ')}`;
    setImportSuccess(msg);
    showToast(`${t('importedFrom')} ${selectedData.label}`);
  };

  const toggleReveal = (id: string) => {
    setRevealedIds((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const handleCopySecret = (domain: string, secret: string) => {
    if (navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(secret).catch(() => {});
    }
    showToast(`${t('copiedVaultToast')} ${domain}`);
  };

  return (
    <SettingsLayout
      activeRoute="settings-account"
      title={t('accountTitle')}
      subtitle={t('accountSubtitle')}
    >
      {/* Account & Sync Card */}
      <div className="p-6 rounded-2xl bg-light-surface-container-lowest/90 dark:bg-dark-surface-container/80 border border-light-outline-variant/50 dark:border-dark-outline-variant/70 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-light-outline-variant/40 dark:border-dark-outline-variant/60">
          <div className="flex items-center gap-3.5">
            <div className="w-12 h-12 rounded-full bg-gradient-to-br from-electric-blue via-brand-purple to-brand-pink text-white font-bold font-display text-[16px] flex items-center justify-center shrink-0">
              MS
            </div>
            <div>
              <h2 className="text-[17px] font-semibold font-headline text-light-on-surface dark:text-dark-on-surface">
                Mateo Silva
              </h2>
              <p className="text-[12px] font-mono text-light-on-surface-variant dark:text-dark-on-surface-variant">
                mateo@rustnet.dev · Vault Key AES-256-GCM
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setRecoveryOpen(true)}
            title={t('tipRecoveryPhrase')}
            className="h-9 px-4 rounded-lg bg-light-surface-container-high dark:bg-dark-surface-container-high border border-light-outline-variant/60 dark:border-dark-outline-variant text-[12px] font-semibold text-light-on-surface dark:text-dark-on-surface hover:border-brand-purple transition-colors inline-flex items-center gap-1.5 self-start sm:self-auto cursor-pointer"
          >
            <span className="material-symbols-outlined text-[16px] text-brand-purple" aria-hidden="true">
              key
            </span>
            {t('recoveryPhrase')}
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {([
            { key: 'passwords', label: t('syncPasswords'), tip: t('tipSyncPasswords'), icon: 'vpn_key' },
            { key: 'history', label: t('syncHistory'), tip: t('tipSyncHistory'), icon: 'history' },
            { key: 'bookmarks', label: t('syncBookmarks'), tip: t('tipSyncBookmarks'), icon: 'bookmarks' },
            { key: 'openTabs', label: t('syncOpenTabs'), tip: t('tipSyncOpenTabs'), icon: 'tab' },
          ] as const).map((item) => (
            <div
              key={item.key}
              className="p-3.5 rounded-xl bg-light-surface-container-low/80 dark:bg-dark-surface-container-low border border-light-outline-variant/40 dark:border-dark-outline-variant/60 flex items-center justify-between gap-3"
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <span className="material-symbols-outlined text-[18px] text-light-primary dark:text-electric-blue shrink-0" aria-hidden="true">
                  {item.icon}
                </span>
                <span className="text-[13px] font-medium text-light-on-surface dark:text-dark-on-surface inline-flex items-center min-w-0">
                  <span className="truncate">{item.label}</span>
                  <InfoTooltip text={item.tip} />
                </span>
              </div>
              <ToggleSwitch
                checked={sync[item.key]}
                onChange={() => toggleSync(item.key)}
                ariaLabel={`${t('syncPrefix')} ${item.label}`}
                size="sm"
              />
            </div>
          ))}
        </div>
      </div>

      {/* Import from Another Browser */}
      <div className="p-6 rounded-2xl bg-light-surface-container-lowest/90 dark:bg-dark-surface-container/80 border border-light-outline-variant/50 dark:border-dark-outline-variant/70 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-[17px] font-semibold font-headline text-light-on-surface dark:text-dark-on-surface inline-flex items-center">
              {t('importTitle')}
              <InfoTooltip text={t('tipImportBrowser')} />
            </h2>
            <p className="text-[13px] text-light-on-surface-variant dark:text-dark-on-surface-variant">
              {t('importDesc')}
            </p>
          </div>
          <select
            value={source}
            onChange={(e) => {
              setSource(e.target.value as SourceBrowser);
              setImportSuccess(null);
            }}
            aria-label={t('sourceBrowserLabel')}
            className="h-9 px-3 rounded-lg bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant/60 dark:border-dark-outline-variant text-[13px] font-semibold text-light-on-surface dark:text-dark-on-surface cursor-pointer self-start sm:self-auto"
          >
            <option value="chrome">Google Chrome</option>
            <option value="firefox">Mozilla Firefox</option>
            <option value="brave">Brave Browser</option>
            <option value="edge">Microsoft Edge</option>
          </select>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {([
            { key: 'pw', label: t('importPasswords'), count: selectedData.pw },
            { key: 'hist', label: t('importHistory'), count: selectedData.hist },
            { key: 'bm', label: t('importBookmarks'), count: selectedData.bm },
            { key: 'af', label: t('importAutofill'), count: selectedData.af },
          ] as const).map((item) => (
            <label
              key={item.key}
              className="p-3 rounded-xl bg-light-surface-container-low/70 dark:bg-dark-surface-container-low border border-light-outline-variant/40 dark:border-dark-outline-variant/60 flex items-center justify-between gap-3 cursor-pointer"
            >
              <span className="flex items-center gap-2.5">
                <input
                  type="checkbox"
                  checked={importChecks[item.key]}
                  onChange={() =>
                    setImportChecks((prev) => ({ ...prev, [item.key]: !prev[item.key] }))
                  }
                  className="w-4 h-4 accent-light-primary dark:accent-electric-blue rounded"
                />
                <span className="text-[13px] font-medium text-light-on-surface dark:text-dark-on-surface">
                  {item.label}
                </span>
              </span>
              <span className="text-[12px] font-mono text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
                {item.count}
              </span>
            </label>
          ))}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          {importSuccess ? (
            <span className="inline-flex items-center gap-1.5 text-[12px] font-semibold text-light-shield-green dark:text-shield-green">
              <span className="material-symbols-outlined text-[16px] icon-filled" aria-hidden="true">check_circle</span>
              {importSuccess}
            </span>
          ) : (
            <span className="text-[12px] text-light-on-surface-variant dark:text-dark-on-surface-variant">
              {t('sourceProfilePrefix')} {selectedData.label} ({t('localProfileSuffix')})
            </span>
          )}
          <button
            type="button"
            onClick={handleImport}
            className="h-9 px-4 rounded-lg bg-light-primary dark:bg-electric-blue text-white dark:text-dark-on-primary text-[13px] font-semibold hover:brightness-110 transition-all cursor-pointer"
          >
            {t('importSelected')}
          </button>
        </div>
      </div>

      {/* Password Vault Preview */}
      <div className="p-6 rounded-2xl bg-light-surface-container-lowest/90 dark:bg-dark-surface-container/80 border border-light-outline-variant/50 dark:border-dark-outline-variant/70 space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-[17px] font-semibold font-headline text-light-on-surface dark:text-dark-on-surface">
            {t('vaultPreviewTitle')}
          </h2>
          <span className="text-[12px] font-mono text-light-shield-green dark:text-shield-green">
            {t('vaultLocked')}
          </span>
        </div>

        <div className="divide-y divide-light-outline-variant/30 dark:divide-dark-outline-variant/50">
          {PASSWORD_VAULT_ITEMS.map((entry) => {
            const revealed = Boolean(revealedIds[entry.id]);
            return (
              <div key={entry.id} className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="min-w-0">
                  <div className="text-[14px] font-semibold text-light-on-surface dark:text-dark-on-surface">
                    {entry.domain}
                  </div>
                  <div className="text-[12px] font-mono text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    {entry.username}
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <span className="px-2.5 py-1 rounded bg-light-surface-container-low dark:bg-dark-surface-container-low font-mono text-[12px] text-light-on-surface dark:text-dark-on-surface">
                    {revealed ? entry.secret : '••••••••••••'}
                  </span>
                  <button
                    type="button"
                    onClick={() => toggleReveal(entry.id)}
                    aria-label={revealed ? t('hidePassword') : t('revealPassword')}
                    className="w-8 h-8 rounded-lg flex items-center justify-center bg-light-surface-container-high dark:bg-dark-surface-container-high text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-on-surface dark:hover:text-dark-on-surface cursor-pointer"
                  >
                    <span className="material-symbols-outlined text-[17px]" aria-hidden="true">
                      {revealed ? 'visibility_off' : 'visibility'}
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleCopySecret(entry.domain, entry.secret)}
                    aria-label={`${t('copyPassword')} ${entry.domain}`}
                    className="w-8 h-8 rounded-lg flex items-center justify-center bg-light-surface-container-high dark:bg-dark-surface-container-high text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-primary dark:hover:text-electric-blue cursor-pointer"
                  >
                    <span className="material-symbols-outlined text-[17px]" aria-hidden="true">content_copy</span>
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Recovery Phrase Modal */}
      {recoveryOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={t('recoveryPhrase')}
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setRecoveryOpen(false)}
        >
          <div
            className="w-full max-w-lg rounded-2xl bg-light-surface-container-lowest dark:bg-dark-surface-container border border-light-outline-variant/60 dark:border-dark-outline-variant p-6 space-y-5 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-2">
              <div>
                <h3 className="text-[19px] font-bold font-headline text-light-on-surface dark:text-dark-on-surface">
                  {t('recoveryModalTitle')}
                </h3>
                <p className="text-[12px] text-light-on-surface-variant dark:text-dark-on-surface-variant mt-0.5">
                  {t('recoveryModalDesc')}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setRecoveryOpen(false)}
                aria-label={t('close')}
                className="w-8 h-8 rounded-lg flex items-center justify-center hover:bg-light-surface-container-high dark:hover:bg-dark-surface-container-high cursor-pointer"
              >
                <span className="material-symbols-outlined text-[20px]" aria-hidden="true">close</span>
              </button>
            </div>

            <div className="grid grid-cols-3 gap-2.5">
              {RECOVERY_WORDS.map((word, idx) => (
                <div
                  key={word}
                  className="px-3 py-2 rounded-lg bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant/40 dark:border-dark-outline-variant/60 flex items-center gap-2 text-[13px] font-mono"
                >
                  <span className="text-[11px] text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
                    {idx + 1}.
                  </span>
                  <span className="font-semibold text-light-on-surface dark:text-dark-on-surface">{word}</span>
                </div>
              ))}
            </div>

            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => {
                  if (navigator.clipboard?.writeText) {
                    navigator.clipboard.writeText(RECOVERY_WORDS.join(' ')).catch(() => {});
                  }
                  showToast(t('copiedRecoveryToast'));
                }}
                className="h-9 px-4 rounded-lg bg-light-surface-container-high dark:bg-dark-surface-container-high text-[13px] font-semibold text-light-on-surface dark:text-dark-on-surface cursor-pointer"
              >
                {t('copyPhrase')}
              </button>
              <button
                type="button"
                onClick={() => setRecoveryOpen(false)}
                className="h-9 px-4 rounded-lg bg-light-primary dark:bg-electric-blue text-white dark:text-dark-on-primary text-[13px] font-semibold cursor-pointer"
              >
                {t('done')}
              </button>
            </div>
          </div>
        </div>
      )}
    </SettingsLayout>
  );
};
