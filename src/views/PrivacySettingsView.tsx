import React from 'react';
import { SettingsLayout } from '../components/SettingsLayout';
import { ToggleSwitch } from '../components/ToggleSwitch';
import { useBrowser } from '../context/BrowserContext';

export const PrivacySettingsView: React.FC = () => {
  const { privacy, updatePrivacy, clearAllBrowsingData, resetAllPreferences } = useBrowser();

  return (
    <SettingsLayout
      activeRoute="settings-privacy"
      title="Privacy & Shields"
      subtitle="Global protection defaults applied to every tab and search query."
      headerRight={
        <div className="inline-flex items-center gap-2 px-3.5 py-2 rounded-full bg-light-shield-green-bg dark:bg-shield-green-bg border border-light-shield-green-border dark:border-shield-green-border text-light-shield-green dark:text-shield-green text-[12px] font-semibold tabular-nums">
          <span className="material-symbols-outlined text-[16px] icon-filled" aria-hidden="true">
            verified_user
          </span>
          {privacy.totalBlockedAllTime.toLocaleString()} total blocked
        </div>
      }
    >
      {/* Global Shields Defaults */}
      <div className="p-6 rounded-2xl bg-light-surface-container-lowest/90 dark:bg-dark-surface-container/80 border border-light-outline-variant/50 dark:border-dark-outline-variant/70 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-light-outline-variant/40 dark:border-dark-outline-variant/60">
          <div>
            <h2 className="text-[17px] font-semibold font-headline text-light-on-surface dark:text-dark-on-surface">
              Global Shields Defaults
            </h2>
            <p className="text-[13px] text-light-on-surface-variant dark:text-dark-on-surface-variant mt-0.5">
              Choose how strictly RustNet blocks third-party scripts and ad beacons.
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
                  className={`px-3.5 py-1.5 rounded-md text-[12px] font-semibold capitalize transition-colors cursor-pointer ${
                    active
                      ? 'bg-light-primary dark:bg-electric-blue text-white dark:text-dark-on-primary shadow-sm'
                      : 'text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-on-surface dark:hover:text-dark-on-surface'
                  }`}
                >
                  {level}
                </button>
              );
            })}
          </div>
        </div>

        <div className="divide-y divide-light-outline-variant/30 dark:divide-dark-outline-variant/50">
          <div className="py-3.5 flex items-center justify-between gap-4">
            <div>
              <div className="text-[14px] font-semibold text-light-on-surface dark:text-dark-on-surface">
                HTTPS-Only Mode
              </div>
              <div className="text-[12px] text-light-on-surface-variant dark:text-dark-on-surface-variant">
                Automatically upgrade plaintext HTTP requests to encrypted TLS 1.3.
              </div>
            </div>
            <ToggleSwitch
              checked={privacy.httpsOnly}
              onChange={() => updatePrivacy({ httpsOnly: !privacy.httpsOnly })}
              ariaLabel="HTTPS-Only Mode"
              variant="shield"
            />
          </div>

          <div className="py-3.5 flex items-center justify-between gap-4">
            <div>
              <div className="text-[14px] font-semibold text-light-on-surface dark:text-dark-on-surface">
                Anti-Fingerprinting
              </div>
              <div className="text-[12px] text-light-on-surface-variant dark:text-dark-on-surface-variant">
                Randomize canvas, audio, and WebGL readouts to break cross-site device IDs.
              </div>
            </div>
            <ToggleSwitch
              checked={privacy.antiFingerprint}
              onChange={() => updatePrivacy({ antiFingerprint: !privacy.antiFingerprint })}
              ariaLabel="Anti-Fingerprinting"
              variant="shield"
            />
          </div>

          <div className="py-3.5 flex items-center justify-between gap-4">
            <div>
              <div className="text-[14px] font-semibold text-light-on-surface dark:text-dark-on-surface">
                Prevent WebRTC IP Leaks
              </div>
              <div className="text-[12px] text-light-on-surface-variant dark:text-dark-on-surface-variant">
                Restrict peer-to-peer WebRTC candidates to proxied public interfaces.
              </div>
            </div>
            <ToggleSwitch
              checked={privacy.preventWebRtc}
              onChange={() => updatePrivacy({ preventWebRtc: !privacy.preventWebRtc })}
              ariaLabel="Prevent WebRTC IP Leaks"
              variant="shield"
            />
          </div>
        </div>
      </div>

      {/* Search & Telemetry */}
      <div className="p-6 rounded-2xl bg-light-surface-container-lowest/90 dark:bg-dark-surface-container/80 border border-light-outline-variant/50 dark:border-dark-outline-variant/70 space-y-2">
        <h2 className="text-[17px] font-semibold font-headline text-light-on-surface dark:text-dark-on-surface pb-2">
          Search &amp; Telemetry
        </h2>

        <div className="divide-y divide-light-outline-variant/30 dark:divide-dark-outline-variant/50">
          <div className="py-3.5 flex items-center justify-between gap-4">
            <div>
              <div className="text-[14px] font-semibold text-light-on-surface dark:text-dark-on-surface">
                Strip URL Tracking Parameters
              </div>
              <div className="text-[12px] text-light-on-surface-variant dark:text-dark-on-surface-variant">
                Remove utm_*, fbclid, gclid, and referral tags on navigation and copy.
              </div>
            </div>
            <ToggleSwitch
              checked={privacy.stripTrackingParams}
              onChange={() => updatePrivacy({ stripTrackingParams: !privacy.stripTrackingParams })}
              ariaLabel="Strip URL Tracking Parameters"
              variant="primary"
            />
          </div>

          <div className="py-3.5 flex items-center justify-between gap-4">
            <div>
              <div className="text-[14px] font-semibold text-light-on-surface dark:text-dark-on-surface">
                Private Instant Answers
              </div>
              <div className="text-[12px] text-light-on-surface-variant dark:text-dark-on-surface-variant">
                Display curated summary cards beside search results without profiling queries.
              </div>
            </div>
            <ToggleSwitch
              checked={privacy.privateInstantAnswers}
              onChange={() => updatePrivacy({ privateInstantAnswers: !privacy.privateInstantAnswers })}
              ariaLabel="Private Instant Answers"
              variant="primary"
            />
          </div>
        </div>
      </div>

      {/* Browsing Data & Reset */}
      <div className="p-6 rounded-2xl bg-light-surface-container-lowest/90 dark:bg-dark-surface-container/80 border border-light-outline-variant/50 dark:border-dark-outline-variant/70 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-[17px] font-semibold font-headline text-light-on-surface dark:text-dark-on-surface">
            Browsing Data &amp; Reset
          </h2>
          <p className="text-[13px] text-light-on-surface-variant dark:text-dark-on-surface-variant mt-0.5">
            Clear local history and downloads immediately, or restore RustNet defaults.
          </p>
        </div>
        <div className="flex flex-wrap gap-2.5 shrink-0">
          <button
            type="button"
            onClick={clearAllBrowsingData}
            className="h-9 px-4 rounded-lg bg-light-surface-container-high dark:bg-dark-surface-container-high border border-light-outline-variant/60 dark:border-dark-outline-variant text-[13px] font-semibold text-light-on-surface dark:text-dark-on-surface hover:border-red-400 hover:text-red-500 transition-colors cursor-pointer"
          >
            Clear Browsing Data
          </button>
          <button
            type="button"
            onClick={resetAllPreferences}
            className="h-9 px-4 rounded-lg bg-light-primary dark:bg-electric-blue text-white dark:text-dark-on-primary text-[13px] font-semibold hover:brightness-110 transition-all cursor-pointer"
          >
            Reset All Preferences
          </button>
        </div>
      </div>
    </SettingsLayout>
  );
};
