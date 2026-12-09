import React, { useState, useMemo } from 'react';
import {
  Building2,
  Users2,
  UserCheck,
  Printer,
  FileSpreadsheet,
  Search,
  Phone,
  MapPin,
  ShieldCheck,
  ChevronRight,
  IdCard,
  User,
  Briefcase,
  Layers,
  ArrowRight,
  CheckCircle2,
  Calendar,
  Clock,
  History,
  ArrowRightLeft,
  AlertTriangle,
  RotateCcw,
  Home,
  Download,
  PenTool,
  ArrowDown,
  Lock,
} from 'lucide-react';
import { ClusterFlowArrow, ClusterArrowColor } from '../common/ClusterFlowArrow';
import { useStock } from '../../context/StockContext';
import { formatNumber, exportToCsv, formatDateTime } from '../../utils/exportUtils';
import { printHtmlElement, downloadElementAsPdf } from '../../utils/printUtils';
import { resolveSignerInfo } from '../../utils/signatureUtils';
import { SplitActionButton } from '../common/SplitActionButton';
import {
  Site,
  Team,
  User as AppUser,
  isUserAssignedToSite,
  isSuperAdmin,
  isSubSite,
  getParentSite,
  getChildSubSites,
  sortSitesHierarchically,
  formatSiteHierarchyLabel,
} from '../../types';
import { TeamTransferAndDetailsModal } from '../common/TeamTransferAndDetailsModal';
import { UserSiteHistoryModal } from '../common/UserSiteHistoryModal';
import { CompanyStructureFlow } from './CompanyStructureFlow';
import { SiteDetailsModal } from './SiteDetailsModal';
import {
  canUserTransferTeamAtCurrentSite,
  extractBaseTeamName,
  getTemporaryAssignmentBadgeLabel,
  getTeamCompleteAssignmentHistory,
  getTeamInitialBaseSite,
  isTeamAwayFromInitialBase,
} from '../../utils/teamAssignmentUtils';
import { getUserCompleteSiteAssignmentHistory } from '../../utils/userAssignmentUtils';
import { formatDate } from '../../utils/exportUtils';
import { BranchMapViewerModal } from '../common/BranchMapViewerModal';
import {
  hasSiteMapCoordinates,
  resolveHqMapUrl,
  resolveSiteMapUrl,
} from '../../utils/googleMapsUtils';

interface BranchDirectoryViewProps {
  onNavigate?: (tabId: string) => void;
}

export const BranchDirectoryView: React.FC<BranchDirectoryViewProps> = ({ onNavigate }) => {
  const {
    config,
    currentUser,
    activeSites,
    activeTeams,
    activeUsers,
    projectTypes,
    currentTenant,
    getTeamSiteInHandStock,
    returnTeamToInitialSite,
    promoteTeamAssignmentToPermanent,
    digitalSignatures,
    activeTemplate,
  } = useStock();

  const [selectedSiteId, setSelectedSiteId] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [showPrintModal, setShowPrintModal] = useState(false);
  const [offDigitalSignature, setOffDigitalSignature] = useState<boolean>(
    Boolean(config?.offDigitalSignature)
  );
  const [teamModalState, setTeamModalState] = useState<{
    teamId: string;
    tab: 'details' | 'transfer';
  } | null>(null);
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const [showHierarchyFlow, setShowHierarchyFlow] = useState<boolean>(true);
  const [inspectedSiteId, setInspectedSiteId] = useState<string | null>(null);
  const [mapViewerSite, setMapViewerSite] = useState<Site | null>(null);
  const [showAllBranchesMapModal, setShowAllBranchesMapModal] = useState<boolean>(false);
  const [historyModalState, setHistoryModalState] = useState<
    | { mode: 'user'; userId: string }
    | { mode: 'site'; siteId: string }
    | null
  >(null);

  const isCentralAdmin =
    isSuperAdmin(currentUser.role) || currentUser.username === 'admin';

  const orderedActiveSites = useMemo(() => sortSitesHierarchically(activeSites), [activeSites]);

  // Filtered branches
  const filteredSites = useMemo(() => {
    if (selectedSiteId === 'all') return orderedActiveSites;
    return orderedActiveSites.filter((s) => s.id === selectedSiteId);
  }, [orderedActiveSites, selectedSiteId]);

  // Search matching logic across Branch, Supervisor, Teams, Leader, and Members
  const searchLower = searchQuery.trim().toLowerCase();

  const branchData = useMemo(() => {
    return filteredSites.map((site) => {
      // Teams assigned to this site
      const siteTeams = activeTeams.filter((t) => t.assignedSiteId === site.id);

      // Users assigned to this site (supports single site, multiple sites, and linked supervisors)
      const siteUsers = activeUsers.filter((u) => isUserAssignedToSite(u, site, activeSites));

      const rawSup = (site.supervisorName || '').trim();
      const matchedSupUser = activeUsers.find(
        (u) =>
          (site.supervisorUserId && u.id === site.supervisorUserId) ||
          (rawSup &&
            rawSup.toLowerCase() !== 'arthur vance' &&
            rawSup.toLowerCase() !== 'unassigned' &&
            u.fullName.trim().toLowerCase() === rawSup.toLowerCase())
      );
      const displaySupervisorName =
        matchedSupUser?.fullName ||
        siteUsers[0]?.fullName ||
        (rawSup && rawSup.toLowerCase() !== 'arthur vance' && rawSup.toLowerCase() !== 'unassigned'
          ? rawSup
          : 'Unassigned');

      // Filter teams by search query
      const matchingTeams = siteTeams.filter((team) => {
        if (!searchLower) return true;
        const matchesTeam =
          team.teamName.toLowerCase().includes(searchLower) ||
          team.teamLeaderName.toLowerCase().includes(searchLower) ||
          (team.teamLeaderIdNumber && team.teamLeaderIdNumber.toLowerCase().includes(searchLower)) ||
          team.contactPhone.toLowerCase().includes(searchLower);

        const matchesMember = team.members?.some(
          (m) =>
            m.name.toLowerCase().includes(searchLower) ||
            m.idNumber.toLowerCase().includes(searchLower) ||
            (m.role && m.role.toLowerCase().includes(searchLower))
        );

        const matchesSite =
          site.name.toLowerCase().includes(searchLower) ||
          displaySupervisorName.toLowerCase().includes(searchLower) ||
          site.location.toLowerCase().includes(searchLower);

        return matchesTeam || matchesMember || matchesSite;
      });

      // Total personnel in this site
      const totalTeamPersonnel = siteTeams.reduce((sum, t) => {
        const memberCount = t.members && t.members.length > 0 ? t.members.length + 1 : t.crewSize;
        return sum + memberCount;
      }, 0);

      return {
        site,
        siteUsers,
        displaySupervisorName,
        teams: matchingTeams,
        allSiteTeamsCount: siteTeams.length,
        totalPersonnel: totalTeamPersonnel,
      };
    }).filter((data) => {
      if (!searchLower) return true;
      const siteMatches =
        data.site.name.toLowerCase().includes(searchLower) ||
        data.displaySupervisorName.toLowerCase().includes(searchLower) ||
        data.site.location.toLowerCase().includes(searchLower);
      return siteMatches || data.teams.length > 0;
    });
  }, [filteredSites, activeTeams, activeUsers, searchLower]);

  // Overall aggregate metrics
  const totalBranchesCount = activeSites.length;
  const totalTeamsCount = activeTeams.length;
  const totalWorkforceCount = activeTeams.reduce((sum, t) => {
    const memberCount = t.members && t.members.length > 0 ? t.members.length + 1 : t.crewSize;
    return sum + memberCount;
  }, 0);

  // CSV Export Handler
  const handleExportCsv = () => {
    const rows: Record<string, unknown>[] = [];

    branchData.forEach(({ site, teams, siteUsers, displaySupervisorName }) => {
      const parentSiteObj = isSubSite(site) ? getParentSite(site, activeSites) : undefined;
      const branchTypeLabel = site.isMainWarehouse
        ? 'Main Warehouse / HQ'
        : isSubSite(site)
        ? 'Sub-Site Branch'
        : 'Regional Site Branch';
      const parentBranchLabel = site.isMainWarehouse
        ? 'Central HQ'
        : parentSiteObj?.name || site.parentSiteName || 'Main Warehouse';

      const branchMapLink = resolveSiteMapUrl(site) || '—';

      if (teams.length === 0) {
        rows.push({
          'Branch Name': site.name,
          'Branch Location': site.location,
          'Branch Map Link': branchMapLink,
          'Branch Type': branchTypeLabel,
          'Parent Branch': parentBranchLabel,
          'Supervisor / Manager': displaySupervisorName,
          'Supervisor Phone': site.contactNumber,
          'Assigned Staff Admins': siteUsers.map((u) => `${u.fullName} (${u.role})`).join('; ') || 'None',
          'Team Name': 'No Teams Assigned',
          'Team Leader': '—',
          'Leader ID/NIC': '—',
          'Member Name': '—',
          'Member ID/NIC': '—',
          'Member Role': '—',
        });
      } else {
        teams.forEach((team) => {
          // Team Leader row
          rows.push({
            'Branch Name': site.name,
            'Branch Location': site.location,
            'Branch Map Link': branchMapLink,
            'Branch Type': branchTypeLabel,
            'Parent Branch': parentBranchLabel,
            'Supervisor / Manager': displaySupervisorName,
            'Supervisor Phone': site.contactNumber,
            'Assigned Staff Admins': siteUsers.map((u) => `${u.fullName} (${u.role})`).join('; ') || 'None',
            'Team Name': team.teamName,
            'Team Leader': team.teamLeaderName,
            'Leader ID/NIC': team.teamLeaderIdNumber || 'N/A',
            'Member Name': `${team.teamLeaderName} (Team Leader)`,
            'Member ID/NIC': team.teamLeaderIdNumber || 'N/A',
            'Member Role': 'Team Leader / Crew Head',
          });

          // Members rows
          if (team.members && team.members.length > 0) {
            team.members.forEach((m) => {
              rows.push({
                'Branch Name': site.name,
                'Branch Location': site.location,
                'Branch Map Link': branchMapLink,
                'Branch Type': branchTypeLabel,
                'Parent Branch': parentBranchLabel,
                'Supervisor / Manager': displaySupervisorName,
                'Supervisor Phone': site.contactNumber,
                'Assigned Staff Admins': siteUsers.map((u) => `${u.fullName} (${u.role})`).join('; ') || 'None',
                'Team Name': team.teamName,
                'Team Leader': team.teamLeaderName,
                'Leader ID/NIC': team.teamLeaderIdNumber || 'N/A',
                'Member Name': m.name,
                'Member ID/NIC': m.idNumber,
                'Member Role': m.role || 'Field Crew Member',
              });
            });
          }
        });
      }
    });

    const filename = `Branch_and_Teams_Roster_${selectedSiteId === 'all' ? 'All_Branches' : 'Branch'}`;
    exportToCsv(filename, rows);
  };

  const handlePrint = async () => {
    const filename = `Branch_Directory_Report_${selectedSiteId === 'all' ? 'All_Branches' : 'Branch'}`;
    await printHtmlElement('branch-directory-printable-area', filename);
  };

  const handleDownloadPdf = async () => {
    const filename = `Branch_Directory_Report_${selectedSiteId === 'all' ? 'All_Branches' : 'Branch'}`;
    await downloadElementAsPdf('branch-directory-printable-area', filename);
  };

  const selectedSite = activeSites.find((s) => s.id === selectedSiteId);

  return (
    <div id="branch-directory-printable-area" className="space-y-6">
      {/* Top Banner / Header (Screen View) */}
      <div className="relative bg-gradient-to-r from-slate-900 via-emerald-950 to-slate-900 text-white rounded-2xl border border-slate-800 shadow-sm p-6 sm:p-7 overflow-hidden no-print">
        <div className="absolute top-0 right-0 -mt-10 -mr-10 w-72 h-72 rounded-full bg-emerald-500/10 blur-3xl pointer-events-none" />
        <div className="absolute bottom-0 left-1/4 -mb-10 w-64 h-64 rounded-full bg-indigo-500/10 blur-3xl pointer-events-none" />

        <div className="relative z-10 flex flex-col 2xl:flex-row items-start 2xl:items-center justify-between gap-5">
          <div className="space-y-1.5 min-w-0 max-w-2xl">
            <div className="inline-flex flex-wrap items-center gap-x-2 gap-y-0.5 px-3 py-1 rounded-full bg-emerald-500/15 text-emerald-300 border border-emerald-500/30 text-[11px] font-bold tracking-wider uppercase max-w-full">
              <span>Organization Hierarchy & Workforce</span>
              <span aria-hidden="true" className="text-emerald-400/50">·</span>
              <span className="text-emerald-200 font-semibold">Branch Supervisors, Teams & Member NICs</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight flex items-center gap-2.5">
              <Building2 className="w-6 h-6 text-emerald-400 shrink-0" />
              <span>Branch Staff & Field Teams Directory</span>
            </h1>
            <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
              Inspect registered company branches, assigned branch managers and supervisors, field teams, and complete team members with verified ID/NIC numbers. Select any branch below to view its full personnel and print official reports.
            </p>
          </div>

          {/* Action Buttons */}
          <div className="flex flex-wrap items-center gap-2.5 w-full 2xl:w-auto justify-start 2xl:justify-end">
            <label
              className={`inline-flex items-center gap-1.5 px-3 py-2.5 rounded-full border text-xs font-bold cursor-pointer select-none transition-colors ${
                offDigitalSignature
                  ? 'bg-rose-500/20 border-rose-400 text-rose-200'
                  : 'bg-white/10 hover:bg-white/20 border-white/20 text-slate-200'
              }`}
              title="Hide digital signatures when printing directory report and leave blank hand-sign space"
            >
              <input
                type="checkbox"
                checked={offDigitalSignature}
                onChange={(e) => setOffDigitalSignature(e.target.checked)}
                className="rounded border-slate-400 text-rose-500 focus:ring-rose-500"
              />
              <PenTool className="w-3.5 h-3.5 shrink-0" />
              <span>Off Digital Signature</span>
            </label>
            {activeSites.some((s) => hasSiteMapCoordinates(s)) && (
              <SplitActionButton
                tone="sky"
                icon={MapPin}
                onClick={() => setShowAllBranchesMapModal(true)}
              >
                View All on Map
              </SplitActionButton>
            )}
            <SplitActionButton
              tone="ice"
              icon={FileSpreadsheet}
              onClick={handleExportCsv}
            >
              Export Members (Excel)
            </SplitActionButton>
            <SplitActionButton
              tone="emerald"
              icon={Printer}
              onClick={handlePrint}
            >
              Print Directory Report
            </SplitActionButton>
            <SplitActionButton
              tone="lime"
              icon={Download}
              onClick={handleDownloadPdf}
            >
              Download PDF
            </SplitActionButton>
          </div>
        </div>

        {/* Global KPI Strip */}
        <div className="relative z-10 grid grid-cols-1 sm:grid-cols-3 gap-3.5 mt-6 pt-5 border-t border-slate-800/80">
          <div className="p-3.5 rounded-xl bg-slate-950/60 backdrop-blur-md border border-slate-800 flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-emerald-500/20 text-emerald-300 flex items-center justify-center shrink-0">
              <Building2 className="w-5 h-5" />
            </div>
            <div>
              <div className="text-xs text-slate-400 font-medium">Registered Branches & Yards</div>
              <div className="text-xl font-black text-white font-mono tabular-nums">
                {formatNumber(totalBranchesCount)} <span className="text-xs font-normal text-slate-400">Locations</span>
              </div>
            </div>
          </div>

          <div className="p-3.5 rounded-xl bg-slate-950/60 backdrop-blur-md border border-slate-800 flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-blue-500/20 text-blue-300 flex items-center justify-center shrink-0">
              <Users2 className="w-5 h-5" />
            </div>
            <div>
              <div className="text-xs text-slate-400 font-medium">Active Field Work Teams</div>
              <div className="text-xl font-black text-sky-300 font-mono tabular-nums">
                {formatNumber(totalTeamsCount)} <span className="text-xs font-normal text-slate-400">Teams</span>
              </div>
            </div>
          </div>

          <div className="p-3.5 rounded-xl bg-slate-950/60 backdrop-blur-md border border-slate-800 flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-amber-500/20 text-amber-300 flex items-center justify-center shrink-0">
              <IdCard className="w-5 h-5" />
            </div>
            <div>
              <div className="text-xs text-slate-400 font-medium">Total Field Workforce</div>
              <div className="text-xl font-black text-amber-300 font-mono tabular-nums">
                {formatNumber(totalWorkforceCount)} <span className="text-xs font-normal text-slate-400">Personnel</span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* SELECT SITE Panel (Matches Branch Stock's Color-Coded Regional -> Sub-Site Flow Design) */}
      <div className="bg-white rounded-2xl border border-slate-200/90 p-4 shadow-2xs space-y-3.5 no-print">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 pb-3 border-b border-slate-100">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-7 h-7 rounded-lg bg-slate-900 text-emerald-400 flex items-center justify-center shadow-2xs shrink-0">
              <MapPin className="w-3.5 h-3.5" />
            </div>
            <div className="min-w-0">
              <h2 className="text-xs sm:text-sm font-black tracking-wider uppercase text-slate-900">
                SELECT SITE
              </h2>
              <p className="text-[11px] text-slate-500 font-medium truncate">
                Main warehouse, regional sites &amp; color-matched linked sub-sites arranged in operational order
              </p>
            </div>
          </div>

          <div className="flex flex-wrap sm:flex-nowrap items-center gap-2.5 w-full md:w-auto">
            {/* Live Search Input */}
            <div className="relative flex-1 md:w-72">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                placeholder="Search branch, supervisor, team or NIC..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full pl-9 pr-8 py-1.5 bg-slate-50 hover:bg-white focus:bg-white border border-slate-300 rounded-xl text-xs font-semibold text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-slate-900 transition-all shadow-2xs"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 text-xs font-bold p-0.5 cursor-pointer"
                  title="Clear Search"
                >
                  ✕
                </button>
              )}
            </div>

            <span className="px-2.5 py-1.5 rounded-full bg-slate-100 text-slate-700 border border-slate-200 text-[11px] font-bold tabular-nums shrink-0">
              {activeSites.length} Active Branch{activeSites.length === 1 ? '' : 'es'}
            </span>
          </div>
        </div>

        {(() => {
          const HQ_PALETTE = {
            clusterWrap:
              'bg-gradient-to-r from-slate-100/90 via-slate-50/60 to-cyan-50/35 border-slate-200/95',
            arrowColor: 'sky' as ClusterArrowColor,
            regIdle: 'bg-white text-slate-900 border-slate-300 hover:bg-slate-50',
            regActive:
              'bg-slate-900 text-white border-slate-950 shadow-sm ring-2 ring-slate-700/25',
            regIconIdle: 'text-slate-600',
            regBadgeIdle: 'bg-slate-100 text-slate-700 border-slate-200',
            regBadgeActive: 'bg-slate-700 text-white border-slate-600',
            subIdle:
              'bg-gradient-to-r from-sky-100/65 to-sky-50/40 text-sky-950 border-sky-200 hover:from-sky-100 hover:to-sky-50/80',
            subActive:
              'bg-sky-600 text-white border-sky-700 shadow-sm ring-2 ring-sky-500/25',
            subIconIdle: 'text-sky-600',
            subBadgeIdle: 'bg-white/85 text-sky-900 border-sky-200',
            subBadgeActive: 'bg-sky-500 text-white border-sky-400',
          };

          const CLUSTER_PALETTES = [
            {
              clusterWrap:
                'bg-gradient-to-r from-emerald-50/90 via-emerald-50/45 to-teal-50/35 border-emerald-200/90',
              arrowColor: 'emerald' as ClusterArrowColor,
              regIdle: 'bg-white text-emerald-950 border-emerald-300 hover:bg-emerald-50',
              regActive:
                'bg-emerald-700 text-white border-emerald-800 shadow-sm ring-2 ring-emerald-500/30',
              regIconIdle: 'text-emerald-600',
              regBadgeIdle: 'bg-emerald-100 text-emerald-800 border-emerald-200',
              regBadgeActive: 'bg-emerald-600 text-white border-emerald-500',
              subIdle:
                'bg-gradient-to-r from-emerald-100/65 to-emerald-50/40 text-emerald-950 border-emerald-200 hover:from-emerald-100 hover:to-emerald-50/80',
              subActive:
                'bg-emerald-600 text-white border-emerald-700 shadow-sm ring-2 ring-emerald-500/25',
              subIconIdle: 'text-emerald-600',
              subBadgeIdle: 'bg-white/85 text-emerald-800 border-emerald-200',
              subBadgeActive: 'bg-emerald-500 text-white border-emerald-400',
            },
            {
              clusterWrap:
                'bg-gradient-to-r from-indigo-50/90 via-indigo-50/45 to-blue-50/35 border-indigo-200/90',
              arrowColor: 'indigo' as ClusterArrowColor,
              regIdle: 'bg-white text-indigo-950 border-indigo-300 hover:bg-indigo-50',
              regActive:
                'bg-indigo-700 text-white border-indigo-800 shadow-sm ring-2 ring-indigo-500/30',
              regIconIdle: 'text-indigo-600',
              regBadgeIdle: 'bg-indigo-100 text-indigo-800 border-indigo-200',
              regBadgeActive: 'bg-indigo-600 text-white border-indigo-500',
              subIdle:
                'bg-gradient-to-r from-indigo-100/65 to-indigo-50/40 text-indigo-950 border-indigo-200 hover:from-indigo-100 hover:to-indigo-50/80',
              subActive:
                'bg-indigo-600 text-white border-indigo-700 shadow-sm ring-2 ring-indigo-500/25',
              subIconIdle: 'text-indigo-600',
              subBadgeIdle: 'bg-white/85 text-indigo-800 border-indigo-200',
              subBadgeActive: 'bg-indigo-500 text-white border-indigo-400',
            },
            {
              clusterWrap:
                'bg-gradient-to-r from-violet-50/90 via-violet-50/45 to-purple-50/35 border-violet-200/90',
              arrowColor: 'violet' as ClusterArrowColor,
              regIdle: 'bg-white text-violet-950 border-violet-300 hover:bg-violet-50',
              regActive:
                'bg-violet-700 text-white border-violet-800 shadow-sm ring-2 ring-violet-500/30',
              regIconIdle: 'text-violet-600',
              regBadgeIdle: 'bg-violet-100 text-violet-800 border-violet-200',
              regBadgeActive: 'bg-violet-600 text-white border-violet-500',
              subIdle:
                'bg-gradient-to-r from-violet-100/65 to-violet-50/40 text-violet-950 border-violet-200 hover:from-violet-100 hover:to-violet-50/80',
              subActive:
                'bg-violet-600 text-white border-violet-700 shadow-sm ring-2 ring-violet-500/25',
              subIconIdle: 'text-violet-600',
              subBadgeIdle: 'bg-white/85 text-violet-800 border-violet-200',
              subBadgeActive: 'bg-violet-500 text-white border-violet-400',
            },
            {
              clusterWrap:
                'bg-gradient-to-r from-amber-50/90 via-amber-50/45 to-orange-50/35 border-amber-200/90',
              arrowColor: 'amber' as ClusterArrowColor,
              regIdle: 'bg-white text-amber-950 border-amber-300 hover:bg-amber-50',
              regActive:
                'bg-amber-700 text-white border-amber-800 shadow-sm ring-2 ring-amber-500/30',
              regIconIdle: 'text-amber-600',
              regBadgeIdle: 'bg-amber-100 text-amber-900 border-amber-200',
              regBadgeActive: 'bg-amber-600 text-white border-amber-500',
              subIdle:
                'bg-gradient-to-r from-amber-100/65 to-amber-50/40 text-amber-950 border-amber-200 hover:from-amber-100 hover:to-amber-50/80',
              subActive:
                'bg-amber-600 text-white border-amber-700 shadow-sm ring-2 ring-amber-500/25',
              subIconIdle: 'text-amber-600',
              subBadgeIdle: 'bg-white/85 text-amber-900 border-amber-200',
              subBadgeActive: 'bg-amber-500 text-white border-amber-400',
            },
            {
              clusterWrap:
                'bg-gradient-to-r from-sky-50/90 via-sky-50/45 to-cyan-50/35 border-sky-200/90',
              arrowColor: 'sky' as ClusterArrowColor,
              regIdle: 'bg-white text-sky-950 border-sky-300 hover:bg-sky-50',
              regActive:
                'bg-sky-700 text-white border-sky-800 shadow-sm ring-2 ring-sky-500/30',
              regIconIdle: 'text-sky-600',
              regBadgeIdle: 'bg-sky-100 text-sky-900 border-sky-200',
              regBadgeActive: 'bg-sky-600 text-white border-sky-500',
              subIdle:
                'bg-gradient-to-r from-sky-100/65 to-sky-50/40 text-sky-950 border-sky-200 hover:from-sky-100 hover:to-sky-50/80',
              subActive:
                'bg-sky-600 text-white border-sky-700 shadow-sm ring-2 ring-sky-500/25',
              subIconIdle: 'text-sky-600',
              subBadgeIdle: 'bg-white/85 text-sky-900 border-sky-200',
              subBadgeActive: 'bg-sky-500 text-white border-sky-400',
            },
            {
              clusterWrap:
                'bg-gradient-to-r from-rose-50/90 via-rose-50/45 to-pink-50/35 border-rose-200/90',
              arrowColor: 'rose' as ClusterArrowColor,
              regIdle: 'bg-white text-rose-950 border-rose-300 hover:bg-rose-50',
              regActive:
                'bg-rose-700 text-white border-rose-800 shadow-sm ring-2 ring-rose-500/30',
              regIconIdle: 'text-rose-600',
              regBadgeIdle: 'bg-rose-100 text-rose-900 border-rose-200',
              regBadgeActive: 'bg-rose-600 text-white border-rose-500',
              subIdle:
                'bg-gradient-to-r from-rose-100/65 to-rose-50/40 text-rose-950 border-rose-200 hover:from-rose-100 hover:to-rose-50/80',
              subActive:
                'bg-rose-600 text-white border-rose-700 shadow-sm ring-2 ring-rose-500/25',
              subIconIdle: 'text-rose-600',
              subBadgeIdle: 'bg-white/85 text-rose-900 border-rose-200',
              subBadgeActive: 'bg-rose-500 text-white border-rose-400',
            },
          ];

          const topBranches = orderedActiveSites.filter((s) => !isSubSite(s));
          const topBranchIds = new Set(topBranches.map((s) => s.id));
          const orphanSubSites = orderedActiveSites.filter(
            (s) => isSubSite(s) && (!s.parentSiteId || !topBranchIds.has(s.parentSiteId))
          );

          let regionalColorCounter = 0;

          return (
            <div className="flex flex-wrap items-start gap-3">
              {/* All Branches Scope Card */}
              <div className="rounded-2xl border p-2.5 bg-gradient-to-r from-slate-100/80 to-slate-50/60 border-slate-200/90 inline-flex items-start">
                <button
                  type="button"
                  onClick={() => setSelectedSiteId('all')}
                  className={`px-3.5 py-2 text-xs font-extrabold rounded-xl border transition-all cursor-pointer flex items-center gap-2 shrink-0 ${
                    selectedSiteId === 'all'
                      ? 'bg-slate-900 text-white border-slate-950 shadow-sm ring-2 ring-slate-900/25'
                      : 'bg-white text-slate-800 border-slate-300 hover:bg-slate-50'
                  }`}
                >
                  <Layers
                    className={`w-3.5 h-3.5 shrink-0 ${
                      selectedSiteId === 'all' ? 'text-emerald-400' : 'text-slate-500'
                    }`}
                  />
                  <span className="whitespace-nowrap">All Branches</span>
                  <span
                    className={`px-1.5 py-0.5 rounded-md text-[10px] font-black tabular-nums border ${
                      selectedSiteId === 'all'
                        ? 'bg-slate-700 text-white border-slate-600'
                        : 'bg-slate-100 text-slate-700 border-slate-200'
                    }`}
                  >
                    {activeSites.length}
                  </span>
                </button>
              </div>

              {/* Main Warehouse + Regional Branches with Linked Sub-Sites */}
              {topBranches.map((reg) => {
                const palette = reg.isMainWarehouse
                  ? HQ_PALETTE
                  : CLUSTER_PALETTES[regionalColorCounter++ % CLUSTER_PALETTES.length];
                const childSubs = orderedActiveSites.filter(
                  (s) => isSubSite(s) && s.parentSiteId === reg.id
                );
                const isRegSelected = selectedSiteId === reg.id;
                const regTeamCount = activeTeams.filter((t) => t.assignedSiteId === reg.id).length;

                return (
                  <div
                    key={reg.id}
                    className={`rounded-2xl border p-2.5 transition-all ${palette.clusterWrap} ${
                      childSubs.length > 0
                        ? 'flex flex-col sm:flex-row items-start gap-2'
                        : 'inline-flex items-start'
                    }`}
                  >
                    {/* Regional / HQ Site Button */}
                    <button
                      type="button"
                      onClick={() => setSelectedSiteId(reg.id)}
                      className={`px-3.5 py-2 text-xs font-extrabold rounded-xl border transition-all cursor-pointer flex items-center gap-2 shrink-0 ${
                        isRegSelected ? palette.regActive : palette.regIdle
                      }`}
                    >
                      <Building2
                        className={`w-3.5 h-3.5 shrink-0 ${
                          isRegSelected ? 'text-white' : palette.regIconIdle
                        }`}
                      />
                      <span className="whitespace-nowrap">{reg.name}</span>
                      <span
                        className={`px-1.5 py-0.5 rounded-md text-[9px] font-black uppercase border ${
                          isRegSelected ? palette.regBadgeActive : palette.regBadgeIdle
                        }`}
                      >
                        {reg.isMainWarehouse ? 'HQ' : 'Regional'}
                      </span>
                      <span
                        className={`px-1.5 py-0.5 rounded-md text-[10px] font-mono font-bold tabular-nums ${
                          isRegSelected ? 'bg-black/20 text-white' : 'bg-slate-100/90 text-slate-700'
                        }`}
                        title={`${regTeamCount} active team${regTeamCount === 1 ? '' : 's'}`}
                      >
                        {regTeamCount}
                      </span>
                    </button>

                    {/* Linked Sub-Sites via Horizontal & Downward ClusterFlowArrows */}
                    {childSubs.length > 0 && (
                      <div className="flex items-start gap-2 pl-2 sm:pl-0">
                        <div
                          className="h-[34px] flex items-center shrink-0 px-0.5"
                          aria-hidden="true"
                          title={`Sub-sites under ${reg.name}`}
                        >
                          <ClusterFlowArrow
                            color={palette.arrowColor}
                            direction="right"
                            className="w-7 h-[22px]"
                          />
                        </div>

                        <div className="flex flex-col items-stretch">
                          {childSubs.map((sub, subIdx) => {
                            const isSubSelected = selectedSiteId === sub.id;
                            const subTeamCount = activeTeams.filter(
                              (t) => t.assignedSiteId === sub.id
                            ).length;
                            return (
                              <React.Fragment key={sub.id}>
                                {subIdx > 0 && (
                                  <div
                                    className="flex items-center justify-center py-1"
                                    aria-hidden="true"
                                  >
                                    <ClusterFlowArrow
                                      color={palette.arrowColor}
                                      direction="down"
                                      className="w-5 h-4"
                                    />
                                  </div>
                                )}
                                <button
                                  type="button"
                                  onClick={() => setSelectedSiteId(sub.id)}
                                  className={`px-3 py-2 text-xs font-bold rounded-xl border transition-all cursor-pointer flex items-center justify-between gap-2 ${
                                    isSubSelected ? palette.subActive : palette.subIdle
                                  }`}
                                >
                                  <div className="flex items-center gap-1.5 min-w-0">
                                    <Building2
                                      className={`w-3.5 h-3.5 shrink-0 ${
                                        isSubSelected ? 'text-white' : palette.subIconIdle
                                      }`}
                                    />
                                    <span className="truncate whitespace-nowrap">{sub.name}</span>
                                  </div>
                                  <div className="flex items-center gap-1.5 shrink-0">
                                    <span
                                      className={`px-1.5 py-0.5 rounded-md text-[9px] font-black uppercase border ${
                                        isSubSelected
                                          ? palette.subBadgeActive
                                          : palette.subBadgeIdle
                                      }`}
                                    >
                                      Sub {subIdx + 1}
                                    </span>
                                    <span
                                      className={`px-1.5 py-0.5 rounded-md text-[10px] font-mono font-bold tabular-nums ${
                                        isSubSelected
                                          ? 'bg-black/20 text-white'
                                          : 'bg-white/80 text-slate-700'
                                      }`}
                                      title={`${subTeamCount} active team${subTeamCount === 1 ? '' : 's'}`}
                                    >
                                      {subTeamCount}
                                    </span>
                                  </div>
                                </button>
                              </React.Fragment>
                            );
                          })}
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}

              {/* Fallback for any orphan sub-sites */}
              {orphanSubSites.map((sub) => {
                const subParent = getParentSite(sub, activeSites);
                const isSubSelected = selectedSiteId === sub.id;
                const subTeamCount = activeTeams.filter((t) => t.assignedSiteId === sub.id).length;
                return (
                  <div
                    key={sub.id}
                    className="rounded-2xl border p-2.5 bg-sky-50/75 border-sky-200/90 inline-flex items-start"
                  >
                    <button
                      type="button"
                      onClick={() => setSelectedSiteId(sub.id)}
                      className={`px-3.5 py-2 text-xs font-bold rounded-xl border transition-all cursor-pointer flex items-center gap-2 ${
                        isSubSelected
                          ? 'bg-sky-700 text-white border-sky-800 shadow-xs ring-2 ring-sky-600/25'
                          : 'bg-white text-sky-950 border-sky-300 hover:bg-sky-50'
                      }`}
                    >
                      <Building2
                        className={`w-3.5 h-3.5 ${isSubSelected ? 'text-white' : 'text-sky-600'}`}
                      />
                      <span>↳ {sub.name}</span>
                      <span
                        className={`px-1.5 py-0.5 rounded text-[9px] font-extrabold uppercase ${
                          isSubSelected
                            ? 'bg-sky-600 text-white'
                            : 'bg-sky-100 text-sky-800 border border-sky-300'
                        }`}
                      >
                        Sub ({subParent?.name || sub.parentSiteName || 'Parent'})
                      </span>
                      <span
                        className={`px-1.5 py-0.5 rounded-md text-[10px] font-mono font-bold tabular-nums ${
                          isSubSelected ? 'bg-black/20 text-white' : 'bg-slate-100 text-slate-700'
                        }`}
                      >
                        {subTeamCount}
                      </span>
                    </button>
                  </div>
                );
              })}
            </div>
          );
        })()}
      </div>

      {/* Interactive Organization & Field Teams Flow Diagram (Screen View) */}
      <CompanyStructureFlow
        sites={orderedActiveSites}
        teams={activeTeams}
        users={activeUsers}
        projectTypes={projectTypes}
        selectedSiteId={selectedSiteId}
        themeId={config?.glassTone}
        showFlow={showHierarchyFlow}
        onToggleShowFlow={() => setShowHierarchyFlow((prev) => !prev)}
        onInspectSite={(site) => setInspectedSiteId(site.id)}
        onInspectSupervisor={(site, matchedUser) => {
          if (matchedUser) {
            setHistoryModalState({ mode: 'user', userId: matchedUser.id });
          } else {
            setHistoryModalState({ mode: 'site', siteId: site.id });
          }
        }}
        onInspectTeam={(teamId) => setTeamModalState({ teamId, tab: 'details' })}
      />

      {/* Printable Report Header (Shown only during Print) */}
      <div className="hidden print:block mb-6 border-b-2 border-slate-800 pb-4">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-black text-slate-900 uppercase tracking-tight">
              {config.companyName || 'Company Workspace'}
            </h1>
            <div className="text-xs text-slate-600 font-semibold mt-0.5">
              Official Branch Organization Hierarchy &amp; Field Personnel Directory
            </div>
            <div className="text-[11px] text-slate-500 mt-1">
              {config.address && <span>{config.address} · </span>}
              {config.phone && <span>Tel: {config.phone} · </span>}
              {config.email && <span>Email: {config.email}</span>}
            </div>
            {resolveHqMapUrl(config, activeSites) && (
              <div className="text-[10px] text-blue-700 mt-0.5 break-all">
                HQ Map: <a href={resolveHqMapUrl(config, activeSites)} target="_blank" rel="noopener noreferrer" className="underline">{resolveHqMapUrl(config, activeSites)}</a>
              </div>
            )}
          </div>
          <div className="text-right text-xs text-slate-600 font-mono">
            <div>Report Date: {formatDateTime(new Date().toISOString())}</div>
            <div className="font-bold text-slate-900 mt-0.5">
              Scope: {selectedSiteId === 'all' ? 'All Registered Branches' : selectedSite?.name}
            </div>
          </div>
        </div>
      </div>

      {/* Main Content: Branches List (Hierarchically Grouped with Arrow Tree Connectors) */}
      {branchData.length === 0 ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-12 text-center shadow-xs">
          <Building2 className="w-12 h-12 text-slate-300 mx-auto mb-3" />
          <h3 className="text-base font-bold text-slate-800">No matching branch or team records found</h3>
          <p className="text-xs text-slate-500 mt-1 max-w-md mx-auto">
            {searchQuery
              ? `No branch, supervisor, team leader, or crew member matched "${searchQuery}". Try a different keyword.`
              : 'No branches or teams are currently registered in this workspace.'}
          </p>
          {onNavigate && (
            <button
              type="button"
              onClick={() => onNavigate('registrations')}
              className="mt-4 px-4 py-2 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl text-xs font-bold transition inline-flex items-center gap-1.5 shadow-xs cursor-pointer"
            >
              <span>Open Master Registrations</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      ) : (() => {
        const visibleIds = new Set(branchData.map((d) => d.site.id));
        const topEntries = branchData.filter(
          ({ site }) => !isSubSite(site) || !site.parentSiteId || !visibleIds.has(site.parentSiteId)
        );
        const hqEntryName = activeSites.find((s) => s.isMainWarehouse)?.name || 'Central HQ';

        const renderBranchCard = (
          entry: (typeof branchData)[number],
          isNestedSub = false
        ) => {
          const { site, siteUsers, displaySupervisorName, teams, allSiteTeamsCount, totalPersonnel } = entry;
          const parentSiteObj = isSubSite(site) ? getParentSite(site, activeSites) : undefined;
          const subSitesForReg = !isSubSite(site) ? getChildSubSites(site.id, activeSites) : [];
          return (
            <div
              key={site.id}
              id={`branch-roster-${site.id}`}
              className={`rounded-2xl border shadow-sm overflow-hidden break-inside-avoid ${
                isNestedSub
                  ? 'bg-white border-sky-300/90'
                  : 'bg-white border-slate-200'
              }`}
            >
              {/* Standalone Sub-Site Breadcrumb Chain (shown when parent card isn't above it) */}
              {isSubSite(site) && !isNestedSub && (
                <div className="px-5 py-2 bg-sky-50/80 border-b border-sky-200/80 flex flex-wrap items-center gap-1.5 text-[11px] font-bold text-sky-900">
                  <span className="text-slate-500">{hqEntryName}</span>
                  <ArrowRight className="w-3 h-3 text-slate-400" />
                  <span className="text-blue-800">{parentSiteObj?.name || site.parentSiteName || 'Regional Branch'}</span>
                  <ArrowRight className="w-3 h-3 text-sky-600" />
                  <span className="text-sky-800">{site.name} (Sub-Site)</span>
                </div>
              )}

              {/* Branch Header Banner */}
              <div
                className={`${isNestedSub ? 'p-4' : 'p-5'} border-b flex flex-col md:flex-row md:items-center justify-between gap-4 ${
                  isNestedSub
                    ? 'border-sky-200/80 bg-gradient-to-r from-sky-50/70 via-white to-slate-50/70'
                    : 'border-slate-200 bg-gradient-to-r from-slate-50 via-white to-slate-50'
                }`}
              >
                <div className="space-y-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-xs font-black uppercase tracking-wider text-slate-900 flex items-center gap-1.5">
                      <Building2 className={`w-4 h-4 ${isSubSite(site) ? 'text-sky-600' : 'text-emerald-600'}`} />
                      <span>{isSubSite(site) ? `↳ ${site.name}` : site.name}</span>
                    </span>
                    {site.isMainWarehouse ? (
                      <span className="px-2.5 py-0.5 rounded-full text-[10px] font-extrabold bg-emerald-100 text-emerald-800 border border-emerald-300">
                        Central Main Yard (HQ)
                      </span>
                    ) : isSubSite(site) ? (
                      <span className="px-2.5 py-0.5 rounded-full text-[10px] font-extrabold bg-sky-100 text-sky-900 border border-sky-300">
                        Sub-Site Branch (Under {getParentSite(site, activeSites)?.name || site.parentSiteName || 'Parent Branch'})
                      </span>
                    ) : (
                      <>
                        <span className="px-2.5 py-0.5 rounded-full text-[10px] font-extrabold bg-blue-100 text-blue-800 border border-blue-300">
                          Regional Site Branch
                        </span>
                        {subSitesForReg.length > 0 && (
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-sky-50 text-sky-800 border border-sky-200">
                            {subSitesForReg.length} Sub-Site{subSitesForReg.length === 1 ? '' : 's'}
                          </span>
                        )}
                      </>
                    )}
                  </div>
                  <div className="flex items-center gap-3 text-xs text-slate-600 flex-wrap">
                    <span className="flex items-center gap-1">
                      <MapPin className="w-3.5 h-3.5 text-slate-400" />
                      <span>{site.location || 'Central Facility'}</span>
                    </span>
                    {hasSiteMapCoordinates(site) && (
                      <button
                        type="button"
                        onClick={() => setMapViewerSite(site)}
                        className="no-print inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-blue-50 hover:bg-blue-100 text-blue-700 border border-blue-200 text-[11px] font-bold transition-colors cursor-pointer"
                      >
                        <MapPin className="w-3 h-3" />
                        <span>View on Map</span>
                      </button>
                    )}
                    <span className="text-slate-300">·</span>
                    <span className="flex items-center gap-1">
                      <Phone className="w-3.5 h-3.5 text-slate-400" />
                      <span className="font-mono">{site.contactNumber || 'No Direct Phone'}</span>
                    </span>
                  </div>
                  {resolveSiteMapUrl(site) && (
                    <div className="hidden print:block text-[10px] text-blue-700 break-all">
                      Map Location:{' '}
                      <a
                        href={resolveSiteMapUrl(site)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="underline"
                      >
                        {resolveSiteMapUrl(site)}
                      </a>
                    </div>
                  )}
                </div>

                {/* Supervisor & Personnel Summary Pill */}
                <div className="flex items-center gap-4 text-xs shrink-0 bg-white border border-slate-200/90 rounded-xl px-4 py-2.5 shadow-2xs">
                  <div>
                    <div className="text-[10px] uppercase font-bold text-slate-500">Branch Supervisor</div>
                    <div className="font-bold text-slate-900 flex items-center gap-1.5 mt-0.5">
                      <UserCheck className="w-3.5 h-3.5 text-emerald-600" />
                      <button
                        type="button"
                        onClick={() => {
                          const rawSup = (site.supervisorName || '').trim();
                          const matchedSup = activeUsers.find(
                            (u) =>
                              (site.supervisorUserId && u.id === site.supervisorUserId) ||
                              (rawSup &&
                                rawSup.toLowerCase() !== 'arthur vance' &&
                                rawSup.toLowerCase() !== 'unassigned' &&
                                u.fullName.trim().toLowerCase() === rawSup.toLowerCase())
                          ) || siteUsers[0];
                          if (matchedSup) {
                            setHistoryModalState({ mode: 'user', userId: matchedSup.id });
                          } else {
                            setHistoryModalState({ mode: 'site', siteId: site.id });
                          }
                        }}
                        className="hover:text-emerald-700 hover:underline text-left cursor-pointer"
                        title="Click to view Supervisor profile & site assignment history"
                      >
                        {displaySupervisorName}
                      </button>
                      <button
                        type="button"
                        onClick={() => setHistoryModalState({ mode: 'site', siteId: site.id })}
                        className="ml-1 inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-slate-100 hover:bg-emerald-50 text-[10px] font-bold text-slate-600 hover:text-emerald-700 border border-slate-200 no-print cursor-pointer transition-colors"
                        title="View Branch Supervisor & Staff History"
                      >
                        <History className="w-2.5 h-2.5" />
                        <span>History</span>
                      </button>
                    </div>
                  </div>
                  <div className="h-7 w-px bg-slate-200" />
                  <div>
                    <div className="text-[10px] uppercase font-bold text-slate-500">Teams / Personnel</div>
                    <div className="font-bold text-slate-900 font-mono mt-0.5">
                      {allSiteTeamsCount} teams · <span className="text-emerald-700">{totalPersonnel} crew</span>
                    </div>
                  </div>
                </div>
              </div>

              {/* Branch Management & Assigned System Staff */}
              <div className="px-5 py-3.5 bg-slate-50/70 border-b border-slate-100 text-xs">
                <div className="flex items-center justify-between gap-2 mb-2">
                  <div className="flex items-center gap-2 font-bold text-slate-800 text-[11px] uppercase tracking-wider">
                    <ShieldCheck className="w-3.5 h-3.5 text-blue-600" />
                    <span>Branch Management & Assigned System Personnel ({siteUsers.length})</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setHistoryModalState({ mode: 'site', siteId: site.id })}
                    className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-700 hover:text-emerald-900 no-print cursor-pointer"
                  >
                    <History className="w-3 h-3" />
                    <span>Branch Supervisor History</span>
                  </button>
                </div>
                {siteUsers.length === 0 ? (
                  <div className="text-slate-400 text-[11px] italic py-1">
                    No registered system users assigned to this branch yet.
                  </div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                    {/* Registered System Users assigned to this branch */}
                    {siteUsers.map((user) => {
                      const uHistory = getUserCompleteSiteAssignmentHistory(user, activeSites);
                      const prevCount = uHistory.filter((h) => h.status !== 'Active').length;
                      const currentActiveRec = uHistory.find(
                        (h) => h.siteId === site.id && h.status === 'Active'
                      );
                      return (
                        <div
                          key={user.id}
                          className="p-2.5 rounded-lg bg-white border border-slate-200 shadow-2xs flex items-center justify-between gap-2"
                        >
                          <div className="min-w-0 flex-1">
                            <div className="font-bold text-slate-900 truncate">{user.fullName}</div>
                            <div className="text-[10px] text-slate-500 font-medium truncate">
                              @{user.username} · {user.role}
                            </div>
                            <div className="text-[10px] text-slate-400 font-mono tabular-nums mt-0.5 truncate">
                              {currentActiveRec?.startDate ? `Since ${formatDate(currentActiveRec.startDate)}` : ''}
                              {prevCount > 0 ? ` · ${prevCount} prev site${prevCount === 1 ? '' : 's'}` : ''}
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() => setHistoryModalState({ mode: 'user', userId: user.id })}
                            className="px-2 py-1 rounded text-[10px] font-bold bg-slate-100 hover:bg-emerald-50 text-slate-700 hover:text-emerald-700 border border-slate-200 whitespace-nowrap shrink-0 inline-flex items-center gap-1 no-print cursor-pointer transition-colors"
                            title="View user site assignment history (Start & End Dates)"
                          >
                            <History className="w-3 h-3" />
                            <span>History ({uHistory.length})</span>
                          </button>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Teams & Complete Member Rosters */}
              <div className="p-5">
                <div className="flex items-center justify-between mb-4">
                  <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
                    <div className="flex items-center gap-2">
                      <Users2 className="w-4 h-4 text-slate-700" />
                      <h3 className="font-bold text-slate-900 text-sm">
                        Assigned Field Teams ({teams.length})
                      </h3>
                    </div>
                    {teams.length > 0 && (() => {
                      const secCounts = teams.reduce<Record<string, number>>((acc, t) => {
                        const secName = projectTypes.find((pt) => pt.id === t.projectTypeId)?.name || t.projectTypeName || 'General';
                        acc[secName] = (acc[secName] || 0) + 1;
                        return acc;
                      }, {});
                      const entries = Object.entries(secCounts);
                      return entries.length > 0 ? (
                        <div className="text-[11px] font-medium text-slate-500 flex flex-wrap items-center gap-1.5">
                          {entries.map(([secName, cnt], sIdx) => (
                            <React.Fragment key={secName}>
                              {sIdx > 0 && <span aria-hidden="true">·</span>}
                              <span>
                                {secName}: <strong className="font-mono tabular-nums text-slate-700">{cnt}</strong>
                              </span>
                            </React.Fragment>
                          ))}
                        </div>
                      ) : null;
                    })()}
                  </div>
                  {onNavigate && (
                    <button
                      type="button"
                      onClick={() => onNavigate('teams')}
                      className="text-xs text-emerald-700 hover:text-emerald-900 font-bold transition no-print cursor-pointer"
                    >
                      {isCentralAdmin ? '+ Manage Teams in Registrations →' : 'View Teams Registry →'}
                    </button>
                  )}
                </div>

                {teams.length === 0 ? (
                  <div className="p-6 text-center rounded-xl bg-slate-50 border border-dashed border-slate-200 text-slate-400 text-xs">
                    No active teams currently based at {site.name}.
                  </div>
                ) : (
                  <div className="space-y-4">
                    {teams.map((team) => {
                      const membersList = team.members || [];
                      const actualCrewCount = membersList.length > 0 ? membersList.length + 1 : team.crewSize;
                      const isTemp = team.assignmentStatus === 'Temporary';
                      const initialBase = getTeamInitialBaseSite(team, activeSites);
                      const isAtInitialBase = team.assignedSiteId === initialBase.siteId;
                      const isAwayFromHomeBase = isTeamAwayFromInitialBase(team, activeSites);
                      const cleanBaseName = extractBaseTeamName(team.teamName, team.baseTeamName);
                      const canManageThisSiteTeam = canUserTransferTeamAtCurrentSite(
                        currentUser,
                        team,
                        activeSites
                      );
                      const prevSiteId = team.pendingClearanceSiteId || team.previousSiteId;
                      const prevSiteObj = prevSiteId ? activeSites.find((st) => st.id === prevSiteId) : undefined;
                      const prevSiteName =
                        team.pendingClearanceSiteName || team.previousSiteName || prevSiteObj?.name;
                      const prevSitePendingUnits = prevSiteId
                        ? getTeamSiteInHandStock(team.id, prevSiteId).totalUnitsHeld
                        : 0;
                      const completeHistory = getTeamCompleteAssignmentHistory(team, activeSites);

                      return (
                        <div
                          key={team.id}
                          className={`rounded-xl border bg-white overflow-hidden shadow-2xs hover:shadow-xs transition-all ${
                            isTemp ? 'border-amber-400 ring-1 ring-amber-400/40' : 'border-slate-200'
                          }`}
                        >
                          {/* Team Summary Bar */}
                          <div
                            className={`p-4 border-b flex flex-col lg:flex-row lg:items-center justify-between gap-3 ${
                              isTemp
                                ? 'bg-amber-50/70 border-amber-200'
                                : 'bg-slate-50/80 border-slate-200'
                            }`}
                          >
                            <div className="space-y-1.5">
                              <div className="flex items-center gap-2 flex-wrap">
                                <span className="font-bold text-slate-900 text-sm">
                                  {isAtInitialBase ? cleanBaseName : team.teamName}
                                </span>
                                {(() => {
                                  const secObj = projectTypes.find((pt) => pt.id === team.projectTypeId);
                                  const secName = secObj?.name || team.projectTypeName;
                                  return secName ? (
                                    <span className="px-2 py-0.5 rounded-md text-[10px] font-extrabold bg-teal-50 text-teal-800 border border-teal-200">
                                      {secObj?.code ? `[${secObj.code}] ` : ''}{secName}
                                    </span>
                                  ) : null;
                                })()}
                                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-blue-100 text-blue-800 font-mono">
                                  {actualCrewCount} Personnel Total
                                </span>
                                {isTemp ? (
                                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md text-[11px] font-extrabold bg-amber-500/20 text-amber-950 border border-amber-500/50">
                                    <Clock className="w-3 h-3 text-amber-700" />
                                    {getTemporaryAssignmentBadgeLabel(site.name)}
                                  </span>
                                ) : (
                                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-bold bg-emerald-100 text-emerald-800 border border-emerald-200">
                                    <CheckCircle2 className="w-3 h-3" />
                                    Permanent Assignment
                                    {!isAtInitialBase && team.previousSiteName ? ` · Ref: ${team.previousSiteName}` : ''}
                                  </span>
                                )}
                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-bold bg-sky-100 text-sky-900 border border-sky-200">
                                  <Home className="w-3 h-3 text-sky-700" />
                                  Initial Base: {initialBase.siteName}
                                </span>
                              </div>
                              <div className="text-xs text-slate-500 flex flex-wrap items-center gap-x-3 gap-y-1">
                                <span>
                                  Phone:{' '}
                                  <strong className="text-slate-700 font-mono">{team.contactPhone || 'N/A'}</strong>
                                </span>
                                <span className="text-slate-300">·</span>
                                <span>
                                  Current Base:{' '}
                                  <strong className="text-slate-700">
                                    {isTemp ? getTemporaryAssignmentBadgeLabel(site.name) : site.name}
                                  </strong>
                                </span>
                                {!isAtInitialBase && prevSiteName && (
                                  <>
                                    <span className="text-slate-300">·</span>
                                    <span>
                                      Previous Site: <strong className="text-slate-800">{prevSiteName}</strong>
                                    </span>
                                  </>
                                )}
                              </div>

                              {/* All Assigned Sites History Pills & Officer Responsibility */}
                              <div className="space-y-1 pt-1">
                                <div className="flex flex-wrap items-center gap-1.5">
                                  <span className="text-[10px] font-bold text-slate-500 flex items-center gap-1 mr-1">
                                    <History className="w-3 h-3 text-emerald-600" />
                                    Assigned Sites ({completeHistory.length}):
                                  </span>
                                  {completeHistory.map((h) => {
                                    const isCurrent = h.status === 'Active';
                                    return (
                                      <span
                                        key={h.id}
                                        onClick={() => setTeamModalState({ teamId: team.id, tab: 'details' })}
                                        className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-bold border cursor-pointer ${
                                          isCurrent
                                            ? h.assignmentType === 'Temporary'
                                              ? 'bg-amber-100 text-amber-900 border-amber-300'
                                              : 'bg-emerald-100 text-emerald-900 border-emerald-300'
                                            : 'bg-white text-slate-600 border-slate-200'
                                        }`}
                                      >
                                        <span>{h.siteName}</span>
                                        <span className="opacity-75">
                                          ({h.assignmentType}
                                          {isCurrent ? ' • Active' : ''})
                                        </span>
                                      </span>
                                    );
                                  })}
                                  {!canManageThisSiteTeam && (
                                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-bold bg-slate-100 text-slate-600 border border-slate-200">
                                      <Lock className="w-2.5 h-2.5" />
                                      <span>View-Only</span>
                                    </span>
                                  )}
                                </div>
                                {(() => {
                                  const latestRec = completeHistory[completeHistory.length - 1];
                                  if (!latestRec) return null;
                                  const isTransfer =
                                    completeHistory.length > 1 || Boolean(latestRec.previousSiteId);
                                  if (!isTransfer && !latestRec.assignedBy) return null;
                                  return (
                                    <div className="text-[10px] text-slate-600 flex flex-wrap items-center gap-1">
                                      <UserCheck className="w-3 h-3 text-amber-700 shrink-0" />
                                      <span>
                                        {isTransfer ? 'Transferred By:' : 'Registered By:'}{' '}
                                        <strong className="text-slate-800">
                                          {latestRec.assignedBy || 'System Super Admin'}
                                        </strong>
                                        {latestRec.assignedBySiteName ? ` (${latestRec.assignedBySiteName})` : ''}
                                        {isTransfer ? ' — Site Officer Responsibility' : ''}
                                      </span>
                                    </div>
                                  );
                                })()}
                              </div>

                              {/* Pending Stock Alert or Permanent Promotion Action for Temporary Teams */}
                              {isTemp && (
                                <div className="pt-1 no-print">
                                  {isAtInitialBase ? (
                                    canManageThisSiteTeam && (
                                      <div className="inline-flex flex-wrap items-center gap-2 bg-white/90 border border-emerald-300 px-2.5 py-1.5 rounded-lg">
                                        <span className="text-[11px] font-semibold text-emerald-900">
                                          Back at Initial Base ({initialBase.siteName}) — Ready to restore original Permanent name &ldquo;{cleanBaseName}&rdquo;
                                        </span>
                                        <button
                                          type="button"
                                          onClick={() => {
                                            const res = returnTeamToInitialSite(team.id, undefined, true);
                                            setToastMsg(res.message);
                                            setTimeout(() => setToastMsg(null), 4000);
                                          }}
                                          className="px-2.5 py-1 rounded-md bg-emerald-600 hover:bg-emerald-500 text-white text-[11px] font-extrabold transition flex items-center gap-1 cursor-pointer"
                                        >
                                          <Home className="w-3 h-3" />
                                          <span>Restore Permanent ({cleanBaseName})</span>
                                        </button>
                                      </div>
                                    )
                                  ) : prevSitePendingUnits > 0 ? (
                                    <div className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-rose-800 bg-rose-50 border border-rose-200 px-2.5 py-1 rounded-lg">
                                      <AlertTriangle className="w-3.5 h-3.5 text-rose-600 shrink-0" />
                                      <span>
                                        {formatNumber(prevSitePendingUnits)} Units pending clearance on{' '}
                                        <strong>{prevSiteName || 'Previous Site'}</strong> before permanent promotion.
                                      </span>
                                    </div>
                                  ) : (
                                    canManageThisSiteTeam && (
                                      <div className="inline-flex flex-wrap items-center gap-2 bg-white/90 border border-amber-300 px-2.5 py-1.5 rounded-lg">
                                        <span className="text-[11px] font-semibold text-amber-900">
                                          {prevSiteName
                                            ? `0 Pending Stock on ${prevSiteName} — Ready for Permanent Confirmation`
                                            : 'Ready for Permanent Confirmation'}
                                        </span>
                                        <button
                                          type="button"
                                          onClick={() => {
                                            const res = promoteTeamAssignmentToPermanent(team.id);
                                            setToastMsg(res.message);
                                            setTimeout(() => setToastMsg(null), 4000);
                                          }}
                                          className="px-2.5 py-1 rounded-md bg-emerald-600 hover:bg-emerald-500 text-white text-[11px] font-extrabold transition flex items-center gap-1 cursor-pointer"
                                        >
                                          <CheckCircle2 className="w-3 h-3" />
                                          <span>
                                            Confirm Permanent{prevSiteName ? ` (Ref: ${prevSiteName})` : ''}
                                          </span>
                                        </button>
                                      </div>
                                    )
                                  )}
                                </div>
                              )}
                            </div>

                            <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                              {/* Action Buttons */}
                              <div className="flex flex-wrap items-center gap-1.5 no-print">
                                <button
                                  type="button"
                                  onClick={() => setTeamModalState({ teamId: team.id, tab: 'details' })}
                                  className="px-2.5 py-1.5 rounded-lg bg-white hover:bg-slate-100 text-slate-700 border border-slate-200 text-[11px] font-bold transition flex items-center gap-1 cursor-pointer shadow-2xs"
                                >
                                  <History className="w-3.5 h-3.5 text-emerald-600" />
                                  <span>Site History & Details</span>
                                </button>
                                {isAwayFromHomeBase && canManageThisSiteTeam && (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      const res = returnTeamToInitialSite(team.id);
                                      setToastMsg(res.message);
                                      setTimeout(() => setToastMsg(null), 4500);
                                    }}
                                    className="px-2.5 py-1.5 rounded-lg bg-sky-600 hover:bg-sky-500 text-white border border-sky-700 text-[11px] font-extrabold transition flex items-center gap-1 cursor-pointer shadow-2xs"
                                    title={`Return "${cleanBaseName}" back to Initial Base Site (${initialBase.siteName})`}
                                  >
                                    <RotateCcw className="w-3.5 h-3.5" />
                                    <span>Return to Initial Site ({initialBase.siteName})</span>
                                  </button>
                                )}
                                {canManageThisSiteTeam && (
                                  <button
                                    type="button"
                                    onClick={() => setTeamModalState({ teamId: team.id, tab: 'transfer' })}
                                    className="px-2.5 py-1.5 rounded-lg bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-300 text-[11px] font-extrabold transition flex items-center gap-1 cursor-pointer shadow-2xs"
                                  >
                                    <ArrowRightLeft className="w-3.5 h-3.5 text-amber-700" />
                                    <span>Transfer Site</span>
                                  </button>
                                )}
                              </div>

                              {/* Team Leader Profile Pill */}
                              <div className="bg-white border border-slate-200/90 rounded-xl p-2.5 flex items-center gap-3 shadow-2xs">
                                <div className="w-8 h-8 rounded-lg bg-emerald-600 text-white flex items-center justify-center font-bold text-xs shrink-0">
                                  {team.teamLeaderName.charAt(0).toUpperCase()}
                                </div>
                                <div className="text-xs">
                                  <div className="text-[10px] uppercase font-bold text-slate-500">Team Leader</div>
                                  <div className="font-bold text-slate-900">{team.teamLeaderName}</div>
                                  <div className="text-[11px] font-mono text-emerald-700 font-semibold">
                                    ID / NIC: {team.teamLeaderIdNumber || 'Not Specified'}
                                  </div>
                                </div>
                              </div>
                            </div>
                          </div>

                          {/* Member Roster Table */}
                          <div className="overflow-x-auto">
                            <table className="w-full text-xs text-left">
                              <thead className="bg-slate-100/70 text-slate-700 font-bold border-b border-slate-200 text-[11px]">
                                <tr>
                                  <th className="py-2 px-3 w-10 text-center">#</th>
                                  <th className="py-2 px-3">Personnel Name</th>
                                  <th className="py-2 px-3">NIC / Worker ID Number</th>
                                  <th className="py-2 px-3">Role / Designation</th>
                                  <th className="py-2 px-3">Contact Phone</th>
                                  <th className="py-2 px-3 text-right">Status</th>
                                </tr>
                              </thead>
                              <tbody className="divide-y divide-slate-100">
                                {/* Leader Row */}
                                <tr className="bg-emerald-50/30 font-semibold">
                                  <td className="py-2 px-3 text-center font-mono text-slate-500">1</td>
                                  <td className="py-2 px-3 text-slate-900 flex items-center gap-1.5">
                                    <UserCheck className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                                    <span>{team.teamLeaderName}</span>
                                    <span className="text-[9px] font-black uppercase bg-emerald-100 text-emerald-800 px-1.5 py-0.2 rounded">
                                      Leader
                                    </span>
                                  </td>
                                  <td className="py-2 px-3 font-mono font-bold text-slate-900">
                                    {team.teamLeaderIdNumber || (
                                      <span className="text-slate-400 font-normal italic">Pending ID</span>
                                    )}
                                  </td>
                                  <td className="py-2 px-3 text-emerald-800 font-bold">Team Leader / Head of Crew</td>
                                  <td className="py-2 px-3 font-mono text-slate-600">{team.contactPhone || '—'}</td>
                                  <td className="py-2 px-3 text-right">
                                    <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-emerald-100 text-emerald-800">
                                      Active In-Duty
                                    </span>
                                  </td>
                                </tr>

                                {/* Member Rows */}
                                {membersList.length > 0 ? (
                                  membersList.map((member, mIdx) => (
                                    <tr key={member.id || mIdx} className="hover:bg-slate-50/60">
                                      <td className="py-2 px-3 text-center font-mono text-slate-400">{mIdx + 2}</td>
                                      <td className="py-2 px-3 text-slate-900 font-medium">
                                        <div className="flex items-center gap-1.5">
                                          <User className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                                          <span>{member.name}</span>
                                        </div>
                                      </td>
                                      <td className="py-2 px-3 font-mono font-bold text-slate-900">
                                        {member.idNumber || '—'}
                                      </td>
                                      <td className="py-2 px-3 text-slate-600">
                                        {member.role || 'Field Technician'}
                                      </td>
                                      <td className="py-2 px-3 font-mono text-slate-500">
                                        {member.phone || team.contactPhone || '—'}
                                      </td>
                                      <td className="py-2 px-3 text-right">
                                        <span className="px-2 py-0.5 rounded text-[10px] font-semibold bg-slate-100 text-slate-700">
                                          Verified Member
                                        </span>
                                      </td>
                                    </tr>
                                  ))
                                ) : (
                                  <tr>
                                    <td colSpan={6} className="py-3 px-3 text-center text-slate-500 bg-slate-50/30">
                                      <div className="flex items-center justify-center gap-1.5 text-slate-600">
                                        <span>Total crew size: <strong>{team.crewSize} members</strong>.</span>
                                        <span className="text-slate-400">·</span>
                                        <span className="text-slate-500">Individual member names & ID numbers can be registered in <strong>Master Registrations → Teams</strong>.</span>
                                      </div>
                                    </td>
                                  </tr>
                                )}
                              </tbody>
                            </table>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          );
        };

        return (
          <div className="space-y-6">
            {topEntries.map((entry) => {
              const childSubEntries = !isSubSite(entry.site)
                ? branchData.filter((d) => isSubSite(d.site) && d.site.parentSiteId === entry.site.id)
                : [];

              if (childSubEntries.length === 0) {
                return renderBranchCard(entry, false);
              }

              return (
                <div key={`group-${entry.site.id}`} className="space-y-0">
                  {renderBranchCard(entry, false)}

                  {/* Linked Sub-Site Branches Connected via Visual Arrow Tree */}
                  <div className="relative pl-6 sm:pl-10 pt-3.5 space-y-4">
                    <div
                      className="absolute left-3 sm:left-5 top-0 bottom-6 w-0.5 bg-gradient-to-b from-emerald-500/70 via-sky-400 to-sky-300 rounded-full"
                      aria-hidden="true"
                    />

                    {/* Tree Flow Label */}
                    <div className="relative flex items-center gap-2">
                      <span
                        className="absolute -left-3 sm:-left-5 top-1/2 -translate-y-1/2 w-3 sm:w-5 h-0.5 bg-sky-400"
                        aria-hidden="true"
                      />
                      <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-sky-50 border border-sky-200 text-[11px] font-bold text-sky-900 shadow-2xs">
                        <ArrowDown className="w-3.5 h-3.5 text-sky-600 shrink-0" />
                        <span>
                          Linked Sub-Site Branch{childSubEntries.length === 1 ? '' : 'es'} Under{' '}
                          <strong>{entry.site.name}</strong> ({childSubEntries.length})
                        </span>
                      </div>
                    </div>

                    {childSubEntries.map((subEntry) => (
                      <div key={subEntry.site.id} className="relative">
                        <div
                          className="hidden sm:flex items-center absolute -left-5 top-7 w-5 text-sky-500"
                          aria-hidden="true"
                        >
                          <span className="flex-1 h-0.5 bg-sky-400" />
                          <ChevronRight className="w-3.5 h-3.5 -ml-1.5 shrink-0" />
                        </div>
                        {renderBranchCard(subEntry, true)}
                      </div>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        );
      })()}

      {/* Official Sign-Off Section (Printed on Report Bottom) */}
      {(() => {
        const prepSigner = resolveSignerInfo(
          digitalSignatures,
          activeTemplate?.preparedBy || currentUser?.fullName,
          'prepared',
          offDigitalSignature,
          currentUser?.fullName
        );
        const revSigner = resolveSignerInfo(
          digitalSignatures,
          activeTemplate?.reviewedBy || selectedSite?.supervisorName || currentUser?.fullName,
          'reviewed',
          offDigitalSignature,
          selectedSite?.supervisorName || currentUser?.fullName
        );
        const apprSigner = resolveSignerInfo(
          digitalSignatures,
          activeTemplate?.approvedBy || currentUser?.fullName,
          'approved',
          offDigitalSignature,
          currentUser?.fullName
        );
        return (
          <div className="hidden print:block print-keep-together avoid-break mt-12 pt-8 border-t-2 border-slate-300 break-inside-avoid">
            <div className="grid grid-cols-3 gap-8 text-center text-xs">
              <div>
                {prepSigner.signature ? (
                  <div className="h-14 flex items-end justify-center pb-1 border-b border-slate-400">
                    <img
                      src={prepSigner.signature.signatureDataUrl}
                      alt="Prepared Signature"
                      className="max-h-12 max-w-[140px] object-contain mix-blend-multiply"
                    />
                  </div>
                ) : (
                  <div className="h-16 flex items-end justify-center pb-1 border-b border-dashed border-slate-400 text-[11px] text-slate-400 italic">
                    Hand Signature
                  </div>
                )}
                {prepSigner.displayName && (
                  <div className="font-extrabold text-slate-950 text-[13px] mt-1.5">{prepSigner.displayName}</div>
                )}
                <div className="font-bold text-slate-800 mt-0.5">Prepared By</div>
                <div className="text-[11px] text-slate-500">Branch Operations Officer</div>
                <div className="text-[11px] text-slate-500 font-mono mt-0.5">Date: ________________</div>
              </div>
              <div>
                {revSigner.signature ? (
                  <div className="h-14 flex items-end justify-center pb-1 border-b border-slate-400">
                    <img
                      src={revSigner.signature.signatureDataUrl}
                      alt="Verified Signature"
                      className="max-h-12 max-w-[140px] object-contain mix-blend-multiply"
                    />
                  </div>
                ) : (
                  <div className="h-16 flex items-end justify-center pb-1 border-b border-dashed border-slate-400 text-[11px] text-slate-400 italic">
                    Hand Signature
                  </div>
                )}
                {revSigner.displayName && (
                  <div className="font-extrabold text-slate-950 text-[13px] mt-1.5">{revSigner.displayName}</div>
                )}
                <div className="font-bold text-slate-800 mt-0.5">Branch Manager / Supervisor</div>
                <div className="text-[11px] text-slate-500">Site Branch Verification</div>
                <div className="text-[11px] text-slate-500 font-mono mt-0.5">Date: ________________</div>
              </div>
              <div>
                {apprSigner.signature ? (
                  <div className="h-14 flex items-end justify-center pb-1 border-b border-slate-400">
                    <img
                      src={apprSigner.signature.signatureDataUrl}
                      alt="Approved Signature"
                      className="max-h-12 max-w-[140px] object-contain mix-blend-multiply"
                    />
                  </div>
                ) : (
                  <div className="h-16 flex items-end justify-center pb-1 border-b border-dashed border-slate-400 text-[11px] text-slate-400 italic">
                    Hand Signature &amp; Stamp
                  </div>
                )}
                {apprSigner.displayName && (
                  <div className="font-extrabold text-slate-950 text-[13px] mt-1.5">{apprSigner.displayName}</div>
                )}
                <div className="font-bold text-slate-800 mt-0.5">Central Operations Super Admin</div>
                <div className="text-[11px] text-slate-500">Headquarters Audit Approval</div>
                <div className="text-[11px] text-slate-500 font-mono mt-0.5">Date: ________________</div>
              </div>
            </div>
          </div>
        );
      })()}

      {/* Toast Notification */}
      {toastMsg && (
        <div className="fixed bottom-5 right-5 z-50 bg-slate-900 text-white px-4 py-3 rounded-xl shadow-xl border border-emerald-500/40 flex items-center gap-2.5 text-xs font-bold animate-in fade-in slide-in-from-bottom-3">
          <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
          <span>{toastMsg}</span>
        </div>
      )}

      {/* Team Site Transfer & Complete Assigned Sites History Modal */}
      {teamModalState && (() => {
        const liveTeam = activeTeams.find((t) => t.id === teamModalState.teamId) || null;
        return (
          <TeamTransferAndDetailsModal
            isOpen={Boolean(liveTeam)}
            team={liveTeam}
            initialTab={teamModalState.tab}
            onClose={() => setTeamModalState(null)}
          />
        );
      })()}

      {/* Branch / Sub-Site / HQ Quick Details Modal */}
      {inspectedSiteId && (() => {
        const inspectedSite = activeSites.find((s) => s.id === inspectedSiteId) || null;
        return (
          <SiteDetailsModal
            isOpen={Boolean(inspectedSite)}
            site={inspectedSite}
            sites={activeSites}
            teams={activeTeams}
            users={activeUsers}
            projectTypes={projectTypes}
            onClose={() => setInspectedSiteId(null)}
            onSelectSiteInModal={(nextSite) => setInspectedSiteId(nextSite.id)}
            onInspectSupervisor={(targetSite, matchedUser) => {
              if (matchedUser) {
                setHistoryModalState({ mode: 'user', userId: matchedUser.id });
              } else {
                setHistoryModalState({ mode: 'site', siteId: targetSite.id });
              }
            }}
            onInspectUserHistory={(userId) =>
              setHistoryModalState({ mode: 'user', userId })
            }
            onInspectSiteHistory={(siteId) =>
              setHistoryModalState({ mode: 'site', siteId })
            }
            onInspectTeam={(teamId) => setTeamModalState({ teamId, tab: 'details' })}
            onFocusSiteInDirectory={(siteId) => {
              setInspectedSiteId(null);
              setSelectedSiteId(siteId);
              setTimeout(() => {
                const el = document.getElementById(`branch-roster-${siteId}`);
                if (el) {
                  el.scrollIntoView({ behavior: 'smooth', block: 'start' });
                }
              }, 80);
            }}
            onViewOnMap={(targetSite) => {
              setInspectedSiteId(null);
              setMapViewerSite(targetSite);
            }}
          />
        );
      })()}

      <BranchMapViewerModal
        isOpen={Boolean(mapViewerSite) || showAllBranchesMapModal}
        onClose={() => {
          setMapViewerSite(null);
          setShowAllBranchesMapModal(false);
        }}
        sites={activeSites}
        focusSite={mapViewerSite}
      />

      {/* User / Supervisor / Branch Site Assignment History Modal */}
      {historyModalState && (() => {
        const targetUser =
          historyModalState.mode === 'user'
            ? activeUsers.find((u) => u.id === historyModalState.userId) || null
            : null;
        const targetSite =
          historyModalState.mode === 'site'
            ? activeSites.find((s) => s.id === historyModalState.siteId) || null
            : null;
        return (
          <UserSiteHistoryModal
            isOpen={Boolean(targetUser || targetSite)}
            onClose={() => setHistoryModalState(null)}
            mode={historyModalState.mode}
            user={targetUser}
            site={targetSite}
            sites={activeSites}
            users={activeUsers}
            teams={activeTeams}
          />
        );
      })()}
    </div>
  );
};
