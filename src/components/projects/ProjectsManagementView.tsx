import React, { useState, useRef, useMemo, useEffect } from 'react';
import {
  Briefcase,
  Plus,
  Upload,
  Download,
  Search,
  Edit2,
  Trash2,
  CheckCircle2,
  FileSpreadsheet,
  MapPin,
  FileText,
  Building2,
  X,
  Layers,
  Filter,
  Settings,
  Package,
  FolderKanban,
  Users2,
  Info,
  AlertTriangle,
  Phone,
  Hash,
  GitBranch,
  FolderTree,
  Gift,
  CornerDownRight,
  Eye,
  ChevronDown,
  ChevronUp,
  Radio,
  Droplets,
  Zap,
  Sun,
  SlidersHorizontal,
  Hammer,
  LayoutGrid,
  Trees,
  Ruler,
  Wind,
  Camera,
  HardHat,
  ArrowUpRight,
  Printer,
  PenTool,
  ChevronRight,
  ShieldCheck,
  ClipboardCheck,
  Globe,
  Check,
} from 'lucide-react';
import { useStock } from '../../context/StockContext';
import {
  FocReconciliationClosureModal,
  MandatoryFocReconciliationBanner,
  FocReconciliationModalMode,
} from './FocReconciliationClosureModal';
import { exportToCsv } from '../../utils/exportUtils';
import { SplitActionButton } from '../common/SplitActionButton';
import { RibbonButton } from '../common/RibbonButton';
import {
  Project,
  ProjectScope,
  ProjectApprovalStage,
  PROJECT_APPROVAL_STAGES,
  ProjectType,
  ProjectTypeTemplateItem,
  SectionIndustryPreset,
  SectionCustomFieldDef,
  SectionCoreFieldLabels,
  isTelecomNewConnectionSection,
  isUserAllSites,
  getUserAssignedSiteIds,
  isSuperAdmin,
  isCentralOrAllSiteAdmin,
  isReadOnlyViewer,
  userHasSiteAccess,
  ProjectReconciliationStage,
} from '../../types';
import {
  PROJECT_RECONCILIATION_STAGE_OPTIONS,
  getProjectManagerLabel,
  getStageDisplayLabel,
  resolveProjectReconciliationStage,
  computeProjectStageAgeDays,
  isProjectStageOverdue4Days,
  formatExcessResolutionBadge,
} from '../../utils/focReconciliationUtils';
import { FocStageStepper } from '../foc/FocStageStepper';
import { FocExcessResolutionModal } from '../foc/FocExcessResolutionModal';
import { Lock } from 'lucide-react';
import { formatNumber, formatDateTime } from '../../utils/exportUtils';
import { pickBestTimestamp } from '../../utils/countryTimezoneUtils';
import { ConfirmModal } from '../common/ConfirmModal';
import {
  COUNTRY_PHONE_RULES,
  enforceCountryPhoneInput,
  detectActivePhoneCountry,
  analyzeCountryPhone,
  matchCountryByDialPrefix,
} from '../../utils/phoneCountryUtils';
import { PhoneCountryBadge } from '../common/PhoneCountryBadge';
import { resolveHqMapUrl, resolveSiteMapUrl } from '../../utils/googleMapsUtils';
import {
  INDUSTRY_SECTION_PRESETS,
  inferSectionIndustryPreset,
  getEffectiveSectionCoreLabels,
  getEffectiveSectionCustomFields,
} from '../../utils/sectionTemplates';
import { TablePaginationBar, usePagination, DEFAULT_PAGE_SIZE } from '../common/TablePaginationBar';
import { printHtmlElement, downloadElementAsPdf } from '../../utils/printUtils';
import { resolveSignerInfo } from '../../utils/signatureUtils';

interface ProjectsManagementViewProps {
  initialTab?: 'projects' | 'sections';
}

interface SectionPresetCardTheme {
  icon: React.ComponentType<{ className?: string }>;
  topBar: string;
  unselectedCard: string;
  selectedCard: string;
  unselectedIcon: string;
  selectedIcon: string;
  unselectedBadge: string;
  selectedBadge: string;
  unselectedRef: string;
  selectedRef: string;
  unselectedFooter: string;
  selectedFooter: string;
  quickBtn: string;
}

const CORE_UTILITY_PRESET_KEYS: SectionIndustryPreset[] = [
  'telecom_nc',
  'water_project',
  'electric_project',
  'solar_project',
];

const SPECIALTY_TRADE_PRESET_KEYS: SectionIndustryPreset[] = [
  'pantry_joinery',
  'ceiling_installation',
  'landscaping_irrigation',
  'aluminum_glazing',
  'hvac_cooling',
  'cctv_security',
  'civil_road',
];

const SECTION_PRESET_THEMES: Record<SectionIndustryPreset, SectionPresetCardTheme> = {
  telecom_nc: {
    icon: Radio,
    topBar: 'from-emerald-400 via-teal-500 to-emerald-500',
    unselectedCard:
      'bg-gradient-to-r from-emerald-50/95 via-white to-teal-50/75 border-emerald-200/90 hover:border-emerald-400 hover:shadow-md text-slate-900',
    selectedCard:
      'bg-gradient-to-r from-emerald-800 via-emerald-900 to-teal-950 text-white border-emerald-400 shadow-lg ring-2 ring-emerald-400/60',
    unselectedIcon: 'bg-emerald-600 text-white shadow-xs',
    selectedIcon: 'bg-emerald-400/20 text-emerald-200 border border-emerald-300/40',
    unselectedBadge: 'bg-emerald-100 text-emerald-900 border border-emerald-300/80',
    selectedBadge: 'bg-emerald-400/25 text-emerald-100 border border-emerald-300/45',
    unselectedRef: 'text-emerald-800/85',
    selectedRef: 'text-emerald-200/95',
    unselectedFooter: 'text-slate-600',
    selectedFooter: 'text-emerald-100',
    quickBtn: 'bg-emerald-50 hover:bg-emerald-100 text-emerald-900 border-emerald-300',
  },
  water_project: {
    icon: Droplets,
    topBar: 'from-sky-400 via-blue-500 to-cyan-500',
    unselectedCard:
      'bg-gradient-to-r from-sky-50/95 via-white to-blue-50/80 border-sky-200/90 hover:border-sky-400 hover:shadow-md text-slate-900',
    selectedCard:
      'bg-gradient-to-r from-[#0d3b6e] via-[#134e8e] to-[#08254d] text-white border-sky-400 shadow-lg ring-2 ring-sky-400/60',
    unselectedIcon: 'bg-sky-600 text-white shadow-xs',
    selectedIcon: 'bg-sky-400/20 text-sky-200 border border-sky-300/40',
    unselectedBadge: 'bg-sky-100 text-sky-900 border border-sky-300/80',
    selectedBadge: 'bg-sky-400/25 text-sky-100 border border-sky-300/45',
    unselectedRef: 'text-sky-800/85',
    selectedRef: 'text-sky-200/95',
    unselectedFooter: 'text-slate-600',
    selectedFooter: 'text-sky-100',
    quickBtn: 'bg-sky-50 hover:bg-sky-100 text-sky-900 border-sky-300',
  },
  electric_project: {
    icon: Zap,
    topBar: 'from-amber-400 via-orange-400 to-yellow-500',
    unselectedCard:
      'bg-gradient-to-r from-amber-50/95 via-white to-orange-50/75 border-amber-200/90 hover:border-amber-400 hover:shadow-md text-slate-900',
    selectedCard:
      'bg-gradient-to-r from-amber-800 via-[#7c2d12] to-[#451a03] text-white border-amber-400 shadow-lg ring-2 ring-amber-400/60',
    unselectedIcon: 'bg-amber-600 text-white shadow-xs',
    selectedIcon: 'bg-amber-400/20 text-amber-200 border border-amber-300/40',
    unselectedBadge: 'bg-amber-100 text-amber-950 border border-amber-300/80',
    selectedBadge: 'bg-amber-400/25 text-amber-100 border border-amber-300/45',
    unselectedRef: 'text-amber-900/80',
    selectedRef: 'text-amber-200/95',
    unselectedFooter: 'text-slate-600',
    selectedFooter: 'text-amber-100',
    quickBtn: 'bg-amber-50 hover:bg-amber-100 text-amber-950 border-amber-300',
  },
  solar_project: {
    icon: Sun,
    topBar: 'from-violet-500 via-purple-500 to-indigo-500',
    unselectedCard:
      'bg-gradient-to-r from-violet-50/95 via-white to-indigo-50/75 border-violet-200/90 hover:border-violet-400 hover:shadow-md text-slate-900',
    selectedCard:
      'bg-gradient-to-r from-violet-900 via-indigo-900 to-[#1e1b4b] text-white border-violet-400 shadow-lg ring-2 ring-violet-400/60',
    unselectedIcon: 'bg-violet-600 text-white shadow-xs',
    selectedIcon: 'bg-violet-400/20 text-violet-200 border border-violet-300/40',
    unselectedBadge: 'bg-violet-100 text-violet-900 border border-violet-300/80',
    selectedBadge: 'bg-violet-400/25 text-violet-100 border border-violet-300/45',
    unselectedRef: 'text-violet-800/85',
    selectedRef: 'text-violet-200/95',
    unselectedFooter: 'text-slate-600',
    selectedFooter: 'text-violet-100',
    quickBtn: 'bg-violet-50 hover:bg-violet-100 text-violet-950 border-violet-300',
  },
  pantry_joinery: {
    icon: Hammer,
    topBar: 'from-orange-400 via-amber-500 to-yellow-500',
    unselectedCard:
      'bg-gradient-to-r from-orange-50/95 via-white to-amber-50/75 border-orange-200/90 hover:border-orange-400 hover:shadow-md text-slate-900',
    selectedCard:
      'bg-gradient-to-r from-[#7c2d12] via-[#9a3412] to-[#431407] text-white border-orange-400 shadow-lg ring-2 ring-orange-400/60',
    unselectedIcon: 'bg-orange-600 text-white shadow-xs',
    selectedIcon: 'bg-orange-400/20 text-orange-200 border border-orange-300/40',
    unselectedBadge: 'bg-orange-100 text-orange-950 border border-orange-300/80',
    selectedBadge: 'bg-orange-400/25 text-orange-100 border border-orange-300/45',
    unselectedRef: 'text-orange-900/80',
    selectedRef: 'text-orange-200/95',
    unselectedFooter: 'text-slate-600',
    selectedFooter: 'text-orange-100',
    quickBtn: 'bg-orange-50 hover:bg-orange-100 text-orange-950 border-orange-300',
  },
  ceiling_installation: {
    icon: LayoutGrid,
    topBar: 'from-indigo-400 via-blue-500 to-indigo-600',
    unselectedCard:
      'bg-gradient-to-r from-indigo-50/95 via-white to-slate-50 border-indigo-200/90 hover:border-indigo-400 hover:shadow-md text-slate-900',
    selectedCard:
      'bg-gradient-to-r from-indigo-900 via-[#312e81] to-[#1e1b4b] text-white border-indigo-400 shadow-lg ring-2 ring-indigo-400/60',
    unselectedIcon: 'bg-indigo-600 text-white shadow-xs',
    selectedIcon: 'bg-indigo-400/20 text-indigo-200 border border-indigo-300/40',
    unselectedBadge: 'bg-indigo-100 text-indigo-900 border border-indigo-300/80',
    selectedBadge: 'bg-indigo-400/25 text-indigo-100 border border-indigo-300/45',
    unselectedRef: 'text-indigo-800/85',
    selectedRef: 'text-indigo-200/95',
    unselectedFooter: 'text-slate-600',
    selectedFooter: 'text-indigo-100',
    quickBtn: 'bg-indigo-50 hover:bg-indigo-100 text-indigo-950 border-indigo-300',
  },
  landscaping_irrigation: {
    icon: Trees,
    topBar: 'from-lime-500 via-emerald-500 to-green-600',
    unselectedCard:
      'bg-gradient-to-r from-lime-50/90 via-white to-emerald-50/75 border-emerald-200/90 hover:border-emerald-400 hover:shadow-md text-slate-900',
    selectedCard:
      'bg-gradient-to-r from-green-900 via-emerald-900 to-[#052e16] text-white border-lime-400 shadow-lg ring-2 ring-lime-400/60',
    unselectedIcon: 'bg-green-700 text-white shadow-xs',
    selectedIcon: 'bg-lime-400/20 text-lime-200 border border-lime-300/40',
    unselectedBadge: 'bg-lime-100 text-green-900 border border-lime-300/80',
    selectedBadge: 'bg-lime-400/25 text-lime-100 border border-lime-300/45',
    unselectedRef: 'text-green-800/85',
    selectedRef: 'text-lime-200/95',
    unselectedFooter: 'text-slate-600',
    selectedFooter: 'text-lime-100',
    quickBtn: 'bg-lime-50 hover:bg-lime-100 text-green-950 border-lime-300',
  },
  aluminum_glazing: {
    icon: Ruler,
    topBar: 'from-cyan-400 via-sky-500 to-blue-600',
    unselectedCard:
      'bg-gradient-to-r from-cyan-50/95 via-white to-sky-50/75 border-cyan-200/90 hover:border-cyan-400 hover:shadow-md text-slate-900',
    selectedCard:
      'bg-gradient-to-r from-cyan-900 via-sky-900 to-[#082f49] text-white border-cyan-400 shadow-lg ring-2 ring-cyan-400/60',
    unselectedIcon: 'bg-cyan-700 text-white shadow-xs',
    selectedIcon: 'bg-cyan-400/20 text-cyan-200 border border-cyan-300/40',
    unselectedBadge: 'bg-cyan-100 text-cyan-950 border border-cyan-300/80',
    selectedBadge: 'bg-cyan-400/25 text-cyan-100 border border-cyan-300/45',
    unselectedRef: 'text-cyan-900/80',
    selectedRef: 'text-cyan-200/95',
    unselectedFooter: 'text-slate-600',
    selectedFooter: 'text-cyan-100',
    quickBtn: 'bg-cyan-50 hover:bg-cyan-100 text-cyan-950 border-cyan-300',
  },
  hvac_cooling: {
    icon: Wind,
    topBar: 'from-teal-400 via-cyan-500 to-teal-600',
    unselectedCard:
      'bg-gradient-to-r from-teal-50/95 via-white to-cyan-50/75 border-teal-200/90 hover:border-teal-400 hover:shadow-md text-slate-900',
    selectedCard:
      'bg-gradient-to-r from-teal-900 via-[#115e59] to-[#042f2e] text-white border-teal-400 shadow-lg ring-2 ring-teal-400/60',
    unselectedIcon: 'bg-teal-600 text-white shadow-xs',
    selectedIcon: 'bg-teal-400/20 text-teal-200 border border-teal-300/40',
    unselectedBadge: 'bg-teal-100 text-teal-950 border border-teal-300/80',
    selectedBadge: 'bg-teal-400/25 text-teal-100 border border-teal-300/45',
    unselectedRef: 'text-teal-800/85',
    selectedRef: 'text-teal-200/95',
    unselectedFooter: 'text-slate-600',
    selectedFooter: 'text-teal-100',
    quickBtn: 'bg-teal-50 hover:bg-teal-100 text-teal-950 border-teal-300',
  },
  cctv_security: {
    icon: Camera,
    topBar: 'from-rose-400 via-red-500 to-pink-600',
    unselectedCard:
      'bg-gradient-to-r from-rose-50/95 via-white to-red-50/70 border-rose-200/90 hover:border-rose-400 hover:shadow-md text-slate-900',
    selectedCard:
      'bg-gradient-to-r from-rose-900 via-[#881337] to-[#4c0519] text-white border-rose-400 shadow-lg ring-2 ring-rose-400/60',
    unselectedIcon: 'bg-rose-600 text-white shadow-xs',
    selectedIcon: 'bg-rose-400/20 text-rose-200 border border-rose-300/40',
    unselectedBadge: 'bg-rose-100 text-rose-950 border border-rose-300/80',
    selectedBadge: 'bg-rose-400/25 text-rose-100 border border-rose-300/45',
    unselectedRef: 'text-rose-900/80',
    selectedRef: 'text-rose-200/95',
    unselectedFooter: 'text-slate-600',
    selectedFooter: 'text-rose-100',
    quickBtn: 'bg-rose-50 hover:bg-rose-100 text-rose-950 border-rose-300',
  },
  civil_road: {
    icon: HardHat,
    topBar: 'from-yellow-500 via-amber-600 to-stone-600',
    unselectedCard:
      'bg-gradient-to-r from-stone-100/90 via-white to-amber-50/75 border-stone-300/90 hover:border-amber-500 hover:shadow-md text-slate-900',
    selectedCard:
      'bg-gradient-to-r from-stone-800 via-[#292524] to-[#1c1917] text-white border-amber-400 shadow-lg ring-2 ring-amber-400/60',
    unselectedIcon: 'bg-stone-700 text-amber-300 shadow-xs',
    selectedIcon: 'bg-amber-400/20 text-amber-200 border border-amber-300/40',
    unselectedBadge: 'bg-stone-200 text-stone-900 border border-stone-300',
    selectedBadge: 'bg-amber-400/25 text-amber-100 border border-amber-300/45',
    unselectedRef: 'text-stone-700',
    selectedRef: 'text-amber-200/90',
    unselectedFooter: 'text-slate-600',
    selectedFooter: 'text-stone-200',
    quickBtn: 'bg-stone-100 hover:bg-stone-200 text-stone-900 border-stone-300',
  },
  standard: {
    icon: SlidersHorizontal,
    topBar: 'from-slate-500 via-teal-500 to-slate-600',
    unselectedCard:
      'bg-gradient-to-r from-slate-50 via-white to-teal-50/60 border-slate-300/90 hover:border-teal-500 hover:shadow-md text-slate-900',
    selectedCard:
      'bg-gradient-to-r from-slate-800 via-[#1e293b] to-[#0f172a] text-white border-teal-400 shadow-lg ring-2 ring-teal-400/60',
    unselectedIcon: 'bg-slate-700 text-white shadow-xs',
    selectedIcon: 'bg-teal-400/20 text-teal-200 border border-teal-300/40',
    unselectedBadge: 'bg-slate-200/85 text-slate-800 border border-slate-300',
    selectedBadge: 'bg-teal-400/25 text-teal-100 border border-teal-300/45',
    unselectedRef: 'text-slate-600',
    selectedRef: 'text-slate-300',
    unselectedFooter: 'text-slate-600',
    selectedFooter: 'text-slate-200',
    quickBtn: 'bg-slate-100 hover:bg-slate-200 text-slate-900 border-slate-300',
  },
};

export const ProjectsManagementView: React.FC<ProjectsManagementViewProps> = ({ initialTab }) => {
  const {
    sites,
    activeSites,
    activeProjects,
    activeProjectTypes,
    items,
    activeItems,
    projectUsages,
    currentUser,
    addProject,
    bulkImportProjects,
    updateProject,
    softDeleteProject,
    addProjectType,
    updateProjectType,
    deleteProjectType,
    saveProjectTypeTemplate,
    activeClients,
    getProjectFreeStockList,
    getProjectFocReconciliationState,
    config,
    activeIndustryType,
    activeIndustryLabel,
    activeIndustryProfile,
    currentTenant,
    digitalSignatures,
    isSriLankaTenant,
  } = useStock();

  const [focReconciliationModalTarget, setFocReconciliationModalTarget] = useState<{
    projectId: string;
    mode?: FocReconciliationModalMode;
  } | null>(null);

  const isMainAdmin = isSuperAdmin(currentUser?.role) || currentUser?.username === 'admin';
  const isAllSitesAdmin =
    isCentralOrAllSiteAdmin(currentUser?.role) ||
    currentUser?.username === 'admin' ||
    isUserAllSites(currentUser);
  const isViewerOnly = isReadOnlyViewer(currentUser?.role);

  const branchSites = useMemo(
    () => activeSites.filter((s) => !s.isMainWarehouse),
    [activeSites]
  );

  // Branch sites accessible to the logged-in user for registering/editing projects
  const accessibleBranchSites = useMemo(
    () =>
      isAllSitesAdmin
        ? branchSites
        : branchSites.filter((s) => userHasSiteAccess(currentUser, s.id, activeSites)),
    [isAllSitesAdmin, branchSites, currentUser, activeSites]
  );

  // Auto-resolve the logged-in user's assigned Site Branch (for Site Area auto-selection)
  const userDefaultBranchSiteId = useMemo(() => {
    const assignedIds = getUserAssignedSiteIds(currentUser, activeSites);
    const matchedBranch = accessibleBranchSites.find((b) => assignedIds.includes(b.id));
    if (!isAllSitesAdmin && matchedBranch) {
      return matchedBranch.id;
    }
    return matchedBranch?.id || accessibleBranchSites[0]?.id || branchSites[0]?.id || '';
  }, [currentUser, activeSites, accessibleBranchSites, branchSites, isAllSitesAdmin]);

  // Helper to build auto Sub-Project ID & Sub-Project Name from Parent Main Project + Site Area
  const buildAutoAreaSubProjectFields = (parentProj: Project | undefined, targetBranchId: string) => {
    const siteObj = branchSites.find((b) => b.id === targetBranchId);
    const rawSiteName = siteObj?.name?.trim() || 'SITE-AREA';
    const cleanSiteTag = rawSiteName
      .toUpperCase()
      .replace(/[^A-Z0-9]+/g, '-')
      .replace(/^-|-$/g, '')
      .slice(0, 14) || 'AREA';
    const baseMainCode = parentProj?.projectId || 'MAJ';
    const candidateCode = `${baseMainCode}-${cleanSiteTag}`;
    const existingSubs = parentProj
      ? activeProjects.filter((sp) => sp.parentProjectId === parentProj.id)
      : [];
    const codeCollision = existingSubs.some(
      (sp) => sp.projectId.toUpperCase() === candidateCode.toUpperCase() && (!editingProject || sp.id !== editingProject.id)
    );
    const finalSubCode = codeCollision
      ? `${candidateCode}-${String(existingSubs.length + 1).padStart(2, '0')}`
      : candidateCode;
    const finalSubName = siteObj
      ? parentProj
        ? `${siteObj.name} — ${parentProj.projectName}`
        : `${siteObj.name} Area`
      : '';
    return {
      subProjectId: finalSubCode,
      subProjectName: finalSubName,
      districtName: siteObj?.location || siteObj?.name || '',
    };
  };

  // Helper to resolve a project's effective Site Branch (including ALL_AREAS and legacy fallback by parent or district/name)
  const resolveProjectSite = (p?: Project): { siteId: string; siteName: string } => {
    if (!p) return { siteId: '', siteName: '' };
    if (p.siteId === 'ALL_AREAS' || (p.siteName && p.siteName.trim().toUpperCase() === 'ALL AREAS')) {
      return { siteId: 'ALL_AREAS', siteName: 'ALL AREAS' };
    }
    if (p.siteId) {
      const matched = sites.find((s) => s.id === p.siteId);
      return { siteId: p.siteId, siteName: matched?.name || p.siteName || '' };
    }
    if (p.parentProjectId) {
      const parent = activeProjects.find((mp) => mp.id === p.parentProjectId);
      if (parent?.siteId === 'ALL_AREAS' || (parent?.siteName && parent.siteName.trim().toUpperCase() === 'ALL AREAS')) {
        return { siteId: 'ALL_AREAS', siteName: 'ALL AREAS' };
      }
      if (parent?.siteId) {
        const matched = sites.find((s) => s.id === parent.siteId);
        return { siteId: parent.siteId, siteName: matched?.name || parent.siteName || '' };
      }
    }
    if (p.siteName) {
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

  // Check whether the current user is allowed to edit or soft-delete a specific project
  const canUserManageProject = (p?: Project): boolean => {
    if (!p || isViewerOnly) return false;
    if (isAllSitesAdmin) return true;
    const resolved = resolveProjectSite(p);
    return Boolean(
      resolved.siteId &&
        resolved.siteId !== 'ALL_AREAS' &&
        userHasSiteAccess(currentUser, resolved.siteId, activeSites)
    );
  };

  const [activeTab, setActiveTab] = useState<'projects' | 'sections'>(
    initialTab === 'sections' && isMainAdmin ? 'sections' : 'projects'
  );
  React.useEffect(() => {
    if (!isMainAdmin) {
      setActiveTab('projects');
      return;
    }
    if (initialTab) {
      setActiveTab(initialTab);
    }
  }, [initialTab, isMainAdmin]);
  const [searchQuery, setSearchQuery] = useState('');
  const [siteBranchFilter, setSiteBranchFilter] = useState('all');
  const [districtFilter, setDistrictFilter] = useState('all');
  const [sectionFilter, setSectionFilter] = useState('all');
  const [scopeFilter, setScopeFilter] = useState<'all' | 'main' | 'sub' | 'individual'>('all');
  const [parentFilterId, setParentFilterId] = useState<string>('all');
  const [expandedMainProjectIds, setExpandedMainProjectIds] = useState<Record<string, boolean>>({});
  const [showRegistryPrintModal, setShowRegistryPrintModal] = useState(false);
  const [offDigitalSignature, setOffDigitalSignature] = useState<boolean>(
    Boolean(config?.offDigitalSignature)
  );
  useEffect(() => {
    setOffDigitalSignature(Boolean(config?.offDigitalSignature));
  }, [config?.offDigitalSignature]);
  const [isExportingRegistryPdf, setIsExportingRegistryPdf] = useState(false);
  const [showAddModal, setShowAddModal] = useState(false);
  const [editingProject, setEditingProject] = useState<Project | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  // Form states for Project
  const [projectScope, setProjectScope] = useState<ProjectScope>('individual');
  const [parentProjectId, setParentProjectId] = useState<string>('');
  const [assignedSiteId, setAssignedSiteId] = useState<string>('');
  const [projectId, setProjectId] = useState('');
  const [projectName, setProjectName] = useState('');
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [phoneCountry, setPhoneCountry] = useState<string>(
    () =>
      detectActivePhoneCountry({
        tenantCountry: currentTenant?.country,
        currencySymbol: config?.currencySymbol || currentTenant?.currencySymbol,
      }).name
  );
  const [siteIdentifier, setSiteIdentifier] = useState('');
  // Connection / Utility 6 core specific fields (Telecom NC, Water, Electric, Solar)
  const [ncNumber, setNcNumber] = useState('');
  const [ontSerialNo, setOntSerialNo] = useState('');
  const [customerAddress, setCustomerAddress] = useState('');
  const [exchangeArea, setExchangeArea] = useState('');
  const [projectTypeId, setProjectTypeId] = useState('');
  const [referenceNo, setReferenceNo] = useState('');
  const [approvalStage, setApprovalStage] = useState<ProjectApprovalStage | ''>('');
  const [approvalConfirmed, setApprovalConfirmed] = useState(false);
  const [projectStatus, setProjectStatus] = useState<'Active' | 'Completed' | 'On-Hold'>('Active');
  const [showStatusCompletionFocPrompt, setShowStatusCompletionFocPrompt] = useState(false);
  const [reconciliationStage, setReconciliationStage] = useState<ProjectReconciliationStage | ''>('');
  const [excessModalProjectId, setExcessModalProjectId] = useState<string | null>(null);
  const [clientProjectManager, setClientProjectManager] = useState('');
  const [district, setDistrict] = useState('');
  const [subArea, setSubArea] = useState('');
  const [customFieldValues, setCustomFieldValues] = useState<Record<string, string>>({});
  const [inlineNewFieldLabel, setInlineNewFieldLabel] = useState('');
  const [inlineNewFieldValue, setInlineNewFieldValue] = useState('');
  const [formError, setFormError] = useState('');

  const selectedModalSection = useMemo(
    () => activeProjectTypes.find((pt) => pt.id === projectTypeId),
    [activeProjectTypes, projectTypeId]
  );
  const isModalNewConnection = useMemo(
    () => isTelecomNewConnectionSection(selectedModalSection, editingProject?.projectTypeName),
    [selectedModalSection, editingProject?.projectTypeName]
  );
  const activeModalCoreLabels = useMemo(
    () => getEffectiveSectionCoreLabels(selectedModalSection, editingProject?.projectTypeName),
    [selectedModalSection, editingProject?.projectTypeName]
  );
  const activeModalCustomFields = useMemo(
    () => getEffectiveSectionCustomFields(selectedModalSection, editingProject?.projectTypeName),
    [selectedModalSection, editingProject?.projectTypeName]
  );
  const activeModalPresetMeta = useMemo(
    () =>
      INDUSTRY_SECTION_PRESETS[
        inferSectionIndustryPreset(selectedModalSection, editingProject?.projectTypeName)
      ],
    [selectedModalSection, editingProject?.projectTypeName]
  );

  // Quick-add sub-projects when registering a new Major / Main Project
  const [initialSubProjects, setInitialSubProjects] = useState<
    Array<{ subName: string; siteId: string; subArea: string }>
  >([]);

  // Delete confirmation for Project
  const [deleteConfirmProject, setDeleteConfirmProject] = useState<Project | null>(null);

  // Project Type Modal States
  const [showSectionModal, setShowSectionModal] = useState(false);
  const [editingSection, setEditingSection] = useState<ProjectType | null>(null);
  const [sectionName, setSectionName] = useState('');
  const [sectionCode, setSectionCode] = useState('');
  const [sectionDescription, setSectionDescription] = useState('');
  const [sectionColor, setSectionColor] = useState('emerald');
  const [sectionWorkflowMode, setSectionWorkflowMode] = useState<'standard' | 'new_connection'>('standard');
  const [sectionIndustryPreset, setSectionIndustryPreset] = useState<SectionIndustryPreset>('standard');
  const [sectionCoreLabels, setSectionCoreLabels] = useState<SectionCoreFieldLabels>(
    INDUSTRY_SECTION_PRESETS.telecom_nc.coreFieldLabels
  );
  const [sectionCustomFields, setSectionCustomFields] = useState<SectionCustomFieldDef[]>(
    INDUSTRY_SECTION_PRESETS.standard.defaultCustomFields
  );
  const [newCustomFieldLabel, setNewCustomFieldLabel] = useState('');
  const [newCustomFieldPlaceholder, setNewCustomFieldPlaceholder] = useState('');
  const [newCustomFieldRequired, setNewCustomFieldRequired] = useState(false);
  const [showEditCoreLabelsInSectionModal, setShowEditCoreLabelsInSectionModal] = useState(false);
  const [sectionError, setSectionError] = useState('');
  const [deleteConfirmSection, setDeleteConfirmSection] = useState<ProjectType | null>(null);
  const [isIndustryDropdownOpen, setIsIndustryDropdownOpen] = useState(false);
  const industryDropdownRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!isIndustryDropdownOpen) return;
    const handleClickOutside = (event: MouseEvent) => {
      if (
        industryDropdownRef.current &&
        !industryDropdownRef.current.contains(event.target as Node)
      ) {
        setIsIndustryDropdownOpen(false);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setIsIndustryDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isIndustryDropdownOpen]);

  // Material Template Modal States
  const [showTemplateModal, setShowTemplateModal] = useState(false);
  const [templateSection, setTemplateSection] = useState<ProjectType | null>(null);
  const [templateRows, setTemplateRows] = useState<Array<{ itemId: string; suggestedQty: number | '' }>>([]);
  const [templateError, setTemplateError] = useState('');

  // Project Usages Details Modal
  const [viewingProjectUsages, setViewingProjectUsages] = useState<Project | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3500);
  };

  // Helper to resolve effective project scope
  const getEffectiveScope = (p: Project): ProjectScope => {
    if (p.parentProjectId || p.projectScope === 'sub') return 'sub';
    if (p.projectScope === 'main' || activeProjects.some((sp) => sp.parentProjectId === p.id)) return 'main';
    return 'individual';
  };

  // Lists of Main, Sub, and Individual Projects
  const mainProjects = useMemo(
    () => activeProjects.filter((p) => getEffectiveScope(p) === 'main'),
    [activeProjects]
  );
  const subProjectsList = useMemo(
    () => activeProjects.filter((p) => getEffectiveScope(p) === 'sub'),
    [activeProjects]
  );
  const individualProjects = useMemo(
    () => activeProjects.filter((p) => getEffectiveScope(p) === 'individual'),
    [activeProjects]
  );

  // Candidate parent projects strictly filtered to the selected section in the modal
  const selectableParentProjects = useMemo(
    () =>
      activeProjects
        .filter((p) => {
          if (p.parentProjectId || p.projectScope === 'sub') return false;
          if (p.ncNumber && getEffectiveScope(p) !== 'main') return false;
          if (editingProject && p.id === editingProject.id) return false;
          if (!projectTypeId) return true;
          if (p.projectTypeId) return p.projectTypeId === projectTypeId;
          const secObj = activeProjectTypes.find((pt) => pt.id === projectTypeId);
          if (p.projectTypeName && secObj) {
            return p.projectTypeName.trim().toLowerCase() === secObj.name.trim().toLowerCase();
          }
          return false;
        })
        .sort((a, b) => {
          const aMain = getEffectiveScope(a) === 'main' ? 1 : 0;
          const bMain = getEffectiveScope(b) === 'main' ? 1 : 0;
          return bMain - aMain;
        }),
    [activeProjects, editingProject, projectTypeId, activeProjectTypes]
  );

  // Distinct districts for filtering
  const districts = Array.from(
    new Set(activeProjects.map((p) => p.district).filter(Boolean))
  ).sort();

  const filteredProjects = useMemo(() => {
    const raw = activeProjects.filter((p) => {
      const q = searchQuery.toLowerCase();
      const resolvedSite = resolveProjectSite(p);
      const customMatches = p.customFieldValues
        ? Object.entries(p.customFieldValues).some(
            ([k, v]) => k.toLowerCase().includes(q) || String(v).toLowerCase().includes(q)
          )
        : false;
      const matchesSearch =
        p.projectId.toLowerCase().includes(q) ||
        p.projectName.toLowerCase().includes(q) ||
        (p.parentProjectName && p.parentProjectName.toLowerCase().includes(q)) ||
        (p.parentProjectCode && p.parentProjectCode.toLowerCase().includes(q)) ||
        (p.customerName && p.customerName.toLowerCase().includes(q)) ||
        (p.customerPhone && p.customerPhone.toLowerCase().includes(q)) ||
        (p.siteIdentifier && p.siteIdentifier.toLowerCase().includes(q)) ||
        (p.ncNumber && p.ncNumber.toLowerCase().includes(q)) ||
        (p.ontSerialNo && p.ontSerialNo.toLowerCase().includes(q)) ||
        (p.customerAddress && p.customerAddress.toLowerCase().includes(q)) ||
        (p.exchangeArea && p.exchangeArea.toLowerCase().includes(q)) ||
        (p.projectTypeName && p.projectTypeName.toLowerCase().includes(q)) ||
        (p.referenceNo && p.referenceNo.toLowerCase().includes(q)) ||
        (p.district && p.district.toLowerCase().includes(q)) ||
        (p.subArea && p.subArea.toLowerCase().includes(q)) ||
        (resolvedSite.siteName && resolvedSite.siteName.toLowerCase().includes(q)) ||
        customMatches;

      const matchesSiteBranch =
        siteBranchFilter === 'all' ||
        resolvedSite.siteId === siteBranchFilter ||
        (siteBranchFilter !== 'ALL_AREAS' && resolvedSite.siteId === 'ALL_AREAS');
      const matchesDistrict = districtFilter === 'all' || p.district === districtFilter;
      const matchesSection =
        sectionFilter === 'all' ||
        p.projectTypeId === sectionFilter ||
        (getEffectiveScope(p) === 'main' &&
          activeProjects.some((c) => c.parentProjectId === p.id && c.projectTypeId === sectionFilter));
      const effScope = getEffectiveScope(p);
      const matchesScope = scopeFilter === 'all' || effScope === scopeFilter;
      const matchesParent =
        parentFilterId === 'all' || p.id === parentFilterId || p.parentProjectId === parentFilterId;

      return (
        matchesSearch &&
        matchesSiteBranch &&
        matchesDistrict &&
        matchesSection &&
        matchesScope &&
        matchesParent
      );
    });

    // Sort so Main Projects appear followed immediately by their Sub-Projects, then Individual Projects
    const result: Project[] = [];
    const visited = new Set<string>();

    // 1. Main projects and their children
    raw.forEach((p) => {
      if (getEffectiveScope(p) === 'main' && !visited.has(p.id)) {
        visited.add(p.id);
        result.push(p);
        raw
          .filter((child) => child.parentProjectId === p.id)
          .forEach((child) => {
            if (!visited.has(child.id)) {
              visited.add(child.id);
              result.push(child);
            }
          });
      }
    });

    // 2. Remaining projects (Individual or filtered Sub-Projects whose parent isn't in raw)
    raw.forEach((p) => {
      if (!visited.has(p.id)) {
        visited.add(p.id);
        result.push(p);
      }
    });

    return result;
  }, [activeProjects, searchQuery, siteBranchFilter, districtFilter, sectionFilter, scopeFilter, parentFilterId, branchSites, sites]);

  const projectsPagination = usePagination(
    filteredProjects,
    DEFAULT_PAGE_SIZE,
    `${searchQuery}|${siteBranchFilter}|${districtFilter}|${sectionFilter}|${scopeFilter}|${parentFilterId}`
  );

  // Duplicate / existing project match check in modal
  const existingMatchesInModal = useMemo(() => {
    if (!showAddModal) return [];
    const cleanPhone = customerPhone.trim().toLowerCase();
    const cleanSiteId = (isModalNewConnection ? ncNumber : siteIdentifier).trim().toLowerCase();
    const cleanProjId = (isModalNewConnection ? ncNumber : projectId).trim().toLowerCase();
    const cleanName = (isModalNewConnection ? customerName : projectName).trim().toLowerCase();
    const cleanRef = referenceNo.trim().toLowerCase();

    if (!cleanPhone && !cleanSiteId && !cleanProjId && !cleanName && !cleanRef) return [];

    return activeProjects.filter((p) => {
      if (editingProject && p.id === editingProject.id) return false;
      // Allow sub-projects to share their parent Main Project's official reference without flagging parent as duplicate
      if (projectScope === 'sub' && parentProjectId && p.id === parentProjectId) return false;
      const matchPhone = cleanPhone && p.customerPhone && p.customerPhone.trim().toLowerCase() === cleanPhone;
      const matchSiteId =
        cleanSiteId &&
        ((p.siteIdentifier && p.siteIdentifier.trim().toLowerCase() === cleanSiteId) ||
          (p.ncNumber && p.ncNumber.trim().toLowerCase() === cleanSiteId));
      const matchProjId = cleanProjId && p.projectId.trim().toLowerCase() === cleanProjId;
      const matchName = cleanName && p.projectName.trim().toLowerCase() === cleanName;
      const matchRef =
        cleanRef &&
        projectScope !== 'sub' &&
        p.referenceNo &&
        p.referenceNo.trim().toLowerCase() === cleanRef;
      return matchPhone || matchSiteId || matchProjId || matchName || matchRef;
    });
  }, [showAddModal, isModalNewConnection, ncNumber, customerName, customerPhone, siteIdentifier, projectId, projectName, referenceNo, projectScope, parentProjectId, activeProjects, editingProject]);

  const getNextMainProjectSeq = () => {
    const year = new Date().getFullYear();
    const mainCount = activeProjects.filter((p) => getEffectiveScope(p) === 'main').length;
    return {
      projectId: `MAJ-${year}-${String(mainCount + 1).padStart(4, '0')}`,
      referenceNo: `REF-MAJ-${String(mainCount + 1).padStart(4, '0')}`,
    };
  };

  const getNextIndividualProjectSeq = () => {
    const year = new Date().getFullYear();
    const indCount = activeProjects.filter((p) => getEffectiveScope(p) === 'individual').length;
    return {
      projectId: `PRJ-${year}-${String(indCount + 1).padStart(4, '0')}`,
      referenceNo: `REF-${String(activeProjects.length + 1).padStart(4, '0')}`,
    };
  };

  const handleOpenAddModal = (
    defaultSectionId?: string,
    defaultScope?: ProjectScope,
    preselectedParent?: Project
  ) => {
    setEditingProject(null);
    setInitialSubProjects([]);
    setCustomFieldValues({});
    setInlineNewFieldLabel('');
    setInlineNewFieldValue('');

    const targetSec = defaultSectionId ?? '';
    const targetSecObj = activeProjectTypes.find((pt) => pt.id === targetSec);
    const isTargetSecNc = isTelecomNewConnectionSection(targetSecObj);

    // For New Connection sections, default to 'main' when opening Register Project unless 'sub' or 'individual' was explicitly requested
    const effectiveScope: ProjectScope =
      defaultScope || (isTargetSecNc ? 'main' : 'individual');
    setProjectScope(effectiveScope);

    const defaultBranchId =
      siteBranchFilter !== 'all' &&
      siteBranchFilter !== 'ALL_AREAS' &&
      (isAllSitesAdmin || accessibleBranchSites.some((b) => b.id === siteBranchFilter))
        ? siteBranchFilter
        : userDefaultBranchSiteId || accessibleBranchSites[0]?.id || '';
    const fallbackScopeSiteId = isAllSitesAdmin ? 'ALL_AREAS' : defaultBranchId;

    if (effectiveScope === 'sub') {
      const candidateMain = preselectedParent;
      const resolvedParentSite = resolveProjectSite(candidateMain);
      const parentSpecificAccessible =
        preselectedParent &&
        resolvedParentSite.siteId &&
        resolvedParentSite.siteId !== 'ALL_AREAS' &&
        (isAllSitesAdmin || accessibleBranchSites.some((b) => b.id === resolvedParentSite.siteId));
      const chosenBranchId = parentSpecificAccessible
        ? resolvedParentSite.siteId
        : defaultBranchId || fallbackScopeSiteId;
      const chosenBranchObj =
        chosenBranchId !== 'ALL_AREAS' ? branchSites.find((b) => b.id === chosenBranchId) : undefined;
      const subCount = activeProjects.filter((p) => getEffectiveScope(p) === 'sub').length;
      const year = new Date().getFullYear();
      const autoSub = candidateMain
        ? buildAutoAreaSubProjectFields(candidateMain, chosenBranchId)
        : {
            subProjectId: `SUB-${year}-${String(subCount + 1).padStart(4, '0')}`,
            subProjectName: '',
            districtName: chosenBranchObj?.location || chosenBranchObj?.name || 'ALL AREAS',
          };

      setParentProjectId(candidateMain?.id || '');
      setAssignedSiteId(chosenBranchId);
      setProjectId(autoSub.subProjectId);
      setProjectName(autoSub.subProjectName);
      setCustomerName(candidateMain?.customerName || '');
      setCustomerPhone('');
      setSiteIdentifier('');
      setProjectTypeId(candidateMain?.projectTypeId ?? targetSec);
      setReferenceNo(candidateMain?.referenceNo || '');
      setApprovalStage(candidateMain?.approvalStage || '');
      setApprovalConfirmed(false);
      setProjectStatus('Active');
      setShowStatusCompletionFocPrompt(false);
      setReconciliationStage('');
      setClientProjectManager(candidateMain?.clientProjectManager || '');
      setDistrict('');
      setSubArea('');
      setNcNumber('');
      setOntSerialNo('');
      setCustomerAddress('');
      setExchangeArea(chosenBranchObj?.name || '');
      setCustomFieldValues({});
    } else if (effectiveScope === 'main') {
      const nextMain = getNextMainProjectSeq();
      setParentProjectId('');
      setAssignedSiteId(fallbackScopeSiteId);
      setProjectId(nextMain.projectId);
      setProjectName('');
      setCustomerName('');
      setCustomerPhone('');
      setSiteIdentifier('');
      setNcNumber('');
      setOntSerialNo('');
      setCustomerAddress('');
      setExchangeArea('');
      setProjectTypeId(targetSec);
      setReferenceNo('');
      setApprovalStage('');
      setApprovalConfirmed(false);
      setProjectStatus('Active');
      setShowStatusCompletionFocPrompt(false);
      setReconciliationStage('');
      setClientProjectManager('');
      setDistrict('');
      setSubArea('');
    } else {
      const nextInd = getNextIndividualProjectSeq();
      setParentProjectId('');
      setAssignedSiteId(fallbackScopeSiteId);
      setProjectId(nextInd.projectId);
      setProjectName('');
      setCustomerName('');
      setCustomerPhone('');
      setSiteIdentifier('');
      setNcNumber('');
      setOntSerialNo('');
      setCustomerAddress('');
      setExchangeArea('');
      setProjectTypeId(targetSec);
      setReferenceNo('');
      setApprovalStage('');
      setApprovalConfirmed(false);
      setProjectStatus('Active');
      setShowStatusCompletionFocPrompt(false);
      setReconciliationStage('');
      setClientProjectManager('');
      setDistrict('');
      setSubArea('');
    }

    setFormError('');
    setShowAddModal(true);
  };

  const handleParentProjectChange = (newParentId: string, overrideSiteBranchId?: string) => {
    setParentProjectId(newParentId);
    const parentObj = activeProjects.find((p) => p.id === newParentId);
    if (parentObj) {
      const resolvedParentSite = resolveProjectSite(parentObj);
      const fallbackBranchId = isAllSitesAdmin
        ? 'ALL_AREAS'
        : userDefaultBranchSiteId || accessibleBranchSites[0]?.id || '';
      const parentBranchAccessible =
        resolvedParentSite.siteId &&
        resolvedParentSite.siteId !== 'ALL_AREAS' &&
        (isAllSitesAdmin || accessibleBranchSites.some((b) => b.id === resolvedParentSite.siteId));
      const nextBranchId =
        overrideSiteBranchId ||
        (parentBranchAccessible
          ? resolvedParentSite.siteId
          : assignedSiteId && (isAllSitesAdmin || assignedSiteId !== 'ALL_AREAS')
          ? assignedSiteId
          : fallbackBranchId);
      if (nextBranchId) {
        setAssignedSiteId(nextBranchId);
      }
      if (!editingProject) {
        const autoSub = buildAutoAreaSubProjectFields(parentObj, nextBranchId);
        setProjectId(autoSub.subProjectId);
        setProjectName(autoSub.subProjectName);
        if (parentObj.projectTypeId) {
          setProjectTypeId(parentObj.projectTypeId);
        }
        if (parentObj.customerName) setCustomerName(parentObj.customerName);
        setDistrict(
          nextBranchId === 'ALL_AREAS'
            ? 'ALL AREAS'
            : autoSub.districtName || parentObj.district || ''
        );
        if (parentObj.referenceNo) setReferenceNo(parentObj.referenceNo);
        if (parentObj.approvalStage) setApprovalStage(parentObj.approvalStage);
      }
    }
  };

  const handleOpenEditModal = (p: Project) => {
    if (!canUserManageProject(p)) {
      showToast('Branch Permission Restriction: You can only edit projects assigned to your Site Branch.');
      return;
    }
    setEditingProject(p);
    const effScope = getEffectiveScope(p);
    const resolvedSite = resolveProjectSite(p);
    setProjectScope(effScope);
    setParentProjectId(p.parentProjectId || '');
    setAssignedSiteId(resolvedSite.siteId || userDefaultBranchSiteId || accessibleBranchSites[0]?.id || '');
    setProjectId(p.projectId);
    setProjectName(p.projectName);
    setCustomerName(p.customerName || p.projectName || '');
    setCustomerPhone(p.customerPhone || '');
    setSiteIdentifier(p.siteIdentifier || '');
    setNcNumber(p.ncNumber || p.siteIdentifier || p.projectId || '');
    setOntSerialNo(p.ontSerialNo || p.referenceNo || '');
    setCustomerAddress(p.customerAddress || '');
    setExchangeArea(p.exchangeArea || p.subArea || '');
    setProjectTypeId(p.projectTypeId || '');
    setReferenceNo(p.referenceNo || '');
    setApprovalStage(p.approvalStage || '');
    setApprovalConfirmed(p.approvalConfirmed ?? Boolean(p.approvalStage && p.referenceNo?.trim()));
    setProjectStatus(p.status || 'Active');
    setShowStatusCompletionFocPrompt(false);
    const hasLinkedFoc = getProjectFreeStockList(p.id).length > 0;
    setReconciliationStage(
      hasLinkedFoc ? p.reconciliationStage || 'UNISSUED_STORE' : p.reconciliationStage || ''
    );
    setClientProjectManager(p.clientProjectManager || '');
    setDistrict(p.district || '');
    setSubArea(p.subArea || '');
    setCustomFieldValues(p.customFieldValues ? { ...p.customFieldValues } : {});
    setInlineNewFieldLabel('');
    setInlineNewFieldValue('');
    setInitialSubProjects([]);
    setFormError('');
    setShowAddModal(true);
  };

  const handleAddInlineCustomFieldToSection = () => {
    if (!isMainAdmin) return;
    const cleanLabel = inlineNewFieldLabel.trim();
    if (!cleanLabel) return;
    if (selectedModalSection) {
      const currentFields = getEffectiveSectionCustomFields(selectedModalSection, editingProject?.projectTypeName);
      if (!currentFields.some((f) => f.label.trim().toLowerCase() === cleanLabel.toLowerCase())) {
        const nextField: SectionCustomFieldDef = {
          id: `cf-${Date.now()}`,
          label: cleanLabel,
          placeholder: inlineNewFieldValue.trim() ? `e.g. ${inlineNewFieldValue.trim()}` : `Enter ${cleanLabel}`,
          required: false,
        };
        updateProjectType(selectedModalSection.id, {
          customFields: [...currentFields, nextField],
        });
      }
    }
    if (inlineNewFieldValue.trim()) {
      setCustomFieldValues((prev) => ({
        ...prev,
        [cleanLabel]: inlineNewFieldValue.trim(),
      }));
    } else {
      setCustomFieldValues((prev) => ({
        ...prev,
        [cleanLabel]: prev[cleanLabel] || '',
      }));
    }
    setInlineNewFieldLabel('');
    setInlineNewFieldValue('');
    showToast(`Added field "${cleanLabel}" to section template.`);
  };

  const handleSaveProject = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');

    if (!projectTypeId) {
      setFormError('Please select a Project Section / Type first before filling or saving project details.');
      return;
    }

    const selectedTypeObj = activeProjectTypes.find((pt) => pt.id === projectTypeId);
    const pTypeName = selectedTypeObj ? selectedTypeObj.name : '';
    const isNcMode = isTelecomNewConnectionSection(selectedTypeObj, editingProject?.projectTypeName);
    const isAllAreasBranch = assignedSiteId === 'ALL_AREAS';
    const selectedBranchObj = isAllAreasBranch
      ? undefined
      : sites.find((s) => s.id === assignedSiteId) || branchSites[0];
    const resolvedBranchId = isAllAreasBranch ? 'ALL_AREAS' : selectedBranchObj?.id || undefined;
    const resolvedBranchName = isAllAreasBranch ? 'ALL AREAS' : selectedBranchObj?.name || undefined;
    const effCoreLabels = getEffectiveSectionCoreLabels(selectedTypeObj, editingProject?.projectTypeName);
    const effCustomFields = getEffectiveSectionCustomFields(selectedTypeObj, editingProject?.projectTypeName);

    // Build cleaned customFieldValues map (also include any pending inline field if typed)
    const cleanedCustomValues: Record<string, string> = {};
    Object.entries(customFieldValues).forEach(([k, v]) => {
      if (k.trim() && String(v || '').trim()) {
        cleanedCustomValues[k.trim()] = String(v).trim();
      }
    });
    if (inlineNewFieldLabel.trim() && inlineNewFieldValue.trim()) {
      cleanedCustomValues[inlineNewFieldLabel.trim()] = inlineNewFieldValue.trim();
    }

    // Never enforce custom technical / DP field validation when registering Main Projects, Sub-Projects, or New Connection Projects in Project Registry
    if (!isNcMode && projectScope === 'individual') {
      for (const cf of effCustomFields) {
        if (cf.required && !cleanedCustomValues[cf.label]?.trim()) {
          setFormError(`Please enter a value for required field "${cf.label}".`);
          return;
        }
      }
    }

    const finalCustomFieldValues =
      !isNcMode && Object.keys(cleanedCustomValues).length > 0 ? cleanedCustomValues : undefined;

    if (projectScope === 'sub' && !parentProjectId) {
      setFormError('Please select the Parent Major / Main Project for this Sub-Project.');
      return;
    }

    if (branchSites.length > 0 && !assignedSiteId) {
      setFormError('Please select the Assigned Site Branch for this project.');
      return;
    }

    if (editingProject && !canUserManageProject(editingProject)) {
      setFormError('Branch Permission Restriction: You can only edit projects assigned to your Site Branch.');
      return;
    }

    if (!isAllSitesAdmin) {
      if (!resolvedBranchId || resolvedBranchId === 'ALL_AREAS' || !userHasSiteAccess(currentUser, resolvedBranchId, activeSites)) {
        setFormError(
          'Branch Permission Restriction: You can only register or edit approved projects for your own assigned Site Branch.'
        );
        return;
      }
    }

    const parentObjForDefaults =
      projectScope === 'sub' ? activeProjects.find((p) => p.id === parentProjectId) : undefined;
    const autoSubFallback =
      projectScope === 'sub'
        ? buildAutoAreaSubProjectFields(parentObjForDefaults, assignedSiteId)
        : null;

    const effectiveProjectId =
      projectId.trim() ||
      autoSubFallback?.subProjectId ||
      (projectScope === 'main' ? getNextMainProjectSeq().projectId : getNextIndividualProjectSeq().projectId);
    const effectiveProjectName =
      projectName.trim() ||
      autoSubFallback?.subProjectName ||
      (selectedBranchObj ? `${selectedBranchObj.name} — ${parentObjForDefaults?.projectName || pTypeName || 'Sub-Project'}` : '');

    if (!effectiveProjectId || !effectiveProjectName) {
      setFormError('Project Name is required.');
      return;
    }
    if (effectiveProjectId !== projectId) setProjectId(effectiveProjectId);
    if (effectiveProjectName !== projectName) setProjectName(effectiveProjectName);

    // STRICT APPROVAL GATE: Only Approved / Passed / Ready to Implement projects with Official Reference No allowed
    if (!approvalStage || !PROJECT_APPROVAL_STAGES.includes(approvalStage)) {
      setFormError(
        'Approval Stage is mandatory: Only projects in "Approved", "Passed", or "Ready to Implement" stage can be registered.'
      );
      return;
    }

    const cleanReferenceNo = referenceNo.trim();
    if (!cleanReferenceNo || cleanReferenceNo.length < 2) {
      setFormError(
        'Official Reference / Approval No is mandatory (e.g., PO, Work Order, Estimate, or Approval Ref No) to guarantee project transparency.'
      );
      return;
    }

    if (!editingProject && !approvalConfirmed) {
      setFormError(
        'Please tick the confirmation checkbox verifying that this project is officially Approved / Passed / Ready to Implement with a valid Reference No.'
      );
      return;
    }

    const requiresDistrictAndSubArea = !isNcMode && projectScope === 'individual';
    if (requiresDistrictAndSubArea) {
      if (!district.trim()) {
        setFormError('District is required.');
        return;
      }
      if (!subArea.trim()) {
        setFormError('Sub Area is required.');
        return;
      }
    }

    if (customerPhone.trim()) {
      const mobileCheck = analyzeCountryPhone(customerPhone, {
        tenantCountry: phoneCountry || currentTenant?.country,
        currencySymbol: config?.currencySymbol || currentTenant?.currencySymbol,
      });
      if (!mobileCheck.isValid) {
        setFormError(
          mobileCheck.error ||
            `Customer Phone requires ${mobileCheck.expectedTotalDigits} digits for ${mobileCheck.country.name} (${mobileCheck.country.dialCode}).`
        );
        return;
      }
    }

    const parentObj =
      projectScope === 'sub' ? activeProjects.find((p) => p.id === parentProjectId) : undefined;

    // If user linked a Sub-Project to an existing Individual project, promote that parent to 'main'
    // Also ensure the parent project has the assignedSiteId if it was missing and user has permission to manage parentObj
    if (projectScope === 'sub' && parentObj && canUserManageProject(parentObj)) {
      const parentUpdates: Partial<Project> = {};
      if (parentObj.projectScope !== 'main') {
        parentUpdates.projectScope = 'main';
      }
      if (!parentObj.siteId && resolvedBranchId) {
        parentUpdates.siteId = resolvedBranchId;
        parentUpdates.siteName = resolvedBranchName;
      }
      if (Object.keys(parentUpdates).length > 0) {
        updateProject(parentObj.id, parentUpdates);
      }
    }

    if (editingProject) {
      updateProject(editingProject.id, {
        projectId: effectiveProjectId.toUpperCase(),
        projectName: effectiveProjectName,
        projectScope,
        parentProjectId: projectScope === 'sub' ? parentObj?.id : undefined,
        parentProjectCode: projectScope === 'sub' ? parentObj?.projectId : undefined,
        parentProjectName: projectScope === 'sub' ? parentObj?.projectName : undefined,
        siteId: resolvedBranchId,
        siteName: resolvedBranchName,
        customerName: customerName.trim() || undefined,
        customerPhone: !isNcMode && customerPhone.trim() ? customerPhone.trim() : undefined,
        siteIdentifier: !isNcMode && siteIdentifier.trim() ? siteIdentifier.trim().toUpperCase() : undefined,
        projectTypeId: projectTypeId || undefined,
        projectTypeName: pTypeName || undefined,
        referenceNo: cleanReferenceNo,
        approvalStage,
        approvalConfirmed: true,
        status: projectStatus,
        reconciliationStage: reconciliationStage || undefined,
        clientProjectManager: clientProjectManager.trim() || undefined,
        district: requiresDistrictAndSubArea
          ? district.trim()
          : district.trim() ||
            (isAllAreasBranch ? 'ALL AREAS' : selectedBranchObj?.location || selectedBranchObj?.name || ''),
        subArea: requiresDistrictAndSubArea
          ? subArea.trim()
          : subArea.trim() || (selectedBranchObj?.name || ''),
        customFieldValues: finalCustomFieldValues,
      });

      // If this is a Main Project, sync the assigned Site Branch to child Sub-Projects (if specific branch, or if child has no branch)
      if (projectScope === 'main' && resolvedBranchId) {
        activeProjects
          .filter((sp) => sp.parentProjectId === editingProject.id)
          .forEach((sp) => {
            if (!isAllAreasBranch || !sp.siteId) {
              updateProject(sp.id, {
                siteId: resolvedBranchId,
                siteName: resolvedBranchName,
              });
            }
          });
      }

      showToast(`Project "${effectiveProjectName}" updated successfully (Ref: ${cleanReferenceNo} · ${approvalStage}).`);
    } else {
      const createdMainOrProj = addProject({
        projectId: effectiveProjectId.toUpperCase(),
        projectName: effectiveProjectName,
        projectScope,
        parentProjectId: projectScope === 'sub' ? parentObj?.id : undefined,
        parentProjectCode: projectScope === 'sub' ? parentObj?.projectId : undefined,
        parentProjectName: projectScope === 'sub' ? parentObj?.projectName : undefined,
        siteId: resolvedBranchId,
        siteName: resolvedBranchName,
        customerName: customerName.trim() || undefined,
        customerPhone: !isNcMode && customerPhone.trim() ? customerPhone.trim() : undefined,
        siteIdentifier: !isNcMode && siteIdentifier.trim() ? siteIdentifier.trim().toUpperCase() : undefined,
        projectTypeId: projectTypeId || undefined,
        projectTypeName: pTypeName || undefined,
        referenceNo: cleanReferenceNo,
        approvalStage,
        approvalConfirmed: true,
        reconciliationStage: undefined,
        clientProjectManager: clientProjectManager.trim() || undefined,
        district: requiresDistrictAndSubArea
          ? district.trim()
          : district.trim() ||
            (isAllAreasBranch ? 'ALL AREAS' : selectedBranchObj?.location || selectedBranchObj?.name || ''),
        subArea: requiresDistrictAndSubArea
          ? subArea.trim()
          : subArea.trim() || (selectedBranchObj?.name || ''),
        customFieldValues: finalCustomFieldValues,
        status: 'Active',
      });

      // If creating a Major / Main Project and user added quick initial Sub-Projects, register them too!
      let createdSubCount = 0;
      if (projectScope === 'main' && initialSubProjects.length > 0) {
        initialSubProjects.forEach((sp, idx) => {
          if (!sp.subName.trim()) return;
          createdSubCount++;
          const subCode = `${createdMainOrProj.projectId}-SUB-${String(idx + 1).padStart(4, '0')}`;
          addProject({
            projectId: subCode,
            projectName: sp.subName.trim(),
            projectScope: 'sub',
            parentProjectId: createdMainOrProj.id,
            parentProjectCode: createdMainOrProj.projectId,
            parentProjectName: createdMainOrProj.projectName,
            siteId: resolvedBranchId,
            siteName: resolvedBranchName,
            customerName: customerName.trim() || undefined,
            customerPhone: customerPhone.trim() || undefined,
            siteIdentifier: sp.siteId.trim().toUpperCase() || undefined,
            projectTypeId: projectTypeId || undefined,
            projectTypeName: pTypeName || undefined,
            referenceNo: cleanReferenceNo,
            approvalStage,
            approvalConfirmed: true,
            district:
              district.trim() ||
              (isAllAreasBranch ? 'ALL AREAS' : selectedBranchObj?.location || selectedBranchObj?.name || ''),
            subArea: sp.subArea.trim() || subArea.trim(),
            customFieldValues: finalCustomFieldValues,
            status: 'Active',
          });
        });
      }

      if (projectScope === 'main' && createdSubCount > 0) {
        showToast(
          `Major Project "${projectName}" and ${createdSubCount} Sub-Project(s) registered under ${selectedBranchObj?.name || 'Site Branch'}!`
        );
      } else if (projectScope === 'sub' && parentObj) {
        showToast(
          `Sub-Project "${projectName}" registered under Main Project "${parentObj.projectName}" (${selectedBranchObj?.name || 'Site Branch'}).`
        );
      } else {
        showToast(`Project "${projectName}" registered under ${selectedBranchObj?.name || 'Site Branch'} successfully.`);
      }
    }

    setShowAddModal(false);
  };

  // Apply an international industry section preset inside the Create/Edit Section modal
  const applySectionIndustryPreset = (
    presetKey: SectionIndustryPreset,
    preserveExistingIdentity = false
  ) => {
    const preset = INDUSTRY_SECTION_PRESETS[presetKey] || INDUSTRY_SECTION_PRESETS.standard;
    setSectionIndustryPreset(presetKey);
    setSectionWorkflowMode(preset.defaultWorkflowMode);
    setSectionCoreLabels({ ...preset.coreFieldLabels });
    setSectionCustomFields(preset.defaultCustomFields.map((f) => ({ ...f })));
    if (!preserveExistingIdentity) {
      setSectionName(
        presetKey === 'standard' ? '' : preset.defaultSectionName
      );
      setSectionCode(
        presetKey === 'standard'
          ? `SEC-${String(activeProjectTypes.length + 1).padStart(4, '0')}`
          : preset.defaultCode
      );
      setSectionDescription(preset.defaultDescription);
      setSectionColor(preset.defaultColor);
    }
  };

  // Section / Type Handlers (Main Admin Only)
  const handleOpenAddSectionModal = (
    presetMode?: SectionIndustryPreset | 'new_connection'
  ) => {
    if (!isMainAdmin) return;
    setEditingSection(null);
    const effectiveMode = presetMode ?? activeIndustryProfile.defaultSectionPreset;
    const resolvedPreset: SectionIndustryPreset =
      effectiveMode === 'new_connection' ? 'telecom_nc' : effectiveMode;
    applySectionIndustryPreset(resolvedPreset, false);
    setNewCustomFieldLabel('');
    setNewCustomFieldPlaceholder('');
    setNewCustomFieldRequired(false);
    setShowEditCoreLabelsInSectionModal(false);
    setIsIndustryDropdownOpen(false);
    setSectionError('');
    setShowSectionModal(true);
  };

  const handleOpenEditSectionModal = (pt: ProjectType) => {
    if (!isMainAdmin) return;
    setEditingSection(pt);
    const inferredPreset = inferSectionIndustryPreset(pt);
    setSectionName(pt.name);
    setSectionCode(pt.code || '');
    setSectionDescription(pt.description || '');
    setSectionColor(pt.color || 'emerald');
    setSectionIndustryPreset(inferredPreset);
    setSectionWorkflowMode(isTelecomNewConnectionSection(pt) ? 'new_connection' : 'standard');
    setSectionCoreLabels({ ...getEffectiveSectionCoreLabels(pt) });
    setSectionCustomFields(getEffectiveSectionCustomFields(pt).map((f) => ({ ...f })));
    setNewCustomFieldLabel('');
    setNewCustomFieldPlaceholder('');
    setNewCustomFieldRequired(false);
    setShowEditCoreLabelsInSectionModal(false);
    setIsIndustryDropdownOpen(false);
    setSectionError('');
    setShowSectionModal(true);
  };

  const handleAddFieldToSectionModal = () => {
    const cleanLabel = newCustomFieldLabel.trim();
    if (!cleanLabel) {
      setSectionError('Please enter a Field Name / Label before clicking "+ Add Field".');
      return;
    }
    if (sectionCustomFields.some((f) => f.label.trim().toLowerCase() === cleanLabel.toLowerCase())) {
      setSectionError(`Field "${cleanLabel}" is already in this section's field list.`);
      return;
    }
    setSectionError('');
    const newField: SectionCustomFieldDef = {
      id: `cf-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      label: cleanLabel,
      placeholder: newCustomFieldPlaceholder.trim() || `Enter ${cleanLabel}`,
      required: newCustomFieldRequired,
    };
    setSectionCustomFields((prev) => [...prev, newField]);
    setNewCustomFieldLabel('');
    setNewCustomFieldPlaceholder('');
    setNewCustomFieldRequired(false);
  };

  const handleSaveSection = (e: React.FormEvent) => {
    e.preventDefault();
    if (!isMainAdmin) return;
    setSectionError('');

    if (!sectionName.trim()) {
      setSectionError('Please provide a section name.');
      return;
    }

    // If user typed a field name into the "+ Add Field" input box and didn't click "+ Add Field" yet, include it automatically
    let finalCustomFields = [...sectionCustomFields];
    if (newCustomFieldLabel.trim()) {
      const cleanLabel = newCustomFieldLabel.trim();
      if (!finalCustomFields.some((f) => f.label.trim().toLowerCase() === cleanLabel.toLowerCase())) {
        finalCustomFields.push({
          id: `cf-${Date.now()}`,
          label: cleanLabel,
          placeholder: newCustomFieldPlaceholder.trim() || `Enter ${cleanLabel}`,
          required: newCustomFieldRequired,
        });
      }
    }

    if (editingSection) {
      updateProjectType(editingSection.id, {
        name: sectionName.trim(),
        code: sectionCode.trim().toUpperCase() || undefined,
        description: sectionDescription.trim() || undefined,
        color: sectionColor,
        workflowMode: sectionWorkflowMode,
        industryPreset: sectionIndustryPreset,
        coreFieldLabels: sectionCoreLabels,
        customFields: finalCustomFields,
      });
      showToast(
        `Project Section "${sectionName}" updated with ${finalCustomFields.length} custom/international field(s).`
      );
    } else {
      addProjectType({
        name: sectionName.trim(),
        code: sectionCode.trim().toUpperCase() || undefined,
        description: sectionDescription.trim() || undefined,
        color: sectionColor,
        workflowMode: sectionWorkflowMode,
        industryPreset: sectionIndustryPreset,
        coreFieldLabels: sectionCoreLabels,
        customFields: finalCustomFields,
        templateItems: [],
      });
      showToast(
        `Project Section "${sectionName}" created with ${finalCustomFields.length} custom/international field(s).`
      );
    }

    setShowSectionModal(false);
  };

  // Material Template Handlers (Main Admin Only)
  const handleOpenTemplateModal = (pt: ProjectType) => {
    if (!isMainAdmin) return;
    setTemplateSection(pt);
    setTemplateError('');
    const existing: Array<{ itemId: string; suggestedQty: number | '' }> = (pt.templateItems || []).map((t) => ({
      itemId: t.itemId,
      suggestedQty: typeof t.suggestedQty === 'number' ? t.suggestedQty : '',
    }));
    setTemplateRows(existing.length > 0 ? existing : [{ itemId: activeItems[0]?.id || '', suggestedQty: '' }]);
    setShowTemplateModal(true);
  };

  const handleSaveTemplate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!isMainAdmin || !templateSection) return;

    const validItems: ProjectTypeTemplateItem[] = [];
    const seen = new Set<string>();

    for (let i = 0; i < templateRows.length; i++) {
      const r = templateRows[i];
      if (!r.itemId) continue;
      if (seen.has(r.itemId)) {
        setTemplateError(`Duplicate items detected in template. Please combine rows.`);
        return;
      }
      seen.add(r.itemId);
      validItems.push({
        itemId: r.itemId,
        suggestedQty: Number(r.suggestedQty) > 0 ? Number(r.suggestedQty) : undefined,
      });
    }

    saveProjectTypeTemplate(templateSection.id, validItems);
    showToast(`Saved ${validItems.length} template item(s) for section "${templateSection.name}".`);
    setShowTemplateModal(false);
  };

  // Download Sample CSV Template
  const handleDownloadSampleCsv = () => {
    const csvContent =
      'Project ID,Project Name,Section Name,Reference No,District,Sub Area,Scope (individual/main/sub),Parent Project ID,Approval Stage (Approved/Passed/Ready to Implement)\n' +
      'MAJ-2026-100,Kandy District Fiber Rollout Phase 1,Telecom Cable Development,WO-2026-8800,Kandy,Kandy Metro,main,,Approved\n' +
      'MAJ-2026-100-SUB-01,Peradeniya Feeder Sector A,Telecom Cable Development,WO-2026-8800,Kandy,Peradeniya,sub,MAJ-2026-100,Ready to Implement\n' +
      'MAJ-2026-100-SUB-02,Katugastota Spur Sector B,Telecom Cable Development,WO-2026-8800,Kandy,Katugastota,sub,MAJ-2026-100,Passed\n' +
      'PRJ-2026-104,Dehiwala Standalone Rectification,Maintenance & Fault Rectification,EST-APP-9210,Colombo,Dehiwala Base,individual,,Approved';

    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.setAttribute('href', url);
    link.setAttribute('download', 'Project_Import_Template.csv');
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  // Export current projects to CSV
  const handleExportProjectsCsv = () => {
    if (activeProjects.length === 0) {
      showToast('No projects available to export.');
      return;
    }

    const rows = activeProjects.map((p) => {
      const effScope = getEffectiveScope(p);
      return {
        'Project ID': p.projectId,
        'Project Name': p.projectName,
        'Structure Type':
          effScope === 'main'
            ? 'Major / Main Project'
            : effScope === 'sub'
            ? 'Sub-Project'
            : 'Individual Project',
        'Parent Main Project': p.parentProjectName || p.parentProjectCode || '',
        'Section / Type': p.projectTypeName || 'Standard',
        'Approval Stage': p.approvalStage || 'Legacy / Unspecified',
        'Reference No': p.referenceNo || '',
        District: p.district || '',
        'Sub Area': p.subArea || '',
        'Created Date': p.createdAt ? new Date(p.createdAt).toLocaleDateString() : '',
      };
    });

    exportToCsv('Projects_List', rows);
  };

  // Import from CSV (strictly validates Registered Section, Official Reference No, and Approved/Passed/Ready to Implement Stage)
  const handleCsvFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      const text = event.target?.result as string;
      if (!text) return;

      const lines = text
        .split(/\r?\n/)
        .map((l) => l.trim())
        .filter((l) => l.length > 0);

      if (lines.length <= 1) {
        showToast('CSV file appears empty or only contains a header.');
        return;
      }

      const headerLine = lines[0].toLowerCase();
      const hasExpectedCols =
        headerLine.includes('project id') || headerLine.includes('project name');

      const parsedRows: Array<Omit<Project, 'id' | 'createdAt' | 'isDeleted' | 'deletedAt' | 'deletedBy'>> = [];
      let skippedCount = 0;
      const startIndex = hasExpectedCols ? 1 : 0;

      const normalizeStage = (raw: string): ProjectApprovalStage | null => {
        const lower = raw.trim().toLowerCase();
        if (lower === 'approved') return 'Approved';
        if (lower === 'passed') return 'Passed';
        if (lower === 'ready to implement' || lower === 'ready_to_implement' || lower === 'ready') {
          return 'Ready to Implement';
        }
        return null;
      };

      for (let i = startIndex; i < lines.length; i++) {
        const rawLine = lines[i];
        const cols: string[] = [];
        let curr = '';
        let inQuotes = false;

        for (let c = 0; c < rawLine.length; c++) {
          const char = rawLine[c];
          if (char === '"') {
            inQuotes = !inQuotes;
          } else if (char === ',' && !inQuotes) {
            cols.push(curr.trim());
            curr = '';
          } else {
            curr += char;
          }
        }
        cols.push(curr.trim());

        const pId = (cols[0] || '').replace(/^"|"$/g, '').trim();
        const pName = (cols[1] || '').replace(/^"|"$/g, '').trim();
        const pSectionName = (cols[2] || '').replace(/^"|"$/g, '').trim();
        const pRef = (cols[3] || '').replace(/^"|"$/g, '').trim();
        const pDist = (cols[4] || '').replace(/^"|"$/g, '').trim();
        const pSub = (cols[5] || '').replace(/^"|"$/g, '').trim();
        const pScopeRaw = (cols[6] || '').replace(/^"|"$/g, '').trim().toLowerCase();
        const pParentCode = (cols[7] || '').replace(/^"|"$/g, '').trim().toUpperCase();
        const pStageRaw = (cols[8] || '').replace(/^"|"$/g, '').trim();

        const matchType = activeProjectTypes.find(
          (pt) => pt.name.toLowerCase() === pSectionName.toLowerCase()
        );
        const validStage = normalizeStage(pStageRaw);

        // Enforce: Project ID, Project Name, valid registered Section, Official Reference No, and Approved/Passed/Ready to Implement Stage
        if (!pId || !pName || !matchType || !pRef || pRef.length < 2 || !validStage) {
          skippedCount++;
          continue;
        }

        const scopeVal: ProjectScope =
          pScopeRaw === 'main' ? 'main' : pScopeRaw === 'sub' ? 'sub' : 'individual';
        const matchedParent = pParentCode
          ? activeProjects.find((ap) => ap.projectId.toUpperCase() === pParentCode)
          : undefined;

        const defaultImportBranch =
          accessibleBranchSites.find(
            (b) =>
              pDist &&
              (b.name.trim().toLowerCase().includes(pDist.toLowerCase()) ||
                pDist.toLowerCase().includes(b.name.trim().toLowerCase()))
          ) ||
          accessibleBranchSites.find((b) => b.id === userDefaultBranchSiteId) ||
          accessibleBranchSites[0];

        if (!isAllSitesAdmin && !defaultImportBranch) {
          skippedCount++;
          continue;
        }

        const existingMatch = activeProjects.find((ap) => ap.projectId.toUpperCase() === pId.toUpperCase());
        if (existingMatch && !canUserManageProject(existingMatch)) {
          skippedCount++;
          continue;
        }

        parsedRows.push({
          projectId: pId.toUpperCase(),
          projectName: pName,
          projectScope: scopeVal,
          parentProjectId: matchedParent?.id,
          parentProjectCode: matchedParent?.projectId || (pParentCode || undefined),
          parentProjectName: matchedParent?.projectName,
          siteId: defaultImportBranch?.id || (isAllSitesAdmin ? 'ALL_AREAS' : undefined),
          siteName: defaultImportBranch?.name || (isAllSitesAdmin ? 'ALL AREAS' : undefined),
          projectTypeId: matchType.id,
          projectTypeName: matchType.name,
          referenceNo: pRef,
          approvalStage: validStage,
          approvalConfirmed: true,
          district: pDist || defaultImportBranch?.location || defaultImportBranch?.name || '',
          subArea: pSub || defaultImportBranch?.name || '',
          status: 'Active',
        });
      }

      if (parsedRows.length === 0) {
        showToast(
          'No valid rows imported. Every CSV row must include a registered Section Name, Official Reference No, and Approval Stage (Approved / Passed / Ready to Implement).'
        );
        if (fileInputRef.current) fileInputRef.current.value = '';
        return;
      }

      const result = bulkImportProjects(parsedRows);
      showToast(
        skippedCount > 0
          ? `Imported ${result.added} new / updated ${result.updated} projects. Skipped ${skippedCount} row(s) missing valid Section, Reference No, or Approved/Passed/Ready to Implement stage.`
          : `Imported ${result.added} new projects, updated ${result.updated} existing.`
      );
      if (fileInputRef.current) fileInputRef.current.value = '';
    };

    reader.readAsText(file);
  };

  const getColorBadge = (color?: string) => {
    switch (color) {
      case 'emerald':
        return 'bg-emerald-50 text-emerald-700 border-emerald-200';
      case 'blue':
        return 'bg-blue-50 text-blue-700 border-blue-200';
      case 'purple':
        return 'bg-purple-50 text-purple-700 border-purple-200';
      case 'amber':
        return 'bg-amber-50 text-amber-700 border-amber-200';
      case 'rose':
        return 'bg-rose-50 text-rose-700 border-rose-200';
      case 'teal':
        return 'bg-teal-50 text-teal-700 border-teal-200';
      case 'indigo':
        return 'bg-indigo-50 text-indigo-700 border-indigo-200';
      default:
        return 'bg-slate-100 text-slate-700 border-slate-200';
    }
  };

  const resolveSectionHubPalette = (
    color?: string,
    preset?: SectionIndustryPreset,
    fallbackIndex = 0
  ) => {
    type HubPaletteKey = 'emerald' | 'blue' | 'indigo' | 'teal' | 'amber' | 'purple' | 'rose';
    const palettes: Record<
      HubPaletteKey,
      {
        topBar: string;
        unselectedCard: string;
        selectedCard: string;
        iconTile: string;
        iconTileSelected: string;
        codeText: string;
        codeTextSelected: string;
        countText: string;
        barTrack: string;
        barFill: string;
        barFillSelected: string;
        openBtn: string;
        openBtnSelected: string;
        addBtn: string;
        addBtnSelected: string;
      }
    > = {
      emerald: {
        topBar: 'from-emerald-400 via-teal-500 to-emerald-600',
        unselectedCard:
          'bg-gradient-to-br from-white via-white to-emerald-50/75 border-slate-200/90 hover:border-emerald-300 text-slate-900',
        selectedCard:
          'bg-gradient-to-br from-[#052e2b] via-[#064e3b] to-[#042f2e] border-emerald-400/70 text-white ring-2 ring-emerald-400/35 shadow-[0_16px_34px_-12px_rgba(6,78,59,0.5)]',
        iconTile:
          'bg-gradient-to-br from-emerald-500 to-teal-600 text-white shadow-[0_6px_14px_-4px_rgba(16,185,129,0.45)]',
        iconTileSelected: 'bg-white/15 text-emerald-200 border border-emerald-300/35',
        codeText: 'text-emerald-700',
        codeTextSelected: 'text-emerald-300',
        countText: 'text-emerald-950',
        barTrack: 'bg-emerald-100/80',
        barFill: 'bg-gradient-to-r from-emerald-500 to-teal-500',
        barFillSelected: 'bg-gradient-to-r from-emerald-300 to-teal-200',
        openBtn:
          'bg-slate-100/90 hover:bg-emerald-50 text-slate-700 hover:text-emerald-800 border border-slate-200/80 hover:border-emerald-200',
        openBtnSelected: 'bg-white/15 hover:bg-white/20 text-white border border-white/20',
        addBtn:
          'bg-emerald-600 hover:bg-emerald-700 text-white shadow-[0_4px_12px_-3px_rgba(5,150,105,0.45)]',
        addBtnSelected: 'bg-emerald-400 hover:bg-emerald-300 text-slate-950 shadow-xs',
      },
      blue: {
        topBar: 'from-sky-400 via-blue-500 to-indigo-600',
        unselectedCard:
          'bg-gradient-to-br from-white via-white to-sky-50/75 border-slate-200/90 hover:border-sky-300 text-slate-900',
        selectedCard:
          'bg-gradient-to-br from-[#0b1f4b] via-[#123374] to-[#081636] border-sky-400/70 text-white ring-2 ring-sky-400/35 shadow-[0_16px_34px_-12px_rgba(14,116,220,0.45)]',
        iconTile:
          'bg-gradient-to-br from-blue-600 to-sky-500 text-white shadow-[0_6px_14px_-4px_rgba(37,99,235,0.45)]',
        iconTileSelected: 'bg-white/15 text-sky-200 border border-sky-300/35',
        codeText: 'text-blue-700',
        codeTextSelected: 'text-sky-300',
        countText: 'text-slate-900',
        barTrack: 'bg-sky-100/85',
        barFill: 'bg-gradient-to-r from-blue-600 to-sky-500',
        barFillSelected: 'bg-gradient-to-r from-sky-300 to-cyan-200',
        openBtn:
          'bg-slate-100/90 hover:bg-sky-50 text-slate-700 hover:text-blue-800 border border-slate-200/80 hover:border-sky-200',
        openBtnSelected: 'bg-white/15 hover:bg-white/20 text-white border border-white/20',
        addBtn:
          'bg-blue-600 hover:bg-blue-700 text-white shadow-[0_4px_12px_-3px_rgba(37,99,235,0.45)]',
        addBtnSelected: 'bg-sky-400 hover:bg-sky-300 text-slate-950 shadow-xs',
      },
      indigo: {
        topBar: 'from-indigo-400 via-violet-500 to-indigo-600',
        unselectedCard:
          'bg-gradient-to-br from-white via-white to-indigo-50/75 border-slate-200/90 hover:border-indigo-300 text-slate-900',
        selectedCard:
          'bg-gradient-to-br from-[#1b1a55] via-[#2b2778] to-[#13123d] border-indigo-400/70 text-white ring-2 ring-indigo-400/35 shadow-[0_16px_34px_-12px_rgba(79,70,229,0.48)]',
        iconTile:
          'bg-gradient-to-br from-indigo-600 to-violet-600 text-white shadow-[0_6px_14px_-4px_rgba(79,70,229,0.45)]',
        iconTileSelected: 'bg-white/15 text-indigo-200 border border-indigo-300/35',
        codeText: 'text-indigo-700',
        codeTextSelected: 'text-indigo-200',
        countText: 'text-indigo-950',
        barTrack: 'bg-indigo-100/85',
        barFill: 'bg-gradient-to-r from-indigo-500 to-violet-500',
        barFillSelected: 'bg-gradient-to-r from-indigo-300 to-violet-200',
        openBtn:
          'bg-slate-100/90 hover:bg-indigo-50 text-slate-700 hover:text-indigo-800 border border-slate-200/80 hover:border-indigo-200',
        openBtnSelected: 'bg-white/15 hover:bg-white/20 text-white border border-white/20',
        addBtn:
          'bg-indigo-600 hover:bg-indigo-700 text-white shadow-[0_4px_12px_-3px_rgba(79,70,229,0.45)]',
        addBtnSelected: 'bg-indigo-300 hover:bg-indigo-200 text-slate-950 shadow-xs',
      },
      teal: {
        topBar: 'from-teal-400 via-cyan-500 to-teal-600',
        unselectedCard:
          'bg-gradient-to-br from-white via-white to-teal-50/75 border-slate-200/90 hover:border-teal-300 text-slate-900',
        selectedCard:
          'bg-gradient-to-br from-[#082f36] via-[#0f4c56] to-[#052026] border-teal-400/70 text-white ring-2 ring-teal-400/35 shadow-[0_16px_34px_-12px_rgba(13,148,136,0.48)]',
        iconTile:
          'bg-gradient-to-br from-teal-600 to-cyan-600 text-white shadow-[0_6px_14px_-4px_rgba(13,148,136,0.45)]',
        iconTileSelected: 'bg-white/15 text-teal-200 border border-teal-300/35',
        codeText: 'text-teal-700',
        codeTextSelected: 'text-teal-200',
        countText: 'text-teal-950',
        barTrack: 'bg-teal-100/85',
        barFill: 'bg-gradient-to-r from-teal-500 to-cyan-500',
        barFillSelected: 'bg-gradient-to-r from-teal-300 to-cyan-200',
        openBtn:
          'bg-slate-100/90 hover:bg-teal-50 text-slate-700 hover:text-teal-800 border border-slate-200/80 hover:border-teal-200',
        openBtnSelected: 'bg-white/15 hover:bg-white/20 text-white border border-white/20',
        addBtn:
          'bg-teal-600 hover:bg-teal-700 text-white shadow-[0_4px_12px_-3px_rgba(13,148,136,0.45)]',
        addBtnSelected: 'bg-teal-300 hover:bg-teal-200 text-slate-950 shadow-xs',
      },
      amber: {
        topBar: 'from-amber-400 via-orange-500 to-amber-600',
        unselectedCard:
          'bg-gradient-to-br from-white via-white to-amber-50/75 border-slate-200/90 hover:border-amber-300 text-slate-900',
        selectedCard:
          'bg-gradient-to-br from-[#3b1c08] via-[#5c2b0c] to-[#291205] border-amber-400/70 text-white ring-2 ring-amber-400/35 shadow-[0_16px_34px_-12px_rgba(180,83,9,0.5)]',
        iconTile:
          'bg-gradient-to-br from-amber-500 to-orange-600 text-white shadow-[0_6px_14px_-4px_rgba(217,119,6,0.45)]',
        iconTileSelected: 'bg-white/15 text-amber-200 border border-amber-300/35',
        codeText: 'text-amber-800',
        codeTextSelected: 'text-amber-300',
        countText: 'text-amber-950',
        barTrack: 'bg-amber-100/85',
        barFill: 'bg-gradient-to-r from-amber-500 to-orange-500',
        barFillSelected: 'bg-gradient-to-r from-amber-300 to-yellow-200',
        openBtn:
          'bg-slate-100/90 hover:bg-amber-50 text-slate-700 hover:text-amber-900 border border-slate-200/80 hover:border-amber-200',
        openBtnSelected: 'bg-white/15 hover:bg-white/20 text-white border border-white/20',
        addBtn:
          'bg-amber-600 hover:bg-amber-700 text-white shadow-[0_4px_12px_-3px_rgba(217,119,6,0.45)]',
        addBtnSelected: 'bg-amber-400 hover:bg-amber-300 text-slate-950 shadow-xs',
      },
      purple: {
        topBar: 'from-purple-400 via-fuchsia-500 to-violet-600',
        unselectedCard:
          'bg-gradient-to-br from-white via-white to-purple-50/75 border-slate-200/90 hover:border-purple-300 text-slate-900',
        selectedCard:
          'bg-gradient-to-br from-[#2b1047] via-[#41186b] to-[#1d0a33] border-purple-400/70 text-white ring-2 ring-purple-400/35 shadow-[0_16px_34px_-12px_rgba(126,34,206,0.5)]',
        iconTile:
          'bg-gradient-to-br from-purple-600 to-fuchsia-600 text-white shadow-[0_6px_14px_-4px_rgba(147,51,234,0.45)]',
        iconTileSelected: 'bg-white/15 text-purple-200 border border-purple-300/35',
        codeText: 'text-purple-700',
        codeTextSelected: 'text-purple-200',
        countText: 'text-purple-950',
        barTrack: 'bg-purple-100/85',
        barFill: 'bg-gradient-to-r from-purple-500 to-fuchsia-500',
        barFillSelected: 'bg-gradient-to-r from-purple-300 to-fuchsia-200',
        openBtn:
          'bg-slate-100/90 hover:bg-purple-50 text-slate-700 hover:text-purple-800 border border-slate-200/80 hover:border-purple-200',
        openBtnSelected: 'bg-white/15 hover:bg-white/20 text-white border border-white/20',
        addBtn:
          'bg-purple-600 hover:bg-purple-700 text-white shadow-[0_4px_12px_-3px_rgba(147,51,234,0.45)]',
        addBtnSelected: 'bg-purple-300 hover:bg-purple-200 text-slate-950 shadow-xs',
      },
      rose: {
        topBar: 'from-rose-400 via-pink-500 to-rose-600',
        unselectedCard:
          'bg-gradient-to-br from-white via-white to-rose-50/75 border-slate-200/90 hover:border-rose-300 text-slate-900',
        selectedCard:
          'bg-gradient-to-br from-[#3f0d20] via-[#661433] to-[#2b0815] border-rose-400/70 text-white ring-2 ring-rose-400/35 shadow-[0_16px_34px_-12px_rgba(190,18,60,0.5)]',
        iconTile:
          'bg-gradient-to-br from-rose-600 to-pink-600 text-white shadow-[0_6px_14px_-4px_rgba(225,29,72,0.45)]',
        iconTileSelected: 'bg-white/15 text-rose-200 border border-rose-300/35',
        codeText: 'text-rose-700',
        codeTextSelected: 'text-rose-200',
        countText: 'text-rose-950',
        barTrack: 'bg-rose-100/85',
        barFill: 'bg-gradient-to-r from-rose-500 to-pink-500',
        barFillSelected: 'bg-gradient-to-r from-rose-300 to-pink-200',
        openBtn:
          'bg-slate-100/90 hover:bg-rose-50 text-slate-700 hover:text-rose-800 border border-slate-200/80 hover:border-rose-200',
        openBtnSelected: 'bg-white/15 hover:bg-white/20 text-white border border-white/20',
        addBtn:
          'bg-rose-600 hover:bg-rose-700 text-white shadow-[0_4px_12px_-3px_rgba(225,29,72,0.45)]',
        addBtnSelected: 'bg-rose-300 hover:bg-rose-200 text-slate-950 shadow-xs',
      },
    };

    const validKeys: HubPaletteKey[] = [
      'emerald',
      'blue',
      'indigo',
      'teal',
      'amber',
      'purple',
      'rose',
    ];
    if (color && validKeys.includes(color as HubPaletteKey)) {
      return palettes[color as HubPaletteKey];
    }

    const presetColorMap: Partial<Record<SectionIndustryPreset, HubPaletteKey>> = {
      telecom_nc: 'emerald',
      water_project: 'blue',
      electric_project: 'amber',
      solar_project: 'purple',
      pantry_joinery: 'amber',
      ceiling_installation: 'indigo',
      landscaping_irrigation: 'emerald',
      aluminum_glazing: 'blue',
      hvac_cooling: 'teal',
      cctv_security: 'rose',
      civil_road: 'amber',
    };
    if (preset && presetColorMap[preset]) {
      return palettes[presetColorMap[preset]!];
    }

    return palettes[validKeys[fallbackIndex % validKeys.length]];
  };

  // Calculate project usage & Sub-Project breakdown for modal
  const viewingEffectiveScope = viewingProjectUsages ? getEffectiveScope(viewingProjectUsages) : 'individual';
  const viewingChildSubProjects = useMemo(() => {
    if (!viewingProjectUsages) return [];
    return activeProjects.filter((sp) => sp.parentProjectId === viewingProjectUsages.id);
  }, [viewingProjectUsages, activeProjects]);

  const projectUsagesForModal = useMemo(() => {
    if (!viewingProjectUsages) return [];
    const familyIds = new Set<string>([
      viewingProjectUsages.id,
      ...viewingChildSubProjects.map((sp) => sp.id),
    ]);
    return projectUsages.filter(
      (pu) => !pu.isDeleted && (familyIds.has(pu.projectId) || pu.parentProjectId === viewingProjectUsages.id)
    );
  }, [viewingProjectUsages, viewingChildSubProjects, projectUsages]);

  const modalFreeStockList = useMemo(() => {
    if (!viewingProjectUsages) return [];
    return getProjectFreeStockList(viewingProjectUsages.id);
  }, [viewingProjectUsages, getProjectFreeStockList]);

  const subProjectSummaryForModal = useMemo(() => {
    if (!viewingProjectUsages || viewingChildSubProjects.length === 0) return [];
    return viewingChildSubProjects.map((sp) => {
      const spUsages = projectUsages.filter((pu) => !pu.isDeleted && pu.projectId === sp.id);
      const itemsMap = new Map<string, number>();
      spUsages.forEach((u) => {
        u.items.forEach((row) => {
          itemsMap.set(
            row.itemId,
            (itemsMap.get(row.itemId) || 0) + Number(row.quantity || 0) + Number(row.wastageQuantity || 0)
          );
        });
      });
      return {
        subProject: sp,
        voucherCount: spUsages.length,
        itemsMap,
      };
    });
  }, [viewingProjectUsages, viewingChildSubProjects, projectUsages]);

  const teamUsageSummary = useMemo(() => {
    if (!viewingProjectUsages) return [];
    const map = new Map<string, { teamName: string; voucherCount: number; itemsMap: Map<string, number> }>();

    projectUsagesForModal.forEach((pu) => {
      const tId = pu.teamId || 'unknown';
      const existing = map.get(tId) || {
        teamName: pu.teamName || 'Unknown Team',
        voucherCount: 0,
        itemsMap: new Map<string, number>(),
      };
      existing.voucherCount++;
      pu.items.forEach((row) => {
        const curQty = existing.itemsMap.get(row.itemId) || 0;
        existing.itemsMap.set(
          row.itemId,
          curQty + Number(row.quantity || 0) + Number(row.wastageQuantity || 0)
        );
      });
      map.set(tId, existing);
    });

    return Array.from(map.values());
  }, [viewingProjectUsages, projectUsagesForModal]);

  return (
    <div className="space-y-6">
      {/* Toast Notification */}
      {toastMessage && (
        <div className="bg-emerald-800 text-white px-4 py-2.5 rounded-lg text-xs font-semibold flex items-center justify-between shadow-md">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-300" />
            <span>{toastMessage}</span>
          </div>
          <button onClick={() => setToastMessage(null)} className="text-emerald-200 hover:text-white">✕</button>
        </div>
      )}

      {/* Header Bar */}
      <div className="relative bg-gradient-to-r from-slate-900 via-emerald-950 to-slate-900 text-white rounded-2xl p-6 sm:p-7 border border-slate-800 shadow-sm overflow-hidden">
        <div className="absolute top-0 right-0 -mt-10 -mr-10 w-72 h-72 rounded-full bg-emerald-500/10 blur-3xl pointer-events-none" />
        <div className="absolute bottom-0 left-1/4 -mb-10 w-64 h-64 rounded-full bg-indigo-500/10 blur-3xl pointer-events-none" />

        <div className="relative z-10 flex flex-col xl:flex-row items-start xl:items-center justify-between gap-5">
          <div className="space-y-1.5 min-w-0 flex-1 max-w-2xl">
            <div className="inline-flex flex-wrap items-center gap-x-2 gap-y-0.5 px-3 py-1 rounded-full bg-emerald-500/15 text-emerald-300 border border-emerald-500/30 text-[11px] font-bold tracking-wider uppercase max-w-full">
              <span>Infrastructure Projects</span>
              <span aria-hidden="true" className="text-emerald-400/50">·</span>
              <span className="text-emerald-200">Main Projects, Sub-Projects & Standalone Registry</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight">
              {isMainAdmin ? 'Project Registry & New Section Registry' : 'Project Registry'}
            </h1>
            <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
              Manage <strong>Major / Main Projects</strong> (with shared Client Free Stock pools), linked <strong>Sub-Projects</strong> (for granular field usage tracking), and <strong>Individual Projects</strong>
              {isMainAdmin ? ' alongside custom BOM templates.' : ' under registered project sections.'}
            </p>
          </div>

          {/* Action Buttons: Row 1 = CSV Tools, Row 2 = Registry Creation Actions */}
          <div className="flex flex-col gap-2.5 w-full xl:w-auto xl:items-end shrink-0">
            <div className="flex flex-wrap items-center gap-2.5 xl:justify-end">
              <SplitActionButton
                tone="slate"
                icon={Download}
                onClick={handleDownloadSampleCsv}
                title="Download CSV Template with sample format"
              >
                Sample CSV
              </SplitActionButton>

              <SplitActionButton
                tone="ice"
                icon={Upload}
                onClick={() => fileInputRef.current?.click()}
                title="Import projects from CSV file"
              >
                Import CSV
              </SplitActionButton>

              <input
                type="file"
                ref={fileInputRef}
                accept=".csv,text/csv"
                onChange={handleCsvFileUpload}
                className="hidden"
              />

              <SplitActionButton
                tone="sky"
                icon={FileSpreadsheet}
                onClick={handleExportProjectsCsv}
                title="Export project catalog to CSV"
              >
                Export CSV
              </SplitActionButton>
            </div>

            <div className="flex flex-wrap items-center gap-2.5 xl:justify-end">
              {isMainAdmin && (
                <SplitActionButton
                  tone="amber"
                  icon={Layers}
                  onClick={() => {
                    setActiveTab('sections');
                    handleOpenAddSectionModal();
                  }}
                >
                  New Section Registry
                </SplitActionButton>
              )}

              <SplitActionButton
                tone="indigo"
                icon={FolderTree}
                onClick={() => handleOpenAddModal(undefined, 'main')}
                title="Register a Major Umbrella Project that holds multiple Sub-Projects and receives bulk Client Free Stock"
              >
                Main Project
              </SplitActionButton>

              <SplitActionButton
                tone="emerald"
                icon={Plus}
                onClick={() => handleOpenAddModal(undefined, 'individual')}
              >
                Register Project
              </SplitActionButton>
            </div>
          </div>
        </div>
      </div>

      {/* Tabs Navigation */}
      <div className="flex flex-wrap items-center gap-2.5 border-b border-slate-200 pb-2.5">
        <RibbonButton
          tone="theme"
          icon={Briefcase}
          active={activeTab === 'projects'}
          badge={activeProjects.length}
          onClick={() => setActiveTab('projects')}
        >
          Project Master List
        </RibbonButton>

        {isMainAdmin && (
          <RibbonButton
            tone="emerald"
            icon={Layers}
            active={activeTab === 'sections'}
            badge={activeProjectTypes.length}
            onClick={() => setActiveTab('sections')}
          >
            New Section Registry &amp; Material Templates
          </RibbonButton>
        )}
      </div>

      {/* TAB 1: PROJECTS MASTER LIST */}
      {activeTab === 'projects' && (
        <div className="space-y-4">
          {/* Project Hierarchy & Free Stock Pool Architecture Banner */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            {/* Card 1: Major / Main Projects */}
            <div
              onClick={() => {
                setScopeFilter(scopeFilter === 'main' ? 'all' : 'main');
                setParentFilterId('all');
              }}
              className={`group relative rounded-[22px] bg-white border transition-all duration-200 cursor-pointer flex items-stretch overflow-hidden ${
                scopeFilter === 'main'
                  ? 'border-indigo-500 ring-2 ring-indigo-500/35 shadow-[0_16px_34px_-12px_rgba(79,70,229,0.28)]'
                  : 'border-slate-200/90 hover:border-indigo-300 shadow-[0_12px_28px_-12px_rgba(15,23,42,0.12)] hover:-translate-y-0.5'
              }`}
            >
              {/* Left Vivid Ribbon Tab + Chevron Pointer */}
              <div className="relative w-[72px] shrink-0 bg-gradient-to-b from-indigo-600 via-violet-600 to-purple-700 text-white flex flex-col items-center justify-center px-2 py-3.5 select-none z-20">
                <span className="text-[9px] font-bold uppercase tracking-widest text-indigo-100/90">
                  Main
                </span>
                <span className="text-2xl font-black font-mono tabular-nums leading-none mt-1">
                  {mainProjects.length}
                </span>
                {scopeFilter === 'main' && (
                  <span className="mt-1.5 text-[8.5px] font-bold uppercase tracking-wider text-amber-200">
                    Active
                  </span>
                )}
                {/* Signature Chevron Notch Pointing Right */}
                <span
                  aria-hidden="true"
                  className="absolute -right-2 top-1/2 -translate-y-1/2 w-4 h-4 rotate-45 rounded-[3px] bg-violet-600 shadow-[3px_3px_8px_rgba(15,23,42,0.22)]"
                />
              </div>

              {/* Middle Layered Pastel Translucent Sheet */}
              <div
                className={`relative flex-1 min-w-0 -ml-2 my-1.5 rounded-r-[18px] pl-5 pr-3 py-3 flex flex-col justify-center border-y border-r transition-colors z-10 ${
                  scopeFilter === 'main'
                    ? 'bg-gradient-to-br from-indigo-100/95 via-violet-50/95 to-indigo-50/80 border-indigo-200'
                    : 'bg-gradient-to-br from-indigo-100/75 via-violet-50/80 to-indigo-50/60 border-indigo-100/90'
                }`}
              >
                <div className="text-[13px] font-extrabold text-indigo-950 tracking-tight leading-snug">
                  Major / Main Projects
                </div>
                <div className="h-[2px] w-8 rounded-full bg-indigo-400/70 my-1.5" />
                <p className="text-[11px] leading-relaxed text-slate-600 line-clamp-3">
                  Umbrella projects where Client Free Stock is received in bulk and shared across linked Sub-Projects.
                </p>
              </div>

              {/* Right Crisp White Action & Icon Panel */}
              <div className="w-[96px] shrink-0 bg-white px-2.5 py-3 flex flex-col items-center justify-between gap-2 z-10">
                <div className="w-9 h-9 rounded-xl bg-indigo-50/80 text-indigo-600 flex items-center justify-center border border-indigo-100 group-hover:scale-105 transition-transform">
                  <Building2 className="w-4.5 h-4.5" />
                </div>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    handleOpenAddModal(undefined, 'main');
                  }}
                  className="w-full px-2 py-1.5 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl text-[10.5px] font-bold flex items-center justify-center gap-1 shadow-xs whitespace-nowrap shrink-0 cursor-pointer transition-colors"
                >
                  <Plus className="w-3 h-3 shrink-0" />
                  <span>New Main</span>
                </button>
              </div>
            </div>

            {/* Card 2: Sub-Projects (Under Main) */}
            <div
              onClick={() => {
                setScopeFilter(scopeFilter === 'sub' ? 'all' : 'sub');
              }}
              className={`group relative rounded-[22px] bg-white border transition-all duration-200 cursor-pointer flex items-stretch overflow-hidden ${
                scopeFilter === 'sub'
                  ? 'border-teal-500 ring-2 ring-teal-500/35 shadow-[0_16px_34px_-12px_rgba(13,148,136,0.28)]'
                  : 'border-slate-200/90 hover:border-teal-300 shadow-[0_12px_28px_-12px_rgba(15,23,42,0.12)] hover:-translate-y-0.5'
              }`}
            >
              {/* Left Vivid Ribbon Tab + Chevron Pointer */}
              <div className="relative w-[72px] shrink-0 bg-gradient-to-b from-teal-500 via-cyan-600 to-teal-700 text-white flex flex-col items-center justify-center px-2 py-3.5 select-none z-20">
                <span className="text-[9px] font-bold uppercase tracking-widest text-teal-50/95">
                  Sub
                </span>
                <span className="text-2xl font-black font-mono tabular-nums leading-none mt-1">
                  {subProjectsList.length}
                </span>
                {scopeFilter === 'sub' && (
                  <span className="mt-1.5 text-[8.5px] font-bold uppercase tracking-wider text-amber-200">
                    Active
                  </span>
                )}
                <span
                  aria-hidden="true"
                  className="absolute -right-2 top-1/2 -translate-y-1/2 w-4 h-4 rotate-45 rounded-[3px] bg-cyan-600 shadow-[3px_3px_8px_rgba(15,23,42,0.22)]"
                />
              </div>

              {/* Middle Layered Pastel Translucent Sheet */}
              <div
                className={`relative flex-1 min-w-0 -ml-2 my-1.5 rounded-r-[18px] pl-5 pr-3 py-3 flex flex-col justify-center border-y border-r transition-colors z-10 ${
                  scopeFilter === 'sub'
                    ? 'bg-gradient-to-br from-teal-100/95 via-cyan-50/95 to-teal-50/80 border-teal-200'
                    : 'bg-gradient-to-br from-teal-100/75 via-cyan-50/80 to-teal-50/60 border-teal-100/90'
                }`}
              >
                <div className="text-[13px] font-extrabold text-teal-950 tracking-tight leading-snug">
                  Sub-Projects (Under Main)
                </div>
                <div className="h-[2px] w-8 rounded-full bg-teal-400/70 my-1.5" />
                <p className="text-[11px] leading-relaxed text-slate-600 line-clamp-3">
                  Field work orders under a Main Project. Material usage auto-deducts from the Main Project&apos;s stock pool.
                </p>
              </div>

              {/* Right Crisp White Action & Icon Panel */}
              <div className="w-[96px] shrink-0 bg-white px-2.5 py-3 flex flex-col items-center justify-between gap-2 z-10">
                <div className="w-9 h-9 rounded-xl bg-teal-50/80 text-teal-600 flex items-center justify-center border border-teal-100 group-hover:scale-105 transition-transform">
                  <GitBranch className="w-4.5 h-4.5" />
                </div>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    handleOpenAddModal(undefined, 'sub');
                  }}
                  className="w-full px-2 py-1.5 bg-teal-600 hover:bg-teal-500 text-white rounded-xl text-[10.5px] font-bold flex items-center justify-center gap-1 shadow-xs whitespace-nowrap shrink-0 cursor-pointer transition-colors"
                >
                  <Plus className="w-3 h-3 shrink-0" />
                  <span>New Sub</span>
                </button>
              </div>
            </div>

            {/* Card 3: Individual Projects */}
            <div
              onClick={() => {
                setScopeFilter(scopeFilter === 'individual' ? 'all' : 'individual');
                setParentFilterId('all');
              }}
              className={`group relative rounded-[22px] bg-white border transition-all duration-200 cursor-pointer flex items-stretch overflow-hidden ${
                scopeFilter === 'individual'
                  ? 'border-amber-500 ring-2 ring-amber-500/35 shadow-[0_16px_34px_-12px_rgba(245,158,11,0.28)]'
                  : 'border-slate-200/90 hover:border-amber-300 shadow-[0_12px_28px_-12px_rgba(15,23,42,0.12)] hover:-translate-y-0.5'
              }`}
            >
              {/* Left Vivid Ribbon Tab + Chevron Pointer */}
              <div className="relative w-[72px] shrink-0 bg-gradient-to-b from-amber-500 via-orange-500 to-orange-600 text-white flex flex-col items-center justify-center px-2 py-3.5 select-none z-20">
                <span className="text-[9px] font-bold uppercase tracking-widest text-amber-50/95">
                  Solo
                </span>
                <span className="text-2xl font-black font-mono tabular-nums leading-none mt-1">
                  {individualProjects.length}
                </span>
                {scopeFilter === 'individual' && (
                  <span className="mt-1.5 text-[8.5px] font-bold uppercase tracking-wider text-yellow-100">
                    Active
                  </span>
                )}
                <span
                  aria-hidden="true"
                  className="absolute -right-2 top-1/2 -translate-y-1/2 w-4 h-4 rotate-45 rounded-[3px] bg-orange-500 shadow-[3px_3px_8px_rgba(15,23,42,0.22)]"
                />
              </div>

              {/* Middle Layered Pastel Translucent Sheet */}
              <div
                className={`relative flex-1 min-w-0 -ml-2 my-1.5 rounded-r-[18px] pl-5 pr-3 py-3 flex flex-col justify-center border-y border-r transition-colors z-10 ${
                  scopeFilter === 'individual'
                    ? 'bg-gradient-to-br from-amber-100/95 via-orange-50/95 to-amber-50/80 border-amber-200'
                    : 'bg-gradient-to-br from-amber-100/75 via-orange-50/80 to-amber-50/60 border-amber-100/90'
                }`}
              >
                <div className="text-[13px] font-extrabold text-amber-950 tracking-tight leading-snug">
                  Individual Projects
                </div>
                <div className="h-[2px] w-8 rounded-full bg-amber-400/75 my-1.5" />
                <p className="text-[11px] leading-relaxed text-slate-600 line-clamp-3">
                  Standalone single projects with independent material receipts, team allocations, and reconciliation.
                </p>
              </div>

              {/* Right Crisp White Action & Icon Panel */}
              <div className="w-[96px] shrink-0 bg-white px-2.5 py-3 flex flex-col items-center justify-between gap-2 z-10">
                <div className="w-9 h-9 rounded-xl bg-amber-50/80 text-amber-600 flex items-center justify-center border border-amber-100 group-hover:scale-105 transition-transform">
                  <FileText className="w-4.5 h-4.5" />
                </div>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    handleOpenAddModal(undefined, 'individual');
                  }}
                  className="w-full px-2 py-1.5 bg-amber-500 hover:bg-amber-600 text-white rounded-xl text-[10.5px] font-bold flex items-center justify-center gap-1 shadow-xs whitespace-nowrap shrink-0 cursor-pointer transition-colors"
                >
                  <Plus className="w-3 h-3 shrink-0" />
                  <span>Individual</span>
                </button>
              </div>
            </div>
          </div>

          <MandatoryFocReconciliationBanner
            compact
            onOpenProjectTask={(pid) =>
              setFocReconciliationModalTarget({ projectId: pid, mode: 'complete-stage' })
            }
          />

          {/* Section Directory & Quick Registration Hub */}
          <div className="bg-white/95 p-4 sm:p-5 rounded-2xl border border-slate-200/90 shadow-[0_10px_28px_-14px_rgba(15,23,42,0.1)]">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3.5 mb-4 border-b border-slate-100">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-slate-900 to-slate-700 text-emerald-300 flex items-center justify-center shadow-xs shrink-0">
                  <Layers className="w-4 h-4" />
                </div>
                <div>
                  <h2 className="text-sm font-extrabold text-slate-900 tracking-tight leading-snug">
                    Project Sections Hub &amp; Directory
                  </h2>
                  <p className="text-xs text-slate-500">
                    Select a section to filter the registry or register a new project directly inside it.
                  </p>
                </div>
              </div>
              <div className="text-xs text-slate-500 font-medium tabular-nums shrink-0">
                <span className="font-bold text-slate-800">{activeProjectTypes.length}</span>{' '}
                {activeProjectTypes.length === 1 ? 'section' : 'sections'}
                <span className="mx-1.5 text-slate-300" aria-hidden="true">
                  ·
                </span>
                <span className="font-bold text-slate-800">{activeProjects.length}</span>{' '}
                {activeProjects.length === 1 ? 'project' : 'projects'}
              </div>
            </div>

            <div
              className={`grid gap-3.5 ${
                activeProjectTypes.length <= 2
                  ? 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-3'
                  : 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4'
              }`}
            >
              {/* All Sections Overview Card */}
              <div
                role="button"
                tabIndex={0}
                onClick={() => setSectionFilter('all')}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    setSectionFilter('all');
                  }
                }}
                className={`org-shimmer-btn group relative rounded-2xl border overflow-hidden cursor-pointer flex flex-col justify-between transition-all duration-200 focus-visible:outline-2 focus-visible:outline-sky-500 focus-visible:outline-offset-2 ${
                  sectionFilter === 'all'
                    ? 'org-shimmer-active bg-gradient-to-br from-[#0b1936] via-[#102552] to-[#08132b] text-white border-sky-400/60 ring-2 ring-sky-400/30 shadow-[0_16px_34px_-12px_rgba(11,25,54,0.52)]'
                    : 'org-shimmer-light bg-gradient-to-br from-slate-50/90 via-white to-sky-50/60 text-slate-900 border-slate-200/90 hover:border-slate-300 hover:-translate-y-0.5 hover:shadow-[0_14px_28px_-12px_rgba(15,23,42,0.14)]'
                }`}
              >
                <div
                  aria-hidden="true"
                  className={`h-1 w-full bg-gradient-to-r ${
                    sectionFilter === 'all'
                      ? 'from-sky-400 via-emerald-400 to-sky-500'
                      : 'from-slate-700 via-slate-500 to-sky-500'
                  }`}
                />
                <div className="p-4 flex-1 flex flex-col justify-between gap-3.5">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div
                        className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 transition-transform duration-200 group-hover:scale-105 ${
                          sectionFilter === 'all'
                            ? 'bg-white/12 text-sky-300 border border-sky-300/30'
                            : 'bg-gradient-to-br from-slate-900 to-slate-700 text-white shadow-[0_6px_14px_-4px_rgba(15,23,42,0.38)]'
                        }`}
                      >
                        <Layers className="w-4.5 h-4.5" />
                      </div>
                      <div className="min-w-0">
                        <div
                          className={`text-[11px] font-mono font-bold tracking-wider uppercase ${
                            sectionFilter === 'all' ? 'text-sky-300' : 'text-slate-500'
                          }`}
                        >
                          All Sections
                        </div>
                        <div className="text-sm font-extrabold tracking-tight leading-snug truncate mt-0.5">
                          Complete Registry
                        </div>
                      </div>
                    </div>

                    <div className="text-right shrink-0">
                      <div
                        className={`text-2xl font-black font-mono tabular-nums leading-none ${
                          sectionFilter === 'all' ? 'text-white' : 'text-slate-900'
                        }`}
                      >
                        {activeProjects.length}
                      </div>
                      <div
                        className={`text-[10.5px] font-medium mt-1 ${
                          sectionFilter === 'all' ? 'text-sky-200/80' : 'text-slate-500'
                        }`}
                      >
                        {activeProjects.length === 1 ? 'project' : 'projects'}
                      </div>
                    </div>
                  </div>

                  <div className="space-y-2">
                    <div
                      className={`text-xs flex items-center gap-1.5 truncate ${
                        sectionFilter === 'all' ? 'text-slate-200/85' : 'text-slate-500'
                      }`}
                    >
                      <span className="tabular-nums">
                        {activeProjectTypes.length} operational{' '}
                        {activeProjectTypes.length === 1 ? 'section' : 'sections'}
                      </span>
                      <span aria-hidden="true" className="opacity-45">
                        ·
                      </span>
                      <span>Unified view</span>
                    </div>

                    <div
                      className={`h-1.5 w-full rounded-full overflow-hidden ${
                        sectionFilter === 'all' ? 'bg-white/15' : 'bg-slate-200/75'
                      }`}
                    >
                      <div
                        className={`h-full w-full rounded-full ${
                          sectionFilter === 'all'
                            ? 'bg-gradient-to-r from-sky-400 via-emerald-300 to-sky-300'
                            : 'bg-gradient-to-r from-slate-700 via-slate-600 to-sky-500'
                        }`}
                      />
                    </div>
                  </div>

                  <div
                    className={`pt-3 border-t flex items-center justify-between gap-2 ${
                      sectionFilter === 'all' ? 'border-white/14' : 'border-slate-200/75'
                    }`}
                  >
                    <span
                      className={`min-h-[34px] px-3 py-1.5 rounded-[10px] w-full inline-flex items-center justify-center gap-1.5 text-xs font-bold transition-colors ${
                        sectionFilter === 'all'
                          ? 'bg-white/15 text-emerald-300 border border-white/20'
                          : 'bg-slate-100/90 group-hover:bg-slate-900 text-slate-700 group-hover:text-white border border-slate-200/80 group-hover:border-slate-900'
                      }`}
                    >
                      {sectionFilter === 'all' ? (
                        <>
                          <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                          <span>Viewing All Sections</span>
                        </>
                      ) : (
                        <>
                          <span>Show Complete Registry</span>
                          <ArrowUpRight className="w-3.5 h-3.5 shrink-0 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
                        </>
                      )}
                    </span>
                  </div>
                </div>
              </div>

              {/* Dynamic Section Cards (Existing & Newly Added Sections) */}
              {activeProjectTypes.map((pt, idx) => {
                const count = activeProjects.filter((p) => p.projectTypeId === pt.id).length;
                const templateCount = (pt.templateItems || []).length;
                const isSelected = sectionFilter === pt.id;
                const presetKey = inferSectionIndustryPreset(pt);
                const SectionIcon =
                  presetKey === 'standard'
                    ? FolderKanban
                    : SECTION_PRESET_THEMES[presetKey]?.icon || FolderKanban;
                const palette = resolveSectionHubPalette(pt.color, presetKey, idx);
                const sharePct =
                  activeProjects.length > 0
                    ? Math.max(count > 0 ? 8 : 0, Math.round((count / activeProjects.length) * 100))
                    : 0;
                const isNcMode = isTelecomNewConnectionSection(pt);

                return (
                  <div
                    key={pt.id}
                    onClick={() => setSectionFilter(pt.id)}
                    className={`org-shimmer-btn group relative rounded-2xl border overflow-hidden cursor-pointer flex flex-col justify-between transition-all duration-200 ${
                      isSelected
                        ? `org-shimmer-active ${palette.selectedCard}`
                        : `org-shimmer-light ${palette.unselectedCard} hover:-translate-y-0.5 hover:shadow-[0_14px_28px_-12px_rgba(15,23,42,0.14)]`
                    }`}
                  >
                    {/* Sleek Top Color Accent Line */}
                    <div
                      aria-hidden="true"
                      className={`h-1 w-full bg-gradient-to-r ${palette.topBar}`}
                    />

                    <div className="p-4 flex-1 flex flex-col justify-between gap-3.5">
                      {/* Top Row: Domain Icon + Code + Tabular Count */}
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex items-center gap-2.5 min-w-0">
                          <div
                            className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 transition-transform duration-200 group-hover:scale-105 ${
                              isSelected ? palette.iconTileSelected : palette.iconTile
                            }`}
                          >
                            <SectionIcon className="w-4.5 h-4.5" />
                          </div>
                          <div className="min-w-0">
                            <div
                              className={`text-[11px] font-mono font-bold tracking-wider uppercase truncate ${
                                isSelected ? palette.codeTextSelected : palette.codeText
                              }`}
                            >
                              {pt.code || 'SEC'}
                            </div>
                            <h3
                              className="text-sm font-extrabold tracking-tight leading-snug line-clamp-1 mt-0.5"
                              title={pt.name}
                            >
                              {pt.name}
                            </h3>
                          </div>
                        </div>

                        <div className="text-right shrink-0">
                          <div
                            className={`text-2xl font-black font-mono tabular-nums leading-none ${
                              isSelected ? 'text-white' : palette.countText
                            }`}
                          >
                            {count}
                          </div>
                          <div
                            className={`text-[10.5px] font-medium mt-1 ${
                              isSelected ? 'text-white/75' : 'text-slate-500'
                            }`}
                          >
                            {count === 1 ? 'project' : 'projects'}
                          </div>
                        </div>
                      </div>

                      {/* Middle Quiet Metadata & Registry Share Bar */}
                      <div className="space-y-2">
                        <div
                          className={`text-xs flex items-center gap-1.5 truncate ${
                            isSelected ? 'text-white/80' : 'text-slate-500'
                          }`}
                        >
                          <span className="tabular-nums">
                            {templateCount > 0 ? `${templateCount} BOM items` : 'No BOM items'}
                          </span>
                          <span aria-hidden="true" className="opacity-45">
                            ·
                          </span>
                          <span className="truncate">
                            {isNcMode ? 'Service Connection' : 'Standard Workflow'}
                          </span>
                        </div>

                        <div
                          className={`h-1.5 w-full rounded-full overflow-hidden ${
                            isSelected ? 'bg-white/15' : palette.barTrack
                          }`}
                          title={`${count} of ${activeProjects.length} active projects`}
                        >
                          <div
                            className={`h-full rounded-full transition-all duration-300 ${
                              isSelected ? palette.barFillSelected : palette.barFill
                            }`}
                            style={{ width: `${sharePct}%` }}
                          />
                        </div>
                      </div>

                      {/* Bottom Action Controls */}
                      <div
                        className={`pt-3 border-t flex items-center gap-2 ${
                          isSelected ? 'border-white/14' : 'border-slate-200/75'
                        }`}
                      >
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setSectionFilter(pt.id);
                          }}
                          className={`no-glass-btn flex-1 min-h-[34px] px-3 py-1.5 rounded-[10px] text-xs font-bold transition-all cursor-pointer inline-flex items-center justify-center gap-1.5 whitespace-nowrap ${
                            isSelected ? palette.openBtnSelected : palette.openBtn
                          }`}
                        >
                          {isSelected ? (
                            <>
                              <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                              <span>Active</span>
                            </>
                          ) : (
                            <>
                              <span>Open</span>
                              <ArrowUpRight className="w-3.5 h-3.5 shrink-0" />
                            </>
                          )}
                        </button>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleOpenAddModal(pt.id);
                          }}
                          className={`no-glass-btn min-h-[34px] px-3.5 py-1.5 rounded-[10px] text-xs font-bold transition-all cursor-pointer inline-flex items-center justify-center gap-1 whitespace-nowrap shrink-0 ${
                            isSelected ? palette.addBtnSelected : palette.addBtn
                          }`}
                          title={`Register new project inside ${pt.name}`}
                        >
                          <Plus className="w-3.5 h-3.5 shrink-0" />
                          <span>Add</span>
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Search & Filter Toolbar */}
          <div className="bg-white p-3.5 rounded-xl border border-slate-200 shadow-2xs flex flex-col lg:flex-row items-center justify-between gap-3">
            <div className="relative w-full lg:w-80 min-w-[220px]">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                placeholder="Search ID, Main/Sub project, site ID, phone..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full pl-9 pr-8 py-2 bg-slate-50 hover:bg-white focus:bg-white border border-slate-200 focus:border-slate-900 focus:ring-2 focus:ring-slate-900/10 rounded-xl text-xs sm:text-sm font-semibold text-slate-900 placeholder:text-slate-400 transition-all shadow-2xs focus:outline-none"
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

            <div className="flex flex-wrap items-center gap-2.5 w-full lg:w-auto">
              {/* Assigned Site Branch Filter */}
              <div className="flex items-center gap-1.5">
                <Building2 className="w-3.5 h-3.5 text-emerald-600" />
                <select
                  value={siteBranchFilter}
                  onChange={(e) => setSiteBranchFilter(e.target.value)}
                  className="px-2.5 py-1.5 border border-emerald-300 rounded-lg text-xs bg-emerald-50/50 text-slate-900 font-bold focus:outline-none"
                >
                  <option value="all">All Site Branches ({branchSites.length})</option>
                  <option value="ALL_AREAS">
                    🌐 ALL AREAS ({activeProjects.filter((p) => resolveProjectSite(p).siteId === 'ALL_AREAS').length})
                  </option>
                  {branchSites.map((bs) => {
                    const count = activeProjects.filter((p) => resolveProjectSite(p).siteId === bs.id).length;
                    return (
                      <option key={bs.id} value={bs.id}>
                        🏢 {bs.name} ({count})
                      </option>
                    );
                  })}
                </select>
              </div>

              {/* Structure Scope Filter */}
              <div className="flex items-center gap-1.5">
                <FolderTree className="w-3.5 h-3.5 text-indigo-600" />
                <select
                  value={scopeFilter}
                  onChange={(e) => setScopeFilter(e.target.value as any)}
                  className="px-2.5 py-1.5 border border-slate-300 rounded-lg text-xs bg-white text-slate-800 font-semibold focus:outline-none"
                >
                  <option value="all">All Project Types ({activeProjects.length})</option>
                  <option value="main">🏢 Major / Main Projects ({mainProjects.length})</option>
                  <option value="sub">↳ Sub-Projects ({subProjectsList.length})</option>
                  <option value="individual">📄 Individual Projects ({individualProjects.length})</option>
                </select>
              </div>

              {/* Filter by Specific Main Project */}
              {mainProjects.length > 0 && (
                <div className="flex items-center gap-1.5">
                  <GitBranch className="w-3.5 h-3.5 text-teal-600" />
                  <select
                    value={parentFilterId}
                    onChange={(e) => setParentFilterId(e.target.value)}
                    className="px-2.5 py-1.5 border border-slate-300 rounded-lg text-xs bg-white text-slate-800 font-semibold focus:outline-none max-w-[210px]"
                  >
                    <option value="all">All Main Project Families</option>
                    {mainProjects.map((mp) => {
                      const subCount = activeProjects.filter((sp) => sp.parentProjectId === mp.id).length;
                      return (
                        <option key={mp.id} value={mp.id}>
                          🏢 {mp.projectName} ({subCount} Sub)
                        </option>
                      );
                    })}
                  </select>
                </div>
              )}

              {/* Project Section Filter */}
              <div className="flex items-center gap-1.5">
                <Layers className="w-3.5 h-3.5 text-slate-500" />
                <select
                  value={sectionFilter}
                  onChange={(e) => setSectionFilter(e.target.value)}
                  className="px-2.5 py-1.5 border border-slate-300 rounded-lg text-xs bg-white text-slate-800 font-semibold focus:outline-none"
                >
                  <option value="all">All Sections ({activeProjects.length})</option>
                  {activeProjectTypes.map((pt) => {
                    const count = activeProjects.filter((p) => p.projectTypeId === pt.id).length;
                    return (
                      <option key={pt.id} value={pt.id}>
                        {pt.name} ({count})
                      </option>
                    );
                  })}
                </select>
              </div>

              {/* District Filter */}
              <div className="flex items-center gap-1.5">
                <Filter className="w-3.5 h-3.5 text-slate-500" />
                <select
                  value={districtFilter}
                  onChange={(e) => setDistrictFilter(e.target.value)}
                  className="px-2.5 py-1.5 border border-slate-300 rounded-lg text-xs bg-white text-slate-800 font-semibold focus:outline-none"
                >
                  <option value="all">All Districts</option>
                  {districts.map((d) => (
                    <option key={d} value={d}>
                      {d}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </div>

          {/* Projects Hierarchy Ledger (Refined Modern Enterprise Table) */}
          <div className="bg-white rounded-2xl border border-slate-200/90 shadow-[0_10px_30px_-14px_rgba(15,23,42,0.10)] overflow-hidden project-ledger-font">
            <div className="px-5 py-3.5 bg-gradient-to-r from-white via-slate-50/70 to-white border-b border-slate-200/90 flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-3">
                <div className="w-8 h-8 rounded-xl bg-slate-900 text-white flex items-center justify-center shadow-xs shrink-0">
                  <Briefcase className="w-4 h-4 text-amber-300" />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <h2 className="project-heading-font font-bold text-[15px] text-slate-900 leading-tight">
                      Registered Projects Hierarchy
                    </h2>
                    <span className="project-code-font text-[11px] font-semibold px-2 py-0.5 rounded-full bg-slate-100 text-slate-700 border border-slate-200/80">
                      {filteredProjects.length} / {activeProjects.length}
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[11px] text-slate-500 mt-0.5 font-medium">
                    <span className="inline-flex items-center gap-1.5">
                      <span className="w-2.5 h-2 rounded-[3px] bg-[#8091bf]" />
                      <span>Main Project</span>
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <span className="w-2.5 h-2 rounded-[3px] bg-[#77b3aa]" />
                      <span>Sub-Project</span>
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <span className="w-2.5 h-2 rounded-[3px] bg-[#cbd5e1]" />
                      <span>Individual</span>
                    </span>
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setShowRegistryPrintModal(true)}
                  disabled={filteredProjects.length === 0}
                  className="no-glass-btn inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 disabled:opacity-45 text-white text-xs font-semibold shadow-xs transition cursor-pointer"
                  title="Open A4 Print & PDF Preview for this Projects Hierarchy Registry"
                >
                  <Printer className="w-3.5 h-3.5 text-amber-300" />
                  <span>Print / PDF Registry</span>
                </button>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left no-zebra-table project-ledger-table">
                <thead>
                  <tr>
                    <th className="py-3 pl-9 pr-4 whitespace-nowrap w-[235px]">Project Code &amp; Scope</th>
                    <th className="py-3 px-4 min-w-[300px]">Project &amp; Sub-Project Hierarchy</th>
                    <th className="py-3 px-4 whitespace-nowrap w-[220px]">Branch, Section &amp; Area</th>
                    <th className="py-3 px-4 text-right whitespace-nowrap w-[225px]">Usages &amp; FOC Pool</th>
                    <th className="py-3 pl-3 pr-5 text-right whitespace-nowrap w-[145px]">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200/75">
                  {filteredProjects.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="py-14 text-center text-slate-400">
                        <Briefcase className="w-8 h-8 text-slate-300 mx-auto mb-2" />
                        <div className="text-sm font-semibold text-slate-600">No projects match your current filter.</div>
                        <div className="text-xs text-slate-400 mt-1">
                          Click &quot;+ Main Project&quot; or &quot;Register Project&quot; above to add projects.
                        </div>
                      </td>
                    </tr>
                  ) : (
                    projectsPagination.paginatedItems.map((p, rowIdx) => {
                      const effScope = getEffectiveScope(p);
                      const childSubs = activeProjects.filter((sp) => sp.parentProjectId === p.id);
                      const parentProj = p.parentProjectId
                        ? activeProjects.find((mp) => mp.id === p.parentProjectId)
                        : undefined;
                      const resolvedSite = resolveProjectSite(p);

                      const directUsagesCount = projectUsages.filter(
                        (pu) => pu.projectId === p.id && !pu.isDeleted
                      ).length;
                      const familyUsagesCount =
                        effScope === 'main'
                          ? projectUsages.filter(
                              (pu) =>
                                !pu.isDeleted &&
                                (pu.projectId === p.id ||
                                  pu.parentProjectId === p.id ||
                                  childSubs.some((cs) => cs.id === pu.projectId))
                            ).length
                          : directUsagesCount;

                      const freeStockPool = getProjectFreeStockList(p.id);
                      const matchedType = activeProjectTypes.find((pt) => pt.id === p.projectTypeId);
                      const isExpanded = !!expandedMainProjectIds[p.id];
                      const visibleSubs = isExpanded ? childSubs : childSubs.slice(0, 3);
                      const hiddenSubsCount = Math.max(0, childSubs.length - visibleSubs.length);

                      const poolClients = Array.from(
                        new Set(
                          freeStockPool.flatMap((f) => f.clientNames || (f.clientName ? [f.clientName] : []))
                        )
                      ).join(', ') || p.customerName || '';

                      const metadataPairs: Array<{ label?: string; value: string; isCode?: boolean; icon?: 'hash' | 'phone' | 'pin' }> = [];
                      if (p.ncNumber) {
                        metadataPairs.push({ label: 'FTTH/NC', value: p.ncNumber, isCode: true, icon: 'hash' });
                      } else if (p.siteIdentifier) {
                        metadataPairs.push({ label: 'Site', value: p.siteIdentifier, isCode: true, icon: 'hash' });
                      }
                      if (p.ontSerialNo) {
                        metadataPairs.push({ label: 'ONT S/N', value: p.ontSerialNo, isCode: true });
                      }
                      if (p.customerName && p.customerName !== p.projectName) {
                        metadataPairs.push({ label: 'Client', value: p.customerName });
                      }
                      if (p.customerPhone) {
                        metadataPairs.push({ value: p.customerPhone, isCode: true, icon: 'phone' });
                      }
                      if (p.exchangeArea) {
                        metadataPairs.push({ label: 'Exchange', value: p.exchangeArea });
                      }
                      if (p.customerAddress) {
                        metadataPairs.push({ value: p.customerAddress, icon: 'pin' });
                      }
                      if (p.customFieldValues) {
                        Object.entries(p.customFieldValues).forEach(([k, v]) => {
                          if (v) metadataPairs.push({ label: k, value: v, isCode: true });
                        });
                      }

                      return (
                        <tr
                          key={p.id}
                          className={`group align-top ${
                            effScope === 'main'
                              ? `bg-white hover:bg-slate-50/90 ${rowIdx > 0 ? 'border-t-2 border-t-slate-200/95' : ''}`
                              : effScope === 'sub'
                              ? 'bg-[#f8fafc]/85 hover:bg-slate-100/70'
                              : 'bg-white hover:bg-slate-50/80'
                          }`}
                        >
                          {/* 1. Project Code, Scope & Reference (0.5cm Soft Muted Hierarchy Color Stripe) */}
                          <td
                            className={`py-4 pl-4 pr-4 whitespace-nowrap relative ${
                              effScope === 'main'
                                ? 'border-l-[19px] border-l-[#8091bf]'
                                : effScope === 'sub'
                                ? 'border-l-[19px] border-l-[#77b3aa]'
                                : 'border-l-[19px] border-l-[#cbd5e1]'
                            }`}
                          >
                            <div className={`flex flex-col gap-1.5 ${effScope === 'sub' ? 'pl-4 relative' : ''}`}>
                              {effScope === 'sub' && (
                                <span
                                  aria-hidden="true"
                                  className="absolute left-0 top-0 bottom-0 w-3 flex items-start pt-2"
                                >
                                  <span className="w-3 h-3 border-l-[1.5px] border-b-[1.5px] border-[#77b3aa]/85 rounded-bl-[4px]" />
                                </span>
                              )}

                              <div className="flex items-center gap-2">
                                <span
                                  className={`project-code-font text-[12px] leading-none px-2.5 py-1 rounded-lg border tracking-tight w-fit ${
                                    effScope === 'main'
                                      ? 'bg-slate-900 text-white border-slate-800 font-semibold shadow-2xs'
                                      : effScope === 'sub'
                                      ? 'bg-white text-slate-800 border-slate-200/95 font-medium shadow-2xs'
                                      : 'bg-slate-50 text-slate-800 border-slate-200 font-medium'
                                  }`}
                                >
                                  {p.projectId}
                                </span>
                              </div>

                              <div className="flex items-center gap-1.5 text-[11px] font-semibold">
                                {effScope === 'main' && (
                                  <>
                                    <span className="w-1.5 h-1.5 rounded-full bg-[#6f82b5] shrink-0" />
                                    <span className="text-slate-700">
                                      Main Project
                                    </span>
                                    <span className="text-slate-300">·</span>
                                    <span className="text-slate-500 font-medium">
                                      {childSubs.length} Sub
                                    </span>
                                  </>
                                )}
                                {effScope === 'sub' && (
                                  <>
                                    <span className="w-1.5 h-1.5 rounded-full bg-teal-500 shrink-0" />
                                    <span className="text-teal-700">Sub-Project</span>
                                  </>
                                )}
                                {effScope === 'individual' && (
                                  <>
                                    <span className="w-1.5 h-1.5 rounded-full bg-slate-400 shrink-0" />
                                    <span className="text-slate-500">Individual</span>
                                  </>
                                )}
                              </div>

                              {p.referenceNo && (
                                <div className="text-[11px] text-slate-400 font-medium flex items-center gap-1">
                                  <span>Ref</span>
                                  <span className="project-code-font text-slate-700 font-semibold">
                                    {p.referenceNo}
                                  </span>
                                </div>
                              )}
                              {p.approvalStage && (
                                <div className="inline-flex items-center gap-1 text-[10.5px] font-bold text-emerald-700">
                                  <ShieldCheck className="w-3 h-3 shrink-0 text-emerald-600" />
                                  <span>{p.approvalStage}</span>
                                </div>
                              )}
                            </div>
                          </td>

                          {/* 2. Project Name, Quiet Inline Metadata & Smooth Sub-Project Tree */}
                          <td className="py-4 px-4 min-w-[300px]">
                            {/* Subtle Parent Breadcrumb for Sub-Projects */}
                            {effScope === 'sub' && (parentProj || p.parentProjectName) && (
                              <button
                                type="button"
                                onClick={() => {
                                  if (parentProj) setViewingProjectUsages(parentProj);
                                }}
                                className="no-glass-btn mb-1 inline-flex items-center gap-1.5 text-[11px] font-medium text-indigo-600 hover:text-indigo-800 transition-colors cursor-pointer"
                                title="Click to inspect parent Main Project"
                              >
                                <FolderTree className="w-3 h-3 text-indigo-500 shrink-0" />
                                <span className="project-code-font font-semibold text-indigo-700">
                                  {parentProj?.projectId || p.parentProjectCode}
                                </span>
                                <span className="text-slate-300">/</span>
                                <span className="truncate max-w-[260px]">
                                  {parentProj?.projectName || p.parentProjectName}
                                </span>
                              </button>
                            )}

                            {/* Clean Editorial Project Title */}
                            <div
                              className={`project-heading-font leading-snug ${
                                effScope === 'main'
                                  ? 'text-[14.5px] font-bold text-slate-900'
                                  : 'text-[13.5px] font-semibold text-slate-800'
                              }`}
                            >
                              {p.projectName}
                            </div>

                            {/* Quiet Dot-Separated Metadata Row (Zero Pill Clutter) */}
                            {metadataPairs.length > 0 && (
                              <div className="mt-1.5 flex flex-wrap items-center gap-y-1 gap-x-2 text-[12px] text-slate-500">
                                {metadataPairs.map((meta, mIdx) => (
                                  <React.Fragment key={`${meta.label || 'v'}-${mIdx}`}>
                                    {mIdx > 0 && (
                                      <span aria-hidden="true" className="text-slate-300 select-none">
                                        ·
                                      </span>
                                    )}
                                    <span className="inline-flex items-center gap-1">
                                      {meta.icon === 'hash' && <Hash className="w-3 h-3 text-slate-400 shrink-0" />}
                                      {meta.icon === 'phone' && <Phone className="w-3 h-3 text-slate-400 shrink-0" />}
                                      {meta.icon === 'pin' && <MapPin className="w-3 h-3 text-slate-400 shrink-0" />}
                                      {meta.label && (
                                        <span className="text-slate-400 font-medium">{meta.label}:</span>
                                      )}
                                      <span
                                        className={
                                          meta.isCode
                                            ? 'project-code-font text-[11.5px] font-medium text-slate-700'
                                            : 'font-medium text-slate-700'
                                        }
                                      >
                                        {meta.value}
                                      </span>
                                    </span>
                                  </React.Fragment>
                                ))}
                              </div>
                            )}

                            {/* Smooth Recessed Sub-Projects Tree List under Main Project */}
                            {effScope === 'main' && childSubs.length > 0 && (
                              <div className="mt-3 rounded-xl bg-slate-50/90 border border-slate-200/80 px-3 py-2">
                                <div className="flex items-center justify-between gap-2 mb-1.5">
                                  <span className="text-[10.5px] font-bold uppercase tracking-[0.06em] text-slate-500 flex items-center gap-1.5">
                                    <GitBranch className="w-3 h-3 text-indigo-500" />
                                    <span>Sub-Projects ({childSubs.length})</span>
                                  </span>
                                  {childSubs.length > 3 && (
                                    <button
                                      type="button"
                                      onClick={() =>
                                        setExpandedMainProjectIds((prev) => ({ ...prev, [p.id]: !prev[p.id] }))
                                      }
                                      className="no-glass-btn inline-flex items-center gap-0.5 text-[11px] font-semibold text-indigo-600 hover:text-indigo-800 cursor-pointer"
                                    >
                                      {isExpanded ? (
                                        <>
                                          <ChevronUp className="w-3 h-3" />
                                          <span>Show less</span>
                                        </>
                                      ) : (
                                        <>
                                          <ChevronDown className="w-3 h-3" />
                                          <span>+{hiddenSubsCount} more</span>
                                        </>
                                      )}
                                    </button>
                                  )}
                                </div>
                                <div className="divide-y divide-slate-200/60">
                                  {visibleSubs.map((sp) => {
                                    const spUsageCount = projectUsages.filter(
                                      (pu) => pu.projectId === sp.id && !pu.isDeleted
                                    ).length;
                                    const spBranch = resolveProjectSite(sp).siteName;
                                    return (
                                      <button
                                        key={sp.id}
                                        type="button"
                                        onClick={() => setViewingProjectUsages(sp)}
                                        className="no-glass-btn w-full py-1.5 px-1.5 -mx-1.5 rounded-lg hover:bg-white flex items-center justify-between gap-3 text-left transition-colors cursor-pointer group/sub"
                                        title={`Inspect ${sp.projectId} · ${sp.projectName}`}
                                      >
                                        <div className="flex items-center gap-2 min-w-0">
                                          <CornerDownRight className="w-3 h-3 text-teal-500 shrink-0" />
                                          <span className="project-code-font text-[11px] font-semibold text-teal-700 shrink-0">
                                            {sp.projectId}
                                          </span>
                                          <span className="text-slate-300 text-xs">·</span>
                                          <span className="text-[12px] font-semibold text-slate-800 truncate group-hover/sub:text-indigo-700 transition-colors">
                                            {sp.projectName}
                                          </span>
                                          {spBranch && (
                                            <span className="hidden xl:inline text-[11px] text-slate-400 font-medium shrink-0">
                                              ({spBranch})
                                            </span>
                                          )}
                                        </div>
                                        <div className="flex items-center gap-2 shrink-0">
                                          <span
                                            className={`project-code-font text-[11px] font-medium ${
                                              spUsageCount > 0 ? 'text-emerald-700' : 'text-slate-400'
                                            }`}
                                          >
                                            {spUsageCount} {spUsageCount === 1 ? 'use' : 'uses'}
                                          </span>
                                          <ChevronRight className="w-3.5 h-3.5 text-slate-300 group-hover/sub:text-indigo-600 transition-colors" />
                                        </div>
                                      </button>
                                    );
                                  })}
                                </div>
                              </div>
                            )}
                          </td>

                          {/* 3. Branch, Section & Location (Clean 3-Line Typographic Stack) */}
                          <td className="py-4 px-4 whitespace-nowrap">
                            <div className="flex flex-col gap-1 items-start">
                              {resolvedSite.siteId === 'ALL_AREAS' ? (
                                <div className="inline-flex items-center gap-2 text-[13px] font-semibold text-sky-900">
                                  <span className="w-2 h-2 rounded-full bg-sky-500 shrink-0" />
                                  <span>ALL AREAS</span>
                                  <span className="text-[11px] font-medium text-sky-600">(All Sites)</span>
                                </div>
                              ) : resolvedSite.siteName ? (
                                <div className="inline-flex items-center gap-2 text-[13px] font-semibold text-slate-900">
                                  <span className="w-2 h-2 rounded-full bg-emerald-500 shrink-0" />
                                  <span>{resolvedSite.siteName}</span>
                                </div>
                              ) : canUserManageProject(p) ? (
                                <button
                                  type="button"
                                  onClick={() => handleOpenEditModal(p)}
                                  className="no-glass-btn inline-flex items-center gap-1.5 text-[12px] font-semibold text-amber-700 hover:text-amber-900 cursor-pointer"
                                  title="Click to assign a Site Branch to this project"
                                >
                                  <AlertTriangle className="w-3.5 h-3.5 text-amber-500 shrink-0" />
                                  <span className="underline decoration-amber-300 underline-offset-2">Assign Branch</span>
                                </button>
                              ) : (
                                <span className="inline-flex items-center gap-1.5 text-[12px] font-medium text-slate-400">
                                  <span>Unassigned Branch</span>
                                </span>
                              )}

                              {(matchedType?.name || p.projectTypeName) && (
                                <div className="text-[12px] font-medium text-slate-600 pl-4">
                                  {matchedType?.name || p.projectTypeName}
                                </div>
                              )}

                              {(p.district || p.subArea) && (
                                <div className="inline-flex items-center gap-1 text-[11.5px] text-slate-400 font-medium pl-3.5">
                                  <MapPin className="w-3 h-3 text-slate-400 shrink-0" />
                                  <span>
                                    {[p.district, p.subArea].filter(Boolean).join(' · ')}
                                  </span>
                                </div>
                              )}
                            </div>
                          </td>

                          {/* 4. Usages & FOC Pool (Crisp Metric Control + Quiet FOC Caption) */}
                          <td className="py-4 px-4 text-right whitespace-nowrap">
                            <div className="flex flex-col items-end gap-1.5">
                              {familyUsagesCount > 0 || freeStockPool.length > 0 ? (
                                <button
                                  type="button"
                                  onClick={() => setViewingProjectUsages(p)}
                                  className={`no-glass-btn group/use inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[12px] font-semibold transition-all cursor-pointer border ${
                                    effScope === 'main'
                                      ? 'bg-indigo-50/70 hover:bg-indigo-100/80 text-indigo-800 border-indigo-200/80'
                                      : 'bg-emerald-50/70 hover:bg-emerald-100/80 text-emerald-800 border-emerald-200/80'
                                  }`}
                                >
                                  <Package className="w-3.5 h-3.5 shrink-0 opacity-80" />
                                  <span className="project-code-font font-bold">
                                    {effScope === 'main' ? familyUsagesCount : directUsagesCount}
                                  </span>
                                  <span>
                                    {effScope === 'main'
                                      ? familyUsagesCount === 1
                                        ? 'Total Usage'
                                        : 'Total Usages'
                                      : directUsagesCount === 1
                                      ? 'Usage'
                                      : 'Usages'}
                                  </span>
                                  <ChevronRight className="w-3.5 h-3.5 opacity-55 group-hover/use:translate-x-0.5 transition-transform" />
                                </button>
                              ) : (
                                <span className="text-[12px] text-slate-400 font-medium">No usage yet</span>
                              )}

                              {freeStockPool.length > 0 && (
                                <div
                                  className="inline-flex items-center gap-1.5 text-[11.5px] font-medium text-violet-700"
                                  title={poolClients ? `Client FOC Stock: ${poolClients}` : undefined}
                                >
                                  <Gift className="w-3 h-3 text-violet-500 shrink-0" />
                                  <span>
                                    {effScope === 'sub'
                                      ? `Main Pool: ${freeStockPool.length} FOC`
                                      : `FOC Pool: ${freeStockPool.length} ${freeStockPool.length === 1 ? 'item' : 'items'}`}
                                  </span>
                                </div>
                              )}

                              {freeStockPool.length > 0 && poolClients && (
                                <div className="text-[11px] text-slate-400 font-medium max-w-[205px] truncate">
                                  {poolClients}
                                </div>
                              )}

                              {freeStockPool.length > 0 && (() => {
                                const recState = getProjectFocReconciliationState(p.id);
                                const targetRoot = recState.rootProject || p;
                                const targetRootId = targetRoot.id;
                                const hasUsedOrIssued =
                                  familyUsagesCount > 0 ||
                                  freeStockPool.some((f) => f.dispatchedToSites > 0 || f.totalUsed > 0);
                                const resolvedStage = resolveProjectReconciliationStage(
                                  targetRoot,
                                  hasUsedOrIssued
                                );
                                const stageAgeDays = computeProjectStageAgeDays(targetRoot);
                                const isStageOverdue = isProjectStageOverdue4Days(
                                  targetRoot,
                                  resolvedStage
                                );
                                const remainingPhysicalBal = freeStockPool.reduce(
                                  (sum, f) => sum + Math.max(0, Number(f.uninstalledProjectBalance || 0)),
                                  0
                                );
                                const resolutionBadge = formatExcessResolutionBadge(targetRoot);

                                return (
                                  <div className="flex flex-col items-end gap-1.5 mt-1">
                                    <FocStageStepper
                                      stage={resolvedStage}
                                      projectName={targetRoot.projectName}
                                      projectRef={targetRoot.referenceNo || targetRoot.projectId}
                                      ageDays={stageAgeDays}
                                      isOverdue={isStageOverdue}
                                      isLocked={recState.isReconciliationCompleted}
                                      canEdit={!isViewerOnly && canUserManageProject(targetRoot)}
                                      variant="compact"
                                      showAdvanceButton={!isViewerOnly && canUserManageProject(targetRoot)}
                                      remainingPhysicalBalance={remainingPhysicalBal}
                                      excessResolutionType={targetRoot.excessResolutionType}
                                      excessResolutionBadge={resolutionBadge || undefined}
                                      onChangeStage={(nextStage) => {
                                        try {
                                          updateProject(targetRootId, {
                                            reconciliationStage: nextStage,
                                            stageUpdatedAt: new Date().toISOString(),
                                          });
                                          showToast(
                                            `Updated "${targetRoot.projectName}" FOC stage to ${getStageDisplayLabel(nextStage)}.`
                                          );
                                        } catch (err) {
                                          showToast(
                                            err instanceof Error ? err.message : 'Unable to update FOC stage.'
                                          );
                                        }
                                      }}
                                      onRequestResolveExcess={() => setExcessModalProjectId(targetRootId)}
                                    />

                                    {recState.isReconciliationCompleted ? (
                                      <button
                                        type="button"
                                        onClick={() =>
                                          setFocReconciliationModalTarget({
                                            projectId: targetRootId,
                                            mode: 'summary',
                                          })
                                        }
                                        className="no-glass-btn inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-300 text-[10.5px] font-bold cursor-pointer"
                                        title="FOC Reconciliation Completed — Materials Permanently Locked"
                                      >
                                        <Lock className="w-3 h-3 text-emerald-700" />
                                        <span>FOC Reconciled &amp; Locked</span>
                                      </button>
                                    ) : recState.isStageCompletionPending ? (
                                      <button
                                        type="button"
                                        onClick={() =>
                                          setFocReconciliationModalTarget({
                                            projectId: targetRootId,
                                            mode: 'complete-stage',
                                          })
                                        }
                                        className="no-glass-btn inline-flex items-center gap-1 px-2 py-1 rounded-md bg-amber-500 hover:bg-amber-600 text-white text-[10.5px] font-extrabold shadow-xs cursor-pointer animate-pulse"
                                        title="Mandatory Task Pending: Click to Complete Reconciliation Stage"
                                      >
                                        <ClipboardCheck className="w-3 h-3" />
                                        <span>Complete Stage (Required)</span>
                                      </button>
                                    ) : effScope !== 'sub' ? (
                                      <button
                                        type="button"
                                        onClick={() =>
                                          setFocReconciliationModalTarget({
                                            projectId: targetRootId,
                                            mode: 'handover',
                                          })
                                        }
                                        className="no-glass-btn inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-[10.5px] font-bold cursor-pointer"
                                        title="Submit Client FOC Reconciliation & Return Balance to Lock Materials"
                                      >
                                        <Lock className="w-3 h-3" />
                                        <span>Reconcile &amp; Return FOC</span>
                                      </button>
                                    ) : null}
                                  </div>
                                );
                              })()}
                            </div>
                          </td>

                          {/* 5. Clean Ghost Actions */}
                          <td className="py-4 pl-3 pr-5 text-right whitespace-nowrap">
                            <div className="inline-flex items-center justify-end gap-1">
                              {!isViewerOnly &&
                                (effScope === 'main' || effScope === 'individual') &&
                                (isAllSitesAdmin ||
                                  resolvedSite.siteId === 'ALL_AREAS' ||
                                  canUserManageProject(p)) && (
                                  <button
                                    type="button"
                                    onClick={() => handleOpenAddModal(p.projectTypeId, 'sub', p)}
                                    className="no-glass-btn px-2.5 py-1.5 rounded-lg bg-white hover:bg-teal-50 text-slate-700 hover:text-teal-800 border border-slate-200 hover:border-teal-300 text-[11.5px] font-semibold transition-colors inline-flex items-center gap-1 cursor-pointer shrink-0 shadow-2xs"
                                    title={`Add a Sub-Project under "${p.projectName}"`}
                                  >
                                    <Plus className="w-3.5 h-3.5 text-teal-600 shrink-0" />
                                    <span>Sub</span>
                                  </button>
                                )}
                              {canUserManageProject(p) ? (
                                <>
                                  <button
                                    type="button"
                                    onClick={() => handleOpenEditModal(p)}
                                    className="no-glass-btn p-1.5 rounded-lg hover:bg-slate-100 text-slate-500 hover:text-slate-900 transition-colors cursor-pointer shrink-0"
                                    title="Edit project details, scope, or parent Main Project"
                                  >
                                    <Edit2 className="w-3.5 h-3.5" />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setDeleteConfirmProject(p)}
                                    className="no-glass-btn p-1.5 rounded-lg hover:bg-rose-50 text-slate-400 hover:text-rose-600 transition-colors cursor-pointer shrink-0"
                                    title="Move project to Recycle Bin"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                </>
                              ) : (
                                <span
                                  className="inline-flex items-center gap-1 px-2 py-1 rounded-md bg-slate-100 text-slate-500 text-[11px] font-semibold"
                                  title="Branch Permission: You can only edit or delete projects assigned to your Site Branch"
                                >
                                  <Lock className="w-3 h-3 text-slate-400 shrink-0" />
                                  <span>{isViewerOnly ? 'View Only' : 'Other Branch'}</span>
                                </span>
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
            <TablePaginationBar
              currentPage={projectsPagination.currentPage}
              totalPages={projectsPagination.totalPages}
              totalItems={projectsPagination.totalItems}
              startIndex={projectsPagination.startIndex}
              endIndex={projectsPagination.endIndex}
              pageSize={projectsPagination.pageSize}
              onPageChange={projectsPagination.setCurrentPage}
              onPageSizeChange={projectsPagination.setPageSize}
              itemLabel="projects"
            />
          </div>
        </div>
      )}

      {/* TAB 2: PROJECT SECTIONS & MATERIAL TEMPLATES (MAIN ADMIN ONLY) */}
      {isMainAdmin && activeTab === 'sections' && (
        <div className="space-y-6">
          <div className="bg-white rounded-xl border border-slate-200 p-5 sm:p-6 shadow-xs space-y-5">
            <div className="flex flex-col lg:flex-row items-start lg:items-center justify-between gap-4 pb-4 border-b border-slate-200/80">
              <div className="space-y-1.5">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-xs font-bold tracking-wide text-emerald-700">
                    Section Template Library · Tailored for {activeIndustryLabel}
                  </span>
                  <span className={`px-2 py-0.5 rounded-md border text-[10px] font-bold ${activeIndustryProfile.badgeClasses}`}>
                    {activeIndustryLabel}
                  </span>
                </div>
                <h2 className="text-lg sm:text-xl font-extrabold text-slate-950 tracking-tight leading-snug">
                  {activeIndustryProfile.terminology.sectionLibraryHeading}
                </h2>
                <p className="text-sm text-slate-700 leading-relaxed max-w-4xl">
                  {activeIndustryProfile.terminology.sectionLibrarySubtitle} You can rename any template or add custom fields with <strong className="font-bold text-slate-900">+ Add Field</strong> before saving.
                </p>
              </div>
              <SplitActionButton
                tone="emerald"
                icon={Plus}
                onClick={() => handleOpenAddSectionModal('standard')}
                className="shrink-0"
              >
                Create Custom Section
              </SplitActionButton>
            </div>

            {/* 1-Click Industry-Scoped Section Template Loaders */}
            <div className="industry-glass-stage p-5 rounded-2xl space-y-5">
              {(() => {
                const allowedSet = new Set(activeIndustryProfile.allowedSectionPresets);
                const allowedUtilityPresets = CORE_UTILITY_PRESET_KEYS.filter((k) => allowedSet.has(k));
                const allowedSpecialtyPresets = SPECIALTY_TRADE_PRESET_KEYS.filter((k) => allowedSet.has(k));
                const totalIndustryPresets = allowedUtilityPresets.length + allowedSpecialtyPresets.length;

                const GLASS_TONE_BY_PRESET: Record<SectionIndustryPreset, string> = {
                  telecom_nc: 'glass-tone-emerald',
                  water_project: 'glass-tone-sapphire',
                  electric_project: 'glass-tone-amber',
                  solar_project: 'glass-tone-violet',
                  pantry_joinery: 'glass-tone-copper',
                  ceiling_installation: 'glass-tone-indigo',
                  landscaping_irrigation: 'glass-tone-jade',
                  aluminum_glazing: 'glass-tone-cyan',
                  hvac_cooling: 'glass-tone-teal',
                  cctv_security: 'glass-tone-ruby',
                  civil_road: 'glass-tone-obsidian',
                  standard: 'glass-tone-sapphire',
                };

                const renderPresetQuickCard = (presetKey: SectionIndustryPreset, phaseIdx: number) => {
                  const meta = INDUSTRY_SECTION_PRESETS[presetKey];
                  const theme = SECTION_PRESET_THEMES[presetKey];
                  const QuickIcon = theme.icon;
                  const glassTone = GLASS_TONE_BY_PRESET[presetKey] || 'glass-tone-sapphire';
                  const glassPhase = `glass-phase-${phaseIdx % 11}`;
                  return (
                    <button
                      key={presetKey}
                      type="button"
                      onClick={() => handleOpenAddSectionModal(presetKey)}
                      className={`no-glass-btn industry-glass-slab ${glassTone} ${glassPhase} group p-4 text-left cursor-pointer flex flex-col justify-between gap-3.5 min-h-[104px]`}
                    >
                      <span aria-hidden="true" className="industry-glass-aura" />
                      <span aria-hidden="true" className="industry-glass-frame" />

                      <div className="relative z-10 flex items-start gap-2.5 min-w-0">
                        <span className="industry-glass-icon w-8 h-8 rounded-lg flex items-center justify-center shrink-0 text-white border border-white/60 transition-transform duration-200 group-hover:scale-105">
                          <QuickIcon className="w-4 h-4" />
                        </span>
                        <span className="industry-glass-title text-[13.5px] font-extrabold leading-snug tracking-tight pt-0.5">
                          {presetKey === 'standard'
                            ? `${activeIndustryLabel} — Universal Section`
                            : meta.defaultSectionName}
                        </span>
                      </div>

                      <div className="relative z-10 flex items-center justify-between gap-2 text-[11px] pt-2 border-t border-slate-900/10">
                        <span className="industry-glass-meta font-semibold tabular-nums tracking-tight">
                          {presetKey === 'standard'
                            ? 'Flexible Custom Fields & BOM'
                            : `6 Core + ${meta.defaultCustomFields.length} Fields`}
                        </span>
                        <span className="industry-glass-code px-1.5 py-0.5 rounded-md font-mono text-[10.5px] font-extrabold tracking-wider shrink-0">
                          {meta.defaultCode}
                        </span>
                      </div>
                    </button>
                  );
                };

                return (
                  <>
                    {allowedUtilityPresets.length > 0 && (
                      <div className="relative z-10 space-y-3">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="text-xs font-extrabold uppercase tracking-wider text-slate-800">
                            {activeIndustryProfile.shortLabel} Core Templates{' '}
                            <span className="font-semibold text-slate-500 normal-case tracking-normal">(Click to add)</span>
                          </span>
                          <span className="text-xs font-bold text-emerald-700 tabular-nums">
                            {totalIndustryPresets} industry template{totalIndustryPresets === 1 ? '' : 's'} + Universal
                          </span>
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
                          {allowedUtilityPresets.map((key, idx) => renderPresetQuickCard(key, idx))}
                          {allowedSpecialtyPresets.length === 0 && renderPresetQuickCard('standard', allowedUtilityPresets.length)}
                        </div>
                      </div>
                    )}

                    {allowedSpecialtyPresets.length > 0 && (
                      <div
                        className={`relative z-10 space-y-3 ${
                          allowedUtilityPresets.length > 0 ? 'pt-4 border-t border-slate-300/75' : ''
                        }`}
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="block text-xs font-extrabold uppercase tracking-wider text-slate-800">
                            {activeIndustryType === 'construction'
                              ? 'Civil, Building & Site Trade Templates'
                              : `${activeIndustryProfile.shortLabel} Specialty Templates`}{' '}
                            <span className="font-semibold text-slate-500 normal-case tracking-normal">(Click any to add)</span>
                          </span>
                          {allowedUtilityPresets.length === 0 && (
                            <span className="text-xs font-bold text-emerald-700 tabular-nums">
                              {totalIndustryPresets} industry templates + Universal
                            </span>
                          )}
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
                          {allowedSpecialtyPresets.map((key, idx) =>
                            renderPresetQuickCard(key, idx + allowedUtilityPresets.length)
                          )}
                          {renderPresetQuickCard('standard', allowedUtilityPresets.length + allowedSpecialtyPresets.length)}
                        </div>
                      </div>
                    )}

                    {totalIndustryPresets === 0 && (
                      <div className="relative z-10 space-y-3">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="text-xs font-extrabold uppercase tracking-wider text-slate-800">
                            Universal Templates for {activeIndustryLabel}{' '}
                            <span className="font-semibold text-slate-500 normal-case tracking-normal">(Zero cross-industry clutter)</span>
                          </span>
                          <span className="text-xs font-bold text-emerald-700">
                            Clean Universal Mode
                          </span>
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
                          {renderPresetQuickCard('standard', 0)}
                        </div>
                      </div>
                    )}
                  </>
                );
              })()}
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {activeProjectTypes.map((pt, idx) => {
              const assignedProjects = activeProjects.filter((p) => p.projectTypeId === pt.id);
              const templateCount = (pt.templateItems || []).length;
              const isNcSection = isTelecomNewConnectionSection(pt);
              const effPresetKey = inferSectionIndustryPreset(pt);
              const effPresetMeta = INDUSTRY_SECTION_PRESETS[effPresetKey];
              const effCustomFields = getEffectiveSectionCustomFields(pt);
              const SectionIcon =
                effPresetKey === 'standard'
                  ? FolderKanban
                  : SECTION_PRESET_THEMES[effPresetKey]?.icon || FolderKanban;
              const palette = resolveSectionHubPalette(pt.color, effPresetKey, idx);

              return (
                <div
                  key={pt.id}
                  className={`org-shimmer-btn org-shimmer-light group relative rounded-2xl border overflow-hidden transition-all duration-200 hover:-translate-y-0.5 hover:shadow-[0_16px_32px_-14px_rgba(15,23,42,0.16)] flex flex-col justify-between ${palette.unselectedCard}`}
                >
                  {/* Luminous Top Accent Bar */}
                  <div
                    aria-hidden="true"
                    className={`h-1 w-full bg-gradient-to-r ${palette.topBar}`}
                  />

                  <div className="p-5 flex-1 flex flex-col justify-between gap-4">
                    <div>
                      {/* Top Header: Icon + Code + Title + Edit/Delete */}
                      <div className="flex items-start justify-between gap-3 mb-3">
                        <div className="flex items-center gap-3 min-w-0">
                          <div
                            className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 transition-transform duration-200 group-hover:scale-105 ${palette.iconTile}`}
                          >
                            <SectionIcon className="w-4.5 h-4.5" />
                          </div>
                          <div className="min-w-0">
                            <div className={`text-[11px] font-mono font-bold tracking-wider uppercase truncate ${palette.codeText}`}>
                              {pt.code || 'SEC'}
                            </div>
                            <h3 className="font-extrabold text-slate-900 text-sm tracking-tight leading-snug line-clamp-1 mt-0.5" title={pt.name}>
                              {pt.name}
                            </h3>
                          </div>
                        </div>

                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={() => handleOpenEditSectionModal(pt)}
                            className="no-glass-btn p-1.5 hover:bg-slate-100 rounded-lg text-slate-500 hover:text-slate-900 transition-colors cursor-pointer"
                            title="Edit section template, custom fields (+ Add Field) & workflow format"
                          >
                            <Edit2 className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeleteConfirmSection(pt)}
                            className="no-glass-btn p-1.5 hover:bg-rose-50 rounded-lg text-slate-400 hover:text-rose-600 transition-colors cursor-pointer"
                            title="Delete section"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>

                      {/* Clean Unboxed Workflow & Fields Metadata */}
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-600 font-medium mb-2.5">
                        <span className="font-semibold text-slate-800">
                          {isNcSection ? `${effPresetMeta.shortBadge} Workflow` : 'Standard Workflow'}
                        </span>
                        <span aria-hidden="true" className="text-slate-300">·</span>
                        <span className="tabular-nums">{effCustomFields.length} custom {effCustomFields.length === 1 ? 'field' : 'fields'}</span>
                      </div>

                      <p className="text-xs text-slate-500 leading-relaxed line-clamp-2 mb-3.5">
                        {pt.description || 'Custom engineering & utility project work section.'}
                      </p>

                      {effCustomFields.length > 0 && (
                        <div className="mb-3.5 text-[11px] text-slate-500 leading-relaxed line-clamp-1">
                          <span className="font-semibold text-slate-700">Fields: </span>
                          {effCustomFields.slice(0, 4).map((cf) => cf.label).join(' · ')}
                          {effCustomFields.length > 4 ? ` · +${effCustomFields.length - 4} more` : ''}
                        </div>
                      )}

                      {/* Crisp Tabular Metrics Strip */}
                      <div className="grid grid-cols-2 gap-3 py-3 border-y border-slate-200/75 text-xs">
                        <div>
                          <div className="text-[11px] text-slate-500 font-medium">Active Projects</div>
                          <div className={`text-lg font-black font-mono tabular-nums leading-tight mt-0.5 ${palette.countText}`}>
                            {assignedProjects.length}
                          </div>
                        </div>
                        <div className="border-l border-slate-200/75 pl-3">
                          <div className="text-[11px] text-slate-500 font-medium">BOM Template</div>
                          <div className={`text-lg font-black font-mono tabular-nums leading-tight mt-0.5 ${templateCount > 0 ? 'text-emerald-700' : 'text-slate-400'}`}>
                            {templateCount} <span className="text-[11px] font-sans font-semibold">{templateCount === 1 ? 'item' : 'items'}</span>
                          </div>
                        </div>
                      </div>
                    </div>

                    {/* Action Controls */}
                    <div className="flex flex-col gap-2">
                      <button
                        type="button"
                        onClick={() => handleOpenEditSectionModal(pt)}
                        className={`no-glass-btn w-full min-h-[36px] px-3 py-1.5 rounded-[10px] text-xs font-bold flex items-center justify-center gap-1.5 transition cursor-pointer ${palette.openBtn}`}
                      >
                        <Plus className="w-3.5 h-3.5 shrink-0" />
                        <span>Configure Fields / + Add Field ({effCustomFields.length})</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleOpenTemplateModal(pt)}
                        className="no-glass-btn w-full min-h-[38px] px-3 py-2 bg-slate-900 hover:bg-slate-800 text-white rounded-[10px] text-xs font-bold flex items-center justify-center gap-2 transition cursor-pointer shadow-xs"
                      >
                        <Settings className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                        <span>{templateCount > 0 ? 'Edit Material Template (BOM)' : 'Configure Material Template'}</span>
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* CREATE / EDIT PROJECT MODAL */}
      {showAddModal && (() => {
        const step1Done = Boolean(projectTypeId);
        const step2Done = Boolean(
          projectScope === 'main' ||
            projectScope === 'individual' ||
            (projectScope === 'sub' && parentProjectId)
        );
        const step3Done = Boolean(assignedSiteId);
        const step4Done = Boolean(
          approvalStage &&
            projectId.trim() &&
            referenceNo.trim() &&
            (editingProject || approvalConfirmed)
        );
        const step5Done = Boolean(projectName.trim());

        const modalSteps = [
          { num: 1, label: 'Section', done: step1Done },
          { num: 2, label: 'Structure', done: step1Done && step2Done },
          { num: 3, label: 'Branch Area', done: step1Done && step3Done },
          { num: 4, label: 'Approval', done: step1Done && step4Done },
          { num: 5, label: 'Details', done: step1Done && step5Done },
        ];

        const scopeSummaryLabel =
          projectScope === 'main'
            ? isModalNewConnection
              ? 'Main Project (New Connections)'
              : 'Major / Main Project'
            : projectScope === 'sub'
            ? 'Sub-Project (Site Area)'
            : isModalNewConnection
            ? 'Standalone Area Project'
            : 'Individual Project';

        return (
          <div className="fixed inset-0 z-50 bg-slate-950/55 backdrop-blur-xs flex items-center justify-center p-3 sm:p-5">
            <div className="bg-white rounded-2xl shadow-[0_24px_64px_-16px_rgba(15,23,42,0.32)] max-w-3xl w-full border border-slate-200/90 max-h-[92vh] flex flex-col overflow-hidden">
              {/* STICKY MODAL HEADER */}
              <div className="px-6 pt-5 pb-4 bg-white border-b border-slate-200/80 shrink-0">
                <div className="flex items-start justify-between gap-4">
                  <div className="flex items-center gap-3.5 min-w-0">
                    <div className="w-10 h-10 rounded-xl bg-emerald-50 border border-emerald-200/70 flex items-center justify-center shrink-0">
                      <Briefcase className="w-5 h-5 text-emerald-700" />
                    </div>
                    <div className="min-w-0">
                      <h3 className="text-base sm:text-[17px] font-bold text-slate-900 tracking-tight truncate">
                        {editingProject ? 'Edit Project & Hierarchy Details' : 'Register New Project'}
                      </h3>
                      <p className="text-xs text-slate-500 mt-0.5">
                        {editingProject
                          ? 'Update project structure, assigned site branch, or approval details safely.'
                          : 'Follow the 5 quick steps below to register an approved Main, Sub, or Individual project.'}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowAddModal(false)}
                    aria-label="Close modal"
                    className="w-8 h-8 rounded-lg flex items-center justify-center text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors cursor-pointer shrink-0"
                  >
                    <X className="w-4.5 h-4.5" />
                  </button>
                </div>

                {/* COMPACT STEP PROGRESS BAR */}
                <div className="mt-4 pt-3 border-t border-slate-100 flex items-center gap-1.5 sm:gap-2 overflow-x-auto no-scrollbar">
                  {modalSteps.map((st, idx) => (
                    <React.Fragment key={st.num}>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <span
                          className={`w-5 h-5 rounded-full flex items-center justify-center text-[10px] font-bold transition-colors ${
                            st.done
                              ? 'bg-emerald-600 text-white'
                              : st.num === 1 || step1Done
                              ? 'bg-slate-100 text-slate-700 border border-slate-300/80'
                              : 'bg-slate-100 text-slate-400'
                          }`}
                        >
                          {st.done ? <Check className="w-3 h-3 stroke-[2.5]" /> : st.num}
                        </span>
                        <span
                          className={`text-[11px] font-semibold transition-colors ${
                            st.done
                              ? 'text-emerald-800'
                              : st.num === 1 || step1Done
                              ? 'text-slate-700'
                              : 'text-slate-400'
                          }`}
                        >
                          {st.label}
                        </span>
                      </div>
                      {idx < modalSteps.length - 1 && (
                        <div
                          className={`flex-1 min-w-3 h-px transition-colors ${
                            st.done ? 'bg-emerald-300' : 'bg-slate-200'
                          }`}
                        />
                      )}
                    </React.Fragment>
                  ))}
                </div>
              </div>

              {/* SCROLLABLE FORM BODY + STICKY FOOTER */}
              <form onSubmit={handleSaveProject} className="flex flex-col flex-1 min-h-0">
                <div className="flex-1 overflow-y-auto px-5 sm:px-6 py-5 bg-slate-50/50 space-y-5">
                  {/* NOTICES & VALIDATION FEEDBACK */}
                  {editingProject && (
                    <div className="px-4 py-3 bg-emerald-50/70 border border-emerald-200/80 rounded-xl text-xs text-emerald-950 flex items-start gap-2.5 leading-relaxed">
                      <Info className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5" />
                      <div>
                        <span className="font-semibold">Zero-Data-Loss Guarantee:</span> You can safely change a project&apos;s structure type, link it under a Main Project, or move it to another section. All logged material usages and vouchers remain 100% intact.
                      </div>
                    </div>
                  )}

                  {existingMatchesInModal.length > 0 && (
                    <div className="px-4 py-3 bg-amber-50/80 border border-amber-200 rounded-xl text-xs text-amber-950 flex items-start gap-2.5 leading-relaxed">
                      <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                      <div>
                        <span className="font-semibold">Existing Record Notice:</span> Found {existingMatchesInModal.length} existing project(s) with matching Site ID, Phone, or Name:
                        <div className="mt-1 font-semibold text-amber-900 font-mono text-[11px]">
                          {existingMatchesInModal.map((m) => `"${m.projectName}" (${m.projectId})`).join(' | ')}
                        </div>
                      </div>
                    </div>
                  )}

                  {formError && (
                    <div className="px-4 py-3 bg-rose-50 border border-rose-200 rounded-xl text-xs text-rose-700 font-semibold flex items-center gap-2">
                      <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0" />
                      <span>{formError}</span>
                    </div>
                  )}

                  {/* STEP 1: PROJECT SECTION / TYPE */}
                  <section
                    className={`bg-white rounded-xl border p-5 transition-all duration-150 ${
                      !projectTypeId
                        ? 'border-emerald-400/90 ring-4 ring-emerald-500/10 shadow-xs'
                        : 'border-slate-200/90 shadow-[0_1px_2px_rgba(15,23,42,0.03)]'
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2 mb-3.5">
                      <div className="flex items-center gap-2.5">
                        <span
                          className={`w-6 h-6 rounded-full flex items-center justify-center text-[11px] font-bold shrink-0 ${
                            step1Done
                              ? 'bg-emerald-600 text-white'
                              : 'bg-slate-900 text-white'
                          }`}
                        >
                          {step1Done ? <Check className="w-3.5 h-3.5 stroke-[2.5]" /> : '1'}
                        </span>
                        <div>
                          <label className="text-[13px] font-bold text-slate-900 tracking-tight flex items-center gap-1.5">
                            <span>Project Section / Type</span>
                            <span className="text-rose-500">*</span>
                          </label>
                          <p className="text-[11px] text-slate-500">
                            Select the department or operational category for this project
                          </p>
                        </div>
                      </div>

                      {isMainAdmin && (
                        <div className="flex items-center gap-1.5">
                          {selectedModalSection && (
                            <button
                              type="button"
                              onClick={() => {
                                setShowAddModal(false);
                                handleOpenEditSectionModal(selectedModalSection);
                              }}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-semibold text-slate-600 hover:text-slate-900 hover:bg-slate-100 transition-colors cursor-pointer"
                            >
                              <SlidersHorizontal className="w-3 h-3" />
                              <span>Edit Fields</span>
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => {
                              setShowAddModal(false);
                              handleOpenAddSectionModal();
                            }}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-semibold text-emerald-700 hover:text-emerald-800 hover:bg-emerald-50 transition-colors cursor-pointer"
                          >
                            <Plus className="w-3.5 h-3.5" />
                            <span>New Section</span>
                          </button>
                        </div>
                      )}
                    </div>

                    <div className="relative">
                      <Layers className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <select
                        required
                        value={projectTypeId}
                        onChange={(e) => {
                          const prevSecId = projectTypeId;
                          const nextSecId = e.target.value;
                          setProjectTypeId(nextSecId);
                          const nextSecObj = activeProjectTypes.find((pt) => pt.id === nextSecId);
                          if (!editingProject && !prevSecId && nextSecObj && isTelecomNewConnectionSection(nextSecObj)) {
                            setProjectScope('main');
                            const nextMain = getNextMainProjectSeq();
                            setParentProjectId('');
                            setProjectId(nextMain.projectId);
                            setAssignedSiteId(
                              isAllSitesAdmin
                                ? 'ALL_AREAS'
                                : userDefaultBranchSiteId || accessibleBranchSites[0]?.id || ''
                            );
                            setDistrict('');
                            setSubArea('');
                          } else if (projectScope === 'sub') {
                            const matchingMain = activeProjects.find((p) => {
                              if (p.parentProjectId || p.projectScope === 'sub') return false;
                              if (p.ncNumber && getEffectiveScope(p) !== 'main') return false;
                              if (editingProject && p.id === editingProject.id) return false;
                              if (!nextSecId) return true;
                              if (p.projectTypeId) return p.projectTypeId === nextSecId;
                              if (p.projectTypeName && nextSecObj) {
                                return p.projectTypeName.trim().toLowerCase() === nextSecObj.name.trim().toLowerCase();
                              }
                              return false;
                            });
                            setParentProjectId(matchingMain?.id || '');
                          }
                        }}
                        className={`w-full h-11 pl-10 pr-10 rounded-xl text-sm font-semibold bg-white appearance-none cursor-pointer transition-all focus:outline-none focus:ring-4 focus:ring-emerald-600/10 focus:border-emerald-600 ${
                          !projectTypeId
                            ? 'border border-emerald-400 text-slate-600'
                            : 'border border-slate-300 hover:border-slate-400 text-slate-900'
                        }`}
                      >
                        <option value="">Select a Project Section...</option>
                        {activeProjectTypes.map((pt) => (
                          <option key={pt.id} value={pt.id}>
                            {pt.name} {pt.code ? `(${pt.code})` : ''}
                          </option>
                        ))}
                      </select>
                      <ChevronDown className="w-4 h-4 text-slate-400 absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    </div>

                    {!projectTypeId && (
                      <p className="mt-2.5 text-xs text-slate-600 flex items-center gap-1.5">
                        <Info className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                        <span>
                          {activeProjectTypes.length === 0
                            ? isMainAdmin
                              ? 'No sections found yet — click "New Section" above to create your first section.'
                              : 'No project sections configured yet — please contact the Main Admin to create a Project Section first.'
                            : 'Choose a Project Section first to unlock the remaining steps below.'}
                        </span>
                      </p>
                    )}
                  </section>

                  <div
                    aria-disabled={!projectTypeId}
                    className={`space-y-5 transition-opacity duration-200 ${
                      !projectTypeId ? 'opacity-45 pointer-events-none select-none' : ''
                    }`}
                  >
                    {/* STEP 2: PROJECT STRUCTURE TYPE */}
                    <section className="bg-white rounded-xl border border-slate-200/90 p-5 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
                      <div className="flex items-center gap-2.5 mb-3.5">
                        <span
                          className={`w-6 h-6 rounded-full flex items-center justify-center text-[11px] font-bold shrink-0 ${
                            step1Done && step2Done
                              ? 'bg-emerald-600 text-white'
                              : 'bg-slate-100 text-slate-700 border border-slate-300/80'
                          }`}
                        >
                          {step1Done && step2Done ? <Check className="w-3.5 h-3.5 stroke-[2.5]" /> : '2'}
                        </span>
                        <div>
                          <label className="text-[13px] font-bold text-slate-900 tracking-tight">
                            Project Structure Type <span className="text-rose-500">*</span>
                          </label>
                          <p className="text-[11px] text-slate-500">
                            Choose how stock allocation and area sub-projects are organized
                          </p>
                        </div>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                        {/* MAIN PROJECT CARD */}
                        <button
                          type="button"
                          onClick={() => {
                            setProjectScope('main');
                            if (!editingProject) {
                              const nextMain = getNextMainProjectSeq();
                              setParentProjectId('');
                              setProjectId(nextMain.projectId);
                              setAssignedSiteId(
                                isAllSitesAdmin
                                  ? 'ALL_AREAS'
                                  : userDefaultBranchSiteId || accessibleBranchSites[0]?.id || ''
                              );
                              setDistrict('');
                              setSubArea('');
                            }
                          }}
                          className={`group p-3.5 rounded-xl border text-left transition-all duration-150 cursor-pointer flex flex-col justify-between ${
                            projectScope === 'main'
                              ? 'bg-emerald-50/55 border-emerald-600 ring-2 ring-emerald-600/15 shadow-xs'
                              : 'bg-white hover:bg-slate-50/80 border-slate-200 hover:border-slate-300'
                          }`}
                        >
                          <div>
                            <div className="flex items-center justify-between gap-2 mb-2.5">
                              <span
                                className={`w-8 h-8 rounded-lg flex items-center justify-center transition-colors ${
                                  projectScope === 'main'
                                    ? 'bg-emerald-600 text-white'
                                    : 'bg-slate-100 text-slate-600 group-hover:bg-slate-200/70'
                                }`}
                              >
                                <Building2 className="w-4 h-4" />
                              </span>
                              <span
                                className={`w-4.5 h-4.5 rounded-full flex items-center justify-center border transition-colors ${
                                  projectScope === 'main'
                                    ? 'bg-emerald-600 border-emerald-600 text-white'
                                    : 'border-slate-300 bg-white'
                                }`}
                              >
                                {projectScope === 'main' && <Check className="w-3 h-3 stroke-[2.75]" />}
                              </span>
                            </div>
                            <div className="text-[13px] font-bold text-slate-900 leading-snug">
                              {isModalNewConnection ? 'Main Project' : 'Major / Main Project'}
                            </div>
                            <div className="text-[11.5px] text-slate-500 mt-1 leading-relaxed">
                              {isModalNewConnection
                                ? 'Umbrella project for New Connections across ALL AREAS or a specific branch. Receives bulk Client FOC stock.'
                                : 'Umbrella project that receives bulk Free Stock for multiple Sub-Projects.'}
                            </div>
                          </div>
                        </button>

                        {/* SUB-PROJECT CARD */}
                        <button
                          type="button"
                          onClick={() => {
                            setProjectScope('sub');
                            if (!editingProject) {
                              setAssignedSiteId(
                                isAllSitesAdmin
                                  ? 'ALL_AREAS'
                                  : userDefaultBranchSiteId || accessibleBranchSites[0]?.id || ''
                              );
                              setDistrict('');
                              setSubArea('');
                              if (!parentProjectId) {
                                const subCount = activeProjects.filter((p) => getEffectiveScope(p) === 'sub').length;
                                const year = new Date().getFullYear();
                                setProjectId(`SUB-${year}-${String(subCount + 1).padStart(4, '0')}`);
                                setProjectName('');
                              }
                            }
                          }}
                          className={`group p-3.5 rounded-xl border text-left transition-all duration-150 cursor-pointer flex flex-col justify-between ${
                            projectScope === 'sub'
                              ? 'bg-emerald-50/55 border-emerald-600 ring-2 ring-emerald-600/15 shadow-xs'
                              : 'bg-white hover:bg-slate-50/80 border-slate-200 hover:border-slate-300'
                          }`}
                        >
                          <div>
                            <div className="flex items-center justify-between gap-2 mb-2.5">
                              <span
                                className={`w-8 h-8 rounded-lg flex items-center justify-center transition-colors ${
                                  projectScope === 'sub'
                                    ? 'bg-emerald-600 text-white'
                                    : 'bg-slate-100 text-slate-600 group-hover:bg-slate-200/70'
                                }`}
                              >
                                <CornerDownRight className="w-4 h-4" />
                              </span>
                              <span
                                className={`w-4.5 h-4.5 rounded-full flex items-center justify-center border transition-colors ${
                                  projectScope === 'sub'
                                    ? 'bg-emerald-600 border-emerald-600 text-white'
                                    : 'border-slate-300 bg-white'
                                }`}
                              >
                                {projectScope === 'sub' && <Check className="w-3 h-3 stroke-[2.75]" />}
                              </span>
                            </div>
                            <div className="text-[13px] font-bold text-slate-900 leading-snug">
                              {isModalNewConnection ? 'Sub-Project (Site Area)' : 'Sub-Project'}
                            </div>
                            <div className="text-[11.5px] text-slate-500 mt-1 leading-relaxed">
                              {isModalNewConnection
                                ? 'Auto-links a Site Area under an existing Main Project without extra customer/DP clutter.'
                                : "Operates under a Main Project and deducts from the Main Project's Free Stock."}
                            </div>
                          </div>
                        </button>

                        {/* INDIVIDUAL PROJECT CARD */}
                        <button
                          type="button"
                          onClick={() => {
                            setProjectScope('individual');
                            if (!editingProject) {
                              const nextInd = getNextIndividualProjectSeq();
                              setParentProjectId('');
                              setProjectId(nextInd.projectId);
                              setAssignedSiteId(
                                isAllSitesAdmin
                                  ? 'ALL_AREAS'
                                  : userDefaultBranchSiteId || accessibleBranchSites[0]?.id || ''
                              );
                              setDistrict('');
                              setSubArea('');
                            }
                          }}
                          className={`group p-3.5 rounded-xl border text-left transition-all duration-150 cursor-pointer flex flex-col justify-between ${
                            projectScope === 'individual'
                              ? 'bg-emerald-50/55 border-emerald-600 ring-2 ring-emerald-600/15 shadow-xs'
                              : 'bg-white hover:bg-slate-50/80 border-slate-200 hover:border-slate-300'
                          }`}
                        >
                          <div>
                            <div className="flex items-center justify-between gap-2 mb-2.5">
                              <span
                                className={`w-8 h-8 rounded-lg flex items-center justify-center transition-colors ${
                                  projectScope === 'individual'
                                    ? 'bg-emerald-600 text-white'
                                    : 'bg-slate-100 text-slate-600 group-hover:bg-slate-200/70'
                                }`}
                              >
                                <FileText className="w-4 h-4" />
                              </span>
                              <span
                                className={`w-4.5 h-4.5 rounded-full flex items-center justify-center border transition-colors ${
                                  projectScope === 'individual'
                                    ? 'bg-emerald-600 border-emerald-600 text-white'
                                    : 'border-slate-300 bg-white'
                                }`}
                              >
                                {projectScope === 'individual' && <Check className="w-3 h-3 stroke-[2.75]" />}
                              </span>
                            </div>
                            <div className="text-[13px] font-bold text-slate-900 leading-snug">
                              {isModalNewConnection ? 'Standalone Area Project' : 'Individual Project'}
                            </div>
                            <div className="text-[11.5px] text-slate-500 mt-1 leading-relaxed">
                              {isModalNewConnection
                                ? 'Single standalone New Connection project for an area using Company Stock.'
                                : 'Single standalone project with its own direct stock & usage tracking.'}
                            </div>
                          </div>
                        </button>
                      </div>

                      {/* PARENT MAIN PROJECT SELECTOR (WHEN SUB-PROJECT IS SELECTED) */}
                      {projectScope === 'sub' && (
                        <div className="mt-4 pt-4 border-t border-slate-100">
                          <label className="block text-xs font-semibold text-slate-800 mb-1.5">
                            {isModalNewConnection
                              ? 'Parent Main Project (Main Project → Site Area Sub-Project) *'
                              : 'Parent Major / Main Project *'}
                          </label>
                          {selectableParentProjects.length === 0 ? (
                            <div className="px-3.5 py-2.5 bg-amber-50/80 border border-amber-200 rounded-xl text-xs text-amber-900 flex items-start gap-2 leading-relaxed">
                              <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                              <span>
                                No Main Project registered yet for this section. Select{' '}
                                <strong className="font-semibold">Main Project</strong> above to register your Main Project first.
                              </span>
                            </div>
                          ) : (
                            <div className="relative">
                              <GitBranch className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                              <select
                                value={parentProjectId}
                                onChange={(e) => handleParentProjectChange(e.target.value)}
                                required
                                className="w-full h-10.5 pl-10 pr-10 border border-slate-300 hover:border-slate-400 rounded-xl text-xs sm:text-[13px] font-semibold text-slate-900 bg-white appearance-none cursor-pointer focus:border-emerald-600 focus:ring-4 focus:ring-emerald-600/10 focus:outline-none transition-all"
                              >
                                <option value="">Choose Parent Main Project...</option>
                                {selectableParentProjects.map((mp) => {
                                  const mpSite = resolveProjectSite(mp);
                                  const mpFoc = getProjectFreeStockList(mp.id);
                                  const mpClients = Array.from(
                                    new Set(mpFoc.flatMap((f) => f.clientNames || (f.clientName ? [f.clientName] : [])))
                                  ).join(', ') || mp.customerName || '';
                                  return (
                                    <option key={mp.id} value={mp.id}>
                                      [{mp.projectId}] {mp.projectName}
                                      {mpSite.siteName ? ` — Area: ${mpSite.siteName}` : ''}
                                      {mpClients ? ` — Client: ${mpClients}` : ''}
                                      {mpFoc.length > 0 ? ` — Client FOC Stock (${mpFoc.length} items)` : ''}
                                    </option>
                                  );
                                })}
                              </select>
                              <ChevronDown className="w-4 h-4 text-slate-400 absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                            </div>
                          )}
                          {(() => {
                            const chosenParent = selectableParentProjects.find((mp) => mp.id === parentProjectId);
                            const chosenParentFoc = chosenParent ? getProjectFreeStockList(chosenParent.id) : [];
                            const chosenClients = Array.from(
                              new Set(chosenParentFoc.flatMap((f) => f.clientNames || (f.clientName ? [f.clientName] : [])))
                            ).join(', ') || chosenParent?.customerName || '';
                            if (chosenParent && chosenParentFoc.length > 0) {
                              return (
                                <div className="mt-2.5 px-3 py-2 bg-purple-50/70 border border-purple-200/80 rounded-lg text-[11.5px] text-purple-900 flex items-start gap-2 leading-relaxed">
                                  <Gift className="w-3.5 h-3.5 text-purple-600 shrink-0 mt-0.5" />
                                  <span>
                                    <strong className="font-semibold">Client FOC Free Stock Available</strong> on{' '}
                                    <span className="font-mono font-semibold">[{chosenParent.projectId}]</span>
                                    {chosenClients ? ` (${chosenClients})` : ''} — {chosenParentFoc.length} material item{chosenParentFoc.length > 1 ? 's' : ''}. Usage logged in this Site Area automatically deducts from the Main Project&apos;s FOC balance.
                                  </span>
                                </div>
                              );
                            }
                            return (
                              <p className="mt-2 text-[11.5px] text-slate-500 flex items-start gap-1.5 leading-relaxed">
                                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0 mt-0.5" />
                                <span>
                                  Your Site Area is automatically linked as a Sub-Project under this Main Project so area usage and Main Project balances reconcile automatically.
                                </span>
                              </p>
                            );
                          })()}
                        </div>
                      )}
                    </section>

                    {/* STEP 3: ASSIGNED SITE BRANCH / AREA */}
                    <section className="bg-white rounded-xl border border-slate-200/90 p-5 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
                      <div className="flex flex-wrap items-center justify-between gap-2 mb-3.5">
                        <div className="flex items-center gap-2.5">
                          <span
                            className={`w-6 h-6 rounded-full flex items-center justify-center text-[11px] font-bold shrink-0 ${
                              step1Done && step3Done
                                ? 'bg-emerald-600 text-white'
                                : 'bg-slate-100 text-slate-700 border border-slate-300/80'
                            }`}
                          >
                            {step1Done && step3Done ? <Check className="w-3.5 h-3.5 stroke-[2.5]" /> : '3'}
                          </span>
                          <div>
                            <label className="text-[13px] font-bold text-slate-900 tracking-tight">
                              {projectScope === 'sub'
                                ? 'Sub-Project Site Area'
                                : 'Assigned Site Branch / Area'}{' '}
                              <span className="text-rose-500">*</span>
                            </label>
                            <p className="text-[11px] text-slate-500">
                              {projectScope === 'sub'
                                ? 'Selecting a site branch automatically fills the Sub-Project ID and name'
                                : 'Link this project to a specific branch or open it to all site areas'}
                            </p>
                          </div>
                        </div>

                        <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-emerald-700">
                          {assignedSiteId === 'ALL_AREAS' ? (
                            <>
                              <Globe className="w-3.5 h-3.5" />
                              <span>Open to All Sites</span>
                            </>
                          ) : projectScope === 'sub' ? (
                            <>
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              <span>Site Area Auto-Link</span>
                            </>
                          ) : (
                            <>
                              <Building2 className="w-3.5 h-3.5" />
                              <span>Branch Link Required</span>
                            </>
                          )}
                        </span>
                      </div>

                      <div className="relative">
                        {assignedSiteId === 'ALL_AREAS' ? (
                          <Globe className="w-4 h-4 text-emerald-600 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                        ) : (
                          <Building2 className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                        )}
                        <select
                          required
                          value={assignedSiteId}
                          onChange={(e) => {
                            const nextId = e.target.value;
                            setAssignedSiteId(nextId);
                            if (nextId === 'ALL_AREAS') {
                              return;
                            }
                            const chosenSite = branchSites.find((b) => b.id === nextId);
                            if (chosenSite) {
                              if (projectScope === 'sub' && !editingProject) {
                                const parentObj = activeProjects.find((p) => p.id === parentProjectId);
                                const autoSub = buildAutoAreaSubProjectFields(parentObj, nextId);
                                setProjectId(autoSub.subProjectId);
                                setProjectName(autoSub.subProjectName);
                              }
                            }
                          }}
                          className="w-full h-11 pl-10 pr-10 border border-slate-300 hover:border-slate-400 rounded-xl text-xs sm:text-sm font-semibold text-slate-900 bg-white appearance-none cursor-pointer focus:border-emerald-600 focus:ring-4 focus:ring-emerald-600/10 focus:outline-none transition-all"
                        >
                          <option value="">Select Assigned Site Branch / Area...</option>
                          {isAllSitesAdmin && (
                            <option value="ALL_AREAS">
                              ALL AREAS — All Site Branches (Any Site Can Request FOC &amp; Log Usage)
                            </option>
                          )}
                          {accessibleBranchSites.map((bs) => (
                            <option key={bs.id} value={bs.id}>
                              {bs.name} {bs.location ? `(${bs.location})` : ''}
                            </option>
                          ))}
                        </select>
                        <ChevronDown className="w-4 h-4 text-slate-400 absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                      </div>

                      <div className="mt-3 px-3.5 py-2.5 bg-slate-50 border border-slate-200/75 rounded-lg text-[11.5px] text-slate-600 flex items-start gap-2 leading-relaxed">
                        {assignedSiteId === 'ALL_AREAS' ? (
                          <>
                            <Globe className="w-3.5 h-3.5 text-sky-600 shrink-0 mt-0.5" />
                            <span>
                              <strong className="text-slate-800">All Areas Active:</strong> When Client Free-Issue (FOC) stock is received for this Main Project, <strong className="text-slate-800">any Site Branch</strong> can request FOC stock from Central Stock and log usage — each Site Area will appear automatically as a Sub-Project under this Main Project.
                            </span>
                          </>
                        ) : projectScope === 'sub' ? (
                          <>
                            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0 mt-0.5" />
                            <span>
                              <strong className="text-slate-800">Site Area Auto-Selected:</strong>{' '}
                              <strong className="text-slate-800">
                                {branchSites.find((b) => b.id === assignedSiteId)?.name || 'Selected Area'}
                              </strong>{' '}
                              operates as a Sub-Project under the selected Main Project. Logging usage in Material Usage at any Site Area also auto-creates and links that Site Area&apos;s Sub-Project flow.
                            </span>
                          </>
                        ) : (
                          <>
                            <Info className="w-3.5 h-3.5 text-slate-500 shrink-0 mt-0.5" />
                            <span>
                              Client Free-Issue (FOC) stock enters <strong className="text-slate-800">Main Central Warehouse</strong> first and is allocated to this Site Branch (or select <strong className="text-slate-800">ALL AREAS</strong> above to let all Site Areas work as Sub-Projects under it).
                            </span>
                          </>
                        )}
                      </div>
                    </section>

                    {/* STEP 4: OFFICIAL APPROVAL & REFERENCE */}
                    <section className="bg-white rounded-xl border border-slate-200/90 p-5 shadow-[0_1px_2px_rgba(15,23,42,0.03)] space-y-4">
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex items-center gap-2.5">
                          <span
                            className={`w-6 h-6 rounded-full flex items-center justify-center text-[11px] font-bold shrink-0 ${
                              step1Done && step4Done
                                ? 'bg-emerald-600 text-white'
                                : 'bg-slate-100 text-slate-700 border border-slate-300/80'
                            }`}
                          >
                            {step1Done && step4Done ? <Check className="w-3.5 h-3.5 stroke-[2.5]" /> : '4'}
                          </span>
                          <div>
                            <h4 className="text-[13px] font-bold text-slate-900 tracking-tight">
                              Official Approval &amp; Reference <span className="text-rose-500">*</span>
                            </h4>
                            <p className="text-[11px] text-slate-500">
                              Register only officially Approved, Passed, or Ready to Implement projects with a verified Reference No.
                            </p>
                          </div>
                        </div>
                        <ShieldCheck className="w-4.5 h-4.5 text-emerald-600 shrink-0 mt-0.5" />
                      </div>

                      <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-2">
                          Official Approval / Implementation Stage <span className="text-rose-500">*</span>
                        </label>
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                          {PROJECT_APPROVAL_STAGES.map((stage) => {
                            const isSelected = approvalStage === stage;
                            return (
                              <button
                                key={stage}
                                type="button"
                                onClick={() => setApprovalStage(stage)}
                                className={`px-3.5 py-2.5 rounded-xl border text-left transition-all duration-150 cursor-pointer flex items-center justify-between gap-2 ${
                                  isSelected
                                    ? 'bg-emerald-50/70 text-emerald-950 border-emerald-600 ring-2 ring-emerald-600/15 shadow-2xs'
                                    : 'bg-white hover:bg-slate-50 text-slate-700 border-slate-200 hover:border-slate-300'
                                }`}
                              >
                                <span className="text-xs font-semibold">{stage}</span>
                                <span
                                  className={`w-4 h-4 rounded-full flex items-center justify-center border shrink-0 transition-colors ${
                                    isSelected
                                      ? 'bg-emerald-600 border-emerald-600 text-white'
                                      : 'border-slate-300 bg-white'
                                  }`}
                                >
                                  {isSelected && <Check className="w-2.5 h-2.5 stroke-[3]" />}
                                </span>
                              </button>
                            );
                          })}
                        </div>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                        <div>
                          <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                            {projectScope === 'main'
                              ? 'Main Project ID'
                              : projectScope === 'sub'
                              ? 'Sub-Project (Area) ID'
                              : 'Project ID'}{' '}
                            <span className="text-rose-500">*</span>
                          </label>
                          <div className="relative">
                            <Hash className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                            <input
                              type="text"
                              required
                              value={projectId}
                              onChange={(e) => setProjectId(e.target.value.toUpperCase())}
                              placeholder="e.g. MAJ-2026-0001"
                              className="w-full h-10.5 pl-9 pr-3 border border-slate-300 hover:border-slate-400 rounded-xl text-xs sm:text-[13px] font-mono tabular-nums font-semibold text-slate-900 bg-white uppercase focus:border-emerald-600 focus:ring-4 focus:ring-emerald-600/10 focus:outline-none transition-all"
                            />
                          </div>
                        </div>

                        <div>
                          <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                            Official Reference / Approval No <span className="text-rose-500">*</span>
                          </label>
                          <div className="relative">
                            <FileText className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                            <input
                              type="text"
                              required
                              value={referenceNo}
                              onChange={(e) => setReferenceNo(e.target.value)}
                              placeholder="e.g. WO-2026-0412, PO/EST/884"
                              className="w-full h-10.5 pl-9 pr-3 border border-slate-300 hover:border-slate-400 rounded-xl text-xs sm:text-[13px] font-mono tabular-nums font-semibold text-slate-900 bg-white focus:border-emerald-600 focus:ring-4 focus:ring-emerald-600/10 focus:outline-none transition-all"
                            />
                          </div>
                        </div>
                      </div>

                      {!editingProject && (
                        <label
                          className={`flex items-start gap-3 p-3 rounded-xl border cursor-pointer select-none transition-colors ${
                            approvalConfirmed
                              ? 'bg-emerald-50/60 border-emerald-300'
                              : 'bg-slate-50/70 border-slate-200 hover:border-slate-300'
                          }`}
                        >
                          <input
                            type="checkbox"
                            checked={approvalConfirmed}
                            onChange={(e) => setApprovalConfirmed(e.target.checked)}
                            className="mt-0.5 w-4 h-4 rounded border-slate-300 text-emerald-600 focus:ring-emerald-600 cursor-pointer shrink-0"
                          />
                          <span className="text-xs text-slate-700 leading-relaxed">
                            I confirm this project is officially{' '}
                            <strong className="font-semibold text-emerald-800">
                              {approvalStage || 'Approved / Passed / Ready to Implement'}
                            </strong>{' '}
                            and the Reference Number entered above is valid for field material usage tracking.{' '}
                            <span className="text-rose-500">*</span>
                          </span>
                        </label>
                      )}
                    </section>

                    {/* STEP 5: PROJECT DETAILS & METADATA */}
                    <section className="bg-white rounded-xl border border-slate-200/90 p-5 shadow-[0_1px_2px_rgba(15,23,42,0.03)] space-y-4">
                      <div className="flex items-center gap-2.5">
                        <span
                          className={`w-6 h-6 rounded-full flex items-center justify-center text-[11px] font-bold shrink-0 ${
                            step1Done && step5Done
                              ? 'bg-emerald-600 text-white'
                              : 'bg-slate-100 text-slate-700 border border-slate-300/80'
                          }`}
                        >
                          {step1Done && step5Done ? <Check className="w-3.5 h-3.5 stroke-[2.5]" /> : '5'}
                        </span>
                        <div>
                          <h4 className="text-[13px] font-bold text-slate-900 tracking-tight">
                            Project Details &amp; Ownership
                          </h4>
                          <p className="text-[11px] text-slate-500">
                            Enter the project display name, client principal, and manager information
                          </p>
                        </div>
                      </div>

                      <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                          {projectScope === 'main'
                            ? 'Major / Main Project Name'
                            : projectScope === 'sub'
                            ? 'Sub-Project / Site Area Name'
                            : 'Project Name'}{' '}
                          <span className="text-rose-500">*</span>
                          <span className="font-normal text-slate-400 ml-1.5">
                            {projectScope === 'main'
                              ? '(Umbrella name for Free Stock issue)'
                              : projectScope === 'sub'
                              ? '(Auto-filled from selected Site Area)'
                              : ''}
                          </span>
                        </label>
                        <input
                          type="text"
                          required
                          value={projectName}
                          onChange={(e) => setProjectName(e.target.value)}
                          placeholder={
                            projectScope === 'main'
                              ? 'e.g. FTTH NEW CONNECTION PROJECT - ALL AREA'
                              : projectScope === 'sub'
                              ? 'e.g. KALUTHARA — FTTH NEW CONNECTION PROJECT'
                              : 'e.g. Regional New Connection Project'
                          }
                          className="w-full h-10.5 px-3.5 border border-slate-300 hover:border-slate-400 rounded-xl text-xs sm:text-[13px] font-semibold text-slate-900 bg-white focus:border-emerald-600 focus:ring-4 focus:ring-emerald-600/10 focus:outline-none transition-all"
                        />
                      </div>

                      {/* Registered Client / Principal Selector + Client PM */}
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                        <div>
                          <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                            Registered Client / Principal{' '}
                            <span className="font-normal text-slate-400">(Optional)</span>
                          </label>
                          <div className="relative">
                            <select
                              value={customerName}
                              onChange={(e) => setCustomerName(e.target.value)}
                              className="w-full h-10.5 pl-3.5 pr-9 border border-slate-300 hover:border-slate-400 rounded-xl text-xs sm:text-[13px] font-medium text-slate-900 bg-white appearance-none cursor-pointer focus:border-emerald-600 focus:ring-4 focus:ring-emerald-600/10 focus:outline-none transition-all"
                            >
                              <option value="">Custom / Direct Project Owner</option>
                              {activeClients.map((c) => (
                                <option key={c.id} value={c.name}>
                                  {c.name} ({c.clientCode} — {c.category || 'Client'})
                                </option>
                              ))}
                            </select>
                            <ChevronDown className="w-4 h-4 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                          </div>
                        </div>

                        <div>
                          <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                            {getProjectManagerLabel(isSriLankaTenant)}{' '}
                            <span className="font-normal text-slate-400">(Optional)</span>
                          </label>
                          <input
                            type="text"
                            value={clientProjectManager}
                            onChange={(e) => setClientProjectManager(e.target.value)}
                            placeholder={isSriLankaTenant ? 'e.g. Eng. S. Bandara' : 'e.g. Client Project Manager'}
                            className="w-full h-10.5 px-3.5 border border-slate-300 hover:border-slate-400 rounded-xl text-xs sm:text-[13px] font-medium text-slate-900 bg-white focus:border-emerald-600 focus:ring-4 focus:ring-emerald-600/10 focus:outline-none transition-all"
                          />
                        </div>
                      </div>

                      {editingProject && (() => {
                        const editingFocList = getProjectFreeStockList(editingProject.id);
                        const hasFocLinked = editingFocList.length > 0;
                        return (
                          <div className="pt-4 border-t border-slate-100 space-y-3.5">
                            <div className={`grid grid-cols-1 ${hasFocLinked ? 'sm:grid-cols-2' : ''} gap-3.5`}>
                              <div>
                                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                                  General Project Status
                                </label>
                                <div className="relative">
                                  <select
                                    value={projectStatus}
                                    onChange={(e) => {
                                      const nextStatus = e.target.value as 'Active' | 'Completed' | 'On-Hold';
                                      setProjectStatus(nextStatus);
                                      const effectiveCurrentStage =
                                        reconciliationStage || 'UNISSUED_STORE';
                                      if (
                                        nextStatus === 'Completed' &&
                                        hasFocLinked &&
                                        (effectiveCurrentStage === 'UNISSUED_STORE' ||
                                          effectiveCurrentStage === 'WIP_PAT_PENDING')
                                      ) {
                                        setShowStatusCompletionFocPrompt(true);
                                      } else {
                                        setShowStatusCompletionFocPrompt(false);
                                      }
                                    }}
                                    className="w-full h-10.5 pl-3.5 pr-9 border border-slate-300 hover:border-slate-400 rounded-xl text-xs sm:text-[13px] font-semibold text-slate-900 bg-white appearance-none cursor-pointer focus:border-emerald-600 focus:ring-4 focus:ring-emerald-600/10 focus:outline-none transition-all"
                                  >
                                    <option value="Active">Active</option>
                                    <option value="Completed">Completed</option>
                                    <option value="On-Hold">On-Hold</option>
                                  </select>
                                  <ChevronDown className="w-4 h-4 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                                </div>
                              </div>

                              {hasFocLinked && (
                                <div>
                                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                                    FOC Reconciliation / PAT Stage
                                  </label>
                                  <div className="relative">
                                    <select
                                      value={reconciliationStage || 'UNISSUED_STORE'}
                                      onChange={(e) => {
                                        const nextStage = e.target.value as ProjectReconciliationStage;
                                        if (
                                          nextStage === 'EXCESS_RETURNED' &&
                                          editingProject?.reconciliationStage !== 'EXCESS_RETURNED'
                                        ) {
                                          setExcessModalProjectId(editingProject.parentProjectId || editingProject.id);
                                          return;
                                        }
                                        setReconciliationStage(nextStage);
                                        if (
                                          nextStage === 'PAT_COMPLETED_INV_PENDING' ||
                                          nextStage === 'EXCESS_RETURNED' ||
                                          nextStage === 'INVOICED_CLOSED'
                                        ) {
                                          setShowStatusCompletionFocPrompt(false);
                                        }
                                      }}
                                      className="w-full h-10.5 pl-3.5 pr-9 border border-slate-300 hover:border-slate-400 rounded-xl text-xs sm:text-[13px] font-semibold text-slate-900 bg-white appearance-none cursor-pointer focus:border-emerald-600 focus:ring-4 focus:ring-emerald-600/10 focus:outline-none transition-all"
                                    >
                                      {PROJECT_RECONCILIATION_STAGE_OPTIONS.map((opt) => {
                                        const isStep5LockedInEdit =
                                          opt.value === 'INVOICED_CLOSED' &&
                                          editingProject?.reconciliationStage !== 'EXCESS_RETURNED' &&
                                          editingProject?.reconciliationStage !== 'INVOICED_CLOSED';
                                        return (
                                          <option
                                            key={opt.value}
                                            value={opt.value}
                                            disabled={isStep5LockedInEdit}
                                          >
                                            {opt.label}
                                            {isStep5LockedInEdit ? ' (Locked — Complete Step 4 Excess Resolved first)' : ''}
                                          </option>
                                        );
                                      })}
                                    </select>
                                    <ChevronDown className="w-4 h-4 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                                  </div>
                                  {editingProject?.reconciliationStage === 'PAT_COMPLETED_INV_PENDING' && (
                                    <button
                                      type="button"
                                      onClick={() =>
                                        setExcessModalProjectId(editingProject.parentProjectId || editingProject.id)
                                      }
                                      className="mt-1.5 inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700 hover:text-emerald-900 underline cursor-pointer"
                                    >
                                      Resolve Excess (Step 4) to unlock Invoiced / Closed →
                                    </button>
                                  )}
                                </div>
                              )}
                            </div>

                            {hasFocLinked && showStatusCompletionFocPrompt && (
                              <div className="p-3.5 rounded-xl border border-indigo-200 bg-indigo-50/70 text-indigo-950 text-xs space-y-2.5">
                                <div className="flex items-start gap-2.5">
                                  <ClipboardCheck className="w-4 h-4 text-indigo-700 shrink-0 mt-0.5" />
                                  <div className="leading-relaxed">
                                    <span className="font-semibold">Advance Client FOC Reconciliation Stage?</span>{' '}
                                    You marked this project as <strong>Completed</strong> while it has Client FOC materials and its FOC stage is currently{' '}
                                    <strong>{getStageDisplayLabel((reconciliationStage || 'UNISSUED_STORE') as ProjectReconciliationStage)}</strong>. Would you like to advance its FOC stage to{' '}
                                    <strong>PAT Completed (Invoice HQ Submission Pending)</strong> now?
                                  </div>
                                </div>
                                <div className="flex flex-wrap items-center justify-end gap-2">
                                  <button
                                    type="button"
                                    onClick={() => setShowStatusCompletionFocPrompt(false)}
                                    className="px-3 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-[11px] font-semibold cursor-pointer"
                                  >
                                    Keep as {getStageDisplayLabel((reconciliationStage || 'UNISSUED_STORE') as ProjectReconciliationStage)}
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setReconciliationStage('PAT_COMPLETED_INV_PENDING');
                                      setShowStatusCompletionFocPrompt(false);
                                    }}
                                    className="px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-[11px] font-semibold cursor-pointer"
                                  >
                                    Yes, Advance to PAT Completed →
                                  </button>
                                </div>
                              </div>
                            )}
                          </div>
                        );
                      })()}

                      {/* Standard Individual Project Extra Fields (Phone, Site ID, District, Sub Area) */}
                      {!isModalNewConnection && projectScope === 'individual' && (
                        <div className="pt-4 border-t border-slate-100 space-y-3.5">
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                            {(() => {
                              const stdPhoneAnalysis = analyzeCountryPhone(customerPhone, {
                                tenantCountry: phoneCountry || currentTenant?.country,
                                currencySymbol: config?.currencySymbol || currentTenant?.currencySymbol,
                              });
                              return (
                                <div>
                                  <div className="flex items-center justify-between gap-1 mb-1.5">
                                    <label className="block text-xs font-semibold text-slate-700">
                                      Customer / Contact Phone
                                    </label>
                                    <PhoneCountryBadge
                                      value={customerPhone}
                                      countryOverride={phoneCountry}
                                      currencyOverride={config?.currencySymbol}
                                    />
                                  </div>
                                  <div className="flex items-stretch gap-1.5">
                                    <select
                                      value={stdPhoneAnalysis.country.name}
                                      onChange={(e) => {
                                        const chosenCountry = e.target.value;
                                        setPhoneCountry(chosenCountry);
                                        setCustomerPhone((prev) =>
                                          enforceCountryPhoneInput(prev, {
                                            tenantCountry: chosenCountry,
                                            currencySymbol: config?.currencySymbol,
                                          })
                                        );
                                      }}
                                      title="Select Country for Phone Digit Counting"
                                      className="h-10.5 px-2.5 border border-slate-300 hover:border-slate-400 rounded-xl bg-slate-50 text-slate-900 text-xs font-semibold focus:border-emerald-600 focus:ring-4 focus:ring-emerald-600/10 focus:outline-none shrink-0 cursor-pointer"
                                    >
                                      {COUNTRY_PHONE_RULES.map((rule) => (
                                        <option key={rule.code} value={rule.name}>
                                          {rule.flag} {rule.dialCode} ({rule.code})
                                        </option>
                                      ))}
                                    </select>
                                    <div className="relative flex-1">
                                      <Phone className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                                      <input
                                        type="tel"
                                        value={customerPhone}
                                        onChange={(e) => {
                                          const raw = e.target.value;
                                          const dialedRule = matchCountryByDialPrefix(raw);
                                          const activeCountryName = dialedRule ? dialedRule.name : phoneCountry;
                                          if (dialedRule && dialedRule.name !== phoneCountry) {
                                            setPhoneCountry(dialedRule.name);
                                          }
                                          setCustomerPhone(
                                            enforceCountryPhoneInput(raw, {
                                              tenantCountry: activeCountryName || currentTenant?.country,
                                              currencySymbol: config?.currencySymbol || currentTenant?.currencySymbol,
                                            })
                                          );
                                        }}
                                        placeholder={stdPhoneAnalysis.country.localPlaceholder}
                                        className="w-full h-10.5 pl-9 pr-3 border border-slate-300 hover:border-slate-400 rounded-xl text-xs font-mono tabular-nums text-slate-900 bg-white focus:border-emerald-600 focus:ring-4 focus:ring-emerald-600/10 focus:outline-none transition-all"
                                      />
                                    </div>
                                  </div>
                                </div>
                              );
                            })()}

                            <div>
                              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                                Site ID / Order Reference{' '}
                                <span className="font-normal text-slate-400">(Optional)</span>
                              </label>
                              <div className="relative">
                                <Hash className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                                <input
                                  type="text"
                                  value={siteIdentifier}
                                  onChange={(e) => setSiteIdentifier(e.target.value)}
                                  placeholder="e.g. SITE-0891, SO-4421"
                                  className="w-full h-10.5 pl-9 pr-3 border border-slate-300 hover:border-slate-400 rounded-xl text-xs font-mono tabular-nums uppercase text-slate-900 bg-white focus:border-emerald-600 focus:ring-4 focus:ring-emerald-600/10 focus:outline-none transition-all"
                                />
                              </div>
                            </div>
                          </div>

                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                            <div>
                              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                                District <span className="text-rose-500">*</span>
                              </label>
                              <input
                                type="text"
                                required
                                value={district}
                                onChange={(e) => setDistrict(e.target.value)}
                                placeholder="e.g. Colombo, Kandy, Galle"
                                className="w-full h-10.5 px-3.5 border border-slate-300 hover:border-slate-400 rounded-xl text-xs sm:text-[13px] text-slate-900 bg-white focus:border-emerald-600 focus:ring-4 focus:ring-emerald-600/10 focus:outline-none transition-all"
                              />
                            </div>

                            <div>
                              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                                Sub Area <span className="text-rose-500">*</span>
                              </label>
                              <input
                                type="text"
                                required
                                value={subArea}
                                onChange={(e) => setSubArea(e.target.value)}
                                placeholder="e.g. Kollupitiya, Sector 4"
                                className="w-full h-10.5 px-3.5 border border-slate-300 hover:border-slate-400 rounded-xl text-xs sm:text-[13px] text-slate-900 bg-white focus:border-emerald-600 focus:ring-4 focus:ring-emerald-600/10 focus:outline-none transition-all"
                              />
                            </div>
                          </div>
                        </div>
                      )}
                    </section>
                  </div>
                </div>

                {/* STICKY MODAL FOOTER */}
                <div className="px-6 py-3.5 bg-white border-t border-slate-200/80 shrink-0 flex flex-wrap items-center justify-between gap-3">
                  <div className="text-xs text-slate-500 hidden sm:flex items-center gap-2">
                    {!projectTypeId ? (
                      <span>Select a project section in Step 1 to continue</span>
                    ) : (
                      <>
                        <span className="font-semibold text-slate-700">{scopeSummaryLabel}</span>
                        {projectId && (
                          <>
                            <span className="text-slate-300">·</span>
                            <span className="font-mono tabular-nums text-[11px] text-slate-500">{projectId}</span>
                          </>
                        )}
                      </>
                    )}
                  </div>
                  <div className="flex items-center justify-end gap-2.5 ml-auto">
                    <button
                      type="button"
                      onClick={() => setShowAddModal(false)}
                      className="px-4 py-2 border border-slate-300 rounded-xl text-xs font-semibold text-slate-700 hover:bg-slate-50 hover:text-slate-900 transition-colors cursor-pointer"
                    >
                      Cancel
                    </button>
                    <SplitActionButton
                      type="submit"
                      tone="emerald"
                      icon={CheckCircle2}
                      disabled={!projectTypeId}
                    >
                      {editingProject
                        ? 'Save Changes'
                        : projectScope === 'main'
                        ? 'Register Major / Main Project'
                        : projectScope === 'sub'
                        ? 'Register Sub-Project (Site Area)'
                        : 'Register Project'}
                    </SplitActionButton>
                  </div>
                </div>
              </form>
            </div>
          </div>
        );
      })()}

      {/* CREATE / EDIT PROJECT SECTION MODAL (MAIN ADMIN ONLY) */}
      {isMainAdmin && showSectionModal && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4 backdrop-blur-xs">
          <div className="bg-white rounded-2xl shadow-2xl max-w-4xl w-full p-6 border border-slate-200 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-slate-200 pb-3.5 mb-4 sticky top-0 bg-white z-10">
              <div className="flex items-center gap-2.5">
                <Layers className="w-5 h-5 text-emerald-700" />
                <h3 className="font-black text-lg text-slate-900">
                  {editingSection
                    ? `Edit Project Section & Fields: ${editingSection.name}`
                    : 'Create Project Section & Load Industry Template'}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setShowSectionModal(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {sectionError && (
              <div className="mb-4 p-2.5 bg-rose-50 border border-rose-200 rounded text-xs text-rose-700 font-semibold">
                {sectionError}
              </div>
            )}

            <form onSubmit={handleSaveSection} className="space-y-4">
              {/* STEP 1: INTERNATIONAL INDUSTRY TEMPLATE DROPDOWN (VERTICAL CARD LIST) */}
              <div className="p-4 sm:p-5 bg-slate-50/90 border border-slate-200 rounded-2xl space-y-3.5">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1.5">
                  <label className="block text-sm font-black text-slate-900 uppercase tracking-wide">
                    1. Load Industry Section Template (Auto-Loads Standard Fields) *
                  </label>
                  <span className="text-xs font-bold text-emerald-700">
                    Tailored for {activeIndustryLabel}
                  </span>
                </div>

                {(() => {
                  const allowedSet = new Set(activeIndustryProfile.allowedSectionPresets);
                  const allowedUtilityKeys = CORE_UTILITY_PRESET_KEYS.filter((k) => allowedSet.has(k));
                  const allowedSpecialtyKeys = SPECIALTY_TRADE_PRESET_KEYS.filter((k) => allowedSet.has(k));
                  const isLegacyExtraPreset =
                    sectionIndustryPreset !== 'standard' && !allowedSet.has(sectionIndustryPreset);

                  const selectedMeta = INDUSTRY_SECTION_PRESETS[sectionIndustryPreset];
                  const selectedTheme = SECTION_PRESET_THEMES[sectionIndustryPreset];
                  const SelectedIcon = selectedTheme.icon;

                  const renderDropdownCard = (presetKey: SectionIndustryPreset) => {
                    const meta = INDUSTRY_SECTION_PRESETS[presetKey];
                    const theme = SECTION_PRESET_THEMES[presetKey];
                    const PresetIcon = theme.icon;
                    const isSelected = sectionIndustryPreset === presetKey;

                    return (
                      <button
                        key={presetKey}
                        type="button"
                        onClick={() => {
                          applySectionIndustryPreset(presetKey, Boolean(editingSection));
                          setIsIndustryDropdownOpen(false);
                        }}
                        className={`w-full relative overflow-hidden p-3.5 rounded-2xl border text-left transition-all cursor-pointer flex items-center justify-between gap-3 ${
                          isSelected ? theme.selectedCard : theme.unselectedCard
                        }`}
                      >
                        <div className={`absolute left-0 inset-y-0 w-1.5 bg-gradient-to-b ${theme.topBar}`} />
                        <div className="pl-2 flex items-start gap-3 min-w-0 flex-1">
                          <span
                            className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 mt-0.5 ${
                              isSelected ? theme.selectedIcon : theme.unselectedIcon
                            }`}
                          >
                            <PresetIcon className="w-5 h-5" />
                          </span>
                          <div className="min-w-0 flex-1 space-y-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <span
                                className={`px-2 py-0.5 rounded-md text-[11px] font-black uppercase tracking-wide whitespace-nowrap ${
                                  isSelected ? theme.selectedBadge : theme.unselectedBadge
                                }`}
                              >
                                {meta.shortBadge}
                              </span>
                              <span
                                className={`text-[11px] font-mono font-semibold ${
                                  isSelected ? theme.selectedRef : theme.unselectedRef
                                }`}
                              >
                                {meta.standardReference}
                              </span>
                            </div>
                            <div className="text-sm sm:text-[15px] font-black leading-snug">
                              {meta.defaultSectionName || meta.title}
                            </div>
                            <div
                              className={`text-xs font-semibold leading-snug ${
                                isSelected ? theme.selectedFooter : theme.unselectedFooter
                              }`}
                            >
                              {meta.defaultWorkflowMode === 'new_connection'
                                ? `6 Core Connection Fields + ${meta.defaultCustomFields.length} Industry Fields`
                                : `Main/Sub Project Hierarchy + ${meta.defaultCustomFields.length} Engineering Fields`}
                            </div>
                          </div>
                        </div>

                        <div className="shrink-0 flex items-center gap-1.5">
                          {isSelected ? (
                            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white/15 border border-white/25 text-xs font-extrabold text-white whitespace-nowrap">
                              <CheckCircle2 className="w-4 h-4 text-white shrink-0" />
                              <span>Selected</span>
                            </span>
                          ) : (
                            <span className="px-2.5 py-1 rounded-lg bg-slate-900/5 text-slate-700 text-[11px] font-bold whitespace-nowrap">
                              Select
                            </span>
                          )}
                        </div>
                      </button>
                    );
                  };

                  return (
                    <div ref={industryDropdownRef} className="relative">
                      {/* Dropdown Trigger Button (Displays Selected Card) */}
                      <button
                        type="button"
                        onClick={() => setIsIndustryDropdownOpen((prev) => !prev)}
                        aria-expanded={isIndustryDropdownOpen}
                        className={`w-full relative overflow-hidden p-4 rounded-2xl border text-left transition-all cursor-pointer flex items-center justify-between gap-3 ${selectedTheme.selectedCard}`}
                      >
                        <div className={`absolute top-0 inset-x-0 h-1 bg-gradient-to-r ${selectedTheme.topBar}`} />
                        <div className="flex items-start gap-3.5 min-w-0 flex-1 pt-0.5">
                          <span
                            className={`w-11 h-11 rounded-xl flex items-center justify-center shrink-0 ${selectedTheme.selectedIcon}`}
                          >
                            <SelectedIcon className="w-5 h-5" />
                          </span>
                          <div className="min-w-0 flex-1 space-y-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <span
                                className={`px-2.5 py-0.5 rounded-md text-[11px] font-black uppercase tracking-wide whitespace-nowrap ${selectedTheme.selectedBadge}`}
                              >
                                {selectedMeta.shortBadge}
                              </span>
                              <span className={`text-[11px] font-mono font-semibold ${selectedTheme.selectedRef}`}>
                                {selectedMeta.standardReference}
                              </span>
                            </div>
                            <div className="text-base font-black text-white leading-snug">
                              {selectedMeta.defaultSectionName || selectedMeta.title}
                            </div>
                            <div className={`text-xs font-semibold ${selectedTheme.selectedFooter}`}>
                              {selectedMeta.defaultWorkflowMode === 'new_connection'
                                ? `6 Core Connection Fields + ${selectedMeta.defaultCustomFields.length} International Fields`
                                : `Main/Sub Project Format + ${selectedMeta.defaultCustomFields.length} Engineering Fields`}
                            </div>
                          </div>
                        </div>

                        <div className="shrink-0 flex items-center gap-2 px-3 py-2 rounded-xl bg-white/15 hover:bg-white/25 border border-white/25 text-xs font-extrabold text-white transition">
                          <span>{isIndustryDropdownOpen ? 'Close List' : 'Choose Template'}</span>
                          {isIndustryDropdownOpen ? (
                            <ChevronUp className="w-4 h-4 shrink-0" />
                          ) : (
                            <ChevronDown className="w-4 h-4 shrink-0" />
                          )}
                        </div>
                      </button>

                      {/* Vertical Dropdown Card List (Industry-Scoped) */}
                      {isIndustryDropdownOpen && (
                        <div className="absolute left-0 right-0 mt-2 z-30 bg-white rounded-2xl border border-slate-300 shadow-2xl p-3 sm:p-4 max-h-[420px] overflow-y-auto space-y-4">
                          {/* Group 1: Allowed Core Templates */}
                          {allowedUtilityKeys.length > 0 && (
                            <div className="space-y-2">
                              <div className="px-1 flex items-center justify-between">
                                <span className="text-xs font-black uppercase tracking-wider text-slate-700">
                                  {activeIndustryProfile.shortLabel} Core Templates ({allowedUtilityKeys.length})
                                </span>
                              </div>
                              <div className="space-y-2.5">
                                {allowedUtilityKeys.map((key) => renderDropdownCard(key))}
                              </div>
                            </div>
                          )}

                          {/* Group 2: Allowed Specialty Templates */}
                          {allowedSpecialtyKeys.length > 0 && (
                            <div
                              className={`space-y-2 ${
                                allowedUtilityKeys.length > 0 ? 'pt-3 border-t border-slate-200' : ''
                              }`}
                            >
                              <div className="px-1 flex items-center justify-between">
                                <span className="text-xs font-black uppercase tracking-wider text-slate-700">
                                  {activeIndustryType === 'construction'
                                    ? 'Civil, Interior & Site Trades'
                                    : `${activeIndustryProfile.shortLabel} Specialty Templates`}{' '}
                                  ({allowedSpecialtyKeys.length})
                                </span>
                              </div>
                              <div className="space-y-2.5">
                                {allowedSpecialtyKeys.map((key) => renderDropdownCard(key))}
                              </div>
                            </div>
                          )}

                          {/* Backward-compatibility entry if editing a legacy section outside current profile */}
                          {isLegacyExtraPreset && (
                            <div className="space-y-2 pt-3 border-t border-slate-200">
                              <div className="px-1">
                                <span className="text-xs font-black uppercase tracking-wider text-amber-700">
                                  Current Section Template (Legacy)
                                </span>
                              </div>
                              <div className="space-y-2.5">
                                {renderDropdownCard(sectionIndustryPreset)}
                              </div>
                            </div>
                          )}

                          {/* Universal / Custom Blank Section */}
                          <div
                            className={`space-y-2 ${
                              allowedUtilityKeys.length > 0 || allowedSpecialtyKeys.length > 0 || isLegacyExtraPreset
                                ? 'pt-3 border-t border-slate-200'
                                : ''
                            }`}
                          >
                            <div className="px-1">
                              <span className="text-xs font-black uppercase tracking-wider text-slate-700">
                                Universal / Custom Blank Section (1)
                              </span>
                            </div>
                            <div className="space-y-2.5">
                              {renderDropdownCard('standard')}
                            </div>
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })()}

                {/* Workflow Mode Switcher (Subscriber/Connection 3-Step vs Standard Project Hierarchy) */}
                <div className="pt-2.5 border-t border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                  <span className="text-xs font-extrabold text-slate-800">
                    Workflow &amp; Daily Progress Entry Mode:
                  </span>
                  <div className="inline-flex rounded-xl border border-slate-300 bg-white p-1 text-xs font-bold shadow-2xs">
                    <button
                      type="button"
                      onClick={() => setSectionWorkflowMode('new_connection')}
                      className={`px-3 py-1.5 rounded-lg transition cursor-pointer ${
                        sectionWorkflowMode === 'new_connection'
                          ? 'bg-[#233e54] text-white shadow-xs'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      6-Core Connection &amp; 1-2-3 Daily Progress Lock
                    </button>
                    <button
                      type="button"
                      onClick={() => setSectionWorkflowMode('standard')}
                      className={`px-3 py-1.5 rounded-lg transition cursor-pointer ${
                        sectionWorkflowMode === 'standard'
                          ? 'bg-slate-900 text-white shadow-xs'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      Main / Sub / Individual Project Hierarchy
                    </button>
                  </div>
                </div>
              </div>

              {/* STEP 2: SECTION IDENTITY */}
              <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
                <div className="sm:col-span-6">
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Section Name * (e.g. Water Supply Project, Solar PV Project)
                  </label>
                  <input
                    type="text"
                    required
                    value={sectionName}
                    onChange={(e) => setSectionName(e.target.value)}
                    placeholder="e.g. Water Supply & Utility Connection Project"
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs font-bold focus:ring-2 focus:ring-slate-900 focus:outline-none"
                  />
                </div>

                <div className="sm:col-span-3">
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Short Code
                  </label>
                  <input
                    type="text"
                    value={sectionCode}
                    onChange={(e) => setSectionCode(e.target.value.toUpperCase())}
                    placeholder="e.g. WSP"
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs font-mono font-bold focus:ring-2 focus:ring-slate-900 focus:outline-none uppercase"
                  />
                </div>

                <div className="sm:col-span-3">
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Theme Color
                  </label>
                  <select
                    value={sectionColor}
                    onChange={(e) => setSectionColor(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs font-semibold text-slate-800 bg-white focus:outline-none"
                  >
                    <option value="emerald">Emerald Green</option>
                    <option value="blue">Royal Blue</option>
                    <option value="purple">Purple</option>
                    <option value="amber">Amber / Gold</option>
                    <option value="rose">Rose Red</option>
                    <option value="teal">Teal</option>
                    <option value="indigo">Indigo</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Description / Operational Scope
                </label>
                <textarea
                  rows={2}
                  value={sectionDescription}
                  onChange={(e) => setSectionDescription(e.target.value)}
                  placeholder="Describe the international standard scope and installation workflow for this section..."
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs focus:ring-2 focus:ring-slate-900 focus:outline-none"
                />
              </div>

              {/* STEP 3: 6 CORE CONNECTION FIELDS PREVIEW & CUSTOMIZER (WHEN IN CONNECTION MODE) */}
              {sectionWorkflowMode === 'new_connection' && (
                <div className="p-3.5 bg-sky-50/80 border border-sky-200 rounded-xl space-y-2.5">
                  <div className="flex items-center justify-between">
                    <div>
                      <span className="text-xs font-extrabold text-sky-950 uppercase tracking-wider">
                        2. Core 6 Connection / Subscriber Fields (Auto-Loaded for Template)
                      </span>
                      <p className="text-[11px] text-sky-800">
                        Just like Customer No, Address, and ONT Serial in Telecom New Connection, these 6 core fields load automatically for this section:
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setShowEditCoreLabelsInSectionModal((prev) => !prev)}
                      className="px-2.5 py-1 rounded-lg bg-white hover:bg-sky-100 text-sky-900 border border-sky-300 text-[11px] font-bold cursor-pointer shrink-0"
                    >
                      {showEditCoreLabelsInSectionModal ? 'Hide Label Editor' : 'Customize 6 Labels'}
                    </button>
                  </div>

                  {!showEditCoreLabelsInSectionModal ? (
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-[11px]">
                      <div className="p-2 bg-white rounded-lg border border-sky-200">
                        <span className="text-slate-400 font-bold block text-[10px]">Field 1 (Primary ID *)</span>
                        <span className="font-bold text-slate-900">{sectionCoreLabels.primaryIdLabel}</span>
                      </div>
                      <div className="p-2 bg-white rounded-lg border border-sky-200">
                        <span className="text-slate-400 font-bold block text-[10px]">Field 2 (Device / Meter S/N)</span>
                        <span className="font-bold text-slate-900">{sectionCoreLabels.serialNoLabel}</span>
                      </div>
                      <div className="p-2 bg-white rounded-lg border border-sky-200">
                        <span className="text-slate-400 font-bold block text-[10px]">Field 3 (Customer Name *)</span>
                        <span className="font-bold text-slate-900">{sectionCoreLabels.customerNameLabel}</span>
                      </div>
                      <div className="p-2 bg-white rounded-lg border border-sky-200">
                        <span className="text-slate-400 font-bold block text-[10px]">Field 4 (Address)</span>
                        <span className="font-bold text-slate-900">{sectionCoreLabels.addressLabel}</span>
                      </div>
                      <div className="p-2 bg-white rounded-lg border border-sky-200">
                        <span className="text-slate-400 font-bold block text-[10px]">Field 5 (Mobile / Tel)</span>
                        <span className="font-bold text-slate-900">{sectionCoreLabels.mobileLabel}</span>
                      </div>
                      <div className="p-2 bg-white rounded-lg border border-sky-200">
                        <span className="text-slate-400 font-bold block text-[10px]">Field 6 (Zone / Area *)</span>
                        <span className="font-bold text-slate-900">{sectionCoreLabels.areaLabel}</span>
                      </div>
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
                      <div>
                        <label className="block text-[10px] font-bold text-sky-900 mb-0.5">1. Primary Account / Connection No Label *</label>
                        <input
                          type="text"
                          value={sectionCoreLabels.primaryIdLabel}
                          onChange={(e) => setSectionCoreLabels({ ...sectionCoreLabels, primaryIdLabel: e.target.value })}
                          className="w-full px-2.5 py-1.5 border border-sky-300 rounded-lg text-xs font-semibold bg-white"
                        />
                      </div>
                      <div>
                        <label className="block text-[10px] font-bold text-sky-900 mb-0.5">2. Meter / ONT / Inverter Serial Label</label>
                        <input
                          type="text"
                          value={sectionCoreLabels.serialNoLabel}
                          onChange={(e) => setSectionCoreLabels({ ...sectionCoreLabels, serialNoLabel: e.target.value })}
                          className="w-full px-2.5 py-1.5 border border-sky-300 rounded-lg text-xs font-semibold bg-white"
                        />
                      </div>
                      <div>
                        <label className="block text-[10px] font-bold text-sky-900 mb-0.5">3. Customer / Consumer Name Label *</label>
                        <input
                          type="text"
                          value={sectionCoreLabels.customerNameLabel}
                          onChange={(e) => setSectionCoreLabels({ ...sectionCoreLabels, customerNameLabel: e.target.value })}
                          className="w-full px-2.5 py-1.5 border border-sky-300 rounded-lg text-xs font-semibold bg-white"
                        />
                      </div>
                      <div>
                        <label className="block text-[10px] font-bold text-sky-900 mb-0.5">4. Premises / Service Address Label</label>
                        <input
                          type="text"
                          value={sectionCoreLabels.addressLabel}
                          onChange={(e) => setSectionCoreLabels({ ...sectionCoreLabels, addressLabel: e.target.value })}
                          className="w-full px-2.5 py-1.5 border border-sky-300 rounded-lg text-xs font-semibold bg-white"
                        />
                      </div>
                      <div>
                        <label className="block text-[10px] font-bold text-sky-900 mb-0.5">5. Mobile / Contact Phone Label</label>
                        <input
                          type="text"
                          value={sectionCoreLabels.mobileLabel}
                          onChange={(e) => setSectionCoreLabels({ ...sectionCoreLabels, mobileLabel: e.target.value })}
                          className="w-full px-2.5 py-1.5 border border-sky-300 rounded-lg text-xs font-semibold bg-white"
                        />
                      </div>
                      <div>
                        <label className="block text-[10px] font-bold text-sky-900 mb-0.5">6. Exchange / WSS Zone / Substation Label *</label>
                        <input
                          type="text"
                          value={sectionCoreLabels.areaLabel}
                          onChange={(e) => setSectionCoreLabels({ ...sectionCoreLabels, areaLabel: e.target.value })}
                          className="w-full px-2.5 py-1.5 border border-sky-300 rounded-lg text-xs font-semibold bg-white"
                        />
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* STEP 4: INTERNATIONAL TECHNICAL FIELDS & "+ ADD FIELD" DYNAMIC FIELD BUILDER */}
              <div className="p-3.5 bg-indigo-50/70 border border-indigo-200 rounded-xl space-y-3">
                <div className="flex items-center justify-between">
                  <div>
                    <span className="text-xs font-extrabold text-indigo-950 uppercase tracking-wider">
                      3. International Technical Fields &amp; + Add Field Builder ({sectionCustomFields.length} Fields)
                    </span>
                    <p className="text-[11px] text-indigo-800">
                      These fields automatically appear whenever registering a project or logging daily progress under this section. Add any new field below:
                    </p>
                  </div>
                </div>

                {/* Existing Fields List */}
                {sectionCustomFields.length === 0 ? (
                  <div className="p-3 bg-white rounded-lg border border-indigo-200 text-xs text-slate-500 text-center">
                    No additional custom fields configured yet. Use <strong>+ Add Field</strong> below or click an international template above.
                  </div>
                ) : (
                  <div className="space-y-2 max-h-52 overflow-y-auto pr-1">
                    {sectionCustomFields.map((cf, idx) => (
                      <div
                        key={cf.id}
                        className="grid grid-cols-12 gap-2 items-center bg-white p-2 rounded-lg border border-indigo-200 shadow-2xs"
                      >
                        <div className="col-span-5">
                          <input
                            type="text"
                            value={cf.label}
                            onChange={(e) => {
                              const next = [...sectionCustomFields];
                              next[idx] = { ...next[idx], label: e.target.value };
                              setSectionCustomFields(next);
                            }}
                            placeholder="Field Label *"
                            className="w-full px-2.5 py-1 border border-slate-300 rounded text-xs font-bold text-slate-900"
                          />
                        </div>
                        <div className="col-span-5">
                          <input
                            type="text"
                            value={cf.placeholder}
                            onChange={(e) => {
                              const next = [...sectionCustomFields];
                              next[idx] = { ...next[idx], placeholder: e.target.value };
                              setSectionCustomFields(next);
                            }}
                            placeholder="Example / Placeholder"
                            className="w-full px-2.5 py-1 border border-slate-300 rounded text-xs text-slate-700"
                          />
                        </div>
                        <div className="col-span-1 flex items-center justify-center">
                          <label className="flex items-center gap-1 text-[10px] font-bold text-slate-600 cursor-pointer" title="Mark field as required">
                            <input
                              type="checkbox"
                              checked={Boolean(cf.required)}
                              onChange={(e) => {
                                const next = [...sectionCustomFields];
                                next[idx] = { ...next[idx], required: e.target.checked };
                                setSectionCustomFields(next);
                              }}
                              className="rounded border-slate-300"
                            />
                            <span>Req</span>
                          </label>
                        </div>
                        <div className="col-span-1 text-right">
                          <button
                            type="button"
                            onClick={() =>
                              setSectionCustomFields(sectionCustomFields.filter((_, i) => i !== idx))
                            }
                            className="p-1 text-slate-400 hover:text-rose-600 rounded cursor-pointer"
                            title="Remove field"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                {/* + Add Field Input Bar */}
                <div className="p-3 bg-white border-2 border-indigo-300 rounded-xl space-y-2">
                  <div className="text-xs font-extrabold text-indigo-950 flex items-center gap-1.5">
                    <Plus className="w-4 h-4 text-indigo-600" />
                    <span>+ Add New Custom Field to This Section</span>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-center">
                    <div className="sm:col-span-5">
                      <input
                        type="text"
                        value={newCustomFieldLabel}
                        onChange={(e) => setNewCustomFieldLabel(e.target.value)}
                        placeholder="Field Name (e.g. Pipe Pressure Bar, Inverter kW, Pole No)"
                        className="w-full px-2.5 py-1.5 border border-slate-300 rounded-lg text-xs font-semibold text-slate-900 focus:ring-2 focus:ring-indigo-600 focus:outline-none"
                      />
                    </div>
                    <div className="sm:col-span-4">
                      <input
                        type="text"
                        value={newCustomFieldPlaceholder}
                        onChange={(e) => setNewCustomFieldPlaceholder(e.target.value)}
                        placeholder="Example / Unit hint (e.g. e.g. 4.2 Bar / PN16)"
                        className="w-full px-2.5 py-1.5 border border-slate-300 rounded-lg text-xs text-slate-700 focus:ring-2 focus:ring-indigo-600 focus:outline-none"
                      />
                    </div>
                    <div className="sm:col-span-1 flex items-center justify-center">
                      <label className="flex items-center gap-1 text-[11px] font-bold text-slate-700 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={newCustomFieldRequired}
                          onChange={(e) => setNewCustomFieldRequired(e.target.checked)}
                          className="rounded border-slate-300"
                        />
                        <span>Req</span>
                      </label>
                    </div>
                    <div className="sm:col-span-2">
                      <button
                        type="button"
                        onClick={handleAddFieldToSectionModal}
                        className="w-full py-1.5 px-3 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg text-xs font-bold flex items-center justify-center gap-1 shadow-2xs cursor-pointer transition"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>Add Field</span>
                      </button>
                    </div>
                  </div>
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-4 border-t border-slate-200 sticky bottom-0 bg-white z-10">
                <button
                  type="button"
                  onClick={() => setShowSectionModal(false)}
                  className="px-4 py-2 border border-slate-300 rounded-lg text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-emerald-700 hover:bg-emerald-800 text-white rounded-lg text-xs font-bold shadow-xs cursor-pointer transition-colors"
                >
                  {editingSection ? 'Save Section & Fields' : 'Create Section & Load Template'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* CONFIGURE DEFAULT MATERIAL TEMPLATE MODAL (MAIN ADMIN ONLY) */}
      {isMainAdmin && showTemplateModal && templateSection && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4 backdrop-blur-xs">
          <div className="bg-white rounded-2xl shadow-2xl max-w-2xl w-full p-6 border border-slate-200 max-h-[90vh] flex flex-col">
            <div className="flex items-center justify-between border-b border-slate-200 pb-3 mb-4">
              <div>
                <div className="flex items-center gap-2">
                  <Package className="w-5 h-5 text-emerald-700" />
                  <h3 className="font-bold text-base text-slate-900">
                    Default Material Template: {templateSection.name}
                  </h3>
                </div>
                <p className="text-xs text-slate-500 mt-1">
                  Define the standard materials routinely consumed in this section. When logging material usage on any project in this section, these items will automatically pre-populate.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowTemplateModal(false)}
                className="p-1 text-slate-400 hover:text-slate-700"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {templateError && (
              <div className="mb-4 p-2.5 bg-rose-50 border border-rose-200 rounded text-xs text-rose-700 font-semibold">
                {templateError}
              </div>
            )}

            <form onSubmit={handleSaveTemplate} className="space-y-4 flex-1 overflow-y-auto">
              <div className="space-y-2">
                {templateRows.map((row, idx) => (
                  <div key={idx} className="flex items-center gap-2 p-2 bg-slate-50 rounded-xl border border-slate-200">
                    <span className="text-xs font-mono font-bold text-slate-400 w-6 text-center">
                      #{idx + 1}
                    </span>
                    <div className="flex-1">
                      <select
                        value={row.itemId}
                        onChange={(e) => {
                          const next = [...templateRows];
                          next[idx].itemId = e.target.value;
                          setTemplateRows(next);
                        }}
                        className="w-full px-2.5 py-1.5 border border-slate-300 rounded-lg text-xs bg-white text-slate-900 font-semibold focus:outline-none"
                      >
                        <option value="">-- Select Material / Item --</option>
                        {activeItems.map((itm) => (
                          <option key={itm.id} value={itm.id}>
                            [{itm.itemCode}] {itm.itemName} ({itm.unit})
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="w-36">
                      <input
                        type="number"
                        step="any"
                        min="0"
                        placeholder="Suggested Qty"
                        value={row.suggestedQty}
                        onChange={(e) => {
                          const next = [...templateRows];
                          next[idx].suggestedQty = e.target.value ? Number(e.target.value) : '';
                          setTemplateRows(next);
                        }}
                        className="w-full px-2.5 py-1.5 border border-slate-300 rounded-lg text-xs font-mono text-center focus:outline-none"
                      />
                    </div>

                    <button
                      type="button"
                      onClick={() => {
                        if (templateRows.length <= 1) return;
                        setTemplateRows(templateRows.filter((_, i) => i !== idx));
                      }}
                      className="p-1 text-slate-400 hover:text-rose-600 rounded"
                      title="Remove item"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>

              <button
                type="button"
                onClick={() => setTemplateRows([...templateRows, { itemId: '', suggestedQty: '' }])}
                className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-800 rounded-lg text-xs font-bold flex items-center gap-1.5 transition cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5 text-emerald-600" />
                <span>+ Add Item to Template</span>
              </button>

              <div className="flex justify-end gap-2 pt-4 border-t border-slate-200 mt-4">
                <button
                  type="button"
                  onClick={() => setShowTemplateModal(false)}
                  className="px-4 py-2 border border-slate-300 rounded-lg text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-emerald-700 hover:bg-emerald-800 text-white rounded-lg text-xs font-bold shadow-xs cursor-pointer transition-colors"
                >
                  Save Material Template ({templateRows.filter((r) => r.itemId).length} items)
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* PROJECT USAGES, SUB-PROJECTS & FREE STOCK RECONCILIATION MODAL (PRINT & PDF READY) */}
      {viewingProjectUsages && (() => {
        const companyDisplayName = currentTenant?.companyName || config.companyName || 'Company Workspace';
        const preparedSigner = resolveSignerInfo(
          digitalSignatures,
          currentUser?.fullName || currentUser?.username,
          'prepared',
          offDigitalSignature,
          currentUser?.fullName || 'Project Officer'
        );
        const approvedSigner = resolveSignerInfo(
          digitalSignatures,
          undefined,
          'approved',
          offDigitalSignature,
          'Project Director / Manager'
        );

        return (
        <div className="fixed inset-0 z-50 bg-slate-950/65 flex items-center justify-center p-3 sm:p-4 backdrop-blur-xs project-ledger-font">
          <div className="bg-white rounded-2xl shadow-2xl max-w-5xl w-full border border-slate-200 max-h-[92vh] flex flex-col overflow-hidden">
            {/* Modal Top Toolbar (Non-Print) */}
            <div className="px-5 py-3.5 bg-slate-900 text-white flex flex-wrap items-center justify-between gap-3 shrink-0 no-print">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-8 h-8 rounded-lg bg-amber-400/15 border border-amber-300/30 flex items-center justify-center text-amber-300 shrink-0">
                  <Briefcase className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <div className="text-[10.5px] font-bold uppercase tracking-wider text-amber-300">
                    {viewingEffectiveScope === 'main'
                      ? 'Main Project Reconciliation Report'
                      : viewingEffectiveScope === 'sub'
                      ? 'Sub-Project Usage & FOC Report'
                      : 'Individual Project Report'}
                  </div>
                  <h3 className="project-heading-font font-bold text-sm sm:text-base text-white truncate">
                    {viewingProjectUsages.projectName}
                  </h3>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <label
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-[11px] font-semibold cursor-pointer select-none transition-colors ${
                    offDigitalSignature
                      ? 'bg-rose-500/20 border-rose-400 text-rose-100'
                      : 'bg-white/10 hover:bg-white/15 border-white/20 text-slate-200'
                  }`}
                >
                  <input
                    type="checkbox"
                    checked={offDigitalSignature}
                    onChange={(e) => setOffDigitalSignature(e.target.checked)}
                    className="rounded border-slate-400"
                  />
                  <PenTool className="w-3 h-3" />
                  <span>Off Digital Signature</span>
                </label>

                <button
                  type="button"
                  disabled={isExportingRegistryPdf}
                  onClick={async () => {
                    setIsExportingRegistryPdf(true);
                    try {
                      await downloadElementAsPdf(
                        'project-usage-modal-printable-area',
                        `Project_Report_${viewingProjectUsages.projectId}`
                      );
                    } finally {
                      setIsExportingRegistryPdf(false);
                    }
                  }}
                  className="no-glass-btn inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 border border-white/20 text-white text-xs font-semibold transition cursor-pointer disabled:opacity-50"
                >
                  <Download className="w-3.5 h-3.5 text-sky-300" />
                  <span>{isExportingRegistryPdf ? 'Generating...' : 'Save PDF'}</span>
                </button>

                <button
                  type="button"
                  onClick={() =>
                    printHtmlElement(
                      'project-usage-modal-printable-area',
                      `Project_Report_${viewingProjectUsages.projectId}`
                    )
                  }
                  className="no-glass-btn inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-bold transition cursor-pointer"
                >
                  <Printer className="w-3.5 h-3.5" />
                  <span>Print Report</span>
                </button>

                <button
                  type="button"
                  onClick={() => setViewingProjectUsages(null)}
                  className="no-glass-btn p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/10 transition cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Scrollable & Printable A4 Document Body */}
            <div className="flex-1 overflow-y-auto bg-slate-100/70 p-4 sm:p-6">
              <div
                id="project-usage-modal-printable-area"
                className="bg-white rounded-xl border border-slate-200/90 shadow-xs p-5 sm:p-7 space-y-6 text-slate-900 project-ledger-font"
              >
                {/* Official Letterhead & Project Header */}
                <div className="border-b-2 border-slate-900 pb-4 flex flex-col sm:flex-row sm:items-start justify-between gap-4 avoid-break">
                  <div className="flex items-start gap-3">
                    {config.logoImage && (
                      <img
                        src={config.logoImage}
                        alt={companyDisplayName}
                        className="w-12 h-12 object-contain rounded-lg border border-slate-200 p-1 bg-white shrink-0"
                      />
                    )}
                    <div>
                      <div className="project-heading-font font-extrabold text-base text-slate-900 uppercase tracking-tight">
                        {companyDisplayName}
                      </div>
                      <div className="text-[11px] text-slate-500 font-medium mt-0.5">
                        {[config.address, config.phone, config.email].filter(Boolean).join(' · ') ||
                          'Official Project Material Usage & FOC Reconciliation Statement'}
                      </div>
                      {resolveHqMapUrl(config, activeSites) && (
                        <div className="text-[10px] text-blue-700 font-medium mt-0.5 break-all">
                          HQ Map:{' '}
                          <a
                            href={resolveHqMapUrl(config, activeSites)}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="underline"
                          >
                            {resolveHqMapUrl(config, activeSites)}
                          </a>
                        </div>
                      )}
                      <div className="mt-2.5 flex flex-wrap items-center gap-2">
                        <span className="project-code-font text-[11px] font-bold px-2 py-0.5 rounded bg-slate-900 text-white">
                          {viewingProjectUsages.projectId}
                        </span>
                        <h4 className="project-heading-font font-bold text-[15px] text-slate-900">
                          {viewingProjectUsages.projectName}
                        </h4>
                      </div>
                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-600 mt-1.5">
                        <span>Section: <strong className="text-slate-900">{viewingProjectUsages.projectTypeName || 'General'}</strong></span>
                        <span className="text-slate-300">·</span>
                        <span>Branch: <strong className="text-slate-900">{resolveProjectSite(viewingProjectUsages).siteName || 'Unassigned'}</strong></span>
                        {viewingProjectUsages.district && (
                          <>
                            <span className="text-slate-300">·</span>
                            <span>Area: <strong className="text-slate-900">{[viewingProjectUsages.district, viewingProjectUsages.subArea].filter(Boolean).join(' · ')}</strong></span>
                          </>
                        )}
                      </div>
                      {(() => {
                        const resolvedProjSiteId = resolveProjectSite(viewingProjectUsages).siteId;
                        const projSiteObj = activeSites.find((s) => s.id === resolvedProjSiteId);
                        const projSiteMapUrl = resolveSiteMapUrl(projSiteObj);
                        if (!projSiteMapUrl) return null;
                        return (
                          <div className="text-[10px] text-blue-700 font-medium mt-0.5 break-all">
                            Branch Map:{' '}
                            <a href={projSiteMapUrl} target="_blank" rel="noopener noreferrer" className="underline">
                              {projSiteMapUrl}
                            </a>
                          </div>
                        );
                      })()}
                      {viewingProjectUsages.parentProjectId && (
                        <button
                          type="button"
                          onClick={() => {
                            const parentObj = activeProjects.find((p) => p.id === viewingProjectUsages.parentProjectId);
                            if (parentObj) setViewingProjectUsages(parentObj);
                          }}
                          className="no-glass-btn no-print mt-1.5 text-indigo-700 hover:underline text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
                        >
                          <FolderTree className="w-3.5 h-3.5" />
                          <span>View Parent Main Project ({viewingProjectUsages.parentProjectName}) →</span>
                        </button>
                      )}
                    </div>
                  </div>
                  <div className="text-left sm:text-right text-[11px] text-slate-500 shrink-0">
                    <div className="font-bold text-slate-800 uppercase tracking-wider">
                      {viewingEffectiveScope === 'main'
                        ? 'Main Project Reconciliation'
                        : viewingEffectiveScope === 'sub'
                        ? 'Sub-Project Usage Statement'
                        : 'Project Usage Statement'}
                    </div>
                    <div className="project-code-font mt-0.5">
                      Printed: {formatDateTime(new Date().toISOString())}
                    </div>
                    <div className="mt-0.5">
                      Vouchers: <strong className="text-slate-800">{projectUsagesForModal.length}</strong>
                    </div>
                  </div>
                </div>

                {/* 1. Free Stock Pool Reconciliation (Clean Print-Friendly Table + 4-Step Visual Stage Stepper) */}
                {modalFreeStockList.length > 0 && (() => {
                  const modalClients = Array.from(
                    new Set(modalFreeStockList.flatMap((f) => f.clientNames || (f.clientName ? [f.clientName] : [])))
                  ).join(', ') || viewingProjectUsages.customerName || '';
                  const modalRecState = getProjectFocReconciliationState(viewingProjectUsages.id);
                  const modalRootProj = modalRecState.rootProject || viewingProjectUsages;
                  const modalHasUsed =
                    projectUsagesForModal.length > 0 ||
                    modalFreeStockList.some((f) => f.dispatchedToSites > 0 || f.totalUsed > 0);
                  const modalStage = resolveProjectReconciliationStage(modalRootProj, modalHasUsed);
                  const modalStageAgeDays = computeProjectStageAgeDays(modalRootProj);
                  const modalIsOverdue = isProjectStageOverdue4Days(modalRootProj, modalStage);

                  return (
                  <div className="rounded-xl border border-slate-200 overflow-hidden avoid-break">
                    <div className="px-4 py-2.5 bg-slate-900 text-white flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <Gift className="w-4 h-4 text-amber-300" />
                        <h4 className="project-heading-font text-xs font-bold uppercase tracking-wider text-white">
                          {viewingEffectiveScope === 'sub'
                            ? `Shared Client FOC Pool (Main Project: ${modalFreeStockList[0]?.rootProjectName})`
                            : 'Main Project Client FOC Stock Reconciliation'}
                        </h4>
                        {modalClients && (
                          <span className="text-[11px] font-semibold text-amber-200">
                            · Client: {modalClients}
                          </span>
                        )}
                      </div>
                      <span className="text-[11px] text-slate-300 font-medium">
                        Auto-deducts across sub-projects
                      </span>
                    </div>

                    {/* Prominent 5-Step Visual Stage Stepper & 1-Click Advance inside Project Details */}
                    <div className="px-4 py-3 bg-slate-50 border-b border-slate-200 no-print">
                      <div className="text-[10.5px] font-bold uppercase tracking-wider text-slate-500 mb-1.5">
                        Client FOC 5-Step Reconciliation Stage ({modalRootProj.referenceNo || modalRootProj.projectId})
                      </div>
                      <FocStageStepper
                        stage={modalStage}
                        projectName={modalRootProj.projectName}
                        projectRef={modalRootProj.referenceNo || modalRootProj.projectId}
                        ageDays={modalStageAgeDays}
                        isOverdue={modalIsOverdue}
                        isLocked={modalRecState.isReconciliationCompleted}
                        canEdit={!isViewerOnly && canUserManageProject(modalRootProj)}
                        variant="full"
                        showAdvanceButton={!isViewerOnly && canUserManageProject(modalRootProj)}
                        remainingPhysicalBalance={modalFreeStockList.reduce(
                          (sum, f) => sum + Math.max(0, Number(f.uninstalledProjectBalance || 0)),
                          0
                        )}
                        excessResolutionType={modalRootProj.excessResolutionType}
                        excessResolutionBadge={formatExcessResolutionBadge(modalRootProj) || undefined}
                        onChangeStage={(nextStage) => {
                          try {
                            const updatedIso = new Date().toISOString();
                            updateProject(modalRootProj.id, {
                              reconciliationStage: nextStage,
                              stageUpdatedAt: updatedIso,
                            });
                            if (viewingProjectUsages.id === modalRootProj.id) {
                              setViewingProjectUsages({
                                ...viewingProjectUsages,
                                reconciliationStage: nextStage,
                                stageUpdatedAt: updatedIso,
                              });
                            }
                            showToast(
                              `Updated "${modalRootProj.projectName}" FOC stage to ${getStageDisplayLabel(nextStage)}.`
                            );
                          } catch (err) {
                            showToast(
                              err instanceof Error ? err.message : 'Unable to update FOC stage.'
                            );
                          }
                        }}
                        onRequestResolveExcess={() => setExcessModalProjectId(modalRootProj.id)}
                      />
                    </div>

                    <div className="overflow-x-auto">
                      <table className="w-full text-left no-zebra-table project-ledger-print-table">
                        <thead>
                          <tr>
                            <th>Material &amp; Client</th>
                            <th className="text-right">Received Under Main</th>
                            <th className="text-right">Dispatched to Sites</th>
                            {viewingEffectiveScope === 'sub' && (
                              <th className="text-right">Used by This Sub-Project</th>
                            )}
                            <th className="text-right">Total Used (Family)</th>
                            <th className="text-right">HQ Undispatched</th>
                            <th className="text-right">Project Remaining</th>
                          </tr>
                        </thead>
                        <tbody>
                          {modalFreeStockList.map((row) => (
                            <tr key={row.itemId}>
                              <td>
                                <div className="font-semibold text-slate-900">
                                  <span className="project-code-font text-slate-600 mr-1.5">[{row.itemCode}]</span>
                                  {row.itemName}
                                </div>
                                {row.clientName && (
                                  <div className="text-[11px] text-violet-700 font-medium mt-0.5">
                                    Client: {row.clientName}
                                  </div>
                                )}
                              </td>
                              <td className="text-right project-code-font font-semibold text-slate-800 whitespace-nowrap">
                                {formatNumber(row.totalReceived)} {row.unit}
                              </td>
                              <td className="text-right project-code-font font-semibold text-sky-700 whitespace-nowrap">
                                {formatNumber(row.dispatchedToSites)} {row.unit}
                              </td>
                              {viewingEffectiveScope === 'sub' && (
                                <td className="text-right project-code-font font-semibold text-teal-700 whitespace-nowrap">
                                  {formatNumber(row.directUsed)} {row.unit}
                                </td>
                              )}
                              <td className="text-right project-code-font font-semibold text-amber-700 whitespace-nowrap">
                                {formatNumber(row.totalUsed)} {row.unit}
                              </td>
                              <td className="text-right project-code-font font-semibold text-indigo-700 whitespace-nowrap">
                                {formatNumber(row.centralWarehouseAvailable)} {row.unit}
                              </td>
                              <td className="text-right project-code-font font-bold text-emerald-700 whitespace-nowrap">
                                {formatNumber(row.uninstalledProjectBalance)} {row.unit}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                  );
                })()}

                {/* 2. Sub-Projects Breakdown (When viewing a Major / Main Project) */}
                {viewingEffectiveScope === 'main' && (
                  <div className="space-y-3">
                    <div className="flex items-center justify-between">
                      <h4 className="project-heading-font text-xs font-bold uppercase tracking-wider text-slate-700 flex items-center gap-1.5">
                        <FolderTree className="w-4 h-4 text-indigo-600" />
                        <span>Sub-Projects Breakdown ({viewingChildSubProjects.length})</span>
                      </h4>
                      <button
                        type="button"
                        onClick={() => {
                          const parentToUse = viewingProjectUsages;
                          setViewingProjectUsages(null);
                          handleOpenAddModal(parentToUse.projectTypeId, 'sub', parentToUse);
                        }}
                        className="no-glass-btn no-print px-3 py-1 bg-teal-600 hover:bg-teal-700 text-white rounded-lg text-xs font-semibold flex items-center gap-1 cursor-pointer"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>Add Sub-Project</span>
                      </button>
                    </div>

                    {subProjectSummaryForModal.length === 0 ? (
                      <div className="p-4 text-center text-xs text-slate-500 bg-slate-50 border border-dashed border-slate-200 rounded-xl">
                        No Sub-Projects added under this Main Project yet.
                      </div>
                    ) : (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        {subProjectSummaryForModal.map(({ subProject, voucherCount, itemsMap }) => (
                          <div
                            key={subProject.id}
                            className="bg-slate-50/80 border border-slate-200 rounded-xl p-3.5 flex flex-col justify-between avoid-break"
                          >
                            <div>
                              <div className="flex items-center justify-between border-b border-slate-200/80 pb-2 mb-2">
                                <div>
                                  <span className="project-code-font text-[11px] font-semibold text-teal-700">
                                    {subProject.projectId}
                                  </span>
                                  <div className="project-heading-font font-bold text-[13px] text-slate-900 mt-0.5">
                                    {subProject.projectName}
                                  </div>
                                </div>
                                <span className="project-code-font text-[11px] font-semibold text-slate-600 bg-white px-2 py-0.5 rounded-md border border-slate-200">
                                  {voucherCount} voucher(s)
                                </span>
                              </div>

                              {itemsMap.size === 0 ? (
                                <div className="text-xs text-slate-400 italic py-1">
                                  No material usage logged yet.
                                </div>
                              ) : (
                                <div className="space-y-1">
                                  {Array.from(itemsMap.entries()).map(([itmId, qty]) => {
                                    const itm = items.find((i) => i.id === itmId);
                                    return (
                                      <div key={itmId} className="flex justify-between text-xs text-slate-700">
                                        <span>{itm?.itemName || itmId}</span>
                                        <span className="project-code-font font-semibold text-slate-900">
                                          {formatNumber(qty)} {itm?.unit || 'units'}
                                        </span>
                                      </div>
                                    );
                                  })}
                                </div>
                              )}
                            </div>

                            <div className="mt-3 pt-2 border-t border-slate-200/70 flex justify-end no-print">
                              <button
                                type="button"
                                onClick={() => setViewingProjectUsages(subProject)}
                                className="no-glass-btn text-[11.5px] font-semibold text-indigo-700 hover:underline cursor-pointer"
                              >
                                Inspect Sub-Project Only →
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}

                {/* 3. Summary Cards by Team */}
                <div className="space-y-3">
                  <h4 className="project-heading-font text-xs font-bold uppercase tracking-wider text-slate-700 flex items-center gap-1.5">
                    <Users2 className="w-4 h-4 text-emerald-600" />
                    <span>
                      {viewingEffectiveScope === 'main'
                        ? 'Combined Team Consumption Across All Sub-Projects'
                        : 'Team Allocation & Consumed Quantities'}
                    </span>
                  </h4>

                  {teamUsageSummary.length === 0 ? (
                    <div className="p-5 text-center text-slate-400 border border-dashed border-slate-200 rounded-xl text-xs">
                      No material usage recorded yet.
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                      {teamUsageSummary.map((t, idx) => (
                        <div key={idx} className="bg-slate-50/75 border border-slate-200 rounded-xl p-3.5 avoid-break">
                          <div className="flex items-center justify-between border-b border-slate-200/80 pb-2 mb-2">
                            <span className="project-heading-font font-bold text-[13px] text-slate-900">{t.teamName}</span>
                            <span className="project-code-font text-[11px] font-semibold text-emerald-700">
                              {t.voucherCount} voucher(s)
                            </span>
                          </div>
                          <div className="space-y-1">
                            {Array.from(t.itemsMap.entries()).map(([itmId, qty]) => {
                              const itm = items.find((i) => i.id === itmId);
                              return (
                                <div key={itmId} className="flex justify-between text-xs text-slate-600">
                                  <span>{itm?.itemName || itmId}</span>
                                  <span className="project-code-font font-semibold text-slate-900">
                                    {formatNumber(qty)} {itm?.unit || 'units'}
                                  </span>
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* 4. Vouchers Table */}
                <div className="space-y-3">
                  <h4 className="project-heading-font text-xs font-bold uppercase tracking-wider text-slate-700 flex items-center gap-1.5">
                    <FileText className="w-4 h-4 text-emerald-600" />
                    <span>Usage Voucher Records ({projectUsagesForModal.length})</span>
                  </h4>

                  <div className="overflow-x-auto border border-slate-200 rounded-xl">
                    <table className="w-full text-left no-zebra-table project-ledger-print-table">
                      <thead>
                        <tr>
                          <th>Voucher #</th>
                          {viewingEffectiveScope === 'main' && <th>Sub-Project</th>}
                          <th>Team</th>
                          <th>Date</th>
                          <th>Items Consumed</th>
                          <th>Supervisor</th>
                        </tr>
                      </thead>
                      <tbody>
                        {projectUsagesForModal.map((pu) => (
                          <tr key={pu.id}>
                            <td className="project-code-font font-semibold text-slate-900 whitespace-nowrap">
                              {pu.usageVoucherNumber}
                            </td>
                            {viewingEffectiveScope === 'main' && (
                              <td className="font-semibold text-teal-800">{pu.projectName}</td>
                            )}
                            <td className="font-semibold text-slate-800">{pu.teamName || 'Team'}</td>
                            <td className="text-slate-500 whitespace-nowrap project-code-font text-[11px]">
                              {formatDateTime(pickBestTimestamp(pu.date, pu.createdAt, pu.usageDate))}
                            </td>
                            <td>
                              <div className="space-y-0.5">
                                {pu.items.map((row, i) => {
                                  const itm = items.find((it) => it.id === row.itemId);
                                  const wQty = Number(row.wastageQuantity || 0);
                                  return (
                                    <div key={i} className="text-[11.5px] text-slate-700">
                                      • {itm?.itemName || row.itemId}:{' '}
                                      <strong className="project-code-font text-slate-900">
                                        {formatNumber(row.quantity)} {itm?.unit || ''}
                                      </strong>
                                      {wQty > 0 && (
                                        <span className="text-amber-700 font-semibold ml-1">
                                          (+{formatNumber(wQty)} wastage = {formatNumber(Number(row.quantity || 0) + wQty)} total)
                                        </span>
                                      )}
                                    </div>
                                  );
                                })}
                              </div>
                            </td>
                            <td className="text-slate-600">
                              {pu.supervisorOrLeaderName || pu.supervisorOrLeader || '—'}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>

                {/* Non-Breaking Company Sign-Off Block */}
                <div className="print-keep-together avoid-break pt-5 mt-4 border-t border-slate-200 grid grid-cols-2 gap-8">
                  <div>
                    <div className="text-[10.5px] font-bold uppercase tracking-wider text-slate-500 mb-2">
                      Prepared &amp; Verified By
                    </div>
                    <div className="h-12 flex items-end">
                      {preparedSigner.signature?.signatureDataUrl && (
                        <img
                          src={preparedSigner.signature.signatureDataUrl}
                          alt={preparedSigner.displayName}
                          className="max-h-11 object-contain"
                        />
                      )}
                    </div>
                    <div className="border-t border-slate-400 pt-1.5 mt-1">
                      <div className="font-bold text-xs text-slate-900">
                        {preparedSigner.displayName || 'Project Coordinator'}
                      </div>
                      <div className="text-[11px] text-slate-500">
                        {preparedSigner.designation || currentUser?.role || 'Authorized Officer'}
                      </div>
                    </div>
                  </div>
                  <div>
                    <div className="text-[10.5px] font-bold uppercase tracking-wider text-slate-500 mb-2">
                      Approved By
                    </div>
                    <div className="h-12 flex items-end">
                      {approvedSigner.signature?.signatureDataUrl && (
                        <img
                          src={approvedSigner.signature.signatureDataUrl}
                          alt={approvedSigner.displayName}
                          className="max-h-11 object-contain"
                        />
                      )}
                    </div>
                    <div className="border-t border-slate-400 pt-1.5 mt-1">
                      <div className="font-bold text-xs text-slate-900">
                        {approvedSigner.displayName || 'Project Director / Manager'}
                      </div>
                      <div className="text-[11px] text-slate-500">
                        {approvedSigner.designation || companyDisplayName}
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            <div className="px-5 py-3 bg-white border-t border-slate-200 flex justify-end shrink-0 no-print">
              <button
                type="button"
                onClick={() => setViewingProjectUsages(null)}
                className="no-glass-btn px-5 py-2 bg-slate-900 text-white rounded-xl text-xs font-semibold hover:bg-slate-800 transition cursor-pointer"
              >
                Close Report
              </button>
            </div>
          </div>
        </div>
        );
      })()}

      {/* EXECUTIVE A4 PROJECTS HIERARCHY REGISTRY PRINT & PDF PREVIEW MODAL */}
      {showRegistryPrintModal && (() => {
        const companyDisplayName = currentTenant?.companyName || config.companyName || 'Company Workspace';
        const filteredMainCount = filteredProjects.filter((p) => getEffectiveScope(p) === 'main').length;
        const filteredSubCount = filteredProjects.filter((p) => getEffectiveScope(p) === 'sub').length;
        const filteredIndCount = filteredProjects.filter((p) => getEffectiveScope(p) === 'individual').length;
        const filteredUsageTotal = filteredProjects.reduce((acc, p) => {
          return acc + projectUsages.filter((pu) => pu.projectId === p.id && !pu.isDeleted).length;
        }, 0);

        const preparedSigner = resolveSignerInfo(
          digitalSignatures,
          currentUser?.fullName || currentUser?.username,
          'prepared',
          offDigitalSignature,
          currentUser?.fullName || 'Project Officer'
        );
        const approvedSigner = resolveSignerInfo(
          digitalSignatures,
          undefined,
          'approved',
          offDigitalSignature,
          'Project Director / Manager'
        );

        const activeFilterSummary = [
          siteBranchFilter === 'all'
            ? 'All Branches'
            : siteBranchFilter === 'ALL_AREAS'
            ? 'ALL AREAS'
            : branchSites.find((b) => b.id === siteBranchFilter)?.name || siteBranchFilter,
          sectionFilter === 'all'
            ? 'All Sections'
            : activeProjectTypes.find((pt) => pt.id === sectionFilter)?.name || sectionFilter,
          scopeFilter === 'all' ? 'All Scopes' : scopeFilter.toUpperCase(),
          districtFilter !== 'all' ? `District: ${districtFilter}` : null,
        ]
          .filter(Boolean)
          .join(' · ');

        return (
          <div className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-xs flex items-center justify-center p-3 sm:p-5 project-ledger-font">
            <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 max-w-5xl w-full max-h-[92vh] flex flex-col overflow-hidden">
              {/* Modal Action Bar */}
              <div className="px-5 py-3.5 bg-slate-900 text-white flex flex-wrap items-center justify-between gap-3 shrink-0 no-print">
                <div className="flex items-center gap-2.5">
                  <div className="w-8 h-8 rounded-lg bg-amber-400/15 border border-amber-300/30 text-amber-300 flex items-center justify-center">
                    <Printer className="w-4 h-4" />
                  </div>
                  <div>
                    <div className="project-heading-font font-bold text-sm text-white">
                      A4 Projects Hierarchy Registry — Print &amp; PDF Preview
                    </div>
                    <div className="text-[11px] text-slate-300">
                      Includes all {filteredProjects.length} filtered projects with clean hierarchy &amp; company sign-off
                    </div>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <label
                    className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-[11px] font-semibold cursor-pointer select-none transition-colors ${
                      offDigitalSignature
                        ? 'bg-rose-500/20 border-rose-400 text-rose-100'
                        : 'bg-white/10 hover:bg-white/15 border-white/20 text-slate-200'
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={offDigitalSignature}
                      onChange={(e) => setOffDigitalSignature(e.target.checked)}
                      className="rounded border-slate-400"
                    />
                    <PenTool className="w-3 h-3" />
                    <span>Off Digital Signature</span>
                  </label>

                  <button
                    type="button"
                    disabled={isExportingRegistryPdf}
                    onClick={async () => {
                      setIsExportingRegistryPdf(true);
                      try {
                        await downloadElementAsPdf(
                          'projects-hierarchy-printable-area',
                          'Projects_Hierarchy_Registry'
                        );
                      } finally {
                        setIsExportingRegistryPdf(false);
                      }
                    }}
                    className="no-glass-btn inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 border border-white/20 text-white text-xs font-semibold transition cursor-pointer disabled:opacity-50"
                  >
                    <Download className="w-3.5 h-3.5 text-sky-300" />
                    <span>{isExportingRegistryPdf ? 'Generating PDF...' : 'Save as PDF'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() =>
                      printHtmlElement(
                        'projects-hierarchy-printable-area',
                        'Projects_Hierarchy_Registry'
                      )
                    }
                    className="no-glass-btn inline-flex items-center gap-1.5 px-4 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-bold transition cursor-pointer"
                  >
                    <Printer className="w-3.5 h-3.5" />
                    <span>Print A4 Report</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setShowRegistryPrintModal(false)}
                    className="no-glass-btn p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/10 transition cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {/* A4 Sheet Preview Container */}
              <div className="flex-1 overflow-y-auto bg-slate-100 p-4 sm:p-6">
                <div
                  id="projects-hierarchy-printable-area"
                  className="bg-white mx-auto max-w-[920px] rounded-xl border border-slate-300/80 shadow-sm p-6 sm:p-8 text-slate-900 space-y-5 project-ledger-font"
                >
                  {/* Official A4 Letterhead */}
                  <div className="border-b-2 border-slate-900 pb-4 flex items-start justify-between gap-4 avoid-break">
                    <div className="flex items-start gap-3">
                      {config.logoImage && (
                        <img
                          src={config.logoImage}
                          alt={companyDisplayName}
                          className="w-12 h-12 object-contain rounded-lg border border-slate-200 p-1 bg-white shrink-0"
                        />
                      )}
                      <div>
                        <div className="project-heading-font font-extrabold text-lg text-slate-900 uppercase tracking-tight leading-tight">
                          {companyDisplayName}
                        </div>
                        <div className="text-[11px] text-slate-500 font-medium mt-0.5">
                          {[config.address, config.phone, config.email]
                            .filter(Boolean)
                            .join(' · ') || 'Enterprise Multi-Site Inventory & Project Operations Registry'}
                        </div>
                        {resolveHqMapUrl(config, activeSites) && (
                          <div className="text-[10px] text-blue-700 font-medium mt-0.5 break-all">
                            HQ Map:{' '}
                            <a
                              href={resolveHqMapUrl(config, activeSites)}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="underline"
                            >
                              {resolveHqMapUrl(config, activeSites)}
                            </a>
                          </div>
                        )}
                        <div className="mt-2 inline-block px-2.5 py-0.5 rounded bg-slate-900 text-white text-[10.5px] font-bold uppercase tracking-wider">
                          Master Projects &amp; Sub-Projects Hierarchy Register
                        </div>
                      </div>
                    </div>

                    <div className="text-right text-[11px] text-slate-600 shrink-0">
                      <div className="font-bold text-slate-900">ISO Controlled Registry</div>
                      <div className="project-code-font mt-0.5">
                        Generated: {formatDateTime(new Date().toISOString())}
                      </div>
                      <div className="mt-0.5 text-slate-500 max-w-[240px]">
                        Scope: {activeFilterSummary}
                      </div>
                    </div>
                  </div>

                  {/* Executive KPI Summary Strip */}
                  <div className="grid grid-cols-4 gap-3 avoid-break">
                    <div className="rounded-lg border border-slate-200 bg-slate-50/80 px-3 py-2.5">
                      <div className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                        Total Projects
                      </div>
                      <div className="project-code-font text-lg font-bold text-slate-900 mt-0.5">
                        {filteredProjects.length}
                      </div>
                    </div>
                    <div className="rounded-lg border border-indigo-200/80 bg-indigo-50/40 px-3 py-2.5">
                      <div className="text-[10px] font-bold uppercase tracking-wider text-indigo-700">
                        Main Projects
                      </div>
                      <div className="project-code-font text-lg font-bold text-indigo-950 mt-0.5">
                        {filteredMainCount}
                      </div>
                    </div>
                    <div className="rounded-lg border border-teal-200/80 bg-teal-50/40 px-3 py-2.5">
                      <div className="text-[10px] font-bold uppercase tracking-wider text-teal-700">
                        Sub / Individual
                      </div>
                      <div className="project-code-font text-lg font-bold text-teal-950 mt-0.5">
                        {filteredSubCount} <span className="text-xs font-medium text-slate-500">/ {filteredIndCount}</span>
                      </div>
                    </div>
                    <div className="rounded-lg border border-emerald-200/80 bg-emerald-50/40 px-3 py-2.5">
                      <div className="text-[10px] font-bold uppercase tracking-wider text-emerald-700">
                        Logged Usages
                      </div>
                      <div className="project-code-font text-lg font-bold text-emerald-950 mt-0.5">
                        {filteredUsageTotal}
                      </div>
                    </div>
                  </div>

                  {/* Clean Print-Optimized Ledger Table */}
                  <table className="no-zebra-table project-ledger-print-table">
                    <thead>
                      <tr>
                        <th style={{ width: '32px', textAlign: 'center' }}>#</th>
                        <th style={{ width: '165px' }}>Project Code &amp; Scope</th>
                        <th>Project &amp; Sub-Project Details</th>
                        <th style={{ width: '165px' }}>Branch &amp; Section</th>
                        <th style={{ width: '150px', textAlign: 'right' }}>Usages &amp; FOC Pool</th>
                      </tr>
                    </thead>
                    <tbody>
                      {filteredProjects.map((p, idx) => {
                        const effScope = getEffectiveScope(p);
                        const childSubs = activeProjects.filter((sp) => sp.parentProjectId === p.id);
                        const parentProj = p.parentProjectId
                          ? activeProjects.find((mp) => mp.id === p.parentProjectId)
                          : undefined;
                        const resolvedSite = resolveProjectSite(p);
                        const matchedType = activeProjectTypes.find((pt) => pt.id === p.projectTypeId);
                        const directUsagesCount = projectUsages.filter(
                          (pu) => pu.projectId === p.id && !pu.isDeleted
                        ).length;
                        const familyUsagesCount =
                          effScope === 'main'
                            ? projectUsages.filter(
                                (pu) =>
                                  !pu.isDeleted &&
                                  (pu.projectId === p.id ||
                                    pu.parentProjectId === p.id ||
                                    childSubs.some((cs) => cs.id === pu.projectId))
                              ).length
                            : directUsagesCount;
                        const freeStockPool = getProjectFreeStockList(p.id);
                        const poolClients = Array.from(
                          new Set(
                            freeStockPool.flatMap((f) => f.clientNames || (f.clientName ? [f.clientName] : []))
                          )
                        ).join(', ') || p.customerName || '';

                        const extraDetails = [
                          p.ncNumber ? `FTTH/NC: ${p.ncNumber}` : p.siteIdentifier ? `Site: ${p.siteIdentifier}` : null,
                          p.ontSerialNo ? `ONT: ${p.ontSerialNo}` : null,
                          p.customerName && p.customerName !== p.projectName ? `Client: ${p.customerName}` : null,
                          p.exchangeArea ? `Exchange: ${p.exchangeArea}` : null,
                        ].filter(Boolean);

                        return (
                          <tr
                            key={p.id}
                            style={{
                              backgroundColor: effScope === 'main' ? '#f8fafc' : '#ffffff',
                            }}
                          >
                            <td className="project-code-font text-center text-slate-500">{idx + 1}</td>
                            <td>
                              <div className={effScope === 'sub' ? 'pl-3 border-l-2 border-teal-500' : ''}>
                                <div className="project-code-font font-bold text-slate-900">
                                  {p.projectId}
                                </div>
                                <div className="text-[10.5px] font-semibold mt-0.5 text-slate-600">
                                  {effScope === 'main'
                                    ? `MAIN (${childSubs.length} Sub)`
                                    : effScope === 'sub'
                                    ? '↳ SUB-PROJECT'
                                    : 'INDIVIDUAL'}
                                </div>
                                {p.referenceNo && (
                                  <div className="text-[10px] text-slate-600 project-code-font mt-0.5 font-semibold">
                                    Ref: {p.referenceNo}
                                  </div>
                                )}
                                {p.approvalStage && (
                                  <div className="text-[10px] text-emerald-700 font-bold mt-0.5">
                                    ✓ {p.approvalStage}
                                  </div>
                                )}
                              </div>
                            </td>
                            <td>
                              {effScope === 'sub' && (parentProj || p.parentProjectName) && (
                                <div className="text-[10px] font-semibold text-indigo-700 mb-0.5">
                                  Main: {parentProj?.projectId || p.parentProjectCode} · {parentProj?.projectName || p.parentProjectName}
                                </div>
                              )}
                              <div className="project-heading-font font-bold text-slate-900">
                                {p.projectName}
                              </div>
                              {extraDetails.length > 0 && (
                                <div className="text-[10.5px] text-slate-600 mt-0.5">
                                  {extraDetails.join(' · ')}
                                </div>
                              )}
                              {effScope === 'main' && childSubs.length > 0 && (
                                <div className="text-[10.5px] text-slate-600 mt-1 pt-1 border-t border-slate-200/80">
                                  <span className="font-semibold text-slate-700">Sub-Projects: </span>
                                  {childSubs.map((s) => `${s.projectId} (${s.projectName})`).join(', ')}
                                </div>
                              )}
                            </td>
                            <td>
                              <div className="font-bold text-slate-900">
                                {resolvedSite.siteId === 'ALL_AREAS'
                                  ? 'ALL AREAS (All Sites)'
                                  : resolvedSite.siteName || 'Unassigned'}
                              </div>
                              <div className="text-[10.5px] text-slate-600 mt-0.5">
                                {matchedType?.name || p.projectTypeName || 'General'}
                              </div>
                              {(p.district || p.subArea) && (
                                <div className="text-[10px] text-slate-500 mt-0.5">
                                  {[p.district, p.subArea].filter(Boolean).join(' · ')}
                                </div>
                              )}
                            </td>
                            <td className="text-right">
                              <div className="project-code-font font-bold text-slate-900">
                                {effScope === 'main'
                                  ? `${familyUsagesCount} Total`
                                  : `${directUsagesCount} Usage(s)`}
                              </div>
                              {freeStockPool.length > 0 && (
                                <div className="text-[10.5px] font-semibold text-violet-800 mt-0.5">
                                  {effScope === 'sub'
                                    ? `Main Pool: ${freeStockPool.length} FOC`
                                    : `FOC Pool: ${freeStockPool.length} items`}
                                </div>
                              )}
                              {freeStockPool.length > 0 && poolClients && (
                                <div className="text-[10px] text-slate-500 mt-0.5">{poolClients}</div>
                              )}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>

                  {/* Standardized Non-Breaking Company Sign-Off Block */}
                  <div className="print-keep-together avoid-break pt-6 mt-4 border-t border-slate-300 grid grid-cols-2 gap-10">
                    <div>
                      <div className="text-[10.5px] font-bold uppercase tracking-wider text-slate-500 mb-2">
                        Prepared By
                      </div>
                      <div className="h-12 flex items-end">
                        {preparedSigner.signature?.signatureDataUrl && (
                          <img
                            src={preparedSigner.signature.signatureDataUrl}
                            alt={preparedSigner.displayName}
                            className="max-h-11 object-contain"
                          />
                        )}
                      </div>
                      <div className="border-t border-slate-400 pt-1.5 mt-1">
                        <div className="font-bold text-xs text-slate-900">
                          {preparedSigner.displayName || 'Project Officer'}
                        </div>
                        <div className="text-[11px] text-slate-500">
                          {preparedSigner.designation || currentUser?.role || 'Authorized Officer'}
                        </div>
                      </div>
                    </div>
                    <div>
                      <div className="text-[10.5px] font-bold uppercase tracking-wider text-slate-500 mb-2">
                        Approved &amp; Certified By
                      </div>
                      <div className="h-12 flex items-end">
                        {approvedSigner.signature?.signatureDataUrl && (
                          <img
                            src={approvedSigner.signature.signatureDataUrl}
                            alt={approvedSigner.displayName}
                            className="max-h-11 object-contain"
                          />
                        )}
                      </div>
                      <div className="border-t border-slate-400 pt-1.5 mt-1">
                        <div className="font-bold text-xs text-slate-900">
                          {approvedSigner.displayName || 'Project Director / Manager'}
                        </div>
                        <div className="text-[11px] text-slate-500">
                          {approvedSigner.designation || companyDisplayName}
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        );
      })()}

      {/* Delete Confirmation Modal for Project */}
      {deleteConfirmProject && (
        <ConfirmModal
          isOpen={!!deleteConfirmProject}
          title={`Move Project "${deleteConfirmProject.projectName}" to Recycle Bin?`}
          message={`Are you sure you want to move project ${deleteConfirmProject.projectId} (${deleteConfirmProject.projectName}) to the Recycle Bin? It can be restored anytime.`}
          confirmLabel="Move to Recycle Bin"
          isDestructive={true}
          onConfirm={() => {
            softDeleteProject(deleteConfirmProject.id);
            showToast(`Project ${deleteConfirmProject.projectId} moved to Recycle Bin.`);
            setDeleteConfirmProject(null);
          }}
          onClose={() => setDeleteConfirmProject(null)}
        />
      )}

      {/* Delete Confirmation Modal for Project Section (Main Admin Only) */}
      {isMainAdmin && deleteConfirmSection && (
        <ConfirmModal
          isOpen={!!deleteConfirmSection}
          title={`Delete Project Section "${deleteConfirmSection.name}"?`}
          message={`Are you sure you want to delete this section? Existing projects will remain safe as General Projects.`}
          confirmLabel="Delete Section"
          isDestructive={true}
          onConfirm={() => {
            deleteProjectType(deleteConfirmSection.id);
            showToast(`Project section "${deleteConfirmSection.name}" deleted.`);
            setDeleteConfirmSection(null);
          }}
          onClose={() => setDeleteConfirmSection(null)}
        />
      )}

      <FocReconciliationClosureModal
        projectId={focReconciliationModalTarget?.projectId || null}
        initialMode={focReconciliationModalTarget?.mode}
        onClose={() => setFocReconciliationModalTarget(null)}
      />

      <FocExcessResolutionModal
        projectId={excessModalProjectId}
        isOpen={Boolean(excessModalProjectId)}
        onClose={() => setExcessModalProjectId(null)}
        onResolved={(res) => {
          showToast(res.message);
          if (viewingProjectUsages && (viewingProjectUsages.id === excessModalProjectId || viewingProjectUsages.parentProjectId === excessModalProjectId)) {
            setViewingProjectUsages((prev) =>
              prev
                ? {
                    ...prev,
                    reconciliationStage: 'EXCESS_RETURNED',
                    excessResolutionType: res.resolutionType,
                    stageUpdatedAt: new Date().toISOString(),
                  }
                : prev
            );
          }
          if (editingProject && (editingProject.id === excessModalProjectId || editingProject.parentProjectId === excessModalProjectId)) {
            setReconciliationStage('EXCESS_RETURNED');
          }
        }}
      />
    </div>
  );
};
