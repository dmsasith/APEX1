import React, { useState, useRef, useEffect, useMemo } from 'react';
import {
  Bell,
  AlertTriangle,
  ArrowRightLeft,
  Users2,
  ArrowUpRight,
  CheckCircle2,
  X,
} from 'lucide-react';
import { useStock } from '../../context/StockContext';
import { RibbonButton } from './RibbonButton';
import { formatNumber } from '../../utils/exportUtils';
import { isUserAllSites, getUserAssignedSiteIds } from '../../types';

interface HeaderAlertCenterProps {
  onNavigate?: (tabId: string) => void;
}

export const HeaderAlertCenter: React.FC<HeaderAlertCenterProps> = ({ onNavigate }) => {
  const {
    currentUser,
    activeItems,
    activeSites,
    stockRequests,
    getMainWarehouseStock,
    getSiteItemStock,
    allTeamsInHandStock,
    pendingRequestsCount,
  } = useStock();

  const [isOpen, setIsOpen] = useState(false);
  const popoverRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!isOpen) return;
    const handleOutside = (e: MouseEvent) => {
      if (popoverRef.current && !popoverRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    };
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setIsOpen(false);
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleEsc);
    };
  }, [isOpen]);

  const navigateTo = (tabId: string) => {
    setIsOpen(false);
    if (onNavigate) {
      onNavigate(tabId);
    } else {
      window.dispatchEvent(new CustomEvent('app-navigate', { detail: tabId }));
    }
  };

  const isAllSites = isUserAllSites(currentUser);
  const assignedSiteIds = useMemo(
    () => new Set(getUserAssignedSiteIds(currentUser, activeSites)),
    [currentUser, activeSites]
  );

  // 1. Live Pending & In-Transit Stock Requisitions visible to user
  const visiblePendingReqs = useMemo(() => {
    return stockRequests
      .filter((r) => r.status === 'Pending Approval' || r.status === 'Approved / In-Transit')
      .filter((r) => {
        if (isAllSites) return true;
        return assignedSiteIds.has(r.siteId) || (r.sourceSiteId ? assignedSiteIds.has(r.sourceSiteId) : false);
      });
  }, [stockRequests, isAllSites, assignedSiteIds]);

  const pendingReqs = useMemo(() => visiblePendingReqs.slice(0, 4), [visiblePendingReqs]);
  const scopedPendingCount = isAllSites ? pendingRequestsCount : visiblePendingReqs.length;

  // 2. Live Low-Stock Alerts visible to user
  const lowStockAlerts = useMemo(() => {
    const list: Array<{
      id: string;
      location: string;
      tab: 'main-stock' | 'site-stock';
      itemCode: string;
      itemName: string;
      balance: number;
      threshold: number;
      unit: string;
    }> = [];

    if (isAllSites) {
      for (const item of activeItems) {
        const mainStk = getMainWarehouseStock(item.id);
        if (mainStk.isLowStock && (mainStk.totalReceived > 0 || mainStk.availableBalance > 0)) {
          list.push({
            id: `main-${item.id}`,
            location: 'Central Warehouse',
            tab: 'main-stock',
            itemCode: item.itemCode,
            itemName: item.itemName,
            balance: mainStk.availableBalance,
            threshold: mainStk.threshold,
            unit: item.unit,
          });
        }
      }
    }

    const visibleSites = activeSites.filter(
      (s) => !s.isMainWarehouse && (isAllSites || assignedSiteIds.has(s.id))
    );
    for (const site of visibleSites) {
      for (const item of activeItems) {
        const siteStk = getSiteItemStock(site.id, item.id);
        if (siteStk.isLowStock && (siteStk.received > 0 || siteStk.availableBalance > 0)) {
          list.push({
            id: `${site.id}-${item.id}`,
            location: site.name,
            tab: 'site-stock',
            itemCode: item.itemCode,
            itemName: item.itemName,
            balance: siteStk.availableBalance,
            threshold: siteStk.threshold,
            unit: item.unit,
          });
        }
      }
    }

    return list;
  }, [isAllSites, activeItems, activeSites, assignedSiteIds, getMainWarehouseStock, getSiteItemStock]);

  // 3. Teams currently holding active in-hand stock/tools
  const activeCrewHolders = useMemo(() => {
    return allTeamsInHandStock
      .filter((t) => t.totalUnitsHeld > 0)
      .filter((t) => isAllSites || !t.site?.id || assignedSiteIds.has(t.site.id));
  }, [allTeamsInHandStock, isAllSites, assignedSiteIds]);

  const totalActionCount = scopedPendingCount + lowStockAlerts.length;

  return (
    <div className="relative z-40" ref={popoverRef}>
      <RibbonButton
        surface="header"
        size="sm"
        tone={totalActionCount > 0 ? 'orange' : 'theme'}
        icon={Bell}
        active={isOpen || totalActionCount > 0}
        badge={totalActionCount > 0 ? totalActionCount : undefined}
        onClick={() => setIsOpen((prev) => !prev)}
        aria-haspopup="dialog"
        aria-expanded={isOpen}
        title="Action & Alert Center — Pending Requisitions, Low-Stock Warnings & Crew Custody"
      >
        Alerts
      </RibbonButton>

      {isOpen && (
        <div
          role="dialog"
          aria-label="Workspace Action and Alert Center"
          className="absolute right-0 mt-2 w-[360px] max-w-[calc(100vw-2rem)] rounded-2xl bg-[#070f23]/[0.98] text-white border border-white/20 shadow-[0_26px_60px_-12px_rgba(2,6,18,0.9)] overflow-hidden z-[95]"
        >
          {/* Header */}
          <div className="px-4 py-3 border-b border-white/12 flex items-center justify-between gap-2 bg-white/[0.03]">
            <div className="flex items-center gap-2">
              <Bell className="w-4 h-4 text-amber-300 shrink-0" />
              <div>
                <h3 className="text-xs font-extrabold tracking-wide text-white">
                  Action &amp; Alert Center
                </h3>
                <p className="text-[10.5px] text-slate-400 tabular-nums">
                  {scopedPendingCount} active req · {lowStockAlerts.length} low stock
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setIsOpen(false)}
              className="no-glass-btn p-1 rounded-lg text-slate-400 hover:text-white hover:bg-white/10 transition cursor-pointer"
              aria-label="Close alerts"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="max-h-[420px] overflow-y-auto divide-y divide-white/10">
            {/* Section 1: Pending Requisitions */}
            <div className="p-3.5">
              <div className="flex items-center justify-between gap-2 mb-2">
                <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-amber-300">
                  <ArrowRightLeft className="w-3.5 h-3.5" />
                  <span>Active Requisitions ({scopedPendingCount})</span>
                </span>
                <button
                  type="button"
                  onClick={() => navigateTo('requests')}
                  className="no-glass-btn text-[11px] font-bold text-sky-300 hover:text-sky-200 inline-flex items-center gap-0.5 cursor-pointer"
                >
                  <span>Open</span>
                  <ArrowUpRight className="w-3 h-3" />
                </button>
              </div>

              {pendingReqs.length === 0 ? (
                <div className="flex items-center gap-2 text-xs text-slate-400 py-1.5">
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                  <span>No pending requisitions awaiting action.</span>
                </div>
              ) : (
                <div className="space-y-1.5">
                  {pendingReqs.map((req) => {
                    const siteName =
                      activeSites.find((s) => s.id === req.siteId)?.name || 'Branch Site';
                    return (
                      <button
                        key={req.id}
                        type="button"
                        onClick={() => navigateTo('requests')}
                        className="no-glass-btn w-full text-left px-2.5 py-2 rounded-xl bg-white/[0.05] hover:bg-white/[0.11] border border-white/10 transition cursor-pointer flex items-center justify-between gap-2"
                      >
                        <div className="min-w-0">
                          <div className="text-xs font-bold text-white truncate">
                            {req.requestNoteNumber} · {siteName}
                          </div>
                          <div className="text-[11px] text-slate-300 truncate mt-0.5 tabular-nums">
                            {req.status} · {req.items.length} {req.items.length === 1 ? 'item' : 'items'} · {req.requestedBy}
                          </div>
                        </div>
                        <ArrowUpRight className="w-3.5 h-3.5 text-amber-300 shrink-0" />
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Section 2: Low Stock Safety Warnings */}
            <div className="p-3.5">
              <div className="flex items-center justify-between gap-2 mb-2">
                <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-rose-300">
                  <AlertTriangle className="w-3.5 h-3.5" />
                  <span>Low Stock Warnings ({lowStockAlerts.length})</span>
                </span>
                <button
                  type="button"
                  onClick={() => navigateTo(isAllSites ? 'main-stock' : 'site-stock')}
                  className="no-glass-btn text-[11px] font-bold text-sky-300 hover:text-sky-200 inline-flex items-center gap-0.5 cursor-pointer"
                >
                  <span>Stock</span>
                  <ArrowUpRight className="w-3 h-3" />
                </button>
              </div>

              {lowStockAlerts.length === 0 ? (
                <div className="flex items-center gap-2 text-xs text-slate-400 py-1.5">
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                  <span>All monitored stock balances are above safety levels.</span>
                </div>
              ) : (
                <div className="space-y-1.5">
                  {lowStockAlerts.slice(0, 5).map((al) => (
                    <button
                      key={al.id}
                      type="button"
                      onClick={() => navigateTo(al.tab)}
                      className="no-glass-btn w-full text-left px-2.5 py-2 rounded-xl bg-rose-500/10 hover:bg-rose-500/18 border border-rose-400/25 transition cursor-pointer flex items-center justify-between gap-2"
                    >
                      <div className="min-w-0">
                        <div className="text-xs font-bold text-white truncate">
                          {al.itemName}
                        </div>
                        <div className="text-[11px] text-rose-200/85 truncate mt-0.5">
                          {al.location} · <span className="font-mono">{al.itemCode}</span>
                        </div>
                      </div>
                      <div className="text-right shrink-0 font-mono tabular-nums">
                        <div className="text-xs font-extrabold text-rose-300">
                          {formatNumber(al.balance)} {al.unit}
                        </div>
                        <div className="text-[10px] text-slate-400">
                          Min {formatNumber(al.threshold)}
                        </div>
                      </div>
                    </button>
                  ))}
                  {lowStockAlerts.length > 5 && (
                    <button
                      type="button"
                      onClick={() => navigateTo('dashboard')}
                      className="no-glass-btn w-full py-1.5 text-center text-[11px] font-bold text-amber-300 hover:text-amber-200 cursor-pointer"
                    >
                      View all {lowStockAlerts.length} low-stock alerts on Dashboard →
                    </button>
                  )}
                </div>
              )}
            </div>

            {/* Section 3: Field Crew In-Hand Summary */}
            <div className="p-3.5 bg-white/[0.02]">
              <button
                type="button"
                onClick={() => navigateTo('team-stock')}
                className="no-glass-btn w-full flex items-center justify-between gap-3 px-2.5 py-2 rounded-xl hover:bg-white/[0.08] transition cursor-pointer text-left"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="w-8 h-8 rounded-lg bg-sky-500/18 border border-sky-400/30 text-sky-300 flex items-center justify-center shrink-0">
                    <Users2 className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <div className="text-xs font-bold text-white">Field Crew Custody Ledger</div>
                    <div className="text-[11px] text-slate-300 tabular-nums truncate">
                      {activeCrewHolders.length}{' '}
                      {activeCrewHolders.length === 1 ? 'crew currently holds' : 'crews currently hold'} active stock
                    </div>
                  </div>
                </div>
                <ArrowUpRight className="w-4 h-4 text-sky-300 shrink-0" />
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
