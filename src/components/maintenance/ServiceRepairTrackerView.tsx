import React, { useEffect, useMemo, useState } from 'react';
import {
  Wrench,
  Clock,
  LockOpen,
  Truck,
  CheckCircle2,
  Send,
  ShieldCheck,
  AlertTriangle,
} from 'lucide-react';
import {
  Item,
  PendingRepairQueueEntry,
  ServiceRepairLocationType,
  ServiceRepairStatus,
  isSubSite,
} from '../../types';
import { useStock } from '../../context/StockContext';
import { ServiceRepairsPanel } from './ServiceRepairsPanel';
import { SendToServiceModal } from './SendToServiceModal';
import { ItemRepairHistoryModal, calculateDowntimeDays } from './ItemRepairHistoryModal';
import { PendingRepairQueueSection } from './PendingRepairQueueSection';

export const ServiceRepairTrackerView: React.FC = () => {
  const {
    activeServiceRepairs,
    activeItems,
    activeSites,
    visiblePendingRepairQueue,
    canUserViewServiceRepair,
    canUserSendLocationToService,
    config,
  } = useStock();

  const visibleServiceRepairs = useMemo(
    () => activeServiceRepairs.filter((r) => canUserViewServiceRepair(r)),
    [activeServiceRepairs, canUserViewServiceRepair]
  );

  const canSendAnyAssetToService = useMemo(() => {
    if (canUserSendLocationToService('HQ', 'MAIN')) return true;
    return activeSites.some(
      (s) =>
        !s.isMainWarehouse &&
        canUserSendLocationToService(isSubSite(s) ? 'Sub-Site' : 'Region', s.id)
    );
  }, [activeSites, canUserSendLocationToService]);

  const [activeViewTab, setActiveViewTab] = useState<'overview' | 'pending-repair' | 'tickets'>(() => {
    try {
      const requested = sessionStorage.getItem('apexstox_service_repairs_initial_view');
      if (requested === 'pending-repair') {
        sessionStorage.removeItem('apexstox_service_repairs_initial_view');
        return 'pending-repair';
      }
    } catch {
      // ignore storage errors
    }
    return 'overview';
  });

  useEffect(() => {
    try {
      const requested = sessionStorage.getItem('apexstox_service_repairs_initial_view');
      if (requested === 'pending-repair') {
        sessionStorage.removeItem('apexstox_service_repairs_initial_view');
        setActiveViewTab('pending-repair');
      }
    } catch {
      // ignore storage errors
    }
  }, []);

  const [statusFilter, setStatusFilter] = useState<'ALL' | ServiceRepairStatus>('ALL');
  const [sendModalOpen, setSendModalOpen] = useState(false);
  const [sendModalItem, setSendModalItem] = useState<Item | null>(null);
  const [sendModalAssetId, setSendModalAssetId] = useState<string | undefined>(undefined);
  const [sendModalOriginType, setSendModalOriginType] = useState<ServiceRepairLocationType | undefined>(undefined);
  const [sendModalOriginId, setSendModalOriginId] = useState<string | undefined>(undefined);
  const [sendModalFaultDescription, setSendModalFaultDescription] = useState<string | undefined>(undefined);
  const [sendModalQuantity, setSendModalQuantity] = useState<number | undefined>(undefined);
  const [sendModalNotes, setSendModalNotes] = useState<string | undefined>(undefined);
  const [historyItem, setHistoryItem] = useState<Item | null>(null);
  const [historyAssetId, setHistoryAssetId] = useState<string | undefined>(undefined);

  const handleDispatchPendingEntry = (entry: PendingRepairQueueEntry) => {
    const matchedItem = activeItems.find((i) => i.id === entry.itemId) || null;
    setSendModalItem(matchedItem);
    setSendModalAssetId(
      entry.serialNumber ||
        `${entry.itemCode}-REP-${String(Date.now()).slice(-4)}`
    );
    setSendModalOriginType(entry.originLocationType);
    setSendModalOriginId(entry.originLocationId);
    setSendModalFaultDescription(entry.repairNotes);
    setSendModalQuantity(entry.isSerialized ? 1 : entry.quantity);
    setSendModalNotes(
      entry.returnVoucherNumber
        ? `Team Return ${entry.returnVoucherNumber} (${entry.returningTeamName})`
        : `Returned by ${entry.returningTeamName}`
    );
    setSendModalOpen(true);
  };

  const resetSendModalState = () => {
    setSendModalOpen(false);
    setSendModalItem(null);
    setSendModalAssetId(undefined);
    setSendModalOriginType(undefined);
    setSendModalOriginId(undefined);
    setSendModalFaultDescription(undefined);
    setSendModalQuantity(undefined);
    setSendModalNotes(undefined);
  };

  const summary = useMemo(() => {
    let pendingApproval = 0;
    let readyToRelease = 0;
    let outForRepair = 0;
    let repairDoneReady = 0;
    let completed = 0;
    let totalCost = 0;
    let totalDowntimeDays = 0;
    let downtimeCount = 0;

    visibleServiceRepairs.forEach((r) => {
      if (r.status === 'Pending Regional Approval') pendingApproval += 1;
      else if (r.status === 'Approved - Ready to Release') readyToRelease += 1;
      else if (r.status === 'Sent to Service / Repair') outForRepair += 1;
      else if (r.status === 'Repair Done & Ready to Release Back') repairDoneReady += 1;
      else if (r.status === 'Completed / Returned') completed += 1;

      if (typeof r.repairCost === 'number' && !Number.isNaN(r.repairCost)) {
        totalCost += r.repairCost;
      }
      const dt = calculateDowntimeDays(r);
      if (dt.days !== null) {
        totalDowntimeDays += dt.days;
        downtimeCount += 1;
      }
    });

    return {
      total: visibleServiceRepairs.length,
      pendingApproval,
      readyToRelease,
      outForRepair,
      repairDoneReady,
      completed,
      totalCost,
      avgDowntime: downtimeCount > 0 ? Math.round((totalDowntimeDays / downtimeCount) * 10) / 10 : 0,
    };
  }, [visibleServiceRepairs]);

  const handleToggleKpiFilter = (target: ServiceRepairStatus) => {
    if (activeViewTab === 'pending-repair') {
      setActiveViewTab('tickets');
    }
    setStatusFilter((prev) => (prev === target ? 'ALL' : target));
  };

  return (
    <div className="space-y-5">
      {/* Hero Header */}
      <div className="rounded-3xl bg-gradient-to-br from-slate-900 via-indigo-950 to-slate-900 text-white p-5 sm:p-6 shadow-lg border border-white/10">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3.5">
            <div className="w-12 h-12 rounded-2xl bg-white/10 border border-white/20 flex items-center justify-center text-amber-300 shrink-0 shadow-inner">
              <Wrench className="w-6 h-6" />
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h1 className="text-xl sm:text-2xl font-extrabold tracking-tight text-white">
                  Service &amp; Repair Lifecycle Tracker
                </h1>
                <span className="px-2.5 py-0.5 rounded-full bg-white/15 border border-white/20 text-[11px] font-bold text-indigo-100 tabular-nums">
                  {summary.total} Ticket{summary.total === 1 ? '' : 's'}
                </span>
                {visiblePendingRepairQueue.length > 0 && (
                  <span className="px-2.5 py-0.5 rounded-full bg-amber-400 text-slate-950 text-[11px] font-extrabold tabular-nums">
                    {visiblePendingRepairQueue.length} Pending to Repair
                  </span>
                )}
              </div>
              <p className="text-xs sm:text-[13px] text-slate-300 mt-1 max-w-2xl leading-relaxed">
                End-to-end audit trail for every machine, tool, and vehicle sent for maintenance — tracking{' '}
                <span className="text-amber-300 font-semibold">Pending to Repair</span> →{' '}
                <span className="text-white font-semibold">Regional Approval</span> →{' '}
                <span className="text-white font-semibold">In Repair</span> →{' '}
                <span className="text-cyan-300 font-semibold">Repair Done &amp; Ready</span> →{' '}
                <span className="text-emerald-300 font-semibold">Received to Site Stock</span>.
              </p>
            </div>
          </div>

          {canSendAnyAssetToService && (
            <button
              type="button"
              onClick={() => {
                resetSendModalState();
                setSendModalOpen(true);
              }}
              className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-extrabold text-xs shadow-md transition-colors shrink-0 cursor-pointer"
            >
              <Send className="w-4 h-4" />
              Send Asset to Service / Repair
            </button>
          )}
        </div>

        {/* 5 Clickable Lifecycle KPI Cards */}
        <div className="grid grid-cols-2 lg:grid-cols-5 gap-3 mt-5">
          <button
            type="button"
            onClick={() => handleToggleKpiFilter('Pending Regional Approval')}
            className={`text-left p-3.5 rounded-2xl border transition-all cursor-pointer ${
              statusFilter === 'Pending Regional Approval' && activeViewTab !== 'pending-repair'
                ? 'bg-amber-500/25 border-amber-300 ring-2 ring-amber-300/60'
                : 'bg-white/8 hover:bg-white/12 border-white/15'
            }`}
          >
            <div className="flex items-center justify-between text-amber-300">
              <span className="text-[11px] font-bold uppercase tracking-wider">1. Pending Approval</span>
              <ShieldCheck className="w-4 h-4" />
            </div>
            <div className="text-2xl font-extrabold text-white mt-1.5 tabular-nums">
              {summary.pendingApproval}
            </div>
            <div className="text-[11px] text-slate-300 mt-0.5">
              Sub-Site requests awaiting Region
            </div>
          </button>

          <button
            type="button"
            onClick={() => handleToggleKpiFilter('Approved - Ready to Release')}
            className={`text-left p-3.5 rounded-2xl border transition-all cursor-pointer ${
              statusFilter === 'Approved - Ready to Release' && activeViewTab !== 'pending-repair'
                ? 'bg-sky-500/25 border-sky-300 ring-2 ring-sky-300/60'
                : 'bg-white/8 hover:bg-white/12 border-white/15'
            }`}
          >
            <div className="flex items-center justify-between text-sky-300">
              <span className="text-[11px] font-bold uppercase tracking-wider">2. Ready to Release</span>
              <LockOpen className="w-4 h-4" />
            </div>
            <div className="text-2xl font-extrabold text-white mt-1.5 tabular-nums">
              {summary.readyToRelease}
            </div>
            <div className="text-[11px] text-slate-300 mt-0.5">
              Approved — awaiting dispatch
            </div>
          </button>

          <button
            type="button"
            onClick={() => handleToggleKpiFilter('Sent to Service / Repair')}
            className={`text-left p-3.5 rounded-2xl border transition-all cursor-pointer ${
              statusFilter === 'Sent to Service / Repair' && activeViewTab !== 'pending-repair'
                ? 'bg-indigo-500/30 border-indigo-300 ring-2 ring-indigo-300/60'
                : 'bg-white/8 hover:bg-white/12 border-white/15'
            }`}
          >
            <div className="flex items-center justify-between text-indigo-300">
              <span className="text-[11px] font-bold uppercase tracking-wider">3. Out for Repair</span>
              <Truck className="w-4 h-4" />
            </div>
            <div className="text-2xl font-extrabold text-white mt-1.5 tabular-nums">
              {summary.outForRepair}
            </div>
            <div className="text-[11px] text-slate-300 mt-0.5">
              In H/O, Region, or Workshop
            </div>
          </button>

          <button
            type="button"
            onClick={() => handleToggleKpiFilter('Repair Done & Ready to Release Back')}
            className={`text-left p-3.5 rounded-2xl border transition-all cursor-pointer ${
              statusFilter === 'Repair Done & Ready to Release Back' && activeViewTab !== 'pending-repair'
                ? 'bg-cyan-500/30 border-cyan-300 ring-2 ring-cyan-300/60'
                : 'bg-white/8 hover:bg-white/12 border-white/15'
            }`}
          >
            <div className="flex items-center justify-between text-cyan-300">
              <span className="text-[11px] font-bold uppercase tracking-wider">4. Repair Done</span>
              <Wrench className="w-4 h-4" />
            </div>
            <div className="text-2xl font-extrabold text-white mt-1.5 tabular-nums">
              {summary.repairDoneReady}
            </div>
            <div className="text-[11px] text-slate-300 mt-0.5">
              Ready for &ldquo;Receive to Stock&rdquo;
            </div>
          </button>

          <button
            type="button"
            onClick={() => handleToggleKpiFilter('Completed / Returned')}
            className={`text-left p-3.5 rounded-2xl border transition-all cursor-pointer ${
              statusFilter === 'Completed / Returned' && activeViewTab !== 'pending-repair'
                ? 'bg-emerald-500/25 border-emerald-300 ring-2 ring-emerald-300/60'
                : 'bg-white/8 hover:bg-white/12 border-white/15'
            }`}
          >
            <div className="flex items-center justify-between text-emerald-300">
              <span className="text-[11px] font-bold uppercase tracking-wider">5. Received to Stock</span>
              <CheckCircle2 className="w-4 h-4" />
            </div>
            <div className="flex items-baseline gap-2 mt-1.5">
              <span className="text-2xl font-extrabold text-white tabular-nums">{summary.completed}</span>
              {summary.totalCost > 0 && (
                <span className="text-[11px] font-bold text-emerald-300 tabular-nums">
                  ({config.currencySymbol || 'Rs.'} {summary.totalCost.toLocaleString()})
                </span>
              )}
            </div>
            <div className="text-[11px] text-slate-300 mt-0.5 flex items-center gap-1">
              <Clock className="w-3 h-3 text-emerald-300 shrink-0" />
              <span>Avg downtime: {summary.avgDowntime}d</span>
            </div>
          </button>
        </div>
      </div>

      {/* Top Section Tab Bar: Overview | Pending to Repair | Service & Repair Tickets */}
      <div className="bg-white rounded-2xl border border-slate-200 p-2 shadow-xs flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => setActiveViewTab('overview')}
            className={`px-3.5 py-2 rounded-xl text-xs font-bold transition-colors cursor-pointer whitespace-nowrap inline-flex items-center gap-2 ${
              activeViewTab === 'overview'
                ? 'bg-slate-900 text-white shadow-xs'
                : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
            }`}
          >
            <Wrench className="w-3.5 h-3.5" />
            <span>All Maintenance View</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveViewTab('pending-repair')}
            className={`px-3.5 py-2 rounded-xl text-xs font-extrabold transition-colors cursor-pointer whitespace-nowrap inline-flex items-center gap-2 ${
              activeViewTab === 'pending-repair'
                ? 'bg-amber-600 text-white shadow-xs'
                : visiblePendingRepairQueue.length > 0
                ? 'bg-amber-50 text-amber-900 border border-amber-300 hover:bg-amber-100'
                : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
            }`}
          >
            <AlertTriangle className="w-3.5 h-3.5" />
            <span>Pending to Repair</span>
            <span
              className={`px-1.5 py-0.5 rounded-md text-[10.5px] font-extrabold tabular-nums ${
                activeViewTab === 'pending-repair'
                  ? 'bg-white/20 text-white'
                  : visiblePendingRepairQueue.length > 0
                  ? 'bg-amber-600 text-white'
                  : 'bg-slate-200 text-slate-700'
              }`}
            >
              {visiblePendingRepairQueue.length}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setActiveViewTab('tickets')}
            className={`px-3.5 py-2 rounded-xl text-xs font-bold transition-colors cursor-pointer whitespace-nowrap inline-flex items-center gap-2 ${
              activeViewTab === 'tickets'
                ? 'bg-indigo-600 text-white shadow-xs'
                : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
            }`}
          >
            <Truck className="w-3.5 h-3.5" />
            <span>Service &amp; Repair Tickets ({summary.total})</span>
          </button>
        </div>

        {visiblePendingRepairQueue.length > 0 && activeViewTab === 'tickets' && (
          <button
            type="button"
            onClick={() => setActiveViewTab('pending-repair')}
            className="text-xs font-extrabold text-amber-800 bg-amber-50 hover:bg-amber-100 border border-amber-300 px-3 py-1.5 rounded-lg inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
          >
            <AlertTriangle className="w-3.5 h-3.5 text-amber-600" />
            <span>{visiblePendingRepairQueue.length} item(s) awaiting repair dispatch</span>
          </button>
        )}
      </div>

      {/* Dedicated "Pending to Repair" Queue Section (Shown at top on Overview when > 0, or always on Pending to Repair tab) */}
      {(activeViewTab === 'pending-repair' ||
        (activeViewTab === 'overview' && visiblePendingRepairQueue.length > 0)) && (
        <PendingRepairQueueSection
          entries={visiblePendingRepairQueue}
          showOriginColumn
          showEmptyState={activeViewTab === 'pending-repair'}
          onDispatchEntry={handleDispatchPendingEntry}
        />
      )}

      {/* Main Company-Wide Tracking Panel */}
      {activeViewTab !== 'pending-repair' && (
        <ServiceRepairsPanel
          scopeMode="all"
          statusFilter={statusFilter}
          onStatusFilterChange={setStatusFilter}
          onOpenSendToService={(defaultItem) => {
            resetSendModalState();
            setSendModalItem(defaultItem || null);
            setSendModalOpen(true);
          }}
          onOpenItemHistory={(item, assetId) => {
            setHistoryItem(item);
            setHistoryAssetId(assetId);
          }}
        />
      )}

      <SendToServiceModal
        isOpen={sendModalOpen}
        onClose={resetSendModalState}
        initialItem={sendModalItem}
        initialAssetId={sendModalAssetId}
        initialFaultDescription={sendModalFaultDescription}
        initialQuantity={sendModalQuantity}
        initialNotes={sendModalNotes}
        defaultOriginType={sendModalOriginType}
        defaultOriginId={sendModalOriginId}
      />

      <ItemRepairHistoryModal
        item={historyItem}
        initialAssetId={historyAssetId}
        onClose={() => {
          setHistoryItem(null);
          setHistoryAssetId(undefined);
        }}
        onSendToService={
          canSendAnyAssetToService
            ? (item, assetId) => {
                setHistoryItem(null);
                resetSendModalState();
                setSendModalItem(item);
                setSendModalAssetId(assetId);
                setSendModalOpen(true);
              }
            : undefined
        }
      />
    </div>
  );
};

