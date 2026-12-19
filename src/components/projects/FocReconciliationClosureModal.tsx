import React, { useState, useEffect, useRef } from 'react';
import {
  X,
  Lock,
  CheckCircle2,
  AlertTriangle,
  ClipboardCheck,
  PackageCheck,
  ShieldAlert,
  ArrowRight,
  RotateCcw,
  FileCheck2,
  UserCheck,
} from 'lucide-react';
import { useStock } from '../../context/StockContext';
import { formatNumber } from '../../utils/exportUtils';

export type FocReconciliationModalMode = 'handover' | 'complete-stage' | 'summary';

interface FocReconciliationClosureModalProps {
  projectId: string | null;
  initialMode?: FocReconciliationModalMode;
  onClose: () => void;
}

export const FocReconciliationClosureModal: React.FC<FocReconciliationClosureModalProps> = ({
  projectId,
  initialMode,
  onClose,
}) => {
  const {
    getProjectFocReconciliationState,
    getProjectFocClosurePreview,
    submitProjectFocReconciliationAndReturnBalance,
    completeProjectReconciliationStage,
    currentUser,
  } = useStock();

  const recState = getProjectFocReconciliationState(projectId || undefined);
  const preview = projectId ? getProjectFocClosurePreview(projectId) : null;

  const derivedDefaultMode: FocReconciliationModalMode = recState.isReconciliationCompleted
    ? 'summary'
    : recState.isStageCompletionPending
    ? 'complete-stage'
    : 'handover';

  const [mode, setMode] = useState<FocReconciliationModalMode>(initialMode || derivedDefaultMode);

  // Handover form state
  const [handoverRefNo, setHandoverRefNo] = useState('');
  const [handoverNotes, setHandoverNotes] = useState('');
  const [confirmPermanentLock, setConfirmPermanentLock] = useState(false);

  // Mandatory Stage Completion Task form state
  const [clientSignoffName, setClientSignoffName] = useState('');
  const [checkHandover, setCheckHandover] = useState(false);
  const [checkBalanceReturned, setCheckBalanceReturned] = useState(false);
  const [checkZeroFieldStock, setCheckZeroFieldStock] = useState(false);
  const [completionRemarks, setCompletionRemarks] = useState('');

  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const submitLockRef = useRef(false);

  useEffect(() => {
    if (!projectId) return;
    const nextState = getProjectFocReconciliationState(projectId);
    const nextDefault: FocReconciliationModalMode = nextState.isReconciliationCompleted
      ? 'summary'
      : nextState.isStageCompletionPending
      ? 'complete-stage'
      : 'handover';
    setMode(initialMode || nextDefault);

    const year = new Date().getFullYear();
    const codePart = (nextState.rootProject?.projectId || 'PRJ').replace(/[^A-Z0-9-]/gi, '').slice(0, 12);
    setHandoverRefNo(
      nextState.reconciliation?.handoverRefNo || `REC-${year}-${codePart}`
    );
    setHandoverNotes(nextState.reconciliation?.notes || '');
    setConfirmPermanentLock(false);

    setClientSignoffName(
      nextState.reconciliation?.clientSignoffName ||
        nextState.reconciliation?.clientName ||
        nextState.rootProject?.customerName ||
        ''
    );
    setCheckHandover(Boolean(nextState.reconciliation?.completionChecklist?.handoverSubmittedVerified));
    setCheckBalanceReturned(Boolean(nextState.reconciliation?.completionChecklist?.balanceReturnedVerified));
    setCheckZeroFieldStock(Boolean(nextState.reconciliation?.completionChecklist?.zeroFieldStockVerified));
    setCompletionRemarks(nextState.reconciliation?.completionRemarks || '');
    setErrorMsg(null);
    setSuccessMsg(null);
  }, [projectId, initialMode, getProjectFocReconciliationState]);

  if (!projectId || !preview?.rootProject) return null;

  const rootProject = preview.rootProject;
  const rec = recState.reconciliation;
  const displayItems = rec?.returnedItems?.length ? rec.returnedItems : preview.items;
  const totalReceivedSum = displayItems.reduce((s, it) => s + Number(it.totalReceived || 0), 0);
  const totalUsedSum = displayItems.reduce((s, it) => s + Number(it.totalUsed || 0), 0);
  const totalReturnedSum = displayItems.reduce((s, it) => s + Number(it.returnedToClientQty || 0), 0);

  const handleHandoverSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (submitLockRef.current || isSubmitting) return;
    setErrorMsg(null);
    setSuccessMsg(null);
    if (!handoverRefNo.trim()) {
      setErrorMsg('Please enter the Official Client Reconciliation / Balance Return Reference Number.');
      return;
    }
    if (!confirmPermanentLock) {
      setErrorMsg(
        'Please confirm the permanent FOC material lock checkbox before submitting reconciliation and returning balance.'
      );
      return;
    }
    submitLockRef.current = true;
    setIsSubmitting(true);
    try {
      submitProjectFocReconciliationAndReturnBalance(rootProject.id, {
        handoverRefNo: handoverRefNo.trim(),
        notes: handoverNotes.trim() || undefined,
      });
      setSuccessMsg(
        'FOC Reconciliation handed over & balance returned! All project FOC materials are now PERMANENTLY LOCKED across the entire system. Please complete the Mandatory Reconciliation Stage task below.'
      );
      setMode('complete-stage');
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to submit FOC reconciliation.');
    } finally {
      window.setTimeout(() => {
        submitLockRef.current = false;
        setIsSubmitting(false);
      }, 350);
    }
  };

  const handleCompleteStageSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (submitLockRef.current || isSubmitting) return;
    setErrorMsg(null);
    setSuccessMsg(null);
    if (!checkHandover || !checkBalanceReturned || !checkZeroFieldStock) {
      setErrorMsg('All 3 mandatory reconciliation verification checklist items must be checked to finish this stage.');
      return;
    }
    if (!clientSignoffName.trim()) {
      setErrorMsg('Please enter the Client / Principal Sign-off Officer Name.');
      return;
    }
    submitLockRef.current = true;
    setIsSubmitting(true);
    try {
      completeProjectReconciliationStage(rootProject.id, {
        clientSignoffName: clientSignoffName.trim(),
        completionChecklist: {
          handoverSubmittedVerified: checkHandover,
          balanceReturnedVerified: checkBalanceReturned,
          zeroFieldStockVerified: checkZeroFieldStock,
        },
        completionRemarks: completionRemarks.trim() || undefined,
      });
      setSuccessMsg(
        'Mandatory Reconciliation Stage Completed! Project & Sub-Projects are now officially closed with permanent FOC material lock.'
      );
      setMode('summary');
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to complete reconciliation stage.');
    } finally {
      window.setTimeout(() => {
        submitLockRef.current = false;
        setIsSubmitting(false);
      }, 350);
    }
  };

  const formatDateTime = (iso?: string) => {
    if (!iso) return '—';
    try {
      return new Date(iso).toLocaleString();
    } catch {
      return iso;
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-xs flex items-center justify-center p-3 sm:p-5 overflow-y-auto">
      <div className="bg-white rounded-2xl shadow-2xl max-w-4xl w-full border border-slate-200 overflow-hidden my-auto animate-in fade-in zoom-in-95 duration-150">
        {/* Top Header */}
        <div
          className={`p-5 flex items-start justify-between gap-4 border-b ${
            mode === 'summary'
              ? 'bg-emerald-950 text-white border-emerald-900'
              : mode === 'complete-stage'
              ? 'bg-amber-950 text-white border-amber-900'
              : 'bg-slate-900 text-white border-slate-800'
          }`}
        >
          <div className="flex items-start gap-3">
            <div
              className={`w-11 h-11 rounded-xl flex items-center justify-center shrink-0 border ${
                mode === 'summary'
                  ? 'bg-emerald-500/20 border-emerald-400/40 text-emerald-300'
                  : mode === 'complete-stage'
                  ? 'bg-amber-500/20 border-amber-400/40 text-amber-300'
                  : 'bg-rose-500/20 border-rose-400/40 text-rose-300'
              }`}
            >
              {mode === 'summary' ? (
                <FileCheck2 className="w-5 h-5" />
              ) : mode === 'complete-stage' ? (
                <ClipboardCheck className="w-5 h-5" />
              ) : (
                <Lock className="w-5 h-5" />
              )}
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="px-2 py-0.5 rounded bg-white/15 font-mono text-[11px] font-bold">
                  {rootProject.projectId}
                </span>
                {preview.clientName && (
                  <span className="px-2 py-0.5 rounded bg-amber-400/20 text-amber-200 border border-amber-300/30 text-[11px] font-bold">
                    Client: {preview.clientName}
                  </span>
                )}
                {preview.childSubProjects.length > 0 && (
                  <span className="px-2 py-0.5 rounded bg-purple-500/25 text-purple-200 border border-purple-400/30 text-[11px] font-bold">
                    Main Project + {preview.childSubProjects.length} Sub-Project(s)
                  </span>
                )}
              </div>
              <h2 className="text-base sm:text-lg font-extrabold mt-1 leading-tight">
                {mode === 'handover' && 'Submit Client FOC Reconciliation & Return Remaining Balance'}
                {mode === 'complete-stage' && 'Mandatory Task: Complete Project Reconciliation Stage'}
                {mode === 'summary' && 'Client FOC Reconciliation Completed — Materials Permanently Locked'}
              </h2>
              <p className="text-xs text-slate-300 mt-0.5">{rootProject.projectName}</p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-300 hover:text-white hover:bg-white/10 transition cursor-pointer shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* 2-Stage Progress Stepper */}
        <div className="px-5 py-3 bg-slate-50 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex items-center gap-2 flex-wrap">
            <span
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg font-bold border ${
                recState.isLocked
                  ? 'bg-emerald-50 text-emerald-800 border-emerald-300'
                  : 'bg-slate-900 text-white border-slate-900'
              }`}
            >
              {recState.isLocked ? <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" /> : <RotateCcw className="w-3.5 h-3.5" />}
              <span>1. Handover Reconciliation &amp; Return Balance (Lock Materials)</span>
            </span>
            <ArrowRight className="w-3.5 h-3.5 text-slate-400" />
            <span
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg font-bold border ${
                recState.isReconciliationCompleted
                  ? 'bg-emerald-50 text-emerald-800 border-emerald-300'
                  : recState.isStageCompletionPending
                  ? 'bg-amber-100 text-amber-950 border-amber-400 animate-pulse'
                  : 'bg-white text-slate-500 border-slate-300'
              }`}
            >
              {recState.isReconciliationCompleted ? (
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
              ) : (
                <ClipboardCheck className="w-3.5 h-3.5" />
              )}
              <span>2. Complete Reconciliation Stage (Mandatory Task)</span>
            </span>
          </div>

          {rec?.handoverRefNo && (
            <span className="font-mono text-[11px] font-bold text-slate-700 bg-white px-2.5 py-1 rounded-lg border border-slate-300">
              Ref: {rec.handoverRefNo}
            </span>
          )}
        </div>

        {/* Body */}
        <div className="p-5 sm:p-6 space-y-5 max-h-[75vh] overflow-y-auto">
          {errorMsg && (
            <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-300 text-rose-800 text-xs font-bold flex items-start gap-2.5">
              <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
              <span>{errorMsg}</span>
            </div>
          )}

          {successMsg && (
            <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-300 text-emerald-900 text-xs font-bold flex items-start gap-2.5">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
              <span>{successMsg}</span>
            </div>
          )}

          {/* Summary KPIs */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="p-3.5 rounded-xl bg-indigo-50 border border-indigo-200">
              <div className="text-[11px] font-bold uppercase text-indigo-700">Total Client FOC Received</div>
              <div className="text-xl font-black font-mono text-indigo-950 mt-0.5">
                {formatNumber(totalReceivedSum)} <span className="text-xs font-sans font-semibold">units</span>
              </div>
              <div className="text-[11px] text-indigo-700/80 mt-0.5">{displayItems.length} FOC material item(s)</div>
            </div>

            <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200">
              <div className="text-[11px] font-bold uppercase text-amber-800">Total Installed / Used + Waste</div>
              <div className="text-xl font-black font-mono text-amber-950 mt-0.5">
                {formatNumber(totalUsedSum)} <span className="text-xs font-sans font-semibold">units</span>
              </div>
              <div className="text-[11px] text-amber-800/80 mt-0.5">Across Main + all Sub-Projects</div>
            </div>

            <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200">
              <div className="text-[11px] font-bold uppercase text-rose-800">
                {recState.isLocked ? 'Balance Returned to Client (Locked)' : 'Remaining Balance to Return'}
              </div>
              <div className="text-xl font-black font-mono text-rose-950 mt-0.5">
                {formatNumber(totalReturnedSum)} <span className="text-xs font-sans font-semibold">units</span>
              </div>
              <div className="text-[11px] text-rose-700 font-semibold mt-0.5">
                {recState.isLocked ? 'Available Usable FOC Stock: 0 (Locked)' : 'Will be zeroed & permanently locked'}
              </div>
            </div>
          </div>

          {/* Item-by-Item Reconciliation & Return Table */}
          <div className="border border-slate-200 rounded-xl overflow-hidden">
            <div className="px-4 py-2.5 bg-slate-100 border-b border-slate-200 flex items-center justify-between">
              <span className="text-xs font-extrabold text-slate-800 uppercase tracking-wider">
                Item-by-Item FOC Reconciliation &amp; Balance Return Breakdown
              </span>
              {recState.isLocked && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-rose-600 text-white text-[10px] font-extrabold uppercase">
                  <Lock className="w-3 h-3" />
                  <span>Permanently Locked</span>
                </span>
              )}
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 border-b border-slate-200 text-[10px] font-extrabold uppercase text-slate-500">
                  <tr>
                    <th className="py-2.5 px-3">Item</th>
                    <th className="py-2.5 px-3 text-right">Received</th>
                    <th className="py-2.5 px-3 text-right">Used + Waste</th>
                    <th className="py-2.5 px-3 text-right">HQ Return</th>
                    <th className="py-2.5 px-3 text-right">Site Return</th>
                    <th className="py-2.5 px-3 text-right bg-rose-50/70 text-rose-900">Returned to Client</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {displayItems.map((it) => (
                    <tr key={it.itemId} className="hover:bg-slate-50/70">
                      <td className="py-2.5 px-3">
                        <div className="font-mono font-bold text-slate-900">{it.itemCode}</div>
                        <div className="text-[11px] font-semibold text-slate-700">{it.itemName}</div>
                        {it.siteReturnedBreakdown && it.siteReturnedBreakdown.length > 0 && (
                          <div className="flex flex-wrap gap-1 mt-1">
                            {it.siteReturnedBreakdown.map((sb) => (
                              <span
                                key={sb.siteId}
                                className="px-1.5 py-0.5 rounded bg-sky-50 border border-sky-200 text-sky-900 font-mono text-[10px] font-bold"
                              >
                                {sb.siteName}: {formatNumber(sb.qty)} {it.unit}
                              </span>
                            ))}
                          </div>
                        )}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono font-bold text-indigo-900">
                        {formatNumber(it.totalReceived)} <span className="text-[10px] text-slate-500">{it.unit}</span>
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono font-bold text-amber-800">
                        {formatNumber(it.totalUsed)} <span className="text-[10px] text-slate-500">{it.unit}</span>
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono text-slate-700">
                        {formatNumber(it.hqReturnedQty)}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono text-slate-700">
                        {formatNumber(it.siteReturnedQty)}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono font-black text-rose-800 bg-rose-50/40">
                        {formatNumber(it.returnedToClientQty)} <span className="text-[10px] font-semibold">{it.unit}</span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* MODE A: STEP 1 — HANDOVER & RETURN BALANCE */}
          {mode === 'handover' && !recState.isLocked && (
            <form onSubmit={handleHandoverSubmit} className="space-y-4">
              {preview.blockingRequests.length > 0 && (
                <div className="p-3.5 rounded-xl bg-rose-50 border-2 border-rose-300 text-xs text-rose-900 space-y-1">
                  <div className="font-extrabold flex items-center gap-1.5 text-rose-800">
                    <ShieldAlert className="w-4 h-4 shrink-0" />
                    <span>Blocking Pending / In-Transit FOC Requests Detected ({preview.blockingRequests.length})</span>
                  </div>
                  <p>
                    Please approve/accept or reject these FOC requests before handing over reconciliation so no stock is lost in transit:
                  </p>
                  <div className="flex flex-wrap gap-1.5 pt-1">
                    {preview.blockingRequests.map((req) => (
                      <span
                        key={req.id}
                        className="px-2 py-0.5 rounded bg-white border border-rose-300 font-mono font-bold text-[11px]"
                      >
                        {req.requestNoteNumber} ({req.status})
                      </span>
                    ))}
                  </div>
                </div>
              )}

              <div className="p-4 rounded-xl bg-rose-50/80 border border-rose-200 space-y-2 text-xs text-rose-950">
                <div className="font-extrabold flex items-center gap-1.5 text-rose-800">
                  <Lock className="w-4 h-4 shrink-0" />
                  <span>Permanent Material Lock Enforcement Rule</span>
                </div>
                <p className="leading-relaxed text-rose-900">
                  Once you submit Client FOC Reconciliation &amp; return the remaining balance ({formatNumber(totalReturnedSum)} units) to the client:
                </p>
                <ul className="list-disc pl-5 space-y-1 text-rose-900 font-medium">
                  <li>
                    <strong>All remaining FOC stock</strong> at Main Central Warehouse and Regional/Sub-Site yards for this project family will immediately drop to <strong>0</strong>.
                  </li>
                  <li>
                    FOC materials received for <strong>{rootProject.projectName}</strong> (and all its Sub-Projects) will be <strong>permanently blocked</strong> from Stock Requisitions, Sub-Site Issues, Team Dispatches, Daily Progress Material Usage, Cross-Project Overrides, and new FOC Receipts.
                  </li>
                  <li>
                    A <strong>Mandatory Reconciliation Stage Completion Task</strong> will be created until the official client sign-off &amp; stage completion checklist is finalized.
                  </li>
                </ul>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Official Reconciliation / Balance Return Ref No *
                  </label>
                  <input
                    type="text"
                    required
                    value={handoverRefNo}
                    onChange={(e) => setHandoverRefNo(e.target.value)}
                    placeholder="e.g. REC-2026-PRJ001 / Client GRN No"
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl text-xs font-mono font-bold bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Handover &amp; Return Remarks (Optional)
                  </label>
                  <input
                    type="text"
                    value={handoverNotes}
                    onChange={(e) => setHandoverNotes(e.target.value)}
                    placeholder="e.g. Returned unused cable & ONTs to Client Regional Store"
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl text-xs font-medium bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900"
                  />
                </div>
              </div>

              <label className="flex items-start gap-2.5 p-3.5 rounded-xl bg-amber-50 border border-amber-300 cursor-pointer text-xs font-bold text-amber-950">
                <input
                  type="checkbox"
                  checked={confirmPermanentLock}
                  onChange={(e) => setConfirmPermanentLock(e.target.checked)}
                  className="mt-0.5 rounded border-amber-400 text-rose-600 focus:ring-rose-500"
                />
                <span>
                  I confirm that the FOC Reconciliation Statement has been handed over and the remaining unused FOC balance ({formatNumber(totalReturnedSum)} units) is returned to the client. I understand that all FOC materials received for this project will be permanently locked and unusable anywhere in the system.
                </span>
              </label>

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-200">
                <button
                  type="button"
                  onClick={onClose}
                  className="px-4 py-2 border border-slate-300 rounded-xl text-xs font-bold text-slate-700 hover:bg-slate-50 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting || preview.blockingRequests.length > 0}
                  className="px-5 py-2.5 bg-rose-600 hover:bg-rose-700 disabled:opacity-50 disabled:cursor-not-allowed text-white rounded-xl text-xs font-extrabold shadow-md inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Lock className="w-4 h-4" />
                  <span>{isSubmitting ? 'Submitting...' : 'Submit Reconciliation, Return Balance & Lock Materials'}</span>
                </button>
              </div>
            </form>
          )}

          {/* MODE B: STEP 2 — MANDATORY RECONCILIATION STAGE COMPLETION TASK */}
          {mode === 'complete-stage' && recState.isLocked && !recState.isReconciliationCompleted && (
            <form onSubmit={handleCompleteStageSubmit} className="space-y-4">
              <div className="p-4 rounded-xl bg-amber-50 border-2 border-amber-400 space-y-2 text-xs text-amber-950">
                <div className="font-extrabold flex items-center gap-2 text-amber-900">
                  <ClipboardCheck className="w-4 h-4 text-amber-700 shrink-0" />
                  <span>Mandatory Project Stage Completion Task Pending</span>
                </div>
                <p className="text-amber-900 leading-relaxed">
                  Client FOC materials for <strong>{rootProject.projectName}</strong> are already <strong>permanently locked</strong> (Handover Ref:{' '}
                  <strong className="font-mono">{rec?.handoverRefNo}</strong>, submitted by {rec?.handoverSubmittedBy}). To finalize the project lifecycle, you <strong>must complete the Reconciliation Stage</strong> below.
                </p>
              </div>

              <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-2.5">
                <div className="text-xs font-extrabold text-slate-800 uppercase tracking-wider">
                  Mandatory Verification Checklist (All 3 Required)
                </div>

                <label className="flex items-start gap-2.5 p-2.5 bg-white border border-slate-200 rounded-xl cursor-pointer text-xs font-semibold text-slate-800">
                  <input
                    type="checkbox"
                    checked={checkHandover}
                    onChange={(e) => setCheckHandover(e.target.checked)}
                    className="mt-0.5 rounded border-slate-300 text-emerald-600 focus:ring-emerald-500"
                  />
                  <span>1. Official Client FOC Reconciliation Statement handed over &amp; verified with the Client / Principal.</span>
                </label>

                <label className="flex items-start gap-2.5 p-2.5 bg-white border border-slate-200 rounded-xl cursor-pointer text-xs font-semibold text-slate-800">
                  <input
                    type="checkbox"
                    checked={checkBalanceReturned}
                    onChange={(e) => setCheckBalanceReturned(e.target.checked)}
                    className="mt-0.5 rounded border-slate-300 text-emerald-600 focus:ring-emerald-500"
                  />
                  <span>
                    2. All remaining unused FOC material balance ({formatNumber(totalReturnedSum)} units) physically returned to Client store with receipt.
                  </span>
                </label>

                <label className="flex items-start gap-2.5 p-2.5 bg-white border border-slate-200 rounded-xl cursor-pointer text-xs font-semibold text-slate-800">
                  <input
                    type="checkbox"
                    checked={checkZeroFieldStock}
                    onChange={(e) => setCheckZeroFieldStock(e.target.checked)}
                    className="mt-0.5 rounded border-slate-300 text-emerald-600 focus:ring-emerald-500"
                  />
                  <span>3. Confirmed zero project FOC materials remain unreturned at Central HQ, Regional/Sub-Site yards, or Field Teams.</span>
                </label>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1 flex items-center gap-1">
                    <UserCheck className="w-3.5 h-3.5 text-emerald-600" />
                    <span>Client / Principal Sign-off Officer Name *</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={clientSignoffName}
                    onChange={(e) => setClientSignoffName(e.target.value)}
                    placeholder="e.g. Eng. K. Perera (Client Store Manager)"
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl text-xs font-semibold bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-600"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Final Reconciliation Closure Remarks (Optional)
                  </label>
                  <input
                    type="text"
                    value={completionRemarks}
                    onChange={(e) => setCompletionRemarks(e.target.value)}
                    placeholder="e.g. Zero variance certified, ready for final billing"
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl text-xs font-medium bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-600"
                  />
                </div>
              </div>

              <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-200">
                <span className="text-[11px] text-slate-500">
                  Completing officer: <strong className="text-slate-800">{currentUser?.fullName || 'Authorized Officer'}</strong>
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={onClose}
                    className="px-4 py-2 border border-slate-300 rounded-xl text-xs font-bold text-slate-700 hover:bg-slate-50 cursor-pointer"
                  >
                    Do Later (Task Stays Pending)
                  </button>
                  <button
                    type="submit"
                    disabled={isSubmitting}
                    className="px-5 py-2.5 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 disabled:cursor-not-allowed text-white rounded-xl text-xs font-extrabold shadow-md inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <PackageCheck className="w-4 h-4" />
                    <span>{isSubmitting ? 'Completing...' : 'Complete Reconciliation Stage & Close Project'}</span>
                  </button>
                </div>
              </div>
            </form>
          )}

          {/* MODE C: COMPLETED RECONCILIATION CERTIFICATE SUMMARY */}
          {mode === 'summary' && rec && (
            <div className="space-y-4">
              <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-300 grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <div>
                  <div className="text-[10px] font-extrabold uppercase text-emerald-700">Reconciliation Status</div>
                  <div className="font-extrabold text-emerald-950 flex items-center gap-1.5 mt-0.5">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                    <span>{rec.status}</span>
                  </div>
                </div>
                <div>
                  <div className="text-[10px] font-extrabold uppercase text-emerald-700">Handover &amp; Return Ref No</div>
                  <div className="font-mono font-extrabold text-slate-900 mt-0.5">{rec.handoverRefNo}</div>
                </div>
                <div>
                  <div className="text-[10px] font-extrabold uppercase text-emerald-700">Handover &amp; Balance Return</div>
                  <div className="font-semibold text-slate-800 mt-0.5">
                    {rec.handoverSubmittedBy} · {formatDateTime(rec.handoverSubmittedAt)}
                  </div>
                </div>
                <div>
                  <div className="text-[10px] font-extrabold uppercase text-emerald-700">Reconciliation Stage Completed</div>
                  <div className="font-semibold text-slate-800 mt-0.5">
                    {rec.stageCompletedBy || '—'} · {formatDateTime(rec.stageCompletedAt)}
                  </div>
                </div>
                <div>
                  <div className="text-[10px] font-extrabold uppercase text-emerald-700">Client Sign-off Officer</div>
                  <div className="font-bold text-slate-900 mt-0.5">{rec.clientSignoffName || '—'}</div>
                </div>
                <div>
                  <div className="text-[10px] font-extrabold uppercase text-emerald-700">Material Lock State</div>
                  <div className="font-extrabold text-rose-700 flex items-center gap-1 mt-0.5">
                    <Lock className="w-3.5 h-3.5" />
                    <span>Permanently Locked (0 Usable FOC Stock)</span>
                  </div>
                </div>
                {(rec.notes || rec.completionRemarks) && (
                  <div className="sm:col-span-2 pt-2 border-t border-emerald-200/80">
                    <div className="text-[10px] font-extrabold uppercase text-emerald-700">Remarks</div>
                    <div className="text-slate-700 mt-0.5">
                      {[rec.notes, rec.completionRemarks].filter(Boolean).join(' — ')}
                    </div>
                  </div>
                )}
              </div>

              <div className="flex justify-end pt-2 border-t border-slate-200">
                <button
                  type="button"
                  onClick={onClose}
                  className="px-5 py-2 bg-slate-900 hover:bg-slate-800 text-white rounded-xl text-xs font-bold cursor-pointer"
                >
                  Close Summary
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

interface MandatoryFocReconciliationBannerProps {
  onOpenProjectTask: (projectId: string) => void;
  compact?: boolean;
}

export const MandatoryFocReconciliationBanner: React.FC<MandatoryFocReconciliationBannerProps> = ({
  onOpenProjectTask,
  compact = false,
}) => {
  const { pendingFocReconciliationTasks } = useStock();

  if (!pendingFocReconciliationTasks || pendingFocReconciliationTasks.length === 0) {
    return null;
  }

  return (
    <div
      className={`rounded-2xl border-2 border-amber-400 bg-amber-50/95 shadow-sm ${
        compact ? 'p-3.5' : 'p-4 sm:p-5'
      } space-y-3`}
    >
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div className="flex items-start gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-amber-500 text-white flex items-center justify-center shrink-0 shadow-xs">
            <ClipboardCheck className="w-5 h-5" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="text-xs sm:text-sm font-extrabold text-amber-950">
                Mandatory Task Pending: Complete Project FOC Reconciliation Stage ({pendingFocReconciliationTasks.length})
              </h3>
              <span className="px-2 py-0.5 rounded bg-rose-600 text-white text-[10px] font-extrabold uppercase">
                Action Required
              </span>
            </div>
            <p className="text-[11px] sm:text-xs text-amber-900 mt-0.5 leading-relaxed">
              FOC reconciliation has been handed over &amp; remaining balance returned (all project FOC materials are already permanently locked). Please complete the mandatory Reconciliation Stage sign-off for the project(s) below:
            </p>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
        {pendingFocReconciliationTasks.map((proj) => (
          <div
            key={proj.id}
            className="bg-white border border-amber-300 rounded-xl p-3 flex items-center justify-between gap-3 shadow-2xs"
          >
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 flex-wrap">
                <span className="px-1.5 py-0.5 rounded bg-slate-900 text-white font-mono text-[10px] font-bold">
                  {proj.projectId}
                </span>
                <span className="px-1.5 py-0.5 rounded bg-rose-100 text-rose-800 border border-rose-200 text-[10px] font-extrabold inline-flex items-center gap-1">
                  <Lock className="w-2.5 h-2.5" />
                  <span>Materials Locked</span>
                </span>
                {proj.focReconciliation?.handoverRefNo && (
                  <span className="text-[10px] font-mono font-bold text-slate-600">
                    Ref: {proj.focReconciliation.handoverRefNo}
                  </span>
                )}
              </div>
              <div className="text-xs font-extrabold text-slate-900 truncate mt-1">{proj.projectName}</div>
              <div className="text-[11px] text-slate-600">
                Returned Balance:{' '}
                <strong className="font-mono text-rose-700">
                  {formatNumber(proj.focReconciliation?.totalReturnedToClientUnits || 0)} units
                </strong>
                {proj.focReconciliation?.clientName ? ` · Client: ${proj.focReconciliation.clientName}` : ''}
              </div>
            </div>

            <button
              type="button"
              onClick={() => onOpenProjectTask(proj.id)}
              className="px-3 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-extrabold shadow-xs inline-flex items-center gap-1.5 shrink-0 cursor-pointer transition"
            >
              <ClipboardCheck className="w-3.5 h-3.5" />
              <span>Complete Stage</span>
            </button>
          </div>
        ))}
      </div>
    </div>
  );
};
