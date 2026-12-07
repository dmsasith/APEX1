import React, { useMemo, useState } from 'react';
import {
  Wrench,
  Lock,
  LockOpen,
  ShieldCheck,
  CheckCircle2,
  History,
  Search,
  Send,
  Truck,
  Clock,
  Calendar,
  X,
  AlertTriangle,
  Building2,
  MapPin,
  ArrowRight,
  Download,
  RotateCcw,
  PackageCheck,
} from 'lucide-react';
import {
  Item,
  ServiceRepairRecord,
  ServiceRepairStatus,
  Site,
  getChildSubSites,
  isRegionalSiteBranch,
  isSubSite,
} from '../../types';
import { useStock } from '../../context/StockContext';
import { formatIsoToCountryYyyyMmDd, getCountryTodayIsoDate } from '../../utils/countryTimezoneUtils';
import { exportToCsv, formatCurrency } from '../../utils/exportUtils';
import { formatServiceRepairCurrentLocation } from '../../utils/serviceRepairUtils';
import { RegionalApproveServiceModal } from './RegionalApproveServiceModal';
import { CompleteServiceRepairModal } from './CompleteServiceRepairModal';
import { calculateDowntimeDays } from './ItemRepairHistoryModal';

interface ServiceRepairsPanelProps {
  scopeMode: 'all' | 'site';
  scopedSite?: Site | null;
  onOpenSendToService: (defaultItem?: Item) => void;
  onOpenItemHistory: (item: Item, assetId?: string) => void;
  statusFilter?: 'ALL' | ServiceRepairStatus;
  onStatusFilterChange?: (status: 'ALL' | ServiceRepairStatus) => void;
  showExport?: boolean;
}

export const ServiceRepairsPanel: React.FC<ServiceRepairsPanelProps> = ({
  scopeMode,
  scopedSite,
  onOpenSendToService,
  onOpenItemHistory,
  statusFilter: controlledStatusFilter,
  onStatusFilterChange,
  showExport = true,
}) => {
  const {
    activeServiceRepairs,
    activeItems,
    activeSites,
    currentUser,
    canUserViewServiceRepair,
    canUserSendLocationToService,
    canUserApproveServiceRepair,
    canUserReleaseServiceRepair,
    canUserMarkRepairDone,
    canUserReceiveServiceRepair,
    releaseServiceRepairItem,
    config,
  } = useStock();

  const [internalStatusFilter, setInternalStatusFilter] = useState<'ALL' | ServiceRepairStatus>('ALL');
  const statusFilter = controlledStatusFilter ?? internalStatusFilter;
  const setStatusFilter = (next: 'ALL' | ServiceRepairStatus) => {
    if (onStatusFilterChange) {
      onStatusFilterChange(next);
    } else {
      setInternalStatusFilter(next);
    }
  };

  const [locationFilter, setLocationFilter] = useState<string>('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [approveModalRecord, setApproveModalRecord] = useState<ServiceRepairRecord | null>(null);
  const [completeModalRecord, setCompleteModalRecord] = useState<ServiceRepairRecord | null>(null);

  // Release / Dispatch modal state (for Sub-Sites unlocked by Regional approval)
  const [releaseModalRecord, setReleaseModalRecord] = useState<ServiceRepairRecord | null>(null);
  const [releaseSentDate, setReleaseSentDate] = useState<string>(() => getCountryTodayIsoDate());
  const [releaseServiceCenter, setReleaseServiceCenter] = useState<string>('');
  const [releaseDispatchNotes, setReleaseDispatchNotes] = useState<string>('');
  const [releaseError, setReleaseError] = useState<string>('');

  // Scope records strictly to authorized branches (Admin sees all; branch users see only their own branch/sub-site chain)
  const scopedRepairs = useMemo(() => {
    if (scopeMode === 'all' || !scopedSite) {
      return activeServiceRepairs.filter((r) => canUserViewServiceRepair(r));
    }
    if (scopedSite.isMainWarehouse) {
      return activeServiceRepairs.filter(
        (r) =>
          canUserViewServiceRepair(r) &&
          (r.originLocationType === 'HQ' ||
            r.originLocationId === 'MAIN' ||
            r.approvedDestination === 'Head Office' ||
            r.receivedLocationType === 'HQ')
      );
    }

    const childSubSiteIds = new Set(getChildSubSites(scopedSite.id, activeSites).map((s) => s.id));
    return activeServiceRepairs.filter(
      (r) =>
        r.originLocationId === scopedSite.id ||
        r.parentRegionId === scopedSite.id ||
        r.receivedLocationId === scopedSite.id ||
        childSubSiteIds.has(r.originLocationId)
    );
  }, [activeServiceRepairs, scopeMode, scopedSite, activeSites, canUserViewServiceRepair]);

  const canSendInCurrentScope = useMemo(() => {
    if (!currentUser) return false;
    if (scopeMode === 'site' && scopedSite) {
      const locType = scopedSite.isMainWarehouse
        ? 'HQ'
        : isSubSite(scopedSite)
        ? 'Sub-Site'
        : 'Region';
      const locId = scopedSite.isMainWarehouse ? 'MAIN' : scopedSite.id;
      return canUserSendLocationToService(locType, locId);
    }
    if (canUserSendLocationToService('HQ', 'MAIN')) return true;
    return activeSites.some(
      (s) =>
        !s.isMainWarehouse &&
        canUserSendLocationToService(isSubSite(s) ? 'Sub-Site' : 'Region', s.id)
    );
  }, [currentUser, scopeMode, scopedSite, activeSites, canUserSendLocationToService]);

  const filterableSites = useMemo(() => {
    return activeSites.filter((s) => {
      if (s.isMainWarehouse) return false;
      if (canUserSendLocationToService('HQ', 'MAIN')) return true;
      return canUserSendLocationToService(isSubSite(s) ? 'Sub-Site' : 'Region', s.id);
    });
  }, [activeSites, canUserSendLocationToService]);

  // Regional Approval Queue actionable by the current user
  const pendingApprovalQueue = useMemo(() => {
    return scopedRepairs.filter(
      (r) => r.status === 'Pending Regional Approval' && canUserApproveServiceRepair(r)
    );
  }, [scopedRepairs, canUserApproveServiceRepair]);

  // Sub-Site Unlocked & Ready-to-Release banner records actionable by current user
  const subSiteReadyToRelease = useMemo(() => {
    if (!scopedSite || !isSubSite(scopedSite)) return [];
    return scopedRepairs.filter(
      (r) =>
        r.originLocationId === scopedSite.id &&
        r.status === 'Approved - Ready to Release' &&
        canUserReleaseServiceRepair(r)
    );
  }, [scopedRepairs, scopedSite, canUserReleaseServiceRepair]);

  const subSiteLockedPending = useMemo(() => {
    if (!scopedSite || !isSubSite(scopedSite)) return [];
    return scopedRepairs.filter(
      (r) => r.originLocationId === scopedSite.id && r.status === 'Pending Regional Approval'
    );
  }, [scopedRepairs, scopedSite]);

  // Location-filtered base list (used when scopeMode === 'all')
  const locationScopedRepairs = useMemo(() => {
    if (scopeMode !== 'all' || locationFilter === 'ALL') return scopedRepairs;
    if (locationFilter === 'MAIN') {
      return scopedRepairs.filter(
        (r) =>
          r.originLocationType === 'HQ' ||
          r.originLocationId === 'MAIN' ||
          r.approvedDestination === 'Head Office' ||
          r.receivedLocationType === 'HQ'
      );
    }
    const childSubIds = new Set(getChildSubSites(locationFilter, activeSites).map((s) => s.id));
    return scopedRepairs.filter(
      (r) =>
        r.originLocationId === locationFilter ||
        r.receivedLocationId === locationFilter ||
        r.parentRegionId === locationFilter ||
        childSubIds.has(r.originLocationId)
    );
  }, [scopedRepairs, scopeMode, locationFilter, activeSites]);

  const statusCounts = useMemo(() => {
    const counts: Record<'ALL' | ServiceRepairStatus, number> = {
      ALL: locationScopedRepairs.length,
      'Pending Regional Approval': 0,
      'Approved - Ready to Release': 0,
      'Sent to Service / Repair': 0,
      'Repair Done & Ready to Release Back': 0,
      'Completed / Returned': 0,
    };
    locationScopedRepairs.forEach((r) => {
      counts[r.status] = (counts[r.status] || 0) + 1;
    });
    return counts;
  }, [locationScopedRepairs]);

  const filteredRepairs = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return locationScopedRepairs
      .filter((r) => {
        if (statusFilter !== 'ALL' && r.status !== statusFilter) return false;
        if (!q) return true;
        return (
          r.repairNumber.toLowerCase().includes(q) ||
          r.assetId.toLowerCase().includes(q) ||
          r.itemName.toLowerCase().includes(q) ||
          (r.itemCode || '').toLowerCase().includes(q) ||
          r.originLocationName.toLowerCase().includes(q) ||
          (r.receivedLocationName || '').toLowerCase().includes(q) ||
          (r.serviceCenterName || '').toLowerCase().includes(q) ||
          (r.approvedDestination || '').toLowerCase().includes(q) ||
          r.faultDescription.toLowerCase().includes(q) ||
          (r.repairNotes || '').toLowerCase().includes(q)
        );
      })
      .sort((a, b) => new Date(b.requestedAt).getTime() - new Date(a.requestedAt).getTime());
  }, [locationScopedRepairs, statusFilter, searchQuery]);

  const handleExportCsv = () => {
    if (filteredRepairs.length === 0) return;
    const rows = filteredRepairs.map((r) => {
      const dt = calculateDowntimeDays(r);
      return {
        'Repair #': r.repairNumber,
        'Asset ID / Serial': r.assetId,
        'Item Name': r.itemName,
        'Item Code': r.itemCode || '',
        Category: r.category,
        Qty: r.quantity,
        'Origin Site / Branch': `${r.originLocationName} (${r.originLocationType})`,
        'Parent Region': r.parentRegionName || '',
        'Approved Destination': r.approvedDestination || 'Pending',
        'Workshop / Service Center': r.serviceCenterName || '',
        'Current Location':
          r.status === 'Completed / Returned'
            ? `Active at ${r.receivedLocationName || r.originLocationName}`
            : formatServiceRepairCurrentLocation(r),
        Status: r.status,
        'Requested Date': r.requestedAt ? formatIsoToCountryYyyyMmDd(r.requestedAt) : '',
        'Requested By': r.requestedBy || '',
        'Approved By': r.approvedBy || '',
        'Sent / Dispatched Date': r.sentDate ? formatIsoToCountryYyyyMmDd(r.sentDate) : '',
        'Repaired Date': r.repairedDate ? formatIsoToCountryYyyyMmDd(r.repairedDate) : '',
        'Returned Date': r.returnedDate ? formatIsoToCountryYyyyMmDd(r.returnedDate) : '',
        'Returned To Location': r.receivedLocationName || '',
        'Downtime (Days)': dt.days !== null ? dt.days : '',
        'Repair Cost':
          r.repairCost !== undefined
            ? formatCurrency(Number(r.repairCost || 0), config.currencySymbol || '$')
            : '',
        'Job Card / Invoice Ref': r.jobCardRef || '',
        'Fault Description': r.faultDescription || '',
        'Work Performed / Repair Notes': r.repairNotes || '',
      };
    });
    exportToCsv('Service_Repair_Lifecycle_Tracker', rows);
  };

  const openReleaseModal = (rec: ServiceRepairRecord) => {
    setReleaseModalRecord(rec);
    setReleaseSentDate(getCountryTodayIsoDate());
    setReleaseServiceCenter(
      rec.serviceCenterName ||
        (rec.approvedDestination === 'Head Office'
          ? 'Head Office Maintenance Bay'
          : rec.parentRegionName
          ? `${rec.parentRegionName} Regional Workshop`
          : '')
    );
    setReleaseDispatchNotes('');
    setReleaseError('');
  };

  const handleConfirmRelease = (e: React.FormEvent) => {
    e.preventDefault();
    if (!releaseModalRecord) return;
    setReleaseError('');
    const res = releaseServiceRepairItem(releaseModalRecord.id, {
      sentDate: releaseSentDate,
      serviceCenterName: releaseServiceCenter.trim() || undefined,
      dispatchNotes: releaseDispatchNotes.trim() || undefined,
    });
    if (!res.success) {
      setReleaseError(res.message);
      return;
    }
    setReleaseModalRecord(null);
  };

  const getStatusBadge = (status: ServiceRepairStatus) => {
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
    }
  };

  return (
    <div className="space-y-4">
      {/* Sub-Site Approval Lock Notice */}
      {subSiteLockedPending.length > 0 && (
        <div className="p-4 rounded-2xl bg-amber-50 border border-amber-200 flex items-start gap-3">
          <div className="w-9 h-9 rounded-xl bg-amber-100 border border-amber-200 flex items-center justify-center text-amber-700 shrink-0">
            <Lock className="w-4 h-4" />
          </div>
          <div className="text-xs text-amber-900 space-y-1">
            <p className="font-extrabold">
              {subSiteLockedPending.length} Service Request(s) Hard-Locked — Awaiting Regional Approval
            </p>
            <p className="text-amber-800">
              Sub-Site assets cannot be dispatched until your Parent Region reviews and instructs either{' '}
              <span className="font-bold">Head Office (H/O)</span> or <span className="font-bold">Region</span>.
            </p>
          </div>
        </div>
      )}

      {/* Sub-Site Unlocked Instruction Banners */}
      {subSiteReadyToRelease.length > 0 && (
        <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200 space-y-2.5">
          <div className="flex items-center gap-2 text-xs font-extrabold text-emerald-900">
            <LockOpen className="w-4 h-4 text-emerald-700" />
            <span>Regional Approval Received — Unlocked &amp; Ready for Physical Dispatch</span>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
            {subSiteReadyToRelease.map((rec) => (
              <div
                key={rec.id}
                className="flex items-center justify-between gap-3 p-3 rounded-xl bg-white border border-emerald-200 shadow-xs"
              >
                <div className="min-w-0 text-xs">
                  <div className="font-bold text-slate-900 truncate">
                    {rec.itemName}{' '}
                    <span className="font-mono text-indigo-700">({rec.assetId})</span>
                  </div>
                  <div className="text-[11px] font-bold text-emerald-700 mt-0.5">
                    Approved by Region — Release to {rec.approvedDestination || 'Head Office'}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => openReleaseModal(rec)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-700 shrink-0 cursor-pointer"
                >
                  <Truck className="w-3.5 h-3.5" />
                  Release / Dispatch Item
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Parent Regional / Super Admin Approval Queue */}
      {pendingApprovalQueue.length > 0 && (
        <div className="p-4 rounded-2xl bg-indigo-50/90 border border-indigo-200 space-y-3">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <div className="flex items-center gap-2 text-xs font-extrabold text-indigo-950">
              <ShieldCheck className="w-4 h-4 text-indigo-600" />
              <span>
                Pending Regional Service Approvals ({pendingApprovalQueue.length}) — Instruction Required
              </span>
            </div>
            {scopedSite && isRegionalSiteBranch(scopedSite) && (
              <span className="text-[11px] font-semibold text-indigo-700">
                Parent Region Approval Queue
              </span>
            )}
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-2.5">
            {pendingApprovalQueue.map((req) => (
              <div
                key={req.id}
                className="p-3 rounded-xl bg-white border border-indigo-200/80 shadow-xs flex items-center justify-between gap-3"
              >
                <div className="min-w-0 space-y-1 text-xs">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-bold text-slate-900">{req.itemName}</span>
                    <span className="px-2 py-0.5 rounded bg-indigo-100 text-indigo-800 font-mono text-[11px] font-bold">
                      {req.assetId}
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-600">
                    From <span className="font-bold text-slate-800">{req.originLocationName}</span> •{' '}
                    {req.faultDescription}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setApproveModalRecord(req)}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold text-white bg-indigo-600 hover:bg-indigo-700 shrink-0 shadow-xs cursor-pointer"
                >
                  <ShieldCheck className="w-3.5 h-3.5" />
                  Approve &amp; Instruct
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Filter & Action Toolbar */}
      <div className="flex items-center justify-between gap-3 flex-wrap bg-white p-3.5 rounded-2xl border border-slate-200 shadow-xs">
        <div className="flex items-center gap-1.5 flex-wrap">
          {(
            [
              'ALL',
              'Pending Regional Approval',
              'Approved - Ready to Release',
              'Sent to Service / Repair',
              'Repair Done & Ready to Release Back',
              'Completed / Returned',
            ] as const
          ).map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => setStatusFilter(st)}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer tabular-nums ${
                statusFilter === st
                  ? 'bg-slate-900 text-white shadow-xs'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
            >
              {st === 'ALL' ? 'All Records' : st} ({statusCounts[st]})
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          {scopeMode === 'all' && (
            <select
              value={locationFilter}
              onChange={(e) => setLocationFilter(e.target.value)}
              aria-label="Filter by Site or Branch"
              className="px-3 py-1.5 text-xs font-semibold text-slate-700 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500 cursor-pointer"
            >
              <option value="ALL">
                {canUserSendLocationToService('HQ', 'MAIN')
                  ? 'All Locations (HQ & Sites)'
                  : 'All Authorized Sites'}
              </option>
              {canUserSendLocationToService('HQ', 'MAIN') && (
                <option value="MAIN">Head Office (Main Warehouse)</option>
              )}
              {filterableSites.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name} ({isSubSite(s) ? 'Sub-Site' : 'Regional'})
                </option>
              ))}
            </select>
          )}
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-2.5" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search Asset ID, Site, Item, Repair #..."
              className="pl-8 pr-3 py-1.5 text-xs border border-slate-200 rounded-xl w-56 focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </div>
          {showExport && (
            <button
              type="button"
              disabled={filteredRepairs.length === 0}
              onClick={handleExportCsv}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold text-slate-700 bg-slate-100 hover:bg-slate-200 disabled:opacity-45 disabled:cursor-not-allowed border border-slate-200 cursor-pointer"
              title="Export visible service & repair tracking records to CSV"
            >
              <Download className="w-3.5 h-3.5" />
              Export CSV
            </button>
          )}
          {canSendInCurrentScope ? (
            <button
              type="button"
              onClick={() => onOpenSendToService()}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold text-white bg-amber-600 hover:bg-amber-700 shadow-xs cursor-pointer"
            >
              <Send className="w-3.5 h-3.5" />
              Send to Service / Repair
            </button>
          ) : (
            <span
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold text-slate-500 bg-slate-100 border border-slate-200"
              title="Only Administrators or users assigned to this Regional Branch / Sub-Site can manage service & repair actions"
            >
              <Lock className="w-3.5 h-3.5" />
              View Only (Other Branch)
            </span>
          )}
        </div>
      </div>

      {/* Segregated Service / Repair Ledger Table with 4-Step Visual Lifecycle Tracking Path */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                <th className="px-4 py-3">Repair # / Item</th>
                <th className="px-4 py-3">Asset ID / Qty</th>
                <th className="px-4 py-3">Origin, Destination &amp; Return</th>
                <th className="px-4 py-3">Fault &amp; Service Center</th>
                <th className="px-4 py-3">Dates &amp; Downtime</th>
                <th className="px-4 py-3 text-right">Status &amp; Workflow Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 text-xs">
              {filteredRepairs.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-12 text-center text-slate-500">
                    <Wrench className="w-8 h-8 text-slate-300 mx-auto mb-2" />
                    <p className="font-bold text-slate-700">No service or repair records match this view</p>
                    <p className="text-[11px] text-slate-500 mt-1">
                      Use &ldquo;Send to Service / Repair&rdquo; to dispatch machinery, tools, or vehicles with unique Asset ID tracking.
                    </p>
                  </td>
                </tr>
              ) : (
                filteredRepairs.map((rec) => {
                  const itemObj = activeItems.find((i) => i.id === rec.itemId);
                  const dt = calculateDowntimeDays(rec);
                  const canApprove = canUserApproveServiceRepair(rec);
                  const canRelease = canUserReleaseServiceRepair(rec);
                  const canMarkDone = canUserMarkRepairDone(rec);
                  const canReceive = canUserReceiveServiceRepair(rec);

                  // Compute 5-step lifecycle stage index
                  const stepIdx =
                    rec.status === 'Pending Regional Approval'
                      ? 1
                      : rec.status === 'Approved - Ready to Release'
                      ? 2
                      : rec.status === 'Sent to Service / Repair'
                      ? 3
                      : rec.status === 'Repair Done & Ready to Release Back'
                      ? 4
                      : 5;
                  const returnedToDifferentSite =
                    rec.status === 'Completed / Returned' &&
                    Boolean(rec.receivedLocationId) &&
                    rec.receivedLocationId !== rec.originLocationId;

                  return (
                    <React.Fragment key={rec.id}>
                      <tr className="hover:bg-slate-50/70 transition-colors align-top">
                        <td className="px-4 py-3">
                          <div className="flex items-start gap-2.5">
                            {itemObj?.imageUrl ? (
                              <img
                                src={itemObj.imageUrl}
                                alt={rec.itemName}
                                className="w-9 h-9 rounded-lg object-cover border border-slate-200 shrink-0"
                              />
                            ) : (
                              <div className="w-9 h-9 rounded-lg bg-slate-100 border border-slate-200 flex items-center justify-center text-slate-400 shrink-0">
                                <Wrench className="w-4 h-4" />
                              </div>
                            )}
                            <div>
                              <div className="font-extrabold text-slate-900">{rec.repairNumber}</div>
                              <div className="font-bold text-slate-800">{rec.itemName}</div>
                              <div className="text-[11px] text-slate-500 font-mono">
                                {rec.itemCode || rec.category}
                              </div>
                            </div>
                          </div>
                        </td>

                        <td className="px-4 py-3">
                          <span className="inline-block px-2 py-0.5 rounded-md bg-indigo-50 text-indigo-800 border border-indigo-200 font-mono font-bold">
                            {rec.assetId}
                          </span>
                          <div className="text-[11px] text-slate-500 font-semibold mt-1 tabular-nums">
                            Qty: {rec.quantity} {itemObj?.unit || 'Unit'}
                          </div>
                        </td>

                        <td className="px-4 py-3 space-y-1">
                          <div className="flex items-center gap-1 font-bold text-slate-800">
                            <MapPin className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                            <span>{rec.originLocationName}</span>
                            <span className="text-[10px] font-semibold text-slate-500">
                              ({rec.originLocationType})
                            </span>
                          </div>
                          <div className="flex items-center gap-1 text-[11px] text-slate-600">
                            <Building2 className="w-3 h-3 text-slate-400 shrink-0" />
                            <span>
                              Dest:{' '}
                              <span className="font-bold text-slate-800">
                                {rec.approvedDestination || 'Pending Instruction'}
                              </span>
                            </span>
                          </div>
                          {rec.status === 'Repair Done & Ready to Release Back' && (
                            <div className="flex items-center gap-1 text-[11px] font-bold text-cyan-800">
                              <PackageCheck className="w-3 h-3 shrink-0" />
                              <span>
                                Ready for Return: {rec.designatedReturnLocationName || rec.originLocationName}
                              </span>
                            </div>
                          )}
                          {rec.status === 'Completed / Returned' && (
                            <div className="flex items-center gap-1 text-[11px] font-bold text-emerald-700">
                              <RotateCcw className="w-3 h-3 shrink-0" />
                              <span>
                                Received to Stock: {rec.receivedLocationName || rec.originLocationName}
                              </span>
                            </div>
                          )}
                        </td>

                        <td className="px-4 py-3 max-w-xs space-y-1">
                          <p className="text-slate-800 font-medium line-clamp-2">{rec.faultDescription}</p>
                          {rec.serviceCenterName && (
                            <p className="text-[11px] text-indigo-700 font-semibold">
                              Workshop: {rec.serviceCenterName}
                            </p>
                          )}
                          {rec.repairNotes && (
                            <p className="text-[11px] text-emerald-700 line-clamp-2">
                              Fix: {rec.repairNotes}
                            </p>
                          )}
                          {rec.jobCardRef && (
                            <p className="text-[10px] text-slate-500 font-mono">
                              Job Card / Inv: {rec.jobCardRef}
                            </p>
                          )}
                        </td>

                        <td className="px-4 py-3 text-[11px] space-y-1 tabular-nums">
                          <div>
                            <span className="text-slate-500">Sent:</span>{' '}
                            <span className="font-bold text-slate-800">
                              {rec.sentDate ? formatIsoToCountryYyyyMmDd(rec.sentDate) : 'Not released'}
                            </span>
                          </div>
                          {rec.repairedDate && (
                            <div>
                              <span className="text-slate-500">Repaired:</span>{' '}
                              <span className="font-semibold text-slate-800">
                                {formatIsoToCountryYyyyMmDd(rec.repairedDate)}
                              </span>
                            </div>
                          )}
                          {rec.returnedDate && (
                            <div>
                              <span className="text-slate-500">Returned:</span>{' '}
                              <span className="font-bold text-emerald-700">
                                {formatIsoToCountryYyyyMmDd(rec.returnedDate)}
                              </span>
                            </div>
                          )}
                          {dt.label !== null && (
                            <div className="inline-flex items-center gap-1 text-[10px] font-bold text-slate-600 bg-slate-100 px-1.5 py-0.5 rounded">
                              <Clock className="w-2.5 h-2.5" />
                              {dt.label} {dt.isOngoing ? '(Ongoing)' : 'downtime'}
                            </div>
                          )}
                        </td>

                        <td className="px-4 py-3 text-right">
                          <div className="flex flex-col items-end gap-2">
                            <span
                              className={`px-2.5 py-0.5 rounded-md text-[11px] font-bold border ${getStatusBadge(
                                rec.status
                              )}`}
                            >
                              {rec.status}
                            </span>

                            <div className="flex items-center justify-end gap-1.5 flex-wrap">
                              {rec.status === 'Pending Regional Approval' &&
                                (canApprove ? (
                                  <button
                                    type="button"
                                    onClick={() => setApproveModalRecord(rec)}
                                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-bold text-white bg-indigo-600 hover:bg-indigo-700 cursor-pointer"
                                  >
                                    <ShieldCheck className="w-3.5 h-3.5" />
                                    Approve &amp; Instruct
                                  </button>
                                ) : (
                                  <button
                                    type="button"
                                    disabled
                                    title="Hard-locked until Parent Region approves and sets destination"
                                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-bold text-amber-800 bg-amber-100 border border-amber-300 opacity-80 cursor-not-allowed"
                                  >
                                    <Lock className="w-3 h-3" />
                                    Awaiting Regional Approval
                                  </button>
                                ))}

                              {rec.status === 'Approved - Ready to Release' &&
                                (canRelease ? (
                                  <button
                                    type="button"
                                    onClick={() => openReleaseModal(rec)}
                                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-bold text-white bg-emerald-600 hover:bg-emerald-700 cursor-pointer"
                                  >
                                    <Truck className="w-3.5 h-3.5" />
                                    Release / Dispatch Item
                                  </button>
                                ) : (
                                  <span
                                    title={`Restricted to Admin or ${rec.originLocationName}${rec.parentRegionName ? ` / ${rec.parentRegionName}` : ''} users`}
                                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-bold text-slate-500 bg-slate-100 border border-slate-200"
                                  >
                                    <Lock className="w-3 h-3" />
                                    Branch Restricted
                                  </span>
                                ))}

                              {rec.status === 'Sent to Service / Repair' &&
                                (canMarkDone ? (
                                  <button
                                    type="button"
                                    onClick={() => setCompleteModalRecord(rec)}
                                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-bold text-white bg-cyan-600 hover:bg-cyan-700 cursor-pointer"
                                  >
                                    <CheckCircle2 className="w-3.5 h-3.5" />
                                    Mark Repair Done &amp; Ready
                                  </button>
                                ) : (
                                  <span
                                    title={
                                      rec.approvedDestination === 'Region'
                                        ? `Only users assigned to ${rec.parentRegionName || rec.originLocationName} (or Super Admin) can mark this regional repair as Done & Ready. Originating Sub-Site users cannot mark repair done.`
                                        : 'Only authenticated Head Office / Central HQ users can mark a Head Office repair as Done & Ready. Originating Sub-Site users cannot mark repair done.'
                                    }
                                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-bold text-slate-600 bg-slate-100 border border-slate-200"
                                  >
                                    <Lock className="w-3 h-3" />
                                    {rec.approvedDestination === 'Region'
                                      ? `Awaiting ${rec.parentRegionName || rec.originLocationName} Completion`
                                      : 'Awaiting Head Office Completion'}
                                  </span>
                                ))}

                              {rec.status === 'Repair Done & Ready to Release Back' &&
                                (canReceive ? (
                                  <button
                                    type="button"
                                    onClick={() => setCompleteModalRecord(rec)}
                                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-bold text-white bg-emerald-600 hover:bg-emerald-700 cursor-pointer shadow-xs"
                                  >
                                    <PackageCheck className="w-3.5 h-3.5" />
                                    Receive to Stock
                                  </button>
                                ) : (
                                  <span
                                    title={`Restricted to authorized users at ${rec.designatedReturnLocationName || rec.originLocationName} (Site Stock receipt only)`}
                                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-bold text-cyan-800 bg-cyan-50 border border-cyan-200"
                                  >
                                    <Lock className="w-3 h-3" />
                                    Awaiting {rec.designatedReturnLocationName || rec.originLocationName} Receipt
                                  </span>
                                ))}

                              {rec.status === 'Completed / Returned' && rec.repairCost !== undefined && (
                                <span className="text-[11px] font-bold text-emerald-700 tabular-nums">
                                  {config.currencySymbol || 'Rs.'} {rec.repairCost.toLocaleString()}
                                </span>
                              )}

                              {itemObj && (
                                <button
                                  type="button"
                                  onClick={() => onOpenItemHistory(itemObj, rec.assetId)}
                                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-bold text-slate-700 bg-slate-100 hover:bg-slate-200 border border-slate-200 cursor-pointer"
                                >
                                  <History className="w-3.5 h-3.5" />
                                  History
                                </button>
                              )}
                            </div>
                          </div>
                        </td>
                      </tr>

                      {/* 4-Step End-to-End Lifecycle Tracking Path */}
                      <tr className="bg-slate-50/70">
                        <td colSpan={6} className="px-4 py-2.5 border-t border-dashed border-slate-200/80">
                          <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                            <span className="text-[10px] font-extrabold uppercase tracking-wider text-slate-400 mr-1">
                              Tracking Path:
                            </span>

                            {/* Step 1: Requested */}
                            <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-900">
                              <span className="w-4 h-4 rounded-full bg-emerald-600 text-white text-[9px] font-extrabold flex items-center justify-center shrink-0">
                                1
                              </span>
                              <span className="font-bold">Requested</span>
                              <span className="text-emerald-700">
                                ({rec.originLocationName}
                                {rec.requestedAt ? ` · ${formatIsoToCountryYyyyMmDd(rec.requestedAt)}` : ''})
                              </span>
                            </div>

                            <ArrowRight className="w-3.5 h-3.5 text-slate-400 shrink-0" />

                            {/* Step 2: Regional Approval / Routing */}
                            <div
                              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border ${
                                stepIdx >= 2
                                  ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                                  : 'bg-amber-50 border-amber-300 text-amber-900'
                              }`}
                            >
                              <span
                                className={`w-4 h-4 rounded-full text-[9px] font-extrabold flex items-center justify-center shrink-0 ${
                                  stepIdx >= 2 ? 'bg-emerald-600 text-white' : 'bg-amber-500 text-white'
                                }`}
                              >
                                2
                              </span>
                              {stepIdx >= 2 ? (
                                <>
                                  <span className="font-bold">
                                    {rec.originLocationType === 'Sub-Site' ? 'Region Approved' : 'Direct Routing'}
                                  </span>
                                  <span className="text-emerald-700">
                                    → {rec.approvedDestination || 'Service Center'}
                                    {rec.approvedBy ? ` (${rec.approvedBy})` : ''}
                                  </span>
                                </>
                              ) : (
                                <>
                                  <span className="font-bold">Awaiting Region Approval</span>
                                  <span className="text-amber-700">
                                    ({rec.parentRegionName || 'Parent Region'})
                                  </span>
                                </>
                              )}
                            </div>

                            <ArrowRight className="w-3.5 h-3.5 text-slate-400 shrink-0" />

                            {/* Step 3: Sent to Repair / Currently In */}
                            <div
                              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border ${
                                stepIdx >= 4
                                  ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                                  : stepIdx === 3
                                  ? 'bg-indigo-50 border-indigo-300 text-indigo-950'
                                  : 'bg-white border-slate-200 text-slate-500'
                              }`}
                            >
                              <span
                                className={`w-4 h-4 rounded-full text-[9px] font-extrabold flex items-center justify-center shrink-0 ${
                                  stepIdx >= 4
                                    ? 'bg-emerald-600 text-white'
                                    : stepIdx === 3
                                    ? 'bg-indigo-600 text-white'
                                    : 'bg-slate-200 text-slate-600'
                                }`}
                              >
                                3
                              </span>
                              {stepIdx >= 4 ? (
                                <>
                                  <span className="font-bold">Repaired</span>
                                  <span className="text-emerald-700">
                                    ({rec.serviceCenterName || rec.approvedDestination || 'Workshop'}
                                    {rec.repairedDate ? ` · ${formatIsoToCountryYyyyMmDd(rec.repairedDate)}` : ''})
                                  </span>
                                </>
                              ) : stepIdx === 3 ? (
                                <>
                                  <span className="font-bold">In Repair</span>
                                  <span className="text-indigo-700">
                                    Currently in: {formatServiceRepairCurrentLocation(rec)}
                                    {rec.sentDate ? ` · Sent ${formatIsoToCountryYyyyMmDd(rec.sentDate)}` : ''}
                                  </span>
                                </>
                              ) : (
                                <span className="font-semibold">Awaiting Dispatch</span>
                              )}
                            </div>

                            <ArrowRight className="w-3.5 h-3.5 text-slate-400 shrink-0" />

                            {/* Step 4: Repair Done & Ready to Release Back */}
                            <div
                              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border ${
                                stepIdx === 5
                                  ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                                  : stepIdx === 4
                                  ? 'bg-cyan-50 border-cyan-300 text-cyan-950'
                                  : 'bg-white border-slate-200 text-slate-500'
                              }`}
                            >
                              <span
                                className={`w-4 h-4 rounded-full text-[9px] font-extrabold flex items-center justify-center shrink-0 ${
                                  stepIdx === 5
                                    ? 'bg-emerald-600 text-white'
                                    : stepIdx === 4
                                    ? 'bg-cyan-600 text-white'
                                    : 'bg-slate-200 text-slate-600'
                                }`}
                              >
                                4
                              </span>
                              {stepIdx >= 4 ? (
                                <>
                                  <span className="font-bold">Repair Done &amp; Ready</span>
                                  <span className={stepIdx === 4 ? 'text-cyan-800' : 'text-emerald-700'}>
                                    ({rec.repairDoneBy || 'Workshop Officer'} →{' '}
                                    {rec.designatedReturnLocationName || rec.originLocationName})
                                  </span>
                                </>
                              ) : (
                                <span className="font-semibold">Pending Workshop Sign-Off</span>
                              )}
                            </div>

                            <ArrowRight className="w-3.5 h-3.5 text-slate-400 shrink-0" />

                            {/* Step 5: Received to Site Stock */}
                            <div
                              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border ${
                                stepIdx === 5
                                  ? 'bg-emerald-100/90 border-emerald-300 text-emerald-950'
                                  : 'bg-white border-slate-200 text-slate-500'
                              }`}
                            >
                              <span
                                className={`w-4 h-4 rounded-full text-[9px] font-extrabold flex items-center justify-center shrink-0 ${
                                  stepIdx === 5 ? 'bg-emerald-600 text-white' : 'bg-slate-200 text-slate-600'
                                }`}
                              >
                                5
                              </span>
                              {stepIdx === 5 ? (
                                <>
                                  <span className="font-extrabold">Received to Stock</span>
                                  <span className="text-emerald-800 font-semibold">
                                    at {rec.receivedLocationName || rec.originLocationName}
                                    {rec.returnedDate ? ` · ${formatIsoToCountryYyyyMmDd(rec.returnedDate)}` : ''}
                                  </span>
                                  {returnedToDifferentSite && (
                                    <span className="ml-1 px-1.5 py-0.5 rounded bg-sky-100 text-sky-900 border border-sky-200 text-[10px] font-bold">
                                      Re-assigned on Return
                                    </span>
                                  )}
                                </>
                              ) : (
                                <span className="font-semibold">
                                  Receive to {rec.designatedReturnLocationName || rec.originLocationName} Stock
                                </span>
                              )}
                            </div>
                          </div>
                        </td>
                      </tr>
                    </React.Fragment>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Sub-Site Unlocked Release Confirmation Modal */}
      {releaseModalRecord && (
        <div
          className="fixed inset-0 z-[75] flex items-center justify-center bg-slate-900/65 backdrop-blur-xs p-4"
        >
          <div
            className="w-full max-w-md bg-white rounded-2xl shadow-2xl border border-slate-200 overflow-hidden"
          >
            <div className="flex items-center justify-between px-5 py-4 bg-slate-900 text-white">
              <div className="flex items-center gap-2.5">
                <Truck className="w-5 h-5 text-emerald-300" />
                <div>
                  <h4 className="text-sm font-bold">Release / Dispatch Asset to Service</h4>
                  <p className="text-[11px] text-slate-300">
                    Approved by Region → {releaseModalRecord.approvedDestination}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setReleaseModalRecord(null)}
                className="p-1 rounded-lg text-slate-300 hover:text-white hover:bg-white/10 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleConfirmRelease} className="p-5 space-y-3.5">
              {releaseError && (
                <div className="flex items-start gap-2 p-2.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-semibold">
                  <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{releaseError}</span>
                </div>
              )}

              <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-xs">
                <div className="font-bold text-emerald-900">
                  {releaseModalRecord.itemName} ({releaseModalRecord.assetId})
                </div>
                <p className="text-[11px] text-emerald-800 mt-0.5">
                  Releasing will deduct -{releaseModalRecord.quantity} from{' '}
                  <span className="font-bold">{releaseModalRecord.originLocationName}</span> Active Stock and
                  move the unit to &ldquo;Sent to Service / Repair&rdquo;.
                </p>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Physical Sent / Dispatch Date <span className="text-rose-500">*</span>
                </label>
                <div className="relative">
                  <Calendar className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-2.5" />
                  <input
                    type="date"
                    required
                    value={releaseSentDate}
                    onChange={(e) => setReleaseSentDate(e.target.value)}
                    className="w-full pl-9 pr-3 py-2 text-xs border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Destination Workshop / Service Center Name
                </label>
                <input
                  type="text"
                  value={releaseServiceCenter}
                  onChange={(e) => setReleaseServiceCenter(e.target.value)}
                  placeholder="Optional receiving workshop or courier reference"
                  className="w-full px-3 py-2 text-xs border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Dispatch Notes (Optional)
                </label>
                <input
                  type="text"
                  value={releaseDispatchNotes}
                  onChange={(e) => setReleaseDispatchNotes(e.target.value)}
                  placeholder="Vehicle number / Gate pass / Handover remark"
                  className="w-full px-3 py-2 text-xs border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setReleaseModalRecord(null)}
                  className="px-4 py-2 text-xs font-bold text-slate-600 bg-slate-100 hover:bg-slate-200 rounded-xl cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-700 rounded-xl shadow-sm cursor-pointer"
                >
                  <Truck className="w-4 h-4" />
                  Confirm Release (-1 Stock)
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <RegionalApproveServiceModal
        repair={approveModalRecord}
        onClose={() => setApproveModalRecord(null)}
      />

      <CompleteServiceRepairModal
        repair={completeModalRecord}
        onClose={() => setCompleteModalRecord(null)}
      />
    </div>
  );
};
