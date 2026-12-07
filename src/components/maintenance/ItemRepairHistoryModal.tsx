import React, { useEffect, useMemo, useState } from 'react';
import {
  History,
  X,
  Wrench,
  Calendar,
  Clock,
  Receipt,
  MapPin,
  ShieldCheck,
  Filter,
  Send,
} from 'lucide-react';
import { Item, ServiceRepairRecord } from '../../types';
import { useStock } from '../../context/StockContext';
import { formatIsoToCountryYyyyMmDd } from '../../utils/countryTimezoneUtils';

interface ItemRepairHistoryModalProps {
  item: Item | null;
  initialAssetId?: string;
  onClose: () => void;
  onSendToService?: (item: Item, assetId?: string) => void;
}

function parseYyyyMmDdToUtcDayMs(dayStr: string): number | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec((dayStr || '').trim());
  if (!m) return null;
  return Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
}

export function calculateDowntimeDays(
  record: ServiceRepairRecord,
  country?: string
): {
  days: number | null;
  hours: number | null;
  label: string | null;
  isOngoing: boolean;
} {
  const startRaw = record.sentDate;
  if (!startRaw) return { days: null, hours: null, label: null, isOngoing: false };
  const startMs = new Date(startRaw).getTime();
  if (Number.isNaN(startMs)) return { days: null, hours: null, label: null, isOngoing: false };

  const startDay = formatIsoToCountryYyyyMmDd(startRaw, country);
  const startDayUtc = parseYyyyMmDdToUtcDayMs(startDay);

  const computeResult = (endRaw: string, isOngoing: boolean) => {
    const endMs = new Date(endRaw).getTime();
    if (Number.isNaN(endMs)) return { days: null, hours: null, label: null, isOngoing: false };

    const endDay = formatIsoToCountryYyyyMmDd(endRaw, country);
    const endDayUtc = parseYyyyMmDdToUtcDayMs(endDay);
    const diffMs = Math.max(0, endMs - startMs);
    const calendarDays =
      startDayUtc !== null && endDayUtc !== null
        ? Math.max(0, Math.round((endDayUtc - startDayUtc) / (1000 * 60 * 60 * 24)))
        : Math.max(0, Math.floor(diffMs / (1000 * 60 * 60 * 24)));

    if (calendarDays === 0 && diffMs < 24 * 60 * 60 * 1000) {
      const hours = Math.max(0, Math.round(diffMs / (1000 * 60 * 60)));
      const label =
        hours > 0
          ? `< 1 Day (${hours} ${hours === 1 ? 'hr' : 'hrs'})`
          : '< 1 Day (< 1 hr)';
      return { days: 0, hours, label, isOngoing };
    }

    return {
      days: calendarDays,
      hours: Math.round(diffMs / (1000 * 60 * 60)),
      label: `${calendarDays} ${calendarDays === 1 ? 'Day' : 'Days'}`,
      isOngoing,
    };
  };

  if (record.returnedDate) {
    return computeResult(record.returnedDate, false);
  }

  if (
    record.status === 'Sent to Service / Repair' ||
    record.status === 'Repair Done & Ready to Release Back'
  ) {
    return computeResult(new Date().toISOString(), true);
  }

  return { days: null, hours: null, label: null, isOngoing: false };
}

export const ItemRepairHistoryModal: React.FC<ItemRepairHistoryModalProps> = ({
  item,
  initialAssetId,
  onClose,
  onSendToService,
}) => {
  const { activeServiceRepairs, activeSerializedUnits, config, currentTenant } = useStock();
  const [selectedAssetId, setSelectedAssetId] = useState<string>(initialAssetId?.trim() || 'ALL');

  useEffect(() => {
    setSelectedAssetId(initialAssetId?.trim() || 'ALL');
  }, [item?.id, initialAssetId]);

  const itemRepairs = useMemo(() => {
    if (!item) return [];
    return activeServiceRepairs
      .filter((r) => r.itemId === item.id)
      .sort((a, b) => new Date(b.requestedAt).getTime() - new Date(a.requestedAt).getTime());
  }, [activeServiceRepairs, item]);

  const distinctAssetIds = useMemo(() => {
    const set = new Set<string>();
    if (initialAssetId?.trim()) {
      set.add(initialAssetId.trim());
    }
    if (item) {
      activeSerializedUnits
        .filter((u) => u.itemId === item.id && u.serialNumber?.trim())
        .forEach((u) => set.add(u.serialNumber.trim()));
    }
    itemRepairs.forEach((r) => {
      if (r.assetId?.trim()) set.add(r.assetId.trim());
    });
    return Array.from(set).sort();
  }, [itemRepairs, activeSerializedUnits, item, initialAssetId]);

  const filteredRepairs = useMemo(() => {
    if (selectedAssetId === 'ALL') return itemRepairs;
    return itemRepairs.filter((r) => r.assetId.trim() === selectedAssetId);
  }, [itemRepairs, selectedAssetId]);

  const summary = useMemo(() => {
    let totalDowntime = 0;
    let totalCost = 0;
    let activeCount = 0;
    filteredRepairs.forEach((r) => {
      if (r.status !== 'Completed / Returned') activeCount++;
      const dt = calculateDowntimeDays(r, currentTenant?.country);
      if (dt.days !== null) totalDowntime += dt.days;
      if (typeof r.repairCost === 'number') totalCost += r.repairCost;
    });
    return {
      totalEvents: filteredRepairs.length,
      activeCount,
      totalDowntime,
      totalCost,
    };
  }, [filteredRepairs, currentTenant?.country]);

  if (!item) return null;

  const getStatusBadgeClass = (status: ServiceRepairRecord['status']) => {
    switch (status) {
      case 'Pending Regional Approval':
        return 'bg-amber-100 text-amber-800 border-amber-200';
      case 'Approved - Ready to Release':
        return 'bg-sky-100 text-sky-800 border-sky-200';
      case 'Sent to Service / Repair':
        return 'bg-indigo-100 text-indigo-800 border-indigo-200';
      case 'Repair Done & Ready to Release Back':
        return 'bg-cyan-100 text-cyan-900 border-cyan-300';
      case 'Completed / Returned':
        return 'bg-emerald-100 text-emerald-800 border-emerald-200';
      default:
        return 'bg-slate-100 text-slate-700 border-slate-200';
    }
  };

  return (
    <div
      className="fixed inset-0 z-[75] flex items-center justify-center bg-slate-900/65 backdrop-blur-xs p-3 sm:p-5 overflow-y-auto"
    >
      <div
        className="w-full max-w-3xl bg-white rounded-2xl shadow-2xl border border-slate-200 overflow-hidden my-auto"
      >
        {/* Header */}
        <div className="flex items-center justify-between gap-3 px-5 py-4 bg-gradient-to-r from-slate-900 via-slate-800 to-indigo-950 text-white">
          <div className="flex items-center gap-3 min-w-0">
            {item.imageUrl ? (
              <img
                src={item.imageUrl}
                alt={item.itemName}
                className="w-11 h-11 rounded-xl object-cover border border-white/20 bg-white shrink-0"
              />
            ) : (
              <div className="w-11 h-11 rounded-xl bg-indigo-500/20 border border-indigo-400/30 flex items-center justify-center text-indigo-200 shrink-0">
                <History className="w-5 h-5" />
              </div>
            )}
            <div className="min-w-0">
              <h3 className="text-base font-bold truncate">
                Repair &amp; Service History — {item.itemName}
              </h3>
              <p className="text-xs text-slate-300 truncate">
                Code: <span className="font-mono font-semibold">{item.itemCode}</span> • Category: {item.category}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {onSendToService && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onSendToService(item, selectedAssetId !== 'ALL' ? selectedAssetId : undefined);
                }}
                className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold bg-amber-500 hover:bg-amber-600 text-white shadow-xs cursor-pointer"
              >
                <Send className="w-3.5 h-3.5" />
                Send Unit to Service
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-lg text-slate-300 hover:text-white hover:bg-white/10 cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Summary KPI Strip & Asset Filter */}
        <div className="px-5 py-3.5 bg-slate-50 border-b border-slate-200 space-y-3">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            <div className="bg-white rounded-xl border border-slate-200 p-2.5">
              <p className="text-[10px] font-bold text-slate-400 uppercase">Total Repairs</p>
              <p className="text-lg font-extrabold text-slate-900 tabular-nums">{summary.totalEvents}</p>
            </div>
            <div className="bg-white rounded-xl border border-slate-200 p-2.5">
              <p className="text-[10px] font-bold text-slate-400 uppercase">Active / Pending</p>
              <p className="text-lg font-extrabold text-amber-600 tabular-nums">{summary.activeCount}</p>
            </div>
            <div className="bg-white rounded-xl border border-slate-200 p-2.5">
              <p className="text-[10px] font-bold text-slate-400 uppercase">Total Downtime</p>
              <p className="text-lg font-extrabold text-indigo-700 tabular-nums">{summary.totalDowntime} Days</p>
            </div>
            <div className="bg-white rounded-xl border border-slate-200 p-2.5">
              <p className="text-[10px] font-bold text-slate-400 uppercase">Total Cost</p>
              <p className="text-lg font-extrabold text-emerald-700 tabular-nums">
                {config.currencySymbol || 'Rs.'} {summary.totalCost.toLocaleString()}
              </p>
            </div>
          </div>

          {distinctAssetIds.length > 0 && (
            <div className="flex items-center justify-between gap-3 flex-wrap">
              <div className="flex items-center gap-2 text-xs font-bold text-slate-700">
                <Filter className="w-3.5 h-3.5 text-slate-400" />
                <span>Filter by Asset ID / Serial Number:</span>
              </div>
              <select
                value={selectedAssetId}
                onChange={(e) => setSelectedAssetId(e.target.value)}
                className="px-3 py-1.5 text-xs font-mono font-bold bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500"
              >
                <option value="ALL">All Asset Units ({itemRepairs.length} records)</option>
                {distinctAssetIds.map((aid) => (
                  <option key={aid} value={aid}>
                    {aid}
                  </option>
                ))}
              </select>
            </div>
          )}
        </div>

        {/* Chronological Repair Events List */}
        <div className="p-5 max-h-[58vh] overflow-y-auto space-y-3.5">
          {filteredRepairs.length === 0 ? (
            <div className="text-center py-10 px-4 border-2 border-dashed border-slate-200 rounded-2xl bg-slate-50/50">
              <Wrench className="w-9 h-9 text-slate-300 mx-auto mb-2" />
              <p className="text-sm font-bold text-slate-700">
                {selectedAssetId !== 'ALL'
                  ? `No service or repair events recorded yet for ${selectedAssetId}`
                  : 'No service or repair events recorded yet'}
              </p>
              <p className="text-xs text-slate-500 mt-1">
                Whenever any unit of this item is sent for maintenance or repair, every dispatch, service center, cost, and downtime day is permanently logged here.
              </p>
            </div>
          ) : (
            filteredRepairs.map((rec) => {
              const dt = calculateDowntimeDays(rec, currentTenant?.country);
              return (
                <div
                  key={rec.id}
                  className="rounded-xl border border-slate-200 bg-white shadow-xs overflow-hidden"
                >
                  {/* Card Top Bar */}
                  <div className="px-4 py-2.5 bg-slate-50/90 border-b border-slate-200 flex items-center justify-between gap-2 flex-wrap">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-xs font-extrabold text-slate-800">{rec.repairNumber}</span>
                      <span className="px-2 py-0.5 rounded-md bg-indigo-100 text-indigo-800 border border-indigo-200 font-mono text-xs font-bold">
                        {rec.assetId}
                      </span>
                      <span
                        className={`px-2 py-0.5 rounded-md text-[11px] font-bold border ${getStatusBadgeClass(
                          rec.status
                        )}`}
                      >
                        {rec.status}
                      </span>
                    </div>

                    {dt.label !== null && (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-slate-200/70 text-slate-800 text-[11px] font-bold tabular-nums">
                        <Clock className="w-3 h-3 text-slate-600" />
                        Downtime: {dt.label}
                        {dt.isOngoing ? ' (Ongoing)' : ''}
                      </span>
                    )}
                  </div>

                  {/* Card Details Grid */}
                  <div className="p-4 space-y-3 text-xs">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <p className="text-[10px] font-bold text-slate-400 uppercase">Origin Site &amp; Fault</p>
                        <p className="font-bold text-slate-800 flex items-center gap-1 mt-0.5">
                          <MapPin className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                          {rec.originLocationName} ({rec.originLocationType})
                        </p>
                        <p className="text-slate-700 mt-1 leading-relaxed">{rec.faultDescription}</p>
                      </div>

                      <div>
                        <p className="text-[10px] font-bold text-slate-400 uppercase">
                          Approved Destination &amp; Service Center
                        </p>
                        <p className="font-bold text-slate-800 mt-0.5">
                          {rec.approvedDestination || 'Awaiting Regional Instruction'}
                        </p>
                        <p className="text-slate-600 mt-0.5">
                          Workshop / Vendor:{' '}
                          <span className="font-semibold text-slate-900">
                            {rec.serviceCenterName || 'Not assigned yet'}
                          </span>
                        </p>
                        {rec.approvedBy && (
                          <p className="text-[11px] text-slate-500 mt-0.5">
                            Approved by {rec.approvedBy}
                          </p>
                        )}
                      </div>
                    </div>

                    {/* Exact Dates Timeline */}
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-2.5 border-t border-slate-100">
                      <div className="p-2 rounded-lg bg-slate-50 border border-slate-100">
                        <span className="text-[10px] font-bold text-slate-400 uppercase flex items-center gap-1">
                          <Calendar className="w-3 h-3" /> Sent Date
                        </span>
                        <span className="text-xs font-bold text-slate-800 tabular-nums mt-0.5 block">
                          {rec.sentDate ? formatIsoToCountryYyyyMmDd(rec.sentDate, currentTenant?.country) : 'Awaiting Release'}
                        </span>
                      </div>

                      <div className="p-2 rounded-lg bg-slate-50 border border-slate-100">
                        <span className="text-[10px] font-bold text-slate-400 uppercase flex items-center gap-1">
                          <Wrench className="w-3 h-3" /> Repaired Date
                        </span>
                        <span className="text-xs font-bold text-slate-800 tabular-nums mt-0.5 block">
                          {rec.repairedDate ? formatIsoToCountryYyyyMmDd(rec.repairedDate, currentTenant?.country) : '—'}
                        </span>
                      </div>

                      <div className="p-2 rounded-lg bg-slate-50 border border-slate-100">
                        <span className="text-[10px] font-bold text-slate-400 uppercase flex items-center gap-1">
                          <Calendar className="w-3 h-3" /> Returned Date
                        </span>
                        <span className="text-xs font-bold text-emerald-700 tabular-nums mt-0.5 block">
                          {rec.returnedDate ? formatIsoToCountryYyyyMmDd(rec.returnedDate, currentTenant?.country) : '—'}
                        </span>
                      </div>
                    </div>

                    {/* Work Done, Cost & Invoice Ref */}
                    {(rec.repairNotes || rec.repairCost !== undefined || rec.jobCardRef) && (
                      <div className="p-2.5 rounded-lg bg-emerald-50/60 border border-emerald-200/80 space-y-1.5">
                        {rec.repairNotes && (
                          <p className="text-xs text-slate-800">
                            <span className="font-bold text-emerald-900">Work Done:</span> {rec.repairNotes}
                          </p>
                        )}
                        <div className="flex items-center gap-4 flex-wrap text-[11px] font-semibold text-slate-700">
                          {rec.repairCost !== undefined && (
                            <span className="tabular-nums">
                              Cost:{' '}
                              <span className="font-bold text-emerald-800">
                                {config.currencySymbol || 'Rs.'} {rec.repairCost.toLocaleString()}
                              </span>
                            </span>
                          )}
                          {rec.jobCardRef && (
                            <span className="inline-flex items-center gap-1 font-mono">
                              <Receipt className="w-3 h-3 text-slate-500" />
                              Ref: {rec.jobCardRef}
                            </span>
                          )}
                          {rec.receivedLocationName && (
                            <span>Returned To: {rec.receivedLocationName}</span>
                          )}
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Immutable Audit Footer */}
        <div className="px-5 py-3 bg-slate-50 border-t border-slate-200 flex items-center justify-between gap-3 flex-wrap">
          <p className="text-[11px] text-slate-500 flex items-center gap-1.5">
            <ShieldCheck className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
            Immutable maintenance audit history — service logs cannot be edited or deleted.
          </p>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-1.5 text-xs font-bold text-slate-700 bg-white border border-slate-300 hover:bg-slate-100 rounded-lg cursor-pointer"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
};
