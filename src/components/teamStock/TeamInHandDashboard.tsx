import React, { useState, useMemo, useEffect, useRef } from 'react';
import {
  Users2,
  Printer,
  Search,
  ChevronDown,
  ChevronRight,
  Package,
  Layers,
  FileSpreadsheet,
  AlertTriangle,
  Clock,
  RotateCcw,
  CheckCircle2,
  MapPin,
  Download,
  Building2,
  Check,
  Sparkles,
  PenTool,
} from 'lucide-react';
import { useStock } from '../../context/StockContext';
import { formatNumber, formatDate, exportToCsv } from '../../utils/exportUtils';
import { printHtmlElement, downloadElementAsPdf } from '../../utils/printUtils';
import { resolveSignerInfo } from '../../utils/signatureUtils';
import {
  TeamInHandSummary,
  Site,
  isUserAllSites,
  getUserAssignedSiteIds,
  getUserSupervisedSites,
  isCentralOrAllSiteAdmin,
  isSubSite,
  getParentSite,
} from '../../types';
import { PrintableDocumentModal } from '../common/PrintableDocumentModal';
import { getTemporaryAssignmentBadgeLabel } from '../../utils/teamAssignmentUtils';
import { TablePaginationBar, usePagination, DEFAULT_PAGE_SIZE } from '../common/TablePaginationBar';
import { SplitActionButton } from '../common/SplitActionButton';

export const TeamInHandDashboard: React.FC = () => {
  const {
    activeSites,
    teams,
    allTeamsInHandStock,
    currentUser,
    config,
    activeTemplate,
    digitalSignatures,
  } = useStock();

  const [offDigitalSignature, setOffDigitalSignature] = useState<boolean>(
    Boolean(config?.offDigitalSignature)
  );
  useEffect(() => {
    setOffDigitalSignature(Boolean(config?.offDigitalSignature));
  }, [config?.offDigitalSignature]);

  // Identify sites directly assigned to or supervised by the logged-in user
  const userLinkedSiteIds = useMemo(() => {
    if (!currentUser) return [] as string[];
    const ids = new Set<string>();

    if (Array.isArray(currentUser.siteIds)) {
      currentUser.siteIds.forEach((id) => {
        if (id && id !== 'all' && id !== 'unassigned') ids.add(id);
      });
    }
    if (currentUser.siteId && currentUser.siteId !== 'all' && currentUser.siteId !== 'unassigned') {
      ids.add(currentUser.siteId);
    }

    const supervised = getUserSupervisedSites(currentUser, activeSites);
    // Prefer operational branches/sub-sites first before main warehouse when user is also HQ supervisor
    supervised
      .filter((s) => !s.isMainWarehouse)
      .forEach((s) => ids.add(s.id));
    supervised
      .filter((s) => s.isMainWarehouse)
      .forEach((s) => ids.add(s.id));

    const assignedHelperIds = getUserAssignedSiteIds(currentUser, activeSites).filter(
      (id) => id && id !== 'all' && id !== 'unassigned'
    );
    assignedHelperIds.forEach((id) => ids.add(id));

    // Include sub-sites whose parent regional branch belongs to the user
    activeSites.forEach((s) => {
      if (!s.isMainWarehouse && s.parentSiteId && ids.has(s.parentSiteId)) {
        ids.add(s.id);
      }
    });

    return Array.from(ids).filter((id) => activeSites.some((s) => s.id === id));
  }, [currentUser, activeSites]);

  const hasAllSitesAccess = useMemo(() => {
    if (!currentUser) return true;
    return isCentralOrAllSiteAdmin(currentUser.role) || isUserAllSites(currentUser);
  }, [currentUser]);

  // Order sites so the logged-in user's assigned operational site(s) always appear first ("mulatama")
  const orderedSelectableSites = useMemo(() => {
    const linkedSet = new Set(userLinkedSiteIds);
    const baseSites = hasAllSitesAccess
      ? activeSites
      : activeSites.filter((s) => linkedSet.has(s.id));
    const effectiveList = baseSites.length > 0 ? baseSites : activeSites;

    return [...effectiveList].sort((a, b) => {
      const aLinked = linkedSet.has(a.id) && !a.isMainWarehouse ? 2 : linkedSet.has(a.id) ? 1 : 0;
      const bLinked = linkedSet.has(b.id) && !b.isMainWarehouse ? 2 : linkedSet.has(b.id) ? 1 : 0;
      if (aLinked !== bLinked) return bLinked - aLinked;
      if (Boolean(a.isMainWarehouse) !== Boolean(b.isMainWarehouse)) {
        return a.isMainWarehouse ? 1 : -1;
      }
      return a.name.localeCompare(b.name);
    });
  }, [activeSites, userLinkedSiteIds, hasAllSitesAccess]);

  // Resolve the default site ID to pre-select for the logged-in user
  const defaultUserSiteId = useMemo(() => {
    // 1. Operational site (Regional Branch or Sub-Site) linked to currentUser
    const primaryOperationalId = userLinkedSiteIds.find((id) => {
      const siteObj = activeSites.find((s) => s.id === id);
      return Boolean(siteObj && !siteObj.isMainWarehouse);
    });
    if (primaryOperationalId) return primaryOperationalId;

    // 2. Any linked site (e.g. Main Warehouse if explicitly assigned)
    if (userLinkedSiteIds.length > 0) return userLinkedSiteIds[0];

    // 3. If user is restricted to specific sites, pick their first accessible site
    if (!hasAllSitesAccess && orderedSelectableSites.length > 0) {
      return orderedSelectableSites[0].id;
    }

    return 'all';
  }, [userLinkedSiteIds, activeSites, hasAllSitesAccess, orderedSelectableSites]);

  const [siteFilter, setSiteFilter] = useState<string>(() => defaultUserSiteId);
  const [searchQuery, setSearchQuery] = useState('');
  const [expandedTeamId, setExpandedTeamId] = useState<string | null>(null);
  const [printDoc, setPrintDoc] = useState<TeamInHandSummary | null>(null);
  const [isSiteDropdownOpen, setIsSiteDropdownOpen] = useState(false);
  const [expandedRegionId, setExpandedRegionId] = useState<string | null>(null);
  const siteDropdownRef = useRef<HTMLDivElement>(null);

  // Organize accessible sites cleanly into Regions -> child Sub-Sites, orphan Sub-Sites, and Central Warehouse
  const hierarchicalSites = useMemo(() => {
    const linkedSet = new Set(userLinkedSiteIds);
    const regions = orderedSelectableSites.filter((s) => !s.isMainWarehouse && !isSubSite(s));
    const subSites = orderedSelectableSites.filter((s) => !s.isMainWarehouse && isSubSite(s));
    const warehouses = orderedSelectableSites.filter((s) => s.isMainWarehouse);

    const regionIdSet = new Set(regions.map((r) => r.id));

    const regionGroups = regions
      .map((region) => {
        const children = subSites
          .filter((sub) => sub.parentSiteId === region.id)
          .sort((a, b) => {
            const aLinked = linkedSet.has(a.id) ? 1 : 0;
            const bLinked = linkedSet.has(b.id) ? 1 : 0;
            if (aLinked !== bLinked) return bLinked - aLinked;
            return a.name.localeCompare(b.name);
          });
        const containsUserSite =
          linkedSet.has(region.id) || children.some((c) => linkedSet.has(c.id));
        return { region, subSites: children, containsUserSite };
      })
      .sort((a, b) => {
        if (a.containsUserSite !== b.containsUserSite) return a.containsUserSite ? -1 : 1;
        return a.region.name.localeCompare(b.region.name);
      });

    // Sub-sites whose parent region is not in the user's selectable scope (e.g., sub-site-only manager)
    const orphanSubSites = subSites
      .filter((sub) => !sub.parentSiteId || !regionIdSet.has(sub.parentSiteId))
      .sort((a, b) => a.name.localeCompare(b.name));

    return {
      regionGroups,
      orphanSubSites,
      warehouses,
      totalSubSitesCount: subSites.length,
    };
  }, [orderedSelectableSites, userLinkedSiteIds]);

  // Sync default site selection whenever the logged-in user changes
  useEffect(() => {
    setSiteFilter(defaultUserSiteId);
  }, [currentUser?.id, defaultUserSiteId]);

  // Auto-expand the parent region when opening the site dropdown if a sub-site or expandable region is selected
  useEffect(() => {
    if (!isSiteDropdownOpen) return;
    if (siteFilter === 'all') return;
    const current = activeSites.find((s) => s.id === siteFilter);
    if (!current) return;
    if (isSubSite(current) && current.parentSiteId) {
      setExpandedRegionId(current.parentSiteId);
    } else {
      const group = hierarchicalSites.regionGroups.find((g) => g.region.id === current.id);
      if (group && group.subSites.length > 0) {
        setExpandedRegionId(group.region.id);
      }
    }
  }, [isSiteDropdownOpen, siteFilter, activeSites, hierarchicalSites.regionGroups]);

  // Close custom site dropdown on outside click or Escape
  useEffect(() => {
    if (!isSiteDropdownOpen) return;
    const handleClickOutside = (e: MouseEvent) => {
      if (siteDropdownRef.current && !siteDropdownRef.current.contains(e.target as Node)) {
        setIsSiteDropdownOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setIsSiteDropdownOpen(false);
    };
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isSiteDropdownOpen]);

  // Count crews per site (either currently assigned or holding stock to return for that site)
  const crewCountBySiteId = useMemo(() => {
    const map = new Map<string, number>();
    allTeamsInHandStock.forEach((summary) => {
      const prevReturnGroups = summary.previousSitesStockToReturn || [];
      const siteIdsForTeam = new Set<string>([
        summary.site.id,
        ...prevReturnGroups.map((g) => g.siteId),
      ]);
      siteIdsForTeam.forEach((sId) => {
        map.set(sId, (map.get(sId) || 0) + 1);
      });
    });
    return map;
  }, [allTeamsInHandStock]);

  const selectedSiteObj = useMemo(
    () => (siteFilter === 'all' ? null : activeSites.find((s) => s.id === siteFilter) || null),
    [siteFilter, activeSites]
  );

  const isSelectedSiteUserAssigned = useMemo(
    () => Boolean(selectedSiteObj && userLinkedSiteIds.includes(selectedSiteObj.id)),
    [selectedSiteObj, userLinkedSiteIds]
  );

  const getSiteTierLabel = (site: Site): string => {
    if (site.isMainWarehouse) return 'Central Warehouse';
    if (isSubSite(site)) return 'Sub-Site';
    return 'Regional Branch';
  };

  // Filtered summaries (includes teams currently assigned to siteFilter OR transferred teams holding "Stock to Return" for siteFilter)
  const filteredSummaries = allTeamsInHandStock.filter((summary) => {
    const prevReturnGroups = summary.previousSitesStockToReturn || [];
    const matchesSite =
      siteFilter === 'all'
        ? hasAllSitesAccess ||
          userLinkedSiteIds.length === 0 ||
          userLinkedSiteIds.includes(summary.site.id) ||
          prevReturnGroups.some((g) => userLinkedSiteIds.includes(g.siteId))
        : summary.site.id === siteFilter ||
          prevReturnGroups.some((g) => g.siteId === siteFilter);

    const q = searchQuery.toLowerCase();
    const matchesSearch =
      summary.team.teamName.toLowerCase().includes(q) ||
      summary.team.teamLeaderName.toLowerCase().includes(q) ||
      summary.site.name.toLowerCase().includes(q) ||
      summary.items.some(
        (i) => i.itemCode.toLowerCase().includes(q) || i.itemName.toLowerCase().includes(q)
      ) ||
      prevReturnGroups.some(
        (g) =>
          g.siteName.toLowerCase().includes(q) ||
          g.sectionLabel.toLowerCase().includes(q) ||
          g.items.some((i) => i.itemCode.toLowerCase().includes(q) || i.itemName.toLowerCase().includes(q))
      );
    return matchesSite && matchesSearch;
  });

  const teamsPagination = usePagination(
    filteredSummaries,
    DEFAULT_PAGE_SIZE,
    `${siteFilter}|${searchQuery}`
  );

  // KPI calculations (reflecting the currently selected site filter)
  const totalAssignedCurrentSites = filteredSummaries.reduce(
    (sum, t) => sum + t.items.reduce((iSum, item) => iSum + item.totalIssued, 0),
    0
  );
  const totalReturnedCurrentSites = filteredSummaries.reduce(
    (sum, t) => sum + t.items.reduce((iSum, item) => iSum + item.totalReturned, 0),
    0
  );
  const totalUsableInHandCurrentSites = filteredSummaries.reduce(
    (sum, t) => sum + t.totalUnitsHeld,
    0
  );
  const totalStockToReturnPreviousSites = filteredSummaries.reduce(
    (sum, t) => sum + (t.totalUnitsToReturnFromPreviousSites || 0),
    0
  );

  // Excel/CSV Export (strictly separates current site usable stock from "Stock to Return - [Previous Site Name]")
  const handleExportCsv = () => {
    const rows: Record<string, unknown>[] = [];
    filteredSummaries.forEach((summary) => {
      const prevGroups = summary.previousSitesStockToReturn || [];

      // 1. Export any "Stock to Return - [Previous Site Name]" rows first, clearly attributed to that previous site
      prevGroups.forEach((group) => {
        group.items.forEach((item) => {
          rows.push({
            'Custody Classification': `Stock to Return - ${group.siteName}`,
            'Stock Owner Site Branch': group.siteName,
            'Current Team Assigned Site': summary.site.name,
            'Team Name': summary.team.teamName,
            'Team Leader': summary.team.teamLeaderName,
            'Item Code': item.itemCode,
            'Item Description': item.itemName,
            Unit: item.unit,
            'Total Assigned at Site': item.totalIssued,
            'Used in Projects at Site': item.totalUsedInProjects || 0,
            'Wastage at Site': item.totalWastageInProjects || 0,
            'Total Returned to Site': item.totalReturned,
            'Site Balance (Action Required)': `${item.currentInHand} (Stock to Return - ${group.siteName})`,
            'Last Issued Date': formatDate(item.lastIssuedDate),
          });
        });
      });

      // 2. Export Current Assigned Site Stock under the current site's name
      if (summary.items.length === 0 && prevGroups.length === 0) {
        rows.push({
          'Custody Classification': `Active Site Stock - ${summary.site.name}`,
          'Stock Owner Site Branch': summary.site.name,
          'Current Team Assigned Site': summary.site.name,
          'Team Name': summary.team.teamName,
          'Team Leader': summary.team.teamLeaderName,
          'Item Code': 'NONE',
          'Item Description': `No materials currently held under ${summary.site.name}`,
          Unit: '—',
          'Total Assigned at Site': 0,
          'Used in Projects at Site': 0,
          'Wastage at Site': 0,
          'Total Returned to Site': 0,
          'Site Balance (Action Required)': 0,
          'Last Issued Date': '—',
        });
      } else {
        summary.items.forEach((item) => {
          rows.push({
            'Custody Classification': `Active Site Stock - ${summary.site.name} (Usable only at ${summary.site.name})`,
            'Stock Owner Site Branch': summary.site.name,
            'Current Team Assigned Site': summary.site.name,
            'Team Name': summary.team.teamName,
            'Team Leader': summary.team.teamLeaderName,
            'Item Code': item.itemCode,
            'Item Description': item.itemName,
            Unit: item.unit,
            'Total Assigned at Site': item.totalIssued,
            'Used in Projects at Site': item.totalUsedInProjects || 0,
            'Wastage at Site': item.totalWastageInProjects || 0,
            'Total Returned to Site': item.totalReturned,
            'Site Balance (Action Required)': `${item.currentInHand} (Usable at ${summary.site.name})`,
            'Last Issued Date': formatDate(item.lastIssuedDate),
          });
        });
      }
    });

    exportToCsv('All_Teams_Site_Separated_In_Hand_Stock_Report', rows);
  };

  // Print All Report
  const handlePrintAll = async () => {
    await printHtmlElement('team-in-hand-printable-area', 'All_Teams_In_Hand_Stock_Report');
  };

  const handleDownloadPdfAll = async () => {
    await downloadElementAsPdf('team-in-hand-printable-area', 'All_Teams_In_Hand_Stock_Report');
  };

  return (
    <div id="team-in-hand-printable-area" className="space-y-6">
      {/* Header */}
      <div className="relative bg-gradient-to-r from-slate-900 via-emerald-950 to-slate-900 text-white rounded-2xl p-6 sm:p-7 border border-slate-800 shadow-sm overflow-hidden">
        <div className="absolute top-0 right-0 -mt-8 -mr-8 w-64 h-64 rounded-full bg-emerald-500/10 blur-3xl pointer-events-none" />
        <div className="absolute bottom-0 left-1/3 -mb-8 w-64 h-64 rounded-full bg-indigo-500/10 blur-3xl pointer-events-none" />

        <div className="relative z-10 flex flex-col 2xl:flex-row items-start 2xl:items-center justify-between gap-5">
          <div className="space-y-1.5 min-w-0 max-w-2xl">
            <div className="inline-flex flex-wrap items-center gap-x-2 gap-y-0.5 px-3 py-1 rounded-full bg-emerald-500/15 text-emerald-300 border border-emerald-500/30 text-[11px] font-bold tracking-wider uppercase max-w-full">
              <span>Field Logistics Audit</span>
              <span aria-hidden="true" className="text-emerald-400/50">·</span>
              <span className="text-emerald-200">Site-Isolated Team Custody</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight">
              Team In-Hand Stock Dashboard
            </h1>
            <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
              Site-isolated material custody across all field crews. Transferred teams display unreturned items from their previous site separately under <strong>&ldquo;Stock to Return - [Site Name]&rdquo;</strong>, while newly assigned site stock is listed under the new site&apos;s name and usable only on that site.
            </p>
          </div>

          {/* Global Export & Print Buttons */}
          <div className="no-print split-pill-toolbar 2xl:w-auto 2xl:justify-end">
            <label
              className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-full border text-xs font-bold cursor-pointer select-none transition-colors ${
                offDigitalSignature
                  ? 'bg-rose-500/20 border-rose-400 text-rose-200'
                  : 'bg-white/10 hover:bg-white/20 border-white/20 text-slate-200'
              }`}
              title="Hide digital signatures on Print & PDF and leave blank hand-sign space"
            >
              <input
                type="checkbox"
                checked={offDigitalSignature}
                onChange={(e) => setOffDigitalSignature(e.target.checked)}
                className="rounded border-slate-400 text-rose-500 focus:ring-rose-500"
              />
              <PenTool className="w-3.5 h-3.5 shrink-0" />
              <span>Off Digital Signature</span>
            </label>
            <SplitActionButton
              tone="ice"
              icon={FileSpreadsheet}
              onClick={handleExportCsv}
            >
              Export to Excel / CSV
            </SplitActionButton>
            <SplitActionButton
              tone="emerald"
              icon={Printer}
              onClick={handlePrintAll}
            >
              Print Report
            </SplitActionButton>
            <SplitActionButton
              tone="lime"
              icon={Download}
              onClick={handleDownloadPdfAll}
            >
              Download PDF
            </SplitActionButton>
          </div>
        </div>
      </div>

      {/* Aggregate KPI Grid (Strictly Separated: Current Site Usable vs. Stock to Return to Previous Sites) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="relative overflow-hidden bg-gradient-to-br from-white via-slate-50/50 to-slate-100/40 rounded-2xl border border-slate-200/90 shadow-md shadow-slate-900/5 p-4 sm:p-5">
          <div className="flex items-center justify-between text-slate-500 mb-1">
            <span className="text-xs font-bold text-slate-700">Assigned at Current Sites</span>
            <div className="w-8 h-8 rounded-xl bg-slate-900/10 border border-slate-900/20 text-slate-700 flex items-center justify-center">
              <Package className="w-4 h-4" />
            </div>
          </div>
          <div className="text-2xl sm:text-3xl font-extrabold font-mono text-slate-900 tabular-nums">
            {formatNumber(totalAssignedCurrentSites)}
          </div>
          <div className="text-[11px] text-slate-500 mt-1">Dispatched under current assigned sites</div>
        </div>

        <div className="relative overflow-hidden bg-gradient-to-br from-white via-slate-50/50 to-emerald-50/40 rounded-2xl border border-slate-200/90 shadow-md shadow-emerald-500/5 p-4 sm:p-5">
          <div className="flex items-center justify-between text-slate-500 mb-1">
            <span className="text-xs font-bold text-slate-700">Returned at Current Sites</span>
            <div className="w-8 h-8 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-600 flex items-center justify-center">
              <Users2 className="w-4 h-4" />
            </div>
          </div>
          <div className="text-2xl sm:text-3xl font-extrabold font-mono text-emerald-700 tabular-nums">
            {formatNumber(totalReturnedCurrentSites)}
          </div>
          <div className="text-[11px] text-slate-500 mt-1">Recovered via Return Vouchers</div>
        </div>

        <div className="relative overflow-hidden bg-gradient-to-br from-white via-blue-50/30 to-blue-100/30 rounded-2xl border border-blue-300/80 shadow-md shadow-blue-500/10 p-4 sm:p-5">
          <div className="flex items-center justify-between text-blue-800 mb-1">
            <span className="text-xs font-black uppercase tracking-wider">Active Site Usable In-Hand</span>
            <div className="w-8 h-8 rounded-xl bg-blue-500/15 border border-blue-500/30 text-blue-600 flex items-center justify-center">
              <Layers className="w-4 h-4" />
            </div>
          </div>
          <div className="text-2xl sm:text-3xl font-black font-mono text-blue-700 tabular-nums">
            {formatNumber(totalUsableInHandCurrentSites)}
          </div>
          <div className="text-[11px] text-slate-600 mt-1">
            Usable on current sites across <strong className="text-slate-900 font-mono">{filteredSummaries.length}</strong> crews
          </div>
        </div>

        <div className="relative overflow-hidden bg-gradient-to-br from-amber-50/80 via-white to-rose-50/50 rounded-2xl border-2 border-amber-400/80 shadow-md shadow-amber-500/10 p-4 sm:p-5">
          <div className="flex items-center justify-between text-amber-900 mb-1">
            <span className="text-xs font-black uppercase tracking-wider">Stock to Return (Prev. Sites)</span>
            <div className="w-8 h-8 rounded-xl bg-amber-500/20 border border-amber-500/40 text-amber-700 flex items-center justify-center">
              <RotateCcw className="w-4 h-4" />
            </div>
          </div>
          <div className="text-2xl sm:text-3xl font-black font-mono text-amber-800 tabular-nums">
            {formatNumber(totalStockToReturnPreviousSites)}
          </div>
          <div className="text-[11px] text-amber-900/80 font-medium mt-1">
            Must be returned to previous sites (not mixed with new site)
          </div>
        </div>
      </div>

      {/* Filter & Site Selection Toolbar */}
      <div className="no-print bg-white p-3.5 sm:p-4 rounded-2xl border border-slate-200/90 shadow-xs flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-3.5">
        <div className="relative w-full lg:w-96 min-w-[240px]">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            placeholder="Filter by team, leader, site, or item..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full pl-10 pr-8 py-2.5 bg-slate-50 hover:bg-white focus:bg-white border border-slate-200 focus:border-slate-900 focus:ring-2 focus:ring-slate-900/10 rounded-xl text-xs sm:text-sm font-semibold text-slate-900 placeholder:text-slate-400 transition-all shadow-2xs focus:outline-none"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 p-0.5 rounded-full hover:bg-slate-200 text-xs font-bold cursor-pointer"
              title="Clear Search"
            >
              ✕
            </button>
          )}
        </div>

        {/* Select Site Dropdown Control */}
        <div className="flex flex-col sm:flex-row sm:items-center gap-2.5 sm:gap-3" ref={siteDropdownRef}>
          <div className="flex items-center gap-2 shrink-0">
            <div className="w-7 h-7 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-700 flex items-center justify-center shadow-2xs">
              <MapPin className="w-3.5 h-3.5" />
            </div>
            <div className="flex flex-col">
              <span className="text-[11px] font-extrabold uppercase tracking-wider text-slate-700 leading-tight">
                Select Site
              </span>
              <span className="text-[10px] text-slate-500 font-medium leading-tight">
                {isSelectedSiteUserAssigned ? 'Your Assigned Site Active' : 'Operational Site Filter'}
              </span>
            </div>
          </div>

          <div className="relative min-w-[260px] sm:min-w-[310px]">
            <button
              type="button"
              onClick={() => setIsSiteDropdownOpen((prev) => !prev)}
              className={`w-full flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-xl border text-left transition-all cursor-pointer shadow-2xs ${
                isSiteDropdownOpen
                  ? 'bg-white border-emerald-600 ring-2 ring-emerald-500/15'
                  : selectedSiteObj
                  ? 'bg-gradient-to-r from-emerald-50/70 via-white to-white border-emerald-300 hover:border-emerald-500'
                  : 'bg-slate-50/80 hover:bg-white border-slate-200 hover:border-slate-300'
              }`}
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <div
                  className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 font-bold text-xs ${
                    selectedSiteObj
                      ? 'bg-emerald-600 text-white shadow-2xs'
                      : 'bg-slate-200 text-slate-700'
                  }`}
                >
                  <Building2 className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <span className="font-extrabold text-xs sm:text-sm text-slate-900 truncate">
                      {selectedSiteObj ? selectedSiteObj.name : 'All Operational Sites'}
                    </span>
                    {isSelectedSiteUserAssigned && (
                      <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-md bg-emerald-100 text-emerald-800 border border-emerald-300 text-[9px] font-extrabold uppercase tracking-wide shrink-0">
                        <Sparkles className="w-2.5 h-2.5 text-emerald-600" />
                        My Site
                      </span>
                    )}
                  </div>
                  <div className="text-[10px] text-slate-500 font-medium truncate">
                    {selectedSiteObj
                      ? (() => {
                          const parentRegion = isSubSite(selectedSiteObj)
                            ? getParentSite(selectedSiteObj, activeSites)
                            : undefined;
                          const tierText = parentRegion
                            ? `Sub-Site of ${parentRegion.name}`
                            : getSiteTierLabel(selectedSiteObj);
                          const crewTotal = crewCountBySiteId.get(selectedSiteObj.id) || 0;
                          return `${tierText}${
                            selectedSiteObj.location ? ` · ${selectedSiteObj.location}` : ''
                          } · ${crewTotal} crew${crewTotal !== 1 ? 's' : ''}`;
                        })()
                      : `Showing ${filteredSummaries.length} field crews across ${orderedSelectableSites.length} sites`}
                  </div>
                </div>
              </div>

              <ChevronDown
                className={`w-4 h-4 text-slate-500 shrink-0 transition-transform duration-150 ${
                  isSiteDropdownOpen ? 'rotate-180 text-emerald-700' : ''
                }`}
              />
            </button>

            {isSiteDropdownOpen && (
              <div className="absolute right-0 mt-2 w-full sm:w-[390px] bg-white rounded-2xl border border-slate-200 shadow-2xl shadow-slate-900/15 z-50 overflow-hidden animate-in fade-in zoom-in-95 duration-100">
                {/* Dropdown Header */}
                <div className="px-3.5 py-2.5 bg-slate-900 text-white flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Building2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                    <span className="text-[11px] font-extrabold uppercase tracking-wider text-emerald-300">
                      Select Region / Sub-Site
                    </span>
                  </div>
                  <span className="text-[10px] font-mono text-slate-300">
                    {hierarchicalSites.regionGroups.length} Region{hierarchicalSites.regionGroups.length !== 1 ? 's' : ''}
                    {hierarchicalSites.totalSubSitesCount > 0
                      ? ` · ${hierarchicalSites.totalSubSitesCount} Sub`
                      : ''}
                  </span>
                </div>

                <div className="max-h-[400px] overflow-y-auto p-2 space-y-1.5">
                  {/* Quick All Operational Sites Option */}
                  {(hasAllSitesAccess || orderedSelectableSites.length > 1) && (
                    <button
                      type="button"
                      onClick={() => {
                        setSiteFilter('all');
                        setIsSiteDropdownOpen(false);
                      }}
                      className={`w-full flex items-center justify-between gap-2.5 px-3 py-2 rounded-xl border text-left transition-colors cursor-pointer ${
                        siteFilter === 'all'
                          ? 'bg-emerald-50/90 border-emerald-300 text-emerald-950 font-bold'
                          : 'bg-slate-50/70 hover:bg-slate-100/80 border-slate-200/80 text-slate-700'
                      }`}
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <div
                          className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 ${
                            siteFilter === 'all'
                              ? 'bg-emerald-600 text-white'
                              : 'bg-white text-slate-600 border border-slate-200'
                          }`}
                        >
                          <Layers className="w-3.5 h-3.5" />
                        </div>
                        <div className="min-w-0">
                          <div className="text-xs font-extrabold text-slate-900">
                            {hasAllSitesAccess ? 'All Operational Sites' : 'All My Assigned Sites'}
                          </div>
                          <div className="text-[10px] text-slate-500">
                            Combined custody across all {orderedSelectableSites.length} sites
                          </div>
                        </div>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <span className="px-2 py-0.5 rounded-md text-[10px] font-mono font-bold bg-white text-slate-700 border border-slate-200">
                          {allTeamsInHandStock.length} crews
                        </span>
                        {siteFilter === 'all' && <Check className="w-4 h-4 text-emerald-600 shrink-0" />}
                      </div>
                    </button>
                  )}

                  {/* Regional Branches Section with Expandable Sub-Sites */}
                  {hierarchicalSites.regionGroups.length > 0 && (
                    <div className="pt-1 space-y-1.5">
                      <div className="px-2 flex items-center justify-between">
                        <span className="text-[10px] font-extrabold uppercase tracking-wider text-slate-400">
                          Regional Branches
                        </span>
                        {hierarchicalSites.totalSubSitesCount > 0 && (
                          <span className="text-[10px] text-slate-400 font-medium">
                            Click region to view sub-sites
                          </span>
                        )}
                      </div>

                      {hierarchicalSites.regionGroups.map(({ region, subSites }) => {
                        const hasSubSites = subSites.length > 0;
                        const isRegionExpanded = expandedRegionId === region.id;
                        const isRegionSelected = siteFilter === region.id;
                        const hasSelectedSub = subSites.some((sub) => sub.id === siteFilter);
                        const isRegionUserSite = userLinkedSiteIds.includes(region.id);
                        const regionCrews = crewCountBySiteId.get(region.id) || 0;
                        const totalGroupCrews =
                          regionCrews +
                          subSites.reduce((acc, sub) => acc + (crewCountBySiteId.get(sub.id) || 0), 0);

                        return (
                          <div
                            key={region.id}
                            className={`rounded-xl border transition-all overflow-hidden ${
                              isRegionExpanded || isRegionSelected || hasSelectedSub
                                ? 'border-emerald-300/90 bg-emerald-50/25 shadow-2xs'
                                : 'border-slate-200/80 bg-white hover:border-slate-300'
                            }`}
                          >
                            {/* Region Header Row */}
                            <button
                              type="button"
                              onClick={() => {
                                if (hasSubSites) {
                                  setExpandedRegionId((prev) =>
                                    prev === region.id ? null : region.id
                                  );
                                } else {
                                  setSiteFilter(region.id);
                                  setIsSiteDropdownOpen(false);
                                }
                              }}
                              className={`w-full flex items-center justify-between gap-2.5 px-3 py-2.5 text-left transition-colors cursor-pointer ${
                                isRegionSelected
                                  ? 'bg-emerald-50/90 text-emerald-950'
                                  : isRegionExpanded
                                  ? 'bg-slate-50/90 text-slate-900'
                                  : 'hover:bg-slate-50/80 text-slate-800'
                              }`}
                            >
                              <div className="flex items-start gap-2.5 min-w-0">
                                <div
                                  className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 mt-0.5 ${
                                    isRegionSelected || hasSelectedSub
                                      ? 'bg-emerald-600 text-white shadow-2xs'
                                      : isRegionUserSite
                                      ? 'bg-emerald-100 text-emerald-700 border border-emerald-200'
                                      : 'bg-blue-50 text-blue-700 border border-blue-200/80'
                                  }`}
                                >
                                  <Building2 className="w-3.5 h-3.5" />
                                </div>
                                <div className="min-w-0">
                                  <div className="flex items-center gap-1.5 flex-wrap">
                                    <span className="text-xs sm:text-[13px] font-extrabold text-slate-900 truncate">
                                      {region.name}
                                    </span>
                                    {isRegionUserSite && (
                                      <span className="inline-flex items-center px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-800 border border-emerald-300 text-[9px] font-extrabold uppercase">
                                        Your Site
                                      </span>
                                    )}
                                  </div>
                                  <div className="flex items-center gap-1.5 text-[10px] text-slate-500 mt-0.5">
                                    <span className="font-bold text-blue-700">Regional Branch</span>
                                    {region.location && (
                                      <>
                                        <span>·</span>
                                        <span className="truncate">{region.location}</span>
                                      </>
                                    )}
                                  </div>
                                </div>
                              </div>

                              <div className="flex items-center gap-1.5 shrink-0">
                                {hasSubSites ? (
                                  <>
                                    <span
                                      className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-bold border ${
                                        isRegionExpanded || hasSelectedSub
                                          ? 'bg-sky-100 text-sky-800 border-sky-300'
                                          : 'bg-sky-50 text-sky-700 border-sky-200'
                                      }`}
                                    >
                                      <span>
                                        {subSites.length} Sub-Site{subSites.length !== 1 ? 's' : ''}
                                      </span>
                                      <ChevronDown
                                        className={`w-3 h-3 transition-transform duration-150 ${
                                          isRegionExpanded ? 'rotate-180' : ''
                                        }`}
                                      />
                                    </span>
                                    <span
                                      className={`px-1.5 py-0.5 rounded-md text-[10px] font-mono font-bold border ${
                                        totalGroupCrews > 0
                                          ? 'bg-blue-50 text-blue-800 border-blue-200'
                                          : 'bg-slate-50 text-slate-400 border-slate-200'
                                      }`}
                                      title="Total crews across region & sub-sites"
                                    >
                                      {totalGroupCrews}
                                    </span>
                                  </>
                                ) : (
                                  <>
                                    <span
                                      className={`px-2 py-0.5 rounded-md text-[10px] font-mono font-bold border ${
                                        regionCrews > 0
                                          ? 'bg-blue-50 text-blue-800 border-blue-200'
                                          : 'bg-slate-50 text-slate-400 border-slate-200'
                                      }`}
                                    >
                                      {regionCrews} crew{regionCrews !== 1 ? 's' : ''}
                                    </span>
                                    {isRegionSelected && (
                                      <Check className="w-4 h-4 text-emerald-600 shrink-0" />
                                    )}
                                  </>
                                )}
                              </div>
                            </button>

                            {/* Expandable Region + Child Sub-Sites Tree Drawer */}
                            {hasSubSites && isRegionExpanded && (
                              <div className="bg-slate-50/80 border-t border-slate-200/80 px-2.5 py-2 space-y-1">
                                {/* Option 1: Select the Regional Branch Itself */}
                                <button
                                  type="button"
                                  onClick={() => {
                                    setSiteFilter(region.id);
                                    setIsSiteDropdownOpen(false);
                                  }}
                                  className={`w-full flex items-center justify-between gap-2 px-2.5 py-2 rounded-lg border text-left transition-colors cursor-pointer ${
                                    isRegionSelected
                                      ? 'bg-emerald-600 text-white border-emerald-700 shadow-2xs'
                                      : 'bg-white hover:bg-blue-50/70 text-slate-800 border-slate-200/90'
                                  }`}
                                >
                                  <div className="flex items-center gap-2 min-w-0">
                                    <MapPin
                                      className={`w-3.5 h-3.5 shrink-0 ${
                                        isRegionSelected ? 'text-emerald-100' : 'text-blue-600'
                                      }`}
                                    />
                                    <div className="min-w-0">
                                      <div
                                        className={`text-xs font-extrabold truncate ${
                                          isRegionSelected ? 'text-white' : 'text-slate-900'
                                        }`}
                                      >
                                        {region.name} (Main Region)
                                      </div>
                                      <div
                                        className={`text-[10px] truncate ${
                                          isRegionSelected ? 'text-emerald-100' : 'text-slate-500'
                                        }`}
                                      >
                                        Filter crews assigned directly to {region.name}
                                      </div>
                                    </div>
                                  </div>
                                  <div className="flex items-center gap-1.5 shrink-0">
                                    <span
                                      className={`px-2 py-0.5 rounded-md text-[10px] font-mono font-bold border ${
                                        isRegionSelected
                                          ? 'bg-white/15 text-white border-white/25'
                                          : regionCrews > 0
                                          ? 'bg-blue-50 text-blue-800 border-blue-200'
                                          : 'bg-slate-50 text-slate-400 border-slate-200'
                                      }`}
                                    >
                                      {regionCrews} crew{regionCrews !== 1 ? 's' : ''}
                                    </span>
                                    {isRegionSelected && (
                                      <Check className="w-3.5 h-3.5 text-white shrink-0" />
                                    )}
                                  </div>
                                </button>

                                {/* Child Sub-Sites Connected Vertically Under Parent Region */}
                                <div className="pl-3 ml-2 border-l-2 border-sky-300/80 space-y-1 pt-0.5">
                                  {subSites.map((sub) => {
                                    const isSubSelected = siteFilter === sub.id;
                                    const isSubUserSite = userLinkedSiteIds.includes(sub.id);
                                    const subCrews = crewCountBySiteId.get(sub.id) || 0;

                                    return (
                                      <button
                                        key={sub.id}
                                        type="button"
                                        onClick={() => {
                                          setSiteFilter(sub.id);
                                          setIsSiteDropdownOpen(false);
                                        }}
                                        className={`w-full flex items-center justify-between gap-2 px-2.5 py-2 rounded-lg border text-left transition-colors cursor-pointer ${
                                          isSubSelected
                                            ? 'bg-emerald-600 text-white border-emerald-700 shadow-2xs'
                                            : 'bg-white hover:bg-sky-50/80 text-slate-800 border-slate-200/80 hover:border-sky-300'
                                        }`}
                                      >
                                        <div className="flex items-start gap-2 min-w-0">
                                          <div
                                            className={`w-6 h-6 rounded-md flex items-center justify-center shrink-0 mt-0.5 ${
                                              isSubSelected
                                                ? 'bg-white/20 text-white'
                                                : 'bg-sky-50 text-sky-700 border border-sky-200'
                                            }`}
                                          >
                                            <MapPin className="w-3 h-3" />
                                          </div>
                                          <div className="min-w-0">
                                            <div className="flex items-center gap-1.5 flex-wrap">
                                              <span
                                                className={`text-xs font-extrabold truncate ${
                                                  isSubSelected ? 'text-white' : 'text-slate-900'
                                                }`}
                                              >
                                                {sub.name}
                                              </span>
                                              {isSubUserSite && (
                                                <span
                                                  className={`px-1.5 py-0.5 rounded text-[9px] font-extrabold uppercase border ${
                                                    isSubSelected
                                                      ? 'bg-white/20 text-white border-white/30'
                                                      : 'bg-emerald-100 text-emerald-800 border-emerald-300'
                                                  }`}
                                                >
                                                  Your Site
                                                </span>
                                              )}
                                            </div>
                                            <div
                                              className={`flex items-center gap-1 text-[10px] truncate ${
                                                isSubSelected ? 'text-emerald-100' : 'text-slate-500'
                                              }`}
                                            >
                                              <span
                                                className={`font-bold ${
                                                  isSubSelected ? 'text-sky-100' : 'text-sky-700'
                                                }`}
                                              >
                                                Sub-Site
                                              </span>
                                              {sub.location && (
                                                <>
                                                  <span>·</span>
                                                  <span className="truncate">{sub.location}</span>
                                                </>
                                              )}
                                            </div>
                                          </div>
                                        </div>

                                        <div className="flex items-center gap-1.5 shrink-0">
                                          <span
                                            className={`px-2 py-0.5 rounded-md text-[10px] font-mono font-bold border ${
                                              isSubSelected
                                                ? 'bg-white/15 text-white border-white/25'
                                                : subCrews > 0
                                                ? 'bg-blue-50 text-blue-800 border-blue-200'
                                                : 'bg-slate-50 text-slate-400 border-slate-200'
                                            }`}
                                          >
                                            {subCrews} crew{subCrews !== 1 ? 's' : ''}
                                          </span>
                                          {isSubSelected && (
                                            <Check className="w-3.5 h-3.5 text-white shrink-0" />
                                          )}
                                        </div>
                                      </button>
                                    );
                                  })}
                                </div>
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}

                  {/* Orphan Sub-Sites (when user only has direct Sub-Site access without parent Region) */}
                  {hierarchicalSites.orphanSubSites.length > 0 && (
                    <div className="pt-1.5 space-y-1">
                      <div className="px-2">
                        <span className="text-[10px] font-extrabold uppercase tracking-wider text-slate-400">
                          Assigned Sub-Sites
                        </span>
                      </div>
                      {hierarchicalSites.orphanSubSites.map((sub) => {
                        const isSelected = siteFilter === sub.id;
                        const isUserSite = userLinkedSiteIds.includes(sub.id);
                        const subCrews = crewCountBySiteId.get(sub.id) || 0;
                        const parent = getParentSite(sub, activeSites);

                        return (
                          <button
                            key={sub.id}
                            type="button"
                            onClick={() => {
                              setSiteFilter(sub.id);
                              setIsSiteDropdownOpen(false);
                            }}
                            className={`w-full flex items-center justify-between gap-2.5 px-3 py-2 rounded-xl border text-left transition-colors cursor-pointer ${
                              isSelected
                                ? 'bg-emerald-50/90 border-emerald-300 text-emerald-950 font-bold'
                                : 'bg-white hover:bg-sky-50/60 border-slate-200/80 text-slate-700'
                            }`}
                          >
                            <div className="flex items-start gap-2.5 min-w-0">
                              <div
                                className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 mt-0.5 ${
                                  isSelected
                                    ? 'bg-emerald-600 text-white'
                                    : 'bg-sky-50 text-sky-700 border border-sky-200'
                                }`}
                              >
                                <MapPin className="w-3.5 h-3.5" />
                              </div>
                              <div className="min-w-0">
                                <div className="flex items-center gap-1.5 flex-wrap">
                                  <span className="text-xs font-extrabold text-slate-900 truncate">
                                    {sub.name}
                                  </span>
                                  {isUserSite && (
                                    <span className="px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-800 border border-emerald-300 text-[9px] font-extrabold uppercase">
                                      Your Site
                                    </span>
                                  )}
                                </div>
                                <div className="flex items-center gap-1 text-[10px] text-slate-500 mt-0.5">
                                  <span className="font-bold text-sky-700">
                                    Sub-Site{parent ? ` (${parent.name})` : ''}
                                  </span>
                                  {sub.location && (
                                    <>
                                      <span>·</span>
                                      <span className="truncate">{sub.location}</span>
                                    </>
                                  )}
                                </div>
                              </div>
                            </div>
                            <div className="flex items-center gap-1.5 shrink-0">
                              <span
                                className={`px-2 py-0.5 rounded-md text-[10px] font-mono font-bold border ${
                                  subCrews > 0
                                    ? 'bg-blue-50 text-blue-800 border-blue-200'
                                    : 'bg-slate-50 text-slate-400 border-slate-200'
                                }`}
                              >
                                {subCrews} crew{subCrews !== 1 ? 's' : ''}
                              </span>
                              {isSelected && <Check className="w-4 h-4 text-emerald-600 shrink-0" />}
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  )}

                  {/* Central Warehouse Section (Separated Neatly at Bottom) */}
                  {hierarchicalSites.warehouses.length > 0 && (
                    <div className="pt-1.5 border-t border-slate-100 space-y-1">
                      <div className="px-2">
                        <span className="text-[10px] font-extrabold uppercase tracking-wider text-slate-400">
                          Central Warehouse
                        </span>
                      </div>
                      {hierarchicalSites.warehouses.map((wh) => {
                        const isSelected = siteFilter === wh.id;
                        const whCrews = crewCountBySiteId.get(wh.id) || 0;

                        return (
                          <button
                            key={wh.id}
                            type="button"
                            onClick={() => {
                              setSiteFilter(wh.id);
                              setIsSiteDropdownOpen(false);
                            }}
                            className={`w-full flex items-center justify-between gap-2.5 px-3 py-2 rounded-xl border text-left transition-colors cursor-pointer ${
                              isSelected
                                ? 'bg-indigo-50/90 border-indigo-300 text-indigo-950 font-bold'
                                : 'bg-white hover:bg-slate-50 border-slate-200/80 text-slate-700'
                            }`}
                          >
                            <div className="flex items-start gap-2.5 min-w-0">
                              <div
                                className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 mt-0.5 ${
                                  isSelected
                                    ? 'bg-indigo-600 text-white'
                                    : 'bg-indigo-50 text-indigo-700 border border-indigo-200'
                                }`}
                              >
                                <Package className="w-3.5 h-3.5" />
                              </div>
                              <div className="min-w-0">
                                <div className="text-xs font-extrabold text-slate-900 truncate">
                                  {wh.name}
                                </div>
                                <div className="text-[10px] text-indigo-700 font-semibold mt-0.5 truncate">
                                  Central Warehouse{wh.location ? ` · ${wh.location}` : ''}
                                </div>
                              </div>
                            </div>
                            <div className="flex items-center gap-1.5 shrink-0">
                              <span
                                className={`px-2 py-0.5 rounded-md text-[10px] font-mono font-bold border ${
                                  whCrews > 0
                                    ? 'bg-blue-50 text-blue-800 border-blue-200'
                                    : 'bg-slate-50 text-slate-400 border-slate-200'
                                }`}
                              >
                                {whCrews} crew{whCrews !== 1 ? 's' : ''}
                              </span>
                              {isSelected && <Check className="w-4 h-4 text-indigo-600 shrink-0" />}
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Teams Summary Table */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
        <div className="p-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="font-semibold text-sm text-slate-900">
              All Field Teams Site-Separated Active Custody
            </h2>
            <p className="text-[11px] text-slate-500">
              Click any team row to view their <strong>Active Site Stock</strong> (under their current site name) and any unreturned <strong>Stock to Return - [Previous Site Name]</strong> separately.
            </p>
          </div>
          <span className="text-xs text-slate-500 font-mono">{filteredSummaries.length} crews</span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead className="bg-slate-50 text-slate-700 font-semibold border-b border-slate-200">
              <tr>
                <th className="py-3 px-3 w-8"></th>
                <th className="py-3 px-3">Team Name</th>
                <th className="py-3 px-3">Team Leader</th>
                <th className="py-3 px-3">Current Assigned Site</th>
                <th className="py-3 px-3 text-right">Current Site Stock (Usable)</th>
                <th className="py-3 px-4 text-right">Previous Site Stock to Return (Separate)</th>
                <th className="py-3 px-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredSummaries.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-10 text-center text-slate-400">
                    No teams match your filter criteria.
                  </td>
                </tr>
              ) : (
                teamsPagination.paginatedItems.map((summary) => {
                  const isExpanded = expandedTeamId === summary.team.id;
                  const isTemp = summary.team.assignmentStatus === 'Temporary';
                  const prevReturnGroups = summary.previousSitesStockToReturn || [];
                  const hasPrevStockToReturn = prevReturnGroups.length > 0;

                  return (
                    <React.Fragment key={summary.team.id}>
                      <tr
                        className={`hover:bg-slate-50 cursor-pointer transition-colors ${
                          isExpanded ? 'bg-slate-100/80' : ''
                        }`}
                        onClick={() => setExpandedTeamId(isExpanded ? null : summary.team.id)}
                      >
                        <td
                          className={`py-3.5 px-3 text-slate-400 ${
                            hasPrevStockToReturn
                              ? 'ledger-stripe-amber'
                              : isTemp
                              ? 'ledger-stripe-sky'
                              : 'ledger-stripe-teal'
                          }`}
                        >
                          {isExpanded ? (
                            <ChevronDown className="w-4 h-4 text-slate-700" />
                          ) : (
                            <ChevronRight className="w-4 h-4 text-slate-400" />
                          )}
                        </td>
                        <td className="py-3 px-3">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="font-bold text-slate-900 text-sm">{summary.team.teamName}</span>
                            {isTemp && (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-extrabold bg-amber-100 text-amber-900 border border-amber-300">
                                <Clock className="w-2.5 h-2.5 text-amber-700" />
                                {getTemporaryAssignmentBadgeLabel(summary.site.name)}
                              </span>
                            )}
                          </div>
                          <div className="text-[10px] text-slate-500 mt-0.5">
                            Crew: {summary.team.crewSize} members
                            {summary.team.previousSiteName ? ` · Previous Site: ${summary.team.previousSiteName}` : ''}
                          </div>
                        </td>
                        <td className="py-3 px-3 whitespace-nowrap text-slate-800 font-medium">
                          {summary.team.teamLeaderName}
                          <div className="text-[10px] text-slate-500">{summary.team.contactPhone}</div>
                        </td>
                        <td className="py-3 px-3 text-slate-700">
                          <div className="font-bold text-slate-900 flex items-center gap-1">
                            <MapPin className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                            <span>{summary.site.name}</span>
                          </div>
                          <div className="text-[10px] text-emerald-700 font-semibold">
                            {isTemp ? 'Temporary Assigned Base' : 'Permanent Assigned Base'}
                          </div>
                        </td>

                        {/* Current Assigned Site Usable Stock (Strictly under Current Site Name) */}
                        <td className="py-3 px-3 text-right">
                          <div className="inline-flex flex-col items-end">
                            <span
                              className={`font-mono font-bold text-xs px-2.5 py-1 rounded-lg border ${
                                summary.totalUnitsHeld > 0
                                  ? 'bg-blue-50 text-blue-800 border-blue-200'
                                  : 'bg-slate-50 text-slate-500 border-slate-200'
                              }`}
                            >
                              {summary.site.name}: {formatNumber(summary.totalUnitsHeld)} units
                            </span>
                            <span className="text-[10px] text-slate-500 mt-0.5">
                              {summary.distinctItemsCount} usable item{summary.distinctItemsCount !== 1 ? 's' : ''} at {summary.site.name}
                            </span>
                          </div>
                        </td>

                        {/* Previous Site(s) Stock to Return — Displayed Strictly Separately! */}
                        <td className="py-3 px-4 text-right">
                          {!hasPrevStockToReturn ? (
                            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-50 text-emerald-700 border border-emerald-200 text-[11px] font-bold">
                              <CheckCircle2 className="w-3 h-3" />
                              <span>No Pending Return to Previous Sites</span>
                            </span>
                          ) : (
                            <div className="flex flex-col items-end gap-1">
                              {prevReturnGroups.map((grp) => (
                                <div
                                  key={grp.siteId}
                                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-amber-100/90 text-amber-950 border border-amber-400 text-xs font-extrabold shadow-2xs"
                                >
                                  <RotateCcw className="w-3.5 h-3.5 text-amber-700 shrink-0" />
                                  <span>
                                    Stock to Return - {grp.siteName}:{' '}
                                    <strong className="font-mono text-rose-800">
                                      {formatNumber(grp.totalUnitsHeld)} units
                                    </strong>{' '}
                                    ({grp.distinctItemsCount} item{grp.distinctItemsCount !== 1 ? 's' : ''})
                                  </span>
                                </div>
                              ))}
                              <span className="text-[10px] text-rose-700 font-semibold">
                                Must return to previous site (cannot use at {summary.site.name})
                              </span>
                            </div>
                          )}
                        </td>

                        <td className="py-3 px-3 text-right whitespace-nowrap" onClick={(e) => e.stopPropagation()}>
                          <button
                            onClick={() => setPrintDoc(summary)}
                            className="px-2.5 py-1 rounded bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-medium inline-flex items-center gap-1 cursor-pointer"
                            title="Print Formal Team Statement"
                          >
                            <Printer className="w-3.5 h-3.5" />
                            <span>Statement</span>
                          </button>
                        </td>
                      </tr>

                      {/* Expandable Drilldown Row — Separated by Site! */}
                      {isExpanded && (
                        <tr className="bg-slate-50/90 border-t border-slate-200">
                          <td colSpan={7} className="p-4 sm:p-6 space-y-5">
                            {/* SECTION 1: PREVIOUS SITE(S) "STOCK TO RETURN - [SITE NAME]" */}
                            {hasPrevStockToReturn &&
                              prevReturnGroups.map((prevGroup) => (
                                <div
                                  key={prevGroup.siteId}
                                  className="bg-amber-50/80 rounded-xl border-2 border-amber-400 p-4 shadow-xs space-y-3"
                                >
                                  <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-amber-300/80">
                                    <div className="flex items-start gap-2.5">
                                      <div className="w-8 h-8 rounded-lg bg-amber-500 text-white flex items-center justify-center shrink-0 mt-0.5">
                                        <RotateCcw className="w-4 h-4" />
                                      </div>
                                      <div>
                                        <div className="flex flex-wrap items-center gap-2">
                                          <h3 className="font-extrabold text-sm text-amber-950 uppercase tracking-tight">
                                            Stock to Return - {prevGroup.siteName}
                                          </h3>
                                          <span className="px-2 py-0.5 rounded-md bg-rose-600 text-white text-[10px] font-extrabold uppercase">
                                            Belongs to {prevGroup.siteName} · Cannot Use at {summary.site.name}
                                          </span>
                                        </div>
                                        <p className="text-[11px] text-amber-900 font-medium mt-0.5">
                                          These items were taken by <strong>{summary.team.teamName}</strong> while at{' '}
                                          <strong>{prevGroup.siteName}</strong> and have not been returned yet. They are kept separate from{' '}
                                          <strong>{summary.site.name}</strong> stock and must be returned to{' '}
                                          <strong>{prevGroup.siteName}</strong>.
                                        </p>
                                      </div>
                                    </div>
                                    <div className="text-right bg-white px-3 py-1.5 rounded-xl border border-amber-300">
                                      <div className="text-[10px] font-bold uppercase text-amber-800">
                                        Stock to Return - {prevGroup.siteName}
                                      </div>
                                      <div className="text-sm font-black font-mono text-rose-700">
                                        {formatNumber(prevGroup.totalUnitsHeld)} Units ({prevGroup.distinctItemsCount} Items)
                                      </div>
                                    </div>
                                  </div>

                                  <div className="overflow-x-auto bg-white rounded-lg border border-amber-200">
                                    <table className="w-full text-xs text-left">
                                      <thead className="bg-amber-100/70 text-amber-950 font-bold border-b border-amber-200">
                                        <tr>
                                          <th className="py-2 px-3">Item Code</th>
                                          <th className="py-2 px-3">Item Name</th>
                                          <th className="py-2 px-3">Site Tag</th>
                                          <th className="py-2 px-3 text-center">Unit</th>
                                          <th className="py-2 px-3 text-right">Assigned ({prevGroup.siteName})</th>
                                          <th className="py-2 px-3 text-right text-teal-700">Used ({prevGroup.siteName})</th>
                                          <th className="py-2 px-3 text-right text-amber-700">Wastage</th>
                                          <th className="py-2 px-3 text-right">Returned ({prevGroup.siteName})</th>
                                          <th className="py-2 px-3 text-right text-rose-800">
                                            Stock to Return - {prevGroup.siteName}
                                          </th>
                                          <th className="py-2 px-3 text-right">Last Dispatched</th>
                                        </tr>
                                      </thead>
                                      <tbody className="divide-y divide-amber-100">
                                        {prevGroup.items.map((item) => (
                                          <tr key={`${prevGroup.siteId}-${item.itemId}`} className="hover:bg-amber-50/40">
                                            <td className="py-2 px-3 font-mono font-bold text-slate-900">{item.itemCode}</td>
                                            <td className="py-2 px-3 text-slate-900 font-semibold">{item.itemName}</td>
                                            <td className="py-2 px-3">
                                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-extrabold bg-amber-100 text-amber-950 border border-amber-300">
                                                Stock to Return - {prevGroup.siteName}
                                              </span>
                                            </td>
                                            <td className="py-2 px-3 text-center text-slate-600">{item.unit}</td>
                                            <td className="py-2 px-3 text-right font-mono text-slate-600">
                                              {formatNumber(item.totalIssued)}
                                            </td>
                                            <td className="py-2 px-3 text-right font-mono font-semibold text-teal-700">
                                              {formatNumber(item.totalUsedInProjects || 0)}
                                            </td>
                                            <td className="py-2 px-3 text-right font-mono font-semibold text-amber-700">
                                              {formatNumber(item.totalWastageInProjects || 0)}
                                            </td>
                                            <td className="py-2 px-3 text-right font-mono text-slate-600">
                                              {formatNumber(item.totalReturned)}
                                            </td>
                                            <td className="py-2 px-3 text-right font-mono font-black text-rose-700 bg-rose-50/60">
                                              {formatNumber(item.currentInHand)} {item.unit}
                                            </td>
                                            <td className="py-2 px-3 text-right text-slate-500 font-mono text-[11px]">
                                              {formatDate(item.lastIssuedDate)}
                                            </td>
                                          </tr>
                                        ))}
                                      </tbody>
                                    </table>
                                  </div>
                                </div>
                              ))}

                            {/* SECTION 2: CURRENT ASSIGNED SITE STOCK (USABLE ONLY AT CURRENT ASSIGNED SITE) */}
                            <div className="bg-white rounded-xl border border-blue-200 p-4 shadow-xs space-y-3">
                              <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-slate-100">
                                <div className="flex items-start gap-2.5">
                                  <div className="w-8 h-8 rounded-lg bg-blue-600 text-white flex items-center justify-center shrink-0 mt-0.5">
                                    <Package className="w-4 h-4" />
                                  </div>
                                  <div>
                                    <div className="flex flex-wrap items-center gap-2">
                                      <h3 className="font-extrabold text-sm text-slate-900 uppercase tracking-tight">
                                        {summary.site.name} — Active Site Stock ({summary.team.teamName})
                                      </h3>
                                      <span className="px-2 py-0.5 rounded-md bg-emerald-100 text-emerald-800 border border-emerald-200 text-[10px] font-extrabold uppercase">
                                        Usable Only at {summary.site.name}
                                      </span>
                                    </div>
                                    <p className="text-[11px] text-slate-500 mt-0.5">
                                      Materials dispatched to <strong>{summary.team.teamName}</strong> under{' '}
                                      <strong>{summary.site.name}</strong>. Only these items can be consumed on projects at{' '}
                                      <strong>{summary.site.name}</strong>.
                                    </p>
                                  </div>
                                </div>
                                <div className="text-right bg-blue-50/70 px-3 py-1.5 rounded-xl border border-blue-200">
                                  <div className="text-[10px] font-bold uppercase text-blue-800">
                                    {summary.site.name} Usable In-Hand
                                  </div>
                                  <div className="text-sm font-black font-mono text-blue-700">
                                    {formatNumber(summary.totalUnitsHeld)} Units ({summary.distinctItemsCount} Items)
                                  </div>
                                </div>
                              </div>

                              {summary.items.length === 0 ? (
                                <p className="text-xs text-slate-400 italic py-2">
                                  No items currently issued or held by <strong>{summary.team.teamName}</strong> under{' '}
                                  <strong>{summary.site.name}</strong>.
                                </p>
                              ) : (
                                <div className="overflow-x-auto">
                                  <table className="w-full text-xs text-left">
                                    <thead className="bg-slate-50 text-slate-700 font-semibold border-b border-slate-200">
                                      <tr>
                                        <th className="py-2 px-3">Item Code</th>
                                        <th className="py-2 px-3">Item Name</th>
                                        <th className="py-2 px-3">Assigned Site</th>
                                        <th className="py-2 px-3 text-center">Unit</th>
                                        <th className="py-2 px-3 text-right">Assigned ({summary.site.name})</th>
                                        <th className="py-2 px-3 text-right text-teal-700">Used ({summary.site.name})</th>
                                        <th className="py-2 px-3 text-right text-amber-700">Wastage</th>
                                        <th className="py-2 px-3 text-right">Returned ({summary.site.name})</th>
                                        <th className="py-2 px-3 text-right text-blue-800">
                                          Usable In-Hand ({summary.site.name})
                                        </th>
                                        <th className="py-2 px-3 text-right">Last Dispatched</th>
                                      </tr>
                                    </thead>
                                    <tbody className="divide-y divide-slate-100">
                                      {summary.items.map((item) => (
                                        <tr key={`${summary.site.id}-${item.itemId}`} className="hover:bg-slate-50">
                                          <td className="py-2 px-3 font-mono font-semibold text-slate-900">{item.itemCode}</td>
                                          <td className="py-2 px-3 text-slate-800 font-medium">{item.itemName}</td>
                                          <td className="py-2 px-3">
                                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-bold bg-blue-50 text-blue-800 border border-blue-200">
                                              {summary.site.name}
                                            </span>
                                          </td>
                                          <td className="py-2 px-3 text-center text-slate-600">{item.unit}</td>
                                          <td className="py-2 px-3 text-right font-mono text-slate-600">
                                            {formatNumber(item.totalIssued)}
                                          </td>
                                          <td className="py-2 px-3 text-right font-mono font-semibold text-teal-700">
                                            {formatNumber(item.totalUsedInProjects || 0)}
                                          </td>
                                          <td className="py-2 px-3 text-right font-mono font-semibold text-amber-700">
                                            {formatNumber(item.totalWastageInProjects || 0)}
                                          </td>
                                          <td className="py-2 px-3 text-right font-mono text-slate-600">
                                            {formatNumber(item.totalReturned)}
                                          </td>
                                          <td className="py-2 px-3 text-right font-mono font-bold text-blue-800 bg-blue-50/40">
                                            {formatNumber(item.currentInHand)} {item.unit}
                                          </td>
                                          <td className="py-2 px-3 text-right text-slate-500 font-mono text-[11px]">
                                            {formatDate(item.lastIssuedDate)}
                                          </td>
                                        </tr>
                                      ))}
                                    </tbody>
                                  </table>
                                </div>
                              )}
                            </div>
                          </td>
                        </tr>
                      )}
                    </React.Fragment>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
        <TablePaginationBar
          currentPage={teamsPagination.currentPage}
          totalPages={teamsPagination.totalPages}
          totalItems={teamsPagination.totalItems}
          startIndex={teamsPagination.startIndex}
          endIndex={teamsPagination.endIndex}
          pageSize={teamsPagination.pageSize}
          onPageChange={teamsPagination.setCurrentPage}
          onPageSizeChange={teamsPagination.setPageSize}
          itemLabel="crews"
          className="no-print"
        />
      </div>

      {/* Official Sign-Off Footer (Included on Print & Download PDF) */}
      {(() => {
        const prepSigner = resolveSignerInfo(
          digitalSignatures,
          activeTemplate?.preparedBy || currentUser?.fullName,
          'prepared',
          offDigitalSignature,
          currentUser?.fullName
        );
        const revSigner = resolveSignerInfo(
          digitalSignatures,
          activeTemplate?.reviewedBy || currentUser?.fullName,
          'reviewed',
          offDigitalSignature,
          currentUser?.fullName
        );
        const apprSigner = resolveSignerInfo(
          digitalSignatures,
          activeTemplate?.approvedBy || currentUser?.fullName,
          'approved',
          offDigitalSignature,
          currentUser?.fullName
        );
        return (
          <div className="hidden print:block print-keep-together avoid-break mt-10 pt-6 border-t-2 border-slate-300 break-inside-avoid">
            <div className="grid grid-cols-3 gap-8 text-center text-xs">
              <div>
                {prepSigner.signature ? (
                  <div className="h-14 flex items-end justify-center pb-1 border-b border-slate-400">
                    <img
                      src={prepSigner.signature.signatureDataUrl}
                      alt="Prepared Signature"
                      className="max-h-12 max-w-[140px] object-contain mix-blend-multiply"
                    />
                  </div>
                ) : (
                  <div className="h-16 flex items-end justify-center pb-1 border-b border-dashed border-slate-400 text-[11px] text-slate-400 italic">
                    Hand Signature
                  </div>
                )}
                {prepSigner.displayName && (
                  <div className="font-extrabold text-slate-950 text-[13px] mt-1.5">{prepSigner.displayName}</div>
                )}
                <div className="font-bold text-slate-800 mt-0.5">Prepared By</div>
                <div className="text-[11px] text-slate-500">
                  {activeTemplate?.designeePrepared || 'Storekeeper / Site Officer'}
                </div>
                <div className="text-[11px] text-slate-500 font-mono mt-0.5">Date: ________________</div>
              </div>
              <div>
                {revSigner.signature ? (
                  <div className="h-14 flex items-end justify-center pb-1 border-b border-slate-400">
                    <img
                      src={revSigner.signature.signatureDataUrl}
                      alt="Reviewed Signature"
                      className="max-h-12 max-w-[140px] object-contain mix-blend-multiply"
                    />
                  </div>
                ) : (
                  <div className="h-16 flex items-end justify-center pb-1 border-b border-dashed border-slate-400 text-[11px] text-slate-400 italic">
                    Hand Signature
                  </div>
                )}
                {revSigner.displayName && (
                  <div className="font-extrabold text-slate-950 text-[13px] mt-1.5">{revSigner.displayName}</div>
                )}
                <div className="font-bold text-slate-800 mt-0.5">Verified / Reviewed By</div>
                <div className="text-[11px] text-slate-500">Field Logistics Supervision</div>
                <div className="text-[11px] text-slate-500 font-mono mt-0.5">Date: ________________</div>
              </div>
              <div>
                {apprSigner.signature ? (
                  <div className="h-14 flex items-end justify-center pb-1 border-b border-slate-400">
                    <img
                      src={apprSigner.signature.signatureDataUrl}
                      alt="Approved Signature"
                      className="max-h-12 max-w-[140px] object-contain mix-blend-multiply"
                    />
                  </div>
                ) : (
                  <div className="h-16 flex items-end justify-center pb-1 border-b border-dashed border-slate-400 text-[11px] text-slate-400 italic">
                    Hand Signature &amp; Stamp
                  </div>
                )}
                {apprSigner.displayName && (
                  <div className="font-extrabold text-slate-950 text-[13px] mt-1.5">{apprSigner.displayName}</div>
                )}
                <div className="font-bold text-slate-800 mt-0.5">Authorized &amp; Approved By</div>
                <div className="text-[11px] text-slate-500">
                  {activeTemplate?.designeeApproved || 'Authorized Manager / Operations'}
                </div>
                <div className="text-[11px] text-slate-500 font-mono mt-0.5">Date: ________________</div>
              </div>
            </div>
          </div>
        );
      })()}

      {/* Printable Modal for Single Team Report */}
      {printDoc && (
        <PrintableDocumentModal
          document={{ type: 'TEAM_STOCK_REPORT', data: printDoc }}
          onClose={() => setPrintDoc(null)}
        />
      )}
    </div>
  );
};

