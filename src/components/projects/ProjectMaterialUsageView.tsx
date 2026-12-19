import React, { useState, useEffect, useRef } from 'react';
import {
  FolderKanban,
  Plus,
  Trash2,
  Printer,
  Download,
  CheckCircle2,
  Users2,
  Building,
  Building2,
  Boxes,
  AlertTriangle,
  FileText,
  Clock,
  Layers,
  Search,
  Calendar,
  UserCheck,
  Compass,
  Edit2,
  ArrowRight,
  Filter,
  Check,
  Package,
  X,
  FileSpreadsheet,
  Info,
  Phone,
  Hash,
  FolderPlus,
  Target,
  Lock,
  Shield,
  Gift,
  ScanLine,
  MapPin,
  PenTool,
  ClipboardCheck,
} from 'lucide-react';
import { useStock } from '../../context/StockContext';
import {
  FocReconciliationClosureModal,
  MandatoryFocReconciliationBanner,
  FocReconciliationModalMode,
} from './FocReconciliationClosureModal';
import {
  ProjectMaterialUsage,
  ProjectUsageItemRow,
  ProjectType,
  ProjectApprovalStage,
  PROJECT_APPROVAL_STAGES,
  Team,
  Item,
  isSuperAdmin,
  isCentralOrAllSiteAdmin,
  isUserAllSites,
  getUserAssignedSiteIds,
  userHasSiteAccess,
  isTelecomNewConnectionSection,
  sortSitesHierarchically,
  formatSiteHierarchyLabel,
} from '../../types';
import { formatNumber, formatCurrency, formatDateTime, exportToCsv } from '../../utils/exportUtils';
import {
  formatIsoToCountryYyyyMmDd,
  getCountryTodayIsoDate,
  pickBestTimestamp,
  resolveTimestampForDateInput,
} from '../../utils/countryTimezoneUtils';
import { printHtmlElement, downloadElementAsPdf } from '../../utils/printUtils';
import { resolveSignerInfo } from '../../utils/signatureUtils';
import { isDiscreteUnit } from '../../utils/quantityUnitUtils';
import { PrintableDocumentModal } from '../common/PrintableDocumentModal';
import { SplitActionButton } from '../common/SplitActionButton';
import { RibbonButton } from '../common/RibbonButton';
import { BarcodeScannerModal } from '../common/BarcodeScannerModal';
import {
  useUsbBarcodeScanner,
  matchItemByScannedCode,
  playScanBeep,
} from '../../utils/barcodeUtils';
import {
  COUNTRY_PHONE_RULES,
  enforceCountryPhoneInput,
  detectActivePhoneCountry,
  analyzeCountryPhone,
  matchCountryByDialPrefix,
} from '../../utils/phoneCountryUtils';
import { PhoneCountryBadge } from '../common/PhoneCountryBadge';
import { TablePaginationBar, usePagination, DEFAULT_PAGE_SIZE } from '../common/TablePaginationBar';
import { getTemporaryAssignmentBadgeLabel } from '../../utils/teamAssignmentUtils';
import {
  getEffectiveSectionCoreLabels,
  getEffectiveSectionCustomFields,
  getEffectiveCard1WorkAreaMeta,
} from '../../utils/sectionTemplates';
import { isSerializedAssetItem } from '../../utils/itemTypeUtils';
import { SerialUnitSelector } from '../common/SerialUnitSelector';
import {
  computeAvailableFocDrums,
  isBulkCableMeterUnit,
  isSltClientSelection,
  getDrumFieldLabel,
} from '../../utils/focReconciliationUtils';

interface ItemEntryRow {
  itemId: string;
  quantity: number | '';
  wastageQuantity?: number | '';
  remark?: string;
  drumNumber?: string;
  serialNumbers?: string[];
}

interface ProjectMaterialUsageViewProps {
  onNavigate?: (tab: string) => void;
}

export const ProjectMaterialUsageView: React.FC<ProjectMaterialUsageViewProps> = ({ onNavigate }) => {
  const {
    sites,
    activeSites,
    teams,
    activeTeams,
    items,
    activeItems,
    activeProjects,
    projects,
    projectTypes,
    activeProjectTypes,
    projectUsages,
    currentUser,
    actorDisplayName,
    getTeamInHandStock,
    getTeamSiteInHandStock,
    logProjectMaterialUsage,
    updateProjectUsage,
    activeUsers,
    addProject,
    updateProject,
    addAuditLog,
    crossProjectRequests,
    createCrossProjectOverrideRequest,
    acceptCrossProjectOverrideRequest,
    rejectCrossProjectOverrideRequest,
    clientFreeIssues,
    getClientFreeStockBalance,
    getProjectFreeStockList,
    getProjectFocReconciliationState,
    activeClients,
    config,
    currentTenant,
    digitalSignatures,
    activeTemplate,
    branchReturns,
  } = useStock();

  const isCentralAdmin = isSuperAdmin(currentUser?.role) || currentUser?.username === 'admin';
  const [adminCrossProjectOverride, setAdminCrossProjectOverride] = useState(false);
  const [focReconciliationModalTarget, setFocReconciliationModalTarget] = useState<{
    projectId: string;
    mode?: FocReconciliationModalMode;
  } | null>(null);

  const [activeTab, setActiveTab] = useState<'log' | 'history' | 'reconciliation'>('log');
  const [selectedUsageForPrint, setSelectedUsageForPrint] = useState<ProjectMaterialUsage | null>(null);
  const [successToast, setSuccessToast] = useState<string | null>(null);
  const [scannerOpen, setScannerOpen] = useState(false);
  const [searchFilter, setSearchFilter] = useState('');
  const [projectFilter, setProjectFilter] = useState('all');
  const [sectionFilter, setSectionFilter] = useState('all');
  const [teamFilter, setTeamFilter] = useState('all');
  const [fullSiteReportProjectId, setFullSiteReportProjectId] = useState<string | null>(null);
  const [isPrintingFullReport, setIsPrintingFullReport] = useState(false);
  const [fullReportPrintNotice, setFullReportPrintNotice] = useState<string | null>(null);
  const [offDigitalSignature, setOffDigitalSignature] = useState<boolean>(
    Boolean(config?.offDigitalSignature)
  );

  // Site selection (supports All Sites, Single Site, and Multiple Assigned Sites)
  const isAllSitesUser = isUserAllSites(currentUser);
  const isSiteRestricted = !isAllSitesUser;
  const userAssignedSiteIds = getUserAssignedSiteIds(currentUser, activeSites);
  const branchSites = sortSitesHierarchically(activeSites);
  const allowedSites = isSiteRestricted
    ? branchSites.filter((s) => userAssignedSiteIds.includes(s.id))
    : branchSites;
  const isSingleSiteLocked = isSiteRestricted && allowedSites.length <= 1;
  const initialSiteId =
    allowedSites.find((s) => !s.isMainWarehouse)?.id ||
    allowedSites[0]?.id ||
    activeSites[0]?.id ||
    '';
  const [selectedSiteId, setSelectedSiteId] = useState<string>(initialSiteId);
  const [isSubmittingUsage, setIsSubmittingUsage] = useState(false);
  const usageSubmitLockRef = React.useRef(false);
  const editSubmitLockRef = React.useRef(false);
  const printDoneTimerRef = React.useRef<number | null>(null);
  const printNoticeTimerRef = React.useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (printDoneTimerRef.current !== null) window.clearTimeout(printDoneTimerRef.current);
      if (printNoticeTimerRef.current !== null) window.clearTimeout(printNoticeTimerRef.current);
    };
  }, []);

  // All active Project Sections (INITIAL_PROJECT_TYPES is empty, so every active section is user/backup-registered)
  const registeredSections = React.useMemo(
    () => activeProjectTypes,
    [activeProjectTypes]
  );

  // Section / Project Type Selection (Step 1)
  const [selectedSectionId, setSelectedSectionId] = useState<string>(registeredSections[0]?.id || '');
  useEffect(() => {
    if (registeredSections.length === 0) {
      if (selectedSectionId !== '') setSelectedSectionId('');
    } else if (!registeredSections.some((pt) => pt.id === selectedSectionId)) {
      setSelectedSectionId(registeredSections[0].id);
    }
  }, [registeredSections, selectedSectionId]);
  const targetSection = registeredSections.find((pt) => pt.id === selectedSectionId);
  const isNewConnectionSection = isTelecomNewConnectionSection(targetSection);
  const activeSectionCoreLabels = React.useMemo(
    () => getEffectiveSectionCoreLabels(targetSection),
    [targetSection]
  );
  const activeSectionCustomFields = React.useMemo(
    () => getEffectiveSectionCustomFields(targetSection),
    [targetSection]
  );
  const card1WorkAreaMeta = React.useMemo(
    () => getEffectiveCard1WorkAreaMeta(targetSection),
    [targetSection]
  );
  const [entryCustomFieldValues, setEntryCustomFieldValues] = useState<Record<string, string>>({});

  // Strict helper to check if a team belongs to the selected Project Section / Type
  const doesTeamMatchSection = React.useCallback(
    (t: Team, secId: string) => {
      if (!secId) return true;
      if (t.projectTypeId) {
        return t.projectTypeId === secId;
      }
      const secObj = activeProjectTypes.find((pt) => pt.id === secId);
      if (t.projectTypeName && secObj) {
        return t.projectTypeName.trim().toLowerCase() === secObj.name.trim().toLowerCase();
      }
      return false;
    },
    [activeProjectTypes]
  );

  // Teams assigned to selected site AND registered under the selected Project Section
  const siteAssignedTeams = activeTeams.filter((t) => t.assignedSiteId === selectedSiteId);
  const availableTeams = siteAssignedTeams.filter((t) => doesTeamMatchSection(t, selectedSectionId));
  const [selectedTeamId, setSelectedTeamId] = useState<string>(availableTeams[0]?.id || '');

  // Keep selectedSiteId synced when active user switches
  useEffect(() => {
    if (allowedSites.length > 0 && !allowedSites.some((s) => s.id === selectedSiteId)) {
      const nextSite = allowedSites.find((s) => !s.isMainWarehouse) || allowedSites[0];
      if (nextSite) {
        setSelectedSiteId(nextSite.id);
        const siteTeams = activeTeams.filter(
          (t) => t.assignedSiteId === nextSite.id && doesTeamMatchSection(t, selectedSectionId)
        );
        const firstTeam = siteTeams[0]?.id || '';
        setSelectedTeamId(firstTeam);
        const tObj = teams.find((t) => t.id === firstTeam);
        setSupervisorName(tObj?.teamLeaderName || '');
      }
    }
  }, [currentUser?.id, allowedSites, selectedSiteId, selectedSectionId, activeTeams, teams, doesTeamMatchSection]);

  useEffect(() => {
    if (availableTeams.length > 0 && !availableTeams.some((t) => t.id === selectedTeamId)) {
      const nextTeam = availableTeams[0];
      setSelectedTeamId(nextTeam.id);
      setSupervisorName(nextTeam.teamLeaderName);
    } else if (availableTeams.length === 0 && selectedTeamId !== '') {
      setSelectedTeamId('');
    }
  }, [selectedSiteId, selectedSectionId, availableTeams, selectedTeamId]);

  // Telecom New Connection / Utility Connection Daily Progress Session Lock & 6-Field States
  const [isNcTeamAreaLocked, setIsNcTeamAreaLocked] = useState<boolean>(false);
  const [ncSessionArea, setNcSessionArea] = useState<string>('');
  const [ncSearchQuery, setNcSearchQuery] = useState<string>('');
  const [ncEntryNumber, setNcEntryNumber] = useState<string>('');
  const [ncEntryOntSerial, setNcEntryOntSerial] = useState<string>('');
  const [ncEntryCustomerName, setNcEntryCustomerName] = useState<string>('');
  const [ncEntryCustomerAddress, setNcEntryCustomerAddress] = useState<string>('');
  const [ncEntryCustomerMobile, setNcEntryCustomerMobile] = useState<string>('');
  const [ncEntryExchangeArea, setNcEntryExchangeArea] = useState<string>('');
  const [ncPhoneCountry, setNcPhoneCountry] = useState<string>(
    () =>
      detectActivePhoneCountry({
        tenantCountry: currentTenant?.country,
        currencySymbol: config?.currencySymbol || currentTenant?.currencySymbol,
      }).name
  );

  // Main Project selection for New Connections (Main Project -> Under New Connections)
  const [ncParentMainProjectId, setNcParentMainProjectId] = useState<string>('');

  // Project Entry Mode ('new' on-the-fly or 'existing')
  const [projectEntryMode, setProjectEntryMode] = useState<'new' | 'existing'>('existing');
  const [newProjectScope, setNewProjectScope] = useState<'individual' | 'sub'>('sub');
  const [newParentProjectId, setNewParentProjectId] = useState<string>('');
  const [entrySubProjectName, setEntrySubProjectName] = useState('');
  const [entryCustomerName, setEntryCustomerName] = useState('');
  const [entryCustomerPhone, setEntryCustomerPhone] = useState('');
  const [entrySiteId, setEntrySiteId] = useState('');
  const [entryReferenceNo, setEntryReferenceNo] = useState('');
  const [entryApprovalStage, setEntryApprovalStage] = useState<ProjectApprovalStage | ''>('');
  const [entryDistrict, setEntryDistrict] = useState('');
  const [entrySubArea, setEntrySubArea] = useState('');
  const [existingProjectFocClientId, setExistingProjectFocClientId] = useState('');
  const [existingScopeFilter, setExistingScopeFilter] = useState<'all' | 'sub' | 'main' | 'individual'>('all');
  const [existingMainParentFilter, setExistingMainParentFilter] = useState<string>('all');

  // Strict helper to check if a project belongs to the selected Project Section / Type
  const doesProjectMatchSection = React.useCallback(
    (p: (typeof activeProjects)[number], secId: string) => {
      if (!secId) return true;
      if (p.projectTypeId) {
        return p.projectTypeId === secId;
      }
      if (p.parentProjectId) {
        const parentObj = activeProjects.find((mp) => mp.id === p.parentProjectId);
        if (parentObj?.projectTypeId) {
          return parentObj.projectTypeId === secId;
        }
      }
      const secObj = activeProjectTypes.find((pt) => pt.id === secId);
      if (p.projectTypeName && secObj) {
        return p.projectTypeName.trim().toLowerCase() === secObj.name.trim().toLowerCase();
      }
      return false;
    },
    [activeProjects, activeProjectTypes]
  );

  // Helper to classify Main Projects strictly within the selected Project Section / Type
  const mainProjectsList = React.useMemo(
    () =>
      activeProjects.filter(
        (p) =>
          doesProjectMatchSection(p, selectedSectionId) &&
          (p.projectScope === 'main' ||
            activeProjects.some(
              (sub) => sub.parentProjectId === p.id && doesProjectMatchSection(sub, selectedSectionId)
            ))
      ),
    [activeProjects, selectedSectionId, doesProjectMatchSection]
  );

  // Candidate Main Projects strictly registered under the currently selected New Connection Section (Telecom, Water, Electrical, Solar)
  const ncCandidateMainProjects = React.useMemo(() => {
    return activeProjects
      .filter((p) => {
        if (p.parentProjectId || p.projectScope === 'sub') return false;
        // STRICT SECTION ISOLATION: Only include Main Projects registered specifically for THIS selected section
        if (!doesProjectMatchSection(p, selectedSectionId)) return false;
        const isUmbrellaMain =
          p.projectScope === 'main' || activeProjects.some((sub) => sub.parentProjectId === p.id);
        const hasFocStock = getProjectFreeStockList(p.id).length > 0;
        // Exclude standalone subscriber NC lines that are neither a Main Project nor a FOC stock holder
        if (p.ncNumber && !isUmbrellaMain && !hasFocStock) return false;
        return isUmbrellaMain || hasFocStock;
      })
      .sort((a, b) => {
        const aFoc = getProjectFreeStockList(a.id).length > 0 ? 1 : 0;
        const bFoc = getProjectFreeStockList(b.id).length > 0 ? 1 : 0;
        return bFoc - aFoc;
      });
  }, [activeProjects, selectedSectionId, doesProjectMatchSection, getProjectFreeStockList]);

  // Subset of Main Projects registered under THIS New Connection section that ACTUALLY have Client FOC (Free Stock) received
  const ncFocMainProjects = React.useMemo(
    () => ncCandidateMainProjects.filter((p) => getProjectFreeStockList(p.id).length > 0),
    [ncCandidateMainProjects, getProjectFreeStockList]
  );

  // Existing Project selection (strictly filtered by selected Project Section / Type)
  const sectionProjects = React.useMemo(() => {
    return activeProjects.filter((p) => {
      if (!doesProjectMatchSection(p, selectedSectionId)) return false;
      const isMain = p.projectScope === 'main' || activeProjects.some((sub) => sub.parentProjectId === p.id);
      const isSub = p.projectScope === 'sub' || Boolean(p.parentProjectId);
      const isIndiv = !isMain && !isSub;

      if (existingScopeFilter === 'sub' && !isSub) return false;
      if (existingScopeFilter === 'main' && !isMain) return false;
      if (existingScopeFilter === 'individual' && !isIndiv) return false;
      if (existingMainParentFilter !== 'all') {
        if (p.id !== existingMainParentFilter && p.parentProjectId !== existingMainParentFilter) return false;
      }
      return true;
    });
  }, [activeProjects, selectedSectionId, existingScopeFilter, existingMainParentFilter, doesProjectMatchSection]);

  // Filtered NC Lines for Telecom / Water / Electric / Solar New Connection search
  // Strictly scoped to the selected New Connection section & excludes umbrella Main Projects
  const filteredNcLines = React.useMemo(() => {
    const ncList = activeProjects
      .filter((p) => {
        if (!doesProjectMatchSection(p, selectedSectionId)) return false;
        const isUmbrellaMain =
          (p.projectScope === 'main' || activeProjects.some((sub) => sub.parentProjectId === p.id)) &&
          !p.ncNumber;
        if (isUmbrellaMain) return false;
        return true;
      })
      .sort((a, b) => {
        if (ncParentMainProjectId) {
          const aUnderMain = a.parentProjectId === ncParentMainProjectId ? 1 : 0;
          const bUnderMain = b.parentProjectId === ncParentMainProjectId ? 1 : 0;
          if (aUnderMain !== bUnderMain) return bUnderMain - aUnderMain;
        }
        return 0;
      });
    const q = ncSearchQuery.trim().toLowerCase();
    if (!q) return ncList;
    return ncList.filter((p) => {
      const matchNc =
        (p.ncNumber && p.ncNumber.toLowerCase().includes(q)) ||
        p.projectId.toLowerCase().includes(q) ||
        (p.siteIdentifier && p.siteIdentifier.toLowerCase().includes(q));
      const matchName =
        p.projectName.toLowerCase().includes(q) ||
        (p.customerName && p.customerName.toLowerCase().includes(q));
      const matchOnt =
        (p.ontSerialNo && p.ontSerialNo.toLowerCase().includes(q)) ||
        (p.referenceNo && p.referenceNo.toLowerCase().includes(q));
      const matchMobile = p.customerPhone && p.customerPhone.toLowerCase().includes(q);
      const matchAddr = p.customerAddress && p.customerAddress.toLowerCase().includes(q);
      const matchArea =
        (p.exchangeArea && p.exchangeArea.toLowerCase().includes(q)) ||
        (p.subArea && p.subArea.toLowerCase().includes(q));
      const matchParent =
        (p.parentProjectCode && p.parentProjectCode.toLowerCase().includes(q)) ||
        (p.parentProjectName && p.parentProjectName.toLowerCase().includes(q));
      return Boolean(matchNc || matchName || matchOnt || matchMobile || matchAddr || matchArea || matchParent);
    });
  }, [activeProjects, selectedSectionId, ncSearchQuery, ncParentMainProjectId, doesProjectMatchSection]);

  const [selectedProjectId, setSelectedProjectId] = useState<string>(
    sectionProjects[0]?.id || ''
  );
  const [showQuickAddNcMainModal, setShowQuickAddNcMainModal] = useState<boolean>(false);
  const [quickNcMainName, setQuickNcMainName] = useState<string>('');
  const [quickNcMainSiteId, setQuickNcMainSiteId] = useState<string>(() =>
    isSiteRestricted
      ? selectedSiteId || allowedSites.find((s) => !s.isMainWarehouse)?.id || ''
      : 'ALL_AREAS'
  );
  const [quickNcMainReferenceNo, setQuickNcMainReferenceNo] = useState<string>('');
  const [quickNcMainApprovalStage, setQuickNcMainApprovalStage] = useState<ProjectApprovalStage | ''>('');

  const targetProject = projects.find((p) => p.id === selectedProjectId) || activeProjects.find((p) => p.id === selectedProjectId);

  const rawCandidateMainId = isNewConnectionSection
    ? ncParentMainProjectId ||
      (targetProject?.parentProjectId ? targetProject.parentProjectId : '') ||
      (targetProject?.projectScope === 'main' ? targetProject.id : '') ||
      ncFocMainProjects[0]?.id ||
      ncCandidateMainProjects[0]?.id ||
      ''
    : '';
  // Ensure the active Main Project strictly belongs to the selected New Connection section
  const effectiveNcMainProjectId =
    rawCandidateMainId && ncCandidateMainProjects.some((mp) => mp.id === rawCandidateMainId)
      ? rawCandidateMainId
      : ncFocMainProjects[0]?.id || ncCandidateMainProjects[0]?.id || '';
  const effectiveNcMainProjectObj = effectiveNcMainProjectId
    ? ncCandidateMainProjects.find((p) => p.id === effectiveNcMainProjectId)
    : undefined;

  // Auto-resolve the Site Area Sub-Project under the active Main Project for the user's selected Site Branch
  const activeSiteObjForNc = sites.find((s) => s.id === selectedSiteId);
  const activeSiteAreaDisplayName = activeSiteObjForNc?.name || 'Selected Area';
  const cleanSiteAreaCodeTag = React.useMemo(
    () =>
      activeSiteAreaDisplayName
        .trim()
        .toUpperCase()
        .replace(/[^A-Z0-9]+/g, '-')
        .replace(/^-+|-+$/g, '')
        .slice(0, 14) || 'AREA',
    [activeSiteAreaDisplayName]
  );

  const expectedAreaSubProjectCode = effectiveNcMainProjectObj
    ? `${effectiveNcMainProjectObj.projectId}-${cleanSiteAreaCodeTag}`
    : `NC-${cleanSiteAreaCodeTag}`;

  const expectedAreaSubProjectName = effectiveNcMainProjectObj
    ? `${activeSiteAreaDisplayName} — ${effectiveNcMainProjectObj.projectName}`
    : `${activeSiteAreaDisplayName} — ${targetSection?.name || 'New Connections'}`;

  // Look up existing Site Area Sub-Project registered under the active Main Project for selectedSiteId
  const existingAreaSubProject = React.useMemo(() => {
    if (!isNewConnectionSection || !selectedSiteId) return undefined;
    if (effectiveNcMainProjectObj) {
      return activeProjects.find(
        (p) =>
          p.parentProjectId === effectiveNcMainProjectObj.id &&
          (p.siteId === selectedSiteId ||
            (p.siteName &&
              p.siteName.trim().toLowerCase() === activeSiteAreaDisplayName.trim().toLowerCase()) ||
            p.projectId.trim().toUpperCase() === expectedAreaSubProjectCode.trim().toUpperCase())
      );
    }
    return activeProjects.find(
      (p) =>
        doesProjectMatchSection(p, selectedSectionId) &&
        p.siteId === selectedSiteId &&
        p.projectScope !== 'main'
    );
  }, [
    isNewConnectionSection,
    selectedSiteId,
    activeSiteAreaDisplayName,
    effectiveNcMainProjectObj,
    activeProjects,
    expectedAreaSubProjectCode,
    doesProjectMatchSection,
    selectedSectionId,
  ]);

  const currentTargetProjId = isNewConnectionSection
    ? existingAreaSubProject?.id || effectiveNcMainProjectId || selectedProjectId
    : projectEntryMode === 'existing'
    ? selectedProjectId
    : newProjectScope === 'sub' && newParentProjectId
    ? newParentProjectId
    : '';

  // For FOC lookup: look up FOC via the Main Project (or the sub-project's parent Main Project)
  const effectiveFocLookupProjectId = isNewConnectionSection
    ? effectiveNcMainProjectId || existingAreaSubProject?.parentProjectId || currentTargetProjId
    : currentTargetProjId;

  const activeTargetProject = isNewConnectionSection
    ? existingAreaSubProject || effectiveNcMainProjectObj || targetProject
    : projectEntryMode === 'existing'
    ? targetProject
    : newProjectScope === 'sub' && newParentProjectId
    ? projects.find((p) => p.id === newParentProjectId) || activeProjects.find((p) => p.id === newParentProjectId)
    : undefined;
  const projectFreeMaterials = effectiveFocLookupProjectId ? getProjectFreeStockList(effectiveFocLookupProjectId) : [];

  // Resolve which Site Branch a Project (or its Parent Main Project) belongs to
  const resolveProjectBranch = React.useCallback(
    (p?: (typeof activeProjects)[number]): { siteId: string; siteName: string } => {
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
      const voucherWithBranch = (clientFreeIssues || []).find(
        (v) =>
          !v.isDeleted &&
          (v.projectId === p.id ||
            v.parentProjectId === p.id ||
            (p.parentProjectId && v.projectId === p.parentProjectId)) &&
          v.assignedSiteId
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
      const candidateName =
        p.siteName || (p.parentProjectId ? projects.find((mp) => mp.id === p.parentProjectId)?.siteName : '');
      if (candidateName) {
        if (candidateName.trim().toUpperCase() === 'ALL AREAS') {
          return { siteId: 'ALL_AREAS', siteName: 'ALL AREAS' };
        }
        const byName = activeSites.find(
          (s) => !s.isMainWarehouse && s.name.trim().toLowerCase() === candidateName.trim().toLowerCase()
        );
        if (byName) return { siteId: byName.id, siteName: byName.name };
      }
      const candidateDist =
        p.district || (p.parentProjectId ? projects.find((mp) => mp.id === p.parentProjectId)?.district : '');
      if (candidateDist) {
        if (candidateDist.trim().toUpperCase() === 'ALL AREAS') {
          return { siteId: 'ALL_AREAS', siteName: 'ALL AREAS' };
        }
        const dLow = candidateDist.trim().toLowerCase();
        const byDist = activeSites.find(
          (s) =>
            !s.isMainWarehouse &&
            (s.name.trim().toLowerCase().includes(dLow) ||
              dLow.includes(s.name.trim().toLowerCase()) ||
              (s.location && s.location.trim().toLowerCase().includes(dLow)))
        );
        if (byDist) return { siteId: byDist.id, siteName: byDist.name };
      }
      return { siteId: '', siteName: candidateName || '' };
    },
    [sites, activeSites, projects, clientFreeIssues]
  );

  const selectedProjectBranch = React.useMemo(
    () => resolveProjectBranch(activeTargetProject),
    [activeTargetProject, resolveProjectBranch]
  );

  // Auto-detect active Client Free Stock (FOC) pools for the selected Section & Area (or ALL AREAS)
  const detectedAreaFocPools = React.useMemo(() => {
    const selectedSiteObj = sites.find((s) => s.id === selectedSiteId);
    const siteNameLower = (selectedSiteObj?.name || '').trim().toLowerCase();

    const candidateProjects = activeProjects.filter((p) => {
      if (selectedSectionId && !doesProjectMatchSection(p, selectedSectionId)) return false;

      const focList = getProjectFreeStockList(p.id);
      const hasAvailableFoc = focList.some(
        (fm) => (fm.uninstalledProjectBalance || 0) > 0 || (fm.remainingBalance || 0) > 0
      );
      if (!hasAvailableFoc) return false;

      if (p.parentProjectId && activeProjects.some((mp) => mp.id === p.parentProjectId)) {
        return false;
      }

      if (!selectedSiteId) return true;

      const branch = resolveProjectBranch(p);
      if (
        branch.siteId === 'ALL_AREAS' ||
        p.siteId === 'ALL_AREAS' ||
        (p.siteName && p.siteName.trim().toUpperCase() === 'ALL AREAS') ||
        branch.siteId === selectedSiteId
      ) {
        return true;
      }

      const matchingVoucher = (clientFreeIssues || []).some(
        (v) =>
          !v.isDeleted &&
          (v.projectId === p.id || v.parentProjectId === p.id) &&
          (v.assignedSiteId === 'ALL_AREAS' ||
            v.assignedSiteId === selectedSiteId ||
            (siteNameLower && v.assignedSiteName?.trim().toLowerCase() === siteNameLower))
      );
      if (matchingVoucher) return true;

      return activeProjects.some(
        (sp) => sp.parentProjectId === p.id && sp.siteId === selectedSiteId
      );
    });

    return candidateProjects
      .map((p) => {
        const branch = resolveProjectBranch(p);
        const isExactArea =
          branch.siteId === selectedSiteId ||
          activeProjects.some((sp) => sp.parentProjectId === p.id && sp.siteId === selectedSiteId);
        const focItems = getProjectFreeStockList(p.id).filter(
          (fm) => (fm.uninstalledProjectBalance || 0) > 0 || (fm.remainingBalance || 0) > 0
        );
        const matchingVouchers = (clientFreeIssues || []).filter(
          (v) => !v.isDeleted && (v.projectId === p.id || v.parentProjectId === p.id)
        );
        const matchingVoucher = matchingVouchers[0];
        const uniqueClients = Array.from(
          new Set([
            ...focItems.flatMap((fi) => fi.clientNames || (fi.clientName ? [fi.clientName] : [])),
            ...matchingVouchers.map((v) => (v.clientName || '').trim()).filter(Boolean),
          ])
        );
        return {
          project: p,
          focItems,
          clientName: uniqueClients.join(', ') || matchingVoucher?.clientName || p.customerName || 'Client FOC',
          isExactArea,
          isAllAreas:
            branch.siteId === 'ALL_AREAS' ||
            p.siteId === 'ALL_AREAS' ||
            matchingVoucher?.assignedSiteId === 'ALL_AREAS',
        };
      })
      .sort((a, b) => Number(b.isExactArea) - Number(a.isExactArea));
  }, [
    activeProjects,
    sites,
    selectedSiteId,
    selectedSectionId,
    doesProjectMatchSection,
    getProjectFreeStockList,
    resolveProjectBranch,
    clientFreeIssues,
  ]);

  const primaryDetectedAreaFoc = detectedAreaFocPools[0] || null;
  const lastAutoFocKeyRef = useRef<string>('');

  const parentOfActiveTarget = React.useMemo(() => {
    if (activeTargetProject?.parentProjectId) {
      return projects.find((mp) => mp.id === activeTargetProject.parentProjectId);
    }
    return effectiveNcMainProjectObj;
  }, [activeTargetProject, projects, effectiveNcMainProjectObj]);

  const isAllAreasProject =
    selectedProjectBranch.siteId === 'ALL_AREAS' ||
    parentOfActiveTarget?.siteId === 'ALL_AREAS' ||
    (parentOfActiveTarget?.siteName && parentOfActiveTarget.siteName.trim().toUpperCase() === 'ALL AREAS') ||
    effectiveNcMainProjectObj?.siteId === 'ALL_AREAS';

  const userOwnsProjectSite =
    !selectedProjectBranch.siteId ||
    isAllAreasProject ||
    userHasSiteAccess(currentUser, selectedProjectBranch.siteId, activeSites);

  const matchesActiveSiteSelection =
    !selectedProjectBranch.siteId ||
    isAllAreasProject ||
    !selectedSiteId ||
    selectedProjectBranch.siteId === selectedSiteId;

  const isProjectSiteLocked = Boolean(
    activeTargetProject &&
      selectedProjectBranch.siteId &&
      !isAllAreasProject &&
      (!userOwnsProjectSite || !matchesActiveSiteSelection)
  );

  const userSiteLabel = isSiteRestricted
    ? allowedSites.map((s) => s.name).join(', ') || 'Unassigned Site'
    : sites.find((s) => s.id === selectedSiteId)?.name || 'Selected Site';

  // Supervisor / Team Leader
  const currentTeam = teams.find((t) => t.id === selectedTeamId) || activeTeams.find((t) => t.id === selectedTeamId);
  const [supervisorName, setSupervisorName] = useState<string>(currentTeam?.teamLeaderName || '');

  // Date and details
  const [usageDate, setUsageDate] = useState<string>(() => getCountryTodayIsoDate());
  const [workDetails, setWorkDetails] = useState('');

  // Team in-hand stock calculation — STRICTLY isolated to selectedSiteId (never combined across sites)
  const selectedSiteName = sites.find((s) => s.id === selectedSiteId)?.name || 'Selected Site';
  const teamInHand =
    selectedTeamId && selectedSiteId ? getTeamSiteInHandStock(selectedTeamId, selectedSiteId) : null;
  const fullTeamInHandSummary = selectedTeamId ? getTeamInHandStock(selectedTeamId) : null;
  const previousSitesStockToReturn = (fullTeamInHandSummary?.previousSitesStockToReturn || []).filter(
    (grp) => grp.siteId !== selectedSiteId && grp.totalUnitsHeld > 0
  );
  const eligibleItems = teamInHand?.items.filter((i) => i.currentInHand > 0) || [];

  // Multi-row items table
  const [itemRows, setItemRows] = useState<ItemEntryRow[]>([
    { itemId: activeItems[0]?.id || '', quantity: '', wastageQuantity: '', remark: '' },
  ]);
  const [errorMsg, setErrorMsg] = useState('');

  // Editing existing voucher
  const [editingVoucher, setEditingVoucher] = useState<ProjectMaterialUsage | null>(null);
  const [editTeamId, setEditTeamId] = useState('');
  const [editSupervisor, setEditSupervisor] = useState('');
  const [editDate, setEditDate] = useState('');
  const [editWorkDetails, setEditWorkDetails] = useState('');
  const [editItemRows, setEditItemRows] = useState<ItemEntryRow[]>([]);
  const [editReason, setEditReason] = useState('');
  const [editError, setEditError] = useState('');

  // Reconciliation selected project
  const [reconcileProjectId, setReconcileProjectId] = useState<string>(activeProjects[0]?.id || '');

  // Auto-load section template items & strictly reset project + team filters when selectedSectionId changes
  const handleSelectSection = (secId: string) => {
    setSelectedSectionId(secId);
    setExistingMainParentFilter('all');
    setEntryCustomFieldValues({});
    lastAutoFocKeyRef.current = '';
    const sec = activeProjectTypes.find((pt) => pt.id === secId);

    // Strictly filter site teams to those registered under the newly selected Project Section
    const matchingSectionTeams = activeTeams.filter(
      (t) => t.assignedSiteId === selectedSiteId && doesTeamMatchSection(t, secId)
    );
    if (!matchingSectionTeams.some((t) => t.id === selectedTeamId)) {
      setIsNcTeamAreaLocked(false);
      setNcSessionArea('');
      const nextTeam = matchingSectionTeams[0];
      setSelectedTeamId(nextTeam?.id || '');
      setSupervisorName(nextTeam?.teamLeaderName || '');
    } else if (!isNcTeamAreaLocked) {
      setNcSessionArea('');
    }

    if (sec && (sec.templateItems || []).length > 0) {
      const templateRows: ItemEntryRow[] = sec.templateItems.map((t) => ({
        itemId: t.itemId,
        quantity: typeof t.suggestedQty === 'number' ? t.suggestedQty : '',
        wastageQuantity: '',
        remark: '',
      }));
      setItemRows(templateRows);
      setSuccessToast(`Loaded BOM template for "${sec.name}" (${templateRows.length} items) & filtered teams registered under "${sec.name}".`);
    } else {
      // STRICT ISOLATION: Reset items so previous section's template is never retained
      setItemRows([{ itemId: activeItems[0]?.id || '', quantity: '', wastageQuantity: '', remark: '' }]);
      if (sec) {
        setSuccessToast(`Section "${sec.name}" selected. Showing projects & teams registered under "${sec.name}".`);
      }
    }

    // Update existing project dropdown & new parent project dropdown to strictly match the selected section
    const matchingProjs = activeProjects.filter((p) => doesProjectMatchSection(p, secId));
    if (matchingProjs.length > 0) {
      setSelectedProjectId(matchingProjs[0].id);
    } else {
      setSelectedProjectId('');
    }

    const matchingMainProjs = matchingProjs.filter(
      (p) => p.projectScope === 'main' || matchingProjs.some((sub) => sub.parentProjectId === p.id)
    );
    setNewParentProjectId(matchingMainProjs[0]?.id || '');
    const bestMainForNc =
      matchingMainProjs.find((mp) => getProjectFreeStockList(mp.id).length > 0) ||
      matchingMainProjs[0];
    if (bestMainForNc) {
      setNcParentMainProjectId(bestMainForNc.id);
      const areaSub = matchingProjs.find(
        (p) => p.parentProjectId === bestMainForNc.id && p.siteId === selectedSiteId
      );
      setSelectedProjectId(areaSub?.id || bestMainForNc.id);
    } else {
      setNcParentMainProjectId('');
    }
  };

  // Keep selectedProjectId, ncParentMainProjectId, and existingMainParentFilter strictly synchronized with the active section
  useEffect(() => {
    if (isNewConnectionSection) {
      if (
        !ncParentMainProjectId ||
        !ncCandidateMainProjects.some((mp) => mp.id === ncParentMainProjectId)
      ) {
        const autoMain = ncFocMainProjects[0] || ncCandidateMainProjects[0];
        if (autoMain && ncParentMainProjectId !== autoMain.id) {
          setNcParentMainProjectId(autoMain.id);
        } else if (!autoMain && ncParentMainProjectId !== '') {
          setNcParentMainProjectId('');
        }
      }
    } else if (
      ncParentMainProjectId !== '' &&
      !ncCandidateMainProjects.some((mp) => mp.id === ncParentMainProjectId)
    ) {
      setNcParentMainProjectId('');
    }
  }, [isNewConnectionSection, ncParentMainProjectId, ncCandidateMainProjects, ncFocMainProjects]);

  useEffect(() => {
    if (
      existingMainParentFilter !== 'all' &&
      !mainProjectsList.some((mp) => mp.id === existingMainParentFilter)
    ) {
      setExistingMainParentFilter('all');
    }
  }, [existingMainParentFilter, mainProjectsList]);

  useEffect(() => {
    if (isNewConnectionSection) {
      const targetId = existingAreaSubProject?.id || effectiveNcMainProjectId || '';
      if (targetId && selectedProjectId !== targetId) {
        setSelectedProjectId(targetId);
      }
      return;
    }
    const validList = sectionProjects;
    if (validList.length === 0) {
      if (selectedProjectId !== '') setSelectedProjectId('');
    } else if (!validList.some((p) => p.id === selectedProjectId)) {
      setSelectedProjectId(validList[0].id);
    }
  }, [
    isNewConnectionSection,
    existingAreaSubProject,
    effectiveNcMainProjectId,
    sectionProjects,
    selectedProjectId,
  ]);

  // Auto-link detected Client FOC pool when Area (Site Branch) or Section changes in Card 1
  useEffect(() => {
    const scopeKey = `${selectedSectionId}::${selectedSiteId}`;
    if (!primaryDetectedAreaFoc) {
      lastAutoFocKeyRef.current = scopeKey;
      return;
    }

    const focPoolProj = primaryDetectedAreaFoc.project;
    if (isNewConnectionSection) {
      if (
        lastAutoFocKeyRef.current !== scopeKey ||
        !ncParentMainProjectId ||
        getProjectFreeStockList(ncParentMainProjectId).every(
          (f) => Math.max(f.uninstalledProjectBalance || 0, f.remainingBalance || 0) <= 0
        )
      ) {
        if (ncParentMainProjectId !== focPoolProj.id) {
          setNcParentMainProjectId(focPoolProj.id);
        }
        setExistingProjectFocClientId(primaryDetectedAreaFoc.clientName);
        lastAutoFocKeyRef.current = scopeKey;
      }
    } else if (lastAutoFocKeyRef.current !== scopeKey) {
      lastAutoFocKeyRef.current = scopeKey;
      const childInSite = activeProjects.find(
        (sp) => sp.parentProjectId === focPoolProj.id && sp.siteId === selectedSiteId
      );
      const targetIdToLink = childInSite ? childInSite.id : focPoolProj.id;
      setProjectEntryMode('existing');
      setExistingMainParentFilter('all');
      setSelectedProjectId(targetIdToLink);
      setNewParentProjectId(focPoolProj.id);
      setExistingProjectFocClientId(primaryDetectedAreaFoc.clientName);
    }
  }, [
    selectedSectionId,
    selectedSiteId,
    primaryDetectedAreaFoc,
    isNewConnectionSection,
    ncParentMainProjectId,
    activeProjects,
    getProjectFreeStockList,
  ]);

  // Quick-add a New Connection Main Project (Strictly enforces Section + Approved/Passed/Ready to Implement Stage + Official Ref No)
  const handleQuickCreateNcMainProject = () => {
    setErrorMsg('');
    if (!selectedSectionId) {
      setErrorMsg('Please select a Project Section first before registering a Main Project.');
      return;
    }
    const cleanMainName = quickNcMainName.trim();
    if (!cleanMainName) {
      setErrorMsg('Please enter the Main Project Name.');
      return;
    }
    if (!quickNcMainApprovalStage || !PROJECT_APPROVAL_STAGES.includes(quickNcMainApprovalStage)) {
      setErrorMsg(
        'Only Approved, Passed, or Ready to Implement projects can be registered. Please select the Approval Stage.'
      );
      return;
    }
    const cleanMainRef = quickNcMainReferenceNo.trim();
    if (!cleanMainRef || cleanMainRef.length < 2) {
      setErrorMsg(
        'Official Reference / Approval No is mandatory when registering a Main Project.'
      );
      return;
    }
    if (
      isSiteRestricted &&
      (!quickNcMainSiteId ||
        quickNcMainSiteId === 'ALL_AREAS' ||
        !userHasSiteAccess(currentUser, quickNcMainSiteId, activeSites))
    ) {
      setErrorMsg(
        'Branch Permission Restriction: You can only register approved projects for your assigned Site Branch.'
      );
      return;
    }
    const activeSec = activeProjectTypes.find((pt) => pt.id === selectedSectionId);
    const isAllAreasMain = !isSiteRestricted && quickNcMainSiteId === 'ALL_AREAS';
    const assignedBranchObj = isAllAreasMain
      ? undefined
      : activeSites.find((s) => s.id === quickNcMainSiteId);
    const assignedSiteName = isAllAreasMain ? 'ALL AREAS' : assignedBranchObj?.name || activeSiteAreaDisplayName;

    const mainCount = projects.filter((p) => p.projectScope === 'main').length;
    const generatedMainCode = `MAJ-${new Date().getFullYear()}-${String(mainCount + 1).padStart(4, '0')}`;

    const createdMain = addProject({
      projectId: generatedMainCode,
      projectName: cleanMainName,
      projectScope: 'main',
      siteId: isAllAreasMain ? 'ALL_AREAS' : assignedBranchObj?.id || selectedSiteId,
      siteName: assignedSiteName,
      customerName: cleanMainName,
      projectTypeId: selectedSectionId || undefined,
      projectTypeName: activeSec?.name || 'Telecom New Connection',
      referenceNo: cleanMainRef,
      approvalStage: quickNcMainApprovalStage,
      approvalConfirmed: true,
      district: isAllAreasMain ? 'ALL AREAS' : assignedBranchObj?.location || assignedSiteName,
      subArea: assignedSiteName,
      status: 'Active',
    });

    // Also auto-create the Sub-Project for the user's current Site Area under this new Main Project
    const selectedSiteObj = sites.find((s) => s.id === selectedSiteId);
    const subAreaDisplay = selectedSiteObj?.name || activeSiteAreaDisplayName;
    const subCode = `${createdMain.projectId}-${cleanSiteAreaCodeTag}`;
    const subName = `${subAreaDisplay} — ${createdMain.projectName}`;

    const createdAreaSub = addProject({
      projectId: subCode,
      projectName: subName,
      projectScope: 'sub',
      parentProjectId: createdMain.id,
      parentProjectCode: createdMain.projectId,
      parentProjectName: createdMain.projectName,
      siteId: selectedSiteObj?.id || selectedSiteId,
      siteName: subAreaDisplay,
      customerName: createdMain.projectName,
      siteIdentifier: subCode,
      exchangeArea: subAreaDisplay,
      projectTypeId: selectedSectionId || undefined,
      projectTypeName: activeSec?.name || 'Telecom New Connection',
      referenceNo: cleanMainRef,
      approvalStage: quickNcMainApprovalStage,
      approvalConfirmed: true,
      district: selectedSiteObj?.location || subAreaDisplay,
      subArea: subAreaDisplay,
      status: 'Active',
    });

    setNcParentMainProjectId(createdMain.id);
    setSelectedProjectId(createdAreaSub.id);
    setQuickNcMainName('');
    setQuickNcMainReferenceNo('');
    setQuickNcMainApprovalStage('');
    setShowQuickAddNcMainModal(false);
    setSuccessToast(
      `Main Project [${createdMain.projectId}] "${createdMain.projectName}" (Ref: ${cleanMainRef} · ${quickNcMainApprovalStage}) registered & Site Area Sub-Project auto-selected!`
    );
  };

  // Initial load of first section's template on component mount
  useEffect(() => {
    if (activeProjectTypes.length > 0) {
      const firstSec = activeProjectTypes[0];
      if (firstSec && (firstSec.templateItems || []).length > 0) {
        const initialRows: ItemEntryRow[] = firstSec.templateItems.map((t) => ({
          itemId: t.itemId,
          quantity: typeof t.suggestedQty === 'number' ? t.suggestedQty : '',
          wastageQuantity: '',
          remark: '',
        }));
        setItemRows(initialRows);
      }
    }
  }, []);

  // Real-time Duplicate and Existing Project Detection
  const duplicateMatches = React.useMemo(() => {
    if (projectEntryMode !== 'new') return [];
    const cleanPhone = entryCustomerPhone.trim().toLowerCase();
    const cleanSiteId = entrySiteId.trim().toLowerCase();
    const cleanName = entryCustomerName.trim().toLowerCase();

    if (!cleanPhone && !cleanSiteId && !cleanName) return [];

    return activeProjects.filter((p) => {
      const matchPhone = cleanPhone && p.customerPhone && p.customerPhone.trim().toLowerCase() === cleanPhone;
      const matchSiteId = cleanSiteId && p.siteIdentifier && p.siteIdentifier.trim().toLowerCase() === cleanSiteId;
      const matchName = cleanName && p.projectName.trim().toLowerCase() === cleanName;
      return matchPhone || matchSiteId || matchName;
    });
  }, [projectEntryMode, entryCustomerPhone, entrySiteId, entryCustomerName, activeProjects]);

  // Handle site change
  const handleSiteChange = (newSiteId: string) => {
    if (isNewConnectionSection && isNcTeamAreaLocked) return;
    setSelectedSiteId(newSiteId);
    if (!isNcTeamAreaLocked) {
      setNcSessionArea('');
    }
    const siteTeams = activeTeams.filter(
      (t) => t.assignedSiteId === newSiteId && doesTeamMatchSection(t, selectedSectionId)
    );
    const firstTeam = siteTeams[0]?.id || '';
    setSelectedTeamId(firstTeam);
    const tObj = teams.find((t) => t.id === firstTeam);
    setSupervisorName(tObj?.teamLeaderName || '');
  };

  // Handle team change
  const handleTeamChange = (newTeamId: string) => {
    if (isNewConnectionSection && isNcTeamAreaLocked) return;
    setSelectedTeamId(newTeamId);
    const tObj = teams.find((t) => t.id === newTeamId) || activeTeams.find((t) => t.id === newTeamId);
    if (tObj) setSupervisorName(tObj.teamLeaderName);
  };

  // Row operations
  const handleAddItemRow = () => {
    const unselected = activeItems.find((itm) => !itemRows.some((r) => r.itemId === itm.id));
    setItemRows([...itemRows, { itemId: unselected?.id || activeItems[0]?.id || '', quantity: '', wastageQuantity: '', remark: '' }]);
  };

  const handleBarcodeScannedUsageItem = (item: Item) => {
    setErrorMsg('');
    setItemRows((prev) => {
      const existingIdx = prev.findIndex((r) => r.itemId === item.id);
      if (existingIdx !== -1) {
        const next = [...prev];
        const curQty = Number(next[existingIdx].quantity) || 0;
        next[existingIdx] = { ...next[existingIdx], quantity: curQty + 1 };
        return next;
      }
      if (prev.length === 1 && (!prev[0].itemId || prev[0].quantity === '')) {
        return [{ itemId: item.id, quantity: 1, wastageQuantity: '', remark: '' }];
      }
      return [...prev, { itemId: item.id, quantity: 1, wastageQuantity: '', remark: '' }];
    });
    if (item.isProjectReserved && item.reservedProjectId) {
      setProjectEntryMode('existing');
      setSelectedProjectId(item.reservedProjectId);
    }
    setSuccessToast(`Scanned & added to Project Usage: [${item.itemCode}] ${item.itemName}`);
  };

  useUsbBarcodeScanner({
    enabled: activeTab === 'log' && !scannerOpen && config.barcodeEnabled !== false && config.usbScannerEnabled !== false,
    minLength: 3,
    maxInterKeyLatencyMs: config.usbScanMaxLatencyMs || 55,
    ignoreInputs: true,
    onScan: (raw) => {
      const matched = matchItemByScannedCode(activeItems, raw);
      if (matched) {
        if (config.barcodeBeepEnabled !== false) playScanBeep(true);
        handleBarcodeScannedUsageItem(matched);
      } else {
        if (config.barcodeBeepEnabled !== false) playScanBeep(false);
        setErrorMsg(`No catalog item matched scanned barcode "${raw}".`);
      }
    },
  });

  const handleRemoveItemRow = (idx: number) => {
    if (itemRows.length <= 1) return;
    setItemRows(itemRows.filter((_, i) => i !== idx));
  };

  const handleRowChange = (idx: number, field: keyof ItemEntryRow, value: string | number) => {
    setItemRows((prev) => {
      const next = [...prev];
      const updatedRow: ItemEntryRow = { ...next[idx], [field]: value };
      if (field === 'itemId') {
        updatedRow.serialNumbers = [];
        updatedRow.drumNumber = '';
      } else if (field === 'quantity' || field === 'wastageQuantity') {
        const nextTotal =
          (Number(field === 'quantity' ? value : updatedRow.quantity) || 0) +
          (Number(field === 'wastageQuantity' ? value : updatedRow.wastageQuantity) || 0);
        if (Array.isArray(updatedRow.serialNumbers) && updatedRow.serialNumbers.length > nextTotal) {
          updatedRow.serialNumbers = updatedRow.serialNumbers.slice(0, Math.max(0, Math.floor(nextTotal)));
        }
      }
      next[idx] = updatedRow;
      return next;
    });

    if (field === 'itemId' && typeof value === 'string' && value) {
      const selectedItem = items.find((i) => i.id === value);
      if (selectedItem && selectedItem.isProjectReserved && selectedItem.reservedProjectId) {
        setProjectEntryMode('existing');
        setSelectedProjectId(selectedItem.reservedProjectId);
        setSuccessToast(`🎯 Auto-selected project "${selectedItem.reservedProjectName || 'Reserved Project'}" because item "${selectedItem.itemName}" is reserved for it.`);
      }
    }
  };

  const handleRowSerialsChange = (idx: number, nextSerials: string[]) => {
    setItemRows((prev) => {
      const next = [...prev];
      next[idx] = { ...next[idx], serialNumbers: nextSerials };
      return next;
    });
  };

  // Submission
  const handleSubmitUsage = (e: React.FormEvent) => {
    e.preventDefault();
    if (usageSubmitLockRef.current || isSubmittingUsage) return;
    setErrorMsg('');

    const cleanedCustomValues: Record<string, string> = {};
    Object.entries(entryCustomFieldValues).forEach(([k, v]) => {
      if (k.trim() && String(v || '').trim()) {
        cleanedCustomValues[k.trim()] = String(v).trim();
      }
    });
    const finalCustomValues =
      Object.keys(cleanedCustomValues).length > 0 ? cleanedCustomValues : undefined;

    for (const cf of activeSectionCustomFields) {
      if (cf.required && !cleanedCustomValues[cf.label]?.trim()) {
        setErrorMsg(`Please enter a value for required field "${cf.label}" in Card 2 (Section Standard Formats).`);
        return;
      }
    }

    const mobileToCheck = ncEntryCustomerMobile.trim() || entryCustomerPhone.trim();
    if (mobileToCheck) {
      const phoneCheck = analyzeCountryPhone(mobileToCheck, {
        tenantCountry: ncPhoneCountry || currentTenant?.country,
        currencySymbol: config?.currencySymbol || currentTenant?.currencySymbol,
      });
      if (!phoneCheck.isValid) {
        setErrorMsg(
          phoneCheck.error ||
            `Customer Phone Number requires ${phoneCheck.expectedTotalDigits} digits for ${phoneCheck.country.name} (${phoneCheck.country.dialCode}).`
        );
        return;
      }
    }

    if (!selectedSectionId) {
      setErrorMsg('Please register and select a Project Section in Card 1 using the Section Registry button.');
      return;
    }

    if (isNewConnectionSection) {
      if (!selectedSiteId) {
        setErrorMsg('Please select your Site Branch / Area in Card 1.');
        return;
      }
    } else if (projectEntryMode === 'new') {
      if (!selectedSectionId) {
        setErrorMsg('Please select a Project Section first before registering a new project.');
        return;
      }
      const chosenParentForNew =
        newProjectScope === 'sub' && newParentProjectId
          ? projects.find((p) => p.id === newParentProjectId)
          : undefined;
      if (newProjectScope === 'sub') {
        if (!newParentProjectId) {
          setErrorMsg('Please select the Parent Major / Main Project for this Sub-Project.');
          return;
        }
        if (!entrySubProjectName.trim()) {
          setErrorMsg('Please enter the Sub-Project Name / Work Area.');
          return;
        }
      } else if (!entryCustomerName.trim() && !ncEntryCustomerName.trim()) {
        setErrorMsg('Please enter the Project or Customer Name.');
        return;
      }
      const effectiveNewStage =
        entryApprovalStage || (newProjectScope === 'sub' ? chosenParentForNew?.approvalStage : '') || '';
      const effectiveNewRef =
        entryReferenceNo.trim() || (newProjectScope === 'sub' ? chosenParentForNew?.referenceNo?.trim() : '') || '';
      if (!effectiveNewStage || !PROJECT_APPROVAL_STAGES.includes(effectiveNewStage as ProjectApprovalStage)) {
        setErrorMsg(
          'Approval Stage is mandatory: Only projects in "Approved", "Passed", or "Ready to Implement" stage can be registered.'
        );
        return;
      }
      if (!effectiveNewRef || effectiveNewRef.length < 2) {
        setErrorMsg(
          'Official Reference / Approval No is mandatory when registering a new project.'
        );
        return;
      }
    } else {
      if (!selectedProjectId) {
        setErrorMsg('Please select a project from Card 2.');
        return;
      }
    }

    if (isProjectSiteLocked) {
      setErrorMsg(
        `Access Locked: Selected project "${activeTargetProject?.projectName || ''}" belongs to "${selectedProjectBranch.siteName}" site and is not under ${currentUser?.fullName || 'current user'}'s site (${userSiteLabel}).`
      );
      return;
    }

    if (!selectedTeamId) {
      setErrorMsg(
        availableTeams.length === 0
          ? `No field teams are registered under section "${targetSection?.name || 'Selected Section'}" for ${selectedSiteName}. Please assign a Project Section to your teams under Master Registrations → Teams.`
          : 'Please select the field team.'
      );
      return;
    }
    const chosenTeamObj = teams.find((t) => t.id === selectedTeamId) || activeTeams.find((t) => t.id === selectedTeamId);
    if (chosenTeamObj && selectedSectionId && !doesTeamMatchSection(chosenTeamObj, selectedSectionId)) {
      setErrorMsg(
        `Team "${chosenTeamObj.teamName}" is registered under "${chosenTeamObj.projectTypeName || 'another section'}" and cannot be used for "${targetSection?.name || 'this section'}". Please select a team registered under "${targetSection?.name || 'this section'}".`
      );
      return;
    }
    if (!supervisorName.trim()) {
      setErrorMsg('Please enter or select the Supervisor / Team Leader name.');
      return;
    }
    if (!ncSessionArea.trim()) {
      setErrorMsg(`Please enter the mandatory "${card1WorkAreaMeta.cleanLabel}" field in Card 1.`);
      return;
    }

    // Validate item rows
    const validRows: ProjectUsageItemRow[] = [];
    const usedItemIds = new Set<string>();

    for (let i = 0; i < itemRows.length; i++) {
      const row = itemRows[i];
      if (!row.itemId) continue; // skip blank row

      if (usedItemIds.has(row.itemId)) {
        const dupItem = items.find((itm) => itm.id === row.itemId);
        setErrorMsg(`Item "${dupItem?.itemName || row.itemId}" is listed multiple times. Please combine quantities.`);
        return;
      }
      usedItemIds.add(row.itemId);

      const qty = Number(row.quantity) || 0;
      const wastageQty = Number(row.wastageQuantity) || 0;
      if (wastageQty < 0) {
        const itemInfo = items.find((itm) => itm.id === row.itemId);
        setErrorMsg(`Item "${itemInfo?.itemName || row.itemId}": Wastage quantity cannot be negative.`);
        return;
      }
      if (qty <= 0 && wastageQty <= 0) {
        const itemInfo = items.find((itm) => itm.id === row.itemId);
        setErrorMsg(`Item "${itemInfo?.itemName || row.itemId}": Please enter a valid quantity greater than 0.`);
        return;
      }

      const totalRowDeducted = qty + wastageQty;
      const inHandItem = teamInHand?.items.find((e) => e.itemId === row.itemId);
      const maxAllowed = inHandItem?.currentInHand || 0;
      if (totalRowDeducted > maxAllowed) {
        const itemInfo = items.find((itm) => itm.id === row.itemId);
        const lockedInPrevSites = previousSitesStockToReturn
          .map((grp) => {
            const found = grp.items.find((i) => i.itemId === row.itemId && i.currentInHand > 0);
            return found ? `${found.currentInHand} ${itemInfo?.unit || 'units'} under "Stock to Return - ${grp.siteName}"` : null;
          })
          .filter(Boolean);

        setErrorMsg(
          lockedInPrevSites.length > 0
            ? `Cannot use "${itemInfo?.itemName || row.itemId}" at ${selectedSiteName}: ${currentTeam?.teamName || 'Team'} only holds ${maxAllowed} ${itemInfo?.unit || 'units'} issued under ${selectedSiteName} (requested ${totalRowDeducted}). Note: ${lockedInPrevSites.join(', ')} belongs to their previous site and must be returned to that site — only stock issued at ${selectedSiteName} can be used at ${selectedSiteName}.`
            : `Total consumed + wastage for "${itemInfo?.itemName || row.itemId}" (${qty} used + ${wastageQty} wastage = ${totalRowDeducted}) exceeds ${currentTeam?.teamName || 'team'}'s usable in-hand balance at ${selectedSiteName} (${maxAllowed} ${itemInfo?.unit || 'units'}). Issue stock to team under ${selectedSiteName} first.`
        );
        return;
      }

      const itemInfo = items.find((itm) => itm.id === row.itemId);
      const isRowSerialized = isSerializedAssetItem(itemInfo);
      const cleanSerials = (row.serialNumbers || []).map((s) => s.trim().toUpperCase()).filter(Boolean);
      if (isRowSerialized) {
        if (Math.round(qty) !== qty || Math.round(wastageQty) !== wastageQty) {
          setErrorMsg(
            `Serialized item "${itemInfo?.itemName || row.itemId}" requires whole-number installed and wastage quantities.`
          );
          return;
        }
        if (cleanSerials.length !== totalRowDeducted) {
          setErrorMsg(
            `Exact Serial Selection Required: Select exactly ${totalRowDeducted} Active Serial Number(s) held by ${currentTeam?.teamName || 'the team'} for "${itemInfo?.itemName || row.itemId}" (selected ${cleanSerials.length}).`
          );
          return;
        }
      }

      const cleanDrumNumber = (row.drumNumber || '').trim();
      const rowFocBalance =
        row.itemId && effectiveFocLookupProjectId
          ? getClientFreeStockBalance(effectiveFocLookupProjectId, row.itemId)
          : null;
      const isRowSltFoc = Boolean(
        rowFocBalance &&
          rowFocBalance.totalReceived > 0 &&
          isSltClientSelection(rowFocBalance.clientName)
      );
      if (isRowSltFoc && isBulkCableMeterUnit(itemInfo?.unit) && !cleanDrumNumber) {
        const availableDrums = computeAvailableFocDrums({
          projectId: effectiveFocLookupProjectId || '',
          itemId: row.itemId,
          projects,
          clientFreeIssues,
          projectUsages,
          branchReturns,
          sites,
          items,
        });
        if (availableDrums.length > 0) {
          setErrorMsg(
            `Drum Number Required: Select or enter the Drum Number for SLT cable item "${itemInfo?.itemName || row.itemId}" so remaining drum meters stay accurate.`
          );
          return;
        }
      }

      const cleanRemark = (row.remark || '').trim();
      validRows.push({
        itemId: row.itemId,
        quantity: qty,
        ...(wastageQty > 0 ? { wastageQuantity: wastageQty } : {}),
        ...(cleanDrumNumber ? { drumNumber: cleanDrumNumber } : {}),
        ...(cleanRemark ? { remark: cleanRemark } : {}),
        ...(isRowSerialized && cleanSerials.length > 0 ? { serialNumbers: cleanSerials } : {}),
      });
    }

    if (validRows.length === 0) {
      setErrorMsg('Please enter quantities for at least one material item.');
      return;
    }

    const targetTeam = teams.find((t) => t.id === selectedTeamId) || activeTeams.find((t) => t.id === selectedTeamId);
    const activeSec = activeProjectTypes.find((pt) => pt.id === selectedSectionId);

    usageSubmitLockRef.current = true;
    setIsSubmittingUsage(true);
    try {
      let finalProjectId = selectedProjectId;
      let finalProjectName = targetProject?.projectName || 'Project';
      let finalSiteIdentifier = ncEntryNumber.trim() || targetProject?.siteIdentifier || '';
      let finalCustomerPhone = ncEntryCustomerMobile.trim() || targetProject?.customerPhone || '';
      let finalCustomerName = ncEntryCustomerName.trim() || targetProject?.customerName || '';
      let finalParentProjectId = targetProject?.parentProjectId;
      let finalNcNumber = ncEntryNumber.trim() || targetProject?.ncNumber || targetProject?.siteIdentifier || '';
      let finalOntSerialNo = ncEntryOntSerial.trim() || targetProject?.ontSerialNo || '';
      let finalCustomerAddress = ncEntryCustomerAddress.trim() || targetProject?.customerAddress || '';
      let finalExchangeArea =
        ncEntryExchangeArea.trim() ||
        targetProject?.exchangeArea ||
        targetProject?.subArea ||
        ncSessionArea.trim();

      if (isNewConnectionSection) {
        const selectedSiteObj = sites.find((s) => s.id === selectedSiteId);
        const siteAreaDisplay = selectedSiteObj?.name || activeSiteAreaDisplayName;
        const ncParentObj = effectiveNcMainProjectObj;

        if (ncParentObj && ncParentObj.projectScope !== 'main') {
          updateProject(ncParentObj.id, { projectScope: 'main' });
        }

        // Resolve or auto-create the Site Area Sub-Project under the Main Project
        let resolvedAreaSub = existingAreaSubProject;
        if (!resolvedAreaSub) {
          resolvedAreaSub = addProject({
            projectId: expectedAreaSubProjectCode,
            projectName: expectedAreaSubProjectName,
            projectScope: ncParentObj ? 'sub' : 'individual',
            parentProjectId: ncParentObj?.id,
            parentProjectCode: ncParentObj?.projectId,
            parentProjectName: ncParentObj?.projectName,
            siteId: selectedSiteObj?.id || selectedSiteId,
            siteName: siteAreaDisplay,
            customerName: ncParentObj?.customerName || expectedAreaSubProjectName,
            siteIdentifier: expectedAreaSubProjectCode,
            exchangeArea: siteAreaDisplay,
            projectTypeId: selectedSectionId || undefined,
            projectTypeName: activeSec?.name || 'Telecom New Connection',
            referenceNo: ncParentObj?.referenceNo || expectedAreaSubProjectCode,
            approvalStage: ncParentObj?.approvalStage,
            approvalConfirmed: ncParentObj?.approvalConfirmed,
            district: selectedSiteObj?.location || siteAreaDisplay,
            subArea: siteAreaDisplay,
            status: 'Active',
          });
        } else if (ncParentObj && resolvedAreaSub.parentProjectId !== ncParentObj.id) {
          updateProject(resolvedAreaSub.id, {
            projectScope: 'sub',
            parentProjectId: ncParentObj.id,
            parentProjectCode: ncParentObj.projectId,
            parentProjectName: ncParentObj.projectName,
          });
        }

        finalProjectId = resolvedAreaSub.id;
        finalProjectName = resolvedAreaSub.projectName;
        finalSiteIdentifier = ncEntryNumber.trim() || resolvedAreaSub.projectId;
        finalCustomerPhone = ncEntryCustomerMobile.trim() || '';
        finalCustomerName =
          ncEntryCustomerName.trim() || ncParentObj?.customerName || resolvedAreaSub.projectName;
        finalParentProjectId = ncParentObj?.id || resolvedAreaSub.parentProjectId;
        finalNcNumber = ncEntryNumber.trim() || resolvedAreaSub.projectId;
        finalOntSerialNo = ncEntryOntSerial.trim() || '';
        finalCustomerAddress = ncEntryCustomerAddress.trim() || '';
        finalExchangeArea = ncEntryExchangeArea.trim() || ncSessionArea.trim();
      } else if (projectEntryMode === 'new') {
        const selectedSiteObj = sites.find((s) => s.id === selectedSiteId);
        const parentMainObj =
          newProjectScope === 'sub' && newParentProjectId
            ? projects.find((p) => p.id === newParentProjectId)
            : undefined;

        const existingSubsUnderParent = parentMainObj
          ? projects.filter((p) => p.parentProjectId === parentMainObj.id).length
          : 0;

        const generatedProjId = (ncEntryNumber.trim() || entrySiteId.trim())
          ? (ncEntryNumber.trim() || entrySiteId.trim()).toUpperCase()
          : parentMainObj
          ? `${parentMainObj.projectId}-SUB-${String(existingSubsUnderParent + 1).padStart(4, '0')}`
          : `PRJ-${new Date().getFullYear()}-${String(projects.length + 1).padStart(4, '0')}`;

        const resolvedProjectName =
          newProjectScope === 'sub'
            ? entrySubProjectName.trim()
            : entryCustomerName.trim() || ncEntryCustomerName.trim();
        const resolvedCustomerName =
          ncEntryCustomerName.trim() ||
          entryCustomerName.trim() ||
          parentMainObj?.customerName ||
          resolvedProjectName;
        const resolvedCustomerPhone =
          ncEntryCustomerMobile.trim() || entryCustomerPhone.trim() || parentMainObj?.customerPhone || undefined;
        const resolvedNewRef =
          entryReferenceNo.trim() || (newProjectScope === 'sub' ? parentMainObj?.referenceNo?.trim() : '') || '';
        const resolvedNewStage = (entryApprovalStage ||
          (newProjectScope === 'sub' ? parentMainObj?.approvalStage : undefined)) as
          | ProjectApprovalStage
          | undefined;

        const registeredProject = addProject({
          projectId: generatedProjId,
          projectName: resolvedProjectName,
          projectScope: newProjectScope === 'sub' ? 'sub' : 'individual',
          parentProjectId: parentMainObj?.id,
          parentProjectCode: parentMainObj?.projectId,
          parentProjectName: parentMainObj?.projectName,
          siteId: selectedSiteObj?.id || parentMainObj?.siteId,
          siteName: selectedSiteObj?.name || parentMainObj?.siteName,
          customerName: resolvedCustomerName,
          customerPhone: resolvedCustomerPhone,
          siteIdentifier: (ncEntryNumber.trim() || entrySiteId.trim()).toUpperCase() || undefined,
          ncNumber: ncEntryNumber.trim() || undefined,
          ontSerialNo: ncEntryOntSerial.trim() || undefined,
          customerAddress: ncEntryCustomerAddress.trim() || undefined,
          exchangeArea: ncEntryExchangeArea.trim() || entrySubArea.trim() || ncSessionArea.trim() || undefined,
          projectTypeId: selectedSectionId || parentMainObj?.projectTypeId || undefined,
          projectTypeName: activeSec?.name || parentMainObj?.projectTypeName,
          referenceNo: resolvedNewRef,
          approvalStage: resolvedNewStage,
          approvalConfirmed: true,
          district:
            entryDistrict.trim() ||
            parentMainObj?.district ||
            (selectedSiteObj?.location || selectedSiteObj?.name || 'General'),
          subArea: ncEntryExchangeArea.trim() || entrySubArea.trim() || 'Field Site',
          customFieldValues: finalCustomValues,
          status: 'Active',
        });

        finalProjectId = registeredProject.id;
        finalProjectName = registeredProject.projectName;
        finalSiteIdentifier = registeredProject.siteIdentifier || '';
        finalCustomerPhone = registeredProject.customerPhone || '';
        finalCustomerName = registeredProject.customerName || '';
        finalParentProjectId = registeredProject.parentProjectId;
      } else {
        if (existingProjectFocClientId && !ncEntryCustomerName.trim()) {
          finalCustomerName = existingProjectFocClientId;
        }
      }

      // Check project reservation restrictions (allow Sub-Projects to use stock reserved for their Parent Main Project)
      const reservedConflicts: { item: typeof items[0]; reservedFor: string }[] = [];
      for (const row of validRows) {
        const itm = items.find((i) => i.id === row.itemId);
        if (itm && itm.isProjectReserved && itm.reservedProjectId) {
          const isSameOrParentMatch =
            itm.reservedProjectId === finalProjectId ||
            (finalParentProjectId && itm.reservedProjectId === finalParentProjectId);
          if (isSameOrParentMatch) {
            continue;
          } else {
            reservedConflicts.push({
              item: itm,
              reservedFor: itm.reservedProjectName || 'another project',
            });
          }
        }
      }

      if (reservedConflicts.length > 0) {
        const conflictNames = reservedConflicts
          .map((c) => `"${c.item.itemName}" (${c.item.itemCode} - Reserved for: ${c.reservedFor})`)
          .join(', ');

        if (!isCentralAdmin) {
          setErrorMsg(
            `Access Denied: The following item(s) are strictly reserved for specific projects: ${conflictNames}. Non-admin users cannot log reserved items to a different project.`
          );
          return;
        }

        if (!adminCrossProjectOverride) {
          setErrorMsg(
            `Warning: The following item(s) are reserved for other projects: ${conflictNames}. Super Admin authorization required! Please check "Authorize Admin Cross-Project Stock Override".`
          );
          return;
        }
      }

      const finalParentObj = finalParentProjectId
        ? projects.find((p) => p.id === finalParentProjectId) ||
          activeProjects.find((p) => p.id === finalParentProjectId)
        : undefined;

      // Log material consumption under the team's custody
      const newUsage = logProjectMaterialUsage({
        projectId: finalProjectId,
        projectName: finalProjectName,
        parentProjectId: finalParentProjectId,
        parentProjectName: finalParentObj?.projectName || targetProject?.parentProjectName,
        customerName: finalCustomerName,
        customerPhone: finalCustomerPhone,
        siteIdentifier: finalSiteIdentifier,
        ncNumber: finalNcNumber || undefined,
        ontSerialNo: finalOntSerialNo || undefined,
        customerAddress: finalCustomerAddress || undefined,
        exchangeArea: finalExchangeArea || undefined,
        projectTypeId: selectedSectionId,
        projectTypeName: activeSec?.name,
        customFieldValues: finalCustomValues || targetProject?.customFieldValues || undefined,
        siteId: selectedSiteId,
        teamId: selectedTeamId,
        teamName: targetTeam?.teamName || 'Field Team',
        supervisorOrLeader: supervisorName.trim(),
        supervisorOrLeaderName: supervisorName.trim(),
        date: resolveTimestampForDateInput(usageDate),
        usageDate,
        workDetails:
          workDetails.trim() ||
          (isNewConnectionSection
            ? `[${finalSiteIdentifier}] ${finalProjectName} — ${activeSiteAreaDisplayName} Area Usage`
            : `Installed materials on project ${finalProjectName}`),
        items: validRows,
      });

      // Audit Log for Admin Cross-Project Stock Override
      if (reservedConflicts.length > 0 && adminCrossProjectOverride) {
        const conflictDetails = reservedConflicts
          .map((c) => `${c.item.itemCode} (${c.item.itemName} reserved for ${c.reservedFor})`)
          .join('; ');

        addAuditLog(
          'RESERVED_ITEM_CROSS_PROJECT_OVERRIDE',
          newUsage.usageVoucherNumber,
          sites.find((s) => s.id === selectedSiteId)?.name || 'Main Base',
          `Admin Cross-Project Stock Override Authorized by ${actorDisplayName} (@${currentUser?.username}): Issued project-reserved item(s) to project "${finalProjectName}". Override details: [${conflictDetails}]`
        );
      }

      setAdminCrossProjectOverride(false);

      // Lock Step 1 (Team & Area) when in Connection mode so the user can continuously enter the next connections without re-selecting Team/Area!
      if (isNewConnectionSection) {
        setIsNcTeamAreaLocked(true);
      }

      setSuccessToast(
        isNewConnectionSection
          ? `Voucher ${newUsage.usageVoucherNumber} logged under Main Project [${finalParentObj?.projectId || 'MAIN'}] → Site Area Sub-Project [${finalSiteIdentifier}] (${activeSiteAreaDisplayName})!`
          : projectEntryMode === 'new'
          ? `Material usage voucher ${newUsage.usageVoucherNumber} logged! Project "${finalProjectName}" has been added to the Project Master List.`
          : `Material usage voucher ${newUsage.usageVoucherNumber} logged for project "${finalProjectName}". Stock deducted from ${targetTeam?.teamName}.`
      );

      setSelectedUsageForPrint(newUsage);

      // Reset form fields for next line (keeping Team & Area untouched!)
      setWorkDetails('');
      setEntrySubProjectName('');
      setEntryCustomerName('');
      setEntryCustomerPhone('');
      setEntrySiteId('');
      setEntryReferenceNo('');
      setEntryApprovalStage('');
      setNcEntryNumber('');
      setEntryCustomFieldValues({});
      setNcEntryOntSerial('');
      setNcEntryCustomerName('');
      setNcEntryCustomerAddress('');
      setNcEntryCustomerMobile('');
      setNcEntryExchangeArea('');
      if (isNewConnectionSection) {
        setProjectEntryMode('existing');
      }

      // Reload section template for next entry
      if (activeSec && (activeSec.templateItems || []).length > 0) {
        setItemRows(
          activeSec.templateItems.map((t) => ({
            itemId: t.itemId,
            quantity: typeof t.suggestedQty === 'number' ? t.suggestedQty : '',
            wastageQuantity: '',
            remark: '',
          }))
        );
      } else {
        setItemRows([{ itemId: activeItems[0]?.id || '', quantity: '', wastageQuantity: '', remark: '' }]);
      }
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to log project material usage.');
    } finally {
      window.setTimeout(() => {
        usageSubmitLockRef.current = false;
        setIsSubmittingUsage(false);
      }, 350);
    }
  };

  // Open Edit Voucher Modal
  const handleOpenEditVoucher = (usage: ProjectMaterialUsage) => {
    setEditingVoucher(usage);
    setEditTeamId(usage.teamId);
    setEditSupervisor(usage.supervisorOrLeaderName || usage.supervisorOrLeader || '');
    setEditDate(usage.usageDate || (usage.date ? formatIsoToCountryYyyyMmDd(usage.date) : ''));
    setEditWorkDetails(usage.workDetails || '');
    setEditItemRows(
      usage.items.map((i) => ({
        itemId: i.itemId,
        quantity: i.quantity,
        wastageQuantity: i.wastageQuantity ?? '',
        remark: i.remark ?? '',
      }))
    );
    setEditReason('');
    setEditError('');
  };

  const handleSaveVoucherEdit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingVoucher || editSubmitLockRef.current) return;
    setEditError('');

    const validRows: ProjectUsageItemRow[] = [];
    const seenIds = new Set<string>();
    for (let i = 0; i < editItemRows.length; i++) {
      const r = editItemRows[i];
      if (!r.itemId) continue;
      if (seenIds.has(r.itemId)) {
        setEditError(`Row #${i + 1}: Duplicate material item selected. Please combine quantities into one row.`);
        return;
      }
      seenIds.add(r.itemId);
      const q = Number(r.quantity || 0);
      const wq = Number(r.wastageQuantity || 0);
      if (!Number.isFinite(q) || !Number.isFinite(wq) || q < 0 || wq < 0) {
        setEditError(`Row #${i + 1}: Quantities must be valid non-negative numbers.`);
        return;
      }
      if (q <= 0 && wq <= 0) {
        setEditError(`Row #${i + 1}: Please enter a valid quantity greater than 0.`);
        return;
      }
      const catItem = items.find((c) => c.id === r.itemId);
      if (catItem && isDiscreteUnit(catItem.unit)) {
        if ((q > 0 && !Number.isInteger(q)) || (wq > 0 && !Number.isInteger(wq))) {
          setEditError(
            `Row #${i + 1} (${catItem.itemName}): Quantity and wastage must be whole integers for "${catItem.unit}".`
          );
          return;
        }
      }
      const cleanRemark = (r.remark || '').trim();
      validRows.push({
        itemId: r.itemId,
        quantity: q,
        ...(wq > 0 ? { wastageQuantity: wq } : {}),
        ...(cleanRemark ? { remark: cleanRemark } : {}),
      });
    }

    if (validRows.length === 0) {
      setEditError('Voucher must contain at least one item.');
      return;
    }

    const tObj = teams.find((t) => t.id === editTeamId);
    editSubmitLockRef.current = true;
    try {
      updateProjectUsage(
        editingVoucher.id,
        {
          teamId: editTeamId,
          teamName: tObj?.teamName || editingVoucher.teamName,
          supervisorOrLeader: editSupervisor.trim(),
          supervisorOrLeaderName: editSupervisor.trim(),
          usageDate: editDate,
          workDetails: editWorkDetails.trim(),
          items: validRows,
        },
        editReason
      );

      setSuccessToast(
        `Usage Voucher ${editingVoucher.usageVoucherNumber} updated by ${actorDisplayName}. Edit logged & team in-hand balances recalculated.`
      );
      setEditingVoucher(null);
    } catch (err) {
      setEditError(
        err instanceof Error ? err.message : 'Unable to update usage voucher due to team stock custody limits.'
      );
    } finally {
      window.setTimeout(() => {
        editSubmitLockRef.current = false;
      }, 350);
    }
  };

  // Filtered usages history (supports filtering by a Main Project to show all its Sub-Projects too!)
  const filteredUsages = projectUsages.filter((pu) => {
    if (pu.isDeleted) return false;
    if (projectFilter !== 'all') {
      const childSubIds = new Set(
        projects.filter((p) => p.parentProjectId === projectFilter).map((p) => p.id)
      );
      const matchesProjectOrChild =
        pu.projectId === projectFilter ||
        pu.parentProjectId === projectFilter ||
        childSubIds.has(pu.projectId);
      if (!matchesProjectOrChild) return false;
    }
    if (teamFilter !== 'all' && pu.teamId !== teamFilter) return false;
    if (sectionFilter !== 'all' && pu.projectTypeId !== sectionFilter) return false;
    if (isSiteRestricted && !userHasSiteAccess(currentUser, pu.siteId, activeSites)) return false;
    if (searchFilter.trim()) {
      const q = searchFilter.toLowerCase();
      const matchVoucher = pu.usageVoucherNumber.toLowerCase().includes(q);
      const matchProj = (pu.projectName || '').toLowerCase().includes(q);
      const matchParent = (pu.parentProjectName || '').toLowerCase().includes(q);
      const matchTeam = (pu.teamName || '').toLowerCase().includes(q);
      const matchLead = (pu.supervisorOrLeader || pu.supervisorOrLeaderName || '').toLowerCase().includes(q);
      const matchDetails = (pu.workDetails || '').toLowerCase().includes(q);
      const matchItemRemarks = pu.items.some((r) => (r.remark || '').toLowerCase().includes(q));
      return matchVoucher || matchProj || matchParent || matchTeam || matchLead || matchDetails || matchItemRemarks;
    }
    return true;
  });

  const usagesPagination = usePagination(
    filteredUsages,
    DEFAULT_PAGE_SIZE,
    `${projectFilter}|${teamFilter}|${sectionFilter}|${searchFilter}`
  );

  // Reconcile project calculations (supports Major / Main Project family aggregation + Sub-Project breakdown)
  const reconcileProject = projects.find((p) => p.id === reconcileProjectId) || activeProjects[0];
  const reconcileChildSubProjects = React.useMemo(
    () =>
      reconcileProject
        ? activeProjects.filter((p) => p.parentProjectId === reconcileProject.id)
        : [],
    [reconcileProject, activeProjects]
  );
  const isReconcileMainProject =
    reconcileProject?.projectScope === 'main' || reconcileChildSubProjects.length > 0;
  const reconcileParentMainProject = reconcileProject?.parentProjectId
    ? projects.find((p) => p.id === reconcileProject.parentProjectId)
    : undefined;

  const reconcileUsages = React.useMemo(() => {
    if (!reconcileProject) return [];
    const childSubIdSet = new Set(reconcileChildSubProjects.map((s) => s.id));
    return projectUsages.filter(
      (pu) =>
        !pu.isDeleted &&
        (pu.projectId === reconcileProject.id ||
          pu.parentProjectId === reconcileProject.id ||
          childSubIdSet.has(pu.projectId))
    );
  }, [reconcileProject, reconcileChildSubProjects, projectUsages]);

  const reconcileSubProjectCards = React.useMemo(() => {
    if (!reconcileProject || reconcileChildSubProjects.length === 0) return [];
    return reconcileChildSubProjects.map((sub) => {
      const subVouchers = projectUsages.filter((pu) => !pu.isDeleted && pu.projectId === sub.id);
      const itemsMap = new Map<string, { installed: number; wastage: number; total: number }>();
      const teamsSet = new Set<string>();
      subVouchers.forEach((v) => {
        if (v.teamName) teamsSet.add(v.teamName);
        v.items.forEach((r) => {
          const cur = itemsMap.get(r.itemId) || { installed: 0, wastage: 0, total: 0 };
          const inst = Number(r.quantity || 0);
          const wast = Number(r.wastageQuantity || 0);
          cur.installed += inst;
          cur.wastage += wast;
          cur.total += inst + wast;
          itemsMap.set(r.itemId, cur);
        });
      });
      return {
        subProject: sub,
        vouchersCount: subVouchers.length,
        teamsCount: teamsSet.size,
        teamNames: Array.from(teamsSet),
        items: Array.from(itemsMap.entries()),
      };
    });
  }, [reconcileProject, reconcileChildSubProjects, projectUsages]);

  const reconcileTeamBreakdown = React.useMemo(() => {
    const map = new Map<
      string,
      {
        teamName: string;
        vouchersCount: number;
        itemsMap: Map<string, { installed: number; wastage: number; total: number }>;
      }
    >();
    const totalProjectItemsMap = new Map<string, { installed: number; wastage: number; total: number }>();

    reconcileUsages.forEach((pu) => {
      const tId = pu.teamId || 'unknown';
      const existing = map.get(tId) || {
        teamName: pu.teamName || 'Unknown Team',
        vouchersCount: 0,
        itemsMap: new Map<string, { installed: number; wastage: number; total: number }>(),
      };
      existing.vouchersCount++;

      pu.items.forEach((row) => {
        const inst = Number(row.quantity || 0);
        const wast = Number(row.wastageQuantity || 0);
        const cur = existing.itemsMap.get(row.itemId) || { installed: 0, wastage: 0, total: 0 };
        cur.installed += inst;
        cur.wastage += wast;
        cur.total += inst + wast;
        existing.itemsMap.set(row.itemId, cur);

        const grand = totalProjectItemsMap.get(row.itemId) || { installed: 0, wastage: 0, total: 0 };
        grand.installed += inst;
        grand.wastage += wast;
        grand.total += inst + wast;
        totalProjectItemsMap.set(row.itemId, grand);
      });
      map.set(tId, existing);
    });

    return {
      teams: Array.from(map.values()),
      totalItems: Array.from(totalProjectItemsMap.entries()),
    };
  }, [reconcileUsages]);

  // Full Report for This Site (Project) calculation (used in Usage Vouchers History tab modal)
  const fullSiteReportData = React.useMemo(() => {
    const targetProjId = fullSiteReportProjectId || (projectFilter !== 'all' ? projectFilter : '');
    if (!targetProjId) return null;
    const targetProj = projects.find((p) => p.id === targetProjId);
    if (!targetProj) return null;

    const childSubs = projects.filter((p) => !p.isDeleted && p.parentProjectId === targetProj.id);
    const childSubIds = new Set(childSubs.map((s) => s.id));
    const isMainUmbrella = targetProj.projectScope === 'main' || childSubs.length > 0;
    const branchInfo = resolveProjectBranch(targetProj);

    const matchingUsages = projectUsages
      .filter((pu) => {
        if (pu.isDeleted) return false;
        return (
          pu.projectId === targetProj.id ||
          pu.parentProjectId === targetProj.id ||
          childSubIds.has(pu.projectId)
        );
      })
      .sort((a, b) => {
        const da = a.usageDate || a.date || '';
        const db = b.usageDate || b.date || '';
        return db.localeCompare(da);
      });

    interface UnitTotalAgg {
      unit: string;
      installedQty: number;
      wastageQty: number;
      totalConsumedQty: number;
      totalCost: number;
      itemsCount: number;
    }

    interface TeamItemAgg {
      itemId: string;
      itemCode: string;
      itemName: string;
      category: string;
      unit: string;
      unitCost: number;
      installedQty: number;
      wastageQty: number;
      totalConsumedQty: number;
      totalCost: number;
    }

    interface TeamVoucherLine {
      voucherId: string;
      voucherNumber: string;
      date: string;
      subProjectName: string;
      supervisor: string;
      workDetails: string;
      itemId: string;
      itemCode: string;
      itemName: string;
      unit: string;
      unitCost: number;
      installedQty: number;
      wastageQty: number;
      totalConsumedQty: number;
      lineCost: number;
      remark: string;
    }

    interface TeamReportGroup {
      teamId: string;
      teamName: string;
      leaderName: string;
      siteName: string;
      vouchersCount: number;
      voucherLines: TeamVoucherLine[];
      materialsSummary: TeamItemAgg[];
      unitTotals: UnitTotalAgg[];
      teamTotalInstalled: number;
      teamTotalWastage: number;
      teamTotalConsumed: number;
      teamTotalCost: number;
    }

    const buildUnitTotals = (rows: TeamItemAgg[]): UnitTotalAgg[] => {
      const map = new Map<string, UnitTotalAgg>();
      rows.forEach((r) => {
        const displayUnit = (r.unit || 'Nos').trim() || 'Nos';
        const key = displayUnit.toLowerCase();
        const existing = map.get(key) || {
          unit: displayUnit,
          installedQty: 0,
          wastageQty: 0,
          totalConsumedQty: 0,
          totalCost: 0,
          itemsCount: 0,
        };
        existing.installedQty += r.installedQty;
        existing.wastageQty += r.wastageQty;
        existing.totalConsumedQty += r.totalConsumedQty;
        existing.totalCost += r.totalCost;
        existing.itemsCount += 1;
        map.set(key, existing);
      });
      return Array.from(map.values());
    };

    const teamsMap = new Map<
      string,
      {
        teamId: string;
        teamName: string;
        leaderName: string;
        siteName: string;
        voucherIds: Set<string>;
        voucherLines: TeamVoucherLine[];
        materialsMap: Map<string, TeamItemAgg>;
        teamTotalInstalled: number;
        teamTotalWastage: number;
        teamTotalConsumed: number;
        teamTotalCost: number;
      }
    >();

    const allMaterialsMap = new Map<
      string,
      TeamItemAgg & {
        teamsInvolved: Set<string>;
        teamBreakdown: Map<string, { teamName: string; installedQty: number; wastageQty: number; totalConsumedQty: number }>;
      }
    >();

    let grandTotalInstalled = 0;
    let grandTotalWastage = 0;
    let grandTotalConsumed = 0;
    let grandTotalCost = 0;

    matchingUsages.forEach((pu) => {
      const tId = pu.teamId || pu.teamName || 'unknown-team';
      const tMaster = teams.find((t) => t.id === pu.teamId);
      const tSite = sites.find((s) => s.id === (tMaster?.assignedSiteId || pu.siteId));
      const tName = pu.teamName || tMaster?.teamName || 'Field Team';
      const lName =
        pu.supervisorOrLeaderName ||
        pu.supervisorOrLeader ||
        tMaster?.teamLeaderName ||
        '—';

      let teamEntry = teamsMap.get(tId);
      if (!teamEntry) {
        teamEntry = {
          teamId: tId,
          teamName: tName,
          leaderName: lName,
          siteName: tSite?.name || branchInfo.siteName || '—',
          voucherIds: new Set<string>(),
          voucherLines: [],
          materialsMap: new Map<string, TeamItemAgg>(),
          teamTotalInstalled: 0,
          teamTotalWastage: 0,
          teamTotalConsumed: 0,
          teamTotalCost: 0,
        };
        teamsMap.set(tId, teamEntry);
      }
      teamEntry.voucherIds.add(pu.id);

      pu.items.forEach((row) => {
        const itm = items.find((i) => i.id === row.itemId);
        const canonicalItemKey = row.itemId || itm?.id || itm?.itemCode || 'unknown';
        const unitCost = Number(itm?.unitPrice || 0);
        const installedQty = Number(row.quantity || 0);
        const wastageQty = Number(row.wastageQuantity || 0);
        const totalConsumedQty = installedQty + wastageQty;
        const lineCost = totalConsumedQty * unitCost;

        teamEntry!.voucherLines.push({
          voucherId: pu.id,
          voucherNumber: pu.usageVoucherNumber,
          date: formatDateTime(pickBestTimestamp(pu.date, pu.createdAt, pu.usageDate)),
          subProjectName: pu.projectName || targetProj.projectName,
          supervisor: lName,
          workDetails: pu.workDetails || '—',
          itemId: canonicalItemKey,
          itemCode: itm?.itemCode || 'ITEM',
          itemName: itm?.itemName || 'Material Item',
          unit: itm?.unit || 'Nos',
          unitCost,
          installedQty,
          wastageQty,
          totalConsumedQty,
          lineCost,
          remark: (row.remark || '').trim(),
        });

        const curMat = teamEntry!.materialsMap.get(canonicalItemKey) || {
          itemId: canonicalItemKey,
          itemCode: itm?.itemCode || 'ITEM',
          itemName: itm?.itemName || 'Material Item',
          category: itm?.category || 'General',
          unit: itm?.unit || 'Nos',
          unitCost,
          installedQty: 0,
          wastageQty: 0,
          totalConsumedQty: 0,
          totalCost: 0,
        };
        curMat.installedQty += installedQty;
        curMat.wastageQty += wastageQty;
        curMat.totalConsumedQty += totalConsumedQty;
        curMat.totalCost += lineCost;
        teamEntry!.materialsMap.set(canonicalItemKey, curMat);

        teamEntry!.teamTotalInstalled += installedQty;
        teamEntry!.teamTotalWastage += wastageQty;
        teamEntry!.teamTotalConsumed += totalConsumedQty;
        teamEntry!.teamTotalCost += lineCost;

        const grandMat = allMaterialsMap.get(canonicalItemKey) || {
          itemId: canonicalItemKey,
          itemCode: itm?.itemCode || 'ITEM',
          itemName: itm?.itemName || 'Material Item',
          category: itm?.category || 'General',
          unit: itm?.unit || 'Nos',
          unitCost,
          installedQty: 0,
          wastageQty: 0,
          totalConsumedQty: 0,
          totalCost: 0,
          teamsInvolved: new Set<string>(),
          teamBreakdown: new Map<string, { teamName: string; installedQty: number; wastageQty: number; totalConsumedQty: number }>(),
        };
        grandMat.installedQty += installedQty;
        grandMat.wastageQty += wastageQty;
        grandMat.totalConsumedQty += totalConsumedQty;
        grandMat.totalCost += lineCost;
        grandMat.teamsInvolved.add(tName);
        const tb = grandMat.teamBreakdown.get(tId) || {
          teamName: tName,
          installedQty: 0,
          wastageQty: 0,
          totalConsumedQty: 0,
        };
        tb.installedQty += installedQty;
        tb.wastageQty += wastageQty;
        tb.totalConsumedQty += totalConsumedQty;
        grandMat.teamBreakdown.set(tId, tb);
        allMaterialsMap.set(canonicalItemKey, grandMat);

        grandTotalInstalled += installedQty;
        grandTotalWastage += wastageQty;
        grandTotalConsumed += totalConsumedQty;
        grandTotalCost += lineCost;
      });
    });

    const teamsBreakdown: TeamReportGroup[] = Array.from(teamsMap.values()).map((t) => {
      const materialsSummary = Array.from(t.materialsMap.values());
      return {
        teamId: t.teamId,
        teamName: t.teamName,
        leaderName: t.leaderName,
        siteName: t.siteName,
        vouchersCount: t.voucherIds.size,
        voucherLines: t.voucherLines,
        materialsSummary,
        unitTotals: buildUnitTotals(materialsSummary),
        teamTotalInstalled: t.teamTotalInstalled,
        teamTotalWastage: t.teamTotalWastage,
        teamTotalConsumed: t.teamTotalConsumed,
        teamTotalCost: t.teamTotalCost,
      };
    });

    const consolidatedMaterials = Array.from(allMaterialsMap.values()).map((m) => ({
      ...m,
      teamsList: Array.from(m.teamsInvolved),
      teamsQtyBreakdown: Array.from(m.teamBreakdown.values()),
    }));

    const grandUnitTotals = buildUnitTotals(consolidatedMaterials);

    return {
      project: targetProj,
      branchName: branchInfo.siteName || targetProj.district || 'General Site',
      isMainUmbrella,
      childSubsCount: childSubs.length,
      vouchersCount: matchingUsages.length,
      teamsBreakdown,
      consolidatedMaterials,
      grandUnitTotals,
      grandTotalInstalled,
      grandTotalWastage,
      grandTotalConsumed,
      grandTotalCost,
    };
  }, [
    fullSiteReportProjectId,
    projectFilter,
    projects,
    projectUsages,
    teams,
    sites,
    items,
    resolveProjectBranch,
  ]);

  return (
    <div className="space-y-6">
      {/* Top Banner */}
      <div className="relative bg-gradient-to-r from-slate-900 via-emerald-950 to-slate-900 text-white rounded-2xl p-6 sm:p-7 border border-slate-800 shadow-sm overflow-hidden">
        <div className="absolute top-0 right-0 -mt-8 -mr-8 w-64 h-64 rounded-full bg-emerald-500/10 blur-3xl pointer-events-none" />
        <div className="absolute bottom-0 left-1/3 -mb-8 w-64 h-64 rounded-full bg-indigo-500/10 blur-3xl pointer-events-none" />

        <div className="relative z-10 flex flex-col lg:flex-row lg:items-center justify-between gap-5">
          <div className="space-y-1.5 max-w-2xl">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-500/15 text-emerald-300 border border-emerald-500/30 text-[11px] font-bold tracking-wider uppercase">
              <FolderKanban className="w-3.5 h-3.5 text-emerald-400" />
              <span>Field Consumption &amp; Reconciliation</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight">
              Project Material Usage & Multi-Team Tracking
            </h1>
            <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
              Log items consumed on projects, load section templates, and reconcile multi-team material consumption
            </p>
          </div>

          <div className="flex items-center gap-2.5 text-xs font-medium text-slate-200 bg-slate-950/60 backdrop-blur-md border border-slate-800 rounded-xl px-4 py-2.5 shrink-0">
            <Layers className="w-4 h-4 text-emerald-400" />
            <span>Active Projects: <strong className="text-white">{activeProjects.length}</strong></span>
            <span className="text-slate-600">|</span>
            <span>Logged Usages: <strong className="text-emerald-300">{projectUsages.length}</strong></span>
          </div>
        </div>
      </div>

      {/* Global Operational Workflow Guide Card */}
      <div className="bg-gradient-to-r from-slate-900 via-teal-950 to-slate-900 border border-teal-500/30 rounded-2xl p-5 text-white shadow-xl space-y-3">
        <div className="flex items-center justify-between border-b border-teal-800/60 pb-3">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-teal-500/20 text-teal-300 border border-teal-500/30 flex items-center justify-center font-bold">
              <Compass className="w-4 h-4" />
            </div>
            <div>
              <h3 className="font-extrabold text-sm text-white tracking-tight">
                Standard Operational Workflow & Stock Governance Guide
              </h3>
              <p className="text-[11px] text-teal-200">
                End-to-end asset tracking from warehouse receipt to field team installation and FOC client drawdown.
              </p>
            </div>
          </div>
          <span className="text-[10px] font-bold uppercase tracking-wider bg-teal-500/20 text-teal-300 border border-teal-500/30 px-2.5 py-1 rounded-full">
            Global Best Practice
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
          <div className="bg-slate-900/80 p-3 rounded-xl border border-teal-800/50 space-y-1">
            <div className="font-bold text-teal-300 flex items-center gap-1.5">
              <span className="w-5 h-5 rounded-full bg-teal-500/20 text-teal-300 flex items-center justify-center text-[10px] font-black">1</span>
              <span>Inbound & FOC Logistics</span>
            </div>
            <p className="text-[11px] text-slate-300 leading-relaxed">
              Receive company stock via Purchase Orders (Main Stock) or record Client Free-Issue shipments (FOC) under Client Free-Issue registry.
            </p>
          </div>

          <div className="bg-slate-900/80 p-3 rounded-xl border border-teal-800/50 space-y-1">
            <div className="font-bold text-teal-300 flex items-center gap-1.5">
              <span className="w-5 h-5 rounded-full bg-teal-500/20 text-teal-300 flex items-center justify-center text-[10px] font-black">2</span>
              <span>Issue to Teams (Dispatch)</span>
            </div>
            <p className="text-[11px] text-slate-300 leading-relaxed">
              Dispatch stock from Site Branch inventory yards to Field Teams via <strong>Issue to Teams</strong> so teams hold verified in-hand custody.
            </p>
          </div>

          <div className="bg-slate-900/80 p-3 rounded-xl border border-teal-800/50 space-y-1">
            <div className="font-bold text-teal-300 flex items-center gap-1.5">
              <span className="w-5 h-5 rounded-full bg-teal-500/20 text-teal-300 flex items-center justify-center text-[10px] font-black">3</span>
              <span>Project Usage & FOC Priority</span>
            </div>
            <p className="text-[11px] text-slate-300 leading-relaxed">
              Log project installations. The system automatically deducts from team custody and prioritizes FOC client stock drawdown.
            </p>
          </div>
        </div>
      </div>

      {/* Central Admin Pending Cross-Project Override Review Banner */}
      {isCentralAdmin && crossProjectRequests.filter((r) => r.status === 'Pending Admin Review').length > 0 && (
        <div className="bg-gradient-to-r from-amber-900 via-amber-950 to-slate-900 border border-amber-600/50 rounded-2xl p-5 text-white shadow-xl space-y-3">
          <div className="flex items-center justify-between border-b border-amber-800/60 pb-3">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-xl bg-amber-500/20 text-amber-400 border border-amber-500/30 flex items-center justify-center font-bold">
                <AlertTriangle className="w-4 h-4" />
              </div>
              <div>
                <h3 className="font-extrabold text-sm text-white tracking-tight">
                  Pending Cross-Project Override Requests ({crossProjectRequests.filter((r) => r.status === 'Pending Admin Review').length})
                </h3>
                <p className="text-[11px] text-amber-200">
                  Field teams have requested to use project-reserved stock on different projects. Review & Accept to approve and post usage.
                </p>
              </div>
            </div>
          </div>

          <div className="space-y-2 max-h-60 overflow-y-auto pr-1">
            {crossProjectRequests
              .filter((r) => r.status === 'Pending Admin Review')
              .map((req) => (
                <div key={req.id} className="bg-slate-900/90 border border-amber-800/60 p-3 rounded-xl flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="space-y-1 text-xs">
                    <div className="flex items-center gap-2">
                      <span className="font-mono font-bold text-amber-400">{req.requestNumber}</span>
                      <span className="text-slate-400">·</span>
                      <span className="font-semibold text-white">Project: {req.projectName}</span>
                      <span className="text-slate-400">·</span>
                      <span className="text-slate-300">Team: {req.teamName}</span>
                    </div>
                    <div className="text-[11px] text-amber-200">
                      Requested by: <strong>{req.requestedBy}</strong> ({new Date(req.requestedDate).toLocaleString()})
                    </div>
                    <div className="text-[11px] text-slate-300">
                      Items: {req.items.map((i) => {
                        const itm = items.find((x) => x.id === i.itemId);
                        return `${i.quantity}x ${itm?.itemCode || itm?.itemName || 'Item'}`;
                      }).join(', ')}
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => {
                        try {
                          acceptCrossProjectOverrideRequest(req.id, 'Approved via Admin Review Panel');
                          setSuccessToast(`Cross-Project Override Request ${req.requestNumber} accepted and material usage logged!`);
                        } catch (err) {
                          setErrorMsg(
                            err instanceof Error
                              ? err.message
                              : `Unable to accept override request ${req.requestNumber}.`
                          );
                        }
                      }}
                      className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-500 text-white rounded-lg text-xs font-bold transition shadow-xs cursor-pointer"
                    >
                      ✓ Review & Accept
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        try {
                          rejectCrossProjectOverrideRequest(req.id, 'Rejected by Central Admin');
                          setSuccessToast(`Cross-Project Override Request ${req.requestNumber} rejected.`);
                        } catch (err) {
                          setErrorMsg(
                            err instanceof Error
                              ? err.message
                              : `Unable to reject override request ${req.requestNumber}.`
                          );
                        }
                      }}
                      className="px-3 py-1.5 bg-rose-600/80 hover:bg-rose-600 text-white rounded-lg text-xs font-bold transition shadow-xs cursor-pointer"
                    >
                      Reject
                    </button>
                  </div>
                </div>
              ))}
          </div>
        </div>
      )}

      {/* Ribbon-Tag Section Sub-Navigation Tabs */}
      <div className="flex flex-wrap items-center gap-2.5 border-b border-slate-200/80 pt-1 pb-3">
        <RibbonButton
          tone="emerald"
          icon={FileText}
          active={activeTab === 'log'}
          onClick={() => setActiveTab('log')}
        >
          Log Material Usage
        </RibbonButton>

        <RibbonButton
          tone="indigo"
          icon={Clock}
          active={activeTab === 'history'}
          badge={filteredUsages.length}
          onClick={() => setActiveTab('history')}
        >
          Usage Vouchers History
        </RibbonButton>

        <RibbonButton
          tone="sky"
          icon={Users2}
          active={activeTab === 'reconciliation'}
          onClick={() => setActiveTab('reconciliation')}
        >
          Project &amp; Multi-Team Reconciliation
        </RibbonButton>
      </div>

      {successToast && (
        <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-lg text-emerald-800 text-xs font-semibold flex items-center justify-between">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-600" />
            <span>{successToast}</span>
          </div>
          <button onClick={() => setSuccessToast(null)} className="text-emerald-700 hover:underline">
            Dismiss
          </button>
        </div>
      )}

      {/* TAB 1: LOG MATERIAL USAGE */}
      {activeTab === 'log' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Form Card (2 Cols) */}
          <div className="lg:col-span-2 bg-white border border-slate-200/90 rounded-2xl p-4 sm:p-6 shadow-sm">
            {/* Header Banner */}
            <div className="bg-gradient-to-r from-teal-900 via-slate-800 to-slate-900 text-white rounded-xl p-4 shadow-sm mb-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h2 className="text-sm font-bold uppercase tracking-wider flex items-center gap-2 text-teal-300">
                  <FileText className="w-4.5 h-4.5 text-teal-400" />
                  <span>Enter Used Materials to Project</span>
                </h2>
                <p className="text-[11px] text-slate-300 mt-0.5">
                  Record materials consumed on-site, assign executing teams, and auto-deduct in-hand balances.
                </p>
              </div>

              {targetSection && (
                <span className="px-3 py-1 rounded-full text-xs font-bold bg-teal-500/20 text-teal-200 border border-teal-500/40 shrink-0 self-start sm:self-auto flex items-center gap-1.5">
                  <Layers className="w-3.5 h-3.5 text-teal-300" />
                  <span>Section: {targetSection.name}</span>
                </span>
              )}
            </div>

            {errorMsg && (
              <div className="mb-4 p-3 bg-rose-50 border border-rose-200 rounded-xl text-rose-800 text-xs font-semibold flex items-center gap-2 shadow-2xs">
                <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0" />
                <span>{errorMsg}</span>
              </div>
            )}

            <form onSubmit={handleSubmitUsage} className="space-y-4">
              {/* ============================================================================
               * CARD 1 — TEAM & AREA SELECTION (Section, Area/Site, Team & Auto-Detected FOC)
               * ============================================================================ */}
              <div className="p-4 bg-gradient-to-br from-[#233e54] via-[#27465f] to-[#2b4d68] border border-[#3c6687] rounded-xl shadow-sm space-y-3.5">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-[#3d6889] pb-2.5">
                  <div>
                    <span className="text-xs font-bold text-white uppercase tracking-wider flex items-center gap-1.5">
                      <Users2 className="w-4 h-4 text-sky-300" />
                      <span>1. Team &amp; Area Selection</span>
                    </span>
                    <span className="text-[11px] text-sky-100/85 block mt-0.5">
                      {isNewConnectionSection && isNcTeamAreaLocked
                        ? 'Section, Team & Area are locked for this session so you can log entries continuously.'
                        : 'Select your Project Section, Site Branch / Area, and Executing Team. Active Client FOC stock is detected automatically.'}
                    </span>
                  </div>

                  <div className="flex items-center gap-2 shrink-0 self-start sm:self-auto">
                    {targetSection && (
                      <span className="text-[11px] font-bold text-slate-800 bg-white/95 border border-white/80 px-2.5 py-1 rounded-full flex items-center gap-1 shadow-xs">
                        <CheckCircle2 className="w-3 h-3 text-teal-600" />
                        <span>{(targetSection.templateItems || []).length} BOM · {activeSectionCustomFields.length} Tech Field(s)</span>
                      </span>
                    )}
                    {isNewConnectionSection &&
                      (isNcTeamAreaLocked ? (
                        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-400/20 text-amber-200 border border-amber-300/50 text-[11px] font-extrabold uppercase tracking-wider">
                          <Lock className="w-3.5 h-3.5 text-amber-300" />
                          <span>Locked Session</span>
                        </span>
                      ) : (
                        <button
                          type="button"
                          onClick={() => {
                            if (!selectedTeamId || !supervisorName.trim() || !ncSessionArea.trim()) {
                              setErrorMsg(
                                `Please select the Field Team, Supervisor, and enter "${card1WorkAreaMeta.cleanLabel}" before locking.`
                              );
                              return;
                            }
                            setErrorMsg('');
                            setIsNcTeamAreaLocked(true);
                            setSuccessToast(
                              `Team "${currentTeam?.teamName || 'Team'}" & ${card1WorkAreaMeta.cleanLabel} "${ncSessionArea.trim()}" locked for this session!`
                            );
                          }}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-sky-400 hover:bg-sky-300 text-slate-950 text-xs font-extrabold transition cursor-pointer shadow-xs"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          <span>Lock Team / Area</span>
                        </button>
                      ))}
                  </div>
                </div>

                {/* Sub-Panel A: Project Section / Type Selector (User-Added Sections Only) */}
                <div className="p-3.5 bg-[#182e40]/85 border border-[#4879a0]/70 rounded-xl space-y-3">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div>
                      <label className="text-[11px] font-extrabold text-sky-200 uppercase tracking-wider flex items-center gap-1.5">
                        <Layers className="w-3.5 h-3.5 text-sky-300" />
                        <span>Project Section / Type *</span>
                      </label>
                      <span className="text-[11px] text-sky-100/80 block mt-0.5">
                        {isCentralAdmin ? (
                          <>
                            Register New Project Section: <strong>e.g. Telecom / Water / Power New Connection, Cable Development, etc.</strong>
                          </>
                        ) : (
                          <>Select a Project Section configured by your Main Admin to log material usage.</>
                        )}
                      </span>
                    </div>

                    {isCentralAdmin && onNavigate && (
                      <button
                        type="button"
                        onClick={() => onNavigate('projects-sections')}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-sky-400 hover:bg-sky-300 text-slate-950 text-xs font-extrabold transition cursor-pointer shadow-xs shrink-0 self-start sm:self-auto"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>Section Registry</span>
                      </button>
                    )}
                  </div>

                  {registeredSections.length === 0 ? (
                    <div className="p-4 rounded-xl bg-slate-900/75 border-2 border-dashed border-sky-400/60 text-center space-y-2.5">
                      <div className="text-xs sm:text-sm font-extrabold text-white">
                        {isCentralAdmin
                          ? 'Register New Project Section: e.g. Telecom / Water / Power New Connection, etc.'
                          : 'No Project Sections Available Yet'}
                      </div>
                      <p className="text-[11px] text-sky-100/85 max-w-xl mx-auto">
                        {isCentralAdmin
                          ? 'No project sections have been added yet. Register your sections in the Section Registry — only the sections you add will appear here.'
                          : 'No project sections have been configured yet. Please contact the Main Admin to add sections in the Section Registry.'}
                      </p>
                      {isCentralAdmin && onNavigate && (
                        <button
                          type="button"
                          onClick={() => onNavigate('projects-sections')}
                          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-emerald-400 hover:bg-emerald-300 text-slate-950 text-xs font-extrabold transition cursor-pointer shadow-sm"
                        >
                          <Plus className="w-4 h-4" />
                          <span>Open New Section Registry</span>
                        </button>
                      )}
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                      {registeredSections.map((pt) => {
                        const isSelected = selectedSectionId === pt.id;
                        const bomCount = (pt.templateItems || []).length;
                        return (
                          <button
                            key={pt.id}
                            type="button"
                            onClick={() => handleSelectSection(pt.id)}
                            className={`p-2.5 rounded-xl border text-left transition-all cursor-pointer flex items-start justify-between gap-2 ${
                              isSelected
                                ? 'bg-[#0e2233] text-white border-sky-400 shadow-md ring-2 ring-sky-300/60'
                                : 'bg-white/95 hover:bg-white text-slate-900 border-white/80 shadow-xs'
                            }`}
                          >
                            <div className="min-w-0 flex-1">
                              <div className={`text-[10px] font-bold uppercase tracking-wider ${isSelected ? 'text-sky-300' : 'text-slate-500'}`}>
                                {pt.code || 'SEC'}
                              </div>
                              <div className="text-xs font-bold leading-snug whitespace-normal break-words">
                                {pt.name}
                              </div>
                            </div>
                            <span
                              className={`text-[10px] font-bold px-2 py-0.5 rounded-md shrink-0 mt-0.5 ${
                                isSelected ? 'bg-sky-500/25 text-sky-200 border border-sky-400/40' : 'bg-slate-100 text-slate-700'
                              }`}
                            >
                              {bomCount} BOM
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>

                {/* Sub-Panel B: Branch, Field Team, Supervisor, Date & Work Scope */}
                <div className="p-3.5 bg-[#1e384f]/90 border border-[#4879a0]/70 rounded-xl space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#3d6889]/70 pb-2">
                    <span className="text-[11px] font-extrabold text-sky-200 uppercase tracking-wider flex items-center gap-1.5">
                      <MapPin className="w-3.5 h-3.5 text-sky-300" />
                      <span>Site Branch, Team &amp; Area Details</span>
                    </span>
                    <span className="text-[10px] font-semibold text-sky-200/80">
                      Filtered for: {targetSection?.name || 'Selected Section'}
                    </span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-x-3.5 gap-y-3 items-start">
                    {/* Site Branch / Area */}
                    <div className="min-w-0">
                      <label className="block text-xs font-bold text-slate-100 leading-snug mb-1 truncate">
                        Site Branch / Area *
                      </label>
                      <select
                        value={selectedSiteId}
                        onChange={(e) => handleSiteChange(e.target.value)}
                        disabled={isSingleSiteLocked || (isNewConnectionSection && isNcTeamAreaLocked)}
                        className="w-full h-9 text-xs font-semibold px-3 border border-white/80 rounded-lg bg-white text-slate-900 shadow-xs focus:outline-none focus:ring-2 focus:ring-sky-400 disabled:bg-slate-200/90 disabled:text-slate-700 disabled:cursor-not-allowed"
                      >
                        {allowedSites.map((s) => (
                          <option key={s.id} value={s.id}>
                            {formatSiteHierarchyLabel(s, activeSites, true)}
                          </option>
                        ))}
                      </select>
                    </div>

                    {/* Executing Field Team (Filtered Strictly by Selected Section) */}
                    <div className="min-w-0">
                      <label className="block text-xs font-bold text-slate-100 leading-snug mb-1 truncate" title={`Executing Field Team * (${targetSection?.code || targetSection?.name || 'Section'})`}>
                        Executing Field Team * ({targetSection?.code || targetSection?.name || 'Section'})
                      </label>
                      <select
                        value={selectedTeamId}
                        onChange={(e) => handleTeamChange(e.target.value)}
                        disabled={isNewConnectionSection && isNcTeamAreaLocked}
                        className="w-full h-9 text-xs font-semibold px-3 border border-white/80 rounded-lg bg-white text-slate-900 shadow-xs focus:outline-none focus:ring-2 focus:ring-sky-400 disabled:bg-slate-200/90 disabled:text-slate-700 disabled:cursor-not-allowed"
                        required
                      >
                        {availableTeams.length === 0 ? (
                          <option value="">
                            No Teams Registered Under {targetSection?.name || 'This Section'}
                          </option>
                        ) : (
                          availableTeams.map((t) => {
                            const selSiteName =
                              activeSites.find((s) => s.id === selectedSiteId)?.name || 'Site';
                            const isPendingFromPrev = t.assignedSiteId !== selectedSiteId;
                            return (
                              <option key={t.id} value={t.id}>
                                {t.teamName}
                                {isPendingFromPrev
                                  ? ` [Clearing Pending Stock on ${selSiteName}]`
                                  : t.assignmentStatus === 'Temporary'
                                  ? ` [${getTemporaryAssignmentBadgeLabel(selSiteName)}]`
                                  : ''}{' '}
                                (Lead: {t.teamLeaderName})
                              </option>
                            );
                          })
                        )}
                      </select>
                    </div>

                    {/* Supervisor / Team Leader */}
                    <div className="min-w-0">
                      <label className="block text-xs font-bold text-slate-100 leading-snug mb-1 truncate">
                        Supervisor or Team Leader *
                      </label>
                      <input
                        type="text"
                        value={supervisorName}
                        disabled={isNewConnectionSection && isNcTeamAreaLocked}
                        onChange={(e) => setSupervisorName(e.target.value)}
                        placeholder="e.g. Team Leader Name"
                        list="supervisor-presets-unified"
                        className="w-full h-9 text-xs font-semibold px-3 border border-white/80 rounded-lg bg-white text-slate-900 shadow-xs focus:outline-none focus:ring-2 focus:ring-sky-400 disabled:bg-slate-200/90 disabled:text-slate-700 disabled:cursor-not-allowed"
                        required
                      />
                      <datalist id="supervisor-presets-unified">
                        {currentTeam && <option value={currentTeam.teamLeaderName} />}
                        {activeUsers.map((u) => (
                          <option key={u.id} value={u.fullName}>
                            {u.fullName} ({u.role})
                          </option>
                        ))}
                      </datalist>
                    </div>

                    {/* Industry-Specific Work / Exchange / LEA Area (Mandatory, Empty by Default) */}
                    <div className="min-w-0">
                      <label
                        className="block text-xs font-bold text-slate-100 leading-snug mb-1 truncate"
                        title={card1WorkAreaMeta.label}
                      >
                        {card1WorkAreaMeta.label}
                      </label>
                      <input
                        type="text"
                        value={ncSessionArea}
                        disabled={isNewConnectionSection && isNcTeamAreaLocked}
                        onChange={(e) => setNcSessionArea(e.target.value)}
                        placeholder={card1WorkAreaMeta.placeholder}
                        className="w-full h-9 text-xs font-semibold px-3 border border-white/80 rounded-lg bg-white text-slate-900 shadow-xs focus:outline-none focus:ring-2 focus:ring-sky-400 disabled:bg-slate-200/90 disabled:text-slate-700 disabled:cursor-not-allowed"
                        required
                      />
                    </div>

                    {/* Usage Date */}
                    <div className="min-w-0">
                      <label className="block text-xs font-bold text-slate-100 leading-snug mb-1 truncate">
                        Usage Date *
                      </label>
                      <input
                        type="date"
                        value={usageDate}
                        disabled={isNewConnectionSection && isNcTeamAreaLocked}
                        onChange={(e) => setUsageDate(e.target.value)}
                        className="w-full h-9 text-xs font-semibold px-3 border border-white/80 rounded-lg bg-white text-slate-900 shadow-xs focus:outline-none focus:ring-2 focus:ring-sky-400 disabled:bg-slate-200/90 disabled:text-slate-700 disabled:cursor-not-allowed"
                        required
                      />
                    </div>

                    {/* Work Details / Scope */}
                    <div className="min-w-0">
                      <label className="block text-xs font-bold text-slate-100 leading-snug mb-1 truncate">
                        Work Details / Remarks
                      </label>
                      <input
                        type="text"
                        value={workDetails}
                        onChange={(e) => setWorkDetails(e.target.value)}
                        placeholder="e.g. Fibre Drop Installation, Splice & Termination"
                        className="w-full h-9 text-xs font-medium px-3 border border-white/80 rounded-lg bg-white text-slate-900 shadow-xs focus:outline-none focus:ring-2 focus:ring-sky-400"
                      />
                    </div>
                  </div>

                  {availableTeams.length === 0 && (
                    <div className="px-3 py-2 rounded-lg bg-amber-500/15 border border-amber-300/40 text-[11px] font-semibold text-amber-200 flex items-center gap-2">
                      <AlertTriangle className="w-3.5 h-3.5 text-amber-300 shrink-0" />
                      <span>
                        No teams on this site are assigned to <strong>{targetSection?.name || 'this section'}</strong>
                        {siteAssignedTeams.length > 0
                          ? ` (${siteAssignedTeams.length} site team(s) belong to other sections).`
                          : '.'}
                      </span>
                    </div>
                  )}
                </div>

                {/* AUTO-DETECTED CLIENT FREE STOCK (FOC) BANNER ON AREA & SECTION SELECTION */}
                {(projectFreeMaterials.length > 0 || primaryDetectedAreaFoc) && (() => {
                  const bannerFocPool =
                    projectFreeMaterials.some(
                      (f) => (f.uninstalledProjectBalance || 0) > 0 || (f.remainingBalance || 0) > 0
                    )
                      ? {
                          project:
                            effectiveNcMainProjectObj ||
                            (activeTargetProject?.parentProjectId
                              ? projects.find((mp) => mp.id === activeTargetProject.parentProjectId)
                              : activeTargetProject) ||
                            primaryDetectedAreaFoc?.project,
                          focItems: projectFreeMaterials.filter(
                            (f) => (f.uninstalledProjectBalance || 0) > 0 || (f.remainingBalance || 0) > 0
                          ),
                          clientName:
                            existingProjectFocClientId ||
                            primaryDetectedAreaFoc?.clientName ||
                            activeTargetProject?.customerName ||
                            'Client / Principal',
                          isLinkedToCurrentTarget: true,
                        }
                      : primaryDetectedAreaFoc
                      ? { ...primaryDetectedAreaFoc, isLinkedToCurrentTarget: false }
                      : null;

                  if (!bannerFocPool || bannerFocPool.focItems.length === 0) return null;

                  return (
                    <div className="p-3.5 bg-gradient-to-r from-indigo-950/95 via-purple-950/95 to-indigo-950/95 border-2 border-purple-400/80 rounded-xl text-xs space-y-2 shadow-sm">
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-purple-500/35 pb-2">
                        <div className="flex items-center gap-2">
                          <span className="w-7 h-7 rounded-lg bg-purple-400/20 border border-purple-300/50 flex items-center justify-center text-purple-200 shrink-0">
                            <Gift className="w-4 h-4" />
                          </span>
                          <div>
                            <div className="font-extrabold text-white flex flex-wrap items-center gap-1.5">
                              <span>Client Material (FOC) Available for this Area</span>
                              {bannerFocPool.project && (
                                <span className="font-mono text-[11px] bg-purple-500/30 border border-purple-300/40 px-2 py-0.5 rounded text-purple-100">
                                  [{bannerFocPool.project.projectId}] {bannerFocPool.project.projectName}
                                </span>
                              )}
                            </div>
                            <div className="text-[11px] text-purple-200/95 mt-1 flex flex-wrap items-center gap-1.5">
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-amber-400/20 border border-amber-300/60 text-amber-200 font-extrabold">
                                Client: {bannerFocPool.clientName}
                              </span>
                              <span>· Items in this pool automatically deduct from Client FOC Stock; all other items deduct from Company Stock.</span>
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center gap-2 shrink-0 self-start sm:self-auto">
                          {bannerFocPool.isLinkedToCurrentTarget ? (
                            <span className="px-2.5 py-1 rounded-full bg-emerald-400/20 border border-emerald-300/50 text-emerald-200 font-extrabold text-[10px] uppercase tracking-wider flex items-center gap-1">
                              <CheckCircle2 className="w-3 h-3" />
                              <span>Auto-Linked for Session</span>
                            </span>
                          ) : (
                            <button
                              type="button"
                              onClick={() => {
                                if (!bannerFocPool.project) return;
                                if (isNewConnectionSection) {
                                  setNcParentMainProjectId(bannerFocPool.project.id);
                                } else {
                                  setProjectEntryMode('existing');
                                  setSelectedProjectId(bannerFocPool.project.id);
                                  setNewParentProjectId(bannerFocPool.project.id);
                                }
                                setExistingProjectFocClientId(bannerFocPool.clientName);
                              }}
                              className="px-2.5 py-1 rounded-lg bg-purple-400 hover:bg-purple-300 text-slate-950 font-extrabold text-[11px] cursor-pointer shadow-xs"
                            >
                              Auto-Link This Area FOC Pool
                            </button>
                          )}
                        </div>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-1.5">
                        {bannerFocPool.focItems.map((fm) => {
                          const focAvail = Math.max(fm.uninstalledProjectBalance || 0, fm.remainingBalance || 0);
                          const fmClient = fm.clientName || bannerFocPool.clientName;
                          return (
                            <div
                              key={fm.itemId}
                              className="flex items-center justify-between gap-2 bg-white/95 px-2.5 py-1.5 rounded-lg border border-purple-200 font-mono text-[11px]"
                            >
                              <div className="min-w-0 flex-1">
                                <div className="text-slate-900 font-bold truncate">
                                  [{fm.itemCode}] {fm.itemName}
                                </div>
                                {fmClient && (
                                  <div className="text-[10px] font-sans font-extrabold text-purple-800 truncate">
                                    Client: {fmClient}
                                  </div>
                                )}
                              </div>
                              <span className="shrink-0 font-extrabold text-purple-800 bg-purple-50 px-2 py-0.5 rounded border border-purple-200">
                                {formatNumber(focAvail)} {fm.unit} Left
                              </span>
                            </div>
                          );
                        })}
                      </div>

                      {detectedAreaFocPools.length > 1 && (
                        <div className="flex flex-wrap items-center gap-1.5 pt-1 text-[11px] text-purple-200 border-t border-purple-500/30">
                          <span className="font-bold text-amber-200">
                            Multiple Client FOC Pools ({detectedAreaFocPools.length}) — Switch by Client &amp; Project:
                          </span>
                          {detectedAreaFocPools.map((pool) => {
                            const isActivePool = bannerFocPool.project?.id === pool.project.id;
                            return (
                              <button
                                key={pool.project.id}
                                type="button"
                                onClick={() => {
                                  if (isNewConnectionSection) {
                                    setNcParentMainProjectId(pool.project.id);
                                  } else {
                                    setProjectEntryMode('existing');
                                    setSelectedProjectId(pool.project.id);
                                    setNewParentProjectId(pool.project.id);
                                  }
                                  setExistingProjectFocClientId(pool.clientName);
                                }}
                                className={`px-2 py-0.5 rounded-md font-bold text-[10px] border cursor-pointer transition ${
                                  isActivePool
                                    ? 'bg-white text-purple-950 border-white shadow-xs'
                                    : 'bg-purple-900/60 text-purple-100 border-purple-400/50 hover:bg-purple-800/80'
                                }`}
                              >
                                [{pool.project.projectId}] {pool.project.projectName} · Client: {pool.clientName}
                              </button>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  );
                })()}
                {(() => {
                  const activeProjLock = getProjectFocReconciliationState(
                    effectiveFocLookupProjectId || selectedProjectId
                  );
                  if (!activeProjLock.isLocked) return null;
                  return (
                    <div className="p-3.5 rounded-xl bg-rose-950/90 border-2 border-rose-400 text-rose-100 text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                      <div className="flex items-start gap-2">
                        <Lock className="w-4 h-4 text-rose-300 shrink-0 mt-0.5" />
                        <div>
                          <div className="font-extrabold text-white">
                            FOC Reconciliation Locked — Materials Cannot Be Used
                          </div>
                          <div className="text-[11px] text-rose-200 mt-0.5">
                            {activeProjLock.lockReason}
                          </div>
                        </div>
                      </div>
                      {activeProjLock.isStageCompletionPending && activeProjLock.rootProject && (
                        <button
                          type="button"
                          onClick={() =>
                            setFocReconciliationModalTarget({
                              projectId: activeProjLock.rootProject!.id,
                              mode: 'complete-stage',
                            })
                          }
                          className="px-3 py-1.5 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 font-extrabold text-[11px] shrink-0 cursor-pointer inline-flex items-center gap-1"
                        >
                          <ClipboardCheck className="w-3.5 h-3.5" />
                          <span>Complete Reconciliation Stage</span>
                        </button>
                      )}
                    </div>
                  );
                })()}
              </div>

              {/* ============================================================================
               * CARD 2 — SECTION STANDARD FORMATS (Loaded from New Section Registry)
               * ============================================================================ */}
              <div className="p-4 bg-gradient-to-br from-[#233e54] via-[#27465f] to-[#2b4d68] border border-[#3c6687] rounded-xl shadow-sm space-y-3.5">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-[#3d6889] pb-2.5">
                  <div>
                    <span className="text-xs font-bold text-white uppercase tracking-wider flex items-center gap-1.5">
                      <FileText className="w-4 h-4 text-sky-300" />
                      <span>
                        2. Section Standard Formats — {targetSection?.name || 'Project Section'}
                      </span>
                    </span>
                    <span className="text-[11px] text-sky-100/85 block mt-0.5">
                      {activeSectionCoreLabels.bannerSubtitle}
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0 self-start sm:self-auto">
                    <span className="px-2.5 py-1 rounded-full bg-sky-500/20 border border-sky-300/40 text-sky-100 text-[10px] font-extrabold uppercase tracking-wider">
                      {activeSectionCoreLabels.badgeLabel}
                    </span>
                    {isNewConnectionSection ? (
                      <button
                        type="button"
                        onClick={() => {
                          setShowQuickAddNcMainModal((prev) => !prev);
                          if (!quickNcMainSiteId) {
                            setQuickNcMainSiteId(
                              isSiteRestricted
                                ? selectedSiteId || allowedSites.find((s) => !s.isMainWarehouse)?.id || ''
                                : 'ALL_AREAS'
                            );
                          }
                        }}
                        className="px-3 py-1 rounded-lg bg-sky-400 hover:bg-sky-300 text-slate-950 font-extrabold text-[11px] flex items-center gap-1 shadow-xs cursor-pointer transition"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>{showQuickAddNcMainModal ? 'Close Quick Add' : 'Add Main Project'}</span>
                      </button>
                    ) : (
                      <div className="flex flex-wrap items-center gap-2 py-1">
                        <RibbonButton
                          size="sm"
                          tone="teal"
                          icon={FolderKanban}
                          active={projectEntryMode === 'existing'}
                          badge={sectionProjects.length}
                          onClick={() => setProjectEntryMode('existing')}
                        >
                          Registered Project
                        </RibbonButton>
                        <RibbonButton
                          size="sm"
                          tone="emerald"
                          icon={FolderPlus}
                          active={projectEntryMode === 'new'}
                          onClick={() => {
                            setProjectEntryMode('new');
                            if (!newParentProjectId && (primaryDetectedAreaFoc?.project.id || mainProjectsList.length > 0)) {
                              setNewParentProjectId(primaryDetectedAreaFoc?.project.id || mainProjectsList[0]?.id || '');
                            }
                          }}
                        >
                          New Sub-Project / Site
                        </RibbonButton>
                      </div>
                    )}
                  </div>
                </div>

                {/* Target Project / Sub-Project Selection Bar */}
                {isNewConnectionSection ? (
                  <div className="space-y-2.5">
                    {(showQuickAddNcMainModal || ncCandidateMainProjects.length === 0) && (
                      <div className="p-3 bg-slate-900/95 border border-sky-400/80 rounded-xl space-y-2.5">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="text-xs font-extrabold text-sky-300 uppercase tracking-wider">
                            🏢 Quick Add Approved Main Project ({targetSection?.name || 'New Connections'})
                          </div>
                          <span className="text-[10.5px] font-bold text-amber-300">
                            Only Approved / Passed / Ready to Implement with Official Ref No
                          </span>
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5 items-end">
                          <div className="sm:col-span-4">
                            <label className="block text-[11px] font-bold text-slate-200 mb-1">
                              Main Project Name *
                            </label>
                            <input
                              type="text"
                              value={quickNcMainName}
                              onChange={(e) => setQuickNcMainName(e.target.value)}
                              placeholder={`e.g. ${targetSection?.code || 'FTTH'} NEW CONNECTION PROJECT`}
                              className="w-full px-3 py-2 text-xs font-bold border border-white/80 rounded-lg bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-sky-400"
                            />
                          </div>
                          <div className="sm:col-span-2">
                            <label className="block text-[11px] font-bold text-amber-300 mb-1">
                              Approval Stage *
                            </label>
                            <select
                              value={quickNcMainApprovalStage}
                              onChange={(e) => setQuickNcMainApprovalStage(e.target.value as ProjectApprovalStage | '')}
                              className="w-full px-2.5 py-2 text-xs font-bold border border-amber-400 rounded-lg bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-amber-400"
                            >
                              <option value="">-- Stage * --</option>
                              {PROJECT_APPROVAL_STAGES.map((stage) => (
                                <option key={stage} value={stage}>
                                  {stage}
                                </option>
                              ))}
                            </select>
                          </div>
                          <div className="sm:col-span-2">
                            <label className="block text-[11px] font-bold text-amber-300 mb-1">
                              Official Ref No *
                            </label>
                            <input
                              type="text"
                              value={quickNcMainReferenceNo}
                              onChange={(e) => setQuickNcMainReferenceNo(e.target.value)}
                              placeholder="e.g. WO-2026-412"
                              className="w-full px-2.5 py-2 text-xs font-mono font-bold border border-amber-400 rounded-lg bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-amber-400"
                            />
                          </div>
                          <div className="sm:col-span-2">
                            <label className="block text-[11px] font-bold text-slate-200 mb-1">
                              Assigned Area *
                            </label>
                            <select
                              value={quickNcMainSiteId}
                              onChange={(e) => setQuickNcMainSiteId(e.target.value)}
                              className="w-full px-2.5 py-2 text-xs font-extrabold border border-emerald-400 rounded-lg bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-400"
                            >
                              {!isSiteRestricted && <option value="ALL_AREAS">🌐 ALL AREAS</option>}
                              {sortSitesHierarchically(
                                (isSiteRestricted ? allowedSites : activeSites).filter((s) => !s.isMainWarehouse)
                              ).map((s) => (
                                <option key={s.id} value={s.id}>
                                  {formatSiteHierarchyLabel(s, activeSites, true)}
                                </option>
                              ))}
                            </select>
                          </div>
                          <div className="sm:col-span-2">
                            <button
                              type="button"
                              onClick={handleQuickCreateNcMainProject}
                              className="w-full px-3 py-2 rounded-lg bg-emerald-400 hover:bg-emerald-300 text-slate-950 font-extrabold text-xs flex items-center justify-center gap-1 shadow-xs cursor-pointer transition"
                            >
                              <Check className="w-3.5 h-3.5" />
                              <span>Add Main</span>
                            </button>
                          </div>
                        </div>
                      </div>
                    )}

                    <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 items-stretch bg-white/95 p-3 rounded-xl border border-white/80 text-slate-900">
                      <div className="lg:col-span-6 flex flex-col justify-between">
                        <label className="block text-[10px] font-extrabold uppercase text-slate-500 mb-1">
                          Linked Main Project Pool ({targetSection?.name})
                        </label>
                        <select
                          value={effectiveNcMainProjectId}
                          onChange={(e) => setNcParentMainProjectId(e.target.value)}
                          className="w-full h-10 px-3 border border-slate-300 rounded-lg text-xs font-extrabold text-slate-900 bg-slate-50 focus:bg-white focus:ring-2 focus:ring-purple-400 focus:outline-none"
                        >
                          {ncCandidateMainProjects.length === 0 ? (
                            <option value="">-- No Main Project Registered Yet (Click Add Main Project) --</option>
                          ) : (
                            <>
                              {ncCandidateMainProjects.map((mp) => {
                                const focItems = getProjectFreeStockList(mp.id);
                                const focClientNames = Array.from(
                                  new Set(
                                    focItems.flatMap((fi) => fi.clientNames || (fi.clientName ? [fi.clientName] : []))
                                  )
                                ).join(', ');
                                const clientLabel = focClientNames || mp.customerName || '';
                                const areaBadge =
                                  mp.siteId === 'ALL_AREAS' || mp.siteName === 'ALL AREAS'
                                    ? '🌐 ALL AREAS'
                                    : `🏢 ${mp.siteName || 'Assigned Area'}`;
                                const refTag = mp.referenceNo ? ` · Ref: ${mp.referenceNo}` : '';
                                const stageTag = mp.approvalStage ? ` · ${mp.approvalStage}` : '';
                                return (
                                  <option key={mp.id} value={mp.id}>
                                    🏢 [{mp.projectId}] {mp.projectName}{refTag}{stageTag} ({areaBadge})
                                    {focItems.length > 0
                                      ? ` — 🎁 ${focItems.length} FOC Item(s)${clientLabel ? ` [Client: ${clientLabel}]` : ''}`
                                      : ' — Company Stock'}
                                  </option>
                                );
                              })}
                              <option value="">-- Direct Company Stock (No Main Project) --</option>
                            </>
                          )}
                        </select>
                        {effectiveNcMainProjectObj && (
                          <div className="mt-1.5 flex flex-wrap items-center gap-2 text-[11px]">
                            {effectiveNcMainProjectObj.referenceNo && (
                              <span className="font-mono font-bold text-slate-800 bg-slate-100 border border-slate-200 rounded px-2 py-0.5">
                                Ref: {effectiveNcMainProjectObj.referenceNo}
                              </span>
                            )}
                            {effectiveNcMainProjectObj.approvalStage && (
                              <span className="font-bold text-emerald-800 bg-emerald-50 border border-emerald-200 rounded px-2 py-0.5 inline-flex items-center gap-1">
                                <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                                <span>{effectiveNcMainProjectObj.approvalStage}</span>
                              </span>
                            )}
                            {projectFreeMaterials.length > 0 && (() => {
                              const activeFocClients = Array.from(
                                new Set(
                                  projectFreeMaterials.flatMap((fi) => fi.clientNames || (fi.clientName ? [fi.clientName] : []))
                                )
                              ).join(', ') || effectiveNcMainProjectObj.customerName;
                              if (!activeFocClients) return null;
                              return (
                                <span className="font-extrabold text-purple-900 bg-purple-50 border border-purple-200 rounded px-2 py-0.5 inline-flex items-center gap-1">
                                  <span>🎁 FOC Client: {activeFocClients}</span>
                                </span>
                              );
                            })()}
                          </div>
                        )}
                      </div>

                      <div className="lg:col-span-6 flex flex-col justify-center bg-emerald-50 border border-emerald-200 rounded-lg px-3 py-2 min-h-[58px]">
                        <div className="text-[10px] font-extrabold uppercase text-emerald-800 flex items-center justify-between gap-2">
                          <span>↳ Auto-Selected Area Sub-Project</span>
                          <span className="text-emerald-700 shrink-0">
                            {existingAreaSubProject ? '✓ Active' : '⚡ Auto-Links on Submit'}
                          </span>
                        </div>
                        <div className="font-mono font-bold text-emerald-950 text-xs truncate mt-0.5">
                          [{existingAreaSubProject?.projectId || expectedAreaSubProjectCode}]{' '}
                          {existingAreaSubProject?.projectName || expectedAreaSubProjectName}
                        </div>
                      </div>
                    </div>
                  </div>
                ) : projectEntryMode === 'new' ? (
                  <div className="p-3 bg-white/95 border border-white/80 rounded-xl space-y-3 text-slate-900">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      <button
                        type="button"
                        onClick={() => {
                          setNewProjectScope('sub');
                          if (!newParentProjectId && (primaryDetectedAreaFoc?.project.id || mainProjectsList.length > 0)) {
                            setNewParentProjectId(primaryDetectedAreaFoc?.project.id || mainProjectsList[0]?.id || '');
                          }
                        }}
                        className={`p-2.5 rounded-lg border text-left transition cursor-pointer ${
                          newProjectScope === 'sub'
                            ? 'bg-amber-50 border-amber-400 ring-1 ring-amber-300'
                            : 'bg-slate-50 border-slate-200'
                        }`}
                      >
                        <div className="text-xs font-extrabold text-amber-950">↳ New Sub-Project (Under Main Project)</div>
                        <div className="text-[11px] text-slate-600">Links to Parent Main Project &amp; auto-deducts from its Client FOC pool.</div>
                      </button>

                      <button
                        type="button"
                        onClick={() => setNewProjectScope('individual')}
                        className={`p-2.5 rounded-lg border text-left transition cursor-pointer ${
                          newProjectScope === 'individual'
                            ? 'bg-teal-50 border-teal-500 ring-1 ring-teal-300'
                            : 'bg-slate-50 border-slate-200'
                        }`}
                      >
                        <div className="text-xs font-extrabold text-teal-950">📄 New Individual Project</div>
                        <div className="text-[11px] text-slate-600">Standalone project or customer job ledger.</div>
                      </button>
                    </div>

                    {newProjectScope === 'sub' ? (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div>
                          <label className="block text-xs font-bold text-slate-700 mb-1">
                            Parent Major / Main Project *
                          </label>
                          <select
                            value={newParentProjectId}
                            onChange={(e) => {
                              setNewParentProjectId(e.target.value);
                              const parentObj = projects.find((p) => p.id === e.target.value);
                              if (parentObj?.customerName) setEntryCustomerName(parentObj.customerName);
                              if (parentObj?.district) setEntryDistrict(parentObj.district);
                              if (parentObj?.referenceNo) setEntryReferenceNo(parentObj.referenceNo);
                              if (parentObj?.approvalStage) setEntryApprovalStage(parentObj.approvalStage);
                            }}
                            className="w-full text-xs font-bold px-3 py-2 border border-slate-300 rounded-lg bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-amber-500"
                            required={newProjectScope === 'sub'}
                          >
                            <option value="">
                              {mainProjectsList.length > 0
                                ? `-- Choose Major / Main Project (${targetSection?.code || 'Section'}) --`
                                : `-- No Major / Main Projects in ${targetSection?.name || 'this Section'} --`}
                            </option>
                            {mainProjectsList.map((mp) => {
                              const mpFoc = getProjectFreeStockList(mp.id);
                              const mpFocClients = Array.from(
                                new Set(mpFoc.flatMap((fi) => fi.clientNames || (fi.clientName ? [fi.clientName] : [])))
                              ).join(', ');
                              const clientDisplay = mpFocClients || mp.customerName || '';
                              const refTag = mp.referenceNo ? ` · Ref: ${mp.referenceNo}` : '';
                              const stageTag = mp.approvalStage ? ` · ${mp.approvalStage}` : '';
                              return (
                                <option key={mp.id} value={mp.id}>
                                  🏢 [{mp.projectId}] {mp.projectName}{refTag}{stageTag}
                                  {mpFoc.length > 0 ? ` — 🎁 ${mpFoc.length} FOC` : ''}
                                  {clientDisplay ? ` [Client: ${clientDisplay}]` : ''}
                                </option>
                              );
                            })}
                          </select>
                        </div>
                        <div>
                          <label className="block text-xs font-bold text-slate-700 mb-1">
                            New Sub-Project Name / Work Area *
                          </label>
                          <input
                            type="text"
                            value={entrySubProjectName}
                            onChange={(e) => setEntrySubProjectName(e.target.value)}
                            placeholder="e.g. Homagama Phase 2, Tower B Sector 3"
                            className="w-full text-xs font-bold px-3 py-2 border border-slate-300 rounded-lg bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-amber-500"
                            required={newProjectScope === 'sub'}
                          />
                        </div>
                      </div>
                    ) : (
                      <div>
                        <label className="block text-xs font-bold text-slate-700 mb-1">
                          Project / Client Name *
                        </label>
                        <select
                          value={entryCustomerName}
                          onChange={(e) => setEntryCustomerName(e.target.value)}
                          className="w-full text-xs font-semibold px-3 py-2 border border-slate-300 rounded-lg bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-teal-500"
                        >
                          <option value="">-- Select Registered Client / Principal (or enter Customer Name below) --</option>
                          {activeClients.map((clt) => (
                            <option key={clt.id} value={clt.name}>
                              {clt.name} ({clt.clientCode} — {clt.category || 'Client'})
                            </option>
                          ))}
                        </select>
                      </div>
                    )}

                    {/* Mandatory Approval Stage & Official Reference Gate for New Inline Registration */}
                    <div className="p-2.5 bg-amber-50 border border-amber-300 rounded-lg space-y-2">
                      <div className="text-[11px] font-bold text-amber-950 flex items-center gap-1.5">
                        <Shield className="w-3.5 h-3.5 text-amber-700 shrink-0" />
                        <span>
                          Register <strong>only</strong> Approved / Passed / Ready to Implement projects with a verified Official Reference No.
                        </span>
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                        <div>
                          <label className="block text-[11px] font-extrabold text-amber-950 mb-1">
                            Approval / Implementation Stage *
                          </label>
                          <select
                            value={entryApprovalStage}
                            onChange={(e) => setEntryApprovalStage(e.target.value as ProjectApprovalStage | '')}
                            required
                            className="w-full text-xs font-bold px-2.5 py-1.5 border border-amber-400 rounded-lg bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-amber-500"
                          >
                            <option value="">-- Select Verified Stage * --</option>
                            {PROJECT_APPROVAL_STAGES.map((stage) => (
                              <option key={stage} value={stage}>
                                {stage}
                              </option>
                            ))}
                          </select>
                        </div>
                        <div>
                          <label className="block text-[11px] font-extrabold text-amber-950 mb-1">
                            Official Reference / Approval No *
                          </label>
                          <input
                            type="text"
                            value={entryReferenceNo}
                            onChange={(e) => setEntryReferenceNo(e.target.value)}
                            required
                            placeholder="e.g. WO-2026-0412, PO/EST/884"
                            className="w-full text-xs font-mono font-bold px-2.5 py-1.5 border border-amber-400 rounded-lg bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-amber-500"
                          />
                        </div>
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="space-y-2 bg-white/95 p-3 rounded-xl border border-white/80 text-slate-900">
                    <div className="flex flex-wrap items-center justify-between gap-2.5 pt-1">
                      <div className="flex flex-wrap items-center gap-2">
                        {(
                          [
                            { id: 'all', label: 'All Projects', tone: 'theme' as const, icon: Layers },
                            { id: 'sub', label: 'Sub-Projects', tone: 'sky' as const, icon: Compass },
                            { id: 'main', label: 'Main Projects', tone: 'indigo' as const, icon: Building2 },
                            { id: 'individual', label: 'Individual', tone: 'teal' as const, icon: FileText },
                          ] as const
                        ).map((tab) => (
                          <RibbonButton
                            key={tab.id}
                            size="sm"
                            tone={tab.tone}
                            icon={tab.icon}
                            active={existingScopeFilter === tab.id}
                            onClick={() => {
                              setExistingScopeFilter(tab.id);
                              const nextList = activeProjects.filter((p) => {
                                if (!doesProjectMatchSection(p, selectedSectionId)) return false;
                                const isMain = p.projectScope === 'main' || activeProjects.some((sub) => sub.parentProjectId === p.id);
                                const isSub = p.projectScope === 'sub' || Boolean(p.parentProjectId);
                                const isIndiv = !isMain && !isSub;
                                if (tab.id === 'sub') return isSub;
                                if (tab.id === 'main') return isMain;
                                if (tab.id === 'individual') return isIndiv;
                                return true;
                              });
                              setSelectedProjectId(nextList[0]?.id || '');
                            }}
                          >
                            {tab.label}
                          </RibbonButton>
                        ))}
                      </div>

                      <select
                        value={existingMainParentFilter}
                        onChange={(e) => {
                          const val = e.target.value;
                          setExistingMainParentFilter(val);
                          if (val !== 'all') {
                            const firstSub = activeProjects.find(
                              (p) => p.parentProjectId === val && doesProjectMatchSection(p, selectedSectionId)
                            );
                            setSelectedProjectId(firstSub ? firstSub.id : val);
                          } else {
                            const firstInSec = activeProjects.find((p) => doesProjectMatchSection(p, selectedSectionId));
                            setSelectedProjectId(firstInSec ? firstInSec.id : '');
                          }
                        }}
                        className="text-[11px] font-bold px-2.5 py-1 border border-purple-200 rounded-md bg-purple-50 text-purple-900 focus:outline-none"
                      >
                        <option value="all">
                          {mainProjectsList.length > 0
                            ? `🏢 Filter Main Project: All (${mainProjectsList.length})`
                            : `🏢 No Main Projects`}
                        </option>
                        {mainProjectsList.map((mp) => (
                          <option key={mp.id} value={mp.id}>
                            🏢 [{mp.projectId}] {mp.projectName}
                            {mp.referenceNo ? ` · Ref: ${mp.referenceNo}` : ''}
                            {mp.approvalStage ? ` · ${mp.approvalStage}` : ''}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="block text-[11px] font-bold text-slate-600 mb-1">
                        Target Project / Sub-Project *
                      </label>
                      <select
                        value={selectedProjectId}
                        onChange={(e) => setSelectedProjectId(e.target.value)}
                        className="w-full text-xs font-semibold px-3 py-2 border border-slate-300 rounded-lg bg-slate-50 focus:bg-white text-slate-900 shadow-2xs focus:outline-none focus:ring-2 focus:ring-teal-500"
                        required
                      >
                        {sectionProjects.length === 0 ? (
                          <option value="">No matching projects (Click &quot;+ New Sub-Project / Site&quot;)</option>
                        ) : (
                          sectionProjects.map((p) => {
                            const isMain = p.projectScope === 'main' || activeProjects.some((sub) => sub.parentProjectId === p.id);
                            const isSub = p.projectScope === 'sub' || Boolean(p.parentProjectId);
                            const prefix = isSub
                              ? `↳ [SUB of ${p.parentProjectCode || p.parentProjectName || 'Main'}]`
                              : isMain
                              ? '🏢 [MAIN PROJECT]'
                              : '📄 [INDIVIDUAL]';
                            const pBranch = resolveProjectBranch(p);
                            const pFoc = getProjectFreeStockList(p.id);
                            const pFocClients = Array.from(
                              new Set(pFoc.flatMap((fi) => fi.clientNames || (fi.clientName ? [fi.clientName] : [])))
                            ).join(', ') || p.customerName || '';
                            const refTag = p.referenceNo ? ` · Ref: ${p.referenceNo}` : '';
                            const stageTag = p.approvalStage ? ` · ${p.approvalStage}` : '';
                            return (
                              <option key={p.id} value={p.id}>
                                {prefix} [{p.projectId}] {p.projectName}{refTag}{stageTag}{pBranch.siteName ? ` — [Site: ${pBranch.siteName}]` : ''}{pFoc.length > 0 ? ` [🎁 FOC Client: ${pFocClients || 'Client'}]` : ''}
                              </option>
                            );
                          })
                        )}
                      </select>

                      {/* Transparent Project Identity & Approval Verification Strip */}
                      {activeTargetProject && (
                        <div className="mt-2 flex flex-wrap items-center gap-2 text-[11px] bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-1.5">
                          <span className="font-mono font-extrabold text-slate-900">
                            {activeTargetProject.projectId}
                          </span>
                          <span className="text-slate-300">·</span>
                          <span className="font-semibold text-slate-700">
                            Section: <strong className="text-slate-900">{activeTargetProject.projectTypeName || targetSection?.name || 'Registered'}</strong>
                          </span>
                          <span className="text-slate-300">·</span>
                          {activeTargetProject.referenceNo ? (
                            <span className="font-mono font-bold text-indigo-900 bg-indigo-50 border border-indigo-200 rounded px-1.5 py-0.5">
                              Ref: {activeTargetProject.referenceNo}
                            </span>
                          ) : (
                            <span className="font-semibold text-amber-800 bg-amber-50 border border-amber-200 rounded px-1.5 py-0.5">
                              Legacy Project (No Ref Recorded)
                            </span>
                          )}
                          {activeTargetProject.approvalStage && (
                            <span className="inline-flex items-center gap-1 font-bold text-emerald-800 bg-emerald-50 border border-emerald-200 rounded px-1.5 py-0.5">
                              <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                              <span>{activeTargetProject.approvalStage}</span>
                            </span>
                          )}
                          {projectFreeMaterials.length > 0 && (() => {
                            const selFocClients = Array.from(
                              new Set(
                                projectFreeMaterials.flatMap((fi) => fi.clientNames || (fi.clientName ? [fi.clientName] : []))
                              )
                            ).join(', ') || activeTargetProject.customerName;
                            if (!selFocClients) return null;
                            return (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-purple-100 border border-purple-300 text-purple-900 font-extrabold">
                                <span>🎁 FOC Client: {selFocClients}</span>
                              </span>
                            );
                          })()}
                        </div>
                      )}
                    </div>
                  </div>
                )}

                {/* SECTION STANDARD FORMAT FIELDS (Auto-Loaded from New Section Registry) */}
                <div className="p-3.5 bg-white/95 border border-sky-200 rounded-xl space-y-3 text-slate-900 shadow-2xs">
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-2">
                    <span className="text-xs font-extrabold text-slate-900 flex items-center gap-1.5">
                      <Layers className="w-3.5 h-3.5 text-sky-600" />
                      <span>{activeSectionCoreLabels.bannerTitle}</span>
                    </span>
                    <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">
                      Core Template + Registry Custom Fields
                    </span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-x-3.5 gap-y-3 items-end">
                    {/* Field 1: Primary ID */}
                    <div className="flex flex-col justify-end h-full min-w-0">
                      <label className="block text-[11px] font-bold text-slate-700 leading-snug mb-1">
                        {activeSectionCoreLabels.primaryIdLabel}
                      </label>
                      <input
                        type="text"
                        value={ncEntryNumber}
                        onChange={(e) => {
                          setNcEntryNumber(e.target.value);
                          if (projectEntryMode === 'new') setEntrySiteId(e.target.value);
                        }}
                        placeholder={activeSectionCoreLabels.primaryIdPlaceholder}
                        className="w-full h-9 px-3 text-xs font-mono border border-slate-300 rounded-lg bg-slate-50 focus:bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-sky-500"
                      />
                    </div>

                    {/* Field 2: Device / Equipment / Meter Serial No */}
                    <div className="flex flex-col justify-end h-full min-w-0">
                      <label className="block text-[11px] font-bold text-slate-700 leading-snug mb-1">
                        {activeSectionCoreLabels.serialNoLabel}
                      </label>
                      <input
                        type="text"
                        value={ncEntryOntSerial}
                        onChange={(e) => setNcEntryOntSerial(e.target.value)}
                        placeholder={activeSectionCoreLabels.serialNoPlaceholder}
                        className="w-full h-9 px-3 text-xs font-mono border border-slate-300 rounded-lg bg-slate-50 focus:bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-sky-500"
                      />
                    </div>

                    {/* Field 3: Customer / Subscriber Name */}
                    <div className="flex flex-col justify-end h-full min-w-0">
                      <label className="block text-[11px] font-bold text-slate-700 leading-snug mb-1">
                        {activeSectionCoreLabels.customerNameLabel}
                      </label>
                      <input
                        type="text"
                        value={ncEntryCustomerName}
                        onChange={(e) => setNcEntryCustomerName(e.target.value)}
                        placeholder={activeSectionCoreLabels.customerNamePlaceholder}
                        className="w-full h-9 px-3 text-xs font-semibold border border-slate-300 rounded-lg bg-slate-50 focus:bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-sky-500"
                      />
                    </div>

                    {/* Field 4: Installation Address */}
                    <div className="flex flex-col justify-end h-full min-w-0">
                      <label className="block text-[11px] font-bold text-slate-700 leading-snug mb-1">
                        {activeSectionCoreLabels.addressLabel}
                      </label>
                      <input
                        type="text"
                        value={ncEntryCustomerAddress}
                        onChange={(e) => setNcEntryCustomerAddress(e.target.value)}
                        placeholder={activeSectionCoreLabels.addressPlaceholder}
                        className="w-full h-9 px-3 text-xs font-medium border border-slate-300 rounded-lg bg-slate-50 focus:bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-sky-500"
                      />
                    </div>

                    {/* Field 5: Customer Mobile No */}
                    {(() => {
                      const phoneAnalysis = analyzeCountryPhone(ncEntryCustomerMobile, {
                        tenantCountry: ncPhoneCountry || currentTenant?.country,
                        currencySymbol: config?.currencySymbol || currentTenant?.currencySymbol,
                      });
                      return (
                        <div className="flex flex-col justify-end h-full min-w-0">
                          <div className="flex items-center justify-between gap-1.5 mb-1">
                            <label className="text-[11px] font-bold text-slate-700 leading-snug truncate">
                              {activeSectionCoreLabels.mobileLabel}
                            </label>
                            <PhoneCountryBadge
                              value={ncEntryCustomerMobile}
                              countryOverride={ncPhoneCountry}
                              currencyOverride={config?.currencySymbol}
                              className="whitespace-nowrap shrink-0 !px-1.5 !py-0 !text-[9.5px] leading-4"
                            />
                          </div>
                          <div className="flex items-stretch gap-1 h-9">
                            <select
                              value={phoneAnalysis.country.name}
                              onChange={(e) => {
                                const chosen = e.target.value;
                                setNcPhoneCountry(chosen);
                                setNcEntryCustomerMobile((prev) =>
                                  enforceCountryPhoneInput(prev, {
                                    tenantCountry: chosen,
                                    currencySymbol: config?.currencySymbol,
                                  })
                                );
                              }}
                              className="h-9 px-1.5 text-[11px] font-bold border border-slate-300 rounded-lg bg-slate-100 text-slate-900 shrink-0 cursor-pointer focus:outline-none focus:ring-2 focus:ring-sky-500"
                            >
                              {COUNTRY_PHONE_RULES.map((rule) => (
                                <option key={rule.code} value={rule.name}>
                                  {rule.flag} {rule.dialCode}
                                </option>
                              ))}
                            </select>
                            <input
                              type="tel"
                              value={ncEntryCustomerMobile}
                              onChange={(e) => {
                                const raw = e.target.value;
                                const dialed = matchCountryByDialPrefix(raw);
                                const activeCountryName = dialed ? dialed.name : ncPhoneCountry;
                                if (dialed && dialed.name !== ncPhoneCountry) {
                                  setNcPhoneCountry(dialed.name);
                                }
                                setNcEntryCustomerMobile(
                                  enforceCountryPhoneInput(raw, {
                                    tenantCountry: activeCountryName || currentTenant?.country,
                                    currencySymbol: config?.currencySymbol || currentTenant?.currencySymbol,
                                  })
                                );
                              }}
                              placeholder={phoneAnalysis.country.localPlaceholder}
                              className="flex-1 min-w-0 w-full h-9 px-2.5 text-xs font-mono border border-slate-300 rounded-lg bg-slate-50 focus:bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-sky-500"
                            />
                          </div>
                        </div>
                      );
                    })()}

                    {/* Field 6: Zone / Exchange Area */}
                    <div className="flex flex-col justify-end h-full min-w-0">
                      <label className="block text-[11px] font-bold text-slate-700 leading-snug mb-1">
                        {activeSectionCoreLabels.areaLabel}
                      </label>
                      <input
                        type="text"
                        value={ncEntryExchangeArea}
                        onChange={(e) => setNcEntryExchangeArea(e.target.value)}
                        placeholder={activeSectionCoreLabels.areaPlaceholder}
                        className="w-full h-9 px-3 text-xs font-medium border border-slate-300 rounded-lg bg-slate-50 focus:bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-sky-500"
                      />
                    </div>
                  </div>

                  {/* Pre-Configured International Technical / Custom Fields from New Section Registry */}
                  {activeSectionCustomFields.length > 0 && (
                    <div className="pt-2.5 border-t border-indigo-100">
                      <div className="text-[11px] font-extrabold text-indigo-900 uppercase tracking-wider mb-2 flex items-center gap-1.5">
                        <Compass className="w-3.5 h-3.5 text-indigo-600 shrink-0" />
                        <span>
                          Section Technical Fields ({activeSectionCustomFields.length} Field{activeSectionCustomFields.length === 1 ? '' : 's'} Linked to {targetSection?.name})
                        </span>
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-x-3.5 gap-y-3 items-end">
                        {activeSectionCustomFields.map((cf) => (
                          <div key={cf.id} className="flex flex-col justify-end h-full min-w-0">
                            <label
                              className="block text-[11px] font-bold text-slate-700 leading-snug mb-1"
                              title={cf.label}
                            >
                              {cf.label} {cf.required && <span className="text-rose-600">*</span>}
                            </label>
                            {cf.fieldType === 'select' && cf.options && cf.options.length > 0 ? (
                              <select
                                value={entryCustomFieldValues[cf.label] || ''}
                                onChange={(e) =>
                                  setEntryCustomFieldValues((prev) => ({
                                    ...prev,
                                    [cf.label]: e.target.value,
                                  }))
                                }
                                required={cf.required}
                                className="w-full h-9 px-3 text-xs font-medium border border-indigo-200 rounded-lg bg-indigo-50/40 focus:bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                              >
                                <option value="">-- Select {cf.label} --</option>
                                {cf.options.map((opt) => (
                                  <option key={opt} value={opt}>
                                    {opt}
                                  </option>
                                ))}
                              </select>
                            ) : (
                              <input
                                type={cf.fieldType === 'number' ? 'number' : 'text'}
                                value={entryCustomFieldValues[cf.label] || ''}
                                onChange={(e) =>
                                  setEntryCustomFieldValues((prev) => ({
                                    ...prev,
                                    [cf.label]: e.target.value,
                                  }))
                                }
                                placeholder={cf.placeholder || `Enter ${cf.label}`}
                                required={cf.required}
                                className="w-full h-9 px-3 text-xs font-medium border border-indigo-200 rounded-lg bg-indigo-50/40 focus:bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                              />
                            )}
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              </div>

              {/* ============================================================================
               * CARD 3 — ITEMS / MATERIAL ENTRY CARD (Mixed Client FOC & Company Stock)
               * ============================================================================ */}
              <div
                className={`p-4 rounded-xl shadow-sm border transition-colors ${
                  isProjectSiteLocked
                    ? 'bg-rose-50/90 border-rose-400 ring-2 ring-rose-200/80'
                    : 'bg-gradient-to-br from-[#1d4840] via-[#215249] to-[#265d53] border-[#367c6f]'
                }`}
              >
                <div
                  className={`flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b pb-2.5 mb-3 ${
                    isProjectSiteLocked ? 'border-rose-200' : 'border-[#388274]'
                  }`}
                >
                  <div>
                    <span
                      className={`text-xs font-bold uppercase tracking-wider flex items-center gap-1.5 ${
                        isProjectSiteLocked ? 'text-rose-950' : 'text-white'
                      }`}
                    >
                      {isProjectSiteLocked ? (
                        <Lock className="w-4 h-4 text-rose-600" />
                      ) : (
                        <Boxes className="w-4 h-4 text-emerald-300" />
                      )}
                      <span>
                        3. Items / Materials Used (Deducted from {currentTeam?.teamName || 'Team'} Custody)
                      </span>
                      {isProjectSiteLocked && (
                        <span className="ml-1 px-2 py-0.5 rounded-md bg-rose-600 text-white text-[10px] font-extrabold uppercase tracking-wider">
                          LOCKED
                        </span>
                      )}
                    </span>
                    <span
                      className={`text-[11px] block mt-0.5 ${
                        isProjectSiteLocked ? 'text-slate-700' : 'text-emerald-100/90'
                      }`}
                    >
                      {isProjectSiteLocked
                        ? `Material usage entry is disabled because the selected project belongs to another site branch.`
                        : projectFreeMaterials.some((f) => (f.uninstalledProjectBalance || 0) > 0 || (f.remainingBalance || 0) > 0)
                        ? `Seamless Mixed Stock Active: Items in the detected Client FOC Pool automatically deduct from FOC; all other items deduct from Company Stock.`
                        : `Section BOM template items pre-loaded below. Enter actual quantities used or add extra items.`}
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center gap-2 shrink-0 self-start sm:self-auto">
                    {projectFreeMaterials.some((f) => (f.uninstalledProjectBalance || 0) > 0 || (f.remainingBalance || 0) > 0) && (
                      <button
                        type="button"
                        disabled={isProjectSiteLocked}
                        onClick={() => {
                          const focRows: ItemEntryRow[] = projectFreeMaterials
                            .filter((fm) => (fm.uninstalledProjectBalance || 0) > 0 || (fm.remainingBalance || 0) > 0)
                            .map((fm) => ({
                              itemId: fm.itemId,
                              quantity: '',
                              wastageQuantity: '',
                              remark: '',
                            }));
                          if (focRows.length > 0) {
                            setItemRows(focRows);
                            setSuccessToast(
                              `Loaded ${focRows.length} Client FOC material item(s) into Card 3.`
                            );
                          }
                        }}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-extrabold bg-purple-400 text-slate-950 rounded-lg hover:bg-purple-300 disabled:opacity-40 transition cursor-pointer shadow-xs"
                      >
                        <Gift className="w-3.5 h-3.5" />
                        <span>Load FOC Items ({projectFreeMaterials.filter((f) => (f.uninstalledProjectBalance || 0) > 0 || (f.remainingBalance || 0) > 0).length})</span>
                      </button>
                    )}
                    {config.barcodeEnabled !== false && (
                      <button
                        type="button"
                        disabled={isProjectSiteLocked}
                        onClick={() => setScannerOpen(true)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-extrabold bg-emerald-400 text-emerald-950 rounded-lg hover:bg-emerald-300 disabled:opacity-40 disabled:pointer-events-none transition cursor-pointer shadow-xs"
                      >
                        <ScanLine className="w-3.5 h-3.5" />
                        <span>Scan Barcode (USB / Mobile)</span>
                      </button>
                    )}
                    <button
                      type="button"
                      disabled={isProjectSiteLocked}
                      onClick={handleAddItemRow}
                      className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-extrabold bg-white text-emerald-950 border border-emerald-200 rounded-lg hover:bg-emerald-50 disabled:opacity-40 disabled:pointer-events-none transition cursor-pointer shadow-xs"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>Add Extra Item</span>
                    </button>
                  </div>
                </div>

                {/* Live Mixed Stock Allocation Summary Strip */}
                {!isProjectSiteLocked && projectFreeMaterials.some((f) => (f.uninstalledProjectBalance || 0) > 0 || (f.remainingBalance || 0) > 0) && (() => {
                  const focMatchedCount = itemRows.filter((r) => {
                    if (!r.itemId || !effectiveFocLookupProjectId) return false;
                    const fb = getClientFreeStockBalance(effectiveFocLookupProjectId, r.itemId);
                    return fb.totalReceived > 0 && ((fb.uninstalledProjectBalance || 0) > 0 || (fb.remainingBalance || 0) > 0);
                  }).length;
                  const companyMatchedCount = itemRows.filter((r) => {
                    if (!r.itemId) return false;
                    if (!effectiveFocLookupProjectId) return true;
                    const fb = getClientFreeStockBalance(effectiveFocLookupProjectId, r.itemId);
                    return !(fb.totalReceived > 0 && ((fb.uninstalledProjectBalance || 0) > 0 || (fb.remainingBalance || 0) > 0));
                  }).length;

                  const activeFocClientsLabel = Array.from(
                    new Set(
                      projectFreeMaterials.flatMap((fi) => fi.clientNames || (fi.clientName ? [fi.clientName] : []))
                    )
                  ).join(', ');

                  return (
                    <div className="mb-3 px-3 py-2 rounded-lg bg-slate-900/50 border border-emerald-300/30 flex flex-wrap items-center justify-between gap-2 text-[11px] text-white">
                      <span className="font-bold flex items-center gap-1.5">
                        <Gift className="w-3.5 h-3.5 text-purple-300 shrink-0" />
                        <span>Mixed Material Mode Active:</span>
                      </span>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="px-2 py-0.5 rounded bg-purple-500/30 border border-purple-300/50 font-bold text-purple-100">
                          🎁 {focMatchedCount} Client FOC Item(s){activeFocClientsLabel ? ` · Client: ${activeFocClientsLabel}` : ''}
                        </span>
                        <span className="px-2 py-0.5 rounded bg-emerald-500/25 border border-emerald-300/40 font-bold text-emerald-100">
                          🏢 {companyMatchedCount} Company Stock Item(s)
                        </span>
                      </div>
                    </div>
                  );
                })()}

                {/* Prominent Site Mismatch Lock Banner */}
                {isProjectSiteLocked && (
                  <div className="mb-3.5 p-4 bg-white border-2 border-rose-500 rounded-xl shadow-md space-y-2 animate-in fade-in duration-150">
                    <div className="flex items-start gap-3">
                      <div className="w-10 h-10 rounded-xl bg-rose-100 border border-rose-300 flex items-center justify-center shrink-0 text-rose-600">
                        <Lock className="w-5 h-5" />
                      </div>
                      <div className="space-y-1 flex-1">
                        <div className="text-sm font-black text-rose-900 leading-snug">
                          Selected project is not under &ldquo;{currentUser?.fullName || 'Current User'}&rdquo;&apos;s site ({userSiteLabel})!
                        </div>
                        <p className="text-xs font-semibold text-rose-800 leading-relaxed">
                          The selected project{' '}
                          <span className="font-mono font-black bg-rose-50 px-1.5 py-0.5 rounded border border-rose-200 text-rose-950">
                            [{activeTargetProject?.projectId}] {activeTargetProject?.projectName}
                          </span>{' '}
                          is registered under{' '}
                          <strong className="underline">{selectedProjectBranch.siteName || 'Another Site'}</strong>{' '}
                          Site Branch — not under{' '}
                          <strong>{currentUser?.fullName}&apos;s site ({userSiteLabel})</strong>. Material usage entry is locked.
                        </p>
                        {userOwnsProjectSite &&
                          allowedSites.some((s) => s.id === selectedProjectBranch.siteId) && (
                            <div className="pt-1.5">
                              <button
                                type="button"
                                onClick={() => handleSiteChange(selectedProjectBranch.siteId)}
                                className="px-3 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-extrabold shadow-xs cursor-pointer transition"
                              >
                                Switch Site Branch to &ldquo;{selectedProjectBranch.siteName}&rdquo;
                              </button>
                            </div>
                          )}
                      </div>
                    </div>
                  </div>
                )}

                <div
                  className={
                    isProjectSiteLocked
                      ? 'opacity-40 pointer-events-none select-none space-y-2'
                      : 'space-y-2'
                  }
                >
                  {eligibleItems.length === 0 && (
                    <div className="mb-3 p-3 bg-amber-50 border border-amber-200 rounded-xl text-amber-800 text-xs font-medium flex items-center gap-2 shadow-2xs">
                      <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
                      <span>
                        Notice: <strong>{currentTeam?.teamName || 'Selected team'}</strong> currently holds 0 units in custody. Items can be entered, but ensure materials are issued to this team via <em>Issue to Teams</em> to permit deduction.
                      </span>
                    </div>
                  )}

                  <div className="space-y-2">
                    {itemRows.map((row, idx) => {
                      const selectedItemCustody = teamInHand?.items.find((e) => e.itemId === row.itemId);
                      const itemObj = items.find((i) => i.id === row.itemId);
                      const inHandBalance = selectedItemCustody?.currentInHand || 0;
                      const usedQtyNum = Number(row.quantity) || 0;
                      const wastageQtyNum = Number(row.wastageQuantity) || 0;
                      const totalRowDeducted = usedQtyNum + wastageQtyNum;
                      const isOverLimit = totalRowDeducted > inHandBalance && (row.quantity !== '' || (row.wastageQuantity !== '' && row.wastageQuantity !== undefined));
                      const rowFocInfo =
                        row.itemId && effectiveFocLookupProjectId
                          ? getClientFreeStockBalance(effectiveFocLookupProjectId, row.itemId)
                          : null;
                      const rowFocAvail = rowFocInfo
                        ? Math.max(rowFocInfo.uninstalledProjectBalance || 0, rowFocInfo.remainingBalance || 0)
                        : 0;
                      const isRowClientFoc = Boolean(rowFocInfo && rowFocInfo.totalReceived > 0 && rowFocAvail > 0);

                      return (
                        <div
                          key={idx}
                          className={`bg-white border rounded-xl p-3 sm:p-3.5 space-y-2.5 transition-colors shadow-xs ${
                            isOverLimit
                              ? 'border-rose-400 bg-rose-50'
                              : isRowClientFoc
                              ? 'border-purple-300 hover:border-purple-400'
                              : 'border-white/90 hover:border-emerald-300'
                          }`}
                        >
                          {/* Row 1: Full-Width Material Item Selector */}
                          <div className="w-full">
                            <div className="flex flex-wrap items-center justify-between gap-2 mb-1.5">
                              <div className="flex flex-wrap items-center gap-2">
                                <label className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                                  Material Item #{idx + 1} *
                                </label>
                                {row.itemId &&
                                  (isRowClientFoc ? (
                                    <span className="text-[11px] font-extrabold px-2 py-0.5 rounded bg-purple-100 text-purple-900 border border-purple-300">
                                      🎁 Client FOC ({rowFocInfo?.clientName || existingProjectFocClientId || 'Client'}): {formatNumber(rowFocAvail)} {itemObj?.unit || 'units'} Left
                                    </span>
                                  ) : (
                                    <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-slate-100 text-slate-700 border border-slate-200">
                                      🏢 Company Stock
                                    </span>
                                  ))}
                              </div>

                              <button
                                type="button"
                                onClick={() => handleRemoveItemRow(idx)}
                                disabled={itemRows.length <= 1 || isProjectSiteLocked}
                                className="inline-flex items-center gap-1 px-2 py-0.5 text-[10px] font-bold text-slate-500 hover:text-rose-600 hover:bg-rose-50 rounded-md disabled:opacity-30 cursor-pointer transition-colors"
                                title="Remove Row"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                                <span className="hidden sm:inline">Remove</span>
                              </button>
                            </div>

                            <div className="flex items-center gap-2.5">
                              {itemObj?.imageUrl ? (
                                <img
                                  src={itemObj.imageUrl}
                                  alt={itemObj.itemName}
                                  className="w-9 h-9 rounded-lg object-cover border border-slate-200 shrink-0 bg-white"
                                />
                              ) : (
                                <div className="w-9 h-9 rounded-lg bg-slate-100 border border-slate-200 flex items-center justify-center text-slate-400 shrink-0">
                                  <Boxes className="w-4 h-4" />
                                </div>
                              )}
                              <select
                                value={row.itemId}
                                disabled={isProjectSiteLocked}
                                onChange={(e) => handleRowChange(idx, 'itemId', e.target.value)}
                                className="flex-1 min-w-0 w-full text-xs font-semibold px-3 py-2 border border-slate-300 rounded-lg bg-slate-50 focus:bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-teal-500 disabled:bg-slate-100"
                                required
                              >
                                <option value="">-- Select Material Item --</option>
                                {activeItems.map((itm) => {
                                  const custody = teamInHand?.items.find((x) => x.itemId === itm.id);
                                  const balance = custody?.currentInHand || 0;
                                  const prevSiteLocks = previousSitesStockToReturn
                                    .map((grp) => {
                                      const found = grp.items.find((x) => x.itemId === itm.id && x.currentInHand > 0);
                                      return found ? `Stock to Return - ${grp.siteName}: ${found.currentInHand} ${itm.unit}` : null;
                                    })
                                    .filter(Boolean);
                                  const prevLockLabel =
                                    prevSiteLocks.length > 0 ? ` [⚠️ ${prevSiteLocks.join(' | ')} — Cannot Use Here]` : '';
                                  const focBal = effectiveFocLookupProjectId
                                    ? getClientFreeStockBalance(effectiveFocLookupProjectId, itm.id)
                                    : { remainingBalance: 0, uninstalledProjectBalance: 0, totalReceived: 0, clientName: '' };
                                  const focOptAvail = Math.max(focBal.uninstalledProjectBalance || 0, focBal.remainingBalance || 0);
                                  const focTag =
                                    focBal.totalReceived > 0 && focOptAvail > 0
                                      ? ` [🎁 FOC — Client: ${focBal.clientName || 'Client'}: ${formatNumber(focOptAvail)} ${itm.unit} Left]`
                                      : '';
                                  let resTag = '';
                                  if (itm.isProjectReserved && itm.reservedProjectId) {
                                    if (
                                      itm.reservedProjectId === currentTargetProjId ||
                                      itm.reservedProjectId === effectiveFocLookupProjectId
                                    ) {
                                      resTag = ` [🎯 Reserved for THIS Project]`;
                                    } else {
                                      resTag = ` [🔒 Reserved for: ${itm.reservedProjectName || 'Project'}]`;
                                    }
                                  }
                                  return (
                                    <option key={itm.id} value={itm.id}>
                                      [{itm.itemCode}] {itm.itemName}{resTag}{focTag} ({balance > 0 ? `${selectedSiteName}: ${balance} ${itm.unit}` : `0 at ${selectedSiteName}`})
                                      {prevLockLabel}
                                    </option>
                                  );
                                })}
                              </select>
                            </div>
                          </div>

                          {/* Row 2: Balanced 4-Column Quantities & Custody Row */}
                          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 pt-2 border-t border-slate-100">
                            {/* Available In-Hand Display */}
                            <div>
                              <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-500 mb-1">
                                Team In-Hand
                              </label>
                              <div
                                className={`text-xs font-bold px-2.5 py-2 rounded-lg border text-center font-mono ${
                                  inHandBalance > 0
                                    ? 'text-teal-800 bg-teal-50 border-teal-200'
                                    : 'text-slate-500 bg-slate-100 border-slate-200'
                                }`}
                              >
                                {formatNumber(inHandBalance)} {itemObj?.unit || 'units'}
                              </div>
                            </div>

                            {/* Quantity Used (Installed) input */}
                            <div>
                              <label className="block text-[10px] font-bold uppercase tracking-wider text-teal-700 mb-1">
                                Qty Used *
                              </label>
                              <input
                                type="number"
                                min="0"
                                step="any"
                                disabled={isProjectSiteLocked}
                                value={row.quantity}
                                onChange={(e) =>
                                  handleRowChange(idx, 'quantity', e.target.value === '' ? '' : Number(e.target.value))
                                }
                                placeholder="Used Qty"
                                className={`w-full text-xs font-bold px-2.5 py-2 border rounded-lg bg-white focus:outline-none text-center font-mono ${
                                  isOverLimit ? 'border-rose-400 ring-2 ring-rose-200 text-rose-900' : 'border-slate-300 focus:ring-2 focus:ring-indigo-500'
                                }`}
                              />
                            </div>

                            {/* Wastage Quantity input */}
                            <div>
                              <label className="block text-[10px] font-bold uppercase tracking-wider text-amber-700 mb-1">
                                Wastage Qty
                              </label>
                              <input
                                type="number"
                                min="0"
                                step="any"
                                disabled={isProjectSiteLocked}
                                value={row.wastageQuantity ?? ''}
                                onChange={(e) =>
                                  handleRowChange(idx, 'wastageQuantity', e.target.value === '' ? '' : Number(e.target.value))
                                }
                                placeholder="0 (Opt)"
                                className={`w-full text-xs font-bold px-2.5 py-2 border rounded-lg bg-amber-50/40 focus:bg-white focus:outline-none text-center font-mono ${
                                  isOverLimit
                                    ? 'border-rose-400 ring-2 ring-rose-200 text-rose-900'
                                    : 'border-amber-300 focus:ring-2 focus:ring-amber-500 text-amber-900'
                                }`}
                              />
                            </div>

                            {/* Total Deducted (Used + Wastage) */}
                            <div>
                              <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-500 mb-1">
                                Total Deduct
                              </label>
                                <div
                                  className={`text-xs font-black px-2 py-2 rounded-lg border text-center font-mono ${
                                    isOverLimit
                                      ? 'bg-rose-100 text-rose-900 border-rose-300'
                                      : totalRowDeducted > 0
                                      ? 'bg-indigo-50 text-indigo-900 border-indigo-200'
                                      : 'bg-slate-50 text-slate-400 border-slate-200'
                                  }`}
                                >
                                  {formatNumber(totalRowDeducted)} {itemObj?.unit || ''}
                                </div>
                              </div>
                            </div>

                            {/* Serialized Asset Exact Selection (when serialized item has qty/wastage > 0) */}
                            {isSerializedAssetItem(itemObj) && totalRowDeducted > 0 && selectedTeamId && (
                              <div className="pt-2 border-t border-slate-100">
                                <SerialUnitSelector
                                  itemId={row.itemId}
                                  itemName={itemObj?.itemName}
                                  locationType="Team"
                                  locationId={selectedTeamId}
                                  locationLabel={currentTeam?.teamName || 'Selected Field Team'}
                                  requiredQty={Math.floor(totalRowDeducted)}
                                  selectedSerials={row.serialNumbers || []}
                                  excludedSerials={itemRows
                                    .filter((_, i) => i !== idx)
                                    .flatMap((r) => r.serialNumbers || [])}
                                  onChange={(nextSerials) => handleRowSerialsChange(idx, nextSerials)}
                                  compact
                                />
                              </div>
                            )}

                            {/* FOC Drum Number Selector (shows remaining meters per drum for FOC cable/batch items) */}
                            {row.itemId && isRowClientFoc && (() => {
                              const availableDrums = computeAvailableFocDrums({
                                projectId: effectiveFocLookupProjectId || '',
                                itemId: row.itemId,
                                projects,
                                clientFreeIssues,
                                projectUsages,
                                branchReturns,
                                sites,
                                items,
                              });
                              const isSltFocRow = isSltClientSelection(rowFocInfo?.clientName);
                              const showDrumPicker =
                                availableDrums.length > 0 || isBulkCableMeterUnit(itemObj?.unit);
                              if (!showDrumPicker) return null;
                              const isDrumRequired =
                                isSltFocRow &&
                                isBulkCableMeterUnit(itemObj?.unit) &&
                                availableDrums.length > 0;
                              return (
                                <div className="pt-2 border-t border-slate-100">
                                  <div className="flex items-center justify-between gap-2 mb-1">
                                    <label className="block text-[10px] font-bold uppercase tracking-wider text-indigo-700">
                                      {getDrumFieldLabel(isSltFocRow)}{' '}
                                      {isDrumRequired ? (
                                        <span className="text-rose-500">*</span>
                                      ) : (
                                        <span className="text-slate-400 font-normal normal-case">(Optional)</span>
                                      )}
                                    </label>
                                    {availableDrums.length > 0 && (
                                      <span className="text-[10px] font-medium text-slate-500 tabular-nums">
                                        {availableDrums.length} FOC drum{availableDrums.length === 1 ? '' : 's'} tracked
                                      </span>
                                    )}
                                  </div>
                                  {availableDrums.length > 0 ? (
                                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                                      <select
                                        value={
                                          availableDrums.some((d) => d.drumNumber === (row.drumNumber || ''))
                                            ? row.drumNumber || ''
                                            : '__custom__'
                                        }
                                        disabled={isProjectSiteLocked}
                                        onChange={(e) => {
                                          const v = e.target.value;
                                          handleRowChange(idx, 'drumNumber', v === '__custom__' ? '' : v);
                                        }}
                                        className="w-full text-xs font-mono font-semibold px-2.5 py-2 border border-indigo-200 rounded-lg bg-indigo-50/40 focus:bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                                      >
                                        <option value="">-- Select Available FOC Drum --</option>
                                        {availableDrums.map((d) => (
                                          <option key={d.drumNumber} value={d.drumNumber}>
                                            {d.drumNumber} — {formatNumber(d.availableQty)} {d.unit} remaining (of {formatNumber(d.receivedQty)})
                                          </option>
                                        ))}
                                        <option value="__custom__">+ Enter Custom Drum / Batch No...</option>
                                      </select>
                                      <input
                                        type="text"
                                        disabled={isProjectSiteLocked}
                                        value={row.drumNumber || ''}
                                        onChange={(e) => handleRowChange(idx, 'drumNumber', e.target.value)}
                                        placeholder="Drum / Batch Number (e.g. DRM-4021)"
                                        className="w-full text-xs font-mono px-2.5 py-2 border border-slate-300 rounded-lg bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                                      />
                                    </div>
                                  ) : (
                                    <input
                                      type="text"
                                      disabled={isProjectSiteLocked}
                                      value={row.drumNumber || ''}
                                      onChange={(e) => handleRowChange(idx, 'drumNumber', e.target.value)}
                                      placeholder="Enter Drum / Batch Number (e.g. DRM-4021)"
                                      className="w-full text-xs font-mono px-2.5 py-2 border border-slate-300 rounded-lg bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                                    />
                                  )}
                                </div>
                              );
                            })()}

                            {/* Row 3: Per-Item Remark / Pole Number / Span / Serial */}
                            <div className="pt-2 border-t border-slate-100">
                              <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-500 mb-1">
                                Item Remark / Pole No. / Serial (Optional)
                              </label>
                              <input
                                type="text"
                                disabled={isProjectSiteLocked}
                                value={row.remark ?? ''}
                                onChange={(e) => handleRowChange(idx, 'remark', e.target.value)}
                                placeholder="e.g. Pole No. P-12 / P-14, Span 45m, DP Box #3, Serial or location note..."
                                className="w-full text-xs font-medium px-3 py-1.5 border border-slate-200 rounded-lg bg-slate-50/70 focus:bg-white text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-teal-500 disabled:bg-slate-100"
                              />
                            </div>
                          </div>
                        );
                    })}
                  </div>
                </div>

                {/* Admin Cross-Project Reserved Stock Override Section */}
                {!isProjectSiteLocked && itemRows.some((row) => {
                  if (!row.itemId) return false;
                  const itm = items.find((i) => i.id === row.itemId);
                  if (!itm || !itm.isProjectReserved || !itm.reservedProjectId) return false;
                  const currentTargetProjId = projectEntryMode === 'existing' ? selectedProjectId : '';
                  return itm.reservedProjectId !== currentTargetProjId;
                }) && (
                  <div className="mt-3 p-3.5 bg-amber-50/90 border border-amber-300 rounded-xl space-y-2 animate-in fade-in">
                    <div className="flex items-center gap-2 font-extrabold text-xs text-amber-950">
                      <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
                      <span>Project-Reserved Stock Warning</span>
                    </div>
                    <p className="text-[11px] text-amber-900 leading-relaxed font-medium">
                      One or more selected items are marked as <strong>Project Reserved</strong> for a different project. Standard field users cannot log reserved items onto other projects.
                    </p>
                    {isCentralAdmin ? (
                      <label className="flex items-center gap-2 font-bold text-xs text-amber-950 bg-white p-2.5 rounded-lg border border-amber-300 cursor-pointer shadow-2xs hover:bg-amber-100/50 transition-colors">
                        <input
                          type="checkbox"
                          checked={adminCrossProjectOverride}
                          onChange={(e) => setAdminCrossProjectOverride(e.target.checked)}
                          className="w-4 h-4 rounded text-amber-600 focus:ring-amber-500 cursor-pointer"
                        />
                        <span className="flex items-center gap-1.5">
                          <Shield className="w-3.5 h-3.5 text-amber-600" />
                          <span>Authorize Admin Cross-Project Stock Override (Will record system audit log)</span>
                        </span>
                      </label>
                    ) : (
                      <div className="p-2.5 bg-rose-50 border border-rose-200 rounded-lg text-[11px] text-rose-800 font-bold flex items-center gap-1.5">
                        <Lock className="w-3.5 h-3.5 text-rose-600 shrink-0" />
                        <span>Non-Admin User: You are restricted from using stock reserved for other projects.</span>
                      </div>
                    )}

                    <div className="pt-1">
                      <button
                        type="button"
                        onClick={() => {
                          const validRowsToSubmit = itemRows.filter((r) => r.itemId && Number(r.quantity) > 0);
                          if (validRowsToSubmit.length === 0) {
                            setErrorMsg('Please select items and valid quantities first.');
                            return;
                          }
                          const targetTeam = teams.find((t) => t.id === selectedTeamId) || activeTeams.find((t) => t.id === selectedTeamId);
                          const activeSec = activeProjectTypes.find((pt) => pt.id === selectedSectionId);

                          let finalProjId = selectedProjectId;
                          let finalProjName = targetProject?.projectName || 'Project';
                          if (projectEntryMode === 'new') {
                            const reqProjName =
                              newProjectScope === 'sub'
                                ? entrySubProjectName.trim()
                                : entryCustomerName.trim() || ncEntryCustomerName.trim();
                            if (!reqProjName) {
                              setErrorMsg('Please enter Project or Customer Name in Card 2 before submitting review request.');
                              return;
                            }
                            finalProjName = reqProjName;
                            finalProjId = `PRJ-TEMP-${Math.floor(100 + Math.random() * 900)}`;
                          }

                          const customValsPayload: Record<string, string> = {};
                          Object.entries(entryCustomFieldValues).forEach(([k, v]) => {
                            if (k.trim() && String(v || '').trim()) customValsPayload[k.trim()] = String(v).trim();
                          });

                          createCrossProjectOverrideRequest({
                            projectId: finalProjId,
                            projectName: finalProjName,
                            teamId: selectedTeamId,
                            teamName: targetTeam?.teamName || 'Field Team',
                            siteId: selectedSiteId,
                            items: validRowsToSubmit.map((r) => ({ itemId: r.itemId, quantity: Number(r.quantity) })),
                            reason: workDetails || 'Cross-project reserved item usage request',
                            usagePayload: {
                              projectId: finalProjId,
                              projectName: finalProjName,
                              customerName: ncEntryCustomerName.trim() || targetProject?.customerName || entryCustomerName.trim(),
                              customerPhone: ncEntryCustomerMobile.trim() || targetProject?.customerPhone || entryCustomerPhone.trim(),
                              siteIdentifier: ncEntryNumber.trim() || targetProject?.siteIdentifier || entrySiteId.trim(),
                              ncNumber: ncEntryNumber.trim() || targetProject?.ncNumber || undefined,
                              ontSerialNo: ncEntryOntSerial.trim() || targetProject?.ontSerialNo || undefined,
                              customerAddress: ncEntryCustomerAddress.trim() || targetProject?.customerAddress || undefined,
                              exchangeArea: ncEntryExchangeArea.trim() || ncSessionArea.trim() || targetProject?.exchangeArea || undefined,
                              customFieldValues: Object.keys(customValsPayload).length > 0 ? customValsPayload : undefined,
                              projectTypeId: selectedSectionId,
                              projectTypeName: activeSec?.name,
                              siteId: selectedSiteId,
                              teamId: selectedTeamId,
                              teamName: targetTeam?.teamName || 'Field Team',
                              supervisorOrLeader: supervisorName.trim(),
                              supervisorOrLeaderName: supervisorName.trim(),
                              date: resolveTimestampForDateInput(usageDate),
                              usageDate,
                              workDetails: workDetails.trim() || `Installed materials on project ${finalProjName}`,
                              items: validRowsToSubmit.map((r) => ({ itemId: r.itemId, quantity: Number(r.quantity) })),
                            },
                          });

                          setSuccessToast('📤 Review & Acceptance Request sent to Central Admin successfully!');
                          setWorkDetails('');
                        }}
                        className="w-full py-2.5 bg-amber-600 hover:bg-amber-700 text-white rounded-xl text-xs font-bold transition flex items-center justify-center gap-1.5 shadow-xs cursor-pointer active:scale-95"
                      >
                        <span>📤 Send Review & Acceptance Request to Central Admin</span>
                      </button>
                    </div>
                  </div>
                )}
              </div>

              {/* Form Action Submit Button */}
              <div className="pt-3 flex justify-end">
                <SplitActionButton
                  type="submit"
                  tone={isProjectSiteLocked ? 'coral' : 'emerald'}
                  size="lg"
                  icon={isProjectSiteLocked ? Lock : FolderKanban}
                  disabled={isSubmittingUsage || eligibleItems.length === 0 || isProjectSiteLocked}
                >
                  {isSubmittingUsage
                    ? 'Recording Material Usage...'
                    : isProjectSiteLocked
                    ? `Locked — Selected project not under ${currentUser?.fullName || 'User'}'s site (${userSiteLabel})`
                    : 'Record Material Usage & Deduct In-Hand Stock'}
                </SplitActionButton>
              </div>
            </form>
          </div>

          {/* In-Hand Balance Quick Reference (1 Col) — Strictly Site-Separated */}
          <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-xs flex flex-col">
            <h2 className="text-xs font-bold text-slate-900 uppercase tracking-wider mb-1 flex items-center gap-1.5">
              <Users2 className="w-4 h-4 text-teal-600" />
              <span>{currentTeam?.teamName || 'Team'} In-Hand Custody</span>
            </h2>
            <p className="text-[11px] text-slate-500 mb-3">
              Stock is strictly separated by site. Only stock issued under <strong>{selectedSiteName}</strong> can be used on this site.
            </p>

            <div className="flex-1 overflow-y-auto max-h-[440px] space-y-3 pr-1">
              {/* Section 1: Active Usable Stock at Selected Site */}
              <div className="rounded-xl border border-emerald-200 bg-emerald-50/40 overflow-hidden">
                <div className="px-3 py-2 bg-emerald-100/80 border-b border-emerald-200 flex items-center justify-between gap-2">
                  <div>
                    <div className="text-[11px] font-extrabold text-emerald-950 uppercase tracking-wide">
                      {selectedSiteName} — Usable Site Stock
                    </div>
                    <div className="text-[10px] text-emerald-800 font-medium">
                      Available to use on {selectedSiteName} projects
                    </div>
                  </div>
                  <span className="px-2 py-0.5 rounded-md bg-emerald-700 text-white font-mono text-[10px] font-extrabold shrink-0">
                    {formatNumber(teamInHand?.totalUnitsHeld || 0)} Units
                  </span>
                </div>

                <div className="p-2.5 space-y-2">
                  {eligibleItems.length === 0 ? (
                    <div className="text-center py-5 text-xs text-slate-400">
                      No active in-hand items issued under <strong>{selectedSiteName}</strong> for {currentTeam?.teamName || 'this team'}.
                    </div>
                  ) : (
                    eligibleItems.map((e) => {
                      const itm = items.find((x) => x.id === e.itemId);
                      return (
                        <div
                          key={e.itemId}
                          className="p-2.5 border border-emerald-200/80 rounded-xl bg-white flex items-center justify-between shadow-2xs"
                        >
                          <div className="min-w-0 pr-2">
                            <div className="text-xs font-bold text-slate-800 truncate">{itm?.itemName}</div>
                            <div className="text-[10px] text-slate-500 font-mono">
                              {itm?.itemCode} · Site: {selectedSiteName}
                            </div>
                          </div>
                          <div className="text-right shrink-0">
                            <div className="text-xs font-black text-teal-700 font-mono">
                              {formatNumber(e.currentInHand)} {itm?.unit}
                            </div>
                            <div className="text-[10px] text-emerald-700 font-semibold">Usable Here</div>
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
              </div>

              {/* Section 2: Unreturned Stock from Previous Site(s) — Locked / Cannot Use Here */}
              {previousSitesStockToReturn.map((prevGroup) => {
                const heldItems = prevGroup.items.filter((i) => i.currentInHand > 0);
                if (heldItems.length === 0) return null;
                return (
                  <div
                    key={prevGroup.siteId}
                    className="rounded-xl border-2 border-amber-300 bg-amber-50/60 overflow-hidden"
                  >
                    <div className="px-3 py-2 bg-amber-100 border-b border-amber-300 flex items-center justify-between gap-2">
                      <div>
                        <div className="text-[11px] font-extrabold text-amber-950 uppercase tracking-wide flex items-center gap-1">
                          <AlertTriangle className="w-3.5 h-3.5 text-amber-700 shrink-0" />
                          <span>Stock to Return - {prevGroup.siteName}</span>
                        </div>
                        <div className="text-[10px] text-amber-900 font-semibold">
                          Unreturned stock from {prevGroup.siteName} · Cannot be used at {selectedSiteName}
                        </div>
                      </div>
                      <span className="px-2 py-0.5 rounded-md bg-amber-700 text-white font-mono text-[10px] font-extrabold shrink-0">
                        {formatNumber(prevGroup.totalUnitsHeld)} Units
                      </span>
                    </div>

                    <div className="p-2.5 space-y-1.5">
                      {heldItems.map((e) => {
                        const itm = items.find((x) => x.id === e.itemId);
                        return (
                          <div
                            key={`${prevGroup.siteId}-${e.itemId}`}
                            className="p-2 border border-amber-200 rounded-lg bg-white flex items-center justify-between"
                          >
                            <div className="min-w-0 pr-2">
                              <div className="text-xs font-bold text-slate-800 truncate">{itm?.itemName || e.itemName}</div>
                              <div className="text-[10px] text-amber-800 font-mono font-semibold">
                                {e.itemCode} · Stock to Return - {prevGroup.siteName}
                              </div>
                            </div>
                            <div className="text-right shrink-0">
                              <div className="text-xs font-black text-amber-800 font-mono">
                                {formatNumber(e.currentInHand)} {e.unit}
                              </div>
                              <div className="text-[9px] text-rose-700 font-bold uppercase">
                                Return to {prevGroup.siteName}
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: VOUCHERS HISTORY TABLE WITH EDIT CAPABILITY */}
      {activeTab === 'history' && (
        <div className="bg-white border border-slate-200 rounded-xl shadow-xs overflow-hidden">
          <div className="p-4 border-b border-slate-200 bg-slate-50/50 flex flex-col md:flex-row md:items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <Clock className="w-4 h-4 text-slate-500" />
              <div>
                <h3 className="text-sm font-bold text-slate-800">
                  Project Material Usage Log ({filteredUsages.length})
                </h3>
                <p className="text-[11px] text-slate-500 mt-0.5">
                  Select a specific project below to view its consolidated multi-team & wastage report via <strong>Full Report for This Site (Project)</strong>.
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {/* Filter by Section */}
              <select
                value={sectionFilter}
                onChange={(e) => setSectionFilter(e.target.value)}
                className="text-xs font-semibold px-2.5 py-1.5 border border-slate-200 rounded-lg bg-white focus:outline-none"
              >
                <option value="all">All Sections</option>
                {activeProjectTypes.map((pt) => (
                  <option key={pt.id} value={pt.id}>
                    {pt.name}
                  </option>
                ))}
              </select>

              {/* Filter by Project */}
              <select
                value={projectFilter}
                onChange={(e) => setProjectFilter(e.target.value)}
                className="text-xs font-bold px-2.5 py-1.5 border-2 border-teal-500/70 rounded-lg bg-teal-50/40 text-slate-900 focus:outline-none"
              >
                <option value="all">All Projects (Select Project for Full Site Report)</option>
                {activeProjects.map((p) => (
                  <option key={p.id} value={p.id}>
                    [{p.projectId}] {p.projectName}
                  </option>
                ))}
              </select>

              {/* Full Report for This Site (Project) Button */}
              <button
                type="button"
                onClick={() => {
                  const targetId =
                    projectFilter !== 'all'
                      ? projectFilter
                      : filteredUsages[0]?.projectId || activeProjects[0]?.id || '';
                  if (targetId) {
                    setFullSiteReportProjectId(targetId);
                  }
                }}
                disabled={activeProjects.length === 0}
                className="px-3.5 py-1.5 rounded-lg bg-gradient-to-r from-teal-700 to-emerald-700 hover:from-teal-800 hover:to-emerald-800 text-white text-xs font-extrabold flex items-center gap-1.5 shadow-sm cursor-pointer transition disabled:opacity-40"
                title="Open Full Multi-Team Material Usage & Wastage Report for Selected Site (Project)"
              >
                <FileText className="w-3.5 h-3.5 text-emerald-200" />
                <span>Full Report for This Site (Project)</span>
              </button>

              {/* Filter by Team */}
              <select
                value={teamFilter}
                onChange={(e) => setTeamFilter(e.target.value)}
                className="text-xs font-semibold px-2.5 py-1.5 border border-slate-200 rounded-lg bg-white focus:outline-none"
              >
                <option value="all">All Teams</option>
                {activeTeams
                  .filter((t) => sectionFilter === 'all' || doesTeamMatchSection(t, sectionFilter))
                  .map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.teamName}{t.projectTypeName ? ` [${t.projectTypeName}]` : ''}
                    </option>
                  ))}
              </select>

              {/* Search */}
              <div className="relative w-full sm:w-60 min-w-[170px]">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  placeholder="Search voucher, project..."
                  value={searchFilter}
                  onChange={(e) => setSearchFilter(e.target.value)}
                  className="w-full pl-9 pr-7 py-1.5 bg-slate-50 hover:bg-white focus:bg-white border border-slate-200 rounded-lg text-xs font-semibold focus:outline-none"
                />
              </div>
            </div>
          </div>

          {/* Highlighted Banner when a specific Project is selected in Usage Vouchers History */}
          {projectFilter !== 'all' && (() => {
            const selProj = projects.find((p) => p.id === projectFilter);
            if (!selProj) return null;
            const totalInst = filteredUsages.reduce(
              (sum, u) => sum + u.items.reduce((s, r) => s + Number(r.quantity || 0), 0),
              0
            );
            const totalWast = filteredUsages.reduce(
              (sum, u) => sum + u.items.reduce((s, r) => s + Number(r.wastageQuantity || 0), 0),
              0
            );
            const uniqueTeams = new Set(filteredUsages.map((u) => u.teamId || u.teamName)).size;
            return (
              <div className="px-4 py-3 bg-gradient-to-r from-teal-900 via-slate-900 to-emerald-950 text-white border-b border-teal-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-2.5">
                  <span className="px-2 py-0.5 rounded bg-teal-500/20 border border-teal-400/30 text-teal-300 font-mono text-xs font-bold">
                    {selProj.projectId}
                  </span>
                  <span className="font-extrabold text-sm text-white">
                    {selProj.projectName}
                  </span>
                  <span className="text-xs text-teal-200 font-semibold">
                    · {uniqueTeams} Team(s) · {filteredUsages.length} Voucher(s) · Installed: <strong>{formatNumber(totalInst)}</strong> · Wastage: <strong className="text-amber-300">{formatNumber(totalWast)}</strong> · Full Total: <strong className="text-emerald-300">{formatNumber(totalInst + totalWast)}</strong>
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setFullSiteReportProjectId(selProj.id)}
                  className="px-4 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black text-xs flex items-center gap-1.5 shadow-md cursor-pointer transition shrink-0"
                >
                  <FileText className="w-4 h-4" />
                  <span>Full Report for This Site (Project) →</span>
                </button>
              </div>
            );
          })()}

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs text-slate-700 table-auto">
              <thead className="bg-slate-100 text-slate-700 font-bold uppercase tracking-wider text-[11px] border-b border-slate-200">
                <tr>
                  <th className="py-2.5 px-2.5 whitespace-nowrap">Voucher #</th>
                  <th className="py-2.5 px-2.5 whitespace-nowrap">Date</th>
                  <th className="py-2.5 px-2.5">Project & Section</th>
                  <th className="py-2.5 px-2.5">Team & Supervisor</th>
                  <th className="py-2.5 px-2.5">Materials Consumed & Wastage</th>
                  <th className="py-2.5 px-2.5">Work Scope</th>
                  <th className="py-2.5 px-2.5 text-right whitespace-nowrap">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {filteredUsages.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="py-12 text-center text-slate-400 text-sm">
                      No project material usage records match your search filter.
                    </td>
                  </tr>
                ) : (
                  usagesPagination.paginatedItems.map((usage) => {
                    const totalInstalledQty = usage.items.reduce((s, i) => s + Number(i.quantity || 0), 0);
                    const totalWastageQty = usage.items.reduce((s, i) => s + Number(i.wastageQuantity || 0), 0);
                    const totalCombinedQty = totalInstalledQty + totalWastageQty;

                    return (
                      <tr key={usage.id} className="hover:bg-slate-50 transition-colors">
                        <td
                          className={`py-3.5 px-3 font-mono whitespace-nowrap align-top ${
                            usage.editHistory && usage.editHistory.length > 0
                              ? 'ledger-stripe-amber'
                              : totalWastageQty > 0
                              ? 'ledger-stripe-sky'
                              : 'ledger-stripe-teal'
                          }`}
                        >
                          <span className="project-code-font text-[12px] px-2.5 py-1 rounded-lg bg-slate-900 text-white font-semibold inline-block">
                            {usage.usageVoucherNumber}
                          </span>
                          {usage.editHistory && usage.editHistory.length > 0 && (
                            <div className="mt-1.5 inline-flex items-center gap-1 text-[11px] font-sans font-semibold text-amber-800">
                              <Edit2 className="w-2.5 h-2.5" />
                              <span>Edited ({usage.editHistory.length})</span>
                            </div>
                          )}
                        </td>
                        <td className="py-2.5 px-2.5 text-slate-600 font-mono text-[11px] align-top max-w-[115px] whitespace-normal leading-tight">
                          <div>{formatDateTime(pickBestTimestamp(usage.date, usage.createdAt, usage.usageDate))}</div>
                          {usage.lastEditedBy && (
                            <div className="mt-1 text-[10px] font-sans font-bold text-amber-800 break-words">
                              Edited by: {usage.lastEditedBy}
                            </div>
                          )}
                        </td>
                        <td className="py-2.5 px-2.5 align-top min-w-[150px] max-w-[215px]">
                          <div className="font-bold text-slate-900 text-xs leading-snug break-words">
                            {usage.projectName}
                          </div>
                          {(usage.parentProjectName || projects.find((p) => p.id === usage.projectId)?.parentProjectName) && (
                            <div className="text-[11px] font-bold text-amber-800 bg-amber-50 border border-amber-200 px-1.5 py-0.5 rounded inline-block mt-0.5">
                              ↳ Under Main: {usage.parentProjectName || projects.find((p) => p.id === usage.projectId)?.parentProjectName}
                            </div>
                          )}
                          <div className="text-[11px] text-slate-500 flex flex-wrap items-center gap-1 mt-1">
                            {usage.projectTypeName && (
                              <span className="bg-emerald-50 text-emerald-800 px-1.5 py-0.5 rounded border border-emerald-200 font-bold">
                                {usage.projectTypeName}
                              </span>
                            )}
                            <span className="font-mono text-slate-500">
                              ID: {projects.find((p) => p.id === usage.projectId)?.projectId || usage.projectId}
                            </span>
                            <button
                              type="button"
                              onClick={() => setFullSiteReportProjectId(usage.parentProjectId || usage.projectId)}
                              className="text-[11px] font-bold text-teal-700 hover:text-teal-900 underline cursor-pointer"
                            >
                              Full Site Report
                            </button>
                          </div>
                        </td>
                        <td className="py-2.5 px-2.5 align-top min-w-[105px] max-w-[155px]">
                          <div className="font-bold text-slate-900 text-xs leading-snug break-words">
                            {usage.teamName}
                          </div>
                          <div className="text-[11px] text-slate-500 leading-snug break-words mt-0.5">
                            Lead: {usage.supervisorOrLeader || usage.supervisorOrLeaderName}
                          </div>
                        </td>
                        <td className="py-2.5 px-2.5 align-top min-w-[220px] max-w-[330px]">
                          <div className="text-[11px] font-bold text-slate-500 mb-1 flex flex-wrap items-center gap-1.5">
                            <span>Installed: <strong>{formatNumber(totalInstalledQty)}</strong></span>
                            {totalWastageQty > 0 && (
                              <span className="text-amber-700 bg-amber-50 border border-amber-200 px-1.5 py-0.2 rounded">
                                + Wastage: <strong>{formatNumber(totalWastageQty)}</strong>
                              </span>
                            )}
                            <span className="text-slate-400">
                              (Total: <strong>{formatNumber(totalCombinedQty)}</strong> · {usage.items.length} item{usage.items.length === 1 ? '' : 's'})
                            </span>
                          </div>
                          <div className="flex flex-col items-start gap-1">
                            {usage.items.map((row) => {
                              const itm = items.find((i) => i.id === row.itemId);
                              const wQty = Number(row.wastageQuantity || 0);
                              const focLookupId = usage.parentProjectId || usage.projectId;
                              const focMeta = focLookupId ? getClientFreeStockBalance(focLookupId, row.itemId) : null;
                              const isFocItemRow = Boolean(focMeta && focMeta.totalReceived > 0);
                              return (
                                <div
                                  key={row.itemId}
                                  className="inline-flex items-center gap-1.5 flex-wrap bg-slate-50 px-2 py-1 rounded border border-slate-200/80 text-xs max-w-full"
                                >
                                  <span className="font-mono font-bold text-slate-900 bg-white px-1.5 py-0.5 rounded border border-slate-200 text-[11px]">
                                    {itm?.itemCode || 'ITEM'}
                                  </span>
                                  <span className="font-bold text-slate-900 text-xs">
                                    {itm?.itemName || 'Material Item'}
                                  </span>
                                  {isFocItemRow && focMeta?.clientName && (
                                    <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-extrabold bg-purple-100 text-purple-900 border border-purple-300">
                                      🎁 FOC Client: {focMeta.clientName}
                                    </span>
                                  )}
                                  <span className="text-slate-300">·</span>
                                  <span className="font-mono font-extrabold text-teal-800 text-xs whitespace-nowrap">
                                    Used: {formatNumber(row.quantity)} {itm?.unit}
                                  </span>
                                  {wQty > 0 && (
                                    <span className="font-mono font-bold text-amber-800 bg-amber-100/80 border border-amber-300 px-1.5 py-0.5 rounded text-[11px] whitespace-nowrap">
                                      + Wastage: {formatNumber(wQty)} {itm?.unit} (Total: {formatNumber(Number(row.quantity || 0) + wQty)})
                                    </span>
                                  )}
                                  {row.remark && (
                                    <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-sky-50 text-sky-900 border border-sky-200 text-[11px] font-semibold">
                                      Remark: {row.remark}
                                    </span>
                                  )}
                                </div>
                              );
                            })}
                          </div>
                          {usage.editHistory && usage.editHistory.length > 0 && (
                            <details className="mt-2 bg-amber-50/75 border border-amber-200/90 rounded-lg px-2.5 py-1.5 text-[11px]">
                              <summary className="cursor-pointer font-extrabold text-amber-900 flex items-center justify-between gap-2 select-none">
                                <span>
                                  Edit Log ({usage.editHistory.length}) — Last by {usage.lastEditedBy}
                                </span>
                                <span className="text-[10px] font-semibold text-amber-700 underline">
                                  View Details
                                </span>
                              </summary>
                              <div className="mt-2 space-y-1.5 border-t border-amber-200/70 pt-1.5">
                                {usage.editHistory.map((log) => (
                                  <div
                                    key={log.id}
                                    className="bg-white/90 rounded border border-amber-200/70 px-2 py-1.5 space-y-0.5"
                                  >
                                    <div className="flex flex-wrap items-center justify-between gap-1">
                                      <span className="font-extrabold text-slate-900">
                                        {log.editedBy}{' '}
                                        {log.editedByRole ? (
                                          <span className="font-semibold text-slate-500">({log.editedByRole})</span>
                                        ) : null}
                                      </span>
                                      <span className="font-mono text-[10px] text-slate-500">
                                        {formatDateTime(log.editedAt)}
                                      </span>
                                    </div>
                                    {log.editReason && (
                                      <div className="text-amber-800 font-semibold italic">
                                        Reason: {log.editReason}
                                      </div>
                                    )}
                                    <ul className="list-disc list-inside text-slate-700 space-y-0.5">
                                      {log.changesSummary.map((chg, cIdx) => (
                                        <li key={cIdx}>{chg}</li>
                                      ))}
                                    </ul>
                                  </div>
                                ))}
                              </div>
                            </details>
                          )}
                        </td>
                        <td
                          className="py-2.5 px-2.5 min-w-[130px] max-w-[190px] whitespace-normal break-words leading-snug text-slate-600 align-top"
                          title={usage.workDetails || 'N/A'}
                        >
                          {usage.workDetails || 'N/A'}
                        </td>
                        <td className="py-2.5 px-2.5 text-right whitespace-nowrap align-top">
                          <div className="flex items-center justify-end gap-1">
                            <button
                              onClick={() => setSelectedUsageForPrint(usage)}
                              className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-semibold text-teal-700 bg-teal-50 hover:bg-teal-100 rounded border border-teal-200 cursor-pointer"
                              title="Print Usage Voucher"
                            >
                              <Printer className="w-3 h-3" />
                              <span>Voucher</span>
                            </button>

                            <button
                              onClick={() => handleOpenEditVoucher(usage)}
                              className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-semibold text-amber-800 bg-amber-50 hover:bg-amber-100 rounded border border-amber-300 cursor-pointer"
                              title="Edit saved Usage Voucher (logged with your name)"
                            >
                              <Edit2 className="w-3 h-3" />
                              <span>Edit</span>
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
            currentPage={usagesPagination.currentPage}
            totalPages={usagesPagination.totalPages}
            totalItems={usagesPagination.totalItems}
            startIndex={usagesPagination.startIndex}
            endIndex={usagesPagination.endIndex}
            pageSize={usagesPagination.pageSize}
            onPageChange={usagesPagination.setCurrentPage}
            onPageSizeChange={usagesPagination.setPageSize}
            itemLabel="usage vouchers"
          />
        </div>
      )}

      {/* TAB 3: PROJECT MULTI-TEAM & SUB-PROJECT RECONCILIATION */}
      {activeTab === 'reconciliation' && (
        <div className="space-y-6">
          {/* Project Selector Bar */}
          <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div>
              <span className="text-xs font-bold text-emerald-700 uppercase tracking-wider">
                Major Project, Sub-Project & Multi-Team Reconciliation
              </span>
              <h2 className="text-lg font-bold text-slate-900 mt-0.5">
                Project Material Consumption & Free Stock Reconciliation
              </h2>
              <p className="text-xs text-slate-500">
                Select a Major / Main Project to reconcile total Free Stock against all its Sub-Projects, or select a specific Sub-Project / Individual Project.
              </p>
            </div>

            <div className="flex flex-col sm:flex-row sm:items-center gap-2.5">
              <span className="text-xs font-semibold text-slate-600">Select Project / Sub-Project:</span>
              <select
                value={reconcileProjectId}
                onChange={(e) => setReconcileProjectId(e.target.value)}
                className="px-3 py-2 border border-slate-300 rounded-lg text-xs font-bold bg-white text-slate-900 focus:outline-none min-w-[280px]"
              >
                {mainProjectsList.length > 0 && (
                  <optgroup label="🏢 Major / Main Projects (Total Umbrella Reconciliation)">
                    {mainProjectsList.map((p) => (
                      <option key={p.id} value={p.id}>
                        🏢 [MAIN: {p.projectId}] {p.projectName}
                      </option>
                    ))}
                  </optgroup>
                )}
                {activeProjects.some((p) => p.projectScope === 'sub' || Boolean(p.parentProjectId)) && (
                  <optgroup label="↳ Sub-Projects (Individual Sub-Project Details)">
                    {activeProjects
                      .filter((p) => p.projectScope === 'sub' || Boolean(p.parentProjectId))
                      .map((p) => (
                        <option key={p.id} value={p.id}>
                          ↳ [{p.projectId}] {p.projectName} (Under: {p.parentProjectName || p.parentProjectCode})
                        </option>
                      ))}
                  </optgroup>
                )}
                <optgroup label="📄 Individual / Standalone Projects">
                  {activeProjects
                    .filter(
                      (p) =>
                        p.projectScope !== 'main' &&
                        p.projectScope !== 'sub' &&
                        !p.parentProjectId &&
                        !activeProjects.some((sub) => sub.parentProjectId === p.id)
                    )
                    .map((p) => (
                      <option key={p.id} value={p.id}>
                        📄 [{p.projectId}] {p.projectName}
                      </option>
                    ))}
                </optgroup>
              </select>
            </div>
          </div>

          {reconcileProject ? (
            <div className="space-y-6">
              <MandatoryFocReconciliationBanner
                compact
                onOpenProjectTask={(pid) =>
                  setFocReconciliationModalTarget({ projectId: pid, mode: 'complete-stage' })
                }
              />
              {/* Project Card Header */}
              <div className="bg-slate-900 text-white p-5 rounded-2xl shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <div className="flex flex-wrap items-center gap-2 mb-1.5">
                    <span className="px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 text-xs font-mono font-bold">
                      {reconcileProject.projectId}
                    </span>
                    {isReconcileMainProject ? (
                      <span className="px-2.5 py-0.5 rounded-full bg-purple-500/20 text-purple-300 border border-purple-400/30 text-xs font-extrabold">
                        🏢 Major / Main Project ({reconcileChildSubProjects.length} Sub-Projects)
                      </span>
                    ) : reconcileProject.parentProjectId ? (
                      <span className="px-2.5 py-0.5 rounded-full bg-amber-500/20 text-amber-300 border border-amber-400/30 text-xs font-extrabold">
                        ↳ Sub-Project Under Main: {reconcileProject.parentProjectName || reconcileParentMainProject?.projectName}
                      </span>
                    ) : (
                      <span className="px-2.5 py-0.5 rounded-full bg-teal-500/20 text-teal-300 border border-teal-400/30 text-xs font-extrabold">
                        📄 Individual Project
                      </span>
                    )}
                    {reconcileProject.projectTypeName && (
                      <span className="px-2.5 py-0.5 rounded-full bg-slate-800 text-slate-300 border border-slate-700 text-xs font-semibold">
                        {reconcileProject.projectTypeName}
                      </span>
                    )}
                  </div>
                  <h3 className="text-xl font-bold">{reconcileProject.projectName}</h3>
                  <div className="flex flex-wrap items-center gap-3 text-xs text-slate-400 mt-1">
                    <span>District: {reconcileProject.district || '—'}</span>
                    <span>·</span>
                    <span>Ref: {reconcileProject.referenceNo || '—'}</span>
                    <span>·</span>
                    <span>
                      Total Vouchers {isReconcileMainProject ? '(Main + All Sub-Projects)' : ''}: {reconcileUsages.length}
                    </span>
                  </div>
                </div>

                <div className="flex flex-col sm:items-end gap-2">
                  {reconcileParentMainProject && (
                    <button
                      type="button"
                      onClick={() => setReconcileProjectId(reconcileParentMainProject.id)}
                      className="px-3 py-1.5 rounded-lg bg-purple-600 hover:bg-purple-500 text-white text-xs font-bold transition cursor-pointer shadow-xs"
                    >
                      ← View Full Main Project ({reconcileParentMainProject.projectName}) Reconciliation
                    </button>
                  )}
                  <div className="text-right">
                    <div className="text-2xl font-black text-emerald-400">
                      {reconcileTeamBreakdown.teams.length} Team(s)
                    </div>
                    <div className="text-xs text-slate-400">Participated in this Scope</div>
                  </div>
                </div>
              </div>

              {/* Client Free-Issue Stock Reconciliation (Client/Principal Statement) */}
              {(() => {
                const projectFocList = getProjectFreeStockList(reconcileProject.id);
                if (projectFocList.length === 0) return null;
                const allReconcileClients = Array.from(
                  new Set(projectFocList.flatMap((f) => f.clientNames || (f.clientName ? [f.clientName] : [])))
                ).join(', ');
                return (
                  <div className="bg-gradient-to-r from-indigo-950 via-slate-900 to-indigo-950 text-white rounded-2xl p-5 shadow-xs border border-indigo-900">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4 pb-3 border-b border-indigo-800/60">
                      <div className="flex items-center gap-2.5">
                        <div className="w-8 h-8 rounded-lg bg-indigo-500/20 text-indigo-300 border border-indigo-500/30 flex items-center justify-center">
                          <Gift className="w-4 h-4" />
                        </div>
                        <div>
                          <h4 className="text-sm font-extrabold text-white flex flex-wrap items-center gap-2">
                            <span>
                              {isReconcileMainProject
                                ? 'Major / Main Project Total Free-Issue Stock Reconciliation (All Sub-Projects Combined)'
                                : reconcileProject.parentProjectId
                                ? `Sub-Project Free Stock Usage vs. Main Project Pool (${reconcileProject.parentProjectName})`
                                : 'Client Free-Issue Stock Reconciliation (Client / Principal FOC)'}
                            </span>
                            <span className="text-[11px] font-mono px-2 py-0.5 rounded bg-indigo-500/30 text-indigo-200 border border-indigo-400/30">
                              Official Statement
                            </span>
                            {allReconcileClients && (
                              <span className="text-[11px] font-extrabold px-2.5 py-0.5 rounded-md bg-amber-400/20 text-amber-200 border border-amber-300/40">
                                Client: {allReconcileClients}
                              </span>
                            )}
                          </h4>
                          <p className="text-xs text-indigo-300/80">
                            {isReconcileMainProject
                              ? 'Total materials received under this Main Project vs. combined usage across all Sub-Projects vs. net remaining balance'
                              : reconcileProject.parentProjectId
                              ? 'Shows materials consumed specifically by this Sub-Project alongside the shared Main Project pool balance'
                              : 'Materials supplied free by principal for this project vs installed in field vs remaining balance'}
                          </p>
                        </div>
                      </div>

                      {(() => {
                        const recState = getProjectFocReconciliationState(reconcileProject.id);
                        const targetRootId = recState.rootProject?.id || reconcileProject.id;
                        if (recState.isReconciliationCompleted) {
                          return (
                            <button
                              type="button"
                              onClick={() =>
                                setFocReconciliationModalTarget({
                                  projectId: targetRootId,
                                  mode: 'summary',
                                })
                              }
                              className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-extrabold shadow-xs inline-flex items-center gap-1.5 cursor-pointer shrink-0"
                            >
                              <Lock className="w-3.5 h-3.5" />
                              <span>Reconciliation Completed ✓ (Locked)</span>
                            </button>
                          );
                        }
                        if (recState.isStageCompletionPending) {
                          return (
                            <button
                              type="button"
                              onClick={() =>
                                setFocReconciliationModalTarget({
                                  projectId: targetRootId,
                                  mode: 'complete-stage',
                                })
                              }
                              className="px-3.5 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs font-black shadow-md inline-flex items-center gap-1.5 cursor-pointer shrink-0 animate-pulse"
                            >
                              <ClipboardCheck className="w-4 h-4" />
                              <span>Complete Reconciliation Stage (Mandatory Task)</span>
                            </button>
                          );
                        }
                        return (
                          <button
                            type="button"
                            onClick={() =>
                              setFocReconciliationModalTarget({
                                projectId: targetRootId,
                                mode: 'handover',
                              })
                            }
                            className="px-3.5 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-extrabold shadow-md inline-flex items-center gap-1.5 cursor-pointer shrink-0"
                          >
                            <Lock className="w-3.5 h-3.5" />
                            <span>Handover Reconciliation &amp; Return Balance</span>
                          </button>
                        );
                      })()}
                    </div>

                    <div className="overflow-x-auto">
                      <table className="w-full text-left text-[13px]">
                        <thead>
                          <tr className="border-b border-indigo-800/80 text-indigo-300 font-bold uppercase text-xs">
                            <th className="py-2 px-3">Item Code</th>
                            <th className="py-2 px-3">Material Description &amp; Client</th>
                            <th className="py-2 px-3 text-right">Received in Main Pool</th>
                            {reconcileProject.parentProjectId && (
                              <th className="py-2 px-3 text-right">Used by THIS Sub-Project</th>
                            )}
                            <th className="py-2 px-3 text-right">
                              {isReconcileMainProject || reconcileProject.parentProjectId
                                ? 'Total Used (All Sub-Projects)'
                                : 'Field Installed'}
                            </th>
                            <th className="py-2 px-3 text-right">Net Remaining Balance</th>
                            <th className="py-2 px-3 text-center">Reconciliation Status</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-indigo-900/60 font-medium">
                          {projectFocList.map((foc) => {
                            const isDepleted = foc.remainingBalance <= 0;
                            return (
                              <tr key={foc.itemId} className="hover:bg-indigo-900/30 transition-colors">
                                <td className="py-2.5 px-3 font-mono font-bold text-white">{foc.itemCode}</td>
                                <td className="py-2.5 px-3 text-slate-200 font-semibold">
                                  <div>{foc.itemName}</div>
                                  {foc.clientName && (
                                    <div className="mt-1">
                                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-amber-400/20 text-amber-200 border border-amber-300/40 text-[11px] font-extrabold">
                                        🎁 Client: {foc.clientName}
                                      </span>
                                    </div>
                                  )}
                                  {isReconcileMainProject && foc.subProjectBreakdown && foc.subProjectBreakdown.length > 0 && (
                                    <div className="flex flex-wrap gap-1 mt-1">
                                      {foc.subProjectBreakdown.map((sb) => (
                                        <span
                                          key={sb.subProjectId}
                                          className="text-[11.5px] font-mono px-1.5 py-0.5 rounded bg-indigo-900/80 text-amber-200 border border-indigo-700"
                                        >
                                          ↳ {sb.subProjectName}: {formatNumber(sb.usedQty)} {foc.unit}
                                        </span>
                                      ))}
                                    </div>
                                  )}
                                </td>
                                <td className="py-2.5 px-3 text-right font-mono text-cyan-300 font-bold">
                                  {formatNumber(foc.totalReceived)} <span className="text-xs text-indigo-300">{foc.unit}</span>
                                </td>
                                {reconcileProject.parentProjectId && (
                                  <td className="py-2.5 px-3 text-right font-mono text-amber-300 font-black">
                                    {formatNumber(foc.directUsed || 0)} <span className="text-xs text-indigo-300">{foc.unit}</span>
                                  </td>
                                )}
                                <td className="py-2.5 px-3 text-right font-mono text-amber-200 font-bold">
                                  <div>
                                    {formatNumber(foc.totalUsed)} <span className="text-xs text-indigo-300">{foc.unit}</span>
                                  </div>
                                  {(foc.totalWastage || 0) > 0 && (
                                    <div className="text-[11.5px] text-amber-300/90">
                                      (Incl. {formatNumber(foc.totalWastage || 0)} wastage)
                                    </div>
                                  )}
                                </td>
                                <td className="py-2.5 px-3 text-right font-mono font-black text-emerald-300">
                                  {formatNumber(foc.remainingBalance)} <span className="text-xs text-indigo-300">{foc.unit}</span>
                                </td>
                                <td className="py-2.5 px-3 text-center">
                                  {foc.isReconciliationLocked ? (
                                    <span className="inline-flex items-center gap-1 text-[11.5px] font-bold text-rose-200 bg-rose-600/35 border border-rose-400/50 px-2 py-0.5 rounded-md">
                                      <Lock className="w-3 h-3" />
                                      <span>
                                        Locked · Returned ({formatNumber(foc.returnedToClientQty || 0)} {foc.unit})
                                      </span>
                                    </span>
                                  ) : isDepleted ? (
                                    <span className="text-[11.5px] font-bold text-rose-300 bg-rose-500/20 border border-rose-500/30 px-2 py-0.5 rounded-md">
                                      100% Consumed
                                    </span>
                                  ) : (
                                    <span className="text-[11.5px] font-bold text-emerald-300 bg-emerald-500/20 border border-emerald-500/30 px-2 py-0.5 rounded-md">
                                      Balance in Hand ({formatNumber(foc.remainingBalance)} {foc.unit})
                                    </span>
                                  )}
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  </div>
                );
              })()}

              {/* Sub-Projects Individual Breakdown Section (When viewing a Major / Main Project) */}
              {isReconcileMainProject && (
                <div className="bg-amber-50/60 border border-amber-200 rounded-2xl p-5 shadow-xs space-y-4">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-amber-200/80 pb-3">
                    <div>
                      <h4 className="text-xs font-extrabold uppercase tracking-wider text-amber-950 flex items-center gap-2">
                        <Layers className="w-4 h-4 text-amber-600" />
                        <span>Sub-Projects Individual Material Usage Breakdown ({reconcileSubProjectCards.length})</span>
                      </h4>
                      <p className="text-[11px] text-amber-900/80 mt-0.5">
                        Separate material consumption recorded under each Sub-Project belonging to <strong>{reconcileProject.projectName}</strong>. Click any Sub-Project to inspect its standalone reconciliation.
                      </p>
                    </div>
                  </div>

                  {reconcileSubProjectCards.length === 0 ? (
                    <div className="p-6 text-center text-amber-800 bg-white/80 border border-dashed border-amber-300 rounded-xl text-xs">
                      No Sub-Projects have been linked under this Major Project yet.
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      {reconcileSubProjectCards.map((card) => (
                        <div
                          key={card.subProject.id}
                          className="bg-white border border-amber-200 rounded-xl p-4 shadow-2xs flex flex-col justify-between gap-3"
                        >
                          <div>
                            <div className="flex items-start justify-between gap-2 border-b border-slate-100 pb-2.5 mb-2.5">
                              <div>
                                <div className="flex items-center gap-1.5">
                                  <span className="px-2 py-0.5 rounded bg-amber-100 text-amber-900 font-mono font-bold text-[10px]">
                                    ↳ {card.subProject.projectId}
                                  </span>
                                  <span className="text-xs font-extrabold text-slate-900">
                                    {card.subProject.projectName}
                                  </span>
                                </div>
                                <div className="text-[11px] text-slate-500 mt-0.5">
                                  {card.subProject.district || 'General'} · {card.subProject.subArea || 'Sub-Site'} ·{' '}
                                  <strong>{card.vouchersCount}</strong> Voucher(s) · <strong>{card.teamsCount}</strong> Team(s)
                                </div>
                              </div>
                              <button
                                type="button"
                                onClick={() => setReconcileProjectId(card.subProject.id)}
                                className="px-2.5 py-1 rounded-lg bg-amber-600 hover:bg-amber-700 text-white text-[11px] font-bold transition cursor-pointer shrink-0 shadow-2xs"
                              >
                                View Sub-Project →
                              </button>
                            </div>

                            {card.items.length === 0 ? (
                              <div className="text-[11px] text-slate-400 italic py-2">
                                No material usage vouchers logged for this Sub-Project yet.
                              </div>
                            ) : (
                              <div className="space-y-1.5">
                                {card.items.map(([itmId, stat]) => {
                                  const itm = items.find((i) => i.id === itmId);
                                  return (
                                    <div
                                      key={itmId}
                                      className="flex items-center justify-between text-xs py-1 px-2 rounded bg-slate-50 border border-slate-100"
                                    >
                                      <span className="text-slate-700 font-semibold truncate pr-2">
                                        [{itm?.itemCode}] {itm?.itemName || itmId}
                                      </span>
                                      <span className="font-mono font-black text-amber-800 shrink-0">
                                        {formatNumber(stat.total)} {itm?.unit || 'units'}
                                        {stat.wastage > 0 && (
                                          <span className="text-[10px] text-rose-700 ml-1">
                                            (Used: {formatNumber(stat.installed)} + Wastage: {formatNumber(stat.wastage)})
                                          </span>
                                        )}
                                      </span>
                                    </div>
                                  );
                                })}
                              </div>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {/* Grand Total Project Consumed Materials */}
              <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-xs">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-3">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-slate-700 flex items-center gap-2">
                    <Package className="w-4 h-4 text-emerald-600" />
                    <span>
                      {isReconcileMainProject
                        ? 'Total Main Project Materials Consumed (Combined Across All Sub-Projects & Teams)'
                        : 'Total Project Materials Consumed (Across All Teams)'}
                    </span>
                  </h4>
                  <button
                    type="button"
                    onClick={() => setFullSiteReportProjectId(reconcileProject.id)}
                    className="px-3 py-1.5 rounded-lg bg-teal-700 hover:bg-teal-800 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer shadow-xs"
                  >
                    <FileText className="w-3.5 h-3.5" />
                    <span>Open Full Report for This Site (Project)</span>
                  </button>
                </div>

                {reconcileTeamBreakdown.totalItems.length === 0 ? (
                  <div className="p-6 text-center text-slate-400 border border-dashed border-slate-200 rounded-xl text-xs">
                    No material usages recorded yet for this project.
                  </div>
                ) : (
                  <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
                    {reconcileTeamBreakdown.totalItems.map(([itmId, stat]) => {
                      const itm = items.find((i) => i.id === itmId);
                      return (
                        <div key={itmId} className="bg-slate-50 border border-slate-200 rounded-xl p-3">
                          <div className="text-[11px] text-slate-500 font-mono">{itm?.itemCode || 'ITEM'}</div>
                          <div className="text-xs font-bold text-slate-900 truncate">{itm?.itemName}</div>
                          <div className="text-base font-black text-emerald-700 mt-1">
                            {formatNumber(stat.total)} <span className="text-xs font-normal text-slate-500">{itm?.unit}</span>
                          </div>
                          <div className="text-[10px] font-semibold text-slate-500 mt-0.5">
                            Used: {formatNumber(stat.installed)} {stat.wastage > 0 ? `| Wastage: ${formatNumber(stat.wastage)}` : ''}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Multi-Team Breakdown Cards */}
              <div>
                <h4 className="text-xs font-bold uppercase tracking-wider text-slate-700 mb-3 flex items-center gap-2">
                  <Users2 className="w-4 h-4 text-emerald-600" />
                  <span>Individual Team Consumption Breakdown</span>
                </h4>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {reconcileTeamBreakdown.teams.map((t, idx) => (
                    <div key={idx} className="bg-white border border-slate-200 rounded-xl p-5 shadow-xs">
                      <div className="flex items-center justify-between border-b border-slate-100 pb-3 mb-3">
                        <div className="flex items-center gap-2">
                          <div className="w-7 h-7 rounded-lg bg-emerald-50 text-emerald-700 flex items-center justify-center font-bold text-xs">
                            #{idx + 1}
                          </div>
                          <div>
                            <span className="font-bold text-slate-900 text-sm block">{t.teamName}</span>
                            <span className="text-[11px] text-slate-500">{t.vouchersCount} logged voucher slip(s)</span>
                          </div>
                        </div>
                      </div>

                      <div className="space-y-2">
                        {Array.from(t.itemsMap.entries()).map(([itmId, stat]) => {
                          const itm = items.find((i) => i.id === itmId);
                          return (
                            <div key={itmId} className="flex justify-between items-center text-xs py-1 border-b border-slate-50">
                              <span className="text-slate-700 font-medium">{itm?.itemName || itmId}</span>
                              <div className="text-right font-mono">
                                <span className="font-bold text-slate-900">
                                  {formatNumber(stat.total)} {itm?.unit || 'units'}
                                </span>
                                {stat.wastage > 0 && (
                                  <span className="block text-[10px] text-amber-700 font-semibold">
                                    Used: {formatNumber(stat.installed)} | Wastage: {formatNumber(stat.wastage)}
                                  </span>
                                )}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          ) : null}
        </div>
      )}

      {/* EDIT VOUCHER MODAL */}
      {editingVoucher && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4 backdrop-blur-xs">
          <div className="bg-white rounded-2xl shadow-2xl max-w-3xl w-full p-6 border border-slate-200 max-h-[92vh] flex flex-col">
            <div className="flex items-center justify-between border-b border-slate-200 pb-3 mb-3">
              <div>
                <h3 className="font-bold text-base text-slate-900">
                  Edit Material Usage Voucher: {editingVoucher.usageVoucherNumber}
                </h3>
                <p className="text-xs text-slate-500">
                  Project: <strong>{editingVoucher.projectName}</strong>
                </p>
              </div>
              <button
                type="button"
                onClick={() => setEditingVoucher(null)}
                className="p-1 text-slate-400 hover:text-slate-700"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Editor Accountability Notice */}
            <div className="mb-3 px-3 py-2 rounded-lg bg-amber-50 border border-amber-200 text-xs text-amber-950 flex items-center gap-2">
              <Shield className="w-4 h-4 text-amber-700 shrink-0" />
              <span>
                Editing as <strong>{actorDisplayName}</strong> ({currentUser?.role || 'Staff'}). Every saved modification is permanently logged with your name, timestamp, and exact item changes.
              </span>
            </div>

            {editError && (
              <div className="mb-4 p-2.5 bg-rose-50 border border-rose-200 rounded text-xs text-rose-700 font-semibold">
                {editError}
              </div>
            )}

            <form onSubmit={handleSaveVoucherEdit} className="space-y-4 flex-1 overflow-y-auto pr-1">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Assigned Field Team *
                  </label>
                  <select
                    value={editTeamId}
                    onChange={(e) => setEditTeamId(e.target.value)}
                    className="w-full px-2.5 py-1.5 border border-slate-300 rounded-lg text-xs font-semibold bg-white"
                  >
                    {activeTeams
                      .filter(
                        (t) =>
                          !editingVoucher.projectTypeId ||
                          doesTeamMatchSection(t, editingVoucher.projectTypeId) ||
                          t.id === editingVoucher.teamId
                      )
                      .map((t) => (
                        <option key={t.id} value={t.id}>
                          {t.teamName}{t.projectTypeName ? ` [${t.projectTypeName}]` : ''}
                        </option>
                      ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Supervisor / Leader Name *
                  </label>
                  <input
                    type="text"
                    required
                    value={editSupervisor}
                    onChange={(e) => setEditSupervisor(e.target.value)}
                    className="w-full px-2.5 py-1.5 border border-slate-300 rounded-lg text-xs"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Usage Date *</label>
                  <input
                    type="date"
                    required
                    value={editDate}
                    onChange={(e) => setEditDate(e.target.value)}
                    className="w-full px-2.5 py-1.5 border border-slate-300 rounded-lg text-xs"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Work Details</label>
                  <input
                    type="text"
                    value={editWorkDetails}
                    onChange={(e) => setEditWorkDetails(e.target.value)}
                    className="w-full px-2.5 py-1.5 border border-slate-300 rounded-lg text-xs"
                  />
                </div>
              </div>

              {/* Items in Voucher */}
              <div className="border border-slate-200 rounded-xl p-3 bg-slate-50 space-y-2.5">
                <div className="flex items-center justify-between px-1">
                  <span className="text-xs font-extrabold uppercase tracking-wider text-slate-700">
                    Materials in Voucher ({editItemRows.length})
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      const usedSet = new Set(editItemRows.map((x) => x.itemId));
                      const nextItem = activeItems.find((i) => !usedSet.has(i.id)) || activeItems[0];
                      if (nextItem) {
                        setEditItemRows([
                          ...editItemRows,
                          { itemId: nextItem.id, quantity: '', wastageQuantity: '', remark: '' },
                        ]);
                      }
                    }}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-teal-700 hover:bg-teal-800 text-white text-xs font-bold cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Add Material Item</span>
                  </button>
                </div>

                <div className="grid grid-cols-12 gap-2 text-[10px] font-bold text-slate-600 uppercase px-2">
                  <div className="col-span-6">Material Item</div>
                  <div className="col-span-2 text-center text-teal-700">Qty Used</div>
                  <div className="col-span-3 text-center text-amber-700">Wastage Qty</div>
                  <div className="col-span-1 text-center">Del</div>
                </div>

                {editItemRows.map((r, i) => (
                  <div key={i} className="bg-white p-2.5 border border-slate-200 rounded-lg space-y-2">
                    <div className="grid grid-cols-12 items-center gap-2">
                      <div className="col-span-6">
                        <select
                          value={r.itemId}
                          onChange={(e) => {
                            const next = [...editItemRows];
                            next[i].itemId = e.target.value;
                            setEditItemRows(next);
                          }}
                          className="w-full px-2 py-1 border border-slate-300 rounded text-xs font-semibold text-slate-800 bg-white"
                        >
                          {activeItems.map((itmOption) => (
                            <option key={itmOption.id} value={itmOption.id}>
                              [{itmOption.itemCode}] {itmOption.itemName} ({itmOption.unit})
                            </option>
                          ))}
                        </select>
                      </div>
                      <div className="col-span-2">
                        <input
                          type="number"
                          step="any"
                          min="0"
                          value={r.quantity}
                          onChange={(e) => {
                            const next = [...editItemRows];
                            next[i].quantity = e.target.value !== '' ? Number(e.target.value) : '';
                            setEditItemRows(next);
                          }}
                          placeholder="Used"
                          className="w-full px-2 py-1 border border-slate-300 rounded text-xs font-mono text-center font-bold"
                        />
                      </div>
                      <div className="col-span-3">
                        <input
                          type="number"
                          step="any"
                          min="0"
                          value={r.wastageQuantity ?? ''}
                          onChange={(e) => {
                            const next = [...editItemRows];
                            next[i].wastageQuantity = e.target.value !== '' ? Number(e.target.value) : '';
                            setEditItemRows(next);
                          }}
                          placeholder="0"
                          className="w-full px-2 py-1 border border-amber-300 bg-amber-50/40 rounded text-xs font-mono text-center font-bold text-amber-900"
                        />
                      </div>
                      <div className="col-span-1 flex justify-center">
                        <button
                          type="button"
                          disabled={editItemRows.length <= 1}
                          onClick={() => {
                            if (editItemRows.length <= 1) return;
                            setEditItemRows(editItemRows.filter((_, idx) => idx !== i));
                          }}
                          className="p-1 text-slate-400 hover:text-rose-600 disabled:opacity-30 cursor-pointer"
                          title="Remove item row"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                    <div>
                      <input
                        type="text"
                        value={r.remark ?? ''}
                        onChange={(e) => {
                          const next = [...editItemRows];
                          next[i].remark = e.target.value;
                          setEditItemRows(next);
                        }}
                        placeholder="Item Remark / Pole No. / Serial (Optional)"
                        className="w-full px-2.5 py-1 border border-slate-200 rounded bg-slate-50/70 focus:bg-white text-xs text-slate-800 placeholder:text-slate-400 focus:outline-none focus:ring-1 focus:ring-teal-500"
                      />
                    </div>
                  </div>
                ))}
              </div>

              {/* Edit Reason */}
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Reason for Edit / Audit Note (Optional)
                </label>
                <input
                  type="text"
                  value={editReason}
                  onChange={(e) => setEditReason(e.target.value)}
                  placeholder="e.g. Updated actual pole span length after field inspection"
                  className="w-full px-3 py-1.5 border border-slate-300 rounded-lg text-xs"
                />
              </div>

              {/* Existing Edit History Log */}
              {editingVoucher.editHistory && editingVoucher.editHistory.length > 0 && (
                <div className="border border-amber-200 bg-amber-50/60 rounded-xl p-3 space-y-2">
                  <div className="text-xs font-extrabold text-amber-950 uppercase tracking-wider">
                    Previous Edit Log ({editingVoucher.editHistory.length})
                  </div>
                  <div className="space-y-1.5 max-h-36 overflow-y-auto pr-1">
                    {editingVoucher.editHistory.map((log) => (
                      <div key={log.id} className="bg-white border border-amber-200/80 rounded-lg p-2 text-[11px] space-y-0.5">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-extrabold text-slate-900">
                            {log.editedBy} {log.editedByRole ? `(${log.editedByRole})` : ''}
                          </span>
                          <span className="font-mono text-[10px] text-slate-500">
                            {formatDateTime(log.editedAt)}
                          </span>
                        </div>
                        {log.editReason && (
                          <div className="text-amber-800 font-semibold italic">
                            Reason: {log.editReason}
                          </div>
                        )}
                        <ul className="list-disc list-inside text-slate-700">
                          {log.changesSummary.map((chg, idx) => (
                            <li key={idx}>{chg}</li>
                          ))}
                        </ul>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <div className="flex justify-end gap-2 pt-3 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setEditingVoucher(null)}
                  className="px-4 py-2 border border-slate-300 rounded-lg text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-emerald-700 hover:bg-emerald-800 text-white rounded-lg text-xs font-bold cursor-pointer"
                >
                  Save Changes &amp; Log Edit
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* FULL REPORT FOR THIS SITE (PROJECT) MODAL */}
      {fullSiteReportProjectId && fullSiteReportData && (
        <div className="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-xs flex items-center justify-center p-2 sm:p-4 overflow-y-auto">
          <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 max-w-7xl w-full max-h-[94vh] flex flex-col overflow-hidden">
            {/* Modal Top Bar */}
            <div className="bg-gradient-to-r from-slate-900 via-teal-950 to-slate-900 text-white px-5 py-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3 border-b border-teal-800">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="px-2.5 py-0.5 rounded-full bg-emerald-500/20 border border-emerald-400/30 text-emerald-300 text-[11px] font-black uppercase tracking-wider">
                    Full Report for This Site (Project)
                  </span>
                  <span className="font-mono text-xs text-teal-300 font-bold">
                    [{fullSiteReportData.project.projectId}]
                  </span>
                  {fullSiteReportData.isMainUmbrella && (
                    <span className="px-2 py-0.5 rounded bg-purple-500/20 border border-purple-400/30 text-purple-200 text-[11px] font-bold">
                      Includes Main + {fullSiteReportData.childSubsCount} Sub-Project(s)
                    </span>
                  )}
                </div>
                <h2 className="text-lg sm:text-xl font-black tracking-tight mt-1">
                  {fullSiteReportData.project.projectName} — Multi-Team Usage &amp; Wastage Report
                </h2>
                <p className="text-[13px] text-teal-200/90 mt-0.5">
                  Site Branch: <strong>{fullSiteReportData.branchName}</strong> · Section:{' '}
                  <strong>{fullSiteReportData.project.projectTypeName || 'General'}</strong> · Customer/Principal:{' '}
                  <strong>{fullSiteReportData.project.customerName || '—'}</strong>
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {/* Switch Project inside Report */}
                <select
                  value={fullSiteReportData.project.id}
                  onChange={(e) => setFullSiteReportProjectId(e.target.value)}
                  className="px-2.5 py-1.5 rounded-lg bg-slate-800 border border-teal-600 text-white text-xs font-bold focus:outline-none max-w-[230px]"
                >
                  {activeProjects.map((p) => (
                    <option key={p.id} value={p.id}>
                      [{p.projectId}] {p.projectName}
                    </option>
                  ))}
                </select>

                {/* Export CSV Button */}
                <button
                  type="button"
                  onClick={() => {
                    const csvRows: Record<string, unknown>[] = [];
                    fullSiteReportData.teamsBreakdown.forEach((teamGrp) => {
                      teamGrp.voucherLines.forEach((line) => {
                        csvRows.push({
                          'Report Section': `TEAM DETAIL: ${teamGrp.teamName}`,
                          'Project Code': fullSiteReportData.project.projectId,
                          'Project Name': fullSiteReportData.project.projectName,
                          'Site Branch': fullSiteReportData.branchName,
                          'Team Name': teamGrp.teamName,
                          'Team Leader / Supervisor': line.supervisor,
                          'Voucher #': line.voucherNumber,
                          'Date': line.date,
                          'Scope / Sub-Project': line.subProjectName,
                          'Item Code': line.itemCode,
                          'Item Description': line.itemName,
                          'Unit': line.unit,
                          'Installed Qty': line.installedQty,
                          'Wastage Qty': line.wastageQty,
                          'Total Consumed (Installed + Wastage)': line.totalConsumedQty,
                          'Item Remark / Pole No.': line.remark || '',
                          'Unit Cost': formatCurrency(Number(line.unitCost || 0), config.currencySymbol || '$'),
                          'Total Cost': formatCurrency(Number(line.lineCost || 0), config.currencySymbol || '$'),
                        });
                      });
                      csvRows.push({
                        'Report Section': `>>> TEAM TOTAL VALUE: ${teamGrp.teamName} <<<`,
                        'Project Code': fullSiteReportData.project.projectId,
                        'Project Name': fullSiteReportData.project.projectName,
                        'Site Branch': fullSiteReportData.branchName,
                        'Team Name': teamGrp.teamName,
                        'Team Leader / Supervisor': teamGrp.leaderName,
                        'Voucher #': `${teamGrp.vouchersCount} Voucher(s)`,
                        'Date': 'SUBTOTAL',
                        'Scope / Sub-Project': `${teamGrp.materialsSummary.length} Item(s)`,
                        'Item Code': 'TEAM-VALUE',
                        'Item Description': `Total Material Value for ${teamGrp.teamName}`,
                        'Unit': '—',
                        'Installed Qty': '',
                        'Wastage Qty': '',
                        'Total Consumed (Installed + Wastage)': '',
                        'Item Remark / Pole No.': '',
                        'Unit Cost': '',
                        'Total Cost': formatCurrency(Number(teamGrp.teamTotalCost || 0), config.currencySymbol || '$'),
                      });
                    });

                    fullSiteReportData.consolidatedMaterials.forEach((mat) => {
                      csvRows.push({
                        'Report Section': 'ALL TEAMS MATERIAL SUMMARY',
                        'Project Code': fullSiteReportData.project.projectId,
                        'Project Name': fullSiteReportData.project.projectName,
                        'Site Branch': fullSiteReportData.branchName,
                        'Team Name': mat.teamsQtyBreakdown
                          .map((tb) =>
                            tb.wastageQty > 0
                              ? `${tb.teamName} (Inst: ${tb.installedQty} + Wast: ${tb.wastageQty} = ${tb.totalConsumedQty} ${mat.unit})`
                              : `${tb.teamName} (Inst: ${tb.installedQty} ${mat.unit})`
                          )
                          .join(' | '),
                        'Team Leader / Supervisor': 'All Teams Combined',
                        'Voucher #': 'CONSOLIDATED',
                        'Date': '—',
                        'Scope / Sub-Project': 'Full Site / Project',
                        'Item Code': mat.itemCode,
                        'Item Description': mat.itemName,
                        'Unit': mat.unit,
                        'Installed Qty': mat.installedQty,
                        'Wastage Qty': mat.wastageQty,
                        'Total Consumed (Installed + Wastage)': mat.totalConsumedQty,
                        'Item Remark / Pole No.': '',
                        'Unit Cost': formatCurrency(Number(mat.unitCost || 0), config.currencySymbol || '$'),
                        'Total Cost': formatCurrency(Number(mat.totalCost || 0), config.currencySymbol || '$'),
                      });
                    });

                    csvRows.push({
                      'Report Section': '=== FULL SITE (PROJECT) GRAND TOTAL VALUE ===',
                      'Project Code': fullSiteReportData.project.projectId,
                      'Project Name': fullSiteReportData.project.projectName,
                      'Site Branch': fullSiteReportData.branchName,
                      'Team Name': `${fullSiteReportData.teamsBreakdown.length} Team(s)`,
                      'Team Leader / Supervisor': 'GRAND TOTAL VALUE',
                      'Voucher #': `${fullSiteReportData.vouchersCount} Voucher(s)`,
                      'Date': getCountryTodayIsoDate(),
                      'Scope / Sub-Project': `${fullSiteReportData.consolidatedMaterials.length} Distinct Item(s)`,
                      'Item Code': 'GRAND-TOTAL-VALUE',
                      'Item Description': 'Combined Material Value (All Teams)',
                      'Unit': '—',
                      'Installed Qty': '',
                      'Wastage Qty': '',
                      'Total Consumed (Installed + Wastage)': '',
                      'Item Remark / Pole No.': '',
                      'Unit Cost': '',
                      'Total Cost': formatCurrency(Number(fullSiteReportData.grandTotalCost || 0), config.currencySymbol || '$'),
                    });

                    exportToCsv(
                      `Full_Site_Report_${fullSiteReportData.project.projectId}`,
                      csvRows
                    );
                  }}
                  className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer shadow-xs"
                >
                  <FileSpreadsheet className="w-3.5 h-3.5" />
                  <span>Export Excel / CSV</span>
                </button>

                <label
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-bold cursor-pointer select-none transition-colors ${
                    offDigitalSignature
                      ? 'bg-rose-500/20 border-rose-400 text-rose-200'
                      : 'bg-slate-800 hover:bg-slate-700 border-slate-600 text-slate-200'
                  }`}
                  title="Hide digital signatures and leave blank space for manual hand signing"
                >
                  <input
                    type="checkbox"
                    checked={offDigitalSignature}
                    onChange={(e) => setOffDigitalSignature(e.target.checked)}
                    className="rounded border-slate-500 text-rose-500 focus:ring-rose-500"
                  />
                  <PenTool className="w-3.5 h-3.5 shrink-0" />
                  <span>Off Digital Signature</span>
                </label>

                {/* Print Report Button */}
                <button
                  type="button"
                  disabled={isPrintingFullReport}
                  onClick={async () => {
                    setIsPrintingFullReport(true);
                    setFullReportPrintNotice('Opening isolated A4 report print preview...');
                    const docTitle = `Full_Site_Report_${fullSiteReportData.project.projectId}`;
                    try {
                      await printHtmlElement('full-site-report-printable-area', docTitle);
                      setFullReportPrintNotice('✓ Isolated A4 Site Report print dialog opened!');
                    } catch {
                      try {
                        await downloadElementAsPdf('full-site-report-printable-area', docTitle);
                        setFullReportPrintNotice('✓ Full Site Report A4 PDF downloaded successfully!');
                      } catch (err) {
                        console.error('Report print/PDF error:', err);
                      }
                    } finally {
                      if (printDoneTimerRef.current !== null) window.clearTimeout(printDoneTimerRef.current);
                      if (printNoticeTimerRef.current !== null) window.clearTimeout(printNoticeTimerRef.current);
                      printDoneTimerRef.current = window.setTimeout(() => {
                        printDoneTimerRef.current = null;
                        setIsPrintingFullReport(false);
                        printNoticeTimerRef.current = window.setTimeout(() => {
                          printNoticeTimerRef.current = null;
                          setFullReportPrintNotice(null);
                        }, 3500);
                      }, 700);
                    }
                  }}
                  className="px-3 py-1.5 rounded-lg bg-white hover:bg-slate-100 disabled:opacity-60 text-slate-900 text-xs font-extrabold flex items-center gap-1.5 cursor-pointer shadow-xs"
                >
                  <Printer className="w-3.5 h-3.5 text-teal-700" />
                  <span>{isPrintingFullReport ? 'Preparing Print...' : 'Print Report'}</span>
                </button>

                {/* Save PDF Button */}
                <button
                  type="button"
                  disabled={isPrintingFullReport}
                  onClick={async () => {
                    setIsPrintingFullReport(true);
                    setFullReportPrintNotice('Generating high-resolution A4 PDF...');
                    const docTitle = `Full_Site_Report_${fullSiteReportData.project.projectId}`;
                    try {
                      const ok = await downloadElementAsPdf('full-site-report-printable-area', docTitle);
                      setFullReportPrintNotice(
                        ok
                          ? '✓ Full Site Report A4 PDF downloaded successfully!'
                          : 'PDF download encountered an issue. Please use Print Report -> Save as PDF.'
                      );
                    } catch (err) {
                      console.error('Report PDF download error:', err);
                      setFullReportPrintNotice('PDF download encountered an issue. Please use Print Report.');
                    } finally {
                      if (printDoneTimerRef.current !== null) window.clearTimeout(printDoneTimerRef.current);
                      if (printNoticeTimerRef.current !== null) window.clearTimeout(printNoticeTimerRef.current);
                      printDoneTimerRef.current = window.setTimeout(() => {
                        printDoneTimerRef.current = null;
                        setIsPrintingFullReport(false);
                        printNoticeTimerRef.current = window.setTimeout(() => {
                          printNoticeTimerRef.current = null;
                          setFullReportPrintNotice(null);
                        }, 3500);
                      }, 700);
                    }
                  }}
                  className="px-3 py-1.5 rounded-lg bg-teal-600 hover:bg-teal-500 disabled:opacity-60 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer shadow-xs"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Save PDF</span>
                </button>

                <button
                  type="button"
                  onClick={() => setFullSiteReportProjectId(null)}
                  className="p-1.5 rounded-lg bg-slate-800 hover:bg-rose-600 text-slate-300 hover:text-white transition cursor-pointer"
                  title="Close Report"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {fullReportPrintNotice && (
              <div className="no-print bg-emerald-950 text-emerald-200 px-5 py-2 text-xs font-bold border-b border-emerald-800 flex items-center justify-between">
                <span>{fullReportPrintNotice}</span>
              </div>
            )}

            {/* Report Body */}
            <div
              id="full-site-report-printable-area"
              className="printable-voucher-sheet p-4 sm:p-6 overflow-y-auto space-y-6 bg-white flex-1"
            >
              {/* Official Document Header (Included in Print / PDF) */}
              <div className="border-b-2 border-slate-900 pb-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <div className="text-xs font-black uppercase tracking-widest text-teal-700">
                    {config.companyName || 'APEX STOCK ENTERPRISE'} — OFFICIAL PROJECT CONSUMPTION &amp; WASTAGE REPORT
                  </div>
                  <h1 className="text-lg sm:text-xl font-black text-slate-950 mt-0.5">
                    FULL REPORT FOR THIS SITE (PROJECT): [{fullSiteReportData.project.projectId}] {fullSiteReportData.project.projectName}
                  </h1>
                  <div className="text-[13px] text-slate-700 mt-1 flex flex-wrap items-center gap-x-4 gap-y-1">
                    <span>
                      Site Branch: <strong>{fullSiteReportData.branchName}</strong>
                    </span>
                    <span>
                      Section: <strong>{fullSiteReportData.project.projectTypeName || 'General'}</strong>
                    </span>
                    <span>
                      Customer / Client: <strong>{fullSiteReportData.project.customerName || '—'}</strong>
                    </span>
                    {fullSiteReportData.isMainUmbrella && (
                      <span className="font-bold text-purple-800">
                        Scope: Main Project + {fullSiteReportData.childSubsCount} Sub-Project(s)
                      </span>
                    )}
                  </div>
                </div>
                <div className="text-left sm:text-right text-xs font-mono text-slate-600 shrink-0">
                  <div className="font-bold text-slate-900">Report Date: {getCountryTodayIsoDate()}</div>
                  <div>Teams Count: {fullSiteReportData.teamsBreakdown.length} Team(s)</div>
                  <div>Usage Vouchers: {fullSiteReportData.vouchersCount} Slip(s)</div>
                </div>
              </div>
              {/* Top KPI Summary Row */}
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                <div className="bg-white border border-slate-200 rounded-xl p-3.5 shadow-2xs">
                  <div className="text-[11px] font-bold uppercase text-slate-500">Teams Involved</div>
                  <div className="text-xl font-black text-slate-900 font-mono mt-0.5">
                    {fullSiteReportData.teamsBreakdown.length}
                  </div>
                  <div className="text-[11px] text-slate-500">Separate Team Breakdowns</div>
                </div>

                <div className="bg-white border border-slate-200 rounded-xl p-3.5 shadow-2xs">
                  <div className="text-[11px] font-bold uppercase text-slate-500">Total Vouchers</div>
                  <div className="text-xl font-black text-teal-700 font-mono mt-0.5">
                    {fullSiteReportData.vouchersCount}
                  </div>
                  <div className="text-[11px] text-slate-500">Logged Usage Slips</div>
                </div>

                <div className="bg-white border border-indigo-200 rounded-xl p-3.5 shadow-2xs">
                  <div className="text-[11px] font-bold uppercase text-indigo-800">Distinct Materials</div>
                  <div className="text-xl font-black text-indigo-900 font-mono mt-0.5">
                    {fullSiteReportData.consolidatedMaterials.length}
                  </div>
                  <div className="text-[11px] text-indigo-700">Combined Item Lines Across All Teams</div>
                </div>

                <div className="bg-emerald-50/70 border border-emerald-200 rounded-xl p-3.5 shadow-2xs">
                  <div className="text-[11px] font-bold uppercase text-emerald-800">Full Material Value</div>
                  <div className="text-lg font-black text-emerald-900 font-mono mt-0.5">
                    {config.currencySymbol || 'Rs.'} {formatNumber(fullSiteReportData.grandTotalCost)}
                  </div>
                  <div className="text-[11px] text-emerald-700">Combined Project Cost</div>
                </div>
              </div>

              {fullSiteReportData.teamsBreakdown.length === 0 ? (
                <div className="bg-white border border-slate-200 rounded-2xl p-10 text-center text-slate-500 text-sm">
                  No material usage vouchers have been logged for this project yet.
                </div>
              ) : (
                <>
                  {/* SECTION 1: TEAM-BY-TEAM SEPARATE BREAKDOWN & TEAM TOTALS */}
                  <div className="space-y-5">
                    <div className="flex items-center justify-between border-b border-slate-200 pb-2">
                      <div>
                        <h3 className="text-sm font-black uppercase tracking-wider text-slate-900 flex items-center gap-2">
                          <Users2 className="w-4 h-4 text-teal-700" />
                          <span>
                            Part 1: Team-by-Team Material Usage &amp; Individual Team Totals ({fullSiteReportData.teamsBreakdown.length} Teams)
                          </span>
                        </h3>
                        <p className="text-xs text-slate-500">
                          Each team&apos;s material usage is shown separately below along with that specific team&apos;s subtotal (Installed, Wastage, and Total Consumed).
                        </p>
                      </div>
                    </div>

                    {fullSiteReportData.teamsBreakdown.map((teamGrp, tIdx) => (
                      <div
                        key={teamGrp.teamId}
                        className="bg-white border-2 border-slate-200 rounded-2xl overflow-hidden shadow-xs"
                      >
                        {/* Team Card Header */}
                        <div className="bg-slate-900 text-white px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                          <div className="flex items-center gap-2.5">
                            <span className="w-7 h-7 rounded-lg bg-teal-500/20 border border-teal-400/40 text-teal-300 flex items-center justify-center font-mono font-black text-xs">
                              T{tIdx + 1}
                            </span>
                            <div>
                              <div className="font-black text-sm text-white flex items-center gap-2">
                                <span>{teamGrp.teamName}</span>
                                <span className="text-[11px] font-normal text-slate-300">
                                  (Leader: <strong>{teamGrp.leaderName}</strong> · Site: {teamGrp.siteName})
                                </span>
                              </div>
                              <div className="text-[11px] text-teal-300">
                                {teamGrp.vouchersCount} Usage Voucher(s) · {teamGrp.materialsSummary.length} Distinct Material(s)
                              </div>
                            </div>
                          </div>

                          {/* Team Header Quick Info */}
                          <div className="flex flex-wrap items-center gap-2 text-xs font-mono">
                            <span className="px-2.5 py-1 rounded-lg bg-teal-950 border border-teal-700 text-teal-200 font-bold">
                              {teamGrp.materialsSummary.length} Item(s)
                            </span>
                            <span className="px-2.5 py-1 rounded-lg bg-emerald-500 text-slate-950 font-black">
                              Value: {config.currencySymbol || 'Rs.'} {formatNumber(teamGrp.teamTotalCost)}
                            </span>
                          </div>
                        </div>

                        <div className="p-4 space-y-4">
                          {/* Team Itemized Summary Table (Team Total per Material) */}
                          <div>
                            <div className="text-xs font-extrabold uppercase tracking-wider text-teal-800 mb-2">
                              {teamGrp.teamName} — Material Summary &amp; Team Subtotal
                            </div>
                            <div className="overflow-x-auto border border-slate-200 rounded-xl">
                              <table className="w-full text-left text-sm">
                                <thead className="bg-slate-100 text-slate-700 text-xs font-extrabold uppercase border-b border-slate-200">
                                  <tr>
                                    <th className="py-2.5 px-3 whitespace-nowrap">#</th>
                                    <th className="py-2.5 px-3 whitespace-nowrap">Item Code</th>
                                    <th className="py-2.5 px-3">Material Description</th>
                                    <th className="py-2.5 px-3 text-center whitespace-nowrap">Unit</th>
                                    <th className="py-2.5 px-3 text-right whitespace-nowrap text-teal-800">Team Installed Qty</th>
                                    <th className="py-2.5 px-3 text-right whitespace-nowrap text-amber-800">Team Wastage Qty</th>
                                    <th className="py-2.5 px-3 text-right whitespace-nowrap text-indigo-900">Team Total Consumed</th>
                                    <th className="py-2.5 px-3 text-right whitespace-nowrap">Total Value</th>
                                  </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-100">
                                  {teamGrp.materialsSummary.map((m, mIdx) => (
                                    <tr key={m.itemId} className="hover:bg-slate-50">
                                      <td className="py-2.5 px-3 font-mono text-slate-400 whitespace-nowrap">{mIdx + 1}</td>
                                      <td className="py-2.5 px-3 font-mono font-bold text-slate-900 whitespace-nowrap">{m.itemCode}</td>
                                      <td className="py-2.5 px-3 font-bold text-slate-800">{m.itemName}</td>
                                      <td className="py-2.5 px-3 text-center font-mono text-slate-600 whitespace-nowrap">{m.unit}</td>
                                      <td className="py-2.5 px-3 text-right font-mono font-bold text-teal-700 text-[15px] tabular-nums whitespace-nowrap">
                                        {formatNumber(m.installedQty)}
                                      </td>
                                      <td className="py-2.5 px-3 text-right font-mono font-bold text-amber-700 text-[15px] tabular-nums whitespace-nowrap">
                                        {formatNumber(m.wastageQty)}
                                      </td>
                                      <td className="py-2.5 px-3 text-right font-mono font-black text-indigo-900 bg-indigo-50/40 text-[15px] tabular-nums whitespace-nowrap">
                                        {formatNumber(m.totalConsumedQty)}
                                      </td>
                                      <td className="py-2.5 px-3 text-right font-mono font-bold text-slate-800 text-[15px] tabular-nums whitespace-nowrap">
                                        {config.currencySymbol || 'Rs.'} {formatNumber(m.totalCost)}
                                      </td>
                                    </tr>
                                  ))}
                                </tbody>
                                <tfoot className="bg-slate-900 text-white font-bold border-t-2 border-slate-800">
                                  <tr>
                                    <td colSpan={7} className="py-3 px-3 text-right uppercase tracking-wider text-xs text-teal-300">
                                      Total Material Value for {teamGrp.teamName} ({teamGrp.materialsSummary.length} Distinct Item{teamGrp.materialsSummary.length === 1 ? '' : 's'}):
                                    </td>
                                    <td className="py-3 px-3 text-right font-mono font-black text-emerald-300 text-[15px] whitespace-nowrap">
                                      {config.currencySymbol || 'Rs.'} {formatNumber(teamGrp.teamTotalCost)}
                                    </td>
                                  </tr>
                                </tfoot>
                              </table>
                            </div>
                          </div>

                          {/* Voucher-by-Voucher Detailed Log for this Team */}
                          <details className="group border border-slate-200 rounded-xl bg-slate-50/60">
                            <summary className="px-3.5 py-2.5 text-[13px] font-bold text-slate-700 cursor-pointer flex items-center justify-between">
                              <span>
                                View Voucher-by-Voucher Log for {teamGrp.teamName} ({teamGrp.voucherLines.length} item entries)
                              </span>
                              <span className="text-xs text-teal-700 group-open:rotate-180 transition-transform">▼</span>
                            </summary>
                            <div className="p-3 pt-0 overflow-x-auto">
                              <table className="w-full text-left text-sm bg-white border border-slate-200 rounded-lg">
                                <thead className="bg-slate-100 text-slate-600 text-xs font-extrabold uppercase border-b border-slate-200">
                                  <tr>
                                    <th className="py-2 px-2.5 whitespace-nowrap">Date</th>
                                    <th className="py-2 px-2.5 whitespace-nowrap">Voucher #</th>
                                    <th className="py-2 px-2.5">Scope / Sub-Project</th>
                                    <th className="py-2 px-2.5">Item</th>
                                    <th className="py-2 px-2.5">Remark / Pole No.</th>
                                    <th className="py-2 px-2.5 text-right whitespace-nowrap">Installed</th>
                                    <th className="py-2 px-2.5 text-right whitespace-nowrap">Wastage</th>
                                    <th className="py-2 px-2.5 text-right whitespace-nowrap">Total</th>
                                  </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-100">
                                  {teamGrp.voucherLines.map((vl, vIdx) => (
                                    <tr key={`${vl.voucherId}-${vl.itemId}-${vIdx}`}>
                                      <td className="py-2 px-2.5 font-mono text-slate-600 text-[13px] whitespace-nowrap">{vl.date}</td>
                                      <td className="py-2 px-2.5 font-mono font-bold text-teal-700 text-[13px] whitespace-nowrap">{vl.voucherNumber}</td>
                                      <td className="py-2 px-2.5 text-slate-700 text-[13px]">{vl.subProjectName}</td>
                                      <td className="py-2 px-2.5 font-semibold text-slate-900 text-[13px]">
                                        [{vl.itemCode}] {vl.itemName} ({vl.unit})
                                      </td>
                                      <td className="py-2 px-2.5 text-[13px] text-slate-700">
                                        {vl.remark || '—'}
                                      </td>
                                      <td className="py-2 px-2.5 text-right font-mono font-bold text-teal-700 tabular-nums whitespace-nowrap">
                                        {formatNumber(vl.installedQty)}
                                      </td>
                                      <td className="py-2 px-2.5 text-right font-mono font-bold text-amber-700 tabular-nums whitespace-nowrap">
                                        {formatNumber(vl.wastageQty)}
                                      </td>
                                      <td className="py-2 px-2.5 text-right font-mono font-black text-slate-900 tabular-nums whitespace-nowrap">
                                        {formatNumber(vl.totalConsumedQty)}
                                      </td>
                                    </tr>
                                  ))}
                                </tbody>
                              </table>
                            </div>
                          </details>
                        </div>
                      </div>
                    ))}
                  </div>

                  {/* SECTION 2: FULL SITE (PROJECT) CONSOLIDATED GRAND TOTAL TABLE */}
                  <div className="bg-white border-2 border-emerald-600 rounded-2xl overflow-hidden shadow-md">
                    <div className="bg-gradient-to-r from-emerald-900 via-teal-900 to-slate-900 text-white px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                      <div>
                        <h3 className="text-sm font-black uppercase tracking-wider text-emerald-300 flex items-center gap-2">
                          <Layers className="w-4 h-4 text-emerald-400" />
                          <span>
                            Part 2: Full Site (Project) Consolidated Grand Total — All Teams Combined
                          </span>
                        </h3>
                        <p className="text-xs text-teal-100 mt-0.5">
                          Combined material consumption and wastage across all {fullSiteReportData.teamsBreakdown.length} team(s) for{' '}
                          <strong>{fullSiteReportData.project.projectName}</strong>.
                        </p>
                      </div>
                      <span className="px-3 py-1 rounded-lg bg-emerald-500 text-slate-950 font-mono font-black text-xs">
                        {fullSiteReportData.consolidatedMaterials.length} Distinct Item(s) · {fullSiteReportData.teamsBreakdown.length} Team(s)
                      </span>
                    </div>

                    <div className="p-4 overflow-x-auto">
                      <table className="w-full text-left text-sm">
                        <thead className="bg-slate-100 text-slate-800 text-xs font-extrabold uppercase border-b-2 border-slate-300">
                          <tr>
                            <th className="py-3 px-3 whitespace-nowrap">#</th>
                            <th className="py-3 px-3 whitespace-nowrap">Item Code</th>
                            <th className="py-3 px-3">Material Description</th>
                            <th className="py-3 px-3">Teams Used Breakdown (Installed / Wastage)</th>
                            <th className="py-3 px-3 text-center whitespace-nowrap">Unit</th>
                            <th className="py-3 px-3 text-right whitespace-nowrap text-teal-800">Full Installed Qty</th>
                            <th className="py-3 px-3 text-right whitespace-nowrap text-amber-800">Full Wastage Qty</th>
                            <th className="py-3 px-3 text-right whitespace-nowrap text-indigo-950">Full Total Consumed</th>
                            <th className="py-3 px-3 text-right whitespace-nowrap">Full Total Value</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-200">
                          {fullSiteReportData.consolidatedMaterials.map((mat, idx) => (
                            <tr key={mat.itemId} className="hover:bg-emerald-50/30">
                              <td className="py-3 px-3 font-mono text-slate-400 whitespace-nowrap">{idx + 1}</td>
                              <td className="py-3 px-3 font-mono font-bold text-slate-900 whitespace-nowrap">{mat.itemCode}</td>
                              <td className="py-3 px-3 font-bold text-slate-900 text-sm">{mat.itemName}</td>
                              <td className="py-3 px-3">
                                <div className="space-y-1.5 min-w-[310px]">
                                  {mat.teamsQtyBreakdown.map((tb) => (
                                    <div
                                      key={tb.teamName}
                                      className="grid grid-cols-[minmax(120px,1fr)_auto] items-center gap-3 px-3 py-1.5 rounded-lg bg-slate-50 border border-slate-200/90"
                                    >
                                      <span className="font-extrabold text-slate-900 text-[13px] truncate">
                                        {tb.teamName}
                                      </span>
                                      <div className="font-mono text-[13px] tabular-nums whitespace-nowrap flex items-center justify-end gap-2">
                                        <span className="font-bold text-teal-700">
                                          Inst: {formatNumber(tb.installedQty)}
                                        </span>
                                        {tb.wastageQty > 0 && (
                                          <>
                                            <span className="text-slate-400">+</span>
                                            <span className="font-bold text-amber-700">
                                              Wast: {formatNumber(tb.wastageQty)}
                                            </span>
                                          </>
                                        )}
                                        <span className="text-slate-400">=</span>
                                        <span className="font-black text-indigo-950 bg-indigo-50 border border-indigo-200/80 px-2 py-0.5 rounded min-w-[68px] text-right">
                                          {formatNumber(tb.totalConsumedQty)} {mat.unit}
                                        </span>
                                      </div>
                                    </div>
                                  ))}
                                </div>
                              </td>
                              <td className="py-3 px-3 text-center font-mono font-semibold text-slate-600 whitespace-nowrap">{mat.unit}</td>
                              <td className="py-3 px-3 text-right font-mono font-bold text-teal-800 text-[15px] tabular-nums whitespace-nowrap">
                                {formatNumber(mat.installedQty)}
                              </td>
                              <td className="py-3 px-3 text-right font-mono font-bold text-amber-700 text-[15px] tabular-nums whitespace-nowrap">
                                {formatNumber(mat.wastageQty)}
                              </td>
                              <td className="py-3 px-3 text-right font-mono font-black text-indigo-950 bg-indigo-50/60 text-base tabular-nums whitespace-nowrap">
                                {formatNumber(mat.totalConsumedQty)}
                              </td>
                              <td className="py-3 px-3 text-right font-mono font-bold text-slate-900 text-[15px] tabular-nums whitespace-nowrap">
                                {config.currencySymbol || 'Rs.'} {formatNumber(mat.totalCost)}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                        <tfoot className="bg-emerald-950 text-white font-black border-t-2 border-emerald-700 text-sm">
                          <tr>
                            <td colSpan={8} className="py-3.5 px-3 text-right uppercase tracking-wider text-xs text-emerald-300">
                              FULL SITE (PROJECT) GRAND TOTAL VALUE ({fullSiteReportData.consolidatedMaterials.length} DISTINCT ITEM{fullSiteReportData.consolidatedMaterials.length === 1 ? '' : 'S'} ACROSS {fullSiteReportData.teamsBreakdown.length} TEAM{fullSiteReportData.teamsBreakdown.length === 1 ? '' : 'S'}):
                            </td>
                            <td className="py-3.5 px-3 text-right font-mono text-emerald-300 text-base whitespace-nowrap">
                              {config.currencySymbol || 'Rs.'} {formatNumber(fullSiteReportData.grandTotalCost)}
                            </td>
                          </tr>
                        </tfoot>
                      </table>
                    </div>
                  </div>

                  {/* Official Sign-Off Footer for Printed / Saved PDF Report */}
                  {(() => {
                    const reportSiteSupName = sites.find(
                      (s) =>
                        s.id === fullSiteReportData.project.siteId ||
                        s.name === fullSiteReportData.branchName
                    )?.supervisorName;
                    const prepSigner = resolveSignerInfo(
                      digitalSignatures,
                      activeTemplate?.preparedBy || currentUser?.fullName,
                      'prepared',
                      offDigitalSignature,
                      currentUser?.fullName
                    );
                    const revSigner = resolveSignerInfo(
                      digitalSignatures,
                      activeTemplate?.reviewedBy || reportSiteSupName || currentUser?.fullName,
                      'reviewed',
                      offDigitalSignature,
                      reportSiteSupName || currentUser?.fullName
                    );
                    const apprSigner = resolveSignerInfo(
                      digitalSignatures,
                      activeTemplate?.approvedBy || currentUser?.fullName,
                      'approved',
                      offDigitalSignature,
                      currentUser?.fullName
                    );
                    return (
                      <div className="print-keep-together avoid-break break-inside-avoid pt-5 mt-5 border-t-2 border-slate-300">
                        <div className="grid grid-cols-3 gap-6 text-[13px] text-slate-800">
                          <div className="text-center">
                            {prepSigner.signature ? (
                              <div className="h-14 flex items-end justify-center pb-1 border-b border-slate-400 mb-1.5">
                                <img
                                  src={prepSigner.signature.signatureDataUrl}
                                  alt="Prepared Digital Signature"
                                  className="max-h-12 max-w-[150px] object-contain mix-blend-multiply"
                                />
                              </div>
                            ) : (
                              <div className="h-16 flex flex-col justify-end border-b border-dashed border-slate-400 mb-1.5 pb-1">
                                <span className="text-[11px] text-slate-400 italic">Hand Signature &amp; Date</span>
                              </div>
                            )}
                            {prepSigner.displayName && (
                              <div className="font-extrabold text-slate-950 text-[13px]">{prepSigner.displayName}</div>
                            )}
                            <div className="font-bold text-slate-800 text-xs">Prepared By</div>
                            <div className="text-[11px] text-slate-500">Site Storekeeper / Supervisor</div>
                          </div>
                          <div className="text-center">
                            {revSigner.signature ? (
                              <div className="h-14 flex items-end justify-center pb-1 border-b border-slate-400 mb-1.5">
                                <img
                                  src={revSigner.signature.signatureDataUrl}
                                  alt="Verified Digital Signature"
                                  className="max-h-12 max-w-[150px] object-contain mix-blend-multiply"
                                />
                              </div>
                            ) : (
                              <div className="h-16 flex flex-col justify-end border-b border-dashed border-slate-400 mb-1.5 pb-1">
                                <span className="text-[11px] text-slate-400 italic">Hand Signature &amp; Date</span>
                              </div>
                            )}
                            {revSigner.displayName && (
                              <div className="font-extrabold text-slate-950 text-[13px]">{revSigner.displayName}</div>
                            )}
                            <div className="font-bold text-slate-800 text-xs">Checked &amp; Verified By</div>
                            <div className="text-[11px] text-slate-500">Project Engineer / Branch Manager</div>
                          </div>
                          <div className="text-center">
                            {apprSigner.signature ? (
                              <div className="h-14 flex items-end justify-center pb-1 border-b border-slate-400 mb-1.5">
                                <img
                                  src={apprSigner.signature.signatureDataUrl}
                                  alt="Approved Digital Signature"
                                  className="max-h-12 max-w-[150px] object-contain mix-blend-multiply"
                                />
                              </div>
                            ) : (
                              <div className="h-16 flex flex-col justify-end border-b border-dashed border-slate-400 mb-1.5 pb-1">
                                <span className="text-[11px] text-slate-400 italic">Hand Signature &amp; Stamp</span>
                              </div>
                            )}
                            {apprSigner.displayName && (
                              <div className="font-extrabold text-slate-950 text-[13px]">{apprSigner.displayName}</div>
                            )}
                            <div className="font-bold text-slate-800 text-xs">Approved By</div>
                            <div className="text-[11px] text-slate-500">Central Logistics / Management</div>
                          </div>
                        </div>
                      </div>
                    );
                  })()}
                </>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Printable Voucher Modal */}
      {selectedUsageForPrint && (
        <PrintableDocumentModal
          isOpen={!!selectedUsageForPrint}
          onClose={() => setSelectedUsageForPrint(null)}
          title="PROJECT MATERIAL CONSUMPTION VOUCHER"
          documentNumber={selectedUsageForPrint.usageVoucherNumber}
          documentDate={
            pickBestTimestamp(
              selectedUsageForPrint.date,
              selectedUsageForPrint.createdAt,
              selectedUsageForPrint.usageDate
            ) || selectedUsageForPrint.date
          }
          recipientLabel="Project Office"
          recipientName={selectedUsageForPrint.projectName}
          recipientSubDetails={`Supervisor / Lead: ${selectedUsageForPrint.supervisorOrLeader || selectedUsageForPrint.supervisorOrLeaderName} | Team: ${selectedUsageForPrint.teamName} | Section: ${selectedUsageForPrint.projectTypeName || 'General'}${selectedUsageForPrint.siteIdentifier ? ` | Site ID: ${selectedUsageForPrint.siteIdentifier}` : ''}${selectedUsageForPrint.customerPhone ? ` | Tel: ${selectedUsageForPrint.customerPhone}` : ''}`}
          notes={`Work Scope: ${selectedUsageForPrint.workDetails || 'General project construction / installation'}${selectedUsageForPrint.lastEditedBy ? ` | Last Edited by: ${selectedUsageForPrint.lastEditedBy} (${formatDateTime(selectedUsageForPrint.lastEditedAt || '')})` : ''}`}
          items={selectedUsageForPrint.items.map((row) => {
            const itm = items.find((i) => i.id === row.itemId);
            const instQty = Number(row.quantity || 0);
            const wastQty = Number(row.wastageQuantity || 0);
            const qtySummary =
              wastQty > 0
                ? `Installed: ${formatNumber(instQty)} | Wastage: ${formatNumber(wastQty)} (Total: ${formatNumber(instQty + wastQty)})`
                : `Installed: ${formatNumber(instQty)}`;
            const cleanRemark = (row.remark || '').trim();
            return {
              itemCode: itm?.itemCode || 'CODE',
              itemName: itm?.itemName || 'Material Item',
              category: itm?.category || 'Telecom Equipment',
              quantity: instQty + wastQty,
              unit: itm?.unit || 'Nos',
              remarks: cleanRemark ? `${cleanRemark} · ${qtySummary}` : qtySummary,
            };
          })}
        />
      )}

      {/* Barcode Scanner Modal */}
      <BarcodeScannerModal
        isOpen={scannerOpen}
        onClose={() => setScannerOpen(false)}
        mode="select"
        siteId={selectedSiteId}
        title="Scan Barcode to Log Project Material Usage"
        subtitle="Scan via USB Gun or Mobile Camera — adds or increments item in Step 4"
        onSelectItem={(item) => {
          handleBarcodeScannedUsageItem(item);
        }}
      />

      <FocReconciliationClosureModal
        projectId={focReconciliationModalTarget?.projectId || null}
        initialMode={focReconciliationModalTarget?.mode}
        onClose={() => setFocReconciliationModalTarget(null)}
      />
    </div>
  );
};
