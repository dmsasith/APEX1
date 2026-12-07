import React, { useState, useEffect, useRef } from 'react';
import {
  Send,
  Plus,
  Search,
  Trash2,
  Printer,
  CheckCircle2,
  Users2,
  Building,
  AlertTriangle,
  FileText,
  Clock,
  Briefcase,
  Lock,
  ScanLine,
  Package,
} from 'lucide-react';
import { useStock, getNextSequenceNumber } from '../../context/StockContext';
import {
  TeamIssue,
  Item,
  isCentralOrAllSiteAdmin,
  isUserAllSites,
  getUserAssignedSiteIds,
  userHasSiteAccess,
  sortSitesHierarchically,
  formatSiteHierarchyLabel,
  isSubSite,
} from '../../types';
import { formatNumber, formatDateTime, formatDateTimeParts } from '../../utils/exportUtils';
import { PrintableDocumentModal } from '../common/PrintableDocumentModal';
import { StockBalanceCell } from '../common/LowStockIndicator';
import { BarcodeScannerModal } from '../common/BarcodeScannerModal';
import { SiteSelector } from '../common/SiteSelector';
import {
  useUsbBarcodeScanner,
  matchItemByScannedCode,
  playScanBeep,
} from '../../utils/barcodeUtils';
import { getTemporaryAssignmentBadgeLabel } from '../../utils/teamAssignmentUtils';
import { DEFAULT_PAGE_SIZE, TablePaginationBar, usePagination } from '../common/TablePaginationBar';
import { SplitActionButton } from '../common/SplitActionButton';
import { isSerializedAssetItem } from '../../utils/itemTypeUtils';
import { isDiscreteUnit, getUnitStep, getUnitMin } from '../../utils/quantityUnitUtils';
import { SerialUnitSelector } from '../common/SerialUnitSelector';

export const IssueToTeamsView: React.FC = () => {
  const {
    sites,
    activeSites,
    teams,
    activeTeams,
    items,
    activeItems,
    teamIssues,
    currentUser,
    getSiteItemStock,
    getSitePendingRepairQueue,
    issueStockToTeam,
    config,
  } = useStock();

  const [selectedIssueForPrint, setSelectedIssueForPrint] = useState<TeamIssue | null>(null);
  const [scannerOpen, setScannerOpen] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const submitLockRef = useRef(false);

  // Check if current user is restricted to specific site(s)
  const isAllSitesUser = isUserAllSites(currentUser) || isCentralOrAllSiteAdmin(currentUser.role);
  const isSiteRestricted = !isAllSitesUser;
  const userAssignedSiteIds = getUserAssignedSiteIds(currentUser, activeSites);

  // Filter sites for dispatch: If restricted, ONLY their assigned site(s) are available; otherwise all activeSites (including Main Branch).
  const branchSites = sortSitesHierarchically(activeSites);
  const allowedSites = isSiteRestricted
    ? branchSites.filter((s) => userAssignedSiteIds.includes(s.id))
    : branchSites;

  const isSingleSiteLocked = isSiteRestricted && allowedSites.length <= 1;
  const userAssignedSite = allowedSites[0] || sites.find((s) => s.id === currentUser.siteId);

  const initialSiteId = allowedSites[0]?.id || activeSites[0]?.id || '';

  const [selectedSiteId, setSelectedSiteId] = useState<string>(initialSiteId);

  // Keep selectedSiteId within allowedSites if currentUser or site assignments change
  useEffect(() => {
    if (isSiteRestricted && allowedSites.length > 0 && !allowedSites.some((s) => s.id === selectedSiteId)) {
      const nextId = allowedSites[0].id;
      setSelectedSiteId(nextId);
      const newTeams = activeTeams.filter((t) => t.assignedSiteId === nextId);
      setSelectedTeamId(newTeams[0]?.id || '');
      setDispatchItemsList([]);
    }
  }, [isSiteRestricted, allowedSites, selectedSiteId, activeTeams]);

  const availableTeams = activeTeams.filter((t) => t.assignedSiteId === selectedSiteId);

  const computeNextWorkOrderRef = (issuesList: TeamIssue[]) => {
    const nextSeq = getNextSequenceNumber(issuesList.map((t) => t.workOrderRef));
    return `WO-${new Date().getFullYear()}-${String(nextSeq).padStart(4, '0')}`;
  };

  const [selectedTeamId, setSelectedTeamId] = useState<string>(availableTeams[0]?.id || '');
  const [workOrderRef, setWorkOrderRef] = useState(() => computeNextWorkOrderRef(teamIssues));
  const [notes, setNotes] = useState('');

  useEffect(() => {
    setWorkOrderRef(computeNextWorkOrderRef(teamIssues));
  }, [teamIssues]);

  // Search & Add items with the "+" Plus Button requirement
  const [searchItemQuery, setSearchItemQuery] = useState('');
  const [dispatchItemsList, setDispatchItemsList] = useState<
    Array<{ itemId: string; quantity: number | ''; serialNumbers?: string[] }>
  >([]);
  const [errorMessage, setErrorMessage] = useState('');
  const [successToast, setSuccessToast] = useState<string | null>(null);

  // Whenever selected site changes, update available teams
  const handleSiteChange = (newSiteId: string) => {
    if (isSiteRestricted && !allowedSites.some((s) => s.id === newSiteId)) return;
    setSelectedSiteId(newSiteId);
    const newTeams = activeTeams.filter((t) => t.assignedSiteId === newSiteId);
    setSelectedTeamId(newTeams[0]?.id || '');
    setDispatchItemsList([]);
  };

  const selectedSitePendingRepairs = selectedSiteId ? getSitePendingRepairQueue(selectedSiteId) : [];

  // Filter items available at the selected site based on search query - ONLY show usable stock (excludes PENDING_REPAIR)
  const searchableItems = activeItems.filter((i) => {
    const stock = getSiteItemStock(selectedSiteId, i.id);
    if (stock.availableBalance <= 0) return false;
    const query = searchItemQuery.toLowerCase();
    const matches =
      i.itemCode.toLowerCase().includes(query) ||
      (i.barcode && i.barcode.toLowerCase().includes(query)) ||
      i.itemName.toLowerCase().includes(query) ||
      i.category.toLowerCase().includes(query);
    return matches;
  });

  // "+" Plus button or Barcode Scan to add/increment item in dispatch list
  const handleAddItemToDispatch = (item: Item, fromBarcodeScan = false) => {
    setErrorMessage('');
    const siteStock = getSiteItemStock(selectedSiteId, item.id);
    if (siteStock.availableBalance <= 0) {
      setErrorMessage(`Cannot add ${item.itemCode}: zero stock balance at this site branch.`);
      return;
    }

    const existing = dispatchItemsList.find((r) => r.itemId === item.id);
    if (existing) {
      if (fromBarcodeScan) {
        const nextQty = Math.min(Number(existing.quantity || 0) + 1, siteStock.availableBalance);
        setDispatchItemsList((prev) =>
          prev.map((r) => (r.itemId === item.id ? { ...r, quantity: nextQty } : r))
        );
        setSuccessToast(`Scanned ${item.itemCode}: Quantity updated to ${nextQty} ${item.unit}.`);
        return;
      }
      setErrorMessage(`Item ${item.itemCode} is already in the dispatch list.`);
      return;
    }

    setDispatchItemsList((prev) => [
      ...prev,
      {
        itemId: item.id,
        quantity:
          fromBarcodeScan || isSerializedAssetItem(item)
            ? 1
            : Math.min(10, siteStock.availableBalance),
        serialNumbers: [],
      },
    ]);
    if (fromBarcodeScan) {
      setSuccessToast(`Scanned & added to dispatch: [${item.itemCode}] ${item.itemName}`);
    }
    setSearchItemQuery('');
  };

  useUsbBarcodeScanner({
    enabled: !scannerOpen && config.barcodeEnabled !== false && config.usbScannerEnabled !== false,
    minLength: 3,
    maxInterKeyLatencyMs: config.usbScanMaxLatencyMs || 55,
    ignoreInputs: true,
    onScan: (raw) => {
      const matched = matchItemByScannedCode(activeItems, raw);
      if (matched) {
        if (config.barcodeBeepEnabled !== false) playScanBeep(true);
        handleAddItemToDispatch(matched, true);
      } else {
        if (config.barcodeBeepEnabled !== false) playScanBeep(false);
        setErrorMessage(`No item matched scanned barcode "${raw}".`);
      }
    },
  });

  const handleRemoveDispatchItem = (itemId: string) => {
    setDispatchItemsList((prev) => prev.filter((r) => r.itemId !== itemId));
  };

  const handleQuantityChange = (itemId: string, qty: number | '') => {
    setDispatchItemsList((prev) =>
      prev.map((r) => {
        if (r.itemId !== itemId) return r;
        const maxKeep = Math.max(0, Math.floor(Number(qty) || 0));
        return {
          ...r,
          quantity: qty,
          serialNumbers: (r.serialNumbers || []).slice(0, maxKeep),
        };
      })
    );
  };

  const handleSerialsChange = (itemId: string, nextSerials: string[]) => {
    setErrorMessage('');
    setDispatchItemsList((prev) =>
      prev.map((r) => (r.itemId === itemId ? { ...r, serialNumbers: nextSerials } : r))
    );
  };

  const hasIncompleteSerials = dispatchItemsList.some((row) => {
    const itm = items.find((i) => i.id === row.itemId);
    if (!itm || !isSerializedAssetItem(itm)) return false;
    const qtyNum = Number(row.quantity || 0);
    if (!Number.isInteger(qtyNum) || qtyNum <= 0) return true;
    return (row.serialNumbers || []).length !== qtyNum;
  });

  const handleProcessDispatch = (e: React.FormEvent) => {
    e.preventDefault();
    if (submitLockRef.current || isSubmitting) return;
    setErrorMessage('');

    if (isSiteRestricted && !userHasSiteAccess(currentUser, selectedSiteId, activeSites)) {
      setErrorMessage(`Access restricted: You can only issue stock to teams within your assigned site(s) (${allowedSites.map((s) => s.name).join(', ') || userAssignedSite?.name || 'none'}).`);
      return;
    }

    if (!selectedTeamId) {
      setErrorMessage('Please select a field team.');
      return;
    }
    if (!dispatchItemsList.length) {
      setErrorMessage('Please add at least one item using the "+" button.');
      return;
    }

    // Validate quantities against site stock
    for (const r of dispatchItemsList) {
      const itm = items.find((i) => i.id === r.itemId);
      const stock = getSiteItemStock(selectedSiteId, r.itemId);
      const qtyNum = Number(r.quantity || 0);

      if (!qtyNum || qtyNum <= 0) {
        setErrorMessage(`Please enter a valid quantity for item ${itm?.itemCode}.`);
        return;
      }
      if (itm && isDiscreteUnit(itm.unit) && !Number.isInteger(qtyNum)) {
        setErrorMessage(
          `Quantity for "${itm.itemName}" (${qtyNum} ${itm.unit}) must be a whole integer number.`
        );
        return;
      }
      if (qtyNum > stock.availableBalance) {
        setErrorMessage(
          `Insufficient stock for ${itm?.itemCode}. Available: ${stock.availableBalance} ${itm?.unit}, requested: ${qtyNum}.`
        );
        return;
      }
      if (itm && isSerializedAssetItem(itm)) {
        if (!Number.isInteger(qtyNum)) {
          setErrorMessage(`"${itm.itemName}" is serialized — issue quantity must be a whole number.`);
          return;
        }
        const selectedSNs = (r.serialNumbers || []).map((s) => s.trim().toUpperCase()).filter(Boolean);
        if (selectedSNs.length !== qtyNum) {
          setErrorMessage(
            `"${itm.itemName}" is serialized — select exactly ${qtyNum} Serial Number(s) to issue (${selectedSNs.length} selected).`
          );
          return;
        }
      }
    }

    // Execute issuance with state-level stock validation guard & double-submit lock
    submitLockRef.current = true;
    setIsSubmitting(true);
    try {
      const newIssue = issueStockToTeam({
        siteId: selectedSiteId,
        teamId: selectedTeamId,
        workOrderRef: workOrderRef.trim() || 'WO-GENERAL',
        items: dispatchItemsList.map((r) => {
          const itm = items.find((i) => i.id === r.itemId);
          return {
            itemId: r.itemId,
            quantity: Number(r.quantity),
            ...(itm && isSerializedAssetItem(itm) && r.serialNumbers && r.serialNumbers.length > 0
              ? { serialNumbers: r.serialNumbers }
              : {}),
          };
        }),
        notes: notes.trim(),
      });

      setSuccessToast(`Stock successfully dispatched! Issue Note ${newIssue.issueNoteNumber} generated.`);
      setSelectedIssueForPrint(newIssue);

      // Reset form
      setDispatchItemsList([]);
      setNotes('');
      setWorkOrderRef(computeNextWorkOrderRef([newIssue, ...teamIssues]));
    } catch (err: any) {
      setErrorMessage(err?.message || 'Insufficient accepted stock at this site to complete dispatch.');
    } finally {
      submitLockRef.current = false;
      setIsSubmitting(false);
    }
  };

  const selectedTeam = teams.find((t) => t.id === selectedTeamId);
  const selectedSite = sites.find((s) => s.id === selectedSiteId);

  // History filtered by assigned site(s) if restricted
  const visibleIssues = teamIssues.filter((iss) => {
    if (!isSiteRestricted) return true;
    return userHasSiteAccess(currentUser, iss.siteId, activeSites);
  });

  const issuesPagination = usePagination(visibleIssues, DEFAULT_PAGE_SIZE);

  return (
    <div className="space-y-6">
      {/* Toast */}
      {successToast && (
        <div className="bg-emerald-800 text-white px-4 py-2.5 rounded-lg text-xs font-medium flex items-center justify-between shadow-md">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-300" />
            <span>{successToast}</span>
          </div>
          <button onClick={() => setSuccessToast(null)} className="text-emerald-200 hover:text-white">✕</button>
        </div>
      )}

      {/* Header */}
      <div className="relative bg-gradient-to-r from-slate-900 via-emerald-950 to-slate-900 text-white rounded-2xl p-6 sm:p-7 border border-slate-800 shadow-sm overflow-hidden">
        <div className="absolute top-0 right-0 -mt-8 -mr-8 w-64 h-64 rounded-full bg-emerald-500/10 blur-3xl pointer-events-none" />
        <div className="absolute bottom-0 left-1/3 -mb-8 w-64 h-64 rounded-full bg-indigo-500/10 blur-3xl pointer-events-none" />

        <div className="relative z-10 space-y-1.5 max-w-3xl">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-500/15 text-emerald-300 border border-emerald-500/30 text-[11px] font-bold tracking-wider uppercase">
            <span>Field Operations</span>
            <span aria-hidden="true" className="text-emerald-400/50">·</span>
            <span className="text-emerald-200">Daily Dispatch Workflow</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight">
            Issue to Teams (Daily Dispatch)
          </h1>
          <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
            Select a field team, search site inventory, click the <strong>"+" (Plus)</strong> button to add items, specify quantities, and dispatch stock with an official <strong>Issue Note</strong>. Stock is automatically deducted from Site Branch inventory in real-time.
          </p>
        </div>
      </div>
      {/* Official Head Office Team Registration Notice Banner */}
      <div className="bg-gradient-to-r from-amber-500/15 via-amber-500/5 to-amber-500/15 border-2 border-amber-500/40 rounded-xl p-4 shadow-2xs flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-start sm:items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-amber-500 text-white flex items-center justify-center shrink-0 shadow-2xs font-bold">
            <AlertTriangle className="w-5 h-5 text-amber-950" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="text-xs font-black uppercase tracking-wider text-amber-950 bg-amber-200/80 px-2 py-0.5 rounded border border-amber-300">
                Official Head Office Notice
              </span>
            </div>
            <h2 className="text-xs sm:text-sm font-black text-amber-950 mt-1">
              All field teams must be registered at the Head Office with an official Team Number.
            </h2>
            <p className="text-[11px] text-amber-900 font-semibold mt-0.5">
              Please ensure executing teams are assigned valid Head Office Team Numbers under Master Registrations before material issuance.
            </p>
          </div>
        </div>

        <div className="shrink-0 self-end sm:self-center">
          <span className="text-[10px] font-extrabold text-amber-900 bg-white border border-amber-300 px-3 py-1.5 rounded-lg shadow-2xs block">
            Head Office Mandatory Requirement
          </span>
        </div>
      </div>

      {/* Main Dispatch Creation Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left Column: Form & Item Search with "+" Button */}
        <div className="lg:col-span-6 bg-white rounded-xl border border-slate-200 p-5 shadow-xs space-y-4">
          <div className="flex items-center gap-2 pb-2 border-b border-slate-100">
            <Send className="w-4 h-4 text-blue-700" />
            <h2 className="font-semibold text-sm text-slate-900">Step 1: Select Team & Search Site Inventory</h2>
          </div>

          {errorMessage && (
            <div className="p-3 bg-red-50 border border-red-200 rounded-lg text-xs text-red-700 font-medium flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-red-600 shrink-0" />
              <span>{errorMessage}</span>
            </div>
          )}

          {/* Site and Team Pickers */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="block text-xs font-semibold text-slate-700">Site Branch *</label>
                {isSiteRestricted && (
                  <span className="text-[10px] font-bold text-amber-800 bg-amber-100 border border-amber-300 px-1.5 py-0.5 rounded flex items-center gap-1 shadow-2xs">
                    <Lock className="w-2.5 h-2.5 text-amber-700" />
                    <span>{allowedSites.length > 1 ? `${allowedSites.length} Assigned Sites` : 'Assigned Site Only'}</span>
                  </span>
                )}
              </div>
              <div className="relative">
                <SiteSelector
                  value={selectedSiteId}
                  onChange={(val) => handleSiteChange(val)}
                  sites={allowedSites}
                  allSites={activeSites}
                  includeAllOption={false}
                  disabled={isSingleSiteLocked}
                />
              </div>
              {isSiteRestricted && (
                <p className="text-[10px] text-slate-500 mt-1 flex items-center gap-1">
                  <span>🔒 You can only issue materials to teams operating under <strong>{userAssignedSite?.name || 'your assigned site'}</strong>.</span>
                </p>
              )}
            </div>

            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="block text-xs font-bold text-slate-700">Select Field Team *</label>
                <span className="text-[10px] font-bold text-amber-900 bg-amber-100 border border-amber-300 px-1.5 py-0.5 rounded shadow-2xs">
                  HO Registered Team No.
                </span>
              </div>
              <select
                value={selectedTeamId}
                onChange={(e) => setSelectedTeamId(e.target.value)}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs bg-white focus:ring-2 focus:ring-slate-900 focus:outline-none font-medium"
              >
                {availableTeams.length === 0 ? (
                  <option value="">No teams registered at {selectedSite?.name || 'this site'}</option>
                ) : (
                  availableTeams.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.teamName}
                      {t.assignmentStatus === 'Temporary'
                        ? ` [${getTemporaryAssignmentBadgeLabel(selectedSite?.name || 'Site')}]`
                        : ''}{' '}
                      (Lead: {t.teamLeaderName})
                    </option>
                  ))
                )}
              </select>
              {availableTeams.length === 0 && (
                <p className="text-[10px] text-amber-700 mt-1">
                  ⚠️ No field teams are currently registered under this site branch. Register a team under Settings / Teams first.
                </p>
              )}
            </div>
          </div>

          {/* Selected Team Profile card */}
          {selectedTeam && (
            <div
              className={`border rounded-lg p-3 text-xs flex flex-wrap items-center justify-between gap-2 ${
                selectedTeam.assignmentStatus === 'Temporary'
                  ? 'bg-amber-50/90 border-amber-300 text-amber-950'
                  : 'bg-blue-50/60 border-blue-200 text-blue-900'
              }`}
            >
              <div className="space-y-0.5">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-bold text-slate-900">{selectedTeam.teamName}</span>
                  {selectedTeam.assignmentStatus === 'Temporary' ? (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-extrabold bg-amber-500/20 text-amber-950 border border-amber-500/50">
                      <Clock className="w-3 h-3 text-amber-700" />
                      {getTemporaryAssignmentBadgeLabel(selectedSite?.name || 'Site')}
                    </span>
                  ) : selectedTeam.previousSiteName ? (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-bold bg-emerald-100 text-emerald-800 border border-emerald-200">
                      Permanent · Ref: {selectedTeam.previousSiteName}
                    </span>
                  ) : null}
                </div>
                <div className="text-[11px] text-slate-600">
                  Leader: {selectedTeam.teamLeaderName} · Crew: {selectedTeam.crewSize} · Phone: {selectedTeam.contactPhone}
                  {selectedTeam.assignmentStatus === 'Temporary' && selectedTeam.previousSiteName
                    ? ` · Previous Site: ${selectedTeam.previousSiteName}`
                    : ''}
                </div>
              </div>
              <Users2
                className={`w-5 h-5 shrink-0 ${
                  selectedTeam.assignmentStatus === 'Temporary' ? 'text-amber-600' : 'text-blue-600'
                }`}
              />
            </div>
          )}

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Work Order Ref *</label>
              <input
                type="text"
                value={workOrderRef}
                onChange={(e) => setWorkOrderRef(e.target.value)}
                placeholder="e.g. WO-2026-441"
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs font-mono focus:ring-2 focus:ring-slate-900 focus:outline-none"
                required
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Notes / Operation Description</label>
              <input
                type="text"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="e.g. Day shift trench installation"
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs focus:ring-2 focus:ring-slate-900 focus:outline-none"
              />
            </div>
          </div>

          {/* Search Items in Site Inventory with "+" Button & Barcode Scanner */}
          <div className="pt-2 border-t border-slate-100">
            <div className="flex items-center justify-between gap-2 mb-1.5">
              <label className="block text-xs font-semibold text-slate-800">
                Search or Scan Site Inventory (Click <span className="text-emerald-700 font-bold">+</span> to Add):
              </label>
              {config.barcodeEnabled !== false && (
                <button
                  type="button"
                  onClick={() => setScannerOpen(true)}
                  className="px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-[11px] font-bold flex items-center gap-1 shadow-2xs transition-colors cursor-pointer"
                >
                  <ScanLine className="w-3.5 h-3.5" />
                  <span>Scan Barcode (USB / Mobile)</span>
                </button>
              )}
            </div>
            <div className="relative mb-2 w-full min-w-[220px]">
              <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                placeholder="Search by code, barcode, or item description..."
                value={searchItemQuery}
                onChange={(e) => setSearchItemQuery(e.target.value)}
                className="w-full pl-9 pr-8 py-2.5 bg-slate-50 hover:bg-white focus:bg-white border border-slate-300 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 rounded-xl text-xs sm:text-sm font-semibold text-slate-900 placeholder:text-slate-400 transition-all shadow-2xs focus:outline-none"
              />
              {searchItemQuery && (
                <button
                  type="button"
                  onClick={() => setSearchItemQuery('')}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 p-0.5 rounded-full hover:bg-slate-200 text-xs font-bold cursor-pointer"
                  title="Clear Search"
                >
                  ✕
                </button>
              )}
            </div>

            {selectedSitePendingRepairs.length > 0 && (
              <div className="mb-2 px-3 py-2 rounded-lg bg-amber-50 border border-amber-300 text-[11px] font-semibold text-amber-900 flex items-center gap-2">
                <AlertTriangle className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                <span>
                  <strong>{selectedSitePendingRepairs.length}</strong> Pending Repair item(s)/serial(s) at{' '}
                  <strong>{selectedSite?.name || 'this site'}</strong> are strictly excluded from Team Issue until repaired.
                </span>
              </div>
            )}

            {/* Live Search Results List */}
            <div className="max-h-56 overflow-y-auto border border-slate-200 rounded-lg divide-y divide-slate-100">
              {searchableItems.length === 0 ? (
                <div className="p-4 text-center text-xs text-slate-400">
                  No items matched your query.
                </div>
              ) : (
                searchableItems.map((item) => {
                  const stock = getSiteItemStock(selectedSiteId, item.id);
                  const isAlreadyAdded = dispatchItemsList.some((r) => r.itemId === item.id);
                  const isOutOfStock = stock.availableBalance <= 0;

                  return (
                    <div
                      key={item.id}
                      className="p-2.5 flex items-center justify-between gap-2.5 hover:bg-slate-50 transition-colors"
                    >
                      <div className="flex items-center gap-2.5 min-w-0 pr-2">
                        {item.imageUrl ? (
                          <img
                            src={item.imageUrl}
                            alt={item.itemName}
                            className="w-9 h-9 rounded-lg object-cover border border-slate-200 bg-white shrink-0 shadow-2xs"
                          />
                        ) : (
                          <div className="w-9 h-9 rounded-lg border border-slate-200 bg-slate-100 flex items-center justify-center shrink-0 text-slate-400">
                            <Package className="w-4 h-4" />
                          </div>
                        )}
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <span className="font-mono font-semibold text-slate-900 text-xs">{item.itemCode}</span>
                            <span className="text-[11px] text-slate-500">· {item.category}</span>
                          </div>
                          <div className="text-xs text-slate-700 truncate font-medium">{item.itemName}</div>
                        </div>
                      </div>

                      <div className="flex items-center gap-3 shrink-0">
                        {/* Live Site Stock with Low Stock Bold Red Indicator & Excluded Pending Repair Badge */}
                        <div className="text-right space-y-0.5">
                          <StockBalanceCell
                            balance={stock.availableBalance}
                            threshold={stock.threshold}
                            unit={item.unit}
                            showThresholdHint={false}
                          />
                          {(stock.needsRepairBalance || 0) > 0 && (
                            <div
                              className="inline-flex items-center px-1.5 py-0.5 rounded bg-amber-100 text-amber-900 border border-amber-300 font-mono text-[9.5px] font-bold"
                              title="Segregated in Pending Repair — excluded from selectable stock for Field Teams"
                            >
                              Pending Repair: {formatNumber(stock.needsRepairBalance || 0)} (Excl.)
                            </div>
                          )}
                        </div>

                        {/* The "+" (Plus) Button requirement */}
                        <button
                          type="button"
                          disabled={isAlreadyAdded || isOutOfStock}
                          onClick={() => handleAddItemToDispatch(item)}
                          className={`w-7 h-7 rounded-lg flex items-center justify-center transition-colors shadow-xs ${
                            isAlreadyAdded
                              ? 'bg-slate-100 text-slate-400 cursor-not-allowed'
                              : isOutOfStock
                              ? 'bg-slate-100 text-slate-300 cursor-not-allowed'
                              : 'bg-emerald-600 hover:bg-emerald-700 text-white'
                          }`}
                          title={isAlreadyAdded ? 'Already added' : isOutOfStock ? 'Out of stock at this branch' : 'Add to dispatch list'}
                        >
                          <Plus className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>

        {/* Right Column: Dispatch Manifest List & Immediate Issuance */}
        <div className="lg:col-span-6 bg-white rounded-xl border border-slate-200 p-5 shadow-xs flex flex-col justify-between space-y-4">
          <div>
            <div className="flex items-center justify-between pb-2 border-b border-slate-100">
              <div className="flex items-center gap-2">
                <FileText className="w-4 h-4 text-slate-700" />
                <h2 className="font-semibold text-sm text-slate-900">Step 2: Dispatch List & Quantities</h2>
              </div>
              <span className="text-xs font-mono text-slate-500">
                {dispatchItemsList.length} item{dispatchItemsList.length !== 1 ? 's' : ''} added
              </span>
            </div>

            {dispatchItemsList.length === 0 ? (
              <div className="py-16 text-center text-slate-400 text-xs border border-dashed border-slate-200 rounded-lg mt-4">
                No items added yet. Search items on the left and click the{' '}
                <strong className="text-slate-700">"+"</strong> button to assemble the daily dispatch manifest.
              </div>
            ) : (
              <div className="mt-3 border border-slate-200 rounded-lg overflow-hidden">
                <table className="w-full text-xs text-left">
                  <thead className="bg-slate-50 text-slate-700 font-semibold border-b border-slate-200">
                    <tr>
                      <th className="py-2.5 px-3">Item</th>
                      <th className="py-2.5 px-3 text-right">Site Avail.</th>
                      <th className="py-2.5 px-3 text-right">Issue Quantity</th>
                      <th className="py-2.5 px-2 text-center">Del</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {dispatchItemsList.map((row) => {
                      const itm = items.find((i) => i.id === row.itemId);
                      const stock = getSiteItemStock(selectedSiteId, row.itemId);
                      const qtyNum = Number(row.quantity || 0);
                      const isExceeding = qtyNum > stock.availableBalance;
                      const isRowSerialized = Boolean(itm && isSerializedAssetItem(itm));
                      const srcLocType = selectedSite?.isMainWarehouse
                        ? 'HQ'
                        : selectedSite && isSubSite(selectedSite)
                        ? 'Sub-Site'
                        : 'Region';
                      const srcLocId = selectedSite?.isMainWarehouse ? 'MAIN' : selectedSiteId;

                      return (
                        <React.Fragment key={row.itemId}>
                          <tr className="hover:bg-slate-50">
                            <td className="py-2.5 px-3">
                              <div className="flex items-center gap-2.5 min-w-0">
                                {itm?.imageUrl ? (
                                  <img
                                    src={itm.imageUrl}
                                    alt={itm.itemName}
                                    className="w-8 h-8 rounded-lg object-cover border border-slate-200 bg-white shrink-0 shadow-2xs"
                                  />
                                ) : (
                                  <div className="w-8 h-8 rounded-lg border border-slate-200 bg-slate-100 flex items-center justify-center shrink-0 text-slate-400">
                                    <Package className="w-3.5 h-3.5" />
                                  </div>
                                )}
                                <div className="min-w-0">
                                  <div className="flex items-center gap-1.5 flex-wrap">
                                    <span className="font-mono font-semibold text-slate-900">{itm?.itemCode}</span>
                                    {isRowSerialized && (
                                      <span className="px-1.5 py-0.5 rounded bg-indigo-50 text-indigo-800 border border-indigo-200 text-[9.5px] font-bold uppercase">
                                        Serialized
                                      </span>
                                    )}
                                  </div>
                                  <div className="text-[10px] text-slate-500 truncate max-w-[160px]">{itm?.itemName}</div>
                                </div>
                              </div>
                            </td>
                            <td className="py-2.5 px-3 text-right font-mono text-slate-600">
                              {formatNumber(stock.availableBalance)} {itm?.unit}
                            </td>
                            <td className="py-2.5 px-3 text-right">
                              <div className="flex items-center justify-end gap-1">
                                <input
                                  type="number"
                                  min={getUnitMin(itm?.unit, isRowSerialized)}
                                  max={stock.availableBalance}
                                  step={getUnitStep(itm?.unit, isRowSerialized)}
                                  value={row.quantity}
                                  onChange={(e) =>
                                    handleQuantityChange(
                                      row.itemId,
                                      e.target.value === '' ? '' : Number(e.target.value)
                                    )
                                  }
                                  placeholder="0"
                                  className={`w-24 px-2 py-1 border rounded text-xs font-mono font-bold text-right focus:outline-none ${
                                    isExceeding
                                      ? 'border-red-500 bg-red-50 text-red-700'
                                      : 'border-slate-300 focus:ring-2 focus:ring-slate-900'
                                  }`}
                                  required
                                />
                                <span className="text-[11px] text-slate-500">{itm?.unit}</span>
                              </div>
                              {isExceeding && (
                                <div className="text-[10px] text-red-600 font-semibold mt-0.5 text-right">
                                  Exceeds available stock!
                                </div>
                              )}
                            </td>
                            <td className="py-2.5 px-2 text-center">
                              <button
                                type="button"
                                onClick={() => handleRemoveDispatchItem(row.itemId)}
                                className="text-slate-400 hover:text-red-600 p-1"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </td>
                          </tr>
                          {isRowSerialized && qtyNum > 0 && srcLocId && (
                            <tr className="bg-slate-50/70">
                              <td colSpan={4} className="p-2.5">
                                <SerialUnitSelector
                                  itemId={row.itemId}
                                  itemName={itm?.itemName}
                                  locationType={srcLocType}
                                  locationId={srcLocId}
                                  locationLabel={selectedSite?.name || 'Site Yard'}
                                  requiredQty={Math.floor(qtyNum)}
                                  selectedSerials={row.serialNumbers || []}
                                  onChange={(nextSerials) => handleSerialsChange(row.itemId, nextSerials)}
                                  compact
                                />
                              </td>
                            </tr>
                          )}
                        </React.Fragment>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {/* Action to Issue and Generate Issue Note */}
          <div className="pt-4 border-t border-slate-200">
            <div className="flex items-center justify-between text-xs text-slate-600 mb-3">
              <span>Automatic Action:</span>
              <span className="font-medium text-slate-900">
                Deducts Site Stock in real-time & updates Team In-Hand Balance
              </span>
            </div>

            <SplitActionButton
              type="button"
              tone="sky"
              size="lg"
              icon={Send}
              disabled={isSubmitting || !dispatchItemsList.length || !selectedTeamId || hasIncompleteSerials}
              onClick={handleProcessDispatch}
              className="w-full"
            >
              {isSubmitting ? 'Issuing Stock...' : 'Issue Stock & Generate Official Issue Note'}
            </SplitActionButton>
          </div>
        </div>
      </div>

      {/* Dispatched Issue Notes History */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
        <div className="p-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <h2 className="font-semibold text-sm text-slate-900">Official Issue Notes Issued ({visibleIssues.length})</h2>
            <span className="text-xs text-slate-500">· Immutable daily dispatch record</span>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-slate-50 text-slate-700 font-bold border-b border-slate-200 text-xs uppercase tracking-wider">
              <tr>
                <th className="py-3 px-2.5">Issue Note #</th>
                <th className="py-3 px-2 w-24">Date & Time</th>
                <th className="py-3 px-2.5">Site Branch</th>
                <th className="py-3 px-2.5">Field Team</th>
                <th className="py-3 px-2.5">Work Order</th>
                <th className="py-3 px-3 min-w-[340px]">Materials Dispatched</th>
                <th className="py-3 px-2.5">Issued By</th>
                <th className="py-3 px-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {visibleIssues.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-8 text-center text-slate-400 text-sm">
                    No issues logged yet.
                  </td>
                </tr>
              ) : (
                issuesPagination.paginatedItems.map((iss) => {
                  const s = sites.find((site) => site.id === iss.siteId);
                  const t = teams.find((team) => team.id === iss.teamId);
                  const dtParts = formatDateTimeParts(iss.issueDate);

                  return (
                    <tr key={iss.id} className="hover:bg-slate-50">
                      <td className="py-3.5 px-3 font-mono whitespace-nowrap align-top ledger-stripe-sky">
                        <span className="project-code-font text-[12px] px-2.5 py-1 rounded-lg bg-slate-900 text-white font-semibold inline-block">
                          {iss.issueNoteNumber}
                        </span>
                      </td>
                      <td className="py-3.5 px-2 text-slate-600 whitespace-nowrap font-mono text-xs align-top leading-tight">
                        <div className="font-semibold text-slate-800">{dtParts.date}</div>
                        {dtParts.time && <div className="text-[11px] text-slate-500 mt-0.5">{dtParts.time}</div>}
                      </td>
                      <td className="py-3.5 px-2.5 text-slate-800 whitespace-nowrap font-bold align-top">
                        {s?.name}
                      </td>
                      <td className="py-3.5 px-2.5 whitespace-nowrap align-top">
                        <span className="font-bold text-blue-700">{t?.teamName || 'Team'}</span>
                        <div className="text-xs text-slate-500 mt-0.5">Lead: {t?.teamLeaderName}</div>
                      </td>
                      <td className="py-3.5 px-2.5 font-mono font-semibold text-slate-900 whitespace-nowrap align-top">
                        {iss.workOrderRef}
                      </td>
                      <td className="py-3.5 px-3 align-top min-w-[340px]">
                        <div className="space-y-1.5">
                          {iss.items.map((row) => {
                            const itm = items.find((i) => i.id === row.itemId);
                            return (
                              <div
                                key={row.itemId}
                                className="bg-slate-50/90 px-2.5 py-1.5 rounded-lg border border-slate-200/80 text-slate-800 space-y-1"
                              >
                                <div className="flex items-center justify-between gap-3">
                                  <div className="flex items-center gap-2 min-w-0">
                                    <span className="project-code-font font-semibold text-slate-800 bg-white px-1.5 py-0.5 rounded text-[11.5px] border border-slate-200 shrink-0 whitespace-nowrap">
                                      {itm?.itemCode}
                                    </span>
                                    <span className="font-semibold text-slate-900 text-[13px] truncate" title={itm?.itemName || 'Material Item'}>
                                      {itm?.itemName || 'Material Item'}
                                    </span>
                                  </div>
                                  <span className="project-code-font font-bold text-teal-700 text-[12.5px] shrink-0 whitespace-nowrap">
                                    {formatNumber(row.quantity)} {itm?.unit}
                                  </span>
                                </div>
                                {row.serialNumbers && row.serialNumbers.length > 0 && (
                                  <div className="flex flex-wrap gap-1 pt-0.5">
                                    {row.serialNumbers.map((sn) => (
                                      <span
                                        key={sn}
                                        className="px-1.5 py-0.5 rounded bg-indigo-50 text-indigo-800 border border-indigo-200 font-mono text-[10px] font-bold"
                                      >
                                        {sn}
                                      </span>
                                    ))}
                                  </div>
                                )}
                              </div>
                            );
                          })}
                        </div>
                      </td>
                      <td className="py-3.5 px-2.5 text-slate-600 text-xs align-top max-w-[130px] leading-snug">
                        {iss.issuedBy}
                      </td>
                      <td className="py-3.5 px-3 text-right whitespace-nowrap align-top">
                        <div className="flex items-center justify-end gap-1.5">
                          <button
                            onClick={() => setSelectedIssueForPrint(iss)}
                            className="px-2.5 py-1 rounded bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-medium flex items-center gap-1"
                            title="Print Note"
                          >
                            <Printer className="w-3.5 h-3.5" />
                            <span>Print Note</span>
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
        <TablePaginationBar
          currentPage={issuesPagination.currentPage}
          totalPages={issuesPagination.totalPages}
          totalItems={issuesPagination.totalItems}
          pageSize={issuesPagination.pageSize}
          startIndex={issuesPagination.startIndex}
          endIndex={issuesPagination.endIndex}
          onPageChange={issuesPagination.setCurrentPage}
          onPageSizeChange={issuesPagination.setPageSize}
          itemLabel="issue notes"
        />
      </div>

      {/* Official Issue Note Printable Modal */}
      {selectedIssueForPrint && (
        <PrintableDocumentModal
          document={{ type: 'ISSUE_NOTE', data: selectedIssueForPrint }}
          onClose={() => setSelectedIssueForPrint(null)}
        />
      )}

      {/* Barcode Scanner Modal */}
      <BarcodeScannerModal
        isOpen={scannerOpen}
        onClose={() => setScannerOpen(false)}
        mode="select"
        siteId={selectedSiteId}
        title="Scan Barcode to Dispatch Item to Team"
        subtitle="Scan via USB Gun or Mobile Camera — adds or increments item in the dispatch manifest"
        onSelectItem={(item) => {
          handleAddItemToDispatch(item, true);
        }}
      />
    </div>
  );
};
