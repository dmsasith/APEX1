import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Crown,
  Award,
  Building2,
  ArrowRight,
  ShieldCheck,
  LogOut,
  Boxes,
  Zap,
  RotateCcw,
  CheckCircle2,
  Lock,
  Layers,
  ChevronRight,
  Warehouse,
  Bell,
  Sparkles,
  Check,
  X,
} from 'lucide-react';
import { useStock, getDeletedTenantIds } from '../../context/StockContext';
import {
  Tenant,
  computePlatformPricingMetrics,
  isGenericSuperAdminName,
  stripSuperAdminSuffix,
} from '../../types';
import {
  fetchDeletedTenantsFromFirebase,
  subscribeToFirebaseTenants,
} from '../../firebase';
import { formatDateTime } from '../../utils/exportUtils';

interface DeveloperPortalGatewayProps {
  onSelectSaasOwner: () => void;
  onSelectStockManager: () => void;
}

const SEEN_TENANTS_STORAGE_KEY = 'apex_master_seen_tenant_ids_v1';

export const DeveloperPortalGateway: React.FC<DeveloperPortalGatewayProps> = ({
  onSelectSaasOwner,
  onSelectStockManager,
}) => {
  const {
    tenants,
    logout,
    switchToMasterStock,
    platformPricing,
    authUser,
    isMasterOwner,
    superAdminOperatorName,
    superAdminDisplayLabel,
  } = useStock();
  const pricingMetrics = computePlatformPricingMetrics(platformPricing);
  const [resetToast, setResetToast] = useState<string | null>(null);
  const [liveFirebaseTenants, setLiveFirebaseTenants] = useState<Tenant[] | null>(null);
  const [remoteDeletedIds, setRemoteDeletedIds] = useState<Set<string>>(() => getDeletedTenantIds());
  const [isNotifOpen, setIsNotifOpen] = useState(false);
  const notifPopoverRef = useRef<HTMLDivElement>(null);

  const [seenTenantIds, setSeenTenantIds] = useState<string[]>(() => {
    try {
      const raw = localStorage.getItem(SEEN_TENANTS_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) return parsed;
      }
    } catch {}
    const cutoffMs = Date.now() - 24 * 60 * 60 * 1000;
    const initialSeen = tenants
      .filter((t) => {
        if (t.id === 'tenant-apex-main') return true;
        const createdMs = t.createdAt ? new Date(t.createdAt).getTime() : 0;
        return !createdMs || createdMs < cutoffMs;
      })
      .map((t) => t.id);
    try {
      localStorage.setItem(SEEN_TENANTS_STORAGE_KEY, JSON.stringify(initialSeen));
    } catch {}
    return initialSeen;
  });

  // Live Firebase subscription so new tenant signups appear immediately on the Gateway (Master Owner only)
  useEffect(() => {
    if (!isMasterOwner) return;
    let active = true;
    fetchDeletedTenantsFromFirebase()
      .then((deletedMap) => {
        if (!active || !deletedMap) return;
        const nextSet = new Set(getDeletedTenantIds());
        Object.keys(deletedMap).forEach((id) => {
          if (deletedMap[id]) nextSet.add(id);
        });
        setRemoteDeletedIds(nextSet);
      })
      .catch(() => {});

    const unsubscribe = subscribeToFirebaseTenants(
      (remoteList) => {
        if (!active) return;
        setLiveFirebaseTenants(remoteList);
      },
      () => {}
    );

    return () => {
      active = false;
      unsubscribe();
    };
  }, [isMasterOwner]);

  // Close notification popover on outside click
  useEffect(() => {
    if (!isNotifOpen) return;
    const handleOutsideClick = (e: MouseEvent) => {
      if (notifPopoverRef.current && !notifPopoverRef.current.contains(e.target as Node)) {
        setIsNotifOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutsideClick);
    return () => document.removeEventListener('mousedown', handleOutsideClick);
  }, [isNotifOpen]);

  const resolvedTenants = useMemo(() => {
    const map = new Map<string, Tenant>();
    const localDeleted = getDeletedTenantIds();
    const isDeleted = (id: string) =>
      id !== 'tenant-apex-main' && (localDeleted.has(id) || remoteDeletedIds.has(id));

    tenants.forEach((t) => {
      if (t && t.id && !isDeleted(t.id)) map.set(t.id, t);
    });
    (liveFirebaseTenants || []).forEach((t) => {
      if (t && t.id && !isDeleted(t.id)) map.set(t.id, t);
    });
    return Array.from(map.values());
  }, [tenants, liveFirebaseTenants, remoteDeletedIds]);

  const seenSet = useMemo(() => new Set(seenTenantIds), [seenTenantIds]);

  const newRegisteredTenants = useMemo(() => {
    return resolvedTenants
      .filter((t) => t.id !== 'tenant-apex-main' && !seenSet.has(t.id))
      .sort((a, b) => new Date(b.createdAt || 0).getTime() - new Date(a.createdAt || 0).getTime());
  }, [resolvedTenants, seenSet]);

  const recentClientTenants = useMemo(() => {
    return resolvedTenants
      .filter((t) => t.id !== 'tenant-apex-main')
      .sort((a, b) => new Date(b.createdAt || 0).getTime() - new Date(a.createdAt || 0).getTime())
      .slice(0, 5);
  }, [resolvedTenants]);

  const markAllTenantsSeen = () => {
    const allIds = Array.from(new Set([...seenTenantIds, ...resolvedTenants.map((t) => t.id)]));
    setSeenTenantIds(allIds);
    try {
      localStorage.setItem(SEEN_TENANTS_STORAGE_KEY, JSON.stringify(allIds));
    } catch {}
  };

  const handleEnterSaasMasterPanel = () => {
    markAllTenantsSeen();
    setIsNotifOpen(false);
    onSelectSaasOwner();
  };

  const actingPersonName =
    stripSuperAdminSuffix(superAdminOperatorName) ||
    (!isGenericSuperAdminName(authUser?.fullName) ? stripSuperAdminSuffix(authUser?.fullName) : '') ||
    'Sasith Dissanayake';

  const handleOpenMyStock = () => {
    // 100% Guaranteed switch: resets URL parameters, wipes preview/viewAs, locks state to Apex Developer
    switchToMasterStock();
    onSelectStockManager();
  };

  const handleManualReset = () => {
    switchToMasterStock();
    setResetToast('Guaranteed sync: Environment locked strictly to Apex Developer Stock (tenant-apex-main).');
    setTimeout(() => setResetToast(null), 3500);
  };

  return (
    <div className="min-h-screen liquid-glass-canvas flex flex-col items-center justify-center text-slate-900 p-4 sm:p-6 lg:p-8 relative overflow-hidden selection:bg-emerald-500 selection:text-white">
      {/* Ambient Liquid Glass Light Orbs */}
      <div className="pointer-events-none absolute inset-0 overflow-hidden z-0">
        <div className="absolute -top-28 -left-24 w-[440px] h-[440px] rounded-full bg-gradient-to-br from-emerald-300/35 via-teal-200/25 to-transparent blur-3xl" />
        <div className="absolute top-1/4 -right-28 w-[460px] h-[460px] rounded-full bg-gradient-to-bl from-sky-300/35 via-indigo-200/25 to-transparent blur-3xl" />
        <div className="absolute -bottom-32 left-1/4 w-[500px] h-[360px] rounded-full bg-gradient-to-tr from-teal-200/30 via-emerald-100/25 to-transparent blur-3xl" />
      </div>

      <div className="max-w-5xl w-full mx-auto space-y-6 relative z-10">
        {/* Top Header & Developer Identity Badge */}
        <div className="text-center space-y-3">
          <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-white/80 border border-white/95 text-emerald-800 text-xs font-extrabold tracking-wide shadow-[0_6px_18px_-6px_rgba(16,185,129,0.2),inset_0_1px_0_rgba(255,255,255,1)]">
            <ShieldCheck className="w-4 h-4 text-emerald-600" />
            <span>Master Super Admin Portal</span>
            <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
          </div>

          <h1 className="text-2xl sm:text-4xl font-black tracking-tight text-slate-900">
            Developer Admin Portal Gateway
          </h1>
          <p className="text-xs sm:text-sm text-slate-600 max-w-2xl mx-auto leading-relaxed font-medium">
            Welcome back, <strong className="text-slate-900 font-extrabold">{actingPersonName}</strong>{' '}
            <span className="text-emerald-700 font-bold">(as Super Admin)</span>. Select your destination below. Your master account provides direct access to your personal stock as well as full SaaS administration.
          </p>
        </div>

        {/* Sync Toast Feedback */}
        {resetToast && (
          <div className="p-3.5 bg-emerald-50/95 border border-emerald-300 rounded-2xl text-emerald-900 text-xs font-bold flex items-center justify-center gap-2 shadow-lg animate-in fade-in">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            <span>{resetToast}</span>
          </div>
        )}

        {/* Selection Cards Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pt-2">
          {/* Card 1: Dedicated Master Stock (Apex Developer Only) */}
          <div className="relative bg-gradient-to-br from-white/90 via-white/80 to-emerald-50/75 backdrop-blur-xl border border-white/95 hover:border-emerald-300 rounded-[28px] p-6 sm:p-8 flex flex-col justify-between shadow-[0_24px_60px_-15px_rgba(16,185,129,0.16),0_10px_28px_-10px_rgba(15,23,42,0.07),inset_0_1px_1px_rgba(255,255,255,1)] transition-all group">
            {/* Top pill badge */}
            <div className="absolute -top-3.5 left-7 bg-gradient-to-r from-emerald-500 via-teal-500 to-emerald-600 text-white text-[10px] font-black uppercase tracking-wider px-3.5 py-1 rounded-full shadow-md flex items-center gap-1.5 border border-emerald-400/50">
              <Zap className="w-3.5 h-3.5 fill-white" />
              <span>Strictly My ApexStox Workspace Only</span>
            </div>

            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-emerald-500 to-teal-600 text-white flex items-center justify-center font-bold shadow-[0_10px_22px_-6px_rgba(16,185,129,0.45),inset_0_1px_1px_rgba(255,255,255,0.4)] group-hover:scale-105 transition-transform">
                  <Boxes className="w-7 h-7" />
                </div>
                <span className="text-[11px] font-extrabold text-emerald-800 bg-emerald-100/80 px-3 py-1 rounded-full border border-emerald-200/90">
                  Master Workspace
                </span>
              </div>

              <div>
                <h2 className="text-xl font-black text-slate-900 group-hover:text-emerald-700 transition-colors flex items-center gap-2">
                  <span>📦 My Apex Developer Stock</span>
                </h2>
                <p className="text-xs text-slate-600 mt-2 leading-relaxed font-medium">
                  Direct, private access to your own inventory system. Opens the Central Warehouse, POs, dispatch notes, items catalog, and project stock for <strong>Apex Developer</strong>.
                </p>
              </div>

              {/* Isolation & Feature Guarantees */}
              <div className="bg-white/75 border border-white/95 rounded-2xl p-3.5 space-y-2 text-[11px] shadow-[inset_0_1px_2px_rgba(15,23,42,0.03)]">
                <div className="flex items-center gap-2 text-emerald-700 font-bold">
                  <CheckCircle2 className="w-3.5 h-3.5 shrink-0 text-emerald-600" />
                  <span>Company: Apex Developer (100% Isolated)</span>
                </div>
                <div className="flex items-center gap-2 text-slate-700 font-medium">
                  <Warehouse className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                  <span>Primary Warehouse: Main Central Warehouse</span>
                </div>
                <div className="flex items-center gap-2 text-slate-500 font-medium">
                  <Lock className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                  <span>Guaranteed: Client companies never mix here</span>
                </div>
              </div>
            </div>

            {/* Direct Action Button */}
            <div className="mt-6 pt-4 border-t border-slate-200/70">
              <button
                type="button"
                onClick={handleOpenMyStock}
                className="w-full py-3.5 px-4 bg-gradient-to-r from-emerald-500 via-teal-500 to-emerald-600 hover:from-emerald-400 hover:to-teal-500 text-white font-black rounded-2xl text-sm transition-all flex items-center justify-center gap-2 shadow-[0_12px_28px_-6px_rgba(16,185,129,0.45),inset_0_1px_1px_rgba(255,255,255,0.4)] active:scale-98 cursor-pointer border border-emerald-400/40"
              >
                <Zap className="w-4 h-4 fill-white shrink-0" />
                <span>Go to My ApexStox Manager</span>
                <ArrowRight className="w-4 h-4 shrink-0" />
              </button>
            </div>
          </div>

          {/* Card 2: SaaS Multi-Tenant Platform Master Owner Control */}
          <div className="relative bg-gradient-to-br from-white/90 via-white/80 to-sky-50/75 backdrop-blur-xl border border-white/95 hover:border-sky-300 rounded-[28px] p-6 sm:p-7 flex flex-col justify-between shadow-[0_24px_60px_-15px_rgba(14,165,233,0.14),0_10px_28px_-10px_rgba(15,23,42,0.07),inset_0_1px_1px_rgba(255,255,255,1)] transition-all group">
            {/* Top-left platform badge */}
            <div className="absolute -top-3.5 left-7 bg-white/95 border border-sky-200 text-sky-800 text-[10px] font-black uppercase tracking-wider px-3.5 py-1 rounded-full shadow-sm flex items-center gap-1.5 z-20">
              <Crown className="w-3.5 h-3.5 text-sky-600 shrink-0" />
              <span>Multi-Tenant Platform Control</span>
            </div>

            <div className="space-y-4">
              {/* Header row: Crown + Super Admin Badge on Left, Compact 3D-Bell Frosted Glass Notification Widget on Right */}
              <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3 pt-2">
                <div className="flex sm:flex-col items-center sm:items-start gap-2.5 shrink-0 pt-1">
                  <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-sky-500 to-indigo-600 text-white flex items-center justify-center font-bold shadow-[0_10px_22px_-6px_rgba(14,165,233,0.4),inset_0_1px_1px_rgba(255,255,255,0.4)] group-hover:scale-105 transition-transform">
                    <Crown className="w-6 h-6" />
                  </div>
                  <span className="text-[10.5px] font-extrabold text-sky-800 bg-sky-100/80 px-2.5 py-1 rounded-full border border-sky-200/90 whitespace-nowrap">
                    {superAdminDisplayLabel}
                  </span>
                </div>

                {/* Compact Featured 3D-Bell Dark Frosted Glass Notification Widget */}
                <div className="relative mt-2 sm:mt-0 w-full sm:w-[214px] shrink-0 z-10" ref={notifPopoverRef}>
                  {/* Pop-out 3D Golden Bell + Red Alert Sphere */}
                  <button
                    type="button"
                    onClick={() => setIsNotifOpen((prev) => !prev)}
                    className="w-full text-left relative cursor-pointer group/bell focus:outline-none"
                    title="Click to inspect Registered Tenants & new registration alerts"
                  >
                    <div
                      className={`absolute -top-3.5 -left-2.5 sm:-left-3 z-20 pointer-events-none transition-transform duration-300 group-hover/bell:scale-105 group-hover/bell:-rotate-6 ${
                        newRegisteredTenants.length > 0 ? 'animate-bounce' : ''
                      }`}
                      style={{ animationDuration: '2.6s' }}
                    >
                      <svg
                        viewBox="0 0 110 110"
                        className="w-[54px] h-[54px] sm:w-[58px] sm:h-[58px] drop-shadow-[0_10px_14px_rgba(15,23,42,0.4)]"
                        aria-hidden="true"
                      >
                        <defs>
                          <radialGradient id="bellGoldGrad" cx="35%" cy="28%" r="72%">
                            <stop offset="0%" stopColor="#FEF08A" />
                            <stop offset="40%" stopColor="#FACC15" />
                            <stop offset="82%" stopColor="#F59E0B" />
                            <stop offset="100%" stopColor="#D97706" />
                          </radialGradient>
                          <linearGradient id="bellRimGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                            <stop offset="0%" stopColor="#FDE047" />
                            <stop offset="55%" stopColor="#F59E0B" />
                            <stop offset="100%" stopColor="#B45309" />
                          </linearGradient>
                          <radialGradient id="bellClapperGrad" cx="35%" cy="30%" r="70%">
                            <stop offset="0%" stopColor="#FDBA74" />
                            <stop offset="55%" stopColor="#EA580C" />
                            <stop offset="100%" stopColor="#9A3412" />
                          </radialGradient>
                          <radialGradient id="bellRedBadgeGrad" cx="32%" cy="28%" r="72%">
                            <stop offset="0%" stopColor="#FCA5A5" />
                            <stop offset="35%" stopColor="#EF4444" />
                            <stop offset="85%" stopColor="#DC2626" />
                            <stop offset="100%" stopColor="#991B1B" />
                          </radialGradient>
                        </defs>

                        {/* Top handle ring */}
                        <circle
                          cx="46"
                          cy="17"
                          r="7.5"
                          fill="none"
                          stroke="url(#bellRimGrad)"
                          strokeWidth="5"
                        />

                        {/* Clapper sphere underneath */}
                        <ellipse cx="46" cy="84" rx="11" ry="9.5" fill="url(#bellClapperGrad)" />

                        {/* 3D Bell Dome */}
                        <path
                          d="M46 20 C28 20 19 33 18 52 C17.2 63 13 69 9.5 74 C7.5 77 9.5 81 14 81 L78 81 C82.5 81 84.5 77 82.5 74 C79 69 74.8 63 74 52 C73 33 64 20 46 20 Z"
                          fill="url(#bellGoldGrad)"
                        />

                        {/* Bottom glossy lip highlight */}
                        <rect x="10" y="73.5" width="72" height="7.5" rx="3.75" fill="url(#bellRimGrad)" />

                        {/* Glossy specular highlight on upper-left dome */}
                        <path
                          d="M27 49 C27 36 33 27 41 25"
                          fill="none"
                          stroke="#FEF9C3"
                          strokeWidth="4.5"
                          strokeLinecap="round"
                          opacity="0.85"
                        />
                        <circle cx="26" cy="57" r="2.3" fill="#FEF9C3" opacity="0.85" />

                        {/* 3D Red Exclamation Badge */}
                        <g transform="translate(65, 22)">
                          <circle cx="15" cy="15" r="15" fill="url(#bellRedBadgeGrad)" />
                          <circle
                            cx="15"
                            cy="15"
                            r="13.5"
                            fill="none"
                            stroke="#FFFFFF"
                            strokeOpacity="0.35"
                            strokeWidth="1.2"
                          />
                          <ellipse cx="10.5" cy="8.5" rx="4.5" ry="2.2" transform="rotate(-30 10.5 8.5)" fill="#FFFFFF" opacity="0.5" />
                          {newRegisteredTenants.length > 0 ? (
                            <text
                              x="15"
                              y="20.5"
                              textAnchor="middle"
                              fill="#FFFFFF"
                              fontSize="17"
                              fontWeight="900"
                              fontFamily="system-ui, -apple-system, sans-serif"
                            >
                              !
                            </text>
                          ) : (
                            <path
                              d="M9.5 15.5 L13.5 19.5 L21 11.5"
                              fill="none"
                              stroke="#FFFFFF"
                              strokeWidth="3"
                              strokeLinecap="round"
                              strokeLinejoin="round"
                            />
                          )}
                        </g>
                      </svg>
                    </div>

                    {/* Dark Frosted Glass Container */}
                    <div
                      className={`relative rounded-[18px] bg-gradient-to-br from-[#0F172A]/95 via-[#18223A]/95 to-[#090E1A]/95 backdrop-blur-xl border px-2.5 pt-2.5 pb-2.5 shadow-[0_14px_30px_-8px_rgba(15,23,42,0.45),inset_0_1px_1px_rgba(255,255,255,0.22)] transition-all overflow-hidden ${
                        newRegisteredTenants.length > 0
                          ? 'border-amber-300/70 ring-2 ring-amber-400/35'
                          : 'border-slate-700/80 group-hover/bell:border-sky-400/70'
                      }`}
                    >
                      {/* Subtle Iridescent Glow */}
                      <div className="pointer-events-none absolute -bottom-8 -right-8 w-24 h-24 rounded-full bg-violet-500/25 blur-2xl" />
                      <div className="pointer-events-none absolute -top-6 right-6 w-16 h-16 rounded-full bg-lime-400/15 blur-xl" />

                      {/* Top-right Neon Lime Header (clearing the overhanging bell on the left) */}
                      <div className="pl-10 text-right">
                        <div className="flex items-center justify-end gap-1.5 text-[8.5px] font-black uppercase tracking-wider text-[#E2FF32]">
                          <span>{newRegisteredTenants.length > 0 ? 'Alert' : 'Live'}</span>
                          <span className="h-[1.5px] w-5 bg-[#E2FF32]/80 rounded-full" />
                        </div>
                        <div className="text-[13px] font-black leading-[1.05] tracking-tight text-[#E2FF32] uppercase mt-0.5 drop-shadow-[0_2px_10px_rgba(226,255,50,0.25)]">
                          {newRegisteredTenants.length > 0 ? (
                            <>
                              +{newRegisteredTenants.length} NEW
                              <br />
                              TENANT{newRegisteredTenants.length > 1 ? 'S' : ''}!
                            </>
                          ) : (
                            <>
                              TENANT
                              <br />
                              STATUS
                            </>
                          )}
                        </div>
                      </div>

                      {/* Inner Frosted Sub-panel with Purple Pill Capsules */}
                      <div className="mt-2 rounded-xl bg-white/[0.08] border border-white/15 p-1.5 space-y-1">
                        <div className="text-[9px] font-extrabold text-[#E2FF32] text-center tracking-wide">
                          Tenant Registry Summary
                        </div>

                        {/* Pill 1: Total Registered Tenants */}
                        <div className="w-full rounded-full bg-gradient-to-r from-[#5B21B6] via-[#6D28D9] to-[#4F46E5] px-2 py-1 text-white text-[10px] font-extrabold flex items-center justify-center gap-1 shadow-sm border border-violet-400/35 tabular-nums">
                          <Building2 className="w-3 h-3 text-violet-100 shrink-0" />
                          <span className="whitespace-nowrap">
                            Registered | <strong className="text-[#FEF08A]">{resolvedTenants.length}</strong> Tenants
                          </span>
                        </div>

                        {/* Pill 2: New Signups / Tap to View */}
                        <div
                          className={`w-full rounded-full px-2 py-1 text-white text-[9.5px] font-extrabold flex items-center justify-center gap-1 shadow-sm border tabular-nums ${
                            newRegisteredTenants.length > 0
                              ? 'bg-gradient-to-r from-rose-600 via-pink-600 to-violet-600 border-rose-300/50'
                              : 'bg-gradient-to-r from-[#4338CA] to-[#6D28D9] border-indigo-400/30'
                          }`}
                        >
                          {newRegisteredTenants.length > 0 ? (
                            <>
                              <span className="relative flex h-1.5 w-1.5 shrink-0">
                                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-[#FEF08A] opacity-85" />
                                <span className="relative inline-flex rounded-full h-1.5 w-1.5 bg-[#FEF08A]" />
                              </span>
                              <span className="truncate">
                                +{newRegisteredTenants.length} New Signup · View
                              </span>
                            </>
                          ) : (
                            <>
                              <Bell className="w-2.5 h-2.5 text-indigo-100 shrink-0" />
                              <span className="truncate">All Caught Up · History</span>
                            </>
                          )}
                        </div>
                      </div>
                    </div>
                  </button>

                  {isNotifOpen && (
                    <div className="absolute right-0 mt-2 w-80 sm:w-96 bg-white rounded-2xl border border-slate-200 shadow-2xl overflow-hidden z-50 text-left animate-in fade-in zoom-in-95 duration-150">
                      <div className="px-4 py-3 bg-gradient-to-r from-[#091533] via-[#102554] to-[#091533] text-white flex items-center justify-between gap-2">
                        <div>
                          <div className="text-xs font-black flex items-center gap-1.5">
                            <Building2 className="w-3.5 h-3.5 text-sky-300" />
                            <span>Registered Tenants ({resolvedTenants.length})</span>
                          </div>
                          <div className="text-[10px] text-slate-300">
                            {newRegisteredTenants.length > 0
                              ? `${newRegisteredTenants.length} new company signup(s) awaiting review`
                              : 'All recent registrations reviewed'}
                          </div>
                        </div>
                        <div className="flex items-center gap-1.5">
                          {newRegisteredTenants.length > 0 && (
                            <button
                              type="button"
                              onClick={markAllTenantsSeen}
                              className="px-2 py-1 rounded-lg bg-emerald-500/20 hover:bg-emerald-500/35 text-emerald-200 border border-emerald-400/30 text-[10px] font-bold flex items-center gap-1 cursor-pointer"
                              title="Mark all notifications as read"
                            >
                              <Check className="w-3 h-3" />
                              <span>Mark Read</span>
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => setIsNotifOpen(false)}
                            className="p-1 rounded-lg text-slate-300 hover:text-white hover:bg-white/10 cursor-pointer"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>

                      <div className="max-h-72 overflow-y-auto divide-y divide-slate-100">
                        {newRegisteredTenants.length > 0 ? (
                          newRegisteredTenants.map((t) => (
                            <div key={t.id} className="px-4 py-2.5 bg-amber-50/70 hover:bg-amber-50 transition">
                              <div className="flex items-center justify-between gap-2">
                                <span className="font-extrabold text-xs text-slate-900 truncate">
                                  {t.companyName}
                                </span>
                                <span className="px-1.5 py-0.5 rounded-full bg-rose-100 text-rose-700 border border-rose-200 text-[9px] font-black uppercase flex items-center gap-1 shrink-0">
                                  <Sparkles className="w-2.5 h-2.5" />
                                  <span>New</span>
                                </span>
                              </div>
                              <div className="text-[11px] text-slate-600 truncate mt-0.5">
                                {t.contactEmail} {t.country ? `· ${t.country}` : ''}
                              </div>
                              <div className="text-[10px] text-slate-400 font-mono mt-0.5">
                                Registered: {formatDateTime(t.createdAt)}
                              </div>
                            </div>
                          ))
                        ) : recentClientTenants.length > 0 ? (
                          recentClientTenants.map((t) => (
                            <div key={t.id} className="px-4 py-2.5 hover:bg-slate-50 transition">
                              <div className="flex items-center justify-between gap-2">
                                <span className="font-bold text-xs text-slate-900 truncate">
                                  {t.companyName}
                                </span>
                                <span className="text-[10px] font-mono text-slate-400 shrink-0">
                                  {t.country || 'Client'}
                                </span>
                              </div>
                              <div className="text-[11px] text-slate-500 truncate mt-0.5">
                                {t.contactEmail}
                              </div>
                              <div className="text-[10px] text-slate-400 font-mono mt-0.5">
                                Joined: {formatDateTime(t.createdAt)}
                              </div>
                            </div>
                          ))
                        ) : (
                          <div className="px-4 py-6 text-center text-xs text-slate-400">
                            No client tenants registered yet.
                          </div>
                        )}
                      </div>

                      <div className="p-2.5 bg-slate-50 border-t border-slate-200">
                        <button
                          type="button"
                          onClick={handleEnterSaasMasterPanel}
                          className="w-full py-2 px-3 bg-slate-900 hover:bg-slate-800 text-white rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer transition"
                        >
                          <span>Open SaaS Master Control ({resolvedTenants.length})</span>
                          <ChevronRight className="w-3.5 h-3.5 text-sky-300" />
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              </div>

              <div>
                <h2 className="text-xl font-black text-slate-900 group-hover:text-sky-700 transition-colors flex items-center gap-2">
                  <span>👑 SaaS Master Owner Panel</span>
                </h2>
                <p className="text-xs text-slate-600 mt-2 leading-relaxed font-medium">
                  Platform management dashboard to view all registered client companies, extend {pricingMetrics.trialDays}-day trials, activate ${pricingMetrics.monthlyPriceFormatted}/mo or ${pricingMetrics.annualPriceClean}/yr subscriptions, inspect workspaces, and monitor revenue.
                </p>
              </div>

              {/* Platform Modules list */}
              <div className="bg-white/75 border border-white/95 rounded-2xl p-3.5 space-y-2 text-[11px] shadow-[inset_0_1px_2px_rgba(15,23,42,0.03)]">
                <div className="flex items-center gap-2 text-sky-700 font-bold">
                  <Building2 className="w-3.5 h-3.5 shrink-0 text-sky-600" />
                  <span>Client Registry &amp; Workspace Management</span>
                </div>
                <div className="flex items-center gap-2 text-slate-700 font-medium">
                  <Award className="w-3.5 h-3.5 text-amber-500 shrink-0" />
                  <span>Monthly (${pricingMetrics.monthlyPriceFormatted}) &amp; Annual (${pricingMetrics.annualPriceClean}) Plans</span>
                </div>
                <div className="flex items-center gap-2 text-slate-500 font-medium">
                  <Layers className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                  <span>Isolated Inspection (No state mutation)</span>
                </div>
              </div>
            </div>

            {/* SaaS Control Action Button */}
            <div className="mt-6 pt-4 border-t border-slate-200/70">
              <button
                type="button"
                onClick={handleEnterSaasMasterPanel}
                className="w-full py-3.5 px-4 bg-white/90 hover:bg-white text-slate-900 font-extrabold rounded-2xl text-sm transition-all flex items-center justify-center gap-2 border border-slate-200/90 hover:border-sky-300 active:scale-98 cursor-pointer shadow-sm"
              >
                <span>Open SaaS Master Control</span>
                <ChevronRight className="w-4 h-4 text-sky-600" />
              </button>
            </div>
          </div>
        </div>

        {/* Footer Utility Bar */}
        <div className="pt-3 flex flex-wrap items-center justify-between gap-3 text-xs text-slate-600 border-t border-white/70 px-2">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleManualReset}
              className="px-3.5 py-2 bg-white/80 hover:bg-white text-slate-700 hover:text-emerald-700 rounded-xl font-bold transition inline-flex items-center gap-1.5 cursor-pointer border border-white/95 shadow-xs"
              title="Force environment reset and lock strictly to Apex Developer"
            >
              <RotateCcw className="w-3.5 h-3.5 text-emerald-600" />
              <span>Force Reset to Apex Developer</span>
            </button>
          </div>

          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={logout}
              className="px-4 py-2 bg-white/80 hover:bg-rose-50 text-slate-700 hover:text-rose-700 rounded-xl font-bold transition inline-flex items-center gap-1.5 cursor-pointer border border-white/95 shadow-xs"
            >
              <LogOut className="w-3.5 h-3.5 text-rose-500" />
              <span>Sign Out / Log Out</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
