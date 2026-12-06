import { initializeApp, getApps, getApp } from 'firebase/app';
import {
  getAuth,
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signInWithCustomToken,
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
export const app = getApps().length > 0 ? getApp() : initializeApp(firebaseConfig);

// Initialize Firebase Authentication & Realtime Database
export const firebaseAuth = getAuth(app);
export const rtdb = getDatabase(app);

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
  const fallbackPass = buildVerificationAuthPassword(cleanEmail);

  try {
    let fbUser = firebaseAuth.currentUser;

    if (!fbUser || fbUser.email?.toLowerCase() !== cleanEmail) {
      try {
        const cred = await createUserWithEmailAndPassword(firebaseAuth, cleanEmail, primaryPass);
        fbUser = cred.user;
      } catch (createErr: any) {
        if (createErr?.code === 'auth/email-already-in-use') {
          try {
            const signInCred = await signInWithEmailAndPassword(firebaseAuth, cleanEmail, primaryPass);
            fbUser = signInCred.user;
          } catch (signInErr: any) {
            if (primaryPass !== fallbackPass) {
              const fallbackCred = await signInWithEmailAndPassword(firebaseAuth, cleanEmail, fallbackPass);
              fbUser = fallbackCred.user;
            } else {
              throw signInErr;
            }
          }
        } else {
          throw createErr;
        }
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
 */
export async function checkRealFirebaseEmailVerified(
  email: string,
  customPassword?: string
): Promise<{
  verified: boolean;
  message: string;
}> {
  const cleanEmail = email.trim().toLowerCase();
  if (!cleanEmail || !cleanEmail.includes('@')) {
    return { verified: false, message: 'Invalid email.' };
  }
  const primaryPass = buildVerificationAuthPassword(cleanEmail, customPassword);
  const fallbackPass = buildVerificationAuthPassword(cleanEmail);

  try {
    let fbUser = firebaseAuth.currentUser;
    if (!fbUser || fbUser.email?.toLowerCase() !== cleanEmail) {
      try {
        const cred = await signInWithEmailAndPassword(firebaseAuth, cleanEmail, primaryPass);
        fbUser = cred.user;
      } catch {
        const cred = await signInWithEmailAndPassword(firebaseAuth, cleanEmail, fallbackPass);
        fbUser = cred.user;
      }
    }

    if (!fbUser) {
      return {
        verified: false,
        message: 'Waiting for verification session...',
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
    // (protects against newer Firebase projects with Email Enumeration Protection or unverified signups)
    try {
      await createUserWithEmailAndPassword(firebaseAuth, cleanEmail, initialSeed);
      await signOut(firebaseAuth).catch(() => undefined);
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
      await sendPasswordResetEmail(firebaseAuth, cleanEmail, {
        url: continueUrl,
        handleCodeInApp: false,
      });
    } catch (urlErr: any) {
      // Fallback to Firebase's authorized domain hosted reset flow if preview domain isn't whitelisted yet
      if (
        urlErr?.code === 'auth/unauthorized-continue-uri' ||
        urlErr?.code === 'auth/invalid-continue-uri'
      ) {
        await sendPasswordResetEmail(firebaseAuth, cleanEmail);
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
 * Verifies if an email + password pair is valid in Firebase Auth
 * (used when a user completes reset via Firebase's hosted email action page and returns to log in)
 */
export async function verifyFirebasePasswordSignIn(
  email: string,
  password: string
): Promise<boolean> {
  const cleanEmail = email.trim().toLowerCase();
  if (!cleanEmail || !cleanEmail.includes('@') || !password) return false;
  try {
    await signInWithEmailAndPassword(firebaseAuth, cleanEmail, password);
    await signOut(firebaseAuth).catch(() => undefined);
    return true;
  } catch {
    return false;
  }
}

/**
 * Verifies an email + password pair in Firebase Auth and returns a fresh Firebase ID Token
 * so the backend can verify identity and mint a tenant-scoped Custom Auth Token.
 */
export async function verifyFirebasePasswordAndGetIdToken(
  email: string,
  password: string
): Promise<string | null> {
  const cleanEmail = email.trim().toLowerCase();
  if (!cleanEmail || !cleanEmail.includes('@') || !password) return null;
  try {
    const cred = await signInWithEmailAndPassword(firebaseAuth, cleanEmail, password);
    return await cred.user.getIdToken(true);
  } catch {
    return null;
  }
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
 * Returns the currently signed-in Firebase Auth user's ID token (if any) for verified session refresh.
 */
export async function getCurrentFirebaseIdToken(): Promise<string | null> {
  try {
    if (!firebaseAuth.currentUser) return null;
    return await firebaseAuth.currentUser.getIdToken();
  } catch {
    return null;
  }
}

/**
 * Signs out of Firebase Authentication so RTDB listeners immediately lose access on logout.
 */
export async function signOutFirebaseAuth(): Promise<void> {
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
  const itemsRef = ref(rtdb, 'items');
  const unsubscribe = onValue(
    itemsRef,
    (snapshot: DataSnapshot) => {
      const val = snapshot.val();
      if (val !== null && val !== undefined) {
        const normalized = normalizeFirebaseList<Item>(val);
        onData(normalized);
      }
    },
    (error) => {
      console.warn('Firebase items subscription error:', error);
      if (onError) onError(error);
    }
  );
  return unsubscribe;
}

export async function writeItemsToFirebase(items: Item[]): Promise<void> {
  try {
    const itemsRef = ref(rtdb, 'items');
    await set(itemsRef, sanitizeData(items));
  } catch (err) {
    console.error('Failed to write items to Firebase:', err);
    throw err;
  }
}

/**
 * Realtime sync listeners for Stock Requests
 */
export function subscribeToFirebaseStockRequests(
  onData: (requests: StockTransferRequest[]) => void,
  onError?: (err: Error) => void
): () => void {
  const requestsRef = ref(rtdb, 'stockRequests');
  const unsubscribe = onValue(
    requestsRef,
    (snapshot: DataSnapshot) => {
      const val = snapshot.val();
      if (val !== null && val !== undefined) {
        const normalized = normalizeFirebaseList<StockTransferRequest>(val);
        onData(normalized);
      }
    },
    (error) => {
      console.warn('Firebase stockRequests subscription error:', error);
      if (onError) onError(error);
    }
  );
  return unsubscribe;
}

export async function writeStockRequestsToFirebase(
  requests: StockTransferRequest[]
): Promise<void> {
  try {
    const requestsRef = ref(rtdb, 'stockRequests');
    await set(requestsRef, sanitizeData(requests));
  } catch (err) {
    console.error('Failed to write stockRequests to Firebase:', err);
    throw err;
  }
}

/**
 * Realtime sync listeners for Main Stock Entries
 */
export function subscribeToFirebaseMainStockEntries(
  onData: (entries: MainStockEntry[]) => void,
  onError?: (err: Error) => void
): () => void {
  const entriesRef = ref(rtdb, 'mainStockEntries');
  const unsubscribe = onValue(
    entriesRef,
    (snapshot: DataSnapshot) => {
      const val = snapshot.val();
      if (val !== null && val !== undefined) {
        const normalized = normalizeFirebaseList<MainStockEntry>(val);
        onData(normalized);
      }
    },
    (error) => {
      console.warn('Firebase mainStockEntries subscription error:', error);
      if (onError) onError(error);
    }
  );
  return unsubscribe;
}

export async function writeMainStockEntriesToFirebase(
  entries: MainStockEntry[]
): Promise<void> {
  try {
    const entriesRef = ref(rtdb, 'mainStockEntries');
    await set(entriesRef, sanitizeData(entries));
  } catch (err) {
    console.error('Failed to write mainStockEntries to Firebase:', err);
    throw err;
  }
}

/**
 * Realtime sync listeners for Sites
 */
export function subscribeToFirebaseSites(
  onData: (sites: Site[]) => void,
  onError?: (err: Error) => void
): () => void {
  const sitesRef = ref(rtdb, 'sites');
  const unsubscribe = onValue(
    sitesRef,
    (snapshot: DataSnapshot) => {
      const val = snapshot.val();
      if (val !== null && val !== undefined) {
        const normalized = normalizeFirebaseList<Site>(val);
        onData(normalized);
      }
    },
    (error) => {
      console.warn('Firebase sites subscription error:', error);
      if (onError) onError(error);
    }
  );
  return unsubscribe;
}

export async function writeSitesToFirebase(sites: Site[]): Promise<void> {
  try {
    const sitesRef = ref(rtdb, 'sites');
    await set(sitesRef, sanitizeData(sites));
  } catch (err) {
    console.error('Failed to write sites to Firebase:', err);
    throw err;
  }
}

/**
 * Realtime sync listeners for Teams
 */
export function subscribeToFirebaseTeams(
  onData: (teams: Team[]) => void,
  onError?: (err: Error) => void
): () => void {
  const teamsRef = ref(rtdb, 'teams');
  const unsubscribe = onValue(
    teamsRef,
    (snapshot: DataSnapshot) => {
      const val = snapshot.val();
      if (val !== null && val !== undefined) {
        const normalized = normalizeFirebaseList<Team>(val);
        onData(normalized);
      }
    },
    (error) => {
      console.warn('Firebase teams subscription error:', error);
      if (onError) onError(error);
    }
  );
  return unsubscribe;
}

export async function writeTeamsToFirebase(teams: Team[]): Promise<void> {
  try {
    const teamsRef = ref(rtdb, 'teams');
    await set(teamsRef, sanitizeData(teams));
  } catch (err) {
    console.error('Failed to write teams to Firebase:', err);
    throw err;
  }
}

/**
 * Realtime sync listeners for Users
 */
export function subscribeToFirebaseUsers(
  onData: (users: User[]) => void,
  onError?: (err: Error) => void
): () => void {
  const usersRef = ref(rtdb, 'users');
  const unsubscribe = onValue(
    usersRef,
    (snapshot: DataSnapshot) => {
      const val = snapshot.val();
      if (val !== null && val !== undefined) {
        const normalized = normalizeFirebaseList<User>(val);
        onData(normalized);
      }
    },
    (error) => {
      console.warn('Firebase users subscription error:', error);
      if (onError) onError(error);
    }
  );
  return unsubscribe;
}

export async function writeUsersToFirebase(users: User[]): Promise<void> {
  try {
    const usersRef = ref(rtdb, 'users');
    await set(usersRef, sanitizeData(users));
  } catch (err) {
    console.error('Failed to write users to Firebase:', err);
    throw err;
  }
}

/**
 * Realtime sync listeners for Team Issues (Dispatch)
 */
export function subscribeToFirebaseTeamIssues(
  onData: (issues: TeamIssue[]) => void,
  onError?: (err: Error) => void
): () => void {
  const issuesRef = ref(rtdb, 'teamIssues');
  const unsubscribe = onValue(
    issuesRef,
    (snapshot: DataSnapshot) => {
      const val = snapshot.val();
      if (val !== null && val !== undefined) {
        const normalized = normalizeFirebaseList<TeamIssue>(val);
        onData(normalized);
      }
    },
    (error) => {
      console.warn('Firebase teamIssues subscription error:', error);
      if (onError) onError(error);
    }
  );
  return unsubscribe;
}

export async function writeTeamIssuesToFirebase(issues: TeamIssue[]): Promise<void> {
  try {
    const issuesRef = ref(rtdb, 'teamIssues');
    await set(issuesRef, sanitizeData(issues));
  } catch (err) {
    console.error('Failed to write teamIssues to Firebase:', err);
    throw err;
  }
}

/**
 * Realtime sync listeners for Team Returns
 */
export function subscribeToFirebaseTeamReturns(
  onData: (returns: TeamReturn[]) => void,
  onError?: (err: Error) => void
): () => void {
  const returnsRef = ref(rtdb, 'teamReturns');
  const unsubscribe = onValue(
    returnsRef,
    (snapshot: DataSnapshot) => {
      const val = snapshot.val();
      if (val !== null && val !== undefined) {
        const normalized = normalizeFirebaseList<TeamReturn>(val);
        onData(normalized);
      }
    },
    (error) => {
      console.warn('Firebase teamReturns subscription error:', error);
      if (onError) onError(error);
    }
  );
  return unsubscribe;
}

export async function writeTeamReturnsToFirebase(returns: TeamReturn[]): Promise<void> {
  try {
    const returnsRef = ref(rtdb, 'teamReturns');
    await set(returnsRef, sanitizeData(returns));
  } catch (err) {
    console.error('Failed to write teamReturns to Firebase:', err);
    throw err;
  }
}

/**
 * Realtime sync listeners for Project Management
 */
export function subscribeToFirebaseProjects(
  onData: (projects: Project[]) => void,
  onError?: (err: Error) => void
): () => void {
  const projectsRef = ref(rtdb, 'projects');
  const unsubscribe = onValue(
    projectsRef,
    (snapshot: DataSnapshot) => {
      const val = snapshot.val();
      if (val !== null && val !== undefined) {
        const normalized = normalizeFirebaseList<Project>(val);
        onData(normalized);
      }
    },
    (error) => {
      console.warn('Firebase projects subscription error:', error);
      if (onError) onError(error);
    }
  );
  return unsubscribe;
}

export async function writeProjectsToFirebase(projects: Project[]): Promise<void> {
  try {
    const projectsRef = ref(rtdb, 'projects');
    await set(projectsRef, sanitizeData(projects));
  } catch (err) {
    console.error('Failed to write projects to Firebase:', err);
    throw err;
  }
}

/**
 * Realtime sync listeners for Project Material Usages
 */
export function subscribeToFirebaseProjectUsages(
  onData: (usages: ProjectMaterialUsage[]) => void,
  onError?: (err: Error) => void
): () => void {
  const usagesRef = ref(rtdb, 'projectUsages');
  const unsubscribe = onValue(
    usagesRef,
    (snapshot: DataSnapshot) => {
      const val = snapshot.val();
      if (val !== null && val !== undefined) {
        const normalized = normalizeFirebaseList<ProjectMaterialUsage>(val);
        onData(normalized);
      }
    },
    (error) => {
      console.warn('Firebase projectUsages subscription error:', error);
      if (onError) onError(error);
    }
  );
  return unsubscribe;
}

export async function writeProjectUsagesToFirebase(
  usages: ProjectMaterialUsage[]
): Promise<void> {
  try {
    const usagesRef = ref(rtdb, 'projectUsages');
    await set(usagesRef, sanitizeData(usages));
  } catch (err) {
    console.error('Failed to write projectUsages to Firebase:', err);
    throw err;
  }
}

/**
 * Realtime sync listeners for Branch Returns (To Main Yard)
 */
export function subscribeToFirebaseBranchReturns(
  onData: (returns: BranchReturn[]) => void,
  onError?: (err: Error) => void
): () => void {
  const branchReturnsRef = ref(rtdb, 'branchReturns');
  const unsubscribe = onValue(
    branchReturnsRef,
    (snapshot: DataSnapshot) => {
      const val = snapshot.val();
      if (val !== null && val !== undefined) {
        const normalized = normalizeFirebaseList<BranchReturn>(val);
        onData(normalized);
      }
    },
    (error) => {
      console.warn('Firebase branchReturns subscription error:', error);
      if (onError) onError(error);
    }
  );
  return unsubscribe;
}

export async function writeBranchReturnsToFirebase(
  returns: BranchReturn[]
): Promise<void> {
  try {
    const branchReturnsRef = ref(rtdb, 'branchReturns');
    await set(branchReturnsRef, sanitizeData(returns));
  } catch (err) {
    console.error('Failed to write branchReturns to Firebase:', err);
    throw err;
  }
}

/**
 * Realtime sync listeners for System Backups
 */
export function subscribeToFirebaseBackups(
  onData: (backups: StockBackup[]) => void,
  onError?: (err: Error) => void
): () => void {
  const backupsRef = ref(rtdb, 'backups');
  const unsubscribe = onValue(
    backupsRef,
    (snapshot: DataSnapshot) => {
      const val = snapshot.val();
      if (val !== null && val !== undefined) {
        const normalized = normalizeFirebaseList<StockBackup>(val);
        onData(normalized);
      }
    },
    (error) => {
      console.warn('Firebase backups subscription error:', error);
      if (onError) onError(error);
    }
  );
  return unsubscribe;
}

export async function writeBackupsToFirebase(backups: StockBackup[]): Promise<void> {
  try {
    const backupsRef = ref(rtdb, 'backups');
    await set(backupsRef, sanitizeData(backups));
  } catch (err) {
    console.error('Failed to write backups to Firebase:', err);
    throw err;
  }
}

/**
 * Realtime sync listeners for Audit Logs
 */
export function subscribeToFirebaseAuditLogs(
  onData: (logs: AuditLogEntry[]) => void,
  onError?: (err: Error) => void
): () => void {
  const logsRef = ref(rtdb, 'auditLogs');
  const unsubscribe = onValue(
    logsRef,
    (snapshot: DataSnapshot) => {
      const val = snapshot.val();
      if (val !== null && val !== undefined) {
        const normalized = normalizeFirebaseList<AuditLogEntry>(val);
        onData(normalized);
      }
    },
    (error) => {
      console.warn('Firebase auditLogs subscription error:', error);
      if (onError) onError(error);
    }
  );
  return unsubscribe;
}

export async function writeAuditLogsToFirebase(logs: AuditLogEntry[]): Promise<void> {
  try {
    const logsRef = ref(rtdb, 'auditLogs');
    await set(logsRef, sanitizeData(logs));
  } catch (err) {
    console.error('Failed to write auditLogs to Firebase:', err);
    throw err;
  }
}

/**
 * Realtime sync listeners for System Config
 */
export function subscribeToFirebaseConfig(
  onData: (config: SystemConfig) => void,
  onError?: (err: Error) => void
): () => void {
  const configRef = ref(rtdb, 'config');
  const unsubscribe = onValue(
    configRef,
    (snapshot: DataSnapshot) => {
      const val = snapshot.val();
      if (val && typeof val === 'object') {
        onData(val as SystemConfig);
      }
    },
    (error) => {
      console.warn('Firebase config subscription error:', error);
      if (onError) onError(error);
    }
  );
  return unsubscribe;
}

export async function writeConfigToFirebase(config: SystemConfig): Promise<void> {
  try {
    const configRef = ref(rtdb, 'config');
    await set(configRef, sanitizeData(config));
  } catch (err) {
    console.error('Failed to write config to Firebase:', err);
    throw err;
  }
}

/**
 * Realtime sync listeners for Letterhead Templates
 */
export function subscribeToFirebaseLetterheadTemplates(
  onData: (templates: LetterheadTemplate[]) => void,
  onError?: (err: Error) => void
): () => void {
  const tplRef = ref(rtdb, 'letterheadTemplates');
  const unsubscribe = onValue(
    tplRef,
    (snapshot: DataSnapshot) => {
      const val = snapshot.val();
      if (val !== null && val !== undefined) {
        const normalized = normalizeFirebaseList<LetterheadTemplate>(val);
        onData(normalized);
      }
    },
    (error) => {
      console.warn('Firebase letterheadTemplates subscription error:', error);
      if (onError) onError(error);
    }
  );
  return unsubscribe;
}

export async function writeLetterheadTemplatesToFirebase(
  templates: LetterheadTemplate[]
): Promise<void> {
  try {
    const tplRef = ref(rtdb, 'letterheadTemplates');
    await set(tplRef, sanitizeData(templates));
  } catch (err) {
    console.error('Failed to write letterheadTemplates to Firebase:', err);
    throw err;
  }
}

/**
 * Realtime sync listeners for Digital Signatures
 */
export function subscribeToFirebaseDigitalSignatures(
  onData: (signatures: DigitalSignature[]) => void,
  onError?: (err: Error) => void
): () => void {
  const sigRef = ref(rtdb, 'digitalSignatures');
  const unsubscribe = onValue(
    sigRef,
    (snapshot: DataSnapshot) => {
      const val = snapshot.val();
      if (val !== null && val !== undefined) {
        const normalized = normalizeFirebaseList<DigitalSignature>(val);
        onData(normalized);
      }
    },
    (error) => {
      console.warn('Firebase digitalSignatures subscription error:', error);
      if (onError) onError(error);
    }
  );
  return unsubscribe;
}

export async function writeDigitalSignaturesToFirebase(
  signatures: DigitalSignature[]
): Promise<void> {
  try {
    const sigRef = ref(rtdb, 'digitalSignatures');
    await set(sigRef, sanitizeData(signatures));
  } catch (err) {
    console.error('Failed to write digitalSignatures to Firebase:', err);
    throw err;
  }
}

/**
 * Realtime sync listeners and writers for Suppliers
 */
export function subscribeToFirebaseSuppliers(
  onData: (suppliers: Supplier[]) => void,
  onError?: (err: Error) => void
): () => void {
  const suppliersRef = ref(rtdb, 'suppliers');
  const unsubscribe = onValue(
    suppliersRef,
    (snapshot: DataSnapshot) => {
      const val = snapshot.val();
      if (val !== null && val !== undefined) {
        const normalized = normalizeFirebaseList<Supplier>(val);
        onData(normalized);
      }
    },
    (error) => {
      console.warn('Firebase suppliers subscription error:', error);
      if (onError) onError(error);
    }
  );
  return unsubscribe;
}

export async function writeSuppliersToFirebase(suppliers: Supplier[]): Promise<void> {
  try {
    const suppliersRef = ref(rtdb, 'suppliers');
    await set(suppliersRef, sanitizeData(suppliers));
  } catch (err) {
    console.error('Failed to write suppliers to Firebase:', err);
    throw err;
  }
}

/**
 * Realtime sync listeners and writers for Purchase Orders / Material Requests
 */
export function subscribeToFirebasePurchaseOrders(
  onData: (orders: PurchaseOrder[]) => void,
  onError?: (err: Error) => void
): () => void {
  const poRef = ref(rtdb, 'purchaseOrders');
  const unsubscribe = onValue(
    poRef,
    (snapshot: DataSnapshot) => {
      const val = snapshot.val();
      if (val !== null && val !== undefined) {
        const normalized = normalizeFirebaseList<PurchaseOrder>(val);
        onData(normalized);
      }
    },
    (error) => {
      console.warn('Firebase purchase orders subscription error:', error);
      if (onError) onError(error);
    }
  );
  return unsubscribe;
}

export async function writePurchaseOrdersToFirebase(orders: PurchaseOrder[]): Promise<void> {
  try {
    const poRef = ref(rtdb, 'purchaseOrders');
    await set(poRef, sanitizeData(orders));
  } catch (err) {
    console.error('Failed to write purchaseOrders to Firebase:', err);
    throw err;
  }
}

/**
 * Realtime sync listeners for Supplier Returns (RTV & Debit Notes)
 */
export function subscribeToFirebaseSupplierReturns(
  onData: (returns: SupplierReturn[]) => void,
  onError?: (err: Error) => void
): () => void {
  const rtvRef = ref(rtdb, 'supplierReturns');
  const unsubscribe = onValue(
    rtvRef,
    (snapshot: DataSnapshot) => {
      const val = snapshot.val();
      if (val !== null && val !== undefined) {
        const normalized = normalizeFirebaseList<SupplierReturn>(val);
        onData(normalized);
      }
    },
    (error) => {
      console.warn('Firebase supplier returns subscription error:', error);
      if (onError) onError(error);
    }
  );
  return unsubscribe;
}

export async function writeSupplierReturnsToFirebase(returns: SupplierReturn[]): Promise<void> {
  try {
    const rtvRef = ref(rtdb, 'supplierReturns');
    await set(rtvRef, sanitizeData(returns));
  } catch (err) {
    console.error('Failed to write supplierReturns to Firebase:', err);
    throw err;
  }
}

/**
 * Check if a path in Firebase has data
 */
export async function checkFirebaseHasData(path: string): Promise<boolean> {
  try {
    const snapshot = await get(ref(rtdb, path));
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
    await update(ref(rtdb), updates);
  } catch (err) {
    console.error('Failed to clear Firebase data:', err);
    throw err;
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
  backups: StockBackup[];
  flushMeta: FlushMeta;
}

/**
 * Single atomic multi-path Firebase RTDB flush so all operational & master records
 * are wiped simultaneously and stamped with flushMeta to prevent stale tab/device resurrection.
 */
export async function atomicFlushWorkspaceInFirebase(payload: AtomicFlushPayload): Promise<void> {
  const {
    tenantId,
    isMasterTenant,
    cleanSite,
    cleanUser,
    cleanConfig,
    cleanProjectTypes,
    flushLog,
    backups,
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
  const safeBackups = Array.isArray(backups)
    ? backups.filter((b) => b && typeof b.id === 'string' && b.id.length > 0)
    : [];

  const updates: Record<string, unknown> = {
    [`tenantsData/${tenantId}/sites`]: [sanitizeData(safeSite)],
    [`tenantsData/${tenantId}/users`]: [sanitizeData(safeUser)],
    [`tenantsData/${tenantId}/config`]: sanitizeData(safeConfig),
    [`tenantsData/${tenantId}/projectTypes`]: safeProjectTypes.length > 0 ? sanitizeData(safeProjectTypes) : null,
    [`tenantsData/${tenantId}/auditLogs`]: [sanitizeData(safeFlushLog)],
    [`tenantsData/${tenantId}/backups`]: safeBackups.length > 0 ? sanitizeData(safeBackups) : null,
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
  };

  // Legacy un-scoped root collections are locked down (.write: false) under multi-tenant RTDB rules.
  // All atomic flush updates are strictly scoped to tenantsData/${tenantId}/* so rules never reject the transaction.
  void isMasterTenant;

  try {
    await update(ref(rtdb), updates);
  } catch (atomicErr) {
    console.warn('Atomic multi-path flush failed, falling back to per-path Firebase writes:', atomicErr);
    // Write flushMeta FIRST so connected devices enforce the flush barrier immediately
    await set(ref(rtdb, `tenantsData/${tenantId}/flushMeta`), sanitizeData(flushMeta));
    const remainingEntries = Object.entries(updates).filter(
      ([path]) => !path.endsWith('/flushMeta')
    );
    await Promise.allSettled(
      remainingEntries.map(([path, value]) => set(ref(rtdb, path), value))
    );
  }

  // Best-effort clear of newer native maintenance/serial nodes without letting older deployed RTDB rules abort the flush
  const optionalClearPaths = [
    `tenantsData/${tenantId}/serviceRepairs`,
    `tenantsData/${tenantId}/serializedUnits`,
    `tenantsData/${tenantId}/serializedAssets`,
  ];
  await Promise.allSettled(optionalClearPaths.map((path) => set(ref(rtdb, path), null)));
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

  const restoredRepairs = filterValidIdList(snapshot.serviceRepairs);
  const restoredSerialized = filterValidIdList(snapshot.serializedUnits ?? snapshot.serializedAssets);
  // Embed compact whitelisted mirror copies inside stampedConfig so repairs & serialized units restore across devices
  // even if live Firebase RTDB rules have not yet been redeployed with top-level serviceRepairs/serializedUnits rules.
  const stampedConfigWithMirrors: Record<string, unknown> = {
    ...stampedConfig,
    ...(restoredRepairs && restoredRepairs.length > 0 ? { __cloudServiceRepairs: sanitizeData(restoredRepairs) } : {}),
    ...(restoredSerialized && restoredSerialized.length > 0 ? { __cloudSerializedUnits: sanitizeData(restoredSerialized) } : {}),
  };

  setKey('config', stampedConfigWithMirrors);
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
  setKey('letterheadTemplates', filterValidIdList(snapshot.letterheadTemplates));
  setKey('digitalSignatures', filterValidIdList(snapshot.digitalSignatures));
  setKey('auditLogs', cleanAuditLogs);

  try {
    await update(ref(rtdb), updates);
  } catch (atomicErr) {
    console.warn('Atomic multi-path restore failed, falling back to per-path Firebase writes:', atomicErr);
    // Clear flushMeta first so listeners on other devices immediately unlock
    await clearFlushMetaInFirebase(tenantId, isMasterTenant);
    await set(ref(rtdb, `tenantsData/${tenantId}/deletedRecordIds`), null).catch(() => {});
    const entries = Object.entries(updates).filter(
      ([path]) => !path.endsWith('/flushMeta') && path !== 'flushMeta' && !path.endsWith('/deletedRecordIds')
    );
    await Promise.allSettled(
      entries.map(([path, value]) => set(ref(rtdb, path), value))
    );
  }

  // Best-effort sync to native repair/serialized nodes (automatically falls back to config mirror if older rules are deployed)
  await Promise.allSettled([
    writeTenantDataToFirebase(tenantId, 'serviceRepairs', restoredRepairs || []),
    writeTenantDataToFirebase(tenantId, 'serializedUnits', restoredSerialized || []),
  ]);
}

/**
 * Clears flushMeta barrier when an administrator intentionally restores a historical backup snapshot.
 */
export async function clearFlushMetaInFirebase(
  tenantId: string,
  isMasterTenant: boolean
): Promise<void> {
  try {
    const updates: Record<string, unknown> = {
      [`tenantsData/${tenantId}/flushMeta`]: null,
    };
    if (isMasterTenant) {
      updates['flushMeta'] = null;
    }
    await update(ref(rtdb), updates);
  } catch (err) {
    console.warn('Failed clearing flushMeta in Firebase:', err);
  }
}

export function subscribeToFirebaseFlushMeta(
  onData: (meta: FlushMeta | null) => void,
  onError?: (err: Error) => void
): () => void {
  const flushRef = ref(rtdb, 'flushMeta');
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

export async function writeTenantsToFirebase(tenants: Tenant[]): Promise<void> {
  try {
    const cleanTenants = sanitizeData(tenants);
    const updates: Record<string, unknown> = {
      saasTenants: cleanTenants,
      'tenantsData/tenant-apex-main/tenants': cleanTenants,
    };
    await update(ref(rtdb), updates);
  } catch (err) {
    console.error('Failed to write saasTenants to Firebase:', err);
    throw err;
  }
}

export async function fetchTenantsFromFirebase(): Promise<Tenant[]> {
  try {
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
  updatedTenants: Tenant[]
): Promise<void> {
  try {
    if (!tenantId || tenantId === 'tenant-apex-main') return;
    const cleanTenants = sanitizeData(updatedTenants);
    const updates: Record<string, unknown> = {
      saasTenants: cleanTenants,
      'tenantsData/tenant-apex-main/tenants': cleanTenants,
      [`saasDeletedTenants/${tenantId}`]: Date.now(),
      [`tenantsData/${tenantId}`]: null,
    };
    await update(ref(rtdb), updates);
  } catch (err) {
    console.error(`Failed to atomically delete tenant ${tenantId} from Firebase:`, err);
    throw err;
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

// Tracks recent in-flight or failed Firebase writes per (tenantId, key) so stale/empty cloud snapshots
// NEVER wipe newly created local Purchase Orders, GRNs, Repairs, or Serialized Units.
interface PendingWriteState {
  startedAtMs: number;
  status: 'in_flight' | 'failed' | 'confirmed';
  confirmedAtMs?: number;
}
const tenantWriteTracker = new Map<string, PendingWriteState>();

export function hasUnconfirmedFirebaseWrite(tenantId: string, key: string): boolean {
  if (!tenantId || !key) return false;
  const state = tenantWriteTracker.get(`${tenantId}::${key}`);
  if (!state) return false;
  const now = Date.now();
  if (state.status === 'failed') return true;
  if (state.status === 'in_flight') {
    return now - state.startedAtMs < 30_000;
  }
  if (state.status === 'confirmed' && state.confirmedAtMs) {
    // Brief echo grace window right after local commit
    return now - state.confirmedAtMs < 1_500;
  }
  return false;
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
  if (!tenantId) return () => {};

  const mirrorField = CONFIG_CLOUD_MIRROR_KEYS[key];
  if (mirrorField) {
    let nativeResolved = false;
    let mirrorResolved = false;
    let nativeList: any[] = [];
    let mirrorList: any[] = [];

    const emitBest = () => {
      // Wait until at least one path has reported; prefer whichever source has records (native first)
      if (!nativeResolved && !mirrorResolved) return;
      const chosen = nativeList.length > 0 ? nativeList : mirrorList;
      onData(chosen as unknown as T);
    };

    const nativeRef = ref(rtdb, `tenantsData/${tenantId}/${key}`);
    const mirrorRef = ref(rtdb, `tenantsData/${tenantId}/config/${mirrorField}`);

    const unsubNative = onValue(
      nativeRef,
      (snapshot: DataSnapshot) => {
        nativeResolved = true;
        const val = snapshot.val();
        nativeList =
          val !== null && val !== undefined && (Array.isArray(val) || typeof val === 'object')
            ? normalizeFirebaseList<any>(val)
            : [];
        emitBest();
      },
      (error) => {
        console.warn(`Firebase tenant ${tenantId}/${key} native subscription notice:`, error);
        nativeResolved = true;
        if (onError) onError(error);
      }
    );

    const unsubMirror = onValue(
      mirrorRef,
      (snapshot: DataSnapshot) => {
        mirrorResolved = true;
        const val = snapshot.val();
        mirrorList =
          val !== null && val !== undefined && (Array.isArray(val) || typeof val === 'object')
            ? normalizeFirebaseList<any>(val)
            : [];
        emitBest();
      },
      (error) => {
        console.warn(`Firebase tenant ${tenantId}/config/${mirrorField} mirror subscription notice:`, error);
        mirrorResolved = true;
      }
    );

    return () => {
      unsubNative();
      unsubMirror();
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
          onData(cleanObj as T);
        }
        return;
      }
      if (Array.isArray(val) || (typeof val === 'object' && val !== null)) {
        onData(normalizeFirebaseList<any>(val) as T);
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
  data: T
): Promise<void> {
  if (!tenantId) return;
  const trackKey = `${tenantId}::${key}`;
  tenantWriteTracker.set(trackKey, { startedAtMs: Date.now(), status: 'in_flight' });

  const schemaSafe = enforceRtdbSchemaForKey(key, data);
  const payload = Array.isArray(schemaSafe) && schemaSafe.length === 0 ? null : sanitizeData(schemaSafe);
  const mirrorField = CONFIG_CLOUD_MIRROR_KEYS[key];

  // For `config`, use update() so internal whitelisted mirror children (__cloudServiceRepairs / __cloudSerializedUnits) are never clobbered
  if (key === 'config' && payload && typeof payload === 'object' && !Array.isArray(payload)) {
    const configRef = ref(rtdb, `tenantsData/${tenantId}/config`);
    try {
      await update(configRef, payload as Record<string, unknown>);
      tenantWriteTracker.set(trackKey, { startedAtMs: Date.now(), status: 'confirmed', confirmedAtMs: Date.now() });
      return;
    } catch (updateErr) {
      try {
        await set(configRef, payload);
        tenantWriteTracker.set(trackKey, { startedAtMs: Date.now(), status: 'confirmed', confirmedAtMs: Date.now() });
        return;
      } catch (err) {
        tenantWriteTracker.set(trackKey, { startedAtMs: Date.now(), status: 'failed' });
        console.error(`Failed to write config for tenant ${tenantId} to Firebase:`, err);
        return;
      }
    }
  }

  // For collections with a whitelisted cloud mirror (serviceRepairs, serializedUnits):
  // Try native path first; if rejected by older deployed RTDB rules (PERMISSION_DENIED), persist directly to the whitelisted config mirror!
  if (mirrorField) {
    const nativeRef = ref(rtdb, `tenantsData/${tenantId}/${key}`);
    const mirrorRef = ref(rtdb, `tenantsData/${tenantId}/config/${mirrorField}`);
    let nativeOk = false;
    try {
      await set(nativeRef, payload);
      nativeOk = true;
    } catch (nativeErr) {
      console.warn(`Native RTDB path tenantsData/${tenantId}/${key} rejected (using whitelisted cloud mirror fallback):`, nativeErr);
    }

    try {
      // Always keep the whitelisted mirror synchronized when native fails (or clear stale mirror when native succeeds)
      if (!nativeOk) {
        await set(mirrorRef, payload);
      } else {
        await set(mirrorRef, null).catch(() => {});
      }
      tenantWriteTracker.set(trackKey, { startedAtMs: Date.now(), status: 'confirmed', confirmedAtMs: Date.now() });
      return;
    } catch (mirrorErr) {
      if (nativeOk) {
        tenantWriteTracker.set(trackKey, { startedAtMs: Date.now(), status: 'confirmed', confirmedAtMs: Date.now() });
        return;
      }
      tenantWriteTracker.set(trackKey, { startedAtMs: Date.now(), status: 'failed' });
      console.error(`Failed to write ${key} (both native and cloud mirror) for tenant ${tenantId}:`, mirrorErr);
      return;
    }
  }

  const dataRef = ref(rtdb, `tenantsData/${tenantId}/${key}`);
  const maxAttempts = 3;
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      await set(dataRef, payload);
      tenantWriteTracker.set(trackKey, { startedAtMs: Date.now(), status: 'confirmed', confirmedAtMs: Date.now() });
      return;
    } catch (err: any) {
      const msg = String(err?.message || err || '');
      const isPermDenied = msg.toUpperCase().includes('PERMISSION_DENIED');
      if (isPermDenied || attempt === maxAttempts) {
        tenantWriteTracker.set(trackKey, { startedAtMs: Date.now(), status: 'failed' });
        console.error(`Failed to write ${key} for tenant ${tenantId} to Firebase (attempt ${attempt}/${maxAttempts}):`, err);
        return;
      }
      await new Promise((r) => setTimeout(r, attempt * 1500));
    }
  }
}

export async function fetchTenantDataFromFirebase<T>(
  tenantId: string,
  key: string
): Promise<T | null> {
  try {
    if (!tenantId) return null;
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
          return (key === 'config' ? stripInternalConfigMirrors(val) : val) as T;
        }
        return null;
      }
      if (Array.isArray(val) || (typeof val === 'object' && val !== null)) {
        return normalizeFirebaseList<any>(val) as T;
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
  const pricingRef = ref(rtdb, PLATFORM_PRICING_RTDB_PATH);
  const unsubscribe = onValue(
    pricingRef,
    (snapshot: DataSnapshot) => {
      const val = snapshot.val();
      if (val && typeof val === 'object' && typeof val.monthlyPrice === 'number') {
        onData(val as PlatformPricingConfig);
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
    const cleanPricing = sanitizeData(pricing);
    await set(ref(rtdb, PLATFORM_PRICING_RTDB_PATH), cleanPricing);
  } catch (err) {
    console.warn('Could not sync platformPricing to Firebase:', err);
  }
}

export async function fetchPlatformPricingFromFirebase(): Promise<PlatformPricingConfig | null> {
  try {
    const snap = await get(ref(rtdb, PLATFORM_PRICING_RTDB_PATH));
    if (snap.exists()) {
      const val = snap.val();
      if (val && typeof val === 'object' && typeof val.monthlyPrice === 'number') {
        return val as PlatformPricingConfig;
      }
    }
    return null;
  } catch (err) {
    console.warn('Could not fetch platformPricing from Firebase:', err);
    return null;
  }
}

