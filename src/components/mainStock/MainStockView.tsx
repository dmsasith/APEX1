import React, { useState, useMemo } from 'react';
import {
  Boxes,
  PlusCircle,
  Search,
  Download,
  Filter,
  ArrowDownLeft,
  Calendar,
  AlertTriangle,
  Receipt,
  FileCheck,
  RotateCcw,
  CheckCircle2,
  Lock,
  Printer,
  Wrench,
  ShieldAlert,
  ArrowUpRight,
  Building2,
  CheckCheck,
  TrendingUp,
  History,
  ShoppingCart,
  ChevronDown,
  ChevronUp,
  Layers,
  MapPin,
  FileSpreadsheet,
} from 'lucide-react';
import { useStock } from '../../context/StockContext';
import {
  MainStockEntryType,
  Item,
  BranchReturn,
  DamagedStockRestoration,
  ServiceRepairRecord,
  isSuperAdmin,
} from '../../types';
import { formatNumber, formatCurrency, formatDateTime, exportToCsv } from '../../utils/exportUtils';
import { isMachineryItem, isSerializedAssetItem } from '../../utils/itemTypeUtils';
import { summarizeActiveRepairsLocations } from '../../utils/serviceRepairUtils';
import { StockBalanceCell } from '../common/LowStockIndicator';
import { SearchableItemSelect } from '../common/SearchableItemSelect';
import { SerialBatchEntryPanel } from '../common/SerialBatchEntryPanel';
import { SerialUnitSelector } from '../common/SerialUnitSelector';
import { SerializedUnitsSubTable } from '../common/SerializedUnitsSubTable';
import { PrintableDocumentModal } from '../common/PrintableDocumentModal';
import { ItemTraceabilitySummaryPanel } from '../common/ItemTraceabilitySummaryPanel';
import { TablePaginationBar, usePagination, DEFAULT_PAGE_SIZE } from '../common/TablePaginationBar';
import { SplitActionButton } from '../common/SplitActionButton';
import { RibbonButton } from '../common/RibbonButton';
import { SendToServiceModal } from '../maintenance/SendToServiceModal';
import { ItemRepairHistoryModal } from '../maintenance/ItemRepairHistoryModal';
import { ServiceRepairsPanel } from '../maintenance/ServiceRepairsPanel';
import { CompleteServiceRepairModal } from '../maintenance/CompleteServiceRepairModal';

export const MainStockView: React.FC = () => {
  const {
    config,
    sites,
    items,
    activeItems,
    mainStockEntries,
    branchReturns,
    damagedRestorations,
    restoreDamagedStockToMain,
    getDamagedStock,
    addMainStockEntry,
    getMainWarehouseStock,
    getPendingReservedStock,
    activeServiceRepairs,
    canUserSendLocationToService,
    canUserMarkRepairDone,
    canUserReceiveServiceRepair,
    activeSerializedUnits,
    isSerialNumberDuplicate,
    getSerializedUnitsAtLocation,
    currentUser,
    activeProjects,
    projects,
  } = useStock();

  const [activeTab, setActiveTab] = useState<'inventory' | 'returned-sites' | 'damaged-returned' | 'service-repairs' | 'history'>('inventory');
  const [sendServiceItem, setSendServiceItem] = useState<Item | null | undefined>(undefined);
  const [sendServiceAssetId, setSendServiceAssetId] = useState<string | undefined>(undefined);
  const [historyModalItem, setHistoryModalItem] = useState<Item | null>(null);
  const [historyModalAssetId, setHistoryModalAssetId] = useState<string | undefined>(undefined);
  const [completingServiceRepair, setCompletingServiceRepair] = useState<ServiceRepairRecord | null>(null);
  const [showLogModal, setShowLogModal] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [itemTypeFilter, setItemTypeFilter] = useState<'all' | 'Material' | 'Machinery'>('all');
  const [availabilityFilter, setAvailabilityFilter] = useState<'all' | 'in-stock' | 'low-stock' | 'out-of-stock'>('all');
  const [onlyAvailable, setOnlyAvailable] = useState<boolean>(false);
  const [expandedTraceItemId, setExpandedTraceItemId] = useState<string | null>(null);

  // Return voucher print modal
  const [selectedReturnForPrint, setSelectedReturnForPrint] = useState<BranchReturn | null>(null);
  const [selectedEntryForPrint, setSelectedEntryForPrint] = useState<(typeof mainStockEntries)[0] | null>(null);

  // Returns from site filtering
  const [returnedSiteFilter, setReturnedSiteFilter] = useState('all');

  // Damaged Stock Restoration Modal state
  const [restoreModalItem, setRestoreModalItem] = useState<{
    itemId: string;
    itemCode: string;
    itemName: string;
    unit: string;
    damagedBalance: number;
  } | null>(null);
  const [restoreQty, setRestoreQty] = useState<number | ''>('');
  const [restoreSerials, setRestoreSerials] = useState<string[]>([]);
  const [restoreNotes, setRestoreNotes] = useState('');
  const [restoreErrorMsg, setRestoreErrorMsg] = useState('');
  const [restoreSuccessToast, setRestoreSuccessToast] = useState<string | null>(null);

  // Form State for Incoming Stock Log
  const getNextMainStockReferenceNo = (type: MainStockEntryType, extraOffset = 0) => {
    const year = new Date().getFullYear();
    if (type === 'Purchase') {
      const purchaseCount = mainStockEntries.filter((e) => e.entryType === 'Purchase').length;
      return `PO-${year}-${String(purchaseCount + 1 + extraOffset).padStart(4, '0')}`;
    } else {
      const manualCount = mainStockEntries.filter((e) => e.entryType !== 'Purchase').length;
      return `MAN-ADJ-${String(manualCount + 1 + extraOffset).padStart(4, '0')}`;
    }
  };

  const [entryType, setEntryType] = useState<MainStockEntryType>('Purchase');
  const [selectedItemId, setSelectedItemId] = useState<string>(activeItems[0]?.id || '');
  const [referenceNo, setReferenceNo] = useState(() => getNextMainStockReferenceNo('Purchase'));
  const entrySubmitLockRef = React.useRef(false);
  const [isSubmittingEntry, setIsSubmittingEntry] = useState(false);
  const [supplier, setSupplier] = useState('');
  const [quantity, setQuantity] = useState<number | ''>('');
  const [unitCost, setUnitCost] = useState<number | ''>('');
  const [notes, setNotes] = useState('');
  const [reservedProjectId, setReservedProjectId] = useState<string>('none');
  const [serialNumbers, setSerialNumbers] = useState<string[]>([]);
  const [errorMsg, setErrorMsg] = useState('');

  const selectedItem = activeItems.find((i) => i.id === selectedItemId) || items.find((i) => i.id === selectedItemId);
  const isSelectedSerialized = isSerializedAssetItem(selectedItem);

  React.useEffect(() => {
    if (!showLogModal) {
      setSerialNumbers([]);
      setErrorMsg('');
      return;
    }
    setReferenceNo(getNextMainStockReferenceNo(entryType));
  }, [mainStockEntries.length, showLogModal]);

  const handleClearFormFields = () => {
    setQuantity('');
    setUnitCost('');
    setSupplier('');
    setNotes('');
    setReservedProjectId('none');
    setSerialNumbers([]);
    setErrorMsg('');
    setReferenceNo(getNextMainStockReferenceNo(entryType));
  };

  // Auto-fill unit cost when item selected
  const handleItemSelect = (itemId: string) => {
    setSelectedItemId(itemId);
    const itm = activeItems.find((i) => i.id === itemId) || items.find((i) => i.id === itemId);
    if (itm) {
      setUnitCost(itm.unitPrice);
    }
    setSerialNumbers([]);
    setErrorMsg('');
  };

  const handleEntryTypeChange = (type: MainStockEntryType) => {
    setEntryType(type);
    if (type === 'Purchase') {
      setReferenceNo(getNextMainStockReferenceNo('Purchase'));
      setSupplier('');
    } else {
      setReferenceNo(getNextMainStockReferenceNo(type));
      setSupplier('Internal Warehouse Physical Count');
    }
  };

  const handleSubmitEntry = (e: React.FormEvent) => {
    e.preventDefault();
    if (entrySubmitLockRef.current || isSubmittingEntry) return;
    setErrorMsg('');

    if (!selectedItemId) {
      setErrorMsg('Please select an item.');
      return;
    }
    const rawQty = Number(quantity);
    if (!rawQty || rawQty <= 0) {
      setErrorMsg('Please enter a valid incoming quantity greater than zero.');
      return;
    }
    if (!referenceNo.trim()) {
      setErrorMsg('Please enter a reference/PO number.');
      return;
    }

    let cleanSerials: string[] | undefined;
    if (isSelectedSerialized) {
      const qtyInt = Math.floor(rawQty);
      if (qtyInt !== rawQty) {
        setErrorMsg('Serialized items must be received in whole number quantities.');
        return;
      }
      const cleaned = serialNumbers.map((s) => s.trim().toUpperCase()).filter(Boolean);
      if (cleaned.length !== qtyInt) {
        setErrorMsg(
          `Enter, scan, or auto-generate exactly ${qtyInt} unique Serial Number(s) before saving (currently ${cleaned.length} entered).`
        );
        return;
      }
      const seen = new Set<string>();
      for (const sn of cleaned) {
        if (seen.has(sn)) {
          setErrorMsg(`Duplicate Serial Number "${sn}" in this batch.`);
          return;
        }
        const dup = isSerialNumberDuplicate(sn);
        if (dup.isDuplicate) {
          setErrorMsg(
            `Serial Number "${sn}" is already registered in the system${
              dup.existingUnit ? ` (${dup.existingUnit.itemName})` : ''
            }.`
          );
          return;
        }
        seen.add(sn);
      }
      cleanSerials = cleaned;
    }

    const selectedProj = activeProjects.find((p) => p.id === reservedProjectId) || projects.find((p) => p.id === reservedProjectId);

    entrySubmitLockRef.current = true;
    setIsSubmittingEntry(true);
    try {
      addMainStockEntry({
        entryType,
        referenceNo: referenceNo.trim(),
        supplier: supplier.trim() || (entryType === 'Purchase' ? 'Standard Supplier' : 'Internal Audit'),
        itemId: selectedItemId,
        quantity: isSelectedSerialized ? Math.floor(rawQty) : rawQty,
        unitCost: Number(unitCost) || 0,
        notes: notes.trim(),
        serialNumber: cleanSerials?.[0],
        serialNumbers: cleanSerials,
        reservedProjectId: reservedProjectId !== 'none' ? reservedProjectId : undefined,
        reservedProjectName: reservedProjectId !== 'none' ? (selectedProj?.projectName || selectedProj?.projectId) : undefined,
      });

      setQuantity('');
      setNotes('');
      setSerialNumbers([]);
      setReservedProjectId('none');
      setReferenceNo(getNextMainStockReferenceNo(entryType, 1));
      setShowLogModal(false);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to log Main Warehouse stock entry.');
    } finally {
      entrySubmitLockRef.current = false;
      setIsSubmittingEntry(false);
    }
  };

  // Filtered Inventory
  const categories = Array.from(new Set(activeItems.map((i) => i.category)));

  // Available stock count (items with active balance > 0 OR HQ-owned units currently sent to repair)
  const availableStockItemsCount = useMemo(() => {
    return activeItems.filter((item) => {
      const s = getMainWarehouseStock(item.id);
      return s.availableBalance > 0 || s.inServiceOut > 0;
    }).length;
  }, [activeItems, getMainWarehouseStock]);

  const materialsCount = useMemo(() => {
    return activeItems.filter((i) => !isMachineryItem(i)).length;
  }, [activeItems]);

  const machineryCount = useMemo(() => {
    return activeItems.filter((i) => isMachineryItem(i)).length;
  }, [activeItems]);

  const lowStockCount = useMemo(() => {
    return activeItems.filter((item) => {
      const s = getMainWarehouseStock(item.id);
      return s.isLowStock && s.availableBalance > 0;
    }).length;
  }, [activeItems, getMainWarehouseStock]);

  const outOfStockCount = useMemo(() => {
    return activeItems.filter((item) => {
      const s = getMainWarehouseStock(item.id);
      return s.availableBalance <= 0 && s.inServiceOut <= 0;
    }).length;
  }, [activeItems, getMainWarehouseStock]);

  const filteredItems = activeItems.filter((item) => {
    const matchesSearch =
      item.itemCode.toLowerCase().includes(searchQuery.toLowerCase()) ||
      item.itemName.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesCategory = categoryFilter === 'all' || item.category === categoryFilter;

    // Filter by Item Type (Materials vs Machinery/Equipment)
    if (itemTypeFilter === 'Material' && isMachineryItem(item)) {
      return false;
    }
    if (itemTypeFilter === 'Machinery' && !isMachineryItem(item)) {
      return false;
    }

    // Filter to show only stock available items (keep HQ-owned items out for repair visible)
    const stock = getMainWarehouseStock(item.id);
    if (
      (onlyAvailable || availabilityFilter === 'in-stock') &&
      stock.availableBalance <= 0 &&
      stock.inServiceOut <= 0
    ) {
      return false;
    }
    if (availabilityFilter === 'low-stock' && (!stock.isLowStock || stock.availableBalance <= 0)) {
      return false;
    }
    if (availabilityFilter === 'out-of-stock' && (stock.availableBalance > 0 || stock.inServiceOut > 0)) {
      return false;
    }

    return matchesSearch && matchesCategory;
  });

  // Filtered History
  const filteredHistory = mainStockEntries.filter((entry) => {
    const item = items.find((i) => i.id === entry.itemId);
    const matchesSearch =
      entry.referenceNo.toLowerCase().includes(searchQuery.toLowerCase()) ||
      entry.supplier.toLowerCase().includes(searchQuery.toLowerCase()) ||
      item?.itemCode.toLowerCase().includes(searchQuery.toLowerCase()) ||
      item?.itemName.toLowerCase().includes(searchQuery.toLowerCase());
    return matchesSearch;
  });

  // Good Returns from Branch Sites (Directly restocked into Main Central Yard)
  const goodReturns = useMemo(() => {
    return branchReturns.filter((br) => !br.isDeleted && br.condition === 'Good / Restock');
  }, [branchReturns]);

  // Damaged / Scrap Returns from Branch Sites (Strictly quarantined in Damaged Stock)
  const damagedReturns = useMemo(() => {
    return branchReturns.filter((br) => !br.isDeleted && br.condition === 'Damaged / Scrap');
  }, [branchReturns]);

  // Filtered Good Returns
  const filteredGoodReturns = useMemo(() => {
    return goodReturns.filter((br) => {
      const itm = items.find((i) => i.id === br.itemId);
      const matchesSearch =
        br.branchReturnNumber.toLowerCase().includes(searchQuery.toLowerCase()) ||
        (br.siteName || '').toLowerCase().includes(searchQuery.toLowerCase()) ||
        (itm?.itemCode || '').toLowerCase().includes(searchQuery.toLowerCase()) ||
        (itm?.itemName || '').toLowerCase().includes(searchQuery.toLowerCase()) ||
        (br.reason || '').toLowerCase().includes(searchQuery.toLowerCase());
      const matchesSite = returnedSiteFilter === 'all' || br.siteId === returnedSiteFilter;
      return matchesSearch && matchesSite;
    });
  }, [goodReturns, items, searchQuery, returnedSiteFilter]);

  // Damaged Stock Catalog Overview
  const damagedStockCatalog = useMemo(() => {
    return activeItems
      .map((item) => {
        const info = getDamagedStock(item.id);
        return {
          item,
          ...info,
        };
      })
      .filter((row) => row.hasActivity);
  }, [activeItems, getDamagedStock]);

  const filteredDamagedCatalog = useMemo(() => {
    return damagedStockCatalog.filter((row) => {
      const matchesSearch =
        row.item.itemCode.toLowerCase().includes(searchQuery.toLowerCase()) ||
        row.item.itemName.toLowerCase().includes(searchQuery.toLowerCase()) ||
        row.item.category.toLowerCase().includes(searchQuery.toLowerCase());
      const matchesCategory = categoryFilter === 'all' || row.item.category === categoryFilter;
      return matchesSearch && matchesCategory;
    });
  }, [damagedStockCatalog, searchQuery, categoryFilter]);

  // Filtered Damaged Returns
  const filteredDamagedReturns = useMemo(() => {
    return damagedReturns.filter((br) => {
      const itm = items.find((i) => i.id === br.itemId);
      const matchesSearch =
        br.branchReturnNumber.toLowerCase().includes(searchQuery.toLowerCase()) ||
        (br.siteName || '').toLowerCase().includes(searchQuery.toLowerCase()) ||
        (itm?.itemCode || '').toLowerCase().includes(searchQuery.toLowerCase()) ||
        (itm?.itemName || '').toLowerCase().includes(searchQuery.toLowerCase()) ||
        (br.reason || '').toLowerCase().includes(searchQuery.toLowerCase());
      const matchesSite = returnedSiteFilter === 'all' || br.siteId === returnedSiteFilter;
      return matchesSearch && matchesSite;
    });
  }, [damagedReturns, items, searchQuery, returnedSiteFilter]);

  // Total Damaged Units currently quarantined in yard
  const totalDamagedUnitsInYard = useMemo(() => {
    return damagedStockCatalog.reduce((sum, row) => sum + row.availableBalance, 0);
  }, [damagedStockCatalog]);

  // Total Units Repaired and Restored back to Main
  const totalRestoredUnits = useMemo(() => {
    return damagedRestorations.filter((dr) => !dr.isDeleted).reduce((sum, dr) => sum + Number(dr.quantity), 0);
  }, [damagedRestorations]);

  const activeDamagedRestorations = useMemo(
    () => damagedRestorations.filter((dr) => !dr.isDeleted),
    [damagedRestorations]
  );

  const inventoryPagination = usePagination(
    filteredItems,
    DEFAULT_PAGE_SIZE,
    `${searchQuery}|${categoryFilter}|${itemTypeFilter}|${availabilityFilter}|${onlyAvailable}`
  );
  const goodReturnsPagination = usePagination(
    filteredGoodReturns,
    DEFAULT_PAGE_SIZE,
    `${searchQuery}|${returnedSiteFilter}`
  );
  const damagedCatalogPagination = usePagination(
    filteredDamagedCatalog,
    DEFAULT_PAGE_SIZE,
    `${searchQuery}|${categoryFilter}`
  );
  const damagedReturnsPagination = usePagination(
    filteredDamagedReturns,
    DEFAULT_PAGE_SIZE,
    `${searchQuery}|${returnedSiteFilter}`
  );
  const restorationsPagination = usePagination(activeDamagedRestorations, DEFAULT_PAGE_SIZE);
  const historyPagination = usePagination(filteredHistory, DEFAULT_PAGE_SIZE, searchQuery);

  const handleOpenRestoreModal = (item: Item, damagedBalance: number) => {
    setRestoreModalItem({
      itemId: item.id,
      itemCode: item.itemCode,
      itemName: item.itemName,
      unit: item.unit,
      damagedBalance,
    });
    setRestoreQty(damagedBalance > 0 ? 1 : '');
    setRestoreSerials([]);
    setRestoreNotes('');
    setRestoreErrorMsg('');
  };

  const handleConfirmRestore = (e: React.FormEvent) => {
    e.preventDefault();
    if (!restoreModalItem) return;
    const qty = Number(restoreQty);
    if (isNaN(qty) || qty <= 0) {
      setRestoreErrorMsg('Please enter a valid quantity greater than zero.');
      return;
    }
    if (qty > restoreModalItem.damagedBalance) {
      setRestoreErrorMsg(
        `Cannot restore ${qty} units. Current available damaged stock balance is only ${restoreModalItem.damagedBalance}.`
      );
      return;
    }

    const restoreCatalogItem = items.find((i) => i.id === restoreModalItem.itemId);
    const isRestoreSerialized = isSerializedAssetItem(restoreCatalogItem);
    if (isRestoreSerialized) {
      if (Math.round(qty) !== qty) {
        setRestoreErrorMsg('Serialized items require a whole-number restoration quantity.');
        return;
      }
      if (restoreSerials.length !== qty) {
        setRestoreErrorMsg(
          `Exact Serial Selection Required: Select exactly ${qty} scrapped/damaged Serial Number(s) to restore (selected ${restoreSerials.length}).`
        );
        return;
      }
    }

    const res = restoreDamagedStockToMain(
      restoreModalItem.itemId,
      qty,
      restoreNotes.trim() || 'Repaired to working order and returned to main usable stock',
      isRestoreSerialized ? restoreSerials : undefined
    );

    if (res.success) {
      setRestoreSuccessToast(res.message);
      setRestoreModalItem(null);
      setRestoreSerials([]);
      setTimeout(() => setRestoreSuccessToast(null), 4000);
    } else {
      setRestoreErrorMsg(res.message);
    }
  };

  const exportGoodReturnsCsv = () => {
    const rows = goodReturns.map((br) => {
      const itm = items.find((i) => i.id === br.itemId);
      return {
        'Slip Number': br.branchReturnNumber,
        Date: formatDateTime(br.returnDate),
        'Branch Site': br.siteName || '',
        'Item Code': itm?.itemCode || '',
        'Item Name': itm?.itemName || '',
        Category: itm?.category || '',
        Quantity: br.quantity,
        Unit: itm?.unit || '',
        Condition: br.condition,
        Reason: br.reason,
        'Returned By': br.returnedBy,
      };
    });
    exportToCsv('Returned_From_Sites_Restocked', rows);
  };

  const exportDamagedStockCsv = () => {
    const rows = damagedStockCatalog.map((row) => ({
      'Item Code': row.item.itemCode,
      'Item Name': row.item.itemName,
      Category: row.item.category,
      Unit: row.item.unit,
      'Total Damaged Received': row.totalDamagedReceived,
      'Total Repaired / Restored': row.totalRestored,
      'Damaged Balance in Yard': row.availableBalance,
    }));
    exportToCsv('Damaged_Stock_Quarantine_Report', rows);
  };

  const exportHistoryCsv = () => {
    const currencySym = config.currencySymbol || '$';
    const rows = mainStockEntries.map((e) => {
      const itm = items.find((i) => i.id === e.itemId);
      const unitCostNum = Number(e.unitCost || 0);
      const totalCostNum = Number(e.quantity || 0) * unitCostNum;
      return {
        Timestamp: formatDateTime(e.timestamp),
        'Entry Type': e.entryType,
        'Reference No': e.referenceNo,
        Supplier: e.supplier,
        'Item Code': itm?.itemCode || '',
        'Item Name': itm?.itemName || '',
        Unit: itm?.unit || '',
        Quantity: e.quantity,
        'Unit Cost': formatCurrency(unitCostNum, currencySym),
        'Total Cost': formatCurrency(totalCostNum, currencySym),
        'Received By': e.receivedBy,
        Notes: e.notes,
      };
    });
    exportToCsv('Main_Warehouse_Inbound_History', rows);
  };

  const exportInventoryCsv = () => {
    const currencySym = config.currencySymbol || '$';
    const rows = filteredItems.map((item) => {
      const stock = getMainWarehouseStock(item.id);
      const reservedQty = getPendingReservedStock(item.id) || 0;
      const statusLabel =
        stock.availableBalance <= 0
          ? 'Out of Stock'
          : stock.isLowStock
          ? 'Low Stock'
          : 'In Stock';
      const unitPriceNum = Number(item.unitPrice || 0);
      const stockValNum = Number(stock.availableBalance || 0) * unitPriceNum;

      return {
        'Item Code': item.itemCode,
        'Material Description (Item Name)': item.itemName,
        'Item Type': isMachineryItem(item) ? 'Machinery / Equipment' : 'Material',
        Category: item.category,
        Unit: item.unit,
        Serialized: isSerializedAssetItem(item) ? 'Yes' : 'No',
        'Total Received': stock.totalReceived,
        'Company GRN Received': stock.companyReceived || 0,
        'Client FOC Received': stock.focReceived || 0,
        'Dispatched to Sites': stock.dispatched || 0,
        'Returned to Suppliers': stock.returnedToSuppliers || 0,
        'Pending Reserved': reservedQty,
        'In Service / Repair': stock.inServiceOut || 0,
        'Main In-Stock Balance': stock.availableBalance,
        'Company Stock Available': stock.companyAvailableBalance || 0,
        'Client FOC Available': stock.focAvailableBalance || 0,
        'Reorder Threshold': stock.threshold,
        'Stock Status': statusLabel,
        'Unit Price': formatCurrency(unitPriceNum, currencySym),
        'Stock Value': formatCurrency(stockValNum, currencySym),
      };
    });
    exportToCsv('Main_Central_Warehouse_Stock_Report', rows);
  };

  const handleExportActiveTabCsv = () => {
    if (activeTab === 'returned-sites') {
      exportGoodReturnsCsv();
      return;
    }
    if (activeTab === 'damaged-returned') {
      exportDamagedStockCsv();
      return;
    }
    if (activeTab === 'history') {
      exportHistoryCsv();
      return;
    }
    exportInventoryCsv();
  };

  const isCentralAdmin = isSuperAdmin(currentUser.role) || currentUser.username === 'admin';

  return (
    <div className="space-y-6">
      {/* Toast Notification */}
      {restoreSuccessToast && (
        <div className="fixed bottom-6 right-6 z-50 bg-emerald-900 text-white px-4 py-3 rounded-xl shadow-lg border border-emerald-700 flex items-center gap-3 text-xs animate-in fade-in slide-in-from-bottom-2">
          <CheckCheck className="w-5 h-5 text-emerald-300 shrink-0" />
          <div className="font-semibold">{restoreSuccessToast}</div>
        </div>
      )}

      {/* Header bar */}
      <div className="relative bg-gradient-to-r from-slate-900 via-emerald-950 to-slate-900 text-white rounded-2xl p-5 sm:p-6 border border-emerald-400/20 shadow-[0_16px_36px_-14px_rgba(15,23,42,0.45),inset_0_1px_0_rgba(255,255,255,0.14)] overflow-hidden">
        <div className="relative z-10 flex flex-col xl:flex-row items-start xl:items-center justify-between gap-4">
          <div className="space-y-1 min-w-0 max-w-xl">
            <div className="inline-flex flex-wrap items-center gap-x-2 gap-y-0.5 px-3 py-0.5 rounded-full bg-emerald-500/15 text-emerald-300 border border-emerald-500/30 text-[10px] font-bold tracking-wider uppercase max-w-full">
              <span>Central Depot</span>
              <span aria-hidden="true" className="text-emerald-400/50">·</span>
              <span className="text-emerald-200">Main Stock Control</span>
            </div>
            <h1 className="text-xl sm:text-2xl font-extrabold text-white tracking-tight">
              Main Warehouse Inventory &amp; Inbound Logs
            </h1>
            <p className="text-xs text-slate-300 leading-relaxed">
              Central stock inventory, branch site returns, quarantined damaged stock, and inbound receipt logs.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <SplitActionButton
              tone="ice"
              icon={FileSpreadsheet}
              onClick={handleExportActiveTabCsv}
              title="Export Main Central Stock Inventory to Excel / CSV"
            >
              Export to Excel / CSV
            </SplitActionButton>

            {isCentralAdmin ? (
              <>
                <SplitActionButton
                  tone="emerald"
                  icon={ShoppingCart}
                  onClick={() => {
                    window.dispatchEvent(new CustomEvent('app-navigate', { detail: 'procurement' }));
                  }}
                  title="Create Material Requisition & Purchase Order to Suppliers"
                >
                  Supplier PO
                </SplitActionButton>

                <SplitActionButton
                  tone="indigo"
                  icon={PlusCircle}
                  onClick={() => {
                    const firstItem = items[0];
                    if (firstItem) {
                      setSelectedItemId(firstItem.id);
                      setUnitCost(firstItem.unitPrice);
                    }
                    setShowLogModal(true);
                  }}
                  title="Log Manual / Spot Inbound Stock Receipt"
                >
                  Log Inbound
                </SplitActionButton>

                <SplitActionButton
                  tone="amber"
                  icon={Wrench}
                  onClick={() => setSendServiceItem(null)}
                  title="Send Machinery, Tools, or Vehicles to Service / Repair"
                >
                  Send to Service / Repair
                </SplitActionButton>
              </>
            ) : (
              <div className="px-3.5 py-2 bg-slate-950/60 border border-slate-700/80 text-slate-200 rounded-xl text-xs font-semibold flex items-center gap-2 shrink-0">
                <Lock className="w-3.5 h-3.5 text-emerald-400" />
                <span>Central Stock (Read-Only for Sites)</span>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Notice for Site Branch Users */}
      {!isCentralAdmin && (
        <div className="bg-blue-50/80 border border-blue-200 rounded-xl p-3.5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 text-xs text-blue-900">
          <div className="flex items-center gap-2">
            <Lock className="w-4 h-4 text-blue-600 shrink-0" />
            <span>
              <strong>Site Scope Permission:</strong> You have read-only access to view Central Main Stock. Inbound vendor purchases are managed by Central Warehouse HQ.
            </span>
          </div>
          <span className="text-[11px] font-semibold text-blue-700 bg-white border border-blue-200 px-2.5 py-1 rounded-md shrink-0">
            Use "Request Stock to Site" to requisition materials
          </span>
        </div>
      )}

      {/* Unified Enterprise Command & Filter Card */}
      <div className="bg-white rounded-2xl border border-slate-200/90 shadow-xs overflow-hidden">
        {/* Row 1: Main Section View Tabs */}
        <div className="px-4 py-2.5 bg-slate-50/90 border-b border-slate-200/80 flex flex-wrap items-center gap-2">
          <span className="text-[10px] font-extrabold uppercase tracking-wider text-slate-400 w-12 shrink-0">
            Views
          </span>
          <span className="hidden sm:block h-4 w-px bg-slate-200 mr-1" aria-hidden="true" />

          <div className="flex flex-wrap items-center gap-2">
            <RibbonButton
              size="sm"
              tone="theme"
              icon={Boxes}
              active={activeTab === 'inventory'}
              badge={activeItems.length}
              onClick={() => setActiveTab('inventory')}
            >
              Central Stock
            </RibbonButton>

            <RibbonButton
              size="sm"
              tone="teal"
              icon={RotateCcw}
              active={activeTab === 'returned-sites'}
              badge={goodReturns.length}
              onClick={() => setActiveTab('returned-sites')}
            >
              Site Returns
            </RibbonButton>

            <RibbonButton
              size="sm"
              tone="amber"
              icon={ShieldAlert}
              active={activeTab === 'damaged-returned'}
              badge={totalDamagedUnitsInYard}
              onClick={() => setActiveTab('damaged-returned')}
            >
              Damaged / Scrap
            </RibbonButton>

            <RibbonButton
              size="sm"
              tone="indigo"
              icon={Wrench}
              active={activeTab === 'service-repairs'}
              badge={(() => {
                const activeCnt = activeServiceRepairs.filter((r) => r.status !== 'Completed / Returned').length;
                const totalCnt = activeServiceRepairs.length;
                if (activeCnt > 0 && totalCnt > activeCnt) return `${activeCnt}/${totalCnt}`;
                return totalCnt;
              })()}
              onClick={() => setActiveTab('service-repairs')}
            >
              Service &amp; Repairs
            </RibbonButton>

            <RibbonButton
              size="sm"
              tone="sky"
              icon={History}
              active={activeTab === 'history'}
              badge={mainStockEntries.length}
              onClick={() => setActiveTab('history')}
            >
              Inbound Logs
            </RibbonButton>
          </div>
        </div>

        {/* Row 2: Item Type / Context Controls (Left) + Category & Search (Right) */}
        <div className="px-4 py-2.5 bg-white border-b border-slate-200/80 flex flex-col lg:flex-row lg:items-center justify-between gap-2.5">
          {activeTab === 'inventory' && (
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-[10px] font-extrabold uppercase tracking-wider text-slate-400 w-12 shrink-0">
                Type
              </span>
              <span className="hidden sm:block h-4 w-px bg-slate-200 mr-1" aria-hidden="true" />
              <RibbonButton
                size="sm"
                tone="theme"
                icon={Layers}
                active={itemTypeFilter === 'all'}
                badge={activeItems.length}
                onClick={() => setItemTypeFilter('all')}
              >
                All
              </RibbonButton>
              <RibbonButton
                size="sm"
                tone="indigo"
                icon={Boxes}
                active={itemTypeFilter === 'Material'}
                badge={materialsCount}
                onClick={() => setItemTypeFilter('Material')}
              >
                Materials
              </RibbonButton>
              <RibbonButton
                size="sm"
                tone="amber"
                icon={Wrench}
                active={itemTypeFilter === 'Machinery'}
                badge={machineryCount}
                onClick={() => setItemTypeFilter('Machinery')}
              >
                Machinery
              </RibbonButton>
            </div>
          )}

          {activeTab === 'returned-sites' && (
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <select
                value={returnedSiteFilter}
                onChange={(e) => setReturnedSiteFilter(e.target.value)}
                className="h-9 border border-slate-300 rounded-xl px-3 text-xs font-bold text-slate-800 bg-slate-50 hover:bg-white shadow-2xs focus:outline-none cursor-pointer"
              >
                <option value="all">All Branch Sites</option>
                {sites
                  .filter((s) => !s.isMainWarehouse && !s.isDeleted)
                  .map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                    </option>
                  ))}
              </select>
              <button
                type="button"
                onClick={exportGoodReturnsCsv}
                className="h-9 flex items-center gap-1.5 px-3 bg-white hover:bg-slate-50 border border-slate-300 rounded-xl text-xs font-bold text-slate-800 shadow-2xs transition-all cursor-pointer active:scale-[0.98]"
              >
                <Download className="w-3.5 h-3.5 text-slate-600" />
                <span>Export CSV</span>
              </button>
            </div>
          )}

          {activeTab === 'damaged-returned' && (
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <select
                value={categoryFilter}
                onChange={(e) => setCategoryFilter(e.target.value)}
                className="h-9 border border-slate-300 rounded-xl px-3 text-xs font-bold text-slate-800 bg-slate-50 hover:bg-white shadow-2xs focus:outline-none cursor-pointer"
              >
                <option value="all">All Categories</option>
                {categories.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
              <button
                type="button"
                onClick={exportDamagedStockCsv}
                className="h-9 flex items-center gap-1.5 px-3 bg-white hover:bg-slate-50 border border-slate-300 rounded-xl text-xs font-bold text-slate-800 shadow-2xs transition-all cursor-pointer active:scale-[0.98]"
              >
                <Download className="w-3.5 h-3.5 text-slate-600" />
                <span>Export Report</span>
              </button>
            </div>
          )}

          {activeTab === 'history' && (
            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-600">
              <Receipt className="w-4 h-4 text-blue-600 shrink-0" />
              <span className="font-bold text-slate-800">Inbound Inventory Receipts</span>
              <span aria-hidden="true" className="text-slate-300">·</span>
              <span>
                Showing <strong className="font-mono text-slate-900 tabular-nums">{filteredHistory.length}</strong> of{' '}
                <strong className="font-mono text-slate-900 tabular-nums">{mainStockEntries.length}</strong> logs
              </span>
            </div>
          )}

          {/* Right Utility Group: Category Dropdown (Inventory) + Global Search Box */}
          <div className="flex flex-col sm:flex-row sm:items-center gap-2 lg:ml-auto shrink-0">
            {activeTab === 'inventory' && (
              <div className="h-9 flex items-center gap-1.5 bg-slate-50 hover:bg-white border border-slate-300/90 hover:border-indigo-400 rounded-xl px-2.5 shadow-2xs transition-colors">
                <Filter className="w-3.5 h-3.5 text-indigo-600 shrink-0" />
                <select
                  value={categoryFilter}
                  onChange={(e) => setCategoryFilter(e.target.value)}
                  className="text-xs font-bold text-slate-800 bg-transparent focus:outline-none cursor-pointer pr-1"
                >
                  <option value="all">All Categories</option>
                  {categories.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>
            )}

            <div className="relative w-full sm:w-64 xl:w-72 shrink-0">
              <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
              <input
                type="text"
                placeholder="Search code, name, slip #..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="h-9 w-full pl-8 pr-7 bg-slate-50 hover:bg-white focus:bg-white border border-slate-300/90 focus:border-[#071128] focus:ring-2 focus:ring-slate-900/10 rounded-xl text-xs font-medium text-slate-900 placeholder:text-slate-400 shadow-[0_1px_2px_rgba(15,23,42,0.04)] transition-colors focus:outline-none"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 p-0.5 rounded hover:bg-slate-100 text-xs font-bold cursor-pointer"
                  title="Clear Search"
                >
                  ✕
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Row 3: Stock Level Status Filters */}
        {activeTab === 'inventory' && (
          <div className="px-4 py-2.5 bg-slate-50/60 flex flex-wrap items-center gap-2 text-xs">
            <span className="text-[10px] font-extrabold uppercase tracking-wider text-slate-400 w-12 shrink-0">
              Level
            </span>
            <span className="hidden sm:block h-4 w-px bg-slate-200 mr-1" aria-hidden="true" />

            <div className="flex flex-wrap items-center gap-2">
              <RibbonButton
                size="sm"
                tone="theme"
                icon={Layers}
                active={availabilityFilter === 'all' && !onlyAvailable}
                onClick={() => {
                  setAvailabilityFilter('all');
                  setOnlyAvailable(false);
                }}
              >
                All
              </RibbonButton>
              <RibbonButton
                size="sm"
                tone="emerald"
                icon={CheckCircle2}
                active={availabilityFilter === 'in-stock' || onlyAvailable}
                badge={availableStockItemsCount}
                onClick={() => {
                  setAvailabilityFilter('in-stock');
                  setOnlyAvailable(true);
                }}
              >
                In Stock
              </RibbonButton>
              <RibbonButton
                size="sm"
                tone="amber"
                icon={AlertTriangle}
                active={availabilityFilter === 'low-stock'}
                badge={lowStockCount}
                onClick={() => {
                  setAvailabilityFilter('low-stock');
                  setOnlyAvailable(false);
                }}
              >
                Low
              </RibbonButton>
              <RibbonButton
                size="sm"
                tone="rose"
                icon={ShieldAlert}
                active={availabilityFilter === 'out-of-stock'}
                badge={outOfStockCount}
                onClick={() => {
                  setAvailabilityFilter('out-of-stock');
                  setOnlyAvailable(false);
                }}
              >
                Out of Stock
              </RibbonButton>
            </div>

            <div className="ml-auto flex items-center gap-2">
              <button
                type="button"
                onClick={exportInventoryCsv}
                className="h-8.5 flex items-center gap-1.5 px-3.5 bg-emerald-600 hover:bg-emerald-700 text-white border border-emerald-700 rounded-xl text-xs font-bold shadow-2xs transition-all cursor-pointer active:scale-[0.98]"
                title="Download Central Warehouse Inventory CSV Report"
              >
                <FileSpreadsheet className="w-3.5 h-3.5" />
                <span>Export CSV ({filteredItems.length})</span>
              </button>
            </div>
          </div>
        )}

        {activeTab === 'history' && (
          <div className="px-4 sm:px-5 py-2.5 bg-slate-50/70 flex flex-wrap items-center justify-between gap-2.5 text-xs">
            <span className="text-[11px] font-bold text-slate-600">
              Audit Export &amp; Management Actions
            </span>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={exportHistoryCsv}
                className="h-8.5 flex items-center gap-1.5 px-3 bg-white hover:bg-slate-50 border border-slate-300/90 hover:border-slate-400 rounded-xl text-xs font-bold text-slate-800 shadow-[0_1px_2px_rgba(15,23,42,0.04)] transition-colors cursor-pointer"
              >
                <Download className="w-3.5 h-3.5 text-slate-600" />
                <span>Export CSV</span>
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Tab 1: Current Main Warehouse Inventory */}
      {activeTab === 'inventory' && (
        <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
          <div className="px-4 py-2.5 bg-emerald-50/70 border-b border-emerald-200/80 flex flex-wrap items-center justify-between gap-2 text-xs text-emerald-950">
            <div className="flex items-center gap-2 font-bold">
              <Layers className="w-4 h-4 text-emerald-700" />
              <span>
                Click any item row or <strong>&ldquo;Summary / Trace&rdquo;</strong> button below to view its complete PO/Manual/FOC Inbound, Site Branch Distribution, Team In-Hand, Used/Wasted Summary & Printable A4 Report.
              </span>
            </div>
            {expandedTraceItemId && (
              <button
                type="button"
                onClick={() => setExpandedTraceItemId(null)}
                className="px-2.5 py-1 rounded-lg bg-white hover:bg-emerald-100 text-emerald-800 border border-emerald-300 font-bold text-[11px] cursor-pointer"
              >
                Collapse Open Summary
              </button>
            )}
          </div>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[1150px] text-sm text-left">
              <thead className="bg-slate-50 text-slate-700 font-bold border-b border-slate-200 text-xs uppercase tracking-wider">
                <tr>
                  <th className="py-3.5 px-3.5 w-40">Item Code</th>
                  <th className="py-3.5 px-4 w-96">Material Description (Item Name)</th>
                  <th className="py-3.5 px-3.5 w-56">Category</th>
                  <th className="py-3.5 px-3.5 text-center w-20">Unit</th>
                  <th className="py-3.5 px-3.5 text-right w-32">Total Received</th>
                  <th className="py-3.5 px-3.5 text-right w-32">Dispatched to Sites</th>
                  <th className="py-3.5 px-4 text-right w-40">Main In-Stock Balance</th>
                  <th className="py-3.5 px-3.5 text-center w-52">Action / Trace Summary</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredItems.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="py-12 text-center text-slate-400">
                      <div className="flex flex-col items-center justify-center gap-2">
                        <AlertTriangle className="w-6 h-6 text-slate-300" />
                        <span className="font-semibold text-slate-700">No items match the current filter criteria.</span>
                        {(availabilityFilter !== 'all' || onlyAvailable || categoryFilter !== 'all' || searchQuery) && (
                          <button
                            type="button"
                            onClick={() => {
                              setSearchQuery('');
                              setCategoryFilter('all');
                              setAvailabilityFilter('all');
                              setOnlyAvailable(false);
                            }}
                            className="mt-2 px-3.5 py-1.5 rounded-lg bg-emerald-50 hover:bg-emerald-100 border border-emerald-300 text-emerald-800 text-xs font-bold shadow-2xs transition-all cursor-pointer active:scale-95"
                          >
                            Reset filters to view all items ({activeItems.length})
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ) : (
                  inventoryPagination.paginatedItems.map((item) => {
                    const stock = getMainWarehouseStock(item.id);
                    const isExpanded = expandedTraceItemId === item.id;
                    const isSerialized = isSerializedAssetItem(item);
                    const hqSerializedUnits = isSerialized
                      ? getSerializedUnitsAtLocation(item.id, 'HQ', 'MAIN', {
                          includeInRepair: true,
                          includeNeedsRepair: true,
                          includeScrapped: false,
                          excludeInTransit: false,
                        })
                      : [];
                    const hqActiveUnitsCount = hqSerializedUnits.filter((u) => u.status === 'Active').length;
                    const hqInRepairUnitsCount = hqSerializedUnits.filter(
                      (u) =>
                        u.status === 'Pending Regional Approval' ||
                        u.status === 'Approved - Ready to Release' ||
                        u.status === 'Sent to Service / Repair' ||
                        u.status === 'Repair Done & Ready to Release Back'
                    ).length;
                    const hqTotalUnitsCount = hqSerializedUnits.length;

                    return (
                      <React.Fragment key={item.id}>
                        <tr
                          onClick={() =>
                            setExpandedTraceItemId((prev) => (prev === item.id ? null : item.id))
                          }
                          className={`transition-colors cursor-pointer ${
                            isExpanded
                              ? 'bg-slate-100/90'
                              : 'hover:bg-slate-50/90'
                          }`}
                        >
                          <td
                            className={`py-3.5 px-3.5 font-mono font-bold text-slate-900 whitespace-nowrap ${
                              stock.availableBalance <= 0
                                ? 'ledger-stripe-rose'
                                : stock.isLowStock
                                ? 'ledger-stripe-amber'
                                : stock.focReceived > 0
                                ? 'ledger-stripe-violet'
                                : 'ledger-stripe-teal'
                            }`}
                          >
                            <div className="flex items-center gap-1.5">
                              {isExpanded ? (
                                <ChevronUp className="w-4 h-4 text-teal-700 shrink-0" />
                              ) : (
                                <ChevronDown className="w-4 h-4 text-slate-400 shrink-0" />
                              )}
                              <span className="project-code-font text-[12px] px-2 py-0.5 rounded-md bg-slate-100/90 border border-slate-200/90 text-slate-800 font-semibold">
                                {item.itemCode}
                              </span>
                            </div>
                          </td>
                          <td className="py-3.5 px-4 text-slate-900 font-bold whitespace-normal break-words">
                            <div className="text-sm flex flex-wrap items-center gap-1.5">
                              <span>{item.itemName}</span>
                              {isSerialized && (
                                <span className="inline-flex items-center px-1.5 py-0.5 rounded bg-amber-100 border border-amber-300 text-amber-900 text-[10px] font-bold whitespace-nowrap">
                                  Serialized
                                </span>
                              )}
                            </div>
                            {isSerialized && hqTotalUnitsCount > 0 && (
                              <div className="mt-1 flex flex-wrap items-center gap-1.5 text-[11px] font-mono tabular-nums">
                                <span className="px-1.5 py-0.5 rounded bg-slate-100 border border-slate-200 text-slate-800 font-bold">
                                  Total: {hqTotalUnitsCount}
                                </span>
                                <span className="px-1.5 py-0.5 rounded bg-emerald-50 border border-emerald-200 text-emerald-800 font-bold">
                                  Active: {hqActiveUnitsCount}
                                </span>
                                {hqInRepairUnitsCount > 0 && (
                                  <span className="px-1.5 py-0.5 rounded bg-amber-50 border border-amber-200 text-amber-900 font-bold">
                                    In Repair: {hqInRepairUnitsCount}
                                  </span>
                                )}
                                <span className="font-sans text-[10.5px] text-slate-500 font-medium">
                                  (Click row to view Serials)
                                </span>
                              </div>
                            )}
                            {stock.focReceived > 0 && (
                              <div className="mt-1 flex flex-wrap items-center gap-1.5">
                                <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-xs font-bold bg-indigo-50 text-indigo-800 border border-indigo-200">
                                  🎁 Includes Client FOC{stock.focClientLabel ? ` (${stock.focClientLabel})` : ''}: {formatNumber(stock.focReceived)} {item.unit}
                                </span>
                                {stock.companyReceived > 0 && (
                                  <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-xs font-semibold bg-emerald-50 text-emerald-800 border border-emerald-200">
                                    📦 GRN: {formatNumber(stock.companyReceived)} {item.unit}
                                  </span>
                                )}
                              </div>
                            )}
                          </td>
                          <td className="py-3.5 px-3.5 text-slate-600 whitespace-normal break-words font-medium">
                            {item.category}
                          </td>
                          <td className="py-3.5 px-3.5 text-center text-slate-600 font-semibold">
                            {item.unit}
                          </td>
                          <td className="py-3.5 px-3.5 text-right font-mono text-slate-800 font-bold">
                            <div>{formatNumber(stock.totalReceived)}</div>
                            {stock.focReceived > 0 && (
                              <div className="text-xs text-indigo-700 font-sans font-bold">
                                🎁 {formatNumber(stock.focReceived)} FOC
                              </div>
                            )}
                          </td>
                          <td className="py-3.5 px-3.5 text-right font-mono text-slate-800 font-bold">
                            <div>{stock.dispatched > 0 ? `-${formatNumber(stock.dispatched)}` : '0'}</div>
                            {stock.focDispatched > 0 && (
                              <div className="text-xs text-indigo-700 font-sans font-bold">
                                🎁 -{formatNumber(stock.focDispatched)} FOC
                              </div>
                            )}
                          </td>
                          <td className="py-3.5 px-4 text-right">
                            {stock.availableBalance === 0 && stock.inServiceOut > 0 ? (
                              <div className="flex flex-col items-end gap-1">
                                <span className="text-xs font-mono font-bold text-slate-600">
                                  0 {item.unit} Active in Yard
                                </span>
                                <span className="inline-flex items-center gap-1 text-[10.5px] font-mono font-extrabold text-violet-900 bg-violet-100 border border-violet-300 rounded-md px-2 py-0.5">
                                  <Wrench className="w-3 h-3 text-violet-700 shrink-0" />
                                  Sent to Repair: {formatNumber(stock.inServiceOut)} {item.unit}
                                </span>
                              </div>
                            ) : (
                              <StockBalanceCell
                                balance={stock.availableBalance}
                                threshold={stock.threshold}
                                unit={item.unit}
                              />
                            )}
                            {stock.inServiceOut > 0 && (() => {
                              const hqSentRepairs = activeServiceRepairs.filter(
                                (r) =>
                                  r.itemId === item.id &&
                                  (r.originLocationType === 'HQ' || r.originLocationId === 'MAIN') &&
                                  (r.status === 'Sent to Service / Repair' ||
                                    r.status === 'Repair Done & Ready to Release Back')
                              );
                              const locs = summarizeActiveRepairsLocations(hqSentRepairs);
                              return (
                                <div className="mt-1 flex flex-col items-end gap-1">
                                  {stock.availableBalance > 0 && (
                                    <div className="inline-flex items-center gap-1 text-[10.5px] font-mono font-bold text-violet-900 bg-violet-50 border border-violet-200 rounded-md px-1.5 py-0.5">
                                      <Wrench className="w-3 h-3 text-violet-600 shrink-0" />
                                      <span>
                                        Sent to Repair: {formatNumber(stock.inServiceOut)} {item.unit}
                                      </span>
                                    </div>
                                  )}
                                  {locs.slice(0, 2).map((g) => (
                                    <div
                                      key={g.location}
                                      className="inline-flex items-center gap-1 text-[10px] font-sans font-semibold text-violet-800 bg-violet-50/80 border border-violet-200 rounded px-1.5 py-0.5 max-w-[220px]"
                                    >
                                      <MapPin className="w-3 h-3 text-violet-600 shrink-0" />
                                      <span className="truncate" title={`Currently in: ${g.location}`}>
                                        Currently in: <strong>{g.location}</strong>
                                      </span>
                                    </div>
                                  ))}
                                  {(() => {
                                    const actionableMarkDoneHqRepairs = hqSentRepairs.filter((r) =>
                                      canUserMarkRepairDone(r)
                                    );
                                    const actionableReceiveHqRepairs = hqSentRepairs.filter((r) =>
                                      canUserReceiveServiceRepair(r)
                                    );
                                    if (
                                      actionableMarkDoneHqRepairs.length === 0 &&
                                      actionableReceiveHqRepairs.length === 0
                                    ) {
                                      return null;
                                    }
                                    return (
                                      <div className="flex flex-wrap justify-end gap-1">
                                        {actionableMarkDoneHqRepairs.length > 0 && (
                                          <button
                                            type="button"
                                            onClick={(e) => {
                                              e.stopPropagation();
                                              if (actionableMarkDoneHqRepairs.length === 1) {
                                                setCompletingServiceRepair(actionableMarkDoneHqRepairs[0]);
                                              } else {
                                                setActiveTab('service-repairs');
                                              }
                                            }}
                                            className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-cyan-600 hover:bg-cyan-700 text-white text-[10px] font-bold shadow-2xs transition-colors cursor-pointer"
                                          >
                                            <CheckCircle2 className="w-2.5 h-2.5 shrink-0" />
                                            <span>
                                              {actionableMarkDoneHqRepairs.length === 1
                                                ? 'Mark Repair Done'
                                                : `Mark Done (${actionableMarkDoneHqRepairs.length})`}
                                            </span>
                                          </button>
                                        )}
                                        {actionableReceiveHqRepairs.length > 0 && (
                                          <button
                                            type="button"
                                            onClick={(e) => {
                                              e.stopPropagation();
                                              if (actionableReceiveHqRepairs.length === 1) {
                                                setCompletingServiceRepair(actionableReceiveHqRepairs[0]);
                                              } else {
                                                setActiveTab('service-repairs');
                                              }
                                            }}
                                            className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-emerald-600 hover:bg-emerald-700 text-white text-[10px] font-bold shadow-2xs transition-colors cursor-pointer"
                                          >
                                            <RotateCcw className="w-2.5 h-2.5 shrink-0" />
                                            <span>
                                              {actionableReceiveHqRepairs.length === 1
                                                ? 'Receive to Stock'
                                                : `Receive to Stock (${actionableReceiveHqRepairs.length})`}
                                            </span>
                                          </button>
                                        )}
                                      </div>
                                    );
                                  })()}
                                </div>
                              );
                            })()}
                            {(() => {
                              const pendingInfo = getPendingReservedStock(item.id, { requestCategory: 'normal' });
                              if (pendingInfo.pendingReserved <= 0) return null;
                              return (
                                <div
                                  className="mt-1 text-[10.5px] font-mono font-bold text-amber-800 bg-amber-50 border border-amber-200 rounded-md px-1.5 py-0.5 inline-block"
                                  title={`${pendingInfo.pendingRequestCount} Pending Approval requisition(s) currently reserve ${formatNumber(pendingInfo.pendingReserved)} ${item.unit}. Net unreserved free stock: ${formatNumber(pendingInfo.freeAvailable)} ${item.unit}.`}
                                >
                                  ⏳ Res: {formatNumber(pendingInfo.pendingReserved)} · Free: {formatNumber(pendingInfo.freeAvailable)}
                                </div>
                              );
                            })()}
                          </td>
                          <td
                            className="py-3.5 px-3.5 text-center whitespace-nowrap"
                            onClick={(e) => e.stopPropagation()}
                          >
                            {(() => {
                              const repairCount = activeServiceRepairs.filter((r) => r.itemId === item.id).length;
                              return (
                                <div className="inline-flex items-center justify-center gap-1.5 whitespace-nowrap">
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setExpandedTraceItemId((prev) => (prev === item.id ? null : item.id))
                                    }
                                    className={`no-glass-btn inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold border shadow-2xs transition-all cursor-pointer active:scale-95 whitespace-nowrap ${
                                      isExpanded
                                        ? 'bg-slate-900 text-white border-slate-900 ring-2 ring-teal-500/30'
                                        : 'bg-slate-800 hover:bg-slate-900 text-white border-slate-800'
                                    }`}
                                  >
                                    <Layers className="w-3.5 h-3.5 shrink-0" />
                                    <span>
                                      {isExpanded
                                        ? 'Hide'
                                        : isSerialized
                                        ? `Serials (${hqTotalUnitsCount})`
                                        : 'Summary'}
                                    </span>
                                  </button>
                                  {isMachineryItem(item) && canUserSendLocationToService('HQ', 'MAIN') && (
                                    <button
                                      type="button"
                                      onClick={() => {
                                        setSendServiceAssetId(undefined);
                                        setSendServiceItem(item);
                                      }}
                                      className="no-glass-btn inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-300 text-xs font-bold shadow-2xs transition-all cursor-pointer active:scale-95 whitespace-nowrap"
                                      title="Send machine/equipment unit from HQ Main Stock to Service / Repair"
                                    >
                                      <Wrench className="w-3.5 h-3.5 shrink-0" />
                                      <span>Service</span>
                                    </button>
                                  )}
                                  {(isMachineryItem(item) || repairCount > 0) && (
                                    <button
                                      type="button"
                                      onClick={() => {
                                        setHistoryModalAssetId(undefined);
                                        setHistoryModalItem(item);
                                      }}
                                      className={`no-glass-btn inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-xs font-bold border shadow-2xs transition-all cursor-pointer active:scale-95 whitespace-nowrap ${
                                        repairCount > 0
                                          ? 'bg-indigo-50 hover:bg-indigo-100 text-indigo-800 border-indigo-300'
                                          : 'bg-white hover:bg-slate-50 text-slate-700 border-slate-200'
                                      }`}
                                      title="View Repair History for this Machine / Equipment"
                                    >
                                      <History className="w-3.5 h-3.5 shrink-0" />
                                      <span>{repairCount > 0 ? `History (${repairCount})` : 'History'}</span>
                                    </button>
                                  )}
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setSelectedItemId(item.id);
                                      setUnitCost(item.unitPrice);
                                      setSerialNumbers([]);
                                      setShowLogModal(true);
                                    }}
                                    className="no-glass-btn inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-white hover:bg-teal-50 text-teal-800 border border-teal-300 hover:border-teal-400 text-xs font-bold shadow-2xs transition-all cursor-pointer active:scale-95 whitespace-nowrap"
                                  >
                                    + Inbound
                                  </button>
                                </div>
                              );
                            })()}
                          </td>
                        </tr>
                        {isExpanded && (
                          <tr className="bg-slate-100/70">
                            <td colSpan={8} className="p-2.5 sm:p-3.5 space-y-3">
                              {isSerialized && (
                                <SerializedUnitsSubTable
                                  item={item}
                                  locationType="HQ"
                                  locationId="MAIN"
                                  locationName="HQ Main Warehouse"
                                  onSendUnitToService={
                                    isMachineryItem(item)
                                      ? (itm, sn) => {
                                          setSendServiceAssetId(sn);
                                          setSendServiceItem(itm);
                                        }
                                      : undefined
                                  }
                                  onViewUnitHistory={(itm, sn) => {
                                    setHistoryModalAssetId(sn);
                                    setHistoryModalItem(itm);
                                  }}
                                />
                              )}
                              <ItemTraceabilitySummaryPanel
                                item={item}
                                mode="central"
                                onClose={() => setExpandedTraceItemId(null)}
                              />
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
            currentPage={inventoryPagination.currentPage}
            totalPages={inventoryPagination.totalPages}
            totalItems={inventoryPagination.totalItems}
            startIndex={inventoryPagination.startIndex}
            endIndex={inventoryPagination.endIndex}
            pageSize={inventoryPagination.pageSize}
            onPageChange={inventoryPagination.setCurrentPage}
            onPageSizeChange={inventoryPagination.setPageSize}
            itemLabel="items"
          />
        </div>
      )}

      {/* Tab: Returned From Sites */}
      {activeTab === 'returned-sites' && (
        <div className="space-y-6">
          {/* KPI Summary Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="glass-waterfall-band bg-gradient-to-br from-emerald-50/95 via-white/95 to-teal-50/90 p-4 rounded-2xl border border-emerald-200/90 border-t-[3px] border-t-emerald-500 shadow-[0_10px_24px_-12px_rgba(16,185,129,0.22),inset_0_1px_0_rgba(255,255,255,0.95)]">
              <div className="flex items-center justify-between text-emerald-800 mb-2">
                <span className="text-xs font-bold uppercase tracking-wider">Good Stock Batches Restocked</span>
                <div className="p-2 bg-emerald-600 text-white rounded-xl shadow-xs">
                  <RotateCcw className="w-4 h-4" />
                </div>
              </div>
              <div className="text-2xl font-black text-emerald-950 font-mono">
                {goodReturns.length}
              </div>
              <div className="text-[11px] text-emerald-700 font-semibold mt-1">
                Directly added to Central Stock balance
              </div>
            </div>

            <div className="glass-waterfall-band bg-gradient-to-br from-sky-50/95 via-white/95 to-blue-50/90 p-4 rounded-2xl border border-sky-200/90 border-t-[3px] border-t-sky-500 shadow-[0_10px_24px_-12px_rgba(14,165,233,0.22),inset_0_1px_0_rgba(255,255,255,0.95)]">
              <div className="flex items-center justify-between text-sky-800 mb-2">
                <span className="text-xs font-bold uppercase tracking-wider">Total Units Returned from Sites</span>
                <div className="p-2 bg-sky-600 text-white rounded-xl shadow-xs">
                  <Boxes className="w-4 h-4" />
                </div>
              </div>
              <div className="text-2xl font-black text-sky-950 font-mono">
                {formatNumber(goodReturns.reduce((sum, br) => sum + Number(br.quantity), 0))}
              </div>
              <div className="text-[11px] text-sky-700 font-semibold mt-1">
                Verified in good/usable condition
              </div>
            </div>

            <div className="glass-waterfall-band bg-gradient-to-br from-purple-50/95 via-white/95 to-indigo-50/90 p-4 rounded-2xl border border-purple-200/90 border-t-[3px] border-t-purple-500 shadow-[0_10px_24px_-12px_rgba(147,51,234,0.22),inset_0_1px_0_rgba(255,255,255,0.95)]">
              <div className="flex items-center justify-between text-purple-800 mb-2">
                <span className="text-xs font-bold uppercase tracking-wider">Active Branch Locations</span>
                <div className="p-2 bg-purple-600 text-white rounded-xl shadow-xs">
                  <Building2 className="w-4 h-4" />
                </div>
              </div>
              <div className="text-2xl font-black text-purple-950 font-mono">
                {new Set(goodReturns.map((br) => br.siteId)).size}
              </div>
              <div className="text-[11px] text-purple-700 font-semibold mt-1">
                Participating branch sites
              </div>
            </div>
          </div>

          {/* Table of Good Stock Returned From Sites */}
          <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
            <div className="p-3 bg-slate-50/60 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600">
              <div className="flex items-center gap-2">
                <RotateCcw className="w-4 h-4 text-emerald-600" />
                <span className="font-semibold text-slate-800">Branch Stock Returns Log (Good / Restock to Central Yard)</span>
                <span>· Showing: <strong className="font-mono text-slate-900">{filteredGoodReturns.length}</strong></span>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead className="bg-slate-50 text-slate-700 font-semibold border-b border-slate-200">
                  <tr>
                    <th className="py-3 px-3">Slip Number</th>
                    <th className="py-3 px-3">Return Date</th>
                    <th className="py-3 px-3">Originating Branch Site</th>
                    <th className="py-3 px-3">Item Code</th>
                    <th className="py-3 px-4">Item Name</th>
                    <th className="py-3 px-3 text-right">Returned Qty</th>
                    <th className="py-3 px-3 text-center">Condition</th>
                    <th className="py-3 px-4">Reason / Notes</th>
                    <th className="py-3 px-3">Returned By</th>
                    <th className="py-3 px-3 text-center">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredGoodReturns.length === 0 ? (
                    <tr>
                      <td colSpan={10} className="py-12 text-center text-slate-400">
                        <div className="flex flex-col items-center justify-center gap-2">
                          <RotateCcw className="w-6 h-6 text-slate-300" />
                          <span className="font-semibold text-slate-700">No branch return records found.</span>
                          <span className="text-[11px] text-slate-500">
                            When sites transfer usable stock back to Central Yard, vouchers and restocked quantities appear here.
                          </span>
                        </div>
                      </td>
                    </tr>
                  ) : (
                    goodReturnsPagination.paginatedItems.map((br) => {
                      const itm = items.find((i) => i.id === br.itemId);
                      return (
                        <tr key={br.id} className="hover:bg-slate-50/70 transition-colors">
                          <td className="py-3 px-3 font-mono font-bold text-emerald-800 whitespace-nowrap">
                            {br.branchReturnNumber}
                          </td>
                          <td className="py-3 px-3 text-slate-600 whitespace-nowrap font-mono text-[11px]">
                            {formatDateTime(br.returnDate)}
                          </td>
                          <td className="py-3 px-3 font-medium text-slate-900 whitespace-nowrap">
                            <div className="flex items-center gap-1.5">
                              <Building2 className="w-3.5 h-3.5 text-slate-400" />
                              <span>{br.siteName || br.fromSiteName || 'Branch Site'}</span>
                            </div>
                          </td>
                          <td className="py-3 px-3 font-mono font-semibold text-slate-800 whitespace-nowrap">
                            {itm?.itemCode || 'CODE'}
                          </td>
                          <td className="py-3 px-4 text-slate-800 font-medium max-w-xs">
                            {itm?.itemName || 'Item'}
                          </td>
                          <td className="py-3 px-3 text-right font-mono font-bold text-emerald-700 whitespace-nowrap">
                            +{formatNumber(br.quantity)} <span className="text-slate-500 text-[10px] font-normal">{itm?.unit}</span>
                          </td>
                          <td className="py-3 px-3 text-center whitespace-nowrap">
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                              <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                              <span>Good / Restock</span>
                            </span>
                          </td>
                          <td className="py-3 px-4 text-slate-600 max-w-xs truncate" title={br.reason}>
                            {br.reason || 'Surplus stock returned to central yard'}
                          </td>
                          <td className="py-3 px-3 text-slate-600 whitespace-nowrap text-[11px]">
                            {br.returnedBy || 'Site Officer'}
                          </td>
                          <td className="py-3 px-3 text-center whitespace-nowrap">
                            <button
                              type="button"
                              onClick={() => setSelectedReturnForPrint(br)}
                              className="px-3 py-1.5 rounded-lg bg-white hover:bg-slate-100 text-slate-800 border border-slate-300 shadow-2xs text-xs font-bold flex items-center gap-1.5 mx-auto transition-all cursor-pointer active:scale-95"
                              title="Print / View Return Voucher"
                            >
                              <Printer className="w-3.5 h-3.5 text-slate-700" />
                              <span>Print Voucher</span>
                            </button>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
            <TablePaginationBar
              currentPage={goodReturnsPagination.currentPage}
              totalPages={goodReturnsPagination.totalPages}
              totalItems={goodReturnsPagination.totalItems}
              startIndex={goodReturnsPagination.startIndex}
              endIndex={goodReturnsPagination.endIndex}
              pageSize={goodReturnsPagination.pageSize}
              onPageChange={goodReturnsPagination.setCurrentPage}
              onPageSizeChange={goodReturnsPagination.setPageSize}
              itemLabel="return slips"
            />
          </div>
        </div>
      )}

      {/* Tab: Damaged Returned From Site */}
      {activeTab === 'damaged-returned' && (
        <div className="space-y-6">
          {/* Policy Information Banner */}
          <div className="bg-amber-50/90 border border-amber-200 rounded-xl p-4 flex flex-col md:flex-row items-start md:items-center justify-between gap-4 text-xs text-amber-950">
            <div className="flex items-start gap-3">
              <ShieldAlert className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
              <div>
                <h3 className="font-bold text-amber-900 text-sm">
                  Damaged Stock Quarantine & Recovery Workflow
                </h3>
                <p className="text-amber-800 mt-0.5 leading-relaxed">
                  Materials returned as <strong>"Damaged / Scrap"</strong> are isolated in quarantined Damaged Stock and strictly <strong>excluded from Main Available Stock</strong>. Once a damaged unit is repaired, tested, or reconditioned to working standard, click <strong>"Repair & Restore to Main Stock"</strong> to safely transfer units into Central Usable Inventory.
                </p>
              </div>
            </div>
          </div>

          {/* KPI Summary Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="glass-waterfall-band bg-gradient-to-br from-amber-50/95 via-white/95 to-orange-50/90 p-4 rounded-2xl border border-amber-200/90 border-t-[3px] border-t-amber-500 shadow-[0_10px_24px_-12px_rgba(245,158,11,0.24),inset_0_1px_0_rgba(255,255,255,0.95)]">
              <div className="flex items-center justify-between text-amber-800 mb-2">
                <span className="text-xs font-bold uppercase tracking-wider">Damaged Units in Yard</span>
                <div className="p-2 bg-amber-500 text-white rounded-xl shadow-xs">
                  <AlertTriangle className="w-4 h-4" />
                </div>
              </div>
              <div className="text-2xl font-black text-amber-900 font-mono">
                {formatNumber(totalDamagedUnitsInYard)}
              </div>
              <div className="text-[11px] text-amber-800 font-semibold mt-1">
                Quarantined · Excluded from Central Balance
              </div>
            </div>

            <div className="glass-waterfall-band bg-gradient-to-br from-rose-50/95 via-white/95 to-pink-50/90 p-4 rounded-2xl border border-rose-200/90 border-t-[3px] border-t-rose-500 shadow-[0_10px_24px_-12px_rgba(244,63,94,0.22),inset_0_1px_0_rgba(255,255,255,0.95)]">
              <div className="flex items-center justify-between text-rose-800 mb-2">
                <span className="text-xs font-bold uppercase tracking-wider">Damaged Inbound Notes</span>
                <div className="p-2 bg-rose-600 text-white rounded-xl shadow-xs">
                  <ShieldAlert className="w-4 h-4" />
                </div>
              </div>
              <div className="text-2xl font-black text-rose-950 font-mono">
                {damagedReturns.length}
              </div>
              <div className="text-[11px] text-rose-700 font-semibold mt-1">
                Logged from site returns
              </div>
            </div>

            <div className="glass-waterfall-band bg-gradient-to-br from-emerald-50/95 via-white/95 to-teal-50/90 p-4 rounded-2xl border border-emerald-200/90 border-t-[3px] border-t-emerald-500 shadow-[0_10px_24px_-12px_rgba(16,185,129,0.22),inset_0_1px_0_rgba(255,255,255,0.95)]">
              <div className="flex items-center justify-between text-emerald-800 mb-2">
                <span className="text-xs font-bold uppercase tracking-wider">Repaired & Restored to Main</span>
                <div className="p-2 bg-emerald-600 text-white rounded-xl shadow-xs">
                  <Wrench className="w-4 h-4" />
                </div>
              </div>
              <div className="text-2xl font-black text-emerald-900 font-mono">
                {formatNumber(totalRestoredUnits)}
              </div>
              <div className="text-[11px] text-emerald-700 font-semibold mt-1">
                Refurbished back to usable inventory
              </div>
            </div>
          </div>

          {/* Section 1: Damaged Stock Balance by Item & Restore Action */}
          <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
            <div className="p-3 bg-slate-50/60 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-700">
              <div className="flex items-center gap-2">
                <Wrench className="w-4 h-4 text-amber-600" />
                <span className="font-bold text-slate-900">Current Quarantined Damaged Stock by Material</span>
                <span>· ({filteredDamagedCatalog.length} Items with Damaged Activity)</span>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead className="bg-slate-50 text-slate-700 font-semibold border-b border-slate-200">
                  <tr>
                    <th className="py-3 px-3">Item Code</th>
                    <th className="py-3 px-4">Item Name</th>
                    <th className="py-3 px-3">Category</th>
                    <th className="py-3 px-3 text-center">Unit</th>
                    <th className="py-3 px-3 text-right">Total Damaged Inbound</th>
                    <th className="py-3 px-3 text-right">Repaired & Restored</th>
                    <th className="py-3 px-4 text-right">Damaged Balance in Yard</th>
                    <th className="py-3 px-3 text-center">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredDamagedCatalog.length === 0 ? (
                    <tr>
                      <td colSpan={8} className="py-10 text-center text-slate-400">
                        <div className="flex flex-col items-center justify-center gap-2">
                          <CheckCircle2 className="w-6 h-6 text-emerald-500" />
                          <span className="font-semibold text-slate-700">No damaged inventory currently quarantined in yard.</span>
                          <span className="text-[11px] text-slate-500">
                            When sites return damaged materials, they will appear here and can be repaired & restored to Main Stock.
                          </span>
                        </div>
                      </td>
                    </tr>
                  ) : (
                    damagedCatalogPagination.paginatedItems.map((row) => (
                      <tr key={row.item.id} className="hover:bg-slate-50/70 transition-colors">
                        <td className="py-3 px-3 font-mono font-bold text-slate-900 whitespace-nowrap">
                          {row.item.itemCode}
                        </td>
                        <td className="py-3 px-4 text-slate-800 font-medium max-w-xs">
                          {row.item.itemName}
                        </td>
                        <td className="py-3 px-3 text-slate-600 whitespace-nowrap">
                          {row.item.category}
                        </td>
                        <td className="py-3 px-3 text-center text-slate-600 font-medium">
                          {row.item.unit}
                        </td>
                        <td className="py-3 px-3 text-right font-mono text-slate-600">
                          {formatNumber(row.totalDamagedReceived)}
                        </td>
                        <td className="py-3 px-3 text-right font-mono text-emerald-700 font-semibold">
                          {formatNumber(row.totalRestored)}
                        </td>
                        <td className="py-3 px-4 text-right">
                          <span
                            className={`inline-block font-mono font-bold px-2 py-0.5 rounded text-xs ${
                              row.availableBalance > 0
                                ? 'bg-amber-100 text-amber-900 border border-amber-300'
                                : 'bg-slate-100 text-slate-600'
                            }`}
                          >
                            {formatNumber(row.availableBalance)} {row.item.unit}
                          </span>
                        </td>
                        <td className="py-3 px-3 text-center whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() => handleOpenRestoreModal(row.item, row.availableBalance)}
                            disabled={row.availableBalance <= 0 || !isCentralAdmin}
                            className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 mx-auto transition-colors cursor-pointer ${
                              row.availableBalance > 0 && isCentralAdmin
                                ? 'bg-emerald-600 hover:bg-emerald-500 text-white shadow-xs'
                                : 'bg-slate-100 text-slate-400 cursor-not-allowed'
                            }`}
                            title={
                              !isCentralAdmin
                                ? 'Restoring stock is restricted to Super Admin Central'
                                : row.availableBalance <= 0
                                ? 'No damaged stock remaining to restore'
                                : 'Restore repaired material back to Main Central Inventory'
                            }
                          >
                            <Wrench className="w-3.5 h-3.5" />
                            <span>Repair & Restore to Main Stock</span>
                          </button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
            <TablePaginationBar
              currentPage={damagedCatalogPagination.currentPage}
              totalPages={damagedCatalogPagination.totalPages}
              totalItems={damagedCatalogPagination.totalItems}
              startIndex={damagedCatalogPagination.startIndex}
              endIndex={damagedCatalogPagination.endIndex}
              pageSize={damagedCatalogPagination.pageSize}
              onPageChange={damagedCatalogPagination.setCurrentPage}
              onPageSizeChange={damagedCatalogPagination.setPageSize}
              itemLabel="damaged items"
            />
          </div>

          {/* Section 2: Chronological Damaged Returns from Sites */}
          <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
            <div className="p-3 bg-slate-50/60 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600">
              <div className="flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 text-rose-600" />
                <span className="font-semibold text-slate-800">Damaged Returns Log from Branch Sites</span>
                <span>· Total Records: <strong className="font-mono text-slate-900">{filteredDamagedReturns.length}</strong></span>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead className="bg-slate-50 text-slate-700 font-semibold border-b border-slate-200">
                  <tr>
                    <th className="py-3 px-3">Slip Number</th>
                    <th className="py-3 px-3">Date</th>
                    <th className="py-3 px-3">Branch Site</th>
                    <th className="py-3 px-3">Item Code</th>
                    <th className="py-3 px-4">Item Name</th>
                    <th className="py-3 px-3 text-right">Damaged Qty</th>
                    <th className="py-3 px-3 text-center">Condition</th>
                    <th className="py-3 px-4">Damage Description / Notes</th>
                    <th className="py-3 px-3">Reported By</th>
                    <th className="py-3 px-3 text-center">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredDamagedReturns.length === 0 ? (
                    <tr>
                      <td colSpan={10} className="py-8 text-center text-slate-400">
                        No damaged stock return slips logged.
                      </td>
                    </tr>
                  ) : (
                    damagedReturnsPagination.paginatedItems.map((br) => {
                      const itm = items.find((i) => i.id === br.itemId);
                      return (
                        <tr key={br.id} className="hover:bg-slate-50/70 transition-colors">
                          <td className="py-3 px-3 font-mono font-bold text-amber-800 whitespace-nowrap ledger-stripe-amber">
                            {br.branchReturnNumber}
                          </td>
                          <td className="py-3 px-3 text-slate-600 whitespace-nowrap font-mono text-[11px]">
                            {formatDateTime(br.returnDate)}
                          </td>
                          <td className="py-3 px-3 font-medium text-slate-900 whitespace-nowrap">
                            <div className="flex items-center gap-1.5">
                              <Building2 className="w-3.5 h-3.5 text-slate-400" />
                              <span>{br.siteName || br.fromSiteName || 'Branch Site'}</span>
                            </div>
                          </td>
                          <td className="py-3 px-3 font-mono font-semibold text-slate-800 whitespace-nowrap">
                            {itm?.itemCode || 'CODE'}
                          </td>
                          <td className="py-3 px-4 text-slate-800 font-medium max-w-xs">
                            {itm?.itemName || 'Item'}
                          </td>
                          <td className="py-3 px-3 text-right font-mono font-bold text-rose-700 whitespace-nowrap">
                            {formatNumber(br.quantity)} <span className="text-slate-500 text-[10px] font-normal">{itm?.unit}</span>
                          </td>
                          <td className="py-3 px-3 text-center whitespace-nowrap">
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-50 text-amber-800 border border-amber-300">
                              <AlertTriangle className="w-3 h-3 text-amber-600" />
                              <span>Damaged / Scrap</span>
                            </span>
                          </td>
                          <td className="py-3 px-4 text-slate-600 max-w-xs truncate" title={br.reason}>
                            {br.reason || 'Damaged at project site'}
                          </td>
                          <td className="py-3 px-3 text-slate-600 whitespace-nowrap text-[11px]">
                            {br.returnedBy || 'Site Officer'}
                          </td>
                          <td className="py-3 px-3 text-center whitespace-nowrap">
                            <button
                              type="button"
                              onClick={() => setSelectedReturnForPrint(br)}
                              className="px-3 py-1.5 rounded-lg bg-white hover:bg-slate-100 text-slate-800 border border-slate-300 shadow-2xs text-xs font-bold flex items-center gap-1.5 mx-auto transition-all cursor-pointer active:scale-95"
                              title="Print / View Return Voucher"
                            >
                              <Printer className="w-3.5 h-3.5 text-slate-700" />
                              <span>Print Voucher</span>
                            </button>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
            <TablePaginationBar
              currentPage={damagedReturnsPagination.currentPage}
              totalPages={damagedReturnsPagination.totalPages}
              totalItems={damagedReturnsPagination.totalItems}
              startIndex={damagedReturnsPagination.startIndex}
              endIndex={damagedReturnsPagination.endIndex}
              pageSize={damagedReturnsPagination.pageSize}
              onPageChange={damagedReturnsPagination.setCurrentPage}
              onPageSizeChange={damagedReturnsPagination.setPageSize}
              itemLabel="damaged slips"
            />
          </div>

          {/* Section 3: Repaired & Restored to Main Stock Log */}
          <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
            <div className="p-3 bg-slate-50/60 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600">
              <div className="flex items-center gap-2">
                <History className="w-4 h-4 text-emerald-600" />
                <span className="font-semibold text-slate-800">History of Repaired Materials Restored to Main Central Inventory</span>
                <span>· ({damagedRestorations.filter((dr) => !dr.isDeleted).length} Restorations)</span>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead className="bg-slate-50 text-slate-700 font-semibold border-b border-slate-200">
                  <tr>
                    <th className="py-3 px-3">Restoration No</th>
                    <th className="py-3 px-3">Date Restored</th>
                    <th className="py-3 px-3">Item Code</th>
                    <th className="py-3 px-4">Item Name</th>
                    <th className="py-3 px-3 text-right">Restored Quantity</th>
                    <th className="py-3 px-3">Restored By</th>
                    <th className="py-3 px-4">Repair & Reconditioning Notes</th>
                    <th className="py-3 px-3 text-center">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {damagedRestorations.filter((dr) => !dr.isDeleted).length === 0 ? (
                    <tr>
                      <td colSpan={8} className="py-8 text-center text-slate-400">
                        No damaged stock restorations recorded yet. When damaged materials are repaired and restored, records appear here.
                      </td>
                    </tr>
                  ) : (
                    restorationsPagination.paginatedItems.map((dr) => {
                        const itm = items.find((i) => i.id === dr.itemId);
                        return (
                          <tr key={dr.id} className="hover:bg-slate-50/70 transition-colors">
                            <td className="py-3 px-3 font-mono font-bold text-emerald-700 whitespace-nowrap">
                              {dr.restorationNumber}
                            </td>
                            <td className="py-3 px-3 text-slate-600 whitespace-nowrap font-mono text-[11px]">
                              {formatDateTime(dr.restoredDate)}
                            </td>
                            <td className="py-3 px-3 font-mono font-semibold text-slate-800 whitespace-nowrap">
                              {itm?.itemCode || 'CODE'}
                            </td>
                            <td className="py-3 px-4 text-slate-800 font-medium max-w-xs">
                              {itm?.itemName || 'Item'}
                            </td>
                            <td className="py-3 px-3 text-right font-mono font-bold text-emerald-700 whitespace-nowrap">
                              +{formatNumber(dr.quantity)} <span className="text-slate-500 text-[10px] font-normal">{itm?.unit}</span>
                            </td>
                            <td className="py-3 px-3 text-slate-600 whitespace-nowrap text-[11px]">
                              {dr.restoredBy}
                            </td>
                            <td className="py-3 px-4 text-slate-600 max-w-xs">
                              {dr.notes || 'Repaired and tested'}
                            </td>
                            <td className="py-3 px-3 text-center whitespace-nowrap">
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                                <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                                <span>Restored to Main</span>
                              </span>
                            </td>
                          </tr>
                        );
                      })
                  )}
                </tbody>
              </table>
            </div>
            <TablePaginationBar
              currentPage={restorationsPagination.currentPage}
              totalPages={restorationsPagination.totalPages}
              totalItems={restorationsPagination.totalItems}
              startIndex={restorationsPagination.startIndex}
              endIndex={restorationsPagination.endIndex}
              pageSize={restorationsPagination.pageSize}
              onPageChange={restorationsPagination.setCurrentPage}
              onPageSizeChange={restorationsPagination.setPageSize}
              itemLabel="restorations"
            />
          </div>
        </div>
      )}

      {/* Tab 2: Complete Timestamped Transaction History Log */}
      {activeTab === 'history' && (
        <div className="bg-white rounded-2xl border border-slate-200/90 shadow-xs overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-[13.5px] text-left border-collapse">
              <thead className="bg-slate-50/90 text-slate-700 font-bold border-b border-slate-200 text-xs uppercase tracking-wider">
                <tr>
                  <th className="py-3 px-4 w-48 whitespace-nowrap">Date &amp; Type</th>
                  <th className="py-3 px-3.5 w-56">Reference &amp; Origin</th>
                  <th className="py-3 px-4 min-w-[260px]">Item &amp; Receipt Notes</th>
                  <th className="py-3 px-3.5 text-right w-32 whitespace-nowrap">Qty Received</th>
                  <th className="py-3 px-3.5 text-right w-32 whitespace-nowrap">Unit Cost</th>
                  <th className="py-3 px-3.5 text-right w-32 whitespace-nowrap">Total Cost</th>
                  <th className="py-3 px-4 text-right w-40 whitespace-nowrap">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredHistory.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="py-12 text-center text-slate-400 text-sm">
                      <div className="flex flex-col items-center justify-center gap-1.5">
                        <History className="w-6 h-6 text-slate-300" />
                        <span className="font-semibold text-slate-600">No inbound transactions found.</span>
                      </div>
                    </td>
                  </tr>
                ) : (
                  historyPagination.paginatedItems.map((entry) => {
                    const itm = items.find((i) => i.id === entry.itemId);
                    const totalCost = Math.round(Number(entry.quantity) * Number(entry.unitCost));
                    return (
                      <tr key={entry.id} className="hover:bg-slate-50/80 transition-colors align-top">
                        <td className="py-3 px-4 whitespace-nowrap">
                          <div className="font-mono text-xs font-semibold text-slate-700 tabular-nums">
                            {formatDateTime(entry.timestamp)}
                          </div>
                          <div className="mt-1 flex items-center gap-1.5">
                            <span
                              className={`inline-flex items-center px-2 py-0.5 rounded text-xs font-bold ${
                                entry.entryType === 'Purchase'
                                  ? 'bg-blue-50 text-blue-700 border border-blue-200/80'
                                  : 'bg-purple-50 text-purple-700 border border-purple-200/80'
                              }`}
                            >
                              {entry.entryType}
                            </span>
                            {entry.receivedBy && (
                              <span className="text-xs text-slate-500 truncate max-w-[120px]" title={`Received by: ${entry.receivedBy}`}>
                                · {entry.receivedBy}
                              </span>
                            )}
                          </div>
                        </td>

                        <td className="py-3 px-3.5">
                          <div className="font-mono font-bold text-slate-900 text-[13px] break-words leading-snug">
                            {entry.referenceNo}
                          </div>
                          <div className="text-xs text-slate-600 font-medium mt-0.5 truncate max-w-[210px]" title={entry.supplier}>
                            {entry.supplier}
                          </div>
                        </td>

                        <td className="py-3 px-4">
                          <div className="flex flex-wrap items-center gap-1.5">
                            {itm?.itemCode && (
                              <span className="px-1.5 py-0.5 rounded bg-slate-100 border border-slate-200/80 font-mono text-xs font-bold text-slate-800 shrink-0">
                                {itm.itemCode}
                              </span>
                            )}
                            <span className="font-bold text-slate-900 text-[13.5px] leading-snug">
                              {itm?.itemName || 'Catalog Item'}
                            </span>
                            {entry.serialNumber && (
                              <span className="px-1.5 py-0.5 rounded bg-indigo-50 border border-indigo-200 font-mono text-[11px] font-bold text-indigo-800 shrink-0">
                                S/N: {entry.serialNumber}
                              </span>
                            )}
                          </div>
                          {entry.notes && (
                            <p
                              className="text-xs text-slate-500 mt-1 line-clamp-2 leading-relaxed"
                              title={entry.notes}
                            >
                              {entry.notes}
                            </p>
                          )}
                        </td>

                        <td className="py-3 px-3.5 text-right whitespace-nowrap font-mono tabular-nums">
                          <span className="text-[13.5px] font-extrabold text-emerald-700">
                            +{formatNumber(entry.quantity)}
                          </span>{' '}
                          <span className="text-xs text-slate-500 font-sans font-medium">{itm?.unit}</span>
                        </td>

                        <td className="py-3 px-3.5 text-right font-mono text-slate-700 whitespace-nowrap tabular-nums">
                          {config.currencySymbol}{Number(entry.unitCost).toFixed(2)}
                        </td>

                        <td className="py-3 px-3.5 text-right font-mono font-bold text-slate-900 whitespace-nowrap tabular-nums">
                          {config.currencySymbol}{formatNumber(totalCost)}
                        </td>

                        <td className="py-3 px-4 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => setSelectedEntryForPrint(entry)}
                              className="h-8 px-2.5 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200 hover:border-emerald-300 shadow-2xs text-xs font-bold flex items-center gap-1 transition-colors cursor-pointer"
                              title="Print Official GRN / Stock Receipt Voucher"
                            >
                              <Printer className="w-3.5 h-3.5 shrink-0" />
                              <span>Print GRN</span>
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
            currentPage={historyPagination.currentPage}
            totalPages={historyPagination.totalPages}
            totalItems={historyPagination.totalItems}
            startIndex={historyPagination.startIndex}
            endIndex={historyPagination.endIndex}
            pageSize={historyPagination.pageSize}
            onPageChange={historyPagination.setCurrentPage}
            onPageSizeChange={historyPagination.setPageSize}
            itemLabel="inbound entries"
          />
        </div>
      )}

      {/* Log Incoming Stock Modal */}
      {showLogModal && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4 backdrop-blur-xs overflow-y-auto">
          <div className="bg-white rounded-2xl shadow-2xl max-w-2xl w-full p-6 sm:p-7 border border-slate-200 my-auto min-h-[580px] max-h-[92vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-slate-200 pb-3 mb-4">
              <div className="flex items-center gap-2">
                <Receipt className="w-5 h-5 text-slate-800" />
                <h3 className="font-semibold text-lg text-slate-900">Log Incoming Stock to Main Warehouse</h3>
              </div>
              <button
                onClick={() => setShowLogModal(false)}
                className="p-1 rounded text-slate-400 hover:text-slate-700"
              >
                ✕
              </button>
            </div>

            {errorMsg && (
              <div className="mb-4 p-2.5 bg-red-50 border border-red-200 rounded text-xs text-red-700 font-medium">
                {errorMsg}
              </div>
            )}

            <form onSubmit={handleSubmitEntry} className="space-y-4">
              {/* Entry Type Toggle */}
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">Incoming Method</label>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => handleEntryTypeChange('Purchase')}
                    className={`py-2 px-3 text-xs font-semibold rounded-lg border transition-colors ${
                      entryType === 'Purchase'
                        ? 'bg-slate-900 text-white border-slate-900'
                        : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
                    }`}
                  >
                    Supplier Purchase
                  </button>
                  <button
                    type="button"
                    onClick={() => handleEntryTypeChange('Manual Entry')}
                    className={`py-2 px-3 text-xs font-semibold rounded-lg border transition-colors ${
                      entryType === 'Manual Entry'
                        ? 'bg-slate-900 text-white border-slate-900'
                        : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
                    }`}
                  >
                    Manual Stock / Audit Entry
                  </button>
                </div>
              </div>

              {/* Item Selection */}
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Select Assembly Unit / Item *
                </label>
                <SearchableItemSelect
                  selectedItemId={selectedItemId}
                  onSelectItem={(item) => handleItemSelect(item.id)}
                  required
                />
                {selectedItem && (
                  <div className="mt-2 p-2.5 bg-slate-50 border border-slate-200 rounded-lg text-xs space-y-1">
                    <div className="flex items-center justify-between text-slate-700">
                      <span className="font-mono font-bold text-slate-900">[{selectedItem.itemCode}]</span>
                      <span className="text-[11px] text-slate-500 font-mono">
                        Main Balance:{' '}
                        <strong className="text-slate-900">
                          {formatNumber(getMainWarehouseStock(selectedItem.id).availableBalance)} {selectedItem.unit}
                        </strong>
                      </span>
                    </div>
                    <div className="text-xs sm:text-sm font-extrabold text-slate-900 break-words leading-snug">
                      {selectedItem.itemName}
                    </div>
                    {selectedItem.description && (
                      <p className="text-[11px] text-slate-600 line-clamp-2 break-words italic">
                        {selectedItem.description}
                      </p>
                    )}
                  </div>
                )}
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    {entryType === 'Purchase' ? 'PO / Invoice Number *' : 'Audit / Adjustment Ref *'}
                  </label>
                  <input
                    type="text"
                    value={referenceNo}
                    onChange={(e) => setReferenceNo(e.target.value)}
                    placeholder="e.g. PO-2026-9901"
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs font-mono focus:ring-2 focus:ring-slate-900 focus:outline-none"
                    required
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    {entryType === 'Purchase' ? 'Supplier Name *' : 'Origin / Reason'}
                  </label>
                  <input
                    type="text"
                    value={supplier}
                    onChange={(e) => setSupplier(e.target.value)}
                    placeholder={entryType === 'Purchase' ? 'e.g. Prysmian Cables' : 'e.g. Physical stock count'}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs focus:ring-2 focus:ring-slate-900 focus:outline-none"
                    required
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1 flex items-center justify-between">
                    <span>Received Quantity *</span>
                    {isSelectedSerialized && (
                      <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-amber-50 border border-amber-300 text-amber-900 text-[10px] font-bold">
                        Serialized
                      </span>
                    )}
                  </label>
                  <input
                    type="number"
                    min="1"
                    step={isSelectedSerialized ? '1' : 'any'}
                    value={quantity}
                    onChange={(e) => {
                      const nextVal = e.target.value === '' ? '' : Number(e.target.value);
                      if (isSelectedSerialized && typeof nextVal === 'number') {
                        const cleanInt = Math.max(0, Math.floor(nextVal));
                        setQuantity(cleanInt);
                        setSerialNumbers((prev) => (prev.length > cleanInt ? prev.slice(0, cleanInt) : prev));
                      } else {
                        setQuantity(nextVal);
                      }
                      if (errorMsg) setErrorMsg('');
                    }}
                    placeholder="0"
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs font-mono font-bold focus:ring-2 focus:ring-slate-900 focus:outline-none"
                    required
                  />
                  {isSelectedSerialized && (
                    <p className="text-[10.5px] text-amber-800 mt-1 font-medium">
                      Enter total units delivered, then scan, type, or auto-generate each Serial Number below.
                    </p>
                  )}
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Unit Cost ({config.currencySymbol})
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    value={unitCost}
                    onChange={(e) => setUnitCost(e.target.value === '' ? '' : Number(e.target.value))}
                    placeholder="0.00"
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs font-mono focus:ring-2 focus:ring-slate-900 focus:outline-none"
                  />
                </div>
              </div>

              {isSelectedSerialized && selectedItem && Math.floor(Number(quantity) || 0) > 0 && (
                <SerialBatchEntryPanel
                  item={{
                    id: selectedItem.id,
                    itemCode: selectedItem.itemCode,
                    itemName: selectedItem.itemName,
                    category: selectedItem.category,
                  }}
                  requiredQty={Math.floor(Number(quantity) || 0)}
                  serials={serialNumbers}
                  onChange={(next) => {
                    setSerialNumbers(next);
                    if (errorMsg) setErrorMsg('');
                  }}
                />
              )}

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1 flex items-center justify-between">
                  <span>Allocate / Reserve for Project (Optional)</span>
                  <span className="text-[10px] text-slate-500 font-normal">Reserved items prioritize this project</span>
                </label>
                <select
                  value={reservedProjectId}
                  onChange={(e) => setReservedProjectId(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs font-medium text-slate-900 bg-white focus:ring-2 focus:ring-slate-900 focus:outline-none"
                >
                  <option value="none">📦 Unrestricted General Main Stock (Default)</option>
                  {activeProjects.map((p) => (
                    <option key={p.id} value={p.id}>
                      🎯 {p.projectName} ({p.projectId}) {p.siteIdentifier ? `— Site: ${p.siteIdentifier}` : ''}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Notes / Inspection Comments</label>
                <textarea
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="e.g. Delivered via flatbed, packaging intact, QC inspected."
                  rows={2}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs focus:ring-2 focus:ring-slate-900 focus:outline-none"
                />
              </div>

              <div className="p-3 bg-slate-50 rounded-lg border border-slate-200 text-xs text-slate-600 flex justify-between items-center">
                <span>Total Shipment Valuation:</span>
                <span className="font-mono font-bold text-slate-900 text-sm">
                  {config.currencySymbol}
                  {formatNumber(Math.round(Number(quantity || 0) * Number(unitCost || 0)))}
                </span>
              </div>

              <div className="flex justify-between items-center pt-2 border-t border-slate-200">
                <button
                  type="button"
                  onClick={handleClearFormFields}
                  className="px-3 py-1.5 border border-slate-200 rounded-lg text-xs font-medium text-slate-600 hover:bg-slate-50 transition-colors flex items-center gap-1"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Clear All Fields</span>
                </button>

                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => setShowLogModal(false)}
                    className="px-4 py-2 border border-slate-300 rounded-lg text-xs font-medium text-slate-700 hover:bg-slate-50 transition-colors"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={isSubmittingEntry}
                    className="px-4 py-2 bg-slate-900 hover:bg-slate-800 disabled:opacity-50 disabled:cursor-not-allowed text-white rounded-lg text-xs font-semibold transition-colors shadow-xs"
                  >
                    {isSubmittingEntry ? 'Recording...' : 'Record Inbound Receipt'}
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Repair & Restore Damaged Stock to Main Modal */}
      {restoreModalItem && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-xl max-w-lg w-full p-6 shadow-2xl border border-slate-200">
            <div className="flex items-center justify-between pb-3 mb-4 border-b border-slate-100">
              <div className="flex items-center gap-2">
                <div className="p-2 bg-emerald-50 text-emerald-600 rounded-lg">
                  <Wrench className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-slate-900">
                    Repair & Restore Material to Main Stock
                  </h3>
                  <p className="text-xs text-slate-500">
                    Recover repaired units from quarantined damaged inventory back into Central Yard.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setRestoreModalItem(null)}
                className="text-slate-400 hover:text-slate-600 text-lg cursor-pointer font-bold"
              >
                ✕
              </button>
            </div>

            {restoreErrorMsg && (
              <div className="p-3 bg-rose-50 border border-rose-200 text-rose-700 text-xs rounded-lg mb-4 flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 shrink-0" />
                <span>{restoreErrorMsg}</span>
              </div>
            )}

            <form onSubmit={handleConfirmRestore} className="space-y-4">
              <div className="bg-slate-50 p-3.5 rounded-xl border border-slate-200 space-y-1.5 text-xs">
                <div className="flex justify-between">
                  <span className="text-slate-500">Material Item:</span>
                  <span className="font-bold text-slate-900">{restoreModalItem.itemName}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Item Code:</span>
                  <span className="font-mono font-semibold text-slate-800">{restoreModalItem.itemCode}</span>
                </div>
                <div className="flex justify-between pt-1 border-t border-slate-200">
                  <span className="text-amber-800 font-semibold">Available Damaged In Yard:</span>
                  <span className="font-mono font-bold text-amber-900 text-sm">
                    {formatNumber(restoreModalItem.damagedBalance)} {restoreModalItem.unit}
                  </span>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Units Repaired & Restored to Main Stock *
                </label>
                <div className="relative">
                  <input
                    type="number"
                    min="1"
                    max={restoreModalItem.damagedBalance}
                    step={isSerializedAssetItem(items.find((i) => i.id === restoreModalItem.itemId)) ? 1 : 'any'}
                    required
                    value={restoreQty}
                    onChange={(e) => {
                      const nextVal = e.target.value === '' ? '' : Number(e.target.value);
                      setRestoreQty(nextVal);
                      if (typeof nextVal === 'number' && restoreSerials.length > nextVal) {
                        setRestoreSerials((prev) => prev.slice(0, Math.max(0, Math.floor(nextVal))));
                      }
                    }}
                    placeholder={`1 to ${restoreModalItem.damagedBalance}`}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs font-mono font-bold focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                  />
                  <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs font-semibold text-slate-400">
                    {restoreModalItem.unit}
                  </span>
                </div>
                <p className="text-[11px] text-slate-500 mt-1">
                  This quantity will be deducted from Damaged Stock and credited directly to Central Main Stock balance.
                </p>
              </div>

              {(() => {
                const restoreCatalogItem = items.find((i) => i.id === restoreModalItem.itemId);
                if (!isSerializedAssetItem(restoreCatalogItem) || !restoreQty || Number(restoreQty) <= 0) {
                  return null;
                }
                const scrappedAtHq = activeSerializedUnits.filter(
                  (u) =>
                    u.itemId === restoreModalItem.itemId &&
                    u.status === 'Scrapped' &&
                    !u.inTransitRequestId &&
                    (u.currentLocationType === 'HQ' ||
                      u.currentLocationId === 'MAIN' ||
                      sites.some((s) => s.isMainWarehouse && s.id === u.currentLocationId))
                );
                return (
                  <SerialUnitSelector
                    itemId={restoreModalItem.itemId}
                    itemName={restoreModalItem.itemName}
                    locationType="HQ"
                    locationId="MAIN"
                    locationLabel="HQ Damaged Quarantine"
                    requiredQty={Math.floor(Number(restoreQty))}
                    selectedSerials={restoreSerials}
                    availableUnitsOverride={scrappedAtHq}
                    allowScrapped={true}
                    onChange={setRestoreSerials}
                    compact
                  />
                );
              })()}

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Repair & Reconditioning Details / Inspection Notes
                </label>
                <textarea
                  rows={3}
                  value={restoreNotes}
                  onChange={(e) => setRestoreNotes(e.target.value)}
                  placeholder="e.g. Serviced, parts replaced, bench tested, and verified fit for project deployment."
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                />
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setRestoreModalItem(null)}
                  className="px-4 py-2 border border-slate-300 rounded-lg text-xs font-semibold text-slate-700 hover:bg-slate-50 transition-colors cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 bg-emerald-600 hover:bg-emerald-500 text-white rounded-lg text-xs font-semibold transition-colors shadow-xs flex items-center gap-1.5 cursor-pointer"
                >
                  <Wrench className="w-3.5 h-3.5" />
                  <span>Confirm Restore to Main Stock</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Return Slip Voucher Printable Document Modal */}
      {selectedReturnForPrint && (
        <PrintableDocumentModal
          isOpen={!!selectedReturnForPrint}
          onClose={() => setSelectedReturnForPrint(null)}
          formatGroupOverride="RECEIPT_RETURN_FOC"
          title="INTER-BRANCH RETURN TO CENTRAL YARD NOTE"
          documentNumber={selectedReturnForPrint.branchReturnNumber}
          documentDate={selectedReturnForPrint.returnDate}
          recipientLabel="Receiving Yard"
          recipientName="Main Central Warehouse"
          recipientSubDetails={`Returned from: ${selectedReturnForPrint.siteName || selectedReturnForPrint.fromSiteName} | Processed by: ${selectedReturnForPrint.returnedBy}`}
          notes={`Return Condition: ${selectedReturnForPrint.condition} | Reason: ${selectedReturnForPrint.reason}`}
          items={[
            {
              itemCode: items.find((i) => i.id === selectedReturnForPrint.itemId)?.itemCode || 'CODE',
              itemName: items.find((i) => i.id === selectedReturnForPrint.itemId)?.itemName || 'Material Item',
              category: items.find((i) => i.id === selectedReturnForPrint.itemId)?.category || 'General Equipment',
              quantity: selectedReturnForPrint.quantity,
              unit: items.find((i) => i.id === selectedReturnForPrint.itemId)?.unit || 'Nos',
              ...(selectedReturnForPrint.serialNumbers && selectedReturnForPrint.serialNumbers.length > 0
                ? { serialNumbers: selectedReturnForPrint.serialNumbers }
                : {}),
            },
          ]}
        />
      )}

      {/* Inbound Stock Receipt / GRN Printable Document Modal */}
      {selectedEntryForPrint && (
        <PrintableDocumentModal
          isOpen={!!selectedEntryForPrint}
          onClose={() => setSelectedEntryForPrint(null)}
          formatGroupOverride="RECEIPT_RETURN_FOC"
          title="GOODS RECEIPT NOTE (GRN) - CENTRAL WAREHOUSE INBOUND VOUCHER"
          documentNumber={selectedEntryForPrint.referenceNo}
          documentDate={selectedEntryForPrint.timestamp}
          recipientLabel="SUPPLIER / ORIGIN SOURCE"
          recipientName={selectedEntryForPrint.supplier || 'Approved Vendor'}
          recipientSubDetails={`Entry Type: ${selectedEntryForPrint.entryType} | Received By: ${selectedEntryForPrint.receivedBy}${
            selectedEntryForPrint.reservedProjectName ? ` | Reserved Project: ${selectedEntryForPrint.reservedProjectName}` : ''
          }`}
          notes={
            selectedEntryForPrint.notes ||
            `Inbound stock receipt logged into Central Main Warehouse. Unit Cost: ${config.currencySymbol}${Number(selectedEntryForPrint.unitCost).toFixed(2)}`
          }
          items={[
            {
              itemCode: items.find((i) => i.id === selectedEntryForPrint.itemId)?.itemCode || 'CODE',
              itemName: items.find((i) => i.id === selectedEntryForPrint.itemId)?.itemName || 'Material Item',
              category: items.find((i) => i.id === selectedEntryForPrint.itemId)?.category || 'General Stock',
              quantity: selectedEntryForPrint.quantity,
              unit: items.find((i) => i.id === selectedEntryForPrint.itemId)?.unit || 'Nos',
              remarks: `${config.currencySymbol}${formatNumber(Math.round(selectedEntryForPrint.quantity * selectedEntryForPrint.unitCost))}`,
              ...(selectedEntryForPrint.serialNumbers && selectedEntryForPrint.serialNumbers.length > 0
                ? { serialNumbers: selectedEntryForPrint.serialNumbers }
                : selectedEntryForPrint.serialNumber
                ? { serialNumbers: [selectedEntryForPrint.serialNumber] }
                : {}),
            },
          ]}
        />
      )}

      {/* Tab: Sent to Service / Repair (Asset Maintenance & Approval Queue) */}
      {activeTab === 'service-repairs' && (
        <ServiceRepairsPanel
          scopeMode="all"
          onOpenSendToService={(itm) => setSendServiceItem(itm || null)}
          onOpenItemHistory={(itm) => setHistoryModalItem(itm)}
        />
      )}

      <SendToServiceModal
        isOpen={sendServiceItem !== undefined}
        onClose={() => {
          setSendServiceItem(undefined);
          setSendServiceAssetId(undefined);
        }}
        initialItem={sendServiceItem || null}
        initialAssetId={sendServiceAssetId}
        defaultOriginType="HQ"
        defaultOriginId="MAIN"
      />

      <ItemRepairHistoryModal
        item={historyModalItem}
        initialAssetId={historyModalAssetId}
        onClose={() => {
          setHistoryModalItem(null);
          setHistoryModalAssetId(undefined);
        }}
        onSendToService={
          canUserSendLocationToService('HQ', 'MAIN')
            ? (itm, assetId) => {
                setSendServiceAssetId(assetId);
                setSendServiceItem(itm);
              }
            : undefined
        }
      />

      <CompleteServiceRepairModal
        repair={completingServiceRepair}
        onClose={() => setCompletingServiceRepair(null)}
      />
    </div>
  );
};
