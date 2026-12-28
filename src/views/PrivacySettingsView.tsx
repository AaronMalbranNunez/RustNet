import React from 'react';
import { SettingsLayout } from '../components/SettingsLayout';
import { ToggleSwitch } from '../components/ToggleSwitch';
import { useBrowser } from '../context/BrowserContext';
import type { SearchEngineId } from '../types/rustnet';

export const PrivacySettingsView: React.FC = () => {
  const { privacy, updatePrivacy, clearAllBrowsingData, resetAllPreferences, t } = useBrowser();

  return (
    <SettingsLayout
      activeRoute="settings-privacy"
      title={t('privacyTitle')}
      subtitle={t('privacySubtitle')}
      headerRight={
        <div className="inline-flex items-center gap-2 px-3.5 py-2 rounded-full bg-light-shield-green-bg dark:bg-shield-green-bg border border-light-shield-green-border dark:border-shield-green-border text-light-shield-green dark:text-shield-green text-[12px] font-semibold tabular-nums">
          <span className="material-symbols-outlined text-[16px] icon-filled" aria-hidden="true">
            verified_user
          </span>
          {privacy.totalBlockedAllTime.toLocaleString()} {t('totalBlocked')}
        </div>
      }
    >
      {/* Global Shields Defaults */}
      <div className="p-6 rounded-2xl bg-light-surface-container-lowest/90 dark:bg-dark-surface-container/80 border border-light-outline-variant/50 dark:border-dark-outline-variant/70 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-light-outline-variant/40 dark:border-dark-outline-variant/60">
          <div>
            <h2 className="text-[17px] font-semibold font-headline text-light-on-surface dark:text-dark-on-surface">
              {t('globalShieldsDefaults')}
            </h2>
            <p className="text-[13px] text-light-on-surface-variant dark:text-dark-on-surface-variant mt-0.5">
              {t('globalShieldsDesc')}
            </p>
          </div>
          <div className="inline-flex rounded-lg p-1 bg-light-surface-container-high dark:bg-dark-surface-container-low border border-light-outline-variant/50 dark:border-dark-outline-variant/70 shrink-0 self-start sm:self-auto">
            {(['standard', 'aggressive'] as const).map((level) => {
              const active = privacy.blockingLevel === level;
              return (
                <button
                  key={level}
                  type="button"
                  onClick={() => updatePrivacy({ blockingLevel: level })}
                  className={`px-3.5 py-1.5 rounded-md text-[12px] font-semibold transition-colors cursor-pointer ${
                    active
                      ? 'bg-light-primary dark:bg-electric-blue text-white dark:text-dark-on-primary shadow-sm'
                      : 'text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-on-surface dark:hover:text-dark-on-surface'
                  }`}
                >
                  {level === 'standard' ? t('standard') : t('aggressive')}
                </button>
              );
            })}
          </div>
        </div>

        <div className="divide-y divide-light-outline-variant/30 dark:divide-dark-outline-variant/50">
          <div className="py-3.5 flex items-center justify-between gap-4">
            <div>
              <div className="text-[14px] font-semibold text-light-on-surface dark:text-dark-on-surface">
                {t('httpsOnlyTitle')}
              </div>
              <div className="text-[12px] text-light-on-surface-variant dark:text-dark-on-surface-variant">
                {t('httpsOnlyDesc')}
              </div>
            </div>
            <ToggleSwitch
              checked={privacy.httpsOnly}
              onChange={() => updatePrivacy({ httpsOnly: !privacy.httpsOnly })}
              ariaLabel={t('httpsOnlyTitle')}
              variant="shield"
            />
          </div>

          <div className="py-3.5 flex items-center justify-between gap-4">
            <div>
              <div className="text-[14px] font-semibold text-light-on-surface dark:text-dark-on-surface">
                {t('antiFpTitle')}
              </div>
              <div className="text-[12px] text-light-on-surface-variant dark:text-dark-on-surface-variant">
                {t('antiFpDesc')}
              </div>
            </div>
            <ToggleSwitch
              checked={privacy.antiFingerprint}
              onChange={() => updatePrivacy({ antiFingerprint: !privacy.antiFingerprint })}
              ariaLabel={t('antiFpTitle')}
              variant="shield"
            />
          </div>

          <div className="py-3.5 flex items-center justify-between gap-4">
            <div>
              <div className="text-[14px] font-semibold text-light-on-surface dark:text-dark-on-surface">
                {t('webrtcTitle')}
              </div>
              <div className="text-[12px] text-light-on-surface-variant dark:text-dark-on-surface-variant">
                {t('webrtcDesc')}
              </div>
            </div>
            <ToggleSwitch
              checked={privacy.preventWebRtc}
              onChange={() => updatePrivacy({ preventWebRtc: !privacy.preventWebRtc })}
              ariaLabel={t('webrtcTitle')}
              variant="shield"
            />
          </div>
        </div>
      </div>

      {/* Search & Telemetry */}
      <div className="p-6 rounded-2xl bg-light-surface-container-lowest/90 dark:bg-dark-surface-container/80 border border-light-outline-variant/50 dark:border-dark-outline-variant/70 space-y-2">
        <h2 className="text-[17px] font-semibold font-headline text-light-on-surface dark:text-dark-on-surface pb-2">
          {t('searchTelemetryTitle')}
        </h2>

        <div className="divide-y divide-light-outline-variant/30 dark:divide-dark-outline-variant/50">
          <div className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <div className="text-[14px] font-semibold text-light-on-surface dark:text-dark-on-surface">
                {t('defaultSearchEngine')}
              </div>
              <div className="text-[12px] text-light-on-surface-variant dark:text-dark-on-surface-variant">
                {t('defaultSearchEngineDesc')}
              </div>
            </div>
            <select
              value={privacy.searchEngine || 'google'}
              onChange={(e) => updatePrivacy({ searchEngine: e.target.value as SearchEngineId })}
              aria-label={t('defaultSearchEngine')}
              className="h-9 px-3 rounded-lg bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant/60 dark:border-dark-outline-variant text-[13px] font-semibold text-light-on-surface dark:text-dark-on-surface cursor-pointer self-start sm:self-auto"
            >
              <option value="google">Google</option>
              <option value="rustnet">{t('engineRustNetDesc')}</option>
              <option value="brave">Brave Search</option>
              <option value="bing">Bing</option>
            </select>
          </div>

          <div className="py-3.5 flex items-center justify-between gap-4">
            <div>
              <div className="text-[14px] font-semibold text-light-on-surface dark:text-dark-on-surface">
                {t('stripParamsTitle')}
              </div>
              <div className="text-[12px] text-light-on-surface-variant dark:text-dark-on-surface-variant">
                {t('stripParamsDesc')}
              </div>
            </div>
            <ToggleSwitch
              checked={privacy.stripTrackingParams}
              onChange={() => updatePrivacy({ stripTrackingParams: !privacy.stripTrackingParams })}
              ariaLabel={t('stripParamsTitle')}
              variant="primary"
            />
          </div>

          <div className="py-3.5 flex items-center justify-between gap-4">
            <div>
              <div className="text-[14px] font-semibold text-light-on-surface dark:text-dark-on-surface">
                {t('instantAnswersTitle')}
              </div>
              <div className="text-[12px] text-light-on-surface-variant dark:text-dark-on-surface-variant">
                {t('instantAnswersDesc')}
              </div>
            </div>
            <ToggleSwitch
              checked={privacy.privateInstantAnswers}
              onChange={() => updatePrivacy({ privateInstantAnswers: !privacy.privateInstantAnswers })}
              ariaLabel={t('instantAnswersTitle')}
              variant="primary"
            />
          </div>
        </div>
      </div>

      {/* Browsing Data & Reset */}
      <div className="p-6 rounded-2xl bg-light-surface-container-lowest/90 dark:bg-dark-surface-container/80 border border-light-outline-variant/50 dark:border-dark-outline-variant/70 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-[17px] font-semibold font-headline text-light-on-surface dark:text-dark-on-surface">
            {t('browsingDataTitle')}
          </h2>
          <p className="text-[13px] text-light-on-surface-variant dark:text-dark-on-surface-variant mt-0.5">
            {t('browsingDataDesc')}
          </p>
        </div>
        <div className="flex flex-wrap gap-2.5 shrink-0">
          <button
            type="button"
            onClick={clearAllBrowsingData}
            className="h-9 px-4 rounded-lg bg-light-surface-container-high dark:bg-dark-surface-container-high border border-light-outline-variant/60 dark:border-dark-outline-variant text-[13px] font-semibold text-light-on-surface dark:text-dark-on-surface hover:border-red-400 hover:text-red-500 transition-colors cursor-pointer"
          >
            {t('clearBrowsingData')}
          </button>
          <button
            type="button"
            onClick={resetAllPreferences}
            className="h-9 px-4 rounded-lg bg-light-primary dark:bg-electric-blue text-white dark:text-dark-on-primary text-[13px] font-semibold hover:brightness-110 transition-all cursor-pointer"
          >
            {t('resetPreferences')}
          </button>
        </div>
      </div>
    </SettingsLayout>
  );
};
