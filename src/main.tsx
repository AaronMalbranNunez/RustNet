import {createRoot} from 'react-dom/client';
import {installTauriBridge} from './utils/tauriBridge';
import App from './App.tsx';
import './index.css';

// Install Tauri v2 native desktop bridge before mounting React tree
installTauriBridge();

// Native desktop (Tauri) and mobile (Capacitor) shells bundle assets locally.
// Unregister any stale Service Worker / Workbox cache so updates always load fresh UI.
const isNativeShell = () => {
  if (typeof window === 'undefined') return false;
  const w = window as unknown as {
    __TAURI_INTERNALS__?: unknown;
    __TAURI__?: unknown;
    Capacitor?: {isNativePlatform?: () => boolean};
  };
  if (w.__TAURI_INTERNALS__ || w.__TAURI__) return true;
  if (typeof w.Capacitor?.isNativePlatform === 'function' && w.Capacitor.isNativePlatform()) return true;
  return false;
};

if (typeof navigator !== 'undefined' && 'serviceWorker' in navigator) {
  if (isNativeShell()) {
    navigator.serviceWorker
      .getRegistrations()
      .then((regs) => {
        const hadSw = regs.length > 0;
        return Promise.all(regs.map((r) => r.unregister())).then(() => hadSw);
      })
      .then(async (hadSw) => {
        if ('caches' in window) {
          const keys = await caches.keys();
          await Promise.all(keys.map((k) => caches.delete(k)));
        }
        // If an older cached Service Worker was active, reload once so the fresh bundled UI takes over.
        if (hadSw && typeof sessionStorage !== 'undefined' && !sessionStorage.getItem('rn_sw_purged')) {
          sessionStorage.setItem('rn_sw_purged', '1');
          window.location.reload();
        }
      })
      .catch(() => {});
  } else {
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('/sw.js', {scope: '/'}).catch(() => {});
    });
  }
}

createRoot(document.getElementById('root')!).render(<App />);
