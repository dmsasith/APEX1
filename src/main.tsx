import { createRoot } from 'react-dom/client';
import { registerSW } from 'virtual:pwa-register';
import App from './App.tsx';
import './index.css';

// Proactively check for newly deployed Service Worker builds and reload once cleanly
// when a new version takes control so users never have to refresh multiple times after a push.
if (typeof window !== 'undefined' && 'serviceWorker' in navigator) {
  const hadControllerAtBoot = Boolean(navigator.serviceWorker.controller);
  let hasTriggeredUpdateReload = false;

  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (!hadControllerAtBoot || hasTriggeredUpdateReload) return;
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
      // Check immediately on boot, on tab focus, and every 60s for new pushes
      void registration.update().catch(() => {});
      const checkUpdate = () => {
        if (document.visibilityState === 'visible') {
          void registration.update().catch(() => {});
        }
      };
      document.addEventListener('visibilitychange', checkUpdate);
      window.setInterval(() => {
        if (document.visibilityState === 'visible') {
          void registration.update().catch(() => {});
        }
      }, 60 * 1000);
    },
  });
}

createRoot(document.getElementById('root')!).render(<App />);
