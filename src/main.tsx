import { createRoot } from 'react-dom/client';
import { registerSW } from 'virtual:pwa-register';
import App from './App.tsx';
import './index.css';

declare global {
  interface Window {
    __APEXSTOX_BOOTED__?: boolean;
    __APEXSTOX_CLEAN_RELOAD__?: (forceManual?: boolean) => boolean;
  }
}

const SW_RELOAD_GUARD_KEY = 'apexstox_sw_reload_ts';
const BOOT_RECOVERY_KEY = 'apexstox_boot_recovery_ts';

if (typeof window !== 'undefined') {
  // Strip one-time cache-bust query param (`_r`) after a recovery reload so URLs stay clean
  try {
    const currentUrl = new URL(window.location.href);
    if (currentUrl.searchParams.has('_r')) {
      currentUrl.searchParams.delete('_r');
      window.history.replaceState({}, '', currentUrl.pathname + currentUrl.search + currentUrl.hash);
    }
  } catch {
    // Ignore history API errors
  }

  // Immediately purge the legacy split-brain HTML runtime cache from older builds
  if ('caches' in window) {
    void window.caches.delete('pages-network-first').catch(() => {});
  }

  // Automatically recover when Vite fails to preload a newly deployed lazy chunk
  window.addEventListener('vite:preloadError', (event) => {
    event.preventDefault();
    if (window.__APEXSTOX_CLEAN_RELOAD__) {
      window.__APEXSTOX_CLEAN_RELOAD__(false);
    } else {
      window.location.reload();
    }
  });

  // Proactively check for newly deployed Service Worker builds and reload once cleanly
  // when a new version takes control so users never have to hard-refresh after a deployment.
  if ('serviceWorker' in navigator) {
    const hadControllerAtBoot = Boolean(navigator.serviceWorker.controller);
    let hasTriggeredUpdateReload = false;

    navigator.serviceWorker.addEventListener('controllerchange', () => {
      if (!hadControllerAtBoot || hasTriggeredUpdateReload) return;
      try {
        const lastReload = Number(sessionStorage.getItem(SW_RELOAD_GUARD_KEY) || '0');
        if (lastReload && Date.now() - lastReload < 15000) return;
        sessionStorage.setItem(SW_RELOAD_GUARD_KEY, String(Date.now()));
      } catch {
        // Continue with reload if sessionStorage is unavailable
      }
      hasTriggeredUpdateReload = true;
      window.location.reload();
    });

    const updateSW = registerSW({
      immediate: true,
      onNeedRefresh() {
        void updateSW(true);
      },
      onRegisteredSW(_swUrl, registration) {
        if (!registration) return;
        const triggerUpdateCheck = () => {
          void registration.update().catch(() => {});
        };
        // Check immediately on boot, when tab becomes visible, when network returns, and every 60s
        triggerUpdateCheck();
        document.addEventListener('visibilitychange', () => {
          if (document.visibilityState === 'visible') {
            triggerUpdateCheck();
          }
        });
        window.addEventListener('online', triggerUpdateCheck);
        window.setInterval(() => {
          if (document.visibilityState === 'visible') {
            triggerUpdateCheck();
          }
        }, 60 * 1000);
      },
    });
  }
}

window.__APEXSTOX_BOOTED__ = true;
createRoot(document.getElementById('root')!).render(<App />);

// Clear boot recovery cooldown once the app has stayed healthy for 6 seconds
if (typeof window !== 'undefined') {
  window.setTimeout(() => {
    try {
      sessionStorage.removeItem(BOOT_RECOVERY_KEY);
    } catch {
      // Ignore storage errors
    }
  }, 6000);
}
