import React, { useState } from 'react';
import { useBrowser } from '../context/BrowserContext';
import { usePWAInstall } from '../hooks/usePWAInstall';

interface PWAInstallButtonProps {
  compact?: boolean;
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({ compact = false }) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const { t } = useBrowser();
  const [showGuide, setShowGuide] = useState(false);

  if (isInstalled) return null;

  const handleClick = async () => {
    if (isInstallable) {
      await install();
    } else {
      setShowGuide(true);
    }
  };

  return (
    <>
      <button
        type="button"
        onClick={handleClick}
        title={t('installOnPc')}
        aria-label={t('installOnPc')}
        className={
          compact
            ? 'h-8 px-2.5 rounded-md inline-flex items-center gap-1.5 text-[12px] font-semibold bg-light-primary/12 dark:bg-electric-blue/15 text-light-primary dark:text-electric-blue hover:bg-light-primary/20 dark:hover:bg-electric-blue/25 transition-colors whitespace-nowrap shrink-0 cursor-pointer'
            : 'h-9 px-4 rounded-lg inline-flex items-center gap-2 text-[13px] font-semibold bg-light-primary dark:bg-electric-blue text-white dark:text-dark-on-primary shadow-sm hover:brightness-110 transition-all whitespace-nowrap shrink-0 cursor-pointer'
        }
      >
        <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
          install_desktop
        </span>
        <span>{compact ? t('install') : t('installOnPc')}</span>
      </button>

      {showGuide && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={t('installOnPc')}
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setShowGuide(false)}
        >
          <div
            className="w-full max-w-md rounded-2xl bg-light-surface-container-lowest dark:bg-dark-surface-container border border-light-outline-variant/60 dark:border-dark-outline-variant p-6 space-y-4 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <div className="w-10 h-10 rounded-xl bg-light-primary/12 dark:bg-electric-blue/15 text-light-primary dark:text-electric-blue flex items-center justify-center shrink-0">
                  <span className="material-symbols-outlined text-[22px]" aria-hidden="true">
                    install_desktop
                  </span>
                </div>
                <div>
                  <h3 className="text-[17px] font-bold font-headline text-light-on-surface dark:text-dark-on-surface">
                    {isIOS ? 'iPhone / iPad' : t('installOnPc')}
                  </h3>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                aria-label={t('close')}
                className="w-8 h-8 rounded-lg flex items-center justify-center hover:bg-light-surface-container-high dark:hover:bg-dark-surface-container-high cursor-pointer"
              >
                <span className="material-symbols-outlined text-[20px]" aria-hidden="true">close</span>
              </button>
            </div>

            <div className="flex justify-end pt-2">
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                className="h-9 px-4 rounded-lg bg-light-primary dark:bg-electric-blue text-white dark:text-dark-on-primary text-[13px] font-semibold cursor-pointer"
              >
                {t('gotIt')}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
