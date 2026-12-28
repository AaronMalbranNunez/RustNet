import React from 'react';

interface InfoTooltipProps {
  text: string;
  align?: 'left' | 'right' | 'center';
}

export const InfoTooltip: React.FC<InfoTooltipProps> = ({ text, align = 'left' }) => {
  const alignClass =
    align === 'right'
      ? 'right-0'
      : align === 'center'
      ? 'left-1/2 -translate-x-1/2'
      : 'left-0';

  return (
    <span className="relative inline-flex items-center group/tip align-middle ml-1.5">
      <button
        type="button"
        aria-label={text}
        tabIndex={0}
        className="w-4 h-4 rounded-full inline-flex items-center justify-center text-light-on-surface-variant/75 dark:text-dark-on-surface-variant/75 hover:text-light-primary dark:hover:text-electric-blue focus:outline-none focus-visible:ring-2 focus-visible:ring-light-primary dark:focus-visible:ring-electric-blue transition-colors cursor-help"
      >
        <span className="material-symbols-outlined text-[14px]" aria-hidden="true">
          info
        </span>
      </button>
      <span
        role="tooltip"
        className={`pointer-events-none invisible opacity-0 group-hover/tip:visible group-hover/tip:opacity-100 group-focus-within/tip:visible group-focus-within/tip:opacity-100 transition-opacity duration-150 absolute bottom-full mb-2 ${alignClass} z-50 w-60 max-w-[75vw] px-3 py-2 rounded-lg bg-dark-surface-container text-dark-on-surface dark:bg-light-surface-container-lowest dark:text-light-on-surface text-[11.5px] leading-snug font-normal normal-case tracking-normal border border-white/10 dark:border-black/15 shadow-[0_12px_30px_-8px_rgba(0,0,0,0.45)]`}
      >
        {text}
      </span>
    </span>
  );
};
