import React, { useState } from 'react';
import { usePWAInstall } from '../hooks/usePWAInstall';

interface PWAInstallButtonProps {
  compact?: boolean;
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({ compact = false }) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  if (isInstalled) {
    return null;
  }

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
        title="Install RustNet on your PC"
        aria-label="Install RustNet App"
        className={
          compact
            ? 'h-8 px-2.5 rounded-md inline-flex items-center gap-1.5 text-[12px] font-semibold bg-light-primary/12 dark:bg-electric-blue/15 text-light-primary dark:text-electric-blue hover:bg-light-primary/20 dark:hover:bg-electric-blue/25 transition-colors whitespace-nowrap shrink-0 cursor-pointer'
            : 'h-9 px-4 rounded-lg inline-flex items-center gap-2 text-[13px] font-semibold bg-light-primary dark:bg-electric-blue text-white dark:text-dark-on-primary shadow-sm hover:brightness-110 transition-all whitespace-nowrap shrink-0 cursor-pointer'
        }
      >
        <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
          install_desktop
        </span>
        <span>{compact ? 'Install' : 'Install on PC'}</span>
      </button>

      {showGuide && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Install RustNet Browser"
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
                    {isIOS ? 'Install on iPhone / iPad' : 'Install RustNet on PC'}
                  </h3>
                  <p className="text-[12px] text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    Standalone window with desktop shortcut &amp; offline support
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                aria-label="Close install instructions"
                className="w-8 h-8 rounded-lg flex items-center justify-center hover:bg-light-surface-container-high dark:hover:bg-dark-surface-container-high cursor-pointer"
              >
                <span className="material-symbols-outlined text-[20px]" aria-hidden="true">close</span>
              </button>
            </div>

            {isIOS ? (
              <ol className="space-y-2.5 text-[13px] text-light-on-surface dark:text-dark-on-surface list-decimal list-inside">
                <li>
                  Tap the <strong>Share</strong> button in Safari&apos;s toolbar.
                </li>
                <li>
                  Scroll down and tap <strong>Add to Home Screen</strong>.
                </li>
                <li>
                  Tap <strong>Add</strong> to launch RustNet as its own app.
                </li>
              </ol>
            ) : (
              <ol className="space-y-2.5 text-[13px] text-light-on-surface dark:text-dark-on-surface list-decimal list-inside">
                <li>
                  Open this page in <strong>Google Chrome</strong> or <strong>Microsoft Edge</strong> on your PC.
                </li>
                <li>
                  Click the <strong>Install app</strong> icon on the right side of the browser address bar (or menu <strong>⋮ → Cast, save, and share → Install RustNet Browser</strong>).
                </li>
                <li>
                  Confirm <strong>Install</strong> — RustNet will appear in your Start menu / taskbar as a standalone desktop window.
                </li>
              </ol>
            )}

            <div className="flex justify-end pt-2">
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                className="h-9 px-4 rounded-lg bg-light-primary dark:bg-electric-blue text-white dark:text-dark-on-primary text-[13px] font-semibold cursor-pointer"
              >
                Got it
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
