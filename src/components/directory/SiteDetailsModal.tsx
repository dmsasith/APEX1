import React from 'react';
import {
  ArrowRight,
  Building2,
  ChevronRight,
  History,
  IdCard,
  MapPin,
  Phone,
  ShieldCheck,
  UserCheck,
  Users2,
  Warehouse,
  X,
} from 'lucide-react';
import {
  Site,
  Team,
  User as AppUser,
  getChildSubSites,
  getParentSite,
  isSubSite,
  isUserAssignedToSite,
} from '../../types';
import { formatDate } from '../../utils/exportUtils';
import { extractBaseTeamName } from '../../utils/teamAssignmentUtils';
import { hasSiteMapCoordinates, resolveSiteMapUrl } from '../../utils/googleMapsUtils';

interface SiteDetailsModalProps {
  isOpen: boolean;
  site: Site | null;
  sites: Site[];
  teams: Team[];
  users: AppUser[];
  projectTypes: Array<{ id: string; name: string; code?: string }>;
  onClose: () => void;
  onSelectSiteInModal: (site: Site) => void;
  onInspectSupervisor: (site: Site, matchedUser?: AppUser) => void;
  onInspectUserHistory: (userId: string) => void;
  onInspectSiteHistory: (siteId: string) => void;
  onInspectTeam: (teamId: string) => void;
  onFocusSiteInDirectory: (siteId: string) => void;
  onViewOnMap?: (site: Site) => void;
}

export const SiteDetailsModal: React.FC<SiteDetailsModalProps> = ({
  isOpen,
  site,
  sites,
  teams,
  users,
  projectTypes,
  onClose,
  onSelectSiteInModal,
  onInspectSupervisor,
  onInspectUserHistory,
  onInspectSiteHistory,
  onInspectTeam,
  onFocusSiteInDirectory,
  onViewOnMap,
}) => {
  if (!isOpen || !site) return null;

  const isSub = isSubSite(site);
  const parentSite = isSub ? getParentSite(site, sites) : undefined;
  const subSites = !isSub && !site.isMainWarehouse
    ? getChildSubSites(site.id, sites)
    : site.isMainWarehouse
    ? sites.filter((s) => !s.isMainWarehouse && !isSubSite(s))
    : [];

  const siteTeams = teams.filter((t) => t.assignedSiteId === site.id);
  const siteUsers = users.filter((u) => isUserAssignedToSite(u, site, sites));

  const rawSup = (site.supervisorName || '').trim();
  const matchedSupUser = users.find(
    (u) =>
      (site.supervisorUserId && u.id === site.supervisorUserId) ||
      (rawSup &&
        rawSup.toLowerCase() !== 'arthur vance' &&
        rawSup.toLowerCase() !== 'unassigned' &&
        u.fullName.trim().toLowerCase() === rawSup.toLowerCase())
  );
  const resolvedSupUser = matchedSupUser || siteUsers[0];
  const displaySupervisorName =
    matchedSupUser?.fullName ||
    siteUsers[0]?.fullName ||
    (rawSup && rawSup.toLowerCase() !== 'arthur vance' && rawSup.toLowerCase() !== 'unassigned'
      ? rawSup
      : 'Unassigned');

  const totalPersonnel = siteTeams.reduce((sum, t) => {
    const count = t.members && t.members.length > 0 ? t.members.length + 1 : t.crewSize;
    return sum + count;
  }, 0);

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/60 flex items-center justify-center p-4 backdrop-blur-md animate-in fade-in duration-150">
      <div className="bg-white rounded-2xl shadow-2xl max-w-3xl w-full border border-slate-200 max-h-[90vh] flex flex-col overflow-hidden animate-in zoom-in-95 duration-150">
        {/* Header */}
        <div className="px-6 py-4 border-b border-slate-200 bg-slate-50/85 flex items-start justify-between gap-4 shrink-0">
          <div className="flex items-start gap-3 min-w-0">
            <div
              className={`w-11 h-11 rounded-xl text-white flex items-center justify-center shrink-0 shadow-sm ${
                site.isMainWarehouse
                  ? 'bg-emerald-600'
                  : isSub
                  ? 'bg-sky-600'
                  : 'bg-slate-900'
              }`}
            >
              {site.isMainWarehouse ? (
                <Warehouse className="w-5 h-5" />
              ) : (
                <Building2 className="w-5 h-5" />
              )}
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-bold text-slate-500">
                <span>
                  {site.isMainWarehouse
                    ? 'Tier 1 · Central Main Warehouse (HQ)'
                    : isSub
                    ? 'Tier 3 · Linked Sub-Site'
                    : 'Tier 2 · Regional Site Branch'}
                </span>
                {isSub && parentSite && (
                  <>
                    <span aria-hidden="true">·</span>
                    <button
                      type="button"
                      onClick={() => onSelectSiteInModal(parentSite)}
                      className="text-sky-700 hover:underline font-extrabold cursor-pointer"
                    >
                      Under {parentSite.name}
                    </button>
                  </>
                )}
              </div>
              <h3 className="text-lg font-extrabold text-slate-900 truncate mt-0.5">
                {site.name}
              </h3>
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-600 mt-1">
                <span className="inline-flex items-center gap-1">
                  <MapPin className="w-3.5 h-3.5 text-slate-400" />
                  <span>{site.location || 'Standard Location'}</span>
                </span>
                {hasSiteMapCoordinates(site) && onViewOnMap && (
                  <button
                    type="button"
                    onClick={() => onViewOnMap(site)}
                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-blue-50 hover:bg-blue-100 text-blue-700 border border-blue-200 text-[11px] font-bold transition-colors cursor-pointer"
                  >
                    <MapPin className="w-3 h-3" />
                    <span>View on Map</span>
                  </button>
                )}
                {!onViewOnMap && resolveSiteMapUrl(site) && (
                  <a
                    href={resolveSiteMapUrl(site)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-blue-50 hover:bg-blue-100 text-blue-700 border border-blue-200 text-[11px] font-bold transition-colors"
                  >
                    <MapPin className="w-3 h-3" />
                    <span>View on Map</span>
                  </a>
                )}
                <span className="text-slate-300">·</span>
                <span className="inline-flex items-center gap-1 font-mono">
                  <Phone className="w-3.5 h-3.5 text-slate-400" />
                  <span>{site.contactNumber || 'No Direct Phone'}</span>
                </span>
                {site.createdAt && (
                  <>
                    <span className="text-slate-300">·</span>
                    <span className="text-[11px] font-mono tabular-nums text-slate-500">
                      Registered {formatDate(site.createdAt)}
                    </span>
                  </>
                )}
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-slate-800 rounded-lg hover:bg-slate-200/70 cursor-pointer shrink-0"
            aria-label="Close site details modal"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto p-6 space-y-5">
          {/* Supervisor & Summary Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <button
              type="button"
              onClick={() => onInspectSupervisor(site, resolvedSupUser)}
              className="p-3.5 rounded-xl bg-emerald-50/70 hover:bg-emerald-50 border border-emerald-200 hover:border-emerald-400 text-left flex items-center justify-between gap-3 transition-colors cursor-pointer group"
            >
              <div className="min-w-0">
                <div className="text-[10px] font-extrabold uppercase tracking-wider text-emerald-700">
                  Branch Supervisor / In-Charge
                </div>
                <div className="text-sm font-extrabold text-slate-900 flex items-center gap-1.5 mt-0.5 truncate">
                  <UserCheck className="w-4 h-4 text-emerald-600 shrink-0" />
                  <span className="truncate">{displaySupervisorName}</span>
                </div>
                <div className="text-[11px] text-slate-600 mt-0.5 truncate">
                  {resolvedSupUser
                    ? `@${resolvedSupUser.username} · ${resolvedSupUser.role}`
                    : 'Click to inspect supervisor timeline'}
                </div>
              </div>
              <ChevronRight className="w-4 h-4 text-emerald-700 group-hover:translate-x-0.5 transition-transform shrink-0" />
            </button>

            <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-between gap-3">
              <div>
                <div className="text-[10px] font-extrabold uppercase tracking-wider text-slate-500">
                  Workforce Snapshot
                </div>
                <div className="text-sm font-extrabold text-slate-900 font-mono tabular-nums mt-0.5">
                  {siteTeams.length} Team{siteTeams.length === 1 ? '' : 's'} · {totalPersonnel} Crew
                </div>
                <div className="text-[11px] text-slate-500 mt-0.5 font-mono tabular-nums">
                  {siteUsers.length} Registered Staff Admin{siteUsers.length === 1 ? '' : 's'}
                </div>
              </div>
              <IdCard className="w-6 h-6 text-slate-400 shrink-0" />
            </div>
          </div>

          {/* Linked Child Sites / Sub-Sites */}
          {subSites.length > 0 && (
            <div className="space-y-2">
              <div className="text-xs font-extrabold text-slate-800 uppercase tracking-wider flex items-center gap-1.5">
                <Building2 className="w-3.5 h-3.5 text-sky-600" />
                <span>
                  {site.isMainWarehouse
                    ? `Overseen Regional Branches (${subSites.length})`
                    : `Linked Sub-Sites (${subSites.length})`}
                </span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {subSites.map((child) => {
                  const childTeamsCount = teams.filter((t) => t.assignedSiteId === child.id).length;
                  return (
                    <button
                      key={child.id}
                      type="button"
                      onClick={() => onSelectSiteInModal(child)}
                      className="p-3 rounded-xl bg-sky-50/70 hover:bg-sky-100/70 border border-sky-200 hover:border-sky-400 text-left flex items-center justify-between gap-2 transition-colors cursor-pointer"
                    >
                      <div className="min-w-0">
                        <div className="text-xs font-extrabold text-slate-900 truncate">
                          {child.name}
                        </div>
                        <div className="text-[11px] text-slate-600 truncate">
                          Sup: {child.supervisorName || 'Unassigned'} · {childTeamsCount} team{childTeamsCount === 1 ? '' : 's'}
                        </div>
                      </div>
                      <ChevronRight className="w-4 h-4 text-sky-600 shrink-0" />
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Assigned System Personnel */}
          <div className="space-y-2">
            <div className="text-xs font-extrabold text-slate-800 uppercase tracking-wider flex items-center gap-1.5">
              <ShieldCheck className="w-3.5 h-3.5 text-blue-600" />
              <span>Assigned System Staff ({siteUsers.length})</span>
            </div>
            {siteUsers.length === 0 ? (
              <div className="p-3 rounded-xl bg-slate-50 border border-dashed border-slate-200 text-xs text-slate-400 italic">
                No registered system users assigned to this branch yet.
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {siteUsers.map((usr) => (
                  <button
                    key={usr.id}
                    type="button"
                    onClick={() => onInspectUserHistory(usr.id)}
                    className="p-3 rounded-xl bg-white hover:bg-slate-50 border border-slate-200 hover:border-slate-300 text-left flex items-center justify-between gap-2 transition-colors cursor-pointer"
                  >
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-slate-900 truncate">{usr.fullName}</div>
                      <div className="text-[10px] text-slate-500 truncate">
                        @{usr.username} · {usr.role}
                      </div>
                    </div>
                    <span className="inline-flex items-center gap-1 text-[10px] font-bold text-emerald-700 shrink-0">
                      <History className="w-3 h-3" />
                      <span>History</span>
                    </span>
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Assigned Field Teams */}
          <div className="space-y-2">
            <div className="text-xs font-extrabold text-slate-800 uppercase tracking-wider flex items-center gap-1.5">
              <Users2 className="w-3.5 h-3.5 text-emerald-600" />
              <span>Field Teams at This Site ({siteTeams.length})</span>
            </div>
            {siteTeams.length === 0 ? (
              <div className="p-4 rounded-xl bg-slate-50 border border-dashed border-slate-200 text-center text-xs text-slate-400 italic">
                No field teams assigned to {site.name}.
              </div>
            ) : (
              <div className="space-y-2">
                {siteTeams.map((tm) => {
                  const secObj = projectTypes.find((pt) => pt.id === tm.projectTypeId);
                  const baseName = extractBaseTeamName(tm.teamName, tm.baseTeamName);
                  const crewCount = tm.members && tm.members.length > 0 ? tm.members.length + 1 : tm.crewSize;
                  return (
                    <button
                      key={tm.id}
                      type="button"
                      onClick={() => onInspectTeam(tm.id)}
                      className="w-full p-3 rounded-xl bg-white hover:bg-emerald-50/40 border border-slate-200 hover:border-emerald-400 text-left flex flex-wrap items-center justify-between gap-3 transition-colors cursor-pointer group"
                    >
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="text-xs font-extrabold text-slate-900">
                            {baseName}
                          </span>
                          {secObj?.code && (
                            <span className="px-1.5 py-0.5 rounded bg-teal-50 text-teal-800 border border-teal-200 text-[10px] font-mono font-bold">
                              {secObj.code}
                            </span>
                          )}
                          {tm.assignmentStatus === 'Temporary' && (
                            <span className="px-1.5 py-0.5 rounded bg-amber-100 text-amber-900 border border-amber-300 text-[10px] font-bold">
                              Temporary
                            </span>
                          )}
                        </div>
                        <div className="text-[11px] text-slate-600 mt-0.5">
                          Leader: <strong>{tm.teamLeaderName}</strong>
                          {tm.teamLeaderIdNumber ? ` (NIC: ${tm.teamLeaderIdNumber})` : ''} ·{' '}
                          <span className="font-mono tabular-nums">{crewCount} personnel</span>
                        </div>
                      </div>
                      <span className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-700 group-hover:translate-x-0.5 transition-transform shrink-0">
                        <span>Team Roster &amp; Stock</span>
                        <ArrowRight className="w-3.5 h-3.5" />
                      </span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* Footer */}
        <div className="px-6 py-3.5 border-t border-slate-200 bg-slate-50/85 flex flex-wrap items-center justify-between gap-2 shrink-0">
          <button
            type="button"
            onClick={() => onInspectSiteHistory(site.id)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white hover:bg-slate-100 text-slate-700 border border-slate-200 text-xs font-bold transition-colors cursor-pointer"
          >
            <History className="w-3.5 h-3.5 text-emerald-600" />
            <span>Supervisor Timeline</span>
          </button>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => onFocusSiteInDirectory(site.id)}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-extrabold transition-colors cursor-pointer shadow-xs"
            >
              <span>Focus Full Roster Below</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold transition-colors cursor-pointer"
            >
              Close
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
