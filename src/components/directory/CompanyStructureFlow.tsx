import React, { useLayoutEffect, useRef, useState } from 'react';
import {
  Building2,
  ChevronDown,
  ChevronRight,
  ChevronUp,
  Eye,
  GitBranch,
  MapPin,
  UserCheck,
  Users2,
  Warehouse,
} from 'lucide-react';
import {
  Site,
  Team,
  User as AppUser,
  getChildSubSites,
  isSubSite,
  isUserAssignedToSite,
} from '../../types';
import { getThemeConfig } from '../../utils/themeUtils';
import { extractBaseTeamName } from '../../utils/teamAssignmentUtils';
import { useDeviceType } from '../../context/DeviceContext';

interface StructurePalette {
  ringOuter: string;
  ringMiddle: string;
  ringInner: string;
  hubGlow: string;
  hubPrimary: string;
  hubSoftBg: string;
  curveStroke: string;
  branchGradient: string;
  branchShadow: string;
  branchHoverShadow: string;
  subBorder: string;
  subBorderHover: string;
  subCardBg: string;
  subAccent: string;
  subSoftBg: string;
  teamChipAccent: string;
  stageBackdrop: string;
}

const STRUCTURE_PALETTES: Record<string, StructurePalette> = {
  sapphire: {
    ringOuter: 'rgba(56, 189, 248, 0.18)',
    ringMiddle: 'rgba(37, 99, 235, 0.30)',
    ringInner: 'linear-gradient(135deg, #38bdf8 0%, #2563eb 100%)',
    hubGlow: 'rgba(37, 99, 235, 0.24)',
    hubPrimary: '#1d4ed8',
    hubSoftBg: '#eff6ff',
    curveStroke: '#2563eb',
    branchGradient: 'linear-gradient(135deg, #0ea5e9 0%, #2563eb 54%, #1e40af 100%)',
    branchShadow: '0 14px 30px -12px rgba(29, 78, 216, 0.45)',
    branchHoverShadow: '0 18px 36px -10px rgba(29, 78, 216, 0.56)',
    subBorder: 'rgba(56, 189, 248, 0.58)',
    subBorderHover: '#0284c7',
    subCardBg: 'linear-gradient(135deg, #e0f2fe 0%, #dbeafe 55%, #eff6ff 100%)',
    subAccent: '#0369a1',
    subSoftBg: 'rgba(255, 255, 255, 0.86)',
    teamChipAccent: '#0369a1',
    stageBackdrop: 'radial-gradient(circle at 82% 52%, rgba(56, 189, 248, 0.11) 0%, transparent 56%)',
  },
  emerald: {
    ringOuter: 'rgba(20, 184, 166, 0.18)',
    ringMiddle: 'rgba(16, 185, 129, 0.34)',
    ringInner: 'linear-gradient(135deg, #2dd4bf 0%, #059669 100%)',
    hubGlow: 'rgba(5, 150, 105, 0.24)',
    hubPrimary: '#047857',
    hubSoftBg: '#ecfdf5',
    curveStroke: '#0d9488',
    branchGradient: 'linear-gradient(135deg, #10b981 0%, #059669 52%, #0f766e 100%)',
    branchShadow: '0 14px 30px -12px rgba(5, 150, 105, 0.44)',
    branchHoverShadow: '0 18px 36px -10px rgba(5, 150, 105, 0.56)',
    subBorder: 'rgba(56, 189, 248, 0.52)',
    subBorderHover: '#0284c7',
    subCardBg: 'linear-gradient(135deg, #e0f2fe 0%, #e0f7fa 55%, #ecfdf5 100%)',
    subAccent: '#0f766e',
    subSoftBg: 'rgba(255, 255, 255, 0.86)',
    teamChipAccent: '#0f766e',
    stageBackdrop: 'radial-gradient(circle at 82% 52%, rgba(20, 184, 166, 0.11) 0%, transparent 56%)',
  },
  teal: {
    ringOuter: 'rgba(6, 182, 212, 0.18)',
    ringMiddle: 'rgba(20, 184, 166, 0.34)',
    ringInner: 'linear-gradient(135deg, #22d3ee 0%, #0d9488 100%)',
    hubGlow: 'rgba(13, 148, 136, 0.24)',
    hubPrimary: '#0f766e',
    hubSoftBg: '#f0fdfa',
    curveStroke: '#0891b2',
    branchGradient: 'linear-gradient(135deg, #14b8a6 0%, #0d9488 52%, #0e7490 100%)',
    branchShadow: '0 14px 30px -12px rgba(13, 148, 136, 0.44)',
    branchHoverShadow: '0 18px 36px -10px rgba(13, 148, 136, 0.56)',
    subBorder: 'rgba(56, 189, 248, 0.55)',
    subBorderHover: '#0284c7',
    subCardBg: 'linear-gradient(135deg, #e0f2fe 0%, #cffafe 55%, #f0fdfa 100%)',
    subAccent: '#0e7490',
    subSoftBg: 'rgba(255, 255, 255, 0.86)',
    teamChipAccent: '#0e7490',
    stageBackdrop: 'radial-gradient(circle at 82% 52%, rgba(6, 182, 212, 0.11) 0%, transparent 56%)',
  },
  indigo: {
    ringOuter: 'rgba(129, 140, 248, 0.18)',
    ringMiddle: 'rgba(99, 102, 241, 0.32)',
    ringInner: 'linear-gradient(135deg, #818cf8 0%, #4f46e5 100%)',
    hubGlow: 'rgba(79, 70, 229, 0.24)',
    hubPrimary: '#4338ca',
    hubSoftBg: '#eef2ff',
    curveStroke: '#4f46e5',
    branchGradient: 'linear-gradient(135deg, #6366f1 0%, #4f46e5 55%, #3730a3 100%)',
    branchShadow: '0 14px 30px -12px rgba(79, 70, 229, 0.44)',
    branchHoverShadow: '0 18px 36px -10px rgba(79, 70, 229, 0.56)',
    subBorder: 'rgba(99, 102, 241, 0.45)',
    subBorderHover: '#4f46e5',
    subCardBg: 'linear-gradient(135deg, #e0f2fe 0%, #e0e7ff 56%, #eef2ff 100%)',
    subAccent: '#4338ca',
    subSoftBg: 'rgba(255, 255, 255, 0.86)',
    teamChipAccent: '#4338ca',
    stageBackdrop: 'radial-gradient(circle at 82% 52%, rgba(99, 102, 241, 0.10) 0%, transparent 56%)',
  },
  midnight: {
    ringOuter: 'rgba(56, 189, 248, 0.16)',
    ringMiddle: 'rgba(2, 132, 199, 0.28)',
    ringInner: 'linear-gradient(135deg, #38bdf8 0%, #1e3a5f 100%)',
    hubGlow: 'rgba(30, 58, 95, 0.24)',
    hubPrimary: '#1e3a5f',
    hubSoftBg: '#f0f9ff',
    curveStroke: '#0284c7',
    branchGradient: 'linear-gradient(135deg, #0284c7 0%, #1e40af 56%, #172554 100%)',
    branchShadow: '0 14px 30px -12px rgba(30, 58, 138, 0.44)',
    branchHoverShadow: '0 18px 36px -10px rgba(30, 58, 138, 0.56)',
    subBorder: 'rgba(56, 189, 248, 0.55)',
    subBorderHover: '#0284c7',
    subCardBg: 'linear-gradient(135deg, #e0f2fe 0%, #dbeafe 55%, #f0f9ff 100%)',
    subAccent: '#0369a1',
    subSoftBg: 'rgba(255, 255, 255, 0.86)',
    teamChipAccent: '#0369a1',
    stageBackdrop: 'radial-gradient(circle at 82% 52%, rgba(56, 189, 248, 0.10) 0%, transparent 56%)',
  },
  forest: {
    ringOuter: 'rgba(52, 211, 153, 0.16)',
    ringMiddle: 'rgba(16, 185, 129, 0.28)',
    ringInner: 'linear-gradient(135deg, #34d399 0%, #0f332b 100%)',
    hubGlow: 'rgba(6, 95, 70, 0.24)',
    hubPrimary: '#065f46',
    hubSoftBg: '#ecfdf5',
    curveStroke: '#047857',
    branchGradient: 'linear-gradient(135deg, #059669 0%, #047857 54%, #064e3b 100%)',
    branchShadow: '0 14px 30px -12px rgba(6, 78, 59, 0.42)',
    branchHoverShadow: '0 18px 36px -10px rgba(6, 78, 59, 0.54)',
    subBorder: 'rgba(56, 189, 248, 0.50)',
    subBorderHover: '#0284c7',
    subCardBg: 'linear-gradient(135deg, #e0f2fe 0%, #e0f7fa 55%, #ecfdf5 100%)',
    subAccent: '#065f46',
    subSoftBg: 'rgba(255, 255, 255, 0.86)',
    teamChipAccent: '#065f46',
    stageBackdrop: 'radial-gradient(circle at 82% 52%, rgba(16, 185, 129, 0.10) 0%, transparent 56%)',
  },
  velvet: {
    ringOuter: 'rgba(192, 132, 252, 0.18)',
    ringMiddle: 'rgba(147, 51, 234, 0.28)',
    ringInner: 'linear-gradient(135deg, #c084fc 0%, #7e22ce 100%)',
    hubGlow: 'rgba(126, 34, 206, 0.24)',
    hubPrimary: '#6b21a8',
    hubSoftBg: '#faf5ff',
    curveStroke: '#7e22ce',
    branchGradient: 'linear-gradient(135deg, #a855f7 0%, #7e22ce 55%, #581c87 100%)',
    branchShadow: '0 14px 30px -12px rgba(107, 33, 168, 0.44)',
    branchHoverShadow: '0 18px 36px -10px rgba(107, 33, 168, 0.56)',
    subBorder: 'rgba(147, 197, 253, 0.62)',
    subBorderHover: '#7e22ce',
    subCardBg: 'linear-gradient(135deg, #e0f2fe 0%, #ede9fe 55%, #f5f3ff 100%)',
    subAccent: '#6b21a8',
    subSoftBg: 'rgba(255, 255, 255, 0.86)',
    teamChipAccent: '#6b21a8',
    stageBackdrop: 'radial-gradient(circle at 82% 52%, rgba(168, 85, 247, 0.10) 0%, transparent 56%)',
  },
  espresso: {
    ringOuter: 'rgba(245, 158, 11, 0.16)',
    ringMiddle: 'rgba(217, 119, 6, 0.28)',
    ringInner: 'linear-gradient(135deg, #fbbf24 0%, #b45309 100%)',
    hubGlow: 'rgba(180, 83, 9, 0.22)',
    hubPrimary: '#92400e',
    hubSoftBg: '#fffbeb',
    curveStroke: '#b45309',
    branchGradient: 'linear-gradient(135deg, #d97706 0%, #b45309 55%, #78350f 100%)',
    branchShadow: '0 14px 30px -12px rgba(146, 64, 14, 0.42)',
    branchHoverShadow: '0 18px 36px -10px rgba(146, 64, 14, 0.54)',
    subBorder: 'rgba(56, 189, 248, 0.52)',
    subBorderHover: '#0284c7',
    subCardBg: 'linear-gradient(135deg, #e0f2fe 0%, #dbeafe 55%, #f0f9ff 100%)',
    subAccent: '#0369a1',
    subSoftBg: 'rgba(255, 255, 255, 0.86)',
    teamChipAccent: '#92400e',
    stageBackdrop: 'radial-gradient(circle at 82% 52%, rgba(245, 158, 11, 0.10) 0%, transparent 56%)',
  },
  rose: {
    ringOuter: 'rgba(251, 113, 133, 0.18)',
    ringMiddle: 'rgba(225, 29, 72, 0.28)',
    ringInner: 'linear-gradient(135deg, #fb7185 0%, #be123c 100%)',
    hubGlow: 'rgba(190, 18, 60, 0.24)',
    hubPrimary: '#9f1239',
    hubSoftBg: '#fff1f2',
    curveStroke: '#be123c',
    branchGradient: 'linear-gradient(135deg, #f43f5e 0%, #e11d48 55%, #9f1239 100%)',
    branchShadow: '0 14px 30px -12px rgba(190, 18, 60, 0.44)',
    branchHoverShadow: '0 18px 36px -10px rgba(190, 18, 60, 0.56)',
    subBorder: 'rgba(56, 189, 248, 0.52)',
    subBorderHover: '#0284c7',
    subCardBg: 'linear-gradient(135deg, #e0f2fe 0%, #dbeafe 55%, #f0f9ff 100%)',
    subAccent: '#0369a1',
    subSoftBg: 'rgba(255, 255, 255, 0.86)',
    teamChipAccent: '#9f1239',
    stageBackdrop: 'radial-gradient(circle at 82% 52%, rgba(244, 63, 94, 0.10) 0%, transparent 56%)',
  },
  slate: {
    ringOuter: 'rgba(148, 163, 184, 0.22)',
    ringMiddle: 'rgba(71, 85, 105, 0.28)',
    ringInner: 'linear-gradient(135deg, #64748b 0%, #334155 100%)',
    hubGlow: 'rgba(51, 65, 85, 0.24)',
    hubPrimary: '#1e293b',
    hubSoftBg: '#f8fafc',
    curveStroke: '#475569',
    branchGradient: 'linear-gradient(135deg, #475569 0%, #334155 55%, #1e293b 100%)',
    branchShadow: '0 14px 30px -12px rgba(30, 41, 59, 0.40)',
    branchHoverShadow: '0 18px 36px -10px rgba(30, 41, 59, 0.52)',
    subBorder: 'rgba(56, 189, 248, 0.54)',
    subBorderHover: '#0284c7',
    subCardBg: 'linear-gradient(135deg, #e0f2fe 0%, #dbeafe 55%, #f0f9ff 100%)',
    subAccent: '#0369a1',
    subSoftBg: 'rgba(255, 255, 255, 0.86)',
    teamChipAccent: '#334155',
    stageBackdrop: 'radial-gradient(circle at 82% 52%, rgba(100, 116, 139, 0.10) 0%, transparent 56%)',
  },
  'matt-black': {
    ringOuter: 'rgba(113, 113, 122, 0.20)',
    ringMiddle: 'rgba(63, 63, 70, 0.35)',
    ringInner: '#27272a',
    hubGlow: 'rgba(0, 0, 0, 0.45)',
    hubPrimary: '#e4e4e7',
    hubSoftBg: '#18181b',
    curveStroke: '#52525b',
    branchGradient: '#18181b',
    branchShadow: '0 10px 24px -10px rgba(0, 0, 0, 0.65)',
    branchHoverShadow: '0 14px 28px -8px rgba(0, 0, 0, 0.78)',
    subBorder: '#323238',
    subBorderHover: '#52525b',
    subCardBg: '#141416',
    subAccent: '#d4d4d8',
    subSoftBg: '#18181b',
    teamChipAccent: '#e4e4e7',
    stageBackdrop: 'none',
  },
};

interface ConnectorCurve {
  id: string;
  d: string;
  x1: number;
  y1: number;
  x2: number;
  y2: number;
}

interface CompanyStructureFlowProps {
  sites: Site[];
  teams: Team[];
  users: AppUser[];
  projectTypes: Array<{ id: string; name: string; code?: string }>;
  selectedSiteId: string;
  themeId?: string;
  showFlow: boolean;
  onToggleShowFlow: () => void;
  onInspectSite: (site: Site) => void;
  onInspectSupervisor: (site: Site, matchedUser?: AppUser) => void;
  onInspectTeam: (teamId: string) => void;
}

const formatIndexNumber = (index: number) => String(index + 1).padStart(2, '0');
const formatSubIndexSuffix = (subIndex: number) =>
  String.fromCharCode(65 + (subIndex % 26)) +
  (subIndex >= 26 ? String(Math.floor(subIndex / 26)) : '');

export const CompanyStructureFlow: React.FC<CompanyStructureFlowProps> = ({
  sites,
  teams,
  users,
  projectTypes,
  selectedSiteId,
  themeId,
  showFlow,
  onToggleShowFlow,
  onInspectSite,
  onInspectSupervisor,
  onInspectTeam,
}) => {
  const { isMobileDevice } = useDeviceType();
  const activeTheme = getThemeConfig(themeId);
  const palette = STRUCTURE_PALETTES[activeTheme.id] || STRUCTURE_PALETTES.sapphire;

  const hqNode = sites.find((s) => s.isMainWarehouse);
  const regionalBranches = sites.filter((s) => !s.isMainWarehouse && !isSubSite(s));
  const totalSubBranches = sites.filter((s) => isSubSite(s)).length;

  const stageRef = useRef<HTMLDivElement | null>(null);
  const hubAnchorRef = useRef<HTMLSpanElement | null>(null);
  const branchAnchorRefs = useRef<Record<string, HTMLSpanElement | null>>({});
  const [curves, setCurves] = useState<ConnectorCurve[]>([]);

  const [expandedSupSites, setExpandedSupSites] = useState<Record<string, boolean>>({});

  const toggleSupervisorDropdown = (siteId: string) => {
    setExpandedSupSites((prev) => ({ ...prev, [siteId]: !prev[siteId] }));
  };

  const getSiteTeamsList = (siteId: string) => teams.filter((t) => t.assignedSiteId === siteId);

  const formatShortRoleLabel = (role?: string): string => {
    if (!role) return 'Staff';
    if (role === 'Super Admin Central') return 'Super Admin';
    if (role === 'All Site Branch Admin') return 'All-Site Admin';
    if (role === 'Branch Admin') return 'Branch Admin';
    if (role === 'Branch System User') return 'Branch User';
    return role;
  };

  const getRoleSortWeight = (role?: string): number => {
    if (role === 'Super Admin Central') return 0;
    if (role === 'All Site Branch Admin') return 1;
    if (role === 'Branch Admin') return 2;
    return 3;
  };

  type ResolvedSupervisorEntry = {
    key: string;
    name: string;
    roleLabel: string;
    isPrimary: boolean;
    matchedUser?: AppUser;
  };

  const resolveSiteSupervisors = (site: Site): ResolvedSupervisorEntry[] => {
    const siteUsers = users.filter((u) => isUserAssignedToSite(u, site, sites));
    const rawSup = (site.supervisorName || '').trim();
    const isValidRawSup =
      Boolean(rawSup) &&
      rawSup.toLowerCase() !== 'arthur vance' &&
      rawSup.toLowerCase() !== 'unassigned';

    const matched = users.find(
      (u) =>
        !u.isDeleted &&
        ((site.supervisorUserId && u.id === site.supervisorUserId) ||
          (isValidRawSup && u.fullName.trim().toLowerCase() === rawSup.toLowerCase()))
    );

    const list: ResolvedSupervisorEntry[] = [];
    const seenUserIds = new Set<string>();
    const seenNames = new Set<string>();

    if (matched) {
      seenUserIds.add(matched.id);
      seenNames.add(matched.fullName.trim().toLowerCase());
      list.push({
        key: matched.id,
        name: matched.fullName,
        roleLabel: formatShortRoleLabel(matched.role),
        isPrimary: true,
        matchedUser: matched,
      });
    } else if (isValidRawSup) {
      seenNames.add(rawSup.toLowerCase());
      list.push({
        key: `text-sup-${site.id}`,
        name: rawSup,
        roleLabel: 'Supervisor',
        isPrimary: true,
        matchedUser: undefined,
      });
    }

    const additionalUsers = [...siteUsers]
      .filter((u) => {
        if (seenUserIds.has(u.id)) return false;
        const normName = (u.fullName || '').trim().toLowerCase();
        if (normName && seenNames.has(normName)) return false;
        return true;
      })
      .sort((a, b) => {
        const wDiff = getRoleSortWeight(a.role) - getRoleSortWeight(b.role);
        if (wDiff !== 0) return wDiff;
        return (a.fullName || '').localeCompare(b.fullName || '');
      });

    additionalUsers.forEach((u) => {
      seenUserIds.add(u.id);
      const normName = (u.fullName || '').trim().toLowerCase();
      if (normName) seenNames.add(normName);
      list.push({
        key: u.id,
        name: u.fullName,
        roleLabel: formatShortRoleLabel(u.role),
        isPrimary: list.length === 0,
        matchedUser: u,
      });
    });

    if (list.length === 0) {
      return [
        {
          key: `unassigned-${site.id}`,
          name: 'Unassigned',
          roleLabel: 'Unassigned',
          isPrimary: false,
          matchedUser: undefined,
        },
      ];
    }

    return list;
  };

  useLayoutEffect(() => {
    if (!showFlow) {
      setCurves([]);
      return;
    }

    const computeCurves = () => {
      const stageEl = stageRef.current;
      const hubAnchorEl = hubAnchorRef.current;
      if (!stageEl || !hubAnchorEl) {
        setCurves([]);
        return;
      }

      const stageRect = stageEl.getBoundingClientRect();
      if (stageRect.width === 0 || stageRect.height === 0) return;

      const hubRect = hubAnchorEl.getBoundingClientRect();
      const x1 = hubRect.left - stageRect.left + hubRect.width / 2;
      const y1 = hubRect.top - stageRect.top + hubRect.height / 2;

      const nextCurves: ConnectorCurve[] = [];
      regionalBranches.forEach((reg) => {
        const anchorEl = branchAnchorRefs.current[reg.id];
        if (!anchorEl) return;
        const rRect = anchorEl.getBoundingClientRect();
        const x2 = rRect.left - stageRect.left + rRect.width / 2;
        const y2 = rRect.top - stageRect.top + rRect.height / 2;
        const span = Math.max(36, x2 - x1);
        const cx1 = x1 + span * 0.56;
        const cx2 = x2 - span * 0.44;
        const d = `M ${x1.toFixed(1)} ${y1.toFixed(1)} C ${cx1.toFixed(1)} ${y1.toFixed(1)}, ${cx2.toFixed(
          1
        )} ${y2.toFixed(1)}, ${x2.toFixed(1)} ${y2.toFixed(1)}`;
        nextCurves.push({ id: reg.id, d, x1, y1, x2, y2 });
      });

      setCurves(nextCurves);
    };

    computeCurves();
    const ro = new ResizeObserver(() => computeCurves());
    if (stageRef.current) ro.observe(stageRef.current);
    window.addEventListener('resize', computeCurves);

    return () => {
      ro.disconnect();
      window.removeEventListener('resize', computeCurves);
    };
  }, [showFlow, regionalBranches.length, totalSubBranches, teams.length, selectedSiteId, sites, expandedSupSites]);

  if (sites.length === 0) return null;

  const renderTeamChip = (
    tm: Team,
    variant: 'gradient-parent' | 'white-parent'
  ) => {
    const secObj = projectTypes.find((pt) => pt.id === tm.projectTypeId);
    const isTemp = tm.assignmentStatus === 'Temporary';
    const baseName = extractBaseTeamName(tm.teamName, tm.baseTeamName);
    const crewCount = tm.members && tm.members.length > 0 ? tm.members.length + 1 : tm.crewSize;

    if (variant === 'gradient-parent') {
      return (
        <button
          key={tm.id}
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onInspectTeam(tm.id);
          }}
          className={`no-glass-btn org-shimmer-btn group/tm inline-flex items-center gap-1 px-2.5 py-0.5 rounded-lg text-[10.5px] font-bold cursor-pointer shadow-2xs ${
            isTemp
              ? 'bg-gradient-to-r from-amber-400 via-amber-500 to-orange-500 text-slate-950 border border-amber-200/80'
              : 'org-shimmer-light bg-white/95 text-slate-900 hover:bg-white border border-white/90'
          }`}
          title={`Click to view ${baseName} details, members & stock`}
        >
          <Users2
            className="w-3 h-3 shrink-0"
            style={{ color: isTemp ? '#78350f' : palette.teamChipAccent }}
          />
          <span className="truncate max-w-[128px]">{baseName}</span>
          {secObj?.code && (
            <span
              className="text-[9px] font-mono tabular-nums font-extrabold px-1 rounded bg-slate-100"
              style={{ color: palette.teamChipAccent }}
            >
              {secObj.code}
            </span>
          )}
          <span className="text-[9px] font-mono tabular-nums text-slate-500">
            ({crewCount})
          </span>
          <ChevronRight className="w-2.5 h-2.5 text-slate-400 group-hover/tm:translate-x-0.5 transition-transform shrink-0" />
        </button>
      );
    }

    return (
      <button
        key={tm.id}
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          onInspectTeam(tm.id);
        }}
        className={`no-glass-btn org-shimmer-btn group/tm inline-flex items-center gap-1 px-2.5 py-0.5 rounded-lg border text-[10.5px] font-bold cursor-pointer ${
          isTemp
            ? 'bg-gradient-to-r from-amber-400 to-amber-500 border-amber-400/90 text-slate-950 shadow-2xs'
            : 'org-shimmer-light bg-white/90 border-sky-200/90 text-slate-800 hover:bg-white hover:border-sky-300 shadow-2xs'
        }`}
        title={`Click to view ${baseName} details, members & stock`}
      >
        <Users2
          className="w-3 h-3 shrink-0"
          style={{ color: isTemp ? '#78350f' : palette.subAccent }}
        />
        <span className="truncate max-w-[125px]">{baseName}</span>
        {secObj?.code && (
          <span
            className="text-[9px] font-mono tabular-nums font-extrabold"
            style={{ color: palette.subAccent }}
          >
            · {secObj.code}
          </span>
        )}
        <ChevronRight className="w-2.5 h-2.5 text-slate-400 group-hover/tm:translate-x-0.5 transition-transform shrink-0" />
      </button>
    );
  };

  const renderSupervisorControl = (
    site: Site,
    supervisors: ResolvedSupervisorEntry[],
    variant: 'gradient-parent' | 'white-parent'
  ) => {
    const primarySup = supervisors[0];
    const hasMultiple = supervisors.length > 1;
    const isExpanded = Boolean(expandedSupSites[site.id]);
    const extraCount = supervisors.length - 1;

    if (!hasMultiple) {
      if (variant === 'gradient-parent') {
        return (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onInspectSupervisor(site, primarySup?.matchedUser);
            }}
            onKeyDown={(e) => e.stopPropagation()}
            className="no-glass-btn org-shimmer-btn w-full flex items-center justify-between gap-1.5 px-2.5 py-1 rounded-lg bg-slate-950/30 hover:bg-slate-950/45 border border-white/25 shadow-[inset_0_1px_0_rgba(255,255,255,0.18)] text-left cursor-pointer"
            title="Click to view Supervisor details & assignment history"
          >
            <div className="flex items-center gap-1.5 min-w-0">
              <UserCheck className="w-3 h-3 text-white shrink-0" />
              <span className="text-[10px] font-semibold text-white/75 shrink-0">Sup:</span>
              <span className="text-[11px] font-bold text-white truncate">
                {primarySup?.name || 'Unassigned'}
              </span>
            </div>
            <ChevronRight className="w-3 h-3 text-white/80 shrink-0" />
          </button>
        );
      }

      return (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onInspectSupervisor(site, primarySup?.matchedUser);
          }}
          onKeyDown={(e) => e.stopPropagation()}
          style={{ backgroundColor: palette.subSoftBg }}
          className="no-glass-btn org-shimmer-btn org-shimmer-light w-full flex items-center justify-between gap-1.5 px-2.5 py-1 rounded-lg border border-slate-200/90 hover:border-slate-300 text-left cursor-pointer"
          title="Click to view Sub-Site Supervisor details & history"
        >
          <div className="flex items-center gap-1.5 min-w-0">
            <UserCheck className="w-3 h-3 shrink-0" style={{ color: palette.subAccent }} />
            <span className="text-[10px] font-semibold text-slate-500 shrink-0">Sup:</span>
            <span className="text-[11px] font-bold text-slate-900 truncate">
              {primarySup?.name || 'Unassigned'}
            </span>
          </div>
          <ChevronRight className="w-3 h-3 text-slate-400 shrink-0" />
        </button>
      );
    }

    if (variant === 'gradient-parent') {
      return (
        <div
          className="rounded-lg bg-slate-950/30 border border-white/25 shadow-[inset_0_1px_0_rgba(255,255,255,0.18)] overflow-hidden"
          onClick={(e) => e.stopPropagation()}
          onKeyDown={(e) => e.stopPropagation()}
        >
          <button
            type="button"
            aria-expanded={isExpanded}
            onClick={(e) => {
              e.stopPropagation();
              toggleSupervisorDropdown(site.id);
            }}
            className="no-glass-btn w-full flex items-center justify-between gap-1.5 px-2.5 py-1 hover:bg-slate-950/40 text-left cursor-pointer transition-colors"
            title={`${supervisors.length} supervisors / staff assigned — click to view list`}
          >
            <div className="flex items-center gap-1.5 min-w-0">
              <UserCheck className="w-3 h-3 text-white shrink-0" />
              <span className="text-[10px] font-semibold text-white/75 shrink-0">Sup:</span>
              <span className="text-[11px] font-bold text-white truncate">
                {primarySup.name}
              </span>
            </div>
            <div className="flex items-center gap-1 shrink-0">
              <span className="px-1.5 py-0.5 rounded bg-white/20 text-[9.5px] font-mono tabular-nums font-extrabold text-white leading-tight">
                +{extraCount}
              </span>
              <ChevronDown
                className={`w-3 h-3 text-white/85 transition-transform duration-200 ${
                  isExpanded ? 'rotate-180' : ''
                }`}
              />
            </div>
          </button>

          {isExpanded && (
            <div className="border-t border-white/15 bg-slate-950/25 divide-y divide-white/10 max-h-40 overflow-y-auto">
              {supervisors.map((sup) => (
                <button
                  key={sup.key}
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onInspectSupervisor(site, sup.matchedUser);
                  }}
                  className="no-glass-btn w-full flex items-center justify-between gap-1.5 px-2.5 py-1.5 hover:bg-white/15 text-left cursor-pointer transition-colors"
                  title={`Click to view ${sup.name} details & assignment history`}
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5 min-w-0">
                      <span className="text-[11px] font-bold text-white truncate">
                        {sup.name}
                      </span>
                      {sup.isPrimary && (
                        <span className="px-1 py-0.5 rounded bg-white/20 text-[8.5px] font-extrabold uppercase tracking-wide text-white shrink-0 leading-tight">
                          Lead
                        </span>
                      )}
                    </div>
                    <div className="text-[9px] font-medium text-white/70 truncate">
                      {sup.roleLabel}
                    </div>
                  </div>
                  <ChevronRight className="w-3 h-3 text-white/75 shrink-0" />
                </button>
              ))}
            </div>
          )}
        </div>
      );
    }

    return (
      <div
        style={{ backgroundColor: palette.subSoftBg }}
        className="rounded-lg border border-slate-200/90 hover:border-slate-300 overflow-hidden"
        onClick={(e) => e.stopPropagation()}
        onKeyDown={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          aria-expanded={isExpanded}
          onClick={(e) => {
            e.stopPropagation();
            toggleSupervisorDropdown(site.id);
          }}
          className="no-glass-btn w-full flex items-center justify-between gap-1.5 px-2.5 py-1 hover:bg-white/80 text-left cursor-pointer transition-colors"
          title={`${supervisors.length} supervisors / staff assigned — click to view list`}
        >
          <div className="flex items-center gap-1.5 min-w-0">
            <UserCheck className="w-3 h-3 shrink-0" style={{ color: palette.subAccent }} />
            <span className="text-[10px] font-semibold text-slate-500 shrink-0">Sup:</span>
            <span className="text-[11px] font-bold text-slate-900 truncate">
              {primarySup.name}
            </span>
          </div>
          <div className="flex items-center gap-1 shrink-0">
            <span
              className="px-1.5 py-0.5 rounded text-[9.5px] font-mono tabular-nums font-extrabold leading-tight border border-slate-200/80 bg-white/90"
              style={{ color: palette.subAccent }}
            >
              +{extraCount}
            </span>
            <ChevronDown
              className={`w-3 h-3 text-slate-500 transition-transform duration-200 ${
                isExpanded ? 'rotate-180' : ''
              }`}
            />
          </div>
        </button>

        {isExpanded && (
          <div className="border-t border-slate-200/80 bg-white/90 divide-y divide-slate-100 max-h-40 overflow-y-auto">
            {supervisors.map((sup) => (
              <button
                key={sup.key}
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onInspectSupervisor(site, sup.matchedUser);
                }}
                className="no-glass-btn w-full flex items-center justify-between gap-1.5 px-2.5 py-1.5 hover:bg-sky-50/90 text-left cursor-pointer transition-colors"
                title={`Click to view ${sup.name} details & assignment history`}
              >
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5 min-w-0">
                    <span className="text-[11px] font-bold text-slate-900 truncate">
                      {sup.name}
                    </span>
                    {sup.isPrimary && (
                      <span
                        className="px-1 py-0.5 rounded bg-sky-100 text-[8.5px] font-extrabold uppercase tracking-wide shrink-0 leading-tight"
                        style={{ color: palette.subAccent }}
                      >
                        Lead
                      </span>
                    )}
                  </div>
                  <div className="text-[9px] font-medium text-slate-500 truncate">
                    {sup.roleLabel}
                  </div>
                </div>
                <ChevronRight className="w-3 h-3 text-slate-400 shrink-0" />
              </button>
            ))}
          </div>
        )}
      </div>
    );
  };

  const hqTeams = hqNode ? getSiteTeamsList(hqNode.id) : [];
  const hqSups: ResolvedSupervisorEntry[] = hqNode
    ? resolveSiteSupervisors(hqNode)
    : [{ key: 'central-admin', name: 'Central Admin', roleLabel: 'Super Admin', isPrimary: true }];
  const hqSup = hqSups[0];
  const hqHasMultipleSups = hqSups.length > 1;
  const isHqSupDropdownOpen = Boolean(hqNode && expandedSupSites[hqNode.id]);

  return (
    <div className="bg-white/95 backdrop-blur-md rounded-2xl border border-slate-200/90 shadow-sm overflow-hidden no-print">
      {/* Header Strip */}
      <div className="px-4 py-2.5 bg-slate-50/85 border-b border-slate-200/80 flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex items-center gap-2.5 min-w-0">
          <div
            className="w-8 h-8 rounded-full text-white flex items-center justify-center shrink-0 shadow-sm"
            style={{ background: palette.branchGradient }}
          >
            <GitBranch className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <h2 className="text-xs sm:text-sm font-extrabold text-slate-900 tracking-tight">
              Organization Structure · Branches, Sub-Sites, Supervisors &amp; Field Teams
            </h2>
            <p className="text-[11px] text-slate-500">
              Click any Central HQ, Branch, Sub-Site, Supervisor, or Field Team to inspect details &amp; history
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {/* Color-Coded Entity Legend (Distinct Roles) */}
          <div className="hidden xl:flex items-center gap-3 text-[11px] font-semibold text-slate-600 pr-2 border-r border-slate-200">
            <span className="inline-flex items-center gap-1.5">
              <span
                className="w-2.5 h-2.5 rounded-full border border-white shadow-2xs"
                style={{ background: palette.branchGradient }}
              />
              <span>Regional Branch</span>
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span
                className="w-2.5 h-2.5 rounded border-[1.5px]"
                style={{ background: palette.subCardBg, borderColor: palette.subBorderHover }}
              />
              <span>Sub-Site</span>
            </span>
            <span className="inline-flex items-center gap-1.5">
              <UserCheck className="w-3.5 h-3.5" style={{ color: palette.hubPrimary }} />
              <span>Supervisor</span>
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Users2 className="w-3.5 h-3.5" style={{ color: palette.teamChipAccent }} />
              <span>Field Team</span>
            </span>
          </div>

          <span className="text-[11px] font-mono tabular-nums font-bold text-slate-600 hidden sm:inline">
            {regionalBranches.length} Branch{regionalBranches.length === 1 ? '' : 'es'} · {totalSubBranches} Sub-Site{totalSubBranches === 1 ? '' : 's'} · {teams.length} Team{teams.length === 1 ? '' : 's'}
          </span>

          <button
            type="button"
            onClick={onToggleShowFlow}
            className="no-glass-btn org-shimmer-btn inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700/80 text-[11px] font-bold text-white cursor-pointer shadow-xs"
          >
            {showFlow ? (
              <>
                <ChevronUp className="w-3.5 h-3.5 text-slate-300" />
                <span>Hide Structure</span>
              </>
            ) : (
              <>
                <ChevronDown className="w-3.5 h-3.5 text-slate-300" />
                <span>Show Structure</span>
              </>
            )}
          </button>
        </div>
      </div>

      {showFlow && (
        <div
          className="relative p-3.5 sm:p-4 overflow-hidden"
          style={{ background: palette.stageBackdrop }}
        >
          {/* ================= DESKTOP RADIAL-TO-BRANCH STRUCTURE (PC/Laptop Hardware) ================= */}
          {!isMobileDevice ? (
            <div className="overflow-x-auto pb-1">
              <div
                ref={stageRef}
                className="grid grid-cols-[196px_minmax(560px,1fr)] gap-7 xl:gap-9 items-center relative min-w-[780px]"
              >
            {/* Dynamic SVG Smooth Bezier Connector Overlay */}
            <svg
              className="absolute inset-0 w-full h-full pointer-events-none z-0 overflow-visible"
              aria-hidden="true"
            >
              {curves.map((curve) => (
                <g key={curve.id}>
                  <path
                    d={curve.d}
                    fill="none"
                    stroke={palette.curveStroke}
                    strokeWidth={1.75}
                    strokeOpacity={0.82}
                    strokeLinecap="round"
                  />
                  {/* Target Ring Dot */}
                  <circle
                    cx={curve.x2}
                    cy={curve.y2}
                    r={4}
                    fill={palette.curveStroke}
                    stroke="#ffffff"
                    strokeWidth={1.75}
                  />
                </g>
              ))}
              {curves.length > 0 && (
                <circle
                  cx={curves[0].x1}
                  cy={curves[0].y1}
                  r={5}
                  fill="#ffffff"
                  stroke={palette.curveStroke}
                  strokeWidth={2.25}
                />
              )}
            </svg>

            {/* LEFT COLUMN: Compact Concentric Radial Hub (Tier 1 · Central HQ) */}
            <div className="relative z-10 flex flex-col items-center justify-center py-2">
              <div
                className="relative w-[196px] h-[196px] rounded-full flex items-center justify-center transition-transform duration-200"
                style={{ backgroundColor: palette.ringOuter }}
              >
                {/* Middle Concentric Ring */}
                <div
                  className="w-[164px] h-[164px] rounded-full flex items-center justify-center"
                  style={{ backgroundColor: palette.ringMiddle }}
                >
                  {/* Inner Gradient Halo */}
                  <div
                    className="w-[136px] h-[136px] rounded-full flex items-center justify-center p-1.5 shadow-md"
                    style={{ background: palette.ringInner }}
                  >
                    {/* Crisp White Inner Core */}
                    <div
                      role="button"
                      tabIndex={0}
                      onClick={() => hqNode && onInspectSite(hqNode)}
                      onKeyDown={(e) => {
                        if ((e.key === 'Enter' || e.key === ' ') && hqNode) {
                          e.preventDefault();
                          onInspectSite(hqNode);
                        }
                      }}
                      className={`org-shimmer-btn org-shimmer-light w-full h-full rounded-full bg-white flex flex-col items-center justify-center text-center px-2 py-1.5 shadow-lg cursor-pointer group/hq focus:outline-none focus-visible:ring-2 ${
                        hqNode && selectedSiteId === hqNode.id ? 'org-shimmer-active ring-4 ring-white/80' : ''
                      }`}
                      style={{
                        boxShadow: `0 10px 22px -8px ${palette.hubGlow}`,
                      }}
                      title="Click to view Central HQ details"
                    >
                      <div
                        className="text-[8.5px] font-black uppercase tracking-wider flex items-center gap-1"
                        style={{ color: palette.hubPrimary }}
                      >
                        <Warehouse className="w-2.5 h-2.5" />
                        <span>Central HQ</span>
                      </div>

                      <div className="text-[11px] font-extrabold text-slate-900 leading-tight mt-0.5 line-clamp-2 group-hover/hq:underline">
                        {hqNode?.name || 'Main Warehouse'}
                      </div>

                      {/* Distinct Clickable Supervisor Link / Dropdown Trigger */}
                      {hqNode && (
                        <button
                          type="button"
                          aria-expanded={hqHasMultipleSups ? isHqSupDropdownOpen : undefined}
                          onClick={(e) => {
                            e.stopPropagation();
                            if (hqHasMultipleSups) {
                              toggleSupervisorDropdown(hqNode.id);
                            } else {
                              onInspectSupervisor(hqNode, hqSup.matchedUser);
                            }
                          }}
                          onKeyDown={(e) => e.stopPropagation()}
                          className="no-glass-btn org-shimmer-btn org-shimmer-light mt-1 inline-flex items-center gap-1 px-2 py-0.5 rounded-md border border-slate-200/70 text-[9.5px] font-bold cursor-pointer max-w-full"
                          style={{
                            backgroundColor: palette.hubSoftBg,
                            color: palette.hubPrimary,
                          }}
                          title={
                            hqHasMultipleSups
                              ? `${hqSups.length} HQ supervisors / admins — click to view all`
                              : 'Click to view HQ In-Charge / Supervisor details & history'
                          }
                        >
                          <UserCheck className="w-2.5 h-2.5 shrink-0" />
                          <span className="truncate">{hqSup.name}</span>
                          {hqHasMultipleSups && (
                            <>
                              <span className="font-mono tabular-nums text-[8.5px] font-extrabold opacity-85 shrink-0">
                                +{hqSups.length - 1}
                              </span>
                              <ChevronDown
                                className={`w-2.5 h-2.5 shrink-0 transition-transform duration-200 ${
                                  isHqSupDropdownOpen ? 'rotate-180' : ''
                                }`}
                              />
                            </>
                          )}
                        </button>
                      )}

                      {/* HQ Teams Count */}
                      <div className="mt-1 flex items-center gap-1 text-[9px] font-mono tabular-nums font-bold text-slate-500">
                        <span>{regionalBranches.length} Br</span>
                        <span aria-hidden="true">·</span>
                        <span>{hqTeams.length} Tm</span>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Hub Right Anchor for SVG Bezier Trunk */}
                <span
                  ref={hubAnchorRef}
                  className="absolute right-[30px] top-1/2 -translate-y-1/2 w-2.5 h-2.5 rounded-full pointer-events-none opacity-0"
                  aria-hidden="true"
                />
              </div>

              {/* Expanded HQ Supervisors Dropdown Card */}
              {hqNode && hqHasMultipleSups && isHqSupDropdownOpen && (
                <div
                  className="mt-2 w-[196px] rounded-xl bg-white/95 border border-slate-200/90 shadow-md overflow-hidden"
                  onClick={(e) => e.stopPropagation()}
                >
                  <div
                    className="px-2.5 py-1.5 text-[9.5px] font-extrabold uppercase tracking-wider border-b border-slate-100 flex items-center justify-between"
                    style={{ backgroundColor: palette.hubSoftBg, color: palette.hubPrimary }}
                  >
                    <span className="inline-flex items-center gap-1">
                      <UserCheck className="w-3 h-3" />
                      <span>HQ Supervisors ({hqSups.length})</span>
                    </span>
                    <button
                      type="button"
                      onClick={() => toggleSupervisorDropdown(hqNode.id)}
                      className="no-glass-btn p-0.5 rounded hover:bg-black/5 cursor-pointer"
                      aria-label="Close HQ supervisors list"
                    >
                      <ChevronUp className="w-3 h-3" />
                    </button>
                  </div>
                  <div className="divide-y divide-slate-100 max-h-40 overflow-y-auto">
                    {hqSups.map((sup) => (
                      <button
                        key={sup.key}
                        type="button"
                        onClick={() => onInspectSupervisor(hqNode, sup.matchedUser)}
                        className="no-glass-btn w-full flex items-center justify-between gap-1.5 px-2.5 py-1.5 hover:bg-slate-50 text-left cursor-pointer transition-colors"
                        title={`Click to view ${sup.name} details & assignment history`}
                      >
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-1 min-w-0">
                            <span className="text-[11px] font-bold text-slate-900 truncate">
                              {sup.name}
                            </span>
                            {sup.isPrimary && (
                              <span
                                className="px-1 py-0.5 rounded text-[8.5px] font-extrabold uppercase shrink-0 leading-tight"
                                style={{ backgroundColor: palette.hubSoftBg, color: palette.hubPrimary }}
                              >
                                Lead
                              </span>
                            )}
                          </div>
                          <div className="text-[9px] font-medium text-slate-500 truncate">
                            {sup.roleLabel}
                          </div>
                        </div>
                        <ChevronRight className="w-3 h-3 text-slate-400 shrink-0" />
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* HQ Direct Teams Bar if any teams sit directly under Central HQ */}
              {hqTeams.length > 0 && (
                <div className="mt-2 flex flex-wrap justify-center gap-1 max-w-[196px]">
                  {hqTeams.map((tm) => renderTeamChip(tm, 'white-parent'))}
                </div>
              )}
            </div>

            {/* RIGHT COLUMN: Compact Horizontal Lanes (Regional Branch 01 -> Sub-Sites 01/A, 01/B) */}
            <div className="relative z-10 space-y-2.5">
              {regionalBranches.length === 0 ? (
                <div className="rounded-xl border border-dashed border-slate-300 bg-white/80 p-4 text-center text-xs text-slate-500">
                  No regional site branches registered yet under Central HQ.
                </div>
              ) : (
                regionalBranches.map((reg, regIdx) => {
                  const regNum = formatIndexNumber(regIdx);
                  const regSups = resolveSiteSupervisors(reg);
                  const regTeams = getSiteTeamsList(reg.id);
                  const subs = getChildSubSites(reg.id, sites);
                  const isRegSelected = selectedSiteId === reg.id;

                  return (
                    <div key={reg.id} className="flex flex-wrap items-center gap-y-2">
                      {/* TIER 2 COMPACT CARD: Regional Branch (Vibrant Theme Gradient Card) */}
                      <div className="relative flex items-center shrink-0">
                        <span
                          ref={(el) => {
                            branchAnchorRefs.current[reg.id] = el;
                          }}
                          className="absolute -left-1 top-1/2 -translate-y-1/2 w-2 h-2 rounded-full pointer-events-none opacity-0"
                          aria-hidden="true"
                        />

                        <div
                          role="button"
                          tabIndex={0}
                          onClick={() => onInspectSite(reg)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter' || e.key === ' ') {
                              e.preventDefault();
                              onInspectSite(reg);
                            }
                          }}
                          style={{
                            background: palette.branchGradient,
                            boxShadow: isRegSelected
                              ? `0 0 0 2.5px #ffffff, 0 0 0 4.5px ${palette.curveStroke}, inset 0 1px 0 rgba(255,255,255,0.42), ${palette.branchHoverShadow}`
                              : `inset 0 1px 0 rgba(255,255,255,0.28), ${palette.branchShadow}`,
                          }}
                          className={`org-shimmer-btn relative w-[254px] xl:w-[270px] rounded-xl px-3 py-2.5 text-white border border-white/20 cursor-pointer group/reg hover:-translate-y-0.5 focus:outline-none ${
                            isRegSelected ? 'org-shimmer-active' : ''
                          }`}
                          title={`Click to view ${reg.name} details`}
                        >
                          {/* Subtle Metallic Top-Left Specular Depth */}
                          <div
                            className="absolute inset-0 rounded-xl pointer-events-none opacity-20"
                            style={{
                              background:
                                'linear-gradient(135deg, rgba(255,255,255,0.34) 0%, rgba(255,255,255,0) 48%)',
                            }}
                          />

                          <div className="relative z-10 space-y-1.5">
                            {/* Compact Top Row: Branch Type · Location + Number `01` */}
                            <div className="flex items-start justify-between gap-2">
                              <div className="min-w-0 flex-1">
                                <div className="flex items-center gap-1.5 text-[9.5px] font-bold uppercase tracking-wider text-white/80 truncate">
                                  <Building2 className="w-2.5 h-2.5 shrink-0" />
                                  <span>Regional Branch</span>
                                  {reg.location && (
                                    <>
                                      <span aria-hidden="true">·</span>
                                      <span className="truncate normal-case font-medium text-white/80">
                                        {reg.location}
                                      </span>
                                    </>
                                  )}
                                </div>
                                <h3 className="text-[13px] font-extrabold text-white leading-tight mt-0.5 truncate group-hover/reg:underline">
                                  {reg.name}
                                </h3>
                              </div>

                              <div className="flex items-center gap-1.5 shrink-0">
                                <Eye className="w-3 h-3 text-white/70 group-hover/reg:text-white transition-colors" />
                                <span className="text-sm font-black font-mono tabular-nums text-white/95 leading-none">
                                  {regNum}
                                </span>
                              </div>
                            </div>

                            {/* Distinct Supervisor Action Button or Multi-Supervisor Dropdown */}
                            {renderSupervisorControl(reg, regSups, 'gradient-parent')}

                            {/* Compact Inline Field Teams Row */}
                            <div className="flex flex-wrap items-center gap-1 pt-0.5">
                              {regTeams.length === 0 ? (
                                <span className="text-[10px] text-white/75 italic flex items-center gap-1">
                                  <Users2 className="w-2.5 h-2.5 opacity-80" />
                                  <span>No direct teams</span>
                                  {subs.length > 0 && (
                                    <span className="not-italic font-mono tabular-nums text-white/85 ml-1">
                                      · {subs.length} sub{subs.length === 1 ? '' : 's'}
                                    </span>
                                  )}
                                </span>
                              ) : (
                                <>
                                  <span className="text-[9.5px] font-bold text-white/80 mr-0.5 shrink-0">
                                    Teams:
                                  </span>
                                  {regTeams.map((tm) => renderTeamChip(tm, 'gradient-parent'))}
                                </>
                              )}
                            </div>
                          </div>
                        </div>
                      </div>

                      {/* TIER 3 COMPACT HORIZONTAL SUB-SITE CHAIN (01/A -> 01/B -> ...) */}
                      {subs.length > 0 && (
                        <div className="flex-1 min-w-0 flex flex-wrap items-center gap-y-2">
                          {subs.map((sub, subIdx) => {
                            const subCode = `${regNum}/${formatSubIndexSuffix(subIdx)}`;
                            const subSups = resolveSiteSupervisors(sub);
                            const subTeams = getSiteTeamsList(sub.id);
                            const isSubSelected = selectedSiteId === sub.id;

                            return (
                              <div key={sub.id} className="flex items-center">
                                {/* Horizontal Connector Segment */}
                                <div
                                  className="flex items-center w-5 xl:w-6 shrink-0"
                                  aria-hidden="true"
                                >
                                  <span
                                    className="h-[2px] flex-1"
                                    style={{ backgroundColor: palette.curveStroke, opacity: 0.72 }}
                                  />
                                  <span
                                    className="w-2 h-2 rounded-full border border-white shrink-0"
                                    style={{ backgroundColor: palette.curveStroke }}
                                  />
                                </div>

                                {/* Compact Outlined White Sub-Site Card (`01/A`, `01/B`) */}
                                <div
                                  role="button"
                                  tabIndex={0}
                                  onClick={() => onInspectSite(sub)}
                                  onKeyDown={(e) => {
                                    if (e.key === 'Enter' || e.key === ' ') {
                                      e.preventDefault();
                                      onInspectSite(sub);
                                    }
                                  }}
                                  style={{
                                    background: palette.subCardBg,
                                    borderColor: isSubSelected ? palette.subBorderHover : palette.subBorder,
                                    boxShadow: isSubSelected
                                      ? `0 0 0 2px ${palette.subBorder}, inset 0 1px 0 rgba(255,255,255,0.85), 0 10px 20px -10px ${palette.hubGlow}`
                                      : 'inset 0 1px 0 rgba(255,255,255,0.85), 0 6px 16px -8px rgba(15, 23, 42, 0.13)',
                                  }}
                                  className={`org-shimmer-btn org-shimmer-light relative w-[228px] xl:w-[244px] rounded-xl border-[1.5px] px-3 py-2.5 cursor-pointer group/sub hover:-translate-y-0.5 focus:outline-none ${
                                    isSubSelected ? 'org-shimmer-active' : ''
                                  }`}
                                  title={`Click to view Sub-Site ${sub.name} details`}
                                >
                                  <div className="relative z-10 space-y-1.5">
                                    {/* Compact Top Header */}
                                    <div className="flex items-start justify-between gap-2">
                                      <div className="min-w-0 flex-1">
                                        <div
                                          className="flex items-center gap-1 text-[9.5px] font-bold uppercase tracking-wider truncate"
                                          style={{ color: palette.subAccent }}
                                        >
                                          <Building2 className="w-2.5 h-2.5 shrink-0" />
                                          <span>Sub-Site</span>
                                          {sub.location && (
                                            <>
                                              <span aria-hidden="true" className="text-slate-300">·</span>
                                              <span className="truncate normal-case font-medium text-slate-500">
                                                {sub.location}
                                              </span>
                                            </>
                                          )}
                                        </div>
                                        <h4 className="text-[12.5px] font-extrabold text-slate-900 leading-tight mt-0.5 truncate group-hover/sub:underline">
                                          {sub.name}
                                        </h4>
                                      </div>

                                      <div className="flex items-center gap-1 shrink-0">
                                        <Eye className="w-3 h-3 text-slate-300 group-hover/sub:text-slate-600 transition-colors" />
                                        <span
                                          className="text-xs font-black font-mono tabular-nums leading-none"
                                          style={{ color: palette.subAccent }}
                                        >
                                          {subCode}
                                        </span>
                                      </div>
                                    </div>

                                    {/* Distinct Sub-Site Supervisor Button or Multi-Supervisor Dropdown */}
                                    {renderSupervisorControl(sub, subSups, 'white-parent')}

                                    {/* Compact Inline Sub-Site Teams Row */}
                                    <div className="flex flex-wrap items-center gap-1 pt-0.5">
                                      {subTeams.length === 0 ? (
                                        <span className="text-[10px] text-slate-400 italic flex items-center gap-1">
                                          <Users2 className="w-2.5 h-2.5" />
                                          <span>No teams assigned</span>
                                        </span>
                                      ) : (
                                        <>
                                          <span className="text-[9.5px] font-bold text-slate-500 mr-0.5 shrink-0">
                                            Teams:
                                          </span>
                                          {subTeams.map((tm) => renderTeamChip(tm, 'white-parent'))}
                                        </>
                                      )}
                                    </div>
                                  </div>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  );
                })
              )}
            </div>
            </div>
            </div>
          ) : (
            /* ================= MOBILE COMPACT STRUCTURE (Actual Mobile Hardware Only) ================= */
            <div className="space-y-3">
            {/* Compact Concentric HQ Card */}
            <div className="flex flex-col items-center">
              <div
                className="w-full max-w-sm rounded-xl p-1 shadow-sm"
                style={{ background: palette.ringInner }}
              >
                <div
                  role="button"
                  tabIndex={0}
                  onClick={() => hqNode && onInspectSite(hqNode)}
                  onKeyDown={(e) => {
                    if ((e.key === 'Enter' || e.key === ' ') && hqNode) {
                      e.preventDefault();
                      onInspectSite(hqNode);
                    }
                  }}
                  className={`org-shimmer-btn org-shimmer-light bg-white rounded-lg px-3 py-2 flex items-center justify-between gap-2.5 cursor-pointer ${
                    hqNode && selectedSiteId === hqNode.id ? 'org-shimmer-active' : ''
                  }`}
                >
                  <div className="min-w-0">
                    <div
                      className="text-[9.5px] font-black uppercase tracking-wider flex items-center gap-1"
                      style={{ color: palette.hubPrimary }}
                    >
                      <Warehouse className="w-3 h-3 shrink-0" />
                      <span>Central HQ Yard</span>
                    </div>
                    <div className="text-xs font-extrabold text-slate-900 truncate mt-0.5">
                      {hqNode?.name || 'Central Main Warehouse'}
                    </div>
                  </div>
                  <div className="flex flex-col items-end gap-1 shrink-0">
                    {hqNode && (
                      <button
                        type="button"
                        aria-expanded={hqHasMultipleSups ? isHqSupDropdownOpen : undefined}
                        onClick={(e) => {
                          e.stopPropagation();
                          if (hqHasMultipleSups) {
                            toggleSupervisorDropdown(hqNode.id);
                          } else {
                            onInspectSupervisor(hqNode, hqSup.matchedUser);
                          }
                        }}
                        onKeyDown={(e) => e.stopPropagation()}
                        className="no-glass-btn org-shimmer-btn org-shimmer-light inline-flex items-center gap-1 px-2 py-0.5 rounded-md border border-slate-200/70 text-[10px] font-bold cursor-pointer"
                        style={{
                          backgroundColor: palette.hubSoftBg,
                          color: palette.hubPrimary,
                        }}
                      >
                        <UserCheck className="w-2.5 h-2.5 shrink-0" />
                        <span>{hqSup.name}</span>
                        {hqHasMultipleSups && (
                          <>
                            <span className="font-mono tabular-nums text-[9px] font-extrabold opacity-85">
                              +{hqSups.length - 1}
                            </span>
                            <ChevronDown
                              className={`w-2.5 h-2.5 shrink-0 transition-transform duration-200 ${
                                isHqSupDropdownOpen ? 'rotate-180' : ''
                              }`}
                            />
                          </>
                        )}
                      </button>
                    )}
                    <div className="text-[10px] font-mono tabular-nums font-semibold text-slate-500">
                      {regionalBranches.length} Br · {hqTeams.length} Tm
                    </div>
                  </div>
                </div>
                {hqNode && hqHasMultipleSups && isHqSupDropdownOpen && (
                  <div
                    className="mt-1 rounded-lg bg-white border border-slate-200/80 divide-y divide-slate-100 overflow-hidden"
                    onClick={(e) => e.stopPropagation()}
                  >
                    {hqSups.map((sup) => (
                      <button
                        key={sup.key}
                        type="button"
                        onClick={() => onInspectSupervisor(hqNode, sup.matchedUser)}
                        className="no-glass-btn w-full flex items-center justify-between gap-1.5 px-2.5 py-1.5 hover:bg-slate-50 text-left cursor-pointer"
                      >
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-1.5 min-w-0">
                            <span className="text-[11px] font-bold text-slate-900 truncate">
                              {sup.name}
                            </span>
                            {sup.isPrimary && (
                              <span
                                className="px-1 py-0.5 rounded text-[8.5px] font-extrabold uppercase shrink-0"
                                style={{ backgroundColor: palette.hubSoftBg, color: palette.hubPrimary }}
                              >
                                Lead
                              </span>
                            )}
                          </div>
                          <div className="text-[9px] text-slate-500 truncate">{sup.roleLabel}</div>
                        </div>
                        <ChevronRight className="w-3 h-3 text-slate-400 shrink-0" />
                      </button>
                    ))}
                  </div>
                )}
              </div>
              {hqTeams.length > 0 && (
                <div className="mt-1.5 flex flex-wrap justify-center gap-1">
                  {hqTeams.map((tm) => renderTeamChip(tm, 'white-parent'))}
                </div>
              )}
            </div>

            {/* Vertical Tree Rail for Regional Branches & Indented Sub-Sites */}
            <div className="relative pl-3.5 space-y-2.5">
              <div
                className="absolute left-1 top-0 bottom-3 w-0.5 rounded-full"
                style={{ backgroundColor: palette.curveStroke, opacity: 0.45 }}
                aria-hidden="true"
              />

              {regionalBranches.map((reg, regIdx) => {
                const regNum = formatIndexNumber(regIdx);
                const regSups = resolveSiteSupervisors(reg);
                const regTeams = getSiteTeamsList(reg.id);
                const subs = getChildSubSites(reg.id, sites);
                const isRegSelected = selectedSiteId === reg.id;

                return (
                  <div key={reg.id} className="space-y-1.5">
                    <div
                      role="button"
                      tabIndex={0}
                      onClick={() => onInspectSite(reg)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          onInspectSite(reg);
                        }
                      }}
                      style={{ background: palette.branchGradient }}
                      className={`org-shimmer-btn rounded-xl px-3 py-2.5 text-white border border-white/20 shadow-sm space-y-1.5 cursor-pointer ${
                        isRegSelected ? 'org-shimmer-active ring-2 ring-white/80' : ''
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="min-w-0">
                          <span className="text-[9.5px] font-bold uppercase tracking-wider text-white/80 block leading-none">
                            Regional Branch
                          </span>
                          <span className="text-xs font-extrabold text-white truncate block mt-0.5">
                            {reg.name}
                          </span>
                        </div>
                        <span className="text-xs font-black font-mono tabular-nums shrink-0">
                          {regNum}
                        </span>
                      </div>

                      {renderSupervisorControl(reg, regSups, 'gradient-parent')}

                      <div className="flex flex-wrap items-center gap-1">
                        {regTeams.length === 0 ? (
                          <span className="text-[10px] text-white/70 italic">No direct teams</span>
                        ) : (
                          regTeams.map((tm) => renderTeamChip(tm, 'gradient-parent'))
                        )}
                      </div>
                    </div>

                    {subs.length > 0 && (
                      <div className="pl-3.5 space-y-1.5 relative">
                        <div
                          className="absolute left-1 top-0 bottom-2 w-0.5 rounded-full"
                          style={{ backgroundColor: palette.subBorderHover, opacity: 0.45 }}
                          aria-hidden="true"
                        />
                        {subs.map((sub, subIdx) => {
                          const subCode = `${regNum}/${formatSubIndexSuffix(subIdx)}`;
                          const subSups = resolveSiteSupervisors(sub);
                          const subTeams = getSiteTeamsList(sub.id);
                          const isSubSelected = selectedSiteId === sub.id;

                          return (
                            <div
                              key={sub.id}
                              role="button"
                              tabIndex={0}
                              onClick={() => onInspectSite(sub)}
                              onKeyDown={(e) => {
                                if (e.key === 'Enter' || e.key === ' ') {
                                  e.preventDefault();
                                  onInspectSite(sub);
                                }
                              }}
                              style={{
                                background: palette.subCardBg,
                                borderColor: isSubSelected ? palette.subBorderHover : palette.subBorder,
                              }}
                              className={`org-shimmer-btn org-shimmer-light rounded-xl border-[1.5px] px-3 py-2 shadow-2xs space-y-1.5 cursor-pointer ${
                                isSubSelected ? 'org-shimmer-active' : ''
                              }`}
                            >
                              <div className="flex items-center justify-between gap-2">
                                <div className="min-w-0">
                                  <span
                                    className="text-[9.5px] font-bold uppercase tracking-wider block leading-none"
                                    style={{ color: palette.subAccent }}
                                  >
                                    Sub-Site
                                  </span>
                                  <span className="text-xs font-extrabold text-slate-900 truncate block mt-0.5">
                                    {sub.name}
                                  </span>
                                </div>
                                <span
                                  className="text-[11px] font-black font-mono tabular-nums shrink-0"
                                  style={{ color: palette.subAccent }}
                                >
                                  {subCode}
                                </span>
                              </div>

                              {renderSupervisorControl(sub, subSups, 'white-parent')}

                              <div className="flex flex-wrap items-center gap-1">
                                {subTeams.length === 0 ? (
                                  <span className="text-[10px] text-slate-400 italic">No teams assigned</span>
                                ) : (
                                  subTeams.map((tm) => renderTeamChip(tm, 'white-parent'))
                                )}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
