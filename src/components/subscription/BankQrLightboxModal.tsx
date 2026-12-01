import React, { useEffect } from 'react';
import { X, Download, Copy, QrCode, Smartphone } from 'lucide-react';

interface BankQrLightboxModalProps {
  isOpen: boolean;
  onClose: () => void;
  qrImageSrc?: string;
  bankName: string;
  accountName: string;
  accountNumber: string;
  branchSwift?: string;
  amountLabel?: string;
  onCopyAccountNumber?: () => void;
}

export const BankQrLightboxModal: React.FC<BankQrLightboxModalProps> = ({
  isOpen,
  onClose,
  qrImageSrc,
  bankName,
  accountName,
  accountNumber,
  branchSwift,
  amountLabel,
  onCopyAccountNumber,
}) => {
  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen || !qrImageSrc) return null;

  const handleDownloadQr = () => {
    try {
      const link = document.createElement('a');
      link.href = qrImageSrc;
      link.download = `LankaQR-${(bankName || 'Bank').replace(/[^a-z0-9]/gi, '_')}.png`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
    } catch {
      // Fallback ignored
    }
  };

  return (
    <div
      className="fixed inset-0 z-[9999] bg-slate-950/85 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto animate-in fade-in duration-150"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Enlarged Bank Payment QR Code"
    >
      <div
        className="bg-white rounded-3xl shadow-2xl max-w-md w-full border border-slate-200 overflow-hidden my-auto animate-in zoom-in-95 duration-150"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="bg-gradient-to-r from-[#091533] via-[#102554] to-[#091533] text-white px-5 py-3.5 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2 min-w-0">
            <div className="w-8 h-8 rounded-xl bg-emerald-500/20 border border-emerald-400/30 flex items-center justify-center shrink-0">
              <QrCode className="w-4 h-4 text-emerald-300" />
            </div>
            <div className="min-w-0">
              <div className="text-sm font-black tracking-tight truncate">
                Scan Bank / LankaQR Code
              </div>
              <div className="text-[11px] text-slate-300 flex items-center gap-1">
                <Smartphone className="w-3 h-3 text-emerald-300 shrink-0" />
                <span>Hold your phone camera 15–25cm away</span>
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-white transition cursor-pointer shrink-0"
            title="Close QR View"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* High-Contrast White Quiet-Zone QR Stage */}
        <div className="p-5 sm:p-6 bg-slate-50 flex flex-col items-center">
          <div className="bg-white p-5 sm:p-6 rounded-2xl border-2 border-slate-900 shadow-md w-full flex items-center justify-center">
            <img
              src={qrImageSrc}
              alt="Enlarged Bank Payment QR Code"
              className="w-64 h-64 sm:w-80 sm:h-80 object-contain select-none"
              style={{ imageRendering: 'auto' }}
            />
          </div>

          {amountLabel && (
            <div className="mt-3.5 px-3.5 py-1.5 rounded-full bg-amber-50 border border-amber-300 text-amber-900 text-xs font-extrabold font-mono tabular-nums">
              Amount to Pay: {amountLabel}
            </div>
          )}

          {/* Quick Reference Details */}
          <div className="mt-3.5 w-full bg-white border border-slate-200 rounded-xl p-3 text-xs space-y-1">
            <div className="flex items-center justify-between gap-2">
              <span className="text-slate-500 font-semibold">Bank:</span>
              <span className="font-bold text-slate-900 text-right">{bankName}</span>
            </div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-slate-500 font-semibold">Account Name:</span>
              <span className="font-bold text-slate-900 text-right">{accountName}</span>
            </div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-slate-500 font-semibold">Account No:</span>
              <span className="inline-flex items-center gap-1.5 font-mono font-extrabold text-emerald-700">
                <span>{accountNumber}</span>
                {onCopyAccountNumber && (
                  <button
                    type="button"
                    onClick={onCopyAccountNumber}
                    className="p-1 rounded bg-slate-100 hover:bg-slate-200 text-slate-600 cursor-pointer"
                    title="Copy Account Number"
                  >
                    <Copy className="w-3 h-3" />
                  </button>
                )}
              </span>
            </div>
            {branchSwift && (
              <div className="flex items-center justify-between gap-2">
                <span className="text-slate-500 font-semibold">Branch / SWIFT:</span>
                <span className="font-bold text-slate-800 text-right">{branchSwift}</span>
              </div>
            )}
          </div>

          {/* Actions */}
          <div className="mt-4 w-full flex items-center gap-2.5">
            <button
              type="button"
              onClick={handleDownloadQr}
              className="flex-1 py-2.5 px-3 bg-slate-900 hover:bg-slate-800 text-white rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition cursor-pointer"
            >
              <Download className="w-3.5 h-3.5 text-amber-300" />
              <span>Save / Download QR</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className="py-2.5 px-4 bg-white hover:bg-slate-100 text-slate-800 border border-slate-300 rounded-xl text-xs font-bold transition cursor-pointer"
            >
              Close
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
