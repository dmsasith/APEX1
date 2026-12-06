import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  ScanLine,
  Search,
  X,
} from 'lucide-react';
import { SerializedUnit, SerializedUnitLocationType } from '../../types';
import { useStock } from '../../context/StockContext';
import { BarcodeScannerModal } from './BarcodeScannerModal';

interface SerialUnitSelectorProps {
  itemId: string;
  itemName?: string;
  locationType: SerializedUnitLocationType;
  locationId: string;
  locationLabel?: string;
  requiredQty: number;
  selectedSerials: string[];
  onChange: (nextSerials: string[]) => void;
  /** Allow selecting Scrapped units (e.g. Damaged / Scrap return) */
  allowScrapped?: boolean;
  /** Serials already selected in other rows of the same batch form */
  excludedSerials?: string[];
  /** Optional explicit unit list (e.g. exact dispatched serials during Accept Stock Request) */
  availableUnitsOverride?: SerializedUnit[];
  compact?: boolean;
}

export const SerialUnitSelector: React.FC<SerialUnitSelectorProps> = ({
  itemId,
  itemName,
  locationType,
  locationId,
  locationLabel,
  requiredQty,
  selectedSerials,
  onChange,
  allowScrapped = false,
  excludedSerials = [],
  availableUnitsOverride,
  compact = false,
}) => {
  const { getSerializedUnitsAtLocation } = useStock();
  const [searchOrScanInput, setSearchOrScanInput] = useState('');
  const [scanError, setScanError] = useState<string | null>(null);
  const [scannerOpen, setScannerOpen] = useState(false);

  const targetCount = Math.max(0, Math.floor(Number(requiredQty) || 0));

  const excludedSet = useMemo(
    () => new Set(excludedSerials.map((s) => s.trim().toUpperCase()).filter(Boolean)),
    [excludedSerials]
  );

  const availableUnits = useMemo(() => {
    const base =
      availableUnitsOverride ??
      getSerializedUnitsAtLocation(itemId, locationType, locationId, {
        includeInRepair: false,
        includeScrapped: allowScrapped,
        excludeInTransit: true,
      });
    return base.filter((u) => !excludedSet.has(u.serialNumber.toUpperCase()));
  }, [
    availableUnitsOverride,
    getSerializedUnitsAtLocation,
    itemId,
    locationType,
    locationId,
    allowScrapped,
    excludedSet,
  ]);

  const availableMap = useMemo(() => {
    const map = new Map<string, SerializedUnit>();
    availableUnits.forEach((u) => map.set(u.serialNumber.toUpperCase(), u));
    return map;
  }, [availableUnits]);

  const cleanSelected = useMemo(
    () =>
      Array.from(
        new Set(
          selectedSerials
            .map((s) => s.trim().toUpperCase())
            .filter((sn) => availableMap.has(sn))
        )
      ),
    [selectedSerials, availableMap]
  );

  const filteredUnits = useMemo(() => {
    const q = searchOrScanInput.trim().toLowerCase();
    if (!q) return availableUnits;
    return availableUnits.filter(
      (u) =>
        u.serialNumber.toLowerCase().includes(q) ||
        (u.grnRef && u.grnRef.toLowerCase().includes(q)) ||
        (u.poRef && u.poRef.toLowerCase().includes(q))
    );
  }, [availableUnits, searchOrScanInput]);

  const toggleSerial = (serialNumber: string) => {
    const sn = serialNumber.trim().toUpperCase();
    setScanError(null);
    if (cleanSelected.includes(sn)) {
      onChange(cleanSelected.filter((s) => s !== sn));
      return;
    }
    if (targetCount > 0 && cleanSelected.length >= targetCount) {
      setScanError(
        `You already selected all ${targetCount} required serial number(s). Deselect one first or increase the quantity.`
      );
      return;
    }
    onChange([...cleanSelected, sn]);
  };

  const selectByScannedCode = (rawCode: string) => {
    const sn = rawCode.trim().toUpperCase();
    if (!sn) return;
    if (!availableMap.has(sn)) {
      setScanError(
        `Serial "${sn}" is not an available Active unit at ${locationLabel || locationType}.`
      );
      return;
    }
    if (cleanSelected.includes(sn)) {
      setScanError(`Serial "${sn}" is already selected.`);
      return;
    }
    if (targetCount > 0 && cleanSelected.length >= targetCount) {
      setScanError(`Already selected ${targetCount} / ${targetCount} required units.`);
      return;
    }
    onChange([...cleanSelected, sn]);
    setSearchOrScanInput('');
    setScanError(null);
  };

  if (targetCount <= 0) return null;

  const isComplete = cleanSelected.length === targetCount;
  const insufficientAvailable = availableUnits.length < targetCount;

  return (
    <div
      className={`rounded-xl border transition-colors ${
        isComplete
          ? 'border-emerald-300 bg-emerald-50/50'
          : insufficientAvailable
          ? 'border-rose-300 bg-rose-50/50'
          : 'border-amber-300 bg-amber-50/50'
      } ${compact ? 'p-2.5 space-y-2' : 'p-3.5 space-y-2.5'}`}
    >
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="min-w-0">
          <div className="text-xs font-bold text-slate-900">
            Select Exact Serial Numbers {itemName ? `— ${itemName}` : ''}
          </div>
          <p className="text-[11px] text-slate-600 leading-snug">
            Check or scan exactly <strong className="font-mono">{targetCount}</strong> physical unit{targetCount === 1 ? '' : 's'} from{' '}
            <strong>{locationLabel || locationType}</strong> ({availableUnits.length} available).
          </p>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <span
            className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg font-mono text-xs font-bold tabular-nums whitespace-nowrap ${
              isComplete
                ? 'bg-emerald-600 text-white'
                : insufficientAvailable
                ? 'bg-rose-600 text-white'
                : 'bg-amber-600 text-white'
            }`}
          >
            {isComplete ? (
              <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
            ) : (
              <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
            )}
            <span>
              Selected {cleanSelected.length} / {targetCount}
            </span>
          </span>
        </div>
      </div>

      {/* Insufficient Available Units Warning */}
      {insufficientAvailable && (
        <div className="flex items-center gap-2 px-3 py-2 rounded-lg bg-rose-100 border border-rose-300 text-rose-900 text-[11px] font-semibold">
          <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0" />
          <span>
            Only <strong className="font-mono">{availableUnits.length}</strong> available serialized unit(s) exist at{' '}
            <strong>{locationLabel || locationType}</strong>, but Qty{' '}
            <strong className="font-mono">{targetCount}</strong> is requested. Reduce quantity or receive serialized units first.
          </span>
        </div>
      )}

      {/* Search / USB Scan + Camera Scan Row */}
      {availableUnits.length > 0 && (
        <div className="flex items-center gap-2">
          <div className="relative flex-1 min-w-0">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchOrScanInput}
              onChange={(e) => {
                setSearchOrScanInput(e.target.value);
                if (scanError) setScanError(null);
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  selectByScannedCode(searchOrScanInput);
                }
              }}
              placeholder="Search serial or scan with USB scanner & press Enter..."
              className="w-full pl-8 pr-7 py-1.5 border border-slate-300 rounded-lg text-xs font-mono bg-white text-slate-900 focus:ring-2 focus:ring-slate-900 focus:outline-none"
            />
            {searchOrScanInput && (
              <button
                type="button"
                onClick={() => setSearchOrScanInput('')}
                className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          <button
            type="button"
            onClick={() => setScannerOpen(true)}
            className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <ScanLine className="w-3.5 h-3.5" />
            <span>Scan to Select</span>
          </button>

          {cleanSelected.length > 0 && (
            <button
              type="button"
              onClick={() => {
                onChange([]);
                setScanError(null);
              }}
              className="px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-100 text-slate-700 text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer"
            >
              Clear
            </button>
          )}
        </div>
      )}

      {scanError && (
        <div className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-rose-100 border border-rose-300 text-rose-900 text-[11px] font-semibold">
          <AlertTriangle className="w-3.5 h-3.5 text-rose-600 shrink-0" />
          <span>{scanError}</span>
        </div>
      )}

      {/* Checkbox List of Available Serialized Units */}
      {availableUnits.length > 0 && (
        <div className="max-h-44 overflow-y-auto rounded-lg border border-slate-200 bg-white divide-y divide-slate-100">
          {filteredUnits.length === 0 ? (
            <div className="p-3 text-center text-xs text-slate-400">
              No matching serial numbers at {locationLabel || locationType}.
            </div>
          ) : (
            filteredUnits.map((unit) => {
              const isChecked = cleanSelected.includes(unit.serialNumber.toUpperCase());
              const isDisabled = !isChecked && cleanSelected.length >= targetCount;
              return (
                <label
                  key={unit.id}
                  className={`flex items-center justify-between gap-2 px-3 py-2 text-xs transition-colors ${
                    isChecked
                      ? 'bg-emerald-50/80 text-emerald-950 font-semibold cursor-pointer'
                      : isDisabled
                      ? 'opacity-50 cursor-not-allowed'
                      : 'hover:bg-slate-50 cursor-pointer'
                  }`}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <input
                      type="checkbox"
                      checked={isChecked}
                      disabled={isDisabled}
                      onChange={() => toggleSerial(unit.serialNumber)}
                      className="h-4 w-4 rounded border-slate-300 text-emerald-600 focus:ring-emerald-600 cursor-pointer shrink-0"
                    />
                    <span className="font-mono font-bold text-slate-900 truncate">
                      {unit.serialNumber}
                    </span>
                    {unit.grnRef && (
                      <span className="text-[10px] font-mono text-slate-500 hidden sm:inline">
                        GRN: {unit.grnRef}
                      </span>
                    )}
                  </div>
                  <span
                    className={`px-2 py-0.5 rounded text-[10px] font-bold whitespace-nowrap shrink-0 ${
                      unit.status === 'Active'
                        ? 'bg-emerald-100 text-emerald-800'
                        : 'bg-slate-200 text-slate-700'
                    }`}
                  >
                    {unit.status}
                  </span>
                </label>
              );
            })
          )}
        </div>
      )}

      <BarcodeScannerModal
        isOpen={scannerOpen}
        onClose={() => setScannerOpen(false)}
        mode="captureRaw"
        title={`Scan Unit to Select${itemName ? ` — ${itemName}` : ''}`}
        subtitle={`Scan serial from ${locationLabel || locationType} (${cleanSelected.length} / ${targetCount} selected)`}
        onCaptureRawCode={(rawCode) => {
          selectByScannedCode(rawCode);
          setScannerOpen(false);
        }}
      />
    </div>
  );
};
