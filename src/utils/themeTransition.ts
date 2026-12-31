import type React from 'react';

export interface ThemeTransitionOrigin {
  x: number;
  y: number;
}

interface ViewTransitionLike {
  ready: Promise<void>;
  finished: Promise<void>;
  skipTransition?: () => void;
}

let lastPointerOrigin: ThemeTransitionOrigin | null = null;
let pointerListenerInstalled = false;
let activeTransition: ViewTransitionLike | null = null;

function ensurePointerTracker(): void {
  if (pointerListenerInstalled || typeof window === 'undefined') return;
  pointerListenerInstalled = true;
  window.addEventListener(
    'pointerdown',
    (ev) => {
      if (Number.isFinite(ev.clientX) && Number.isFinite(ev.clientY)) {
        lastPointerOrigin = { x: ev.clientX, y: ev.clientY };
      }
    },
    { passive: true, capture: true }
  );
}

export function getClickOrigin(
  ev?: ThemeTransitionOrigin | React.MouseEvent | { clientX?: number; clientY?: number; currentTarget?: EventTarget | null }
): ThemeTransitionOrigin {
  ensurePointerTracker();
  if (typeof window === 'undefined') return { x: 0, y: 0 };

  if (ev && 'x' in ev && typeof ev.x === 'number' && typeof ev.y === 'number') {
    return { x: ev.x, y: ev.y };
  }

  if (ev && 'clientX' in ev && typeof ev.clientX === 'number' && typeof ev.clientY === 'number') {
    if (ev.clientX > 0 || ev.clientY > 0) {
      return { x: ev.clientX, y: ev.clientY };
    }
    if ('currentTarget' in ev && ev.currentTarget instanceof HTMLElement) {
      const rect = ev.currentTarget.getBoundingClientRect();
      return {
        x: rect.left + rect.width / 2,
        y: rect.top + rect.height / 2,
      };
    }
  }

  if (lastPointerOrigin) {
    return lastPointerOrigin;
  }

  return {
    x: window.innerWidth / 2,
    y: window.innerHeight / 2,
  };
}

function prefersReducedMotion(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return false;
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

function spawnChromaticWave(
  x: number,
  y: number,
  accent: string,
  accentSoft: string,
  maxRadius: number
): void {
  if (typeof document === 'undefined' || !document.body) return;

  const diameter = Math.max(320, Math.ceil(maxRadius * 2.1));
  const wave = document.createElement('div');
  wave.setAttribute('aria-hidden', 'true');
  wave.style.position = 'fixed';
  wave.style.left = `${x}px`;
  wave.style.top = `${y}px`;
  wave.style.width = `${diameter}px`;
  wave.style.height = `${diameter}px`;
  wave.style.borderRadius = '9999px';
  wave.style.pointerEvents = 'none';
  wave.style.zIndex = '10000';
  wave.style.willChange = 'transform, opacity';
  wave.style.background = `radial-gradient(circle, transparent 62%, ${accentSoft}24 72%, ${accent}66 76%, transparent 80%)`;
  wave.style.boxShadow = `inset 0 0 28px ${accent}33`;

  document.body.appendChild(wave);

  const anim = wave.animate(
    [
      {
        transform: 'translate(-50%, -50%) scale(0.03)',
        opacity: 0.9,
      },
      {
        transform: 'translate(-50%, -50%) scale(0.45)',
        opacity: 0.55,
        offset: 0.45,
      },
      {
        transform: 'translate(-50%, -50%) scale(1.04)',
        opacity: 0,
      },
    ],
    {
      duration: 460,
      easing: 'cubic-bezier(0.16, 1, 0.3, 1)',
      fill: 'forwards',
    }
  );

  const cleanup = () => {
    wave.remove();
  };
  anim.onfinish = cleanup;
  anim.oncancel = cleanup;
}

export function runThemeRevealTransition(
  options: {
    origin?: ThemeTransitionOrigin;
    accent: string;
    accentSoft?: string;
  },
  applyThemeUpdate: () => void
): void {
  ensurePointerTracker();

  if (typeof document === 'undefined' || typeof window === 'undefined' || prefersReducedMotion()) {
    applyThemeUpdate();
    return;
  }

  const origin = options.origin || getClickOrigin();
  const x = Math.max(0, Math.min(window.innerWidth, origin.x));
  const y = Math.max(0, Math.min(window.innerHeight, origin.y));
  const maxRadius = Math.hypot(
    Math.max(x, window.innerWidth - x),
    Math.max(y, window.innerHeight - y)
  );

  spawnChromaticWave(
    x,
    y,
    options.accent,
    options.accentSoft || options.accent,
    maxRadius
  );

  const doc = document as Document & {
    startViewTransition?: (cb: () => void) => ViewTransitionLike;
  };

  if (typeof doc.startViewTransition !== 'function') {
    applyThemeUpdate();
    return;
  }

  try {
    activeTransition?.skipTransition?.();
  } catch {
    // Ignore stale view transition
  }

  const root = document.documentElement;
  root.classList.add('rustnet-theme-transitioning');

  try {
    const transition = doc.startViewTransition(() => {
      applyThemeUpdate();
    });
    activeTransition = transition;

    transition.ready
      .then(() => {
        root.animate(
          {
            clipPath: [
              `circle(0px at ${x}px ${y}px)`,
              `circle(${Math.ceil(maxRadius)}px at ${x}px ${y}px)`,
            ],
          },
          {
            duration: 420,
            easing: 'cubic-bezier(0.22, 1, 0.36, 1)',
            pseudoElement: '::view-transition-new(root)',
          }
        );
      })
      .catch(() => {});

    transition.finished
      .catch(() => {})
      .finally(() => {
        if (activeTransition === transition) {
          activeTransition = null;
        }
        root.classList.remove('rustnet-theme-transitioning');
      });
  } catch {
    root.classList.remove('rustnet-theme-transitioning');
    applyThemeUpdate();
  }
}
