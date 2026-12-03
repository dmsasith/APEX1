import React, { useState } from 'react';
import { Download, Smartphone, X, Share } from 'lucide-react';
import { usePWAInstall } from '../../hooks/usePWAInstall';
import { RibbonButton } from './RibbonButton';

interface PWAInstallButtonProps {
  variant?: 'header-ribbon' | 'landing-chip';
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({ variant = 'header-ribbon' }) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (isInstalled) {
    return null;
  }

  if (isInstallable) {
    if (variant === 'landing-chip') {
      return (
        <button
          type="button"
          onClick={install}
          className="no-glass-btn inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white/[0.08] hover:bg-white/[0.16] text-sky-100 hover:text-white border border-white/20 text-xs font-bold transition cursor-pointer whitespace-nowrap shrink-0"
          title="Install ApexStox as a standalone app on your device"
        >
          <Download className="w-3.5 h-3.5 text-amber-300 shrink-0" />
          <span>Install App</span>
        </button>
      );
    }

    return (
      <RibbonButton
        surface="header"
        size="sm"
        tone="indigo"
        icon={Download}
        active={false}
        onClick={install}
        title="Install ApexStox to Home Screen / Desktop for instant app access"
      >
        Install App
      </RibbonButton>
    );
  }

  if (isIOS) {
    return (
      <>
        {variant === 'landing-chip' ? (
          <button
            type="button"
            onClick={() => setShowIOSGuide(true)}
            className="no-glass-btn inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white/[0.08] hover:bg-white/[0.16] text-sky-100 hover:text-white border border-white/20 text-xs font-bold transition cursor-pointer whitespace-nowrap shrink-0"
            title="Add ApexStox to iPhone / iPad Home Screen"
          >
            <Smartphone className="w-3.5 h-3.5 text-amber-300 shrink-0" />
            <span>Install App</span>
          </button>
        ) : (
          <RibbonButton
            surface="header"
            size="sm"
            tone="indigo"
            icon={Smartphone}
            active={false}
            onClick={() => setShowIOSGuide(true)}
            title="Install ApexStox on iPhone / iPad Home Screen"
          >
            Install App
          </RibbonButton>
        )}

        {showIOSGuide && (
          <div
            className="fixed inset-0 z-[130] flex items-center justify-center bg-slate-950/65 backdrop-blur-xs p-4"
            role="dialog"
            aria-modal="true"
            aria-label="Install ApexStox on iPhone or iPad"
          >
            <div className="w-full max-w-sm rounded-2xl bg-white text-slate-900 p-6 shadow-2xl border border-slate-200">
              <div className="flex items-start justify-between gap-3 pb-3 border-b border-slate-100">
                <div className="flex items-center gap-2.5">
                  <div className="w-9 h-9 rounded-xl bg-slate-900 text-amber-300 flex items-center justify-center shrink-0">
                    <Smartphone className="w-4.5 h-4.5" />
                  </div>
                  <div>
                    <h3 className="text-sm font-extrabold text-slate-900">Install ApexStox on iOS</h3>
                    <p className="text-[11px] text-slate-500">Add to Home Screen for full-screen access</p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setShowIOSGuide(false)}
                  className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 cursor-pointer"
                  aria-label="Close install instructions"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <ol className="mt-4 space-y-2.5 text-xs text-slate-700 leading-relaxed">
                <li className="flex items-start gap-2.5">
                  <span className="w-5 h-5 rounded-md bg-slate-100 text-slate-800 font-mono font-bold text-[11px] flex items-center justify-center shrink-0 mt-0.5">
                    1
                  </span>
                  <span>
                    Tap the <strong className="inline-flex items-center gap-1 text-slate-900"><Share className="w-3 h-3 text-blue-600" /> Share</strong> button in Safari&apos;s toolbar.
                  </span>
                </li>
                <li className="flex items-start gap-2.5">
                  <span className="w-5 h-5 rounded-md bg-slate-100 text-slate-800 font-mono font-bold text-[11px] flex items-center justify-center shrink-0 mt-0.5">
                    2
                  </span>
                  <span>
                    Scroll down and tap <strong className="text-slate-900">Add to Home Screen</strong>.
                  </span>
                </li>
                <li className="flex items-start gap-2.5">
                  <span className="w-5 h-5 rounded-md bg-slate-100 text-slate-800 font-mono font-bold text-[11px] flex items-center justify-center shrink-0 mt-0.5">
                    3
                  </span>
                  <span>
                    Tap <strong className="text-slate-900">Add</strong> — ApexStox will launch like a native mobile app.
                  </span>
                </li>
              </ol>

              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                className="no-glass-btn mt-5 w-full rounded-xl bg-slate-900 hover:bg-slate-800 py-2.5 text-xs font-bold text-white transition cursor-pointer"
              >
                Got it
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  return null;
};
