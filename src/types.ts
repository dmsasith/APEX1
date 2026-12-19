export type UserRole = 
  | 'Super Admin Central'
  | 'All Site Branch Admin'
  | 'Branch Admin'
  | 'Branch System User';

export function isSuperAdmin(role?: string): boolean {
  return role === 'Super Admin Central';
}

export function isAllSiteBranchAdmin(role?: string): boolean {
  return role === 'All Site Branch Admin';
}

export function isBranchAdmin(role?: string): boolean {
  return role === 'Branch Admin';
}

export function isBranchSystemUser(role?: string): boolean {
  return role === 'Branch System User';
}

export function isCentralOrAllSiteAdmin(role?: string): boolean {
  return isSuperAdmin(role) || isAllSiteBranchAdmin(role);
}

export function isReadOnlyViewer(role?: string): boolean {
  if (!role) return false;
  const norm = role.trim().toLowerCase();
  return norm === 'viewer' || norm === 'read-only viewer' || norm === 'readonly' || norm.includes('viewer');
}

export function normalizeRole(role?: string): 'Super Admin Central' | 'All Site Branch Admin' | 'Branch Admin' | 'Branch System User' {
  if (!role) return 'Branch System User';
  if (role === 'Super Admin Central') return 'Super Admin Central';
  if (role === 'All Site Branch Admin') return 'All Site Branch Admin';
  if (role === 'Branch Admin') return 'Branch Admin';
  return 'Branch System User';
}

export function stripSuperAdminSuffix(name?: string): string {
  return (name || '')
    .replace(/\s*\(?\s*as\s+super\s+admin\s*\)?/gi, '')
    .trim();
}

export function isGenericSuperAdminName(name?: string): boolean {
  const clean = stripSuperAdminSuffix(name).toLowerCase();
  if (!clean) return true;
  const genericExact = new Set([
    'admin',
    'administrator',
    'system administrator',
    'super admin',
    'system super admin',
    'super admin central',
    'master admin',
    'master super admin',
  ]);
  if (genericExact.has(clean)) return true;
  if (clean.endsWith(' super admin')) return true;
  return false;
}

export function extractFirstName(fullName?: string): string {
  const clean = stripSuperAdminSuffix(fullName).replace(/[^a-zA-Z0-9\s.'-]/g, ' ').trim();
  if (!clean) return '';
  const parts = clean.split(/\s+/).filter(Boolean);
  return (parts[0] || '').trim();
}

export function doesAdminFirstNameMatch(inputName: string, registeredFullName: string): boolean {
  const cleanInput = stripSuperAdminSuffix(inputName).trim();
  const cleanRegistered = stripSuperAdminSuffix(registeredFullName).trim();
  if (!cleanInput || !cleanRegistered || isGenericSuperAdminName(cleanInput)) return false;

  const regFirst = extractFirstName(cleanRegistered).toLowerCase();
  if (!regFirst) return false;

  const inputLower = cleanInput.toLowerCase();
  if (inputLower === regFirst) return true;
  if (inputLower === cleanRegistered.toLowerCase()) return true;
  return false;
}

export function formatActorDisplayName(
  user?: Pick<User, 'fullName' | 'role' | 'username'> | null,
  superAdminOperatorName?: string | null
): string {
  if (!user) return 'System Administrator';
  const isSup = isSuperAdmin(user.role) || user.username === 'admin';
  if (!isSup) {
    return (user.fullName || user.username || 'User').trim();
  }
  const candidateOp = stripSuperAdminSuffix(superAdminOperatorName || '');
  const userPersonal = !isGenericSuperAdminName(user.fullName) ? stripSuperAdminSuffix(user.fullName) : '';
  const personName = candidateOp || userPersonal;
  if (personName) {
    return `${personName} (as Super Admin)`;
  }
  return 'System Super Admin';
}

export type IndustryType =
  | 'telecom'
  | 'electrical_mep'
  | 'solar'
  | 'water_pipeline'
  | 'construction'
  | 'ceiling_systems'
  | 'landscaping_irrigation'
  | 'aluminum_glazing'
  | 'hvac_refrigeration'
  | 'cctv_security'
  | 'pantry_joinery'
  | 'general_trading'
  | 'custom';

export type ClientPresetType = 'SLT' | 'DIALOG' | 'HUTCH' | 'SLT_MOBITEL' | 'CUSTOM';

export type ProjectReconciliationStage =
  | 'UNISSUED_STORE'
  | 'WIP_PAT_PENDING'
  | 'PAT_COMPLETED_INV_PENDING'
  | 'EXCESS_RETURNED'
  | 'INVOICED_CLOSED';

export type ExcessResolutionType =
  | 'ZERO_EXCESS'
  | 'RETURNED_TO_CLIENT'
  | 'REASSIGNED_TO_PROJECT';

export interface SltItemReconciliationMeta {
  sltSystemQty?: number;
  remarks?: string;
  updatedAt?: string;
  updatedBy?: string;
}

export interface StandardFocReconciliationMeta {
  clientStatementQty?: number;
  remarks?: string;
  updatedAt?: string;
  updatedBy?: string;
}

export interface SystemConfig {
  companyName: string;
  systemName: string;
  country?: string;
  industryType?: IndustryType;
  industryLabel?: string;
  defaultLowStockThreshold: number;
  currencySymbol: string;
  locale?: string;
  address?: string;
  hqLatitude?: number;
  hqLongitude?: number;
  hqMapUrl?: string;
  hqPlaceId?: string;
  phone?: string;
  email?: string;
  // Client FOC & SLT Annex 1 Main Coordinator & Reconciliation Metadata (stored in config for RTDB allowlist & backup parity)
  mainCoordinatorName?: string;
  mainCoordinatorContact?: string;
  mainCoordinatorEmail?: string;
  enableSltAnnex1Preset?: boolean;
  sltReconciliationMeta?: Record<string, SltItemReconciliationMeta>;
  standardFocReconciliationMeta?: Record<string, StandardFocReconciliationMeta>;
  logoType?: 'icon' | 'image' | 'monogram';
  logoIcon?: string;
  logoImage?: string;
  logoMonogram?: string;
  logoColor?: string;
  themeId?: string;
  glassTone?: string;
  bgEffect?: string;
  offDigitalSignature?: boolean;
  // SaaS Owner Bank & QR Payment Gateway Settings
  bankName?: string;
  bankAccountName?: string;
  bankAccountNumber?: string;
  bankBranchSwift?: string;
  bankQrImage?: string;
  usdToLkrRate?: number; // USD to LKR conversion rate (e.g. 332.64)
  // Barcode & Scanner Settings (USB HID + Mobile Camera + Firebase Sync)
  barcodeEnabled?: boolean;
  usbScannerEnabled?: boolean;
  mobileCameraScannerEnabled?: boolean;
  barcodeAutoSelect?: boolean;
  barcodeBeepEnabled?: boolean;
  barcodeSymbology?: 'CODE128' | 'CODE39' | 'EAN13';
  barcodePrefix?: string;
  usbScanMaxLatencyMs?: number;
  ncSectionCleanupV1Done?: boolean;
  lastRestoredAtMs?: number;
  lastRestoredAt?: string;
  lastRestoredBy?: string;
  lastRestoredBackupId?: string;
  lastRestoredBackupNumber?: number;
  lastRestoredBackupName?: string;
  activeTemplateId?: string;
  updatedAt?: string;
}

export interface SiteSupervisorHistoryRecord {
  id: string;
  supervisorName: string;
  supervisorUserId?: string;
  status: 'Active' | 'Completed / Reassigned';
  startDate: string;
  endDate?: string;
  assignedBy?: string;
  endedBy?: string;
  notes?: string;
}

export interface Site {
  id: string;
  name: string;
  isMainWarehouse: boolean;
  parentSiteId?: string; // Optional Parent Regional Site Branch ID (when this site is a Sub-Site Branch)
  parentSiteName?: string; // Cached Parent Regional Site Branch display name
  supervisorName: string;
  supervisorUserId?: string; // Linked registered User ID when assigned to a system user ('' when custom/unassigned)
  supervisorHistory?: SiteSupervisorHistoryRecord[];
  location: string;
  latitude?: number;
  longitude?: number;
  mapUrl?: string;
  placeId?: string;
  contactNumber: string;
  storesContactPerson?: string;
  storesContactPhone?: string;
  includeInFocStoreDirectory?: boolean;
  createdAt: string;
  updatedAt?: string;
  isDeleted?: boolean;
  deletedAt?: string;
  deletedBy?: string;
}

export interface UserSiteAssignmentHistoryRecord {
  id: string;
  siteId: string; // 'all' for All Sites / Central HQ scope, or specific Site ID
  siteName: string;
  assignmentRole: 'Supervisor' | 'Assigned Staff' | 'All Sites';
  userRoleAtTime?: UserRole;
  status: 'Active' | 'Completed / Reassigned';
  startDate: string;
  endDate?: string;
  assignedBy?: string;
  endedBy?: string;
  notes?: string;
}

export interface User {
  id: string;
  username: string;
  email?: string;
  fullName: string;
  siteId: string; // 'all', 'unassigned', or primary assigned site id (kept synced with siteIds[0])
  siteIds?: string[]; // ['all'], ['unassigned'], or array of 1+ assigned site IDs
  siteAssignmentHistory?: UserSiteAssignmentHistoryRecord[];
  role: UserRole;
  password: string;
  createdAt: string;
  updatedAt?: string;
  isDeleted?: boolean;
  deletedAt?: string;
  deletedBy?: string;
  tenantId?: string;
  needsProfileCompletion?: boolean;
  autoRegisteredFromSite?: boolean;
}

const PLACEHOLDER_SUPERVISOR_NAMES = new Set([
  '',
  'unassigned',
  'assigned supervisor',
  'administrator',
  'warehouse manager',
  'system administrator',
  'super admin',
  'system super admin',
  'arthur vance',
]);

export function isPlaceholderSupervisorName(name?: string): boolean {
  const norm = (name || '').trim().toLowerCase();
  return PLACEHOLDER_SUPERVISOR_NAMES.has(norm);
}

export function generateUniqueUsernameFromName(
  fullName: string,
  existingUsers: Pick<User, 'username'>[]
): string {
  const existingSet = new Set(
    existingUsers
      .map((u) => (u.username || '').trim().toLowerCase())
      .filter(Boolean)
  );
  const rawSlug = (fullName || '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '.')
    .replace(/^\.+|\.+$/g, '');
  const baseSlug = rawSlug || 'supervisor';
  if (!existingSet.has(baseSlug)) return baseSlug;
  let counter = 2;
  while (existingSet.has(`${baseSlug}${counter}`)) {
    counter += 1;
  }
  return `${baseSlug}${counter}`;
}

export function isUserAllSites(
  user?: Pick<User, 'siteId' | 'siteIds' | 'role' | 'username'> | null
): boolean {
  if (!user) return false;
  const hasSpecificSites =
    (Array.isArray(user.siteIds) &&
      user.siteIds.length > 0 &&
      user.siteIds.some((id) => id && id !== 'all' && id !== 'unassigned') &&
      !user.siteIds.includes('all')) ||
    (Boolean(user.siteId) && user.siteId !== 'all' && user.siteId !== 'unassigned');
  if (hasSpecificSites) return false;
  if (user.username === 'admin' || isCentralOrAllSiteAdmin(user.role)) return true;
  if (user.siteId === 'all') return true;
  if (Array.isArray(user.siteIds) && user.siteIds.includes('all')) return true;
  return false;
}

export function getUserSupervisedSites(
  user?: Pick<User, 'id' | 'fullName'> | null,
  sites?: Site[]
): Site[] {
  if (!user || !sites || sites.length === 0) return [];
  const normName = (user.fullName || '').trim().toLowerCase();
  return sites.filter((s) => {
    if (s.isDeleted) return false;
    if (s.supervisorUserId && s.supervisorUserId === user.id) return true;
    if (
      !s.supervisorUserId &&
      normName &&
      (s.supervisorName || '').trim().toLowerCase() === normName
    ) {
      return true;
    }
    return false;
  });
}

export function getUserAssignedSiteIds(
  user?: Pick<User, 'id' | 'fullName' | 'siteId' | 'siteIds' | 'role' | 'username'> | null,
  sites?: Site[]
): string[] {
  if (!user) return [];
  if (isUserAllSites(user)) return ['all'];

  const ids = new Set<string>();

  if (Array.isArray(user.siteIds) && user.siteIds.length > 0) {
    user.siteIds.forEach((id) => {
      if (id && id !== 'all' && id !== 'unassigned') {
        ids.add(id);
      }
    });
  } else if (user.siteId && user.siteId !== 'all' && user.siteId !== 'unassigned') {
    ids.add(user.siteId);
  }

  // Include any active site where this user is designated as supervisor
  if (sites && sites.length > 0) {
    const supervised = getUserSupervisedSites(user, sites);
    supervised.forEach((s) => ids.add(s.id));
  }

  const result = Array.from(ids);
  if (sites && sites.length > 0) {
    return result.filter((id) => sites.some((s) => s.id === id && !s.isDeleted));
  }
  return result;
}

export function userHasSiteAccess(
  user: Pick<User, 'id' | 'fullName' | 'siteId' | 'siteIds' | 'role' | 'username'> | null | undefined,
  siteId: string,
  sites?: Site[]
): boolean {
  if (!user || !siteId) return false;
  if (isUserAllSites(user)) return true;
  return getUserAssignedSiteIds(user, sites).includes(siteId);
}

export function isUserAssignedToSite(
  user: Pick<User, 'id' | 'fullName' | 'siteId' | 'siteIds' | 'role' | 'username' | 'isDeleted'>,
  site: Site,
  allSites?: Site[]
): boolean {
  if (!user || user.isDeleted || !site || site.isDeleted) return false;
  if (site.isMainWarehouse && isUserAllSites(user)) return true;
  if (site.supervisorUserId && site.supervisorUserId === user.id) return true;
  if (
    !site.supervisorUserId &&
    user.fullName &&
    site.supervisorName &&
    site.supervisorName.trim().toLowerCase() === user.fullName.trim().toLowerCase()
  ) {
    return true;
  }
  if (isUserAllSites(user)) return false;
  return getUserAssignedSiteIds(user, allSites).includes(site.id);
}

// ============================================================================
// 3-Tier Site Hierarchy Helpers:
//   Tier 1: Central Main Warehouse (site.isMainWarehouse === true)
//   Tier 2: Regional Site Branch (!site.isMainWarehouse && !site.parentSiteId)
//   Tier 3: Sub-Site Branch (!site.isMainWarehouse && Boolean(site.parentSiteId))
// ============================================================================

export function isSubSite(site?: Pick<Site, 'isMainWarehouse' | 'parentSiteId'> | null): boolean {
  return Boolean(site && !site.isMainWarehouse && site.parentSiteId && site.parentSiteId.trim() !== '');
}

export function isRegionalSiteBranch(site?: Pick<Site, 'isMainWarehouse' | 'parentSiteId'> | null): boolean {
  return Boolean(site && !site.isMainWarehouse && (!site.parentSiteId || site.parentSiteId.trim() === ''));
}

export function getParentSite(site: Site | undefined | null, allSites: Site[]): Site | undefined {
  if (!site || site.isMainWarehouse || !site.parentSiteId) return undefined;
  return (
    allSites.find((s) => s.id === site.parentSiteId && !s.isDeleted) ||
    allSites.find((s) => s.id === site.parentSiteId)
  );
}

export function getChildSubSites(parentSiteId: string, allSites: Site[]): Site[] {
  if (!parentSiteId) return [];
  return allSites.filter((s) => !s.isDeleted && !s.isMainWarehouse && s.parentSiteId === parentSiteId);
}

export function formatSiteHierarchyLabel(
  site: Site | undefined | null,
  allSites: Site[],
  includeLocation: boolean = false
): string {
  if (!site) return 'Unknown Site';
  const locPart = includeLocation && site.location ? ` (${site.location})` : '';
  if (site.isMainWarehouse) {
    return `⭐ ${site.name}${locPart} [Main HQ]`;
  }
  if (isSubSite(site)) {
    const parent = getParentSite(site, allSites);
    const parentLabel = parent?.name || site.parentSiteName || 'Parent Branch';
    return `    ↳ 🏬 Sub-Site: ${site.name}${locPart} (Under ${parentLabel})`;
  }
  return `🏢 ${site.name}${locPart} (Regional Branch)`;
}

export function sortSitesHierarchically(sitesList: Site[]): Site[] {
  const mainSites = sitesList.filter((s) => s.isMainWarehouse);
  const regionalSites = sitesList.filter((s) => isRegionalSiteBranch(s));
  const regionalIdSet = new Set(regionalSites.map((s) => s.id));
  const result: Site[] = [...mainSites];

  regionalSites.forEach((reg) => {
    result.push(reg);
    const children = sitesList.filter((s) => !s.isMainWarehouse && s.parentSiteId === reg.id);
    result.push(...children);
  });

  // Include any orphaned sub-sites whose parent is archived/missing so they are never hidden
  const orphans = sitesList.filter(
    (s) => !s.isMainWarehouse && s.parentSiteId && !regionalIdSet.has(s.parentSiteId)
  );
  result.push(...orphans);
  return result;
}

export function canUserManageSourceSite(
  user: Pick<User, 'id' | 'fullName' | 'siteId' | 'siteIds' | 'role' | 'username'> | null | undefined,
  sourceSiteId: string | undefined,
  sites: Site[]
): boolean {
  if (!user) return false;
  if (isCentralOrAllSiteAdmin(user.role) || isUserAllSites(user)) return true;
  if (!sourceSiteId) return false;
  const sourceSite = sites.find((s) => s.id === sourceSiteId);
  if (!sourceSite || sourceSite.isMainWarehouse) {
    return getUserAssignedSiteIds(user, sites).some(
      (sid) => sites.find((s) => s.id === sid)?.isMainWarehouse === true
    );
  }
  return userHasSiteAccess(user, sourceSiteId, sites);
}

/**
 * Strict RBAC guard for approving/rejecting Stock Transfer Requests.
 * - Sub-Site requests: strictly restricted to Main Admin / Super Admin OR an assigned Regional Branch Manager /
 *   authorized user belonging to that Sub-Site's exact Parent Regional Branch.
 * - Regional Branch requests: strictly restricted to Main Admin / Super Admin OR assigned Main Warehouse staff.
 */
export function canUserApproveStockRequest(
  user: Pick<User, 'id' | 'fullName' | 'siteId' | 'siteIds' | 'role' | 'username'> | null | undefined,
  req: Pick<StockTransferRequest, 'siteId' | 'sourceSiteId'> | null | undefined,
  sites: Site[]
): boolean {
  if (!user || !req) return false;

  // 1. Main Admin / Super Admin always authorized
  if (isCentralOrAllSiteAdmin(user.role) || user.username === 'admin' || isUserAllSites(user)) {
    return true;
  }

  const destSite = sites.find((s) => s.id === req.siteId);

  // 2. Sub-Site Request: strictly require assignment/supervision on that exact Parent Regional Branch
  if (destSite && isSubSite(destSite)) {
    const parentSite = getParentSite(destSite, sites);
    if (!parentSite || parentSite.isDeleted || parentSite.isMainWarehouse) {
      return false;
    }
    if (req.sourceSiteId && req.sourceSiteId !== parentSite.id) {
      return false;
    }
    const assignedIds = getUserAssignedSiteIds(user, sites);
    if (assignedIds.includes(parentSite.id)) return true;
    if (parentSite.supervisorUserId && parentSite.supervisorUserId === user.id) return true;
    const normName = (user.fullName || '').trim().toLowerCase();
    if (
      !parentSite.supervisorUserId &&
      normName &&
      (parentSite.supervisorName || '').trim().toLowerCase() === normName
    ) {
      return true;
    }
    return false;
  }

  // 3. Regional Branch Request (sourced from Central HQ / Main Warehouse)
  const sourceSite = req.sourceSiteId ? sites.find((s) => s.id === req.sourceSiteId) : undefined;
  if (!sourceSite || sourceSite.isMainWarehouse) {
    return getUserAssignedSiteIds(user, sites).some(
      (sid) => sites.find((s) => s.id === sid)?.isMainWarehouse === true
    );
  }

  return getUserAssignedSiteIds(user, sites).includes(sourceSite.id);
}

export interface Item {
  id: string;
  itemCode: string;
  clientItemCode?: string; // Optional Client ERP / SLT Stores Item Code — strictly blank when unmapped
  barcode?: string; // Dedicated 1D/2D barcode (EAN-13, Code-128, UPC, QR, or custom SKU barcode)
  itemName: string;
  category: string;
  itemType?: 'Material' | 'Machinery'; // Dedicated classification: Material (consumable) vs Machinery/Equipment
  unit: string; // 'pcs' | 'm' | 'kg' | 'boxes' | 'bags' | 'sets' | 'coils' | 'drums' etc.
  unitPrice: number;
  lowStockThreshold: number;
  description?: string;
  reservedProjectId?: string; // Optional: ID of project this item is strictly reserved for ('none' or project.id)
  reservedProjectName?: string; // Optional: Display name of assigned project
  isProjectReserved?: boolean; // Optional: Flag indicating item is restricted to assigned project
  imageUrl?: string; // Optional: Client-side compressed <200KB base64 data URL or image link
  imageSizeKb?: number; // Optional: Compressed image size in KB (guaranteed <= 200KB)
  isSerialized?: boolean; // True when unit requires 1-by-1 Serial Number / Asset ID tracking
  createdAt: string;
  updatedAt?: string;
  isDeleted?: boolean;
  deletedAt?: string;
  deletedBy?: string;
}

export interface ExcelItemRow {
  itemNo?: number | string;
  itemCode: string;
  clientItemCode?: string;
  barcode?: string;
  itemName: string;
  category?: string;
  itemType?: 'Material' | 'Machinery';
  isSerialized?: boolean;
  unit: string;
  description?: string;
  unitPrice?: number;
  lowStockThreshold?: number;
  initialStock?: number;
  reservedProjectId?: string;
  reservedProjectName?: string;
  isProjectReserved?: boolean;
}

export interface ImportResult {
  added: number;
  updated: number;
  skipped: number;
  total: number;
  errors: string[];
}

export interface TeamMember {
  id: string;
  name: string;
  idNumber: string; // NIC / Employee ID Number / Worker ID
  role?: string; // e.g. Technician, Helper, Driver, Fitter
  phone?: string;
}

export interface TeamSiteAssignmentHistoryRecord {
  id: string;
  siteId: string;
  siteName: string;
  assignmentType: 'Permanent' | 'Temporary';
  status: 'Active' | 'Completed / Transferred';
  previousSiteId?: string;
  previousSiteName?: string;
  isReturnedToInitialBase?: boolean;
  pendingStockUnitsAtTransfer?: number;
  stockCleared?: boolean;
  stockClearedAt?: string;
  assignedAt: string;
  assignedBy?: string;
  assignedByRole?: string;
  assignedByUsername?: string;
  assignedBySiteName?: string;
  transferredOutBy?: string;
  transferredOutByRole?: string;
  transferredOutAt?: string;
  promotedToPermanentAt?: string;
  promotedBy?: string;
  promotedByRole?: string;
  responsibilityStatement?: string;
  endedAt?: string;
  notes?: string;
}

export interface Team {
  id: string;
  teamName: string;
  baseTeamName?: string; // Original base team name without (Ref: ...) suffix
  teamLeaderName: string;
  teamLeaderIdNumber?: string; // Leader NIC or Worker ID Number
  initialSiteId?: string; // Original / Home Base site ID where team was initially registered
  initialSiteName?: string; // Original / Home Base site name
  assignedSiteId: string;
  assignmentStatus?: 'Permanent' | 'Temporary'; // Current site assignment state
  previousSiteId?: string; // Prior registered site ID before transfer
  previousSiteName?: string; // Prior registered site name (for Ref: [Previous Site Name])
  pendingClearanceSiteId?: string; // Previous site ID where unreturned stock is still pending clearance
  pendingClearanceSiteName?: string; // Previous site name where stock is pending clearance
  temporaryAssignedAt?: string;
  permanentConfirmedAt?: string;
  permanentConfirmedBy?: string;
  siteAssignmentHistory?: TeamSiteAssignmentHistoryRecord[];
  contactPhone: string;
  crewSize: number;
  members?: TeamMember[];
  projectTypeId?: string;
  projectTypeName?: string;
  createdAt: string;
  updatedAt?: string;
  isDeleted?: boolean;
  deletedAt?: string;
  deletedBy?: string;
}

export type MainStockEntryType = 'Purchase' | 'Manual Entry';

export interface MainStockEntry {
  id: string;
  timestamp: string;
  entryType: MainStockEntryType;
  referenceNo: string; // PO Number or Adjustment Ref
  supplier: string;
  itemId: string;
  quantity: number;
  serialNumber?: string; // Legacy single Serial Number / Asset ID
  serialNumbers?: string[]; // Exact Serial Numbers / Asset IDs received in this GRN / Inbound batch
  unitCost: number;
  notes: string;
  receivedBy: string;
  reservedProjectId?: string;
  reservedProjectName?: string;
}

export type RequestStatus = 
  | 'Pending Approval' 
  | 'Approved / In-Transit' 
  | 'Accepted' 
  | 'Rejected';

export type RequestPriority = 'Normal' | 'Urgent' | 'Emergency';

export interface RequestItemRow {
  itemId: string;
  requestedQty: number;
  approvedQty?: number;
  receivedQty?: number;
  shortQty?: number; // Unreceived shortage qty (approvedQty - receivedQty) pending sender resolution
  serialNumbers?: string[]; // Exact Serial Numbers / Asset IDs selected during approval/dispatch
  drumNumber?: string; // Optional Drum / Reel / Batch Number for bulk cable/meter materials
  receivedSerialNumbers?: string[]; // Exact Serial Numbers confirmed received at destination
  discrepancySerialNumbers?: string[]; // Dispatched serials not confirmed received at destination
  willNotIssue?: boolean;
  shortClosedQty?: number;
  shortfallStatus?: 'short-closed' | 'out-of-stock';
}

export type TransferDiscrepancyStatus =
  | 'None'
  | 'Pending Sender Resolution'
  | 'Resolved - Returned to Stock'
  | 'Resolved - Written Off';

export interface StockTransferRequest {
  id: string;
  requestNoteNumber: string; // RN-2026-0001
  siteId: string;
  sourceSiteId?: string; // Sending warehouse ID (Main Warehouse by default; Parent Regional Site Branch ID for Sub-Site requests)
  sourceSiteName?: string; // Sending warehouse display name
  requestedBy: string;
  requestedDate: string;
  status: RequestStatus;
  priority: RequestPriority;
  purpose: string;
  items: RequestItemRow[];
  requestCategory?: 'normal' | 'foc';
  focProjectId?: string;
  focProjectCode?: string;
  focProjectName?: string;
  focProjectScope?: 'main' | 'individual' | 'sub';
  focClientName?: string;
  approvalDate?: string;
  approvedBy?: string;
  approvalNotes?: string;
  acceptanceDate?: string;
  acceptedBy?: string;
  acceptanceNotes?: string;
  discrepancyStatus?: TransferDiscrepancyStatus;
  discrepancyResolvedAt?: string;
  discrepancyResolvedBy?: string;
  discrepancyResolutionNotes?: string;
  updatedAt?: string;
}

export interface CrossProjectOverrideItemRow {
  itemId: string;
  quantity: number;
}

export interface CrossProjectOverrideRequest {
  id: string;
  requestNumber: string; // OVR-2026-0001
  projectId: string;
  projectName: string;
  teamId: string;
  teamName: string;
  siteId: string;
  requestedBy: string;
  requestedDate: string;
  status: 'Pending Admin Review' | 'Accepted' | 'Rejected';
  items: CrossProjectOverrideItemRow[];
  reason: string;
  adminNotes?: string;
  usagePayload?: any;
  updatedAt?: string;
}

export interface IssueItemRow {
  itemId: string;
  quantity: number;
  serialNumbers?: string[];
}

export interface TeamIssue {
  id: string;
  issueNoteNumber: string; // IN-2026-XXXX
  siteId: string;
  teamId: string;
  issuedBy: string;
  issueDate: string;
  workOrderRef: string;
  items: IssueItemRow[];
  notes?: string;
}

export type ReturnCondition = 'Good / Restock' | 'Need to be Repaired' | 'Damaged / Scrap';

export interface TeamReturn {
  id: string;
  returnVoucherNumber: string; // RV-2026-XXXX
  siteId: string;
  teamId: string;
  returnedBy: string;
  returnDate: string;
  itemId: string;
  quantity: number;
  serialNumbers?: string[];
  condition: ReturnCondition;
  reason: string;
  batchItems?: Array<{
    itemId: string;
    quantity: number;
    serialNumbers?: string[];
    condition: ReturnCondition;
  }>;
}

export type AuditAction = 
  | 'MAIN_STOCK_RECEIPT'
  | 'SITE_REQUEST_CREATED'
  | 'SITE_REQUEST_APPROVED'
  | 'SITE_REQUEST_ACCEPTED'
  | 'SITE_REQUEST_REJECTED'
  | 'DIRECT_SUBSITE_ISSUE'
  | 'TEAM_ISSUE_DISPATCHED'
  | 'TEAM_RETURN_LOGGED'
  | 'RECORD_DELETED'
  | 'MASTER_ITEM_CREATED'
  | 'MASTER_ITEM_UPDATED'
  | 'MASTER_ITEM_SOFT_DELETED'
  | 'MASTER_ITEM_RESTORED'
  | 'MASTER_ITEM_PERMANENTLY_DELETED'
  | 'MASTER_SITE_CREATED'
  | 'MASTER_SITE_UPDATED'
  | 'MASTER_SITE_SOFT_DELETED'
  | 'MASTER_SITE_RESTORED'
  | 'MASTER_SITE_PERMANENTLY_DELETED'
  | 'MASTER_TEAM_CREATED'
  | 'MASTER_TEAM_UPDATED'
  | 'MASTER_TEAM_SOFT_DELETED'
  | 'MASTER_TEAM_RESTORED'
  | 'MASTER_TEAM_PERMANENTLY_DELETED'
  | 'MASTER_USER_CREATED'
  | 'MASTER_USER_UPDATED'
  | 'MASTER_USER_SOFT_DELETED'
  | 'MASTER_USER_RESTORED'
  | 'MASTER_USER_PERMANENTLY_DELETED'
  | 'ITEMS_IMPORTED_EXCEL'
  | 'DEMO_DATA_CLEARED'
  | 'DEMO_DATA_RESTORED'
  | 'PROJECT_CREATED'
  | 'PROJECT_UPDATED'
  | 'PROJECT_DELETED'
  | 'PROJECT_MATERIAL_USED'
  | 'RESERVED_ITEM_CROSS_PROJECT_OVERRIDE'
  | 'CLIENT_FREE_ISSUE_RECEIVED'
  | 'CLIENT_FREE_ISSUE_DELETED'
  | 'FOC_RECONCILIATION_HANDOVER_LOCKED'
  | 'PROJECT_RECONCILIATION_STAGE_COMPLETED'
  | 'PROJECT_FOC_EXCESS_RESOLVED'
  | 'BRANCH_RETURN_TO_MAIN'
  | 'DAMAGED_STOCK_RESTORED'
  | 'SUPPLIER_RETURN_CREATED'
  | 'SUPPLIER_RETURN_DISPATCHED'
  | 'SUPPLIER_RETURN_SETTLED'
  | 'SUPPLIER_RETURN_DELETED'
  | 'SYSTEM_FLUSHED_WITH_BACKUP'
  | 'BACKUP_CREATED'
  | 'BACKUP_RESTORED'
  | 'TEMPLATE_UPDATED'
  | 'TENANT_REGISTERED'
  | 'CONFIG_CHANGED'
  | 'CLIENT_CREATED'
  | 'CLIENT_UPDATED'
  | 'CLIENT_DELETED'
  | 'SERVICE_REPAIR_REQUESTED'
  | 'SERVICE_REPAIR_REGIONAL_APPROVED'
  | 'SERVICE_REPAIR_RELEASED'
  | 'SERVICE_REPAIR_DONE_READY'
  | 'SERVICE_REPAIR_RETURNED'
  | 'PURCHASE_ORDER_CREATED'
  | 'PURCHASE_ORDER_UPDATED'
  | 'SUPPLIER_RETURN_UPDATED'
  | 'SUPPLIER_CREATED'
  | 'SUPPLIER_UPDATED'
  | 'SUPPLIER_DELETED'
  | 'TENANT_SUBSCRIPTION_UPDATED'
  | 'TENANT_DETAILS_UPDATED'
  | 'PLATFORM_PRICING_UPDATED'
  | 'TENANT_DELETED'
  | 'SERIALIZED_ASSET_REGISTERED'
  | 'SERIALIZED_GRN_RECEIPT'
  | 'SERIALIZED_UNIT_TRANSFER'
  | 'SERIALIZED_UNIT_RETURN'
  | 'OTHER';

export type RecycleEntityType = 'item' | 'site' | 'user' | 'team' | 'project';

export interface ProjectTypeTemplateItem {
  itemId: string;
  suggestedQty?: number;
}

export type SectionIndustryPreset =
  | 'telecom_nc'
  | 'water_project'
  | 'electric_project'
  | 'solar_project'
  | 'pantry_joinery'
  | 'ceiling_installation'
  | 'landscaping_irrigation'
  | 'aluminum_glazing'
  | 'hvac_cooling'
  | 'cctv_security'
  | 'civil_road'
  | 'standard';

export interface SectionCustomFieldDef {
  id: string;
  label: string;
  placeholder?: string;
  required?: boolean;
  fieldType?: 'text' | 'number' | 'select';
  options?: string[];
}

export interface SectionCoreFieldLabels {
  primaryIdLabel: string;
  primaryIdPlaceholder: string;
  serialNoLabel: string;
  serialNoPlaceholder: string;
  customerNameLabel: string;
  customerNamePlaceholder: string;
  addressLabel: string;
  addressPlaceholder: string;
  mobileLabel: string;
  areaLabel: string;
  areaPlaceholder: string;
  bannerTitle?: string;
  bannerSubtitle?: string;
  badgeLabel?: string;
}

export interface ProjectType {
  id: string;
  name: string; // e.g. "Telecom New Connection", "Water Supply & Connection Project", "Electrical Power & Service Connection", "Solar PV & Renewable Energy Project"
  code?: string; // e.g. "TNC", "WTR", "ELC", "SLR", "PCJ", "CLG", "LND", "ALU", "HVC", "SEC", "CVL"
  description?: string;
  color?: string; // 'emerald' | 'blue' | 'purple' | 'amber' | 'rose' | 'teal' | 'indigo'
  workflowMode?: 'standard' | 'new_connection'; // Explicit workflow format selector when registering/editing a section
  industryPreset?: SectionIndustryPreset;
  coreFieldLabels?: SectionCoreFieldLabels;
  customFields?: SectionCustomFieldDef[];
  templateItems: ProjectTypeTemplateItem[];
  createdAt: string;
  updatedAt?: string;
  isDeleted?: boolean;
}

export function isTelecomNewConnectionSection(
  section?: Pick<ProjectType, 'id' | 'name' | 'code' | 'workflowMode' | 'industryPreset'> | null,
  sectionNameFallback?: string
): boolean {
  if (section?.workflowMode === 'new_connection') return true;
  if (section?.workflowMode === 'standard') return false;
  if (
    section?.industryPreset === 'telecom_nc' ||
    section?.industryPreset === 'water_project' ||
    section?.industryPreset === 'electric_project' ||
    section?.industryPreset === 'solar_project' ||
    section?.industryPreset === 'pantry_joinery' ||
    section?.industryPreset === 'ceiling_installation' ||
    section?.industryPreset === 'landscaping_irrigation' ||
    section?.industryPreset === 'aluminum_glazing' ||
    section?.industryPreset === 'hvac_cooling' ||
    section?.industryPreset === 'cctv_security'
  ) {
    return true;
  }
  if (section?.id === 'pt-tnc') return true;
  const code = (section?.code || '').trim().toUpperCase();
  if (
    code === 'TNC' ||
    code === 'NC' ||
    code === 'FTTH-NC' ||
    code === 'WTR' ||
    code === 'ELC' ||
    code === 'SLR' ||
    code === 'PCJ' ||
    code === 'CLG' ||
    code === 'LND' ||
    code === 'ALU' ||
    code === 'HVC' ||
    code === 'SEC'
  ) {
    return true;
  }
  const name = (section?.name || sectionNameFallback || '').trim().toLowerCase();
  if (name.includes('new connection') || name === 'telecom new connection') return true;
  return false;
}

export type ProjectScope = 'individual' | 'main' | 'sub';

export type ProjectApprovalStage = 'Client Approved' | 'Approved' | 'Passed' | 'Ready to Implement';

export const PROJECT_APPROVAL_STAGES: ProjectApprovalStage[] = [
  'Client Approved',
];

export const ALL_ACCEPTED_APPROVAL_STAGES: ProjectApprovalStage[] = [
  'Client Approved',
  'Approved',
  'Passed',
  'Ready to Implement',
];

export type ProjectFocReconciliationStatus =
  | 'Active'
  | 'Reconciliation Submitted - Stage Task Pending'
  | 'Reconciliation Completed';

export interface ProjectFocReturnedItem {
  itemId: string;
  itemCode: string;
  itemName: string;
  unit: string;
  totalReceived: number;
  totalUsed: number;
  totalWastage: number;
  totalDamaged: number;
  hqReturnedQty: number;
  siteReturnedQty: number;
  siteReturnedBreakdown?: Array<{ siteId: string; siteName: string; qty: number }>;
  returnedToClientQty: number;
  returnedSerialNumbers?: string[];
}

export interface ProjectFocReconciliationRecord {
  status: ProjectFocReconciliationStatus;
  /** Hard lock flag: once reconciliation handover & balance return is recorded, all FOC materials for this project family are permanently locked & unusable everywhere */
  isMaterialLocked: boolean;
  /** Mandatory pending task flag: true after balance return until the officer completes the Reconciliation Stage task */
  stageCompletionPending: boolean;
  handoverRefNo: string;
  clientName?: string;
  handoverSubmittedAt: string;
  handoverSubmittedBy: string;
  balanceReturnedToClient: boolean;
  balanceReturnedAt: string;
  balanceReturnedBy: string;
  returnedItems: ProjectFocReturnedItem[];
  totalReturnedToClientUnits: number;
  notes?: string;
  stageCompletedAt?: string;
  stageCompletedBy?: string;
  clientSignoffName?: string;
  completionChecklist?: {
    handoverSubmittedVerified: boolean;
    balanceReturnedVerified: boolean;
    zeroFieldStockVerified: boolean;
  };
  completionRemarks?: string;
}

export interface Project {
  id: string;
  projectId: string; // e.g. PRJ-2026-001 or Site ID / Order No / NC Number
  projectName: string;
  projectScope?: ProjectScope; // 'individual' (Standalone) | 'main' (Major Umbrella Project) | 'sub' (Sub-Project under Main Project)
  parentProjectId?: string; // ID of parent Major/Main Project when projectScope === 'sub'
  parentProjectCode?: string; // Display code of parent Major/Main Project
  parentProjectName?: string; // Display name of parent Major/Main Project
  siteId?: string; // Assigned Site Branch ID (e.g. Kaluthara, Matale)
  siteName?: string; // Assigned Site Branch Name
  customerName?: string;
  customerPhone?: string;
  siteIdentifier?: string; // Physical Site ID, Connection ID, Work Order No
  // Telecom / Water / Electric / Solar New Connection (NC) specific fields
  ncNumber?: string; // Customer FTTH / NC / Account / Solar Ref Number
  ontSerialNo?: string; // ONT / Water Meter / Energy Meter / Solar Inverter Serial No
  customerAddress?: string; // Customer / Installation Address
  exchangeArea?: string; // Exchange Area / WSS DMA Zone / Transformer Substation / Grid Scheme
  customFieldValues?: Record<string, string>; // Keyed by SectionCustomFieldDef.id or label
  projectTypeId?: string; // Link to ProjectType
  projectTypeName?: string; // Display name
  referenceNo: string;
  approvalStage?: ProjectApprovalStage; // Officially cleared implementation stage: Approved / Passed / Ready to Implement
  approvalConfirmed?: boolean; // Explicit registration confirmation that project is cleared with official reference
  district: string;
  subArea: string;
  status?: 'Active' | 'Completed' | 'On-Hold';
  reconciliationStage?: ProjectReconciliationStage;
  stageUpdatedAt?: string;
  excessResolutionType?: ExcessResolutionType;
  excessReturnRefNo?: string;
  excessReturnDate?: string;
  excessReturnRemarks?: string;
  excessReassignedToProjectId?: string;
  excessReassignedToProjectRef?: string;
  excessApprovalRefNo?: string;
  clientProjectManager?: string; // Assigned Client / SLT Project Manager
  sltReferenceNo?: string; // Optional dedicated SLT reference override (falls back to referenceNo || projectId)
  focReconciliation?: ProjectFocReconciliationRecord;
  createdAt: string;
  updatedAt?: string;
  description?: string;
  isDeleted?: boolean;
  deletedAt?: string;
  deletedBy?: string;
}

export interface ProjectUsageItemRow {
  itemId: string;
  quantity: number;
  wastageQuantity?: number;
  remark?: string;
  serialNumbers?: string[];
  drumNumber?: string; // Optional Drum / Reel / Batch Number deducted during usage
}

export interface UsageEditLogEntry {
  id: string;
  editedAt: string;
  editedBy: string;
  editedByRole?: string;
  editReason?: string;
  changesSummary: string[];
}

export interface ProjectMaterialUsage {
  id: string;
  usageVoucherNumber: string; // UV-2026-XXXX
  projectId: string;
  projectName: string;
  parentProjectId?: string;
  parentProjectName?: string;
  customerName?: string;
  customerPhone?: string;
  siteIdentifier?: string;
  ncNumber?: string;
  ontSerialNo?: string;
  customerAddress?: string;
  exchangeArea?: string;
  customFieldValues?: Record<string, string>;
  projectTypeId?: string;
  projectTypeName?: string;
  siteId: string;
  teamId: string;
  teamName?: string;
  supervisorOrLeader: string;
  supervisorOrLeaderName?: string;
  loggedBy: string;
  date: string;
  usageDate?: string;
  createdAt?: string;
  workDetails: string;
  items: ProjectUsageItemRow[];
  editHistory?: UsageEditLogEntry[];
  lastEditedBy?: string;
  lastEditedAt?: string;
  updatedAt?: string;
  isDeleted?: boolean;
}

export interface Client {
  id: string;
  clientCode: string; // e.g. CLT-001
  name: string;
  clientPreset?: ClientPresetType;
  category?: string; // e.g. Telecom Operator, Power Utility, Civil Infrastructure, EPC Main Contractor
  contactPerson?: string;
  email?: string;
  phone?: string;
  address?: string;
  taxRegistrationNo?: string;
  notes?: string;
  createdAt: string;
  updatedAt?: string;
  isDeleted?: boolean;
  deletedAt?: string;
  deletedBy?: string;
}

export interface ClientFreeIssueItemRow {
  itemId: string;
  itemCode?: string;
  itemName?: string;
  unit?: string;
  quantity: number;
  drumNumber?: string; // Bulk cable/meter Drum Number or Batch/Lot ID (1 drum = full meter qty)
  serialNumber?: string;
  serialNumbers?: string[];
  remarks?: string;
  notes?: string;
}

export interface ClientFreeIssueEntry {
  id: string;
  voucherNumber: string; // e.g. FOC-2026-0001
  clientName: string; // e.g. Sri Lanka Telecom (SLT), Utility Owner, Main Contractor, etc.
  clientPreset?: ClientPresetType;
  projectId: string;
  projectName: string;
  projectScope?: ProjectScope;
  parentProjectId?: string;
  parentProjectName?: string;
  assignedSiteId?: string; // Exclusive Site Branch ID allocated for this project's FOC stock
  assignedSiteName?: string; // Exclusive Site Branch Name allocated for this project's FOC stock
  siteIdentifier?: string;
  dispatchNoteNo?: string; // Client Gate Pass / Dispatch Note Number
  receivedDate: string;
  receivedBy: string;
  storageLocation?: string; // Physical receiving yard (defaults to Main Central Warehouse)
  items: ClientFreeIssueItemRow[];
  notes?: string;
  transferredFromProjectId?: string; // Source project ID when excess FOC stock is re-assigned with client approval
  transferredFromProjectRef?: string; // Source project ref/code when excess FOC stock is re-assigned
  clientApprovalRef?: string; // Mandatory client approval / email ref no. for excess re-assignment
  createdAt: string;
  updatedAt?: string;
  isDeleted?: boolean;
  deletedAt?: string;
  deletedBy?: string;
}

export interface BranchReturn {
  id: string;
  branchReturnNumber: string; // BRN-2026-XXXX
  siteId: string;
  siteName: string;
  fromSiteId?: string;
  fromSiteName?: string;
  toSiteId?: string; // Destination site ID (Parent Regional Site Branch ID when a Sub-Site returns stock; Main Warehouse by default)
  toSiteName?: string; // Destination site display name
  itemId: string;
  quantity: number;
  serialNumbers?: string[];
  condition: ReturnCondition;
  reason: string;
  returnedBy: string;
  returnDate: string;
  receivedAtMainBy?: string;
  stockSource?: 'company' | 'foc';
  focProjectId?: string;
  focClientName?: string;
  isDeleted?: boolean;
  batchItems?: Array<{
    itemId: string;
    quantity: number;
    serialNumbers?: string[];
    condition: ReturnCondition;
  }>;
}

export interface DamagedStockRestoration {
  id: string;
  restorationNumber: string; // DSR-2026-XXXX
  itemId: string;
  quantity: number;
  serialNumbers?: string[];
  restoredDate: string;
  restoredBy: string;
  notes: string;
  isDeleted?: boolean;
}

export type ServiceRepairStatus =
  | 'Pending Regional Approval'
  | 'Approved - Ready to Release'
  | 'Sent to Service / Repair'
  | 'Repair Done & Ready to Release Back'
  | 'Completed / Returned';

export type ServiceRepairLocationType = 'HQ' | 'Region' | 'Sub-Site';

export type ServiceRepairApprovedDestination =
  | 'Head Office'
  | 'Region'
  | 'External Service Center';

export interface ServiceRepairRecord {
  id: string;
  repairNumber: string; // e.g., SRV-2026-0001
  itemId: string;
  itemName: string;
  itemCode?: string;
  category: string;
  assetId: string; // Required unique Asset ID / Serial Number (e.g. GEN-004, VEH-WP-1234)
  serialNumbers?: string[]; // Exact validated serial numbers when serialized item is sent to service
  quantity: number; // Default 1
  fromNeedsRepair?: boolean; // True when dispatched from Site's NEEDS_REPAIR (Team Return -> Need to be Repaired) queue
  originLocationType: ServiceRepairLocationType;
  originLocationId: string; // 'MAIN' for HQ or site.id for Region / Sub-Site
  originLocationName: string;
  parentRegionId?: string;
  parentRegionName?: string;
  faultDescription: string;
  status: ServiceRepairStatus;
  approvedDestination: ServiceRepairApprovedDestination | null;
  requestedBy: string;
  requestedAt: string;
  approvedBy?: string;
  approvedAt?: string;
  approvalNotes?: string;
  sentDate?: string; // Exact date/time physically dispatched/released for repair
  releasedBy?: string;
  dispatchNotes?: string;
  serviceCenterName?: string; // Workshop / vendor / service center where repair was performed
  repairedDate?: string; // Exact date repair work was completed
  repairDoneBy?: string; // Authorized HQ or Regional user who marked "Repair Done & Ready to Release Back"
  repairDoneAt?: string;
  designatedReturnLocationType?: ServiceRepairLocationType; // Designated return Site Stock ('HQ' | 'Region' | 'Sub-Site', never 'Team')
  designatedReturnLocationId?: string;
  designatedReturnLocationName?: string;
  returnedDate?: string; // Exact date received back into active stock
  returnedBy?: string;
  receivedLocationType?: ServiceRepairLocationType;
  receivedLocationId?: string;
  receivedLocationName?: string;
  repairNotes?: string; // Work performed / parts replaced
  repairCost?: number;
  jobCardRef?: string;
  isDeleted?: boolean;
  updatedAt?: string;
}

export interface PendingRepairQueueEntry {
  id: string;
  itemId: string;
  itemCode: string;
  itemName: string;
  category: string;
  unit: string;
  isSerialized: boolean;
  quantity: number;
  serialNumber?: string;
  originLocationType: ServiceRepairLocationType;
  originLocationId: string; // 'MAIN' for HQ or site.id for Region / Sub-Site
  siteId: string;
  siteName: string;
  parentRegionId?: string;
  parentRegionName?: string;
  returningTeamId?: string;
  returningTeamName: string;
  returnDate: string;
  returnVoucherNumber?: string;
  returnedBy?: string;
  repairNotes: string;
}

export type SerializedUnitLocationType = 'HQ' | 'Region' | 'Sub-Site' | 'Team';

export type SerializedUnitStatus =
  | 'Active'
  | 'Needs Repair'
  | 'Pending Regional Approval'
  | 'Approved - Ready to Release'
  | 'Sent to Service / Repair'
  | 'Repair Done & Ready to Release Back'
  | 'In-Transit Discrepancy'
  | 'Scrapped'
  | 'Returned to Supplier'
  | 'Returned to Client'
  | 'Consumed';

export interface SerializedUnit {
  id: string;
  serialNumber: string; // Globally unique Serial Number / Asset ID (e.g., GEN-004, VEH-WP-1234, DRL-2026-001)
  itemId: string;
  itemCode: string;
  itemName: string;
  category: string;
  grnRef?: string;
  poRef?: string;
  receivedDate: string;
  currentLocationType: SerializedUnitLocationType;
  currentLocationId: string; // 'MAIN' for HQ, site.id for Region/Sub-Site, team.id for Team
  currentLocationName: string;
  assignedTeamId?: string | null; // Set when held by a Field Team; explicitly cleared to null on Team Return & Receive to Stock
  status: SerializedUnitStatus;
  inTransitRequestId?: string;
  inTransitToLocationType?: SerializedUnitLocationType;
  inTransitToLocationId?: string;
  inTransitToLocationName?: string;
  unitCost?: number;
  notes?: string;
  registeredBy?: string;
  updatedAt?: string;
  isDeleted?: boolean;
}

export type SerializedAssetStatus = SerializedUnitStatus;
export type SerializedAssetUnit = SerializedUnit;

export interface StockBackup {
  id: string;
  backupNumber: number;
  name: string;
  createdAt: string;
  createdBy: string;
  reason: string;
  itemCount?: number;
  transactionCount?: number;
  stats?: {
    itemCount: number;
    siteCount: number;
    teamCount: number;
    projectCount: number;
    requestCount: number;
    issueCount: number;
    returnCount: number;
    usageCount: number;
    totalMainUnits: number;
  };
  snapshot: {
    items: Item[];
    mainStockEntries: MainStockEntry[];
    stockRequests: StockTransferRequest[];
    teamIssues: TeamIssue[];
    teamReturns: TeamReturn[];
    projectUsages: ProjectMaterialUsage[];
    crossProjectRequests?: CrossProjectOverrideRequest[];
    clientFreeIssues?: ClientFreeIssueEntry[];
    branchReturns: BranchReturn[];
    damagedRestorations?: DamagedStockRestoration[];
    projects: Project[];
    projectTypes?: ProjectType[];
    suppliers?: Supplier[];
    clients?: Client[];
    purchaseOrders?: PurchaseOrder[];
    supplierReturns?: SupplierReturn[];
    serviceRepairs?: ServiceRepairRecord[];
    serializedUnits?: SerializedUnit[];
    serializedAssets?: SerializedUnit[];
    sites: Site[];
    teams: Team[];
    users: User[];
    auditLogs: AuditLogEntry[];
    config: SystemConfig;
    letterheadTemplates?: LetterheadTemplate[];
    digitalSignatures?: DigitalSignature[];
  };
}

export interface FlushMeta {
  flushId: string;
  flushedAt: string;
  flushedAtMs: number;
  flushedBy: string;
  backupNumber: number;
}

export interface RestoreMeta {
  restoreId: string;
  restoredAt: string;
  restoredAtMs: number;
  restoredBy: string;
  backupId: string;
  backupNumber: number;
  backupName: string;
}

export interface RecycleBinItem {
  id: string;
  type: RecycleEntityType;
  title: string;
  subtitle: string;
  deletedAt: string;
  deletedBy: string;
  originalData: Item | Site | User | Team | Project;
}

export interface AuditLogEntry {
  id: string;
  timestamp: string;
  action: AuditAction;
  referenceNo: string;
  siteName: string;
  performedBy: string;
  details: string;
  itemCode?: string;
  quantityChanged?: number;
}

export interface TeamInHandBalanceItem {
  itemId: string;
  itemCode: string;
  itemName: string;
  unit: string;
  totalIssued: number;
  totalReturned: number;
  totalUsedInProjects: number;
  totalWastageInProjects?: number;
  currentInHand: number;
  lastIssuedDate: string;
  siteId?: string;
  siteName?: string;
  isStockToReturn?: boolean;
  stockToReturnLabel?: string; // e.g. "Stock to Return - [Site Name]"
}

export interface TeamSiteStockBreakdown {
  siteId: string;
  siteName: string;
  isCurrentAssignedSite: boolean;
  isStockToReturn: boolean;
  sectionLabel: string; // e.g. "Stock to Return - [Site Name]" or "[Site Name] — Active Site Stock"
  items: TeamInHandBalanceItem[];
  totalIssued: number;
  totalReturned: number;
  totalUsedInProjects: number;
  totalWastageInProjects: number;
  totalUnitsHeld: number;
  distinctItemsCount: number;
}

export interface TeamInHandSummary {
  team: Team;
  site: Site;
  /** Strictly the items issued & usable at the team's currently assigned site (or requested filterSiteId) */
  items: TeamInHandBalanceItem[];
  /** Usable units held at the team's currently assigned site (or requested filterSiteId) */
  totalUnitsHeld: number;
  /** Distinct items held at the team's currently assigned site (or requested filterSiteId) */
  distinctItemsCount: number;
  /** Separate site-by-site stock groups belonging to previous site(s) that must be returned ("Stock to Return - [Site Name]") */
  previousSitesStockToReturn?: TeamSiteStockBreakdown[];
  /** Total unreturned units across previous site(s) ("Stock to Return") */
  totalUnitsToReturnFromPreviousSites?: number;
  /** Distinct unreturned items count across previous site(s) */
  distinctItemsToReturnCount?: number;
  /** All site breakdowns (Current Assigned Site + Previous Sites) kept strictly separated by site */
  siteBreakdowns?: TeamSiteStockBreakdown[];
}

export type DocumentFormatGroupId =
  | 'REQUISITION_ISSUE_USAGE'
  | 'RECEIPT_RETURN_FOC'
  | 'PURCHASE_ORDER'
  | 'SUPPLIER_RETURN_DEBIT_NOTE';

export type FormatRenderMode =
  | 'smart_reconstructed'
  | 'uploaded_header_banner'
  | 'full_page_stationery';

export type FormatGridStyle =
  | 'classic_bordered'
  | 'modern_corporate'
  | 'minimal_iso';

export interface SectionFormatConfig {
  groupId: DocumentFormatGroupId;
  groupName: string;
  isCustomUploaded: boolean;
  uploadedFileName?: string;
  uploadedFileType?: 'image' | 'pdf';
  uploadedFileDataUrl?: string; // Optimized full page preview image data URL
  uploadedHeaderBannerDataUrl?: string; // Cropped top header banner image data URL
  headerCropHeightPercent?: number; // Default 20 (%)
  renderMode: FormatRenderMode;
  gridStyle: FormatGridStyle;
  accentColor: string;
  formRefCode: string;
  customMainTitle?: string;
  showMetadataThreeBox: boolean;
  showIsoRevisionFooter: boolean;
  // Custom Table Column Header Labels
  colItemNoLabel: string;
  colDescriptionLabel: string;
  colUnitLabel: string;
  colQtyLabel: string;
  colSecondaryLabel: string;
  colRemarksLabel: string;
  // Custom Sign-Off Labels
  signPreparedLabel: string;
  signApprovedLabel: string;
  signThirdLabel: string;
  // Optional per-category signer overrides (falls back to master LetterheadTemplate signers when empty)
  signPreparedName?: string;
  signPreparedDesignation?: string;
  signPreparedDepartment?: string;
  signApprovedName?: string;
  signApprovedDesignation?: string;
  signApprovedDepartment?: string;
  signThirdName?: string;
  termsAndConditionsText?: string;
  linkedToGroupId?: DocumentFormatGroupId | '';
  extractedSummary?: string;
  updatedAt: string;
}

export interface LetterheadTemplate {
  id: string;
  templateName: string;
  companyName: string;
  subtitle: string;
  tel: string;
  fax: string;
  email: string;
  address: string;
  logoText: string;
  logoType?: 'text' | 'image';
  logoImage?: string;
  designeePrepared: string;
  designeeApproved: string;
  departmentPrepared: string;
  departmentApproved: string;
  issueNo: string;
  revisionNo: string;
  reviewedBy: string;
  approvedBy: string;
  preparedBy?: string;
  paperSize?: string;
  orientation?: string;
  sectionFormats?: Partial<Record<DocumentFormatGroupId, SectionFormatConfig>>;
  updatedAt?: string;
}

export interface DigitalSignature {
  id: string;
  name: string;
  role: string;
  department: string;
  signatureDataUrl: string;
  createdAt: string;
  updatedAt?: string;
}

export interface Supplier {
  id: string;
  name: string;
  contactPerson?: string;
  email: string;
  phone: string;
  address?: string;
  businessRegNo?: string;
  paymentTerms?: string;
  category?: string;
  suppliedItemIds?: string[]; // Master catalog item IDs supplied by this vendor
  notes?: string;
  createdAt: string;
  updatedAt?: string;
  isDeleted?: boolean;
  deletedAt?: string;
  deletedBy?: string;
}

export interface GoodsReceiptRecord {
  id: string;
  grnNumber: string; // e.g. GRN-PO-2026-0001-1
  receiptDate: string;
  receivedBy: string;
  deliveryNoteNo?: string;
  notes?: string;
  itemsReceived: Array<{
    itemId: string;
    itemCode: string;
    itemName: string;
    quantityReceived: number;
    serialNumber?: string;
    unit: string;
  }>;
}

export interface PurchaseOrderItem {
  itemId: string;
  itemCode: string;
  itemName: string;
  category?: string;
  unit: string;
  quantity: number;
  receivedQuantity?: number; // total accumulated units received across all batches
  unitPrice: number;
  lineTotal: number;
  notes?: string;
}

export type PurchaseOrderStatus =
  | 'Draft'
  | 'Order Sent'
  | 'Partially Received'
  | 'Received into Main Stock'
  | 'Cancelled';

export interface PurchaseOrder {
  id: string;
  poNumber: string;
  supplierId: string;
  supplierName: string;
  supplierEmail: string;
  supplierPhone: string;
  supplierAddress?: string;
  supplierTaxNo?: string;
  orderDate: string;
  expectedDeliveryDate: string;
  deliveryLocation: string;
  paymentTerms: string;
  status: PurchaseOrderStatus;
  items: PurchaseOrderItem[];
  subtotal: number;
  discountAmount?: number;
  taxableAmount?: number;
  taxRatePercent?: number;
  taxAmount?: number;
  grandTotal: number;
  currencySymbol?: string; // Snapshot of workspace currency symbol at PO creation
  notes?: string;
  preparedBy: string;
  approvedBy?: string;
  reservedProjectId?: string;
  reservedProjectName?: string;
  receivedDate?: string;
  receivedBy?: string;
  receiptHistory?: GoodsReceiptRecord[];
  closedNotes?: string;
  createdAt: string;
  updatedAt?: string;
  isDeleted?: boolean;
  deletedAt?: string;
  deletedBy?: string;
}

export type ReturnReasonCategory =
  | 'Damaged Goods / In Transit'
  | 'Sub-standard / Quality Failure'
  | 'Incorrect Specification / Wrong Grade'
  | 'Excess Delivered'
  | 'Expired / Hardened Material'
  | 'Defective / Failed Lab Test'
  | 'Other';

export type SupplierReturnStatus =
  | 'Draft'
  | 'Dispatched to Supplier'
  | 'Debit Note Settled'
  | 'Replacement Stock Received'
  | 'Cancelled';

export type SettlementType = 'Debit Note / Refund Credit' | 'Replacement Material';

export interface SupplierReturnItem {
  itemId: string;
  itemCode: string;
  itemName: string;
  category?: string;
  unit: string;
  quantity: number;
  unitCost: number;
  totalCost: number;
  reasonCategory: ReturnReasonCategory;
  defectRemarks?: string;
  batchNo?: string;
  serialNumbers?: string[];
}

export interface SupplierReturn {
  id: string;
  rtvNumber: string; // e.g. RTV-2026-0001
  supplierId: string;
  supplierName: string;
  supplierContactPerson?: string;
  supplierEmail?: string;
  supplierPhone?: string;
  supplierAddress?: string;
  supplierTaxNo?: string;
  locationType: 'Main Stock' | 'Site Stock';
  siteId?: string;
  siteName?: string;
  poReference?: string;
  returnDate: string;
  expectedSettlementDate?: string;
  status: SupplierReturnStatus;
  items: SupplierReturnItem[];
  subtotal: number;
  taxAmount?: number;
  grandTotal: number; // Total debit note value
  settlementType: SettlementType;
  gatePassNo?: string;
  transporterName?: string;
  vehicleNo?: string;
  driverContact?: string;
  notes?: string;
  preparedBy: string;
  approvedBy?: string;
  dispatchedDate?: string;
  dispatchedBy?: string;
  settledDate?: string;
  settledBy?: string;
  settlementRef?: string; // Credit note # or Replacement GRN #
  settlementNotes?: string;
  createdAt: string;
  updatedAt?: string;
  isDeleted?: boolean;
  deletedAt?: string;
  deletedBy?: string;
}
// ------------------ SAAS MULTI-TENANT & SUBSCRIPTION TYPES ------------------
export type TenantPlan = 'free_trial' | 'pro_monthly' | 'pro_annual';
export type TenantSubscriptionStatus = 'trialing' | 'active' | 'past_due' | 'canceled';

export interface LandingVideoTab {
  id: string;
  tabName: string;
  youtubeUrl: string;
  subtitle?: string;
  createdAt?: string;
}

export const DEFAULT_LANDING_VIDEOS: LandingVideoTab[] = [
  {
    id: 'vid-introduction',
    tabName: 'Introduction',
    youtubeUrl: 'https://www.youtube.com/watch?v=XlwzxdTIwjQ',
    subtitle: 'Complete Walkthrough of ApexStox & Site Operations',
  },
  {
    id: 'vid-workflow',
    tabName: 'Work Flow',
    youtubeUrl: '',
    subtitle: 'Step-by-Step Stock Issue, Field Usage & Branch Return Flow',
  },
];

export interface TutorialVideoItem {
  id: string;
  title: string;
  videoUrl: string;
  subtitle?: string;
  createdAt?: string;
}

export type TestimonialStatus = 'pending' | 'approved' | 'rejected';

export interface LandingTestimonial {
  id: string;
  authorName: string;
  roleTitle: string;
  companyName: string;
  industry: string;
  location?: string;
  rating: number; // 1 to 5
  quote: string;
  status: TestimonialStatus;
  featured?: boolean;
  isDefaultSeed?: boolean;
  submittedByTenantId?: string;
  submittedByEmail?: string;
  submittedAt: string;
  reviewedAt?: string;
  reviewedBy?: string;
}

export const DEFAULT_LANDING_TESTIMONIALS: LandingTestimonial[] = [
  {
    id: 'tst-seed-1',
    authorName: 'Roshan Perera',
    roleTitle: 'Head of FTTH Operations',
    companyName: 'LankaFiber Engineering (Pvt) Ltd',
    industry: 'Telecom & FTTH Fiber',
    location: 'Colombo, Sri Lanka',
    rating: 5,
    quote:
      'Managing client-supplied FOC cable drums, drop wires, and ONTs across 9 regional yards used to take two full days of Excel reconciliation every week. With ApexStox, our 5-stage FOC ledger and team-level wastage tracking cut month-end reconciliation down to 20 minutes.',
    status: 'approved',
    featured: true,
    isDefaultSeed: true,
    submittedAt: '2026-01-14T08:30:00.000Z',
    reviewedAt: '2026-01-14T09:00:00.000Z',
    reviewedBy: 'ApexStox Master Admin',
  },
  {
    id: 'tst-seed-2',
    authorName: 'Tariq Al-Mansoori',
    roleTitle: 'Project Controls Director',
    companyName: 'Al-Noor Civil & MEP Contracting LLC',
    industry: 'Civil Construction & EPC',
    location: 'Dubai, UAE',
    rating: 5,
    quote:
      'The 3-tier branch transfer workflow from our Central HQ store to regional yards and sub-sites eliminated unrecorded material leaks across our Dubai developments. Every transfer, crew dispatch, and return generates clean ISO 9001:2015 PDF vouchers with our company letterhead automatically.',
    status: 'approved',
    featured: true,
    isDefaultSeed: true,
    submittedAt: '2026-01-22T10:15:00.000Z',
    reviewedAt: '2026-01-22T11:00:00.000Z',
    reviewedBy: 'ApexStox Master Admin',
  },
  {
    id: 'tst-seed-3',
    authorName: 'Khalid Al-Harthi',
    roleTitle: 'Procurement & Warehouse Manager',
    companyName: 'GulfGrid Solar & Power Engineering',
    industry: 'Solar PV & Electrical MEP',
    location: 'Muscat, Oman',
    rating: 5,
    quote:
      'Tracking serialized inverters, testing meters, and power tools sent out for servicing across Muscat and Sohar was our biggest headache. Now we see every serial number, repair status, and crew custody balance live on mobile and desktop without paying extra per user.',
    status: 'approved',
    featured: false,
    isDefaultSeed: true,
    submittedAt: '2026-02-05T06:45:00.000Z',
    reviewedAt: '2026-02-05T07:10:00.000Z',
    reviewedBy: 'ApexStox Master Admin',
  },
  {
    id: 'tst-seed-4',
    authorName: 'Michael Carter',
    roleTitle: 'Regional Operations Director',
    companyName: 'SummitLine Utility Contractors Inc.',
    industry: 'Water Pipeline & Utilities',
    location: 'Austin, TX, USA',
    rating: 5,
    quote:
      'When we reassign a field crew from one municipal job site to another, ApexStox keeps their previous site stock strictly separated until it is returned. That single control saved us from mixing client-owned materials between contracts and simplified every QA audit.',
    status: 'approved',
    featured: false,
    isDefaultSeed: true,
    submittedAt: '2026-02-18T11:20:00.000Z',
    reviewedAt: '2026-02-18T12:00:00.000Z',
    reviewedBy: 'ApexStox Master Admin',
  },
];

export function normalizeLandingTestimonials(raw?: unknown): LandingTestimonial[] {
  if (!Array.isArray(raw)) return [];
  const out: LandingTestimonial[] = [];
  const seen = new Set<string>();
  for (const item of raw) {
    if (!item || typeof item !== 'object') continue;
    const rec = item as Partial<LandingTestimonial>;
    const id = typeof rec.id === 'string' && rec.id.trim() ? rec.id.trim() : '';
    const authorName = typeof rec.authorName === 'string' ? rec.authorName.trim() : '';
    const companyName = typeof rec.companyName === 'string' ? rec.companyName.trim() : '';
    const quote = typeof rec.quote === 'string' ? rec.quote.trim() : '';
    if (!id || !authorName || !companyName || !quote || seen.has(id)) continue;
    seen.add(id);
    const status: TestimonialStatus =
      rec.status === 'approved' || rec.status === 'rejected' || rec.status === 'pending'
        ? rec.status
        : 'pending';
    const ratingNum = typeof rec.rating === 'number' && !Number.isNaN(rec.rating) ? Math.round(rec.rating) : 5;
    out.push({
      id,
      authorName: authorName.slice(0, 80),
      roleTitle: (typeof rec.roleTitle === 'string' ? rec.roleTitle.trim() : 'Operations Lead').slice(0, 80),
      companyName: companyName.slice(0, 100),
      industry: (typeof rec.industry === 'string' && rec.industry.trim() ? rec.industry.trim() : 'Multi-Site Contracting').slice(0, 60),
      location: typeof rec.location === 'string' && rec.location.trim() ? rec.location.trim().slice(0, 60) : undefined,
      rating: Math.min(5, Math.max(1, ratingNum)),
      quote: quote.slice(0, 600),
      status,
      featured: Boolean(rec.featured),
      isDefaultSeed: Boolean(rec.isDefaultSeed),
      submittedByTenantId:
        typeof rec.submittedByTenantId === 'string' && rec.submittedByTenantId.trim()
          ? rec.submittedByTenantId.trim().slice(0, 100)
          : undefined,
      submittedByEmail:
        typeof rec.submittedByEmail === 'string' && rec.submittedByEmail.trim()
          ? rec.submittedByEmail.trim().slice(0, 120)
          : undefined,
      submittedAt:
        typeof rec.submittedAt === 'string' && rec.submittedAt.trim()
          ? rec.submittedAt.trim()
          : new Date().toISOString(),
      reviewedAt: typeof rec.reviewedAt === 'string' && rec.reviewedAt.trim() ? rec.reviewedAt.trim() : undefined,
      reviewedBy: typeof rec.reviewedBy === 'string' && rec.reviewedBy.trim() ? rec.reviewedBy.trim().slice(0, 80) : undefined,
    });
  }
  return out;
}

export interface PlatformPricingConfig {
  monthlyPrice: number; // e.g. 19.90
  annualPrice: number; // e.g. 189.00
  trialDays: number; // e.g. 7
  includedSiteBranches?: number; // e.g. 20 regional site branches included (+ Central HQ Warehouse)
  extraSiteMonthlyPrice?: number; // e.g. 10.00 USD/month per additional site branch
  currency: string; // 'USD'
  currencySymbol: string; // '$'
  monthlyPlanName?: string; // 'Pro Monthly'
  annualPlanName?: string; // 'Pro Annual'
  trialPlanName?: string; // '7-Day Free Trial'
  landingVideos?: LandingVideoTab[];
  tutorialVideos?: TutorialVideoItem[];
  landingTestimonials?: LandingTestimonial[];
  // Global SaaS Bank Transfer & LankaQR Settings (synced via Firebase RTDB across all tenants)
  bankName?: string;
  bankAccountName?: string;
  bankAccountNumber?: string;
  bankBranchSwift?: string;
  bankQrImage?: string;
  usdToLkrRate?: number;
  bankUpdatedAt?: string;
  updatedAt?: string;
}

export const DEFAULT_PLATFORM_PRICING: PlatformPricingConfig = {
  monthlyPrice: 19.90,
  annualPrice: 189.00,
  trialDays: 7,
  includedSiteBranches: 20,
  extraSiteMonthlyPrice: 10.00,
  currency: 'USD',
  currencySymbol: '$',
  monthlyPlanName: 'Pro Monthly',
  annualPlanName: 'Pro Annual',
  trialPlanName: '7-Day Free Trial',
  landingVideos: DEFAULT_LANDING_VIDEOS,
  tutorialVideos: [],
  landingTestimonials: DEFAULT_LANDING_TESTIMONIALS,
};

export function resolveGlobalBankConfig(
  platformPricing?: Partial<PlatformPricingConfig> | null,
  tenantConfig?: {
    bankName?: string;
    bankAccountName?: string;
    bankAccountNumber?: string;
    bankBranchSwift?: string;
    bankQrImage?: string;
    usdToLkrRate?: number;
  } | null
) {
  let masterLocal: Record<string, any> | null = null;
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      const raw = window.localStorage.getItem('apex_master_bank_config_v1');
      masterLocal = raw ? JSON.parse(raw) : null;
    }
  } catch {
    masterLocal = null;
  }

  const hasCloudBank = Boolean(
    platformPricing?.bankUpdatedAt ||
      platformPricing?.bankName ||
      platformPricing?.bankAccountNumber ||
      platformPricing?.bankQrImage
  );

  const bankName =
    (hasCloudBank ? platformPricing?.bankName : undefined) ||
    masterLocal?.bankName ||
    tenantConfig?.bankName ||
    'Commercial Bank PLC / Sampath Bank';

  const bankAccountName =
    (hasCloudBank ? platformPricing?.bankAccountName : undefined) ||
    masterLocal?.bankAccountName ||
    tenantConfig?.bankAccountName ||
    'Apex Developer (Pvt) Ltd';

  const bankAccountNumber =
    (hasCloudBank ? platformPricing?.bankAccountNumber : undefined) ||
    masterLocal?.bankAccountNumber ||
    tenantConfig?.bankAccountNumber ||
    '1000 4829 5012';

  const bankBranchSwift =
    (hasCloudBank ? platformPricing?.bankBranchSwift : undefined) ||
    masterLocal?.bankBranchSwift ||
    tenantConfig?.bankBranchSwift ||
    'Mulleriyawa Branch / CCBLLKLX';

  const bankQrImage = hasCloudBank
    ? platformPricing?.bankQrImage || ''
    : masterLocal?.bankQrImage || tenantConfig?.bankQrImage || '';

  const usdToLkrRate =
    (hasCloudBank && typeof platformPricing?.usdToLkrRate === 'number' && platformPricing.usdToLkrRate > 0
      ? platformPricing.usdToLkrRate
      : undefined) ||
    (typeof masterLocal?.usdToLkrRate === 'number' && masterLocal.usdToLkrRate > 0
      ? masterLocal.usdToLkrRate
      : undefined) ||
    (typeof tenantConfig?.usdToLkrRate === 'number' && tenantConfig.usdToLkrRate > 0
      ? tenantConfig.usdToLkrRate
      : undefined) ||
    300;

  return {
    bankName,
    bankAccountName,
    bankAccountNumber,
    bankBranchSwift,
    bankQrImage,
    usdToLkrRate,
    hasCloudBank,
  };
}

export function computePlatformPricingMetrics(raw?: Partial<PlatformPricingConfig> | null) {
  const monthlyPrice =
    typeof raw?.monthlyPrice === 'number' && !Number.isNaN(raw.monthlyPrice) && raw.monthlyPrice > 0
      ? Number(raw.monthlyPrice)
      : DEFAULT_PLATFORM_PRICING.monthlyPrice;
  const annualPrice =
    typeof raw?.annualPrice === 'number' && !Number.isNaN(raw.annualPrice) && raw.annualPrice > 0
      ? Number(raw.annualPrice)
      : DEFAULT_PLATFORM_PRICING.annualPrice;
  const trialDays =
    typeof raw?.trialDays === 'number' && !Number.isNaN(raw.trialDays) && raw.trialDays >= 1
      ? Math.round(raw.trialDays)
      : DEFAULT_PLATFORM_PRICING.trialDays;
  const includedSiteBranches =
    typeof raw?.includedSiteBranches === 'number' &&
    !Number.isNaN(raw.includedSiteBranches) &&
    raw.includedSiteBranches >= 1
      ? Math.min(500, Math.max(1, Math.round(raw.includedSiteBranches)))
      : DEFAULT_PLATFORM_PRICING.includedSiteBranches || 20;
  const extraSiteMonthlyPrice =
    typeof raw?.extraSiteMonthlyPrice === 'number' &&
    !Number.isNaN(raw.extraSiteMonthlyPrice) &&
    raw.extraSiteMonthlyPrice >= 0
      ? Number(Number(raw.extraSiteMonthlyPrice).toFixed(2))
      : DEFAULT_PLATFORM_PRICING.extraSiteMonthlyPrice ?? 10.00;
  const extraSiteAnnualPrice = Number((extraSiteMonthlyPrice * 12).toFixed(2));
  const currency = raw?.currency || DEFAULT_PLATFORM_PRICING.currency;
  const currencySymbol = raw?.currencySymbol || DEFAULT_PLATFORM_PRICING.currencySymbol;
  const monthlyPlanName = raw?.monthlyPlanName || DEFAULT_PLATFORM_PRICING.monthlyPlanName || 'Pro Monthly';
  const annualPlanName = raw?.annualPlanName || DEFAULT_PLATFORM_PRICING.annualPlanName || 'Pro Annual';
  const trialPlanName = raw?.trialPlanName || `${trialDays}-Day Free Trial`;

  const annualMonthlyEquivalent = Number((annualPrice / 12).toFixed(2));
  const fullYearAtMonthlyRate = Number((monthlyPrice * 12).toFixed(2));
  const annualSavingsAmount = Math.max(0, Number((fullYearAtMonthlyRate - annualPrice).toFixed(2)));
  const annualSavingsPercent =
    fullYearAtMonthlyRate > 0
      ? Math.max(0, Math.round(((fullYearAtMonthlyRate - annualPrice) / fullYearAtMonthlyRate) * 100))
      : 0;

  const formatPrice = (val: number, forceDecimals = true) => {
    if (!forceDecimals && Number.isInteger(val)) {
      return val.toString();
    }
    return val.toFixed(2);
  };

  return {
    monthlyPrice,
    annualPrice,
    trialDays,
    includedSiteBranches,
    extraSiteMonthlyPrice,
    extraSiteAnnualPrice,
    currency,
    currencySymbol,
    monthlyPlanName,
    annualPlanName,
    trialPlanName,
    annualMonthlyEquivalent,
    fullYearAtMonthlyRate,
    annualSavingsAmount,
    annualSavingsPercent,
    monthlyPriceFormatted: formatPrice(monthlyPrice, true),
    annualPriceFormatted: formatPrice(annualPrice, true),
    annualPriceClean: formatPrice(annualPrice, false),
    annualMonthlyEquivalentFormatted: formatPrice(annualMonthlyEquivalent, true),
    annualSavingsFormatted: formatPrice(annualSavingsAmount, true),
    extraSiteMonthlyPriceFormatted: formatPrice(extraSiteMonthlyPrice, true),
    extraSiteMonthlyPriceClean: formatPrice(extraSiteMonthlyPrice, false),
    extraSiteAnnualPriceFormatted: formatPrice(extraSiteAnnualPrice, true),
    extraSiteAnnualPriceClean: formatPrice(extraSiteAnnualPrice, false),
  };
}

export function extractYouTubeVideoInfo(rawUrl?: string | null): {
  videoId: string;
  embedUrl: string;
  thumbnailUrl: string;
  fallbackThumbnailUrl: string;
} | null {
  const input = (rawUrl || '').trim();
  if (!input) return null;

  let videoId = '';

  // Direct 11-character YouTube ID
  if (/^[a-zA-Z0-9_-]{11}$/.test(input)) {
    videoId = input;
  } else {
    try {
      const urlToParse = /^https?:\/\//i.test(input) ? input : `https://${input}`;
      const parsed = new URL(urlToParse);
      const host = parsed.hostname.replace(/^www\./i, '').toLowerCase();

      if (host === 'youtu.be') {
        const seg = parsed.pathname.split('/').filter(Boolean)[0];
        if (seg && /^[a-zA-Z0-9_-]{11}$/.test(seg)) videoId = seg;
      } else if (host.endsWith('youtube.com') || host.endsWith('youtube-nocookie.com')) {
        const vParam = parsed.searchParams.get('v');
        if (vParam && /^[a-zA-Z0-9_-]{11}$/.test(vParam)) {
          videoId = vParam;
        } else {
          const parts = parsed.pathname.split('/').filter(Boolean);
          const markerIdx = parts.findIndex((p) => ['embed', 'shorts', 'live', 'v'].includes(p));
          if (markerIdx !== -1 && parts[markerIdx + 1] && /^[a-zA-Z0-9_-]{11}$/.test(parts[markerIdx + 1])) {
            videoId = parts[markerIdx + 1];
          }
        }
      }
    } catch {
      // Fallback regex extraction for non-standard pasted strings
    }

    if (!videoId) {
      const regexMatch = input.match(/(?:youtube\.com\/(?:watch\?.*?v=|embed\/|shorts\/|live\/|v\/)|youtu\.be\/)([a-zA-Z0-9_-]{11})/);
      if (regexMatch?.[1]) {
        videoId = regexMatch[1];
      }
    }
  }

  if (!videoId) return null;

  return {
    videoId,
    embedUrl: `https://www.youtube.com/embed/${videoId}?autoplay=1&rel=0&modestbranding=1&playsinline=1&enablejsapi=1`,
    thumbnailUrl: `https://i.ytimg.com/vi/${videoId}/maxresdefault.jpg`,
    fallbackThumbnailUrl: `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`,
  };
}

export function normalizeLandingVideos(raw?: unknown): LandingVideoTab[] {
  let list: LandingVideoTab[] = [];

  if (Array.isArray(raw)) {
    list = raw.filter(Boolean) as LandingVideoTab[];
  } else if (raw && typeof raw === 'object') {
    list = Object.values(raw as Record<string, LandingVideoTab>).filter(Boolean);
  }

  const cleaned = list
    .map((item, idx) => ({
      id: typeof item?.id === 'string' && item.id.trim() ? item.id.trim() : `vid-custom-${idx + 1}`,
      tabName: typeof item?.tabName === 'string' && item.tabName.trim() ? item.tabName.trim() : `Video ${idx + 1}`,
      youtubeUrl: typeof item?.youtubeUrl === 'string' ? item.youtubeUrl.trim() : '',
      subtitle: typeof item?.subtitle === 'string' ? item.subtitle.trim() : '',
      createdAt: item?.createdAt,
    }))
    .filter((item) => Boolean(item.tabName));

  if (cleaned.length === 0) {
    return DEFAULT_LANDING_VIDEOS.map((v) => ({ ...v }));
  }

  return cleaned;
}

export function normalizeTutorialVideos(raw?: unknown): TutorialVideoItem[] {
  let list: TutorialVideoItem[] = [];

  if (Array.isArray(raw)) {
    list = raw.filter(Boolean) as TutorialVideoItem[];
  } else if (raw && typeof raw === 'object') {
    list = Object.values(raw as Record<string, TutorialVideoItem>).filter(Boolean);
  }

  return list
    .map((item, idx) => ({
      id: typeof item?.id === 'string' && item.id.trim() ? item.id.trim() : `tut-${idx + 1}`,
      title: typeof item?.title === 'string' && item.title.trim() ? item.title.trim() : `Tutorial ${idx + 1}`,
      videoUrl: typeof item?.videoUrl === 'string' ? item.videoUrl.trim() : '',
      subtitle: typeof item?.subtitle === 'string' ? item.subtitle.trim() : '',
      createdAt: item?.createdAt,
    }))
    .filter((item) => Boolean(item.title));
}

export function resolveTutorialVideoSource(rawUrl?: string | null): {
  kind: 'iframe' | 'video' | 'invalid';
  provider: string;
  embedUrl: string;
  directUrl: string;
  thumbnailUrl?: string;
} {
  const input = (rawUrl || '').trim();
  if (!input) {
    return { kind: 'invalid', provider: 'None', embedUrl: '', directUrl: '' };
  }

  const yt = extractYouTubeVideoInfo(input);
  if (yt) {
    return {
      kind: 'iframe',
      provider: 'YouTube',
      embedUrl: yt.embedUrl,
      directUrl: /^https?:\/\//i.test(input) ? input : `https://www.youtube.com/watch?v=${yt.videoId}`,
      thumbnailUrl: yt.fallbackThumbnailUrl,
    };
  }

  const normalizedUrl = /^https?:\/\//i.test(input) ? input : `https://${input}`;

  try {
    const parsed = new URL(normalizedUrl);
    const host = parsed.hostname.replace(/^www\./i, '').toLowerCase();

    // Vimeo
    if (host.endsWith('vimeo.com')) {
      const match = parsed.pathname.match(/\/(\d+)/);
      if (match?.[1]) {
        return {
          kind: 'iframe',
          provider: 'Vimeo',
          embedUrl: `https://player.vimeo.com/video/${match[1]}?autoplay=1&api=1`,
          directUrl: normalizedUrl,
        };
      }
    }

    // Google Drive preview
    if (host === 'drive.google.com') {
      const fileMatch = parsed.pathname.match(/\/file\/d\/([^/]+)/);
      const idParam = parsed.searchParams.get('id');
      const fileId = fileMatch?.[1] || idParam;
      if (fileId) {
        return {
          kind: 'iframe',
          provider: 'Google Drive',
          embedUrl: `https://drive.google.com/file/d/${fileId}/preview`,
          directUrl: normalizedUrl,
        };
      }
    }

    // Direct HTML5 video file
    if (/\.(mp4|webm|ogg|mov)(\?.*)?$/i.test(parsed.pathname)) {
      return {
        kind: 'video',
        provider: 'Direct Video',
        embedUrl: normalizedUrl,
        directUrl: normalizedUrl,
      };
    }

    // Generic embeddable HTTPS video link
    return {
      kind: 'iframe',
      provider: 'Web Video',
      embedUrl: normalizedUrl,
      directUrl: normalizedUrl,
    };
  } catch {
    return { kind: 'invalid', provider: 'Invalid', embedUrl: '', directUrl: input };
  }
}

export interface QueuedSubscription {
  plan: TenantPlan;
  billingCycle: 'monthly' | 'annual';
  scheduledStartDate: string;
  extraSiteSlots?: number;
  notes?: string;
  queuedAt: string;
}

export type SubscriptionPaymentCurrency = 'LKR' | 'USD' | 'EUR' | 'GBP' | 'AUD' | 'SGD';

export interface TenantSubscription {
  plan: TenantPlan;
  status: TenantSubscriptionStatus;
  trialStartedAt: string;
  trialEndsAt: string;
  monthlyPrice: number; // e.g. 19.90
  annualPrice?: number; // e.g. 189.00
  billingCycle?: 'monthly' | 'annual';
  extraSiteSlots?: number; // Additional paid/granted regional site branch slots beyond includedSiteBranches
  currency: string; // 'USD' (Base SaaS pricing currency)
  preferredPaymentCurrency?: SubscriptionPaymentCurrency;
  paymentMethodStatus?: 'pending_setup' | 'active';
  lastBillingDate?: string;
  nextBillingDate?: string;
  pendingBankPayment?: {
    submittedAt: string;
    referenceNo: string;
    amount: number; // Authoritative USD equivalent amount
    currency?: SubscriptionPaymentCurrency | string; // Selected payment currency (e.g. 'LKR', 'USD', 'EUR', 'GBP', 'AUD', 'SGD')
    paidAmount?: number; // Converted amount in the selected payment currency
    exchangeRateUsed?: number; // 1 USD -> selected currency rate at submission
    billingCycle: 'monthly' | 'annual';
    extraSiteSlotsRequested?: number;
    paymentType?: 'full_plan' | 'extra_site_addon';
    addedExtraSiteSlots?: number;
    proratedDays?: number;
    totalPeriodDays?: number;
    notes?: string;
    slipName?: string;
    slipFileName?: string;
    bankName?: string;
    planRequested?: 'pro_monthly' | 'pro_annual';
    status: 'pending' | 'approved' | 'rejected';
    approvedAt?: string;
  };
  pendingProratedAddon?: {
    checkoutId: string;
    targetExtraSiteSlots: number;
    addedExtraSiteSlots: number;
    billingCycle: 'monthly' | 'annual';
    proratedDays: number;
    totalPeriodDays: number;
    usdAmount: number;
    lkrAmount: number;
    selectedCurrency: SubscriptionPaymentCurrency;
    selectedCurrencyAmount: number;
    fxRateToSelectedCurrency: number;
    usdToLkrRate: number;
    checkoutUrl?: string | null;
    createdAt: string;
  };
  lastProcessedAddonCheckoutId?: string;
  queuedSubscription?: QueuedSubscription;
  // Payments.lk Auto-Renewing Subscription Integration Metadata
  paymentsLkSubscriptionId?: string;
  paymentsLkCustomerId?: string;
  paymentsLkPriceId?: string;
  paymentsLkMode?: 'test' | 'live';
  paymentsLkStatus?: string;
  autoRenew?: boolean;
  cancelAtPeriodEnd?: boolean;
  lastLkrAmountCharged?: number;
  lastUsdToLkrRate?: number;
  lastPaymentCurrency?: SubscriptionPaymentCurrency | string;
  lastPaymentCurrencyAmount?: number;
  lastPaymentFxRate?: number;
  lastInvoiceId?: string;
  lastWebhookEventId?: string;
}

export interface ProratedExtraSiteCalculation {
  isEligible: boolean;
  billingCycle: 'monthly' | 'annual';
  currentExtraSlots: number;
  targetExtraSlots: number;
  addedSlots: number;
  periodStartIso: string;
  periodEndIso: string;
  totalPeriodDays: number;
  remainingDays: number;
  remainingMonthsApprox: number;
  remainingRatio: number;
  fullCyclePerSlotUsd: number;
  proratedPerSlotUsd: number;
  proratedTotalUsd: number;
  fullCycleTotalWithNewSlotsUsd: number;
}

export function computeProratedExtraSiteAddon(
  sub: TenantSubscription | undefined | null,
  pricing: Partial<PlatformPricingConfig> | null | undefined,
  targetBillingCycle: 'monthly' | 'annual',
  targetExtraSlots: number,
  nowMs: number = Date.now()
): ProratedExtraSiteCalculation {
  const metrics = computePlatformPricingMetrics(pricing);
  const currentCycle: 'monthly' | 'annual' =
    sub?.plan === 'pro_annual' || sub?.billingCycle === 'annual' ? 'annual' : 'monthly';
  const currentExtraSlots = Math.max(0, Math.round(Number(sub?.extraSiteSlots || 0)));
  const resolvedTargetSlots = Math.max(0, Math.min(500, Math.round(Number(targetExtraSlots || 0))));
  const addedSlots = Math.max(0, resolvedTargetSlots - currentExtraSlots);

  const fullCyclePerSlotUsd =
    targetBillingCycle === 'annual' ? metrics.extraSiteAnnualPrice : metrics.extraSiteMonthlyPrice;
  const baseUsd = targetBillingCycle === 'annual' ? metrics.annualPrice : metrics.monthlyPrice;
  const fullCycleTotalWithNewSlotsUsd = Number(
    (baseUsd + resolvedTargetSlots * fullCyclePerSlotUsd).toFixed(2)
  );

  const isActivePaidPlan =
    Boolean(sub) &&
    sub?.status === 'active' &&
    (sub?.plan === 'pro_monthly' || sub?.plan === 'pro_annual');

  const endIso = sub?.nextBillingDate || sub?.trialEndsAt || '';
  const endMs = endIso ? new Date(endIso).getTime() : NaN;
  const isPeriodActive = Number.isFinite(endMs) && endMs > nowMs;
  const isSameCycle = targetBillingCycle === currentCycle;

  if (!isActivePaidPlan || !isPeriodActive || !isSameCycle || addedSlots <= 0) {
    const defaultDays = targetBillingCycle === 'annual' ? 365 : 30;
    return {
      isEligible: false,
      billingCycle: targetBillingCycle,
      currentExtraSlots,
      targetExtraSlots: resolvedTargetSlots,
      addedSlots,
      periodStartIso: sub?.lastBillingDate || '',
      periodEndIso: endIso,
      totalPeriodDays: defaultDays,
      remainingDays: 0,
      remainingMonthsApprox: 0,
      remainingRatio: 1,
      fullCyclePerSlotUsd,
      proratedPerSlotUsd: fullCyclePerSlotUsd,
      proratedTotalUsd: Number((addedSlots * fullCyclePerSlotUsd).toFixed(2)),
      fullCycleTotalWithNewSlotsUsd,
    };
  }

  const defaultDays = currentCycle === 'annual' ? 365 : 30;
  const startIso = sub?.lastBillingDate || '';
  const startMs = startIso ? new Date(startIso).getTime() : NaN;
  let totalPeriodDays = defaultDays;
  if (Number.isFinite(startMs) && endMs > startMs) {
    const diffDays = Math.round((endMs - startMs) / 86_400_000);
    if (currentCycle === 'annual' && diffDays >= 360 && diffDays <= 366) {
      totalPeriodDays = diffDays;
    } else if (currentCycle === 'monthly' && diffDays >= 28 && diffDays <= 32) {
      totalPeriodDays = diffDays;
    }
  }

  const remainingDays = Math.min(
    totalPeriodDays,
    Math.max(1, Math.ceil((endMs - nowMs) / 86_400_000))
  );
  const remainingRatio = Math.min(1, Math.max(1 / totalPeriodDays, remainingDays / totalPeriodDays));
  const remainingMonthsApprox =
    currentCycle === 'annual'
      ? Number(((remainingDays / totalPeriodDays) * 12).toFixed(1))
      : Number((remainingDays / totalPeriodDays).toFixed(2));

  const rawProratedPerSlot = fullCyclePerSlotUsd * remainingRatio;
  const proratedPerSlotUsd = Number(rawProratedPerSlot.toFixed(2));
  const rawProratedTotal = addedSlots * fullCyclePerSlotUsd * remainingRatio;
  const proratedTotalUsd = Number(
    Math.max(fullCyclePerSlotUsd > 0 ? 0.1 : 0, rawProratedTotal).toFixed(2)
  );

  return {
    isEligible: true,
    billingCycle: currentCycle,
    currentExtraSlots,
    targetExtraSlots: resolvedTargetSlots,
    addedSlots,
    periodStartIso: startIso || new Date(endMs - totalPeriodDays * 86_400_000).toISOString(),
    periodEndIso: new Date(endMs).toISOString(),
    totalPeriodDays,
    remainingDays,
    remainingMonthsApprox,
    remainingRatio,
    fullCyclePerSlotUsd,
    proratedPerSlotUsd,
    proratedTotalUsd,
    fullCycleTotalWithNewSlotsUsd,
  };
}

export interface TenantBranchQuotaSummary {
  isMasterTenant: boolean;
  includedBranches: number;
  extraSiteSlots: number;
  maxAllowedBranches: number;
  activeBranchCount: number;
  remainingBranchSlots: number;
  isAtLimit: boolean;
  extraSiteMonthlyPrice: number;
  extraSitesMonthlyAddonUsd: number;
  extraSitesAnnualAddonUsd: number;
}

export function getTenantBranchQuotaSummary(
  tenant: Pick<Tenant, 'id' | 'subscription'> | null | undefined,
  sites: Pick<Site, 'isDeleted' | 'isMainWarehouse'>[] | null | undefined,
  pricing?: Partial<PlatformPricingConfig> | null
): TenantBranchQuotaSummary {
  const metrics = computePlatformPricingMetrics(pricing);
  const isMasterTenant = tenant?.id === 'tenant-apex-main';
  const includedBranches = metrics.includedSiteBranches;
  const extraSiteSlots = Math.max(
    0,
    Math.round(Number(tenant?.subscription?.extraSiteSlots || 0))
  );
  const activeBranchCount = Array.isArray(sites)
    ? sites.filter((s) => s && !s.isDeleted && !s.isMainWarehouse).length
    : 0;
  const maxAllowedBranches = isMasterTenant
    ? Number.POSITIVE_INFINITY
    : includedBranches + extraSiteSlots;
  const remainingBranchSlots = isMasterTenant
    ? Number.POSITIVE_INFINITY
    : Math.max(0, maxAllowedBranches - activeBranchCount);

  return {
    isMasterTenant,
    includedBranches,
    extraSiteSlots,
    maxAllowedBranches,
    activeBranchCount,
    remainingBranchSlots,
    isAtLimit: !isMasterTenant && activeBranchCount >= maxAllowedBranches,
    extraSiteMonthlyPrice: metrics.extraSiteMonthlyPrice,
    extraSitesMonthlyAddonUsd: Number((extraSiteSlots * metrics.extraSiteMonthlyPrice).toFixed(2)),
    extraSitesAnnualAddonUsd: Number((extraSiteSlots * metrics.extraSiteAnnualPrice).toFixed(2)),
  };
}

export interface SubscriptionStatusSummary {
  planLabel: string;
  isTrial: boolean;
  isPaidPlan: boolean;
  isCanceled: boolean;
  isExpired: boolean;
  expiryDateIso: string;
  expiryMs: number;
  msRemaining: number;
  daysLeft: number;
  badgeText: string;
  shortDaysLabel: string;
  longDaysLabel: string;
}

export function getSubscriptionStatusSummary(
  sub: TenantSubscription | undefined | null,
  nowMs: number = Date.now()
): SubscriptionStatusSummary {
  if (!sub) {
    return {
      planLabel: 'Free Trial',
      isTrial: true,
      isPaidPlan: false,
      isCanceled: false,
      isExpired: true,
      expiryDateIso: '',
      expiryMs: 0,
      msRemaining: 0,
      daysLeft: 0,
      badgeText: 'Free Trial (Expired)',
      shortDaysLabel: 'Expired',
      longDaysLabel: 'Expired',
    };
  }

  const isCanceled = sub.status === 'canceled';
  const isPaidPlan =
    !isCanceled && (sub.plan === 'pro_annual' || sub.plan === 'pro_monthly');
  const isTrial = !isPaidPlan && !isCanceled;

  const planLabel =
    sub.plan === 'pro_annual'
      ? 'Pro Annual'
      : sub.plan === 'pro_monthly'
      ? 'Pro Monthly'
      : 'Free Trial';

  // Paid plans track billing expiry via nextBillingDate (falling back to trialEndsAt only if missing);
  // Trials track expiry via trialEndsAt (falling back to nextBillingDate if missing).
  const candidatePrimary = isPaidPlan
    ? sub.nextBillingDate || sub.trialEndsAt || ''
    : sub.trialEndsAt || sub.nextBillingDate || '';

  const primaryMs = candidatePrimary ? new Date(candidatePrimary).getTime() : NaN;
  const fallbackIso = isPaidPlan ? sub.trialEndsAt || '' : sub.nextBillingDate || '';
  const fallbackMs = fallbackIso ? new Date(fallbackIso).getTime() : NaN;

  let expiryDateIso = candidatePrimary;
  let expiryMs = primaryMs;

  if (Number.isNaN(expiryMs) && !Number.isNaN(fallbackMs)) {
    expiryDateIso = fallbackIso;
    expiryMs = fallbackMs;
  }

  const msRemaining = Number.isNaN(expiryMs) ? 0 : expiryMs - nowMs;
  const isExpired = !isCanceled && msRemaining <= 0;
  const daysLeft =
    isCanceled || isExpired ? 0 : Math.ceil(msRemaining / (1000 * 60 * 60 * 24));

  const shortDaysLabel = isCanceled
    ? 'Suspended'
    : isExpired
    ? 'Expired'
    : `${daysLeft}d left`;

  const longDaysLabel = isCanceled
    ? 'Suspended'
    : isExpired
    ? 'Expired'
    : `${daysLeft} ${daysLeft === 1 ? 'Day' : 'Days'} Left`;

  const badgeText = `${planLabel} (${shortDaysLabel})`;

  return {
    planLabel,
    isTrial,
    isPaidPlan,
    isCanceled,
    isExpired,
    expiryDateIso,
    expiryMs: Number.isNaN(expiryMs) ? 0 : expiryMs,
    msRemaining,
    daysLeft,
    badgeText,
    shortDaysLabel,
    longDaysLabel,
  };
}

export interface Tenant {
  id: string; // e.g. "tenant-apex-main", "tenant-apex-telecom"
  companyName: string;
  slug: string; // "apex-developer", "apex-telecom"
  industryType?: IndustryType;
  industryLabel?: string;
  contactEmail: string;
  contactPhone?: string;
  currencySymbol: string; // "Rs.", "$", "€"
  country?: string;
  subscription: TenantSubscription;
  createdAt: string;
  ownerUserId: string;
  adminFullName?: string;
  isActive: boolean;
  emailVerified?: boolean;
  emailVerificationCode?: string;
}

export interface TenantRegistrationForm {
  companyName: string;
  slug?: string;
  industryType: IndustryType | '';
  industryLabel?: string;
  adminFullName: string;
  adminEmail: string;
  adminPassword: string;
  contactPhone?: string;
  currencySymbol: string;
  country?: string;
  initialWarehouseName?: string;
}

