import React, { useState, useEffect, useRef } from 'react';
import { ScanLine, AlertTriangle, CheckCircle2, Barcode } from 'lucide-react';
import { useStock } from '../../context/StockContext';
import { BarcodeScannerModal } from './BarcodeScannerModal';

interface SerialNumberScannerFieldProps {
  value: string;
  onChange: (nextVal: string) => void;
  label?: string;
  placeholder?: string;
  required?: boolean;
  disabled?: boolean;
  compact?: boolean;
  extraReservedSerials?: string[];
  autoFocusKey?: string | number;
  helperText?: string;
  scanModalTitle?: string;
}

export const SerialNumberScannerField: React.FC<SerialNumberScannerFieldProps> = ({
  value,
  onChange,
  label = 'Serial Number / Asset ID',
  placeholder = 'e.g. GEN-004, VEH-WP-1234, DRL-012',
  required = true,
  disabled = false,
  compact = false,
  extraReservedSerials = [],
  autoFocusKey,
  helperText,
  scanModalTitle = 'Scan Serial Number / Asset ID',
}) => {
  const { isSerialNumberDuplicate } = useStock();
  const [scannerOpen, setScannerOpen] = useState(false);
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (autoFocusKey !== undefined && autoFocusKey !== 0 && !disabled) {
      setTimeout(() => {
        inputRef.current?.focus();
      }, 60);
    }
  }, [autoFocusKey, disabled]);

  const cleanVal = (value || '').trim().toUpperCase();
  const dupSystem = cleanVal ? isSerialNumberDuplicate(cleanVal) : { isDuplicate: false };
  const dupBatch =
    cleanVal.length > 0 &&
    extraReservedSerials.some((s) => (s || '').trim().toUpperCase() === cleanVal);

  const errorMessage = dupBatch
    ? `Duplicate Serial Number "${cleanVal}" is already entered in this batch.`
    : dupSystem.isDuplicate
    ? `Serial Number "${cleanVal}" is already registered${
        dupSystem.existingUnit
          ? ` (${dupSystem.existingUnit.itemCode} — ${dupSystem.existingUnit.itemName}, ${dupSystem.existingUnit.status})`
          : ''
      }.`
    : null;

  return (
    <div className="space-y-1">
      <div className="flex items-center justify-between gap-2">
        <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200">
          {label} {required && <span className="text-rose-600">*</span>}
        </label>
        <span className="text-[10px] font-semibold text-slate-500 dark:text-slate-400">
          1-by-1 Unique Unit
        </span>
      </div>

      <div className="flex items-stretch gap-2">
        <div className="relative flex-1">
          <Barcode className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            ref={inputRef}
            type="text"
            value={value}
            onChange={(e) => onChange(e.target.value.toUpperCase())}
            placeholder={placeholder}
            required={required}
            disabled={disabled}
            autoComplete="off"
            spellCheck={false}
            className={`w-full pl-8 pr-8 ${
              compact ? 'py-1.5 text-xs' : 'py-2 text-xs'
            } rounded-lg border font-mono uppercase transition-all focus:outline-none focus:ring-2 ${
              errorMessage
                ? 'border-rose-400 bg-rose-50/70 text-rose-900 focus:ring-rose-500/25 dark:bg-rose-950/30 dark:border-rose-700 dark:text-rose-100'
                : cleanVal
                ? 'border-emerald-400 bg-emerald-50/40 text-slate-900 focus:ring-emerald-500/25 dark:bg-emerald-950/20 dark:border-emerald-700 dark:text-white'
                : 'border-slate-300 bg-white text-slate-900 focus:ring-slate-900/15 dark:bg-slate-900 dark:border-slate-700 dark:text-white'
            } ${disabled ? 'opacity-60 cursor-not-allowed' : ''}`}
          />
          {cleanVal && !errorMessage && (
            <CheckCircle2
              className="w-4 h-4 text-emerald-600 absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-label="Unique serial valid"
            />
          )}
        </div>

        <button
          type="button"
          disabled={disabled}
          onClick={() => setScannerOpen(true)}
          className={`px-3 ${
            compact ? 'py-1.5' : 'py-2'
          } rounded-lg bg-slate-900 hover:bg-slate-800 dark:bg-emerald-600 dark:hover:bg-emerald-500 text-white text-xs font-bold flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50`}
          title="Scan Serial Number / Asset ID via Camera or Barcode Scanner"
        >
          <ScanLine className="w-3.5 h-3.5 shrink-0" />
          <span>Scan</span>
        </button>
      </div>

      {errorMessage ? (
        <p className="text-[11px] font-semibold text-rose-700 dark:text-rose-400 flex items-start gap-1.5 leading-snug">
          <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
          <span>{errorMessage}</span>
        </p>
      ) : helperText ? (
        <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-snug">{helperText}</p>
      ) : null}

      <BarcodeScannerModal
        isOpen={scannerOpen}
        onClose={() => setScannerOpen(false)}
        mode="captureRaw"
        title={scanModalTitle}
        subtitle="Scan unit Serial Number / Asset ID via Mobile Camera or USB Scanner Gun"
        onCaptureRawCode={(rawCode) => {
          const formatted = (rawCode || '').trim().toUpperCase();
          onChange(formatted);
          setScannerOpen(false);
        }}
      />
    </div>
  );
};
