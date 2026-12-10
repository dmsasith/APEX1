import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRightLeft,
  Calendar,
  CheckCircle2,
  FileCheck2,
  FolderKanban,
  PackageCheck,
  RotateCcw,
  ShieldCheck,
  X,
} from 'lucide-react';
import { useStock } from '../../context/StockContext';
import type { ExcessResolutionType, Project } from '../../types';
import {
  computeProjectRemainingPhysicalFocLots,
  detectClientPresetFromName,
  isSltClientSelection,
} from '../../utils/focReconciliationUtils';

function getTodayIso(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function formatQty(val: number): string {
  if (!Number.isFinite(val)) return '0';
  return Number(val).toLocaleString(undefined, { maximumFractionDigits: 3 });
}

export interface FocExcessResolutionModalProps {
  projectId: string | null;
  isOpen: boolean;
  onClose: () => void;
  onResolved?: (summary: {
    resolutionType: ExcessResolutionType;
    message: string;
  }) => void;
}

export const FocExcessResolutionModal: React.FC<FocExcessResolutionModalProps> = ({
  projectId,
  isOpen,
  onClose,
  onResolved,
}) => {
  const {
    config,
    sites,
    items,
    projects,
    clients,
    clientFreeIssues,
    stockRequests,
    projectUsages,
    branchReturns,
    resolveProjectFocExcess,
  } = useStock();

  const [selectedOption, setSelectedOption] = useState<'RETURNED_TO_CLIENT' | 'REASSIGNED_TO_PROJECT'>(
    'RETURNED_TO_CLIENT'
  );
  const [returnRefNo, setReturnRefNo] = useState('');
  const [returnDate, setReturnDate] = useState(getTodayIso);
  const [remarks, setRemarks] = useState('');
  const [targetProjectId, setTargetProjectId] = useState('');
  const [approvalRefNo, setApprovalRefNo] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const computed = useMemo(() => {
    if (!isOpen || !projectId) return null;
    return computeProjectRemainingPhysicalFocLots({
      projectId,
      config,
      sites,
      items,
      projects,
      clients,
      clientFreeIssues,
      stockRequests,
      projectUsages,
      branchReturns,
    });
  }, [
    isOpen,
    projectId,
    config,
    sites,
    items,
    projects,
    clients,
    clientFreeIssues,
    stockRequests,
    projectUsages,
    branchReturns,
  ]);

  // Reset modal form state whenever opened for a project
  useEffect(() => {
    if (isOpen && projectId) {
      setSelectedOption('RETURNED_TO_CLIENT');
      setReturnRefNo('');
      setReturnDate(getTodayIso());
      setRemarks('');
      setTargetProjectId('');
      setApprovalRefNo('');
      setErrorMsg(null);
      setSubmitting(false);
    }
  }, [isOpen, projectId]);

  // Eligible Target Projects for Option B: Active, non-closed projects belonging to the same Client
  const eligibleTargetGroups = useMemo(() => {
    if (!computed?.rootProject) {
      return { sameClient: [] as Array<{ project: Project; ref: string; badge: string }>, unassigned: [] as Array<{ project: Project; ref: string; badge: string }> };
    }
    const sourceRootId = computed.rootProject.id;
    const sourceClientLower = computed.clientName.trim().toLowerCase();
    const sourcePreset = computed.clientPreset;
    const sourceIsSlt = computed.isSlt;

    // Map each project's known FOC client(s) from non-deleted vouchers
    const projFocClients = new Map<string, Set<string>>();
    const projFocSlt = new Set<string>();
    const projFocPresets = new Map<string, Set<string>>();

    clientFreeIssues
      .filter((v) => !v.isDeleted)
      .forEach((v) => {
        const pids = [v.projectId, v.parentProjectId].filter(Boolean) as string[];
        const cName = (v.clientName || '').trim();
        const cPreset = detectClientPresetFromName(cName, v.clientPreset);
        const cIsSlt = isSltClientSelection(cName, cPreset, clients);
        pids.forEach((pid) => {
          if (cName) {
            const set = projFocClients.get(pid) || new Set<string>();
            set.add(cName.toLowerCase());
            projFocClients.set(pid, set);
          }
          if (cIsSlt) projFocSlt.add(pid);
          if (cPreset && cPreset !== 'CUSTOM') {
            const pset = projFocPresets.get(pid) || new Set<string>();
            pset.add(cPreset);
            projFocPresets.set(pid, pset);
          }
        });
      });

    const sameClient: Array<{ project: Project; ref: string; badge: string }> = [];
    const unassigned: Array<{ project: Project; ref: string; badge: string }> = [];

    projects
      .filter((p) => {
        if (p.isDeleted) return false;
        if (p.id === sourceRootId || p.parentProjectId === sourceRootId) return false;
        if (p.status === 'Completed') return false;
        if (p.reconciliationStage === 'INVOICED_CLOSED') return false;
        if (p.focReconciliation?.isMaterialLocked) return false;
        return true;
      })
      .forEach((p) => {
        const ref = (p.sltReferenceNo || p.referenceNo || p.projectId).trim();
        const rootCheck = p.parentProjectId || p.id;
        const focClientNames = projFocClients.get(p.id) || projFocClients.get(rootCheck);
        const focHasSlt = projFocSlt.has(p.id) || projFocSlt.has(rootCheck);
        const focPresets = projFocPresets.get(p.id) || projFocPresets.get(rootCheck);

        // Case 1: Candidate project already has FOC records — require exact same client match
        if (focClientNames && focClientNames.size > 0) {
          const matchesSlt = sourceIsSlt && focHasSlt;
          const matchesPreset =
            sourcePreset !== 'CUSTOM' && Boolean(focPresets?.has(sourcePreset));
          const matchesName = focClientNames.has(sourceClientLower);
          if (matchesSlt || matchesPreset || matchesName) {
            sameClient.push({
              project: p,
              ref,
              badge: p.reconciliationStage ? 'Active FOC · Same Client' : 'Same Client',
            });
          }
          return;
        }

        // Case 2: Candidate project has no FOC vouchers yet — inspect customerName
        const custClean = (p.customerName || '').trim();
        if (custClean) {
          const custPreset = detectClientPresetFromName(custClean);
          const custIsSlt = isSltClientSelection(custClean, custPreset, clients);
          const custLower = custClean.toLowerCase();
          const matches =
            (sourceIsSlt && custIsSlt) ||
            (sourcePreset !== 'CUSTOM' && custPreset === sourcePreset) ||
            custLower === sourceClientLower ||
            (sourceClientLower.length >= 3 &&
              (custLower.includes(sourceClientLower) || sourceClientLower.includes(custLower)));

          if (matches) {
            sameClient.push({
              project: p,
              ref,
              badge: 'Same Client · Auto-activates Stage 1',
            });
            return;
          }

          // Exclude if customerName clearly belongs to a different registered/preset client
          const matchesOtherKnownClient =
            custPreset !== 'CUSTOM' ||
            clients.some(
              (c) => !c.isDeleted && c.name.trim().toLowerCase() === custLower
            );
          if (matchesOtherKnownClient) {
            return;
          }
        }

        // Case 3: Active project with no client assigned yet (fresh project ready to receive FOC)
        unassigned.push({
          project: p,
          ref,
          badge: 'New / Unassigned · Auto-activates Stage 1',
        });
      });

    sameClient.sort((a, b) => a.ref.localeCompare(b.ref));
    unassigned.sort((a, b) => a.ref.localeCompare(b.ref));
    return { sameClient, unassigned };
  }, [computed, projects, clientFreeIssues, clients]);

  if (!isOpen || !projectId || !computed?.rootProject) return null;

  const sourceProj = computed.rootProject;
  const sourceRef = (sourceProj.sltReferenceNo || sourceProj.referenceNo || sourceProj.projectId).trim();
  const hasExcess = computed.totalPhysicalBalance > 0;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    if (!hasExcess) {
      if (!returnDate.trim()) {
        setErrorMsg('Confirmation date is required.');
        return;
      }
      setSubmitting(true);
      try {
        resolveProjectFocExcess(sourceProj.id, {
          resolutionType: 'ZERO_EXCESS',
          returnDate,
          remarks,
        });
        onResolved?.({
          resolutionType: 'ZERO_EXCESS',
          message: `Confirmed zero excess FOC stock on ${sourceRef}. Step 5 (Invoiced / Closed) is now unlocked.`,
        });
        onClose();
      } catch (err) {
        setErrorMsg(err instanceof Error ? err.message : 'Unable to confirm zero excess.');
      } finally {
        setSubmitting(false);
      }
      return;
    }

    if (selectedOption === 'RETURNED_TO_CLIENT') {
      if (!returnRefNo.trim()) {
        setErrorMsg('Enter the Client Return Note / MRN Ref No. before confirming.');
        return;
      }
      if (!returnDate.trim()) {
        setErrorMsg('Select the Return Date before confirming.');
        return;
      }
      setSubmitting(true);
      try {
        const res = resolveProjectFocExcess(sourceProj.id, {
          resolutionType: 'RETURNED_TO_CLIENT',
          returnRefNo: returnRefNo.trim(),
          returnDate,
          remarks,
        });
        onResolved?.({
          resolutionType: 'RETURNED_TO_CLIENT',
          message: `Returned ${formatQty(res.resolvedQty)} excess unit(s) on ${sourceRef} to ${computed.clientName} (MRN: ${returnRefNo.trim()}). Step 5 is now unlocked.`,
        });
        onClose();
      } catch (err) {
        setErrorMsg(err instanceof Error ? err.message : 'Unable to record client excess return.');
      } finally {
        setSubmitting(false);
      }
      return;
    }

    // Option B — Re-assign to Target Project with Client Approval
    if (!targetProjectId) {
      setErrorMsg('Select an active Target Project belonging to the same client.');
      return;
    }
    if (!approvalRefNo.trim()) {
      setErrorMsg('Client Approval / Email Ref No. is strictly required before re-assigning excess stock.');
      return;
    }
    if (!returnDate.trim()) {
      setErrorMsg('Select the Transfer Date before confirming.');
      return;
    }

    setSubmitting(true);
    try {
      const targetProj = projects.find((p) => p.id === targetProjectId);
      const targetRef = targetProj
        ? (targetProj.sltReferenceNo || targetProj.referenceNo || targetProj.projectId).trim()
        : 'Target Project';
      const res = resolveProjectFocExcess(sourceProj.id, {
        resolutionType: 'REASSIGNED_TO_PROJECT',
        targetProjectId,
        approvalRefNo: approvalRefNo.trim(),
        returnDate,
        remarks,
      });
      onResolved?.({
        resolutionType: 'REASSIGNED_TO_PROJECT',
        message: `Re-assigned ${formatQty(res.resolvedQty)} excess unit(s) from ${sourceRef} -> ${targetRef} (Approval Ref: ${approvalRefNo.trim()}). Created ${res.createdVouchers.length} linked FOC Stock-In voucher(s).`,
      });
      onClose();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to re-assign excess FOC stock.');
    } finally {
      setSubmitting(false);
    }
  };

  const totalEligibleTargets =
    eligibleTargetGroups.sameClient.length + eligibleTargetGroups.unassigned.length;

  return (
    <div
      className="fixed inset-0 z-[60] bg-slate-950/65 backdrop-blur-xs flex items-center justify-center p-4"
      onClick={(e) => {
        e.stopPropagation();
        if (!submitting) onClose();
      }}
    >
      <div
        className="bg-white rounded-2xl border border-slate-200 shadow-2xl max-w-2xl w-full max-h-[90vh] flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-5 py-4 bg-slate-900 text-white flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-teal-500/25 border border-teal-400/40 text-teal-200 flex items-center justify-center shrink-0">
              <PackageCheck className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h3 className="text-sm sm:text-base font-bold text-white truncate">
                  Step 4: Resolve Excess Physical FOC Stock
                </h3>
                <span className="px-2 py-0.5 rounded bg-white/15 text-[10px] font-mono font-bold text-teal-200 shrink-0">
                  {sourceRef}
                </span>
              </div>
              <p className="text-[11px] text-slate-300 truncate">
                {sourceProj.projectName} · Client: <strong className="text-white">{computed.clientName}</strong>
              </p>
            </div>
          </div>
          <button
            type="button"
            disabled={submitting}
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/10 transition cursor-pointer"
            aria-label="Close modal"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-5 space-y-4">
          {errorMsg && (
            <div className="p-3 rounded-xl border border-rose-300 bg-rose-50 text-rose-900 text-xs font-semibold flex items-start gap-2">
              <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
              <span>{errorMsg}</span>
            </div>
          )}

          {!hasExcess ? (
            /* Direct Zero Excess Confirmed Flow */
            <div className="space-y-4">
              <div className="p-4 rounded-xl border border-emerald-200 bg-emerald-50/80 flex items-start gap-3">
                <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
                <div className="space-y-1 text-xs text-emerald-950">
                  <div className="font-extrabold text-sm">Zero Excess Physical FOC Balance Detected</div>
                  <p className="leading-relaxed text-emerald-900/90">
                    All Client FOC materials received under <strong className="font-mono">{sourceRef}</strong> have been fully accounted for with{' '}
                    <strong>0 remaining physical stock</strong>. Confirming Step 4 (<strong>Excess Resolved</strong>) unlocks Step 5 (<strong>Invoiced / Closed</strong>).
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Verification Date <span className="text-rose-600">*</span>
                  </label>
                  <div className="relative">
                    <Calendar className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type="date"
                      required
                      value={returnDate}
                      onChange={(e) => setReturnDate(e.target.value)}
                      className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-300 text-xs font-mono bg-white focus:outline-none focus:ring-2 focus:ring-teal-500"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Remarks <span className="text-slate-400 font-normal">(Optional)</span>
                  </label>
                  <input
                    type="text"
                    value={remarks}
                    onChange={(e) => setRemarks(e.target.value)}
                    placeholder="e.g. Zero balance verified with site storekeeper"
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs bg-white focus:outline-none focus:ring-2 focus:ring-teal-500"
                  />
                </div>
              </div>
            </div>
          ) : (
            /* Two-Option Audit-Safe Excess Resolution Flow (Physical Balance > 0) */
            <div className="space-y-4">
              {/* Remaining Physical Balance Summary Table */}
              <div className="rounded-xl border border-amber-200 bg-amber-50/50 overflow-hidden">
                <div className="px-3.5 py-2.5 bg-amber-100/70 border-b border-amber-200 flex flex-wrap items-center justify-between gap-2">
                  <div className="text-xs font-extrabold text-amber-950">
                    Remaining Physical FOC Balance to Resolve ({computed.lots.length} lot{computed.lots.length === 1 ? '' : 's'})
                  </div>
                  <div className="px-2 py-0.5 rounded-md bg-white border border-amber-300 font-mono text-xs font-extrabold text-amber-950">
                    Total: {formatQty(computed.totalPhysicalBalance)} units
                  </div>
                </div>
                <div className="max-h-36 overflow-y-auto">
                  <table className="w-full text-left text-[11px] border-collapse">
                    <thead>
                      <tr className="bg-white/70 text-[10px] uppercase tracking-wider text-slate-500 border-b border-amber-200/70">
                        <th className="py-1.5 px-3">Store</th>
                        <th className="py-1.5 px-3">Item</th>
                        <th className="py-1.5 px-3">Drum / Serial</th>
                        <th className="py-1.5 px-3 text-right">Qty</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-amber-100 bg-white/50">
                      {computed.lots.map((lot, idx) => (
                        <tr key={`${lot.storeId}-${lot.itemId}-${lot.drumOrSerial}-${idx}`}>
                          <td className="py-1.5 px-3 font-medium text-slate-700 whitespace-nowrap">
                            {lot.storeName}
                          </td>
                          <td className="py-1.5 px-3 text-slate-900 font-medium">
                            {lot.itemDescription}
                          </td>
                          <td className="py-1.5 px-3 font-mono text-slate-700 whitespace-nowrap">
                            {lot.drumOrSerial || '—'}
                          </td>
                          <td className="py-1.5 px-3 text-right font-mono font-bold text-slate-900 whitespace-nowrap">
                            {formatQty(lot.quantity)} {lot.uom}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Two Clear Radio / Tab Option Cards */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => {
                    setSelectedOption('RETURNED_TO_CLIENT');
                    setErrorMsg(null);
                  }}
                  className={`p-3.5 rounded-xl border-2 text-left transition-all cursor-pointer flex items-start gap-2.5 ${
                    selectedOption === 'RETURNED_TO_CLIENT'
                      ? 'border-teal-600 bg-teal-50/75 shadow-xs'
                      : 'border-slate-200 bg-white hover:border-slate-300'
                  }`}
                >
                  <div
                    className={`w-4 h-4 rounded-full border-2 mt-0.5 flex items-center justify-center shrink-0 ${
                      selectedOption === 'RETURNED_TO_CLIENT'
                        ? 'border-teal-600 bg-teal-600'
                        : 'border-slate-300 bg-white'
                    }`}
                  >
                    {selectedOption === 'RETURNED_TO_CLIENT' && (
                      <span className="w-1.5 h-1.5 rounded-full bg-white" />
                    )}
                  </div>
                  <div className="min-w-0 space-y-0.5">
                    <div className="flex items-center gap-1.5 text-xs font-extrabold text-slate-900">
                      <RotateCcw className="w-3.5 h-3.5 text-teal-700 shrink-0" />
                      <span>Option A — Return Excess to Client</span>
                    </div>
                    <p className="text-[11px] text-slate-600 leading-snug">
                      Hand back remaining stock to <strong>{computed.clientName}</strong> with MRN / Return Note Ref and clear active physical balance.
                    </p>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setSelectedOption('REASSIGNED_TO_PROJECT');
                    setErrorMsg(null);
                  }}
                  className={`p-3.5 rounded-xl border-2 text-left transition-all cursor-pointer flex items-start gap-2.5 ${
                    selectedOption === 'REASSIGNED_TO_PROJECT'
                      ? 'border-indigo-600 bg-indigo-50/75 shadow-xs'
                      : 'border-slate-200 bg-white hover:border-slate-300'
                  }`}
                >
                  <div
                    className={`w-4 h-4 rounded-full border-2 mt-0.5 flex items-center justify-center shrink-0 ${
                      selectedOption === 'REASSIGNED_TO_PROJECT'
                        ? 'border-indigo-600 bg-indigo-600'
                        : 'border-slate-300 bg-white'
                    }`}
                  >
                    {selectedOption === 'REASSIGNED_TO_PROJECT' && (
                      <span className="w-1.5 h-1.5 rounded-full bg-white" />
                    )}
                  </div>
                  <div className="min-w-0 space-y-0.5">
                    <div className="flex items-center gap-1.5 text-xs font-extrabold text-slate-900">
                      <ArrowRightLeft className="w-3.5 h-3.5 text-indigo-700 shrink-0" />
                      <span>Option B — Re-assign to Another Project</span>
                    </div>
                    <p className="text-[11px] text-slate-600 leading-snug">
                      Transfer remaining drums/serials to another active <strong>{computed.clientName}</strong> project with mandatory Client Approval Ref.
                    </p>
                  </div>
                </button>
              </div>

              {/* Option A Fields */}
              {selectedOption === 'RETURNED_TO_CLIENT' && (
                <div className="p-4 rounded-xl border border-teal-200 bg-teal-50/35 space-y-3">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-bold text-slate-800 mb-1">
                        Client Return Note / MRN Ref No. <span className="text-rose-600">*</span>
                      </label>
                      <input
                        type="text"
                        required
                        value={returnRefNo}
                        onChange={(e) => setReturnRefNo(e.target.value)}
                        placeholder="e.g. MRN-2026-0418 / RTN-SLT-09"
                        className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-xs font-mono font-semibold text-slate-900 focus:outline-none focus:ring-2 focus:ring-teal-500"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-slate-800 mb-1">
                        Return Date <span className="text-rose-600">*</span>
                      </label>
                      <input
                        type="date"
                        required
                        value={returnDate}
                        onChange={(e) => setReturnDate(e.target.value)}
                        className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-xs font-mono text-slate-900 focus:outline-none focus:ring-2 focus:ring-teal-500"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-800 mb-1">
                      Remarks <span className="text-slate-400 font-normal">(Optional)</span>
                    </label>
                    <input
                      type="text"
                      value={remarks}
                      onChange={(e) => setRemarks(e.target.value)}
                      placeholder="e.g. Handed over to Regional Client Stores Officer"
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-teal-500"
                    />
                  </div>
                  <div className="text-[11px] text-teal-900 flex items-center gap-1.5">
                    <ShieldCheck className="w-3.5 h-3.5 text-teal-700 shrink-0" />
                    <span>
                      Confirming sets <strong>{sourceRef}</strong> to <strong>Excess Resolved</strong>, zeroes its active physical FOC balance (removing it from Sheet 2), and unlocks Step 5.
                    </span>
                  </div>
                </div>
              )}

              {/* Option B Fields */}
              {selectedOption === 'REASSIGNED_TO_PROJECT' && (
                <div className="p-4 rounded-xl border border-indigo-200 bg-indigo-50/35 space-y-3">
                  <div>
                    <label className="block text-xs font-bold text-slate-800 mb-1">
                      Target Project ({computed.clientName} — Active, Non-Closed) <span className="text-rose-600">*</span>
                    </label>
                    <div className="relative">
                      <FolderKanban className="w-3.5 h-3.5 text-indigo-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <select
                        required
                        value={targetProjectId}
                        onChange={(e) => setTargetProjectId(e.target.value)}
                        className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-300 bg-white text-xs font-semibold text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                      >
                        <option value="">
                          {totalEligibleTargets === 0
                            ? 'No eligible active projects available'
                            : `-- Select Target Project (${totalEligibleTargets} active) --`}
                        </option>
                        {eligibleTargetGroups.sameClient.length > 0 && (
                          <optgroup label={`Same Client (${computed.clientName})`}>
                            {eligibleTargetGroups.sameClient.map((opt) => (
                              <option key={opt.project.id} value={opt.project.id}>
                                {opt.ref} — {opt.project.projectName} ({opt.badge})
                              </option>
                            ))}
                          </optgroup>
                        )}
                        {eligibleTargetGroups.unassigned.length > 0 && (
                          <optgroup label="Other Active Projects (No Client Assigned Yet)">
                            {eligibleTargetGroups.unassigned.map((opt) => (
                              <option key={opt.project.id} value={opt.project.id}>
                                {opt.ref} — {opt.project.projectName} ({opt.badge})
                              </option>
                            ))}
                          </optgroup>
                        )}
                      </select>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-bold text-slate-800 mb-1">
                        Client Approval / Email Ref No. <span className="text-rose-600">*</span>
                      </label>
                      <input
                        type="text"
                        required
                        value={approvalRefNo}
                        onChange={(e) => setApprovalRefNo(e.target.value)}
                        placeholder="e.g. EMAIL-PM-2026-114 / SLT-APR-88"
                        className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-xs font-mono font-semibold text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-slate-800 mb-1">
                        Transfer Date <span className="text-rose-600">*</span>
                      </label>
                      <input
                        type="date"
                        required
                        value={returnDate}
                        onChange={(e) => setReturnDate(e.target.value)}
                        className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-xs font-mono text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-800 mb-1">
                      Additional Remarks <span className="text-slate-400 font-normal">(Optional)</span>
                    </label>
                    <input
                      type="text"
                      value={remarks}
                      onChange={(e) => setRemarks(e.target.value)}
                      placeholder="Appended to the auto-generated audit remark"
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                    />
                  </div>

                  <div className="p-2.5 rounded-lg bg-white/90 border border-indigo-200 text-[11px] text-indigo-950 space-y-1">
                    <div className="font-bold flex items-center gap-1.5">
                      <FileCheck2 className="w-3.5 h-3.5 text-indigo-600 shrink-0" />
                      <span>Automatic Global Audit Trail on Confirm:</span>
                    </div>
                    <ul className="list-disc pl-5 space-y-0.5 text-indigo-900/90">
                      <li>
                        Zeroes out <strong className="font-mono">{sourceRef}</strong> physical FOC balance and marks Step 4 (<strong>Excess Resolved</strong>).
                      </li>
                      <li>
                        Creates linked FOC Stock-In entry on Target Project preserving every exact <strong>Drum / Serial No.</strong> and <strong>Store</strong>.
                      </li>
                      <li>
                        Auto-tags remarks:{' '}
                        <span className="font-mono text-[10.5px]">
                          Excess transferred from {sourceRef} with Client Approval (Ref:{' '}
                          {approvalRefNo.trim() || '<Approval Ref>'})
                        </span>
                      </li>
                      <li>Activates Stage 1 (<strong>In Stock / Store</strong>) on Target Project if not yet staged.</li>
                    </ul>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Footer Buttons */}
          <div className="pt-3 border-t border-slate-200 flex items-center justify-end gap-2">
            <button
              type="button"
              disabled={submitting}
              onClick={onClose}
              className="px-3.5 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-white text-xs font-bold shadow-sm transition cursor-pointer disabled:opacity-50 ${
                !hasExcess || selectedOption === 'RETURNED_TO_CLIENT'
                  ? 'bg-teal-700 hover:bg-teal-800'
                  : 'bg-indigo-600 hover:bg-indigo-700'
              }`}
            >
              <CheckCircle2 className="w-4 h-4" />
              <span>
                {!hasExcess
                  ? 'Confirm Zero Excess →'
                  : selectedOption === 'RETURNED_TO_CLIENT'
                  ? 'Confirm Client Return & Clear Balance'
                  : 'Confirm Re-assignment & Transfer Stock'}
              </span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
