import React, { useState, useMemo, useRef } from 'react';
import {
  ShoppingCart,
  Plus,
  Search,
  Filter,
  Building2,
  Mail,
  Phone,
  MapPin,
  Calendar,
  FileText,
  Printer,
  Download,
  Send,
  CheckCircle2,
  Clock,
  Trash2,
  Edit,
  ArrowRight,
  Package,
  Layers,
  DollarSign,
  Copy,
  ExternalLink,
  ShieldAlert,
  Boxes,
  FileCheck,
  Check,
  AlertCircle,
  X,
  CreditCard,
  Briefcase,
  RotateCcw,
  Truck,
  ShieldCheck,
  PenTool,
  Lock,
} from 'lucide-react';
import { useStock } from '../../context/StockContext';
import {
  Supplier,
  PurchaseOrder,
  PurchaseOrderItem,
  PurchaseOrderStatus,
  GoodsReceiptRecord,
  SupplierReturn,
  SupplierReturnStatus,
  SettlementType,
  isCentralOrAllSiteAdmin,
} from '../../types';
import { getThemeConfig } from '../../utils/themeUtils';
import { formatNumber, formatDate, formatDateTime } from '../../utils/exportUtils';
import {
  getCountryOffsetIsoDate,
  getCountryTodayIsoDate,
  resolveTimestampForDateInput,
} from '../../utils/countryTimezoneUtils';
import { exportElementToPdf, printHtmlElement } from '../../utils/printUtils';
import { resolveSignerInfo } from '../../utils/signatureUtils';
import { ConfirmModal } from '../common/ConfirmModal';
import { SplitActionButton } from '../common/SplitActionButton';
import { RibbonButton } from '../common/RibbonButton';
import { PrintableDocumentModal } from '../common/PrintableDocumentModal';
import { SupplierReturnModal } from './SupplierReturnModal';
import { DebitNoteModal } from './DebitNoteModal';
import { SettleReturnModal } from './SettleReturnModal';
import { SearchableItemSelect } from '../common/SearchableItemSelect';
import { SerialNumberScannerField } from '../common/SerialNumberScannerField';
import { isMachineryItem, isSerializedAssetItem } from '../../utils/itemTypeUtils';
import { enforceCountryPhoneInput, detectActivePhoneCountry } from '../../utils/phoneCountryUtils';
import { PhoneCountryBadge } from '../common/PhoneCountryBadge';
import { TablePaginationBar, usePagination, DEFAULT_PAGE_SIZE } from '../common/TablePaginationBar';

export const ProcurementView: React.FC = () => {
  const {
    currentTenant,
    config,
    currentUser,
    actorDisplayName,
    activeItems,
    suppliers,
    activeSuppliers,
    addSupplier,
    updateSupplier,
    deleteSupplier,
    purchaseOrders,
    activePurchaseOrders,
    addPurchaseOrder,
    updatePurchaseOrder,
    receivePurchaseOrderToMainStock,
    closePurchaseOrderRemainder,
    activeTemplate,
    supplierReturns,
    activeSupplierReturns,
    dispatchSupplierReturn,
    activeProjects,
    projects,
    digitalSignatures,
    isSerialNumberDuplicate,
    getEffectiveSectionFormat,
  } = useStock();

  const poFormat = getEffectiveSectionFormat('PURCHASE_ORDER');
  const tenantCompanyName =
    currentTenant?.companyName ||
    config.companyName ||
    activeTemplate?.companyName ||
    'ISO REGISTERED ENTERPRISE';
  const tenantPhone = currentTenant?.contactPhone || config.phone || activeTemplate?.tel || '';
  const tenantEmail = currentTenant?.contactEmail || config.email || activeTemplate?.email || '';
  const tenantAddress =
    config.address ||
    activeTemplate?.address ||
    'Head Office & Central Warehouse Operations';
  const theme = getThemeConfig(config?.glassTone);
  const isCentralAdmin = isCentralOrAllSiteAdmin(currentUser?.role) || currentUser?.username === 'admin';

  const [activeTab, setActiveTab] = useState<'orders' | 'returns' | 'suppliers'>('orders');
  const [offDigitalSignature, setOffDigitalSignature] = useState<boolean>(
    Boolean(config?.offDigitalSignature)
  );
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [returnStatusFilter, setReturnStatusFilter] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState('');

  // Modals - Supplier Returns
  const [showReturnModal, setShowReturnModal] = useState(false);
  const [editingReturn, setEditingReturn] = useState<SupplierReturn | null>(null);
  const [selectedReturnForDebitNote, setSelectedReturnForDebitNote] = useState<SupplierReturn | null>(null);
  const [settlingReturn, setSettlingReturn] = useState<SupplierReturn | null>(null);

  // Modals
  const [showSupplierModal, setShowSupplierModal] = useState(false);
  const [editingSupplier, setEditingSupplier] = useState<Supplier | null>(null);

  const [showOrderModal, setShowOrderModal] = useState(false);
  const [viewingOrder, setViewingOrder] = useState<PurchaseOrder | null>(null);
  const [printingOrder, setPrintingOrder] = useState<PurchaseOrder | null>(null);
  const [printingGrnBatch, setPrintingGrnBatch] = useState<{
    po: PurchaseOrder;
    grn: GoodsReceiptRecord;
  } | null>(null);

  // Partial Goods Receipt Note (GRN) Modal State
  const [showGrnModal, setShowGrnModal] = useState(false);
  const [receivingOrder, setReceivingOrder] = useState<PurchaseOrder | null>(null);
  const [grnDeliveryNote, setGrnDeliveryNote] = useState('');
  const [grnNotes, setGrnNotes] = useState('');
  const [grnReceivedBy, setGrnReceivedBy] = useState('');
  const [grnReceiptDate, setGrnReceiptDate] = useState(() => getCountryTodayIsoDate());
  const [grnItemInputs, setGrnItemInputs] = useState<Record<string, number | ''>>({});
  const [grnSerializedInputs, setGrnSerializedInputs] = useState<Record<string, string[]>>({});
  const [grnSerialFocusKeys, setGrnSerialFocusKeys] = useState<Record<string, number>>({});
  const [grnError, setGrnError] = useState('');
  const [isSubmittingGrn, setIsSubmittingGrn] = useState(false);
  const grnSubmitLockRef = useRef(false);

  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3500);
  };

  // Confirm delete modal state
  const [confirmModal, setConfirmModal] = useState<{
    isOpen: boolean;
    title: string;
    message: string;
    isDestructive?: boolean;
    onConfirm: () => void;
  }>({
    isOpen: false,
    title: '',
    message: '',
    isDestructive: true,
    onConfirm: () => {},
  });

  // ------------------ SUPPLIED CATALOG HELPERS ------------------
  const getSupplierActiveItems = (supplier: Supplier | undefined) => {
    if (!supplier || !supplier.suppliedItemIds) return [];
    const rawIds = Array.isArray(supplier.suppliedItemIds)
      ? supplier.suppliedItemIds
      : typeof supplier.suppliedItemIds === 'object'
      ? Object.values(supplier.suppliedItemIds as Record<string, string>)
      : [];
    const idSet = new Set(rawIds);
    return activeItems.filter((item) => idSet.has(item.id));
  };

  // ------------------ SUPPLIER FORM STATE ------------------
  const [supName, setSupName] = useState('');
  const [supContact, setSupContact] = useState('');
  const [supEmail, setSupEmail] = useState('');
  const [supPhone, setSupPhone] = useState('');
  const [supAddress, setSupAddress] = useState('');
  const [supTaxNo, setSupTaxNo] = useState('');
  const [supTerms, setSupTerms] = useState('Net 30');
  const [supCategory, setSupCategory] = useState('');
  const [supNotes, setSupNotes] = useState('');
  const [supSuppliedItemIds, setSupSuppliedItemIds] = useState<string[]>([]);
  const [supItemSearch, setSupItemSearch] = useState('');
  const [supItemTypeFilter, setSupItemTypeFilter] = useState<'all' | 'Material' | 'Machinery'>('all');
  const [supError, setSupError] = useState('');
  const [returnToOrderModalAfterSupplierSave, setReturnToOrderModalAfterSupplierSave] = useState(false);

  const supplierModalFilteredCatalog = useMemo(() => {
    const q = supItemSearch.toLowerCase().trim();
    return activeItems.filter((item) => {
      const isMach = isMachineryItem(item);
      if (supItemTypeFilter === 'Material' && isMach) return false;
      if (supItemTypeFilter === 'Machinery' && !isMach) return false;
      if (!q) return true;
      return (
        item.itemCode.toLowerCase().includes(q) ||
        item.itemName.toLowerCase().includes(q) ||
        item.category.toLowerCase().includes(q) ||
        (item.barcode && item.barcode.toLowerCase().includes(q)) ||
        (item.description && item.description.toLowerCase().includes(q))
      );
    });
  }, [activeItems, supItemSearch, supItemTypeFilter]);

  const toggleSuppliedItemId = (itemId: string) => {
    setSupError('');
    setSupSuppliedItemIds((prev) =>
      prev.includes(itemId) ? prev.filter((id) => id !== itemId) : [...prev, itemId]
    );
  };

  const openAddSupplier = (fromOrderModal: boolean | unknown = false) => {
    const shouldReturn = fromOrderModal === true;
    setEditingSupplier(null);
    setSupName('');
    setSupContact('');
    setSupEmail('');
    setSupPhone('');
    setSupAddress('');
    setSupTaxNo('');
    setSupTerms('Net 30');
    setSupCategory('');
    setSupNotes('');
    setSupSuppliedItemIds([]);
    setSupItemSearch('');
    setSupItemTypeFilter('all');
    setSupError('');
    setReturnToOrderModalAfterSupplierSave(shouldReturn);
    if (shouldReturn) setShowOrderModal(false);
    setShowSupplierModal(true);
  };

  const openEditSupplier = (s: Supplier, fromOrderModal = false) => {
    const existingActiveIds = getSupplierActiveItems(s).map((i) => i.id);
    setEditingSupplier(s);
    setSupName(s.name);
    setSupContact(s.contactPerson || '');
    setSupEmail(s.email);
    setSupPhone(s.phone);
    setSupAddress(s.address || '');
    setSupTaxNo(s.businessRegNo || '');
    setSupTerms(s.paymentTerms || 'Net 30');
    setSupCategory(s.category || '');
    setSupNotes(s.notes || '');
    setSupSuppliedItemIds(existingActiveIds);
    setSupItemSearch('');
    setSupItemTypeFilter('all');
    setSupError('');
    setReturnToOrderModalAfterSupplierSave(fromOrderModal);
    if (fromOrderModal) setShowOrderModal(false);
    setShowSupplierModal(true);
  };

  const closeSupplierModal = () => {
    setShowSupplierModal(false);
    if (returnToOrderModalAfterSupplierSave) {
      setReturnToOrderModalAfterSupplierSave(false);
      setShowOrderModal(true);
    }
  };

  const handleSaveSupplier = (e: React.FormEvent) => {
    e.preventDefault();
    setSupError('');

    if (!supName.trim()) {
      setSupError('Supplier Company Name is required.');
      return;
    }
    if (!supEmail.trim()) {
      setSupError('Supplier Email is required for automated PO dispatch.');
      return;
    }
    const validSelectedIds = supSuppliedItemIds.filter((id) =>
      activeItems.some((item) => item.id === id)
    );
    if (validSelectedIds.length === 0) {
      setSupError('Please select at least one item supplied by this supplier from the catalog list.');
      return;
    }

    try {
      if (editingSupplier) {
        updateSupplier(editingSupplier.id, {
          name: supName.trim(),
          contactPerson: supContact.trim(),
          email: supEmail.trim(),
          phone: supPhone.trim(),
          address: supAddress.trim(),
          businessRegNo: supTaxNo.trim(),
          paymentTerms: supTerms.trim(),
          category: supCategory.trim(),
          suppliedItemIds: validSelectedIds,
          notes: supNotes.trim(),
        });
        showToast(
          `Supplier "${supName.trim()}" updated (${validSelectedIds.length} supplied ${
            validSelectedIds.length === 1 ? 'item' : 'items'
          }).`
        );

        if (returnToOrderModalAfterSupplierSave && selectedSupplierId === editingSupplier.id) {
          const validIdSet = new Set(validSelectedIds);
          setOrderItems((prev) => {
            const kept = prev.filter((row) => row.itemId && validIdSet.has(row.itemId));
            if (kept.length > 0) return kept;
            const firstItem = activeItems.find((it) => validIdSet.has(it.id));
            if (!firstItem) return [];
            return [
              {
                itemId: firstItem.id,
                itemCode: firstItem.itemCode,
                itemName: firstItem.itemName,
                category: firstItem.category,
                unit: firstItem.unit,
                quantity: 10,
                unitPrice: firstItem.unitPrice || 0,
                lineTotal: (firstItem.unitPrice || 0) * 10,
              },
            ];
          });
          setOrderError('');
        }
      } else {
        const created = addSupplier({
          name: supName.trim(),
          contactPerson: supContact.trim(),
          email: supEmail.trim(),
          phone: supPhone.trim(),
          address: supAddress.trim(),
          businessRegNo: supTaxNo.trim(),
          paymentTerms: supTerms.trim(),
          category: supCategory.trim(),
          suppliedItemIds: validSelectedIds,
          notes: supNotes.trim(),
        });
        showToast(
          `New Supplier "${supName.trim()}" registered with ${validSelectedIds.length} supplied ${
            validSelectedIds.length === 1 ? 'item' : 'items'
          }.`
        );

        if (returnToOrderModalAfterSupplierSave) {
          setSelectedSupplierId(created.id);
          setPaymentTerms(created.paymentTerms || 'Net 30');
          const firstItem = activeItems.find((it) => validSelectedIds.includes(it.id));
          setOrderItems(
            firstItem
              ? [
                  {
                    itemId: firstItem.id,
                    itemCode: firstItem.itemCode,
                    itemName: firstItem.itemName,
                    category: firstItem.category,
                    unit: firstItem.unit,
                    quantity: 10,
                    unitPrice: firstItem.unitPrice || 0,
                    lineTotal: (firstItem.unitPrice || 0) * 10,
                  },
                ]
              : []
          );
          setOrderError('');
        }
      }

      setShowSupplierModal(false);
      if (returnToOrderModalAfterSupplierSave) {
        setReturnToOrderModalAfterSupplierSave(false);
        setShowOrderModal(true);
      }
    } catch (err: any) {
      setSupError(err?.message || 'Unable to save supplier. Please check required fields.');
    }
  };

  const handleDeleteSupplier = (s: Supplier) => {
    setConfirmModal({
      isOpen: true,
      title: 'Remove Supplier Record?',
      message: `Are you sure you want to delete supplier "${s.name}"? Past purchase orders associated with this supplier will remain in history.`,
      onConfirm: () => {
        deleteSupplier(s.id);
        showToast(`Supplier "${s.name}" removed.`);
        setConfirmModal((prev) => ({ ...prev, isOpen: false }));
      },
    });
  };

  // ------------------ PURCHASE ORDER FORM STATE ------------------
  const generateNextPoNumber = () => {
    const year = new Date().getFullYear();
    const count = purchaseOrders.length + 1;
    return `PO-${year}-${String(count).padStart(4, '0')}`;
  };

  const [poNumber, setPoNumber] = useState('');
  const [selectedSupplierId, setSelectedSupplierId] = useState('');
  const [orderDate, setOrderDate] = useState(() => getCountryTodayIsoDate());
  const [expectedDate, setExpectedDate] = useState(() => getCountryOffsetIsoDate(7));
  const [deliveryLocation, setDeliveryLocation] = useState(
    'Central Main Warehouse Logistics Yard, Himbutana, Mulleriyawa'
  );
  const [paymentTerms, setPaymentTerms] = useState('Net 30');
  const [orderNotes, setOrderNotes] = useState('');
  const [taxPercent, setTaxPercent] = useState<number | ''>(0);
  const [discountAmount, setDiscountAmount] = useState<number | ''>(0);
  const [poReservedProjectId, setPoReservedProjectId] = useState<string>('none');
  const [orderItems, setOrderItems] = useState<
    Array<Omit<PurchaseOrderItem, 'quantity' | 'unitPrice'> & { quantity: number | ''; unitPrice: number | '' }>
  >([]);
  const [orderError, setOrderError] = useState('');

  const selectedSupplier = useMemo(
    () => activeSuppliers.find((s) => s.id === selectedSupplierId),
    [activeSuppliers, selectedSupplierId]
  );

  const selectedSupplierItems = useMemo(
    () => getSupplierActiveItems(selectedSupplier),
    [selectedSupplier, activeItems]
  );

  const selectedSupplierItemIds = useMemo(
    () => selectedSupplierItems.map((i) => i.id),
    [selectedSupplierItems]
  );

  const selectedSupplierItemIdSet = useMemo(
    () => new Set(selectedSupplierItemIds),
    [selectedSupplierItemIds]
  );

  const buildOrderRowFromItem = (item: typeof activeItems[number], qty = 10) => ({
    itemId: item.id,
    itemCode: item.itemCode,
    itemName: item.itemName,
    category: item.category,
    unit: item.unit,
    quantity: qty as number | '',
    unitPrice: (item.unitPrice || 0) as number | '',
    lineTotal: (item.unitPrice || 0) * qty,
  });

  const openCreateOrder = (preselectedSupplierId?: string | unknown) => {
    const requestedSupId = typeof preselectedSupplierId === 'string' ? preselectedSupplierId : undefined;
    setPoNumber(generateNextPoNumber());
    setPoReservedProjectId('none');

    const defaultSup =
      (requestedSupId ? activeSuppliers.find((s) => s.id === requestedSupId) : undefined) ||
      activeSuppliers.find((s) => getSupplierActiveItems(s).length > 0) ||
      activeSuppliers[0];

    if (defaultSup) {
      setSelectedSupplierId(defaultSup.id);
      setPaymentTerms(defaultSup.paymentTerms || 'Net 30');
      const supItems = getSupplierActiveItems(defaultSup);
      setOrderItems(supItems.length > 0 ? [buildOrderRowFromItem(supItems[0], 10)] : []);
    } else {
      setSelectedSupplierId('');
      setPaymentTerms('Net 30');
      setOrderItems([]);
    }

    setOrderDate(getCountryTodayIsoDate());
    setExpectedDate(getCountryOffsetIsoDate(7));
    setDeliveryLocation('Central Main Warehouse Logistics Yard, Himbutana, Mulleriyawa');
    setOrderNotes('Goods to be delivered in sound packaging with original delivery note & test certificates.');
    setTaxPercent(0);
    setDiscountAmount(0);
    setOrderError('');
    setShowOrderModal(true);
  };

  const handleSupplierSelectChange = (supId: string) => {
    setSelectedSupplierId(supId);
    setOrderError('');
    const sup = activeSuppliers.find((s) => s.id === supId);
    if (sup && sup.paymentTerms) {
      setPaymentTerms(sup.paymentTerms);
    }

    const allowedItems = getSupplierActiveItems(sup);
    const allowedIdSet = new Set(allowedItems.map((i) => i.id));

    setOrderItems((prev) => {
      const compatible = prev.filter((row) => row.itemId && allowedIdSet.has(row.itemId));
      const hadIncompatible = prev.some((row) => row.itemId && !allowedIdSet.has(row.itemId));
      if (hadIncompatible && sup) {
        showToast(
          `Switched to "${sup.name}" — items not supplied by this vendor were cleared from the order.`
        );
      }
      if (compatible.length > 0) {
        return compatible;
      }
      return allowedItems.length > 0 ? [buildOrderRowFromItem(allowedItems[0], 10)] : [];
    });
  };

  const handleAddItemRow = () => {
    if (!selectedSupplier || selectedSupplierItems.length === 0) {
      setOrderError('Selected supplier has no linked catalog items. Please link supplied items first.');
      return;
    }
    const usedIds = new Set(orderItems.map((r) => r.itemId).filter(Boolean));
    const nextItem = selectedSupplierItems.find((i) => !usedIds.has(i.id));
    if (!nextItem) {
      showToast(
        `All ${selectedSupplierItems.length} items supplied by "${selectedSupplier.name}" are already added. Use "Manage Supplier Items" to link more.`
      );
      return;
    }
    setOrderError('');
    setOrderItems((prev) => [...prev, buildOrderRowFromItem(nextItem, 1)]);
  };

  const handleItemChange = (index: number, itemId: string) => {
    if (!selectedSupplierItemIdSet.has(itemId)) {
      setOrderError(
        `This item is not assigned to "${selectedSupplier?.name || 'selected supplier'}". Only authorized vendor items can be selected.`
      );
      return;
    }
    if (orderItems.some((row, i) => i !== index && row.itemId === itemId)) {
      setOrderError('This item is already listed on another row in this Purchase Order.');
      return;
    }
    const catalogItem = selectedSupplierItems.find((i) => i.id === itemId);
    setOrderError('');
    setOrderItems((prev) => {
      const updated = [...prev];
      if (catalogItem) {
        const nextPrice = catalogItem.unitPrice || 0;
        updated[index] = {
          ...updated[index],
          itemId: catalogItem.id,
          itemCode: catalogItem.itemCode,
          itemName: catalogItem.itemName,
          category: catalogItem.category,
          unit: catalogItem.unit,
          unitPrice: nextPrice,
          lineTotal: nextPrice * Number(updated[index].quantity || 0),
        };
      }
      return updated;
    });
  };

  const handleItemQuantityChange = (index: number, qty: number | '') => {
    setOrderItems((prev) => {
      const updated = [...prev];
      const validQty = qty === '' ? '' : Math.max(0, qty);
      updated[index] = {
        ...updated[index],
        quantity: validQty,
        lineTotal: Number(validQty || 0) * Number(updated[index].unitPrice || 0),
      };
      return updated;
    });
  };

  const handleItemPriceChange = (index: number, price: number | '') => {
    setOrderItems((prev) => {
      const updated = [...prev];
      const validPrice = price === '' ? '' : Math.max(0, price);
      updated[index] = {
        ...updated[index],
        unitPrice: validPrice,
        lineTotal: Number(updated[index].quantity || 0) * Number(validPrice || 0),
      };
      return updated;
    });
  };

  const handleRemoveItemRow = (index: number) => {
    if (orderItems.length <= 1) {
      showToast('A Purchase Order must contain at least one line item.');
      return;
    }
    setOrderItems((prev) => prev.filter((_, i) => i !== index));
  };

  // Calculations & PO Integrity Checks (Discount deducted FIRST, then VAT/Tax calculated on Taxable Subtotal)
  const calculatedSubtotal = useMemo(() => {
    return orderItems.reduce((acc, row) => acc + (row.lineTotal || 0), 0);
  }, [orderItems]);

  const calculatedDiscount = useMemo(() => {
    return Math.max(0, Number(discountAmount || 0));
  }, [discountAmount]);

  const calculatedTaxableAmount = useMemo(() => {
    return Math.max(0, calculatedSubtotal - calculatedDiscount);
  }, [calculatedSubtotal, calculatedDiscount]);

  const calculatedTaxAmount = useMemo(() => {
    return calculatedTaxableAmount * (Number(taxPercent || 0) / 100);
  }, [calculatedTaxableAmount, taxPercent]);

  const calculatedGrandTotal = useMemo(() => {
    return calculatedTaxableAmount + calculatedTaxAmount;
  }, [calculatedTaxableAmount, calculatedTaxAmount]);

  const poValidationState = useMemo(() => {
    if (!selectedSupplier) {
      return { valid: false, reason: 'Please select a registered supplier.' };
    }
    if (selectedSupplierItems.length === 0) {
      return {
        valid: false,
        reason: `"${selectedSupplier.name}" has no assigned items. Link at least one supplied item before issuing a PO.`,
      };
    }
    if (orderItems.length === 0) {
      return { valid: false, reason: 'Add at least one authorized supplier item to the Purchase Order.' };
    }
    const seen = new Set<string>();
    for (const row of orderItems) {
      if (!row.itemId || !selectedSupplierItemIdSet.has(row.itemId)) {
        return {
          valid: false,
          reason: `Item "${row.itemName || 'Unselected'}" is not supplied by "${selectedSupplier.name}".`,
        };
      }
      if (seen.has(row.itemId)) {
        return {
          valid: false,
          reason: `Duplicate item "${row.itemName}" found. Combine quantities into a single row.`,
        };
      }
      if (Number(row.quantity || 0) <= 0) {
        return { valid: false, reason: `Enter a quantity greater than 0 for "${row.itemName}".` };
      }
      seen.add(row.itemId);
    }
    return { valid: true, reason: '' };
  }, [selectedSupplier, selectedSupplierItems.length, orderItems, selectedSupplierItemIdSet]);

  const handleSaveOrder = (status: PurchaseOrderStatus = 'Order Sent') => {
    setOrderError('');
    if (!poNumber.trim()) {
      setOrderError('PO Receipt Number is required.');
      return;
    }
    const sup = activeSuppliers.find((s) => s.id === selectedSupplierId);
    if (!sup) {
      setOrderError('Please select a registered supplier.');
      return;
    }
    if (!poValidationState.valid) {
      setOrderError(poValidationState.reason);
      return;
    }

    const normalizedOrderItems: PurchaseOrderItem[] = orderItems.map((row) => {
      const authoritativeItem = selectedSupplierItems.find((it) => it.id === row.itemId);
      return {
        ...row,
        itemCode: authoritativeItem?.itemCode || row.itemCode,
        itemName: authoritativeItem?.itemName || row.itemName,
        category: authoritativeItem?.category || row.category,
        unit: authoritativeItem?.unit || row.unit,
        quantity: Number(row.quantity || 0),
        unitPrice: Number(row.unitPrice || 0),
        lineTotal: Number(row.quantity || 0) * Number(row.unitPrice || 0),
      };
    });

    const selectedProj = activeProjects.find((p) => p.id === poReservedProjectId) || projects.find((p) => p.id === poReservedProjectId);

    try {
      const newOrder = addPurchaseOrder({
        poNumber: poNumber.trim(),
        supplierId: sup.id,
        supplierName: sup.name,
        supplierEmail: sup.email,
        supplierPhone: sup.phone,
        supplierAddress: sup.address,
        supplierTaxNo: sup.businessRegNo,
        orderDate,
        expectedDeliveryDate: expectedDate,
        deliveryLocation,
        paymentTerms,
        status,
        items: normalizedOrderItems,
        subtotal: calculatedSubtotal,
        discountAmount: calculatedDiscount,
        taxableAmount: calculatedTaxableAmount,
        taxRatePercent: Number(taxPercent || 0),
        taxAmount: calculatedTaxAmount,
        grandTotal: calculatedGrandTotal,
        notes: orderNotes,
        preparedBy: actorDisplayName,
        reservedProjectId: poReservedProjectId !== 'none' ? poReservedProjectId : undefined,
        reservedProjectName: poReservedProjectId !== 'none' ? (selectedProj?.projectName || selectedProj?.projectId) : undefined,
      });

      setShowOrderModal(false);
      showToast(`Purchase Order #${newOrder.poNumber} created successfully!`);
      setViewingOrder(newOrder);
    } catch (err: any) {
      setOrderError(err?.message || 'Unable to create Purchase Order. Please verify supplier items.');
    }
  };

  // Keep viewingOrder synchronized with purchaseOrders updates
  React.useEffect(() => {
    if (viewingOrder) {
      const refreshed = purchaseOrders.find((p) => p.id === viewingOrder.id);
      if (refreshed) {
        setViewingOrder(refreshed);
      }
    }
  }, [purchaseOrders]);

  // ------------------ GOODS RECEIPT NOTE (GRN) HANDLERS ------------------
  const isPoItemSerialized = (it: PurchaseOrderItem): boolean => {
    const catalogItem = activeItems.find((a) => a.id === it.itemId);
    return isSerializedAssetItem(catalogItem || { category: it.category, itemName: it.itemName });
  };

  const openGrnModal = (order: PurchaseOrder) => {
    const latestOrder = purchaseOrders.find((p) => p.id === order.id) || order;
    grnSubmitLockRef.current = false;
    setIsSubmittingGrn(false);
    setReceivingOrder(latestOrder);
    setGrnDeliveryNote('');
    setGrnNotes('');
    setGrnReceivedBy(actorDisplayName || 'Central Store In-Charge');
    setGrnReceiptDate(getCountryTodayIsoDate());
    setGrnError('');

    // Pre-populate consumables with remaining balance; serialized items start with 1 unit slot (1-by-1)
    const inputs: Record<string, number> = {};
    const serialInputs: Record<string, string[]> = {};
    const focusKeys: Record<string, number> = {};
    latestOrder.items.forEach((it) => {
      const prevRec = it.receivedQuantity || 0;
      const remaining = Math.max(0, it.quantity - prevRec);
      if (isPoItemSerialized(it)) {
        serialInputs[it.itemId] = remaining > 0 ? [''] : [];
        inputs[it.itemId] = remaining > 0 ? 1 : 0;
        focusKeys[it.itemId] = 0;
      } else {
        inputs[it.itemId] = remaining;
      }
    });
    setGrnItemInputs(inputs);
    setGrnSerializedInputs(serialInputs);
    setGrnSerialFocusKeys(focusKeys);
    setShowGrnModal(true);
  };

  const handleFillAllRemaining = () => {
    if (!receivingOrder) return;
    const inputs: Record<string, number> = {};
    const serialInputs: Record<string, string[]> = {};
    receivingOrder.items.forEach((it) => {
      const prevRec = it.receivedQuantity || 0;
      const remaining = Math.max(0, it.quantity - prevRec);
      if (isPoItemSerialized(it)) {
        const existing = grnSerializedInputs[it.itemId] || [];
        serialInputs[it.itemId] = Array.from({ length: remaining }, (_, i) => existing[i] || '');
        inputs[it.itemId] = remaining;
      } else {
        inputs[it.itemId] = remaining;
      }
    });
    setGrnItemInputs(inputs);
    setGrnSerializedInputs(serialInputs);
  };

  const handleClearAllGrnInputs = () => {
    if (!receivingOrder) return;
    const inputs: Record<string, number> = {};
    const serialInputs: Record<string, string[]> = {};
    receivingOrder.items.forEach((it) => {
      if (isPoItemSerialized(it)) {
        serialInputs[it.itemId] = [];
      }
      inputs[it.itemId] = 0;
    });
    setGrnItemInputs(inputs);
    setGrnSerializedInputs(serialInputs);
  };

  const handleGrnItemInputChange = (itemId: string, val: number | '') => {
    setGrnItemInputs((prev) => ({
      ...prev,
      [itemId]: val === '' ? '' : Math.max(0, val),
    }));
  };

  const handleAddSerializedGrnUnit = (itemId: string, maxRemaining: number) => {
    setGrnSerializedInputs((prev) => {
      const current = prev[itemId] || [];
      if (current.length >= maxRemaining) return prev;
      return { ...prev, [itemId]: [...current, ''] };
    });
    setGrnSerialFocusKeys((prev) => ({ ...prev, [itemId]: (prev[itemId] || 0) + 1 }));
    setGrnError('');
  };

  const handleRemoveSerializedGrnUnit = (itemId: string, unitIdx: number) => {
    setGrnSerializedInputs((prev) => {
      const current = prev[itemId] || [];
      return { ...prev, [itemId]: current.filter((_, i) => i !== unitIdx) };
    });
    setGrnError('');
  };

  const handleSerializedGrnValueChange = (itemId: string, unitIdx: number, val: string) => {
    setGrnSerializedInputs((prev) => {
      const current = [...(prev[itemId] || [])];
      current[unitIdx] = val;
      return { ...prev, [itemId]: current };
    });
    if (grnError) setGrnError('');
  };

  const handleConfirmGrnReceipt = (e: React.FormEvent) => {
    e.preventDefault();
    if (!receivingOrder || grnSubmitLockRef.current) return;

    const latestOrder = purchaseOrders.find((p) => p.id === receivingOrder.id) || receivingOrder;
    const batchItems: Array<{ itemId: string; quantityToReceive: number }> = [];
    const serializedUnitsMap: Record<string, string[]> = {};
    const batchSerialSeen = new Set<string>();
    let totalBatchQty = 0;

    for (const it of latestOrder.items) {
      const prevRec = it.receivedQuantity || 0;
      const remaining = Math.max(0, it.quantity - prevRec);

      if (isPoItemSerialized(it)) {
        const rawSlots = grnSerializedInputs[it.itemId] || [];
        if (rawSlots.length > remaining) {
          setGrnError(
            `Cannot receive ${rawSlots.length} units of "${it.itemName}". Only ${remaining} units remain pending on this PO.`
          );
          return;
        }
        if (rawSlots.length > 0) {
          const cleanSerials: string[] = [];
          for (let sIdx = 0; sIdx < rawSlots.length; sIdx++) {
            const clean = (rawSlots[sIdx] || '').trim().toUpperCase();
            if (!clean) {
              setGrnError(
                `"${it.itemName}" Unit #${sIdx + 1}: Serial Number / Asset ID is required (1-by-1 tracking).`
              );
              return;
            }
            if (batchSerialSeen.has(clean)) {
              setGrnError(
                `Duplicate Serial Number "${clean}" entered within this GRN batch. Every unit must have a unique Serial Number.`
              );
              return;
            }
            if (isSerialNumberDuplicate(clean)) {
              setGrnError(
                `Serial Number "${clean}" is already registered in the system. Please enter or scan a unique Serial Number.`
              );
              return;
            }
            batchSerialSeen.add(clean);
            cleanSerials.push(clean);
          }
          serializedUnitsMap[it.itemId] = cleanSerials;
          batchItems.push({
            itemId: it.itemId,
            quantityToReceive: cleanSerials.length,
          });
          totalBatchQty += cleanSerials.length;
        }
        continue;
      }

      const inputVal = Number(grnItemInputs[it.itemId]) || 0;

      if (inputVal < 0) {
        setGrnError(`Quantity for "${it.itemName}" cannot be negative.`);
        return;
      }
      if (inputVal > remaining) {
        setGrnError(
          `Cannot receive ${inputVal} units of "${it.itemName}". Only ${remaining} units remain pending on this PO.`
        );
        return;
      }

      if (inputVal > 0) {
        batchItems.push({
          itemId: it.itemId,
          quantityToReceive: inputVal,
        });
        totalBatchQty += inputVal;
      }
    }

    if (totalBatchQty <= 0) {
      setGrnError('Please enter at least one item quantity or serialized unit to receive in this delivery batch.');
      return;
    }

    grnSubmitLockRef.current = true;
    setIsSubmittingGrn(true);
    setGrnError('');

    try {
      const res = receivePurchaseOrderToMainStock(latestOrder.id, {
        receivedBy: grnReceivedBy.trim() || actorDisplayName || 'Central Store In-Charge',
        deliveryNoteNo: grnDeliveryNote.trim(),
        notes: grnNotes.trim(),
        receiptDate: resolveTimestampForDateInput(grnReceiptDate),
        items: batchItems,
        serializedUnits: Object.keys(serializedUnitsMap).length > 0 ? serializedUnitsMap : undefined,
      });

      if (res.success) {
        showToast(res.message);
        setShowGrnModal(false);
        setReceivingOrder(null);
        const updated = purchaseOrders.find((p) => p.id === latestOrder.id);
        if (updated) setViewingOrder(updated);
      } else {
        setGrnError(res.message);
        grnSubmitLockRef.current = false;
      }
    } finally {
      setIsSubmittingGrn(false);
    }
  };

  const handleShortClosePo = (order: PurchaseOrder) => {
    setConfirmModal({
      isOpen: true,
      title: `Short-Close PO #${order.poNumber}?`,
      message: `The supplier delivered fewer items than originally ordered. If the supplier cannot deliver the remaining pending items, closing this PO will finalize the order as completed (short-delivered). All stock already credited to Central Main Warehouse will remain safely intact.`,
      isDestructive: false,
      onConfirm: () => {
        const res = closePurchaseOrderRemainder(
          order.id,
          'Short delivery finalized by Super Admin Central. Remaining unfulfilled balance cancelled with supplier.'
        );
        if (res.success) {
          showToast(res.message);
          const updated = purchaseOrders.find((p) => p.id === order.id);
          if (updated) setViewingOrder(updated);
        }
        setConfirmModal((prev) => ({ ...prev, isOpen: false }));
      },
    });
  };

  // ------------------ EMAIL & EXPORT HELPERS ------------------
  const generateEmailBody = (po: PurchaseOrder): string => {
    const currency = config.currencySymbol || 'Rs.';
    const itemsFormatted = po.items
      .map(
        (it, idx) =>
          `  ${idx + 1}. [${it.itemCode || 'N/A'}] ${it.itemName} | Qty: ${it.quantity} ${it.unit} | Unit Price: ${currency} ${formatNumber(it.unitPrice)} | Total: ${currency} ${formatNumber(it.lineTotal)}`
      )
      .join('\n');

    return `Dear ${po.supplierName} Sales & Dispatch Team,

Please find our Purchase Order / Material Requisition #${po.poNumber} for delivery to our Central Logistics Warehouse.

ORDER SPECIFICATIONS:
- PO Reference Number: ${po.poNumber}
- Order Date: ${po.orderDate}
- Required Delivery Date: ${po.expectedDeliveryDate}
- Delivery Location: ${po.deliveryLocation}
- Agreed Payment Terms: ${po.paymentTerms || 'Standard'}

REQUESTED MATERIALS:
${itemsFormatted}

FINANCIAL SUMMARY:
- Subtotal: ${currency} ${formatNumber(po.subtotal)}${
      po.discountAmount ? `\n- Discount: - ${currency} ${formatNumber(po.discountAmount)}` : ''
    }
- VAT / Tax${po.taxRatePercent ? ` (${po.taxRatePercent}%)` : ''}: ${currency} ${formatNumber(po.taxAmount || 0)}
- Grand Total: ${currency} ${formatNumber(po.grandTotal)}

DELIVERY & PACKAGING INSTRUCTIONS:
${po.notes || 'Please ensure original delivery notes, invoice, and manufacturer certificates accompany the consignment.'}

Kindly review and reply to this email to confirm acceptance and scheduled delivery dispatch time.

Best regards,

${po.preparedBy || actorDisplayName || 'Procurement Team'}
Central Logistics & Warehouse Operations
${tenantCompanyName}
Contact: ${tenantPhone}
Email: ${tenantEmail}`;
  };

  const handleOpenEmailClient = (po: PurchaseOrder) => {
    const subject = encodeURIComponent(`Purchase Order ${po.poNumber} - ${tenantCompanyName}`);
    const body = encodeURIComponent(generateEmailBody(po));
    const mailtoUrl = `mailto:${encodeURIComponent(po.supplierEmail)}?subject=${subject}&body=${body}`;
    window.location.href = mailtoUrl;
  };

  const handleCopyEmailText = (po: PurchaseOrder) => {
    const text = generateEmailBody(po);
    navigator.clipboard.writeText(text);
    showToast('Purchase Order email body copied to clipboard!');
  };

  const handlePrintDocument = (po: PurchaseOrder) => {
    setPrintingOrder(po);
    setTimeout(() => {
      const el = document.getElementById('printable-purchase-order');
      if (el) {
        printHtmlElement(el, `PO_${po.poNumber}`);
      }
    }, 200);
  };

  const handleDownloadPdf = async (po: PurchaseOrder) => {
    setPrintingOrder(po);
    setTimeout(async () => {
      const el = document.getElementById('printable-purchase-order');
      if (el) {
        try {
          const ok = await exportElementToPdf(el, `Purchase_Order_${po.poNumber}`, {
            action: 'download',
            title: `PO_${po.poNumber}`,
          });
          if (ok) {
            showToast(`PDF for PO #${po.poNumber} downloaded successfully!`);
          } else {
            showToast('Failed to generate PDF. Opening Print dialog as fallback.');
            await printHtmlElement(el, `PO_${po.poNumber}`);
          }
        } catch (err) {
          console.error('PDF export failed:', err);
          showToast('Failed to generate PDF. You can use the Print button to Save as PDF.');
        }
      }
    }, 250);
  };

  // Filtered lists
  const filteredOrders = useMemo(() => {
    return activePurchaseOrders.filter((po) => {
      const matchesSearch =
        po.poNumber.toLowerCase().includes(searchQuery.toLowerCase()) ||
        po.supplierName.toLowerCase().includes(searchQuery.toLowerCase()) ||
        po.items.some((i) => i.itemName.toLowerCase().includes(searchQuery.toLowerCase()));

      const matchesStatus = statusFilter === 'all' || po.status === statusFilter;
      return matchesSearch && matchesStatus;
    });
  }, [activePurchaseOrders, searchQuery, statusFilter]);

  const filteredSuppliers = useMemo(() => {
    const q = searchQuery.toLowerCase().trim();
    if (!q) return activeSuppliers;
    return activeSuppliers.filter((s) => {
      const supplied = getSupplierActiveItems(s);
      return (
        s.name.toLowerCase().includes(q) ||
        (s.contactPerson && s.contactPerson.toLowerCase().includes(q)) ||
        s.email.toLowerCase().includes(q) ||
        s.phone.toLowerCase().includes(q) ||
        (s.category && s.category.toLowerCase().includes(q)) ||
        supplied.some(
          (it) => it.itemName.toLowerCase().includes(q) || it.itemCode.toLowerCase().includes(q)
        )
      );
    });
  }, [activeSuppliers, activeItems, searchQuery]);

  const filteredReturns = useMemo(() => {
    return activeSupplierReturns.filter((r) => {
      const q = searchQuery.toLowerCase().trim();
      const matchesSearch =
        !q ||
        r.rtvNumber.toLowerCase().includes(q) ||
        r.supplierName.toLowerCase().includes(q) ||
        (r.poReference && r.poReference.toLowerCase().includes(q)) ||
        (r.gatePassNo && r.gatePassNo.toLowerCase().includes(q)) ||
        (r.siteName && r.siteName.toLowerCase().includes(q)) ||
        r.items.some(
          (it) => it.itemName.toLowerCase().includes(q) || it.itemCode.toLowerCase().includes(q)
        );

      const matchesStatus = returnStatusFilter === 'all' || r.status === returnStatusFilter;
      return matchesSearch && matchesStatus;
    });
  }, [activeSupplierReturns, searchQuery, returnStatusFilter]);

  const ordersPagination = usePagination(
    filteredOrders,
    DEFAULT_PAGE_SIZE,
    `${searchQuery}|${statusFilter}`
  );
  const returnsPagination = usePagination(
    filteredReturns,
    DEFAULT_PAGE_SIZE,
    `${searchQuery}|${returnStatusFilter}`
  );
  const suppliersPagination = usePagination(
    filteredSuppliers,
    DEFAULT_PAGE_SIZE,
    searchQuery
  );

  // Summary KPI calculations
  const totalPoValue = useMemo(
    () => activePurchaseOrders.reduce((sum, po) => sum + (po.grandTotal || 0), 0),
    [activePurchaseOrders]
  );
  const pendingPoCount = useMemo(
    () =>
      activePurchaseOrders.filter(
        (po) => po.status === 'Order Sent' || po.status === 'Partially Received' || po.status === 'Draft'
      ).length,
    [activePurchaseOrders]
  );
  const completedPoCount = useMemo(
    () => activePurchaseOrders.filter((po) => po.status === 'Received into Main Stock').length,
    [activePurchaseOrders]
  );
  const totalRtvValue = useMemo(
    () => activeSupplierReturns.reduce((sum, r) => sum + (r.grandTotal || 0), 0),
    [activeSupplierReturns]
  );

  const handleOpenCreateReturn = () => {
    setEditingReturn(null);
    setShowReturnModal(true);
  };

  const handleOpenEditReturn = (ret: SupplierReturn) => {
    setEditingReturn(ret);
    setShowReturnModal(true);
  };

  const handleDispatchReturn = (ret: SupplierReturn) => {
    setConfirmModal({
      isOpen: true,
      title: `Dispatch Return #${ret.rtvNumber} to Supplier?`,
      message: `Are you sure you want to dispatch ${ret.rtvNumber} to "${ret.supplierName}"? This will officially deduct ${ret.items.reduce((s, i) => s + i.quantity, 0)} units from ${ret.locationType === 'Main Stock' ? 'Main Central Stock' : 'Site Stock'} inventory.`,
      isDestructive: false,
      onConfirm: () => {
        const res = dispatchSupplierReturn(ret.id, {
          dispatchedBy: actorDisplayName || 'Central Storekeeper',
          gatePassNo: ret.gatePassNo,
          transporterName: ret.transporterName,
          vehicleNo: ret.vehicleNo,
        });
        showToast(res.message);
        setConfirmModal((prev) => ({ ...prev, isOpen: false }));
      },
    });
  };

  // Non-admin restriction guard
  if (!isCentralAdmin) {
    return (
      <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center max-w-xl mx-auto my-12 shadow-sm">
        <div className="w-16 h-16 bg-amber-50 rounded-2xl flex items-center justify-center mx-auto mb-4 border border-amber-200">
          <ShieldAlert className="w-8 h-8 text-amber-600" />
        </div>
        <h2 className="text-xl font-bold text-slate-800 mb-2">Central Procurement Restricted</h2>
        <p className="text-sm text-slate-600 mb-6">
          Material Requisitions to external suppliers and Supplier Directory management are strictly designated for the{' '}
          <span className="font-semibold text-slate-800">Super Admin Central / All Site Branch Admin</span>.
        </p>
        <div className="text-xs text-slate-500 bg-slate-50 p-3 rounded-lg border border-slate-200">
          Currently logged in as: <strong className="text-slate-700">{actorDisplayName}</strong> ({currentUser?.role})
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {/* Toast Notification */}
      {toastMessage && (
        <div className="fixed top-5 right-5 z-50 bg-slate-900 text-white px-5 py-3 rounded-xl shadow-2xl flex items-center gap-3 border border-slate-700 animate-in fade-in slide-in-from-top-4">
          <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0" />
          <span className="text-xs font-semibold">{toastMessage}</span>
        </div>
      )}

      {/* Executive Header Surface */}
      <div className="relative bg-gradient-to-r from-slate-900 via-emerald-950 to-slate-900 text-white rounded-2xl p-6 sm:p-7 border border-slate-800 shadow-sm overflow-hidden">
        <div className="absolute top-0 right-0 -mt-10 -mr-10 w-72 h-72 rounded-full bg-emerald-500/10 blur-3xl pointer-events-none" />
        <div className="absolute bottom-0 left-1/4 -mb-10 w-64 h-64 rounded-full bg-indigo-500/10 blur-3xl pointer-events-none" />

        <div className="relative z-10 flex flex-col 2xl:flex-row items-start 2xl:items-center justify-between gap-5">
          <div className="space-y-1.5 min-w-0 max-w-2xl">
            <div className="inline-flex flex-wrap items-center gap-x-2 gap-y-0.5 px-3 py-1 rounded-full bg-emerald-500/15 text-emerald-300 border border-emerald-500/30 text-[11px] font-bold tracking-wider uppercase max-w-full">
              <ShoppingCart className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
              <span>Main Stock Procurement & Requisitions</span>
              <span aria-hidden="true" className="text-emerald-400/50">·</span>
              <span className="text-emerald-200 font-semibold">Central Admin Operations</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight">
              Material Requisitions & Supplier Orders
            </h1>
            <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
              Manage approved vendors, issue international-standard Purchase Orders (PO), receive full or partial GRN batches into Central Main Stock, and process Supplier Returns (RTV) & Debit Notes.
            </p>
          </div>

          {/* Single-Line Primary & Secondary Action Buttons */}
          <div className="flex flex-wrap items-center gap-2.5 w-full 2xl:w-auto justify-start 2xl:justify-end">
            <SplitActionButton
              tone="indigo"
              icon={Building2}
              onClick={openAddSupplier}
            >
              Register Supplier
            </SplitActionButton>

            <SplitActionButton
              tone="amber"
              icon={RotateCcw}
              onClick={handleOpenCreateReturn}
            >
              Return to Supplier
            </SplitActionButton>

            <SplitActionButton
              tone="emerald"
              icon={Plus}
              onClick={openCreateOrder}
            >
              New Purchase Order (PO)
            </SplitActionButton>
          </div>
        </div>

        {/* 4-Column Executive Procurement KPI Strip */}
        <div className="relative z-10 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5 mt-6 pt-5 border-t border-slate-800/80">
          <div
            onClick={() => {
              setActiveTab('orders');
              setStatusFilter('all');
            }}
            className="p-4 rounded-2xl bg-slate-950/60 hover:bg-slate-900/80 backdrop-blur-md border border-slate-800 transition-colors cursor-pointer flex items-center justify-between gap-3"
          >
            <div>
              <div className="text-xs font-medium text-slate-400">Purchase Orders Issued</div>
              <div className="text-xl font-extrabold text-white font-mono tabular-nums mt-0.5">
                {formatNumber(activePurchaseOrders.length)}
              </div>
              <div className="text-[11px] text-slate-400 font-mono tabular-nums mt-0.5">
                Value: <strong className="text-slate-200">{config.currencySymbol} {formatNumber(totalPoValue)}</strong>
              </div>
            </div>
            <div className="w-10 h-10 rounded-xl bg-slate-800/90 text-slate-200 flex items-center justify-center shrink-0">
              <FileText className="w-5 h-5" />
            </div>
          </div>

          <div
            onClick={() => {
              setActiveTab('orders');
              setStatusFilter('Order Sent');
            }}
            className="p-4 rounded-2xl bg-slate-950/60 hover:bg-slate-900/80 backdrop-blur-md border border-slate-800 transition-colors cursor-pointer flex items-center justify-between gap-3"
          >
            <div>
              <div className="text-xs font-medium text-slate-400">Pending / Partial Delivery</div>
              <div className="text-xl font-extrabold text-amber-400 font-mono tabular-nums mt-0.5">
                {formatNumber(pendingPoCount)}
              </div>
              <div className="text-[11px] text-slate-400 mt-0.5">
                Awaiting warehouse GRN receipt
              </div>
            </div>
            <div className="w-10 h-10 rounded-xl bg-amber-500/20 text-amber-300 flex items-center justify-center shrink-0">
              <Clock className="w-5 h-5" />
            </div>
          </div>

          <div
            onClick={() => {
              setActiveTab('orders');
              setStatusFilter('Received into Main Stock');
            }}
            className="p-4 rounded-2xl bg-slate-950/60 hover:bg-slate-900/80 backdrop-blur-md border border-slate-800 transition-colors cursor-pointer flex items-center justify-between gap-3"
          >
            <div>
              <div className="text-xs font-medium text-slate-400">Received into Main Stock</div>
              <div className="text-xl font-extrabold text-emerald-400 font-mono tabular-nums mt-0.5">
                {formatNumber(completedPoCount)}
              </div>
              <div className="text-[11px] text-slate-400 mt-0.5">
                Credited to central inventory
              </div>
            </div>
            <div className="w-10 h-10 rounded-xl bg-emerald-500/20 text-emerald-300 flex items-center justify-center shrink-0">
              <Boxes className="w-5 h-5" />
            </div>
          </div>

          <div
            onClick={() => setActiveTab('suppliers')}
            className="p-4 rounded-2xl bg-slate-950/60 hover:bg-slate-900/80 backdrop-blur-md border border-slate-800 transition-colors cursor-pointer flex items-center justify-between gap-3"
          >
            <div>
              <div className="text-xs font-medium text-slate-400">Approved Suppliers & RTVs</div>
              <div className="text-xl font-extrabold text-white font-mono tabular-nums mt-0.5">
                {formatNumber(activeSuppliers.length)}{' '}
                <span className="text-xs font-medium text-slate-400">vendors</span>
              </div>
              <div className="text-[11px] text-slate-400 font-mono tabular-nums mt-0.5">
                RTV Claims: <strong className="text-amber-300">{activeSupplierReturns.length}</strong> ({config.currencySymbol} {formatNumber(totalRtvValue)})
              </div>
            </div>
            <div className="w-10 h-10 rounded-xl bg-blue-500/20 text-blue-300 flex items-center justify-center shrink-0">
              <Building2 className="w-5 h-5" />
            </div>
          </div>
        </div>
      </div>

      {/* Unified Segmented Navigation & Search/Filter Card (2 Clearly Separated Rows) */}
      <div className="bg-white/95 backdrop-blur-xl rounded-2xl border border-slate-200/90 shadow-xs overflow-hidden">
        {/* Top Row: Procurement Section Tabs */}
        <div className="px-4 py-2.5 bg-slate-50/90 border-b border-slate-200/80 flex flex-wrap items-center gap-2">
          <span className="text-[10px] font-extrabold uppercase tracking-wider text-slate-400 w-12 shrink-0">
            Views
          </span>
          <span className="hidden sm:block h-4 w-px bg-slate-200 mr-1" aria-hidden="true" />

          <div className="flex flex-wrap items-center gap-2">
            <RibbonButton
              size="sm"
              tone="theme"
              icon={FileText}
              active={activeTab === 'orders'}
              badge={activePurchaseOrders.length}
              onClick={() => setActiveTab('orders')}
            >
              Purchase Orders
            </RibbonButton>

            <RibbonButton
              size="sm"
              tone="sky"
              icon={Building2}
              active={activeTab === 'suppliers'}
              badge={activeSuppliers.length}
              onClick={() => setActiveTab('suppliers')}
            >
              Suppliers
            </RibbonButton>

            <RibbonButton
              size="sm"
              tone="amber"
              icon={RotateCcw}
              active={activeTab === 'returns'}
              badge={activeSupplierReturns.length}
              onClick={() => setActiveTab('returns')}
            >
              Supplier Returns
            </RibbonButton>
          </div>
        </div>

        {/* Bottom Row: Search Input & Contextual Filters */}
        <div className="px-4 sm:px-5 py-3 bg-white flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="relative flex-1 sm:max-w-md">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder={
                activeTab === 'orders'
                  ? 'Search PO #, supplier, material...'
                  : activeTab === 'returns'
                  ? 'Search RTV #, supplier, gate pass, item...'
                  : 'Search supplier name, phone, email, or supplied item...'
              }
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="h-9.5 w-full pl-9 pr-8 bg-slate-50/80 hover:bg-white focus:bg-white border border-slate-300/90 focus:border-emerald-600 rounded-xl text-xs font-medium text-slate-800 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-500/15 transition-all"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 p-0.5 rounded-full hover:bg-slate-100 text-xs font-bold cursor-pointer"
                title="Clear Search"
              >
                ✕
              </button>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {activeTab === 'orders' && (
              <>
                <label
                  className={`h-9.5 inline-flex items-center gap-1.5 px-3 rounded-xl border text-xs font-bold cursor-pointer select-none transition-colors shrink-0 ${
                    offDigitalSignature
                      ? 'bg-rose-50 border-rose-300 text-rose-800'
                      : 'bg-slate-50 hover:bg-white border-slate-300/90 text-slate-700'
                  }`}
                  title="Hide digital signatures when printing POs and leave blank hand-sign space"
                >
                  <input
                    type="checkbox"
                    checked={offDigitalSignature}
                    onChange={(e) => setOffDigitalSignature(e.target.checked)}
                    className="rounded border-slate-400 text-rose-600 focus:ring-rose-500"
                  />
                  <PenTool className="w-3.5 h-3.5 shrink-0" />
                  <span>Off Digital Signature</span>
                </label>

                <select
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value)}
                  className="h-9.5 px-3.5 bg-slate-50/80 hover:bg-white border border-slate-300/90 rounded-xl text-xs font-bold text-slate-700 focus:outline-none focus:border-emerald-600 transition-colors cursor-pointer shrink-0"
                >
                  <option value="all">All Order Statuses</option>
                  <option value="Draft">Draft</option>
                  <option value="Order Sent">Order Sent / Pending</option>
                  <option value="Partially Received">Partially Received</option>
                  <option value="Received into Main Stock">Received into Main Stock</option>
                  <option value="Cancelled">Cancelled</option>
                </select>
              </>
            )}

            {activeTab === 'returns' && (
              <select
                value={returnStatusFilter}
                onChange={(e) => setReturnStatusFilter(e.target.value)}
                className="h-9.5 px-3.5 bg-slate-50/80 hover:bg-white border border-slate-300/90 rounded-xl text-xs font-bold text-slate-700 focus:outline-none focus:border-emerald-600 transition-colors cursor-pointer shrink-0"
              >
                <option value="all">All Return Statuses</option>
                <option value="Draft">Draft</option>
                <option value="Dispatched to Supplier">Dispatched to Supplier</option>
                <option value="Debit Note Settled">Debit Note Settled</option>
                <option value="Replacement Stock Received">Replacement Received</option>
                <option value="Cancelled">Cancelled</option>
              </select>
            )}
          </div>
        </div>
      </div>

      {/* TAB 1: PURCHASE ORDERS / MATERIAL REQUISITIONS */}
      {activeTab === 'orders' && (
        <div className="space-y-4">
          {filteredOrders.length === 0 ? (
            <div className="bg-white/95 rounded-3xl border border-slate-200/90 p-10 sm:p-14 text-center shadow-2xs">
              <div className="w-14 h-14 rounded-2xl bg-emerald-500/10 text-emerald-700 flex items-center justify-center mx-auto mb-4">
                <ShoppingCart className="w-7 h-7" />
              </div>
              <h3 className="text-base font-extrabold text-slate-900">
                {searchQuery || statusFilter !== 'all'
                  ? 'No Matching Purchase Orders Found'
                  : 'No Purchase Orders Issued Yet'}
              </h3>
              <p className="text-xs sm:text-sm text-slate-500 mt-1.5 max-w-lg mx-auto leading-relaxed">
                {searchQuery || statusFilter !== 'all'
                  ? 'Try clearing your search filter or switching the status selector above.'
                  : 'Create an official Material Requisition (Purchase Order) to order inventory from registered suppliers and receive deliveries directly into Central Main Stock.'}
              </p>

              {/* Guided 3-Step Workflow Strip */}
              {!searchQuery && statusFilter === 'all' && (
                <div className="max-w-2xl mx-auto mt-6 pt-6 border-t border-slate-100 grid grid-cols-1 sm:grid-cols-3 gap-3 text-left">
                  <div className="p-3.5 rounded-2xl bg-slate-50/80 border border-slate-200/60">
                    <div className="text-[11px] font-mono font-bold text-emerald-700">01. Vendor Setup</div>
                    <div className="text-xs font-bold text-slate-900 mt-0.5">Register Supplier</div>
                    <p className="text-[11px] text-slate-500 mt-0.5">
                      Add supplier contact, email, and payment terms in the Suppliers Directory.
                    </p>
                  </div>
                  <div className="p-3.5 rounded-2xl bg-slate-50/80 border border-slate-200/60">
                    <div className="text-[11px] font-mono font-bold text-emerald-700">02. Issue Requisition</div>
                    <div className="text-xs font-bold text-slate-900 mt-0.5">Generate Official PO</div>
                    <p className="text-[11px] text-slate-500 mt-0.5">
                      Select catalog items, quantities, and unit prices to print, download PDF, or email.
                    </p>
                  </div>
                  <div className="p-3.5 rounded-2xl bg-slate-50/80 border border-slate-200/60">
                    <div className="text-[11px] font-mono font-bold text-emerald-700">03. Stock Crediting</div>
                    <div className="text-xs font-bold text-slate-900 mt-0.5">Receive Full/Partial GRN</div>
                    <p className="text-[11px] text-slate-500 mt-0.5">
                      Confirm delivered quantities to automatically update Central Main Stock.
                    </p>
                  </div>
                </div>
              )}

              <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
                <button
                  type="button"
                  onClick={openCreateOrder}
                  className="px-5 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold transition-colors cursor-pointer flex items-center gap-2 shadow-xs whitespace-nowrap"
                >
                  <Plus className="w-4 h-4" />
                  <span>Create First Purchase Order</span>
                </button>
                {activeSuppliers.length === 0 && (
                  <button
                    type="button"
                    onClick={openAddSupplier}
                    className="px-4 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-800 rounded-xl text-xs font-bold transition-colors cursor-pointer flex items-center gap-2 whitespace-nowrap"
                  >
                    <Building2 className="w-3.5 h-3.5 text-slate-600" />
                    <span>Register Supplier First</span>
                  </button>
                )}
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {ordersPagination.paginatedItems.map((po) => {
                const isReceived = po.status === 'Received into Main Stock';
                const isPartial = po.status === 'Partially Received';
                const isDraft = po.status === 'Draft';
                const isCancelled = po.status === 'Cancelled';

                const totalOrderedUnits = po.items.reduce((sum, it) => sum + it.quantity, 0);
                const totalReceivedUnits = po.items.reduce((sum, it) => sum + (it.receivedQuantity || 0), 0);
                const percentReceived =
                  totalOrderedUnits > 0
                    ? Math.min(100, Math.round((totalReceivedUnits / totalOrderedUnits) * 100))
                    : 0;

                return (
                  <div
                    key={po.id}
                    className="bg-white rounded-2xl border border-slate-200/90 hover:border-slate-300 transition-all p-5 shadow-2xs flex flex-col justify-between group"
                  >
                    <div>
                      {/* Card Header */}
                      <div className="flex items-start justify-between gap-2 mb-3">
                        <div>
                          <div className="text-[11px] font-mono text-slate-400 font-semibold">
                            Purchase Order
                          </div>
                          <div className="text-base font-extrabold text-slate-900 font-mono tabular-nums group-hover:text-emerald-700 transition">
                            {po.poNumber}
                          </div>
                        </div>

                        <span
                          className={`px-2.5 py-0.5 rounded-md text-[11px] font-bold whitespace-nowrap shrink-0 ${
                            isReceived
                              ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                              : isPartial
                              ? 'bg-amber-50 text-amber-800 border border-amber-200'
                              : isDraft
                              ? 'bg-slate-100 text-slate-700 border border-slate-200'
                              : isCancelled
                              ? 'bg-rose-50 text-rose-700 border border-rose-200'
                              : 'bg-blue-50 text-blue-800 border border-blue-200'
                          }`}
                        >
                          {po.status}
                        </span>
                      </div>

                      {/* Supplier & Details */}
                      <div className="space-y-1.5 text-xs text-slate-600 mb-3 pb-3 border-b border-slate-100">
                        <div className="flex items-center gap-1.5 font-bold text-slate-800">
                          <Building2 className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                          <span className="truncate">{po.supplierName}</span>
                        </div>
                        <div className="flex items-center gap-1.5 text-[11px] text-slate-500">
                          <Mail className="w-3 h-3 text-slate-400 shrink-0" />
                          <span className="truncate">{po.supplierEmail}</span>
                        </div>
                        <div className="flex items-center gap-1.5 text-[11px] text-slate-500 font-mono tabular-nums">
                          <Calendar className="w-3 h-3 text-slate-400 shrink-0" />
                          <span>Ordered: {po.orderDate} · Due: {po.expectedDeliveryDate}</span>
                        </div>
                      </div>

                      {/* Partial delivery progress indicator */}
                      {isPartial && (
                        <div className="bg-amber-50/80 border border-amber-200 rounded-xl p-2.5 mb-3 text-xs">
                          <div className="flex items-center justify-between text-amber-900 font-bold text-[11px] mb-1 font-mono tabular-nums">
                            <span className="flex items-center gap-1 font-sans">
                              <Clock className="w-3.5 h-3.5 text-amber-600" />
                              Delivered: {totalReceivedUnits} / {totalOrderedUnits} units
                            </span>
                            <span>{percentReceived}%</span>
                          </div>
                          <div className="w-full bg-amber-200/70 rounded-full h-1.5 overflow-hidden">
                            <div
                              className="bg-amber-600 h-1.5 rounded-full transition-all"
                              style={{ width: `${percentReceived}%` }}
                            />
                          </div>
                          <div className="text-[10px] text-amber-700 mt-1 flex justify-between font-semibold font-mono tabular-nums">
                            <span>Pending: {totalOrderedUnits - totalReceivedUnits} units</span>
                            <span>Batches: {po.receiptHistory?.length || 1}</span>
                          </div>
                        </div>
                      )}

                      {/* Items Preview */}
                      <div className="bg-slate-50/90 rounded-xl p-2.5 mb-3 border border-slate-100">
                        <div className="text-[11px] font-semibold text-slate-500 mb-1 flex items-center justify-between">
                          <span>Line Items ({po.items.length})</span>
                          <span>Line Total</span>
                        </div>
                        <div className="space-y-1 max-h-20 overflow-y-auto">
                          {po.items.map((it, idx) => (
                            <div key={idx} className="flex items-center justify-between text-xs text-slate-700">
                              <span className="truncate font-medium max-w-[175px]">
                                <span className="font-mono tabular-nums">{it.quantity}</span> {it.unit} · {it.itemName}
                                {it.receivedQuantity !== undefined && it.receivedQuantity > 0 && (
                                  <span className="text-[10px] text-emerald-700 font-bold ml-1 font-mono tabular-nums">
                                    ({it.receivedQuantity} rec.)
                                  </span>
                                )}
                              </span>
                              <span className="font-mono tabular-nums text-slate-600 text-[11px]">
                                {config.currencySymbol} {formatNumber(it.lineTotal)}
                              </span>
                            </div>
                          ))}
                        </div>
                      </div>

                      {/* Financial Total */}
                      <div className="flex items-baseline justify-between text-xs font-bold pt-1">
                        <span className="text-slate-500">Grand Total</span>
                        <span className="text-base font-extrabold text-slate-900 font-mono tabular-nums">
                          {config.currencySymbol} {formatNumber(po.grandTotal)}
                        </span>
                      </div>
                    </div>

                    {/* Card Actions */}
                    <div className="mt-4 pt-3 border-t border-slate-100 flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => setViewingOrder(po)}
                        className="flex-1 py-1.5 px-2.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg text-xs font-semibold flex items-center justify-center gap-1 transition cursor-pointer whitespace-nowrap"
                        title="View Full PO Voucher & Details"
                      >
                        <FileText className="w-3.5 h-3.5 shrink-0" />
                        <span>View</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => handleOpenEmailClient(po)}
                        className="py-1.5 px-2.5 bg-blue-50 hover:bg-blue-100 text-blue-700 rounded-lg text-xs font-semibold flex items-center justify-center gap-1 transition cursor-pointer whitespace-nowrap"
                        title="Open in Email App (Pre-filled Mailto)"
                      >
                        <Mail className="w-3.5 h-3.5 shrink-0" />
                        <span>Email</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => handlePrintDocument(po)}
                        className="py-1.5 px-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg text-xs font-semibold flex items-center justify-center transition cursor-pointer"
                        title="Print Purchase Order"
                      >
                        <Printer className="w-3.5 h-3.5" />
                      </button>

                      {!isReceived && !isCancelled && (
                        <button
                          type="button"
                          onClick={() => openGrnModal(po)}
                          className={`py-1.5 px-2.5 rounded-lg text-xs font-bold flex items-center justify-center gap-1 transition cursor-pointer active:scale-95 shadow-2xs whitespace-nowrap ${
                            isPartial
                              ? 'bg-amber-600 hover:bg-amber-700 text-white'
                              : 'bg-emerald-600 hover:bg-emerald-700 text-white'
                          }`}
                          title={
                            isPartial
                              ? 'Receive next delivery batch from supplier'
                              : 'Receive materials into Main Warehouse Stock'
                          }
                        >
                          <Boxes className="w-3.5 h-3.5 shrink-0" />
                          <span>{isPartial ? 'Receive Batch' : 'Receive GRN'}</span>
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
          <TablePaginationBar
            currentPage={ordersPagination.currentPage}
            totalPages={ordersPagination.totalPages}
            totalItems={ordersPagination.totalItems}
            startIndex={ordersPagination.startIndex}
            endIndex={ordersPagination.endIndex}
            pageSize={ordersPagination.pageSize}
            onPageChange={ordersPagination.setCurrentPage}
            onPageSizeChange={ordersPagination.setPageSize}
            itemLabel="purchase orders"
            className="rounded-xl border border-slate-200"
          />
        </div>
      )}

      {/* TAB 2: SUPPLIER RETURNS (RTV & DEBIT NOTES) */}
      {activeTab === 'returns' && (
        <div className="space-y-4">
          {filteredReturns.length === 0 ? (
            <div className="bg-white/95 rounded-3xl border border-slate-200/90 p-10 sm:p-14 text-center shadow-2xs">
              <div className="w-14 h-14 rounded-2xl bg-amber-500/10 text-amber-700 flex items-center justify-center mx-auto mb-4">
                <RotateCcw className="w-7 h-7" />
              </div>
              <h3 className="text-base font-extrabold text-slate-900">No Supplier Returns Recorded</h3>
              <p className="text-xs sm:text-sm text-slate-500 mt-1.5 max-w-lg mx-auto leading-relaxed">
                Initiate an official Return to Vendor (RTV) and generate a printable Debit Note for defective, damaged, or non-conforming materials delivered by suppliers.
              </p>
              <button
                type="button"
                onClick={handleOpenCreateReturn}
                className="mt-5 px-5 py-2.5 bg-amber-600 hover:bg-amber-700 text-white rounded-xl text-xs font-bold transition cursor-pointer shadow-xs inline-flex items-center gap-2 whitespace-nowrap"
              >
                <RotateCcw className="w-4 h-4" />
                <span>Create Return to Supplier (Debit Note)</span>
              </button>
            </div>
          ) : (
            <div className="space-y-3">
              {returnsPagination.paginatedItems.map((ret) => {
                const totalUnits = ret.items.reduce((s, i) => s + i.quantity, 0);
                const isDraft = ret.status === 'Draft';
                const isDispatched = ret.status === 'Dispatched to Supplier';

                return (
                  <div
                    key={ret.id}
                    className="bg-white rounded-2xl border border-slate-200/90 p-4 sm:p-5 shadow-2xs hover:border-slate-300 transition-all flex flex-col md:flex-row md:items-center justify-between gap-4"
                  >
                    <div className="space-y-1.5 flex-1 min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono tabular-nums font-extrabold text-slate-900 text-sm">
                          {ret.rtvNumber}
                        </span>
                        <span aria-hidden="true" className="text-slate-300">·</span>
                        <span className="text-xs font-bold text-slate-800">{ret.supplierName}</span>
                        <span
                          className={`px-2 py-0.5 rounded-md text-[10px] font-bold ${
                            ret.status === 'Dispatched to Supplier'
                              ? 'bg-blue-50 text-blue-800 border border-blue-200'
                              : ret.status === 'Debit Note Settled'
                              ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                              : ret.status === 'Replacement Stock Received'
                              ? 'bg-teal-50 text-teal-800 border border-teal-200'
                              : ret.status === 'Draft'
                              ? 'bg-slate-100 text-slate-700 border border-slate-200'
                              : 'bg-rose-50 text-rose-800 border border-rose-200'
                          }`}
                        >
                          {ret.status}
                        </span>
                        <span className="text-[11px] text-slate-500 font-medium">
                          · {ret.settlementType}
                        </span>
                      </div>

                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500">
                        <span>Date: <strong className="font-mono tabular-nums text-slate-700">{formatDate(ret.returnDate)}</strong></span>
                        <span aria-hidden="true">·</span>
                        <span>
                          Origin: <strong className="text-slate-700">{ret.locationType === 'Main Stock' ? 'Main Central Depot' : ret.siteName || 'Site Yard'}</strong>
                        </span>
                        {ret.poReference && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span>PO Ref: <strong className="font-mono tabular-nums text-slate-700">{ret.poReference}</strong></span>
                          </>
                        )}
                        {ret.gatePassNo && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span>Gate Pass: <strong className="font-mono tabular-nums text-slate-700">{ret.gatePassNo}</strong></span>
                          </>
                        )}
                        {ret.settlementRef && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span>Settlement Ref: <strong className="font-mono tabular-nums text-emerald-700">{ret.settlementRef}</strong></span>
                          </>
                        )}
                      </div>

                      {/* Clean Unboxed Items Summary */}
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-1 pt-1 text-[11px] text-slate-600">
                        <span className="font-bold text-slate-800 font-mono tabular-nums">
                          {totalUnits} units ({ret.items.length} items):
                        </span>
                        {ret.items.slice(0, 3).map((it, idx) => (
                          <span key={idx}>
                            <strong className="text-slate-800">{it.itemName}</strong> ({it.quantity} {it.unit} · {it.reasonCategory})
                            {idx < Math.min(ret.items.length, 3) - 1 ? ' / ' : ''}
                          </span>
                        ))}
                        {ret.items.length > 3 && (
                          <span className="text-slate-500 italic">+{ret.items.length - 3} more</span>
                        )}
                      </div>
                    </div>

                    {/* Financial Amount & Actions */}
                    <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between md:justify-end gap-3 shrink-0 pt-2 md:pt-0 border-t md:border-t-0 border-slate-100">
                      <div className="text-left md:text-right">
                        <div className="text-[11px] font-medium text-slate-400">Debit Claim Total</div>
                        <div className="font-mono tabular-nums font-extrabold text-base text-emerald-800">
                          {config.currencySymbol} {formatNumber(ret.grandTotal)}
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-1.5">
                        {isDraft && (
                          <button
                            type="button"
                            onClick={() => handleDispatchReturn(ret)}
                            className="px-3 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-xs font-bold flex items-center gap-1 transition shadow-2xs cursor-pointer whitespace-nowrap"
                            title="Dispatch goods to supplier & deduct stock from inventory"
                          >
                            <Truck className="w-3.5 h-3.5" />
                            <span>Dispatch</span>
                          </button>
                        )}

                        {isDispatched && (
                          <button
                            type="button"
                            onClick={() => setSettlingReturn(ret)}
                            className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-xs font-bold flex items-center gap-1 transition shadow-2xs cursor-pointer whitespace-nowrap"
                            title="Record vendor credit note or replacement goods arrival"
                          >
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            <span>Settle Claim</span>
                          </button>
                        )}

                        <button
                          type="button"
                          onClick={() => setSelectedReturnForDebitNote(ret)}
                          className="px-3 py-1.5 bg-slate-900 hover:bg-slate-800 text-white rounded-lg text-xs font-bold flex items-center gap-1 transition shadow-2xs cursor-pointer whitespace-nowrap"
                          title="View & Print Official Debit Note / RTV Voucher"
                        >
                          <Printer className="w-3.5 h-3.5 text-amber-300" />
                          <span>Debit Note</span>
                        </button>

                        {isDraft && (
                          <button
                            type="button"
                            onClick={() => handleOpenEditReturn(ret)}
                            className="p-1.5 text-slate-500 hover:text-slate-800 hover:bg-slate-100 rounded-lg transition cursor-pointer"
                            title="Edit Return"
                          >
                            <Edit className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
          <TablePaginationBar
            currentPage={returnsPagination.currentPage}
            totalPages={returnsPagination.totalPages}
            totalItems={returnsPagination.totalItems}
            startIndex={returnsPagination.startIndex}
            endIndex={returnsPagination.endIndex}
            pageSize={returnsPagination.pageSize}
            onPageChange={returnsPagination.setCurrentPage}
            onPageSizeChange={returnsPagination.setPageSize}
            itemLabel="supplier returns"
            className="rounded-xl border border-slate-200"
          />
        </div>
      )}

      {/* TAB 3: SUPPLIERS DIRECTORY */}
      {activeTab === 'suppliers' && (
        <div className="space-y-4">
          {filteredSuppliers.length === 0 ? (
            <div className="bg-white/95 rounded-3xl border border-slate-200/90 p-10 sm:p-14 text-center shadow-2xs">
              <div className="w-14 h-14 rounded-2xl bg-blue-500/10 text-blue-700 flex items-center justify-center mx-auto mb-4">
                <Building2 className="w-7 h-7" />
              </div>
              <h3 className="text-base font-extrabold text-slate-900">No Suppliers Registered Yet</h3>
              <p className="text-xs sm:text-sm text-slate-500 mt-1.5 max-w-lg mx-auto leading-relaxed">
                Register your approved material suppliers, hardware vendors, cable manufacturers, and equipment providers to issue Purchase Orders and track deliveries.
              </p>
              <button
                type="button"
                onClick={openAddSupplier}
                className="mt-5 px-5 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold transition cursor-pointer inline-flex items-center gap-2 shadow-xs whitespace-nowrap"
              >
                <Plus className="w-4 h-4" />
                <span>Register First Supplier</span>
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {suppliersPagination.paginatedItems.map((s) => {
                const supplierPoCount = activePurchaseOrders.filter((po) => po.supplierId === s.id).length;
                const supplierCatalogItems = getSupplierActiveItems(s);

                return (
                  <div
                    key={s.id}
                    className="bg-white rounded-2xl border border-slate-200/90 p-5 shadow-2xs hover:border-slate-300 transition-all flex flex-col justify-between"
                  >
                    <div>
                      {/* Supplier Top Header */}
                      <div className="flex items-start justify-between gap-2 mb-3">
                        <div className="min-w-0">
                          <h3 className="text-base font-bold text-slate-900 truncate">{s.name}</h3>
                          {s.category && (
                            <div className="text-[11px] font-medium text-slate-500 mt-0.5">
                              {s.category}
                            </div>
                          )}
                        </div>

                        <span className="text-xs font-mono tabular-nums font-bold text-emerald-700 shrink-0">
                          {supplierPoCount} Orders
                        </span>
                      </div>

                      {/* Contact Info */}
                      <div className="space-y-2 text-xs text-slate-600 py-2.5 border-t border-b border-slate-100">
                        {s.contactPerson && (
                          <div className="flex items-center gap-2">
                            <Briefcase className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                            <span className="font-semibold text-slate-800">{s.contactPerson}</span>
                          </div>
                        )}
                        <div className="flex items-center gap-2">
                          <Mail className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                          <a
                            href={`mailto:${s.email}`}
                            className="text-emerald-700 hover:underline truncate"
                          >
                            {s.email}
                          </a>
                        </div>
                        <div className="flex items-center gap-2 font-mono tabular-nums">
                          <Phone className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                          <span>{s.phone}</span>
                        </div>
                        {s.address && (
                          <div className="flex items-start gap-2">
                            <MapPin className="w-3.5 h-3.5 text-slate-400 shrink-0 mt-0.5" />
                            <span className="text-[11px] text-slate-500 line-clamp-2">{s.address}</span>
                          </div>
                        )}
                        <div className="flex items-center justify-between text-[11px] text-slate-500 pt-1">
                          <span>Terms: <strong className="text-slate-700">{s.paymentTerms || 'Net 30'}</strong></span>
                          {s.businessRegNo && (
                            <span className="font-mono tabular-nums">
                              Tax/BRN: <strong className="text-slate-700">{s.businessRegNo}</strong>
                            </span>
                          )}
                        </div>
                      </div>

                      {/* Supplied Items Catalog Summary */}
                      <div className="mt-3">
                        <div className="flex items-center justify-between gap-2 text-[11px] mb-1">
                          <span className="font-semibold text-slate-700">
                            Supplied Catalog
                          </span>
                          <span
                            className={`font-mono tabular-nums font-bold ${
                              supplierCatalogItems.length > 0 ? 'text-emerald-700' : 'text-amber-700'
                            }`}
                          >
                            {supplierCatalogItems.length}{' '}
                            {supplierCatalogItems.length === 1 ? 'item' : 'items'}
                          </span>
                        </div>
                        {supplierCatalogItems.length > 0 ? (
                          <div className="text-[11px] text-slate-600 leading-relaxed">
                            {supplierCatalogItems.slice(0, 3).map((it, idx) => (
                              <span key={it.id}>
                                <span className="font-mono text-[10px] font-semibold text-slate-500">
                                  {it.itemCode}
                                </span>{' '}
                                <span className="text-slate-800 font-medium">{it.itemName}</span>
                                {idx < Math.min(supplierCatalogItems.length, 3) - 1 ? ' · ' : ''}
                              </span>
                            ))}
                            {supplierCatalogItems.length > 3 && (
                              <span className="text-slate-500 font-medium">
                                {' '}
                                · +{supplierCatalogItems.length - 3} more
                              </span>
                            )}
                          </div>
                        ) : (
                          <div className="text-[11px] text-amber-800 bg-amber-50 border border-amber-200 rounded-lg px-2.5 py-1.5 font-medium">
                            No items linked yet. Assign supplied items to enable PO creation.
                          </div>
                        )}
                      </div>

                      {s.notes && (
                        <p className="text-[11px] text-slate-500 italic mt-2 line-clamp-2">
                          "{s.notes}"
                        </p>
                      )}
                    </div>

                    {/* Actions */}
                    <div className="mt-4 pt-3 flex items-center justify-between gap-2 border-t border-slate-100">
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => openEditSupplier(s)}
                          className="py-1.5 px-2.5 text-slate-600 hover:text-slate-900 hover:bg-slate-100 rounded-lg text-xs font-semibold flex items-center gap-1 transition cursor-pointer whitespace-nowrap"
                          title="Edit Supplier & Manage Supplied Items"
                        >
                          <Edit className="w-3.5 h-3.5" />
                          <span>Edit / Items</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteSupplier(s)}
                          className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition cursor-pointer"
                          title="Delete Supplier"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>

                      <button
                        type="button"
                        onClick={() => openCreateOrder(s.id)}
                        className="py-1.5 px-3 bg-emerald-50 hover:bg-emerald-100 text-emerald-700 rounded-lg text-xs font-bold flex items-center gap-1 transition cursor-pointer whitespace-nowrap"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>Issue PO</span>
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
          <TablePaginationBar
            currentPage={suppliersPagination.currentPage}
            totalPages={suppliersPagination.totalPages}
            totalItems={suppliersPagination.totalItems}
            startIndex={suppliersPagination.startIndex}
            endIndex={suppliersPagination.endIndex}
            pageSize={suppliersPagination.pageSize}
            onPageChange={suppliersPagination.setCurrentPage}
            onPageSizeChange={suppliersPagination.setPageSize}
            itemLabel="suppliers"
            className="rounded-xl border border-slate-200"
          />
        </div>
      )}

      {/* ------------------ MODAL: REGISTER / EDIT SUPPLIER ------------------ */}
      {showSupplierModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4 overflow-y-auto">
          <div className="bg-white rounded-2xl max-w-3xl w-full shadow-2xl border border-slate-200 animate-in fade-in zoom-in-95 max-h-[92vh] flex flex-col overflow-hidden">
            <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100 shrink-0">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-9 h-9 rounded-xl bg-emerald-50 text-emerald-700 border border-emerald-200/80 flex items-center justify-center shrink-0">
                  <Building2 className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <h3 className="text-base font-bold text-slate-900 truncate">
                    {editingSupplier ? `Edit Supplier — ${editingSupplier.name}` : 'Register New Supplier'}
                  </h3>
                  <p className="text-xs text-slate-500">
                    Main Warehouse Approved Vendor Directory & Authorized Item Catalog
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={closeSupplierModal}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition cursor-pointer shrink-0"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveSupplier} className="flex flex-col flex-1 min-h-0">
              <div className="overflow-y-auto flex-1 px-6 py-4 space-y-4">
                {supError && (
                  <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-700 flex items-center gap-2 font-medium">
                    <AlertCircle className="w-4 h-4 shrink-0" />
                    <span>{supError}</span>
                  </div>
                )}

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Supplier / Company Name <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Lanka Cables PLC / ACL Cables / Sinwa Hardware"
                    value={supName}
                    onChange={(e) => setSupName(e.target.value)}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-800 focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">Contact Person</label>
                    <input
                      type="text"
                      placeholder="e.g. Ruwan Wickramasinghe (Sales Manager)"
                      value={supContact}
                      onChange={(e) => setSupContact(e.target.value)}
                      className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-800 focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">
                      Email Address <span className="text-rose-500">*</span>
                    </label>
                    <input
                      type="email"
                      required
                      placeholder="e.g. sales@vendor.com"
                      value={supEmail}
                      onChange={(e) => setSupEmail(e.target.value)}
                      className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-800 focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <div className="flex items-center justify-between gap-1 mb-1">
                      <label className="block text-xs font-bold text-slate-700">Phone / Mobile</label>
                      <PhoneCountryBadge value={supPhone} />
                    </div>
                    <input
                      type="tel"
                      placeholder={detectActivePhoneCountry({ phoneValue: supPhone }).localPlaceholder}
                      value={supPhone}
                      onChange={(e) => setSupPhone(enforceCountryPhoneInput(e.target.value))}
                      className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-800 focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">Tax No. / BRN</label>
                    <input
                      type="text"
                      placeholder="e.g. PV-12345 / VAT 11442233"
                      value={supTaxNo}
                      onChange={(e) => setSupTaxNo(e.target.value)}
                      className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-800 focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">Payment Terms</label>
                    <select
                      value={supTerms}
                      onChange={(e) => setSupTerms(e.target.value)}
                      className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-800 focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
                    >
                      <option value="Net 30">Net 30 Days</option>
                      <option value="Net 15">Net 15 Days</option>
                      <option value="Net 60">Net 60 Days</option>
                      <option value="Advance 50%">Advance 50% / Balance on Delivery</option>
                      <option value="Cash on Delivery">Cash on Delivery (COD)</option>
                      <option value="Immediate">Immediate Bank Transfer</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">Category Supplied</label>
                    <input
                      type="text"
                      placeholder="e.g. Power Cables, HDPE Conduits, Fasteners"
                      value={supCategory}
                      onChange={(e) => setSupCategory(e.target.value)}
                      className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-800 focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
                    />
                  </div>
                </div>

                {/* MANDATORY SUPPLIED ITEMS CATALOG PICKER */}
                <div className="pt-3 border-t border-slate-200 space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <label className="block text-xs font-bold text-slate-900">
                        Supplied Catalog Items <span className="text-rose-500">*</span>
                      </label>
                      <p className="text-[11px] text-slate-500 mt-0.5">
                        Select at least one item this vendor supplies. Purchase Orders for this supplier will strictly list only these items. You can add or update items anytime later.
                      </p>
                    </div>
                    <span
                      className={`text-xs font-mono tabular-nums font-bold shrink-0 ${
                        supSuppliedItemIds.length > 0 ? 'text-emerald-700' : 'text-amber-700'
                      }`}
                    >
                      {supSuppliedItemIds.length} selected
                    </span>
                  </div>

                  {editingSupplier && (
                    <p className="text-[11px] text-slate-500">
                      Removing an item only prevents future Purchase Orders for that item; past POs and GRNs remain unaffected.
                    </p>
                  )}

                  {/* Selected items quick review bar */}
                  {supSuppliedItemIds.length > 0 && (
                    <div className="flex flex-wrap items-center gap-1.5 p-2.5 rounded-xl bg-slate-50 border border-slate-200 max-h-24 overflow-y-auto">
                      {supSuppliedItemIds.map((id) => {
                        const it = activeItems.find((x) => x.id === id);
                        if (!it) return null;
                        return (
                          <span
                            key={id}
                            className="inline-flex items-center gap-1.5 pl-2 pr-1 py-1 rounded-lg bg-white border border-slate-200 text-[11px] text-slate-800 max-w-[240px]"
                          >
                            <span className="font-mono font-semibold text-slate-500 shrink-0">
                              {it.itemCode}
                            </span>
                            <span className="truncate font-medium">{it.itemName}</span>
                            <button
                              type="button"
                              onClick={() => toggleSuppliedItemId(id)}
                              className="p-0.5 text-slate-400 hover:text-rose-600 rounded transition cursor-pointer shrink-0"
                              title={`Remove ${it.itemName}`}
                            >
                              <X className="w-3 h-3" />
                            </button>
                          </span>
                        );
                      })}
                    </div>
                  )}

                  {activeItems.length === 0 ? (
                    <div className="p-4 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-900">
                      No catalog items exist yet. Please register at least one item in the Master Item Catalog before registering a supplier.
                    </div>
                  ) : (
                    <div className="border border-slate-200 rounded-xl overflow-hidden bg-white">
                      {/* Search & Filter Toolbar */}
                      <div className="p-2.5 bg-slate-50 border-b border-slate-200 flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
                        <div className="relative flex-1 min-w-0">
                          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                          <input
                            type="text"
                            placeholder="Search items by code, name, barcode, category..."
                            value={supItemSearch}
                            onChange={(e) => setSupItemSearch(e.target.value)}
                            className="w-full pl-8 pr-7 py-1.5 bg-white border border-slate-200 rounded-lg text-xs text-slate-800 focus:outline-none focus:border-emerald-500"
                          />
                          {supItemSearch && (
                            <button
                              type="button"
                              onClick={() => setSupItemSearch('')}
                              className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 text-xs cursor-pointer"
                            >
                              <X className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>

                        <div className="flex items-center gap-1 p-0.5 bg-slate-200/70 rounded-lg shrink-0">
                          {(['all', 'Material', 'Machinery'] as const).map((typeOpt) => (
                            <button
                              key={typeOpt}
                              type="button"
                              onClick={() => setSupItemTypeFilter(typeOpt)}
                              className={`px-2.5 py-1 rounded-md text-[11px] font-semibold transition cursor-pointer whitespace-nowrap ${
                                supItemTypeFilter === typeOpt
                                  ? 'bg-white text-slate-900 shadow-2xs'
                                  : 'text-slate-600 hover:text-slate-900'
                              }`}
                            >
                              {typeOpt === 'all' ? 'All' : typeOpt === 'Material' ? 'Materials' : 'Machinery'}
                            </button>
                          ))}
                        </div>

                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            onClick={() => {
                              const visibleIds = supplierModalFilteredCatalog.map((i) => i.id);
                              setSupSuppliedItemIds((prev) => Array.from(new Set([...prev, ...visibleIds])));
                              setSupError('');
                            }}
                            className="px-2 py-1 text-[11px] font-semibold text-emerald-700 hover:bg-emerald-50 rounded-md transition cursor-pointer whitespace-nowrap"
                          >
                            Select Visible
                          </button>
                          {supSuppliedItemIds.length > 0 && (
                            <button
                              type="button"
                              onClick={() => setSupSuppliedItemIds([])}
                              className="px-2 py-1 text-[11px] font-semibold text-slate-500 hover:text-rose-600 hover:bg-rose-50 rounded-md transition cursor-pointer whitespace-nowrap"
                            >
                              Clear
                            </button>
                          )}
                        </div>
                      </div>

                      {/* Scrollable Multi-Select Item List */}
                      <div className="max-h-52 overflow-y-auto divide-y divide-slate-100">
                        {supplierModalFilteredCatalog.length === 0 ? (
                          <div className="p-6 text-center text-xs text-slate-400">
                            No catalog items match &ldquo;{supItemSearch}&rdquo;.
                          </div>
                        ) : (
                          supplierModalFilteredCatalog.map((item) => {
                            const isChecked = supSuppliedItemIds.includes(item.id);
                            const isMach = isMachineryItem(item);
                            return (
                              <label
                                key={item.id}
                                className={`flex items-center justify-between gap-3 px-3 py-2.5 cursor-pointer transition-colors ${
                                  isChecked ? 'bg-emerald-50/60' : 'hover:bg-slate-50'
                                }`}
                              >
                                <div className="flex items-center gap-2.5 min-w-0 flex-1">
                                  <input
                                    type="checkbox"
                                    checked={isChecked}
                                    onChange={() => toggleSuppliedItemId(item.id)}
                                    className="w-4 h-4 rounded border-slate-300 text-emerald-600 focus:ring-emerald-500 shrink-0 cursor-pointer"
                                  />
                                  <div className="min-w-0 flex-1">
                                    <div className="flex items-center gap-2 min-w-0">
                                      <span className="font-mono text-[11px] font-bold text-slate-600 shrink-0">
                                        {item.itemCode}
                                      </span>
                                      <span className="text-xs font-semibold text-slate-900 truncate">
                                        {item.itemName}
                                      </span>
                                    </div>
                                    <div className="text-[11px] text-slate-500 truncate mt-0.5">
                                      <span>{isMach ? 'Machinery' : 'Material'}</span>
                                      <span aria-hidden="true"> · </span>
                                      <span>{item.category}</span>
                                      <span aria-hidden="true"> · </span>
                                      <span>Unit: {item.unit}</span>
                                    </div>
                                  </div>
                                </div>

                                <div className="text-right shrink-0">
                                  {item.unitPrice > 0 && (
                                    <div className="text-[11px] font-mono tabular-nums font-semibold text-slate-600">
                                      {config.currencySymbol} {formatNumber(item.unitPrice)}
                                    </div>
                                  )}
                                </div>
                              </label>
                            );
                          })
                        )}
                      </div>
                    </div>
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">Physical / Delivery Address</label>
                    <input
                      type="text"
                      placeholder="e.g. No. 45, Industrial Zone, Ekala, Ja-Ela"
                      value={supAddress}
                      onChange={(e) => setSupAddress(e.target.value)}
                      className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-800 focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">Internal Notes</label>
                    <input
                      type="text"
                      placeholder="e.g. Preferred vendor for 33kV ABC conductor fittings"
                      value={supNotes}
                      onChange={(e) => setSupNotes(e.target.value)}
                      className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-800 focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
                    />
                  </div>
                </div>
              </div>

              <div className="px-6 py-3.5 border-t border-slate-100 bg-slate-50/70 flex items-center justify-between gap-3 shrink-0">
                <div className="text-[11px] text-slate-500">
                  {supSuppliedItemIds.length === 0 ? (
                    <span className="text-amber-700 font-semibold">
                      Select at least 1 supplied item to continue
                    </span>
                  ) : (
                    <span>
                      Ready with <strong className="text-slate-800 font-mono tabular-nums">{supSuppliedItemIds.length}</strong> authorized{' '}
                      {supSuppliedItemIds.length === 1 ? 'item' : 'items'}
                    </span>
                  )}
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={closeSupplierModal}
                    className="px-4 py-2 rounded-xl text-xs font-bold text-slate-600 hover:bg-slate-200/70 transition cursor-pointer whitespace-nowrap"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={supSuppliedItemIds.length === 0}
                    className={`px-5 py-2 rounded-xl text-xs font-bold transition shadow-sm whitespace-nowrap ${
                      supSuppliedItemIds.length === 0
                        ? 'bg-slate-300 text-slate-500 cursor-not-allowed'
                        : 'bg-emerald-600 hover:bg-emerald-700 text-white cursor-pointer active:scale-95'
                    }`}
                  >
                    {editingSupplier ? 'Update Supplier' : 'Save Supplier'}
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ------------------ MODAL: CREATE PURCHASE ORDER ------------------ */}
      {showOrderModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-2 sm:p-4 overflow-y-auto">
          <div className="bg-white rounded-2xl max-w-6xl w-full p-4 sm:p-6 shadow-2xl border border-slate-200 animate-in fade-in zoom-in-95 my-2 sm:my-6 max-h-[94vh] sm:max-h-[90vh] flex flex-col">
            {/* Header */}
            <div className="flex items-center justify-between pb-3 border-b border-slate-200 shrink-0">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-8 sm:w-9 h-8 sm:h-9 rounded-xl bg-emerald-600 text-white flex items-center justify-center shadow-xs shrink-0">
                  <ShoppingCart className="w-4 sm:w-5 h-4 sm:w-5" />
                </div>
                <div className="min-w-0">
                  <h3 className="text-sm sm:text-base font-black text-slate-900 truncate">
                    New Material Requisition & Purchase Order
                  </h3>
                  <p className="text-[11px] sm:text-xs text-slate-500 truncate">
                    Issue order for Main Stock arrival • {tenantCompanyName} Procurement
                  </p>
                </div>
              </div>
              <button
                onClick={() => setShowOrderModal(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition cursor-pointer shrink-0 ml-1"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Error banner */}
            {orderError && (
              <div className="my-2.5 p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-700 flex items-center gap-2 shrink-0">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{orderError}</span>
              </div>
            )}

            {/* Form Body */}
            <div className="overflow-y-auto flex-1 py-3 sm:py-4 space-y-3.5 sm:space-y-4 pr-0.5 sm:pr-1">
              {/* Row 1: PO Number & Supplier */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    PO / Receipt Number <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={poNumber}
                    onChange={(e) => setPoNumber(e.target.value)}
                    className="w-full px-3 py-2 font-mono font-bold bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
                  />
                </div>

                <div className="sm:col-span-2">
                  <div className="flex items-center justify-between gap-2 mb-1">
                    <label className="block text-xs font-bold text-slate-700">
                      Select Supplier <span className="text-rose-500">*</span>
                    </label>
                    <div className="flex items-center gap-3">
                      {selectedSupplier && (
                        <button
                          type="button"
                          onClick={() => openEditSupplier(selectedSupplier, true)}
                          className="text-[11px] font-bold text-slate-700 hover:text-emerald-700 hover:underline cursor-pointer whitespace-nowrap"
                        >
                          Manage Supplier Items ({selectedSupplierItems.length})
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => openAddSupplier(true)}
                        className="text-[11px] font-bold text-emerald-700 hover:underline cursor-pointer whitespace-nowrap"
                      >
                        + Register New
                      </button>
                    </div>
                  </div>
                  <select
                    value={selectedSupplierId}
                    onChange={(e) => handleSupplierSelectChange(e.target.value)}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold text-slate-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
                  >
                    {activeSuppliers.length === 0 ? (
                      <option value="">No suppliers available. Please register a supplier first.</option>
                    ) : (
                      activeSuppliers.map((s) => {
                        const count = getSupplierActiveItems(s).length;
                        return (
                          <option key={s.id} value={s.id}>
                            {s.name} ({s.email}) — {count > 0 ? `${count} supplied ${count === 1 ? 'item' : 'items'}` : '0 items — setup required'} · {s.paymentTerms || 'Net 30'}
                          </option>
                        );
                      })
                    )}
                  </select>
                </div>
              </div>

              {/* Row 2: Dates, Terms, Receiving Location */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Order Date</label>
                  <input
                    type="date"
                    value={orderDate}
                    onChange={(e) => setOrderDate(e.target.value)}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-800 focus:bg-white focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Expected Delivery Date</label>
                  <input
                    type="date"
                    value={expectedDate}
                    onChange={(e) => setExpectedDate(e.target.value)}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-800 focus:bg-white focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Payment Terms</label>
                  <input
                    type="text"
                    value={paymentTerms}
                    onChange={(e) => setPaymentTerms(e.target.value)}
                    placeholder="e.g. Net 30 Days"
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-800 focus:bg-white focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Delivery Destination</label>
                  <input
                    type="text"
                    value={deliveryLocation}
                    onChange={(e) => setDeliveryLocation(e.target.value)}
                    placeholder="Delivery address / warehouse yard"
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-800 focus:bg-white focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1 flex items-center justify-between">
                    <span>Allocate to Project (Optional)</span>
                    <span className="text-[10px] text-slate-500 font-normal">Project reservation</span>
                  </label>
                  <select
                    value={poReservedProjectId}
                    onChange={(e) => setPoReservedProjectId(e.target.value)}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold text-slate-800 focus:bg-white focus:outline-none"
                  >
                    <option value="none">📦 Unrestricted General Main Stock (Default)</option>
                    {activeProjects.map((p) => (
                      <option key={p.id} value={p.id}>
                        🎯 {p.projectName} ({p.projectId}) {p.siteIdentifier ? `— Site: ${p.siteIdentifier}` : ''}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Line Items Section */}
              <div className="pt-2 space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <div className="text-xs font-bold text-slate-900 flex items-center gap-1.5">
                      <Package className="w-4 h-4 text-emerald-600 shrink-0" />
                      <span>Requested Materials / Items</span>
                      {selectedSupplier && (
                        <span className="text-[11px] font-normal text-slate-500">
                          · Restricted to <strong className="text-slate-800">{selectedSupplier.name}</strong> catalog (
                          <span className="font-mono tabular-nums">{selectedSupplierItems.length}</span>{' '}
                          {selectedSupplierItems.length === 1 ? 'item' : 'items'})
                        </span>
                      )}
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    {selectedSupplier && (
                      <button
                        type="button"
                        onClick={() => openEditSupplier(selectedSupplier, true)}
                        className="px-3 py-1.5 bg-white hover:bg-slate-50 text-slate-700 border border-slate-200 rounded-lg text-xs font-semibold transition cursor-pointer whitespace-nowrap"
                      >
                        Add Items to Supplier
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={handleAddItemRow}
                      disabled={
                        !selectedSupplier ||
                        selectedSupplierItems.length === 0 ||
                        orderItems.length >= selectedSupplierItems.length
                      }
                      className={`px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 transition whitespace-nowrap ${
                        !selectedSupplier ||
                        selectedSupplierItems.length === 0 ||
                        orderItems.length >= selectedSupplierItems.length
                          ? 'bg-slate-100 text-slate-400 border border-slate-200 cursor-not-allowed'
                          : 'bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200 cursor-pointer active:scale-95'
                      }`}
                      title={
                        selectedSupplierItems.length > 0 && orderItems.length >= selectedSupplierItems.length
                          ? 'All items supplied by this vendor are already in the order'
                          : 'Add another supplied item row'
                      }
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>Add Material Row</span>
                    </button>
                  </div>
                </div>

                {/* Empty / Unlinked Supplier Guard Callout */}
                {!selectedSupplier ? (
                  <div className="p-6 rounded-xl bg-slate-50 border border-slate-200 text-center space-y-2">
                    <p className="text-xs font-semibold text-slate-700">
                      Register and select a supplier before adding Purchase Order items.
                    </p>
                    <button
                      type="button"
                      onClick={() => openAddSupplier(true)}
                      className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-xs font-bold cursor-pointer inline-flex items-center gap-1.5"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>Register Supplier</span>
                    </button>
                  </div>
                ) : selectedSupplierItems.length === 0 ? (
                  <div className="p-6 rounded-xl bg-amber-50 border border-amber-200 text-center space-y-2.5">
                    <AlertCircle className="w-6 h-6 text-amber-600 mx-auto" />
                    <div className="text-xs font-bold text-amber-900">
                      No catalog items are linked to &ldquo;{selectedSupplier.name}&rdquo; yet
                    </div>
                    <p className="text-xs text-amber-800 max-w-md mx-auto">
                      To prevent issuing a Purchase Order to the wrong supplier, assign the materials or machinery this vendor supplies first.
                    </p>
                    <button
                      type="button"
                      onClick={() => openEditSupplier(selectedSupplier, true)}
                      className="px-4 py-2 bg-amber-600 hover:bg-amber-700 text-white rounded-lg text-xs font-bold cursor-pointer inline-flex items-center gap-1.5 shadow-2xs"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>Link Supplied Items Now</span>
                    </button>
                  </div>
                ) : (
                  <>
                    {/* 1. Mobile Item Cards Layout */}
                    <div className="space-y-3 md:hidden">
                      {orderItems.map((item, idx) => {
                        const otherSelectedIds = orderItems
                          .filter((_, i) => i !== idx)
                          .map((r) => r.itemId)
                          .filter(Boolean);
                        return (
                          <div
                            key={idx}
                            className="bg-slate-50/90 border border-slate-200 rounded-xl p-3 space-y-2.5 shadow-2xs"
                          >
                            <div className="flex items-center justify-between pb-1.5 border-b border-slate-200/80">
                              <span className="font-bold text-xs text-slate-700 font-mono tabular-nums">
                                Item #{idx + 1}
                              </span>
                              {orderItems.length > 1 && (
                                <button
                                  type="button"
                                  onClick={() => handleRemoveItemRow(idx)}
                                  className="p-1 text-rose-600 hover:bg-rose-100 rounded-md transition cursor-pointer flex items-center gap-1 text-xs font-semibold"
                                  title="Remove item"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                  <span>Remove</span>
                                </button>
                              )}
                            </div>

                            <div>
                              <label className="block text-[11px] font-bold text-slate-700 mb-1">
                                Authorized Supplier Item
                              </label>
                              <div className="relative" style={{ zIndex: 40 - idx }}>
                                <SearchableItemSelect
                                  selectedItemId={item.itemId}
                                  onSelectItem={(selected) => handleItemChange(idx, selected.id)}
                                  placeholder={`Select item supplied by ${selectedSupplier.name}...`}
                                  showStockBadge={true}
                                  compactTrigger={true}
                                  allowedItemIds={selectedSupplierItemIds}
                                  excludedItemIds={otherSelectedIds}
                                  filterContextLabel={`Authorized catalog: ${selectedSupplier.name}`}
                                  emptyFilterMessage={`No additional items linked to ${selectedSupplier.name}.`}
                                />
                              </div>
                            </div>

                            <div className="grid grid-cols-3 gap-2">
                              <div>
                                <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                                  Qty *
                                </label>
                                <input
                                  type="number"
                                  min="0.01"
                                  step="any"
                                  value={item.quantity}
                                  onChange={(e) =>
                                    handleItemQuantityChange(
                                      idx,
                                      e.target.value === '' ? '' : Number(e.target.value)
                                    )
                                  }
                                  placeholder="0"
                                  className="w-full px-2 py-1.5 bg-white border border-slate-200 rounded-lg text-xs font-mono tabular-nums font-bold text-slate-900 text-right"
                                />
                              </div>
                              <div>
                                <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                                  Unit
                                </label>
                                <div className="w-full px-2 py-1.5 bg-slate-100 border border-slate-200 rounded-lg text-xs font-medium text-slate-700 text-center">
                                  {item.unit || '—'}
                                </div>
                              </div>
                              <div>
                                <label className="block text-[11px] font-semibold text-slate-600 mb-1 truncate">
                                  Unit Price ({config.currencySymbol})
                                </label>
                                <input
                                  type="number"
                                  min="0"
                                  step="0.01"
                                  value={item.unitPrice}
                                  onChange={(e) =>
                                    handleItemPriceChange(
                                      idx,
                                      e.target.value === '' ? '' : Number(e.target.value)
                                    )
                                  }
                                  placeholder="0.00"
                                  className="w-full px-2 py-1.5 bg-white border border-slate-200 rounded-lg text-xs font-mono tabular-nums font-bold text-slate-800 text-right"
                                />
                              </div>
                            </div>

                            <div className="flex items-center justify-between pt-1 border-t border-slate-200 text-xs">
                              <span className="text-slate-500 font-semibold">Line Total</span>
                              <span className="font-mono tabular-nums font-black text-emerald-700 text-sm">
                                {config.currencySymbol} {formatNumber(item.lineTotal)}
                              </span>
                            </div>
                          </div>
                        );
                      })}
                    </div>

                    {/* 2. Desktop Table Layout */}
                    <div className="hidden md:block border border-slate-200 rounded-xl overflow-x-auto shadow-2xs min-h-[260px] pb-56">
                      <table className="w-full text-left text-xs min-w-[900px] no-stripe-table">
                        <thead className="bg-slate-50 text-slate-600 font-semibold border-b border-slate-200">
                          <tr>
                            <th className="py-2.5 px-3 w-10 text-center">#</th>
                            <th className="py-2.5 px-3 min-w-[380px] lg:min-w-[460px]">
                              Authorized Supplier Item
                            </th>
                            <th className="py-2.5 px-3 w-24 text-center">Unit</th>
                            <th className="py-2.5 px-3 w-32 text-right">Qty *</th>
                            <th className="py-2.5 px-3 w-40 text-right">
                              Unit Price ({config.currencySymbol})
                            </th>
                            <th className="py-2.5 px-3 w-36 text-right">Line Total</th>
                            <th className="py-2.5 px-2 w-12 text-center"></th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {orderItems.map((item, idx) => {
                            const otherSelectedIds = orderItems
                              .filter((_, i) => i !== idx)
                              .map((r) => r.itemId)
                              .filter(Boolean);
                            return (
                              <tr key={idx} className="hover:bg-slate-50/70" style={{ zIndex: 40 - idx }}>
                                <td className="py-3 px-3 text-slate-400 font-mono tabular-nums font-semibold text-center align-middle">
                                  {idx + 1}
                                </td>

                                {/* Strictly Scoped Supplier Item Selector */}
                                <td className="py-3 px-3 min-w-[380px] lg:min-w-[460px] align-middle">
                                  <div className="relative" style={{ zIndex: 40 - idx }}>
                                    <SearchableItemSelect
                                      selectedItemId={item.itemId}
                                      onSelectItem={(selected) => handleItemChange(idx, selected.id)}
                                      placeholder={`Search items supplied by ${selectedSupplier.name}...`}
                                      showStockBadge={true}
                                      compactTrigger={true}
                                      allowedItemIds={selectedSupplierItemIds}
                                      excludedItemIds={otherSelectedIds}
                                      filterContextLabel={`Authorized catalog: ${selectedSupplier.name}`}
                                      emptyFilterMessage={`No additional items linked to ${selectedSupplier.name}.`}
                                    />
                                  </div>
                                </td>

                                {/* Read-Only Catalog Unit */}
                                <td className="py-3 px-3 w-24 text-center align-middle">
                                  <span className="text-xs font-medium text-slate-700">
                                    {item.unit || '—'}
                                  </span>
                                </td>

                                {/* Quantity */}
                                <td className="py-3 px-3 w-32 align-middle">
                                  <input
                                    type="number"
                                    min="0.01"
                                    step="any"
                                    value={item.quantity}
                                    onChange={(e) =>
                                      handleItemQuantityChange(
                                        idx,
                                        e.target.value === '' ? '' : Number(e.target.value)
                                      )
                                    }
                                    className="w-full h-10 px-3 bg-white border border-slate-300 focus:border-emerald-500 rounded-lg text-xs font-mono tabular-nums font-bold text-slate-900 shadow-2xs focus:outline-none focus:ring-2 focus:ring-emerald-500/20 text-right"
                                    placeholder="0"
                                  />
                                </td>

                                {/* Unit Price */}
                                <td className="py-3 px-3 w-40 align-middle">
                                  <input
                                    type="number"
                                    min="0"
                                    step="0.01"
                                    value={item.unitPrice}
                                    onChange={(e) =>
                                      handleItemPriceChange(
                                        idx,
                                        e.target.value === '' ? '' : Number(e.target.value)
                                      )
                                    }
                                    className="w-full h-10 px-3 bg-white border border-slate-300 focus:border-emerald-500 rounded-lg text-xs font-mono tabular-nums font-bold text-slate-900 shadow-2xs focus:outline-none focus:ring-2 focus:ring-emerald-500/20 text-right"
                                    placeholder="0.00"
                                  />
                                </td>

                                {/* Line Total */}
                                <td className="py-3 px-3 w-36 text-right font-mono tabular-nums font-bold text-slate-900 text-sm align-middle">
                                  {formatNumber(item.lineTotal)}
                                </td>

                                {/* Delete */}
                                <td className="py-3 px-2 w-12 text-center align-middle">
                                  <button
                                    type="button"
                                    onClick={() => handleRemoveItemRow(idx)}
                                    className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-md transition cursor-pointer"
                                    title="Remove item row"
                                  >
                                    <Trash2 className="w-4 h-4" />
                                  </button>
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  </>
                )}
              </div>

              {/* Financial Calculations & Notes */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Delivery Instructions / Commercial Terms
                  </label>
                  <textarea
                    rows={4}
                    value={orderNotes}
                    onChange={(e) => setOrderNotes(e.target.value)}
                    placeholder="e.g. Deliver to Central Store between 8 AM - 5 PM. Invoice copy required."
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-800 resize-none"
                  />
                </div>

                <div className="bg-slate-50 p-3.5 sm:p-4 rounded-xl border border-slate-200 space-y-2.5 text-xs">
                  <div className="flex items-center justify-between text-slate-600 font-semibold">
                    <span>Subtotal:</span>
                    <span className="font-mono tabular-nums font-bold text-slate-900">
                      {config.currencySymbol} {formatNumber(calculatedSubtotal)}
                    </span>
                  </div>

                  <div className="flex items-center justify-between text-slate-600">
                    <span>Discount:</span>
                    <span className="flex items-center gap-1">
                      <span className="text-slate-400 font-mono">- {config.currencySymbol}</span>
                      <input
                        type="number"
                        min="0"
                        step="any"
                        value={discountAmount}
                        onChange={(e) =>
                          setDiscountAmount(
                            e.target.value === '' ? '' : Math.max(0, Number(e.target.value))
                          )
                        }
                        className="w-24 px-2 py-0.5 bg-white border border-slate-200 rounded text-right text-xs font-mono tabular-nums font-bold text-slate-900"
                        placeholder="0"
                      />
                    </span>
                  </div>

                  <div className="flex items-center justify-between gap-2 text-slate-600">
                    <span className="flex items-center flex-wrap gap-1.5">
                      <span>VAT / Tax:</span>
                      <input
                        type="number"
                        min="0"
                        max="100"
                        step="any"
                        value={taxPercent}
                        onChange={(e) =>
                          setTaxPercent(e.target.value === '' ? '' : Math.max(0, Number(e.target.value)))
                        }
                        className="w-14 px-1.5 py-0.5 bg-white border border-slate-200 rounded text-center text-xs font-mono tabular-nums font-bold text-slate-900"
                        placeholder="0"
                      />
                      <span>%</span>
                      {calculatedDiscount > 0 && (
                        <span className="text-[11px] text-slate-400 font-mono tabular-nums">
                          (on {config.currencySymbol} {formatNumber(calculatedTaxableAmount)})
                        </span>
                      )}
                    </span>
                    <span className="font-mono tabular-nums font-bold text-slate-900 shrink-0">
                      {config.currencySymbol} {formatNumber(calculatedTaxAmount)}
                    </span>
                  </div>

                  <div className="pt-2 border-t border-slate-200 flex items-baseline justify-between text-sm font-black">
                    <span className="text-slate-900">Grand Total:</span>
                    <span className="text-base font-black text-emerald-700 font-mono tabular-nums">
                      {config.currencySymbol} {formatNumber(calculatedGrandTotal)}
                    </span>
                  </div>
                </div>
              </div>
            </div>

            {/* Modal Footer */}
            <div className="pt-3 border-t border-slate-200 shrink-0 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2.5">
              <button
                type="button"
                disabled={!poValidationState.valid}
                onClick={() => handleSaveOrder('Draft')}
                className={`w-full sm:w-auto px-4 py-2.5 rounded-xl text-xs font-bold transition text-center whitespace-nowrap ${
                  !poValidationState.valid
                    ? 'bg-slate-100 text-slate-400 cursor-not-allowed'
                    : 'bg-slate-100 hover:bg-slate-200 text-slate-700 cursor-pointer'
                }`}
              >
                Save as Draft
              </button>

              <div className="flex items-center gap-2 w-full sm:w-auto">
                <button
                  type="button"
                  onClick={() => setShowOrderModal(false)}
                  className="flex-1 sm:flex-none px-4 py-2.5 rounded-xl text-xs font-bold text-slate-500 hover:bg-slate-100 transition cursor-pointer text-center whitespace-nowrap"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={!poValidationState.valid}
                  onClick={() => handleSaveOrder('Order Sent')}
                  title={!poValidationState.valid ? poValidationState.reason : undefined}
                  className={`flex-1 sm:flex-none px-5 py-2.5 rounded-xl text-xs font-bold transition shadow-sm text-center whitespace-nowrap ${
                    !poValidationState.valid
                      ? 'bg-slate-300 text-slate-500 cursor-not-allowed'
                      : 'bg-emerald-600 hover:bg-emerald-700 text-white cursor-pointer active:scale-95'
                  }`}
                >
                  Create & Issue PO
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ------------------ MODAL: VIEW PURCHASE ORDER ------------------ */}
      {viewingOrder && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-2 sm:p-4 overflow-y-auto">
          <div className="bg-white rounded-2xl max-w-3xl w-full p-3.5 sm:p-6 shadow-2xl border border-slate-200 animate-in fade-in zoom-in-95 my-2 sm:my-6 max-h-[92vh] sm:max-h-[90vh] flex flex-col">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 shrink-0">
              <div className="flex items-center gap-2 min-w-0">
                <div className="w-8 h-8 rounded-lg bg-emerald-100 text-emerald-800 flex items-center justify-center font-bold text-xs shrink-0">
                  PO
                </div>
                <div className="min-w-0">
                  <h3 className="text-sm sm:text-base font-black text-slate-900 truncate">
                    Purchase Order #{viewingOrder.poNumber}
                  </h3>
                  <p className="text-[11px] sm:text-xs text-slate-500 truncate">
                    Supplier: <span className="font-semibold text-slate-700">{viewingOrder.supplierName}</span> • Status:{' '}
                    <span className="font-bold text-emerald-700">{viewingOrder.status}</span>
                  </p>
                </div>
              </div>
              <button
                onClick={() => setViewingOrder(null)}
                className="p-1 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition cursor-pointer shrink-0 ml-1"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="overflow-y-auto flex-1 py-3 sm:py-4 space-y-3.5 sm:space-y-4">
              {/* Info Grid */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 sm:gap-3 bg-slate-50 p-3 sm:p-3.5 rounded-xl border border-slate-200 text-xs">
                <div>
                  <div className="text-slate-400 font-bold text-[10px] uppercase">Order Date</div>
                  <div className="font-semibold text-slate-800 mt-0.5">{viewingOrder.orderDate}</div>
                </div>
                <div>
                  <div className="text-slate-400 font-bold text-[10px] uppercase">Delivery Due</div>
                  <div className="font-semibold text-slate-800 mt-0.5">{viewingOrder.expectedDeliveryDate}</div>
                </div>
                <div>
                  <div className="text-slate-400 font-bold text-[10px] uppercase">Payment Terms</div>
                  <div className="font-semibold text-slate-800 mt-0.5">{viewingOrder.paymentTerms || 'Net 30'}</div>
                </div>
                <div>
                  <div className="text-slate-400 font-bold text-[10px] uppercase">Prepared By</div>
                  <div className="font-semibold text-slate-800 mt-0.5">{viewingOrder.preparedBy}</div>
                </div>
              </div>

              {/* Vendor & Ship to details */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <div className="p-3 rounded-xl border border-slate-200">
                  <div className="text-[10px] font-bold text-slate-400 uppercase mb-1">Vendor / Supplier</div>
                  <div className="font-bold text-slate-900">{viewingOrder.supplierName}</div>
                  <div className="text-slate-600">{viewingOrder.supplierEmail}</div>
                  <div className="text-slate-600">{viewingOrder.supplierPhone}</div>
                  {viewingOrder.supplierAddress && <div className="text-slate-500 mt-1">{viewingOrder.supplierAddress}</div>}
                </div>

                <div className="p-3 rounded-xl border border-slate-200">
                  <div className="text-[10px] font-bold text-slate-400 uppercase mb-1">Ship To (Central Stock)</div>
                  <div className="font-bold text-slate-900">{tenantCompanyName}</div>
                  <div className="text-slate-600">{viewingOrder.deliveryLocation}</div>
                  <div className="text-slate-500 mt-1">Recipient: Central Warehouse Store</div>
                </div>
              </div>

              {/* Line items table with Ordered vs Received tracking */}
              <div className="border border-slate-200 rounded-xl overflow-x-auto shadow-2xs">
                <table className="w-full text-left text-xs min-w-[580px]">
                  <thead className="bg-slate-100 text-slate-600 font-bold">
                    <tr>
                      <th className="py-2.5 px-3">#</th>
                      <th className="py-2.5 px-3">Material Description</th>
                      <th className="py-2.5 px-3 text-center">Ordered</th>
                      <th className="py-2.5 px-3 text-center">Received</th>
                      <th className="py-2.5 px-3 text-center">Remaining</th>
                      <th className="py-2.5 px-3 text-right">Unit Price</th>
                      <th className="py-2.5 px-3 text-right">Total ({config.currencySymbol})</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {viewingOrder.items.map((it, idx) => {
                      const recQty = it.receivedQuantity || 0;
                      const remainingQty = Math.max(0, it.quantity - recQty);
                      const isLineComplete = recQty >= it.quantity;
                      const isLinePartial = recQty > 0 && recQty < it.quantity;

                      return (
                        <tr key={idx} className={isLinePartial ? 'bg-amber-50/40' : ''}>
                          <td className="py-2.5 px-3 text-slate-400 font-bold">{idx + 1}</td>
                          <td className="py-2.5 px-3">
                            <div className="font-semibold text-slate-800">
                              {it.itemCode && <span className="text-slate-400 font-mono text-[11px] mr-1">[{it.itemCode}]</span>}
                              {it.itemName}
                            </div>
                            {isLinePartial && (
                              <div className="text-[10px] text-amber-700 font-semibold mt-0.5">
                                Partial batch arrived • {remainingQty} {it.unit} pending
                              </div>
                            )}
                          </td>
                          <td className="py-2.5 px-3 text-center font-bold text-slate-900">
                            {it.quantity} {it.unit}
                          </td>
                          <td className="py-2.5 px-3 text-center">
                            {recQty > 0 ? (
                              <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded font-bold text-xs ${
                                isLineComplete ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'
                              }`}>
                                {recQty} {it.unit}
                              </span>
                            ) : (
                              <span className="text-slate-400 font-medium">0</span>
                            )}
                          </td>
                          <td className="py-2.5 px-3 text-center font-bold">
                            {remainingQty === 0 ? (
                              <span className="text-emerald-600 flex items-center justify-center gap-0.5 text-[11px]">
                                <Check className="w-3 h-3" /> None
                              </span>
                            ) : (
                              <span className="text-amber-700 font-bold text-xs">
                                {remainingQty} {it.unit}
                              </span>
                            )}
                          </td>
                          <td className="py-2.5 px-3 text-right font-mono text-slate-600">
                            {formatNumber(it.unitPrice)}
                          </td>
                          <td className="py-2.5 px-3 text-right font-mono font-bold text-slate-900">
                            {formatNumber(it.lineTotal)}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                  <tfoot className="bg-slate-50 border-t border-slate-200 font-bold">
                    <tr>
                      <td colSpan={6} className="py-2 px-3 text-right text-slate-600">Subtotal:</td>
                      <td className="py-2 px-3 text-right font-mono tabular-nums">{config.currencySymbol} {formatNumber(viewingOrder.subtotal)}</td>
                    </tr>
                    {viewingOrder.discountAmount ? (
                      <tr>
                        <td colSpan={6} className="py-1 px-3 text-right text-slate-600">Discount:</td>
                        <td className="py-1 px-3 text-right font-mono tabular-nums text-rose-700">- {config.currencySymbol} {formatNumber(viewingOrder.discountAmount)}</td>
                      </tr>
                    ) : null}
                    {viewingOrder.taxAmount ? (
                      <tr>
                        <td colSpan={6} className="py-1 px-3 text-right text-slate-600">
                          VAT / Tax ({viewingOrder.taxRatePercent || 0}%)
                          {viewingOrder.discountAmount ? (
                            <span className="text-[11px] font-normal text-slate-400 ml-1">
                              (on {config.currencySymbol} {formatNumber(viewingOrder.taxableAmount ?? Math.max(0, viewingOrder.subtotal - (viewingOrder.discountAmount || 0)))})
                            </span>
                          ) : null}
                          :
                        </td>
                        <td className="py-1 px-3 text-right font-mono tabular-nums">{config.currencySymbol} {formatNumber(viewingOrder.taxAmount)}</td>
                      </tr>
                    ) : null}
                    <tr>
                      <td colSpan={6} className="py-2 px-3 text-right text-slate-900 text-sm">Grand Total:</td>
                      <td className="py-2 px-3 text-right font-mono tabular-nums text-sm text-emerald-700">{config.currencySymbol} {formatNumber(viewingOrder.grandTotal)}</td>
                    </tr>
                  </tfoot>
                </table>
              </div>

              {/* Goods Receipt History (GRN Delivery Batches) */}
              {viewingOrder.receiptHistory && viewingOrder.receiptHistory.length > 0 && (
                <div className="border border-slate-200 rounded-xl p-3.5 bg-slate-50/70 space-y-2.5">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <FileCheck className="w-4 h-4 text-emerald-600" />
                      <span className="text-xs font-bold text-slate-800 uppercase tracking-wide">
                        Goods Receipt History ({viewingOrder.receiptHistory.length} Delivery Batches Received)
                      </span>
                    </div>
                    <span className="text-[11px] text-slate-500 font-semibold">Credited to Central Main Stock</span>
                  </div>
                  <div className="space-y-2">
                    {viewingOrder.receiptHistory.map((grn, gIdx) => (
                      <div key={grn.id || gIdx} className="bg-white border border-slate-200 rounded-lg p-3 text-xs">
                        <div className="flex items-center justify-between font-bold text-slate-800 mb-1">
                          <div className="flex items-center gap-2">
                            <span className="font-mono text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200 text-[11px]">
                              {grn.grnNumber}
                            </span>
                            {grn.deliveryNoteNo && (
                              <span className="text-[11px] text-slate-600 font-normal">
                                • Delivery Note / Invoice: <strong>{grn.deliveryNoteNo}</strong>
                              </span>
                            )}
                          </div>
                          <div className="flex items-center gap-2">
                            <span className="text-slate-500 text-[11px] font-normal">
                              {formatDate(grn.receiptDate)}
                            </span>
                            <button
                              type="button"
                              onClick={() => setPrintingGrnBatch({ po: viewingOrder, grn })}
                              className="px-2 py-0.5 rounded bg-emerald-600 hover:bg-emerald-700 text-white text-[10px] font-bold flex items-center gap-1 transition cursor-pointer shadow-2xs"
                              title="Print or Download Official GRN Voucher"
                            >
                              <Printer className="w-3 h-3" />
                              <span>Print GRN</span>
                            </button>
                          </div>
                        </div>
                        <div className="text-[11px] text-slate-600 mb-1.5">
                          Received By: <strong className="text-slate-700">{grn.receivedBy}</strong>
                          {grn.notes && <span className="italic ml-2 text-slate-500">"{grn.notes}"</span>}
                        </div>
                        <div className="flex flex-wrap gap-1.5 pt-1.5 border-t border-slate-100">
                          {grn.itemsReceived.map((itemRec, iIdx) => (
                            <span key={iIdx} className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-emerald-50 text-emerald-800 text-[11px] font-medium border border-emerald-200">
                              <Check className="w-3 h-3 text-emerald-600" />
                              <span>{itemRec.itemName}: +{itemRec.quantityReceived} {itemRec.unit}</span>
                              {itemRec.serialNumber && (
                                <span className="font-mono text-[10px] font-bold text-indigo-800 bg-indigo-50 px-1 rounded border border-indigo-200">
                                  S/N: {itemRec.serialNumber}
                                </span>
                              )}
                            </span>
                          ))}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {viewingOrder.closedNotes && (
                <div className="p-3 bg-amber-50 border border-amber-200 rounded-xl text-xs text-amber-800">
                  <strong>Short-Delivery Finalized:</strong> {viewingOrder.closedNotes}
                </div>
              )}

              {viewingOrder.notes && (
                <div className="bg-slate-50 p-3 rounded-xl border border-slate-200 text-xs text-slate-600">
                  <strong className="text-slate-700">Special Notes:</strong> {viewingOrder.notes}
                </div>
              )}
            </div>

            {/* Modal Action Bar */}
            <div className="pt-3 border-t border-slate-200 shrink-0 flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-1.5">
                <label
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-xs font-bold cursor-pointer select-none transition-colors ${
                    offDigitalSignature
                      ? 'bg-rose-50 border-rose-300 text-rose-800'
                      : 'bg-slate-100 hover:bg-slate-200 border-slate-200 text-slate-700'
                  }`}
                  title="Hide digital signatures and leave blank space for hand signing"
                >
                  <input
                    type="checkbox"
                    checked={offDigitalSignature}
                    onChange={(e) => setOffDigitalSignature(e.target.checked)}
                    className="rounded border-slate-400 text-rose-600 focus:ring-rose-500"
                  />
                  <PenTool className="w-3.5 h-3.5 shrink-0" />
                  <span>Off Digital Signature</span>
                </label>
                <button
                  onClick={() => handlePrintDocument(viewingOrder)}
                  className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-800 rounded-lg text-xs font-bold flex items-center gap-1.5 transition cursor-pointer"
                >
                  <Printer className="w-3.5 h-3.5" />
                  <span>Print PO</span>
                </button>
                <button
                  onClick={() => handleDownloadPdf(viewingOrder)}
                  className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-800 rounded-lg text-xs font-bold flex items-center gap-1.5 transition cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>PDF Download</span>
                </button>
                <button
                  onClick={() => handleOpenEmailClient(viewingOrder)}
                  className="px-3 py-1.5 bg-blue-50 hover:bg-blue-100 text-blue-700 rounded-lg text-xs font-bold flex items-center gap-1.5 transition cursor-pointer"
                >
                  <Mail className="w-3.5 h-3.5" />
                  <span>Email App</span>
                </button>
                <button
                  onClick={() => handleCopyEmailText(viewingOrder)}
                  className="px-3 py-1.5 bg-slate-50 hover:bg-slate-100 text-slate-600 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition cursor-pointer"
                  title="Copy email body text to paste manually"
                >
                  <Copy className="w-3.5 h-3.5" />
                  <span>Copy Text</span>
                </button>
              </div>

              <div className="flex items-center gap-2">
                {viewingOrder.status === 'Partially Received' && (
                  <>
                    <button
                      onClick={() => openGrnModal(viewingOrder)}
                      className="px-4 py-2 bg-amber-600 hover:bg-amber-700 text-white rounded-xl text-xs font-bold flex items-center gap-1.5 transition cursor-pointer shadow-sm active:scale-95"
                    >
                      <Boxes className="w-4 h-4" />
                      <span>Receive Next Batch</span>
                    </button>
                    <button
                      onClick={() => handleShortClosePo(viewingOrder)}
                      className="px-3 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl text-xs font-bold flex items-center gap-1.5 transition cursor-pointer"
                      title="Close PO if supplier cannot deliver remaining balance"
                    >
                      <span>Short-Close PO</span>
                    </button>
                  </>
                )}
                {(viewingOrder.status === 'Order Sent' || viewingOrder.status === 'Draft') && (
                  <button
                    onClick={() => openGrnModal(viewingOrder)}
                    className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold flex items-center gap-1.5 transition cursor-pointer shadow-sm active:scale-95"
                  >
                    <Boxes className="w-4 h-4" />
                    <span>Receive into Main Stock</span>
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ------------------ MODAL: GOODS RECEIPT NOTE (GRN) / PARTIAL DELIVERY ------------------ */}
      {showGrnModal && receivingOrder && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-2 sm:p-4 overflow-y-auto">
          <div className="bg-white rounded-2xl max-w-3xl w-full p-3.5 sm:p-6 shadow-2xl border border-slate-200 animate-in fade-in zoom-in-95 my-2 sm:my-6 max-h-[94vh] sm:max-h-[92vh] flex flex-col">
            {/* Header */}
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 shrink-0">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-emerald-100 text-emerald-800 flex items-center justify-center">
                  <Boxes className="w-5 h-5 text-emerald-700" />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="text-base font-black text-slate-900">
                      Goods Receipt Note (GRN) • Inbound Delivery
                    </h3>
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-100 text-slate-700 font-mono">
                      {receivingOrder.poNumber}
                    </span>
                  </div>
                  <p className="text-xs text-slate-500">
                    Supplier: <strong className="text-slate-700">{receivingOrder.supplierName}</strong> • Credit directly to Central Main Warehouse
                  </p>
                </div>
              </div>
              <button
                onClick={() => setShowGrnModal(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Explanatory Guidance Banner */}
            <div className="mt-3 p-3 bg-blue-50/70 border border-blue-200/80 rounded-xl text-xs text-blue-900 flex items-start gap-2.5">
              <div className="p-1 bg-blue-100 rounded-lg text-blue-700 shrink-0 mt-0.5">
                <Package className="w-3.5 h-3.5" />
              </div>
              <div className="leading-relaxed">
                <span className="font-bold">Partial / Split Delivery Support:</span> If the supplier delivered fewer goods than ordered, enter the exact quantity physically received in this delivery batch below. Only the received quantity will be added to Central Main Stock, and the remaining balance will stay pending for the next delivery.
              </div>
            </div>

            {grnError && (
              <div className="mt-3 p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-700 flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{grnError}</span>
              </div>
            )}

            <form onSubmit={handleConfirmGrnReceipt} className="overflow-y-auto flex-1 py-3 space-y-4">
              {/* Delivery Metadata */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 bg-slate-50 p-3.5 rounded-xl border border-slate-200 text-xs">
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">
                    Delivery Note / Supplier Inv. #
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. DN-2026-9042 / INV-8812"
                    value={grnDeliveryNote}
                    onChange={(e) => setGrnDeliveryNote(e.target.value)}
                    className="w-full px-3 py-1.5 bg-white border border-slate-200 rounded-lg text-xs text-slate-800 font-medium focus:ring-2 focus:ring-emerald-500/20"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">
                    Receipt Date
                  </label>
                  <input
                    type="date"
                    required
                    value={grnReceiptDate}
                    onChange={(e) => setGrnReceiptDate(e.target.value)}
                    className="w-full px-3 py-1.5 bg-white border border-slate-200 rounded-lg text-xs text-slate-800 font-medium focus:ring-2 focus:ring-emerald-500/20"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">
                    Received By (Store Keeper)
                  </label>
                  <input
                    type="text"
                    required
                    value={grnReceivedBy}
                    onChange={(e) => setGrnReceivedBy(e.target.value)}
                    className="w-full px-3 py-1.5 bg-white border border-slate-200 rounded-lg text-xs text-slate-800 font-medium focus:ring-2 focus:ring-emerald-500/20"
                  />
                </div>
              </div>

              {/* Items Receipt Table */}
              <div>
                <div className="flex items-center justify-between mb-2">
                  <div className="text-xs font-bold text-slate-800">
                    Consignment Items Verification:
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={handleFillAllRemaining}
                      className="px-2.5 py-1 text-[11px] font-bold text-emerald-700 bg-emerald-50 hover:bg-emerald-100 rounded-lg border border-emerald-200 transition cursor-pointer"
                    >
                      Receive All Remaining
                    </button>
                    <button
                      type="button"
                      onClick={handleClearAllGrnInputs}
                      className="px-2.5 py-1 text-[11px] font-semibold text-slate-600 bg-slate-100 hover:bg-slate-200 rounded-lg transition cursor-pointer"
                    >
                      Clear to 0
                    </button>
                  </div>
                </div>

                <div className="border border-slate-200 rounded-xl overflow-x-auto shadow-2xs">
                  <table className="w-full text-left text-xs min-w-[580px]">
                    <thead className="bg-slate-100 text-slate-600 font-bold border-b border-slate-200">
                      <tr>
                        <th className="py-2.5 px-3">#</th>
                        <th className="py-2.5 px-3">Material Description</th>
                        <th className="py-2.5 px-3 text-center w-24">Ordered</th>
                        <th className="py-2.5 px-3 text-center w-24">Prev. Rec.</th>
                        <th className="py-2.5 px-3 text-center w-24">Remaining</th>
                        <th className="py-2.5 px-3 text-right w-44">
                          Receive Now (Batch)
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {receivingOrder.items.map((it, idx) => {
                        const prevRec = it.receivedQuantity || 0;
                        const remaining = Math.max(0, it.quantity - prevRec);
                        const isSer = isPoItemSerialized(it);
                        const serSlots = grnSerializedInputs[it.itemId] || [];
                        const currentInput = grnItemInputs[it.itemId] !== undefined ? grnItemInputs[it.itemId] : remaining;
                        const currentInputNum = isSer ? serSlots.length : Number(currentInput || 0);
                        const isRemainingFulfilled = currentInputNum >= remaining && remaining > 0;
                        const isPartial = currentInputNum > 0 && currentInputNum < remaining;

                        const allOtherBatchSerials = Object.entries(grnSerializedInputs).flatMap(([k, arr]) =>
                          k === it.itemId
                            ? []
                            : arr.map((s) => s.trim().toUpperCase()).filter(Boolean)
                        );

                        return (
                          <React.Fragment key={idx}>
                            <tr className={remaining === 0 ? 'bg-slate-50/60 opacity-60' : 'hover:bg-slate-50/50'}>
                              <td className="py-2.5 px-3 text-slate-400 font-bold align-top">{idx + 1}</td>
                              <td className="py-2.5 px-3 align-top">
                                <div className="font-semibold text-slate-800 flex flex-wrap items-center gap-1.5">
                                  {it.itemCode && <span className="text-slate-400 font-mono text-[11px]">[{it.itemCode}]</span>}
                                  <span>{it.itemName}</span>
                                  {isSer && (
                                    <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-indigo-50 border border-indigo-200 text-indigo-800 text-[10px] font-bold">
                                      <Lock className="w-2.5 h-2.5" /> 1-by-1 Serialized
                                    </span>
                                  )}
                                </div>
                                <div className="text-[10px] text-slate-400 mt-0.5">
                                  Unit Price: {config.currencySymbol} {formatNumber(it.unitPrice)}
                                </div>
                              </td>
                              <td className="py-2.5 px-3 text-center font-bold text-slate-700 align-top">
                                {it.quantity} {it.unit}
                              </td>
                              <td className="py-2.5 px-3 text-center text-slate-600 font-medium align-top">
                                {prevRec} {it.unit}
                              </td>
                              <td className="py-2.5 px-3 text-center align-top">
                                {remaining === 0 ? (
                                  <span className="inline-flex items-center gap-0.5 px-2 py-0.5 rounded text-[10px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                                    <Check className="w-3 h-3" /> Fully Rec.
                                  </span>
                                ) : (
                                  <span className="font-bold text-amber-700 text-xs font-mono">
                                    {remaining} {it.unit}
                                  </span>
                                )}
                              </td>
                              <td className="py-2.5 px-3 text-right align-top">
                                {remaining === 0 ? (
                                  <span className="text-xs text-slate-400 font-medium">Completed</span>
                                ) : isSer ? (
                                  <div className="flex flex-col items-end gap-1">
                                    <span className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-indigo-50 border border-indigo-200 text-indigo-900 font-mono text-xs font-bold">
                                      <Lock className="w-3 h-3 text-indigo-600" />
                                      <span>{serSlots.length} / {remaining} (1-by-1)</span>
                                    </span>
                                    <span className="text-[10px] text-slate-500">
                                      Qty: 1 per Serial #
                                    </span>
                                  </div>
                                ) : (
                                  <div className="flex items-center justify-end gap-1.5">
                                    <input
                                      type="number"
                                      min="0"
                                      max={remaining}
                                      step="any"
                                      value={currentInput}
                                      onChange={(e) =>
                                        handleGrnItemInputChange(
                                          it.itemId,
                                          e.target.value === '' ? '' : Number(e.target.value)
                                        )
                                      }
                                      placeholder="0"
                                      className={`w-24 px-2 py-1.5 rounded-lg text-right text-xs font-bold font-mono border focus:outline-none focus:ring-2 ${
                                        isRemainingFulfilled
                                          ? 'bg-emerald-50/70 border-emerald-300 text-emerald-900 focus:ring-emerald-500/20'
                                          : isPartial
                                          ? 'bg-amber-50/70 border-amber-300 text-amber-900 focus:ring-amber-500/20'
                                          : 'bg-white border-slate-200 text-slate-700'
                                      }`}
                                    />
                                    <span className="text-xs text-slate-500 font-medium w-8 text-left">
                                      {it.unit}
                                    </span>
                                  </div>
                                )}
                              </td>
                            </tr>
                            {isSer && remaining > 0 && (
                              <tr className="bg-indigo-50/40">
                                <td colSpan={6} className="px-3 pb-3 pt-1">
                                  <div className="p-3 rounded-xl bg-white border border-indigo-200/90 space-y-2.5">
                                    <div className="flex flex-wrap items-center justify-between gap-2">
                                      <div className="text-[11px] font-bold text-indigo-950">
                                        1-by-1 Serial Numbers / Asset IDs for {it.itemName} ({serSlots.length} of {remaining} units)
                                      </div>
                                      <button
                                        type="button"
                                        disabled={serSlots.length >= remaining}
                                        onClick={() => handleAddSerializedGrnUnit(it.itemId, remaining)}
                                        className="px-2.5 py-1 rounded-lg bg-indigo-600 hover:bg-indigo-700 disabled:bg-slate-200 disabled:text-slate-400 text-white text-[11px] font-bold inline-flex items-center gap-1 transition cursor-pointer whitespace-nowrap"
                                      >
                                        <Plus className="w-3 h-3" />
                                        <span>{serSlots.length === 0 ? 'Add Unit #1' : 'Add Another Unit'}</span>
                                      </button>
                                    </div>
                                    {serSlots.length === 0 ? (
                                      <p className="text-[11px] text-slate-500 italic">
                                        0 units queued in this batch. Click &quot;Add Unit #1&quot; or &quot;Receive All Remaining&quot; to scan/enter Serial Numbers.
                                      </p>
                                    ) : (
                                      <div className="space-y-2">
                                        {serSlots.map((snVal, sIdx) => {
                                          const sameItemOtherSerials = serSlots
                                            .filter((_, oIdx) => oIdx !== sIdx)
                                            .map((s) => s.trim().toUpperCase())
                                            .filter(Boolean);
                                          return (
                                            <div key={sIdx} className="flex items-start gap-2">
                                              <div className="pt-2 px-2 py-1 rounded-md bg-indigo-100 text-indigo-900 font-mono text-[10.5px] font-extrabold shrink-0">
                                                Unit #{sIdx + 1} · Qty: 1
                                              </div>
                                              <div className="flex-1 min-w-0">
                                                <SerialNumberScannerField
                                                  compact
                                                  required
                                                  value={snVal}
                                                  onChange={(v) => handleSerializedGrnValueChange(it.itemId, sIdx, v)}
                                                  extraReservedSerials={[...allOtherBatchSerials, ...sameItemOtherSerials]}
                                                  autoFocusKey={sIdx === serSlots.length - 1 ? grnSerialFocusKeys[it.itemId] : 0}
                                                  placeholder={`Unit #${sIdx + 1} Serial / Asset ID (e.g. GEN-00${sIdx + 1})`}
                                                  scanModalTitle={`Scan ${it.itemName} — Unit #${sIdx + 1}`}
                                                />
                                              </div>
                                              <button
                                                type="button"
                                                onClick={() => handleRemoveSerializedGrnUnit(it.itemId, sIdx)}
                                                className="mt-1 p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition cursor-pointer"
                                                title="Remove this unit from batch"
                                              >
                                                <Trash2 className="w-3.5 h-3.5" />
                                              </button>
                                            </div>
                                          );
                                        })}
                                      </div>
                                    )}
                                  </div>
                                </td>
                              </tr>
                            )}
                          </React.Fragment>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Delivery Batch Remarks */}
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Physical Inspection / Packaging Remarks (Optional)
                </label>
                <input
                  type="text"
                  placeholder="e.g. Delivered 60 bags sound packaging. Driver confirmed remaining 40 bags arriving Friday."
                  value={grnNotes}
                  onChange={(e) => setGrnNotes(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-800"
                />
              </div>

              {/* Real-time Result Summary Box */}
              {(() => {
                let batchUnitsTotal = 0;
                let isBatchPartial = false;
                let totalRemainingAfterBatch = 0;

                receivingOrder.items.forEach((it) => {
                  const prevRec = it.receivedQuantity || 0;
                  const remaining = Math.max(0, it.quantity - prevRec);
                  const inputVal = isPoItemSerialized(it)
                    ? (grnSerializedInputs[it.itemId] || []).length
                    : Number(grnItemInputs[it.itemId]) || 0;
                  batchUnitsTotal += inputVal;
                  const leftOver = Math.max(0, remaining - inputVal);
                  totalRemainingAfterBatch += leftOver;
                  if (leftOver > 0) isBatchPartial = true;
                });

                return (
                  <div className={`p-4 rounded-xl border text-xs ${
                    isBatchPartial
                      ? 'bg-amber-50/90 border-amber-200 text-amber-950'
                      : 'bg-emerald-50/90 border-emerald-200 text-emerald-950'
                  }`}>
                    <div className="flex items-center justify-between font-bold text-sm mb-1.5">
                      <span className="flex items-center gap-1.5">
                        {isBatchPartial ? (
                          <Clock className="w-4 h-4 text-amber-600" />
                        ) : (
                          <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                        )}
                        <span>Batch Receipt Impact:</span>
                      </span>
                      <span className="font-mono text-base font-black">
                        +{batchUnitsTotal} Units into Central Main Stock
                      </span>
                    </div>

                    <div className="text-xs leading-relaxed">
                      {isBatchPartial ? (
                        <div>
                          • <strong className="text-amber-900">PO Status will become: "Partially Received"</strong>
                          <br />• <strong>{totalRemainingAfterBatch} units</strong> will remain outstanding. You can record further deliveries anytime by clicking "Receive Next Batch".
                        </div>
                      ) : (
                        <div>
                          • <strong className="text-emerald-900">PO Status will become: "Received into Main Stock"</strong> (100% Completed).
                          <br />• All materials requested under PO #{receivingOrder.poNumber} will be fully satisfied.
                        </div>
                      )}
                    </div>
                  </div>
                );
              })()}

              {/* Action Buttons */}
              <div className="pt-3 border-t border-slate-200 flex items-center justify-end gap-2 shrink-0">
                <button
                  type="button"
                  disabled={isSubmittingGrn}
                  onClick={() => {
                    grnSubmitLockRef.current = false;
                    setIsSubmittingGrn(false);
                    setShowGrnModal(false);
                  }}
                  className="px-4 py-2 rounded-xl text-xs font-bold text-slate-600 hover:bg-slate-100 transition cursor-pointer disabled:opacity-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmittingGrn}
                  className="px-6 py-2.5 rounded-xl text-xs font-bold bg-emerald-600 hover:bg-emerald-700 disabled:bg-emerald-400 disabled:cursor-not-allowed text-white transition cursor-pointer shadow-sm active:scale-95 flex items-center gap-2"
                >
                  <Boxes className="w-4 h-4" />
                  <span>{isSubmittingGrn ? 'Recording Receipt...' : 'Confirm Goods Receipt (GRN)'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ------------------ HIDDEN PRINTABLE PURCHASE ORDER (INTERNATIONAL FORMAT) ------------------ */}
      <div className="hidden">
        {printingOrder && (
          <div id="printable-purchase-order" className="p-10 bg-white text-slate-900 max-w-[850px] mx-auto font-sans leading-relaxed">
            {/* Header (Either Uploaded Header Banner OR Dynamic Company Header) */}
            {poFormat.isCustomUploaded &&
            (poFormat.renderMode === 'uploaded_header_banner' || poFormat.renderMode === 'full_page_stationery') &&
            (poFormat.uploadedHeaderBannerDataUrl || poFormat.uploadedFileDataUrl) ? (
              <div
                className="border-b-2 pb-4 mb-6"
                style={{ borderColor: poFormat.accentColor || '#0f172a' }}
              >
                <img
                  src={poFormat.uploadedHeaderBannerDataUrl || poFormat.uploadedFileDataUrl}
                  alt="Uploaded Company PO Header"
                  className="w-full max-h-[185px] object-contain mx-auto mb-3"
                />
                <div className="flex items-center justify-between pt-2 border-t border-slate-200">
                  <div
                    className="inline-block text-white px-4 py-1 text-sm font-black uppercase tracking-wider rounded"
                    style={{ backgroundColor: poFormat.accentColor || '#0f172a' }}
                  >
                    {poFormat.customMainTitle || 'PURCHASE ORDER'}
                  </div>
                  <div className="text-right">
                    <span className="text-base font-mono font-black text-slate-900 mr-3">
                      #{printingOrder.poNumber}
                    </span>
                    <span className="text-xs text-slate-600">Date: {printingOrder.orderDate}</span>
                  </div>
                </div>
              </div>
            ) : (
              <div
                className="border-2 border-slate-900 mb-6 bg-white"
                style={{ borderColor: poFormat.accentColor || '#0f172a' }}
              >
                <div className="grid grid-cols-12 divide-x divide-slate-900">
                  <div className="col-span-8 p-4">
                    <div className="text-xs font-mono font-bold uppercase tracking-wider text-slate-600 mb-0.5">
                      ISO 9001:2015 Controlled Procurement Document
                    </div>
                    <h1
                      className="text-2xl font-black tracking-tight uppercase"
                      style={{ color: poFormat.accentColor || '#0f172a' }}
                    >
                      {tenantCompanyName}
                    </h1>
                    <p className="text-[13px] text-slate-700 font-semibold mt-1">
                      {tenantAddress}
                    </p>
                    <p className="text-xs text-slate-700 mt-0.5">
                      {tenantPhone ? `Tel: ${tenantPhone}` : ''}
                      {tenantPhone && tenantEmail ? ' • ' : ''}
                      {tenantEmail ? `Email: ${tenantEmail}` : ''}
                    </p>
                  </div>

                  <div className="col-span-4 text-xs divide-y divide-slate-900 flex flex-col justify-between">
                    <div
                      className="p-2 text-white text-xs font-black uppercase tracking-wider text-center"
                      style={{ backgroundColor: poFormat.accentColor || '#0f172a' }}
                    >
                      {poFormat.customMainTitle || 'PURCHASE ORDER (ISO 9001:2015)'}
                    </div>
                    <div className="px-2.5 py-1.5 flex items-center justify-between bg-slate-50">
                      <span className="font-bold text-slate-700">Form Code:</span>
                      <span className="font-mono font-black text-slate-900">{poFormat.formRefCode || 'ISO-9001-QMS-F03'}</span>
                    </div>
                    <div className="px-2.5 py-1.5 flex items-center justify-between">
                      <span className="font-bold text-slate-700">PO Number:</span>
                      <span className="font-mono font-black text-slate-900">#{printingOrder.poNumber}</span>
                    </div>
                    <div className="px-2.5 py-1.5 flex items-center justify-between">
                      <span className="font-bold text-slate-700">Order Date:</span>
                      <span className="font-mono font-bold text-slate-900">{printingOrder.orderDate}</span>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* Vendor & Ship-To Grid */}
            <div className="print-keep-together avoid-break break-inside-avoid mb-5">
              <div className="grid grid-cols-2 gap-5">
              <div className="border border-slate-300 rounded p-4">
                <div className="text-xs font-bold uppercase tracking-wider text-slate-600 mb-1">
                  VENDOR / SUPPLIER
                </div>
                <div className="text-sm font-bold text-slate-900">{printingOrder.supplierName}</div>
                {printingOrder.supplierAddress && (
                  <div className="text-[13px] text-slate-700 mt-1">{printingOrder.supplierAddress}</div>
                )}
                <div className="text-[13px] text-slate-700 mt-1">
                  Email: {printingOrder.supplierEmail}
                </div>
                <div className="text-[13px] text-slate-700">
                  Phone: {printingOrder.supplierPhone}
                </div>
                {printingOrder.supplierTaxNo && (
                  <div className="text-[13px] text-slate-700">
                    Tax / VAT No: {printingOrder.supplierTaxNo}
                  </div>
                )}
              </div>

              <div className="border border-slate-300 rounded p-4">
                <div className="text-xs font-bold uppercase tracking-wider text-slate-600 mb-1">
                  SHIP TO / DESTINATION
                </div>
                <div className="text-sm font-bold text-slate-900">
                  {tenantCompanyName} - MAIN STOCK
                </div>
                <div className="text-[13px] text-slate-700 mt-1">{printingOrder.deliveryLocation}</div>
                <div className="text-[13px] text-slate-700 mt-1">
                  Delivery Due Date: <strong className="text-slate-900">{printingOrder.expectedDeliveryDate}</strong>
                </div>
                <div className="text-[13px] text-slate-700">
                  Payment Terms: <strong className="text-slate-900">{printingOrder.paymentTerms || 'Net 30'}</strong>
                </div>
              </div>
            </div>
            </div>

            {/* Line Items Table */}
            <div className="border border-slate-300 rounded overflow-hidden mb-6">
              <table className="w-full text-left text-[13px] border-collapse">
                <thead
                  className="font-bold border-b border-slate-300"
                  style={
                    poFormat.gridStyle === 'modern_corporate'
                      ? { backgroundColor: poFormat.accentColor || '#0f172a', color: '#ffffff' }
                      : { backgroundColor: '#f1f5f9', color: '#1e293b' }
                  }
                >
                  <tr>
                    <th className="py-2.5 px-3 w-10">{poFormat.colItemNoLabel || '#'}</th>
                    <th className="py-2.5 px-3">{poFormat.colDescriptionLabel || 'Item Code & Material Description'}</th>
                    <th className="py-2.5 px-3 w-20 text-center">{poFormat.colUnitLabel || 'Unit'}</th>
                    <th className="py-2.5 px-3 w-20 text-center">{poFormat.colQtyLabel || 'Qty'}</th>
                    <th className="py-2.5 px-3 w-28 text-right">{poFormat.colSecondaryLabel || 'Unit Price'}</th>
                    <th className="py-2.5 px-3 w-32 text-right">{poFormat.colRemarksLabel || 'Amount'} ({config.currencySymbol})</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {printingOrder.items.map((it, idx) => (
                    <tr key={idx}>
                      <td className="py-2.5 px-3 text-slate-500">{idx + 1}</td>
                      <td className="py-2.5 px-3 font-semibold">
                        {it.itemCode && <span className="font-mono text-slate-600 mr-2">[{it.itemCode}]</span>}
                        {it.itemName}
                      </td>
                      <td className="py-2.5 px-3 text-center text-slate-600">{it.unit}</td>
                      <td className="py-2.5 px-3 text-center font-bold">
                        {it.quantity}
                        {it.receivedQuantity !== undefined && it.receivedQuantity > 0 && (
                          <div className="text-[11px] text-emerald-700 font-semibold">
                            (Rec: {it.receivedQuantity})
                          </div>
                        )}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono">{formatNumber(it.unitPrice)}</td>
                      <td className="py-2.5 px-3 text-right font-mono font-bold">{formatNumber(it.lineTotal)}</td>
                    </tr>
                  ))}
                </tbody>
                <tfoot className="border-t border-slate-300 bg-slate-50 font-bold">
                  <tr>
                    <td colSpan={5} className="py-2 px-3 text-right text-slate-600">SUBTOTAL</td>
                    <td className="py-2 px-3 text-right font-mono tabular-nums">{config.currencySymbol} {formatNumber(printingOrder.subtotal)}</td>
                  </tr>
                  {printingOrder.discountAmount ? (
                    <tr>
                      <td colSpan={5} className="py-1 px-3 text-right text-slate-600">DISCOUNT</td>
                      <td className="py-1 px-3 text-right font-mono tabular-nums">- {config.currencySymbol} {formatNumber(printingOrder.discountAmount)}</td>
                    </tr>
                  ) : null}
                  {printingOrder.taxAmount ? (
                    <tr>
                      <td colSpan={5} className="py-1 px-3 text-right text-slate-600">
                        VAT / TAX ({printingOrder.taxRatePercent || 0}%)
                        {printingOrder.discountAmount ? (
                          <span className="text-[10px] font-normal text-slate-500 ml-1">
                            (on {config.currencySymbol} {formatNumber(printingOrder.taxableAmount ?? Math.max(0, printingOrder.subtotal - (printingOrder.discountAmount || 0)))})
                          </span>
                        ) : null}
                      </td>
                      <td className="py-1 px-3 text-right font-mono tabular-nums">{config.currencySymbol} {formatNumber(printingOrder.taxAmount)}</td>
                    </tr>
                  ) : null}
                  <tr className="border-t-2 border-slate-400 text-sm">
                    <td colSpan={5} className="py-2.5 px-3 text-right font-black text-slate-900">GRAND TOTAL</td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums font-black text-slate-900">{config.currencySymbol} {formatNumber(printingOrder.grandTotal)}</td>
                  </tr>
                </tfoot>
              </table>
            </div>

            {/* Special Instructions */}
            <div className="print-keep-together avoid-break break-inside-avoid border border-slate-200 rounded p-3 mb-5 text-xs text-slate-600">
              <strong className="text-slate-800">TERMS & SPECIAL CONDITIONS:</strong>
              <p className="mt-0.5">
                {printingOrder.notes ||
                  poFormat.termsAndConditionsText ||
                  'Goods must be supplied strictly in accordance with specified standards. Delivery note & test certificates must accompany all shipments.'}
              </p>
            </div>

            {/* Signatures + Form Ref Footer (Kept indivisible across page breaks) */}
            <div className="print-keep-together avoid-break break-inside-avoid">
            {(() => {
              const prepSigner = resolveSignerInfo(
                digitalSignatures,
                printingOrder.preparedBy || activeTemplate?.preparedBy,
                'prepared',
                offDigitalSignature,
                'Storekeeper'
              );
              const apprSigner = resolveSignerInfo(
                digitalSignatures,
                printingOrder.approvedBy || activeTemplate?.approvedBy,
                'approved',
                offDigitalSignature,
                'Authorized Manager'
              );
              return (
                <div className="grid grid-cols-3 gap-6 pt-6 border-t border-slate-300 text-center text-[13px]">
                  <div>
                    {prepSigner.signature ? (
                      <div className="h-14 border-b border-dashed border-slate-400 mb-2 flex items-end justify-center pb-1">
                        <img
                          src={prepSigner.signature.signatureDataUrl}
                          alt="Prepared Signature"
                          className="max-h-12 max-w-[140px] object-contain mix-blend-multiply"
                        />
                      </div>
                    ) : (
                      <div className="h-16 border-b border-dashed border-slate-400 mb-2 flex items-end justify-center pb-1 text-slate-500 text-xs italic">
                        Hand Signature &amp; Date
                      </div>
                    )}
                    <div className="font-bold text-slate-900">{prepSigner.displayName || printingOrder.preparedBy}</div>
                    <div className="font-bold text-slate-800 text-xs">{poFormat.signPreparedLabel || 'Prepared By'}</div>
                    <div className="text-xs text-slate-600">Central Warehouse Store</div>
                  </div>

                  <div>
                    {apprSigner.signature ? (
                      <div className="h-14 border-b border-dashed border-slate-400 mb-2 flex items-end justify-center pb-1">
                        <img
                          src={apprSigner.signature.signatureDataUrl}
                          alt="Approved Signature"
                          className="max-h-12 max-w-[140px] object-contain mix-blend-multiply"
                        />
                      </div>
                    ) : (
                      <div className="h-16 border-b border-dashed border-slate-400 mb-2 flex items-end justify-center pb-1 text-slate-500 text-xs italic">
                        Hand Signature &amp; Stamp
                      </div>
                    )}
                    <div className="font-bold text-slate-900">{apprSigner.displayName || 'Authorized Manager'}</div>
                    <div className="font-bold text-slate-800 text-xs">{poFormat.signApprovedLabel || 'Approved By'}</div>
                    <div className="text-xs text-slate-600">Procurement / Project Director</div>
                  </div>

                  <div>
                    <div className="h-16 border-b border-dashed border-slate-400 mb-2 flex items-end justify-center pb-1 text-slate-500 text-xs italic">
                      Sign &amp; Date
                    </div>
                    <div className="text-xs font-medium text-slate-700 mb-0.5">Name: _______________________</div>
                    <div className="font-bold text-slate-800 text-xs">{poFormat.signThirdLabel || 'Supplier Acknowledgment'}</div>
                    <div className="text-xs text-slate-600">Stamp &amp; Delivery Acceptance</div>
                  </div>
                </div>
              );
            })()}

            <div className="mt-5 pt-2.5 border-t border-slate-200 flex items-center justify-between text-[11px] text-slate-600 font-mono">
              <span>Form Ref: {poFormat.formRefCode || 'PROC-PO-STD-001'}</span>
              <span>Generated via {config.systemName || 'ApexStox Stock & Site Management System'}</span>
            </div>
            </div>
          </div>
        )}
      </div>

      {/* ------------------ MODAL: PRINTABLE GRN VOUCHER ------------------ */}
      {printingGrnBatch && (
        <PrintableDocumentModal
          isOpen={!!printingGrnBatch}
          onClose={() => setPrintingGrnBatch(null)}
          formatGroupOverride="RECEIPT_RETURN_FOC"
          title="GOODS RECEIPT NOTE (GRN) - INBOUND DELIVERY VOUCHER"
          documentNumber={printingGrnBatch.grn.grnNumber}
          documentDate={printingGrnBatch.grn.receiptDate}
          recipientLabel="SUPPLIER & PO REFERENCE"
          recipientName={`${printingGrnBatch.po.supplierName} (PO: ${printingOrder?.poNumber || printingGrnBatch.po.poNumber})`}
          recipientSubDetails={`Delivery Note / Invoice: ${printingGrnBatch.grn.deliveryNoteNo || 'N/A'} | Received By: ${printingGrnBatch.grn.receivedBy}`}
          notes={printingGrnBatch.grn.notes || `Official Goods Receipt Note credited to Central Main Stock against Purchase Order ${printingGrnBatch.po.poNumber}.`}
          items={printingGrnBatch.grn.itemsReceived.map((it) => ({
            itemCode: it.itemCode,
            itemName: it.itemName,
            category: 'Inbound GRN',
            quantity: it.quantityReceived,
            unit: it.unit,
            remarks: `PO: ${printingGrnBatch.po.poNumber}`,
          }))}
        />
      )}

      {/* ------------------ MODAL: SUPPLIER RETURN (CREATE/EDIT) ------------------ */}
      {showReturnModal && (
        <SupplierReturnModal
          isOpen={showReturnModal}
          editingReturn={editingReturn}
          onClose={() => {
            setShowReturnModal(false);
            setEditingReturn(null);
          }}
          onSuccess={(msg) => showToast(msg)}
        />
      )}

      {/* ------------------ MODAL: PRINT / VIEW DEBIT NOTE (RTV) ------------------ */}
      {selectedReturnForDebitNote && (
        <DebitNoteModal
          isOpen={!!selectedReturnForDebitNote}
          supplierReturn={selectedReturnForDebitNote}
          onClose={() => setSelectedReturnForDebitNote(null)}
        />
      )}

      {/* ------------------ MODAL: SETTLE SUPPLIER RETURN ------------------ */}
      {settlingReturn && (
        <SettleReturnModal
          isOpen={!!settlingReturn}
          supplierReturn={settlingReturn}
          onClose={() => setSettlingReturn(null)}
          onSuccess={(msg) => showToast(msg)}
        />
      )}

      {/* Confirmation Modal */}
      <ConfirmModal
        isOpen={confirmModal.isOpen}
        title={confirmModal.title}
        message={confirmModal.message}
        isDestructive={confirmModal.isDestructive ?? true}
        onConfirm={confirmModal.onConfirm}
        onClose={() => setConfirmModal((prev) => ({ ...prev, isOpen: false }))}
      />
    </div>
  );
};
