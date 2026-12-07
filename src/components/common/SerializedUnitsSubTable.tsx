import React, { useMemo, useState } from 'react';
import { CheckCircle2, History, MapPin, RotateCcw, Search, Wrench, X } from 'lucide-react';
import { Item, SerializedUnit, SerializedUnitLocationType, ServiceRepairRecord } from '../../types';
import { useStock } from '../../context/StockContext';
import { formatDate } from '../../utils/exportUtils';
import { formatServiceRepairCurrentLocation } from '../../utils/serviceRepairUtils';
import { CompleteServiceRepairModal } from '../maintenance/CompleteServiceRepairModal';

interface SerializedUnitsSubTableProps {
  item: Item;
  locationType: SerializedUnitLocationType;
  locationId: string;
  locationName: string;
  onSendUnitToService?: (item: Item, serialNumber: string) => void;
  onViewUnitHistory?: (item: Item, serialNumber: string) => void;
}

const getStatusBadgeClasses = (status: SerializedUnit['status'], inTransit?: boolean): string => {
  if (inTransit) {
    return 'bg-sky-50 text-sky-800 border border-sky-200';
  }
  switch (status) {
    case 'Active':
      return 'bg-emerald-50 text-emerald-800 border border-emerald-200';
    case 'Needs Repair':
      return 'bg-amber-100 text-amber-900 border border-amber-300';
    case 'Pending Regional Approval':
      return 'bg-amber-50 text-amber-800 border border-amber-200';
    case 'Approved - Ready to Release':
      return 'bg-indigo-50 text-indigo-800 border border-indigo-200';
    case 'Sent to Service / Repair':
      return 'bg-violet-50 text-violet-800 border border-violet-300';
    case 'Repair Done & Ready to Release Back':
      return 'bg-cyan-100 text-cyan-900 border border-cyan-300';
    case 'In-Transit Discrepancy':
      return 'bg-amber-100 text-amber-900 border border-amber-400';
    case 'Scrapped':
      return 'bg-rose-50 text-rose-800 border border-rose-200';
    case 'Returned to Supplier':
      return 'bg-orange-50 text-orange-800 border border-orange-200';
    case 'Consumed':
      return 'bg-slate-100 text-slate-700 border border-slate-300';
    default:
      return 'bg-slate-100 text-slate-700 border border-slate-200';
  }
};

export const SerializedUnitsSubTable: React.FC<SerializedUnitsSubTableProps> = ({
  item,
  locationType,
  locationId,
  locationName,
  onSendUnitToService,
  onViewUnitHistory,
}) => {
  const {
    getSerializedUnitsAtLocation,
    activeServiceRepairs,
    canUserSendLocationToService,
    canUserMarkRepairDone,
    canUserReceiveServiceRepair,
  } = useStock();
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'needs-repair' | 'in-repair'>('all');
  const [completingRepair, setCompletingRepair] = useState<ServiceRepairRecord | null>(null);
  const canSendFromThisLocation =
    locationType !== 'Team' && canUserSendLocationToService(locationType, locationId);

  const units = useMemo(
    () =>
      getSerializedUnitsAtLocation(item.id, locationType, locationId, {
        includeInRepair: true,
        includeNeedsRepair: true,
        includeScrapped: true,
        excludeInTransit: false,
      }),
    [getSerializedUnitsAtLocation, item.id, locationType, locationId]
  );

  const activeRepairBySerial = useMemo(() => {
    const map = new Map<string, ServiceRepairRecord>();
    activeServiceRepairs
      .filter((r) => r.status !== 'Completed / Returned' && r.assetId?.trim())
      .forEach((r) => {
        map.set(r.assetId.trim().toUpperCase(), r);
      });
    return map;
  }, [activeServiceRepairs]);

  const latestCompletedRepairBySerial = useMemo(() => {
    const map = new Map<string, ServiceRepairRecord>();
    activeServiceRepairs
      .filter((r) => r.status === 'Completed / Returned' && r.assetId?.trim())
      .sort(
        (a, b) =>
          new Date(b.returnedDate || b.repairedDate || b.requestedAt).getTime() -
          new Date(a.returnedDate || a.repairedDate || a.requestedAt).getTime()
      )
      .forEach((r) => {
        const key = r.assetId.trim().toUpperCase();
        if (!map.has(key)) {
          map.set(key, r);
        }
      });
    return map;
  }, [activeServiceRepairs]);

  const counts = useMemo(() => {
    let active = 0;
    let needsRepair = 0;
    let inRepair = 0;
    let scrapped = 0;
    let inTransit = 0;
    units.forEach((u) => {
      if (u.status === 'Scrapped') {
        scrapped += 1;
      } else if (u.status === 'Needs Repair') {
        needsRepair += 1;
      } else if (
        u.status === 'Pending Regional Approval' ||
        u.status === 'Approved - Ready to Release' ||
        u.status === 'Sent to Service / Repair' ||
        u.status === 'Repair Done & Ready to Release Back'
      ) {
        inRepair += 1;
      } else {
        active += 1;
        if (u.inTransitRequestId) inTransit += 1;
      }
    });
    return { total: units.length, active, needsRepair, inRepair, scrapped, inTransit };
  }, [units]);

  const filteredUnits = useMemo(() => {
    const q = search.trim().toLowerCase();
    return units.filter((u) => {
      const matchesStatus =
        statusFilter === 'all'
          ? true
          : statusFilter === 'active'
          ? u.status === 'Active'
          : statusFilter === 'needs-repair'
          ? u.status === 'Needs Repair'
          : u.status === 'Pending Regional Approval' ||
            u.status === 'Approved - Ready to Release' ||
            u.status === 'Sent to Service / Repair' ||
            u.status === 'Repair Done & Ready to Release Back';
      if (!matchesStatus) return false;
      if (!q) return true;
      const activeRec = activeRepairBySerial.get(u.serialNumber.trim().toUpperCase());
      const locText = activeRec ? formatServiceRepairCurrentLocation(activeRec).toLowerCase() : '';
      return (
        u.serialNumber.toLowerCase().includes(q) ||
        (u.grnRef && u.grnRef.toLowerCase().includes(q)) ||
        (u.poRef && u.poRef.toLowerCase().includes(q)) ||
        u.status.toLowerCase().includes(q) ||
        locText.includes(q)
      );
    });
  }, [units, search, statusFilter, activeRepairBySerial]);

  return (
    <div className="rounded-xl border border-slate-200 bg-white overflow-hidden shadow-2xs">
      {/* Sub-Table Header */}
      <div className="px-3.5 py-2.5 bg-slate-50 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span className="font-bold text-slate-900">
            Individual Serialized Units Owned by {locationName}
          </span>
          <span className="font-mono text-[11px] font-bold px-2 py-0.5 rounded bg-slate-200/80 text-slate-800 tabular-nums">
            Total: {counts.total}
          </span>
          <span className="font-mono text-[11px] font-bold px-2 py-0.5 rounded bg-emerald-100 text-emerald-800 tabular-nums">
            Active: {counts.active}
          </span>
          {counts.needsRepair > 0 && (
            <span className="font-mono text-[11px] font-bold px-2 py-0.5 rounded bg-amber-100 text-amber-900 border border-amber-300 tabular-nums">
              Needs Repair: {counts.needsRepair}
            </span>
          )}
          {counts.inRepair > 0 && (
            <span className="font-mono text-[11px] font-bold px-2 py-0.5 rounded bg-violet-100 text-violet-900 border border-violet-200 tabular-nums">
              In Service / Repair: {counts.inRepair}
            </span>
          )}
          {counts.inTransit > 0 && (
            <span className="font-mono text-[11px] font-bold px-2 py-0.5 rounded bg-sky-100 text-sky-900 tabular-nums">
              In-Transit: {counts.inTransit}
            </span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <div className="inline-flex rounded-lg border border-slate-200 bg-white p-0.5 text-[11px] font-bold">
            <button
              type="button"
              onClick={() => setStatusFilter('all')}
              className={`px-2 py-1 rounded-md cursor-pointer transition-colors ${
                statusFilter === 'all' ? 'bg-slate-900 text-white' : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              All ({counts.total})
            </button>
            <button
              type="button"
              onClick={() => setStatusFilter('active')}
              className={`px-2 py-1 rounded-md cursor-pointer transition-colors ${
                statusFilter === 'active' ? 'bg-emerald-600 text-white' : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              Active ({counts.active})
            </button>
            {counts.needsRepair > 0 && (
              <button
                type="button"
                onClick={() => setStatusFilter('needs-repair')}
                className={`px-2 py-1 rounded-md cursor-pointer transition-colors ${
                  statusFilter === 'needs-repair' ? 'bg-amber-600 text-white' : 'text-slate-600 hover:bg-slate-100'
                }`}
              >
                Needs Repair ({counts.needsRepair})
              </button>
            )}
            <button
              type="button"
              onClick={() => setStatusFilter('in-repair')}
              className={`px-2 py-1 rounded-md cursor-pointer transition-colors ${
                statusFilter === 'in-repair' ? 'bg-violet-600 text-white' : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              In Repair ({counts.inRepair})
            </button>
          </div>

          <div className="relative">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Filter Serial #, GRN, Location..."
              className="pl-7 pr-6 py-1 border border-slate-200 rounded-lg text-xs font-mono bg-white text-slate-800 focus:ring-2 focus:ring-slate-900 focus:outline-none w-48"
            />
            {search && (
              <button
                type="button"
                onClick={() => setSearch('')}
                className="absolute right-1.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="w-3 h-3" />
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Sub-Table Body */}
      {filteredUnits.length === 0 ? (
        <div className="px-4 py-6 text-center text-xs text-slate-500">
          {units.length === 0
            ? `No individual serialized units recorded at ${locationName} yet. Receive units via GRN / Inbound Receiving or transfer them to this location.`
            : 'No serialized units match your current filter.'}
        </div>
      ) : (
        <div className="overflow-x-auto max-h-72 overflow-y-auto">
          <table className="w-full text-xs text-left">
            <thead className="bg-slate-50/90 text-slate-600 font-bold uppercase text-[10.5px] tracking-wider border-b border-slate-200 sticky top-0">
              <tr>
                <th className="py-2 px-3 w-10 text-center">#</th>
                <th className="py-2 px-3">Serial Number / Asset ID</th>
                <th className="py-2 px-3">Status</th>
                <th className="py-2 px-3">Currently In (Location)</th>
                <th className="py-2 px-3">GRN / Inbound Ref</th>
                <th className="py-2 px-3">Received Date</th>
                <th className="py-2 px-3 text-right whitespace-nowrap">Unit Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredUnits.map((unit, idx) => {
                const snKey = unit.serialNumber.trim().toUpperCase();
                const unitRepairsCount = activeServiceRepairs.filter(
                  (r) => r.assetId.trim().toUpperCase() === snKey
                ).length;
                const activeRepair = activeRepairBySerial.get(snKey);
                const lastCompletedRepair = latestCompletedRepairBySerial.get(snKey);
                const isNeedsRepair = unit.status === 'Needs Repair';
                const isSentToRepair = unit.status === 'Sent to Service / Repair';
                const isRepairDone = unit.status === 'Repair Done & Ready to Release Back';
                const canSendToService =
                  canSendFromThisLocation &&
                  (unit.status === 'Active' || unit.status === 'Needs Repair') &&
                  !unit.inTransitRequestId;
                const canMarkDone = Boolean(
                  activeRepair && canUserMarkRepairDone(activeRepair)
                );
                const canReceiveBack = Boolean(
                  activeRepair && canUserReceiveServiceRepair(activeRepair)
                );

                return (
                  <tr
                    key={unit.id}
                    className={`transition-colors ${
                      isNeedsRepair
                        ? 'bg-amber-50/45 hover:bg-amber-50/80'
                        : isRepairDone
                        ? 'bg-cyan-50/40 hover:bg-cyan-50/75'
                        : isSentToRepair
                        ? 'bg-violet-50/35 hover:bg-violet-50/70'
                        : 'hover:bg-slate-50/80'
                    }`}
                  >
                    <td className="py-2 px-3 text-center font-mono text-slate-400 tabular-nums">
                      {idx + 1}
                    </td>
                    <td className="py-2 px-3 font-mono font-bold text-slate-900 whitespace-nowrap">
                      {unit.serialNumber}
                    </td>
                    <td className="py-2 px-3 whitespace-nowrap">
                      <span
                        className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10.5px] font-bold ${getStatusBadgeClasses(
                          unit.status,
                          Boolean(unit.inTransitRequestId)
                        )}`}
                      >
                        {(isSentToRepair || isNeedsRepair) && <Wrench className="w-3 h-3 shrink-0" />}
                        {isRepairDone && <CheckCircle2 className="w-3 h-3 shrink-0" />}
                        {unit.inTransitRequestId
                          ? 'In-Transit (Dispatched)'
                          : isSentToRepair
                          ? 'Sent to Repair'
                          : isRepairDone
                          ? 'Repair Done & Ready'
                          : unit.status}
                      </span>
                    </td>
                    <td className="py-2 px-3">
                      {isNeedsRepair ? (
                        <div className="flex flex-col gap-0.5">
                          <span className="inline-flex items-center gap-1 text-[11px] font-bold text-amber-900">
                            <Wrench className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                            <span>Pending Repair at {locationName} (Team custody cleared)</span>
                          </span>
                          <span className="text-[10px] text-amber-800/90 pl-4.5">
                            Ready to dispatch to Head Office or Region for repair
                          </span>
                        </div>
                      ) : isRepairDone && activeRepair ? (
                        <div className="flex flex-col gap-0.5">
                          <span className="inline-flex items-center gap-1 text-[11px] font-bold text-cyan-900">
                            <CheckCircle2 className="w-3.5 h-3.5 text-cyan-600 shrink-0" />
                            <span>
                              Repair Done · Ready for{' '}
                              {activeRepair.designatedReturnLocationName || locationName} Stock
                            </span>
                          </span>
                          {activeRepair.repairDoneBy && (
                            <span className="text-[10px] text-slate-500 pl-4.5">
                              Signed off by {activeRepair.repairDoneBy}
                            </span>
                          )}
                        </div>
                      ) : isSentToRepair && activeRepair ? (
                        <div className="flex flex-col gap-0.5">
                          <span className="inline-flex items-center gap-1 text-[11px] font-bold text-violet-900">
                            <MapPin className="w-3.5 h-3.5 text-violet-600 shrink-0" />
                            <span>
                              Currently in: {formatServiceRepairCurrentLocation(activeRepair)}
                            </span>
                          </span>
                          {activeRepair.sentDate && (
                            <span className="text-[10px] text-slate-500 pl-4.5">
                              Sent {formatDate(activeRepair.sentDate)} · Owner: {locationName}
                            </span>
                          )}
                        </div>
                      ) : activeRepair &&
                        (unit.status === 'Pending Regional Approval' ||
                          unit.status === 'Approved - Ready to Release') ? (
                        <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-amber-800">
                          <MapPin className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                          <span>{formatServiceRepairCurrentLocation(activeRepair)}</span>
                        </span>
                      ) : unit.inTransitRequestId ? (
                        <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-sky-800">
                          <MapPin className="w-3.5 h-3.5 text-sky-600 shrink-0" />
                          <span>In-Transit (Dispatched from {locationName})</span>
                        </span>
                      ) : unit.status === 'Scrapped' ? (
                        <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-rose-700">
                          <MapPin className="w-3.5 h-3.5 text-rose-500 shrink-0" />
                          <span>Quarantined at {locationName}</span>
                        </span>
                      ) : (
                        <div className="flex flex-col gap-0.5">
                          <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-800">
                            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                            <span>Active in Yard · {locationName}</span>
                          </span>
                          {lastCompletedRepair && (
                            <span className="text-[10px] font-semibold text-emerald-700/90 pl-4.5">
                              Last Repaired{' '}
                              {formatDate(
                                lastCompletedRepair.repairedDate ||
                                  lastCompletedRepair.returnedDate ||
                                  lastCompletedRepair.requestedAt
                              )}{' '}
                              ·{' '}
                              {lastCompletedRepair.serviceCenterName ||
                                lastCompletedRepair.approvedDestination ||
                                'Workshop'}
                              {lastCompletedRepair.receivedLocationName
                                ? ` → Returned to ${lastCompletedRepair.receivedLocationName}`
                                : ''}
                            </span>
                          )}
                        </div>
                      )}
                    </td>
                    <td className="py-2 px-3 font-mono text-slate-600 whitespace-nowrap">
                      {unit.grnRef || '—'}
                      {unit.poRef && unit.poRef !== unit.grnRef && (
                        <span className="ml-1.5 text-[10px] text-slate-400">({unit.poRef})</span>
                      )}
                    </td>
                    <td className="py-2 px-3 font-mono text-slate-600 whitespace-nowrap">
                      {unit.receivedDate ? formatDate(unit.receivedDate) : '—'}
                    </td>
                    <td className="py-2 px-3 text-right whitespace-nowrap">
                      <div className="inline-flex items-center justify-end gap-1.5">
                        {canMarkDone && activeRepair ? (
                          <button
                            type="button"
                            onClick={() => setCompletingRepair(activeRepair)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-cyan-600 hover:bg-cyan-700 text-white border border-cyan-700 text-[11px] font-bold transition-colors whitespace-nowrap shrink-0 cursor-pointer shadow-2xs"
                            title={`Mark ${unit.serialNumber} repair done & ready to release back`}
                          >
                            <CheckCircle2 className="w-3 h-3 shrink-0" />
                            <span>Mark Repair Done</span>
                          </button>
                        ) : canReceiveBack && activeRepair ? (
                          <button
                            type="button"
                            onClick={() => setCompletingRepair(activeRepair)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white border border-emerald-700 text-[11px] font-bold transition-colors whitespace-nowrap shrink-0 cursor-pointer shadow-2xs"
                            title={`Receive ${unit.serialNumber} back into Active Site Stock`}
                          >
                            <RotateCcw className="w-3 h-3 shrink-0" />
                            <span>Receive to Stock</span>
                          </button>
                        ) : (
                          onSendUnitToService &&
                          canSendFromThisLocation && (
                            <button
                              type="button"
                              disabled={!canSendToService}
                              onClick={() => onSendUnitToService(item, unit.serialNumber)}
                              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-bold transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:cursor-not-allowed disabled:bg-slate-100 disabled:text-slate-400 disabled:border-slate-200 border ${
                                isNeedsRepair
                                  ? 'bg-amber-600 hover:bg-amber-700 text-white border-amber-700'
                                  : 'bg-amber-50 hover:bg-amber-100 text-amber-800 border-amber-300'
                              }`}
                              title={
                                canSendToService
                                  ? `Send ${unit.serialNumber} to Service / Repair`
                                  : `Cannot send while status is ${unit.inTransitRequestId ? 'In-Transit' : unit.status}`
                              }
                            >
                              <Wrench className="w-3 h-3 shrink-0" />
                              <span>{isNeedsRepair ? 'Dispatch for Repair' : 'Send to Service'}</span>
                            </button>
                          )
                        )}
                        {onViewUnitHistory && (
                          <button
                            type="button"
                            onClick={() => onViewUnitHistory(item, unit.serialNumber)}
                            className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border text-[11px] font-bold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                              unitRepairsCount > 0
                                ? 'bg-indigo-50 hover:bg-indigo-100 text-indigo-800 border-indigo-300'
                                : 'bg-white hover:bg-slate-50 text-slate-700 border-slate-200'
                            }`}
                            title={`View Repair History for ${unit.serialNumber}`}
                          >
                            <History className="w-3 h-3 shrink-0" />
                            <span>
                              Repair History{unitRepairsCount > 0 ? ` (${unitRepairsCount})` : ''}
                            </span>
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      <CompleteServiceRepairModal
        repair={completingRepair}
        onClose={() => setCompletingRepair(null)}
      />
    </div>
  );
};

