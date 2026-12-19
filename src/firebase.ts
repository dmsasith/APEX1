import { initializeApp, getApps, getApp } from 'firebase/app';
import {
  getAuth,
  createUserWithEmailAndPassword,
  signInWithCustomToken,
  onAuthStateChanged,
  sendEmailVerification,
  sendPasswordResetEmail,
  verifyPasswordResetCode,
  confirmPasswordReset,
  applyActionCode,
  reload,
  signOut,
} from 'firebase/auth';
import {
  getDatabase,
  ref,
  onValue,
  set,
  get,
  update,
  runTransaction,
  goOnline,
  DatabaseReference,
  DataSnapshot,
} from 'firebase/database';
import {
  Item,
  StockTransferRequest,
  MainStockEntry,
  Site,
  Team,
  User,
  TeamIssue,
  TeamReturn,
  AuditLogEntry,
  SystemConfig,
  Project,
  ProjectType,
  ProjectMaterialUsage,
  CrossProjectOverrideRequest,
  ClientFreeIssueEntry,
  BranchReturn,
  DamagedStockRestoration,
  StockBackup,
  FlushMeta,
  RestoreMeta,
  LetterheadTemplate,
  DigitalSignature,
  Supplier,
  Client,
  PurchaseOrder,
  SupplierReturn,
  ServiceRepairRecord,
  SerializedUnit,
  SerializedAssetUnit,
  Tenant,
  PlatformPricingConfig,
} from './types';
import { normalizeR2AssetUrlsDeep, R2_ASSET_BEARING_KEYS } from './utils/r2AssetUrl';

export const OFFICIAL_SYSTEM_DOMAIN = 'apexstox.com';
export const OFFICIAL_SYSTEM_URL = 'https://apexstox.com';
export const OFFICIAL_SUPPORT_EMAIL = 'support@apexstox.com';

// Web app's Firebase configuration
export const firebaseConfig = {
  apiKey: "AIzaSyC3Fs18NG5AQBq1wUzMRaAGHy62MdHVNjA",
  authDomain: "apexdevoloper-31068.firebaseapp.com",
  databaseURL: "https://apexdevoloper-31068-default-rtdb.firebaseio.com",
  projectId: "apexdevoloper-31068",
  storageBucket: "apexdevoloper-31068.firebasestorage.app",
  messagingSenderId: "933348046008",
  appId: "1:933348046008:web:c15a9cf34610c727a1304d"
};

// Initialize Firebase App safely (singleton)
export const app = getApps().find((a) => a.name === '[DEFAULT]') || initializeApp(firebaseConfig);

// Secondary isolated Firebase App for email verification / password reset dispatch so primary firebaseAuth custom-token sessions are never disrupted
const emailHelperApp =
  getApps().find((a) => a.name === 'ApexEmailHelperApp') ||
  initializeApp(firebaseConfig, 'ApexEmailHelperApp');
const emailHelperAuth = getAuth(emailHelperApp);

// Initialize primary Firebase Authentication (strictly for signInWithCustomToken) & Realtime Database
export const firebaseAuth = getAuth(app);
export const rtdb = getDatabase(app);

export function isMasterOwnerFirebaseSession(): boolean {
  return Boolean(firebaseAuth.currentUser && firebaseAuth.currentUser.uid === 'usr-admin-1');
}

/**
 * Deterministic internal password helper for Email Verification
 */
function buildVerificationAuthPassword(email: string, customPassword?: string): string {
  if (customPassword && customPassword.trim().length >= 6) {
    return customPassword.trim();
  }
  return `ApexVerify#${email.trim().toLowerCase()}#2026`;
}

/**
 * Applies a Firebase email verification oobCode if the user lands on the app from an email link
 */
export async function applyEmailVerificationCodeFromUrl(oobCode: string): Promise<boolean> {
  try {
    await applyActionCode(firebaseAuth, oobCode);
    if (firebaseAuth.currentUser) {
      await reload(firebaseAuth.currentUser);
    }
    return true;
  } catch (err) {
    console.warn('Could not apply email verification code from URL:', err);
    return false;
  }
}

/**
 * Dispatches a REAL Verification Email to the user's inbox
 */
export async function sendRealFirebaseVerificationEmail(
  email: string,
  customPassword?: string
): Promise<{
  status: 'sent' | 'already_verified' | 'error';
  message: string;
  errorCode?: string;
}> {
  const cleanEmail = email.trim().toLowerCase();
  if (!cleanEmail || !cleanEmail.includes('@')) {
    return {
      status: 'error',
      message: 'Please enter a valid email address (e.g. support@apexstox.com).',
    };
  }

  const primaryPass = buildVerificationAuthPassword(cleanEmail, customPassword);

  try {
    let fbUser = emailHelperAuth.currentUser;

    if (!fbUser || fbUser.email?.toLowerCase() !== cleanEmail) {
      try {
        const cred = await createUserWithEmailAndPassword(emailHelperAuth, cleanEmail, primaryPass);
        fbUser = cred.user;
      } catch (createErr: any) {
        if (createErr?.code === 'auth/email-already-in-use') {
          return {
            status: 'sent',
            message: `Verification account for "${cleanEmail}" is already registered. Please check your email inbox (and Spam/Junk folder) for the verification link.`,
          };
        }
        throw createErr;
      }
    }

    if (!fbUser) {
      return {
        status: 'error',
        message: 'Could not initialize verification session for this email.',
      };
    }

    await reload(fbUser);
    if (fbUser.emailVerified) {
      return {
        status: 'already_verified',
        message: `Email "${cleanEmail}" is already verified!`,
      };
    }

    const continueUrl =
      typeof window !== 'undefined' && window.location.origin
        ? `${window.location.origin}/?emailVerified=true`
        : `${OFFICIAL_SYSTEM_URL}/?emailVerified=true`;

    try {
      await sendEmailVerification(fbUser, {
        url: continueUrl,
        handleCodeInApp: false,
      });
    } catch {
      // Fallback without continueUrl if current preview origin isn't in authorized domains yet
      await sendEmailVerification(fbUser);
    }

    return {
      status: 'sent',
      message: `Verification email sent to "${cleanEmail}"! Click the verification link in your email inbox (check Spam/Junk folder too) — this window will automatically verify as soon as you click it.`,
    };
  } catch (err: any) {
    const code = err?.code || '';
    if (code === 'auth/too-many-requests') {
      return {
        status: 'error',
        errorCode: code,
        message:
          'A verification email was already sent recently. Please check your Inbox / Spam folder and click the link.',
      };
    }
    return {
      status: 'error',
      errorCode: code,
      message: err?.message || 'Failed to send verification email.',
    };
  }
}

/**
 * Checks in real-time whether the user clicked the verification link in their email
 * (Never calls signInWithEmailAndPassword / accounts:signInWithPassword)
 */
export async function checkRealFirebaseEmailVerified(
  email: string,
  _customPassword?: string
): Promise<{
  verified: boolean;
  message: string;
}> {
  const cleanEmail = email.trim().toLowerCase();
  if (!cleanEmail || !cleanEmail.includes('@')) {
    return { verified: false, message: 'Invalid email.' };
  }

  try {
    const fbUser =
      emailHelperAuth.currentUser && emailHelperAuth.currentUser.email?.toLowerCase() === cleanEmail
        ? emailHelperAuth.currentUser
        : firebaseAuth.currentUser && firebaseAuth.currentUser.email?.toLowerCase() === cleanEmail
          ? firebaseAuth.currentUser
          : null;

    if (!fbUser) {
      return {
        verified: false,
        message: `Waiting for you to click the verification link sent to "${cleanEmail}"...`,
      };
    }

    await reload(fbUser);
    if (fbUser.emailVerified) {
      return {
        verified: true,
        message: `Email "${cleanEmail}" has been verified successfully!`,
      };
    }

    return {
      verified: false,
      message: `Waiting for you to click the verification link sent to "${cleanEmail}"...`,
    };
  } catch (err: any) {
    return {
      verified: false,
      message: err?.message || 'Could not check email verification status.',
    };
  }
}

/**
 * Ensures the tenant account email exists in Firebase Auth (only called for verified RTDB tenant accounts)
 * and sends an official Firebase Password Reset Email to the user's inbox.
 */
export async function sendRealFirebasePasswordResetEmail(
  email: string,
  workspaceSlug?: string,
  seedPassword?: string
): Promise<{
  status: 'sent' | 'error';
  message: string;
  errorCode?: string;
}> {
  const cleanEmail = email.trim().toLowerCase();
  if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
    return {
      status: 'error',
      message: 'Please enter a valid work email address.',
    };
  }

  // Only used if this tenant user hasn't provisioned a Firebase Auth record yet; immediately reset by user via email link
  const initialSeed =
    seedPassword && seedPassword.trim().length >= 6
      ? seedPassword.trim()
      : buildVerificationAuthPassword(cleanEmail);

  try {
    // Ensure a Firebase Auth account exists for this email before dispatching reset email
    // using the isolated emailHelperAuth instance so primary firebaseAuth session is never signed out
    try {
      await createUserWithEmailAndPassword(emailHelperAuth, cleanEmail, initialSeed);
      await signOut(emailHelperAuth).catch(() => undefined);
    } catch (createErr: any) {
      if (createErr?.code !== 'auth/email-already-in-use') {
        console.warn('Password reset auth record check note:', createErr?.code || createErr?.message);
      }
    }

    const baseOrigin =
      typeof window !== 'undefined' && window.location.origin
        ? window.location.origin
        : OFFICIAL_SYSTEM_URL;
    const pathname = typeof window !== 'undefined' ? window.location.pathname : '/';
    const continueParams = new URLSearchParams();
    if (workspaceSlug) continueParams.set('workspace', workspaceSlug);
    continueParams.set('resetEmail', cleanEmail);
    const continueUrl = `${baseOrigin}${pathname}?${continueParams.toString()}`;

    try {
      await sendPasswordResetEmail(emailHelperAuth, cleanEmail, {
        url: continueUrl,
        handleCodeInApp: false,
      });
    } catch (urlErr: any) {
      // Fallback to Firebase's authorized domain hosted reset flow if preview domain isn't whitelisted yet
      if (
        urlErr?.code === 'auth/unauthorized-continue-uri' ||
        urlErr?.code === 'auth/invalid-continue-uri'
      ) {
        await sendPasswordResetEmail(emailHelperAuth, cleanEmail);
      } else {
        throw urlErr;
      }
    }

    return {
      status: 'sent',
      message: `Password reset email sent to "${cleanEmail}". Please check your Inbox (and Spam/Junk folder), click the reset link to set your new password, and then sign in here.`,
    };
  } catch (err: any) {
    const code = err?.code || '';
    if (code === 'auth/too-many-requests') {
      return {
        status: 'error',
        errorCode: code,
        message:
          'Too many reset requests were sent recently. Please check your Inbox / Spam folder or wait a couple of minutes before trying again.',
      };
    }
    if (code === 'auth/invalid-email') {
      return {
        status: 'error',
        errorCode: code,
        message: 'The entered email address format is invalid.',
      };
    }
    return {
      status: 'error',
      errorCode: code,
      message: err?.message || 'Unable to send password reset email right now.',
    };
  }
}

/**
 * Verifies an incoming Firebase Password Reset oobCode from URL (?mode=resetPassword&oobCode=...)
 */
export async function verifyFirebaseResetCode(
  oobCode: string
): Promise<{ valid: boolean; email?: string; message?: string }> {
  try {
    const email = await verifyPasswordResetCode(firebaseAuth, oobCode);
    return { valid: true, email: email.trim().toLowerCase() };
  } catch (err: any) {
    return {
      valid: false,
      message: err?.message || 'This password reset link is invalid or has expired.',
    };
  }
}

/**
 * Completes an in-app Firebase Password Reset using oobCode + newPassword
 */
export async function confirmFirebasePasswordReset(
  oobCode: string,
  newPassword: string
): Promise<{ success: boolean; email?: string; message: string }> {
  try {
    const email = await verifyPasswordResetCode(firebaseAuth, oobCode);
    await confirmPasswordReset(firebaseAuth, oobCode, newPassword);
    return {
      success: true,
      email: email.trim().toLowerCase(),
      message: 'Your password has been reset successfully! You can now sign in with your new password.',
    };
  } catch (err: any) {
    return {
      success: false,
      message: err?.message || 'Failed to reset password. The link may have expired.',
    };
  }
}

/**
 * Legacy email+password Firebase Auth login helpers are disabled for workspace/tenant authentication.
 * All workspace and tenant logins authenticate exclusively via POST /api/auth/workspace-session
 * followed immediately by signInWithCustomToken(firebaseAuth, customToken).
 */
export async function verifyFirebasePasswordSignIn(
  _email: string,
  _password: string
): Promise<boolean> {
  return false;
}

export async function verifyFirebasePasswordAndGetIdToken(
  _email: string,
  _password: string
): Promise<string | null> {
  return null;
}

/**
 * Signs the browser SDK into Firebase Authentication using a backend-minted Custom Auth Token
 * containing custom claims ({ tenantId, role, isMasterOwner }) enforced by database.rules.json.
 */
export async function signInToFirebaseWithCustomToken(customToken?: string | null): Promise<boolean> {
  const clean = typeof customToken === 'string' ? customToken.trim() : '';
  if (!clean) return false;
  try {
    await signInWithCustomToken(firebaseAuth, clean);
    return true;
  } catch (err) {
    console.warn('[Firebase Auth] Custom token sign-in failed:', err);
    return false;
  }
}

/**
 * Subscribes to Firebase Auth sign-in state changes (e.g. when signInWithCustomToken completes or user logs out).
 */
export function onFirebaseAuthStateChanged(
  callback: (isSignedIn: boolean) => void
): () => void {
  return onAuthStateChanged(firebaseAuth, (fbUser) => {
    callback(Boolean(fbUser));
  });
}

/**
 * Returns the currently signed-in Firebase Auth user's ID token (if any) for verified session refresh.
 */
export async function getCurrentFirebaseIdToken(forceRefresh = false): Promise<string | null> {
  try {
    if (!firebaseAuth.currentUser) return null;
    return await firebaseAuth.currentUser.getIdToken(forceRefresh);
  } catch {
    return null;
  }
}

/**
 * Signs out of Firebase Authentication so RTDB listeners immediately lose access on logout.
 */
export async function signOutFirebaseAuth(): Promise<void> {
  clearPendingFirebaseWrites();
  try {
    await signOut(firebaseAuth);
  } catch {
    // ignore sign-out error
  }
}

// Helper to normalize objects or arrays from Firebase Realtime Database
function normalizeFirebaseList<T>(snapshotVal: unknown): T[] {
  if (!snapshotVal) return [];
  if (Array.isArray(snapshotVal)) {
    return snapshotVal.filter(Boolean) as T[];
  }
  if (typeof snapshotVal === 'object') {
    return Object.values(snapshotVal as Record<string, T>).filter(Boolean);
  }
  return [];
}

/**
 * Universal Sanitizer: Strips out undefined values before sending to Firebase RTDB
 * Prevents "set failed: value argument contains undefined" exceptions.
 */
function sanitizeData<T>(data: T): T {
  return JSON.parse(JSON.stringify(data));
}

/**
 * Realtime sync listeners for Item Data
 */
export function subscribeToFirebaseItems(
  onData: (items: Item[]) => void,
  onError?: (err: Error) => void
): () => void {
  return subscribeToFirebaseTenantData<Item[]>('tenant-apex-main', 'items', onData, onError);
}

export async function writeItemsToFirebase(items: Item[]): Promise<void> {
  await writeTenantDataToFirebase('tenant-apex-main', 'items', items);
}

/**
 * Realtime sync listeners for Stock Requests
 */
export function subscribeToFirebaseStockRequests(
  onData: (requests: StockTransferRequest[]) => void,
  onError?: (err: Error) => void
): () => void {
  return subscribeToFirebaseTenantData<StockTransferRequest[]>('tenant-apex-main', 'stockRequests', onData, onError);
}

export async function writeStockRequestsToFirebase(
  requests: StockTransferRequest[]
): Promise<void> {
  await writeTenantDataToFirebase('tenant-apex-main', 'stockRequests', requests);
}

/**
 * Realtime sync listeners for Main Stock Entries
 */
export function subscribeToFirebaseMainStockEntries(
  onData: (entries: MainStockEntry[]) => void,
  onError?: (err: Error) => void
): () => void {
  return subscribeToFirebaseTenantData<MainStockEntry[]>('tenant-apex-main', 'mainStockEntries', onData, onError);
}

export async function writeMainStockEntriesToFirebase(
  entries: MainStockEntry[]
): Promise<void> {
  await writeTenantDataToFirebase('tenant-apex-main', 'mainStockEntries', entries);
}

/**
 * Realtime sync listeners for Sites
 */
export function subscribeToFirebaseSites(
  onData: (sites: Site[]) => void,
  onError?: (err: Error) => void
): () => void {
  return subscribeToFirebaseTenantData<Site[]>('tenant-apex-main', 'sites', onData, onError);
}

export async function writeSitesToFirebase(sites: Site[]): Promise<void> {
  await writeTenantDataToFirebase('tenant-apex-main', 'sites', sites);
}

/**
 * Realtime sync listeners for Teams
 */
export function subscribeToFirebaseTeams(
  onData: (teams: Team[]) => void,
  onError?: (err: Error) => void
): () => void {
  return subscribeToFirebaseTenantData<Team[]>('tenant-apex-main', 'teams', onData, onError);
}

export async function writeTeamsToFirebase(teams: Team[]): Promise<void> {
  await writeTenantDataToFirebase('tenant-apex-main', 'teams', teams);
}

/**
 * Realtime sync listeners for Users
 */
export function subscribeToFirebaseUsers(
  onData: (users: User[]) => void,
  onError?: (err: Error) => void
): () => void {
  return subscribeToFirebaseTenantData<User[]>('tenant-apex-main', 'users', onData, onError);
}

export async function writeUsersToFirebase(users: User[]): Promise<void> {
  await writeTenantDataToFirebase('tenant-apex-main', 'users', users);
}

/**
 * Realtime sync listeners for Team Issues (Dispatch)
 */
export function subscribeToFirebaseTeamIssues(
  onData: (issues: TeamIssue[]) => void,
  onError?: (err: Error) => void
): () => void {
  return subscribeToFirebaseTenantData<TeamIssue[]>('tenant-apex-main', 'teamIssues', onData, onError);
}

export async function writeTeamIssuesToFirebase(issues: TeamIssue[]): Promise<void> {
  await writeTenantDataToFirebase('tenant-apex-main', 'teamIssues', issues);
}

/**
 * Realtime sync listeners for Team Returns
 */
export function subscribeToFirebaseTeamReturns(
  onData: (returns: TeamReturn[]) => void,
  onError?: (err: Error) => void
): () => void {
  return subscribeToFirebaseTenantData<TeamReturn[]>('tenant-apex-main', 'teamReturns', onData, onError);
}

export async function writeTeamReturnsToFirebase(returns: TeamReturn[]): Promise<void> {
  await writeTenantDataToFirebase('tenant-apex-main', 'teamReturns', returns);
}

/**
 * Realtime sync listeners for Project Management
 */
export function subscribeToFirebaseProjects(
  onData: (projects: Project[]) => void,
  onError?: (err: Error) => void
): () => void {
  return subscribeToFirebaseTenantData<Project[]>('tenant-apex-main', 'projects', onData, onError);
}

export async function writeProjectsToFirebase(projects: Project[]): Promise<void> {
  await writeTenantDataToFirebase('tenant-apex-main', 'projects', projects);
}

/**
 * Realtime sync listeners for Project Material Usages
 */
export function subscribeToFirebaseProjectUsages(
  onData: (usages: ProjectMaterialUsage[]) => void,
  onError?: (err: Error) => void
): () => void {
  return subscribeToFirebaseTenantData<ProjectMaterialUsage[]>('tenant-apex-main', 'projectUsages', onData, onError);
}

export async function writeProjectUsagesToFirebase(
  usages: ProjectMaterialUsage[]
): Promise<void> {
  await writeTenantDataToFirebase('tenant-apex-main', 'projectUsages', usages);
}

/**
 * Realtime sync listeners for Branch Returns (To Main Yard)
 */
export function subscribeToFirebaseBranchReturns(
  onData: (returns: BranchReturn[]) => void,
  onError?: (err: Error) => void
): () => void {
  return subscribeToFirebaseTenantData<BranchReturn[]>('tenant-apex-main', 'branchReturns', onData, onError);
}

export async function writeBranchReturnsToFirebase(
  returns: BranchReturn[]
): Promise<void> {
  await writeTenantDataToFirebase('tenant-apex-main', 'branchReturns', returns);
}

/**
 * Realtime sync listeners for System Backups
 */
export function subscribeToFirebaseBackups(
  onData: (backups: StockBackup[]) => void,
  onError?: (err: Error) => void
): () => void {
  return subscribeToFirebaseTenantData<StockBackup[]>('tenant-apex-main', 'backups', onData, onError);
}

export async function writeBackupsToFirebase(backups: StockBackup[]): Promise<void> {
  await writeTenantDataToFirebase('tenant-apex-main', 'backups', backups);
}

/**
 * Realtime sync listeners for Audit Logs
 */
export function subscribeToFirebaseAuditLogs(
  onData: (logs: AuditLogEntry[]) => void,
  onError?: (err: Error) => void
): () => void {
  return subscribeToFirebaseTenantData<AuditLogEntry[]>('tenant-apex-main', 'auditLogs', onData, onError);
}

export async function writeAuditLogsToFirebase(logs: AuditLogEntry[]): Promise<void> {
  await writeTenantDataToFirebase('tenant-apex-main', 'auditLogs', logs);
}

/**
 * Realtime sync listeners for System Config
 */
export function subscribeToFirebaseConfig(
  onData: (config: SystemConfig) => void,
  onError?: (err: Error) => void
): () => void {
  return subscribeToFirebaseTenantData<SystemConfig>('tenant-apex-main', 'config', onData, onError);
}

export async function writeConfigToFirebase(config: SystemConfig): Promise<void> {
  await writeTenantDataToFirebase('tenant-apex-main', 'config', config);
}

/**
 * Realtime sync listeners for Letterhead Templates
 */
export function subscribeToFirebaseLetterheadTemplates(
  onData: (templates: LetterheadTemplate[]) => void,
  onError?: (err: Error) => void
): () => void {
  return subscribeToFirebaseTenantData<LetterheadTemplate[]>('tenant-apex-main', 'letterheadTemplates', onData, onError);
}

export async function writeLetterheadTemplatesToFirebase(
  templates: LetterheadTemplate[]
): Promise<void> {
  await writeTenantDataToFirebase('tenant-apex-main', 'letterheadTemplates', templates);
}

/**
 * Realtime sync listeners for Digital Signatures
 */
export function subscribeToFirebaseDigitalSignatures(
  onData: (signatures: DigitalSignature[]) => void,
  onError?: (err: Error) => void
): () => void {
  return subscribeToFirebaseTenantData<DigitalSignature[]>('tenant-apex-main', 'digitalSignatures', onData, onError);
}

export async function writeDigitalSignaturesToFirebase(
  signatures: DigitalSignature[]
): Promise<void> {
  await writeTenantDataToFirebase('tenant-apex-main', 'digitalSignatures', signatures);
}

/**
 * Realtime sync listeners and writers for Suppliers
 */
export function subscribeToFirebaseSuppliers(
  onData: (suppliers: Supplier[]) => void,
  onError?: (err: Error) => void
): () => void {
  return subscribeToFirebaseTenantData<Supplier[]>('tenant-apex-main', 'suppliers', onData, onError);
}

export async function writeSuppliersToFirebase(suppliers: Supplier[]): Promise<void> {
  await writeTenantDataToFirebase('tenant-apex-main', 'suppliers', suppliers);
}

/**
 * Realtime sync listeners and writers for Purchase Orders / Material Requests
 */
export function subscribeToFirebasePurchaseOrders(
  onData: (orders: PurchaseOrder[]) => void,
  onError?: (err: Error) => void
): () => void {
  return subscribeToFirebaseTenantData<PurchaseOrder[]>('tenant-apex-main', 'purchaseOrders', onData, onError);
}

export async function writePurchaseOrdersToFirebase(orders: PurchaseOrder[]): Promise<void> {
  await writeTenantDataToFirebase('tenant-apex-main', 'purchaseOrders', orders);
}

/**
 * Realtime sync listeners for Supplier Returns (RTV & Debit Notes)
 */
export function subscribeToFirebaseSupplierReturns(
  onData: (returns: SupplierReturn[]) => void,
  onError?: (err: Error) => void
): () => void {
  return subscribeToFirebaseTenantData<SupplierReturn[]>('tenant-apex-main', 'supplierReturns', onData, onError);
}

export async function writeSupplierReturnsToFirebase(returns: SupplierReturn[]): Promise<void> {
  await writeTenantDataToFirebase('tenant-apex-main', 'supplierReturns', returns);
}

/**
 * Check if a path in Firebase has data
 */
export async function checkFirebaseHasData(path: string): Promise<boolean> {
  try {
    if (!firebaseAuth.currentUser) return false;
    const normalizedPath = path.startsWith('tenantsData/') ? path : `tenantsData/tenant-apex-main/${path}`;
    const snapshot = await get(ref(rtdb, normalizedPath));
    return snapshot.exists();
  } catch (err) {
    console.warn(`Failed checking Firebase path ${path}:`, err);
    return false;
  }
}

/**
 * Completely purge all demo records from Firebase RTDB and establish a clean production state
 */
export async function clearAllFirebaseData(
  cleanSite: Site,
  cleanUser: User,
  cleanConfig: SystemConfig,
  initialAuditLog: AuditLogEntry
): Promise<void> {
  try {
    if (!firebaseAuth.currentUser) return;
    const updates: Record<string, unknown> = {
      items: null,
      mainStockEntries: null,
      stockRequests: null,
      teamIssues: null,
      teamReturns: null,
      projectUsages: null,
      crossProjectRequests: null,
      clientFreeIssues: null,
      branchReturns: null,
      damagedRestorations: null,
      projects: null,
      teams: null,
      suppliers: null,
      clients: null,
      purchaseOrders: null,
      supplierReturns: null,
      sites: [sanitizeData(cleanSite)],
      users: [sanitizeData(cleanUser)],
      config: sanitizeData(cleanConfig),
      auditLogs: [sanitizeData(initialAuditLog)],
    };
    await update(ref(rtdb, 'tenantsData/tenant-apex-main'), updates);
  } catch (err) {
    console.warn('Failed to clear Firebase data:', err);
  }
}

export interface AtomicFlushPayload {
  tenantId: string;
  isMasterTenant: boolean;
  cleanSite: Site;
  cleanUser: User;
  cleanConfig: SystemConfig;
  cleanProjectTypes: ProjectType[];
  flushLog: AuditLogEntry;
  /** @deprecated Backups are now persisted & read-back verified independently via saveSingleBackupToFirebase BEFORE flushing so a flush can NEVER overwrite or erase existing backups. */
  backups?: StockBackup[];
  flushMeta: FlushMeta;
}

export function sortAndDedupeBackups(list: unknown[]): StockBackup[] {
  if (!Array.isArray(list)) return [];
  const byId = new Map<string, StockBackup>();
  for (const raw of list) {
    if (!raw || typeof raw !== 'object') continue;
    const b = raw as StockBackup;
    const idStr = typeof b.id === 'string' ? b.id.trim() : '';
    const nameStr = typeof b.name === 'string' ? b.name : '';
    if (!idStr) continue;
    if (idStr.startsWith('auto-backup-') || nameStr.startsWith('[Daily Auto-Backup]')) continue;
    if (!b.snapshot || typeof b.snapshot !== 'object') continue;
    const existing = byId.get(idStr);
    if (!existing) {
      byId.set(idStr, b);
    } else {
      const existingItems = Number(existing.itemCount || 0) + Number(existing.transactionCount || 0);
      const nextItems = Number(b.itemCount || 0) + Number(b.transactionCount || 0);
      if (nextItems >= existingItems) {
        byId.set(idStr, b);
      }
    }
  }
  return Array.from(byId.values()).sort((a, b) => {
    const numDiff = (Number(b.backupNumber) || 0) - (Number(a.backupNumber) || 0);
    if (numDiff !== 0) return numDiff;
    const aMs = a.createdAt ? new Date(a.createdAt).getTime() : 0;
    const bMs = b.createdAt ? new Date(b.createdAt).getTime() : 0;
    return bMs - aMs;
  });
}

const MAX_SAFE_SINGLE_BACKUP_BYTES = 7_500_000;

/**
 * Strips ANY legacy inline `data:image/...` Base64 string (and any other oversized `data:` URI)
 * from workspace backup snapshots so manual backups in `tenantsData/{tenantId}/backups/{backupId}`
 * never duplicate Base64 image blobs, while preserving all lightweight `https://...` R2 asset URLs intact.
 */
function stripOversizedDataUris(
  value: unknown,
  maxNonImageDataUriLength = 120_000,
  stats?: { strippedCount: number }
): unknown {
  if (typeof value === 'string') {
    const trimmed = value.trim();
    if (/^data:image\//i.test(trimmed)) {
      if (stats) stats.strippedCount += 1;
      return '';
    }
    if (trimmed.startsWith('data:') && trimmed.length > maxNonImageDataUriLength) {
      if (stats) stats.strippedCount += 1;
      return '';
    }
    return value;
  }
  if (Array.isArray(value)) {
    return value.map((v) => stripOversizedDataUris(v, maxNonImageDataUriLength, stats));
  }
  if (value && typeof value === 'object') {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      out[k] = stripOversizedDataUris(v, maxNonImageDataUriLength, stats);
    }
    return out;
  }
  return value;
}

function prepareSingleBackupForCloud(backup: StockBackup): {
  payload: StockBackup;
  compactApplied: boolean;
  sizeBytes: number;
} {
  const sanitized = sanitizeData(backup);
  const stripStats = { strippedCount: 0 };

  // Always strip legacy Base64 data:image/* blobs so backups stay compact while keeping 100% of https:// R2 URLs,
  // stock records, transactions, sites, users, serials & repairs intact.
  let compacted = stripOversizedDataUris(sanitized, 120_000, stripStats) as StockBackup;
  let compactJson = JSON.stringify(compacted);
  let compactApplied = stripStats.strippedCount > 0;

  if (compactJson.length > MAX_SAFE_SINGLE_BACKUP_BYTES) {
    compacted = stripOversizedDataUris(compacted, 20_000, stripStats) as StockBackup;
    if (compacted.snapshot && Array.isArray(compacted.snapshot.auditLogs) && compacted.snapshot.auditLogs.length > 1200) {
      compacted = {
        ...compacted,
        snapshot: {
          ...compacted.snapshot,
          auditLogs: compacted.snapshot.auditLogs.slice(0, 1200),
        },
      };
    }
    compactJson = JSON.stringify(compacted);
    compactApplied = true;
  }

  return {
    payload: compacted,
    compactApplied,
    sizeBytes: compactJson.length,
  };
}

/**
 * Isolated, verified single-backup persistence to Firebase RTDB:
 * Writes strictly to `tenantsData/${tenantId}/backups/${safeKey}` so pre-existing backups
 * are NEVER overwritten or touched, then immediately performs a cloud read-back verification.
 */
export async function saveSingleBackupToFirebase(
  tenantId: string,
  backup: StockBackup
): Promise<{
  verified: boolean;
  cloudKey: string;
  sizeBytes: number;
  compactApplied: boolean;
  error?: string;
}> {
  const safeKey = String(backup?.id || `backup-${Date.now()}`).replace(/[^a-zA-Z0-9_-]/g, '_');
  if (!tenantId) {
    return {
      verified: false,
      cloudKey: safeKey,
      sizeBytes: 0,
      compactApplied: false,
      error: 'Missing active workspace tenant ID.',
    };
  }
  if (!firebaseAuth.currentUser) {
    return {
      verified: false,
      cloudKey: safeKey,
      sizeBytes: 0,
      compactApplied: false,
      error: 'Cloud authentication session is not active. Please log in again before flushing.',
    };
  }
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    return {
      verified: false,
      cloudKey: safeKey,
      sizeBytes: 0,
      compactApplied: false,
      error: 'Device is offline. An active internet connection is required to verify Cloud Backup.',
    };
  }

  try {
    await firebaseAuth.currentUser.getIdToken(false);
  } catch (tokenErr: any) {
    return {
      verified: false,
      cloudKey: safeKey,
      sizeBytes: 0,
      compactApplied: false,
      error: `Cloud authentication token expired (${tokenErr?.message || 're-login required'}).`,
    };
  }

  const { payload, compactApplied, sizeBytes } = prepareSingleBackupForCloud(backup);
  const path = `tenantsData/${tenantId}/backups/${safeKey}`;
  const backupRef = ref(rtdb, path);
  const trackKey = `${tenantId}::backups`;
  const backupSeq = (tenantWriteSeq.get(trackKey) || 0) + 1;
  tenantWriteSeq.set(trackKey, backupSeq);
  tenantWriteTracker.set(trackKey, { startedAtMs: Date.now(), status: 'in_flight', seq: backupSeq });

  let lastErr: unknown = null;
  const maxAttempts = 3;
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      await set(backupRef, payload);
      // Mandatory read-back verification from Firebase RTDB before declaring backup durable
      const verifySnap = await get(backupRef);
      const val = verifySnap.exists() ? verifySnap.val() : null;
      const validVerified = Boolean(
        val &&
          typeof val === 'object' &&
          val.id === backup.id &&
          Number(val.backupNumber) === Number(backup.backupNumber) &&
          val.snapshot &&
          typeof val.snapshot === 'object'
      );
      if (validVerified) {
        tenantWriteTracker.set(trackKey, {
          startedAtMs: Date.now(),
          status: 'confirmed',
          confirmedAtMs: Date.now(),
          seq: backupSeq,
        });
        return {
          verified: true,
          cloudKey: safeKey,
          sizeBytes,
          compactApplied,
        };
      }
      lastErr = new Error('Cloud read-back verification returned incomplete backup data.');
    } catch (err: any) {
      lastErr = err;
      const msg = String(err?.message || err || '');
      if (msg.toUpperCase().includes('PERMISSION_DENIED')) {
        break;
      }
    }
    if (attempt < maxAttempts) {
      await new Promise((r) => setTimeout(r, attempt * 1200));
    }
  }

  tenantWriteTracker.set(trackKey, { startedAtMs: Date.now(), status: 'failed', seq: backupSeq });
  const errMsg = lastErr instanceof Error ? lastErr.message : String(lastErr || 'Unknown Firebase error');
  return {
    verified: false,
    cloudKey: safeKey,
    sizeBytes,
    compactApplied,
    error: errMsg,
  };
}

/**
 * Surgical single-backup deletion in Firebase RTDB:
 * Removes ONLY the specific child matching `backupId` (whether stored under legacy numeric index
 * or ID key) so no other backups are ever rewritten or placed at risk.
 */
export async function deleteSingleBackupFromFirebase(
  tenantId: string,
  backupId: string
): Promise<boolean> {
  if (!tenantId || !backupId || !firebaseAuth.currentUser) return false;
  try {
    const backupsRootRef = ref(rtdb, `tenantsData/${tenantId}/backups`);
    const snap = await get(backupsRootRef);
    if (!snap.exists()) return true;
    const raw = snap.val();
    const keysToDelete: string[] = [];

    if (Array.isArray(raw)) {
      raw.forEach((entry, idx) => {
        if (entry && typeof entry === 'object' && entry.id === backupId) {
          keysToDelete.push(String(idx));
        }
      });
    } else if (raw && typeof raw === 'object') {
      for (const [childKey, entry] of Object.entries(raw as Record<string, any>)) {
        if (entry && typeof entry === 'object' && entry.id === backupId) {
          keysToDelete.push(childKey);
        }
      }
    }

    const safeDirectKey = backupId.replace(/[^a-zA-Z0-9_-]/g, '_');
    if (keysToDelete.length === 0) {
      keysToDelete.push(safeDirectKey);
    }

    await Promise.all(
      keysToDelete.map((k) => set(ref(rtdb, `tenantsData/${tenantId}/backups/${k}`), null))
    );
    return true;
  } catch (err) {
    console.warn(`Failed deleting single backup ${backupId} for tenant ${tenantId}:`, err);
    return false;
  }
}

/**
 * Authoritative cloud fetch for tenant backups (supports both legacy numeric arrays and ID-keyed maps).
 * Returns `null` on auth/network error so callers never mistake an error for an empty backup list.
 */
export async function fetchTenantBackupsFromFirebase(
  tenantId: string
): Promise<StockBackup[] | null> {
  if (!tenantId || !firebaseAuth.currentUser) return null;
  try {
    const snap = await get(ref(rtdb, `tenantsData/${tenantId}/backups`));
    if (!snap.exists()) return [];
    const normalized = normalizeFirebaseList<StockBackup>(snap.val());
    return sortAndDedupeBackups(normalizeR2AssetUrlsDeep(normalized));
  } catch (err) {
    console.warn(`Failed fetching backups for tenant ${tenantId} from Firebase:`, err);
    return null;
  }
}

/**
 * Single atomic multi-path Firebase RTDB flush so all operational & master records
 * are wiped simultaneously and stamped with flushMeta to prevent stale tab/device resurrection.
 * IMPORTANT: NEVER writes, rewrites, or nulls `tenantsData/${tenantId}/backups` — backups are
 * saved and read-back verified independently in Phase 1 via `saveSingleBackupToFirebase`.
 */
export async function atomicFlushWorkspaceInFirebase(payload: AtomicFlushPayload): Promise<void> {
  if (!firebaseAuth.currentUser) {
    throw new Error('Firebase cloud authentication is not active. Flush aborted.');
  }
  clearPendingFirebaseWrites(payload.tenantId);
  const {
    tenantId,
    isMasterTenant,
    cleanSite,
    cleanUser,
    cleanConfig,
    cleanProjectTypes,
    flushLog,
    flushMeta,
  } = payload;

  const safeConfig: SystemConfig = {
    ...cleanConfig,
    companyName:
      typeof cleanConfig?.companyName === 'string' && cleanConfig.companyName.trim().length > 0
        ? cleanConfig.companyName.trim().slice(0, 195)
        : 'Apex Developer',
    lastRestoredAtMs: undefined,
    lastRestoredAt: undefined,
    lastRestoredBy: undefined,
    lastRestoredBackupId: undefined,
    lastRestoredBackupNumber: undefined,
    lastRestoredBackupName: undefined,
  };
  const safeSite: Site = {
    ...cleanSite,
    name: String(cleanSite?.name || cleanSite?.id || 'Main Central Warehouse').slice(0, 155),
  };
  const safeUser: User = {
    ...cleanUser,
    username: String(cleanUser?.username || cleanUser?.id || 'admin').slice(0, 155),
    role: cleanUser?.role || 'Super Admin Central',
  };
  const safeFlushLog: AuditLogEntry = {
    ...flushLog,
    details: typeof flushLog?.details === 'string' ? flushLog.details.slice(0, 3900) : '',
  };
  const safeProjectTypes = Array.isArray(cleanProjectTypes)
    ? cleanProjectTypes.filter((pt) => pt && typeof pt.id === 'string' && pt.id.length > 0)
    : [];

  // NEVER include `tenantsData/${tenantId}/backups` here — backups are strictly immutable during workspace flush!
  const updates: Record<string, unknown> = {
    [`tenantsData/${tenantId}/sites`]: [sanitizeData(safeSite)],
    [`tenantsData/${tenantId}/users`]: [sanitizeData(safeUser)],
    [`tenantsData/${tenantId}/config`]: sanitizeData(safeConfig),
    [`tenantsData/${tenantId}/projectTypes`]: safeProjectTypes.length > 0 ? sanitizeData(safeProjectTypes) : null,
    [`tenantsData/${tenantId}/auditLogs`]: [sanitizeData(safeFlushLog)],
    [`tenantsData/${tenantId}/flushMeta`]: sanitizeData(flushMeta),
    [`tenantsData/${tenantId}/deletedRecordIds`]: null,
    [`tenantsData/${tenantId}/items`]: null,
    [`tenantsData/${tenantId}/teams`]: null,
    [`tenantsData/${tenantId}/projects`]: null,
    [`tenantsData/${tenantId}/mainStockEntries`]: null,
    [`tenantsData/${tenantId}/stockRequests`]: null,
    [`tenantsData/${tenantId}/teamIssues`]: null,
    [`tenantsData/${tenantId}/teamReturns`]: null,
    [`tenantsData/${tenantId}/projectUsages`]: null,
    [`tenantsData/${tenantId}/crossProjectRequests`]: null,
    [`tenantsData/${tenantId}/clientFreeIssues`]: null,
    [`tenantsData/${tenantId}/branchReturns`]: null,
    [`tenantsData/${tenantId}/damagedRestorations`]: null,
    [`tenantsData/${tenantId}/suppliers`]: null,
    [`tenantsData/${tenantId}/clients`]: null,
    [`tenantsData/${tenantId}/purchaseOrders`]: null,
    [`tenantsData/${tenantId}/supplierReturns`]: null,
    [`tenantsData/${tenantId}/serviceRepairs`]: null,
    [`tenantsData/${tenantId}/serializedUnits`]: null,
    [`tenantsData/${tenantId}/serializedAssets`]: null,
  };

  // Legacy un-scoped root collections are locked down (.write: false) under multi-tenant RTDB rules.
  // All atomic flush updates are strictly scoped to tenantsData/${tenantId}/* and committed in a single
  // all-or-nothing multi-path update() so the workspace can never be left half-flushed (DB-06).
  void isMasterTenant;

  await update(ref(rtdb), updates);
  for (const key of Array.from(activeCloudMirrorKeys)) {
    if (key.startsWith(`${tenantId}::`)) {
      activeCloudMirrorKeys.delete(key);
    }
  }
}

export interface AtomicRestorePayload {
  tenantId: string;
  isMasterTenant: boolean;
  restoreMeta: RestoreMeta;
  snapshot: {
    config?: SystemConfig;
    sites?: Site[];
    users?: User[];
    items?: Item[];
    teams?: Team[];
    projects?: Project[];
    projectTypes?: ProjectType[];
    mainStockEntries?: MainStockEntry[];
    stockRequests?: StockTransferRequest[];
    teamIssues?: TeamIssue[];
    teamReturns?: TeamReturn[];
    projectUsages?: ProjectMaterialUsage[];
    crossProjectRequests?: CrossProjectOverrideRequest[];
    clientFreeIssues?: ClientFreeIssueEntry[];
    branchReturns?: BranchReturn[];
    damagedRestorations?: DamagedStockRestoration[];
    suppliers?: Supplier[];
    clients?: Client[];
    purchaseOrders?: PurchaseOrder[];
    supplierReturns?: SupplierReturn[];
    serviceRepairs?: ServiceRepairRecord[];
    serializedUnits?: SerializedUnit[];
    serializedAssets?: SerializedAssetUnit[];
    letterheadTemplates?: LetterheadTemplate[];
    digitalSignatures?: DigitalSignature[];
    auditLogs?: AuditLogEntry[];
  };
}

/**
 * Single atomic multi-path Firebase RTDB backup restore using ONLY paths whitelisted in database.rules.json:
 * clears flushMeta & deletedRecordIds, stamps config.lastRestoredAtMs so all connected mobile/desktop devices
 * detect the restore in real time, and writes all restored collections together with resilient per-path fallback.
 */
export async function atomicRestoreWorkspaceInFirebase(
  payload: AtomicRestorePayload
): Promise<void> {
  if (!firebaseAuth.currentUser) {
    throw new Error('Firebase cloud authentication is not active. Please log in again before restoring.');
  }
  clearPendingFirebaseWrites(payload.tenantId);
  const { tenantId, isMasterTenant, restoreMeta, snapshot } = payload;

  const updates: Record<string, unknown> = {
    [`tenantsData/${tenantId}/flushMeta`]: null,
    [`tenantsData/${tenantId}/deletedRecordIds`]: null,
  };
  void isMasterTenant;

  // Stamp restore metadata inside `config` (which is explicitly whitelisted in database.rules.json)
  const rawConfig: SystemConfig = snapshot.config
    ? { ...snapshot.config }
    : {
        companyName: 'Apex Developer',
        systemName: 'ApexStox Stock & Site Management System',
        defaultLowStockThreshold: 15,
        currencySymbol: '$',
      };
  const safeCompanyName =
    typeof rawConfig.companyName === 'string' && rawConfig.companyName.trim().length > 0
      ? rawConfig.companyName.trim().slice(0, 195)
      : 'Apex Developer';
  const stampedConfig: SystemConfig = {
    ...rawConfig,
    companyName: safeCompanyName,
    lastRestoredAtMs: restoreMeta.restoredAtMs,
    lastRestoredAt: restoreMeta.restoredAt,
    lastRestoredBy: restoreMeta.restoredBy,
    lastRestoredBackupId: restoreMeta.backupId,
    lastRestoredBackupNumber: restoreMeta.backupNumber,
    lastRestoredBackupName: restoreMeta.backupName,
    updatedAt: restoreMeta.restoredAt,
  };

  const cleanAuditLogs = Array.isArray(snapshot.auditLogs)
    ? snapshot.auditLogs
        .filter((a) => a && typeof a.id === 'string' && typeof a.action === 'string')
        .map((a) => ({
          ...a,
          details:
            typeof a.details === 'string' && a.details.length > 3900
              ? a.details.slice(0, 3900)
              : a.details || '',
        }))
    : undefined;

  const cleanItems = Array.isArray(snapshot.items)
    ? snapshot.items
        .filter((it) => it && typeof it.id === 'string')
        .map((it) => ({
          ...it,
          itemCode: String(it.itemCode || it.id).slice(0, 80),
          itemName: String(it.itemName || it.itemCode || 'Item').slice(0, 240),
        }))
    : undefined;

  const cleanSites = Array.isArray(snapshot.sites)
    ? snapshot.sites
        .filter((s) => s && typeof s.id === 'string')
        .map((s) => ({
          ...s,
          name: String(s.name || s.id).slice(0, 160),
        }))
    : undefined;

  const cleanTeams = Array.isArray(snapshot.teams)
    ? snapshot.teams
        .filter((t) => t && typeof t.id === 'string')
        .map((t) => ({
          ...t,
          teamName: String(t.teamName || t.id).slice(0, 160),
        }))
    : undefined;

  const cleanUsers = Array.isArray(snapshot.users)
    ? snapshot.users
        .filter((u) => u && typeof u.id === 'string')
        .map((u) => ({
          ...u,
          username: String(u.username || u.id).slice(0, 160),
          role: String(u.role || 'Site Store In-Charge'),
        }))
    : undefined;

  const filterValidIdList = <T extends { id?: string }>(list?: T[]) =>
    Array.isArray(list) ? list.filter((rec) => rec && typeof rec.id === 'string' && rec.id.length > 0) : undefined;

  const setKey = (key: string, value: unknown) => {
    if (value === undefined) return;
    const sanitized = Array.isArray(value)
      ? value.length > 0
        ? sanitizeData(value)
        : null
      : sanitizeData(value);
    updates[`tenantsData/${tenantId}/${key}`] = sanitized;
  };

  const restoredRepairs = filterValidIdList(snapshot.serviceRepairs) || [];
  const restoredSerialized = filterValidIdList(snapshot.serializedUnits ?? snapshot.serializedAssets) || [];
  const restoredAssets = filterValidIdList(snapshot.serializedAssets) || [];

  setKey('config', stampedConfig);
  setKey('sites', cleanSites);
  setKey('users', cleanUsers);
  setKey('items', cleanItems);
  setKey('teams', cleanTeams);
  setKey('projects', filterValidIdList(snapshot.projects));
  setKey('projectTypes', filterValidIdList(snapshot.projectTypes));
  setKey('mainStockEntries', filterValidIdList(snapshot.mainStockEntries));
  setKey('stockRequests', filterValidIdList(snapshot.stockRequests));
  setKey('teamIssues', filterValidIdList(snapshot.teamIssues));
  setKey('teamReturns', filterValidIdList(snapshot.teamReturns));
  setKey('projectUsages', filterValidIdList(snapshot.projectUsages));
  setKey('crossProjectRequests', filterValidIdList(snapshot.crossProjectRequests));
  setKey('clientFreeIssues', filterValidIdList(snapshot.clientFreeIssues));
  setKey('branchReturns', filterValidIdList(snapshot.branchReturns));
  setKey('damagedRestorations', filterValidIdList(snapshot.damagedRestorations));
  setKey('suppliers', filterValidIdList(snapshot.suppliers));
  setKey('clients', filterValidIdList(snapshot.clients));
  setKey('purchaseOrders', filterValidIdList(snapshot.purchaseOrders));
  setKey('supplierReturns', filterValidIdList(snapshot.supplierReturns));
  setKey('serviceRepairs', restoredRepairs);
  setKey('serializedUnits', restoredSerialized);
  setKey('serializedAssets', restoredAssets);
  setKey('letterheadTemplates', filterValidIdList(snapshot.letterheadTemplates));
  setKey('digitalSignatures', filterValidIdList(snapshot.digitalSignatures));
  setKey('auditLogs', cleanAuditLogs);

  // Commit ALL restored collections (including serviceRepairs & serializedUnits) in one single
  // all-or-nothing multi-path update() so a restore can never leave the workspace partially restored (DB-06).
  await update(ref(rtdb), updates);
  for (const key of Array.from(activeCloudMirrorKeys)) {
    if (key.startsWith(`${tenantId}::`)) {
      activeCloudMirrorKeys.delete(key);
    }
  }
}

/**
 * Clears flushMeta barrier when an administrator intentionally restores a historical backup snapshot.
 */
export async function clearFlushMetaInFirebase(
  tenantId: string,
  _isMasterTenant?: boolean
): Promise<void> {
  try {
    if (!tenantId || !firebaseAuth.currentUser) return;
    await set(ref(rtdb, `tenantsData/${tenantId}/flushMeta`), null);
  } catch (err) {
    console.warn('Failed clearing flushMeta in Firebase:', err);
  }
}

export function subscribeToFirebaseFlushMeta(
  onData: (meta: FlushMeta | null) => void,
  onError?: (err: Error) => void,
  tenantId = 'tenant-apex-main'
): () => void {
  if (!tenantId || !firebaseAuth.currentUser) return () => {};
  const flushRef = ref(rtdb, `tenantsData/${tenantId}/flushMeta`);
  const unsubscribe = onValue(
    flushRef,
    (snapshot: DataSnapshot) => {
      const val = snapshot.val();
      if (val && typeof val === 'object' && 'flushedAtMs' in val) {
        onData(val as FlushMeta);
      } else {
        onData(null);
      }
    },
    (error) => {
      console.warn('Firebase flushMeta subscription error:', error);
      if (onError) onError(error);
    }
  );
  return unsubscribe;
}

/**
 * Realtime sync listeners for Multi-Tenant Accounts
 */
export function subscribeToFirebaseTenants(
  onData: (tenants: Tenant[]) => void,
  onError?: (err: Error) => void
): () => void {
  if (!isMasterOwnerFirebaseSession()) return () => {};
  const tenantsRef = ref(rtdb, 'saasTenants');
  const unsubscribe = onValue(
    tenantsRef,
    (snapshot: DataSnapshot) => {
      const val = snapshot.val();
      if (val !== null && val !== undefined) {
        const normalized = normalizeFirebaseList<Tenant>(val);
        onData(normalized);
      }
    },
    (error) => {
      console.warn('Firebase saasTenants subscription error:', error);
      if (onError) onError(error);
    }
  );
  return unsubscribe;
}

export interface WriteTenantsOptions {
  /** Only these tenant IDs were modified locally; all other cloud tenants stay untouched. */
  changedTenantIds?: string[];
  /**
   * When false (default for non-billing metadata edits like config/name/email updates),
   * always preserve the live cloud `subscription` object so stale local state can never
   * downgrade an active paid plan back to a free trial.
   */
  allowSubscriptionOverwrite?: boolean;
  /**
   * When true (used for global pricing sync), update only monthlyPrice/annualPrice on top
   * of each cloud tenant's existing subscription plan/status/dates.
   */
  pricingSyncOnly?: boolean;
}

async function readRawTenantEntriesAtPath(
  path: string
): Promise<{ ok: boolean; entries: Array<{ key: string; tenant: Tenant }> }> {
  try {
    const snap = await get(ref(rtdb, path));
    if (!snap.exists()) return { ok: true, entries: [] };
    const val = snap.val();
    if (Array.isArray(val)) {
      const entries = val
        .map((t, idx) => (t && typeof t === 'object' && (t as Tenant).id ? { key: String(idx), tenant: t as Tenant } : null))
        .filter((x): x is { key: string; tenant: Tenant } => Boolean(x));
      return { ok: true, entries };
    }
    if (val && typeof val === 'object') {
      const entries = Object.entries(val as Record<string, Tenant>)
        .map(([key, t]) => (t && typeof t === 'object' && t.id ? { key, tenant: t } : null))
        .filter((x): x is { key: string; tenant: Tenant } => Boolean(x));
      return { ok: true, entries };
    }
    return { ok: true, entries: [] };
  } catch (err) {
    console.warn(`Failed reading raw tenant map at ${path}:`, err);
    return { ok: false, entries: [] };
  }
}

function toSafeTenantRtdbKey(tenantId: string): string {
  return tenantId.replace(/[.#$[\]/]/g, '_');
}

export async function writeTenantsToFirebase(
  tenants: Tenant[],
  options: WriteTenantsOptions = {}
): Promise<Tenant[]> {
  const { changedTenantIds, allowSubscriptionOverwrite = false, pricingSyncOnly = false } = options;
  try {
    if (!isMasterOwnerFirebaseSession()) return tenants;

    // Read live cloud saasTenants + mirror + saasDeletedTenants preserving exact child keys
    // so concurrent tenant signups and payment webhooks at other keys are NEVER overwritten.
    const [primarySnap, mirrorSnap, remoteDeleted] = await Promise.all([
      readRawTenantEntriesAtPath('saasTenants'),
      readRawTenantEntriesAtPath('tenantsData/tenant-apex-main/tenants'),
      fetchDeletedTenantsFromFirebase(),
    ]);

    if (!primarySnap.ok && !mirrorSnap.ok) {
      return tenants;
    }

    const deletedIds = new Set<string>(
      Object.entries(remoteDeleted || {})
        .filter(([id, val]) => Boolean(val) && id !== 'tenant-apex-main')
        .map(([id]) => id)
    );

    const primaryKeyById = new Map<string, string>();
    const mirrorKeyById = new Map<string, string>();
    const cloudMap = new Map<string, Tenant>();

    for (const entry of mirrorSnap.entries) {
      const id = entry.tenant.id;
      if (id === 'tenant-apex-main' || !deletedIds.has(id)) {
        if (!mirrorKeyById.has(id)) mirrorKeyById.set(id, entry.key);
        cloudMap.set(id, entry.tenant);
      }
    }
    for (const entry of primarySnap.entries) {
      const id = entry.tenant.id;
      if (id === 'tenant-apex-main' || !deletedIds.has(id)) {
        if (!primaryKeyById.has(id)) primaryKeyById.set(id, entry.key);
        cloudMap.set(id, entry.tenant);
      }
    }

    const localMap = new Map<string, Tenant>();
    tenants.forEach((t) => {
      if (t && t.id && (t.id === 'tenant-apex-main' || !deletedIds.has(t.id))) {
        localMap.set(t.id, t);
      }
    });

    const targetIds =
      changedTenantIds && changedTenantIds.length > 0
        ? new Set<string>(changedTenantIds)
        : null;

    const mergedMap = new Map<string, Tenant>(cloudMap);
    const updates: Record<string, unknown> = {};

    const idsToApply = targetIds ? Array.from(targetIds) : Array.from(localMap.keys());
    for (const id of idsToApply) {
      if (id !== 'tenant-apex-main' && deletedIds.has(id)) continue;
      const localTenant = localMap.get(id);
      if (!localTenant) continue;
      const cloudTenant = cloudMap.get(id);

      let nextTenant: Tenant;
      if (!cloudTenant) {
        nextTenant = localTenant;
      } else if (pricingSyncOnly) {
        nextTenant = {
          ...cloudTenant,
          subscription: {
            ...cloudTenant.subscription,
            monthlyPrice: localTenant.subscription?.monthlyPrice ?? cloudTenant.subscription?.monthlyPrice,
            annualPrice: localTenant.subscription?.annualPrice ?? cloudTenant.subscription?.annualPrice,
          },
        };
      } else if (allowSubscriptionOverwrite) {
        nextTenant = {
          ...cloudTenant,
          ...localTenant,
          subscription: localTenant.subscription || cloudTenant.subscription,
        };
      } else {
        // Metadata-only update: strictly preserve the live cloud subscription object.
        nextTenant = {
          ...cloudTenant,
          ...localTenant,
          subscription: cloudTenant.subscription || localTenant.subscription,
        };
      }

      mergedMap.set(id, nextTenant);
      const sanitizedList = sanitizeData(enforceRtdbSchemaForKey('tenants', [nextTenant])) as Tenant[];
      const cleanSingle = sanitizedList?.[0];
      if (!cleanSingle || !cleanSingle.id) continue;

      const safeKey = toSafeTenantRtdbKey(id);
      const primaryKey = primaryKeyById.get(id) || safeKey;
      const mirrorKey = mirrorKeyById.get(id) || safeKey;
      updates[`saasTenants/${primaryKey}`] = cleanSingle;
      updates[`tenantsData/tenant-apex-main/tenants/${mirrorKey}`] = cleanSingle;
    }

    const mergedTenants = Array.from(mergedMap.values());
    if (Object.keys(updates).length === 0) return mergedTenants.length > 0 ? mergedTenants : tenants;

    await update(ref(rtdb), updates);
    return mergedTenants;
  } catch (err) {
    console.warn('Failed to write saasTenants to Firebase:', err);
    return tenants;
  }
}

export async function fetchTenantsFromFirebase(): Promise<Tenant[]> {
  try {
    if (!isMasterOwnerFirebaseSession()) return [];
    const snap = await get(ref(rtdb, 'saasTenants'));
    if (snap.exists()) {
      const val = snap.val();
      const list = normalizeFirebaseList<Tenant>(val);
      if (list.length > 0) return list;
    }
    const fallbackSnap = await get(ref(rtdb, 'tenantsData/tenant-apex-main/tenants'));
    if (fallbackSnap.exists()) {
      return normalizeFirebaseList<Tenant>(fallbackSnap.val());
    }
    return [];
  } catch (err) {
    console.warn('Failed to fetch saasTenants from Firebase:', err);
    return [];
  }
}

export function subscribeToFirebaseDeletedTenants(
  onData: (deletedMap: Record<string, number>) => void,
  onError?: (err: Error) => void
): () => void {
  if (!isMasterOwnerFirebaseSession()) return () => {};
  const deletedRef = ref(rtdb, 'saasDeletedTenants');
  const unsubscribe = onValue(
    deletedRef,
    (snapshot: DataSnapshot) => {
      const val = snapshot.val();
      if (val && typeof val === 'object' && !Array.isArray(val)) {
        onData(val as Record<string, number>);
      } else {
        onData({});
      }
    },
    (error) => {
      console.warn('Firebase saasDeletedTenants subscription error:', error);
      if (onError) onError(error);
    }
  );
  return unsubscribe;
}

export async function fetchDeletedTenantsFromFirebase(): Promise<Record<string, number>> {
  try {
    if (!isMasterOwnerFirebaseSession()) return {};
    const snap = await get(ref(rtdb, 'saasDeletedTenants'));
    if (snap.exists()) {
      const val = snap.val();
      if (val && typeof val === 'object' && !Array.isArray(val)) {
        return val as Record<string, number>;
      }
    }
    return {};
  } catch (err) {
    console.warn('Failed to fetch saasDeletedTenants from Firebase:', err);
    return {};
  }
}

export async function deleteTenantInFirebase(
  tenantId: string,
  _updatedTenants: Tenant[]
): Promise<void> {
  try {
    if (!isMasterOwnerFirebaseSession()) return;
    if (!tenantId || tenantId === 'tenant-apex-main') return;

    // Delete only the exact matching child keys at saasTenants and its mirror so concurrent
    // signups or live subscription upgrades for other tenants are never overwritten.
    const [primarySnap, mirrorSnap] = await Promise.all([
      readRawTenantEntriesAtPath('saasTenants'),
      readRawTenantEntriesAtPath('tenantsData/tenant-apex-main/tenants'),
    ]);

    const updates: Record<string, unknown> = {
      [`saasDeletedTenants/${tenantId}`]: Date.now(),
      [`tenantsData/${tenantId}`]: null,
    };

    if (primarySnap.ok) {
      const remainingPrimaryCount = primarySnap.entries.filter((e) => e.tenant.id !== tenantId).length;
      if (remainingPrimaryCount > 0) {
        for (const entry of primarySnap.entries) {
          if (entry.tenant.id === tenantId) {
            updates[`saasTenants/${entry.key}`] = null;
          }
        }
      }
    }
    if (mirrorSnap.ok) {
      const remainingMirrorCount = mirrorSnap.entries.filter((e) => e.tenant.id !== tenantId).length;
      if (remainingMirrorCount > 0) {
        for (const entry of mirrorSnap.entries) {
          if (entry.tenant.id === tenantId) {
            updates[`tenantsData/tenant-apex-main/tenants/${entry.key}`] = null;
          }
        }
      }
    }

    await update(ref(rtdb), updates);
  } catch (err) {
    console.warn(`Failed to atomically delete tenant ${tenantId} from Firebase:`, err);
  }
}

const TENANT_OBJECT_KEYS = new Set<string>(['config', 'flushMeta', 'platformPricing']);

// Whitelisted RTDB cloud mirror fields under `tenantsData/$tenantId/config` so newly added collections
// (`serviceRepairs` and `serializedUnits`) persist reliably in Firebase RTDB even before database.rules.json is redeployed.
const CONFIG_CLOUD_MIRROR_KEYS: Record<string, string> = {
  serviceRepairs: '__cloudServiceRepairs',
  serializedUnits: '__cloudSerializedUnits',
};

const INTERNAL_CONFIG_MIRROR_FIELDS = new Set<string>(Object.values(CONFIG_CLOUD_MIRROR_KEYS));

function stripInternalConfigMirrors<T>(val: T): T {
  if (!val || typeof val !== 'object' || Array.isArray(val)) return val;
  const copy = { ...(val as Record<string, unknown>) };
  let changed = false;
  INTERNAL_CONFIG_MIRROR_FIELDS.forEach((field) => {
    if (field in copy) {
      delete copy[field];
      changed = true;
    }
  });
  return changed ? (copy as T) : val;
}

// Tracks recent in-flight, queued, or failed Firebase writes per (tenantId, key) so stale/empty cloud snapshots
// NEVER wipe newly created local Purchase Orders, GRNs, Repairs, or Serialized Units, and older retries
// NEVER overwrite newer writes.
interface PendingWriteState {
  startedAtMs: number;
  status: 'in_flight' | 'queued' | 'failed' | 'confirmed';
  confirmedAtMs?: number;
  seq: number;
}
interface QueuedCloudWrite {
  tenantId: string;
  key: string;
  data: unknown;
  seq: number;
  queuedAtMs: number;
}

const MAX_QUEUED_WRITE_AGE_MS = 10 * 60 * 1000;
const TRANSACTIONAL_ARRAY_COLLECTIONS = new Set<string>([
  'stockRequests',
  'mainStockEntries',
  'teamIssues',
  'teamReturns',
  'projectUsages',
  'crossProjectRequests',
  'clientFreeIssues',
  'branchReturns',
  'damagedRestorations',
  'purchaseOrders',
  'supplierReturns',
  'serviceRepairs',
  'serializedUnits',
  'serializedAssets',
  'auditLogs',
]);
const tenantWriteTracker = new Map<string, PendingWriteState>();
const tenantWriteSeq = new Map<string, number>();
const pendingCloudWrites = new Map<string, QueuedCloudWrite>();
const lastWritePayloadRef = new Map<string, { dataRef: unknown; startedAtMs: number }>();
const activeCloudMirrorKeys = new Set<string>();
const knownDeletedRecordIdsByTenant = new Map<string, Set<string>>();
const pendingAtomicBatches = new Map<string, Map<string, unknown>>();
const atomicBatchTimers = new Map<string, ReturnType<typeof setTimeout>>();
let isFlushingPendingWrites = false;

function recordKnownDeletedIds(tenantId: string, ids: unknown): void {
  if (!tenantId) return;
  if (!Array.isArray(ids)) return;
  const set = knownDeletedRecordIdsByTenant.get(tenantId) || new Set<string>();
  for (const id of ids) {
    if (typeof id === 'string' && id.trim().length > 0) {
      set.add(id.trim());
    }
  }
  knownDeletedRecordIdsByTenant.set(tenantId, set);
}

function getKnownDeletedIdsSet(tenantId: string, extraDeleted?: Set<string>): Set<string> {
  const merged = new Set<string>(knownDeletedRecordIdsByTenant.get(tenantId) || []);
  if (extraDeleted) {
    for (const id of extraDeleted) merged.add(id);
  }
  return merged;
}

export function clearPendingFirebaseWrites(tenantId?: string): void {
  if (!tenantId) {
    for (const timer of atomicBatchTimers.values()) {
      clearTimeout(timer);
    }
    atomicBatchTimers.clear();
    pendingAtomicBatches.clear();
    pendingCloudWrites.clear();
    tenantWriteTracker.clear();
    lastWritePayloadRef.clear();
    knownDeletedRecordIdsByTenant.clear();
    return;
  }
  const pendingTimer = atomicBatchTimers.get(tenantId);
  if (pendingTimer) {
    clearTimeout(pendingTimer);
    atomicBatchTimers.delete(tenantId);
  }
  pendingAtomicBatches.delete(tenantId);
  knownDeletedRecordIdsByTenant.delete(tenantId);
  const prefix = `${tenantId}::`;
  for (const k of Array.from(pendingCloudWrites.keys())) {
    if (k.startsWith(prefix)) {
      pendingCloudWrites.delete(k);
    }
  }
  for (const k of Array.from(lastWritePayloadRef.keys())) {
    if (k.startsWith(prefix)) {
      lastWritePayloadRef.delete(k);
    }
  }
  for (const k of Array.from(tenantWriteTracker.keys())) {
    if (k.startsWith(prefix)) {
      // Bump sequence so any in-flight retry for this tenant aborts immediately
      tenantWriteSeq.set(k, (tenantWriteSeq.get(k) || 0) + 1);
      tenantWriteTracker.delete(k);
    }
  }
}

export function getPendingFirebaseWriteCount(tenantId?: string): number {
  const now = Date.now();
  let count = 0;
  for (const [k, entry] of pendingCloudWrites.entries()) {
    if (now - entry.queuedAtMs > MAX_QUEUED_WRITE_AGE_MS) {
      pendingCloudWrites.delete(k);
      continue;
    }
    if (!tenantId || entry.tenantId === tenantId) {
      count += 1;
    }
  }
  return count;
}

export function isFirebaseWritePendingOrInFlight(tenantId: string, key: string): boolean {
  if (!tenantId || !key) return false;
  const trackKey = `${tenantId}::${key}`;
  const queued = pendingCloudWrites.get(trackKey);
  if (queued) {
    if (Date.now() - queued.queuedAtMs <= MAX_QUEUED_WRITE_AGE_MS) {
      return true;
    }
    pendingCloudWrites.delete(trackKey);
  }
  const state = tenantWriteTracker.get(trackKey);
  if (!state) return false;
  const now = Date.now();
  if (state.status === 'in_flight') {
    return now - state.startedAtMs < 30_000;
  }
  if (state.status === 'queued') {
    return now - state.startedAtMs < MAX_QUEUED_WRITE_AGE_MS;
  }
  return false;
}

export function hasUnconfirmedFirebaseWrite(tenantId: string, key: string): boolean {
  if (!tenantId || !key) return false;
  if (isFirebaseWritePendingOrInFlight(tenantId, key)) return true;
  const state = tenantWriteTracker.get(`${tenantId}::${key}`);
  if (!state) return false;
  const now = Date.now();
  if (state.status === 'failed') {
    return now - state.startedAtMs < 60_000;
  }
  if (state.status === 'confirmed' && state.confirmedAtMs) {
    // Brief echo grace window right after local commit
    return now - state.confirmedAtMs < 1_500;
  }
  return false;
}

/**
 * Subscribes to Firebase Realtime Database's live `.info/connected` socket status
 * so mobile, tablet, and desktop clients know immediately when RTDB connects or drops.
 */
export function subscribeToFirebaseConnection(
  onChange: (connected: boolean) => void
): () => void {
  try {
    const connRef = ref(rtdb, '.info/connected');
    return onValue(
      connRef,
      (snap: DataSnapshot) => {
        onChange(snap.val() === true);
      },
      () => {
        onChange(false);
      }
    );
  } catch {
    onChange(false);
    return () => {};
  }
}

/**
 * Forces the Firebase RTDB SDK to resume its WebSocket connection immediately
 * (essential after mobile browsers wake from background sleep or switch Wi-Fi/4G).
 */
export function reconnectFirebaseRealtime(): void {
  try {
    goOnline(rtdb);
  } catch {
    // ignore reconnect errors when SDK is already online
  }
}

function getRecordRecencyMs(obj: any): number {
  if (!obj || typeof obj !== 'object') return 0;
  const fields = [
    obj.updatedAt,
    obj.lastEditedAt,
    obj.deletedAt,
    obj.acceptanceDate,
    obj.approvalDate,
    obj.timestamp,
    obj.createdAt,
  ];
  let best = 0;
  for (const val of fields) {
    if (typeof val !== 'string' || !val) continue;
    const ms = Date.parse(val);
    if (!Number.isNaN(ms) && ms > best) best = ms;
  }
  return best;
}

function mergeOfflineArrayWithCloud(
  localList: unknown[],
  remoteList: unknown[],
  deletedIds: Set<string>
): unknown[] {
  const byId = new Map<string, any>();
  for (const rec of remoteList) {
    if (rec && typeof rec === 'object' && typeof (rec as any).id === 'string' && (rec as any).id) {
      if (!deletedIds.has((rec as any).id)) {
        byId.set((rec as any).id, rec);
      }
    }
  }
  for (const rec of localList) {
    if (rec && typeof rec === 'object' && typeof (rec as any).id === 'string' && (rec as any).id) {
      const id = (rec as any).id;
      if (deletedIds.has(id)) continue;
      const existing = byId.get(id);
      if (!existing) {
        byId.set(id, rec);
      } else {
        const localMs = getRecordRecencyMs(rec);
        const remoteMs = getRecordRecencyMs(existing);
        byId.set(id, localMs >= remoteMs ? { ...existing, ...rec } : { ...rec, ...existing });
      }
    }
  }
  return Array.from(byId.values());
}

function mergeTransactionalArray(
  key: string,
  localList: unknown[],
  remoteRaw: unknown,
  deletedIds: Set<string>
): unknown[] | null {
  const remoteList = normalizeFirebaseList<any>(remoteRaw);
  const merged = mergeOfflineArrayWithCloud(localList, remoteList, deletedIds);
  // Preserve newest-first ordering from localList, followed by concurrent records added by other devices
  const mergedById = new Map<string, any>();
  for (const rec of merged) {
    if (rec && typeof rec === 'object' && typeof (rec as any).id === 'string' && (rec as any).id) {
      mergedById.set((rec as any).id, rec);
    }
  }
  const ordered: any[] = [];
  const emitted = new Set<string>();
  for (const rec of localList) {
    const id = rec && typeof rec === 'object' && typeof (rec as any).id === 'string' ? (rec as any).id : '';
    if (!id || emitted.has(id) || !mergedById.has(id)) continue;
    ordered.push(mergedById.get(id));
    emitted.add(id);
  }
  for (const [id, rec] of mergedById.entries()) {
    if (!emitted.has(id)) {
      ordered.push(rec);
    }
  }

  let finalList = ordered;
  if (key === 'auditLogs') {
    finalList = finalList
      .sort((a, b) => getRecordRecencyMs(b) - getRecordRecencyMs(a))
      .slice(0, 2500);
  }

  const schemaSafe = enforceRtdbSchemaForKey(key, finalList);
  return Array.isArray(schemaSafe) && schemaSafe.length > 0 ? sanitizeData(schemaSafe) : null;
}

/**
 * Safely flushes queued offline/deferred writes back to Firebase RTDB upon reconnect.
 * Uses Firebase RTDB runTransaction() for deletedRecordIds and array collections so concurrent
 * reconnecting devices merge atomically without read-modify-write races (DB-07).
 */
export async function flushPendingFirebaseWrites(tenantId?: string): Promise<number> {
  if (isFlushingPendingWrites || !firebaseAuth.currentUser) return 0;
  if (typeof navigator !== 'undefined' && navigator.onLine === false) return 0;

  isFlushingPendingWrites = true;
  let flushedCount = 0;
  try {
    const now = Date.now();
    const entries = Array.from(pendingCloudWrites.entries()).filter(([, item]) => {
      if (now - item.queuedAtMs > MAX_QUEUED_WRITE_AGE_MS) {
        pendingCloudWrites.delete(`${item.tenantId}::${item.key}`);
        return false;
      }
      return !tenantId || item.tenantId === tenantId;
    });

    for (const [trackKey, entry] of entries) {
      if (!firebaseAuth.currentUser) break;
      if (tenantWriteSeq.get(trackKey) !== entry.seq) {
        pendingCloudWrites.delete(trackKey);
        continue;
      }
      try {
        if (entry.key === 'deletedRecordIds' && Array.isArray(entry.data)) {
          const cleanLocalIds = entry.data.filter(
            (v): v is string => typeof v === 'string' && v.trim().length > 0
          );
          recordKnownDeletedIds(entry.tenantId, cleanLocalIds);
          const delRef = ref(rtdb, `tenantsData/${entry.tenantId}/deletedRecordIds`);
          await runTransaction(delRef, (currentRemote) => {
            const remoteIds = normalizeFirebaseList<string>(currentRemote).filter(
              (v): v is string => typeof v === 'string' && v.trim().length > 0
            );
            const mergedIds = Array.from(new Set<string>([...remoteIds, ...cleanLocalIds]));
            return mergedIds.length > 0 ? mergedIds : null;
          });
          if (tenantWriteSeq.get(trackKey) === entry.seq) {
            pendingCloudWrites.delete(trackKey);
            tenantWriteTracker.set(trackKey, {
              startedAtMs: entry.queuedAtMs,
              status: 'confirmed',
              confirmedAtMs: Date.now(),
              seq: entry.seq,
            });
          }
          flushedCount += 1;
          continue;
        }

        if (Array.isArray(entry.data) && !TENANT_OBJECT_KEYS.has(entry.key) && entry.key !== 'backups') {
          const [remoteFlush, remoteDeleted] = await Promise.all([
            fetchTenantDataFromFirebase<FlushMeta>(entry.tenantId, 'flushMeta'),
            fetchTenantDataFromFirebase<string[]>(entry.tenantId, 'deletedRecordIds'),
          ]);
          // Never resurrect pre-flush offline writes after another device flushed this workspace
          if (remoteFlush && typeof remoteFlush.flushedAtMs === 'number' && remoteFlush.flushedAtMs > entry.queuedAtMs) {
            pendingCloudWrites.delete(trackKey);
            continue;
          }
          if (Array.isArray(remoteDeleted)) {
            recordKnownDeletedIds(entry.tenantId, remoteDeleted);
          }
          if (tenantWriteSeq.get(trackKey) !== entry.seq) {
            pendingCloudWrites.delete(trackKey);
            continue;
          }
          const deletedSet = getKnownDeletedIdsSet(entry.tenantId);
          const targetRef = ref(rtdb, `tenantsData/${entry.tenantId}/${entry.key}`);
          await runTransaction(targetRef, (currentRemote) =>
            mergeTransactionalArray(entry.key, entry.data as unknown[], currentRemote, deletedSet)
          );
          if (tenantWriteSeq.get(trackKey) === entry.seq) {
            pendingCloudWrites.delete(trackKey);
            tenantWriteTracker.set(trackKey, {
              startedAtMs: entry.queuedAtMs,
              status: 'confirmed',
              confirmedAtMs: Date.now(),
              seq: entry.seq,
            });
          }
          flushedCount += 1;
          continue;
        }

        if (tenantWriteSeq.get(trackKey) !== entry.seq) {
          pendingCloudWrites.delete(trackKey);
          continue;
        }

        pendingCloudWrites.delete(trackKey);
        await writeTenantDataToFirebase(entry.tenantId, entry.key, entry.data, { bypassDedup: true });
        flushedCount += 1;
      } catch (err) {
        console.warn(`Deferred flush failed for ${trackKey}:`, err);
      }
    }
  } finally {
    isFlushingPendingWrites = false;
  }
  return flushedCount;
}

/**
 * Realtime sync functions for Tenant-specific Data (Users, Sites, Items, Teams, Config, etc.)
 */
export function subscribeToFirebaseTenantData<T>(
  tenantId: string,
  key: string,
  onData: (data: T) => void,
  onError?: (err: Error) => void
): () => void {
  if (!tenantId || !firebaseAuth.currentUser) return () => {};

  const mirrorField = CONFIG_CLOUD_MIRROR_KEYS[key];
  if (mirrorField) {
    let disposed = false;
    let mirrorCheckedOnce = false;
    let unsubMirror: (() => void) | null = null;
    let nativeList: any[] = [];
    let mirrorList: any[] = [];

    const nativeRef = ref(rtdb, `tenantsData/${tenantId}/${key}`);
    const mirrorRef = ref(rtdb, `tenantsData/${tenantId}/config/${mirrorField}`);
    const mirrorTrackKey = `${tenantId}::${mirrorField}`;

    const emitBest = () => {
      if (disposed) return;
      const chosen = nativeList.length > 0 ? nativeList : mirrorList;
      onData(chosen as unknown as T);
    };

    const attachFallbackMirrorListener = () => {
      if (disposed || unsubMirror) return;
      unsubMirror = onValue(
        mirrorRef,
        (snapshot: DataSnapshot) => {
          const val = snapshot.val();
          mirrorList =
            val !== null && val !== undefined && (Array.isArray(val) || typeof val === 'object')
              ? normalizeFirebaseList<any>(val)
              : [];
          if (mirrorList.length > 0) {
            activeCloudMirrorKeys.add(mirrorTrackKey);
          } else {
            activeCloudMirrorKeys.delete(mirrorTrackKey);
          }
          emitBest();
        },
        (error) => {
          console.warn(`Firebase tenant ${tenantId}/config/${mirrorField} mirror subscription notice:`, error);
        }
      );
    };

    const unsubNative = onValue(
      nativeRef,
      (snapshot: DataSnapshot) => {
        const val = snapshot.val();
        nativeList =
          val !== null && val !== undefined && (Array.isArray(val) || typeof val === 'object')
            ? normalizeFirebaseList<any>(val)
            : [];
        if (nativeList.length === 0 && !mirrorCheckedOnce && !unsubMirror) {
          mirrorCheckedOnce = true;
          get(mirrorRef)
            .then((mirrorSnap) => {
              if (disposed) return;
              const mVal = mirrorSnap.val();
              mirrorList =
                mVal !== null && mVal !== undefined && (Array.isArray(mVal) || typeof mVal === 'object')
                  ? normalizeFirebaseList<any>(mVal)
                  : [];
              if (mirrorList.length > 0) {
                activeCloudMirrorKeys.add(mirrorTrackKey);
              } else {
                activeCloudMirrorKeys.delete(mirrorTrackKey);
              }
              emitBest();
            })
            .catch(() => {
              emitBest();
            });
          return;
        }
        emitBest();
      },
      (error) => {
        console.warn(`Firebase tenant ${tenantId}/${key} native subscription notice:`, error);
        attachFallbackMirrorListener();
        if (onError) onError(error);
      }
    );

    return () => {
      disposed = true;
      unsubNative();
      if (unsubMirror) unsubMirror();
    };
  }

  const dataRef = ref(rtdb, `tenantsData/${tenantId}/${key}`);
  const isObjectKey = TENANT_OBJECT_KEYS.has(key);
  const unsubscribe = onValue(
    dataRef,
    (snapshot: DataSnapshot) => {
      const val = snapshot.val();
      if (val === null || val === undefined) {
        if (!isObjectKey) {
          onData([] as unknown as T);
        } else if (key === 'flushMeta') {
          onData(null as unknown as T);
        }
        return;
      }
      if (isObjectKey) {
        if (typeof val === 'object' && !Array.isArray(val)) {
          const cleanObj = key === 'config' ? stripInternalConfigMirrors(val) : val;
          const normalizedObj = R2_ASSET_BEARING_KEYS.has(key)
            ? normalizeR2AssetUrlsDeep(cleanObj)
            : cleanObj;
          onData(normalizedObj as T);
        }
        return;
      }
      if (Array.isArray(val) || (typeof val === 'object' && val !== null)) {
        const normalized = normalizeFirebaseList<any>(val);
        if (key === 'deletedRecordIds') {
          recordKnownDeletedIds(tenantId, normalized);
        }
        const assetNormalized = R2_ASSET_BEARING_KEYS.has(key)
          ? normalizeR2AssetUrlsDeep(normalized)
          : normalized;
        onData((key === 'backups' ? sortAndDedupeBackups(assetNormalized) : assetNormalized) as T);
      } else {
        onData(val as T);
      }
    },
    (error) => {
      console.warn(`Firebase tenant ${tenantId}/${key} subscription error:`, error);
      if (onError) onError(error);
    }
  );
  return unsubscribe;
}

function enforceRtdbSchemaForKey(key: string, data: unknown): unknown {
  if (data === null || data === undefined) return data;
  if (key === 'config' && typeof data === 'object' && !Array.isArray(data)) {
    const cfg = stripInternalConfigMirrors(data as Record<string, any>);
    const safeName =
      typeof cfg.companyName === 'string' && cfg.companyName.trim().length > 0
        ? cfg.companyName.trim().slice(0, 195)
        : 'Apex Developer';
    return { ...cfg, companyName: safeName };
  }
  if (!Array.isArray(data)) return data;
  if (key === 'deletedRecordIds') {
    return data.filter((v): v is string => typeof v === 'string' && v.trim().length > 0);
  }
  if (key === 'auditLogs') {
    return data
      .filter((a: any) => a && typeof a.id === 'string' && a.id.length > 0 && typeof a.action === 'string')
      .slice(0, 2500)
      .map((a: any) => ({
        ...a,
        details: typeof a.details === 'string' && a.details.length > 3900 ? `${a.details.slice(0, 3897)}...` : a.details || '',
      }));
  }
  if (key === 'serializedUnits' || key === 'serializedAssets') {
    return data
      .filter(
        (u: any) =>
          u &&
          typeof u.id === 'string' &&
          u.id.trim().length > 0 &&
          typeof u.serialNumber === 'string' &&
          u.serialNumber.trim().length > 0 &&
          typeof u.itemId === 'string' &&
          u.itemId.trim().length > 0
      )
      .map((u: any) => ({
        ...u,
        id: u.id.trim(),
        serialNumber: u.serialNumber.trim(),
        itemId: u.itemId.trim(),
      }));
  }
  if (key === 'items') {
    return data
      .filter((it: any) => it && typeof it.id === 'string' && it.id.length > 0)
      .map((it: any) => ({
        ...it,
        itemCode: String(it.itemCode || it.id).slice(0, 75),
        itemName: String(it.itemName || it.itemCode || 'Item').slice(0, 235),
      }));
  }
  if (key === 'sites') {
    return data
      .filter((s: any) => s && typeof s.id === 'string' && s.id.length > 0)
      .map((s: any) => ({
        ...s,
        name: String(s.name || s.id).slice(0, 155),
      }));
  }
  if (key === 'teams') {
    return data
      .filter((t: any) => t && typeof t.id === 'string' && t.id.length > 0)
      .map((t: any) => ({
        ...t,
        teamName: String(t.teamName || t.id).slice(0, 155),
      }));
  }
  if (key === 'users') {
    return data
      .filter((u: any) => u && typeof u.id === 'string' && u.id.length > 0)
      .map((u: any) => ({
        ...u,
        username: String(u.username || u.id).slice(0, 155),
        role: String(u.role || 'Site Store In-Charge'),
      }));
  }
  if (key === 'tenants') {
    return data
      .filter((t: any) => t && typeof t.id === 'string' && typeof t.companyName === 'string' && typeof t.slug === 'string')
      .map((t: any) => ({
        ...t,
        companyName: t.companyName.trim().slice(0, 195),
        slug: t.slug.trim().slice(0, 115),
      }));
  }
  // All other record arrays require a string `id` per database.rules.json
  return data.filter((rec: any) => rec && typeof rec.id === 'string' && rec.id.length > 0);
}

export async function writeTenantDataToFirebase<T>(
  tenantId: string,
  key: string,
  data: T,
  options?: { bypassDedup?: boolean }
): Promise<void> {
  if (!tenantId) return;
  // Never queue or blindly overwrite the global tenants registry via writeTenantDataToFirebase;
  // always route tenant registry mutations through cloud-merged writeTenantsToFirebase().
  if (key === 'tenants') {
    if (isMasterOwnerFirebaseSession() && Array.isArray(data)) {
      await writeTenantsToFirebase(data as unknown as Tenant[], { allowSubscriptionOverwrite: false });
    }
    return;
  }
  const trackKey = `${tenantId}::${key}`;
  // Deduplicate immediate back-to-back writes of the exact same object/array reference (DB-10)
  const nowMs = Date.now();
  if (!options?.bypassDedup) {
    const prevPayload = lastWritePayloadRef.get(trackKey);
    if (prevPayload && prevPayload.dataRef === data && nowMs - prevPayload.startedAtMs < 500) {
      return;
    }
    lastWritePayloadRef.set(trackKey, { dataRef: data, startedAtMs: nowMs });
  }

  const mySeq = (tenantWriteSeq.get(trackKey) || 0) + 1;
  tenantWriteSeq.set(trackKey, mySeq);

  const isSuperseded = () => tenantWriteSeq.get(trackKey) !== mySeq;

  const queueForReconnect = () => {
    if (isSuperseded()) return;
    pendingCloudWrites.set(trackKey, {
      tenantId,
      key,
      data,
      seq: mySeq,
      queuedAtMs: Date.now(),
    });
    tenantWriteTracker.set(trackKey, {
      startedAtMs: Date.now(),
      status: 'queued',
      seq: mySeq,
    });
  };

  if (!firebaseAuth.currentUser) {
    queueForReconnect();
    return;
  }

  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    queueForReconnect();
    return;
  }

  tenantWriteTracker.set(trackKey, { startedAtMs: Date.now(), status: 'in_flight', seq: mySeq });

  const schemaSafe = enforceRtdbSchemaForKey(key, data);
  const payload = Array.isArray(schemaSafe) && schemaSafe.length === 0 ? null : sanitizeData(schemaSafe);
  const mirrorField = CONFIG_CLOUD_MIRROR_KEYS[key];

  const markConfirmed = () => {
    if (isSuperseded()) return;
    pendingCloudWrites.delete(trackKey);
    tenantWriteTracker.set(trackKey, {
      startedAtMs: Date.now(),
      status: 'confirmed',
      confirmedAtMs: Date.now(),
      seq: mySeq,
    });
  };

  // For `config`, use update() so internal whitelisted mirror children (__cloudServiceRepairs / __cloudSerializedUnits) are never clobbered
  if (key === 'config' && payload && typeof payload === 'object' && !Array.isArray(payload)) {
    const configRef = ref(rtdb, `tenantsData/${tenantId}/config`);
    try {
      if (isSuperseded()) return;
      await update(configRef, payload as Record<string, unknown>);
      markConfirmed();
      return;
    } catch {
      try {
        if (isSuperseded()) return;
        await set(configRef, payload);
        markConfirmed();
        return;
      } catch (err: any) {
        const msg = String(err?.message || err || '');
        if (msg.toUpperCase().includes('PERMISSION_DENIED')) {
          if (!isSuperseded()) {
            tenantWriteTracker.set(trackKey, { startedAtMs: Date.now(), status: 'failed', seq: mySeq });
          }
        } else {
          queueForReconnect();
        }
        console.warn(`Failed to write config for tenant ${tenantId} to Firebase:`, err);
        return;
      }
    }
  }

  if (key === 'deletedRecordIds' && Array.isArray(data)) {
    recordKnownDeletedIds(tenantId, data);
  }

  // For collections with a whitelisted cloud mirror (serviceRepairs, serializedUnits):
  // Use runTransaction() on native path so concurrent serial/repair updates never suffer last-write-wins overwrites (DB-04).
  if (mirrorField) {
    const nativeRef = ref(rtdb, `tenantsData/${tenantId}/${key}`);
    const mirrorRef = ref(rtdb, `tenantsData/${tenantId}/config/${mirrorField}`);
    const deletedSet = getKnownDeletedIdsSet(tenantId);
    let nativeOk = false;
    try {
      if (isSuperseded()) return;
      if (Array.isArray(data) && TRANSACTIONAL_ARRAY_COLLECTIONS.has(key)) {
        await runTransaction(nativeRef, (currentRemote) =>
          mergeTransactionalArray(key, data, currentRemote, deletedSet)
        );
      } else {
        await set(nativeRef, payload);
      }
      nativeOk = true;
    } catch (nativeErr) {
      console.warn(`Native RTDB path tenantsData/${tenantId}/${key} rejected (using whitelisted cloud mirror fallback):`, nativeErr);
    }

    try {
      if (isSuperseded()) return;
      const mirrorTrackKey = `${tenantId}::${mirrorField}`;
      // Persist to the whitelisted config mirror only when native fails, or clear it once if a stale mirror exists (DB-10)
      if (!nativeOk) {
        await set(mirrorRef, payload);
        activeCloudMirrorKeys.add(mirrorTrackKey);
      } else if (activeCloudMirrorKeys.has(mirrorTrackKey)) {
        await set(mirrorRef, null).catch(() => {});
        activeCloudMirrorKeys.delete(mirrorTrackKey);
      }
      markConfirmed();
      return;
    } catch (mirrorErr: any) {
      if (nativeOk) {
        markConfirmed();
        return;
      }
      const msg = String(mirrorErr?.message || mirrorErr || '');
      if (msg.toUpperCase().includes('PERMISSION_DENIED')) {
        if (!isSuperseded()) {
          tenantWriteTracker.set(trackKey, { startedAtMs: Date.now(), status: 'failed', seq: mySeq });
        }
      } else {
        queueForReconnect();
      }
      console.warn(`Failed to write ${key} (both native and cloud mirror) for tenant ${tenantId}:`, mirrorErr);
      return;
    }
  }

  const dataRef = ref(rtdb, `tenantsData/${tenantId}/${key}`);
  const useTransactionalMerge = Array.isArray(data) && TRANSACTIONAL_ARRAY_COLLECTIONS.has(key);
  const useDeletedIdsUnion = key === 'deletedRecordIds' && Array.isArray(data);
  const deletedSet = useTransactionalMerge ? getKnownDeletedIdsSet(tenantId) : undefined;
  const maxAttempts = 3;
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    if (isSuperseded()) return;
    try {
      if (useDeletedIdsUnion) {
        const cleanLocalIds = (data as unknown[]).filter(
          (v): v is string => typeof v === 'string' && v.trim().length > 0
        );
        await runTransaction(dataRef, (currentRemote) => {
          const remoteIds = normalizeFirebaseList<string>(currentRemote).filter(
            (v): v is string => typeof v === 'string' && v.trim().length > 0
          );
          const mergedIds = Array.from(new Set<string>([...remoteIds, ...cleanLocalIds]));
          return mergedIds.length > 0 ? mergedIds : null;
        });
      } else if (useTransactionalMerge) {
        await runTransaction(dataRef, (currentRemote) =>
          mergeTransactionalArray(key, data as unknown[], currentRemote, deletedSet!)
        );
      } else {
        await set(dataRef, payload);
      }
      markConfirmed();
      return;
    } catch (err: any) {
      if (isSuperseded()) return;
      const msg = String(err?.message || err || '');
      const isPermDenied = msg.toUpperCase().includes('PERMISSION_DENIED');
      if (isPermDenied) {
        tenantWriteTracker.set(trackKey, { startedAtMs: Date.now(), status: 'failed', seq: mySeq });
        console.warn(`Permission denied writing ${key} for tenant ${tenantId} to Firebase:`, err);
        return;
      }
      if (attempt === maxAttempts) {
        queueForReconnect();
        console.warn(`Queued ${key} for tenant ${tenantId} after ${maxAttempts} failed Firebase attempts:`, err);
        return;
      }
      await new Promise((r) => setTimeout(r, attempt * 1500));
    }
  }
}

/**
 * Commits multiple tenant collections (e.g., stockRequests/teamIssues/projectUsages + serializedUnits + auditLogs)
 * in ONE single atomic multi-path Firebase RTDB update() so stock ledgers, serial custody, and audit trails
 * either succeed together or fail together (DB-05).
 */
export async function writeTenantBatchToFirebase(
  tenantId: string,
  entries: Array<[string, unknown]>
): Promise<void> {
  if (!tenantId || entries.length === 0) return;
  if (entries.length === 1) {
    const [singleKey, singleData] = entries[0];
    await writeTenantDataToFirebase(tenantId, singleKey, singleData, { bypassDedup: true });
    return;
  }

  const batchMeta = entries.map(([key, data]) => {
    const trackKey = `${tenantId}::${key}`;
    const mySeq = (tenantWriteSeq.get(trackKey) || 0) + 1;
    tenantWriteSeq.set(trackKey, mySeq);
    return { key, data, trackKey, mySeq };
  });

  const queueAllForReconnect = () => {
    const now = Date.now();
    for (const item of batchMeta) {
      if (tenantWriteSeq.get(item.trackKey) !== item.mySeq) continue;
      pendingCloudWrites.set(item.trackKey, {
        tenantId,
        key: item.key,
        data: item.data,
        seq: item.mySeq,
        queuedAtMs: now,
      });
      tenantWriteTracker.set(item.trackKey, {
        startedAtMs: now,
        status: 'queued',
        seq: item.mySeq,
      });
    }
  };

  if (!firebaseAuth.currentUser || (typeof navigator !== 'undefined' && navigator.onLine === false)) {
    queueAllForReconnect();
    return;
  }

  const startedAtMs = Date.now();
  for (const item of batchMeta) {
    tenantWriteTracker.set(item.trackKey, { startedAtMs, status: 'in_flight', seq: item.mySeq });
  }

  const buildUpdates = async (): Promise<{
    updates: Record<string, unknown>;
    activeItems: typeof batchMeta;
    mirrorsToClear: string[];
  }> => {
    const updates: Record<string, unknown> = {};
    const activeItems: typeof batchMeta = [];
    const mirrorsToClear: string[] = [];

    for (const item of batchMeta) {
      if (item.key === 'deletedRecordIds' && Array.isArray(item.data)) {
        recordKnownDeletedIds(tenantId, item.data);
      }
    }

    // Fetch live remote snapshots for any transactional stock/serial collections in this batch
    // so concurrent edits from other devices are merged before the atomic multi-path update() (DB-04 + DB-05).
    const transactionalItems = batchMeta.filter(
      (item) =>
        tenantWriteSeq.get(item.trackKey) === item.mySeq &&
        Array.isArray(item.data) &&
        TRANSACTIONAL_ARRAY_COLLECTIONS.has(item.key)
    );
    const liveRemoteByKey = new Map<string, unknown>();
    if (transactionalItems.length > 0) {
      await Promise.all(
        transactionalItems.map(async (item) => {
          try {
            const snap = await get(ref(rtdb, `tenantsData/${tenantId}/${item.key}`));
            if (snap.exists()) {
              liveRemoteByKey.set(item.key, snap.val());
            }
          } catch {
            // Proceed with local payload if live pre-read transiently fails
          }
        })
      );
    }

    const deletedSet = getKnownDeletedIdsSet(tenantId);

    for (const item of batchMeta) {
      if (tenantWriteSeq.get(item.trackKey) !== item.mySeq) continue;

      let payload: unknown;
      if (
        Array.isArray(item.data) &&
        TRANSACTIONAL_ARRAY_COLLECTIONS.has(item.key) &&
        liveRemoteByKey.has(item.key)
      ) {
        payload = mergeTransactionalArray(item.key, item.data, liveRemoteByKey.get(item.key), deletedSet);
      } else {
        const schemaSafe = enforceRtdbSchemaForKey(item.key, item.data);
        payload =
          Array.isArray(schemaSafe) && schemaSafe.length === 0 ? null : sanitizeData(schemaSafe);
      }

      if (item.key === 'config' && payload && typeof payload === 'object' && !Array.isArray(payload)) {
        for (const [cfgField, cfgVal] of Object.entries(payload as Record<string, unknown>)) {
          updates[`tenantsData/${tenantId}/config/${cfgField}`] = cfgVal;
        }
      } else {
        updates[`tenantsData/${tenantId}/${item.key}`] = payload;
      }

      const mirrorField = CONFIG_CLOUD_MIRROR_KEYS[item.key];
      if (mirrorField) {
        const mirrorTrackKey = `${tenantId}::${mirrorField}`;
        if (activeCloudMirrorKeys.has(mirrorTrackKey)) {
          updates[`tenantsData/${tenantId}/config/${mirrorField}`] = null;
          mirrorsToClear.push(mirrorTrackKey);
        }
      }
      activeItems.push(item);
    }

    return { updates, activeItems, mirrorsToClear };
  };

  const maxAttempts = 3;
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    const { updates, activeItems, mirrorsToClear } = await buildUpdates();
    if (activeItems.length === 0 || Object.keys(updates).length === 0) return;

    try {
      await update(ref(rtdb), updates);
      const confirmedAtMs = Date.now();
      for (const mirrorTrackKey of mirrorsToClear) {
        activeCloudMirrorKeys.delete(mirrorTrackKey);
      }
      for (const item of activeItems) {
        if (tenantWriteSeq.get(item.trackKey) !== item.mySeq) continue;
        pendingCloudWrites.delete(item.trackKey);
        tenantWriteTracker.set(item.trackKey, {
          startedAtMs,
          status: 'confirmed',
          confirmedAtMs,
          seq: item.mySeq,
        });
      }
      return;
    } catch (err: any) {
      const msg = String(err?.message || err || '');
      if (msg.toUpperCase().includes('PERMISSION_DENIED')) {
        for (const item of activeItems) {
          if (tenantWriteSeq.get(item.trackKey) !== item.mySeq) continue;
          tenantWriteTracker.set(item.trackKey, { startedAtMs, status: 'failed', seq: item.mySeq });
        }
        console.warn(`Permission denied on atomic multi-path write for tenant ${tenantId}:`, err);
        return;
      }
      if (attempt === maxAttempts) {
        queueAllForReconnect();
        console.warn(
          `Queued atomic batch (${activeItems.map((i) => i.key).join(', ')}) for tenant ${tenantId} after ${maxAttempts} failed attempts:`,
          err
        );
        return;
      }
      await new Promise((r) => setTimeout(r, attempt * 1500));
    }
  }
}

function flushAtomicTenantBatch(tenantId: string): void {
  const timer = atomicBatchTimers.get(tenantId);
  if (timer) {
    clearTimeout(timer);
    atomicBatchTimers.delete(tenantId);
  }
  const batchMap = pendingAtomicBatches.get(tenantId);
  if (!batchMap || batchMap.size === 0) return;
  pendingAtomicBatches.delete(tenantId);
  const entries = Array.from(batchMap.entries());
  void writeTenantBatchToFirebase(tenantId, entries);
}

if (typeof window !== 'undefined') {
  window.addEventListener('pagehide', () => {
    for (const tid of Array.from(pendingAtomicBatches.keys())) {
      flushAtomicTenantBatch(tid);
    }
  });
}

/**
 * Coalesces multi-collection writes executed within the same UI operation / React commit frame
 * (e.g., stockRequests + serializedUnits + auditLogs) into a single atomic RTDB multi-path update() (DB-05).
 */
export function enqueueAtomicTenantWrite<T>(tenantId: string, key: string, data: T): void {
  if (!tenantId) return;
  if (key === 'tenants') {
    void writeTenantDataToFirebase(tenantId, key, data);
    return;
  }

  const trackKey = `${tenantId}::${key}`;
  const nowMs = Date.now();
  const prevPayload = lastWritePayloadRef.get(trackKey);
  if (prevPayload && prevPayload.dataRef === data && nowMs - prevPayload.startedAtMs < 500) {
    return;
  }
  lastWritePayloadRef.set(trackKey, { dataRef: data, startedAtMs: nowMs });

  // Mark in-flight immediately so incoming real-time snapshots during the 0ms batch window never overwrite local optimistic state
  const currentSeq = tenantWriteSeq.get(trackKey) || 0;
  tenantWriteTracker.set(trackKey, { startedAtMs: nowMs, status: 'in_flight', seq: currentSeq });

  let batchMap = pendingAtomicBatches.get(tenantId);
  if (!batchMap) {
    batchMap = new Map<string, unknown>();
    pendingAtomicBatches.set(tenantId, batchMap);
  }
  batchMap.set(key, data);

  if (!atomicBatchTimers.has(tenantId)) {
    const timer = setTimeout(() => {
      flushAtomicTenantBatch(tenantId);
    }, 0);
    atomicBatchTimers.set(tenantId, timer);
  }
}

export async function fetchTenantDataFromFirebase<T>(
  tenantId: string,
  key: string
): Promise<T | null> {
  try {
    if (!tenantId || !firebaseAuth.currentUser) return null;
    const mirrorField = CONFIG_CLOUD_MIRROR_KEYS[key];
    if (mirrorField) {
      const [nativeRes, mirrorRes] = await Promise.allSettled([
        get(ref(rtdb, `tenantsData/${tenantId}/${key}`)),
        get(ref(rtdb, `tenantsData/${tenantId}/config/${mirrorField}`)),
      ]);

      let nativeList: any[] | null = null;
      if (nativeRes.status === 'fulfilled') {
        if (nativeRes.value.exists()) {
          const val = nativeRes.value.val();
          nativeList = Array.isArray(val) || (typeof val === 'object' && val !== null) ? normalizeFirebaseList<any>(val) : [];
        } else {
          nativeList = [];
        }
      }

      let mirrorList: any[] | null = null;
      if (mirrorRes.status === 'fulfilled') {
        if (mirrorRes.value.exists()) {
          const val = mirrorRes.value.val();
          mirrorList = Array.isArray(val) || (typeof val === 'object' && val !== null) ? normalizeFirebaseList<any>(val) : [];
        } else {
          mirrorList = [];
        }
      }

      if (nativeList && nativeList.length > 0) return nativeList as unknown as T;
      if (mirrorList && mirrorList.length > 0) return mirrorList as unknown as T;
      if (nativeList === null && mirrorList === null) return null;
      return [] as unknown as T;
    }

    const dataRef = ref(rtdb, `tenantsData/${tenantId}/${key}`);
    const snapshot = await get(dataRef);
    const isObjectKey = TENANT_OBJECT_KEYS.has(key);
    if (snapshot.exists()) {
      const val = snapshot.val();
      if (isObjectKey) {
        if (typeof val === 'object' && !Array.isArray(val)) {
          const cleanObj = key === 'config' ? stripInternalConfigMirrors(val) : val;
          return (R2_ASSET_BEARING_KEYS.has(key)
            ? normalizeR2AssetUrlsDeep(cleanObj)
            : cleanObj) as T;
        }
        return null;
      }
      if (Array.isArray(val) || (typeof val === 'object' && val !== null)) {
        const normalized = normalizeFirebaseList<any>(val);
        const assetNormalized = R2_ASSET_BEARING_KEYS.has(key)
          ? normalizeR2AssetUrlsDeep(normalized)
          : normalized;
        return (key === 'backups' ? sortAndDedupeBackups(assetNormalized) : assetNormalized) as T;
      }
      return val as T;
    }
    return isObjectKey ? null : ([] as unknown as T);
  } catch (err) {
    console.warn(`Failed to fetch ${key} for tenant ${tenantId} from Firebase:`, err);
    return null;
  }
}

/**
 * Realtime sync listeners for Global SaaS Platform Subscription Pricing
 * Stored under tenantsData/tenant-apex-main/platformPricing so it complies with the
 * tenantsData/$tenantId Firebase RTDB security rule without requiring root rule edits.
 */
const PLATFORM_PRICING_RTDB_PATH = 'tenantsData/tenant-apex-main/platformPricing';

export function subscribeToFirebasePlatformPricing(
  onData: (pricing: PlatformPricingConfig) => void,
  onError?: (err: Error) => void
): () => void {
  if (!firebaseAuth.currentUser) return () => {};
  const pricingRef = ref(rtdb, PLATFORM_PRICING_RTDB_PATH);
  const unsubscribe = onValue(
    pricingRef,
    (snapshot: DataSnapshot) => {
      const val = snapshot.val();
      if (val && typeof val === 'object' && typeof val.monthlyPrice === 'number') {
        onData(normalizeR2AssetUrlsDeep(val as PlatformPricingConfig));
      }
    },
    (error) => {
      console.warn('Firebase platformPricing subscription notice:', error);
      if (onError) onError(error);
    }
  );
  return unsubscribe;
}

export async function writePlatformPricingToFirebase(pricing: PlatformPricingConfig): Promise<void> {
  try {
    if (!isMasterOwnerFirebaseSession()) return;
    const cleanPricing = sanitizeData(pricing);
    await set(ref(rtdb, PLATFORM_PRICING_RTDB_PATH), cleanPricing);
  } catch (err) {
    console.warn('Could not sync platformPricing to Firebase:', err);
  }
}

export async function fetchPlatformPricingFromFirebase(): Promise<PlatformPricingConfig | null> {
  try {
    if (!firebaseAuth.currentUser) return null;
    const snap = await get(ref(rtdb, PLATFORM_PRICING_RTDB_PATH));
    if (snap.exists()) {
      const val = snap.val();
      if (val && typeof val === 'object' && typeof val.monthlyPrice === 'number') {
        return normalizeR2AssetUrlsDeep(val as PlatformPricingConfig);
      }
    }
    return null;
  } catch (err) {
    console.warn('Could not fetch platformPricing from Firebase:', err);
    return null;
  }
}

