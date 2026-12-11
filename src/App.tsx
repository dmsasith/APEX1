/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useCallback, Suspense, lazy } from 'react';
import {
  LayoutDashboard,
  Boxes,
  ArrowRightLeft,
  Building2,
  Layers,
  LayoutGrid,
  X,
  Database,
  Gift,
  ShoppingCart,
  FileSpreadsheet,
  Send,
  IdCard,
  Users2,
  FolderKanban,
  RotateCcw,
  ArrowUpLeft,
  Truck,
  UserPlus,
  FileText,
  Award,
  Trash2,
  GitBranch,
  Wrench,
  ShieldAlert,
  ClipboardCheck,
} from 'lucide-react';
import { StockProvider } from './context/StockContext';
import { DeviceProvider, useDeviceType } from './context/DeviceContext';
import { Header } from './components/Header';
import { Sidebar } from './components/Sidebar';
import { DashboardView } from './components/dashboard/DashboardView';
import { TrialExpiredOverlay } from './components/saas/TrialExpiredOverlay';
import { AdminPreviewBanner } from './components/common/AdminPreviewBanner';
import { TenantPreviewBanner } from './components/common/TenantPreviewBanner';
import { AiSupportChatWidget } from './components/support/AiSupportChatWidget';
import { FloatingTableScrollbar } from './components/common/FloatingTableScrollbar';
import { OfflineIndicator } from './components/common/OfflineIndicator';
import { RibbonButton, RibbonTone } from './components/common/RibbonButton';
import { useStock } from './context/StockContext';
import { getThemeConfig } from './utils/themeUtils';
import { isSuperAdmin, isCentralOrAllSiteAdmin, isReadOnlyViewer } from './types';
import { verifyPaymentsLkSubscription } from './utils/paymentsLkClient';
import { LandingPage } from './components/landing/LandingPage';

function isChunkLoadError(err: unknown): boolean {
  const msg =
    err instanceof Error
      ? `${err.name} ${err.message}`
      : typeof err === 'string'
        ? err
        : String(err ?? '');
  return /Failed to fetch dynamically imported module|Importing a module script failed|error loading dynamically imported module|ChunkLoadError|Loading chunk|MIME type/i.test(
    msg
  );
}

function lazyWithRetry<T extends React.ComponentType<any>>(
  factory: () => Promise<{ default: T }>,
  retries = 2
): React.LazyExoticComponent<T> {
  return lazy(async () => {
    let lastError: unknown;
    for (let attempt = 0; attempt <= retries; attempt++) {
      try {
        return await factory();
      } catch (err) {
        lastError = err;
        if (attempt < retries) {
          await new Promise((resolve) => setTimeout(resolve, 400 * (attempt + 1)));
        }
      }
    }
    if (isChunkLoadError(lastError) && typeof window !== 'undefined' && window.__APEXSTOX_CLEAN_RELOAD__) {
      const triggered = window.__APEXSTOX_CLEAN_RELOAD__(false);
      if (triggered) {
        return new Promise<{ default: T }>(() => {});
      }
    }
    throw lastError;
  });
}

const MainStockView = lazyWithRetry(() =>
  import('./components/mainStock/MainStockView').then((m) => ({ default: m.MainStockView }))
);
const ClientFreeIssueView = lazyWithRetry(() =>
  import('./components/mainStock/ClientFreeIssueView').then((m) => ({ default: m.ClientFreeIssueView }))
);
const ClientFocBalanceView = lazyWithRetry(() =>
  import('./components/foc/ClientFocBalanceView').then((m) => ({ default: m.ClientFocBalanceView }))
);
const MasterRegistrationsView = lazyWithRetry(() =>
  import('./components/registrations/MasterRegistrationsView').then((m) => ({ default: m.MasterRegistrationsView }))
);
const StockRequestsView = lazyWithRetry(() =>
  import('./components/requests/StockRequestsView').then((m) => ({ default: m.StockRequestsView }))
);
const IssueToTeamsView = lazyWithRetry(() =>
  import('./components/dispatch/IssueToTeamsView').then((m) => ({ default: m.IssueToTeamsView }))
);
const IssueToSubSitesView = lazyWithRetry(() =>
  import('./components/dispatch/IssueToSubSitesView').then((m) => ({ default: m.IssueToSubSitesView }))
);
const TeamReturnsView = lazyWithRetry(() =>
  import('./components/returns/TeamReturnsView').then((m) => ({ default: m.TeamReturnsView }))
);
const BranchStockReturnView = lazyWithRetry(() =>
  import('./components/returns/BranchStockReturnView').then((m) => ({ default: m.BranchStockReturnView }))
);
const TeamInHandDashboard = lazyWithRetry(() =>
  import('./components/teamStock/TeamInHandDashboard').then((m) => ({ default: m.TeamInHandDashboard }))
);
const SiteInventoriesView = lazyWithRetry(() =>
  import('./components/siteStock/SiteInventoriesView').then((m) => ({ default: m.SiteInventoriesView }))
);
const AuditTrailReportsView = lazyWithRetry(() =>
  import('./components/audit/AuditTrailReportsView').then((m) => ({ default: m.AuditTrailReportsView }))
);
const RecycleBinView = lazyWithRetry(() =>
  import('./components/recycleBin/RecycleBinView').then((m) => ({ default: m.RecycleBinView }))
);
const ItemsManagementView = lazyWithRetry(() =>
  import('./components/items/ItemsManagementView').then((m) => ({ default: m.ItemsManagementView }))
);
const ProjectsManagementView = lazyWithRetry(() =>
  import('./components/projects/ProjectsManagementView').then((m) => ({ default: m.ProjectsManagementView }))
);
const ProjectMaterialUsageView = lazyWithRetry(() =>
  import('./components/projects/ProjectMaterialUsageView').then((m) => ({ default: m.ProjectMaterialUsageView }))
);
const LetterheadTemplatesView = lazyWithRetry(() =>
  import('./components/templates/LetterheadTemplatesView').then((m) => ({ default: m.LetterheadTemplatesView }))
);
const ProcurementView = lazyWithRetry(() =>
  import('./components/procurement/ProcurementView').then((m) => ({ default: m.ProcurementView }))
);
const LoginScreen = lazyWithRetry(() =>
  import('./components/auth/LoginScreen').then((m) => ({ default: m.LoginScreen }))
);
const SaasMasterAdminView = lazyWithRetry(() =>
  import('./components/saas/SaasMasterAdminView').then((m) => ({ default: m.SaasMasterAdminView }))
);
const DeveloperPortalGateway = lazyWithRetry(() =>
  import('./components/saas/DeveloperPortalGateway').then((m) => ({ default: m.DeveloperPortalGateway }))
);
const BranchDirectoryView = lazyWithRetry(() =>
  import('./components/directory/BranchDirectoryView').then((m) => ({ default: m.BranchDirectoryView }))
);
const ServiceRepairTrackerView = lazyWithRetry(() =>
  import('./components/maintenance/ServiceRepairTrackerView').then((m) => ({
    default: m.ServiceRepairTrackerView,
  }))
);

function WorkspaceLoadingFallback({ fullScreen = false }: { fullScreen?: boolean }) {
  return (
    <div
      className={
        fullScreen
          ? 'min-h-screen flex items-center justify-center bg-[#060f26] text-white'
          : 'min-h-[340px] flex items-center justify-center rounded-2xl bg-white/75 backdrop-blur-md border border-slate-200/80 shadow-xs'
      }
    >
      <div className="flex flex-col items-center gap-3 px-6 py-8">
        <div
          className={`w-8 h-8 rounded-full border-2 border-t-transparent animate-spin ${
            fullScreen ? 'border-amber-300' : 'border-blue-600'
          }`}
        />
        <span
          className={`text-xs font-bold tracking-wide ${
            fullScreen ? 'text-slate-200' : 'text-slate-600'
          }`}
        >
          Loading ApexStox module...
        </span>
      </div>
    </div>
  );
}

function AccessDeniedFallback({
  tab,
  onReturnToDashboard,
}: {
  tab: string;
  onReturnToDashboard: () => void;
}) {
  return (
    <div className="min-h-[380px] flex items-center justify-center p-6">
      <div className="max-w-md w-full rounded-2xl bg-white/95 border border-rose-200 shadow-lg p-7 text-center space-y-4">
        <div className="mx-auto w-14 h-14 rounded-2xl bg-rose-50 border border-rose-200 flex items-center justify-center text-rose-600">
          <ShieldAlert className="w-7 h-7" />
        </div>
        <div className="space-y-1.5">
          <h2 className="text-lg font-extrabold text-slate-900">Access Denied</h2>
          <p className="text-sm text-slate-600 leading-relaxed">
            Your current role does not have permission to access the{' '}
            <span className="font-semibold text-slate-900">{tab}</span> module. Contact your Central
            Administrator if you believe you require access.
          </p>
        </div>
        <button
          type="button"
          onClick={onReturnToDashboard}
          className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-slate-900 text-white text-xs font-bold hover:bg-slate-800 transition-colors cursor-pointer"
        >
          <LayoutDashboard className="w-4 h-4" />
          Return to Dashboard
        </button>
      </div>
    </div>
  );
}

// Audit H9: Explicit allowlist of valid application module routes for URL persistence & history sync
const VALID_APP_TABS = new Set<string>([
  'dashboard',
  'items',
  'items-management',
  'machinery',
  'machinery-equipment',
  'main-stock',
  'client-free-stock',
  'client-free-issue',
  'foc-stock',
  'client-foc-balance',
  'foc-balance',
  'procurement',
  'purchase-orders',
  'projects',
  'project-management',
  'projects-sections',
  'project-usage',
  'registrations',
  'master-registrations',
  'manage-users',
  'users',
  'sites',
  'teams',
  'requests',
  'dispatch',
  'issue-sub-sites',
  'returns',
  'branch-returns',
  'team-stock',
  'site-stock',
  'service-repairs',
  'repair-tracker',
  'branch-directory',
  'branch-staff-teams',
  'audit',
  'templates',
  'letterhead',
  'recycle-bin',
  'saas-owner',
  'saas-master',
]);

function sanitizeRouteSiteId(raw: string | null | undefined): string {
  if (!raw) return '';
  const cleaned = raw.trim();
  if (!cleaned || cleaned.length > 100 || !/^[A-Za-z0-9_.-]+$/.test(cleaned)) return '';
  return cleaned;
}

const SESSION_ACTIVE_TAB_KEY = 'apex_active_tab_v1';
const SESSION_ACTIVE_SITE_ID_KEY = 'apex_active_site_id_v1';

function readRouteFromUrl(): { tab: string; siteId: string } {
  if (typeof window === 'undefined') {
    return { tab: 'dashboard', siteId: '' };
  }
  const rawHash = (window.location.hash || '').replace(/^#\/?/, '');
  if (rawHash) {
    const [rawPath, hashQuery] = rawHash.split('?');
    let candidateTab = '';
    try {
      candidateTab = decodeURIComponent((rawPath || '').trim());
    } catch {
      candidateTab = (rawPath || '').trim();
    }
    if (VALID_APP_TABS.has(candidateTab)) {
      const hashParams = new URLSearchParams(hashQuery || '');
      const siteId = sanitizeRouteSiteId(hashParams.get('siteId'));
      return { tab: candidateTab, siteId };
    }
  }

  const searchParams = new URLSearchParams(window.location.search);
  const queryTab = (searchParams.get('tab') || '').trim();
  if (VALID_APP_TABS.has(queryTab)) {
    const siteId = sanitizeRouteSiteId(searchParams.get('siteId'));
    return { tab: queryTab, siteId };
  }

  try {
    const savedTab = (sessionStorage.getItem(SESSION_ACTIVE_TAB_KEY) || '').trim();
    if (VALID_APP_TABS.has(savedTab)) {
      const savedSiteId =
        savedTab === 'issue-sub-sites'
          ? sanitizeRouteSiteId(sessionStorage.getItem(SESSION_ACTIVE_SITE_ID_KEY))
          : '';
      return { tab: savedTab, siteId: savedSiteId };
    }
  } catch {
    // Ignore storage access issues in restricted contexts
  }

  return { tab: 'dashboard', siteId: '' };
}

function syncRouteToUrl(tab: string, siteId?: string, mode: 'push' | 'replace' = 'push'): void {
  if (typeof window === 'undefined') return;
  const safeTab = VALID_APP_TABS.has(tab) ? tab : 'dashboard';
  const cleanSiteId = safeTab === 'issue-sub-sites' ? sanitizeRouteSiteId(siteId) : '';
  try {
    sessionStorage.setItem(SESSION_ACTIVE_TAB_KEY, safeTab);
    if (cleanSiteId) {
      sessionStorage.setItem(SESSION_ACTIVE_SITE_ID_KEY, cleanSiteId);
    } else {
      sessionStorage.removeItem(SESSION_ACTIVE_SITE_ID_KEY);
    }
  } catch {
    // Ignore storage access issues
  }
  const nextHash = `#/${encodeURIComponent(safeTab)}${
    cleanSiteId ? `?siteId=${encodeURIComponent(cleanSiteId)}` : ''
  }`;
  const nextUrl = `${window.location.pathname}${window.location.search}${nextHash}`;
  const currentUrl = `${window.location.pathname}${window.location.search}${window.location.hash}`;
  if (nextUrl === currentUrl) return;
  try {
    if (mode === 'replace') {
      window.history.replaceState({ tab: safeTab, siteId: cleanSiteId }, '', nextUrl);
    } else {
      window.history.pushState({ tab: safeTab, siteId: cleanSiteId }, '', nextUrl);
    }
  } catch {
    // Ignore history API errors in restricted iframe sandboxes
  }
}

function MainAppContent({ onReturnToGateway }: { onReturnToGateway?: () => void } = {}) {
  const { isMobileDevice } = useDeviceType();
  const initialRoute = readRouteFromUrl();
  const [currentTab, setCurrentTab] = useState<string>(initialRoute.tab);
  const [subSiteIssueSourceSiteId, setSubSiteIssueSourceSiteId] = useState<string>(initialRoute.siteId);
  const [showMobileGlassMenu, setShowMobileGlassMenu] = useState(false);
  const [paymentToast, setPaymentToast] = useState<{ type: 'success' | 'info' | 'warn'; text: string } | null>(null);
  const {
    config,
    currentUser,
    currentTenant,
    isMasterOwner,
    updateTenantSubscription,
    pendingRequestsCount,
    activeIndustryProfile,
    clientFreeIssues,
  } = useStock();
  const showClientFocNav =
    activeIndustryProfile.featureFlags.enableClientFoc ||
    clientFreeIssues.some((e) => !e.isDeleted);
  const theme = getThemeConfig(config?.glassTone);
  const isViewer = isReadOnlyViewer(currentUser?.role);
  const isCentralAdmin = !isViewer && (isSuperAdmin(currentUser?.role) || currentUser?.username === 'admin');
  const canAccessProcurement =
    !isViewer && (isCentralOrAllSiteAdmin(currentUser?.role) || currentUser?.username === 'admin');

  const canAccessTab = useCallback(
    (tab: string): boolean => {
      switch (tab) {
        case 'saas-owner':
        case 'saas-master':
          return Boolean(isMasterOwner);
        case 'procurement':
        case 'purchase-orders':
        case 'audit':
          return canAccessProcurement;
        case 'recycle-bin':
        case 'manage-users':
        case 'users':
          return isCentralAdmin;
        default:
          return true;
      }
    },
    [isMasterOwner, canAccessProcurement, isCentralAdmin]
  );

  // Sync canonical initial route to URL hash on mount and respond to browser Back/Forward (popstate / hashchange)
  useEffect(() => {
    syncRouteToUrl(currentTab, subSiteIssueSourceSiteId, 'replace');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const handleHistoryChange = () => {
      const next = readRouteFromUrl();
      setCurrentTab(next.tab);
      setSubSiteIssueSourceSiteId(next.siteId);
      setShowMobileGlassMenu(false);
    };
    window.addEventListener('popstate', handleHistoryChange);
    window.addEventListener('hashchange', handleHistoryChange);
    return () => {
      window.removeEventListener('popstate', handleHistoryChange);
      window.removeEventListener('hashchange', handleHistoryChange);
    };
  }, []);

  useEffect(() => {
    if (typeof document !== 'undefined') {
      document.documentElement.setAttribute('data-theme', theme.id);
      document.documentElement.classList.toggle('dark', Boolean(theme.isDark));
      document.documentElement.style.setProperty('--theme-primary', theme.accentHex);
    }
    return () => {
      if (typeof document !== 'undefined') {
        document.documentElement.classList.remove('dark');
      }
    };
  }, [theme.id, theme.isDark, theme.accentHex]);

  // Handle Payments.lk redirect return (?payments_lk=success|cancel|portal_return)
  useEffect(() => {
    if (!currentTenant?.id || !currentUser?.id) return;
    const params = new URLSearchParams(window.location.search);
    const paymentsLkState = params.get('payments_lk');
    if (!paymentsLkState) return;

    const cleanUrl = () => {
      const nextParams = new URLSearchParams(window.location.search);
      nextParams.delete('payments_lk');
      nextParams.delete('billing_cycle');
      nextParams.delete('checkout');
      nextParams.delete('status');
      const qs = nextParams.toString();
      window.history.replaceState({}, '', `${window.location.pathname}${qs ? `?${qs}` : ''}${window.location.hash}`);
    };

    cleanUrl();

    if (paymentsLkState === 'cancel') {
      setPaymentToast({
        type: 'warn',
        text: 'Payments.lk checkout was cancelled before completion. You can retry anytime from Subscription.',
      });
      return;
    }

    if (
      paymentsLkState === 'success' ||
      paymentsLkState === 'addon_success' ||
      paymentsLkState === 'portal_return'
    ) {
      setPaymentToast({
        type: 'info',
        text:
          paymentsLkState === 'addon_success'
            ? 'Verifying your prorated extra-branch payment status...'
            : 'Verifying your Payments.lk auto-renewing subscription status...',
      });
      verifyPaymentsLkSubscription({
        tenantId: currentTenant.id,
        subscriptionId: currentTenant.subscription?.paymentsLkSubscriptionId,
        currentUser,
      })
        .then((res) => {
          if (res.subscriptionPatch || res.clearPendingProratedAddon) {
            updateTenantSubscription(currentTenant.id, {
              ...(res.subscriptionPatch || {}),
              ...(res.clearPendingProratedAddon ? { pendingProratedAddon: undefined } : {}),
            });
          }
          setPaymentToast({
            type: res.verified ? 'success' : 'info',
            text: res.verified
              ? res.isProratedAddon
                ? res.message
                : 'Payments.lk Auto-Renewing Pro Subscription activated! Welcome aboard.'
              : res.message,
          });
        })
        .catch(() => {
          setPaymentToast({
            type: 'info',
            text: 'Payment return received. Open Subscription modal and click Verify Status if it does not auto-sync within a few seconds.',
          });
        });
    }
  }, [currentTenant?.id, currentUser?.id]);

  useEffect(() => {
    if (!paymentToast) return;
    const t = setTimeout(() => setPaymentToast(null), 8000);
    return () => clearTimeout(t);
  }, [paymentToast]);

  useEffect(() => {
    const handleNav = (e: Event) => {
      const customEvent = e as CustomEvent<string>;
      const requestedTab = typeof customEvent.detail === 'string' ? customEvent.detail.trim() : '';
      if (!requestedTab) return;
      const safeTab = VALID_APP_TABS.has(requestedTab) ? requestedTab : 'dashboard';
      if (!canAccessTab(safeTab)) {
        setPaymentToast({
          type: 'warn',
          text: `Access Denied: You do not have permission to open "${safeTab}".`,
        });
        setShowMobileGlassMenu(false);
        return;
      }
      setCurrentTab(safeTab);
      if (safeTab !== 'issue-sub-sites') {
        setSubSiteIssueSourceSiteId('');
      }
      syncRouteToUrl(safeTab, safeTab === 'issue-sub-sites' ? subSiteIssueSourceSiteId : '', 'push');
      setShowMobileGlassMenu(false);
    };
    window.addEventListener('app-navigate', handleNav);
    return () => window.removeEventListener('app-navigate', handleNav);
  }, [canAccessTab, subSiteIssueSourceSiteId]);

  const allMobileGroups = [
    {
      id: 'command',
      title: 'Overview & Setup',
      bandBg: theme.waterfallBands[0],
      items: [
        { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
        { id: 'registrations', label: 'Master Setup', icon: Database },
        { id: 'projects', label: isCentralAdmin ? 'Projects & Sections' : 'Project Registry', icon: FolderKanban },
      ],
    },
    {
      id: 'procurement',
      title: 'Procurement & Stock',
      bandBg: theme.waterfallBands[1],
      items: [
        { id: 'main-stock', label: '1. Main Stock', icon: Boxes },
        ...(showClientFocNav
          ? [
              { id: 'client-free-stock', label: 'Client Free Stock', icon: Gift },
              { id: 'client-foc-balance', label: 'Client FOC Balance', icon: ClipboardCheck },
            ]
          : []),
        ...(canAccessProcurement ? [{ id: 'procurement', label: 'Supplier PO', icon: ShoppingCart }] : []),
        { id: 'items', label: 'Items & Catalog', icon: FileSpreadsheet },
      ],
    },
    {
      id: 'operations',
      title: 'Site & Field Ops',
      bandBg: theme.waterfallBands[2],
      items: [
        { id: 'requests', label: '2. Site Requests', icon: ArrowRightLeft },
        { id: 'site-stock', label: 'Branch Stock', icon: Building2 },
        { id: 'service-repairs', label: 'Service & Repairs', icon: Wrench },
        { id: 'issue-sub-sites', label: 'Issue to Sub-Sites', icon: GitBranch },
        { id: 'branch-directory', label: 'Branch Staff', icon: IdCard },
        { id: 'dispatch', label: '3. Issue Teams', icon: Send },
        { id: 'team-stock', label: 'Team In-Hand', icon: Users2 },
      ],
    },
    {
      id: 'projects-returns',
      title: 'Projects & Returns',
      bandBg: theme.waterfallBands[3],
      items: [
        { id: 'project-usage', label: '4. Daily Usage', icon: Layers },
        { id: 'returns', label: '5. Team Returns', icon: RotateCcw },
        { id: 'branch-returns', label: '6. Branch Return', icon: ArrowUpLeft },
      ],
    },
    {
      id: 'governance',
      title: 'System & Audit',
      bandBg: theme.waterfallBands[4],
      items: [
        { id: 'machinery', label: 'Machinery', icon: Truck },
        ...(isCentralAdmin ? [{ id: 'manage-users', label: 'Manage Users', icon: UserPlus }] : []),
        ...(canAccessProcurement ? [{ id: 'audit', label: 'Audit Trail', icon: FileText }] : []),
        { id: 'templates', label: 'Templates', icon: Award },
        ...(isCentralAdmin ? [{ id: 'recycle-bin', label: 'Recycle Bin', icon: Trash2 }] : []),
      ],
    },
  ];

  const allMobileModules = allMobileGroups.flatMap((g) => g.items);

  const primaryBottomDockItems = [
    { id: 'dashboard', label: 'Home', icon: LayoutDashboard, activeClass: 'bg-gradient-to-br from-[#3fa0db] to-[#2674ab] text-white shadow-sm' },
    { id: 'main-stock', label: 'Main Stock', icon: Boxes, activeClass: 'bg-gradient-to-br from-emerald-500 to-teal-600 text-white shadow-sm' },
    {
      id: 'requests',
      label: 'Requests',
      icon: ArrowRightLeft,
      badge: pendingRequestsCount > 0 ? pendingRequestsCount : undefined,
      activeClass: 'bg-gradient-to-br from-amber-400 to-orange-500 text-slate-950 shadow-sm',
    },
    { id: 'site-stock', label: 'Site Stock', icon: Building2, activeClass: 'bg-gradient-to-br from-[#5c4f9e] to-[#3f3475] text-white shadow-sm' },
    { id: 'project-usage', label: 'Usage', icon: Layers, activeClass: 'bg-gradient-to-br from-[#533c73] to-[#35244d] text-white shadow-sm' },
  ];

  const handleSelectTab = useCallback(
    (tab: string) => {
      const safeTab = VALID_APP_TABS.has(tab) ? tab : 'dashboard';
      if (!canAccessTab(safeTab)) {
        setPaymentToast({
          type: 'warn',
          text: `Access Denied: Your role does not have permission to access "${safeTab}".`,
        });
        return;
      }
      setCurrentTab(safeTab);
      if (safeTab !== 'issue-sub-sites') {
        setSubSiteIssueSourceSiteId('');
      }
      syncRouteToUrl(safeTab, safeTab === 'issue-sub-sites' ? subSiteIssueSourceSiteId : '', 'push');
    },
    [canAccessTab, subSiteIssueSourceSiteId]
  );

  const handleNavigateToIssueSubSites = useCallback((sourceSiteId: string) => {
    const cleanSiteId = sanitizeRouteSiteId(sourceSiteId);
    setSubSiteIssueSourceSiteId(cleanSiteId);
    setCurrentTab('issue-sub-sites');
    syncRouteToUrl('issue-sub-sites', cleanSiteId, 'push');
    setShowMobileGlassMenu(false);
  }, []);

  const handleOpenPendingRequests = useCallback(() => {
    handleSelectTab('requests');
  }, [handleSelectTab]);

  const handleOpenRecycleBin = useCallback(() => {
    if (!canAccessTab('recycle-bin')) {
      setPaymentToast({
        type: 'warn',
        text: 'Access Denied: Only Central Administrators can open the Recycle Bin.',
      });
      return;
    }
    handleSelectTab('recycle-bin');
  }, [canAccessTab, handleSelectTab]);

  const renderActiveView = () => {
    if (!canAccessTab(currentTab)) {
      return (
        <AccessDeniedFallback
          tab={currentTab}
          onReturnToDashboard={() => handleSelectTab('dashboard')}
        />
      );
    }

    switch (currentTab) {
      case 'dashboard':
        return <DashboardView onNavigate={handleSelectTab} />;
      case 'items':
      case 'items-management':
        return <ItemsManagementView initialType="all" />;
      case 'machinery':
      case 'machinery-equipment':
        return <ItemsManagementView initialType="Machinery" />;
      case 'main-stock':
        return <MainStockView />;
      case 'client-free-stock':
      case 'client-free-issue':
      case 'foc-stock':
        return <ClientFreeIssueView />;
      case 'client-foc-balance':
      case 'foc-balance':
        return <ClientFocBalanceView />;
      case 'procurement':
      case 'purchase-orders':
        return canAccessProcurement ? (
          <ProcurementView />
        ) : (
          <AccessDeniedFallback
            tab="Procurement"
            onReturnToDashboard={() => handleSelectTab('dashboard')}
          />
        );
      case 'projects':
      case 'project-management':
        return <ProjectsManagementView />;
      case 'projects-sections':
        return <ProjectsManagementView initialTab={isCentralAdmin ? 'sections' : 'projects'} />;
      case 'project-usage':
        return <ProjectMaterialUsageView onNavigate={handleSelectTab} />;
      case 'registrations':
      case 'master-registrations':
        return <MasterRegistrationsView initialTab="items" />;
      case 'manage-users':
      case 'users':
        return isCentralAdmin ? (
          <MasterRegistrationsView initialTab="users" />
        ) : (
          <AccessDeniedFallback
            tab="User Management"
            onReturnToDashboard={() => handleSelectTab('dashboard')}
          />
        );
      case 'sites':
        return <MasterRegistrationsView initialTab="sites" />;
      case 'teams':
        return <MasterRegistrationsView initialTab="teams" />;
      case 'requests':
        return <StockRequestsView />;
      case 'dispatch':
        return <IssueToTeamsView />;
      case 'issue-sub-sites':
        return <IssueToSubSitesView initialSourceSiteId={subSiteIssueSourceSiteId} />;
      case 'returns':
        return <TeamReturnsView />;
      case 'branch-returns':
        return <BranchStockReturnView />;
      case 'team-stock':
        return <TeamInHandDashboard />;
      case 'site-stock':
        return (
          <SiteInventoriesView
            onNavigateToIssueSubSites={handleNavigateToIssueSubSites}
            onNavigate={handleSelectTab}
          />
        );
      case 'service-repairs':
      case 'repair-tracker':
        return <ServiceRepairTrackerView />;
      case 'branch-directory':
      case 'branch-staff-teams':
        return <BranchDirectoryView onNavigate={handleSelectTab} />;
      case 'audit':
        return canAccessProcurement ? (
          <AuditTrailReportsView />
        ) : (
          <AccessDeniedFallback
            tab="Audit Trail"
            onReturnToDashboard={() => handleSelectTab('dashboard')}
          />
        );
      case 'templates':
      case 'letterhead':
        return <LetterheadTemplatesView />;
      case 'recycle-bin':
        return isCentralAdmin ? (
          <RecycleBinView />
        ) : (
          <AccessDeniedFallback
            tab="Recycle Bin"
            onReturnToDashboard={() => handleSelectTab('dashboard')}
          />
        );
      case 'saas-owner':
      case 'saas-master':
        return isMasterOwner ? (
          <SaasMasterAdminView />
        ) : (
          <AccessDeniedFallback
            tab="SaaS Owner Console"
            onReturnToDashboard={() => handleSelectTab('dashboard')}
          />
        );
      default:
        return <DashboardView onNavigate={handleSelectTab} />;
    }
  };

  return (
    <div className={`min-h-screen liquid-glass-shell liquid-glass-canvas ${theme.pageBg} flex flex-col font-sans`}>
      {/* Admin View-As Preview Banner */}
      <AdminPreviewBanner />

      {/* SaaS Tenant Preview Banner */}
      <TenantPreviewBanner />

      {/* Trial Expired Lock Overlay (Blocks app when trial ends until upgraded) */}
      <TrialExpiredOverlay />

      {paymentToast && (
        <div
          role="status"
          className={`fixed bottom-5 right-5 z-[60] max-w-md px-4 py-3 rounded-xl shadow-2xl border text-xs font-bold flex items-center justify-between gap-3 ${
            paymentToast.type === 'success'
              ? 'bg-emerald-950 text-emerald-100 border-emerald-600'
              : paymentToast.type === 'warn'
              ? 'bg-amber-950 text-amber-100 border-amber-600'
              : 'bg-slate-900 text-slate-100 border-slate-700'
          }`}
        >
          <span>{paymentToast.text}</span>
          <button
            type="button"
            onClick={() => setPaymentToast(null)}
            className="p-0.5 rounded hover:bg-white/10 cursor-pointer shrink-0"
            aria-label="Dismiss payment notice"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Pre-Launch Testing Mode Reminder Strip (Tenant Workspaces) */}
      {!isMasterOwner && (
        <div
          role="note"
          className="no-print bg-amber-950 text-amber-100 border-b border-amber-500/40 px-4 py-1.5 text-center text-[11px] sm:text-xs font-medium"
        >
          <span className="font-extrabold text-amber-300">Pre-Launch Preview · Trial Testing Only: </span>
          <span>
            Please test with sample data and <strong className="text-white">do not enter real live company stock yet</strong> — official production launch begins <strong className="text-amber-300">next year</strong>.
          </span>
        </div>
      )}

      {/* Top Layout Header with Dynamic Company & System Name */}
      <Header
        onOpenPendingRequests={handleOpenPendingRequests}
        onOpenRecycleBin={handleOpenRecycleBin}
        onReturnToGateway={onReturnToGateway}
      />

      {/* Mobile Horizontal Ribbon-Tag Sub-Navigation Strip (Actual Mobile Hardware Only) */}
      {isMobileDevice && (
        <div className={`mx-4 sm:mx-5 mt-1 rounded-2xl ${theme.waterfallSubBarRow} backdrop-blur-md border border-white/35 shadow-sm overflow-x-auto no-print px-3 py-2.5 flex items-center gap-2 scrollbar-thin transition-colors duration-200`}>
          {allMobileModules.map((tab, idx) => {
            const mobileTones: RibbonTone[] = ['theme', 'emerald', 'sky', 'indigo', 'teal', 'amber'];
            return (
              <RibbonButton
                key={tab.id}
                surface="header"
                size="sm"
                tone={currentTab === tab.id ? 'theme' : mobileTones[idx % mobileTones.length]}
                icon={tab.icon}
                active={currentTab === tab.id}
                onClick={() => handleSelectTab(tab.id)}
                className="shrink-0 whitespace-nowrap"
              >
                {tab.label}
              </RibbonButton>
            );
          })}
        </div>
      )}

      {/* Main Body with Sleek Glass Desktop Sidebar - Aligned to exact 1680px grid as Header */}
      <div className="flex-1 flex max-w-[1680px] w-full mx-auto px-4 sm:px-5 lg:px-5 py-5 gap-5 items-start">
        {!isMobileDevice && (
          <div className="no-print shrink-0">
            <Sidebar currentTab={currentTab === 'projects-sections' ? 'projects' : currentTab} onSelectTab={handleSelectTab} />
          </div>
        )}

        {/* Viewport Content */}
        <main className={`flex-1 ${isMobileDevice ? 'pb-28' : 'pb-10'} min-w-0`}>
          <Suspense fallback={<WorkspaceLoadingFallback />}>
            {renderActiveView()}
          </Suspense>
        </main>
      </div>

      {/* Mobile Apple Liquid Glass Bottom Navigation Bar (Actual Mobile Hardware Only) */}
      {isMobileDevice && (
        <nav
          aria-label="Mobile Bottom Navigation"
          className="fixed bottom-3 left-3 right-3 z-40 no-print liquid-glass-dock rounded-[26px] px-2 py-1.5 flex items-center justify-around"
        >
          {primaryBottomDockItems.map((item) => {
            const Icon = item.icon;
            const isActive = currentTab === item.id && !showMobileGlassMenu;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  handleSelectTab(item.id);
                  setShowMobileGlassMenu(false);
                }}
                className={`relative flex flex-col items-center justify-center py-1.5 px-3 rounded-2xl transition-colors duration-100 cursor-pointer ${
                  isActive
                    ? `${item.activeClass} scale-105`
                    : 'text-slate-700 dark:text-slate-300 hover:bg-white/70 dark:hover:bg-white/10'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span className="text-[10px] font-bold mt-0.5 whitespace-nowrap">{item.label}</span>
                {item.badge && (
                  <span className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-rose-500 text-white text-[9px] font-extrabold flex items-center justify-center shadow-xs">
                    {item.badge}
                  </span>
                )}
              </button>
            );
          })}

          <button
            type="button"
            onClick={() => setShowMobileGlassMenu((prev) => !prev)}
            className={`flex flex-col items-center justify-center py-1.5 px-3 rounded-2xl transition-colors duration-100 cursor-pointer ${
              showMobileGlassMenu
                ? `${theme.waterfallMenuTop} text-white shadow-md scale-105`
                : 'text-slate-700 dark:text-slate-300 hover:bg-white/70 dark:hover:bg-white/10'
            }`}
          >
            {showMobileGlassMenu ? <X className="w-4 h-4 shrink-0" /> : <LayoutGrid className="w-4 h-4 shrink-0" />}
            <span className="text-[10px] font-bold mt-0.5 whitespace-nowrap">All Apps</span>
          </button>
        </nav>
      )}

      {/* Mobile Glass Waterfall Full Module Launcher Drawer (Actual Mobile Hardware Only) */}
      {isMobileDevice && showMobileGlassMenu && (
        <div className="fixed inset-0 z-30 bg-slate-950/45 flex flex-col justify-end p-3 pb-24 no-print">
          <div className="glass-waterfall-shell rounded-[24px] overflow-hidden border border-white/30 max-h-[74vh] flex flex-col">
            {/* Theme-Matched Header Strip */}
            <div className={`glass-waterfall-header ${theme.waterfallMenuTop} px-4 py-3 text-white flex items-center justify-between shrink-0`}>
              <div className="relative z-10">
                <div className="text-[11px] font-semibold uppercase tracking-[0.16em] text-white/95">
                  ALL WORKSPACE MODULES ({allMobileModules.length})
                </div>
                <p className="text-[11px] text-white/80 mt-0.5">Color-coded by operational area</p>
              </div>
              <button
                type="button"
                onClick={() => setShowMobileGlassMenu(false)}
                className="relative z-10 p-1.5 rounded-xl bg-white/18 hover:bg-white/28 text-white border border-white/30 cursor-pointer"
                aria-label="Close mobile menu"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="overflow-y-auto flex-1">
              {allMobileGroups.map((group) => (
                <div
                  key={group.id}
                  className={`glass-waterfall-band ${group.bandBg} px-3.5 py-3 text-white`}
                >
                  <div className="relative z-10 text-[10px] font-bold uppercase tracking-wider text-white/80 mb-2 px-0.5">
                    {group.title}
                  </div>
                  <div className="relative z-10 grid grid-cols-2 sm:grid-cols-3 gap-1.5">
                    {group.items.map((mod) => {
                      const Icon = mod.icon;
                      const active = currentTab === mod.id;
                      return (
                        <button
                          key={mod.id}
                          type="button"
                          onClick={() => {
                            handleSelectTab(mod.id);
                            setShowMobileGlassMenu(false);
                          }}
                          className={`px-2.5 py-2 rounded-xl text-left flex items-center gap-2 border transition-colors duration-100 cursor-pointer ${
                            active
                              ? theme.id === 'matt-black'
                                ? 'bg-[#27272a] border-[#3f3f46] text-white font-semibold'
                                : theme.isDark
                                ? 'bg-gradient-to-r from-[#ab47bc] via-[#9c27b0] to-[#8e24aa] border-purple-300/45 text-white font-semibold shadow-[0_6px_16px_-4px_rgba(156,39,176,0.6)]'
                                : 'bg-white/25 border-white/55 text-white font-semibold shadow-[inset_0_1px_0_rgba(255,255,255,0.45)]'
                              : 'bg-white/10 hover:bg-white/18 border-white/15 text-white/90 font-medium'
                          }`}
                        >
                          <Icon className="w-4 h-4 shrink-0 stroke-[1.75]" />
                          <span className="text-[11.5px] truncate">{mod.label}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Floating Horizontal Table Scrollbar (auto-appears when active table overflows horizontally) */}
      <FloatingTableScrollbar />

      {/* Floating AI System Support Chat Widget */}
      <AiSupportChatWidget currentTab={currentTab} />
    </div>
  );
}

function AppRoot() {
  const { isAuthenticated, authUser, currentTenant, exitTenantPreview, exitViewAsMode, switchToMasterStock } = useStock();
  const [unauthView, setUnauthView] = useState<'landing' | 'login'>(() => {
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      const urlWs = params.get('workspace')?.trim();
      const mode = params.get('mode')?.trim();
      const oobCode = params.get('oobCode')?.trim();
      const resetEmail = params.get('resetEmail')?.trim();
      if (urlWs || (mode === 'resetPassword' && oobCode) || resetEmail) {
        return 'login';
      }
    }
    return 'landing';
  });
  const [developerPortalChoice, setDeveloperPortalChoice] = useState<'pending' | 'saas' | 'stock'>(() => {
    try {
      const saved = sessionStorage.getItem('apex_developer_portal_choice');
      if (saved === 'saas' || saved === 'stock') return saved;
    } catch {
      // ignore
    }
    return 'pending';
  });

  const isMasterDeveloper =
    (authUser?.username === 'admin' || authUser?.id === 'usr-admin-1') &&
    currentTenant?.id === 'tenant-apex-main';

  // Persist choice in sessionStorage & reset on logout
  useEffect(() => {
    if (!isAuthenticated) {
      setDeveloperPortalChoice('pending');
      try {
        sessionStorage.removeItem('apex_developer_portal_choice');
        sessionStorage.removeItem(SESSION_ACTIVE_TAB_KEY);
        sessionStorage.removeItem(SESSION_ACTIVE_SITE_ID_KEY);
      } catch {
        // ignore
      }
    } else {
      try {
        sessionStorage.setItem('apex_developer_portal_choice', developerPortalChoice);
      } catch {
        // ignore
      }
    }
  }, [isAuthenticated, developerPortalChoice]);

  if (!isAuthenticated) {
    if (unauthView === 'landing') {
      return (
        <Suspense fallback={<WorkspaceLoadingFallback fullScreen />}>
          <LandingPage onOpenLogin={() => setUnauthView('login')} />
        </Suspense>
      );
    }
    return (
      <Suspense fallback={<WorkspaceLoadingFallback fullScreen />}>
        <LoginScreen onBackToLanding={() => setUnauthView('landing')} />
      </Suspense>
    );
  }

  // Developer Portal Gateway: Strictly for choosing between SaaS Owner and Apex Developer Stock
  if (isMasterDeveloper && developerPortalChoice === 'pending') {
    return (
      <Suspense fallback={<WorkspaceLoadingFallback fullScreen />}>
        <DeveloperPortalGateway
          onSelectSaasOwner={() => {
            exitTenantPreview();
            exitViewAsMode();
            setDeveloperPortalChoice('saas');
          }}
          onSelectStockManager={() => {
            switchToMasterStock();
            setDeveloperPortalChoice('stock');
          }}
        />
      </Suspense>
    );
  }

  if (isMasterDeveloper && developerPortalChoice === 'saas') {
    return (
      <div className="min-h-screen liquid-glass-shell liquid-glass-canvas flex flex-col">
        <div className="bg-white/75 backdrop-blur-2xl border-b border-white/85 px-6 py-3 flex items-center justify-between text-xs shadow-sm">
          <div className="font-extrabold text-emerald-700 flex items-center gap-2">
            <span>👑 SaaS Platform Master Owner Panel</span>
          </div>
          <button
            type="button"
            onClick={() => setDeveloperPortalChoice('pending')}
            className="px-3.5 py-1.5 bg-white/85 hover:bg-white text-slate-800 border border-white/95 rounded-xl font-bold shadow-xs transition cursor-pointer"
          >
            ← Back to Portal Gateway Choice
          </button>
        </div>
        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto">
          <Suspense fallback={<WorkspaceLoadingFallback />}>
            <SaasMasterAdminView />
          </Suspense>
        </main>
      </div>
    );
  }

  return (
    <MainAppContent
      onReturnToGateway={isMasterDeveloper ? () => setDeveloperPortalChoice('pending') : undefined}
    />
  );
}

class ModuleErrorBoundary extends React.Component<
  { children: React.ReactNode },
  { hasError: boolean }
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError(): { hasError: boolean } {
    return { hasError: true };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex items-center justify-center bg-[#060f26] text-white p-6">
          <div className="max-w-md w-full rounded-2xl bg-[#0b1838] border border-white/15 p-6 text-center space-y-4 shadow-2xl">
            <h2 className="text-lg font-extrabold text-white">App Update Detected</h2>
            <p className="text-sm text-slate-300">
              A module needed to refresh after a recent update. Click below to reload cleanly.
            </p>
            <button
              type="button"
              onClick={() => {
                if (window.__APEXSTOX_CLEAN_RELOAD__) {
                  window.__APEXSTOX_CLEAN_RELOAD__(true);
                } else {
                  window.location.reload();
                }
              }}
              className="px-5 py-2.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-extrabold text-sm cursor-pointer transition"
            >
              Reload Application
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

export default function App() {
  return (
    <ModuleErrorBoundary>
      <DeviceProvider>
        <StockProvider>
          <OfflineIndicator />
          <AppRoot />
        </StockProvider>
      </DeviceProvider>
    </ModuleErrorBoundary>
  );
}
