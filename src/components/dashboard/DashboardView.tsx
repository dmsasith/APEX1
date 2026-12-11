import React from 'react';
import {
  Boxes,
  FileSpreadsheet,
  Building2,
  Users2,
  AlertTriangle,
  ArrowRightLeft,
  Send,
  PlusCircle,
  ArrowUpRight,
  ArrowRight,
  ArrowDown,
  CheckCircle2,
  Clock,
  ShieldCheck,
  Wrench,
  LockOpen,
  Truck,
  PackageCheck,
  Link2,
  Copy,
  Check,
  Share2,
} from 'lucide-react';
import {
  ServiceRepairRecord,
} from '../../types';
import { useStock } from '../../context/StockContext';
import { formatNumber, formatDateTime } from '../../utils/exportUtils';
import { getThemeConfig } from '../../utils/themeUtils';
import { isMachineryItem } from '../../utils/itemTypeUtils';
import { roundCurrency } from '../../utils/quantityUnitUtils';
import { TablePaginationBar, usePagination, DEFAULT_PAGE_SIZE } from '../common/TablePaginationBar';
import { SplitActionButton } from '../common/SplitActionButton';
import { RegionalApproveServiceModal } from '../maintenance/RegionalApproveServiceModal';
import { SendToServiceModal } from '../maintenance/SendToServiceModal';
import { CompleteServiceRepairModal } from '../maintenance/CompleteServiceRepairModal';
import {
  FocReconciliationClosureModal,
  MandatoryFocReconciliationBanner,
} from '../projects/FocReconciliationClosureModal';
import {
  computeProjectStageAgeDays,
  isProjectStageOverdue4Days,
  resolveProjectReconciliationStage,
} from '../../utils/focReconciliationUtils';

interface DashboardViewProps {
  onNavigate: (tabId: string) => void;
}

const HUMAN_READABLE_REF_MAP: Record<string, string> = {
  REQUISITION_ISSUE_USAGE: 'Format Setup · Requisition & Usage',
  RECEIPT_RETURN_FOC: 'Format Setup · GRN, Return & FOC',
  PROCUREMENT_PO_INVOICE: 'Format Setup · PO & Supplier Invoice',
  VALUATION_BILLING_DEBIT: 'Format Setup · Debit Note & Valuation',
  MASTER_CLEAR: 'System Reset · Master Data Cleared',
};

function formatTransactionReference(refNo?: string, actionType?: string): string {
  if (!refNo) return actionType ? actionType.replace(/_/g, ' ') : 'System Entry';
  if (HUMAN_READABLE_REF_MAP[refNo]) {
    return HUMAN_READABLE_REF_MAP[refNo];
  }
  if (refNo.includes('_') && refNo === refNo.toUpperCase()) {
    return refNo
      .split('_')
      .map((word) => word.charAt(0) + word.slice(1).toLowerCase())
      .join(' ');
  }
  return refNo;
}

export const DashboardView: React.FC<DashboardViewProps> = ({ onNavigate }) => {
  const {
    config,
    currentUser,
    currentTenant,
    getWorkspaceLoginUrl,
    activeSite,
    activeItems,
    activeSites,
    activeTeams,
    projects,
    clientFreeIssues,
    projectUsages,
    stockRequests,
    auditLogs,
    getMainWarehouseStock,
    allTeamsInHandStock,
    lowStockAlertsList,
    totalLowStockAlertsCount,
    pendingRequestsCount,
    activeServiceRepairs,
    visiblePendingRepairQueue,
    canUserViewServiceRepair,
    canUserApproveServiceRepair,
    canUserReleaseServiceRepair,
    canUserMarkRepairDone,
    canUserReceiveServiceRepair,
    releaseServiceRepairItem,
  } = useStock();

  const [approveServiceRecord, setApproveServiceRecord] = React.useState<ServiceRepairRecord | null>(null);
  const [completeServiceRecord, setCompleteServiceRecord] = React.useState<ServiceRepairRecord | null>(null);
  const [showSendServiceModal, setShowSendServiceModal] = React.useState(false);
  const [focReconciliationModalProjectId, setFocReconciliationModalProjectId] = React.useState<string | null>(null);
  const [copiedLoginLink, setCopiedLoginLink] = React.useState(false);
  const [repairQueueFilter, setRepairQueueFilter] = React.useState<
    'all' | 'pending' | 'ready' | 'in-service' | 'repair-done'
  >('all');

  const companyLoginUrl = currentTenant?.slug ? getWorkspaceLoginUrl(currentTenant.slug) : '';

  const handleCopyCompanyLoginLink = React.useCallback(() => {
    if (!companyLoginUrl) return;
    const markCopied = () => {
      setCopiedLoginLink(true);
      window.setTimeout(() => setCopiedLoginLink(false), 2400);
    };
    if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
      navigator.clipboard.writeText(companyLoginUrl).then(markCopied).catch(() => {
        try {
          const ta = document.createElement('textarea');
          ta.value = companyLoginUrl;
          ta.style.position = 'fixed';
          ta.style.opacity = '0';
          document.body.appendChild(ta);
          ta.select();
          document.execCommand('copy');
          document.body.removeChild(ta);
          markCopied();
        } catch {
          // Ignore clipboard restrictions
        }
      });
    } else {
      try {
        const ta = document.createElement('textarea');
        ta.value = companyLoginUrl;
        ta.style.position = 'fixed';
        ta.style.opacity = '0';
        document.body.appendChild(ta);
        ta.select();
        document.execCommand('copy');
        document.body.removeChild(ta);
        markCopied();
      } catch {
        // Ignore clipboard restrictions
      }
    }
  }, [companyLoginUrl]);
  const [repairActionNotice, setRepairActionNotice] = React.useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  // RBAC-scoped active Service & Repair records (strictly Admin, Parent Regional Branch, or Origin Sub-Site)
  const scopedServiceRepairs = React.useMemo(
    () => activeServiceRepairs.filter((r) => canUserViewServiceRepair(r)),
    [activeServiceRepairs, canUserViewServiceRepair]
  );

  // Reactive Pending Repair dispatch queue for the active Site (or scoped Sites for HQ / Region users)
  const dashboardPendingRepairs = React.useMemo(() => {
    if (activeSite && !activeSite.isMainWarehouse) {
      return visiblePendingRepairQueue.filter(
        (e) =>
          e.originLocationId === activeSite.id ||
          e.siteId === activeSite.id ||
          e.parentRegionId === activeSite.id
      );
    }
    return visiblePendingRepairQueue;
  }, [visiblePendingRepairQueue, activeSite]);

  const dashboardPendingRepairTotalUnits = React.useMemo(
    () => dashboardPendingRepairs.reduce((sum, e) => sum + Number(e.quantity || 0), 0),
    [dashboardPendingRepairs]
  );

  const dashboardPendingRepairSiteSummary = React.useMemo(() => {
    const bySite = new Map<string, number>();
    dashboardPendingRepairs.forEach((e) => {
      bySite.set(e.siteName, (bySite.get(e.siteName) || 0) + Number(e.quantity || 1));
    });
    return Array.from(bySite.entries());
  }, [dashboardPendingRepairs]);

  const handleOpenPendingRepairsTab = () => {
    try {
      sessionStorage.setItem('apexstox_service_repairs_initial_view', 'pending-repair');
    } catch {
      // ignore storage restrictions
    }
    onNavigate('service-repairs');
  };

  const pendingServiceApprovals = React.useMemo(
    () =>
      scopedServiceRepairs.filter((r) => r.status === 'Pending Regional Approval'),
    [scopedServiceRepairs]
  );
  const readyToReleaseServiceRepairs = React.useMemo(
    () =>
      scopedServiceRepairs.filter((r) => r.status === 'Approved - Ready to Release'),
    [scopedServiceRepairs]
  );
  const activeInServiceRepairs = React.useMemo(
    () =>
      scopedServiceRepairs.filter((r) => r.status === 'Sent to Service / Repair'),
    [scopedServiceRepairs]
  );
  const repairDoneReadyServiceRepairs = React.useMemo(
    () =>
      scopedServiceRepairs.filter((r) => r.status === 'Repair Done & Ready to Release Back'),
    [scopedServiceRepairs]
  );

  const prioritizedActiveRepairs = React.useMemo(() => {
    const rank = (status: ServiceRepairRecord['status']) => {
      if (status === 'Pending Regional Approval') return 1;
      if (status === 'Repair Done & Ready to Release Back') return 2;
      if (status === 'Approved - Ready to Release') return 3;
      if (status === 'Sent to Service / Repair') return 4;
      return 9;
    };
    const allOpen = [
      ...pendingServiceApprovals,
      ...repairDoneReadyServiceRepairs,
      ...readyToReleaseServiceRepairs,
      ...activeInServiceRepairs,
    ].sort((a, b) => {
      const diff = rank(a.status) - rank(b.status);
      if (diff !== 0) return diff;
      const aTime = new Date(a.updatedAt || a.requestedAt || a.sentDate || 0).getTime();
      const bTime = new Date(b.updatedAt || b.requestedAt || b.sentDate || 0).getTime();
      return bTime - aTime;
    });

    if (repairQueueFilter === 'pending' && pendingServiceApprovals.length > 0) return pendingServiceApprovals;
    if (repairQueueFilter === 'ready' && readyToReleaseServiceRepairs.length > 0) return readyToReleaseServiceRepairs;
    if (repairQueueFilter === 'in-service' && activeInServiceRepairs.length > 0) return activeInServiceRepairs;
    if (repairQueueFilter === 'repair-done' && repairDoneReadyServiceRepairs.length > 0) return repairDoneReadyServiceRepairs;
    return allOpen;
  }, [
    pendingServiceApprovals,
    readyToReleaseServiceRepairs,
    activeInServiceRepairs,
    repairDoneReadyServiceRepairs,
    repairQueueFilter,
  ]);

  const totalOpenRepairsCount =
    pendingServiceApprovals.length +
    readyToReleaseServiceRepairs.length +
    activeInServiceRepairs.length +
    repairDoneReadyServiceRepairs.length;

  const hasUrgentRepairAction =
    pendingServiceApprovals.length > 0 ||
    readyToReleaseServiceRepairs.length > 0 ||
    repairDoneReadyServiceRepairs.length > 0;

  const handleQuickReleaseRepair = (rec: ServiceRepairRecord) => {
    const res = releaseServiceRepairItem(rec.id, {
      serviceCenterName: rec.serviceCenterName,
    });
    setRepairActionNotice({
      type: res.success ? 'success' : 'error',
      text: res.message,
    });
    setTimeout(() => setRepairActionNotice(null), 5000);
  };

  const computeDaysOpen = (dateStr?: string): number => {
    if (!dateStr) return 0;
    const ms = new Date(dateStr).getTime();
    if (Number.isNaN(ms)) return 0;
    return Math.max(0, Math.floor((Date.now() - ms) / (1000 * 60 * 60 * 24)));
  };

  const theme = getThemeConfig(config?.glassTone);

  // Audit H2: Shared lowStockAlertsList ensures KPI badge, Sidebar badge, and Alerts Table match 100%
  const lowStockItemsList = lowStockAlertsList;
  const lowStockPagination = usePagination(lowStockItemsList, DEFAULT_PAGE_SIZE);

  // Summary Metrics (Separated cleanly by Meters, Pieces, Machinery, and other units)
  let mainMetersQty = 0;
  let mainPcsQty = 0;
  let mainMachineryQty = 0;
  const otherMaterialUnitsMap: Record<string, number> = {};

  activeItems.forEach((item) => {
    const bal = getMainWarehouseStock(item.id).availableBalance;
    if (isMachineryItem(item)) {
      mainMachineryQty += bal;
      return;
    }
    const normUnit = (item.unit || '').trim().toLowerCase();
    if (['m', 'meter', 'meters', 'mtr', 'mtrs'].includes(normUnit)) {
      mainMetersQty += bal;
    } else if (['pcs', 'pc', 'piece', 'pieces', 'nos', 'no', 'ea', 'unit', 'units'].includes(normUnit)) {
      mainPcsQty += bal;
    } else if (bal > 0) {
      const label = (item.unit || 'Other').trim() || 'Other';
      otherMaterialUnitsMap[label] = (otherMaterialUnitsMap[label] || 0) + bal;
    }
  });

  const otherMaterialUnitEntries = Object.entries(otherMaterialUnitsMap).filter(([, qty]) => qty > 0);

  // Audit H2: Exclude $0 Client Free-Issue (FOC) available quantity from Company-Owned HQ valuation
  const { totalMainStockValue, totalMainFocUnits } = React.useMemo(() => {
    let companyVal = 0;
    let focQty = 0;
    activeItems.forEach((item) => {
      const mainStk = getMainWarehouseStock(item.id);
      const companyQty = mainStk.companyAvailableBalance ?? mainStk.availableBalance;
      const focAvailable = mainStk.focAvailableBalance ?? 0;
      companyVal = roundCurrency(companyVal + roundCurrency(companyQty * (item.unitPrice || 0)));
      focQty += focAvailable;
    });
    return { totalMainStockValue: companyVal, totalMainFocUnits: focQty };
  }, [activeItems, getMainWarehouseStock]);

  const totalInHandUnitsHeldByTeams = allTeamsInHandStock.reduce(
    (sum, t) => sum + t.totalUnitsHeld + (t.totalUnitsToReturnFromPreviousSites || 0),
    0
  );

  // 4-Day Overdue FOC Stage Reminder calculation for Dashboard indicator
  const overdueFocProjects = React.useMemo(() => {
    const activeVouchers = clientFreeIssues.filter((v) => !v.isDeleted);
    if (activeVouchers.length === 0) return [];
    const projById = new Map(projects.filter((p) => !p.isDeleted).map((p) => [p.id, p]));
    const getRootPid = (pid: string): string => {
      const p = projById.get(pid);
      if (p?.parentProjectId && projById.has(p.parentProjectId)) return p.parentProjectId;
      return pid;
    };
    const focRootIds = new Set<string>();
    activeVouchers.forEach((v) => {
      if (v.projectId) focRootIds.add(getRootPid(v.projectId));
    });
    const usedRootIds = new Set<string>();
    projectUsages.forEach((u) => {
      if (!u.isDeleted && (u.projectId || u.parentProjectId)) {
        usedRootIds.add(getRootPid(u.parentProjectId || u.projectId));
      }
    });
    stockRequests.forEach((r) => {
      if (
        (r.status === 'Approved / In-Transit' || r.status === 'Accepted') &&
        (r.requestCategory === 'foc' || Boolean(r.focProjectId)) &&
        r.focProjectId
      ) {
        usedRootIds.add(getRootPid(r.focProjectId));
      }
    });

    const overdue: Array<{ id: string; ref: string; name: string; ageDays: number }> = [];
    focRootIds.forEach((rootId) => {
      const p = projById.get(rootId);
      if (!p) return;
      const stage = resolveProjectReconciliationStage(p, usedRootIds.has(rootId));
      if (isProjectStageOverdue4Days(p, stage)) {
        overdue.push({
          id: p.id,
          ref: (p.sltReferenceNo || p.referenceNo || p.projectId).trim(),
          name: p.projectName,
          ageDays: computeProjectStageAgeDays(p),
        });
      }
    });
    return overdue.sort((a, b) => b.ageDays - a.ageDays);
  }, [projects, clientFreeIssues, projectUsages, stockRequests]);

  const handleOpenOverdueFocBalance = () => {
    try {
      sessionStorage.setItem('apexstox_foc_filter_overdue', '1');
    } catch {
      // ignore storage issues
    }
    onNavigate('client-foc-balance');
    setTimeout(() => {
      window.dispatchEvent(new CustomEvent('foc-filter-overdue'));
    }, 50);
  };

  return (
    <div className="space-y-5">
      {/* Mandatory Project FOC Reconciliation Stage Completion Tasks Banner */}
      <MandatoryFocReconciliationBanner
        onOpenProjectTask={(pid) => setFocReconciliationModalProjectId(pid)}
      />

      {/* Subtle 4-Day Overdue Client FOC Stage Reminder Indicator */}
      {overdueFocProjects.length > 0 && (
        <div className="bg-amber-50/95 border border-amber-300 rounded-xl px-4 py-2.5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5 shadow-2xs">
          <div className="flex items-center gap-2.5 min-w-0 text-xs text-amber-950">
            <Clock className="w-4 h-4 text-amber-600 shrink-0" />
            <div className="truncate">
              <span className="font-extrabold">
                {overdueFocProjects.length} Client FOC Project{overdueFocProjects.length === 1 ? '' : 's'} Overdue 4+ Days
              </span>{' '}
              <span className="text-amber-900/90">
                in WIP - PAT Pending or PAT Completed - Inv Pending ({overdueFocProjects.slice(0, 3).map((p) => `${p.ref} · ${p.ageDays}d`).join(', ')})
              </span>
            </div>
          </div>
          <button
            type="button"
            onClick={handleOpenOverdueFocBalance}
            className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-amber-900 hover:bg-amber-950 text-white text-xs font-bold shrink-0 cursor-pointer transition-colors"
          >
            <span>View &amp; Update Stages</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Top Executive Hero Banner — Harmonized Frosted Glass Synced to Active Glass Tone */}
      <div className={`glass-waterfall-shell glass-waterfall-band relative ${theme.waterfallHeroBg} text-white rounded-[20px] p-5 sm:p-7 border border-white/45 overflow-hidden transition-colors duration-200`}>
        <div className="relative z-10 flex flex-col 2xl:flex-row items-start 2xl:items-center justify-between gap-5">
          <div className="min-w-0 space-y-1.5">
            <div className="flex flex-wrap items-center gap-2 text-xs font-bold tracking-wide text-amber-100 drop-shadow-[0_1px_1px_rgba(10,30,60,0.28)]">
              <span>Enterprise Operations Overview</span>
              <span className="text-white/50" aria-hidden="true">·</span>
              <span className="text-cyan-50 tabular-nums">
                {activeTeams.length} Active Crew{activeTeams.length !== 1 ? 's' : ''} ({formatNumber(totalInHandUnitsHeldByTeams)} Units In-Hand)
              </span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight leading-tight drop-shadow-[0_1px_2px_rgba(10,30,60,0.28)]">
              Operations &amp; Inventory Hub
            </h1>
            <p className="text-xs sm:text-sm text-cyan-50/95 max-w-2xl leading-relaxed font-medium">
              Real-time control covering Central Main Stock, branch requisitions, daily field team issuance, and in-hand balances.
            </p>

            {/* Compact Rectangular Light-Black Company Staff Login Link Bar */}
            {companyLoginUrl && (
              <div className="pt-2.5 pb-1 max-w-xl w-full">
                <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 mb-2 px-0.5">
                  <span className="inline-flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-wider text-amber-200 drop-shadow-[0_1px_1px_rgba(10,20,45,0.45)]">
                    <Share2 className="w-3 h-3 text-amber-300 shrink-0" />
                    <span>Staff Login Link</span>
                  </span>
                  <span className="text-white/45 text-[11px]" aria-hidden="true">·</span>
                  <span className="text-[11px] font-medium text-white/90">
                    Share this direct link with your company users to sign in
                  </span>
                </div>

                <div
                  className={`crystal-glass-link-bar ${copiedLoginLink ? 'crystal-glass-link-copied' : ''}`}
                  title="Click Copy Link to share your company staff login URL"
                >
                  <button
                    type="button"
                    onClick={handleCopyCompanyLoginLink}
                    className="no-glass-btn crystal-glass-link-url flex-1 min-w-0 flex items-center gap-2.5 px-3.5 py-2.5 text-left cursor-pointer"
                    aria-label="Company staff direct login URL"
                  >
                    <Link2 className="crystal-glass-link-icon w-4 h-4 shrink-0" />
                    <span className="crystal-glass-link-text font-mono text-[11.5px] sm:text-xs font-semibold truncate select-all">
                      {companyLoginUrl}
                    </span>
                  </button>

                  <span className="crystal-glass-link-stripe" aria-hidden="true" />

                  <button
                    type="button"
                    onClick={handleCopyCompanyLoginLink}
                    className="no-glass-btn crystal-glass-link-btn shrink-0 inline-flex items-center gap-1.5 px-4 py-2.5 text-xs font-extrabold cursor-pointer whitespace-nowrap"
                  >
                    {copiedLoginLink ? (
                      <>
                        <Check className="crystal-glass-copied-icon w-3.5 h-3.5 stroke-[2.75]" />
                        <span className="crystal-glass-copied-text">Copied!</span>
                      </>
                    ) : (
                      <>
                        <Copy className="crystal-glass-btn-icon w-3.5 h-3.5" />
                        <span>Copy Link</span>
                      </>
                    )}
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Fast Action Toolbar */}
          <div className="split-pill-toolbar 2xl:w-auto 2xl:justify-end">
            <SplitActionButton
              tone="ice"
              icon={FileSpreadsheet}
              onClick={() => onNavigate('items')}
              title="View and manage active master items & machinery catalog"
            >
              Items Catalog
            </SplitActionButton>
            <SplitActionButton
              tone="indigo"
              icon={PlusCircle}
              onClick={() => onNavigate('main-stock')}
            >
              Receive Stock (Main)
            </SplitActionButton>
            <SplitActionButton
              tone="emerald"
              icon={ArrowRightLeft}
              onClick={() => onNavigate('requests')}
            >
              Stock Requisition
            </SplitActionButton>
            <SplitActionButton
              tone="sky"
              icon={Send}
              onClick={() => onNavigate('dispatch')}
            >
              Issue to Team
            </SplitActionButton>
            <SplitActionButton
              tone="amber"
              icon={Wrench}
              onClick={() => setShowSendServiceModal(true)}
              title="Send Machinery, Tools, or Vehicles to Service / Repair"
            >
              Send to Service
            </SplitActionButton>
          </div>
        </div>
      </div>

      {/* Site Dashboard Alert Banner — Team-Returned Items Pending Repair Dispatch */}
      {dashboardPendingRepairs.length > 0 && (
        <section
          role="alert"
          aria-label="Pending Repair Dispatch Alert"
          className="rounded-2xl bg-gradient-to-r from-amber-50 via-orange-50/90 to-amber-50 border-2 border-amber-400 shadow-[0_12px_28px_-12px_rgba(217,119,6,0.32)] px-5 py-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
        >
          <div className="flex items-start sm:items-center gap-3.5 min-w-0">
            <div className="w-11 h-11 rounded-xl bg-amber-500 text-white flex items-center justify-center shrink-0 shadow-sm">
              <AlertTriangle className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <span className="px-2 py-0.5 rounded bg-amber-600 text-white text-[10.5px] font-extrabold uppercase tracking-wider whitespace-nowrap">
                  Action Required · Pending Repair
                </span>
                {activeSite && !activeSite.isMainWarehouse && (
                  <span className="text-xs font-bold text-amber-900">
                    Site: {activeSite.name}
                  </span>
                )}
              </div>
              <h2 className="text-sm sm:text-base font-extrabold text-amber-950 mt-1 leading-snug tabular-nums">
                {dashboardPendingRepairs.length} item(s) ({formatNumber(dashboardPendingRepairTotalUnits)} unit
                {dashboardPendingRepairTotalUnits === 1 ? '' : 's'}) returned by Field Teams are Pending Repair dispatch
              </h2>
              <p className="text-xs text-amber-900/90 mt-0.5 leading-relaxed">
                Segregated from usable yard stock until dispatched to Head Office or Region for repair.
                {dashboardPendingRepairSiteSummary.length > 0 && (
                  <span className="font-semibold ml-1">
                    Sites:{' '}
                    {dashboardPendingRepairSiteSummary
                      .slice(0, 4)
                      .map(([siteName, qty]) => `${siteName} (${formatNumber(qty)})`)
                      .join(' · ')}
                    {dashboardPendingRepairSiteSummary.length > 4
                      ? ` +${dashboardPendingRepairSiteSummary.length - 4} more`
                      : ''}
                  </span>
                )}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0 self-start lg:self-center">
            <button
              type="button"
              onClick={handleOpenPendingRepairsTab}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-amber-600 hover:bg-amber-700 text-white font-extrabold text-xs shadow-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Wrench className="w-4 h-4" />
              <span>View Pending Repairs</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </section>
      )}

      {/* Priority Service & Repair Command Queue — Positioned Above KPI Cards for Immediate Visibility */}
      {totalOpenRepairsCount > 0 && (
        <section
          aria-label="Priority Service and Repair Queue"
          className={`rounded-2xl overflow-hidden bg-white shadow-[0_16px_36px_-14px_rgba(15,23,42,0.22)] border ${
            hasUrgentRepairAction ? 'border-amber-300' : 'border-indigo-200'
          }`}
        >
          {/* High-Contrast Attention Header */}
          <div
            className={`px-5 py-4 text-white flex flex-col lg:flex-row lg:items-center justify-between gap-4 ${
              hasUrgentRepairAction
                ? 'bg-gradient-to-r from-slate-900 via-amber-950 to-slate-900'
                : 'bg-gradient-to-r from-slate-900 via-indigo-950 to-slate-900'
            }`}
          >
            <div className="flex items-start sm:items-center gap-3.5 min-w-0">
              <div
                className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 border ${
                  hasUrgentRepairAction
                    ? 'bg-amber-500/20 border-amber-400/45 text-amber-300'
                    : 'bg-indigo-500/20 border-indigo-400/45 text-indigo-200'
                }`}
              >
                {hasUrgentRepairAction ? (
                  <AlertTriangle className="w-5 h-5" />
                ) : (
                  <Wrench className="w-5 h-5" />
                )}
              </div>
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                  <h2 className="text-sm sm:text-base font-extrabold tracking-tight text-white">
                    Priority Service &amp; Repair Queue
                  </h2>
                  <span className="text-white/40" aria-hidden="true">·</span>
                  <span
                    className={`text-xs font-bold tabular-nums ${
                      hasUrgentRepairAction ? 'text-amber-300' : 'text-indigo-200'
                    }`}
                  >
                    {hasUrgentRepairAction
                      ? `${
                          pendingServiceApprovals.length +
                          readyToReleaseServiceRepairs.length +
                          repairDoneReadyServiceRepairs.length
                        } Action Required`
                      : `${activeInServiceRepairs.length} Currently Out in Service`}
                  </span>
                </div>
                <div className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-xs text-slate-300 mt-0.5 tabular-nums">
                  <span>
                    <strong className="text-amber-300">{pendingServiceApprovals.length}</strong> Pending Approval
                  </span>
                  <span className="text-slate-500" aria-hidden="true">·</span>
                  <span>
                    <strong className="text-sky-300">{readyToReleaseServiceRepairs.length}</strong> Ready to Release
                  </span>
                  <span className="text-slate-500" aria-hidden="true">·</span>
                  <span>
                    <strong className="text-indigo-200">{activeInServiceRepairs.length}</strong> Out for Service / Repair
                  </span>
                  <span className="text-slate-500" aria-hidden="true">·</span>
                  <span>
                    <strong className="text-cyan-300">{repairDoneReadyServiceRepairs.length}</strong> Repair Done &amp; Ready
                  </span>
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              {/* Interactive Stage Filter Tabs */}
              <div className="flex items-center gap-1 p-1 rounded-lg bg-white/10 border border-white/15">
                <button
                  type="button"
                  onClick={() => setRepairQueueFilter('all')}
                  className={`px-2.5 py-1 rounded-md text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer tabular-nums ${
                    repairQueueFilter === 'all'
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-200 hover:text-white'
                  }`}
                >
                  All ({totalOpenRepairsCount})
                </button>
                {pendingServiceApprovals.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setRepairQueueFilter('pending')}
                    className={`px-2.5 py-1 rounded-md text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer tabular-nums ${
                      repairQueueFilter === 'pending'
                        ? 'bg-amber-400 text-slate-950 shadow-xs'
                        : 'text-amber-200 hover:text-white'
                    }`}
                  >
                    Approval ({pendingServiceApprovals.length})
                  </button>
                )}
                {readyToReleaseServiceRepairs.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setRepairQueueFilter('ready')}
                    className={`px-2.5 py-1 rounded-md text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer tabular-nums ${
                      repairQueueFilter === 'ready'
                        ? 'bg-sky-400 text-slate-950 shadow-xs'
                        : 'text-sky-200 hover:text-white'
                    }`}
                  >
                    Release ({readyToReleaseServiceRepairs.length})
                  </button>
                )}
                {activeInServiceRepairs.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setRepairQueueFilter('in-service')}
                    className={`px-2.5 py-1 rounded-md text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer tabular-nums ${
                      repairQueueFilter === 'in-service'
                        ? 'bg-indigo-400 text-slate-950 shadow-xs'
                        : 'text-indigo-200 hover:text-white'
                    }`}
                  >
                    In Service ({activeInServiceRepairs.length})
                  </button>
                )}
                {repairDoneReadyServiceRepairs.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setRepairQueueFilter('repair-done')}
                    className={`px-2.5 py-1 rounded-md text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer tabular-nums ${
                      repairQueueFilter === 'repair-done'
                        ? 'bg-cyan-400 text-slate-950 shadow-xs'
                        : 'text-cyan-200 hover:text-white'
                    }`}
                  >
                    Repair Done ({repairDoneReadyServiceRepairs.length})
                  </button>
                )}
              </div>

              <button
                type="button"
                onClick={() => onNavigate('service-repairs')}
                className="px-3.5 py-2 rounded-lg text-xs font-bold bg-amber-400 hover:bg-amber-300 text-slate-950 transition-colors whitespace-nowrap shrink-0 inline-flex items-center gap-1.5 cursor-pointer"
              >
                <span>Open Service Tracker</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          {/* Inline Action Feedback */}
          {repairActionNotice && (
            <div
              className={`px-5 py-2.5 text-xs font-semibold border-b flex items-center justify-between gap-3 ${
                repairActionNotice.type === 'success'
                  ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                  : 'bg-rose-50 text-rose-800 border-rose-200'
              }`}
            >
              <span>{repairActionNotice.text}</span>
              <button
                type="button"
                onClick={() => setRepairActionNotice(null)}
                className="text-xs font-bold underline cursor-pointer shrink-0"
              >
                Dismiss
              </button>
            </div>
          )}

          {/* Full-Width Scannable Priority Queue Table */}
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-bold text-slate-600">
                  <th className="py-2.5 px-5 whitespace-nowrap">Priority Stage</th>
                  <th className="py-2.5 px-4 whitespace-nowrap">Asset &amp; Serial No.</th>
                  <th className="py-2.5 px-4 whitespace-nowrap">Origin Branch &amp; Routing</th>
                  <th className="py-2.5 px-4">Reported Fault / Notes</th>
                  <th className="py-2.5 px-5 text-right whitespace-nowrap">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200/80 text-xs">
                {prioritizedActiveRepairs.slice(0, 5).map((rec) => {
                  const isPending = rec.status === 'Pending Regional Approval';
                  const isReady = rec.status === 'Approved - Ready to Release';
                  const isOut = rec.status === 'Sent to Service / Repair';
                  const isRepairDone = rec.status === 'Repair Done & Ready to Release Back';
                  const canApprove = isPending && canUserApproveServiceRepair(rec);
                  const canRelease = isReady && canUserReleaseServiceRepair(rec);
                  const canMarkDone = isOut && canUserMarkRepairDone(rec);
                  const canReceive = isRepairDone && canUserReceiveServiceRepair(rec);
                  const daysOpen = computeDaysOpen(rec.sentDate || rec.requestedAt);

                  const serialDisplay =
                    rec.serialNumbers && rec.serialNumbers.length > 0
                      ? rec.serialNumbers.join(', ')
                      : rec.assetId || 'Bulk Unit';

                  const destinationSummary =
                    rec.approvedDestination === 'External Service Center'
                      ? rec.serviceCenterName || 'External Service Center'
                      : rec.approvedDestination === 'Head Office'
                      ? 'Main Central Warehouse (HQ)'
                      : rec.approvedDestination === 'Region'
                      ? rec.parentRegionName || 'Regional Branch Workshop'
                      : rec.serviceCenterName || 'Awaiting regional routing decision';

                  return (
                    <tr
                      key={rec.id}
                      className={`transition-colors ${
                        isPending
                          ? 'bg-amber-50/45 hover:bg-amber-50/80'
                          : isRepairDone
                          ? 'bg-cyan-50/45 hover:bg-cyan-50/80'
                          : isReady
                          ? 'bg-sky-50/35 hover:bg-sky-50/70'
                          : 'bg-white hover:bg-slate-50/80'
                      }`}
                    >
                      <td className="py-3.5 px-5 align-middle whitespace-nowrap">
                        <div className="flex items-center gap-2">
                          {isPending ? (
                            <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
                          ) : isRepairDone ? (
                            <CheckCircle2 className="w-4 h-4 text-cyan-600 shrink-0" />
                          ) : isReady ? (
                            <Truck className="w-4 h-4 text-sky-600 shrink-0" />
                          ) : (
                            <Wrench className="w-4 h-4 text-indigo-600 shrink-0" />
                          )}
                          <div>
                            <div
                              className={`font-extrabold text-xs ${
                                isPending
                                  ? 'text-amber-800'
                                  : isRepairDone
                                  ? 'text-cyan-800'
                                  : isReady
                                  ? 'text-sky-800'
                                  : 'text-indigo-800'
                              }`}
                            >
                              {isPending
                                ? 'Needs Regional Approval'
                                : isRepairDone
                                ? 'Repair Done · Ready to Receive'
                                : isReady
                                ? 'Approved · Ready to Release'
                                : 'Out in Service / Repair'}
                            </div>
                            <div className="text-[11px] text-slate-500 font-mono tabular-nums mt-0.5">
                              {rec.repairNumber} · {daysOpen === 0 ? 'Logged today' : `${daysOpen}d open`}
                            </div>
                          </div>
                        </div>
                      </td>

                      <td className="py-3.5 px-4 align-middle">
                        <div className="font-extrabold text-slate-900 text-[13px] leading-snug">
                          {rec.itemName}
                        </div>
                        <div className="flex flex-wrap items-center gap-x-2 text-[11px] text-slate-600 mt-0.5 tabular-nums">
                          <span className="font-mono font-bold text-indigo-700">
                            S/N: {serialDisplay}
                          </span>
                          <span className="text-slate-300" aria-hidden="true">·</span>
                          <span className="font-mono text-slate-500">{rec.itemCode}</span>
                          <span className="text-slate-300" aria-hidden="true">·</span>
                          <span className="font-semibold text-slate-700">
                            Qty {formatNumber(rec.quantity)}
                          </span>
                        </div>
                      </td>

                      <td className="py-3.5 px-4 align-middle">
                        <div className="font-bold text-slate-800">
                          {rec.originLocationType}: {rec.originLocationName}
                        </div>
                        <div className="text-[11px] text-slate-500 mt-0.5">
                          {isRepairDone ? (
                            <>
                              Return to:{' '}
                              <span className="font-semibold text-cyan-800">
                                {rec.designatedReturnLocationName || rec.originLocationName} Stock
                              </span>
                            </>
                          ) : (
                            <>
                              To: <span className="font-medium text-slate-700">{destinationSummary}</span>
                            </>
                          )}
                        </div>
                      </td>

                      <td className="py-3.5 px-4 align-middle max-w-[300px]">
                        <div
                          className="font-semibold text-slate-800 line-clamp-2"
                          title={rec.faultDescription}
                        >
                          {rec.faultDescription || 'Fault details not specified'}
                        </div>
                        <div className="text-[11px] text-slate-500 mt-0.5">
                          Reported by {rec.requestedBy || 'Site Officer'}
                        </div>
                      </td>

                      <td className="py-3.5 px-5 align-middle text-right whitespace-nowrap">
                        {canApprove ? (
                          <button
                            type="button"
                            onClick={() => setApproveServiceRecord(rec)}
                            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-amber-600 hover:bg-amber-700 text-white font-bold text-xs shadow-xs transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                          >
                            <LockOpen className="w-3.5 h-3.5" />
                            <span>Review &amp; Approve</span>
                          </button>
                        ) : canRelease ? (
                          <button
                            type="button"
                            onClick={() => handleQuickReleaseRepair(rec)}
                            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-sky-600 hover:bg-sky-700 text-white font-bold text-xs shadow-xs transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                          >
                            <Truck className="w-3.5 h-3.5" />
                            <span>Release Now</span>
                          </button>
                        ) : canMarkDone ? (
                          <button
                            type="button"
                            onClick={() => setCompleteServiceRecord(rec)}
                            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-cyan-600 hover:bg-cyan-700 text-white font-bold text-xs shadow-xs transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                          >
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            <span>Mark Repair Done</span>
                          </button>
                        ) : canReceive ? (
                          <button
                            type="button"
                            onClick={() => setCompleteServiceRecord(rec)}
                            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs shadow-xs transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                          >
                            <PackageCheck className="w-3.5 h-3.5" />
                            <span>Receive to Stock</span>
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => onNavigate('service-repairs')}
                            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 text-white font-semibold text-xs transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                          >
                            <span>View Status</span>
                            <ArrowUpRight className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {prioritizedActiveRepairs.length > 5 && (
            <div className="px-5 py-2.5 bg-slate-50 border-t border-slate-200 flex items-center justify-between text-xs">
              <span className="text-slate-600 tabular-nums">
                Showing top 5 of <strong>{prioritizedActiveRepairs.length}</strong> prioritized repair items
              </span>
              <button
                type="button"
                onClick={() => onNavigate('service-repairs')}
                className="font-bold text-indigo-700 hover:text-indigo-900 inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
              >
                <span>View All in Service &amp; Repairs Tracker</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          )}
        </section>
      )}

      {/* 4 Vibrant Distinct-Color Frosted Glass KPI Cards (60fps Zero-Blur-Orb) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        {/* Card 1: Master Item Catalog (Vibrant Balanced Emerald-Teal Glass) */}
        <button
          type="button"
          onClick={() => onNavigate('items')}
          className="no-glass-btn org-shimmer-btn glass-waterfall-band relative overflow-hidden bg-gradient-to-br from-[#139c7e]/95 via-[#0f8772]/96 to-[#0f6d67]/97 text-white rounded-2xl border border-emerald-300/40 hover:from-[#16a888] hover:to-[#117871] hover:-translate-y-0.5 p-5 flex flex-col justify-between min-h-[172px] text-left transition-all duration-200 shadow-[0_13px_28px_-10px_rgba(15,135,114,0.34)] cursor-pointer group"
        >
          <div className="relative z-10 flex items-start justify-between gap-3 w-full">
            <div>
              <p className="text-xs font-semibold text-emerald-100/95 tracking-wide">
                Catalog Registry
              </p>
              <h3 className="text-base font-extrabold text-white mt-0.5">
                Master Item Catalog
              </h3>
            </div>
            <div className="w-11 h-11 rounded-xl bg-white/18 border border-white/30 text-white flex items-center justify-center shrink-0 group-hover:bg-white group-hover:text-emerald-700 transition-colors duration-150">
              <FileSpreadsheet className="w-5 h-5" />
            </div>
          </div>

          <div className="relative z-10 my-3">
            <div className="text-[36px] leading-none font-extrabold tracking-tight text-white tabular-nums">
              {formatNumber(activeItems.length)}
            </div>
          </div>

          <div className="relative z-10 pt-3 border-t border-white/20 flex items-center justify-between gap-2 w-full text-xs">
            <span className="text-emerald-100 font-medium truncate">
              Registered Catalog Items
            </span>
            <span className="text-white font-bold whitespace-nowrap inline-flex items-center gap-1 shrink-0 group-hover:translate-x-0.5 transition-transform">
              <span>View Catalog</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </span>
          </div>
        </button>

        {/* Card 2: Central Stock Units (Vibrant Balanced Royal Cobalt-Indigo Glass) */}
        <button
          type="button"
          onClick={() => onNavigate('main-stock')}
          className="no-glass-btn org-shimmer-btn glass-waterfall-band relative overflow-hidden bg-gradient-to-br from-[#4c5cd4]/95 via-[#2e55b8]/96 to-[#293680]/97 text-white rounded-2xl border border-indigo-300/40 hover:from-[#5464de] hover:to-[#313f91] hover:-translate-y-0.5 p-5 flex flex-col justify-between min-h-[172px] text-left transition-all duration-200 shadow-[0_13px_28px_-10px_rgba(58,82,190,0.35)] cursor-pointer group"
        >
          <div className="relative z-10 flex items-start justify-between gap-3 w-full">
            <div>
              <p className="text-xs font-semibold text-indigo-100/90 tracking-wide">
                Main Warehouse
              </p>
              <h3 className="text-base font-extrabold text-white mt-0.5">
                Central Stock Units
              </h3>
            </div>
            <div className="w-11 h-11 rounded-xl bg-white/15 border border-white/25 text-white flex items-center justify-center shrink-0 group-hover:bg-white group-hover:text-indigo-700 transition-colors duration-200">
              <Boxes className="w-5 h-5" />
            </div>
          </div>

          <div className="relative z-10 my-2 space-y-1.5">
            <div className="rounded-lg bg-white/10 border border-white/15 px-3 py-1.5 flex items-center justify-between gap-3">
              <span className="text-[10.5px] font-bold uppercase tracking-wider text-sky-200 whitespace-nowrap shrink-0">
                Meters (m)
              </span>
              <span
                className="text-[15px] font-extrabold text-white tabular-nums tracking-tight leading-none whitespace-nowrap"
                title={`${formatNumber(mainMetersQty)} m`}
              >
                {formatNumber(mainMetersQty)}
              </span>
            </div>

            <div className="rounded-lg bg-white/10 border border-white/15 px-3 py-1.5 flex items-center justify-between gap-3">
              <span className="text-[10.5px] font-bold uppercase tracking-wider text-emerald-200 whitespace-nowrap shrink-0">
                Pieces (pcs)
              </span>
              <span
                className="text-[15px] font-extrabold text-white tabular-nums tracking-tight leading-none whitespace-nowrap"
                title={`${formatNumber(mainPcsQty)} pcs`}
              >
                {formatNumber(mainPcsQty)}
              </span>
            </div>

            <div className="rounded-lg bg-white/10 border border-white/15 px-3 py-1.5 flex items-center justify-between gap-3">
              <span className="text-[10.5px] font-bold uppercase tracking-wider text-amber-200 whitespace-nowrap shrink-0">
                Machinery
              </span>
              <span
                className="text-[15px] font-extrabold text-white tabular-nums tracking-tight leading-none whitespace-nowrap"
                title={`${formatNumber(mainMachineryQty)} units`}
              >
                {formatNumber(mainMachineryQty)}
              </span>
            </div>

            {otherMaterialUnitEntries.length > 0 && (
              <div
                className="pt-0.5 text-[10.5px] font-semibold text-indigo-100/90 leading-snug tabular-nums"
                title={otherMaterialUnitEntries.map(([u, q]) => `${formatNumber(q)} ${u}`).join(' · ')}
              >
                Other Units: {otherMaterialUnitEntries.map(([u, q]) => `${formatNumber(q)} ${u}`).join(' · ')}
              </div>
            )}
          </div>

          <div className="relative z-10 pt-2.5 border-t border-white/15 flex items-center justify-between gap-2 w-full text-xs">
            <span
              className="font-mono text-[11.5px] text-indigo-100 font-semibold tabular-nums truncate"
              title={`Company-Owned Valuation: ${config.currencySymbol}${formatNumber(Math.round(totalMainStockValue))}${totalMainFocUnits > 0 ? ` (Excludes ${formatNumber(totalMainFocUnits)} $0 Client FOC units)` : ''}`}
            >
              {config.currencySymbol}{formatNumber(Math.round(totalMainStockValue))} Est.
              {totalMainFocUnits > 0 && (
                <span className="ml-1 text-[10px] text-indigo-200/90 font-sans font-semibold">
                  (Excl. {formatNumber(totalMainFocUnits)} FOC)
                </span>
              )}
            </span>
            <span className="text-white font-bold whitespace-nowrap inline-flex items-center gap-1 shrink-0 group-hover:translate-x-0.5 transition-transform">
              <span>Main Stock</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </span>
          </div>
        </button>

        {/* Card 3: Active Branches (Vibrant Balanced Cerulean-Ocean Glass) */}
        <button
          type="button"
          onClick={() => onNavigate('site-stock')}
          className="no-glass-btn org-shimmer-btn glass-waterfall-band relative overflow-hidden bg-gradient-to-br from-[#168ec4]/95 via-[#1379ad]/96 to-[#1d5494]/97 text-white rounded-2xl border border-sky-300/40 hover:from-[#1999d1] hover:to-[#215fa6] hover:-translate-y-0.5 p-5 flex flex-col justify-between min-h-[172px] text-left transition-all duration-200 shadow-[0_13px_28px_-10px_rgba(19,121,173,0.34)] cursor-pointer group"
        >
          <div className="relative z-10 flex items-start justify-between gap-3 w-full">
            <div>
              <p className="text-xs font-semibold text-sky-100/95 tracking-wide">
                Regional Network
              </p>
              <h3 className="text-base font-extrabold text-white mt-0.5">
                Active Branches
              </h3>
            </div>
            <div className="w-11 h-11 rounded-xl bg-white/18 border border-white/30 text-white flex items-center justify-center shrink-0 group-hover:bg-white group-hover:text-sky-700 transition-colors duration-150">
              <Building2 className="w-5 h-5" />
            </div>
          </div>

          <div className="relative z-10 my-3 flex items-baseline gap-2.5">
            <div className="text-[36px] leading-none font-extrabold tracking-tight text-white tabular-nums">
              {formatNumber(activeSites.length)}
            </div>
            {pendingRequestsCount > 0 && (
              <span className="text-xs font-semibold text-amber-200 tabular-nums">
                · {pendingRequestsCount} Pending Req.
              </span>
            )}
          </div>

          <div className="relative z-10 pt-3 border-t border-white/20 flex items-center justify-between gap-2 w-full text-xs">
            <span className="text-sky-100 font-medium truncate">
              Branch Sites &amp; Yards
            </span>
            <span className="text-white font-bold whitespace-nowrap inline-flex items-center gap-1 shrink-0 group-hover:translate-x-0.5 transition-transform">
              <span>Site Stocks</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </span>
          </div>
        </button>

        {/* Card 4: Low Stock Alerts (Rose/Amber Alert Glass when > 0, Deep Violet-Slate Glass when 0) */}
        <button
          type="button"
          onClick={() => {
            const tableElem = document.getElementById('low-stock-alert-section');
            if (tableElem) {
              tableElem.scrollIntoView({ behavior: 'smooth' });
            }
          }}
          className={`no-glass-btn org-shimmer-btn glass-waterfall-band relative overflow-hidden text-white rounded-2xl border p-5 flex flex-col justify-between min-h-[172px] text-left hover:-translate-y-0.5 transition-all duration-200 cursor-pointer group ${
            totalLowStockAlertsCount > 0
              ? 'bg-gradient-to-br from-[#de4d55]/95 via-[#d4572a]/96 to-[#b34d19]/97 hover:from-[#e6555d] hover:to-[#bf541d] border-amber-200/40 shadow-[0_13px_28px_-10px_rgba(212,87,42,0.34)]'
              : 'bg-gradient-to-br from-[#6846a8]/94 via-[#563d94]/95 to-[#373263]/96 hover:from-[#724db8] hover:to-[#403a73] border-purple-300/40 shadow-[0_13px_28px_-10px_rgba(86,61,148,0.30)]'
          }`}
        >
          <div className="relative z-10 flex items-start justify-between gap-3 w-full">
            <div>
              <p
                className={`text-xs font-semibold tracking-wide ${
                  totalLowStockAlertsCount > 0 ? 'text-amber-100/90' : 'text-slate-200/90'
                }`}
              >
                Safety Threshold
              </p>
              <h3 className="text-base font-extrabold text-white mt-0.5">
                Low Stock Alerts
              </h3>
            </div>
            <div
              className={`w-11 h-11 rounded-xl bg-white/15 border border-white/25 flex items-center justify-center shrink-0 group-hover:bg-white transition-colors duration-200 ${
                totalLowStockAlertsCount > 0
                  ? 'text-amber-100 group-hover:text-amber-700'
                  : 'text-slate-100 group-hover:text-slate-700'
              }`}
            >
              <AlertTriangle className="w-5 h-5" />
            </div>
          </div>

          <div className="relative z-10 my-3 flex items-baseline gap-2">
            <div className="text-[36px] leading-none font-extrabold tracking-tight text-white tabular-nums">
              {formatNumber(totalLowStockAlertsCount)}
            </div>
            {totalLowStockAlertsCount > 0 && (
              <span className="text-xs font-semibold text-amber-100/90">
                · Needs Restock
              </span>
            )}
          </div>

          <div className="relative z-10 pt-3 border-t border-white/15 flex items-center justify-between gap-2 w-full text-xs">
            {totalLowStockAlertsCount > 0 ? (
              <span className="text-amber-100 font-semibold truncate">Under Min. Level</span>
            ) : (
              <span className="text-slate-200 font-medium truncate">All Stocks Healthy</span>
            )}
            <span className="text-white font-bold whitespace-nowrap inline-flex items-center gap-1 shrink-0 group-hover:translate-y-0.5 transition-transform">
              <span>View Alerts</span>
              <ArrowDown className="w-3.5 h-3.5" />
            </span>
          </div>
        </button>
      </div>

      {/* Main Grid: Low Stock Threshold Monitor + Recent System Transactions */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Left Column: Low Stock Threshold Monitor (Amber/Rose Glass Accent) */}
        <div
          id="low-stock-alert-section"
          className="lg:col-span-7 bg-white/88 rounded-2xl border border-amber-200/90 border-t-[3px] border-t-amber-500 shadow-[0_14px_34px_-14px_rgba(217,119,6,0.16)] flex flex-col scroll-mt-20 overflow-hidden"
        >
          <div className="px-5 py-4 border-b border-amber-200/70 bg-gradient-to-r from-amber-50/95 via-orange-50/65 to-white flex items-center justify-between gap-4">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-9 h-9 rounded-xl bg-amber-500/15 border border-amber-400/40 text-amber-700 flex items-center justify-center shrink-0">
                <AlertTriangle className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <h2 className="font-extrabold text-slate-900 text-sm tracking-tight">
                  Low Stock Alert Dashboard
                </h2>
                <p className="text-[11.5px] text-slate-600 mt-0.5">
                  Real-time minimum threshold monitor across Central Warehouse &amp; Site Yards
                </p>
              </div>
            </div>
            <div className="text-right shrink-0">
              <span
                className={`text-xs font-mono font-bold tabular-nums ${
                  lowStockItemsList.length > 0 ? 'text-amber-700' : 'text-emerald-700'
                }`}
              >
                {lowStockItemsList.length} Alert{lowStockItemsList.length !== 1 ? 's' : ''}
              </span>
            </div>
          </div>

          <div className="overflow-x-auto flex-1">
            <table className="w-full text-xs text-left">
              <thead className="bg-slate-50/90 text-slate-700 font-bold text-[11px] border-b border-slate-200/80">
                <tr>
                  <th className="py-3 px-4">Location</th>
                  <th className="py-3 px-3">Item Code</th>
                  <th className="py-3 px-3">Item Name</th>
                  <th className="py-3 px-3 text-right">In-Stock Balance</th>
                  <th className="py-3 px-4 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {lowStockItemsList.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="py-12 px-4 text-center">
                      <div className="inline-flex items-center justify-center w-11 h-11 rounded-xl bg-emerald-100/80 border border-emerald-300/70 text-emerald-700 mb-2.5">
                        <ShieldCheck className="w-5 h-5" />
                      </div>
                      <p className="text-xs font-bold text-slate-800">
                        All warehouse and branch balances are healthy
                      </p>
                      <p className="text-[11.5px] text-slate-500 mt-0.5">
                        No inventory items are currently below their configured minimum safety threshold.
                      </p>
                    </td>
                  </tr>
                ) : (
                  lowStockPagination.paginatedItems.map((alert, idx) => (
                    <tr
                      key={`${alert.locationName}-${alert.itemCode}-${lowStockPagination.startIndex + idx}`}
                      className="hover:bg-amber-50/40 transition-colors"
                    >
                      <td className="py-3 px-4 text-slate-700 font-medium whitespace-nowrap">
                        <span className="text-slate-900 font-bold">{alert.locationName}</span>
                        <div className="text-[10.5px] text-slate-500">{alert.locationType}</div>
                      </td>
                      <td className="py-3 px-3 font-mono font-semibold text-slate-900 whitespace-nowrap tabular-nums">
                        {alert.itemCode}
                      </td>
                      <td
                        className="py-3 px-3 text-slate-700 font-medium max-w-[200px] truncate"
                        title={alert.itemName}
                      >
                        {alert.itemName}
                      </td>
                      <td className="py-3 px-3 text-right whitespace-nowrap">
                        <span className="text-amber-700 font-bold text-xs font-mono inline-flex items-center gap-1 tabular-nums">
                          <AlertTriangle className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                          <span>
                            {formatNumber(alert.balance)} {alert.unit}
                          </span>
                        </span>
                        <div className="text-[10px] text-slate-500 font-mono mt-0.5 tabular-nums">
                          Min: {alert.threshold}
                        </div>
                      </td>
                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        {alert.locationType === 'Main Warehouse' ? (
                          <button
                            type="button"
                            onClick={() => onNavigate('main-stock')}
                            className="text-xs text-emerald-700 hover:text-emerald-900 font-bold underline cursor-pointer"
                          >
                            Receive Stock
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => onNavigate('requests')}
                            className="text-xs text-blue-700 hover:text-blue-900 font-bold underline cursor-pointer"
                          >
                            Request Note
                          </button>
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
          <TablePaginationBar
            currentPage={lowStockPagination.currentPage}
            totalPages={lowStockPagination.totalPages}
            totalItems={lowStockPagination.totalItems}
            startIndex={lowStockPagination.startIndex}
            endIndex={lowStockPagination.endIndex}
            pageSize={lowStockPagination.pageSize}
            onPageChange={lowStockPagination.setCurrentPage}
            onPageSizeChange={lowStockPagination.setPageSize}
            itemLabel="alerts"
          />
        </div>

        {/* Right Column: Recent System Transactions (Indigo/Cyan Glass Accent) */}
        <div className="lg:col-span-5 bg-white/88 rounded-2xl border border-indigo-200/90 border-t-[3px] border-t-indigo-500 shadow-[0_14px_34px_-14px_rgba(79,70,229,0.16)] flex flex-col overflow-hidden">
          <div className="px-5 py-4 border-b border-indigo-200/70 bg-gradient-to-r from-indigo-50/95 via-sky-50/75 to-white flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-9 h-9 rounded-xl bg-indigo-500/15 border border-indigo-400/40 text-indigo-700 flex items-center justify-center shrink-0">
                <Clock className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <h2 className="font-extrabold text-slate-900 text-sm tracking-tight">
                  Recent System Transactions
                </h2>
                <p className="text-[11.5px] text-slate-600 mt-0.5">
                  Live operational ledger &amp; configuration activity
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('audit')}
              className="text-xs text-indigo-700 hover:text-indigo-900 font-bold whitespace-nowrap inline-flex items-center gap-1 transition-colors cursor-pointer shrink-0"
            >
              <span>View Audit Trail</span>
              <ArrowUpRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="px-5 py-3 overflow-y-auto max-h-[380px] divide-y divide-slate-100 flex-1">
            {auditLogs.length === 0 ? (
              <div className="py-12 text-center">
                <div className="inline-flex items-center justify-center w-11 h-11 rounded-xl bg-indigo-50 border border-indigo-200/70 text-indigo-600 mb-2.5">
                  <Clock className="w-5 h-5" />
                </div>
                <p className="text-xs font-bold text-slate-700">No recent transactions recorded</p>
                <p className="text-[11.5px] text-slate-500 mt-0.5">
                  Stock receipts, requisitions, and team issues will appear here in real time.
                </p>
              </div>
            ) : (
              auditLogs.slice(0, 6).map((log) => (
                <div key={log.id} className="py-3 first:pt-1 last:pb-1">
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="font-bold text-slate-900 tracking-tight truncate">
                      {formatTransactionReference(log.referenceNo, log.action)}
                    </span>
                    <span className="text-[11px] text-indigo-700 font-mono font-semibold tabular-nums whitespace-nowrap shrink-0">
                      {formatDateTime(log.timestamp)}
                    </span>
                  </div>
                  <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                    {log.details}
                  </p>
                  <div className="flex items-center gap-2 text-[11px] text-slate-500 mt-1.5">
                    <span className="font-medium text-slate-600">{log.siteName}</span>
                    <span aria-hidden="true">·</span>
                    <span>
                      By: <strong className="text-slate-800 font-semibold">{log.performedBy}</strong>
                    </span>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      <RegionalApproveServiceModal
        repair={approveServiceRecord}
        onClose={() => setApproveServiceRecord(null)}
      />

      <CompleteServiceRepairModal
        repair={completeServiceRecord}
        onClose={() => setCompleteServiceRecord(null)}
        onCompleted={(completed) => {
          setCompleteServiceRecord(null);
          setRepairActionNotice({
            type: 'success',
            text: `${completed.repairNumber} (${completed.itemName}) marked as Returned & Active.`,
          });
          setTimeout(() => setRepairActionNotice(null), 5000);
        }}
      />

      <SendToServiceModal
        isOpen={showSendServiceModal}
        onClose={() => setShowSendServiceModal(false)}
      />

      <FocReconciliationClosureModal
        projectId={focReconciliationModalProjectId}
        initialMode="complete-stage"
        onClose={() => setFocReconciliationModalProjectId(null)}
      />
    </div>
  );
};
