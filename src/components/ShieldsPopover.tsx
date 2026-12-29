import React, { useEffect, useRef } from 'react';
import { useBrowser } from '../context/BrowserContext';
import { BLOCKED_DOMAINS } from '../data/seedData';
import { ToggleSwitch } from './ToggleSwitch';

export const ShieldsPopover: React.FC = () => {
  const {
    shieldsOpen,
    setShieldsOpen,
    shields,
    toggleShieldField,
    activeDomain,
    openSettingsTab,
    currentBlockedCount,
    t,
  } = useBrowser();

  const panelRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!shieldsOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setShieldsOpen(false);
    };
    const onMouseDown = (e: MouseEvent) => {
      const target = e.target as HTMLElement;
      if (target.closest('[data-shields-trigger="true"]')) return;
      if (panelRef.current && !panelRef.current.contains(target)) {
        setShieldsOpen(false);
      }
    };
    document.addEventListener('keydown', onKeyDown);
    document.addEventListener('mousedown', onMouseDown);
    return () => {
      document.removeEventListener('keydown', onKeyDown);
      document.removeEventListener('mousedown', onMouseDown);
    };
  }, [shieldsOpen, setShieldsOpen]);

  if (!shieldsOpen) return null;

  const isUp = shields.siteEnabled;
  const trackersCount = isUp && shields.blockTrackers ? currentBlockedCount : 0;
  const scriptsCount = isUp && shields.blockTrackers ? shields.scriptsBlocked : 0;
  const fpCount = isUp && shields.blockFingerprinting ? shields.fingerprintsBlocked : 0;

  return (
    <div
      ref={panelRef}
      role="dialog"
      aria-label={t('shieldsUp')}
      className="fixed top-[calc(env(safe-area-inset-top)+62px)] sm:top-[92px] right-4 z-50 w-[336px] max-w-[calc(100vw-2rem)] max-h-[calc(100vh-80px)] sm:max-h-[calc(100vh-110px)] overflow-y-auto bg-light-surface-container-lowest/95 dark:bg-dark-surface-container/95 backdrop-blur-xl rounded-xl border border-light-outline-variant/60 dark:border-dark-outline-variant shadow-[0_24px_56px_-12px_rgba(0,0,0,0.45)]"
    >
      {/* Master Header */}
      <div className="px-4 py-4 border-b border-light-outline-variant/40 dark:border-dark-outline-variant/60 flex items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <div
            className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 border transition-colors ${
              isUp
                ? 'bg-light-shield-green-bg dark:bg-shield-green-bg text-light-shield-green dark:text-shield-green border-light-shield-green-border dark:border-shield-green-border'
                : 'bg-light-surface-container-high dark:bg-dark-surface-container-highest text-light-on-surface-variant dark:text-dark-on-surface-variant border-light-outline-variant dark:border-dark-outline-variant'
            }`}
          >
            <span className="material-symbols-outlined text-[22px] icon-filled" aria-hidden="true">
              {isUp ? 'verified_user' : 'gpp_bad'}
            </span>
          </div>
          <div className="min-w-0">
            <h2 className="text-[14px] font-semibold text-light-on-surface dark:text-dark-on-surface leading-tight truncate">
              {isUp ? t('shieldsUp') : t('shieldsDown')}
            </h2>
            <p className="text-[12px] font-mono text-light-on-surface-variant dark:text-dark-on-surface-variant truncate">
              {activeDomain}
            </p>
          </div>
        </div>
        <ToggleSwitch
          checked={isUp}
          onChange={() => toggleShieldField('siteEnabled')}
          ariaLabel={t('shieldsActive')}
          variant="shield"
          size="md"
        />
      </div>

      {/* 3-Column Metrics */}
      <div className="grid grid-cols-3 divide-x divide-light-outline-variant/30 dark:divide-dark-outline-variant/50 border-b border-light-outline-variant/40 dark:border-dark-outline-variant/60 bg-light-surface-container-low/60 dark:bg-dark-surface-container-low/60">
        <div className="py-3 px-2 text-center">
          <div className="text-[20px] font-semibold font-display tabular-nums text-light-shield-green dark:text-shield-green leading-tight">
            {trackersCount}
          </div>
          <div className="text-[11px] text-light-on-surface-variant dark:text-dark-on-surface-variant mt-0.5">
            {t('trackers')}
          </div>
        </div>
        <div className="py-3 px-2 text-center">
          <div className="text-[20px] font-semibold font-display tabular-nums text-light-on-surface dark:text-dark-on-surface leading-tight">
            {scriptsCount}
          </div>
          <div className="text-[11px] text-light-on-surface-variant dark:text-dark-on-surface-variant mt-0.5">
            {t('scripts')}
          </div>
        </div>
        <div className="py-3 px-2 text-center">
          <div className="text-[20px] font-semibold font-display tabular-nums text-light-on-surface dark:text-dark-on-surface leading-tight">
            {fpCount}
          </div>
          <div className="text-[11px] text-light-on-surface-variant dark:text-dark-on-surface-variant mt-0.5">
            {t('fingerprints')}
          </div>
        </div>
      </div>

      {/* Per-Site Controls */}
      <div className={`px-4 py-3 space-y-3 border-b border-light-outline-variant/40 dark:border-dark-outline-variant/60 transition-opacity ${isUp ? 'opacity-100' : 'opacity-50'}`}>
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="material-symbols-outlined text-[16px] text-light-on-surface-variant dark:text-dark-on-surface-variant shrink-0" aria-hidden="true">
              block
            </span>
            <span className="text-[13px] font-medium text-light-on-surface dark:text-dark-on-surface truncate">
              {t('blockTrackersAds')}
            </span>
          </div>
          <ToggleSwitch
            checked={shields.blockTrackers}
            disabled={!isUp}
            onChange={() => toggleShieldField('blockTrackers')}
            ariaLabel={t('blockTrackersAds')}
            variant="shield"
            size="sm"
          />
        </div>

        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="material-symbols-outlined text-[16px] text-light-on-surface-variant dark:text-dark-on-surface-variant shrink-0" aria-hidden="true">
              lock
            </span>
            <span className="text-[13px] font-medium text-light-on-surface dark:text-dark-on-surface truncate">
              {t('upgradeHttps')}
            </span>
          </div>
          <ToggleSwitch
            checked={shields.httpsUpgrade}
            disabled={!isUp}
            onChange={() => toggleShieldField('httpsUpgrade')}
            ariaLabel={t('upgradeHttps')}
            variant="shield"
            size="sm"
          />
        </div>

        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="material-symbols-outlined text-[16px] text-light-on-surface-variant dark:text-dark-on-surface-variant shrink-0" aria-hidden="true">
              fingerprint
            </span>
            <span className="text-[13px] font-medium text-light-on-surface dark:text-dark-on-surface truncate">
              {t('blockFingerprinting')}
            </span>
          </div>
          <ToggleSwitch
            checked={shields.blockFingerprinting}
            disabled={!isUp}
            onChange={() => toggleShieldField('blockFingerprinting')}
            ariaLabel={t('blockFingerprinting')}
            variant="shield"
            size="sm"
          />
        </div>
      </div>

      {/* Recently Blocked Domains */}
      <div className="px-4 py-3 space-y-2 border-b border-light-outline-variant/40 dark:border-dark-outline-variant/60">
        <div className="text-[11px] font-semibold uppercase tracking-wider text-light-on-surface-variant dark:text-dark-on-surface-variant">
          {t('recentlyBlocked')}
        </div>
        <div className="space-y-1.5">
          {BLOCKED_DOMAINS.map((domain) => (
            <div
              key={domain}
              className="flex items-center justify-between gap-2 text-[12px] font-mono text-light-on-surface-variant dark:text-dark-on-surface-variant"
            >
              <span className="truncate">{domain}</span>
              <span
                className={`text-[10px] font-sans font-semibold px-1.5 py-0.5 rounded shrink-0 ${
                  isUp && shields.blockTrackers
                    ? 'bg-light-shield-green-bg dark:bg-shield-green-bg text-light-shield-green dark:text-shield-green'
                    : 'bg-light-surface-container-high dark:bg-dark-surface-container-highest text-light-on-surface-variant dark:text-dark-on-surface-variant'
                }`}
              >
                {isUp && shields.blockTrackers ? t('blockedBadge') : t('allowedBadge')}
              </span>
            </div>
          ))}
        </div>
      </div>

      {/* Footer */}
      <div className="px-4 py-2.5 flex items-center justify-between bg-light-surface-container-low/80 dark:bg-dark-surface-container-low/80">
        <button
          type="button"
          onClick={() => {
            setShieldsOpen(false);
            openSettingsTab('settings-privacy');
          }}
          className="inline-flex items-center gap-1.5 text-[12px] font-medium text-light-primary dark:text-electric-blue hover:underline cursor-pointer"
        >
          <span className="material-symbols-outlined text-[15px]" aria-hidden="true">settings</span>
          {t('globalPrivacySettings')}
        </button>
        <span className="text-[11px] font-mono text-light-on-surface-variant dark:text-dark-on-surface-variant">
          v1.8
        </span>
      </div>
    </div>
  );
};
