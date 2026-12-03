import React from 'react';
import { WifiOff } from 'lucide-react';
import { useOnlineStatus } from '../../hooks/usePWAInstall';

export const OfflineIndicator: React.FC = () => {
  const isOnline = useOnlineStatus();

  if (isOnline) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed bottom-4 left-4 z-[90] flex items-center gap-2 rounded-xl bg-amber-950/95 border border-amber-400/50 px-3.5 py-2 text-xs font-bold text-amber-100 shadow-2xl backdrop-blur-md no-print"
    >
      <WifiOff className="w-3.5 h-3.5 text-amber-300 shrink-0" />
      <span>Offline Mode — Viewing cached workspace data. Sync resumes automatically when online.</span>
    </div>
  );
};
