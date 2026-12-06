import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  Send,
  Plus,
  Search,
  Trash2,
  Printer,
  CheckCircle2,
  GitBranch,
  Building2,
  AlertTriangle,
  FileText,
  Lock,
  ScanLine,
  Package,
  ArrowRight,
  Clock,
  Check,
} from 'lucide-react';
import { useStock } from '../../context/StockContext';
import {
  StockTransferRequest,
  RequestPriority,
  Item,
  isCentralOrAllSiteAdmin,
  isUserAllSites,
  getUserAssignedSiteIds,
  userHasSiteAccess,
  sortSitesHierarchically,
  isSubSite,
  getChildSubSites,
} from '../../types';
import { formatNumber, formatDateTimeParts } from '../../utils/exportUtils';
import { PrintableDocumentModal } from '../common/PrintableDocumentModal';
import { StockBalanceCell } from '../common/LowStockIndicator';
import { BarcodeScannerModal } from '../common/BarcodeScannerModal';
import { SiteSelector } from '../common/SiteSelector';
import {
  useUsbBarcodeScanner,
  matchItemByScannedCode,
  playScanBeep,
} from '../../utils/barcodeUtils';
import { DEFAULT_PAGE_SIZE, TablePaginationBar, usePagination } from '../common/TablePaginationBar';
import { SplitActionButton } from '../common/SplitActionButton';
import { isSerializedAssetItem } from '../../utils/itemTypeUtils';
import { isDiscreteUnit, getUnitStep, getUnitMin } from '../../utils/quantityUnitUtils';
import { SerialUnitSelector } from '../common/SerialUnitSelector';

interface IssueToSubSitesViewProps {
  initialSourceSiteId?: string;
}

export const IssueToSubSitesView: React.FC<IssueToSubSitesViewProps> = ({ initialSourceSiteId }) => {
  const {
    sites,
    activeSites,
    items,
    activeItems,
    stockRequests,
    currentUser,
    getSiteItemStock,
    issueStockToSubSite,
    config,
  } = useStock();

  const [selectedTransferForPrint, setSelectedTransferForPrint] = useState<StockTransferRequest | null>(null);
  const [scannerOpen, setScannerOpen] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const submitLockRef = useRef(false);

  // Check if current user is restricted to specific site(s)
  const isAllSitesUser = isUserAllSites(currentUser) || isCentralOrAllSiteAdmin(currentUser.role);
  const isSiteRestricted = !isAllSitesUser;
  const userAssignedSiteIds = getUserAssignedSiteIds(currentUser, activeSites);

  // Eligible Regional Site Branches (non-Main Warehouse, non-Sub-Site)
  const regionalBranchSites = useMemo(() => {
    const ordered = sortSitesHierarchically(activeSites).filter(
      (s) => !s.isMainWarehouse && !isSubSite(s)
    );
    const filtered = isSiteRestricted
      ? ordered.filter((s) => userAssignedSiteIds.includes(s.id))
      : ordered;

    // Prioritize Regional Branches that already have at least 1 active child Sub-Site
    return [...filtered].sort((a, b) => {
      const aHasSubs = getChildSubSites(a.id, activeSites).length > 0 ? 0 : 1;
      const bHasSubs = getChildSubSites(b.id, activeSites).length > 0 ? 0 : 1;
      return aHasSubs - bHasSubs;
    });
  }, [activeSites, isSiteRestricted, userAssignedSiteIds]);

  const isSingleSiteLocked = isSiteRestricted && regionalBranchSites.length <= 1;
  const userAssignedSite = regionalBranchSites[0] || sites.find((s) => s.id === currentUser.siteId);

  const resolveInitialSourceSiteId = () => {
    if (
      initialSourceSiteId &&
      regionalBranchSites.some((s) => s.id === initialSourceSiteId)
    ) {
      return initialSourceSiteId;
    }
    return regionalBranchSites[0]?.id || '';
  };

  const [selectedSourceSiteId, setSelectedSourceSiteId] = useState<string>(resolveInitialSourceSiteId);

  // Sync if user clicked "Issue Stock to Sub-Site" directly from Site Branch Stock
  useEffect(() => {
    if (
      initialSourceSiteId &&
      regionalBranchSites.some((s) => s.id === initialSourceSiteId) &&
      initialSourceSiteId !== selectedSourceSiteId
    ) {
      setSelectedSourceSiteId(initialSourceSiteId);
      const nextSubs = getChildSubSites(initialSourceSiteId, activeSites);
      setSelectedSubSiteId(nextSubs[0]?.id || '');
      setDispatchItemsList([]);
      setErrorMessage('');
    }
  }, [initialSourceSiteId, regionalBranchSites, activeSites]);

  // Keep selectedSourceSiteId valid when permissions/sites change
  useEffect(() => {
    if (
      regionalBranchSites.length > 0 &&
      !regionalBranchSites.some((s) => s.id === selectedSourceSiteId)
    ) {
      const nextId = regionalBranchSites[0].id;
      setSelectedSourceSiteId(nextId);
      const nextSubs = getChildSubSites(nextId, activeSites);
      setSelectedSubSiteId(nextSubs[0]?.id || '');
      setDispatchItemsList([]);
    }
  }, [regionalBranchSites, selectedSourceSiteId, activeSites]);

  const childSubSites = useMemo(
    () => (selectedSourceSiteId ? getChildSubSites(selectedSourceSiteId, activeSites) : []),
    [selectedSourceSiteId, activeSites]
  );

  const [selectedSubSiteId, setSelectedSubSiteId] = useState<string>(childSubSites[0]?.id || '');

  useEffect(() => {
    if (!childSubSites.some((s) => s.id === selectedSubSiteId)) {
      setSelectedSubSiteId(childSubSites[0]?.id || '');
    }
  }, [childSubSites, selectedSubSiteId]);

  const [purpose, setPurpose] = useState('');
  const [priority, setPriority] = useState<RequestPriority>('Normal');
  const [autoAccept, setAutoAccept] = useState(true);

  const [searchItemQuery, setSearchItemQuery] = useState('');
  const [dispatchItemsList, setDispatchItemsList] = useState<
    Array<{ itemId: string; quantity: number | ''; serialNumbers?: string[] }>
  >([]);
  const [errorMessage, setErrorMessage] = useState('');
  const [successToast, setSuccessToast] = useState<string | null>(null);

  const handleSourceSiteChange = (newSourceId: string) => {
    if (isSiteRestricted && !regionalBranchSites.some((s) => s.id === newSourceId)) return;
    setSelectedSourceSiteId(newSourceId);
    const nextSubs = getChildSubSites(newSourceId, activeSites);
    setSelectedSubSiteId(nextSubs[0]?.id || '');
    setDispatchItemsList([]);
    setErrorMessage('');
  };

  // Search items available at the selected Regional Site Branch
  const searchableItems = useMemo(() => {
    if (!selectedSourceSiteId) return [];
    const query = searchItemQuery.toLowerCase().trim();
    return activeItems.filter((i) => {
      const stock = getSiteItemStock(selectedSourceSiteId, i.id);
      if (stock.availableBalance <= 0) return false;
      if (!query) return true;
      return (
        i.itemCode.toLowerCase().includes(query) ||
        (i.barcode && i.barcode.toLowerCase().includes(query)) ||
        i.itemName.toLowerCase().includes(query) ||
        i.category.toLowerCase().includes(query)
      );
    });
  }, [activeItems, selectedSourceSiteId, searchItemQuery, getSiteItemStock]);

  const handleAddItemToDispatch = (item: Item, fromBarcodeScan = false) => {
    setErrorMessage('');
    if (!selectedSourceSiteId) {
      setErrorMessage('Please select a Regional Site Branch first.');
      return;
    }
    const siteStock = getSiteItemStock(selectedSourceSiteId, item.id);
    if (siteStock.availableBalance <= 0) {
      setErrorMessage(`Cannot add ${item.itemCode}: zero available balance at this Regional Branch.`);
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
      setSuccessToast(`Scanned & added to Sub-Site dispatch: [${item.itemCode}] ${item.itemName}`);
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

  const hasExceedingQty = dispatchItemsList.some((row) => {
    if (!selectedSourceSiteId) return false;
    const stock = getSiteItemStock(selectedSourceSiteId, row.itemId);
    return Number(row.quantity || 0) > stock.availableBalance;
  });

  const hasIncompleteSerials = dispatchItemsList.some((row) => {
    const itm = items.find((i) => i.id === row.itemId);
    if (!itm || !isSerializedAssetItem(itm)) return false;
    const qtyNum = Number(row.quantity || 0);
    if (!Number.isInteger(qtyNum) || qtyNum <= 0) return true;
    return (row.serialNumbers || []).length !== qtyNum;
  });

  const handleProcessSubSiteIssue = (e: React.FormEvent) => {
    e.preventDefault();
    if (submitLockRef.current || isSubmitting) return;
    setErrorMessage('');

    if (!selectedSourceSiteId) {
      setErrorMessage('Please select a source Regional Site Branch.');
      return;
    }

    if (isSiteRestricted && !userHasSiteAccess(currentUser, selectedSourceSiteId, activeSites)) {
      setErrorMessage(
        `Access restricted: You can only issue stock from your assigned Regional Branch (${
          regionalBranchSites.map((s) => s.name).join(', ') || userAssignedSite?.name || 'none'
        }).`
      );
      return;
    }

    if (!selectedSubSiteId) {
      setErrorMessage('Please select a destination Child Sub-Site.');
      return;
    }

    if (!dispatchItemsList.length) {
      setErrorMessage('Please add at least one item using the "+" button.');
      return;
    }

    for (const r of dispatchItemsList) {
      const itm = items.find((i) => i.id === r.itemId);
      const stock = getSiteItemStock(selectedSourceSiteId, r.itemId);
      const qtyNum = Number(r.quantity || 0);
      if (!qtyNum || qtyNum <= 0) {
        setErrorMessage(`Please enter a valid quantity greater than zero for ${itm?.itemCode || 'item'}.`);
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
          `Insufficient stock at Regional Branch for ${itm?.itemCode}. Available: ${stock.availableBalance} ${itm?.unit}, requested: ${qtyNum}.`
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

    submitLockRef.current = true;
    setIsSubmitting(true);
    try {
      const newTransfer = issueStockToSubSite({
        sourceSiteId: selectedSourceSiteId,
        subSiteId: selectedSubSiteId,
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
        purpose: purpose.trim() || undefined,
        priority,
        autoAccept,
      });

      const destSub = sites.find((s) => s.id === selectedSubSiteId);
      setSuccessToast(
        `Issued ${newTransfer.requestNoteNumber} from ${selectedSourceSite?.name || 'Regional Branch'} to Sub-Site ${
          destSub?.name || ''
        } (${newTransfer.status}).`
      );
      setSelectedTransferForPrint(newTransfer);

      // Reset form
      setDispatchItemsList([]);
      setPurpose('');
      setPriority('Normal');
    } catch (err: any) {
      setErrorMessage(err?.message || 'Could not issue stock to Sub-Site.');
    } finally {
      submitLockRef.current = false;
      setIsSubmitting(false);
    }
  };

  const selectedSourceSite = sites.find((s) => s.id === selectedSourceSiteId);
  const selectedSubSite = sites.find((s) => s.id === selectedSubSiteId);

  // History: all Sub-Site transfers originating from a Regional Site Branch
  const visibleSubSiteTransfers = useMemo(() => {
    return stockRequests
      .filter((req) => {
        if (!req.sourceSiteId) return false;
        const srcSite = sites.find((s) => s.id === req.sourceSiteId);
        if (!srcSite || srcSite.isMainWarehouse || isSubSite(srcSite)) return false;
        if (!isSiteRestricted) return true;
        return (
          userHasSiteAccess(currentUser, req.sourceSiteId, activeSites) ||
          userHasSiteAccess(currentUser, req.siteId, activeSites)
        );
      })
      .sort((a, b) => new Date(b.requestedDate).getTime() - new Date(a.requestedDate).getTime());
  }, [stockRequests, sites, isSiteRestricted, currentUser, activeSites]);

  const transfersPagination = usePagination(visibleSubSiteTransfers, DEFAULT_PAGE_SIZE);

  return (
    <div className="space-y-6">
      {/* Toast */}
      {successToast && (
        <div className="bg-emerald-800 text-white px-4 py-2.5 rounded-lg text-xs font-medium flex items-center justify-between shadow-md">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-300" />
            <span>{successToast}</span>
          </div>
          <button onClick={() => setSuccessToast(null)} className="text-emerald-200 hover:text-white cursor-pointer">
            ✕
          </button>
        </div>
      )}

      {/* Header */}
      <div className="relative bg-gradient-to-r from-slate-900 via-sky-950 to-slate-900 text-white rounded-2xl p-6 sm:p-7 border border-slate-800 shadow-sm overflow-hidden">
        <div className="absolute top-0 right-0 -mt-8 -mr-8 w-64 h-64 rounded-full bg-sky-500/15 blur-3xl pointer-events-none" />
        <div className="absolute bottom-0 left-1/3 -mb-8 w-64 h-64 rounded-full bg-indigo-500/10 blur-3xl pointer-events-none" />

        <div className="relative z-10 space-y-1.5 max-w-3xl">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-sky-500/15 text-sky-300 border border-sky-500/30 text-[11px] font-bold tracking-wider uppercase">
            <span>Site Operations</span>
            <span aria-hidden="true" className="text-sky-400/50">·</span>
            <span className="text-sky-200">Regional Branch → Sub-Site Transfer</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight">
            Issue to Sub-Sites (Branch Transfer)
          </h1>
          <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
            Select a <strong>Regional Site Branch</strong> and one of its linked <strong>Child Sub-Sites</strong>, click the{' '}
            <strong>"+" (Plus)</strong> button or scan barcodes to assemble items, and issue stock directly from the Regional
            Yard with an official <strong>Sub-Site Transfer Note</strong>.
          </p>
        </div>
      </div>

      {/* Guidance Banner */}
      <div className="bg-gradient-to-r from-sky-500/10 via-sky-500/5 to-indigo-500/10 border-2 border-sky-500/30 rounded-xl p-4 shadow-2xs flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-start sm:items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-sky-600 text-white flex items-center justify-center shrink-0 shadow-2xs font-bold">
            <GitBranch className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="text-xs font-black uppercase tracking-wider text-sky-950 bg-sky-200/80 px-2 py-0.5 rounded border border-sky-300">
                Branch Hierarchy Rule
              </span>
            </div>
            <h2 className="text-xs sm:text-sm font-black text-sky-950 mt-1">
              Regional Branches issue stock exclusively to their registered Child Sub-Sites.
            </h2>
            <p className="text-[11px] text-sky-900 font-semibold mt-0.5">
              Quantities are deducted from the parent Regional Branch inventory immediately and credited to the destination Sub-Site yard (or held In-Transit for gate verification).
            </p>
          </div>
        </div>

        <div className="shrink-0 self-end sm:self-center">
          <span className="text-[10px] font-extrabold text-sky-900 bg-white border border-sky-300 px-3 py-1.5 rounded-lg shadow-2xs block">
            Parent → Sub-Site Direct Dispatch
          </span>
        </div>
      </div>

      {/* Main Dispatch Creation Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left Column: Form & Item Search with "+" Button */}
        <div className="lg:col-span-6 bg-white rounded-xl border border-slate-200 p-5 shadow-xs space-y-4">
          <div className="flex items-center gap-2 pb-2 border-b border-slate-100">
            <Send className="w-4 h-4 text-sky-700" />
            <h2 className="font-semibold text-sm text-slate-900">
              Step 1: Select Regional Branch, Sub-Site &amp; Search Inventory
            </h2>
          </div>

          {errorMessage && (
            <div className="p-3 bg-red-50 border border-red-200 rounded-lg text-xs text-red-700 font-medium flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-red-600 shrink-0" />
              <span>{errorMessage}</span>
            </div>
          )}

          {/* Source Regional Branch and Target Sub-Site Pickers */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="block text-xs font-semibold text-slate-700">From Regional Branch *</label>
                {isSiteRestricted && (
                  <span className="text-[10px] font-bold text-amber-800 bg-amber-100 border border-amber-300 px-1.5 py-0.5 rounded flex items-center gap-1 shadow-2xs">
                    <Lock className="w-2.5 h-2.5 text-amber-700" />
                    <span>{regionalBranchSites.length > 1 ? `${regionalBranchSites.length} Assigned` : 'Assigned Only'}</span>
                  </span>
                )}
              </div>
              <SiteSelector
                value={selectedSourceSiteId}
                onChange={(val) => handleSourceSiteChange(val)}
                sites={regionalBranchSites}
                allSites={activeSites}
                includeAllOption={false}
                disabled={isSingleSiteLocked || regionalBranchSites.length === 0}
              />
              {regionalBranchSites.length === 0 && (
                <p className="text-[10px] text-amber-700 mt-1">
                  No Regional Site Branches are available for your account.
                </p>
              )}
            </div>

            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="block text-xs font-bold text-slate-700">To Child Sub-Site *</label>
                <span className="text-[10px] font-bold text-sky-900 bg-sky-100 border border-sky-300 px-1.5 py-0.5 rounded shadow-2xs">
                  {childSubSites.length} Linked
                </span>
              </div>
              <select
                value={selectedSubSiteId}
                onChange={(e) => setSelectedSubSiteId(e.target.value)}
                disabled={childSubSites.length === 0}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs bg-white focus:ring-2 focus:ring-sky-600 focus:outline-none font-semibold text-slate-900 disabled:bg-slate-50 disabled:text-slate-400"
              >
                {childSubSites.length === 0 ? (
                  <option value="">No sub-sites under {selectedSourceSite?.name || 'this branch'}</option>
                ) : (
                  childSubSites.map((sub) => (
                    <option key={sub.id} value={sub.id}>
                      ↳ {sub.name} ({sub.location || 'Sub-Site'})
                    </option>
                  ))
                )}
              </select>
              {childSubSites.length === 0 && selectedSourceSite && (
                <p className="text-[10px] text-amber-700 mt-1">
                  No child Sub-Sites registered under <strong>{selectedSourceSite.name}</strong>. Add one under Master Registrations → Site Branches.
                </p>
              )}
            </div>
          </div>

          {/* Selected Route Summary Card */}
          {selectedSourceSite && selectedSubSite && (
            <div className="border rounded-lg p-3 text-xs flex flex-wrap items-center justify-between gap-2 bg-sky-50/70 border-sky-200 text-sky-950">
              <div className="space-y-0.5">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="font-bold text-slate-900">{selectedSourceSite.name}</span>
                  <ArrowRight className="w-3.5 h-3.5 text-sky-600" />
                  <span className="font-extrabold text-sky-800">{selectedSubSite.name}</span>
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-extrabold bg-sky-100 text-sky-900 border border-sky-300">
                    Sub-Site Transfer
                  </span>
                </div>
                <div className="text-[11px] text-slate-600">
                  Sub-Site Location: {selectedSubSite.location || 'N/A'} · Supervisor: {selectedSubSite.supervisorName || 'Unassigned'} · Tel:{' '}
                  {selectedSubSite.contactNumber || 'N/A'}
                </div>
              </div>
              <Building2 className="w-5 h-5 shrink-0 text-sky-600" />
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Purpose / Transfer Reference
              </label>
              <input
                type="text"
                value={purpose}
                onChange={(e) => setPurpose(e.target.value)}
                placeholder={`e.g. Sub-site stock allocation from ${selectedSourceSite?.name || 'Regional Yard'}`}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs focus:ring-2 focus:ring-sky-600 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Priority</label>
              <select
                value={priority}
                onChange={(e) => setPriority(e.target.value as RequestPriority)}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs font-semibold bg-white focus:ring-2 focus:ring-sky-600 focus:outline-none"
              >
                <option value="Normal">Normal</option>
                <option value="Urgent">Urgent</option>
                <option value="Emergency">Emergency</option>
              </select>
            </div>
          </div>

          <label className="flex items-center gap-2.5 p-3 rounded-xl bg-sky-50 border border-sky-200 text-xs text-sky-950 cursor-pointer">
            <input
              type="checkbox"
              checked={autoAccept}
              onChange={(e) => setAutoAccept(e.target.checked)}
              className="rounded border-sky-400 text-sky-700 focus:ring-sky-600"
            />
            <span>
              <strong>Immediate Receive into Sub-Site Yard</strong>{' '}
              <span className="text-sky-800">
                (uncheck to mark shipment as In-Transit for Sub-Site gate verification)
              </span>
            </span>
          </label>

          {/* Search Items in Regional Site Inventory with "+" Button & Barcode Scanner */}
          <div className="pt-2 border-t border-slate-100">
            <div className="flex items-center justify-between gap-2 mb-1.5">
              <label className="block text-xs font-semibold text-slate-800">
                Search or Scan Regional Inventory (Click <span className="text-emerald-700 font-bold">+</span> to Add):
              </label>
              {config.barcodeEnabled !== false && (
                <button
                  type="button"
                  onClick={() => setScannerOpen(true)}
                  disabled={!selectedSourceSiteId}
                  className="px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white text-[11px] font-bold flex items-center gap-1 shadow-2xs transition-colors cursor-pointer"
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
                className="w-full pl-9 pr-8 py-2.5 bg-slate-50 hover:bg-white focus:bg-white border border-slate-300 focus:border-sky-500 focus:ring-2 focus:ring-sky-500/20 rounded-xl text-xs sm:text-sm font-semibold text-slate-900 placeholder:text-slate-400 transition-all shadow-2xs focus:outline-none"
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

            {/* Live Search Results List */}
            <div className="max-h-56 overflow-y-auto border border-slate-200 rounded-lg divide-y divide-slate-100">
              {searchableItems.length === 0 ? (
                <div className="p-4 text-center text-xs text-slate-400">
                  {selectedSourceSiteId
                    ? 'No available stock items matched your query at this Regional Branch.'
                    : 'Select a Regional Branch to browse available inventory.'}
                </div>
              ) : (
                searchableItems.map((item) => {
                  const stock = getSiteItemStock(selectedSourceSiteId, item.id);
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
                        <div className="text-right">
                          <StockBalanceCell
                            balance={stock.availableBalance}
                            threshold={stock.threshold}
                            unit={item.unit}
                            showThresholdHint={false}
                          />
                        </div>

                        <button
                          type="button"
                          disabled={isAlreadyAdded || isOutOfStock}
                          onClick={() => handleAddItemToDispatch(item)}
                          className={`w-7 h-7 rounded-lg flex items-center justify-center transition-colors shadow-xs ${
                            isAlreadyAdded
                              ? 'bg-slate-100 text-slate-400 cursor-not-allowed'
                              : isOutOfStock
                              ? 'bg-slate-100 text-slate-300 cursor-not-allowed'
                              : 'bg-emerald-600 hover:bg-emerald-700 text-white cursor-pointer'
                          }`}
                          title={
                            isAlreadyAdded
                              ? 'Already added'
                              : isOutOfStock
                              ? 'Out of stock at this branch'
                              : 'Add to sub-site dispatch list'
                          }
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

        {/* Right Column: Sub-Site Dispatch Manifest List & Immediate Issuance */}
        <div className="lg:col-span-6 bg-white rounded-xl border border-slate-200 p-5 shadow-xs flex flex-col justify-between space-y-4">
          <div>
            <div className="flex items-center justify-between pb-2 border-b border-slate-100">
              <div className="flex items-center gap-2">
                <FileText className="w-4 h-4 text-slate-700" />
                <h2 className="font-semibold text-sm text-slate-900">Step 2: Dispatch List &amp; Quantities</h2>
              </div>
              <span className="text-xs font-mono text-slate-500">
                {dispatchItemsList.length} item{dispatchItemsList.length !== 1 ? 's' : ''} added
              </span>
            </div>

            {dispatchItemsList.length === 0 ? (
              <div className="py-16 text-center text-slate-400 text-xs border border-dashed border-slate-200 rounded-lg mt-4">
                No items added yet. Search items on the left and click the{' '}
                <strong className="text-slate-700">"+"</strong> button to assemble the Sub-Site transfer manifest.
              </div>
            ) : (
              <div className="mt-3 border border-slate-200 rounded-lg overflow-hidden">
                <table className="w-full text-xs text-left">
                  <thead className="bg-slate-50 text-slate-700 font-semibold border-b border-slate-200">
                    <tr>
                      <th className="py-2.5 px-3">Item</th>
                      <th className="py-2.5 px-3 text-right">Regional Avail.</th>
                      <th className="py-2.5 px-3 text-right">Issue Quantity</th>
                      <th className="py-2.5 px-2 text-center">Del</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {dispatchItemsList.map((row) => {
                      const itm = items.find((i) => i.id === row.itemId);
                      const stock = getSiteItemStock(selectedSourceSiteId, row.itemId);
                      const qtyNum = Number(row.quantity || 0);
                      const isExceeding = qtyNum > stock.availableBalance;
                      const isRowSerialized = Boolean(itm && isSerializedAssetItem(itm));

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
                                  <div className="text-[10px] text-slate-500 truncate max-w-[160px]">
                                    {itm?.itemName}
                                  </div>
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
                                      : 'border-slate-300 focus:ring-2 focus:ring-sky-600'
                                  }`}
                                  required
                                />
                                <span className="text-[11px] text-slate-500">{itm?.unit}</span>
                              </div>
                              {isExceeding && (
                                <div className="text-[10px] text-red-600 font-semibold mt-0.5 text-right">
                                  Exceeds Regional stock!
                                </div>
                              )}
                            </td>
                            <td className="py-2.5 px-2 text-center">
                              <button
                                type="button"
                                onClick={() => handleRemoveDispatchItem(row.itemId)}
                                className="text-slate-400 hover:text-red-600 p-1 cursor-pointer"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </td>
                          </tr>
                          {isRowSerialized && qtyNum > 0 && selectedSourceSiteId && (
                            <tr className="bg-slate-50/70">
                              <td colSpan={4} className="p-2.5">
                                <SerialUnitSelector
                                  itemId={row.itemId}
                                  itemName={itm?.itemName}
                                  locationType="Region"
                                  locationId={selectedSourceSiteId}
                                  locationLabel={selectedSourceSite?.name || 'Regional Branch'}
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

          {/* Action to Issue and Generate Sub-Site Transfer Note */}
          <div className="pt-4 border-t border-slate-200">
            <div className="flex items-center justify-between text-xs text-slate-600 mb-3 gap-2">
              <span>Automatic Action:</span>
              <span className="font-medium text-slate-900 text-right">
                {autoAccept
                  ? 'Deducts Regional Branch stock & adds directly to Sub-Site Yard'
                  : 'Deducts Regional Branch stock & dispatches In-Transit to Sub-Site'}
              </span>
            </div>

            <SplitActionButton
              type="button"
              tone="sky"
              size="lg"
              icon={Send}
              disabled={
                isSubmitting ||
                !dispatchItemsList.length ||
                !selectedSubSiteId ||
                !selectedSourceSiteId ||
                hasExceedingQty ||
                hasIncompleteSerials
              }
              onClick={handleProcessSubSiteIssue}
              className="w-full"
            >
              {isSubmitting ? 'Issuing to Sub-Site...' : 'Confirm & Issue Stock to Sub-Site'}
            </SplitActionButton>
          </div>
        </div>
      </div>

      {/* Sub-Site Issue Notes History */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
        <div className="p-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <h2 className="font-semibold text-sm text-slate-900">
              Sub-Site Transfer &amp; Issue Notes ({visibleSubSiteTransfers.length})
            </h2>
            <span className="text-xs text-slate-500">· Regional Branch to Child Sub-Site dispatches</span>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-slate-50 text-slate-700 font-bold border-b border-slate-200 text-xs uppercase tracking-wider">
              <tr>
                <th className="py-3 px-3 whitespace-nowrap">Transfer Note #</th>
                <th className="py-3 px-2 whitespace-nowrap">Date &amp; Time</th>
                <th className="py-3 px-2.5 whitespace-nowrap">From Branch</th>
                <th className="py-3 px-2.5 whitespace-nowrap">To Sub-Site</th>
                <th className="py-3 px-2.5 whitespace-nowrap">Purpose / Priority</th>
                <th className="py-3 px-3 min-w-[340px]">Materials Dispatched</th>
                <th className="py-3 px-2.5 whitespace-nowrap">Issued By</th>
                <th className="py-3 px-3 text-right whitespace-nowrap">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {visibleSubSiteTransfers.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-8 text-center text-slate-400 text-sm">
                    No Sub-Site transfers logged yet.
                  </td>
                </tr>
              ) : (
                transfersPagination.paginatedItems.map((req) => {
                  const sourceSite = sites.find((s) => s.id === req.sourceSiteId);
                  const destSubSite = sites.find((s) => s.id === req.siteId);
                  const dtParts = formatDateTimeParts(req.requestedDate);

                  return (
                    <tr key={req.id} className="hover:bg-slate-50">
                      <td
                        className={`py-3.5 px-3 font-mono whitespace-nowrap align-top ${
                          req.status === 'Rejected'
                            ? 'ledger-stripe-rose'
                            : req.status === 'Pending Approval'
                            ? 'ledger-stripe-amber'
                            : req.status === 'Accepted'
                            ? 'ledger-stripe-teal'
                            : req.requestCategory === 'foc'
                            ? 'ledger-stripe-violet'
                            : 'ledger-stripe-sky'
                        }`}
                      >
                        <div className="flex flex-col gap-1.5">
                          <span className="project-code-font text-[12px] px-2.5 py-1 rounded-lg bg-slate-900 text-white font-semibold w-fit">
                            {req.requestNoteNumber}
                          </span>
                          {req.status === 'Accepted' ? (
                            <span className="inline-flex items-center gap-1.5 text-[11px] font-sans font-semibold text-teal-700">
                              <span className="w-1.5 h-1.5 rounded-full bg-[#77b3aa] shrink-0" />
                              <span>Accepted</span>
                            </span>
                          ) : req.status === 'Approved / In-Transit' ? (
                            <span className="inline-flex items-center gap-1.5 text-[11px] font-sans font-semibold text-sky-700">
                              <span className="w-1.5 h-1.5 rounded-full bg-[#7ea8c4] shrink-0" />
                              <span>In-Transit</span>
                            </span>
                          ) : req.status === 'Pending Approval' ? (
                            <span className="inline-flex items-center gap-1.5 text-[11px] font-sans font-semibold text-amber-700">
                              <span className="w-1.5 h-1.5 rounded-full bg-[#cfa96e] shrink-0" />
                              <span>Pending</span>
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1.5 text-[11px] font-sans font-semibold text-rose-700">
                              <span className="w-1.5 h-1.5 rounded-full bg-[#cc8b92] shrink-0" />
                              <span>{req.status}</span>
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="py-3.5 px-2 text-slate-600 whitespace-nowrap font-mono text-xs align-top leading-tight">
                        <div className="font-semibold text-slate-800">{dtParts.date}</div>
                        {dtParts.time && <div className="text-[11px] text-slate-500 mt-0.5">{dtParts.time}</div>}
                      </td>
                      <td className="py-3.5 px-2.5 text-slate-800 whitespace-nowrap font-bold align-top">
                        {sourceSite?.name || req.sourceSiteName || 'Regional Branch'}
                      </td>
                      <td className="py-3.5 px-2.5 whitespace-nowrap align-top">
                        <span className="font-bold text-sky-800">↳ {destSubSite?.name || 'Sub-Site'}</span>
                        {destSubSite?.location && (
                          <div className="text-xs text-slate-500 mt-0.5">{destSubSite.location}</div>
                        )}
                      </td>
                      <td className="py-3.5 px-2.5 align-top max-w-[155px]">
                        <div className="text-xs font-medium text-slate-700 line-clamp-2 leading-snug" title={req.purpose}>
                          {req.purpose}
                        </div>
                        <span
                          className={`inline-block mt-1 px-1.5 py-0.5 rounded text-[10px] font-semibold border ${
                            req.priority === 'Emergency'
                              ? 'bg-rose-50 text-rose-700 border-rose-200'
                              : req.priority === 'Urgent'
                              ? 'bg-amber-50 text-amber-800 border-amber-200'
                              : 'bg-slate-50 text-slate-600 border-slate-200'
                          }`}
                        >
                          {req.priority}
                        </span>
                      </td>
                      <td className="py-3.5 px-3 align-top min-w-[340px]">
                        <div className="space-y-1.5">
                          {req.requestCategory === 'foc' && (
                            <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded bg-violet-50 text-violet-800 border border-violet-200 text-[10.5px] font-bold uppercase">
                              <span className="w-1.5 h-1.5 rounded-full bg-[#9d90c7]" />
                              <span>FOC · {req.focProjectCode || req.focProjectName || 'Client Free Stock'}</span>
                            </span>
                          )}
                          {req.items.map((row) => {
                            const itm = items.find((i) => i.id === row.itemId);
                            const qty = row.approvedQty ?? row.requestedQty;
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
                                    {formatNumber(qty)} {itm?.unit}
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
                        {req.approvedBy || req.requestedBy}
                      </td>
                      <td className="py-3.5 px-3 text-right whitespace-nowrap align-top">
                        <div className="flex items-center justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() => setSelectedTransferForPrint(req)}
                            className="px-2.5 py-1 rounded bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-medium flex items-center gap-1 cursor-pointer"
                            title="Print Transfer Note"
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
          currentPage={transfersPagination.currentPage}
          totalPages={transfersPagination.totalPages}
          totalItems={transfersPagination.totalItems}
          pageSize={transfersPagination.pageSize}
          startIndex={transfersPagination.startIndex}
          endIndex={transfersPagination.endIndex}
          onPageChange={transfersPagination.setCurrentPage}
          onPageSizeChange={transfersPagination.setPageSize}
          itemLabel="sub-site transfers"
        />
      </div>

      {/* Official Transfer / Request Note Printable Modal */}
      {selectedTransferForPrint && (
        <PrintableDocumentModal
          document={{ type: 'REQUEST_NOTE', data: selectedTransferForPrint }}
          onClose={() => setSelectedTransferForPrint(null)}
        />
      )}

      {/* Barcode Scanner Modal */}
      <BarcodeScannerModal
        isOpen={scannerOpen}
        onClose={() => setScannerOpen(false)}
        mode="select"
        siteId={selectedSourceSiteId}
        title="Scan Barcode to Issue Item to Sub-Site"
        subtitle="Scan via USB Gun or Mobile Camera — adds or increments item in the Sub-Site transfer manifest"
        onSelectItem={(item) => {
          handleAddItemToDispatch(item, true);
        }}
      />
    </div>
  );
};
