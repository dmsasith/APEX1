import React, { useState, useEffect, useMemo, useCallback } from 'react';
import {
  LayoutDashboard,
  FileSpreadsheet,
  Boxes,
  Database,
  UserPlus,
  ArrowRightLeft,
  Send,
  RotateCcw,
  Users2,
  Building2,
  FileText,
  Trash2,
  FolderKanban,
  Layers,
  ArrowUpLeft,
  Award,
  LogOut,
  ShoppingCart,
  Truck,
  Compass,
  IdCard,
  Gift,
  GitBranch,
  Menu,
  ChevronDown,
  ChevronsUpDown,
  ShieldCheck,
  Wrench,
  ClipboardCheck,
  PanelLeftClose,
  PanelLeftOpen,
  LucideIcon,
} from 'lucide-react';
import { useStock } from '../context/StockContext';
import { getThemeConfig } from '../utils/themeUtils';
import { isSuperAdmin, isCentralOrAllSiteAdmin, isReadOnlyViewer } from '../types';

interface SidebarProps {
  currentTab: string;
  onSelectTab: (tab: string) => void;
}

interface NavItemConfig {
  id: string;
  label: string;
  icon: LucideIcon;
  badge?: string;
  badgeColor?: string;
}

interface NavBandConfig {
  id: string;
  title: string;
  subtitle: string;
  icon: LucideIcon;
  bandBg: string;
  badge?: string;
  badgeColor?: string;
  items: NavItemConfig[];
}

export const Sidebar: React.FC<SidebarProps> = React.memo(({ currentTab, onSelectTab }) => {
  const {
    pendingRequestsCount,
    totalLowStockAlertsCount,
    recycleBinCount,
    activeServiceRepairs,
    clientFreeIssues,
    activeIndustryProfile,
    currentUser,
    logout,
    config,
  } = useStock();
  const showClientFocNav = useMemo(
    () => activeIndustryProfile.featureFlags.enableClientFoc || clientFreeIssues.some((e) => !e.isDeleted),
    [activeIndustryProfile.featureFlags.enableClientFoc, clientFreeIssues]
  );
  const activeRepairsCount = useMemo(
    () => activeServiceRepairs.filter((r) => r.status !== 'Completed / Returned').length,
    [activeServiceRepairs]
  );
  const totalRepairsCount = activeServiceRepairs.length;
  const theme = getThemeConfig(config.glassTone);
  const isViewer = isReadOnlyViewer(currentUser?.role);
  const isCentralAdmin = !isViewer && (isSuperAdmin(currentUser?.role) || currentUser?.username === 'admin');
  const canAccessProcurement = !isViewer && (isCentralOrAllSiteAdmin(currentUser?.role) || currentUser?.username === 'admin');

  // 5 Color-Graded Frosted Glass Bands synced to active Glass Tone theme
  const navBands: NavBandConfig[] = useMemo(
    () => [
      {
        id: 'command',
        title: 'Overview & Setup',
        subtitle: 'Dashboard, Master Setup & Projects',
        icon: Compass,
        bandBg: theme.waterfallBands[0],
        badge: totalLowStockAlertsCount > 0 ? `${totalLowStockAlertsCount}` : undefined,
        badgeColor: 'bg-rose-500 text-white',
        items: [
          {
            id: 'dashboard',
            label: 'Dashboard Overview',
            icon: LayoutDashboard,
            badge: totalLowStockAlertsCount > 0 ? `${totalLowStockAlertsCount}` : undefined,
            badgeColor: 'bg-rose-500 text-white',
          },
          {
            id: 'registrations',
            label: 'Master Registrations',
            icon: Database,
          },
          {
            id: 'projects',
            label: isCentralAdmin ? 'Project & New Section Registry' : 'Project Registry',
            icon: FolderKanban,
          },
        ],
      },
      {
        id: 'procurement',
        title: 'Procurement & Stock',
        subtitle: showClientFocNav
          ? 'Central Store, Client FOC, POs & Catalog'
          : 'Central Store, Supplier POs & Catalog',
        icon: Boxes,
        bandBg: theme.waterfallBands[1],
        items: [
          {
            id: 'main-stock',
            label: 'Main Central Stock',
            icon: Boxes,
          },
          ...(showClientFocNav
            ? [
                {
                  id: 'client-free-stock',
                  label: 'Client Free Stock (FOC)',
                  icon: Gift,
                },
                {
                  id: 'client-foc-balance',
                  label: 'Client FOC Balance',
                  icon: ClipboardCheck,
                },
              ]
            : []),
          ...(canAccessProcurement
            ? [
                {
                  id: 'procurement',
                  label: 'Supplier Orders (PO)',
                  icon: ShoppingCart,
                },
              ]
            : []),
          {
            id: 'items',
            label: 'Item Catalog',
            icon: FileSpreadsheet,
          },
        ],
      },
      {
        id: 'operations',
        title: 'Site & Field Ops',
        subtitle: 'Requisitions, Sites, Sub-Sites & Teams',
        icon: Building2,
        bandBg: theme.waterfallBands[2],
        badge: pendingRequestsCount > 0 ? `${pendingRequestsCount}` : undefined,
        badgeColor: 'bg-amber-400 text-slate-950',
        items: [
          {
            id: 'requests',
            label: 'Stock Requisitions',
            icon: ArrowRightLeft,
            badge: pendingRequestsCount > 0 ? `${pendingRequestsCount}` : undefined,
            badgeColor: 'bg-amber-400 text-slate-950',
          },
          {
            id: 'site-stock',
            label: 'Site Branch Stock',
            icon: Building2,
          },
          {
            id: 'service-repairs',
            label: 'Service & Repair Tracker',
            icon: Wrench,
            badge:
              activeRepairsCount > 0
                ? `${activeRepairsCount}`
                : totalRepairsCount > 0
                ? `${totalRepairsCount}`
                : undefined,
            badgeColor:
              activeRepairsCount > 0
                ? 'bg-amber-400 text-slate-950'
                : 'bg-emerald-400/90 text-slate-950',
          },
          {
            id: 'issue-sub-sites',
            label: 'Issue to Sub-Sites',
            icon: GitBranch,
          },
          {
            id: 'dispatch',
            label: 'Issue to Teams',
            icon: Send,
          },
          {
            id: 'branch-directory',
            label: 'Branch Staff & Teams',
            icon: IdCard,
          },
          {
            id: 'team-stock',
            label: 'Team In-Hand Stock',
            icon: Users2,
          },
        ],
      },
      {
        id: 'projects-returns',
        title: 'Projects & Returns',
        subtitle: 'Daily Progress, Team & Branch Returns',
        icon: Layers,
        bandBg: theme.waterfallBands[3],
        items: [
          {
            id: 'project-usage',
            label: 'Material Usage / Daily Progress Entry',
            icon: Layers,
          },
          {
            id: 'returns',
            label: 'Team Returns',
            icon: RotateCcw,
          },
          {
            id: 'branch-returns',
            label: 'Branch Returns',
            icon: ArrowUpLeft,
          },
        ],
      },
      {
        id: 'governance',
        title: 'System & Audit',
        subtitle: 'Machinery, Users, Audit, Formats & Bin',
        icon: ShieldCheck,
        bandBg: theme.waterfallBands[4],
        badge: recycleBinCount > 0 ? `${recycleBinCount}` : undefined,
        badgeColor: 'bg-white/20 text-white',
        items: [
          {
            id: 'machinery',
            label: 'Plant & Equipment',
            icon: Truck,
          },
          ...(isCentralAdmin
            ? [
                {
                  id: 'manage-users',
                  label: 'User Management',
                  icon: UserPlus,
                },
              ]
            : []),
          ...(canAccessProcurement
            ? [
                {
                  id: 'audit',
                  label: 'Audit Trail',
                  icon: FileText,
                },
              ]
            : []),
          {
            id: 'templates',
            label: 'Document Templates',
            icon: Award,
          },
          ...(isCentralAdmin
            ? [
                {
                  id: 'recycle-bin',
                  label: 'Recycle Bin',
                  icon: Trash2,
                  badge: recycleBinCount > 0 ? `${recycleBinCount}` : undefined,
                  badgeColor: 'bg-white/20 text-white',
                },
              ]
            : []),
        ],
      },
    ],
    [
      canAccessProcurement,
      isCentralAdmin,
      showClientFocNav,
      pendingRequestsCount,
      recycleBinCount,
      totalLowStockAlertsCount,
      activeRepairsCount,
      totalRepairsCount,
      theme,
    ]
  );

  const activeBandId = useMemo(() => {
    const found = navBands.find((band) => band.items.some((item) => item.id === currentTab));
    return found?.id || 'command';
  }, [navBands, currentTab]);

  const totalModulesCount = useMemo(
    () => navBands.reduce((acc, band) => acc + band.items.length, 0),
    [navBands]
  );

  const activeModuleLabel = useMemo(() => {
    for (const band of navBands) {
      const match = band.items.find((item) => item.id === currentTab);
      if (match) return match.label;
    }
    return 'Dashboard Overview';
  }, [navBands, currentTab]);

  const [expandedBands, setExpandedBands] = useState<Record<string, boolean>>(() => ({
    [activeBandId]: true,
  }));

  // Ensure whichever band contains the active route stays automatically visible
  useEffect(() => {
    setExpandedBands((prev) => {
      if (prev[activeBandId]) return prev;
      return { ...prev, [activeBandId]: true };
    });
  }, [activeBandId]);

  const allExpanded = useMemo(
    () => navBands.every((band) => Boolean(expandedBands[band.id])),
    [navBands, expandedBands]
  );

  const handleToggleBand = useCallback((bandId: string) => {
    setExpandedBands((prev) => {
      const nextState = !prev[bandId];
      // Crisp accordion focus when expanding another band unless user expanded all
      const currentlyOpenCount = Object.values(prev).filter(Boolean).length;
      if (nextState && currentlyOpenCount <= 1) {
        return { [bandId]: true };
      }
      return { ...prev, [bandId]: nextState };
    });
  }, []);

  const [isNarrowDesktopWindow, setIsNarrowDesktopWindow] = useState<boolean>(() =>
    typeof window !== 'undefined' ? window.innerWidth < 1120 : false
  );
  const [manualCompactMode, setManualCompactMode] = useState<boolean | null>(null);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const handleDesktopWidthResize = () => {
      const narrow = window.innerWidth < 1120;
      setIsNarrowDesktopWindow(narrow);
    };
    window.addEventListener('resize', handleDesktopWidthResize, { passive: true });
    return () => window.removeEventListener('resize', handleDesktopWidthResize);
  }, []);

  // Compact icon-only desktop mode: user manual toggle takes priority, otherwise auto-compact on narrow split-screen desktop windows
  const isCompactMode = manualCompactMode !== null ? manualCompactMode : isNarrowDesktopWindow;

  const handleToggleCompactMode = useCallback(() => {
    setManualCompactMode((prev) => {
      const currentlyCompact = prev !== null ? prev : isNarrowDesktopWindow;
      return !currentlyCompact;
    });
  }, [isNarrowDesktopWindow]);

  const handleToggleAll = useCallback(() => {
    if (allExpanded) {
      setExpandedBands({ [activeBandId]: true });
    } else {
      const next: Record<string, boolean> = {};
      navBands.forEach((b) => {
        next[b.id] = true;
      });
      setExpandedBands(next);
    }
  }, [allExpanded, activeBandId, navBands]);

  if (isCompactMode) {
    return (
      <aside
        aria-label="Compact Desktop Navigation Sidebar"
        className="w-[74px] shrink-0 flex flex-col transition-all duration-200"
      >
        <div className={`glass-waterfall-shell rounded-[22px] overflow-hidden border ${theme.id === 'matt-black' ? 'border-[#26262a]' : theme.isDark ? 'border-[#2f3b5c]' : 'border-white/30'} flex-1 flex flex-col`}>
          {/* Compact Top Header with Expand Button */}
          <div className={`glass-waterfall-header ${theme.waterfallMenuTop} px-2 py-3 text-white shrink-0 flex flex-col items-center gap-2 transition-colors duration-200`}>
            <button
              type="button"
              onClick={handleToggleCompactMode}
              title="Expand Desktop Sidebar"
              aria-label="Expand Desktop Sidebar"
              className="relative z-10 w-10 h-10 rounded-xl bg-white/18 hover:bg-white/30 border border-white/35 text-white flex items-center justify-center transition-colors duration-100 cursor-pointer"
            >
              <PanelLeftOpen className="w-4.5 h-4.5 shrink-0" />
            </button>
            <span className="relative z-10 text-[9px] font-bold uppercase tracking-[0.16em] text-white/85">
              MENU
            </span>
          </div>

          {/* Stacked Color-Graded Icon Rail (Every Module 1-Click Accessible with Tooltips) */}
          <nav aria-label="Workspace Compact Navigation" className="flex-1 flex flex-col">
            {navBands.map((band) => (
              <div
                key={band.id}
                className={`glass-waterfall-band ${band.bandBg} px-2 py-2.5 text-white flex flex-col items-center gap-1.5`}
              >
                {band.items.map((item) => {
                  const ItemIcon = item.icon;
                  const isActive = currentTab === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => onSelectTab(item.id)}
                      title={`${band.title} — ${item.label}`}
                      aria-label={item.label}
                      className={`relative z-10 w-10 h-10 rounded-xl flex items-center justify-center transition-colors duration-100 cursor-pointer ${
                        isActive
                          ? theme.id === 'matt-black'
                            ? 'bg-[#27272a] text-amber-300 border border-amber-400/60'
                            : 'bg-amber-400/22 text-amber-200 border border-amber-300/70 shadow-[0_6px_14px_-6px_rgba(245,158,11,0.45),inset_0_1px_0_rgba(253,230,138,0.38)]'
                          : 'text-white/85 hover:text-white hover:bg-white/15 border border-transparent hover:border-white/20'
                      }`}
                    >
                      <ItemIcon className={`w-4.5 h-4.5 shrink-0 ${isActive ? 'stroke-[2.1] text-amber-300' : 'stroke-[1.7]'}`} />
                      {item.badge && (
                        <span
                          className={`absolute -top-1 -right-1 min-w-[16px] h-4 px-1 rounded-full text-[9px] font-bold flex items-center justify-center tabular-nums shadow-xs ${
                            isActive ? 'bg-amber-300 text-slate-950' : item.badgeColor
                          }`}
                        >
                          {item.badge}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            ))}
          </nav>

          {/* Compact Footer Sign Out */}
          <div className={`glass-waterfall-band ${theme.waterfallFooterBg} px-2 py-3 text-white shrink-0 flex flex-col items-center gap-2 transition-colors duration-200`}>
            <button
              type="button"
              onClick={logout}
              title={`Sign Out (${currentUser?.fullName || 'User'})`}
              aria-label="Sign Out"
              className="relative z-10 w-10 h-10 rounded-xl bg-white/10 hover:bg-rose-500/30 border border-white/20 hover:border-rose-400/50 text-white/95 flex items-center justify-center transition-colors duration-100 cursor-pointer"
            >
              <LogOut className="w-4 h-4 stroke-[1.8]" />
            </button>
          </div>
        </div>
      </aside>
    );
  }

  return (
    <aside className="w-68 xl:w-72 shrink-0 flex flex-col transition-all duration-200">
      <div className={`glass-waterfall-shell rounded-[24px] overflow-hidden border ${theme.id === 'matt-black' ? 'border-[#26262a]' : theme.isDark ? 'border-[#2f3b5c]' : 'border-white/30'} flex-1 flex flex-col`}>
        {/* Top Luminous Frosted Header Band (Synced to Active Glass Tone) */}
        <div className={`glass-waterfall-header ${theme.waterfallMenuTop} px-5 pt-4 pb-3.5 text-white shrink-0 transition-colors duration-200`}>
          <div className="relative z-10 flex items-center justify-between gap-2">
            <div className="flex items-center gap-3">
              <Menu className="w-5 h-5 stroke-[1.9] text-white/95 shrink-0" />
              <span className="text-[13px] font-semibold uppercase tracking-[0.18em] text-white">
                MENU
              </span>
            </div>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={handleToggleAll}
                title={allExpanded ? 'Compact Accordion Mode' : 'Expand All Navigation Groups'}
                className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-white/18 hover:bg-white/28 border border-white/30 text-[10px] font-semibold text-white transition-colors duration-100 cursor-pointer"
              >
                <ChevronsUpDown className="w-3 h-3 shrink-0" />
                <span>{allExpanded ? 'Compact' : 'All'}</span>
              </button>
              <button
                type="button"
                onClick={handleToggleCompactMode}
                title="Collapse to Compact Icon Sidebar"
                aria-label="Collapse to Compact Icon Sidebar"
                className="inline-flex items-center justify-center p-1.5 rounded-lg bg-white/18 hover:bg-white/28 border border-white/30 text-white transition-colors duration-100 cursor-pointer"
              >
                <PanelLeftClose className="w-3.5 h-3.5 shrink-0" />
              </button>
            </div>
          </div>

          <div className="relative z-10 mt-3.5 flex items-center justify-between gap-2 text-xs">
            <span className="font-semibold text-white/95 tabular-nums">
              {totalModulesCount} Modules
            </span>
            <span className="text-[11.5px] font-bold text-amber-300 drop-shadow-[0_1px_1px_rgba(0,0,0,0.35)] truncate max-w-[155px]">
              {activeModuleLabel}
            </span>
          </div>
        </div>

        {/* Stacked Color-Graded Frosted Glass Waterfall Navigation Bands */}
        <nav aria-label="Workspace Navigation" className="flex-1 flex flex-col">
          {navBands.map((band) => {
            const BandIcon = band.icon;
            const isExpanded = Boolean(expandedBands[band.id]);
            const hasActiveChild = band.id === activeBandId;

            return (
              <div
                key={band.id}
                className={`glass-waterfall-band ${band.bandBg} text-white flex flex-col`}
              >
                {/* Band Header Row — Thin Outline Icon + Clean Title + 1-Line Subtitle */}
                <button
                  type="button"
                  onClick={() => handleToggleBand(band.id)}
                  aria-expanded={isExpanded}
                  className="relative z-10 w-full px-5 py-3.5 text-left flex items-center justify-between gap-3 hover:bg-white/[0.06] transition-colors duration-100 cursor-pointer"
                >
                  <div className="flex items-center gap-3.5 min-w-0">
                    <BandIcon
                      className={`w-[22px] h-[22px] stroke-[1.6] shrink-0 ${
                        hasActiveChild ? 'text-amber-300' : 'text-white/95'
                      }`}
                    />
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span
                          className={`text-[14.5px] font-semibold leading-tight tracking-[-0.01em] truncate ${
                            hasActiveChild ? 'text-amber-200' : 'text-white'
                          }`}
                        >
                          {band.title}
                        </span>
                        {hasActiveChild && !isExpanded && (
                          <span className="w-1.5 h-1.5 rounded-full bg-amber-300 shadow-[0_0_8px_rgba(251,191,36,0.95)] shrink-0" />
                        )}
                      </div>
                      <p className="text-[11px] font-normal text-white/75 leading-snug mt-0.5 truncate">
                        {band.subtitle}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    {band.badge && (
                      <span
                        className={`px-1.5 py-0.5 rounded-full text-[10px] font-bold tabular-nums shadow-xs ${band.badgeColor}`}
                      >
                        {band.badge}
                      </span>
                    )}
                    <ChevronDown
                      className={`w-4 h-4 text-white/75 transition-transform duration-150 ${
                        isExpanded ? 'rotate-180' : ''
                      }`}
                    />
                  </div>
                </button>

                {/* Expanded Frosted Sub-Items */}
                {isExpanded && (
                  <div className="relative z-10 px-3 pb-3 pt-0.5 space-y-1">
                    {band.items.map((item) => {
                      const ItemIcon = item.icon;
                      const isActive = currentTab === item.id;

                      return (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => onSelectTab(item.id)}
                          className={`w-full text-left px-3 py-2 rounded-xl text-[12.5px] flex items-center justify-between gap-2 transition-colors duration-100 cursor-pointer ${
                            isActive
                              ? theme.id === 'matt-black'
                                ? 'bg-[#27272a] text-amber-300 font-bold border border-amber-400/60'
                                : 'bg-amber-400/20 text-amber-200 font-bold border border-amber-300/65 shadow-[0_6px_16px_-6px_rgba(245,158,11,0.45),inset_0_1px_0_rgba(253,230,138,0.35)]'
                              : 'text-white/85 hover:text-white hover:bg-white/12 border border-transparent hover:border-white/18 font-medium'
                          }`}
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <ItemIcon
                              className={`w-4 h-4 shrink-0 ${
                                isActive ? 'stroke-[2.1] text-amber-300' : 'stroke-[1.65] text-white/80'
                              }`}
                            />
                            <span
                              className={`leading-snug truncate ${
                                isActive ? 'text-amber-200 font-bold' : ''
                              }`}
                            >
                              {item.label}
                            </span>
                          </div>

                          {item.badge && (
                            <span
                              className={`px-1.5 py-0.5 rounded-full text-[10px] font-bold tabular-nums shrink-0 ${
                                isActive ? 'bg-amber-300 text-slate-950' : item.badgeColor
                              }`}
                            >
                              {item.badge}
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })}
        </nav>

        {/* Bottom Deep Smoked Glass Footer Band (Profile & Sign Out) */}
        <div className={`glass-waterfall-band ${theme.waterfallFooterBg} px-4 py-3.5 text-white shrink-0 transition-colors duration-200`}>
          <div className="relative z-10 flex items-center justify-between gap-2 mb-2.5">
            <div className="min-w-0">
              <div className="text-[12.5px] font-semibold text-white truncate">
                {currentUser?.fullName}
              </div>
              <div className="text-[10.5px] font-normal text-white/65 truncate">
                {currentUser?.role}
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={logout}
            className="relative z-10 w-full py-2 px-3 rounded-xl bg-white/10 hover:bg-rose-500/25 border border-white/20 hover:border-rose-400/45 text-xs font-semibold text-white/95 flex items-center justify-center gap-2 transition-colors duration-100 cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5 stroke-[1.75]" />
            <span>Sign Out</span>
          </button>
        </div>
      </div>
    </aside>
  );
});
