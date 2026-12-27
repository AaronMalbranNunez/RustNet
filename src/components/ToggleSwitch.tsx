import React from 'react';

interface ToggleSwitchProps {
  checked: boolean;
  onChange: () => void;
  ariaLabel: string;
  variant?: 'primary' | 'shield' | 'purple';
  size?: 'sm' | 'md' | 'lg';
  disabled?: boolean;
}

export const ToggleSwitch: React.FC<ToggleSwitchProps> = ({
  checked,
  onChange,
  ariaLabel,
  variant = 'primary',
  size = 'md',
  disabled = false,
}) => {
  const sizeClasses = {
    sm: { track: 'w-9 h-5', thumb: 'w-3.5 h-3.5', translate: 'translate-x-4', off: 'translate-x-0.5' },
    md: { track: 'w-10 h-5', thumb: 'w-4 h-4', translate: 'translate-x-5', off: 'translate-x-0.5' },
    lg: { track: 'w-11 h-6', thumb: 'w-4.5 h-4.5', translate: 'translate-x-5', off: 'translate-x-1' },
  }[size];

  const activeTrack =
    variant === 'shield'
      ? 'bg-light-shield-green dark:bg-shield-green'
      : variant === 'purple'
      ? 'bg-brand-purple'
      : 'bg-light-primary dark:bg-electric-blue';

  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={ariaLabel}
      disabled={disabled}
      onClick={onChange}
      className={`relative inline-flex items-center rounded-full shrink-0 transition-colors duration-[120ms] cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed ${sizeClasses.track} ${
        checked ? activeTrack : 'bg-light-outline-variant dark:bg-dark-surface-container-highest'
      }`}
    >
      <span
        className={`inline-block rounded-full bg-white shadow-sm transform transition-transform duration-[120ms] ${sizeClasses.thumb} ${
          checked ? sizeClasses.translate : sizeClasses.off
        }`}
      />
    </button>
  );
};
