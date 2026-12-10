import type {
  BranchReturn,
  Client,
  ClientFreeIssueEntry,
  ClientPresetType,
  ExcessResolutionType,
  Item,
  Project,
  ProjectMaterialUsage,
  ProjectReconciliationStage,
  Site,
  SltItemReconciliationMeta,
  StandardFocReconciliationMeta,
  StockTransferRequest,
  SystemConfig,
  Tenant,
} from '../types';
import { formatCoordinatesLabel, hasSiteMapCoordinates } from './googleMapsUtils';

// ============================================================================
// 1. Country & Client Preset Gating Helpers
// ============================================================================

export interface SriLankaClientPresetOption {
  preset: ClientPresetType;
  label: string;
  shortName: string;
  defaultCategory: string;
}

export const SRI_LANKA_CLIENT_PRESETS: SriLankaClientPresetOption[] = [
  {
    preset: 'SLT',
    label: 'SLT-Mobitel',
    shortName: 'SLT-Mobitel',
    defaultCategory: 'Telecommunications & Fiber Network',
  },
  {
    preset: 'DIALOG',
    label: 'Dialog Axiata',
    shortName: 'Dialog',
    defaultCategory: 'Telecommunications & Fiber Network',
  },
  {
    preset: 'HUTCH',
    label: 'Hutch',
    shortName: 'Hutch',
    defaultCategory: 'Telecommunications & Fiber Network',
  },
];

export const PROJECT_RECONCILIATION_STAGE_OPTIONS: Array<{
  value: ProjectReconciliationStage;
  label: string;
  shortLabel: string;
  stepperLabel: string;
  description: string;
}> = [
  {
    value: 'UNISSUED_STORE',
    label: 'In Stock / Store',
    shortLabel: 'In Stock / Store',
    stepperLabel: 'In Stock',
    description: 'Materials received into stores or excess physical balance awaiting job execution.',
  },
  {
    value: 'WIP_PAT_PENDING',
    label: 'WIP - PAT Pending',
    shortLabel: 'WIP - PAT Pending',
    stepperLabel: 'WIP - PAT Pending',
    description: 'Work in progress; materials issued/installed on site awaiting PAT approval.',
  },
  {
    value: 'PAT_COMPLETED_INV_PENDING',
    label: 'PAT Completed (Invoice HQ Submission Pending)',
    shortLabel: 'PAT Completed - Inv Pending',
    stepperLabel: 'PAT Completed - Inv Pending',
    description: 'PAT signed off and completed; resolve any remaining physical excess FOC stock before invoicing.',
  },
  {
    value: 'EXCESS_RETURNED',
    label: 'Excess Resolved',
    shortLabel: 'Excess Resolved',
    stepperLabel: 'Excess Resolved',
    description: 'Excess physical FOC balance resolved (zero excess confirmed, returned to client, or re-assigned with client approval). Ready to invoice & close.',
  },
  {
    value: 'INVOICED_CLOSED',
    label: 'Invoiced / Closed',
    shortLabel: 'Invoiced / Closed',
    stepperLabel: 'Invoiced / Closed',
    description: 'Invoiced and closed; preserved in historical FOC ledger and excluded from active SLT Annex 1 stock.',
  },
];

export const FOC_STAGE_OVERDUE_THRESHOLD_DAYS = 4;

/**
 * Enforces the Strict No-Downgrade Rule for automatic stage progression:
 * - Never overwrites or downgrades a project already in 'PAT_COMPLETED_INV_PENDING', 'EXCESS_RETURNED', or 'INVOICED_CLOSED'.
 * - 'UNISSUED_STORE' only applies when currentStage is unset.
 * - 'WIP_PAT_PENDING' promotes from unset or 'UNISSUED_STORE' only.
 */
export function canAutoPromoteFocStage(
  currentStage: ProjectReconciliationStage | undefined | null,
  targetStage: 'UNISSUED_STORE' | 'WIP_PAT_PENDING'
): boolean {
  if (
    currentStage === 'PAT_COMPLETED_INV_PENDING' ||
    currentStage === 'EXCESS_RETURNED' ||
    currentStage === 'INVOICED_CLOSED'
  ) {
    return false;
  }
  if (targetStage === 'UNISSUED_STORE') {
    return !currentStage;
  }
  if (targetStage === 'WIP_PAT_PENDING') {
    return !currentStage || currentStage === 'UNISSUED_STORE';
  }
  return false;
}

export function formatExcessOriginBadge(
  transferredFromProjectRef?: string | null,
  clientApprovalRef?: string | null
): string {
  const fromRef = (transferredFromProjectRef || '').trim();
  if (!fromRef) return '';
  const approval = (clientApprovalRef || '').trim();
  return approval
    ? `Excess from ${fromRef} (Approved: ${approval})`
    : `Excess from ${fromRef}`;
}

export function formatExcessResolutionBadge(
  info?: Pick<
    Project,
    | 'excessResolutionType'
    | 'excessReturnRefNo'
    | 'excessReassignedToProjectRef'
    | 'excessApprovalRefNo'
  > | null
): string {
  if (!info?.excessResolutionType) return '';
  if (info.excessResolutionType === 'RETURNED_TO_CLIENT') {
    const ref = (info.excessReturnRefNo || '').trim();
    return ref ? `Returned: ${ref}` : 'Returned to Client';
  }
  if (info.excessResolutionType === 'REASSIGNED_TO_PROJECT') {
    const targetRef = (info.excessReassignedToProjectRef || '').trim() || 'Target Project';
    const approval = (info.excessApprovalRefNo || '').trim();
    return approval
      ? `Re-assigned -> ${targetRef} (Ref: ${approval})`
      : `Re-assigned -> ${targetRef}`;
  }
  if (info.excessResolutionType === 'ZERO_EXCESS') {
    return 'Zero Excess Confirmed';
  }
  return '';
}

export function computeProjectStageAgeDays(
  project: Pick<Project, 'stageUpdatedAt' | 'createdAt'> | undefined | null,
  nowMs: number = Date.now()
): number {
  const refIso = (project?.stageUpdatedAt || project?.createdAt || '').trim();
  if (!refIso) return 0;
  const ts = new Date(refIso).getTime();
  if (!Number.isFinite(ts) || ts <= 0) return 0;
  const elapsedMs = Math.max(0, nowMs - ts);
  return Math.floor(elapsedMs / (24 * 60 * 60 * 1000));
}

export function isProjectStageOverdue4Days(
  project: Pick<Project, 'reconciliationStage' | 'stageUpdatedAt' | 'createdAt'> | undefined | null,
  resolvedStage?: ProjectReconciliationStage,
  nowMs: number = Date.now()
): boolean {
  const stage = resolvedStage || project?.reconciliationStage;
  if (stage !== 'WIP_PAT_PENDING' && stage !== 'PAT_COMPLETED_INV_PENDING') {
    return false;
  }
  return computeProjectStageAgeDays(project, nowMs) >= FOC_STAGE_OVERDUE_THRESHOLD_DAYS;
}

export function resolveTenantCountry(
  config?: Pick<SystemConfig, 'country' | 'currencySymbol'> | null,
  tenant?: Pick<Tenant, 'country' | 'currencySymbol'> | null
): string {
  const fromConfig = (config?.country || '').trim();
  if (fromConfig) return fromConfig;
  const fromTenant = (tenant?.country || '').trim();
  if (fromTenant) return fromTenant;
  const sym = (config?.currencySymbol || tenant?.currencySymbol || '').trim().toUpperCase();
  if (sym === 'RS.' || sym === 'RS' || sym === 'LKR' || sym.startsWith('RS ')) {
    return 'Sri Lanka';
  }
  return '';
}

export function isSriLankaWorkspace(
  config?: Pick<SystemConfig, 'country' | 'currencySymbol'> | null,
  tenant?: Pick<Tenant, 'country' | 'currencySymbol'> | null
): boolean {
  const country = resolveTenantCountry(config, tenant).trim().toLowerCase();
  return country === 'sri lanka' || country === 'lk' || country === 'lka' || country.includes('sri lanka');
}

export function isSltAnnex1TabEnabled(
  config?: Pick<SystemConfig, 'country' | 'currencySymbol' | 'enableSltAnnex1Preset'> | null,
  tenant?: Pick<Tenant, 'country' | 'currencySymbol'> | null
): boolean {
  if (config?.enableSltAnnex1Preset === true) return true;
  if (config?.enableSltAnnex1Preset === false) return false;
  return isSriLankaWorkspace(config, tenant);
}

export function detectClientPresetFromName(
  clientName?: string | null,
  explicitPreset?: ClientPresetType | null
): ClientPresetType {
  if (explicitPreset && explicitPreset !== 'CUSTOM') {
    return explicitPreset;
  }
  const clean = (clientName || '').trim().toLowerCase();
  if (!clean) return 'CUSTOM';
  if (clean.includes('mobitel')) return 'SLT_MOBITEL';
  if (
    clean === 'slt' ||
    clean.includes('sri lanka telecom') ||
    /\bslt\b/.test(clean)
  ) {
    return 'SLT';
  }
  if (clean.includes('dialog')) return 'DIALOG';
  if (clean.includes('hutch')) return 'HUTCH';
  return explicitPreset || 'CUSTOM';
}

export function isSltClientSelection(
  clientName?: string | null,
  explicitPreset?: ClientPresetType | null,
  clients?: Array<Pick<Client, 'name' | 'clientPreset' | 'isDeleted'>>
): boolean {
  if (explicitPreset === 'SLT' || explicitPreset === 'SLT_MOBITEL') return true;
  if (explicitPreset && explicitPreset !== 'CUSTOM') return false;
  const clean = (clientName || '').trim();
  if (!clean) return false;
  if (clients && clients.length > 0) {
    const matched = clients.find(
      (c) => !c.isDeleted && c.name.trim().toLowerCase() === clean.toLowerCase()
    );
    if (matched?.clientPreset) {
      return matched.clientPreset === 'SLT' || matched.clientPreset === 'SLT_MOBITEL';
    }
  }
  const detected = detectClientPresetFromName(clean);
  return detected === 'SLT' || detected === 'SLT_MOBITEL';
}

export function isBulkCableMeterUnit(unit?: string | null): boolean {
  const norm = (unit || '').trim().toLowerCase();
  return (
    norm === 'm' ||
    norm === 'meter' ||
    norm === 'meters' ||
    norm === 'metre' ||
    norm === 'metres' ||
    norm === 'km' ||
    norm === 'kilometer' ||
    norm === 'kilometers' ||
    norm === 'kilometre' ||
    norm === 'kilometres'
  );
}

export function getDrumFieldLabel(isSlt: boolean): string {
  return isSlt ? 'Drum Number / Serial No.' : 'Batch / Lot / Serial No.';
}

export function getClientItemCodeLabel(isSriLanka: boolean): string {
  return isSriLanka ? 'SLT Stores Item Code' : 'Client ERP Code';
}

export function getProjectManagerLabel(isSriLanka: boolean): string {
  return isSriLanka ? 'SLT Project Manager' : 'Client Project Manager';
}

export function resolveProjectReconciliationStage(
  project: Pick<Project, 'reconciliationStage' | 'status' | 'focReconciliation'> | undefined | null,
  hasIssuedOrUsedMaterial: boolean
): ProjectReconciliationStage {
  if (project?.reconciliationStage) {
    return project.reconciliationStage;
  }
  if (
    project?.focReconciliation?.status === 'Reconciliation Completed' ||
    project?.status === 'Completed'
  ) {
    return 'INVOICED_CLOSED';
  }
  if (hasIssuedOrUsedMaterial) {
    return 'WIP_PAT_PENDING';
  }
  return 'UNISSUED_STORE';
}

export function getStageDisplayLabel(stage: ProjectReconciliationStage): string {
  return (
    PROJECT_RECONCILIATION_STAGE_OPTIONS.find((s) => s.value === stage)?.shortLabel || stage
  );
}

/**
 * Sanitizes any string key for safe storage as a Firebase RTDB object key
 * (RTDB forbids '.', '#', '$', '[', ']', '/').
 */
export function toSafeRtdbMetaKey(raw: string): string {
  return raw
    .trim()
    .toUpperCase()
    .replace(/[.#$\[\]/\s]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 140) || 'DEFAULT';
}

export function buildSltSummaryMetaKey(clientItemCode: string, itemDescription: string): string {
  const cleanCode = (clientItemCode || '').trim();
  if (cleanCode) {
    return `CODE__${toSafeRtdbMetaKey(cleanCode)}`;
  }
  return `OFFLINE__${toSafeRtdbMetaKey(itemDescription || 'UNKNOWN')}`;
}

export function buildStandardFocMetaKey(
  clientName: string,
  projectId: string,
  itemId: string,
  drumOrSerial: string
): string {
  return toSafeRtdbMetaKey(`${clientName}__${projectId}__${itemId}__${drumOrSerial || 'BULK'}`);
}

// ============================================================================
// 2. Drum-Level Balance Calculator (For Issuing & Usage Forms)
// ============================================================================

export interface AvailableFocDrumOption {
  drumNumber: string;
  receivedQty: number;
  usedQty: number;
  returnedQty: number;
  availableQty: number;
  unit: string;
  storeName: string;
}

export function computeAvailableFocDrums(params: {
  projectId: string;
  itemId: string;
  projects: Project[];
  clientFreeIssues: ClientFreeIssueEntry[];
  projectUsages: ProjectMaterialUsage[];
  branchReturns: BranchReturn[];
  sites: Site[];
  items: Item[];
}): AvailableFocDrumOption[] {
  const { projectId, itemId, projects, clientFreeIssues, projectUsages, sites, items } = params;
  if (!projectId || !itemId) return [];

  const targetProj = projects.find((p) => p.id === projectId);
  const rootProjectId = targetProj?.parentProjectId || projectId;
  const familyIds = new Set<string>([rootProjectId, projectId]);
  projects.forEach((p) => {
    if (!p.isDeleted && (p.id === rootProjectId || p.parentProjectId === rootProjectId)) {
      familyIds.add(p.id);
    }
  });

  const itemObj = items.find((i) => i.id === itemId);
  const mainSite = sites.find((s) => s.isMainWarehouse && !s.isDeleted);
  const defaultStoreName = mainSite?.name || 'Main Central Warehouse';

  const drumMap = new Map<
    string,
    { receivedQty: number; usedQty: number; returnedQty: number; unit: string; storeName: string }
  >();

  clientFreeIssues
    .filter(
      (v) =>
        !v.isDeleted &&
        (familyIds.has(v.projectId) || (v.parentProjectId && v.parentProjectId === rootProjectId))
    )
    .forEach((v) => {
      const storeName = (v.storageLocation || '').trim() || defaultStoreName;
      (v.items || [])
        .filter((row) => row.itemId === itemId)
        .forEach((row) => {
          const drum = (row.drumNumber || row.serialNumber || '').trim().toUpperCase();
          if (!drum) return;
          const prev = drumMap.get(drum) || {
            receivedQty: 0,
            usedQty: 0,
            returnedQty: 0,
            unit: row.unit || itemObj?.unit || 'm',
            storeName,
          };
          prev.receivedQty += Number(row.quantity) || 0;
          drumMap.set(drum, prev);
        });
    });

  projectUsages
    .filter(
      (u) =>
        !u.isDeleted &&
        (familyIds.has(u.projectId) || (u.parentProjectId && u.parentProjectId === rootProjectId))
    )
    .forEach((u) => {
      (u.items || [])
        .filter((row) => row.itemId === itemId)
        .forEach((row) => {
          const drum = (row.drumNumber || '').trim().toUpperCase();
          if (!drum) return;
          const prev = drumMap.get(drum);
          if (prev) {
            prev.usedQty += (Number(row.quantity) || 0) + (Number(row.wastageQuantity) || 0);
          }
        });
    });

  return Array.from(drumMap.entries())
    .map(([drumNumber, info]) => ({
      drumNumber,
      receivedQty: info.receivedQty,
      usedQty: info.usedQty,
      returnedQty: info.returnedQty,
      availableQty: Math.max(0, Number((info.receivedQty - info.usedQty - info.returnedQty).toFixed(3))),
      unit: info.unit,
      storeName: info.storeName,
    }))
    .sort((a, b) => b.availableQty - a.availableQty || a.drumNumber.localeCompare(b.drumNumber));
}

// ============================================================================
// 3. Multi-Axis FOC Reconciliation Engine (Standard + SLT Annex 1)
// ============================================================================

export type FocScopeMode = 'all' | 'store' | 'project';
export type FocStageFilter =
  | 'all_incl_completed'
  | 'active_only'
  | 'overdue_4_days'
  | 'UNISSUED_STORE'
  | 'WIP_PAT_PENDING'
  | 'PAT_COMPLETED_INV_PENDING'
  | 'EXCESS_RETURNED'
  | 'INVOICED_CLOSED';

export interface ProjectRemainingPhysicalLot {
  rootProjectId: string;
  clientName: string;
  clientPreset: ClientPresetType;
  isSlt: boolean;
  storeId: string;
  storeName: string;
  itemId: string;
  contractorItemCode: string;
  clientItemCode: string;
  itemDescription: string;
  uom: string;
  isSerialized: boolean;
  drumOrSerial: string;
  quantity: number;
}

export interface FocReconciliationFilterState {
  scopeMode: FocScopeMode;
  storeId: string; // '' = all
  projectId: string; // '' = all
  clientName: string; // '' = all
  projectManager: string; // '' = all
  stageFilter: FocStageFilter;
  search: string;
}

export interface StandardFocLedgerRow {
  rowKey: string;
  metaKey: string;
  clientName: string;
  clientPreset: ClientPresetType;
  isSlt: boolean;
  projectId: string;
  projectCode: string;
  projectName: string;
  sltReference: string;
  projectManager: string;
  stage: ProjectReconciliationStage;
  stageUpdatedAt: string;
  stageAgeDays: number;
  isStageOverdue: boolean;
  isLocked: boolean;
  storeId: string;
  storeName: string;
  itemId: string;
  contractorItemCode: string;
  clientItemCode: string; // Strictly blank '' when unmapped (NEVER falls back to itemCode)
  itemDescription: string;
  uom: string;
  drumOrSerial: string;
  focReceivedQty: number;
  issuedConsumedQty: number;
  wastageQty: number;
  excessReturnedQty: number;
  physicalBalanceQty: number;
  projectPhysicalBalanceQty: number;
  clientStatementQty: number | null;
  variance: number | null;
  remarks: string;
  // Target-project transfer origin audit fields
  transferredFromProjectId?: string;
  transferredFromProjectRef?: string;
  clientApprovalRef?: string;
  excessOriginBadge?: string;
  // Source-project excess resolution audit fields
  excessResolutionType?: ExcessResolutionType;
  excessReturnRefNo?: string;
  excessReturnDate?: string;
  excessReassignedToProjectId?: string;
  excessReassignedToProjectRef?: string;
  excessApprovalRefNo?: string;
  excessResolutionBadge?: string;
}

export interface FocStageProjectSummary {
  projectId: string;
  projectCode: string;
  projectName: string;
  sltReference: string;
  clientName: string;
  isSlt: boolean;
  projectManager: string;
  stage: ProjectReconciliationStage;
  stageUpdatedAt: string;
  stageAgeDays: number;
  isStageOverdue: boolean;
  isLocked: boolean;
  itemLotsCount: number;
  totalReceivedQty: number;
  totalConsumedQty: number;
  totalPhysicalBalQty: number;
  excessResolutionType?: ExcessResolutionType;
  excessReturnRefNo?: string;
  excessReturnDate?: string;
  excessReassignedToProjectId?: string;
  excessReassignedToProjectRef?: string;
  excessApprovalRefNo?: string;
  excessResolutionBadge?: string;
}

export interface SltStoreLocationRow {
  siteId: string;
  storeLocationName: string;
  storeAddress: string;
  gps: string;
  hasGps: boolean;
  storesContactPerson: string;
  contactDetail: string;
  isMainWarehouse: boolean;
}

export interface SltPhysicalStockRow {
  rowKey: string;
  storeId: string;
  storeLocationName: string;
  sltItemCode: string; // Strictly blank '' if unmapped
  contractorItemCode: string;
  itemDescription: string;
  drumOrSerial: string;
  quantity: number;
  uom: string;
  issuedJobReference: string;
  sltProjectManager: string;
  remarks: string;
  projectId: string;
  itemId: string;
  transferredFromProjectRef?: string;
  clientApprovalRef?: string;
  excessOriginBadge?: string;
}

export interface SltStageJobRow {
  rowKey: string;
  sltReference: string;
  sltItemCode: string; // Strictly blank '' if unmapped
  contractorItemCode: string;
  itemDescription: string;
  drumOrSerial: string;
  quantity: number;
  uom: string;
  sltProjectManager: string;
  remarks: string;
  projectId: string;
  itemId: string;
  storeId: string;
  storeName: string;
  stage: ProjectReconciliationStage;
  projectPhysicalBalanceQty: number;
  excessResolutionType?: ExcessResolutionType;
  excessReturnRefNo?: string;
  excessReassignedToProjectRef?: string;
  excessApprovalRefNo?: string;
  excessResolutionBadge?: string;
}

export interface SltSummaryRow {
  metaKey: string;
  sltItemCode: string; // Strictly blank '' for OFFLINE items
  itemDescription: string;
  isOffline: boolean;
  sltSystemQty: number;
  uom: string;
  physicalStockQty: number;
  wipPatPendingQty: number;
  patCompletedInvPendingQty: number;
  totalContractorInventoryQty: number;
  deviation: number;
  remarks: string;
}

export interface FocReconciliationReadiness {
  missingCoordinatorFields: string[];
  storesMissingGps: SltStoreLocationRow[];
  unmappedOfflineItemsCount: number;
  projectsWithoutExplicitStageCount: number;
  excludedInvoicedProjectsCount: number;
  isFullyReady: boolean;
}

export interface FocReconciliationDataset {
  standardRows: StandardFocLedgerRow[];
  standardTotals: {
    focReceived: number;
    issuedConsumed: number;
    excessReturned: number;
    physicalBalance: number;
    clientStatementTotal: number;
    netVariance: number;
  };
  sltStoreRows: SltStoreLocationRow[];
  sltPhysicalRows: SltPhysicalStockRow[];
  sltWipPatRows: SltStageJobRow[];
  sltPatCompletedRows: SltStageJobRow[];
  sltSummaryRows: SltSummaryRow[];
  sltSummaryTotals: {
    sltSystemQty: number;
    physicalStockQty: number;
    wipPatPendingQty: number;
    patCompletedInvPendingQty: number;
    totalContractorInventoryQty: number;
    deviation: number;
  };
  overdueProjects: FocStageProjectSummary[];
  activeExportReviewProjects: FocStageProjectSummary[];
  readiness: FocReconciliationReadiness;
  filterOptions: {
    stores: Array<{ id: string; name: string }>;
    projects: Array<{ id: string; label: string; sltRef: string }>;
    clients: string[];
    projectManagers: string[];
  };
}

function round3(n: number): number {
  return Math.round((Number(n) || 0) * 1000) / 1000;
}

function normalizeStoreMatch(
  rawStore: string | undefined,
  sites: Site[],
  mainSite: Site | undefined
): { id: string; name: string } {
  const clean = (rawStore || '').trim();
  if (!clean || clean.toUpperCase() === 'MAIN') {
    return {
      id: mainSite?.id || 'MAIN',
      name: mainSite?.name || 'Main Central Warehouse',
    };
  }
  const byId = sites.find((s) => !s.isDeleted && s.id === clean);
  if (byId) return { id: byId.id, name: byId.name };
  const byName = sites.find(
    (s) => !s.isDeleted && s.name.trim().toLowerCase() === clean.toLowerCase()
  );
  if (byName) return { id: byName.id, name: byName.name };
  if (
    clean.toLowerCase().includes('main') &&
    (clean.toLowerCase().includes('warehouse') || clean.toLowerCase().includes('central') || clean.toLowerCase().includes('hq'))
  ) {
    return {
      id: mainSite?.id || 'MAIN',
      name: mainSite?.name || clean,
    };
  }
  return { id: clean, name: clean };
}

export function buildFocReconciliationDataset(params: {
  config: SystemConfig;
  sites: Site[];
  items: Item[];
  projects: Project[];
  clients: Client[];
  clientFreeIssues: ClientFreeIssueEntry[];
  stockRequests: StockTransferRequest[];
  projectUsages: ProjectMaterialUsage[];
  branchReturns: BranchReturn[];
  filters: FocReconciliationFilterState;
}): FocReconciliationDataset {
  const {
    config,
    sites,
    items,
    projects,
    clients,
    clientFreeIssues,
    stockRequests,
    projectUsages,
    branchReturns,
    filters,
  } = params;

  const activeSites = sites.filter((s) => !s.isDeleted);
  const mainSite = activeSites.find((s) => s.isMainWarehouse) || activeSites[0];
  const itemById = new Map<string, Item>(items.map((i) => [i.id, i]));
  const projectById = new Map<string, Project>(projects.map((p) => [p.id, p]));
  const activeVouchers = clientFreeIssues.filter((v) => !v.isDeleted);
  const activeUsages = projectUsages.filter((u) => !u.isDeleted);
  const activeBranchReturns = branchReturns.filter((br) => !br.isDeleted);

  const sltMetaMap: Record<string, SltItemReconciliationMeta> = config.sltReconciliationMeta || {};
  const stdMetaMap: Record<string, StandardFocReconciliationMeta> =
    config.standardFocReconciliationMeta || {};

  // Build project family mapping (sub-projects roll up under root main project when FOC is received on root)
  const getRootProjectId = (pid: string): string => {
    const p = projectById.get(pid);
    if (p?.parentProjectId && projectById.has(p.parentProjectId)) {
      return p.parentProjectId;
    }
    return pid;
  };

  // Identify all FOC-linked root projects
  const focRootProjectIds = new Set<string>();
  activeVouchers.forEach((v) => {
    if (v.projectId) focRootProjectIds.add(getRootProjectId(v.projectId));
  });

  // Build store directory for SLT Sheet 1
  const allStoreRows: SltStoreLocationRow[] = activeSites
    .filter((s) => s.includeInFocStoreDirectory !== false)
    .map((s) => {
      const lat = s.isMainWarehouse ? s.latitude ?? config.hqLatitude : s.latitude;
      const lng = s.isMainWarehouse ? s.longitude ?? config.hqLongitude : s.longitude;
      const hasGps = hasSiteMapCoordinates({ latitude: lat, longitude: lng });
      return {
        siteId: s.id,
        storeLocationName: s.name,
        storeAddress: s.location || (s.isMainWarehouse ? config.address || '' : ''),
        gps: hasGps ? formatCoordinatesLabel(lat, lng) : '',
        hasGps,
        storesContactPerson: (s.storesContactPerson || s.supervisorName || '').trim(),
        contactDetail: (s.storesContactPhone || s.contactNumber || '').trim(),
        isMainWarehouse: Boolean(s.isMainWarehouse),
      };
    });

  // Bucket raw FOC lots per (rootProjectId, itemId, drumOrSerial, storeId)
  interface FocLotBucket {
    rootProjectId: string;
    clientName: string;
    clientPreset: ClientPresetType;
    isSlt: boolean;
    itemId: string;
    drumOrSerial: string;
    storeId: string;
    storeName: string;
    receivedQty: number;
    dispatchedOutQty: number;
    receivedViaTransferQty: number;
    usedQty: number;
    wastageQty: number;
    returnedGoodToMainQty: number;
    returnedToClientQty: number;
    remarksList: string[];
    transferredFromProjectId?: string;
    transferredFromProjectRef?: string;
    clientApprovalRef?: string;
  }

  const buckets = new Map<string, FocLotBucket>();
  const projectPrimaryClient = new Map<string, { name: string; preset: ClientPresetType; isSlt: boolean }>();

  const ensureBucket = (args: {
    rootProjectId: string;
    clientName: string;
    clientPreset: ClientPresetType;
    isSlt: boolean;
    itemId: string;
    drumOrSerial: string;
    storeId: string;
    storeName: string;
  }): FocLotBucket => {
    const cleanDrum = (args.drumOrSerial || '').trim().toUpperCase();
    const key = `${args.rootProjectId}::${args.itemId}::${cleanDrum}::${args.storeId}`;
    const existing = buckets.get(key);
    if (existing) return existing;
    const created: FocLotBucket = {
      rootProjectId: args.rootProjectId,
      clientName: args.clientName,
      clientPreset: args.clientPreset,
      isSlt: args.isSlt,
      itemId: args.itemId,
      drumOrSerial: cleanDrum,
      storeId: args.storeId,
      storeName: args.storeName,
      receivedQty: 0,
      dispatchedOutQty: 0,
      receivedViaTransferQty: 0,
      usedQty: 0,
      wastageQty: 0,
      returnedGoodToMainQty: 0,
      returnedToClientQty: 0,
      remarksList: [],
    };
    buckets.set(key, created);
    return created;
  };

  // 1) Ingest all Client FOC Stock-In Vouchers
  activeVouchers.forEach((v) => {
    const rootProjectId = getRootProjectId(v.projectId);
    const clientName = (v.clientName || 'Client FOC').trim();
    const clientPreset = detectClientPresetFromName(clientName, v.clientPreset);
    const isSlt = isSltClientSelection(clientName, clientPreset, clients);
    if (!projectPrimaryClient.has(rootProjectId)) {
      projectPrimaryClient.set(rootProjectId, { name: clientName, preset: clientPreset, isSlt });
    }
    const store = normalizeStoreMatch(v.storageLocation, activeSites, mainSite);

    const applyOriginMeta = (b: FocLotBucket) => {
      if (v.transferredFromProjectId && !b.transferredFromProjectId) {
        b.transferredFromProjectId = v.transferredFromProjectId;
      }
      if (v.transferredFromProjectRef && !b.transferredFromProjectRef) {
        b.transferredFromProjectRef = v.transferredFromProjectRef;
      }
      if (v.clientApprovalRef && !b.clientApprovalRef) {
        b.clientApprovalRef = v.clientApprovalRef;
      }
    };

    (v.items || []).forEach((row) => {
      const qty = Number(row.quantity) || 0;
      if (qty <= 0) return;
      const itemObj = itemById.get(row.itemId);
      const isSer = Boolean(itemObj?.isSerialized);
      const serials =
        Array.isArray(row.serialNumbers) && row.serialNumbers.length > 0
          ? row.serialNumbers.map((s) => s.trim()).filter(Boolean)
          : row.serialNumber?.trim()
          ? [row.serialNumber.trim()]
          : [];

      if (isSer && serials.length > 0) {
        // 1 row per serialized unit
        serials.forEach((sn) => {
          const b = ensureBucket({
            rootProjectId,
            clientName,
            clientPreset,
            isSlt,
            itemId: row.itemId,
            drumOrSerial: sn,
            storeId: store.id,
            storeName: store.name,
          });
          b.receivedQty = round3(b.receivedQty + 1);
          applyOriginMeta(b);
          if (row.remarks?.trim()) b.remarksList.push(row.remarks.trim());
        });
        const remainingUnserialized = Math.max(0, qty - serials.length);
        if (remainingUnserialized > 0) {
          const b = ensureBucket({
            rootProjectId,
            clientName,
            clientPreset,
            isSlt,
            itemId: row.itemId,
            drumOrSerial: row.drumNumber?.trim() || '',
            storeId: store.id,
            storeName: store.name,
          });
          b.receivedQty = round3(b.receivedQty + remainingUnserialized);
          applyOriginMeta(b);
          if (row.remarks?.trim()) b.remarksList.push(row.remarks.trim());
        }
      } else {
        // Bulk / drum item: single drumNumber represents full meter/unit quantity
        const drum = (row.drumNumber || serials[0] || '').trim();
        const b = ensureBucket({
          rootProjectId,
          clientName,
          clientPreset,
          isSlt,
          itemId: row.itemId,
          drumOrSerial: drum,
          storeId: store.id,
          storeName: store.name,
        });
        b.receivedQty = round3(b.receivedQty + qty);
        applyOriginMeta(b);
        if (row.remarks?.trim()) b.remarksList.push(row.remarks.trim());
      }
    });
  });

  // 2) Apply FOC Stock Transfers between Main HQ & Site Branches so per-store balances stay accurate
  stockRequests
    .filter((req) => {
      if (req.status !== 'Approved / In-Transit' && req.status !== 'Accepted') return false;
      if (!req.focProjectId && req.requestCategory !== 'foc') return false;
      const rootPid = req.focProjectId ? getRootProjectId(req.focProjectId) : '';
      return Boolean(rootPid && focRootProjectIds.has(rootPid));
    })
    .forEach((req) => {
      const rootProjectId = getRootProjectId(req.focProjectId!);
      const clientMeta = projectPrimaryClient.get(rootProjectId) || {
        name: req.focClientName || 'Client FOC',
        preset: detectClientPresetFromName(req.focClientName),
        isSlt: isSltClientSelection(req.focClientName, undefined, clients),
      };
      const sourceStore = normalizeStoreMatch(req.sourceSiteId || mainSite?.id, activeSites, mainSite);
      const destStore = normalizeStoreMatch(req.siteId, activeSites, mainSite);

      (req.items || [])
        .filter((r) => !r.willNotIssue)
        .forEach((row) => {
          const movedQty =
            req.status === 'Accepted'
              ? Number(row.receivedQty ?? row.approvedQty ?? row.requestedQty) || 0
              : Number(row.approvedQty ?? row.requestedQty) || 0;
          if (movedQty <= 0) return;
          const itemObj = itemById.get(row.itemId);
          const serials =
            Array.isArray(row.receivedSerialNumbers) && row.receivedSerialNumbers.length > 0
              ? row.receivedSerialNumbers
              : Array.isArray(row.serialNumbers)
              ? row.serialNumbers
              : [];

          if (itemObj?.isSerialized && serials.length > 0) {
            serials.forEach((sn) => {
              const srcB = ensureBucket({
                rootProjectId,
                clientName: clientMeta.name,
                clientPreset: clientMeta.preset,
                isSlt: clientMeta.isSlt,
                itemId: row.itemId,
                drumOrSerial: sn,
                storeId: sourceStore.id,
                storeName: sourceStore.name,
              });
              srcB.dispatchedOutQty = round3(srcB.dispatchedOutQty + 1);
              const dstB = ensureBucket({
                rootProjectId,
                clientName: clientMeta.name,
                clientPreset: clientMeta.preset,
                isSlt: clientMeta.isSlt,
                itemId: row.itemId,
                drumOrSerial: sn,
                storeId: destStore.id,
                storeName: destStore.name,
              });
              dstB.receivedViaTransferQty = round3(dstB.receivedViaTransferQty + 1);
            });
          } else {
            let drum = (row.drumNumber || '').trim().toUpperCase();
            // If transfer didn't tag drumNumber, match single available drum at source store for this item
            if (!drum) {
              const candidateSrc = Array.from(buckets.values()).filter(
                (b) =>
                  b.rootProjectId === rootProjectId &&
                  b.itemId === row.itemId &&
                  b.storeId === sourceStore.id &&
                  b.receivedQty + b.receivedViaTransferQty - b.dispatchedOutQty > 0
              );
              if (candidateSrc.length === 1) {
                drum = candidateSrc[0].drumOrSerial;
              }
            }
            const srcB = ensureBucket({
              rootProjectId,
              clientName: clientMeta.name,
              clientPreset: clientMeta.preset,
              isSlt: clientMeta.isSlt,
              itemId: row.itemId,
              drumOrSerial: drum,
              storeId: sourceStore.id,
              storeName: sourceStore.name,
            });
            srcB.dispatchedOutQty = round3(srcB.dispatchedOutQty + movedQty);
            const dstB = ensureBucket({
              rootProjectId,
              clientName: clientMeta.name,
              clientPreset: clientMeta.preset,
              isSlt: clientMeta.isSlt,
              itemId: row.itemId,
              drumOrSerial: drum,
              storeId: destStore.id,
              storeName: destStore.name,
            });
            dstB.receivedViaTransferQty = round3(dstB.receivedViaTransferQty + movedQty);
          }
        });
    });

  // 3) Apply FOC Branch Returns (Excess / Returned to Main Store)
  activeBranchReturns
    .filter((br) => {
      if (!br.focProjectId && br.stockSource !== 'foc') return false;
      const rootPid = br.focProjectId ? getRootProjectId(br.focProjectId) : '';
      return Boolean(rootPid && focRootProjectIds.has(rootPid));
    })
    .forEach((br) => {
      const rootProjectId = getRootProjectId(br.focProjectId!);
      const clientMeta = projectPrimaryClient.get(rootProjectId) || {
        name: br.focClientName || 'Client FOC',
        preset: detectClientPresetFromName(br.focClientName),
        isSlt: isSltClientSelection(br.focClientName, undefined, clients),
      };
      const fromStore = normalizeStoreMatch(br.fromSiteId || br.siteId, activeSites, mainSite);
      const toStore = normalizeStoreMatch(br.toSiteId || mainSite?.id, activeSites, mainSite);
      const qty = Number(br.quantity) || 0;
      if (qty <= 0) return;

      const candidateFrom = Array.from(buckets.values()).find(
        (b) =>
          b.rootProjectId === rootProjectId &&
          b.itemId === br.itemId &&
          b.storeId === fromStore.id
      );
      const drum = candidateFrom?.drumOrSerial || '';
      const srcB = ensureBucket({
        rootProjectId,
        clientName: clientMeta.name,
        clientPreset: clientMeta.preset,
        isSlt: clientMeta.isSlt,
        itemId: br.itemId,
        drumOrSerial: drum,
        storeId: fromStore.id,
        storeName: fromStore.name,
      });
      srcB.dispatchedOutQty = round3(srcB.dispatchedOutQty + qty);
      if (br.condition === 'Good / Restock') {
        const dstB = ensureBucket({
          rootProjectId,
          clientName: clientMeta.name,
          clientPreset: clientMeta.preset,
          isSlt: clientMeta.isSlt,
          itemId: br.itemId,
          drumOrSerial: drum,
          storeId: toStore.id,
          storeName: toStore.name,
        });
        dstB.receivedViaTransferQty = round3(dstB.receivedViaTransferQty + qty);
        dstB.returnedGoodToMainQty = round3(dstB.returnedGoodToMainQty + qty);
      }
    });

  // 4) Apply Project Material Usages (deducting per drum/serial & store)
  const projectUsageFlag = new Set<string>();
  activeUsages.forEach((u) => {
    const rootProjectId = getRootProjectId(u.parentProjectId || u.projectId);
    if (!focRootProjectIds.has(rootProjectId)) return;
    projectUsageFlag.add(rootProjectId);

    const clientMeta = projectPrimaryClient.get(rootProjectId) || {
      name: 'Client FOC',
      preset: 'CUSTOM' as ClientPresetType,
      isSlt: false,
    };
    const usageStore = normalizeStoreMatch(u.siteId, activeSites, mainSite);

    (u.items || []).forEach((row) => {
      const qty = Number(row.quantity) || 0;
      const waste = Number(row.wastageQuantity) || 0;
      const totalConsumed = round3(qty + waste);
      if (totalConsumed <= 0) return;

      const itemObj = itemById.get(row.itemId);
      const serials = Array.isArray(row.serialNumbers)
        ? row.serialNumbers.map((s) => s.trim().toUpperCase()).filter(Boolean)
        : [];

      if (itemObj?.isSerialized && serials.length > 0) {
        serials.forEach((sn) => {
          const existing =
            Array.from(buckets.values()).find(
              (b) =>
                b.rootProjectId === rootProjectId &&
                b.itemId === row.itemId &&
                b.drumOrSerial === sn
            ) ||
            ensureBucket({
              rootProjectId,
              clientName: clientMeta.name,
              clientPreset: clientMeta.preset,
              isSlt: clientMeta.isSlt,
              itemId: row.itemId,
              drumOrSerial: sn,
              storeId: usageStore.id,
              storeName: usageStore.name,
            });
          existing.usedQty = round3(existing.usedQty + 1);
          if (row.remark?.trim()) existing.remarksList.push(row.remark.trim());
        });
      } else {
        let targetDrum = (row.drumNumber || '').trim().toUpperCase();
        // Find matching bucket at usage store first, else fallback to any store with balance for this project+item+drum
        let matchedBucket = Array.from(buckets.values()).find(
          (b) =>
            b.rootProjectId === rootProjectId &&
            b.itemId === row.itemId &&
            b.storeId === usageStore.id &&
            (targetDrum ? b.drumOrSerial === targetDrum : true)
        );
        if (!matchedBucket && targetDrum) {
          matchedBucket = Array.from(buckets.values()).find(
            (b) =>
              b.rootProjectId === rootProjectId &&
              b.itemId === row.itemId &&
              b.drumOrSerial === targetDrum
          );
        }
        if (!matchedBucket) {
          matchedBucket = Array.from(buckets.values()).find(
            (b) => b.rootProjectId === rootProjectId && b.itemId === row.itemId
          );
        }
        if (!matchedBucket) {
          matchedBucket = ensureBucket({
            rootProjectId,
            clientName: clientMeta.name,
            clientPreset: clientMeta.preset,
            isSlt: clientMeta.isSlt,
            itemId: row.itemId,
            drumOrSerial: targetDrum,
            storeId: usageStore.id,
            storeName: usageStore.name,
          });
        }
        matchedBucket.usedQty = round3(matchedBucket.usedQty + totalConsumed);
        matchedBucket.wastageQty = round3(matchedBucket.wastageQty + waste);
        if (row.remark?.trim()) matchedBucket.remarksList.push(row.remark.trim());
      }
    });
  });

  // 5) Build Full Unfiltered Standard Ledger Rows & Collect Filter Options
  const storeOptionsMap = new Map<string, string>();
  allStoreRows.forEach((s) => storeOptionsMap.set(s.siteId, s.storeLocationName));
  const projectOptionsMap = new Map<string, { id: string; label: string; sltRef: string }>();
  const clientOptionsSet = new Set<string>();
  const pmOptionsSet = new Set<string>();

  const allStandardRows: StandardFocLedgerRow[] = [];
  let projectsWithoutExplicitStageCount = 0;
  let excludedInvoicedProjectsCount = 0;
  const seenStageCheckedProjects = new Set<string>();

  buckets.forEach((b, key) => {
    const proj = projectById.get(b.rootProjectId);
    const item = itemById.get(b.itemId);
    const hasUsed = projectUsageFlag.has(b.rootProjectId) || b.usedQty > 0 || b.dispatchedOutQty > 0;
    const stage = resolveProjectReconciliationStage(proj, hasUsed);
    const stageUpdatedAt = (proj?.stageUpdatedAt || proj?.createdAt || '').trim();
    const stageAgeDays = computeProjectStageAgeDays(proj);
    const isStageOverdue = isProjectStageOverdue4Days(proj, stage);
    const isLocked = Boolean(
      proj?.focReconciliation?.isMaterialLocked ||
        proj?.focReconciliation?.status === 'Reconciliation Submitted - Stage Task Pending' ||
        proj?.focReconciliation?.status === 'Reconciliation Completed'
    );

    if (!seenStageCheckedProjects.has(b.rootProjectId)) {
      seenStageCheckedProjects.add(b.rootProjectId);
      if (b.isSlt && !proj?.reconciliationStage) {
        projectsWithoutExplicitStageCount += 1;
      }
      if (b.isSlt && stage === 'INVOICED_CLOSED') {
        excludedInvoicedProjectsCount += 1;
      }
    }

    const sltRef = (proj?.sltReferenceNo || proj?.referenceNo || proj?.projectId || b.rootProjectId).trim();
    const projectManager = (proj?.clientProjectManager || '').trim();
    const clientItemCode = (item?.clientItemCode || '').trim(); // Strictly blank '' if unmapped!
    const contractorItemCode = (item?.itemCode || '').trim();
    const itemDescription = (item?.itemName || 'Unknown Item').trim();
    const uom = (item?.unit || 'Ea').trim();

    // Net store-level available physical balance for this lot
    const netReceivedAtStore = round3(b.receivedQty + b.receivedViaTransferQty - b.dispatchedOutQty);
    const rawPhysicalBalance = Math.max(0, round3(netReceivedAtStore - b.usedQty));

    // When reconciliation handover locked, OR Step 4 (EXCESS_RETURNED) / Step 5 (INVOICED_CLOSED) completed,
    // source project's active physical FOC balance zeroes out cleanly (removed from Sheet 2 / active Physical Stock).
    const isExcessResolved = stage === 'EXCESS_RETURNED' || stage === 'INVOICED_CLOSED';
    const returnedSnap = proj?.focReconciliation?.returnedItems?.find((r) => r.itemId === b.itemId);
    const resolvedExcessQty = isLocked
      ? round3(returnedSnap?.returnedToClientQty ?? rawPhysicalBalance)
      : isExcessResolved
      ? rawPhysicalBalance
      : 0;
    const physicalBalanceQty = isLocked || isExcessResolved ? 0 : rawPhysicalBalance;
    const excessReturnedQty = round3(b.returnedGoodToMainQty + resolvedExcessQty);

    // Filter out pure zero-activity transfer ghosts
    if (
      b.receivedQty === 0 &&
      b.receivedViaTransferQty === 0 &&
      b.usedQty === 0 &&
      physicalBalanceQty === 0 &&
      excessReturnedQty === 0
    ) {
      return;
    }

    const metaKey = buildStandardFocMetaKey(b.clientName, b.rootProjectId, b.itemId, b.drumOrSerial);
    const savedStdMeta = stdMetaMap[metaKey];
    const clientStatementQty =
      typeof savedStdMeta?.clientStatementQty === 'number' && Number.isFinite(savedStdMeta.clientStatementQty)
        ? savedStdMeta.clientStatementQty
        : null;
    const totalAccountedQty = round3(physicalBalanceQty + b.usedQty);
    const variance =
      clientStatementQty !== null ? round3(clientStatementQty - totalAccountedQty) : null;

    storeOptionsMap.set(b.storeId, b.storeName);
    projectOptionsMap.set(b.rootProjectId, {
      id: b.rootProjectId,
      label: proj ? `${proj.projectName} (${sltRef})` : b.rootProjectId,
      sltRef,
    });
    clientOptionsSet.add(b.clientName);
    if (projectManager) pmOptionsSet.add(projectManager);

    const excessOriginBadge = formatExcessOriginBadge(
      b.transferredFromProjectRef,
      b.clientApprovalRef
    );
    const excessResolutionBadge = formatExcessResolutionBadge(proj);
    const baseRemarks =
      savedStdMeta?.remarks ??
      Array.from(new Set(b.remarksList)).join('; ');

    allStandardRows.push({
      rowKey: key,
      metaKey,
      clientName: b.clientName,
      clientPreset: b.clientPreset,
      isSlt: b.isSlt,
      projectId: b.rootProjectId,
      projectCode: proj?.projectId || b.rootProjectId,
      projectName: proj?.projectName || 'Project',
      sltReference: sltRef,
      projectManager,
      stage,
      stageUpdatedAt,
      stageAgeDays,
      isStageOverdue,
      isLocked,
      storeId: b.storeId,
      storeName: b.storeName,
      itemId: b.itemId,
      contractorItemCode,
      clientItemCode,
      itemDescription,
      uom,
      drumOrSerial: b.drumOrSerial,
      focReceivedQty: round3(b.receivedQty > 0 ? b.receivedQty : b.receivedViaTransferQty),
      issuedConsumedQty: round3(b.usedQty),
      wastageQty: round3(b.wastageQty),
      excessReturnedQty,
      physicalBalanceQty,
      projectPhysicalBalanceQty: 0, // Backfilled below once all lots for each project are collected
      clientStatementQty,
      variance,
      remarks: baseRemarks,
      transferredFromProjectId: b.transferredFromProjectId,
      transferredFromProjectRef: b.transferredFromProjectRef,
      clientApprovalRef: b.clientApprovalRef,
      excessOriginBadge: excessOriginBadge || undefined,
      excessResolutionType: proj?.excessResolutionType,
      excessReturnRefNo: proj?.excessReturnRefNo,
      excessReturnDate: proj?.excessReturnDate,
      excessReassignedToProjectId: proj?.excessReassignedToProjectId,
      excessReassignedToProjectRef: proj?.excessReassignedToProjectRef,
      excessApprovalRefNo: proj?.excessApprovalRefNo,
      excessResolutionBadge: excessResolutionBadge || undefined,
    });
  });

  // Backfill total project-level remaining physical FOC balance onto every row
  const totalPhysByProject = new Map<string, number>();
  allStandardRows.forEach((r) => {
    totalPhysByProject.set(
      r.projectId,
      round3((totalPhysByProject.get(r.projectId) || 0) + r.physicalBalanceQty)
    );
  });
  allStandardRows.forEach((r) => {
    r.projectPhysicalBalanceQty = totalPhysByProject.get(r.projectId) || 0;
  });

  // 6) Apply Multi-Axis Filter Bar consistently across BOTH Standard AND SLT datasets
  const searchLower = filters.search.trim().toLowerCase();
  const matchesFilters = (row: StandardFocLedgerRow, ignoreClientFilter = false): boolean => {
    if (filters.scopeMode === 'store' && filters.storeId && row.storeId !== filters.storeId) {
      return false;
    }
    if (filters.scopeMode === 'project' && filters.projectId && row.projectId !== filters.projectId) {
      return false;
    }
    if (filters.storeId && row.storeId !== filters.storeId) {
      return false;
    }
    if (filters.projectId && row.projectId !== filters.projectId) {
      return false;
    }
    if (!ignoreClientFilter && filters.clientName && row.clientName !== filters.clientName) {
      return false;
    }
    if (filters.projectManager && row.projectManager !== filters.projectManager) {
      return false;
    }
    if (filters.stageFilter === 'active_only' && row.stage === 'INVOICED_CLOSED') {
      return false;
    }
    if (filters.stageFilter === 'overdue_4_days' && !row.isStageOverdue) {
      return false;
    }
    if (
      filters.stageFilter !== 'all_incl_completed' &&
      filters.stageFilter !== 'active_only' &&
      filters.stageFilter !== 'overdue_4_days' &&
      row.stage !== filters.stageFilter
    ) {
      return false;
    }
    if (searchLower) {
      const hay = [
        row.clientItemCode,
        row.contractorItemCode,
        row.itemDescription,
        row.drumOrSerial,
        row.sltReference,
        row.projectName,
        row.storeName,
        row.clientName,
        row.projectManager,
      ]
        .join(' ')
        .toLowerCase();
      if (!hay.includes(searchLower)) return false;
    }
    return true;
  };

  const standardRows = allStandardRows
    .filter((r) => matchesFilters(r, false))
    .sort((a, b) =>
      a.clientName.localeCompare(b.clientName) ||
      a.sltReference.localeCompare(b.sltReference) ||
      a.itemDescription.localeCompare(b.itemDescription) ||
      a.drumOrSerial.localeCompare(b.drumOrSerial)
    );

  const standardTotals = standardRows.reduce(
    (acc, r) => {
      acc.focReceived = round3(acc.focReceived + r.focReceivedQty);
      acc.issuedConsumed = round3(acc.issuedConsumed + r.issuedConsumedQty);
      acc.excessReturned = round3(acc.excessReturned + r.excessReturnedQty);
      acc.physicalBalance = round3(acc.physicalBalance + r.physicalBalanceQty);
      if (r.clientStatementQty !== null) {
        acc.clientStatementTotal = round3(acc.clientStatementTotal + r.clientStatementQty);
      }
      if (r.variance !== null) {
        acc.netVariance = round3(acc.netVariance + r.variance);
      }
      return acc;
    },
    {
      focReceived: 0,
      issuedConsumed: 0,
      excessReturned: 0,
      physicalBalance: 0,
      clientStatementTotal: 0,
      netVariance: 0,
    }
  );

  // 7) Build Strictly SLT-Scoped 5-Sheet Dataset (ignoring non-SLT clients like Dialog/Hutch)
  const sltFilteredRows = allStandardRows.filter(
    (r) => r.isSlt && matchesFilters(r, true)
  );

  // Sheet 1: Store Location Details (filtered by storeId when a store filter is selected)
  const sltStoreRows = filters.storeId
    ? allStoreRows.filter((s) => s.siteId === filters.storeId)
    : allStoreRows;

  // Sheet 2: Physical Stock details (Unissued store stock + project excess balances > 0; excludes EXCESS_RETURNED & INVOICED_CLOSED)
  const sltPhysicalRows: SltPhysicalStockRow[] = sltFilteredRows
    .filter(
      (r) =>
        r.stage !== 'INVOICED_CLOSED' &&
        r.stage !== 'EXCESS_RETURNED' &&
        !r.isLocked &&
        r.physicalBalanceQty > 0
    )
    .map((r) => {
      const originNote = r.excessOriginBadge || '';
      const baseRem = (r.remarks || '').trim();
      let combinedRemarks = baseRem;
      if (originNote && !combinedRemarks.toLowerCase().includes(originNote.toLowerCase())) {
        combinedRemarks = combinedRemarks ? `${originNote} | ${combinedRemarks}` : originNote;
      }
      if (!combinedRemarks && !r.clientItemCode) {
        combinedRemarks = 'OFFLINE';
      }
      return {
        rowKey: `S2::${r.rowKey}`,
        storeId: r.storeId,
        storeLocationName: r.storeName,
        sltItemCode: r.clientItemCode, // Strictly '' when unmapped
        contractorItemCode: r.contractorItemCode,
        itemDescription: r.itemDescription,
        drumOrSerial: r.drumOrSerial,
        quantity: r.physicalBalanceQty,
        uom: r.uom,
        issuedJobReference: r.sltReference,
        sltProjectManager: r.projectManager,
        remarks: combinedRemarks,
        projectId: r.projectId,
        itemId: r.itemId,
        transferredFromProjectRef: r.transferredFromProjectRef,
        clientApprovalRef: r.clientApprovalRef,
        excessOriginBadge: r.excessOriginBadge,
      };
    })
    .sort((a, b) =>
      a.storeLocationName.localeCompare(b.storeLocationName) ||
      a.sltItemCode.localeCompare(b.sltItemCode) ||
      a.itemDescription.localeCompare(b.itemDescription)
    );

  // Sheet 3: WIP-PAT pending (SLT items issued/consumed on WIP_PAT_PENDING projects)
  const sltWipPatRows: SltStageJobRow[] = sltFilteredRows
    .filter((r) => r.stage === 'WIP_PAT_PENDING' && r.issuedConsumedQty > 0)
    .map((r) => ({
      rowKey: `S3::${r.rowKey}`,
      sltReference: r.sltReference,
      sltItemCode: r.clientItemCode,
      contractorItemCode: r.contractorItemCode,
      itemDescription: r.itemDescription,
      drumOrSerial: r.drumOrSerial,
      quantity: r.issuedConsumedQty,
      uom: r.uom,
      sltProjectManager: r.projectManager,
      remarks: r.remarks || (!r.clientItemCode ? 'OFFLINE' : ''),
      projectId: r.projectId,
      itemId: r.itemId,
      storeId: r.storeId,
      storeName: r.storeName,
      stage: r.stage,
      projectPhysicalBalanceQty: r.projectPhysicalBalanceQty,
      excessResolutionType: r.excessResolutionType,
      excessReturnRefNo: r.excessReturnRefNo,
      excessReassignedToProjectRef: r.excessReassignedToProjectRef,
      excessApprovalRefNo: r.excessApprovalRefNo,
      excessResolutionBadge: r.excessResolutionBadge,
    }))
    .sort((a, b) =>
      a.sltReference.localeCompare(b.sltReference) ||
      a.sltItemCode.localeCompare(b.sltItemCode) ||
      a.itemDescription.localeCompare(b.itemDescription)
    );

  // Sheet 4: PAT Completed Inv sub Pending (includes PAT_COMPLETED_INV_PENDING & EXCESS_RETURNED until INVOICED_CLOSED)
  const sltPatCompletedRows: SltStageJobRow[] = sltFilteredRows
    .filter(
      (r) =>
        (r.stage === 'PAT_COMPLETED_INV_PENDING' || r.stage === 'EXCESS_RETURNED') &&
        r.issuedConsumedQty > 0
    )
    .map((r) => ({
      rowKey: `S4::${r.rowKey}`,
      sltReference: r.sltReference,
      sltItemCode: r.clientItemCode,
      contractorItemCode: r.contractorItemCode,
      itemDescription: r.itemDescription,
      drumOrSerial: r.drumOrSerial,
      quantity: r.issuedConsumedQty,
      uom: r.uom,
      sltProjectManager: r.projectManager,
      remarks: r.remarks || (!r.clientItemCode ? 'OFFLINE' : ''),
      projectId: r.projectId,
      itemId: r.itemId,
      storeId: r.storeId,
      storeName: r.storeName,
      stage: r.stage,
      projectPhysicalBalanceQty: r.projectPhysicalBalanceQty,
      excessResolutionType: r.excessResolutionType,
      excessReturnRefNo: r.excessReturnRefNo,
      excessReassignedToProjectRef: r.excessReassignedToProjectRef,
      excessApprovalRefNo: r.excessApprovalRefNo,
      excessResolutionBadge: r.excessResolutionBadge,
    }))
    .sort((a, b) =>
      a.sltReference.localeCompare(b.sltReference) ||
      a.sltItemCode.localeCompare(b.sltItemCode) ||
      a.itemDescription.localeCompare(b.itemDescription)
    );

  // Sheet 5: Summary (grouped by SLT Stores Item Code, or blank + Item Description for OFFLINE items)
  const summaryMap = new Map<
    string,
    {
      metaKey: string;
      sltItemCode: string;
      itemDescription: string;
      isOffline: boolean;
      uom: string;
      physicalStockQty: number;
      wipPatPendingQty: number;
      patCompletedInvPendingQty: number;
    }
  >();

  const touchSummary = (code: string, desc: string, uom: string) => {
    const cleanCode = (code || '').trim();
    const cleanDesc = (desc || '').trim();
    const metaKey = buildSltSummaryMetaKey(cleanCode, cleanDesc);
    const existing = summaryMap.get(metaKey);
    if (existing) return existing;
    const created = {
      metaKey,
      sltItemCode: cleanCode,
      itemDescription: cleanDesc,
      isOffline: !cleanCode,
      uom: uom || 'Ea',
      physicalStockQty: 0,
      wipPatPendingQty: 0,
      patCompletedInvPendingQty: 0,
    };
    summaryMap.set(metaKey, created);
    return created;
  };

  sltPhysicalRows.forEach((r) => {
    const entry = touchSummary(r.sltItemCode, r.itemDescription, r.uom);
    entry.physicalStockQty = round3(entry.physicalStockQty + r.quantity);
  });
  sltWipPatRows.forEach((r) => {
    const entry = touchSummary(r.sltItemCode, r.itemDescription, r.uom);
    entry.wipPatPendingQty = round3(entry.wipPatPendingQty + r.quantity);
  });
  sltPatCompletedRows.forEach((r) => {
    const entry = touchSummary(r.sltItemCode, r.itemDescription, r.uom);
    entry.patCompletedInvPendingQty = round3(entry.patCompletedInvPendingQty + r.quantity);
  });

  const sltSummaryRows: SltSummaryRow[] = Array.from(summaryMap.values())
    .map((entry) => {
      const savedMeta = sltMetaMap[entry.metaKey];
      const sltSystemQty = round3(savedMeta?.sltSystemQty ?? 0);
      const totalContractorInventoryQty = round3(
        entry.physicalStockQty + entry.wipPatPendingQty + entry.patCompletedInvPendingQty
      );
      const deviation = round3(sltSystemQty - totalContractorInventoryQty);
      const defaultRemarks = entry.isOffline ? 'OFFLINE' : '';
      return {
        ...entry,
        sltSystemQty,
        totalContractorInventoryQty,
        deviation,
        remarks: savedMeta?.remarks !== undefined ? savedMeta.remarks : defaultRemarks,
      };
    })
    .sort((a, b) => {
      if (a.isOffline !== b.isOffline) return a.isOffline ? 1 : -1;
      return (
        a.sltItemCode.localeCompare(b.sltItemCode) ||
        a.itemDescription.localeCompare(b.itemDescription)
      );
    });

  const sltSummaryTotals = sltSummaryRows.reduce(
    (acc, r) => {
      acc.sltSystemQty = round3(acc.sltSystemQty + r.sltSystemQty);
      acc.physicalStockQty = round3(acc.physicalStockQty + r.physicalStockQty);
      acc.wipPatPendingQty = round3(acc.wipPatPendingQty + r.wipPatPendingQty);
      acc.patCompletedInvPendingQty = round3(
        acc.patCompletedInvPendingQty + r.patCompletedInvPendingQty
      );
      acc.totalContractorInventoryQty = round3(
        acc.totalContractorInventoryQty + r.totalContractorInventoryQty
      );
      acc.deviation = round3(acc.deviation + r.deviation);
      return acc;
    },
    {
      sltSystemQty: 0,
      physicalStockQty: 0,
      wipPatPendingQty: 0,
      patCompletedInvPendingQty: 0,
      totalContractorInventoryQty: 0,
      deviation: 0,
    }
  );

  // Readiness Checklist
  const missingCoordinatorFields: string[] = [];
  if (!(config.mainCoordinatorName || '').trim()) missingCoordinatorFields.push('Main Coordinator Name');
  if (!(config.mainCoordinatorContact || config.phone || '').trim()) {
    missingCoordinatorFields.push('Main Coordinator Contact');
  }
  if (!(config.mainCoordinatorEmail || config.email || '').trim()) {
    missingCoordinatorFields.push('Main Coordinator Email');
  }
  const storesMissingGps = sltStoreRows.filter((s) => !s.hasGps);
  const unmappedOfflineItemsCount = sltSummaryRows.filter((r) => r.isOffline).length;

  const readiness: FocReconciliationReadiness = {
    missingCoordinatorFields,
    storesMissingGps,
    unmappedOfflineItemsCount,
    projectsWithoutExplicitStageCount,
    excludedInvoicedProjectsCount,
    isFullyReady:
      missingCoordinatorFields.length === 0 &&
      storesMissingGps.length === 0 &&
      unmappedOfflineItemsCount === 0 &&
      projectsWithoutExplicitStageCount === 0,
  };

  // Build project-level stage summaries for Overdue 4+ Days Reminders and Pre-Export Stage Review Gate
  const summarizeProjects = (rowsToSummarize: StandardFocLedgerRow[]): FocStageProjectSummary[] => {
    const byProj = new Map<string, FocStageProjectSummary>();
    rowsToSummarize.forEach((r) => {
      const existing = byProj.get(r.projectId);
      if (existing) {
        existing.itemLotsCount += 1;
        existing.totalReceivedQty = round3(existing.totalReceivedQty + r.focReceivedQty);
        existing.totalConsumedQty = round3(existing.totalConsumedQty + r.issuedConsumedQty);
        existing.totalPhysicalBalQty = round3(existing.totalPhysicalBalQty + r.physicalBalanceQty);
        return;
      }
      byProj.set(r.projectId, {
        projectId: r.projectId,
        projectCode: r.projectCode,
        projectName: r.projectName,
        sltReference: r.sltReference,
        clientName: r.clientName,
        isSlt: r.isSlt,
        projectManager: r.projectManager,
        stage: r.stage,
        stageUpdatedAt: r.stageUpdatedAt,
        stageAgeDays: r.stageAgeDays,
        isStageOverdue: r.isStageOverdue,
        isLocked: r.isLocked,
        itemLotsCount: 1,
        totalReceivedQty: r.focReceivedQty,
        totalConsumedQty: r.issuedConsumedQty,
        totalPhysicalBalQty: r.physicalBalanceQty,
        excessResolutionType: r.excessResolutionType,
        excessReturnRefNo: r.excessReturnRefNo,
        excessReturnDate: r.excessReturnDate,
        excessReassignedToProjectId: r.excessReassignedToProjectId,
        excessReassignedToProjectRef: r.excessReassignedToProjectRef,
        excessApprovalRefNo: r.excessApprovalRefNo,
        excessResolutionBadge: r.excessResolutionBadge,
      });
    });
    return Array.from(byProj.values());
  };

  const overdueProjects = summarizeProjects(allStandardRows)
    .filter((p) => p.isStageOverdue)
    .sort((a, b) => b.stageAgeDays - a.stageAgeDays || a.sltReference.localeCompare(b.sltReference));

  const stageSortRank = (stage: ProjectReconciliationStage): number => {
    if (stage === 'WIP_PAT_PENDING') return 0;
    if (stage === 'PAT_COMPLETED_INV_PENDING') return 1;
    if (stage === 'EXCESS_RETURNED') return 2;
    return 3;
  };

  const activeExportReviewProjects = summarizeProjects(sltFilteredRows)
    .filter(
      (p) =>
        p.stage === 'WIP_PAT_PENDING' ||
        p.stage === 'PAT_COMPLETED_INV_PENDING' ||
        p.stage === 'EXCESS_RETURNED'
    )
    .sort(
      (a, b) =>
        stageSortRank(a.stage) - stageSortRank(b.stage) ||
        b.stageAgeDays - a.stageAgeDays ||
        a.sltReference.localeCompare(b.sltReference)
    );

  return {
    standardRows,
    standardTotals,
    sltStoreRows,
    sltPhysicalRows,
    sltWipPatRows,
    sltPatCompletedRows,
    sltSummaryRows,
    sltSummaryTotals,
    overdueProjects,
    activeExportReviewProjects,
    readiness,
    filterOptions: {
      stores: Array.from(storeOptionsMap.entries())
        .map(([id, name]) => ({ id, name }))
        .sort((a, b) => a.name.localeCompare(b.name)),
      projects: Array.from(projectOptionsMap.values()).sort((a, b) =>
        a.label.localeCompare(b.label)
      ),
      clients: Array.from(clientOptionsSet).sort((a, b) => a.localeCompare(b)),
      projectManagers: Array.from(pmOptionsSet).sort((a, b) => a.localeCompare(b)),
    },
  };
}

/**
 * Computes exact remaining positive physical FOC stock lots for a single project family
 * (preserving exact storeId, itemId, drumNumber / serialNumber, and quantity).
 * Used identically by the Two-Option Excess Resolution Modal preview and StockContext's Option B re-assignment.
 */
export function computeProjectRemainingPhysicalFocLots(params: {
  projectId: string;
  config: SystemConfig;
  sites: Site[];
  items: Item[];
  projects: Project[];
  clients: Client[];
  clientFreeIssues: ClientFreeIssueEntry[];
  stockRequests: StockTransferRequest[];
  projectUsages: ProjectMaterialUsage[];
  branchReturns: BranchReturn[];
}): {
  rootProject?: Project;
  clientName: string;
  clientPreset: ClientPresetType;
  isSlt: boolean;
  lots: ProjectRemainingPhysicalLot[];
  totalPhysicalBalance: number;
} {
  const {
    projectId,
    config,
    sites,
    items,
    projects,
    clients,
    clientFreeIssues,
    stockRequests,
    projectUsages,
    branchReturns,
  } = params;

  const projectById = new Map<string, Project>(projects.map((p) => [p.id, p]));
  const directProj = projectById.get(projectId);
  const rootProjectId =
    directProj?.parentProjectId && projectById.has(directProj.parentProjectId)
      ? directProj.parentProjectId
      : projectId;
  const rootProject = projectById.get(rootProjectId);

  const itemById = new Map<string, Item>(items.map((i) => [i.id, i]));
  const dataset = buildFocReconciliationDataset({
    config,
    sites,
    items,
    projects,
    clients,
    clientFreeIssues,
    stockRequests,
    projectUsages,
    branchReturns,
    filters: {
      scopeMode: 'project',
      storeId: '',
      projectId: rootProjectId,
      clientName: '',
      projectManager: '',
      stageFilter: 'all_incl_completed',
      search: '',
    },
  });

  const matchingRows = dataset.standardRows.filter((r) => r.projectId === rootProjectId);
  const primaryRow = matchingRows[0];
  const clientName = primaryRow?.clientName || rootProject?.customerName || 'Client FOC';
  const clientPreset = primaryRow?.clientPreset || detectClientPresetFromName(clientName);
  const isSlt = primaryRow ? primaryRow.isSlt : isSltClientSelection(clientName, clientPreset, clients);

  const lots: ProjectRemainingPhysicalLot[] = matchingRows
    .filter((r) => r.physicalBalanceQty > 0)
    .map((r) => {
      const itemObj = itemById.get(r.itemId);
      return {
        rootProjectId,
        clientName: r.clientName,
        clientPreset: r.clientPreset,
        isSlt: r.isSlt,
        storeId: r.storeId,
        storeName: r.storeName,
        itemId: r.itemId,
        contractorItemCode: r.contractorItemCode,
        clientItemCode: r.clientItemCode,
        itemDescription: r.itemDescription,
        uom: r.uom,
        isSerialized: Boolean(itemObj?.isSerialized),
        drumOrSerial: r.drumOrSerial,
        quantity: r.physicalBalanceQty,
      };
    })
    .sort(
      (a, b) =>
        a.storeName.localeCompare(b.storeName) ||
        a.itemDescription.localeCompare(b.itemDescription) ||
        a.drumOrSerial.localeCompare(b.drumOrSerial)
    );

  const totalPhysicalBalance = round3(lots.reduce((sum, l) => sum + l.quantity, 0));

  return {
    rootProject,
    clientName,
    clientPreset,
    isSlt,
    lots,
    totalPhysicalBalance,
  };
}
