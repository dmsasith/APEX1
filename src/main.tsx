import { createRoot } from 'react-dom/client';
import { registerSW } from 'virtual:pwa-register';
import App from './App.tsx';
import './index.css';

declare const __APP_BUILD_ID__: string;

declare global {
  interface Window {
    __APEXSTOX_BOOTED__?: boolean;
    __APEXSTOX_CLEAN_RELOAD__?: (forceManual?: boolean) => boolean;
  }
}

const APP_BUILD_ID = typeof __APP_BUILD_ID__ === 'string' ? __APP_BUILD_ID__ : 'dev';
const SW_RELOAD_GUARD_KEY = 'apexstox_sw_reload_ts';
const BUILD_RELOAD_GUARD_KEY = 'apexstox_applied_build_id';
const BOOT_RECOVERY_KEY = 'apexstox_boot_recovery_ts';

if (typeof window !== 'undefined') {
  // Strip one-time cache-bust query param (`_r`) after a recovery/update reload so URLs stay clean
  try {
    const currentUrl = new URL(window.location.href);
    if (currentUrl.searchParams.has('_r')) {
      currentUrl.searchParams.delete('_r');
      window.history.replaceState({}, '', currentUrl.pathname + currentUrl.search + currentUrl.hash);
    }
  } catch {
    // Ignore history API errors
  }

  // Immediately purge legacy runtime HTML caches from older builds
  if ('caches' in window) {
    void window.caches.delete('pages-network-first').catch(() => {});
  }

  let hasTriggeredUpdateReload = false;
  let lastVersionCheckAt = 0;

  const reloadToFreshBuild = (nextBuildId?: string) => {
    if (hasTriggeredUpdateReload) return;
    try {
      if (nextBuildId) {
        if (sessionStorage.getItem(BUILD_RELOAD_GUARD_KEY) === nextBuildId) return;
        sessionStorage.setItem(BUILD_RELOAD_GUARD_KEY, nextBuildId);
      } else {
        const lastReload = Number(sessionStorage.getItem(SW_RELOAD_GUARD_KEY) || '0');
        if (lastReload && Date.now() - lastReload < 8000) return;
        sessionStorage.setItem(SW_RELOAD_GUARD_KEY, String(Date.now()));
      }
    } catch {
      // Continue with reload if sessionStorage is unavailable
    }

    hasTriggeredUpdateReload = true;

    const cleanupTasks: Promise<unknown>[] = [];
    if ('caches' in window) {
      cleanupTasks.push(
        window.caches
          .keys()
          .then((keys) =>
            Promise.all(
              keys
                .filter(
                  (k) =>
                    k === 'apexstox-html-v1' ||
                    k === 'pages-network-first' ||
                    k.startsWith('workbox-precache-')
                )
                .map((k) => window.caches.delete(k).catch(() => {}))
            )
          )
          .catch(() => {})
      );
    }

    const timeout = new Promise((resolve) => window.setTimeout(resolve, 1200));
    void Promise.race([Promise.all(cleanupTasks), timeout]).finally(() => {
      try {
        const freshUrl = new URL(window.location.href);
        freshUrl.searchParams.set('_r', String(Date.now()));
        window.location.replace(freshUrl.toString());
      } catch {
        window.location.reload();
      }
    });
  };

  const checkForNewBuildVersion = async (force = false) => {
    if (!import.meta.env.PROD || hasTriggeredUpdateReload) return;
    if (navigator.onLine === false) return;
    const now = Date.now();
    if (!force && now - lastVersionCheckAt < 4000) return;
    lastVersionCheckAt = now;

    try {
      const response = await fetch(`/version.json?t=${now}`, {
        cache: 'no-store',
        headers: { 'Cache-Control': 'no-cache' },
      });
      if (!response.ok) return;
      const contentType = response.headers.get('content-type') || '';
      if (!contentType.includes('application/json')) return;
      const data = (await response.json()) as { buildId?: string };
      if (data?.buildId && data.buildId !== APP_BUILD_ID) {
        reloadToFreshBuild(data.buildId);
      }
    } catch {
      // Ignore transient offline/network errors
    }
  };

  // Automatically recover when Vite fails to preload a newly deployed lazy chunk
  window.addEventListener('vite:preloadError', (event) => {
    event.preventDefault();
    if (window.__APEXSTOX_CLEAN_RELOAD__) {
      window.__APEXSTOX_CLEAN_RELOAD__(false);
    } else {
      reloadToFreshBuild();
    }
  });

  // Check for newly deployed builds on boot, resume from background, iOS bfcache restore, focus, and reconnect
  void checkForNewBuildVersion(true);
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') {
      void checkForNewBuildVersion();
    }
  });
  window.addEventListener('pageshow', (event) => {
    if (event.persisted) {
      void checkForNewBuildVersion(true);
    }
  });
  window.addEventListener('focus', () => {
    void checkForNewBuildVersion();
  });
  window.addEventListener('online', () => {
    void checkForNewBuildVersion(true);
  });
  window.setInterval(() => {
    if (document.visibilityState === 'visible') {
      void checkForNewBuildVersion();
    }
  }, 60 * 1000);

  // Proactively check for newly deployed Service Worker builds and reload once cleanly
  // when a new version takes control so users never have to hard-refresh after a deployment.
  if ('serviceWorker' in navigator) {
    const hadControllerAtBoot = Boolean(navigator.serviceWorker.controller);

    navigator.serviceWorker.addEventListener('controllerchange', () => {
      if (!hadControllerAtBoot || hasTriggeredUpdateReload) return;
      reloadToFreshBuild();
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
          if (registration.waiting) {
            registration.waiting.postMessage({ type: 'SKIP_WAITING' });
          }
        };
        triggerUpdateCheck();
        document.addEventListener('visibilitychange', () => {
          if (document.visibilityState === 'visible') {
            triggerUpdateCheck();
          }
        });
        window.addEventListener('pageshow', (event) => {
          if (event.persisted) {
            triggerUpdateCheck();
          }
        });
        window.addEventListener('focus', triggerUpdateCheck);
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
