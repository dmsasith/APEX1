import React, { useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Plus,
  ScanLine,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import { Item } from '../../types';
import { useStock } from '../../context/StockContext';
import { BarcodeScannerModal } from './BarcodeScannerModal';

interface SerialBatchEntryPanelProps {
  item: Pick<Item, 'id' | 'itemCode' | 'itemName' | 'category'>;
  requiredQty: number;
  serials: string[];
  onChange: (nextSerials: string[]) => void;
  /** Serials already entered in OTHER rows of the same GRN/Inbound batch */
  extraReservedSerials?: string[];
  compact?: boolean;
}

export const SerialBatchEntryPanel: React.FC<SerialBatchEntryPanelProps> = ({
  item,
  requiredQty,
  serials,
  onChange,
  extraReservedSerials = [],
  compact = false,
}) => {
  const { isSerialNumberDuplicate, generateNextAutoSerials } = useStock();
  const [draftInput, setDraftInput] = useState('');
  const [inlineError, setInlineError] = useState<string | null>(null);
  const [scannerOpen, setScannerOpen] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  const targetCount = Math.max(0, Math.floor(Number(requiredQty) || 0));

  const extraReservedSet = useMemo(
    () => new Set(extraReservedSerials.map((s) => s.trim().toUpperCase()).filter(Boolean)),
    [extraReservedSerials]
  );

  // Validate all currently entered serials for system or batch duplicates
  const validation = useMemo(() => {
    const seenInRow = new Set<string>();
    const invalidMap = new Map<string, string>();
    const cleaned = serials.map((s) => s.trim().toUpperCase()).filter(Boolean);

    cleaned.forEach((sn) => {
      if (seenInRow.has(sn)) {
        invalidMap.set(sn, 'Duplicate in this batch');
        return;
      }
      seenInRow.add(sn);
      if (extraReservedSet.has(sn)) {
        invalidMap.set(sn, 'Used in another row of this GRN');
        return;
      }
      const dup = isSerialNumberDuplicate(sn);
      if (dup.isDuplicate) {
        invalidMap.set(
          sn,
          `Already registered${dup.existingUnit ? ` (${dup.existingUnit.itemName})` : ''}`
        );
      }
    });

    const isExactMatch = cleaned.length === targetCount && targetCount > 0 && invalidMap.size === 0;
    return {
      cleaned,
      invalidMap,
      isExactMatch,
      remaining: Math.max(0, targetCount - cleaned.length),
      overflow: Math.max(0, cleaned.length - targetCount),
    };
  }, [serials, targetCount, extraReservedSet, isSerialNumberDuplicate]);

  const appendSerial = (rawValue: string) => {
    const clean = rawValue.trim().toUpperCase();
    if (!clean) return;

    // Support pasting comma/newline/space separated lists rapidly
    const tokens = clean
      .split(/[\n,;]+/)
      .map((t) => t.trim().toUpperCase())
      .filter(Boolean);

    if (tokens.length === 0) return;

    const currentClean = serials.map((s) => s.trim().toUpperCase()).filter(Boolean);
    const nextList = [...currentClean];
    const errors: string[] = [];

    for (const token of tokens) {
      if (nextList.length >= targetCount && targetCount > 0) {
        errors.push(`All ${targetCount} required serial(s) are already entered.`);
        break;
      }
      if (nextList.includes(token)) {
        errors.push(`"${token}" is already added in this batch.`);
        continue;
      }
      if (extraReservedSet.has(token)) {
        errors.push(`"${token}" is already used in another line of this GRN.`);
        continue;
      }
      const dup = isSerialNumberDuplicate(token);
      if (dup.isDuplicate) {
        errors.push(
          `"${token}" already exists in the system${dup.existingUnit ? ` (${dup.existingUnit.itemName})` : ''}.`
        );
        continue;
      }
      nextList.push(token);
    }

    if (nextList.length !== currentClean.length) {
      onChange(nextList);
    }
    if (errors.length > 0) {
      setInlineError(errors[0]);
    } else {
      setInlineError(null);
      setDraftInput('');
    }
    setTimeout(() => inputRef.current?.focus(), 20);
  };

  const handleAutoGenerate = () => {
    if (targetCount <= 0) return;
    const currentClean = serials.map((s) => s.trim().toUpperCase()).filter(Boolean);
    const needed = Math.max(0, targetCount - currentClean.length);
    if (needed === 0) {
      setInlineError(null);
      return;
    }
    const reserved = [...currentClean, ...extraReservedSerials];
    const generated = generateNextAutoSerials(item, needed, reserved);
    onChange([...currentClean, ...generated]);
    setInlineError(null);
  };

  const handleRemoveSerial = (snToRemove: string) => {
    const next = serials.filter((s, idx) => {
      const firstIdx = serials.findIndex((x) => x.trim().toUpperCase() === snToRemove);
      return idx !== firstIdx;
    });
    onChange(next);
    setInlineError(null);
  };

  const handleTrimOverflow = () => {
    if (targetCount <= 0) {
      onChange([]);
      return;
    }
    onChange(serials.slice(0, targetCount));
    setInlineError(null);
  };

  if (targetCount <= 0) return null;

  return (
    <div
      className={`rounded-xl border transition-colors ${
        validation.isExactMatch
          ? 'border-emerald-300 bg-emerald-50/50'
          : validation.invalidMap.size > 0 || validation.overflow > 0
          ? 'border-rose-300 bg-rose-50/50'
          : 'border-amber-300 bg-amber-50/50'
      } ${compact ? 'p-2.5 space-y-2' : 'p-3.5 space-y-3'}`}
    >
      {/* Header Row */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="min-w-0">
          <div className="text-xs font-bold text-slate-900 flex items-center gap-1.5">
            <span>1-by-1 Serial Numbers / Asset IDs Required</span>
            <span className="font-mono text-[11px] font-semibold text-slate-500">
              ({item.itemCode})
            </span>
          </div>
          <p className="text-[11px] text-slate-600 leading-snug">
            Enter, scan, or auto-generate exactly <strong className="font-mono">{targetCount}</strong> unique serial number{targetCount === 1 ? '' : 's'} before saving.
          </p>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <span
            className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg font-mono text-xs font-bold tabular-nums whitespace-nowrap ${
              validation.isExactMatch
                ? 'bg-emerald-600 text-white'
                : validation.invalidMap.size > 0 || validation.overflow > 0
                ? 'bg-rose-600 text-white'
                : 'bg-amber-600 text-white'
            }`}
          >
            {validation.isExactMatch ? (
              <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
            ) : (
              <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
            )}
            <span>
              {validation.cleaned.length} / {targetCount} Serials
            </span>
          </span>
        </div>
      </div>

      {/* Input + Scan + Auto-Generate Controls */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
        <div className="flex-1 flex items-center gap-1.5">
          <input
            ref={inputRef}
            type="text"
            value={draftInput}
            onChange={(e) => {
              setDraftInput(e.target.value.toUpperCase());
              if (inlineError) setInlineError(null);
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                appendSerial(draftInput);
              }
            }}
            disabled={validation.remaining === 0}
            placeholder={
              validation.remaining === 0
                ? `All ${targetCount} serials captured`
                : 'Scan USB barcode or type Serial ID & press Enter...'
            }
            className="flex-1 min-w-0 px-3 py-2 border border-slate-300 rounded-lg text-xs font-mono uppercase bg-white text-slate-900 placeholder:text-slate-400 focus:ring-2 focus:ring-slate-900 focus:outline-none disabled:bg-slate-100 disabled:text-slate-500"
          />
          <button
            type="button"
            disabled={!draftInput.trim() || validation.remaining === 0}
            onClick={() => appendSerial(draftInput)}
            className="px-3 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 disabled:bg-slate-300 text-white text-xs font-bold inline-flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer disabled:cursor-not-allowed"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Add</span>
          </button>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            disabled={validation.remaining === 0}
            onClick={() => setScannerOpen(true)}
            className="px-3 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 disabled:bg-slate-300 text-white text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer disabled:cursor-not-allowed"
            title="Scan Barcode / QR Code with Camera or USB Scanner"
          >
            <ScanLine className="w-3.5 h-3.5" />
            <span>Scan</span>
          </button>

          <button
            type="button"
            disabled={validation.remaining === 0}
            onClick={handleAutoGenerate}
            className="px-3 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 disabled:bg-slate-300 text-white text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer disabled:cursor-not-allowed"
            title="Auto-generate remaining unique serial numbers (e.g. DRL-2026-001)"
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>Auto-Generate Serials</span>
          </button>
        </div>
      </div>

      {/* Inline Validation Alert */}
      {(inlineError || validation.overflow > 0 || validation.invalidMap.size > 0) && (
        <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 rounded-lg bg-rose-100/90 border border-rose-300 text-rose-900 text-[11px] font-semibold">
          <div className="flex items-center gap-1.5 min-w-0">
            <AlertTriangle className="w-3.5 h-3.5 text-rose-600 shrink-0" />
            <span className="break-words">
              {inlineError ||
                (validation.overflow > 0
                  ? `${validation.overflow} extra serial(s) entered beyond Qty ${targetCount}. Remove extras or trim.`
                  : 'One or more serial numbers are duplicated or already registered in the system.')}
            </span>
          </div>
          {validation.overflow > 0 && (
            <button
              type="button"
              onClick={handleTrimOverflow}
              className="px-2 py-0.5 rounded bg-rose-700 hover:bg-rose-800 text-white text-[10px] font-bold whitespace-nowrap shrink-0 cursor-pointer"
            >
              Trim to {targetCount}
            </button>
          )}
        </div>
      )}

      {/* Entered Serial Chips */}
      {validation.cleaned.length > 0 && (
        <div className="space-y-1.5">
          <div className="flex items-center justify-between text-[11px] text-slate-600 font-semibold">
            <span>
              Entered Units ({validation.cleaned.length} of {targetCount}):
            </span>
            <button
              type="button"
              onClick={() => {
                onChange([]);
                setInlineError(null);
              }}
              className="inline-flex items-center gap-1 text-rose-600 hover:text-rose-800 font-bold cursor-pointer"
            >
              <Trash2 className="w-3 h-3" />
              <span>Clear List</span>
            </button>
          </div>

          <div className="flex flex-wrap gap-1.5 max-h-36 overflow-y-auto p-2 rounded-lg bg-white border border-slate-200">
            {validation.cleaned.map((sn, idx) => {
              const errMsg = validation.invalidMap.get(sn);
              const isOverflow = idx >= targetCount;
              return (
                <span
                  key={`${sn}-${idx}`}
                  title={errMsg || (isOverflow ? 'Exceeds receiving quantity' : `Unit #${idx + 1}`)}
                  className={`inline-flex items-center gap-1.5 px-2 py-1 rounded-md border font-mono text-[11px] font-bold ${
                    errMsg || isOverflow
                      ? 'bg-rose-50 border-rose-300 text-rose-800'
                      : 'bg-slate-50 border-slate-300 text-slate-900'
                  }`}
                >
                  <span className="text-[10px] text-slate-400">#{idx + 1}</span>
                  <span>{sn}</span>
                  {errMsg && (
                    <span className="font-sans text-[10px] text-rose-700 font-semibold">
                      ({errMsg})
                    </span>
                  )}
                  <button
                    type="button"
                    onClick={() => handleRemoveSerial(sn)}
                    className="text-slate-400 hover:text-rose-600 cursor-pointer"
                    aria-label={`Remove ${sn}`}
                  >
                    <X className="w-3 h-3" />
                  </button>
                </span>
              );
            })}
          </div>
        </div>
      )}

      <BarcodeScannerModal
        isOpen={scannerOpen}
        onClose={() => setScannerOpen(false)}
        mode="captureRaw"
        title={`Scan Serial Number — ${item.itemName}`}
        subtitle={`Capture unit ${Math.min(validation.cleaned.length + 1, targetCount)} of ${targetCount} via Camera or USB Scanner`}
        onCaptureRawCode={(rawCode) => {
          appendSerial(rawCode);
          setScannerOpen(false);
        }}
      />
    </div>
  );
};
