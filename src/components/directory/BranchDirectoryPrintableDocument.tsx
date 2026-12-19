import React from 'react';
import {
  DigitalSignature,
  LetterheadTemplate,
  Site,
  SystemConfig,
  Team,
  User as AppUser,
  getParentSite,
  isSubSite,
} from '../../types';
import { formatDate, formatDateTime, formatNumber } from '../../utils/exportUtils';
import { resolveSignerInfo } from '../../utils/signatureUtils';
import {
  extractBaseTeamName,
  getTeamInitialBaseSite,
  getTemporaryAssignmentBadgeLabel,
  isTeamAwayFromInitialBase,
} from '../../utils/teamAssignmentUtils';
import { getUserCompleteSiteAssignmentHistory } from '../../utils/userAssignmentUtils';
import { resolveHqMapUrl, resolveSiteMapUrl } from '../../utils/googleMapsUtils';

export interface BranchDirectoryReportEntry {
  site: Site;
  siteUsers: AppUser[];
  displaySupervisorName: string;
  teams: Team[];
  allSiteTeamsCount: number;
  totalPersonnel: number;
}

interface BranchDirectoryPrintableDocumentProps {
  documentId?: string;
  config: SystemConfig;
  activeTemplate?: LetterheadTemplate | null;
  currentUser: AppUser;
  activeSites: Site[];
  branchData: BranchDirectoryReportEntry[];
  projectTypes: Array<{ id: string; name: string; code?: string }>;
  selectedSiteId: string;
  selectedSite?: Site;
  searchQuery?: string;
  digitalSignatures: DigitalSignature[];
  offDigitalSignature: boolean;
}

const deriveCompanyMonogram = (name?: string): string => {
  const words = (name || 'CO')
    .replace(/[^a-zA-Z0-9\s]/g, ' ')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (words.length === 0) return 'CO';
  if (words.length === 1) return words[0].slice(0, 3).toUpperCase();
  return words
    .slice(0, 3)
    .map((w) => w[0])
    .join('')
    .toUpperCase();
};

const formatRoleCompact = (role?: string): string => {
  if (!role) return 'Branch Staff';
  return role;
};

const getHierarchyCodeMap = (allSites: Site[]): Record<string, string> => {
  const map: Record<string, string> = {};
  const regionals = allSites.filter((s) => !s.isMainWarehouse && !isSubSite(s));

  allSites.forEach((s) => {
    if (s.isMainWarehouse) {
      map[s.id] = 'HQ';
    }
  });

  regionals.forEach((reg, idx) => {
    const regCode = String(idx + 1).padStart(2, '0');
    map[reg.id] = regCode;
    const subs = allSites.filter((s) => isSubSite(s) && s.parentSiteId === reg.id);
    subs.forEach((sub, subIdx) => {
      const suffix =
        String.fromCharCode(65 + (subIdx % 26)) +
        (subIdx >= 26 ? String(Math.floor(subIdx / 26)) : '');
      map[sub.id] = `${regCode}/${suffix}`;
    });
  });

  allSites.forEach((s) => {
    if (!map[s.id]) {
      map[s.id] = 'SUB';
    }
  });

  return map;
};

export const BranchDirectoryPrintableDocument: React.FC<BranchDirectoryPrintableDocumentProps> = ({
  documentId = 'branch-directory-official-document',
  config,
  activeTemplate,
  currentUser,
  activeSites,
  branchData,
  projectTypes,
  selectedSiteId,
  selectedSite,
  searchQuery,
  digitalSignatures,
  offDigitalSignature,
}) => {
  const companyName = (activeTemplate?.companyName || config.companyName || 'Company Workspace').trim();
  const companySubtitle = (
    activeTemplate?.subtitle ||
    'Official Branch Organization Hierarchy, Assigned Staff & Field Teams Directory'
  ).trim();
  const companyAddress = (activeTemplate?.address || config.address || '').trim();
  const companyTel = (activeTemplate?.tel || config.phone || '').trim();
  const companyEmail = (activeTemplate?.email || config.email || '').trim();
  const companyLogo =
    (activeTemplate?.logoType === 'image' && activeTemplate.logoImage) ||
    (config.logoType === 'image' && config.logoImage) ||
    '';
  const companyMonogram =
    (activeTemplate?.logoText || config.logoMonogram || deriveCompanyMonogram(companyName)).trim();
  const hqMapUrl = resolveHqMapUrl(config, activeSites);

  const issueNo = activeTemplate?.issueNo || '01';
  const revisionNo = activeTemplate?.revisionNo || '00';
  const generatedTimestamp = formatDateTime(new Date().toISOString());
  const scopeLabel =
    selectedSiteId === 'all'
      ? 'All Registered Branches'
      : selectedSite?.name || 'Selected Branch';

  const codeMap = getHierarchyCodeMap(activeSites);

  // Order entries cleanly: Central HQ -> Regional Branch -> its Sub-Sites -> Orphan Sub-Sites
  const orderedEntries: BranchDirectoryReportEntry[] = [];
  const addedIds = new Set<string>();
  const topEntries = branchData.filter((entry) => {
    if (!isSubSite(entry.site)) return true;
    const parentInScope = branchData.some((other) => other.site.id === entry.site.parentSiteId);
    return !parentInScope;
  });

  topEntries.forEach((entry) => {
    if (!addedIds.has(entry.site.id)) {
      orderedEntries.push(entry);
      addedIds.add(entry.site.id);
    }
    if (!isSubSite(entry.site)) {
      branchData
        .filter((d) => isSubSite(d.site) && d.site.parentSiteId === entry.site.id)
        .forEach((subEntry) => {
          if (!addedIds.has(subEntry.site.id)) {
            orderedEntries.push(subEntry);
            addedIds.add(subEntry.site.id);
          }
        });
    }
  });

  branchData.forEach((entry) => {
    if (!addedIds.has(entry.site.id)) {
      orderedEntries.push(entry);
      addedIds.add(entry.site.id);
    }
  });

  const totalBranchesInReport = orderedEntries.length;
  const totalSubSitesInReport = orderedEntries.filter((e) => isSubSite(e.site)).length;
  const uniqueStaffIds = new Set<string>();
  orderedEntries.forEach((e) => e.siteUsers.forEach((u) => uniqueStaffIds.add(u.id)));
  const totalTeamsInReport = orderedEntries.reduce((sum, e) => sum + e.teams.length, 0);
  const totalCrewInReport = orderedEntries.reduce((sum, e) => {
    return (
      sum +
      e.teams.reduce((tSum, tm) => {
        const count = tm.members && tm.members.length > 0 ? tm.members.length + 1 : tm.crewSize;
        return tSum + count;
      }, 0)
    );
  }, 0);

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

  const getBranchCategoryLabel = (site: Site): string => {
    if (site.isMainWarehouse) return 'Central HQ / Main Warehouse';
    if (isSubSite(site)) {
      const parent = getParentSite(site, activeSites);
      return `Sub-Site (Under ${parent?.name || site.parentSiteName || 'Regional Branch'})`;
    }
    return 'Regional Site Branch';
  };

  const getSupervisorSummaryText = (entry: BranchDirectoryReportEntry): string => {
    const names: string[] = [];
    const seen = new Set<string>();
    const primary = (entry.displaySupervisorName || '').trim();
    if (primary && primary.toLowerCase() !== 'unassigned') {
      names.push(primary);
      seen.add(primary.toLowerCase());
    }
    entry.siteUsers.forEach((u) => {
      const fn = (u.fullName || '').trim();
      if (fn && !seen.has(fn.toLowerCase())) {
        names.push(fn);
        seen.add(fn.toLowerCase());
      }
    });
    return names.length > 0 ? names.join(', ') : 'Unassigned';
  };

  return (
    <div
      id={documentId}
      className="hidden print:block bg-white text-slate-900 font-sans leading-normal"
      style={{
        width: '100%',
        maxWidth: '820px',
        margin: '0 auto',
        padding: '2px 4px 12px 4px',
        color: '#0f172a',
        backgroundColor: '#ffffff',
      }}
    >
      {/* ===================== ISO 9001 OFFICIAL LETTERHEAD HEADER ===================== */}
      <div className="print-keep-together avoid-break break-inside-avoid border-2 border-slate-900 bg-white mb-4">
        <div className="grid grid-cols-12 divide-x divide-slate-900">
          {/* Left: Company Logo / Monogram */}
          <div className="col-span-2 p-2.5 flex flex-col items-center justify-center bg-slate-50">
            {companyLogo ? (
              <img
                src={companyLogo}
                alt="Company Logo"
                className="max-h-12 max-w-full object-contain"
              />
            ) : (
              <div className="w-12 h-10 rounded bg-slate-900 text-white flex items-center justify-center text-xs font-black tracking-widest uppercase">
                {companyMonogram}
              </div>
            )}
            <span className="text-[9px] font-mono font-bold text-slate-600 uppercase mt-1.5 tracking-wider">
              ISO 9001:2015
            </span>
          </div>

          {/* Center: Company Name & Contact Info */}
          <div className="col-span-6 p-3 flex flex-col justify-center text-center">
            <h1 className="text-lg font-black tracking-tight uppercase text-slate-950 leading-tight">
              {companyName}
            </h1>
            <p className="text-[10.5px] leading-snug text-slate-600 font-medium mt-1">
              {companySubtitle}
            </p>
            {(companyAddress || companyTel || companyEmail) && (
              <div className="text-[10px] text-slate-800 font-semibold mt-1.5 pt-1.5 border-t border-slate-200 leading-relaxed">
                {companyAddress && <span>{companyAddress}</span>}
                {companyTel && (
                  <span>
                    {companyAddress ? '  |  ' : ''}Tel: <span className="font-mono">{companyTel}</span>
                  </span>
                )}
                {companyEmail && (
                  <span>
                    {companyAddress || companyTel ? '  |  ' : ''}Email:{' '}
                    <span className="font-mono">{companyEmail}</span>
                  </span>
                )}
              </div>
            )}
            {hqMapUrl && (
              <div className="text-[9px] text-slate-500 mt-0.5 break-all">
                HQ Map: <span className="text-blue-700 underline">{hqMapUrl}</span>
              </div>
            )}
          </div>

          {/* Right: Controlled Document Metadata Matrix */}
          <div className="col-span-4 text-[10px] divide-y divide-slate-300 bg-white">
            <div className="px-2.5 py-1.5 flex items-center justify-between gap-2 bg-slate-100">
              <span className="font-bold text-slate-600 uppercase">Doc Ref:</span>
              <span className="font-mono font-black text-slate-950">HR-DIR-01</span>
            </div>
            <div className="px-2.5 py-1.5 flex items-center justify-between gap-2">
              <span className="font-bold text-slate-600 uppercase">Issue / Rev:</span>
              <span className="font-mono font-bold text-slate-900">
                ISS {issueNo} / REV {revisionNo}
              </span>
            </div>
            <div className="px-2.5 py-1.5 flex items-center justify-between gap-2">
              <span className="font-bold text-slate-600 uppercase">Generated:</span>
              <span className="font-mono font-semibold text-slate-900 text-right">
                {generatedTimestamp}
              </span>
            </div>
            <div className="px-2.5 py-1.5 flex items-center justify-between gap-2">
              <span className="font-bold text-slate-600 uppercase">Scope:</span>
              <span className="font-bold text-slate-950 text-right truncate max-w-[135px]">
                {scopeLabel}
              </span>
            </div>
          </div>
        </div>

        {/* Document Banner Title Bar */}
        <div className="bg-slate-900 text-white px-4 py-2 flex items-center justify-between gap-3">
          <div className="text-xs font-black uppercase tracking-wider">
            Official Branch Staff, Supervisors &amp; Field Teams Directory Report
          </div>
          <div className="text-[10px] font-mono text-slate-300 shrink-0">
            {searchQuery?.trim() ? `Filter: "${searchQuery.trim()}"` : 'Verified Master Roster'}
          </div>
        </div>
      </div>

      {/* ===================== EXECUTIVE SUMMARY METRICS BAR ===================== */}
      <div className="print-keep-together avoid-break break-inside-avoid grid grid-cols-4 border border-slate-300 divide-x divide-slate-300 bg-slate-50 mb-5">
        <div className="px-3 py-2 text-center">
          <div className="text-[9.5px] font-bold uppercase tracking-wider text-slate-500">
            Branches &amp; Yards
          </div>
          <div className="text-base font-black font-mono tabular-nums text-slate-950 mt-0.5">
            {formatNumber(totalBranchesInReport)}
          </div>
        </div>
        <div className="px-3 py-2 text-center">
          <div className="text-[9.5px] font-bold uppercase tracking-wider text-slate-500">
            Linked Sub-Sites
          </div>
          <div className="text-base font-black font-mono tabular-nums text-slate-950 mt-0.5">
            {formatNumber(totalSubSitesInReport)}
          </div>
        </div>
        <div className="px-3 py-2 text-center">
          <div className="text-[9.5px] font-bold uppercase tracking-wider text-slate-500">
            Assigned System Staff
          </div>
          <div className="text-base font-black font-mono tabular-nums text-slate-950 mt-0.5">
            {formatNumber(uniqueStaffIds.size)}
          </div>
        </div>
        <div className="px-3 py-2 text-center">
          <div className="text-[9.5px] font-bold uppercase tracking-wider text-slate-500">
            Field Teams / Crew
          </div>
          <div className="text-base font-black font-mono tabular-nums text-slate-950 mt-0.5">
            {formatNumber(totalTeamsInReport)} / {formatNumber(totalCrewInReport)}
          </div>
        </div>
      </div>

      {/* ===================== SECTION 1: BRANCH NETWORK SUMMARY INDEX ===================== */}
      {orderedEntries.length > 0 && (
        <div className="mb-6">
          <h2 className="break-after-avoid text-[11px] font-black uppercase tracking-wider text-slate-900 border-b-2 border-slate-900 pb-1 mb-2">
            1. Branch Network &amp; Supervision Summary Index
          </h2>
          <table className="w-full border-collapse border border-slate-300 text-[10.5px]">
            <thead>
              <tr className="bg-slate-100 text-slate-800 uppercase text-[9.5px] font-bold">
                <th className="border border-slate-300 py-1.5 px-2 text-center w-12">Code</th>
                <th className="border border-slate-300 py-1.5 px-2 text-left">Branch / Yard Name</th>
                <th className="border border-slate-300 py-1.5 px-2 text-left w-36">Category</th>
                <th className="border border-slate-300 py-1.5 px-2 text-left w-36">Location &amp; Tel</th>
                <th className="border border-slate-300 py-1.5 px-2 text-left">Supervisor(s) / Staff</th>
                <th className="border border-slate-300 py-1.5 px-2 text-center w-24">Teams / Crew</th>
              </tr>
            </thead>
            <tbody>
              {orderedEntries.map((entry) => {
                const { site, teams, totalPersonnel } = entry;
                const code = codeMap[site.id] || '--';
                const subFlag = isSubSite(site);
                return (
                  <tr
                    key={`summary-${site.id}`}
                    className={subFlag ? 'bg-slate-50/70' : 'bg-white'}
                  >
                    <td className="border border-slate-300 py-1.5 px-2 text-center font-mono font-bold text-slate-800">
                      {code}
                    </td>
                    <td className="border border-slate-300 py-1.5 px-2 font-bold text-slate-950">
                      {subFlag ? `Sub-Site: ${site.name}` : site.name}
                    </td>
                    <td className="border border-slate-300 py-1.5 px-2 text-slate-700 text-[10px]">
                      {getBranchCategoryLabel(site)}
                    </td>
                    <td className="border border-slate-300 py-1.5 px-2 text-slate-700 text-[10px]">
                      <div>{site.location || 'N/A'}</div>
                      {site.contactNumber && (
                        <div className="font-mono text-[9.5px] text-slate-600">
                          Tel: {site.contactNumber}
                        </div>
                      )}
                    </td>
                    <td className="border border-slate-300 py-1.5 px-2 text-slate-800 text-[10px]">
                      {getSupervisorSummaryText(entry)}
                    </td>
                    <td className="border border-slate-300 py-1.5 px-2 text-center font-mono font-semibold text-slate-900">
                      {teams.length} Tm / {totalPersonnel} Cr
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {/* ===================== SECTION 2: DETAILED BRANCH & TEAM ROSTERS ===================== */}
      <div>
        <h2 className="break-after-avoid text-[11px] font-black uppercase tracking-wider text-slate-900 border-b-2 border-slate-900 pb-1 mb-3">
          2. Detailed Branch Personnel &amp; Field Team Rosters
        </h2>

        {orderedEntries.length === 0 ? (
          <div className="border border-slate-300 bg-slate-50 px-4 py-6 text-center text-xs text-slate-600">
            No matching branches, supervisors, or field teams found for the selected filter.
          </div>
        ) : (
          <div className="space-y-5">
            {orderedEntries.map((entry) => {
              const { site, siteUsers, displaySupervisorName, teams, totalPersonnel } = entry;
              const code = codeMap[site.id] || '--';
              const subFlag = isSubSite(site);
              const parentSite = subFlag ? getParentSite(site, activeSites) : undefined;
              const mapUrl = resolveSiteMapUrl(site);

              return (
                <div
                  key={`detail-${site.id}`}
                  className="border border-slate-400 bg-white"
                >
                  {/* Branch Document Header Strip (Unbreakable & Never Orphaned) */}
                  <div
                    className={`break-after-avoid avoid-break border-b border-slate-400 px-3.5 py-2.5 ${
                      site.isMainWarehouse
                        ? 'bg-slate-900 text-white'
                        : subFlag
                        ? 'bg-sky-50 text-slate-950'
                        : 'bg-slate-100 text-slate-950'
                    }`}
                  >
                    <div className="flex items-baseline justify-between gap-3">
                      <div className="flex items-baseline gap-2 min-w-0">
                        <span
                          className={`font-mono text-xs font-black px-1.5 py-0.5 border ${
                            site.isMainWarehouse
                              ? 'border-white/40 bg-white/10 text-white'
                              : subFlag
                              ? 'border-sky-400 bg-white text-sky-900'
                              : 'border-slate-400 bg-white text-slate-900'
                          }`}
                        >
                          {code}
                        </span>
                        <h3 className="text-sm font-black uppercase tracking-tight">
                          {site.name}
                        </h3>
                      </div>
                      <span
                        className={`text-[9.5px] font-extrabold uppercase tracking-wider shrink-0 ${
                          site.isMainWarehouse
                            ? 'text-emerald-300'
                            : subFlag
                            ? 'text-sky-800'
                            : 'text-slate-600'
                        }`}
                      >
                        {site.isMainWarehouse
                          ? 'Central HQ / Main Warehouse'
                          : subFlag
                          ? `Sub-Site of ${parentSite?.name || site.parentSiteName || 'Regional Branch'}`
                          : 'Regional Site Branch'}
                      </span>
                    </div>

                    {/* Clean Key-Value Metadata Line */}
                    <div
                      className={`mt-1.5 pt-1.5 border-t text-[10.5px] grid grid-cols-12 gap-2 ${
                        site.isMainWarehouse
                          ? 'border-white/20 text-slate-200'
                          : 'border-slate-300 text-slate-700'
                      }`}
                    >
                      <div className="col-span-4">
                        <span className="font-bold">Location:</span> {site.location || 'N/A'}
                      </div>
                      <div className="col-span-3">
                        <span className="font-bold">Contact:</span>{' '}
                        <span className="font-mono">{site.contactNumber || 'N/A'}</span>
                      </div>
                      <div className="col-span-3">
                        <span className="font-bold">Lead Sup:</span>{' '}
                        <span className="font-semibold">{displaySupervisorName}</span>
                      </div>
                      <div className="col-span-2 text-right font-mono font-bold">
                        {teams.length} Tm · {totalPersonnel} Cr
                      </div>
                    </div>

                    {mapUrl && (
                      <div
                        className={`mt-1 text-[9px] break-all ${
                          site.isMainWarehouse ? 'text-sky-200' : 'text-blue-700'
                        }`}
                      >
                        <span className="font-bold">Map URL:</span> {mapUrl}
                      </div>
                    )}
                  </div>

                  {/* Body Padding Wrapper */}
                  <div className="p-3 space-y-3">
                    {/* Subsection A: Branch Management & Assigned System Personnel */}
                    <div>
                      <div className="break-after-avoid text-[10px] font-black uppercase tracking-wider text-slate-700 mb-1.5">
                        A. Branch Management &amp; Assigned System Personnel ({siteUsers.length})
                      </div>
                      {siteUsers.length === 0 ? (
                        <div className="border border-slate-200 bg-slate-50 px-3 py-1.5 text-[10.5px] text-slate-500 italic">
                          No registered system users assigned to this branch.
                        </div>
                      ) : (
                        <table className="w-full border-collapse border border-slate-300 text-[10.5px]">
                          <thead>
                            <tr className="bg-slate-50 text-slate-700 uppercase text-[9.5px] font-bold">
                              <th className="border border-slate-300 py-1 px-2 text-center w-8">#</th>
                              <th className="border border-slate-300 py-1 px-2 text-left">
                                Full Name
                              </th>
                              <th className="border border-slate-300 py-1 px-2 text-left w-32">
                                Username
                              </th>
                              <th className="border border-slate-300 py-1 px-2 text-left w-40">
                                Role / Designation
                              </th>
                              <th className="border border-slate-300 py-1 px-2 text-left w-28">
                                Assigned Since
                              </th>
                            </tr>
                          </thead>
                          <tbody>
                            {siteUsers.map((user, uIdx) => {
                              const uHistory = getUserCompleteSiteAssignmentHistory(
                                user,
                                activeSites
                              );
                              const currentActiveRec = uHistory.find(
                                (h) => h.siteId === site.id && h.status === 'Active'
                              );
                              const isLead =
                                (site.supervisorUserId && site.supervisorUserId === user.id) ||
                                (displaySupervisorName &&
                                  user.fullName.trim().toLowerCase() ===
                                    displaySupervisorName.trim().toLowerCase());

                              return (
                                <tr key={`${site.id}-usr-${user.id}`}>
                                  <td className="border border-slate-300 py-1 px-2 text-center font-mono text-slate-600">
                                    {uIdx + 1}
                                  </td>
                                  <td className="border border-slate-300 py-1 px-2 font-bold text-slate-950">
                                    {user.fullName}
                                    {isLead && (
                                      <span className="ml-1.5 text-[9px] font-extrabold uppercase text-emerald-800">
                                        [Lead Supervisor]
                                      </span>
                                    )}
                                  </td>
                                  <td className="border border-slate-300 py-1 px-2 font-mono text-slate-700">
                                    @{user.username}
                                  </td>
                                  <td className="border border-slate-300 py-1 px-2 text-slate-800">
                                    {formatRoleCompact(user.role)}
                                  </td>
                                  <td className="border border-slate-300 py-1 px-2 font-mono text-slate-600">
                                    {currentActiveRec?.startDate
                                      ? formatDate(currentActiveRec.startDate)
                                      : 'Active'}
                                  </td>
                                </tr>
                              );
                            })}
                          </tbody>
                        </table>
                      )}
                    </div>

                    {/* Subsection B: Assigned Field Teams & Crew Rosters */}
                    <div>
                      <div className="break-after-avoid text-[10px] font-black uppercase tracking-wider text-slate-700 mb-1.5">
                        B. Assigned Field Teams &amp; Member Rosters ({teams.length})
                      </div>

                      {teams.length === 0 ? (
                        <div className="border border-slate-200 bg-slate-50 px-3 py-1.5 text-[10.5px] text-slate-500 italic">
                          No active field teams currently assigned to {site.name}.
                        </div>
                      ) : (
                        <div className="space-y-2.5">
                          {teams.map((team, tIdx) => {
                            const membersList = team.members || [];
                            const actualCrewCount =
                              membersList.length > 0 ? membersList.length + 1 : team.crewSize;
                            const secObj = projectTypes.find((pt) => pt.id === team.projectTypeId);
                            const baseTeamName = extractBaseTeamName(
                              team.teamName,
                              team.baseTeamName
                            );
                            const initialBase = getTeamInitialBaseSite(team, activeSites);
                            const isTemp = team.assignmentStatus === 'Temporary';
                            const awayFromInitial = isTeamAwayFromInitialBase(team, activeSites);
                            const statusText = isTemp
                              ? getTemporaryAssignmentBadgeLabel(team)
                              : 'Permanent Assignment';

                            return (
                              <div
                                key={`${site.id}-tm-${team.id}`}
                                className="border border-slate-300"
                              >
                                {/* Clean Structured Team Meta Strip */}
                                <div className="break-after-avoid avoid-break bg-slate-100/90 border-b border-slate-300 px-2.5 py-1.5">
                                  <div className="flex items-baseline justify-between gap-2">
                                    <div className="text-[11px] font-black text-slate-950">
                                      {tIdx + 1}. {baseTeamName}
                                      {secObj && (
                                        <span className="ml-2 font-mono text-[10px] font-bold text-slate-700">
                                          [{secObj.code || 'SEC'}] {secObj.name}
                                        </span>
                                      )}
                                    </div>
                                    <div className="text-[10px] font-mono font-bold text-slate-800 shrink-0">
                                      {actualCrewCount} Personnel
                                    </div>
                                  </div>

                                  <div className="mt-1 text-[10px] text-slate-700 grid grid-cols-12 gap-2">
                                    <div className="col-span-5">
                                      <span className="font-bold">Team Leader:</span>{' '}
                                      {team.teamLeaderName || 'N/A'}
                                      {team.teamLeaderIdNumber
                                        ? ` (ID: ${team.teamLeaderIdNumber})`
                                        : ''}
                                    </div>
                                    <div className="col-span-3">
                                      <span className="font-bold">Phone:</span>{' '}
                                      <span className="font-mono">{team.contactPhone || 'N/A'}</span>
                                    </div>
                                    <div className="col-span-4 text-right">
                                      <span className="font-semibold">{statusText}</span>
                                      {awayFromInitial && initialBase.siteName
                                        ? ` · Base: ${initialBase.siteName}`
                                        : ''}
                                    </div>
                                  </div>
                                </div>

                                {/* Crew Roster Table */}
                                <table className="w-full border-collapse text-[10.5px]">
                                  <thead>
                                    <tr className="bg-slate-50 text-slate-700 uppercase text-[9.5px] font-bold">
                                      <th className="border-b border-r border-slate-300 py-1 px-2 text-center w-8">
                                        #
                                      </th>
                                      <th className="border-b border-r border-slate-300 py-1 px-2 text-left">
                                        Personnel Name
                                      </th>
                                      <th className="border-b border-r border-slate-300 py-1 px-2 text-left w-32">
                                        NIC / Worker ID
                                      </th>
                                      <th className="border-b border-r border-slate-300 py-1 px-2 text-left w-36">
                                        Role / Designation
                                      </th>
                                      <th className="border-b border-r border-slate-300 py-1 px-2 text-left w-28">
                                        Contact Phone
                                      </th>
                                      <th className="border-b border-slate-300 py-1 px-2 text-center w-24">
                                        Status
                                      </th>
                                    </tr>
                                  </thead>
                                  <tbody>
                                    {/* Row 1: Team Leader */}
                                    <tr className="bg-white">
                                      <td className="border-b border-r border-slate-200 py-1 px-2 text-center font-mono text-slate-600">
                                        1
                                      </td>
                                      <td className="border-b border-r border-slate-200 py-1 px-2 font-bold text-slate-950">
                                        {team.teamLeaderName || 'Unassigned'}
                                        <span className="ml-1.5 text-[8.5px] font-extrabold uppercase text-emerald-800">
                                          [LEADER]
                                        </span>
                                      </td>
                                      <td className="border-b border-r border-slate-200 py-1 px-2 font-mono text-slate-800">
                                        {team.teamLeaderIdNumber || 'Not Recorded'}
                                      </td>
                                      <td className="border-b border-r border-slate-200 py-1 px-2 text-slate-800 font-semibold">
                                        Team Leader / Head of Crew
                                      </td>
                                      <td className="border-b border-r border-slate-200 py-1 px-2 font-mono text-slate-700">
                                        {team.contactPhone || 'N/A'}
                                      </td>
                                      <td className="border-b border-slate-200 py-1 px-2 text-center font-bold text-emerald-800 text-[9.5px]">
                                        Active In-Duty
                                      </td>
                                    </tr>

                                    {/* Rows 2+: Crew Members */}
                                    {membersList.length > 0 ? (
                                      membersList.map((member, mIdx) => (
                                        <tr
                                          key={`${team.id}-mem-${member.id || mIdx}`}
                                          className={mIdx % 2 === 1 ? 'bg-slate-50/50' : 'bg-white'}
                                        >
                                          <td className="border-b border-r border-slate-200 py-1 px-2 text-center font-mono text-slate-600">
                                            {mIdx + 2}
                                          </td>
                                          <td className="border-b border-r border-slate-200 py-1 px-2 font-semibold text-slate-900">
                                            {member.name}
                                          </td>
                                          <td className="border-b border-r border-slate-200 py-1 px-2 font-mono text-slate-800">
                                            {member.idNumber || 'Not Recorded'}
                                          </td>
                                          <td className="border-b border-r border-slate-200 py-1 px-2 text-slate-700">
                                            {member.role || 'Field Crew Member'}
                                          </td>
                                          <td className="border-b border-r border-slate-200 py-1 px-2 font-mono text-slate-700">
                                            {member.phone || '—'}
                                          </td>
                                          <td className="border-b border-slate-200 py-1 px-2 text-center text-slate-700 text-[9.5px] font-semibold">
                                            Verified Member
                                          </td>
                                        </tr>
                                      ))
                                    ) : (
                                      <tr>
                                        <td
                                          colSpan={6}
                                          className="py-1.5 px-3 text-center text-[10px] text-slate-500 italic bg-slate-50/40"
                                        >
                                          Total crew size: {team.crewSize} members (individual member details not recorded).
                                        </td>
                                      </tr>
                                    )}
                                  </tbody>
                                </table>
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* ===================== SECTION 3: OFFICIAL SIGN-OFF & AUTHORIZATION MATRIX ===================== */}
      <div className="print-keep-together avoid-break break-inside-avoid mt-7 border border-slate-400 bg-white">
        <div className="bg-slate-100 border-b border-slate-400 px-3 py-1.5 text-[10px] font-black uppercase tracking-wider text-slate-800">
          Official Verification &amp; Authorization Sign-Off
        </div>
        <div className="grid grid-cols-3 divide-x divide-slate-400 text-center text-xs">
          {/* Prepared By */}
          <div className="p-3">
            {prepSigner.signature ? (
              <div className="h-14 flex items-end justify-center pb-1 border-b border-slate-400">
                <img
                  src={prepSigner.signature.signatureDataUrl}
                  alt="Prepared Signature"
                  className="max-h-12 max-w-[140px] object-contain"
                />
              </div>
            ) : (
              <div className="h-14 flex items-end justify-center pb-1 border-b border-dashed border-slate-400 text-[10px] text-slate-400 italic">
                Hand Signature
              </div>
            )}
            {prepSigner.displayName && (
              <div className="font-extrabold text-slate-950 text-[12px] mt-1.5">
                {prepSigner.displayName}
              </div>
            )}
            <div className="font-bold text-slate-800 text-[11px] mt-0.5">Prepared By</div>
            <div className="text-[10px] text-slate-500">
              {activeTemplate?.designeePrepared || 'Branch Operations Officer'}
            </div>
            <div className="text-[10px] text-slate-500 font-mono mt-1">
              Date: ________________
            </div>
          </div>

          {/* Verified By */}
          <div className="p-3">
            {revSigner.signature ? (
              <div className="h-14 flex items-end justify-center pb-1 border-b border-slate-400">
                <img
                  src={revSigner.signature.signatureDataUrl}
                  alt="Verified Signature"
                  className="max-h-12 max-w-[140px] object-contain"
                />
              </div>
            ) : (
              <div className="h-14 flex items-end justify-center pb-1 border-b border-dashed border-slate-400 text-[10px] text-slate-400 italic">
                Hand Signature
              </div>
            )}
            {revSigner.displayName && (
              <div className="font-extrabold text-slate-950 text-[12px] mt-1.5">
                {revSigner.displayName}
              </div>
            )}
            <div className="font-bold text-slate-800 text-[11px] mt-0.5">
              Branch Manager / Supervisor
            </div>
            <div className="text-[10px] text-slate-500">Site Branch Verification</div>
            <div className="text-[10px] text-slate-500 font-mono mt-1">
              Date: ________________
            </div>
          </div>

          {/* Approved By */}
          <div className="p-3">
            {apprSigner.signature ? (
              <div className="h-14 flex items-end justify-center pb-1 border-b border-slate-400">
                <img
                  src={apprSigner.signature.signatureDataUrl}
                  alt="Approved Signature"
                  className="max-h-12 max-w-[140px] object-contain"
                />
              </div>
            ) : (
              <div className="h-14 flex items-end justify-center pb-1 border-b border-dashed border-slate-400 text-[10px] text-slate-400 italic">
                Hand Signature &amp; Stamp
              </div>
            )}
            {apprSigner.displayName && (
              <div className="font-extrabold text-slate-950 text-[12px] mt-1.5">
                {apprSigner.displayName}
              </div>
            )}
            <div className="font-bold text-slate-800 text-[11px] mt-0.5">
              Central Operations Super Admin
            </div>
            <div className="text-[10px] text-slate-500">
              {activeTemplate?.designeeApproved || 'Headquarters Audit Approval'}
            </div>
            <div className="text-[10px] text-slate-500 font-mono mt-1">
              Date: ________________
            </div>
          </div>
        </div>
      </div>

      {/* Formal Document Footer Note */}
      <div className="mt-3 pt-2 border-t border-slate-300 flex items-center justify-between text-[9.5px] text-slate-500">
        <span>
          Controlled Workforce Directory Document · {companyName}
        </span>
        <span className="font-mono">
          Generated: {generatedTimestamp} · Prepared By: {currentUser?.fullName || 'System User'}
        </span>
      </div>
    </div>
  );
};
