import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Wrench,
  Send,
  Search,
  MapPin,
  Users2,
  Calendar,
  CheckCircle2,
  Hash,
} from 'lucide-react';
import { PendingRepairQueueEntry } from '../../types';
import { useStock } from '../../context/StockContext';
import { formatDate, formatNumber } from '../../utils/exportUtils';

interface PendingRepairQueueSectionProps {
  entries: PendingRepairQueueEntry[];
  scopeLabel?: string;
  showOriginColumn?: boolean;
  showEmptyState?: boolean;
  onDispatchEntry: (entry: PendingRepairQueueEntry) => void;
}

export const PendingRepairQueueSection: React.FC<PendingRepairQueueSectionProps> = ({
  entries,
  scopeLabel,
  showOriginColumn = true,
  showEmptyState = true,
  onDispatchEntry,
}) => {
  const { canUserSendLocationToService } = useStock();
  const [searchQuery, setSearchQuery] = useState('');

  const filteredEntries = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return entries;
    return entries.filter((e) => {
      return (
        e.itemCode.toLowerCase().includes(q) ||
        e.itemName.toLowerCase().includes(q) ||
        (e.serialNumber || '').toLowerCase().includes(q) ||
        e.returningTeamName.toLowerCase().includes(q) ||
        e.siteName.toLowerCase().includes(q) ||
        (e.returnVoucherNumber || '').toLowerCase().includes(q) ||
        e.repairNotes.toLowerCase().includes(q)
      );
    });
  }, [entries, searchQuery]);

  const totalPendingUnits = useMemo(
    () => entries.reduce((sum, e) => sum + Number(e.quantity || 0), 0),
    [entries]
  );

  if (entries.length === 0) {
    if (!showEmptyState) return null;
    return (
      <section
        aria-label="Pending to Repair Queue"
        className="rounded-2xl bg-white border border-emerald-200 shadow-xs overflow-hidden"
      >
        <div className="px-5 py-6 flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-gradient-to-r from-emerald-50/80 via-white to-emerald-50/40">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-emerald-100 border border-emerald-200 text-emerald-700 flex items-center justify-center shrink-0">
              <CheckCircle2 className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-sm font-extrabold text-slate-900">
                Pending to Repair Queue — All Clear
              </h2>
              <p className="text-xs text-slate-600 mt-0.5">
                No team-returned items are currently awaiting repair dispatch
                {scopeLabel ? ` at ${scopeLabel}` : ''}. All returned faulty equipment has been dispatched or restored.
              </p>
            </div>
          </div>
          <span className="px-3 py-1 rounded-lg bg-emerald-100 text-emerald-800 border border-emerald-200 text-xs font-bold whitespace-nowrap self-start sm:self-center">
            0 Pending Dispatch
          </span>
        </div>
      </section>
    );
  }

  return (
    <section
      aria-label="Pending to Repair Queue"
      className="rounded-2xl bg-white border-2 border-amber-300 shadow-[0_14px_30px_-14px_rgba(217,119,6,0.28)] overflow-hidden"
    >
      {/* High-Visibility Amber Header */}
      <div className="px-5 py-4 bg-gradient-to-r from-amber-950 via-amber-900 to-orange-950 text-white flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex items-start sm:items-center gap-3 min-w-0">
          <div className="w-10 h-10 rounded-xl bg-amber-400/20 border border-amber-300/45 text-amber-300 flex items-center justify-center shrink-0">
            <AlertTriangle className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-sm sm:text-base font-extrabold tracking-tight text-white">
                Pending to Repair — Awaiting Dispatch to H/O or Region
              </h2>
              <span className="px-2.5 py-0.5 rounded-md bg-amber-400 text-slate-950 text-[11px] font-extrabold tabular-nums whitespace-nowrap">
                {entries.length} Item{entries.length === 1 ? '' : 's'} ({formatNumber(totalPendingUnits)} Unit{totalPendingUnits === 1 ? '' : 's'})
              </span>
            </div>
            <p className="text-xs text-amber-100/90 mt-0.5 leading-snug">
              Returned by Field Teams with condition <strong>&ldquo;Need to be Repaired&rdquo;</strong>. Team custody is released and stock is segregated from usable yard inventory until dispatched and repaired.
            </p>
          </div>
        </div>

        {entries.length > 3 && (
          <div className="relative w-full lg:w-64 shrink-0">
            <Search className="w-3.5 h-3.5 text-amber-200/80 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Filter item, serial, team..."
              className="w-full pl-8 pr-3 py-1.5 rounded-lg bg-white/15 border border-white/25 text-xs text-white placeholder:text-amber-100/70 focus:outline-none focus:ring-2 focus:ring-amber-300"
            />
          </div>
        )}
      </div>

      {/* Pending to Repair Table */}
      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="bg-amber-50/90 border-b border-amber-200 text-[11px] font-bold text-amber-950 uppercase tracking-wider">
              <th className="py-2.5 px-4 whitespace-nowrap">Item Code &amp; Name</th>
              <th className="py-2.5 px-3 whitespace-nowrap">Serial No. / Qty</th>
              {showOriginColumn && (
                <th className="py-2.5 px-3 whitespace-nowrap">Parent Site</th>
              )}
              <th className="py-2.5 px-3 whitespace-nowrap">Returning Team &amp; Date</th>
              <th className="py-2.5 px-3">Repair Notes / Reported Fault</th>
              <th className="py-2.5 px-4 text-right whitespace-nowrap">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-amber-100 text-xs">
            {filteredEntries.length === 0 ? (
              <tr>
                <td
                  colSpan={showOriginColumn ? 6 : 5}
                  className="py-6 text-center text-slate-500 text-xs"
                >
                  No pending repair records match &ldquo;{searchQuery}&rdquo;.
                </td>
              </tr>
            ) : (
              filteredEntries.map((entry) => {
                const canDispatch = canUserSendLocationToService(
                  entry.originLocationType,
                  entry.originLocationId
                );

                return (
                  <tr
                    key={entry.id}
                    className="bg-white hover:bg-amber-50/55 transition-colors"
                  >
                    <td className="py-3 px-4 align-middle">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="font-mono font-bold text-slate-900 bg-slate-100 border border-slate-200 px-1.5 py-0.5 rounded text-[11px]">
                          {entry.itemCode}
                        </span>
                        <span className="px-1.5 py-0.5 rounded bg-amber-100 text-amber-900 border border-amber-300 text-[10px] font-extrabold uppercase">
                          Pending Repair
                        </span>
                      </div>
                      <div className="font-bold text-slate-900 text-[13px] mt-1 leading-snug">
                        {entry.itemName}
                      </div>
                      <div className="text-[11px] text-slate-500">{entry.category}</div>
                    </td>

                    <td className="py-3 px-3 align-middle whitespace-nowrap">
                      {entry.isSerialized && entry.serialNumber ? (
                        <div className="space-y-1">
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-indigo-50 text-indigo-900 border border-indigo-200 font-mono text-[11px] font-extrabold">
                            <Hash className="w-3 h-3 text-indigo-600 shrink-0" />
                            {entry.serialNumber}
                          </span>
                          <div className="text-[11px] font-semibold text-slate-600 tabular-nums">
                            Qty: 1 {entry.unit} (Serialized)
                          </div>
                        </div>
                      ) : (
                        <div className="space-y-0.5">
                          <div className="font-mono font-extrabold text-amber-900 text-sm tabular-nums">
                            {formatNumber(entry.quantity)} {entry.unit}
                          </div>
                          <div className="text-[10.5px] text-slate-500">Bulk Yard Stock</div>
                        </div>
                      )}
                    </td>

                    {showOriginColumn && (
                      <td className="py-3 px-3 align-middle whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5 font-bold text-slate-800">
                          <MapPin className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                          <span>{entry.siteName}</span>
                        </div>
                        <div className="text-[10.5px] text-slate-500 mt-0.5">
                          {entry.originLocationType}
                          {entry.parentRegionName ? ` · Parent: ${entry.parentRegionName}` : ''}
                        </div>
                      </td>
                    )}

                    <td className="py-3 px-3 align-middle whitespace-nowrap">
                      <div className="inline-flex items-center gap-1.5 font-bold text-slate-800">
                        <Users2 className="w-3.5 h-3.5 text-blue-600 shrink-0" />
                        <span>{entry.returningTeamName}</span>
                      </div>
                      <div className="flex items-center gap-1.5 text-[11px] text-slate-500 mt-0.5 tabular-nums">
                        <Calendar className="w-3 h-3 text-slate-400 shrink-0" />
                        <span>{formatDate(entry.returnDate)}</span>
                        {entry.returnVoucherNumber && (
                          <span className="font-mono text-[10px] bg-slate-100 border border-slate-200 px-1.5 py-0.2 rounded text-slate-700 font-semibold">
                            {entry.returnVoucherNumber}
                          </span>
                        )}
                      </div>
                    </td>

                    <td className="py-3 px-3 align-middle max-w-[280px]">
                      <p
                        className="text-xs font-medium text-slate-800 line-clamp-2"
                        title={entry.repairNotes}
                      >
                        {entry.repairNotes}
                      </p>
                      {entry.returnedBy && (
                        <p className="text-[10.5px] text-slate-500 mt-0.5">
                          Logged by {entry.returnedBy}
                        </p>
                      )}
                    </td>

                    <td className="py-3 px-4 align-middle text-right whitespace-nowrap">
                      {canDispatch ? (
                        <button
                          type="button"
                          onClick={() => onDispatchEntry(entry)}
                          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-amber-600 hover:bg-amber-700 text-white font-bold text-xs shadow-xs transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                        >
                          <Send className="w-3.5 h-3.5" />
                          <span>Dispatch to H/O or Region</span>
                        </button>
                      ) : (
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-100 text-slate-500 border border-slate-200 text-[11px] font-semibold">
                          <Wrench className="w-3 h-3" />
                          View Only
                        </span>
                      )}
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </section>
  );
};
