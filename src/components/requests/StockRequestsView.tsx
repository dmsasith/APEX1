import React, { useState, useMemo } from 'react';
import {
  ArrowRightLeft,
  Plus,
  Trash2,
  CheckCircle,
  Clock,
  Printer,
  AlertCircle,
  ChevronRight,
  ShieldCheck,
  Building,
  FileCheck2,
  Edit2,
  AlertTriangle,
  RotateCcw,
  PauseCircle,
  XCircle,
  Search,
  Layers,
  Package,
  Gift,
  Building2,
  FileText,
  Wrench,
  X,
  Ban,
  Lock,
} from 'lucide-react';
import { useStock } from '../../context/StockContext';
import {
  StockTransferRequest,
  RequestPriority,
  Item,
  Project,
  isCentralOrAllSiteAdmin,
  isUserAllSites,
  getUserAssignedSiteIds,
  userHasSiteAccess,
  ClientFreeIssueEntry,
  ClientFreeIssueItemRow,
  isSubSite,
  getParentSite,
  formatSiteHierarchyLabel,
  sortSitesHierarchically,
  canUserApproveStockRequest,
  isTelecomNewConnectionSection,
} from '../../types';
import { formatNumber, formatDateTime, formatDateTimeParts } from '../../utils/exportUtils';
import { isMachineryItem, isSerializedAssetItem } from '../../utils/itemTypeUtils';
import { PrintableDocumentModal } from '../common/PrintableDocumentModal';
import { SearchableItemSelect } from '../common/SearchableItemSelect';
import { TablePaginationBar, usePagination, DEFAULT_PAGE_SIZE } from '../common/TablePaginationBar';
import { SplitActionButton } from '../common/SplitActionButton';
import { RibbonButton } from '../common/RibbonButton';
import { SerialUnitSelector } from '../common/SerialUnitSelector';
import { computeAvailableFocDrums } from '../../utils/focReconciliationUtils';
import { getCountryTodayIsoDate } from '../../utils/countryTimezoneUtils';

export const StockRequestsView: React.FC = () => {
  const {
    sites,
    activeSites,
    items,
    activeItems,
    projects,
    activeProjects,
    projectTypes,
    activeProjectTypes,
    updateProject,
    currentUser,
    stockRequests,
    createStockRequest,
    approveStockRequest,
    getRequestSourceAvailableStock,
    getPendingReservedStock,
    rejectStockRequest,
    acceptStockRequest,
    resolveTransferDiscrepancy,
    getMainWarehouseStock,
    getSiteItemStock,
    clientFreeIssues,
    getClientFreeStockBalance,
    getProjectFreeStockList,
    getProjectFocReconciliationState,
    serializedUnits,
    projectUsages,
    branchReturns,
  } = useStock();

  const [showSubmitModal, setShowSubmitModal] = useState(false);
  const [selectedRequestForPrint, setSelectedRequestForPrint] = useState<StockTransferRequest | null>(null);
  const [discrepancyActionTarget, setDiscrepancyActionTarget] = useState<{
    req: StockTransferRequest;
    mode: 'Confirmed Return to Stock' | 'Written Off as Transit Loss/Damage';
  } | null>(null);
  const [discrepancyNotes, setDiscrepancyNotes] = useState('');
  const [discrepancyError, setDiscrepancyError] = useState('');
  const [isResolvingDiscrepancy, setIsResolvingDiscrepancy] = useState(false);
  const [statusFilter, setStatusFilter] = useState<'all' | 'pending' | 'in-transit' | 'accepted' | 'rejected'>('all');
  const [requestTypeFilter, setRequestTypeFilter] = useState<'all' | 'normal' | 'foc'>('all');
  const [tableSearchQuery, setTableSearchQuery] = useState('');
  const [activeViewTab, setActiveViewTab] = useState<'requests' | 'foc-materials'>('requests');

  const userAssignedIds = getUserAssignedSiteIds(currentUser, activeSites);

  const isCentralAdmin =
    isCentralOrAllSiteAdmin(currentUser.role) ||
    isUserAllSites(currentUser) ||
    userAssignedIds.some((sid) => activeSites.find((s) => s.id === sid)?.isMainWarehouse === true);

  const [selectedBranchFilter, setSelectedBranchFilter] = useState<string>('all');
  const reqActionLockRef = React.useRef(false);
  const [isSubmittingReqAction, setIsSubmittingReqAction] = useState(false);

  // Requisition Form State (scoped to user's assigned sites if not Central/All-Sites)
  const branchSites = sortSitesHierarchically(activeSites.filter((s) => !s.isMainWarehouse));

  // Helper to resolve which Site Branch a Project (and its FOC pool) belongs to
  const resolveProjectBranch = (p?: typeof activeProjects[0]): { siteId: string; siteName: string } => {
    if (!p) return { siteId: '', siteName: '' };
    if (p.siteId === 'ALL_AREAS' || (p.siteName && p.siteName.trim().toUpperCase() === 'ALL AREAS')) {
      return { siteId: 'ALL_AREAS', siteName: 'ALL AREAS' };
    }
    if (p.siteId) {
      const matched = sites.find((s) => s.id === p.siteId);
      return { siteId: p.siteId, siteName: matched?.name || p.siteName || '' };
    }
    if (p.parentProjectId) {
      const parent = projects.find((mp) => mp.id === p.parentProjectId);
      if (parent?.siteId === 'ALL_AREAS' || (parent?.siteName && parent.siteName.trim().toUpperCase() === 'ALL AREAS')) {
        return { siteId: 'ALL_AREAS', siteName: 'ALL AREAS' };
      }
      if (parent?.siteId) {
        const matched = sites.find((s) => s.id === parent.siteId);
        return { siteId: parent.siteId, siteName: matched?.name || parent.siteName || '' };
      }
    }
    // Check if any FOC voucher for this project has assignedSiteId
    const voucherWithBranch = (clientFreeIssues || []).find(
      (v) => !v.isDeleted && (v.projectId === p.id || v.parentProjectId === p.id) && v.assignedSiteId
    );
    if (voucherWithBranch?.assignedSiteId === 'ALL_AREAS') {
      return { siteId: 'ALL_AREAS', siteName: 'ALL AREAS' };
    }
    if (voucherWithBranch?.assignedSiteId) {
      const matched = sites.find((s) => s.id === voucherWithBranch.assignedSiteId);
      return {
        siteId: voucherWithBranch.assignedSiteId,
        siteName: matched?.name || voucherWithBranch.assignedSiteName || '',
      };
    }
    // Check if an Approved or Accepted FOC Stock Request exists for this project
    const approvedFocReq = stockRequests.find(
      (r) =>
        (r.status === 'Approved / In-Transit' || r.status === 'Accepted') &&
        r.focProjectId === p.id &&
        r.siteId
    );
    if (approvedFocReq?.siteId) {
      const matched = sites.find((s) => s.id === approvedFocReq.siteId);
      if (matched && !matched.isMainWarehouse) {
        return { siteId: matched.id, siteName: matched.name };
      }
    }
    if (p.siteName) {
      if (p.siteName.trim().toUpperCase() === 'ALL AREAS') {
        return { siteId: 'ALL_AREAS', siteName: 'ALL AREAS' };
      }
      const byName = branchSites.find(
        (s) => s.name.trim().toLowerCase() === p.siteName!.trim().toLowerCase()
      );
      if (byName) return { siteId: byName.id, siteName: byName.name };
    }
    if (p.district) {
      if (p.district.trim().toUpperCase() === 'ALL AREAS') {
        return { siteId: 'ALL_AREAS', siteName: 'ALL AREAS' };
      }
      const dLow = p.district.trim().toLowerCase();
      const byDist = branchSites.find(
        (s) =>
          s.name.trim().toLowerCase().includes(dLow) ||
          dLow.includes(s.name.trim().toLowerCase()) ||
          (s.location && s.location.trim().toLowerCase().includes(dLow))
      );
      if (byDist) return { siteId: byDist.id, siteName: byDist.name };
    }
    return { siteId: '', siteName: p.siteName || '' };
  };

  // Filter client FOC materials by selected branch / user assigned site(s) (ALL_AREAS is open to all branches)
  const filteredClientFocMaterials = useMemo(() => {
    return (clientFreeIssues || []).filter((v) => {
      if (v.isDeleted) return false;
      const projObj = projects.find((p) => p.id === v.projectId);
      const resolvedBranch = resolveProjectBranch(projObj);
      const effectiveSiteId = v.assignedSiteId || resolvedBranch.siteId;

      if (effectiveSiteId === 'ALL_AREAS') {
        return true;
      }

      if (isCentralAdmin) {
        if (selectedBranchFilter !== 'all') {
          if (effectiveSiteId) {
            return effectiveSiteId === selectedBranchFilter;
          }
          const targetSite = sites.find((s) => s.id === selectedBranchFilter);
          if (!targetSite) return true;
          const matchLoc =
            v.storageLocation &&
            v.storageLocation.trim().toLowerCase() === targetSite.name.trim().toLowerCase();
          return matchLoc;
        }
        return true;
      } else {
        if (effectiveSiteId) {
          return userAssignedIds.includes(effectiveSiteId);
        }
        const userSiteNames = userAssignedIds
          .map((sid) => sites.find((s) => s.id === sid)?.name.trim().toLowerCase())
          .filter((n): n is string => Boolean(n));
        if (userSiteNames.length === 0) return false;
        const locLower = (v.storageLocation || '').trim().toLowerCase();
        return userSiteNames.includes(locLower);
      }
    });
  }, [clientFreeIssues, isCentralAdmin, selectedBranchFilter, userAssignedIds, sites, projects, stockRequests]);

  // Approval Modal State
  const [reviewingRequest, setReviewingRequest] = useState<StockTransferRequest | null>(null);
  const [approvalItems, setApprovalItems] = useState<
    Array<{
      itemId: string;
      approvedQty: number | '';
      willNotIssue: boolean;
      previousApprovedQty?: number;
      serialNumbers?: string[];
    }>
  >([]);
  const [approvalNotes, setApprovalNotes] = useState('');
  const [approvalError, setApprovalError] = useState('');
  const [showRejectInline, setShowRejectInline] = useState(false);
  const [rejectionReason, setRejectionReason] = useState('');

  // Site Acceptance Modal State (Edit Received Amount or Direct Accept)
  const [acceptingRequest, setAcceptingRequest] = useState<StockTransferRequest | null>(null);
  const [receivedItems, setReceivedItems] = useState<
    Array<{ itemId: string; receivedQty: number | ''; receivedSerialNumbers?: string[] }>
  >([]);
  const [acceptanceNotes, setAcceptanceNotes] = useState('');
  const [acceptanceError, setAcceptanceError] = useState('');

  const allowedRequisitionSites = isCentralAdmin
    ? branchSites
    : branchSites.filter((s) => userHasSiteAccess(currentUser, s.id, activeSites));
  const isSingleSiteLocked = !isCentralAdmin && allowedRequisitionSites.length <= 1;
  const defaultSite = isSingleSiteLocked
    ? allowedRequisitionSites[0]?.id || branchSites[0]?.id || activeSites[0]?.id || ''
    : '';

  // Separate active items by classification
  const activeMaterialItems = activeItems.filter((i) => !isMachineryItem(i));
  const activeMachineryItems = activeItems.filter((i) => isMachineryItem(i));

  const [formSiteId, setFormSiteId] = useState(defaultSite);
  const mainWarehouseSite =
    activeSites.find((s) => s.isMainWarehouse) || sites.find((s) => s.isMainWarehouse);
  const formTargetSite = activeSites.find((s) => s.id === formSiteId);
  const isFormSubSite = Boolean(formTargetSite && isSubSite(formTargetSite));
  const rawFormParentSite = isFormSubSite ? getParentSite(formTargetSite, activeSites) : undefined;
  const formParentSite =
    rawFormParentSite && !rawFormParentSite.isDeleted && !rawFormParentSite.isMainWarehouse
      ? rawFormParentSite
      : undefined;
  const isFormSubSiteMissingParent = isFormSubSite && !formParentSite;
  const [formRequestCategory, setFormRequestCategory] = useState<'normal' | 'foc'>('normal');
  const [focScopeFilter, setFocScopeFilter] = useState<'all' | 'main' | 'individual'>('all');
  const [focSectionFilter, setFocSectionFilter] = useState<string>('all');
  const [focProjectSearch, setFocProjectSearch] = useState<string>('');
  const [selectedFocProjectId, setSelectedFocProjectId] = useState<string>('');
  const [purpose, setPurpose] = useState('');
  const [priority, setPriority] = useState<RequestPriority>('Normal');
  const [reqModalTab, setReqModalTab] = useState<'Material' | 'Machinery' | 'all'>('Material');
  const [onlyAvailableInModal, setOnlyAvailableInModal] = useState<boolean>(false);

  // Helper to sort items for the currently selected requesting site so Low Stock items come first
  // Uses Parent Regional Branch stock when requesting site is a Sub-Site (never Central HQ)
  const sortItemsForRequestingSite = (itemList: Item[], siteIdToCheck: string) => {
    if (!siteIdToCheck || siteIdToCheck === 'all') return itemList;
    const reqSiteObj = activeSites.find((s) => s.id === siteIdToCheck);
    const parentForSort =
      reqSiteObj && isSubSite(reqSiteObj) ? getParentSite(reqSiteObj, activeSites) : undefined;
    const activeParentId =
      parentForSort && !parentForSort.isDeleted && !parentForSort.isMainWarehouse
        ? parentForSort.id
        : undefined;

    return [...itemList].sort((a, b) => {
      const aSite = getSiteItemStock(siteIdToCheck, a.id);
      const bSite = getSiteItemStock(siteIdToCheck, b.id);
      const aSourceAvail = activeParentId
        ? getSiteItemStock(activeParentId, a.id).availableBalance
        : getMainWarehouseStock(a.id).availableBalance;
      const bSourceAvail = activeParentId
        ? getSiteItemStock(activeParentId, b.id).availableBalance
        : getMainWarehouseStock(b.id).availableBalance;

      const getTier = (sStk: typeof aSite) => {
        if (sStk.isLowStock) return 0;
        if (sStk.availableBalance <= sStk.threshold) return 1;
        return 2;
      };
      const aTier = getTier(aSite);
      const bTier = getTier(bSite);
      if (aTier !== bTier) return aTier - bTier;

      const aHasSource = aSourceAvail > 0 ? 1 : 0;
      const bHasSource = bSourceAvail > 0 ? 1 : 0;
      if (aHasSource !== bHasSource) return bHasSource - aHasSource;

      if (aSite.availableBalance !== bSite.availableBalance) {
        return aSite.availableBalance - bSite.availableBalance;
      }
      return bSourceAvail - aSourceAvail;
    });
  };

  const sortedMaterialItemsForSite = useMemo(
    () => sortItemsForRequestingSite(activeMaterialItems, formSiteId),
    [activeMaterialItems, formSiteId, getSiteItemStock, getMainWarehouseStock]
  );

  const sortedMachineryItemsForSite = useMemo(
    () => sortItemsForRequestingSite(activeMachineryItems, formSiteId),
    [activeMachineryItems, formSiteId, getSiteItemStock, getMainWarehouseStock]
  );

  // Low stock items at the currently selected requesting site
  const siteLowStockItemsForForm = useMemo(() => {
    if (!formSiteId || formSiteId === 'all') return [];
    return sortItemsForRequestingSite(activeItems, formSiteId).filter((itm) => {
      const sStk = getSiteItemStock(formSiteId, itm.id);
      return sStk.isLowStock || sStk.availableBalance <= sStk.threshold;
    });
  }, [activeItems, formSiteId, getSiteItemStock, getMainWarehouseStock]);

  const [rows, setRows] = useState<Array<{ itemId: string; requestedQty: number; drumNumber?: string }>>([
    { itemId: sortedMaterialItemsForSite[0]?.id || activeMaterialItems[0]?.id || activeItems[0]?.id || '', requestedQty: 50 },
  ]);
  const [formError, setFormError] = useState('');

  // Helper: resolve Project Section object & detect New Connection projects (matching ClientFreeIssueView rules)
  const resolveProjectSection = (p: Project) =>
    activeProjectTypes.find((pt) => pt.id === p.projectTypeId) ||
    projectTypes.find((pt) => pt.id === p.projectTypeId) ||
    activeProjectTypes.find(
      (pt) =>
        Boolean(p.projectTypeName) &&
        pt.name.trim().toLowerCase() === String(p.projectTypeName).trim().toLowerCase()
    );

  const isNewConnectionProject = (p: Project): boolean => {
    const sec = resolveProjectSection(p);
    return isTelecomNewConnectionSection(sec, p.projectTypeName);
  };

  const isTrueMainProject = (p: Project): boolean => {
    if (p.parentProjectId || p.projectScope === 'sub') return false;
    const hasChildren = activeProjects.some((sp) => sp.parentProjectId === p.id);
    if (!hasChildren && isNewConnectionProject(p) && (Boolean(p.ncNumber) || Boolean(p.ontSerialNo))) {
      return false;
    }
    return p.projectScope === 'main' || hasChildren;
  };

  // Build structured list of eligible FOC Root Projects (Main Projects + non-New-Connection Individual Projects)
  // Individual New Connection jobs are excluded; New Connection projects appear ONLY when they are a Main Project.
  const allFocRootProjectsWithMeta = useMemo(() => {
    const rootProjs = activeProjects.filter((p) => {
      if (p.parentProjectId || p.projectScope === 'sub') return false;
      if (isNewConnectionProject(p) && !isTrueMainProject(p)) return false;
      if (getProjectFocReconciliationState(p.id).isLocked) return false;
      return true;
    });
    return rootProjs
      .map((p) => {
        const subProjects = activeProjects.filter((sp) => sp.parentProjectId === p.id);
        const effectiveScope: 'main' | 'individual' = isTrueMainProject(p) ? 'main' : 'individual';
        const focList = getProjectFreeStockList(p.id);
        const totalFocReceived = focList.reduce((acc, it) => acc + it.totalReceived, 0);
        const totalHqAvail = focList.reduce((acc, it) => acc + it.centralWarehouseAvailable, 0);
        const matchingVouchers = (clientFreeIssues || []).filter(
          (v) => !v.isDeleted && (v.projectId === p.id || v.parentProjectId === p.id)
        );
        const uniqueClientNames = Array.from(
          new Set([
            ...focList.flatMap((f) => f.clientNames || (f.clientName ? [f.clientName] : [])),
            ...matchingVouchers.map((v) => (v.clientName || '').trim()).filter(Boolean),
          ])
        );
        const clientName = uniqueClientNames.join(', ') || p.customerName || matchingVouchers[0]?.clientName || '';
        const resolvedBranch = resolveProjectBranch(p);
        const matchedSec = resolveProjectSection(p);
        const sectionId = matchedSec?.id || p.projectTypeId || (p.projectTypeName ? `name:${p.projectTypeName.trim().toLowerCase()}` : 'unassigned');
        const sectionName = matchedSec?.name || p.projectTypeName || 'General Section';
        return {
          project: p,
          effectiveScope,
          subProjects,
          focList,
          totalFocReceived,
          totalHqAvail,
          clientName,
          resolvedSiteId: resolvedBranch.siteId,
          resolvedSiteName: resolvedBranch.siteName,
          sectionId,
          sectionName,
        };
      })
      .sort((a, b) => {
        if (b.totalHqAvail !== a.totalHqAvail) return b.totalHqAvail - a.totalHqAvail;
        return b.totalFocReceived - a.totalFocReceived;
      });
  }, [activeProjects, activeProjectTypes, projectTypes, getProjectFreeStockList, getProjectFocReconciliationState, clientFreeIssues, sites, projects, stockRequests]);

  // Filter FOC Root Projects to those allocated to the currently selected Requesting Site Branch (or its Parent Regional Branch) OR ALL AREAS ('ALL_AREAS')
  const focRootProjectsWithMeta = useMemo(() => {
    if (!formSiteId) return allFocRootProjectsWithMeta;
    return allFocRootProjectsWithMeta.filter(
      (entry) =>
        entry.resolvedSiteId === formSiteId ||
        (Boolean(formParentSite) && entry.resolvedSiteId === formParentSite!.id) ||
        entry.resolvedSiteId === 'ALL_AREAS'
    );
  }, [allFocRootProjectsWithMeta, formSiteId, formParentSite]);

  // Distinct Project Sections available for the currently selected branch's FOC projects
  const availableFocSections = useMemo(() => {
    const map = new Map<string, { id: string; name: string; count: number }>();
    focRootProjectsWithMeta.forEach((entry) => {
      const existing = map.get(entry.sectionId);
      if (existing) {
        existing.count += 1;
      } else {
        map.set(entry.sectionId, { id: entry.sectionId, name: entry.sectionName, count: 1 });
      }
    });
    return Array.from(map.values()).sort((a, b) => a.name.localeCompare(b.name));
  }, [focRootProjectsWithMeta]);

  // Any legacy projects that do not yet have a Site Branch assigned
  const unassignedFocProjects = useMemo(() => {
    return allFocRootProjectsWithMeta.filter((entry) => !entry.resolvedSiteId);
  }, [allFocRootProjectsWithMeta]);

  // Apply Project Section filter first so scope counters (All / Main / Individual) reflect the active section
  const focProjectsBySection = useMemo(() => {
    if (focSectionFilter === 'all') return focRootProjectsWithMeta;
    return focRootProjectsWithMeta.filter((entry) => entry.sectionId === focSectionFilter);
  }, [focRootProjectsWithMeta, focSectionFilter]);

  // Apply Scope (All / Main / Individual) + Live Search filter
  const filteredFocProjects = useMemo(() => {
    const byScope =
      focScopeFilter === 'all'
        ? focProjectsBySection
        : focProjectsBySection.filter((entry) => entry.effectiveScope === focScopeFilter);
    const q = focProjectSearch.trim().toLowerCase();
    if (!q) return byScope;
    return byScope.filter((entry) => {
      const haystack = [
        entry.project.projectId,
        entry.project.projectName,
        entry.project.referenceNo || '',
        entry.clientName,
        entry.sectionName,
        entry.resolvedSiteName,
        ...entry.subProjects.flatMap((sp) => [sp.projectId, sp.projectName]),
      ]
        .join(' ')
        .toLowerCase();
      return haystack.includes(q);
    });
  }, [focProjectsBySection, focScopeFilter, focProjectSearch]);

  const selectedFocProjectMeta = useMemo(() => {
    if (filteredFocProjects.length === 0) return null;
    return (
      filteredFocProjects.find((entry) => entry.project.id === selectedFocProjectId) ||
      filteredFocProjects[0] ||
      null
    );
  }, [filteredFocProjects, selectedFocProjectId]);

  const applyFocProjectSelection = (
    projId: string,
    sourceList = allFocRootProjectsWithMeta,
    overrideParentSiteId?: string | null
  ) => {
    setSelectedFocProjectId(projId);
    const meta = sourceList.find((e) => e.project.id === projId);
    const effectiveParentId =
      overrideParentSiteId !== undefined ? overrideParentSiteId : formParentSite?.id;
    if (meta) {
      const scopeTag = meta.effectiveScope === 'main' ? 'Main Project' : 'Individual Project';
      setPurpose(`Client FOC Transfer (${scopeTag}): [${meta.project.projectId}] ${meta.project.projectName}`);
      if (meta.focList.length > 0) {
        const mappedFocRows = meta.focList.map((focItm) => {
          const availQty = getPendingReservedStock(focItm.itemId, {
            sourceSiteId: effectiveParentId || undefined,
            focProjectId: !effectiveParentId ? meta.project.id : undefined,
            requestCategory: 'foc',
          }).freeAvailable;
          return {
            itemId: focItm.itemId,
            availQty,
            requestedQty:
              availQty > 0
                ? Math.min(50, availQty)
                : Math.min(10, focItm.totalReceived || 10),
          };
        });
        const inStockFocRows = mappedFocRows.filter((r) => r.availQty > 0);
        const rowsToLoad = inStockFocRows.length > 0 ? inStockFocRows : mappedFocRows;
        setRows(rowsToLoad.map(({ itemId, requestedQty }) => ({ itemId, requestedQty })));
        setReqModalTab('Material');
      }
    }
  };

  const handleSwitchFormCategory = (cat: 'normal' | 'foc') => {
    setFormRequestCategory(cat);
    setFormError('');
    if (cat === 'foc') {
      const targetMeta = selectedFocProjectMeta || focRootProjectsWithMeta[0];
      if (targetMeta) {
        applyFocProjectSelection(targetMeta.project.id);
      } else {
        setSelectedFocProjectId('');
        setPurpose('');
      }
    } else {
      if (purpose.startsWith('Client FOC Transfer')) {
        setPurpose('');
      }
    }
  };

  // Form indexed rows separated by category
  const materialRowsWithIndex = rows
    .map((r, index) => ({ row: r, index, item: items.find((i) => i.id === r.itemId) }))
    .filter((entry) => !entry.item || !isMachineryItem(entry.item));

  const machineryRowsWithIndex = rows
    .map((r, index) => ({ row: r, index, item: items.find((i) => i.id === r.itemId) }))
    .filter((entry) => entry.item && isMachineryItem(entry.item));

  const displayedRows =
    reqModalTab === 'Material'
      ? materialRowsWithIndex
      : reqModalTab === 'Machinery'
      ? machineryRowsWithIndex
      : rows.map((r, index) => ({ row: r, index, item: items.find((i) => i.id === r.itemId) }));

  const handleClearFormFields = () => {
    setPurpose('');
    setPriority('Normal');
    setReqModalTab('Material');
    setRows([
      {
        itemId: sortedMaterialItemsForSite[0]?.id || activeMaterialItems[0]?.id || activeItems[0]?.id || '',
        requestedQty: 10,
      },
    ]);
    setFormError('');
  };

  const handleAddMaterialRow = () => {
    const nextItem =
      sortedMaterialItemsForSite.find((i) => !rows.some((r) => r.itemId === i.id)) ||
      sortedMaterialItemsForSite[0] ||
      activeMaterialItems[0] ||
      activeItems[0];
    if (nextItem) {
      setRows((prev) => [...prev, { itemId: nextItem.id, requestedQty: 10 }]);
      setReqModalTab('Material');
    }
  };

  const handleAddMachineryRow = () => {
    const nextItem =
      sortedMachineryItemsForSite.find((i) => !rows.some((r) => r.itemId === i.id)) ||
      sortedMachineryItemsForSite[0] ||
      activeMachineryItems[0] ||
      activeItems[0];
    if (nextItem) {
      setRows((prev) => [...prev, { itemId: nextItem.id, requestedQty: 1 }]);
      setReqModalTab('Machinery');
    }
  };

  const handleRemoveRow = (index: number) => {
    setRows((prev) => prev.filter((_, i) => i !== index));
  };

  const handleRowChange = (index: number, field: 'itemId' | 'requestedQty' | 'drumNumber', value: unknown) => {
    setRows((prev) =>
      prev.map((r, i) => {
        if (i !== index) return r;
        return {
          ...r,
          [field]: field === 'requestedQty' ? Number(value) : value,
          ...(field === 'itemId' ? { drumNumber: '' } : {}),
        };
      })
    );
  };

  const handleFormSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (reqActionLockRef.current || isSubmittingReqAction) return;
    setFormError('');

    if (!formSiteId) {
      setFormError('Please select a Requesting Site Branch before submitting.');
      return;
    }

    if (isFormSubSiteMissingParent) {
      setFormError(
        `Sub-Site "${formTargetSite?.name || 'Selected Sub-Site'}" does not have an active Parent Regional Branch assigned. Sub-Site requests cannot be routed to Central HQ.`
      );
      return;
    }

    if (formRequestCategory === 'foc' && !selectedFocProjectMeta) {
      setFormError('Please select the Assigned Project (Major / Main Project or Individual Project) for this Client Free Stock request.');
      return;
    }

    if (!rows.length) {
      setFormError('Please add at least one item line to request.');
      return;
    }

    for (const r of rows) {
      if (!r.requestedQty || r.requestedQty <= 0) {
        setFormError('Please enter positive quantities for all items.');
        return;
      }
    }

    const activeFocProj = formRequestCategory === 'foc' ? selectedFocProjectMeta : null;
    const lockedSourceSiteId = isFormSubSite ? formParentSite!.id : mainWarehouseSite?.id;
    const lockedSourceSiteName = isFormSubSite
      ? formParentSite!.name
      : mainWarehouseSite?.name || 'Main Central Warehouse';

    // Validate combined quantities per item against net unreserved available stock before submitting
    const combinedRequested = new Map<string, number>();
    rows.forEach((r) => {
      if (!r.itemId) return;
      combinedRequested.set(r.itemId, (combinedRequested.get(r.itemId) || 0) + Math.max(0, Number(r.requestedQty || 0)));
    });
    for (const [itmId, totalQty] of combinedRequested.entries()) {
      const availInfo = getPendingReservedStock(itmId, {
        sourceSiteId: lockedSourceSiteId,
        focProjectId: activeFocProj ? activeFocProj.project.id : undefined,
        requestCategory: formRequestCategory,
      });
      const itmObj = items.find((i) => i.id === itmId);
      const label = itmObj ? `${itmObj.itemCode} (${itmObj.itemName})` : itmId;
      const unitStr = itmObj?.unit ? ` ${itmObj.unit}` : '';
      if (availInfo.freeAvailable <= 0 || totalQty > availInfo.freeAvailable) {
        setFormError(
          availInfo.pendingReserved > 0
            ? `Cannot Transmit: "${label}" requested ${formatNumber(totalQty)}${unitStr} exceeds unreserved stock (${formatNumber(availInfo.freeAvailable)}${unitStr}) at ${lockedSourceSiteName} — Physical: ${formatNumber(availInfo.physicalAvailable)}${unitStr}, Pending Reserved: ${formatNumber(availInfo.pendingReserved)}${unitStr}.`
            : `Cannot Transmit: "${label}" requested ${formatNumber(totalQty)}${unitStr} exceeds available stock (${formatNumber(availInfo.freeAvailable)}${unitStr}) at ${lockedSourceSiteName}.`
        );
        return;
      }
    }

    reqActionLockRef.current = true;
    setIsSubmittingReqAction(true);
    try {
      createStockRequest({
        siteId: formSiteId,
        sourceSiteId: lockedSourceSiteId,
        sourceSiteName: lockedSourceSiteName,
        priority,
        purpose:
          purpose.trim() ||
          (activeFocProj
            ? `Client FOC Transfer: [${activeFocProj.project.projectId}] ${activeFocProj.project.projectName}`
            : 'General site requisition'),
        requestCategory: formRequestCategory,
        focProjectId: activeFocProj ? activeFocProj.project.id : undefined,
        focProjectCode: activeFocProj ? activeFocProj.project.projectId : undefined,
        focProjectName: activeFocProj ? activeFocProj.project.projectName : undefined,
        focProjectScope: activeFocProj ? activeFocProj.effectiveScope : undefined,
        focClientName: activeFocProj ? activeFocProj.clientName || undefined : undefined,
        items: rows.map((r) => ({
          itemId: r.itemId,
          requestedQty: r.requestedQty,
          ...(r.drumNumber?.trim() ? { drumNumber: r.drumNumber.trim() } : {}),
        })),
      });

      setShowSubmitModal(false);
      setFormSiteId(isSingleSiteLocked ? defaultSite : '');
      setSelectedFocProjectId('');
      setPurpose('');
      setRows([{ itemId: items[0]?.id || '', requestedQty: 50 }]);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Unable to submit stock requisition.');
    } finally {
      reqActionLockRef.current = false;
      setIsSubmittingReqAction(false);
    }
  };

  // Open Approval Dialog (strictly enforces RBAC & auto-locks 0-stock items)
  const handleOpenApproveModal = (req: StockTransferRequest) => {
    if (!canUserApproveStockRequest(currentUser, req, activeSites)) {
      return;
    }
    setReviewingRequest(req);
    setApprovalItems(
      req.items.map((row) => {
        const avail = getRequestSourceAvailableStock(req, row.itemId);
        const isOutOfStock = avail <= 0;
        const isIdle = isOutOfStock || Boolean(row.willNotIssue) || row.approvedQty === 0;
        const qty = isIdle ? 0 : (row.approvedQty ?? row.requestedQty);
        return {
          itemId: row.itemId,
          approvedQty: qty,
          willNotIssue: isIdle,
          previousApprovedQty: isOutOfStock ? 0 : row.requestedQty,
          serialNumbers: [],
        };
      })
    );
    setApprovalNotes('');
    setApprovalError('');
    setShowRejectInline(false);
  };

  const handleConfirmApproval = () => {
    if (!reviewingRequest || reqActionLockRef.current || isSubmittingReqAction) return;
    setApprovalError('');

    if (!canUserApproveStockRequest(currentUser, reviewingRequest, activeSites)) {
      setApprovalError(
        'Permission Denied: Only Main Admin / Super Admin or an authorized manager of the supplying Parent Regional Branch can approve this request.'
      );
      return;
    }

    const normalizedApproval = approvalItems.map((item) => {
      const avail = getRequestSourceAvailableStock(reviewingRequest, item.itemId);
      const qty = item.willNotIssue || avail <= 0 ? 0 : Math.max(0, Number(item.approvedQty || 0));
      const isWillNotIssue = item.willNotIssue || avail <= 0 || qty <= 0;
      const itmObj = items.find((i) => i.id === item.itemId);
      const isSer = Boolean(itmObj && isSerializedAssetItem(itmObj));
      return {
        itemId: item.itemId,
        approvedQty: qty,
        willNotIssue: isWillNotIssue,
        ...(isSer && !isWillNotIssue && item.serialNumbers && item.serialNumbers.length > 0
          ? { serialNumbers: item.serialNumbers }
          : {}),
      };
    });

    // Hard UI Validation: Block any active item with 0 stock or approvedQty > real-time available stock
    const violations: string[] = [];
    for (const item of approvalItems) {
      if (item.willNotIssue) continue;
      const qty = Number(item.approvedQty || 0);
      if (qty <= 0) continue;
      const avail = getRequestSourceAvailableStock(reviewingRequest, item.itemId);
      const itmObj = items.find((i) => i.id === item.itemId);
      const label = itmObj ? `${itmObj.itemCode} (${itmObj.itemName})` : item.itemId;
      if (avail <= 0) {
        violations.push(`${label} is Out of Stock (0 available)`);
      } else if (qty > avail) {
        violations.push(`${label}: entered ${formatNumber(qty)} exceeds available ${formatNumber(avail)} ${itmObj?.unit || ''}`);
      } else if (itmObj && isSerializedAssetItem(itmObj)) {
        if (!Number.isInteger(qty)) {
          violations.push(`${label}: serialized item quantity must be a whole number`);
        } else {
          const pickedCount = (item.serialNumbers || []).length;
          if (pickedCount !== qty) {
            violations.push(
              `${label}: select exact ${qty} Serial Number(s) to dispatch (${pickedCount} selected)`
            );
          }
        }
      }
    }

    if (violations.length > 0) {
      setApprovalError(
        `Dispatch Blocked — ${violations.join(' · ')}.`
      );
      return;
    }

    const hasIssuedItem = normalizedApproval.some((item) => !item.willNotIssue && item.approvedQty > 0);
    if (!hasIssuedItem) {
      setApprovalError(
        'Cannot approve with 0 dispatchable units. Approve at least one in-stock item or click "Reject Entire Request".'
      );
      return;
    }

    reqActionLockRef.current = true;
    setIsSubmittingReqAction(true);
    try {
      approveStockRequest(reviewingRequest.id, normalizedApproval, approvalNotes.trim());
      setReviewingRequest(null);
    } catch (err) {
      setApprovalError(
        err instanceof Error ? err.message : 'Unable to approve request due to real-time stock validation.'
      );
    } finally {
      reqActionLockRef.current = false;
      setIsSubmittingReqAction(false);
    }
  };

  // Toggle an item between idle "Will Not Issue" (keeps row in Request Note at 0) and active/restored
  const handleToggleWillNotIssue = (itemId: string) => {
    if (!reviewingRequest) return;
    setApprovalError('');
    const origRow = reviewingRequest.items.find((i) => i.itemId === itemId);
    const fallbackQty = origRow ? origRow.requestedQty : 1;
    const avail = getRequestSourceAvailableStock(reviewingRequest, itemId);

    const existing = approvalItems.find((a) => a.itemId === itemId);
    if (existing?.willNotIssue && avail <= 0) {
      const itmObj = items.find((i) => i.id === itemId);
      setApprovalError(
        `Out of Stock – Cannot Dispatch: "${itmObj?.itemName || itemId}" has 0 available at the supplying warehouse.`
      );
      return;
    }

    setApprovalItems((prev) =>
      prev.map((item) => {
        if (item.itemId !== itemId) return item;
        if (!item.willNotIssue) {
          const currentNum = Number(item.approvedQty || 0);
          return {
            ...item,
            previousApprovedQty: currentNum > 0 ? currentNum : (item.previousApprovedQty || fallbackQty),
            approvedQty: 0,
            willNotIssue: true,
            serialNumbers: [],
          };
        }
        const desiredQty =
          item.previousApprovedQty && item.previousApprovedQty > 0
            ? item.previousApprovedQty
            : fallbackQty;
        const safeRestored = Math.max(0, Math.min(desiredQty, avail));
        return {
          ...item,
          approvedQty: safeRestored,
          willNotIssue: safeRestored <= 0,
          serialNumbers: (item.serialNumbers || []).slice(0, Math.floor(safeRestored)),
        };
      })
    );
  };

  // Single source of truth helper (delegates directly to StockContext real-time stock engine)
  const getRequestItemAvailableBalance = (req: StockTransferRequest, itemId: string): number => {
    return getRequestSourceAvailableStock(req, itemId);
  };

  // 1-Click: Send only available stock (caps approvedQty to exact real-time balance, short-closes remainder, locks 0-stock items)
  const handleSetAllToAvailable = () => {
    if (!reviewingRequest) return;
    setApprovalError('');
    setApprovalItems((prev) =>
      prev.map((item) => {
        const avail = getRequestSourceAvailableStock(reviewingRequest, item.itemId);
        const originalReq = reviewingRequest.items.find((r) => r.itemId === item.itemId);
        const reqQty = originalReq ? originalReq.requestedQty : Number(item.approvedQty || 0);
        const capped = Math.max(0, Math.min(reqQty, avail));
        return {
          ...item,
          approvedQty: capped,
          willNotIssue: capped <= 0,
          previousApprovedQty: capped > 0 ? capped : 0,
          serialNumbers: (item.serialNumbers || []).slice(0, Math.floor(capped)),
        };
      })
    );
  };

  // 1-Click: Put all 0-stock items into idle "Will Not Issue" state without removing them from Request Note
  const handleMarkOutOfStockWillNotIssue = () => {
    if (!reviewingRequest) return;
    setApprovalError('');
    setApprovalItems((prev) =>
      prev.map((item) => {
        const avail = getRequestSourceAvailableStock(reviewingRequest, item.itemId);
        if (avail > 0) return item;
        return {
          ...item,
          previousApprovedQty: 0,
          approvedQty: 0,
          willNotIssue: true,
          serialNumbers: [],
        };
      })
    );
  };

  const handleExecuteReject = () => {
    if (!reviewingRequest) return;
    if (!canUserApproveStockRequest(currentUser, reviewingRequest, activeSites)) {
      setApprovalError('Permission Denied: You are not authorized to reject this stock request.');
      return;
    }
    const srcSite = reviewingRequest.sourceSiteId ? sites.find((s) => s.id === reviewingRequest.sourceSiteId) : undefined;
    const defaultRejectMsg =
      srcSite && !srcSite.isMainWarehouse ? `Rejected by Parent Branch (${srcSite.name})` : 'Rejected by Central Logistics';
    try {
      rejectStockRequest(reviewingRequest.id, rejectionReason.trim() || defaultRejectMsg);
      setReviewingRequest(null);
      setShowRejectInline(false);
      setRejectionReason('');
    } catch (err) {
      setApprovalError(err instanceof Error ? err.message : 'Unable to reject stock request.');
    }
  };

  // Direct Accept Handler (only issues positive approved items; unissued rows stay at 0)
  const handleDirectAccept = (req: StockTransferRequest) => {
    if (reqActionLockRef.current || isSubmittingReqAction) return;
    const fullApprovedItems = req.items.map((r) => {
      const isNotIssued = Boolean(r.willNotIssue) || (r.approvedQty !== undefined && Number(r.approvedQty) <= 0);
      return {
        itemId: r.itemId,
        receivedQty: isNotIssued ? 0 : (r.approvedQty ?? r.requestedQty),
        ...(r.serialNumbers && r.serialNumbers.length > 0
          ? { receivedSerialNumbers: isNotIssued ? [] : [...r.serialNumbers] }
          : {}),
      };
    });
    reqActionLockRef.current = true;
    setIsSubmittingReqAction(true);
    try {
      acceptStockRequest(req.id, fullApprovedItems, 'Directly accepted full dispatched quantity.');
    } catch (err) {
      setAcceptanceError(err instanceof Error ? err.message : 'Unable to accept shipment.');
    } finally {
      reqActionLockRef.current = false;
      setIsSubmittingReqAction(false);
    }
  };

  // Open Edit Received Amount & Accept Dialog (excludes "Will Not Issue" items from physical gate count)
  const handleOpenEditAcceptModal = (req: StockTransferRequest) => {
    setAcceptingRequest(req);
    setReceivedItems(
      req.items.map((r) => {
        const isNotIssued = Boolean(r.willNotIssue) || (r.approvedQty !== undefined && Number(r.approvedQty) <= 0);
        return {
          itemId: r.itemId,
          receivedQty: isNotIssued ? 0 : (r.receivedQty ?? (r.approvedQty ?? r.requestedQty)),
          receivedSerialNumbers: isNotIssued ? [] : r.serialNumbers ? [...r.serialNumbers] : [],
        };
      })
    );
    setAcceptanceNotes('');
    setAcceptanceError('');
  };

  const handleConfirmAcceptance = () => {
    if (!acceptingRequest || reqActionLockRef.current || isSubmittingReqAction) return;
    setAcceptanceError('');

    const normalizedReceived: Array<{
      itemId: string;
      receivedQty: number;
      receivedSerialNumbers?: string[];
    }> = [];
    for (const origRow of acceptingRequest.items) {
      const isNotIssued =
        Boolean(origRow.willNotIssue) || (origRow.approvedQty !== undefined && Number(origRow.approvedQty) <= 0);
      if (isNotIssued) {
        normalizedReceived.push({ itemId: origRow.itemId, receivedQty: 0, receivedSerialNumbers: [] });
        continue;
      }
      const dispatchedQty = Math.max(0, Number(origRow.approvedQty ?? origRow.requestedQty) || 0);
      const match = receivedItems.find((item) => item.itemId === origRow.itemId);
      const rawRecv = Number(match?.receivedQty ?? 0);
      const itmObj = items.find((i) => i.id === origRow.itemId);

      if (!Number.isFinite(rawRecv) || rawRecv < 0) {
        setAcceptanceError(`Invalid received quantity for "${itmObj?.itemName || origRow.itemId}".`);
        return;
      }
      if (rawRecv > dispatchedQty) {
        setAcceptanceError(
          `Blocked: "${itmObj?.itemName || origRow.itemId}" received quantity (${formatNumber(rawRecv)}) cannot exceed dispatched quantity (${formatNumber(dispatchedQty)}).`
        );
        return;
      }
      const dispatchedSerials = origRow.serialNumbers || [];
      let receivedSerialNumbers: string[] | undefined = undefined;
      if (dispatchedSerials.length > 0) {
        if (!Number.isInteger(rawRecv)) {
          setAcceptanceError(
            `"${itmObj?.itemName || origRow.itemId}" is serialized — received quantity must be a whole number.`
          );
          return;
        }
        if (rawRecv === 0) {
          receivedSerialNumbers = [];
        } else if (rawRecv === dispatchedSerials.length) {
          receivedSerialNumbers = [...dispatchedSerials];
        } else {
          const picked = (match?.receivedSerialNumbers || [])
            .map((s) => s.trim().toUpperCase())
            .filter((sn) => dispatchedSerials.some((d) => d.toUpperCase() === sn));
          if (picked.length !== rawRecv) {
            setAcceptanceError(
              `"${itmObj?.itemName || origRow.itemId}": Select the exact ${rawRecv} Serial Number(s) that physically arrived (${picked.length} selected).`
            );
            return;
          }
          receivedSerialNumbers = picked;
        }
      }
      normalizedReceived.push({
        itemId: origRow.itemId,
        receivedQty: rawRecv,
        ...(receivedSerialNumbers !== undefined ? { receivedSerialNumbers } : {}),
      });
    }

    reqActionLockRef.current = true;
    setIsSubmittingReqAction(true);
    try {
      acceptStockRequest(
        acceptingRequest.id,
        normalizedReceived,
        acceptanceNotes.trim() || 'Received with verification notes.'
      );
      setAcceptingRequest(null);
      setAcceptanceError('');
    } catch (err) {
      setAcceptanceError(err instanceof Error ? err.message : 'Unable to accept shipment.');
    } finally {
      reqActionLockRef.current = false;
      setIsSubmittingReqAction(false);
    }
  };

  // Filter requests based on user role, assigned site(s) (both requesting site & parent source branch), branch filter, request category, and search query
  const visibleRequests = stockRequests.filter((req) => {
    if (isCentralAdmin) {
      if (
        selectedBranchFilter !== 'all' &&
        req.siteId !== selectedBranchFilter &&
        req.sourceSiteId !== selectedBranchFilter
      ) {
        return false;
      }
    } else {
      const hasDestAccess = userHasSiteAccess(currentUser, req.siteId, activeSites);
      const hasSourceAccess = Boolean(
        req.sourceSiteId && userHasSiteAccess(currentUser, req.sourceSiteId, activeSites)
      );
      if (!hasDestAccess && !hasSourceAccess) return false;
      if (
        selectedBranchFilter !== 'all' &&
        req.siteId !== selectedBranchFilter &&
        req.sourceSiteId !== selectedBranchFilter
      ) {
        return false;
      }
    }

    if (requestTypeFilter === 'foc' && req.requestCategory !== 'foc') return false;
    if (requestTypeFilter === 'normal' && req.requestCategory === 'foc') return false;

    if (tableSearchQuery.trim()) {
      const q = tableSearchQuery.toLowerCase().trim();
      const site = sites.find((s) => s.id === req.siteId);
      const matchesMeta =
        req.requestNoteNumber.toLowerCase().includes(q) ||
        (site && site.name.toLowerCase().includes(q)) ||
        (req.purpose && req.purpose.toLowerCase().includes(q)) ||
        (req.focProjectName && req.focProjectName.toLowerCase().includes(q)) ||
        (req.focProjectCode && req.focProjectCode.toLowerCase().includes(q)) ||
        (req.focClientName && req.focClientName.toLowerCase().includes(q)) ||
        (req.requestedBy && req.requestedBy.toLowerCase().includes(q)) ||
        req.priority.toLowerCase().includes(q) ||
        req.status.toLowerCase().includes(q);

      if (matchesMeta) return true;

      const matchesItem = req.items.some((row) => {
        const itm = items.find((i) => i.id === row.itemId);
        if (!itm) return false;
        return (
          itm.itemCode.toLowerCase().includes(q) ||
          itm.itemName.toLowerCase().includes(q) ||
          itm.category.toLowerCase().includes(q) ||
          (isMachineryItem(itm) && (q === 'machinery' || q === 'machine' || q === 'equipment'))
        );
      });
      return matchesItem;
    }

    return true;
  });

  const displayedRequests = visibleRequests.filter((req) => {
    if (statusFilter === 'pending') return req.status === 'Pending Approval';
    if (statusFilter === 'in-transit') return req.status === 'Approved / In-Transit';
    if (statusFilter === 'accepted') return req.status === 'Accepted';
    if (statusFilter === 'rejected') return req.status === 'Rejected';
    return true;
  });

  const requestsPagination = usePagination(
    displayedRequests,
    DEFAULT_PAGE_SIZE,
    `${statusFilter}|${requestTypeFilter}|${selectedBranchFilter}|${tableSearchQuery}`
  );
  const focMaterialsPagination = usePagination(
    filteredClientFocMaterials,
    DEFAULT_PAGE_SIZE,
    `${selectedBranchFilter}|${tableSearchQuery}`
  );

  return (
    <div className="space-y-6">
      {/* Header bar */}
      <div className="relative bg-gradient-to-r from-slate-900 via-emerald-950 to-slate-900 text-white rounded-2xl p-6 sm:p-7 border border-slate-800 shadow-sm overflow-hidden">
        <div className="absolute top-0 right-0 -mt-8 -mr-8 w-64 h-64 rounded-full bg-emerald-500/10 blur-3xl pointer-events-none" />
        <div className="absolute bottom-0 left-1/3 -mb-8 w-64 h-64 rounded-full bg-indigo-500/10 blur-3xl pointer-events-none" />

        <div className="relative z-10 flex flex-col 2xl:flex-row items-start 2xl:items-center justify-between gap-5">
          <div className="space-y-1.5 min-w-0 max-w-2xl">
            <div className="inline-flex flex-wrap items-center gap-x-2 gap-y-0.5 px-3 py-1 rounded-full bg-emerald-500/15 text-emerald-300 border border-emerald-500/30 text-[11px] font-bold tracking-wider uppercase max-w-full">
              <span>Inter-Branch Requisitions</span>
              <span aria-hidden="true" className="text-emerald-400/50">·</span>
              <span className="text-emerald-200">Official Material Transfer Workflow</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight">
              Request Stock to Site & Request Notes
            </h1>
            <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
              Site Admins requisition required materials from the Main Warehouse. Central Logistics approves quantities, generates the official Request Note, and sites verify/accept incoming shipments.
            </p>
          </div>

          <div className="split-pill-toolbar 2xl:w-auto 2xl:justify-end">
            <SplitActionButton
              tone="emerald"
              icon={Plus}
              onClick={() => {
                const targetSite = isSingleSiteLocked ? defaultSite : '';
                setFormSiteId(targetSite);
                setFormError('');
                setSelectedFocProjectId('');
                setPurpose('');
                const sortedMat = sortItemsForRequestingSite(activeMaterialItems, targetSite);
                if (sortedMat[0]) {
                  setRows([{ itemId: sortedMat[0].id, requestedQty: 50 }]);
                }
                setShowSubmitModal(true);
              }}
            >
              New Stock Requirement Form
            </SplitActionButton>
          </div>
        </div>
      </div>

      {/* Main View Tabs: Requisitions vs Client FOC Materials */}
      <div className="flex flex-wrap items-center gap-2.5 border-b border-slate-200 pt-1 pb-3">
        <RibbonButton
          tone="emerald"
          icon={ArrowRightLeft}
          active={activeViewTab === 'requests'}
          badge={stockRequests.length}
          onClick={() => setActiveViewTab('requests')}
        >
          Stock Transfer Requisitions
        </RibbonButton>
        <RibbonButton
          tone="indigo"
          icon={Gift}
          active={activeViewTab === 'foc-materials'}
          badge={clientFreeIssues?.filter((e) => !e.isDeleted).length || 0}
          onClick={() => setActiveViewTab('foc-materials')}
        >
          Client FOC Materials
        </RibbonButton>
      </div>

      {activeViewTab === 'foc-materials' && (
        <div className="space-y-4">
          <div className="bg-indigo-50 border border-indigo-200 rounded-xl p-4 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-indigo-600 text-white flex items-center justify-center font-bold text-lg shrink-0">
                🎁
              </div>
              <div>
                <h3 className="font-bold text-sm text-indigo-950">
                  Client Free-Issue (FOC) Materials Shipments
                </h3>
                <p className="text-xs text-indigo-800">
                  Client-supplied materials registered for branch sites. Maintained completely separate from standard warehouse inventory transfer requisitions.
                </p>
              </div>
            </div>
            <span className="px-3 py-1 bg-white text-indigo-900 border border-indigo-300 rounded-lg text-xs font-bold font-mono">
              {filteredClientFocMaterials.length} Shipment(s)
            </span>
          </div>

          {filteredClientFocMaterials.length === 0 ? (
            <div className="bg-white rounded-xl border border-slate-200 p-12 text-center">
              <div className="w-12 h-12 rounded-2xl bg-indigo-50 text-indigo-600 border border-indigo-200 flex items-center justify-center mx-auto mb-3 text-xl">
                🎁
              </div>
              <h3 className="text-sm font-bold text-slate-900">
                No Client FOC Materials Found
              </h3>
              <p className="text-xs text-slate-500 mt-1 max-w-md mx-auto">
                No client free-issue material entries match your branch filter. Register FOC shipments from Main Stock &gt; Client FOC Materials.
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              {focMaterialsPagination.paginatedItems.map((foc: ClientFreeIssueEntry) => (
                <div key={foc.id} className="bg-white border border-slate-200 rounded-xl p-5 shadow-xs space-y-3">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-100 pb-3">
                    <div className="flex items-center gap-2">
                      <span className="font-mono font-bold text-xs bg-indigo-900 text-white px-2.5 py-1 rounded">
                        {foc.voucherNumber}
                      </span>
                      <span className="text-xs font-bold text-slate-900">
                        Client: <span className="text-indigo-700">{foc.clientName}</span>
                      </span>
                      <span aria-hidden="true" className="text-slate-300">·</span>
                      <span className="text-xs text-slate-600">Project: {foc.projectName}</span>
                      <span aria-hidden="true" className="text-slate-300">·</span>
                      <span className="text-xs font-semibold text-indigo-800 bg-indigo-50 px-2 py-0.5 rounded border border-indigo-200">
                        Site / Location: {foc.storageLocation}
                      </span>
                    </div>
                    <span className="text-xs text-slate-500 font-mono">
                      {formatDateTime(foc.receivedDate || foc.createdAt)}
                    </span>
                  </div>

                  <div className="border border-slate-200 rounded-lg overflow-hidden bg-slate-50/50">
                    <table className="w-full text-sm text-left">
                      <thead className="bg-slate-100 text-slate-700 font-bold border-b border-slate-200 text-xs uppercase tracking-wider">
                        <tr>
                          <th className="py-3 px-3.5">Item Code</th>
                          <th className="py-3 px-3.5">Material Description</th>
                          <th className="py-3 px-3.5 text-center">Unit</th>
                          <th className="py-3 px-3.5 text-right">FOC Received Qty</th>
                          <th className="py-3 px-3.5 text-right">Dispatched to Sites</th>
                          <th className="py-3 px-3.5 text-right">Central Pool Bal</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {foc.items.map((row: ClientFreeIssueItemRow, idx: number) => {
                          const itm = items.find((i) => i.id === row.itemId);
                          const bal = getClientFreeStockBalance(foc.projectId, row.itemId);
                          return (
                            <tr key={idx} className="bg-white hover:bg-slate-50/80">
                              <td className="py-3 px-3.5 font-mono font-bold text-slate-900 whitespace-nowrap">
                                {itm?.itemCode || 'ITEM'}
                              </td>
                              <td className="py-3 px-3.5 font-bold text-slate-900">
                                <div>{itm?.itemName || 'Material Item'}</div>
                                {(bal.clientName || foc.clientName) && (
                                  <div className="mt-1">
                                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-purple-100 text-purple-900 border border-purple-300 text-[11px] font-extrabold">
                                      🎁 Client: {bal.clientName || foc.clientName}
                                    </span>
                                  </div>
                                )}
                              </td>
                              <td className="py-3 px-3.5 text-center font-medium text-slate-600">{itm?.unit || 'units'}</td>
                              <td className="py-3 px-3.5 text-right font-mono font-bold text-indigo-700">
                                {formatNumber(row.quantity)} {itm?.unit}
                              </td>
                              <td className="py-3 px-3.5 text-right font-mono font-bold text-sky-700">
                                {bal.dispatchedToSites > 0 ? `-${formatNumber(bal.dispatchedToSites)}` : '0'} {itm?.unit}
                              </td>
                              <td className="py-3 px-3.5 text-right font-mono font-extrabold text-emerald-700">
                                <div>{formatNumber(bal.centralWarehouseAvailable)} {itm?.unit}</div>
                                {(bal.clientName || foc.clientName) && (
                                  <div className="text-[10px] font-sans font-bold text-indigo-700">
                                    Client: {bal.clientName || foc.clientName}
                                  </div>
                                )}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>

                  {foc.notes && (
                    <div className="text-xs text-slate-500 italic">
                      Notes: &ldquo;{foc.notes}&rdquo;
                    </div>
                  )}
                </div>
              ))}
              <TablePaginationBar
                currentPage={focMaterialsPagination.currentPage}
                totalPages={focMaterialsPagination.totalPages}
                totalItems={focMaterialsPagination.totalItems}
                startIndex={focMaterialsPagination.startIndex}
                endIndex={focMaterialsPagination.endIndex}
                pageSize={focMaterialsPagination.pageSize}
                onPageChange={focMaterialsPagination.setCurrentPage}
                onPageSizeChange={focMaterialsPagination.setPageSize}
                itemLabel="FOC shipments"
                className="rounded-xl border border-slate-200"
              />
            </div>
          )}
        </div>
      )}

      {activeViewTab === 'requests' && (
        <div className="space-y-6">
          {/* Workflow Tabs: Clearly Separated Status Queue + Type & Branch Filters */}
      <div className="bg-white rounded-2xl border border-slate-200/90 shadow-xs overflow-hidden">
        {/* Row 1: Requisition Status Queue */}
        <div className="px-4 py-2.5 bg-slate-50/90 border-b border-slate-200/80 flex flex-wrap items-center gap-2">
          <span className="text-[10px] font-extrabold uppercase tracking-wider text-slate-400 w-12 shrink-0">
            Status
          </span>
          <span className="hidden sm:block h-4 w-px bg-slate-200 mr-1" aria-hidden="true" />

          <div className="flex flex-wrap items-center gap-2">
            <RibbonButton
              size="sm"
              tone="theme"
              icon={Layers}
              active={statusFilter === 'all'}
              badge={visibleRequests.length}
              onClick={() => setStatusFilter('all')}
            >
              All
            </RibbonButton>

            <RibbonButton
              size="sm"
              tone="amber"
              icon={Clock}
              active={statusFilter === 'pending'}
              badge={visibleRequests.filter((r) => r.status === 'Pending Approval').length}
              onClick={() => setStatusFilter('pending')}
            >
              Pending
            </RibbonButton>

            <RibbonButton
              size="sm"
              tone="sky"
              icon={ArrowRightLeft}
              active={statusFilter === 'in-transit'}
              badge={visibleRequests.filter((r) => r.status === 'Approved / In-Transit').length}
              onClick={() => setStatusFilter('in-transit')}
            >
              In-Transit
            </RibbonButton>

            <RibbonButton
              size="sm"
              tone="emerald"
              icon={CheckCircle}
              active={statusFilter === 'accepted'}
              badge={visibleRequests.filter((r) => r.status === 'Accepted').length}
              onClick={() => setStatusFilter('accepted')}
            >
              Accepted
            </RibbonButton>

            <RibbonButton
              size="sm"
              tone="rose"
              icon={AlertTriangle}
              active={statusFilter === 'rejected'}
              badge={visibleRequests.filter((r) => r.status === 'Rejected').length}
              onClick={() => setStatusFilter('rejected')}
            >
              Rejected
            </RibbonButton>
          </div>
        </div>

        {/* Row 2: Request Category Filter (Left) + Branch Filter (Right) */}
        <div className="px-4 py-2.5 bg-white flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-[10px] font-extrabold uppercase tracking-wider text-slate-400 w-12 shrink-0">
              Type
            </span>
            <span className="hidden sm:block h-4 w-px bg-slate-200 mr-1" aria-hidden="true" />
            <RibbonButton
              size="sm"
              tone="theme"
              icon={Layers}
              active={requestTypeFilter === 'all'}
              onClick={() => setRequestTypeFilter('all')}
            >
              All
            </RibbonButton>
            <RibbonButton
              size="sm"
              tone="emerald"
              icon={Package}
              active={requestTypeFilter === 'normal'}
              onClick={() => setRequestTypeFilter('normal')}
            >
              Normal
            </RibbonButton>
            <RibbonButton
              size="sm"
              tone="indigo"
              icon={Gift}
              active={requestTypeFilter === 'foc'}
              onClick={() => setRequestTypeFilter('foc')}
            >
              Client FOC
            </RibbonButton>
          </div>

          {/* Central Admin Branch Filter */}
          {isCentralAdmin && (
            <div className="h-9.5 flex items-center gap-2 bg-slate-50 hover:bg-white border border-slate-300/90 rounded-xl px-3 text-xs text-slate-700 shadow-2xs transition-colors">
              <Building className="w-3.5 h-3.5 text-slate-500 shrink-0" />
              <span className="font-semibold text-slate-600">Branch:</span>
              <select
                value={selectedBranchFilter}
                onChange={(e) => setSelectedBranchFilter(e.target.value)}
                className="bg-transparent text-slate-900 font-bold focus:outline-none cursor-pointer"
              >
                <option value="all">All Branches ({stockRequests.length} total)</option>
                {branchSites.map((b) => {
                  const count = stockRequests.filter((r) => r.siteId === b.id || r.sourceSiteId === b.id).length;
                  return (
                    <option key={b.id} value={b.id}>
                      {formatSiteHierarchyLabel(b, activeSites)} ({count})
                    </option>
                  );
                })}
              </select>
            </div>
          )}
        </div>
      </div>

      {/* Active Notifications Banner if any request is Approved / Dispatched */}
      {stockRequests.some((r) => r.status === 'Approved / In-Transit') && (
        <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-4 flex items-start gap-3">
          <CheckCircle className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
          <div className="text-xs text-emerald-950 flex-1">
            <strong className="text-sm font-bold block mb-0.5">
              Approved Shipments Allocated to Site Branches (Deducted from Central Stock)
            </strong>
            Approved quantities have already been <strong>deducted from Main Stock / Client FOC Central Pool</strong> and are <strong>live in Site Branch Stock</strong>. Destination Site Admins can click <strong>&quot;Mark Received&quot;</strong> or <strong>&quot;Count &amp; Receive&quot;</strong> to log final physical verification.
          </div>
        </div>
      )}

      {/* Requests Table */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
        <div className="p-4 border-b border-slate-200 flex flex-col md:flex-row md:items-center justify-between gap-3 bg-slate-50/50">
          <div className="flex items-center gap-2">
            <h2 className="font-semibold text-sm text-slate-900">
              {statusFilter === 'pending'
                ? 'Pending Approval Queue'
                : statusFilter === 'in-transit'
                ? 'Dispatched & In-Transit Shipments'
                : statusFilter === 'accepted'
                ? 'Accepted Transfer Records'
                : statusFilter === 'rejected'
                ? 'Rejected Requisitions'
                : 'All Material Transfer Requisitions'}
            </h2>
            <span className="text-xs text-slate-500 font-mono">
              ({displayedRequests.length} notes)
            </span>
          </div>

          {/* Search Box - 2 inch / mobile friendly */}
          <div className="relative w-full sm:w-80 md:w-96 min-w-[220px]">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              placeholder="Search requisition #, branch, project, item, machinery..."
              value={tableSearchQuery}
              onChange={(e) => setTableSearchQuery(e.target.value)}
              className="w-full pl-8 pr-7 py-1.5 bg-white border border-slate-200 focus:border-slate-900 rounded-lg text-xs font-medium focus:ring-1 focus:ring-slate-900 focus:outline-none transition-colors placeholder:text-slate-400 shadow-2xs"
            />
            {tableSearchQuery && (
              <button
                type="button"
                onClick={() => setTableSearchQuery('')}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 text-xs font-bold cursor-pointer"
              >
                ✕
              </button>
            )}
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-slate-50 text-slate-700 font-bold border-b border-slate-200 text-[11px] uppercase tracking-wider">
              <tr>
                <th className="py-3 px-2 whitespace-nowrap">Request Note #</th>
                <th className="py-3 px-1.5 whitespace-nowrap">Date &amp; Time</th>
                <th className="py-3 px-2 whitespace-nowrap">Site Branch</th>
                <th className="py-3 px-1.5 whitespace-nowrap">Priority</th>
                <th className="py-3 px-2 min-w-[240px]">Items &amp; Material Description Summary</th>
                <th className="py-3 px-2 whitespace-nowrap">Status</th>
                <th className="py-3 px-2 text-right whitespace-nowrap">Workflow Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {displayedRequests.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-slate-400 text-sm">
                    No stock transfer requisitions match this filter.
                  </td>
                </tr>
              ) : (
                requestsPagination.paginatedItems.map((req) => {
                  const site = sites.find((s) => s.id === req.siteId);
                  const isSiteReceiver = isCentralAdmin || userHasSiteAccess(currentUser, req.siteId, activeSites);
                  const dtParts = formatDateTimeParts(req.requestedDate);

                  return (
                    <tr key={req.id} className="hover:bg-slate-50/70 transition-colors">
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
                        <span className="project-code-font text-[12px] px-2.5 py-1 rounded-lg bg-slate-900 text-white font-semibold inline-block">
                          {req.requestNoteNumber}
                        </span>
                        <div className="mt-1.5">
                          {req.requestCategory === 'foc' ? (
                            <span className="inline-flex items-center gap-1.5 text-[11px] font-sans font-semibold text-violet-700">
                              <span className="w-1.5 h-1.5 rounded-full bg-[#9d90c7] shrink-0" />
                              <span>Client FOC</span>
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1.5 text-[11px] font-sans font-medium text-slate-500">
                              <span className="w-1.5 h-1.5 rounded-full bg-slate-300 shrink-0" />
                              <span>Normal Stock</span>
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="py-3 px-1.5 text-slate-700 font-mono text-[11.5px] whitespace-nowrap align-top leading-tight">
                        <div className="font-semibold text-slate-800">{dtParts.date}</div>
                        {dtParts.time && (
                          <div className="text-[10.5px] text-slate-500 mt-0.5">{dtParts.time}</div>
                        )}
                      </td>
                      <td className="py-3 px-2 align-top max-w-[140px]">
                        <div className="font-bold text-slate-900 text-[13px] leading-tight truncate" title={site?.name}>
                          {site && isSubSite(site) ? `↳ ${site.name}` : site?.name}
                        </div>
                        <div className="text-[10.5px] text-sky-700 font-semibold mt-0.5 truncate" title={req.sourceSiteName || 'Main Central Warehouse'}>
                          From: {req.sourceSiteName || 'Main Warehouse'}
                        </div>
                        <div className="text-[11px] text-slate-500 mt-0.5 truncate" title={req.requestedBy}>
                          By: {req.requestedBy}
                        </div>
                      </td>
                      <td className="py-3 px-1.5 whitespace-nowrap align-top">
                        <span
                          className={`inline-block px-2 py-0.5 rounded text-[11px] font-bold ${
                            req.priority === 'Emergency'
                              ? 'bg-red-100 text-red-800 border border-red-300'
                              : req.priority === 'Urgent'
                              ? 'bg-amber-100 text-amber-800 border border-amber-300'
                              : 'bg-slate-100 text-slate-700'
                          }`}
                        >
                          {req.priority}
                        </span>
                      </td>
                      <td className="py-3 px-2 align-top">
                        {req.requestCategory === 'foc' && (req.focProjectName || req.focProjectCode || req.focClientName) && (
                          <div className="mb-2 px-2.5 py-1.5 rounded-xl bg-indigo-50/90 border border-indigo-200/90 text-xs text-indigo-950 shadow-2xs">
                            <div className="flex items-center gap-1.5 flex-wrap font-bold">
                              <span className="px-1.5 py-0.5 rounded-md bg-indigo-700 text-white text-[10px] uppercase tracking-wider shrink-0">
                                {req.focProjectScope === 'main' ? '🏢 Main Project' : '📄 Individual Project'}
                              </span>
                              {req.focProjectCode && <span className="font-mono text-indigo-800">{req.focProjectCode}</span>}
                              {req.focProjectCode && req.focProjectName && <span className="text-indigo-400">·</span>}
                              {req.focProjectName && <span className="truncate">{req.focProjectName}</span>}
                            </div>
                            {(() => {
                              const resolvedClient =
                                req.focClientName ||
                                (req.focProjectId
                                  ? projects.find((p) => p.id === req.focProjectId)?.customerName || ''
                                  : '');
                              if (!resolvedClient) return null;
                              return (
                                <div className="mt-1">
                                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-purple-100 text-purple-900 border border-purple-300 text-[11px] font-extrabold">
                                    🎁 Client: {resolvedClient}
                                  </span>
                                </div>
                              );
                            })()}
                          </div>
                        )}

                        {/* Clean ERP-style Aligned Line-Item Breakdown */}
                        <div className="rounded-xl border border-slate-200/90 bg-white overflow-hidden shadow-2xs">
                          <div className="grid grid-cols-[minmax(0,1fr)_136px] items-center gap-1.5 px-2.5 py-1.5 bg-slate-50/95 border-b border-slate-200/80 text-[10px] font-extrabold uppercase tracking-wider text-slate-500">
                            <span className="truncate">
                              Item Description ({req.items.length} {req.items.length === 1 ? 'Item' : 'Items'})
                            </span>
                            <div className="grid grid-cols-3 gap-1 text-right">
                              <span>Req</span>
                              <span className="text-sky-700">Apprv</span>
                              <span className="text-emerald-700">Recv</span>
                            </div>
                          </div>

                          <div className="divide-y divide-slate-100">
                            {req.items.map((row, idx) => {
                              const itm = items.find((i) => i.id === row.itemId);
                              const isMach = itm ? isMachineryItem(itm) : false;
                              const isNotIssued =
                                (req.status === 'Approved / In-Transit' || req.status === 'Accepted') &&
                                (Boolean(row.willNotIssue) || row.approvedQty === 0);
                              const isPartialRecv =
                                !isNotIssued &&
                                row.receivedQty !== undefined &&
                                row.approvedQty !== undefined &&
                                row.receivedQty < row.approvedQty;

                              return (
                                <div
                                  key={row.itemId}
                                  className={`grid grid-cols-[minmax(0,1fr)_136px] items-center gap-1.5 px-2.5 py-1.5 transition-colors ${
                                    isNotIssued ? 'bg-slate-50/80 opacity-80' : 'hover:bg-slate-50/70'
                                  }`}
                                >
                                  {/* Left: Clean Item Name + Code / Type Subtitle */}
                                  <div className="min-w-0">
                                    <div className="flex items-center gap-1.5 min-w-0">
                                      <span className="text-[10px] font-bold text-slate-400 font-mono tabular-nums shrink-0">
                                        {idx + 1}.
                                      </span>
                                      <span
                                        className={`font-bold text-xs leading-snug truncate ${
                                          isNotIssued ? 'text-slate-500' : 'text-slate-900'
                                        }`}
                                        title={itm?.itemName || 'Material Item'}
                                      >
                                        {itm?.itemName || 'Material Item'}
                                      </span>
                                    </div>
                                    <div className="flex items-center gap-1 mt-0.5 pl-4 flex-wrap">
                                      <span className="font-mono font-bold text-[10px] text-slate-600 bg-slate-100 px-1.5 py-0.5 rounded border border-slate-200/80">
                                        {itm?.itemCode || 'ITEM'}
                                      </span>
                                      {isMach ? (
                                        <span className="text-[10px] font-bold text-amber-700 bg-amber-50 px-1.5 py-0.5 rounded border border-amber-200/80">
                                          Machinery
                                        </span>
                                      ) : (
                                        <span className="text-[10px] font-bold text-emerald-700 bg-emerald-50/80 px-1.5 py-0.5 rounded border border-emerald-200/70">
                                          Material
                                        </span>
                                      )}
                                      {itm?.unit && (
                                        <span className="text-[10px] font-semibold text-slate-400">
                                          Unit: {itm.unit}
                                        </span>
                                      )}
                                      {isNotIssued && (
                                        <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded border ${
                                          row.shortfallStatus === 'out-of-stock'
                                            ? 'text-rose-800 bg-rose-50 border-rose-200'
                                            : 'text-amber-800 bg-amber-50 border-amber-200'
                                        }`}>
                                          {row.shortfallStatus === 'out-of-stock' ? 'Out of Stock · 0 Sent' : 'Will Not Issue'}
                                        </span>
                                      )}
                                      {!isNotIssued &&
                                        (req.status === 'Approved / In-Transit' || req.status === 'Accepted') &&
                                        row.approvedQty !== undefined &&
                                        row.approvedQty < row.requestedQty && (
                                          <span className="text-[10px] font-bold text-amber-900 bg-amber-50 px-1.5 py-0.5 rounded border border-amber-200">
                                            Short-Closed: -{formatNumber(row.shortClosedQty ?? (row.requestedQty - row.approvedQty))}
                                          </span>
                                        )}
                                    </div>
                                  </div>

                                  {/* Right: Fixed Aligned Qty Columns (Req / Apprv / Recv) */}
                                  <div className="grid grid-cols-3 gap-1 items-center text-right font-mono tabular-nums text-[11.5px] shrink-0">
                                    <span className="font-extrabold text-slate-900 bg-slate-100/90 px-1 py-0.5 rounded border border-slate-200/80 truncate">
                                      {formatNumber(row.requestedQty)}
                                    </span>
                                    <span
                                      className={`px-1 py-0.5 rounded font-bold truncate ${
                                        isNotIssued
                                          ? 'bg-slate-100 text-slate-500 border border-slate-200'
                                          : row.approvedQty !== undefined
                                          ? 'bg-sky-50 text-sky-900 border border-sky-200/80'
                                          : 'text-slate-300 font-normal'
                                      }`}
                                      title={isNotIssued ? 'Marked Will Not Issue (kept on Request Note)' : undefined}
                                    >
                                      {row.approvedQty !== undefined ? formatNumber(row.approvedQty) : '—'}
                                    </span>
                                    <span
                                      className={`px-1 py-0.5 rounded font-extrabold truncate ${
                                        isNotIssued
                                          ? 'bg-slate-100 text-slate-400 border border-slate-200 font-semibold'
                                          : row.receivedQty !== undefined
                                          ? isPartialRecv
                                            ? 'bg-amber-50 text-amber-800 border border-amber-200'
                                            : 'bg-emerald-50 text-emerald-800 border border-emerald-200/90'
                                          : 'text-slate-300 font-normal'
                                      }`}
                                    >
                                      {row.receivedQty !== undefined ? formatNumber(row.receivedQty) : '—'}
                                    </span>
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        </div>

                        {req.purpose && (
                          <div className="mt-1.5 px-2.5 py-1 rounded-lg bg-slate-50/90 border border-slate-200/70 text-[11px] text-slate-600 flex items-baseline gap-1.5">
                            <span className="font-extrabold uppercase tracking-wider text-[9.5px] text-slate-400 shrink-0">
                              Purpose:
                            </span>
                            <span className="truncate" title={req.purpose}>
                              {req.purpose}
                            </span>
                          </div>
                        )}
                      </td>
                      <td className="py-3 px-2 whitespace-nowrap align-top">
                        <div className="flex flex-col items-start gap-1">
                          <span
                            className={`inline-flex items-center gap-1 px-2 py-1 rounded-md text-[11.5px] font-bold ${
                              req.status === 'Accepted'
                                ? 'bg-emerald-100 text-emerald-800 border border-emerald-300'
                                : req.status === 'Approved / In-Transit'
                                ? 'bg-blue-100 text-blue-800 border border-blue-300'
                                : req.status === 'Pending Approval'
                                ? 'bg-amber-100 text-amber-800 border border-amber-300'
                                : 'bg-slate-100 text-slate-600'
                            }`}
                          >
                            {req.status === 'Accepted' && <CheckCircle className="w-3.5 h-3.5 text-emerald-600" />}
                            {req.status === 'Approved / In-Transit' && <Clock className="w-3.5 h-3.5 text-blue-600" />}
                            <span>{req.status}</span>
                          </span>
                          {req.status === 'Accepted' && req.discrepancyStatus === 'Pending Sender Resolution' && (
                            <span
                              className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-bold bg-amber-100 text-amber-900 border border-amber-400"
                              title="Partial receipt reported. Unreceived stock remains deducted from sender until physically returned or written off."
                            >
                              <AlertTriangle className="w-3 h-3 text-amber-700" />
                              In-Transit Discrepancy
                            </span>
                          )}
                          {req.status === 'Accepted' && req.discrepancyStatus === 'Resolved - Returned to Stock' && (
                            <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-semibold bg-sky-50 text-sky-800 border border-sky-200">
                              Shortage Returned to Stock
                            </span>
                          )}
                          {req.status === 'Accepted' && req.discrepancyStatus === 'Resolved - Written Off' && (
                            <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-semibold bg-rose-50 text-rose-800 border border-rose-200">
                              Shortage Written Off
                            </span>
                          )}
                        </div>
                      </td>

                      {/* Workflow Actions */}
                      <td className="py-3 px-2 text-right whitespace-nowrap align-top">
                        <div className="flex items-center justify-end gap-1">
                          {/* 1. Print Official Request Note */}
                          <button
                            onClick={() => setSelectedRequestForPrint(req)}
                            className="p-1.5 rounded hover:bg-slate-200 text-slate-600 hover:text-slate-900 transition-colors"
                            title="View / Print Official Request Note"
                          >
                            <Printer className="w-4 h-4" />
                          </button>

                          {/* 2. Strict Approval Guard: Main/Super Admin OR exact Parent Regional Branch Manager */}
                          {req.status === 'Pending Approval' &&
                            (canUserApproveStockRequest(currentUser, req, activeSites) ? (
                              <div className="flex items-center gap-1">
                                <button
                                  onClick={() => handleOpenApproveModal(req)}
                                  className="px-2.5 py-1.5 rounded bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold transition-colors flex items-center gap-1 shadow-2xs cursor-pointer"
                                  title="Set approved quantities to give and issue transfer note"
                                >
                                  <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
                                  <span>Review & Allocate</span>
                                </button>
                                <button
                                  onClick={() => {
                                    handleOpenApproveModal(req);
                                    setShowRejectInline(true);
                                  }}
                                  className="px-2 py-1.5 rounded bg-rose-50 hover:bg-rose-100 border border-rose-200 text-rose-700 text-xs font-bold transition-colors flex items-center gap-1 shadow-2xs cursor-pointer"
                                  title="Reject this requisition request"
                                >
                                  <XCircle className="w-3.5 h-3.5 text-rose-600" />
                                  <span>Reject</span>
                                </button>
                              </div>
                            ) : (
                              <span
                                className="inline-flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-semibold bg-slate-100 text-slate-500 border border-slate-200"
                                title={
                                  site && isSubSite(site)
                                    ? `Restricted: Only Super Admin or Parent Regional Branch (${req.sourceSiteName || getParentSite(site, activeSites)?.name || 'Parent Branch'}) managers can approve this Sub-Site request.`
                                    : 'Restricted: Only Central Main Warehouse Admin / Super Admin can approve this request.'
                                }
                              >
                                <Lock className="w-3 h-3 text-slate-400" />
                                <span>
                                  Awaiting{' '}
                                  {site && isSubSite(site)
                                    ? req.sourceSiteName || getParentSite(site, activeSites)?.name || 'Parent Branch'
                                    : 'Main HQ'}
                                </span>
                              </span>
                            ))}

                          {/* 3. Site Admin Acceptance Actions (Accept directly OR Edit Received Amount) */}
                          {req.status === 'Approved / In-Transit' && isSiteReceiver && (
                            <div className="flex items-center gap-1">
                              <button
                                onClick={() => handleDirectAccept(req)}
                                disabled={isSubmittingReqAction}
                                className="px-2.5 py-1.5 rounded bg-emerald-700 hover:bg-emerald-800 disabled:opacity-50 disabled:cursor-not-allowed text-white text-xs font-bold transition-colors flex items-center gap-1 shadow-2xs"
                                title="Confirm full shipment received into site inventory"
                              >
                                <CheckCircle className="w-3.5 h-3.5" />
                                <span>Mark Received</span>
                              </button>
                              <button
                                onClick={() => handleOpenEditAcceptModal(req)}
                                className="px-2 py-1.5 rounded bg-white hover:bg-slate-100 text-slate-800 text-xs font-semibold border border-slate-300 transition-colors flex items-center gap-1 shadow-2xs"
                                title="Edit Received Amount before accepting (in case of damages or shortage)"
                              >
                                <Edit2 className="w-3 h-3 text-slate-600" />
                                <span>Count & Receive</span>
                              </button>
                            </div>
                          )}

                          {req.status === 'Accepted' &&
                            (req.discrepancyStatus === 'Pending Sender Resolution' ? (
                              canUserApproveStockRequest(currentUser, req, activeSites) ? (
                                <div className="flex flex-wrap items-center justify-end gap-1">
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setDiscrepancyError('');
                                      setDiscrepancyNotes('');
                                      setDiscrepancyActionTarget({
                                        req,
                                        mode: 'Confirmed Return to Stock',
                                      });
                                    }}
                                    className="px-2 py-1 rounded bg-sky-700 hover:bg-sky-800 text-white text-[11px] font-bold transition-colors flex items-center gap-1 cursor-pointer"
                                    title="Confirm short units/serials physically returned to sender stock"
                                  >
                                    <RotateCcw className="w-3 h-3" />
                                    <span>Confirm Return</span>
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setDiscrepancyError('');
                                      setDiscrepancyNotes('');
                                      setDiscrepancyActionTarget({
                                        req,
                                        mode: 'Written Off as Transit Loss/Damage',
                                      });
                                    }}
                                    className="px-2 py-1 rounded bg-rose-600 hover:bg-rose-700 text-white text-[11px] font-bold transition-colors flex items-center gap-1 cursor-pointer"
                                    title="Write off short units/serials as Transit Loss or Damage"
                                  >
                                    <Ban className="w-3 h-3" />
                                    <span>Write Off Loss</span>
                                  </button>
                                </div>
                              ) : (
                                <span className="text-[11px] text-amber-800 font-bold bg-amber-50 border border-amber-300 rounded-md px-2 py-1">
                                  Awaiting Sender Resolution
                                </span>
                              )
                            ) : (
                              <span className="text-[11px] text-emerald-700 font-bold bg-emerald-50 border border-emerald-200/80 rounded-md px-2 py-1">
                                Stock Received
                              </span>
                            ))}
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
          currentPage={requestsPagination.currentPage}
          totalPages={requestsPagination.totalPages}
          totalItems={requestsPagination.totalItems}
          startIndex={requestsPagination.startIndex}
          endIndex={requestsPagination.endIndex}
          pageSize={requestsPagination.pageSize}
          onPageChange={requestsPagination.setCurrentPage}
          onPageSizeChange={requestsPagination.setPageSize}
          itemLabel="requisitions"
        />
      </div>

      {/* CREATE REQUISITION FORM MODAL */}
      {showSubmitModal && (
        <div className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-3 sm:p-5 backdrop-blur-xs overflow-y-auto">
          <div className="bg-white rounded-2xl shadow-2xl max-w-5xl xl:max-w-6xl w-full p-6 sm:p-8 border border-slate-200 my-auto min-h-[620px] max-h-[92vh] overflow-y-auto flex flex-col">
            <div className="flex items-center justify-between border-b border-slate-200 pb-4 mb-4">
              <div className="flex items-center gap-3">
                <div className={`w-10 h-10 rounded-xl text-white flex items-center justify-center shrink-0 shadow-sm ${
                  formRequestCategory === 'foc' ? 'bg-indigo-700' : 'bg-slate-900'
                }`}>
                  <ArrowRightLeft className={`w-5 h-5 ${formRequestCategory === 'foc' ? 'text-indigo-200' : 'text-emerald-400'}`} />
                </div>
                <div>
                  <h3 className="font-bold text-xl text-slate-900">
                    {formParentSite
                      ? `Submit Stock Requirement Form to Parent Branch (${formParentSite.name})`
                      : 'Submit Stock Requirement Form to Main Branch'}
                  </h3>
                  <p className="text-xs sm:text-sm text-slate-500">
                    {formParentSite
                      ? `Sub-Site requisition routed to Parent Regional Site Branch (${formParentSite.name}) for stock allocation`
                      : formRequestCategory === 'foc'
                      ? 'Request Client Free-Issue (FOC) stock from Central Warehouse Pool for an Assigned Main or Individual Project'
                      : 'Official site requisition for standard company-owned construction materials or heavy machinery & equipment'}
                  </p>
                </div>
              </div>
              <button
                onClick={() => setShowSubmitModal(false)}
                className="p-2 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors cursor-pointer"
                title="Close Window"
              >
                ✕
              </button>
            </div>

            {/* 2-TAB REQUISITION SOURCE MODE SWITCHER (Normal Stock Request vs Client Free Stock for Assigned Project Request) */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 mb-5 p-1.5 bg-slate-100/90 border border-slate-200/90 rounded-2xl">
              <button
                type="button"
                onClick={() => handleSwitchFormCategory('normal')}
                className={`flex items-start gap-3.5 p-3.5 rounded-xl text-left transition-all cursor-pointer border ${
                  formRequestCategory === 'normal'
                    ? 'bg-white border-emerald-500/80 shadow-md ring-2 ring-emerald-500/15'
                    : 'bg-transparent border-transparent hover:bg-white/60 text-slate-600'
                }`}
              >
                <div
                  className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 font-bold text-lg ${
                    formRequestCategory === 'normal'
                      ? 'bg-emerald-600 text-white shadow-xs'
                      : 'bg-slate-200 text-slate-600'
                  }`}
                >
                  📦
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between gap-2">
                    <span className={`font-bold text-sm ${formRequestCategory === 'normal' ? 'text-slate-900' : 'text-slate-700'}`}>
                      1. Normal Stock Request
                    </span>
                    {formRequestCategory === 'normal' && (
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-emerald-100 text-emerald-800 border border-emerald-300 uppercase">
                        Active Mode
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-slate-500 mt-0.5 leading-relaxed">
                    {formParentSite
                      ? `Request materials & machinery from Parent Site Branch (${formParentSite.name}).`
                      : 'Request general company-owned materials & machinery from Central Main Warehouse (GRN Stock).'}
                  </p>
                </div>
              </button>

              <button
                type="button"
                onClick={() => handleSwitchFormCategory('foc')}
                className={`flex items-start gap-3.5 p-3.5 rounded-xl text-left transition-all cursor-pointer border ${
                  formRequestCategory === 'foc'
                    ? 'bg-white border-indigo-600 shadow-md ring-2 ring-indigo-500/15'
                    : 'bg-transparent border-transparent hover:bg-white/60 text-slate-600'
                }`}
              >
                <div
                  className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 font-bold text-lg ${
                    formRequestCategory === 'foc'
                      ? 'bg-indigo-600 text-white shadow-xs'
                      : 'bg-slate-200 text-slate-600'
                  }`}
                >
                  🎁
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between gap-2">
                    <span className={`font-bold text-sm ${formRequestCategory === 'foc' ? 'text-indigo-950' : 'text-slate-700'}`}>
                      2. Client Free Stock for Assigned Project Request
                    </span>
                    {formRequestCategory === 'foc' && (
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-indigo-100 text-indigo-800 border border-indigo-300 uppercase">
                        Active Mode
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-slate-500 mt-0.5 leading-relaxed">
                    {formParentSite
                      ? `Request project Client Free-Issue (FOC) items strictly from Parent Regional Branch (${formParentSite.name}) yard stock.`
                      : <>Request Client Free-Issue (FOC) items by <strong>Major / Main Project</strong> or <strong>Individual Project</strong>. Deducts from Central FOC Pool to Site.</>}
                  </p>
                </div>
              </button>
            </div>

            {formError && (
              <div className="mb-4 p-3 bg-red-50 border border-red-200 rounded-xl text-xs sm:text-sm text-red-700 font-semibold flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 shrink-0 text-red-500" />
                <span>{formError}</span>
              </div>
            )}

            <form onSubmit={handleFormSubmit} className="space-y-5 flex-1 flex flex-col">
              {/* STEP 1: REQUESTING SITE BRANCH, AUTO-LOCKED SUPPLYING SOURCE & PRIORITY */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1.5 uppercase tracking-wide">
                    Requesting Site Branch *
                  </label>
                  <select
                    value={formSiteId}
                    onChange={(e) => {
                      const nextSiteId = e.target.value;
                      setFormSiteId(nextSiteId);
                      setFocSectionFilter('all');
                      setFocProjectSearch('');
                      setFormError('');
                      if (!nextSiteId) {
                        if (formRequestCategory === 'foc') {
                          setSelectedFocProjectId('');
                          setPurpose('');
                        }
                        return;
                      }
                      const nextSiteObj = activeSites.find((s) => s.id === nextSiteId);
                      const nextParentRaw =
                        nextSiteObj && isSubSite(nextSiteObj) ? getParentSite(nextSiteObj, activeSites) : undefined;
                      const nextParentSite =
                        nextParentRaw && !nextParentRaw.isDeleted && !nextParentRaw.isMainWarehouse
                          ? nextParentRaw
                          : undefined;

                      if (formRequestCategory === 'normal' && rows.length === 1) {
                        const sortedMat = sortItemsForRequestingSite(activeMaterialItems, nextSiteId);
                        if (sortedMat[0]) {
                          setRows([{ itemId: sortedMat[0].id, requestedQty: rows[0].requestedQty || 50 }]);
                        }
                      } else if (formRequestCategory === 'foc') {
                        const matchesBranch = (entry: (typeof allFocRootProjectsWithMeta)[number]) =>
                          entry.resolvedSiteId === nextSiteId ||
                          (Boolean(nextParentSite) && entry.resolvedSiteId === nextParentSite!.id) ||
                          entry.resolvedSiteId === 'ALL_AREAS';
                        const siteProjects = allFocRootProjectsWithMeta.filter(
                          (entry) => matchesBranch(entry) && (focScopeFilter === 'all' || entry.effectiveScope === focScopeFilter)
                        );
                        const fallbackAllScope = allFocRootProjectsWithMeta.filter(matchesBranch);
                        const targetMeta = siteProjects[0] || fallbackAllScope[0];
                        if (targetMeta) {
                          if (!siteProjects[0] && fallbackAllScope[0]) {
                            setFocScopeFilter('all');
                          }
                          applyFocProjectSelection(
                            targetMeta.project.id,
                            allFocRootProjectsWithMeta,
                            nextParentSite ? nextParentSite.id : null
                          );
                        } else {
                          setSelectedFocProjectId('');
                          setPurpose('');
                        }
                      }
                    }}
                    disabled={isSingleSiteLocked}
                    className={`w-full px-3.5 py-2.5 border-2 rounded-xl text-xs sm:text-sm bg-white focus:ring-2 focus:ring-slate-900 focus:outline-none font-bold shadow-2xs disabled:bg-slate-100 cursor-pointer ${
                      !formSiteId ? 'border-amber-400 text-slate-500' : 'border-slate-300 text-slate-900'
                    }`}
                    required
                  >
                    <option value="">-- Select Request Branch --</option>
                    {(allowedRequisitionSites.length > 0 ? allowedRequisitionSites : branchSites).map((s) => (
                      <option key={s.id} value={s.id}>
                        {isSubSite(s) ? '📍 ' : '🏢 '}
                        {formatSiteHierarchyLabel(s, activeSites, true)}
                      </option>
                    ))}
                  </select>
                </div>

                {/* AUTO-SELECTED & LOCKED SUPPLYING STOCK SOURCE (Central HQ completely hidden for Sub-Sites) */}
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1.5 uppercase tracking-wide flex items-center gap-1.5">
                    <span>Supplying Stock Source</span>
                    <span className="inline-flex items-center gap-0.5 text-[10px] font-bold px-1.5 py-0.5 rounded bg-slate-100 text-slate-600 border border-slate-200 normal-case">
                      <Lock className="w-2.5 h-2.5" />
                      Auto-Locked
                    </span>
                  </label>
                  {isFormSubSiteMissingParent ? (
                    <div className="w-full px-3.5 py-2.5 border-2 border-rose-400 bg-rose-50 rounded-xl text-xs font-bold text-rose-800 flex items-center gap-2">
                      <Ban className="w-4 h-4 text-rose-600 shrink-0" />
                      <span className="truncate">No Active Parent Branch Assigned</span>
                    </div>
                  ) : isFormSubSite && formParentSite ? (
                    <div
                      className="w-full px-3.5 py-2.5 border-2 border-sky-300 bg-sky-50/80 rounded-xl text-xs sm:text-sm font-bold text-sky-950 flex items-center justify-between gap-2 select-none"
                      title="Sub-Site stock requests are strictly locked to their Parent Regional Branch. Central HQ cannot be selected."
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <Lock className="w-3.5 h-3.5 text-sky-700 shrink-0" />
                        <span className="truncate">{formParentSite.name}</span>
                      </div>
                      <span className="text-[10px] font-extrabold uppercase px-1.5 py-0.5 rounded bg-sky-200/80 text-sky-900 shrink-0">
                        Parent Branch
                      </span>
                    </div>
                  ) : formSiteId ? (
                    <div
                      className="w-full px-3.5 py-2.5 border border-slate-300 bg-slate-100/90 rounded-xl text-xs sm:text-sm font-bold text-slate-800 flex items-center justify-between gap-2 select-none"
                      title="Regional Branch requests route to Central Main Warehouse"
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <Lock className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                        <span className="truncate">
                          {formRequestCategory === 'foc'
                            ? 'Central HQ FOC Pool'
                            : mainWarehouseSite?.name || 'Central Main Warehouse'}
                        </span>
                      </div>
                      <span className="text-[10px] font-bold uppercase px-1.5 py-0.5 rounded bg-slate-200 text-slate-700 shrink-0">
                        Central HQ
                      </span>
                    </div>
                  ) : (
                    <div className="w-full px-3.5 py-2.5 border border-dashed border-slate-300 bg-slate-50 rounded-xl text-xs font-medium text-slate-400">
                      Auto-selected once branch is chosen
                    </div>
                  )}
                  {isFormSubSite && formParentSite && (
                    <div className="mt-1 text-[11px] font-semibold text-sky-800">
                      Strict hierarchy active: routes only to <strong>{formParentSite.name}</strong> (Central HQ disabled).
                    </div>
                  )}
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1.5 uppercase tracking-wide">
                    Requisition Priority *
                  </label>
                  <select
                    value={priority}
                    onChange={(e) => setPriority(e.target.value as RequestPriority)}
                    className="w-full px-3.5 py-2.5 border border-slate-300 rounded-xl text-xs sm:text-sm bg-white focus:ring-2 focus:ring-slate-900 focus:outline-none font-medium shadow-2xs"
                  >
                    <option value="Normal">🟢 Normal (Regular project restocking)</option>
                    <option value="Urgent">🟠 Urgent (Critical upcoming project milestone)</option>
                    <option value="Emergency">🔴 Emergency (Imminent site stoppage risk)</option>
                  </select>
                </div>
              </div>

              {/* DEDICATED CLIENT FREE STOCK (FOC) PROJECT SELECTION PANEL */}
              {formRequestCategory === 'foc' && (() => {
                const selectedBranchName =
                  branchSites.find((s) => s.id === formSiteId)?.name || 'Selected Branch';
                const allSectionCount = focProjectsBySection.length;
                const mainCount = focProjectsBySection.filter((m) => m.effectiveScope === 'main').length;
                const individualCount = focProjectsBySection.filter(
                  (m) => m.effectiveScope === 'individual'
                ).length;
                const hasActiveFocSubFilter =
                  focSectionFilter !== 'all' || focProjectSearch.trim() !== '' || focScopeFilter !== 'all';

                return (
                  <div className="project-ledger-font rounded-2xl bg-white border border-slate-200/95 shadow-[0_8px_24px_-12px_rgba(15,23,42,0.08)] overflow-hidden">
                    {/* Clean Header Bar */}
                    <div className="px-4 sm:px-5 py-3.5 bg-gradient-to-r from-slate-50/90 via-white to-slate-50/70 border-b border-slate-200/85 flex flex-col md:flex-row md:items-center justify-between gap-3">
                      <div className="flex items-start gap-3">
                        <div className="w-8 h-8 rounded-xl bg-slate-900 text-white flex items-center justify-center shrink-0 shadow-2xs mt-0.5">
                          <Gift className="w-4 h-4 text-violet-300" />
                        </div>
                        <div className="min-w-0">
                          <h3 className="project-heading-font text-[14.5px] font-bold text-slate-900 leading-tight">
                            Client Free Stock (FOC) Allocation
                          </h3>
                          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-xs text-slate-500 mt-0.5">
                            {formSiteId ? (
                              <>
                                <span className="inline-flex items-center gap-1.5 font-semibold text-slate-700">
                                  <span className="w-1.5 h-1.5 rounded-full bg-[#77b3aa]" />
                                  <span>Branch: {selectedBranchName}</span>
                                </span>
                                <span className="text-slate-300">·</span>
                                <span>
                                  {focRootProjectsWithMeta.length}{' '}
                                  {focRootProjectsWithMeta.length === 1 ? 'project' : 'projects'} assigned
                                </span>
                                <span className="text-slate-300 hidden sm:inline">·</span>
                                <span className="text-slate-500 hidden sm:inline">
                                  {formParentSite
                                    ? `Supplied strictly from Parent Branch: ${formParentSite.name}`
                                    : 'Dispatched from Main HQ FOC Pool'}
                                </span>
                              </>
                            ) : (
                              <span>
                                Select a <strong className="text-slate-700">Requesting Site Branch</strong> above to view assigned FOC projects.
                              </span>
                            )}
                          </div>
                        </div>
                      </div>

                      {/* Clean Segmented Scope Filter */}
                      <div className="inline-flex items-center p-1 rounded-xl bg-slate-100/90 border border-slate-200/80 shrink-0 self-start md:self-center">
                        <button
                          type="button"
                          onClick={() => {
                            setFocScopeFilter('all');
                            const nextList = focProjectsBySection;
                            if (nextList.length > 0 && !nextList.some((m) => m.project.id === selectedFocProjectId)) {
                              applyFocProjectSelection(nextList[0].project.id);
                            }
                          }}
                          className={`no-glass-btn px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer flex items-center gap-1.5 ${
                            focScopeFilter === 'all'
                              ? 'bg-slate-900 text-white shadow-2xs'
                              : 'text-slate-600 hover:text-slate-900'
                          }`}
                        >
                          <span>All</span>
                          <span
                            className={`project-code-font text-[11px] px-1.5 py-0.2 rounded-md ${
                              focScopeFilter === 'all'
                                ? 'bg-white/15 text-white'
                                : 'bg-slate-200/80 text-slate-600'
                            }`}
                          >
                            {allSectionCount}
                          </span>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setFocScopeFilter('main');
                            const nextList = focProjectsBySection.filter((m) => m.effectiveScope === 'main');
                            if (nextList.length > 0 && !nextList.some((m) => m.project.id === selectedFocProjectId)) {
                              applyFocProjectSelection(nextList[0].project.id);
                            }
                          }}
                          className={`no-glass-btn px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer flex items-center gap-1.5 ${
                            focScopeFilter === 'main'
                              ? 'bg-slate-900 text-white shadow-2xs'
                              : 'text-slate-600 hover:text-slate-900'
                          }`}
                        >
                          <span>Main</span>
                          <span
                            className={`project-code-font text-[11px] px-1.5 py-0.2 rounded-md ${
                              focScopeFilter === 'main'
                                ? 'bg-white/15 text-white'
                                : 'bg-slate-200/80 text-slate-600'
                            }`}
                          >
                            {mainCount}
                          </span>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setFocScopeFilter('individual');
                            const nextList = focProjectsBySection.filter((m) => m.effectiveScope === 'individual');
                            if (nextList.length > 0 && !nextList.some((m) => m.project.id === selectedFocProjectId)) {
                              applyFocProjectSelection(nextList[0].project.id);
                            }
                          }}
                          className={`no-glass-btn px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer flex items-center gap-1.5 ${
                            focScopeFilter === 'individual'
                              ? 'bg-slate-900 text-white shadow-2xs'
                              : 'text-slate-600 hover:text-slate-900'
                          }`}
                        >
                          <span>Individual</span>
                          <span
                            className={`project-code-font text-[11px] px-1.5 py-0.2 rounded-md ${
                              focScopeFilter === 'individual'
                                ? 'bg-white/15 text-white'
                                : 'bg-slate-200/80 text-slate-600'
                            }`}
                          >
                            {individualCount}
                          </span>
                        </button>
                      </div>
                    </div>

                    {/* Body: 2-Step Balanced Layout */}
                    <div className="p-4 sm:p-5 grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
                      {/* Step 1: Filter by Section, Search & Select Assigned Project */}
                      <div className="lg:col-span-5 space-y-3">
                        {/* Section Filter + Search Controls */}
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                          <div>
                            <label className="block text-[10.5px] font-bold text-slate-500 uppercase tracking-[0.06em] mb-1">
                              Project Section
                            </label>
                            <select
                              value={focSectionFilter}
                              onChange={(e) => {
                                const nextSec = e.target.value;
                                setFocSectionFilter(nextSec);
                                const nextPool =
                                  nextSec === 'all'
                                    ? focRootProjectsWithMeta
                                    : focRootProjectsWithMeta.filter((m) => m.sectionId === nextSec);
                                const nextScoped =
                                  focScopeFilter === 'all'
                                    ? nextPool
                                    : nextPool.filter((m) => m.effectiveScope === focScopeFilter);
                                if (
                                  nextScoped.length > 0 &&
                                  !nextScoped.some((m) => m.project.id === selectedFocProjectId)
                                ) {
                                  applyFocProjectSelection(nextScoped[0].project.id);
                                }
                              }}
                              className="w-full px-3 py-2 border border-slate-300 hover:border-slate-400 rounded-xl text-xs bg-white focus:ring-2 focus:ring-slate-900/15 focus:border-slate-800 focus:outline-none font-semibold text-slate-800 cursor-pointer"
                            >
                              <option value="all">All Sections ({focRootProjectsWithMeta.length})</option>
                              {availableFocSections.map((sec) => (
                                <option key={sec.id} value={sec.id}>
                                  {sec.name} ({sec.count})
                                </option>
                              ))}
                            </select>
                          </div>

                          <div>
                            <label className="block text-[10.5px] font-bold text-slate-500 uppercase tracking-[0.06em] mb-1">
                              Search Project
                            </label>
                            <div className="relative">
                              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                              <input
                                type="text"
                                value={focProjectSearch}
                                onChange={(e) => setFocProjectSearch(e.target.value)}
                                placeholder="Code, name, client..."
                                className="w-full pl-8 pr-7 py-2 border border-slate-300 hover:border-slate-400 rounded-xl text-xs bg-white focus:ring-2 focus:ring-slate-900/15 focus:border-slate-800 focus:outline-none font-medium text-slate-800 placeholder:text-slate-400"
                              />
                              {focProjectSearch && (
                                <button
                                  type="button"
                                  onClick={() => setFocProjectSearch('')}
                                  className="no-glass-btn absolute right-2 top-1/2 -translate-y-1/2 p-0.5 text-slate-400 hover:text-slate-700 cursor-pointer"
                                  title="Clear project search"
                                >
                                  <X className="w-3.5 h-3.5" />
                                </button>
                              )}
                            </div>
                          </div>
                        </div>

                        <div>
                          <div className="flex items-center justify-between mb-1.5">
                            <label className="block text-[11px] font-bold text-slate-500 uppercase tracking-[0.06em]">
                              1. Select Project ({selectedBranchName}) *
                            </label>
                            <span className="project-code-font text-[11px] font-semibold text-slate-400">
                              {filteredFocProjects.length} / {focRootProjectsWithMeta.length}
                            </span>
                          </div>
                          {filteredFocProjects.length === 0 ? (
                            <div className="p-3.5 rounded-xl bg-amber-50/80 border border-amber-200/90 text-xs text-amber-900 space-y-2">
                              <div className="font-semibold flex items-start gap-2">
                                <AlertCircle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                                <span>
                                  {focRootProjectsWithMeta.length > 0 && hasActiveFocSubFilter
                                    ? 'No assigned projects match your current section or search filter.'
                                    : `No eligible FOC projects are assigned to ${selectedBranchName}.`}
                                </span>
                              </div>
                              {focRootProjectsWithMeta.length > 0 && hasActiveFocSubFilter ? (
                                <button
                                  type="button"
                                  onClick={() => {
                                    setFocSectionFilter('all');
                                    setFocScopeFilter('all');
                                    setFocProjectSearch('');
                                  }}
                                  className="no-glass-btn px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-[11.5px] font-semibold cursor-pointer transition-colors"
                                >
                                  Reset Section &amp; Search Filters
                                </button>
                              ) : (
                                <>
                                  <p className="text-[11.5px] text-amber-800/90 leading-relaxed">
                                    Only projects belonging to this branch appear here so client free stock never mixes between branches. (Individual New Connection jobs are hidden; register a Main Project for New Connections.)
                                  </p>
                                  {formSiteId && unassignedFocProjects.length > 0 && (
                                    <div className="pt-2 border-t border-amber-200/80 space-y-1.5">
                                      <div className="text-[11px] font-semibold text-slate-700">
                                        Quick-assign an unassigned project to {selectedBranchName}:
                                      </div>
                                      <div className="flex flex-wrap gap-1.5">
                                        {unassignedFocProjects.map((uMeta) => (
                                          <button
                                            key={uMeta.project.id}
                                            type="button"
                                            onClick={async () => {
                                              const targetBranch = branchSites.find((s) => s.id === formSiteId);
                                              if (!targetBranch) return;
                                              await updateProject(uMeta.project.id, {
                                                siteId: targetBranch.id,
                                                siteName: targetBranch.name,
                                              });
                                              setFocSectionFilter('all');
                                              setFocScopeFilter('all');
                                              setFocProjectSearch('');
                                              applyFocProjectSelection(uMeta.project.id);
                                            }}
                                            className="no-glass-btn px-2.5 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-[11px] font-semibold cursor-pointer transition-colors"
                                          >
                                            + Assign {uMeta.project.projectId} ({uMeta.project.projectName})
                                          </button>
                                        ))}
                                      </div>
                                    </div>
                                  )}
                                </>
                              )}
                            </div>
                          ) : (
                            <select
                              value={selectedFocProjectMeta?.project.id || ''}
                              onChange={(e) => applyFocProjectSelection(e.target.value)}
                              className="w-full px-3.5 py-2.5 border border-slate-300 hover:border-slate-400 rounded-xl text-[13.5px] bg-white focus:ring-2 focus:ring-slate-900/15 focus:border-slate-800 focus:outline-none font-semibold text-slate-900 shadow-2xs cursor-pointer"
                              required={formRequestCategory === 'foc'}
                            >
                              {filteredFocProjects.map((meta) => (
                                <option key={meta.project.id} value={meta.project.id}>
                                  {meta.project.projectId} · {meta.project.projectName} ({meta.focList.length} FOC {meta.focList.length === 1 ? 'item' : 'items'})
                                </option>
                              ))}
                            </select>
                          )}
                        </div>

                        {/* Selected Project Identity Summary (Clean, Zero Repetition) */}
                        {selectedFocProjectMeta && (
                          <div
                            className={`rounded-xl bg-slate-50/85 border border-slate-200/90 p-3.5 space-y-2.5 border-l-[6px] ${
                              selectedFocProjectMeta.effectiveScope === 'main'
                                ? 'border-l-[#8091bf]'
                                : 'border-l-[#cbd5e1]'
                            }`}
                          >
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <span className="project-code-font text-[12px] px-2.5 py-0.5 rounded-md bg-slate-900 text-white font-semibold">
                                {selectedFocProjectMeta.project.projectId}
                              </span>
                              <span className="inline-flex items-center gap-1.5 text-[11.5px] font-semibold text-slate-600">
                                <span
                                  className={`w-1.5 h-1.5 rounded-full ${
                                    selectedFocProjectMeta.effectiveScope === 'main'
                                      ? 'bg-[#8091bf]'
                                      : 'bg-[#77b3aa]'
                                  }`}
                                />
                                <span>
                                  {selectedFocProjectMeta.effectiveScope === 'main'
                                    ? `Main Project (${selectedFocProjectMeta.subProjects.length} Sub)`
                                    : 'Individual Project'}
                                </span>
                              </span>
                            </div>

                            <div className="project-heading-font text-[14px] font-bold text-slate-900 leading-snug">
                              {selectedFocProjectMeta.project.projectName}
                            </div>

                            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 pt-2 border-t border-slate-200/80 text-xs">
                              <div>
                                <div className="text-[10px] uppercase tracking-wider font-semibold text-slate-400">
                                  Section
                                </div>
                                <div className="font-semibold text-slate-800 mt-0.5 truncate" title={selectedFocProjectMeta.sectionName}>
                                  {selectedFocProjectMeta.sectionName}
                                </div>
                              </div>
                              <div>
                                <div className="text-[10px] uppercase tracking-wider font-semibold text-slate-400">
                                  Client
                                </div>
                                <div className="font-semibold text-slate-800 mt-0.5 truncate" title={selectedFocProjectMeta.clientName || '—'}>
                                  {selectedFocProjectMeta.clientName || '—'}
                                </div>
                              </div>
                              <div>
                                <div className="text-[10px] uppercase tracking-wider font-semibold text-slate-400">
                                  Branch
                                </div>
                                <div className="font-semibold text-slate-800 mt-0.5 truncate">
                                  {selectedFocProjectMeta.resolvedSiteName}
                                </div>
                              </div>
                            </div>

                            {/* Linked Sub-Projects (Compact Recessed List) */}
                            {selectedFocProjectMeta.effectiveScope === 'main' &&
                              selectedFocProjectMeta.subProjects.length > 0 && (
                                <div className="pt-2.5 border-t border-slate-200/80">
                                  <div className="text-[10.5px] uppercase tracking-wider font-semibold text-slate-400 mb-1.5">
                                    Linked Sub-Projects (Shared Pool)
                                  </div>
                                  <div className="space-y-1">
                                    {selectedFocProjectMeta.subProjects.map((sub) => (
                                      <div
                                        key={sub.id}
                                        className="flex items-center gap-2 text-xs text-slate-700 bg-white px-2.5 py-1 rounded-lg border border-slate-200/80"
                                      >
                                        <span className="text-[#77b3aa] font-bold shrink-0">↳</span>
                                        <span className="project-code-font text-[11px] font-semibold text-slate-600 shrink-0">
                                          {sub.projectId}
                                        </span>
                                        <span className="text-slate-300">·</span>
                                        <span className="font-medium text-slate-800 truncate">
                                          {sub.projectName}
                                        </span>
                                      </div>
                                    ))}
                                  </div>
                                </div>
                              )}
                          </div>
                        )}
                      </div>

                      {/* Step 2: Available HQ FOC Pool Items List */}
                      <div className="lg:col-span-7">
                        {selectedFocProjectMeta ? (
                          <div className="rounded-xl bg-white border border-slate-200/90 overflow-hidden shadow-2xs">
                            <div className="px-3.5 py-2.5 bg-slate-50/90 border-b border-slate-200/85 flex flex-wrap items-center justify-between gap-2">
                              <div className="flex items-center gap-2">
                                <span className="text-[11px] font-bold text-slate-600 uppercase tracking-[0.06em]">
                                  {formParentSite
                                    ? `2. Project FOC Items — ${formParentSite.name} Available Stock`
                                    : '2. Available FOC Items in HQ Pool'}
                                </span>
                                <span className="project-code-font text-[11px] font-semibold px-2 py-0.5 rounded-full bg-white border border-slate-200 text-slate-700">
                                  {selectedFocProjectMeta.focList.length}
                                </span>
                              </div>
                              {selectedFocProjectMeta.focList.length > 0 && (
                                <button
                                  type="button"
                                  onClick={() => applyFocProjectSelection(selectedFocProjectMeta.project.id)}
                                  className="no-glass-btn inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold transition-colors cursor-pointer shadow-2xs"
                                >
                                  <Plus className="w-3.5 h-3.5 text-teal-300" />
                                  <span>Load All ({selectedFocProjectMeta.focList.length})</span>
                                </button>
                              )}
                            </div>

                            {selectedFocProjectMeta.focList.length > 0 ? (
                              <div className="divide-y divide-slate-100 max-h-[250px] overflow-y-auto">
                                {selectedFocProjectMeta.focList.map((entry) => {
                                  const itm = items.find((i) => i.id === entry.itemId);
                                  if (!itm) return null;
                                  const isAlreadyAdded = rows.some((r) => r.itemId === entry.itemId);
                                  const focPendingInfo = getPendingReservedStock(entry.itemId, {
                                    sourceSiteId: formParentSite?.id,
                                    focProjectId: !formParentSite ? selectedFocProjectMeta.project.id : undefined,
                                    requestCategory: 'foc',
                                  });
                                  const effectiveAvail = focPendingInfo.freeAvailable;
                                  const showDistinctClient =
                                    entry.clientName &&
                                    selectedFocProjectMeta.clientName &&
                                    entry.clientName.trim().toLowerCase() !==
                                      selectedFocProjectMeta.clientName.trim().toLowerCase();

                                  return (
                                    <div
                                      key={entry.itemId}
                                      className="px-3.5 py-2.5 flex items-center justify-between gap-3 hover:bg-slate-50/80 transition-colors"
                                    >
                                      <div className="flex items-center gap-2.5 min-w-0">
                                        <span className="project-code-font text-[11.5px] font-semibold px-2 py-0.5 rounded-md bg-slate-100 text-slate-800 border border-slate-200/90 shrink-0 whitespace-nowrap">
                                          {itm.itemCode}
                                        </span>
                                        <div className="min-w-0">
                                          <div
                                            className="text-[13px] font-semibold text-slate-900 truncate"
                                            title={itm.itemName}
                                          >
                                            {itm.itemName}
                                          </div>
                                          {showDistinctClient && (
                                            <div className="text-[11px] text-slate-500 truncate">
                                              Client: {entry.clientName}
                                            </div>
                                          )}
                                        </div>
                                      </div>

                                      <div className="flex items-center gap-3 shrink-0">
                                        <div className="text-right whitespace-nowrap">
                                          <span
                                            className={`project-code-font text-[13px] font-bold ${
                                              effectiveAvail <= 0 ? 'text-rose-600' : 'text-teal-700'
                                            }`}
                                          >
                                            {formatNumber(effectiveAvail)} {itm.unit}
                                          </span>
                                          <span className="text-[11px] text-slate-400 ml-1">
                                            {formParentSite ? `at ${formParentSite.name}` : 'free'}
                                          </span>
                                          {focPendingInfo.pendingReserved > 0 && (
                                            <div className="text-[10px] font-mono font-semibold text-amber-700">
                                              ⏳ {formatNumber(focPendingInfo.pendingReserved)} reserved
                                            </div>
                                          )}
                                        </div>

                                        <button
                                          type="button"
                                          onClick={() => {
                                            if (!isAlreadyAdded) {
                                              setRows((prev) => [
                                                ...prev,
                                                {
                                                  itemId: entry.itemId,
                                                  requestedQty:
                                                    effectiveAvail > 0
                                                      ? Math.max(1, Math.min(10, effectiveAvail))
                                                      : 1,
                                                },
                                              ]);
                                            }
                                          }}
                                          disabled={isAlreadyAdded || effectiveAvail <= 0}
                                          className={`no-glass-btn px-2.5 py-1 rounded-lg text-[11.5px] font-semibold transition-colors whitespace-nowrap inline-flex items-center gap-1 ${
                                            isAlreadyAdded
                                              ? 'bg-teal-50 text-teal-700 border border-teal-200/90 cursor-default'
                                              : 'bg-slate-100 hover:bg-slate-900 hover:text-white text-slate-700 border border-slate-200/80 cursor-pointer'
                                          }`}
                                          title={
                                            isAlreadyAdded
                                              ? 'Already in request lines below'
                                              : 'Add this FOC item to request lines'
                                          }
                                        >
                                          {isAlreadyAdded ? (
                                            <>
                                              <CheckCircle className="w-3 h-3" />
                                              <span>Added</span>
                                            </>
                                          ) : (
                                            <>
                                              <Plus className="w-3 h-3" />
                                              <span>Add</span>
                                            </>
                                          )}
                                        </button>
                                      </div>
                                    </div>
                                  );
                                })}
                              </div>
                            ) : (
                              <div className="px-4 py-8 text-center text-xs text-slate-500">
                                <Package className="w-6 h-6 text-slate-300 mx-auto mb-1.5" />
                                <div className="font-semibold text-slate-700">
                                  No Client Free Stock (FOC) received for this project yet.
                                </div>
                                <div className="text-[11.5px] text-slate-400 mt-0.5">
                                  Record client material receipts under <strong>Client Free Stock</strong> first.
                                </div>
                              </div>
                            )}
                          </div>
                        ) : (
                          <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50/60 px-4 py-10 text-center text-xs text-slate-400">
                            Select an assigned project on the left to view available HQ FOC items.
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })()}

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5 uppercase tracking-wide">
                  Purpose / Work Reference
                </label>
                <input
                  type="text"
                  placeholder={
                    formRequestCategory === 'foc'
                      ? 'e.g. Client FOC draw-down for main project / sub-project site installation'
                      : 'e.g. Substation conduit ducting, transformer foundation pile caps, fiber optic trenching'
                  }
                  value={purpose}
                  onChange={(e) => setPurpose(e.target.value)}
                  className="w-full px-3.5 py-2.5 border border-slate-300 rounded-xl text-xs sm:text-sm focus:ring-2 focus:ring-slate-900 focus:outline-none font-medium shadow-2xs placeholder:text-slate-400"
                />
              </div>

              {/* Requested Items Section — Clean Enterprise Data Grid */}
              <div className="border border-slate-200 rounded-2xl bg-white overflow-visible flex-1">
                {/* Unified Header Toolbar */}
                <div className="px-4 py-3.5 border-b border-slate-200 bg-slate-50/70 rounded-t-2xl flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <h4 className="text-sm font-bold text-slate-900">
                        {formRequestCategory === 'foc'
                          ? `Requested Client FOC Items`
                          : 'Requested Items & Equipment'}
                      </h4>
                      {formRequestCategory === 'foc' && selectedFocProjectMeta && (
                        <span className="font-mono text-xs font-semibold text-indigo-700">
                          · {selectedFocProjectMeta.project.projectId}
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-slate-500 mt-0.5">
                      {formParentSite
                        ? `Live unreserved stock from Parent Regional Branch (${formParentSite.name})`
                        : formRequestCategory === 'foc'
                        ? 'Live unreserved Client FOC pool availability for the selected project'
                        : 'Live unreserved stock from Central Main Warehouse'}
                    </p>
                  </div>

                  {/* Single-Row Segmented Controls & Available Filter */}
                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => setOnlyAvailableInModal(!onlyAvailableInModal)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                        onlyAvailableInModal
                          ? 'bg-emerald-600 text-white border-emerald-600'
                          : 'bg-white text-slate-700 border-slate-200 hover:border-slate-300 hover:bg-slate-50'
                      }`}
                      title={
                        formParentSite
                          ? `Show only items available at ${formParentSite.name}`
                          : formRequestCategory === 'foc'
                          ? 'Show only items available in this project FOC pool'
                          : 'Show only items with available stock'
                      }
                    >
                      <CheckCircle className="w-3.5 h-3.5 shrink-0" />
                      <span>
                        {formParentSite
                          ? `${formParentSite.name} In-Stock`
                          : formRequestCategory === 'foc'
                          ? 'In-Stock FOC Only'
                          : 'In-Stock Only'}
                      </span>
                    </button>

                    <div className="inline-flex items-center p-0.5 bg-slate-200/75 rounded-lg border border-slate-200/80 shrink-0">
                      <button
                        type="button"
                        onClick={() => setReqModalTab('Material')}
                        className={`px-2.5 py-1 rounded-md text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                          reqModalTab === 'Material'
                            ? 'bg-white text-slate-900 shadow-2xs'
                            : 'text-slate-600 hover:text-slate-900'
                        }`}
                      >
                        Materials <span className="font-mono tabular-nums text-slate-400 ml-0.5">({materialRowsWithIndex.length})</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setReqModalTab('Machinery')}
                        className={`px-2.5 py-1 rounded-md text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                          reqModalTab === 'Machinery'
                            ? 'bg-white text-slate-900 shadow-2xs'
                            : 'text-slate-600 hover:text-slate-900'
                        }`}
                      >
                        Machinery <span className="font-mono tabular-nums text-slate-400 ml-0.5">({machineryRowsWithIndex.length})</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setReqModalTab('all')}
                        className={`px-2.5 py-1 rounded-md text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                          reqModalTab === 'all'
                            ? 'bg-white text-slate-900 shadow-2xs'
                            : 'text-slate-600 hover:text-slate-900'
                        }`}
                      >
                        All <span className="font-mono tabular-nums text-slate-400 ml-0.5">({rows.length})</span>
                      </button>
                    </div>
                  </div>
                </div>

                {/* Slim Context & Quick-Add Action Bar */}
                <div className="px-4 py-2.5 border-b border-slate-200/80 bg-white flex flex-wrap items-center justify-between gap-2">
                  <div className="text-xs text-slate-500 font-medium">
                    {reqModalTab === 'Material' && 'Consumables, raw materials, pipes, cables & fittings'}
                    {reqModalTab === 'Machinery' && 'Excavators, compactors, generators, power tools & plant'}
                    {reqModalTab === 'all' &&
                      `${materialRowsWithIndex.length} material line(s) · ${machineryRowsWithIndex.length} machinery line(s)`}
                    {onlyAvailableInModal && (
                      <span className="ml-2 text-emerald-700 font-semibold">
                        · Filtered to available stock
                      </span>
                    )}
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    {siteLowStockItemsForForm.length > 0 && formRequestCategory === 'normal' && (
                      <button
                        type="button"
                        onClick={() => {
                          setRows(
                            siteLowStockItemsForForm.map((itm) => {
                              const sStk = getSiteItemStock(formSiteId, itm.id);
                              const sourceAvail = getPendingReservedStock(itm.id, {
                                sourceSiteId: formParentSite?.id,
                                requestCategory: 'normal',
                              }).freeAvailable;
                              const needed = Math.max(10, (sStk.threshold || 10) * 2 - sStk.availableBalance);
                              return {
                                itemId: itm.id,
                                requestedQty:
                                  sourceAvail > 0
                                    ? Math.min(needed, sourceAvail)
                                    : needed,
                              };
                            })
                          );
                          setReqModalTab('all');
                        }}
                        className="px-3 py-1.5 bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-200 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
                        title="Load all items currently Low Stock or 0 Stock at this Site Branch"
                      >
                        <AlertCircle className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                        <span>Load Low Stock ({siteLowStockItemsForForm.length})</span>
                      </button>
                    )}

                    {(reqModalTab === 'Material' || reqModalTab === 'all') && (
                      <button
                        type="button"
                        onClick={handleAddMaterialRow}
                        className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
                      >
                        <Plus className="w-3.5 h-3.5 shrink-0" />
                        <span>Add Material</span>
                      </button>
                    )}

                    {(reqModalTab === 'Machinery' || reqModalTab === 'all') && (
                      <button
                        type="button"
                        onClick={handleAddMachineryRow}
                        className="px-3 py-1.5 bg-amber-600 hover:bg-amber-700 text-white rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
                      >
                        <Plus className="w-3.5 h-3.5 shrink-0" />
                        <span>Add Machinery</span>
                      </button>
                    )}
                  </div>
                </div>

                {/* Clean High-Density Request Lines Table */}
                <div className="overflow-x-auto bg-white min-h-[260px] pb-52">
                  <table className="w-full text-xs text-left min-w-[720px]">
                    <thead className="bg-slate-50/90 text-slate-500 border-b border-slate-200 text-[11px] font-semibold uppercase tracking-wider">
                      <tr>
                        <th className="py-2.5 pl-4 pr-3">Item</th>
                        <th className="py-2.5 px-2.5 text-center w-16 whitespace-nowrap">Unit</th>
                        <th className="py-2.5 px-2.5 text-right w-28 whitespace-nowrap">Site Avl.</th>
                        <th className="py-2.5 px-2.5 text-right w-36 whitespace-nowrap">
                          {formParentSite
                            ? 'Region Avl.'
                            : formRequestCategory === 'foc'
                            ? 'FOC Main'
                            : 'Main Avl.'}
                        </th>
                        <th className="py-2.5 px-2.5 text-right w-32 font-bold text-slate-800 whitespace-nowrap">Required Qty *</th>
                        <th className="py-2.5 pl-1 pr-3 text-center w-11 whitespace-nowrap"></th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {displayedRows.length === 0 ? (
                        <tr>
                          <td colSpan={6} className="py-14 text-center">
                            {reqModalTab === 'Material' ? (
                              <div className="space-y-2.5">
                                <p className="text-xs font-medium text-slate-500">No material items added to this requisition yet.</p>
                                <button
                                  type="button"
                                  onClick={handleAddMaterialRow}
                                  className="px-3.5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-xs font-semibold cursor-pointer inline-flex items-center gap-1.5"
                                >
                                  <Plus className="w-3.5 h-3.5" />
                                  <span>Add First Material</span>
                                </button>
                              </div>
                            ) : reqModalTab === 'Machinery' ? (
                              <div className="space-y-2.5">
                                <p className="text-xs font-medium text-slate-500">No machinery or equipment added to this requisition yet.</p>
                                <button
                                  type="button"
                                  onClick={handleAddMachineryRow}
                                  className="px-3.5 py-2 bg-amber-600 hover:bg-amber-700 text-white rounded-lg text-xs font-semibold cursor-pointer inline-flex items-center gap-1.5"
                                >
                                  <Plus className="w-3.5 h-3.5" />
                                  <span>Add First Machinery</span>
                                </button>
                              </div>
                            ) : (
                              <p className="text-xs text-slate-500">No items in requisition.</p>
                            )}
                          </td>
                        </tr>
                      ) : (
                        displayedRows.map(({ row, index: originalIndex, item }) => {
                          const focBal =
                            item && formRequestCategory === 'foc' && selectedFocProjectMeta
                              ? getClientFreeStockBalance(selectedFocProjectMeta.project.id, item.id)
                              : null;
                          const rowFocClientName = focBal?.clientName || selectedFocProjectMeta?.clientName || '';
                          const availInfo = item
                            ? getPendingReservedStock(item.id, {
                                sourceSiteId: formParentSite?.id,
                                focProjectId:
                                  !formParentSite && formRequestCategory === 'foc' && selectedFocProjectMeta
                                    ? selectedFocProjectMeta.project.id
                                    : undefined,
                                requestCategory: formRequestCategory,
                              })
                            : { physicalAvailable: 0, pendingReserved: 0, freeAvailable: 0, pendingRequestCount: 0 };
                          const availBalance = availInfo.freeAvailable;
                          const rowQtyNum = Number(row.requestedQty || 0);
                          const combinedItemQty = rows
                            .filter((r) => r.itemId === row.itemId)
                            .reduce((s, r) => s + Math.max(0, Number(r.requestedQty || 0)), 0);
                          const isOutOfSourceStock = Boolean(item) && availBalance <= 0;
                          const isExceedingSource =
                            Boolean(item) &&
                            (isOutOfSourceStock || rowQtyNum > availBalance || combinedItemQty > availBalance);
                          const isInvalidQty = !Number.isFinite(rowQtyNum) || rowQtyNum <= 0;
                          const siteStk = item && formSiteId ? getSiteItemStock(formSiteId, item.id) : null;
                          const isSiteLow = siteStk
                            ? siteStk.isLowStock || siteStk.availableBalance <= siteStk.threshold
                            : false;

                          return (
                            <tr
                              key={originalIndex}
                              className={`transition-colors relative ${
                                isExceedingSource ? 'bg-rose-50/40 hover:bg-rose-50/60' : 'hover:bg-slate-50/60'
                              }`}
                              style={{ zIndex: 40 - originalIndex }}
                            >
                              <td className="py-3 pl-4 pr-3 min-w-[300px] align-middle">
                                <SearchableItemSelect
                                  selectedItemId={row.itemId}
                                  onSelectItem={(selected) => handleRowChange(originalIndex, 'itemId', selected.id)}
                                  requestingSiteId={formSiteId}
                                  sourceSiteId={formParentSite?.id}
                                  sourceSiteName={formParentSite?.name}
                                  showStockBadge={true}
                                  compactTrigger={true}
                                  defaultClassification={reqModalTab === 'Machinery' ? 'Machinery' : 'Material'}
                                  onlyAvailableStock={onlyAvailableInModal}
                                  focProjectId={formRequestCategory === 'foc' ? selectedFocProjectMeta?.project.id : undefined}
                                  placeholder={
                                    formRequestCategory === 'foc'
                                      ? 'Search & select project Client FOC item...'
                                      : reqModalTab === 'Machinery'
                                      ? 'Search & select machinery / equipment...'
                                      : 'Search & select material item...'
                                  }
                                />
                                {formRequestCategory === 'foc' &&
                                  selectedFocProjectMeta &&
                                  item &&
                                  (() => {
                                    const availDrums = computeAvailableFocDrums({
                                      projectId: selectedFocProjectMeta.project.id,
                                      itemId: item.id,
                                      projects,
                                      clientFreeIssues,
                                      projectUsages,
                                      branchReturns,
                                      sites,
                                      items,
                                    });
                                    if (availDrums.length === 0) return null;
                                    return (
                                      <div className="mt-1.5">
                                        <select
                                          value={row.drumNumber || ''}
                                          onChange={(e) => handleRowChange(originalIndex, 'drumNumber', e.target.value)}
                                          className="w-full h-8 px-2 text-[11px] font-mono border border-indigo-200 rounded-md bg-indigo-50/40 text-slate-800 focus:bg-white focus:outline-none focus:ring-1 focus:ring-indigo-500"
                                        >
                                          <option value="">Drum / Batch (Optional — All Drums)</option>
                                          {availDrums.map((d) => (
                                            <option key={d.drumNumber} value={d.drumNumber}>
                                              Drum: {d.drumNumber} ({formatNumber(d.availableQty)} {d.unit} rem.)
                                            </option>
                                          ))}
                                        </select>
                                      </div>
                                    );
                                  })()}
                              </td>

                              <td className="py-3 px-2.5 text-center text-slate-600 font-semibold whitespace-nowrap text-xs align-middle">
                                {item?.unit || 'Nos'}
                              </td>

                              <td className="py-3 px-2.5 text-right whitespace-nowrap align-middle">
                                <div
                                  className={`font-mono tabular-nums text-[13px] font-bold ${
                                    isSiteLow ? 'text-amber-700' : 'text-slate-800'
                                  }`}
                                >
                                  {formatNumber(siteStk?.availableBalance ?? 0)}
                                </div>
                                {siteStk && (
                                  <div
                                    className={`text-[10.5px] font-medium mt-0.5 ${
                                      isSiteLow ? 'text-amber-600' : 'text-slate-400'
                                    }`}
                                  >
                                    {isSiteLow ? 'Low · ' : ''}Min {formatNumber(siteStk.threshold)}
                                  </div>
                                )}
                              </td>

                              <td className="py-3 px-2.5 text-right whitespace-nowrap align-middle">
                                <div
                                  className={`font-mono tabular-nums text-[13px] font-bold ${
                                    availBalance <= 0
                                      ? 'text-rose-600'
                                      : formRequestCategory === 'foc'
                                      ? 'text-indigo-700'
                                      : 'text-slate-900'
                                  }`}
                                >
                                  {formatNumber(availBalance)}
                                </div>
                                {availInfo.pendingReserved > 0 && (
                                  <div
                                    className="text-[10.5px] font-mono tabular-nums font-semibold text-amber-700 mt-0.5"
                                    title={`Physical Stock: ${formatNumber(availInfo.physicalAvailable)} · Reserved in ${availInfo.pendingRequestCount} Pending Approval Request(s): ${formatNumber(availInfo.pendingReserved)}`}
                                  >
                                    {formatNumber(availInfo.pendingReserved)} pending
                                  </div>
                                )}
                                <div className="text-[10.5px] text-slate-500 font-medium mt-0.5 max-w-[140px] ml-auto truncate">
                                  {formParentSite ? (
                                    <span className="text-sky-700">Region: {formParentSite.name}</span>
                                  ) : formRequestCategory === 'foc' ? (
                                    <span className="text-indigo-700" title={rowFocClientName || 'Project FOC Pool'}>
                                      {rowFocClientName || 'Project FOC Pool'}
                                    </span>
                                  ) : availInfo.pendingReserved > 0 ? (
                                    `Phys: ${formatNumber(availInfo.physicalAvailable)}`
                                  ) : (
                                    'Main Stock'
                                  )}
                                </div>
                              </td>

                              <td className="py-3 px-2.5 text-right whitespace-nowrap align-middle">
                                <input
                                  type="number"
                                  min="1"
                                  max={availBalance > 0 ? availBalance : undefined}
                                  step="any"
                                  value={row.requestedQty}
                                  onChange={(e) => handleRowChange(originalIndex, 'requestedQty', e.target.value)}
                                  className={`w-28 h-10 px-3 border rounded-lg text-[13px] font-mono tabular-nums font-bold text-right focus:outline-none focus:ring-2 transition-colors ${
                                    isExceedingSource || isInvalidQty
                                      ? 'border-rose-500 bg-rose-50 text-rose-800 focus:border-rose-600 focus:ring-rose-500/25'
                                      : 'border-slate-300 focus:border-slate-900 focus:ring-slate-900/15 bg-white text-slate-900'
                                  }`}
                                  required
                                />
                                {isOutOfSourceStock ? (
                                  <div className="mt-1 text-[10.5px] font-semibold text-rose-700 leading-tight max-w-[130px] ml-auto whitespace-normal text-right">
                                    {availInfo.pendingReserved > 0
                                      ? `All reserved (${formatNumber(availInfo.pendingReserved)} pending)`
                                      : 'Out of stock (0 avl)'}
                                  </div>
                                ) : isExceedingSource ? (
                                  <div className="mt-1 text-[10.5px] font-semibold text-rose-700 leading-tight max-w-[130px] ml-auto whitespace-normal text-right">
                                    {combinedItemQty > availBalance && rowQtyNum <= availBalance
                                      ? `Total lines (${formatNumber(combinedItemQty)}) > Max ${formatNumber(availBalance)}`
                                      : `Max available: ${formatNumber(availBalance)} ${item?.unit || ''}`}
                                  </div>
                                ) : isInvalidQty ? (
                                  <div className="mt-1 text-[10.5px] font-semibold text-rose-600 text-right">
                                    Enter qty &gt; 0
                                  </div>
                                ) : null}
                              </td>

                              <td className="py-3 pl-1 pr-3 text-center w-11 align-middle">
                                {rows.length > 1 && (
                                  <button
                                    type="button"
                                    onClick={() => handleRemoveRow(originalIndex)}
                                    className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors cursor-pointer inline-flex items-center justify-center"
                                    title="Remove item line"
                                  >
                                    <Trash2 className="w-4 h-4" />
                                  </button>
                                )}
                              </td>
                            </tr>
                          );
                        })
                      )}
                    </tbody>
                  </table>
                </div>

                {/* Live Stock Violation Warning & Integrated Summary Footer */}
                {(() => {
                  const totalsByItem = new Map<string, number>();
                  rows.forEach((r) => {
                    if (!r.itemId) return;
                    totalsByItem.set(r.itemId, (totalsByItem.get(r.itemId) || 0) + Math.max(0, Number(r.requestedQty || 0)));
                  });
                  const violations: string[] = [];
                  for (const [itmId, totalQty] of totalsByItem.entries()) {
                    const itmObj = items.find((i) => i.id === itmId);
                    const availInfo = getPendingReservedStock(itmId, {
                      sourceSiteId: formParentSite?.id,
                      focProjectId:
                        !formParentSite && formRequestCategory === 'foc' && selectedFocProjectMeta
                          ? selectedFocProjectMeta.project.id
                          : undefined,
                      requestCategory: formRequestCategory,
                    });
                    const label = itmObj ? `${itmObj.itemCode} (${itmObj.itemName})` : itmId;
                    const unit = itmObj?.unit ? ` ${itmObj.unit}` : '';
                    if (availInfo.freeAvailable <= 0) {
                      violations.push(
                        availInfo.pendingReserved > 0
                          ? `${label}: 0 unreserved stock (${formatNumber(availInfo.pendingReserved)}${unit} reserved in Pending Requests)`
                          : `${label}: Out of Stock (0${unit} available)`
                      );
                    } else if (totalQty > availInfo.freeAvailable) {
                      violations.push(
                        `${label}: entered ${formatNumber(totalQty)}${unit} exceeds available ${formatNumber(availInfo.freeAvailable)}${unit}${
                          availInfo.pendingReserved > 0
                            ? ` (${formatNumber(availInfo.pendingReserved)}${unit} reserved in pending req)`
                            : ''
                        }`
                      );
                    }
                  }
                  const hasInvalidLine = rows.some((r) => !r.itemId || !Number.isFinite(Number(r.requestedQty)) || Number(r.requestedQty) <= 0);
                  const isTransmitDisabled =
                    isSubmittingReqAction ||
                    isFormSubSiteMissingParent ||
                    rows.length === 0 ||
                    violations.length > 0 ||
                    hasInvalidLine;

                  return (
                    <>
                      {violations.length > 0 && (
                        <div className="mx-4 mb-3 p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-900 text-xs space-y-1">
                          <div className="font-bold flex items-center gap-1.5 text-rose-800">
                            <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
                            <span>
                              Requested quantity exceeds available stock at{' '}
                              {formParentSite
                                ? formParentSite.name
                                : formRequestCategory === 'foc'
                                ? 'Client FOC Main Pool'
                                : mainWarehouseSite?.name || 'Main Central Warehouse'}
                              — adjust quantity or remove out-of-stock item(s) to enable Transmit:
                            </span>
                          </div>
                          <ul className="list-disc pl-5 space-y-0.5 text-[11.5px] font-medium text-rose-800">
                            {violations.map((v, idx) => (
                              <li key={idx}>{v}</li>
                            ))}
                          </ul>
                        </div>
                      )}

                      <div className="px-4 py-2.5 bg-slate-50/80 border-t border-slate-200 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
                        <div className="flex items-center gap-2 font-medium tabular-nums">
                          <span>
                            Total Lines: <strong className="text-slate-900">{rows.length}</strong>
                          </span>
                          <span aria-hidden="true">·</span>
                          <span>
                            Materials: <strong className="text-slate-800">{materialRowsWithIndex.length}</strong>
                          </span>
                          <span aria-hidden="true">·</span>
                          <span>
                            Machinery: <strong className="text-slate-800">{machineryRowsWithIndex.length}</strong>
                          </span>
                        </div>
                      </div>

                      <div className="px-4 py-3.5 bg-white border-t border-slate-200 rounded-b-2xl flex flex-wrap justify-between items-center gap-3">
                        <button
                          type="button"
                          onClick={handleClearFormFields}
                          className="px-3 py-2 border border-slate-200 rounded-lg text-xs font-semibold text-slate-600 hover:bg-slate-50 hover:text-slate-900 transition-colors inline-flex items-center gap-1.5 cursor-pointer"
                        >
                          <RotateCcw className="w-3.5 h-3.5" />
                          <span>Clear All Fields</span>
                        </button>

                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => setShowSubmitModal(false)}
                            className="px-4 py-2 border border-slate-200 rounded-lg text-xs font-semibold text-slate-700 hover:bg-slate-50 transition-colors cursor-pointer"
                          >
                            Cancel
                          </button>
                          <button
                            type="submit"
                            disabled={isTransmitDisabled}
                            title={
                              violations.length > 0
                                ? 'Cannot transmit: one or more items exceed available unreserved stock'
                                : undefined
                            }
                            className={`px-4 py-2 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                              isTransmitDisabled
                                ? 'bg-slate-100 text-slate-400 border border-slate-200 cursor-not-allowed'
                                : formRequestCategory === 'foc'
                                ? 'bg-indigo-600 hover:bg-indigo-700 text-white cursor-pointer'
                                : 'bg-slate-900 hover:bg-slate-800 text-white cursor-pointer'
                            }`}
                          >
                            {isFormSubSiteMissingParent
                              ? 'Parent Branch Required'
                              : violations.length > 0
                              ? 'Exceeds Available Stock — Blocked'
                              : formParentSite
                              ? `Transmit Requisition to ${formParentSite.name}`
                              : formRequestCategory === 'foc'
                              ? 'Transmit Client FOC Requisition'
                              : 'Transmit Requisition'}
                          </button>
                        </div>
                      </div>
                    </>
                  );
                })()}
              </div>
            </form>
          </div>
        </div>
      )}

      {/* APPROVE REQUISITION MODAL (Main Branch Admin or Parent Regional Branch Admin) */}
      {reviewingRequest && (() => {
        const reviewSourceSite = reviewingRequest.sourceSiteId
          ? sites.find((s) => s.id === reviewingRequest.sourceSiteId)
          : undefined;
        const isParentBranchSupply = Boolean(reviewSourceSite && !reviewSourceSite.isMainWarehouse);
        const sourceWarehouseLabel =
          reviewSourceSite?.name || reviewingRequest.sourceSiteName || 'Central Main Warehouse';

        const shortageSummary = reviewingRequest.items.reduce(
          (acc, row) => {
            const avail = getRequestItemAvailableBalance(reviewingRequest, row.itemId);
            if (avail <= 0) acc.outOfStockCount++;
            else if (avail < row.requestedQty) acc.partialStockCount++;
            else acc.inStockCount++;
            return acc;
          },
          { outOfStockCount: 0, partialStockCount: 0, inStockCount: 0 }
        );
        const hasShortage = shortageSummary.outOfStockCount > 0 || shortageSummary.partialStockCount > 0;

        const issuingCount = approvalItems.filter(
          (item) => !item.willNotIssue && Number(item.approvedQty || 0) > 0
        ).length;
        const idleCount = approvalItems.filter(
          (item) => item.willNotIssue || Number(item.approvedQty || 0) <= 0
        ).length;
        const exceedingItems = approvalItems.filter((item) => {
          if (item.willNotIssue) return false;
          const qty = Number(item.approvedQty || 0);
          if (qty <= 0) return false;
          const avail = getRequestItemAvailableBalance(reviewingRequest, item.itemId);
          return avail <= 0 || qty > avail;
        });
        const exceedingCount = exceedingItems.length;
        const sourceLocType = isParentBranchSupply ? ('Region' as const) : ('HQ' as const);
        const sourceLocId = isParentBranchSupply && reviewSourceSite ? reviewSourceSite.id : 'MAIN';
        const incompleteSerialsCount = approvalItems.filter((item) => {
          if (item.willNotIssue) return false;
          const qty = Number(item.approvedQty || 0);
          if (qty <= 0) return false;
          const itmObj = items.find((i) => i.id === item.itemId);
          if (!itmObj || !isSerializedAssetItem(itmObj)) return false;
          if (!Number.isInteger(qty)) return true;
          return (item.serialNumbers || []).length !== qty;
        }).length;
        const shortClosedPreviewCount = reviewingRequest.items.filter((row) => {
          const entry = approvalItems.find((a) => a.itemId === row.itemId);
          const qty = entry?.willNotIssue ? 0 : Number(entry?.approvedQty || 0);
          return qty > 0 && qty < row.requestedQty;
        }).length;
        const hasAnyInStockItem = reviewingRequest.items.some(
          (row) => getRequestItemAvailableBalance(reviewingRequest, row.itemId) > 0
        );

        return (
          <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-2 sm:p-4 backdrop-blur-xs overflow-y-auto">
            <div className="bg-white rounded-2xl shadow-2xl max-w-4xl xl:max-w-5xl w-full p-4 sm:p-5 border border-slate-200 max-h-[94vh] flex flex-col my-auto">
              {/* Header */}
              <div className="flex items-center justify-between border-b border-slate-200 pb-2.5 mb-2.5 shrink-0">
                <div className="flex items-center gap-2.5">
                  <div className="w-9 h-9 rounded-xl bg-emerald-100 border border-emerald-200 flex items-center justify-center text-emerald-800 shrink-0">
                    <ShieldCheck className="w-5 h-5" />
                  </div>
                  <div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <h3 className="font-bold text-base text-slate-900">
                        Review & Set Approved Quantity
                      </h3>
                      <span className="font-mono font-bold text-xs bg-slate-900 text-white px-2 py-0.5 rounded">
                        {reviewingRequest.requestNoteNumber}
                      </span>
                      {reviewingRequest.requestCategory === 'foc' && (
                        <span className="px-2 py-0.5 rounded text-[11px] font-bold bg-indigo-100 text-indigo-800 border border-indigo-300">
                          🎁 Client Free Stock (FOC) Request
                        </span>
                      )}
                    </div>
                    <div className="text-[11px] text-slate-500 mt-0.5 flex items-center gap-2 flex-wrap">
                      <span>Requesting Site: <strong className="text-slate-800">{sites.find((s) => s.id === reviewingRequest.siteId)?.name}</strong></span>
                      <span>·</span>
                      <span>Supply Source: <strong className="text-sky-800">{sourceWarehouseLabel}</strong></span>
                      <span>·</span>
                      <span>Requester: <strong className="text-slate-800">{reviewingRequest.requestedBy}</strong></span>
                      <span>·</span>
                      <span>Priority: <strong className={reviewingRequest.priority === 'Emergency' ? 'text-red-700' : 'text-slate-700'}>{reviewingRequest.priority}</strong></span>
                      {reviewingRequest.requestCategory === 'foc' && reviewingRequest.focProjectName && (
                        <>
                          <span>·</span>
                          <span className="text-indigo-800 font-bold">
                            {reviewingRequest.focProjectScope === 'main' ? '🏢 Main Project:' : '📄 Individual Project:'} {reviewingRequest.focProjectCode} — {reviewingRequest.focProjectName}
                          </span>
                        </>
                      )}
                      {reviewingRequest.requestCategory === 'foc' && (() => {
                        const hdrClient =
                          reviewingRequest.focClientName ||
                          (reviewingRequest.focProjectId
                            ? projects.find((p) => p.id === reviewingRequest.focProjectId)?.customerName || ''
                            : '');
                        if (!hdrClient) return null;
                        return (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-purple-100 text-purple-900 border border-purple-300 font-extrabold text-[11px]">
                            🎁 Client: {hdrClient}
                          </span>
                        );
                      })()}
                    </div>
                  </div>
                </div>
                <button
                  onClick={() => {
                    setReviewingRequest(null);
                    setShowRejectInline(false);
                    setApprovalError('');
                  }}
                  className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors"
                >
                  ✕
                </button>
              </div>

              {/* COMPACT STOCK SHORTAGE NOTICE & FAST ACTIONS (Slim & Space-Saving) */}
              {hasShortage ? (
                <div className="bg-amber-50/90 border border-amber-300 rounded-xl px-3 py-2 mb-2.5 shadow-2xs shrink-0">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="inline-flex items-center gap-1 text-[11px] font-bold text-amber-950 bg-amber-200/90 px-2 py-0.5 rounded-md border border-amber-300">
                        <AlertTriangle className="w-3 h-3 text-amber-700" />
                        <span>
                          {isParentBranchSupply
                            ? `${sourceWarehouseLabel} Stock Shortage`
                            : reviewingRequest.requestCategory === 'foc'
                            ? 'Project FOC Pool Shortage'
                            : 'Central Stock Shortage'}
                        </span>
                      </span>
                      {shortageSummary.outOfStockCount > 0 && (
                        <span className="inline-flex items-center text-[11px] font-bold text-rose-700 bg-rose-100 px-1.5 py-0.2 rounded border border-rose-200">
                          🔴 {shortageSummary.outOfStockCount} Out of Stock
                        </span>
                      )}
                      {shortageSummary.partialStockCount > 0 && (
                        <span className="inline-flex items-center text-[11px] font-bold text-amber-800 bg-amber-100 px-1.5 py-0.2 rounded border border-amber-200">
                          🟠 {shortageSummary.partialStockCount} Partial Stock
                        </span>
                      )}
                    </div>

                    {/* Compact 1-Click Fast Action Buttons */}
                    <div className="flex items-center gap-1.5 shrink-0 flex-wrap">
                      {hasAnyInStockItem && (
                        <button
                          type="button"
                          onClick={handleSetAllToAvailable}
                          className="px-3 py-1.5 bg-amber-600 hover:bg-amber-700 text-white rounded-lg text-[11px] font-bold transition-all shadow-2xs flex items-center gap-1 cursor-pointer active:scale-95"
                          title="Auto-cap approved quantities to exact available stock, short-close remaining shortfall, and keep 0-stock items blocked"
                        >
                          <CheckCircle className="w-3.5 h-3.5 text-amber-200" />
                          <span>Send Available Only (Short-Close Rest)</span>
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={() => {
                          setShowRejectInline(true);
                          setRejectionReason(`Requested items currently unavailable or out of stock at ${sourceWarehouseLabel}`);
                        }}
                        className="px-2.5 py-1.5 bg-rose-600 hover:bg-rose-700 text-white rounded-lg text-[11px] font-bold transition-all shadow-2xs flex items-center gap-1 cursor-pointer active:scale-95"
                        title="Reject this requisition"
                      >
                        <XCircle className="w-3.5 h-3.5 text-white" />
                        <span>Reject Request</span>
                      </button>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="bg-emerald-50 border border-emerald-200 rounded-xl px-3 py-1.5 mb-2.5 flex items-center justify-between text-xs text-emerald-800 shrink-0">
                  <div className="flex items-center gap-1.5">
                    <CheckCircle className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                    <span>
                      All requested items are <strong>fully in stock</strong> at{' '}
                      {isParentBranchSupply
                        ? sourceWarehouseLabel
                        : reviewingRequest.requestCategory === 'foc'
                        ? `Project FOC Central Pool (${reviewingRequest.focProjectCode || reviewingRequest.focProjectName})`
                        : 'Central Warehouse'}.
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setApprovalError('');
                      setApprovalItems((prev) =>
                        prev.map((item) => {
                          const req = reviewingRequest.items.find((r) => r.itemId === item.itemId);
                          const avail = getRequestItemAvailableBalance(reviewingRequest, item.itemId);
                          const fullQty = Math.min(req ? req.requestedQty : Number(item.approvedQty || 0), avail);
                          return {
                            ...item,
                            approvedQty: fullQty,
                            willNotIssue: fullQty <= 0,
                            previousApprovedQty: fullQty > 0 ? fullQty : 0,
                          };
                        })
                      );
                    }}
                    className="text-[10px] font-bold text-emerald-800 hover:underline px-2 py-0.5 rounded bg-emerald-100 border border-emerald-300 cursor-pointer"
                  >
                    Set All Full
                  </button>
                </div>
              )}

              {/* HARD STOCK BLOCK BANNER when any active item exceeds available stock */}
              {exceedingCount > 0 && (
                <div className="bg-rose-50 border-2 border-rose-400 rounded-xl px-3.5 py-2.5 mb-2.5 flex flex-wrap items-center justify-between gap-2 shrink-0 shadow-2xs">
                  <div className="flex items-center gap-2 text-xs text-rose-900 font-bold">
                    <Ban className="w-4 h-4 text-rose-600 shrink-0" />
                    <span>
                      Approval Blocked: <strong>{exceedingCount}</strong> item(s) exceed real-time available stock at{' '}
                      <span className="underline">{sourceWarehouseLabel}</span>. Dispatching more than available stock is strictly prohibited.
                    </span>
                  </div>
                  {hasAnyInStockItem && (
                    <button
                      type="button"
                      onClick={handleSetAllToAvailable}
                      className="px-3 py-1.5 bg-rose-700 hover:bg-rose-800 text-white rounded-lg text-[11px] font-bold cursor-pointer transition-colors shrink-0 shadow-2xs"
                    >
                      Fix Now: Send Available Only
                    </button>
                  )}
                </div>
              )}

              {/* Audit Trail & Dispatch Status Strip */}
              <div className="bg-slate-50 border border-slate-200 rounded-lg px-3 py-1.5 mb-2.5 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-600 shrink-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="font-bold text-slate-800">
                    Dispatch Summary: <span className="text-emerald-700">{issuingCount} Issuing</span>
                  </span>
                  {shortClosedPreviewCount > 0 && (
                    <span className="inline-flex items-center gap-1 font-bold text-sky-900 bg-sky-50 border border-sky-200 px-2 py-0.5 rounded">
                      {shortClosedPreviewCount} Partial (Remainder Short-Closed)
                    </span>
                  )}
                  {idleCount > 0 && (
                    <span className="inline-flex items-center gap-1 font-bold text-rose-800 bg-rose-50 border border-rose-200 px-2 py-0.5 rounded">
                      <Ban className="w-3 h-3" />
                      {idleCount} Blocked / Will Not Issue (0 Sent)
                    </span>
                  )}
                </div>
                <span className="text-[10.5px] text-slate-500">
                  Real-time stock guard active: shortfall quantities are automatically recorded as <strong>Short-Closed</strong> on {reviewingRequest.requestNoteNumber}.
                </span>
              </div>

              {approvalError && (
                <div className="bg-rose-50 border border-rose-300 text-rose-800 rounded-xl px-3 py-2 mb-2.5 text-xs font-semibold flex items-center gap-2 shrink-0">
                  <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
                  <span>{approvalError}</span>
                </div>
              )}

              {/* REJECTION FORM BANNER (When activated) */}
              {showRejectInline && (
                <div className="bg-rose-50 border border-rose-300 rounded-xl p-3 mb-2.5 space-y-2 shrink-0">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2 text-rose-900 font-bold text-xs">
                      <AlertTriangle className="w-3.5 h-3.5 text-rose-600 shrink-0" />
                      <span>Confirm Rejection of Requisition Note: {reviewingRequest.requestNoteNumber}</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => setShowRejectInline(false)}
                      className="text-xs text-slate-500 hover:text-slate-800 font-semibold"
                    >
                      Close ✕
                    </button>
                  </div>

                  {/* 1-Click Reason chips */}
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="text-[11px] font-bold text-rose-900 mr-1">Quick Reasons:</span>
                    {[
                      `Requested items out of stock at ${sourceWarehouseLabel}`,
                      'Insufficient inventory - pending replenishment',
                      'Duplicate requisition note',
                      'Project on hold / cancelled by management',
                    ].map((chip) => (
                      <button
                        key={chip}
                        type="button"
                        onClick={() => setRejectionReason(chip)}
                        className={`text-[11px] px-2.5 py-0.5 rounded-full border transition-all cursor-pointer ${
                          rejectionReason === chip
                            ? 'bg-rose-700 text-white border-rose-800 font-semibold shadow-2xs'
                            : 'bg-white text-rose-800 border-rose-200 hover:bg-rose-100'
                        }`}
                      >
                        {chip}
                      </button>
                    ))}
                  </div>

                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      value={rejectionReason}
                      onChange={(e) => setRejectionReason(e.target.value)}
                      placeholder="e.g. Items currently unavailable or duplicate requisition"
                      className="flex-1 px-3 py-1.5 border border-rose-300 rounded-lg text-xs bg-white focus:outline-none focus:ring-1 focus:ring-rose-500 font-medium"
                      autoFocus
                    />
                    <button
                      type="button"
                      onClick={handleExecuteReject}
                      className="px-3.5 py-1.5 bg-rose-600 hover:bg-rose-700 text-white rounded-lg text-xs font-bold shadow-xs cursor-pointer transition-colors flex items-center gap-1.5 shrink-0"
                    >
                      <XCircle className="w-3.5 h-3.5 text-white" />
                      <span>Confirm & Reject</span>
                    </button>
                  </div>
                </div>
              )}

              {/* Items Table Container */}
              <div className="border border-slate-200 rounded-xl overflow-x-auto overflow-y-auto min-h-[300px] max-h-[460px] flex-1 mb-2.5 bg-white shadow-2xs">
                <table className="w-full text-sm text-left min-w-[640px]">
                  <thead className="bg-slate-100 text-slate-700 border-b border-slate-200 font-bold text-xs uppercase tracking-wider sticky top-0 z-10">
                    <tr>
                      <th className="py-2.5 px-3.5">Item Code & Material Description</th>
                      <th className="py-2.5 px-3.5 text-right">
                        {isParentBranchSupply
                          ? 'Parent Branch Avail.'
                          : reviewingRequest.requestCategory === 'foc'
                          ? 'Project FOC Pool Avail.'
                          : 'Main Warehouse Avail.'}
                      </th>
                      <th className="py-2.5 px-3.5 text-right">Site Requested</th>
                      <th className="py-2.5 px-3.5 text-right w-52 font-bold text-slate-900">Approved Qty to Dispatch</th>
                      <th className="py-2.5 px-3.5 text-center w-36">Item Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {reviewingRequest.items.map((row) => {
                      const itm = items.find((i) => i.id === row.itemId);
                      const entry = approvalItems.find((a) => a.itemId === row.itemId);
                      const avail = getRequestItemAvailableBalance(reviewingRequest, row.itemId);
                      const isZeroStock = avail <= 0;
                      const isIdle = isZeroStock || Boolean(entry?.willNotIssue);
                      const approvedVal = isIdle ? 0 : (entry?.approvedQty ?? row.requestedQty);
                      const approvedNum = Number(approvedVal || 0);
                      const isExceeding = !isIdle && approvedNum > avail;
                      const isPartialStock = !isZeroStock && avail < row.requestedQty;
                      const shortClosedPreview =
                        !isIdle && !isExceeding && approvedNum > 0 && approvedNum < row.requestedQty
                          ? Number((row.requestedQty - approvedNum).toFixed(4))
                          : 0;
                      const isRowSerialized = Boolean(itm && isSerializedAssetItem(itm));

                      return (
                        <React.Fragment key={row.itemId}>
                        <tr
                          className={`transition-colors ${
                            isZeroStock
                              ? 'bg-rose-50/75 hover:bg-rose-50 border-l-4 border-l-rose-600'
                              : isExceeding
                              ? 'bg-rose-50/60 hover:bg-rose-50 border-l-4 border-l-rose-500'
                              : isIdle
                              ? 'bg-slate-100/80 hover:bg-slate-100 border-l-4 border-l-slate-400'
                              : isPartialStock
                              ? 'bg-amber-50/40 hover:bg-amber-50 border-l-4 border-l-amber-500'
                              : 'hover:bg-slate-50/50 border-l-4 border-l-transparent'
                          }`}
                        >
                          <td className="py-3 px-3.5">
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <span className="font-mono font-bold text-slate-900 bg-slate-100 px-1.5 py-0.5 rounded text-xs border border-slate-200">
                                {itm?.itemCode}
                              </span>
                              {itm && isMachineryItem(itm) ? (
                                <span className="px-1.5 py-0.5 rounded text-[11px] font-bold bg-amber-100 text-amber-800 border border-amber-200">
                                  🚜 Machinery
                                </span>
                              ) : (
                                <span className="px-1.5 py-0.5 rounded text-[11px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                                  📦 Material
                                </span>
                              )}
                              {isRowSerialized && (
                                <span className="px-1.5 py-0.5 rounded text-[10.5px] font-bold bg-indigo-50 text-indigo-800 border border-indigo-200 uppercase">
                                  Serialized
                                </span>
                              )}
                              {isZeroStock ? (
                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-extrabold bg-rose-100 text-rose-800 border border-rose-300">
                                  <Ban className="w-3 h-3 text-rose-700" />
                                  Out of Stock – Cannot Dispatch
                                </span>
                              ) : isIdle ? (
                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-bold bg-amber-100 text-amber-900 border border-amber-300">
                                  <PauseCircle className="w-3 h-3 text-amber-700" />
                                  Will Not Issue (Idle)
                                </span>
                              ) : null}
                              {reviewingRequest.requestCategory === 'foc' && (() => {
                                const rowClient =
                                  (reviewingRequest.focProjectId
                                    ? getClientFreeStockBalance(reviewingRequest.focProjectId, row.itemId).clientName
                                    : '') ||
                                  reviewingRequest.focClientName ||
                                  '';
                                if (!rowClient) return null;
                                return (
                                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-extrabold bg-purple-100 text-purple-900 border border-purple-300">
                                    🎁 Client: {rowClient}
                                  </span>
                                );
                              })()}
                            </div>
                            <div className={`text-sm font-bold mt-1 ${isIdle ? 'text-slate-500' : 'text-slate-900'}`}>
                              {itm?.itemName}
                            </div>
                            {itm?.description && (
                              <div className="text-xs text-slate-500 italic line-clamp-1 max-w-[260px]">{itm.description}</div>
                            )}
                          </td>
                          <td className="py-2.5 px-3 text-right font-mono whitespace-nowrap">
                            <div className={`flex flex-col items-end ${isIdle && !isZeroStock ? 'opacity-65' : ''}`}>
                              <span className={`font-bold ${isZeroStock ? 'text-rose-700 bg-rose-100 px-1.5 py-0.5 rounded border border-rose-300' : isPartialStock ? 'text-amber-700' : 'text-emerald-700'}`}>
                                {formatNumber(avail)} {itm?.unit}
                              </span>
                              {isZeroStock ? (
                                <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-extrabold bg-rose-600 text-white mt-0.5">
                                  OUT OF STOCK
                                </span>
                              ) : isPartialStock ? (
                                <span className="inline-flex items-center gap-1 px-1.5 py-0.2 rounded text-[10px] font-bold bg-amber-100 text-amber-800 border border-amber-300 mt-0.5">
                                  Partial Stock
                                </span>
                              ) : (
                                <span className="inline-flex items-center gap-0.5 text-[10px] text-emerald-700 font-semibold mt-0.5">
                                  <CheckCircle className="w-2.5 h-2.5" /> In Stock
                                </span>
                              )}
                            </div>
                          </td>
                          <td className="py-2.5 px-3 text-right font-mono font-bold text-slate-700 whitespace-nowrap">
                            {formatNumber(row.requestedQty)} <span className="text-[10px] text-slate-400 font-normal">{itm?.unit}</span>
                          </td>
                          <td className="py-2.5 px-3 text-right">
                            {isZeroStock ? (
                              <div className="flex flex-col items-end gap-1">
                                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-rose-100 border border-rose-300 text-rose-800 text-xs font-mono font-extrabold">
                                  <Ban className="w-3.5 h-3.5 text-rose-700" />
                                  0 {itm?.unit} · Blocked
                                </span>
                                <span className="text-[10px] font-semibold text-rose-700">
                                  Out of Stock – Cannot Dispatch
                                </span>
                              </div>
                            ) : isIdle ? (
                              <div className="flex flex-col items-end gap-1">
                                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-slate-200/80 border border-slate-300 text-slate-600 text-xs font-mono font-bold">
                                  0 {itm?.unit} · Not Issuing
                                </span>
                                <span className="text-[10px] text-slate-500">
                                  Short-Closed ({formatNumber(row.requestedQty)} {itm?.unit})
                                </span>
                              </div>
                            ) : (
                              <div className="flex flex-col items-end gap-1">
                                <div className="flex items-center gap-1.5 justify-end">
                                  <input
                                    type="number"
                                    min="0"
                                    max={avail}
                                    step={isRowSerialized ? '1' : 'any'}
                                    value={approvedVal}
                                    onChange={(e) => {
                                      setApprovalError('');
                                      const val = e.target.value === '' ? '' : Number(e.target.value);
                                      setApprovalItems((prev) =>
                                        prev.map((item) =>
                                          item.itemId === row.itemId
                                            ? {
                                                ...item,
                                                approvedQty: val,
                                                willNotIssue: false,
                                                previousApprovedQty:
                                                  typeof val === 'number' && val > 0 ? val : item.previousApprovedQty,
                                                serialNumbers: (item.serialNumbers || []).slice(
                                                  0,
                                                  Math.max(0, Math.floor(Number(val) || 0))
                                                ),
                                              }
                                            : item
                                        )
                                      );
                                    }}
                                    placeholder="0"
                                    className={`w-24 px-2 py-1.5 border rounded-lg text-xs font-mono font-bold text-right focus:outline-none transition-all ${
                                      isExceeding
                                        ? 'border-2 border-rose-500 bg-rose-50 text-rose-900 focus:ring-2 focus:ring-rose-500'
                                        : approvedNum === 0
                                        ? 'border-amber-300 bg-amber-50/60 text-amber-800 focus:ring-2 focus:ring-amber-500'
                                        : 'border-slate-300 focus:ring-2 focus:ring-slate-900 bg-white'
                                    }`}
                                    title={`Enter approved quantity (max ${avail} ${itm?.unit || ''})`}
                                  />
                                  <span className="text-[11px] text-slate-500">{itm?.unit}</span>
                                </div>

                                {/* Quick Presets */}
                                <div className="flex items-center gap-1">
                                  {row.requestedQty <= avail && (
                                    <button
                                      type="button"
                                      onClick={() => {
                                        setApprovalError('');
                                        setApprovalItems((prev) =>
                                          prev.map((item) =>
                                            item.itemId === row.itemId
                                              ? {
                                                  ...item,
                                                  approvedQty: row.requestedQty,
                                                  willNotIssue: false,
                                                  previousApprovedQty: row.requestedQty,
                                                }
                                              : item
                                          )
                                        );
                                      }}
                                      className="px-1.5 py-0.5 text-[10px] bg-slate-100 hover:bg-slate-200 text-slate-700 rounded font-medium transition-colors cursor-pointer"
                                      title="Approve full requested quantity"
                                    >
                                      Full
                                    </button>
                                  )}
                                  {avail > 0 && (isExceeding || avail < row.requestedQty) && (
                                    <button
                                      type="button"
                                      onClick={() => {
                                        setApprovalError('');
                                        setApprovalItems((prev) =>
                                          prev.map((item) =>
                                            item.itemId === row.itemId
                                              ? {
                                                  ...item,
                                                  approvedQty: avail,
                                                  willNotIssue: false,
                                                  previousApprovedQty: avail,
                                                }
                                              : item
                                          )
                                        );
                                      }}
                                      className="px-2 py-0.5 text-[10px] bg-amber-600 hover:bg-amber-700 text-white rounded font-bold transition-colors cursor-pointer shadow-2xs"
                                      title="Dispatch exact available stock and short-close remaining shortfall"
                                    >
                                      Send Avail Only ({formatNumber(avail)})
                                    </button>
                                  )}
                                  <button
                                    type="button"
                                    onClick={() => handleToggleWillNotIssue(row.itemId)}
                                    className="px-1.5 py-0.5 text-[10px] rounded transition-colors cursor-pointer bg-slate-100 hover:bg-amber-100 text-slate-700 hover:text-amber-900"
                                    title="Set 0 & hold as Will Not Issue"
                                  >
                                    0
                                  </button>
                                </div>

                                {isExceeding && (
                                  <span className="text-[10.5px] text-rose-700 font-extrabold">
                                    Blocked: Exceeds available ({formatNumber(avail)} avail)
                                  </span>
                                )}
                                {shortClosedPreview > 0 && (
                                  <span className="text-[10px] text-sky-800 bg-sky-50 border border-sky-200 px-1.5 py-0.5 rounded font-bold">
                                    Short-Closed: {formatNumber(shortClosedPreview)} {itm?.unit} unfulfilled
                                  </span>
                                )}
                              </div>
                            )}
                          </td>

                          {/* Reversible Will Not Issue / Restore Item Action (strictly locked when 0 stock) */}
                          <td className="py-2.5 px-3 text-center whitespace-nowrap">
                            {isZeroStock ? (
                              <span
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 bg-rose-100 text-rose-800 border border-rose-300 rounded-lg text-[11px] font-bold cursor-not-allowed opacity-90"
                                title="Cannot dispatch or restore while available stock is 0"
                              >
                                <Ban className="w-3 h-3 text-rose-700" />
                                <span>Blocked (0 Stock)</span>
                              </span>
                            ) : isIdle ? (
                              <button
                                type="button"
                                onClick={() => handleToggleWillNotIssue(row.itemId)}
                                className="px-2.5 py-1.5 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-300 rounded-lg text-[11px] font-bold flex items-center gap-1 transition-all cursor-pointer mx-auto shadow-2xs active:scale-95"
                                title="Restore this item (capped to available stock)"
                              >
                                <RotateCcw className="w-3 h-3 text-emerald-700" />
                                <span>Restore</span>
                              </button>
                            ) : (
                              <button
                                type="button"
                                onClick={() => handleToggleWillNotIssue(row.itemId)}
                                className="px-2.5 py-1.5 bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-300 rounded-lg text-[11px] font-bold flex items-center gap-1 transition-all cursor-pointer mx-auto shadow-2xs active:scale-95"
                                title="Hold this item as Will Not Issue (keeps item on Request Note at 0 without deleting)"
                              >
                                <PauseCircle className="w-3 h-3 text-amber-700" />
                                <span>Will Not Issue</span>
                              </button>
                            )}
                          </td>
                        </tr>
                        {isRowSerialized && !isIdle && !isExceeding && approvedNum > 0 && (
                          <tr className="bg-slate-50/75">
                            <td colSpan={5} className="p-3">
                              <SerialUnitSelector
                                itemId={row.itemId}
                                itemName={itm?.itemName}
                                locationType={sourceLocType}
                                locationId={sourceLocId}
                                locationLabel={sourceWarehouseLabel}
                                requiredQty={Math.floor(approvedNum)}
                                selectedSerials={entry?.serialNumbers || []}
                                onChange={(nextSerials) => {
                                  setApprovalError('');
                                  setApprovalItems((prev) =>
                                    prev.map((item) =>
                                      item.itemId === row.itemId ? { ...item, serialNumbers: nextSerials } : item
                                    )
                                  );
                                }}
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

              {/* Dispatch Notes */}
              <div className="mb-2 shrink-0">
                <label className="block text-[11px] font-semibold text-slate-700 mb-0.5">Dispatch Notes / Remarks</label>
                <input
                  type="text"
                  value={approvalNotes}
                  onChange={(e) => setApprovalNotes(e.target.value)}
                  placeholder="e.g. Dispatched via convoy Flatbed Truck T-08. ETA tomorrow morning."
                  className="w-full px-3 py-1.5 border border-slate-300 rounded-lg text-xs focus:outline-none focus:ring-1 focus:ring-slate-900 bg-slate-50 focus:bg-white"
                />
              </div>

              {/* Bottom Action Bar */}
              <div className="pt-3 border-t border-slate-200 flex flex-col sm:flex-row items-center justify-between gap-3">
                {!showRejectInline ? (
                  <button
                    type="button"
                    onClick={() => {
                      setShowRejectInline(true);
                      setRejectionReason(approvalNotes || 'Requested items unavailable at Central Warehouse');
                    }}
                    className="w-full sm:w-auto px-3.5 py-2 rounded-lg text-xs font-bold text-rose-700 hover:bg-rose-50 border border-rose-200 transition-colors flex items-center justify-center gap-1.5 cursor-pointer"
                    title="Reject this requisition with reason"
                  >
                    <XCircle className="w-3.5 h-3.5 text-rose-600" />
                    <span>Reject Entire Request</span>
                  </button>
                ) : (
                  <div />
                )}

                <div className="flex items-center justify-end gap-2 w-full sm:w-auto ml-auto">
                  <button
                    type="button"
                    onClick={() => {
                      setReviewingRequest(null);
                      setShowRejectInline(false);
                      setApprovalError('');
                    }}
                    className="px-4 py-2 border border-slate-300 rounded-lg text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={handleConfirmApproval}
                    disabled={isSubmittingReqAction || issuingCount === 0 || exceedingCount > 0 || incompleteSerialsCount > 0}
                    className={`px-5 py-2 rounded-lg text-xs font-bold shadow-xs transition-colors flex items-center gap-1.5 ${
                      issuingCount === 0 || exceedingCount > 0 || incompleteSerialsCount > 0
                        ? 'bg-slate-200 text-slate-500 cursor-not-allowed'
                        : 'bg-emerald-700 hover:bg-emerald-800 text-white cursor-pointer'
                    }`}
                    title={
                      exceedingCount > 0
                        ? 'Dispatch blocked: reduce quantities or click "Send Available Only"'
                        : incompleteSerialsCount > 0
                        ? `Select exact Serial Numbers for ${incompleteSerialsCount} serialized item(s)`
                        : issuingCount === 0
                        ? 'Approve at least one in-stock item or click Reject Entire Request'
                        : 'Approve issued items and record Request Note'
                    }
                  >
                    <CheckCircle className={`w-4 h-4 ${issuingCount === 0 || exceedingCount > 0 || incompleteSerialsCount > 0 ? 'text-slate-400' : 'text-emerald-200'}`} />
                    <span>
                      {exceedingCount > 0
                        ? 'Blocked (Exceeds Stock)'
                        : incompleteSerialsCount > 0
                        ? `Select Serials (${incompleteSerialsCount} Pending)`
                        : shortClosedPreviewCount > 0
                        ? 'Approve Partial & Short-Close Rest'
                        : 'Approve & Issue Request Note'}
                    </span>
                  </button>
                </div>
              </div>
            </div>
          </div>
        );
      })()}

      {/* EDIT RECEIVED AMOUNT & ACCEPT MODAL (Site Admin) */}
      {acceptingRequest && (() => {
        const issuedRows = acceptingRequest.items.filter(
          (r) => !r.willNotIssue && (r.approvedQty ?? r.requestedQty) > 0
        );
        const heldRowsCount = acceptingRequest.items.length - issuedRows.length;
        const hasExceedingReceived = issuedRows.some((row) => {
          const dispatchedQty = Math.max(0, Number(row.approvedQty ?? row.requestedQty) || 0);
          const rv = Number(receivedItems.find((r) => r.itemId === row.itemId)?.receivedQty ?? dispatchedQty);
          return !Number.isFinite(rv) || rv < 0 || rv > dispatchedQty;
        });
        const hasIncompleteReceivedSerials = issuedRows.some((row) => {
          const dispSNs = row.serialNumbers || [];
          if (dispSNs.length === 0) return false;
          const recRow = receivedItems.find((r) => r.itemId === row.itemId);
          const rv = Number(recRow?.receivedQty ?? dispSNs.length);
          if (rv <= 0 || rv >= dispSNs.length) return false;
          if (!Number.isInteger(rv)) return true;
          return (recRow?.receivedSerialNumbers || []).length !== rv;
        });
        const destSiteObj = sites.find((s) => s.id === acceptingRequest.siteId);
        const destLocType = destSiteObj && isSubSite(destSiteObj) ? ('Sub-Site' as const) : ('Region' as const);

        return (
          <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4 backdrop-blur-xs overflow-y-auto">
            <div className="bg-white rounded-xl shadow-2xl max-w-2xl w-full p-6 border border-slate-200 my-auto max-h-[92vh] overflow-y-auto">
              <div className="flex items-center justify-between border-b border-slate-200 pb-3 mb-4">
                <div className="flex items-center gap-2">
                  <FileCheck2 className="w-5 h-5 text-emerald-700" />
                  <h3 className="font-semibold text-base text-slate-900">
                    Verify & Edit Received Amount ({acceptingRequest.requestNoteNumber})
                  </h3>
                </div>
                <button
                  onClick={() => {
                    setAcceptingRequest(null);
                    setAcceptanceError('');
                  }}
                  className="p-1 text-slate-400 hover:text-slate-700"
                >
                  ✕
                </button>
              </div>

              <p className="text-xs text-slate-600 mb-3">
                Site Admin Receiving Verification: Check physical count delivered to the site gate. Received quantity cannot exceed the dispatched quantity. For partial serialized deliveries, select the exact Serial Numbers physically received.
              </p>

              {heldRowsCount > 0 && (
                <div className="mb-3 px-3 py-2 rounded-lg bg-amber-50 border border-amber-200 text-[11px] text-amber-900 font-medium">
                  Note: <strong>{heldRowsCount}</strong> item(s) on {acceptingRequest.requestNoteNumber} were Out of Stock / Will Not Issue during approval and are excluded from this site delivery.
                </div>
              )}

              {acceptanceError && (
                <div className="mb-3 px-3 py-2 rounded-lg bg-rose-50 border border-rose-300 text-xs text-rose-800 font-semibold flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
                  <span>{acceptanceError}</span>
                </div>
              )}

              <div className="border border-slate-200 rounded-lg overflow-hidden mb-4">
                <table className="w-full text-sm text-left">
                  <thead className="bg-slate-50 text-slate-700 border-b border-slate-200 text-xs font-bold uppercase tracking-wider">
                    <tr>
                      <th className="py-2.5 px-3.5">Material Description</th>
                      <th className="py-2.5 px-3.5 text-center">Unit</th>
                      <th className="py-2.5 px-3.5 text-right">Dispatched Qty</th>
                      <th className="py-2.5 px-3.5 text-right">Actually Received Qty</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {issuedRows.map((row) => {
                      const itm = items.find((i) => i.id === row.itemId);
                      const dispatchedQty = Math.max(0, Number(row.approvedQty ?? row.requestedQty) || 0);
                      const recEntry = receivedItems.find((r) => r.itemId === row.itemId);
                      const recvVal = recEntry?.receivedQty ?? dispatchedQty;
                      const recvNum = Number(recvVal || 0);
                      const isRecvOver = recvNum > dispatchedQty || recvNum < 0;
                      const dispatchedSerials = row.serialNumbers || [];
                      const needsPartialSerialSelection =
                        dispatchedSerials.length > 0 && recvNum > 0 && recvNum < dispatchedSerials.length;
                      const dispatchedUnitObjects = dispatchedSerials.map((sn) => {
                        const existing = serializedUnits.find(
                          (u) => u.serialNumber.toUpperCase() === sn.toUpperCase()
                        );
                        return (
                          existing || {
                            id: `disp-${row.itemId}-${sn}`,
                            itemId: row.itemId,
                            itemCode: itm?.itemCode || 'ITEM',
                            itemName: itm?.itemName || 'Item',
                            category: itm?.category || 'General',
                            serialNumber: sn,
                            status: 'Active' as const,
                            currentLocationType: 'HQ' as const,
                            currentLocationId: 'MAIN',
                            currentLocationName: 'In-Transit',
                            receivedDate: getCountryTodayIsoDate(),
                            createdAt: new Date().toISOString(),
                          }
                        );
                      });

                      return (
                        <React.Fragment key={row.itemId}>
                          <tr className={isRecvOver ? 'bg-rose-50/70' : ''}>
                            <td className="py-3 px-3.5">
                              <div className="flex items-center gap-1.5 flex-wrap">
                                <span className="font-mono font-bold text-slate-900 bg-slate-100 px-1.5 py-0.5 rounded text-xs border border-slate-200">
                                  {itm?.itemCode}
                                </span>
                                {itm && isMachineryItem(itm) ? (
                                  <span className="px-1.5 py-0.5 rounded text-[11px] font-bold bg-amber-100 text-amber-800 border border-amber-200">
                                    🚜 Machinery
                                  </span>
                                ) : (
                                  <span className="px-1.5 py-0.5 rounded text-[11px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                                    📦 Material
                                  </span>
                                )}
                              </div>
                              <div className="text-sm font-bold text-slate-900 mt-1">{itm?.itemName}</div>
                              {dispatchedSerials.length > 0 && (
                                <div className="mt-1 flex flex-wrap gap-1">
                                  {dispatchedSerials.map((sn) => (
                                    <span
                                      key={sn}
                                      className="inline-flex items-center px-1.5 py-0.5 rounded bg-indigo-50 text-indigo-800 border border-indigo-200 font-mono text-[10px] font-bold"
                                    >
                                      {sn}
                                    </span>
                                  ))}
                                </div>
                              )}
                            </td>
                            <td className="py-3 px-3.5 text-center font-medium text-slate-600">{itm?.unit}</td>
                            <td className="py-3 px-3.5 text-right font-mono font-bold text-slate-600">
                              {formatNumber(dispatchedQty)}
                            </td>
                            <td className="py-2.5 px-3 text-right">
                              <div className="flex flex-col items-end gap-1">
                                <input
                                  type="number"
                                  min="0"
                                  max={dispatchedQty}
                                  step={dispatchedSerials.length > 0 ? '1' : 'any'}
                                  value={recvVal}
                                  onChange={(e) => {
                                    setAcceptanceError('');
                                    const val = e.target.value === '' ? '' : Number(e.target.value);
                                    setReceivedItems((prev) =>
                                      prev.map((item) => {
                                        if (item.itemId !== row.itemId) return item;
                                        const nextNum = Number(val || 0);
                                        const nextSNs =
                                          dispatchedSerials.length > 0 && nextNum === dispatchedSerials.length
                                            ? [...dispatchedSerials]
                                            : nextNum <= 0
                                            ? []
                                            : (item.receivedSerialNumbers || []).slice(0, Math.floor(nextNum));
                                        return { ...item, receivedQty: val, receivedSerialNumbers: nextSNs };
                                      })
                                    );
                                  }}
                                  placeholder="0"
                                  className={`w-24 px-2 py-1 border rounded text-xs font-mono font-bold text-right focus:outline-none ${
                                    isRecvOver
                                      ? 'border-2 border-rose-500 bg-rose-50 text-rose-900 focus:ring-2 focus:ring-rose-500'
                                      : 'border-emerald-400 bg-emerald-50/40 focus:ring-2 focus:ring-emerald-600'
                                  }`}
                                  required
                                />
                                {isRecvOver && (
                                  <span className="text-[10px] font-bold text-rose-700">
                                    Max {formatNumber(dispatchedQty)} allowed
                                  </span>
                                )}
                              </div>
                            </td>
                          </tr>
                          {needsPartialSerialSelection && (
                            <tr className="bg-amber-50/40">
                              <td colSpan={4} className="p-3">
                                <SerialUnitSelector
                                  itemId={row.itemId}
                                  itemName={itm?.itemName}
                                  locationType={destLocType}
                                  locationId={acceptingRequest.siteId}
                                  locationLabel={`Dispatched Shipment ${acceptingRequest.requestNoteNumber}`}
                                  requiredQty={Math.floor(recvNum)}
                                  selectedSerials={recEntry?.receivedSerialNumbers || []}
                                  onChange={(nextSerials) => {
                                    setAcceptanceError('');
                                    setReceivedItems((prev) =>
                                      prev.map((item) =>
                                        item.itemId === row.itemId
                                          ? { ...item, receivedSerialNumbers: nextSerials }
                                          : item
                                      )
                                    );
                                  }}
                                  availableUnitsOverride={dispatchedUnitObjects}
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

              <div className="mb-4">
                <label className="block text-xs font-semibold text-slate-700 mb-1">Receiving Remarks / Notes</label>
                <textarea
                  value={acceptanceNotes}
                  onChange={(e) => setAcceptanceNotes(e.target.value)}
                  placeholder="e.g. Unloaded and verified at Gate 3. Packaging intact."
                  rows={2}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs focus:outline-none"
                />
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => {
                    setAcceptingRequest(null);
                    setAcceptanceError('');
                  }}
                  className="px-4 py-2 border border-slate-300 rounded-lg text-xs font-medium text-slate-700 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleConfirmAcceptance}
                  disabled={isSubmittingReqAction || hasExceedingReceived || hasIncompleteReceivedSerials}
                  className={`px-4 py-2 rounded-lg text-xs font-semibold shadow-xs ${
                    hasExceedingReceived || hasIncompleteReceivedSerials
                      ? 'bg-slate-200 text-slate-500 cursor-not-allowed'
                      : 'bg-emerald-700 hover:bg-emerald-800 text-white cursor-pointer'
                  }`}
                >
                  {hasExceedingReceived
                    ? 'Exceeds Dispatched Qty'
                    : hasIncompleteReceivedSerials
                    ? 'Select Received Serials'
                    : 'Accept & Update Site Inventory'}
                </button>
              </div>
            </div>
          </div>
        );
      })()}

      {/* SENDER-SIDE IN-TRANSIT DISCREPANCY RESOLUTION MODAL (Audit C10) */}
      {discrepancyActionTarget && (() => {
        const { req, mode } = discrepancyActionTarget;
        const isReturn = mode === 'Confirmed Return to Stock';
        const shortRows = (req.items || []).filter((r) => {
          const disp = r.willNotIssue ? 0 : Math.max(0, Number(r.approvedQty ?? r.requestedQty) || 0);
          const rec = Math.max(0, Number(r.receivedQty ?? disp) || 0);
          return disp - rec > 0 || (r.discrepancySerialNumbers && r.discrepancySerialNumbers.length > 0);
        });
        return (
          <div className="fixed inset-0 z-50 bg-slate-900/65 backdrop-blur-xs flex items-center justify-center p-4">
            <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 max-w-lg w-full overflow-hidden">
              <div
                className={`px-5 py-4 text-white flex items-center justify-between ${
                  isReturn ? 'bg-sky-800' : 'bg-rose-800'
                }`}
              >
                <div className="flex items-center gap-2.5">
                  {isReturn ? <RotateCcw className="w-5 h-5" /> : <AlertTriangle className="w-5 h-5" />}
                  <div>
                    <h3 className="text-sm font-bold">
                      {isReturn ? 'Confirm Physical Return to Sender Stock' : 'Write Off Short Stock as Transit Loss / Damage'}
                    </h3>
                    <p className="text-[11px] text-white/80">
                      {req.requestNoteNumber} · Sender: {req.sourceSiteName || 'Main Central Warehouse'}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  disabled={isResolvingDiscrepancy}
                  onClick={() => setDiscrepancyActionTarget(null)}
                  className="p-1 rounded-lg hover:bg-white/10 text-white cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="p-5 space-y-4">
                {discrepancyError && (
                  <div className="p-2.5 rounded-lg bg-rose-50 border border-rose-200 text-xs font-semibold text-rose-700">
                    {discrepancyError}
                  </div>
                )}

                <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-3 space-y-2">
                  <div className="text-[11px] font-bold text-amber-900 uppercase tracking-wide">
                    Unreceived Short Items ({shortRows.length})
                  </div>
                  {shortRows.map((row) => {
                    const itm = items.find((i) => i.id === row.itemId);
                    const disp = Math.max(0, Number(row.approvedQty ?? row.requestedQty) || 0);
                    const rec = Math.max(0, Number(row.receivedQty ?? disp) || 0);
                    const shortQty = Math.max(0, Number((row.shortQty ?? disp - rec).toFixed(4)));
                    return (
                      <div key={row.itemId} className="text-xs text-slate-800 border-t border-amber-200/70 pt-1.5 first:border-0 first:pt-0">
                        <div className="flex items-center justify-between gap-2 font-semibold">
                          <span>
                            [{itm?.itemCode || row.itemId}] {itm?.itemName || 'Item'}
                          </span>
                          <span className="font-mono text-amber-900 font-bold">
                            Short: {formatNumber(shortQty)} {itm?.unit || 'units'}
                          </span>
                        </div>
                        {row.discrepancySerialNumbers && row.discrepancySerialNumbers.length > 0 && (
                          <div className="text-[11px] text-amber-800 font-mono mt-0.5">
                            Locked Serials: {row.discrepancySerialNumbers.join(', ')}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>

                <p className="text-xs text-slate-600 leading-relaxed">
                  {isReturn
                    ? 'Confirming physical return will restore the unreceived short quantity to the sender warehouse balance and re-activate any locked In-Transit Discrepancy serial numbers at the sender.'
                    : 'Writing off as Transit Loss/Damage will permanently keep the short quantity deducted from sender stock, mark any unreceived serial numbers as Scrapped, and record this write-off in the Audit Trail.'}
                </p>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Resolution Notes / Investigation Reference
                  </label>
                  <textarea
                    rows={2}
                    value={discrepancyNotes}
                    onChange={(e) => setDiscrepancyNotes(e.target.value)}
                    placeholder={
                      isReturn
                        ? 'e.g., Driver returned 2 undelivered cartons to Central Yard gate...'
                        : 'e.g., Damaged during road transit; transport incident report #TR-204...'
                    }
                    className="w-full px-3 py-2 text-xs border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-slate-900"
                  />
                </div>

                <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
                  <button
                    type="button"
                    disabled={isResolvingDiscrepancy}
                    onClick={() => setDiscrepancyActionTarget(null)}
                    className="px-4 py-2 rounded-xl text-xs font-bold text-slate-600 bg-slate-100 hover:bg-slate-200 cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    disabled={isResolvingDiscrepancy}
                    onClick={() => {
                      if (isResolvingDiscrepancy) return;
                      setIsResolvingDiscrepancy(true);
                      setDiscrepancyError('');
                      try {
                        const res = resolveTransferDiscrepancy(req.id, mode, discrepancyNotes);
                        if (!res.success) {
                          setDiscrepancyError(res.message);
                          return;
                        }
                        setDiscrepancyActionTarget(null);
                      } finally {
                        setIsResolvingDiscrepancy(false);
                      }
                    }}
                    className={`px-4 py-2 rounded-xl text-xs font-bold text-white shadow-sm cursor-pointer disabled:opacity-50 ${
                      isReturn ? 'bg-sky-700 hover:bg-sky-800' : 'bg-rose-600 hover:bg-rose-700'
                    }`}
                  >
                    {isResolvingDiscrepancy
                      ? 'Processing...'
                      : isReturn
                      ? 'Confirm Physical Return to Stock'
                      : 'Confirm Write-Off as Transit Loss'}
                  </button>
                </div>
              </div>
            </div>
          </div>
        );
      })()}

      {/* PRINTABLE OFFICIAL REQUEST NOTE MODAL */}
      {selectedRequestForPrint && (
        <PrintableDocumentModal
          document={{ type: 'REQUEST_NOTE', data: selectedRequestForPrint }}
          onClose={() => setSelectedRequestForPrint(null)}
        />
      )}
        </div>
      )}
    </div>
  );
};
