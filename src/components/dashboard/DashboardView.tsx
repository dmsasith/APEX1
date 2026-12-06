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
} from 'lucide-react';
import {
  ServiceRepairRecord,
  isCentralOrAllSiteAdmin,
  isUserAllSites,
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
    activeSite,
    activeItems,
    activeSites,
    activeTeams,
    auditLogs,
    getMainWarehouseStock,
    allTeamsInHandStock,
    lowStockAlertsList,
    totalLowStockAlertsCount,
    pendingRequestsCount,
    activeServiceRepairs,
    canUserApproveServiceRepair,
  } = useStock();

  const [approveServiceRecord, setApproveServiceRecord] = React.useState<ServiceRepairRecord | null>(null);
  const [showSendServiceModal, setShowSendServiceModal] = React.useState(false);

  const isCentralViewer = React.useMemo(
    () =>
      !currentUser ||
      isCentralOrAllSiteAdmin(currentUser.role) ||
      isUserAllSites(currentUser) ||
      currentUser.username === 'admin',
    [currentUser]
  );

  // Audit H2: Scope Service/Repair KPI counts strictly to activeSite.id for non-central Branch/Sub-Site users
  const scopedServiceRepairs = React.useMemo(() => {
    if (isCentralViewer || !activeSite || activeSite.isMainWarehouse) {
      return activeServiceRepairs;
    }
    return activeServiceRepairs.filter((r) => r.originLocationId === activeSite.id);
  }, [activeServiceRepairs, isCentralViewer, activeSite]);

  const pendingServiceApprovals = React.useMemo(
    () =>
      activeServiceRepairs.filter(
        (r) => r.status === 'Pending Regional Approval' && canUserApproveServiceRepair(r)
      ),
    [activeServiceRepairs, canUserApproveServiceRepair]
  );
  const activeInServiceCount = React.useMemo(
    () => scopedServiceRepairs.filter((r) => r.status === 'Sent to Service / Repair').length,
    [scopedServiceRepairs]
  );
  const readyToReleaseServiceCount = React.useMemo(
    () => scopedServiceRepairs.filter((r) => r.status === 'Approved - Ready to Release').length,
    [scopedServiceRepairs]
  );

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

  return (
    <div className="space-y-5">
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
          </div>

          {/* Fast Action Toolbar */}
          <div className="split-pill-toolbar 2xl:w-auto 2xl:justify-end">
            <SplitActionButton
              tone="ice"
              icon={FileSpreadsheet}
              onClick={() => onNavigate('items')}
              title="Import assembly units from Excel or manage catalog"
            >
              Items (Excel Import)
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

      {/* 4 Vibrant Distinct-Color Frosted Glass KPI Cards (60fps Zero-Blur-Orb) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        {/* Card 1: Master Item Catalog (Emerald & Teal Frosted Glass) */}
        <button
          type="button"
          onClick={() => onNavigate('items')}
          className="no-glass-btn org-shimmer-btn glass-waterfall-band relative overflow-hidden bg-gradient-to-br from-emerald-500/94 via-emerald-600/95 to-teal-700/96 text-white rounded-2xl border border-emerald-300/45 hover:from-emerald-500 hover:to-teal-700 hover:-translate-y-0.5 p-5 flex flex-col justify-between min-h-[172px] text-left transition-all duration-200 shadow-[0_14px_30px_-10px_rgba(5,150,105,0.35)] cursor-pointer group"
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

        {/* Card 2: Central Stock Units (Royal Cobalt & Indigo Frosted Glass) */}
        <button
          type="button"
          onClick={() => onNavigate('main-stock')}
          className="no-glass-btn org-shimmer-btn glass-waterfall-band relative overflow-hidden bg-gradient-to-br from-indigo-500/94 via-blue-700/95 to-indigo-900/96 text-white rounded-2xl border border-indigo-300/45 hover:from-indigo-500 hover:to-indigo-800 hover:-translate-y-0.5 p-5 flex flex-col justify-between min-h-[172px] text-left transition-all duration-200 shadow-[0_14px_30px_-10px_rgba(67,56,202,0.35)] cursor-pointer group"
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

        {/* Card 3: Active Branches (Aqua & Cerulean Sky Frosted Glass) */}
        <button
          type="button"
          onClick={() => onNavigate('site-stock')}
          className="no-glass-btn org-shimmer-btn glass-waterfall-band relative overflow-hidden bg-gradient-to-br from-sky-500/94 via-cyan-600/95 to-blue-800/96 text-white rounded-2xl border border-sky-300/45 hover:from-sky-500 hover:to-blue-700 hover:-translate-y-0.5 p-5 flex flex-col justify-between min-h-[172px] text-left transition-all duration-200 shadow-[0_14px_30px_-10px_rgba(2,132,199,0.35)] cursor-pointer group"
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
              ? 'bg-gradient-to-br from-rose-500/94 via-orange-600/95 to-amber-700/96 hover:from-rose-500 hover:to-amber-600 border-amber-300/45 shadow-[0_14px_30px_-10px_rgba(225,29,72,0.35)]'
              : 'bg-gradient-to-br from-purple-600/92 via-violet-700/94 to-slate-800/96 hover:from-purple-600 hover:to-slate-700 border-purple-300/40 shadow-[0_14px_30px_-10px_rgba(88,28,135,0.30)]'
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

      {/* Asset Service / Repair & Regional Approval Gate Strip */}
      {(pendingServiceApprovals.length > 0 || activeInServiceCount > 0 || readyToReleaseServiceCount > 0) && (
        <div className="bg-white/92 rounded-2xl border border-indigo-200/90 border-t-[3px] border-t-indigo-600 shadow-[0_12px_28px_-14px_rgba(79,70,229,0.20)] p-4 sm:p-5 space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-xl bg-indigo-50 border border-indigo-200 text-indigo-700 flex items-center justify-center shrink-0">
                <Wrench className="w-4 h-4" />
              </div>
              <div>
                <h2 className="text-sm font-extrabold text-slate-900">
                  Asset Maintenance &amp; Regional Service Approval Queue
                </h2>
                <p className="text-[11.5px] text-slate-600">
                  <strong className="text-amber-700 tabular-nums">{pendingServiceApprovals.length}</strong> Pending Regional Approval ·{' '}
                  <strong className="text-sky-700 tabular-nums">{readyToReleaseServiceCount}</strong> Ready to Release ·{' '}
                  <strong className="text-indigo-700 tabular-nums">{activeInServiceCount}</strong> Currently Out in Service / Repair
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => onNavigate('site-stock')}
                className="px-3 py-1.5 rounded-lg text-xs font-bold bg-indigo-50 hover:bg-indigo-100 text-indigo-800 border border-indigo-200 cursor-pointer"
              >
                Site Service Queues →
              </button>
              <button
                type="button"
                onClick={() => onNavigate('main-stock')}
                className="px-3 py-1.5 rounded-lg text-xs font-bold bg-slate-900 hover:bg-slate-800 text-white cursor-pointer"
              >
                HQ Service Tracker →
              </button>
            </div>
          </div>

          {pendingServiceApprovals.length > 0 && (
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-2.5 pt-2 border-t border-slate-100">
              {pendingServiceApprovals.slice(0, 6).map((req) => (
                <div
                  key={req.id}
                  className="p-3 rounded-xl bg-amber-50/70 border border-amber-200 flex items-center justify-between gap-2.5 text-xs"
                >
                  <div className="min-w-0">
                    <div className="font-bold text-slate-900 truncate">
                      {req.itemName}{' '}
                      <span className="font-mono text-indigo-700">[{req.assetId}]</span>
                    </div>
                    <div className="text-[11px] text-slate-600 truncate">
                      Sub-Site: <strong>{req.originLocationName}</strong>
                    </div>
                    <div className="text-[11px] text-slate-500 truncate">{req.faultDescription}</div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setApproveServiceRecord(req)}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-[11px] shrink-0 cursor-pointer"
                  >
                    <LockOpen className="w-3 h-3" />
                    Approve
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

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

      <SendToServiceModal
        isOpen={showSendServiceModal}
        onClose={() => setShowSendServiceModal(false)}
      />
    </div>
  );
};
