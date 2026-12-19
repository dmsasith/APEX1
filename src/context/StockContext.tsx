import React, { createContext, useContext, useState, useEffect, useMemo, useCallback, useRef, ReactNode } from 'react';
import {
  SystemConfig,
  SltItemReconciliationMeta,
  StandardFocReconciliationMeta,
  Site,
  User,
  UserRole,
  Item,
  Team,
  MainStockEntry,
  StockTransferRequest,
  RequestItemRow,
  TeamIssue,
  TeamReturn,
  AuditLogEntry,
  TeamInHandSummary,
  TeamInHandBalanceItem,
  RecycleEntityType,
  RecycleBinItem,
  ExcelItemRow,
  ImportResult,
  Project,
  ProjectFocReconciliationRecord,
  ProjectFocReconciliationStatus,
  ProjectFocReturnedItem,
  PROJECT_APPROVAL_STAGES,
  ProjectMaterialUsage,
  ProjectUsageItemRow,
  BranchReturn,
  DamagedStockRestoration,
  ServiceRepairRecord,
  ServiceRepairLocationType,
  ServiceRepairApprovedDestination,
  PendingRepairQueueEntry,
  SerializedUnit,
  SerializedUnitLocationType,
  SerializedUnitStatus,
  SerializedAssetUnit,
  StockBackup,
  FlushMeta,
  RestoreMeta,
  LetterheadTemplate,
  DigitalSignature,
  Supplier,
  PurchaseOrder,
  PurchaseOrderStatus,
  GoodsReceiptRecord,
  SupplierReturn,
  SupplierReturnItem,
  SupplierReturnStatus,
  SettlementType,
  Tenant,
  TenantPlan,
  TenantSubscription,
  TenantRegistrationForm,
  IndustryType,
  PlatformPricingConfig,
  DEFAULT_PLATFORM_PRICING,
  computePlatformPricingMetrics,
  normalizeLandingVideos,
  normalizeTutorialVideos,
  ProjectType,
  ProjectTypeTemplateItem,
  CrossProjectOverrideRequest,
  ClientFreeIssueEntry,
  ClientFreeIssueItemRow,
  Client,
  ExcessResolutionType,
  AuditAction,
  DocumentFormatGroupId,
  SectionFormatConfig,
  isSuperAdmin,
  isCentralOrAllSiteAdmin,
  isBranchAdmin,
  isReadOnlyViewer,
  normalizeRole,
  isUserAllSites,
  getUserAssignedSiteIds,
  userHasSiteAccess,
  isUserAssignedToSite,
  isSubSite,
  isRegionalSiteBranch,
  getParentSite,
  canUserApproveStockRequest,
  RequestPriority,
  TeamSiteAssignmentHistoryRecord,
  TeamSiteStockBreakdown,
  ReturnCondition,
  getSubscriptionStatusSummary,
  getTenantBranchQuotaSummary,
  formatActorDisplayName,
  isGenericSuperAdminName,
  stripSuperAdminSuffix,
  doesAdminFirstNameMatch,
  isTelecomNewConnectionSection,
  isPlaceholderSupervisorName,
  generateUniqueUsernameFromName,
} from '../types';
import { DEFAULT_SECTION_FORMATS, deriveCompanyMonogram } from '../utils/formatAnalyzerUtils';
import {
  IndustryProfile,
  getIndustryProfile,
  resolveTenantIndustry,
  validateIndustrySelection,
} from '../config/industryProfiles';
import { generateUniqueBarcode, matchItemByScannedCode } from '../utils/barcodeUtils';
import { defaultIsSerializedForCategory, isSerializedAssetItem } from '../utils/itemTypeUtils';
import { roundCurrency, assertValidUnitQuantity } from '../utils/quantityUnitUtils';
import {
  formatIsoToCountryYyyyMmDd,
  getDefaultCurrencyForCountry,
  resolveTimestampForDateInput,
  setActiveWorkspaceCountry,
  setActiveWorkspaceLocale,
} from '../utils/countryTimezoneUtils';
import {
  canUserTransferTeamAtCurrentSite,
  extractBaseTeamName,
  formatPermanentTransferredTeamName,
  getTeamInitialBaseSite,
} from '../utils/teamAssignmentUtils';
import {
  computeNextSiteSupervisorHistory,
  computeNextUserSiteAssignmentHistory,
} from '../utils/userAssignmentUtils';
import {
  hashPasswordForStorage,
  verifyStoredPassword,
  isHashedPassword,
  isStrongPbkdf2Hash,
  verifyMasterAdminPasscode,
  issueWorkspaceSessionToken,
  registerTenantWithServer,
  getApiSessionToken,
  clearApiSessionToken,
} from '../utils/securityUtils';
import { normalizeR2AssetUrlsDeep, R2_ASSET_BEARING_KEYS } from '../utils/r2AssetUrl';
import {
  INITIAL_CONFIG,
  INITIAL_SITES,
  INITIAL_USERS,
  INITIAL_ITEMS,
  INITIAL_TEAMS,
  INITIAL_MAIN_STOCK_ENTRIES,
  INITIAL_STOCK_REQUESTS,
  INITIAL_TEAM_ISSUES,
  INITIAL_TEAM_RETURNS,
  INITIAL_AUDIT_LOGS,
  INITIAL_PROJECTS,
  INITIAL_PROJECT_TYPES,
  INITIAL_PROJECT_USAGES,
  INITIAL_BRANCH_RETURNS,
  INITIAL_BACKUPS,
  DEFAULT_LETTERHEAD_TEMPLATES,
  DEFAULT_DIGITAL_SIGNATURES,
  INITIAL_SUPPLIERS,
  INITIAL_PURCHASE_ORDERS,
  INITIAL_SUPPLIER_RETURNS,
  INITIAL_CLIENT_FREE_ISSUES,
  INITIAL_CLIENTS,
  DEFAULT_TENANT,
  INITIAL_TENANTS,
} from '../data/initialData';
import {
  resolveTenantCountry,
  isSriLankaWorkspace,
  isSltAnnex1TabEnabled,
  canAutoPromoteFocStage,
  computeProjectRemainingPhysicalFocLots,
} from '../utils/focReconciliationUtils';
import {
  subscribeToFirebaseTenants,
  writeTenantsToFirebase,
  fetchTenantsFromFirebase,
  subscribeToFirebaseDeletedTenants,
  fetchDeletedTenantsFromFirebase,
  deleteTenantInFirebase,
  subscribeToFirebasePlatformPricing,
  writePlatformPricingToFirebase,
  fetchPlatformPricingFromFirebase,
  subscribeToFirebaseTenantData,
  writeTenantDataToFirebase,
  enqueueAtomicTenantWrite,
  fetchTenantDataFromFirebase,
  hasUnconfirmedFirebaseWrite,
  isFirebaseWritePendingOrInFlight,
  subscribeToFirebaseConnection,
  reconnectFirebaseRealtime,
  flushPendingFirebaseWrites,
  clearPendingFirebaseWrites,
  writeItemsToFirebase,
  writeMainStockEntriesToFirebase,
  writeSitesToFirebase,
  writeTeamsToFirebase,
  writeUsersToFirebase,
  writeTeamIssuesToFirebase,
  writeTeamReturnsToFirebase,
  writeProjectsToFirebase,
  writeProjectUsagesToFirebase,
  writeBranchReturnsToFirebase,
  writeBackupsToFirebase,
  writeAuditLogsToFirebase,
  writeConfigToFirebase,
  writeLetterheadTemplatesToFirebase,
  writeDigitalSignaturesToFirebase,
  writeSuppliersToFirebase,
  writePurchaseOrdersToFirebase,
  writeSupplierReturnsToFirebase,
  clearAllFirebaseData,
  atomicFlushWorkspaceInFirebase,
  atomicRestoreWorkspaceInFirebase,
  clearFlushMetaInFirebase,
  saveSingleBackupToFirebase,
  deleteSingleBackupFromFirebase,
  fetchTenantBackupsFromFirebase,
  sortAndDedupeBackups,
  firebaseConfig,
  firebaseAuth,
  isMasterOwnerFirebaseSession,
  onFirebaseAuthStateChanged,
  checkRealFirebaseEmailVerified,
  applyEmailVerificationCodeFromUrl,
  sendRealFirebasePasswordResetEmail,
  confirmFirebasePasswordReset,
  getCurrentFirebaseIdToken,
  signOutFirebaseAuth,
  OFFICIAL_SUPPORT_EMAIL,
  OFFICIAL_SYSTEM_URL,
} from '../firebase';
import { deleteImageAssetFromR2 } from '../utils/r2AssetUploader';

const collectTemplateR2Urls = (tpl?: LetterheadTemplate): string[] => {
  if (!tpl) return [];
  const urls: string[] = [];
  if (tpl.logoImage) urls.push(tpl.logoImage);
  if (tpl.sectionFormats) {
    Object.values(tpl.sectionFormats).forEach((fmt) => {
      if (fmt?.uploadedFileDataUrl) urls.push(fmt.uploadedFileDataUrl);
      if (fmt?.uploadedHeaderBannerDataUrl) urls.push(fmt.uploadedHeaderBannerDataUrl);
    });
  }
  return urls;
};

const cleanupUnusedR2Urls = (
  candidates: Array<string | undefined | null>,
  remainingRefs: Set<string>,
  tenantId?: string
): void => {
  const seen = new Set<string>();
  for (const raw of candidates) {
    const url = typeof raw === 'string' ? raw.trim() : '';
    if (!url || seen.has(url) || remainingRefs.has(url)) continue;
    seen.add(url);
    void deleteImageAssetFromR2(url, tenantId);
  }
};

export const STORAGE_KEY_PREFIX = 'apex_stock_site_v1_';

interface StockContextType {
  config: SystemConfig;
  updateConfig: (newConfig: Partial<SystemConfig>) => void;
  resetAllData: () => void;
  clearAllDemoData: () => void;
  restoreDemoData: () => void;
  
  // Active User / Session Simulation & Authentication
  authUser: User;
  currentUser: User;
  viewAsUser: User | null;
  superAdminOperatorName: string;
  setSuperAdminOperatorName: (name: string, syncToUserProfile?: boolean) => void;
  actorDisplayName: string;
  superAdminDisplayLabel: string;
  needsSuperAdminIdentity: boolean;
  setCurrentUser: (user: User) => void;
  setViewAsUser: (user: User | null) => void;
  exitViewAsMode: () => void;
  isAuthenticated: boolean;
  getWorkspaceLoginUrl: (slugOrTenantId?: string) => string;
  login: (
    usernameOrUser: string | User,
    password?: string,
    workspaceSlugOrId?: string,
    superAdminActorName?: string
  ) => Promise<{
    success: boolean;
    message: string;
    collisionCompanies?: { id: string; name: string; slug: string }[];
    requiresSuperAdminIdentity?: boolean;
    superAdminVerificationMode?: 'verify-first-name' | 'register-initial-name';
    suggestedAdminName?: string;
    matchedAdminAccountLabel?: string;
    matchedWorkspaceName?: string;
  }>;
  requestTenantPasswordReset: (
    email: string,
    workspaceSlugOrId?: string
  ) => Promise<{
    success: boolean;
    message: string;
    resolvedWorkspaceSlug?: string;
    resolvedCompanyName?: string;
    collisionCompanies?: { id: string; name: string; slug: string }[];
  }>;
  completeTenantPasswordReset: (
    oobCode: string,
    newPassword: string,
    workspaceSlugOrId?: string
  ) => Promise<{
    success: boolean;
    message: string;
    email?: string;
    workspaceSlug?: string;
  }>;
  logout: () => void;
  verifyAdminActionPassword: (
    adminPassword: string
  ) => Promise<{ valid: boolean; message?: string }>;
  activeSite: Site | null; // null if Main or All Sites

  // Entities (All and Active)
  sites: Site[];
  activeSites: Site[];
  users: User[];
  activeUsers: User[];
  items: Item[];
  activeItems: Item[];
  teams: Team[];
  activeTeams: Team[];
  projects: Project[];
  activeProjects: Project[];
  projectTypes: ProjectType[];
  activeProjectTypes: ProjectType[];
  mainStockEntries: MainStockEntry[];
  stockRequests: StockTransferRequest[];
  teamIssues: TeamIssue[];
  teamReturns: TeamReturn[];
  projectUsages: ProjectMaterialUsage[];
  branchReturns: BranchReturn[];
  damagedRestorations: DamagedStockRestoration[];
  serviceRepairs: ServiceRepairRecord[];
  activeServiceRepairs: ServiceRepairRecord[];
  serializedUnits: SerializedUnit[];
  activeSerializedUnits: SerializedUnit[];
  serializedAssets: SerializedUnit[];
  activeSerializedAssets: SerializedUnit[];
  isSerialNumberDuplicate: (
    serialNumber: string,
    excludeUnitId?: string
  ) => { isDuplicate: boolean; existingUnit?: SerializedUnit };
  generateNextAutoSerials: (
    item: Pick<Item, 'itemCode' | 'itemName' | 'category'>,
    count: number,
    extraReservedSerials?: string[]
  ) => string[];
  getSerializedUnitsForItem: (itemId: string) => SerializedUnit[];
  getSerializedUnitsAtLocation: (
    itemId: string,
    locationType: SerializedUnitLocationType,
    locationId: string,
    options?: {
      includeInRepair?: boolean;
      includeNeedsRepair?: boolean;
      includeScrapped?: boolean;
      excludeInTransit?: boolean;
    }
  ) => SerializedUnit[];
  registerSerializedUnit: (input: {
    itemId: string;
    serialNumber: string;
    grnRef?: string;
    poRef?: string;
    locationType?: SerializedUnitLocationType;
    locationId?: string;
    locationName?: string;
    unitCost?: number;
    notes?: string;
    supplier?: string;
    logMainStockEntry?: boolean;
  }) => SerializedUnit;
  backups: StockBackup[];
  auditLogs: AuditLogEntry[];
  suppliers: Supplier[];
  activeSuppliers: Supplier[];
  clients: Client[];
  activeClients: Client[];
  purchaseOrders: PurchaseOrder[];
  activePurchaseOrders: PurchaseOrder[];
  supplierReturns: SupplierReturn[];
  activeSupplierReturns: SupplierReturn[];

  // Supplier Management (CRUD)
  addSupplier: (supplier: Omit<Supplier, 'id' | 'createdAt' | 'isDeleted' | 'deletedAt' | 'deletedBy'>) => Supplier;
  updateSupplier: (id: string, updates: Partial<Supplier>) => void;
  deleteSupplier: (id: string) => void;

  // Client / Principal Management (Master Directory CRUD)
  addClient: (client: Omit<Client, 'id' | 'clientCode' | 'createdAt' | 'isDeleted' | 'deletedAt' | 'deletedBy'> & { clientCode?: string }) => Client;
  updateClient: (id: string, updates: Partial<Client>) => void;
  deleteClient: (id: string) => void;

  // Purchase Orders & Material Requests for Main Stock
  addPurchaseOrder: (po: Omit<PurchaseOrder, 'id' | 'createdAt' | 'isDeleted' | 'deletedAt' | 'deletedBy'>) => PurchaseOrder;
  updatePurchaseOrder: (id: string, updates: Partial<PurchaseOrder>) => void;
  receivePurchaseOrderToMainStock: (
    poId: string,
    batchReceipt?: {
      receivedBy?: string;
      deliveryNoteNo?: string;
      notes?: string;
      receiptDate?: string;
      items?: Array<{ itemId: string; quantityToReceive: number }>;
      serializedUnits?: Record<string, string[]>;
    }
  ) => { success: boolean; message: string; count: number; isPartial?: boolean; newStatus?: PurchaseOrderStatus };
  closePurchaseOrderRemainder: (poId: string, reason?: string) => { success: boolean; message: string };

  // Supplier Return & Debit Note Management (RTV)
  addSupplierReturn: (rtv: Omit<SupplierReturn, 'id' | 'createdAt' | 'isDeleted' | 'deletedAt' | 'deletedBy'>) => SupplierReturn;
  updateSupplierReturn: (id: string, updates: Partial<SupplierReturn>) => void;
  dispatchSupplierReturn: (
    id: string,
    dispatchDetails: {
      dispatchedBy?: string;
      gatePassNo?: string;
      transporterName?: string;
      vehicleNo?: string;
      driverContact?: string;
      notes?: string;
    }
  ) => { success: boolean; message: string };
  settleSupplierReturn: (
    id: string,
    settlementDetails: {
      settledBy?: string;
      settlementRef: string;
      settlementType: SettlementType;
      settlementNotes?: string;
      replacementSerialNumbers?: Record<string, string[]>;
    }
  ) => { success: boolean; message: string };

  // Master Registrations
  addSite: (
    site: Omit<Site, 'id' | 'createdAt' | 'isDeleted' | 'deletedAt' | 'deletedBy'>,
    assignedUserIds?: string[]
  ) => Site;
  addUser: (user: Omit<User, 'id' | 'createdAt' | 'isDeleted' | 'deletedAt' | 'deletedBy'>) => User;
  addItem: (
    item: Omit<Item, 'id' | 'createdAt' | 'isDeleted' | 'deletedAt' | 'deletedBy'>,
    initialReceivedQty?: number
  ) => Item;
  addTeam: (team: Omit<Team, 'id' | 'createdAt' | 'isDeleted' | 'deletedAt' | 'deletedBy'>) => Team;
  addProject: (project: Omit<Project, 'id' | 'createdAt' | 'isDeleted' | 'deletedAt' | 'deletedBy'>) => Project;
  bulkImportItems: (rows: ExcelItemRow[], mode: 'sync' | 'append' | 'replace') => ImportResult;
  findItemByBarcode: (scannedCode: string) => Item | undefined;
  autoGenerateMissingBarcodes: () => { updatedCount: number };
  bulkImportProjects: (rows: Array<Omit<Project, 'id' | 'createdAt' | 'isDeleted' | 'deletedAt' | 'deletedBy'>>) => { added: number; updated: number };

  // Master Updates (CRUD - Edit)
  updateSite: (id: string, updates: Partial<Site>, assignedUserIds?: string[], effectiveDateIso?: string) => void;
  updateUser: (id: string, updates: Partial<User>, effectiveDateIso?: string) => void;
  updateItem: (id: string, updates: Partial<Item>) => void;
  updateTeam: (id: string, updates: Partial<Team>) => void;
  transferTeamToSite: (
    teamId: string,
    targetSiteId: string,
    notes?: string
  ) => {
    success: boolean;
    message: string;
    pendingStockUnitsOnPrevSite: number;
    assignmentStatus: 'Temporary' | 'Permanent';
  };
  returnTeamToInitialSite: (
    teamId: string,
    notes?: string,
    forceImmediatePermanent?: boolean
  ) => {
    success: boolean;
    message: string;
    pendingStockUnitsOnVisitingSites: number;
    assignmentStatus: 'Temporary' | 'Permanent';
    initialSiteId: string;
    initialSiteName: string;
  };
  promoteTeamAssignmentToPermanent: (
    teamId: string,
    forceOverride?: boolean
  ) => {
    success: boolean;
    message: string;
  };
  getTeamSiteInHandStock: (teamId: string, siteId?: string) => TeamInHandSummary;
  updateProject: (id: string, updates: Partial<Project>) => void;

  // Soft Delete (Move to Recycle Bin)
  softDeleteItem: (id: string) => void;
  softDeleteSite: (id: string) => void;
  softDeleteUser: (id: string) => void;
  softDeleteTeam: (id: string) => void;
  softDeleteProject: (id: string) => void;

  // Bulk Soft Delete
  bulkSoftDeleteItems: (ids: string[]) => void;
  bulkSoftDeleteSites: (ids: string[]) => void;
  bulkSoftDeleteUsers: (ids: string[]) => void;
  bulkSoftDeleteTeams: (ids: string[]) => void;

  // Recycle Bin & Data Restoration
  recycleBinItems: RecycleBinItem[];
  recycleBinCount: number;
  restoreItem: (id: string) => void;
  restoreSite: (id: string) => void;
  restoreUser: (id: string) => void;
  restoreTeam: (id: string) => void;
  restoreProject: (id: string) => void;
  bulkRestore: (records: Array<{ id: string; type: RecycleEntityType }>) => void;

  // Permanent Delete
  permanentlyDeleteItem: (id: string) => void;
  permanentlyDeleteSite: (id: string) => void;
  permanentlyDeleteUser: (id: string) => void;
  permanentlyDeleteTeam: (id: string) => void;
  permanentlyDeleteProject: (id: string) => void;
  bulkPermanentlyDelete: (records: Array<{ id: string; type: RecycleEntityType }>) => void;
  emptyRecycleBin: () => void;

  // Main Stock
  addMainStockEntry: (entry: Omit<MainStockEntry, 'id' | 'timestamp' | 'receivedBy'>) => MainStockEntry;

  // Operational Workflows
  createStockRequest: (
    data: Omit<StockTransferRequest, 'id' | 'requestNoteNumber' | 'status' | 'requestedDate' | 'requestedBy'>
  ) => StockTransferRequest;
  issueStockToSubSite: (data: {
    sourceSiteId: string;
    subSiteId: string;
    items: Array<{ itemId: string; quantity: number; serialNumbers?: string[] }>;
    purpose?: string;
    priority?: RequestPriority;
    autoAccept?: boolean;
    requestCategory?: 'normal' | 'foc';
    focProjectId?: string;
    focProjectCode?: string;
    focProjectName?: string;
    focClientName?: string;
  }) => StockTransferRequest;
  approveStockRequest: (
    requestId: string,
    approvedItems: Array<{ itemId: string; approvedQty: number; willNotIssue?: boolean; serialNumbers?: string[] }>,
    approvalNotes?: string
  ) => void;
  getRequestSourceAvailableStock: (req: StockTransferRequest, itemId: string) => number;
  getPendingReservedStock: (
    itemId: string,
    options?: {
      sourceSiteId?: string;
      focProjectId?: string;
      requestCategory?: 'normal' | 'foc';
      excludeRequestId?: string;
    }
  ) => {
    physicalAvailable: number;
    pendingReserved: number;
    freeAvailable: number;
    pendingRequestCount: number;
  };
  rejectStockRequest: (requestId: string, notes?: string) => void;
  removeStockRequestItem: (requestId: string, itemId: string) => void;
  acceptStockRequest: (
    requestId: string,
    receivedItems: Array<{ itemId: string; receivedQty: number; receivedSerialNumbers?: string[] }>,
    acceptanceNotes?: string
  ) => void;
  resolveTransferDiscrepancy: (
    requestId: string,
    resolution: 'Confirmed Return to Stock' | 'Written Off as Transit Loss/Damage',
    notes?: string
  ) => { success: boolean; message: string };

  // Dispatch & Returns
  issueStockToTeam: (
    data: Omit<TeamIssue, 'id' | 'issueNoteNumber' | 'issueDate' | 'issuedBy'>
  ) => TeamIssue;
  returnStockFromTeam: (
    data: Omit<TeamReturn, 'id' | 'returnVoucherNumber' | 'returnDate' | 'returnedBy'>
  ) => TeamReturn;
  returnMultipleStockFromTeam: (data: {
    siteId: string;
    teamId: string;
    returnedBy?: string;
    reason: string;
    items: Array<{ itemId: string; quantity: number; condition: ReturnCondition; serialNumbers?: string[] }>;
  }) => TeamReturn[];

  // Project Types / Sections & Templates
  addProjectType: (data: Omit<ProjectType, 'id' | 'createdAt' | 'isDeleted'>) => ProjectType;
  updateProjectType: (id: string, updates: Partial<ProjectType>) => void;
  deleteProjectType: (id: string) => void;
  saveProjectTypeTemplate: (projectTypeId: string, templateItems: ProjectTypeTemplateItem[]) => void;

  // Audit Logging
  addAuditLog: (
    action: AuditAction,
    referenceNo: string,
    siteName: string,
    details: string,
    itemCode?: string,
    quantityChanged?: number
  ) => void;

  // Project Material Usages
  logProjectMaterialUsage: (
    data: Omit<ProjectMaterialUsage, 'id' | 'usageVoucherNumber' | 'loggedBy'>
  ) => ProjectMaterialUsage;
  updateProjectUsage: (
    id: string,
    updates: Partial<ProjectMaterialUsage>,
    editReason?: string
  ) => void;

  // Cross Project Override Requests
  crossProjectRequests: CrossProjectOverrideRequest[];
  createCrossProjectOverrideRequest: (
    data: Omit<CrossProjectOverrideRequest, 'id' | 'requestNumber' | 'status' | 'requestedDate' | 'requestedBy'>
  ) => CrossProjectOverrideRequest;
  acceptCrossProjectOverrideRequest: (requestId: string, adminNotes?: string) => void;
  rejectCrossProjectOverrideRequest: (requestId: string, adminNotes?: string) => void;

  // Client Free-Issue Stock (Client / Principal Project Materials)
  clientFreeIssues: ClientFreeIssueEntry[];
  addClientFreeIssue: (
    data: Omit<ClientFreeIssueEntry, 'id' | 'voucherNumber' | 'createdAt' | 'isDeleted'>
  ) => ClientFreeIssueEntry;
  updateClientFreeIssue: (id: string, updates: Partial<ClientFreeIssueEntry>) => void;
  getClientFreeStockBalance: (projectId: string, itemId: string) => {
    totalReceived: number;
    hqDirectReceived?: number;
    siteDirectReceived?: number;
    branchReturnsToMain?: number;
    siteBalances?: number;
    totalDamaged?: number;
    dispatchedToSites: number;
    centralWarehouseAvailable: number;
    totalUsed: number;
    totalWastage?: number;
    directUsed: number;
    directWastage?: number;
    remainingBalance: number;
    uninstalledProjectBalance: number;
    returnedToClientQty?: number;
    isReconciliationLocked?: boolean;
    reconciliationStatus?: ProjectFocReconciliationStatus;
    handoverRefNo?: string;
    rootProjectId: string;
    rootProjectName: string;
    isSubProjectPool: boolean;
    clientName: string;
    clientNames: string[];
  };
  getProjectFreeStockList: (projectId: string) => Array<{
    itemId: string;
    itemCode: string;
    itemName: string;
    unit: string;
    totalReceived: number;
    dispatchedToSites: number;
    centralWarehouseAvailable: number;
    totalUsed: number;
    totalWastage?: number;
    directUsed: number;
    directWastage?: number;
    remainingBalance: number;
    uninstalledProjectBalance: number;
    returnedToClientQty?: number;
    isReconciliationLocked?: boolean;
    reconciliationStatus?: ProjectFocReconciliationStatus;
    handoverRefNo?: string;
    rootProjectId: string;
    rootProjectName: string;
    isSubProjectPool: boolean;
    clientName: string;
    clientNames: string[];
    subProjectBreakdown: Array<{
      subProjectId: string;
      subProjectCode: string;
      subProjectName: string;
      siteIdentifier?: string;
      isMainDirect?: boolean;
      usedQty: number;
      wastageQty?: number;
    }>;
  }>;
  getProjectFocReconciliationState: (projectId?: string) => {
    rootProject?: Project;
    reconciliation?: ProjectFocReconciliationRecord;
    status: ProjectFocReconciliationStatus;
    isLocked: boolean;
    isStageCompletionPending: boolean;
    isReconciliationCompleted: boolean;
    lockReason: string;
  };
  pendingFocReconciliationTasks: Project[];
  getProjectFocClosurePreview: (projectId: string) => {
    rootProject?: Project;
    clientName: string;
    childSubProjects: Project[];
    blockingRequests: StockTransferRequest[];
    items: ProjectFocReturnedItem[];
    totalReturnedToClientUnits: number;
  };
  submitProjectFocReconciliationAndReturnBalance: (
    projectId: string,
    payload: {
      handoverRefNo: string;
      notes?: string;
    }
  ) => ProjectFocReconciliationRecord;
  completeProjectReconciliationStage: (
    projectId: string,
    payload: {
      clientSignoffName: string;
      completionChecklist: {
        handoverSubmittedVerified: boolean;
        balanceReturnedVerified: boolean;
        zeroFieldStockVerified: boolean;
      };
      completionRemarks?: string;
    }
  ) => ProjectFocReconciliationRecord;
  resolveProjectFocExcess: (
    projectId: string,
    payload: {
      resolutionType: ExcessResolutionType;
      returnRefNo?: string;
      returnDate: string;
      remarks?: string;
      targetProjectId?: string;
      approvalRefNo?: string;
    }
  ) => {
    sourceProjectId: string;
    resolutionType: ExcessResolutionType;
    createdVouchers: ClientFreeIssueEntry[];
    resolvedQty: number;
  };

  // Branch Stock Return (To Main Yard or Parent Site Branch)
  returnStockFromBranchToMain: (
    data: Omit<BranchReturn, 'id' | 'branchReturnNumber' | 'returnDate' | 'returnedBy'>
  ) => BranchReturn;
  returnMultipleStockFromBranchToMain: (data: {
    siteId: string;
    siteName?: string;
    fromSiteId?: string;
    fromSiteName?: string;
    toSiteId?: string;
    toSiteName?: string;
    reason: string;
    items: Array<{ itemId: string; quantity: number; condition: ReturnCondition; serialNumbers?: string[] }>;
  }) => BranchReturn[];

  // Damaged Stock Management & Restoring to Main Stock
  restoreDamagedStockToMain: (
    itemId: string,
    quantity: number,
    notes?: string,
    serialNumbers?: string[]
  ) => { success: boolean; message: string; record?: DamagedStockRestoration };
  getDamagedStock: (itemId: string) => {
    totalDamagedReceived: number;
    totalRestored: number;
    availableBalance: number;
    hasActivity: boolean;
  };

  // Asset Service / Repair Lifecycle & Sub-Site -> Regional Approval Gate -> Repair Done -> Receive to Stock
  canUserViewServiceRepair: (repair: ServiceRepairRecord) => boolean;
  canUserSendLocationToService: (
    locationType: ServiceRepairLocationType,
    locationId: string
  ) => boolean;
  canUserApproveServiceRepair: (repair: ServiceRepairRecord) => boolean;
  canUserReleaseServiceRepair: (repair: ServiceRepairRecord) => boolean;
  canUserMarkRepairDone: (repair: ServiceRepairRecord) => boolean;
  canUserReceiveServiceRepair: (repair: ServiceRepairRecord) => boolean;
  pendingRepairQueue: PendingRepairQueueEntry[];
  visiblePendingRepairQueue: PendingRepairQueueEntry[];
  canUserViewPendingRepairEntry: (entry: PendingRepairQueueEntry) => boolean;
  getSitePendingRepairQueue: (siteId: string) => PendingRepairQueueEntry[];
  getSitePendingRepairQty: (siteId: string, itemId: string) => number;
  createServiceRepairRequest: (payload: {
    itemId: string;
    assetId: string;
    serialNumbers?: string[];
    faultDescription: string;
    quantity?: number;
    originLocationType: ServiceRepairLocationType;
    originLocationId: string;
    directDestination?: 'Head Office' | 'External Service Center';
    serviceCenterName?: string;
    sentDate?: string;
    dispatchNotes?: string;
  }) => { success: boolean; message: string; record?: ServiceRepairRecord };
  approveSubSiteServiceRepair: (
    repairId: string,
    approvedDestination: 'Head Office' | 'Region',
    approvalNotes?: string
  ) => { success: boolean; message: string; record?: ServiceRepairRecord };
  releaseServiceRepairItem: (
    repairId: string,
    payload: {
      sentDate?: string;
      serviceCenterName?: string;
      dispatchNotes?: string;
    }
  ) => { success: boolean; message: string; record?: ServiceRepairRecord };
  markServiceRepairDoneReady: (
    repairId: string,
    payload: {
      serviceCenterName: string;
      repairedDate: string;
      repairNotes: string;
      repairCost?: number;
      jobCardRef?: string;
      designatedReturnLocationType?: ServiceRepairLocationType;
      designatedReturnLocationId?: string;
    }
  ) => { success: boolean; message: string; record?: ServiceRepairRecord };
  completeServiceRepairReturn: (
    repairId: string,
    payload: {
      serviceCenterName?: string;
      repairedDate?: string;
      returnedDate: string;
      repairNotes?: string;
      repairCost?: number;
      jobCardRef?: string;
      receivedLocationType?: ServiceRepairLocationType;
      receivedLocationId?: string;
    }
  ) => { success: boolean; message: string; record?: ServiceRepairRecord };

  // Versioned Pre-Flush Backups & Admin System Flush
  refreshBackupsFromCloud: () => Promise<StockBackup[]>;
  refreshAuditLogsFromCloud: () => Promise<AuditLogEntry[]>;
  saveBackupToCloud: (backup: StockBackup) => Promise<{ success: boolean; message: string; backup?: StockBackup }>;
  restoreBackup: (backupOrId: string | StockBackup) => Promise<void>;
  deleteBackup: (backupId: string) => void;
  flushSystemWithBackup: (
    adminPassword: string,
    backupName: string
  ) => Promise<{
    success: boolean;
    message: string;
    backupNumber?: number;
    backup?: StockBackup;
    cloudVerified?: boolean;
  }>;

  // Inventory Calculations
  getMainWarehouseStock: (itemId: string) => {
    totalReceived: number;
    companyReceived: number;
    focReceived: number;
    focClientNames: string[];
    focClientLabel: string;
    dispatched: number;
    companyDispatched: number;
    focDispatched: number;
    returnedToSuppliers?: number;
    inServiceOut: number;
    needsRepairBalance: number;
    availableBalance: number;
    focAvailableBalance: number;
    companyAvailableBalance: number;
    threshold: number;
    isLowStock: boolean;
    hasActivity: boolean;
  };
  getSiteItemStock: (siteId: string, itemId: string) => {
    received: number;
    normalReceived: number;
    focReceived: number;
    inTransit: number;
    returned: number;
    returnedFromSubSitesGood: number;
    issued: number;
    issuedToSubSites: number;
    inServiceOut: number;
    needsRepairBalance: number;
    availableBalance: number;
    threshold: number;
    isLowStock: boolean;
    hasActivity: boolean;
  };
  getSiteStockLockStatus: (siteId: string) => {
    isLocked: boolean;
    transfersCount: number;
    focEntriesCount: number;
    teamIssuesCount: number;
    usagesCount: number;
    returnsCount: number;
    totalUnitsReceived: number;
    summaryText: string;
  };
  getSiteDeletionLockStatus: (siteId: string) => {
    isLocked: boolean;
    isMainWarehouse: boolean;
    childSubSitesCount: number;
    projectsCount: number;
    transfersCount: number;
    focEntriesCount: number;
    teamIssuesCount: number;
    usagesCount: number;
    returnsCount: number;
    teamsCount: number;
    serializedUnitsCount: number;
    serviceRepairsCount: number;
    crossProjectRequestsCount: number;
    reasons: string[];
    summaryText: string;
  };
  getItemFlowLockStatus: (itemId: string) => {
    isLocked: boolean;
    poHits: number;
    mainStockHits: number;
    focHits: number;
    transferHits: number;
    teamIssueHits: number;
    usageHits: number;
    returnsCount: number;
    reasons: string[];
    summaryText: string;
  };
  getSiteDamagedStock: (siteId: string, itemId: string) => {
    teamDamagedReturned: number;
    subSiteDamagedReturned: number;
    totalDamagedInbound: number;
    damagedReturnedUpstream: number;
    damagedReturnedFromGoodYard: number;
    availableDamagedBalance: number;
    hasActivity: boolean;
  };
  getTeamInHandStock: (teamId: string) => TeamInHandSummary;
  allTeamsInHandStock: TeamInHandSummary[];

  // Low stock alerts (single shared source of truth for Sidebar badge, Dashboard KPI, and Alerts Table)
  lowStockAlertsList: Array<{
    locationId: string;
    locationName: string;
    locationType: 'Main Warehouse' | 'Site Branch';
    itemId: string;
    itemCode: string;
    itemName: string;
    unit: string;
    balance: number;
    threshold: number;
  }>;
  totalLowStockAlertsCount: number;
  pendingRequestsCount: number;

  // Master-Data Section Clear Operations (Operational transactions are strictly immutable)
  clearAllItems: () => void;
  clearAllSites: () => void;
  clearAllTeams: () => void;
  clearAllUsers: () => void;

  // Letterhead Templates & Signers (Customizable Names, Roles & Designations)
  letterheadTemplates: LetterheadTemplate[];
  activeTemplateId: string;
  activeTemplate: LetterheadTemplate;
  digitalSignatures: DigitalSignature[];
  setActiveTemplateId: (id: string) => void;
  updateLetterheadTemplate: (template: LetterheadTemplate) => void;
  addLetterheadTemplate: (template: Omit<LetterheadTemplate, 'id'>) => LetterheadTemplate;
  deleteLetterheadTemplate: (id: string) => void;
  updateDigitalSignatures: (signatures: DigitalSignature[]) => void;
  addDigitalSignature: (signature: Omit<DigitalSignature, 'id' | 'createdAt'>) => DigitalSignature;
  deleteDigitalSignature: (id: string) => void;
  sectionFormats: Record<DocumentFormatGroupId, SectionFormatConfig>;
  updateSectionFormat: (groupId: DocumentFormatGroupId, config: SectionFormatConfig) => void;
  resetSectionFormat: (groupId: DocumentFormatGroupId) => void;
  getEffectiveSectionFormat: (groupId: DocumentFormatGroupId) => SectionFormatConfig;

  // SaaS Multi-Tenancy & Subscriptions
  isMasterOwner: boolean;
  tenants: Tenant[];
  currentTenant: Tenant;
  previewTenant: Tenant | null;
  activeIndustryType: IndustryType;
  activeIndustryLabel: string;
  activeIndustryProfile: IndustryProfile;
  activeCountry: string;
  isSriLankaTenant: boolean;
  showSltAnnex1Tab: boolean;
  updateSltReconciliationMeta: (metaKey: string, patch: Partial<SltItemReconciliationMeta>) => void;
  updateStandardFocReconciliationMeta: (
    metaKey: string,
    patch: Partial<StandardFocReconciliationMeta>
  ) => void;
  registerTenant: (form: TenantRegistrationForm) => Promise<{ success: boolean; message: string; tenant?: Tenant }>;
  switchTenant: (tenantId: string) => void;
  switchToMasterStock: () => void;
  setPreviewTenant: (tenant: Tenant | null) => void;
  exitTenantPreview: () => void;
  updateTenantSubscription: (tenantId: string, subscriptionUpdates: Partial<TenantSubscription>) => void;
  updateTenantDetails: (
    tenantId: string,
    updates: Partial<
      Pick<
        Tenant,
        | 'companyName'
        | 'contactEmail'
        | 'contactPhone'
        | 'currencySymbol'
        | 'country'
        | 'slug'
        | 'emailVerified'
        | 'industryType'
        | 'industryLabel'
      >
    >
  ) => void;
  deleteTenant: (tenantId: string) => void;
  refreshTenantsFromCloud: (force?: boolean) => Promise<{ count: number; cloudConnected: boolean }>;
  platformPricing: PlatformPricingConfig;
  updatePlatformPricing: (updates: Partial<PlatformPricingConfig>, syncExistingTenants?: boolean) => void;

  // Firebase Realtime Database
  firebaseConnected: boolean;
  isFirebaseSignedIn: boolean;
  isFirebaseSyncing: boolean;
  syncWithFirebaseNow: () => Promise<void>;
  firebaseDbUrl: string;
}

const StockContext = createContext<StockContextType | undefined>(undefined);

const PRODUCTION_CLEAN_KEY = 'apex_stock_production_clean_v4';

// Run once to purge any previously cached demo dummy records from local storage
(() => {
  try {
    if (typeof window !== 'undefined' && localStorage.getItem(PRODUCTION_CLEAN_KEY) !== 'true') {
      localStorage.removeItem(STORAGE_KEY_PREFIX + 'items');
      localStorage.removeItem(STORAGE_KEY_PREFIX + 'mainStockEntries');
      localStorage.removeItem(STORAGE_KEY_PREFIX + 'stockRequests');
      localStorage.removeItem(STORAGE_KEY_PREFIX + 'teamIssues');
      localStorage.removeItem(STORAGE_KEY_PREFIX + 'teamReturns');
      localStorage.removeItem(STORAGE_KEY_PREFIX + 'teams');
      localStorage.removeItem(STORAGE_KEY_PREFIX + 'auditLogs');
      // Set clean sites with only Main Central Warehouse
      localStorage.setItem(STORAGE_KEY_PREFIX + 'sites', JSON.stringify(INITIAL_SITES));
      // Set clean users with only Super Admin
      localStorage.setItem(STORAGE_KEY_PREFIX + 'users', JSON.stringify(INITIAL_USERS));
      // Set clean config with Comtec Systems
      localStorage.setItem(STORAGE_KEY_PREFIX + 'config', JSON.stringify(INITIAL_CONFIG));
      localStorage.setItem(PRODUCTION_CLEAN_KEY, 'true');
    }
  } catch (e) {
    console.warn('Production clean initialization notice:', e);
  }
})();

function getTenantStorageKey(tenantId: string, key: string): string {
  if (key === 'tenants' || key === 'current_tenant_id') {
    return STORAGE_KEY_PREFIX + key;
  }
  return `${STORAGE_KEY_PREFIX}${tenantId}_${key}`;
}

const FLUSHABLE_ARRAY_KEYS = new Set<string>([
  'sites',
  'users',
  'items',
  'teams',
  'projects',
  'mainStockEntries',
  'stockRequests',
  'teamIssues',
  'teamReturns',
  'projectUsages',
  'crossProjectRequests',
  'clientFreeIssues',
  'branchReturns',
  'damagedRestorations',
  'suppliers',
  'clients',
  'purchaseOrders',
  'supplierReturns',
  'serviceRepairs',
  'serializedUnits',
  'serializedAssets',
  'auditLogs',
]);

function normalizeSerializedUnit(raw: any): SerializedUnit | null {
  if (!raw || typeof raw !== 'object') return null;
  const serialNumber = String(raw.serialNumber || '').trim().toUpperCase();
  const itemId = String(raw.itemId || '').trim();
  if (!serialNumber || !itemId) return null;

  const rawStatus = String(raw.status || 'Active');
  let status: SerializedUnitStatus = 'Active';
  if (
    rawStatus === 'Active' ||
    rawStatus === 'Needs Repair' ||
    rawStatus === 'Pending Regional Approval' ||
    rawStatus === 'Approved - Ready to Release' ||
    rawStatus === 'Sent to Service / Repair' ||
    rawStatus === 'Repair Done & Ready to Release Back' ||
    rawStatus === 'In-Transit Discrepancy' ||
    rawStatus === 'Scrapped' ||
    rawStatus === 'Returned to Supplier' ||
    rawStatus === 'Consumed'
  ) {
    status = rawStatus;
  } else if (rawStatus === 'Under Service / Repair') {
    status = 'Sent to Service / Repair';
  } else if (rawStatus === 'PENDING_REPAIR' || rawStatus === 'NEEDS_REPAIR') {
    status = 'Needs Repair';
  } else if (rawStatus === 'Retired') {
    status = 'Scrapped';
  }

  const rawLocType = String(raw.currentLocationType || raw.locationType || 'HQ');
  let currentLocationType: SerializedUnitLocationType = 'HQ';
  if (
    rawLocType === 'HQ' ||
    rawLocType === 'Region' ||
    rawLocType === 'Sub-Site' ||
    rawLocType === 'Team'
  ) {
    currentLocationType = rawLocType;
  } else if (rawLocType === 'Site') {
    currentLocationType = 'Region';
  }

  const currentLocationId = String(raw.currentLocationId || raw.locationId || 'MAIN').trim() || 'MAIN';
  const currentLocationName =
    String(raw.currentLocationName || raw.locationName || 'Main Central Warehouse').trim() ||
    'Main Central Warehouse';

  return {
    id: String(raw.id || `ser-${serialNumber}`),
    serialNumber,
    itemId,
    itemCode: String(raw.itemCode || ''),
    itemName: String(raw.itemName || 'Serialized Item'),
    category: String(raw.category || 'Machinery'),
    grnRef: raw.grnRef || raw.sourceRef || undefined,
    poRef: raw.poRef || undefined,
    receivedDate: raw.receivedDate || raw.registeredAt || new Date().toISOString(),
    currentLocationType,
    currentLocationId,
    currentLocationName,
    assignedTeamId:
      currentLocationType === 'Team'
        ? String(raw.assignedTeamId || currentLocationId).trim() || currentLocationId
        : null,
    status,
    inTransitRequestId: raw.inTransitRequestId || undefined,
    inTransitToLocationType: raw.inTransitToLocationType || undefined,
    inTransitToLocationId: raw.inTransitToLocationId || undefined,
    inTransitToLocationName: raw.inTransitToLocationName || undefined,
    unitCost: typeof raw.unitCost === 'number' ? raw.unitCost : undefined,
    notes: raw.notes || undefined,
    registeredBy: raw.registeredBy || undefined,
    updatedAt: raw.updatedAt || raw.receivedDate || raw.registeredAt || undefined,
    isDeleted: Boolean(raw.isDeleted),
  };
}

function normalizeSerializedUnitsList(raw: unknown): SerializedUnit[] {
  if (!raw) return [];
  const arr = Array.isArray(raw)
    ? raw
    : typeof raw === 'object'
    ? Object.values(raw as Record<string, unknown>)
    : [];
  const seenSerials = new Set<string>();
  const out: SerializedUnit[] = [];
  for (const entry of arr) {
    const norm = normalizeSerializedUnit(entry);
    if (!norm) continue;
    const key = `${norm.id}::${norm.serialNumber}`;
    if (seenSerials.has(key)) continue;
    seenSerials.add(key);
    out.push(norm);
  }
  return out;
}

export function getTenantFlushMeta(tenantId: string): FlushMeta | null {
  try {
    if (typeof window === 'undefined') return null;
    const raw = localStorage.getItem(`${STORAGE_KEY_PREFIX}${tenantId}_flushMeta`);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed.flushedAtMs === 'number') {
        return parsed as FlushMeta;
      }
    }
    if (tenantId === DEFAULT_TENANT.id || tenantId === 'tenant-apex-main') {
      const rootRaw = localStorage.getItem(`${STORAGE_KEY_PREFIX}flushMeta`);
      if (rootRaw) {
        const parsed = JSON.parse(rootRaw);
        if (parsed && typeof parsed.flushedAtMs === 'number') {
          return parsed as FlushMeta;
        }
      }
    }
    return null;
  } catch {
    return null;
  }
}

function saveTenantFlushMetaLocal(tenantId: string, meta: FlushMeta): void {
  try {
    localStorage.setItem(`${STORAGE_KEY_PREFIX}${tenantId}_flushMeta`, JSON.stringify(meta));
    if (tenantId === DEFAULT_TENANT.id || tenantId === 'tenant-apex-main') {
      localStorage.setItem(`${STORAGE_KEY_PREFIX}flushMeta`, JSON.stringify(meta));
    }
  } catch (e) {
    console.warn('Failed saving flushMeta locally:', e);
  }
}

function clearTenantFlushMetaLocal(tenantId: string): void {
  try {
    localStorage.removeItem(`${STORAGE_KEY_PREFIX}${tenantId}_flushMeta`);
    if (tenantId === DEFAULT_TENANT.id || tenantId === 'tenant-apex-main') {
      localStorage.removeItem(`${STORAGE_KEY_PREFIX}flushMeta`);
    }
  } catch (e) {
    console.warn('Failed clearing flushMeta locally:', e);
  }
}

function getTenantRestoreMeta(tenantId: string): RestoreMeta | null {
  try {
    if (typeof window === 'undefined') return null;
    const raw = localStorage.getItem(`${STORAGE_KEY_PREFIX}${tenantId}_restoreMeta`);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed.restoredAtMs === 'number') {
        return parsed as RestoreMeta;
      }
    }
    if (tenantId === DEFAULT_TENANT.id || tenantId === 'tenant-apex-main') {
      const rootRaw = localStorage.getItem(`${STORAGE_KEY_PREFIX}restoreMeta`);
      if (rootRaw) {
        const parsed = JSON.parse(rootRaw);
        if (parsed && typeof parsed.restoredAtMs === 'number') {
          return parsed as RestoreMeta;
        }
      }
    }
    return null;
  } catch {
    return null;
  }
}

function saveTenantRestoreMetaLocal(tenantId: string, meta: RestoreMeta): void {
  try {
    localStorage.setItem(`${STORAGE_KEY_PREFIX}${tenantId}_restoreMeta`, JSON.stringify(meta));
    if (tenantId === DEFAULT_TENANT.id || tenantId === 'tenant-apex-main') {
      localStorage.setItem(`${STORAGE_KEY_PREFIX}restoreMeta`, JSON.stringify(meta));
    }
  } catch (e) {
    console.warn('Failed saving restoreMeta locally:', e);
  }
}

function clearTenantRestoreMetaLocal(tenantId: string): void {
  try {
    localStorage.removeItem(`${STORAGE_KEY_PREFIX}${tenantId}_restoreMeta`);
    if (tenantId === DEFAULT_TENANT.id || tenantId === 'tenant-apex-main') {
      localStorage.removeItem(`${STORAGE_KEY_PREFIX}restoreMeta`);
    }
  } catch (e) {
    console.warn('Failed clearing restoreMeta locally:', e);
  }
}

function extractRecordCreatedMs(rec: any): number {
  if (!rec || typeof rec !== 'object') return 0;
  if (typeof rec.id === 'string') {
    const idMatch = rec.id.match(/(\d{13})/);
    if (idMatch) {
      const parsedIdMs = Number(idMatch[1]);
      if (parsedIdMs > 1500000000000) return parsedIdMs;
    }
  }
  if (typeof rec.createdAt === 'string' && rec.createdAt.includes('T')) {
    const ms = Date.parse(rec.createdAt);
    if (!Number.isNaN(ms)) return ms;
  }
  if (typeof rec.timestamp === 'string' && rec.timestamp.includes('T')) {
    const ms = Date.parse(rec.timestamp);
    if (!Number.isNaN(ms)) return ms;
  }
  return 0;
}

function isProtectedCoreRecord(key: string, rec: any): boolean {
  if (!rec || typeof rec !== 'object') return false;
  if (key === 'sites') {
    return (
      rec.isMainWarehouse === true ||
      rec.id === 'site-main' ||
      (typeof rec.id === 'string' && rec.id.endsWith('-main'))
    );
  }
  if (key === 'users') {
    const uName = typeof rec.username === 'string' ? rec.username.trim().toLowerCase() : '';
    const uId = typeof rec.id === 'string' ? rec.id.toLowerCase() : '';
    return uName === 'admin' || uId === 'usr-admin-1' || uId.endsWith('-admin');
  }
  return false;
}

function getTenantDeletedRecordStorageKey(tenantId: string): string {
  return `${STORAGE_KEY_PREFIX}${tenantId}_deleted_record_ids`;
}

export function getTenantDeletedRecordIds(tenantId: string): Set<string> {
  try {
    if (typeof window === 'undefined' || !tenantId) return new Set();
    const set = new Set<string>();
    const raw = localStorage.getItem(getTenantDeletedRecordStorageKey(tenantId));
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        parsed.forEach((id) => {
          if (typeof id === 'string' && id) set.add(id);
        });
      }
    }
    if (tenantId === DEFAULT_TENANT.id || tenantId === 'tenant-apex-main') {
      const legacyRaw = localStorage.getItem(`${STORAGE_KEY_PREFIX}deleted_record_ids`);
      if (legacyRaw) {
        const parsedLegacy = JSON.parse(legacyRaw);
        if (Array.isArray(parsedLegacy)) {
          parsedLegacy.forEach((id) => {
            if (typeof id === 'string' && id) set.add(id);
          });
        }
      }
    }
    return set;
  } catch {
    return new Set();
  }
}

function persistTenantDeletedRecordIdsLocal(tenantId: string, idsSet: Set<string>): void {
  try {
    if (typeof window === 'undefined' || !tenantId) return;
    const serialized = JSON.stringify(Array.from(idsSet));
    localStorage.setItem(getTenantDeletedRecordStorageKey(tenantId), serialized);
    if (tenantId === DEFAULT_TENANT.id || tenantId === 'tenant-apex-main') {
      localStorage.setItem(`${STORAGE_KEY_PREFIX}deleted_record_ids`, serialized);
    }
  } catch (e) {
    console.warn(`Could not persist deleted_record_ids for tenant ${tenantId}:`, e);
  }
}

function markTenantRecordsDeleted(tenantId: string, ids: string[]): Set<string> {
  const targetId = tenantId || DEFAULT_TENANT.id;
  const set = getTenantDeletedRecordIds(targetId);
  let changed = false;
  (ids || []).forEach((id) => {
    if (typeof id === 'string' && id.trim() && !set.has(id)) {
      set.add(id);
      changed = true;
    }
  });
  if (changed) {
    persistTenantDeletedRecordIdsLocal(targetId, set);
  }
  writeTenantDataToFirebase(targetId, 'deletedRecordIds', Array.from(set)).catch(() => {});
  return set;
}

function unmarkTenantRecordDeleted(tenantId: string, id: string): void {
  const targetId = tenantId || DEFAULT_TENANT.id;
  const set = getTenantDeletedRecordIds(targetId);
  if (id && set.has(id)) {
    set.delete(id);
    persistTenantDeletedRecordIdsLocal(targetId, set);
    writeTenantDataToFirebase(targetId, 'deletedRecordIds', Array.from(set)).catch(() => {});
  }
}

function mergeRemoteTenantDeletedRecordIds(
  tenantId: string,
  remoteData: string[] | Record<string, any> | null | undefined
): Set<string> {
  const targetId = tenantId || DEFAULT_TENANT.id;
  const set = getTenantDeletedRecordIds(targetId);
  if (!remoteData) return set;
  const list: string[] = Array.isArray(remoteData)
    ? remoteData
    : typeof remoteData === 'object'
      ? Object.values(remoteData).map((v) => String(v))
      : [];
  let changed = false;
  list.forEach((id) => {
    if (typeof id === 'string' && id && !set.has(id)) {
      set.add(id);
      changed = true;
    }
  });
  if (changed) {
    persistTenantDeletedRecordIdsLocal(targetId, set);
  }
  return set;
}

function replaceTenantDeletedRecordIdsLocal(
  tenantId: string,
  remoteData: string[] | Record<string, any> | null | undefined
): Set<string> {
  const targetId = tenantId || DEFAULT_TENANT.id;
  const freshSet = new Set<string>();
  if (remoteData) {
    const list: string[] = Array.isArray(remoteData)
      ? remoteData
      : typeof remoteData === 'object'
        ? Object.values(remoteData).map((v) => String(v))
        : [];
    list.forEach((id) => {
      if (typeof id === 'string' && id.trim()) {
        freshSet.add(id);
      }
    });
  }
  persistTenantDeletedRecordIdsLocal(targetId, freshSet);
  return freshSet;
}

function clearTenantDeletedRecordIds(tenantId: string): void {
  const targetId = tenantId || DEFAULT_TENANT.id;
  persistTenantDeletedRecordIdsLocal(targetId, new Set<string>());
  writeTenantDataToFirebase(targetId, 'deletedRecordIds', []).catch(() => {});
}

export function getNextSequenceNumber(existingCodes: Array<string | undefined>): number {
  let maxNum = 0;
  for (const code of existingCodes) {
    if (!code || typeof code !== 'string') continue;
    const match = code.match(/(\d+)\s*$/);
    if (match) {
      const parsed = parseInt(match[1], 10);
      if (!Number.isNaN(parsed) && parsed > maxNum) {
        maxNum = parsed;
      }
    }
  }
  return Math.max(existingCodes.length, maxNum) + 1;
}

export function filterPostFlushRecords<T>(tenantId: string, key: string, list: T[]): T[] {
  if (!Array.isArray(list)) return [];
  const deletedRecordIds = getTenantDeletedRecordIds(tenantId);
  const flushMeta = FLUSHABLE_ARRAY_KEYS.has(key) ? getTenantFlushMeta(tenantId) : null;

  return list.filter((rec: any) => {
    if (!rec) return false;
    if (key === 'backups') {
      const idStr = String(rec.id || '');
      const nameStr = String(rec.name || '');
      if (idStr.startsWith('auto-backup-') || nameStr.startsWith('[Daily Auto-Backup]')) {
        return false;
      }
    }
    if (isProtectedCoreRecord(key, rec)) return true;
    if (rec.id && deletedRecordIds.has(rec.id)) return false;
    if (flushMeta && flushMeta.flushedAtMs) {
      const createdMs = extractRecordCreatedMs(rec);
      return createdMs >= flushMeta.flushedAtMs;
    }
    return true;
  });
}

export function loadTenantData<T>(tenantId: string, key: string, fallback: T): T {
  const finalizeLoaded = (val: unknown): T => {
    const filtered = Array.isArray(val) ? filterPostFlushRecords(tenantId, key, val) : val;
    return (R2_ASSET_BEARING_KEYS.has(key)
      ? normalizeR2AssetUrlsDeep(filtered)
      : filtered) as unknown as T;
  };
  try {
    const flushMeta = getTenantFlushMeta(tenantId);
    const tenantKey = getTenantStorageKey(tenantId, key);
    const item = localStorage.getItem(tenantKey);

    // If this workspace has been flushed, NEVER resurrect legacy or comtec keys and filter pre-flush records
    if (flushMeta && flushMeta.flushedAtMs) {
      if (item !== null) {
        return finalizeLoaded(JSON.parse(item));
      }
      return finalizeLoaded(fallback);
    }

    if (tenantId === DEFAULT_TENANT.id || tenantId === 'tenant-apex-main') {
      if (item !== null) {
        return finalizeLoaded(JSON.parse(item));
      }
      const legacyItem = localStorage.getItem(STORAGE_KEY_PREFIX + key);
      if (legacyItem !== null) {
        return finalizeLoaded(JSON.parse(legacyItem));
      }
      return finalizeLoaded(fallback);
    }

    if (item !== null) {
      return finalizeLoaded(JSON.parse(item));
    }
    return finalizeLoaded(fallback);
  } catch (err) {
    console.error(`Failed to load ${key} for tenant ${tenantId}:`, err);
    return fallback;
  }
}

const DELETED_TENANTS_STORAGE_KEY = `${STORAGE_KEY_PREFIX}deleted_tenant_ids`;

export function getDeletedTenantIds(): Set<string> {
  try {
    if (typeof window === 'undefined') return new Set();
    const raw = localStorage.getItem(DELETED_TENANTS_STORAGE_KEY);
    if (!raw) return new Set();
    const parsed = JSON.parse(raw);
    const list: string[] = Array.isArray(parsed)
      ? parsed
      : parsed && typeof parsed === 'object'
        ? Object.keys(parsed)
        : [];
    return new Set(
      list.filter((id) => typeof id === 'string' && id !== DEFAULT_TENANT.id && id !== 'tenant-apex-main')
    );
  } catch {
    return new Set();
  }
}

function purgeTenantLocalStorageKeys(tenantId: string): void {
  try {
    if (typeof window === 'undefined' || !tenantId) return;
    if (tenantId === DEFAULT_TENANT.id || tenantId === 'tenant-apex-main') return;
    const prefix = `${STORAGE_KEY_PREFIX}${tenantId}_`;
    for (let i = localStorage.length - 1; i >= 0; i--) {
      const k = localStorage.key(i);
      if (k && k.startsWith(prefix)) {
        localStorage.removeItem(k);
      }
    }
  } catch (e) {
    console.warn(`Failed purging localStorage keys for deleted tenant ${tenantId}:`, e);
  }
}

function markTenantDeletedLocal(tenantId: string): Set<string> {
  const deletedSet = getDeletedTenantIds();
  if (tenantId && tenantId !== DEFAULT_TENANT.id && tenantId !== 'tenant-apex-main') {
    deletedSet.add(tenantId);
    try {
      localStorage.setItem(DELETED_TENANTS_STORAGE_KEY, JSON.stringify(Array.from(deletedSet)));
    } catch (e) {
      console.warn('Could not persist deleted_tenant_ids locally:', e);
    }
    purgeTenantLocalStorageKeys(tenantId);
  }
  return deletedSet;
}

function mergeRemoteDeletedTenantIds(remoteMap: Record<string, number>): Set<string> {
  const deletedSet = getDeletedTenantIds();
  let changed = false;
  Object.keys(remoteMap || {}).forEach((id) => {
    if (id && id !== DEFAULT_TENANT.id && id !== 'tenant-apex-main') {
      if (!deletedSet.has(id)) {
        deletedSet.add(id);
        changed = true;
      }
      purgeTenantLocalStorageKeys(id);
    }
  });
  if (changed) {
    try {
      localStorage.setItem(DELETED_TENANTS_STORAGE_KEY, JSON.stringify(Array.from(deletedSet)));
    } catch (e) {
      console.warn('Could not persist merged deleted_tenant_ids locally:', e);
    }
  }
  return deletedSet;
}

function persistTenantsLocal(tenantsList: Tenant[]): Tenant[] {
  const deletedIds = getDeletedTenantIds();
  const clean = (tenantsList || []).filter(
    (t) => t && t.id && (t.id === DEFAULT_TENANT.id || t.id === 'tenant-apex-main' || !deletedIds.has(t.id))
  );
  try {
    const serialized = JSON.stringify(clean);
    localStorage.setItem(STORAGE_KEY_PREFIX + 'tenants', serialized);
    localStorage.setItem(`${STORAGE_KEY_PREFIX}tenant-apex-main_tenants`, serialized);
  } catch (e) {
    console.warn('Could not write tenants registry to localStorage:', e);
  }
  return clean;
}

const HEAVY_SKIP_LEGACY_DUPLICATE_KEYS = new Set<string>([
  'backups',
  'letterheadTemplates',
  'digitalSignatures',
  'auditLogs',
  'items',
  'config',
]);

// Secondary/archive collections that can grow to multi-MB (base64 logos, signatures, snapshots, long logs).
// When exceeding 350KB, keep them live in Firebase RTDB & React state without exhausting Chrome's 5MB localStorage quota.
const HEAVY_CLOUD_FIRST_KEYS = new Set<string>([
  'backups',
  'letterheadTemplates',
  'digitalSignatures',
  'auditLogs',
]);

const PROTECTED_LOCAL_STORAGE_SUFFIXES = new Set<string>([
  'tenants',
  'current_tenant_id',
  'is_authenticated',
  'auth_user_id',
  'super_admin_operator_name',
  'deleted_tenant_ids',
]);

function freeBloatedLocalStorageSpace(
  activeTenantId?: string,
  options?: { aggressiveEvictBackups?: boolean }
): void {
  try {
    if (typeof window === 'undefined') return;
    const evictActiveBackups = options?.aggressiveEvictBackups === true;

    // 1. Remove legacy un-prefixed duplicate blobs
    HEAVY_SKIP_LEGACY_DUPLICATE_KEYS.forEach((heavyKey) => {
      try {
        localStorage.removeItem(STORAGE_KEY_PREFIX + heavyKey);
      } catch {}
    });

    const activePrefix = activeTenantId ? `${STORAGE_KEY_PREFIX}${activeTenantId}_` : '';
    const tenantCachePrefix = `${STORAGE_KEY_PREFIX}tenant-`;

    // 2. Evict legacy comtec keys, daily auto snapshots, and OTHER inactive tenants' cached data.
    //    NEVER blindly delete the active tenant's `_backups` key during routine login — only evict it on actual QuotaExceededError!
    for (let i = localStorage.length - 1; i >= 0; i--) {
      const k = localStorage.key(i);
      if (!k) continue;
      const suffix = k.startsWith(STORAGE_KEY_PREFIX) ? k.slice(STORAGE_KEY_PREFIX.length) : '';
      if (PROTECTED_LOCAL_STORAGE_SUFFIXES.has(suffix)) continue;

      const isActiveTenantBackupKey = Boolean(activePrefix && k === `${activePrefix}backups`);
      const isOtherTenantCache =
        activePrefix &&
        k.startsWith(tenantCachePrefix) &&
        !k.startsWith(activePrefix) &&
        !k.endsWith('_tenants');

      if (
        isOtherTenantCache ||
        (evictActiveBackups && k.endsWith('_backups')) ||
        (!isActiveTenantBackupKey && k === STORAGE_KEY_PREFIX + 'backups') ||
        k.includes('tenant-comtec-main_') ||
        k.startsWith('apex_daily_auto_snapshot_')
      ) {
        try {
          localStorage.removeItem(k);
        } catch {}
      }
    }

    // 3. Evict oversized secondary blobs (> 200KB) for the active tenant (skip backups unless actually out of quota)
    if (activePrefix) {
      HEAVY_CLOUD_FIRST_KEYS.forEach((heavyKey) => {
        if (heavyKey === 'backups' && !evictActiveBackups) return;
        const fullKey = `${activePrefix}${heavyKey}`;
        try {
          const val = localStorage.getItem(fullKey);
          if (val && val.length > 200_000) {
            localStorage.removeItem(fullKey);
          }
        } catch {}
      });
    }
  } catch {}
}

function saveTenantDataLocalOnly<T>(tenantId: string, key: string, data: T) {
  try {
    if (
      tenantId &&
      tenantId !== DEFAULT_TENANT.id &&
      tenantId !== 'tenant-apex-main' &&
      getDeletedTenantIds().has(tenantId)
    ) {
      return;
    }

    if (key === 'tenants' && Array.isArray(data)) {
      persistTenantsLocal(data as unknown as Tenant[]);
      return;
    }

    const serialized = JSON.stringify(data);
    const tenantKey = getTenantStorageKey(tenantId, key);

    // Prevent massive multi-MB blobs (backups, base64 letterheads/signatures, huge audit logs) from exhausting
    // Chrome's 5MB localStorage quota and blocking POs, GRNs, Serialized Units, and Service Repairs from caching.
    if (HEAVY_CLOUD_FIRST_KEYS.has(key) && serialized.length > 350_000) {
      try {
        localStorage.removeItem(tenantKey);
        localStorage.removeItem(STORAGE_KEY_PREFIX + key);
      } catch {}
      return;
    }

    const writeWithQuotaRecovery = (storageKey: string, payload: string) => {
      try {
        localStorage.setItem(storageKey, payload);
      } catch (err: any) {
        const isQuota =
          err?.name === 'QuotaExceededError' ||
          err?.code === 22 ||
          String(err?.message || '').toLowerCase().includes('quota');
        if (isQuota) {
          freeBloatedLocalStorageSpace(tenantId, { aggressiveEvictBackups: true });
          localStorage.setItem(storageKey, payload);
        } else {
          throw err;
        }
      }
    };

    writeWithQuotaRecovery(tenantKey, serialized);

    if ((tenantId === DEFAULT_TENANT.id || tenantId === 'tenant-apex-main') && key !== 'current_tenant_id') {
      if (HEAVY_SKIP_LEGACY_DUPLICATE_KEYS.has(key)) {
        try {
          localStorage.removeItem(STORAGE_KEY_PREFIX + key);
        } catch {}
      } else {
        try {
          localStorage.setItem(STORAGE_KEY_PREFIX + key, serialized);
        } catch {
          // Non-critical legacy mirror; primary tenantKey is already saved safely
        }
      }
      try {
        localStorage.removeItem(`${STORAGE_KEY_PREFIX}tenant-comtec-main_${key}`);
      } catch {}
    }
  } catch (err) {
    console.warn(`Failed to save ${key} locally for tenant ${tenantId}:`, err);
  }
}

function saveTenantData<T>(tenantId: string, key: string, data: T) {
  try {
    if (
      tenantId &&
      tenantId !== DEFAULT_TENANT.id &&
      tenantId !== 'tenant-apex-main' &&
      getDeletedTenantIds().has(tenantId)
    ) {
      return;
    }

    if (key === 'tenants' && Array.isArray(data)) {
      const cleanTenants = persistTenantsLocal(data as unknown as Tenant[]);
      if (isMasterOwnerFirebaseSession()) {
        writeTenantDataToFirebase(DEFAULT_TENANT.id, 'tenants', cleanTenants).catch(() => {});
      }
      return;
    }

    saveTenantDataLocalOnly(tenantId, key, data);
    // Coalesce multi-collection updates in the same operation into one atomic multi-path RTDB update() (DB-05)
    enqueueAtomicTenantWrite(tenantId, key, data);
  } catch (err) {
    console.error(`Failed to save ${key} for tenant ${tenantId}:`, err);
  }
}

export function getAllSavedTenants(): Tenant[] {
  try {
    const deletedIds = getDeletedTenantIds();
    const rawRoot = localStorage.getItem(STORAGE_KEY_PREFIX + 'tenants');
    const rawApex = localStorage.getItem(`${STORAGE_KEY_PREFIX}tenant-apex-main_tenants`);
    const parsedRoot: Tenant[] = rawRoot ? JSON.parse(rawRoot) : [];
    const parsedApex: Tenant[] = rawApex ? JSON.parse(rawApex) : [];

    const map = new Map<string, Tenant>();

    // Initial defaults
    INITIAL_TENANTS.forEach((t) => {
      if (t && t.id && (t.id === DEFAULT_TENANT.id || !deletedIds.has(t.id))) {
        map.set(t.id, t);
      }
    });
    parsedApex.forEach((t) => {
      if (t && t.id && (t.id === DEFAULT_TENANT.id || !deletedIds.has(t.id))) {
        map.set(t.id, t);
      }
    });
    parsedRoot.forEach((t) => {
      if (t && t.id && (t.id === DEFAULT_TENANT.id || !deletedIds.has(t.id))) {
        map.set(t.id, t);
      }
    });

    // Dynamic Discovery: Scan all localStorage keys for any created tenant workspaces (excluding deleted tenants)
    for (let i = localStorage.length - 1; i >= 0; i--) {
      const k = localStorage.key(i);
      if (k && k.startsWith(STORAGE_KEY_PREFIX + 'tenant-') && k.endsWith('_config')) {
        const tenantId = k.replace(STORAGE_KEY_PREFIX, '').replace('_config', '');
        if (tenantId !== DEFAULT_TENANT.id && tenantId !== 'tenant-apex-main' && deletedIds.has(tenantId)) {
          purgeTenantLocalStorageKeys(tenantId);
          continue;
        }
        if (!map.has(tenantId)) {
          try {
            const rawCfg = localStorage.getItem(k);
            if (rawCfg) {
              const cfg = JSON.parse(rawCfg);
              const parts = tenantId.replace('tenant-', '').split('-');
              const slug = parts.length > 1 && !isNaN(Number(parts[parts.length - 1]))
                ? parts.slice(0, -1).join('-')
                : parts.join('-');

              map.set(tenantId, {
                id: tenantId,
                companyName: cfg.companyName || slug,
                slug: slug || 'company',
                contactEmail: cfg.email || '',
                contactPhone: cfg.phone || '',
                currencySymbol: cfg.currencySymbol || getDefaultCurrencyForCountry(cfg.country) || '$',
                country: cfg.country || '',
                subscription: {
                  plan: 'free_trial',
                  status: 'trialing',
                  trialStartedAt: new Date().toISOString(),
                  trialEndsAt: new Date(Date.now() + 7 * 86400000).toISOString(),
                  monthlyPrice: 19.90,
                  currency: 'USD',
                  paymentMethodStatus: 'pending_setup',
                },
                createdAt: new Date().toISOString(),
                ownerUserId: `usr-${slug}-admin`,
                isActive: true,
              });
            }
          } catch (e) {
            console.warn('Could not reconstruct tenant from config:', e);
          }
        }
      }
    }

    // Enforce master tenant brand & email
    const apexMain = map.get(DEFAULT_TENANT.id) || DEFAULT_TENANT;
    map.set(DEFAULT_TENANT.id, {
      ...apexMain,
      id: DEFAULT_TENANT.id,
      companyName: 'Apex Developer',
      slug: 'apex-developer',
      contactEmail: 'support@apexstox.com',
    });

    return persistTenantsLocal(Array.from(map.values()));
  } catch {
    return INITIAL_TENANTS;
  }
}

function loadFromStorage<T>(key: string, fallback: T): T {
  try {
    const item = localStorage.getItem(STORAGE_KEY_PREFIX + key);
    return item ? JSON.parse(item) : fallback;
  } catch (err) {
    console.error(`Failed to load ${key} from storage:`, err);
    return fallback;
  }
}

export function isForeignUser(u: User): boolean {
  if (!u) return true;
  // Any user explicitly created under Master Tenant (tenant-apex-main) is NEVER foreign
  if (u.tenantId === DEFAULT_TENANT.id || u.tenantId === 'tenant-apex-main') {
    return false;
  }
  // Any user explicitly created under a different client tenant is foreign to Master Tenant
  if (u.tenantId && u.tenantId !== DEFAULT_TENANT.id && u.tenantId !== 'tenant-apex-main') {
    return true;
  }
  return false;
}

export function sanitizeAndRecoverApexUsers(existingUsers?: User[]): User[] {
  const recovered: User[] = [];
  const seenUsernames = new Set<string>();
  const deletedIds = getTenantDeletedRecordIds(DEFAULT_TENANT.id);

  const addUserIfValid = (u: User) => {
    if (!u || !u.username) return;
    const norm = u.username.trim().toLowerCase();
    const isCoreAdmin = norm === 'admin' || u.id === 'usr-admin-1';
    if (!isCoreAdmin && u.id && deletedIds.has(u.id)) return;
    if (isForeignUser(u)) return;
    if (seenUsernames.has(norm)) return;
    seenUsernames.add(norm);
    const hasCustomOrHashedPass = typeof u.password === 'string' && u.password.trim().length > 0;
    recovered.push({
      ...u,
      password: isCoreAdmin
        ? hasCustomOrHashedPass
          ? u.password
          : ''
        : u.password,
      tenantId: u.tenantId || DEFAULT_TENANT.id,
      role: normalizeRole(u.role),
      isDeleted: isCoreAdmin ? false : (u.isDeleted ?? false),
    });
  };

  // 1. Always ensure Master Super Admin is present (preserving updatedAt, profile, site scopes & credential hash)
  const existingCoreAdmin = Array.isArray(existingUsers)
    ? existingUsers.find(
        (u) => u && (u.id === 'usr-admin-1' || (u.username || '').trim().toLowerCase() === 'admin')
      )
    : undefined;
  const existingCorePass =
    typeof existingCoreAdmin?.password === 'string' && existingCoreAdmin.password.trim().length > 0
      ? existingCoreAdmin.password
      : '';
  const adminUser: User = {
    ...(existingCoreAdmin || {}),
    id: 'usr-admin-1',
    username: 'admin',
    fullName: existingCoreAdmin?.fullName?.trim() || 'Sasith Dissanayake',
    email: existingCoreAdmin?.email,
    siteId: 'all',
    role: 'Super Admin Central',
    password: existingCorePass,
    createdAt: existingCoreAdmin?.createdAt || '2026-01-01T00:00:00.000Z',
    ...(existingCoreAdmin?.updatedAt ? { updatedAt: existingCoreAdmin.updatedAt } : {}),
    isDeleted: false,
    tenantId: DEFAULT_TENANT.id,
  };
  addUserIfValid(adminUser);

  // 2. Filter existing candidates passed to function
  if (Array.isArray(existingUsers)) {
    for (const u of existingUsers) {
      addUserIfValid(u);
    }
  }

  return recovered;
}

export function sanitizeTenantUsers(tenantId: string, rawUsers: User[], _allTenants: Tenant[]): User[] {
  if (!Array.isArray(rawUsers)) return [];
  const isMaster = tenantId === DEFAULT_TENANT.id || tenantId === 'tenant-apex-main';

  if (isMaster) {
    return sanitizeAndRecoverApexUsers(rawUsers);
  }

  const deletedIds = getTenantDeletedRecordIds(tenantId);
  const seen = new Set<string>();
  return rawUsers.filter((u) => {
    if (!u || !u.username) return false;
    const uName = (u.username || '').trim().toLowerCase();
    const uId = (u.id || '').toLowerCase();
    const isPrimaryOwner = uId.endsWith('-admin');

    if (!isPrimaryOwner && u.id && deletedIds.has(u.id)) {
      return false;
    }

    // 1. If user explicitly belongs to this tenantId, keep them
    if (u.tenantId === tenantId) {
      if (seen.has(uName)) return false;
      seen.add(uName);
      return true;
    }

    // 2. If user explicitly specifies a different tenantId, exclude them
    if (u.tenantId && u.tenantId !== tenantId) {
      return false;
    }

    // 3. Exclude Master Developer Super Admin ('admin') from client workspace lists
    if (uName === 'admin' || uId === 'usr-admin-1') {
      return false;
    }

    if (seen.has(uName)) return false;
    seen.add(uName);
    return true;
  });
}

export function sanitizeTenantSites(tenantId: string, rawSites: Site[], allTenants: Tenant[]): Site[] {
  const isMaster = tenantId === DEFAULT_TENANT.id || tenantId === 'tenant-apex-main';
  const deletedIds = getTenantDeletedRecordIds(tenantId);
  const baseList = Array.isArray(rawSites) ? rawSites : [];

  const filtered = filterPostFlushRecords(tenantId, 'sites', baseList).filter((s) => {
    if (!s || !s.id || !s.name) return false;
    const isMain =
      s.isMainWarehouse === true ||
      s.id === 'site-main' ||
      (typeof s.id === 'string' && s.id.endsWith('-main'));
    if (!isMain && deletedIds.has(s.id)) return false;
    if (isMaster && (s.id.includes('civilect') || s.name.toLowerCase().includes('civilect'))) {
      return false;
    }
    return true;
  });

  const seenIds = new Set<string>();
  const deduped: Site[] = [];
  for (const s of filtered) {
    const isMain =
      s.isMainWarehouse === true ||
      s.id === 'site-main' ||
      (typeof s.id === 'string' && s.id.endsWith('-main'));
    if (seenIds.has(s.id)) continue;
    seenIds.add(s.id);
    const cleanedSupName =
      (s.supervisorName || '').trim().toLowerCase() === 'arthur vance'
        ? isMaster && isMain
          ? 'Sasith Dissanayake'
          : ''
        : s.supervisorName;
    deduped.push(
      isMain
        ? { ...s, supervisorName: cleanedSupName, isMainWarehouse: true, isDeleted: false }
        : { ...s, supervisorName: cleanedSupName }
    );
  }

  const hasMainWarehouse = deduped.some((s) => s.isMainWarehouse === true);
  if (!hasMainWarehouse) {
    if (isMaster) {
      const masterMain: Site = {
        ...INITIAL_SITES[0],
        isMainWarehouse: true,
        isDeleted: false,
      };
      deduped.unshift(masterMain);
    } else {
      const tObj = (allTenants || []).find((t) => t && t.id === tenantId);
      const slug =
        tObj?.slug ||
        tenantId.replace(/^tenant-/, '').replace(/-\d+$/, '') ||
        'main';
      const companyName = tObj?.companyName || 'Company';
      const tenantMainSite: Site = {
        id: `site-${slug}-main`,
        name: 'Central Main Warehouse',
        isMainWarehouse: true,
        supervisorName: 'Warehouse Manager',
        location: `${companyName} Logistics Yard`,
        contactNumber: tObj?.contactPhone || '',
        createdAt: tObj?.createdAt || '2026-11-01T00:00:00.000Z',
        isDeleted: false,
      };
      deduped.unshift(tenantMainSite);
    }
  }

  // Always ensure Main Warehouse is positioned first
  return deduped.sort((a, b) => {
    if (a.isMainWarehouse && !b.isMainWarehouse) return -1;
    if (!a.isMainWarehouse && b.isMainWarehouse) return 1;
    return 0;
  });
}

function findMatchingTenantsBySlug(tenantsList: Tenant[], slugOrId: string): Tenant[] {
  const clean = slugOrId.trim().toLowerCase();
  const cleanAlphaNum = clean.replace(/[^a-z0-9]/g, '');
  const deletedIds = getDeletedTenantIds();
  const matches = tenantsList.filter(
    (t) =>
      t &&
      t.id &&
      (t.id === DEFAULT_TENANT.id || !deletedIds.has(t.id)) &&
      (t.id.toLowerCase() === clean ||
        t.slug?.toLowerCase() === clean ||
        t.companyName?.toLowerCase() === clean ||
        (cleanAlphaNum && t.slug?.toLowerCase().replace(/[^a-z0-9]/g, '') === cleanAlphaNum))
  );
  // Sort newest created first so if duplicate company slugs exist, the most recent workspace is prioritized
  return matches.sort((a, b) => {
    const timeA = a.createdAt ? new Date(a.createdAt).getTime() : 0;
    const timeB = b.createdAt ? new Date(b.createdAt).getTime() : 0;
    return timeB - timeA;
  });
}

export const StockProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const [tenants, setTenants] = useState<Tenant[]>(() => {
    return getAllSavedTenants();
  });
  const tenantsRef = useRef<Tenant[]>(tenants);
  useEffect(() => {
    tenantsRef.current = tenants;
  }, [tenants]);

  // Global Platform Subscription Pricing & Landing Videos State (synced across Landing Page, Owner Panel & Tenant Modals)
  const [platformPricing, setPlatformPricing] = useState<PlatformPricingConfig>(() => {
    try {
      const raw = localStorage.getItem('apex_platform_pricing_config_v1');
      if (raw) {
        const parsed = JSON.parse(raw);
        const metrics = computePlatformPricingMetrics(parsed);
        return {
          ...DEFAULT_PLATFORM_PRICING,
          ...parsed,
          monthlyPrice: metrics.monthlyPrice,
          annualPrice: metrics.annualPrice,
          trialDays: metrics.trialDays,
          includedSiteBranches: metrics.includedSiteBranches,
          extraSiteMonthlyPrice: metrics.extraSiteMonthlyPrice,
          landingVideos: normalizeLandingVideos(parsed.landingVideos),
          tutorialVideos: normalizeTutorialVideos(parsed.tutorialVideos),
        };
      }
    } catch {
      // Fallback to default pricing
    }
    return DEFAULT_PLATFORM_PRICING;
  });

  const platformPricingRef = useRef<PlatformPricingConfig>(platformPricing);
  platformPricingRef.current = platformPricing;

  const [isFirebaseSignedIn, setIsFirebaseSignedIn] = useState<boolean>(() =>
    Boolean(firebaseAuth.currentUser)
  );
  const isMasterOwnerRef = useRef<boolean>(false);
  const hasHydratedRemoteTenantsRef = useRef<boolean>(false);

  useEffect(() => {
    return onFirebaseAuthStateChanged((signedIn) => {
      setIsFirebaseSignedIn(signedIn);
    });
  }, []);

  useEffect(() => {
    if (!isFirebaseSignedIn || !firebaseAuth.currentUser) return;

    const applyRemotePricing = (remotePricing: PlatformPricingConfig) => {
      if (remotePricing && typeof remotePricing.monthlyPrice === 'number') {
        const metrics = computePlatformPricingMetrics(remotePricing);
        const normalized: PlatformPricingConfig = {
          ...DEFAULT_PLATFORM_PRICING,
          ...remotePricing,
          monthlyPrice: metrics.monthlyPrice,
          annualPrice: metrics.annualPrice,
          trialDays: metrics.trialDays,
          includedSiteBranches: metrics.includedSiteBranches,
          extraSiteMonthlyPrice: metrics.extraSiteMonthlyPrice,
          landingVideos: normalizeLandingVideos(remotePricing.landingVideos),
          tutorialVideos: normalizeTutorialVideos(remotePricing.tutorialVideos),
        };
        setPlatformPricing(normalized);
        try {
          localStorage.setItem('apex_platform_pricing_config_v1', JSON.stringify(normalized));
          sessionStorage.setItem('apex_platform_pricing_fetched_at_v1', String(Date.now()));
          if (
            normalized.bankUpdatedAt ||
            normalized.bankName ||
            normalized.bankAccountNumber ||
            normalized.bankQrImage
          ) {
            localStorage.setItem(
              'apex_master_bank_config_v1',
              JSON.stringify({
                bankName: normalized.bankName || '',
                bankAccountName: normalized.bankAccountName || '',
                bankAccountNumber: normalized.bankAccountNumber || '',
                bankBranchSwift: normalized.bankBranchSwift || '',
                bankQrImage: normalized.bankQrImage || '',
                usdToLkrRate: normalized.usdToLkrRate || 300,
                bankUpdatedAt: normalized.bankUpdatedAt || normalized.updatedAt || '',
              })
            );
          }
        } catch {}
      }
    };

    fetchPlatformPricingFromFirebase()
      .then((remotePricing) => {
        if (remotePricing) {
          applyRemotePricing(remotePricing);

          // One-time cloud backfill if legacy bank details exist locally/on master config before cloud bank sync was added (Master Owner only)
          const remoteHasBank = Boolean(
            remotePricing.bankUpdatedAt ||
              remotePricing.bankName ||
              remotePricing.bankAccountNumber ||
              remotePricing.bankQrImage
          );
          if (!remoteHasBank && isMasterOwnerRef.current) {
            try {
              const rawMaster = localStorage.getItem('apex_master_bank_config_v1');
              const parsedMaster = rawMaster ? JSON.parse(rawMaster) : null;
              if (
                parsedMaster &&
                (parsedMaster.bankName || parsedMaster.bankAccountNumber || parsedMaster.bankQrImage)
              ) {
                const backfilled: PlatformPricingConfig = {
                  ...DEFAULT_PLATFORM_PRICING,
                  ...remotePricing,
                  bankName: parsedMaster.bankName || '',
                  bankAccountName: parsedMaster.bankAccountName || '',
                  bankAccountNumber: parsedMaster.bankAccountNumber || '',
                  bankBranchSwift: parsedMaster.bankBranchSwift || '',
                  bankQrImage: parsedMaster.bankQrImage || '',
                  usdToLkrRate: Number(parsedMaster.usdToLkrRate) || 300,
                  bankUpdatedAt: new Date().toISOString(),
                };
                setPlatformPricing(backfilled);
                if (isMasterOwnerFirebaseSession()) {
                  writePlatformPricingToFirebase(backfilled).catch(() => {});
                }
              }
            } catch {}
          }
        }
      })
      .catch(() => {});

    const unsubscribe = subscribeToFirebasePlatformPricing(
      (remotePricing) => applyRemotePricing(remotePricing),
      () => {}
    );

    return () => {
      unsubscribe();
    };
  }, [isFirebaseSignedIn]);

  const [currentTenantId, setCurrentTenantId] = useState<string>(() => {
    try {
      const deletedIds = getDeletedTenantIds();
      const loadedTenants = getAllSavedTenants();
      const urlParams = new URLSearchParams(window.location.search);
      const wsSlug = urlParams.get('workspace');
      if (wsSlug) {
        const matches = findMatchingTenantsBySlug(loadedTenants, wsSlug);
        if (matches.length > 0) {
          localStorage.setItem(STORAGE_KEY_PREFIX + 'current_tenant_id', matches[0].id);
          return matches[0].id;
        }
      }
      const storedId = localStorage.getItem(STORAGE_KEY_PREFIX + 'current_tenant_id');
      if (storedId === 'tenant-comtec-main' || (storedId && deletedIds.has(storedId))) {
        localStorage.setItem(STORAGE_KEY_PREFIX + 'current_tenant_id', DEFAULT_TENANT.id);
        return DEFAULT_TENANT.id;
      }
      return storedId || DEFAULT_TENANT.id;
    } catch {
      return DEFAULT_TENANT.id;
    }
  });

  // SaaS Tenant Preview State (declared early so activeTenantId can drive all workspace data & links)
  const [previewTenantId, setPreviewTenantId] = useState<string | null>(null);
  const activeTenantId = useMemo(() => previewTenantId || currentTenantId, [previewTenantId, currentTenantId]);

  const currentTenantIdRef = useRef<string>(activeTenantId);
  const loadedTenantIdRef = useRef<string>(activeTenantId);
  const isFlushingRef = useRef<boolean>(false);
  // Tracks which tenantIds have completed initial Firebase hydration so empty local state never overwrites remote data
  const hydratedTenantsRef = useRef<Set<string>>(new Set());
  const isHydratingTenantRef = useRef<boolean>(false);
  const hydrationSeqRef = useRef<number>(0);
  // Synchronous transaction lock preventing rapid double-click / duplicate same-tick submissions (e.g., double returns, double settlements, double issues)
  const inFlightTxLockRef = useRef<Map<string, number>>(new Map());
  const assertNotDuplicateSubmission = (lockKey: string, windowMs = 1500) => {
    const now = Date.now();
    const map = inFlightTxLockRef.current;
    // Prune expired lock keys lazily
    if (map.size > 60) {
      map.forEach((ts, key) => {
        if (now - ts > 10000) map.delete(key);
      });
    }
    const prevTs = map.get(lockKey);
    if (prevTs !== undefined && now - prevTs < windowMs) {
      throw new Error(
        'Duplicate submission blocked: this transaction was just processed. Please wait a moment and verify the updated stock balance.'
      );
    }
    map.set(lockKey, now);
  };

  useEffect(() => {
    currentTenantIdRef.current = activeTenantId;
  }, [activeTenantId]);

  // Auto-switch workspace if ?workspace=slug is present in URL (using local storage; only Master Owner fetches saasTenants from RTDB)
  useEffect(() => {
    if (typeof window !== 'undefined') {
      const urlParams = new URLSearchParams(window.location.search);
      const wsSlug = urlParams.get('workspace');
      if (wsSlug) {
        const allList = tenants.length > 0 ? tenants : getAllSavedTenants();
        let matches = findMatchingTenantsBySlug(allList, wsSlug);

        if (matches.length === 0) {
          const fresh = getAllSavedTenants();
          matches = findMatchingTenantsBySlug(fresh, wsSlug);
          if (matches.length > 0) {
            setTenants(fresh);
          } else if (isFirebaseSignedIn && isMasterOwnerRef.current) {
            fetchTenantsFromFirebase().then((remoteList) => {
              if (remoteList && remoteList.length > 0) {
                const deletedIds = getDeletedTenantIds();
                const merged = persistTenantsLocal(
                  remoteList.filter((t) => t && t.id && (t.id === DEFAULT_TENANT.id || !deletedIds.has(t.id)))
                );
                tenantsRef.current = merged;
                setTenants(merged);
              }
            });
          }
        }

        // Only auto-switch if current active tenant does not already match the requested workspace slug
        const alreadyMatches = matches.some((m) => m.id === currentTenantIdRef.current);
        if (matches.length > 0 && !alreadyMatches) {
          const target = matches[0];
          setCurrentTenantId(target.id);
          currentTenantIdRef.current = target.id;
          try {
            localStorage.setItem(STORAGE_KEY_PREFIX + 'current_tenant_id', target.id);
          } catch {}
          loadTenantStateIntoMemory(target.id);
        }
      }
    }
  }, [tenants, isFirebaseSignedIn]);

  // Helper to safely merge local and remote collections by ID, respecting updatedAt timestamps and workflow status progression
  const mergeListsById = <T extends { id: string; updatedAt?: string }>(localList: T[], remoteList: T[]): T[] => {
    const getStatusRank = (obj: any): number => {
      const s = obj?.status;
      if (s === 'Accepted' || s === 'Rejected') return 3;
      if (s === 'Approved / In-Transit') return 2;
      if (s === 'Pending Approval' || s === 'Pending Admin Review') return 1;
      return 0;
    };
    const getEffectiveTimeMs = (obj: any): number => {
      const candidates = [
        obj?.updatedAt,
        obj?.lastEditedAt,
        obj?.deletedAt,
        obj?.permanentConfirmedAt,
        obj?.temporaryAssignedAt,
        obj?.acceptanceDate,
        obj?.approvalDate,
        obj?.requestedDate,
        obj?.createdAt,
      ];
      let maxMs = 0;
      for (const ts of candidates) {
        if (!ts) continue;
        const ms = new Date(ts).getTime();
        if (!Number.isNaN(ms) && ms > maxMs) {
          maxMs = ms;
        }
      }
      return maxMs;
    };

    const map = new Map<string, T>();
    (remoteList || []).forEach((item) => {
      if (item && item.id) map.set(item.id, item);
    });
    (localList || []).forEach((item) => {
      if (item && item.id) {
        const existing = map.get(item.id);
        if (!existing) {
          map.set(item.id, item);
        } else {
          const remoteRank = getStatusRank(existing);
          const localRank = getStatusRank(item);
          if (localRank !== remoteRank) {
            map.set(item.id, localRank > remoteRank ? { ...existing, ...item } : { ...item, ...existing });
          } else {
            const remoteMs = getEffectiveTimeMs(existing);
            const localMs = getEffectiveTimeMs(item);
            if (remoteMs !== localMs) {
              map.set(item.id, remoteMs > localMs ? { ...item, ...existing } : { ...existing, ...item });
            } else {
              // When timestamps match or are absent, prefer cloud remote state so stale local caches never override synced updates
              map.set(item.id, { ...item, ...existing });
            }
          }
        }
      }
    });
    return Array.from(map.values());
  };

  // Purges any pre-flush records in React state & localStorage when a newer flushMeta is discovered from Firebase
  const applyRemoteFlushBarrier = (targetTenantId: string, remoteMeta: FlushMeta) => {
    const localMeta = getTenantFlushMeta(targetTenantId);
    if (localMeta && localMeta.flushedAtMs >= remoteMeta.flushedAtMs) {
      return;
    }
    const localRestore = getTenantRestoreMeta(targetTenantId);
    if (localRestore && localRestore.restoredAtMs >= remoteMeta.flushedAtMs) {
      // Never let a stale older cloud flushMeta wipe a newer backup restore on this device
      return;
    }
    saveTenantFlushMetaLocal(targetTenantId, remoteMeta);
    clearPendingFirebaseWrites(targetTenantId);
    if (localRestore && localRestore.restoredAtMs < remoteMeta.flushedAtMs) {
      clearTenantRestoreMetaLocal(targetTenantId);
    }

    const isMaster = targetTenantId === DEFAULT_TENANT.id || targetTenantId === 'tenant-apex-main';
    const clearedKeys = [
      'items',
      'teams',
      'projects',
      'mainStockEntries',
      'stockRequests',
      'teamIssues',
      'teamReturns',
      'projectUsages',
      'crossProjectRequests',
      'clientFreeIssues',
      'branchReturns',
      'damagedRestorations',
      'suppliers',
      'clients',
      'purchaseOrders',
      'supplierReturns',
      'serviceRepairs',
      'serializedUnits',
    ];
    clearedKeys.forEach((k) => {
      try {
        localStorage.setItem(getTenantStorageKey(targetTenantId, k), JSON.stringify([]));
        if (isMaster) {
          localStorage.setItem(STORAGE_KEY_PREFIX + k, JSON.stringify([]));
          localStorage.removeItem(`${STORAGE_KEY_PREFIX}tenant-comtec-main_${k}`);
        }
      } catch {}
    });

    if (currentTenantIdRef.current !== targetTenantId) return;

    const wasFlushing = isFlushingRef.current;
    isFlushingRef.current = true;
    setSites((prev) => {
      return sanitizeTenantSites(
        targetTenantId,
        filterPostFlushRecords(targetTenantId, 'sites', prev),
        tenantsRef.current
      );
    });
    setUsers((prev) => {
      const filtered = sanitizeTenantUsers(
        targetTenantId,
        filterPostFlushRecords(targetTenantId, 'users', prev),
        tenantsRef.current
      );
      return filtered;
    });
    setItems((prev) => filterPostFlushRecords(targetTenantId, 'items', prev));
    setTeams((prev) => filterPostFlushRecords(targetTenantId, 'teams', prev));
    setProjects((prev) => filterPostFlushRecords(targetTenantId, 'projects', prev));
    setProjectTypes((prev) => filterPostFlushRecords(targetTenantId, 'projectTypes', prev));
    setMainStockEntries((prev) => filterPostFlushRecords(targetTenantId, 'mainStockEntries', prev));
    setStockRequests((prev) => filterPostFlushRecords(targetTenantId, 'stockRequests', prev));
    setTeamIssues((prev) => filterPostFlushRecords(targetTenantId, 'teamIssues', prev));
    setTeamReturns((prev) => filterPostFlushRecords(targetTenantId, 'teamReturns', prev));
    setProjectUsages((prev) => filterPostFlushRecords(targetTenantId, 'projectUsages', prev));
    setCrossProjectRequests((prev) => filterPostFlushRecords(targetTenantId, 'crossProjectRequests', prev));
    setClientFreeIssues((prev) => filterPostFlushRecords(targetTenantId, 'clientFreeIssues', prev));
    setBranchReturns((prev) => filterPostFlushRecords(targetTenantId, 'branchReturns', prev));
    setDamagedRestorations((prev) => filterPostFlushRecords(targetTenantId, 'damagedRestorations', prev));
    setSuppliers((prev) => filterPostFlushRecords(targetTenantId, 'suppliers', prev));
    setClients((prev) => filterPostFlushRecords(targetTenantId, 'clients', prev));
    setPurchaseOrders((prev) => filterPostFlushRecords(targetTenantId, 'purchaseOrders', prev));
    setSupplierReturns((prev) => filterPostFlushRecords(targetTenantId, 'supplierReturns', prev));
    setServiceRepairs((prev) => filterPostFlushRecords(targetTenantId, 'serviceRepairs', prev));
    setSerializedUnits((prev) => filterPostFlushRecords(targetTenantId, 'serializedUnits', prev));
    setAuditLogs((prev) => filterPostFlushRecords(targetTenantId, 'auditLogs', prev));
    setTimeout(() => {
      if (!wasFlushing) {
        isFlushingRef.current = false;
      }
    }, 150);
  };

  const isApplyingRemoteRef = useRef<boolean>(false);
  const runWithRemoteGuard = (fn: () => void) => {
    isApplyingRemoteRef.current = true;
    try {
      fn();
    } finally {
      setTimeout(() => {
        isApplyingRemoteRef.current = false;
      }, 100);
    }
  };

  const [isAuthenticated, setIsAuthenticated] = useState<boolean>(() => {
    try {
      const savedAuth = localStorage.getItem(STORAGE_KEY_PREFIX + 'is_authenticated');
      return savedAuth === 'true';
    } catch {
      return false;
    }
  });

  // Tracks the last timestamp when static/master reference data was fetched per tenant in-memory
  const lastStaticSyncTimestampRef = useRef<Record<string, number>>({});
  const STATIC_CACHE_TTL_MS = 15 * 1000; // Short in-memory deduplication so page reloads always pull fresh cloud data & tombstones

  // Helper to sync static/master collections (or all collections on forceRefresh) for any tenantId from Firebase RTDB
  // NOTE: Operational collections are already synced by their live onValue listeners (which deliver an immediate initial snapshot),
  // so we do NOT also run get() on operational collections during normal mount/switch — cutting initial downloads by 50%!
  const syncTenantCollectionsFromFirebase = async (
    targetTenantId: string,
    options?: { forceFullRefresh?: boolean; replaceFromCloud?: boolean }
  ): Promise<void> => {
    if (!targetTenantId || isFlushingRef.current || !firebaseAuth.currentUser) return;
    if (targetTenantId !== DEFAULT_TENANT.id && getDeletedTenantIds().has(targetTenantId)) return;

    let effectiveForceFullRefresh = options?.forceFullRefresh === true;
    let effectiveReplaceFromCloud = options?.replaceFromCloud === true;
    const now = Date.now();
    const lastSyncMs = lastStaticSyncTimestampRef.current[targetTenantId] || 0;

    // Only skip rapid back-to-back in-memory re-triggers within 15s; full page reloads always fetch fresh cloud state
    const hasLocalCatalog =
      loadTenantData<Site[]>(targetTenantId, 'sites', []).length > 0 &&
      loadTenantData<User[]>(targetTenantId, 'users', []).length > 0;
    if (!effectiveForceFullRefresh && now - lastSyncMs < STATIC_CACHE_TTL_MS && hasLocalCatalog) {
      hydratedTenantsRef.current.add(targetTenantId);
      return;
    }

    const seq = ++hydrationSeqRef.current;
    isHydratingTenantRef.current = true;
    try {
      // 1. Fetch flushMeta, config (which carries lastRestoredAtMs) AND deletedRecordIds FIRST
      //    All three keys are explicitly whitelisted in database.rules.json!
      const [remoteFlushMeta, remoteConfigMeta, remoteDeletedRecordIds] = await Promise.all([
        fetchTenantDataFromFirebase<FlushMeta>(targetTenantId, 'flushMeta'),
        fetchTenantDataFromFirebase<SystemConfig>(targetTenantId, 'config'),
        fetchTenantDataFromFirebase<string[] | Record<string, any>>(targetTenantId, 'deletedRecordIds'),
      ]);
      if (targetTenantId !== DEFAULT_TENANT.id && getDeletedTenantIds().has(targetTenantId)) return;

      const hadLocalFlushMeta = !!getTenantFlushMeta(targetTenantId);
      const localRestoreMeta = getTenantRestoreMeta(targetTenantId);
      const remoteRestoredAtMs =
        remoteConfigMeta && typeof remoteConfigMeta.lastRestoredAtMs === 'number'
          ? remoteConfigMeta.lastRestoredAtMs
          : 0;
      const hasNewerRestore =
        remoteRestoredAtMs > 0 && (!localRestoreMeta || remoteRestoredAtMs > localRestoreMeta.restoredAtMs);

      const localRestoreNewerThanFlush = !!(
        localRestoreMeta &&
        remoteFlushMeta &&
        typeof remoteFlushMeta.flushedAtMs === 'number' &&
        localRestoreMeta.restoredAtMs > remoteFlushMeta.flushedAtMs
      );

      if (
        remoteFlushMeta &&
        typeof remoteFlushMeta.flushedAtMs === 'number' &&
        !(remoteRestoredAtMs > remoteFlushMeta.flushedAtMs) &&
        !localRestoreNewerThanFlush
      ) {
        applyRemoteFlushBarrier(targetTenantId, remoteFlushMeta);
      } else {
        // Cloud has NO active flush barrier (or this device has a newer local restore).
        // Immediately clear any stale local flushMeta so restored historical records are never filtered out!
        if (hadLocalFlushMeta) {
          clearTenantFlushMetaLocal(targetTenantId);
          effectiveForceFullRefresh = true;
          effectiveReplaceFromCloud = true;
        }
        if (hasNewerRestore && remoteConfigMeta) {
          saveTenantRestoreMetaLocal(targetTenantId, {
            restoreId: `restore-${remoteRestoredAtMs}`,
            restoredAt: remoteConfigMeta.lastRestoredAt || new Date(remoteRestoredAtMs).toISOString(),
            restoredAtMs: remoteRestoredAtMs,
            restoredBy: remoteConfigMeta.lastRestoredBy || 'Super Admin',
            backupId: remoteConfigMeta.lastRestoredBackupId || 'backup',
            backupNumber: remoteConfigMeta.lastRestoredBackupNumber || 0,
            backupName: remoteConfigMeta.lastRestoredBackupName || 'Restored Backup',
          });
          clearTenantFlushMetaLocal(targetTenantId);
          persistTenantDeletedRecordIdsLocal(targetTenantId, new Set<string>());
          effectiveForceFullRefresh = true;
          effectiveReplaceFromCloud = true;
        }
      }

      if (remoteDeletedRecordIds !== null && remoteDeletedRecordIds !== undefined) {
        // Cloud deletedRecordIds is authoritative so unmarking a record or restoring a backup clears stale local tombstones
        replaceTenantDeletedRecordIdsLocal(targetTenantId, remoteDeletedRecordIds);
      } else if (effectiveReplaceFromCloud) {
        persistTenantDeletedRecordIdsLocal(targetTenantId, new Set<string>());
      }

      if (currentTenantIdRef.current !== targetTenantId || isFlushingRef.current) return;

      // Sync is strictly READ-ONLY from Cloud (never auto-uploads stale localStorage back to Firebase).

      const syncUsersTask = fetchTenantDataFromFirebase<User[]>(targetTenantId, 'users').then((remoteUsers) => {
        if (currentTenantIdRef.current !== targetTenantId || isFlushingRef.current) return;
        if (remoteUsers && Array.isArray(remoteUsers) && remoteUsers.length > 0) {
          const cleanRemote = filterPostFlushRecords(targetTenantId, 'users', remoteUsers);
          runWithRemoteGuard(() => {
            setUsers(() => {
              // Authoritative cloud list prevents stale users from older backups/localStorage merging back in
              const merged = sanitizeTenantUsers(targetTenantId, cleanRemote, tenantsRef.current);
              saveTenantDataLocalOnly(targetTenantId, 'users', merged);
              return merged;
            });
          });
        } else {
          runWithRemoteGuard(() => {
            setUsers((prev) => {
              const cleanPrev = sanitizeTenantUsers(
                targetTenantId,
                filterPostFlushRecords(targetTenantId, 'users', prev),
                tenantsRef.current
              );
              saveTenantDataLocalOnly(targetTenantId, 'users', cleanPrev);
              return cleanPrev;
            });
          });
        }
      });

      const syncSitesTask = fetchTenantDataFromFirebase<Site[]>(targetTenantId, 'sites').then((remoteSites) => {
        if (currentTenantIdRef.current !== targetTenantId || isFlushingRef.current) return;
        const remoteList = Array.isArray(remoteSites) ? remoteSites : [];
        const cleanRemote = filterPostFlushRecords(targetTenantId, 'sites', remoteList);
        if (cleanRemote.length > 0 || effectiveReplaceFromCloud) {
          runWithRemoteGuard(() => {
            setSites(() => {
              // Authoritative cloud list prevents old branches from prior backups merging into the current restore
              const finalSites = sanitizeTenantSites(targetTenantId, cleanRemote, tenantsRef.current);
              saveTenantDataLocalOnly(targetTenantId, 'sites', finalSites);
              return finalSites;
            });
          });
        }
      });

      const syncConfigTask = Promise.resolve(remoteConfigMeta).then((remoteConfig) => {
        if (currentTenantIdRef.current !== targetTenantId || isFlushingRef.current) return;
        if (remoteConfig && remoteConfig.companyName) {
          runWithRemoteGuard(() => {
            setConfig((prev) => {
              const localMs = prev?.updatedAt ? new Date(prev.updatedAt).getTime() : 0;
              const remoteMs = remoteConfig?.updatedAt ? new Date(remoteConfig.updatedAt).getTime() : 0;
              const merged = effectiveReplaceFromCloud
                ? { ...prev, ...remoteConfig }
                : localMs > 0 && (remoteMs === 0 || localMs > remoteMs)
                ? { ...remoteConfig, ...prev }
                : { ...prev, ...remoteConfig };
              saveTenantDataLocalOnly(targetTenantId, 'config', merged);
              if (merged.activeTemplateId && typeof merged.activeTemplateId === 'string') {
                setActiveTemplateIdState(merged.activeTemplateId);
                saveTenantDataLocalOnly(targetTenantId, 'activeTemplateId', merged.activeTemplateId);
              }
              return merged;
            });
          });
        }
      });

      const syncCollection = <T extends { id: string }>(
        key: string,
        setter: React.Dispatch<React.SetStateAction<T[]>>
      ): Promise<void> => {
        return fetchTenantDataFromFirebase<T[]>(targetTenantId, key).then((remote) => {
          if (currentTenantIdRef.current !== targetTenantId || isFlushingRef.current) return;
          // `remote === null` indicates network/permission failure — preserve local state on error
          if (remote === null) return;
          // Do not overwrite locally pending/in-flight writes with an older cloud snapshot unless explicitly restoring
          if (!effectiveReplaceFromCloud && isFirebaseWritePendingOrInFlight(targetTenantId, key)) {
            return;
          }
          const cleanRemote =
            Array.isArray(remote) && remote.length > 0
              ? filterPostFlushRecords(targetTenantId, key, remote)
              : ([] as T[]);
          runWithRemoteGuard(() => {
            setter((prev) => {
              // Never let a brief echo wipe an unconfirmed local write
              if (
                !effectiveReplaceFromCloud &&
                cleanRemote.length === 0 &&
                Array.isArray(prev) &&
                prev.length > 0 &&
                hasUnconfirmedFirebaseWrite(targetTenantId, key)
              ) {
                const safePrev = filterPostFlushRecords(targetTenantId, key, prev);
                if (safePrev.length > 0) {
                  return safePrev;
                }
              }
              saveTenantDataLocalOnly(targetTenantId, key, cleanRemote);
              return cleanRemote;
            });
          });
        });
      };

      // Master, Reference & Core Operational Collections fetched via one-time get() on mount/reload
      // so Purchase Orders, Main Stock Receipts, Stock Requests, Service Repairs, and Serialized Units
      // always hydrate immediately even if WebSocket onValue is delayed or localStorage was cleared.
      const tasks: Promise<void>[] = [
        syncUsersTask,
        syncSitesTask,
        syncConfigTask,
        syncCollection<Item>('items', setItems),
        syncCollection<ProjectType>('projectTypes', setProjectTypes),
        syncCollection<Supplier>('suppliers', setSuppliers),
        syncCollection<Client>('clients', setClients),
        syncCollection<PurchaseOrder>('purchaseOrders', setPurchaseOrders),
        syncCollection<MainStockEntry>('mainStockEntries', setMainStockEntries),
        syncCollection<StockTransferRequest>('stockRequests', setStockRequests),
        syncCollection<ServiceRepairRecord>('serviceRepairs', setServiceRepairs),
        syncCollection<SerializedUnit>('serializedUnits', (updater) =>
          setSerializedUnits((prev) => {
            const resolved = typeof updater === 'function' ? updater(prev) : updater;
            return normalizeSerializedUnitsList(resolved);
          })
        ),
        syncCollection<AuditLogEntry>('auditLogs', setAuditLogs),
        syncCollection<LetterheadTemplate>('letterheadTemplates', setLetterheadTemplates),
        syncCollection<DigitalSignature>('digitalSignatures', setDigitalSignatures),
        // Only download multi-MB backup archives on mount for Central Super Admins / Master Owner or forced full sync (DB-08);
        // SystemBackupModal also calls refreshBackupsFromCloud() on demand whenever opened.
        ...(effectiveForceFullRefresh ||
        !currentUser ||
        isSuperAdmin(currentUser.role) ||
        currentUser.username === 'admin'
          ? [
              fetchTenantBackupsFromFirebase(targetTenantId).then((remoteBackups) => {
                if (currentTenantIdRef.current !== targetTenantId || isFlushingRef.current) return;
                if (remoteBackups === null) return;
                const cleanRemote = sortAndDedupeBackups(
                  filterPostFlushRecords(targetTenantId, 'backups', remoteBackups)
                );
                runWithRemoteGuard(() => {
                  setBackups((prev) => {
                    if (
                      !effectiveReplaceFromCloud &&
                      cleanRemote.length === 0 &&
                      Array.isArray(prev) &&
                      prev.length > 0 &&
                      hasUnconfirmedFirebaseWrite(targetTenantId, 'backups')
                    ) {
                      return sortAndDedupeBackups(prev);
                    }
                    saveTenantDataLocalOnly(targetTenantId, 'backups', cleanRemote);
                    return cleanRemote;
                  });
                });
              }),
            ]
          : []),
      ];

      // Clean up legacy daily auto-backup artifacts & inactive tenant caches without erasing active tenant's backups
      freeBloatedLocalStorageSpace(targetTenantId);
      try {
        localStorage.removeItem(`apex_daily_auto_snapshot_${targetTenantId}`);
        localStorage.removeItem(`apex_last_daily_backup_date_${targetTenantId}`);
        localStorage.removeItem(`apex_last_daily_backup_time_${targetTenantId}`);
        localStorage.removeItem(`apex_auto_download_daily_pc_${targetTenantId}`);
      } catch {}

      // Download remaining operational collections via get() when explicitly forced (Manual Cloud Sync / Restore)
      if (effectiveForceFullRefresh) {
        tasks.push(
          syncCollection<Team>('teams', setTeams),
          syncCollection<TeamIssue>('teamIssues', setTeamIssues),
          syncCollection<TeamReturn>('teamReturns', setTeamReturns),
          syncCollection<Project>('projects', setProjects),
          syncCollection<ProjectMaterialUsage>('projectUsages', setProjectUsages),
          syncCollection<CrossProjectOverrideRequest>('crossProjectRequests', setCrossProjectRequests),
          syncCollection<ClientFreeIssueEntry>('clientFreeIssues', setClientFreeIssues),
          syncCollection<BranchReturn>('branchReturns', setBranchReturns),
          syncCollection<DamagedStockRestoration>('damagedRestorations', setDamagedRestorations),
          syncCollection<SupplierReturn>('supplierReturns', setSupplierReturns)
        );
      }

      await Promise.allSettled(tasks);

      if (currentTenantIdRef.current === targetTenantId) {
        hydratedTenantsRef.current.add(targetTenantId);
        const finishedMs = Date.now();
        lastStaticSyncTimestampRef.current[targetTenantId] = finishedMs;
        try {
          sessionStorage.setItem(`apex_static_sync_ts_${targetTenantId}`, String(finishedMs));
        } catch {}
      }
    } finally {
      if (hydrationSeqRef.current === seq) {
        isHydratingTenantRef.current = false;
      }
    }
  };

  // Realtime Cloud Data Sync for current active tenant (ONLY attached when authenticated, signed in to Firebase Auth, and scoped strictly to activeTenantId)
  useEffect(() => {
    if (!activeTenantId || !isAuthenticated || !isFirebaseSignedIn || !firebaseAuth.currentUser) return;

    const upsertServerTenantLocally = (freshTenant?: Tenant | null) => {
      if (!freshTenant || !freshTenant.id) return;
      const baseList = tenantsRef.current.length > 0 ? tenantsRef.current : getAllSavedTenants();
      const exists = baseList.some((t) => t.id === freshTenant.id);
      const nextList = exists
        ? baseList.map((t) => (t.id === freshTenant.id ? { ...t, ...freshTenant, subscription: freshTenant.subscription || t.subscription } : t))
        : [...baseList, freshTenant];
      const persisted = persistTenantsLocal(nextList);
      tenantsRef.current = persisted;
      setTenants(persisted);
    };

    const fetchLatestCurrentTenantFromServer = async () => {
      try {
        const token = (await getCurrentFirebaseIdToken()) || getApiSessionToken();
        if (!token) return;
        const res = await fetch('/api/tenants/current', {
          method: 'GET',
          headers: {
            Accept: 'application/json',
            Authorization: `Bearer ${token}`,
            'X-Requested-With': 'XMLHttpRequest',
          },
        });
        const contentType = res.headers.get('content-type') || '';
        if (!res.ok || !contentType.includes('application/json')) return;
        const data = await res.json().catch(() => null);
        if (data?.cloudConnected && data?.tenant) {
          upsertServerTenantLocally(data.tenant as Tenant);
        }
      } catch {
        // Ignore offline/preview network errors
      }
    };

    // Refresh in-memory Bearer token using the active Firebase Auth session ID token (never blind unauthenticated minting)
    if (
      !getApiSessionToken() &&
      currentUser?.id &&
      currentUser.id !== 'usr-admin-1' &&
      currentUser.username !== 'admin'
    ) {
      getCurrentFirebaseIdToken()
        .then((firebaseIdToken) => {
          if (!firebaseIdToken) return;
          return issueWorkspaceSessionToken({
            userId: currentUser.id,
            tenantId: activeTenantId,
            firebaseIdToken,
          });
        })
        .then((res) => {
          if (res?.tenant) {
            upsertServerTenantLocally(res.tenant);
          } else {
            void fetchLatestCurrentTenantFromServer();
          }
        })
        .catch(() => undefined);
    } else if (currentUser?.id && currentUser.id !== 'usr-admin-1' && currentUser.username !== 'admin') {
      // Always pull authoritative subscription status from backend for non-Master workspace sessions
      void fetchLatestCurrentTenantFromServer();
    }

    // 1. One-time get() fetch for Master/Static/Heavy Reference collections (with 5-min session cache)
    syncTenantCollectionsFromFirebase(activeTenantId);

    // 2. Live onValue listeners for active operational workflows, master structure & deletion/flush barriers
    const unsubDeletedRecords = subscribeToFirebaseTenantData<string[] | Record<string, any>>(
      activeTenantId,
      'deletedRecordIds',
      (remoteDeleted) => {
        if (currentTenantIdRef.current === activeTenantId && !isFlushingRef.current) {
          const prevDeleted = getTenantDeletedRecordIds(activeTenantId);
          const deletedSet = replaceTenantDeletedRecordIdsLocal(activeTenantId, remoteDeleted);
          const anyTombstoneRemoved = Array.from(prevDeleted).some((id) => !deletedSet.has(id));
          if (anyTombstoneRemoved && !isHydratingTenantRef.current) {
            // Tombstones were cleared in cloud (e.g. restore or unmark) — refresh cleanly from cloud
            syncTenantCollectionsFromFirebase(activeTenantId, {
              forceFullRefresh: true,
              replaceFromCloud: true,
            }).catch(() => {});
          }
          if (deletedSet.size > 0) {
            const purgeCollection = <T extends { id: string }>(
              key: string,
              setter: React.Dispatch<React.SetStateAction<T[]>>
            ) => {
              setter((prev) => {
                const next = filterPostFlushRecords(activeTenantId, key, prev);
                if (next.length !== prev.length) {
                  saveTenantDataLocalOnly(activeTenantId, key, next);
                }
                return next;
              });
            };
            runWithRemoteGuard(() => {
              setUsers((prev) => {
                const next = sanitizeTenantUsers(
                  activeTenantId,
                  filterPostFlushRecords(activeTenantId, 'users', prev),
                  tenantsRef.current
                );
                saveTenantDataLocalOnly(activeTenantId, 'users', next);
                return next;
              });
              setSites((prev) => {
                const next = sanitizeTenantSites(activeTenantId, prev, tenantsRef.current);
                saveTenantDataLocalOnly(activeTenantId, 'sites', next);
                return next;
              });
              purgeCollection<Item>('items', setItems);
              purgeCollection<Team>('teams', setTeams);
              purgeCollection<Project>('projects', setProjects);
              purgeCollection<ProjectType>('projectTypes', setProjectTypes);
              purgeCollection<MainStockEntry>('mainStockEntries', setMainStockEntries);
              purgeCollection<StockTransferRequest>('stockRequests', setStockRequests);
              purgeCollection<TeamIssue>('teamIssues', setTeamIssues);
              purgeCollection<TeamReturn>('teamReturns', setTeamReturns);
              purgeCollection<ProjectMaterialUsage>('projectUsages', setProjectUsages);
              purgeCollection<CrossProjectOverrideRequest>('crossProjectRequests', setCrossProjectRequests);
              purgeCollection<ClientFreeIssueEntry>('clientFreeIssues', setClientFreeIssues);
              purgeCollection<BranchReturn>('branchReturns', setBranchReturns);
              purgeCollection<DamagedStockRestoration>('damagedRestorations', setDamagedRestorations);
              purgeCollection<Supplier>('suppliers', setSuppliers);
              purgeCollection<Client>('clients', setClients);
              purgeCollection<PurchaseOrder>('purchaseOrders', setPurchaseOrders);
              purgeCollection<SupplierReturn>('supplierReturns', setSupplierReturns);
              purgeCollection<ServiceRepairRecord>('serviceRepairs', setServiceRepairs);
              purgeCollection<SerializedUnit>('serializedUnits', setSerializedUnits);
              purgeCollection<LetterheadTemplate>('letterheadTemplates', setLetterheadTemplates);
              purgeCollection<DigitalSignature>('digitalSignatures', setDigitalSignatures);
              purgeCollection<StockBackup>('backups', setBackups);
              purgeCollection<AuditLogEntry>('auditLogs', setAuditLogs);
            });
          }
        }
      }
    );

    const unsubFlushMeta = subscribeToFirebaseTenantData<FlushMeta | null>(
      activeTenantId,
      'flushMeta',
      (remoteMeta) => {
        if (currentTenantIdRef.current !== activeTenantId) return;
        if (
          remoteMeta &&
          typeof remoteMeta === 'object' &&
          typeof remoteMeta.flushedAtMs === 'number'
        ) {
          applyRemoteFlushBarrier(activeTenantId, remoteMeta);
        } else if (remoteMeta === null) {
          // Flush barrier was explicitly cleared in cloud (e.g., backup restore on another device).
          // Immediately remove local flushMeta and pull all restored collections in real time!
          if (getTenantFlushMeta(activeTenantId)) {
            clearTenantFlushMetaLocal(activeTenantId);
            syncTenantCollectionsFromFirebase(activeTenantId, {
              forceFullRefresh: true,
              replaceFromCloud: true,
            }).catch(() => {});
          }
        }
      }
    );

    // Helper for subscribing to active operational tenant collections in real time.
    // Cloud state is authoritative while protecting in-flight / queued local writes from stale echo overwrites.
    const subscribeOperationalCollection = <T extends { id: string; updatedAt?: string }>(
      key: string,
      setter: React.Dispatch<React.SetStateAction<T[]>>
    ) => {
      return subscribeToFirebaseTenantData<T[]>(activeTenantId, key, (remoteList) => {
        if (
          Array.isArray(remoteList) &&
          currentTenantIdRef.current === activeTenantId &&
          !isFlushingRef.current
        ) {
          if (isFirebaseWritePendingOrInFlight(activeTenantId, key)) {
            return;
          }
          runWithRemoteGuard(() => {
            setter((prev) => {
              const filteredRemote = filterPostFlushRecords(activeTenantId, key, remoteList);
              const cleanRemote =
                key === 'backups'
                  ? (sortAndDedupeBackups(filteredRemote) as unknown as T[])
                  : filteredRemote;
              if (
                cleanRemote.length === 0 &&
                Array.isArray(prev) &&
                prev.length > 0 &&
                hasUnconfirmedFirebaseWrite(activeTenantId, key)
              ) {
                const safePrev = filterPostFlushRecords(activeTenantId, key, prev);
                if (safePrev.length > 0) {
                  return safePrev;
                }
              }
              saveTenantDataLocalOnly(activeTenantId, key, cleanRemote);
              return cleanRemote;
            });
          });
        }
      });
    };

    const unsubUsers = subscribeToFirebaseTenantData<User[]>(activeTenantId, 'users', (remoteUsers) => {
      if (
        Array.isArray(remoteUsers) &&
        currentTenantIdRef.current === activeTenantId &&
        !isFlushingRef.current
      ) {
        if (isFirebaseWritePendingOrInFlight(activeTenantId, 'users')) return;
        const cleanRemote = filterPostFlushRecords(activeTenantId, 'users', remoteUsers);
        if (cleanRemote.length === 0) return;
        runWithRemoteGuard(() => {
          setUsers(() => {
            const nextUsers = sanitizeTenantUsers(activeTenantId, cleanRemote, tenantsRef.current);
            saveTenantDataLocalOnly(activeTenantId, 'users', nextUsers);
            return nextUsers;
          });
        });
      }
    });

    const unsubSites = subscribeToFirebaseTenantData<Site[]>(activeTenantId, 'sites', (remoteSites) => {
      if (
        Array.isArray(remoteSites) &&
        currentTenantIdRef.current === activeTenantId &&
        !isFlushingRef.current
      ) {
        if (isFirebaseWritePendingOrInFlight(activeTenantId, 'sites')) return;
        const cleanRemote = filterPostFlushRecords(activeTenantId, 'sites', remoteSites);
        if (cleanRemote.length === 0) return;
        runWithRemoteGuard(() => {
          setSites(() => {
            // Authoritative replacement ensures branches from earlier backups NEVER merge into the active backup
            const nextSites = sanitizeTenantSites(activeTenantId, cleanRemote, tenantsRef.current);
            saveTenantDataLocalOnly(activeTenantId, 'sites', nextSites);
            return nextSites;
          });
        });
      }
    });

    const unsubConfig = subscribeToFirebaseTenantData<SystemConfig>(activeTenantId, 'config', (remoteConfig) => {
      if (
        remoteConfig &&
        typeof remoteConfig === 'object' &&
        remoteConfig.companyName &&
        currentTenantIdRef.current === activeTenantId &&
        !isFlushingRef.current
      ) {
        if (isFirebaseWritePendingOrInFlight(activeTenantId, 'config')) return;
        // Real-time Backup Restore detection via whitelisted config.lastRestoredAtMs
        // Guard against an older restore timestamp overwriting a newer Flush barrier!
        if (typeof remoteConfig.lastRestoredAtMs === 'number' && remoteConfig.lastRestoredAtMs > 0) {
          const localRestore = getTenantRestoreMeta(activeTenantId);
          const localFlush = getTenantFlushMeta(activeTenantId);
          const isNewerThanFlush = !localFlush || remoteConfig.lastRestoredAtMs > localFlush.flushedAtMs;
          if (isNewerThanFlush && (!localRestore || remoteConfig.lastRestoredAtMs > localRestore.restoredAtMs)) {
            saveTenantRestoreMetaLocal(activeTenantId, {
              restoreId: `restore-${remoteConfig.lastRestoredAtMs}`,
              restoredAt: remoteConfig.lastRestoredAt || new Date(remoteConfig.lastRestoredAtMs).toISOString(),
              restoredAtMs: remoteConfig.lastRestoredAtMs,
              restoredBy: remoteConfig.lastRestoredBy || 'Super Admin',
              backupId: remoteConfig.lastRestoredBackupId || 'backup',
              backupNumber: remoteConfig.lastRestoredBackupNumber || 0,
              backupName: remoteConfig.lastRestoredBackupName || 'Restored Backup',
            });
            clearTenantFlushMetaLocal(activeTenantId);
            persistTenantDeletedRecordIdsLocal(activeTenantId, new Set<string>());
            syncTenantCollectionsFromFirebase(activeTenantId, {
              forceFullRefresh: true,
              replaceFromCloud: true,
            }).catch(() => {});
          }
        }
        runWithRemoteGuard(() => {
          setConfig((prev) => {
            const merged = { ...prev, ...remoteConfig };
            saveTenantDataLocalOnly(activeTenantId, 'config', merged);
            return merged;
          });
          if (remoteConfig.activeTemplateId && typeof remoteConfig.activeTemplateId === 'string') {
            setActiveTemplateIdState(remoteConfig.activeTemplateId);
            saveTenantDataLocalOnly(activeTenantId, 'activeTemplateId', remoteConfig.activeTemplateId);
          }
        });
      }
    });

    const unsubItems = subscribeOperationalCollection<Item>('items', setItems);
    const unsubProjectTypes = subscribeOperationalCollection<ProjectType>('projectTypes', setProjectTypes);
    const unsubTeams = subscribeOperationalCollection<Team>('teams', setTeams);
    const unsubProjects = subscribeOperationalCollection<Project>('projects', setProjects);
    const unsubMainEntries = subscribeOperationalCollection<MainStockEntry>('mainStockEntries', setMainStockEntries);
    const unsubStockRequests = subscribeOperationalCollection<StockTransferRequest>('stockRequests', setStockRequests);
    const unsubTeamIssues = subscribeOperationalCollection<TeamIssue>('teamIssues', setTeamIssues);
    const unsubTeamReturns = subscribeOperationalCollection<TeamReturn>('teamReturns', setTeamReturns);
    const unsubProjectUsages = subscribeOperationalCollection<ProjectMaterialUsage>('projectUsages', setProjectUsages);
    const unsubCrossRequests = subscribeOperationalCollection<CrossProjectOverrideRequest>('crossProjectRequests', setCrossProjectRequests);
    const unsubClientFreeIssues = subscribeOperationalCollection<ClientFreeIssueEntry>('clientFreeIssues', setClientFreeIssues);
    const unsubBranchReturns = subscribeOperationalCollection<BranchReturn>('branchReturns', setBranchReturns);
    const unsubRestorations = subscribeOperationalCollection<DamagedStockRestoration>('damagedRestorations', setDamagedRestorations);
    const unsubSuppliers = subscribeOperationalCollection<Supplier>('suppliers', setSuppliers);
    const unsubClients = subscribeOperationalCollection<Client>('clients', setClients);
    const unsubPOs = subscribeOperationalCollection<PurchaseOrder>('purchaseOrders', setPurchaseOrders);
    const unsubSupplierReturns = subscribeOperationalCollection<SupplierReturn>('supplierReturns', setSupplierReturns);
    const unsubServiceRepairs = subscribeOperationalCollection<ServiceRepairRecord>('serviceRepairs', setServiceRepairs);
    const unsubSerializedUnits = subscribeOperationalCollection<SerializedUnit>('serializedUnits', (updater) =>
      setSerializedUnits((prev) => {
        const resolved = typeof updater === 'function' ? updater(prev) : updater;
        return normalizeSerializedUnitsList(resolved);
      })
    );
    // Heavy archival collections (`auditLogs` up to 2,500 records and multi-MB `backups` snapshots)
    // are intentionally excluded from permanent full-array onValue listeners to prevent massive RTDB egress (DB-08).
    // They hydrate via one-time get() in syncTenantCollectionsFromFirebase() and refresh on-demand via
    // refreshAuditLogsFromCloud() (Audit Trail view) and refreshBackupsFromCloud() (System Backup modal).
    const unsubTemplates = subscribeOperationalCollection<LetterheadTemplate>('letterheadTemplates', setLetterheadTemplates);
    const unsubSignatures = subscribeOperationalCollection<DigitalSignature>('digitalSignatures', setDigitalSignatures);

    return () => {
      if (unsubDeletedRecords) unsubDeletedRecords();
      if (unsubFlushMeta) unsubFlushMeta();
      if (unsubUsers) unsubUsers();
      if (unsubSites) unsubSites();
      if (unsubConfig) unsubConfig();
      if (unsubItems) unsubItems();
      if (unsubProjectTypes) unsubProjectTypes();
      if (unsubTeams) unsubTeams();
      if (unsubProjects) unsubProjects();
      if (unsubMainEntries) unsubMainEntries();
      if (unsubStockRequests) unsubStockRequests();
      if (unsubTeamIssues) unsubTeamIssues();
      if (unsubTeamReturns) unsubTeamReturns();
      if (unsubProjectUsages) unsubProjectUsages();
      if (unsubCrossRequests) unsubCrossRequests();
      if (unsubClientFreeIssues) unsubClientFreeIssues();
      if (unsubBranchReturns) unsubBranchReturns();
      if (unsubRestorations) unsubRestorations();
      if (unsubSuppliers) unsubSuppliers();
      if (unsubClients) unsubClients();
      if (unsubPOs) unsubPOs();
      if (unsubSupplierReturns) unsubSupplierReturns();
      if (unsubServiceRepairs) unsubServiceRepairs();
      if (unsubSerializedUnits) unsubSerializedUnits();
      if (unsubTemplates) unsubTemplates();
      if (unsubSignatures) unsubSignatures();
    };
  }, [activeTenantId, isAuthenticated, isFirebaseSignedIn]);

  // Live `.info/connected` socket monitor + mobile/tablet wake-up & online reconnect synchronization
  useEffect(() => {
    let rtdbSocketConnected = false;
    let hiddenSinceMs = 0;

    const updateLiveConnectedState = () => {
      const browserOnline = typeof navigator === 'undefined' || navigator.onLine !== false;
      setFirebaseConnected(Boolean(isFirebaseSignedIn && firebaseAuth.currentUser && rtdbSocketConnected && browserOnline));
    };

    const runReconnectSync = (forceFull = false) => {
      if (!isAuthenticated || !isFirebaseSignedIn || !firebaseAuth.currentUser) return;
      const targetId = currentTenantIdRef.current || activeTenantId;
      if (!targetId) return;
      reconnectFirebaseRealtime();
      getCurrentFirebaseIdToken()
        .catch(() => null)
        .finally(() => {
          flushPendingFirebaseWrites(targetId)
            .catch(() => 0)
            .finally(() => {
              syncTenantCollectionsFromFirebase(targetId, {
                forceFullRefresh: forceFull,
              }).catch(() => {});
            });
        });
    };

    const unsubConn = subscribeToFirebaseConnection((connected) => {
      const wasDisconnected = !rtdbSocketConnected;
      rtdbSocketConnected = connected;
      updateLiveConnectedState();
      if (connected && wasDisconnected && isAuthenticated && isFirebaseSignedIn && firebaseAuth.currentUser) {
        const targetId = currentTenantIdRef.current || activeTenantId;
        if (targetId) {
          flushPendingFirebaseWrites(targetId)
            .then((flushed) => {
              if (flushed > 0) {
                syncTenantCollectionsFromFirebase(targetId, { forceFullRefresh: true }).catch(() => {});
              }
            })
            .catch(() => {});
        }
      }
    });

    const handleOnline = () => {
      updateLiveConnectedState();
      runReconnectSync(true);
    };

    const handleOffline = () => {
      updateLiveConnectedState();
    };

    const handleVisibilityChange = () => {
      if (typeof document === 'undefined') return;
      if (document.visibilityState === 'hidden') {
        hiddenSinceMs = Date.now();
        return;
      }
      if (document.visibilityState === 'visible') {
        updateLiveConnectedState();
        const awayMs = hiddenSinceMs > 0 ? Date.now() - hiddenSinceMs : 0;
        hiddenSinceMs = 0;
        if (awayMs >= 10_000) {
          runReconnectSync(true);
        }
      }
    };

    updateLiveConnectedState();

    if (typeof window !== 'undefined') {
      window.addEventListener('online', handleOnline);
      window.addEventListener('offline', handleOffline);
    }
    if (typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', handleVisibilityChange);
    }

    return () => {
      unsubConn();
      if (typeof window !== 'undefined') {
        window.removeEventListener('online', handleOnline);
        window.removeEventListener('offline', handleOffline);
      }
      if (typeof document !== 'undefined') {
        document.removeEventListener('visibilitychange', handleVisibilityChange);
      }
    };
  }, [activeTenantId, isAuthenticated, isFirebaseSignedIn]);

  // Auto-check and promote queued subscriptions when current plan period expires
  useEffect(() => {
    const promotedTenantIds: string[] = [];
    const now = new Date();
    const updatedTenants = tenants.map((t) => {
      const sub = t.subscription;
      if (sub.queuedSubscription) {
        const subSummary = getSubscriptionStatusSummary(sub, now.getTime());
        if (!subSummary.isCanceled && subSummary.expiryMs > 0 && subSummary.msRemaining <= 0) {
          promotedTenantIds.push(t.id);
          const q = sub.queuedSubscription;
          const isAnnual = q.billingCycle === 'annual' || q.plan === 'pro_annual';
          const pricingMetrics = computePlatformPricingMetrics(platformPricing);
          const nextBilling = new Date(now.getTime() + (isAnnual ? 365 : 30) * 24 * 60 * 60 * 1000).toISOString();
          return {
            ...t,
            subscription: {
              ...sub,
              plan: (isAnnual ? 'pro_annual' : 'pro_monthly') as TenantPlan,
              status: 'active' as const,
              monthlyPrice: isAnnual ? pricingMetrics.annualMonthlyEquivalent : pricingMetrics.monthlyPrice,
              annualPrice: isAnnual ? pricingMetrics.annualPrice : undefined,
              billingCycle: isAnnual ? ('annual' as const) : ('monthly' as const),
              extraSiteSlots: q.extraSiteSlots ?? sub.extraSiteSlots ?? 0,
              paymentMethodStatus: 'active' as const,
              lastBillingDate: now.toISOString(),
              nextBillingDate: nextBilling,
              trialEndsAt: nextBilling,
              queuedSubscription: undefined,
            },
          };
        }
      }
      return t;
    });

    if (promotedTenantIds.length > 0) {
      const persisted = persistTenantsLocal(updatedTenants);
      tenantsRef.current = persisted;
      setTenants(persisted);
      if (
        isFirebaseSignedIn &&
        isMasterOwnerRef.current &&
        hasHydratedRemoteTenantsRef.current
      ) {
        writeTenantsToFirebase(persisted, {
          changedTenantIds: promotedTenantIds,
          allowSubscriptionOverwrite: true,
        }).catch(console.warn);
      }
    }
  }, [tenants, platformPricing, isFirebaseSignedIn]);

  // Enforce support@apexstox.com on master tenant and sanitize any lingering legacy emails
  useEffect(() => {
    const modifiedTenantIds: string[] = [];
    const sanitized = tenants.map((t) => {
      if (t.id === 'tenant-apex-main' || t.id === 'tenant-comtec-main' || t.id === DEFAULT_TENANT.id) {
        if (t.contactEmail !== 'support@apexstox.com' || t.companyName !== 'Apex Developer') {
          modifiedTenantIds.push('tenant-apex-main');
          return {
            ...t,
            id: 'tenant-apex-main',
            companyName: 'Apex Developer',
            slug: 'apex-developer',
            contactEmail: 'support@apexstox.com',
          };
        }
      }
      if (
        t.contactEmail &&
        (t.contactEmail.includes('comtec') ||
          t.contactEmail === 'apexdevinfo@gmail.com' ||
          t.contactEmail === 'admin@apexdeveloper.lk' ||
          t.contactEmail === 'admin@apexdeveloper.com')
      ) {
        modifiedTenantIds.push(t.id);
        return {
          ...t,
          contactEmail: 'support@apexstox.com',
        };
      }
      return t;
    });

    if (modifiedTenantIds.length > 0) {
      const persisted = persistTenantsLocal(sanitized);
      tenantsRef.current = persisted;
      setTenants(persisted);
      if (
        isFirebaseSignedIn &&
        isMasterOwnerRef.current &&
        hasHydratedRemoteTenantsRef.current
      ) {
        writeTenantsToFirebase(persisted, {
          changedTenantIds: modifiedTenantIds,
          allowSubscriptionOverwrite: false,
        }).catch(console.warn);
      }
    }
  }, [tenants, isFirebaseSignedIn]);

  const saveToStorage = <T,>(key: string, data: T) => {
    if (isFlushingRef.current) return;
    const targetTenantId = currentTenantIdRef.current;
    if (!targetTenantId || loadedTenantIdRef.current !== targetTenantId) return;
    if ((isHydratingTenantRef.current || isApplyingRemoteRef.current) && Array.isArray(data) && data.length === 0) {
      return;
    }
    saveTenantDataLocalOnly(targetTenantId, key, data);
  };

  // State variables for current active tenant
  const isDefaultTenant = activeTenantId === DEFAULT_TENANT.id;
  const currentTenant = useMemo(() => {
    return (
      tenants.find((t) => t.id === activeTenantId) ||
      tenants.find((t) => t.id === currentTenantId) ||
      tenants[0] ||
      DEFAULT_TENANT
    );
  }, [tenants, activeTenantId, currentTenantId]);

  setActiveWorkspaceCountry(currentTenant?.country);

  useEffect(() => {
    setActiveWorkspaceCountry(currentTenant?.country);
  }, [currentTenant?.country]);

  const [config, setConfig] = useState<SystemConfig>(() =>
    loadTenantData(currentTenantId, 'config', isDefaultTenant ? INITIAL_CONFIG : {
      companyName: currentTenant.companyName || 'New Company Workspace',
      systemName: 'ApexStox Stock & Site Management System',
      defaultLowStockThreshold: 15,
      currencySymbol:
        currentTenant.currencySymbol || getDefaultCurrencyForCountry(currentTenant.country) || '$',
      address: 'Central Yard & Operations Hub',
      phone: currentTenant.contactPhone || '',
      email: currentTenant.contactEmail || '',
      glassTone: 'sapphire',
      themeId: 'sapphire',
      logoColor: 'sapphire',
    })
  );

  setActiveWorkspaceLocale(config?.locale);

  useEffect(() => {
    setActiveWorkspaceLocale(config?.locale);
  }, [config?.locale]);
  const [sites, setSites] = useState<Site[]>(() => {
    const rawSites = loadTenantData(currentTenantId, 'sites', isDefaultTenant ? INITIAL_SITES : []);
    return sanitizeTenantSites(currentTenantId, rawSites, tenants);
  });
  const [users, setUsers] = useState<User[]>(() => {
    const rawUsers = loadTenantData(currentTenantId, 'users', isDefaultTenant ? INITIAL_USERS : []);
    return sanitizeTenantUsers(currentTenantId, rawUsers, tenants);
  });
  const [items, setItems] = useState<Item[]>(() =>
    loadTenantData(currentTenantId, 'items', isDefaultTenant ? INITIAL_ITEMS : [])
  );
  const [teams, setTeams] = useState<Team[]>(() =>
    loadTenantData(currentTenantId, 'teams', isDefaultTenant ? INITIAL_TEAMS : [])
  );
  const [mainStockEntries, setMainStockEntries] = useState<MainStockEntry[]>(() =>
    loadTenantData(currentTenantId, 'mainStockEntries', isDefaultTenant ? INITIAL_MAIN_STOCK_ENTRIES : [])
  );
  const [stockRequests, setStockRequests] = useState<StockTransferRequest[]>(() =>
    loadTenantData(currentTenantId, 'stockRequests', isDefaultTenant ? INITIAL_STOCK_REQUESTS : [])
  );
  const [teamIssues, setTeamIssues] = useState<TeamIssue[]>(() =>
    loadTenantData(currentTenantId, 'teamIssues', isDefaultTenant ? INITIAL_TEAM_ISSUES : [])
  );
  const [teamReturns, setTeamReturns] = useState<TeamReturn[]>(() =>
    loadTenantData(currentTenantId, 'teamReturns', isDefaultTenant ? INITIAL_TEAM_RETURNS : [])
  );
  const [projects, setProjects] = useState<Project[]>(() =>
    loadTenantData(currentTenantId, 'projects', isDefaultTenant ? INITIAL_PROJECTS : [])
  );
  const [projectTypes, setProjectTypes] = useState<ProjectType[]>(() =>
    loadTenantData(currentTenantId, 'projectTypes', INITIAL_PROJECT_TYPES)
  );
  const [projectUsages, setProjectUsages] = useState<ProjectMaterialUsage[]>(() =>
    loadTenantData(currentTenantId, 'projectUsages', isDefaultTenant ? INITIAL_PROJECT_USAGES : [])
  );
  const [crossProjectRequests, setCrossProjectRequests] = useState<CrossProjectOverrideRequest[]>(() =>
    loadTenantData(currentTenantId, 'crossProjectRequests', [])
  );
  const [clientFreeIssues, setClientFreeIssues] = useState<ClientFreeIssueEntry[]>(() =>
    loadTenantData(currentTenantId, 'clientFreeIssues', isDefaultTenant ? INITIAL_CLIENT_FREE_ISSUES : [])
  );
  const [branchReturns, setBranchReturns] = useState<BranchReturn[]>(() =>
    loadTenantData(currentTenantId, 'branchReturns', isDefaultTenant ? INITIAL_BRANCH_RETURNS : [])
  );
  const [damagedRestorations, setDamagedRestorations] = useState<DamagedStockRestoration[]>(() =>
    loadTenantData(currentTenantId, 'damagedRestorations', [])
  );
  const [backups, setBackups] = useState<StockBackup[]>(() =>
    loadTenantData(currentTenantId, 'backups', isDefaultTenant ? INITIAL_BACKUPS : [])
  );
  const [auditLogs, setAuditLogs] = useState<AuditLogEntry[]>(() =>
    loadTenantData(currentTenantId, 'auditLogs', isDefaultTenant ? INITIAL_AUDIT_LOGS : [])
  );
  const [letterheadTemplates, setLetterheadTemplates] = useState<LetterheadTemplate[]>(() =>
    loadTenantData(currentTenantId, 'letterheadTemplates', DEFAULT_LETTERHEAD_TEMPLATES)
  );
  const [activeTemplateId, setActiveTemplateIdState] = useState<string>(() =>
    loadTenantData(currentTenantId, 'activeTemplateId', DEFAULT_LETTERHEAD_TEMPLATES[0].id)
  );
  const [digitalSignatures, setDigitalSignatures] = useState<DigitalSignature[]>(() =>
    loadTenantData(currentTenantId, 'digitalSignatures', DEFAULT_DIGITAL_SIGNATURES)
  );
  const [suppliers, setSuppliers] = useState<Supplier[]>(() =>
    loadTenantData(currentTenantId, 'suppliers', isDefaultTenant ? INITIAL_SUPPLIERS : [])
  );
  const [clients, setClients] = useState<Client[]>(() =>
    loadTenantData(currentTenantId, 'clients', isDefaultTenant ? INITIAL_CLIENTS : [])
  );
  const [purchaseOrders, setPurchaseOrders] = useState<PurchaseOrder[]>(() =>
    loadTenantData(currentTenantId, 'purchaseOrders', isDefaultTenant ? INITIAL_PURCHASE_ORDERS : [])
  );
  const [supplierReturns, setSupplierReturns] = useState<SupplierReturn[]>(() =>
    loadTenantData(currentTenantId, 'supplierReturns', isDefaultTenant ? INITIAL_SUPPLIER_RETURNS : [])
  );
  const [serviceRepairs, setServiceRepairs] = useState<ServiceRepairRecord[]>(() =>
    loadTenantData(currentTenantId, 'serviceRepairs', [])
  );
  const [serializedUnits, setSerializedUnits] = useState<SerializedUnit[]>(() => {
    const primary = loadTenantData<SerializedUnit[]>(currentTenantId, 'serializedUnits', []);
    if (Array.isArray(primary) && primary.length > 0) {
      return normalizeSerializedUnitsList(primary);
    }
    const legacy = loadTenantData<SerializedUnit[]>(currentTenantId, 'serializedAssets', []);
    return normalizeSerializedUnitsList(legacy);
  });

  const [authUser, setAuthUser] = useState<User>(() => {
    try {
      const savedAuthId = localStorage.getItem(STORAGE_KEY_PREFIX + 'auth_user_id');
      if (savedAuthId) {
        const matched = users.find((u) => u.id === savedAuthId && !u.isDeleted);
        if (matched) return matched;
      }
    } catch {}
    const active = users.find((u) => !u.isDeleted) || users[0] || INITIAL_USERS[0];
    return active;
  });

  // Keep authUser synchronized when users array updates from Firebase (e.g., updated site assignments or role)
  useEffect(() => {
    if (!users || users.length === 0) return;
    try {
      const savedAuthId = localStorage.getItem(STORAGE_KEY_PREFIX + 'auth_user_id');
      const targetId = savedAuthId || authUser?.id;
      if (targetId) {
        const latestMatch = users.find((u) => u.id === targetId && !u.isDeleted);
        if (latestMatch) {
          setAuthUser((prev) => {
            if (
              prev?.id === latestMatch.id &&
              prev?.username === latestMatch.username &&
              prev?.email === latestMatch.email &&
              prev?.password === latestMatch.password &&
              prev?.updatedAt === latestMatch.updatedAt &&
              prev?.role === latestMatch.role &&
              prev?.siteId === latestMatch.siteId &&
              prev?.fullName === latestMatch.fullName &&
              JSON.stringify(prev?.siteIds) === JSON.stringify(latestMatch.siteIds)
            ) {
              return prev;
            }
            return latestMatch;
          });
        }
      }
    } catch {}
  }, [users]);

  const [viewAsUserId, setViewAsUserId] = useState<string | null>(null);

  const viewAsUser = useMemo(() => {
    if (!viewAsUserId) return null;
    return users.find((u) => u.id === viewAsUserId && !u.isDeleted) || null;
  }, [viewAsUserId, users]);

  const currentUser = useMemo(() => {
    return viewAsUser || authUser;
  }, [viewAsUser, authUser]);

  const setCurrentUser = (user: User) => {
    setAuthUser(user);
    setViewAsUserId(null);
  };

  const setViewAsUser = (user: User | null) => {
    if (!user || user.id === authUser.id) {
      setViewAsUserId(null);
    } else {
      setViewAsUserId(user.id);
    }
  };

  const exitViewAsMode = () => {
    setViewAsUserId(null);
  };

  const [superAdminOperatorName, setSuperAdminOperatorNameState] = useState<string>(() => {
    try {
      return stripSuperAdminSuffix(localStorage.getItem(STORAGE_KEY_PREFIX + 'super_admin_operator_name') || '');
    } catch {
      return '';
    }
  });

  const isAuthSuperAdmin = Boolean(authUser && (isSuperAdmin(authUser.role) || authUser.username === 'admin'));

  const resolvedSuperAdminPersonalName = useMemo(() => {
    const cleanSessionOp = stripSuperAdminSuffix(superAdminOperatorName);
    if (cleanSessionOp && !isGenericSuperAdminName(cleanSessionOp)) {
      return cleanSessionOp;
    }
    if (authUser && !isGenericSuperAdminName(authUser.fullName)) {
      return stripSuperAdminSuffix(authUser.fullName);
    }
    return '';
  }, [superAdminOperatorName, authUser]);

  const superAdminDisplayLabel = useMemo(() => {
    return formatActorDisplayName(authUser, superAdminOperatorName);
  }, [authUser, superAdminOperatorName]);

  const actorDisplayName = useMemo(() => {
    if (viewAsUser) {
      return formatActorDisplayName(viewAsUser, null);
    }
    return formatActorDisplayName(authUser, superAdminOperatorName);
  }, [viewAsUser, authUser, superAdminOperatorName]);

  const needsSuperAdminIdentity = Boolean(
    isAuthenticated && isAuthSuperAdmin && !resolvedSuperAdminPersonalName
  );

  // Switch memory state when tenant changes
  const loadTenantStateIntoMemory = (tenantId: string) => {
    isHydratingTenantRef.current = true;
    currentTenantIdRef.current = tenantId;
    loadedTenantIdRef.current = tenantId;
    const isDefault = tenantId === DEFAULT_TENANT.id;
    const allKnownTenants = tenantsRef.current.length > 0 ? tenantsRef.current : tenants;
    const tObj = allKnownTenants.find((t) => t.id === tenantId) || DEFAULT_TENANT;

    const loadedConfig = loadTenantData<SystemConfig>(tenantId, 'config', isDefault ? INITIAL_CONFIG : {
      companyName: tObj.companyName,
      systemName: 'ApexStox Stock & Site Management System',
      defaultLowStockThreshold: 15,
      currencySymbol: tObj.currencySymbol || getDefaultCurrencyForCountry(tObj.country) || '$',
      address: 'Central Logistics Yard & Operations Hub',
      phone: tObj.contactPhone || '',
      email: tObj.contactEmail || '',
      glassTone: 'sapphire',
      themeId: 'sapphire',
      logoColor: 'sapphire',
    });

    if (
      !loadedConfig.systemName ||
      loadedConfig.systemName === 'Apex Stock & Site Management System' ||
      loadedConfig.systemName.toLowerCase().includes('comtec')
    ) {
      loadedConfig.systemName = 'ApexStox Stock & Site Management System';
    }

    if (isDefault || tenantId === 'tenant-apex-main') {
      if (!loadedConfig.companyName || loadedConfig.companyName.toLowerCase().includes('glow') || loadedConfig.companyName.toLowerCase().includes('comtec')) {
        loadedConfig.companyName = 'Apex Developer';
      }
      if (!loadedConfig.email || loadedConfig.email === 'apexdevinfo@gmail.com' || loadedConfig.email.includes('comtec')) {
        loadedConfig.email = OFFICIAL_SUPPORT_EMAIL;
      }
    }

    const loadedSites = loadTenantData<Site[]>(tenantId, 'sites', isDefault ? INITIAL_SITES : []);
    const loadedUsers = loadTenantData<User[]>(tenantId, 'users', isDefault ? INITIAL_USERS : []);

    const isMaster = isDefault || tenantId === 'tenant-apex-main';
    const finalUsers = sanitizeTenantUsers(tenantId, loadedUsers, allKnownTenants);
    if (finalUsers.length > 0) {
      saveTenantDataLocalOnly(tenantId, 'users', finalUsers);
    }

    const finalSites = sanitizeTenantSites(tenantId, loadedSites, allKnownTenants);
    if (finalSites.length > 0) {
      saveTenantDataLocalOnly(tenantId, 'sites', finalSites);
    }

    const loadedItems = loadTenantData<Item[]>(tenantId, 'items', isDefault ? INITIAL_ITEMS : []);
    const loadedTeams = loadTenantData<Team[]>(tenantId, 'teams', isDefault ? INITIAL_TEAMS : []);
    const loadedEntries = loadTenantData<MainStockEntry[]>(tenantId, 'mainStockEntries', isDefault ? INITIAL_MAIN_STOCK_ENTRIES : []);
    const loadedRequests = loadTenantData<StockTransferRequest[]>(tenantId, 'stockRequests', isDefault ? INITIAL_STOCK_REQUESTS : []);
    const loadedIssues = loadTenantData<TeamIssue[]>(tenantId, 'teamIssues', isDefault ? INITIAL_TEAM_ISSUES : []);
    const loadedReturns = loadTenantData<TeamReturn[]>(tenantId, 'teamReturns', isDefault ? INITIAL_TEAM_RETURNS : []);
    const loadedProjects = loadTenantData<Project[]>(tenantId, 'projects', isDefault ? INITIAL_PROJECTS : []);
    const loadedProjectTypes = loadTenantData<ProjectType[]>(tenantId, 'projectTypes', INITIAL_PROJECT_TYPES);
    const loadedUsages = loadTenantData<ProjectMaterialUsage[]>(tenantId, 'projectUsages', isDefault ? INITIAL_PROJECT_USAGES : []);
    const loadedOvr = loadTenantData<CrossProjectOverrideRequest[]>(tenantId, 'crossProjectRequests', []);
    const loadedClientFreeIssues = loadTenantData<ClientFreeIssueEntry[]>(tenantId, 'clientFreeIssues', isDefault ? INITIAL_CLIENT_FREE_ISSUES : []);
    const loadedBranchReturns = loadTenantData<BranchReturn[]>(tenantId, 'branchReturns', isDefault ? INITIAL_BRANCH_RETURNS : []);
    const loadedRestorations = loadTenantData<DamagedStockRestoration[]>(tenantId, 'damagedRestorations', []);
    const loadedBackups = loadTenantData<StockBackup[]>(tenantId, 'backups', isDefault ? INITIAL_BACKUPS : []);
    const loadedAuditLogs = loadTenantData<AuditLogEntry[]>(tenantId, 'auditLogs', isDefault ? INITIAL_AUDIT_LOGS : []);
    const loadedSuppliers = loadTenantData<Supplier[]>(tenantId, 'suppliers', isDefault ? INITIAL_SUPPLIERS : []);
    const loadedClients = loadTenantData<Client[]>(tenantId, 'clients', isDefault ? INITIAL_CLIENTS : []);
    const loadedPOs = loadTenantData<PurchaseOrder[]>(tenantId, 'purchaseOrders', isDefault ? INITIAL_PURCHASE_ORDERS : []);
    const loadedSupplierReturns = loadTenantData<SupplierReturn[]>(tenantId, 'supplierReturns', isDefault ? INITIAL_SUPPLIER_RETURNS : []);
    const loadedServiceRepairs = loadTenantData<ServiceRepairRecord[]>(tenantId, 'serviceRepairs', []);
    const primarySerialized = loadTenantData<SerializedUnit[]>(tenantId, 'serializedUnits', []);
    const loadedSerializedUnits = normalizeSerializedUnitsList(
      Array.isArray(primarySerialized) && primarySerialized.length > 0
        ? primarySerialized
        : loadTenantData<SerializedUnit[]>(tenantId, 'serializedAssets', [])
    );
    const loadedTemplates = loadTenantData<LetterheadTemplate[]>(tenantId, 'letterheadTemplates', DEFAULT_LETTERHEAD_TEMPLATES);
    const loadedSignatures = loadTenantData<DigitalSignature[]>(tenantId, 'digitalSignatures', DEFAULT_DIGITAL_SIGNATURES);

    setConfig(loadedConfig);
    setSites(finalSites);
    setUsers(finalUsers);
    setItems(loadedItems);
    setTeams(loadedTeams);
    setMainStockEntries(loadedEntries);
    setStockRequests(loadedRequests);
    setTeamIssues(loadedIssues);
    setTeamReturns(loadedReturns);
    setProjects(loadedProjects);
    setProjectTypes(loadedProjectTypes);
    setProjectUsages(loadedUsages);
    setCrossProjectRequests(loadedOvr);
    setClientFreeIssues(loadedClientFreeIssues);
    setBranchReturns(loadedBranchReturns);
    setDamagedRestorations(loadedRestorations);
    setBackups(loadedBackups);
    setAuditLogs(loadedAuditLogs);
    setSuppliers(loadedSuppliers);
    setClients(loadedClients);
    setPurchaseOrders(loadedPOs);
    setSupplierReturns(loadedSupplierReturns);
    setServiceRepairs(loadedServiceRepairs);
    setSerializedUnits(loadedSerializedUnits);
    setLetterheadTemplates(loadedTemplates);
    setDigitalSignatures(loadedSignatures);

    if (isMaster) {
      saveTenantDataLocalOnly(DEFAULT_TENANT.id, 'users', finalUsers);
      saveTenantDataLocalOnly(DEFAULT_TENANT.id, 'sites', finalSites);
    }

    const savedAuthId = typeof window !== 'undefined' ? localStorage.getItem(STORAGE_KEY_PREFIX + 'auth_user_id') : null;
    const activeUser =
      (savedAuthId ? finalUsers.find((u) => !u.isDeleted && u.id === savedAuthId) : null) ||
      finalUsers.find((u) => !u.isDeleted && u.username === 'admin') ||
      finalUsers.find((u) => !u.isDeleted) ||
      finalUsers[0] ||
      (isDefault ? INITIAL_USERS[0] : null);
    if (activeUser) {
      setCurrentUser(activeUser);
    }

    if (isAuthenticated) {
      syncTenantCollectionsFromFirebase(tenantId);
    }
  };

  const getWorkspaceLoginUrl = (slugOrTenantId?: string): string => {
    const target = slugOrTenantId
      ? (tenants.find((t) => t.id === slugOrTenantId || t.slug === slugOrTenantId) || currentTenant)
      : currentTenant;
    const origin =
      typeof window !== 'undefined' && window.location.origin
        ? window.location.origin
        : OFFICIAL_SYSTEM_URL;
    const pathname = typeof window !== 'undefined' ? window.location.pathname : '';
    return `${origin}${pathname}?workspace=${target.slug}`;
  };

  const login = async (
    usernameOrUser: string | User,
    password?: string,
    workspaceSlugOrId?: string,
    superAdminActorName?: string
  ): Promise<{
    success: boolean;
    message: string;
    collisionCompanies?: { id: string; name: string; slug: string }[];
    requiresSuperAdminIdentity?: boolean;
    superAdminVerificationMode?: 'verify-first-name' | 'register-initial-name';
    suggestedAdminName?: string;
    matchedAdminAccountLabel?: string;
    matchedWorkspaceName?: string;
  }> => {
    let matchedTenant: Tenant | undefined;
    let matchedUser: User | undefined;
    let masterAuthAlreadyVerified = false;

    // Ensure we have the latest local tenants list (remote saasTenants is restricted strictly to Master Owner)
    let allTenants = tenantsRef.current.length > 0 ? tenantsRef.current : getAllSavedTenants();
    const refreshTenantsFromCloud = async (): Promise<Tenant[]> => {
      if (!isFirebaseSignedIn || !isMasterOwnerRef.current) {
        return allTenants;
      }
      const remoteList = await fetchTenantsFromFirebase();
      if (remoteList && remoteList.length > 0) {
        const deletedIds = getDeletedTenantIds();
        const map = new Map<string, Tenant>();
        allTenants.forEach((t) => {
          if (t && t.id && (t.id === DEFAULT_TENANT.id || !deletedIds.has(t.id))) map.set(t.id, t);
        });
        remoteList.forEach((t) => {
          if (t && t.id && (t.id === DEFAULT_TENANT.id || !deletedIds.has(t.id))) map.set(t.id, t);
        });
        const merged = persistTenantsLocal(Array.from(map.values()));
        tenantsRef.current = merged;
        setTenants(merged);
        allTenants = merged;
      }
      return allTenants;
    };

    const findUserInTenant = async (t: Tenant, termLower: string): Promise<User | undefined> => {
      const matchesUserTerm = (u: User) => {
        if (u.isDeleted) return false;
        if (u.username.trim().toLowerCase() === termLower) return true;
        if (u.email && u.email.trim().toLowerCase() === termLower) return true;
        if (u.id === t.ownerUserId && t.contactEmail && t.contactEmail.trim().toLowerCase() === termLower) return true;
        if (u.fullName.trim().toLowerCase() === termLower) return true;
        return false;
      };

      const localUsers = loadTenantData<User[]>(
        t.id,
        'users',
        t.id === DEFAULT_TENANT.id ? INITIAL_USERS : []
      );
      const cleanLocal = sanitizeTenantUsers(t.id, localUsers, allTenants);
      let found = cleanLocal.find(matchesUserTerm);

      // Only query RTDB directly if already signed into Firebase Auth for this tenant or as Master Owner
      if (isFirebaseSignedIn && (isMasterOwnerRef.current || currentTenantIdRef.current === t.id)) {
        const remoteUsers = await fetchTenantDataFromFirebase<User[]>(t.id, 'users');
        if (remoteUsers && Array.isArray(remoteUsers) && remoteUsers.length > 0) {
          const cleanRemoteList = filterPostFlushRecords(t.id, 'users', remoteUsers);
          if (cleanRemoteList.length > 0) {
            const cleanRemote = sanitizeTenantUsers(
              t.id,
              cleanRemoteList,
              allTenants
            );
            saveTenantDataLocalOnly(t.id, 'users', cleanRemote);
            found = cleanRemote.find(matchesUserTerm);
          }
        }
      }
      return found;
    };

    let serverSessionVerified = false;

    if (typeof usernameOrUser === 'string') {
      const term = usernameOrUser.trim().toLowerCase();
      const inputPass = (password || '').trim();

      const explicitSlug = workspaceSlugOrId?.trim().toLowerCase();

      // Primary server-verified authentication for workspace/tenant users:
      // Authenticates solely via POST /api/auth/workspace-session and immediately calls signInWithCustomToken(auth, customToken).
      if (inputPass && term !== 'admin') {
        const serverRes = await issueWorkspaceSessionToken({
          workspaceSlug: explicitSlug || undefined,
          username: term,
          password: inputPass,
        });
        if (serverRes.collisionCompanies && serverRes.collisionCompanies.length > 0) {
          const matchedCompanies = serverRes.collisionCompanies
            .map((c) => `"${c.name}" (${c.slug})`)
            .join(', ');
          return {
            success: false,
            message: `The username "${usernameOrUser}" with this password exists in multiple companies (${matchedCompanies}). Please choose your company workspace below or specify your workspace code:`,
            collisionCompanies: serverRes.collisionCompanies,
          };
        }
        if (serverRes.token && serverRes.tenant && serverRes.user) {
          matchedTenant = serverRes.tenant;
          matchedUser = serverRes.user;
          serverSessionVerified = true;
          setIsFirebaseSignedIn(Boolean(firebaseAuth.currentUser));
          // Always upsert fresh server tenant record (including authoritative subscription plan & dates)
          const existsInLocal = allTenants.some((t) => t.id === serverRes.tenant!.id);
          const upsertedTenants = existsInLocal
            ? allTenants.map((t) =>
                t.id === serverRes.tenant!.id
                  ? { ...t, ...serverRes.tenant!, subscription: serverRes.tenant!.subscription || t.subscription }
                  : t
              )
            : [...allTenants, serverRes.tenant];
          allTenants = persistTenantsLocal(upsertedTenants);
          tenantsRef.current = allTenants;
          setTenants(allTenants);
        } else if (serverRes.backendAvailable) {
          return {
            success: false,
            message:
              serverRes.error ||
              'Invalid username or password. Please verify your credentials and workspace code.',
          };
        }
      }

      if (!serverSessionVerified) {
      let matchingTenants: Tenant[] = [];

      if (explicitSlug) {
        matchingTenants = findMatchingTenantsBySlug(allTenants, explicitSlug);
        if (matchingTenants.length === 0) {
          await refreshTenantsFromCloud();
          matchingTenants = findMatchingTenantsBySlug(allTenants, explicitSlug);
        }

        if (matchingTenants.length === 0) {
          return {
            success: false,
            message: `Company workspace "${workspaceSlugOrId}" not found. Please verify your company workspace code.`,
          };
        }
      }

      const isCandidateMasterAdmin = (t: Tenant, u: User) =>
        t.id === DEFAULT_TENANT.id && (u.username === 'admin' || u.id === 'usr-admin-1');

      const verifyCandidatePassword = async (t: Tenant, u: User, pass: string): Promise<boolean> => {
        if (!pass) return false;
        if (isCandidateMasterAdmin(t, u)) {
          const serverRes = await verifyMasterAdminPasscode(pass, u.password);
          return serverRes.valid;
        }
        return verifyStoredPassword(pass, u.password);
      };

      // If a specific workspace was designated, check ONLY tenants matching that slug/id first (Strict Per-Tenant Isolation)
      if (matchingTenants.length > 0) {
        const slugCandidates: { tenant: Tenant; user: User }[] = [];
        for (const t of matchingTenants) {
          const u = await findUserInTenant(t, term);
          if (u) {
            slugCandidates.push({ tenant: t, user: u });
          }
        }

        if (slugCandidates.length === 1) {
          matchedTenant = slugCandidates[0].tenant;
          matchedUser = slugCandidates[0].user;
        } else if (slugCandidates.length > 1) {
          let chosen = slugCandidates[0];
          if (inputPass) {
            for (const c of slugCandidates) {
              if (await verifyCandidatePassword(c.tenant, c.user, inputPass)) {
                chosen = c;
                break;
              }
            }
          }
          matchedTenant = chosen.tenant;
          matchedUser = chosen.user;
        } else {
          return {
            success: false,
            message: `User account "${usernameOrUser}" not found in ${matchingTenants[0].companyName} workspace.`,
          };
        }
      } else {
        const activeTenObj =
          term === 'admin'
            ? DEFAULT_TENANT
            : allTenants.find((t) => t.id === currentTenantIdRef.current) || DEFAULT_TENANT;
        const activeFound = await findUserInTenant(activeTenObj, term);
        if (activeFound) {
          if (isCandidateMasterAdmin(activeTenObj, activeFound) && inputPass) {
            const masterRes = await verifyMasterAdminPasscode(inputPass, activeFound.password);
            if (masterRes.valid) {
              matchedTenant = activeTenObj;
              matchedUser = activeFound;
              masterAuthAlreadyVerified = true;
              setIsFirebaseSignedIn(Boolean(firebaseAuth.currentUser));
            } else {
              return {
                success: false,
                message: masterRes.message || 'Invalid master administrator credentials. Access restricted.',
              };
            }
          } else if (!inputPass || (await verifyCandidatePassword(activeTenObj, activeFound, inputPass))) {
            matchedTenant = activeTenObj;
            matchedUser = activeFound;
          }
        }

        // Only if the user was NOT found (or password didn't match) in the current active tenant, search remaining local tenants
        if (!matchedUser || !matchedTenant) {
          await refreshTenantsFromCloud();
          const candidates: { tenant: Tenant; user: User }[] = [];
          if (activeFound) {
            candidates.push({ tenant: activeTenObj, user: activeFound });
          }

          for (const t of allTenants) {
            if (t.id === activeTenObj.id) continue;
            const found = await findUserInTenant(t, term);
            if (found) {
              candidates.push({ tenant: t, user: found });
            }
          }

          if (candidates.length === 0) {
            return { success: false, message: 'User account not found. Please verify your username.' };
          } else if (candidates.length === 1) {
            matchedTenant = candidates[0].tenant;
            matchedUser = candidates[0].user;
          } else {
            const passwordMatched: { tenant: Tenant; user: User }[] = [];
            if (inputPass) {
              for (const c of candidates) {
                if (await verifyCandidatePassword(c.tenant, c.user, inputPass)) {
                  passwordMatched.push(c);
                }
              }
            }

            if (passwordMatched.length === 1) {
              matchedTenant = passwordMatched[0].tenant;
              matchedUser = passwordMatched[0].user;
            } else if (passwordMatched.length > 1) {
              const matchedCompanies = passwordMatched.map((c) => `"${c.tenant.companyName}" (${c.tenant.slug})`).join(', ');
              return {
                success: false,
                message: `The username "${usernameOrUser}" with this password exists in multiple companies (${matchedCompanies}). Please choose your company workspace below or specify your workspace code:`,
                collisionCompanies: passwordMatched.map((c) => ({
                  id: c.tenant.id,
                  name: c.tenant.companyName,
                  slug: c.tenant.slug,
                })),
              };
            } else {
              const currentTenantCandidate = candidates.find((c) => c.tenant.id === currentTenantIdRef.current);
              if (currentTenantCandidate) {
                matchedTenant = currentTenantCandidate.tenant;
                matchedUser = currentTenantCandidate.user;
              } else {
                const companyNames = candidates.map((c) => c.tenant.companyName).join(', ');
                return {
                  success: false,
                  message: `Invalid password for "${usernameOrUser}". (Matching accounts exist in: ${companyNames}. If this is for another company, enter your Company Workspace Code or use your direct company login link).`,
                };
              }
            }
          }
        }
      }
      }
    } else {
      for (const t of allTenants) {
        const tUsers = loadTenantData<User[]>(t.id, 'users', t.id === DEFAULT_TENANT.id ? INITIAL_USERS : []);
        const found = tUsers.find((u) => u.id === usernameOrUser.id && !u.isDeleted);
        if (found) {
          matchedTenant = t;
          matchedUser = found;
          break;
        }
      }
      if (!matchedUser) {
        matchedUser = usernameOrUser;
        matchedTenant = currentTenant;
      }
    }

    if (!matchedUser || !matchedTenant) {
      return { success: false, message: 'User account not found. Please verify your username.' };
    }

    // Password verification (Master Admin verified on server; Tenant users via POST /api/auth/workspace-session + PBKDF2 hash)
    const isMasterAdminTarget =
      matchedTenant.id === 'tenant-apex-main' &&
      (matchedUser.username === 'admin' || matchedUser.id === 'usr-admin-1');

    if (password !== undefined && !serverSessionVerified) {
      const inputPass = password.trim();

      if (isMasterAdminTarget) {
        if (!masterAuthAlreadyVerified) {
          const serverAuthRes = await verifyMasterAdminPasscode(inputPass, matchedUser.password);
          if (!serverAuthRes.valid) {
            return {
              success: false,
              message: serverAuthRes.message || 'Invalid master administrator credentials. Access restricted.',
            };
          }
          setIsFirebaseSignedIn(Boolean(firebaseAuth.currentUser));
        }
        // Upgrade Master Admin stored credential to strong PBKDF2 hash inside tenant-apex-main if unset/legacy
        if (!matchedUser.password || !isStrongPbkdf2Hash(matchedUser.password)) {
          const syncedHash = await hashPasswordForStorage(inputPass);
          if (syncedHash) {
            matchedUser = { ...matchedUser, password: syncedHash, updatedAt: new Date().toISOString() };
            const existingMasterUsers = loadTenantData<User[]>(DEFAULT_TENANT.id, 'users', INITIAL_USERS);
            const nextMasterUsers = existingMasterUsers.map((u) =>
              u.id === 'usr-admin-1' || u.username === 'admin' ? matchedUser! : u
            );
            saveTenantData(DEFAULT_TENANT.id, 'users', nextMasterUsers);
          }
        }
      } else {
        const storedMatch = await verifyStoredPassword(inputPass, matchedUser.password);
        if (!storedMatch) {
          return { success: false, message: 'Invalid password. Please check your credentials.' };
        }

        // Mint verified server session + Firebase Custom Auth Token using verified credentials
        await issueWorkspaceSessionToken({
          tenantId: matchedTenant.id,
          userId: matchedUser.id,
          password: inputPass,
        });
        serverSessionVerified = true;
        setIsFirebaseSignedIn(Boolean(firebaseAuth.currentUser));

        if (matchedUser.password && !isStrongPbkdf2Hash(matchedUser.password)) {
          // Transparently upgrade legacy $sha256$ user password to 600,000-iteration PBKDF2 hash
          const hashedPass = await hashPasswordForStorage(inputPass);
          const upgradedUser: User = {
            ...matchedUser,
            password: hashedPass,
            updatedAt: new Date().toISOString(),
          };
          matchedUser = upgradedUser;
          const existingTenantUsers = loadTenantData<User[]>(
            matchedTenant.id,
            'users',
            matchedTenant.id === DEFAULT_TENANT.id ? INITIAL_USERS : []
          );
          const nextTenantUsers = existingTenantUsers.map((u) =>
            u.id === upgradedUser.id ? upgradedUser : u
          );
          saveTenantData(matchedTenant.id, 'users', nextTenantUsers);
        }
      }
    }

    const isTargetSuperAdmin = Boolean(isSuperAdmin(matchedUser.role) || matchedUser.username === 'admin');
    const userNonGeneric = !isGenericSuperAdminName(matchedUser.fullName)
      ? stripSuperAdminSuffix(matchedUser.fullName)
      : '';
    const tenantAdminNonGeneric = !isGenericSuperAdminName(matchedTenant.adminFullName)
      ? stripSuperAdminSuffix(matchedTenant.adminFullName)
      : '';
    const registeredAdminName = userNonGeneric || tenantAdminNonGeneric;
    let cleanOperatorForSession = '';

    if (typeof usernameOrUser === 'string' && password !== undefined && isTargetSuperAdmin) {
      const providedClean = stripSuperAdminSuffix(superAdminActorName || '');
      if (registeredAdminName) {
        if (!providedClean) {
          return {
            success: false,
            requiresSuperAdminIdentity: true,
            superAdminVerificationMode: 'verify-first-name',
            matchedAdminAccountLabel: `${matchedUser.username}${matchedUser.email ? ` (${matchedUser.email})` : ''}`,
            matchedWorkspaceName: matchedTenant.companyName,
            message: 'Enter your registered Admin First Name to verify Super Admin access.',
          };
        }
        if (!doesAdminFirstNameMatch(providedClean, registeredAdminName)) {
          return {
            success: false,
            requiresSuperAdminIdentity: true,
            superAdminVerificationMode: 'verify-first-name',
            matchedAdminAccountLabel: `${matchedUser.username}${matchedUser.email ? ` (${matchedUser.email})` : ''}`,
            matchedWorkspaceName: matchedTenant.companyName,
            message:
              'First Name does not match the registered Super Admin for this workspace. Access is blocked to protect individual accountability.',
          };
        }
        cleanOperatorForSession = registeredAdminName;
      } else {
        if (!providedClean || providedClean.length < 2 || isGenericSuperAdminName(providedClean)) {
          return {
            success: false,
            requiresSuperAdminIdentity: true,
            superAdminVerificationMode: 'register-initial-name',
            matchedAdminAccountLabel: `${matchedUser.username}${matchedUser.email ? ` (${matchedUser.email})` : ''}`,
            matchedWorkspaceName: matchedTenant.companyName,
            message: 'Please register your personal Full Name for individual Super Admin accountability.',
          };
        }
        cleanOperatorForSession = providedClean;
      }
    } else if (isTargetSuperAdmin) {
      cleanOperatorForSession = registeredAdminName;
    }

    if (!isMasterAdminTarget && !serverSessionVerified && password) {
      await issueWorkspaceSessionToken({
        tenantId: matchedTenant.id,
        userId: matchedUser.id,
        password: password.trim(),
      }).catch(() => undefined);
      setIsFirebaseSignedIn(Boolean(firebaseAuth.currentUser));
    }

    // If matched Super Admin still had a generic placeholder name ('System Super Admin'), bind the registered personal name
    if (isTargetSuperAdmin && cleanOperatorForSession && isGenericSuperAdminName(matchedUser.fullName)) {
      const updatedAdminUser: User = {
        ...matchedUser,
        fullName: cleanOperatorForSession,
        updatedAt: new Date().toISOString(),
      };
      matchedUser = updatedAdminUser;
      const existingTenantUsers = loadTenantData<User[]>(
        matchedTenant.id,
        'users',
        matchedTenant.id === DEFAULT_TENANT.id ? INITIAL_USERS : []
      );
      const nextTenantUsers = existingTenantUsers.map((u) =>
        u.id === updatedAdminUser.id ? updatedAdminUser : u
      );
      saveTenantData(matchedTenant.id, 'users', nextTenantUsers);
      if (isMasterAdminTarget) {
        writeUsersToFirebase(nextTenantUsers).catch(console.warn);
      }
    }

    if (isTargetSuperAdmin && cleanOperatorForSession && isGenericSuperAdminName(matchedTenant.adminFullName)) {
      const baseList = tenantsRef.current.length > 0 ? tenantsRef.current : allTenants;
      const nextTenants = persistTenantsLocal(
        baseList.map((t) => (t.id === matchedTenant.id ? { ...t, adminFullName: cleanOperatorForSession } : t))
      );
      tenantsRef.current = nextTenants;
      setTenants(nextTenants);
      if (isMasterAdminTarget) {
        // Cloud-merged metadata-only patch: preserves live cloud subscription & all other tenants
        writeTenantsToFirebase(nextTenants, {
          changedTenantIds: [matchedTenant.id],
          allowSubscriptionOverwrite: false,
        }).catch(console.warn);
      }
    }

    // Clear any preview mode and switch tenant context
    setPreviewTenantId(null);
    setCurrentTenantId(matchedTenant.id);
    currentTenantIdRef.current = matchedTenant.id;
    setSuperAdminOperatorNameState(isTargetSuperAdmin ? cleanOperatorForSession : '');
    try {
      localStorage.setItem(STORAGE_KEY_PREFIX + 'current_tenant_id', matchedTenant.id);
      localStorage.setItem(STORAGE_KEY_PREFIX + 'is_authenticated', 'true');
      localStorage.setItem(STORAGE_KEY_PREFIX + 'auth_user_id', matchedUser.id);
      if (isTargetSuperAdmin && cleanOperatorForSession) {
        localStorage.setItem(STORAGE_KEY_PREFIX + 'super_admin_operator_name', cleanOperatorForSession);
      } else {
        localStorage.removeItem(STORAGE_KEY_PREFIX + 'super_admin_operator_name');
      }
      if (typeof window !== 'undefined' && window.location.search.includes('workspace=')) {
        const url = new URL(window.location.href);
        if (url.searchParams.get('workspace') !== matchedTenant.slug) {
          url.searchParams.set('workspace', matchedTenant.slug);
          window.history.replaceState({}, document.title, url.toString());
        }
      }
    } catch (e) {
      console.warn('Could not save auth/tenant state:', e);
    }

    // Clear any in-memory static sync throttle so every fresh login pulls the latest cloud state immediately
    delete lastStaticSyncTimestampRef.current[matchedTenant.id];
    loadTenantStateIntoMemory(matchedTenant.id);
    setCurrentUser(matchedUser);
    // Setting isAuthenticated to true automatically triggers the useEffect([activeTenantId, isAuthenticated]) hook
    // which runs syncTenantCollectionsFromFirebase(matchedTenant.id) once and attaches the active tenant's operational listeners
    setIsAuthenticated(true);

    const welcomeLabel = formatActorDisplayName(matchedUser, isTargetSuperAdmin ? cleanOperatorForSession : undefined);
    return { success: true, message: `Welcome back, ${welcomeLabel} (${matchedTenant.companyName})!` };
  };

  const logout = () => {
    clearApiSessionToken();
    signOutFirebaseAuth().catch(() => undefined);
    setIsAuthenticated(false);
    setSuperAdminOperatorNameState('');
    try {
      localStorage.setItem(STORAGE_KEY_PREFIX + 'is_authenticated', 'false');
      localStorage.removeItem(STORAGE_KEY_PREFIX + 'auth_user_id');
      localStorage.removeItem(STORAGE_KEY_PREFIX + 'super_admin_operator_name');
    } catch (e) {
      console.warn('Could not save logout state:', e);
    }
  };

  const verifyAdminActionPassword = async (
    adminPassword: string
  ): Promise<{ valid: boolean; message?: string }> => {
    const trimmed = (adminPassword || '').trim();
    if (!trimmed) {
      return { valid: false, message: 'Please enter the Admin Password to authorize this action.' };
    }

    const activeTid = currentTenantIdRef.current;
    const isMasterCtx = activeTid === DEFAULT_TENANT.id || activeTid === 'tenant-apex-main';

    // 1. Verify against Master Admin passcode when in Master workspace
    if (isMasterCtx) {
      const adminRec = users.find((u) => u.id === 'usr-admin-1' || u.username === 'admin');
      const serverCheck = await verifyMasterAdminPasscode(trimmed, adminRec?.password || currentUser?.password);
      if (serverCheck.valid) {
        return { valid: true };
      }
    }

    // 2. Verify against current logged-in user (when they hold Admin / Super Admin role)
    if (
      currentUser &&
      (isSuperAdmin(currentUser.role) || currentUser.username === 'admin') &&
      currentUser.password &&
      (await verifyStoredPassword(trimmed, currentUser.password))
    ) {
      return { valid: true };
    }

    // 3. Verify against any active Super Admin / Central Admin account in current workspace
    const adminUsers = (users || []).filter(
      (u) =>
        !u.isDeleted &&
        u.id !== 'usr-admin-1' &&
        (isSuperAdmin(u.role) || u.role === 'All Site Branch Admin')
    );

    for (const admin of adminUsers) {
      if (admin.password && (await verifyStoredPassword(trimmed, admin.password))) {
        return { valid: true };
      }
    }

    return { valid: false, message: 'Incorrect Admin Password. Action blocked.' };
  };

  // Standard Tenant Forgot Password: Looks up tenant user by work email & sends Firebase password reset link
  const requestTenantPasswordReset = async (
    email: string,
    workspaceSlugOrId?: string
  ): Promise<{
    success: boolean;
    message: string;
    resolvedWorkspaceSlug?: string;
    resolvedCompanyName?: string;
    collisionCompanies?: { id: string; name: string; slug: string }[];
  }> => {
    const cleanEmail = email.trim().toLowerCase();
    if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      return { success: false, message: 'Please enter a valid registered email address.' };
    }

    let allTenants = tenantsRef.current.length > 0 ? tenantsRef.current : getAllSavedTenants();
    if (isFirebaseSignedIn && isMasterOwnerRef.current) {
      const remoteTenants = await fetchTenantsFromFirebase();
      if (remoteTenants && remoteTenants.length > 0) {
        const deletedIds = getDeletedTenantIds();
        const map = new Map<string, Tenant>();
        allTenants.forEach((t) => {
          if (t && t.id && (t.id === DEFAULT_TENANT.id || !deletedIds.has(t.id))) map.set(t.id, t);
        });
        remoteTenants.forEach((t) => {
          if (t && t.id && (t.id === DEFAULT_TENANT.id || !deletedIds.has(t.id))) map.set(t.id, t);
        });
        allTenants = persistTenantsLocal(Array.from(map.values()));
        tenantsRef.current = allTenants;
        setTenants(allTenants);
      }
    }

    const explicitSlug = workspaceSlugOrId?.trim().toLowerCase();
    const candidateTenants = explicitSlug
      ? findMatchingTenantsBySlug(allTenants, explicitSlug)
      : allTenants;

    if (explicitSlug && candidateTenants.length === 0) {
      return {
        success: false,
        message: `Company workspace "${workspaceSlugOrId}" was not found. Leave Workspace Code blank to search all workspaces.`,
      };
    }

    const matches: { tenant: Tenant; user: User }[] = [];
    for (const t of candidateTenants) {
      if (!t.isActive) continue;
      const localUsers = loadTenantData<User[]>(
        t.id,
        'users',
        t.id === DEFAULT_TENANT.id ? INITIAL_USERS : []
      );
      const remoteUsers =
        isFirebaseSignedIn && (isMasterOwnerRef.current || currentTenantIdRef.current === t.id)
          ? await fetchTenantDataFromFirebase<User[]>(t.id, 'users')
          : null;
      const cleanRemoteUsers = remoteUsers && remoteUsers.length > 0 ? filterPostFlushRecords(t.id, 'users', remoteUsers) : [];
      const mergedUsers = sanitizeTenantUsers(
        t.id,
        cleanRemoteUsers.length > 0 ? cleanRemoteUsers : localUsers,
        allTenants
      );
      if (mergedUsers.length > 0) {
        saveTenantDataLocalOnly(t.id, 'users', mergedUsers);
      }

      const foundUser = mergedUsers.find((u) => {
        if (u.isDeleted) return false;
        const isMasterDevAccount =
          t.id === DEFAULT_TENANT.id && (u.username === 'admin' || u.id === 'usr-admin-1');
        if (isMasterDevAccount) return false;
        if (u.email && u.email.trim().toLowerCase() === cleanEmail) return true;
        if (u.username.trim().toLowerCase() === cleanEmail) return true;
        if (
          u.id === t.ownerUserId &&
          t.contactEmail &&
          t.contactEmail.trim().toLowerCase() === cleanEmail
        ) {
          return true;
        }
        return false;
      });

      if (foundUser) {
        matches.push({ tenant: t, user: foundUser });
      }
    }

    if (matches.length === 0) {
      return {
        success: false,
        message:
          'No tenant login account is associated with that email address. Please verify your registered Work Email or contact your Company Administrator.',
      };
    }

    if (matches.length > 1 && !explicitSlug) {
      return {
        success: false,
        message: `This email (${cleanEmail}) is linked to multiple company workspaces. Select your workspace below to send the reset email:`,
        collisionCompanies: matches.map((m) => ({
          id: m.tenant.id,
          name: m.tenant.companyName,
          slug: m.tenant.slug,
        })),
      };
    }

    const chosen = matches[0];
    const sendRes = await sendRealFirebasePasswordResetEmail(
      cleanEmail,
      chosen.tenant.slug,
      chosen.user.password
    );

    if (sendRes.status !== 'sent') {
      return {
        success: false,
        message: sendRes.message,
      };
    }

    return {
      success: true,
      message: sendRes.message,
      resolvedWorkspaceSlug: chosen.tenant.slug,
      resolvedCompanyName: chosen.tenant.companyName,
    };
  };

  // Completes in-app Firebase oobCode reset & syncs the new password directly to matching tenant user(s)
  const completeTenantPasswordReset = async (
    oobCode: string,
    newPassword: string,
    workspaceSlugOrId?: string
  ): Promise<{
    success: boolean;
    message: string;
    email?: string;
    workspaceSlug?: string;
  }> => {
    const cleanNewPass = newPassword.trim();
    if (cleanNewPass.length < 6) {
      return { success: false, message: 'New password must be at least 6 characters long.' };
    }

    const confirmRes = await confirmFirebasePasswordReset(oobCode, cleanNewPass);
    if (!confirmRes.success || !confirmRes.email) {
      return { success: false, message: confirmRes.message };
    }

    const cleanEmail = confirmRes.email;
    let allTenants = tenantsRef.current.length > 0 ? tenantsRef.current : getAllSavedTenants();
    if (isFirebaseSignedIn && isMasterOwnerRef.current) {
      const remoteTenants = await fetchTenantsFromFirebase();
      if (remoteTenants && remoteTenants.length > 0) {
        const deletedIds = getDeletedTenantIds();
        const map = new Map<string, Tenant>();
        allTenants.forEach((t) => {
          if (t && t.id && (t.id === DEFAULT_TENANT.id || !deletedIds.has(t.id))) map.set(t.id, t);
        });
        remoteTenants.forEach((t) => {
          if (t && t.id && (t.id === DEFAULT_TENANT.id || !deletedIds.has(t.id))) map.set(t.id, t);
        });
        allTenants = persistTenantsLocal(Array.from(map.values()));
        tenantsRef.current = allTenants;
        setTenants(allTenants);
      }
    }

    const explicitSlug = workspaceSlugOrId?.trim().toLowerCase();
    const targetTenants = explicitSlug
      ? findMatchingTenantsBySlug(allTenants, explicitSlug)
      : allTenants;

    let updatedSlug: string | undefined;
    for (const t of targetTenants) {
      const localUsers = loadTenantData<User[]>(
        t.id,
        'users',
        t.id === DEFAULT_TENANT.id ? INITIAL_USERS : []
      );
      const remoteUsers =
        isFirebaseSignedIn && (isMasterOwnerRef.current || currentTenantIdRef.current === t.id)
          ? await fetchTenantDataFromFirebase<User[]>(t.id, 'users')
          : null;
      const cleanRemoteUsers = remoteUsers && remoteUsers.length > 0 ? filterPostFlushRecords(t.id, 'users', remoteUsers) : [];
      const mergedUsers = sanitizeTenantUsers(
        t.id,
        cleanRemoteUsers.length > 0 ? cleanRemoteUsers : localUsers,
        allTenants
      );

      const hashedResetPass = await hashPasswordForStorage(cleanNewPass);
      let modified = false;
      const nextUsers = mergedUsers.map((u) => {
        if (u.isDeleted) return u;
        const isMasterDev =
          t.id === DEFAULT_TENANT.id && (u.username === 'admin' || u.id === 'usr-admin-1');
        if (isMasterDev) return u;

        const matchesEmail =
          (u.email && u.email.trim().toLowerCase() === cleanEmail) ||
          u.username.trim().toLowerCase() === cleanEmail ||
          (u.id === t.ownerUserId &&
            t.contactEmail &&
            t.contactEmail.trim().toLowerCase() === cleanEmail);

        if (matchesEmail) {
          modified = true;
          if (!updatedSlug) updatedSlug = t.slug;
          return {
            ...u,
            password: hashedResetPass,
            updatedAt: new Date().toISOString(),
          };
        }
        return u;
      });

      if (modified) {
        saveTenantData(t.id, 'users', nextUsers);
      }
    }

    return {
      success: true,
      email: cleanEmail,
      workspaceSlug: updatedSlug || workspaceSlugOrId,
      message: confirmRes.message,
    };
  };

  const previewTenant = useMemo(() => {
    if (!previewTenantId) return null;
    return tenants.find((t) => t.id === previewTenantId) || null;
  }, [tenants, previewTenantId]);

  const setPreviewTenant = (tenant: Tenant | null) => {
    if (!tenant) {
      setPreviewTenantId(null);
      currentTenantIdRef.current = currentTenantId;
      loadTenantStateIntoMemory(currentTenantId);
    } else {
      setPreviewTenantId(tenant.id);
      currentTenantIdRef.current = tenant.id;
      loadTenantStateIntoMemory(tenant.id);
    }
  };

  const exitTenantPreview = () => {
    setPreviewTenantId(null);
    currentTenantIdRef.current = currentTenantId;
    loadTenantStateIntoMemory(currentTenantId);
  };

  const switchTenant = (tenantId: string) => {
    let target = tenants.find((t) => t.id === tenantId);
    
    // Explicit fallback for Master Developer tenant
    if (!target && tenantId === 'tenant-apex-main') {
      target = DEFAULT_TENANT;
    }

    if (!target) return;
    setPreviewTenantId(null);
    setCurrentTenantId(target.id);
    currentTenantIdRef.current = target.id;
    try {
      localStorage.setItem(STORAGE_KEY_PREFIX + 'current_tenant_id', target.id);
    } catch (e) {
      console.warn('Could not save current_tenant_id:', e);
    }
    loadTenantStateIntoMemory(target.id);
  };

  const switchToMasterStock = () => {
    try {
      if (typeof window !== 'undefined' && window.location.search) {
        window.history.replaceState({}, document.title, window.location.pathname);
      }
    } catch (e) {
      console.warn('Could not clear url query params:', e);
    }

    setPreviewTenantId(null);
    setViewAsUserId(null);

    setCurrentTenantId(DEFAULT_TENANT.id);
    currentTenantIdRef.current = DEFAULT_TENANT.id;
    try {
      localStorage.setItem(STORAGE_KEY_PREFIX + 'current_tenant_id', DEFAULT_TENANT.id);
    } catch (e) {
      console.warn('Could not save current_tenant_id:', e);
    }

    // Load all existing Master tenant data (including all created users, sites, items, teams, projects, and config)
    loadTenantStateIntoMemory(DEFAULT_TENANT.id);

    const existingUsers = loadTenantData<User[]>(DEFAULT_TENANT.id, 'users', INITIAL_USERS);
    const cleanUsers = sanitizeAndRecoverApexUsers(existingUsers);
    setUsers(cleanUsers);
    saveTenantDataLocalOnly(DEFAULT_TENANT.id, 'users', cleanUsers);

    const masterAdmin = cleanUsers.find((u) => u.username === 'admin') || INITIAL_USERS[0];
    setAuthUser(masterAdmin);
    setCurrentUser(masterAdmin);
  };

  const registerTenant = async (
    form: TenantRegistrationForm
  ): Promise<{ success: boolean; message: string; tenant?: Tenant }> => {
    try {
      const cleanName = form.companyName.trim();
      const cleanAdminFullName = stripSuperAdminSuffix(form.adminFullName);
      if (!cleanName) {
        return { success: false, message: 'Company Name is required.' };
      }
      const industryValidation = validateIndustrySelection(form.industryType, form.industryLabel);
      if (
        !industryValidation.valid ||
        !industryValidation.industryType ||
        !industryValidation.industryLabel
      ) {
        return {
          success: false,
          message: industryValidation.error || 'Please select your business industry.',
        };
      }
      const resolvedIndustryType = industryValidation.industryType;
      const resolvedIndustryLabel = industryValidation.industryLabel;
      const resolvedIndustryProfile = getIndustryProfile(resolvedIndustryType);

      if (!cleanAdminFullName || cleanAdminFullName.length < 2 || isGenericSuperAdminName(cleanAdminFullName)) {
        return {
          success: false,
          message:
            'Super Admin personal Full Name is mandatory (e.g. Kamal Perera). Generic names like "Admin" or "Super Admin" are not allowed.',
        };
      }
      if (!form.adminEmail.trim()) {
        return { success: false, message: 'Admin email is required.' };
      }
      if (!form.adminPassword.trim() || form.adminPassword.length < 6) {
        return { success: false, message: 'Password must be at least 6 characters.' };
      }

      // Audit C4: Derive stretched PBKDF2-SHA256 hash BEFORE creating or persisting the admin user anywhere
      const hashedAdminPassword = await hashPasswordForStorage(form.adminPassword);
      if (!hashedAdminPassword) {
        return { success: false, message: 'Failed to secure administrator password. Please retry.' };
      }

      // Strictly sanitize both custom slugs and company names so tenantId always satisfies Firebase RTDB /^tenant-[a-zA-Z0-9_-]+$/
      const rawSlugSource = (form.slug?.trim() || cleanName).toLowerCase();
      const slug =
        rawSlugSource
          .replace(/[^a-z0-9-]+/g, '-')
          .replace(/-+/g, '-')
          .replace(/^-|-$/g, '')
          .slice(0, 60) || 'company';
      const deletedSet = getDeletedTenantIds();
      let tenantId = `tenant-${slug}-${Math.floor(1000 + Math.random() * 9000)}`;
      while (deletedSet.has(tenantId)) {
        tenantId = `tenant-${slug}-${Math.floor(1000 + Math.random() * 9000)}`;
      }

      const pricingMetrics = computePlatformPricingMetrics(platformPricing);
      const resolvedCountry = form.country?.trim() || '';
      const resolvedCurrencySymbol =
        form.currencySymbol?.trim() || getDefaultCurrencyForCountry(resolvedCountry) || '$';

      const newTenant: Tenant = {
        id: tenantId,
        companyName: cleanName,
        slug,
        industryType: resolvedIndustryType,
        industryLabel: resolvedIndustryLabel,
        contactEmail: form.adminEmail.trim(),
        contactPhone: form.contactPhone?.trim() || '',
        currencySymbol: resolvedCurrencySymbol,
        country: resolvedCountry,
        subscription: {
          plan: 'free_trial',
          status: 'trialing',
          trialStartedAt: new Date().toISOString(),
          trialEndsAt: new Date(Date.now() + pricingMetrics.trialDays * 24 * 60 * 60 * 1000).toISOString(),
          monthlyPrice: pricingMetrics.monthlyPrice,
          annualPrice: pricingMetrics.annualPrice,
          currency: pricingMetrics.currency || 'USD',
          paymentMethodStatus: 'pending_setup',
        },
        createdAt: new Date().toISOString(),
        ownerUserId: `usr-${slug}-admin`,
        adminFullName: cleanAdminFullName,
        isActive: true,
      };

      // Create owner user for new tenant with PBKDF2 hash ONLY (never plaintext)
      const newAdminUser: User = {
        id: `usr-${slug}-admin`,
        username: form.adminEmail.trim(),
        email: form.adminEmail.trim().toLowerCase(),
        fullName: cleanAdminFullName,
        siteId: 'all',
        role: 'Super Admin Central',
        password: hashedAdminPassword,
        createdAt: new Date().toISOString(),
        tenantId,
      };

      // Create initial main yard for new tenant
      const newInitialSite: Site = {
        id: `site-${slug}-main`,
        name: form.initialWarehouseName?.trim() || 'Central Main Warehouse',
        isMainWarehouse: true,
        supervisorName: cleanAdminFullName,
        location: `${cleanName} Logistics Yard`,
        contactNumber: form.contactPhone?.trim() || '',
        createdAt: new Date().toISOString(),
      };

      const tenantConfig: SystemConfig = {
        companyName: cleanName,
        systemName: 'ApexStox Stock & Site Management System',
        defaultLowStockThreshold: 15,
        currencySymbol: resolvedCurrencySymbol,
        address: 'Central Logistics Yard & Operations Hub',
        phone: form.contactPhone?.trim() || '',
        email: form.adminEmail.trim(),
        country: resolvedCountry || undefined,
        industryType: resolvedIndustryType,
        industryLabel: resolvedIndustryLabel,
      };

      const initialAuditLog: AuditLogEntry = {
        id: `audit-${Date.now()}`,
        timestamp: new Date().toISOString(),
        action: 'TENANT_REGISTERED',
        referenceNo: tenantId,
        siteName: newInitialSite.name,
        performedBy: newAdminUser.fullName,
        details: `Workspace registered for ${cleanName} (Industry: ${resolvedIndustryLabel}). ${pricingMetrics.trialDays}-Day Free Trial activated ($${pricingMetrics.monthlyPriceFormatted}/mo).`,
      };

      const tenantInitialTemplate: LetterheadTemplate = {
        ...DEFAULT_LETTERHEAD_TEMPLATES[0],
        id: 'tpl-iso-9001-standard',
        templateName: 'ISO 9001:2015 Standard Controlled Format',
        companyName: cleanName.toUpperCase(),
        subtitle: resolvedIndustryProfile.terminology.letterheadSubtitle,
        tel: form.contactPhone?.trim() || '',
        fax: '',
        email: form.adminEmail.trim(),
        address: resolvedCountry
          ? `${resolvedCountry} — Head Office & Central Warehouse Operations`
          : 'Head Office & Central Warehouse Operations',
        logoText: deriveCompanyMonogram(cleanName),
        preparedBy: newAdminUser.fullName,
        reviewedBy: newAdminUser.fullName,
        approvedBy: newAdminUser.fullName,
      };

      // Provision workspace on backend using authenticated Service Account & obtain Bearer + Firebase Custom Auth Token
      const serverReg = await registerTenantWithServer({
        tenant: newTenant,
        adminUser: newAdminUser,
        initialSite: newInitialSite,
        config: tenantConfig,
        initialAuditLog,
        initialTemplate: tenantInitialTemplate,
      });

      if (serverReg.backendAvailable && !serverReg.success) {
        return {
          success: false,
          message: serverReg.message || 'Failed to register company workspace on server.',
        };
      }

      // Save initial clean datasets specifically for this new tenantId (already PBKDF2-hashed & signed into Firebase Auth)
      saveTenantData(tenantId, 'config', tenantConfig);
      saveTenantData(tenantId, 'users', [newAdminUser]);
      saveTenantData(tenantId, 'sites', [newInitialSite]);
      saveTenantData(tenantId, 'items', []);
      saveTenantData(tenantId, 'teams', []);
      saveTenantData(tenantId, 'mainStockEntries', []);
      saveTenantData(tenantId, 'stockRequests', []);
      saveTenantData(tenantId, 'teamIssues', []);
      saveTenantData(tenantId, 'teamReturns', []);
      saveTenantData(tenantId, 'projects', []);
      saveTenantData(tenantId, 'projectUsages', []);
      saveTenantData(tenantId, 'branchReturns', []);
      saveTenantData(tenantId, 'damagedRestorations', []);
      saveTenantData(tenantId, 'backups', []);
      saveTenantData(tenantId, 'auditLogs', [initialAuditLog]);
      saveTenantData(tenantId, 'suppliers', []);
      saveTenantData(tenantId, 'clients', []);
      saveTenantData(tenantId, 'clientFreeIssues', []);
      saveTenantData(tenantId, 'crossProjectRequests', []);
      saveTenantData(tenantId, 'purchaseOrders', []);
      saveTenantData(tenantId, 'supplierReturns', []);
      saveTenantData(tenantId, 'serviceRepairs', []);
      saveTenantData(tenantId, 'serializedUnits', []);
      saveTenantData(tenantId, 'letterheadTemplates', [tenantInitialTemplate]);
      saveTenantData(tenantId, 'digitalSignatures', []);

      // Update local tenants registry (cloud saasTenants was written by serverReg under locked-down RTDB rules)
      const baseList = tenantsRef.current.length > 0 ? tenantsRef.current : tenants;
      const updatedTenants = persistTenantsLocal([...baseList.filter((t) => t.id !== newTenant.id), newTenant]);
      tenantsRef.current = updatedTenants;
      setTenants(updatedTenants);
      if (!serverReg.backendAvailable && isMasterOwnerRef.current) {
        writeTenantsToFirebase(updatedTenants, {
          changedTenantIds: [newTenant.id],
          allowSubscriptionOverwrite: true,
        }).catch(console.warn);
      }

      // Switch context to new tenant
      setCurrentTenantId(newTenant.id);
      currentTenantIdRef.current = newTenant.id;
      try {
        localStorage.setItem(STORAGE_KEY_PREFIX + 'current_tenant_id', newTenant.id);
      } catch (e) {
        console.warn('Could not save current_tenant_id:', e);
      }

      // Load clean tenant state into memory
      loadTenantStateIntoMemory(newTenant.id);

      // Log in automatically with PBKDF2-secured user record & active backend session
      setSuperAdminOperatorNameState(cleanAdminFullName);
      setCurrentUser(newAdminUser);
      setIsAuthenticated(true);
      try {
        localStorage.setItem(STORAGE_KEY_PREFIX + 'is_authenticated', 'true');
        localStorage.setItem(STORAGE_KEY_PREFIX + 'auth_user_id', newAdminUser.id);
        localStorage.setItem(STORAGE_KEY_PREFIX + 'super_admin_operator_name', cleanAdminFullName);
      } catch (e) {
        console.warn('Could not save auth state:', e);
      }

      return {
        success: true,
        message: `Welcome to your new workspace, ${cleanName}! Your ${pricingMetrics.trialDays}-Day Free Trial is now active.`,
        tenant: newTenant,
      };
    } catch (err: any) {
      return { success: false, message: err?.message || 'Failed to register company workspace.' };
    }
  };

  const isMasterOwner = useMemo(() => {
    if (!isAuthenticated || !authUser || viewAsUser) return false;
    const isOnMasterAccount =
      currentTenantId === DEFAULT_TENANT.id || currentTenantId === 'tenant-apex-main';
    const isMasterAdminUser =
      authUser.id === 'usr-admin-1' || authUser.username === 'admin';
    return Boolean(isOnMasterAccount && isMasterAdminUser && !isReadOnlyViewer(authUser.role));
  }, [isAuthenticated, authUser, viewAsUser, currentTenantId]);

  useEffect(() => {
    isMasterOwnerRef.current = isMasterOwner;
  }, [isMasterOwner]);

  const applyRemoteTenantsMerge = useCallback(
    (remoteList: Tenant[], remoteDeletedMap?: Record<string, number> | null) => {
      const deletedIds = mergeRemoteDeletedTenantIds(remoteDeletedMap || {});
      if (remoteList && remoteList.length > 0) {
        hasHydratedRemoteTenantsRef.current = true;
        const map = new Map<string, Tenant>();
        (tenantsRef.current.length > 0 ? tenantsRef.current : getAllSavedTenants()).forEach((t) => {
          if (t && t.id && (t.id === DEFAULT_TENANT.id || !deletedIds.has(t.id))) map.set(t.id, t);
        });
        remoteList.forEach((t) => {
          if (t && t.id && (t.id === DEFAULT_TENANT.id || !deletedIds.has(t.id))) map.set(t.id, t);
        });
        const merged = persistTenantsLocal(Array.from(map.values()));
        tenantsRef.current = merged;
        setTenants(merged);
        return merged;
      }
      if (deletedIds.size > 0) {
        const filtered = (tenantsRef.current.length > 0 ? tenantsRef.current : getAllSavedTenants()).filter(
          (t) => t.id === DEFAULT_TENANT.id || t.id === 'tenant-apex-main' || !deletedIds.has(t.id)
        );
        const persisted = persistTenantsLocal(filtered);
        tenantsRef.current = persisted;
        setTenants(persisted);
        return persisted;
      }
      return tenantsRef.current;
    },
    []
  );

  const refreshTenantsFromCloud = useCallback(
    async (force = false): Promise<{ count: number; cloudConnected: boolean }> => {
      if (!isMasterOwnerRef.current) {
        return { count: tenantsRef.current.length, cloudConnected: false };
      }

      const TENANTS_CACHE_KEY = 'apex_saas_tenants_fetched_at_v1';
      if (!force) {
        try {
          const lastFetched = Number(sessionStorage.getItem(TENANTS_CACHE_KEY) || '0');
          // Never treat a single DEFAULT_TENANT-only list as a warm cloud cache
          if (Date.now() - lastFetched < 5 * 60 * 1000 && tenantsRef.current.length > 1) {
            return { count: tenantsRef.current.length, cloudConnected: true };
          }
        } catch {}
      }

      let remoteDeletedMap: Record<string, number> = {};
      let remoteList: Tenant[] = [];
      let cloudConnected = false;

      if (isMasterOwnerFirebaseSession()) {
        try {
          const [delMap, list] = await Promise.all([
            fetchDeletedTenantsFromFirebase(),
            fetchTenantsFromFirebase(),
          ]);
          remoteDeletedMap = delMap || {};
          remoteList = list || [];
          if (remoteList.length > 0) {
            cloudConnected = true;
          }
        } catch {
          // fall through to authenticated server fallback
        }
      }

      // Server-authenticated fallback (works even if Firebase Web SDK custom token isn't active yet)
      if (!cloudConnected) {
        try {
          const token = (await getCurrentFirebaseIdToken()) || getApiSessionToken();
          if (token) {
            const res = await fetch('/api/tenants/admin', {
              method: 'GET',
              headers: {
                Accept: 'application/json',
                Authorization: `Bearer ${token}`,
                'X-Requested-With': 'XMLHttpRequest',
              },
            });
            const contentType = res.headers.get('content-type') || '';
            if (res.ok && contentType.includes('application/json')) {
              const data = await res.json();
              if (data?.cloudConnected && Array.isArray(data?.tenants)) {
                remoteList = data.tenants as Tenant[];
                remoteDeletedMap = (data.deletedTenants as Record<string, number>) || {};
                cloudConnected = true;
              }
            }
          }
        } catch {
          // ignore network errors in offline/local preview mode
        }
      }

      const merged = applyRemoteTenantsMerge(remoteList, remoteDeletedMap);
      if (cloudConnected && remoteList.length > 0) {
        try {
          sessionStorage.setItem(TENANTS_CACHE_KEY, String(Date.now()));
        } catch {}
      }
      return { count: merged.length, cloudConnected };
    },
    [applyRemoteTenantsMerge]
  );

  // Fetch & subscribe to remote saasTenants + saasDeletedTenants when signed in as Master Owner
  useEffect(() => {
    if (!isAuthenticated || !isMasterOwner) return;

    void refreshTenantsFromCloud(false);

    if (!isFirebaseSignedIn || !isMasterOwnerFirebaseSession()) return;

    const unsubTenants = subscribeToFirebaseTenants((liveTenants) => {
      if (liveTenants && liveTenants.length > 0) {
        applyRemoteTenantsMerge(liveTenants);
      }
    });
    const unsubDeleted = subscribeToFirebaseDeletedTenants((liveDeletedMap) => {
      applyRemoteTenantsMerge([], liveDeletedMap);
    });

    return () => {
      unsubTenants();
      unsubDeleted();
    };
  }, [isAuthenticated, isFirebaseSignedIn, isMasterOwner, refreshTenantsFromCloud, applyRemoteTenantsMerge]);

  const isDemoSandboxWorkspace = useMemo(() => {
    const activeTid = currentTenantIdRef.current || activeTenantId;
    const targetTenant = tenantsRef.current.find((t) => t.id === activeTid) || currentTenant;
    if (!targetTenant) return false;
    const slug = (targetTenant.slug || '').toLowerCase();
    const name = (targetTenant.companyName || '').toLowerCase();
    return (
      slug.includes('demo') ||
      slug.includes('sandbox') ||
      name.includes('demo') ||
      name.includes('sandbox')
    );
  }, [activeTenantId, currentTenant]);

  type PermissionAction =
    | 'write'
    | 'saas-owner'
    | 'central-admin'
    | 'procurement-admin'
    | 'site-operation'
    | 'demo-sandbox';

  const assertPermission = (action: PermissionAction, targetSiteId?: string): void => {
    if (!currentUser) {
      throw new Error('ACCESS_DENIED: You must be signed in to perform this action.');
    }
    if (isReadOnlyViewer(currentUser.role)) {
      throw new Error(
        'ACCESS_DENIED: Read-Only Viewer accounts cannot perform write or mutation actions.'
      );
    }

    const isCentral = isSuperAdmin(currentUser.role) || currentUser.username === 'admin';
    const isCentralOrAll =
      isCentralOrAllSiteAdmin(currentUser.role) || currentUser.username === 'admin';

    switch (action) {
      case 'write':
        return;
      case 'saas-owner':
        if (!isMasterOwner) {
          throw new Error(
            'ACCESS_DENIED: Only the SaaS Master Owner can perform global platform or cross-tenant actions.'
          );
        }
        return;
      case 'demo-sandbox':
        if (!isMasterOwner || !isDemoSandboxWorkspace) {
          throw new Error(
            'ACCESS_DENIED: Demo reset/clear tools are disabled in live production workspaces and require SaaS Master Owner privileges in a Demo Sandbox.'
          );
        }
        return;
      case 'central-admin':
        if (!isCentral) {
          throw new Error(
            'ACCESS_DENIED: Only Central Administrator (Super Admin Central) can perform this action.'
          );
        }
        return;
      case 'procurement-admin':
        if (!isCentralOrAll) {
          throw new Error(
            'ACCESS_DENIED: Only Central HQ or All-Site Administrators can perform procurement, supplier, or central warehouse actions.'
          );
        }
        return;
      case 'site-operation': {
        if (isCentralOrAll) return;
        const cleanSiteId = (targetSiteId || '').trim();
        if (!cleanSiteId || cleanSiteId === 'MAIN') {
          throw new Error(
            'ACCESS_DENIED: Central HQ warehouse operations require Central Administrator privileges.'
          );
        }
        if (!userHasSiteAccess(currentUser, cleanSiteId, sites)) {
          const siteLabel = sites.find((s) => s.id === cleanSiteId)?.name || cleanSiteId;
          throw new Error(
            `ACCESS_DENIED: You do not have branch permission for "${siteLabel}".`
          );
        }
        return;
      }
    }
  };

  const updateTenantSubscription = (
    tenantId: string,
    subscriptionUpdates: Partial<TenantSubscription>
  ) => {
    const isSelfWorkspace = tenantId === currentTenantIdRef.current;
    if (!isMasterOwner) {
      if (!isSelfWorkspace) {
        assertPermission('saas-owner');
      }
      assertPermission('central-admin');
    }

    const targetTenantBefore = tenantsRef.current.find((t) => t.id === tenantId) || tenants.find((t) => t.id === tenantId);
    const changedKeys = Object.keys(subscriptionUpdates || {}).filter(
      (k) => (subscriptionUpdates as Record<string, unknown>)[k] !== undefined
    );

    setTenants((prev) => {
      const updated = persistTenantsLocal(
        prev.map((t) => {
          if (t.id === tenantId) {
            return {
              ...t,
              subscription: {
                ...t.subscription,
                ...subscriptionUpdates,
              },
            };
          }
          return t;
        })
      );
      tenantsRef.current = updated;
      if (isMasterOwnerRef.current) {
        writeTenantsToFirebase(updated, {
          changedTenantIds: [tenantId],
          allowSubscriptionOverwrite: true,
        }).catch(console.warn);
      }
      return updated;
    });

    addAuditLog(
      'TENANT_SUBSCRIPTION_UPDATED',
      tenantId,
      targetTenantBefore?.companyName || 'SaaS Platform',
      `Updated subscription for tenant "${targetTenantBefore?.companyName || tenantId}". Changed fields: ${changedKeys.join(', ') || 'none'}${subscriptionUpdates.status ? ` (Status: ${subscriptionUpdates.status})` : ''}${subscriptionUpdates.plan ? ` (Plan: ${subscriptionUpdates.plan})` : ''}.`
    );
  };

  const updatePlatformPricing = (
    updates: Partial<PlatformPricingConfig>,
    syncExistingTenants = true
  ) => {
    assertPermission('saas-owner');
    const changedKeys = Object.keys(updates || {});
    const prevPricing = platformPricingRef.current;
    const previousBankQr = prevPricing?.bankQrImage;

    const mergedRaw = {
      ...prevPricing,
      ...updates,
      updatedAt: new Date().toISOString(),
    };
    const metrics = computePlatformPricingMetrics(mergedRaw);
    const nextPricing: PlatformPricingConfig = {
      ...DEFAULT_PLATFORM_PRICING,
      ...mergedRaw,
      monthlyPrice: metrics.monthlyPrice,
      annualPrice: metrics.annualPrice,
      trialDays: metrics.trialDays,
      includedSiteBranches: metrics.includedSiteBranches,
      extraSiteMonthlyPrice: metrics.extraSiteMonthlyPrice,
      trialPlanName: updates.trialPlanName || `${metrics.trialDays}-Day Free Trial`,
      landingVideos: normalizeLandingVideos(mergedRaw.landingVideos),
      tutorialVideos: normalizeTutorialVideos(mergedRaw.tutorialVideos),
    };

    platformPricingRef.current = nextPricing;
    setPlatformPricing(nextPricing);

    try {
      localStorage.setItem('apex_platform_pricing_config_v1', JSON.stringify(nextPricing));
      sessionStorage.setItem('apex_platform_pricing_fetched_at_v1', String(Date.now()));
    } catch (err) {
      console.warn('Failed to save platform pricing to localStorage:', err);
    }

    writePlatformPricingToFirebase(nextPricing).catch(console.warn);

    if (syncExistingTenants) {
      const updatedTenants = persistTenantsLocal(
        tenantsRef.current.map((t) => {
          const isAnnual = t.subscription.plan === 'pro_annual' || t.subscription.billingCycle === 'annual';
          return {
            ...t,
            subscription: {
              ...t.subscription,
              monthlyPrice: isAnnual ? metrics.annualMonthlyEquivalent : metrics.monthlyPrice,
              annualPrice: metrics.annualPrice,
            },
          };
        })
      );
      tenantsRef.current = updatedTenants;
      setTenants(updatedTenants);
      if (hasHydratedRemoteTenantsRef.current || updatedTenants.length > 1) {
        writeTenantsToFirebase(updatedTenants, {
          allowSubscriptionOverwrite: false,
          pricingSyncOnly: true,
        }).catch(console.warn);
      }
    }

    if (
      updates.bankQrImage !== undefined &&
      previousBankQr &&
      previousBankQr !== updates.bankQrImage
    ) {
      void deleteImageAssetFromR2(previousBankQr, 'master');
    }

    addAuditLog(
      'PLATFORM_PRICING_UPDATED',
      'PLATFORM-PRICING',
      'SaaS Master Console',
      `Updated global SaaS platform pricing configuration. Changed fields: ${changedKeys.join(', ') || 'none'} (syncExistingTenants=${syncExistingTenants}).`
    );
  };

  const updateTenantDetails = (
    tenantId: string,
    updates: Partial<
      Pick<
        Tenant,
        | 'companyName'
        | 'contactEmail'
        | 'contactPhone'
        | 'currencySymbol'
        | 'country'
        | 'slug'
        | 'emailVerified'
        | 'industryType'
        | 'industryLabel'
      >
    >
  ) => {
    const isSelfWorkspace = tenantId === currentTenantIdRef.current;
    if (!isMasterOwner) {
      if (!isSelfWorkspace) {
        assertPermission('saas-owner');
      }
      assertPermission('central-admin');
    }

    const targetTenantBefore = tenantsRef.current.find((t) => t.id === tenantId) || tenants.find((t) => t.id === tenantId);
    const changedKeys = Object.keys(updates || {});

    setTenants((prev) => {
      const updated = persistTenantsLocal(
        prev.map((t) => {
          if (t.id === tenantId) {
            return {
              ...t,
              ...updates,
            };
          }
          return t;
        })
      );
      tenantsRef.current = updated;
      if (isMasterOwnerRef.current) {
        writeTenantsToFirebase(updated, {
          changedTenantIds: [tenantId],
          allowSubscriptionOverwrite: false,
        }).catch(console.warn);
      }
      return updated;
    });

    // Keep tenantsData/{tenantId}/config synced with updated company & industry metadata
    if (tenantId === currentTenantIdRef.current) {
      setConfig((prev) => {
        const merged: SystemConfig = {
          ...prev,
          ...(updates.companyName ? { companyName: updates.companyName } : {}),
          ...(updates.contactEmail ? { email: updates.contactEmail } : {}),
          ...(updates.contactPhone !== undefined ? { phone: updates.contactPhone } : {}),
          ...(updates.currencySymbol ? { currencySymbol: updates.currencySymbol } : {}),
          ...(updates.industryType ? { industryType: updates.industryType } : {}),
          ...(updates.industryLabel !== undefined ? { industryLabel: updates.industryLabel } : {}),
        };
        saveTenantData(tenantId, 'config', merged);
        return merged;
      });
    } else if (
      updates.companyName ||
      updates.contactEmail ||
      updates.contactPhone !== undefined ||
      updates.currencySymbol ||
      updates.industryType ||
      updates.industryLabel !== undefined
    ) {
      const existingRemoteConfig = loadTenantData<SystemConfig>(tenantId, 'config', {
        companyName: updates.companyName || targetTenantBefore?.companyName || 'Company Workspace',
        systemName: 'ApexStox Stock & Site Management System',
        defaultLowStockThreshold: 15,
        currencySymbol: updates.currencySymbol || targetTenantBefore?.currencySymbol || '$',
        address: 'Central Logistics Yard & Operations Hub',
        phone: updates.contactPhone ?? targetTenantBefore?.contactPhone ?? '',
        email: updates.contactEmail || targetTenantBefore?.contactEmail || '',
      });
      const mergedOtherConfig: SystemConfig = {
        ...existingRemoteConfig,
        ...(updates.companyName ? { companyName: updates.companyName } : {}),
        ...(updates.contactEmail ? { email: updates.contactEmail } : {}),
        ...(updates.contactPhone !== undefined ? { phone: updates.contactPhone } : {}),
        ...(updates.currencySymbol ? { currencySymbol: updates.currencySymbol } : {}),
        ...(updates.industryType ? { industryType: updates.industryType } : {}),
        ...(updates.industryLabel !== undefined ? { industryLabel: updates.industryLabel } : {}),
      };
      saveTenantData(tenantId, 'config', mergedOtherConfig);
    }

    addAuditLog(
      'TENANT_DETAILS_UPDATED',
      tenantId,
      updates.companyName || targetTenantBefore?.companyName || 'SaaS Platform',
      `Updated tenant details for "${targetTenantBefore?.companyName || tenantId}". Changed fields: ${changedKeys.join(', ') || 'none'}.`
    );
  };

  // Automatic Email Link Verification Listener (handles ?mode=verifyEmail&oobCode=..., ?emailVerified=true, and background focus checks)
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const params = new URLSearchParams(window.location.search);
    const mode = params.get('mode');
    const oobCode = params.get('oobCode');
    const verifiedParam = params.get('emailVerified');

    if (mode === 'verifyEmail' && oobCode) {
      applyEmailVerificationCodeFromUrl(oobCode).then((verified) => {
        if (verified && currentTenantIdRef.current) {
          updateTenantDetails(currentTenantIdRef.current, { emailVerified: true });
          updateTenantSubscription(currentTenantIdRef.current, { paymentMethodStatus: 'active' });
        }
      });
      try {
        const cleanUrl = new URL(window.location.href);
        cleanUrl.searchParams.delete('mode');
        cleanUrl.searchParams.delete('oobCode');
        cleanUrl.searchParams.delete('apiKey');
        cleanUrl.searchParams.delete('lang');
        window.history.replaceState({}, document.title, cleanUrl.toString());
      } catch {}
    } else if (verifiedParam === 'true' && currentTenant && !currentTenant.emailVerified) {
      const targetEmail =
        (currentTenant.contactEmail?.includes('@') ? currentTenant.contactEmail : '') ||
        (currentUser?.username?.includes('@') ? currentUser.username : '');
      if (targetEmail) {
        checkRealFirebaseEmailVerified(targetEmail, currentUser?.password).then((res) => {
          if (res.verified) {
            updateTenantDetails(currentTenant.id, { emailVerified: true });
            updateTenantSubscription(currentTenant.id, { paymentMethodStatus: 'active' });
          }
        });
      }
      try {
        const cleanUrl = new URL(window.location.href);
        cleanUrl.searchParams.delete('emailVerified');
        window.history.replaceState({}, document.title, cleanUrl.toString());
      } catch {}
    }
  }, [currentTenant?.id, currentTenant?.emailVerified, currentTenant?.contactEmail, currentUser?.username, currentUser?.password]);

  const deleteTenant = (tenantId: string) => {
    assertPermission('saas-owner');
    if (!tenantId || tenantId === DEFAULT_TENANT.id || tenantId === 'tenant-apex-main') {
      console.warn('Cannot delete default master tenant.');
      return;
    }

    const deletedTenantRecord = tenantsRef.current.find((t) => t.id === tenantId) || tenants.find((t) => t.id === tenantId);

    // 1. Record permanent deletion tombstone locally & purge every localStorage key for this tenant
    const deletedIds = markTenantDeletedLocal(tenantId);

    // 2. Update React state & synchronize both localStorage tenant registry keys
    const baseList = tenantsRef.current.length > 0 ? tenantsRef.current : tenants;
    const updatedTenants = persistTenantsLocal(
      baseList.filter((t) => t.id !== tenantId && (t.id === DEFAULT_TENANT.id || !deletedIds.has(t.id)))
    );
    tenantsRef.current = updatedTenants;
    setTenants(updatedTenants);

    // 3. Atomically update saasTenants, record saasDeletedTenants tombstone, and wipe tenantsData/{tenantId} in Firebase RTDB
    deleteTenantInFirebase(tenantId, updatedTenants).catch(console.warn);

    addAuditLog(
      'TENANT_DELETED',
      tenantId,
      'SaaS Master Console',
      `Permanently deleted tenant workspace "${deletedTenantRecord?.companyName || tenantId}" (${deletedTenantRecord?.contactEmail || 'no-email'}).`
    );

    if (previewTenantId === tenantId) {
      setPreviewTenantId(null);
    }

    if (currentTenantId === tenantId || currentTenantIdRef.current === tenantId) {
      try {
        if (typeof window !== 'undefined' && window.location.search) {
          window.history.replaceState({}, document.title, window.location.pathname);
        }
      } catch {}
      setCurrentTenantId(DEFAULT_TENANT.id);
      currentTenantIdRef.current = DEFAULT_TENANT.id;
      try {
        localStorage.setItem(STORAGE_KEY_PREFIX + 'current_tenant_id', DEFAULT_TENANT.id);
      } catch (e) {
        console.warn('Could not save current_tenant_id:', e);
      }
      loadTenantStateIntoMemory(DEFAULT_TENANT.id);
    }
  };

  // Firebase Realtime Database Live State (updated truthfully via `.info/connected` + Firebase Auth state)
  const [firebaseConnected, setFirebaseConnected] = useState<boolean>(
    () => Boolean(firebaseAuth.currentUser) && (typeof navigator === 'undefined' || navigator.onLine !== false)
  );
  const [isFirebaseSyncing, setIsFirebaseSyncing] = useState<boolean>(false);

  const isMasterWorkspaceActive = () =>
    !isFlushingRef.current &&
    (currentTenantIdRef.current === DEFAULT_TENANT.id || currentTenantIdRef.current === 'tenant-apex-main');

  // Local storage synchronization on React state updates
  // NOTE: Explicit CRUD / workflow actions already call saveTenantData(tenantId, key, next) -> writeTenantDataToFirebase,
  // so passive useEffects persist locally without triggering duplicate full-collection echo writes or root node writes.
  const persistStateLocally = <T,>(key: string, data: T) => {
    if (isFlushingRef.current) return;
    const targetTenantId = currentTenantIdRef.current;
    if (!targetTenantId || loadedTenantIdRef.current !== targetTenantId) return;
    if ((isHydratingTenantRef.current || isApplyingRemoteRef.current) && Array.isArray(data) && data.length === 0) {
      return;
    }
    saveTenantDataLocalOnly(targetTenantId, key, data);
  };

  useEffect(() => {
    persistStateLocally('items', items);
  }, [items]);

  useEffect(() => {
    persistStateLocally('stockRequests', stockRequests);
  }, [stockRequests]);

  useEffect(() => {
    persistStateLocally('mainStockEntries', mainStockEntries);
  }, [mainStockEntries]);

  useEffect(() => {
    persistStateLocally('sites', sites);
  }, [sites]);

  useEffect(() => {
    persistStateLocally('teams', teams);
  }, [teams]);

  useEffect(() => {
    persistStateLocally('users', users);
  }, [users]);

  useEffect(() => {
    persistStateLocally('teamIssues', teamIssues);
  }, [teamIssues]);

  useEffect(() => {
    persistStateLocally('teamReturns', teamReturns);
  }, [teamReturns]);

  useEffect(() => {
    persistStateLocally('projects', projects);
  }, [projects]);

  useEffect(() => {
    persistStateLocally('projectTypes', projectTypes);
  }, [projectTypes]);

  // Legacy auto-section-pruning effect intentionally removed: all user sections from backups and registrations are preserved intact.

  useEffect(() => {
    persistStateLocally('projectUsages', projectUsages);
  }, [projectUsages]);

  useEffect(() => {
    persistStateLocally('clientFreeIssues', clientFreeIssues);
  }, [clientFreeIssues]);

  useEffect(() => {
    persistStateLocally('clients', clients);
  }, [clients]);

  useEffect(() => {
    persistStateLocally('branchReturns', branchReturns);
  }, [branchReturns]);

  useEffect(() => {
    persistStateLocally('damagedRestorations', damagedRestorations);
  }, [damagedRestorations]);

  useEffect(() => {
    persistStateLocally('backups', backups);
  }, [backups]);

  useEffect(() => {
    persistStateLocally('auditLogs', auditLogs);
  }, [auditLogs]);

  useEffect(() => {
    persistStateLocally('config', config);
  }, [config]);

  useEffect(() => {
    persistStateLocally('letterheadTemplates', letterheadTemplates);
  }, [letterheadTemplates]);

  useEffect(() => {
    persistStateLocally('digitalSignatures', digitalSignatures);
  }, [digitalSignatures]);

  useEffect(() => {
    persistStateLocally('suppliers', suppliers);
  }, [suppliers]);

  useEffect(() => {
    persistStateLocally('purchaseOrders', purchaseOrders);
  }, [purchaseOrders]);

  useEffect(() => {
    persistStateLocally('supplierReturns', supplierReturns);
  }, [supplierReturns]);

  useEffect(() => {
    persistStateLocally('serviceRepairs', serviceRepairs);
  }, [serviceRepairs]);

  useEffect(() => {
    persistStateLocally('serializedUnits', serializedUnits);
  }, [serializedUnits]);

  useEffect(() => {
    persistStateLocally('activeTemplateId', activeTemplateId);
  }, [activeTemplateId]);

  const syncWithFirebaseNow = async () => {
    setIsFirebaseSyncing(true);
    try {
      const targetId = currentTenantIdRef.current || activeTenantId;
      reconnectFirebaseRealtime();
      if (firebaseAuth.currentUser) {
        await getCurrentFirebaseIdToken().catch(() => null);
        // Push any queued offline writes safely (merging with live cloud state) before pulling
        await flushPendingFirebaseWrites(targetId).catch(() => 0);
        if (isMasterOwnerRef.current) {
          await refreshTenantsFromCloud(true).catch(() => undefined);
        }
        // Strictly pull authoritative Cloud state — never overwrite Cloud with stale localStorage from this device!
        await syncTenantCollectionsFromFirebase(targetId, {
          forceFullRefresh: true,
          replaceFromCloud: true,
        });
        setFirebaseConnected(typeof navigator === 'undefined' || navigator.onLine !== false);
      } else {
        setFirebaseConnected(false);
      }
    } catch (err) {
      console.error('Manual Firebase sync error:', err);
      setFirebaseConnected(false);
    } finally {
      setIsFirebaseSyncing(false);
    }
  };

  // Active (non-deleted) views
  const activeSites = useMemo(() => sites.filter((s) => !s.isDeleted), [sites]);
  const activeUsers = useMemo(() => users.filter((u) => !u.isDeleted), [users]);
  const activeItems = useMemo(() => items.filter((i) => !i.isDeleted), [items]);
  const activeTeams = useMemo(() => teams.filter((t) => !t.isDeleted), [teams]);
  const activeProjects = useMemo(() => projects.filter((p) => !p.isDeleted), [projects]);
  const activeProjectTypes = useMemo(() => projectTypes.filter((pt) => !pt.isDeleted), [projectTypes]);
  const resolvedIndustry = useMemo(
    () => resolveTenantIndustry(currentTenant, config, activeProjectTypes),
    [currentTenant, config, activeProjectTypes]
  );
  const activeIndustryType = resolvedIndustry.industryType;
  const activeIndustryLabel = resolvedIndustry.industryLabel;
  const activeIndustryProfile = resolvedIndustry.profile;
  const activeSuppliers = useMemo(() => suppliers.filter((s) => !s.isDeleted), [suppliers]);
  const activeClients = useMemo(() => clients.filter((c) => !c.isDeleted), [clients]);
  const activePurchaseOrders = useMemo(() => purchaseOrders.filter((po) => !po.isDeleted), [purchaseOrders]);
  const activeSupplierReturns = useMemo(() => supplierReturns.filter((r) => !r.isDeleted), [supplierReturns]);

  // Helper to safely normalize supplier item ID arrays (handles Firebase object maps & deduplication)
  const normalizeSuppliedItemIds = (rawIds: unknown, validItemIdSet?: Set<string>): string[] => {
    const rawList = Array.isArray(rawIds)
      ? rawIds
      : rawIds && typeof rawIds === 'object'
      ? Object.values(rawIds as Record<string, unknown>)
      : [];
    const seen = new Set<string>();
    const normalized: string[] = [];
    for (const entry of rawList) {
      if (typeof entry !== 'string') continue;
      const trimmed = entry.trim();
      if (!trimmed || seen.has(trimmed)) continue;
      if (validItemIdSet && !validItemIdSet.has(trimmed)) continue;
      seen.add(trimmed);
      normalized.push(trimmed);
    }
    return normalized;
  };

  // Supplier Management (CRUD)
  const addSupplier = (
    supplierData: Omit<Supplier, 'id' | 'createdAt' | 'isDeleted' | 'deletedAt' | 'deletedBy'>
  ): Supplier => {
    assertPermission('procurement-admin');
    const activeItemIdSet = new Set(activeItems.map((i) => i.id));
    const normalizedItemIds = normalizeSuppliedItemIds(supplierData.suppliedItemIds, activeItemIdSet);
    if (normalizedItemIds.length === 0) {
      throw new Error('Please select and assign at least one catalog item supplied by this supplier.');
    }

    const newSupplier: Supplier = {
      ...supplierData,
      suppliedItemIds: normalizedItemIds,
      id: `sup-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
      createdAt: new Date().toISOString(),
    };
    setSuppliers((prev) => {
      const next = [newSupplier, ...prev];
      saveTenantData(currentTenantIdRef.current, 'suppliers', next);
      return next;
    });
    addAuditLog(
      'SUPPLIER_CREATED',
      newSupplier.id,
      'Procurement & Vendors',
      `Registered new Supplier "${newSupplier.name}" (${newSupplier.contactPerson || 'No contact'}) with ${normalizedItemIds.length} authorized catalog item(s).`
    );
    return newSupplier;
  };

  const updateSupplier = (id: string, updates: Partial<Supplier>) => {
    assertPermission('procurement-admin');
    const nowIso = new Date().toISOString();
    const existing = suppliers.find((s) => s.id === id);
    let sanitizedUpdates: Partial<Supplier> = { ...updates };
    if (updates.suppliedItemIds !== undefined) {
      const activeItemIdSet = new Set(activeItems.map((i) => i.id));
      const normalizedItemIds = normalizeSuppliedItemIds(updates.suppliedItemIds, activeItemIdSet);
      if (normalizedItemIds.length === 0) {
        throw new Error('Each supplier must have at least one active catalog item assigned.');
      }
      sanitizedUpdates = { ...sanitizedUpdates, suppliedItemIds: normalizedItemIds };
    }
    const changedKeys = Object.keys(sanitizedUpdates || {});
    setSuppliers((prev) => {
      const next = prev.map((s) => (s.id === id ? { ...s, ...sanitizedUpdates, updatedAt: nowIso } : s));
      saveTenantData(currentTenantIdRef.current, 'suppliers', next);
      return next;
    });
    addAuditLog(
      'SUPPLIER_UPDATED',
      id,
      'Procurement & Vendors',
      `Updated Supplier "${sanitizedUpdates.name || existing?.name || id}". Changed fields: ${changedKeys.join(', ') || 'none'}.`
    );
  };

  const deleteSupplier = (id: string) => {
    assertPermission('procurement-admin');
    const targetTenantId = currentTenantIdRef.current || currentTenantId;
    const existing = suppliers.find((s) => s.id === id);
    markTenantRecordsDeleted(targetTenantId, [id]);
    setSuppliers((prev) => {
      const next = prev.filter((s) => s.id !== id);
      saveTenantData(targetTenantId, 'suppliers', next);
      return next;
    });
    addAuditLog(
      'SUPPLIER_DELETED',
      id,
      'Procurement & Vendors',
      `Deleted Supplier "${existing?.name || id}" from vendor registry.`
    );
  };

  // Client / Principal Management (CRUD)
  const addClient = (
    clientData: Omit<Client, 'id' | 'clientCode' | 'createdAt' | 'isDeleted' | 'deletedAt' | 'deletedBy'> & { clientCode?: string }
  ): Client => {
    assertPermission('procurement-admin');
    const targetTenantId = currentTenantIdRef.current || currentTenantId;
    const nextNum = getNextSequenceNumber(clients.map((c) => c.clientCode));
    const clientCode = clientData.clientCode?.trim() || `CLT-${String(nextNum).padStart(4, '0')}`;
    const newClient: Client = {
      ...clientData,
      id: `clt-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
      clientCode,
      createdAt: new Date().toISOString(),
      isDeleted: false,
    };
    setClients((prev) => {
      const next = [newClient, ...prev];
      saveTenantData(targetTenantId, 'clients', next);
      return next;
    });

    addAuditLog(
      'CLIENT_CREATED',
      newClient.clientCode,
      'System Master Registry',
      `Registered new Master Client / Principal "${newClient.name}" (${newClient.clientCode})`
    );
    return newClient;
  };

  const updateClient = (id: string, updates: Partial<Client>) => {
    assertPermission('procurement-admin');
    const targetTenantId = currentTenantIdRef.current || currentTenantId;
    const nowIso = new Date().toISOString();
    setClients((prev) => {
      const next = prev.map((c) => (c.id === id ? { ...c, ...updates, updatedAt: nowIso } : c));
      saveTenantData(targetTenantId, 'clients', next);
      return next;
    });
    const c = clients.find((x) => x.id === id);
    if (c) {
      addAuditLog(
        'CLIENT_UPDATED',
        c.clientCode,
        'System Master Registry',
        `Updated details for Master Client / Principal "${updates.name || c.name}"`
      );
    }
  };

  const deleteClient = (id: string) => {
    assertPermission('procurement-admin');
    const targetTenantId = currentTenantIdRef.current || currentTenantId;
    markTenantRecordsDeleted(targetTenantId, [id]);
    const c = clients.find((x) => x.id === id);
    setClients((prev) => {
      const next = prev.filter((x) => x.id !== id);
      saveTenantData(targetTenantId, 'clients', next);
      return next;
    });
    if (c) {
      addAuditLog(
        'CLIENT_DELETED',
        c.clientCode,
        'System Master Registry',
        `Deleted Master Client / Principal "${c.name}" (${c.clientCode})`
      );
    }
  };

  // Purchase Orders & Material Requests for Main Stock
  const addPurchaseOrder = (
    poData: Omit<PurchaseOrder, 'id' | 'createdAt' | 'isDeleted' | 'deletedAt' | 'deletedBy'>
  ): PurchaseOrder => {
    assertPermission('procurement-admin');
    const supplier = suppliers.find((s) => s.id === poData.supplierId && !s.isDeleted);
    if (!supplier) {
      throw new Error('Selected supplier does not exist or has been removed.');
    }

    const allowedItemIdSet = new Set(normalizeSuppliedItemIds(supplier.suppliedItemIds));
    if (allowedItemIdSet.size === 0) {
      throw new Error(
        `Supplier "${supplier.name}" has no assigned items yet. Link at least one supplied item to this vendor before creating a Purchase Order.`
      );
    }

    if (!Array.isArray(poData.items) || poData.items.length === 0) {
      throw new Error('Purchase Order must contain at least one authorized supplier item.');
    }

    const seenItemIds = new Set<string>();
    for (const row of poData.items) {
      if (!row.itemId || !allowedItemIdSet.has(row.itemId)) {
        throw new Error(
          `Item "${row.itemName || row.itemCode || 'Unknown'}" is not listed in "${supplier.name}"'s supplied catalog. Only authorized vendor items can be ordered.`
        );
      }
      if (seenItemIds.has(row.itemId)) {
        throw new Error(
          `Duplicate item "${row.itemName}" detected in Purchase Order. Combine quantities into a single line item.`
        );
      }
      const catalogItem = items.find((i) => i.id === row.itemId && !i.isDeleted);
      assertValidUnitQuantity(Number(row.quantity || 0), catalogItem || row, {
        contextLabel: 'Purchase Order',
      });
      const price = Number(row.unitPrice ?? 0);
      if (!Number.isFinite(price) || price < 0) {
        throw new Error(`Unit price for "${row.itemName}" cannot be negative.`);
      }
      seenItemIds.add(row.itemId);
    }

    const rawDiscount = Number(poData.discountAmount ?? 0);
    if (!Number.isFinite(rawDiscount) || rawDiscount < 0) {
      throw new Error('Discount amount cannot be negative.');
    }
    const rawTaxRate = Number(poData.taxRatePercent ?? 0);
    if (!Number.isFinite(rawTaxRate) || rawTaxRate < 0) {
      throw new Error('VAT / Tax rate cannot be negative.');
    }

    const normalizedItems: PurchaseOrder['items'] = poData.items.map((row) => {
      const qty = Number(row.quantity || 0);
      const price = roundCurrency(Number(row.unitPrice || 0));
      return {
        ...row,
        quantity: qty,
        unitPrice: price,
        lineTotal: roundCurrency(qty * price),
      };
    });
    const computedSubtotal = roundCurrency(
      normalizedItems.reduce((sum, row) => sum + row.lineTotal, 0)
    );
    const computedDiscount = Math.min(roundCurrency(rawDiscount), computedSubtotal);
    const computedTaxableAmount = Math.max(0, roundCurrency(computedSubtotal - computedDiscount));
    const computedTaxRate = roundCurrency(rawTaxRate);
    const computedTaxAmount = roundCurrency((computedTaxableAmount * computedTaxRate) / 100);
    const computedGrandTotal = roundCurrency(computedTaxableAmount + computedTaxAmount);
    const poCurrencySymbol =
      poData.currencySymbol || config.currencySymbol || getDefaultCurrencyForCountry(currentTenant?.country) || '$';

    const poFingerprint = normalizedItems
      .map((r) => `${r.itemId}:${r.quantity}:${r.unitPrice}`)
      .sort()
      .join(',');
    assertNotDuplicateSubmission(
      `po-create:${supplier.id}:${poData.poNumber}:${poFingerprint}:${computedGrandTotal}`,
      2500
    );

    const newPo: PurchaseOrder = {
      ...poData,
      items: normalizedItems,
      subtotal: computedSubtotal,
      discountAmount: computedDiscount,
      taxableAmount: computedTaxableAmount,
      taxRatePercent: computedTaxRate,
      taxAmount: computedTaxAmount,
      grandTotal: computedGrandTotal,
      currencySymbol: poCurrencySymbol,
      id: `po-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
      createdAt: new Date().toISOString(),
    };
    setPurchaseOrders((prev) => {
      const next = [newPo, ...prev];
      saveTenantData(currentTenantIdRef.current, 'purchaseOrders', next);
      if (isMasterWorkspaceActive()) {
        writePurchaseOrdersToFirebase(next).catch(() => {});
      }
      return next;
    });
    addAuditLog(
      'PURCHASE_ORDER_CREATED',
      newPo.poNumber,
      'Main Central Warehouse',
      `Created Purchase Order #${newPo.poNumber} for supplier "${supplier.name}" (${newPo.items.length} line item(s), Subtotal: ${poCurrencySymbol} ${computedSubtotal.toLocaleString()}, Discount: ${poCurrencySymbol} ${computedDiscount.toLocaleString()}, Tax: ${computedTaxRate}%, Grand Total: ${poCurrencySymbol} ${computedGrandTotal.toLocaleString()}). Status: ${newPo.status}.`
    );
    return newPo;
  };

  const updatePurchaseOrder = (id: string, updates: Partial<PurchaseOrder>) => {
    assertPermission('procurement-admin');
    const nowIso = new Date().toISOString();
    const existingPo = purchaseOrders.find((po) => po.id === id);
    if (!existingPo) {
      throw new Error('Purchase Order not found.');
    }

    const sanitizedUpdates: Partial<PurchaseOrder> = { ...updates };
    const touchesFinancials =
      updates.items !== undefined ||
      updates.discountAmount !== undefined ||
      updates.taxRatePercent !== undefined ||
      updates.subtotal !== undefined ||
      updates.taxableAmount !== undefined ||
      updates.taxAmount !== undefined ||
      updates.grandTotal !== undefined;

    if (touchesFinancials) {
      const sourceItems = updates.items ?? existingPo.items ?? [];
      if (sourceItems.length === 0) {
        throw new Error('Purchase Order must contain at least one line item.');
      }
      const normalizedItems: PurchaseOrder['items'] = sourceItems.map((row) => {
        const catalogItem = items.find((i) => i.id === row.itemId && !i.isDeleted);
        assertValidUnitQuantity(Number(row.quantity || 0), catalogItem || row, {
          contextLabel: 'Purchase Order Update',
        });
        const price = Number(row.unitPrice ?? 0);
        if (!Number.isFinite(price) || price < 0) {
          throw new Error(`Unit price for "${row.itemName}" cannot be negative.`);
        }
        const qty = Number(row.quantity || 0);
        const roundedPrice = roundCurrency(price);
        return {
          ...row,
          quantity: qty,
          unitPrice: roundedPrice,
          lineTotal: roundCurrency(qty * roundedPrice),
        };
      });

      const rawDiscount = Number(updates.discountAmount ?? existingPo.discountAmount ?? 0);
      if (!Number.isFinite(rawDiscount) || rawDiscount < 0) {
        throw new Error('Discount amount cannot be negative.');
      }
      const rawTaxRate = Number(updates.taxRatePercent ?? existingPo.taxRatePercent ?? 0);
      if (!Number.isFinite(rawTaxRate) || rawTaxRate < 0) {
        throw new Error('VAT / Tax rate cannot be negative.');
      }

      const computedSubtotal = roundCurrency(
        normalizedItems.reduce((sum, row) => sum + row.lineTotal, 0)
      );
      const computedDiscount = Math.min(roundCurrency(rawDiscount), computedSubtotal);
      const computedTaxableAmount = Math.max(0, roundCurrency(computedSubtotal - computedDiscount));
      const computedTaxRate = roundCurrency(rawTaxRate);
      const computedTaxAmount = roundCurrency((computedTaxableAmount * computedTaxRate) / 100);
      const computedGrandTotal = roundCurrency(computedTaxableAmount + computedTaxAmount);

      sanitizedUpdates.items = normalizedItems;
      sanitizedUpdates.subtotal = computedSubtotal;
      sanitizedUpdates.discountAmount = computedDiscount;
      sanitizedUpdates.taxableAmount = computedTaxableAmount;
      sanitizedUpdates.taxRatePercent = computedTaxRate;
      sanitizedUpdates.taxAmount = computedTaxAmount;
      sanitizedUpdates.grandTotal = computedGrandTotal;
    }

    const preservedCurrency =
      existingPo.currencySymbol ||
      updates.currencySymbol ||
      config.currencySymbol ||
      getDefaultCurrencyForCountry(currentTenant?.country) ||
      '$';
    sanitizedUpdates.currencySymbol = preservedCurrency;

    const changedKeys = Object.keys(updates || {});
    setPurchaseOrders((prev) => {
      const next = prev.map((po) =>
        po.id === id ? { ...po, ...sanitizedUpdates, updatedAt: nowIso } : po
      );
      saveTenantData(currentTenantIdRef.current, 'purchaseOrders', next);
      if (isMasterWorkspaceActive()) {
        writePurchaseOrdersToFirebase(next).catch(() => {});
      }
      return next;
    });
    addAuditLog(
      'PURCHASE_ORDER_UPDATED',
      existingPo?.poNumber || id,
      'Main Central Warehouse',
      `Updated Purchase Order #${existingPo?.poNumber || id} (${existingPo?.supplierName || 'Supplier'}). Changed fields: ${changedKeys.join(', ') || 'none'}${updates.status ? ` (Status -> ${updates.status})` : ''}.`
    );
  };

  const receivePurchaseOrderToMainStock = (
    poId: string,
    batchReceipt?: {
      receivedBy?: string;
      deliveryNoteNo?: string;
      notes?: string;
      receiptDate?: string;
      items?: Array<{ itemId: string; quantityToReceive: number }>;
      serializedUnits?: Record<string, string[]>;
    }
  ): { success: boolean; message: string; count: number; isPartial?: boolean; newStatus?: PurchaseOrderStatus } => {
    try {
      assertPermission('procurement-admin');
    } catch (err: any) {
      return { success: false, message: err?.message || 'Access Denied.', count: 0 };
    }
    const po = purchaseOrders.find((p) => p.id === poId);
    if (!po) {
      return { success: false, message: 'Purchase Order not found.', count: 0 };
    }
    if (po.status === 'Received into Main Stock') {
      return { success: false, message: 'This purchase order has already been completely received into Main Stock.', count: 0 };
    }
    if (po.status === 'Cancelled') {
      return { success: false, message: 'Cannot receive items against a cancelled Purchase Order.', count: 0 };
    }
    try {
      const batchFingerprint = (batchReceipt?.items || [])
        .map((r) => `${r.itemId}:${Number(r.quantityToReceive || 0)}`)
        .sort()
        .join(',');
      assertNotDuplicateSubmission(`po-grn:${poId}:${batchReceipt?.deliveryNoteNo || ''}:${batchFingerprint}`, 2000);
    } catch (err: any) {
      return { success: false, message: err?.message || 'Duplicate goods receipt blocked.', count: 0 };
    }

    const receiverName = batchReceipt?.receivedBy || actorDisplayName;
    const nowIso = batchReceipt?.receiptDate
      ? resolveTimestampForDateInput(batchReceipt.receiptDate, undefined, currentTenant?.country)
      : new Date().toISOString();

    // Compute next GRN sequence defensively across both PO history and existing mainStockEntries
    const escapedPoNo = po.poNumber.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const grnSeqRegex = new RegExp(`GRN-${escapedPoNo}-(\\d+)`, 'i');
    let maxExistingSeq = po.receiptHistory?.length || 0;
    (po.receiptHistory || []).forEach((h) => {
      const m = (h.grnNumber || '').match(grnSeqRegex);
      if (m) {
        const seqNum = parseInt(m[1], 10);
        if (!Number.isNaN(seqNum) && seqNum > maxExistingSeq) maxExistingSeq = seqNum;
      }
    });
    mainStockEntries.forEach((e) => {
      const m = (e.referenceNo || '').match(grnSeqRegex);
      if (m) {
        const seqNum = parseInt(m[1], 10);
        if (!Number.isNaN(seqNum) && seqNum > maxExistingSeq) maxExistingSeq = seqNum;
      }
    });
    const batchGrnNumber = `GRN-${po.poNumber}-${String(maxExistingSeq + 1).padStart(4, '0')}`;

    const updatedItems = [...po.items];
    const grnReceivedItems: Array<{
      itemId: string;
      itemCode: string;
      itemName: string;
      quantityReceived: number;
      unit: string;
      serialNumber?: string;
    }> = [];
    const newMainStockBatchEntries: MainStockEntry[] = [];
    const pendingSerializedUnits: SerializedUnit[] = [];
    const batchSerialsSeen = new Set<string>();

    let totalBatchUnits = 0;
    let itemsCreditedCount = 0;

    if (batchReceipt && Array.isArray(batchReceipt.items)) {
      const consolidatedBatchMap = new Map<string, number>();
      batchReceipt.items.forEach((batchItem) => {
        if (!batchItem?.itemId) return;
        const qty = Math.max(0, Number(batchItem.quantityToReceive) || 0);
        if (qty > 0) {
          consolidatedBatchMap.set(batchItem.itemId, (consolidatedBatchMap.get(batchItem.itemId) || 0) + qty);
        }
      });

      for (const [batchItemId, requestedReceive] of consolidatedBatchMap.entries()) {
        const itemIdx = updatedItems.findIndex((it) => it.itemId === batchItemId);
        if (itemIdx < 0) continue;
        const currentItem = updatedItems[itemIdx];
        const prevReceived = currentItem.receivedQuantity || 0;
        const maxRemaining = Math.max(0, currentItem.quantity - prevReceived);
        const actualReceive = Math.min(requestedReceive, maxRemaining);
        if (actualReceive <= 0) continue;

        const catalogItem = items.find((i) => i.id === currentItem.itemId && !i.isDeleted);
        try {
          assertValidUnitQuantity(actualReceive, catalogItem || currentItem, {
            contextLabel: 'GRN Receipt',
          });
        } catch (unitErr: any) {
          return {
            success: false,
            message: unitErr?.message || `Invalid GRN receipt quantity for "${currentItem.itemName}".`,
            count: 0,
          };
        }
        const isSer = isSerializedAssetItem(catalogItem || { itemName: currentItem.itemName });

        if (isSer) {
          const intQty = Math.round(actualReceive);
          if (intQty !== actualReceive || intQty <= 0) {
            return {
              success: false,
              message: `Serialized item "${currentItem.itemName}" must be received in whole units (got ${actualReceive}).`,
              count: 0,
            };
          }
          const rawSerials = batchReceipt.serializedUnits?.[currentItem.itemId] || [];
          const cleanSerials = rawSerials.map((s) => (s || '').trim().toUpperCase()).filter(Boolean);
          if (cleanSerials.length !== intQty) {
            return {
              success: false,
              message: `Serialized item "${currentItem.itemName}" requires exact ${intQty} unique Serial Number(s) before saving GRN (currently entered: ${cleanSerials.length}).`,
              count: 0,
            };
          }
          for (const sn of cleanSerials) {
            if (batchSerialsSeen.has(sn)) {
              return {
                success: false,
                message: `Duplicate Serial Number / Asset ID "${sn}" detected within this GRN batch.`,
                count: 0,
              };
            }
            const dup = isSerialNumberDuplicate(sn);
            if (dup.isDuplicate) {
              return {
                success: false,
                message: `Serial Number / Asset ID "${sn}" is already registered${dup.existingUnit ? ` for "${dup.existingUnit.itemName}" (${dup.existingUnit.status})` : ''}. Duplicate serials are blocked.`,
                count: 0,
              };
            }
            batchSerialsSeen.add(sn);
          }

          updatedItems[itemIdx] = {
            ...currentItem,
            receivedQuantity: prevReceived + intQty,
          };

          newMainStockBatchEntries.push({
            id: `mse-grn-${po.id}-${batchGrnNumber}-${currentItem.itemId}`,
            timestamp: nowIso,
            receivedBy: receiverName,
            entryType: 'Purchase',
            referenceNo: `${po.poNumber} (${batchGrnNumber})`,
            supplier: po.supplierName,
            itemId: currentItem.itemId,
            quantity: intQty,
            ...(cleanSerials.length === 1 ? { serialNumber: cleanSerials[0] } : {}),
            serialNumbers: cleanSerials,
            unitCost: currentItem.unitPrice,
            notes: `Serialized GRN receipt [${intQty} unit(s): ${cleanSerials.join(', ')}] against PO #${po.poNumber} (${batchGrnNumber}). DN: ${batchReceipt.deliveryNoteNo || 'N/A'}. ${batchReceipt.notes || ''}`.trim(),
            reservedProjectId: po.reservedProjectId,
            reservedProjectName: po.reservedProjectName,
          });

          cleanSerials.forEach((sn, unitIdx) => {
            grnReceivedItems.push({
              itemId: currentItem.itemId,
              itemCode: currentItem.itemCode,
              itemName: currentItem.itemName,
              quantityReceived: 1,
              unit: currentItem.unit,
              serialNumber: sn,
            });

            pendingSerializedUnits.push({
              id: `ser-${Date.now()}-${Math.random().toString(36).substring(2, 6)}-${unitIdx}`,
              serialNumber: sn,
              itemId: currentItem.itemId,
              itemCode: currentItem.itemCode,
              itemName: currentItem.itemName,
              category: catalogItem?.category || 'Machinery',
              grnRef: batchGrnNumber,
              poRef: po.poNumber,
              receivedDate: nowIso,
              currentLocationType: 'HQ',
              currentLocationId: 'MAIN',
              currentLocationName: 'Main Central Warehouse',
              status: 'Active',
              unitCost: currentItem.unitPrice,
              notes: batchReceipt.notes?.trim() || `Received via GRN ${batchGrnNumber}`,
              registeredBy: receiverName,
              updatedAt: nowIso,
              isDeleted: false,
            });
          });

          totalBatchUnits += intQty;
          itemsCreditedCount++;
        } else {
          const newReceivedTotal = prevReceived + actualReceive;
          updatedItems[itemIdx] = {
            ...currentItem,
            receivedQuantity: newReceivedTotal,
          };

          newMainStockBatchEntries.push({
            id: `mse-grn-${po.id}-${batchGrnNumber}-${currentItem.itemId}`,
            timestamp: nowIso,
            receivedBy: receiverName,
            entryType: 'Purchase',
            referenceNo: `${po.poNumber} (${batchGrnNumber})`,
            supplier: po.supplierName,
            itemId: currentItem.itemId,
            quantity: actualReceive,
            unitCost: currentItem.unitPrice,
            notes: `Batch delivery receipt against PO #${po.poNumber} (${batchGrnNumber}). DN: ${batchReceipt.deliveryNoteNo || 'N/A'}. ${batchReceipt.notes || ''}`.trim(),
            reservedProjectId: po.reservedProjectId,
            reservedProjectName: po.reservedProjectName,
          });

          grnReceivedItems.push({
            itemId: currentItem.itemId,
            itemCode: currentItem.itemCode,
            itemName: currentItem.itemName,
            quantityReceived: actualReceive,
            unit: currentItem.unit,
          });

          totalBatchUnits += actualReceive;
          itemsCreditedCount++;
        }
      }
    } else {
      for (let idx = 0; idx < updatedItems.length; idx++) {
        const it = updatedItems[idx];
        const prevReceived = it.receivedQuantity || 0;
        const remaining = Math.max(0, it.quantity - prevReceived);
        if (remaining <= 0) continue;

        const catalogItem = items.find((i) => i.id === it.itemId && !i.isDeleted);
        const isSer = isSerializedAssetItem(catalogItem || { itemName: it.itemName });

        if (isSer) {
          const rawSerials = batchReceipt?.serializedUnits?.[it.itemId] || [];
          const cleanSerials = rawSerials.map((s) => (s || '').trim().toUpperCase()).filter(Boolean);
          if (cleanSerials.length !== remaining) {
            return {
              success: false,
              message: `Serialized item "${it.itemName}" requires exact ${remaining} unique Serial Number(s) before saving GRN.`,
              count: 0,
            };
          }
          for (const sn of cleanSerials) {
            if (batchSerialsSeen.has(sn) || isSerialNumberDuplicate(sn).isDuplicate) {
              return {
                success: false,
                message: `Serial Number / Asset ID "${sn}" is duplicated or already registered.`,
                count: 0,
              };
            }
            batchSerialsSeen.add(sn);
          }
          updatedItems[idx] = { ...it, receivedQuantity: it.quantity };
          newMainStockBatchEntries.push({
            id: `mse-grn-${po.id}-${batchGrnNumber}-${it.itemId}`,
            timestamp: nowIso,
            receivedBy: receiverName,
            entryType: 'Purchase',
            referenceNo: `${po.poNumber} (${batchGrnNumber})`,
            supplier: po.supplierName,
            itemId: it.itemId,
            quantity: remaining,
            ...(cleanSerials.length === 1 ? { serialNumber: cleanSerials[0] } : {}),
            serialNumbers: cleanSerials,
            unitCost: it.unitPrice,
            notes: `Serialized GRN receipt [${remaining} unit(s): ${cleanSerials.join(', ')}] against PO #${po.poNumber}.`,
            reservedProjectId: po.reservedProjectId,
            reservedProjectName: po.reservedProjectName,
          });
          cleanSerials.forEach((sn, unitIdx) => {
            grnReceivedItems.push({
              itemId: it.itemId,
              itemCode: it.itemCode,
              itemName: it.itemName,
              quantityReceived: 1,
              unit: it.unit,
              serialNumber: sn,
            });
            pendingSerializedUnits.push({
              id: `ser-${Date.now()}-${Math.random().toString(36).substring(2, 6)}-${unitIdx}`,
              serialNumber: sn,
              itemId: it.itemId,
              itemCode: it.itemCode,
              itemName: it.itemName,
              category: catalogItem?.category || 'Machinery',
              grnRef: batchGrnNumber,
              poRef: po.poNumber,
              receivedDate: nowIso,
              currentLocationType: 'HQ',
              currentLocationId: 'MAIN',
              currentLocationName: 'Main Central Warehouse',
              status: 'Active',
              unitCost: it.unitPrice,
              registeredBy: receiverName,
              updatedAt: nowIso,
              isDeleted: false,
            });
          });
          totalBatchUnits += remaining;
          itemsCreditedCount++;
        } else {
          updatedItems[idx] = {
            ...it,
            receivedQuantity: it.quantity,
          };

          newMainStockBatchEntries.push({
            id: `mse-grn-${po.id}-${batchGrnNumber}-${it.itemId}`,
            timestamp: nowIso,
            receivedBy: receiverName,
            entryType: 'Purchase',
            referenceNo: `${po.poNumber} (${batchGrnNumber})`,
            supplier: po.supplierName,
            itemId: it.itemId,
            quantity: remaining,
            unitCost: it.unitPrice,
            notes: `Full goods receipt against PO #${po.poNumber}. Payment terms: ${po.paymentTerms || 'Standard'}.`,
            reservedProjectId: po.reservedProjectId,
            reservedProjectName: po.reservedProjectName,
          });

          grnReceivedItems.push({
            itemId: it.itemId,
            itemCode: it.itemCode,
            itemName: it.itemName,
            quantityReceived: remaining,
            unit: it.unit,
          });

          totalBatchUnits += remaining;
          itemsCreditedCount++;
        }
      }
    }

    if (itemsCreditedCount === 0 || totalBatchUnits === 0) {
      return {
        success: false,
        message: 'No quantities were entered for this delivery batch. Please enter received quantities greater than 0.',
        count: 0,
      };
    }

    // Atomically & synchronously persist received PO line items into Central Main Stock BEFORE updating PO status
    if (newMainStockBatchEntries.length > 0) {
      setMainStockEntries((prev) => {
        const existingIds = new Set(prev.map((e) => e.id));
        const existingGrnItemKeys = new Set(
          prev
            .filter((e) => e.referenceNo && /GRN-PO-/i.test(e.referenceNo))
            .map((e) => `${e.itemId}::${e.referenceNo!.trim().toUpperCase()}::${(e.serialNumber || '').trim().toUpperCase()}`)
        );
        const dedupedNew = newMainStockBatchEntries.filter((e) => {
          const refKey = `${e.itemId}::${(e.referenceNo || '').trim().toUpperCase()}::${(e.serialNumber || '').trim().toUpperCase()}`;
          return !existingIds.has(e.id) && !existingGrnItemKeys.has(refKey);
        });
        if (dedupedNew.length === 0) return prev;
        const next = [...dedupedNew, ...prev];
        saveTenantData(currentTenantIdRef.current, 'mainStockEntries', next);
        if (isMasterWorkspaceActive()) {
          writeMainStockEntriesToFirebase(next).catch(() => {});
        }
        return next;
      });
    }

    if (pendingSerializedUnits.length > 0) {
      setSerializedUnits((prev) => {
        const next = [...pendingSerializedUnits, ...prev];
        saveToStorage('serializedUnits', next);
        saveTenantData(currentTenantIdRef.current, 'serializedUnits', next);
        return next;
      });
      const byItem = new Map<string, SerializedUnit[]>();
      pendingSerializedUnits.forEach((u) => {
        const list = byItem.get(u.itemId) || [];
        list.push(u);
        byItem.set(u.itemId, list);
      });
      byItem.forEach((units) => {
        const first = units[0];
        const serialsList = units.map((u) => u.serialNumber).join(', ');
        addAuditLog(
          'SERIALIZED_GRN_RECEIPT',
          `${batchGrnNumber} (${po.poNumber})`,
          'Main Central Warehouse',
          `GRN Serialized Receipt: Received ${units.length} unit(s) of "${first.itemName}" from "${po.supplierName}" — Serials: [${serialsList}]`,
          first.itemCode,
          units.length
        );
      });
    }

    // Determine new overall PO status
    const allCompleted = updatedItems.every((it) => (it.receivedQuantity || 0) >= it.quantity);
    const anyReceived = updatedItems.some((it) => (it.receivedQuantity || 0) > 0);

    const newStatus: PurchaseOrderStatus = allCompleted
      ? 'Received into Main Stock'
      : anyReceived
      ? 'Partially Received'
      : po.status;

    const newGrnRecord: GoodsReceiptRecord = {
      id: `grn-${po.id}-${batchGrnNumber}`,
      grnNumber: batchGrnNumber,
      receiptDate: nowIso,
      receivedBy: receiverName,
      deliveryNoteNo: batchReceipt?.deliveryNoteNo?.trim() || undefined,
      notes: batchReceipt?.notes?.trim() || undefined,
      itemsReceived: grnReceivedItems,
    };

    const updatedHistory = [...(po.receiptHistory || []), newGrnRecord];

    updatePurchaseOrder(po.id, {
      items: updatedItems,
      status: newStatus,
      receivedDate: nowIso,
      receivedBy: receiverName,
      receiptHistory: updatedHistory,
    });

    const isPartial = !allCompleted;

    addAuditLog(
      'MAIN_STOCK_RECEIPT',
      `${po.poNumber} [${batchGrnNumber}]`,
      'Main Central Warehouse',
      isPartial
        ? `Partial Goods Receipt (${batchGrnNumber}): Received ${totalBatchUnits} unit(s) across ${itemsCreditedCount} item(s) from Supplier "${po.supplierName}". Delivery Note: ${batchReceipt?.deliveryNoteNo || 'N/A'}. PO status updated to "Partially Received".`
        : `Complete Inbound Receipt: All requested materials from PO #${po.poNumber} (${batchGrnNumber}) received from Supplier "${po.supplierName}". Status marked completed.`
    );

    return {
      success: true,
      message: isPartial
        ? `Partial receipt recorded! ${totalBatchUnits} units credited to Main Stock under ${batchGrnNumber}. Remaining balance is still pending delivery.`
        : `Complete delivery received! All items from PO #${po.poNumber} credited to Central Main Warehouse Stock.`,
      count: itemsCreditedCount,
      isPartial,
      newStatus,
    };
  };

  // Self-healing deduplication: safely remove any duplicate PO GRN mainStockEntries caused by the retired
  // mse-po-sync auto-reconcile race condition (e.g., Batch 1 GRN-0001 appearing twice with different IDs).
  useEffect(() => {
    const targetTenantId = currentTenantIdRef.current || currentTenantId;
    if (
      !targetTenantId ||
      loadedTenantIdRef.current !== targetTenantId ||
      isFlushingRef.current ||
      isHydratingTenantRef.current ||
      !Array.isArray(mainStockEntries) ||
      mainStockEntries.length === 0
    ) {
      return;
    }

    const duplicateIdsToRemove = new Set<string>();

    // Pass 1: Group PO GRN entries by exact (itemId + normalized referenceNo containing GRN-PO-...)
    // Every valid GRN batch (GRN-PO-xxxx-0001, 0002, 0003) has a unique referenceNo per itemId.
    const grnGroups = new Map<string, MainStockEntry[]>();
    mainStockEntries.forEach((entry) => {
      if (!entry || !entry.id || !entry.itemId || !entry.referenceNo) return;
      if (!/\(GRN-PO-[^)]+\)/i.test(entry.referenceNo)) return;
      const key = `${entry.itemId}::${entry.referenceNo.trim().toUpperCase()}`;
      const list = grnGroups.get(key) || [];
      list.push(entry);
      grnGroups.set(key, list);
    });

    const getEntryPriority = (e: MainStockEntry): number => {
      if (e.id.startsWith('mse-grn-')) return 3;
      if (!e.id.startsWith('mse-po-sync-')) return 2;
      return 1;
    };

    grnGroups.forEach((group) => {
      if (group.length <= 1) return;
      const sorted = [...group].sort((a, b) => {
        const prioDiff = getEntryPriority(b) - getEntryPriority(a);
        if (prioDiff !== 0) return prioDiff;
        return new Date(a.timestamp || 0).getTime() - new Date(b.timestamp || 0).getTime();
      });
      // Keep strictly the single canonical record (sorted[0]) and remove all duplicates
      for (let i = 1; i < sorted.length; i++) {
        duplicateIdsToRemove.add(sorted[i].id);
      }
    });

    // Pass 2: Prune any remaining synthetic mse-po-sync-* entry if real (non-sync) entries for that PO + item
    // already satisfy or exceed the PO item's recorded receivedQuantity.
    if (Array.isArray(purchaseOrders) && purchaseOrders.length > 0) {
      mainStockEntries.forEach((entry) => {
        if (!entry || !entry.id || duplicateIdsToRemove.has(entry.id)) return;
        if (!entry.id.startsWith('mse-po-sync-')) return;

        const matchingPo = purchaseOrders.find(
          (po) =>
            !po.isDeleted &&
            (entry.id.startsWith(`mse-po-sync-${po.id}-`) ||
              (entry.referenceNo && entry.referenceNo.toUpperCase().includes(po.poNumber.toUpperCase())))
        );
        if (!matchingPo) return;

        const poItem = (matchingPo.items || []).find((it) => it.itemId === entry.itemId);
        if (!poItem) return;

        const expectedReceived = Number(
          poItem.receivedQuantity !== undefined
            ? poItem.receivedQuantity
            : matchingPo.status === 'Received into Main Stock'
            ? poItem.quantity
            : 0
        );
        const realLoggedForPoItem = mainStockEntries
          .filter(
            (other) =>
              other &&
              !other.id.startsWith('mse-po-sync-') &&
              !duplicateIdsToRemove.has(other.id) &&
              other.itemId === entry.itemId &&
              other.referenceNo &&
              other.referenceNo.toUpperCase().includes(matchingPo.poNumber.toUpperCase())
          )
          .reduce((sum, other) => sum + Number(other.quantity || 0), 0);

        if (realLoggedForPoItem >= expectedReceived && expectedReceived > 0) {
          duplicateIdsToRemove.add(entry.id);
        }
      });
    }

    if (duplicateIdsToRemove.size > 0) {
      const removedIds = Array.from(duplicateIdsToRemove);
      markTenantRecordsDeleted(targetTenantId, removedIds);
      setMainStockEntries((prev) => {
        const next = prev.filter((e) => !duplicateIdsToRemove.has(e.id));
        if (next.length === prev.length) return prev;
        saveTenantData(targetTenantId, 'mainStockEntries', next);
        if (isMasterWorkspaceActive()) {
          writeMainStockEntriesToFirebase(next).catch(() => {});
        }
        return next;
      });
    }
  }, [mainStockEntries, purchaseOrders]);

  const closePurchaseOrderRemainder = (
    poId: string,
    reason?: string
  ): { success: boolean; message: string } => {
    try {
      assertPermission('procurement-admin');
    } catch (err: any) {
      return { success: false, message: err?.message || 'Access Denied.' };
    }
    const po = purchaseOrders.find((p) => p.id === poId);
    if (!po) {
      return { success: false, message: 'Purchase Order not found.' };
    }
    if (po.status === 'Received into Main Stock' || po.status === 'Cancelled') {
      return { success: false, message: `PO #${po.poNumber} is already "${po.status}".` };
    }

    // CRITICAL: Explicitly freeze each item's receivedQuantity (defaulting unreceived lines to 0)
    // so marking status = 'Received into Main Stock' NEVER auto-credits unreceived PO lines as phantom stock!
    const frozenItems = (po.items || []).map((it) => ({
      ...it,
      receivedQuantity: Number(it.receivedQuantity ?? 0),
    }));

    const closeNote = reason?.trim() || 'Short delivery closed by Administrator. Supplier will not dispatch remaining balance.';
    updatePurchaseOrder(po.id, {
      items: frozenItems,
      status: 'Received into Main Stock',
      closedNotes: closeNote,
    });

    addAuditLog(
      'MAIN_STOCK_RECEIPT',
      po.poNumber,
      'Main Central Warehouse',
      `PO #${po.poNumber} marked as Completed / Closed (Short Delivered). Notes: ${closeNote}`
    );

    return {
      success: true,
      message: `PO #${po.poNumber} has been closed. Remaining pending items will no longer be expected.`,
    };
  };

  // Supplier Returns & Debit Notes Management (RTV)
  const addSupplierReturn = (
    rtvData: Omit<SupplierReturn, 'id' | 'createdAt' | 'isDeleted' | 'deletedAt' | 'deletedBy'>
  ): SupplierReturn => {
    assertPermission('procurement-admin');
    // Normalize origin location if a Main Warehouse site was picked under 'Site Stock'
    const resolvedSiteObj = rtvData.siteId ? sites.find((s) => s.id === rtvData.siteId) : undefined;
    const normalizedLocationType: 'Main Stock' | 'Site Stock' =
      rtvData.locationType === 'Site Stock' && resolvedSiteObj?.isMainWarehouse
        ? 'Main Stock'
        : rtvData.locationType;
    const normalizedSiteId = normalizedLocationType === 'Site Stock' ? rtvData.siteId : undefined;
    const normalizedSiteName = normalizedLocationType === 'Site Stock' ? (rtvData.siteName || resolvedSiteObj?.name) : undefined;
    const originUnitLocType: SerializedUnitLocationType =
      normalizedLocationType === 'Main Stock'
        ? 'HQ'
        : resolvedSiteObj && (isSubSite(resolvedSiteObj) || Boolean(resolvedSiteObj.parentSiteId))
        ? 'Sub-Site'
        : 'Region';
    const originUnitLocId = normalizedLocationType === 'Main Stock' ? 'MAIN' : normalizedSiteId || '';
    const originUnitLocLabel =
      normalizedLocationType === 'Main Stock' ? 'Main Central Warehouse' : normalizedSiteName || 'Site Branch';

    // Validate positive quantities, exact active serials for serialized items, & real-time stock balance
    const qtyByItem = new Map<string, number>();
    const batchSelectedSerials = new Set<string>();
    const validatedSerialsToDispatch = new Map<string, string>(); // serial -> itemId
    const normalizedItems: SupplierReturnItem[] = [];

    for (const row of rtvData.items || []) {
      const q = Number(row.quantity || 0);
      if (!Number.isFinite(q) || q <= 0) {
        throw new Error(`Invalid supplier return quantity for "${row.itemName || row.itemId}". Quantity must be greater than zero.`);
      }
      qtyByItem.set(row.itemId, (qtyByItem.get(row.itemId) || 0) + q);

      const catItem = items.find((i) => i.id === row.itemId && !i.isDeleted);
      if (isSerializedAssetItem(catItem) && rtvData.status !== 'Cancelled') {
        const validated = validateExactSerialSelection({
          itemId: row.itemId,
          requiredQty: q,
          selectedSerials: row.serialNumbers,
          locationType: originUnitLocType,
          locationId: originUnitLocId,
          locationLabel: originUnitLocLabel,
          batchAlreadySelected: batchSelectedSerials,
        });
        validated.forEach((sn) => validatedSerialsToDispatch.set(sn, row.itemId));
        normalizedItems.push({ ...row, serialNumbers: validated });
      } else {
        normalizedItems.push({ ...row });
      }
    }
    if (qtyByItem.size === 0) {
      throw new Error('Supplier return must contain at least one item with a quantity greater than zero.');
    }
    if (rtvData.status !== 'Draft' && rtvData.status !== 'Cancelled') {
      for (const [itmId, reqQty] of qtyByItem.entries()) {
        const avail =
          normalizedLocationType === 'Main Stock'
            ? getMainWarehouseStock(itmId).availableBalance
            : normalizedSiteId
            ? getSiteItemStock(normalizedSiteId, itmId).availableBalance
            : 0;
        if (reqQty > avail) {
          const itmObj = items.find((i) => i.id === itmId);
          throw new Error(
            `Insufficient stock for supplier return of "${itmObj?.itemName || itmId}". Requested: ${reqQty} ${itmObj?.unit || 'units'}, Available: ${avail} ${itmObj?.unit || 'units'}.`
          );
        }
      }
    }

    const rtvFp = Array.from(qtyByItem.entries())
      .map(([k, v]) => `${k}:${v}`)
      .sort()
      .join(',');
    assertNotDuplicateSubmission(`rtv-add:${rtvData.supplierId}:${normalizedLocationType}:${normalizedSiteId || 'main'}:${rtvFp}`, 2000);

    const nowIso = new Date().toISOString();
    const nextNum = getNextSequenceNumber(supplierReturns.map((r) => r.rtvNumber));
    const rtvNumber = rtvData.rtvNumber || `RTV-${new Date().getFullYear()}-${String(nextNum).padStart(4, '0')}`;
    const newReturn: SupplierReturn = {
      ...rtvData,
      items: normalizedItems,
      locationType: normalizedLocationType,
      siteId: normalizedSiteId,
      siteName: normalizedSiteName,
      rtvNumber,
      id: `rtv-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
      createdAt: nowIso,
      isDeleted: false,
    };
    setSupplierReturns((prev) => {
      const next = [newReturn, ...prev];
      saveTenantData(currentTenantIdRef.current, 'supplierReturns', next);
      return next;
    });

    if (newReturn.status === 'Dispatched to Supplier' && validatedSerialsToDispatch.size > 0) {
      setSerializedUnits((prev) => {
        let changed = false;
        const next = prev.map((u) => {
          if (u.isDeleted) return u;
          const sn = u.serialNumber.trim().toUpperCase();
          if (validatedSerialsToDispatch.get(sn) === u.itemId) {
            changed = true;
            return {
              ...u,
              status: 'Returned to Supplier' as SerializedUnitStatus,
              inTransitRequestId: undefined,
              updatedAt: nowIso,
            };
          }
          return u;
        });
        if (changed) {
          persistSerializedUnits(next);
        }
        return changed ? next : prev;
      });
    }

    addAuditLog(
      'SUPPLIER_RETURN_CREATED',
      newReturn.rtvNumber,
      newReturn.locationType === 'Main Stock' ? 'Main Central Warehouse' : (newReturn.siteName || 'Site Branch'),
      `Created Return to Supplier (Debit Note): ${newReturn.rtvNumber} for ${newReturn.supplierName}. Total value: ${config.currencySymbol} ${newReturn.grandTotal.toLocaleString()}. Status: ${newReturn.status}.${validatedSerialsToDispatch.size > 0 ? ` Serials: [${Array.from(validatedSerialsToDispatch.keys()).join(', ')}].` : ''}`
    );
    return newReturn;
  };

  const updateSupplierReturn = (id: string, updates: Partial<SupplierReturn>) => {
    assertPermission('procurement-admin');
    const nowIso = new Date().toISOString();
    const existing = supplierReturns.find((r) => r.id === id);
    const changedKeys = Object.keys(updates || {});
    setSupplierReturns((prev) => {
      const next = prev.map((r) => (r.id === id ? { ...r, ...updates, updatedAt: nowIso } : r));
      saveTenantData(currentTenantIdRef.current, 'supplierReturns', next);
      return next;
    });
    addAuditLog(
      'SUPPLIER_RETURN_UPDATED',
      existing?.rtvNumber || id,
      existing?.locationType === 'Main Stock' ? 'Main Central Warehouse' : (existing?.siteName || 'Site Branch'),
      `Updated Supplier Return / Debit Note #${existing?.rtvNumber || id} (${existing?.supplierName || 'Supplier'}). Changed fields: ${changedKeys.join(', ') || 'none'}${updates.status ? ` (Status -> ${updates.status})` : ''}.`
    );
  };

  const dispatchSupplierReturn = (
    id: string,
    dispatchDetails: {
      dispatchedBy?: string;
      gatePassNo?: string;
      transporterName?: string;
      vehicleNo?: string;
      driverContact?: string;
      notes?: string;
    }
  ): { success: boolean; message: string } => {
    try {
      assertPermission('procurement-admin');
    } catch (err: any) {
      return { success: false, message: err?.message || 'Access Denied.' };
    }
    const target = supplierReturns.find((r) => r.id === id);
    if (!target) return { success: false, message: 'Supplier return record not found.' };
    if (target.status !== 'Draft') {
      return {
        success: false,
        message: `Return ${target.rtvNumber} is already "${target.status}" and cannot be dispatched again.`,
      };
    }

    try {
      assertNotDuplicateSubmission(`rtv-dispatch:${id}`, 2500);
    } catch (err: any) {
      return { success: false, message: err?.message || 'Duplicate dispatch blocked.' };
    }

    // Re-validate live stock availability & exact active serial units at dispatch time before deducting inventory
    const qtyByItem = new Map<string, number>();
    (target.items || []).forEach((row) => {
      const q = Number(row.quantity || 0);
      if (q > 0) qtyByItem.set(row.itemId, (qtyByItem.get(row.itemId) || 0) + q);
    });
    const isMainOrigin =
      target.locationType === 'Main Stock' ||
      Boolean(target.siteId && mainWarehouseSiteIdsSet.has(target.siteId));
    const originSiteObj = !isMainOrigin && target.siteId ? sites.find((s) => s.id === target.siteId) : undefined;
    const originUnitLocType: SerializedUnitLocationType = isMainOrigin
      ? 'HQ'
      : originSiteObj && (isSubSite(originSiteObj) || Boolean(originSiteObj.parentSiteId))
      ? 'Sub-Site'
      : 'Region';
    const originUnitLocId = isMainOrigin ? 'MAIN' : target.siteId || '';
    const originUnitLocLabel = isMainOrigin
      ? 'Main Central Warehouse'
      : target.siteName || originSiteObj?.name || 'Site Branch';

    for (const [itmId, reqQty] of qtyByItem.entries()) {
      const avail = isMainOrigin
        ? getMainWarehouseStock(itmId).availableBalance
        : target.siteId
        ? getSiteItemStock(target.siteId, itmId).availableBalance
        : 0;
      if (reqQty > avail) {
        const itmObj = items.find((i) => i.id === itmId);
        return {
          success: false,
          message: `Dispatch blocked: "${itmObj?.itemName || itmId}" only has ${avail} ${itmObj?.unit || 'units'} available (Return qty: ${reqQty}).`,
        };
      }
    }

    const batchSelectedSerials = new Set<string>();
    const validatedSerialsToDispatch = new Map<string, string>();
    try {
      for (const row of target.items || []) {
        const catItem = items.find((i) => i.id === row.itemId && !i.isDeleted);
        if (isSerializedAssetItem(catItem)) {
          const validated = validateExactSerialSelection({
            itemId: row.itemId,
            requiredQty: Number(row.quantity || 0),
            selectedSerials: row.serialNumbers,
            locationType: originUnitLocType,
            locationId: originUnitLocId,
            locationLabel: originUnitLocLabel,
            batchAlreadySelected: batchSelectedSerials,
          });
          validated.forEach((sn) => validatedSerialsToDispatch.set(sn, row.itemId));
        }
      }
    } catch (err: any) {
      return {
        success: false,
        message: err?.message || 'Exact active serial selection is required to dispatch serialized items.',
      };
    }

    const dispatchedDate = new Date().toISOString();
    const dispatcher = dispatchDetails.dispatchedBy || actorDisplayName;

    updateSupplierReturn(id, {
      status: 'Dispatched to Supplier',
      dispatchedDate,
      dispatchedBy: dispatcher,
      gatePassNo: dispatchDetails.gatePassNo || target.gatePassNo,
      transporterName: dispatchDetails.transporterName || target.transporterName,
      vehicleNo: dispatchDetails.vehicleNo || target.vehicleNo,
      driverContact: dispatchDetails.driverContact || target.driverContact,
      notes: dispatchDetails.notes ? `${target.notes ? target.notes + ' | ' : ''}${dispatchDetails.notes}` : target.notes,
    });

    if (validatedSerialsToDispatch.size > 0) {
      setSerializedUnits((prev) => {
        let changed = false;
        const next = prev.map((u) => {
          if (u.isDeleted) return u;
          const sn = u.serialNumber.trim().toUpperCase();
          if (validatedSerialsToDispatch.get(sn) === u.itemId) {
            changed = true;
            return {
              ...u,
              status: 'Returned to Supplier' as SerializedUnitStatus,
              inTransitRequestId: undefined,
              updatedAt: dispatchedDate,
            };
          }
          return u;
        });
        if (changed) {
          persistSerializedUnits(next);
        }
        return changed ? next : prev;
      });
    }

    addAuditLog(
      'SUPPLIER_RETURN_DISPATCHED',
      target.rtvNumber,
      target.locationType === 'Main Stock' ? 'Main Central Warehouse' : (target.siteName || 'Site Branch'),
      `Dispatched Return to Supplier #${target.rtvNumber} to ${target.supplierName}. Gate Pass: ${dispatchDetails.gatePassNo || 'N/A'}. Transporter: ${dispatchDetails.transporterName || 'N/A'} (Vehicle: ${dispatchDetails.vehicleNo || 'N/A'}). Stock balance deducted.${validatedSerialsToDispatch.size > 0 ? ` Serials marked Returned to Supplier: [${Array.from(validatedSerialsToDispatch.keys()).join(', ')}].` : ''}`
    );

    return {
      success: true,
      message: `Return ${target.rtvNumber} dispatched to ${target.supplierName}! Outward Gate Pass recorded and inventory deducted.`,
    };
  };

  const settleSupplierReturn = (
    id: string,
    settlementDetails: {
      settledBy?: string;
      settlementRef: string;
      settlementType: SettlementType;
      settlementNotes?: string;
      replacementSerialNumbers?: Record<string, string[]>;
    }
  ): { success: boolean; message: string } => {
    const targetTenantId = currentTenantIdRef.current;
    const isTargetMaster =
      targetTenantId === DEFAULT_TENANT.id || targetTenantId === 'tenant-apex-main';
    try {
      assertPermission('procurement-admin');
    } catch (err: any) {
      return { success: false, message: err?.message || 'Access Denied.' };
    }
    const target = supplierReturns.find((r) => r.id === id);
    if (!target) return { success: false, message: 'Supplier return record not found.' };
    if (target.status !== 'Dispatched to Supplier') {
      return {
        success: false,
        message: `Return ${target.rtvNumber} has status "${target.status}". Only dispatched returns can be settled once.`,
      };
    }

    const isMainOrigin =
      target.locationType === 'Main Stock' ||
      Boolean(target.siteId && mainWarehouseSiteIdsSet.has(target.siteId));

    // Validate 1-by-1 unique replacement serial numbers before committing settlement when receiving physical replacements
    const validatedReplacementSerialsByItem = new Map<string, string[]>();
    if (settlementDetails.settlementType === 'Replacement Material') {
      const seenReplacementSerials = new Set<string>();
      for (const itemRow of target.items || []) {
        const catItem = items.find((i) => i.id === itemRow.itemId && !i.isDeleted);
        if (!isSerializedAssetItem(catItem)) continue;

        const intQty = Math.round(Number(itemRow.quantity || 0));
        if (intQty !== Number(itemRow.quantity) || intQty <= 0) {
          return {
            success: false,
            message: `Replacement for serialized item "${catItem?.itemName || itemRow.itemName}" requires a whole-number quantity.`,
          };
        }
        const rawList = settlementDetails.replacementSerialNumbers?.[itemRow.itemId] || [];
        const cleanSerials = rawList.map((s) => (s || '').trim().toUpperCase()).filter(Boolean);
        if (cleanSerials.length !== intQty) {
          return {
            success: false,
            message: `Replacement Serial Numbers Required: Enter exact ${intQty} unique new Serial Number(s) for replacement "${catItem?.itemName || itemRow.itemName}" (entered ${cleanSerials.length}).`,
          };
        }
        for (const sn of cleanSerials) {
          if (seenReplacementSerials.has(sn)) {
            return {
              success: false,
              message: `Duplicate replacement Serial Number "${sn}" entered within this settlement.`,
            };
          }
          const dup = isSerialNumberDuplicate(sn);
          if (dup.isDuplicate) {
            return {
              success: false,
              message: `Replacement Serial Number "${sn}" is already registered in the system${dup.existingUnit ? ` for "${dup.existingUnit.itemName}"` : ''}. Each replacement unit must have a globally unique serial number.`,
            };
          }
          seenReplacementSerials.add(sn);
        }
        validatedReplacementSerialsByItem.set(itemRow.itemId, cleanSerials);
      }
    }

    try {
      assertNotDuplicateSubmission(`rtv-settle:${id}`, 3000);
    } catch (err: any) {
      return { success: false, message: err?.message || 'Duplicate settlement blocked.' };
    }

    const settledDate = new Date().toISOString();
    const settledBy = settlementDetails.settledBy || actorDisplayName;
    const newStatus: SupplierReturnStatus =
      settlementDetails.settlementType === 'Replacement Material'
        ? 'Replacement Stock Received'
        : 'Debit Note Settled';

    updateSupplierReturn(id, {
      status: newStatus,
      settledDate,
      settledBy,
      settlementRef: settlementDetails.settlementRef,
      settlementType: settlementDetails.settlementType,
      settlementNotes: settlementDetails.settlementNotes,
    });

    // If replacement stock was received back at Main Stock, batch-insert all replacement receipts atomically
    if (settlementDetails.settlementType === 'Replacement Material' && isMainOrigin && target.items.length > 0) {
      const replacementBatch: MainStockEntry[] = target.items.map((itemRow, idx) => {
        const rplSerials = validatedReplacementSerialsByItem.get(itemRow.itemId);
        return {
          id: `mse-${Date.now()}-${idx}-${Math.random().toString(36).substring(2, 7)}`,
          timestamp: settledDate,
          receivedBy: settledBy,
          entryType: 'Purchase',
          referenceNo: `RPL-${target.rtvNumber}`,
          supplier: target.supplierName,
          itemId: itemRow.itemId,
          quantity: itemRow.quantity,
          unitCost: itemRow.unitCost,
          ...(rplSerials && rplSerials.length > 0
            ? {
                serialNumbers: rplSerials,
                ...(rplSerials.length === 1 ? { serialNumber: rplSerials[0] } : {}),
              }
            : {}),
          notes: `Replacement stock received against Supplier Return #${target.rtvNumber}. Ref: ${settlementDetails.settlementRef}`,
        };
      });
      setMainStockEntries((prev) => {
        const next = [...replacementBatch, ...prev];
        saveTenantData(targetTenantId, 'mainStockEntries', next);
        if (isTargetMaster) {
          writeMainStockEntriesToFirebase(next).catch(() => {});
        }
        return next;
      });
    }

    // Create new Active SerializedUnit records for every physical replacement serialized unit
    if (settlementDetails.settlementType === 'Replacement Material' && validatedReplacementSerialsByItem.size > 0) {
      const originSiteObj = !isMainOrigin && target.siteId ? sites.find((s) => s.id === target.siteId) : undefined;
      const destLocType: SerializedUnitLocationType = isMainOrigin
        ? 'HQ'
        : originSiteObj && (isSubSite(originSiteObj) || Boolean(originSiteObj.parentSiteId))
        ? 'Sub-Site'
        : 'Region';
      const destLocId = isMainOrigin ? 'MAIN' : originSiteObj?.id || target.siteId || 'MAIN';
      const destLocName = isMainOrigin
        ? 'Main Central Warehouse'
        : originSiteObj?.name || target.siteName || 'Main Central Warehouse';

      const newUnits: SerializedUnit[] = [];
      target.items.forEach((itemRow, rowIdx) => {
        const rplSerials = validatedReplacementSerialsByItem.get(itemRow.itemId);
        if (!rplSerials || rplSerials.length === 0) return;
        const catItem = items.find((i) => i.id === itemRow.itemId && !i.isDeleted);
        rplSerials.forEach((sn, uIdx) => {
          newUnits.push({
            id: `ser-${Date.now()}-${Math.random().toString(36).substring(2, 6)}-${rowIdx}-${uIdx}`,
            serialNumber: sn,
            itemId: itemRow.itemId,
            itemCode: catItem?.itemCode || itemRow.itemCode,
            itemName: catItem?.itemName || itemRow.itemName,
            category: catItem?.category || itemRow.category || 'Machinery',
            grnRef: `RPL-${target.rtvNumber}`,
            poRef: target.poReference,
            receivedDate: settledDate,
            currentLocationType: destLocType,
            currentLocationId: destLocId,
            currentLocationName: destLocName,
            status: 'Active',
            unitCost: itemRow.unitCost,
            notes: `Replacement unit from ${target.supplierName} against RTV #${target.rtvNumber} (Ref: ${settlementDetails.settlementRef})`,
            registeredBy: settledBy,
            updatedAt: settledDate,
            isDeleted: false,
          });
        });
      });

      if (newUnits.length > 0) {
        setSerializedUnits((prev) => {
          const next = [...newUnits, ...prev];
          persistSerializedUnits(next, targetTenantId);
          return next;
        });
      }
    }

    const rplSerialList = Array.from(validatedReplacementSerialsByItem.values()).flat();
    addAuditLog(
      'SUPPLIER_RETURN_SETTLED',
      target.rtvNumber,
      isMainOrigin ? 'Main Central Warehouse' : (target.siteName || 'Site Branch'),
      `Settled Supplier Return #${target.rtvNumber} (${newStatus}). Ref: ${settlementDetails.settlementRef}. Settled by: ${settledBy}.${rplSerialList.length > 0 ? ` Replacement Serials Registered: [${rplSerialList.join(', ')}].` : ''}`
    );

    return {
      success: true,
      message: `Supplier Return #${target.rtvNumber} marked as settled (${newStatus})!`,
    };
  };

  // Active Site scope (supports single and multi-site assignments)
  const activeSite = useMemo(() => {
    if (!currentUser || isUserAllSites(currentUser)) return null;
    const assignedIds = getUserAssignedSiteIds(currentUser, activeSites);
    if (assignedIds.length === 0) return null;
    return activeSites.find((s) => s.id === assignedIds[0]) || null;
  }, [currentUser, activeSites]);

  const updateConfig = (newConfig: Partial<SystemConfig>) => {
    assertPermission('central-admin');
    const changedKeys = Object.keys(newConfig || {}).filter((k) => k !== 'updatedAt');
    const activeTenantId = currentTenantIdRef.current || currentTenantId;
    const prevLogoImage = config?.logoImage;
    const prevBankQrImage = config?.bankQrImage;
    setConfig((prev) => {
      const merged = { ...prev, ...newConfig, updatedAt: new Date().toISOString() };
      saveToStorage('config', merged);
      saveTenantData(currentTenantIdRef.current, 'config', merged);
      return merged;
    });

    // Keep Main Central Warehouse site map coordinates synced when HQ location is updated in System Config
    if (
      newConfig.hqLatitude !== undefined ||
      newConfig.hqLongitude !== undefined ||
      newConfig.hqMapUrl !== undefined ||
      newConfig.hqPlaceId !== undefined
    ) {
      const isMaster = activeTenantId === DEFAULT_TENANT.id || activeTenantId === 'tenant-apex-main';
      const nowIso = new Date().toISOString();
      setSites((prevSites) => {
        let changed = false;
        const updated = prevSites.map((s) => {
          if (!s.isMainWarehouse || s.isDeleted) return s;
          changed = true;
          return {
            ...s,
            latitude: newConfig.hqLatitude !== undefined ? newConfig.hqLatitude : s.latitude,
            longitude: newConfig.hqLongitude !== undefined ? newConfig.hqLongitude : s.longitude,
            mapUrl: newConfig.hqMapUrl !== undefined ? newConfig.hqMapUrl : s.mapUrl,
            placeId: newConfig.hqPlaceId !== undefined ? newConfig.hqPlaceId : s.placeId,
            updatedAt: nowIso,
          };
        });
        if (!changed) return prevSites;
        saveTenantData(activeTenantId, 'sites', updated);
        if (isMaster) {
          writeSitesToFirebase(updated).catch(console.warn);
        }
        return updated;
      });
    }

    if (
      newConfig.logoImage !== undefined &&
      prevLogoImage &&
      prevLogoImage !== newConfig.logoImage
    ) {
      const remainingRefs = new Set<string>(letterheadTemplates.flatMap(collectTemplateR2Urls));
      cleanupUnusedR2Urls([prevLogoImage], remainingRefs, activeTenantId);
    }
    if (
      newConfig.bankQrImage !== undefined &&
      prevBankQrImage &&
      prevBankQrImage !== newConfig.bankQrImage &&
      platformPricing?.bankQrImage !== prevBankQrImage
    ) {
      void deleteImageAssetFromR2(prevBankQrImage, 'master');
    }

    // Automatically sync updated company, country & industry details to tenant record
    if (
      newConfig.email ||
      newConfig.companyName ||
      newConfig.phone ||
      newConfig.currencySymbol ||
      newConfig.country !== undefined ||
      newConfig.industryType ||
      newConfig.industryLabel !== undefined
    ) {
      setTenants((prev) => {
        const updated = prev.map((t) => {
          if (t.id === currentTenantIdRef.current) {
            return {
              ...t,
              companyName: newConfig.companyName ? newConfig.companyName.trim() : t.companyName,
              contactEmail: newConfig.email ? newConfig.email.trim() : t.contactEmail,
              contactPhone: newConfig.phone !== undefined ? newConfig.phone.trim() : t.contactPhone,
              currencySymbol: newConfig.currencySymbol ? newConfig.currencySymbol.trim() : t.currencySymbol,
              ...(newConfig.country !== undefined ? { country: newConfig.country.trim() } : {}),
              ...(newConfig.industryType ? { industryType: newConfig.industryType } : {}),
              ...(newConfig.industryLabel !== undefined
                ? { industryLabel: newConfig.industryLabel.trim() }
                : {}),
            };
          }
          return t;
        });
        const persisted = persistTenantsLocal(updated);
        tenantsRef.current = persisted;
        if (isMasterOwnerRef.current) {
          writeTenantsToFirebase(persisted, {
            changedTenantIds: [currentTenantIdRef.current],
            allowSubscriptionOverwrite: false,
          }).catch(console.warn);
        }
        return persisted;
      });
    }

    const industryChangedNote =
      newConfig.industryType &&
      (newConfig.industryType !== activeIndustryType ||
        (newConfig.industryType === 'custom' &&
          (newConfig.industryLabel || '').trim().toLowerCase() !== activeIndustryLabel.trim().toLowerCase()))
        ? ` | Industry switched safely: "${activeIndustryLabel}" → "${newConfig.industryLabel || newConfig.industryType}" (all existing records preserved)`
        : '';

    addAuditLog(
      'CONFIG_CHANGED',
      'SYS-CONFIG',
      'System Configuration',
      `Updated workspace system configuration. Changed fields: ${changedKeys.join(', ') || 'none'}${newConfig.companyName ? ` (Company: ${newConfig.companyName})` : ''}${newConfig.currencySymbol ? ` (Currency: ${newConfig.currencySymbol})` : ''}${industryChangedNote}.`
    );
  };

  const activeCountry = useMemo(
    () => resolveTenantCountry(config, currentTenant),
    [config, currentTenant]
  );

  const isSriLankaTenant = useMemo(
    () => isSriLankaWorkspace(config, currentTenant),
    [config, currentTenant]
  );

  const showSltAnnex1Tab = useMemo(
    () => isSltAnnex1TabEnabled(config, currentTenant),
    [config, currentTenant]
  );

  const updateSltReconciliationMeta = useCallback(
    (metaKey: string, patch: Partial<SltItemReconciliationMeta>) => {
      if (!metaKey || isReadOnlyViewer(currentUser?.role)) return;
      const nowIso = new Date().toISOString();
      const actor = actorDisplayName || currentUser?.fullName || 'User';
      setConfig((prev) => {
        const prevMap = prev.sltReconciliationMeta || {};
        const nextEntry: SltItemReconciliationMeta = {
          ...(prevMap[metaKey] || {}),
          ...patch,
          updatedAt: nowIso,
          updatedBy: actor,
        };
        const merged: SystemConfig = {
          ...prev,
          sltReconciliationMeta: {
            ...prevMap,
            [metaKey]: nextEntry,
          },
          updatedAt: nowIso,
        };
        saveToStorage('config', merged);
        saveTenantData(currentTenantIdRef.current, 'config', merged);
        return merged;
      });
    },
    [actorDisplayName, currentUser]
  );

  const updateStandardFocReconciliationMeta = useCallback(
    (metaKey: string, patch: Partial<StandardFocReconciliationMeta>) => {
      if (!metaKey || isReadOnlyViewer(currentUser?.role)) return;
      const nowIso = new Date().toISOString();
      const actor = actorDisplayName || currentUser?.fullName || 'User';
      setConfig((prev) => {
        const prevMap = prev.standardFocReconciliationMeta || {};
        const nextEntry: StandardFocReconciliationMeta = {
          ...(prevMap[metaKey] || {}),
          ...patch,
          updatedAt: nowIso,
          updatedBy: actor,
        };
        const merged: SystemConfig = {
          ...prev,
          standardFocReconciliationMeta: {
            ...prevMap,
            [metaKey]: nextEntry,
          },
          updatedAt: nowIso,
        };
        saveToStorage('config', merged);
        saveTenantData(currentTenantIdRef.current, 'config', merged);
        return merged;
      });
    },
    [actorDisplayName, currentUser]
  );

  const addAuditLog = (
    action: AuditLogEntry['action'],
    referenceNo: string,
    siteName: string,
    details: string,
    itemCode?: string,
    quantityChanged?: number
  ) => {
    const safeDetails =
      typeof details === 'string' && details.length > 3900
        ? `${details.slice(0, 3897)}...`
        : details || '';
    const newEntry: AuditLogEntry = {
      id: `log-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
      timestamp: new Date().toISOString(),
      action,
      referenceNo,
      siteName,
      performedBy: actorDisplayName,
      details: safeDetails,
      itemCode,
      quantityChanged,
    };
    setAuditLogs((prev) => {
      const next = [newEntry, ...prev].slice(0, 2500);
      saveTenantData(currentTenantIdRef.current, 'auditLogs', next);
      return next;
    });
  };

  // Helper to check if a string is a legacy hardcoded sample value
  const isLegacySampleString = (val?: string): boolean => {
    if (!val) return true;
    const lower = val.trim().toLowerCase();
    return (
      lower.includes('comtec') ||
      lower.includes('apex engineering') ||
      lower.includes('apex developer (pvt)') ||
      lower.includes('udumulla') ||
      lower.includes('nawala road') ||
      lower.includes('apex software tower') ||
      lower.includes('2549590') ||
      lower.includes('2889900') ||
      lower.includes('arthur vance') ||
      lower === 'k. perera' ||
      lower === 'dissanayake'
    );
  };

  // Active Letterhead Template & Management (Auto-populated from logged-in Tenant & System Config)
  const activeTemplate = useMemo<LetterheadTemplate>(() => {
    const raw =
      letterheadTemplates.find((t) => t.id === activeTemplateId) ||
      letterheadTemplates[0] ||
      DEFAULT_LETTERHEAD_TEMPLATES[0];

    const resolvedCompanyName =
      (!isLegacySampleString(raw.companyName) ? raw.companyName : '') ||
      currentTenant?.companyName ||
      config?.companyName ||
      'ISO REGISTERED ENTERPRISE';

    const resolvedTel =
      (!isLegacySampleString(raw.tel) ? raw.tel : '') ||
      currentTenant?.contactPhone ||
      config?.phone ||
      '';

    const resolvedEmail =
      (!isLegacySampleString(raw.email) ? raw.email : '') ||
      currentTenant?.contactEmail ||
      config?.email ||
      '';

    const resolvedAddress =
      (!isLegacySampleString(raw.address) && raw.address !== 'Head Office & Central Warehouse Operations'
        ? raw.address
        : '') ||
      config?.address ||
      (currentTenant?.country
        ? `${currentTenant.country} — Head Office & Central Warehouse Operations`
        : 'Head Office & Central Warehouse Operations');

    const resolvedSubtitle =
      !isLegacySampleString(raw.subtitle) &&
      !raw.subtitle?.toLowerCase().includes('software engineering, enterprise stock')
        ? raw.subtitle
        : 'ISO 9001:2015 Quality Management System — Official Inventory, Warehouse & Site Operations Controlled Document';

    const resolvedLogoText =
      (!isLegacySampleString(raw.logoText) && raw.logoText !== 'APEX DEV' && raw.logoText !== 'APEX' && raw.logoText !== 'COM'
        ? raw.logoText
        : '') || deriveCompanyMonogram(resolvedCompanyName);

    const fallbackSigner = currentUser?.fullName || 'Authorized Officer';

    return {
      ...raw,
      templateName:
        isLegacySampleString(raw.templateName) || raw.templateName.includes('Apex Developer')
          ? 'ISO 9001:2015 Standard Controlled Format'
          : raw.templateName,
      companyName: resolvedCompanyName,
      subtitle: resolvedSubtitle,
      tel: resolvedTel,
      fax: !isLegacySampleString(raw.fax) ? raw.fax : '',
      email: resolvedEmail,
      address: resolvedAddress,
      logoText: resolvedLogoText,
      preparedBy: (!isLegacySampleString(raw.preparedBy) ? raw.preparedBy : '') || fallbackSigner,
      reviewedBy: (!isLegacySampleString(raw.reviewedBy) ? raw.reviewedBy : '') || fallbackSigner,
      approvedBy: (!isLegacySampleString(raw.approvedBy) ? raw.approvedBy : '') || fallbackSigner,
      issueNo: raw.issueNo || '01',
      revisionNo: raw.revisionNo || '00',
    };
  }, [letterheadTemplates, activeTemplateId, currentTenant, config, currentUser]);

  const setActiveTemplateId = (id: string) => {
    const targetTenantId = currentTenantIdRef.current || currentTenantId;
    setActiveTemplateIdState(id);
    saveTenantDataLocalOnly(targetTenantId, 'activeTemplateId', id);
    if (isAuthenticated && !isReadOnlyViewer(currentUser?.role)) {
      setConfig((prev) => {
        if (prev.activeTemplateId === id) return prev;
        const nextConfig: SystemConfig = {
          ...prev,
          activeTemplateId: id,
          updatedAt: new Date().toISOString(),
        };
        saveTenantData(targetTenantId, 'config', nextConfig);
        return nextConfig;
      });
    }
  };

  const updateLetterheadTemplate = (updated: LetterheadTemplate) => {
    assertPermission('central-admin');
    const targetTenantId = currentTenantIdRef.current || currentTenantId;
    const prevTpl = letterheadTemplates.find((t) => t.id === updated.id);
    const stamped: LetterheadTemplate = { ...updated, updatedAt: new Date().toISOString() };
    setLetterheadTemplates((prev) => {
      const next = prev.map((t) => (t.id === stamped.id ? stamped : t));
      saveTenantData(targetTenantId, 'letterheadTemplates', next);
      return next;
    });
    if (prevTpl) {
      const nextTemplates = letterheadTemplates.map((t) => (t.id === stamped.id ? stamped : t));
      const remainingRefs = new Set<string>([
        ...nextTemplates.flatMap(collectTemplateR2Urls),
        ...(config?.logoImage ? [config.logoImage] : []),
      ]);
      cleanupUnusedR2Urls(collectTemplateR2Urls(prevTpl), remainingRefs, targetTenantId);
    }
    addAuditLog('OTHER', updated.id, 'System', `Updated Letterhead Template: ${updated.templateName}`);
  };

  const addLetterheadTemplate = (data: Omit<LetterheadTemplate, 'id'>) => {
    assertPermission('central-admin');
    const newTpl: LetterheadTemplate = {
      ...data,
      id: `tpl-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
      updatedAt: new Date().toISOString(),
    };
    setLetterheadTemplates((prev) => {
      const next = [...prev, newTpl];
      saveTenantData(currentTenantIdRef.current, 'letterheadTemplates', next);
      return next;
    });
    setActiveTemplateIdState(newTpl.id);
    addAuditLog('OTHER', newTpl.id, 'System', `Created Letterhead Template: ${newTpl.templateName}`);
    return newTpl;
  };

  const deleteLetterheadTemplate = (id: string) => {
    assertPermission('central-admin');
    const targetTenantId = currentTenantIdRef.current || currentTenantId;
    if (letterheadTemplates.length <= 1) return;
    const deletedTpl = letterheadTemplates.find((t) => t.id === id);
    const remaining = letterheadTemplates.filter((t) => t.id !== id);
    if (remaining.length === 0) return;
    markTenantRecordsDeleted(targetTenantId, [id]);
    setLetterheadTemplates((prev) => {
      const filtered = prev.filter((t) => t.id !== id);
      if (filtered.length === 0) return prev;
      saveTenantData(targetTenantId, 'letterheadTemplates', filtered);
      return filtered;
    });
    if (deletedTpl) {
      const remainingRefs = new Set<string>([
        ...remaining.flatMap(collectTemplateR2Urls),
        ...(config?.logoImage ? [config.logoImage] : []),
      ]);
      cleanupUnusedR2Urls(collectTemplateR2Urls(deletedTpl), remainingRefs, targetTenantId);
    }
    if (activeTemplateId === id) {
      if (remaining.length > 0) {
        setActiveTemplateIdState(remaining[0].id);
      }
    }
    addAuditLog('OTHER', id, 'System', `Deleted Letterhead Template`);
  };

  // Section-Specific Document Formats (stored inside activeTemplate.sectionFormats for automatic Firebase & Tenant Sync)
  const sanitizeSectionFormatSlot = (
    defaultSlot: SectionFormatConfig,
    savedSlot?: SectionFormatConfig
  ): SectionFormatConfig => {
    if (!savedSlot) return defaultSlot;
    const merged: SectionFormatConfig = {
      ...defaultSlot,
      ...savedSlot,
    };
    if (!merged.isCustomUploaded) {
      const legacyCodes = ['CTS-MAT-REQ-022 / QP 2B', 'CTS-GRN-RET-014 / WH-01', 'PROC-PO-STD-001', 'PROC-RTV-DN-009'];
      if (!merged.formRefCode || legacyCodes.includes(merged.formRefCode)) {
        merged.formRefCode = defaultSlot.formRefCode;
      }
      merged.gridStyle = 'classic_bordered';
      merged.groupName = defaultSlot.groupName;
    }
    return merged;
  };

  const sectionFormats = useMemo<Record<DocumentFormatGroupId, SectionFormatConfig>>(() => {
    const saved = activeTemplate?.sectionFormats || {};
    return {
      REQUISITION_ISSUE_USAGE: sanitizeSectionFormatSlot(
        DEFAULT_SECTION_FORMATS.REQUISITION_ISSUE_USAGE,
        saved.REQUISITION_ISSUE_USAGE
      ),
      RECEIPT_RETURN_FOC: sanitizeSectionFormatSlot(
        DEFAULT_SECTION_FORMATS.RECEIPT_RETURN_FOC,
        saved.RECEIPT_RETURN_FOC
      ),
      PURCHASE_ORDER: sanitizeSectionFormatSlot(
        DEFAULT_SECTION_FORMATS.PURCHASE_ORDER,
        saved.PURCHASE_ORDER
      ),
      SUPPLIER_RETURN_DEBIT_NOTE: sanitizeSectionFormatSlot(
        DEFAULT_SECTION_FORMATS.SUPPLIER_RETURN_DEBIT_NOTE,
        saved.SUPPLIER_RETURN_DEBIT_NOTE
      ),
    };
  }, [activeTemplate]);

  const updateSectionFormat = (groupId: DocumentFormatGroupId, fmtConfig: SectionFormatConfig) => {
    assertPermission('central-admin');
    const targetTenantId = currentTenantIdRef.current || currentTenantId;
    const prevFmt = activeTemplate?.sectionFormats?.[groupId];
    const nowIso = new Date().toISOString();
    const updatedFormats: Partial<Record<DocumentFormatGroupId, SectionFormatConfig>> = {
      ...(activeTemplate?.sectionFormats || {}),
      [groupId]: {
        ...fmtConfig,
        groupId,
        updatedAt: nowIso,
      },
    };
    const updatedTpl: LetterheadTemplate = {
      ...activeTemplate,
      sectionFormats: updatedFormats,
      updatedAt: nowIso,
    };
    setLetterheadTemplates((prev) => {
      const next = prev.map((t) => (t.id === updatedTpl.id ? updatedTpl : t));
      saveTenantData(targetTenantId, 'letterheadTemplates', next);
      return next;
    });
    if (prevFmt) {
      const nextTemplates = letterheadTemplates.map((t) => (t.id === updatedTpl.id ? updatedTpl : t));
      const remainingRefs = new Set<string>([
        ...nextTemplates.flatMap(collectTemplateR2Urls),
        ...(config?.logoImage ? [config.logoImage] : []),
      ]);
      cleanupUnusedR2Urls(
        [prevFmt.uploadedFileDataUrl, prevFmt.uploadedHeaderBannerDataUrl],
        remainingRefs,
        targetTenantId
      );
    }
    addAuditLog(
      'TEMPLATE_UPDATED',
      groupId,
      'System',
      `Updated Document Format for ${fmtConfig.groupName}${fmtConfig.uploadedFileName ? ` (File: ${fmtConfig.uploadedFileName})` : ''}`
    );
  };

  const resetSectionFormat = (groupId: DocumentFormatGroupId) => {
    assertPermission('central-admin');
    const targetTenantId = currentTenantIdRef.current || currentTenantId;
    const prevFmt = activeTemplate?.sectionFormats?.[groupId];
    const nowIso = new Date().toISOString();
    const defaultCfg = DEFAULT_SECTION_FORMATS[groupId];
    const updatedFormats: Partial<Record<DocumentFormatGroupId, SectionFormatConfig>> = {
      ...(activeTemplate?.sectionFormats || {}),
      [groupId]: {
        ...defaultCfg,
        updatedAt: nowIso,
      },
    };
    const updatedTpl: LetterheadTemplate = {
      ...activeTemplate,
      sectionFormats: updatedFormats,
      updatedAt: nowIso,
    };
    setLetterheadTemplates((prev) => {
      const next = prev.map((t) => (t.id === updatedTpl.id ? updatedTpl : t));
      saveTenantData(targetTenantId, 'letterheadTemplates', next);
      return next;
    });
    if (prevFmt) {
      const nextTemplates = letterheadTemplates.map((t) => (t.id === updatedTpl.id ? updatedTpl : t));
      const remainingRefs = new Set<string>([
        ...nextTemplates.flatMap(collectTemplateR2Urls),
        ...(config?.logoImage ? [config.logoImage] : []),
      ]);
      cleanupUnusedR2Urls(
        [prevFmt.uploadedFileDataUrl, prevFmt.uploadedHeaderBannerDataUrl],
        remainingRefs,
        targetTenantId
      );
    }
    addAuditLog(
      'TEMPLATE_UPDATED',
      groupId,
      'System',
      `Reset Document Format for ${defaultCfg.groupName} to system standard`
    );
  };

  const getEffectiveSectionFormat = (groupId: DocumentFormatGroupId): SectionFormatConfig => {
    const primary = sectionFormats[groupId] || DEFAULT_SECTION_FORMATS[groupId];
    if (primary.linkedToGroupId && sectionFormats[primary.linkedToGroupId]) {
      return sectionFormats[primary.linkedToGroupId];
    }
    return primary;
  };

  const updateDigitalSignatures = (signatures: DigitalSignature[]) => {
    assertPermission('central-admin');
    const targetTenantId = currentTenantIdRef.current || currentTenantId;
    const prevUrls = digitalSignatures.map((s) => s.signatureDataUrl);
    const nowIso = new Date().toISOString();
    const stamped = signatures.map((s) => ({ ...s, updatedAt: nowIso }));
    setDigitalSignatures(stamped);
    saveTenantData(targetTenantId, 'digitalSignatures', stamped);
    const remainingRefs = new Set<string>(
      stamped.map((s) => s.signatureDataUrl).filter((u): u is string => Boolean(u))
    );
    cleanupUnusedR2Urls(prevUrls, remainingRefs, targetTenantId);
  };

  const addDigitalSignature = (data: Omit<DigitalSignature, 'id' | 'createdAt'>) => {
    assertPermission('central-admin');
    const nowIso = new Date().toISOString();
    const newSig: DigitalSignature = {
      ...data,
      id: `sig-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
      createdAt: nowIso,
      updatedAt: nowIso,
    };
    setDigitalSignatures((prev) => {
      const next = [...prev, newSig];
      saveTenantData(currentTenantIdRef.current, 'digitalSignatures', next);
      return next;
    });
    addAuditLog('OTHER', newSig.id, 'System', `Added Digital Signature: ${newSig.name} (${newSig.role})`);
    return newSig;
  };

  const deleteDigitalSignature = (id: string) => {
    assertPermission('central-admin');
    const targetTenantId = currentTenantIdRef.current || currentTenantId;
    const deletedSig = digitalSignatures.find((s) => s.id === id);
    markTenantRecordsDeleted(targetTenantId, [id]);
    setDigitalSignatures((prev) => {
      const next = prev.filter((s) => s.id !== id);
      saveTenantData(targetTenantId, 'digitalSignatures', next);
      return next;
    });
    if (deletedSig?.signatureDataUrl) {
      const remainingRefs = new Set<string>(
        digitalSignatures
          .filter((s) => s.id !== id)
          .map((s) => s.signatureDataUrl)
          .filter((u): u is string => Boolean(u))
      );
      cleanupUnusedR2Urls([deletedSig.signatureDataUrl], remainingRefs, targetTenantId);
    }
    addAuditLog('OTHER', id, 'System', `Deleted Digital Signature`);
  };

  // Auto-clean ONLY explicit legacy hardcoded sample templates ("Comtec", "Apex Engineering", "Arthur Vance") and sample signatures
  useEffect(() => {
    if (isFlushingRef.current || isHydratingTenantRef.current || isApplyingRemoteRef.current) return;
    const targetTenantId = currentTenantIdRef.current || currentTenantId;
    const isMaster = targetTenantId === DEFAULT_TENANT.id || targetTenantId === 'tenant-apex-main';
    const persistHelper = authUser ? saveTenantData : saveTenantDataLocalOnly;

    if (sites.some((s) => (s.supervisorName || '').trim().toLowerCase() === 'arthur vance')) {
      setSites((prev) => {
        const next = prev.map((s) => {
          if ((s.supervisorName || '').trim().toLowerCase() !== 'arthur vance') return s;
          return {
            ...s,
            supervisorName: isMaster && s.isMainWarehouse ? 'Sasith Dissanayake' : '',
            updatedAt: new Date().toISOString(),
          };
        });
        persistHelper(targetTenantId, 'sites', next);
        return next;
      });
    }

    const isExplicitLegacySampleTemplate = (t: LetterheadTemplate): boolean =>
      t.id === 'tpl-apex-eng' ||
      t.id === 'tpl-apex-developer-default' ||
      (Boolean(t.companyName?.trim()) && isLegacySampleString(t.companyName)) ||
      (Boolean(t.templateName?.trim()) && isLegacySampleString(t.templateName));

    const hasLegacySampleTemplates = letterheadTemplates.some(isExplicitLegacySampleTemplate);

    if (hasLegacySampleTemplates && letterheadTemplates.length > 0) {
      setLetterheadTemplates((prev) => {
        const next = prev.map((tpl) => {
          if (!isExplicitLegacySampleTemplate(tpl)) return tpl;
          const cleanCompanyName =
            (tpl.companyName?.trim() && !isLegacySampleString(tpl.companyName) ? tpl.companyName : '') ||
            currentTenant?.companyName ||
            config?.companyName ||
            '';
          const cleanTel =
            (tpl.tel?.trim() && !isLegacySampleString(tpl.tel) ? tpl.tel : '') ||
            currentTenant?.contactPhone ||
            config?.phone ||
            '';
          const cleanEmail =
            (tpl.email?.trim() && !isLegacySampleString(tpl.email) ? tpl.email : '') ||
            currentTenant?.contactEmail ||
            config?.email ||
            '';
          const cleanAddress =
            (tpl.address?.trim() && !isLegacySampleString(tpl.address) ? tpl.address : '') ||
            config?.address ||
            'Head Office & Central Warehouse Operations';

          return {
            ...DEFAULT_LETTERHEAD_TEMPLATES[0],
            ...tpl,
            id: tpl.id === 'tpl-apex-eng' || tpl.id === 'tpl-apex-developer-default' ? 'tpl-iso-9001-standard' : tpl.id,
            templateName:
              tpl.templateName?.trim() && !isLegacySampleString(tpl.templateName)
                ? tpl.templateName
                : 'ISO 9001:2015 Standard Controlled Format',
            companyName: cleanCompanyName,
            subtitle:
              tpl.subtitle?.trim() &&
              !isLegacySampleString(tpl.subtitle) &&
              !tpl.subtitle.toLowerCase().includes('software engineering, enterprise stock')
                ? tpl.subtitle
                : 'ISO 9001:2015 Quality Management System — Official Inventory, Warehouse & Site Operations Controlled Document',
            tel: cleanTel,
            fax: tpl.fax?.trim() && !isLegacySampleString(tpl.fax) ? tpl.fax : '',
            email: cleanEmail,
            address: cleanAddress,
            logoText: deriveCompanyMonogram(cleanCompanyName),
            preparedBy: tpl.preparedBy?.trim() && !isLegacySampleString(tpl.preparedBy) ? tpl.preparedBy : currentUser?.fullName || '',
            reviewedBy: tpl.reviewedBy?.trim() && !isLegacySampleString(tpl.reviewedBy) ? tpl.reviewedBy : currentUser?.fullName || '',
            approvedBy: tpl.approvedBy?.trim() && !isLegacySampleString(tpl.approvedBy) ? tpl.approvedBy : currentUser?.fullName || '',
          };
        });
        persistHelper(targetTenantId, 'letterheadTemplates', next);
        return next;
      });
    }

    if (
      digitalSignatures.some(
        (sig) =>
          sig.id === 'sig-arthur' ||
          sig.id === 'sig-dissanayake' ||
          sig.id === 'sig-sunil' ||
          (sig.name || '').trim().toLowerCase() === 'arthur vance'
      )
    ) {
      setDigitalSignatures((prev) => {
        const next = prev.filter(
          (sig) =>
            sig.id !== 'sig-arthur' &&
            sig.id !== 'sig-dissanayake' &&
            sig.id !== 'sig-sunil' &&
            (sig.name || '').trim().toLowerCase() !== 'arthur vance'
        );
        persistHelper(targetTenantId, 'digitalSignatures', next);
        return next;
      });
    }
  }, [sites, letterheadTemplates, digitalSignatures, currentTenantId, currentTenant, config, currentUser, authUser]);

  // Auto-sync any active Site Branches that still have an unlinked custom supervisor name (e.g. "SUSIL PERERA")
  // by linking to an existing active user or auto-creating a Branch Admin system user account.
  useEffect(() => {
    const targetTenantId = currentTenantIdRef.current || currentTenantId;
    if (
      isFlushingRef.current ||
      isHydratingTenantRef.current ||
      isApplyingRemoteRef.current ||
      !hydratedTenantsRef.current.has(targetTenantId) ||
      sites.length === 0 ||
      users.length === 0
    ) {
      return;
    }

    const persistHelper = authUser ? saveTenantData : saveTenantDataLocalOnly;
    const userIdSet = new Set(users.filter((u) => !u.isDeleted).map((u) => u.id));

    const hasUnlinkedCustomSupervisor = sites.some((s) => {
      if (s.isDeleted || s.isMainWarehouse) return false;
      const supName = (s.supervisorName || '').trim();
      if (isPlaceholderSupervisorName(supName)) return false;
      const hasValidLinkedUser = Boolean(s.supervisorUserId && userIdSet.has(s.supervisorUserId));
      return !hasValidLinkedUser;
    });

    if (!hasUnlinkedCustomSupervisor) return;

    const nowIso = new Date().toISOString();
    const actorName = actorDisplayName || 'System Sync';
    const workingUsers: User[] = [...users];
    const touchedUserIds = new Set<string>();
    const newlyCreatedUsers: User[] = [];
    let sitesChanged = false;
    let usersChanged = false;

    const prelimSites: Site[] = sites.map((s, idx) => {
      if (s.isDeleted || s.isMainWarehouse) return s;
      const rawSupName = (s.supervisorName || '').trim();
      if (isPlaceholderSupervisorName(rawSupName)) return s;
      const hasValidLinkedUser = Boolean(
        s.supervisorUserId && workingUsers.some((u) => !u.isDeleted && u.id === s.supervisorUserId)
      );
      if (hasValidLinkedUser) return s;

      const normSup = rawSupName.toLowerCase();
      let matchedUser = workingUsers.find(
        (u) => !u.isDeleted && u.fullName.trim().toLowerCase() === normSup
      );

      if (!matchedUser) {
        const newUserId = `usr-sup-${Date.now()}-${idx}-${Math.random().toString(36).substring(2, 6)}`;
        const generatedUsername = generateUniqueUsernameFromName(rawSupName, workingUsers);
        const autoUser: User = {
          id: newUserId,
          username: generatedUsername,
          fullName: rawSupName,
          siteId: s.id,
          siteIds: [s.id],
          role: 'Branch Admin',
          password: 'pass123',
          createdAt: nowIso,
          updatedAt: nowIso,
          isDeleted: false,
          tenantId: targetTenantId,
          needsProfileCompletion: true,
          autoRegisteredFromSite: true,
        };
        workingUsers.push(autoUser);
        newlyCreatedUsers.push(autoUser);
        touchedUserIds.add(autoUser.id);
        matchedUser = autoUser;
        usersChanged = true;
      } else {
        if (!isUserAllSites(matchedUser)) {
          const existingIds = getUserAssignedSiteIds(matchedUser, sites);
          if (!existingIds.includes(s.id)) {
            const nextIds = Array.from(new Set([...existingIds, s.id]));
            const idxInWorking = workingUsers.findIndex((u) => u.id === matchedUser!.id);
            if (idxInWorking >= 0) {
              workingUsers[idxInWorking] = {
                ...matchedUser,
                siteId: nextIds[0] || s.id,
                siteIds: nextIds,
                updatedAt: nowIso,
              };
              matchedUser = workingUsers[idxInWorking];
              touchedUserIds.add(matchedUser.id);
              usersChanged = true;
            }
          }
        } else {
          touchedUserIds.add(matchedUser.id);
        }
      }

      sitesChanged = true;
      return {
        ...s,
        supervisorName: matchedUser.fullName,
        supervisorUserId: matchedUser.id,
        supervisorHistory: computeNextSiteSupervisorHistory({
          oldSite: s,
          nextSupervisorName: matchedUser.fullName,
          nextSupervisorUserId: matchedUser.id,
          effectiveIso: s.createdAt || nowIso,
          actorName,
        }),
        updatedAt: nowIso,
      };
    });

    if (!sitesChanged && !usersChanged) return;

    const sanitizedSites = sanitizeTenantSites(targetTenantId, prelimSites, tenantsRef.current);

    const finalizedUsers = workingUsers.map((u) => {
      if (u.isDeleted || !touchedUserIds.has(u.id) || isUserAllSites(u)) return u;
      const existingIds = getUserAssignedSiteIds(u, sanitizedSites);
      const supervisedIds = new Set<string>(
        sanitizedSites
          .filter((st) => !st.isDeleted && st.supervisorUserId === u.id)
          .map((st) => st.id)
      );
      const combinedIds = Array.from(new Set([...existingIds, ...Array.from(supervisedIds)]));
      return {
        ...u,
        siteId: combinedIds[0] || 'unassigned',
        siteIds: combinedIds.length > 0 ? combinedIds : ['unassigned'],
        siteAssignmentHistory: computeNextUserSiteAssignmentHistory({
          prevUser: u.autoRegisteredFromSite ? undefined : u,
          nextIsAllSites: false,
          nextSpecificSiteIds: combinedIds,
          nextSupervisedSiteIds: supervisedIds,
          nextUserRole: u.role,
          allSites: sanitizedSites,
          effectiveIso: u.createdAt || nowIso,
          actorName,
        }),
        updatedAt: nowIso,
      };
    });

    setSites(sanitizedSites);
    persistHelper(targetTenantId, 'sites', sanitizedSites);

    setUsers(finalizedUsers);
    persistHelper(targetTenantId, 'users', finalizedUsers);

    if (newlyCreatedUsers.length > 0) {
      const createdIds = new Set(newlyCreatedUsers.map((nu) => nu.id));
      hashPasswordForStorage('pass123').then((hashed) => {
        if (!hashed) return;
        setUsers((prev) => {
          let anyHashed = false;
          const nextHashed = prev.map((u) => {
            if (createdIds.has(u.id) && !isHashedPassword(u.password)) {
              anyHashed = true;
              return { ...u, password: hashed, updatedAt: new Date().toISOString() };
            }
            return u;
          });
          if (anyHashed) {
            persistHelper(targetTenantId, 'users', nextHashed);
            return nextHashed;
          }
          return prev;
        });
      });
    }
  }, [sites, users, currentTenantId, authUser]);

  // Demo Data Reset and Clear (Locked strictly to Master Owner inside explicit Demo Sandbox workspaces)
  const resetAllData = () => {
    assertPermission('demo-sandbox');
    const targetTenantId = currentTenantIdRef.current || currentTenantId;
    setConfig(INITIAL_CONFIG);
    setSites(INITIAL_SITES);
    setUsers(INITIAL_USERS);
    setItems(INITIAL_ITEMS);
    setTeams(INITIAL_TEAMS);
    setMainStockEntries(INITIAL_MAIN_STOCK_ENTRIES);
    setStockRequests(INITIAL_STOCK_REQUESTS);
    setTeamIssues(INITIAL_TEAM_ISSUES);
    setTeamReturns(INITIAL_TEAM_RETURNS);
    setAuditLogs(INITIAL_AUDIT_LOGS);
    setCurrentUser(INITIAL_USERS[0]);
    saveTenantData(targetTenantId, 'config', INITIAL_CONFIG);
    saveTenantData(targetTenantId, 'sites', INITIAL_SITES);
    saveTenantData(targetTenantId, 'users', INITIAL_USERS);
    saveTenantData(targetTenantId, 'items', INITIAL_ITEMS);
    saveTenantData(targetTenantId, 'teams', INITIAL_TEAMS);
    saveTenantData(targetTenantId, 'mainStockEntries', INITIAL_MAIN_STOCK_ENTRIES);
    saveTenantData(targetTenantId, 'stockRequests', INITIAL_STOCK_REQUESTS);
    saveTenantData(targetTenantId, 'teamIssues', INITIAL_TEAM_ISSUES);
    saveTenantData(targetTenantId, 'teamReturns', INITIAL_TEAM_RETURNS);
    saveTenantData(targetTenantId, 'auditLogs', INITIAL_AUDIT_LOGS);
  };

  // Requirement: Clear All Demo Data for Clean Production (Strictly disabled in live production workspaces)
  const clearAllDemoData = () => {
    assertPermission('demo-sandbox');
    const cleanMainSite: Site = {
      id: 'site-main',
      name: 'Main Central Warehouse',
      isMainWarehouse: true,
      supervisorName: 'Administrator',
      location: 'Central Logistics Yard',
      contactNumber: '+1 (555) 010-0000',
      createdAt: new Date().toISOString(),
    };
    const cleanAdminUser: User = {
      id: 'usr-admin-clean',
      username: 'admin',
      fullName: 'System Super Admin',
      siteId: 'all',
      role: 'Super Admin Central',
      password: '',
      createdAt: new Date().toISOString(),
    };

    setSites([cleanMainSite]);
    setUsers([cleanAdminUser]);
    setItems([]);
    setTeams([]);
    setMainStockEntries([]);
    setStockRequests([]);
    setTeamIssues([]);
    setTeamReturns([]);
    setCurrentUser(cleanAdminUser);

    const cleanLog: AuditLogEntry = {
      id: `log-${Date.now()}`,
      timestamp: new Date().toISOString(),
      action: 'DEMO_DATA_CLEARED',
      referenceNo: 'CLEAN-RESET',
      siteName: 'Main Central Warehouse',
      performedBy: 'System Super Admin',
      details: 'All demo data, sample transactions, dummy sites, items, and teams cleared. System in clean production state.',
    };
    setAuditLogs([cleanLog]);

    // Force immediate persistence to local storage
    saveToStorage('sites', [cleanMainSite]);
    saveToStorage('users', [cleanAdminUser]);
    saveToStorage('items', []);
    saveToStorage('teams', []);
    saveToStorage('mainStockEntries', []);
    saveToStorage('stockRequests', []);
    saveToStorage('teamIssues', []);
    saveToStorage('teamReturns', []);
    saveToStorage('auditLogs', [cleanLog]);

    // Force clear all collections in Firebase Realtime Database
    clearAllFirebaseData(cleanMainSite, cleanAdminUser, INITIAL_CONFIG, cleanLog).catch((err) => {
      console.warn('Firebase clear demo data error:', err);
    });
  };

  // Restore Demo Data if user wants sample back (Strictly Master Owner + Demo Sandbox only)
  const restoreDemoData = () => {
    assertPermission('demo-sandbox');
    resetAllData();
    addAuditLog(
      'DEMO_DATA_RESTORED',
      'SAMPLE-RESTORE',
      'Main Central Warehouse',
      'Restored sample demo infrastructure items, site branches, field teams, and transactions.'
    );
  };

  // Master Registrations (Create) with Bi-Directional Site <-> User Sync
  const addSite = (
    siteData: Omit<Site, 'id' | 'createdAt' | 'isDeleted' | 'deletedAt' | 'deletedBy'>,
    assignedUserIds?: string[]
  ): Site => {
    assertPermission('procurement-admin');
    const activeTenantId = currentTenantIdRef.current || currentTenantId;
    const nowIso = new Date().toISOString();
    const isMaster = activeTenantId === DEFAULT_TENANT.id || activeTenantId === 'tenant-apex-main';

    if (!isMaster && !siteData.isMainWarehouse) {
      const targetTenant = tenantsRef.current.find((t) => t.id === activeTenantId) || currentTenant;
      const quota = getTenantBranchQuotaSummary(targetTenant, sites, platformPricing);
      if (quota.activeBranchCount >= quota.maxAllowedBranches) {
        throw new Error(
          `BRANCH_QUOTA_REACHED: Your workspace has reached its limit of ${quota.maxAllowedBranches} Site Branches (${quota.includedBranches} included${quota.extraSiteSlots > 0 ? ` + ${quota.extraSiteSlots} extra` : ''}). Add extra site slots at $${quota.extraSiteMonthlyPrice.toFixed(2)}/month per additional site.`
        );
      }
    }

    // Validate optional Parent Regional Site Branch for Sub-Site creation
    let resolvedParentSiteId: string | undefined = undefined;
    let resolvedParentSiteName: string | undefined = undefined;
    if (!siteData.isMainWarehouse && siteData.parentSiteId && siteData.parentSiteId.trim() !== '') {
      const parentSite = sites.find((s) => !s.isDeleted && s.id === siteData.parentSiteId);
      if (!parentSite || !isRegionalSiteBranch(parentSite)) {
        throw new Error(
          'INVALID_PARENT_SITE: A Sub-Site Branch must belong to an active Regional Site Branch.'
        );
      }
      resolvedParentSiteId = parentSite.id;
      resolvedParentSiteName = parentSite.name;
    }

    const newSiteId = `site-${Date.now()}`;
    const cleanSupInput = (siteData.supervisorName || '').trim();
    const normSupName = cleanSupInput.toLowerCase();
    const matchedSup = users.find(
      (u) =>
        !u.isDeleted &&
        ((siteData.supervisorUserId && u.id === siteData.supervisorUserId) ||
          (!isPlaceholderSupervisorName(cleanSupInput) &&
            normSupName &&
            u.fullName.trim().toLowerCase() === normSupName))
    );

    let autoCreatedSupUser: User | undefined = undefined;
    if (!matchedSup && !isPlaceholderSupervisorName(cleanSupInput)) {
      const autoSupId = `usr-sup-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`;
      const autoUsername = generateUniqueUsernameFromName(cleanSupInput, users);
      autoCreatedSupUser = {
        id: autoSupId,
        username: autoUsername,
        fullName: cleanSupInput,
        siteId: newSiteId,
        siteIds: [newSiteId],
        role: 'Branch Admin',
        password: 'pass123',
        createdAt: nowIso,
        updatedAt: nowIso,
        isDeleted: false,
        tenantId: activeTenantId,
        needsProfileCompletion: true,
        autoRegisteredFromSite: true,
      };
    }

    const resolvedSupName = matchedSup
      ? matchedSup.fullName
      : autoCreatedSupUser
      ? autoCreatedSupUser.fullName
      : siteData.supervisorName;
    const resolvedSupId = matchedSup
      ? matchedSup.id
      : autoCreatedSupUser
      ? autoCreatedSupUser.id
      : '';

    const newSite: Site = {
      ...siteData,
      parentSiteId: resolvedParentSiteId,
      parentSiteName: resolvedParentSiteName,
      supervisorName: resolvedSupName,
      supervisorUserId: resolvedSupId,
      supervisorHistory: computeNextSiteSupervisorHistory({
        nextSupervisorName: resolvedSupName,
        nextSupervisorUserId: resolvedSupId,
        effectiveIso: nowIso,
        actorName: actorDisplayName,
      }),
      id: newSiteId,
      createdAt: nowIso,
      updatedAt: nowIso,
      isDeleted: false,
    };

    const nextSitesSnapshot = sanitizeTenantSites(activeTenantId, [...sites, newSite], tenantsRef.current);

    setSites((prev) => {
      const updated = sanitizeTenantSites(activeTenantId, [...prev, newSite], tenantsRef.current);
      saveTenantData(activeTenantId, 'sites', updated);
      if (isMaster) {
        writeSitesToFirebase(updated).catch(console.warn);
      }
      return updated;
    });

    // Bi-directional sync: add newSite.id to the selected/auto-created supervisor & any selected assigned users
    const targetUserIds = new Set<string>(assignedUserIds || []);
    if (matchedSup) {
      targetUserIds.add(matchedSup.id);
    }

    if (targetUserIds.size > 0 || autoCreatedSupUser) {
      const finalizedAutoSupUser: User | undefined = autoCreatedSupUser
        ? {
            ...autoCreatedSupUser,
            siteAssignmentHistory: computeNextUserSiteAssignmentHistory({
              nextIsAllSites: false,
              nextSpecificSiteIds: [newSite.id],
              nextSupervisedSiteIds: new Set([newSite.id]),
              nextUserRole: autoCreatedSupUser.role,
              allSites: nextSitesSnapshot,
              effectiveIso: nowIso,
              actorName: actorDisplayName,
            }),
          }
        : undefined;

      setUsers((prevUsers) => {
        let anyUserChanged = false;
        let updatedUsers = prevUsers.map((u) => {
          if (u.isDeleted || !targetUserIds.has(u.id)) return u;
          if (isUserAllSites(u)) {
            return u;
          }
          const existingIds = getUserAssignedSiteIds(u, nextSitesSnapshot);
          const nextIds = Array.from(new Set([...existingIds, newSite.id]));
          const nextSupIds = new Set<string>(
            nextSitesSnapshot
              .filter(
                (st) =>
                  !st.isDeleted &&
                  (st.supervisorUserId === u.id ||
                    (!st.supervisorUserId &&
                      (st.supervisorName || '').trim().toLowerCase() === u.fullName.trim().toLowerCase()))
              )
              .map((st) => st.id)
          );
          anyUserChanged = true;
          const syncedUser: User = {
            ...u,
            siteId: nextIds[0] || newSite.id,
            siteIds: nextIds,
            siteAssignmentHistory: computeNextUserSiteAssignmentHistory({
              prevUser: u,
              nextIsAllSites: false,
              nextSpecificSiteIds: nextIds,
              nextSupervisedSiteIds: nextSupIds,
              nextUserRole: u.role,
              allSites: nextSitesSnapshot,
              effectiveIso: nowIso,
              actorName: actorDisplayName,
            }),
            updatedAt: nowIso,
          };
          if (currentUser?.id === u.id) {
            setCurrentUser(syncedUser);
          }
          if (authUser?.id === u.id) {
            setAuthUser(syncedUser);
          }
          return syncedUser;
        });

        if (finalizedAutoSupUser && !updatedUsers.some((u) => u.id === finalizedAutoSupUser.id)) {
          updatedUsers = [...updatedUsers, finalizedAutoSupUser];
          anyUserChanged = true;
        }

        if (anyUserChanged) {
          saveTenantData(activeTenantId, 'users', updatedUsers);
          if (isMaster) {
            writeUsersToFirebase(updatedUsers).catch(console.warn);
          }
          return updatedUsers;
        }
        return prevUsers;
      });

      if (finalizedAutoSupUser) {
        hashPasswordForStorage(finalizedAutoSupUser.password).then((hashed) => {
          if (!hashed) return;
          setUsers((prev) => {
            const updated = prev.map((u) =>
              u.id === finalizedAutoSupUser.id
                ? { ...u, password: hashed, updatedAt: new Date().toISOString() }
                : u
            );
            saveTenantData(activeTenantId, 'users', updated);
            if (isMaster) {
              writeUsersToFirebase(updated).catch(console.warn);
            }
            return updated;
          });
        });

        addAuditLog(
          'MASTER_USER_CREATED',
          finalizedAutoSupUser.username,
          newSite.name,
          `Auto-registered custom supervisor "${finalizedAutoSupUser.fullName}" as Branch Admin (@${finalizedAutoSupUser.username}) for site: ${newSite.name}`
        );
      }
    }

    addAuditLog(
      'MASTER_SITE_CREATED',
      newSite.name,
      newSite.name,
      resolvedParentSiteName
        ? `New Sub-Site registered under ${resolvedParentSiteName}: ${newSite.name} (${newSite.location})`
        : `New site registered: ${newSite.name} (${newSite.location})`
    );
    return newSite;
  };

  const addUser = (userData: Omit<User, 'id' | 'createdAt' | 'isDeleted' | 'deletedAt' | 'deletedBy'>): User => {
    assertPermission('central-admin');
    const activeTenantId = currentTenantIdRef.current || currentTenantId;
    const nowIso = new Date().toISOString();
    const isMaster = activeTenantId === DEFAULT_TENANT.id || activeTenantId === 'tenant-apex-main';

    const wantsAllSites =
      userData.siteId === 'all' ||
      (Array.isArray(userData.siteIds) && userData.siteIds.includes('all')) ||
      isSuperAdmin(userData.role);

    const cleanSpecificIds = wantsAllSites
      ? []
      : Array.from(
          new Set(
            (Array.isArray(userData.siteIds) && userData.siteIds.length > 0
              ? userData.siteIds
              : [userData.siteId]
            ).filter((sid): sid is string => Boolean(sid && sid !== 'all' && sid !== 'unassigned'))
          )
        );

    const normalizedSiteId = wantsAllSites ? 'all' : (cleanSpecificIds[0] || 'unassigned');
    const normalizedSiteIds = wantsAllSites
      ? ['all']
      : cleanSpecificIds.length > 0
      ? cleanSpecificIds
      : ['unassigned'];

    const newUserId = `usr-${Date.now()}`;
    const autoSupervisedSiteIds = new Set<string>();
    if (cleanSpecificIds.length > 0) {
      sites.forEach((s) => {
        if (s.isDeleted || !cleanSpecificIds.includes(s.id)) return;
        const supLower = (s.supervisorName || '').trim().toLowerCase();
        const hasNoRegisteredSupervisor =
          !s.supervisorUserId &&
          (supLower === '' || supLower === 'unassigned' || supLower === 'assigned supervisor');
        if (hasNoRegisteredSupervisor) {
          autoSupervisedSiteIds.add(s.id);
        }
      });
    }

    const newUser: User = {
      ...userData,
      siteId: normalizedSiteId,
      siteIds: normalizedSiteIds,
      siteAssignmentHistory: computeNextUserSiteAssignmentHistory({
        nextIsAllSites: wantsAllSites,
        nextSpecificSiteIds: cleanSpecificIds,
        nextSupervisedSiteIds: autoSupervisedSiteIds,
        nextUserRole: userData.role,
        allSites: sites,
        effectiveIso: nowIso,
        actorName: actorDisplayName,
      }),
      id: newUserId,
      createdAt: nowIso,
      updatedAt: nowIso,
      isDeleted: false,
      tenantId: activeTenantId,
    };

    const needsHash = Boolean(newUser.password && !isHashedPassword(newUser.password));
    if (needsHash) {
      setUsers((prev) => [...prev, newUser]);
      hashPasswordForStorage(newUser.password).then((hashed) => {
        const finalNewUser: User = { ...newUser, password: hashed || newUser.password, updatedAt: new Date().toISOString() };
        setUsers((prev) => {
          const updated = prev.map((u) => (u.id === newUser.id ? finalNewUser : u));
          saveTenantData(activeTenantId, 'users', updated);
          if (isMaster) {
            writeUsersToFirebase(updated).catch(console.warn);
          }
          return updated;
        });
      });
    } else {
      setUsers((prev) => {
        const updated = [...prev, newUser];
        saveTenantData(activeTenantId, 'users', updated);
        if (isMaster) {
          writeUsersToFirebase(updated).catch(console.warn);
        }
        return updated;
      });
    }

    // Bi-directional sync: if assigned to site(s) that currently have placeholder/unassigned supervisor, link this user
    if (cleanSpecificIds.length > 0) {
      setSites((prevSites) => {
        let anySiteUpdated = false;
        const updatedSites = prevSites.map((s) => {
          if (s.isDeleted || !cleanSpecificIds.includes(s.id)) return s;
          const supLower = (s.supervisorName || '').trim().toLowerCase();
          const hasNoRegisteredSupervisor =
            !s.supervisorUserId &&
            (supLower === '' || supLower === 'unassigned' || supLower === 'assigned supervisor');
          if (hasNoRegisteredSupervisor) {
            anySiteUpdated = true;
            return {
              ...s,
              supervisorName: newUser.fullName,
              supervisorUserId: newUser.id,
              supervisorHistory: computeNextSiteSupervisorHistory({
                oldSite: s,
                nextSupervisorName: newUser.fullName,
                nextSupervisorUserId: newUser.id,
                effectiveIso: nowIso,
                actorName: actorDisplayName,
              }),
              updatedAt: nowIso,
            };
          }
          return s;
        });

        if (anySiteUpdated) {
          saveTenantData(activeTenantId, 'sites', updatedSites);
          if (isMaster) {
            writeSitesToFirebase(updatedSites).catch(console.warn);
          }
          return updatedSites;
        }
        return prevSites;
      });
    }

    const assignedLabel = wantsAllSites
      ? 'All Sites'
      : cleanSpecificIds
          .map((sid) => sites.find((s) => s.id === sid)?.name)
          .filter(Boolean)
          .join(', ') || 'Unassigned';
    addAuditLog('MASTER_USER_CREATED', newUser.username, assignedLabel, `New user created: ${newUser.fullName} [${newUser.role}]`);
    return newUser;
  };

  // Serialized Units Helpers, Auto-Generator & Duplicate Prevention
  const activeSerializedUnits = useMemo(
    () => serializedUnits.filter((u) => !u.isDeleted),
    [serializedUnits]
  );

  const persistSerializedUnits = useCallback((next: SerializedUnit[], tenantIdOverride?: string) => {
    const tid = tenantIdOverride || currentTenantIdRef.current || currentTenantId;
    saveTenantData(tid, 'serializedUnits', next);
  }, [currentTenantId]);

  const isSerialNumberDuplicate = useCallback(
    (serialNumber: string, excludeUnitId?: string): { isDuplicate: boolean; existingUnit?: SerializedUnit } => {
      const clean = (serialNumber || '').trim().toUpperCase();
      if (!clean) return { isDuplicate: false };
      const existing = activeSerializedUnits.find(
        (u) => u.id !== excludeUnitId && u.serialNumber.trim().toUpperCase() === clean
      );
      if (existing) {
        return { isDuplicate: true, existingUnit: existing };
      }
      const existingMse = mainStockEntries.find((e) => {
        if (e.serialNumber && e.serialNumber.trim().toUpperCase() === clean) return true;
        if (Array.isArray(e.serialNumbers) && e.serialNumbers.some((s) => (s || '').trim().toUpperCase() === clean)) {
          return true;
        }
        return false;
      });
      if (existingMse) {
        const it = items.find((i) => i.id === existingMse.itemId);
        return {
          isDuplicate: true,
          existingUnit: {
            id: existingMse.id,
            serialNumber: clean,
            itemId: existingMse.itemId,
            itemCode: it?.itemCode || 'ASSET',
            itemName: it?.itemName || 'Stock Item',
            category: it?.category || 'Machinery',
            grnRef: existingMse.referenceNo,
            receivedDate: existingMse.timestamp,
            currentLocationType: 'HQ',
            currentLocationId: 'MAIN',
            currentLocationName: 'Main Central Warehouse',
            status: 'Active',
            registeredBy: existingMse.receivedBy,
          },
        };
      }
      for (const foc of clientFreeIssues) {
        if (foc.isDeleted) continue;
        const matchedRow = (foc.items || []).find((r) => {
          if (r.serialNumber && r.serialNumber.trim().toUpperCase() === clean) return true;
          if (Array.isArray(r.serialNumbers) && r.serialNumbers.some((s) => (s || '').trim().toUpperCase() === clean)) {
            return true;
          }
          return false;
        });
        if (matchedRow) {
          const it = items.find((i) => i.id === matchedRow.itemId);
          return {
            isDuplicate: true,
            existingUnit: {
              id: `${foc.id}-${clean}`,
              serialNumber: clean,
              itemId: matchedRow.itemId,
              itemCode: it?.itemCode || 'ASSET',
              itemName: it?.itemName || 'FOC Asset',
              category: it?.category || 'Machinery',
              grnRef: foc.voucherNumber,
              receivedDate: foc.receivedDate,
              currentLocationType: 'HQ',
              currentLocationId: 'MAIN',
              currentLocationName: foc.storageLocation || 'Main Central Warehouse',
              status: 'Active',
              registeredBy: foc.receivedBy,
            },
          };
        }
      }
      return { isDuplicate: false };
    },
    [activeSerializedUnits, mainStockEntries, clientFreeIssues, items]
  );

  const generateNextAutoSerials = useCallback(
    (
      item: Pick<Item, 'itemCode' | 'itemName' | 'category'>,
      count: number,
      extraReservedSerials: string[] = []
    ): string[] => {
      const targetCount = Math.max(0, Math.round(Number(count) || 0));
      if (targetCount === 0) return [];

      const rawCode = (item.itemCode || '').replace(/[^A-Za-z0-9]/g, '').toUpperCase();
      const rawName = (item.itemName || '').replace(/[^A-Za-z]/g, '').toUpperCase();
      const rawCat = (item.category || '').replace(/[^A-Za-z]/g, '').toUpperCase();
      const alphaFromCode = rawCode.replace(/[0-9]/g, '');
      const prefixBase = (
        alphaFromCode.length >= 2
          ? alphaFromCode.slice(0, 4)
          : rawName.length >= 3
          ? rawName.slice(0, 3)
          : rawCat.slice(0, 3) || 'AST'
      ).toUpperCase();
      const year = new Date().getFullYear();
      const prefix = `${prefixBase}-${year}-`;

      const used = new Set<string>();
      activeSerializedUnits.forEach((u) => used.add(u.serialNumber.trim().toUpperCase()));
      mainStockEntries.forEach((e) => {
        if (e.serialNumber) used.add(e.serialNumber.trim().toUpperCase());
        (e.serialNumbers || []).forEach((s) => used.add((s || '').trim().toUpperCase()));
      });
      clientFreeIssues.forEach((foc) => {
        if (foc.isDeleted) return;
        (foc.items || []).forEach((r) => {
          if (r.serialNumber) used.add(r.serialNumber.trim().toUpperCase());
          (r.serialNumbers || []).forEach((s) => used.add((s || '').trim().toUpperCase()));
        });
      });
      extraReservedSerials.forEach((s) => {
        const clean = (s || '').trim().toUpperCase();
        if (clean) used.add(clean);
      });

      let maxSeq = 0;
      const escapedPrefix = prefix.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const seqRegex = new RegExp(`^${escapedPrefix}(\\d+)$`);
      used.forEach((sn) => {
        const m = sn.match(seqRegex);
        if (m) {
          const n = parseInt(m[1], 10);
          if (!Number.isNaN(n) && n > maxSeq) maxSeq = n;
        }
      });

      const generated: string[] = [];
      let cursor = maxSeq + 1;
      while (generated.length < targetCount) {
        const candidate = `${prefix}${String(cursor).padStart(3, '0')}`;
        cursor++;
        if (!used.has(candidate)) {
          used.add(candidate);
          generated.push(candidate);
        }
      }
      return generated;
    },
    [activeSerializedUnits, mainStockEntries, clientFreeIssues]
  );

  const getSerializedUnitsForItem = useCallback(
    (itemId: string): SerializedUnit[] =>
      activeSerializedUnits.filter((u) => u.itemId === itemId),
    [activeSerializedUnits]
  );

  const getSerializedUnitsAtLocation = useCallback(
    (
      itemId: string,
      locationType: SerializedUnitLocationType,
      locationId: string,
      options?: {
        includeInRepair?: boolean;
        includeNeedsRepair?: boolean;
        includeScrapped?: boolean;
        excludeInTransit?: boolean;
      }
    ): SerializedUnit[] => {
      const includeInRepair = Boolean(options?.includeInRepair);
      const includeNeedsRepair = Boolean(options?.includeNeedsRepair);
      const includeScrapped = Boolean(options?.includeScrapped);
      const excludeInTransit = options?.excludeInTransit !== false;

      return activeSerializedUnits.filter((u) => {
        if (u.itemId !== itemId) return false;

        if (locationType === 'HQ') {
          const isAtHq =
            u.currentLocationType === 'HQ' ||
            u.currentLocationId === 'MAIN' ||
            sites.some((s) => s.isMainWarehouse && s.id === u.currentLocationId);
          if (!isAtHq) return false;
        } else if (locationType === 'Team') {
          if (u.currentLocationType !== 'Team' || u.currentLocationId !== locationId) return false;
        } else {
          if (
            (u.currentLocationType !== 'Region' && u.currentLocationType !== 'Sub-Site') ||
            u.currentLocationId !== locationId
          ) {
            return false;
          }
        }

        if (excludeInTransit && u.inTransitRequestId) return false;

        if (u.status === 'Active') return true;
        if (includeNeedsRepair && u.status === 'Needs Repair') return true;
        if (
          includeInRepair &&
          (u.status === 'Pending Regional Approval' ||
            u.status === 'Approved - Ready to Release' ||
            u.status === 'Sent to Service / Repair' ||
            u.status === 'Repair Done & Ready to Release Back')
        ) {
          return true;
        }
        if (includeScrapped && u.status === 'Scrapped') return true;

        return false;
      });
    },
    [activeSerializedUnits, sites]
  );

  const validateExactSerialSelection = useCallback(
    (params: {
      itemId: string;
      requiredQty: number;
      selectedSerials?: string[];
      locationType: SerializedUnitLocationType;
      locationId: string;
      locationLabel: string;
      allowNeedsRepair?: boolean;
      allowScrapped?: boolean;
      batchAlreadySelected?: Set<string>;
    }): string[] => {
      const item = items.find((i) => i.id === params.itemId && !i.isDeleted);
      if (!isSerializedAssetItem(item)) return [];

      const qty = Math.round(Number(params.requiredQty) || 0);
      if (qty !== Number(params.requiredQty) || qty <= 0) {
        throw new Error(
          `Serialized item "${item?.itemName || params.itemId}" requires a whole-number quantity greater than 0.`
        );
      }

      const availableUnits = getSerializedUnitsAtLocation(
        params.itemId,
        params.locationType,
        params.locationId,
        {
          includeInRepair: false,
          includeNeedsRepair: Boolean(params.allowNeedsRepair),
          includeScrapped: Boolean(params.allowScrapped),
          excludeInTransit: true,
        }
      );

      const cleanSelected = Array.from(
        new Set(
          (params.selectedSerials || [])
            .map((s) => (s || '').trim().toUpperCase())
            .filter(Boolean)
        )
      );

      if (availableUnits.length < qty) {
        throw new Error(
          `Cannot proceed for serialized item "${item?.itemName || params.itemId}": Only ${availableUnits.length} eligible serialized unit(s) are available at ${params.locationLabel} (requested ${qty}). Receive serialized units via GRN/Inbound first or reduce quantity.`
        );
      }

      if (cleanSelected.length !== qty) {
        throw new Error(
          `Exact Serial Selection Required: Select or scan exactly ${qty} Serial Number(s) for "${item?.itemName || params.itemId}" at ${params.locationLabel} (selected ${cleanSelected.length}). Auto-picking is disabled.`
        );
      }

      const availableSet = new Set(availableUnits.map((u) => u.serialNumber.trim().toUpperCase()));
      for (const sn of cleanSelected) {
        if (!availableSet.has(sn)) {
          throw new Error(
            `Serial Number "${sn}" is not an available ${
              params.allowNeedsRepair
                ? 'Active / Needs Repair'
                : params.allowScrapped
                ? 'Active / Scrapped'
                : 'Active'
            } unit of "${item?.itemName || params.itemId}" at ${params.locationLabel} (it may be in transit, under repair, needs repair, or at another location).`
          );
        }
        if (params.batchAlreadySelected?.has(sn)) {
          throw new Error(`Serial Number "${sn}" was selected more than once in the same transaction.`);
        }
        params.batchAlreadySelected?.add(sn);
      }

      return cleanSelected;
    },
    [items, getSerializedUnitsAtLocation]
  );

  const registerSerializedUnit: StockContextType['registerSerializedUnit'] = (input) => {
    if (
      (input.locationType === 'Region' || input.locationType === 'Sub-Site') &&
      input.locationId &&
      input.locationId !== 'MAIN'
    ) {
      assertPermission('site-operation', input.locationId);
    } else {
      assertPermission('procurement-admin');
    }
    const cleanSerial = (input.serialNumber || '').trim().toUpperCase();
    if (!cleanSerial) {
      throw new Error('Serial Number / Asset ID is required.');
    }
    const item = items.find((i) => i.id === input.itemId && !i.isDeleted);
    if (!item) {
      throw new Error('Selected catalog item was not found.');
    }
    const dup = isSerialNumberDuplicate(cleanSerial);
    if (dup.isDuplicate) {
      throw new Error(
        `Serial Number / Asset ID "${cleanSerial}" is already registered${dup.existingUnit ? ` for "${dup.existingUnit.itemName}" (${dup.existingUnit.status})` : ''}.`
      );
    }

    const activeTenantId = currentTenantIdRef.current || currentTenantId;
    const nowIso = new Date().toISOString();
    const resolvedLocType: SerializedUnitLocationType = input.locationType || 'HQ';
    const resolvedLocId = input.locationId || 'MAIN';
    const resolvedLocName = input.locationName || 'Main Central Warehouse';
    const newUnit: SerializedUnit = {
      id: `ser-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
      serialNumber: cleanSerial,
      itemId: item.id,
      itemCode: item.itemCode,
      itemName: item.itemName,
      category: item.category,
      grnRef: input.grnRef?.trim() || undefined,
      poRef: input.poRef?.trim() || undefined,
      receivedDate: nowIso,
      currentLocationType: resolvedLocType,
      currentLocationId: resolvedLocId,
      currentLocationName: resolvedLocName,
      status: 'Active',
      unitCost: input.unitCost ?? item.unitPrice,
      notes: input.notes?.trim() || undefined,
      registeredBy: actorDisplayName,
      updatedAt: nowIso,
      isDeleted: false,
    };

    setSerializedUnits((prev) => {
      const next = [newUnit, ...prev];
      persistSerializedUnits(next, activeTenantId);
      return next;
    });

    if (input.logMainStockEntry) {
      const entryRef = input.grnRef?.trim() || `GRN-${item.itemCode}-${cleanSerial}`;
      const newEntry: MainStockEntry = {
        id: `mse-${Date.now()}-${Math.random().toString(36).substring(2, 8)}`,
        timestamp: nowIso,
        entryType: 'Manual Entry',
        referenceNo: entryRef,
        supplier: input.supplier?.trim() || 'Serialized Inbound Receipt',
        itemId: item.id,
        quantity: 1,
        serialNumber: cleanSerial,
        serialNumbers: [cleanSerial],
        unitCost: input.unitCost ?? item.unitPrice,
        notes: input.notes?.trim() || `Serialized GRN receipt [S/N: ${cleanSerial}]`,
        receivedBy: actorDisplayName,
      };
      setMainStockEntries((prev) => {
        const next = [newEntry, ...prev];
        saveTenantData(activeTenantId, 'mainStockEntries', next);
        if (isMasterWorkspaceActive()) {
          writeMainStockEntriesToFirebase(next).catch(() => {});
        }
        return next;
      });
    }

    addAuditLog(
      'SERIALIZED_GRN_RECEIPT',
      input.grnRef?.trim() || cleanSerial,
      resolvedLocName,
      `GRN Serialized Receipt: Registered 1 unit of "${item.itemName}" [Serial / Asset ID: ${cleanSerial}] (${item.category})`,
      item.itemCode,
      1
    );

    return newUnit;
  };

  // Item Catalog / Master Data Registration (NO Serial Number entry here — only generic item model + isSerialized flag)
  const addItem = (
    itemData: Omit<Item, 'id' | 'createdAt' | 'isDeleted' | 'deletedAt' | 'deletedBy'>,
    initialReceivedQty?: number
  ): Item => {
    assertPermission('procurement-admin');
    const activeTenantId = currentTenantIdRef.current || currentTenantId;
    const upperCode = (itemData.itemCode || '').trim().toUpperCase();
    const resolvedIsSerialized =
      itemData.isSerialized !== undefined
        ? Boolean(itemData.isSerialized)
        : defaultIsSerializedForCategory(itemData.category, itemData.itemType);

    const existingIndex = items.findIndex(
      (i) => !i.isDeleted && i.itemCode.toUpperCase() === upperCode
    );

    let savedItem: Item;

    if (existingIndex >= 0) {
      const prev = items[existingIndex];
      const finalBarcode =
        itemData.barcode?.trim().toUpperCase() ||
        prev.barcode ||
        generateUniqueBarcode(upperCode, config.barcodePrefix || 'APX-', items);
      savedItem = {
        ...prev,
        ...itemData,
        isSerialized: resolvedIsSerialized,
        itemCode: upperCode,
        barcode: finalBarcode,
        isDeleted: false,
        deletedAt: undefined,
      };
      setItems((prevItems) => {
        const next = [...prevItems];
        next[existingIndex] = savedItem;
        saveTenantData(activeTenantId, 'items', next);
        const isMaster = activeTenantId === DEFAULT_TENANT.id || activeTenantId === 'tenant-apex-main';
        if (isMaster) {
          writeItemsToFirebase(next).catch(console.warn);
        }
        return next;
      });
      addAuditLog(
        'MASTER_ITEM_CREATED',
        savedItem.itemCode,
        'Main Central Warehouse',
        `Master item updated: ${savedItem.itemCode} [Barcode: ${savedItem.barcode}] - ${savedItem.itemName} (${savedItem.unit})${resolvedIsSerialized ? ' [Serialized Tracking Enabled]' : ''}`,
        savedItem.itemCode
      );
    } else {
      const finalBarcode =
        itemData.barcode?.trim().toUpperCase() ||
        generateUniqueBarcode(upperCode, config.barcodePrefix || 'APX-', items);
      savedItem = {
        ...itemData,
        isSerialized: resolvedIsSerialized,
        itemCode: upperCode,
        barcode: finalBarcode,
        id: `item-${Date.now()}-${Math.random().toString(36).substr(2, 4)}`,
        createdAt: new Date().toISOString(),
        isDeleted: false,
      };
      setItems((prev) => {
        const updated = [...prev, savedItem];
        saveTenantData(activeTenantId, 'items', updated);
        const isMaster = activeTenantId === DEFAULT_TENANT.id || activeTenantId === 'tenant-apex-main';
        if (isMaster) {
          writeItemsToFirebase(updated).catch(console.warn);
        }
        return updated;
      });
      addAuditLog(
        'MASTER_ITEM_CREATED',
        savedItem.itemCode,
        'Main Central Warehouse',
        `Master item registered: ${savedItem.itemCode} [Barcode: ${savedItem.barcode}] - ${savedItem.itemName} (${savedItem.unit})${resolvedIsSerialized ? ' [Serialized Tracking Enabled]' : ''}`,
        savedItem.itemCode
      );
    }

    // Only allow initial opening stock directly from catalog registration for non-serialized consumables;
    // serialized items strictly receive physical units with Serial Numbers during GRN / Inbound Receiving.
    if (initialReceivedQty && initialReceivedQty > 0 && !resolvedIsSerialized) {
      const entryRef = `INIT-${savedItem.itemCode}`;
      const newEntry: MainStockEntry = {
        id: `mse-${Date.now()}-${Math.random().toString(36).substring(2, 8)}`,
        timestamp: new Date().toISOString(),
        entryType: 'Manual Entry',
        referenceNo: entryRef,
        supplier: 'Initial Master Inventory Setup',
        itemId: savedItem.id,
        quantity: initialReceivedQty,
        unitCost: savedItem.unitPrice,
        notes: 'Initial received stock during item registration',
        receivedBy: actorDisplayName,
      };
      setMainStockEntries((prev) => {
        const next = [newEntry, ...prev];
        saveTenantData(activeTenantId, 'mainStockEntries', next);
        const isMaster = activeTenantId === DEFAULT_TENANT.id || activeTenantId === 'tenant-apex-main';
        if (isMaster) {
          writeMainStockEntriesToFirebase(next).catch(console.warn);
        }
        return next;
      });
      addAuditLog(
        'MAIN_STOCK_RECEIPT',
        entryRef,
        'Main Central Warehouse',
        `Logged initial stock of ${initialReceivedQty} ${savedItem.unit} for item ${savedItem.itemCode}`,
        savedItem.itemCode,
        initialReceivedQty
      );
    }

    return savedItem;
  };

  const findItemByBarcode = (scannedCode: string): Item | undefined => {
    return matchItemByScannedCode(scannedCode, activeItems);
  };

  const autoGenerateMissingBarcodes = (): { updatedCount: number } => {
    assertPermission('procurement-admin');
    const activeTenantId = currentTenantIdRef.current || currentTenantId;
    let updatedCount = 0;
    const prefix = config.barcodePrefix || 'APX-';

    setItems((prevItems) => {
      const next = prevItems.map((item) => {
        if (!item.isDeleted && (!item.barcode || !item.barcode.trim())) {
          updatedCount++;
          return {
            ...item,
            barcode: generateUniqueBarcode(item.itemCode, prefix, prevItems),
          };
        }
        return item;
      });

      if (updatedCount > 0) {
        saveTenantData(activeTenantId, 'items', next);
        const isMaster = activeTenantId === DEFAULT_TENANT.id || activeTenantId === 'tenant-apex-main';
        if (isMaster) {
          writeItemsToFirebase(next).catch(console.warn);
        }
      }
      return next;
    });

    if (updatedCount > 0) {
      addAuditLog(
        'MASTER_ITEM_UPDATED',
        'BARCODE-SYNC',
        'Main Central Warehouse',
        `Auto-generated and synced barcodes to Firebase for ${updatedCount} catalog item(s).`
      );
    }

    return { updatedCount };
  };

  const getItemFlowLockStatus = useCallback(
    (itemId: string) => {
      const poHits = purchaseOrders.filter(
        (po) => !po.isDeleted && (po.items || []).some((li) => li.itemId === itemId)
      ).length;
      const mainStockHits = mainStockEntries.filter((e) => e.itemId === itemId).length;
      const focHits = clientFreeIssues.filter(
        (v) => !v.isDeleted && (v.items || []).some((li) => li.itemId === itemId)
      ).length;
      const transferHits = stockRequests.filter((req) =>
        (req.items || []).some((li) => li.itemId === itemId)
      ).length;
      const teamIssueHits = teamIssues.filter((iss) =>
        (iss.items || []).some((li) => li.itemId === itemId)
      ).length;
      const usageHits = projectUsages.filter(
        (pu) => !pu.isDeleted && (pu.items || []).some((li) => li.itemId === itemId)
      ).length;
      const teamReturnHits = teamReturns.filter(
        (ret) =>
          ret.itemId === itemId ||
          (ret.batchItems || []).some((bi) => bi.itemId === itemId)
      ).length;
      const branchReturnHits = branchReturns.filter(
        (ret) => !ret.isDeleted && ret.itemId === itemId
      ).length;
      const supplierReturnHits = supplierReturns.filter(
        (rtv) => !rtv.isDeleted && (rtv.items || []).some((li) => li.itemId === itemId)
      ).length;
      const damagedRestorationHits = damagedRestorations.filter(
        (dr) => !dr.isDeleted && dr.itemId === itemId
      ).length;
      const serializedUnitHits = activeSerializedUnits.filter(
        (su) => su.itemId === itemId
      ).length;
      const serviceRepairHits = serviceRepairs.filter(
        (sr) => !sr.isDeleted && sr.itemId === itemId
      ).length;

      const reasons: string[] = [];
      if (poHits > 0) reasons.push(`${poHits} Purchase Order(s)`);
      if (mainStockHits > 0) reasons.push(`${mainStockHits} Main Stock Entry(s)`);
      if (serializedUnitHits > 0) reasons.push(`${serializedUnitHits} Serialized Unit(s)`);
      if (serviceRepairHits > 0) reasons.push(`${serviceRepairHits} Service/Repair Record(s)`);
      if (focHits > 0) reasons.push(`${focHits} Client FOC Voucher(s)`);
      if (transferHits > 0) reasons.push(`${transferHits} Site Transfer/Request(s)`);
      if (teamIssueHits > 0) reasons.push(`${teamIssueHits} Team Issue(s)`);
      if (usageHits > 0) reasons.push(`${usageHits} Material Usage Voucher(s)`);
      if (teamReturnHits > 0) reasons.push(`${teamReturnHits} Team Return(s)`);
      if (branchReturnHits > 0) reasons.push(`${branchReturnHits} Branch Return(s)`);
      if (supplierReturnHits > 0) reasons.push(`${supplierReturnHits} Supplier Return(s)`);
      if (damagedRestorationHits > 0) reasons.push(`${damagedRestorationHits} Damaged Restoration(s)`);

      return {
        isLocked: reasons.length > 0,
        poHits,
        mainStockHits,
        focHits,
        transferHits,
        teamIssueHits,
        usageHits,
        returnsCount: teamReturnHits + branchReturnHits + supplierReturnHits,
        reasons,
        summaryText: reasons.join(', '),
      };
    },
    [
      purchaseOrders,
      mainStockEntries,
      activeSerializedUnits,
      serviceRepairs,
      clientFreeIssues,
      stockRequests,
      teamIssues,
      projectUsages,
      teamReturns,
      branchReturns,
      supplierReturns,
      damagedRestorations,
    ]
  );

  const bulkImportItems = (
    rows: ExcelItemRow[],
    mode: 'sync' | 'append' | 'replace'
  ): ImportResult => {
    assertPermission('procurement-admin');
    let added = 0;
    let updated = 0;
    let skipped = 0;
    const errors: string[] = [];
    const now = new Date().toISOString();
    const activeTenantId = currentTenantIdRef.current || currentTenantId;

    if (!rows || rows.length === 0) {
      return { added: 0, updated: 0, skipped: 0, total: 0, errors: ['No item rows provided for import.'] };
    }

    setItems((prevItems) => {
      let currentItems = [...prevItems];

      if (mode === 'replace') {
        // Soft delete unlocked active items only (protect items with PO, stock, or issue flow)
        currentItems = currentItems.map((i) => {
          if (i.isDeleted || getItemFlowLockStatus(i.id).isLocked) return i;
          return {
            ...i,
            isDeleted: true,
            deletedAt: now,
            deletedBy: actorDisplayName,
          };
        });
      }

      rows.forEach((row, idx) => {
        const code = (row.itemCode || '').trim().toUpperCase();
        const name = (row.itemName || '').trim();

        if (!code || !name) {
          errors.push(`Row ${idx + 1}: Missing item code or name.`);
          skipped++;
          return;
        }

        const existingIndex = currentItems.findIndex(
          (i) => i.itemCode.toUpperCase() === code
        );

        const resolvedItemType: 'Material' | 'Machinery' =
          row.itemType === 'Machinery' || row.itemType === 'Material'
            ? row.itemType
            : code.startsWith('MCH-')
            ? 'Machinery'
            : 'Material';

        if (existingIndex >= 0) {
          if (mode === 'append') {
            skipped++;
          } else {
            // Overwrite / Sync (lock Item Name if flow has already started)
            const prev = currentItems[existingIndex];
            const isFlowLocked = getItemFlowLockStatus(prev.id).isLocked;
            if (isFlowLocked && name !== prev.itemName.trim()) {
              errors.push(
                `Row ${idx + 1}: Kept existing Item Name "${prev.itemName}" for ${code} because stock/transaction flow has started.`
              );
            }
            const preservedName = isFlowLocked ? prev.itemName : name;
            const nextCategory = row.category?.trim() || prev.category;
            const nextItemType = row.itemType || prev.itemType || resolvedItemType;
            const nextIsSerialized =
              row.isSerialized !== undefined
                ? row.isSerialized
                : prev.isSerialized !== undefined
                ? prev.isSerialized
                : defaultIsSerializedForCategory(nextCategory, nextItemType);

            currentItems[existingIndex] = {
              ...prev,
              barcode:
                row.barcode?.trim().toUpperCase() ||
                prev.barcode ||
                generateUniqueBarcode(code, config.barcodePrefix || 'APX-', currentItems),
              clientItemCode:
                row.clientItemCode !== undefined
                  ? row.clientItemCode.trim() || undefined
                  : prev.clientItemCode,
              itemName: preservedName,
              category: nextCategory,
              itemType: nextItemType,
              isSerialized: nextIsSerialized,
              unit: row.unit?.trim() || prev.unit,
              unitPrice: row.unitPrice !== undefined ? row.unitPrice : prev.unitPrice,
              lowStockThreshold:
                row.lowStockThreshold !== undefined
                  ? row.lowStockThreshold
                  : prev.lowStockThreshold,
              description: row.description?.trim() || prev.description || preservedName,
              isDeleted: false,
              deletedAt: undefined,
              deletedBy: undefined,
            };
            updated++;
          }
        } else {
          // Add new item (Material or Machinery)
          const newCategory =
            row.category?.trim() ||
            (resolvedItemType === 'Machinery' ? 'Machinery' : 'Electrical & Power');
          const newIsSerialized =
            row.isSerialized !== undefined
              ? row.isSerialized
              : defaultIsSerializedForCategory(newCategory, resolvedItemType);

          const newItem: Item = {
            id: `item-${Date.now()}-${Math.floor(Math.random() * 100000)}`,
            itemCode: code,
            barcode:
              row.barcode?.trim().toUpperCase() ||
              generateUniqueBarcode(code, config.barcodePrefix || 'APX-', currentItems),
            ...(row.clientItemCode?.trim() ? { clientItemCode: row.clientItemCode.trim() } : {}),
            itemName: name,
            category: newCategory,
            itemType: resolvedItemType,
            isSerialized: newIsSerialized,
            unit: row.unit?.trim() || (resolvedItemType === 'Machinery' ? 'Nos' : 'Pcs'),
            unitPrice: row.unitPrice ?? 0,
            lowStockThreshold: row.lowStockThreshold ?? config.defaultLowStockThreshold,
            description: row.description?.trim() || name,
            createdAt: now,
            isDeleted: false,
          };
          currentItems.push(newItem);
          added++;
        }
      });

      saveTenantData(activeTenantId, 'items', currentItems);
      saveToStorage('items', currentItems);
      const isMaster = activeTenantId === DEFAULT_TENANT.id || activeTenantId === 'tenant-apex-main';
      if (isMaster) {
        writeItemsToFirebase(currentItems).catch((err) => console.warn('Failed direct Firebase items write:', err));
      }
      return currentItems;
    });

    addAuditLog(
      'ITEMS_IMPORTED_EXCEL',
      `CSV-IMP-${Date.now().toString().slice(-4)}`,
      'Main Central Warehouse',
      `Imported items & machinery via CSV/Excel [${mode.toUpperCase()}]: ${added} added, ${updated} updated, ${skipped} skipped out of ${rows.length} records.`
    );

    return {
      added,
      updated,
      skipped,
      total: rows.length,
      errors,
    };
  };

  const addTeam = (teamData: Omit<Team, 'id' | 'createdAt' | 'isDeleted' | 'deletedAt' | 'deletedBy'>): Team => {
    if (!isSuperAdmin(currentUser?.role) && currentUser?.username !== 'admin') {
      throw new Error('ADMIN_ONLY: Only Main Admin (Super Admin Central) can register new field teams.');
    }
    const activeTenantId = currentTenantIdRef.current || currentTenantId;
    const nowIso = new Date().toISOString();
    const initialSiteName = sites.find((s) => s.id === teamData.assignedSiteId)?.name || 'Unassigned';
    const cleanBaseName = extractBaseTeamName(teamData.teamName, teamData.baseTeamName);
    const officerRole = currentUser?.role || 'Super Admin Central';
    const initialHistoryRecord: TeamSiteAssignmentHistoryRecord = {
      id: `tsh-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
      siteId: teamData.assignedSiteId,
      siteName: initialSiteName,
      assignmentType: teamData.assignmentStatus || 'Permanent',
      status: 'Active',
      pendingStockUnitsAtTransfer: 0,
      stockCleared: true,
      assignedAt: nowIso,
      assignedBy: actorDisplayName,
      assignedByRole: officerRole,
      assignedByUsername: currentUser?.username,
      assignedBySiteName: initialSiteName,
      responsibilityStatement: `Initial team registration authorized by ${actorDisplayName} (${officerRole})`,
      notes: `Initial team registration at ${initialSiteName}`,
    };

    const assignedSection = teamData.projectTypeId
      ? projectTypes.find((pt) => pt.id === teamData.projectTypeId)
      : undefined;
    const resolvedProjectTypeName = teamData.projectTypeName || assignedSection?.name;

    const newTeam: Team = {
      ...teamData,
      ...(teamData.projectTypeId ? { projectTypeId: teamData.projectTypeId } : {}),
      ...(resolvedProjectTypeName ? { projectTypeName: resolvedProjectTypeName } : {}),
      baseTeamName: cleanBaseName,
      initialSiteId: teamData.initialSiteId || teamData.assignedSiteId,
      initialSiteName: teamData.initialSiteName || initialSiteName,
      assignmentStatus: teamData.assignmentStatus || 'Permanent',
      siteAssignmentHistory:
        teamData.siteAssignmentHistory && teamData.siteAssignmentHistory.length > 0
          ? teamData.siteAssignmentHistory
          : [initialHistoryRecord],
      id: `team-${Date.now()}`,
      createdAt: nowIso,
      isDeleted: false,
    };
    setTeams((prev) => {
      const updated = [...prev, newTeam];
      saveTenantData(activeTenantId, 'teams', updated);
      const isMaster = activeTenantId === DEFAULT_TENANT.id || activeTenantId === 'tenant-apex-main';
      if (isMaster) {
        writeTeamsToFirebase(updated).catch(console.warn);
      }
      return updated;
    });
    addAuditLog(
      'MASTER_TEAM_CREATED',
      newTeam.teamName,
      initialSiteName,
      `Field team registered: ${newTeam.teamName} (Lead: ${newTeam.teamLeaderName}, Crew: ${newTeam.crewSize}${resolvedProjectTypeName ? `, Section: ${resolvedProjectTypeName}` : ''})`
    );
    return newTeam;
  };

  const resolveProjectEffectiveSiteId = (p?: Partial<Project>): string => {
    if (!p) return '';
    if (p.siteId === 'ALL_AREAS' || (p.siteName && p.siteName.trim().toUpperCase() === 'ALL AREAS')) {
      return 'ALL_AREAS';
    }
    if (p.siteId) return p.siteId;
    if (p.parentProjectId) {
      const parent = projects.find((mp) => mp.id === p.parentProjectId);
      if (parent?.siteId === 'ALL_AREAS' || (parent?.siteName && parent.siteName.trim().toUpperCase() === 'ALL AREAS')) {
        return 'ALL_AREAS';
      }
      if (parent?.siteId) return parent.siteId;
    }
    if (p.siteName) {
      const byName = sites.find(
        (s) => !s.isDeleted && !s.isMainWarehouse && s.name.trim().toLowerCase() === p.siteName!.trim().toLowerCase()
      );
      if (byName) return byName.id;
    }
    if (p.district) {
      if (p.district.trim().toUpperCase() === 'ALL AREAS') return 'ALL_AREAS';
      const dLow = p.district.trim().toLowerCase();
      const byDist = sites.find(
        (s) =>
          !s.isDeleted &&
          !s.isMainWarehouse &&
          (s.name.trim().toLowerCase().includes(dLow) ||
            dLow.includes(s.name.trim().toLowerCase()) ||
            (s.location && s.location.trim().toLowerCase().includes(dLow)))
      );
      if (byDist) return byDist.id;
    }
    return '';
  };

  const addProject = (
    projectData: Omit<Project, 'id' | 'createdAt' | 'isDeleted' | 'deletedAt' | 'deletedBy'>
  ): Project => {
    assertPermission('write');
    const isAllSitesProjectAdmin =
      isCentralOrAllSiteAdmin(currentUser?.role) ||
      currentUser?.username === 'admin' ||
      isUserAllSites(currentUser);

    const parentProj = projectData.parentProjectId
      ? projects.find((p) => p.id === projectData.parentProjectId)
      : undefined;
    const effectiveStage = projectData.approvalStage || parentProj?.approvalStage;
    const effectiveRef = (projectData.referenceNo || parentProj?.referenceNo || '').trim();

    if (!effectiveStage || !PROJECT_APPROVAL_STAGES.includes(effectiveStage)) {
      throw new Error(
        'APPROVED_PROJECT_ONLY: Only projects in "Approved", "Passed", or "Ready to Implement" stage can be registered.'
      );
    }
    if (!effectiveRef || effectiveRef.length < 2) {
      throw new Error(
        'REFERENCE_REQUIRED: An official Reference / Approval No is mandatory to register an approved project.'
      );
    }

    const resolvedSiteId = resolveProjectEffectiveSiteId(projectData);
    if (!isAllSitesProjectAdmin) {
      if (!resolvedSiteId || resolvedSiteId === 'ALL_AREAS') {
        throw new Error(
          'BRANCH_SCOPE_RESTRICTED: Branch users can only register approved projects for their own assigned Site Branch (ALL AREAS is restricted to Central / All-Site Admins).'
        );
      }
      assertPermission('site-operation', resolvedSiteId);
    }

    const matchedBranchSite =
      resolvedSiteId && resolvedSiteId !== 'ALL_AREAS'
        ? sites.find((s) => s.id === resolvedSiteId)
        : undefined;

    const activeTenantId = currentTenantIdRef.current || currentTenantId;
    const pId = (projectData.projectId || '').trim().toUpperCase();
    const nowIso = new Date().toISOString();
    const newProject: Project = {
      ...projectData,
      projectId: pId,
      siteId: projectData.siteId || (resolvedSiteId || undefined),
      siteName: projectData.siteName || matchedBranchSite?.name,
      approvalStage: effectiveStage,
      referenceNo: effectiveRef,
      approvalConfirmed: true,
      reconciliationStage: projectData.reconciliationStage || undefined,
      ...(projectData.reconciliationStage
        ? { stageUpdatedAt: projectData.stageUpdatedAt || nowIso }
        : {}),
      id: `proj-${Date.now()}-${Math.random().toString(36).substr(2, 4)}`,
      createdAt: nowIso,
      isDeleted: false,
    };
    setProjects((prev) => {
      const updated = [...prev, newProject];
      saveTenantData(activeTenantId, 'projects', updated);
      const isMaster = activeTenantId === DEFAULT_TENANT.id || activeTenantId === 'tenant-apex-main';
      if (isMaster) {
        writeProjectsToFirebase(updated).catch(console.warn);
      }
      return updated;
    });
    addAuditLog(
      'PROJECT_CREATED',
      newProject.projectId,
      matchedBranchSite?.name || 'Project Office',
      `Registered approved project: ${newProject.projectId} - ${newProject.projectName} [Stage: ${effectiveStage}, Ref: ${effectiveRef}] (${newProject.district})`
    );
    return newProject;
  };

  const bulkImportProjects = (
    rows: Array<Omit<Project, 'id' | 'createdAt' | 'isDeleted' | 'deletedAt' | 'deletedBy'>>
  ): { added: number; updated: number } => {
    assertPermission('write');
    const isAllSitesProjectAdmin =
      isCentralOrAllSiteAdmin(currentUser?.role) ||
      currentUser?.username === 'admin' ||
      isUserAllSites(currentUser);

    let added = 0;
    let updated = 0;
    const activeTenantId = currentTenantIdRef.current || currentTenantId;
    const isMaster = activeTenantId === DEFAULT_TENANT.id || activeTenantId === 'tenant-apex-main';
    setProjects((prev) => {
      const copy = [...prev];
      rows.forEach((r) => {
        const pId = (r.projectId || '').trim().toUpperCase();
        if (!pId) return;
        const cleanRef = (r.referenceNo || '').trim();
        if (!r.approvalStage || !PROJECT_APPROVAL_STAGES.includes(r.approvalStage) || cleanRef.length < 2) {
          return;
        }
        const rowSiteId = resolveProjectEffectiveSiteId(r);
        if (!isAllSitesProjectAdmin) {
          if (!rowSiteId || rowSiteId === 'ALL_AREAS' || !userHasSiteAccess(currentUser, rowSiteId, sites)) {
            return;
          }
        }
        const idx = copy.findIndex((p) => !p.isDeleted && p.projectId.toUpperCase() === pId);
        if (idx >= 0) {
          if (!isAllSitesProjectAdmin) {
            const existingSiteId = resolveProjectEffectiveSiteId(copy[idx]);
            if (
              !existingSiteId ||
              existingSiteId === 'ALL_AREAS' ||
              !userHasSiteAccess(currentUser, existingSiteId, sites)
            ) {
              return;
            }
          }
          copy[idx] = { ...copy[idx], ...r, projectId: pId };
          updated++;
        } else {
          copy.push({
            ...r,
            projectId: pId,
            id: `proj-${Date.now()}-${Math.random().toString(36).substr(2, 4)}`,
            createdAt: new Date().toISOString(),
            isDeleted: false,
          });
          added++;
        }
      });
      saveTenantData(activeTenantId, 'projects', copy);
      if (isMaster) {
        writeProjectsToFirebase(copy).catch((err) => console.warn('Failed direct Firebase projects write:', err));
      }
      return copy;
    });
    addAuditLog('PROJECT_CREATED', 'BULK-IMPORT', 'Project Office', `Imported projects from CSV/Excel: ${added} added, ${updated} updated.`);
    return { added, updated };
  };

  // Master Updates (CRUD - Edit)
  const updateItem = (id: string, updates: Partial<Item>) => {
    assertPermission('procurement-admin');
    const itm = items.find((i) => i.id === id);
    const flowLock = getItemFlowLockStatus(id);
    if (
      flowLock.isLocked &&
      itm &&
      updates.itemName !== undefined &&
      updates.itemName.trim() !== itm.itemName.trim()
    ) {
      throw new Error(
        `ITEM_NAME_LOCKED: Cannot change Item Name for "${itm.itemCode} - ${itm.itemName}" because stock/transaction flow has already started (${flowLock.summaryText}).`
      );
    }

    // Lock isSerialized flag once any stock balance, serialized unit, or transaction history exists (Audit C13)
    const hasSerializedUnits = serializedUnits.some((u) => !u.isDeleted && u.itemId === id);
    const hasNonZeroStock =
      getMainWarehouseStock(id).availableBalance > 0 ||
      sites.some((s) => !s.isDeleted && !s.isMainWarehouse && getSiteItemStock(s.id, id).availableBalance > 0);
    const isSerializationLocked = flowLock.isLocked || hasSerializedUnits || hasNonZeroStock;

    if (
      itm &&
      updates.isSerialized !== undefined &&
      Boolean(updates.isSerialized) !== isSerializedAssetItem(itm) &&
      isSerializationLocked
    ) {
      throw new Error(
        `SERIALIZATION_LOCKED: Cannot change Serialized Asset Tracking for "${itm.itemCode} - ${itm.itemName}" because stock, serialized units, or transaction history already exists (${flowLock.summaryText || 'Active Stock Balance'}).`
      );
    }

    const safeUpdates: Partial<Item> =
      itm
        ? {
            ...updates,
            ...(flowLock.isLocked ? { itemName: itm.itemName } : {}),
            ...(isSerializationLocked ? { isSerialized: itm.isSerialized } : {}),
          }
        : updates;

    const activeTenantId = currentTenantIdRef.current || currentTenantId;
    const nowIso = new Date().toISOString();
    setItems((prev) => {
      const updated = prev.map((i) => (i.id === id ? { ...i, ...safeUpdates, updatedAt: nowIso } : i));
      saveTenantData(activeTenantId, 'items', updated);
      const isMaster = activeTenantId === DEFAULT_TENANT.id || activeTenantId === 'tenant-apex-main';
      if (isMaster) {
        writeItemsToFirebase(updated).catch(console.warn);
      }
      return updated;
    });
    if ('imageUrl' in safeUpdates && itm?.imageUrl && itm.imageUrl !== safeUpdates.imageUrl) {
      const remainingRefs = new Set<string>(
        items
          .filter((i) => i.id !== id)
          .map((i) => i.imageUrl)
          .filter((u): u is string => Boolean(u))
      );
      cleanupUnusedR2Urls([itm.imageUrl], remainingRefs, activeTenantId);
    }
    addAuditLog(
      'MASTER_ITEM_UPDATED',
      safeUpdates.itemCode || itm?.itemCode || id,
      'Main Central Warehouse',
      `Updated item details for ${safeUpdates.itemCode || itm?.itemCode}: ${safeUpdates.itemName || itm?.itemName}`,
      safeUpdates.itemCode || itm?.itemCode
    );
  };

  const getSiteStockLockStatus = useCallback(
    (siteId: string) => {
      const targetSite = sites.find((s) => s.id === siteId);
      const targetNameLower = (targetSite?.name || '').trim().toLowerCase();

      const transferHits = stockRequests.filter(
        (req) =>
          (req.siteId === siteId || req.sourceSiteId === siteId) &&
          (req.status === 'Approved / In-Transit' || req.status === 'Accepted') &&
          req.items.some((r) => Number(r.receivedQty ?? r.approvedQty ?? r.requestedQty ?? 0) > 0)
      );

      const totalUnitsTransferred = transferHits.reduce((sum, req) => {
        if (req.siteId !== siteId) return sum;
        return (
          sum +
          req.items.reduce(
            (s, r) => s + Number(r.receivedQty ?? r.approvedQty ?? r.requestedQty ?? 0),
            0
          )
        );
      }, 0);

      const focHits = clientFreeIssues.filter((v) => {
        if (v.isDeleted) return false;
        const hasPositiveItems = (v.items || []).some((it) => Number(it.quantity || 0) > 0);
        if (!hasPositiveItems) return false;
        if (v.assignedSiteId === siteId) return true;
        if (targetNameLower && v.storageLocation?.trim().toLowerCase() === targetNameLower) return true;
        if (!v.assignedSiteId) {
          const linkedProj = projects.find(
            (p) => !p.isDeleted && (p.id === v.projectId || p.id === v.parentProjectId)
          );
          if (linkedProj?.siteId === siteId) return true;
        }
        return false;
      });

      const totalFocUnits = focHits.reduce(
        (sum, v) => sum + (v.items || []).reduce((s, it) => s + Number(it.quantity || 0), 0),
        0
      );

      const teamIssueHits = teamIssues.filter(
        (iss) => iss.siteId === siteId && (iss.items || []).some((r) => Number(r.quantity || 0) > 0)
      );
      const usageHits = projectUsages.filter((pu) => !pu.isDeleted && pu.siteId === siteId);
      const teamReturnHits = teamReturns.filter((ret) => ret.siteId === siteId);
      const branchReturnHits = branchReturns.filter(
        (br) => !br.isDeleted && (br.fromSiteId === siteId || br.siteId === siteId || br.toSiteId === siteId)
      );
      const supplierReturnHits = supplierReturns.filter((sr) => !sr.isDeleted && sr.siteId === siteId);

      const returnsCount = teamReturnHits.length + branchReturnHits.length + supplierReturnHits.length;
      const isLocked =
        transferHits.length > 0 ||
        focHits.length > 0 ||
        teamIssueHits.length > 0 ||
        usageHits.length > 0 ||
        returnsCount > 0;

      const summaryParts: string[] = [];
      if (transferHits.length > 0) {
        summaryParts.push(
          `${transferHits.length} Stock Dispatch${transferHits.length === 1 ? '' : 'es'}`
        );
      }
      if (focHits.length > 0) {
        summaryParts.push(`${focHits.length} Client FOC Record${focHits.length === 1 ? '' : 's'}`);
      }
      if (teamIssueHits.length > 0) {
        summaryParts.push(`${teamIssueHits.length} Team Issue${teamIssueHits.length === 1 ? '' : 's'}`);
      }
      if (usageHits.length > 0) {
        summaryParts.push(`${usageHits.length} Usage Log${usageHits.length === 1 ? '' : 's'}`);
      }
      if (returnsCount > 0) {
        summaryParts.push(`${returnsCount} Return${returnsCount === 1 ? '' : 's'}`);
      }

      return {
        isLocked,
        transfersCount: transferHits.length,
        focEntriesCount: focHits.length,
        teamIssuesCount: teamIssueHits.length,
        usagesCount: usageHits.length,
        returnsCount,
        totalUnitsReceived: totalUnitsTransferred + totalFocUnits,
        summaryText: summaryParts.join(' · ') || 'Stock / FOC activity recorded',
      };
    },
    [sites, stockRequests, clientFreeIssues, projects, teamIssues, projectUsages, teamReturns, branchReturns, supplierReturns]
  );

  const getSiteDeletionLockStatus = useCallback(
    (siteId: string) => {
      const targetSite = sites.find((s) => s.id === siteId);
      const isMainWarehouse = Boolean(targetSite?.isMainWarehouse);
      const targetNameLower = (targetSite?.name || '').trim().toLowerCase();

      const childSubSitesCount = sites.filter(
        (s) => !s.isDeleted && s.parentSiteId === siteId
      ).length;

      const projectsCount = projects.filter(
        (p) => !p.isDeleted && p.siteId === siteId
      ).length;

      const transfersCount = stockRequests.filter(
        (req) =>
          (req.siteId === siteId || req.sourceSiteId === siteId) &&
          req.status !== 'Rejected'
      ).length;

      const focEntriesCount = clientFreeIssues.filter((v) => {
        if (v.isDeleted) return false;
        if (v.assignedSiteId === siteId) return true;
        if (targetNameLower && v.storageLocation?.trim().toLowerCase() === targetNameLower) return true;
        if (!v.assignedSiteId) {
          const linkedProj = projects.find(
            (p) => !p.isDeleted && (p.id === v.projectId || p.id === v.parentProjectId)
          );
          if (linkedProj?.siteId === siteId) return true;
        }
        return false;
      }).length;

      const teamIssuesCount = teamIssues.filter((iss) => iss.siteId === siteId).length;
      const usagesCount = projectUsages.filter((pu) => !pu.isDeleted && pu.siteId === siteId).length;
      const crossProjectRequestsCount = crossProjectRequests.filter(
        (req) => req.siteId === siteId
      ).length;

      const returnsCount =
        teamReturns.filter((ret) => ret.siteId === siteId).length +
        branchReturns.filter(
          (br) =>
            !br.isDeleted &&
            (br.fromSiteId === siteId || br.siteId === siteId || br.toSiteId === siteId)
        ).length +
        supplierReturns.filter((sr) => !sr.isDeleted && sr.siteId === siteId).length;

      const teamsCount = teams.filter(
        (t) =>
          !t.isDeleted &&
          (t.assignedSiteId === siteId ||
            t.initialSiteId === siteId ||
            t.pendingClearanceSiteId === siteId)
      ).length;

      const serializedUnitsCount = serializedUnits.filter(
        (u) =>
          !u.isDeleted &&
          (u.currentLocationId === siteId || u.inTransitToLocationId === siteId)
      ).length;

      const serviceRepairsCount = serviceRepairs.filter(
        (sr) =>
          !sr.isDeleted &&
          (sr.originLocationId === siteId ||
            sr.parentRegionId === siteId ||
            sr.designatedReturnLocationId === siteId ||
            sr.receivedLocationId === siteId)
      ).length;

      const reasons: string[] = [];
      if (isMainWarehouse) reasons.push('Central HQ Warehouse');
      if (childSubSitesCount > 0) {
        reasons.push(`${childSubSitesCount} Linked Sub-Site${childSubSitesCount === 1 ? '' : 's'}`);
      }
      if (projectsCount > 0) {
        reasons.push(`${projectsCount} Registered Project${projectsCount === 1 ? '' : 's'}`);
      }
      if (transfersCount > 0) {
        reasons.push(`${transfersCount} Stock Dispatch/Request${transfersCount === 1 ? '' : 's'}`);
      }
      if (focEntriesCount > 0) {
        reasons.push(`${focEntriesCount} Client FOC Record${focEntriesCount === 1 ? '' : 's'}`);
      }
      if (teamIssuesCount > 0) {
        reasons.push(`${teamIssuesCount} Material Issue${teamIssuesCount === 1 ? '' : 's'}`);
      }
      if (usagesCount > 0) {
        reasons.push(`${usagesCount} Project Usage Log${usagesCount === 1 ? '' : 's'}`);
      }
      if (returnsCount > 0) {
        reasons.push(`${returnsCount} Stock Return${returnsCount === 1 ? '' : 's'}`);
      }
      if (teamsCount > 0) {
        reasons.push(`${teamsCount} Assigned Field Team${teamsCount === 1 ? '' : 's'}`);
      }
      if (serializedUnitsCount > 0) {
        reasons.push(`${serializedUnitsCount} Tracked Asset${serializedUnitsCount === 1 ? '' : 's'}`);
      }
      if (serviceRepairsCount > 0) {
        reasons.push(`${serviceRepairsCount} Service/Repair Record${serviceRepairsCount === 1 ? '' : 's'}`);
      }
      if (crossProjectRequestsCount > 0) {
        reasons.push(
          `${crossProjectRequestsCount} Override Request${crossProjectRequestsCount === 1 ? '' : 's'}`
        );
      }

      const isLocked = reasons.length > 0;

      return {
        isLocked,
        isMainWarehouse,
        childSubSitesCount,
        projectsCount,
        transfersCount,
        focEntriesCount,
        teamIssuesCount,
        usagesCount,
        returnsCount,
        teamsCount,
        serializedUnitsCount,
        serviceRepairsCount,
        crossProjectRequestsCount,
        reasons,
        summaryText: reasons.join(' · ') || 'No recorded activity',
      };
    },
    [
      sites,
      projects,
      stockRequests,
      clientFreeIssues,
      teamIssues,
      projectUsages,
      crossProjectRequests,
      teamReturns,
      branchReturns,
      supplierReturns,
      teams,
      serializedUnits,
      serviceRepairs,
    ]
  );

  const updateSite = (
    id: string,
    updates: Partial<Site>,
    assignedUserIds?: string[],
    effectiveDateIso?: string
  ) => {
    assertPermission('procurement-admin');
    const activeTenantId = currentTenantIdRef.current || currentTenantId;
    const nowIso = new Date().toISOString();
    const effectiveIso = effectiveDateIso || nowIso;
    const isMaster = activeTenantId === DEFAULT_TENANT.id || activeTenantId === 'tenant-apex-main';

    const oldSite = sites.find((s) => s.id === id);
    const nextSupName = (
      updates.supervisorName !== undefined ? updates.supervisorName : (oldSite?.supervisorName || '')
    ).trim();
    const normNextSup = nextSupName.toLowerCase();

    const matchedNewSup = users.find(
      (u) =>
        !u.isDeleted &&
        ((updates.supervisorUserId && u.id === updates.supervisorUserId) ||
          (!isPlaceholderSupervisorName(nextSupName) &&
            normNextSup &&
            u.fullName.trim().toLowerCase() === normNextSup))
    );

    const oldNormSup = (oldSite?.supervisorName || '').trim().toLowerCase();
    const oldSupUser = oldSite
      ? users.find(
          (u) =>
            !u.isDeleted &&
            ((oldSite.supervisorUserId && u.id === oldSite.supervisorUserId) ||
              (!oldSite.supervisorUserId && oldNormSup && u.fullName.trim().toLowerCase() === oldNormSup))
        )
      : undefined;

    // Validate & sync optional parentSiteId on update
    let nextParentSiteId = updates.parentSiteId !== undefined ? updates.parentSiteId : oldSite?.parentSiteId;
    let nextParentSiteName = updates.parentSiteName !== undefined ? updates.parentSiteName : oldSite?.parentSiteName;

    if (oldSite?.isMainWarehouse || updates.isMainWarehouse) {
      nextParentSiteId = undefined;
      nextParentSiteName = undefined;
    } else if (nextParentSiteId && nextParentSiteId.trim() !== '') {
      if (nextParentSiteId === id) {
        throw new Error('INVALID_PARENT_SITE: A site branch cannot be its own parent.');
      }
      const hasActiveChildren = sites.some((s) => !s.isDeleted && s.parentSiteId === id);
      if (hasActiveChildren) {
        throw new Error(
          'INVALID_PARENT_SITE: This Regional Site Branch currently has active Sub-Sites under it and cannot become a Sub-Site itself.'
        );
      }
      const parentObj = sites.find((s) => !s.isDeleted && s.id === nextParentSiteId);
      if (!parentObj || !isRegionalSiteBranch(parentObj)) {
        throw new Error(
          'INVALID_PARENT_SITE: Sub-Site parent must be an active Regional Site Branch.'
        );
      }
      nextParentSiteId = parentObj.id;
      nextParentSiteName = parentObj.name;
    } else {
      nextParentSiteId = undefined;
      nextParentSiteName = undefined;
    }

    // Enforce immutable Parent Regional Branch / Hierarchy once stock or Client FOC has been issued
    if (oldSite && !oldSite.isMainWarehouse) {
      const prevParentIdNormalized = (oldSite.parentSiteId || '').trim();
      const nextParentIdNormalized = (nextParentSiteId || '').trim();
      if (prevParentIdNormalized !== nextParentIdNormalized) {
        const lockStatus = getSiteStockLockStatus(id);
        if (lockStatus.isLocked) {
          if (isSubSite(oldSite)) {
            throw new Error(
              `SUBSITE_STOCK_LOCKED: Cannot move Sub-Site "${oldSite.name}" to another Regional Branch or change its hierarchy tier because stock or Client FOC items have already been issued (${lockStatus.summaryText}).`
            );
          }
          throw new Error(
            `SITE_STOCK_LOCKED: Cannot convert Regional Site "${oldSite.name}" into a Sub-Site because stock or Client FOC items have already been issued (${lockStatus.summaryText}).`
          );
        }
      }
    }

    let autoCreatedSupUser: User | undefined = undefined;
    if (!matchedNewSup && !isPlaceholderSupervisorName(nextSupName)) {
      const autoSupId = `usr-sup-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`;
      const autoUsername = generateUniqueUsernameFromName(nextSupName, users);
      autoCreatedSupUser = {
        id: autoSupId,
        username: autoUsername,
        fullName: nextSupName,
        siteId: id,
        siteIds: [id],
        role: 'Branch Admin',
        password: 'pass123',
        createdAt: nowIso,
        updatedAt: nowIso,
        isDeleted: false,
        tenantId: activeTenantId,
        needsProfileCompletion: true,
        autoRegisteredFromSite: true,
      };
    }

    const resolvedSupName = matchedNewSup
      ? matchedNewSup.fullName
      : autoCreatedSupUser
      ? autoCreatedSupUser.fullName
      : nextSupName;
    const resolvedSupId = matchedNewSup
      ? matchedNewSup.id
      : autoCreatedSupUser
      ? autoCreatedSupUser.id
      : '';

    const nextSupervisorHistory = computeNextSiteSupervisorHistory({
      oldSite,
      nextSupervisorName: resolvedSupName,
      nextSupervisorUserId: resolvedSupId,
      effectiveIso,
      actorName: actorDisplayName,
    });

    const finalSiteUpdates: Partial<Site> = {
      ...updates,
      parentSiteId: nextParentSiteId,
      parentSiteName: nextParentSiteName,
      supervisorName: resolvedSupName,
      supervisorUserId: resolvedSupId,
      supervisorHistory: nextSupervisorHistory,
      updatedAt: nowIso,
    };

    const nextSitesSnapshot = sites.map((s) => {
      if (s.id === id) return { ...s, ...finalSiteUpdates };
      if (s.parentSiteId === id && updates.name) {
        return { ...s, parentSiteName: updates.name, updatedAt: nowIso };
      }
      return s;
    });

    setSites((prev) => {
      const updated = prev.map((s) => {
        if (s.id === id) return { ...s, ...finalSiteUpdates };
        if (s.parentSiteId === id && updates.name) {
          return { ...s, parentSiteName: updates.name, updatedAt: nowIso };
        }
        return s;
      });
      saveTenantData(activeTenantId, 'sites', updated);
      if (isMaster) {
        writeSitesToFirebase(updated).catch(console.warn);
      }
      return updated;
    });

    // Keep SystemConfig HQ map coordinates synced when Central Main Warehouse site is edited
    if (
      (oldSite?.isMainWarehouse || updates.isMainWarehouse) &&
      (updates.latitude !== undefined ||
        updates.longitude !== undefined ||
        updates.mapUrl !== undefined ||
        updates.placeId !== undefined)
    ) {
      setConfig((prev) => {
        const merged: SystemConfig = {
          ...prev,
          hqLatitude: updates.latitude !== undefined ? updates.latitude : prev.hqLatitude,
          hqLongitude: updates.longitude !== undefined ? updates.longitude : prev.hqLongitude,
          hqMapUrl: updates.mapUrl !== undefined ? updates.mapUrl : prev.hqMapUrl,
          hqPlaceId: updates.placeId !== undefined ? updates.placeId : prev.hqPlaceId,
          updatedAt: nowIso,
        };
        saveToStorage('config', merged);
        saveTenantData(activeTenantId, 'config', merged);
        return merged;
      });
    }

    const finalizedAutoSupUser: User | undefined = autoCreatedSupUser
      ? {
          ...autoCreatedSupUser,
          siteAssignmentHistory: computeNextUserSiteAssignmentHistory({
            nextIsAllSites: false,
            nextSpecificSiteIds: [id],
            nextSupervisedSiteIds: new Set([id]),
            nextUserRole: autoCreatedSupUser.role,
            allSites: nextSitesSnapshot,
            effectiveIso,
            actorName: actorDisplayName,
          }),
        }
      : undefined;

    // Bi-directional sync: update users' assigned siteIds & assignment history to match this site's supervisor & staff roster
    setUsers((prevUsers) => {
      let anyUserChanged = false;
      let updatedUsers = prevUsers.map((u) => {
        if (u.isDeleted || isUserAllSites(u)) return u;

        const prevAssigned = getUserAssignedSiteIds(u, sites);
        const otherSites = prevAssigned.filter((sid) => sid !== id);

        const wasSupHere = oldSupUser?.id === u.id;
        const isNowSupHere = matchedNewSup?.id === u.id;

        let shouldBeAssignedHere = false;
        if (assignedUserIds !== undefined) {
          shouldBeAssignedHere = assignedUserIds.includes(u.id) || isNowSupHere;
        } else if (isNowSupHere) {
          shouldBeAssignedHere = true;
        } else if (wasSupHere && !isNowSupHere) {
          shouldBeAssignedHere = false;
        } else {
          shouldBeAssignedHere = prevAssigned.includes(id);
        }

        const nextIds = shouldBeAssignedHere ? [...otherSites, id] : otherSites;
        const nextSiteId = nextIds[0] || 'unassigned';
        const nextSiteIdsField = nextIds.length > 0 ? nextIds : ['unassigned'];

        const prevCompare = Array.isArray(u.siteIds) ? u.siteIds.join(',') : u.siteId;
        const nextCompare = nextSiteIdsField.join(',');
        const supervisionRoleChanged = wasSupHere !== isNowSupHere;

        if (u.siteId === nextSiteId && prevCompare === nextCompare && !supervisionRoleChanged) {
          return u;
        }

        const nextSupervisedIds = new Set<string>(
          nextSitesSnapshot
            .filter(
              (st) =>
                !st.isDeleted &&
                (st.supervisorUserId === u.id ||
                  (!st.supervisorUserId &&
                    (st.supervisorName || '').trim().toLowerCase() === u.fullName.trim().toLowerCase()))
            )
            .map((st) => st.id)
        );

        anyUserChanged = true;
        const syncedUser: User = {
          ...u,
          siteId: nextSiteId,
          siteIds: nextSiteIdsField,
          siteAssignmentHistory: computeNextUserSiteAssignmentHistory({
            prevUser: u,
            nextIsAllSites: false,
            nextSpecificSiteIds: nextIds,
            nextSupervisedSiteIds: nextSupervisedIds,
            nextUserRole: u.role,
            allSites: nextSitesSnapshot,
            effectiveIso,
            actorName: actorDisplayName,
          }),
          updatedAt: nowIso,
        };
        if (currentUser?.id === u.id) {
          setCurrentUser(syncedUser);
        }
        if (authUser?.id === u.id) {
          setAuthUser(syncedUser);
        }
        return syncedUser;
      });

      if (finalizedAutoSupUser && !updatedUsers.some((u) => u.id === finalizedAutoSupUser.id)) {
        updatedUsers = [...updatedUsers, finalizedAutoSupUser];
        anyUserChanged = true;
      }

      if (anyUserChanged) {
        saveTenantData(activeTenantId, 'users', updatedUsers);
        if (isMaster) {
          writeUsersToFirebase(updatedUsers).catch(console.warn);
        }
        return updatedUsers;
      }
      return prevUsers;
    });

    if (finalizedAutoSupUser) {
      hashPasswordForStorage(finalizedAutoSupUser.password).then((hashed) => {
        if (!hashed) return;
        setUsers((prev) => {
          const updated = prev.map((u) =>
            u.id === finalizedAutoSupUser.id
              ? { ...u, password: hashed, updatedAt: new Date().toISOString() }
              : u
          );
          saveTenantData(activeTenantId, 'users', updated);
          if (isMaster) {
            writeUsersToFirebase(updated).catch(console.warn);
          }
          return updated;
        });
      });

      addAuditLog(
        'MASTER_USER_CREATED',
        finalizedAutoSupUser.username,
        updates.name || oldSite?.name || id,
        `Auto-registered custom supervisor "${finalizedAutoSupUser.fullName}" as Branch Admin (@${finalizedAutoSupUser.username}) on site update`
      );
    }

    addAuditLog(
      'MASTER_SITE_UPDATED',
      updates.name || oldSite?.name || id,
      updates.name || oldSite?.name || 'Site',
      `Updated site branch profile & staff sync: ${updates.name || oldSite?.name}`
    );
  };

  const updateUser = (id: string, updates: Partial<User>, effectiveDateIso?: string) => {
    const isSelfProfileOnly =
      currentUser &&
      id === currentUser.id &&
      updates.role === undefined &&
      updates.siteId === undefined &&
      updates.siteIds === undefined;
    if (isSelfProfileOnly) {
      assertPermission('write');
    } else {
      assertPermission('central-admin');
    }
    const activeTenantId = currentTenantIdRef.current || currentTenantId;
    const isCoreAdminId = id === 'usr-admin-1';
    const targetTenantId =
      isCoreAdminId && !users.some((u) => u.id === id) ? DEFAULT_TENANT.id : activeTenantId;
    const isMaster = targetTenantId === DEFAULT_TENANT.id || targetTenantId === 'tenant-apex-main';
    const nowIso = new Date().toISOString();
    const effectiveIso = effectiveDateIso || nowIso;

    const targetUsersList =
      targetTenantId === activeTenantId
        ? users
        : loadTenantData<User[]>(DEFAULT_TENANT.id, 'users', INITIAL_USERS);
    const oldUser = targetUsersList.find((u) => u.id === id);
    const nextRole = updates.role !== undefined ? updates.role : (oldUser?.role || 'Branch System User');
    const nextFullName = (updates.fullName !== undefined ? updates.fullName : (oldUser?.fullName || '')).trim();
    const nextUsername = updates.username !== undefined ? updates.username : (oldUser?.username || '');

    const hasExplicitSiteChange =
      updates.siteId !== undefined || updates.siteIds !== undefined || isSuperAdmin(nextRole);

    let normalizedSiteId = oldUser?.siteId || 'unassigned';
    let normalizedSiteIds = oldUser?.siteIds || (oldUser?.siteId ? [oldUser.siteId] : ['unassigned']);
    let cleanSpecificIds: string[] = [];
    let isAllScope = false;

    if (hasExplicitSiteChange) {
      isAllScope =
        nextUsername === 'admin' ||
        isSuperAdmin(nextRole) ||
        updates.siteId === 'all' ||
        (Array.isArray(updates.siteIds) && updates.siteIds.includes('all'));

      if (isAllScope) {
        normalizedSiteId = 'all';
        normalizedSiteIds = ['all'];
        cleanSpecificIds = [];
      } else {
        const rawSource =
          updates.siteIds !== undefined
            ? updates.siteIds
            : updates.siteId !== undefined
            ? [updates.siteId]
            : getUserAssignedSiteIds(oldUser, sites);

        cleanSpecificIds = Array.from(
          new Set(rawSource.filter((sid): sid is string => Boolean(sid && sid !== 'all' && sid !== 'unassigned')))
        );
        normalizedSiteId = cleanSpecificIds[0] || 'unassigned';
        normalizedSiteIds = cleanSpecificIds.length > 0 ? cleanSpecificIds : ['unassigned'];
      }
    } else if (oldUser) {
      isAllScope = isUserAllSites(oldUser);
      cleanSpecificIds = isAllScope ? [] : getUserAssignedSiteIds(oldUser, sites);
    }

    const tempUpdatedUserForFallback: User | undefined = oldUser
      ? {
          ...oldUser,
          ...updates,
          fullName: nextFullName || oldUser.fullName,
          siteId: normalizedSiteId,
          siteIds: normalizedSiteIds,
        }
      : undefined;

    const nextUsersSnapshot = targetUsersList.map((u) =>
      u.id === id && tempUpdatedUserForFallback ? tempUpdatedUserForFallback : u
    );

    // Compute updated Sites snapshot synchronously so supervisor sync & user assignment history stay 100% consistent
    const oldNameLower = (oldUser?.fullName || '').trim().toLowerCase();
    const assignedSet = new Set(cleanSpecificIds);
    let anySiteChangedSync = false;

    const updatedSitesSnapshot = sites.map((s) => {
      if (s.isDeleted) return s;

      const supLower = (s.supervisorName || '').trim().toLowerCase();
      const wasSupervisedByThisUser =
        s.supervisorUserId === id ||
        (!s.supervisorUserId && Boolean(oldNameLower) && supLower === oldNameLower);

      // 1. If user was unassigned from this site (and is not All-Sites), reassign or clear site supervisor
      if (wasSupervisedByThisUser && !isAllScope && !assignedSet.has(s.id)) {
        const fallbackStaff = nextUsersSnapshot.find(
          (other) =>
            !other.isDeleted &&
            other.id !== id &&
            !isUserAllSites(other) &&
            getUserAssignedSiteIds(other).includes(s.id)
        );
        anySiteChangedSync = true;
        const fallbackName = fallbackStaff ? fallbackStaff.fullName : 'Unassigned';
        const fallbackId = fallbackStaff ? fallbackStaff.id : '';
        return {
          ...s,
          supervisorName: fallbackName,
          supervisorUserId: fallbackId,
          supervisorHistory: computeNextSiteSupervisorHistory({
            oldSite: s,
            nextSupervisorName: fallbackName,
            nextSupervisorUserId: fallbackId,
            effectiveIso,
            actorName: actorDisplayName,
          }),
          updatedAt: nowIso,
        };
      }

      // 2. If still supervised by this user and user's fullName changed (or supervisorUserId wasn't linked yet), sync it
      if (wasSupervisedByThisUser && (s.supervisorName !== nextFullName || s.supervisorUserId !== id)) {
        anySiteChangedSync = true;
        return {
          ...s,
          supervisorName: nextFullName,
          supervisorUserId: id,
          supervisorHistory: computeNextSiteSupervisorHistory({
            oldSite: s,
            nextSupervisorName: nextFullName,
            nextSupervisorUserId: id,
            effectiveIso,
            actorName: actorDisplayName,
          }),
          updatedAt: nowIso,
        };
      }

      // 3. If user was newly assigned to a site that currently has no supervisor, auto-assign as supervisor
      const hasPlaceholderSupervisor =
        !s.supervisorUserId &&
        (supLower === '' || supLower === 'unassigned' || supLower === 'assigned supervisor');
      if (!isAllScope && assignedSet.has(s.id) && hasPlaceholderSupervisor) {
        anySiteChangedSync = true;
        return {
          ...s,
          supervisorName: nextFullName,
          supervisorUserId: id,
          supervisorHistory: computeNextSiteSupervisorHistory({
            oldSite: s,
            nextSupervisorName: nextFullName,
            nextSupervisorUserId: id,
            effectiveIso,
            actorName: actorDisplayName,
          }),
          updatedAt: nowIso,
        };
      }

      return s;
    });

    const nextSupervisedIds = new Set<string>(
      updatedSitesSnapshot
        .filter(
          (st) =>
            !st.isDeleted &&
            (st.supervisorUserId === id ||
              (!st.supervisorUserId &&
                Boolean(nextFullName) &&
                (st.supervisorName || '').trim().toLowerCase() === nextFullName.toLowerCase()))
        )
        .map((st) => st.id)
    );

    const nextSiteAssignmentHistory = computeNextUserSiteAssignmentHistory({
      prevUser: oldUser,
      nextIsAllSites: isAllScope,
      nextSpecificSiteIds: cleanSpecificIds,
      nextSupervisedSiteIds: nextSupervisedIds,
      nextUserRole: nextRole,
      allSites: updatedSitesSnapshot,
      effectiveIso,
      actorName: actorDisplayName,
    });

    const hasNewPlainPassword = Boolean(
      updates.password &&
      updates.password.trim() &&
      !isHashedPassword(updates.password)
    );

    const sanitizedUpdates: Partial<User> = { ...updates };
    if (updates.username !== undefined) {
      const cleanedUname = updates.username.trim().toLowerCase();
      if (cleanedUname) {
        sanitizedUpdates.username = cleanedUname;
      } else {
        delete sanitizedUpdates.username;
      }
    }
    if (updates.password !== undefined && !updates.password.trim()) {
      delete sanitizedUpdates.password;
    }

    const buildFinalUpdates = (resolvedPassword?: string): Partial<User> => {
      const base: Partial<User> = {
        ...sanitizedUpdates,
        fullName: nextFullName || sanitizedUpdates.fullName,
        siteId: normalizedSiteId,
        siteIds: normalizedSiteIds,
        siteAssignmentHistory: nextSiteAssignmentHistory,
        updatedAt: nowIso,
      };
      if (
        updates.needsProfileCompletion === false ||
        Boolean(updates.email && updates.email.trim()) ||
        hasNewPlainPassword
      ) {
        base.needsProfileCompletion = false;
      }
      if (resolvedPassword) {
        base.password = resolvedPassword;
      } else if (hasNewPlainPassword) {
        // Never write unhashed plain password while async Web Crypto hashing completes
        delete base.password;
      }
      return base;
    };

    const commitUpdatedUser = (resolvedPassword?: string) => {
      const finalUserUpdates = buildFinalUpdates(resolvedPassword);
      const applyToList = (list: User[]) =>
        list.map((u) => {
          if (u.id !== id) return u;
          const nextUser = { ...u, ...finalUserUpdates };
          if (currentUser?.id === id) setCurrentUser(nextUser);
          if (authUser?.id === id) setAuthUser(nextUser);
          return nextUser;
        });

      if (targetTenantId === activeTenantId) {
        setUsers((prev) => {
          const updated = applyToList(prev);
          saveTenantData(targetTenantId, 'users', updated);
          if (isMaster) {
            writeUsersToFirebase(updated).catch(console.warn);
          }
          return updated;
        });
      } else {
        const updatedMaster = applyToList(targetUsersList);
        saveTenantData(targetTenantId, 'users', updatedMaster);
        if (isMaster) {
          writeUsersToFirebase(updatedMaster).catch(console.warn);
        }
      }
    };

    if (hasNewPlainPassword && updates.password) {
      // Hash password FIRST so plain-text never touches localStorage or Firebase RTDB
      hashPasswordForStorage(updates.password).then((hashed) => {
        commitUpdatedUser(hashed || updates.password);
      });
    } else {
      commitUpdatedUser();
    }

    if (anySiteChangedSync && targetTenantId === activeTenantId) {
      setSites(updatedSitesSnapshot);
      saveTenantData(targetTenantId, 'sites', updatedSitesSnapshot);
      if (isMaster) {
        writeSitesToFirebase(updatedSitesSnapshot).catch(console.warn);
      }
    }

    const siteSummary = isAllScope
      ? 'All Sites'
      : cleanSpecificIds
          .map((sid) => sites.find((s) => s.id === sid)?.name)
          .filter(Boolean)
          .join(', ') || 'Unassigned';

    addAuditLog(
      'MASTER_USER_UPDATED',
      updates.username || oldUser?.username || id,
      siteSummary,
      `Updated user account: ${nextFullName} [${nextRole}] -> Sites: ${siteSummary}`
    );
    const nonPasswordUpdates = buildFinalUpdates();
    if (currentUser?.id === id) {
      setCurrentUser({ ...currentUser, ...nonPasswordUpdates });
    }
    if (authUser?.id === id) {
      setAuthUser((prev) => ({ ...prev, ...nonPasswordUpdates }));
      if ((isSuperAdmin(nextRole) || nextUsername === 'admin') && nextFullName && !isGenericSuperAdminName(nextFullName)) {
        const cleanNext = stripSuperAdminSuffix(nextFullName);
        setSuperAdminOperatorNameState(cleanNext);
        try {
          localStorage.setItem(STORAGE_KEY_PREFIX + 'super_admin_operator_name', cleanNext);
        } catch {}
      }
    }
  };

  const setSuperAdminOperatorName = (name: string, syncToUserProfile: boolean = true) => {
    const clean = stripSuperAdminSuffix(name);
    if (!clean || isGenericSuperAdminName(clean)) return;
    setSuperAdminOperatorNameState(clean);
    try {
      localStorage.setItem(STORAGE_KEY_PREFIX + 'super_admin_operator_name', clean);
    } catch {}
    if (authUser && (syncToUserProfile || isGenericSuperAdminName(authUser.fullName))) {
      updateUser(authUser.id, { fullName: clean });
      const activeTid = currentTenantIdRef.current;
      const baseList = tenantsRef.current.length > 0 ? tenantsRef.current : tenants;
      const targetTenant = baseList.find((t) => t.id === activeTid);
      if (targetTenant && (targetTenant.ownerUserId === authUser.id || authUser.username === 'admin')) {
        const nextTenants = persistTenantsLocal(
          baseList.map((t) => (t.id === activeTid ? { ...t, adminFullName: clean } : t))
        );
        tenantsRef.current = nextTenants;
        setTenants(nextTenants);
        if (isMasterOwnerRef.current) {
          writeTenantsToFirebase(nextTenants, {
            changedTenantIds: [activeTid],
            allowSubscriptionOverwrite: false,
          }).catch(console.warn);
        }
      }
    }
    const attributed = `${clean} (as Super Admin)`;
    setAuditLogs((prev) => {
      const logEntry: AuditLogEntry = {
        id: `log-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
        timestamp: new Date().toISOString(),
        action: 'OTHER',
        referenceNo: 'ADMIN-IDENTITY',
        siteName: 'Main Central Warehouse',
        performedBy: attributed,
        details: `Super Admin operator identity set to ${attributed} for individual accountability.`,
      };
      const next = [logEntry, ...prev];
      saveTenantData(currentTenantIdRef.current, 'auditLogs', next);
      return next;
    });
  };

  // Compute site-specific or total in-hand stock for a team
  const computeTeamSiteInHandUnits = useCallback(
    (teamId: string, targetSiteId?: string): number => {
      const teamObj = teams.find((t) => t.id === teamId);
      const fallbackSiteId = teamObj?.previousSiteId || teamObj?.assignedSiteId;

      const issuesForTeam = teamIssues.filter(
        (iss) =>
          iss.teamId === teamId &&
          (!targetSiteId || (iss.siteId || fallbackSiteId) === targetSiteId)
      );
      const returnsForTeam = teamReturns.filter(
        (ret) =>
          ret.teamId === teamId &&
          (!targetSiteId || (ret.siteId || fallbackSiteId) === targetSiteId)
      );
      const usagesForTeam = projectUsages.filter(
        (pu) =>
          pu.teamId === teamId &&
          !pu.isDeleted &&
          (!targetSiteId || (pu.siteId || fallbackSiteId) === targetSiteId)
      );

      const itemTotals = new Map<string, { issued: number; returned: number; used: number; wasted: number }>();

      issuesForTeam.forEach((iss) => {
        iss.items.forEach((row) => {
          const cur = itemTotals.get(row.itemId) || { issued: 0, returned: 0, used: 0, wasted: 0 };
          cur.issued += Number(row.quantity || 0);
          itemTotals.set(row.itemId, cur);
        });
      });

      returnsForTeam.forEach((ret) => {
        const cur = itemTotals.get(ret.itemId) || { issued: 0, returned: 0, used: 0, wasted: 0 };
        cur.returned += Number(ret.quantity || 0);
        itemTotals.set(ret.itemId, cur);
      });

      usagesForTeam.forEach((pu) => {
        pu.items.forEach((row) => {
          const cur = itemTotals.get(row.itemId) || { issued: 0, returned: 0, used: 0, wasted: 0 };
          cur.used += Number(row.quantity || 0);
          cur.wasted += Number(row.wastageQuantity || 0);
          itemTotals.set(row.itemId, cur);
        });
      });

      let held = 0;
      itemTotals.forEach((v) => {
        held += Math.max(0, v.issued - v.returned - v.used - v.wasted);
      });
      return held;
    },
    [teamIssues, teamReturns, projectUsages, teams]
  );

  // Find any non-initial visiting sites where this team still holds unreturned stock
  const getTeamUnclearedVisitingSites = useCallback(
    (
      team: Team,
      excludeSiteId?: string
    ): Array<{ siteId: string; siteName: string; pendingUnits: number }> => {
      const initialBase = getTeamInitialBaseSite(team, sites);
      const candidateSiteIds = new Set<string>();
      if (team.assignedSiteId) candidateSiteIds.add(team.assignedSiteId);
      if (team.previousSiteId) candidateSiteIds.add(team.previousSiteId);
      if (team.pendingClearanceSiteId) candidateSiteIds.add(team.pendingClearanceSiteId);
      if (Array.isArray(team.siteAssignmentHistory)) {
        team.siteAssignmentHistory.forEach((h) => {
          if (h.siteId) candidateSiteIds.add(h.siteId);
        });
      }
      teamIssues.forEach((iss) => {
        if (iss.teamId === team.id && iss.siteId) {
          candidateSiteIds.add(iss.siteId);
        }
      });

      const results: Array<{ siteId: string; siteName: string; pendingUnits: number }> = [];
      candidateSiteIds.forEach((sid) => {
        // Never treat Initial Base Site stock or the target site itself as "visiting site stock pending clearance" when returning home
        if (excludeSiteId && sid === excludeSiteId) return;
        const units = computeTeamSiteInHandUnits(team.id, sid);
        if (units > 0) {
          const siteObj = sites.find((s) => s.id === sid);
          results.push({
            siteId: sid,
            siteName: siteObj?.name || (sid === initialBase.siteId ? initialBase.siteName : 'Prior Site'),
            pendingUnits: units,
          });
        }
      });
      return results;
    },
    [sites, teamIssues, computeTeamSiteInHandUnits]
  );

  const transferTeamToSite = (
    teamId: string,
    targetSiteId: string,
    notes?: string
  ): {
    success: boolean;
    message: string;
    pendingStockUnitsOnPrevSite: number;
    assignmentStatus: 'Temporary' | 'Permanent';
  } => {
    const team = teams.find((t) => t.id === teamId);
    if (!team) {
      return {
        success: false,
        message: 'Selected team was not found.',
        pendingStockUnitsOnPrevSite: 0,
        assignmentStatus: 'Permanent',
      };
    }

    if (!canUserTransferTeamAtCurrentSite(currentUser, team, sites)) {
      const currentAssignedSiteName =
        sites.find((s) => s.id === team.assignedSiteId)?.name || 'its current site';
      return {
        success: false,
        message: `Permission Denied: Only an assigned officer at "${currentAssignedSiteName}" or Main Admin can transfer this team.`,
        pendingStockUnitsOnPrevSite: 0,
        assignmentStatus: team.assignmentStatus || 'Permanent',
      };
    }

    const initialBase = getTeamInitialBaseSite(team, sites);

    // If targetSiteId IS the team's Initial Base Site, route through returnTeamToInitialSite so clean home-base restoration & stock rules apply!
    if (targetSiteId === initialBase.siteId) {
      const homeRes = returnTeamToInitialSite(teamId, notes);
      return {
        success: homeRes.success,
        message: homeRes.message,
        pendingStockUnitsOnPrevSite: homeRes.pendingStockUnitsOnVisitingSites,
        assignmentStatus: homeRes.assignmentStatus,
      };
    }

    if (team.assignedSiteId === targetSiteId) {
      return {
        success: false,
        message: 'Team is already assigned to this site branch.',
        pendingStockUnitsOnPrevSite: 0,
        assignmentStatus: team.assignmentStatus || 'Permanent',
      };
    }

    const activeTenantId = currentTenantIdRef.current || currentTenantId;
    const prevSiteId = team.assignedSiteId;
    const prevSite = sites.find((s) => s.id === prevSiteId);
    const prevSiteName = prevSite?.name || 'Previous Site';
    const nextSite = sites.find((s) => s.id === targetSiteId);
    const nextSiteName = nextSite?.name || 'New Site';
    const nowIso = new Date().toISOString();
    const officerRole = currentUser?.role || 'Site Officer';
    const isOfficerMainAdmin = isSuperAdmin(currentUser?.role) || currentUser?.username === 'admin';
    const accountabilityStatement = isOfficerMainAdmin
      ? `Transfer authorized by ${actorDisplayName} (Main Admin) from ${prevSiteName} to ${nextSiteName}.`
      : `Transferred under the responsibility of ${prevSiteName} site officer ${actorDisplayName} (${officerRole}).`;

    // Check unreturned / pending stock on the departing site specifically (never falsely attribute another site's stock to prevSiteId!)
    const pendingOnDepartingSite = computeTeamSiteInHandUnits(teamId, prevSiteId);
    // Also check if an earlier site still had pending clearance
    const otherUnclearedSites = getTeamUnclearedVisitingSites(team, targetSiteId).filter(
      (s) => s.siteId !== prevSiteId
    );
    const primaryUnclearedSite =
      pendingOnDepartingSite > 0
        ? { siteId: prevSiteId, siteName: prevSiteName, pendingUnits: pendingOnDepartingSite }
        : otherUnclearedSites[0] || null;

    const pendingUnitsOnPrevSite = primaryUnclearedSite ? primaryUnclearedSite.pendingUnits : 0;
    const pendingClearanceSiteId = primaryUnclearedSite?.siteId;
    const pendingClearanceSiteName = primaryUnclearedSite?.siteName;
    const cleanBase = extractBaseTeamName(team.teamName, team.baseTeamName);

    // Build updated assignment history
    const existingHistory: TeamSiteAssignmentHistoryRecord[] =
      team.siteAssignmentHistory && team.siteAssignmentHistory.length > 0
        ? team.siteAssignmentHistory.map((h) =>
            h.status === 'Active'
              ? {
                  ...h,
                  status: 'Completed / Transferred' as const,
                  endedAt: nowIso,
                  transferredOutBy: actorDisplayName,
                  transferredOutByRole: officerRole,
                  transferredOutAt: nowIso,
                  stockCleared: pendingOnDepartingSite <= 0,
                }
              : h
          )
        : [
            {
              id: `tsh-prev-${Date.now()}`,
              siteId: prevSiteId,
              siteName: prevSiteName,
              assignmentType: team.assignmentStatus || 'Permanent',
              status: 'Completed / Transferred',
              pendingStockUnitsAtTransfer: pendingOnDepartingSite,
              stockCleared: pendingOnDepartingSite <= 0,
              assignedAt: team.createdAt,
              assignedBy: 'Initial Site Registration',
              assignedBySiteName: prevSiteName,
              transferredOutBy: actorDisplayName,
              transferredOutByRole: officerRole,
              transferredOutAt: nowIso,
              endedAt: nowIso,
              notes: `Prior assignment at ${prevSiteName}`,
            },
          ];

    const newHistoryEntry: TeamSiteAssignmentHistoryRecord = {
      id: `tsh-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
      siteId: targetSiteId,
      siteName: nextSiteName,
      assignmentType: 'Temporary',
      status: 'Active',
      previousSiteId: prevSiteId,
      previousSiteName: prevSiteName,
      pendingStockUnitsAtTransfer: pendingUnitsOnPrevSite,
      stockCleared: pendingUnitsOnPrevSite <= 0,
      assignedAt: nowIso,
      assignedBy: actorDisplayName,
      assignedByRole: officerRole,
      assignedByUsername: currentUser?.username,
      assignedBySiteName: prevSiteName,
      responsibilityStatement: accountabilityStatement,
      notes:
        notes?.trim() ||
        (pendingUnitsOnPrevSite > 0
          ? `Temporary Assigned to - ${nextSiteName} (${pendingUnitsOnPrevSite} unit(s) pending clearance at ${pendingClearanceSiteName})`
          : `Temporary Assigned to - ${nextSiteName} (0 pending stock at ${prevSiteName} — ready for permanent confirmation)`),
    };

    const transferUpdates: Partial<Team> = {
      baseTeamName: cleanBase,
      teamName: cleanBase, // While temporary, display base name + "Temporary Assigned to - [New Site Name]" badge
      initialSiteId: team.initialSiteId || initialBase.siteId,
      initialSiteName: team.initialSiteName || initialBase.siteName,
      assignedSiteId: targetSiteId,
      assignmentStatus: 'Temporary',
      previousSiteId: prevSiteId,
      previousSiteName: prevSiteName,
      pendingClearanceSiteId,
      pendingClearanceSiteName,
      temporaryAssignedAt: nowIso,
      updatedAt: nowIso,
      siteAssignmentHistory: [...existingHistory, newHistoryEntry],
    };

    setTeams((prev) => {
      const updated = prev.map((t) => (t.id === teamId ? { ...t, ...transferUpdates } : t));
      saveTenantData(activeTenantId, 'teams', updated);
      const isMaster = activeTenantId === DEFAULT_TENANT.id || activeTenantId === 'tenant-apex-main';
      if (isMaster) {
        writeTeamsToFirebase(updated).catch(console.warn);
      }
      return updated;
    });

    const msg =
      pendingUnitsOnPrevSite > 0
        ? `Team "${cleanBase}" transferred by ${actorDisplayName} (${prevSiteName}) as Temporary Assigned to - ${nextSiteName}. (${pendingUnitsOnPrevSite} unit(s) still pending clearance at ${pendingClearanceSiteName}).`
        : `Team "${cleanBase}" transferred by ${actorDisplayName} (${prevSiteName}) as Temporary Assigned to - ${nextSiteName} (0 pending stock at ${prevSiteName}).`;

    addAuditLog('MASTER_TEAM_UPDATED', cleanBase, nextSiteName, `${msg} [${accountabilityStatement}]`);

    return {
      success: true,
      message: msg,
      pendingStockUnitsOnPrevSite: pendingUnitsOnPrevSite,
      assignmentStatus: 'Temporary',
    };
  };

  /**
   * Returns a transferred team back to its Initial Base Site (Home Base).
   * - Can be triggered by the Temporary/Visiting Site Manager or Central/Branch Admin.
   * - Restores the team's clean original base name (`cleanBase`, NO `(Ref: ...)` suffix!) when permanent at Initial Base.
   * - If the team has 0 unreturned stock on non-initial visiting sites (or `forceImmediatePermanent` is true),
   *   immediately restores the team as `Permanent` at its Initial Base Site.
   * - If the team still holds unreturned stock at the temporary/visiting site(s), moves the team back to Initial Base
   *   in `Temporary` status with `pendingClearanceSiteId` pointing to the exact visiting site that holds unreturned stock,
   *   and auto-promotes to `Permanent` with clean base name as soon as that visiting site stock is returned!
   */
  const returnTeamToInitialSite = (
    teamId: string,
    notes?: string,
    forceImmediatePermanent: boolean = false
  ): {
    success: boolean;
    message: string;
    pendingStockUnitsOnVisitingSites: number;
    assignmentStatus: 'Temporary' | 'Permanent';
    initialSiteId: string;
    initialSiteName: string;
  } => {
    const team = teams.find((t) => t.id === teamId);
    if (!team) {
      return {
        success: false,
        message: 'Selected team was not found.',
        pendingStockUnitsOnVisitingSites: 0,
        assignmentStatus: 'Permanent',
        initialSiteId: '',
        initialSiteName: '',
      };
    }

    if (!canUserTransferTeamAtCurrentSite(currentUser, team, sites)) {
      const currentAssignedSiteName =
        sites.find((s) => s.id === team.assignedSiteId)?.name || 'its current site';
      return {
        success: false,
        message: `Permission Denied: Only an assigned officer at "${currentAssignedSiteName}" or Main Admin can return this team to its Initial Base.`,
        pendingStockUnitsOnVisitingSites: 0,
        assignmentStatus: team.assignmentStatus || 'Permanent',
        initialSiteId: team.initialSiteId || team.assignedSiteId,
        initialSiteName: team.initialSiteName || currentAssignedSiteName,
      };
    }

    const initialBase = getTeamInitialBaseSite(team, sites);
    const initialSiteId = initialBase.siteId;
    const initialSiteName = initialBase.siteName;
    const cleanBase = extractBaseTeamName(team.teamName, team.baseTeamName);
    const activeTenantId = currentTenantIdRef.current || currentTenantId;
    const nowIso = new Date().toISOString();

    const departingSiteId = team.assignedSiteId;
    const departingSite = sites.find((s) => s.id === departingSiteId);
    const departingSiteName = departingSite?.name || 'Temporary Site';
    const officerRole = currentUser?.role || 'Site Officer';
    const isOfficerMainAdmin = isSuperAdmin(currentUser?.role) || currentUser?.username === 'admin';
    const returnAccountabilityStatement = isOfficerMainAdmin
      ? `Return to Initial Base (${initialSiteName}) authorized by ${actorDisplayName} (Main Admin).`
      : `Return transfer executed under the responsibility of ${departingSiteName} site officer ${actorDisplayName} (${officerRole}).`;

    const pendingOnDepartingSite =
      departingSiteId !== initialSiteId ? computeTeamSiteInHandUnits(teamId, departingSiteId) : 0;

    // Check all non-initial visiting sites where the team might still hold unreturned stock
    const unclearedVisitingSites = getTeamUnclearedVisitingSites(team, initialSiteId);
    // Prioritize the departing temporary site if it has stock, otherwise any other uncleared visiting site
    const primaryVisitingUncleared =
      unclearedVisitingSites.find((s) => s.siteId === departingSiteId) ||
      unclearedVisitingSites[0] ||
      null;
    const totalPendingOnVisitingSites = unclearedVisitingSites.reduce(
      (sum, s) => sum + s.pendingUnits,
      0
    );

    const canRestoreImmediatelyAsPermanent =
      totalPendingOnVisitingSites <= 0 || forceImmediatePermanent;
    const nextStatus: 'Permanent' | 'Temporary' = canRestoreImmediatelyAsPermanent
      ? 'Permanent'
      : 'Temporary';

    // Close out the departing site's active history entry (or update existing active entry if already at initialSiteId)
    const baseHistory: TeamSiteAssignmentHistoryRecord[] =
      team.siteAssignmentHistory && team.siteAssignmentHistory.length > 0
        ? team.siteAssignmentHistory.map((h) => {
            if (h.status === 'Active' && h.siteId !== initialSiteId) {
              return {
                ...h,
                status: 'Completed / Transferred' as const,
                endedAt: nowIso,
                transferredOutBy: actorDisplayName,
                transferredOutByRole: officerRole,
                transferredOutAt: nowIso,
                stockCleared: pendingOnDepartingSite <= 0,
              };
            }
            return h;
          })
        : [
            {
              id: `tsh-init-${Date.now()}`,
              siteId: initialSiteId,
              siteName: initialSiteName,
              assignmentType: 'Permanent',
              status: 'Completed / Transferred',
              pendingStockUnitsAtTransfer: 0,
              stockCleared: true,
              assignedAt: team.createdAt,
              assignedBy: 'Initial Site Registration',
              assignedBySiteName: initialSiteName,
              endedAt: team.temporaryAssignedAt || nowIso,
              notes: `Initial Base registration at ${initialSiteName}`,
            },
          ];

    let finalHistory: TeamSiteAssignmentHistoryRecord[];
    if (departingSiteId === initialSiteId) {
      // Team was already transferred back to Initial Base (e.g. via regular transfer earlier) and is now being restored/cleaned
      finalHistory = baseHistory.map((h) =>
        h.status === 'Active' && h.siteId === initialSiteId
          ? {
              ...h,
              assignmentType: nextStatus,
              isReturnedToInitialBase: true,
              previousSiteId: nextStatus === 'Permanent' ? undefined : h.previousSiteId,
              previousSiteName: nextStatus === 'Permanent' ? undefined : h.previousSiteName,
              stockCleared: canRestoreImmediatelyAsPermanent,
              stockClearedAt: canRestoreImmediatelyAsPermanent ? nowIso : h.stockClearedAt,
              promotedToPermanentAt: canRestoreImmediatelyAsPermanent ? nowIso : h.promotedToPermanentAt,
              promotedBy: canRestoreImmediatelyAsPermanent
                ? actorDisplayName
                : h.promotedBy,
              promotedByRole: canRestoreImmediatelyAsPermanent ? officerRole : h.promotedByRole,
              responsibilityStatement: h.responsibilityStatement || returnAccountabilityStatement,
              notes:
                notes?.trim() ||
                (canRestoreImmediatelyAsPermanent
                  ? `Returned to Initial Base (${initialSiteName}) — Permanent status & original team name "${cleanBase}" restored`
                  : `Returned to Initial Base (${initialSiteName}) — ${primaryVisitingUncleared?.pendingUnits || 0} unit(s) pending return at visiting site ${primaryVisitingUncleared?.siteName || ''}`),
            }
          : h
      );
    } else {
      const returnEntry: TeamSiteAssignmentHistoryRecord = {
        id: `tsh-ret-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
        siteId: initialSiteId,
        siteName: initialSiteName,
        assignmentType: nextStatus,
        status: 'Active',
        previousSiteId: nextStatus === 'Permanent' ? undefined : departingSiteId,
        previousSiteName: nextStatus === 'Permanent' ? undefined : departingSiteName,
        isReturnedToInitialBase: true,
        pendingStockUnitsAtTransfer: totalPendingOnVisitingSites,
        stockCleared: canRestoreImmediatelyAsPermanent,
        stockClearedAt: canRestoreImmediatelyAsPermanent ? nowIso : undefined,
        assignedAt: nowIso,
        assignedBy: actorDisplayName,
        assignedByRole: officerRole,
        assignedByUsername: currentUser?.username,
        assignedBySiteName: departingSiteName,
        promotedToPermanentAt: canRestoreImmediatelyAsPermanent ? nowIso : undefined,
        promotedBy: canRestoreImmediatelyAsPermanent
          ? actorDisplayName
          : undefined,
        promotedByRole: canRestoreImmediatelyAsPermanent ? officerRole : undefined,
        responsibilityStatement: returnAccountabilityStatement,
        notes:
          notes?.trim() ||
          (canRestoreImmediatelyAsPermanent
            ? `Returned from ${departingSiteName} to Initial Base (${initialSiteName}) — All visiting site stock cleared; restored as Permanent "${cleanBase}"`
            : `Returned from ${departingSiteName} to Initial Base (${initialSiteName}) — ${primaryVisitingUncleared?.pendingUnits || totalPendingOnVisitingSites} unit(s) pending clearance at ${primaryVisitingUncleared?.siteName || departingSiteName}`),
      };
      finalHistory = [...baseHistory, returnEntry];
    }

    const updates: Partial<Team> = {
      baseTeamName: cleanBase,
      teamName: cleanBase, // Always restore clean base name at Initial Base (no Ref suffix!)
      initialSiteId,
      initialSiteName,
      assignedSiteId: initialSiteId,
      assignmentStatus: nextStatus,
      // When restored to Permanent at Initial Base, clear previousSiteId & previousSiteName so no (Ref: ...) badge/suffix is shown!
      previousSiteId: nextStatus === 'Permanent' ? undefined : departingSiteId !== initialSiteId ? departingSiteId : team.previousSiteId,
      previousSiteName: nextStatus === 'Permanent' ? undefined : departingSiteId !== initialSiteId ? departingSiteName : team.previousSiteName,
      pendingClearanceSiteId: canRestoreImmediatelyAsPermanent ? undefined : primaryVisitingUncleared?.siteId,
      pendingClearanceSiteName: canRestoreImmediatelyAsPermanent ? undefined : primaryVisitingUncleared?.siteName,
      permanentConfirmedAt: canRestoreImmediatelyAsPermanent ? nowIso : team.permanentConfirmedAt,
      permanentConfirmedBy: canRestoreImmediatelyAsPermanent
        ? actorDisplayName
        : team.permanentConfirmedBy,
      updatedAt: nowIso,
      siteAssignmentHistory: finalHistory,
    };

    setTeams((prev) => {
      const updated = prev.map((t) => (t.id === teamId ? { ...t, ...updates } : t));
      saveTenantData(activeTenantId, 'teams', updated);
      const isMaster = activeTenantId === DEFAULT_TENANT.id || activeTenantId === 'tenant-apex-main';
      if (isMaster) {
        writeTeamsToFirebase(updated).catch(console.warn);
      }
      return updated;
    });

    const msg = canRestoreImmediatelyAsPermanent
      ? `Team "${cleanBase}" returned to Initial Base Site (${initialSiteName}) by ${actorDisplayName} and restored to PERMANENT status.`
      : `Team "${cleanBase}" returned to Initial Base Site (${initialSiteName}) by ${actorDisplayName} as Temporary (${primaryVisitingUncleared?.pendingUnits || totalPendingOnVisitingSites} unit(s) pending clearance at ${primaryVisitingUncleared?.siteName || departingSiteName}).`;

    addAuditLog('MASTER_TEAM_UPDATED', cleanBase, initialSiteName, `${msg} [${returnAccountabilityStatement}]`);

    return {
      success: true,
      message: msg,
      pendingStockUnitsOnVisitingSites: canRestoreImmediatelyAsPermanent ? 0 : totalPendingOnVisitingSites,
      assignmentStatus: nextStatus,
      initialSiteId,
      initialSiteName,
    };
  };

  const promoteTeamAssignmentToPermanent = (
    teamId: string,
    forceOverride: boolean = false
  ): {
    success: boolean;
    message: string;
  } => {
    const team = teams.find((t) => t.id === teamId);
    if (!team) {
      return { success: false, message: 'Team not found.' };
    }

    if (!canUserTransferTeamAtCurrentSite(currentUser, team, sites)) {
      const currentAssignedSiteName =
        sites.find((s) => s.id === team.assignedSiteId)?.name || 'its current site';
      return {
        success: false,
        message: `Permission Denied: Only an assigned officer at "${currentAssignedSiteName}" or Main Admin can confirm permanent assignment for this team.`,
      };
    }

    const initialBase = getTeamInitialBaseSite(team, sites);
    const isAtInitialBase = team.assignedSiteId === initialBase.siteId;

    // If the team is currently at its Initial Base Site, use returnTeamToInitialSite logic so it restores cleanBase without (Ref: ...)
    if (isAtInitialBase) {
      const unclearedVisiting = getTeamUnclearedVisitingSites(team, initialBase.siteId);
      const primaryVisiting = unclearedVisiting[0];
      if (primaryVisiting && primaryVisiting.pendingUnits > 0 && !forceOverride) {
        return {
          success: false,
          message: `Cannot restore "${extractBaseTeamName(team.teamName, team.baseTeamName)}" to Permanent at Initial Base (${initialBase.siteName}) yet: ${primaryVisiting.pendingUnits} unit(s) remain unreturned on visiting site (${primaryVisiting.siteName}). Return the visiting site stock first, or use Admin Force Restore.`,
        };
      }
      const res = returnTeamToInitialSite(teamId, undefined, true);
      return {
        success: res.success,
        message: res.message,
      };
    }

    const prevSiteId = team.pendingClearanceSiteId || team.previousSiteId;
    const prevSite = sites.find((s) => s.id === prevSiteId);
    const prevSiteName =
      team.previousSiteName || team.pendingClearanceSiteName || prevSite?.name || '';
    const currentSite = sites.find((s) => s.id === team.assignedSiteId);
    const currentSiteName = currentSite?.name || 'Current Site';

    const pendingOnPrev = prevSiteId ? computeTeamSiteInHandUnits(teamId, prevSiteId) : 0;

    if (pendingOnPrev > 0 && !forceOverride) {
      return {
        success: false,
        message: `Cannot promote "${team.teamName}" to Permanent yet: ${pendingOnPrev} unit(s) of stock remain uncleared on previous site (${prevSiteName || 'Previous Site'}). Clear or return the previous site stock first.`,
      };
    }

    const activeTenantId = currentTenantIdRef.current || currentTenantId;
    const nowIso = new Date().toISOString();
    const officerRole = currentUser?.role || 'Site Officer';
    const cleanBase = extractBaseTeamName(team.teamName, team.baseTeamName);
    const permanentTeamName = formatPermanentTransferredTeamName(
      cleanBase,
      prevSiteName,
      isAtInitialBase
    );

    const updatedHistory: TeamSiteAssignmentHistoryRecord[] = (
      team.siteAssignmentHistory && team.siteAssignmentHistory.length > 0
        ? team.siteAssignmentHistory
        : []
    ).map((h) => {
      if (h.status === 'Active' && h.siteId === team.assignedSiteId) {
        return {
          ...h,
          assignmentType: 'Permanent' as const,
          stockCleared: true,
          stockClearedAt: nowIso,
          promotedToPermanentAt: nowIso,
          promotedBy: actorDisplayName,
          promotedByRole: officerRole,
          responsibilityStatement:
            h.responsibilityStatement ||
            `Permanent status confirmed by ${actorDisplayName} (${officerRole}) at ${currentSiteName}.`,
          notes: prevSiteName
            ? `Promoted to Permanent at ${currentSiteName} (Ref: ${prevSiteName})`
            : `Confirmed Permanent at ${currentSiteName}`,
        };
      }
      if (prevSiteId && h.siteId === prevSiteId) {
        return {
          ...h,
          stockCleared: true,
          stockClearedAt: h.stockClearedAt || nowIso,
        };
      }
      return h;
    });

    const updates: Partial<Team> = {
      baseTeamName: cleanBase,
      teamName: permanentTeamName,
      initialSiteId: team.initialSiteId || initialBase.siteId,
      initialSiteName: team.initialSiteName || initialBase.siteName,
      assignmentStatus: 'Permanent',
      pendingClearanceSiteId: undefined,
      pendingClearanceSiteName: undefined,
      permanentConfirmedAt: nowIso,
      permanentConfirmedBy: actorDisplayName,
      updatedAt: nowIso,
      siteAssignmentHistory: updatedHistory,
    };

    setTeams((prev) => {
      const updated = prev.map((t) => (t.id === teamId ? { ...t, ...updates } : t));
      saveTenantData(activeTenantId, 'teams', updated);
      const isMaster = activeTenantId === DEFAULT_TENANT.id || activeTenantId === 'tenant-apex-main';
      if (isMaster) {
        writeTeamsToFirebase(updated).catch(console.warn);
      }
      return updated;
    });

    const msg = `Team assignment promoted to PERMANENT at ${currentSiteName} by ${actorDisplayName}: "${permanentTeamName}".`;
    addAuditLog('MASTER_TEAM_UPDATED', permanentTeamName, currentSiteName, msg);

    return {
      success: true,
      message: msg,
    };
  };

  // Auto-promote temporary teams whose pending clearance stock on their previous site has now dropped to 0
  useEffect(() => {
    const activeTenantId = currentTenantIdRef.current || currentTenantId;
    if (
      isFlushingRef.current ||
      isHydratingTenantRef.current ||
      isApplyingRemoteRef.current ||
      !hydratedTenantsRef.current.has(activeTenantId)
    ) {
      return;
    }
    const teamsToPromote = teams.filter((t) => {
      if (t.isDeleted) return false;
      if (t.assignmentStatus !== 'Temporary') return false;
      const initialBase = getTeamInitialBaseSite(t, sites);
      const isAtInitialBase = t.assignedSiteId === initialBase.siteId;

      if (isAtInitialBase) {
        // When a team is back at its Initial Base in Temporary state, auto-restore to Permanent as soon as all non-initial visiting sites have 0 pending stock!
        const unclearedVisiting = getTeamUnclearedVisitingSites(t, initialBase.siteId);
        return unclearedVisiting.length === 0;
      }

      // Only auto-promote visiting teams that were waiting on pendingClearanceSiteId stock clearance
      if (!t.pendingClearanceSiteId) return false;
      const remainingPrevStock = computeTeamSiteInHandUnits(t.id, t.pendingClearanceSiteId);
      return remainingPrevStock <= 0;
    });

    if (teamsToPromote.length === 0) return;

    const nowIso = new Date().toISOString();
    setTeams((prev) => {
      let changed = false;
      const updated = prev.map((t) => {
        const match = teamsToPromote.find((tp) => tp.id === t.id);
        if (!match) return t;
        changed = true;
        const initialBase = getTeamInitialBaseSite(t, sites);
        const isAtInitialBase = t.assignedSiteId === initialBase.siteId;
        const prevSiteName =
          t.previousSiteName ||
          t.pendingClearanceSiteName ||
          sites.find((s) => s.id === (t.pendingClearanceSiteId || t.previousSiteId))?.name ||
          '';
        const cleanBase = extractBaseTeamName(t.teamName, t.baseTeamName);
        const permanentName = formatPermanentTransferredTeamName(
          cleanBase,
          prevSiteName,
          isAtInitialBase
        );

        const nextHistory = (t.siteAssignmentHistory || []).map((h) => {
          if (h.status === 'Active' && h.siteId === t.assignedSiteId) {
            return {
              ...h,
              assignmentType: 'Permanent' as const,
              isReturnedToInitialBase: isAtInitialBase || h.isReturnedToInitialBase,
              previousSiteId: isAtInitialBase ? undefined : h.previousSiteId,
              previousSiteName: isAtInitialBase ? undefined : h.previousSiteName,
              stockCleared: true,
              stockClearedAt: nowIso,
              promotedToPermanentAt: nowIso,
              promotedBy: 'Auto-Clearance Engine',
              notes: isAtInitialBase
                ? `Returned to Initial Base (${initialBase.siteName}) — Visiting site stock cleared; auto-restored to Permanent "${cleanBase}"`
                : `Previous site (${prevSiteName}) stock cleared — Auto-promoted to Permanent (Ref: ${prevSiteName})`,
            };
          }
          if (t.pendingClearanceSiteId && h.siteId === t.pendingClearanceSiteId) {
            return {
              ...h,
              stockCleared: true,
              stockClearedAt: nowIso,
            };
          }
          return h;
        });

        return {
          ...t,
          baseTeamName: cleanBase,
          teamName: permanentName,
          initialSiteId: t.initialSiteId || initialBase.siteId,
          initialSiteName: t.initialSiteName || initialBase.siteName,
          assignmentStatus: 'Permanent' as const,
          previousSiteId: isAtInitialBase ? undefined : t.previousSiteId,
          previousSiteName: isAtInitialBase ? undefined : t.previousSiteName,
          pendingClearanceSiteId: undefined,
          pendingClearanceSiteName: undefined,
          permanentConfirmedAt: nowIso,
          permanentConfirmedBy: actorDisplayName || 'Auto Stock Clearance',
          updatedAt: nowIso,
          siteAssignmentHistory: nextHistory,
        };
      });

      if (changed) {
        saveTenantData(activeTenantId, 'teams', updated);
        const isMaster = activeTenantId === DEFAULT_TENANT.id || activeTenantId === 'tenant-apex-main';
        if (isMaster) {
          writeTeamsToFirebase(updated).catch(console.warn);
        }
      }
      return updated;
    });
  }, [teamIssues, teamReturns, projectUsages, teams, sites, computeTeamSiteInHandUnits, getTeamUnclearedVisitingSites, currentTenantId, currentUser]);

  const updateTeam = (id: string, updates: Partial<Team>) => {
    if (!isSuperAdmin(currentUser?.role) && currentUser?.username !== 'admin') {
      throw new Error(
        'ADMIN_ONLY: Teams are View-Only for your role. Only Main Admin can edit team profiles; site officers may only transfer teams assigned to their site.'
      );
    }
    const existingTeam = teams.find((t) => t.id === id);
    const nowIso = new Date().toISOString();

    // Enforce business rule: Once a team has received at least one stock item, its Team Name cannot be manually changed
    const hasReceivedAnyStock =
      teamIssues.some(
        (iss) =>
          iss.teamId === id &&
          (!Array.isArray(iss.items) || iss.items.some((row) => Number(row.quantity || 0) > 0))
      ) ||
      projectUsages.some((u) => u.teamId === id && !u.isDeleted) ||
      teamReturns.some((ret) => ret.teamId === id);

    const resolvedUpdates: Partial<Team> = { ...updates };
    if (updates.projectTypeId !== undefined) {
      if (
        existingTeam &&
        existingTeam.projectTypeId &&
        updates.projectTypeId !== existingTeam.projectTypeId
      ) {
        const remainingInHand = computeTeamSiteInHandUnits(id);
        if (remainingInHand > 0) {
          throw new Error(
            `TEAM_SECTION_STOCK_LOCKED: Cannot change Project Section for "${existingTeam.teamName}" while ${remainingInHand} unit(s) remain in-hand under "${existingTeam.projectTypeName || 'current section'}". Clear/balance all in-hand stock to 0 via Material Usage or Team Returns first.`
          );
        }
      }
      const matchedPt = projectTypes.find((pt) => pt.id === updates.projectTypeId);
      resolvedUpdates.projectTypeName = updates.projectTypeName || matchedPt?.name || '';
    }

    // If assignedSiteId is changing via updateTeam, route through transferTeamToSite so Temporary/Permanent rules & history are always enforced
    if (
      existingTeam &&
      resolvedUpdates.assignedSiteId &&
      resolvedUpdates.assignedSiteId !== existingTeam.assignedSiteId &&
      !resolvedUpdates.siteAssignmentHistory
    ) {
      const { assignedSiteId: nextSiteId, ...otherUpdates } = resolvedUpdates;
      const activeTenantId = currentTenantIdRef.current || currentTenantId;
      if (Object.keys(otherUpdates).length > 0) {
        setTeams((prev) => {
          const updated = prev.map((t) => {
            if (t.id !== id) return t;
            const lockedName = hasReceivedAnyStock ? t.teamName : otherUpdates.teamName || t.teamName;
            const lockedBase = hasReceivedAnyStock
              ? t.baseTeamName || extractBaseTeamName(t.teamName, t.baseTeamName)
              : extractBaseTeamName(
                  otherUpdates.teamName || t.teamName,
                  otherUpdates.baseTeamName || t.baseTeamName
                );
            return {
              ...t,
              ...otherUpdates,
              teamName: lockedName,
              baseTeamName: lockedBase,
              updatedAt: nowIso,
            };
          });
          saveTenantData(activeTenantId, 'teams', updated);
          return updated;
        });
      }
      transferTeamToSite(id, nextSiteId);
      return;
    }

    const activeTenantId = currentTenantIdRef.current || currentTenantId;
    setTeams((prev) => {
      const updated = prev.map((t) => {
        if (t.id !== id) return t;
        if (hasReceivedAnyStock) {
          return {
            ...t,
            ...resolvedUpdates,
            teamName: t.teamName,
            baseTeamName: t.baseTeamName || extractBaseTeamName(t.teamName, t.baseTeamName),
            updatedAt: nowIso,
          };
        }
        const nextBase = resolvedUpdates.teamName
          ? extractBaseTeamName(resolvedUpdates.teamName, resolvedUpdates.baseTeamName || t.baseTeamName)
          : t.baseTeamName;
        const nextTeamName =
          resolvedUpdates.teamName && t.assignmentStatus === 'Permanent' && t.previousSiteName
            ? formatPermanentTransferredTeamName(nextBase || resolvedUpdates.teamName, t.previousSiteName)
            : resolvedUpdates.teamName || t.teamName;
        return {
          ...t,
          ...resolvedUpdates,
          baseTeamName: nextBase,
          teamName: nextTeamName,
          updatedAt: nowIso,
        };
      });
      saveTenantData(activeTenantId, 'teams', updated);
      const isMaster = activeTenantId === DEFAULT_TENANT.id || activeTenantId === 'tenant-apex-main';
      if (isMaster) {
        writeTeamsToFirebase(updated).catch(console.warn);
      }
      return updated;
    });
    const team = teams.find((t) => t.id === id);
    const effectiveLogName = hasReceivedAnyStock
      ? team?.teamName || id
      : updates.teamName || team?.teamName || id;
    addAuditLog(
      'MASTER_TEAM_UPDATED',
      effectiveLogName,
      'Field Base',
      `Updated field team: ${effectiveLogName} (Lead: ${updates.teamLeaderName || team?.teamLeaderName})`
    );
  };

  const updateProject = (id: string, updates: Partial<Project>) => {
    assertPermission('write');
    const existingProj = projects.find((p) => p.id === id);
    const isAllSitesProjectAdmin =
      isCentralOrAllSiteAdmin(currentUser?.role) ||
      currentUser?.username === 'admin' ||
      isUserAllSites(currentUser);

    if (
      updates.approvalStage !== undefined &&
      (!updates.approvalStage || !PROJECT_APPROVAL_STAGES.includes(updates.approvalStage))
    ) {
      throw new Error(
        'APPROVED_PROJECT_ONLY: Only projects in "Approved", "Passed", or "Ready to Implement" stage are permitted.'
      );
    }
    if (updates.referenceNo !== undefined && updates.referenceNo.trim().length < 2) {
      throw new Error('REFERENCE_REQUIRED: Official Reference / Approval No is mandatory.');
    }

    if (!isAllSitesProjectAdmin) {
      const existingSiteId = resolveProjectEffectiveSiteId(existingProj);
      if (!existingSiteId || existingSiteId === 'ALL_AREAS') {
        throw new Error(
          'BRANCH_SCOPE_RESTRICTED: Only Central / All-Site Admins can modify ALL AREAS or unassigned global projects.'
        );
      }
      assertPermission('site-operation', existingSiteId);

      if (updates.siteId !== undefined) {
        if (!updates.siteId || updates.siteId === 'ALL_AREAS') {
          throw new Error(
            'BRANCH_SCOPE_RESTRICTED: Branch users can only assign projects to their own accessible Site Branch.'
          );
        }
        assertPermission('site-operation', updates.siteId);
      }
    }

    // Hard Lock: Step 5 (INVOICED_CLOSED) is strictly locked for FOC-linked projects until Step 4 (EXCESS_RETURNED) is completed
    if (updates.reconciliationStage === 'INVOICED_CLOSED') {
      const targetProj = projects.find((p) => p.id === id);
      const rootCheckId = targetProj?.parentProjectId || id;
      const hasFocLinked = clientFreeIssues.some(
        (v) => !v.isDeleted && (v.projectId === id || v.projectId === rootCheckId || v.parentProjectId === rootCheckId)
      );
      const alreadyResolvedOrClosed =
        targetProj?.reconciliationStage === 'EXCESS_RETURNED' ||
        targetProj?.reconciliationStage === 'INVOICED_CLOSED' ||
        targetProj?.focReconciliation?.status === 'Reconciliation Completed';
      if (hasFocLinked && !alreadyResolvedOrClosed) {
        throw new Error(
          'STEP_4_REQUIRED: Complete Step 4 (Excess Resolved) before marking this Client FOC project as Invoiced / Closed.'
        );
      }
    }

    const activeTenantId = currentTenantIdRef.current || currentTenantId;
    const nowIso = new Date().toISOString();
    setProjects((prev) => {
      const updated = prev.map((p) => {
        if (p.id === id) {
          const didStageChange =
            updates.reconciliationStage !== undefined &&
            updates.reconciliationStage !== p.reconciliationStage;
          return {
            ...p,
            ...updates,
            ...(didStageChange
              ? { stageUpdatedAt: updates.stageUpdatedAt || nowIso }
              : {}),
            updatedAt: nowIso,
          };
        }
        if (p.parentProjectId === id) {
          return {
            ...p,
            parentProjectCode: updates.projectId !== undefined ? updates.projectId : p.parentProjectCode,
            parentProjectName: updates.projectName !== undefined ? updates.projectName : p.parentProjectName,
            updatedAt: nowIso,
          };
        }
        return p;
      });
      saveTenantData(activeTenantId, 'projects', updated);
      const isMaster = activeTenantId === DEFAULT_TENANT.id || activeTenantId === 'tenant-apex-main';
      if (isMaster) {
        writeProjectsToFirebase(updated).catch(console.warn);
      }
      return updated;
    });
    // If project section/type, name, or parent main project is changed, update existing usages cleanly without any data loss
    if (
      updates.projectTypeId !== undefined ||
      updates.projectTypeName !== undefined ||
      updates.projectName !== undefined ||
      updates.parentProjectId !== undefined ||
      updates.parentProjectName !== undefined
    ) {
      setProjectUsages((prev) => {
        const next = prev.map((pu) =>
          pu.projectId === id
            ? {
                ...pu,
                projectTypeId: updates.projectTypeId !== undefined ? updates.projectTypeId : pu.projectTypeId,
                projectTypeName: updates.projectTypeName !== undefined ? updates.projectTypeName : pu.projectTypeName,
                projectName: updates.projectName !== undefined ? updates.projectName : pu.projectName,
                parentProjectId: updates.parentProjectId !== undefined ? updates.parentProjectId : pu.parentProjectId,
                parentProjectName: updates.parentProjectName !== undefined ? updates.parentProjectName : pu.parentProjectName,
                updatedAt: nowIso,
              }
            : pu
        );
        saveTenantData(activeTenantId, 'projectUsages', next);
        return next;
      });
    }
    const proj = projects.find((p) => p.id === id);
    addAuditLog(
      'PROJECT_CREATED',
      updates.projectId || proj?.projectId || id,
      'Project Office',
      `Updated project profile: ${updates.projectName || proj?.projectName} (${updates.projectId || proj?.projectId})`
    );
  };

  // Project Types / Sections CRUD & Templates (Main Admin Only)
  const addProjectType = (
    data: Omit<ProjectType, 'id' | 'createdAt' | 'isDeleted'>
  ): ProjectType => {
    if (!isSuperAdmin(currentUser?.role) && currentUser?.username !== 'admin') {
      throw new Error(
        'ADMIN_ONLY: Only Main Admin (Super Admin Central) can create Project Sections.'
      );
    }
    const normalizedNewName = (data.name || '').trim().toLowerCase();
    if (
      normalizedNewName &&
      projectTypes.some((pt) => !pt.isDeleted && (pt.name || '').trim().toLowerCase() === normalizedNewName)
    ) {
      throw new Error(`Project Section "${data.name.trim()}" already exists. Please use a unique section name.`);
    }
    const newPt: ProjectType = {
      ...data,
      id: `pt-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      templateItems: data.templateItems || [],
      createdAt: new Date().toISOString(),
      isDeleted: false,
    };
    setProjectTypes((prev) => {
      const next = [...prev, newPt];
      saveTenantData(currentTenantIdRef.current, 'projectTypes', next);
      return next;
    });
    addAuditLog(
      'PROJECT_CREATED',
      newPt.id,
      'Project Office',
      `Created Project Section: "${newPt.name}"`
    );
    return newPt;
  };

  const updateProjectType = (id: string, updates: Partial<ProjectType>) => {
    if (!isSuperAdmin(currentUser?.role) && currentUser?.username !== 'admin') {
      throw new Error(
        'ADMIN_ONLY: Only Main Admin (Super Admin Central) can edit Project Sections.'
      );
    }
    const nowIso = new Date().toISOString();
    setProjectTypes((prev) => {
      const next = prev.map((pt) => (pt.id === id ? { ...pt, ...updates, updatedAt: nowIso } : pt));
      saveTenantData(currentTenantIdRef.current, 'projectTypes', next);
      return next;
    });
    if (updates.name) {
      setProjects((prev) => {
        const next = prev.map((p) =>
          p.projectTypeId === id ? { ...p, projectTypeName: updates.name, updatedAt: nowIso } : p
        );
        saveTenantData(currentTenantIdRef.current, 'projects', next);
        return next;
      });
      setProjectUsages((prev) => {
        const next = prev.map((pu) =>
          pu.projectTypeId === id ? { ...pu, projectTypeName: updates.name, updatedAt: nowIso } : pu
        );
        saveTenantData(currentTenantIdRef.current, 'projectUsages', next);
        return next;
      });
    }
    addAuditLog(
      'PROJECT_UPDATED',
      id,
      'Project Office',
      `Updated Project Section: "${updates.name || id}"`
    );
  };

  const deleteProjectType = (id: string) => {
    if (!isSuperAdmin(currentUser?.role) && currentUser?.username !== 'admin') {
      throw new Error(
        'ADMIN_ONLY: Only Main Admin (Super Admin Central) can delete Project Sections.'
      );
    }
    const targetTenantId = currentTenantIdRef.current || activeTenantId;
    markTenantRecordsDeleted(targetTenantId, [id]);
    setProjectTypes((prev) => {
      const next = prev.filter((pt) => pt.id !== id);
      saveTenantData(targetTenantId, 'projectTypes', next);
      return next;
    });
    addAuditLog(
      'PROJECT_DELETED',
      id,
      'Project Office',
      `Deleted Project Section ID: ${id}`
    );
  };

  const saveProjectTypeTemplate = (
    projectTypeId: string,
    templateItems: ProjectTypeTemplateItem[]
  ) => {
    if (!isSuperAdmin(currentUser?.role) && currentUser?.username !== 'admin') {
      throw new Error(
        'ADMIN_ONLY: Only Main Admin (Super Admin Central) can edit Project Section Material Templates.'
      );
    }
    const nowIso = new Date().toISOString();
    setProjectTypes((prev) => {
      const next = prev.map((pt) =>
        pt.id === projectTypeId ? { ...pt, templateItems, updatedAt: nowIso } : pt
      );
      saveTenantData(currentTenantIdRef.current, 'projectTypes', next);
      return next;
    });
    const pt = projectTypes.find((p) => p.id === projectTypeId);
    addAuditLog(
      'TEMPLATE_UPDATED',
      projectTypeId,
      'Project Office',
      `Updated Material Template for Section "${pt?.name || projectTypeId}" (${templateItems.length} items)`
    );
  };

  // Soft Delete Mechanism (is_deleted = true, deleted_at, deleted_by)
  const softDeleteItem = (id: string) => {
    assertPermission('procurement-admin');
    const itm = items.find((i) => i.id === id);
    const flowLock = getItemFlowLockStatus(id);
    if (flowLock.isLocked) {
      throw new Error(
        `ITEM_FLOW_LOCKED: Cannot delete item "${itm?.itemCode || id}${itm?.itemName ? ` - ${itm.itemName}` : ''}" because stock/transaction flow has already started (${flowLock.summaryText}).`
      );
    }
    const timestamp = new Date().toISOString();
    const deletedBy = actorDisplayName;
    const activeTenantId = currentTenantIdRef.current || currentTenantId;
    setItems((prev) => {
      const updated = prev.map((i) =>
        i.id === id ? { ...i, isDeleted: true, deletedAt: timestamp, deletedBy, updatedAt: timestamp } : i
      );
      saveTenantData(activeTenantId, 'items', updated);
      const isMaster = activeTenantId === DEFAULT_TENANT.id || activeTenantId === 'tenant-apex-main';
      if (isMaster) {
        writeItemsToFirebase(updated).catch(console.warn);
      }
      return updated;
    });
    addAuditLog(
      'MASTER_ITEM_SOFT_DELETED',
      itm?.itemCode || id,
      'Main Central Warehouse',
      `Moved item ${itm?.itemCode} (${itm?.itemName}) to Recycle Bin`,
      itm?.itemCode
    );
  };

  const softDeleteSite = (id: string) => {
    assertPermission('central-admin');
    const timestamp = new Date().toISOString();
    const deletedBy = actorDisplayName;
    const activeTenantId = currentTenantIdRef.current || currentTenantId;
    const isMaster = activeTenantId === DEFAULT_TENANT.id || activeTenantId === 'tenant-apex-main';

    const targetSite = sites.find((s) => s.id === id);
    if (!targetSite || targetSite.isMainWarehouse) {
      throw new Error('SITE_ACTIVITY_LOCKED: Central HQ Main Warehouse cannot be deleted.');
    }

    const activeChildSubSites = sites.filter((s) => !s.isDeleted && s.parentSiteId === id);
    if (activeChildSubSites.length > 0) {
      throw new Error(
        `SUBSITES_EXIST: Cannot delete "${targetSite.name}" while ${activeChildSubSites.length} active Sub-Site Branch(es) depend on it. Remove or reassign those Sub-Sites first.`
      );
    }

    const deletionLock = getSiteDeletionLockStatus(id);
    if (deletionLock.isLocked) {
      throw new Error(
        `SITE_ACTIVITY_LOCKED: Cannot delete "${targetSite.name}" because operational records exist (${deletionLock.summaryText}). Only completely unused branches with no registered projects, stock, teams, or issues can be deleted.`
      );
    }

    setSites((prev) => {
      const updated = prev.map((s) =>
        s.id === id ? { ...s, isDeleted: true, deletedAt: timestamp, deletedBy, updatedAt: timestamp } : s
      );
      saveTenantData(activeTenantId, 'sites', updated);
      if (isMaster) {
        writeSitesToFirebase(updated).catch(console.warn);
      }
      return updated;
    });

    // Remove deleted site from non-all-site users' siteIds so stale site references never linger
    setUsers((prevUsers) => {
      let changed = false;
      const updatedUsers = prevUsers.map((u) => {
        if (u.isDeleted || isUserAllSites(u)) return u;
        const remaining = getUserAssignedSiteIds(u, sites).filter((sid) => sid !== id);
        const prevIds = getUserAssignedSiteIds(u, sites);
        if (remaining.length === prevIds.length && u.siteId !== id) return u;
        changed = true;
        const remainingSupIds = new Set<string>(
          sites
            .filter(
              (st) =>
                !st.isDeleted &&
                st.id !== id &&
                (st.supervisorUserId === u.id ||
                  (!st.supervisorUserId &&
                    (st.supervisorName || '').trim().toLowerCase() === u.fullName.trim().toLowerCase()))
            )
            .map((st) => st.id)
        );
        const nextUser: User = {
          ...u,
          siteId: remaining[0] || 'unassigned',
          siteIds: remaining.length > 0 ? remaining : ['unassigned'],
          siteAssignmentHistory: computeNextUserSiteAssignmentHistory({
            prevUser: u,
            nextIsAllSites: false,
            nextSpecificSiteIds: remaining,
            nextSupervisedSiteIds: remainingSupIds,
            nextUserRole: u.role,
            allSites: sites,
            effectiveIso: timestamp,
            actorName: deletedBy,
          }),
          updatedAt: timestamp,
        };
        if (currentUser?.id === u.id) setCurrentUser(nextUser);
        if (authUser?.id === u.id) setAuthUser(nextUser);
        return nextUser;
      });
      if (changed) {
        saveTenantData(activeTenantId, 'users', updatedUsers);
        if (isMaster) {
          writeUsersToFirebase(updatedUsers).catch(console.warn);
        }
        return updatedUsers;
      }
      return prevUsers;
    });

    const site = sites.find((s) => s.id === id);
    addAuditLog(
      'MASTER_SITE_SOFT_DELETED',
      site?.name || id,
      site?.name || 'Site',
      `Moved site branch "${site?.name}" to Recycle Bin`
    );
  };

  const softDeleteUser = (id: string) => {
    assertPermission('central-admin');
    const timestamp = new Date().toISOString();
    const deletedBy = actorDisplayName;
    const activeTenantId = currentTenantIdRef.current || currentTenantId;
    const isMaster = activeTenantId === DEFAULT_TENANT.id || activeTenantId === 'tenant-apex-main';
    const targetUser = users.find((u) => u.id === id);

    setUsers((prev) => {
      const updated = prev.map((u) =>
        u.id === id ? { ...u, isDeleted: true, deletedAt: timestamp, deletedBy, updatedAt: timestamp } : u
      );
      saveTenantData(activeTenantId, 'users', updated);
      if (isMaster) {
        writeUsersToFirebase(updated).catch(console.warn);
      }
      return updated;
    });

    // Clear deleted user from any site supervisor slot
    if (targetUser) {
      const targetNameLower = targetUser.fullName.trim().toLowerCase();
      setSites((prevSites) => {
        let siteChanged = false;
        const updatedSites = prevSites.map((s) => {
          if (s.isDeleted) return s;
          if (
            s.supervisorUserId === id ||
            (!s.supervisorUserId && (s.supervisorName || '').trim().toLowerCase() === targetNameLower)
          ) {
            siteChanged = true;
            return {
              ...s,
              supervisorName: 'Unassigned',
              supervisorUserId: '',
              supervisorHistory: computeNextSiteSupervisorHistory({
                oldSite: s,
                nextSupervisorName: 'Unassigned',
                nextSupervisorUserId: '',
                effectiveIso: timestamp,
                actorName: deletedBy,
              }),
              updatedAt: timestamp,
            };
          }
          return s;
        });
        if (siteChanged) {
          saveTenantData(activeTenantId, 'sites', updatedSites);
          if (isMaster) {
            writeSitesToFirebase(updatedSites).catch(console.warn);
          }
          return updatedSites;
        }
        return prevSites;
      });
    }

    addAuditLog(
      'MASTER_USER_SOFT_DELETED',
      targetUser?.username || id,
      'All Sites',
      `Moved user account "${targetUser?.fullName}" to Recycle Bin`
    );
  };

  const softDeleteTeam = (id: string) => {
    if (!isSuperAdmin(currentUser?.role) && currentUser?.username !== 'admin') {
      throw new Error('ADMIN_ONLY: Only Main Admin (Super Admin Central) can delete field teams.');
    }
    const timestamp = new Date().toISOString();
    const deletedBy = actorDisplayName;
    const activeTenantId = currentTenantIdRef.current || currentTenantId;
    setTeams((prev) => {
      const updated = prev.map((t) =>
        t.id === id
          ? { ...t, isDeleted: true, deletedAt: timestamp, deletedBy, updatedAt: timestamp }
          : t
      );
      saveTenantData(activeTenantId, 'teams', updated);
      const isMaster = activeTenantId === DEFAULT_TENANT.id || activeTenantId === 'tenant-apex-main';
      if (isMaster) {
        writeTeamsToFirebase(updated).catch(console.warn);
      }
      return updated;
    });
    const team = teams.find((t) => t.id === id);
    addAuditLog(
      'MASTER_TEAM_SOFT_DELETED',
      team?.teamName || id,
      'Field Base',
      `Moved field team "${team?.teamName}" to Recycle Bin`
    );
  };

  const softDeleteProject = (id: string) => {
    assertPermission('write');
    const proj = projects.find((p) => p.id === id);
    const isAllSitesProjectAdmin =
      isCentralOrAllSiteAdmin(currentUser?.role) ||
      currentUser?.username === 'admin' ||
      isUserAllSites(currentUser);
    if (!isAllSitesProjectAdmin) {
      const targetSiteId = resolveProjectEffectiveSiteId(proj);
      if (!targetSiteId || targetSiteId === 'ALL_AREAS') {
        throw new Error(
          'BRANCH_SCOPE_RESTRICTED: Only Central / All-Site Admins can delete ALL AREAS or unassigned global projects.'
        );
      }
      assertPermission('site-operation', targetSiteId);
    }
    const timestamp = new Date().toISOString();
    const deletedBy = actorDisplayName;
    const activeTenantId = currentTenantIdRef.current || currentTenantId;
    setProjects((prev) => {
      const updated = prev.map((p) =>
        p.id === id ? { ...p, isDeleted: true, deletedAt: timestamp, deletedBy, updatedAt: timestamp } : p
      );
      saveTenantData(activeTenantId, 'projects', updated);
      const isMaster = activeTenantId === DEFAULT_TENANT.id || activeTenantId === 'tenant-apex-main';
      if (isMaster) {
        writeProjectsToFirebase(updated).catch(console.warn);
      }
      return updated;
    });
    addAuditLog(
      'PROJECT_CREATED',
      proj?.projectId || id,
      'Project Office',
      `Moved project "${proj?.projectName}" to Recycle Bin`
    );
  };

  // Bulk Soft Delete (atomic batch updates to avoid race conditions and stale parent/child checks)
  const bulkSoftDeleteItems = (ids: string[]) => {
    assertPermission('procurement-admin');
    if (!ids || ids.length === 0) return;
    for (const id of ids) {
      const flowLock = getItemFlowLockStatus(id);
      if (flowLock.isLocked) {
        const itm = items.find((i) => i.id === id);
        throw new Error(
          `ITEM_FLOW_LOCKED: Cannot delete item "${itm?.itemCode || id}${itm?.itemName ? ` - ${itm.itemName}` : ''}" because stock/transaction flow has already started (${flowLock.summaryText}).`
        );
      }
    }
    const idSet = new Set(ids);
    const timestamp = new Date().toISOString();
    const deletedBy = actorDisplayName;
    const activeTenantId = currentTenantIdRef.current || currentTenantId;
    const isMaster = activeTenantId === DEFAULT_TENANT.id || activeTenantId === 'tenant-apex-main';
    setItems((prev) => {
      const updated = prev.map((i) =>
        idSet.has(i.id)
          ? { ...i, isDeleted: true, deletedAt: timestamp, deletedBy, updatedAt: timestamp }
          : i
      );
      saveTenantData(activeTenantId, 'items', updated);
      if (isMaster) {
        writeItemsToFirebase(updated).catch(console.warn);
      }
      return updated;
    });
    addAuditLog(
      'MASTER_ITEM_SOFT_DELETED',
      `BULK-${ids.length}`,
      'Main Central Warehouse',
      `Moved ${ids.length} master item(s) to Recycle Bin`
    );
  };

  const bulkSoftDeleteSites = (ids: string[]) => {
    assertPermission('central-admin');
    if (!ids || ids.length === 0) return;
    const idSet = new Set(ids);
    const removableIds = new Set<string>();
    for (const id of ids) {
      const site = sites.find((s) => s.id === id);
      if (!site || site.isMainWarehouse) continue;
      const unremovedChildren = sites.filter(
        (s) => !s.isDeleted && s.parentSiteId === id && !idSet.has(s.id)
      );
      if (unremovedChildren.length > 0) {
        throw new Error(
          `SUBSITES_EXIST: Cannot delete "${site.name}" while active Sub-Sites (${unremovedChildren.map((c) => c.name).join(', ')}) depend on it.`
        );
      }
      const deletionLock = getSiteDeletionLockStatus(id);
      if (deletionLock.isLocked) {
        throw new Error(
          `SITE_ACTIVITY_LOCKED: Cannot delete "${site.name}" because operational records exist (${deletionLock.summaryText}). Only completely unused branches can be deleted.`
        );
      }
      removableIds.add(id);
    }
    if (removableIds.size === 0) return;

    const timestamp = new Date().toISOString();
    const deletedBy = actorDisplayName;
    const activeTenantId = currentTenantIdRef.current || currentTenantId;
    const isMaster = activeTenantId === DEFAULT_TENANT.id || activeTenantId === 'tenant-apex-main';

    setSites((prev) => {
      const updated = prev.map((s) =>
        removableIds.has(s.id)
          ? { ...s, isDeleted: true, deletedAt: timestamp, deletedBy, updatedAt: timestamp }
          : s
      );
      saveTenantData(activeTenantId, 'sites', updated);
      if (isMaster) {
        writeSitesToFirebase(updated).catch(console.warn);
      }
      return updated;
    });

    setUsers((prevUsers) => {
      let changed = false;
      const updatedUsers = prevUsers.map((u) => {
        if (u.isDeleted || isUserAllSites(u)) return u;
        const prevIds = getUserAssignedSiteIds(u, sites);
        const remaining = prevIds.filter((sid) => !removableIds.has(sid));
        if (remaining.length === prevIds.length && !removableIds.has(u.siteId)) return u;
        changed = true;
        const remainingSupIds = new Set<string>(
          sites
            .filter(
              (st) =>
                !st.isDeleted &&
                !removableIds.has(st.id) &&
                (st.supervisorUserId === u.id ||
                  (!st.supervisorUserId &&
                    (st.supervisorName || '').trim().toLowerCase() === u.fullName.trim().toLowerCase()))
            )
            .map((st) => st.id)
        );
        const nextUser: User = {
          ...u,
          siteId: remaining[0] || 'unassigned',
          siteIds: remaining.length > 0 ? remaining : ['unassigned'],
          siteAssignmentHistory: computeNextUserSiteAssignmentHistory({
            prevUser: u,
            nextIsAllSites: false,
            nextSpecificSiteIds: remaining,
            nextSupervisedSiteIds: remainingSupIds,
            nextUserRole: u.role,
            allSites: sites,
            effectiveIso: timestamp,
            actorName: deletedBy,
          }),
          updatedAt: timestamp,
        };
        if (currentUser?.id === u.id) setCurrentUser(nextUser);
        if (authUser?.id === u.id) setAuthUser(nextUser);
        return nextUser;
      });
      if (changed) {
        saveTenantData(activeTenantId, 'users', updatedUsers);
        if (isMaster) {
          writeUsersToFirebase(updatedUsers).catch(console.warn);
        }
        return updatedUsers;
      }
      return prevUsers;
    });

    addAuditLog(
      'MASTER_SITE_SOFT_DELETED',
      `BULK-${removableIds.size}`,
      'All Sites',
      `Moved ${removableIds.size} site branch(es) to Recycle Bin`
    );
  };

  const bulkSoftDeleteUsers = (ids: string[]) => {
    assertPermission('central-admin');
    if (!ids || ids.length === 0) return;
    const idSet = new Set(ids);
    const timestamp = new Date().toISOString();
    const deletedBy = actorDisplayName;
    const activeTenantId = currentTenantIdRef.current || currentTenantId;
    const isMaster = activeTenantId === DEFAULT_TENANT.id || activeTenantId === 'tenant-apex-main';
    const deletedNamesLower = new Set(
      users
        .filter((u) => idSet.has(u.id))
        .map((u) => u.fullName.trim().toLowerCase())
    );

    setUsers((prev) => {
      const updated = prev.map((u) =>
        idSet.has(u.id)
          ? { ...u, isDeleted: true, deletedAt: timestamp, deletedBy, updatedAt: timestamp }
          : u
      );
      saveTenantData(activeTenantId, 'users', updated);
      if (isMaster) {
        writeUsersToFirebase(updated).catch(console.warn);
      }
      return updated;
    });

    setSites((prevSites) => {
      let siteChanged = false;
      const updatedSites = prevSites.map((s) => {
        if (s.isDeleted) return s;
        if (
          (s.supervisorUserId && idSet.has(s.supervisorUserId)) ||
          (!s.supervisorUserId && deletedNamesLower.has((s.supervisorName || '').trim().toLowerCase()))
        ) {
          siteChanged = true;
          return {
            ...s,
            supervisorName: 'Unassigned',
            supervisorUserId: '',
            supervisorHistory: computeNextSiteSupervisorHistory({
              oldSite: s,
              nextSupervisorName: 'Unassigned',
              nextSupervisorUserId: '',
              effectiveIso: timestamp,
              actorName: deletedBy,
            }),
            updatedAt: timestamp,
          };
        }
        return s;
      });
      if (siteChanged) {
        saveTenantData(activeTenantId, 'sites', updatedSites);
        if (isMaster) {
          writeSitesToFirebase(updatedSites).catch(console.warn);
        }
        return updatedSites;
      }
      return prevSites;
    });

    addAuditLog(
      'MASTER_USER_SOFT_DELETED',
      `BULK-${ids.length}`,
      'All Sites',
      `Moved ${ids.length} user account(s) to Recycle Bin`
    );
  };
  const bulkSoftDeleteTeams = (ids: string[]) => {
    if (!isSuperAdmin(currentUser?.role) && currentUser?.username !== 'admin') {
      throw new Error('ADMIN_ONLY: Only Main Admin (Super Admin Central) can delete field teams.');
    }
    if (!ids || ids.length === 0) return;
    const idSet = new Set(ids);
    const timestamp = new Date().toISOString();
    const deletedBy = actorDisplayName;
    const activeTenantId = currentTenantIdRef.current || currentTenantId;
    setTeams((prev) => {
      const updated = prev.map((t) =>
        idSet.has(t.id)
          ? { ...t, isDeleted: true, deletedAt: timestamp, deletedBy, updatedAt: timestamp }
          : t
      );
      saveTenantData(activeTenantId, 'teams', updated);
      const isMaster = activeTenantId === DEFAULT_TENANT.id || activeTenantId === 'tenant-apex-main';
      if (isMaster) {
        writeTeamsToFirebase(updated).catch(console.warn);
      }
      return updated;
    });
    addAuditLog(
      'MASTER_TEAM_SOFT_DELETED',
      `BULK-${ids.length}`,
      'Field Base',
      `Moved ${ids.length} field team(s) to Recycle Bin`
    );
  };

  // Recycle Bin Listing
  const recycleBinItems = useMemo<RecycleBinItem[]>(() => {
    const list: RecycleBinItem[] = [];

    items
      .filter((i) => i.isDeleted)
      .forEach((i) => {
        list.push({
          id: i.id,
          type: 'item',
          title: `[${i.itemCode}] ${i.itemName}`,
          subtitle: `Category: ${i.category} · Unit: ${i.unit}`,
          deletedAt: i.deletedAt || new Date().toISOString(),
          deletedBy: i.deletedBy || 'Administrator',
          originalData: i,
        });
      });

    sites
      .filter((s) => s.isDeleted)
      .forEach((s) => {
        list.push({
          id: s.id,
          type: 'site',
          title: s.name,
          subtitle: `Location: ${s.location} · Supervisor: ${s.supervisorName}`,
          deletedAt: s.deletedAt || new Date().toISOString(),
          deletedBy: s.deletedBy || 'Administrator',
          originalData: s,
        });
      });

    users
      .filter((u) => u.isDeleted)
      .forEach((u) => {
        list.push({
          id: u.id,
          type: 'user',
          title: `${u.fullName} (@${u.username})`,
          subtitle: `Role: ${u.role}`,
          deletedAt: u.deletedAt || new Date().toISOString(),
          deletedBy: u.deletedBy || 'Administrator',
          originalData: u,
        });
      });

    teams
      .filter((t) => t.isDeleted)
      .forEach((t) => {
        list.push({
          id: t.id,
          type: 'team',
          title: t.teamName,
          subtitle: `Lead: ${t.teamLeaderName} · Crew: ${t.crewSize}`,
          deletedAt: t.deletedAt || new Date().toISOString(),
          deletedBy: t.deletedBy || 'Administrator',
          originalData: t,
        });
      });

    projects
      .filter((p) => p.isDeleted)
      .forEach((p) => {
        list.push({
          id: p.id,
          type: 'project',
          title: `[${p.projectId}] ${p.projectName}`,
          subtitle: `District: ${p.district || 'N/A'} · Sub-Area: ${p.subArea || 'N/A'} · Ref: ${p.referenceNo || 'N/A'}`,
          deletedAt: p.deletedAt || new Date().toISOString(),
          deletedBy: p.deletedBy || 'Administrator',
          originalData: p,
        });
      });

    // Sort newest deletion first
    list.sort((a, b) => new Date(b.deletedAt).getTime() - new Date(a.deletedAt).getTime());
    return list;
  }, [items, sites, users, teams, projects]);

  const recycleBinCount = recycleBinItems.length;

  // Restore Mechanism
  const restoreItem = (id: string) => {
    assertPermission('central-admin');
    const activeTenantId = currentTenantIdRef.current || currentTenantId;
    const timestamp = new Date().toISOString();
    unmarkTenantRecordDeleted(activeTenantId, id);
    setItems((prev) => {
      const updated = prev.map((i) =>
        i.id === id ? { ...i, isDeleted: false, deletedAt: undefined, deletedBy: undefined, updatedAt: timestamp } : i
      );
      saveTenantData(activeTenantId, 'items', updated);
      const isMaster = activeTenantId === DEFAULT_TENANT.id || activeTenantId === 'tenant-apex-main';
      if (isMaster) {
        writeItemsToFirebase(updated).catch(console.warn);
      }
      return updated;
    });
    const itm = items.find((i) => i.id === id);
    addAuditLog(
      'MASTER_ITEM_RESTORED',
      itm?.itemCode || id,
      'Main Central Warehouse',
      `Restored item ${itm?.itemCode} from Recycle Bin back to active catalog`,
      itm?.itemCode
    );
  };

  const restoreSite = (id: string) => {
    assertPermission('central-admin');
    const activeTenantId = currentTenantIdRef.current || currentTenantId;
    const timestamp = new Date().toISOString();
    const site = sites.find((s) => s.id === id);
    const isMaster = activeTenantId === DEFAULT_TENANT.id || activeTenantId === 'tenant-apex-main';
    if (!isMaster && site && !site.isMainWarehouse) {
      const targetTenant = tenantsRef.current.find((t) => t.id === activeTenantId) || currentTenant;
      const quota = getTenantBranchQuotaSummary(targetTenant, sites, platformPricing);
      if (quota.activeBranchCount >= quota.maxAllowedBranches) {
        throw new Error(
          `BRANCH_QUOTA_REACHED: Cannot restore "${site.name}" because you are at your limit of ${quota.maxAllowedBranches} Site Branches. Add extra site slots (+$${quota.extraSiteMonthlyPrice.toFixed(2)}/mo each) or archive another site first.`
        );
      }
    }
    unmarkTenantRecordDeleted(activeTenantId, id);
    setSites((prev) => {
      const updated = prev.map((s) =>
        s.id === id ? { ...s, isDeleted: false, deletedAt: undefined, deletedBy: undefined, updatedAt: timestamp } : s
      );
      saveTenantData(activeTenantId, 'sites', updated);
      if (isMaster) {
        writeSitesToFirebase(updated).catch(console.warn);
      }
      return updated;
    });
    addAuditLog(
      'MASTER_SITE_RESTORED',
      site?.name || id,
      site?.name || 'Site',
      `Restored site branch "${site?.name}" from Recycle Bin back to active sites`
    );
  };

  const restoreUser = (id: string) => {
    assertPermission('central-admin');
    const activeTenantId = currentTenantIdRef.current || currentTenantId;
    const timestamp = new Date().toISOString();
    unmarkTenantRecordDeleted(activeTenantId, id);
    setUsers((prev) => {
      const updated = prev.map((u) =>
        u.id === id ? { ...u, isDeleted: false, deletedAt: undefined, deletedBy: undefined, updatedAt: timestamp } : u
      );
      saveTenantData(activeTenantId, 'users', updated);
      const isMaster = activeTenantId === DEFAULT_TENANT.id || activeTenantId === 'tenant-apex-main';
      if (isMaster) {
        writeUsersToFirebase(updated).catch(console.warn);
      }
      return updated;
    });
    const user = users.find((u) => u.id === id);
    addAuditLog(
      'MASTER_USER_RESTORED',
      user?.username || id,
      'All Sites',
      `Restored user "${user?.fullName}" from Recycle Bin`
    );
  };

  const restoreTeam = (id: string) => {
    if (!isSuperAdmin(currentUser?.role) && currentUser?.username !== 'admin') {
      throw new Error('ADMIN_ONLY: Only Main Admin (Super Admin Central) can restore field teams.');
    }
    const activeTenantId = currentTenantIdRef.current || currentTenantId;
    const timestamp = new Date().toISOString();
    unmarkTenantRecordDeleted(activeTenantId, id);
    setTeams((prev) => {
      const updated = prev.map((t) =>
        t.id === id
          ? { ...t, isDeleted: false, deletedAt: undefined, deletedBy: undefined, updatedAt: timestamp }
          : t
      );
      saveTenantData(activeTenantId, 'teams', updated);
      const isMaster = activeTenantId === DEFAULT_TENANT.id || activeTenantId === 'tenant-apex-main';
      if (isMaster) {
        writeTeamsToFirebase(updated).catch(console.warn);
      }
      return updated;
    });
    const team = teams.find((t) => t.id === id);
    addAuditLog(
      'MASTER_TEAM_RESTORED',
      team?.teamName || id,
      'Field Base',
      `Restored field team "${team?.teamName}" from Recycle Bin`
    );
  };

  const restoreProject = (id: string) => {
    assertPermission('central-admin');
    const activeTenantId = currentTenantIdRef.current || currentTenantId;
    const timestamp = new Date().toISOString();
    unmarkTenantRecordDeleted(activeTenantId, id);
    setProjects((prev) => {
      const updated = prev.map((p) =>
        p.id === id ? { ...p, isDeleted: false, deletedAt: undefined, deletedBy: undefined, updatedAt: timestamp } : p
      );
      saveTenantData(activeTenantId, 'projects', updated);
      const isMaster = activeTenantId === DEFAULT_TENANT.id || activeTenantId === 'tenant-apex-main';
      if (isMaster) {
        writeProjectsToFirebase(updated).catch(console.warn);
      }
      return updated;
    });
    const proj = projects.find((p) => p.id === id);
    addAuditLog(
      'PROJECT_CREATED',
      proj?.projectId || id,
      'Project Office',
      `Restored project "${proj?.projectName}" from Recycle Bin`
    );
  };

  const bulkRestore = (records: Array<{ id: string; type: RecycleEntityType }>) => {
    assertPermission('central-admin');
    if (!records || records.length === 0) return;
    const isMain = isSuperAdmin(currentUser?.role) || currentUser?.username === 'admin';
    const activeTenantId = currentTenantIdRef.current || currentTenantId;
    const isMaster = activeTenantId === DEFAULT_TENANT.id || activeTenantId === 'tenant-apex-main';
    const timestamp = new Date().toISOString();

    const itemIds = new Set(records.filter((r) => r.type === 'item').map((r) => r.id));
    const siteIds = new Set(records.filter((r) => r.type === 'site').map((r) => r.id));
    const userIds = new Set(records.filter((r) => r.type === 'user').map((r) => r.id));
    const teamIds = new Set(isMain ? records.filter((r) => r.type === 'team').map((r) => r.id) : []);
    const projectIds = new Set(records.filter((r) => r.type === 'project').map((r) => r.id));

    if (!isMaster && siteIds.size > 0) {
      const targetTenant = tenantsRef.current.find((t) => t.id === activeTenantId) || currentTenant;
      const quota = getTenantBranchQuotaSummary(targetTenant, sites, platformPricing);
      const nonMainToRestore = Array.from(siteIds).filter((sid) => {
        const s = sites.find((x) => x.id === sid);
        return Boolean(s && !s.isMainWarehouse && s.isDeleted);
      }).length;
      if (quota.activeBranchCount + nonMainToRestore > quota.maxAllowedBranches) {
        throw new Error(
          `BRANCH_QUOTA_REACHED: Cannot restore ${nonMainToRestore} Site Branch(es) because your limit is ${quota.maxAllowedBranches} active branches.`
        );
      }
    }

    const allIds = [...itemIds, ...siteIds, ...userIds, ...teamIds, ...projectIds];
    allIds.forEach((id) => unmarkTenantRecordDeleted(activeTenantId, id));

    if (itemIds.size > 0) {
      setItems((prev) => {
        const updated = prev.map((i) =>
          itemIds.has(i.id)
            ? { ...i, isDeleted: false, deletedAt: undefined, deletedBy: undefined, updatedAt: timestamp }
            : i
        );
        saveTenantData(activeTenantId, 'items', updated);
        if (isMaster) writeItemsToFirebase(updated).catch(console.warn);
        return updated;
      });
    }
    if (siteIds.size > 0) {
      setSites((prev) => {
        const updated = prev.map((s) =>
          siteIds.has(s.id)
            ? { ...s, isDeleted: false, deletedAt: undefined, deletedBy: undefined, updatedAt: timestamp }
            : s
        );
        saveTenantData(activeTenantId, 'sites', updated);
        if (isMaster) writeSitesToFirebase(updated).catch(console.warn);
        return updated;
      });
    }
    if (userIds.size > 0) {
      setUsers((prev) => {
        const updated = prev.map((u) =>
          userIds.has(u.id)
            ? { ...u, isDeleted: false, deletedAt: undefined, deletedBy: undefined, updatedAt: timestamp }
            : u
        );
        saveTenantData(activeTenantId, 'users', updated);
        if (isMaster) writeUsersToFirebase(updated).catch(console.warn);
        return updated;
      });
    }
    if (teamIds.size > 0) {
      setTeams((prev) => {
        const updated = prev.map((t) =>
          teamIds.has(t.id)
            ? { ...t, isDeleted: false, deletedAt: undefined, deletedBy: undefined, updatedAt: timestamp }
            : t
        );
        saveTenantData(activeTenantId, 'teams', updated);
        if (isMaster) writeTeamsToFirebase(updated).catch(console.warn);
        return updated;
      });
    }
    if (projectIds.size > 0) {
      setProjects((prev) => {
        const updated = prev.map((p) =>
          projectIds.has(p.id)
            ? { ...p, isDeleted: false, deletedAt: undefined, deletedBy: undefined, updatedAt: timestamp }
            : p
        );
        saveTenantData(activeTenantId, 'projects', updated);
        if (isMaster) writeProjectsToFirebase(updated).catch(console.warn);
        return updated;
      });
    }

    addAuditLog(
      'MASTER_ITEM_RESTORED',
      `BULK-${allIds.length}`,
      'Main Central Warehouse',
      `Restored ${allIds.length} record(s) from Recycle Bin.`
    );
  };

  // Permanent Delete Mechanism
  const permanentlyDeleteItem = (id: string) => {
    assertPermission('central-admin');
    const itm = items.find((i) => i.id === id);
    const flowLock = getItemFlowLockStatus(id);
    if (flowLock.isLocked) {
      throw new Error(
        `ITEM_FLOW_LOCKED: Cannot permanently delete item "${itm?.itemCode || id}" while transactions exist (${flowLock.summaryText}).`
      );
    }
    const activeTenantId = currentTenantIdRef.current || currentTenantId;
    markTenantRecordsDeleted(activeTenantId, [id]);
    setItems((prev) => {
      const updated = prev.filter((i) => i.id !== id);
      saveTenantData(activeTenantId, 'items', updated);
      const isMaster = activeTenantId === DEFAULT_TENANT.id || activeTenantId === 'tenant-apex-main';
      if (isMaster) {
        writeItemsToFirebase(updated).catch(console.warn);
      }
      return updated;
    });
    if (itm?.imageUrl) {
      const remainingRefs = new Set<string>(
        items
          .filter((i) => i.id !== id)
          .map((i) => i.imageUrl)
          .filter((u): u is string => Boolean(u))
      );
      cleanupUnusedR2Urls([itm.imageUrl], remainingRefs, activeTenantId);
    }
    addAuditLog(
      'MASTER_ITEM_PERMANENTLY_DELETED',
      itm?.itemCode || id,
      'Main Central Warehouse',
      `Permanently wiped item ${itm?.itemCode} from database`,
      itm?.itemCode
    );
  };

  const permanentlyDeleteSite = (id: string) => {
    assertPermission('central-admin');
    const site = sites.find((s) => s.id === id);
    if (site?.isMainWarehouse) return;
    if (site) {
      const deletionLock = getSiteDeletionLockStatus(id);
      if (deletionLock.isLocked) {
        throw new Error(
          `SITE_ACTIVITY_LOCKED: Cannot permanently delete "${site.name}" because operational records are linked to it (${deletionLock.summaryText}).`
        );
      }
    }
    const activeTenantId = currentTenantIdRef.current || currentTenantId;
    const isMaster = activeTenantId === DEFAULT_TENANT.id || activeTenantId === 'tenant-apex-main';
    const nowIso = new Date().toISOString();

    markTenantRecordsDeleted(activeTenantId, [id]);

    setSites((prev) => {
      const updated = sanitizeTenantSites(
        activeTenantId,
        prev.filter((s) => s.id !== id),
        tenantsRef.current
      );
      saveTenantData(activeTenantId, 'sites', updated);
      if (isMaster) {
        writeSitesToFirebase(updated).catch(console.warn);
      }
      return updated;
    });

    setUsers((prevUsers) => {
      let changed = false;
      const updatedUsers = prevUsers.map((u) => {
        if (isUserAllSites(u)) return u;
        const remaining = getUserAssignedSiteIds(u, sites).filter((sid) => sid !== id);
        if (!Array.isArray(u.siteIds) && u.siteId !== id) return u;
        if (Array.isArray(u.siteIds) && !u.siteIds.includes(id) && u.siteId !== id) return u;
        changed = true;
        return {
          ...u,
          siteId: remaining[0] || 'unassigned',
          siteIds: remaining.length > 0 ? remaining : ['unassigned'],
          updatedAt: nowIso,
        };
      });
      if (changed) {
        saveTenantData(activeTenantId, 'users', updatedUsers);
        if (isMaster) {
          writeUsersToFirebase(updatedUsers).catch(console.warn);
        }
        return updatedUsers;
      }
      return prevUsers;
    });

    addAuditLog(
      'MASTER_SITE_PERMANENTLY_DELETED',
      site?.name || id,
      site?.name || 'Site',
      `Permanently wiped site "${site?.name}" from database`
    );
  };

  const permanentlyDeleteUser = (id: string) => {
    assertPermission('central-admin');
    const user = users.find((u) => u.id === id);
    const activeTenantId = currentTenantIdRef.current || currentTenantId;
    const isMaster = activeTenantId === DEFAULT_TENANT.id || activeTenantId === 'tenant-apex-main';
    const nowIso = new Date().toISOString();

    // Record permanent deletion tombstone BEFORE state update so no listener or merge can ever resurrect this user
    markTenantRecordsDeleted(activeTenantId, [id]);

    setUsers((prev) => {
      const updated = prev.filter((u) => u.id !== id);
      saveTenantData(activeTenantId, 'users', updated);
      if (isMaster) {
        writeUsersToFirebase(updated).catch(console.warn);
      }
      return updated;
    });

    if (user) {
      const targetNameLower = user.fullName.trim().toLowerCase();
      setSites((prevSites) => {
        let siteChanged = false;
        const updatedSites = prevSites.map((s) => {
          if (
            s.supervisorUserId === id ||
            (!s.supervisorUserId && (s.supervisorName || '').trim().toLowerCase() === targetNameLower)
          ) {
            siteChanged = true;
            return { ...s, supervisorName: 'Unassigned', supervisorUserId: '', updatedAt: nowIso };
          }
          return s;
        });
        if (siteChanged) {
          saveTenantData(activeTenantId, 'sites', updatedSites);
          if (isMaster) {
            writeSitesToFirebase(updatedSites).catch(console.warn);
          }
          return updatedSites;
        }
        return prevSites;
      });
    }

    addAuditLog(
      'MASTER_USER_PERMANENTLY_DELETED',
      user?.username || id,
      'All Sites',
      `Permanently wiped user "${user?.fullName}" from database`
    );
  };

  const permanentlyDeleteTeam = (id: string) => {
    if (!isSuperAdmin(currentUser?.role) && currentUser?.username !== 'admin') {
      throw new Error('ADMIN_ONLY: Only Main Admin (Super Admin Central) can permanently delete field teams.');
    }
    const activeTenantId = currentTenantIdRef.current || currentTenantId;
    const team = teams.find((t) => t.id === id);

    markTenantRecordsDeleted(activeTenantId, [id]);

    setTeams((prev) => {
      const updated = prev.filter((t) => t.id !== id);
      saveTenantData(activeTenantId, 'teams', updated);
      const isMaster = activeTenantId === DEFAULT_TENANT.id || activeTenantId === 'tenant-apex-main';
      if (isMaster) {
        writeTeamsToFirebase(updated).catch(console.warn);
      }
      return updated;
    });
    addAuditLog(
      'MASTER_TEAM_PERMANENTLY_DELETED',
      team?.teamName || id,
      'Field Base',
      `Permanently wiped field team "${team?.teamName}" from database`
    );
  };

  const permanentlyDeleteProject = (id: string) => {
    assertPermission('central-admin');
    const activeTenantId = currentTenantIdRef.current || currentTenantId;
    markTenantRecordsDeleted(activeTenantId, [id]);
    const proj = projects.find((p) => p.id === id);
    setProjects((prev) => {
      const updated = prev.filter((p) => p.id !== id);
      saveTenantData(activeTenantId, 'projects', updated);
      const isMaster = activeTenantId === DEFAULT_TENANT.id || activeTenantId === 'tenant-apex-main';
      if (isMaster) {
        writeProjectsToFirebase(updated).catch(console.warn);
      }
      return updated;
    });
    addAuditLog(
      'RECORD_DELETED',
      proj?.projectId || id,
      'Project Office',
      `Permanently wiped project "${proj?.projectName}" from database`
    );
  };

  const bulkPermanentlyDelete = (records: Array<{ id: string; type: RecycleEntityType }>) => {
    assertPermission('central-admin');
    if (!records || records.length === 0) return;
    const isMain = isSuperAdmin(currentUser?.role) || currentUser?.username === 'admin';
    const activeTenantId = currentTenantIdRef.current || currentTenantId;
    const isMaster = activeTenantId === DEFAULT_TENANT.id || activeTenantId === 'tenant-apex-main';
    const nowIso = new Date().toISOString();

    const itemIds = new Set(records.filter((r) => r.type === 'item').map((r) => r.id));
    const siteIds = new Set(
      records
        .filter((r) => r.type === 'site')
        .map((r) => r.id)
        .filter((sid) => !sites.find((s) => s.id === sid)?.isMainWarehouse)
    );
    const userIds = new Set(records.filter((r) => r.type === 'user').map((r) => r.id));
    const teamIds = new Set(isMain ? records.filter((r) => r.type === 'team').map((r) => r.id) : []);
    const projectIds = new Set(records.filter((r) => r.type === 'project').map((r) => r.id));

    for (const id of itemIds) {
      const flowLock = getItemFlowLockStatus(id);
      if (flowLock.isLocked) {
        const itm = items.find((i) => i.id === id);
        throw new Error(
          `ITEM_FLOW_LOCKED: Cannot permanently delete item "${itm?.itemCode || id}" while transactions exist (${flowLock.summaryText}).`
        );
      }
    }
    for (const id of siteIds) {
      const site = sites.find((s) => s.id === id);
      if (site) {
        const deletionLock = getSiteDeletionLockStatus(id);
        if (deletionLock.isLocked) {
          throw new Error(
            `SITE_ACTIVITY_LOCKED: Cannot permanently delete "${site.name}" because operational records are linked to it (${deletionLock.summaryText}).`
          );
        }
      }
    }

    const allDeletedIds = [...itemIds, ...siteIds, ...userIds, ...teamIds, ...projectIds];
    if (allDeletedIds.length === 0) return;

    markTenantRecordsDeleted(activeTenantId, allDeletedIds);

    if (itemIds.size > 0) {
      const deletedItemUrls = items
        .filter((i) => itemIds.has(i.id))
        .map((i) => i.imageUrl);
      const remainingItemRefs = new Set<string>(
        items
          .filter((i) => !itemIds.has(i.id))
          .map((i) => i.imageUrl)
          .filter((u): u is string => Boolean(u))
      );
      setItems((prev) => {
        const updated = prev.filter((i) => !itemIds.has(i.id));
        saveTenantData(activeTenantId, 'items', updated);
        if (isMaster) writeItemsToFirebase(updated).catch(console.warn);
        return updated;
      });
      cleanupUnusedR2Urls(deletedItemUrls, remainingItemRefs, activeTenantId);
    }
    if (siteIds.size > 0 || userIds.size > 0) {
      const deletedUserNamesLower = new Set(
        users
          .filter((u) => userIds.has(u.id))
          .map((u) => u.fullName.trim().toLowerCase())
      );
      setSites((prev) => {
        const filtered = prev
          .filter((s) => !siteIds.has(s.id))
          .map((s) => {
            if (
              (s.supervisorUserId && userIds.has(s.supervisorUserId)) ||
              (!s.supervisorUserId && deletedUserNamesLower.has((s.supervisorName || '').trim().toLowerCase()))
            ) {
              return { ...s, supervisorName: 'Unassigned', supervisorUserId: '', updatedAt: nowIso };
            }
            return s;
          });
        const updated = sanitizeTenantSites(activeTenantId, filtered, tenantsRef.current);
        saveTenantData(activeTenantId, 'sites', updated);
        if (isMaster) writeSitesToFirebase(updated).catch(console.warn);
        return updated;
      });

      setUsers((prevUsers) => {
        const updatedUsers = prevUsers
          .filter((u) => !userIds.has(u.id))
          .map((u) => {
            if (isUserAllSites(u) || siteIds.size === 0) return u;
            const prevAssigned = getUserAssignedSiteIds(u, sites);
            const remaining = prevAssigned.filter((sid) => !siteIds.has(sid));
            if (remaining.length === prevAssigned.length && !siteIds.has(u.siteId)) return u;
            return {
              ...u,
              siteId: remaining[0] || 'unassigned',
              siteIds: remaining.length > 0 ? remaining : ['unassigned'],
              updatedAt: nowIso,
            };
          });
        saveTenantData(activeTenantId, 'users', updatedUsers);
        if (isMaster) writeUsersToFirebase(updatedUsers).catch(console.warn);
        return updatedUsers;
      });
    }
    if (teamIds.size > 0) {
      setTeams((prev) => {
        const updated = prev.filter((t) => !teamIds.has(t.id));
        saveTenantData(activeTenantId, 'teams', updated);
        if (isMaster) writeTeamsToFirebase(updated).catch(console.warn);
        return updated;
      });
    }
    if (projectIds.size > 0) {
      setProjects((prev) => {
        const updated = prev.filter((p) => !projectIds.has(p.id));
        saveTenantData(activeTenantId, 'projects', updated);
        if (isMaster) writeProjectsToFirebase(updated).catch(console.warn);
        return updated;
      });
    }

    addAuditLog(
      'MASTER_ITEM_PERMANENTLY_DELETED',
      `BULK-${allDeletedIds.length}`,
      'Main Central Warehouse',
      `Permanently wiped ${allDeletedIds.length} record(s) from database.`
    );
  };

  const emptyRecycleBin = () => {
    assertPermission('central-admin');
    const isMain = isSuperAdmin(currentUser?.role) || currentUser?.username === 'admin';
    const count = recycleBinItems.filter((r) => isMain || r.type !== 'team').length;
    const activeTenantId = currentTenantIdRef.current || currentTenantId;
    const lockedSiteIds = new Set(
      sites
        .filter((s) => s.isDeleted && (s.isMainWarehouse || getSiteDeletionLockStatus(s.id).isLocked))
        .map((s) => s.id)
    );
    const purgedIds = recycleBinItems
      .filter((r) => (isMain || r.type !== 'team') && !(r.type === 'site' && lockedSiteIds.has(r.id)))
      .map((r) => r.id);
    if (purgedIds.length > 0) {
      markTenantRecordsDeleted(activeTenantId, purgedIds);
    }

    const purgedItemUrls = items.filter((i) => i.isDeleted).map((i) => i.imageUrl);
    const remainingItemRefs = new Set<string>(
      items
        .filter((i) => !i.isDeleted)
        .map((i) => i.imageUrl)
        .filter((u): u is string => Boolean(u))
    );
    setItems((prev) => {
      const updated = prev.filter((i) => !i.isDeleted);
      saveTenantData(activeTenantId, 'items', updated);
      return updated;
    });
    cleanupUnusedR2Urls(purgedItemUrls, remainingItemRefs, activeTenantId);
    setSites((prev) => {
      const updated = sanitizeTenantSites(
        activeTenantId,
        prev.filter((s) => !s.isDeleted || lockedSiteIds.has(s.id)),
        tenantsRef.current
      );
      saveTenantData(activeTenantId, 'sites', updated);
      return updated;
    });
    setUsers((prev) => {
      const updated = prev.filter((u) => !u.isDeleted);
      saveTenantData(activeTenantId, 'users', updated);
      const isMaster = activeTenantId === DEFAULT_TENANT.id || activeTenantId === 'tenant-apex-main';
      if (isMaster) {
        writeUsersToFirebase(updated).catch(console.warn);
      }
      return updated;
    });
    if (isMain) {
      setTeams((prev) => {
        const updated = prev.filter((t) => !t.isDeleted);
        saveTenantData(activeTenantId, 'teams', updated);
        const isMaster = activeTenantId === DEFAULT_TENANT.id || activeTenantId === 'tenant-apex-main';
        if (isMaster) {
          writeTeamsToFirebase(updated).catch(console.warn);
        }
        return updated;
      });
    }
    setProjects((prev) => {
      const updated = prev.filter((p) => !p.isDeleted);
      saveTenantData(activeTenantId, 'projects', updated);
      return updated;
    });

    addAuditLog(
      'MASTER_ITEM_PERMANENTLY_DELETED',
      'EMPTY-TRASH',
      'Main Central Warehouse',
      `Emptied Recycle Bin: permanently purged ${count} deleted record(s).`
    );
  };

  // Master-Data Section Clear Operations (Operational transaction logs are strictly immutable)

  const clearAllItems = () => {
    assertPermission('central-admin');
    const timestamp = new Date().toISOString();
    const deletedBy = actorDisplayName;
    const activeTenantId = currentTenantIdRef.current || currentTenantId;
    setItems((prev) => {
      const updated = prev.map((i) => {
        if (i.isDeleted || getItemFlowLockStatus(i.id).isLocked) return i;
        return { ...i, isDeleted: true, deletedAt: timestamp, deletedBy, updatedAt: timestamp };
      });
      saveTenantData(activeTenantId, 'items', updated);
      const isMaster = activeTenantId === DEFAULT_TENANT.id || activeTenantId === 'tenant-apex-main';
      if (isMaster) {
        writeItemsToFirebase(updated).catch(console.warn);
      }
      return updated;
    });
    addAuditLog(
      'MASTER_ITEM_SOFT_DELETED',
      'CLEAR-ITEMS',
      'Main Central Warehouse',
      'Moved unlocked active items (excluding items with active PO, stock, or issue flows) to Recycle Bin.'
    );
  };

  const clearAllSites = () => {
    assertPermission('central-admin');
    throw new Error(
      'CLEAR_ALL_SITES_DISABLED: Bulk clearing sites is disabled to protect active branches. Delete completely unused sites one by one.'
    );
  };

  const clearAllTeams = () => {
    assertPermission('central-admin');
    const timestamp = new Date().toISOString();
    const deletedBy = actorDisplayName;
    const activeTenantId = currentTenantIdRef.current || currentTenantId;
    setTeams((prev) => {
      const updated = prev.map((t) => ({
        ...t,
        isDeleted: true,
        deletedAt: timestamp,
        deletedBy,
        updatedAt: timestamp,
      }));
      saveTenantData(activeTenantId, 'teams', updated);
      const isMaster = activeTenantId === DEFAULT_TENANT.id || activeTenantId === 'tenant-apex-main';
      if (isMaster) {
        writeTeamsToFirebase(updated).catch(console.warn);
      }
      return updated;
    });
    addAuditLog('MASTER_TEAM_SOFT_DELETED', 'CLEAR-TEAMS', 'Field Base', 'Moved all field teams to Recycle Bin.');
  };

  const clearAllUsers = () => {
    assertPermission('central-admin');
    const activeTenantId = currentTenantIdRef.current || currentTenantId;
    setUsers((prev) => {
      const updated = prev.filter(
        (u) => u.username === 'admin' || u.id === currentUser?.id || isSuperAdmin(u.role)
      );
      const removedIds = prev
        .filter((u) => !updated.some((keep) => keep.id === u.id))
        .map((u) => u.id);
      if (removedIds.length > 0) {
        markTenantRecordsDeleted(activeTenantId, removedIds);
      }
      saveTenantData(activeTenantId, 'users', updated);
      const isMaster = activeTenantId === DEFAULT_TENANT.id || activeTenantId === 'tenant-apex-main';
      if (isMaster) {
        writeUsersToFirebase(updated).catch(console.warn);
      }
      return updated;
    });
    addAuditLog('MASTER_USER_PERMANENTLY_DELETED', 'CLEAR-USERS', 'All Sites', 'Cleared all non-admin users from system.');
  };

  // Main Stock Incoming (GRN / Manual Stock-In — supports Qty N with exact N unique Serial Numbers for serialized items)
  const addMainStockEntry = (
    entryData: Omit<MainStockEntry, 'id' | 'timestamp' | 'receivedBy'>
  ): MainStockEntry => {
    const targetTenantId = currentTenantIdRef.current;
    const isTargetMaster =
      targetTenantId === DEFAULT_TENANT.id || targetTenantId === 'tenant-apex-main';
    assertPermission('central-admin');
    const qtyNum = Number(entryData.quantity);
    if (!Number.isFinite(qtyNum) || qtyNum <= 0) {
      throw new Error('Main stock entry quantity must be a valid number greater than zero.');
    }

    const item = items.find((i) => i.id === entryData.itemId && !i.isDeleted);
    assertValidUnitQuantity(qtyNum, item, { contextLabel: 'Main Stock Inbound' });
    const isSer = isSerializedAssetItem(item);
    const rawSerialList =
      Array.isArray(entryData.serialNumbers) && entryData.serialNumbers.length > 0
        ? entryData.serialNumbers
        : entryData.serialNumber
        ? [entryData.serialNumber]
        : [];
    const cleanSerials = rawSerialList.map((s) => (s || '').trim().toUpperCase()).filter(Boolean);

    if (isSer) {
      const intQty = Math.round(qtyNum);
      if (intQty !== qtyNum || intQty <= 0) {
        throw new Error(
          `Serialized item "${item?.itemName || 'Asset'}" requires a whole-number quantity (got ${qtyNum}).`
        );
      }
      if (cleanSerials.length !== intQty) {
        throw new Error(
          `Serialized Inbound Required: Enter or scan exact ${intQty} unique Serial Number(s) for "${item?.itemName || 'Asset'}" before saving into stock (currently entered: ${cleanSerials.length}).`
        );
      }
      const seenBatch = new Set<string>();
      for (const sn of cleanSerials) {
        if (seenBatch.has(sn)) {
          throw new Error(`Duplicate Serial Number / Asset ID "${sn}" detected within this GRN batch.`);
        }
        seenBatch.add(sn);
        const dup = isSerialNumberDuplicate(sn);
        if (dup.isDuplicate) {
          throw new Error(
            `Serial Number / Asset ID "${sn}" is already registered${dup.existingUnit ? ` for "${dup.existingUnit.itemName}" (${dup.existingUnit.status})` : ''}. Duplicate serials are blocked.`
          );
        }
      }
    }

    assertNotDuplicateSubmission(
      `main-entry:${entryData.itemId}:${(entryData.referenceNo || '').trim()}:${qtyNum}:${cleanSerials.join('|')}`,
      2000
    );

    const nowIso = new Date().toISOString();
    const newEntry: MainStockEntry = {
      ...entryData,
      quantity: isSer ? Math.round(qtyNum) : qtyNum,
      ...(cleanSerials.length === 1 ? { serialNumber: cleanSerials[0] } : {}),
      ...(cleanSerials.length > 0 ? { serialNumbers: cleanSerials } : {}),
      id: `mse-${Date.now()}-${Math.random().toString(36).substring(2, 8)}`,
      timestamp: nowIso,
      receivedBy: actorDisplayName,
    };
    setMainStockEntries((prev) => {
      const next = [newEntry, ...prev];
      saveTenantData(targetTenantId, 'mainStockEntries', next);
      if (isTargetMaster) {
        writeMainStockEntriesToFirebase(next).catch(() => {});
      }
      return next;
    });

    if (isSer && cleanSerials.length > 0 && item) {
      const newUnits: SerializedUnit[] = cleanSerials.map((sn, idx) => ({
        id: `ser-${Date.now()}-${Math.random().toString(36).substring(2, 6)}-${idx}`,
        serialNumber: sn,
        itemId: item.id,
        itemCode: item.itemCode,
        itemName: item.itemName,
        category: item.category,
        grnRef: newEntry.referenceNo,
        receivedDate: nowIso,
        currentLocationType: 'HQ',
        currentLocationId: 'MAIN',
        currentLocationName: 'Main Central Warehouse',
        status: 'Active',
        unitCost: newEntry.unitCost,
        notes: newEntry.notes,
        registeredBy: actorDisplayName,
        updatedAt: nowIso,
        isDeleted: false,
      }));
      setSerializedUnits((prev) => {
        const next = [...newUnits, ...prev];
        persistSerializedUnits(next, targetTenantId);
        return next;
      });
      addAuditLog(
        'SERIALIZED_GRN_RECEIPT',
        newEntry.referenceNo,
        'Main Central Warehouse',
        `GRN Serialized Receipt: Received ${newUnits.length} unit(s) of "${item.itemName}" from "${newEntry.supplier}" — Serials: [${cleanSerials.join(', ')}]`,
        item.itemCode,
        newUnits.length
      );
    }

    addAuditLog(
      'MAIN_STOCK_RECEIPT',
      newEntry.referenceNo,
      'Main Central Warehouse',
      `Inbound ${newEntry.entryType}: ${newEntry.quantity} ${item?.unit || 'units'} of ${item?.itemName || 'item'}${cleanSerials.length > 0 ? ` [Serials: ${cleanSerials.join(', ')}]` : ''} from ${newEntry.supplier}`,
      item?.itemCode,
      newEntry.quantity
    );
    return newEntry;
  };

  // Client FOC Reconciliation Lock & Mandatory Stage Completion State Resolver (applies to root project + all child sub-projects)
  const getProjectFocReconciliationState = useCallback(
    (projectId?: string) => {
      if (!projectId) {
        return {
          rootProject: undefined,
          reconciliation: undefined,
          status: 'Active' as ProjectFocReconciliationStatus,
          isLocked: false,
          isStageCompletionPending: false,
          isReconciliationCompleted: false,
          lockReason: '',
        };
      }
      const directProj = projects.find((p) => p.id === projectId);
      const parentProj =
        directProj?.parentProjectId
          ? projects.find((p) => p.id === directProj.parentProjectId && !p.isDeleted)
          : undefined;
      const rootProject = parentProj || directProj;
      const rec = rootProject?.focReconciliation || directProj?.focReconciliation;
      const status: ProjectFocReconciliationStatus = rec?.status || 'Active';
      const isLocked = Boolean(
        rec?.isMaterialLocked ||
          status === 'Reconciliation Submitted - Stage Task Pending' ||
          status === 'Reconciliation Completed'
      );
      const isReconciliationCompleted = status === 'Reconciliation Completed';
      const isStageCompletionPending = Boolean(
        isLocked && (rec?.stageCompletionPending || status === 'Reconciliation Submitted - Stage Task Pending') && !isReconciliationCompleted
      );
      const projLabel = rootProject ? `[${rootProject.projectId}] ${rootProject.projectName}` : 'this project';
      const lockReason = isLocked
        ? `FOC Reconciliation Locked: Materials received for ${projLabel} cannot be used, requested, transferred, or added because Client FOC Reconciliation (${rec?.handoverRefNo || 'Submitted'}) has been handed over and the remaining balance has been returned to the client.`
        : '';

      return {
        rootProject,
        reconciliation: rec,
        status,
        isLocked,
        isStageCompletionPending,
        isReconciliationCompleted,
        lockReason,
      };
    },
    [projects]
  );

  const pendingFocReconciliationTasks = useMemo(
    () =>
      activeProjects.filter(
        (p) =>
          !p.parentProjectId &&
          p.focReconciliation?.isMaterialLocked &&
          p.focReconciliation?.stageCompletionPending &&
          p.focReconciliation?.status !== 'Reconciliation Completed'
      ),
    [activeProjects]
  );

  // Operational Workflows: Site Stock Requests & Request Note
  const createStockRequest = (
    data: Omit<StockTransferRequest, 'id' | 'requestNoteNumber' | 'status' | 'requestedDate' | 'requestedBy'>
  ): StockTransferRequest => {
    assertPermission('site-operation', data.siteId);
    if ((data.requestCategory === 'foc' || Boolean(data.focProjectId)) && data.focProjectId) {
      const recLock = getProjectFocReconciliationState(data.focProjectId);
      if (recLock.isLocked) {
        throw new Error(recLock.lockReason);
      }
    }
    // Consolidate duplicate itemId lines and reject invalid/non-positive quantities
    const consolidatedMap = new Map<string, number>();
    for (const row of data.items || []) {
      const q = Number(row.requestedQty || 0);
      if (!row.itemId || !Number.isFinite(q) || q <= 0) continue;
      const itmObj = items.find((i) => i.id === row.itemId);
      assertValidUnitQuantity(q, itmObj, { contextLabel: 'Stock Request' });
      consolidatedMap.set(row.itemId, (consolidatedMap.get(row.itemId) || 0) + q);
    }
    if (consolidatedMap.size === 0) {
      throw new Error('Please add at least one item with a requested quantity greater than zero.');
    }
    const consolidatedItems = Array.from(consolidatedMap.entries()).map(([itemId, requestedQty]) => ({
      itemId,
      requestedQty,
    }));

    const nextNum = getNextSequenceNumber(stockRequests.map((r) => r.requestNoteNumber));
    const requestNoteNumber = `RN-${new Date().getFullYear()}-${String(nextNum).padStart(4, '0')}`;
    const nowIso = new Date().toISOString();
    const targetSite = sites.find((s) => s.id === data.siteId);
    const mainSite = sites.find((s) => s.isMainWarehouse && !s.isDeleted) || sites.find((s) => s.isMainWarehouse);

    let resolvedSourceSiteId: string | undefined;
    let resolvedSourceSiteName: string;
    let parentSite: Site | undefined;

    if (targetSite && isSubSite(targetSite)) {
      parentSite = getParentSite(targetSite, sites);
      if (!parentSite || parentSite.isDeleted || parentSite.isMainWarehouse) {
        throw new Error(
          `Routing Blocked: Sub-Site "${targetSite.name}" does not have an active Parent Regional Branch assigned. Assign an active Parent Regional Branch before submitting a stock request.`
        );
      }
      if (data.sourceSiteId && data.sourceSiteId !== parentSite.id) {
        throw new Error(
          `Routing Blocked: Sub-Site "${targetSite.name}" requests cannot be routed to Central HQ or another branch. Supplying source is strictly locked to Parent Regional Branch "${parentSite.name}".`
        );
      }
      resolvedSourceSiteId = parentSite.id;
      resolvedSourceSiteName = parentSite.name;
    } else {
      resolvedSourceSiteId = mainSite?.id;
      resolvedSourceSiteName = mainSite?.name || 'Main Central Warehouse';
    }

    // Hard Stock & Pending-Reservation Guard: block any requisition exceeding unreserved available stock at the supplying warehouse (Normal, Regional Sub-Site, and Client FOC)
    for (const line of consolidatedItems) {
      const availInfo = getPendingReservedStock(line.itemId, {
        sourceSiteId: resolvedSourceSiteId,
        focProjectId: data.requestCategory === 'foc' ? data.focProjectId : undefined,
        requestCategory: data.requestCategory,
      });
      const itmObj = items.find((i) => i.id === line.itemId);
      const label = itmObj ? `${itmObj.itemCode} (${itmObj.itemName})` : line.itemId;
      const unitStr = itmObj?.unit ? ` ${itmObj.unit}` : '';
      if (availInfo.freeAvailable <= 0) {
        throw new Error(
          availInfo.pendingReserved > 0
            ? `Cannot Submit: "${label}" has 0 unreserved stock at ${resolvedSourceSiteName} (Physical: ${availInfo.physicalAvailable}${unitStr}, Reserved in ${availInfo.pendingRequestCount} Pending Request(s): ${availInfo.pendingReserved}${unitStr}).`
            : `Cannot Submit: "${label}" is Out of Stock (0${unitStr} available) at ${resolvedSourceSiteName}.`
        );
      }
      if (line.requestedQty > availInfo.freeAvailable) {
        throw new Error(
          availInfo.pendingReserved > 0
            ? `Cannot Submit: Requested ${line.requestedQty}${unitStr} of "${label}" exceeds unreserved available stock (${availInfo.freeAvailable}${unitStr}) at ${resolvedSourceSiteName} — Physical: ${availInfo.physicalAvailable}${unitStr}, Reserved in Pending Requests: ${availInfo.pendingReserved}${unitStr}.`
            : `Cannot Submit: Requested ${line.requestedQty}${unitStr} of "${label}" exceeds available stock (${availInfo.freeAvailable}${unitStr}) at ${resolvedSourceSiteName}.`
        );
      }
    }

    const reqFp = consolidatedItems
      .map((r) => `${r.itemId}:${r.requestedQty}`)
      .sort()
      .join(',');
    assertNotDuplicateSubmission(`req-create:${data.siteId}:${resolvedSourceSiteId || 'hq'}:${reqFp}`, 1800);

    const newRequest: StockTransferRequest = {
      ...data,
      items: consolidatedItems,
      sourceSiteId: resolvedSourceSiteId,
      sourceSiteName: resolvedSourceSiteName,
      id: `req-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
      requestNoteNumber,
      status: 'Pending Approval',
      requestedDate: nowIso,
      updatedAt: nowIso,
      requestedBy: actorDisplayName,
    };
    setStockRequests((prev) => {
      const nextRequests = [newRequest, ...prev];
      saveTenantData(currentTenantIdRef.current, 'stockRequests', nextRequests);
      return nextRequests;
    });

    // Automatic Forward Stage Progression (Strict No-Downgrade Rule)
    const promoteProjectFocStageIfEligible = (
      targetProjId: string | undefined,
      targetStage: 'UNISSUED_STORE' | 'WIP_PAT_PENDING',
      timestampIso: string
    ) => {
      if (!targetProjId) return;
      const activeTenantId = currentTenantIdRef.current || currentTenantId;
      setProjects((prev) => {
        const directTarget = prev.find((p) => p.id === targetProjId);
        const rootParentId = directTarget?.parentProjectId || undefined;
        let changed = false;
        const updated = prev.map((p) => {
          if (p.id !== targetProjId && (!rootParentId || p.id !== rootParentId)) {
            return p;
          }
          if (!canAutoPromoteFocStage(p.reconciliationStage, targetStage)) {
            return p;
          }
          changed = true;
          return {
            ...p,
            reconciliationStage: targetStage,
            stageUpdatedAt: timestampIso,
            updatedAt: timestampIso,
          };
        });
        if (!changed) return prev;
        saveTenantData(activeTenantId, 'projects', updated);
        const isMaster = activeTenantId === DEFAULT_TENANT.id || activeTenantId === 'tenant-apex-main';
        if (isMaster) {
          writeProjectsToFirebase(updated).catch(console.warn);
        }
        return updated;
      });
    };

    if ((data.requestCategory === 'foc' || Boolean(data.focProjectId)) && data.focProjectId) {
      promoteProjectFocStageIfEligible(data.focProjectId, 'WIP_PAT_PENDING', nowIso);
    }

    addAuditLog(
      'SITE_REQUEST_CREATED',
      requestNoteNumber,
      targetSite?.name || 'Site',
      parentSite
        ? `Sub-Site submitted requisition to Parent Site Branch [${resolvedSourceSiteName}] for ${newRequest.items.length} item line(s). Purpose: ${newRequest.purpose}`
        : `Submitted requirement for ${newRequest.items.length} item line(s). Purpose: ${newRequest.purpose}`
    );
    return newRequest;
  };

  // Direct Issue from Regional Site Branch -> Child Sub-Site Branch
  const issueStockToSubSite = (data: {
    sourceSiteId: string;
    subSiteId: string;
    items: Array<{ itemId: string; quantity: number; serialNumbers?: string[] }>;
    purpose?: string;
    priority?: RequestPriority;
    autoAccept?: boolean;
    requestCategory?: 'normal' | 'foc';
    focProjectId?: string;
    focProjectCode?: string;
    focProjectName?: string;
    focClientName?: string;
  }): StockTransferRequest => {
    const sourceSite = sites.find((s) => !s.isDeleted && s.id === data.sourceSiteId);
    const subSite = sites.find((s) => !s.isDeleted && s.id === data.subSiteId);
    if (!sourceSite || sourceSite.isMainWarehouse) {
      throw new Error('Invalid Parent Regional Site Branch selected for Sub-Site issue.');
    }
    if (!subSite || subSite.parentSiteId !== sourceSite.id) {
      throw new Error('Selected destination is not an active Sub-Site of this Regional Site Branch.');
    }
    assertPermission('site-operation', sourceSite.id);
    if ((data.requestCategory === 'foc' || Boolean(data.focProjectId)) && data.focProjectId) {
      const recLock = getProjectFocReconciliationState(data.focProjectId);
      if (recLock.isLocked) {
        throw new Error(recLock.lockReason);
      }
    }
    if (data.autoAccept) {
      const isCentralOrAll =
        isCentralOrAllSiteAdmin(currentUser?.role) || currentUser?.username === 'admin';
      const isParentRegionAdmin =
        isBranchAdmin(currentUser?.role) && userHasSiteAccess(currentUser, sourceSite.id, sites);
      if (!isCentralOrAll && !isParentRegionAdmin) {
        throw new Error(
          'ACCESS_DENIED: autoAccept on Sub-Site transfers is restricted to Central HQ Administrators or the Parent Regional Branch Admin.'
        );
      }
    }

    const validRows = (data.items || []).filter((r) => r.itemId && Number(r.quantity) > 0);
    if (validRows.length === 0) {
      throw new Error('Please add at least one item with a valid issue quantity greater than zero.');
    }

    // Aggregate quantities and exact serials per itemId and verify Parent Regional Branch stock balance
    const totalsByItem = new Map<string, number>();
    const serialsByItem = new Map<string, string[]>();
    for (const row of validRows) {
      const itmObj = items.find((i) => i.id === row.itemId);
      assertValidUnitQuantity(Number(row.quantity), itmObj, { contextLabel: 'Sub-Site Issue' });
      totalsByItem.set(row.itemId, (totalsByItem.get(row.itemId) || 0) + Number(row.quantity));
      if (Array.isArray(row.serialNumbers) && row.serialNumbers.length > 0) {
        const prevList = serialsByItem.get(row.itemId) || [];
        serialsByItem.set(row.itemId, [...prevList, ...row.serialNumbers]);
      }
    }

    const validatedSerialsByItem = new Map<string, string[]>();
    const batchSerials = new Set<string>();
    for (const [itmId, totalQty] of totalsByItem.entries()) {
      const parentStk = getSiteItemStock(sourceSite.id, itmId);
      if (parentStk.availableBalance < totalQty) {
        const itmObj = items.find((i) => i.id === itmId);
        throw new Error(
          `Insufficient stock at ${sourceSite.name} for "${itmObj?.itemName || itmId}". Requested: ${totalQty} ${itmObj?.unit || 'units'}, Available: ${parentStk.availableBalance} ${itmObj?.unit || 'units'}.`
        );
      }
      const checkedSerials = validateExactSerialSelection({
        itemId: itmId,
        requiredQty: totalQty,
        selectedSerials: serialsByItem.get(itmId),
        locationType: 'Region',
        locationId: sourceSite.id,
        locationLabel: sourceSite.name,
        batchAlreadySelected: batchSerials,
      });
      if (checkedSerials.length > 0) {
        validatedSerialsByItem.set(itmId, checkedSerials);
      }
    }

    const subFp = Array.from(totalsByItem.entries())
      .map(([k, v]) => `${k}:${v}`)
      .sort()
      .join(',');
    assertNotDuplicateSubmission(`sub-issue:${sourceSite.id}:${subSite.id}:${subFp}`, 2000);

    const nextNum = getNextSequenceNumber(stockRequests.map((r) => r.requestNoteNumber));
    const requestNoteNumber = `RN-${new Date().getFullYear()}-${String(nextNum).padStart(4, '0')}`;
    const nowIso = new Date().toISOString();
    const isAutoAccepted = Boolean(data.autoAccept);
    const consolidatedItems = Array.from(totalsByItem.entries()).map(([itemId, qty]) => {
      const ser = validatedSerialsByItem.get(itemId);
      return {
        itemId,
        requestedQty: qty,
        approvedQty: qty,
        receivedQty: qty,
        ...(ser && ser.length > 0 ? { serialNumbers: ser } : {}),
        ...(isAutoAccepted && ser && ser.length > 0 ? { receivedSerialNumbers: ser } : {}),
      };
    });

    const transferId = `req-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`;
    const newTransfer: StockTransferRequest = {
      id: transferId,
      requestNoteNumber,
      siteId: subSite.id,
      sourceSiteId: sourceSite.id,
      sourceSiteName: sourceSite.name,
      requestedBy: actorDisplayName,
      requestedDate: nowIso,
      approvalDate: nowIso,
      approvedBy: actorDisplayName,
      approvalNotes: `Direct issue from Parent Branch (${sourceSite.name}) to Sub-Site (${subSite.name}).`,
      ...(isAutoAccepted
        ? {
            acceptanceDate: nowIso,
            acceptedBy: actorDisplayName,
            acceptanceNotes: 'Auto-accepted into Sub-Site yard on direct branch issue.',
          }
        : {}),
      updatedAt: nowIso,
      status: isAutoAccepted ? 'Accepted' : 'Approved / In-Transit',
      priority: data.priority || 'Normal',
      purpose: data.purpose?.trim() || `Direct Sub-Site issue from ${sourceSite.name}`,
      requestCategory: data.requestCategory || 'normal',
      focProjectId: data.focProjectId,
      focProjectCode: data.focProjectCode,
      focProjectName: data.focProjectName,
      focClientName: data.focClientName,
      items: consolidatedItems,
    };

    setStockRequests((prev) => {
      const nextRequests = [newTransfer, ...prev];
      saveTenantData(currentTenantIdRef.current, 'stockRequests', nextRequests);
      return nextRequests;
    });

    if ((data.requestCategory === 'foc' || Boolean(data.focProjectId)) && data.focProjectId) {
      const activeTenantId = currentTenantIdRef.current || currentTenantId;
      setProjects((prev) => {
        const directTarget = prev.find((p) => p.id === data.focProjectId);
        const rootParentId = directTarget?.parentProjectId || undefined;
        let changed = false;
        const updated = prev.map((p) => {
          if (p.id !== data.focProjectId && (!rootParentId || p.id !== rootParentId)) {
            return p;
          }
          if (!canAutoPromoteFocStage(p.reconciliationStage, 'WIP_PAT_PENDING')) {
            return p;
          }
          changed = true;
          return {
            ...p,
            reconciliationStage: 'WIP_PAT_PENDING' as const,
            stageUpdatedAt: nowIso,
            updatedAt: nowIso,
          };
        });
        if (!changed) return prev;
        saveTenantData(activeTenantId, 'projects', updated);
        const isMaster = activeTenantId === DEFAULT_TENANT.id || activeTenantId === 'tenant-apex-main';
        if (isMaster) {
          writeProjectsToFirebase(updated).catch(console.warn);
        }
        return updated;
      });
    }

    if (batchSerials.size > 0) {
      setSerializedUnits((prev) => {
        const next = prev.map((u) => {
          if (!u.isDeleted && batchSerials.has(u.serialNumber.trim().toUpperCase())) {
            if (isAutoAccepted) {
              return {
                ...u,
                currentLocationType: 'Sub-Site' as const,
                currentLocationId: subSite.id,
                currentLocationName: subSite.name,
                inTransitRequestId: undefined,
                inTransitToLocationType: undefined,
                inTransitToLocationId: undefined,
                inTransitToLocationName: undefined,
                updatedAt: nowIso,
              };
            }
            return {
              ...u,
              inTransitRequestId: transferId,
              inTransitToLocationType: 'Sub-Site' as const,
              inTransitToLocationId: subSite.id,
              inTransitToLocationName: subSite.name,
              updatedAt: nowIso,
            };
          }
          return u;
        });
        persistSerializedUnits(next);
        return next;
      });
      validatedSerialsByItem.forEach((serials, itmId) => {
        const itmObj = items.find((i) => i.id === itmId);
        addAuditLog(
          'SERIALIZED_UNIT_TRANSFER',
          requestNoteNumber,
          subSite.name,
          `Serialized Transfer (${sourceSite.name} → ${subSite.name}): ${serials.length} unit(s) of "${itmObj?.itemName || itmId}" [${serials.join(', ')}] (${newTransfer.status})`,
          itmObj?.itemCode,
          serials.length
        );
      });
    }

    const totalQty = consolidatedItems.reduce((sum, i) => sum + i.requestedQty, 0);
    addAuditLog(
      'DIRECT_SUBSITE_ISSUE',
      requestNoteNumber,
      subSite.name,
      `Parent Site Branch [${sourceSite.name}] directly issued ${totalQty} unit(s) across ${consolidatedItems.length} item(s) to Sub-Site [${subSite.name}] (${newTransfer.status}).`
    );

    return newTransfer;
  };

  const approveStockRequest = (
    requestId: string,
    approvedItems: Array<{ itemId: string; approvedQty: number; willNotIssue?: boolean; serialNumbers?: string[] }>,
    approvalNotes?: string
  ) => {
    const targetTenantId = currentTenantIdRef.current;
    assertPermission('write');
    const targetReq = stockRequests.find((r) => r.id === requestId);
    if (!targetReq) {
      throw new Error('Stock transfer request not found.');
    }
    if (targetReq.status !== 'Pending Approval') {
      throw new Error(
        `Request ${targetReq.requestNoteNumber} is already "${targetReq.status}" and cannot be approved again.`
      );
    }
    if ((targetReq.requestCategory === 'foc' || Boolean(targetReq.focProjectId)) && targetReq.focProjectId) {
      const recLock = getProjectFocReconciliationState(targetReq.focProjectId);
      if (recLock.isLocked) {
        throw new Error(recLock.lockReason);
      }
    }
    assertNotDuplicateSubmission(`req-approve:${requestId}`, 2500);

    const destSite = sites.find((s) => s.id === targetReq.siteId);
    const destParentSite = destSite && isSubSite(destSite) ? getParentSite(destSite, sites) : undefined;
    const sourceSite = targetReq.sourceSiteId
      ? sites.find((s) => s.id === targetReq.sourceSiteId)
      : undefined;
    const isParentBranchSupply = Boolean(sourceSite && !sourceSite.isMainWarehouse);
    const sourceLabel = isParentBranchSupply
      ? sourceSite?.name || targetReq.sourceSiteName || 'Parent Regional Branch'
      : targetReq.requestCategory === 'foc' && targetReq.focProjectId
      ? `Central HQ FOC Pool (${targetReq.focProjectCode || targetReq.focProjectName || 'Project'})`
      : sourceSite?.name || 'Central Main Warehouse';

    // Strict RBAC Enforcement at Transaction/State Layer
    if (!canUserApproveStockRequest(currentUser, targetReq, sites)) {
      if (destSite && isSubSite(destSite)) {
        const expectedParentName =
          destParentSite?.name || destSite.parentSiteName || sourceSite?.name || 'its Parent Regional Branch';
        throw new Error(
          `Permission Denied: Only Main Admin / Super Admin or an authorized manager of Parent Regional Branch (${expectedParentName}) can approve Sub-Site requests for ${destSite.name}.`
        );
      }
      throw new Error(
        `Permission Denied: You are not authorized to approve stock transfers from ${sourceLabel}.`
      );
    }

    // Aggregate requested approval quantities per itemId and enforce hard real-time stock limits
    const totalsByItem = new Map<string, number>();
    const rowResolution = new Map<
      string,
      {
        approvedQty: number;
        willNotIssue: boolean;
        avail: number;
        shortClosedQty: number;
        shortfallStatus?: 'short-closed' | 'out-of-stock';
        serialNumbers?: string[];
      }
    >();

    for (const itemRow of targetReq.items) {
      const match = approvedItems.find((a) => a.itemId === itemRow.itemId);
      const rawQty = match !== undefined ? Number(match.approvedQty) : 0;
      const itmObj = items.find((i) => i.id === itemRow.itemId);
      assertValidUnitQuantity(rawQty, itmObj, { allowZero: true, contextLabel: 'Transfer Approval' });
      const isWillNotIssue = Boolean(match?.willNotIssue) || rawQty <= 0;
      const approvedQtyVal = isWillNotIssue ? 0 : rawQty;
      const avail = getRequestSourceAvailableStock(targetReq, itemRow.itemId);
      totalsByItem.set(itemRow.itemId, (totalsByItem.get(itemRow.itemId) || 0) + approvedQtyVal);

      const shortfall = Math.max(0, Number((itemRow.requestedQty - approvedQtyVal).toFixed(4)));
      rowResolution.set(itemRow.itemId, {
        approvedQty: approvedQtyVal,
        willNotIssue: isWillNotIssue,
        avail,
        shortClosedQty: shortfall,
        shortfallStatus:
          approvedQtyVal <= 0
            ? avail <= 0
              ? 'out-of-stock'
              : 'short-closed'
            : shortfall > 0
            ? 'short-closed'
            : undefined,
        serialNumbers: approvedQtyVal > 0 ? match?.serialNumbers : undefined,
      });
    }

    const sourceLocType: SerializedUnitLocationType = isParentBranchSupply ? 'Region' : 'HQ';
    const sourceLocId = isParentBranchSupply ? (sourceSite?.id || '') : 'MAIN';
    const batchSerials = new Set<string>();
    const validatedSerialsByItem = new Map<string, string[]>();

    let totalApprovedUnits = 0;
    for (const [itmId, totalApprovedQty] of totalsByItem.entries()) {
      if (totalApprovedQty <= 0) continue;
      totalApprovedUnits += totalApprovedQty;

      const avail = getRequestSourceAvailableStock(targetReq, itmId);
      const itmObj = items.find((i) => i.id === itmId);
      const itemLabel = itmObj ? `[${itmObj.itemCode}] ${itmObj.itemName}` : itmId;
      const unitLabel = itmObj?.unit || 'units';

      if (avail <= 0) {
        throw new Error(
          `Out of Stock – Cannot Dispatch: "${itemLabel}" has 0 ${unitLabel} available at ${sourceLabel}.`
        );
      }
      if (totalApprovedQty > avail) {
        throw new Error(
          `Insufficient stock at ${sourceLabel} for "${itemLabel}". Approved: ${totalApprovedQty} ${unitLabel}, Available: ${avail} ${unitLabel}. Use "Send Available Only" or reduce the quantity.`
        );
      }

      const resolvedRow = rowResolution.get(itmId);
      const checkedSerials = validateExactSerialSelection({
        itemId: itmId,
        requiredQty: totalApprovedQty,
        selectedSerials: resolvedRow?.serialNumbers,
        locationType: sourceLocType,
        locationId: sourceLocId,
        locationLabel: sourceLabel,
        batchAlreadySelected: batchSerials,
      });
      if (checkedSerials.length > 0) {
        validatedSerialsByItem.set(itmId, checkedSerials);
        if (resolvedRow) {
          resolvedRow.serialNumbers = checkedSerials;
        }
      }
    }

    if (totalApprovedUnits <= 0) {
      throw new Error(
        'Cannot approve a request with 0 dispatchable units. Approve at least one in-stock item or reject the entire request.'
      );
    }

    const nowIso = new Date().toISOString();
    setStockRequests((prev) => {
      const next = prev.map((req) => {
        if (req.id !== requestId) return req;
        const updatedItems = req.items.map((itemRow) => {
          const resolved = rowResolution.get(itemRow.itemId);
          const approvedQtyVal = resolved ? resolved.approvedQty : 0;
          const isWillNotIssue = resolved ? resolved.willNotIssue : true;
          const shortClosedQty = resolved ? resolved.shortClosedQty : itemRow.requestedQty;
          const shortfallStatus = resolved?.shortfallStatus;
          const exactSerials = resolved?.serialNumbers;
          const {
            willNotIssue: _prevWillNotIssue,
            shortClosedQty: _prevShortClosed,
            shortfallStatus: _prevShortfallStatus,
            serialNumbers: _prevSerialNumbers,
            ...restRow
          } = itemRow;
          return {
            ...restRow,
            approvedQty: approvedQtyVal,
            receivedQty: approvedQtyVal,
            ...(exactSerials && exactSerials.length > 0 ? { serialNumbers: exactSerials } : {}),
            ...(isWillNotIssue ? { willNotIssue: true } : {}),
            ...(shortClosedQty > 0 ? { shortClosedQty } : {}),
            ...(shortfallStatus ? { shortfallStatus } : {}),
          };
        });
        return {
          ...req,
          status: 'Approved / In-Transit' as const,
          approvalDate: nowIso,
          updatedAt: nowIso,
          approvedBy: actorDisplayName,
          approvalNotes,
          items: updatedItems,
        };
      });
      saveTenantData(targetTenantId, 'stockRequests', next);
      return next;
    });

    const site = sites.find((s) => s.id === targetReq.siteId);
    const destLocType: SerializedUnitLocationType = site && isSubSite(site) ? 'Sub-Site' : 'Region';

    if (batchSerials.size > 0) {
      setSerializedUnits((prev) => {
        const next = prev.map((u) => {
          if (!u.isDeleted && batchSerials.has(u.serialNumber.trim().toUpperCase())) {
            return {
              ...u,
              inTransitRequestId: requestId,
              inTransitToLocationType: destLocType,
              inTransitToLocationId: targetReq.siteId,
              inTransitToLocationName: site?.name || 'Site',
              updatedAt: nowIso,
            };
          }
          return u;
        });
        persistSerializedUnits(next, targetTenantId);
        return next;
      });
      validatedSerialsByItem.forEach((serials, itmId) => {
        const itmObj = items.find((i) => i.id === itmId);
        addAuditLog(
          'SERIALIZED_UNIT_TRANSFER',
          targetReq.requestNoteNumber || 'RN-REQ',
          site?.name || 'Site',
          `Dispatched Serialized Units (${sourceLabel} → ${site?.name || 'Site'}): ${serials.length} unit(s) of "${itmObj?.itemName || itmId}" — Serials: [${serials.join(', ')}] (In-Transit)`,
          itmObj?.itemCode,
          serials.length
        );
      });
    }

    const heldCount = Array.from(rowResolution.values()).filter((r) => r.willNotIssue || r.approvedQty <= 0).length;
    const partialShortClosedCount = Array.from(rowResolution.values()).filter(
      (r) => !r.willNotIssue && r.approvedQty > 0 && r.shortClosedQty > 0
    ).length;
    const detailTags: string[] = [];
    if (partialShortClosedCount > 0) {
      detailTags.push(`${partialShortClosedCount} item(s) partially dispatched & shortfall short-closed`);
    }
    if (heldCount > 0) {
      detailTags.push(`${heldCount} item(s) held as Will Not Issue / Out of Stock`);
    }
    const suffix = detailTags.length > 0 ? ` (${detailTags.join('; ')})` : '';
    addAuditLog(
      'SITE_REQUEST_APPROVED',
      targetReq.requestNoteNumber || 'RN-REQ',
      site?.name || 'Site',
      isParentBranchSupply
        ? `Parent Branch (${sourceSite?.name}) approved Sub-Site transfer request. Stock deducted from ${sourceSite?.name} and allocated to ${site?.name || 'Sub-Site'}.${suffix}`
        : `Main Branch approved transfer request. Stock deducted from ${sourceLabel} and allocated to ${site?.name || 'Site'}.${suffix}`
    );
  };

  const rejectStockRequest = (requestId: string, notes?: string) => {
    const targetTenantId = currentTenantIdRef.current;
    assertPermission('write');
    const nowIso = new Date().toISOString();
    const targetReq = stockRequests.find((r) => r.id === requestId);
    if (!targetReq) {
      throw new Error('Stock transfer request not found.');
    }
    if (targetReq.status !== 'Pending Approval') {
      throw new Error(
        `Request ${targetReq.requestNoteNumber} is already "${targetReq.status}" and cannot be rejected once dispatched or accepted.`
      );
    }
    if (!canUserApproveStockRequest(currentUser, targetReq, sites)) {
      const destSite = sites.find((s) => s.id === targetReq.siteId);
      const destParentSite = destSite && isSubSite(destSite) ? getParentSite(destSite, sites) : undefined;
      throw new Error(
        destSite && isSubSite(destSite)
          ? `Permission Denied: Only Main Admin / Super Admin or an authorized manager of Parent Regional Branch (${destParentSite?.name || 'Parent Branch'}) can reject Sub-Site requests for ${destSite.name}.`
          : 'Permission Denied: You are not authorized to reject this stock request.'
      );
    }
    const sourceSite = targetReq?.sourceSiteId ? sites.find((s) => s.id === targetReq.sourceSiteId) : undefined;
    const isParentBranchSupply = Boolean(sourceSite && !sourceSite.isMainWarehouse);

    setStockRequests((prev) => {
      const next = prev.map((req) => {
        if (req.id !== requestId) return req;
        return {
          ...req,
          status: 'Rejected' as const,
          approvalDate: nowIso,
          updatedAt: nowIso,
          approvedBy: actorDisplayName,
          approvalNotes: notes || (isParentBranchSupply ? `Rejected by ${sourceSite?.name || 'Parent Site Branch'}` : 'Rejected by Main Branch Admin'),
        };
      });
      saveTenantData(targetTenantId, 'stockRequests', next);
      return next;
    });

    const site = sites.find((s) => s.id === targetReq?.siteId);
    addAuditLog(
      'SITE_REQUEST_REJECTED',
      targetReq?.requestNoteNumber || 'RN-REQ',
      site?.name || 'Site',
      `${isParentBranchSupply ? `Parent Branch (${sourceSite?.name})` : 'Main Branch'} rejected transfer request. Reason: ${notes || 'No reason provided'}`
    );
  };

  const removeStockRequestItem = (requestId: string, itemId: string) => {
    const targetTenantId = currentTenantIdRef.current;
    const targetReq = stockRequests.find((r) => r.id === requestId);
    if (!targetReq || targetReq.status !== 'Pending Approval') return;
    const sourceSite = targetReq.sourceSiteId
      ? sites.find((s) => s.id === targetReq.sourceSiteId)
      : undefined;
    if (sourceSite && !sourceSite.isMainWarehouse) {
      assertPermission('site-operation', sourceSite.id);
    } else {
      assertPermission('procurement-admin');
    }
    const itemMaster = items.find((i) => i.id === itemId);
    const updatedItems = targetReq.items.filter((i) => i.itemId !== itemId);
    const nowIso = new Date().toISOString();

    setStockRequests((prev) => {
      const next = prev.map((req) => {
        if (req.id !== requestId) return req;
        if (updatedItems.length === 0) {
          return {
            ...req,
            items: [],
            status: 'Rejected' as const,
            approvalDate: nowIso,
            updatedAt: nowIso,
            approvedBy: actorDisplayName,
            approvalNotes: 'All items removed due to stock unavailability.',
          };
        }
        return {
          ...req,
          updatedAt: nowIso,
          items: updatedItems,
        };
      });
      saveTenantData(targetTenantId, 'stockRequests', next);
      return next;
    });

    const site = sites.find((s) => s.id === targetReq.siteId);
    addAuditLog(
      'SITE_REQUEST_REJECTED',
      targetReq.requestNoteNumber,
      site?.name || 'Site',
      `Removed item [${itemMaster?.itemCode || itemId}] ${itemMaster?.itemName || ''} from transfer request due to stock unavailability. ${updatedItems.length === 0 ? 'Request marked as Rejected as all items were removed.' : `${updatedItems.length} item(s) remain in request.`}`,
      itemMaster?.itemCode
    );
  };

  const acceptStockRequest = (
    requestId: string,
    receivedItems: Array<{ itemId: string; receivedQty: number; receivedSerialNumbers?: string[] }>,
    acceptanceNotes?: string
  ) => {
    const targetTenantId = currentTenantIdRef.current;
    const targetReq = stockRequests.find((r) => r.id === requestId);
    if (!targetReq) {
      throw new Error('Stock transfer request not found.');
    }
    assertPermission('site-operation', targetReq.siteId);
    if (targetReq.status !== 'Approved / In-Transit') {
      throw new Error(
        `Request ${targetReq.requestNoteNumber} is "${targetReq.status}" and cannot be accepted.`
      );
    }
    assertNotDuplicateSubmission(`req-accept:${requestId}`, 2500);

    const validatedReceipts = new Map<
      string,
      { qty: number; shortQty: number; receivedSerials?: string[]; discrepancySerials?: string[] }
    >();
    const allDispatchedSerials = new Set<string>();
    const allReceivedSerials = new Set<string>();
    const allDiscrepancySerials = new Set<string>();
    const receivedSerialsByItem = new Map<string, string[]>();
    const discrepancySummaryParts: string[] = [];
    let hasAnyDiscrepancy = false;

    for (const itemRow of targetReq.items) {
      const isNotIssued =
        Boolean(itemRow.willNotIssue) ||
        (itemRow.approvedQty !== undefined && Number(itemRow.approvedQty) <= 0);
      const maxDispatched = isNotIssued ? 0 : Math.max(0, Number(itemRow.approvedQty ?? itemRow.requestedQty) || 0);
      const match = receivedItems.find((r) => r.itemId === itemRow.itemId);
      const received = isNotIssued
        ? 0
        : match !== undefined
        ? Number(match.receivedQty)
        : maxDispatched;

      const itmObj = items.find((i) => i.id === itemRow.itemId);
      const itemLabel = itmObj ? `[${itmObj.itemCode}] ${itmObj.itemName}` : itemRow.itemId;
      const unitLabel = itmObj?.unit || 'units';

      assertValidUnitQuantity(received, itmObj, { allowZero: true, contextLabel: 'Shipment Acceptance' });
      if (received > maxDispatched) {
        throw new Error(
          `Acceptance blocked — "${itemLabel}" received quantity (${received} ${unitLabel}) cannot exceed dispatched quantity (${maxDispatched} ${unitLabel}).`
        );
      }

      const shortQty = Math.max(0, Number((maxDispatched - received).toFixed(4)));
      const dispatchedSerials = (itemRow.serialNumbers || [])
        .map((s) => (s || '').trim().toUpperCase())
        .filter(Boolean);
      dispatchedSerials.forEach((s) => allDispatchedSerials.add(s));

      let resolvedReceivedSerials: string[] | undefined;
      let resolvedDiscrepancySerials: string[] | undefined;
      if (dispatchedSerials.length > 0) {
        if (received === 0) {
          resolvedReceivedSerials = [];
        } else if (received === dispatchedSerials.length && (!match?.receivedSerialNumbers || match.receivedSerialNumbers.length === 0)) {
          resolvedReceivedSerials = [...dispatchedSerials];
        } else {
          const picked = Array.from(
            new Set(
              (match?.receivedSerialNumbers || [])
                .map((s) => (s || '').trim().toUpperCase())
                .filter(Boolean)
            )
          );
          if (picked.length !== received) {
            throw new Error(
              `Exact Serial Confirmation Required: Check exact ${received} received Serial Number(s) for "${itemLabel}" from dispatched list [${dispatchedSerials.join(', ')}].`
            );
          }
          const dispatchedSet = new Set(dispatchedSerials);
          for (const sn of picked) {
            if (!dispatchedSet.has(sn)) {
              throw new Error(`Serial "${sn}" was not part of the dispatched shipment for "${itemLabel}".`);
            }
          }
          resolvedReceivedSerials = picked;
        }
        resolvedReceivedSerials.forEach((sn) => allReceivedSerials.add(sn));
        if (resolvedReceivedSerials.length > 0) {
          receivedSerialsByItem.set(itemRow.itemId, resolvedReceivedSerials);
        }
        const receivedSet = new Set(resolvedReceivedSerials);
        const missingSerials = dispatchedSerials.filter((sn) => !receivedSet.has(sn));
        if (missingSerials.length > 0) {
          resolvedDiscrepancySerials = missingSerials;
          missingSerials.forEach((sn) => allDiscrepancySerials.add(sn));
        }
      }

      if (shortQty > 0 || (resolvedDiscrepancySerials && resolvedDiscrepancySerials.length > 0)) {
        hasAnyDiscrepancy = true;
        discrepancySummaryParts.push(
          `${itemLabel}: Short ${shortQty} ${unitLabel}${
            resolvedDiscrepancySerials?.length ? ` [Missing Serials: ${resolvedDiscrepancySerials.join(', ')}]` : ''
          }`
        );
      }

      validatedReceipts.set(itemRow.itemId, {
        qty: received,
        shortQty,
        receivedSerials: resolvedReceivedSerials,
        discrepancySerials: resolvedDiscrepancySerials,
      });
    }

    const nowIso = new Date().toISOString();
    setStockRequests((prev) => {
      const next = prev.map((req) => {
        if (req.id !== requestId) return req;
        const updatedItems = req.items.map((itemRow) => {
          const validated = validatedReceipts.get(itemRow.itemId);
          return {
            ...itemRow,
            receivedQty: validated?.qty ?? 0,
            shortQty: validated && validated.shortQty > 0 ? validated.shortQty : undefined,
            ...(validated?.receivedSerials ? { receivedSerialNumbers: validated.receivedSerials } : {}),
            ...(validated?.discrepancySerials?.length
              ? { discrepancySerialNumbers: validated.discrepancySerials }
              : {}),
          };
        });
        return {
          ...req,
          status: 'Accepted' as const,
          acceptanceDate: nowIso,
          updatedAt: nowIso,
          acceptedBy: actorDisplayName,
          acceptanceNotes,
          discrepancyStatus: hasAnyDiscrepancy ? ('Pending Sender Resolution' as const) : ('None' as const),
          items: updatedItems,
        };
      });
      saveTenantData(targetTenantId, 'stockRequests', next);
      return next;
    });

    const site = sites.find((s) => s.id === targetReq.siteId);
    const destLocType: SerializedUnitLocationType = site && isSubSite(site) ? 'Sub-Site' : 'Region';

    if (allDispatchedSerials.size > 0) {
      setSerializedUnits((prev) => {
        const next = prev.map((u) => {
          const cleanSn = u.serialNumber.trim().toUpperCase();
          if (u.isDeleted) return u;
          if (allReceivedSerials.has(cleanSn)) {
            return {
              ...u,
              currentLocationType: destLocType,
              currentLocationId: targetReq.siteId,
              currentLocationName: site?.name || 'Site',
              status: 'Active' as const,
              inTransitRequestId: undefined,
              inTransitToLocationType: undefined,
              inTransitToLocationId: undefined,
              inTransitToLocationName: undefined,
              updatedAt: nowIso,
            };
          }
          // Audit C10: Unreceived serials stay locked as 'In-Transit Discrepancy' pending sender confirmation
          if (allDiscrepancySerials.has(cleanSn) || allDispatchedSerials.has(cleanSn) || u.inTransitRequestId === requestId) {
            return {
              ...u,
              status: 'In-Transit Discrepancy' as const,
              inTransitRequestId: requestId,
              updatedAt: nowIso,
            };
          }
          return u;
        });
        persistSerializedUnits(next, targetTenantId);
        return next;
      });
      receivedSerialsByItem.forEach((serials, itmId) => {
        const itmObj = items.find((i) => i.id === itmId);
        addAuditLog(
          'SERIALIZED_UNIT_TRANSFER',
          targetReq.requestNoteNumber || 'RN-REQ',
          site?.name || 'Site',
          `Accepted Serialized Units into ${site?.name || 'Site'} (${destLocType}): ${serials.length} unit(s) of "${itmObj?.itemName || itmId}" — Serials: [${serials.join(', ')}]`,
          itmObj?.itemCode,
          serials.length
        );
      });
    }

    addAuditLog(
      'SITE_REQUEST_ACCEPTED',
      targetReq.requestNoteNumber || 'RN-REQ',
      site?.name || 'Site',
      hasAnyDiscrepancy
        ? `Site branch accepted partial shipment with In-Transit Discrepancy pending sender resolution (${targetReq.sourceSiteName || 'Main Central Warehouse'}): ${discrepancySummaryParts.join('; ')}. Short stock remains deducted from sender until physically confirmed returned or written off.`
        : `Site branch accepted stock transfer note into local inventory. Items now available for dispatch.`
    );
  };

  // Audit C10: Sender-side explicit resolution for partial shipment discrepancies
  const resolveTransferDiscrepancy: StockContextType['resolveTransferDiscrepancy'] = (
    requestId,
    resolution,
    notes
  ) => {
    const targetTenantId = currentTenantIdRef.current;
    try {
      assertPermission('write');
    } catch (err: any) {
      return { success: false, message: err?.message || 'Access Denied.' };
    }
    const targetReq = stockRequests.find((r) => r.id === requestId);
    if (!targetReq) {
      return { success: false, message: 'Stock transfer request not found.' };
    }
    if (!canUserApproveStockRequest(currentUser, targetReq, sites)) {
      return {
        success: false,
        message: `Access Denied: Only the sending warehouse (${targetReq.sourceSiteName || 'Main Central Warehouse'}) administrator can resolve this in-transit discrepancy.`,
      };
    }
    if (targetReq.status !== 'Accepted' || targetReq.discrepancyStatus !== 'Pending Sender Resolution') {
      return {
        success: false,
        message: `Request ${targetReq.requestNoteNumber} does not have a pending in-transit discrepancy.`,
      };
    }
    try {
      assertNotDuplicateSubmission(`req-discrepancy:${requestId}`, 2000);
    } catch (err: any) {
      return { success: false, message: err?.message || 'Duplicate discrepancy resolution blocked.' };
    }

    const nowIso = new Date().toISOString();
    const isReturnToStock = resolution === 'Confirmed Return to Stock';
    const nextDiscrepancyStatus = isReturnToStock
      ? ('Resolved - Returned to Stock' as const)
      : ('Resolved - Written Off' as const);

    const discrepancySerialsSet = new Set<string>();
    const shortLinesSummary: string[] = [];
    (targetReq.items || []).forEach((row) => {
      const dispatchedQty = row.willNotIssue ? 0 : Math.max(0, Number(row.approvedQty ?? row.requestedQty) || 0);
      const receivedQty = Math.max(0, Number(row.receivedQty ?? dispatchedQty) || 0);
      const shortQty = Math.max(0, Number((row.shortQty ?? (dispatchedQty - receivedQty)).toFixed(4)));
      if (shortQty > 0) {
        const itmObj = items.find((i) => i.id === row.itemId);
        shortLinesSummary.push(
          `${itmObj?.itemCode || row.itemId} (${itmObj?.itemName || 'Item'}): ${shortQty} ${itmObj?.unit || 'units'}`
        );
      }
      (row.discrepancySerialNumbers || []).forEach((sn) => {
        if (sn?.trim()) discrepancySerialsSet.add(sn.trim().toUpperCase());
      });
    });

    setStockRequests((prev) => {
      const next = prev.map((req) => {
        if (req.id !== requestId) return req;
        return {
          ...req,
          discrepancyStatus: nextDiscrepancyStatus,
          discrepancyResolvedAt: nowIso,
          discrepancyResolvedBy: actorDisplayName,
          discrepancyResolutionNotes: notes?.trim() || resolution,
          updatedAt: nowIso,
        };
      });
      saveTenantData(targetTenantId, 'stockRequests', next);
      return next;
    });

    const sourceSite = targetReq.sourceSiteId
      ? sites.find((s) => s.id === targetReq.sourceSiteId)
      : undefined;
    const isSourceHq = !sourceSite || sourceSite.isMainWarehouse;
    const senderLocType: SerializedUnitLocationType = isSourceHq
      ? 'HQ'
      : isSubSite(sourceSite)
      ? 'Sub-Site'
      : 'Region';
    const senderLocId = isSourceHq ? 'MAIN' : sourceSite.id;
    const senderLocName = isSourceHq
      ? 'Main Central Warehouse'
      : sourceSite.name || targetReq.sourceSiteName || 'Regional Branch';

    setSerializedUnits((prev) => {
      let touched = false;
      const next = prev.map((u) => {
        if (u.isDeleted) return u;
        const cleanSn = u.serialNumber.trim().toUpperCase();
        const matchesDiscrepancy =
          discrepancySerialsSet.has(cleanSn) ||
          (u.inTransitRequestId === requestId && u.status === 'In-Transit Discrepancy');
        if (!matchesDiscrepancy) return u;
        touched = true;
        if (isReturnToStock) {
          return {
            ...u,
            currentLocationType: senderLocType,
            currentLocationId: senderLocId,
            currentLocationName: senderLocName,
            status: 'Active' as const,
            inTransitRequestId: undefined,
            inTransitToLocationType: undefined,
            inTransitToLocationId: undefined,
            inTransitToLocationName: undefined,
            updatedAt: nowIso,
          };
        }
        return {
          ...u,
          status: 'Scrapped' as const,
          inTransitRequestId: undefined,
          inTransitToLocationType: undefined,
          inTransitToLocationId: undefined,
          inTransitToLocationName: undefined,
          notes: [u.notes, `Transit Loss/Damage Write-Off (${targetReq.requestNoteNumber}): ${notes?.trim() || resolution}`]
            .filter(Boolean)
            .join(' | '),
          updatedAt: nowIso,
        };
      });
      if (touched) {
        persistSerializedUnits(next, targetTenantId);
      }
      return next;
    });

    addAuditLog(
      'SITE_REQUEST_ACCEPTED',
      targetReq.requestNoteNumber || 'RN-REQ',
      senderLocName,
      isReturnToStock
        ? `Discrepancy Resolved — Confirmed Physical Return to ${senderLocName}: Restored short quantity (${shortLinesSummary.join(', ') || 'items'})${discrepancySerialsSet.size > 0 ? ` and re-activated Serials [${Array.from(discrepancySerialsSet).join(', ')}]` : ''}. Notes: ${notes?.trim() || 'Physical return verified.'}`
        : `Discrepancy Resolved — Written Off as Transit Loss/Damage at ${senderLocName}: Permanently wrote off short quantity (${shortLinesSummary.join(', ') || 'items'})${discrepancySerialsSet.size > 0 ? ` and marked Serials [${Array.from(discrepancySerialsSet).join(', ')}] as Scrapped` : ''}. Notes: ${notes?.trim() || 'Written off as transit loss/damage.'}`
    );

    return {
      success: true,
      message: isReturnToStock
        ? `Confirmed physical return to ${senderLocName}. Short stock and unreceived serials restored to Active stock.`
        : `Short shipment written off as Transit Loss/Damage and logged in Audit Trail.`,
    };
  };

  // Operational Workflows: Issue to Teams (Daily Dispatch)
  const issueStockToTeam = (
    data: Omit<TeamIssue, 'id' | 'issueNoteNumber' | 'issueDate' | 'issuedBy'>
  ): TeamIssue => {
    const targetTenantId = currentTenantIdRef.current;
    assertPermission('site-operation', data.siteId);
    // STRICT STOCK ENFORCEMENT: Validate positive numbers, consolidate duplicate item lines, and verify accepted stock balance
    const requestedByItem = new Map<string, number>();
    const serialsByItem = new Map<string, string[]>();
    for (const row of data.items || []) {
      const q = Number(row.quantity || 0);
      const itmObj = items.find((i) => i.id === row.itemId);
      assertValidUnitQuantity(q, itmObj, { contextLabel: 'Team Dispatch' });
      requestedByItem.set(row.itemId, (requestedByItem.get(row.itemId) || 0) + q);
      if (Array.isArray(row.serialNumbers) && row.serialNumbers.length > 0) {
        const prevList = serialsByItem.get(row.itemId) || [];
        serialsByItem.set(row.itemId, [...prevList, ...row.serialNumbers]);
      }
    }
    if (requestedByItem.size === 0) {
      throw new Error('Please add at least one item with a valid quantity greater than zero.');
    }

    const sourceSiteObj = sites.find((s) => s.id === data.siteId);
    const sourceSiteName = sourceSiteObj?.name || 'this site';
    const sourceLocType: SerializedUnitLocationType = sourceSiteObj?.isMainWarehouse
      ? 'HQ'
      : sourceSiteObj && isSubSite(sourceSiteObj)
      ? 'Sub-Site'
      : 'Region';
    const sourceLocId = sourceLocType === 'HQ' ? 'MAIN' : data.siteId;

    const batchSerials = new Set<string>();
    const validatedSerialsByItem = new Map<string, string[]>();

    for (const [itmId, reqQty] of requestedByItem.entries()) {
      const avail = getSiteItemStock(data.siteId, itmId).availableBalance;
      if (reqQty > avail) {
        const itmObj = items.find((i) => i.id === itmId);
        throw new Error(
          `Insufficient accepted stock at ${sourceSiteName} for "${itmObj?.itemName || itmId}". Requested: ${reqQty} ${itmObj?.unit || 'units'}, Available: ${avail} ${itmObj?.unit || 'units'}.`
        );
      }
      const checkedSerials = validateExactSerialSelection({
        itemId: itmId,
        requiredQty: reqQty,
        selectedSerials: serialsByItem.get(itmId),
        locationType: sourceLocType,
        locationId: sourceLocId,
        locationLabel: sourceSiteName,
        batchAlreadySelected: batchSerials,
      });
      if (checkedSerials.length > 0) {
        validatedSerialsByItem.set(itmId, checkedSerials);
      }
    }

    const consolidatedItems = Array.from(requestedByItem.entries()).map(([itemId, quantity]) => {
      const ser = validatedSerialsByItem.get(itemId);
      return {
        itemId,
        quantity,
        ...(ser && ser.length > 0 ? { serialNumbers: ser } : {}),
      };
    });
    const issueFp = consolidatedItems
      .map((r) => `${r.itemId}:${r.quantity}`)
      .sort()
      .join(',');
    assertNotDuplicateSubmission(`team-issue:${data.siteId}:${data.teamId}:${issueFp}`, 1800);

    const currentYear = new Date().getFullYear();
    const nextNum = getNextSequenceNumber(teamIssues.map((i) => i.issueNoteNumber));
    const issueNoteNumber = `IN-${currentYear}-${String(nextNum).padStart(4, '0')}`;

    // Audit M4: Collision-free workOrderRef generation & auto-increment upon commit
    const existingWoUpper = new Set(
      teamIssues.map((i) => (i.workOrderRef || '').trim().toUpperCase()).filter(Boolean)
    );
    const requestedWo = (data.workOrderRef || '').trim();
    const isAutoOrCollidingWo =
      !requestedWo ||
      requestedWo.toUpperCase() === 'WO-GENERAL' ||
      existingWoUpper.has(requestedWo.toUpperCase());
    let resolvedWorkOrderRef = requestedWo;
    if (isAutoOrCollidingWo) {
      let nextWoSeq = getNextSequenceNumber(teamIssues.map((i) => i.workOrderRef));
      resolvedWorkOrderRef = `WO-${currentYear}-${String(nextWoSeq).padStart(4, '0')}`;
      while (existingWoUpper.has(resolvedWorkOrderRef.toUpperCase())) {
        nextWoSeq += 1;
        resolvedWorkOrderRef = `WO-${currentYear}-${String(nextWoSeq).padStart(4, '0')}`;
      }
    }

    const nowIso = new Date().toISOString();
    const newIssue: TeamIssue = {
      ...data,
      workOrderRef: resolvedWorkOrderRef,
      items: consolidatedItems,
      id: `issue-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
      issueNoteNumber,
      issueDate: nowIso,
      issuedBy: actorDisplayName,
    };
    setTeamIssues((prev) => {
      // Guard against concurrent same-tick commits creating duplicate WO or Issue Note numbers
      const prevWoUpper = new Set(
        prev.map((i) => (i.workOrderRef || '').trim().toUpperCase()).filter(Boolean)
      );
      const prevInUpper = new Set(
        prev.map((i) => (i.issueNoteNumber || '').trim().toUpperCase()).filter(Boolean)
      );
      let commitWo = newIssue.workOrderRef;
      if (prevWoUpper.has(commitWo.toUpperCase())) {
        let seq = getNextSequenceNumber(prev.map((i) => i.workOrderRef));
        commitWo = `WO-${currentYear}-${String(seq).padStart(4, '0')}`;
        while (prevWoUpper.has(commitWo.toUpperCase())) {
          seq += 1;
          commitWo = `WO-${currentYear}-${String(seq).padStart(4, '0')}`;
        }
        newIssue.workOrderRef = commitWo;
      }
      let commitIn = newIssue.issueNoteNumber;
      if (prevInUpper.has(commitIn.toUpperCase())) {
        let seq = getNextSequenceNumber(prev.map((i) => i.issueNoteNumber));
        commitIn = `IN-${currentYear}-${String(seq).padStart(4, '0')}`;
        while (prevInUpper.has(commitIn.toUpperCase())) {
          seq += 1;
          commitIn = `IN-${currentYear}-${String(seq).padStart(4, '0')}`;
        }
        newIssue.issueNoteNumber = commitIn;
      }
      const next = [newIssue, ...prev];
      saveTenantData(targetTenantId, 'teamIssues', next);
      return next;
    });

    const team = teams.find((t) => t.id === newIssue.teamId);
    const site = sites.find((s) => s.id === newIssue.siteId);

    if (batchSerials.size > 0) {
      setSerializedUnits((prev) => {
        const next = prev.map((u) => {
          if (!u.isDeleted && batchSerials.has(u.serialNumber.trim().toUpperCase())) {
            return {
              ...u,
              currentLocationType: 'Team' as const,
              currentLocationId: newIssue.teamId,
              currentLocationName: team?.teamName || 'Field Team',
              assignedTeamId: newIssue.teamId,
              updatedAt: nowIso,
            };
          }
          return u;
        });
        persistSerializedUnits(next);
        return next;
      });
      validatedSerialsByItem.forEach((serials, itmId) => {
        const itmObj = items.find((i) => i.id === itmId);
        addAuditLog(
          'SERIALIZED_UNIT_TRANSFER',
          issueNoteNumber,
          site?.name || 'Site',
          `Issued Serialized Units (${site?.name || 'Site'} → Team "${team?.teamName || 'Team'}"): ${serials.length} unit(s) of "${itmObj?.itemName || itmId}" — Serials: [${serials.join(', ')}]`,
          itmObj?.itemCode,
          serials.length
        );
      });
    }

    const totalQty = newIssue.items.reduce((sum, i) => sum + i.quantity, 0);

    addAuditLog(
      'TEAM_ISSUE_DISPATCHED',
      issueNoteNumber,
      site?.name || 'Site',
      `Dispatched ${totalQty} unit(s) across ${newIssue.items.length} item(s) to ${team?.teamName || 'Team'}. Work Order: ${newIssue.workOrderRef}`
    );
    return newIssue;
  };

  // Operational Workflows: Team Returns
  const returnStockFromTeam = (
    data: Omit<TeamReturn, 'id' | 'returnVoucherNumber' | 'returnDate' | 'returnedBy'>
  ): TeamReturn => {
    assertPermission('site-operation', data.siteId);
    const qtyNum = Number(data.quantity);
    const returnItemObj = items.find((i) => i.id === data.itemId);
    assertValidUnitQuantity(qtyNum, returnItemObj, { contextLabel: 'Team Return' });

    // ENFORCE RULE: Stock must have been officially documented at this site branch (accepted transfer or sub-site return)
    const siteStock = getSiteItemStock(data.siteId, data.itemId);
    if (siteStock.received <= 0 && siteStock.returnedFromSubSitesGood <= 0) {
      throw new Error(
        'Return blocked: Stock has not been documented or transferred from Main Yard to this site branch.'
      );
    }

    // ENFORCE RULE: Team can only return stock to the specific site that issued it
    const siteCustody = computeTeamInHandStock(data.teamId, data.siteId);
    const heldAtThisSite = siteCustody.items.find((i) => i.itemId === data.itemId)?.currentInHand || 0;
    if (qtyNum > heldAtThisSite) {
      const targetSiteName = sites.find((s) => s.id === data.siteId)?.name || 'this site';
      throw new Error(
        `Return blocked: Team only holds ${heldAtThisSite} unit(s) of this item issued under "${targetSiteName}". Stock must be returned to the exact site from which it was issued.`
      );
    }

    const teamObj = teams.find((t) => t.id === data.teamId);
    const checkedSerials = validateExactSerialSelection({
      itemId: data.itemId,
      requiredQty: qtyNum,
      selectedSerials: data.serialNumbers,
      locationType: 'Team',
      locationId: data.teamId,
      locationLabel: teamObj?.teamName || 'Team',
    });

    assertNotDuplicateSubmission(
      `team-return:${data.siteId}:${data.teamId}:${data.itemId}:${qtyNum}:${data.condition}`,
      2000
    );

    const nextNum = getNextSequenceNumber(teamReturns.map((r) => r.returnVoucherNumber));
    const returnVoucherNumber = `RV-${new Date().getFullYear()}-${String(nextNum).padStart(4, '0')}`;
    const nowIso = new Date().toISOString();
    const newReturn: TeamReturn = {
      ...data,
      quantity: qtyNum,
      ...(checkedSerials.length > 0 ? { serialNumbers: checkedSerials } : {}),
      id: `ret-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
      returnVoucherNumber,
      returnDate: nowIso,
      returnedBy: actorDisplayName,
    };
    setTeamReturns((prev) => {
      const next = [newReturn, ...prev];
      saveTenantData(currentTenantIdRef.current, 'teamReturns', next);
      return next;
    });

    const team = teams.find((t) => t.id === newReturn.teamId);
    const site = sites.find((s) => s.id === newReturn.siteId);
    const item = items.find((i) => i.id === newReturn.itemId);

    if (checkedSerials.length > 0) {
      const destLocType: SerializedUnitLocationType = site?.isMainWarehouse
        ? 'HQ'
        : site && isSubSite(site)
        ? 'Sub-Site'
        : 'Region';
      const destLocId = destLocType === 'HQ' ? 'MAIN' : newReturn.siteId;
      const destStatus: SerializedUnitStatus =
        newReturn.condition === 'Damaged / Scrap'
          ? 'Scrapped'
          : newReturn.condition === 'Need to be Repaired'
          ? 'Needs Repair'
          : 'Active';
      const snSet = new Set(checkedSerials);
      setSerializedUnits((prev) => {
        const next = prev.map((u) => {
          if (!u.isDeleted && snSet.has(u.serialNumber.trim().toUpperCase())) {
            return {
              ...u,
              currentLocationType: destLocType,
              currentLocationId: destLocId,
              currentLocationName: site?.name || 'Site',
              assignedTeamId: null,
              status: destStatus,
              updatedAt: nowIso,
            };
          }
          return u;
        });
        persistSerializedUnits(next);
        return next;
      });
      addAuditLog(
        'SERIALIZED_UNIT_RETURN',
        returnVoucherNumber,
        site?.name || 'Site',
        `Team Serialized Return (${team?.teamName || 'Team'} → ${site?.name || 'Site'}): ${checkedSerials.length} unit(s) of "${item?.itemName || newReturn.itemId}" — Serials: [${checkedSerials.join(', ')}] (${newReturn.condition} → Team custody released; Site Status: ${destStatus})`,
        item?.itemCode,
        checkedSerials.length
      );
    }

    const needsRepairAuditSuffix =
      newReturn.condition === 'Need to be Repaired'
        ? ` Team custody released; received into "${site?.name || 'Site'}" under NEEDS_REPAIR state ready for dispatch to Head Office / Region.`
        : '';

    addAuditLog(
      'TEAM_RETURN_LOGGED',
      returnVoucherNumber,
      site?.name || 'Site',
      `Logged return of ${newReturn.quantity} ${item?.unit || 'units'} from ${team?.teamName || 'Team'} (${newReturn.condition})${checkedSerials.length > 0 ? ` [Serials: ${checkedSerials.join(', ')}]` : ''}.${needsRepairAuditSuffix} Verified Main Yard transfer documentation (${siteStock.received} ${item?.unit || 'units'} received). Reason: ${newReturn.reason}`,
      item?.itemCode,
      newReturn.quantity
    );
    return newReturn;
  };

  // Multi-Item Batch Return from Team to Site Branch
  const returnMultipleStockFromTeam = (data: {
    siteId: string;
    teamId: string;
    returnedBy?: string;
    reason: string;
    items: Array<{ itemId: string; quantity: number; condition: ReturnCondition; serialNumbers?: string[] }>;
  }): TeamReturn[] => {
    assertPermission('site-operation', data.siteId);
    const validRows = (data.items || []).filter(
      (r) => r.itemId && Number.isFinite(Number(r.quantity)) && Number(r.quantity) > 0
    );
    if (validRows.length === 0) {
      throw new Error('Please add at least one item with a valid return quantity greater than zero.');
    }

    const siteCustody = computeTeamInHandStock(data.teamId, data.siteId);
    const targetSiteObj = sites.find((s) => s.id === data.siteId);
    const targetSiteName = targetSiteObj?.name || 'this site';
    const teamObj = teams.find((t) => t.id === data.teamId);

    // Aggregate quantities per itemId in case the same item appears in multiple rows (e.g., Good + Damaged)
    const totalsByItem = new Map<string, number>();
    const rowValidatedSerials: Array<string[]> = [];
    const batchSerials = new Set<string>();

    for (const row of validRows) {
      const siteStock = getSiteItemStock(data.siteId, row.itemId);
      const itmObj = items.find((i) => i.id === row.itemId);
      assertValidUnitQuantity(Number(row.quantity), itmObj, { contextLabel: 'Team Return' });
      if (siteStock.received <= 0 && siteStock.returnedFromSubSitesGood <= 0) {
        throw new Error(
          `Return blocked for "${itmObj?.itemName || row.itemId}": Stock has not been documented or transferred from Main Yard to ${targetSiteName}.`
        );
      }
      totalsByItem.set(row.itemId, (totalsByItem.get(row.itemId) || 0) + Number(row.quantity));
      const checked = validateExactSerialSelection({
        itemId: row.itemId,
        requiredQty: Number(row.quantity),
        selectedSerials: row.serialNumbers,
        locationType: 'Team',
        locationId: data.teamId,
        locationLabel: teamObj?.teamName || 'Team',
        batchAlreadySelected: batchSerials,
      });
      rowValidatedSerials.push(checked);
    }

    for (const [itmId, totalQty] of totalsByItem.entries()) {
      const heldAtThisSite = siteCustody.items.find((i) => i.itemId === itmId)?.currentInHand || 0;
      if (totalQty > heldAtThisSite) {
        const itmObj = items.find((i) => i.id === itmId);
        throw new Error(
          `Return blocked for "${itmObj?.itemName || itmId}": Requested return quantity (${totalQty} ${itmObj?.unit || 'units'}) exceeds team's active in-hand balance issued under "${targetSiteName}" (${heldAtThisSite} ${itmObj?.unit || 'units'}).`
        );
      }
    }

    const batchFp = validRows
      .map((r) => `${r.itemId}:${Number(r.quantity)}:${r.condition}`)
      .sort()
      .join(',');
    assertNotDuplicateSubmission(`team-batch-return:${data.siteId}:${data.teamId}:${batchFp}`, 2000);

    const nextNum = getNextSequenceNumber(teamReturns.map((r) => r.returnVoucherNumber));
    const returnVoucherNumber = `RV-${new Date().getFullYear()}-${String(nextNum).padStart(4, '0')}`;
    const nowIso = new Date().toISOString();
    const returnedByPerson =
      (data.returnedBy && data.returnedBy.trim()) || actorDisplayName;
    const batchItemsSnapshot = validRows.map((r, idx) => ({
      itemId: r.itemId,
      quantity: Number(r.quantity),
      condition: r.condition,
      ...(rowValidatedSerials[idx].length > 0 ? { serialNumbers: rowValidatedSerials[idx] } : {}),
    }));

    const createdReturns: TeamReturn[] = validRows.map((row, idx) => ({
      id: `ret-${Date.now()}-${idx}`,
      returnVoucherNumber,
      siteId: data.siteId,
      teamId: data.teamId,
      returnedBy: returnedByPerson,
      returnDate: nowIso,
      itemId: row.itemId,
      quantity: Number(row.quantity),
      ...(rowValidatedSerials[idx].length > 0 ? { serialNumbers: rowValidatedSerials[idx] } : {}),
      condition: row.condition,
      reason: data.reason,
      batchItems: batchItemsSnapshot,
    }));

    setTeamReturns((prev) => {
      const next = [...createdReturns, ...prev];
      saveTenantData(currentTenantIdRef.current, 'teamReturns', next);
      return next;
    });

    if (batchSerials.size > 0) {
      const destLocType: SerializedUnitLocationType = targetSiteObj?.isMainWarehouse
        ? 'HQ'
        : targetSiteObj && isSubSite(targetSiteObj)
        ? 'Sub-Site'
        : 'Region';
      const destLocId = destLocType === 'HQ' ? 'MAIN' : data.siteId;
      const statusBySerial = new Map<string, SerializedUnitStatus>();
      validRows.forEach((row, idx) => {
        const destStatus: SerializedUnitStatus =
          row.condition === 'Damaged / Scrap'
            ? 'Scrapped'
            : row.condition === 'Need to be Repaired'
            ? 'Needs Repair'
            : 'Active';
        rowValidatedSerials[idx].forEach((sn) => statusBySerial.set(sn, destStatus));
      });

      setSerializedUnits((prev) => {
        const next = prev.map((u) => {
          const cleanSn = u.serialNumber.trim().toUpperCase();
          const newStatus = statusBySerial.get(cleanSn);
          if (!u.isDeleted && newStatus) {
            return {
              ...u,
              currentLocationType: destLocType,
              currentLocationId: destLocId,
              currentLocationName: targetSiteName,
              assignedTeamId: null,
              status: newStatus,
              updatedAt: nowIso,
            };
          }
          return u;
        });
        persistSerializedUnits(next);
        return next;
      });

      validRows.forEach((row, idx) => {
        const serials = rowValidatedSerials[idx];
        if (serials.length === 0) return;
        const itmObj = items.find((i) => i.id === row.itemId);
        const destStatus: SerializedUnitStatus =
          row.condition === 'Damaged / Scrap'
            ? 'Scrapped'
            : row.condition === 'Need to be Repaired'
            ? 'Needs Repair'
            : 'Active';
        addAuditLog(
          'SERIALIZED_UNIT_RETURN',
          returnVoucherNumber,
          targetSiteName,
          `Team Serialized Return (${teamObj?.teamName || 'Team'} → ${targetSiteName}): ${serials.length} unit(s) of "${itmObj?.itemName || row.itemId}" — Serials: [${serials.join(', ')}] (${row.condition} → Team custody released; Site Status: ${destStatus})`,
          itmObj?.itemCode,
          serials.length
        );
      });
    }

    const team = teams.find((t) => t.id === data.teamId);
    const site = sites.find((s) => s.id === data.siteId);
    const summaryText = createdReturns
      .map((r) => {
        const itm = items.find((i) => i.id === r.itemId);
        return `${r.quantity} ${itm?.unit || 'units'} of ${itm?.itemCode || r.itemId} (${r.condition})`;
      })
      .join(', ');
    const hasNeedsRepair = createdReturns.some((r) => r.condition === 'Need to be Repaired');
    const needsRepairSuffix = hasNeedsRepair
      ? ` Team custody released; "Need to be Repaired" item(s) received into "${site?.name || 'Site'}" under NEEDS_REPAIR state ready for dispatch to Head Office / Region.`
      : '';

    addAuditLog(
      'TEAM_RETURN_LOGGED',
      returnVoucherNumber,
      site?.name || 'Site',
      `Logged batch return (${createdReturns.length} item(s): ${summaryText}) from ${team?.teamName || 'Team'} to ${site?.name || 'Site'}.${needsRepairSuffix} Reason: ${data.reason}`,
      items.find((i) => i.id === createdReturns[0]?.itemId)?.itemCode,
      createdReturns.reduce((acc, r) => acc + r.quantity, 0)
    );

    return createdReturns;
  };

  // Operational Workflows: Project Material Usages (Custody Deduction)
  const logProjectMaterialUsage = (
    data: Omit<ProjectMaterialUsage, 'id' | 'usageVoucherNumber' | 'loggedBy'>
  ): ProjectMaterialUsage => {
    assertPermission('site-operation', data.siteId);
    const nextNum = getNextSequenceNumber(projectUsages.map((u) => u.usageVoucherNumber));
    const usageVoucherNumber = `PU-${new Date().getFullYear()}-${String(nextNum).padStart(4, '0')}`;
    const site = sites.find((s) => s.id === data.siteId);
    const team = teams.find((t) => t.id === data.teamId);
    const proj = projects.find((p) => p.id === data.projectId);
    const recLock = getProjectFocReconciliationState(data.projectId || data.parentProjectId);
    if (recLock.isLocked) {
      throw new Error(recLock.lockReason);
    }
    const teamName = data.teamName || team?.teamName || 'Field Team';
    const projName = data.projectName || proj?.projectName || 'Project';
    const leaderName = data.supervisorOrLeaderName || data.supervisorOrLeader || team?.teamLeaderName || 'Supervisor';

    // ENFORCE STRICT SITE-ISOLATED TEAM CUSTODY (aggregating duplicate item rows so split lines can never bypass limits):
    const siteCustody = computeTeamInHandStock(data.teamId, data.siteId);
    const fullTeamCustody = computeTeamInHandStock(data.teamId);
    const totalsNeededByItem = new Map<string, number>();
    for (const row of data.items || []) {
      const q = Number(row.quantity || 0);
      const wq = Number(row.wastageQuantity || 0);
      if (!Number.isFinite(q) || q < 0 || !Number.isFinite(wq) || wq < 0) {
        const itmObj = items.find((i) => i.id === row.itemId);
        throw new Error(`Invalid negative quantity entered for "${itmObj?.itemName || row.itemId}".`);
      }
      const neededQty = q + wq;
      if (neededQty <= 0) continue;
      totalsNeededByItem.set(row.itemId, (totalsNeededByItem.get(row.itemId) || 0) + neededQty);
    }

    if (totalsNeededByItem.size === 0) {
      throw new Error('Please enter at least one material item with a positive installed or wastage quantity.');
    }

    for (const [itmId, neededQty] of totalsNeededByItem.entries()) {
      const heldAtThisSite = siteCustody.items.find((i) => i.itemId === itmId)?.currentInHand || 0;
      if (neededQty > heldAtThisSite) {
        const itmObj = items.find((i) => i.id === itmId);
        const prevGroupWithItem = (fullTeamCustody.previousSitesStockToReturn || []).find((g) =>
          g.items.some((gi) => gi.itemId === itmId && gi.currentInHand > 0)
        );
        if (prevGroupWithItem) {
          const prevItem = prevGroupWithItem.items.find((gi) => gi.itemId === itmId);
          throw new Error(
            `Site Stock Isolation Rule: "${itmObj?.itemName || itmId}" has only ${heldAtThisSite} ${
              itmObj?.unit || 'units'
            } issued under "${site?.name || 'current site'}" (Requested: ${neededQty}). The ${
              prevItem?.currentInHand || 0
            } ${itmObj?.unit || 'units'} under "${prevGroupWithItem.sectionLabel}" belong to ${
              prevGroupWithItem.siteName
            } and must be returned to ${prevGroupWithItem.siteName} — they cannot be used at "${
              site?.name || 'current site'
            }".`
          );
        }
        throw new Error(
          `Insufficient stock under "${site?.name || 'selected site'}": ${teamName} holds ${heldAtThisSite} ${
            itmObj?.unit || 'units'
          } of "${itmObj?.itemName || itmId}" at "${site?.name || 'this site'}", but ${neededQty} ${
            itmObj?.unit || 'units'
          } was entered.`
        );
      }
    }

    const usageFp = Array.from(totalsNeededByItem.entries())
      .map(([k, v]) => `${k}:${v}`)
      .sort()
      .join(',');
    assertNotDuplicateSubmission(`usage:${data.siteId}:${data.teamId}:${data.projectId}:${usageFp}`, 1800);

    // Enforce exact active serial selection from Team custody for serialized items & track Consumed/Scrapped status transitions (Audit C11)
    const batchSelectedSerials = new Set<string>();
    const serialStatusTransitions = new Map<string, { itemId: string; nextStatus: SerializedUnitStatus }>();
    const normalizedUsageItems: ProjectUsageItemRow[] = (data.items || []).map((row) => {
      const q = Number(row.quantity || 0);
      const wq = Number(row.wastageQuantity || 0);
      const neededQty = q + wq;
      const catItem = items.find((i) => i.id === row.itemId && !i.isDeleted);
      if (isSerializedAssetItem(catItem) && neededQty > 0) {
        if (Math.round(q) !== q || Math.round(wq) !== wq) {
          throw new Error(
            `Serialized item "${catItem?.itemName || row.itemId}" requires whole-number installed and wastage quantities.`
          );
        }
        const validated = validateExactSerialSelection({
          itemId: row.itemId,
          requiredQty: neededQty,
          selectedSerials: row.serialNumbers,
          locationType: 'Team',
          locationId: data.teamId,
          locationLabel: teamName,
          batchAlreadySelected: batchSelectedSerials,
        });
        validated.forEach((sn, idx) => {
          serialStatusTransitions.set(sn, {
            itemId: row.itemId,
            nextStatus: idx < q ? 'Consumed' : 'Scrapped',
          });
        });
        return { ...row, serialNumbers: validated };
      }
      return { ...row };
    });

    const submissionIso = new Date().toISOString();
    const rawDateInput = data.usageDate || data.date;
    const resolvedTimestamp = resolveTimestampForDateInput(rawDateInput, submissionIso, currentTenant?.country);
    const cleanUsageDay =
      rawDateInput && /^\d{4}-\d{2}-\d{2}/.test(rawDateInput.trim())
        ? rawDateInput.trim().slice(0, 10)
        : formatIsoToCountryYyyyMmDd(resolvedTimestamp, currentTenant?.country);

    const newUsage: ProjectMaterialUsage = {
      ...data,
      items: normalizedUsageItems,
      id: `pu-${Date.now()}`,
      usageVoucherNumber,
      date: resolvedTimestamp,
      usageDate: cleanUsageDay,
      createdAt: submissionIso,
      teamName,
      projectName: projName,
      parentProjectId: data.parentProjectId || proj?.parentProjectId || undefined,
      parentProjectName: data.parentProjectName || proj?.parentProjectName || undefined,
      customerName: data.customerName || proj?.customerName || '',
      customerPhone: data.customerPhone || proj?.customerPhone || '',
      siteIdentifier: data.siteIdentifier || proj?.siteIdentifier || '',
      ncNumber: data.ncNumber || proj?.ncNumber || undefined,
      ontSerialNo: data.ontSerialNo || proj?.ontSerialNo || undefined,
      customerAddress: data.customerAddress || proj?.customerAddress || undefined,
      exchangeArea: data.exchangeArea || proj?.exchangeArea || undefined,
      projectTypeId: data.projectTypeId || proj?.projectTypeId || '',
      projectTypeName: data.projectTypeName || proj?.projectTypeName || '',
      customFieldValues:
        data.customFieldValues && Object.keys(data.customFieldValues).length > 0
          ? data.customFieldValues
          : proj?.customFieldValues || undefined,
      supervisorOrLeader: leaderName,
      supervisorOrLeaderName: leaderName,
      loggedBy: actorDisplayName,
    };
    if (
      proj &&
      data.customFieldValues &&
      Object.keys(data.customFieldValues).length > 0
    ) {
      updateProject(proj.id, {
        customFieldValues: {
          ...(proj.customFieldValues || {}),
          ...data.customFieldValues,
        },
      });
    }
    setProjectUsages((prev) => {
      const next = [newUsage, ...prev];
      saveTenantData(currentTenantIdRef.current, 'projectUsages', next);
      return next;
    });

    // Automatic Forward Stage Progression: when consumption is logged on a project with Client FOC records linked, promote from UNISSUED_STORE/unset to WIP_PAT_PENDING (strictly never downgrading PAT_COMPLETED_INV_PENDING or INVOICED_CLOSED, and strictly ignoring non-FOC projects)
    const rootUsagePid = data.parentProjectId || proj?.parentProjectId || data.projectId;
    const hasFocLinkedStock = clientFreeIssues.some(
      (v) =>
        !v.isDeleted &&
        (v.projectId === data.projectId ||
          v.projectId === rootUsagePid ||
          v.parentProjectId === rootUsagePid)
    );

    if (hasFocLinkedStock && (data.projectId || rootUsagePid)) {
      const activeTenantId = currentTenantIdRef.current || currentTenantId;
      setProjects((prev) => {
        let changed = false;
        const updated = prev.map((p) => {
          if (p.id !== data.projectId && p.id !== rootUsagePid) {
            return p;
          }
          if (!canAutoPromoteFocStage(p.reconciliationStage, 'WIP_PAT_PENDING')) {
            return p;
          }
          changed = true;
          return {
            ...p,
            reconciliationStage: 'WIP_PAT_PENDING' as const,
            stageUpdatedAt: submissionIso,
            updatedAt: submissionIso,
          };
        });
        if (!changed) return prev;
        saveTenantData(activeTenantId, 'projects', updated);
        const isMaster = activeTenantId === DEFAULT_TENANT.id || activeTenantId === 'tenant-apex-main';
        if (isMaster) {
          writeProjectsToFirebase(updated).catch(console.warn);
        }
        return updated;
      });
    }

    if (serialStatusTransitions.size > 0) {
      setSerializedUnits((prev) => {
        let changed = false;
        const next = prev.map((u) => {
          if (u.isDeleted) return u;
          const sn = u.serialNumber.trim().toUpperCase();
          const tr = serialStatusTransitions.get(sn);
          if (tr && tr.itemId === u.itemId) {
            changed = true;
            return {
              ...u,
              status: tr.nextStatus,
              inTransitRequestId: undefined,
              updatedAt: submissionIso,
            };
          }
          return u;
        });
        if (changed) {
          persistSerializedUnits(next);
        }
        return changed ? next : prev;
      });
    }

    const totalQty = newUsage.items.reduce((sum, i) => sum + Number(i.quantity || 0), 0);
    const totalWastageQty = newUsage.items.reduce((sum, i) => sum + Number(i.wastageQuantity || 0), 0);
    addAuditLog(
      'PROJECT_MATERIAL_USED',
      usageVoucherNumber,
      site?.name || 'Site',
      `Logged usage of ${totalQty} installed unit(s)${totalWastageQty > 0 ? ` + ${totalWastageQty} wastage unit(s)` : ''} across ${newUsage.items.length} item(s) on Project "${projName}" by ${teamName} (Lead: ${leaderName})${serialStatusTransitions.size > 0 ? `. Serials: [${Array.from(serialStatusTransitions.keys()).join(', ')}]` : ''}`
    );
    return newUsage;
  };

  const createCrossProjectOverrideRequest = (
    data: Omit<CrossProjectOverrideRequest, 'id' | 'requestNumber' | 'status' | 'requestedDate' | 'requestedBy'>
  ): CrossProjectOverrideRequest => {
    assertPermission('site-operation', data.siteId);
    const targetRecLock = getProjectFocReconciliationState(data.projectId);
    if (targetRecLock.isLocked) {
      throw new Error(targetRecLock.lockReason);
    }
    const nextNum = getNextSequenceNumber(crossProjectRequests.map((r) => r.requestNumber));
    const requestNumber = `OVR-${new Date().getFullYear()}-${String(nextNum).padStart(4, '0')}`;
    const newReq: CrossProjectOverrideRequest = {
      ...data,
      id: `ovr-${Date.now()}`,
      requestNumber,
      status: 'Pending Admin Review',
      requestedDate: new Date().toISOString(),
      requestedBy: actorDisplayName,
    };
    setCrossProjectRequests((prev) => {
      const next = [newReq, ...prev];
      saveToStorage('crossProjectRequests', next);
      saveTenantData(currentTenantIdRef.current, 'crossProjectRequests', next);
      return next;
    });

    addAuditLog(
      'RESERVED_ITEM_CROSS_PROJECT_OVERRIDE',
      requestNumber,
      sites.find((s) => s.id === data.siteId)?.name || 'Site',
      `Submitted Cross-Project Stock Override Review Request ${requestNumber} for project "${data.projectName}" by ${newReq.requestedBy}`
    );
    return newReq;
  };

  const acceptCrossProjectOverrideRequest = (requestId: string, adminNotes?: string) => {
    assertPermission('central-admin');
    const req = crossProjectRequests.find((r) => r.id === requestId);
    if (!req || req.status !== 'Pending Admin Review') return;
    const reqRecLock = getProjectFocReconciliationState(req.usagePayload?.projectId || req.projectId);
    if (reqRecLock.isLocked) {
      throw new Error(reqRecLock.lockReason);
    }
    assertNotDuplicateSubmission(`ovr-accept:${requestId}`, 2500);

    if (req.usagePayload) {
      logProjectMaterialUsage(req.usagePayload);
    }

    const nowIso = new Date().toISOString();
    setCrossProjectRequests((prev) => {
      const next = prev.map((r) =>
        r.id === requestId ? { ...r, status: 'Accepted' as const, adminNotes, updatedAt: nowIso } : r
      );
      saveToStorage('crossProjectRequests', next);
      saveTenantData(currentTenantIdRef.current, 'crossProjectRequests', next);
      return next;
    });

    addAuditLog(
      'RESERVED_ITEM_CROSS_PROJECT_OVERRIDE',
      req.requestNumber,
      'Central HQ',
      `Admin ACCEPTED Cross-Project Stock Override Request ${req.requestNumber} for project "${req.projectName}". Material usage successfully logged and stock deducted.`
    );
  };

  const rejectCrossProjectOverrideRequest = (requestId: string, adminNotes?: string) => {
    assertPermission('central-admin');
    const req = crossProjectRequests.find((r) => r.id === requestId);
    if (!req || req.status !== 'Pending Admin Review') return;

    const nowIso = new Date().toISOString();
    setCrossProjectRequests((prev) => {
      const next = prev.map((r) =>
        r.id === requestId ? { ...r, status: 'Rejected' as const, adminNotes, updatedAt: nowIso } : r
      );
      saveToStorage('crossProjectRequests', next);
      saveTenantData(currentTenantIdRef.current, 'crossProjectRequests', next);
      return next;
    });

    addAuditLog(
      'RESERVED_ITEM_CROSS_PROJECT_OVERRIDE',
      req.requestNumber,
      'Central HQ',
      `Admin REJECTED Cross-Project Stock Override Request ${req.requestNumber} for project "${req.projectName}". Reason: ${adminNotes || 'Not specified'}`
    );
  };

  // Client Free-Issue Stock (Client / Principal Project Materials)
  const addClientFreeIssue = (
    data: Omit<ClientFreeIssueEntry, 'id' | 'voucherNumber' | 'createdAt' | 'isDeleted'>
  ): ClientFreeIssueEntry => {
    assertPermission('procurement-admin');
    const recLock = getProjectFocReconciliationState(data.projectId || data.parentProjectId);
    if (recLock.isLocked) {
      throw new Error(recLock.lockReason);
    }
    // Validate positive quantities, batch exact serial numbers for serialized items, and consolidate non-serialized rows
    const itemMap = new Map<string, ClientFreeIssueItemRow>();
    const voucherSerials = new Set<string>();
    const serializedRowsToRegister: Array<{ row: ClientFreeIssueItemRow; item: Item; serials: string[] }> = [];

    for (const row of data.items || []) {
      const q = Number(row.quantity || 0);
      if (!row.itemId || !Number.isFinite(q) || q <= 0) {
        throw new Error('Client FOC item quantity must be a valid number greater than zero.');
      }
      const catalogItem = items.find((i) => i.id === row.itemId && !i.isDeleted);
      const isSer = isSerializedAssetItem(catalogItem);

      if (isSer) {
        const intQty = Math.round(q);
        if (intQty !== q || intQty <= 0) {
          throw new Error(
            `Serialized item "${catalogItem?.itemName || 'Asset'}" in FOC receiving requires a whole-number quantity.`
          );
        }
        const rawList =
          Array.isArray(row.serialNumbers) && row.serialNumbers.length > 0
            ? row.serialNumbers
            : row.serialNumber
            ? [row.serialNumber]
            : [];
        const cleanSerials = rawList.map((s) => (s || '').trim().toUpperCase()).filter(Boolean);
        if (cleanSerials.length !== intQty) {
          throw new Error(
            `Serialized FOC Receipt Required: Enter exact ${intQty} unique Serial Number(s) for "${catalogItem?.itemName || 'Serialized Asset'}" (entered ${cleanSerials.length}).`
          );
        }
        for (const cleanSerial of cleanSerials) {
          if (voucherSerials.has(cleanSerial)) {
            throw new Error(`Duplicate Serial Number / Asset ID "${cleanSerial}" found within this FOC voucher.`);
          }
          const dup = isSerialNumberDuplicate(cleanSerial);
          if (dup.isDuplicate) {
            throw new Error(
              `Serial Number / Asset ID "${cleanSerial}" is already registered${dup.existingUnit ? ` for "${dup.existingUnit.itemName}"` : ''}. Duplicate serials are blocked.`
            );
          }
          voucherSerials.add(cleanSerial);
        }
        itemMap.set(`${row.itemId}::SN::${cleanSerials.join(',')}`, {
          ...row,
          quantity: intQty,
          ...(cleanSerials.length === 1 ? { serialNumber: cleanSerials[0] } : {}),
          serialNumbers: cleanSerials,
        });
        if (catalogItem) {
          serializedRowsToRegister.push({ row, item: catalogItem, serials: cleanSerials });
        }
      } else {
        const prevRow = itemMap.get(row.itemId);
        if (prevRow) {
          prevRow.quantity += q;
          if (row.remarks && !prevRow.remarks) prevRow.remarks = row.remarks;
        } else {
          itemMap.set(row.itemId, { ...row, quantity: q });
        }
      }
    }
    if (itemMap.size === 0) {
      throw new Error('Client FOC voucher must include at least one item with quantity greater than zero.');
    }
    const cleanItems = Array.from(itemMap.values());
    const focFp = cleanItems
      .map((r) => `${r.itemId}:${r.quantity}:${(r.serialNumbers || (r.serialNumber ? [r.serialNumber] : [])).join('|')}`)
      .sort()
      .join(',');
    assertNotDuplicateSubmission(`foc-add:${data.projectId}:${data.dispatchNoteNo || ''}:${focFp}`, 2000);

    const nextNum = getNextSequenceNumber(clientFreeIssues.map((e) => e.voucherNumber));
    const voucherNumber = `FOC-${new Date().getFullYear()}-${String(nextNum).padStart(4, '0')}`;
    const submissionIso = new Date().toISOString();
    const resolvedReceivedDate = resolveTimestampForDateInput(
      data.receivedDate,
      submissionIso,
      currentTenant?.country
    );
    const newEntry: ClientFreeIssueEntry = {
      ...data,
      items: cleanItems,
      id: `foc-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
      voucherNumber,
      receivedDate: resolvedReceivedDate,
      createdAt: submissionIso,
      isDeleted: false,
    };
    setClientFreeIssues((prev) => {
      const next = [newEntry, ...prev];
      saveToStorage('clientFreeIssues', next);
      saveTenantData(currentTenantIdRef.current, 'clientFreeIssues', next);
      return next;
    });

    // Auto Stage 1: When Client FOC Stock-In is logged against a project with no reconciliationStage set, automatically set it to 'UNISSUED_STORE' (strictly never downgrading existing stages)
    if (newEntry.projectId || newEntry.parentProjectId) {
      const activeTenantId = currentTenantIdRef.current || currentTenantId;
      setProjects((prev) => {
        const directTarget = prev.find((p) => p.id === newEntry.projectId);
        const rootParentId = newEntry.parentProjectId || directTarget?.parentProjectId;
        let changed = false;
        const updated = prev.map((p) => {
          if (p.id !== newEntry.projectId && (!rootParentId || p.id !== rootParentId)) {
            return p;
          }
          if (!canAutoPromoteFocStage(p.reconciliationStage, 'UNISSUED_STORE')) {
            return p;
          }
          changed = true;
          return {
            ...p,
            reconciliationStage: 'UNISSUED_STORE' as const,
            stageUpdatedAt: submissionIso,
            updatedAt: submissionIso,
          };
        });
        if (!changed) return prev;
        saveTenantData(activeTenantId, 'projects', updated);
        const isMaster = activeTenantId === DEFAULT_TENANT.id || activeTenantId === 'tenant-apex-main';
        if (isMaster) {
          writeProjectsToFirebase(updated).catch(console.warn);
        }
        return updated;
      });
    }

    if (serializedRowsToRegister.length > 0) {
      // Resolve exact physical location for FOC serialized units (Audit C8: never hardcode HQ/MAIN when delivered directly to a site branch)
      const rawStorageLoc = (newEntry.storageLocation || '').trim();
      const rawStorageLocLower = rawStorageLoc.toLowerCase();
      const matchedFocSite = rawStorageLoc
        ? sites.find(
            (s) =>
              !s.isDeleted &&
              (s.id === rawStorageLoc || s.name.trim().toLowerCase() === rawStorageLocLower)
          )
        : undefined;
      const isMainFocLocation =
        !rawStorageLoc ||
        rawStorageLoc.toUpperCase() === 'MAIN' ||
        rawStorageLocLower === 'main central warehouse' ||
        rawStorageLocLower === 'main warehouse' ||
        Boolean(matchedFocSite?.isMainWarehouse);

      const focLocationType: SerializedUnitLocationType = isMainFocLocation
        ? 'HQ'
        : matchedFocSite && (isSubSite(matchedFocSite) || Boolean(matchedFocSite.parentSiteId))
        ? 'Sub-Site'
        : 'Region';
      const focLocationId = isMainFocLocation
        ? 'MAIN'
        : matchedFocSite?.id || rawStorageLoc;
      const focLocationName = isMainFocLocation
        ? matchedFocSite?.name || 'Main Central Warehouse'
        : matchedFocSite?.name || rawStorageLoc;

      const newUnits: SerializedUnit[] = [];
      serializedRowsToRegister.forEach((sr, rowIdx) => {
        sr.serials.forEach((sn, unitIdx) => {
          newUnits.push({
            id: `ser-${Date.now()}-${Math.random().toString(36).substring(2, 6)}-${rowIdx}-${unitIdx}`,
            serialNumber: sn,
            itemId: sr.item.id,
            itemCode: sr.item.itemCode,
            itemName: sr.item.itemName,
            category: sr.item.category,
            grnRef: voucherNumber,
            receivedDate: resolvedReceivedDate,
            currentLocationType: focLocationType,
            currentLocationId: focLocationId,
            currentLocationName: focLocationName,
            status: 'Active',
            unitCost: sr.item.unitPrice,
            notes: sr.row.remarks || `Client FOC from ${newEntry.clientName} for ${newEntry.projectName}`,
            registeredBy: newEntry.receivedBy || actorDisplayName,
            updatedAt: submissionIso,
            isDeleted: false,
          });
        });
      });
      setSerializedUnits((prev) => {
        const next = [...newUnits, ...prev];
        persistSerializedUnits(next);
        return next;
      });
      serializedRowsToRegister.forEach((sr) => {
        addAuditLog(
          'SERIALIZED_GRN_RECEIPT',
          voucherNumber,
          focLocationName,
          `FOC Serialized Receipt: Received ${sr.serials.length} unit(s) of "${sr.item.itemName}" at ${focLocationName} (${focLocationType}) from "${newEntry.clientName}" for Project "${newEntry.projectName}" — Serials: [${sr.serials.join(', ')}]`,
          sr.item.itemCode,
          sr.serials.length
        );
      });
    }

    const totalQty = newEntry.items.reduce((sum, it) => sum + (Number(it.quantity) || 0), 0);
    addAuditLog(
      'CLIENT_FREE_ISSUE_RECEIVED',
      voucherNumber,
      newEntry.storageLocation || 'Main Warehouse',
      `Received Client Free-Issue Stock: ${totalQty} units across ${newEntry.items.length} row(s) from "${newEntry.clientName}" for Project "${newEntry.projectName}" (Dispatch Note: ${newEntry.dispatchNoteNo})`
    );
    return newEntry;
  };

  const updateClientFreeIssue = (id: string, updates: Partial<ClientFreeIssueEntry>) => {
    assertPermission('procurement-admin');
    const existing = clientFreeIssues.find((e) => e.id === id);
    if (existing) {
      const existingLock = getProjectFocReconciliationState(existing.projectId || existing.parentProjectId);
      if (existingLock.isLocked) {
        throw new Error(existingLock.lockReason);
      }
    }
    if (updates.projectId || updates.parentProjectId) {
      const targetLock = getProjectFocReconciliationState(updates.projectId || updates.parentProjectId);
      if (targetLock.isLocked) {
        throw new Error(targetLock.lockReason);
      }
    }
    // Prevent reducing FOC voucher quantities below already dispatched or consumed quantities
    if (existing && updates.items) {
      const newQtyByItem = new Map<string, number>();
      for (const row of updates.items) {
        const q = Number(row.quantity || 0);
        if (!Number.isFinite(q) || q <= 0) {
          throw new Error('Client FOC item quantity must be greater than zero.');
        }
        newQtyByItem.set(row.itemId, (newQtyByItem.get(row.itemId) || 0) + q);
      }
      const oldQtyByItem = new Map<string, number>();
      for (const row of existing.items || []) {
        oldQtyByItem.set(row.itemId, (oldQtyByItem.get(row.itemId) || 0) + Number(row.quantity || 0));
      }
      const affectedItemIds = new Set([...oldQtyByItem.keys(), ...newQtyByItem.keys()]);
      for (const itmId of affectedItemIds) {
        const oldQ = oldQtyByItem.get(itmId) || 0;
        const newQ = newQtyByItem.get(itmId) || 0;
        if (newQ < oldQ) {
          const bal = computeClientFreeStockBalance(existing.projectId, itmId);
          const projectedTotalReceived = Math.max(0, bal.totalReceived - oldQ + newQ);
          const committedFloor = Math.max(bal.dispatchedToSites, bal.totalUsed);
          if (projectedTotalReceived < committedFloor) {
            const itmObj = items.find((i) => i.id === itmId);
            throw new Error(
              `Cannot reduce "${itmObj?.itemName || itmId}" below already dispatched/used quantity (${committedFloor} ${itmObj?.unit || 'units'}).`
            );
          }
        }
      }
    }
    const nowIso = new Date().toISOString();
    const resolvedUpdates: Partial<ClientFreeIssueEntry> = { ...updates, updatedAt: nowIso };
    if (updates.receivedDate !== undefined) {
      resolvedUpdates.receivedDate = resolveTimestampForDateInput(
        updates.receivedDate,
        existing?.receivedDate || existing?.createdAt,
        currentTenant?.country
      );
    }
    setClientFreeIssues((prev) => {
      const next = prev.map((entry) => (entry.id === id ? { ...entry, ...resolvedUpdates } : entry));
      saveToStorage('clientFreeIssues', next);
      saveTenantData(currentTenantIdRef.current, 'clientFreeIssues', next);
      return next;
    });
    if (existing) {
      const updatedProjName = updates.projectName || existing.projectName;
      const updatedBranchName = updates.assignedSiteName || existing.assignedSiteName || 'Site Branch';
      const projChangeNote =
        updates.projectId && updates.projectId !== existing.projectId
          ? `Reassigned Project from "${existing.projectName}" to "${updatedProjName}" (Branch: ${updatedBranchName})`
          : `Updated FOC voucher for Project "${updatedProjName}" (Branch: ${updatedBranchName})`;
      addAuditLog(
        'CLIENT_FREE_ISSUE_RECEIVED',
        existing.voucherNumber,
        updates.storageLocation || existing.storageLocation || 'Main Warehouse',
        `Admin Corrected Client FOC Voucher ${existing.voucherNumber} (DN: ${updates.dispatchNoteNo || existing.dispatchNoteNo}): ${projChangeNote}`
      );
    }
  };

  const clientFreeStockCache = useMemo(
    () => new Map<string, ReturnType<typeof computeClientFreeStockBalance>>(),
    [projects, sites, clientFreeIssues, mainStockEntries, stockRequests, projectUsages, branchReturns]
  );

  const computeClientFreeStockBalance = (projectId: string, itemId: string) => {
    const targetProj = projects.find((p) => p.id === projectId);
    const parentProj =
      targetProj?.parentProjectId
        ? projects.find((p) => p.id === targetProj.parentProjectId && !p.isDeleted)
        : undefined;
    const rootProjectId = parentProj ? parentProj.id : (targetProj?.parentProjectId || projectId);
    const rootProjObj = parentProj || projects.find((p) => p.id === rootProjectId);
    const rootProjectName =
      parentProj?.projectName || targetProj?.parentProjectName || targetProj?.projectName || 'Project';
    const childSubProjects = projects.filter(
      (p) =>
        !p.isDeleted &&
        p.id !== rootProjectId &&
        (p.parentProjectId === rootProjectId ||
          projectUsages.some(
            (u) => !u.isDeleted && u.projectId === p.id && u.parentProjectId === rootProjectId
          ))
    );
    const isSubProjectPool =
      Boolean(targetProj?.parentProjectId) ||
      targetProj?.projectScope === 'main' ||
      childSubProjects.length > 0;

    const familyIds = new Set<string>([
      rootProjectId,
      projectId,
      ...childSubProjects.map((sp) => sp.id),
    ]);

    const familyNamesLower = new Set<string>(
      [
        rootProjObj?.projectName,
        rootProjObj?.projectId,
        targetProj?.projectName,
        targetProj?.projectId,
        ...childSubProjects.flatMap((sp) => [sp.projectName, sp.projectId]),
      ]
        .filter(Boolean)
        .map((s) => String(s).trim().toLowerCase())
    );

    const nonMainSites = sites.filter((s) => !s.isMainWarehouse && !s.isDeleted);
    const nonMainSiteIdSet = new Set(nonMainSites.map((s) => s.id));
    const nonMainSiteNameLowerSet = new Set(
      nonMainSites.filter((s) => s.name).map((s) => s.name.trim().toLowerCase())
    );
    const isDirectSiteDelivery = (storageLoc?: string): boolean => {
      const raw = (storageLoc || '').trim();
      if (!raw || raw.toUpperCase() === 'MAIN' || mainWarehouseSiteIdsSet.has(raw)) return false;
      if (nonMainSiteIdSet.has(raw)) return true;
      const lower = raw.toLowerCase();
      if (
        lower.includes('main') &&
        (lower.includes('warehouse') || lower.includes('central') || lower.includes('hq'))
      ) {
        return false;
      }
      return nonMainSiteNameLowerSet.has(lower);
    };

    const matchingFocEntries = clientFreeIssues.filter(
      (e) => !e.isDeleted && (familyIds.has(e.projectId) || (e.parentProjectId && e.parentProjectId === rootProjectId))
    );
    const focClientNamesSet = new Set<string>();
    let hqDirectReceived = 0;
    let siteDirectReceived = 0;

    matchingFocEntries.forEach((entry) => {
      const entryQty = (entry.items || [])
        .filter((it) => it.itemId === itemId)
        .reduce((s, row) => s + (Number(row.quantity) || 0), 0);
      if (entryQty > 0 && entry.clientName?.trim()) {
        focClientNamesSet.add(entry.clientName.trim());
      }
      if (entryQty > 0) {
        if (isDirectSiteDelivery(entry.storageLocation)) {
          siteDirectReceived += entryQty;
        } else {
          hqDirectReceived += entryQty;
        }
      }
    });
    const totalReceived = hqDirectReceived + siteDirectReceived;

    if (focClientNamesSet.size === 0) {
      matchingFocEntries.forEach((entry) => {
        if (entry.clientName?.trim()) focClientNamesSet.add(entry.clientName.trim());
      });
    }
    if (focClientNamesSet.size === 0) {
      const fallbackClient = rootProjObj?.customerName?.trim() || targetProj?.customerName?.trim();
      if (fallbackClient) focClientNamesSet.add(fallbackClient);
    }
    const clientNames = Array.from(focClientNamesSet);
    const clientName = clientNames.join(', ');

    // Check if this item is only stocked in this single root project's FOC pool (and has 0 company GRN stock)
    const companyGrnReceivedForItem = mainStockEntries
      .filter((e) => e.itemId === itemId)
      .reduce((sum, e) => sum + Number(e.quantity || 0), 0);

    const otherFocProjectsWithItem = clientFreeIssues.some(
      (e) =>
        !e.isDeleted &&
        !familyIds.has(e.projectId) &&
        e.parentProjectId !== rootProjectId &&
        e.items.some((it) => it.itemId === itemId && Number(it.quantity) > 0)
    );

    const isItemExclusiveToThisFocPool =
      totalReceived > 0 && companyGrnReceivedForItem === 0 && !otherFocProjectsWithItem;

    let dispatchedToSites = 0;
    let focTransitWriteOffs = 0;

    stockRequests
      .filter((req) => {
        if (req.status !== 'Approved / In-Transit' && req.status !== 'Accepted') return false;
        // Sub-site transfers sourced from a Regional Parent Site Branch do NOT deduct from Central FOC HQ pool again
        if (req.sourceSiteId && !mainWarehouseSiteIdsSet.has(req.sourceSiteId)) return false;
        const hasItem = req.items.some((i) => i.itemId === itemId);
        if (!hasItem) return false;

        // 1. Explicit project match on request
        if (req.focProjectId) {
          return familyIds.has(req.focProjectId) || req.focProjectId === rootProjectId;
        }

        // 2. Request purpose mentions this project name or code (e.g. "SIG CLUSTER")
        if (req.purpose) {
          const purposeLower = req.purpose.trim().toLowerCase();
          for (const pName of familyNamesLower) {
            if (pName.length >= 3 && purposeLower.includes(pName)) {
              return true;
            }
          }
        }

        // 3. Request marked as FOC without projectId or item only exists in this project's FOC pool
        if (req.requestCategory === 'foc' && totalReceived > 0 && !otherFocProjectsWithItem) {
          return true;
        }
        if (isItemExclusiveToThisFocPool) {
          return true;
        }

        return false;
      })
      .forEach((req) => {
        (req.items || [])
          .filter((i) => i.itemId === itemId && !i.willNotIssue)
          .forEach((row) => {
            const approvedQty = Math.max(0, Number(row.approvedQty ?? row.requestedQty) || 0);
            const receivedQty = Math.max(0, Number(row.receivedQty ?? approvedQty) || 0);
            // Audit C10: Keep full approvedQty deducted from HQ unless sender explicitly confirmed physical return
            const netDispatched =
              req.status === 'Accepted' && req.discrepancyStatus === 'Resolved - Returned to Stock'
                ? receivedQty
                : approvedQty;
            dispatchedToSites += netDispatched;
            if (req.status === 'Accepted' && req.discrepancyStatus === 'Resolved - Written Off') {
              focTransitWriteOffs += Math.max(0, approvedQty - receivedQty);
            }
          });
      });

    // Audit C9: Reconcile verified FOC-tagged Branch Returns sent back to Main Central Warehouse
    let branchReturnsGoodToMain = 0;
    let branchReturnsDamagedToMain = 0;
    branchReturns
      .filter((br) => {
        if (br.isDeleted || br.itemId !== itemId) return false;
        if (br.toSiteId && !mainWarehouseSiteIdsSet.has(br.toSiteId)) return false;

        if (br.focProjectId) {
          return familyIds.has(br.focProjectId) || br.focProjectId === rootProjectId;
        }
        if (br.stockSource === 'foc' && totalReceived > 0 && !otherFocProjectsWithItem) {
          return true;
        }
        if (isItemExclusiveToThisFocPool) {
          return true;
        }
        if (br.reason && (dispatchedToSites > 0 || siteDirectReceived > 0)) {
          const reasonLower = br.reason.trim().toLowerCase();
          for (const pName of familyNamesLower) {
            if (pName.length >= 3 && reasonLower.includes(pName)) {
              return true;
            }
          }
        }
        return false;
      })
      .forEach((br) => {
        const qty = Math.max(0, Number(br.quantity || 0));
        if (br.condition === 'Good / Restock') {
          branchReturnsGoodToMain += qty;
        } else if (br.condition === 'Damaged / Scrap') {
          branchReturnsDamagedToMain += qty;
        }
      });

    const matchingUsages = projectUsages.filter(
      (u) => !u.isDeleted && (familyIds.has(u.projectId) || (u.parentProjectId && u.parentProjectId === rootProjectId))
    );

    const totalUsed = matchingUsages.reduce((sum, usage) => {
      return (
        sum +
        (usage.items || [])
          .filter((it) => it.itemId === itemId)
          .reduce((s, row) => s + (Number(row.quantity) || 0) + (Number(row.wastageQuantity) || 0), 0)
      );
    }, 0);

    const hqDirectUsed = matchingUsages
      .filter((u) => Boolean(u.siteId && mainWarehouseSiteIdsSet.has(u.siteId)))
      .reduce((sum, usage) => {
        return (
          sum +
          (usage.items || [])
            .filter((it) => it.itemId === itemId)
            .reduce((s, row) => s + (Number(row.quantity) || 0) + (Number(row.wastageQuantity) || 0), 0)
        );
      }, 0);
    const siteUsed = Math.max(0, totalUsed - hqDirectUsed);

    const totalWastage = matchingUsages.reduce((sum, usage) => {
      return (
        sum +
        (usage.items || [])
          .filter((it) => it.itemId === itemId)
          .reduce((s, row) => s + (Number(row.wastageQuantity) || 0), 0)
      );
    }, 0);

    const directUsed = projectUsages
      .filter((u) => !u.isDeleted && u.projectId === projectId)
      .reduce((sum, usage) => {
        return (
          sum +
          (usage.items || [])
            .filter((it) => it.itemId === itemId)
            .reduce((s, row) => s + (Number(row.quantity) || 0) + (Number(row.wastageQuantity) || 0), 0)
        );
      }, 0);

    const directWastage = projectUsages
      .filter((u) => !u.isDeleted && u.projectId === projectId)
      .reduce((sum, usage) => {
        return (
          sum +
          (usage.items || [])
            .filter((it) => it.itemId === itemId)
            .reduce((s, row) => s + (Number(row.wastageQuantity) || 0), 0)
        );
      }, 0);

    // Zero-variance conservation + Hard Lock enforcement when Client FOC Reconciliation is handed over & balance returned:
    const totalDamaged = branchReturnsDamagedToMain + focTransitWriteOffs;
    const rawCentralWarehouseAvailable = Math.max(
      0,
      hqDirectReceived + branchReturnsGoodToMain - dispatchedToSites - hqDirectUsed
    );
    const rawSiteBalances = Math.max(
      0,
      siteDirectReceived +
        dispatchedToSites -
        focTransitWriteOffs -
        branchReturnsGoodToMain -
        branchReturnsDamagedToMain -
        siteUsed
    );
    const rawUninstalledProjectBalance = Math.max(0, totalReceived - totalUsed - totalDamaged);

    const focRec = rootProjObj?.focReconciliation || targetProj?.focReconciliation;
    const isReconciliationLocked = Boolean(
      focRec?.isMaterialLocked ||
        focRec?.status === 'Reconciliation Submitted - Stage Task Pending' ||
        focRec?.status === 'Reconciliation Completed'
    );
    const returnedItemSnap = focRec?.returnedItems?.find((r) => r.itemId === itemId);
    const returnedToClientQty = isReconciliationLocked
      ? Math.max(0, Number(returnedItemSnap?.returnedToClientQty ?? rawUninstalledProjectBalance) || 0)
      : 0;

    const centralWarehouseAvailable = isReconciliationLocked ? 0 : rawCentralWarehouseAvailable;
    const siteBalances = isReconciliationLocked ? 0 : rawSiteBalances;
    const uninstalledProjectBalance = isReconciliationLocked ? 0 : rawUninstalledProjectBalance;
    const remainingBalance = centralWarehouseAvailable;

    return {
      totalReceived,
      hqDirectReceived,
      siteDirectReceived,
      branchReturnsToMain: branchReturnsGoodToMain,
      siteBalances,
      totalDamaged,
      dispatchedToSites,
      centralWarehouseAvailable,
      totalUsed,
      totalWastage,
      directUsed,
      directWastage,
      remainingBalance,
      uninstalledProjectBalance,
      returnedToClientQty,
      isReconciliationLocked,
      reconciliationStatus: focRec?.status || 'Active',
      handoverRefNo: focRec?.handoverRefNo,
      rootProjectId,
      rootProjectName,
      isSubProjectPool,
      clientName,
      clientNames,
    };
  };

  const getClientFreeStockBalance = useCallback(
    (projectId: string, itemId: string) => {
      const key = `${projectId}::${itemId}`;
      const cached = clientFreeStockCache.get(key);
      if (cached) return cached;
      const computed = computeClientFreeStockBalance(projectId, itemId);
      clientFreeStockCache.set(key, computed);
      return computed;
    },
    [clientFreeStockCache]
  );

  const getProjectFreeStockList = (projectId: string) => {
    const targetProj = projects.find((p) => p.id === projectId);
    const parentProj =
      targetProj?.parentProjectId
        ? projects.find((p) => p.id === targetProj.parentProjectId && !p.isDeleted)
        : undefined;
    const rootProjectId = parentProj ? parentProj.id : (targetProj?.parentProjectId || projectId);
    const rootProjObj = parentProj || projects.find((p) => p.id === rootProjectId);
    const childSubProjects = projects.filter(
      (p) =>
        !p.isDeleted &&
        p.id !== rootProjectId &&
        (p.parentProjectId === rootProjectId ||
          projectUsages.some(
            (u) => !u.isDeleted && u.projectId === p.id && u.parentProjectId === rootProjectId
          ))
    );

    const familyIds = new Set<string>([
      rootProjectId,
      projectId,
      ...childSubProjects.map((sp) => sp.id),
    ]);

    const itemMap = new Map<
      string,
      {
        itemId: string;
        itemCode: string;
        itemName: string;
        unit: string;
        totalReceived: number;
        clientNamesSet: Set<string>;
      }
    >();
    clientFreeIssues
      .filter((e) => !e.isDeleted && (familyIds.has(e.projectId) || (e.parentProjectId && e.parentProjectId === rootProjectId)))
      .forEach((entry) => {
        const trimmedClient = entry.clientName?.trim() || '';
        entry.items.forEach((it) => {
          const existing = itemMap.get(it.itemId);
          if (existing) {
            existing.totalReceived += Number(it.quantity) || 0;
            if (trimmedClient && Number(it.quantity) > 0) {
              existing.clientNamesSet.add(trimmedClient);
            }
          } else {
            const clientSet = new Set<string>();
            if (trimmedClient && Number(it.quantity) > 0) {
              clientSet.add(trimmedClient);
            }
            itemMap.set(it.itemId, {
              itemId: it.itemId,
              itemCode: it.itemCode || '',
              itemName: it.itemName || '',
              unit: it.unit || 'units',
              totalReceived: Number(it.quantity) || 0,
              clientNamesSet: clientSet,
            });
          }
        });
      });

    return Array.from(itemMap.values()).map((info) => {
      const balance = getClientFreeStockBalance(projectId, info.itemId);

      // Build Sub-Project consumption breakdown for this item
      const subProjectBreakdown: Array<{
        subProjectId: string;
        subProjectCode: string;
        subProjectName: string;
        siteIdentifier?: string;
        isMainDirect?: boolean;
        usedQty: number;
        wastageQty?: number;
      }> = [];

      // Direct usage on Main Project itself (if any)
      if (rootProjObj && childSubProjects.length > 0) {
        const mainDirectUsed = projectUsages
          .filter((u) => !u.isDeleted && u.projectId === rootProjObj.id)
          .reduce((sum, u) => {
            const r = u.items.find((it) => it.itemId === info.itemId);
            return sum + (r ? (Number(r.quantity) || 0) + (Number(r.wastageQuantity) || 0) : 0);
          }, 0);
        const mainDirectWastage = projectUsages
          .filter((u) => !u.isDeleted && u.projectId === rootProjObj.id)
          .reduce((sum, u) => {
            const r = u.items.find((it) => it.itemId === info.itemId);
            return sum + (r ? Number(r.wastageQuantity) || 0 : 0);
          }, 0);
        if (mainDirectUsed > 0) {
          subProjectBreakdown.push({
            subProjectId: rootProjObj.id,
            subProjectCode: rootProjObj.projectId,
            subProjectName: `${rootProjObj.projectName} (Direct on Main)`,
            siteIdentifier: rootProjObj.siteIdentifier,
            isMainDirect: true,
            usedQty: mainDirectUsed,
            wastageQty: mainDirectWastage,
          });
        }
      }

      // Usage across each Sub-Project
      childSubProjects.forEach((sp) => {
        const spUsed = projectUsages
          .filter((u) => !u.isDeleted && u.projectId === sp.id)
          .reduce((sum, u) => {
            const r = u.items.find((it) => it.itemId === info.itemId);
            return sum + (r ? (Number(r.quantity) || 0) + (Number(r.wastageQuantity) || 0) : 0);
          }, 0);
        const spWastage = projectUsages
          .filter((u) => !u.isDeleted && u.projectId === sp.id)
          .reduce((sum, u) => {
            const r = u.items.find((it) => it.itemId === info.itemId);
            return sum + (r ? Number(r.wastageQuantity) || 0 : 0);
          }, 0);
        subProjectBreakdown.push({
          subProjectId: sp.id,
          subProjectCode: sp.projectId,
          subProjectName: sp.projectName,
          siteIdentifier: sp.siteIdentifier,
          isMainDirect: false,
          usedQty: spUsed,
          wastageQty: spWastage,
        });
      });

      const itemClientNames = Array.from(info.clientNamesSet);
      const resolvedClientNames =
        itemClientNames.length > 0
          ? itemClientNames
          : balance.clientNames && balance.clientNames.length > 0
          ? balance.clientNames
          : rootProjObj?.customerName?.trim()
          ? [rootProjObj.customerName.trim()]
          : [];

      return {
        itemId: info.itemId,
        itemCode: info.itemCode,
        itemName: info.itemName,
        unit: info.unit,
        totalReceived: info.totalReceived,
        dispatchedToSites: balance.dispatchedToSites,
        centralWarehouseAvailable: balance.centralWarehouseAvailable,
        totalUsed: balance.totalUsed,
        totalWastage: balance.totalWastage,
        directUsed: balance.directUsed,
        directWastage: balance.directWastage,
        remainingBalance: balance.remainingBalance,
        uninstalledProjectBalance: balance.uninstalledProjectBalance,
        returnedToClientQty: balance.returnedToClientQty,
        isReconciliationLocked: balance.isReconciliationLocked,
        reconciliationStatus: balance.reconciliationStatus,
        handoverRefNo: balance.handoverRefNo,
        rootProjectId: balance.rootProjectId,
        rootProjectName: balance.rootProjectName,
        isSubProjectPool: balance.isSubProjectPool,
        clientNames: resolvedClientNames,
        clientName: resolvedClientNames.join(', '),
        subProjectBreakdown,
      };
    });
  };

  // Preview exact HQ & per-site FOC balances to be returned to client and permanently locked upon Reconciliation Handover
  const getProjectFocClosurePreview = useCallback(
    (projectId: string) => {
      const targetProj = projects.find((p) => p.id === projectId);
      const parentProj =
        targetProj?.parentProjectId
          ? projects.find((p) => p.id === targetProj.parentProjectId && !p.isDeleted)
          : undefined;
      const rootProject = parentProj || targetProj;
      if (!rootProject) {
        return {
          rootProject: undefined,
          clientName: '',
          childSubProjects: [] as Project[],
          blockingRequests: [] as StockTransferRequest[],
          items: [] as ProjectFocReturnedItem[],
          totalReturnedToClientUnits: 0,
        };
      }

      const childSubProjects = projects.filter(
        (p) => !p.isDeleted && p.id !== rootProject.id && p.parentProjectId === rootProject.id
      );
      const familyIds = new Set<string>([rootProject.id, ...childSubProjects.map((sp) => sp.id)]);
      const blockingRequests = stockRequests.filter(
        (req) =>
          (req.status === 'Pending Approval' || req.status === 'Approved / In-Transit') &&
          (req.requestCategory === 'foc' || Boolean(req.focProjectId)) &&
          Boolean(req.focProjectId && familyIds.has(req.focProjectId))
      );

      const nonMainSites = sites.filter((s) => !s.isMainWarehouse && !s.isDeleted);
      const nonMainById = new Map(nonMainSites.map((s) => [s.id, s]));
      const nonMainByNameLower = new Map(
        nonMainSites.filter((s) => s.name).map((s) => [s.name.trim().toLowerCase(), s])
      );

      const projectVouchers = clientFreeIssues.filter(
        (e) =>
          !e.isDeleted &&
          (familyIds.has(e.projectId) || (e.parentProjectId && e.parentProjectId === rootProject.id))
      );
      const voucherNumbersSet = new Set(
        projectVouchers.map((v) => (v.voucherNumber || '').trim().toUpperCase()).filter(Boolean)
      );

      const rawFreeList = getProjectFreeStockList(rootProject.id);
      const clientNamesSet = new Set<string>();
      if (rootProject.customerName?.trim()) clientNamesSet.add(rootProject.customerName.trim());
      projectVouchers.forEach((v) => {
        if (v.clientName?.trim()) clientNamesSet.add(v.clientName.trim());
      });

      const returnedItems: ProjectFocReturnedItem[] = rawFreeList.map((info) => {
        const bal = computeClientFreeStockBalance(rootProject.id, info.itemId);
        // If already locked, return stored snapshot cleanly
        if (rootProject.focReconciliation?.isMaterialLocked) {
          const snap = rootProject.focReconciliation.returnedItems.find((r) => r.itemId === info.itemId);
          if (snap) return snap;
        }

        // Compute per-site FOC net balance for exact site-level ledger zeroing upon return
        const siteNetMap = new Map<string, number>();
        const addSiteQty = (sid: string, delta: number) => {
          if (!sid || !nonMainById.has(sid)) return;
          siteNetMap.set(sid, (siteNetMap.get(sid) || 0) + delta);
        };

        // 1. Direct site FOC deliveries
        projectVouchers.forEach((v) => {
          const rawLoc = (v.storageLocation || '').trim();
          const matchedSite = nonMainById.get(rawLoc) || nonMainByNameLower.get(rawLoc.toLowerCase());
          if (!matchedSite) return;
          (v.items || [])
            .filter((row) => row.itemId === info.itemId)
            .forEach((row) => addSiteQty(matchedSite.id, Number(row.quantity) || 0));
        });

        // 2. Accepted FOC stock transfers to sites (and regional->sub-site moves)
        stockRequests
          .filter(
            (req) =>
              req.status === 'Accepted' &&
              (req.requestCategory === 'foc' || Boolean(req.focProjectId)) &&
              Boolean(req.focProjectId && familyIds.has(req.focProjectId))
          )
          .forEach((req) => {
            (req.items || [])
              .filter((row) => row.itemId === info.itemId && !row.willNotIssue)
              .forEach((row) => {
                const qty = Math.max(0, Number(row.receivedQty ?? row.approvedQty ?? row.requestedQty) || 0);
                if (qty <= 0) return;
                if (req.siteId && nonMainById.has(req.siteId)) addSiteQty(req.siteId, qty);
                if (req.sourceSiteId && nonMainById.has(req.sourceSiteId)) addSiteQty(req.sourceSiteId, -qty);
              });
          });

        // 3. Subtract project usages at each site
        projectUsages
          .filter(
            (u) =>
              !u.isDeleted &&
              (familyIds.has(u.projectId) || (u.parentProjectId && u.parentProjectId === rootProject.id))
          )
          .forEach((u) => {
            if (!u.siteId || !nonMainById.has(u.siteId)) return;
            (u.items || [])
              .filter((row) => row.itemId === info.itemId)
              .forEach((row) =>
                addSiteQty(u.siteId, -((Number(row.quantity) || 0) + (Number(row.wastageQuantity) || 0)))
              );
          });

        // 4. Subtract branch returns from sites
        branchReturns
          .filter(
            (br) =>
              !br.isDeleted &&
              br.itemId === info.itemId &&
              Boolean(br.focProjectId && familyIds.has(br.focProjectId))
          )
          .forEach((br) => {
            const qty = Math.max(0, Number(br.quantity || 0));
            const fromSid = br.fromSiteId || br.siteId;
            if (fromSid && nonMainById.has(fromSid)) addSiteQty(fromSid, -qty);
            if (br.toSiteId && nonMainById.has(br.toSiteId) && br.condition === 'Good / Restock') {
              addSiteQty(br.toSiteId, qty);
            }
          });

        const siteReturnedQty = Math.max(0, bal.siteBalances || 0);
        const siteReturnedBreakdown: Array<{ siteId: string; siteName: string; qty: number }> = [];
        let remainingToAllocate = siteReturnedQty;

        for (const [sid, rawVal] of siteNetMap.entries()) {
          if (remainingToAllocate <= 0) break;
          const posVal = Math.max(0, rawVal);
          if (posVal <= 0) continue;
          const alloc = Math.min(posVal, remainingToAllocate);
          const sObj = nonMainById.get(sid);
          if (alloc > 0 && sObj) {
            siteReturnedBreakdown.push({ siteId: sid, siteName: sObj.name, qty: alloc });
            remainingToAllocate = Math.max(0, Number((remainingToAllocate - alloc).toFixed(4)));
          }
        }
        if (remainingToAllocate > 0 && rootProject.siteId && nonMainById.has(rootProject.siteId)) {
          const fallbackSite = nonMainById.get(rootProject.siteId)!;
          const existingIdx = siteReturnedBreakdown.findIndex((b) => b.siteId === fallbackSite.id);
          if (existingIdx >= 0) {
            siteReturnedBreakdown[existingIdx].qty += remainingToAllocate;
          } else {
            siteReturnedBreakdown.push({
              siteId: fallbackSite.id,
              siteName: fallbackSite.name,
              qty: remainingToAllocate,
            });
          }
          remainingToAllocate = 0;
        }

        const activeFocSerials = serializedUnits
          .filter(
            (u) =>
              !u.isDeleted &&
              u.itemId === info.itemId &&
              u.status === 'Active' &&
              Boolean(u.grnRef && voucherNumbersSet.has(u.grnRef.trim().toUpperCase()))
          )
          .map((u) => u.serialNumber);

        const hqReturnedQty = Math.max(0, bal.centralWarehouseAvailable || 0);
        const returnedToClientQty = Math.max(0, bal.uninstalledProjectBalance || hqReturnedQty + siteReturnedQty);

        return {
          itemId: info.itemId,
          itemCode: info.itemCode,
          itemName: info.itemName,
          unit: info.unit,
          totalReceived: bal.totalReceived,
          totalUsed: bal.totalUsed,
          totalWastage: bal.totalWastage || 0,
          totalDamaged: bal.totalDamaged || 0,
          hqReturnedQty,
          siteReturnedQty,
          siteReturnedBreakdown,
          returnedToClientQty,
          ...(activeFocSerials.length > 0 ? { returnedSerialNumbers: activeFocSerials } : {}),
        };
      });

      const totalReturnedToClientUnits = returnedItems.reduce((sum, r) => sum + r.returnedToClientQty, 0);

      return {
        rootProject,
        clientName: Array.from(clientNamesSet).join(', '),
        childSubProjects,
        blockingRequests,
        items: returnedItems,
        totalReturnedToClientUnits,
      };
    },
    [projects, stockRequests, sites, clientFreeIssues, projectUsages, branchReturns, serializedUnits, getProjectFreeStockList]
  );

  // Step 1: Submit FOC Reconciliation Handover & Return Remaining Balance to Client -> IMMEDIATELY LOCKS ALL PROJECT FOC MATERIALS EVERYWHERE
  // & creates the Mandatory Reconciliation Stage Completion Task!
  const submitProjectFocReconciliationAndReturnBalance = (
    projectId: string,
    payload: {
      handoverRefNo: string;
      notes?: string;
    }
  ): ProjectFocReconciliationRecord => {
    assertPermission('write');
    const recState = getProjectFocReconciliationState(projectId);
    if (!recState.rootProject) {
      throw new Error('Project not found for FOC reconciliation handover.');
    }
    if (recState.isLocked) {
      throw new Error(recState.lockReason);
    }

    const cleanRefNo = (payload.handoverRefNo || '').trim();
    if (!cleanRefNo) {
      throw new Error('Official Client Reconciliation / Balance Return Reference Number is required.');
    }

    const preview = getProjectFocClosurePreview(recState.rootProject.id);
    if (preview.blockingRequests.length > 0) {
      const rnList = preview.blockingRequests.map((r) => `${r.requestNoteNumber} (${r.status})`).join(', ');
      throw new Error(
        `Cannot lock FOC reconciliation while FOC stock request(s) are still Pending or In-Transit: ${rnList}. Approve/accept or reject them first.`
      );
    }
    if (preview.items.length === 0) {
      throw new Error('No Client FOC materials are recorded under this project.');
    }

    const nowIso = new Date().toISOString();
    const newRecord: ProjectFocReconciliationRecord = {
      status: 'Reconciliation Submitted - Stage Task Pending',
      isMaterialLocked: true,
      stageCompletionPending: true,
      handoverRefNo: cleanRefNo,
      clientName: preview.clientName || recState.rootProject.customerName || undefined,
      handoverSubmittedAt: nowIso,
      handoverSubmittedBy: actorDisplayName,
      balanceReturnedToClient: true,
      balanceReturnedAt: nowIso,
      balanceReturnedBy: actorDisplayName,
      returnedItems: preview.items,
      totalReturnedToClientUnits: preview.totalReturnedToClientUnits,
      notes: payload.notes?.trim() || undefined,
    };

    const rootId = recState.rootProject.id;
    const activeTenantId = currentTenantIdRef.current;
    setProjects((prev) => {
      const next = prev.map((p) =>
        p.id === rootId
          ? {
              ...p,
              focReconciliation: newRecord,
              updatedAt: nowIso,
            }
          : p
      );
      saveTenantData(activeTenantId, 'projects', next);
      if (isMasterWorkspaceActive()) {
        writeProjectsToFirebase(next).catch((err) => console.warn('Failed direct Firebase projects write:', err));
      }
      return next;
    });

    // Permanently mark remaining Active FOC serialized units from this project's vouchers as 'Returned to Client'
    const returnedSerialsUpper = new Set(
      preview.items.flatMap((it) => it.returnedSerialNumbers || []).map((s) => s.trim().toUpperCase())
    );
    if (returnedSerialsUpper.size > 0) {
      setSerializedUnits((prev) => {
        let changed = false;
        const next = prev.map((u) => {
          if (!u.isDeleted && u.status === 'Active' && returnedSerialsUpper.has(u.serialNumber.trim().toUpperCase())) {
            changed = true;
            return {
              ...u,
              status: 'Returned to Client' as SerializedUnitStatus,
              assignedTeamId: null,
              inTransitRequestId: undefined,
              inTransitToLocationType: undefined,
              inTransitToLocationId: undefined,
              inTransitToLocationName: undefined,
              notes: `${u.notes ? `${u.notes} | ` : ''}Returned to Client on FOC Reconciliation ${cleanRefNo}`,
              updatedAt: nowIso,
            };
          }
          return u;
        });
        if (changed) {
          persistSerializedUnits(next);
        }
        return changed ? next : prev;
      });
    }

    addAuditLog(
      'FOC_RECONCILIATION_HANDOVER_LOCKED',
      cleanRefNo,
      recState.rootProject.siteName || 'Central HQ',
      `Submitted Client FOC Reconciliation & Returned Balance (${preview.totalReturnedToClientUnits} total remaining unit(s) across ${preview.items.length} item(s)) for Project [${recState.rootProject.projectId}] "${recState.rootProject.projectName}". All project FOC materials are now PERMANENTLY LOCKED everywhere. Mandatory Reconciliation Stage Completion Task is now pending.`
    );

    return newRecord;
  };

  // Step 2: Mandatory Task — Complete Project Reconciliation Stage (closes project + child sub-projects & clears mandatory task alert)
  const completeProjectReconciliationStage = (
    projectId: string,
    payload: {
      clientSignoffName: string;
      completionChecklist: {
        handoverSubmittedVerified: boolean;
        balanceReturnedVerified: boolean;
        zeroFieldStockVerified: boolean;
      };
      completionRemarks?: string;
    }
  ): ProjectFocReconciliationRecord => {
    assertPermission('write');
    const recState = getProjectFocReconciliationState(projectId);
    if (!recState.rootProject || !recState.reconciliation || !recState.isLocked) {
      throw new Error(
        'Please submit FOC Reconciliation Handover & Return Balance to Client before completing the Reconciliation Stage.'
      );
    }
    const cleanSignoff = (payload.clientSignoffName || '').trim();
    if (!cleanSignoff) {
      throw new Error('Client / Principal Sign-off Officer Name is required to complete the Reconciliation Stage.');
    }
    if (
      !payload.completionChecklist.handoverSubmittedVerified ||
      !payload.completionChecklist.balanceReturnedVerified ||
      !payload.completionChecklist.zeroFieldStockVerified
    ) {
      throw new Error('All mandatory reconciliation verification checklist items must be confirmed.');
    }

    const nowIso = new Date().toISOString();
    const completedRecord: ProjectFocReconciliationRecord = {
      ...recState.reconciliation,
      status: 'Reconciliation Completed',
      isMaterialLocked: true,
      stageCompletionPending: false,
      stageCompletedAt: nowIso,
      stageCompletedBy: actorDisplayName,
      clientSignoffName: cleanSignoff,
      completionChecklist: payload.completionChecklist,
      completionRemarks: payload.completionRemarks?.trim() || undefined,
    };

    const rootId = recState.rootProject.id;
    const activeTenantId = currentTenantIdRef.current;
    setProjects((prev) => {
      const next = prev.map((p) => {
        if (p.id === rootId) {
          return {
            ...p,
            status: 'Completed' as const,
            focReconciliation: completedRecord,
            updatedAt: nowIso,
          };
        }
        if (!p.isDeleted && p.parentProjectId === rootId) {
          return {
            ...p,
            status: 'Completed' as const,
            updatedAt: nowIso,
          };
        }
        return p;
      });
      saveTenantData(activeTenantId, 'projects', next);
      if (isMasterWorkspaceActive()) {
        writeProjectsToFirebase(next).catch((err) => console.warn('Failed direct Firebase projects write:', err));
      }
      return next;
    });

    addAuditLog(
      'PROJECT_RECONCILIATION_STAGE_COMPLETED',
      completedRecord.handoverRefNo,
      recState.rootProject.siteName || 'Central HQ',
      `Completed Mandatory Reconciliation Stage for Project [${recState.rootProject.projectId}] "${recState.rootProject.projectName}". Client Sign-off: ${cleanSignoff}. Project & linked Sub-Projects marked Completed with permanent FOC material lock.`
    );

    return completedRecord;
  };

  // Step 4 (EXCESS_RETURNED — "Excess Resolved"): Atomic Two-Option Excess Resolution Workflow
  const resolveProjectFocExcess = (
    projectId: string,
    payload: {
      resolutionType: ExcessResolutionType;
      returnRefNo?: string;
      returnDate: string;
      remarks?: string;
      targetProjectId?: string;
      approvalRefNo?: string;
    }
  ): {
    sourceProjectId: string;
    resolutionType: ExcessResolutionType;
    createdVouchers: ClientFreeIssueEntry[];
    resolvedQty: number;
  } => {
    assertPermission('write');

    const computed = computeProjectRemainingPhysicalFocLots({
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
    });

    const sourceRoot = computed.rootProject;
    if (!sourceRoot || sourceRoot.isDeleted) {
      throw new Error('Source project not found for excess FOC resolution.');
    }

    const nowIso = new Date().toISOString();
    const activeTenantId = currentTenantIdRef.current || currentTenantId;
    const cleanDate = (payload.returnDate || '').trim() || nowIso.slice(0, 10);
    const cleanRemarks = (payload.remarks || '').trim() || undefined;
    const sourceRef = (sourceRoot.sltReferenceNo || sourceRoot.referenceNo || sourceRoot.projectId).trim();

    if (payload.resolutionType === 'ZERO_EXCESS') {
      if (computed.totalPhysicalBalance > 0) {
        throw new Error(
          `Project "${sourceRef}" still has ${computed.totalPhysicalBalance} remaining physical FOC balance. Choose Option A (Return to Client) or Option B (Re-assign to Project).`
        );
      }

      setProjects((prev) => {
        const updated = prev.map((p) => {
          if (p.id !== sourceRoot.id) return p;
          return {
            ...p,
            reconciliationStage: 'EXCESS_RETURNED' as const,
            stageUpdatedAt: nowIso,
            excessResolutionType: 'ZERO_EXCESS' as const,
            excessReturnDate: cleanDate,
            excessReturnRemarks: cleanRemarks || 'Zero excess physical FOC balance confirmed',
            excessReturnRefNo: undefined,
            excessReassignedToProjectId: undefined,
            excessReassignedToProjectRef: undefined,
            excessApprovalRefNo: undefined,
            updatedAt: nowIso,
          };
        });
        saveTenantData(activeTenantId, 'projects', updated);
        if (isMasterWorkspaceActive()) {
          writeProjectsToFirebase(updated).catch((err) =>
            console.warn('Failed direct Firebase projects write:', err)
          );
        }
        return updated;
      });

      addAuditLog(
        'PROJECT_FOC_EXCESS_RESOLVED',
        sourceRef,
        sourceRoot.projectName,
        `Step 4 Excess Resolved (Zero Excess Confirmed) for Project "${sourceRoot.projectName}" (${sourceRef}) on ${cleanDate}. Ready for Step 5 (Invoiced / Closed).`
      );

      return {
        sourceProjectId: sourceRoot.id,
        resolutionType: 'ZERO_EXCESS',
        createdVouchers: [],
        resolvedQty: 0,
      };
    }

    if (payload.resolutionType === 'RETURNED_TO_CLIENT') {
      const cleanRefNo = (payload.returnRefNo || '').trim();
      if (!cleanRefNo) {
        throw new Error('Client Return Note / MRN Ref No. is mandatory to return excess FOC stock to the client.');
      }
      if (!cleanDate) {
        throw new Error('Return Date is mandatory.');
      }

      setProjects((prev) => {
        const updated = prev.map((p) => {
          if (p.id !== sourceRoot.id) return p;
          return {
            ...p,
            reconciliationStage: 'EXCESS_RETURNED' as const,
            stageUpdatedAt: nowIso,
            excessResolutionType: 'RETURNED_TO_CLIENT' as const,
            excessReturnRefNo: cleanRefNo,
            excessReturnDate: cleanDate,
            excessReturnRemarks: cleanRemarks,
            excessReassignedToProjectId: undefined,
            excessReassignedToProjectRef: undefined,
            excessApprovalRefNo: undefined,
            updatedAt: nowIso,
          };
        });
        saveTenantData(activeTenantId, 'projects', updated);
        if (isMasterWorkspaceActive()) {
          writeProjectsToFirebase(updated).catch((err) =>
            console.warn('Failed direct Firebase projects write:', err)
          );
        }
        return updated;
      });

      addAuditLog(
        'PROJECT_FOC_EXCESS_RESOLVED',
        cleanRefNo,
        sourceRoot.projectName,
        `Step 4 Excess Resolved (Option A — Returned to Client "${computed.clientName}"): ${computed.totalPhysicalBalance} units across ${computed.lots.length} lot(s) on Project "${sourceRoot.projectName}" (${sourceRef}) returned under MRN / Return Note "${cleanRefNo}" on ${cleanDate}.${cleanRemarks ? ` Remarks: ${cleanRemarks}` : ''}`
      );

      return {
        sourceProjectId: sourceRoot.id,
        resolutionType: 'RETURNED_TO_CLIENT',
        createdVouchers: [],
        resolvedQty: computed.totalPhysicalBalance,
      };
    }

    // Option B — REASSIGNED_TO_PROJECT (With Mandatory Client Approval Ref)
    const targetProjectId = (payload.targetProjectId || '').trim();
    const cleanApprovalRef = (payload.approvalRefNo || '').trim();
    if (!targetProjectId) {
      throw new Error('Select an active Target Project to re-assign excess FOC stock.');
    }
    if (!cleanApprovalRef) {
      throw new Error('Client Approval / Email Ref No. is strictly required before re-assigning excess FOC stock.');
    }
    if (computed.lots.length === 0 || computed.totalPhysicalBalance <= 0) {
      throw new Error('No positive physical FOC balance remaining on this project to re-assign.');
    }

    const targetProject = projects.find((p) => p.id === targetProjectId && !p.isDeleted);
    if (!targetProject) {
      throw new Error('Selected Target Project could not be found.');
    }
    if (targetProject.id === sourceRoot.id || targetProject.parentProjectId === sourceRoot.id) {
      throw new Error('Target Project must be a different active project.');
    }
    if (
      targetProject.status === 'Completed' ||
      targetProject.reconciliationStage === 'INVOICED_CLOSED' ||
      targetProject.focReconciliation?.isMaterialLocked
    ) {
      throw new Error('Selected Target Project is closed or locked and cannot receive re-assigned FOC stock.');
    }

    const targetRef = (targetProject.sltReferenceNo || targetProject.referenceNo || targetProject.projectId).trim();
    const targetRootId = targetProject.parentProjectId || targetProject.id;
    const autoRemarks = `Excess transferred from ${sourceRef} with Client Approval (Ref: ${cleanApprovalRef})${
      cleanRemarks ? ` — ${cleanRemarks}` : ''
    }`;
    const resolvedReceivedDate = resolveTimestampForDateInput(
      cleanDate,
      nowIso,
      currentTenant?.country
    );

    const lotsByStore = new Map<string, typeof computed.lots>();
    computed.lots.forEach((lot) => {
      const list = lotsByStore.get(lot.storeId) || [];
      list.push(lot);
      lotsByStore.set(lot.storeId, list);
    });

    const activeSitesList = sites.filter((s) => !s.isDeleted);
    let nextSeq = getNextSequenceNumber(clientFreeIssues.map((e) => e.voucherNumber));
    const currentYear = new Date().getFullYear();
    const createdVouchers: ClientFreeIssueEntry[] = [];
    const reassignedSerialToVoucher = new Map<string, { voucherNumber: string; notes: string }>();

    lotsByStore.forEach((storeLots, storeId) => {
      const matchedSite = activeSitesList.find((s) => s.id === storeId);
      const storeDisplayName = matchedSite?.name || storeLots[0]?.storeName || 'Main Central Warehouse';
      const voucherNumber = `FOC-${currentYear}-${String(nextSeq).padStart(4, '0')}`;
      nextSeq += 1;

      const voucherRows: ClientFreeIssueItemRow[] = [];
      const serialsByItem = new Map<
        string,
        {
          itemId: string;
          itemCode: string;
          itemName: string;
          unit: string;
          serials: string[];
        }
      >();

      storeLots.forEach((lot) => {
        if (lot.isSerialized && lot.drumOrSerial) {
          const existing = serialsByItem.get(lot.itemId) || {
            itemId: lot.itemId,
            itemCode: lot.contractorItemCode,
            itemName: lot.itemDescription,
            unit: lot.uom,
            serials: [],
          };
          existing.serials.push(lot.drumOrSerial);
          serialsByItem.set(lot.itemId, existing);
          reassignedSerialToVoucher.set(lot.drumOrSerial.toUpperCase(), {
            voucherNumber,
            notes: autoRemarks,
          });
        } else {
          voucherRows.push({
            itemId: lot.itemId,
            itemCode: lot.contractorItemCode,
            itemName: lot.itemDescription,
            unit: lot.uom,
            quantity: lot.quantity,
            ...(lot.drumOrSerial ? { drumNumber: lot.drumOrSerial } : {}),
            remarks: autoRemarks,
          });
        }
      });

      serialsByItem.forEach((group) => {
        voucherRows.push({
          itemId: group.itemId,
          itemCode: group.itemCode,
          itemName: group.itemName,
          unit: group.unit,
          quantity: group.serials.length,
          ...(group.serials.length === 1 ? { serialNumber: group.serials[0] } : {}),
          serialNumbers: group.serials,
          remarks: autoRemarks,
        });
      });

      if (voucherRows.length === 0) return;

      const newEntry: ClientFreeIssueEntry = {
        id: `foc-${Date.now()}-${Math.random().toString(36).substring(2, 6)}-${createdVouchers.length}`,
        voucherNumber,
        clientName: computed.clientName,
        clientPreset: computed.clientPreset,
        projectId: targetProject.id,
        projectName: targetProject.projectName,
        projectScope: targetProject.projectScope || 'individual',
        ...(targetProject.parentProjectId
          ? {
              parentProjectId: targetProject.parentProjectId,
              parentProjectName: targetProject.parentProjectName,
            }
          : {}),
        assignedSiteId: matchedSite?.id || targetProject.siteId,
        assignedSiteName: matchedSite?.name || targetProject.siteName || storeDisplayName,
        siteIdentifier: targetProject.siteIdentifier,
        dispatchNoteNo: cleanApprovalRef,
        receivedDate: resolvedReceivedDate,
        receivedBy: actorDisplayName,
        storageLocation: storeDisplayName,
        items: voucherRows,
        notes: autoRemarks,
        transferredFromProjectId: sourceRoot.id,
        transferredFromProjectRef: sourceRef,
        clientApprovalRef: cleanApprovalRef,
        createdAt: nowIso,
        isDeleted: false,
      };
      createdVouchers.push(newEntry);
    });

    if (createdVouchers.length > 0) {
      setClientFreeIssues((prev) => {
        const next = [...createdVouchers, ...prev];
        saveToStorage('clientFreeIssues', next);
        saveTenantData(activeTenantId, 'clientFreeIssues', next);
        return next;
      });
    }

    if (reassignedSerialToVoucher.size > 0) {
      setSerializedUnits((prev) => {
        const next = prev.map((u) => {
          if (u.isDeleted) return u;
          const match = reassignedSerialToVoucher.get(u.serialNumber.trim().toUpperCase());
          if (!match) return u;
          return {
            ...u,
            grnRef: match.voucherNumber,
            notes: `${match.notes} (Target Project: ${targetProject.projectName})`,
            updatedAt: nowIso,
          };
        });
        persistSerializedUnits(next);
        return next;
      });
    }

    setProjects((prev) => {
      const updated = prev.map((p) => {
        if (p.id === sourceRoot.id) {
          return {
            ...p,
            reconciliationStage: 'EXCESS_RETURNED' as const,
            stageUpdatedAt: nowIso,
            excessResolutionType: 'REASSIGNED_TO_PROJECT' as const,
            excessReassignedToProjectId: targetProject.id,
            excessReassignedToProjectRef: targetRef,
            excessApprovalRefNo: cleanApprovalRef,
            excessReturnDate: cleanDate,
            excessReturnRemarks: cleanRemarks,
            excessReturnRefNo: undefined,
            updatedAt: nowIso,
          };
        }
        if (p.id === targetProject.id || p.id === targetRootId) {
          if (canAutoPromoteFocStage(p.reconciliationStage, 'UNISSUED_STORE')) {
            return {
              ...p,
              reconciliationStage: 'UNISSUED_STORE' as const,
              stageUpdatedAt: nowIso,
              updatedAt: nowIso,
            };
          }
        }
        return p;
      });
      saveTenantData(activeTenantId, 'projects', updated);
      if (isMasterWorkspaceActive()) {
        writeProjectsToFirebase(updated).catch((err) =>
          console.warn('Failed direct Firebase projects write:', err)
        );
      }
      return updated;
    });

    addAuditLog(
      'PROJECT_FOC_EXCESS_RESOLVED',
      cleanApprovalRef,
      sourceRoot.projectName,
      `Step 4 Excess Resolved (Option B — Re-assigned to Project "${targetProject.projectName}" [${targetRef}]): ${computed.totalPhysicalBalance} units across ${computed.lots.length} lot(s) transferred from "${sourceRef}" with Client Approval Ref "${cleanApprovalRef}" on ${cleanDate}. Created ${createdVouchers.length} linked FOC Stock-In voucher(s): ${createdVouchers.map((v) => v.voucherNumber).join(', ')}.`
    );

    return {
      sourceProjectId: sourceRoot.id,
      resolutionType: 'REASSIGNED_TO_PROJECT',
      createdVouchers,
      resolvedQty: computed.totalPhysicalBalance,
    };
  };

  const updateProjectUsage = (
    id: string,
    updates: Partial<ProjectMaterialUsage>,
    editReason?: string
  ) => {
    const existingUsage = projectUsages.find((u) => u.id === id);
    const usageProjectLock = getProjectFocReconciliationState(
      updates.projectId || existingUsage?.projectId || updates.parentProjectId || existingUsage?.parentProjectId
    );
    if (usageProjectLock.isLocked) {
      throw new Error(usageProjectLock.lockReason);
    }
    if (existingUsage?.siteId) {
      assertPermission('site-operation', existingUsage.siteId);
    }
    if (updates.siteId && updates.siteId !== existingUsage?.siteId) {
      assertPermission('site-operation', updates.siteId);
    } else if (!existingUsage?.siteId && !updates.siteId) {
      assertPermission('write');
    }
    const changesSummary: string[] = [];
    const nowIso = new Date().toISOString();

    // STRICT CUSTODY VALIDATION ON EDIT: Never allow negative numbers or editing consumption above what the team actually holds at this site
    if (existingUsage && (updates.items || updates.teamId || updates.siteId)) {
      const targetTeamId = updates.teamId || existingUsage.teamId;
      const targetSiteId = updates.siteId || existingUsage.siteId;
      const nextItems = updates.items || existingUsage.items;

      const newTotalsByItem = new Map<string, number>();
      for (const row of nextItems) {
        const q = Number(row.quantity || 0);
        const wq = Number(row.wastageQuantity || 0);
        if (!Number.isFinite(q) || q < 0 || !Number.isFinite(wq) || wq < 0) {
          const itmObj = items.find((i) => i.id === row.itemId);
          throw new Error(`Invalid negative quantity for "${itmObj?.itemName || row.itemId}".`);
        }
        newTotalsByItem.set(row.itemId, (newTotalsByItem.get(row.itemId) || 0) + q + wq);
      }

      const oldTotalsByItem = new Map<string, number>();
      if (targetTeamId === existingUsage.teamId && targetSiteId === existingUsage.siteId) {
        for (const row of existingUsage.items || []) {
          oldTotalsByItem.set(
            row.itemId,
            (oldTotalsByItem.get(row.itemId) || 0) + Number(row.quantity || 0) + Number(row.wastageQuantity || 0)
          );
        }
      }

      const targetCustody = computeTeamInHandStock(targetTeamId, targetSiteId);
      const targetSiteName = sites.find((s) => s.id === targetSiteId)?.name || 'this site';
      const targetTeamName = updates.teamName || teams.find((t) => t.id === targetTeamId)?.teamName || 'Team';

      for (const [itmId, newQty] of newTotalsByItem.entries()) {
        if (newQty <= 0) continue;
        const currentHeld = targetCustody.items.find((i) => i.itemId === itmId)?.currentInHand || 0;
        const previouslyLoggedInThisVoucher = oldTotalsByItem.get(itmId) || 0;
        const maxAllowed = currentHeld + previouslyLoggedInThisVoucher;
        if (newQty > maxAllowed) {
          const itmObj = items.find((i) => i.id === itmId);
          throw new Error(
            `Edit blocked: ${targetTeamName} only has ${maxAllowed} ${itmObj?.unit || 'units'} available of "${itmObj?.itemName || itmId}" at "${targetSiteName}" (including this voucher's previous ${previouslyLoggedInThisVoucher}). Entered: ${newQty}.`
          );
        }
      }
    }

    if (existingUsage) {
      if (updates.teamId && updates.teamId !== existingUsage.teamId) {
        const oldTeam = existingUsage.teamName || existingUsage.teamId;
        const newTeam = updates.teamName || updates.teamId;
        changesSummary.push(`Team: "${oldTeam}" → "${newTeam}"`);
      }
      const oldSup = (existingUsage.supervisorOrLeaderName || existingUsage.supervisorOrLeader || '').trim();
      const newSup = (updates.supervisorOrLeaderName || updates.supervisorOrLeader || '').trim();
      if (updates.supervisorOrLeader !== undefined && newSup !== oldSup) {
        changesSummary.push(`Supervisor/Lead: "${oldSup || '—'}" → "${newSup || '—'}"`);
      }
      if (updates.usageDate !== undefined && updates.usageDate !== existingUsage.usageDate) {
        changesSummary.push(`Date: ${existingUsage.usageDate || '—'} → ${updates.usageDate}`);
      }
      if (
        updates.workDetails !== undefined &&
        updates.workDetails.trim() !== (existingUsage.workDetails || '').trim()
      ) {
        changesSummary.push(
          `Work Scope: "${existingUsage.workDetails || '—'}" → "${updates.workDetails.trim() || '—'}"`
        );
      }

      if (updates.items) {
        const oldItemsMap = new Map(existingUsage.items.map((r) => [r.itemId, r]));
        const newItemsMap = new Map(updates.items.map((r) => [r.itemId, r]));

        updates.items.forEach((nr) => {
          const itm = items.find((i) => i.id === nr.itemId);
          const label = itm ? `[${itm.itemCode}] ${itm.itemName}` : nr.itemId;
          const unit = itm?.unit || 'units';
          const prevRow = oldItemsMap.get(nr.itemId);
          const newQ = Number(nr.quantity || 0);
          const newW = Number(nr.wastageQuantity || 0);
          const newRem = (nr.remark || '').trim();

          if (!prevRow) {
            changesSummary.push(
              `Added ${label}: Used ${newQ} ${unit}${newW > 0 ? `, Wastage ${newW} ${unit}` : ''}${newRem ? ` (Remark: "${newRem}")` : ''}`
            );
          } else {
            const oldQ = Number(prevRow.quantity || 0);
            const oldW = Number(prevRow.wastageQuantity || 0);
            const oldRem = (prevRow.remark || '').trim();
            const itemDiffs: string[] = [];
            if (oldQ !== newQ) itemDiffs.push(`Used ${oldQ} → ${newQ} ${unit}`);
            if (oldW !== newW) itemDiffs.push(`Wastage ${oldW} → ${newW} ${unit}`);
            if (oldRem !== newRem) itemDiffs.push(`Remark "${oldRem || '—'}" → "${newRem || '—'}"`);
            if (itemDiffs.length > 0) {
              changesSummary.push(`${label}: ${itemDiffs.join(', ')}`);
            }
          }
        });

        existingUsage.items.forEach((or) => {
          if (!newItemsMap.has(or.itemId)) {
            const itm = items.find((i) => i.id === or.itemId);
            const label = itm ? `[${itm.itemCode}] ${itm.itemName}` : or.itemId;
            const unit = itm?.unit || 'units';
            changesSummary.push(
              `Removed ${label} (was Used ${Number(or.quantity || 0)} ${unit}${Number(or.wastageQuantity || 0) > 0 ? `, Wastage ${Number(or.wastageQuantity || 0)} ${unit}` : ''})`
            );
          }
        });
      }
    }

    if (changesSummary.length === 0) {
      changesSummary.push('Saved usage voucher record review');
    }

    const cleanReason = editReason?.trim();
    const editLogEntry = {
      id: `edit-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
      editedAt: nowIso,
      editedBy: actorDisplayName,
      editedByRole: currentUser?.role || 'Staff',
      ...(cleanReason ? { editReason: cleanReason } : {}),
      changesSummary,
    };

    setProjectUsages((prev) => {
      const next = prev.map((pu) => {
        if (pu.id !== id) return pu;
        const merged: ProjectMaterialUsage = {
          ...pu,
          ...updates,
          editHistory: [editLogEntry, ...(pu.editHistory || [])],
          lastEditedBy: actorDisplayName,
          lastEditedAt: nowIso,
          updatedAt: nowIso,
        };
        if (updates.usageDate !== undefined || updates.date !== undefined) {
          const nextRawDate = updates.usageDate ?? updates.date;
          merged.date = resolveTimestampForDateInput(
            nextRawDate,
            pu.date || pu.createdAt,
            currentTenant?.country
          );
          merged.usageDate =
            nextRawDate && /^\d{4}-\d{2}-\d{2}/.test(nextRawDate.trim())
              ? nextRawDate.trim().slice(0, 10)
              : formatIsoToCountryYyyyMmDd(merged.date, currentTenant?.country);
        }
        return merged;
      });
      saveTenantData(currentTenantIdRef.current, 'projectUsages', next);
      return next;
    });

    if (existingUsage) {
      const siteObj = sites.find((s) => s.id === (updates.siteId || existingUsage.siteId));
      addAuditLog(
        'PROJECT_UPDATED',
        existingUsage.usageVoucherNumber,
        siteObj?.name || 'Project Office',
        `Edited usage voucher ${existingUsage.usageVoucherNumber} (${updates.projectName || existingUsage.projectName}) by ${actorDisplayName}${cleanReason ? ` [Reason: ${cleanReason}]` : ''} — ${changesSummary.join('; ')}`
      );
    }
  };

  // Audit H6: Pre-index Site-level Quarantined Damaged Stock in a single O(N) pass so getSiteDamagedStock is O(1)
  type SiteDamagedStockSummary = {
    teamDamagedReturned: number;
    subSiteDamagedReturned: number;
    totalDamagedInbound: number;
    damagedReturnedUpstream: number;
    damagedReturnedFromGoodYard: number;
    availableDamagedBalance: number;
    hasActivity: boolean;
  };

  const EMPTY_SITE_DAMAGED_STOCK = useMemo<SiteDamagedStockSummary>(
    () => ({
      teamDamagedReturned: 0,
      subSiteDamagedReturned: 0,
      totalDamagedInbound: 0,
      damagedReturnedUpstream: 0,
      damagedReturnedFromGoodYard: 0,
      availableDamagedBalance: 0,
      hasActivity: false,
    }),
    []
  );

  const siteDamagedIndexMap = useMemo(() => {
    type Bucket = {
      teamDamagedReturned: number;
      subSiteDamagedReturned: number;
      damagedReturnedUpstream: number;
      timeline: Array<{ ts: number; order: number; dir: 'in' | 'out'; qty: number }>;
    };
    const buckets = new Map<string, Bucket>();
    const getBucket = (siteId: string, itemId: string): Bucket => {
      const key = `${siteId}::${itemId}`;
      let b = buckets.get(key);
      if (!b) {
        b = { teamDamagedReturned: 0, subSiteDamagedReturned: 0, damagedReturnedUpstream: 0, timeline: [] };
        buckets.set(key, b);
      }
      return b;
    };

    for (let i = 0; i < teamReturns.length; i++) {
      const ret = teamReturns[i];
      if (ret.condition !== 'Damaged / Scrap' || !ret.siteId || !ret.itemId) continue;
      const q = Number(ret.quantity || 0);
      const b = getBucket(ret.siteId, ret.itemId);
      b.teamDamagedReturned += q;
      if (q > 0) {
        b.timeline.push({ ts: new Date(ret.returnDate || 0).getTime() || 0, order: 0, dir: 'in', qty: q });
      }
    }

    for (let i = 0; i < branchReturns.length; i++) {
      const br = branchReturns[i];
      if (br.isDeleted || br.condition !== 'Damaged / Scrap' || !br.itemId) continue;
      const q = Number(br.quantity || 0);
      const ts = new Date(br.returnDate || 0).getTime() || 0;

      if (br.toSiteId) {
        const inBucket = getBucket(br.toSiteId, br.itemId);
        inBucket.subSiteDamagedReturned += q;
        if (q > 0) {
          inBucket.timeline.push({ ts, order: 0, dir: 'in', qty: q });
        }
      }

      if (br.fromSiteId) {
        const outBucket = getBucket(br.fromSiteId, br.itemId);
        outBucket.damagedReturnedUpstream += q;
        if (q > 0) {
          outBucket.timeline.push({ ts, order: 1, dir: 'out', qty: q });
        }
      }
      if (br.siteId && br.siteId !== br.fromSiteId) {
        const outBucket = getBucket(br.siteId, br.itemId);
        outBucket.damagedReturnedUpstream += q;
        if (q > 0) {
          outBucket.timeline.push({ ts, order: 1, dir: 'out', qty: q });
        }
      }
    }

    const result = new Map<string, SiteDamagedStockSummary>();
    buckets.forEach((b, key) => {
      // Chronological event replay so damaged returns from Good Yard NEVER retroactively cancel later Team Damaged returns
      b.timeline.sort((a, c) => a.ts - c.ts || a.order - c.order);
      let quarantineBal = 0;
      let damagedReturnedFromGoodYard = 0;
      for (let i = 0; i < b.timeline.length; i++) {
        const ev = b.timeline[i];
        if (ev.dir === 'in') {
          quarantineBal += ev.qty;
        } else {
          const fromQuarantine = Math.min(quarantineBal, ev.qty);
          quarantineBal -= fromQuarantine;
          damagedReturnedFromGoodYard += ev.qty - fromQuarantine;
        }
      }
      const totalDamagedInbound = b.teamDamagedReturned + b.subSiteDamagedReturned;
      const availableDamagedBalance = Math.max(0, quarantineBal);
      const hasActivity = totalDamagedInbound > 0 || b.damagedReturnedUpstream > 0;
      result.set(key, {
        teamDamagedReturned: b.teamDamagedReturned,
        subSiteDamagedReturned: b.subSiteDamagedReturned,
        totalDamagedInbound,
        damagedReturnedUpstream: b.damagedReturnedUpstream,
        damagedReturnedFromGoodYard,
        availableDamagedBalance,
        hasActivity,
      });
    });

    return result;
  }, [teamReturns, branchReturns]);

  // Site-level Quarantined Damaged Stock Calculation — O(1) lookup against pre-indexed map
  const getSiteDamagedStock = useCallback(
    (siteId: string, itemId: string) => {
      return siteDamagedIndexMap.get(`${siteId}::${itemId}`) || EMPTY_SITE_DAMAGED_STOCK;
    },
    [siteDamagedIndexMap, EMPTY_SITE_DAMAGED_STOCK]
  );

  // Operational Workflows: Branch Stock Return (Site Branch -> Main Yard OR Sub-Site -> Parent Site Branch)
  const returnStockFromBranchToMain = (
    data: Omit<BranchReturn, 'id' | 'branchReturnNumber' | 'returnDate' | 'returnedBy'>
  ): BranchReturn => {
    const qtyNum = Number(data.quantity);
    const branchReturnItemObj = items.find((i) => i.id === data.itemId);
    assertValidUnitQuantity(qtyNum, branchReturnItemObj, { contextLabel: 'Branch Stock Return' });

    const sourceSiteId = data.siteId || data.fromSiteId || '';
    const fromSite = sites.find((s) => s.id === sourceSiteId);
    if (!sourceSiteId || fromSite?.isMainWarehouse) {
      throw new Error('Main Central Warehouse cannot create a branch-to-main return to itself.');
    }
    assertPermission('site-operation', sourceSiteId);

    const siteStock = getSiteItemStock(sourceSiteId, data.itemId);
    const siteDamaged = getSiteDamagedStock(sourceSiteId, data.itemId);
    const maxAllowed =
      data.condition === 'Damaged / Scrap'
        ? siteStock.availableBalance + siteDamaged.availableDamagedBalance
        : siteStock.availableBalance;
    if (maxAllowed < qtyNum) {
      throw new Error(
        data.condition === 'Damaged / Scrap'
          ? `Insufficient damaged or usable stock at site. Available Damaged: ${siteDamaged.availableDamagedBalance}, Usable: ${siteStock.availableBalance}`
          : `Insufficient branch stock. Available at site: ${siteStock.availableBalance}`
      );
    }

    const siteName = data.siteName || data.fromSiteName || fromSite?.name || 'Site Branch';
    const parentSite = fromSite && isSubSite(fromSite) ? getParentSite(fromSite, sites) : undefined;
    const mainSite = sites.find((s) => s.isMainWarehouse);
    const explicitDest = data.toSiteId ? sites.find((s) => s.id === data.toSiteId) : undefined;
    // Sub-Sites strictly route upstream returns back to their Parent Regional Branch
    const toSiteId = parentSite?.id || data.toSiteId || mainSite?.id;
    if (!toSiteId || toSiteId === sourceSiteId) {
      throw new Error('Invalid return destination: a site branch cannot return stock to itself.');
    }
    const toSiteName =
      (parentSite ? parentSite.name : undefined) ||
      data.toSiteName ||
      explicitDest?.name ||
      (fromSite && isSubSite(fromSite) ? fromSite.parentSiteName || 'Parent Site Branch' : mainSite?.name || 'Central Main Yard');

    const sourceLocType: SerializedUnitLocationType = fromSite && isSubSite(fromSite) ? 'Sub-Site' : 'Region';
    const checkedSerials = validateExactSerialSelection({
      itemId: data.itemId,
      requiredQty: qtyNum,
      selectedSerials: data.serialNumbers,
      locationType: sourceLocType,
      locationId: sourceSiteId,
      locationLabel: siteName,
      allowScrapped: data.condition === 'Damaged / Scrap',
    });

    assertNotDuplicateSubmission(
      `branch-return:${sourceSiteId}:${toSiteId}:${data.itemId}:${qtyNum}:${data.condition}`,
      2000
    );

    const nextNum = getNextSequenceNumber(branchReturns.map((r) => r.branchReturnNumber));
    const branchReturnNumber = `BRM-${new Date().getFullYear()}-${String(nextNum).padStart(4, '0')}`;
    const nowIso = new Date().toISOString();

    const newBranchReturn: BranchReturn = {
      ...data,
      quantity: qtyNum,
      ...(checkedSerials.length > 0 ? { serialNumbers: checkedSerials } : {}),
      siteId: sourceSiteId,
      siteName,
      fromSiteId: sourceSiteId,
      fromSiteName: siteName,
      toSiteId,
      toSiteName,
      id: `br-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
      branchReturnNumber,
      returnDate: nowIso,
      returnedBy: actorDisplayName,
    };
    setBranchReturns((prev) => {
      const next = [newBranchReturn, ...prev];
      saveTenantData(currentTenantIdRef.current, 'branchReturns', next);
      return next;
    });

    const item = items.find((i) => i.id === data.itemId);

    if (checkedSerials.length > 0) {
      const destSiteObj = sites.find((s) => s.id === toSiteId);
      const isDestHq = !destSiteObj || destSiteObj.isMainWarehouse;
      const destLocType: SerializedUnitLocationType = isDestHq
        ? 'HQ'
        : isSubSite(destSiteObj)
        ? 'Sub-Site'
        : 'Region';
      const destLocId = isDestHq ? 'MAIN' : toSiteId;
      const destLocName = isDestHq ? 'Main Central Warehouse' : toSiteName;
      const destStatus: SerializedUnitStatus =
        data.condition === 'Damaged / Scrap' ? 'Scrapped' : 'Active';
      const snSet = new Set(checkedSerials);

      setSerializedUnits((prev) => {
        const next = prev.map((u) => {
          if (!u.isDeleted && snSet.has(u.serialNumber.trim().toUpperCase())) {
            return {
              ...u,
              currentLocationType: destLocType,
              currentLocationId: destLocId,
              currentLocationName: destLocName,
              status: destStatus,
              updatedAt: nowIso,
            };
          }
          return u;
        });
        persistSerializedUnits(next);
        return next;
      });
      addAuditLog(
        'SERIALIZED_UNIT_RETURN',
        branchReturnNumber,
        siteName,
        `Branch Serialized Return (${siteName} → ${destLocName}): ${checkedSerials.length} unit(s) of "${item?.itemName || data.itemId}" — Serials: [${checkedSerials.join(', ')}] (${data.condition} → Status: ${destStatus})`,
        item?.itemCode,
        checkedSerials.length
      );
    }

    addAuditLog(
      'BRANCH_RETURN_TO_MAIN',
      branchReturnNumber,
      siteName,
      `Transferred ${qtyNum} ${item?.unit || 'units'} of ${item?.itemName} from ${siteName} back to ${toSiteName} (${data.condition})${checkedSerials.length > 0 ? ` [Serials: ${checkedSerials.join(', ')}]` : ''}. Reason: ${data.reason}`,
      item?.itemCode,
      qtyNum
    );
    return newBranchReturn;
  };

  // Multi-Item Batch Return from Site Branch to Central Main Warehouse (or Sub-Site to Parent Branch)
  const returnMultipleStockFromBranchToMain = (data: {
    siteId: string;
    siteName?: string;
    fromSiteId?: string;
    fromSiteName?: string;
    toSiteId?: string;
    toSiteName?: string;
    reason: string;
    items: Array<{ itemId: string; quantity: number; condition: ReturnCondition; serialNumbers?: string[] }>;
  }): BranchReturn[] => {
    const sourceSiteId = data.siteId || data.fromSiteId || '';
    const validRows = (data.items || []).filter(
      (r) => r.itemId && Number.isFinite(Number(r.quantity)) && Number(r.quantity) > 0
    );
    if (validRows.length === 0) {
      throw new Error('Please add at least one item with a valid return quantity greater than zero.');
    }

    const fromSite = sites.find((s) => s.id === sourceSiteId);
    if (!sourceSiteId || fromSite?.isMainWarehouse) {
      throw new Error('Main Central Warehouse cannot create a branch-to-main return to itself.');
    }
    assertPermission('site-operation', sourceSiteId);
    const siteName = data.siteName || data.fromSiteName || fromSite?.name || 'Site Branch';

    const parentSite = fromSite && isSubSite(fromSite) ? getParentSite(fromSite, sites) : undefined;
    const mainSite = sites.find((s) => s.isMainWarehouse);
    const explicitDest = data.toSiteId ? sites.find((s) => s.id === data.toSiteId) : undefined;
    const toSiteId = parentSite?.id || data.toSiteId || mainSite?.id;
    if (!toSiteId || toSiteId === sourceSiteId) {
      throw new Error('Invalid return destination: a site branch cannot return stock to itself.');
    }
    const toSiteName =
      (parentSite ? parentSite.name : undefined) ||
      data.toSiteName ||
      explicitDest?.name ||
      (fromSite && isSubSite(fromSite) ? fromSite.parentSiteName || 'Parent Site Branch' : mainSite?.name || 'Central Main Yard');

    const sourceLocType: SerializedUnitLocationType = fromSite && isSubSite(fromSite) ? 'Sub-Site' : 'Region';

    // Aggregate quantities per itemId across rows (track Good vs Damaged separately so damaged quarantine returns work even when good yard stock is 0)
    const totalsByItem = new Map<string, { good: number; damaged: number }>();
    const rowValidatedSerials: Array<string[]> = [];
    const batchSerials = new Set<string>();

    for (const row of validRows) {
      const itmObj = items.find((i) => i.id === row.itemId);
      const qty = Number(row.quantity);
      assertValidUnitQuantity(qty, itmObj, { contextLabel: 'Branch Stock Return' });
      const prev = totalsByItem.get(row.itemId) || { good: 0, damaged: 0 };
      if (row.condition === 'Damaged / Scrap') {
        prev.damaged += qty;
      } else {
        prev.good += qty;
      }
      totalsByItem.set(row.itemId, prev);

      const checked = validateExactSerialSelection({
        itemId: row.itemId,
        requiredQty: qty,
        selectedSerials: row.serialNumbers,
        locationType: sourceLocType,
        locationId: sourceSiteId,
        locationLabel: siteName,
        allowScrapped: row.condition === 'Damaged / Scrap',
        batchAlreadySelected: batchSerials,
      });
      rowValidatedSerials.push(checked);
    }

    for (const [itmId, counts] of totalsByItem.entries()) {
      const siteStock = getSiteItemStock(sourceSiteId, itmId);
      const siteDamaged = getSiteDamagedStock(sourceSiteId, itmId);
      const itmObj = items.find((i) => i.id === itmId);

      if (counts.good > siteStock.availableBalance) {
        throw new Error(
          `Insufficient usable branch stock for "${itmObj?.itemName || itmId}". Requested Good: ${counts.good} ${itmObj?.unit || 'units'}, Available Good Stock at ${siteName}: ${siteStock.availableBalance} ${itmObj?.unit || 'units'}.`
        );
      }

      const maxCombined = siteStock.availableBalance + siteDamaged.availableDamagedBalance;
      const totalRequested = counts.good + counts.damaged;
      if (totalRequested > maxCombined) {
        throw new Error(
          `Insufficient stock for "${itmObj?.itemName || itmId}". Requested: ${totalRequested} ${itmObj?.unit || 'units'}, Available Damaged (${siteDamaged.availableDamagedBalance}) + Usable (${siteStock.availableBalance}) at ${siteName}: ${maxCombined} ${itmObj?.unit || 'units'}.`
        );
      }
    }

    const batchFp = validRows
      .map((r) => `${r.itemId}:${Number(r.quantity)}:${r.condition}`)
      .sort()
      .join(',');
    assertNotDuplicateSubmission(`branch-batch-return:${sourceSiteId}:${toSiteId}:${batchFp}`, 2000);

    const nextNum = getNextSequenceNumber(branchReturns.map((r) => r.branchReturnNumber));
    const branchReturnNumber = `BRM-${new Date().getFullYear()}-${String(nextNum).padStart(4, '0')}`;
    const nowIso = new Date().toISOString();
    const returnedByPerson = actorDisplayName;
    const batchItemsSnapshot = validRows.map((r, idx) => ({
      itemId: r.itemId,
      quantity: Number(r.quantity),
      condition: r.condition,
      ...(rowValidatedSerials[idx].length > 0 ? { serialNumbers: rowValidatedSerials[idx] } : {}),
    }));

    const createdBranchReturns: BranchReturn[] = validRows.map((row, idx) => ({
      id: `br-${Date.now()}-${idx}-${Math.random().toString(36).substring(2, 5)}`,
      branchReturnNumber,
      siteId: sourceSiteId,
      siteName,
      fromSiteId: sourceSiteId,
      fromSiteName: siteName,
      toSiteId,
      toSiteName,
      itemId: row.itemId,
      quantity: Number(row.quantity),
      ...(rowValidatedSerials[idx].length > 0 ? { serialNumbers: rowValidatedSerials[idx] } : {}),
      condition: row.condition,
      reason: data.reason,
      returnedBy: returnedByPerson,
      returnDate: nowIso,
      batchItems: batchItemsSnapshot,
    }));

    setBranchReturns((prev) => {
      const next = [...createdBranchReturns, ...prev];
      saveTenantData(currentTenantIdRef.current, 'branchReturns', next);
      return next;
    });

    if (batchSerials.size > 0) {
      const destSiteObj = sites.find((s) => s.id === toSiteId);
      const isDestHq = !destSiteObj || destSiteObj.isMainWarehouse;
      const destLocType: SerializedUnitLocationType = isDestHq
        ? 'HQ'
        : isSubSite(destSiteObj)
        ? 'Sub-Site'
        : 'Region';
      const destLocId = isDestHq ? 'MAIN' : toSiteId;
      const destLocName = isDestHq ? 'Main Central Warehouse' : toSiteName;

      const statusBySerial = new Map<string, SerializedUnitStatus>();
      validRows.forEach((row, idx) => {
        const destStatus: SerializedUnitStatus =
          row.condition === 'Damaged / Scrap' ? 'Scrapped' : 'Active';
        rowValidatedSerials[idx].forEach((sn) => statusBySerial.set(sn, destStatus));
      });

      setSerializedUnits((prev) => {
        const next = prev.map((u) => {
          const cleanSn = u.serialNumber.trim().toUpperCase();
          const newStatus = statusBySerial.get(cleanSn);
          if (!u.isDeleted && newStatus) {
            return {
              ...u,
              currentLocationType: destLocType,
              currentLocationId: destLocId,
              currentLocationName: destLocName,
              status: newStatus,
              updatedAt: nowIso,
            };
          }
          return u;
        });
        persistSerializedUnits(next);
        return next;
      });

      validRows.forEach((row, idx) => {
        const serials = rowValidatedSerials[idx];
        if (serials.length === 0) return;
        const itmObj = items.find((i) => i.id === row.itemId);
        addAuditLog(
          'SERIALIZED_UNIT_RETURN',
          branchReturnNumber,
          siteName,
          `Branch Serialized Return (${siteName} → ${destLocName}): ${serials.length} unit(s) of "${itmObj?.itemName || row.itemId}" — Serials: [${serials.join(', ')}] (${row.condition})`,
          itmObj?.itemCode,
          serials.length
        );
      });
    }

    const summaryText = createdBranchReturns
      .map((r) => {
        const itm = items.find((i) => i.id === r.itemId);
        return `${r.quantity} ${itm?.unit || 'units'} of ${itm?.itemCode || r.itemId} (${r.condition})`;
      })
      .join(', ');

    addAuditLog(
      'BRANCH_RETURN_TO_MAIN',
      branchReturnNumber,
      siteName,
      `Transferred batch return (${createdBranchReturns.length} item(s): ${summaryText}) from ${siteName} back to ${toSiteName}. Reason: ${data.reason}`,
      items.find((i) => i.id === createdBranchReturns[0]?.itemId)?.itemCode,
      createdBranchReturns.reduce((acc, r) => acc + r.quantity, 0)
    );

    return createdBranchReturns;
  };

  // Damaged Stock Calculations (includes Branch damaged returns bound to Central HQ AND Main-Warehouse team damaged returns)
  const getDamagedStock = (itemId: string) => {
    const branchDamagedToMain = branchReturns
      .filter(
        (br) =>
          br.itemId === itemId &&
          !br.isDeleted &&
          br.condition === 'Damaged / Scrap' &&
          (!br.toSiteId || mainWarehouseSiteIdsSet.has(br.toSiteId))
      )
      .reduce((sum, br) => sum + Number(br.quantity || 0), 0);

    const mainTeamDamagedReturns = teamReturns
      .filter(
        (ret) =>
          mainWarehouseSiteIdsSet.has(ret.siteId) &&
          ret.itemId === itemId &&
          ret.condition === 'Damaged / Scrap'
      )
      .reduce((sum, ret) => sum + Number(ret.quantity || 0), 0);

    const totalDamagedReceived = branchDamagedToMain + mainTeamDamagedReturns;

    const totalRestored = damagedRestorations
      .filter((dr) => dr.itemId === itemId && !dr.isDeleted)
      .reduce((sum, dr) => sum + Number(dr.quantity || 0), 0);

    const availableBalance = Math.max(0, totalDamagedReceived - totalRestored);
    const hasActivity = totalDamagedReceived > 0 || totalRestored > 0;

    return {
      totalDamagedReceived,
      totalRestored,
      availableBalance,
      hasActivity,
    };
  };

  const restoreDamagedStockToMain = (
    itemId: string,
    quantity: number,
    notes?: string,
    serialNumbers?: string[]
  ): { success: boolean; message: string; record?: DamagedStockRestoration } => {
    try {
      assertPermission('central-admin');
    } catch (err: any) {
      return { success: false, message: err?.message || 'Access Denied.' };
    }
    const damagedInfo = getDamagedStock(itemId);
    const numQty = Number(quantity);

    if (isNaN(numQty) || numQty <= 0) {
      return { success: false, message: 'Restoration quantity must be a positive number greater than 0.' };
    }
    if (numQty > damagedInfo.availableBalance) {
      return {
        success: false,
        message: `Cannot restore ${numQty} units. Current available damaged stock balance is only ${damagedInfo.availableBalance}.`,
      };
    }

    const item = items.find((i) => i.id === itemId);
    let validatedRestoredSerials: string[] = [];

    // Enforce exact Scrapped/Damaged serial selection when restoring serialized items (Audit C11)
    if (isSerializedAssetItem(item)) {
      if (Math.round(numQty) !== numQty) {
        return {
          success: false,
          message: `Serialized item "${item?.itemName || itemId}" requires a whole-number restoration quantity.`,
        };
      }
      const scrappedAtHq = activeSerializedUnits.filter(
        (u) =>
          u.itemId === itemId &&
          u.status === 'Scrapped' &&
          !u.inTransitRequestId &&
          (u.currentLocationType === 'HQ' ||
            u.currentLocationId === 'MAIN' ||
            mainWarehouseSiteIdsSet.has(u.currentLocationId))
      );
      const cleanSelected = Array.from(
        new Set((serialNumbers || []).map((s) => (s || '').trim().toUpperCase()).filter(Boolean))
      );
      if (scrappedAtHq.length < numQty) {
        return {
          success: false,
          message: `Only ${scrappedAtHq.length} scrapped/damaged serialized unit(s) of "${item?.itemName || itemId}" exist in HQ Quarantine (requested ${numQty}).`,
        };
      }
      if (cleanSelected.length !== numQty) {
        return {
          success: false,
          message: `Exact Serial Selection Required: Select exactly ${numQty} damaged/scrapped Serial Number(s) of "${item?.itemName || itemId}" to restore (selected ${cleanSelected.length}).`,
        };
      }
      const eligibleSet = new Set(scrappedAtHq.map((u) => u.serialNumber.trim().toUpperCase()));
      for (const sn of cleanSelected) {
        if (!eligibleSet.has(sn)) {
          return {
            success: false,
            message: `Serial Number "${sn}" is not a damaged/scrapped unit of "${item?.itemName || itemId}" in HQ Quarantine.`,
          };
        }
      }
      validatedRestoredSerials = cleanSelected;
    }

    try {
      assertNotDuplicateSubmission(`dmg-restore:${itemId}:${numQty}:${validatedRestoredSerials.join('|')}`, 2000);
    } catch (err: any) {
      return { success: false, message: err?.message || 'Duplicate restoration blocked.' };
    }

    const nowIso = new Date().toISOString();
    const count = getNextSequenceNumber(damagedRestorations.map((r) => r.restorationNumber));
    const restorationNumber = `DSR-${String(count).padStart(4, '0')}`;

    const newRestoration: DamagedStockRestoration = {
      id: `dsr-${Date.now()}`,
      restorationNumber,
      itemId,
      quantity: numQty,
      ...(validatedRestoredSerials.length > 0 ? { serialNumbers: validatedRestoredSerials } : {}),
      restoredDate: nowIso,
      restoredBy: actorDisplayName,
      notes: notes?.trim() || 'Repaired and restored to central usable inventory',
      isDeleted: false,
    };

    setDamagedRestorations((prev) => {
      const next = [newRestoration, ...prev];
      saveToStorage('damagedRestorations', next);
      saveTenantData(currentTenantIdRef.current, 'damagedRestorations', next);
      return next;
    });

    if (validatedRestoredSerials.length > 0) {
      const restoredSet = new Set(validatedRestoredSerials);
      setSerializedUnits((prev) => {
        let changed = false;
        const next = prev.map((u) => {
          if (
            !u.isDeleted &&
            u.itemId === itemId &&
            restoredSet.has(u.serialNumber.trim().toUpperCase())
          ) {
            changed = true;
            return {
              ...u,
              status: 'Active' as SerializedUnitStatus,
              currentLocationType: 'HQ' as SerializedUnitLocationType,
              currentLocationId: 'MAIN',
              currentLocationName: 'Main Central Warehouse',
              inTransitRequestId: undefined,
              updatedAt: nowIso,
            };
          }
          return u;
        });
        if (changed) {
          persistSerializedUnits(next);
        }
        return changed ? next : prev;
      });
    }

    addAuditLog(
      'DAMAGED_STOCK_RESTORED',
      restorationNumber,
      'Main Central Warehouse',
      `Restored ${numQty} ${item?.unit || 'units'} of repaired ${item?.itemName} from Damaged Stock back into Main Central Warehouse inventory.${validatedRestoredSerials.length > 0 ? ` Serials restored to Active: [${validatedRestoredSerials.join(', ')}].` : ''} Reason/Notes: ${notes || 'Repaired to working condition'}`,
      item?.itemCode,
      numQty
    );

    return {
      success: true,
      message: `Successfully restored ${numQty} ${item?.unit || 'units'} to Main Central Stock inventory!`,
      record: newRestoration,
    };
  };

  // Asset Service / Repair Lifecycle, Strict Sub-Site -> Regional Approval Gate & Immutable History
  const activeServiceRepairs = useMemo(
    () => serviceRepairs.filter((r) => !r.isDeleted),
    [serviceRepairs]
  );

  const isUserServiceRepairAdmin = useCallback((): boolean => {
    if (!currentUser || isReadOnlyViewer(currentUser.role)) return false;
    if (
      isCentralOrAllSiteAdmin(currentUser.role) ||
      currentUser.username === 'admin' ||
      isUserAllSites(currentUser)
    ) {
      return true;
    }
    const assignedIds = getUserAssignedSiteIds(currentUser, sites);
    return assignedIds.some((id) =>
      sites.some((s) => s.id === id && s.isMainWarehouse && !s.isDeleted)
    );
  }, [currentUser, sites]);

  const isUserAssignedToSpecificRegion = useCallback(
    (regionId?: string | null): boolean => {
      if (!currentUser || isReadOnlyViewer(currentUser.role) || !regionId) return false;
      const regionSite = sites.find(
        (s) => s.id === regionId && !s.isDeleted && !s.isMainWarehouse && !isSubSite(s)
      );
      if (!regionSite) return false;
      return isUserAssignedToSite(currentUser, regionSite, sites);
    },
    [currentUser, sites]
  );

  const userBelongsToRepairBranchChain = useCallback(
    (repair: ServiceRepairRecord): boolean => {
      if (!currentUser) return false;
      // HQ repairs belong exclusively to Central / All-Site Admin
      if (repair.originLocationType === 'HQ' || repair.originLocationId === 'MAIN') {
        return false;
      }
      // Relevant Regional Branch or Sub-Site user
      if (repair.originLocationId && userHasSiteAccess(currentUser, repair.originLocationId, sites)) {
        return true;
      }
      // Parent Regional Branch user for a child Sub-Site repair
      if (repair.parentRegionId && userHasSiteAccess(currentUser, repair.parentRegionId, sites)) {
        return true;
      }
      const originSite = sites.find((s) => s.id === repair.originLocationId);
      const parent = originSite ? getParentSite(originSite, sites) : undefined;
      if (parent && userHasSiteAccess(currentUser, parent.id, sites)) {
        return true;
      }
      return false;
    },
    [currentUser, sites]
  );

  const canUserViewServiceRepair = useCallback(
    (repair: ServiceRepairRecord): boolean => {
      if (!currentUser) return false;
      if (
        isCentralOrAllSiteAdmin(currentUser.role) ||
        currentUser.username === 'admin' ||
        isUserAllSites(currentUser)
      ) {
        return true;
      }
      return userBelongsToRepairBranchChain(repair);
    },
    [currentUser, userBelongsToRepairBranchChain]
  );

  const canUserSendLocationToService = useCallback(
    (locationType: ServiceRepairLocationType, locationId: string): boolean => {
      if (!currentUser || isReadOnlyViewer(currentUser.role)) return false;
      if (isUserServiceRepairAdmin()) return true;
      if (locationType === 'HQ' || locationId === 'MAIN') return false;
      const targetSite = sites.find((s) => s.id === locationId && !s.isDeleted);
      if (!targetSite || targetSite.isMainWarehouse) return false;
      if (userHasSiteAccess(currentUser, targetSite.id, sites)) return true;
      const parent = getParentSite(targetSite, sites);
      if (parent && userHasSiteAccess(currentUser, parent.id, sites)) return true;
      return false;
    },
    [currentUser, sites, isUserServiceRepairAdmin]
  );

  const canUserApproveServiceRepair = useCallback(
    (repair: ServiceRepairRecord): boolean => {
      if (!currentUser || isReadOnlyViewer(currentUser.role) || repair.status !== 'Pending Regional Approval') {
        return false;
      }
      if (isUserServiceRepairAdmin()) return true;
      if (repair.parentRegionId && userHasSiteAccess(currentUser, repair.parentRegionId, sites)) {
        return true;
      }
      const originSite = sites.find((s) => s.id === repair.originLocationId);
      const parent = originSite ? getParentSite(originSite, sites) : undefined;
      if (parent && userHasSiteAccess(currentUser, parent.id, sites)) {
        return true;
      }
      return false;
    },
    [currentUser, sites, isUserServiceRepairAdmin]
  );

  const canUserReleaseServiceRepair = useCallback(
    (repair: ServiceRepairRecord): boolean => {
      if (!currentUser || isReadOnlyViewer(currentUser.role) || repair.status !== 'Approved - Ready to Release') {
        return false;
      }
      if (isUserServiceRepairAdmin()) return true;
      return userBelongsToRepairBranchChain(repair);
    },
    [currentUser, isUserServiceRepairAdmin, userBelongsToRepairBranchChain]
  );

  /**
   * Part 1 RBAC — Strict Permission for "Repair Done & Ready to Release Back":
   * - Sent to Head Office (MAIN / Central HQ): ONLY authenticated Head Office / Central HQ users.
   * - Sent to Region (regionId / Regional Hub): ONLY users assigned to THAT specific Region.
   * - External Service Center: HQ users (if HQ origin), specific Region or HQ (if Region/Sub-Site origin).
   * - Originating Sub-Site users are NEVER allowed to mark a repair done.
   */
  const canUserMarkRepairDone = useCallback(
    (repair: ServiceRepairRecord): boolean => {
      if (!currentUser || isReadOnlyViewer(currentUser.role) || repair.status !== 'Sent to Service / Repair') {
        return false;
      }

      const originSite = sites.find((s) => s.id === repair.originLocationId && !s.isDeleted);
      const resolvedRegionId =
        repair.parentRegionId ||
        (repair.originLocationType === 'Region'
          ? repair.originLocationId
          : originSite
          ? getParentSite(originSite, sites)?.id
          : undefined);

      // Case 1: Sent to Head Office -> ONLY Head Office / Central HQ users
      if (
        repair.approvedDestination === 'Head Office' ||
        (repair.originLocationType === 'HQ' && repair.approvedDestination !== 'Region')
      ) {
        return isUserServiceRepairAdmin();
      }

      // Case 2: Sent to a specific Region -> ONLY users assigned to THAT specific Region (never Sub-Site or other Region)
      if (repair.approvedDestination === 'Region') {
        return isUserAssignedToSpecificRegion(resolvedRegionId);
      }

      // Case 3: External Service Center (originated from Region or Sub-Site) -> Parent Region or HQ (NEVER Sub-Site)
      if (resolvedRegionId && isUserAssignedToSpecificRegion(resolvedRegionId)) {
        return true;
      }
      return isUserServiceRepairAdmin();
    },
    [currentUser, sites, isUserServiceRepairAdmin, isUserAssignedToSpecificRegion]
  );

  /**
   * Part 1 RBAC — "Receive to Stock" Step (ONLY AFTER "Repair Done & Ready to Release Back"):
   * - Allowed ONLY when status === 'Repair Done & Ready to Release Back'.
   * - Authorized users at the originating Site, Region, or Head Office matching the designated return location.
   */
  const canUserReceiveServiceRepair = useCallback(
    (repair: ServiceRepairRecord): boolean => {
      if (
        !currentUser ||
        isReadOnlyViewer(currentUser.role) ||
        repair.status !== 'Repair Done & Ready to Release Back'
      ) {
        return false;
      }

      const targetReturnType: ServiceRepairLocationType =
        repair.designatedReturnLocationType || repair.originLocationType;
      const targetReturnId =
        repair.designatedReturnLocationId || repair.originLocationId;

      if (targetReturnType === 'HQ' || targetReturnId === 'MAIN') {
        return isUserServiceRepairAdmin();
      }

      if (isUserServiceRepairAdmin()) {
        return true;
      }

      const targetSite = sites.find((s) => s.id === targetReturnId && !s.isDeleted);
      if (targetSite && isUserAssignedToSite(currentUser, targetSite, sites)) {
        return true;
      }
      if (targetSite && isSubSite(targetSite)) {
        const parent = getParentSite(targetSite, sites);
        if (parent && isUserAssignedToSite(currentUser, parent, sites)) {
          return true;
        }
      }
      if (repair.parentRegionId && isUserAssignedToSpecificRegion(repair.parentRegionId)) {
        return true;
      }
      return false;
    },
    [currentUser, sites, isUserServiceRepairAdmin, isUserAssignedToSpecificRegion]
  );

  const createServiceRepairRequest: StockContextType['createServiceRepairRequest'] = (payload) => {
    try {
      assertPermission('write');
    } catch (err: any) {
      return { success: false, message: err?.message || 'Access Denied.' };
    }

    // PART 2 GUARD: Block any direct Team-to-Repair dispatch attempt
    if ((payload.originLocationType as string) === 'Team') {
      return {
        success: false,
        message:
          'BLOCKED: Team-held items cannot be sent directly to Head Office or Region for repair. First record a Team Return back to the parent Site with condition "Need to be Repaired" to release Team custody.',
      };
    }

    const cleanAssetId = (payload.assetId || '').trim().toUpperCase();
    const cleanFault = (payload.faultDescription || '').trim();
    const rawQty = Number(payload.quantity ?? 1);
    const qty = Math.max(1, Math.round(Number.isFinite(rawQty) ? rawQty : 1));

    if (!payload.itemId) {
      return { success: false, message: 'Please select a machinery, tool, vehicle, or equipment item.' };
    }
    if (!cleanAssetId && !(payload.serialNumbers && payload.serialNumbers.length > 0)) {
      return { success: false, message: 'Unique Asset ID / Serial Number is required (e.g., GEN-004, VEH-WP-1234).' };
    }
    if (!cleanFault) {
      return { success: false, message: 'Fault description / service reason is required.' };
    }

    const item = items.find((i) => i.id === payload.itemId && !i.isDeleted);
    if (!item) {
      return { success: false, message: 'Selected catalog item could not be found.' };
    }

    // Check if any requested Asset ID / Serial Number is currently held by a Field Team -> BLOCK direct repair!
    const rawSerialCandidates = Array.from(
      new Set(
        [
          ...(Array.isArray(payload.serialNumbers) ? payload.serialNumbers : []),
          ...(cleanAssetId ? [cleanAssetId] : []),
        ]
          .map((s) => (s || '').trim().toUpperCase())
          .filter(Boolean)
      )
    );
    for (const candidateSn of rawSerialCandidates) {
      const teamHeldUnit = activeSerializedUnits.find(
        (u) =>
          u.serialNumber.trim().toUpperCase() === candidateSn &&
          (u.currentLocationType === 'Team' || Boolean(u.assignedTeamId))
      );
      if (teamHeldUnit) {
        return {
          success: false,
          message: `BLOCKED: Serialized asset "${candidateSn}" is currently held by Field Team "${teamHeldUnit.currentLocationName}". Team-held items CANNOT be sent directly to repair. First perform a Team Return back to its parent Site with condition "Need to be Repaired" to release Team custody.`,
        };
      }
    }

    // NEVER trust caller-supplied originLocationType — derive strictly from originLocationId and registered site hierarchy
    let resolvedType: ServiceRepairLocationType;
    let resolvedLocationId = (payload.originLocationId || '').trim();
    let resolvedLocationName = 'Main Central Warehouse';
    let parentRegionId: string | undefined;
    let parentRegionName: string | undefined;

    const matchedSite =
      resolvedLocationId && resolvedLocationId !== 'MAIN'
        ? sites.find((s) => s.id === resolvedLocationId && !s.isDeleted)
        : undefined;

    if (resolvedLocationId === 'MAIN' || matchedSite?.isMainWarehouse) {
      if (!canUserSendLocationToService('HQ', 'MAIN')) {
        return {
          success: false,
          message: 'ACCESS_DENIED: Only Central HQ / All-Site Administrators can send HQ assets to service.',
        };
      }
      resolvedType = 'HQ';
      resolvedLocationId = 'MAIN';
      resolvedLocationName = matchedSite?.name || 'Main Central Warehouse';
    } else if (matchedSite) {
      resolvedLocationId = matchedSite.id;
      resolvedLocationName = matchedSite.name;
      if (isSubSite(matchedSite) || Boolean(matchedSite.parentSiteId)) {
        resolvedType = 'Sub-Site';
        const parent = getParentSite(matchedSite, sites);
        parentRegionId = parent?.id || matchedSite.parentSiteId;
        parentRegionName = parent?.name || matchedSite.parentSiteName;
      } else {
        resolvedType = 'Region';
      }
      if (!canUserSendLocationToService(resolvedType, resolvedLocationId)) {
        return {
          success: false,
          message: `ACCESS_DENIED: Only Administrators or users assigned to "${resolvedLocationName}"${
            parentRegionName ? ` / "${parentRegionName}"` : ''
          } can send assets from this branch to service.`,
        };
      }
    } else {
      return { success: false, message: 'Valid Origin Location (HQ, Region, or Sub-Site) is required.' };
    }

    // Strict Serial Ownership, Location, Status & Quantity Validation for serialized items (allows Active OR Site 'Needs Repair' units)
    let validatedSerials: string[] = [];
    let serialIsFromNeedsRepair = false;
    const effectiveAssetId =
      cleanAssetId ||
      ((payload.serialNumbers || [])[0] || '').trim().toUpperCase();

    if (isSerializedAssetItem(item)) {
      const candidateSerials =
        Array.isArray(payload.serialNumbers) && payload.serialNumbers.length > 0
          ? payload.serialNumbers
          : effectiveAssetId
          ? [effectiveAssetId]
          : [];
      if (qty !== 1 && candidateSerials.length !== qty) {
        return {
          success: false,
          message: `Serialized Service/Repair requires quantity 1 per Asset ID or an exact serialNumbers array matching quantity (${qty}).`,
        };
      }
      try {
        validatedSerials = validateExactSerialSelection({
          itemId: item.id,
          requiredQty: qty,
          selectedSerials: candidateSerials,
          locationType: resolvedType,
          locationId: resolvedLocationId,
          locationLabel: resolvedLocationName,
          allowNeedsRepair: true,
        });
      } catch (err: any) {
        return {
          success: false,
          message:
            err?.message ||
            'Selected serial number is not an available Active or Needs Repair unit at this origin location.',
        };
      }
      const validatedUpperSet = new Set(validatedSerials.map((s) => s.toUpperCase()));
      serialIsFromNeedsRepair = activeSerializedUnits.some(
        (u) =>
          u.itemId === item.id &&
          validatedUpperSet.has(u.serialNumber.trim().toUpperCase()) &&
          u.status === 'Needs Repair'
      );
    }

    const serialsToCheck = validatedSerials.length > 0 ? validatedSerials : [effectiveAssetId];

    // Prevent duplicate active service/repair records for any targeted Asset ID / Serial Number
    for (const snCheck of serialsToCheck) {
      const duplicateActive = serviceRepairs.find(
        (r) =>
          !r.isDeleted &&
          r.status !== 'Completed / Returned' &&
          (r.assetId.trim().toUpperCase() === snCheck.toUpperCase() ||
            (r.serialNumbers || []).some((s) => s.trim().toUpperCase() === snCheck.toUpperCase()))
      );
      if (duplicateActive) {
        return {
          success: false,
          message: `Asset ID "${snCheck}" already has an active service record (${duplicateActive.repairNumber} — ${duplicateActive.status}). Complete that repair first before creating another.`,
        };
      }
    }

    // Verify Active OR Needs Repair Stock Availability at Origin Location
    const originStockSummary =
      resolvedType === 'HQ'
        ? getMainWarehouseStock(item.id)
        : getSiteItemStock(resolvedLocationId, item.id);
    const originAvailable = originStockSummary.availableBalance;
    const originNeedsRepair = originStockSummary.needsRepairBalance || 0;

    // Prioritize draining site's NEEDS_REPAIR queue if selected unit is Needs Repair OR bulk stock is pending repair
    const fromNeedsRepair = isSerializedAssetItem(item)
      ? serialIsFromNeedsRepair
      : originNeedsRepair >= qty;

    if (fromNeedsRepair) {
      if (originNeedsRepair < qty) {
        return {
          success: false,
          message: `Insufficient Needs Repair Stock at ${resolvedLocationName} for "${item.itemName}". Needs Repair Available: ${originNeedsRepair}, Requested: ${qty}.`,
        };
      }
    } else if (originAvailable < qty) {
      return {
        success: false,
        message: `Insufficient Active Available Stock at ${resolvedLocationName} for "${item.itemName}". Active: ${originAvailable}, Needs Repair: ${originNeedsRepair}, Requested: ${qty}.`,
      };
    }

    try {
      assertNotDuplicateSubmission(`srv-req:${item.id}:${serialsToCheck.join('|')}:${resolvedLocationId}`, 2000);
    } catch (err: any) {
      return { success: false, message: err?.message || 'Duplicate submission blocked.' };
    }

    const nowIso = new Date().toISOString();
    const seq = getNextSequenceNumber(serviceRepairs.map((r) => r.repairNumber));
    const repairNumber = `SRV-${new Date().getFullYear()}-${String(seq).padStart(4, '0')}`;

    const isOriginSubSite = resolvedType === 'Sub-Site';
    const resolvedSentDate = payload.sentDate ? resolveTimestampForDateInput(payload.sentDate) : nowIso;
    const cleanServiceCenter = (payload.serviceCenterName || '').trim() || undefined;
    const directDest: ServiceRepairApprovedDestination =
      payload.directDestination === 'Head Office' ? 'Head Office' : 'External Service Center';

    const newRecord: ServiceRepairRecord = {
      id: `srv-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
      repairNumber,
      itemId: item.id,
      itemName: item.itemName,
      itemCode: item.itemCode,
      category: item.category,
      assetId: validatedSerials[0] || effectiveAssetId,
      ...(validatedSerials.length > 0 ? { serialNumbers: validatedSerials } : {}),
      quantity: qty,
      fromNeedsRepair,
      originLocationType: resolvedType,
      originLocationId: resolvedLocationId,
      originLocationName: resolvedLocationName,
      parentRegionId,
      parentRegionName,
      faultDescription: cleanFault,
      status: isOriginSubSite ? 'Pending Regional Approval' : 'Sent to Service / Repair',
      approvedDestination: isOriginSubSite ? null : directDest,
      requestedBy: actorDisplayName,
      requestedAt: nowIso,
      ...(isOriginSubSite
        ? {}
        : {
            approvedBy: actorDisplayName,
            approvedAt: nowIso,
            sentDate: resolvedSentDate,
            releasedBy: actorDisplayName,
            serviceCenterName:
              cleanServiceCenter ||
              (directDest === 'Head Office' ? 'Head Office Maintenance Bay' : undefined),
            dispatchNotes: payload.dispatchNotes?.trim() || undefined,
          }),
      isDeleted: false,
      updatedAt: nowIso,
    };

    setServiceRepairs((prev) => {
      const next = [newRecord, ...prev];
      saveToStorage('serviceRepairs', next);
      saveTenantData(currentTenantIdRef.current, 'serviceRepairs', next);
      return next;
    });

    const targetSerialSet = new Set(serialsToCheck.map((s) => s.trim().toUpperCase()));
    setSerializedUnits((prev) => {
      let changed = false;
      const next = prev.map((u) => {
        if (
          !u.isDeleted &&
          u.itemId === item.id &&
          targetSerialSet.has(u.serialNumber.trim().toUpperCase())
        ) {
          changed = true;
          return {
            ...u,
            assignedTeamId: null,
            status: (isOriginSubSite
              ? 'Pending Regional Approval'
              : 'Sent to Service / Repair') as SerializedUnitStatus,
            updatedAt: nowIso,
          };
        }
        return u;
      });
      if (changed) {
        persistSerializedUnits(next);
      }
      return changed ? next : prev;
    });

    const sourcePoolLabel = fromNeedsRepair ? 'Needs Repair Queue' : 'Active Stock';

    if (isOriginSubSite) {
      addAuditLog(
        'SERVICE_REPAIR_REQUESTED',
        repairNumber,
        resolvedLocationName,
        `Sub-Site raised Service/Repair request from ${sourcePoolLabel} for "${item.itemName}" [Asset ID: ${newRecord.assetId}] (Qty: ${qty}). Fault: ${cleanFault}. Hard-locked awaiting Parent Region (${parentRegionName || 'Region'}) approval & destination instruction.`,
        item.itemCode,
        qty
      );
      return {
        success: true,
        message: `Service request ${repairNumber} created for Asset ${newRecord.assetId}. Dispatch is locked until ${parentRegionName || 'the Parent Region'} approves and instructs destination.`,
        record: newRecord,
      };
    }

    addAuditLog(
      'SERVICE_REPAIR_REQUESTED',
      repairNumber,
      resolvedLocationName,
      `Created & released Service/Repair order from ${sourcePoolLabel} for "${item.itemName}" [Asset ID: ${newRecord.assetId}] (Qty: ${qty}) from ${resolvedLocationName} → ${directDest}${cleanServiceCenter ? ` (${cleanServiceCenter})` : ''}. Fault: ${cleanFault}.`,
      item.itemCode,
      qty
    );
    addAuditLog(
      'SERVICE_REPAIR_RELEASED',
      repairNumber,
      resolvedLocationName,
      `Dispatched "${item.itemName}" [Asset ID: ${newRecord.assetId}] (-${qty} from ${sourcePoolLabel} at ${resolvedLocationName}) to ${directDest}${cleanServiceCenter ? ` (${cleanServiceCenter})` : ''} on ${resolvedSentDate.slice(0, 10)}.`,
      item.itemCode,
      qty
    );

    return {
      success: true,
      message: `Asset ${newRecord.assetId} (${item.itemName}) released to Service / Repair (${directDest}) from ${resolvedLocationName} (${sourcePoolLabel}).`,
      record: newRecord,
    };
  };

  const approveSubSiteServiceRepair: StockContextType['approveSubSiteServiceRepair'] = (
    repairId,
    approvedDestination,
    approvalNotes
  ) => {
    try {
      assertPermission('write');
    } catch (err: any) {
      return { success: false, message: err?.message || 'Access Denied.' };
    }
    const existing = serviceRepairs.find((r) => r.id === repairId && !r.isDeleted);
    if (!existing) {
      return { success: false, message: 'Service / Repair record not found.' };
    }
    if (existing.status !== 'Pending Regional Approval') {
      return { success: false, message: `Request ${existing.repairNumber} is already in "${existing.status}" stage.` };
    }
    if (!canUserApproveServiceRepair(existing)) {
      return {
        success: false,
        message: `Access Denied: Only ${existing.parentRegionName || 'Parent Regional'} officers or Super Admin can approve Sub-Site service requests.`,
      };
    }
    if (approvedDestination !== 'Head Office' && approvedDestination !== 'Region') {
      return {
        success: false,
        message: 'Regional approval requires selecting either "Head Office" or "Region" destination.',
      };
    }
    try {
      assertNotDuplicateSubmission(`srv-approve:${repairId}`, 2500);
    } catch (err: any) {
      return { success: false, message: err?.message || 'Duplicate approval submission blocked.' };
    }

    const nowIso = new Date().toISOString();
    const updated: ServiceRepairRecord = {
      ...existing,
      status: 'Approved - Ready to Release',
      approvedDestination,
      approvedBy: actorDisplayName,
      approvedAt: nowIso,
      approvalNotes: approvalNotes?.trim() || undefined,
      updatedAt: nowIso,
    };

    setServiceRepairs((prev) => {
      const next = prev.map((r) => (r.id === repairId ? updated : r));
      saveToStorage('serviceRepairs', next);
      saveTenantData(currentTenantIdRef.current, 'serviceRepairs', next);
      return next;
    });

    const approvedSerialSet = new Set(
      (existing.serialNumbers && existing.serialNumbers.length > 0
        ? existing.serialNumbers
        : [existing.assetId]
      ).map((s) => s.trim().toUpperCase())
    );
    setSerializedUnits((prev) => {
      let changed = false;
      const next = prev.map((u) => {
        if (
          !u.isDeleted &&
          u.itemId === existing.itemId &&
          approvedSerialSet.has(u.serialNumber.trim().toUpperCase())
        ) {
          changed = true;
          return {
            ...u,
            status: 'Approved - Ready to Release' as SerializedUnitStatus,
            updatedAt: nowIso,
          };
        }
        return u;
      });
      if (changed) {
        persistSerializedUnits(next);
      }
      return changed ? next : prev;
    });

    addAuditLog(
      'SERVICE_REPAIR_REGIONAL_APPROVED',
      existing.repairNumber,
      existing.parentRegionName || existing.originLocationName,
      `Regional Officer approved Sub-Site request for "${existing.itemName}" [Asset ID: ${existing.assetId}] from ${existing.originLocationName}. Destination instruction: Send to ${approvedDestination}.${approvalNotes?.trim() ? ` Note: ${approvalNotes.trim()}` : ''}`,
      existing.itemCode,
      existing.quantity
    );

    return {
      success: true,
      message: `Approved ${existing.repairNumber} (${existing.assetId}) — Sub-Site unlocked to Release to ${approvedDestination}.`,
      record: updated,
    };
  };

  const releaseServiceRepairItem: StockContextType['releaseServiceRepairItem'] = (repairId, payload) => {
    const existing = serviceRepairs.find((r) => r.id === repairId && !r.isDeleted);
    if (!existing) {
      return { success: false, message: 'Service / Repair record not found.' };
    }
    try {
      assertPermission('write');
    } catch (err: any) {
      return { success: false, message: err?.message || 'Access Denied.' };
    }
    if (existing.status === 'Pending Regional Approval') {
      return {
        success: false,
        message: `Hard Locked: ${existing.repairNumber} is awaiting Regional Approval from ${existing.parentRegionName || 'Parent Region'} before dispatch.`,
      };
    }
    if (existing.status !== 'Approved - Ready to Release') {
      return {
        success: false,
        message: `Cannot release ${existing.repairNumber}: current status is "${existing.status}".`,
      };
    }
    if (!canUserReleaseServiceRepair(existing)) {
      return {
        success: false,
        message: `ACCESS_DENIED: Only Administrators or users assigned to "${existing.originLocationName}"${
          existing.parentRegionName ? ` / "${existing.parentRegionName}"` : ''
        } can release/dispatch this repair item.`,
      };
    }
    try {
      assertNotDuplicateSubmission(`srv-release:${repairId}`, 2500);
    } catch (err: any) {
      return { success: false, message: err?.message || 'Duplicate release submission blocked.' };
    }

    const originStockSummary =
      existing.originLocationType === 'HQ'
        ? getMainWarehouseStock(existing.itemId)
        : getSiteItemStock(existing.originLocationId, existing.itemId);
    const requiredPoolBalance = existing.fromNeedsRepair
      ? originStockSummary.needsRepairBalance || 0
      : originStockSummary.availableBalance;

    if (requiredPoolBalance < existing.quantity) {
      return {
        success: false,
        message: `Insufficient ${
          existing.fromNeedsRepair ? 'Needs Repair' : 'Active Available'
        } Stock at ${existing.originLocationName} to release "${existing.itemName}" (Available: ${requiredPoolBalance}, Required: ${existing.quantity}).`,
      };
    }

    // Re-validate exact serialized unit ownership, physical location, and status before release
    const releaseItem = items.find((i) => i.id === existing.itemId && !i.isDeleted);
    const releaseSerials = Array.from(
      new Set(
        (existing.serialNumbers && existing.serialNumbers.length > 0
          ? existing.serialNumbers
          : [existing.assetId]
        )
          .map((s) => (s || '').trim().toUpperCase())
          .filter(Boolean)
      )
    );
    if (isSerializedAssetItem(releaseItem)) {
      if (releaseSerials.length !== existing.quantity) {
        return {
          success: false,
          message: `Cannot release ${existing.repairNumber}: exact serial count (${releaseSerials.length}) does not match quantity (${existing.quantity}).`,
        };
      }
      for (const sn of releaseSerials) {
        const unit = activeSerializedUnits.find(
          (u) => u.serialNumber.trim().toUpperCase() === sn && u.itemId === existing.itemId
        );
        if (!unit) {
          return {
            success: false,
            message: `Cannot release ${existing.repairNumber}: Serial Number "${sn}" does not exist for "${existing.itemName}".`,
          };
        }
        if (unit.currentLocationType === 'Team' || Boolean(unit.assignedTeamId)) {
          return {
            success: false,
            message: `BLOCKED: Serial Number "${sn}" is currently held by Field Team "${unit.currentLocationName}". It must be returned to its parent Site with condition "Need to be Repaired" first.`,
          };
        }
        const atOrigin =
          existing.originLocationType === 'HQ'
            ? unit.currentLocationType === 'HQ' ||
              unit.currentLocationId === 'MAIN' ||
              mainWarehouseSiteIdsSet.has(unit.currentLocationId)
            : (unit.currentLocationType === 'Region' || unit.currentLocationType === 'Sub-Site') &&
              unit.currentLocationId === existing.originLocationId;
        if (!atOrigin) {
          return {
            success: false,
            message: `Cannot release ${existing.repairNumber}: Serial Number "${sn}" is currently at "${unit.currentLocationName}" instead of "${existing.originLocationName}".`,
          };
        }
        if (unit.inTransitRequestId) {
          return {
            success: false,
            message: `Cannot release ${existing.repairNumber}: Serial Number "${sn}" is currently In Transit.`,
          };
        }
        if (
          unit.status !== 'Approved - Ready to Release' &&
          unit.status !== 'Active' &&
          unit.status !== 'Needs Repair'
        ) {
          return {
            success: false,
            message: `Cannot release ${existing.repairNumber}: Serial Number "${sn}" has invalid status "${unit.status}" (must be Approved - Ready to Release, Needs Repair, or Active).`,
          };
        }
      }
    }

    const nowIso = new Date().toISOString();
    const sentDateIso = payload.sentDate ? resolveTimestampForDateInput(payload.sentDate) : nowIso;
    const cleanCenter =
      (payload.serviceCenterName || '').trim() ||
      existing.serviceCenterName ||
      (existing.approvedDestination === 'Head Office'
        ? 'Head Office Maintenance Workshop'
        : existing.parentRegionName
        ? `${existing.parentRegionName} Regional Workshop`
        : undefined);

    const updated: ServiceRepairRecord = {
      ...existing,
      status: 'Sent to Service / Repair',
      sentDate: sentDateIso,
      releasedBy: actorDisplayName,
      serviceCenterName: cleanCenter,
      dispatchNotes: payload.dispatchNotes?.trim() || existing.dispatchNotes,
      updatedAt: nowIso,
    };

    setServiceRepairs((prev) => {
      const next = prev.map((r) => (r.id === repairId ? updated : r));
      saveToStorage('serviceRepairs', next);
      saveTenantData(currentTenantIdRef.current, 'serviceRepairs', next);
      return next;
    });

    const releaseSerialSet = new Set(releaseSerials);
    setSerializedUnits((prev) => {
      let changed = false;
      const next = prev.map((u) => {
        if (
          !u.isDeleted &&
          u.itemId === existing.itemId &&
          releaseSerialSet.has(u.serialNumber.trim().toUpperCase())
        ) {
          changed = true;
          return {
            ...u,
            assignedTeamId: null,
            status: 'Sent to Service / Repair' as SerializedUnitStatus,
            updatedAt: nowIso,
          };
        }
        return u;
      });
      if (changed) {
        persistSerializedUnits(next);
      }
      return changed ? next : prev;
    });

    const poolText = existing.fromNeedsRepair ? 'Needs Repair Queue' : 'Active Stock';
    addAuditLog(
      'SERVICE_REPAIR_RELEASED',
      existing.repairNumber,
      existing.originLocationName,
      `Released "${existing.itemName}" [Asset ID: ${existing.assetId}] (-${existing.quantity} from ${poolText} at ${existing.originLocationName}) to ${existing.approvedDestination || 'Service Center'}${cleanCenter ? ` (${cleanCenter})` : ''} on ${sentDateIso.slice(0, 10)}.`,
      existing.itemCode,
      existing.quantity
    );

    return {
      success: true,
      message: `Released Asset ${existing.assetId} to ${existing.approvedDestination || 'Service'} from ${existing.originLocationName} (${poolText}).`,
      record: updated,
    };
  };

  /**
   * Part 1 Step 1: Mark Repair as "Repair Done & Ready to Release Back"
   * - Strictly gated: HQ repairs -> Head Office / Central HQ users ONLY.
   * - Region repairs -> Users assigned to THAT specific Region ONLY.
   * - Originating Sub-Site users are ALWAYS rejected.
   */
  const markServiceRepairDoneReady: StockContextType['markServiceRepairDoneReady'] = (repairId, payload) => {
    try {
      assertPermission('write');
    } catch (err: any) {
      return { success: false, message: err?.message || 'Access Denied.' };
    }
    const existing = serviceRepairs.find((r) => r.id === repairId && !r.isDeleted);
    if (!existing) {
      return { success: false, message: 'Service / Repair record not found.' };
    }
    if (existing.status !== 'Sent to Service / Repair') {
      return {
        success: false,
        message: `Only assets currently in "Sent to Service / Repair" status can be marked "Repair Done & Ready to Release Back" (current status: "${existing.status}").`,
      };
    }
    if (!canUserMarkRepairDone(existing)) {
      const expectedOwner =
        existing.approvedDestination === 'Head Office' || existing.originLocationType === 'HQ'
          ? 'Head Office / Central HQ users'
          : existing.approvedDestination === 'Region'
          ? `users assigned to "${existing.parentRegionName || existing.originLocationName}" Region`
          : `authorized Regional / Head Office users`;
      return {
        success: false,
        message: `ACCESS_DENIED: Only ${expectedOwner} can mark "${existing.repairNumber}" as "Repair Done & Ready to Release Back". Originating Sub-Site users cannot perform this action.`,
      };
    }

    try {
      assertNotDuplicateSubmission(`srv-done:${repairId}`, 2500);
    } catch (err: any) {
      return { success: false, message: err?.message || 'Duplicate repair completion submission blocked.' };
    }

    const cleanCenter = (payload.serviceCenterName || '').trim();
    if (!cleanCenter) {
      return { success: false, message: 'Repaired At / Service Center Name is required.' };
    }
    if (!payload.repairedDate) {
      return { success: false, message: 'Repair Completed Date is required.' };
    }
    const cleanNotes = (payload.repairNotes || '').trim();
    if (!cleanNotes) {
      return { success: false, message: 'Work Done / Repair Notes are required.' };
    }

    const sentDay = formatIsoToCountryYyyyMmDd(
      existing.sentDate || existing.requestedAt,
      currentTenant?.country
    );
    const repairedDay = /^\d{4}-\d{2}-\d{2}/.test(payload.repairedDate.trim())
      ? payload.repairedDate.trim().slice(0, 10)
      : formatIsoToCountryYyyyMmDd(payload.repairedDate, currentTenant?.country);

    if (sentDay && repairedDay && repairedDay < sentDay) {
      return {
        success: false,
        message: `Invalid Repair Date: Repair Completed Date (${repairedDay}) cannot be earlier than Sent Date (${sentDay}).`,
      };
    }

    // Resolve designated return location — strictly Site Stock ONLY ('HQ' | 'Region' | 'Sub-Site', NEVER 'Team')
    if ((payload.designatedReturnLocationType as string) === 'Team') {
      return {
        success: false,
        message:
          'BLOCKED: Repaired items must return to Site Stock only (HQ, Region, or Sub-Site) — never directly to a Field Team.',
      };
    }

    let returnType: ServiceRepairLocationType =
      payload.designatedReturnLocationType || existing.originLocationType;
    let returnId = payload.designatedReturnLocationId || existing.originLocationId;
    let returnName = existing.originLocationName;

    if (returnType === 'HQ' || returnId === 'MAIN') {
      const mainSiteObj = sites.find((s) => s.isMainWarehouse && !s.isDeleted);
      returnType = 'HQ';
      returnId = 'MAIN';
      returnName = mainSiteObj?.name || 'Main Central Warehouse';
    } else {
      const destSite = sites.find((s) => s.id === returnId && !s.isDeleted);
      if (destSite) {
        returnId = destSite.isMainWarehouse ? 'MAIN' : destSite.id;
        returnName = destSite.name;
        returnType = destSite.isMainWarehouse ? 'HQ' : isSubSite(destSite) ? 'Sub-Site' : 'Region';
      }
    }

    const nowIso = new Date().toISOString();
    const repairedIso = resolveTimestampForDateInput(payload.repairedDate);
    const parsedCost =
      payload.repairCost !== undefined && payload.repairCost !== null && !Number.isNaN(Number(payload.repairCost))
        ? Math.max(0, Number(payload.repairCost))
        : undefined;

    const updated: ServiceRepairRecord = {
      ...existing,
      status: 'Repair Done & Ready to Release Back',
      serviceCenterName: cleanCenter,
      repairedDate: repairedIso,
      repairDoneBy: actorDisplayName,
      repairDoneAt: nowIso,
      repairNotes: cleanNotes,
      repairCost: parsedCost,
      jobCardRef: payload.jobCardRef?.trim() || undefined,
      designatedReturnLocationType: returnType,
      designatedReturnLocationId: returnId,
      designatedReturnLocationName: returnName,
      updatedAt: nowIso,
    };

    setServiceRepairs((prev) => {
      const next = prev.map((r) => (r.id === repairId ? updated : r));
      saveToStorage('serviceRepairs', next);
      saveTenantData(currentTenantIdRef.current, 'serviceRepairs', next);
      return next;
    });

    const doneSerialSet = new Set(
      (existing.serialNumbers && existing.serialNumbers.length > 0
        ? existing.serialNumbers
        : [existing.assetId]
      ).map((s) => s.trim().toUpperCase())
    );
    setSerializedUnits((prev) => {
      let changed = false;
      const next = prev.map((u) => {
        if (
          !u.isDeleted &&
          u.itemId === existing.itemId &&
          doneSerialSet.has(u.serialNumber.trim().toUpperCase())
        ) {
          changed = true;
          return {
            ...u,
            assignedTeamId: null,
            status: 'Repair Done & Ready to Release Back' as SerializedUnitStatus,
            updatedAt: nowIso,
          };
        }
        return u;
      });
      if (changed) {
        persistSerializedUnits(next);
      }
      return changed ? next : prev;
    });

    addAuditLog(
      'SERVICE_REPAIR_DONE_READY',
      existing.repairNumber,
      existing.approvedDestination === 'Head Office'
        ? 'Main Central Warehouse'
        : existing.parentRegionName || existing.originLocationName,
      `Marked "${existing.itemName}" [Asset ID: ${existing.assetId}] as "Repair Done & Ready to Release Back" at "${cleanCenter}" (Repaired: ${repairedDay}). Designated return Site Stock: ${returnName} (${returnType}).${
        payload.jobCardRef?.trim() ? ` Ref: ${payload.jobCardRef.trim()}.` : ''
      }${parsedCost !== undefined ? ` Cost: ${parsedCost}.` : ''} Awaiting "Receive to Stock" confirmation.`,
      existing.itemCode,
      existing.quantity
    );

    return {
      success: true,
      message: `Asset ${existing.assetId} marked "Repair Done & Ready to Release Back". Ready for "${returnName}" to execute "Receive to Stock".`,
      record: updated,
    };
  };

  /**
   * Part 1 Step 2: "Receive to Stock" (ONLY AFTER "Repair Done & Ready to Release Back")
   * Part 2 Rule 3: ALWAYS receives into Site Stock ONLY (HQ / Region / Sub-Site, assignedTeamId = null — NEVER direct to a Team).
   */
  const completeServiceRepairReturn: StockContextType['completeServiceRepairReturn'] = (repairId, payload) => {
    try {
      assertPermission('write');
    } catch (err: any) {
      return { success: false, message: err?.message || 'Access Denied.' };
    }
    const existing = serviceRepairs.find((r) => r.id === repairId && !r.isDeleted);
    if (!existing) {
      return { success: false, message: 'Service / Repair record not found.' };
    }
    if (existing.status !== 'Repair Done & Ready to Release Back') {
      return {
        success: false,
        message: `Cannot Receive to Stock yet: "${existing.repairNumber}" must first be marked "Repair Done & Ready to Release Back" by the authorized repair facility (current status: "${existing.status}").`,
      };
    }
    if (!canUserReceiveServiceRepair(existing)) {
      const targetReturnLabel =
        existing.designatedReturnLocationName || existing.originLocationName;
      return {
        success: false,
        message: `ACCESS_DENIED: Only authorized users at "${targetReturnLabel}"${
          existing.parentRegionName ? `, "${existing.parentRegionName}"` : ''
        }, or Head Office can execute "Receive to Stock" for this repaired asset.`,
      };
    }
    if ((payload.receivedLocationType as string) === 'Team') {
      return {
        success: false,
        message:
          'BLOCKED: Repaired items must always be received into Site Stock only — never directly to a Field Team. Issue to a team via a new Issue to Team transaction afterwards.',
      };
    }
    try {
      assertNotDuplicateSubmission(`srv-complete:${repairId}`, 2500);
    } catch (err: any) {
      return { success: false, message: err?.message || 'Duplicate Receive to Stock submission blocked.' };
    }

    const cleanCenter = (payload.serviceCenterName || existing.serviceCenterName || '').trim();
    if (!cleanCenter) {
      return { success: false, message: 'Repaired At / Service Center Name is required.' };
    }
    const resolvedRepairedInput = payload.repairedDate || existing.repairedDate || '';
    if (!resolvedRepairedInput) {
      return { success: false, message: 'Repair Completed Date is required.' };
    }
    if (!payload.returnedDate) {
      return { success: false, message: 'Received to Stock Date is required.' };
    }

    // Strict chronological date validation in workspace timezone
    const sentDay = formatIsoToCountryYyyyMmDd(
      existing.sentDate || existing.requestedAt,
      currentTenant?.country
    );
    const repairedDay = /^\d{4}-\d{2}-\d{2}/.test(resolvedRepairedInput.trim())
      ? resolvedRepairedInput.trim().slice(0, 10)
      : formatIsoToCountryYyyyMmDd(resolvedRepairedInput, currentTenant?.country);
    const returnedDay = /^\d{4}-\d{2}-\d{2}/.test(payload.returnedDate.trim())
      ? payload.returnedDate.trim().slice(0, 10)
      : formatIsoToCountryYyyyMmDd(payload.returnedDate, currentTenant?.country);

    if (sentDay && repairedDay && repairedDay < sentDay) {
      return {
        success: false,
        message: `Invalid Repair Date: Repair Completed Date (${repairedDay}) cannot be earlier than Sent Date (${sentDay}).`,
      };
    }
    if (repairedDay && returnedDay && returnedDay < repairedDay) {
      return {
        success: false,
        message: `Invalid Receive Date: Received to Stock Date (${returnedDay}) cannot be earlier than Repair Completed Date (${repairedDay}).`,
      };
    }
    if (sentDay && returnedDay && returnedDay < sentDay) {
      return {
        success: false,
        message: `Invalid Receive Date: Received to Stock Date (${returnedDay}) cannot be earlier than Sent Date (${sentDay}).`,
      };
    }

    const isCentralOrAll = isUserServiceRepairAdmin();
    const nowIso = new Date().toISOString();
    const repairedIso = payload.repairedDate
      ? resolveTimestampForDateInput(payload.repairedDate)
      : existing.repairedDate || resolveTimestampForDateInput(resolvedRepairedInput);
    const returnedIso = resolveTimestampForDateInput(payload.returnedDate);
    const parsedCost =
      payload.repairCost !== undefined && payload.repairCost !== null && !Number.isNaN(Number(payload.repairCost))
        ? Math.max(0, Number(payload.repairCost))
        : existing.repairCost;

    let receiveType: ServiceRepairLocationType =
      payload.receivedLocationType ||
      existing.designatedReturnLocationType ||
      existing.originLocationType;
    let receiveId =
      payload.receivedLocationId ||
      existing.designatedReturnLocationId ||
      existing.originLocationId;
    let receiveName =
      existing.designatedReturnLocationName || existing.originLocationName;

    if (receiveType === 'HQ' || receiveId === 'MAIN') {
      if (!isCentralOrAll) {
        return {
          success: false,
          message:
            'ACCESS_DENIED: Only Central HQ / Head Office users can receive repaired assets into Main Central Warehouse.',
        };
      }
      const mainSiteObj = sites.find((s) => s.isMainWarehouse && !s.isDeleted);
      receiveType = 'HQ';
      receiveId = 'MAIN';
      receiveName = mainSiteObj?.name || 'Main Central Warehouse';
    } else {
      const destSite = sites.find((s) => s.id === receiveId && !s.isDeleted);
      if (!destSite) {
        return {
          success: false,
          message: 'Valid designated Site Stock location is required to receive this repaired asset.',
        };
      }
      receiveId = destSite.id;
      receiveName = destSite.name;
      receiveType = destSite.isMainWarehouse ? 'HQ' : isSubSite(destSite) ? 'Sub-Site' : 'Region';
      if (receiveType === 'HQ') {
        if (!isCentralOrAll) {
          return {
            success: false,
            message:
              'ACCESS_DENIED: Only Central HQ / Head Office users can receive repaired assets into Main Central Warehouse.',
          };
        }
        receiveId = 'MAIN';
      } else if (!isCentralOrAll) {
        const isAllowedBranchTarget =
          receiveId === existing.originLocationId ||
          (Boolean(existing.designatedReturnLocationId) &&
            receiveId === existing.designatedReturnLocationId) ||
          (Boolean(existing.parentRegionId) && receiveId === existing.parentRegionId);
        if (!isAllowedBranchTarget || !canUserSendLocationToService(receiveType, receiveId)) {
          return {
            success: false,
            message: `ACCESS_DENIED: You do not have permission to receive this repaired asset into "${destSite.name}".`,
          };
        }
      }
    }

    const updated: ServiceRepairRecord = {
      ...existing,
      status: 'Completed / Returned',
      serviceCenterName: cleanCenter,
      repairedDate: repairedIso,
      returnedDate: returnedIso,
      returnedBy: actorDisplayName,
      receivedLocationType: receiveType,
      receivedLocationId: receiveId,
      receivedLocationName: receiveName,
      repairNotes:
        payload.repairNotes?.trim() ||
        existing.repairNotes ||
        'Service / Repair completed and received to active site stock',
      repairCost: parsedCost,
      jobCardRef: payload.jobCardRef?.trim() || existing.jobCardRef || undefined,
      updatedAt: nowIso,
    };

    setServiceRepairs((prev) => {
      const next = prev.map((r) => (r.id === repairId ? updated : r));
      saveToStorage('serviceRepairs', next);
      saveTenantData(currentTenantIdRef.current, 'serviceRepairs', next);
      return next;
    });

    const returnedSerialSet = new Set(
      (existing.serialNumbers && existing.serialNumbers.length > 0
        ? existing.serialNumbers
        : [existing.assetId]
      ).map((s) => s.trim().toUpperCase())
    );
    setSerializedUnits((prev) => {
      let changed = false;
      const next = prev.map((u) => {
        if (
          !u.isDeleted &&
          u.itemId === existing.itemId &&
          returnedSerialSet.has(u.serialNumber.trim().toUpperCase())
        ) {
          changed = true;
          return {
            ...u,
            status: 'Active' as SerializedUnitStatus,
            currentLocationType: receiveType as SerializedUnitLocationType,
            currentLocationId: receiveId,
            currentLocationName: receiveName,
            assignedTeamId: null, // Strictly Site Stock ONLY — never direct to Team
            updatedAt: nowIso,
          };
        }
        return u;
      });
      if (changed) {
        persistSerializedUnits(next);
      }
      return changed ? next : prev;
    });

    addAuditLog(
      'SERVICE_REPAIR_RETURNED',
      existing.repairNumber,
      receiveName,
      `Receive to Stock: Received repaired "${existing.itemName}" [Asset ID: ${existing.assetId}] from "${cleanCenter}" (Repaired: ${repairedDay}, Received: ${returnedDay}) into Active Site Stock at ${receiveName} (${receiveType}; assignedTeamId cleared — issue to team via new Issue to Team transaction if needed). +${existing.quantity} restored to Available Stock.${
        updated.jobCardRef ? ` Ref: ${updated.jobCardRef}.` : ''
      }${parsedCost !== undefined ? ` Cost: ${parsedCost}.` : ''}`,
      existing.itemCode,
      existing.quantity
    );

    return {
      success: true,
      message: `Receive to Stock complete: Asset ${existing.assetId} restored (+${existing.quantity}) to Active Site Stock at ${receiveName}.`,
      record: updated,
    };
  };

  // Versioned Pre-Flush Backups & Admin Password Protected Full System Flush
  const refreshBackupsFromCloud = async (): Promise<StockBackup[]> => {
    const targetTenantId = currentTenantIdRef.current || currentTenantId;
    if (!targetTenantId || !firebaseAuth.currentUser) {
      return sortAndDedupeBackups(backups);
    }
    const remoteBackups = await fetchTenantBackupsFromFirebase(targetTenantId);
    if (remoteBackups === null) {
      return sortAndDedupeBackups(backups);
    }
    const cleanRemote = sortAndDedupeBackups(
      filterPostFlushRecords(targetTenantId, 'backups', remoteBackups)
    );
    runWithRemoteGuard(() => {
      setBackups(cleanRemote);
      saveTenantDataLocalOnly(targetTenantId, 'backups', cleanRemote);
    });
    return cleanRemote;
  };

  const refreshAuditLogsFromCloud = async (): Promise<AuditLogEntry[]> => {
    const targetTenantId = currentTenantIdRef.current || currentTenantId;
    if (!targetTenantId || !firebaseAuth.currentUser) {
      return auditLogs;
    }
    if (isFirebaseWritePendingOrInFlight(targetTenantId, 'auditLogs')) {
      return auditLogs;
    }
    const remoteLogs = await fetchTenantDataFromFirebase<AuditLogEntry[]>(targetTenantId, 'auditLogs');
    if (remoteLogs === null) {
      return auditLogs;
    }
    const cleanRemote = Array.isArray(remoteLogs)
      ? filterPostFlushRecords(targetTenantId, 'auditLogs', remoteLogs)
      : [];
    if (cleanRemote.length === 0 && auditLogs.length > 0 && hasUnconfirmedFirebaseWrite(targetTenantId, 'auditLogs')) {
      return auditLogs;
    }
    runWithRemoteGuard(() => {
      setAuditLogs(cleanRemote);
      saveTenantDataLocalOnly(targetTenantId, 'auditLogs', cleanRemote);
    });
    return cleanRemote;
  };

  const saveBackupToCloud = async (
    backup: StockBackup
  ): Promise<{ success: boolean; message: string; backup?: StockBackup }> => {
    if (!isSuperAdmin(currentUser?.role) && currentUser?.username !== 'admin') {
      return {
        success: false,
        message: 'Access Denied: Saving cloud backups is strictly restricted to Central Super Admin.',
      };
    }
    const targetTenantId = currentTenantIdRef.current || currentTenantId;
    const remoteExisting = await fetchTenantBackupsFromFirebase(targetTenantId);
    if (remoteExisting === null) {
      return {
        success: false,
        message: 'Cannot reach Firebase Cloud Database. Please verify your internet connection and active session.',
      };
    }
    const mergedExisting = sortAndDedupeBackups([...remoteExisting, ...backups]);
    const nextNum =
      backup.backupNumber && backup.backupNumber > 0
        ? backup.backupNumber
        : mergedExisting.reduce((max, b) => Math.max(max, Number(b.backupNumber) || 0), 0) + 1;

    const prepared: StockBackup = {
      ...backup,
      id: backup.id || `backup-${Date.now()}`,
      backupNumber: nextNum,
      createdAt: backup.createdAt || new Date().toISOString(),
      createdBy: backup.createdBy || actorDisplayName,
    };

    const saveRes = await saveSingleBackupToFirebase(targetTenantId, prepared);
    if (!saveRes.verified) {
      return {
        success: false,
        message: `Cloud backup verification failed: ${saveRes.error || 'Unknown error'}`,
      };
    }

    const updatedList = sortAndDedupeBackups([prepared, ...mergedExisting]);
    runWithRemoteGuard(() => {
      setBackups(updatedList);
      saveTenantDataLocalOnly(targetTenantId, 'backups', updatedList);
    });
    return {
      success: true,
      backup: prepared,
      message: `Backup #${prepared.backupNumber} ("${prepared.name}") saved & verified in Firebase Cloud!`,
    };
  };

  const restoreBackup = async (backupOrId: string | StockBackup): Promise<void> => {
    if (!isSuperAdmin(currentUser?.role) && currentUser?.username !== 'admin') {
      throw new Error('Access Denied: Restoring backups is strictly restricted to Central Super Admin.');
    }
    if (!firebaseAuth.currentUser) {
      throw new Error('Cloud authentication session is not active. Please log in again before restoring a backup.');
    }
    const backup =
      typeof backupOrId === 'string'
        ? backups.find((b) => b.id === backupOrId)
        : backupOrId;
    if (!backup || !backup.snapshot) {
      throw new Error('Backup not found');
    }

    const targetTenantId = currentTenantIdRef.current;
    const isMaster = targetTenantId === DEFAULT_TENANT.id || targetTenantId === 'tenant-apex-main';
    // Deep-clone snapshot so restoring never mutates the archived backup object in memory
    const snap: StockBackup['snapshot'] = JSON.parse(JSON.stringify(backup.snapshot));
    const restoredAtMs = Date.now();
    const restoredAtIso = new Date(restoredAtMs).toISOString();

    // Helper to normalize Firebase RTDB numeric-keyed objects OR arrays back into deduplicated clean arrays
    const normalizeSnapshotArray = <T,>(raw: unknown): T[] => {
      if (!raw) return [];
      const arr: T[] = Array.isArray(raw)
        ? (raw.filter(Boolean) as T[])
        : typeof raw === 'object'
          ? Object.values(raw as Record<string, T>).filter(Boolean)
          : [];
      const seenIds = new Set<string>();
      const deduped: T[] = [];
      for (const entry of arr) {
        const recId = (entry as any)?.id;
        if (typeof recId === 'string' && recId) {
          if (seenIds.has(recId)) continue;
          seenIds.add(recId);
        }
        deduped.push(entry);
      }
      return deduped;
    };

    const restoreMeta: RestoreMeta = {
      restoreId: `restore-${restoredAtMs}-${Math.random().toString(36).substring(2, 6)}`,
      restoredAt: restoredAtIso,
      restoredAtMs,
      restoredBy: actorDisplayName,
      backupId: backup.id,
      backupNumber: backup.backupNumber,
      backupName: backup.name,
    };

    const restoreAuditEntry: AuditLogEntry = {
      id: `aud-${restoredAtMs}-${Math.random().toString(36).substring(2, 6)}`,
      timestamp: restoredAtIso,
      action: 'BACKUP_RESTORED',
      referenceNo: `RESTORE-#${backup.backupNumber}`,
      siteName: 'Main Central Warehouse',
      performedBy: actorDisplayName,
      details: `Restored complete system state from backup: "${backup.name}" (Backup #${backup.backupNumber}) taken on ${new Date(backup.createdAt).toLocaleString()}`,
    };

    // Pause background useEffect writers & real-time listeners while clean local + cloud restore executes
    isFlushingRef.current = true;
    try {
      // 1. CRITICAL: Clear local flushMeta barrier & deletion tombstones FIRST — BEFORE sanitizing sites/users/sections!
      clearTenantFlushMetaLocal(targetTenantId);
      persistTenantDeletedRecordIdsLocal(targetTenantId, new Set<string>());
      saveTenantRestoreMetaLocal(targetTenantId, restoreMeta);

      // Wipe EVERY previous tenant & legacy localStorage key for workspace collections (NEVER touching `backups`!)
      const allRestoreKeys = [
        'config', 'sites', 'users', 'items', 'teams', 'projects', 'projectTypes',
        'mainStockEntries', 'stockRequests', 'teamIssues', 'teamReturns', 'projectUsages',
        'crossProjectRequests', 'clientFreeIssues', 'branchReturns', 'damagedRestorations',
        'suppliers', 'clients', 'purchaseOrders', 'supplierReturns', 'serviceRepairs',
        'serializedUnits', 'serializedAssets', 'letterheadTemplates', 'digitalSignatures', 'auditLogs',
      ];
      try {
        localStorage.removeItem(`apex_daily_auto_snapshot_${targetTenantId}`);
        localStorage.setItem(`${STORAGE_KEY_PREFIX}pruned_sections_keep_latest_nc_v1_${targetTenantId}`, '1');
        allRestoreKeys.forEach((k) => {
          localStorage.removeItem(getTenantStorageKey(targetTenantId, k));
          if (isMaster) {
            localStorage.removeItem(STORAGE_KEY_PREFIX + k);
            localStorage.removeItem(`${STORAGE_KEY_PREFIX}tenant-comtec-main_${k}`);
          }
        });
      } catch {}

      // 2. Build clean, exact, normalized workspace collections EXCLUSIVELY from THIS backup snapshot (zero merging/resurrection)
      const restoredConfig: SystemConfig = {
        ...(snap.config || config),
        ncSectionCleanupV1Done: true,
        lastRestoredAtMs: restoredAtMs,
        lastRestoredAt: restoredAtIso,
        lastRestoredBy: actorDisplayName,
        lastRestoredBackupId: backup.id,
        lastRestoredBackupNumber: backup.backupNumber,
        lastRestoredBackupName: backup.name,
        updatedAt: restoredAtIso,
      };

      const rawSitesList = normalizeSnapshotArray<Site>(snap.sites);
      const restoredSites = sanitizeTenantSites(targetTenantId, rawSitesList, tenantsRef.current);

      const rawUsersList = normalizeSnapshotArray<User>(snap.users);
      const restoredUsers = sanitizeTenantUsers(
        targetTenantId,
        rawUsersList.length > 0 ? rawUsersList : users,
        tenantsRef.current
      );

      const restoredItems = normalizeSnapshotArray<Item>(snap.items);
      const restoredTeams = normalizeSnapshotArray<Team>(snap.teams);
      const restoredProjects = normalizeSnapshotArray<Project>(snap.projects);
      const restoredProjectUsages = normalizeSnapshotArray<ProjectMaterialUsage>(snap.projectUsages);
      // Restore ONLY exact non-deleted Project Sections stored inside THIS backup snapshot (never resurrect deleted sections)
      const restoredProjectTypes: ProjectType[] = normalizeSnapshotArray<ProjectType>(snap.projectTypes)
        .filter((pt) => !pt.isDeleted)
        .map((pt) => ({
          ...pt,
          templateItems: normalizeSnapshotArray<ProjectType['templateItems'][number]>(pt.templateItems),
          customFields: pt.customFields
            ? normalizeSnapshotArray<NonNullable<ProjectType['customFields']>[number]>(pt.customFields)
            : undefined,
        }));

      const restoredMainStockEntries = normalizeSnapshotArray<MainStockEntry>(snap.mainStockEntries);
      const restoredStockRequests = normalizeSnapshotArray<StockTransferRequest>(snap.stockRequests);
      const restoredTeamIssues = normalizeSnapshotArray<TeamIssue>(snap.teamIssues);
      const restoredTeamReturns = normalizeSnapshotArray<TeamReturn>(snap.teamReturns);
      const restoredCrossProjectRequests = normalizeSnapshotArray<CrossProjectOverrideRequest>(
        snap.crossProjectRequests
      );
      const restoredClientFreeIssues = normalizeSnapshotArray<ClientFreeIssueEntry>(snap.clientFreeIssues);
      const restoredBranchReturns = normalizeSnapshotArray<BranchReturn>(snap.branchReturns);
      const restoredDamagedRestorations = normalizeSnapshotArray<DamagedStockRestoration>(
        snap.damagedRestorations
      );
      const restoredSuppliers = normalizeSnapshotArray<Supplier>(snap.suppliers);
      const restoredClients = normalizeSnapshotArray<Client>(snap.clients);
      const restoredPurchaseOrders = normalizeSnapshotArray<PurchaseOrder>(snap.purchaseOrders);
      const restoredSupplierReturns = normalizeSnapshotArray<SupplierReturn>(snap.supplierReturns);
      const restoredServiceRepairs = normalizeSnapshotArray<ServiceRepairRecord>(snap.serviceRepairs);
      const restoredSerializedUnits = normalizeSerializedUnitsList(
        snap.serializedUnits ?? snap.serializedAssets
      );
      const rawTemplates = normalizeSnapshotArray<LetterheadTemplate>(snap.letterheadTemplates);
      const restoredLetterheadTemplates =
        snap.letterheadTemplates !== undefined ? rawTemplates : DEFAULT_LETTERHEAD_TEMPLATES;
      const rawSignatures = normalizeSnapshotArray<DigitalSignature>(snap.digitalSignatures);
      const restoredDigitalSignatures =
        snap.digitalSignatures !== undefined ? rawSignatures : DEFAULT_DIGITAL_SIGNATURES;
      const restoredAuditLogs = [restoreAuditEntry, ...normalizeSnapshotArray<AuditLogEntry>(snap.auditLogs)];

      // 3. Persist EVERY collection cleanly to localStorage & React state (replacing prior backup state completely)
      const persistLocalKey = (key: string, val: unknown) => {
        saveTenantDataLocalOnly(targetTenantId, key, val);
      };

      setConfig(restoredConfig);
      persistLocalKey('config', restoredConfig);
      setSites(restoredSites);
      persistLocalKey('sites', restoredSites);
      setUsers(restoredUsers);
      persistLocalKey('users', restoredUsers);
      setItems(restoredItems);
      persistLocalKey('items', restoredItems);
      setTeams(restoredTeams);
      persistLocalKey('teams', restoredTeams);
      setProjects(restoredProjects);
      persistLocalKey('projects', restoredProjects);
      setProjectTypes(restoredProjectTypes);
      persistLocalKey('projectTypes', restoredProjectTypes);
      setMainStockEntries(restoredMainStockEntries);
      persistLocalKey('mainStockEntries', restoredMainStockEntries);
      setStockRequests(restoredStockRequests);
      persistLocalKey('stockRequests', restoredStockRequests);
      setTeamIssues(restoredTeamIssues);
      persistLocalKey('teamIssues', restoredTeamIssues);
      setTeamReturns(restoredTeamReturns);
      persistLocalKey('teamReturns', restoredTeamReturns);
      setProjectUsages(restoredProjectUsages);
      persistLocalKey('projectUsages', restoredProjectUsages);
      setCrossProjectRequests(restoredCrossProjectRequests);
      persistLocalKey('crossProjectRequests', restoredCrossProjectRequests);
      setClientFreeIssues(restoredClientFreeIssues);
      persistLocalKey('clientFreeIssues', restoredClientFreeIssues);
      setBranchReturns(restoredBranchReturns);
      persistLocalKey('branchReturns', restoredBranchReturns);
      setDamagedRestorations(restoredDamagedRestorations);
      persistLocalKey('damagedRestorations', restoredDamagedRestorations);
      setSuppliers(restoredSuppliers);
      persistLocalKey('suppliers', restoredSuppliers);
      setClients(restoredClients);
      persistLocalKey('clients', restoredClients);
      setPurchaseOrders(restoredPurchaseOrders);
      persistLocalKey('purchaseOrders', restoredPurchaseOrders);
      setSupplierReturns(restoredSupplierReturns);
      persistLocalKey('supplierReturns', restoredSupplierReturns);
      setServiceRepairs(restoredServiceRepairs);
      persistLocalKey('serviceRepairs', restoredServiceRepairs);
      setSerializedUnits(restoredSerializedUnits);
      persistLocalKey('serializedUnits', restoredSerializedUnits);
      setLetterheadTemplates(restoredLetterheadTemplates);
      persistLocalKey('letterheadTemplates', restoredLetterheadTemplates);
      setDigitalSignatures(restoredDigitalSignatures);
      persistLocalKey('digitalSignatures', restoredDigitalSignatures);
      setAuditLogs(restoredAuditLogs);
      persistLocalKey('auditLogs', restoredAuditLogs);

      // 4. Execute single atomic multi-path restore on Firebase RTDB so flushMeta & deletedRecordIds are cleared,
      //    all restored collections overwrite previous state cleanly, and all connected mobile/desktop devices sync in real time!
      await atomicRestoreWorkspaceInFirebase({
        tenantId: targetTenantId,
        isMasterTenant: isMaster,
        restoreMeta,
        snapshot: {
          config: restoredConfig,
          sites: restoredSites,
          users: restoredUsers,
          items: restoredItems,
          teams: restoredTeams,
          projects: restoredProjects,
          projectTypes: restoredProjectTypes,
          mainStockEntries: restoredMainStockEntries,
          stockRequests: restoredStockRequests,
          teamIssues: restoredTeamIssues,
          teamReturns: restoredTeamReturns,
          projectUsages: restoredProjectUsages,
          crossProjectRequests: restoredCrossProjectRequests,
          clientFreeIssues: restoredClientFreeIssues,
          branchReturns: restoredBranchReturns,
          damagedRestorations: restoredDamagedRestorations,
          suppliers: restoredSuppliers,
          clients: restoredClients,
          purchaseOrders: restoredPurchaseOrders,
          supplierReturns: restoredSupplierReturns,
          serviceRepairs: restoredServiceRepairs,
          serializedUnits: restoredSerializedUnits,
          letterheadTemplates: restoredLetterheadTemplates,
          digitalSignatures: restoredDigitalSignatures,
          auditLogs: restoredAuditLogs,
        },
      });
    } finally {
      // Allow Firebase RTDB echo frames from the atomic multi-path update to settle completely before re-enabling listeners
      setTimeout(() => {
        isFlushingRef.current = false;
      }, 1200);
    }
  };

  const deleteBackup = (backupId: string) => {
    if (!isSuperAdmin(currentUser?.role) && currentUser?.username !== 'admin') {
      return;
    }
    const targetTenantId = currentTenantIdRef.current || currentTenantId;
    markTenantRecordsDeleted(targetTenantId, [backupId]);
    const backup = backups.find((b) => b.id === backupId);
    setBackups((prev) => {
      const next = prev.filter((b) => b.id !== backupId);
      saveTenantDataLocalOnly(targetTenantId, 'backups', next);
      return next;
    });
    // Surgical single-child deletion in Firebase RTDB — NEVER rewrites or risks any other saved backups!
    deleteSingleBackupFromFirebase(targetTenantId, backupId).catch((err) => {
      console.warn('Single cloud backup deletion failed:', err);
    });
    if (backup) {
      addAuditLog('RECORD_DELETED', `BACKUP-#${backup.backupNumber}`, 'Main Central Warehouse', `Deleted backup archive "${backup.name}"`);
    }
  };

  const flushSystemWithBackup = async (
    adminPassword: string,
    backupName: string
  ): Promise<{
    success: boolean;
    message: string;
    backupNumber?: number;
    backup?: StockBackup;
    cloudVerified?: boolean;
  }> => {
    if (!isSuperAdmin(currentUser?.role) && currentUser?.username !== 'admin') {
      return {
        success: false,
        message: 'Access Denied: Full System Flush is strictly restricted to Central Super Admin.',
      };
    }

    // PRE-FLIGHT GATE 1: Verify live Firebase Cloud session BEFORE anything else
    if (!firebaseAuth.currentUser) {
      return {
        success: false,
        message:
          'SYSTEM FLUSH BLOCKED FOR SAFETY: Your Firebase Cloud session is not active. Please log out and log back in before flushing so your backup can be verified in the Cloud. Zero data was deleted.',
      };
    }
    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      return {
        success: false,
        message:
          'SYSTEM FLUSH BLOCKED FOR SAFETY: You appear to be offline. An active internet connection is required to verify Cloud Backup before flushing. Zero data was deleted.',
      };
    }

    // PRE-FLIGHT GATE 2: Verify Admin Password
    const trimmedPw = (adminPassword || '').trim();
    const isMasterFlush =
      (currentTenantIdRef.current === DEFAULT_TENANT.id ||
        currentTenantIdRef.current === 'tenant-apex-main') &&
      (currentUser?.username === 'admin' || currentUser?.id === 'usr-admin-1');

    let pwAuthorized = false;
    if (isMasterFlush) {
      const adminRec = users.find((u) => u.id === 'usr-admin-1' || u.username === 'admin');
      const serverCheck = await verifyMasterAdminPasscode(trimmedPw, adminRec?.password || currentUser?.password);
      pwAuthorized = serverCheck.valid;
    } else if (currentUser?.password) {
      pwAuthorized = await verifyStoredPassword(trimmedPw, currentUser.password);
    }

    if (!pwAuthorized) {
      return { success: false, message: 'Invalid Admin Password! System flush cancelled.' };
    }

    const flushMs = Date.now();
    const flushIso = new Date(flushMs).toISOString();
    const targetTenantId = currentTenantIdRef.current;
    const isMaster = targetTenantId === DEFAULT_TENANT.id || targetTenantId === 'tenant-apex-main';
    const activeTenant = tenants.find((t) => t.id === targetTenantId) || currentTenant;

    // PHASE 1A: Pull the authoritative existing backups list from Firebase Cloud FIRST
    // so we NEVER lose track of older backups or misnumber the new snapshot.
    const existingCloudBackups = await fetchTenantBackupsFromFirebase(targetTenantId);
    if (existingCloudBackups === null) {
      return {
        success: false,
        message:
          'SYSTEM FLUSH BLOCKED FOR SAFETY: Unable to connect to Firebase Cloud Backup Vault to verify existing archives. Check your internet connection or re-login. Zero data was deleted.',
      };
    }

    const mergedExistingBackups = sortAndDedupeBackups([...existingCloudBackups, ...backups]);
    const backupNumber =
      mergedExistingBackups.reduce((max, b) => Math.max(max, Number(b.backupNumber) || 0), 0) + 1;
    const assignedName = (backupName || '').trim() || `Pre-Flush Auto Backup #${backupNumber}`;

    // Build complete, deep-cloned versioned backup snapshot BEFORE any wipe
    const rawSnapshot: StockBackup['snapshot'] = {
      config,
      sites,
      users,
      items,
      teams,
      projects,
      projectTypes,
      mainStockEntries,
      stockRequests,
      teamIssues,
      teamReturns,
      projectUsages,
      crossProjectRequests,
      clientFreeIssues,
      branchReturns,
      damagedRestorations,
      suppliers,
      clients,
      purchaseOrders,
      supplierReturns,
      serviceRepairs,
      serializedUnits,
      letterheadTemplates,
      digitalSignatures,
      auditLogs,
    };
    const autoBackup: StockBackup = {
      id: `backup-${flushMs}`,
      backupNumber,
      name: assignedName,
      createdAt: flushIso,
      createdBy: actorDisplayName,
      itemCount: items.length,
      transactionCount:
        mainStockEntries.length +
        stockRequests.length +
        teamIssues.length +
        teamReturns.length +
        projectUsages.length +
        clientFreeIssues.length +
        branchReturns.length +
        damagedRestorations.length +
        purchaseOrders.length +
        supplierReturns.length +
        serviceRepairs.length,
      reason: 'Automatic snapshot preserved & cloud-verified prior to full system flush',
      snapshot: JSON.parse(JSON.stringify(rawSnapshot)),
    };

    // PHASE 1B (HARD SAFETY GATE): Save ONLY this single backup to its isolated cloud path
    // `tenantsData/${targetTenantId}/backups/${autoBackup.id}` AND read it back from Firebase RTDB
    // to prove 100% durable persistence BEFORE wiping a single byte of workspace data!
    const backupSaveResult = await saveSingleBackupToFirebase(targetTenantId, autoBackup);
    if (!backupSaveResult.verified) {
      return {
        success: false,
        message: `SYSTEM FLUSH ABORTED FOR SAFETY: Could not save & verify Backup #${backupNumber} ("${assignedName}") in Firebase Cloud (${backupSaveResult.error || 'Write rejected'}). Your current workspace data is 100% UNTOUCHED! Please download an offline .json copy first.`,
      };
    }

    const newBackups = sortAndDedupeBackups([autoBackup, ...mergedExistingBackups]);

    // Build clean post-flush baseline records & flushMeta barrier
    const cleanMainSite: Site = {
      id: 'site-main',
      name: 'Main Central Warehouse',
      isMainWarehouse: true,
      supervisorName: 'Administrator',
      location: 'Central Logistics Yard',
      contactNumber: '+1 (555) 010-0000',
      createdAt: flushIso,
    };
    const flushAdminRec = isMaster ? users.find((u) => u.id === 'usr-admin-1' || u.username === 'admin') : undefined;
    const cleanAdminUser: User = {
      id: currentUser?.id || `usr-${activeTenant.slug}-admin`,
      username: currentUser?.username || 'admin',
      fullName:
        stripSuperAdminSuffix(superAdminOperatorName) ||
        (!isGenericSuperAdminName(currentUser?.fullName) ? stripSuperAdminSuffix(currentUser?.fullName) : '') ||
        (!isGenericSuperAdminName(activeTenant.adminFullName) ? stripSuperAdminSuffix(activeTenant.adminFullName) : '') ||
        `${activeTenant.companyName} Super Admin`,
      siteId: 'all',
      role: 'Super Admin Central',
      password: isMaster
        ? (flushAdminRec?.password || currentUser?.password || '')
        : (currentUser?.password || ''),
      createdAt: flushIso,
      updatedAt: flushIso,
      isDeleted: false,
      tenantId: targetTenantId,
    };
    const flushLog: AuditLogEntry = {
      id: `log-${flushMs}`,
      timestamp: flushIso,
      action: 'SYSTEM_FLUSHED_WITH_BACKUP',
      referenceNo: `FLUSH-#${backupNumber}`,
      siteName: 'Main Central Warehouse',
      performedBy: actorDisplayName,
      details: `Full System Flush completed under admin authorization. Prior inventory and records saved & cloud-verified as Backup #${backupNumber} ("${assignedName}"). System reset to clean state.`,
    };
    const flushMeta: FlushMeta = {
      flushId: `flush-${flushMs}`,
      flushedAt: flushIso,
      flushedAtMs: flushMs,
      flushedBy: actorDisplayName,
      backupNumber,
    };

    // Strip any prior restore markers from config so a subsequent Flush is never overridden by an older restore timestamp
    const cleanFlushedConfig: SystemConfig = {
      ...config,
      lastRestoredAtMs: undefined,
      lastRestoredAt: undefined,
      lastRestoredBy: undefined,
      lastRestoredBackupId: undefined,
      lastRestoredBackupNumber: undefined,
      lastRestoredBackupName: undefined,
      updatedAt: flushIso,
    };

    // PHASE 2: Execute Cloud Flush FIRST (backups node is NEVER touched by atomicFlushWorkspaceInFirebase!),
    // then cleanly reset local storage & React state only after Cloud Flush succeeds.
    isFlushingRef.current = true;
    try {
      await atomicFlushWorkspaceInFirebase({
        tenantId: targetTenantId,
        isMasterTenant: isMaster,
        cleanSite: cleanMainSite,
        cleanUser: cleanAdminUser,
        cleanConfig: cleanFlushedConfig,
        cleanProjectTypes: INITIAL_PROJECT_TYPES,
        flushLog,
        flushMeta,
      });

      // Persist flushMeta locally and clear stale restoreMeta + deletedRecordIds
      saveTenantFlushMetaLocal(targetTenantId, flushMeta);
      clearTenantRestoreMetaLocal(targetTenantId);
      persistTenantDeletedRecordIdsLocal(targetTenantId, new Set<string>());

      // Purge operational tenant & legacy localStorage keys cleanly (NEVER wiping `backups`!)
      const clearedArrayKeys = [
        'items',
        'teams',
        'projects',
        'mainStockEntries',
        'stockRequests',
        'teamIssues',
        'teamReturns',
        'projectUsages',
        'crossProjectRequests',
        'clientFreeIssues',
        'branchReturns',
        'damagedRestorations',
        'suppliers',
        'clients',
        'purchaseOrders',
        'supplierReturns',
        'serviceRepairs',
        'serializedUnits',
        'serializedAssets',
      ];
      const allFlushableKeys = [...clearedArrayKeys, 'sites', 'users', 'projectTypes', 'auditLogs'];

      try {
        localStorage.removeItem(`apex_daily_auto_snapshot_${targetTenantId}`);
        if (isMaster) {
          allFlushableKeys.forEach((k) => {
            localStorage.removeItem(`${STORAGE_KEY_PREFIX}tenant-comtec-main_${k}`);
            localStorage.removeItem(STORAGE_KEY_PREFIX + k);
          });
        }
        clearedArrayKeys.forEach((k) => {
          localStorage.setItem(getTenantStorageKey(targetTenantId, k), JSON.stringify([]));
          if (isMaster) {
            localStorage.setItem(STORAGE_KEY_PREFIX + k, JSON.stringify([]));
          }
        });
        saveTenantDataLocalOnly(targetTenantId, 'config', cleanFlushedConfig);
        saveTenantDataLocalOnly(targetTenantId, 'sites', [cleanMainSite]);
        saveTenantDataLocalOnly(targetTenantId, 'users', [cleanAdminUser]);
        saveTenantDataLocalOnly(targetTenantId, 'projectTypes', INITIAL_PROJECT_TYPES);
        saveTenantDataLocalOnly(targetTenantId, 'auditLogs', [flushLog]);
        saveTenantDataLocalOnly(targetTenantId, 'backups', newBackups);
      } catch (storageErr) {
        console.warn('Local storage cleanup warning during flush:', storageErr);
      }

      // Update in-memory React state cleanly
      setConfig(cleanFlushedConfig);
      setBackups(newBackups);
      setSites([cleanMainSite]);
      setUsers([cleanAdminUser]);
      setProjectTypes(INITIAL_PROJECT_TYPES);
      setItems([]);
      setTeams([]);
      setProjects([]);
      setMainStockEntries([]);
      setStockRequests([]);
      setTeamIssues([]);
      setTeamReturns([]);
      setProjectUsages([]);
      setCrossProjectRequests([]);
      setClientFreeIssues([]);
      setBranchReturns([]);
      setDamagedRestorations([]);
      setSuppliers([]);
      setClients([]);
      setPurchaseOrders([]);
      setSupplierReturns([]);
      setServiceRepairs([]);
      setSerializedUnits([]);
      setAuditLogs([flushLog]);
      setCurrentUser(cleanAdminUser);

      const compactNote = backupSaveResult.compactApplied
        ? ' (Oversized embedded images were trimmed in the cloud copy; full original media is preserved in the local JSON download.)'
        : '';

      return {
        success: true,
        backupNumber,
        backup: autoBackup,
        cloudVerified: true,
        message: `Backup #${backupNumber} ("${assignedName}") was SAVED & VERIFIED in Firebase Cloud first (all ${mergedExistingBackups.length} previous backups preserved untouched), and ${activeTenant.companyName} was cleanly flushed!${compactNote}`,
      };
    } catch (err) {
      console.error('Atomic Firebase flush failed after cloud backup verification:', err);
      // Even if Phase 2 wipe failed, keep our verified backup visible in React state so the user never loses sight of it
      setBackups(newBackups);
      saveTenantDataLocalOnly(targetTenantId, 'backups', newBackups);
      return {
        success: false,
        backupNumber,
        backup: autoBackup,
        cloudVerified: true,
        message: `Your Backup #${backupNumber} ("${assignedName}") WAS safely verified in Firebase Cloud, but the workspace wipe could not complete (${err instanceof Error ? err.message : 'network error'}). Your current workspace data remains intact — please check your internet connection and retry.`,
      };
    } finally {
      setTimeout(() => {
        isFlushingRef.current = false;
      }, 600);
    }
  };

  // Audit H6: Pre-indexed Inventory Ledger (Single O(N) pass across all transaction arrays for true O(1) stock lookups)
  const mainWarehouseSiteIdsSet = useMemo(
    () => new Set(sites.filter((s) => s.isMainWarehouse).map((s) => s.id)),
    [sites]
  );

  const stockLedgerIndex = useMemo(() => {
    const itemsById = new Map<string, Item>();
    for (let i = 0; i < items.length; i++) {
      itemsById.set(items[i].id, items[i]);
    }

    const sitesById = new Map<string, Site>();
    const nonMainSiteIdsSet = new Set<string>();
    const nonMainSiteIdByNameLower = new Map<string, string>();
    for (let i = 0; i < sites.length; i++) {
      const s = sites[i];
      sitesById.set(s.id, s);
      if (!s.isMainWarehouse && !s.isDeleted) {
        nonMainSiteIdsSet.add(s.id);
        if (s.name) {
          nonMainSiteIdByNameLower.set(s.name.trim().toLowerCase(), s.id);
        }
      }
    }

    const addNum = (map: Map<string, number>, key: string, delta: number) => {
      if (!delta) return;
      map.set(key, (map.get(key) || 0) + delta);
    };

    const hqLoggedCompanyReceivedByItem = new Map<string, number>();
    const mainEntriesByItem = new Map<string, MainStockEntry[]>();
    for (let i = 0; i < mainStockEntries.length; i++) {
      const entry = mainStockEntries[i];
      if (!entry.itemId) continue;
      addNum(hqLoggedCompanyReceivedByItem, entry.itemId, Number(entry.quantity || 0));
      let arr = mainEntriesByItem.get(entry.itemId);
      if (!arr) {
        arr = [];
        mainEntriesByItem.set(entry.itemId, arr);
      }
      arr.push(entry);
    }

    // Ensure any received PO line items not yet synced in mainStockEntries are also counted
    const hqUnloggedPoReceivedByItem = new Map<string, number>();
    for (let i = 0; i < purchaseOrders.length; i++) {
      const po = purchaseOrders[i];
      if (po.isDeleted) continue;
      if (po.status !== 'Received into Main Stock' && po.status !== 'Partially Received') continue;
      const poNumUpper = (po.poNumber || '').toUpperCase();
      const expectedByItem = new Map<string, number>();
      const poItems = po.items || [];
      for (let j = 0; j < poItems.length; j++) {
        const poItem = poItems[j];
        if (!poItem.itemId) continue;
        const qty =
          Number(
            poItem.receivedQuantity !== undefined
              ? poItem.receivedQuantity
              : po.status === 'Received into Main Stock'
              ? poItem.quantity
              : 0
          ) || 0;
        if (qty > 0) addNum(expectedByItem, poItem.itemId, qty);
      }
      expectedByItem.forEach((expected, itemId) => {
        const entriesForItem = mainEntriesByItem.get(itemId);
        let loggedForThisPo = 0;
        if (entriesForItem && poNumUpper) {
          for (let k = 0; k < entriesForItem.length; k++) {
            const e = entriesForItem[k];
            if (e.referenceNo && e.referenceNo.toUpperCase().includes(poNumUpper)) {
              loggedForThisPo += Number(e.quantity || 0);
            }
          }
        }
        if (expected > loggedForThisPo) {
          addNum(hqUnloggedPoReceivedByItem, itemId, expected - loggedForThisPo);
        }
      });
    }

    // Client Free-Issue entries (HQ vs Direct-to-Site Branch)
    const hqFocReceivedByItem = new Map<string, number>();
    const hqFocClientsByItem = new Map<string, Set<string>>();
    const hqFocProjectIdsByItem = new Map<string, Set<string>>();
    const siteFocDirectByKey = new Map<string, number>();
    for (let i = 0; i < clientFreeIssues.length; i++) {
      const entry = clientFreeIssues[i];
      if (entry.isDeleted) continue;
      const rawLoc = (entry.storageLocation || '').trim();
      const locLower = rawLoc.toLowerCase();
      let directNonMainSiteId: string | null = null;
      if (rawLoc && rawLoc.toUpperCase() !== 'MAIN' && !mainWarehouseSiteIdsSet.has(rawLoc)) {
        if (nonMainSiteIdsSet.has(rawLoc)) {
          directNonMainSiteId = rawLoc;
        } else if (nonMainSiteIdByNameLower.has(locLower)) {
          directNonMainSiteId = nonMainSiteIdByNameLower.get(locLower) || null;
        }
      }

      const entryItems = entry.items || [];
      const clientTrim = entry.clientName?.trim() || '';
      for (let j = 0; j < entryItems.length; j++) {
        const row = entryItems[j];
        if (!row.itemId) continue;
        const qty = Number(row.quantity) || 0;
        if (qty <= 0) continue;
        if (directNonMainSiteId) {
          addNum(siteFocDirectByKey, `${directNonMainSiteId}::${row.itemId}`, qty);
        } else {
          addNum(hqFocReceivedByItem, row.itemId, qty);
          if (entry.projectId || entry.parentProjectId) {
            let projSet = hqFocProjectIdsByItem.get(row.itemId);
            if (!projSet) {
              projSet = new Set<string>();
              hqFocProjectIdsByItem.set(row.itemId, projSet);
            }
            if (entry.projectId) projSet.add(entry.projectId);
            if (entry.parentProjectId) projSet.add(entry.parentProjectId);
          }
          if (clientTrim) {
            let set = hqFocClientsByItem.get(row.itemId);
            if (!set) {
              set = new Set<string>();
              hqFocClientsByItem.set(row.itemId, set);
            }
            set.add(clientTrim);
          }
        }
      }
    }

    // Client FOC Balance Returned to Client (Reconciliation Handover Locked Projects):
    // Permanently deducts returned FOC balance from Main HQ & Site Branch stock so locked FOC items can NEVER be reused anywhere.
    const projectParentById = new Map<string, string>();
    const hqFocReturnedToClientByItem = new Map<string, number>();
    const siteFocReturnedToClientByKey = new Map<string, number>();
    for (let i = 0; i < projects.length; i++) {
      const proj = projects[i];
      if (proj.isDeleted) continue;
      if (proj.parentProjectId) {
        projectParentById.set(proj.id, proj.parentProjectId);
      }
      const rec = proj.focReconciliation;
      if (!rec?.isMaterialLocked || !Array.isArray(rec.returnedItems)) continue;
      for (let j = 0; j < rec.returnedItems.length; j++) {
        const ri = rec.returnedItems[j];
        if (!ri.itemId) continue;
        if (Number(ri.hqReturnedQty) > 0) {
          addNum(hqFocReturnedToClientByItem, ri.itemId, Number(ri.hqReturnedQty));
        }
        if (Array.isArray(ri.siteReturnedBreakdown)) {
          for (let k = 0; k < ri.siteReturnedBreakdown.length; k++) {
            const sb = ri.siteReturnedBreakdown[k];
            if (sb.siteId && Number(sb.qty) > 0) {
              addNum(siteFocReturnedToClientByKey, `${sb.siteId}::${ri.itemId}`, Number(sb.qty));
            }
          }
        }
      }
    }

    // Branch Returns (HQ inbound, Regional inbound from Sub-Sites, and Good outbound upstream)
    const hqGoodBranchReturnsByItem = new Map<string, number>();
    const hqExplicitFocGoodBranchReturnsByItem = new Map<string, number>();
    const siteReturnedFromSubSitesGoodByKey = new Map<string, number>();
    const siteGoodReturnedUpstreamByKey = new Map<string, number>();
    for (let i = 0; i < branchReturns.length; i++) {
      const br = branchReturns[i];
      if (br.isDeleted || !br.itemId) continue;
      const q = Number(br.quantity || 0);
      if (br.condition === 'Good / Restock') {
        if (!br.toSiteId || mainWarehouseSiteIdsSet.has(br.toSiteId)) {
          addNum(hqGoodBranchReturnsByItem, br.itemId, q);
          if (br.stockSource === 'foc' || Boolean(br.focProjectId)) {
            addNum(hqExplicitFocGoodBranchReturnsByItem, br.itemId, q);
          }
        }
        if (br.toSiteId) {
          addNum(siteReturnedFromSubSitesGoodByKey, `${br.toSiteId}::${br.itemId}`, q);
        }
      }
      if (br.condition !== 'Damaged / Scrap') {
        if (br.fromSiteId) {
          addNum(siteGoodReturnedUpstreamByKey, `${br.fromSiteId}::${br.itemId}`, q);
        }
        if (br.siteId && br.siteId !== br.fromSiteId) {
          addNum(siteGoodReturnedUpstreamByKey, `${br.siteId}::${br.itemId}`, q);
        }
      }
    }

    // Team Returns: Good / Restock vs Need to be Repaired (Site PENDING_REPAIR / NEEDS_REPAIR queue)
    const hqGoodTeamReturnsByItem = new Map<string, number>();
    const siteGoodTeamReturnsByKey = new Map<string, number>();
    const hqNeedsRepairTeamReturnsByItem = new Map<string, number>();
    const siteNeedsRepairTeamReturnsByKey = new Map<string, number>();
    for (let i = 0; i < teamReturns.length; i++) {
      const ret = teamReturns[i];
      if (!ret.itemId) continue;
      const q = Number(ret.quantity || 0);
      if (ret.condition === 'Good / Restock') {
        if (ret.siteId) {
          addNum(siteGoodTeamReturnsByKey, `${ret.siteId}::${ret.itemId}`, q);
          if (mainWarehouseSiteIdsSet.has(ret.siteId)) {
            addNum(hqGoodTeamReturnsByItem, ret.itemId, q);
          }
        }
      } else if (ret.condition === 'Need to be Repaired') {
        if (ret.siteId) {
          addNum(siteNeedsRepairTeamReturnsByKey, `${ret.siteId}::${ret.itemId}`, q);
          if (mainWarehouseSiteIdsSet.has(ret.siteId)) {
            addNum(hqNeedsRepairTeamReturnsByItem, ret.itemId, q);
          }
        }
      }
    }

    // Damaged Restorations to Main Stock
    const hqRestoredFromDamagedByItem = new Map<string, number>();
    for (let i = 0; i < damagedRestorations.length; i++) {
      const dr = damagedRestorations[i];
      if (dr.isDeleted || !dr.itemId) continue;
      addNum(hqRestoredFromDamagedByItem, dr.itemId, Number(dr.quantity || 0));
    }

    // Stock Transfer Requests (Audit C10: Keep full approvedQty deducted from sender unless Discrepancy Resolved - Returned to Stock)
    const hqExplicitFocDispatchedByItem = new Map<string, number>();
    const hqNonExplicitDispatchedByItem = new Map<string, number>();
    const siteIssuedToSubSitesByKey = new Map<string, number>();
    const siteInTransitByKey = new Map<string, number>();
    const siteNormalReceivedByKey = new Map<string, number>();
    const siteFocReqReceivedByKey = new Map<string, number>();

    for (let i = 0; i < stockRequests.length; i++) {
      const req = stockRequests[i];
      if (req.status !== 'Approved / In-Transit' && req.status !== 'Accepted') continue;
      const isHqSourced = !req.sourceSiteId || mainWarehouseSiteIdsSet.has(req.sourceSiteId);
      const isFocReq = req.requestCategory === 'foc' || Boolean(req.focProjectId);
      const isReturnedToStock = req.status === 'Accepted' && req.discrepancyStatus === 'Resolved - Returned to Stock';
      const reqItems = req.items || [];

      for (let j = 0; j < reqItems.length; j++) {
        const row: RequestItemRow = reqItems[j];
        if (!row.itemId || row.willNotIssue) continue;

        const dispatchedQty = Math.max(0, Number(row.approvedQty ?? row.requestedQty) || 0);
        const senderQty = isReturnedToStock
          ? Math.max(0, Number(row.receivedQty ?? dispatchedQty) || 0)
          : dispatchedQty;

        if (senderQty > 0) {
          if (isHqSourced) {
            if (isFocReq) {
              addNum(hqExplicitFocDispatchedByItem, row.itemId, senderQty);
            } else {
              addNum(hqNonExplicitDispatchedByItem, row.itemId, senderQty);
            }
          } else if (req.sourceSiteId) {
            addNum(siteIssuedToSubSitesByKey, `${req.sourceSiteId}::${row.itemId}`, senderQty);
          }
        }

        const recvQty = Math.max(
          0,
          Number(
            req.status === 'Accepted'
              ? row.receivedQty ?? row.approvedQty ?? row.requestedQty
              : row.approvedQty ?? row.requestedQty
          ) || 0
        );
        if (recvQty > 0 && req.siteId) {
          const destKey = `${req.siteId}::${row.itemId}`;
          if (req.status === 'Approved / In-Transit') {
            addNum(siteInTransitByKey, destKey, recvQty);
          } else if (isFocReq) {
            addNum(siteFocReqReceivedByKey, destKey, recvQty);
          } else {
            addNum(siteNormalReceivedByKey, destKey, recvQty);
          }
        }
      }
    }

    // Team Issues (HQ Main Teams and Site Teams)
    const hqDispatchedToMainTeamsByItem = new Map<string, number>();
    const siteTeamIssuedByKey = new Map<string, number>();
    const siteTeamItemIssuedByTriple = new Map<string, number>();
    for (let i = 0; i < teamIssues.length; i++) {
      const iss = teamIssues[i];
      const isMainSite = Boolean(iss.siteId && mainWarehouseSiteIdsSet.has(iss.siteId));
      const issItems = iss.items || [];
      for (let j = 0; j < issItems.length; j++) {
        const row = issItems[j];
        if (!row.itemId) continue;
        const q = Number(row.quantity || 0);
        if (iss.siteId) {
          addNum(siteTeamIssuedByKey, `${iss.siteId}::${row.itemId}`, q);
          addNum(siteTeamItemIssuedByTriple, `${iss.siteId}::${iss.teamId || '__none__'}::${row.itemId}`, q);
        }
        if (isMainSite) {
          addNum(hqDispatchedToMainTeamsByItem, row.itemId, q);
        }
      }
    }

    // Project Usages (Site-level Used + Wastage, HQ FOC direct consumption, and per-team unbacked usage)
    const siteProjectUsedByKey = new Map<string, number>();
    const hqFocDirectUsedByItem = new Map<string, number>();
    const siteTeamItemUsedByTriple = new Map<string, { siteId: string; itemId: string; used: number }>();
    for (let i = 0; i < projectUsages.length; i++) {
      const pu = projectUsages[i];
      if (pu.isDeleted || !pu.siteId) continue;
      const isMainSite = mainWarehouseSiteIdsSet.has(pu.siteId);
      const puParentId = pu.parentProjectId || (pu.projectId ? projectParentById.get(pu.projectId) : undefined);
      const puItems = pu.items || [];
      for (let j = 0; j < puItems.length; j++) {
        const row = puItems[j];
        if (!row.itemId) continue;
        const q = Number(row.quantity || 0) + Number(row.wastageQuantity || 0);
        if (q <= 0) continue;
        addNum(siteProjectUsedByKey, `${pu.siteId}::${row.itemId}`, q);
        const tripleKey = `${pu.siteId}::${pu.teamId || '__none__'}::${row.itemId}`;
        const existingTriple = siteTeamItemUsedByTriple.get(tripleKey);
        if (existingTriple) {
          existingTriple.used += q;
        } else {
          siteTeamItemUsedByTriple.set(tripleKey, { siteId: pu.siteId, itemId: row.itemId, used: q });
        }
        if (isMainSite) {
          const focProjSet = hqFocProjectIdsByItem.get(row.itemId);
          if (
            focProjSet &&
            ((pu.projectId && focProjSet.has(pu.projectId)) ||
              (puParentId && focProjSet.has(puParentId)))
          ) {
            addNum(hqFocDirectUsedByItem, row.itemId, q);
          }
        }
      }
    }

    // Compute per-team project usage that exceeds that team's logged Team Issue Notes at the same site
    // so multi-team branches never lose unbacked usage inside Math.max(totalIssued, totalUsed).
    const siteUnbackedProjectUsedByKey = new Map<string, number>();
    const hqUnbackedProjectUsedByItem = new Map<string, number>();
    siteTeamItemUsedByTriple.forEach((entry, tripleKey) => {
      const issuedToTeam = siteTeamItemIssuedByTriple.get(tripleKey) || 0;
      const excess = Math.max(0, entry.used - issuedToTeam);
      if (excess > 0) {
        addNum(siteUnbackedProjectUsedByKey, `${entry.siteId}::${entry.itemId}`, excess);
        if (mainWarehouseSiteIdsSet.has(entry.siteId)) {
          addNum(hqUnbackedProjectUsedByItem, entry.itemId, excess);
        }
      }
    });

    // Supplier Returns (RTV)
    const hqReturnedToSuppliersByItem = new Map<string, number>();
    const siteReturnedToSuppliersByKey = new Map<string, number>();
    for (let i = 0; i < supplierReturns.length; i++) {
      const sr = supplierReturns[i];
      if (sr.isDeleted || sr.status === 'Draft' || sr.status === 'Cancelled') continue;
      const isHqRtv =
        sr.locationType === 'Main Stock' ||
        (sr.locationType === 'Site Stock' && Boolean(sr.siteId && mainWarehouseSiteIdsSet.has(sr.siteId)));
      const isSiteRtv =
        sr.locationType === 'Site Stock' && Boolean(sr.siteId) && sr.status !== 'Replacement Stock Received';
      if (!isHqRtv && !isSiteRtv) continue;
      const srItems = sr.items || [];
      for (let j = 0; j < srItems.length; j++) {
        const row = srItems[j];
        if (!row.itemId) continue;
        const q = Number(row.quantity || 0);
        if (isHqRtv) addNum(hqReturnedToSuppliersByItem, row.itemId, q);
        if (isSiteRtv && sr.siteId) addNum(siteReturnedToSuppliersByKey, `${sr.siteId}::${row.itemId}`, q);
      }
    }

    // Asset Service / Repair Stock Segregation (Supports Active-origin AND Needs-Repair-origin dispatches)
    const hqInServiceOutByItem = new Map<string, number>();
    const hqInServiceOutFromActiveByItem = new Map<string, number>();
    const hqNeedsRepairDispatchedByItem = new Map<string, number>();
    const hqNeedsRepairRestoredInByItem = new Map<string, number>();
    const hqServiceTransferredOutByItem = new Map<string, number>();
    const hqServiceTransferredInByItem = new Map<string, number>();
    const siteInServiceOutByKey = new Map<string, number>();
    const siteInServiceOutFromActiveByKey = new Map<string, number>();
    const siteNeedsRepairDispatchedByKey = new Map<string, number>();
    const siteNeedsRepairRestoredInByKey = new Map<string, number>();
    const siteServiceTransferredOutByKey = new Map<string, number>();
    const siteServiceTransferredInByKey = new Map<string, number>();

    for (let i = 0; i < serviceRepairs.length; i++) {
      const sr = serviceRepairs[i];
      if (sr.isDeleted || !sr.itemId) continue;
      const q = Number(sr.quantity || 1);
      const isCurrentlyOut =
        sr.status === 'Sent to Service / Repair' ||
        sr.status === 'Repair Done & Ready to Release Back';

      if (sr.fromNeedsRepair && (isCurrentlyOut || sr.status === 'Completed / Returned')) {
        if (sr.originLocationType === 'HQ') {
          addNum(hqNeedsRepairDispatchedByItem, sr.itemId, q);
        }
        if (sr.originLocationId) {
          addNum(siteNeedsRepairDispatchedByKey, `${sr.originLocationId}::${sr.itemId}`, q);
        }
      }

      if (isCurrentlyOut) {
        if (sr.originLocationType === 'HQ') {
          addNum(hqInServiceOutByItem, sr.itemId, q);
          if (!sr.fromNeedsRepair) {
            addNum(hqInServiceOutFromActiveByItem, sr.itemId, q);
          }
        }
        if (sr.originLocationId) {
          addNum(siteInServiceOutByKey, `${sr.originLocationId}::${sr.itemId}`, q);
          if (!sr.fromNeedsRepair) {
            addNum(siteInServiceOutFromActiveByKey, `${sr.originLocationId}::${sr.itemId}`, q);
          }
        }
      } else if (sr.status === 'Completed / Returned') {
        if (sr.fromNeedsRepair) {
          // Restored from NEEDS_REPAIR (never in availableBalance before repair) -> add +q to received Site Stock ONLY
          const destType = sr.receivedLocationType || sr.originLocationType;
          const destId = sr.receivedLocationId || sr.originLocationId;
          if (destType === 'HQ' || destId === 'MAIN') {
            addNum(hqNeedsRepairRestoredInByItem, sr.itemId, q);
          }
          if (destId && destId !== 'MAIN') {
            addNum(siteNeedsRepairRestoredInByKey, `${destId}::${sr.itemId}`, q);
          }
        } else {
          if (sr.originLocationType === 'HQ' && sr.receivedLocationType && sr.receivedLocationType !== 'HQ') {
            addNum(hqServiceTransferredOutByItem, sr.itemId, q);
          }
          if (sr.originLocationType !== 'HQ' && sr.receivedLocationType === 'HQ') {
            addNum(hqServiceTransferredInByItem, sr.itemId, q);
          }
          if (sr.originLocationId && sr.receivedLocationId && sr.receivedLocationId !== sr.originLocationId) {
            addNum(siteServiceTransferredOutByKey, `${sr.originLocationId}::${sr.itemId}`, q);
            addNum(siteServiceTransferredInByKey, `${sr.receivedLocationId}::${sr.itemId}`, q);
          }
        }
      }
    }

    // Serialized Units pre-index by location::itemId
    const serializedUnitsByLocationItem = new Map<string, SerializedUnit[]>();
    for (let i = 0; i < serializedUnits.length; i++) {
      const u = serializedUnits[i];
      if (u.isDeleted || !u.itemId || !u.currentLocationId) continue;
      const k = `${u.currentLocationId}::${u.itemId}`;
      let list = serializedUnitsByLocationItem.get(k);
      if (!list) {
        list = [];
        serializedUnitsByLocationItem.set(k, list);
      }
      list.push(u);
    }

    return {
      itemsById,
      sitesById,
      hqLoggedCompanyReceivedByItem,
      hqUnloggedPoReceivedByItem,
      hqFocReceivedByItem,
      hqFocClientsByItem,
      hqFocReturnedToClientByItem,
      siteFocDirectByKey,
      siteFocReturnedToClientByKey,
      hqGoodBranchReturnsByItem,
      hqExplicitFocGoodBranchReturnsByItem,
      siteReturnedFromSubSitesGoodByKey,
      siteGoodReturnedUpstreamByKey,
      hqGoodTeamReturnsByItem,
      siteGoodTeamReturnsByKey,
      hqNeedsRepairTeamReturnsByItem,
      siteNeedsRepairTeamReturnsByKey,
      hqRestoredFromDamagedByItem,
      hqExplicitFocDispatchedByItem,
      hqNonExplicitDispatchedByItem,
      siteIssuedToSubSitesByKey,
      siteInTransitByKey,
      siteNormalReceivedByKey,
      siteFocReqReceivedByKey,
      hqDispatchedToMainTeamsByItem,
      siteTeamIssuedByKey,
      siteProjectUsedByKey,
      hqFocDirectUsedByItem,
      siteUnbackedProjectUsedByKey,
      hqUnbackedProjectUsedByItem,
      hqReturnedToSuppliersByItem,
      siteReturnedToSuppliersByKey,
      hqInServiceOutByItem,
      hqInServiceOutFromActiveByItem,
      hqNeedsRepairDispatchedByItem,
      hqNeedsRepairRestoredInByItem,
      hqServiceTransferredOutByItem,
      hqServiceTransferredInByItem,
      siteInServiceOutByKey,
      siteInServiceOutFromActiveByKey,
      siteNeedsRepairDispatchedByKey,
      siteNeedsRepairRestoredInByKey,
      siteServiceTransferredOutByKey,
      siteServiceTransferredInByKey,
      serializedUnitsByLocationItem,
    };
  }, [
    items,
    sites,
    projects,
    mainWarehouseSiteIdsSet,
    mainStockEntries,
    purchaseOrders,
    clientFreeIssues,
    branchReturns,
    teamReturns,
    damagedRestorations,
    stockRequests,
    teamIssues,
    projectUsages,
    supplierReturns,
    serviceRepairs,
    serializedUnits,
  ]);

  const computeMainWarehouseStock = useCallback(
    (itemId: string) => {
      const item = stockLedgerIndex.itemsById.get(itemId);
      const threshold = item?.lowStockThreshold ?? config.defaultLowStockThreshold;

      const loggedCompanyReceived = stockLedgerIndex.hqLoggedCompanyReceivedByItem.get(itemId) || 0;
      const unloggedPoReceived = stockLedgerIndex.hqUnloggedPoReceivedByItem.get(itemId) || 0;
      const companyReceived = loggedCompanyReceived + unloggedPoReceived;

      const focReceived = stockLedgerIndex.hqFocReceivedByItem.get(itemId) || 0;
      const focClientsSet = stockLedgerIndex.hqFocClientsByItem.get(itemId);
      const focClientNames = focClientsSet ? Array.from(focClientsSet) : [];
      const focClientLabel = focClientNames.join(', ');

      const totalReceived = companyReceived + focReceived;

      const goodBranchReturnsToMain = stockLedgerIndex.hqGoodBranchReturnsByItem.get(itemId) || 0;
      const focGoodBranchReturnsToMain =
        companyReceived === 0 && focReceived > 0
          ? goodBranchReturnsToMain
          : stockLedgerIndex.hqExplicitFocGoodBranchReturnsByItem.get(itemId) || 0;

      const goodTeamReturnsToMain = stockLedgerIndex.hqGoodTeamReturnsByItem.get(itemId) || 0;
      const restoredFromDamaged = stockLedgerIndex.hqRestoredFromDamagedByItem.get(itemId) || 0;

      const explicitFocDispatched = stockLedgerIndex.hqExplicitFocDispatchedByItem.get(itemId) || 0;
      const nonExplicitDispatched = stockLedgerIndex.hqNonExplicitDispatchedByItem.get(itemId) || 0;
      const focDispatched =
        companyReceived === 0 && focReceived > 0
          ? explicitFocDispatched + nonExplicitDispatched
          : explicitFocDispatched;
      const companyDispatched =
        companyReceived === 0 && focReceived > 0 ? 0 : nonExplicitDispatched;

      const dispatchedToBranches = companyDispatched + focDispatched;
      const dispatchedToMainTeams = stockLedgerIndex.hqDispatchedToMainTeamsByItem.get(itemId) || 0;
      const hqUnbackedProjectUsed = stockLedgerIndex.hqUnbackedProjectUsedByItem.get(itemId) || 0;
      const dispatched = dispatchedToBranches + dispatchedToMainTeams + hqUnbackedProjectUsed;

      const returnedToSuppliers = stockLedgerIndex.hqReturnedToSuppliersByItem.get(itemId) || 0;
      const inServiceOut = stockLedgerIndex.hqInServiceOutByItem.get(itemId) || 0;
      const inServiceOutFromActive = stockLedgerIndex.hqInServiceOutFromActiveByItem.get(itemId) || 0;
      const needsRepairReturned = stockLedgerIndex.hqNeedsRepairTeamReturnsByItem.get(itemId) || 0;
      const needsRepairDispatched = stockLedgerIndex.hqNeedsRepairDispatchedByItem.get(itemId) || 0;
      const needsRepairBalance = Math.max(0, needsRepairReturned - needsRepairDispatched);
      const needsRepairRestoredIn = stockLedgerIndex.hqNeedsRepairRestoredInByItem.get(itemId) || 0;
      const serviceTransferredOut = stockLedgerIndex.hqServiceTransferredOutByItem.get(itemId) || 0;
      const serviceTransferredIn = stockLedgerIndex.hqServiceTransferredInByItem.get(itemId) || 0;

      const focReturnedToClient = stockLedgerIndex.hqFocReturnedToClientByItem.get(itemId) || 0;

      const availableBalance = Math.max(
        0,
        totalReceived +
          goodBranchReturnsToMain +
          goodTeamReturnsToMain +
          restoredFromDamaged +
          serviceTransferredIn +
          needsRepairRestoredIn -
          dispatched -
          returnedToSuppliers -
          focReturnedToClient -
          inServiceOutFromActive -
          serviceTransferredOut
      );

      // Audit H2 & BUG-06: Separate $0 Client FOC stock from Company-Owned stock accurately,
      // deducting HQ FOC project consumptions and FOC-only Main Warehouse team dispatches.
      const hqNetMainTeamOut = Math.max(0, dispatchedToMainTeams + hqUnbackedProjectUsed - goodTeamReturnsToMain);
      const hqFocDirectUsed = stockLedgerIndex.hqFocDirectUsedByItem.get(itemId) || 0;
      const hqFocConsumedByTeams =
        companyReceived === 0 && focReceived > 0
          ? Math.max(hqNetMainTeamOut, hqFocDirectUsed)
          : hqFocDirectUsed;
      const focAvailableBalance = Math.min(
        availableBalance,
        Math.max(
          0,
          focReceived +
            focGoodBranchReturnsToMain -
            focDispatched -
            focReturnedToClient -
            hqFocConsumedByTeams
        )
      );
      const companyAvailableBalance = Math.max(0, availableBalance - focAvailableBalance);

      const hasActivity =
        totalReceived > 0 ||
        goodBranchReturnsToMain > 0 ||
        goodTeamReturnsToMain > 0 ||
        restoredFromDamaged > 0 ||
        dispatched > 0 ||
        inServiceOut > 0 ||
        needsRepairBalance > 0 ||
        serviceTransferredIn > 0;
      const isLowStock = hasActivity && availableBalance <= threshold;

      return {
        totalReceived,
        companyReceived,
        focReceived,
        focClientNames,
        focClientLabel,
        dispatched,
        companyDispatched,
        focDispatched,
        returnedToSuppliers,
        inServiceOut,
        needsRepairBalance,
        availableBalance,
        focAvailableBalance,
        companyAvailableBalance,
        threshold,
        isLowStock,
        hasActivity,
      };
    },
    [stockLedgerIndex, config.defaultLowStockThreshold]
  );

  const mainWarehouseStockMap = useMemo(() => {
    const map = new Map<string, ReturnType<typeof computeMainWarehouseStock>>();
    for (let i = 0; i < items.length; i++) {
      const id = items[i].id;
      map.set(id, computeMainWarehouseStock(id));
    }
    return map;
  }, [items, computeMainWarehouseStock]);

  const getMainWarehouseStock = useCallback(
    (itemId: string) => {
      const cached = mainWarehouseStockMap.get(itemId);
      if (cached) return cached;
      return computeMainWarehouseStock(itemId);
    },
    [mainWarehouseStockMap, computeMainWarehouseStock]
  );

  const computeSiteItemStock = useCallback(
    (siteId: string, itemId: string) => {
      const targetSite = stockLedgerIndex.sitesById.get(siteId);
      const key = `${siteId}::${itemId}`;

      if (targetSite?.isMainWarehouse) {
        const mainStk = getMainWarehouseStock(itemId);
        const returnedFromMainTeams = stockLedgerIndex.siteGoodTeamReturnsByKey.get(key) || 0;
        const goodBranchReturnsToMain = stockLedgerIndex.hqGoodBranchReturnsByItem.get(itemId) || 0;
        return {
          received: mainStk.totalReceived,
          normalReceived: mainStk.companyReceived,
          focReceived: mainStk.focReceived,
          inTransit: 0,
          returned: returnedFromMainTeams + goodBranchReturnsToMain,
          returnedFromSubSitesGood: 0,
          issued: mainStk.dispatched,
          issuedToSubSites: 0,
          inServiceOut: mainStk.inServiceOut,
          needsRepairBalance: mainStk.needsRepairBalance,
          availableBalance: mainStk.availableBalance,
          threshold: mainStk.threshold,
          isLowStock: mainStk.isLowStock,
          hasActivity: mainStk.hasActivity,
        };
      }

      const item = stockLedgerIndex.itemsById.get(itemId);
      const threshold = item?.lowStockThreshold ?? config.defaultLowStockThreshold;

      const normalReceived = stockLedgerIndex.siteNormalReceivedByKey.get(key) || 0;
      const focReceived =
        (stockLedgerIndex.siteFocReqReceivedByKey.get(key) || 0) +
        (stockLedgerIndex.siteFocDirectByKey.get(key) || 0);
      const inTransit = stockLedgerIndex.siteInTransitByKey.get(key) || 0;
      const received = normalReceived + focReceived;

      const returned = stockLedgerIndex.siteGoodTeamReturnsByKey.get(key) || 0;
      const returnedFromSubSitesGood = stockLedgerIndex.siteReturnedFromSubSitesGoodByKey.get(key) || 0;

      const teamIssuedAtSite = stockLedgerIndex.siteTeamIssuedByKey.get(key) || 0;
      const unbackedProjectUsedAtSite = stockLedgerIndex.siteUnbackedProjectUsedByKey.get(key) || 0;
      const issued = teamIssuedAtSite + unbackedProjectUsedAtSite;

      const issuedToSubSites = stockLedgerIndex.siteIssuedToSubSitesByKey.get(key) || 0;

      const siteDamagedTotals = getSiteDamagedStock(siteId, itemId);
      const goodReturnedToMain = stockLedgerIndex.siteGoodReturnedUpstreamByKey.get(key) || 0;
      const returnedToMain = goodReturnedToMain + siteDamagedTotals.damagedReturnedFromGoodYard;

      const returnedToSuppliersFromSite = stockLedgerIndex.siteReturnedToSuppliersByKey.get(key) || 0;
      const inServiceOut = stockLedgerIndex.siteInServiceOutByKey.get(key) || 0;
      const inServiceOutFromActive = stockLedgerIndex.siteInServiceOutFromActiveByKey.get(key) || 0;
      const needsRepairReturned = stockLedgerIndex.siteNeedsRepairTeamReturnsByKey.get(key) || 0;
      const needsRepairDispatched = stockLedgerIndex.siteNeedsRepairDispatchedByKey.get(key) || 0;
      const needsRepairBalance = Math.max(0, needsRepairReturned - needsRepairDispatched);
      const needsRepairRestoredIn = stockLedgerIndex.siteNeedsRepairRestoredInByKey.get(key) || 0;
      const serviceTransferredOut = stockLedgerIndex.siteServiceTransferredOutByKey.get(key) || 0;
      const serviceTransferredIn = stockLedgerIndex.siteServiceTransferredInByKey.get(key) || 0;

      const siteFocReturnedToClient = stockLedgerIndex.siteFocReturnedToClientByKey.get(key) || 0;

      const availableBalance = Math.max(
        0,
        received +
          returned +
          returnedFromSubSitesGood +
          serviceTransferredIn +
          needsRepairRestoredIn -
          issued -
          issuedToSubSites -
          returnedToMain -
          returnedToSuppliersFromSite -
          siteFocReturnedToClient -
          inServiceOutFromActive -
          serviceTransferredOut
      );
      const hasActivity =
        received > 0 ||
        inTransit > 0 ||
        returned > 0 ||
        returnedFromSubSitesGood > 0 ||
        issued > 0 ||
        issuedToSubSites > 0 ||
        returnedToMain > 0 ||
        inServiceOut > 0 ||
        needsRepairBalance > 0 ||
        serviceTransferredIn > 0;
      const isLowStock =
        (received > 0 || returned > 0 || returnedFromSubSitesGood > 0 || issued > 0 || inServiceOut > 0) &&
        availableBalance <= threshold;

      return {
        received,
        normalReceived,
        focReceived,
        inTransit,
        returned,
        returnedFromSubSitesGood,
        issued,
        issuedToSubSites,
        inServiceOut,
        needsRepairBalance,
        availableBalance,
        threshold,
        isLowStock,
        hasActivity,
      };
    },
    [stockLedgerIndex, config.defaultLowStockThreshold, getMainWarehouseStock, getSiteDamagedStock]
  );

  const siteItemStockMap = useMemo(() => {
    const map = new Map<string, ReturnType<typeof computeSiteItemStock>>();
    for (let i = 0; i < activeSites.length; i++) {
      const sId = activeSites[i].id;
      for (let j = 0; j < activeItems.length; j++) {
        const iId = activeItems[j].id;
        map.set(`${sId}::${iId}`, computeSiteItemStock(sId, iId));
      }
    }
    return map;
  }, [activeSites, activeItems, computeSiteItemStock]);

  const getSiteItemStock = useCallback(
    (siteId: string, itemId: string) => {
      const key = `${siteId}::${itemId}`;
      const cached = siteItemStockMap.get(key);
      if (cached) return cached;
      return computeSiteItemStock(siteId, itemId);
    },
    [siteItemStockMap, computeSiteItemStock]
  );

  // Reactive Pending to Repair Queue (Team-returned items marked "Need to be Repaired" awaiting dispatch to H/O or Region)
  const pendingRepairQueue = useMemo<PendingRepairQueueEntry[]>(() => {
    const entries: PendingRepairQueueEntry[] = [];
    const mainWarehouseSiteIdsSet = new Set(
      sites.filter((s) => s.isMainWarehouse && !s.isDeleted).map((s) => s.id)
    );
    const mainSite = activeSites.find((s) => s.isMainWarehouse) || sites.find((s) => s.isMainWarehouse);
    const itemsById = new Map(activeItems.map((i) => [i.id, i]));
    const sitesById = new Map(sites.map((s) => [s.id, s]));
    const teamsById = new Map(teams.map((t) => [t.id, t]));

    const needsRepairReturnsNewest = (teamReturns || [])
      .filter((r) => r.condition === 'Need to be Repaired' && Boolean(r.itemId))
      .slice()
      .sort((a, b) => new Date(b.returnDate || 0).getTime() - new Date(a.returnDate || 0).getTime());

    // 1. Serialized units sitting at a Site / HQ in 'Needs Repair' status (Team custody already released)
    for (let i = 0; i < activeSerializedUnits.length; i++) {
      const u = activeSerializedUnits[i];
      if (u.status !== 'Needs Repair') continue;
      if (u.currentLocationType === 'Team' || u.assignedTeamId || u.inTransitRequestId) continue;

      const item = itemsById.get(u.itemId);
      if (!item) continue;

      const isHq =
        u.currentLocationType === 'HQ' ||
        u.currentLocationId === 'MAIN' ||
        mainWarehouseSiteIdsSet.has(u.currentLocationId);
      const locSite = isHq ? mainSite : sitesById.get(u.currentLocationId);
      const originLocationType: ServiceRepairLocationType = isHq
        ? 'HQ'
        : locSite && isSubSite(locSite)
        ? 'Sub-Site'
        : 'Region';
      const originLocationId = isHq ? 'MAIN' : locSite?.id || u.currentLocationId;
      const siteId = isHq ? mainSite?.id || 'MAIN' : originLocationId;
      const siteName = isHq
        ? mainSite?.name || 'Main Central Warehouse'
        : locSite?.name || u.currentLocationName || 'Site Branch';
      const parentRegion =
        originLocationType === 'Sub-Site' && locSite ? getParentSite(locSite, sites) : undefined;
      const parentRegionId = parentRegion?.id || locSite?.parentSiteId;
      const parentRegionName = parentRegion?.name || locSite?.parentSiteName;

      const snUpper = u.serialNumber.trim().toUpperCase();
      const matchedReturn =
        needsRepairReturnsNewest.find(
          (r) =>
            r.itemId === u.itemId &&
            Array.isArray(r.serialNumbers) &&
            r.serialNumbers.some((s) => (s || '').trim().toUpperCase() === snUpper)
        ) ||
        needsRepairReturnsNewest.find(
          (r) =>
            r.itemId === u.itemId &&
            (isHq ? mainWarehouseSiteIdsSet.has(r.siteId) : r.siteId === originLocationId)
        );

      const retTeam = matchedReturn ? teamsById.get(matchedReturn.teamId) : undefined;

      entries.push({
        id: `pr-sn-${u.id}`,
        itemId: item.id,
        itemCode: item.itemCode,
        itemName: item.itemName,
        category: item.category,
        unit: item.unit,
        isSerialized: true,
        quantity: 1,
        serialNumber: u.serialNumber,
        originLocationType,
        originLocationId,
        siteId,
        siteName,
        parentRegionId,
        parentRegionName,
        returningTeamId: matchedReturn?.teamId,
        returningTeamName: retTeam?.teamName || 'Field Team',
        returnDate: matchedReturn?.returnDate || u.updatedAt || u.receivedDate || new Date().toISOString(),
        returnVoucherNumber: matchedReturn?.returnVoucherNumber,
        returnedBy: matchedReturn?.returnedBy,
        repairNotes:
          matchedReturn?.reason?.trim() || 'Returned by Field Team — Need to be Repaired',
      });
    }

    // 2. Non-serialized (bulk) items with remaining unassigned Needs Repair balance at Site / HQ
    const preReleaseFromNeedsRepairByKey = new Map<string, number>();
    for (let i = 0; i < activeServiceRepairs.length; i++) {
      const sr = activeServiceRepairs[i];
      if (!sr.fromNeedsRepair) continue;
      if (
        sr.status !== 'Pending Regional Approval' &&
        sr.status !== 'Approved - Ready to Release'
      ) {
        continue;
      }
      const locKey =
        sr.originLocationType === 'HQ' || sr.originLocationId === 'MAIN'
          ? 'MAIN'
          : sr.originLocationId;
      const k = `${locKey}::${sr.itemId}`;
      preReleaseFromNeedsRepairByKey.set(
        k,
        (preReleaseFromNeedsRepairByKey.get(k) || 0) + Number(sr.quantity || 1)
      );
    }

    const locationsToCheck: Array<{
      isHq: boolean;
      originLocationType: ServiceRepairLocationType;
      originLocationId: string;
      siteId: string;
      siteName: string;
      parentRegionId?: string;
      parentRegionName?: string;
    }> = [];

    if (mainSite || mainWarehouseSiteIdsSet.size > 0) {
      locationsToCheck.push({
        isHq: true,
        originLocationType: 'HQ',
        originLocationId: 'MAIN',
        siteId: mainSite?.id || 'MAIN',
        siteName: mainSite?.name || 'Main Central Warehouse',
      });
    }

    activeSites
      .filter((s) => !s.isMainWarehouse)
      .forEach((s) => {
        const sub = isSubSite(s);
        const parent = sub ? getParentSite(s, sites) : undefined;
        locationsToCheck.push({
          isHq: false,
          originLocationType: sub ? 'Sub-Site' : 'Region',
          originLocationId: s.id,
          siteId: s.id,
          siteName: s.name,
          parentRegionId: parent?.id || s.parentSiteId,
          parentRegionName: parent?.name || s.parentSiteName,
        });
      });

    for (let lIdx = 0; lIdx < locationsToCheck.length; lIdx++) {
      const loc = locationsToCheck[lIdx];
      for (let iIdx = 0; iIdx < activeItems.length; iIdx++) {
        const item = activeItems[iIdx];
        if (isSerializedAssetItem(item)) continue;

        const rawNeedsRepair = loc.isHq
          ? getMainWarehouseStock(item.id).needsRepairBalance || 0
          : getSiteItemStock(loc.siteId, item.id).needsRepairBalance || 0;
        if (rawNeedsRepair <= 0) continue;

        const preReleaseQty =
          preReleaseFromNeedsRepairByKey.get(`${loc.originLocationId}::${item.id}`) || 0;
        let remainingQty = Math.max(0, rawNeedsRepair - preReleaseQty);
        if (remainingQty <= 0) continue;

        const matchingReturns = needsRepairReturnsNewest.filter(
          (r) =>
            r.itemId === item.id &&
            (loc.isHq ? mainWarehouseSiteIdsSet.has(r.siteId) : r.siteId === loc.siteId)
        );

        for (let rIdx = 0; rIdx < matchingReturns.length && remainingQty > 0; rIdx++) {
          const ret = matchingReturns[rIdx];
          const allocQty = Math.min(remainingQty, Number(ret.quantity || 0));
          if (allocQty <= 0) continue;
          const retTeam = teamsById.get(ret.teamId);
          entries.push({
            id: `pr-bulk-${loc.originLocationId}-${item.id}-${ret.id}`,
            itemId: item.id,
            itemCode: item.itemCode,
            itemName: item.itemName,
            category: item.category,
            unit: item.unit,
            isSerialized: false,
            quantity: allocQty,
            originLocationType: loc.originLocationType,
            originLocationId: loc.originLocationId,
            siteId: loc.siteId,
            siteName: loc.siteName,
            parentRegionId: loc.parentRegionId,
            parentRegionName: loc.parentRegionName,
            returningTeamId: ret.teamId,
            returningTeamName: retTeam?.teamName || 'Field Team',
            returnDate: ret.returnDate,
            returnVoucherNumber: ret.returnVoucherNumber,
            returnedBy: ret.returnedBy,
            repairNotes: ret.reason?.trim() || 'Returned by Field Team — Need to be Repaired',
          });
          remainingQty -= allocQty;
        }

        if (remainingQty > 0) {
          entries.push({
            id: `pr-bulk-${loc.originLocationId}-${item.id}-fallback`,
            itemId: item.id,
            itemCode: item.itemCode,
            itemName: item.itemName,
            category: item.category,
            unit: item.unit,
            isSerialized: false,
            quantity: remainingQty,
            originLocationType: loc.originLocationType,
            originLocationId: loc.originLocationId,
            siteId: loc.siteId,
            siteName: loc.siteName,
            parentRegionId: loc.parentRegionId,
            parentRegionName: loc.parentRegionName,
            returningTeamName: 'Field Team',
            returnDate: new Date().toISOString(),
            repairNotes: 'Pending Repair dispatch at Site',
          });
        }
      }
    }

    return entries.sort(
      (a, b) => new Date(b.returnDate || 0).getTime() - new Date(a.returnDate || 0).getTime()
    );
  }, [
    sites,
    activeSites,
    activeItems,
    teams,
    teamReturns,
    activeSerializedUnits,
    activeServiceRepairs,
    getMainWarehouseStock,
    getSiteItemStock,
  ]);

  const canUserViewPendingRepairEntry = useCallback(
    (entry: PendingRepairQueueEntry): boolean => {
      if (!currentUser) return false;
      if (
        isCentralOrAllSiteAdmin(currentUser.role) ||
        currentUser.username === 'admin' ||
        isUserAllSites(currentUser)
      ) {
        return true;
      }
      if (entry.originLocationType === 'HQ' || entry.originLocationId === 'MAIN') {
        const assignedIds = getUserAssignedSiteIds(currentUser, sites);
        return assignedIds.some((id) =>
          sites.some((s) => s.id === id && s.isMainWarehouse && !s.isDeleted)
        );
      }
      if (entry.siteId && userHasSiteAccess(currentUser, entry.siteId, sites)) {
        return true;
      }
      if (entry.parentRegionId && userHasSiteAccess(currentUser, entry.parentRegionId, sites)) {
        return true;
      }
      return false;
    },
    [currentUser, sites]
  );

  const visiblePendingRepairQueue = useMemo(
    () => pendingRepairQueue.filter((entry) => canUserViewPendingRepairEntry(entry)),
    [pendingRepairQueue, canUserViewPendingRepairEntry]
  );

  const getSitePendingRepairQueue = useCallback(
    (siteId: string): PendingRepairQueueEntry[] => {
      if (!siteId) return [];
      const targetSite = sites.find((s) => s.id === siteId && !s.isDeleted);
      const isMain = siteId === 'MAIN' || Boolean(targetSite?.isMainWarehouse);
      if (isMain) {
        return pendingRepairQueue.filter(
          (e) => e.originLocationType === 'HQ' || e.originLocationId === 'MAIN'
        );
      }
      return pendingRepairQueue.filter(
        (e) => e.originLocationId === siteId || e.siteId === siteId
      );
    },
    [pendingRepairQueue, sites]
  );

  const getSitePendingRepairQty = useCallback(
    (siteId: string, itemId: string): number => {
      return getSitePendingRepairQueue(siteId)
        .filter((e) => e.itemId === itemId)
        .reduce((sum, e) => sum + Number(e.quantity || 0), 0);
    },
    [getSitePendingRepairQueue]
  );

  const teamInHandStockCache = useMemo(
    () => new Map<string, TeamInHandSummary>(),
    [teams, sites, teamIssues, teamReturns, projectUsages, items]
  );

  // Single source of truth for real-time available stock at a request's supplying location
  const getRequestSourceAvailableStock = useCallback(
    (req: StockTransferRequest, itemId: string): number => {
      const sourceSite = req.sourceSiteId ? sites.find((s) => s.id === req.sourceSiteId) : undefined;
      if (req.sourceSiteId && sourceSite && !sourceSite.isMainWarehouse) {
        return Math.max(0, getSiteItemStock(req.sourceSiteId, itemId).availableBalance);
      }
      if (req.requestCategory === 'foc' && req.focProjectId) {
        const focAvail = Math.max(0, getClientFreeStockBalance(req.focProjectId, itemId).centralWarehouseAvailable);
        const mainAvail = Math.max(0, getMainWarehouseStock(itemId).availableBalance);
        return Math.min(focAvail, mainAvail);
      }
      return Math.max(0, getMainWarehouseStock(itemId).availableBalance);
    },
    [sites, getSiteItemStock, getClientFreeStockBalance, getMainWarehouseStock]
  );

  // Soft-Allocation / Pending Reservation Engine:
  // Computes physical available stock, quantities currently held by Pending Approval requisitions, and net unreserved free stock
  // without altering physical warehouse balances until an Admin actually approves/dispatches the request.
  const getPendingReservedStock = useCallback(
    (
      itemId: string,
      options?: {
        sourceSiteId?: string;
        focProjectId?: string;
        requestCategory?: 'normal' | 'foc';
        excludeRequestId?: string;
      }
    ) => {
      const excludeId = options?.excludeRequestId;
      const sourceSiteId = options?.sourceSiteId;
      const sourceSite = sourceSiteId ? sites.find((s) => s.id === sourceSiteId) : undefined;
      const isRegionalSource = Boolean(sourceSiteId && sourceSite && !sourceSite.isMainWarehouse);

      const sumReqItemQty = (req: StockTransferRequest) =>
        (req.items || [])
          .filter((r) => r.itemId === itemId && !r.willNotIssue)
          .reduce((s, r) => s + Math.max(0, Number(r.requestedQty || 0)), 0);

      // Case 1: Regional Branch supplying child Sub-Sites
      if (isRegionalSource && sourceSiteId) {
        const physicalAvailable = Math.max(0, getSiteItemStock(sourceSiteId, itemId).availableBalance);
        let pendingReserved = 0;
        let pendingRequestCount = 0;
        stockRequests.forEach((req) => {
          if (req.status !== 'Pending Approval' || req.id === excludeId) return;
          if (req.sourceSiteId !== sourceSiteId) return;
          const q = sumReqItemQty(req);
          if (q > 0) {
            pendingReserved += q;
            pendingRequestCount += 1;
          }
        });
        const freeAvailable = Math.max(0, physicalAvailable - pendingReserved);
        return { physicalAvailable, pendingReserved, freeAvailable, pendingRequestCount };
      }

      // Case 2: Main Central Warehouse — Client FOC Pool (scoped to project family + HQ overall stock)
      const mainPhysical = Math.max(0, getMainWarehouseStock(itemId).availableBalance);
      let allHqPendingReserved = 0;
      let allHqPendingCount = 0;
      stockRequests.forEach((req) => {
        if (req.status !== 'Pending Approval' || req.id === excludeId) return;
        const isHqSourced = !req.sourceSiteId || mainWarehouseSiteIdsSet.has(req.sourceSiteId);
        if (!isHqSourced) return;
        const q = sumReqItemQty(req);
        if (q > 0) {
          allHqPendingReserved += q;
          allHqPendingCount += 1;
        }
      });

      const focProjectId = options?.focProjectId;
      if ((options?.requestCategory === 'foc' || Boolean(focProjectId)) && focProjectId) {
        const focPhysical = Math.max(0, getClientFreeStockBalance(focProjectId, itemId).centralWarehouseAvailable);
        const physicalAvailable = Math.min(focPhysical, mainPhysical);

        const targetProj = projects.find((p) => p.id === focProjectId);
        const rootId = targetProj?.parentProjectId || focProjectId;
        const familyIds = new Set<string>([focProjectId, rootId]);
        projects.forEach((p) => {
          if (!p.isDeleted && p.parentProjectId === rootId) familyIds.add(p.id);
        });

        let focPendingReserved = 0;
        let focPendingCount = 0;
        stockRequests.forEach((req) => {
          if (req.status !== 'Pending Approval' || req.id === excludeId) return;
          const isHqSourced = !req.sourceSiteId || mainWarehouseSiteIdsSet.has(req.sourceSiteId);
          if (!isHqSourced) return;
          if (!(req.requestCategory === 'foc' || Boolean(req.focProjectId))) return;
          if (!req.focProjectId || !familyIds.has(req.focProjectId)) return;
          const q = sumReqItemQty(req);
          if (q > 0) {
            focPendingReserved += q;
            focPendingCount += 1;
          }
        });

        const freeFromFocPool = Math.max(0, focPhysical - focPendingReserved);
        const freeFromMainHq = Math.max(0, mainPhysical - allHqPendingReserved);
        const freeAvailable = Math.max(0, Math.min(freeFromFocPool, freeFromMainHq));
        const effectiveReserved = Math.max(focPendingReserved, Math.max(0, physicalAvailable - freeAvailable));
        return {
          physicalAvailable,
          pendingReserved: effectiveReserved,
          freeAvailable,
          pendingRequestCount: focPendingCount > 0 ? focPendingCount : allHqPendingCount,
        };
      }

      // Case 3: Main Central Warehouse — Normal Stock
      const freeAvailable = Math.max(0, mainPhysical - allHqPendingReserved);
      return {
        physicalAvailable: mainPhysical,
        pendingReserved: allHqPendingReserved,
        freeAvailable,
        pendingRequestCount: allHqPendingCount,
      };
    },
    [
      sites,
      projects,
      stockRequests,
      mainWarehouseSiteIdsSet,
      getSiteItemStock,
      getClientFreeStockBalance,
      getMainWarehouseStock,
    ]
  );

  const computeTeamInHandStock = (teamId: string, filterSiteId?: string): TeamInHandSummary => {
    const team = teams.find((t) => t.id === teamId) || {
      id: teamId,
      teamName: 'Unknown Team',
      teamLeaderName: '',
      assignedSiteId: '',
      contactPhone: '',
      crewSize: 0,
      createdAt: '',
    };

    const resolveSiteObj = (sId: string): Site =>
      sites.find((s) => s.id === sId) || {
        id: sId || '',
        name:
          (sId && sId === team.previousSiteId && team.previousSiteName) ||
          (sId && sId === team.pendingClearanceSiteId && team.pendingClearanceSiteName) ||
          'Unassigned Site',
        isMainWarehouse: false,
        supervisorName: '',
        location: '',
        contactNumber: '',
        createdAt: '',
      };

    const buildSingleSiteBreakdown = (
      targetSiteId: string,
      isCurrentAssignedSite: boolean
    ): TeamSiteStockBreakdown => {
      const sObj = resolveSiteObj(targetSiteId);
      const fallbackSiteId = team.previousSiteId || team.assignedSiteId;

      const issuesForSite = teamIssues.filter(
        (iss) => iss.teamId === teamId && (iss.siteId || fallbackSiteId) === targetSiteId
      );
      const returnsForSite = teamReturns.filter(
        (ret) => ret.teamId === teamId && (ret.siteId || fallbackSiteId) === targetSiteId
      );
      const usagesForSite = projectUsages.filter(
        (pu) => pu.teamId === teamId && !pu.isDeleted && (pu.siteId || fallbackSiteId) === targetSiteId
      );

      const itemMap = new Map<
        string,
        { totalIssued: number; totalReturned: number; totalUsed: number; totalWastage: number; lastDate: string }
      >();

      issuesForSite.forEach((issue) => {
        issue.items.forEach((itemRow) => {
          const existing = itemMap.get(itemRow.itemId) || {
            totalIssued: 0,
            totalReturned: 0,
            totalUsed: 0,
            totalWastage: 0,
            lastDate: issue.issueDate,
          };
          existing.totalIssued += Number(itemRow.quantity);
          if (new Date(issue.issueDate) > new Date(existing.lastDate)) {
            existing.lastDate = issue.issueDate;
          }
          itemMap.set(itemRow.itemId, existing);
        });
      });

      returnsForSite.forEach((ret) => {
        const existing = itemMap.get(ret.itemId) || {
          totalIssued: 0,
          totalReturned: 0,
          totalUsed: 0,
          totalWastage: 0,
          lastDate: ret.returnDate,
        };
        existing.totalReturned += Number(ret.quantity);
        itemMap.set(ret.itemId, existing);
      });

      usagesForSite.forEach((pu) => {
        const uDate = pu.date || pu.usageDate || '';
        pu.items.forEach((itemRow) => {
          const existing = itemMap.get(itemRow.itemId) || {
            totalIssued: 0,
            totalReturned: 0,
            totalUsed: 0,
            totalWastage: 0,
            lastDate: uDate,
          };
          existing.totalUsed += Number(itemRow.quantity || 0);
          existing.totalWastage += Number(itemRow.wastageQuantity || 0);
          if (new Date(uDate) > new Date(existing.lastDate)) {
            existing.lastDate = uDate;
          }
          itemMap.set(itemRow.itemId, existing);
        });
      });

      const balanceItems: TeamInHandBalanceItem[] = [];
      let totalIssuedSum = 0;
      let totalReturnedSum = 0;
      let totalUsedSum = 0;
      let totalWastageSum = 0;
      let totalUnitsHeld = 0;
      const isStockToReturn = !isCurrentAssignedSite;
      const stockToReturnLabel = isStockToReturn ? `Stock to Return - ${sObj.name}` : undefined;

      itemMap.forEach((val, itemId) => {
        const totalUsed = val.totalUsed || 0;
        const totalWastage = val.totalWastage || 0;
        const currentInHand = Math.max(0, val.totalIssued - val.totalReturned - totalUsed - totalWastage);
        const itemMaster = items.find((i) => i.id === itemId);
        if (val.totalIssued > 0 || val.totalReturned > 0 || totalUsed > 0 || totalWastage > 0) {
          balanceItems.push({
            itemId,
            itemCode: itemMaster?.itemCode || 'UNKNOWN',
            itemName: itemMaster?.itemName || 'Item Not Found',
            unit: itemMaster?.unit || 'units',
            totalIssued: val.totalIssued,
            totalReturned: val.totalReturned,
            totalUsedInProjects: totalUsed,
            totalWastageInProjects: totalWastage,
            currentInHand,
            lastIssuedDate: val.lastDate,
            siteId: targetSiteId,
            siteName: sObj.name,
            isStockToReturn,
            stockToReturnLabel,
          });
          totalIssuedSum += val.totalIssued;
          totalReturnedSum += val.totalReturned;
          totalUsedSum += totalUsed;
          totalWastageSum += totalWastage;
          totalUnitsHeld += currentInHand;
        }
      });

      balanceItems.sort((a, b) => b.currentInHand - a.currentInHand);

      return {
        siteId: targetSiteId,
        siteName: sObj.name,
        isCurrentAssignedSite,
        isStockToReturn,
        sectionLabel: isStockToReturn ? `Stock to Return - ${sObj.name}` : sObj.name,
        items: balanceItems,
        totalIssued: totalIssuedSum,
        totalReturned: totalReturnedSum,
        totalUsedInProjects: totalUsedSum,
        totalWastageInProjects: totalWastageSum,
        totalUnitsHeld,
        distinctItemsCount: balanceItems.filter((i) => i.currentInHand > 0).length,
      };
    };

    // Case 1: Specific site requested (`getTeamSiteInHandStock(teamId, filterSiteId)`)
    if (filterSiteId) {
      const targetSite = resolveSiteObj(filterSiteId);
      const isCurr = filterSiteId === team.assignedSiteId;
      const singleBreakdown = buildSingleSiteBreakdown(filterSiteId, isCurr);
      return {
        team,
        site: targetSite,
        items: singleBreakdown.items,
        totalUnitsHeld: singleBreakdown.totalUnitsHeld,
        distinctItemsCount: singleBreakdown.distinctItemsCount,
        previousSitesStockToReturn: isCurr ? [] : singleBreakdown.totalUnitsHeld > 0 ? [singleBreakdown] : [],
        totalUnitsToReturnFromPreviousSites: isCurr ? 0 : singleBreakdown.totalUnitsHeld,
        distinctItemsToReturnCount: isCurr ? 0 : singleBreakdown.distinctItemsCount,
        siteBreakdowns: [singleBreakdown],
      };
    }

    // Case 2: Team summary (`getTeamInHandStock(teamId)` / `allTeamsInHandStock`)
    // NEVER combine or add stock across different sites!
    // Current assigned site stock is kept under `items` / `totalUnitsHeld`,
    // and any unreturned stock from previous sites is kept strictly separate under `previousSitesStockToReturn` ("Stock to Return - [Site Name]").
    const currentSiteObj = resolveSiteObj(team.assignedSiteId);
    const currentSiteBreakdown = buildSingleSiteBreakdown(team.assignedSiteId, true);

    const otherSiteIdSet = new Set<string>();
    if (team.previousSiteId && team.previousSiteId !== team.assignedSiteId) {
      otherSiteIdSet.add(team.previousSiteId);
    }
    if (team.pendingClearanceSiteId && team.pendingClearanceSiteId !== team.assignedSiteId) {
      otherSiteIdSet.add(team.pendingClearanceSiteId);
    }
    if (Array.isArray(team.siteAssignmentHistory)) {
      team.siteAssignmentHistory.forEach((h) => {
        if (h.siteId && h.siteId !== team.assignedSiteId) {
          otherSiteIdSet.add(h.siteId);
        }
      });
    }
    teamIssues.forEach((iss) => {
      if (iss.teamId === teamId && iss.siteId && iss.siteId !== team.assignedSiteId) {
        otherSiteIdSet.add(iss.siteId);
      }
    });

    const previousSitesStockToReturn: TeamSiteStockBreakdown[] = [];
    otherSiteIdSet.forEach((otherSiteId) => {
      const breakdown = buildSingleSiteBreakdown(otherSiteId, false);
      // Only include items that still have unreturned balance > 0 in the "Stock to Return - [Site Name]" list
      const unreturnedItems = breakdown.items.filter((i) => i.currentInHand > 0);
      if (unreturnedItems.length > 0 && breakdown.totalUnitsHeld > 0) {
        previousSitesStockToReturn.push({
          ...breakdown,
          items: unreturnedItems,
        });
      }
    });

    const totalUnitsToReturnFromPreviousSites = previousSitesStockToReturn.reduce(
      (sum, g) => sum + g.totalUnitsHeld,
      0
    );
    const distinctItemsToReturnCount = previousSitesStockToReturn.reduce(
      (sum, g) => sum + g.distinctItemsCount,
      0
    );

    return {
      team,
      site: currentSiteObj,
      items: currentSiteBreakdown.items,
      totalUnitsHeld: currentSiteBreakdown.totalUnitsHeld,
      distinctItemsCount: currentSiteBreakdown.distinctItemsCount,
      previousSitesStockToReturn,
      totalUnitsToReturnFromPreviousSites,
      distinctItemsToReturnCount,
      siteBreakdowns: [currentSiteBreakdown, ...previousSitesStockToReturn],
    };
  };

  const getTeamInHandStock = useCallback(
    (teamId: string): TeamInHandSummary => {
      const cached = teamInHandStockCache.get(teamId);
      if (cached) return cached;
      const computed = computeTeamInHandStock(teamId);
      teamInHandStockCache.set(teamId, computed);
      return computed;
    },
    [teamInHandStockCache]
  );

  const getTeamSiteInHandStock = useCallback(
    (teamId: string, siteId?: string): TeamInHandSummary => {
      if (!siteId) return getTeamInHandStock(teamId);
      return computeTeamInHandStock(teamId, siteId);
    },
    [getTeamInHandStock, teamIssues, teamReturns, projectUsages, teams, sites, items]
  );

  const allTeamsInHandStock = useMemo(() => {
    return activeTeams.map((t) => getTeamInHandStock(t.id));
  }, [activeTeams, getTeamInHandStock]);

  // Audit H2: Single shared scoped Low Stock Alerts selector used by Sidebar badge, Dashboard KPI, and Alerts Table
  const lowStockAlertsList = useMemo(() => {
    const list: Array<{
      locationId: string;
      locationName: string;
      locationType: 'Main Warehouse' | 'Site Branch';
      itemId: string;
      itemCode: string;
      itemName: string;
      unit: string;
      balance: number;
      threshold: number;
    }> = [];

    const isCentralViewer =
      !currentUser ||
      isCentralOrAllSiteAdmin(currentUser.role) ||
      isUserAllSites(currentUser) ||
      currentUser.username === 'admin';

    const mainSiteObj = activeSites.find((s) => s.isMainWarehouse);
    const canSeeMainWarehouse =
      isCentralViewer ||
      Boolean(mainSiteObj && currentUser && userHasSiteAccess(currentUser, mainSiteObj.id, activeSites));

    if (canSeeMainWarehouse) {
      activeItems.forEach((item) => {
        const mainStk = getMainWarehouseStock(item.id);
        if (mainStk.isLowStock && (mainStk.totalReceived > 0 || mainStk.availableBalance > 0)) {
          list.push({
            locationId: mainSiteObj?.id || 'MAIN',
            locationName: 'Main Central Warehouse',
            locationType: 'Main Warehouse',
            itemId: item.id,
            itemCode: item.itemCode,
            itemName: item.itemName,
            unit: item.unit,
            balance: mainStk.availableBalance,
            threshold: mainStk.threshold,
          });
        }
      });
    }

    activeSites
      .filter((s) => !s.isMainWarehouse)
      .forEach((site) => {
        if (!isCentralViewer && currentUser && !userHasSiteAccess(currentUser, site.id, activeSites)) {
          return;
        }
        activeItems.forEach((item) => {
          const siteStk = getSiteItemStock(site.id, item.id);
          if (siteStk.isLowStock && (siteStk.received > 0 || siteStk.availableBalance > 0)) {
            list.push({
              locationId: site.id,
              locationName: site.name,
              locationType: 'Site Branch',
              itemId: item.id,
              itemCode: item.itemCode,
              itemName: item.itemName,
              unit: item.unit,
              balance: siteStk.availableBalance,
              threshold: siteStk.threshold,
            });
          }
        });
      });

    return list;
  }, [activeItems, activeSites, currentUser, getMainWarehouseStock, getSiteItemStock]);

  const totalLowStockAlertsCount = lowStockAlertsList.length;

  const pendingRequestsCount = useMemo(() => {
    return stockRequests.filter((r) => r.status === 'Pending Approval' || r.status === 'Approved / In-Transit').length;
  }, [stockRequests]);

  // Audit H6: Memoize StockContext.Provider value so unrelated parent renders do not cascade re-renders across the tree
  const contextValue = useMemo<StockContextType>(
    () => ({
      config,
      updateConfig,
      resetAllData,
      clearAllDemoData,
      restoreDemoData,
      currentUser,
      setCurrentUser,
      isAuthenticated,
      login,
      logout,
      verifyAdminActionPassword,
      activeSite,
      sites,
      activeSites,
      users,
      activeUsers,
      items,
      activeItems,
      teams,
      activeTeams,
      projects,
      activeProjects,
      projectTypes,
      activeProjectTypes,
      mainStockEntries,
      stockRequests,
      teamIssues,
      teamReturns,
      projectUsages,
      branchReturns,
      backups,
      auditLogs,
      addSite,
      addUser,
      addItem,
      addTeam,
      addProject,
      bulkImportItems,
      findItemByBarcode,
      autoGenerateMissingBarcodes,
      bulkImportProjects,
      updateSite,
      updateUser,
      updateItem,
      updateTeam,
      transferTeamToSite,
      returnTeamToInitialSite,
      promoteTeamAssignmentToPermanent,
      getTeamSiteInHandStock,
      updateProject,
      softDeleteItem,
      softDeleteSite,
      softDeleteUser,
      softDeleteTeam,
      softDeleteProject,
      bulkSoftDeleteItems,
      bulkSoftDeleteSites,
      bulkSoftDeleteUsers,
      bulkSoftDeleteTeams,
      recycleBinItems,
      recycleBinCount,
      restoreItem,
      restoreSite,
      restoreUser,
      restoreTeam,
      restoreProject,
      bulkRestore,
      permanentlyDeleteItem,
      permanentlyDeleteSite,
      permanentlyDeleteUser,
      permanentlyDeleteTeam,
      permanentlyDeleteProject,
      bulkPermanentlyDelete,
      emptyRecycleBin,
      addMainStockEntry,
      createStockRequest,
      issueStockToSubSite,
      approveStockRequest,
      getRequestSourceAvailableStock,
      getPendingReservedStock,
      rejectStockRequest,
      removeStockRequestItem,
      acceptStockRequest,
      resolveTransferDiscrepancy,
      issueStockToTeam,
      returnStockFromTeam,
      returnMultipleStockFromTeam,
      addProjectType,
      updateProjectType,
      deleteProjectType,
      saveProjectTypeTemplate,
      logProjectMaterialUsage,
      updateProjectUsage,
      crossProjectRequests,
      createCrossProjectOverrideRequest,
      acceptCrossProjectOverrideRequest,
      rejectCrossProjectOverrideRequest,
      clientFreeIssues,
      addClientFreeIssue,
      updateClientFreeIssue,
      getClientFreeStockBalance,
      getProjectFreeStockList,
      getProjectFocReconciliationState,
      pendingFocReconciliationTasks,
      getProjectFocClosurePreview,
      submitProjectFocReconciliationAndReturnBalance,
      completeProjectReconciliationStage,
      resolveProjectFocExcess,
      returnStockFromBranchToMain,
      returnMultipleStockFromBranchToMain,
      damagedRestorations,
      restoreDamagedStockToMain,
      getDamagedStock,
      serviceRepairs,
      activeServiceRepairs,
      serializedUnits,
      activeSerializedUnits,
      serializedAssets: serializedUnits,
      activeSerializedAssets: activeSerializedUnits,
      isSerialNumberDuplicate,
      generateNextAutoSerials,
      getSerializedUnitsForItem,
      getSerializedUnitsAtLocation,
      registerSerializedUnit,
      canUserViewServiceRepair,
      canUserSendLocationToService,
      canUserApproveServiceRepair,
      canUserReleaseServiceRepair,
      canUserMarkRepairDone,
      canUserReceiveServiceRepair,
      pendingRepairQueue,
      visiblePendingRepairQueue,
      canUserViewPendingRepairEntry,
      getSitePendingRepairQueue,
      getSitePendingRepairQty,
      createServiceRepairRequest,
      approveSubSiteServiceRepair,
      releaseServiceRepairItem,
      markServiceRepairDoneReady,
      completeServiceRepairReturn,
      refreshBackupsFromCloud,
      refreshAuditLogsFromCloud,
      saveBackupToCloud,
      restoreBackup,
      deleteBackup,
      flushSystemWithBackup,
      getMainWarehouseStock,
      getSiteItemStock,
      getSiteStockLockStatus,
      getSiteDeletionLockStatus,
      getItemFlowLockStatus,
      getSiteDamagedStock,
      getTeamInHandStock,
      allTeamsInHandStock,
      lowStockAlertsList,
      totalLowStockAlertsCount,
      pendingRequestsCount,
      addAuditLog,
      clearAllItems,
      clearAllSites,
      clearAllTeams,
      clearAllUsers,
      letterheadTemplates,
      activeTemplateId,
      activeTemplate,
      digitalSignatures,
      setActiveTemplateId,
      updateLetterheadTemplate,
      addLetterheadTemplate,
      deleteLetterheadTemplate,
      updateDigitalSignatures,
      addDigitalSignature,
      deleteDigitalSignature,
      sectionFormats,
      updateSectionFormat,
      resetSectionFormat,
      getEffectiveSectionFormat,
      suppliers,
      activeSuppliers,
      addSupplier,
      updateSupplier,
      deleteSupplier,
      clients,
      activeClients,
      addClient,
      updateClient,
      deleteClient,
      purchaseOrders,
      activePurchaseOrders,
      addPurchaseOrder,
      updatePurchaseOrder,
      receivePurchaseOrderToMainStock,
      closePurchaseOrderRemainder,
      supplierReturns,
      activeSupplierReturns,
      addSupplierReturn,
      updateSupplierReturn,
      dispatchSupplierReturn,
      settleSupplierReturn,
      firebaseConnected,
      isFirebaseSignedIn,
      isFirebaseSyncing,
      syncWithFirebaseNow,
      firebaseDbUrl: firebaseConfig.databaseURL,
      authUser,
      viewAsUser,
      superAdminOperatorName,
      setSuperAdminOperatorName,
      actorDisplayName,
      superAdminDisplayLabel,
      needsSuperAdminIdentity,
      setViewAsUser,
      exitViewAsMode,
      isMasterOwner,
      tenants,
      currentTenant,
      previewTenant,
      activeIndustryType,
      activeIndustryLabel,
      activeIndustryProfile,
      activeCountry,
      isSriLankaTenant,
      showSltAnnex1Tab,
      updateSltReconciliationMeta,
      updateStandardFocReconciliationMeta,
      registerTenant,
      switchTenant,
      switchToMasterStock,
      setPreviewTenant,
      exitTenantPreview,
      updateTenantSubscription,
      updateTenantDetails,
      deleteTenant,
      refreshTenantsFromCloud,
      platformPricing,
      updatePlatformPricing,
      getWorkspaceLoginUrl,
      requestTenantPasswordReset,
      completeTenantPasswordReset,
    }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [
      tenants,
      platformPricing,
      currentTenantId,
      previewTenantId,
      activeTenantId,
      isAuthenticated,
      currentTenant,
      previewTenant,
      activeIndustryType,
      activeIndustryLabel,
      activeIndustryProfile,
      activeCountry,
      isSriLankaTenant,
      showSltAnnex1Tab,
      updateSltReconciliationMeta,
      updateStandardFocReconciliationMeta,
      isMasterOwner,
      config,
      sites,
      activeSites,
      users,
      activeUsers,
      items,
      activeItems,
      teams,
      activeTeams,
      projects,
      activeProjects,
      projectTypes,
      activeProjectTypes,
      mainStockEntries,
      stockRequests,
      teamIssues,
      teamReturns,
      projectUsages,
      crossProjectRequests,
      clientFreeIssues,
      branchReturns,
      damagedRestorations,
      backups,
      auditLogs,
      letterheadTemplates,
      activeTemplateId,
      activeTemplate,
      digitalSignatures,
      sectionFormats,
      suppliers,
      activeSuppliers,
      clients,
      activeClients,
      purchaseOrders,
      activePurchaseOrders,
      supplierReturns,
      activeSupplierReturns,
      serviceRepairs,
      activeServiceRepairs,
      serializedUnits,
      activeSerializedUnits,
      authUser,
      viewAsUser,
      currentUser,
      activeSite,
      superAdminOperatorName,
      actorDisplayName,
      superAdminDisplayLabel,
      needsSuperAdminIdentity,
      firebaseConnected,
      isFirebaseSignedIn,
      isFirebaseSyncing,
      recycleBinItems,
      recycleBinCount,
      getMainWarehouseStock,
      getSiteItemStock,
      getSiteDamagedStock,
      getClientFreeStockBalance,
      getProjectFocReconciliationState,
      pendingFocReconciliationTasks,
      getProjectFocClosurePreview,
      getRequestSourceAvailableStock,
      getPendingReservedStock,
      getTeamInHandStock,
      getTeamSiteInHandStock,
      allTeamsInHandStock,
      lowStockAlertsList,
      totalLowStockAlertsCount,
      pendingRequestsCount,
      getSiteStockLockStatus,
      getSiteDeletionLockStatus,
      getItemFlowLockStatus,
      canUserViewServiceRepair,
      canUserSendLocationToService,
      canUserApproveServiceRepair,
      canUserReleaseServiceRepair,
      canUserMarkRepairDone,
      canUserReceiveServiceRepair,
      pendingRepairQueue,
      visiblePendingRepairQueue,
      canUserViewPendingRepairEntry,
      getSitePendingRepairQueue,
      getSitePendingRepairQty,
      isSerialNumberDuplicate,
      generateNextAutoSerials,
      getSerializedUnitsForItem,
      getSerializedUnitsAtLocation,
    ]
  );

  return (
    <StockContext.Provider value={contextValue}>
      {children}
    </StockContext.Provider>
  );
};

export const useStock = () => {
  const context = useContext(StockContext);
  if (!context) {
    throw new Error('useStock must be used within a StockProvider');
  }
  return context;
};
