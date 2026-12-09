import React, { useState, useRef } from 'react';
import {
  PackagePlus,
  Building,
  UserPlus,
  Users2,
  Plus,
  Search,
  CheckCircle2,
  Shield,
  MapPin,
  Phone,
  Lock,
  Eye,
  EyeOff,
  AlertTriangle,
  Edit2,
  Trash2,
  X,
  RotateCcw,
  Link2,
  Copy,
  IdCard,
  UserCheck,
  Database,
  Layers,
  ChevronRight,
  Warehouse,
  Target,
  Briefcase,
  Handshake,
  ScanLine,
  Printer,
  ArrowRightLeft,
  Clock,
  History,
  GitBranch,
  CornerDownRight,
  ArrowDown,
  ArrowRight,
  Calendar,
  Download,
  Upload,
  FileSpreadsheet,
  FileCheck,
  RefreshCw,
} from 'lucide-react';
import { useStock } from '../../context/StockContext';
import {
  UserRole,
  Item,
  ExcelItemRow,
  Site,
  User as UserType,
  Team,
  TeamMember,
  Client,
  isSuperAdmin,
  isCentralOrAllSiteAdmin,
  normalizeRole,
  isUserAllSites,
  getUserAssignedSiteIds,
  getUserSupervisedSites,
  isUserAssignedToSite,
  isGenericSuperAdminName,
  stripSuperAdminSuffix,
  computePlatformPricingMetrics,
  getTenantBranchQuotaSummary,
  isSubSite,
  isRegionalSiteBranch,
  getParentSite,
  getChildSubSites,
  sortSitesHierarchically,
  formatSiteHierarchyLabel,
  isPlaceholderSupervisorName,
} from '../../types';
import { formatDate, formatNumber } from '../../utils/exportUtils';
import {
  downloadSampleExcelTemplate,
  parseExcelItemsFile,
} from '../../utils/excelItemUtils';
import {
  isMachineryItem,
  isSerializedAssetItem,
  defaultIsSerializedForCategory,
  STANDARD_MACHINERY_CATEGORIES,
  STANDARD_MACHINERY_UNITS,
} from '../../utils/itemTypeUtils';
import {
  getAllowedItemCategoriesForIndustry,
  getAllowedClientCategoriesForIndustry,
} from '../../config/industryProfiles';
import {
  SRI_LANKA_CLIENT_PRESETS,
  detectClientPresetFromName,
  getClientItemCodeLabel,
} from '../../utils/focReconciliationUtils';
import { ConfirmModal } from '../common/ConfirmModal';
import { BarcodeScannerModal } from '../common/BarcodeScannerModal';
import { enforceCountryPhoneInput, detectActivePhoneCountry, analyzeCountryPhone } from '../../utils/phoneCountryUtils';
import { PhoneCountryBadge } from '../common/PhoneCountryBadge';
import { BarcodeLabelModal } from '../common/BarcodeLabelModal';
import { ItemImageUploader } from '../common/ItemImageUploader';
import { generateUniqueBarcode, generateNextSequentialItemCode } from '../../utils/barcodeUtils';
import { TeamTransferAndDetailsModal } from '../common/TeamTransferAndDetailsModal';
import {
  canUserTransferTeamAtCurrentSite,
  extractBaseTeamName,
  getTemporaryAssignmentBadgeLabel,
  getTeamCompleteAssignmentHistory,
  getTeamInitialBaseSite,
  isTeamAwayFromInitialBase,
} from '../../utils/teamAssignmentUtils';
import { UserSiteHistoryModal, UserSiteHistoryTable } from '../common/UserSiteHistoryModal';
import {
  buildUserSiteChangePreview,
  formatAssignmentDuration,
  getSiteCompleteSupervisorHistory,
  getTodayLocalDateInputValue,
  getUserCompleteSiteAssignmentHistory,
  resolveEffectiveAssignmentIso,
} from '../../utils/userAssignmentUtils';
import { TablePaginationBar, usePagination, DEFAULT_PAGE_SIZE } from '../common/TablePaginationBar';
import { SplitActionButton } from '../common/SplitActionButton';
import { RibbonButton } from '../common/RibbonButton';
import { deleteImageAssetFromR2 } from '../../utils/r2AssetUploader';
import { SiteMapLocationPickerField } from '../common/GoogleMapLocationPicker';
import { BranchMapViewerModal } from '../common/BranchMapViewerModal';
import { hasSiteMapCoordinates, isValidCoordinatePair } from '../../utils/googleMapsUtils';

interface MasterRegistrationsViewProps {
  initialTab?: 'items' | 'sites' | 'users' | 'teams' | 'clients';
}

export const MasterRegistrationsView: React.FC<MasterRegistrationsViewProps> = ({ initialTab = 'items' }) => {
  const {
    config,
    currentUser,
    actorDisplayName,
    activeIndustryType,
    activeIndustryProfile,
    activeSites,
    activeUsers,
    activeItems,
    teams,
    activeTeams,
    activeProjects,
    projects,
    projectTypes,
    activeProjectTypes,
    addSite,
    addUser,
    addItem,
    bulkImportItems,
    addTeam,
    updateSite,
    updateUser,
    updateItem,
    updateTeam,
    softDeleteItem,
    softDeleteSite,
    softDeleteUser,
    softDeleteTeam,
    restoreTeam,
    permanentlyDeleteUser,
    bulkSoftDeleteItems,
    bulkSoftDeleteSites,
    bulkSoftDeleteUsers,
    bulkSoftDeleteTeams,
    clearAllItems,
    clearAllSites,
    clearAllUsers,
    clearAllTeams,
    getMainWarehouseStock,
    getSiteStockLockStatus,
    getItemFlowLockStatus,
    getTeamInHandStock,
    getTeamSiteInHandStock,
    transferTeamToSite,
    returnTeamToInitialSite,
    promoteTeamAssignmentToPermanent,
    teamIssues,
    projectUsages,
    teamReturns,
    activeClients,
    clients,
    addClient,
    updateClient,
    deleteClient,
    clientFreeIssues,
    setCurrentUser,
    currentTenant,
    platformPricing,
    getWorkspaceLoginUrl,
    isSriLankaTenant,
  } = useStock();

  const pricingMetrics = computePlatformPricingMetrics(platformPricing);
  const branchQuota = getTenantBranchQuotaSummary(currentTenant, activeSites, platformPricing);

  const isCentralAdmin = isSuperAdmin(currentUser.role) || currentUser.username === 'admin';

  const [activeTab, setActiveTab] = useState<'items' | 'sites' | 'users' | 'teams' | 'clients'>(initialTab);
  const unsavedCreateItemImagesRef = React.useRef<Set<string>>(new Set());
  const unsavedEditItemImagesRef = React.useRef<Set<string>>(new Set());

  const discardUnsavedItemImages = (ref: React.MutableRefObject<Set<string>>, keepUrl?: string) => {
    const activeTenantId = currentTenant?.id || 'tenant-apex-main';
    ref.current.forEach((url) => {
      if (url && url !== keepUrl) {
        void deleteImageAssetFromR2(url, activeTenantId);
      }
    });
    ref.current.clear();
  };

  React.useEffect(() => {
    return () => {
      discardUnsavedItemImages(unsavedCreateItemImagesRef);
      discardUnsavedItemImages(unsavedEditItemImagesRef);
    };
  }, []);

  const handleCloseEditItemModal = () => {
    discardUnsavedItemImages(unsavedEditItemImagesRef);
    setEditingItem(null);
  };

  React.useEffect(() => {
    if (initialTab) {
      setActiveTab(initialTab);
    }
  }, [initialTab]);

  const [successToast, setSuccessToast] = useState<string | null>(null);
  const [toastTone, setToastTone] = useState<'success' | 'warning'>('success');

  // Reusable in-app confirmation modal state
  const [confirmState, setConfirmState] = useState<{
    isOpen: boolean;
    title: string;
    message: string;
    confirmLabel?: string;
    onConfirm: () => void;
  }>({
    isOpen: false,
    title: '',
    message: '',
    onConfirm: () => {},
  });

  const closeConfirm = () => {
    setConfirmState((prev) => ({ ...prev, isOpen: false }));
  };

  // Checkbox selections for Bulk Delete
  const [selectedItemIds, setSelectedItemIds] = useState<string[]>([]);
  const [selectedSiteIds, setSelectedSiteIds] = useState<string[]>([]);
  const [selectedUserIds, setSelectedUserIds] = useState<string[]>([]);
  const [selectedTeamIds, setSelectedTeamIds] = useState<string[]>([]);

  // Edit Modals State
  const [editingItem, setEditingItem] = useState<
    (Omit<Item, 'unitPrice' | 'lowStockThreshold'> & {
      unitPrice: number | '';
      lowStockThreshold: number | '';
    }) | null
  >(null);
  const [editingSite, setEditingSite] = useState<Site | null>(null);
  const [editingSiteUserIds, setEditingSiteUserIds] = useState<string[]>([]);
  const [editingUser, setEditingUser] = useState<UserType | null>(null);
  const [editSiteEffectiveDate, setEditSiteEffectiveDate] = useState<string>(() => getTodayLocalDateInputValue());
  const [editUserEffectiveDate, setEditUserEffectiveDate] = useState<string>(() => getTodayLocalDateInputValue());
  const [historyModalState, setHistoryModalState] = useState<
    | { mode: 'user'; userId: string }
    | { mode: 'site'; siteId: string }
    | null
  >(null);
  const [editingTeam, setEditingTeam] = useState<Team | null>(null);
  const [teamModalState, setTeamModalState] = useState<{
    teamId: string;
    tab: 'details' | 'transfer';
  } | null>(null);

  const showToast = (msg: string, tone: 'success' | 'warning' = 'success') => {
    setToastTone(tone);
    setSuccessToast(msg);
    setTimeout(() => setSuccessToast(null), tone === 'warning' ? 5200 : 3500);
  };

  // --- ITEM FORM STATE ---
  const [itemClassification, setItemClassification] = useState<'Material' | 'Machinery'>('Material');
  const [itemCode, setItemCode] = useState(() => generateNextSequentialItemCode(activeItems, 'Material'));
  const [itemClientCode, setItemClientCode] = useState('');
  const [itemBarcode, setItemBarcode] = useState('');

  // Keep itemCode auto-populated if empty or when items list updates
  React.useEffect(() => {
    if (!itemCode.trim() || itemCode.startsWith('ITM-') || itemCode.startsWith('MCH-')) {
      setItemCode(generateNextSequentialItemCode(activeItems, itemClassification));
    }
  }, [activeItems.length, itemClassification]);
  const allowedItemCategories = React.useMemo(
    () => getAllowedItemCategoriesForIndustry(activeIndustryType),
    [activeIndustryType]
  );
  const defaultIndustryMaterialCategory =
    allowedItemCategories.primary[0] || allowedItemCategories.general[0] || 'General Stock & Consumables';

  const [itemName, setItemName] = useState('');
  const [itemCategory, setItemCategory] = useState(defaultIndustryMaterialCategory);
  React.useEffect(() => {
    if (itemClassification === 'Material' && !itemName.trim()) {
      setItemCategory(defaultIndustryMaterialCategory);
    }
  }, [defaultIndustryMaterialCategory, itemClassification]);
  const [itemUnit, setItemUnit] = useState('pcs');
  const [customUnit, setCustomUnit] = useState('');
  const [itemPrice, setItemPrice] = useState<number | ''>(25.0);
  const [itemThreshold, setItemThreshold] = useState<number | ''>(config.defaultLowStockThreshold);
  const [initialReceivedQty, setInitialReceivedQty] = useState<number | ''>('');
  const [itemIsSerialized, setItemIsSerialized] = useState<boolean>(false);
  const [itemImageUrl, setItemImageUrl] = useState<string | undefined>(undefined);
  const [itemImageSizeKb, setItemImageSizeKb] = useState<number | undefined>(undefined);
  const [reservedProjectId, setReservedProjectId] = useState<string>('none');
  const [projectSearchQuery, setProjectSearchQuery] = useState('');
  const [editProjectSearchQuery, setEditProjectSearchQuery] = useState('');
  const [itemReservationFilter, setItemReservationFilter] = useState<'all' | 'general' | 'reserved'>('all');
  const [barcodeScanTarget, setBarcodeScanTarget] = useState<'create' | 'edit' | null>(null);
  const [labelPrintItems, setLabelPrintItems] = useState<Item[] | null>(null);

  // --- BULK CSV / EXCEL IMPORT STATE (ITEMS & MACHINERY) ---
  const itemCsvInputRef = useRef<HTMLInputElement>(null);
  const [isItemCsvDragging, setIsItemCsvDragging] = useState(false);
  const [isParsingItemCsv, setIsParsingItemCsv] = useState(false);
  const [itemCsvModalOpen, setItemCsvModalOpen] = useState(false);
  const [itemImportMode, setItemImportMode] = useState<'sync' | 'append' | 'replace'>('sync');
  const [parsedItemCsvPreview, setParsedItemCsvPreview] = useState<{
    rows: ExcelItemRow[];
    errors: string[];
    warnings: string[];
    fileName: string;
  } | null>(null);

  const handleItemCsvFileProcess = async (file: File) => {
    if (!file.name.match(/\.(csv|xlsx|xls)$/i)) {
      showToast('Please upload a valid .csv, .xlsx, or .xls file using the Sample CSV format.', 'warning');
      return;
    }

    setIsParsingItemCsv(true);
    const result = await parseExcelItemsFile(file);
    setIsParsingItemCsv(false);

    if (result.errors.length > 0 && result.rows.length === 0) {
      showToast(result.errors[0], 'warning');
      return;
    }

    setParsedItemCsvPreview({
      rows: result.rows,
      errors: result.errors,
      warnings: result.warnings,
      fileName: file.name,
    });
    setItemCsvModalOpen(true);
  };

  const handleItemCsvDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsItemCsvDragging(false);
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      handleItemCsvFileProcess(e.dataTransfer.files[0]);
    }
  };

  const handleCommitItemCsvImport = () => {
    if (!parsedItemCsvPreview || parsedItemCsvPreview.rows.length === 0) return;

    const result = bulkImportItems(parsedItemCsvPreview.rows, itemImportMode);
    const machineryCount = parsedItemCsvPreview.rows.filter((r) => r.itemType === 'Machinery').length;
    const materialCount = parsedItemCsvPreview.rows.length - machineryCount;

    showToast(
      `Bulk Import Completed! Added: ${result.added}, Updated: ${result.updated}, Skipped: ${result.skipped} (${materialCount} Material, ${machineryCount} Machinery).`,
      'success'
    );

    setItemCsvModalOpen(false);
    setParsedItemCsvPreview(null);
    if (itemCsvInputRef.current) itemCsvInputRef.current.value = '';
  };

  // --- DYNAMIC MACHINERY CATEGORIES STATE (ADMIN) ---
  const [customMachineryCategories, setCustomMachineryCategories] = useState<string[]>(() => {
    try {
      const saved = localStorage.getItem('custom_machinery_categories');
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  const [showAddCategoryModal, setShowAddCategoryModal] = useState(false);
  const [newCustomCategoryName, setNewCustomCategoryName] = useState('');

  const allMachineryCategories = Array.from(
    new Set([
      ...STANDARD_MACHINERY_CATEGORIES,
      ...customMachineryCategories,
      ...activeItems
        .filter((i) => isMachineryItem(i) && i.category)
        .map((i) => i.category.trim()),
    ])
  );

  const handleAddCustomMachineryCategory = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newCustomCategoryName.trim();
    if (!trimmed) return;

    if (allMachineryCategories.some((c) => c.toLowerCase() === trimmed.toLowerCase())) {
      showToast(`Category "${trimmed}" already exists in the list.`);
      setItemCategory(trimmed);
      setNewCustomCategoryName('');
      setShowAddCategoryModal(false);
      return;
    }

    const updated = [...customMachineryCategories, trimmed];
    setCustomMachineryCategories(updated);
    try {
      localStorage.setItem('custom_machinery_categories', JSON.stringify(updated));
    } catch (err) {
      console.error(err);
    }
    setItemCategory(trimmed);
    showToast(`New Machinery Category "${trimmed}" created & selected!`);
    setNewCustomCategoryName('');
    setShowAddCategoryModal(false);
  };

  const handleRemoveCustomMachineryCategory = (catToRemove: string) => {
    const updated = customMachineryCategories.filter((c) => c !== catToRemove);
    setCustomMachineryCategories(updated);
    try {
      localStorage.setItem('custom_machinery_categories', JSON.stringify(updated));
    } catch (err) {
      console.error(err);
    }
    if (itemCategory === catToRemove) {
      setItemCategory(STANDARD_MACHINERY_CATEGORIES[0] || 'Excavator');
    }
    showToast(`Category "${catToRemove}" removed.`);
  };

  // --- DYNAMIC MATERIAL CATEGORIES STATE (+ ADD NEW) ---
  const [customMaterialCategories, setCustomMaterialCategories] = useState<string[]>(() => {
    try {
      const saved = localStorage.getItem('custom_material_categories');
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  const [showAddMaterialCategoryModal, setShowAddMaterialCategoryModal] = useState(false);
  const [newCustomMaterialCategoryName, setNewCustomMaterialCategoryName] = useState('');
  const [showEditItemAddCategory, setShowEditItemAddCategory] = useState(false);
  const [editItemCustomCategoryName, setEditItemCustomCategoryName] = useState('');

  const customAndCatalogMaterialCategories = Array.from(
    new Set([
      ...customMaterialCategories,
      ...activeItems
        .filter((i) => !isMachineryItem(i) && i.category)
        .map((i) => i.category.trim()),
    ])
  ).filter(
    (c) =>
      c &&
      !allowedItemCategories.all.some((std) => std.toLowerCase() === c.toLowerCase()) &&
      !STANDARD_MACHINERY_CATEGORIES.some((m) => m.toLowerCase() === c.toLowerCase())
  );

  const allMaterialCategories = Array.from(
    new Set([...allowedItemCategories.all, ...customAndCatalogMaterialCategories])
  );

  const handleAddCustomMaterialCategory = (e: React.FormEvent, targetMode: 'create' | 'edit' = 'create') => {
    e.preventDefault();
    const rawName = targetMode === 'edit' ? editItemCustomCategoryName : newCustomMaterialCategoryName;
    const trimmed = rawName.trim();
    if (!trimmed) return;

    const existingMatch = allMaterialCategories.find((c) => c.toLowerCase() === trimmed.toLowerCase());
    if (existingMatch) {
      if (targetMode === 'edit' && editingItem) {
        setEditingItem({ ...editingItem, category: existingMatch });
        setEditItemCustomCategoryName('');
        setShowEditItemAddCategory(false);
      } else {
        setItemCategory(existingMatch);
        setNewCustomMaterialCategoryName('');
        setShowAddMaterialCategoryModal(false);
      }
      showToast(`Category "${existingMatch}" already exists and has been selected.`);
      return;
    }

    const updated = [...customMaterialCategories, trimmed];
    setCustomMaterialCategories(updated);
    try {
      localStorage.setItem('custom_material_categories', JSON.stringify(updated));
    } catch (err) {
      console.error(err);
    }

    if (targetMode === 'edit' && editingItem) {
      setEditingItem({ ...editingItem, category: trimmed });
      setEditItemCustomCategoryName('');
      setShowEditItemAddCategory(false);
    } else {
      setItemCategory(trimmed);
      setNewCustomMaterialCategoryName('');
      setShowAddMaterialCategoryModal(false);
    }
    showToast(`New Category "${trimmed}" added & selected!`);
  };

  const handleRemoveCustomMaterialCategory = (catToRemove: string) => {
    const updated = customMaterialCategories.filter((c) => c !== catToRemove);
    setCustomMaterialCategories(updated);
    try {
      localStorage.setItem('custom_material_categories', JSON.stringify(updated));
    } catch (err) {
      console.error(err);
    }
    if (itemCategory === catToRemove) {
      setItemCategory(defaultIndustryMaterialCategory);
    }
    showToast(`Custom Category "${catToRemove}" removed.`);
  };

  const handleCreateItem = (e: React.FormEvent) => {
    e.preventDefault();
    if (!itemCode.trim() || !itemName.trim()) return;

    const upperCode = itemCode.trim().toUpperCase();
    if (activeItems.some((i) => i.itemCode.toUpperCase() === upperCode)) {
      showToast(`Item code "${upperCode}" already exists in the catalog. Please use a unique item code.`, 'warning');
      return;
    }

    const finalUnit = itemUnit === 'custom' ? customUnit.trim() || 'units' : itemUnit;
    const openingQty = itemIsSerialized ? 0 : (initialReceivedQty ? Number(initialReceivedQty) : 0);

    addItem(
      {
        itemCode: upperCode,
        clientItemCode: itemClientCode.trim() ? itemClientCode.trim().toUpperCase() : undefined,
        barcode: itemBarcode.trim() || undefined,
        itemName: itemName.trim(),
        category: itemCategory.trim(),
        itemType: itemClassification,
        unit: finalUnit,
        unitPrice: Number(itemPrice) || 0,
        lowStockThreshold: Number(itemThreshold) || config.defaultLowStockThreshold,
        imageUrl: itemImageUrl,
        imageSizeKb: itemImageSizeKb,
        isSerialized: itemIsSerialized,
      },
      openingQty
    );

    discardUnsavedItemImages(unsavedCreateItemImagesRef, itemImageUrl);
    showToast(
      itemIsSerialized
        ? `Master Item ${upperCode} registered (Serialized — record Serial Numbers during GRN / Inbound Receiving).`
        : `Master Item ${upperCode} registered successfully!`
    );
    setItemCode(generateNextSequentialItemCode([...activeItems, { itemCode: upperCode, itemType: itemClassification }], itemClassification));
    setItemClientCode('');
    setItemBarcode('');
    setItemName('');
    setInitialReceivedQty('');
    setItemImageUrl(undefined);
    setItemImageSizeKb(undefined);
    setReservedProjectId('none');
  };

  // --- SITE FORM STATE ---
  const [siteTier, setSiteTier] = useState<'regional' | 'subsite'>('regional');
  const [parentSiteId, setParentSiteId] = useState('');
  const [siteName, setSiteName] = useState('');
  const [siteSupervisor, setSiteSupervisor] = useState('');
  const [siteSupervisorUserId, setSiteSupervisorUserId] = useState('');
  const [newSiteAssignedUserIds, setNewSiteAssignedUserIds] = useState<string[]>([]);
  const [isCustomAddSupervisor, setIsCustomAddSupervisor] = useState(false);
  const [isCustomEditSupervisor, setIsCustomEditSupervisor] = useState(false);
  const [siteLocation, setSiteLocation] = useState('');
  const [siteLatitude, setSiteLatitude] = useState<number | undefined>(undefined);
  const [siteLongitude, setSiteLongitude] = useState<number | undefined>(undefined);
  const [siteMapUrl, setSiteMapUrl] = useState('');
  const [sitePlaceId, setSitePlaceId] = useState<string | undefined>(undefined);
  const [sitePhone, setSitePhone] = useState('');
  const [siteStoresContactPerson, setSiteStoresContactPerson] = useState('');
  const [siteStoresContactPhone, setSiteStoresContactPhone] = useState('');
  const [siteQuotaError, setSiteQuotaError] = useState<string | null>(null);
  const [mapViewerSite, setMapViewerSite] = useState<Site | null>(null);
  const [showAllSitesMapModal, setShowAllSitesMapModal] = useState(false);

  const regionalBranches = activeSites.filter((s) => isRegionalSiteBranch(s));
  const hierarchicalSites = sortSitesHierarchically(activeSites);

  const handleOpenExtraSiteUpgradeModal = () => {
    const targetExtraSlots = Math.max(1, branchQuota.extraSiteSlots + 1);
    window.dispatchEvent(
      new CustomEvent('open-subscription-modal', {
        detail: { initialExtraSiteSlots: targetExtraSlots },
      })
    );
  };

  const handleCreateSite = (e: React.FormEvent) => {
    e.preventDefault();
    if (!siteName.trim()) return;
    setSiteQuotaError(null);

    if (siteTier === 'subsite' && !parentSiteId) {
      showToast('Please select a Parent Regional Site Branch for this Sub-Site Branch.');
      return;
    }

    if (!siteLocation.trim()) {
      showToast('Please enter the Geographic Location / Address for this branch.', 'warning');
      return;
    }

    if (!isValidCoordinatePair(siteLatitude, siteLongitude) || !siteMapUrl.trim()) {
      showToast(
        'Google Maps location pin is mandatory! GPS හරහා හරියටම ස්ථානය නොමැති නම් ආසන්නතම ස්ථානය Google Map මත Pin කරන්න.',
        'warning'
      );
      return;
    }

    const parentBranchObj =
      siteTier === 'subsite' ? regionalBranches.find((r) => r.id === parentSiteId) : undefined;

    const customSupName = isCustomAddSupervisor ? siteSupervisor.trim() : '';
    const autoCreatedNotice =
      customSupName &&
      !isPlaceholderSupervisorName(customSupName) &&
      !activeUsers.some((u) => u.fullName.trim().toLowerCase() === customSupName.toLowerCase());

    try {
      addSite(
        {
          name: siteName.trim(),
          supervisorName: siteSupervisor.trim() || 'Assigned Supervisor',
          supervisorUserId: isCustomAddSupervisor ? '' : siteSupervisorUserId,
          location: siteLocation.trim(),
          latitude: siteLatitude,
          longitude: siteLongitude,
          mapUrl: siteMapUrl.trim(),
          placeId: sitePlaceId,
          contactNumber: sitePhone.trim() || '+1 (555) 000-0000',
          storesContactPerson: siteStoresContactPerson.trim() || undefined,
          storesContactPhone: siteStoresContactPhone.trim() || undefined,
          isMainWarehouse: false,
          parentSiteId: siteTier === 'subsite' ? parentSiteId : undefined,
          parentSiteName: parentBranchObj?.name,
        },
        newSiteAssignedUserIds
      );

      showToast(
        autoCreatedNotice
          ? `Site Branch "${siteName}" registered & custom supervisor "${customSupName}" auto-created as a Branch Admin System User (editable under System Users)!`
          : siteTier === 'subsite' && parentBranchObj
          ? `Sub-Site Branch "${siteName}" registered under "${parentBranchObj.name}" & synced!`
          : `Site Branch "${siteName}" added & synced with assigned user account(s)!`
      );
      setSiteTier('regional');
      setParentSiteId('');
      setSiteName('');
      setSiteSupervisor('');
      setSiteSupervisorUserId('');
      setNewSiteAssignedUserIds([]);
      setIsCustomAddSupervisor(false);
      setSiteLocation('');
      setSiteLatitude(undefined);
      setSiteLongitude(undefined);
      setSiteMapUrl('');
      setSitePlaceId(undefined);
      setSitePhone('');
      setSiteStoresContactPerson('');
      setSiteStoresContactPhone('');
    } catch (err: any) {
      const msg = String(err?.message || '');
      if (msg.startsWith('BRANCH_QUOTA_REACHED:')) {
        const cleanMsg = msg.replace('BRANCH_QUOTA_REACHED:', '').trim();
        setSiteQuotaError(cleanMsg);
        showToast(cleanMsg);
      } else if (msg.startsWith('INVALID_PARENT_SITE:')) {
        showToast(msg.replace('INVALID_PARENT_SITE:', '').trim());
      } else {
        showToast(msg || 'Could not register site branch.');
      }
    }
  };

  // --- USER FORM STATE (Supports All Sites, Single Site, or Multiple Sites) ---
  const defaultInitialBranchId =
    activeSites.find((s) => !s.isMainWarehouse)?.id || activeSites[0]?.id || '';
  const [username, setUsername] = useState('');
  const [userEmail, setUserEmail] = useState('');
  const [fullName, setFullName] = useState('');
  const [userSiteScope, setUserSiteScope] = useState<'all' | 'specific'>('specific');
  const [userSelectedSiteIds, setUserSelectedSiteIds] = useState<string[]>(
    defaultInitialBranchId ? [defaultInitialBranchId] : []
  );
  const [userRole, setUserRole] = useState<UserRole>('Branch Admin');
  const [password, setPassword] = useState('pass123');
  const [showPassword, setShowPassword] = useState(false);
  const [showEditUserPassword, setShowEditUserPassword] = useState(false);

  const toggleCreateUserSite = (targetSiteId: string) => {
    setUserSelectedSiteIds((prev) =>
      prev.includes(targetSiteId)
        ? prev.filter((id) => id !== targetSiteId)
        : [...prev, targetSiteId]
    );
  };

  const handleCreateUser = (e: React.FormEvent) => {
    e.preventDefault();
    if (!username.trim() || !fullName.trim() || !password.trim()) return;

    const normalizedUsername = username.trim().toLowerCase();
    if (activeUsers.some((u) => u.username.toLowerCase() === normalizedUsername)) {
      showToast(`Username "${normalizedUsername}" is already registered. Please use another.`);
      return;
    }

    const normalizedEmail = userEmail.trim().toLowerCase();
    if (normalizedEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) {
      showToast('Please enter a valid Recovery / Work Email address or leave it blank.');
      return;
    }

    const isAllSitesSelected = userSiteScope === 'all' || isSuperAdmin(userRole);
    if (!isAllSitesSelected && userSelectedSiteIds.length === 0) {
      showToast('Please select at least one site branch or switch to "All Sites / Central HQ".');
      return;
    }

    const cleanFullName = stripSuperAdminSuffix(fullName);
    if (isSuperAdmin(userRole) && (!cleanFullName || cleanFullName.length < 2 || isGenericSuperAdminName(cleanFullName))) {
      showToast('Enter the person’s actual Full Name for Super Admin Central (generic names like "Super Admin" are blocked).');
      return;
    }

    const finalSiteIds = isAllSitesSelected ? ['all'] : userSelectedSiteIds;
    const finalPrimarySiteId = isAllSitesSelected ? 'all' : (userSelectedSiteIds[0] || 'unassigned');

    addUser({
      username: normalizedUsername,
      email: normalizedEmail || (normalizedUsername.includes('@') ? normalizedUsername : undefined),
      fullName: isSuperAdmin(userRole) ? cleanFullName : fullName.trim(),
      siteId: finalPrimarySiteId,
      siteIds: finalSiteIds,
      role: userRole,
      password: password.trim(),
    });

    const countMsg = isAllSitesSelected
      ? 'All Sites / Central HQ'
      : `${userSelectedSiteIds.length} assigned site(s)`;
    showToast(`User "${normalizedUsername}" created (${countMsg})!`);
    setUsername('');
    setUserEmail('');
    setFullName('');
    setPassword('pass123');
  };

  // --- TEAM FORM STATE ---
  const [teamName, setTeamName] = useState('');
  const [teamLeaderName, setTeamLeaderName] = useState('');
  const [teamLeaderIdNumber, setTeamLeaderIdNumber] = useState('');
  const [assignedSiteId, setAssignedSiteId] = useState(activeSites.find((s) => !s.isMainWarehouse)?.id || activeSites[0]?.id);
  const [teamProjectTypeId, setTeamProjectTypeId] = useState<string>('');
  const [contactPhone, setContactPhone] = useState('');
  const [crewSize, setCrewSize] = useState<number>(1);
  const [teamMembers, setTeamMembers] = useState<TeamMember[]>([]);

  // Team Member scratchpad inputs
  const [newMemberName, setNewMemberName] = useState('');
  const [newMemberIdNumber, setNewMemberIdNumber] = useState('');
  const [newMemberRole, setNewMemberRole] = useState('Technician');
  const [newMemberPhone, setNewMemberPhone] = useState('');

  const handleAddTeamMember = () => {
    if (!newMemberName.trim()) {
      showToast('Member Full Name is mandatory! Please enter the team member name.');
      return;
    }
    if (!newMemberIdNumber.trim()) {
      showToast('Member ID / NIC Number is mandatory! Please enter the ID or NIC number.');
      return;
    }
    if (!newMemberRole.trim()) {
      showToast('Member Role / Skill is mandatory! Please enter the member role (e.g. Technician).');
      return;
    }
    const memberPhoneCheck = analyzeCountryPhone(newMemberPhone, { required: true });
    if (!memberPhoneCheck.isValid) {
      showToast(
        memberPhoneCheck.error || 'Member Phone Number is mandatory! Please enter a valid phone number.'
      );
      return;
    }
    const newMember: TeamMember = {
      id: `tm-${Date.now()}-${Math.random().toString(36).substr(2, 4)}`,
      name: newMemberName.trim(),
      idNumber: newMemberIdNumber.trim(),
      role: newMemberRole.trim(),
      phone: newMemberPhone.trim(),
    };
    const updated = [...teamMembers, newMember];
    setTeamMembers(updated);
    setCrewSize(updated.length + 1); // 1 Team Leader + Members
    setNewMemberName('');
    setNewMemberIdNumber('');
    setNewMemberPhone('');
  };

  const handleRemoveTeamMember = (memberId: string) => {
    const updated = teamMembers.filter((m) => m.id !== memberId);
    setTeamMembers(updated);
    setCrewSize(updated.length + 1); // 1 Team Leader + Remaining Members
  };

  // Edit Team modal member scratchpad
  const [editMemberName, setEditMemberName] = useState('');
  const [editMemberIdNumber, setEditMemberIdNumber] = useState('');
  const [editMemberRole, setEditMemberRole] = useState('Technician');
  const [editMemberPhone, setEditMemberPhone] = useState('');

  const handleAddEditTeamMember = () => {
    if (!editingTeam) return;
    if (!editMemberName.trim()) {
      showToast('Member Full Name is mandatory! Please enter the team member name.');
      return;
    }
    if (!editMemberIdNumber.trim()) {
      showToast('Member ID / NIC Number is mandatory! Please enter the ID or NIC number.');
      return;
    }
    if (!editMemberRole.trim()) {
      showToast('Member Role / Skill is mandatory! Please enter the member role.');
      return;
    }
    const memberPhoneCheck = analyzeCountryPhone(editMemberPhone, { required: true });
    if (!memberPhoneCheck.isValid) {
      showToast(
        memberPhoneCheck.error || 'Member Phone Number is mandatory! Please enter a valid phone number.'
      );
      return;
    }
    const newMember: TeamMember = {
      id: `tm-${Date.now()}-${Math.random().toString(36).substr(2, 4)}`,
      name: editMemberName.trim(),
      idNumber: editMemberIdNumber.trim(),
      role: editMemberRole.trim(),
      phone: editMemberPhone.trim(),
    };
    const currentMembers = editingTeam.members || [];
    const updated = [...currentMembers, newMember];
    setEditingTeam({
      ...editingTeam,
      members: updated,
      crewSize: updated.length + 1,
    });
    setEditMemberName('');
    setEditMemberIdNumber('');
    setEditMemberPhone('');
  };

  const handleRemoveEditTeamMember = (memberId: string) => {
    if (!editingTeam) return;
    const currentMembers = editingTeam.members || [];
    const updated = currentMembers.filter((m) => m.id !== memberId);
    setEditingTeam({
      ...editingTeam,
      members: updated,
      crewSize: updated.length + 1,
    });
  };

  const handleCreateTeam = (e: React.FormEvent) => {
    e.preventDefault();
    if (!isCentralAdmin) {
      showToast('Teams registration is restricted to Main Admin (Super Admin Central).');
      return;
    }
    const trimmedName = teamName.trim();
    const trimmedContactPhone = contactPhone.trim();
    const trimmedLeader = teamLeaderName.trim();
    const trimmedLeaderId = teamLeaderIdNumber.trim();

    if (!trimmedName) {
      showToast('Team / Squad Name is mandatory!');
      return;
    }

    const phoneCheck = analyzeCountryPhone(trimmedContactPhone, { required: true });
    if (!phoneCheck.isValid) {
      showToast(phoneCheck.error || 'Team Contact Number is mandatory! Please enter a valid phone number.');
      return;
    }

    if (!trimmedLeader) {
      showToast('Team Leader Name is mandatory!');
      return;
    }

    if (!trimmedLeaderId) {
      showToast('Leader NIC / Worker ID is mandatory! Please enter the Team Leader NIC or Worker ID.');
      return;
    }

    const resolvedSiteId = assignedSiteId || activeSites[0]?.id;
    if (!resolvedSiteId) {
      showToast('Assigned Site / Sub-Site Base is mandatory! Please select a site.');
      return;
    }

    if (!teamProjectTypeId) {
      showToast(
        'Project Section is mandatory! Please select the Project Section (e.g., New Connection, Cable, Civil) for this team.'
      );
      return;
    }

    if (newMemberName.trim() || newMemberIdNumber.trim() || newMemberPhone.trim()) {
      showToast(
        'You have entered unsaved Team Member details. Please complete all 4 member fields and click "+ Add", or clear them to register with Team Leader only.'
      );
      return;
    }

    const selectedSection = activeProjectTypes.find((pt) => pt.id === teamProjectTypeId);
    const normalizedName = trimmedName.toLowerCase();

    // 1. Block duplicate active team names
    const existingActiveTeam = activeTeams.find(
      (t) => t.teamName.trim().toLowerCase() === normalizedName
    );
    if (existingActiveTeam) {
      showToast(
        `Team name "${trimmedName}" is already registered as an active team. Please use a unique team name to protect material usage & stock ledger records.`
      );
      return;
    }

    const totalCrew = teamMembers.length + 1;

    // 2. Check if a deleted team with the same name exists in the Recycle Bin
    const deletedMatchingTeam = teams.find(
      (t) => t.isDeleted && t.teamName.trim().toLowerCase() === normalizedName
    );
    if (deletedMatchingTeam) {
      const hasHistory =
        teamIssues.some((iss) => iss.teamId === deletedMatchingTeam.id) ||
        projectUsages.some((u) => u.teamId === deletedMatchingTeam.id) ||
        teamReturns.some((ret) => ret.teamId === deletedMatchingTeam.id);

      setConfirmState({
        isOpen: true,
        title: `Team "${trimmedName}" Exists in Recycle Bin`,
        message: hasHistory
          ? `A previously deleted team named "${deletedMatchingTeam.teamName}" already has historical Material Issue / Usage records linked to its Team ID. Creating a second team with the same name is blocked to prevent splitting usage history. Would you like to restore the existing team and update its leader & crew members instead?`
          : `A deleted team named "${deletedMatchingTeam.teamName}" already exists in the Recycle Bin. To prevent duplicate team records, would you like to restore that team and update its details instead?`,
        confirmLabel: 'Restore & Update Existing Team',
        onConfirm: () => {
          restoreTeam(deletedMatchingTeam.id);
          updateTeam(deletedMatchingTeam.id, {
            teamName: trimmedName,
            teamLeaderName: trimmedLeader,
            teamLeaderIdNumber: trimmedLeaderId,
            assignedSiteId: resolvedSiteId,
            projectTypeId: teamProjectTypeId,
            projectTypeName: selectedSection?.name,
            contactPhone: trimmedContactPhone,
            crewSize: totalCrew,
            members: teamMembers,
          });
          showToast(
            `Restored & updated existing team "${trimmedName}" (${selectedSection?.name || 'Section Assigned'}) with all historical usage data preserved!`
          );
          setTeamName('');
          setTeamLeaderName('');
          setTeamLeaderIdNumber('');
          setTeamProjectTypeId('');
          setContactPhone('');
          setCrewSize(1);
          setTeamMembers([]);
          setNewMemberName('');
          setNewMemberIdNumber('');
          setNewMemberRole('Technician');
          setNewMemberPhone('');
        },
      });
      return;
    }

    addTeam({
      teamName: trimmedName,
      teamLeaderName: trimmedLeader,
      teamLeaderIdNumber: trimmedLeaderId,
      assignedSiteId: resolvedSiteId,
      projectTypeId: teamProjectTypeId,
      projectTypeName: selectedSection?.name,
      contactPhone: trimmedContactPhone,
      crewSize: totalCrew,
      members: teamMembers,
    });

    showToast(`Field Team "${trimmedName}" registered under "${selectedSection?.name || 'Selected Section'}" (Crew Size: ${totalCrew})!`);
    setTeamName('');
    setTeamLeaderName('');
    setTeamLeaderIdNumber('');
    setTeamProjectTypeId('');
    setContactPhone('');
    setCrewSize(1);
    setTeamMembers([]);
    setNewMemberName('');
    setNewMemberIdNumber('');
    setNewMemberRole('Technician');
    setNewMemberPhone('');
  };

  // --- FORM FIELD CLEAR HANDLERS ---
  const handleClearItemForm = () => {
    const nextCat = itemClassification === 'Machinery' ? 'Machinery' : 'Electrical & Power';
    setItemCode(generateNextSequentialItemCode(activeItems, itemClassification));
    setItemClientCode('');
    setItemBarcode('');
    setItemName('');
    setItemCategory(nextCat);
    setItemUnit(itemClassification === 'Machinery' ? 'Nos' : 'pcs');
    setCustomUnit('');
    setItemPrice(25.0);
    setItemThreshold(config.defaultLowStockThreshold);
    setInitialReceivedQty('');
    setItemIsSerialized(defaultIsSerializedForCategory(nextCat, itemClassification));
    discardUnsavedItemImages(unsavedCreateItemImagesRef);
    setItemImageUrl(undefined);
    setItemImageSizeKb(undefined);
  };

  const handleClearSiteForm = () => {
    setSiteTier('regional');
    setParentSiteId('');
    setSiteName('');
    setSiteSupervisor('');
    setSiteSupervisorUserId('');
    setNewSiteAssignedUserIds([]);
    setIsCustomAddSupervisor(false);
    setSiteLocation('');
    setSiteLatitude(undefined);
    setSiteLongitude(undefined);
    setSiteMapUrl('');
    setSitePlaceId(undefined);
    setSitePhone('');
    setSiteStoresContactPerson('');
    setSiteStoresContactPhone('');
  };

  const handleClearUserForm = () => {
    const firstBranch = activeSites.find((s) => !s.isMainWarehouse)?.id || activeSites[0]?.id || '';
    setUsername('');
    setUserEmail('');
    setFullName('');
    setUserSiteScope('specific');
    setUserSelectedSiteIds(firstBranch ? [firstBranch] : []);
    setUserRole('Branch Admin');
    setPassword('pass123');
  };

  const handleClearTeamForm = () => {
    setTeamName('');
    setTeamLeaderName('');
    setTeamLeaderIdNumber('');
    setAssignedSiteId(activeSites.find((s) => !s.isMainWarehouse)?.id || activeSites[0]?.id);
    setTeamProjectTypeId('');
    setContactPhone('');
    setCrewSize(1);
    setTeamMembers([]);
    setNewMemberName('');
    setNewMemberIdNumber('');
    setNewMemberPhone('');
  };

  // --- EDIT HANDLERS ---
  const handleSaveItemEdit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingItem) return;
    const originalItem = activeItems.find((i) => i.id === editingItem.id);
    const flowLock = getItemFlowLockStatus(editingItem.id);
    if (
      flowLock.isLocked &&
      originalItem &&
      editingItem.itemName.trim() !== originalItem.itemName.trim()
    ) {
      showToast(
        `Cannot change Item Name for "${originalItem.itemCode} - ${originalItem.itemName}" because stock/transaction flow has already started (${flowLock.summaryText}).`,
        'warning'
      );
      return;
    }

    try {
      updateItem(editingItem.id, {
        ...editingItem,
        clientItemCode: editingItem.clientItemCode?.trim()
          ? editingItem.clientItemCode.trim().toUpperCase()
          : undefined,
        itemName:
          flowLock.isLocked && originalItem
            ? originalItem.itemName
            : editingItem.itemName.trim(),
        unitPrice: Math.max(0, Number(editingItem.unitPrice || 0)),
        lowStockThreshold: Math.max(1, Number(editingItem.lowStockThreshold || 1)),
      });
      discardUnsavedItemImages(unsavedEditItemImagesRef, editingItem.imageUrl);
      showToast(`Item ${editingItem.itemCode} updated successfully.`);
      setEditingItem(null);
    } catch (err: any) {
      showToast(
        String(err?.message || 'Could not update item.')
          .replace('ITEM_NAME_LOCKED:', '')
          .trim(),
        'warning'
      );
    }
  };

  const handleSaveSiteEdit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingSite) return;
    if (!editingSite.location?.trim()) {
      showToast('Geographic Location / Address is mandatory.', 'warning');
      return;
    }
    if (!isValidCoordinatePair(editingSite.latitude, editingSite.longitude)) {
      showToast(
        'Google Maps location pin is mandatory before saving! GPS නොමැති නම් ආසන්නතම ස්ථානය Pin කරන්න.',
        'warning'
      );
      return;
    }
    try {
      const effectiveIso = resolveEffectiveAssignmentIso(editSiteEffectiveDate);
      updateSite(editingSite.id, editingSite, editingSiteUserIds, effectiveIso);
      showToast(`Site Branch "${editingSite.name}" & assigned staff synchronized.`);
      setEditingSite(null);
      setEditingSiteUserIds([]);
    } catch (err: any) {
      const msg = String(err?.message || '');
      showToast(
        msg
          .replace('INVALID_PARENT_SITE:', '')
          .replace('SUBSITE_STOCK_LOCKED:', '')
          .replace('SITE_STOCK_LOCKED:', '')
          .trim() || 'Could not update site branch.'
      );
    }
  };

  const handleSaveUserEdit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingUser) return;
    const cleanedUsername = editingUser.username?.trim().toLowerCase() || '';
    if (!cleanedUsername) {
      showToast('Username cannot be empty.');
      return;
    }
    if (activeUsers.some((u) => u.id !== editingUser.id && u.username.toLowerCase() === cleanedUsername)) {
      showToast(`Username "${cleanedUsername}" is already used by another user.`);
      return;
    }
    const cleanedEmail = editingUser.email?.trim().toLowerCase() || '';
    if (cleanedEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanedEmail)) {
      showToast('Please enter a valid Recovery / Work Email address or leave it blank.');
      return;
    }
    const trimmedNewPass = editingUser.password?.trim() || '';
    const userUpdates: Partial<typeof editingUser> = {
      ...editingUser,
      username: cleanedUsername,
      email: cleanedEmail || undefined,
      needsProfileCompletion: cleanedEmail || trimmedNewPass ? false : editingUser.needsProfileCompletion,
    };
    if (!trimmedNewPass) {
      delete userUpdates.password;
    }
    const effectiveIso = resolveEffectiveAssignmentIso(editUserEffectiveDate);
    updateUser(editingUser.id, userUpdates, effectiveIso);
    showToast(`User "${editingUser.fullName}" settings & site assignments synchronized.`);
    setEditingUser(null);
  };

  // Check if a team has ever received at least one stock item (via Team Issues, Project Usages, or Team Returns)
  const hasTeamReceivedAnyStock = (teamId: string): boolean => {
    return (
      teamIssues.some(
        (iss) =>
          iss.teamId === teamId &&
          (!Array.isArray(iss.items) || iss.items.some((row) => Number(row.quantity || 0) > 0))
      ) ||
      projectUsages.some((u) => u.teamId === teamId && !u.isDeleted) ||
      teamReturns.some((ret) => ret.teamId === teamId)
    );
  };

  const getTeamReceivedStockStats = (teamId: string) => {
    const issuesForTeam = teamIssues.filter(
      (iss) =>
        iss.teamId === teamId &&
        (!Array.isArray(iss.items) || iss.items.some((row) => Number(row.quantity || 0) > 0))
    );
    const totalUnitsIssued = issuesForTeam.reduce(
      (sum, iss) =>
        sum +
        (Array.isArray(iss.items)
          ? iss.items.reduce((s, r) => s + Number(r.quantity || 0), 0)
          : 0),
      0
    );
    const usageCount = projectUsages.filter((u) => u.teamId === teamId && !u.isDeleted).length;
    return {
      issueNotesCount: issuesForTeam.length,
      totalUnitsIssued,
      usageCount,
    };
  };

  const handleSaveTeamEdit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!isCentralAdmin) {
      showToast('Teams are View-Only for your role. Only Main Admin can edit team details.');
      return;
    }
    if (!editingTeam) return;

    const trimmedEditPhone = (editingTeam.contactPhone || '').trim();
    const editPhoneCheck = analyzeCountryPhone(trimmedEditPhone, { required: true });
    if (!editPhoneCheck.isValid) {
      showToast(editPhoneCheck.error || 'Team Contact Number is mandatory! Please enter a valid phone number.');
      return;
    }

    const trimmedEditLeader = (editingTeam.teamLeaderName || '').trim();
    if (!trimmedEditLeader) {
      showToast('Team Leader Name is mandatory!');
      return;
    }

    const trimmedEditLeaderId = (editingTeam.teamLeaderIdNumber || '').trim();
    if (!trimmedEditLeaderId) {
      showToast('Leader NIC / Worker ID is mandatory!');
      return;
    }

    if (!editingTeam.assignedSiteId) {
      showToast('Assigned Site / Sub-Site Base is mandatory!');
      return;
    }

    if (!editingTeam.projectTypeId) {
      showToast('Project Section is mandatory! Please select a Project Section for this team.');
      return;
    }

    if (editMemberName.trim() || editMemberIdNumber.trim() || editMemberPhone.trim()) {
      showToast(
        'You have entered unsaved Team Member details. Please complete all 4 member fields and click "+ Add Member", or clear them before saving.'
      );
      return;
    }

    const originalTeam = teams.find((t) => t.id === editingTeam.id);
    const currentTeamInHandUnits = getTeamInHandStock(editingTeam.id)?.totalUnitsHeld || 0;
    const isSectionStockLocked =
      Boolean(originalTeam?.projectTypeId) &&
      editingTeam.projectTypeId !== originalTeam?.projectTypeId &&
      currentTeamInHandUnits > 0;

    if (isSectionStockLocked) {
      showToast(
        `Cannot change Project Section while "${originalTeam?.teamName}" still holds ${formatNumber(currentTeamInHandUnits)} unit(s) In-Hand. Balance stock to 0 via Usage/Returns first, or register a separate team for the other section.`
      );
      return;
    }

    const isNameLocked = hasTeamReceivedAnyStock(editingTeam.id);
    const effectiveTeamName =
      isNameLocked && originalTeam ? originalTeam.teamName : editingTeam.teamName.trim();

    if (!effectiveTeamName) {
      showToast('Team Name is mandatory!');
      return;
    }

    if (!isNameLocked) {
      const duplicateTeam = teams.find(
        (t) =>
          t.id !== editingTeam.id &&
          t.teamName.trim().toLowerCase() === effectiveTeamName.toLowerCase()
      );
      if (duplicateTeam) {
        showToast(
          `Team name "${effectiveTeamName}" is already used by another ${duplicateTeam.isDeleted ? 'archived (Recycle Bin)' : 'active'} team. Duplicate team names are blocked to protect material usage history.`
        );
        return;
      }
    }

    const isSiteChanged = originalTeam && originalTeam.assignedSiteId !== editingTeam.assignedSiteId;
    const targetSiteObj = activeSites.find((s) => s.id === editingTeam.assignedSiteId);
    const selectedSection =
      activeProjectTypes.find((pt) => pt.id === editingTeam.projectTypeId) ||
      projectTypes.find((pt) => pt.id === editingTeam.projectTypeId);

    const autoCrewSize = (editingTeam.members?.length || 0) + 1;
    try {
      updateTeam(editingTeam.id, {
        ...editingTeam,
        teamName: effectiveTeamName,
        contactPhone: trimmedEditPhone,
        teamLeaderName: trimmedEditLeader,
        teamLeaderIdNumber: trimmedEditLeaderId,
        projectTypeId: editingTeam.projectTypeId,
        projectTypeName: selectedSection?.name || editingTeam.projectTypeName,
        crewSize: autoCrewSize,
      });
    } catch (err: any) {
      showToast(
        String(err?.message || 'Could not update team.')
          .replace('TEAM_SECTION_STOCK_LOCKED:', '')
          .trim()
      );
      return;
    }
    if (isSiteChanged && targetSiteObj) {
      showToast(
        `Team transferred: "Temporary Assigned to - ${targetSiteObj.name}". Confirm as Permanent once ready.`
      );
    } else {
      showToast(`Field Team "${effectiveTeamName}" updated (${selectedSection?.name || 'Section Saved'} • Crew: ${autoCrewSize}).`);
    }
    setEditingTeam(null);
  };

  // --- BULK DELETE HANDLERS ---
  const handleBulkDeleteItems = () => {
    const lockedSelected = selectedItemIds
      .map((id) => activeItems.find((i) => i.id === id))
      .filter((i): i is Item => Boolean(i && getItemFlowLockStatus(i.id).isLocked));

    if (lockedSelected.length > 0) {
      const sampleNames = lockedSelected
        .slice(0, 3)
        .map((i) => `"${i.itemCode} - ${i.itemName}"`)
        .join(', ');
      const extraCount = lockedSelected.length > 3 ? ` +${lockedSelected.length - 3} more` : '';
      showToast(
        `Cannot delete ${lockedSelected.length} selected item(s) (${sampleNames}${extraCount}) because PO, Stock Receipt, or Issue flow has already started.`,
        'warning'
      );
      return;
    }

    setConfirmState({
      isOpen: true,
      title: `Move ${selectedItemIds.length} Item(s) to Recycle Bin?`,
      message: `Are you sure you want to move ${selectedItemIds.length} selected items to the Recycle Bin? They can be restored anytime.`,
      confirmLabel: `Move (${selectedItemIds.length}) to Recycle Bin`,
      onConfirm: () => {
        try {
          bulkSoftDeleteItems(selectedItemIds);
          showToast(`Moved ${selectedItemIds.length} items to Recycle Bin.`);
          setSelectedItemIds([]);
        } catch (err: any) {
          showToast(
            String(err?.message || 'Could not delete selected items.')
              .replace('ITEM_FLOW_LOCKED:', '')
              .trim(),
            'warning'
          );
        }
      },
    });
  };

  const handleBulkDeleteSites = () => {
    const lockedSelected = selectedSiteIds
      .map((id) => activeSites.find((s) => s.id === id))
      .filter((s): s is Site => Boolean(s && isSubSite(s) && getSiteStockLockStatus(s.id).isLocked));

    if (lockedSelected.length > 0) {
      showToast(
        `Cannot delete Sub-Site(s) ${lockedSelected.map((s) => `"${s.name}"`).join(', ')} because stock or Client FOC items have already been issued to them.`
      );
      return;
    }

    setConfirmState({
      isOpen: true,
      title: `Move ${selectedSiteIds.length} Site(s) to Recycle Bin?`,
      message: `Are you sure you want to move ${selectedSiteIds.length} selected site branches to the Recycle Bin?`,
      confirmLabel: `Move (${selectedSiteIds.length}) to Recycle Bin`,
      onConfirm: () => {
        try {
          bulkSoftDeleteSites(selectedSiteIds);
          showToast(`Moved ${selectedSiteIds.length} sites to Recycle Bin.`);
          setSelectedSiteIds([]);
        } catch (err: any) {
          const msg = String(err?.message || '');
          showToast(
            msg
              .replace('SUBSITE_STOCK_LOCKED:', '')
              .replace('SUBSITES_EXIST:', '')
              .trim() || 'Could not delete selected sites.'
          );
        }
      },
    });
  };

  const handleBulkDeleteUsers = () => {
    const validIds = selectedUserIds.filter((id) => id !== currentUser?.id);
    if (validIds.length === 0) {
      showToast('Cannot delete the currently active logged-in user account.');
      return;
    }
    setConfirmState({
      isOpen: true,
      title: `Permanently Delete ${validIds.length} User(s)?`,
      message: `Are you sure you want to permanently delete ${validIds.length} selected user account(s)?`,
      confirmLabel: `Permanently Delete (${validIds.length})`,
      onConfirm: () => {
        validIds.forEach((id) => permanentlyDeleteUser(id));
        showToast(`Permanently deleted ${validIds.length} user(s).`);
        setSelectedUserIds([]);
      },
    });
  };

  const handleBulkDeleteTeams = () => {
    if (!isCentralAdmin) {
      showToast('Only Main Admin can delete field teams.');
      return;
    }
    if (selectedTeamIds.length === 0) return;

    const teamsWithStock = selectedTeamIds
      .map((id) => activeTeams.find((t) => t.id === id))
      .filter((t): t is Team => {
        if (!t) return false;
        const summary = getTeamInHandStock(t.id);
        return summary.totalUnitsHeld > 0 || (summary.totalUnitsToReturnFromPreviousSites || 0) > 0;
      });

    const inHandNotice =
      teamsWithStock.length > 0
        ? ` Note: ${teamsWithStock.map((t) => `"${t.teamName}"`).join(', ')} currently hold recorded In-Hand Stock. Moving them to the Recycle Bin will archive them from active lists while keeping all in-hand & historical stock records intact (restorable anytime).`
        : '';

    const countToDelete = selectedTeamIds.length;
    const idsToDelete = [...selectedTeamIds];

    setConfirmState({
      isOpen: true,
      title: `Move ${countToDelete} Team(s) to Recycle Bin?`,
      message: `Are you sure you want to move ${countToDelete} selected field team(s) to the Recycle Bin? Historical material usage and issue records will remain safely preserved.${inHandNotice}`,
      confirmLabel: `Move (${countToDelete}) to Recycle Bin`,
      onConfirm: () => {
        bulkSoftDeleteTeams(idsToDelete);
        showToast(`Moved ${countToDelete} field team(s) to Recycle Bin.`);
        setSelectedTeamIds([]);
      },
    });
  };

  // Single Item/Site/User/Team Delete Handlers
  const handleDeleteItem = (i: Item) => {
    const flowLock = getItemFlowLockStatus(i.id);
    if (flowLock.isLocked) {
      showToast(
        `Cannot delete "${i.itemCode} - ${i.itemName}" — inventory flow has already started (${flowLock.summaryText}). Items with Purchase Orders, Stock Receipts, or Issues cannot be deleted.`,
        'warning'
      );
      return;
    }

    setConfirmState({
      isOpen: true,
      title: `Move Item "${i.itemCode}" to Recycle Bin?`,
      message: `Are you sure you want to move item "${i.itemCode} - ${i.itemName}" to the Recycle Bin? You can restore it anytime with all stock intact.`,
      confirmLabel: 'Move to Recycle Bin',
      onConfirm: () => {
        try {
          softDeleteItem(i.id);
          showToast(`Item ${i.itemCode} moved to Recycle Bin.`);
        } catch (err: any) {
          showToast(
            String(err?.message || 'Could not delete item.')
              .replace('ITEM_FLOW_LOCKED:', '')
              .trim(),
            'warning'
          );
        }
      },
    });
  };

  const handleDeleteSite = (s: Site) => {
    if (isSubSite(s)) {
      const lockStatus = getSiteStockLockStatus(s.id);
      if (lockStatus.isLocked) {
        showToast(
          `Locked: Sub-Site "${s.name}" cannot be deleted because stock or Client FOC items have already been issued (${lockStatus.summaryText}).`
        );
        return;
      }
    }
    const childSubs = getChildSubSites(s.id, activeSites);
    if (childSubs.length > 0) {
      showToast(
        `Cannot delete "${s.name}" because ${childSubs.length} Sub-Site Branch(es) (${childSubs.map((c) => c.name).join(', ')}) are linked under it. Remove or reassign those Sub-Sites first.`
      );
      return;
    }
    setConfirmState({
      isOpen: true,
      title: `Move Site "${s.name}" to Recycle Bin?`,
      message: `Are you sure you want to move ${isSubSite(s) ? 'Sub-Site Branch' : 'site branch'} "${s.name}" (${s.location}) to the Recycle Bin?`,
      confirmLabel: 'Move to Recycle Bin',
      onConfirm: () => {
        try {
          softDeleteSite(s.id);
          showToast(`Site "${s.name}" moved to Recycle Bin.`);
        } catch (err: any) {
          const msg = String(err?.message || '');
          showToast(
            msg
              .replace('SUBSITES_EXIST:', '')
              .replace('SUBSITE_STOCK_LOCKED:', '')
              .trim() || 'Could not remove site.'
          );
        }
      },
    });
  };

  const handleDeleteUser = (u: UserType) => {
    if (u.id === currentUser?.id) {
      showToast('Cannot delete the currently active logged-in user account.');
      return;
    }
    setConfirmState({
      isOpen: true,
      title: `Permanently Delete User "${u.fullName}"?`,
      message: `Are you sure you want to permanently delete user account "${u.fullName}" (@${u.username})?`,
      confirmLabel: 'Permanently Delete',
      onConfirm: () => {
        permanentlyDeleteUser(u.id);
        showToast(`User ${u.username} permanently deleted.`);
      },
    });
  };

  const handleDeleteTeam = (t: Team) => {
    if (!isCentralAdmin) {
      showToast('Only Main Admin can delete field teams.');
      return;
    }
    const inHandSummary = getTeamInHandStock(t.id);
    const prevToReturn = inHandSummary.totalUnitsToReturnFromPreviousSites || 0;
    const hasUnreturnedStock = inHandSummary.totalUnitsHeld > 0 || prevToReturn > 0;

    let stockHoldingNote = '';
    if (hasUnreturnedStock) {
      const prevLabels = (inHandSummary.previousSitesStockToReturn || [])
        .map((g) => `Stock to Return - ${g.siteName}: ${g.totalUnitsHeld} unit(s)`)
        .join(', ');
      stockHoldingNote = ` Note: This team currently has unreturned stock recorded (${inHandSummary.site.name}: ${inHandSummary.totalUnitsHeld} unit(s)${prevLabels ? ` | ${prevLabels}` : ''}). Moving this team to the Recycle Bin will archive the team from active dispatch lists while preserving all in-hand & historical stock records (you can restore the team anytime from the Recycle Bin).`;
    }

    setConfirmState({
      isOpen: true,
      title: `Move Team "${t.teamName}" to Recycle Bin?`,
      message: `Are you sure you want to move field team "${t.teamName}" (Leader: ${t.teamLeaderName}) to the Recycle Bin? All past material usage & issue records for this team will remain safely preserved.${stockHoldingNote}`,
      confirmLabel: 'Move to Recycle Bin',
      onConfirm: () => {
        softDeleteTeam(t.id);
        setSelectedTeamIds((prev) => prev.filter((id) => id !== t.id));
        showToast(`Team "${t.teamName}" moved to Recycle Bin.`);
      },
    });
  };

  // Section Clear Handlers
  const handleClearAllItems = () => {
    const lockedItems = activeItems.filter((i) => getItemFlowLockStatus(i.id).isLocked);
    const deletableItems = activeItems.filter((i) => !getItemFlowLockStatus(i.id).isLocked);

    if (deletableItems.length === 0) {
      showToast(
        `Cannot clear items: all ${activeItems.length} active catalog item(s) already have Purchase Orders, Stock Receipts, or Issues in the system flow.`,
        'warning'
      );
      return;
    }

    const lockNotice =
      lockedItems.length > 0
        ? ` Note: ${lockedItems.length} flow-locked item(s) with POs, stock, or issues will remain safely preserved.`
        : '';

    setConfirmState({
      isOpen: true,
      title: `Clear ${deletableItems.length} Unlocked Item(s)?`,
      message: `Are you sure you want to move ${deletableItems.length} unused item(s) to the Recycle Bin?${lockNotice}`,
      confirmLabel: `Clear ${deletableItems.length} Item(s)`,
      onConfirm: () => {
        clearAllItems();
        setSelectedItemIds([]);
        showToast(
          lockedItems.length > 0
            ? `Moved ${deletableItems.length} unused item(s) to Recycle Bin (${lockedItems.length} flow-locked items preserved).`
            : 'All active items moved to Recycle Bin.'
        );
      },
    });
  };

  const handleClearAllSites = () => {
    const lockedSubSites = activeSites.filter(
      (s) => !s.isMainWarehouse && isSubSite(s) && getSiteStockLockStatus(s.id).isLocked
    );
    const lockedParentIds = new Set(
      lockedSubSites.map((s) => s.parentSiteId).filter((id): id is string => Boolean(id))
    );
    const deletableSites = activeSites.filter(
      (s) =>
        !s.isMainWarehouse &&
        !(isSubSite(s) && getSiteStockLockStatus(s.id).isLocked) &&
        !lockedParentIds.has(s.id)
    );

    if (deletableSites.length === 0) {
      showToast(
        'No removable site branches found. Sub-Sites with issued stock or FOC (and their Parent Regional Branches) are locked from deletion.'
      );
      return;
    }

    const lockNotice =
      lockedSubSites.length > 0
        ? ` Note: ${lockedSubSites.length} stock/FOC-locked Sub-Site(s) and their Parent Regional Branch(es) will remain safely preserved.`
        : '';

    setConfirmState({
      isOpen: true,
      title: 'Clear Unlocked Site Branches?',
      message: `Are you sure you want to move ${deletableSites.length} unlocked site branch(es) (excluding Central Main Warehouse) to the Recycle Bin?${lockNotice}`,
      confirmLabel: 'Clear Unlocked Sites',
      onConfirm: () => {
        clearAllSites();
        setSelectedSiteIds([]);
        showToast(
          lockedSubSites.length > 0
            ? `Moved ${deletableSites.length} unlocked site branch(es) to Recycle Bin (stock-locked Sub-Sites kept intact).`
            : 'All site branches moved to Recycle Bin.'
        );
      },
    });
  };

  const handleClearAllUsers = () => {
    setConfirmState({
      isOpen: true,
      title: 'Clear All Non-Admin Users?',
      message: 'Are you sure you want to move all non-admin users to the Recycle Bin?',
      confirmLabel: 'Clear Users',
      onConfirm: () => {
        clearAllUsers();
        setSelectedUserIds([]);
        showToast('Non-admin users moved to Recycle Bin.');
      },
    });
  };

  const handleClearAllTeams = () => {
    if (!isCentralAdmin) {
      showToast('Only Main Admin can clear field teams.');
      return;
    }
    setConfirmState({
      isOpen: true,
      title: 'Clear All Field Teams?',
      message: `Are you sure you want to move all ${activeTeams.length} field teams to the Recycle Bin?`,
      confirmLabel: 'Clear All Teams',
      onConfirm: () => {
        clearAllTeams();
        setSelectedTeamIds([]);
        showToast('All field teams moved to Recycle Bin.');
      },
    });
  };

  // --- CLIENT REGISTRATION & DIRECTORY STATE ---
  const STANDARD_CLIENT_CATEGORIES = React.useMemo(
    () => getAllowedClientCategoriesForIndustry(activeIndustryType),
    [activeIndustryType]
  );

  const [customClientCategories, setCustomClientCategories] = useState<string[]>(() => {
    try {
      const saved = localStorage.getItem('custom_client_categories');
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  const [showAddClientCategoryModal, setShowAddClientCategoryModal] = useState(false);
  const [newCustomClientCategoryName, setNewCustomClientCategoryName] = useState('');

  const [clientCodeInput, setClientCodeInput] = useState(() => `CLT-${String(clients.length + 1).padStart(4, '0')}`);

  React.useEffect(() => {
    if (!clientCodeInput.trim() || clientCodeInput.startsWith('CLT-')) {
      setClientCodeInput(`CLT-${String(clients.length + 1).padStart(4, '0')}`);
    }
  }, [clients.length]);
  const [clientNameInput, setClientNameInput] = useState('');
  const [clientPresetInput, setClientPresetInput] = useState<Client['clientPreset']>(undefined);
  const [clientCategoryInput, setClientCategoryInput] = useState(
    STANDARD_CLIENT_CATEGORIES[0] || 'Corporate Account'
  );
  React.useEffect(() => {
    if (!clientNameInput.trim() && STANDARD_CLIENT_CATEGORIES[0]) {
      setClientCategoryInput(STANDARD_CLIENT_CATEGORIES[0]);
    }
  }, [STANDARD_CLIENT_CATEGORIES]);
  const [clientContactPersonInput, setClientContactPersonInput] = useState('');
  const [clientEmailInput, setClientEmailInput] = useState('');
  const [clientPhoneInput, setClientPhoneInput] = useState('');
  const [clientAddressInput, setClientAddressInput] = useState('');
  const [clientTaxNoInput, setClientTaxNoInput] = useState('');
  const [clientNotesInput, setClientNotesInput] = useState('');

  const [clientSearchQuery, setClientSearchQuery] = useState('');
  const [clientCategoryFilter, setClientCategoryFilter] = useState('all');
  const [selectedClientIds, setSelectedClientIds] = useState<string[]>([]);
  const [editingClient, setEditingClient] = useState<Client | null>(null);

  const allClientCategories = Array.from(
    new Set([
      ...STANDARD_CLIENT_CATEGORIES,
      ...customClientCategories,
      ...activeClients
        .filter((c) => c.category)
        .map((c) => c.category!.trim()),
    ])
  );

  const handleAddCustomClientCategory = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newCustomClientCategoryName.trim();
    if (!trimmed) return;

    if (allClientCategories.some((c) => c.toLowerCase() === trimmed.toLowerCase())) {
      showToast(`Industry Category "${trimmed}" already exists.`);
      setClientCategoryInput(trimmed);
      setNewCustomClientCategoryName('');
      setShowAddClientCategoryModal(false);
      return;
    }

    const updated = [...customClientCategories, trimmed];
    setCustomClientCategories(updated);
    try {
      localStorage.setItem('custom_client_categories', JSON.stringify(updated));
    } catch (err) {
      console.error(err);
    }
    setClientCategoryInput(trimmed);
    showToast(`New Industry Category "${trimmed}" created & selected!`);
    setNewCustomClientCategoryName('');
    setShowAddClientCategoryModal(false);
  };

  const handleRemoveCustomClientCategory = (catToRemove: string) => {
    const updated = customClientCategories.filter((c) => c !== catToRemove);
    setCustomClientCategories(updated);
    try {
      localStorage.setItem('custom_client_categories', JSON.stringify(updated));
    } catch (err) {
      console.error(err);
    }
    if (clientCategoryInput === catToRemove) {
      setClientCategoryInput(STANDARD_CLIENT_CATEGORIES[0]);
    }
    showToast(`Industry Category "${catToRemove}" removed.`);
  };

  const handleCreateClient = (e: React.FormEvent) => {
    e.preventDefault();
    if (!clientNameInput.trim()) return;

    const resolvedPreset = clientPresetInput || detectClientPresetFromName(clientNameInput);
    const newClt = addClient({
      clientCode: clientCodeInput.trim() || undefined,
      name: clientNameInput.trim(),
      clientPreset: resolvedPreset,
      category: clientCategoryInput.trim(),
      contactPerson: clientContactPersonInput.trim() || undefined,
      email: clientEmailInput.trim() || undefined,
      phone: clientPhoneInput.trim() || undefined,
      address: clientAddressInput.trim() || undefined,
      taxRegistrationNo: clientTaxNoInput.trim() || undefined,
      notes: clientNotesInput.trim() || undefined,
    });

    showToast(`Master Client "${newClt.name}" (${newClt.clientCode}) registered successfully!`);
    setClientCodeInput(`CLT-${String(clients.length + 2).padStart(4, '0')}`);
    setClientNameInput('');
    setClientPresetInput(undefined);
    setClientContactPersonInput('');
    setClientEmailInput('');
    setClientPhoneInput('');
    setClientAddressInput('');
    setClientTaxNoInput('');
    setClientNotesInput('');
  };

  const handleUpdateClientSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingClient || !editingClient.name.trim()) return;

    updateClient(editingClient.id, {
      name: editingClient.name.trim(),
      clientPreset: editingClient.clientPreset || detectClientPresetFromName(editingClient.name),
      category: editingClient.category?.trim(),
      contactPerson: editingClient.contactPerson?.trim(),
      email: editingClient.email?.trim(),
      phone: editingClient.phone?.trim(),
      address: editingClient.address?.trim(),
      taxRegistrationNo: editingClient.taxRegistrationNo?.trim(),
      notes: editingClient.notes?.trim(),
    });

    showToast(`Updated Master Client "${editingClient.name}" successfully!`);
    setEditingClient(null);
  };

  const handleDeleteClientSingle = (client: Client) => {
    setConfirmState({
      isOpen: true,
      title: `Delete Master Client "${client.name}"?`,
      message: `Are you sure you want to delete client ${client.clientCode} (${client.name})?`,
      confirmLabel: 'Delete Client',
      onConfirm: () => {
        deleteClient(client.id);
        showToast(`Client "${client.name}" deleted successfully.`);
      },
    });
  };

  const handleBulkDeleteClients = () => {
    if (selectedClientIds.length === 0) return;
    setConfirmState({
      isOpen: true,
      title: `Delete ${selectedClientIds.length} Selected Clients?`,
      message: `Are you sure you want to delete these ${selectedClientIds.length} registered clients?`,
      confirmLabel: 'Delete Selected',
      onConfirm: () => {
        selectedClientIds.forEach((id) => deleteClient(id));
        setSelectedClientIds([]);
        showToast(`Deleted ${selectedClientIds.length} clients successfully.`);
      },
    });
  };

  const filteredCatalogItems = activeItems.filter((i) => {
    if (itemReservationFilter === 'general') {
      return !i.isProjectReserved && (!i.reservedProjectId || i.reservedProjectId === 'none');
    }
    if (itemReservationFilter === 'reserved') {
      return i.isProjectReserved || (i.reservedProjectId && i.reservedProjectId !== 'none');
    }
    return true;
  });
  const topLevelHierarchicalSites = hierarchicalSites.filter((s) => !isSubSite(s));
  const filteredMasterClients = activeClients.filter((c) => {
    const q = clientSearchQuery.toLowerCase();
    return (
      !q ||
      c.clientCode.toLowerCase().includes(q) ||
      c.name.toLowerCase().includes(q) ||
      (c.contactPerson || '').toLowerCase().includes(q) ||
      (c.category || '').toLowerCase().includes(q)
    );
  });

  const masterItemsPagination = usePagination(filteredCatalogItems, DEFAULT_PAGE_SIZE, itemReservationFilter);
  const masterSitesPagination = usePagination(topLevelHierarchicalSites, DEFAULT_PAGE_SIZE);
  const masterUsersPagination = usePagination(activeUsers, DEFAULT_PAGE_SIZE);
  const masterTeamsPagination = usePagination(activeTeams, DEFAULT_PAGE_SIZE);
  const masterClientsPagination = usePagination(filteredMasterClients, DEFAULT_PAGE_SIZE, clientSearchQuery);

  return (
    <div className="space-y-6">
      {/* Toast Notification (Top Banner + Floating Viewport Toast) */}
      {successToast && (
        <>
          <div
            className={`px-4 py-3 rounded-xl text-xs font-medium flex items-center justify-between gap-3 shadow-xl animate-in fade-in slide-in-from-top-2 border ${
              toastTone === 'warning'
                ? 'bg-rose-950 border-rose-500/60 text-white'
                : 'bg-slate-900 border-slate-700 text-white'
            }`}
          >
            <div className="flex items-center gap-2.5">
              <div
                className={`w-6 h-6 rounded-lg flex items-center justify-center shrink-0 border ${
                  toastTone === 'warning'
                    ? 'bg-amber-500/20 text-amber-300 border-amber-400/40'
                    : 'bg-emerald-500/20 text-emerald-400 border-emerald-500/30'
                }`}
              >
                {toastTone === 'warning' ? (
                  <AlertTriangle className="w-3.5 h-3.5" />
                ) : (
                  <CheckCircle2 className="w-3.5 h-3.5" />
                )}
              </div>
              <span>{successToast}</span>
            </div>
            <button onClick={() => setSuccessToast(null)} className="text-slate-300 hover:text-white p-1 cursor-pointer">
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
          <div
            className={`fixed bottom-6 right-6 z-[90] max-w-md backdrop-blur-md px-4 py-3 rounded-2xl text-xs font-semibold flex items-center justify-between gap-3 shadow-2xl animate-in fade-in slide-in-from-bottom-4 border ${
              toastTone === 'warning'
                ? 'bg-rose-950/95 border-rose-500/70 text-white ring-2 ring-rose-500/30'
                : 'bg-slate-900/95 border-slate-700 text-white'
            }`}
          >
            <div className="flex items-center gap-2.5">
              <div
                className={`w-7 h-7 rounded-xl flex items-center justify-center shrink-0 border ${
                  toastTone === 'warning'
                    ? 'bg-amber-500/20 text-amber-300 border-amber-400/40'
                    : 'bg-emerald-500/20 text-emerald-400 border-emerald-500/30'
                }`}
              >
                {toastTone === 'warning' ? (
                  <AlertTriangle className="w-4 h-4" />
                ) : (
                  <CheckCircle2 className="w-4 h-4" />
                )}
              </div>
              <span className="leading-snug">{successToast}</span>
            </div>
            <button
              onClick={() => setSuccessToast(null)}
              className="text-slate-300 hover:text-white p-1 rounded-lg hover:bg-white/10 cursor-pointer shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </>
      )}

      {/* Executive Header Banner */}
      <div className="relative bg-gradient-to-r from-slate-900 via-slate-800 to-slate-900 text-white rounded-2xl p-6 sm:p-7 border border-white/15 shadow-[0_16px_36px_-14px_rgba(15,23,42,0.45),inset_0_1px_0_rgba(255,255,255,0.14)] overflow-hidden">
        <div className="relative z-10 flex flex-col 2xl:flex-row items-start 2xl:items-center justify-between gap-5">
          <div className="space-y-1.5 min-w-0 max-w-2xl">
            <div className="inline-flex flex-wrap items-center gap-2 px-3 py-1 rounded-full bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 text-[11px] font-bold tracking-wider uppercase">
              <Database className="w-3 h-3 text-emerald-400" />
              <span>System Master Registry</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-white">
              Master Registration & Asset Governance
            </h1>
            <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
              Register, configure, edit, or bulk-manage item catalogs, site branches, operational users, and field crews with Recycle Bin protection.
            </p>
          </div>

          {/* Ribbon-Tag Section Navigation Buttons */}
          <div className="flex flex-wrap items-center gap-2.5 py-1 2xl:w-auto 2xl:justify-end">
            <RibbonButton
              surface="header"
              tone="emerald"
              icon={PackagePlus}
              active={activeTab === 'items'}
              badge={activeItems.length}
              onClick={() => setActiveTab('items')}
            >
              Add Items
            </RibbonButton>
            <RibbonButton
              surface="header"
              tone="sky"
              icon={Building}
              active={activeTab === 'sites'}
              badge={activeSites.length}
              onClick={() => setActiveTab('sites')}
            >
              Add Site Branches
            </RibbonButton>
            <RibbonButton
              surface="header"
              tone="indigo"
              icon={UserPlus}
              active={activeTab === 'users'}
              badge={activeUsers.length}
              onClick={() => setActiveTab('users')}
            >
              Add System Users
            </RibbonButton>
            <RibbonButton
              surface="header"
              tone="amber"
              icon={Users2}
              active={activeTab === 'teams'}
              badge={activeTeams.length}
              onClick={() => setActiveTab('teams')}
            >
              Add Field Working Teams
            </RibbonButton>
            <RibbonButton
              surface="header"
              tone="purple"
              icon={Briefcase}
              active={activeTab === 'clients'}
              badge={activeClients.length}
              onClick={() => setActiveTab('clients')}
            >
              New Client Register
            </RibbonButton>
          </div>
        </div>
      </div>

      {/* TAB 1: ADD & MANAGE ITEMS */}
      {activeTab === 'items' && (
        <div className="space-y-5">
          {/* Bulk CSV / Excel Registration Bar for Items & Machinery (HQ Admin Only) */}
          {isCentralAdmin && (
            <div
              onDragOver={(e) => {
                e.preventDefault();
                setIsItemCsvDragging(true);
              }}
              onDragLeave={() => setIsItemCsvDragging(false)}
              onDrop={handleItemCsvDrop}
              className={`rounded-2xl border-2 border-dashed p-4 sm:p-5 transition-all flex flex-col xl:flex-row xl:items-center justify-between gap-4 ${
                isItemCsvDragging
                  ? 'border-emerald-500 bg-emerald-50/80 dark:bg-emerald-950/30 shadow-md'
                  : 'border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 shadow-xs hover:border-emerald-400'
              }`}
            >
              <div className="flex items-start sm:items-center gap-3.5 min-w-0">
                <div className="w-11 h-11 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800 flex items-center justify-center text-emerald-700 dark:text-emerald-400 shrink-0">
                  <FileSpreadsheet className="w-5 h-5" />
                </div>
                <div className="min-w-0">
                  <h3 className="font-bold text-sm text-slate-900 dark:text-white tracking-tight">
                    Bulk Register Items &amp; Machinery (Excel / CSV)
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 leading-relaxed">
                    Download the <strong className="text-slate-700 dark:text-slate-200">Sample Excel Template (.xlsx)</strong> with built-in system dropdown lists for{' '}
                    <span className="font-semibold text-emerald-700 dark:text-emerald-400">Item Type</span>,{' '}
                    <span className="font-semibold text-indigo-700 dark:text-indigo-400">Category</span>,{' '}
                    <span className="font-semibold text-sky-700 dark:text-sky-400">Unit</span> &amp;{' '}
                    <span className="font-semibold text-amber-700 dark:text-amber-400">Serialized Tracking</span> so users simply select exact values without typos, then upload <code className="font-mono text-[11px] bg-slate-100 dark:bg-slate-800 px-1 rounded">.xlsx</code> / <code className="font-mono text-[11px] bg-slate-100 dark:bg-slate-800 px-1 rounded">.csv</code> here.
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                <input
                  type="file"
                  ref={itemCsvInputRef}
                  accept=".xlsx,.xls,.csv,text/csv"
                  onChange={(e) => {
                    if (e.target.files && e.target.files[0]) {
                      handleItemCsvFileProcess(e.target.files[0]);
                    }
                  }}
                  className="hidden"
                />
                <SplitActionButton
                  tone="slate"
                  icon={Download}
                  onClick={() => {
                    downloadSampleExcelTemplate({
                      extraMaterialCategories: allMaterialCategories,
                      extraMachineryCategories: allMachineryCategories,
                      extraUnits: activeItems.map((i) => i.unit).filter(Boolean),
                    }).catch(() => {
                      showToast('Could not generate Excel template. Please try again.', 'warning');
                    });
                  }}
                  title="Download Excel Template (.xlsx) with built-in system dropdown lists for Item Type, Category, Unit & Serialized Tracking"
                >
                  Sample Excel (Dropdowns)
                </SplitActionButton>
                <SplitActionButton
                  tone="emerald"
                  icon={isParsingItemCsv ? RefreshCw : Upload}
                  disabled={isParsingItemCsv}
                  iconClassName={isParsingItemCsv ? 'animate-spin' : ''}
                  onClick={() => itemCsvInputRef.current?.click()}
                  title="Upload filled Excel (.xlsx) or CSV file to bulk register Items & Machinery"
                >
                  {isParsingItemCsv ? 'Reading File...' : 'Import Excel / CSV'}
                </SplitActionButton>
              </div>
            </div>
          )}

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Creation Form */}
          {isCentralAdmin ? (
            <div className="lg:col-span-5 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 p-5 sm:p-6 shadow-sm hover:shadow-md transition-all">
              <div className="flex items-center justify-between pb-3.5 mb-4 border-b border-slate-100 dark:border-slate-800">
                <div className="flex items-center gap-2.5">
                  <div className="w-8 h-8 rounded-xl bg-slate-900 dark:bg-slate-800 text-emerald-400 flex items-center justify-center font-bold">
                    <PackagePlus className="w-4 h-4" />
                  </div>
                  <h2 className="font-bold text-sm text-slate-900 dark:text-white tracking-tight">Master Item Creation Form</h2>
                </div>
                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 bg-slate-100 dark:bg-slate-800 px-2.5 py-1 rounded-full">HQ Admin</span>
              </div>

            <form onSubmit={handleCreateItem} className="space-y-4">
              {/* Item Classification Selector */}
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">Item Classification *</label>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      const nextCat = STANDARD_MACHINERY_CATEGORIES.includes(itemCategory as any)
                        ? 'Electrical & Power'
                        : itemCategory;
                      setItemClassification('Material');
                      if (!itemCode.trim() || itemCode.startsWith('MCH-') || itemCode.startsWith('ITM-')) {
                        setItemCode(generateNextSequentialItemCode(activeItems, 'Material'));
                      }
                      setItemCategory(nextCat);
                      setItemUnit('pcs');
                      setItemIsSerialized(defaultIsSerializedForCategory(nextCat, 'Material'));
                    }}
                    className={`py-2 px-3 rounded-xl text-xs font-bold border flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                      itemClassification === 'Material'
                        ? 'bg-emerald-600 text-white border-emerald-600 shadow-sm'
                        : 'bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-50'
                    }`}
                  >
                    <span>📦 Material / Consumable</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const nextCat = STANDARD_MACHINERY_CATEGORIES.includes(itemCategory as any)
                        ? itemCategory
                        : 'Machinery';
                      setItemClassification('Machinery');
                      if (!itemCode.trim() || itemCode.startsWith('ITM-') || itemCode.startsWith('MCH-')) {
                        setItemCode(generateNextSequentialItemCode(activeItems, 'Machinery'));
                      }
                      setItemCategory(nextCat);
                      setItemUnit('Nos');
                      setItemIsSerialized(true);
                    }}
                    className={`py-2 px-3 rounded-xl text-xs font-bold border flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                      itemClassification === 'Machinery'
                        ? 'bg-amber-600 text-white border-amber-600 shadow-sm'
                        : 'bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-50'
                    }`}
                  >
                    <span>🚜 Machinery / Tools / Vehicles</span>
                  </button>
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">Item Code *</label>
                  <button
                    type="button"
                    onClick={() => setItemCode(generateNextSequentialItemCode(activeItems, itemClassification))}
                    className="px-2 py-0.5 rounded bg-emerald-50 hover:bg-emerald-100 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800 text-[10px] font-bold transition-colors cursor-pointer"
                  >
                    Auto Code (0001)
                  </button>
                </div>
                <input
                  type="text"
                  placeholder={itemClassification === 'Machinery' ? 'e.g. MCH-0001, EXC-CAT-320' : 'e.g. ITM-0001, CBL-CU-500'}
                  value={itemCode}
                  onChange={(e) => setItemCode(e.target.value)}
                  className="w-full px-3.5 py-2.5 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-mono uppercase bg-slate-50/50 dark:bg-slate-800/50 dark:text-white focus:ring-4 focus:ring-slate-900/5 focus:border-slate-900 focus:outline-none transition-all"
                  required
                />
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Barcode / EAN (USB &amp; Mobile Scanner)
                  </label>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() =>
                        setItemBarcode(
                          generateUniqueBarcode(
                            itemCode || 'ITEM',
                            activeItems.length + 1,
                            config.barcodePrefix || 'APX-'
                          )
                        )
                      }
                      className="px-2 py-0.5 rounded bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-300 text-[10px] font-bold transition-colors cursor-pointer"
                    >
                      Auto-Generate
                    </button>
                    <button
                      type="button"
                      onClick={() => setBarcodeScanTarget('create')}
                      className="px-2 py-0.5 rounded bg-emerald-600 hover:bg-emerald-500 text-white text-[10px] font-bold flex items-center gap-1 transition-colors cursor-pointer"
                    >
                      <ScanLine className="w-3 h-3" />
                      <span>Scan</span>
                    </button>
                  </div>
                </div>
                <input
                  type="text"
                  placeholder="Optional — auto-generated if left blank or scan existing barcode..."
                  value={itemBarcode}
                  onChange={(e) => setItemBarcode(e.target.value.toUpperCase())}
                  className="w-full px-3.5 py-2 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-mono uppercase bg-slate-50/50 dark:bg-slate-800/50 dark:text-white focus:ring-4 focus:ring-emerald-500/10 focus:border-emerald-600 focus:outline-none transition-all"
                />
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                    {getClientItemCodeLabel(isSriLankaTenant)} (Optional)
                  </label>
                  <span className="text-[10px] text-slate-400">Blank = OFFLINE / Unmapped</span>
                </div>
                <input
                  type="text"
                  placeholder={isSriLankaTenant ? 'e.g. FO002499 (leave blank if OFFLINE)' : 'e.g. ERP-MAT-0412'}
                  value={itemClientCode}
                  onChange={(e) => setItemClientCode(e.target.value.toUpperCase())}
                  className="w-full px-3.5 py-2 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-mono uppercase bg-slate-50/50 dark:bg-slate-800/50 dark:text-white focus:ring-4 focus:ring-indigo-500/10 focus:border-indigo-500 focus:outline-none transition-all"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Item Name *</label>
                <input
                  type="text"
                  placeholder={itemClassification === 'Machinery' ? 'e.g. Caterpillar 320 Hydraulic Excavator' : 'Full material specification'}
                  value={itemName}
                  onChange={(e) => setItemName(e.target.value)}
                  className="w-full px-3.5 py-2.5 border border-slate-200 dark:border-slate-700 rounded-xl text-xs bg-slate-50/50 dark:bg-slate-800/50 dark:text-white focus:ring-4 focus:ring-slate-900/5 focus:border-slate-900 focus:outline-none transition-all"
                  required
                />
              </div>

              {/* Category */}
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">Category *</label>
                  {itemClassification === 'Machinery' ? (
                    <div className="flex items-center gap-1.5">
                      {isCentralAdmin ? (
                        <button
                          type="button"
                          onClick={() => setShowAddCategoryModal(!showAddCategoryModal)}
                          className="inline-flex items-center gap-1 text-[11px] font-bold text-amber-900 dark:text-amber-200 bg-amber-100/90 dark:bg-amber-950/70 hover:bg-amber-200 border border-amber-300 dark:border-amber-800/80 px-2.5 py-0.5 rounded-lg transition-all cursor-pointer shadow-2xs"
                        >
                          <Plus className="w-3 h-3 text-amber-600 dark:text-amber-400" />
                          <span>Add Machinery Category</span>
                        </button>
                      ) : (
                        <span className="text-[10px] text-amber-700 dark:text-amber-400 font-bold">Standard Fleet Equipment</span>
                      )}
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setShowAddMaterialCategoryModal(!showAddMaterialCategoryModal)}
                      className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-900 dark:text-emerald-200 bg-emerald-50 dark:bg-emerald-950/70 hover:bg-emerald-100 border border-emerald-200 dark:border-emerald-800/80 px-2.5 py-0.5 rounded-lg transition-all cursor-pointer shadow-2xs"
                    >
                      <Plus className="w-3 h-3 text-emerald-600 dark:text-emerald-400" />
                      <span>Add New</span>
                    </button>
                  )}
                </div>

                {itemClassification === 'Machinery' ? (
                  <div className="space-y-2">
                    {/* Add Custom Category Inline Sub-Form for Admin */}
                    {isCentralAdmin && showAddCategoryModal && (
                      <div className="p-3 bg-amber-50/90 dark:bg-amber-950/40 border border-amber-300 dark:border-amber-800/80 rounded-xl space-y-2 animate-in fade-in slide-in-from-top-1">
                        <div className="flex items-center justify-between text-[11px] font-bold text-amber-900 dark:text-amber-300">
                          <span>Add New Machinery Category (Admin)</span>
                          <button
                            type="button"
                            onClick={() => setShowAddCategoryModal(false)}
                            className="text-amber-700 hover:text-amber-950 dark:hover:text-white p-0.5 cursor-pointer"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        </div>
                        <div className="flex gap-2">
                          <input
                            type="text"
                            placeholder="e.g. Crane & Boom Truck, Drilling Rig, Mobile Pump"
                            value={newCustomCategoryName}
                            onChange={(e) => setNewCustomCategoryName(e.target.value)}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') {
                                e.preventDefault();
                                handleAddCustomMachineryCategory(e);
                              }
                            }}
                            className="flex-1 px-3 py-1.5 border border-amber-300 dark:border-amber-700 rounded-lg text-xs bg-white dark:bg-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-amber-500 font-medium"
                            autoFocus
                          />
                          <button
                            type="button"
                            onClick={handleAddCustomMachineryCategory}
                            className="px-3 py-1.5 bg-amber-600 hover:bg-amber-500 text-white font-bold rounded-lg text-xs shadow-2xs cursor-pointer active:scale-95"
                          >
                            Save Category
                          </button>
                        </div>
                      </div>
                    )}

                    <div className="flex flex-wrap gap-1.5">
                      {allMachineryCategories.map((cat) => {
                        const isCustom = customMachineryCategories.includes(cat);
                        const isSelected = itemCategory === cat;

                        return (
                          <div key={cat} className="inline-flex items-center">
                            <button
                              type="button"
                              onClick={() => {
                                setItemCategory(cat);
                                setItemIsSerialized(defaultIsSerializedForCategory(cat, itemClassification));
                              }}
                              className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border transition-all cursor-pointer flex items-center gap-1 ${
                                isSelected
                                  ? 'bg-amber-600 text-white border-amber-600 shadow-2xs'
                                  : 'bg-amber-50/70 dark:bg-amber-950/40 border-amber-200 dark:border-amber-900/60 text-amber-900 dark:text-amber-200 hover:bg-amber-100'
                              }`}
                            >
                              <span>{cat}</span>
                              {isCustom && (
                                <span className="text-[9px] bg-amber-700/20 text-amber-900 dark:text-amber-300 px-1 rounded font-normal">custom</span>
                              )}
                            </button>
                            {isCustom && isCentralAdmin && (
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  handleRemoveCustomMachineryCategory(cat);
                                }}
                                className="ml-1 p-0.5 text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 rounded cursor-pointer transition-colors"
                                title={`Remove custom category "${cat}"`}
                              >
                                <X className="w-3 h-3" />
                              </button>
                            )}
                          </div>
                        );
                      })}
                    </div>
                    <input
                      type="text"
                      placeholder="Or specify custom category..."
                      value={itemCategory}
                      onChange={(e) => {
                        setItemCategory(e.target.value);
                        setItemIsSerialized(defaultIsSerializedForCategory(e.target.value, itemClassification));
                      }}
                      className="w-full px-3.5 py-2.5 border border-slate-200 dark:border-slate-700 rounded-xl text-xs bg-slate-50/50 dark:bg-slate-800/50 dark:text-white focus:ring-4 focus:ring-slate-900/5 focus:border-slate-900 focus:outline-none transition-all"
                      required
                    />
                  </div>
                ) : (
                  <div className="space-y-2">
                    <select
                      value={allMaterialCategories.includes(itemCategory) ? itemCategory : defaultIndustryMaterialCategory}
                      onChange={(e) => {
                        if (e.target.value === '__add_new__') {
                          setShowAddMaterialCategoryModal(true);
                          return;
                        }
                        setItemCategory(e.target.value);
                        setItemIsSerialized(defaultIsSerializedForCategory(e.target.value, itemClassification));
                      }}
                      className="w-full px-3.5 py-2.5 border border-slate-200 dark:border-slate-700 rounded-xl text-xs bg-white dark:bg-slate-800 dark:text-white focus:ring-4 focus:ring-slate-900/5 focus:border-slate-900 focus:outline-none transition-all font-medium"
                    >
                      <optgroup label={`${activeIndustryProfile.shortLabel} Categories`}>
                        {allowedItemCategories.primary.map((cat) => (
                          <option key={cat} value={cat}>
                            {cat}
                          </option>
                        ))}
                      </optgroup>
                      <optgroup label="Universal Materials & Tools">
                        {allowedItemCategories.general.map((cat) => (
                          <option key={cat} value={cat}>
                            {cat}
                          </option>
                        ))}
                      </optgroup>
                      {customAndCatalogMaterialCategories.length > 0 && (
                        <optgroup label="Custom / Existing Categories">
                          {customAndCatalogMaterialCategories.map((cat) => (
                            <option key={cat} value={cat}>
                              {cat}
                            </option>
                          ))}
                        </optgroup>
                      )}
                      <option value="__add_new__">+ Add New Category...</option>
                    </select>

                    {showAddMaterialCategoryModal && (
                      <div className="p-3 bg-emerald-50/90 dark:bg-emerald-950/40 border border-emerald-300 dark:border-emerald-800/80 rounded-xl space-y-2 animate-in fade-in slide-in-from-top-1">
                        <div className="flex items-center justify-between text-[11px] font-bold text-emerald-900 dark:text-emerald-300">
                          <span>Add New Category</span>
                          <button
                            type="button"
                            onClick={() => setShowAddMaterialCategoryModal(false)}
                            className="text-emerald-700 hover:text-emerald-950 dark:hover:text-white p-0.5 cursor-pointer"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        </div>
                        <div className="flex gap-2">
                          <input
                            type="text"
                            placeholder="Enter new category name..."
                            value={newCustomMaterialCategoryName}
                            onChange={(e) => setNewCustomMaterialCategoryName(e.target.value)}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') {
                                e.preventDefault();
                                handleAddCustomMaterialCategory(e, 'create');
                              }
                            }}
                            className="flex-1 px-3 py-1.5 border border-emerald-300 dark:border-emerald-700 rounded-lg text-xs bg-white dark:bg-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500 font-medium"
                            autoFocus
                          />
                          <button
                            type="button"
                            onClick={(e) => handleAddCustomMaterialCategory(e, 'create')}
                            className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-500 text-white font-bold rounded-lg text-xs shadow-2xs cursor-pointer active:scale-95 whitespace-nowrap"
                          >
                            Save &amp; Select
                          </button>
                        </div>
                        {customMaterialCategories.length > 0 && (
                          <div className="pt-1 border-t border-emerald-200/80 dark:border-emerald-800/60 flex flex-wrap gap-1.5">
                            {customMaterialCategories.map((cat) => (
                              <span
                                key={cat}
                                className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-white dark:bg-slate-900 border border-emerald-200 dark:border-emerald-700 text-emerald-900 dark:text-emerald-200"
                              >
                                <button
                                  type="button"
                                  onClick={() => setItemCategory(cat)}
                                  className="cursor-pointer hover:underline"
                                >
                                  {cat}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleRemoveCustomMaterialCategory(cat)}
                                  className="text-slate-400 hover:text-rose-600 cursor-pointer"
                                  title={`Remove "${cat}"`}
                                >
                                  <X className="w-2.5 h-2.5" />
                                </button>
                              </span>
                            ))}
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                )}
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Unit of Measure *</label>
                <select
                  value={itemUnit}
                  onChange={(e) => setItemUnit(e.target.value)}
                  className="w-full px-3.5 py-2.5 border border-slate-200 dark:border-slate-700 rounded-xl text-xs bg-white dark:bg-slate-800 dark:text-white focus:ring-4 focus:ring-slate-900/5 focus:border-slate-900 focus:outline-none transition-all font-medium"
                >
                  {itemClassification === 'Machinery' ? (
                    <>
                      {STANDARD_MACHINERY_UNITS.map((u) => (
                        <option key={u} value={u}>
                          {u} ({u === 'Nos' ? 'Numbers' : u === 'Pcs' ? 'Pieces' : u === 'Units' ? 'Equipment Units' : u})
                        </option>
                      ))}
                      <option value="custom">Other / Custom</option>
                    </>
                  ) : (
                    <>
                      <option value="pcs">pcs (Pieces)</option>
                      <option value="m">m (Meters)</option>
                      <option value="kg">kg (Kilograms)</option>
                      <option value="boxes">boxes (Boxes)</option>
                      <option value="bags">bags (Bags)</option>
                      <option value="sets">sets (Sets)</option>
                      <option value="coils">coils (Coils)</option>
                      <option value="drums">drums (Drums)</option>
                      <option value="pairs">pairs (Pairs)</option>
                      <option value="custom">Other / Custom</option>
                    </>
                  )}
                </select>
              </div>

              {itemUnit === 'custom' && (
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Specify Custom Unit</label>
                  <input
                    type="text"
                    placeholder="e.g. liters, cartons, pallets"
                    value={customUnit}
                    onChange={(e) => setCustomUnit(e.target.value)}
                    className="w-full px-3.5 py-2.5 border border-slate-200 dark:border-slate-700 rounded-xl text-xs bg-slate-50/50 dark:bg-slate-800/50 dark:text-white focus:ring-4 focus:ring-slate-900/5 focus:border-slate-900 focus:outline-none transition-all"
                    required
                  />
                </div>
              )}

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Unit Price ({config.currencySymbol})</label>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    value={itemPrice}
                    onChange={(e) => setItemPrice(e.target.value === '' ? '' : Number(e.target.value))}
                    className="w-full px-3.5 py-2.5 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-mono bg-slate-50/50 dark:bg-slate-800/50 dark:text-white focus:ring-4 focus:ring-slate-900/5 focus:border-slate-900 focus:outline-none transition-all"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Low Stock Alert Min</label>
                  <input
                    type="number"
                    min="1"
                    value={itemThreshold}
                    onChange={(e) => setItemThreshold(e.target.value === '' ? '' : Number(e.target.value))}
                    className="w-full px-3.5 py-2.5 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-mono bg-slate-50/50 dark:bg-slate-800/50 dark:text-white focus:ring-4 focus:ring-slate-900/5 focus:border-slate-900 focus:outline-none transition-all"
                  />
                </div>
              </div>

              <div className="p-3.5 bg-slate-50/90 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 rounded-xl space-y-2.5">
                <label className="flex items-start justify-between gap-3 cursor-pointer">
                  <div className="space-y-0.5">
                    <div className="text-xs font-bold text-slate-900 dark:text-white">
                      Serialized Asset Tracking (1-by-1 Serial Numbers)
                    </div>
                    <div className="text-[11px] text-slate-600 dark:text-slate-400 leading-snug">
                      Auto-enabled for Machinery, Tools &amp; Vehicles. Bulk PO ordering remains unchanged; individual Serial Numbers are entered during GRN / Inbound Receiving.
                    </div>
                  </div>
                  <input
                    type="checkbox"
                    checked={itemIsSerialized}
                    onChange={(e) => {
                      setItemIsSerialized(e.target.checked);
                      if (e.target.checked) setInitialReceivedQty('');
                    }}
                    className="mt-0.5 h-4 w-4 rounded border-slate-300 text-amber-600 focus:ring-amber-600 cursor-pointer shrink-0"
                  />
                </label>

                {itemIsSerialized ? (
                  <div className="px-3 py-2 rounded-lg bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800/70 text-[11px] font-medium text-amber-900 dark:text-amber-200">
                    Generic Item / Model only. Physical units and unique Serial Numbers / Asset IDs are captured at GRN / Inbound Receiving.
                  </div>
                ) : (
                  <div className="pt-2 border-t border-slate-200 dark:border-slate-700">
                    <label className="block text-xs font-bold text-emerald-950 dark:text-emerald-300 mb-1.5">
                      Initial Received Quantity (Optional — Auto-posted to Main Stock)
                    </label>
                    <input
                      type="number"
                      min="0"
                      step="any"
                      placeholder="0 (Optional opening stock in Main Warehouse)"
                      value={initialReceivedQty}
                      onChange={(e) => setInitialReceivedQty(e.target.value === '' ? '' : Number(e.target.value))}
                      className="w-full px-3.5 py-2 border border-emerald-300 dark:border-emerald-700 rounded-lg text-xs font-mono font-bold bg-white dark:bg-slate-900 text-slate-900 dark:text-white focus:ring-2 focus:ring-emerald-600 focus:outline-none"
                    />
                  </div>
                )}
              </div>

              <ItemImageUploader
                imageUrl={itemImageUrl}
                imageSizeKb={itemImageSizeKb}
                onChange={(url, kb) => {
                  setItemImageUrl(url);
                  setItemImageSizeKb(kb);
                }}
                onUploadSuccess={(url) => unsavedCreateItemImagesRef.current.add(url)}
                onUnsavedDiscarded={(url) => unsavedCreateItemImagesRef.current.delete(url)}
                compact
              />

              <div className="flex items-center gap-2.5 pt-1">
                <button
                  type="button"
                  onClick={handleClearItemForm}
                  className="px-4 py-2.5 border border-slate-200 dark:border-slate-700 rounded-full text-xs font-semibold text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-all flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
                  title="Clear all item form fields"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Clear</span>
                </button>
                <SplitActionButton
                  type="submit"
                  tone="emerald"
                  icon={Plus}
                  className="flex-1"
                >
                  Save Master Item
                </SplitActionButton>
              </div>
            </form>
          </div>
        ) : (
          <div className="lg:col-span-5 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-6 shadow-sm flex flex-col items-center justify-center text-center">
            <div className="w-12 h-12 rounded-2xl bg-slate-100 dark:bg-slate-800 flex items-center justify-center text-slate-500 mb-3">
              <Lock className="w-6 h-6" />
            </div>
            <h3 className="font-bold text-sm text-slate-900 dark:text-white">Master Item Catalog (Read-Only)</h3>
            <p className="text-xs text-slate-600 dark:text-slate-400 mt-1.5 max-w-sm leading-relaxed">
              Site branch personnel can view items, units, and codes. Adding or modifying master item specifications is managed by <strong>Super Admin Central</strong>.
            </p>
            <div className="mt-4 px-3 py-1.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-[11px] text-slate-500 dark:text-slate-400">
              Role: <strong className="text-slate-800 dark:text-slate-200">{actorDisplayName}</strong> ({currentUser.role})
            </div>
          </div>
        )}

        {/* Master Item List with Edit, Delete, Bulk Clear */}
        <div className="lg:col-span-7 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm flex flex-col overflow-hidden">
          <div className="p-4 border-b border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-slate-50/50 dark:bg-slate-800/40">
            <div className="flex items-center gap-2">
              <h2 className="font-bold text-sm text-slate-900 dark:text-white">Active Master Catalog</h2>
              <span className="text-xs text-slate-500 dark:text-slate-400 font-mono font-bold bg-slate-200 dark:bg-slate-700 px-2 py-0.5 rounded-full">
                {activeItems.length} active
              </span>
            </div>

            {/* Reservation Filter Ribbon Buttons */}
            <div className="flex flex-wrap items-center gap-2 py-1">
              <RibbonButton
                size="sm"
                tone="theme"
                icon={Layers}
                active={itemReservationFilter === 'all'}
                badge={activeItems.length}
                onClick={() => setItemReservationFilter('all')}
              >
                All
              </RibbonButton>
              <RibbonButton
                size="sm"
                tone="emerald"
                icon={Database}
                active={itemReservationFilter === 'general'}
                badge={activeItems.filter((i) => !i.isProjectReserved && (!i.reservedProjectId || i.reservedProjectId === 'none')).length}
                onClick={() => setItemReservationFilter('general')}
              >
                General
              </RibbonButton>
              <RibbonButton
                size="sm"
                tone="amber"
                icon={Target}
                active={itemReservationFilter === 'reserved'}
                badge={activeItems.filter((i) => i.isProjectReserved || (i.reservedProjectId && i.reservedProjectId !== 'none')).length}
                onClick={() => setItemReservationFilter('reserved')}
              >
                Reserved
              </RibbonButton>
            </div>

            <div className="flex items-center gap-2">
              {activeItems.length > 0 && (
                <button
                  type="button"
                  onClick={() =>
                    setLabelPrintItems(
                      selectedItemIds.length > 0
                        ? activeItems.filter((i) => selectedItemIds.includes(i.id))
                        : activeItems
                    )
                  }
                  className="px-3 py-1.5 bg-indigo-50 text-indigo-700 hover:bg-indigo-100 border border-indigo-200 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer"
                  title="Print Barcode Sticker Labels"
                >
                  <Printer className="w-3.5 h-3.5" />
                  <span>
                    Print Labels ({selectedItemIds.length > 0 ? selectedItemIds.length : activeItems.length})
                  </span>
                </button>
              )}
              {isCentralAdmin && (
                <>
                  {selectedItemIds.length > 0 && (
                    <button
                      onClick={handleBulkDeleteItems}
                      className="px-3 py-1.5 bg-rose-50 text-rose-700 hover:bg-rose-100 dark:bg-rose-950/40 dark:text-rose-400 border border-rose-200 dark:border-rose-900/50 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>Delete Selected ({selectedItemIds.length})</span>
                    </button>
                  )}
                  {activeItems.length > 0 && (
                    <button
                      onClick={handleClearAllItems}
                      className="px-3 py-1.5 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-rose-50 hover:text-rose-700 dark:hover:bg-rose-950/30 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition-all cursor-pointer"
                      title="Move all active items to Recycle Bin"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      <span>Clear All</span>
                    </button>
                  )}
                </>
              )}
            </div>
          </div>

            <div className="overflow-x-auto flex-1">
              <table className="w-full text-[13px] text-left table-auto">
                <thead className="bg-slate-100/70 dark:bg-slate-800/70 text-slate-700 dark:text-slate-300 font-bold uppercase text-xs tracking-wider border-b border-slate-200 dark:border-slate-800 sticky top-0 backdrop-blur-xs">
                  <tr>
                    <th className="py-3 pl-3 pr-2 w-9">
                      <input
                        type="checkbox"
                        checked={activeItems.length > 0 && selectedItemIds.length === activeItems.length}
                        onChange={(e) => {
                          if (e.target.checked) setSelectedItemIds(activeItems.map((i) => i.id));
                          else setSelectedItemIds([]);
                        }}
                        className="rounded border-slate-300 text-slate-900 focus:ring-slate-900 cursor-pointer"
                      />
                    </th>
                    <th className="py-3 px-2.5 whitespace-nowrap">Item Code</th>
                    <th className="py-3 px-3 min-w-[175px]">Item Name</th>
                    <th className="py-3 px-2.5 min-w-[125px]">Category</th>
                    <th className="py-3 px-2 text-center whitespace-nowrap">Unit</th>
                    <th className="py-3 px-3 text-right whitespace-nowrap">Main Stock</th>
                    <th className="py-3 pl-2 pr-3 text-right whitespace-nowrap w-[1%]">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60">
                  {filteredCatalogItems.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="py-12 text-center text-slate-400">
                        {activeItems.length === 0
                          ? 'No active items in catalog. Register an item on the left.'
                          : 'No items match the selected reservation filter.'}
                      </td>
                    </tr>
                  ) : (
                    masterItemsPagination.paginatedItems.map((i) => {
                      const mainStock = getMainWarehouseStock(i.id);
                      const isChecked = selectedItemIds.includes(i.id);
                      const itemFlowLock = getItemFlowLockStatus(i.id);

                      return (
                        <tr key={i.id} className={`hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors ${isChecked ? 'bg-slate-50/80 dark:bg-slate-800/60' : ''}`}>
                          <td
                            className={`py-3 pl-3 pr-2 align-middle ${
                              mainStock.availableBalance > 0 ? 'ledger-stripe-teal' : 'ledger-stripe-indigo'
                            }`}
                          >
                            <input
                              type="checkbox"
                              checked={isChecked}
                              onChange={() =>
                                setSelectedItemIds((prev) =>
                                  prev.includes(i.id) ? prev.filter((id) => id !== i.id) : [...prev, i.id]
                                )
                              }
                              className="rounded border-slate-300 text-slate-900 focus:ring-slate-900 cursor-pointer"
                            />
                          </td>
                          <td className="py-3 px-2.5 font-mono font-bold text-slate-900 dark:text-white align-middle">
                            <div className="text-xs leading-snug break-all">{i.itemCode}</div>
                            {i.barcode && (
                              <div className="text-[10px] font-mono text-emerald-700 dark:text-emerald-400 flex items-center gap-1 mt-0.5 break-all">
                                <ScanLine className="w-2.5 h-2.5 shrink-0" />
                                <span>{i.barcode}</span>
                              </div>
                            )}
                          </td>
                          <td className="py-3 px-3 text-slate-800 dark:text-slate-200 font-semibold whitespace-normal break-words align-middle" title={i.itemName}>
                            <div className="flex items-start gap-2.5">
                              {i.imageUrl && (
                                <img
                                  src={i.imageUrl}
                                  alt={i.itemName}
                                  className="w-9 h-9 rounded-lg object-cover border border-slate-200 dark:border-slate-700 bg-white shrink-0"
                                  title={`Compressed Image (${i.imageSizeKb ? `${i.imageSizeKb} KB` : '< 200KB'})`}
                                />
                              )}
                              <div className="min-w-0 flex-1">
                                <div className="flex flex-wrap items-center gap-1.5">
                                  <span>{i.itemName}</span>
                                  {isSerializedAssetItem(i) && (
                                    <span className="inline-flex items-center px-1.5 py-0.5 rounded bg-amber-100 dark:bg-amber-950/60 border border-amber-300 dark:border-amber-800 text-[10px] font-bold text-amber-900 dark:text-amber-300 whitespace-nowrap">
                                      Serialized
                                    </span>
                                  )}
                                </div>
                                {i.imageUrl && (
                                  <span className="inline-block mt-0.5 text-[9px] font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200 px-1.5 py-0.2 rounded">
                                    Photo: {i.imageSizeKb ? `${i.imageSizeKb} KB` : '<200 KB'}
                                  </span>
                                )}
                                {i.isProjectReserved && (
                                  <div className="mt-1">
                                    <span className="inline-flex items-center gap-1 text-[10px] font-bold text-amber-900 dark:text-amber-300 bg-amber-100/90 dark:bg-amber-950/70 border border-amber-300 dark:border-amber-800/80 px-2 py-0.5 rounded-md">
                                      <Target className="w-3 h-3 text-amber-600 dark:text-amber-400 shrink-0" />
                                      <span>Reserved: {i.reservedProjectName || i.reservedProjectId}</span>
                                    </span>
                                  </div>
                                )}
                              </div>
                            </div>
                          </td>
                          <td className="py-3 px-2.5 text-xs text-slate-600 dark:text-slate-400 font-medium whitespace-normal break-words align-middle">{i.category}</td>
                          <td className="py-3 px-2 text-center text-slate-600 dark:text-slate-400 whitespace-nowrap align-middle">{i.unit}</td>
                          <td className="py-3 px-3 text-right font-mono font-bold text-slate-900 dark:text-emerald-400 whitespace-nowrap align-middle">
                            {formatNumber(mainStock.availableBalance)}
                          </td>
                          <td className="py-3 pl-2 pr-3 text-right whitespace-nowrap align-middle">
                            <div className="inline-flex items-center justify-end gap-1">
                              <button
                                type="button"
                                onClick={() => setLabelPrintItems([i])}
                                className="p-1.5 rounded-lg text-emerald-600 hover:text-emerald-800 hover:bg-emerald-50 dark:hover:bg-emerald-950/40 transition-colors cursor-pointer"
                                title="Print Barcode Label"
                              >
                                <ScanLine className="w-3.5 h-3.5" />
                              </button>
                              {isCentralAdmin ? (
                                <>
                                  <button
                                    onClick={() => setEditingItem({ ...i })}
                                    className="p-1.5 rounded-lg text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                                    title="Edit Item"
                                  >
                                    <Edit2 className="w-3.5 h-3.5" />
                                  </button>
                                  <button
                                    onClick={() => handleDeleteItem(i)}
                                    className={`p-1.5 rounded-lg transition-colors cursor-pointer ${
                                      itemFlowLock.isLocked
                                        ? 'text-amber-500/80 hover:text-rose-600 hover:bg-amber-50 dark:hover:bg-amber-950/40'
                                        : 'text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40'
                                    }`}
                                    title={
                                      itemFlowLock.isLocked
                                        ? `Locked (${itemFlowLock.summaryText}) — Cannot delete once inventory flow has started`
                                        : 'Move to Recycle Bin (Soft Delete)'
                                    }
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                </>
                              ) : (
                                <span className="text-[10px] text-slate-400 font-medium">Read-Only</span>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
            <TablePaginationBar pagination={masterItemsPagination} itemLabel="items" />
          </div>
        </div>
        </div>
      )}

      {/* TAB 2: ADD & MANAGE SITES */}
      {activeTab === 'sites' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Site Creation Form */}
          {isCentralAdmin ? (
            <div className="lg:col-span-5 bg-white/90 dark:bg-slate-900/90 backdrop-blur-xl rounded-3xl border border-white/90 dark:border-slate-800 ring-1 ring-slate-900/[0.06] p-6 shadow-[0_12px_34px_-12px_rgba(15,23,42,0.12)] transition-all">
              <div className="flex items-center justify-between pb-4 mb-5 border-b border-slate-200/70 dark:border-slate-800">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-slate-900 to-slate-800 dark:from-emerald-600 dark:to-teal-700 text-emerald-400 dark:text-white flex items-center justify-center shadow-md shadow-slate-900/15 shrink-0">
                    <Building className="w-5 h-5" />
                  </div>
                  <div>
                    <div className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-400">
                      Branch & Depot Registry
                    </div>
                    <h2 className="font-extrabold text-base text-slate-900 dark:text-white tracking-tight">
                      Register New Site Branch
                    </h2>
                  </div>
                </div>
                <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                  Location Setup
                </span>
              </div>

              {/* Site Branch Quota Meter & Add-On Prompt */}
              {!branchQuota.isMasterTenant && (
                <div
                  className={`mb-5 rounded-2xl border p-3.5 text-xs space-y-2 ${
                    branchQuota.isAtLimit
                      ? 'bg-amber-50/90 dark:bg-amber-950/35 border-amber-300 dark:border-amber-700/70'
                      : 'bg-slate-50/90 dark:bg-slate-800/50 border-slate-200 dark:border-slate-700/80'
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                      <Building className={`w-3.5 h-3.5 ${branchQuota.isAtLimit ? 'text-amber-600 dark:text-amber-400' : 'text-emerald-600 dark:text-emerald-400'}`} />
                      <span>
                        Site Branch Quota: {branchQuota.activeBranchCount} / {branchQuota.maxAllowedBranches} Active
                      </span>
                    </div>
                    <span
                      className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold ${
                        branchQuota.isAtLimit
                          ? 'bg-amber-200/80 text-amber-950 dark:bg-amber-500/20 dark:text-amber-300'
                          : 'bg-emerald-100 text-emerald-800 dark:bg-emerald-500/20 dark:text-emerald-300'
                      }`}
                    >
                      {branchQuota.isAtLimit
                        ? 'Limit Reached'
                        : `${branchQuota.remainingBranchSlots} Slot${branchQuota.remainingBranchSlots === 1 ? '' : 's'} Free`}
                    </span>
                  </div>
                  <div className="w-full h-1.5 rounded-full bg-slate-200 dark:bg-slate-700 overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all ${
                        branchQuota.isAtLimit ? 'bg-amber-500' : 'bg-emerald-500'
                      }`}
                      style={{
                        width: `${Math.min(
                          100,
                          Math.round(
                            (branchQuota.activeBranchCount / Math.max(1, branchQuota.maxAllowedBranches)) * 100
                          )
                        )}%`,
                      }}
                    />
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-600 dark:text-slate-300">
                    <span>
                      Base plan: <strong>{branchQuota.includedBranches} Branches</strong> + 1 Central HQ
                      {branchQuota.extraSiteSlots > 0 ? ` (+${branchQuota.extraSiteSlots} Extra)` : ''}. Teams &amp; Users Unlimited.
                    </span>
                    <button
                      type="button"
                      onClick={handleOpenExtraSiteUpgradeModal}
                      className="font-extrabold text-emerald-700 dark:text-emerald-400 hover:underline cursor-pointer whitespace-nowrap"
                    >
                      + Add Extra Site (+${pricingMetrics.extraSiteMonthlyPriceClean}/mo)
                    </button>
                  </div>
                </div>
              )}

              {(siteQuotaError || (!branchQuota.isMasterTenant && branchQuota.isAtLimit)) && (
                <div className="mb-4 p-3.5 rounded-2xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800/70 text-xs text-rose-900 dark:text-rose-200 space-y-2">
                  <div className="flex items-start gap-2 font-bold">
                    <AlertTriangle className="w-4 h-4 text-rose-600 dark:text-rose-400 shrink-0 mt-0.5" />
                    <span>
                      {siteQuotaError ||
                        `You have reached your ${branchQuota.maxAllowedBranches}-branch limit (${branchQuota.includedBranches} included${
                          branchQuota.extraSiteSlots > 0 ? ` + ${branchQuota.extraSiteSlots} extra` : ''
                        }).`}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={handleOpenExtraSiteUpgradeModal}
                    className="w-full py-2 px-3 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl text-xs font-extrabold transition cursor-pointer shadow-xs"
                  >
                    Unlock Extra Site Branch Slot (+${pricingMetrics.extraSiteMonthlyPriceFormatted}/mo)
                  </button>
                </div>
              )}

              <form onSubmit={handleCreateSite} className="space-y-4">
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
                    Branch Hierarchy Level *
                  </label>
                  <div className="grid grid-cols-2 gap-2 p-1 rounded-2xl bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700">
                    <button
                      type="button"
                      onClick={() => {
                        setSiteTier('regional');
                        setParentSiteId('');
                      }}
                      className={`py-2 px-3 rounded-xl text-xs font-bold transition-all cursor-pointer text-center ${
                        siteTier === 'regional'
                          ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs ring-1 ring-slate-900/10'
                          : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                      }`}
                    >
                      Regional Site Branch
                      <span className="block text-[10px] font-medium text-emerald-700 dark:text-emerald-400">
                        Supplied by Central HQ
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setSiteTier('subsite');
                        if (!parentSiteId && regionalBranches[0]) {
                          setParentSiteId(regionalBranches[0].id);
                        }
                      }}
                      className={`py-2 px-3 rounded-xl text-xs font-bold transition-all cursor-pointer text-center ${
                        siteTier === 'subsite'
                          ? 'bg-white dark:bg-slate-900 text-sky-900 dark:text-sky-300 shadow-xs ring-1 ring-sky-600/20'
                          : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                      }`}
                    >
                      Sub-Site Branch
                      <span className="block text-[10px] font-medium text-sky-700 dark:text-sky-400">
                        Supplied by Site Branch
                      </span>
                    </button>
                  </div>
                </div>

                {siteTier === 'subsite' && (
                  <div className="p-3.5 rounded-2xl bg-sky-50/80 dark:bg-sky-950/30 border border-sky-200 dark:border-sky-800/70 space-y-2">
                    <label className="block text-xs font-bold text-sky-950 dark:text-sky-200">
                      Parent Regional Site Branch *
                    </label>
                    {regionalBranches.length === 0 ? (
                      <div className="text-xs text-amber-800 dark:text-amber-300 font-medium">
                        No Regional Site Branches registered yet. Register at least one Regional Site Branch first before adding a Sub-Site Branch.
                      </div>
                    ) : (
                      <select
                        value={parentSiteId}
                        onChange={(e) => setParentSiteId(e.target.value)}
                        className="w-full px-3.5 py-2.5 border border-sky-300 dark:border-sky-700 rounded-xl text-xs bg-white dark:bg-slate-900 dark:text-white focus:ring-4 focus:ring-sky-500/15 focus:border-sky-600 focus:outline-none font-bold"
                        required
                      >
                        <option value="">-- Select Parent Regional Site Branch --</option>
                        {regionalBranches.map((rb) => (
                          <option key={rb.id} value={rb.id}>
                            {rb.name} ({rb.location})
                          </option>
                        ))}
                      </select>
                    )}
                    <p className="text-[11px] text-sky-800 dark:text-sky-300 leading-relaxed">
                      Stock for this Sub-Site will be issued by &amp; returned to its Parent Regional Site Branch. Field teams can be registered inside this Sub-Site normally.
                    </p>
                  </div>
                )}

                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
                    {siteTier === 'subsite' ? 'Sub-Site Branch Name *' : 'Site Branch Name *'}
                  </label>
                  <input
                    type="text"
                    placeholder={
                      siteTier === 'subsite'
                        ? 'e.g. Dambulla Field Sub-Yard, Galewela Mini-Depot'
                        : 'e.g. Matale Regional Depot, Kandy Operations Yard'
                    }
                    value={siteName}
                    onChange={(e) => setSiteName(e.target.value)}
                    className="w-full px-4 py-2.5 border border-slate-200/90 dark:border-slate-700 rounded-2xl text-xs font-medium bg-slate-50/70 dark:bg-slate-800/60 dark:text-white focus:bg-white focus:ring-4 focus:ring-emerald-500/10 focus:border-emerald-600 focus:outline-none transition-all"
                    required
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
                    Supervisor / Branch Manager *
                  </label>
                  <select
                    value={isCustomAddSupervisor ? '__custom__' : siteSupervisor}
                    onChange={(e) => {
                      const val = e.target.value;
                      if (val === '__custom__') {
                        const prevSupId = siteSupervisorUserId;
                        setIsCustomAddSupervisor(true);
                        setSiteSupervisor('');
                        setSiteSupervisorUserId('');
                        if (prevSupId) {
                          setNewSiteAssignedUserIds((prev) => prev.filter((id) => id !== prevSupId));
                        }
                      } else {
                        const prevSupId = siteSupervisorUserId;
                        setIsCustomAddSupervisor(false);
                        setSiteSupervisor(val);
                        const matchedUser = activeUsers.find(
                          (u) => u.fullName.trim().toLowerCase() === val.trim().toLowerCase()
                        );
                        setSiteSupervisorUserId(matchedUser?.id || '');
                        setNewSiteAssignedUserIds((prev) => {
                          const withoutPrev = prevSupId ? prev.filter((id) => id !== prevSupId) : prev;
                          if (matchedUser && !isUserAllSites(matchedUser)) {
                            return Array.from(new Set([...withoutPrev, matchedUser.id]));
                          }
                          return withoutPrev;
                        });
                      }
                    }}
                    className="w-full px-4 py-2.5 border border-slate-200/90 dark:border-slate-700 rounded-2xl text-xs bg-slate-50/70 dark:bg-slate-800/60 dark:text-white focus:bg-white focus:ring-4 focus:ring-emerald-500/10 focus:border-emerald-600 focus:outline-none transition-all font-medium"
                    required={!isCustomAddSupervisor}
                  >
                    <option value="">-- Select Registered Supervisor / Manager --</option>
                    {activeUsers.map((u) => {
                      const curSiteCount = isUserAllSites(u)
                        ? 'All Sites'
                        : `${getUserAssignedSiteIds(u, activeSites).length} site(s)`;
                      return (
                        <option key={u.id} value={u.fullName}>
                          {u.fullName} (@{u.username} · {curSiteCount})
                        </option>
                      );
                    })}
                    {siteSupervisor && !isCustomAddSupervisor && !activeUsers.some((u) => u.fullName.toLowerCase() === siteSupervisor.toLowerCase()) && (
                      <option value={siteSupervisor}>{siteSupervisor} (Custom)</option>
                    )}
                    <option value="__custom__">Enter Custom / Unregistered Supervisor Name...</option>
                  </select>

                  {isCustomAddSupervisor && (
                    <div className="mt-2 space-y-1.5">
                      <input
                        type="text"
                        placeholder="Type custom supervisor full name..."
                        value={siteSupervisor}
                        onChange={(e) => setSiteSupervisor(e.target.value)}
                        className="w-full px-4 py-2.5 border border-amber-300 dark:border-amber-700/60 rounded-2xl text-xs focus:ring-4 focus:ring-amber-500/10 focus:border-amber-500 focus:outline-none bg-amber-50/60 dark:bg-amber-950/30 dark:text-white font-medium"
                        required
                      />
                      <div className="rounded-xl border border-emerald-200/80 dark:border-emerald-800/60 bg-emerald-50/70 dark:bg-emerald-950/30 px-3 py-2 text-[11px] text-emerald-800 dark:text-emerald-300 leading-snug">
                        <strong>Auto-User Sync:</strong> This supervisor will automatically be registered as a{' '}
                        <strong>Branch Admin</strong> system user linked to this site (default pass:{' '}
                        <span className="font-mono font-bold">pass123</span>). You can edit their email, password &amp; details anytime under <strong>Add &amp; Manage Users</strong>.
                      </div>
                    </div>
                  )}

                  {!isCustomAddSupervisor && siteSupervisorUserId && (() => {
                    const matchedSupUser = activeUsers.find((u) => u.id === siteSupervisorUserId);
                    const supHist = matchedSupUser
                      ? getUserCompleteSiteAssignmentHistory(matchedSupUser, activeSites)
                      : [];
                    return (
                      <div className="mt-2 rounded-xl border border-slate-200/90 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-800/40 p-2.5 space-y-1.5 text-[11px]">
                        <div className="font-medium text-emerald-700 dark:text-emerald-400">
                          This site will be automatically linked to {siteSupervisor}&apos;s user account.
                        </div>
                        {supHist.length > 0 && (
                          <div className="pt-1.5 border-t border-slate-200/70 dark:border-slate-700/60 space-y-1">
                            <div className="font-bold text-slate-600 dark:text-slate-300 flex items-center gap-1">
                              <History className="w-3 h-3 text-slate-500" />
                              <span>{siteSupervisor}&apos;s Site Assignment History ({supHist.length})</span>
                            </div>
                            <div className="space-y-0.5 max-h-24 overflow-y-auto">
                              {supHist.map((rec) => (
                                <div key={rec.id} className="flex items-center justify-between gap-2 text-[10px]">
                                  <span className="font-semibold text-slate-800 dark:text-slate-200 truncate">
                                    {rec.siteName} · {rec.assignmentRole}
                                  </span>
                                  <span className="font-mono tabular-nums text-slate-500 dark:text-slate-400 shrink-0">
                                    {formatDate(rec.startDate)} → {rec.endDate ? formatDate(rec.endDate) : 'Active'}
                                  </span>
                                </div>
                              ))}
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })()}
                </div>

                {/* Additional Branch Users Multi-Assign on Site Creation */}
                {activeUsers.some((u) => !isUserAllSites(u)) && (
                  <div>
                    <div className="flex items-center justify-between mb-1.5">
                      <label className="block text-xs font-bold text-slate-700 dark:text-slate-300">
                        Assign Branch System Users
                      </label>
                      <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                        {newSiteAssignedUserIds.length} selected
                      </span>
                    </div>
                    <div className="max-h-36 overflow-y-auto rounded-2xl border border-slate-200/90 dark:border-slate-700 bg-slate-50/60 dark:bg-slate-800/40 divide-y divide-slate-200/60 dark:divide-slate-700/60">
                      {activeUsers
                        .filter((u) => !isUserAllSites(u))
                        .map((u) => {
                          const checked = newSiteAssignedUserIds.includes(u.id);
                          const isSelectedSup = !isCustomAddSupervisor && siteSupervisorUserId === u.id;
                          const existingCount = getUserAssignedSiteIds(u, activeSites).length;
                          return (
                            <label
                              key={u.id}
                              className={`flex items-center justify-between gap-2 px-3.5 py-2 text-xs cursor-pointer transition-colors ${
                                checked
                                  ? 'bg-emerald-50/70 dark:bg-emerald-950/30'
                                  : 'hover:bg-white/80 dark:hover:bg-slate-800/70'
                              }`}
                            >
                              <div className="flex items-center gap-2.5 min-w-0">
                                <input
                                  type="checkbox"
                                  checked={checked || isSelectedSup}
                                  disabled={isSelectedSup}
                                  onChange={() => {
                                    setNewSiteAssignedUserIds((prev) =>
                                      prev.includes(u.id)
                                        ? prev.filter((id) => id !== u.id)
                                        : [...prev, u.id]
                                    );
                                  }}
                                  className="rounded border-slate-300 text-emerald-600 focus:ring-emerald-500 cursor-pointer"
                                />
                                <div className="min-w-0">
                                  <div className="font-bold text-slate-900 dark:text-white break-words leading-snug">
                                    {u.fullName}
                                    {isSelectedSup && (
                                      <span className="ml-1.5 text-[10px] font-semibold text-emerald-700 dark:text-emerald-400">
                                        · Supervisor
                                      </span>
                                    )}
                                  </div>
                                  <div className="text-[10px] text-slate-500 dark:text-slate-400 break-words leading-snug mt-0.5">
                                    @{u.username} · {u.role} · Currently {existingCount} site(s)
                                  </div>
                                </div>
                              </div>
                            </label>
                          );
                        })}
                    </div>
                  </div>
                )}

                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
                    Geographic Location / Address *
                  </label>
                  <input
                    type="text"
                    placeholder="Town, district, grid address, or depot code"
                    value={siteLocation}
                    onChange={(e) => setSiteLocation(e.target.value)}
                    className="w-full px-4 py-2.5 border border-slate-200/90 dark:border-slate-700 rounded-2xl text-xs font-medium bg-slate-50/70 dark:bg-slate-800/60 dark:text-white focus:bg-white focus:ring-4 focus:ring-emerald-500/10 focus:border-emerald-600 focus:outline-none transition-all"
                    required
                  />
                </div>

                <SiteMapLocationPickerField
                  required
                  label="Google Maps Location Pin"
                  modalTitle="Pin New Site Branch Location on Google Maps"
                  value={{
                    latitude: siteLatitude,
                    longitude: siteLongitude,
                    mapUrl: siteMapUrl,
                    placeId: sitePlaceId,
                  }}
                  onChange={(loc) => {
                    setSiteLatitude(loc.latitude);
                    setSiteLongitude(loc.longitude);
                    setSiteMapUrl(loc.mapUrl);
                    setSitePlaceId(loc.placeId);
                    if (!siteLocation.trim() && loc.formattedAddress) {
                      setSiteLocation(loc.formattedAddress);
                    }
                  }}
                />

                <div>
                  <div className="flex items-center justify-between gap-1 mb-1.5">
                    <label className="block text-xs font-bold text-slate-700 dark:text-slate-300">
                      Branch Contact Number
                    </label>
                    <PhoneCountryBadge value={sitePhone} />
                  </div>
                  <input
                    type="tel"
                    placeholder={detectActivePhoneCountry({ phoneValue: sitePhone }).localPlaceholder}
                    value={sitePhone}
                    onChange={(e) => setSitePhone(enforceCountryPhoneInput(e.target.value))}
                    className="w-full px-4 py-2.5 border border-slate-200/90 dark:border-slate-700 rounded-2xl text-xs font-mono tabular-nums bg-slate-50/70 dark:bg-slate-800/60 dark:text-white focus:bg-white focus:ring-4 focus:ring-emerald-500/10 focus:border-emerald-600 focus:outline-none transition-all"
                  />
                </div>

                {/* Optional Stores Contact Override (used in FOC Store Location Directory) */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-3 rounded-2xl border border-slate-200/80 dark:border-slate-700/80 bg-slate-50/60 dark:bg-slate-800/40">
                  <div>
                    <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 mb-1">
                      Stores Contact Person <span className="text-slate-400 font-normal">(Optional)</span>
                    </label>
                    <input
                      type="text"
                      placeholder="Defaults to Site Supervisor"
                      value={siteStoresContactPerson}
                      onChange={(e) => setSiteStoresContactPerson(e.target.value)}
                      className="w-full px-3 py-2 border border-slate-200 dark:border-slate-700 rounded-xl text-xs bg-white dark:bg-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500/30"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 mb-1">
                      Stores Contact Phone <span className="text-slate-400 font-normal">(Optional)</span>
                    </label>
                    <input
                      type="tel"
                      placeholder="Defaults to Branch Phone"
                      value={siteStoresContactPhone}
                      onChange={(e) => setSiteStoresContactPhone(enforceCountryPhoneInput(e.target.value))}
                      className="w-full px-3 py-2 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-mono bg-white dark:bg-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500/30"
                    />
                  </div>
                </div>

                <div className="flex items-center gap-2.5 pt-2">
                  <button
                    type="button"
                    onClick={handleClearSiteForm}
                    className="px-4 py-2.5 border border-slate-200 dark:border-slate-700 rounded-full text-xs font-semibold text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-all flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap"
                    title="Clear all site form fields"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>Clear</span>
                  </button>
                  <SplitActionButton
                    type="submit"
                    tone="sky"
                    icon={Plus}
                    className="flex-1"
                  >
                    Register Site Branch
                  </SplitActionButton>
                </div>
              </form>
            </div>
          ) : (
            <div className="lg:col-span-5 bg-white/90 dark:bg-slate-900/90 backdrop-blur-xl rounded-3xl border border-slate-200 dark:border-slate-800 p-6 shadow-sm flex flex-col items-center justify-center text-center">
              <div className="w-12 h-12 rounded-2xl bg-slate-100 dark:bg-slate-800 flex items-center justify-center text-slate-500 mb-3">
                <Lock className="w-6 h-6" />
              </div>
              <h3 className="font-bold text-sm text-slate-900 dark:text-white">Site Branch Setup (Read-Only)</h3>
              <p className="text-xs text-slate-600 dark:text-slate-400 mt-1.5 max-w-sm leading-relaxed">
                Branch creation, supervisor assignment, and location configurations are managed exclusively by <strong>Super Admin Central</strong>.
              </p>
              <div className="mt-4 px-3 py-1.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-[11px] text-slate-500 dark:text-slate-400">
                Logged in as: <strong className="text-slate-800 dark:text-slate-200">{actorDisplayName}</strong> ({currentUser.role})
              </div>
            </div>
          )}

          {/* Sites Grid with High-Craft Liquid Glass Cards */}
          <div className="lg:col-span-7 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3 bg-white/75 dark:bg-slate-900/75 backdrop-blur-xl rounded-2xl px-4 py-3 border border-white/85 dark:border-slate-800 ring-1 ring-slate-900/[0.05] shadow-xs">
              <div className="flex items-center gap-2.5">
                <div className="w-2 h-5 rounded-full bg-emerald-500" />
                <h2 className="font-extrabold text-sm text-slate-900 dark:text-white tracking-tight">
                  Current Operational Sites
                </h2>
                <span className="text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums font-bold">
                  · {activeSites.length} Registered
                </span>
              </div>
              <div className="flex items-center gap-2">
                {activeSites.some((s) => hasSiteMapCoordinates(s)) && (
                  <button
                    type="button"
                    onClick={() => setShowAllSitesMapModal(true)}
                    className="px-3 py-1.5 bg-blue-50 text-blue-700 hover:bg-blue-100 dark:bg-blue-950/40 dark:text-blue-300 border border-blue-200 dark:border-blue-800/60 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer whitespace-nowrap"
                  >
                    <MapPin className="w-3.5 h-3.5" />
                    <span>View All on Map</span>
                  </button>
                )}
                {isCentralAdmin && (
                  <>
                    {selectedSiteIds.length > 0 && (
                      <button
                        onClick={handleBulkDeleteSites}
                        className="px-3 py-1.5 bg-rose-50 text-rose-700 hover:bg-rose-100 dark:bg-rose-950/40 dark:text-rose-400 border border-rose-200 dark:border-rose-900/50 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer whitespace-nowrap"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>Delete Selected ({selectedSiteIds.length})</span>
                      </button>
                    )}
                    {activeSites.filter((s) => !s.isMainWarehouse).length > 0 && (
                      <button
                        onClick={handleClearAllSites}
                        className="px-3 py-1.5 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-rose-50 hover:text-rose-700 dark:hover:bg-rose-950/30 border border-slate-200/90 dark:border-slate-700 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition-all cursor-pointer shadow-2xs whitespace-nowrap"
                        title="Move branch sites to Recycle Bin"
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                        <span>Clear All Sites</span>
                      </button>
                    )}
                  </>
                )}
              </div>
            </div>

            {/* Interactive Visual Branch Hierarchy Flow Chart */}
            {activeSites.length > 0 && (() => {
              const hqSiteNode = activeSites.find((s) => s.isMainWarehouse);
              const regionalNodes = hierarchicalSites.filter((s) => !s.isMainWarehouse && !isSubSite(s));
              const totalSubCount = hierarchicalSites.filter((s) => isSubSite(s)).length;

              const scrollToSiteCard = (siteId: string) => {
                const el = document.getElementById(`site-card-${siteId}`);
                if (el) {
                  el.scrollIntoView({ behavior: 'smooth', block: 'center' });
                }
              };

              return (
                <div className="bg-white/85 dark:bg-slate-900/85 backdrop-blur-xl rounded-2xl border border-slate-200/90 dark:border-slate-800 p-4 shadow-xs space-y-3.5">
                  <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-slate-200/70 dark:border-slate-800">
                    <div className="flex items-center gap-2">
                      <div className="w-7 h-7 rounded-lg bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 flex items-center justify-center shrink-0">
                        <GitBranch className="w-4 h-4" />
                      </div>
                      <div>
                        <h3 className="text-xs font-extrabold text-slate-900 dark:text-white tracking-tight">
                          Company Branch & Sub-Site Flow Map
                        </h3>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400">
                          Click any branch node to jump straight to its details · Central HQ → Regional Branches → Linked Sub-Sites
                        </p>
                      </div>
                    </div>
                    <div className="text-[11px] font-mono tabular-nums font-bold text-slate-500 dark:text-slate-400">
                      {regionalNodes.length} Regional · {totalSubCount} Sub-Site{totalSubCount === 1 ? '' : 's'}
                    </div>
                  </div>

                  {/* Flow Diagram Nodes */}
                  <div className="flex flex-col gap-3">
                    {hqSiteNode && (
                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={() => scrollToSiteCard(hqSiteNode.id)}
                          className="inline-flex items-center gap-2 px-3 py-2 rounded-xl bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-300/80 dark:border-emerald-700/70 hover:border-emerald-500 text-left transition-colors cursor-pointer"
                        >
                          <Warehouse className="w-4 h-4 text-emerald-700 dark:text-emerald-400 shrink-0" />
                          <div>
                            <div className="text-[10px] font-bold text-emerald-700 dark:text-emerald-400 leading-none">
                              Central HQ
                            </div>
                            <div className="text-xs font-extrabold text-slate-900 dark:text-white mt-0.5">
                              {hqSiteNode.name}
                            </div>
                          </div>
                        </button>
                        {regionalNodes.length > 0 && (
                          <div className="flex items-center gap-1.5 text-[11px] font-semibold text-slate-400 dark:text-slate-500">
                            <ArrowRight className="w-4 h-4 text-emerald-500 shrink-0" />
                            <span>Distributes to {regionalNodes.length} Regional Hub{regionalNodes.length === 1 ? '' : 's'}</span>
                          </div>
                        )}
                      </div>
                    )}

                    {regionalNodes.length > 0 && (
                      <div className="relative pl-4 sm:pl-6 space-y-2.5">
                        <div
                          className="absolute left-1.5 sm:left-2.5 top-0 bottom-3 w-px bg-emerald-300/80 dark:bg-emerald-700/70"
                          aria-hidden="true"
                        />
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                          {regionalNodes.map((reg) => {
                            const subs = getChildSubSites(reg.id, activeSites);
                            const regCrews = activeTeams.filter((t) => t.assignedSiteId === reg.id).length;
                            return (
                              <div
                                key={reg.id}
                                className="relative rounded-xl border border-slate-200/90 dark:border-slate-700/80 bg-slate-50/70 dark:bg-slate-800/40 p-2.5 space-y-2"
                              >
                                <div className="flex items-center justify-between gap-2">
                                  <button
                                    type="button"
                                    onClick={() => scrollToSiteCard(reg.id)}
                                    className="flex items-center gap-2 min-w-0 text-left hover:text-emerald-700 dark:hover:text-emerald-400 transition-colors cursor-pointer"
                                  >
                                    <Building className="w-3.5 h-3.5 text-slate-700 dark:text-emerald-400 shrink-0" />
                                    <span className="text-xs font-extrabold text-slate-900 dark:text-white truncate">
                                      {reg.name}
                                    </span>
                                  </button>
                                  <span className="text-[10px] font-mono tabular-nums font-bold text-slate-500 dark:text-slate-400 shrink-0">
                                    {regCrews} crew{regCrews === 1 ? '' : 's'}
                                  </span>
                                </div>

                                {subs.length > 0 ? (
                                  <div className="pl-3 space-y-1.5 relative">
                                    <div
                                      className="absolute left-1 top-0 bottom-2 w-px bg-sky-300 dark:bg-sky-700"
                                      aria-hidden="true"
                                    />
                                    {subs.map((sub) => {
                                      const subCrews = activeTeams.filter((t) => t.assignedSiteId === sub.id).length;
                                      return (
                                        <div key={sub.id} className="relative flex items-center gap-1.5 pl-2">
                                          <CornerDownRight className="w-3 h-3 text-sky-600 dark:text-sky-400 shrink-0" />
                                          <button
                                            type="button"
                                            onClick={() => scrollToSiteCard(sub.id)}
                                            className="flex-1 flex items-center justify-between gap-2 px-2 py-1 rounded-lg bg-sky-50/90 dark:bg-sky-950/50 border border-sky-200/90 dark:border-sky-800/70 hover:border-sky-500 text-left transition-colors cursor-pointer"
                                          >
                                            <span className="text-[11px] font-bold text-sky-950 dark:text-sky-200 truncate">
                                              {sub.name}
                                            </span>
                                            <span className="text-[10px] font-mono tabular-nums font-semibold text-sky-700 dark:text-sky-400 shrink-0">
                                              Sub · {subCrews}c
                                            </span>
                                          </button>
                                        </div>
                                      );
                                    })}
                                  </div>
                                ) : (
                                  <div className="text-[10px] text-slate-400 dark:text-slate-500 pl-1">
                                    Direct Regional Branch · No Sub-Sites
                                  </div>
                                )}
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              );
            })()}

            {(() => {
              const topLevelSites = hierarchicalSites.filter((s) => !isSubSite(s));
              const orphanSubSites = hierarchicalSites.filter(
                (s) => isSubSite(s) && !activeSites.some((p) => p.id === s.parentSiteId)
              );

              const renderSiteCard = (s: Site, compactSub = false) => {
                const idx = hierarchicalSites.findIndex((item) => item.id === s.id);
                const assignedTeams = activeTeams.filter((t) => t.assignedSiteId === s.id);
                const assignedUsers = activeUsers.filter((u) => isUserAssignedToSite(u, s, activeSites));
                const isSub = isSubSite(s);
                const parentSiteObj = isSub ? getParentSite(s, activeSites) : undefined;
                const childSubs = isRegionalSiteBranch(s) ? getChildSubSites(s.id, activeSites) : [];
                const siteStockLock = !s.isMainWarehouse ? getSiteStockLockStatus(s.id) : null;
                const isSubSiteStockLocked = Boolean(isSub && siteStockLock?.isLocked);
                const isChecked = selectedSiteIds.includes(s.id);
                const supervisorInitials = (s.supervisorName || 'S')
                  .split(' ')
                  .filter(Boolean)
                  .slice(0, 2)
                  .map((part) => part[0]?.toUpperCase())
                  .join('');

                return (
                  <div
                    key={s.id}
                    id={`site-card-${s.id}`}
                    className={`relative overflow-hidden transition-all duration-200 flex flex-col justify-between group ${
                      compactSub ? 'rounded-2xl p-3.5 sm:p-4' : 'rounded-3xl p-5 sm:p-6'
                    } ${
                      s.isMainWarehouse
                        ? 'bg-gradient-to-br from-emerald-50/95 via-white/95 to-teal-50/80 dark:from-emerald-950/40 dark:via-slate-900/95 dark:to-slate-900 border border-emerald-400/60 dark:border-emerald-500/40 shadow-[0_14px_34px_-12px_rgba(16,185,129,0.22)] hover:shadow-[0_20px_42px_-12px_rgba(16,185,129,0.3)]'
                        : isChecked
                        ? 'bg-emerald-50/40 dark:bg-slate-900 border-2 border-emerald-500 shadow-md'
                        : isSub
                        ? 'bg-gradient-to-br from-sky-50/80 via-white/95 to-slate-50/90 dark:from-sky-950/30 dark:via-slate-900/95 dark:to-slate-900 border border-sky-300/80 dark:border-sky-700/60 shadow-[0_8px_22px_-12px_rgba(14,165,233,0.2)] hover:border-sky-400'
                        : 'bg-gradient-to-br from-white/95 via-white/90 to-slate-50/85 dark:from-slate-900/95 dark:via-slate-900/90 dark:to-slate-800/80 backdrop-blur-xl border border-white/95 dark:border-slate-800 ring-1 ring-slate-900/[0.06] dark:ring-white/[0.06] shadow-[0_10px_28px_-12px_rgba(15,23,42,0.1)] hover:shadow-[0_18px_38px_-12px_rgba(16,185,129,0.16)] hover:border-emerald-400/50'
                    }`}
                  >
                    {/* Top Row: Icon Badge + Title & Actions */}
                    <div>
                      <div className="flex items-start justify-between gap-3">
                        <div className={`flex items-start ${compactSub ? 'gap-2.5' : 'gap-3.5'} min-w-0 flex-1`}>
                          <div
                            className={`${
                              compactSub ? 'w-9 h-9 rounded-xl' : 'w-11 h-11 rounded-2xl'
                            } flex items-center justify-center shrink-0 shadow-md ${
                              s.isMainWarehouse
                                ? 'bg-gradient-to-br from-emerald-500 to-teal-600 text-white shadow-emerald-500/25'
                                : isSub
                                ? 'bg-gradient-to-br from-sky-600 to-indigo-700 text-white shadow-sky-500/20'
                                : 'bg-gradient-to-br from-slate-900 to-slate-800 dark:from-slate-800 dark:to-slate-700 text-emerald-400 shadow-slate-900/15'
                            }`}
                          >
                            {s.isMainWarehouse ? (
                              <Warehouse className={compactSub ? 'w-4 h-4' : 'w-5 h-5'} />
                            ) : (
                              <Building className={compactSub ? 'w-4 h-4' : 'w-5 h-5'} />
                            )}
                          </div>

                          <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-[11px] font-bold text-slate-500 dark:text-slate-400">
                              <span
                                className={
                                  s.isMainWarehouse
                                    ? 'text-emerald-700 dark:text-emerald-400'
                                    : isSub
                                    ? 'text-sky-700 dark:text-sky-400'
                                    : ''
                                }
                              >
                                {s.isMainWarehouse
                                  ? 'Central HQ Warehouse'
                                  : isSub
                                  ? 'Linked Sub-Site'
                                  : 'Regional Site Branch'}
                              </span>
                              <span aria-hidden="true">·</span>
                              <span className="font-mono tabular-nums text-[10px]">
                                {s.isMainWarehouse ? 'HQ-0001' : isSub ? `SUB-${String(idx).padStart(4, '0')}` : `BR-${String(idx).padStart(4, '0')}`}
                              </span>
                            </div>
                            <h3
                              className={`font-extrabold text-slate-900 dark:text-white tracking-tight leading-snug break-words mt-0.5 flex items-center gap-1.5 ${
                                compactSub ? 'text-sm sm:text-base' : 'text-base sm:text-lg'
                              }`}
                            >
                              {isSub && <CornerDownRight className="w-3.5 h-3.5 text-sky-600 dark:text-sky-400 shrink-0" />}
                              <span>{s.name}</span>
                            </h3>
                            {isSub && (
                              <div className="mt-1 flex flex-wrap items-center gap-1.5 text-[10px] font-bold">
                                <span className="text-sky-800 dark:text-sky-300">
                                  Parent Hub: {parentSiteObj?.name || s.parentSiteName || 'Regional Branch'}
                                </span>
                                {isSubSiteStockLocked && (
                                  <>
                                    <span aria-hidden="true" className="text-slate-400">·</span>
                                    <span
                                      className="inline-flex items-center gap-1 text-amber-800 dark:text-amber-300"
                                      title={`Parent Branch & Delete Locked: ${siteStockLock?.summaryText}`}
                                    >
                                      <Lock className="w-2.5 h-2.5 text-amber-600 dark:text-amber-400 shrink-0" />
                                      <span>Locked (Stock / FOC Issued)</span>
                                    </span>
                                  </>
                                )}
                              </div>
                            )}
                            {!isSub && childSubs.length > 0 && (
                              <div className="mt-1 text-[11px] font-bold text-emerald-700 dark:text-emerald-400">
                                Regional Hub · {childSubs.length} Linked Sub-Site{childSubs.length === 1 ? '' : 's'} ({childSubs.map((c) => c.name).join(', ')})
                              </div>
                            )}
                          </div>
                        </div>

                        {/* Unified Glass Action Bar */}
                        <div className="flex items-center gap-1 bg-slate-100/85 dark:bg-slate-800/80 border border-slate-200/80 dark:border-slate-700/80 rounded-xl px-1.5 py-1 shrink-0">
                          {!s.isMainWarehouse && isCentralAdmin && !isSubSiteStockLocked && (
                            <input
                              type="checkbox"
                              checked={isChecked}
                              onChange={() =>
                                setSelectedSiteIds((prev) =>
                                  prev.includes(s.id) ? prev.filter((id) => id !== s.id) : [...prev, s.id]
                                )
                              }
                              title="Select branch for bulk action"
                              className="w-3.5 h-3.5 mx-1 rounded border-slate-300 text-emerald-600 focus:ring-emerald-500 cursor-pointer"
                            />
                          )}
                          {isCentralAdmin && (
                            <>
                              <button
                                onClick={() => setHistoryModalState({ mode: 'site', siteId: s.id })}
                                className="p-1.5 rounded-lg text-slate-600 dark:text-slate-300 hover:text-emerald-700 dark:hover:text-emerald-300 hover:bg-white dark:hover:bg-slate-700 transition-colors cursor-pointer"
                                title="View Branch Supervisor & Staff Assignment History"
                              >
                                <History className="w-3.5 h-3.5" />
                              </button>
                              <button
                                onClick={() => {
                                  setIsCustomEditSupervisor(false);
                                  const staffIds = activeUsers
                                    .filter((u) => !isUserAllSites(u) && isUserAssignedToSite(u, s, activeSites))
                                    .map((u) => u.id);
                                  setEditingSiteUserIds(staffIds);
                                  setEditSiteEffectiveDate(getTodayLocalDateInputValue());
                                  setEditingSite({ ...s });
                                }}
                                className="p-1.5 rounded-lg text-slate-600 dark:text-slate-300 hover:text-slate-950 dark:hover:text-white hover:bg-white dark:hover:bg-slate-700 transition-colors cursor-pointer"
                                title="Edit Site Details & Assigned Staff"
                              >
                                <Edit2 className="w-3.5 h-3.5" />
                              </button>
                              {!s.isMainWarehouse && (
                                <button
                                  onClick={() => handleDeleteSite(s)}
                                  className={`p-1.5 rounded-lg transition-colors ${
                                    isSubSiteStockLocked
                                      ? 'text-amber-600/80 dark:text-amber-400/80 bg-amber-50/80 dark:bg-amber-950/30 cursor-not-allowed'
                                      : 'text-slate-500 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 cursor-pointer'
                                  }`}
                                  title={
                                    isSubSiteStockLocked
                                      ? `Delete Locked (${siteStockLock?.summaryText})`
                                      : 'Move to Recycle Bin'
                                  }
                                >
                                  {isSubSiteStockLocked ? (
                                    <Lock className="w-3.5 h-3.5" />
                                  ) : (
                                    <Trash2 className="w-3.5 h-3.5" />
                                  )}
                                </button>
                              )}
                            </>
                          )}
                        </div>
                      </div>

                      {/* Structured Details Surface */}
                      <div
                        className={`rounded-2xl bg-slate-50/90 dark:bg-slate-800/50 border border-slate-200/70 dark:border-slate-700/60 ${
                          compactSub ? 'mt-3 p-3 space-y-2' : 'mt-4 p-3.5 space-y-2.5'
                        }`}
                      >
                        <div className={compactSub ? 'grid grid-cols-1 sm:grid-cols-2 gap-2.5' : 'space-y-2.5'}>
                          {/* Supervisor Row */}
                          <div className="flex items-start justify-between gap-2">
                            <div className="flex items-start gap-2 min-w-0 flex-1">
                              <div className="w-6 h-6 rounded-lg bg-emerald-500/15 dark:bg-emerald-500/20 border border-emerald-500/25 text-emerald-800 dark:text-emerald-300 font-extrabold text-[10px] flex items-center justify-center shrink-0 mt-0.5">
                                {supervisorInitials || 'SV'}
                              </div>
                              <div className="min-w-0 flex-1">
                                <div className="text-[10px] font-medium text-slate-500 dark:text-slate-400 leading-none">
                                  Supervisor / In-Charge
                                </div>
                                <div className="text-xs font-bold text-slate-900 dark:text-white leading-snug break-words mt-0.5">
                                  {s.supervisorName || 'Unassigned'}
                                </div>
                              </div>
                            </div>
                            {!compactSub && <Shield className="w-3.5 h-3.5 text-emerald-600/70 dark:text-emerald-400/70 shrink-0 mt-1" />}
                          </div>

                          {/* Location & Direct Line */}
                          <div className={compactSub ? 'space-y-1.5 text-xs' : 'space-y-2.5 pt-2.5 border-t border-slate-200/60 dark:border-slate-700/60 text-xs'}>
                            <div className="flex items-start gap-2 min-w-0">
                              <MapPin className="w-3.5 h-3.5 text-slate-400 dark:text-slate-500 shrink-0 mt-0.5" />
                              <div className="min-w-0 flex-1">
                                <div className="text-[10px] font-medium text-slate-400 dark:text-slate-500 leading-none">
                                  Location / Address
                                </div>
                                <div className="text-xs font-semibold text-slate-700 dark:text-slate-200 leading-snug break-words mt-0.5">
                                  {s.location || 'Not specified'}
                                </div>
                                <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                                  {hasSiteMapCoordinates(s) ? (
                                    <button
                                      type="button"
                                      onClick={() => setMapViewerSite(s)}
                                      className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-blue-50 hover:bg-blue-100 dark:bg-blue-950/40 dark:hover:bg-blue-900/50 text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-800 text-[10px] font-bold transition-colors cursor-pointer"
                                    >
                                      <MapPin className="w-3 h-3" />
                                      View on Map
                                    </button>
                                  ) : (
                                    <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-amber-700 dark:text-amber-400">
                                      Map pin not set yet
                                    </span>
                                  )}
                                </div>
                              </div>
                            </div>

                            <div className={`flex items-start gap-2 min-w-0 ${compactSub ? '' : 'pt-2 border-t border-slate-200/50 dark:border-slate-700/50'}`}>
                              <Phone className="w-3.5 h-3.5 text-slate-400 dark:text-slate-500 shrink-0 mt-0.5" />
                              <div className="min-w-0 flex-1">
                                <div className="text-[10px] font-medium text-slate-400 dark:text-slate-500 leading-none">
                                  Direct Line
                                </div>
                                <div className="text-xs font-mono tabular-nums font-semibold text-slate-700 dark:text-slate-200 leading-snug break-words mt-0.5">
                                  {s.contactNumber || 'Not specified'}
                                </div>
                              </div>
                            </div>
                          </div>
                        </div>

                        {/* Assigned System Users Row */}
                        <div className="pt-2 border-t border-slate-200/60 dark:border-slate-700/60 text-[11px]">
                          <div className="text-[10px] font-medium text-slate-400 dark:text-slate-500 leading-none mb-1">
                            Assigned System Users ({assignedUsers.length})
                          </div>
                          {assignedUsers.length === 0 ? (
                            <div className="text-slate-400 dark:text-slate-500 italic">
                              No user account linked yet
                            </div>
                          ) : (
                            <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-slate-700 dark:text-slate-200 font-semibold leading-relaxed break-words">
                              {assignedUsers.map((u, uIdx) => (
                                <React.Fragment key={u.id}>
                                  {uIdx > 0 && <span className="text-slate-400">·</span>}
                                  <span className="inline-flex flex-wrap items-center gap-1.5">
                                    <span>{u.fullName}</span>
                                    <span className="text-[10px] font-mono text-slate-400 dark:text-slate-500">
                                      @{u.username}
                                    </span>
                                    {u.needsProfileCompletion && isCentralAdmin && (
                                      <button
                                        type="button"
                                        onClick={() => {
                                          const userAll = isUserAllSites(u);
                                          const resolvedIds = userAll ? ['all'] : getUserAssignedSiteIds(u, activeSites);
                                          setEditUserEffectiveDate(getTodayLocalDateInputValue());
                                          setActiveTab('users');
                                          setEditingUser({
                                            ...u,
                                            password: '',
                                            siteId: userAll ? 'all' : (resolvedIds[0] || 'unassigned'),
                                            siteIds: resolvedIds,
                                          });
                                        }}
                                        className="text-[10px] font-bold text-amber-700 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/50 border border-amber-300/80 dark:border-amber-700/60 px-1.5 py-0.5 rounded-md hover:bg-amber-100 dark:hover:bg-amber-900/60 transition-colors cursor-pointer"
                                        title="Auto-registered supervisor account — click to add email, password or update details"
                                      >
                                        Complete User Details
                                      </button>
                                    )}
                                  </span>
                                </React.Fragment>
                              ))}
                            </div>
                          )}
                        </div>

                        {/* Assigned Field Teams on this Site */}
                        <div className="pt-2 border-t border-slate-200/60 dark:border-slate-700/60 text-[11px]">
                          <div className="text-[10px] font-medium text-slate-400 dark:text-slate-500 leading-none mb-1.5">
                            Assigned Field Teams ({assignedTeams.length})
                          </div>
                          {assignedTeams.length === 0 ? (
                            <div className="text-slate-400 dark:text-slate-500 italic">
                              No field team currently assigned
                            </div>
                          ) : (
                            <div className={compactSub ? 'flex flex-wrap gap-1.5' : 'space-y-1.5'}>
                              {assignedTeams.map((tm) => {
                                const isTemp = tm.assignmentStatus === 'Temporary';
                                return (
                                  <div
                                    key={tm.id}
                                    onClick={() => setTeamModalState({ teamId: tm.id, tab: 'details' })}
                                    className={`flex flex-wrap items-center justify-between gap-1.5 px-2.5 py-1.5 rounded-lg border cursor-pointer transition-colors ${
                                      isTemp
                                        ? 'bg-amber-50/90 dark:bg-amber-950/30 border-amber-300 dark:border-amber-800/60 hover:bg-amber-100/80'
                                        : 'bg-white/80 dark:bg-slate-900/70 border-slate-200/70 dark:border-slate-800 hover:border-emerald-400'
                                    }`}
                                    title="Click to view team assigned sites history & transfer details"
                                  >
                                    <span className="font-bold text-slate-900 dark:text-white break-words">
                                      {tm.teamName}
                                    </span>
                                    {isTemp ? (
                                      <span className="inline-flex items-center gap-1 text-[10px] font-extrabold text-amber-800 dark:text-amber-300">
                                        <Clock className="w-2.5 h-2.5" />
                                        {getTemporaryAssignmentBadgeLabel(s.name)}
                                      </span>
                                    ) : (
                                      <span className="inline-flex items-center gap-1 text-[10px] font-bold text-emerald-700 dark:text-emerald-300">
                                        <CheckCircle2 className="w-2.5 h-2.5" />
                                        Permanent
                                      </span>
                                    )}
                                  </div>
                                );
                              })}
                            </div>
                          )}
                        </div>
                      </div>
                    </div>

                    {/* Footer Bar */}
                    <div className={`${compactSub ? 'mt-3 pt-2.5' : 'mt-4 pt-3'} border-t border-slate-200/60 dark:border-slate-800 flex items-center justify-between gap-2 text-xs`}>
                      <div className="flex items-center gap-3 text-slate-600 dark:text-slate-400">
                        <span>
                          Crews: <strong className="font-mono tabular-nums text-slate-900 dark:text-white font-extrabold">{assignedTeams.length}</strong>
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>
                          Staff: <strong className="font-mono tabular-nums text-slate-900 dark:text-white font-extrabold">{assignedUsers.length}</strong>
                        </span>
                        {childSubs.length > 0 && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span>
                              Sub-Sites: <strong className="font-mono tabular-nums text-sky-700 dark:text-sky-400 font-extrabold">{childSubs.length}</strong>
                            </span>
                          </>
                        )}
                      </div>

                      <span className={`text-[11px] font-bold flex items-center gap-1 ${isSub ? 'text-sky-700 dark:text-sky-400' : 'text-emerald-700 dark:text-emerald-400'}`}>
                        <CheckCircle2 className={`w-3.5 h-3.5 ${isSub ? 'text-sky-600 dark:text-sky-400' : 'text-emerald-600 dark:text-emerald-400'}`} />
                        <span>{s.isMainWarehouse ? 'Primary Hub' : isSub ? 'Sub-Site' : 'Operational'}</span>
                      </span>
                    </div>
                  </div>
                );
              };

              return (
                <div className="space-y-4">
                <div className={`grid grid-cols-1 ${activeSites.length > 1 ? '2xl:grid-cols-2' : ''} gap-4 items-start`}>
                  {masterSitesPagination.paginatedItems.map((s) => {
                    const childSubs = isRegionalSiteBranch(s) ? getChildSubSites(s.id, activeSites) : [];
                    if (childSubs.length === 0) {
                      return renderSiteCard(s, false);
                    }

                    return (
                      <div
                        key={`cluster-${s.id}`}
                        className={`${activeSites.length > 1 ? '2xl:col-span-2' : ''} space-y-0`}
                      >
                        {renderSiteCard(s, false)}

                        {/* Directional Arrow Tree Connector from Regional Hub to Child Sub-Sites */}
                        <div className="relative pl-6 sm:pl-10 pt-3">
                          {/* Vertical trunk descending directly from parent regional card */}
                          <div
                            className="absolute left-3 sm:left-5 top-0 bottom-5 w-0.5 bg-gradient-to-b from-emerald-500/70 via-sky-400 to-sky-400/70 dark:from-emerald-400/60 dark:to-sky-600/70 rounded-full"
                            aria-hidden="true"
                          />

                          {/* Flow Header Strip */}
                          <div className="flex items-center gap-2 mb-2.5 relative">
                            <span
                              className="absolute -left-3 sm:-left-5 top-1/2 -translate-y-1/2 w-3 sm:w-5 h-0.5 bg-sky-400 dark:bg-sky-500"
                              aria-hidden="true"
                            />
                            <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-sky-50/95 dark:bg-sky-950/60 border border-sky-200 dark:border-sky-800/80 text-[11px] font-bold text-sky-900 dark:text-sky-200 shadow-2xs">
                              <ArrowDown className="w-3 h-3 text-sky-600 dark:text-sky-400 shrink-0" />
                              <span>
                                Linked Sub-Site{childSubs.length === 1 ? '' : 's'} Under <strong>{s.name}</strong> ({childSubs.length})
                              </span>
                            </div>
                          </div>

                          {/* Compact Linked Sub-Site Cards */}
                          <div className={`grid grid-cols-1 ${childSubs.length > 1 ? 'xl:grid-cols-2' : ''} gap-3`}>
                            {childSubs.map((sub) => (
                              <div key={sub.id} className="relative">
                                {/* Horizontal arrow tick pointing into each sub-site card */}
                                <div
                                  className="hidden sm:flex items-center absolute -left-5 top-6 w-5 text-sky-500 dark:text-sky-400"
                                  aria-hidden="true"
                                >
                                  <span className="flex-1 h-0.5 bg-sky-400 dark:bg-sky-600" />
                                  <ChevronRight className="w-3.5 h-3.5 -ml-1.5 shrink-0" />
                                </div>
                                {renderSiteCard(sub, true)}
                              </div>
                            ))}
                          </div>
                        </div>
                      </div>
                    );
                  })}

                  {masterSitesPagination.currentPage === masterSitesPagination.totalPages &&
                    orphanSubSites.map((orphan) => renderSiteCard(orphan, true))}
                </div>
                <TablePaginationBar
                  pagination={masterSitesPagination}
                  itemLabel="branches"
                  className="rounded-2xl border border-slate-200 dark:border-slate-800"
                />
                </div>
              );
            })()}
          </div>
        </div>
      )}

      {/* TAB 3: ADD & MANAGE USERS */}
      {activeTab === 'users' && (
        !isCentralAdmin ? (
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-8 shadow-sm text-center max-w-lg mx-auto my-6">
            <div className="w-12 h-12 rounded-2xl bg-slate-100 dark:bg-slate-800 flex items-center justify-center text-slate-500 mx-auto mb-3">
              <Lock className="w-6 h-6" />
            </div>
            <h3 className="font-bold text-base text-slate-900 dark:text-white">User & Role Management Restricted</h3>
            <p className="text-xs text-slate-600 dark:text-slate-400 mt-2 leading-relaxed">
              Adding new user accounts, modifying credentials, and configuring permissions is restricted to <strong>Super Admin Central</strong>.
            </p>
            <div className="mt-4 px-3 py-1.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs text-slate-500 dark:text-slate-400 inline-block">
              Logged in as: <strong className="text-slate-800 dark:text-slate-200">{actorDisplayName}</strong> ({currentUser.role})
            </div>
          </div>
        ) : (
        <div className="space-y-6">
          {/* Company Staff Direct Login Link Banner */}
          <div className="bg-gradient-to-r from-slate-950 via-emerald-950 to-slate-950 text-white rounded-2xl p-6 border border-emerald-600/40 shadow-xl relative overflow-hidden">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-5">
              <div className="space-y-1.5 max-w-xl">
                <div className="flex items-center gap-2.5">
                  <div className="w-9 h-9 rounded-xl bg-emerald-500/20 border border-emerald-400/40 flex items-center justify-center text-emerald-300 shrink-0">
                    <Link2 className="w-4 h-4" />
                  </div>
                  <h3 className="font-extrabold text-base text-white flex items-center gap-2">
                    <span>Company Staff Direct Login Link</span>
                    <span className="text-[10px] font-bold bg-emerald-500/25 text-emerald-300 border border-emerald-400/40 px-2.5 py-0.5 rounded-full">
                      Workspace: {currentTenant.slug}
                    </span>
                  </h3>
                </div>
                <p className="text-xs text-slate-300 leading-relaxed">
                  Provide this direct URL to company staff members for logging in directly into the <strong>{currentTenant.companyName}</strong> workspace.
                </p>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => {
                    const loginUrl = getWorkspaceLoginUrl(currentTenant.slug);
                    navigator.clipboard.writeText(loginUrl);
                    showToast(`Company login link copied to clipboard! Share this URL with your staff.`);
                  }}
                  className="px-4 py-2.5 bg-emerald-400 hover:bg-emerald-300 text-slate-950 rounded-xl text-xs font-extrabold flex items-center gap-2 shadow-lg shadow-emerald-900/40 transition cursor-pointer active:scale-95"
                >
                  <Copy className="w-4 h-4" />
                  <span>Copy Direct Login URL</span>
                </button>
              </div>
            </div>

            {/* Link Preview box */}
            <div className="mt-4 p-3 bg-black/50 rounded-xl border border-emerald-800/50 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs font-mono text-emerald-200">
              <span className="truncate">{getWorkspaceLoginUrl(currentTenant.slug)}</span>
              <span className="text-[10px] text-slate-400 font-sans shrink-0">
                Workspace Code: <strong className="text-amber-300 font-mono">{currentTenant.slug}</strong>
              </span>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* User Form */}
          <div className="lg:col-span-5 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 p-5 sm:p-6 shadow-sm hover:shadow-md transition-all">
            <div className="flex items-center justify-between pb-3.5 mb-4 border-b border-slate-100 dark:border-slate-800">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-xl bg-slate-900 dark:bg-slate-800 text-emerald-400 flex items-center justify-center font-bold">
                  <UserPlus className="w-4 h-4" />
                </div>
                <h2 className="font-bold text-sm text-slate-900 dark:text-white tracking-tight">Register New User Account</h2>
              </div>
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 bg-slate-100 dark:bg-slate-800 px-2.5 py-1 rounded-full">Access Control</span>
            </div>

            <form onSubmit={handleCreateUser} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Username *</label>
                <input
                  type="text"
                  placeholder="e.g. jason.site, mark.admin"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  className="w-full px-3.5 py-2.5 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-mono bg-slate-50/50 dark:bg-slate-800/50 dark:text-white focus:ring-4 focus:ring-slate-900/5 focus:border-slate-900 focus:outline-none transition-all"
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Full Name *</label>
                <input
                  type="text"
                  placeholder="e.g. Jason Miller"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  className="w-full px-3.5 py-2.5 border border-slate-200 dark:border-slate-700 rounded-xl text-xs bg-slate-50/50 dark:bg-slate-800/50 dark:text-white focus:ring-4 focus:ring-slate-900/5 focus:border-slate-900 focus:outline-none transition-all"
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Recovery / Work Email <span className="text-slate-400 font-normal">(For Forgot Password)</span>
                </label>
                <input
                  type="email"
                  placeholder="e.g. jason@company.com (optional)"
                  value={userEmail}
                  onChange={(e) => setUserEmail(e.target.value)}
                  className="w-full px-3.5 py-2.5 border border-slate-200 dark:border-slate-700 rounded-xl text-xs bg-slate-50/50 dark:bg-slate-800/50 dark:text-white focus:ring-4 focus:ring-slate-900/5 focus:border-slate-900 focus:outline-none transition-all"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">User Role *</label>
                <select
                  value={userRole}
                  onChange={(e) => {
                    const nextR = e.target.value as UserRole;
                    setUserRole(nextR);
                    if (isCentralOrAllSiteAdmin(nextR)) {
                      setUserSiteScope('all');
                    }
                  }}
                  className="w-full px-3.5 py-2.5 border border-slate-200 dark:border-slate-700 rounded-xl text-xs bg-white dark:bg-slate-800 dark:text-white focus:ring-4 focus:ring-slate-900/5 focus:border-slate-900 focus:outline-none transition-all font-medium"
                >
                  <option value="Super Admin Central">1. Super Admin Central (Full System & HQ Control)</option>
                  <option value="All Site Branch Admin">2. All Site Branch Admin (All Branch Supervision)</option>
                  <option value="Branch Admin">3. Branch Admin (Branch Inbound, Outbound & Teams)</option>
                  <option value="Branch System User">4. Branch System User (Standard Site Operations)</option>
                </select>
              </div>

              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Assigned Site(s) Scope *
                  </label>
                  <span className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-400">
                    {userSiteScope === 'all' || isSuperAdmin(userRole)
                      ? 'All Sites / HQ'
                      : `${userSelectedSiteIds.length} site(s) selected`}
                  </span>
                </div>

                {/* Segmented Scope Selector */}
                <div className="grid grid-cols-2 gap-1.5 p-1 bg-slate-100 dark:bg-slate-800 rounded-xl border border-slate-200/80 dark:border-slate-700 mb-2.5">
                  <button
                    type="button"
                    disabled={isSuperAdmin(userRole)}
                    onClick={() => setUserSiteScope('specific')}
                    className={`py-2 px-2.5 rounded-lg text-xs font-bold transition-all cursor-pointer disabled:opacity-50 ${
                      userSiteScope === 'specific' && !isSuperAdmin(userRole)
                        ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                        : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                    }`}
                  >
                    Specific Site(s)
                  </button>
                  <button
                    type="button"
                    onClick={() => setUserSiteScope('all')}
                    className={`py-2 px-2.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                      userSiteScope === 'all' || isSuperAdmin(userRole)
                        ? 'bg-white dark:bg-slate-900 text-emerald-700 dark:text-emerald-400 shadow-xs'
                        : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                    }`}
                  >
                    All Sites / Central HQ
                  </button>
                </div>

                {userSiteScope === 'all' || isSuperAdmin(userRole) ? (
                  <div className="rounded-xl bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-200/80 dark:border-emerald-800/50 p-3 text-xs text-emerald-900 dark:text-emerald-300">
                    <div className="font-bold">Full Multi-Branch &amp; Central Warehouse Access</div>
                    <div className="text-[11px] text-emerald-700 dark:text-emerald-400 mt-0.5">
                      This user can view and manage inventory across all registered operational sites.
                    </div>
                  </div>
                ) : (
                  <div className="space-y-2">
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="text-slate-500 dark:text-slate-400">
                        Select one or multiple site branches:
                      </span>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => setUserSelectedSiteIds(activeSites.map((s) => s.id))}
                          className="text-emerald-700 dark:text-emerald-400 font-bold hover:underline cursor-pointer"
                        >
                          Select All
                        </button>
                        <span className="text-slate-300">·</span>
                        <button
                          type="button"
                          onClick={() => setUserSelectedSiteIds([])}
                          className="text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 font-semibold hover:underline cursor-pointer"
                        >
                          Clear
                        </button>
                      </div>
                    </div>

                    <div className="max-h-44 overflow-y-auto rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/50 dark:bg-slate-800/40 divide-y divide-slate-200/70 dark:divide-slate-700/60">
                      {hierarchicalSites.map((s) => {
                        const checked = userSelectedSiteIds.includes(s.id);
                        return (
                          <label
                            key={s.id}
                            className={`flex items-center justify-between gap-2 px-3 py-2 text-xs cursor-pointer transition-colors ${
                              checked
                                ? 'bg-emerald-50/80 dark:bg-emerald-950/30'
                                : 'hover:bg-white dark:hover:bg-slate-800'
                            }`}
                          >
                            <div className="flex items-center gap-2.5 min-w-0">
                              <input
                                type="checkbox"
                                checked={checked}
                                onChange={() => toggleCreateUserSite(s.id)}
                                className="rounded border-slate-300 text-emerald-600 focus:ring-emerald-500 cursor-pointer"
                              />
                              <div className="min-w-0">
                                <div className="font-bold text-slate-900 dark:text-white break-words leading-snug">
                                  {formatSiteHierarchyLabel(s, activeSites)}
                                </div>
                                <div className="text-[10px] text-slate-500 dark:text-slate-400 break-words leading-snug mt-0.5">
                                  {s.location} · In-Charge: {s.supervisorName || 'Unassigned'}
                                </div>
                              </div>
                            </div>
                          </label>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Password *</label>
                <div className="relative">
                  <input
                    type={showPassword ? 'text' : 'password'}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="w-full px-3.5 py-2.5 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-mono bg-slate-50/50 dark:bg-slate-800/50 dark:text-white focus:ring-4 focus:ring-slate-900/5 focus:border-slate-900 focus:outline-none transition-all pr-10"
                    required
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 dark:hover:text-white p-1 cursor-pointer"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <div className="flex items-center gap-2.5 pt-1">
                <button
                  type="button"
                  onClick={handleClearUserForm}
                  className="px-4 py-2.5 border border-slate-200 dark:border-slate-700 rounded-full text-xs font-semibold text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-all flex items-center justify-center gap-1.5 cursor-pointer"
                  title="Clear all user form fields"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Clear</span>
                </button>
                <SplitActionButton
                  type="submit"
                  tone="indigo"
                  icon={Plus}
                  className="flex-1"
                >
                  Create User Account
                </SplitActionButton>
              </div>
            </form>
          </div>

          {/* User Table with Multi-Site Visibility, Edit & Delete */}
          <div className="lg:col-span-7 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm overflow-hidden flex flex-col">
            <div className="p-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between bg-slate-50/50 dark:bg-slate-800/40">
              <div className="flex items-center gap-2">
                <h2 className="font-bold text-sm text-slate-900 dark:text-white">System Users</h2>
                <span className="text-xs text-slate-500 dark:text-slate-400 font-mono font-bold">
                  · {activeUsers.length} accounts
                </span>
              </div>

              <div className="flex items-center gap-2">
                {selectedUserIds.length > 0 && (
                  <button
                    onClick={handleBulkDeleteUsers}
                    className="px-3 py-1.5 bg-rose-50 text-rose-700 hover:bg-rose-100 dark:bg-rose-950/40 dark:text-rose-400 border border-rose-200 dark:border-rose-900/50 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Delete Selected ({selectedUserIds.length})</span>
                  </button>
                )}
                {activeUsers.filter((u) => u.id !== currentUser.id && !isSuperAdmin(u.role)).length > 0 && (
                  <button
                    onClick={handleClearAllUsers}
                    className="px-3 py-1.5 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-rose-50 hover:text-rose-700 dark:hover:bg-rose-950/30 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition-all cursor-pointer"
                    title="Move non-admin users to Recycle Bin"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>Clear Users</span>
                  </button>
                )}
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead className="bg-slate-100/70 dark:bg-slate-800/70 text-slate-700 dark:text-slate-300 font-bold uppercase text-[10px] tracking-wider border-b border-slate-200 dark:border-slate-800">
                  <tr>
                    <th className="py-3 px-3 w-8">
                      <input
                        type="checkbox"
                        checked={activeUsers.length > 0 && selectedUserIds.length === activeUsers.length}
                        onChange={(e) => {
                          if (e.target.checked) setSelectedUserIds(activeUsers.map((u) => u.id));
                          else setSelectedUserIds([]);
                        }}
                        className="rounded border-slate-300 text-slate-900 focus:ring-slate-900 cursor-pointer"
                      />
                    </th>
                    <th className="py-3 px-3">User Account</th>
                    <th className="py-3 px-3">Assigned Site(s)</th>
                    <th className="py-3 px-3">Role</th>
                    <th className="py-3 px-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60">
                  {activeUsers.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="py-12 text-center text-slate-400">
                        No active users registered. Fill out the form on the left to add a user account.
                      </td>
                    </tr>
                  ) : (
                    masterUsersPagination.paginatedItems.map((u) => {
                    const isAll = isUserAllSites(u);
                    const assignedSiteIds = getUserAssignedSiteIds(u, activeSites);
                    const assignedSiteObjs = isAll
                      ? []
                      : assignedSiteIds
                          .map((sid) => activeSites.find((site) => site.id === sid))
                          .filter((site): site is Site => Boolean(site));
                    const supervisedSites = getUserSupervisedSites(u, activeSites);
                    const isChecked = selectedUserIds.includes(u.id);

                    const norm = normalizeRole(u.role);
                    const roleTextStyles = {
                      'Super Admin Central': 'text-purple-800 dark:text-purple-300 font-bold',
                      'All Site Branch Admin': 'text-blue-800 dark:text-blue-300 font-bold',
                      'Branch Admin': 'text-emerald-800 dark:text-emerald-300 font-bold',
                      'Branch System User': 'text-slate-700 dark:text-slate-300 font-semibold',
                    }[norm] || 'text-slate-700 dark:text-slate-300 font-semibold';

                    return (
                      <tr key={u.id} className={`hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors ${isChecked ? 'bg-slate-50/80 dark:bg-slate-800/60' : ''}`}>
                        <td className="py-3 px-3 align-top">
                          <input
                            type="checkbox"
                            checked={isChecked}
                            onChange={() =>
                              setSelectedUserIds((prev) =>
                                prev.includes(u.id) ? prev.filter((id) => id !== u.id) : [...prev, u.id]
                              )
                            }
                            className="rounded border-slate-300 text-slate-900 focus:ring-slate-900 cursor-pointer mt-0.5"
                          />
                        </td>
                        <td className="py-3 px-3 align-top">
                          <div className="text-slate-900 dark:text-white font-bold">{u.fullName}</div>
                          <div className="font-mono text-[11px] text-slate-500 dark:text-slate-400">@{u.username}</div>
                          {u.email && (
                            <div className="text-[11px] text-emerald-700 dark:text-emerald-400 truncate max-w-[210px] mt-0.5">
                              {u.email}
                            </div>
                          )}
                          {(u.needsProfileCompletion || (u.autoRegisteredFromSite && !u.email)) && (
                            <div className="mt-1 inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md text-[10px] font-bold bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300 border border-amber-200/80 dark:border-amber-800/60">
                              Auto-added from Site · Edit to complete details
                            </div>
                          )}
                        </td>
                        <td className="py-3 px-3 align-top">
                          {(() => {
                            const userHistory = getUserCompleteSiteAssignmentHistory(u, activeSites);
                            const prevStints = userHistory.filter((h) => h.status !== 'Active');
                            return (
                              <div className="space-y-1.5">
                                {isAll ? (
                                  <div className="space-y-0.5">
                                    <div className="text-xs font-bold text-emerald-700 dark:text-emerald-400">
                                      All Sites / Central HQ
                                    </div>
                                    {supervisedSites.length > 0 && (
                                      <div className="text-[10px] text-slate-500 dark:text-slate-400">
                                        In-Charge: {supervisedSites.map((st) => st.name).join(' · ')}
                                      </div>
                                    )}
                                  </div>
                                ) : assignedSiteObjs.length === 0 ? (
                                  <span className="text-[11px] font-semibold text-amber-700 dark:text-amber-400">
                                    Unassigned (Click Edit to assign)
                                  </span>
                                ) : (
                                  <div className="space-y-1">
                                    <div className="text-[10px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wide">
                                      {assignedSiteObjs.length === 1
                                        ? '1 Assigned Site'
                                        : `${assignedSiteObjs.length} Assigned Sites`}
                                    </div>
                                    <div className="space-y-0.5">
                                      {assignedSiteObjs.map((siteObj) => {
                                        const isSup = supervisedSites.some((sp) => sp.id === siteObj.id);
                                        const activeRec = userHistory.find(
                                          (r) => r.siteId === siteObj.id && r.status === 'Active'
                                        );
                                        return (
                                          <div
                                            key={siteObj.id}
                                            className="text-xs font-semibold text-slate-800 dark:text-slate-200 flex flex-wrap items-center gap-x-1.5 gap-y-0.5"
                                          >
                                            <MapPin className="w-3 h-3 text-emerald-600 dark:text-emerald-400 shrink-0" />
                                            <span>{siteObj.name}</span>
                                            {isSup && (
                                              <span className="text-[10px] font-bold text-emerald-700 dark:text-emerald-400">
                                                · Supervisor
                                              </span>
                                            )}
                                            {activeRec?.startDate && (
                                              <span className="text-[10px] font-mono tabular-nums text-slate-400">
                                                (Since {formatDate(activeRec.startDate)})
                                              </span>
                                            )}
                                          </div>
                                        );
                                      })}
                                    </div>
                                  </div>
                                )}

                                {prevStints.length > 0 && (
                                  <div className="pt-1 border-t border-slate-100 dark:border-slate-800 text-[10px] text-slate-500 dark:text-slate-400 space-y-0.5">
                                    <div className="font-semibold text-slate-600 dark:text-slate-300">
                                      Previous ({prevStints.length}):{' '}
                                      {prevStints
                                        .slice(-2)
                                        .reverse()
                                        .map(
                                          (p) =>
                                            `${p.siteName} (${formatDate(p.startDate)} – ${formatDate(p.endDate)})`
                                        )
                                        .join(' · ')}
                                    </div>
                                    <button
                                      type="button"
                                      onClick={() => setHistoryModalState({ mode: 'user', userId: u.id })}
                                      className="inline-flex items-center gap-1 text-[10px] font-bold text-emerald-700 dark:text-emerald-400 hover:underline cursor-pointer"
                                    >
                                      <History className="w-3 h-3" />
                                      <span>View Full Site History ({userHistory.length})</span>
                                    </button>
                                  </div>
                                )}
                              </div>
                            );
                          })()}
                        </td>
                        <td className="py-3 px-3 align-top">
                          <span className={`text-[11px] ${roleTextStyles}`}>
                            {u.role}
                          </span>
                        </td>
                        <td className="py-3 px-3 text-right whitespace-nowrap align-top">
                          <div className="flex items-center justify-end gap-1">
                            <button
                              onClick={() => {
                                setCurrentUser(u);
                                showToast(`Switched active session to: ${u.fullName}`);
                              }}
                              className="text-xs text-emerald-600 dark:text-emerald-400 hover:underline font-bold px-2 py-1 rounded hover:bg-emerald-50 dark:hover:bg-emerald-950/40 transition-colors cursor-pointer"
                            >
                              Switch
                            </button>
                            <button
                              type="button"
                              onClick={() => setHistoryModalState({ mode: 'user', userId: u.id })}
                              className="p-1.5 rounded-lg text-slate-500 hover:text-emerald-700 dark:text-slate-400 dark:hover:text-emerald-400 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                              title="View User Site Assignment History (Start & End Dates)"
                            >
                              <History className="w-3.5 h-3.5" />
                            </button>
                            <button
                              onClick={() => {
                                const userAll = isUserAllSites(u);
                                const resolvedIds = userAll ? ['all'] : getUserAssignedSiteIds(u, activeSites);
                                setEditUserEffectiveDate(getTodayLocalDateInputValue());
                                setEditingUser({
                                  ...u,
                                  password: '',
                                  siteId: userAll ? 'all' : (resolvedIds[0] || 'unassigned'),
                                  siteIds: resolvedIds,
                                });
                              }}
                              className="p-1.5 rounded-lg text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                              title="Edit User Settings & Assigned Sites"
                            >
                              <Edit2 className="w-3.5 h-3.5" />
                            </button>
                            <button
                              onClick={() => handleDeleteUser(u)}
                              className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors cursor-pointer"
                              title="Delete User"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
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
            <TablePaginationBar pagination={masterUsersPagination} itemLabel="users" />
          </div>
        </div>
        </div>
        )
      )}

      {/* TAB 4: ADD & MANAGE TEAMS */}
      {activeTab === 'teams' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Team Creation Form (Main Admin Only) OR View-Only + Site Transfer Notice */}
          {isCentralAdmin ? (
          <div className="lg:col-span-5 bg-white/90 dark:bg-slate-900/90 backdrop-blur-xl rounded-3xl border border-white/90 dark:border-slate-800 ring-1 ring-slate-900/[0.06] p-6 shadow-[0_12px_34px_-12px_rgba(15,23,42,0.12)] transition-all">
            <div className="flex items-center justify-between pb-4 mb-5 border-b border-slate-200/70 dark:border-slate-800">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-emerald-600 to-teal-700 text-white flex items-center justify-center shadow-md shadow-emerald-600/20 shrink-0">
                  <Users2 className="w-5 h-5" />
                </div>
                <div>
                  <div className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-400">
                    Field Operations & Members
                  </div>
                  <h2 className="font-extrabold text-base text-slate-900 dark:text-white tracking-tight">
                    Register Field Work Team
                  </h2>
                </div>
              </div>
              <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                Crew Members
              </span>
            </div>

            <form onSubmit={handleCreateTeam} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
                  Team / Squad Name *
                </label>
                <input
                  type="text"
                  placeholder="e.g. Echo High-Tension Stringing Squad"
                  value={teamName}
                  onChange={(e) => setTeamName(e.target.value)}
                  className="w-full px-4 py-2.5 border border-slate-200/90 dark:border-slate-700 rounded-2xl text-xs font-medium bg-slate-50/70 dark:bg-slate-800/60 dark:text-white focus:bg-white focus:ring-4 focus:ring-emerald-500/10 focus:border-emerald-600 focus:outline-none transition-all"
                  required
                />
              </div>

              <div>
                <div className="flex items-center justify-between gap-2 mb-1.5">
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300">
                    Team Contact Number *
                  </label>
                  <PhoneCountryBadge value={contactPhone} />
                </div>
                <input
                  type="tel"
                  placeholder={detectActivePhoneCountry({ phoneValue: contactPhone }).localPlaceholder}
                  value={contactPhone}
                  onChange={(e) => setContactPhone(enforceCountryPhoneInput(e.target.value))}
                  className="w-full px-4 py-2.5 border border-slate-200/90 dark:border-slate-700 rounded-2xl text-xs font-mono tabular-nums bg-slate-50/70 dark:bg-slate-800/60 dark:text-white focus:bg-white focus:ring-4 focus:ring-emerald-500/10 focus:border-emerald-600 focus:outline-none transition-all"
                  required
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
                    Team Leader Name *
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. Kasun Perera"
                    value={teamLeaderName}
                    onChange={(e) => setTeamLeaderName(e.target.value)}
                    className="w-full px-4 py-2.5 border border-slate-200/90 dark:border-slate-700 rounded-2xl text-xs font-medium bg-slate-50/70 dark:bg-slate-800/60 dark:text-white focus:bg-white focus:ring-4 focus:ring-emerald-500/10 focus:border-emerald-600 focus:outline-none transition-all"
                    required
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
                    Leader NIC / Worker ID *
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. 198845123V / EMP-010"
                    value={teamLeaderIdNumber}
                    onChange={(e) => setTeamLeaderIdNumber(e.target.value)}
                    className="w-full px-4 py-2.5 border border-slate-200/90 dark:border-slate-700 rounded-2xl text-xs font-mono tabular-nums uppercase bg-slate-50/70 dark:bg-slate-800/60 dark:text-white focus:bg-white focus:ring-4 focus:ring-emerald-500/10 focus:border-emerald-600 focus:outline-none transition-all"
                    required
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
                  Assigned Site / Sub-Site Base *
                </label>
                <select
                  value={assignedSiteId}
                  onChange={(e) => setAssignedSiteId(e.target.value)}
                  required
                  className="w-full px-4 py-2.5 border border-slate-200/90 dark:border-slate-700 rounded-2xl text-xs bg-slate-50/70 dark:bg-slate-800/60 dark:text-white focus:bg-white focus:ring-4 focus:ring-emerald-500/10 focus:border-emerald-600 focus:outline-none transition-all font-medium"
                >
                  {hierarchicalSites.map((s) => (
                    <option key={s.id} value={s.id}>
                      {formatSiteHierarchyLabel(s, activeSites)}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <div className="flex items-center justify-between gap-2 mb-1.5">
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300">
                    Assigned Project Section / Department *
                  </label>
                  <span className="text-[10px] font-extrabold text-teal-700 dark:text-teal-400 bg-teal-50 dark:bg-teal-950/50 border border-teal-200 dark:border-teal-800/60 px-2 py-0.5 rounded-full">
                    Mandatory
                  </span>
                </div>
                <select
                  value={teamProjectTypeId}
                  onChange={(e) => setTeamProjectTypeId(e.target.value)}
                  required
                  className={`w-full px-4 py-2.5 border rounded-2xl text-xs focus:bg-white focus:ring-4 focus:ring-emerald-500/10 focus:border-emerald-600 focus:outline-none transition-all font-semibold ${
                    !teamProjectTypeId
                      ? 'border-amber-300 bg-amber-50/50 dark:bg-amber-950/20 text-slate-700 dark:text-slate-200'
                      : 'border-emerald-300 bg-emerald-50/40 dark:bg-slate-800/60 text-slate-900 dark:text-white'
                  }`}
                >
                  <option value="">-- Select Project Section (e.g. New Connection, Cable, Civil) * --</option>
                  {activeProjectTypes.map((pt) => (
                    <option key={pt.id} value={pt.id}>
                      {pt.code ? `[${pt.code}] ` : ''}{pt.name}
                    </option>
                  ))}
                </select>
                <p className="mt-1 text-[10px] text-slate-500 dark:text-slate-400 leading-snug">
                  During Material Usage entry, only teams registered under the selected Project Section will appear in that section&apos;s team dropdown.
                </p>
              </div>

              {/* Multi-Section Crew Naming & Section Transfer Guidance Note */}
              <div className="rounded-2xl border border-sky-200 dark:border-sky-800/70 bg-sky-50/90 dark:bg-sky-950/35 p-3.5 text-[11px] text-sky-950 dark:text-sky-100 space-y-1.5 shadow-2xs">
                <div className="font-extrabold flex items-center gap-1.5 text-sky-900 dark:text-sky-200">
                  <AlertTriangle className="w-3.5 h-3.5 text-sky-600 dark:text-sky-400 shrink-0" />
                  <span>Important Rule: Multi-Section Teams &amp; Section Switching</span>
                </div>
                <ul className="list-disc pl-4 space-y-1 text-sky-900/90 dark:text-sky-200/90 leading-relaxed">
                  <li>
                    If the same crew works across different sections, register each with a separate team name and select its section (e.g.,{' '}
                    <strong className="font-mono text-sky-950 dark:text-white">Alex NC Team 1</strong> under New Connection,{' '}
                    <strong className="font-mono text-sky-950 dark:text-white">Alex Civil Team 1</strong> under Civil).
                  </li>
                  <li>
                    An active team&apos;s Project Section can only be changed after all <strong>In-Hand stock</strong> issued under its current section is fully balanced to <strong>0</strong> (via Material Usage or Team Returns).
                  </li>
                </ul>
              </div>

              {/* Dynamic Team Members with Individual Names and ID Numbers */}
              <div className="border border-slate-200/80 dark:border-slate-800 rounded-2xl p-4 bg-slate-50/80 dark:bg-slate-800/40 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <label className="text-xs font-extrabold text-slate-900 dark:text-white flex items-center gap-1.5">
                    <Users2 className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                    <span>Team Members ({teamMembers.length})</span>
                  </label>
                  <span className="text-[10px] text-slate-500 dark:text-slate-400 font-medium">
                    Optional now · All fields required to add
                  </span>
                </div>

                {/* Input row for adding a member */}
                <div className="space-y-2 bg-white dark:bg-slate-900 p-3 rounded-xl border border-slate-200/80 dark:border-slate-800 shadow-2xs">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <input
                      type="text"
                      placeholder="Member Full Name *"
                      value={newMemberName}
                      onChange={(e) => setNewMemberName(e.target.value)}
                      className="w-full px-3 py-2 border border-slate-200 dark:border-slate-700 rounded-xl text-xs dark:bg-slate-800 dark:text-white focus:outline-none focus:border-emerald-600"
                    />
                    <input
                      type="text"
                      placeholder="ID / NIC Number *"
                      value={newMemberIdNumber}
                      onChange={(e) => setNewMemberIdNumber(e.target.value)}
                      className="w-full px-3 py-2 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-mono tabular-nums uppercase dark:bg-slate-800 dark:text-white focus:outline-none focus:border-emerald-600"
                    />
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-center">
                    <div className="sm:col-span-5">
                      <input
                        type="text"
                        placeholder="Role / Skill (e.g. Technician) *"
                        value={newMemberRole}
                        onChange={(e) => setNewMemberRole(e.target.value)}
                        className="w-full px-3 py-2 border border-slate-200 dark:border-slate-700 rounded-xl text-xs dark:bg-slate-800 dark:text-white focus:outline-none focus:border-emerald-600"
                      />
                    </div>
                    <div className="sm:col-span-4">
                      <input
                        type="tel"
                        placeholder={`Phone (${detectActivePhoneCountry({ phoneValue: newMemberPhone }).dialCode}) *`}
                        value={newMemberPhone}
                        onChange={(e) => setNewMemberPhone(enforceCountryPhoneInput(e.target.value))}
                        className="w-full px-3 py-2 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-mono dark:bg-slate-800 dark:text-white focus:outline-none focus:border-emerald-600"
                      />
                    </div>
                    <div className="sm:col-span-3">
                      <button
                        type="button"
                        onClick={handleAddTeamMember}
                        className="w-full py-2 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl text-xs font-bold transition flex items-center justify-center gap-1 cursor-pointer shadow-xs whitespace-nowrap"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>Add</span>
                      </button>
                    </div>
                  </div>
                </div>

                {/* Added members list */}
                {teamMembers.length > 0 ? (
                  <div className="max-h-36 overflow-y-auto space-y-1 divide-y divide-slate-100 dark:divide-slate-800 bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-1.5">
                    {teamMembers.map((m, idx) => (
                      <div key={m.id} className="flex items-center justify-between px-2.5 py-1.5 text-xs">
                        <div className="flex items-start gap-2 min-w-0">
                          <span className="text-[10px] font-mono tabular-nums font-bold text-slate-400 w-4 shrink-0 mt-0.5">{idx + 1}.</span>
                          <div className="break-words leading-snug min-w-0">
                            <span className="font-semibold text-slate-900 dark:text-slate-200">{m.name}</span>
                            <span className="ml-2 font-mono tabular-nums text-[10px] text-emerald-700 dark:text-emerald-300 font-bold">
                              · {m.idNumber}
                            </span>
                            {m.role && <span className="ml-1 text-[10px] text-slate-500">({m.role})</span>}
                            {m.phone && (
                              <span className="ml-1.5 font-mono tabular-nums text-[10px] text-slate-500 dark:text-slate-400">
                                · {m.phone}
                              </span>
                            )}
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleRemoveTeamMember(m.id)}
                          className="text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 p-1 cursor-pointer"
                          title="Remove member"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-[11px] text-slate-400 dark:text-slate-500 text-center py-1">
                    No members added yet. You can register with Team Leader only and add members later via Edit.
                  </p>
                )}
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
                  Crew Size (Auto)
                </label>
                <input
                  type="number"
                  min="1"
                  value={teamMembers.length + 1}
                  readOnly
                  disabled
                  title="Automatically calculated: 1 Team Leader + added Team Members"
                  className="w-full px-4 py-2.5 border border-emerald-200/90 dark:border-emerald-800/60 rounded-2xl text-xs font-mono tabular-nums font-bold bg-emerald-50/60 dark:bg-emerald-950/30 text-emerald-900 dark:text-emerald-300 focus:outline-none transition-all cursor-not-allowed"
                />
                <span className="block mt-1 text-[10px] text-emerald-600 dark:text-emerald-400 font-semibold">
                  {teamMembers.length === 0
                    ? '1 Team Leader Only'
                    : `1 Leader + ${teamMembers.length} Member${teamMembers.length === 1 ? '' : 's'}`}
                </span>
              </div>

              <div className="flex items-center gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={handleClearTeamForm}
                  className="px-4 py-2.5 border border-slate-200 dark:border-slate-700 rounded-full text-xs font-semibold text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-all flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap"
                  title="Clear all team form fields"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Clear</span>
                </button>
                <SplitActionButton
                  type="submit"
                  tone="amber"
                  icon={Plus}
                  className="flex-1"
                >
                  Register Field Team
                </SplitActionButton>
              </div>
            </form>
          </div>
          ) : (
            <div className="lg:col-span-5 bg-white/90 dark:bg-slate-900/90 backdrop-blur-xl rounded-3xl border border-slate-200 dark:border-slate-800 p-6 shadow-sm flex flex-col items-center justify-center text-center space-y-3">
              <div className="w-12 h-12 rounded-2xl bg-slate-100 dark:bg-slate-800 flex items-center justify-center text-slate-500">
                <Lock className="w-6 h-6" />
              </div>
              <div className="space-y-1.5">
                <h3 className="font-bold text-sm text-slate-900 dark:text-white">
                  Field Working Teams Registry (View-Only)
                </h3>
                <p className="text-xs text-slate-600 dark:text-slate-400 max-w-sm leading-relaxed">
                  Team registration, editing, and deletion are managed exclusively by <strong>Main Admin (Super Admin Central)</strong>.
                </p>
              </div>
              <div className="w-full max-w-sm rounded-2xl bg-sky-50/90 dark:bg-sky-950/30 border border-sky-200 dark:border-sky-800/60 p-3.5 text-left text-[11px] text-sky-950 dark:text-sky-200 space-y-1">
                <div className="font-extrabold flex items-center gap-1.5">
                  <ArrowRightLeft className="w-3.5 h-3.5 text-sky-700 dark:text-sky-400 shrink-0" />
                  <span>Own-Site Team Transfer Permission</span>
                </div>
                <p className="text-sky-900/90 dark:text-sky-300 leading-relaxed">
                  You can inspect all teams and use the <strong>Transfer / Return</strong> actions strictly for teams currently assigned to your own site(s). Every transfer records your name in Team History as the responsible site officer.
                </p>
              </div>
              <div className="px-3 py-1.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-[11px] text-slate-500 dark:text-slate-400">
                Logged in as: <strong className="text-slate-800 dark:text-slate-200">{actorDisplayName}</strong> ({currentUser.role})
              </div>
            </div>
          )}

          {/* Teams Cards List with High-Craft Liquid Glass Cards */}
          <div className="lg:col-span-7 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3 bg-white/75 dark:bg-slate-900/75 backdrop-blur-xl rounded-2xl px-4 py-3 border border-white/85 dark:border-slate-800 ring-1 ring-slate-900/[0.05] shadow-xs">
              <div className="flex items-center gap-2.5">
                <div className="w-2 h-5 rounded-full bg-emerald-500" />
                <h2 className="font-extrabold text-sm text-slate-900 dark:text-white tracking-tight">
                  Active Field Crews
                </h2>
                <span className="text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums font-bold">
                  · {activeTeams.length} Registered
                </span>
              </div>
              {isCentralAdmin ? (
                <div className="flex items-center gap-2">
                  {selectedTeamIds.length > 0 && (
                    <button
                      onClick={handleBulkDeleteTeams}
                      className="px-3 py-1.5 bg-rose-50 text-rose-700 hover:bg-rose-100 dark:bg-rose-950/40 dark:text-rose-400 border border-rose-200 dark:border-rose-900/50 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer whitespace-nowrap"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>Delete Selected ({selectedTeamIds.length})</span>
                    </button>
                  )}
                  {activeTeams.length > 0 && (
                    <button
                      onClick={handleClearAllTeams}
                      className="px-3 py-1.5 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-rose-50 hover:text-rose-700 dark:hover:bg-rose-950/30 border border-slate-200/90 dark:border-slate-700 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition-all cursor-pointer shadow-2xs whitespace-nowrap"
                      title="Move all field teams to Recycle Bin"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      <span>Clear All Teams</span>
                    </button>
                  )}
                </div>
              ) : (
                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700 text-[11px] font-bold">
                  <Lock className="w-3 h-3 text-slate-500" />
                  <span>View-Only · Transfer Own Site Only</span>
                </span>
              )}
            </div>

            {activeTeams.length === 0 ? (
              <div className="bg-white/85 dark:bg-slate-900/85 backdrop-blur-xl rounded-3xl border border-white/90 dark:border-slate-800 ring-1 ring-slate-900/[0.05] p-10 text-center space-y-2 shadow-sm">
                <div className="w-12 h-12 rounded-2xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 flex items-center justify-center mx-auto mb-2">
                  <Users2 className="w-6 h-6" />
                </div>
                <h3 className="font-extrabold text-sm text-slate-900 dark:text-white">
                  No Active Field Teams Registered
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 max-w-sm mx-auto leading-relaxed">
                  Use the Field Work Team registration panel on the left to register your field squads, team leaders, and team members.
                </p>
              </div>
            ) : (
              <div className="space-y-4">
              <div className={`grid grid-cols-1 ${activeTeams.length > 1 ? '2xl:grid-cols-2' : ''} gap-4`}>
                {masterTeamsPagination.paginatedItems.map((t, idx) => {
                  const s = activeSites.find((site) => site.id === t.assignedSiteId);
                  const isChecked = selectedTeamIds.includes(t.id);
                  const hasMembers = t.members && t.members.length > 0;
                  const leaderInitials = (t.teamLeaderName || 'TL')
                    .split(' ')
                    .filter(Boolean)
                    .slice(0, 2)
                    .map((part) => part[0]?.toUpperCase())
                    .join('');

                  const isTemp = t.assignmentStatus === 'Temporary';
                  const initialBase = getTeamInitialBaseSite(t, activeSites);
                  const isAtInitialBase = t.assignedSiteId === initialBase.siteId;
                  const isAwayFromHomeBase = isTeamAwayFromInitialBase(t, activeSites);
                  const cleanBaseName = extractBaseTeamName(t.teamName, t.baseTeamName);
                  const prevSiteId = t.pendingClearanceSiteId || t.previousSiteId;
                  const prevSiteObj = prevSiteId ? activeSites.find((st) => st.id === prevSiteId) : undefined;
                  const prevSiteName = t.pendingClearanceSiteName || t.previousSiteName || prevSiteObj?.name;
                  const prevSitePendingUnits = prevSiteId
                    ? getTeamSiteInHandStock(t.id, prevSiteId).totalUnitsHeld
                    : 0;
                  const completeHistory = getTeamCompleteAssignmentHistory(t, activeSites);
                  const canTransferThisTeam = canUserTransferTeamAtCurrentSite(
                    currentUser,
                    t,
                    activeSites
                  );

                  return (
                    <div
                      key={t.id}
                      className={`relative overflow-hidden rounded-3xl p-5 sm:p-6 transition-all duration-200 flex flex-col justify-between group ${
                        isChecked
                          ? 'bg-emerald-50/40 dark:bg-slate-900 border-2 border-emerald-500 shadow-md'
                          : isTemp
                          ? 'bg-gradient-to-br from-amber-50/70 via-white/95 to-amber-50/40 dark:from-slate-900/95 dark:via-slate-900/90 dark:to-amber-950/20 backdrop-blur-xl border-2 border-amber-400/80 dark:border-amber-600/60 shadow-[0_10px_28px_-12px_rgba(245,158,11,0.2)]'
                          : 'bg-gradient-to-br from-white/95 via-white/90 to-slate-50/85 dark:from-slate-900/95 dark:via-slate-900/90 dark:to-slate-800/80 backdrop-blur-xl border border-white/95 dark:border-slate-800 ring-1 ring-slate-900/[0.06] dark:ring-white/[0.06] shadow-[0_10px_28px_-12px_rgba(15,23,42,0.1)] hover:shadow-[0_18px_38px_-12px_rgba(16,185,129,0.18)] hover:border-emerald-400/50'
                      }`}
                    >
                      <div>
                        {/* Header Row 1: Icon + Site/Code + Action Bar */}
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex items-center gap-2.5 min-w-0">
                            <div
                              className={`w-9 h-9 rounded-xl text-white flex items-center justify-center shrink-0 shadow-sm ${
                                isTemp
                                  ? 'bg-gradient-to-br from-amber-500 to-orange-600 shadow-amber-500/20'
                                  : 'bg-gradient-to-br from-emerald-600 to-teal-700 shadow-emerald-600/20'
                              }`}
                            >
                              <Users2 className="w-4 h-4" />
                            </div>
                            <div className="min-w-0">
                              <div className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-[11px] font-bold text-emerald-700 dark:text-emerald-400 leading-tight">
                                <span className="truncate max-w-[200px]">
                                  {s ? formatSiteHierarchyLabel(s, activeSites) : 'Central Base'}
                                </span>
                                <span aria-hidden="true">·</span>
                                <span className="font-mono tabular-nums text-[10px] text-slate-500 dark:text-slate-400 shrink-0">
                                  SQ-{String(masterTeamsPagination.startIndex + idx + 1).padStart(4, '0')}
                                </span>
                              </div>
                              <div className="text-[10px] font-semibold text-sky-700 dark:text-sky-400 leading-tight mt-0.5">
                                Initial Base: {initialBase.siteName}
                              </div>
                            </div>
                          </div>

                          {/* Unified Glass Action Bar */}
                          <div className="flex items-center gap-0.5 bg-slate-100/85 dark:bg-slate-800/80 border border-slate-200/80 dark:border-slate-700/80 rounded-xl px-1.5 py-1 shrink-0">
                            {isCentralAdmin && (
                              <input
                                type="checkbox"
                                checked={isChecked}
                                onChange={() =>
                                  setSelectedTeamIds((prev) =>
                                    prev.includes(t.id) ? prev.filter((id) => id !== t.id) : [...prev, t.id]
                                  )
                                }
                                title="Select team for bulk action"
                                className="w-3.5 h-3.5 mx-1 rounded border-slate-300 text-emerald-600 focus:ring-emerald-500 cursor-pointer"
                              />
                            )}
                            <button
                              onClick={() => setTeamModalState({ teamId: t.id, tab: 'details' })}
                              className="p-1.5 rounded-lg text-slate-600 dark:text-slate-300 hover:text-emerald-700 dark:hover:text-emerald-400 hover:bg-white dark:hover:bg-slate-700 transition-colors cursor-pointer"
                              title="View All Assigned Sites & Officer Responsibility History"
                            >
                              <History className="w-3.5 h-3.5" />
                            </button>
                            {isAwayFromHomeBase && canTransferThisTeam && (
                              <button
                                onClick={() => {
                                  const res = returnTeamToInitialSite(t.id);
                                  showToast(res.message);
                                }}
                                className="p-1.5 rounded-lg text-sky-700 dark:text-sky-400 hover:text-sky-900 dark:hover:text-sky-300 hover:bg-sky-50 dark:hover:bg-sky-950/40 transition-colors cursor-pointer"
                                title={`Return Team to Initial Base Site (${initialBase.siteName})`}
                              >
                                <RotateCcw className="w-3.5 h-3.5" />
                              </button>
                            )}
                            {canTransferThisTeam && (
                              <button
                                onClick={() => setTeamModalState({ teamId: t.id, tab: 'transfer' })}
                                className="p-1.5 rounded-lg text-amber-700 dark:text-amber-400 hover:text-amber-900 dark:hover:text-amber-300 hover:bg-amber-50 dark:hover:bg-amber-950/40 transition-colors cursor-pointer"
                                title="Transfer Team to Another Site"
                              >
                                <ArrowRightLeft className="w-3.5 h-3.5" />
                              </button>
                            )}
                            {isCentralAdmin && (
                              <>
                                <button
                                  onClick={() => setEditingTeam({ ...t })}
                                  className="p-1.5 rounded-lg text-slate-600 dark:text-slate-300 hover:text-slate-950 dark:hover:text-white hover:bg-white dark:hover:bg-slate-700 transition-colors cursor-pointer"
                                  title="Edit Team"
                                >
                                  <Edit2 className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  onClick={() => handleDeleteTeam(t)}
                                  className="p-1.5 rounded-lg text-slate-500 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors cursor-pointer"
                                  title="Delete Team"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </>
                            )}
                          </div>
                        </div>

                        {/* Header Row 2: Full-width Team Title, Project Section Badge & Stock Lock Badge */}
                        <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <h3 className="font-bold text-slate-900 dark:text-white text-sm tracking-tight leading-snug">
                              {isAtInitialBase ? cleanBaseName : t.teamName}
                            </h3>
                            {(() => {
                              const secObj = projectTypes.find((pt) => pt.id === t.projectTypeId);
                              const secName = secObj?.name || t.projectTypeName;
                              if (secName) {
                                return (
                                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-teal-50 dark:bg-teal-950/50 border border-teal-200 dark:border-teal-800/60 text-[10px] font-extrabold text-teal-800 dark:text-teal-300">
                                    <Layers className="w-2.5 h-2.5 shrink-0" />
                                    <span>{secObj?.code ? `[${secObj.code}] ` : ''}{secName}</span>
                                  </span>
                                );
                              }
                              if (!isCentralAdmin) {
                                return (
                                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-amber-50 border border-amber-200 text-[10px] font-bold text-amber-800">
                                    <AlertTriangle className="w-2.5 h-2.5 shrink-0 text-amber-600" />
                                    <span>Section Unassigned</span>
                                  </span>
                                );
                              }
                              return (
                                <button
                                  type="button"
                                  onClick={() => setEditingTeam({ ...t })}
                                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-amber-100 hover:bg-amber-200 border border-amber-300 text-[10px] font-extrabold text-amber-900 cursor-pointer"
                                  title="Click to assign a Project Section to this legacy team"
                                >
                                  <AlertTriangle className="w-2.5 h-2.5 shrink-0 text-amber-700" />
                                  <span>Assign Project Section</span>
                                </button>
                              );
                            })()}
                          </div>
                          {hasTeamReceivedAnyStock(t.id) && (
                            <div className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 border border-slate-200/80 dark:border-slate-700 text-[10px] font-semibold text-slate-600 dark:text-slate-300 whitespace-nowrap shrink-0">
                              <Lock className="w-2.5 h-2.5 text-amber-600 dark:text-amber-400 shrink-0" />
                              <span>Team Name Locked (Stock Issued)</span>
                            </div>
                          )}
                        </div>

                        {/* TEMPORARY OR PERMANENT SITE ASSIGNMENT BANNER */}
                        {isTemp ? (
                          <div className="mt-3.5 rounded-2xl bg-amber-100/80 dark:bg-amber-950/50 border border-amber-300 dark:border-amber-700/70 p-3 space-y-2">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <span className="inline-flex items-center gap-1.5 text-xs font-extrabold text-amber-950 dark:text-amber-200">
                                <Clock className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400 shrink-0" />
                                {getTemporaryAssignmentBadgeLabel(s?.name || 'New Site')}
                              </span>
                              {!isAtInitialBase && prevSiteName && (
                                <span className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-white/80 dark:bg-slate-900/70 text-amber-900 dark:text-amber-300 border border-amber-300/60 dark:border-amber-800">
                                  Previous Site: {prevSiteName}
                                </span>
                              )}
                            </div>

                            {isAtInitialBase ? (
                              <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                                <span className="text-[11px] text-amber-900/90 dark:text-amber-300/90 font-medium">
                                  Back at Initial Base ({initialBase.siteName}). Restore Permanent status as &ldquo;{cleanBaseName}&rdquo; (no Ref suffix).
                                </span>
                                {canTransferThisTeam && (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      const res = returnTeamToInitialSite(t.id, undefined, true);
                                      showToast(res.message);
                                    }}
                                    className="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-[11px] font-extrabold shadow-xs transition flex items-center gap-1.5 cursor-pointer shrink-0"
                                  >
                                    <CheckCircle2 className="w-3.5 h-3.5" />
                                    <span>Restore Permanent ({cleanBaseName})</span>
                                  </button>
                                )}
                              </div>
                            ) : prevSitePendingUnits > 0 ? (
                              <div className="space-y-2">
                                <div className="flex items-start gap-2 text-[11px] text-rose-800 dark:text-rose-300 bg-rose-50/90 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800/60 rounded-xl p-2">
                                  <AlertTriangle className="w-3.5 h-3.5 text-rose-600 dark:text-rose-400 shrink-0 mt-0.5" />
                                  <div>
                                    <strong>{formatNumber(prevSitePendingUnits)} Units Unreturned</strong> on{' '}
                                    <strong>{prevSiteName || 'Previous Site'}</strong>. Once cleared, this assignment automatically promotes to{' '}
                                    <strong>Permanent (Ref: {prevSiteName})</strong>.
                                  </div>
                                </div>
                                {isAwayFromHomeBase && canTransferThisTeam && (
                                  <div className="flex justify-end">
                                    <button
                                      type="button"
                                      onClick={() => {
                                        const res = returnTeamToInitialSite(t.id);
                                        showToast(res.message);
                                      }}
                                      className="px-3 py-1.5 rounded-xl bg-sky-600 hover:bg-sky-500 text-white text-[11px] font-extrabold shadow-xs transition flex items-center gap-1.5 cursor-pointer"
                                    >
                                      <RotateCcw className="w-3.5 h-3.5" />
                                      <span>Return to Initial Site ({initialBase.siteName})</span>
                                    </button>
                                  </div>
                                )}
                              </div>
                            ) : (
                              <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                                <span className="text-[11px] text-amber-900/90 dark:text-amber-300/90 font-medium">
                                  {prevSiteName
                                    ? `0 pending stock on ${prevSiteName}. Ready to confirm as Permanent or Return to Initial Base.`
                                    : 'Temporary assignment ready for Permanent confirmation.'}
                                </span>
                                {canTransferThisTeam && (
                                  <div className="flex flex-wrap items-center gap-1.5">
                                    {isAwayFromHomeBase && (
                                      <button
                                        type="button"
                                        onClick={() => {
                                          const res = returnTeamToInitialSite(t.id);
                                          showToast(res.message);
                                        }}
                                        className="px-2.5 py-1.5 rounded-xl bg-sky-600 hover:bg-sky-500 text-white text-[11px] font-extrabold shadow-xs transition flex items-center gap-1 cursor-pointer shrink-0"
                                      >
                                        <RotateCcw className="w-3.5 h-3.5" />
                                        <span>Return to Initial Site ({initialBase.siteName})</span>
                                      </button>
                                    )}
                                    <button
                                      type="button"
                                      onClick={() => {
                                        const res = promoteTeamAssignmentToPermanent(t.id);
                                        showToast(res.message);
                                      }}
                                      className="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-[11px] font-extrabold shadow-xs transition flex items-center gap-1.5 cursor-pointer shrink-0"
                                    >
                                      <CheckCircle2 className="w-3.5 h-3.5" />
                                      <span>
                                        Confirm Permanent{prevSiteName ? ` (Ref: ${prevSiteName})` : ''}
                                      </span>
                                    </button>
                                  </div>
                                )}
                              </div>
                            )}
                          </div>
                        ) : !isAtInitialBase && t.previousSiteName ? (
                          <div className="mt-3 rounded-xl bg-emerald-50/80 dark:bg-emerald-950/30 border border-emerald-200/80 dark:border-emerald-800/50 px-3 py-2 flex flex-wrap items-center justify-between gap-2 text-[11px]">
                            <span className="inline-flex items-center gap-1.5 font-extrabold text-emerald-800 dark:text-emerald-300">
                              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                              Permanent Assignment — {s?.name || 'Site'} (Ref: {t.previousSiteName})
                            </span>
                            {canTransferThisTeam && (
                              <button
                                type="button"
                                onClick={() => {
                                  const res = returnTeamToInitialSite(t.id);
                                  showToast(res.message);
                                }}
                                className="px-2.5 py-1 rounded-lg bg-sky-600 hover:bg-sky-500 text-white text-[10px] font-extrabold transition flex items-center gap-1 cursor-pointer"
                              >
                                <RotateCcw className="w-3 h-3" />
                                <span>Return to Initial Site ({initialBase.siteName})</span>
                              </button>
                            )}
                          </div>
                        ) : null}

                        {/* Structured Leader & Contact Surface */}
                        <div className="mt-3.5 rounded-2xl bg-slate-50/90 dark:bg-slate-800/50 border border-slate-200/70 dark:border-slate-700/60 p-3.5 space-y-2.5">
                          <div className="flex flex-wrap items-start justify-between gap-2">
                            <div className="flex items-start gap-2.5 min-w-0 flex-1">
                              <div className="w-7 h-7 rounded-lg bg-slate-900 dark:bg-emerald-600 text-emerald-400 dark:text-white font-extrabold text-[11px] flex items-center justify-center shrink-0 mt-0.5">
                                {leaderInitials || 'TL'}
                              </div>
                              <div className="min-w-0 flex-1">
                                <div className="text-[10px] font-medium text-slate-500 dark:text-slate-400 leading-none">
                                  Squad Leader
                                </div>
                                <div className="text-xs font-bold text-slate-900 dark:text-white leading-snug break-words mt-0.5">
                                  {t.teamLeaderName}
                                </div>
                              </div>
                            </div>
                            {t.teamLeaderIdNumber && (
                              <span className="font-mono tabular-nums text-[10px] font-bold text-slate-600 dark:text-slate-300 shrink-0">
                                ID: {t.teamLeaderIdNumber}
                              </span>
                            )}
                          </div>

                          <div className="space-y-2.5 pt-2.5 border-t border-slate-200/60 dark:border-slate-700/60 text-xs">
                            <div className="flex items-start gap-2 min-w-0">
                              <MapPin className="w-3.5 h-3.5 text-slate-400 dark:text-slate-500 shrink-0 mt-0.5" />
                              <div className="min-w-0 flex-1">
                                <div className="text-[10px] font-medium text-slate-400 dark:text-slate-500 leading-none">
                                  Current Assigned Base ({isTemp ? 'Temporary' : 'Permanent'})
                                </div>
                                <div className="text-xs font-semibold text-slate-700 dark:text-slate-200 leading-snug break-words mt-0.5">
                                  {isTemp
                                    ? getTemporaryAssignmentBadgeLabel(s?.name || 'Central HQ')
                                    : s?.name || 'Central HQ'}
                                  {s?.location ? (
                                    <span className="text-[11px] font-normal text-slate-500 dark:text-slate-400">
                                      {' '}· {s.location}
                                    </span>
                                  ) : null}
                                </div>
                              </div>
                            </div>

                            {/* All Assigned Sites History Summary */}
                            <div className="pt-2 border-t border-slate-200/50 dark:border-slate-700/50 space-y-1.5">
                              <div className="flex items-center justify-between">
                                <span className="text-[10px] font-bold text-slate-500 dark:text-slate-400 flex items-center gap-1">
                                  <History className="w-3 h-3 text-emerald-600 dark:text-emerald-400" />
                                  All Assigned Sites ({completeHistory.length})
                                </span>
                                <button
                                  type="button"
                                  onClick={() => setTeamModalState({ teamId: t.id, tab: 'details' })}
                                  className="text-[10px] font-extrabold text-emerald-700 dark:text-emerald-400 hover:underline cursor-pointer"
                                >
                                  View Full History →
                                </button>
                              </div>
                              <div className="flex flex-wrap gap-1.5">
                                {completeHistory.map((h) => {
                                  const isCurrent = h.status === 'Active';
                                  return (
                                    <span
                                      key={h.id}
                                      onClick={() => setTeamModalState({ teamId: t.id, tab: 'details' })}
                                      className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-lg text-[10px] font-bold border cursor-pointer ${
                                        isCurrent
                                          ? h.assignmentType === 'Temporary'
                                            ? 'bg-amber-100/90 dark:bg-amber-950/50 text-amber-900 dark:text-amber-300 border-amber-300 dark:border-amber-700'
                                            : 'bg-emerald-100/80 dark:bg-emerald-950/50 text-emerald-900 dark:text-emerald-300 border-emerald-300 dark:border-emerald-700'
                                          : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-400 border-slate-200 dark:border-slate-700'
                                      }`}
                                    >
                                      <span>{h.siteName}</span>
                                      <span className="opacity-75">
                                        ({h.assignmentType}
                                        {isCurrent ? ' • Active' : ''})
                                      </span>
                                    </span>
                                  );
                                })}
                              </div>
                              {(() => {
                                const latestRec = completeHistory[completeHistory.length - 1];
                                if (!latestRec) return null;
                                const isTransfer = completeHistory.length > 1 || Boolean(latestRec.previousSiteId);
                                if (!isTransfer && !latestRec.assignedBy) return null;
                                return (
                                  <div className="text-[10px] text-slate-600 dark:text-slate-300 flex flex-wrap items-center gap-1 pt-0.5">
                                    <UserCheck className="w-3 h-3 text-amber-600 dark:text-amber-400 shrink-0" />
                                    <span>
                                      {isTransfer ? 'Transferred By:' : 'Registered By:'}{' '}
                                      <strong className="text-slate-800 dark:text-white">
                                        {latestRec.assignedBy || 'System Super Admin'}
                                      </strong>
                                      {latestRec.assignedBySiteName ? ` (${latestRec.assignedBySiteName})` : ''}
                                      {isTransfer ? ' · Site Officer Responsibility' : ''}
                                    </span>
                                  </div>
                                );
                              })()}
                            </div>

                            <div className="flex items-start gap-2 min-w-0 pt-2 border-t border-slate-200/50 dark:border-slate-700/50">
                              <Phone className="w-3.5 h-3.5 text-slate-400 dark:text-slate-500 shrink-0 mt-0.5" />
                              <div className="min-w-0 flex-1">
                                <div className="text-[10px] font-medium text-slate-400 dark:text-slate-500 leading-none">
                                  Contact Phone
                                </div>
                                <div className="text-xs font-mono tabular-nums font-semibold text-slate-700 dark:text-slate-200 leading-snug break-words mt-0.5">
                                  {t.contactPhone || 'Not specified'}
                                </div>
                              </div>
                            </div>
                          </div>

                          {/* Team Members Sub-list */}
                          {hasMembers ? (
                            <div className="pt-2.5 border-t border-slate-200/60 dark:border-slate-700/60 space-y-1.5">
                              <div className="flex items-center justify-between text-[10px] font-bold text-slate-500 dark:text-slate-400">
                                <span>Registered Crew Members</span>
                                <span className="font-mono tabular-nums">{t.members!.length} Members</span>
                              </div>
                              <div className="space-y-1 max-h-40 overflow-y-auto pr-1">
                                {t.members!.map((m, mIdx) => (
                                  <div
                                    key={m.id}
                                    className="flex flex-wrap items-start justify-between gap-2 text-[11px] bg-white/80 dark:bg-slate-900/70 px-2.5 py-1.5 rounded-lg border border-slate-200/60 dark:border-slate-800"
                                  >
                                    <span className="font-semibold text-slate-800 dark:text-slate-200 break-words min-w-0 flex-1">
                                      <span className="font-mono tabular-nums text-slate-400 mr-1">{mIdx + 1}.</span>
                                      {m.name}
                                    </span>
                                    <span className="font-mono tabular-nums text-[10px] text-emerald-700 dark:text-emerald-400 font-bold shrink-0">
                                      {m.idNumber}
                                    </span>
                                  </div>
                                ))}
                              </div>
                            </div>
                          ) : (
                            <div className="pt-2 border-t border-slate-200/60 dark:border-slate-700/60 text-[11px] text-slate-400 dark:text-slate-500 flex items-center justify-between">
                              <span>Individual member details not logged</span>
                              {isCentralAdmin && (
                                <button
                                  type="button"
                                  onClick={() => setEditingTeam({ ...t })}
                                  className="text-[11px] font-bold text-emerald-700 dark:text-emerald-400 hover:underline cursor-pointer"
                                >
                                  + Add Member
                                </button>
                              )}
                            </div>
                          )}
                        </div>
                      </div>

                      {/* Footer Telemetry Strip */}
                      <div className="mt-4 pt-3 border-t border-slate-200/60 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2 text-xs">
                        <span className="text-slate-600 dark:text-slate-400">
                          Total Strength:{' '}
                          <strong className="font-mono tabular-nums text-slate-900 dark:text-white font-extrabold">
                            {t.crewSize} Personnel
                          </strong>
                        </span>

                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => setTeamModalState({ teamId: t.id, tab: 'details' })}
                            className="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-[11px] font-bold transition flex items-center gap-1 cursor-pointer"
                          >
                            <History className="w-3 h-3" />
                            <span>Assigned Sites ({completeHistory.length})</span>
                          </button>
                          {canTransferThisTeam && (
                            <button
                              type="button"
                              onClick={() => setTeamModalState({ teamId: t.id, tab: 'transfer' })}
                              className="px-2.5 py-1 rounded-lg bg-amber-500/15 hover:bg-amber-500/25 text-amber-800 dark:text-amber-300 border border-amber-400/40 text-[11px] font-extrabold transition flex items-center gap-1 cursor-pointer"
                            >
                              <ArrowRightLeft className="w-3 h-3" />
                              <span>Transfer Site</span>
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
              <TablePaginationBar
                pagination={masterTeamsPagination}
                itemLabel="teams"
                className="rounded-2xl border border-slate-200 dark:border-slate-800"
              />
              </div>
            )}
          </div>
        </div>
      )}

      {/* EDIT ITEM MODAL */}
      {editingItem && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 flex items-center justify-center p-3 sm:p-4 backdrop-blur-md animate-in fade-in duration-150">
          <div className="bg-white dark:bg-slate-900 rounded-2xl shadow-2xl max-w-lg w-full max-h-[88vh] flex flex-col overflow-hidden border border-slate-200 dark:border-slate-800 animate-in zoom-in-95 duration-150">
            <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 px-5 sm:px-6 py-4 bg-white dark:bg-slate-900 shrink-0">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-white flex items-center justify-center font-bold">
                  <Edit2 className="w-4 h-4" />
                </div>
                <h3 className="font-extrabold text-base text-slate-900 dark:text-white tracking-tight">Edit Registered Item</h3>
              </div>
              <button
                type="button"
                onClick={handleCloseEditItemModal}
                className="p-1.5 text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer transition-colors"
                title="Close"
                aria-label="Close"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveItemEdit} className="flex flex-col flex-1 min-h-0">
              <div className="p-5 sm:p-6 overflow-y-auto space-y-4 flex-1">
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Item Code</label>
                <input
                  type="text"
                  value={editingItem.itemCode}
                  onChange={(e) => setEditingItem({ ...editingItem, itemCode: e.target.value.toUpperCase() })}
                  className="w-full px-3.5 py-2.5 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-mono uppercase bg-slate-50/50 dark:bg-slate-800/50 dark:text-white focus:ring-4 focus:ring-slate-900/5 focus:border-slate-900 focus:outline-none transition-all"
                  required
                />
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Barcode / EAN (USB &amp; Mobile Scanner)
                  </label>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() =>
                        setEditingItem({
                          ...editingItem,
                          barcode: generateUniqueBarcode(
                            editingItem.itemCode,
                            activeItems.findIndex((x) => x.id === editingItem.id) + 1,
                            config.barcodePrefix || 'APX-'
                          ),
                        })
                      }
                      className="px-2 py-0.5 rounded bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-300 text-[10px] font-bold transition-colors cursor-pointer"
                    >
                      Auto-Generate
                    </button>
                    <button
                      type="button"
                      onClick={() => setBarcodeScanTarget('edit')}
                      className="px-2 py-0.5 rounded bg-emerald-600 hover:bg-emerald-500 text-white text-[10px] font-bold flex items-center gap-1 transition-colors cursor-pointer"
                    >
                      <ScanLine className="w-3 h-3" />
                      <span>Scan</span>
                    </button>
                  </div>
                </div>
                <input
                  type="text"
                  placeholder="Enter or scan barcode..."
                  value={editingItem.barcode || ''}
                  onChange={(e) => setEditingItem({ ...editingItem, barcode: e.target.value.toUpperCase() })}
                  className="w-full px-3.5 py-2 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-mono uppercase bg-slate-50/50 dark:bg-slate-800/50 dark:text-white focus:ring-4 focus:ring-emerald-500/10 focus:border-emerald-600 focus:outline-none transition-all"
                />
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                    {getClientItemCodeLabel(isSriLankaTenant)} (Optional)
                  </label>
                  <span className="text-[10px] text-slate-400">Blank = OFFLINE / Unmapped</span>
                </div>
                <input
                  type="text"
                  placeholder={isSriLankaTenant ? 'e.g. FO002499 (leave blank if OFFLINE)' : 'e.g. ERP-MAT-0412'}
                  value={editingItem.clientItemCode || ''}
                  onChange={(e) =>
                    setEditingItem({ ...editingItem, clientItemCode: e.target.value.toUpperCase() })
                  }
                  className="w-full px-3.5 py-2 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-mono uppercase bg-slate-50/50 dark:bg-slate-800/50 dark:text-white focus:ring-4 focus:ring-indigo-500/10 focus:border-indigo-500 focus:outline-none transition-all"
                />
              </div>

              <div>
                <div className="flex items-center justify-between gap-2 mb-1">
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Item Name
                  </label>
                  {getItemFlowLockStatus(editingItem.id).isLocked && (
                    <span className="inline-flex items-center gap-1 text-[10px] font-bold text-amber-700 dark:text-amber-300">
                      <Lock className="w-3 h-3 shrink-0" />
                      <span>Locked (Flow Started)</span>
                    </span>
                  )}
                </div>
                {(() => {
                  const flowLock = getItemFlowLockStatus(editingItem.id);
                  return (
                    <>
                      <input
                        type="text"
                        value={editingItem.itemName}
                        disabled={flowLock.isLocked}
                        readOnly={flowLock.isLocked}
                        onChange={(e) => {
                          if (flowLock.isLocked) return;
                          setEditingItem({ ...editingItem, itemName: e.target.value });
                        }}
                        className={`w-full px-3.5 py-2.5 border rounded-xl text-xs transition-all ${
                          flowLock.isLocked
                            ? 'border-amber-300/80 dark:border-amber-700/60 bg-amber-50/70 dark:bg-amber-950/30 text-slate-600 dark:text-slate-300 cursor-not-allowed font-semibold'
                            : 'border-slate-200 dark:border-slate-700 bg-slate-50/50 dark:bg-slate-800/50 dark:text-white focus:ring-4 focus:ring-slate-900/5 focus:border-slate-900 focus:outline-none'
                        }`}
                        required
                      />
                      {flowLock.isLocked && (
                        <p className="mt-1.5 text-[11px] text-amber-800 dark:text-amber-300 font-medium leading-snug flex items-start gap-1.5 bg-amber-50/80 dark:bg-amber-950/30 border border-amber-200/80 dark:border-amber-800/50 rounded-lg px-2.5 py-1.5">
                          <Lock className="w-3.5 h-3.5 text-amber-600 shrink-0 mt-0.5" />
                          <span>
                            Item Name cannot be changed because inventory flow has already started ({flowLock.summaryText}).
                          </span>
                        </p>
                      )}
                    </>
                  );
                })()}
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Category</label>
                  {isMachineryItem(editingItem) ? (
                    <input
                      type="text"
                      value={editingItem.category}
                      onChange={(e) => setEditingItem({ ...editingItem, category: e.target.value })}
                      className="w-full px-3.5 py-2.5 border border-slate-200 dark:border-slate-700 rounded-xl text-xs bg-slate-50/50 dark:bg-slate-800/50 dark:text-white focus:ring-4 focus:ring-slate-900/5 focus:border-slate-900 focus:outline-none transition-all"
                      required
                    />
                  ) : (
                    <div className="space-y-1.5">
                      <select
                        value={editingItem.category}
                        onChange={(e) => {
                          if (e.target.value === '__add_new__') {
                            setShowEditItemAddCategory(true);
                            return;
                          }
                          setEditingItem({ ...editingItem, category: e.target.value });
                        }}
                        className="w-full px-3.5 py-2.5 border border-slate-200 dark:border-slate-700 rounded-xl text-xs bg-white dark:bg-slate-800 dark:text-white focus:ring-4 focus:ring-slate-900/5 focus:border-slate-900 focus:outline-none transition-all font-medium"
                      >
                        <optgroup label={`${activeIndustryProfile.shortLabel} Categories`}>
                          {allowedItemCategories.primary.map((cat) => (
                            <option key={cat} value={cat}>
                              {cat}
                            </option>
                          ))}
                        </optgroup>
                        <optgroup label="Universal Materials & Tools">
                          {allowedItemCategories.general.map((cat) => (
                            <option key={cat} value={cat}>
                              {cat}
                            </option>
                          ))}
                        </optgroup>
                        {(customAndCatalogMaterialCategories.length > 0 ||
                          (editingItem.category && !allMaterialCategories.includes(editingItem.category))) && (
                          <optgroup label="Custom / Existing Categories">
                            {Array.from(
                              new Set([
                                ...customAndCatalogMaterialCategories,
                                ...(editingItem.category && !allMaterialCategories.includes(editingItem.category)
                                  ? [editingItem.category]
                                  : []),
                              ])
                            ).map((cat) => (
                              <option key={cat} value={cat}>
                                {cat}
                              </option>
                            ))}
                          </optgroup>
                        )}
                        <option value="__add_new__">+ Add New Category...</option>
                      </select>
                      {showEditItemAddCategory && (
                        <div className="flex gap-1.5">
                          <input
                            type="text"
                            placeholder="New category..."
                            value={editItemCustomCategoryName}
                            onChange={(e) => setEditItemCustomCategoryName(e.target.value)}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') {
                                e.preventDefault();
                                handleAddCustomMaterialCategory(e, 'edit');
                              }
                            }}
                            className="flex-1 px-2.5 py-1.5 border border-emerald-300 dark:border-emerald-700 rounded-lg text-xs bg-white dark:bg-slate-900 dark:text-white focus:outline-none"
                            autoFocus
                          />
                          <button
                            type="button"
                            onClick={(e) => handleAddCustomMaterialCategory(e, 'edit')}
                            className="px-2.5 py-1.5 bg-emerald-600 text-white font-bold rounded-lg text-[11px] cursor-pointer"
                          >
                            Save
                          </button>
                        </div>
                      )}
                    </div>
                  )}
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Unit of Measure</label>
                  <input
                    type="text"
                    value={editingItem.unit}
                    onChange={(e) => setEditingItem({ ...editingItem, unit: e.target.value })}
                    className="w-full px-3.5 py-2.5 border border-slate-200 dark:border-slate-700 rounded-xl text-xs bg-slate-50/50 dark:bg-slate-800/50 dark:text-white focus:ring-4 focus:ring-slate-900/5 focus:border-slate-900 focus:outline-none transition-all"
                    required
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Unit Price ({config.currencySymbol})</label>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    placeholder="0.00"
                    value={editingItem.unitPrice}
                    onChange={(e) =>
                      setEditingItem({
                        ...editingItem,
                        unitPrice: e.target.value === '' ? '' : Number(e.target.value),
                      })
                    }
                    className="w-full px-3.5 py-2.5 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-mono bg-slate-50/50 dark:bg-slate-800/50 dark:text-white focus:ring-4 focus:ring-slate-900/5 focus:border-slate-900 focus:outline-none transition-all"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Reorder / Low Stock Threshold</label>
                  <input
                    type="number"
                    min="1"
                    placeholder="1"
                    value={editingItem.lowStockThreshold}
                    onChange={(e) =>
                      setEditingItem({
                        ...editingItem,
                        lowStockThreshold: e.target.value === '' ? '' : Number(e.target.value),
                      })
                    }
                    className="w-full px-3.5 py-2.5 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-mono bg-slate-50/50 dark:bg-slate-800/50 dark:text-white focus:ring-4 focus:ring-slate-900/5 focus:border-slate-900 focus:outline-none transition-all"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  🎯 Project Reservation Status
                </label>
                {!editingItem.reservedProjectId ? (
                  <div className="space-y-2">
                    <div className="flex items-center justify-between p-2.5 bg-slate-50 dark:bg-slate-800 rounded-xl border border-slate-200 dark:border-slate-700 text-xs">
                      <span className="text-slate-700 dark:text-slate-300 font-medium">📦 Unrestricted General Stock (Available to All)</span>
                      <button
                        type="button"
                        onClick={() => setEditingItem({ ...editingItem, reservedProjectId: '' })}
                        className="text-[11px] font-bold text-emerald-700 dark:text-emerald-400 hover:underline cursor-pointer"
                      >
                        🔍 Search & Assign Project...
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="space-y-2">
                    {(() => {
                      const selProj = activeProjects.find((p) => p.id === editingItem.reservedProjectId);
                      return (
                        <div className="flex items-center justify-between p-2.5 bg-amber-50 dark:bg-amber-950/50 rounded-xl border border-amber-300 dark:border-amber-700 text-xs">
                          <span className="font-bold text-amber-950 dark:text-amber-200 truncate">
                            🎯 Reserved: {selProj?.projectName || editingItem.reservedProjectName || editingItem.reservedProjectId}
                          </span>
                          <button
                            type="button"
                            onClick={() =>
                              setEditingItem({
                                ...editingItem,
                                reservedProjectId: undefined,
                                reservedProjectName: undefined,
                                isProjectReserved: false,
                              })
                            }
                            className="text-[11px] font-semibold text-rose-700 dark:text-rose-300 hover:underline cursor-pointer shrink-0 ml-2"
                          >
                            Clear / General
                          </button>
                        </div>
                      );
                    })()}
                  </div>
                )}

                {editingItem.reservedProjectId === '' && (
                  <div className="space-y-1.5 pt-2 animate-in fade-in">
                    <input
                      type="text"
                      placeholder="Type project name, ID, or customer to search..."
                      value={editProjectSearchQuery}
                      onChange={(e) => setEditProjectSearchQuery(e.target.value)}
                      className="w-full px-3 py-2 border border-amber-300 dark:border-amber-700 rounded-xl text-xs bg-white dark:bg-slate-900 dark:text-white focus:outline-none font-medium"
                      autoFocus
                    />
                    <div className="max-h-36 overflow-y-auto space-y-1 bg-white dark:bg-slate-900 border border-amber-200 dark:border-amber-800 rounded-xl p-1">
                      <button
                        type="button"
                        onClick={() => {
                          setEditingItem({
                            ...editingItem,
                            reservedProjectId: undefined,
                            reservedProjectName: undefined,
                            isProjectReserved: false,
                          });
                          setEditProjectSearchQuery('');
                        }}
                        className="w-full text-left px-2.5 py-1.5 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg text-xs font-semibold text-slate-700 dark:text-slate-300"
                      >
                        📦 Unrestricted General Stock
                      </button>
                      {activeProjects
                        .filter((p) => {
                          const q = editProjectSearchQuery.toLowerCase();
                          return !q || p.projectName.toLowerCase().includes(q) || p.projectId.toLowerCase().includes(q) || (p.customerName || '').toLowerCase().includes(q);
                        })
                        .map((p) => (
                          <button
                            key={p.id}
                            type="button"
                            onClick={() => {
                              setEditingItem({
                                ...editingItem,
                                reservedProjectId: p.id,
                                reservedProjectName: p.projectName || p.projectId,
                                isProjectReserved: true,
                              });
                              setEditProjectSearchQuery('');
                            }}
                            className="w-full text-left px-2.5 py-1.5 hover:bg-amber-50 dark:hover:bg-amber-950/60 rounded-lg text-xs font-medium text-slate-900 dark:text-white flex items-center justify-between"
                          >
                            <span className="truncate pr-2">🎯 {p.projectName}</span>
                            <span className="font-mono text-[10px] text-amber-700 dark:text-amber-400 font-bold shrink-0">{p.projectId}</span>
                          </button>
                        ))}
                    </div>
                  </div>
                )}
              </div>

              {(() => {
                const serFlowLock = getItemFlowLockStatus(editingItem.id);
                const serMainBal = getMainWarehouseStock(editingItem.id).availableBalance;
                const isSerLocked = serFlowLock.isLocked || serMainBal > 0;
                const lockTitle = isSerLocked
                  ? `Locked: Serialized tracking cannot be changed once stock or transaction history exists (${serFlowLock.summaryText || 'Active Stock Balance'}).`
                  : undefined;
                return (
                  <div
                    title={lockTitle}
                    className={`p-3 rounded-xl border ${
                      isSerLocked
                        ? 'border-amber-200 dark:border-amber-800/70 bg-amber-50/60 dark:bg-amber-950/30'
                        : 'border-slate-200 dark:border-slate-700 bg-slate-50/80 dark:bg-slate-800/50'
                    }`}
                  >
                    <label
                      className={`flex items-start justify-between gap-3 ${
                        isSerLocked ? 'cursor-not-allowed opacity-85' : 'cursor-pointer'
                      }`}
                    >
                      <div className="space-y-0.5">
                        <div className="text-xs font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                          <span>Serialized Asset Tracking</span>
                          {isSerLocked && (
                            <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-amber-100 dark:bg-amber-900/60 text-amber-800 dark:text-amber-300 text-[10px] font-bold">
                              Locked
                            </span>
                          )}
                        </div>
                        <div className="text-[11px] text-slate-600 dark:text-slate-400 leading-snug">
                          {isSerLocked
                            ? `Locked because stock, serialized units, or transaction history already exists (${serFlowLock.summaryText || 'Active Stock Balance'}). Cannot switch between bulk and serialized tracking.`
                            : 'Require 1-by-1 Serial Numbers during GRN / Inbound Receiving, transfers, and service/repair.'}
                        </div>
                      </div>
                      <input
                        type="checkbox"
                        disabled={isSerLocked}
                        checked={isSerializedAssetItem(editingItem)}
                        onChange={(e) => {
                          if (isSerLocked) return;
                          setEditingItem({
                            ...editingItem,
                            isSerialized: e.target.checked,
                          });
                        }}
                        className="mt-0.5 h-4 w-4 rounded border-slate-300 text-amber-600 focus:ring-amber-600 cursor-pointer disabled:cursor-not-allowed disabled:opacity-60 shrink-0"
                      />
                    </label>
                  </div>
                );
              })()}

              <ItemImageUploader
                imageUrl={editingItem.imageUrl}
                imageSizeKb={editingItem.imageSizeKb}
                onChange={(url, kb) =>
                  setEditingItem({
                    ...editingItem,
                    imageUrl: url,
                    imageSizeKb: kb,
                  })
                }
                onUploadSuccess={(url) => unsavedEditItemImagesRef.current.add(url)}
                onUnsavedDiscarded={(url) => unsavedEditItemImagesRef.current.delete(url)}
                compact
              />

              </div>

              <div className="flex justify-end gap-2 px-5 sm:px-6 py-3.5 border-t border-slate-100 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/90 shrink-0">
                <button
                  type="button"
                  onClick={handleCloseEditItemModal}
                  className="px-4 py-2.5 border border-slate-200 dark:border-slate-700 rounded-full text-xs font-semibold text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-all cursor-pointer"
                >
                  Cancel
                </button>
                <SplitActionButton
                  type="submit"
                  tone="emerald"
                  icon={CheckCircle2}
                >
                  Save Changes
                </SplitActionButton>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* TAB 5: CLIENT REGISTER (SYNCED WITH CLIENT FREE STOCK) */}
      {activeTab === 'clients' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* New Client Register Form */}
          {isCentralAdmin ? (
            <div className="lg:col-span-5 relative overflow-hidden bg-white/95 dark:bg-slate-900/95 backdrop-blur-xl rounded-[24px] border border-slate-200/90 dark:border-slate-800 p-6 shadow-[0_12px_36px_-12px_rgba(15,23,42,0.08)] transition-all">
              <div className="absolute -top-16 -right-16 w-36 h-36 rounded-full bg-emerald-500/10 blur-2xl pointer-events-none" />
              <div className="relative flex items-center justify-between pb-4 mb-5 border-b border-slate-100 dark:border-slate-800">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-slate-900 to-slate-800 dark:from-emerald-600 dark:to-teal-700 text-emerald-400 dark:text-white flex items-center justify-center shadow-md shadow-slate-900/10">
                    <Briefcase className="w-5 h-5" />
                  </div>
                  <div>
                    <h2 className="font-extrabold text-base text-slate-900 dark:text-white tracking-tight">New Client Register</h2>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 font-medium">Synced with Client Free Stock (FOC) & Projects</p>
                  </div>
                </div>
                <span className="text-[10px] font-extrabold uppercase tracking-widest text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/70 border border-emerald-200/80 dark:border-emerald-800/60 px-2.5 py-1 rounded-lg">
                  Client Register
                </span>
              </div>

              <form onSubmit={handleCreateClient} className="space-y-3.5 relative">
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">Client Code</label>
                    <input
                      type="text"
                      value={clientCodeInput}
                      onChange={(e) => setClientCodeInput(e.target.value)}
                      placeholder={`Auto e.g. CLT-${String(clients.length + 1).padStart(4, '0')}`}
                      className="w-full px-3.5 py-2.5 border border-slate-200/90 dark:border-slate-700 rounded-xl text-xs font-mono font-bold bg-slate-50/70 dark:bg-slate-800 dark:text-white focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500/30 focus:border-emerald-500 transition-all"
                    />
                  </div>
                  <div>
                    <div className="flex items-center justify-between mb-1.5">
                      <label className="block text-xs font-bold text-slate-700 dark:text-slate-300">Industry Category *</label>
                      {isCentralAdmin && (
                        <button
                          type="button"
                          onClick={() => setShowAddClientCategoryModal(!showAddClientCategoryModal)}
                          className="inline-flex items-center gap-1 text-[10px] font-bold text-emerald-800 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/70 hover:bg-emerald-100 border border-emerald-200 dark:border-emerald-800/80 px-2 py-0.5 rounded-lg transition-all cursor-pointer"
                        >
                          <Plus className="w-3 h-3 text-emerald-600 dark:text-emerald-400" />
                          <span>Add Category</span>
                        </button>
                      )}
                    </div>

                    {/* Add Custom Category Inline Sub-Form */}
                    {isCentralAdmin && showAddClientCategoryModal && (
                      <div className="mb-2 p-2.5 bg-emerald-50/90 dark:bg-emerald-950/40 border border-emerald-300 dark:border-emerald-800/80 rounded-xl space-y-2 animate-in fade-in slide-in-from-top-1">
                        <div className="flex items-center justify-between text-[11px] font-bold text-emerald-900 dark:text-emerald-300">
                          <span>Add New Industry Category</span>
                          <button
                            type="button"
                            onClick={() => setShowAddClientCategoryModal(false)}
                            className="text-emerald-700 hover:text-emerald-950 dark:hover:text-white p-0.5 cursor-pointer"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        </div>
                        <div className="flex gap-1.5">
                          <input
                            type="text"
                            placeholder="e.g. Solar & Renewable Energy"
                            value={newCustomClientCategoryName}
                            onChange={(e) => setNewCustomClientCategoryName(e.target.value)}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') {
                                e.preventDefault();
                                handleAddCustomClientCategory(e);
                              }
                            }}
                            className="flex-1 px-2.5 py-1.5 border border-emerald-300 dark:border-emerald-700 rounded-lg text-xs bg-white dark:bg-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500 font-medium"
                            autoFocus
                          />
                          <button
                            type="button"
                            onClick={handleAddCustomClientCategory}
                            className="px-3 py-1.5 bg-emerald-700 hover:bg-emerald-600 text-white font-bold rounded-lg text-xs shadow-2xs cursor-pointer active:scale-95"
                          >
                            Save
                          </button>
                        </div>
                      </div>
                    )}

                    <select
                      value={clientCategoryInput}
                      onChange={(e) => setClientCategoryInput(e.target.value)}
                      className="w-full px-3 py-2.5 border border-slate-200/90 dark:border-slate-700 rounded-xl text-xs font-semibold bg-slate-50/70 dark:bg-slate-800 dark:text-white focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500/30 focus:border-emerald-500 transition-all"
                    >
                      {allClientCategories.map((cat) => (
                        <option key={cat} value={cat}>
                          {cat} {customClientCategories.includes(cat) ? '(Custom)' : ''}
                        </option>
                      ))}
                    </select>

                    {/* Manage Custom Category Tags */}
                    {customClientCategories.length > 0 && (
                      <div className="flex flex-wrap gap-1 mt-1.5">
                        {customClientCategories.map((cat) => (
                          <span
                            key={cat}
                            className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-semibold bg-emerald-50 dark:bg-emerald-950 text-emerald-800 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800"
                          >
                            <span>{cat}</span>
                            {isCentralAdmin && (
                              <button
                                type="button"
                                onClick={() => handleRemoveCustomClientCategory(cat)}
                                className="text-emerald-500 hover:text-rose-600 cursor-pointer ml-0.5"
                                title={`Delete custom category "${cat}"`}
                              >
                                <X className="w-3 h-3" />
                              </button>
                            )}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">Client / Principal Name *</label>
                  {isSriLankaTenant && (
                    <div className="mb-2 flex flex-wrap items-center gap-1.5">
                      {SRI_LANKA_CLIENT_PRESETS.map((preset) => {
                        const isSelected = clientPresetInput === preset.preset && clientNameInput === preset.label;
                        return (
                          <button
                            key={preset.preset}
                            type="button"
                            onClick={() => {
                              setClientNameInput(preset.label);
                              setClientPresetInput(preset.preset);
                            }}
                            className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold border transition-colors cursor-pointer ${
                              isSelected
                                ? 'bg-slate-900 text-white border-slate-900 dark:bg-emerald-600 dark:border-emerald-600'
                                : 'bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700 hover:border-slate-400'
                            }`}
                          >
                            {preset.shortName}
                          </button>
                        );
                      })}
                      <button
                        type="button"
                        onClick={() => {
                          setClientPresetInput('CUSTOM');
                          setClientNameInput('');
                        }}
                        className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold border transition-colors cursor-pointer ${
                          clientPresetInput === 'CUSTOM'
                            ? 'bg-emerald-700 text-white border-emerald-700'
                            : 'bg-slate-50 dark:bg-slate-800/70 text-slate-600 dark:text-slate-300 border-dashed border-slate-300 dark:border-slate-600 hover:border-slate-500'
                        }`}
                      >
                        + Add Custom Client Name
                      </button>
                    </div>
                  )}
                  <input
                    type="text"
                    required
                    value={clientNameInput}
                    onChange={(e) => {
                      const val = e.target.value;
                      setClientNameInput(val);
                      setClientPresetInput(detectClientPresetFromName(val));
                    }}
                    placeholder={
                      isSriLankaTenant
                        ? 'Select a Sri Lanka preset above or type custom client name...'
                        : 'e.g. National Grid Corp / Infrastructure Principal'
                    }
                    className="w-full px-3.5 py-2.5 border border-slate-200/90 dark:border-slate-700 rounded-xl text-xs font-bold bg-slate-50/70 dark:bg-slate-800 dark:text-white focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500/30 focus:border-emerald-500 transition-all"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">Primary Contact Person</label>
                    <input
                      type="text"
                      value={clientContactPersonInput}
                      onChange={(e) => setClientContactPersonInput(e.target.value)}
                      placeholder="e.g. Eng. K. Perera"
                      className="w-full px-3 py-2.5 border border-slate-200/90 dark:border-slate-700 rounded-xl text-xs font-medium bg-slate-50/70 dark:bg-slate-800 dark:text-white focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500/30 focus:border-emerald-500 transition-all"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">Tax / Reg Number</label>
                    <input
                      type="text"
                      value={clientTaxNoInput}
                      onChange={(e) => setClientTaxNoInput(e.target.value)}
                      placeholder="e.g. VAT-99201-X"
                      className="w-full px-3 py-2.5 border border-slate-200/90 dark:border-slate-700 rounded-xl text-xs font-mono bg-slate-50/70 dark:bg-slate-800 dark:text-white focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500/30 focus:border-emerald-500 transition-all"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <div className="flex items-center justify-between gap-1 mb-1.5">
                      <label className="block text-xs font-bold text-slate-700 dark:text-slate-300">Contact Phone</label>
                      <PhoneCountryBadge value={clientPhoneInput} />
                    </div>
                    <input
                      type="tel"
                      value={clientPhoneInput}
                      onChange={(e) => setClientPhoneInput(enforceCountryPhoneInput(e.target.value))}
                      placeholder={detectActivePhoneCountry({ phoneValue: clientPhoneInput }).localPlaceholder}
                      className="w-full px-3 py-2.5 border border-slate-200/90 dark:border-slate-700 rounded-xl text-xs font-mono bg-slate-50/70 dark:bg-slate-800 dark:text-white focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500/30 focus:border-emerald-500 transition-all"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">Contact Email</label>
                    <input
                      type="email"
                      value={clientEmailInput}
                      onChange={(e) => setClientEmailInput(e.target.value)}
                      placeholder="e.g. foc-logistics@client.com"
                      className="w-full px-3 py-2.5 border border-slate-200/90 dark:border-slate-700 rounded-xl text-xs bg-slate-50/70 dark:bg-slate-800 dark:text-white focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500/30 focus:border-emerald-500 transition-all"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">Office / Headquarter Address</label>
                  <input
                    type="text"
                    value={clientAddressInput}
                    onChange={(e) => setClientAddressInput(e.target.value)}
                    placeholder="Corporate office or central yard address"
                    className="w-full px-3 py-2.5 border border-slate-200/90 dark:border-slate-700 rounded-xl text-xs bg-slate-50/70 dark:bg-slate-800 dark:text-white focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500/30 focus:border-emerald-500 transition-all"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">FOC Material Dispatch Notes / Terms</label>
                  <textarea
                    rows={2}
                    value={clientNotesInput}
                    onChange={(e) => setClientNotesInput(e.target.value)}
                    placeholder="Specific FOC material dispatch guidelines, drum return policies, or contract terms..."
                    className="w-full px-3 py-2 border border-slate-200/90 dark:border-slate-700 rounded-xl text-xs bg-slate-50/70 dark:bg-slate-800 dark:text-white focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500/30 focus:border-emerald-500 transition-all"
                  />
                </div>

                <div className="pt-1 flex gap-2.5">
                  <button
                    type="button"
                    onClick={() => {
                      setClientCodeInput('');
                      setClientNameInput('');
                      setClientContactPersonInput('');
                      setClientPhoneInput('');
                      setClientEmailInput('');
                      setClientAddressInput('');
                      setClientTaxNoInput('');
                      setClientNotesInput('');
                    }}
                    className="px-4 py-2.5 rounded-full border border-slate-200 dark:border-slate-700 text-xs font-bold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer flex items-center gap-1.5"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>Clear</span>
                  </button>
                  <SplitActionButton
                    type="submit"
                    tone="purple"
                    icon={Plus}
                    className="flex-1"
                  >
                    Save to Client Register
                  </SplitActionButton>
                </div>
              </form>
            </div>
          ) : (
            <div className="lg:col-span-5 bg-amber-50 border border-amber-200 rounded-2xl p-5 text-xs text-amber-900">
              <Shield className="w-6 h-6 text-amber-600 mb-2" />
              <h3 className="font-bold text-sm">Central Admin Required</h3>
              <p className="mt-1">Only Central Super Admins can register new Master Clients to the system.</p>
            </div>
          )}

          {/* Client Register Cards Directory */}
          <div className="lg:col-span-7 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 bg-white/80 dark:bg-slate-900/80 backdrop-blur-md px-4 py-3 rounded-2xl border border-slate-200/80 dark:border-slate-800 shadow-2xs">
              <div className="flex items-center gap-2.5">
                <div className="w-2 h-2 rounded-full bg-emerald-500" />
                <div>
                  <h3 className="font-extrabold text-sm text-slate-900 dark:text-white tracking-tight flex items-center gap-2">
                    <span>Registered Clients & Principals</span>
                    <span className="text-xs px-2.5 py-0.5 rounded-full bg-slate-900 text-emerald-400 dark:bg-slate-800 dark:text-emerald-300 font-mono font-bold">
                      {activeClients.length}
                    </span>
                  </h3>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    Directly linked with Client Free Stock (FOC) dispatches & project allocations
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2">
                {selectedClientIds.length > 0 && isCentralAdmin && (
                  <button
                    onClick={handleBulkDeleteClients}
                    className="px-3 py-1.5 bg-rose-600 text-white rounded-xl text-xs font-bold hover:bg-rose-500 flex items-center gap-1.5 cursor-pointer shadow-xs"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Delete Selected ({selectedClientIds.length})</span>
                  </button>
                )}
              </div>
            </div>

            {/* Search Filter bar */}
            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
              <input
                type="text"
                placeholder="Search client code, principal name, industry category, or contact person..."
                value={clientSearchQuery}
                onChange={(e) => setClientSearchQuery(e.target.value)}
                className="w-full pl-10 pr-4 py-2.5 text-xs font-medium border border-slate-200/90 dark:border-slate-800 rounded-2xl bg-white/90 dark:bg-slate-900/90 dark:text-white shadow-2xs focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500/30 focus:border-emerald-500 transition-all"
              />
            </div>

            {/* Client Cards Grid */}
            {activeClients.length === 0 ? (
              <div className="p-10 text-center bg-white/90 dark:bg-slate-900/90 rounded-[22px] border border-dashed border-slate-200 dark:border-slate-700 text-xs text-slate-500">
                <Handshake className="w-9 h-9 text-slate-300 mx-auto mb-2.5" />
                <p className="font-extrabold text-sm text-slate-800 dark:text-slate-200">No Clients Registered Yet</p>
                <p className="mt-1">Use the New Client Register form on the left or inside Client Free Stock (FOC) to add your first Client / Principal.</p>
              </div>
            ) : filteredMasterClients.length === 0 ? (
              <div className="p-10 text-center bg-white/90 dark:bg-slate-900/90 rounded-[22px] border border-dashed border-slate-200 dark:border-slate-700 text-xs text-slate-500">
                <p className="font-extrabold text-sm text-slate-800 dark:text-slate-200">No Matching Clients Found</p>
                <p className="mt-1">Try adjusting your search query.</p>
              </div>
            ) : (
              <div className="space-y-4">
              <div className={`grid grid-cols-1 ${activeClients.length > 1 ? '2xl:grid-cols-2' : ''} gap-4`}>
                {masterClientsPagination.paginatedItems.map((c) => {
                    const isSelected = selectedClientIds.includes(c.id);
                    const focVoucherCount = clientFreeIssues.filter(
                      (v) => !v.isDeleted && v.clientName.trim().toLowerCase() === c.name.trim().toLowerCase()
                    ).length;

                    return (
                      <div
                        key={c.id}
                        className={`group relative overflow-hidden rounded-[22px] p-5 transition-all duration-200 flex flex-col justify-between bg-white/95 dark:bg-slate-900/95 backdrop-blur-xl ${
                          isSelected
                            ? 'border-2 border-rose-400 ring-2 ring-rose-500/10 shadow-md'
                            : 'border border-slate-200/90 dark:border-slate-800 shadow-[0_8px_28px_-10px_rgba(15,23,42,0.07)] hover:shadow-[0_14px_34px_-10px_rgba(16,185,129,0.14)] hover:border-emerald-300/80 dark:hover:border-emerald-700'
                        }`}
                      >
                        {/* Top Accent Line */}
                        <div className="absolute top-0 inset-x-0 h-1 bg-gradient-to-r from-indigo-500 via-emerald-500 to-teal-400 opacity-85" />

                        <div>
                          {/* Header Row */}
                          <div className="flex items-start justify-between gap-2 mb-3">
                            <div className="flex items-center gap-2 flex-wrap min-w-0">
                              {isCentralAdmin && (
                                <input
                                  type="checkbox"
                                  checked={isSelected}
                                  onChange={() =>
                                    setSelectedClientIds((prev) =>
                                      prev.includes(c.id) ? prev.filter((id) => id !== c.id) : [...prev, c.id]
                                    )
                                  }
                                  className="rounded border-slate-300 text-emerald-600 focus:ring-emerald-500 cursor-pointer w-3.5 h-3.5"
                                />
                              )}
                              <span className="font-mono text-[10px] font-extrabold px-2.5 py-1 rounded-lg bg-slate-900 text-emerald-400 dark:bg-slate-800 dark:text-emerald-300 tracking-wider">
                                {c.clientCode}
                              </span>
                              {c.category && (
                                <span className="text-[10px] font-bold px-2.5 py-0.5 rounded-lg bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border border-emerald-200/80 dark:border-emerald-800/60 break-words">
                                  {c.category}
                                </span>
                              )}
                            </div>

                            {isCentralAdmin && (
                              <div className="flex items-center gap-1 shrink-0">
                                <button
                                  onClick={() => setEditingClient(c)}
                                  className="p-1.5 text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg cursor-pointer transition-colors"
                                  title="Edit Client"
                                >
                                  <Edit2 className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  onClick={() => handleDeleteClientSingle(c)}
                                  className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 rounded-lg cursor-pointer transition-colors"
                                  title="Delete Client"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            )}
                          </div>

                          {/* Client Title & Icon */}
                          <div className="flex items-start gap-3 mb-3.5">
                            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-indigo-600 to-emerald-600 text-white flex items-center justify-center shrink-0 shadow-sm">
                              <Briefcase className="w-4 h-4" />
                            </div>
                            <div className="min-w-0 flex-1">
                              <h4 className="font-black text-slate-900 dark:text-white text-sm sm:text-base tracking-tight leading-snug break-words">
                                {c.name}
                              </h4>
                              <p className="text-[11px] text-slate-500 dark:text-slate-400 font-medium leading-snug break-words mt-0.5">
                                {c.contactPerson ? `Contact: ${c.contactPerson}` : 'Registered Project Principal'}
                              </p>
                            </div>
                          </div>

                          {/* Structured Metadata Box */}
                          <div className="rounded-xl bg-slate-50/90 dark:bg-slate-800/60 border border-slate-200/70 dark:border-slate-700/60 p-3 space-y-2 text-xs">
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                              <div className="min-w-0">
                                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">Phone</span>
                                <span className="font-mono font-semibold text-slate-700 dark:text-slate-200 break-words block mt-0.5">
                                  {c.phone || 'Not specified'}
                                </span>
                              </div>
                              <div className="min-w-0">
                                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">Tax / Reg #</span>
                                <span className="font-mono font-semibold text-slate-700 dark:text-slate-200 break-words block mt-0.5">
                                  {c.taxRegistrationNo || 'N/A'}
                                </span>
                              </div>
                            </div>
                            {(c.email || c.address || c.notes) && (
                              <div className="pt-2 border-t border-slate-200/70 dark:border-slate-700/60 text-[11px] text-slate-600 dark:text-slate-300 space-y-1.5">
                                {c.email && (
                                  <div className="break-words leading-snug">
                                    <span className="text-slate-400 font-semibold">Email:</span> {c.email}
                                  </div>
                                )}
                                {c.address && (
                                  <div className="break-words leading-relaxed">
                                    <span className="text-slate-400 font-semibold">Address:</span> {c.address}
                                  </div>
                                )}
                                {c.notes && (
                                  <div className="break-words leading-relaxed">
                                    <span className="text-slate-400 font-semibold">Notes:</span> {c.notes}
                                  </div>
                                )}
                              </div>
                            )}
                          </div>
                        </div>

                        {/* Card Footer */}
                        <div className="mt-4 pt-3 border-t border-slate-100 dark:border-slate-800/80 flex items-center justify-between text-xs">
                          <div className="flex items-center gap-1.5 text-slate-600 dark:text-slate-400 font-semibold">
                            <span className="text-[11px]">FOC Dispatches:</span>
                            <span className="px-2 py-0.5 rounded-md bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 font-mono font-extrabold text-[11px] border border-indigo-200/60 dark:border-indigo-800/50">
                              {focVoucherCount}
                            </span>
                          </div>
                          <span className="inline-flex items-center gap-1.5 text-[10px] bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 px-2.5 py-1 rounded-full font-bold border border-emerald-200/80 dark:border-emerald-800/60">
                            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                            Synced with FOC
                          </span>
                        </div>
                      </div>
                    );
                  })}
              </div>
              <TablePaginationBar
                pagination={masterClientsPagination}
                itemLabel="clients"
                className="rounded-2xl border border-slate-200 dark:border-slate-800"
              />
              </div>
            )}
          </div>
        </div>
      )}

      {/* EDIT SITE MODAL (Synced with User Assignments & Supervisor History) */}
      {editingSite && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 flex items-center justify-center p-4 backdrop-blur-md animate-in fade-in duration-150">
          <div className="bg-white dark:bg-slate-900 rounded-2xl shadow-2xl max-w-2xl w-full p-6 border border-slate-200 dark:border-slate-800 animate-in zoom-in-95 duration-150 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3.5 mb-4">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-white flex items-center justify-center font-bold">
                  <Edit2 className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="font-extrabold text-base text-slate-900 dark:text-white tracking-tight">
                    Edit Site Branch &amp; Staff
                  </h3>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    Supervisor and staff changes automatically update User Settings
                  </p>
                </div>
              </div>
              <button
                onClick={() => {
                  setEditingSite(null);
                  setEditingSiteUserIds([]);
                }}
                className="p-1.5 text-slate-400 hover:text-slate-700 dark:hover:text-white rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveSiteEdit} className="space-y-4">
              {!editingSite.isMainWarehouse && (() => {
                const existingChildren = getChildSubSites(editingSite.id, activeSites);
                const availableParents = regionalBranches.filter((r) => r.id !== editingSite.id);
                const siteLockStatus = getSiteStockLockStatus(editingSite.id);
                const isHierarchyLocked = siteLockStatus.isLocked;
                const currentOriginalSite = activeSites.find((s) => s.id === editingSite.id);
                const isOriginalSubSite = Boolean(currentOriginalSite && isSubSite(currentOriginalSite));
                return (
                  <div className={`p-3 rounded-xl border space-y-2 ${
                    isHierarchyLocked
                      ? 'bg-amber-50/70 dark:bg-amber-950/30 border-amber-300/80 dark:border-amber-800/70'
                      : 'bg-slate-50 dark:bg-slate-800/60 border-slate-200 dark:border-slate-700'
                  }`}>
                    <div className="flex items-center justify-between gap-2">
                      <label className="block text-xs font-bold text-slate-700 dark:text-slate-200">
                        Branch Hierarchy Level / Parent Regional Branch
                      </label>
                      {isHierarchyLocked && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-amber-100/90 dark:bg-amber-950/70 border border-amber-300 dark:border-amber-700 text-[10px] font-extrabold text-amber-900 dark:text-amber-300 shrink-0">
                          <Lock className="w-3 h-3 text-amber-600 dark:text-amber-400" />
                          <span>Locked — Stock / FOC Issued</span>
                        </span>
                      )}
                    </div>
                    {existingChildren.length > 0 ? (
                      <div className="text-[11px] text-emerald-800 dark:text-emerald-300 font-semibold">
                        Regional Site Branch (Parent of {existingChildren.length} active Sub-Site{existingChildren.length === 1 ? '' : 's'}:{' '}
                        {existingChildren.map((c) => c.name).join(', ')})
                      </div>
                    ) : (
                      <>
                        <select
                          value={editingSite.parentSiteId || ''}
                          disabled={isHierarchyLocked}
                          onChange={(e) => {
                            if (isHierarchyLocked) return;
                            const nextParentId = e.target.value;
                            const nextParent = availableParents.find((p) => p.id === nextParentId);
                            setEditingSite({
                              ...editingSite,
                              parentSiteId: nextParentId || undefined,
                              parentSiteName: nextParent?.name,
                            });
                          }}
                          className={`w-full px-3 py-2 border rounded-xl text-xs font-semibold focus:outline-none ${
                            isHierarchyLocked
                              ? 'border-amber-300/80 dark:border-amber-800/70 bg-slate-100 dark:bg-slate-800/90 text-slate-600 dark:text-slate-300 cursor-not-allowed'
                              : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 dark:text-white'
                          }`}
                        >
                          <option value="">Regional Site Branch (Supplied by Central HQ)</option>
                          {availableParents.map((p) => (
                            <option key={p.id} value={p.id}>
                              ↳ Sub-Site Branch under: {p.name}
                            </option>
                          ))}
                        </select>
                        {isHierarchyLocked && (
                          <div className="flex items-start gap-2 text-[11px] text-amber-900 dark:text-amber-200 leading-relaxed pt-0.5">
                            <Lock className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
                            <span>
                              {isOriginalSubSite ? (
                                <>
                                  <strong>Parent Regional Branch &amp; deletion are locked</strong> because stock or Client FOC items have already been issued to this Sub-Site ({siteLockStatus.summaryText}). You can still update Site Name, Supervisor, Location, Direct Line, or Staff.
                                </>
                              ) : (
                                <>
                                  <strong>Hierarchy tier is locked</strong> because this Regional Site already has stock or Client FOC activity ({siteLockStatus.summaryText}). It cannot be converted into a Sub-Site.
                                </>
                              )}
                            </span>
                          </div>
                        )}
                      </>
                    )}
                  </div>
                );
              })()}

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Site Name</label>
                <input
                  type="text"
                  value={editingSite.name}
                  onChange={(e) => setEditingSite({ ...editingSite, name: e.target.value })}
                  className="w-full px-3.5 py-2.5 border border-slate-200 dark:border-slate-700 rounded-xl text-xs bg-slate-50/50 dark:bg-slate-800/50 dark:text-white focus:ring-4 focus:ring-slate-900/5 focus:border-slate-900 focus:outline-none transition-all"
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Assigned Supervisor / Manager *</label>
                <select
                  value={isCustomEditSupervisor ? '__custom__' : editingSite.supervisorName}
                  onChange={(e) => {
                    const val = e.target.value;
                    const prevSup = activeUsers.find(
                      (u) =>
                        (editingSite.supervisorUserId && u.id === editingSite.supervisorUserId) ||
                        (!editingSite.supervisorUserId &&
                          u.fullName.trim().toLowerCase() === (editingSite.supervisorName || '').trim().toLowerCase())
                    );

                    if (val === '__custom__') {
                      setIsCustomEditSupervisor(true);
                      setEditingSite({
                        ...editingSite,
                        supervisorName: prevSup ? '' : editingSite.supervisorName,
                        supervisorUserId: '',
                      });
                      if (prevSup) {
                        setEditingSiteUserIds((prev) => prev.filter((id) => id !== prevSup.id));
                      }
                    } else {
                      setIsCustomEditSupervisor(false);
                      const matched = activeUsers.find(
                        (u) => u.fullName.trim().toLowerCase() === val.trim().toLowerCase()
                      );
                      setEditingSite({
                        ...editingSite,
                        supervisorName: val,
                        supervisorUserId: matched?.id || '',
                      });
                      setEditingSiteUserIds((prev) => {
                        const withoutOldSup = prevSup ? prev.filter((id) => id !== prevSup.id) : prev;
                        if (matched && !isUserAllSites(matched)) {
                          return Array.from(new Set([...withoutOldSup, matched.id]));
                        }
                        return withoutOldSup;
                      });
                    }
                  }}
                  className="w-full px-3.5 py-2.5 border border-slate-200 dark:border-slate-700 rounded-xl text-xs bg-white dark:bg-slate-800 dark:text-white focus:ring-4 focus:ring-slate-900/5 focus:border-slate-900 focus:outline-none transition-all font-medium"
                  required={!isCustomEditSupervisor}
                >
                  <option value="">-- Select Registered Supervisor / Manager --</option>
                  {activeUsers.map((u) => {
                    const siteCount = isUserAllSites(u)
                      ? 'All Sites'
                      : `${getUserAssignedSiteIds(u, activeSites).length} site(s)`;
                    return (
                      <option key={u.id} value={u.fullName}>
                        {u.fullName} (@{u.username} · {siteCount})
                      </option>
                    );
                  })}
                  {editingSite.supervisorName &&
                    !isCustomEditSupervisor &&
                    !activeUsers.some((u) => u.fullName.toLowerCase() === editingSite.supervisorName.toLowerCase()) && (
                      <option value={editingSite.supervisorName}>
                        {editingSite.supervisorName} (Current Custom Supervisor)
                      </option>
                    )}
                  <option value="__custom__">Enter Custom / Unregistered Supervisor Name...</option>
                </select>

                {isCustomEditSupervisor && (
                  <div className="mt-2 space-y-1.5">
                    <input
                      type="text"
                      placeholder="Type custom supervisor name..."
                      value={editingSite.supervisorName}
                      onChange={(e) =>
                        setEditingSite({ ...editingSite, supervisorName: e.target.value, supervisorUserId: '' })
                      }
                      className="w-full px-3.5 py-2.5 border border-amber-300 dark:border-amber-700/60 rounded-xl text-xs focus:ring-4 focus:ring-amber-500/10 focus:border-amber-500 focus:outline-none bg-amber-50/50 dark:bg-amber-950/30 dark:text-white"
                      required
                    />
                    <div className="rounded-xl border border-emerald-200/80 dark:border-emerald-800/60 bg-emerald-50/70 dark:bg-emerald-950/30 px-3 py-1.5 text-[11px] text-emerald-800 dark:text-emerald-300 leading-snug">
                      Saving a new custom supervisor will automatically create a linked <strong>Branch Admin</strong> user account editable under <strong>System Users</strong>.
                    </div>
                  </div>
                )}

                {/* Selected Registered Supervisor's Site Assignment History */}
                {!isCustomEditSupervisor && (() => {
                  const selSupUser = activeUsers.find(
                    (u) =>
                      (editingSite.supervisorUserId && u.id === editingSite.supervisorUserId) ||
                      (!editingSite.supervisorUserId &&
                        editingSite.supervisorName &&
                        u.fullName.trim().toLowerCase() === editingSite.supervisorName.trim().toLowerCase())
                  );
                  if (!selSupUser) return null;
                  const supUserHistory = getUserCompleteSiteAssignmentHistory(selSupUser, activeSites);
                  const origSiteObj = activeSites.find((s) => s.id === editingSite.id);
                  const origSupName = (origSiteObj?.supervisorName || '').trim().toLowerCase();
                  const supChanged =
                    origSiteObj &&
                    ((editingSite.supervisorUserId || '') !== (origSiteObj.supervisorUserId || '') ||
                      (editingSite.supervisorName || '').trim().toLowerCase() !== origSupName);

                  return (
                    <div className="mt-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-800/40 overflow-hidden">
                      <div className="px-3 py-2 border-b border-slate-200/80 dark:border-slate-700/70 flex items-center justify-between gap-2 text-[11px]">
                        <span className="font-bold text-slate-800 dark:text-white flex items-center gap-1.5">
                          <History className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                          <span>{selSupUser.fullName}&apos;s Site Assignment History</span>
                        </span>
                        <span className="font-mono tabular-nums text-slate-500">
                          {supUserHistory.length} record{supUserHistory.length === 1 ? '' : 's'}
                        </span>
                      </div>
                      {supChanged && origSiteObj && (
                        <div className="px-3 py-2 bg-amber-50/80 dark:bg-amber-950/30 border-b border-amber-200/80 dark:border-amber-800/50 text-[11px] text-amber-900 dark:text-amber-200 space-y-1">
                          <div className="font-bold">Supervisor Handover Preview (on Save):</div>
                          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                            {origSiteObj.supervisorName && origSiteObj.supervisorName.toLowerCase() !== 'unassigned' && (
                              <span>
                                Closing <strong>{origSiteObj.supervisorName}</strong> · End Date:{' '}
                                <span className="font-mono tabular-nums">{formatDate(resolveEffectiveAssignmentIso(editSiteEffectiveDate))}</span>
                              </span>
                            )}
                            <span>
                              Starting <strong>{selSupUser.fullName}</strong> · Start Date:{' '}
                              <span className="font-mono tabular-nums">{formatDate(resolveEffectiveAssignmentIso(editSiteEffectiveDate))}</span>
                            </span>
                          </div>
                        </div>
                      )}
                      <UserSiteHistoryTable records={supUserHistory} sites={activeSites} compact />
                    </div>
                  );
                })()}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Location Details</label>
                  <input
                    type="text"
                    value={editingSite.location}
                    onChange={(e) => setEditingSite({ ...editingSite, location: e.target.value })}
                    className="w-full px-3.5 py-2.5 border border-slate-200 dark:border-slate-700 rounded-xl text-xs bg-slate-50/50 dark:bg-slate-800/50 dark:text-white focus:ring-4 focus:ring-slate-900/5 focus:border-slate-900 focus:outline-none transition-all"
                    required
                  />
                </div>

                <div>
                  <div className="flex items-center justify-between gap-1 mb-1">
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">Contact Phone</label>
                    <PhoneCountryBadge value={editingSite.contactNumber || ''} />
                  </div>
                  <input
                    type="tel"
                    placeholder={detectActivePhoneCountry({ phoneValue: editingSite.contactNumber }).localPlaceholder}
                    value={editingSite.contactNumber}
                    onChange={(e) =>
                      setEditingSite({
                        ...editingSite,
                        contactNumber: enforceCountryPhoneInput(e.target.value),
                      })
                    }
                    className="w-full px-3.5 py-2.5 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-mono bg-slate-50/50 dark:bg-slate-800/50 dark:text-white focus:ring-4 focus:ring-slate-900/5 focus:border-slate-900 focus:outline-none transition-all"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-800/40">
                <div>
                  <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Stores Contact Person <span className="text-slate-400 font-normal">(FOC Store Directory)</span>
                  </label>
                  <input
                    type="text"
                    placeholder={`Defaults to ${editingSite.supervisorName || 'Site Supervisor'}`}
                    value={editingSite.storesContactPerson || ''}
                    onChange={(e) =>
                      setEditingSite({
                        ...editingSite,
                        storesContactPerson: e.target.value || undefined,
                      })
                    }
                    className="w-full px-3 py-2 border border-slate-200 dark:border-slate-700 rounded-xl text-xs bg-white dark:bg-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-slate-900/10"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Stores Contact Detail / Phone <span className="text-slate-400 font-normal">(Optional)</span>
                  </label>
                  <input
                    type="tel"
                    placeholder={`Defaults to ${editingSite.contactNumber || 'Branch Phone'}`}
                    value={editingSite.storesContactPhone || ''}
                    onChange={(e) =>
                      setEditingSite({
                        ...editingSite,
                        storesContactPhone: e.target.value ? enforceCountryPhoneInput(e.target.value) : undefined,
                      })
                    }
                    className="w-full px-3 py-2 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-mono bg-white dark:bg-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-slate-900/10"
                  />
                </div>
              </div>

              <SiteMapLocationPickerField
                required
                compact
                label={
                  editingSite.isMainWarehouse
                    ? 'Central HQ Google Maps Pin Location'
                    : 'Branch Google Maps Pin Location'
                }
                modalTitle={`Pin "${editingSite.name}" on Google Maps`}
                value={{
                  latitude: editingSite.latitude,
                  longitude: editingSite.longitude,
                  mapUrl: editingSite.mapUrl,
                  placeId: editingSite.placeId,
                }}
                onChange={(loc) =>
                  setEditingSite((prev) =>
                    prev
                      ? {
                          ...prev,
                          latitude: loc.latitude,
                          longitude: loc.longitude,
                          mapUrl: loc.mapUrl,
                          placeId: loc.placeId,
                          location: prev.location?.trim()
                            ? prev.location
                            : loc.formattedAddress || prev.location,
                        }
                      : prev
                  )
                }
              />

              {/* Synced Site Users Checklist */}
              {activeUsers.some((u) => !isUserAllSites(u)) && (
                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                      Assigned Branch Users ({editingSiteUserIds.length})
                    </label>
                    <span className="text-[11px] text-emerald-700 dark:text-emerald-400 font-medium">
                      Synced with User Accounts
                    </span>
                  </div>
                  <div className="max-h-40 overflow-y-auto rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/50 dark:bg-slate-800/40 divide-y divide-slate-200/70 dark:divide-slate-700/60">
                    {activeUsers
                      .filter((u) => !isUserAllSites(u))
                      .map((u) => {
                        const isSupOfThisSite =
                          !isCustomEditSupervisor &&
                          (editingSite.supervisorUserId === u.id ||
                            (!editingSite.supervisorUserId &&
                              u.fullName.trim().toLowerCase() === (editingSite.supervisorName || '').trim().toLowerCase()));
                        const checked = editingSiteUserIds.includes(u.id) || isSupOfThisSite;
                        const otherSitesCount = getUserAssignedSiteIds(u, activeSites).filter(
                          (sid) => sid !== editingSite.id
                        ).length;

                        return (
                          <label
                            key={u.id}
                            className={`flex items-center justify-between gap-2 px-3.5 py-2 text-xs cursor-pointer transition-colors ${
                              checked
                                ? 'bg-emerald-50/80 dark:bg-emerald-950/30'
                                : 'hover:bg-white dark:hover:bg-slate-800'
                            }`}
                          >
                            <div className="flex items-center gap-2.5 min-w-0">
                              <input
                                type="checkbox"
                                checked={checked}
                                disabled={isSupOfThisSite}
                                onChange={() => {
                                  setEditingSiteUserIds((prev) =>
                                    prev.includes(u.id)
                                      ? prev.filter((id) => id !== u.id)
                                      : [...prev, u.id]
                                  );
                                }}
                                className="rounded border-slate-300 text-emerald-600 focus:ring-emerald-500 cursor-pointer"
                              />
                              <div className="min-w-0">
                                <div className="font-bold text-slate-900 dark:text-white break-words leading-snug">
                                  {u.fullName}
                                  {isSupOfThisSite && (
                                    <span className="ml-1.5 text-[10px] font-bold text-emerald-700 dark:text-emerald-400">
                                      · Selected Supervisor
                                    </span>
                                  )}
                                </div>
                                <div className="text-[10px] text-slate-500 dark:text-slate-400 break-words leading-snug mt-0.5">
                                  @{u.username} · {u.role}
                                  {otherSitesCount > 0 ? ` · Also on ${otherSitesCount} other site(s)` : ''}
                                </div>
                              </div>
                            </div>
                          </label>
                        );
                      })}
                  </div>
                </div>
              )}

              {/* Effective Date & Branch Supervisor History */}
              {(() => {
                const origSiteObj = activeSites.find((s) => s.id === editingSite.id);
                const origStaffIds = origSiteObj
                  ? activeUsers
                      .filter((u) => !isUserAllSites(u) && isUserAssignedToSite(u, origSiteObj, activeSites))
                      .map((u) => u.id)
                      .sort()
                  : [];
                const nextStaffIds = [...editingSiteUserIds].sort();
                const staffChanged = origStaffIds.join(',') !== nextStaffIds.join(',');
                const supChanged = Boolean(
                  origSiteObj &&
                    ((editingSite.supervisorUserId || '') !== (origSiteObj.supervisorUserId || '') ||
                      (editingSite.supervisorName || '').trim().toLowerCase() !==
                        (origSiteObj.supervisorName || '').trim().toLowerCase())
                );
                const branchSupHistory = origSiteObj ? getSiteCompleteSupervisorHistory(origSiteObj) : [];

                return (
                  <div className="space-y-3">
                    {(supChanged || staffChanged) && (
                      <div className="rounded-xl border border-emerald-200 dark:border-emerald-800/60 bg-emerald-50/60 dark:bg-emerald-950/25 p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
                        <div>
                          <div className="font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                            <Calendar className="w-3.5 h-3.5 text-emerald-600" />
                            <span>Assignment Effective Date (Start / End Date)</span>
                          </div>
                          <div className="text-[11px] text-slate-600 dark:text-slate-400">
                            Used as the End Date for previous site/supervisor and Start Date for the new assignment.
                          </div>
                        </div>
                        <input
                          type="date"
                          value={editSiteEffectiveDate}
                          onChange={(e) => setEditSiteEffectiveDate(e.target.value)}
                          className="px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-mono tabular-nums font-bold text-slate-900 dark:text-white shrink-0"
                        />
                      </div>
                    )}

                    {branchSupHistory.length > 0 && (
                      <div className="rounded-xl border border-slate-200 dark:border-slate-700 overflow-hidden bg-white dark:bg-slate-900">
                        <div className="px-3.5 py-2 bg-slate-50 dark:bg-slate-800/60 border-b border-slate-200 dark:border-slate-700 flex items-center justify-between text-[11px]">
                          <span className="font-bold text-slate-800 dark:text-white flex items-center gap-1.5">
                            <Shield className="w-3.5 h-3.5 text-emerald-600" />
                            <span>This Branch&apos;s Supervisor History ({branchSupHistory.length})</span>
                          </span>
                          <span className="text-slate-500">Previous &amp; Current In-Charge</span>
                        </div>
                        <div className="overflow-x-auto">
                          <table className="w-full text-[11px] text-left">
                            <thead className="bg-slate-100/70 dark:bg-slate-800 text-slate-600 dark:text-slate-300 font-bold text-[10px] uppercase">
                              <tr>
                                <th className="py-1.5 px-3">Supervisor</th>
                                <th className="py-1.5 px-3">Start Date</th>
                                <th className="py-1.5 px-3">End Date</th>
                                <th className="py-1.5 px-3">Duration</th>
                                <th className="py-1.5 px-3 text-right">Status</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                              {branchSupHistory.map((sh) => (
                                <tr key={sh.id} className={sh.status === 'Active' ? 'bg-emerald-50/30 dark:bg-emerald-950/15' : ''}>
                                  <td className="py-1.5 px-3 font-bold text-slate-800 dark:text-slate-200">
                                    {sh.supervisorName}
                                  </td>
                                  <td className="py-1.5 px-3 font-mono tabular-nums text-slate-600 dark:text-slate-300">
                                    {formatDate(sh.startDate)}
                                  </td>
                                  <td className="py-1.5 px-3 font-mono tabular-nums">
                                    {sh.endDate ? (
                                      <span className="text-slate-600 dark:text-slate-300">{formatDate(sh.endDate)}</span>
                                    ) : (
                                      <span className="font-bold text-emerald-700 dark:text-emerald-400">Active</span>
                                    )}
                                  </td>
                                  <td className="py-1.5 px-3 font-mono tabular-nums text-slate-500 dark:text-slate-400">
                                    {formatAssignmentDuration(sh.startDate, sh.endDate)}
                                  </td>
                                  <td className="py-1.5 px-3 text-right font-semibold">
                                    {sh.status === 'Active' ? (
                                      <span className="text-emerald-700 dark:text-emerald-400">Active</span>
                                    ) : (
                                      <span className="text-slate-500">Previous</span>
                                    )}
                                  </td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })()}

              <div className="flex justify-end gap-2 pt-4 border-t border-slate-100 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => {
                    setEditingSite(null);
                    setEditingSiteUserIds([]);
                  }}
                  className="px-4 py-2.5 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-semibold text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-all cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2.5 bg-slate-900 hover:bg-slate-800 dark:bg-emerald-600 dark:hover:bg-emerald-500 text-white rounded-xl text-xs font-bold shadow-sm transition-all cursor-pointer"
                >
                  Save Site Changes
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* EDIT USER MODAL (Shows Single or All Multiple Assigned Sites & Bi-Directional Sync) */}
      {editingUser && (() => {
        const isEditingUserAllSites =
          editingUser.username === 'admin' ||
          isSuperAdmin(editingUser.role) ||
          editingUser.siteId === 'all' ||
          (Array.isArray(editingUser.siteIds) && editingUser.siteIds.includes('all'));

        const currentEditSiteIds = isEditingUserAllSites
          ? []
          : (Array.isArray(editingUser.siteIds)
              ? editingUser.siteIds.filter((id) => id && id !== 'all' && id !== 'unassigned')
              : editingUser.siteId && editingUser.siteId !== 'all' && editingUser.siteId !== 'unassigned'
              ? [editingUser.siteId]
              : []);

        const currentEditSiteObjs = currentEditSiteIds
          .map((sid) => activeSites.find((s) => s.id === sid))
          .filter((s): s is Site => Boolean(s));

        const supervisedByEditUser = getUserSupervisedSites(editingUser, activeSites);

        const setEditUserAllSitesMode = () => {
          setEditingUser({
            ...editingUser,
            siteId: 'all',
            siteIds: ['all'],
          });
        };

        const setEditUserSpecificSitesMode = () => {
          const fallbackIds =
            currentEditSiteIds.length > 0
              ? currentEditSiteIds
              : supervisedByEditUser.length > 0
              ? supervisedByEditUser.map((s) => s.id)
              : [];
          setEditingUser({
            ...editingUser,
            siteId: fallbackIds[0] || 'unassigned',
            siteIds: fallbackIds,
          });
        };

        const toggleEditUserSite = (targetSiteId: string) => {
          const exists = currentEditSiteIds.includes(targetSiteId);
          const nextIds = exists
            ? currentEditSiteIds.filter((id) => id !== targetSiteId)
            : [...currentEditSiteIds, targetSiteId];
          setEditingUser({
            ...editingUser,
            siteId: nextIds[0] || 'unassigned',
            siteIds: nextIds,
          });
        };

        const savedUserObj = activeUsers.find((u) => u.id === editingUser.id) || editingUser;
        const savedUserHistory = getUserCompleteSiteAssignmentHistory(savedUserObj, activeSites);
        const siteChangePreview = buildUserSiteChangePreview({
          savedUser: savedUserObj,
          draftIsAllSites: isEditingUserAllSites,
          draftSiteIds: currentEditSiteIds,
          allSites: activeSites,
        });
        const previewEffectiveIso = resolveEffectiveAssignmentIso(editUserEffectiveDate);

        return (
          <div className="fixed inset-0 z-50 bg-slate-900/60 flex items-center justify-center p-4 backdrop-blur-md animate-in fade-in duration-150">
            <div className="bg-white dark:bg-slate-900 rounded-2xl shadow-2xl max-w-2xl w-full p-6 border border-slate-200 dark:border-slate-800 animate-in zoom-in-95 duration-150 max-h-[90vh] overflow-y-auto">
              <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3.5 mb-4">
                <div className="flex items-center gap-2.5">
                  <div className="w-8 h-8 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-white flex items-center justify-center font-bold">
                    <Edit2 className="w-4 h-4" />
                  </div>
                  <div>
                    <h3 className="font-extrabold text-base text-slate-900 dark:text-white tracking-tight">
                      Edit User Account &amp; Assigned Sites
                    </h3>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">
                      @{editingUser.username} · Synchronized with Site Branch Registry
                    </p>
                  </div>
                </div>
                <button
                  onClick={() => setEditingUser(null)}
                  className="p-1.5 text-slate-400 hover:text-slate-700 dark:hover:text-white rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <form onSubmit={handleSaveUserEdit} className="space-y-4">
                {editingUser.needsProfileCompletion && (
                  <div className="rounded-xl border border-amber-200 dark:border-amber-800/70 bg-amber-50/80 dark:bg-amber-950/35 px-3.5 py-2.5 text-[11px] text-amber-900 dark:text-amber-200 leading-relaxed">
                    <strong>Auto-Created from Site Branch Supervisor:</strong> Update this supervisor&apos;s username, work/recovery email, or set a custom password below (initial default password:{' '}
                    <span className="font-mono font-bold">pass123</span>).
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Full Name *</label>
                    <input
                      type="text"
                      value={editingUser.fullName}
                      onChange={(e) => setEditingUser({ ...editingUser, fullName: e.target.value })}
                      className="w-full px-3.5 py-2.5 border border-slate-300 dark:border-slate-700 rounded-xl text-xs bg-white dark:bg-slate-900 text-slate-900 dark:text-white focus:ring-4 focus:ring-slate-900/5 focus:border-slate-900 focus:outline-none transition-all shadow-2xs"
                      required
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Login Username *</label>
                    <input
                      type="text"
                      value={editingUser.username}
                      onChange={(e) =>
                        setEditingUser({ ...editingUser, username: e.target.value.toLowerCase().replace(/\s+/g, '') })
                      }
                      className="w-full px-3.5 py-2.5 border border-slate-300 dark:border-slate-700 rounded-xl text-xs font-mono bg-white dark:bg-slate-900 text-slate-900 dark:text-white focus:ring-4 focus:ring-slate-900/5 focus:border-slate-900 focus:outline-none transition-all shadow-2xs"
                      required
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                      Recovery / Work Email <span className="text-slate-400 font-normal">(Forgot Password)</span>
                    </label>
                    <input
                      type="email"
                      placeholder="e.g. staff@company.com (optional)"
                      value={editingUser.email ?? ''}
                      onChange={(e) => setEditingUser({ ...editingUser, email: e.target.value })}
                      className="w-full px-3.5 py-2.5 border border-slate-300 dark:border-slate-700 rounded-xl text-xs bg-white dark:bg-slate-900 text-slate-900 dark:text-white placeholder:text-slate-400 focus:ring-4 focus:ring-slate-900/5 focus:border-slate-900 focus:outline-none transition-all shadow-2xs"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                      New Password <span className="text-slate-400 font-normal">(Blank = keep current)</span>
                    </label>
                    <div className="relative">
                      <input
                        type={showEditUserPassword ? 'text' : 'password'}
                        placeholder="Leave blank to keep unchanged"
                        value={editingUser.password}
                        onChange={(e) => setEditingUser({ ...editingUser, password: e.target.value })}
                        className="w-full px-3.5 py-2.5 pr-10 border border-slate-300 dark:border-slate-700 rounded-xl text-xs font-mono bg-white dark:bg-slate-900 text-slate-900 dark:text-white placeholder:text-slate-400 focus:ring-4 focus:ring-slate-900/5 focus:border-slate-900 focus:outline-none transition-all shadow-2xs"
                      />
                      <button
                        type="button"
                        onClick={() => setShowEditUserPassword((prev) => !prev)}
                        className="no-glass-btn absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-700 dark:hover:text-white cursor-pointer"
                        title={showEditUserPassword ? 'Hide password' : 'Show password'}
                      >
                        {showEditUserPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">User Role</label>
                  <select
                    value={editingUser.role}
                    onChange={(e) => {
                      const nextR = e.target.value as UserRole;
                      if (isSuperAdmin(nextR)) {
                        setEditingUser({ ...editingUser, role: nextR, siteId: 'all', siteIds: ['all'] });
                      } else {
                        setEditingUser({ ...editingUser, role: nextR });
                      }
                    }}
                    className="w-full px-3.5 py-2.5 border border-slate-200 dark:border-slate-700 rounded-xl text-xs bg-white dark:bg-slate-800 dark:text-white focus:ring-4 focus:ring-slate-900/5 focus:border-slate-900 focus:outline-none transition-all font-medium"
                  >
                    <option value="Super Admin Central">1. Super Admin Central (Full System & HQ Control)</option>
                    <option value="All Site Branch Admin">2. All Site Branch Admin (All Branch Supervision)</option>
                    <option value="Branch Admin">3. Branch Admin (Branch Inbound, Outbound & Teams)</option>
                    <option value="Branch System User">4. Branch System User (Standard Site Operations)</option>
                  </select>
                </div>

                {/* ASSIGNED SITES SECTION (Single & Multi-Site) */}
                <div className="rounded-2xl border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-800/40 p-4 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <div className="text-xs font-extrabold text-slate-900 dark:text-white">
                        Assigned Site(s) &amp; Branch Access
                      </div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400">
                        {isEditingUserAllSites
                          ? 'Global access across all sites & central warehouse'
                          : currentEditSiteObjs.length === 0
                          ? 'Currently not assigned to any site branch'
                          : currentEditSiteObjs.length === 1
                          ? 'Assigned to 1 site branch'
                          : `Assigned to ${currentEditSiteObjs.length} multiple site branches`}
                      </div>
                    </div>
                  </div>

                  {/* Scope Switcher */}
                  <div className="grid grid-cols-2 gap-1.5 p-1 bg-slate-200/70 dark:bg-slate-800 rounded-xl">
                    <button
                      type="button"
                      disabled={editingUser.username === 'admin' || isSuperAdmin(editingUser.role)}
                      onClick={setEditUserSpecificSitesMode}
                      className={`py-2 px-3 rounded-lg text-xs font-bold transition-all cursor-pointer disabled:opacity-50 ${
                        !isEditingUserAllSites
                          ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                          : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                      }`}
                    >
                      Assigned Site(s) ({currentEditSiteObjs.length})
                    </button>
                    <button
                      type="button"
                      onClick={setEditUserAllSitesMode}
                      className={`py-2 px-3 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                        isEditingUserAllSites
                          ? 'bg-white dark:bg-slate-900 text-emerald-700 dark:text-emerald-400 shadow-xs'
                          : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                      }`}
                    >
                      All Sites / Central HQ
                    </button>
                  </div>

                  {isEditingUserAllSites ? (
                    <div className="rounded-xl bg-emerald-50/80 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800/50 p-3 text-xs space-y-1.5">
                      <div className="font-bold text-emerald-900 dark:text-emerald-300">
                        All Sites / Central Warehouse HQ Enabled
                      </div>
                      <div className="text-[11px] text-emerald-800/80 dark:text-emerald-400">
                        User can access inventory, transfers, and reports across every operational site.
                      </div>
                      {supervisedByEditUser.length > 0 && (
                        <div className="pt-1.5 border-t border-emerald-200/70 dark:border-emerald-800/50 text-[11px] text-slate-700 dark:text-slate-300">
                          <strong>Direct Supervisor Of:</strong>{' '}
                          {supervisedByEditUser.map((s) => s.name).join(', ')}
                        </div>
                      )}
                    </div>
                  ) : (
                    <>
                      {/* Active Assigned Sites Summary */}
                      <div className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 p-3">
                        <div className="flex items-center justify-between mb-2">
                          <span className="text-[11px] font-bold text-slate-600 dark:text-slate-400">
                            Active Assigned Sites ({currentEditSiteObjs.length})
                          </span>
                          <div className="flex items-center gap-2 text-[11px]">
                            <button
                              type="button"
                              onClick={() =>
                                setEditingUser({
                                  ...editingUser,
                                  siteId: activeSites[0]?.id || 'unassigned',
                                  siteIds: activeSites.map((s) => s.id),
                                })
                              }
                              className="text-emerald-700 dark:text-emerald-400 font-bold hover:underline cursor-pointer"
                            >
                              Assign All Branches
                            </button>
                            {currentEditSiteObjs.length > 0 && (
                              <>
                                <span className="text-slate-300">·</span>
                                <button
                                  type="button"
                                  onClick={() =>
                                    setEditingUser({
                                      ...editingUser,
                                      siteId: 'unassigned',
                                      siteIds: [],
                                    })
                                  }
                                  className="text-rose-600 dark:text-rose-400 font-semibold hover:underline cursor-pointer"
                                >
                                  Unassign All
                                </button>
                              </>
                            )}
                          </div>
                        </div>

                        {currentEditSiteObjs.length === 0 ? (
                          <div className="text-xs text-amber-700 dark:text-amber-400 font-medium py-1">
                            No sites currently assigned. Tick one or more site branches below to assign this user.
                          </div>
                        ) : (
                          <div className="divide-y divide-slate-100 dark:divide-slate-800">
                            {currentEditSiteObjs.map((siteObj) => {
                              const isSup = supervisedByEditUser.some((sp) => sp.id === siteObj.id);
                              return (
                                <div
                                  key={siteObj.id}
                                  className="py-2 flex items-start justify-between gap-2 text-xs"
                                >
                                  <div className="flex items-start gap-2 min-w-0 flex-1">
                                    <MapPin className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
                                    <div className="min-w-0 flex-1 break-words leading-snug">
                                      <span className="font-bold text-slate-900 dark:text-white">
                                        {siteObj.name}
                                      </span>
                                      <span className="text-[11px] text-slate-500 dark:text-slate-400">
                                        {' '}· {siteObj.location}
                                        {isSup ? ' · Site Supervisor' : ''}
                                      </span>
                                    </div>
                                  </div>
                                  <button
                                    type="button"
                                    onClick={() => toggleEditUserSite(siteObj.id)}
                                    className="px-2 py-0.5 text-[11px] font-semibold text-rose-600 hover:bg-rose-50 dark:text-rose-400 dark:hover:bg-rose-950/40 rounded-md transition-colors cursor-pointer shrink-0"
                                    title={`Remove ${siteObj.name} from this user`}
                                  >
                                    Remove
                                  </button>
                                </div>
                              );
                            })}
                          </div>
                        )}
                      </div>

                      {/* Multi-Site Selection Checklist */}
                      <div>
                        <div className="text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1.5">
                          Select / Update Site Branches (Single or Multiple):
                        </div>
                        <div className="max-h-48 overflow-y-auto rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 divide-y divide-slate-100 dark:divide-slate-800">
                          {hierarchicalSites.map((s) => {
                            const checked = currentEditSiteIds.includes(s.id);
                            const isSup = supervisedByEditUser.some((sp) => sp.id === s.id);
                            return (
                              <label
                                key={s.id}
                                className={`flex items-center justify-between gap-2 px-3.5 py-2.5 text-xs cursor-pointer transition-colors ${
                                  checked
                                    ? 'bg-emerald-50/70 dark:bg-emerald-950/30'
                                    : 'hover:bg-slate-50 dark:hover:bg-slate-800/60'
                                }`}
                              >
                                <div className="flex items-start gap-2.5 min-w-0">
                                  <input
                                    type="checkbox"
                                    checked={checked}
                                    onChange={() => toggleEditUserSite(s.id)}
                                    className="rounded border-slate-300 text-emerald-600 focus:ring-emerald-500 cursor-pointer mt-0.5"
                                  />
                                  <div className="min-w-0">
                                    <div className="font-bold text-slate-900 dark:text-white break-words leading-snug">
                                      {formatSiteHierarchyLabel(s, activeSites)}
                                      {isSup && (
                                        <span className="ml-1.5 text-[10px] font-bold text-emerald-700 dark:text-emerald-400">
                                          · Current Supervisor
                                        </span>
                                      )}
                                    </div>
                                    <div className="text-[10px] text-slate-500 dark:text-slate-400 break-words leading-snug mt-0.5">
                                      {s.location} · In-Charge: {s.supervisorName || 'Unassigned'}
                                    </div>
                                  </div>
                                </div>
                              </label>
                            );
                          })}
                        </div>
                      </div>
                    </>
                  )}
                </div>

                {/* Live Reassignment Preview (Shown when changing assigned site(s)) */}
                {siteChangePreview.hasSiteScopeChange && (
                  <div className="rounded-2xl border border-amber-300/90 dark:border-amber-800/70 bg-amber-50/70 dark:bg-amber-950/30 p-4 space-y-3">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                      <div>
                        <div className="text-xs font-extrabold text-amber-950 dark:text-amber-200 flex items-center gap-1.5">
                          <ArrowRightLeft className="w-4 h-4 text-amber-700 dark:text-amber-400" />
                          <span>Site Reassignment History Update Preview</span>
                        </div>
                        <div className="text-[11px] text-amber-800 dark:text-amber-300 mt-0.5">
                          Previous site assignments will be archived with an End Date; new site assignments will start on the effective date below.
                        </div>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <label className="text-[11px] font-bold text-amber-900 dark:text-amber-200">
                          Effective Date:
                        </label>
                        <input
                          type="date"
                          value={editUserEffectiveDate}
                          onChange={(e) => setEditUserEffectiveDate(e.target.value)}
                          className="px-2.5 py-1.5 rounded-lg border border-amber-300 dark:border-amber-700 bg-white dark:bg-slate-900 text-xs font-mono tabular-nums font-bold text-slate-900 dark:text-white"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-[11px]">
                      {siteChangePreview.endingSites.length > 0 && (
                        <div className="rounded-xl bg-white/90 dark:bg-slate-900/80 border border-amber-200 dark:border-amber-800/60 p-2.5 space-y-1">
                          <div className="font-bold text-rose-700 dark:text-rose-400">
                            Ending Previous Site{siteChangePreview.endingSites.length === 1 ? '' : 's'} ({siteChangePreview.endingSites.length})
                          </div>
                          {siteChangePreview.endingSites.map((rec) => (
                            <div key={rec.id} className="text-slate-800 dark:text-slate-200 flex items-center justify-between gap-2">
                              <span className="font-semibold truncate">{rec.siteName}</span>
                              <span className="font-mono tabular-nums text-[10px] text-slate-500 shrink-0">
                                {formatDate(rec.startDate)} → <strong className="text-rose-700 dark:text-rose-400">{formatDate(previewEffectiveIso)}</strong>
                              </span>
                            </div>
                          ))}
                        </div>
                      )}

                      {siteChangePreview.startingSites.length > 0 && (
                        <div className="rounded-xl bg-white/90 dark:bg-slate-900/80 border border-emerald-200 dark:border-emerald-800/60 p-2.5 space-y-1">
                          <div className="font-bold text-emerald-700 dark:text-emerald-400">
                            Starting New Site{siteChangePreview.startingSites.length === 1 ? '' : 's'} ({siteChangePreview.startingSites.length})
                          </div>
                          {siteChangePreview.startingSites.map((st) => (
                            <div key={st.siteId} className="text-slate-800 dark:text-slate-200 flex items-center justify-between gap-2">
                              <span className="font-semibold truncate">{st.siteName}</span>
                              <span className="font-mono tabular-nums text-[10px] text-emerald-700 dark:text-emerald-400 shrink-0">
                                Starts {formatDate(previewEffectiveIso)} → Active
                              </span>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                )}

                {/* Complete Site Assignment History Table (Previous & Current Sites) */}
                <div className="rounded-2xl border border-slate-200 dark:border-slate-700 overflow-hidden bg-white dark:bg-slate-900">
                  <div className="px-4 py-2.5 bg-slate-50 dark:bg-slate-800/60 border-b border-slate-200 dark:border-slate-700 flex items-center justify-between">
                    <div className="flex items-center gap-2 text-xs font-extrabold text-slate-800 dark:text-white">
                      <History className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                      <span>Site Assignment History (Previous &amp; Active Sites)</span>
                    </div>
                    <span className="text-[11px] font-mono tabular-nums font-bold text-slate-500">
                      {savedUserHistory.length} record{savedUserHistory.length === 1 ? '' : 's'}
                    </span>
                  </div>
                  <UserSiteHistoryTable records={savedUserHistory} sites={activeSites} compact />
                </div>

                <div className="flex justify-end gap-2 pt-4 border-t border-slate-100 dark:border-slate-800">
                  <button
                    type="button"
                    onClick={() => setEditingUser(null)}
                    className="px-4 py-2.5 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-semibold text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-all cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="px-5 py-2.5 bg-slate-900 hover:bg-slate-800 dark:bg-emerald-600 dark:hover:bg-emerald-500 text-white rounded-xl text-xs font-bold shadow-sm transition-all cursor-pointer"
                  >
                    Save User Changes
                  </button>
                </div>
              </form>
            </div>
          </div>
        );
      })()}

      {/* EDIT TEAM MODAL (Main Admin Only) */}
      {editingTeam && isCentralAdmin && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 flex items-center justify-center p-4 backdrop-blur-md animate-in fade-in duration-150">
          <div className="bg-white dark:bg-slate-900 rounded-2xl shadow-2xl max-w-lg w-full p-6 border border-slate-200 dark:border-slate-800 animate-in zoom-in-95 duration-150">
            <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3.5 mb-4">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-white flex items-center justify-center font-bold">
                  <Edit2 className="w-4 h-4" />
                </div>
                <h3 className="font-extrabold text-base text-slate-900 dark:text-white tracking-tight">Edit Field Team</h3>
              </div>
              <button onClick={() => setEditingTeam(null)} className="p-1.5 text-slate-400 hover:text-slate-700 dark:hover:text-white rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveTeamEdit} className="space-y-4 max-h-[80vh] overflow-y-auto pr-1">
              {(() => {
                const isTeamNameLocked = hasTeamReceivedAnyStock(editingTeam.id);
                const stockStats = getTeamReceivedStockStats(editingTeam.id);
                return (
                  <div>
                    <div className="flex items-center justify-between gap-2 mb-1">
                      <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                        Team Name *
                      </label>
                      {isTeamNameLocked && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-amber-100/90 dark:bg-amber-950/60 border border-amber-300 dark:border-amber-700 text-[10px] font-extrabold text-amber-900 dark:text-amber-300">
                          <Lock className="w-3 h-3 text-amber-600 dark:text-amber-400" />
                          <span>Locked — Stock Received</span>
                        </span>
                      )}
                    </div>
                    <div className="relative">
                      <input
                        type="text"
                        value={editingTeam.teamName}
                        onChange={(e) => {
                          if (isTeamNameLocked) return;
                          setEditingTeam({ ...editingTeam, teamName: e.target.value });
                        }}
                        readOnly={isTeamNameLocked}
                        disabled={isTeamNameLocked}
                        className={`w-full px-3.5 py-2.5 border rounded-xl text-xs transition-all ${
                          isTeamNameLocked
                            ? 'border-amber-300/80 dark:border-amber-800/70 bg-slate-100 dark:bg-slate-800/90 text-slate-600 dark:text-slate-300 font-bold cursor-not-allowed pr-9'
                            : 'border-slate-200 dark:border-slate-700 bg-slate-50/50 dark:bg-slate-800/50 dark:text-white focus:ring-4 focus:ring-slate-900/5 focus:border-slate-900 focus:outline-none'
                        }`}
                        required
                      />
                      {isTeamNameLocked && (
                        <Lock className="w-4 h-4 text-amber-600 dark:text-amber-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                      )}
                    </div>
                    {isTeamNameLocked && (
                      <div className="mt-1.5 flex items-start gap-2 rounded-xl bg-amber-50/90 dark:bg-amber-950/40 border border-amber-200/80 dark:border-amber-800/60 p-2.5 text-[11px] text-amber-900 dark:text-amber-200 leading-relaxed">
                        <Lock className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
                        <span>
                          <strong>Team Name cannot be changed</strong> because this team has already received stock items
                          {stockStats.issueNotesCount > 0
                            ? ` (${stockStats.issueNotesCount} Issue Note${stockStats.issueNotesCount !== 1 ? 's' : ''} · ${formatNumber(stockStats.totalUnitsIssued)} unit${stockStats.totalUnitsIssued !== 1 ? 's' : ''} issued)`
                            : ''}
                          . You can still update the Team Leader, Crew Members, Assigned Site, or Contact Phone below.
                        </span>
                      </div>
                    )}
                  </div>
                );
              })()}

              <div>
                <div className="flex items-center justify-between gap-2 mb-1">
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Team Contact Number *
                  </label>
                  <PhoneCountryBadge value={editingTeam.contactPhone || ''} />
                </div>
                <input
                  type="tel"
                  placeholder={detectActivePhoneCountry({ phoneValue: editingTeam.contactPhone }).localPlaceholder}
                  value={editingTeam.contactPhone}
                  onChange={(e) =>
                    setEditingTeam({
                      ...editingTeam,
                      contactPhone: enforceCountryPhoneInput(e.target.value),
                    })
                  }
                  className="w-full px-3.5 py-2.5 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-mono bg-slate-50/50 dark:bg-slate-800/50 dark:text-white focus:ring-4 focus:ring-slate-900/5 focus:border-slate-900 focus:outline-none transition-all"
                  required
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Team Leader Name *</label>
                  <input
                    type="text"
                    value={editingTeam.teamLeaderName}
                    onChange={(e) => setEditingTeam({ ...editingTeam, teamLeaderName: e.target.value })}
                    className="w-full px-3.5 py-2.5 border border-slate-200 dark:border-slate-700 rounded-xl text-xs bg-slate-50/50 dark:bg-slate-800/50 dark:text-white focus:ring-4 focus:ring-slate-900/5 focus:border-slate-900 focus:outline-none transition-all"
                    required
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Leader NIC / Worker ID *</label>
                  <input
                    type="text"
                    placeholder="e.g. 198845123V / EMP-010"
                    value={editingTeam.teamLeaderIdNumber || ''}
                    onChange={(e) => setEditingTeam({ ...editingTeam, teamLeaderIdNumber: e.target.value })}
                    className="w-full px-3.5 py-2.5 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-mono uppercase bg-slate-50/50 dark:bg-slate-800/50 dark:text-white focus:ring-4 focus:ring-slate-900/5 focus:border-slate-900 focus:outline-none transition-all"
                    required
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Assigned Site / Sub-Site Base *</label>
                  <select
                    value={editingTeam.assignedSiteId}
                    onChange={(e) => setEditingTeam({ ...editingTeam, assignedSiteId: e.target.value })}
                    required
                    className="w-full px-3.5 py-2.5 border border-slate-200 dark:border-slate-700 rounded-xl text-xs bg-white dark:bg-slate-800 dark:text-white focus:ring-4 focus:ring-slate-900/5 focus:border-slate-900 focus:outline-none transition-all font-medium"
                  >
                    {hierarchicalSites.map((s) => (
                      <option key={s.id} value={s.id}>
                        {formatSiteHierarchyLabel(s, activeSites)}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  {(() => {
                    const origTeam = teams.find((t) => t.id === editingTeam.id);
                    const inHandUnits = getTeamInHandStock(editingTeam.id)?.totalUnitsHeld || 0;
                    const isSectionLockedByStock = Boolean(origTeam?.projectTypeId) && inHandUnits > 0;
                    return (
                      <>
                        <div className="flex items-center justify-between gap-2 mb-1">
                          <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                            Project Section / Department *
                          </label>
                          {isSectionLockedByStock && (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-amber-100 dark:bg-amber-950/60 border border-amber-300 dark:border-amber-700 text-[9.5px] font-extrabold text-amber-900 dark:text-amber-300">
                              <Lock className="w-2.5 h-2.5 text-amber-600 dark:text-amber-400" />
                              <span>Locked ({formatNumber(inHandUnits)} In-Hand)</span>
                            </span>
                          )}
                        </div>
                        <select
                          value={editingTeam.projectTypeId || ''}
                          onChange={(e) => {
                            if (isSectionLockedByStock) return;
                            const nextId = e.target.value;
                            const ptObj = activeProjectTypes.find((pt) => pt.id === nextId);
                            setEditingTeam({
                              ...editingTeam,
                              projectTypeId: nextId,
                              projectTypeName: ptObj?.name || '',
                            });
                          }}
                          disabled={isSectionLockedByStock}
                          required
                          className={`w-full px-3.5 py-2.5 border rounded-xl text-xs focus:ring-4 focus:ring-slate-900/5 focus:border-slate-900 focus:outline-none transition-all font-semibold ${
                            isSectionLockedByStock
                              ? 'border-amber-300 bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 cursor-not-allowed'
                              : !editingTeam.projectTypeId
                              ? 'border-amber-400 bg-amber-50/70 dark:bg-amber-950/30 text-slate-900 dark:text-white'
                              : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 dark:text-white'
                          }`}
                        >
                          <option value="">-- Select Project Section * --</option>
                          {activeProjectTypes.map((pt) => (
                            <option key={pt.id} value={pt.id}>
                              {pt.code ? `[${pt.code}] ` : ''}{pt.name}
                            </option>
                          ))}
                        </select>
                        {isSectionLockedByStock && (
                          <p className="mt-1.5 text-[10.5px] font-medium text-amber-800 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800/60 rounded-lg px-2.5 py-1.5 leading-snug">
                            <strong>Section Locked:</strong> Clear all <strong>{formatNumber(inHandUnits)} unit(s)</strong> of In-Hand stock (via Usage or Team Returns) to unlock section switching, or register a separate team for the other section.
                          </p>
                        )}
                      </>
                    );
                  })()}
                </div>
              </div>

              {/* Edit Team Members */}
              <div className="border border-slate-200 dark:border-slate-800 rounded-xl p-3.5 bg-slate-50/80 dark:bg-slate-800/40 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <label className="text-xs font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                    <Users2 className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                    <span>Team Members ({editingTeam.members?.length || 0})</span>
                  </label>
                  <span className="text-[10px] text-slate-500 dark:text-slate-400 font-medium">
                    Optional · All fields required to add
                  </span>
                </div>

                {/* Add member row */}
                <div className="space-y-2 bg-white dark:bg-slate-900 p-2.5 rounded-xl border border-slate-200/80 dark:border-slate-800">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <input
                      type="text"
                      placeholder="Member Full Name *"
                      value={editMemberName}
                      onChange={(e) => setEditMemberName(e.target.value)}
                      className="w-full px-3 py-1.5 border border-slate-200 dark:border-slate-700 rounded-lg text-xs dark:bg-slate-800 dark:text-white focus:outline-none"
                    />
                    <input
                      type="text"
                      placeholder="ID / NIC No. *"
                      value={editMemberIdNumber}
                      onChange={(e) => setEditMemberIdNumber(e.target.value)}
                      className="w-full px-3 py-1.5 border border-slate-200 dark:border-slate-700 rounded-lg text-xs font-mono uppercase dark:bg-slate-800 dark:text-white focus:outline-none"
                    />
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-center">
                    <div className="sm:col-span-4">
                      <input
                        type="text"
                        placeholder="Role / Skill *"
                        value={editMemberRole}
                        onChange={(e) => setEditMemberRole(e.target.value)}
                        className="w-full px-3 py-1.5 border border-slate-200 dark:border-slate-700 rounded-lg text-xs dark:bg-slate-800 dark:text-white focus:outline-none"
                      />
                    </div>
                    <div className="sm:col-span-4">
                      <input
                        type="tel"
                        placeholder={`Phone (${detectActivePhoneCountry({ phoneValue: editMemberPhone }).dialCode}) *`}
                        value={editMemberPhone}
                        onChange={(e) => setEditMemberPhone(enforceCountryPhoneInput(e.target.value))}
                        className="w-full px-3 py-1.5 border border-slate-200 dark:border-slate-700 rounded-lg text-xs font-mono dark:bg-slate-800 dark:text-white focus:outline-none"
                      />
                    </div>
                    <div className="sm:col-span-4">
                      <button
                        type="button"
                        onClick={handleAddEditTeamMember}
                        className="w-full py-1.5 bg-emerald-600 hover:bg-emerald-500 text-white rounded-lg text-xs font-bold transition flex items-center justify-center gap-1 cursor-pointer"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>Add Member</span>
                      </button>
                    </div>
                  </div>
                </div>

                {/* Existing members */}
                {editingTeam.members && editingTeam.members.length > 0 ? (
                  <div className="max-h-36 overflow-y-auto space-y-1 divide-y divide-slate-100 dark:divide-slate-800 bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-1.5">
                    {editingTeam.members.map((m, idx) => (
                      <div key={m.id} className="flex items-center justify-between px-2.5 py-1.5 text-xs">
                        <div className="flex items-start gap-2 min-w-0">
                          <span className="text-[10px] font-bold text-slate-400 w-4 shrink-0 mt-0.5">{idx + 1}.</span>
                          <div className="break-words leading-snug min-w-0">
                            <span className="font-semibold text-slate-900 dark:text-slate-200">{m.name}</span>
                            <span className="ml-2 font-mono text-[10px] text-emerald-800 dark:text-emerald-300 font-bold bg-emerald-50 dark:bg-emerald-950/50 px-1.5 py-0.5 rounded border border-emerald-200 dark:border-emerald-800/40">
                              {m.idNumber}
                            </span>
                            {m.role && <span className="ml-1 text-[10px] text-slate-500">({m.role})</span>}
                            {m.phone && (
                              <span className="ml-1.5 font-mono text-[10px] text-slate-500 dark:text-slate-400">
                                · {m.phone}
                              </span>
                            )}
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleRemoveEditTeamMember(m.id)}
                          className="text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 p-1 cursor-pointer"
                          title="Remove member"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-[11px] text-slate-400 dark:text-slate-500 italic text-center py-1">
                    No team members added yet (Team Leader only). Fill all fields above to add members anytime.
                  </p>
                )}
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Crew Size (Auto)</label>
                <input
                  type="number"
                  min="1"
                  value={(editingTeam.members?.length || 0) + 1}
                  readOnly
                  disabled
                  className="w-full px-3.5 py-2.5 border border-emerald-200 dark:border-emerald-800/60 rounded-xl text-xs font-mono font-bold bg-emerald-50/60 dark:bg-emerald-950/30 text-emerald-900 dark:text-emerald-300 focus:outline-none transition-all cursor-not-allowed"
                />
                <span className="block mt-1 text-[10px] text-emerald-600 dark:text-emerald-400 font-semibold">
                  {(editingTeam.members?.length || 0) === 0
                    ? '1 Team Leader Only'
                    : `1 Leader + ${editingTeam.members?.length || 0} Member${(editingTeam.members?.length || 0) === 1 ? '' : 's'}`}
                </span>
              </div>

              <div className="flex justify-end gap-2 pt-4 border-t border-slate-100 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setEditingTeam(null)}
                  className="px-4 py-2.5 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-semibold text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-all cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2.5 bg-slate-900 hover:bg-slate-800 dark:bg-emerald-600 dark:hover:bg-emerald-500 text-white rounded-xl text-xs font-bold shadow-sm transition-all cursor-pointer"
                >
                  Save Team Changes
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* EDIT CLIENT MODAL */}
      {editingClient && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 flex items-center justify-center p-4 backdrop-blur-md animate-in fade-in duration-150">
          <div className="bg-white dark:bg-slate-900 rounded-2xl shadow-2xl max-w-lg w-full p-6 border border-slate-200 dark:border-slate-800 animate-in zoom-in-95 duration-150">
            <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3.5 mb-4">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-white flex items-center justify-center font-bold">
                  <Edit2 className="w-4 h-4" />
                </div>
                <h3 className="font-extrabold text-base text-slate-900 dark:text-white tracking-tight">Edit Client / Principal</h3>
              </div>
              <button onClick={() => setEditingClient(null)} className="p-1.5 text-slate-400 hover:text-slate-700 dark:hover:text-white rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleUpdateClientSubmit} className="space-y-4 max-h-[80vh] overflow-y-auto pr-1">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Client Code</label>
                  <input
                    type="text"
                    value={editingClient.clientCode}
                    disabled
                    className="w-full px-3.5 py-2.5 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-mono uppercase bg-slate-100 dark:bg-slate-800 text-slate-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Industry Category / Sector</label>
                  <select
                    value={editingClient.category || ''}
                    onChange={(e) => setEditingClient({ ...editingClient, category: e.target.value })}
                    className="w-full px-3.5 py-2.5 border border-slate-200 dark:border-slate-700 rounded-xl text-xs bg-white dark:bg-slate-800 dark:text-white focus:ring-4 focus:ring-slate-900/5 focus:border-slate-900 focus:outline-none transition-all font-medium"
                  >
                    <option value="">General Sector</option>
                    {allClientCategories.map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Client / Principal Name *</label>
                <input
                  type="text"
                  value={editingClient.name}
                  onChange={(e) => setEditingClient({ ...editingClient, name: e.target.value })}
                  className="w-full px-3.5 py-2.5 border border-slate-200 dark:border-slate-700 rounded-xl text-xs bg-slate-50/50 dark:bg-slate-800/50 dark:text-white focus:ring-4 focus:ring-slate-900/5 focus:border-slate-900 focus:outline-none transition-all"
                  required
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Contact Person</label>
                  <input
                    type="text"
                    value={editingClient.contactPerson || ''}
                    onChange={(e) => setEditingClient({ ...editingClient, contactPerson: e.target.value })}
                    className="w-full px-3.5 py-2.5 border border-slate-200 dark:border-slate-700 rounded-xl text-xs bg-slate-50/50 dark:bg-slate-800/50 dark:text-white focus:ring-4 focus:ring-slate-900/5 focus:border-slate-900 focus:outline-none transition-all"
                  />
                </div>
                <div>
                  <div className="flex items-center justify-between gap-1 mb-1">
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">Contact Phone</label>
                    <PhoneCountryBadge value={editingClient.phone || ''} />
                  </div>
                  <input
                    type="tel"
                    placeholder={detectActivePhoneCountry({ phoneValue: editingClient.phone || '' }).localPlaceholder}
                    value={editingClient.phone || ''}
                    onChange={(e) =>
                      setEditingClient({
                        ...editingClient,
                        phone: enforceCountryPhoneInput(e.target.value),
                      })
                    }
                    className="w-full px-3.5 py-2.5 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-mono bg-slate-50/50 dark:bg-slate-800/50 dark:text-white focus:ring-4 focus:ring-slate-900/5 focus:border-slate-900 focus:outline-none transition-all"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Email Address</label>
                  <input
                    type="email"
                    value={editingClient.email || ''}
                    onChange={(e) => setEditingClient({ ...editingClient, email: e.target.value })}
                    className="w-full px-3.5 py-2.5 border border-slate-200 dark:border-slate-700 rounded-xl text-xs bg-slate-50/50 dark:bg-slate-800/50 dark:text-white focus:ring-4 focus:ring-slate-900/5 focus:border-slate-900 focus:outline-none transition-all"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Tax / Reg No.</label>
                  <input
                    type="text"
                    value={editingClient.taxRegistrationNo || ''}
                    onChange={(e) => setEditingClient({ ...editingClient, taxRegistrationNo: e.target.value })}
                    className="w-full px-3.5 py-2.5 border border-slate-200 dark:border-slate-700 rounded-xl text-xs bg-slate-50/50 dark:bg-slate-800/50 dark:text-white focus:ring-4 focus:ring-slate-900/5 focus:border-slate-900 focus:outline-none transition-all"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Address</label>
                <input
                  type="text"
                  value={editingClient.address || ''}
                  onChange={(e) => setEditingClient({ ...editingClient, address: e.target.value })}
                  className="w-full px-3.5 py-2.5 border border-slate-200 dark:border-slate-700 rounded-xl text-xs bg-slate-50/50 dark:bg-slate-800/50 dark:text-white focus:ring-4 focus:ring-slate-900/5 focus:border-slate-900 focus:outline-none transition-all"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Notes</label>
                <textarea
                  rows={2}
                  value={editingClient.notes || ''}
                  onChange={(e) => setEditingClient({ ...editingClient, notes: e.target.value })}
                  className="w-full px-3.5 py-2.5 border border-slate-200 dark:border-slate-700 rounded-xl text-xs bg-slate-50/50 dark:bg-slate-800/50 dark:text-white focus:ring-4 focus:ring-slate-900/5 focus:border-slate-900 focus:outline-none transition-all resize-none"
                />
              </div>

              <div className="flex justify-end gap-2 pt-4 border-t border-slate-100 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setEditingClient(null)}
                  className="px-4 py-2.5 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-semibold text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-all cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2.5 bg-slate-900 hover:bg-slate-800 dark:bg-emerald-600 dark:hover:bg-emerald-500 text-white rounded-xl text-xs font-bold shadow-sm transition-all cursor-pointer"
                >
                  Save Client Changes
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
      {/* Reusable in-app confirmation modal */}
      <ConfirmModal
        isOpen={confirmState.isOpen}
        title={confirmState.title}
        message={confirmState.message}
        confirmLabel={confirmState.confirmLabel}
        onConfirm={confirmState.onConfirm}
        onClose={closeConfirm}
      />

      {/* Barcode Scanner Modal for Item Registration / Edit */}
      <BarcodeScannerModal
        isOpen={barcodeScanTarget !== null}
        onClose={() => setBarcodeScanTarget(null)}
        mode="captureRaw"
        title="Scan Manufacturer or Item Barcode"
        subtitle="Scan with your USB Barcode Gun or Mobile Phone Camera to assign to this item"
        onCaptureRawCode={(rawCode) => {
          if (barcodeScanTarget === 'create') {
            setItemBarcode(rawCode.toUpperCase());
            showToast(`Captured barcode "${rawCode.toUpperCase()}" for new item.`);
          } else if (barcodeScanTarget === 'edit' && editingItem) {
            setEditingItem({ ...editingItem, barcode: rawCode.toUpperCase() });
            showToast(`Assigned barcode "${rawCode.toUpperCase()}" to ${editingItem.itemCode}.`);
          }
          setBarcodeScanTarget(null);
        }}
      />

      {/* Barcode Label Print Modal */}
      {labelPrintItems && (
        <BarcodeLabelModal
          isOpen={true}
          onClose={() => setLabelPrintItems(null)}
          items={labelPrintItems}
          title={
            labelPrintItems.length === 1
              ? `Print Barcode Label — ${labelPrintItems[0].itemCode}`
              : `Print Catalog Barcode Labels (${labelPrintItems.length} Items)`
          }
        />
      )}

      {/* Team Site Transfer & Complete Assigned Sites History Modal */}
      {teamModalState && (() => {
        const liveTeam = activeTeams.find((t) => t.id === teamModalState.teamId) || null;
        return (
          <TeamTransferAndDetailsModal
            isOpen={Boolean(liveTeam)}
            team={liveTeam}
            initialTab={teamModalState.tab}
            onClose={() => setTeamModalState(null)}
          />
        );
      })()}

      {/* User / Supervisor / Branch Site Assignment History Modal */}
      {historyModalState && (() => {
        const targetUser =
          historyModalState.mode === 'user'
            ? activeUsers.find((u) => u.id === historyModalState.userId) || null
            : null;
        const targetSite =
          historyModalState.mode === 'site'
            ? activeSites.find((s) => s.id === historyModalState.siteId) || null
            : null;
        return (
          <UserSiteHistoryModal
            isOpen={Boolean(targetUser || targetSite)}
            onClose={() => setHistoryModalState(null)}
            mode={historyModalState.mode}
            user={targetUser}
            site={targetSite}
            sites={activeSites}
            users={activeUsers}
          />
        );
      })()}
      {/* Bulk Items & Machinery CSV / Excel Import Preview Modal */}
      {itemCsvModalOpen && parsedItemCsvPreview && (() => {
        const machineryRowsCount = parsedItemCsvPreview.rows.filter((r) => r.itemType === 'Machinery').length;
        const materialRowsCount = parsedItemCsvPreview.rows.length - machineryRowsCount;
        const serializedRowsCount = parsedItemCsvPreview.rows.filter((r) => r.isSerialized).length;

        return (
          <div className="fixed inset-0 z-50 bg-black/65 flex items-center justify-center p-4 backdrop-blur-xs animate-in fade-in duration-150">
            <div className="bg-white dark:bg-slate-900 rounded-2xl shadow-2xl max-w-5xl w-full p-6 border border-slate-200 dark:border-slate-800 max-h-[90vh] flex flex-col">
              <div className="flex items-center justify-between pb-3 border-b border-slate-200 dark:border-slate-800">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-400 flex items-center justify-center shrink-0">
                    <FileSpreadsheet className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="font-bold text-base text-slate-900 dark:text-white">
                      Review Bulk Items &amp; Machinery Import
                    </h3>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                      File: <strong className="text-slate-700 dark:text-slate-200">{parsedItemCsvPreview.fileName}</strong>
                      {' · '}
                      <strong className="text-emerald-700 dark:text-emerald-400">{materialRowsCount} Material</strong>
                      {' · '}
                      <strong className="text-amber-700 dark:text-amber-400">{machineryRowsCount} Machinery</strong>
                      {' · '}
                      <span>{serializedRowsCount} Serialized</span>
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => setItemCsvModalOpen(false)}
                  className="p-1.5 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 rounded-lg cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              {/* Import Mode Selector */}
              <div className="my-4 p-4 bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700 rounded-xl">
                <label className="block text-xs font-bold text-slate-800 dark:text-slate-200 mb-2">
                  Select Import Update Mode:
                </label>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <label
                    className={`p-3 border rounded-xl cursor-pointer flex flex-col justify-between transition-all ${
                      itemImportMode === 'sync'
                        ? 'border-emerald-600 bg-white dark:bg-slate-900 ring-2 ring-emerald-500/20'
                        : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:border-slate-300'
                    }`}
                  >
                    <div className="flex items-center gap-2">
                      <input
                        type="radio"
                        name="masterItemImportMode"
                        value="sync"
                        checked={itemImportMode === 'sync'}
                        onChange={() => setItemImportMode('sync')}
                        className="text-emerald-600 focus:ring-emerald-500"
                      />
                      <strong className="text-xs text-slate-900 dark:text-white">Sync / Overwrite</strong>
                    </div>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
                      Updates existing items matching Item Code with new data; adds new Materials &amp; Machinery.
                    </p>
                  </label>

                  <label
                    className={`p-3 border rounded-xl cursor-pointer flex flex-col justify-between transition-all ${
                      itemImportMode === 'append'
                        ? 'border-blue-600 bg-white dark:bg-slate-900 ring-2 ring-blue-500/20'
                        : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:border-slate-300'
                    }`}
                  >
                    <div className="flex items-center gap-2">
                      <input
                        type="radio"
                        name="masterItemImportMode"
                        value="append"
                        checked={itemImportMode === 'append'}
                        onChange={() => setItemImportMode('append')}
                        className="text-blue-600 focus:ring-blue-500"
                      />
                      <strong className="text-xs text-slate-900 dark:text-white">Append Only</strong>
                    </div>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
                      Only registers new items. Existing item codes remain untouched.
                    </p>
                  </label>

                  <label
                    className={`p-3 border rounded-xl cursor-pointer flex flex-col justify-between transition-all ${
                      itemImportMode === 'replace'
                        ? 'border-rose-600 bg-white dark:bg-slate-900 ring-2 ring-rose-500/20'
                        : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:border-slate-300'
                    }`}
                  >
                    <div className="flex items-center gap-2">
                      <input
                        type="radio"
                        name="masterItemImportMode"
                        value="replace"
                        checked={itemImportMode === 'replace'}
                        onChange={() => setItemImportMode('replace')}
                        className="text-rose-600 focus:ring-rose-500"
                      />
                      <strong className="text-xs text-slate-900 dark:text-white">Swap / Replace All</strong>
                    </div>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
                      Moves unlocked old catalog items to Recycle Bin and activates this uploaded list.
                    </p>
                  </label>
                </div>
              </div>

              {/* Warnings Banner */}
              {parsedItemCsvPreview.warnings.length > 0 && (
                <div className="mb-3 p-2.5 bg-amber-50 border border-amber-200 rounded-lg text-xs text-amber-800 flex items-start gap-2">
                  <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                  <div className="space-y-0.5">
                    <div className="font-semibold">Notice regarding duplicate item codes in file:</div>
                    {parsedItemCsvPreview.warnings.slice(0, 3).map((w, i) => (
                      <div key={i} className="text-[11px]">{w}</div>
                    ))}
                    {parsedItemCsvPreview.warnings.length > 3 && (
                      <div className="text-[11px] font-semibold">
                        ...and {parsedItemCsvPreview.warnings.length - 3} more.
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* Errors Banner (partial skipped rows) */}
              {parsedItemCsvPreview.errors.length > 0 && (
                <div className="mb-3 p-2.5 bg-rose-50 border border-rose-200 rounded-lg text-xs text-rose-800 flex items-start gap-2">
                  <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                  <div className="space-y-0.5">
                    <div className="font-semibold">Skipped invalid rows ({parsedItemCsvPreview.errors.length}):</div>
                    {parsedItemCsvPreview.errors.slice(0, 3).map((err, i) => (
                      <div key={i} className="text-[11px]">{err}</div>
                    ))}
                  </div>
                </div>
              )}

              {/* Preview Table */}
              <div className="flex-1 overflow-y-auto border border-slate-200 dark:border-slate-700 rounded-xl">
                <table className="w-full text-xs text-left">
                  <thead className="bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 font-semibold sticky top-0 border-b border-slate-200 dark:border-slate-700">
                    <tr>
                      <th className="py-2.5 px-3">Item Code</th>
                      <th className="py-2.5 px-3">Type</th>
                      <th className="py-2.5 px-3">Item / Machinery Name</th>
                      <th className="py-2.5 px-3">Category</th>
                      <th className="py-2.5 px-2.5 text-center">Unit</th>
                      <th className="py-2.5 px-2.5 text-center">Serial Track</th>
                      <th className="py-2.5 px-3 text-right">Price</th>
                      <th className="py-2.5 px-2.5 text-right">Min Lvl</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {parsedItemCsvPreview.rows.slice(0, 30).map((row, idx) => (
                      <tr key={idx} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                        <td className="py-2 px-3 font-mono font-bold text-slate-900 dark:text-white whitespace-nowrap">
                          {row.itemCode}
                        </td>
                        <td className="py-2 px-3 whitespace-nowrap">
                          <span
                            className={`text-[11px] font-bold ${
                              row.itemType === 'Machinery'
                                ? 'text-amber-700 dark:text-amber-400'
                                : 'text-emerald-700 dark:text-emerald-400'
                            }`}
                          >
                            {row.itemType === 'Machinery' ? 'Machinery' : 'Material'}
                          </span>
                        </td>
                        <td className="py-2 px-3 text-slate-800 dark:text-slate-200 font-medium">
                          {row.itemName}
                        </td>
                        <td className="py-2 px-3 text-slate-600 dark:text-slate-400 truncate max-w-[180px]">
                          {row.category}
                        </td>
                        <td className="py-2 px-2.5 text-center text-slate-700 dark:text-slate-300">
                          {row.unit}
                        </td>
                        <td className="py-2 px-2.5 text-center font-semibold">
                          <span className={row.isSerialized ? 'text-amber-700 dark:text-amber-400' : 'text-slate-500'}>
                            {row.isSerialized ? 'Yes' : 'No'}
                          </span>
                        </td>
                        <td className="py-2 px-3 text-right font-mono text-slate-700 dark:text-slate-300 tabular-nums whitespace-nowrap">
                          {config.currencySymbol}{formatNumber(row.unitPrice || 0)}
                        </td>
                        <td className="py-2 px-2.5 text-right font-mono text-slate-600 dark:text-slate-400 tabular-nums">
                          {row.lowStockThreshold ?? config.defaultLowStockThreshold}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                {parsedItemCsvPreview.rows.length > 30 && (
                  <div className="p-2 text-center text-[11px] text-slate-500 bg-slate-50 dark:bg-slate-800/40 border-t border-slate-200 dark:border-slate-700">
                    Showing first 30 rows of {parsedItemCsvPreview.rows.length} total valid rows from file.
                  </div>
                )}
              </div>

              {/* Bottom Actions */}
              <div className="flex items-center justify-between pt-4 border-t border-slate-200 dark:border-slate-800 mt-4">
                <span className="text-xs text-slate-500 dark:text-slate-400">
                  Total ready to register:{' '}
                  <strong className="font-mono text-slate-900 dark:text-white">
                    {parsedItemCsvPreview.rows.length}
                  </strong>{' '}
                  records ({materialRowsCount} Material, {machineryRowsCount} Machinery)
                </span>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setItemCsvModalOpen(false)}
                    className="px-4 py-2 border border-slate-300 dark:border-slate-700 rounded-lg text-xs font-semibold text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={handleCommitItemCsvImport}
                    className="px-5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-xs font-bold flex items-center gap-2 shadow-xs transition-colors cursor-pointer"
                  >
                    <FileCheck className="w-4 h-4" />
                    <span>Commit Import ({itemImportMode.toUpperCase()})</span>
                  </button>
                </div>
              </div>
            </div>
          </div>
        );
      })()}

      <BranchMapViewerModal
        isOpen={Boolean(mapViewerSite) || showAllSitesMapModal}
        onClose={() => {
          setMapViewerSite(null);
          setShowAllSitesMapModal(false);
        }}
        sites={activeSites}
        focusSite={mapViewerSite}
      />
    </div>
  );
};
