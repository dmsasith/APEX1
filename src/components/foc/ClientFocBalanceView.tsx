import React, { useEffect, useMemo, useState, useCallback } from 'react';
import {
  AlertTriangle,
  ArrowRightLeft,
  Building2,
  Calendar,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  Download,
  FileSpreadsheet,
  Filter,
  FolderKanban,
  Gift,
  Globe2,
  Loader2,
  Lock,
  MapPin,
  RotateCcw,
  Search,
  Settings,
  Table2,
  X,
} from 'lucide-react';
import { useStock } from '../../context/StockContext';
import { isReadOnlyViewer, isSuperAdmin, ProjectReconciliationStage } from '../../types';
import {
  buildFocReconciliationDataset,
  FocReconciliationFilterState,
  FocScopeMode,
  FocStageFilter,
  getClientItemCodeLabel,
  getProjectManagerLabel,
  getStageDisplayLabel,
  SltStageJobRow,
} from '../../utils/focReconciliationUtils';
import {
  exportSltAnnex1Workbook,
  exportStandardFocBalanceCsv,
  exportStandardFocBalanceExcel,
} from '../../utils/focExcelExporter';
import { SystemConfigModal } from '../common/SystemConfigModal';
import { FocStageStepper } from './FocStageStepper';
import { FocExcessResolutionModal } from './FocExcessResolutionModal';

type BalanceModeTab = 'standard' | 'slt_annex1';
type SltSheetSubTab = 'stores' | 'physical' | 'wip_pat' | 'pat_completed' | 'summary';

function formatQty(val: number): string {
  if (!Number.isFinite(val)) return '0';
  return Number(val).toLocaleString(undefined, { maximumFractionDigits: 3 });
}

function getTodayIso(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/**
 * Computes consecutive SLT Reference vertical rowSpan counts to mirror the official
 * Annex 1 Excel Sheet 3 & Sheet 4 column A vertical merge layout in the browser preview.
 */
function computeReferenceRowSpans(rows: SltStageJobRow[]): number[] {
  const spans = new Array<number>(rows.length).fill(1);
  let i = 0;
  while (i < rows.length) {
    const ref = (rows[i].sltReference || '').trim();
    let j = i + 1;
    while (j < rows.length && ref && (rows[j].sltReference || '').trim() === ref) {
      spans[j] = 0;
      j++;
    }
    spans[i] = j - i;
    i = j;
  }
  return spans;
}

export const ClientFocBalanceView: React.FC = () => {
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
    currentUser,
    activeCountry,
    isSriLankaTenant,
    showSltAnnex1Tab,
    updateProject,
    updateSltReconciliationMeta,
    updateStandardFocReconciliationMeta,
  } = useStock();

  const isViewer = isReadOnlyViewer(currentUser?.role);
  const isCentralAdmin = !isViewer && (isSuperAdmin(currentUser?.role) || currentUser?.username === 'admin');

  const [activeMode, setActiveMode] = useState<BalanceModeTab>(() =>
    showSltAnnex1Tab ? 'slt_annex1' : 'standard'
  );
  const [hasUserPickedMode, setHasUserPickedMode] = useState(false);
  const [activeSltSheet, setActiveSltSheet] = useState<SltSheetSubTab>('summary');
  const [reportDate, setReportDate] = useState<string>(getTodayIso);
  const [showConfigModal, setShowConfigModal] = useState(false);
  const [showPreExportReviewModal, setShowPreExportReviewModal] = useState(false);
  const [excessModalProjectId, setExcessModalProjectId] = useState<string | null>(null);

  const [filters, setFilters] = useState<FocReconciliationFilterState>({
    scopeMode: 'all',
    storeId: '',
    projectId: '',
    clientName: '',
    projectManager: '',
    stageFilter: 'all_incl_completed',
    search: '',
  });

  // Inline editing drafts so typing never jitters on every keystroke while still auto-saving on blur / Enter
  const [stdQtyDrafts, setStdQtyDrafts] = useState<Record<string, string>>({});
  const [stdRemarksDrafts, setStdRemarksDrafts] = useState<Record<string, string>>({});
  const [sltQtyDrafts, setSltQtyDrafts] = useState<Record<string, string>>({});
  const [sltRemarksDrafts, setSltRemarksDrafts] = useState<Record<string, string>>({});

  const [exportingType, setExportingType] = useState<'none' | 'std_xlsx' | 'std_csv' | 'slt_xlsx'>('none');
  const [toast, setToast] = useState<{ type: 'success' | 'error' | 'info'; message: string } | null>(null);

  // Keep default synced with showSltAnnex1Tab and auto-reset to Standard if disabled
  useEffect(() => {
    if (!showSltAnnex1Tab && activeMode === 'slt_annex1') {
      setActiveMode('standard');
    } else if (showSltAnnex1Tab && !hasUserPickedMode && activeMode !== 'slt_annex1') {
      setActiveMode('slt_annex1');
    }
  }, [showSltAnnex1Tab, activeMode, hasUserPickedMode]);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 5000);
    return () => clearTimeout(t);
  }, [toast]);

  const dataset = useMemo(
    () =>
      buildFocReconciliationDataset({
        config,
        sites,
        items,
        projects,
        clients,
        clientFreeIssues,
        stockRequests,
        projectUsages,
        branchReturns,
        filters,
      }),
    [
      config,
      sites,
      items,
      projects,
      clients,
      clientFreeIssues,
      stockRequests,
      projectUsages,
      branchReturns,
      filters,
    ]
  );

  const hasActiveFilters = Boolean(
    filters.scopeMode !== 'all' ||
      filters.storeId ||
      filters.projectId ||
      filters.clientName ||
      filters.projectManager ||
      filters.stageFilter !== 'all_incl_completed' ||
      filters.search.trim()
  );

  const handleResetFilters = useCallback(() => {
    setFilters({
      scopeMode: 'all',
      storeId: '',
      projectId: '',
      clientName: '',
      projectManager: '',
      stageFilter: 'all_incl_completed',
      search: '',
    });
  }, []);

  const handleScopeModeChange = useCallback((mode: FocScopeMode) => {
    setFilters((prev) => ({
      ...prev,
      scopeMode: mode,
      storeId: mode === 'all' ? '' : prev.storeId,
      projectId: mode === 'all' ? '' : prev.projectId,
    }));
  }, []);

  const navigateTo = useCallback((tab: string) => {
    window.dispatchEvent(new CustomEvent('app-navigate', { detail: tab }));
  }, []);

  // Support deep-link event from Dashboard Overdue 4+ Days reminder banner
  useEffect(() => {
    const applyPendingOverdueFilter = () => {
      try {
        if (sessionStorage.getItem('apexstox_foc_filter_overdue') === '1') {
          sessionStorage.removeItem('apexstox_foc_filter_overdue');
          setFilters((prev) => ({ ...prev, stageFilter: 'overdue_4_days' }));
        }
      } catch {
        // ignore storage access issues
      }
    };
    applyPendingOverdueFilter();
    const handler = () => applyPendingOverdueFilter();
    window.addEventListener('foc-filter-overdue', handler);
    return () => window.removeEventListener('foc-filter-overdue', handler);
  }, []);

  const handleProjectStageChange = useCallback(
    (projectId: string, projectRefLabel: string, nextStage: ProjectReconciliationStage) => {
      if (isViewer || !projectId) return;
      try {
        updateProject(projectId, {
          reconciliationStage: nextStage,
          stageUpdatedAt: new Date().toISOString(),
        });
        setToast({
          type: 'success',
          message: `Updated ${projectRefLabel} stage to "${getStageDisplayLabel(nextStage)}".`,
        });
      } catch (err) {
        setToast({
          type: 'error',
          message: err instanceof Error ? err.message : 'Unable to update project stage.',
        });
      }
    },
    [isViewer, updateProject]
  );

  // Commit inline Standard Client Statement Qty
  const commitStandardQty = useCallback(
    (metaKey: string, raw: string) => {
      if (isViewer) return;
      const trimmed = raw.trim();
      if (trimmed === '') {
        updateStandardFocReconciliationMeta(metaKey, { clientStatementQty: undefined });
      } else {
        const parsed = Number(trimmed);
        if (Number.isFinite(parsed) && parsed >= 0) {
          updateStandardFocReconciliationMeta(metaKey, { clientStatementQty: parsed });
        }
      }
      setStdQtyDrafts((prev) => {
        const next = { ...prev };
        delete next[metaKey];
        return next;
      });
    },
    [isViewer, updateStandardFocReconciliationMeta]
  );

  const commitStandardRemarks = useCallback(
    (metaKey: string, raw: string) => {
      if (isViewer) return;
      updateStandardFocReconciliationMeta(metaKey, { remarks: raw.trim() });
      setStdRemarksDrafts((prev) => {
        const next = { ...prev };
        delete next[metaKey];
        return next;
      });
    },
    [isViewer, updateStandardFocReconciliationMeta]
  );

  // Commit inline SLT Summary Qty [a] & Remarks
  const commitSltQty = useCallback(
    (metaKey: string, raw: string) => {
      if (isViewer) return;
      const trimmed = raw.trim();
      const parsed = trimmed === '' ? 0 : Number(trimmed);
      if (Number.isFinite(parsed) && parsed >= 0) {
        updateSltReconciliationMeta(metaKey, { sltSystemQty: parsed });
      }
      setSltQtyDrafts((prev) => {
        const next = { ...prev };
        delete next[metaKey];
        return next;
      });
    },
    [isViewer, updateSltReconciliationMeta]
  );

  const commitSltRemarks = useCallback(
    (metaKey: string, raw: string) => {
      if (isViewer) return;
      updateSltReconciliationMeta(metaKey, { remarks: raw.trim() });
      setSltRemarksDrafts((prev) => {
        const next = { ...prev };
        delete next[metaKey];
        return next;
      });
    },
    [isViewer, updateSltReconciliationMeta]
  );

  // Exports
  const handleExportStandardCsv = () => {
    setExportingType('std_csv');
    try {
      exportStandardFocBalanceCsv({ dataset, config, reportDate });
      setToast({
        type: 'success',
        message: `Exported ${dataset.standardRows.length} filtered FOC balance row(s) to CSV.`,
      });
    } catch (err) {
      setToast({
        type: 'error',
        message: err instanceof Error ? err.message : 'Failed to export CSV report.',
      });
    } finally {
      setExportingType('none');
    }
  };

  const handleExportStandardExcel = async () => {
    setExportingType('std_xlsx');
    try {
      await exportStandardFocBalanceExcel({
        dataset,
        config,
        reportDate,
        filters,
        isSriLanka: isSriLankaTenant,
      });
      setToast({
        type: 'success',
        message: `Exported Standard Client FOC Balance (.xlsx) for ${dataset.standardRows.length} row(s).`,
      });
    } catch (err) {
      setToast({
        type: 'error',
        message: err instanceof Error ? err.message : 'Failed to generate Excel workbook.',
      });
    } finally {
      setExportingType('none');
    }
  };

  const executeExportSltAnnex1 = async () => {
    setShowPreExportReviewModal(false);
    setExportingType('slt_xlsx');
    try {
      await exportSltAnnex1Workbook({ dataset, config, reportDate });
      setToast({
        type: 'success',
        message: `Generated Official 5-Sheet SLT Annex 1 Workbook (${dataset.sltSummaryRows.length} summary item(s)).`,
      });
    } catch (err) {
      setToast({
        type: 'error',
        message: err instanceof Error ? err.message : 'Failed to generate SLT Annex 1 workbook.',
      });
    } finally {
      setExportingType('none');
    }
  };

  const handleRequestExportSltAnnex1 = () => {
    setShowPreExportReviewModal(true);
  };

  const wipSpans = useMemo(
    () => computeReferenceRowSpans(dataset.sltWipPatRows),
    [dataset.sltWipPatRows]
  );
  const patSpans = useMemo(
    () => computeReferenceRowSpans(dataset.sltPatCompletedRows),
    [dataset.sltPatCompletedRows]
  );

  const clientCodeLabel = getClientItemCodeLabel(isSriLankaTenant);
  const projectManagerLabel = getProjectManagerLabel(isSriLankaTenant);

  const sltSubTabs: Array<{ id: SltSheetSubTab; label: string; count: number }> = [
    { id: 'stores', label: '1. Store Location Details', count: dataset.sltStoreRows.length },
    { id: 'physical', label: '2. Physical Stock details', count: dataset.sltPhysicalRows.length },
    { id: 'wip_pat', label: '3. WIP-PAT pending', count: dataset.sltWipPatRows.length },
    { id: 'pat_completed', label: '4. PAT Completed (Invoice HQ Submission Pending)', count: dataset.sltPatCompletedRows.length },
    { id: 'summary', label: '5. Summary', count: dataset.sltSummaryRows.length },
  ];

  const renderStageLabel = (stage: Parameters<typeof getStageDisplayLabel>[0], isLocked: boolean) => {
    const label = getStageDisplayLabel(stage);
    const toneClass =
      stage === 'INVOICED_CLOSED'
        ? 'text-slate-600 bg-slate-100 border-slate-200'
        : stage === 'PAT_COMPLETED_INV_PENDING'
        ? 'text-indigo-700 bg-indigo-50 border-indigo-200'
        : stage === 'WIP_PAT_PENDING'
        ? 'text-amber-800 bg-amber-50 border-amber-200'
        : 'text-emerald-700 bg-emerald-50 border-emerald-200';
    return (
      <span
        className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded border text-[10px] font-semibold whitespace-nowrap ${toneClass}`}
      >
        {isLocked && <Lock className="w-2.5 h-2.5 shrink-0" />}
        <span>{label}</span>
      </span>
    );
  };

  return (
    <div className="space-y-4">
      {/* Inline Feedback Toast */}
      {toast && (
        <div
          role="status"
          className={`flex items-center justify-between gap-3 px-4 py-2.5 rounded-lg border text-xs font-semibold ${
            toast.type === 'success'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
              : toast.type === 'error'
              ? 'bg-rose-50 border-rose-200 text-rose-900'
              : 'bg-slate-50 border-slate-200 text-slate-800'
          }`}
        >
          <div className="flex items-center gap-2">
            {toast.type === 'success' ? (
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            ) : (
              <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0" />
            )}
            <span>{toast.message}</span>
          </div>
          <button
            type="button"
            onClick={() => setToast(null)}
            className="p-0.5 rounded hover:bg-black/5 cursor-pointer"
            aria-label="Dismiss notification"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Executive Theme-Synced Hero Header Banner */}
      <div className="relative bg-gradient-to-r from-slate-900 via-emerald-950 to-slate-900 text-white rounded-2xl p-6 sm:p-7 border border-white/15 shadow-[0_16px_36px_-14px_rgba(15,23,42,0.45),inset_0_1px_0_rgba(255,255,255,0.14)] overflow-hidden">
        <div className="relative z-10 flex flex-col 2xl:flex-row items-start 2xl:items-center justify-between gap-5">
          <div className="space-y-2 min-w-0 max-w-2xl">
            <div className="inline-flex flex-wrap items-center gap-2 px-3 py-1 rounded-full bg-emerald-500/15 text-emerald-200 border border-emerald-400/30 text-[11px] font-bold tracking-wider uppercase max-w-full">
              <ClipboardCheck className="w-3.5 h-3.5 text-emerald-300 shrink-0" />
              <span>Client FOC Reconciliation Ledger</span>
              {activeCountry && (
                <>
                  <span className="text-white/40" aria-hidden="true">·</span>
                  <span className="inline-flex items-center gap-1 normal-case tracking-normal">
                    <Globe2 className="w-3 h-3 shrink-0" />
                    <span>{activeCountry}</span>
                  </span>
                </>
              )}
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-white">
              Client FOC Balance &amp; Reconciliation
            </h1>
            <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
              Dedicated client-supplied Free-Of-Charge (FOC) inventory ledger strictly isolated from contractor-purchased stock — tracking all active and historical invoiced projects per drum, serial, and store.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <label className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl border border-white/25 bg-white/12 backdrop-blur-md text-xs text-white shadow-sm">
              <Calendar className="w-3.5 h-3.5 text-amber-200 shrink-0" />
              <span className="font-semibold text-white/85 whitespace-nowrap">Report Date</span>
              <input
                type="date"
                value={reportDate}
                onChange={(e) => setReportDate(e.target.value || getTodayIso())}
                className="bg-transparent text-white font-bold font-mono text-xs focus:outline-none [color-scheme:dark]"
              />
            </label>

            <button
              type="button"
              onClick={() => navigateTo('client-free-stock')}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl border border-white/30 bg-white/16 hover:bg-white/24 backdrop-blur-md text-xs font-bold text-white shadow-sm transition-all cursor-pointer whitespace-nowrap"
            >
              <Gift className="w-3.5 h-3.5 text-amber-200 shrink-0" />
              <span>FOC Stock-In Registry</span>
            </button>
          </div>
        </div>
      </div>

      {/* Mode Switcher Bar (SLT Reconciliation Format shown first & selected by default when enabled) */}
      <div className="bg-white border border-slate-200 rounded-xl px-4 py-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div className="inline-flex flex-wrap items-center gap-2 p-1.5 rounded-xl bg-slate-100/70 backdrop-blur-md border border-slate-200/80 w-fit">
          {showSltAnnex1Tab && (
            <button
              type="button"
              onClick={() => {
                setHasUserPickedMode(true);
                setActiveMode('slt_annex1');
              }}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 backdrop-blur-md border ${
                activeMode === 'slt_annex1'
                  ? 'bg-gradient-to-b from-indigo-100/95 to-violet-200/75 border-indigo-300/90 text-indigo-950 shadow-[0_4px_14px_-4px_rgba(99,102,241,0.4),inset_0_1px_0_rgba(255,255,255,0.95)] ring-1 ring-indigo-300/50'
                  : 'bg-indigo-50/55 hover:bg-indigo-100/70 border-indigo-200/75 text-indigo-800/85 shadow-[inset_0_1px_0_rgba(255,255,255,0.8)]'
              }`}
            >
              <FileSpreadsheet className={`w-3.5 h-3.5 ${activeMode === 'slt_annex1' ? 'text-indigo-700' : 'text-indigo-600/80'}`} />
              <span>SLT Reconciliation Format</span>
              <span
                className={`ml-0.5 px-1.5 py-0.5 rounded-md text-[10px] font-mono font-bold tabular-nums ${
                  activeMode === 'slt_annex1'
                    ? 'bg-white/80 text-indigo-900 border border-indigo-200/80'
                    : 'bg-white/60 text-indigo-700'
                }`}
              >
                5 Sheets
              </span>
            </button>
          )}

          <button
            type="button"
            onClick={() => {
              setHasUserPickedMode(true);
              setActiveMode('standard');
            }}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 backdrop-blur-md border ${
              activeMode === 'standard'
                ? 'bg-gradient-to-b from-sky-100/95 to-blue-200/75 border-sky-300/90 text-sky-950 shadow-[0_4px_14px_-4px_rgba(14,165,233,0.4),inset_0_1px_0_rgba(255,255,255,0.95)] ring-1 ring-sky-300/50'
                : 'bg-sky-50/55 hover:bg-sky-100/70 border-sky-200/75 text-sky-800/85 shadow-[inset_0_1px_0_rgba(255,255,255,0.8)]'
            }`}
          >
            <Table2 className={`w-3.5 h-3.5 ${activeMode === 'standard' ? 'text-sky-700' : 'text-sky-600/80'}`} />
            <span>Standard FOC Balance</span>
            <span
              className={`ml-0.5 px-1.5 py-0.5 rounded-md text-[10px] font-mono font-bold tabular-nums ${
                activeMode === 'standard'
                  ? 'bg-white/80 text-sky-900 border border-sky-200/80'
                  : 'bg-white/60 text-sky-700'
              }`}
            >
              {dataset.standardRows.length}
            </span>
          </button>
        </div>

        <div className="text-[11px] text-slate-500 flex items-center gap-2">
          <span>All filters below apply identically to live tables and exported Excel / CSV files.</span>
        </div>
      </div>

      {/* 4-Day Overdue Stage Reminder Banner */}
      {dataset.overdueProjects.length > 0 && (
        <div className="bg-gradient-to-r from-amber-50/95 via-orange-50/90 to-amber-50/95 border border-amber-300 rounded-xl p-3.5 shadow-2xs flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
          <div className="flex items-start gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-lg bg-amber-500 text-white flex items-center justify-center shrink-0 mt-0.5 shadow-2xs">
              <Clock className="w-4 h-4" />
            </div>
            <div className="min-w-0 space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs font-extrabold text-amber-950">
                  4+ Days Stage Aging Reminder: {dataset.overdueProjects.length} FOC Project{dataset.overdueProjects.length === 1 ? '' : 's'} Awaiting Stage Update
                </span>
                <span className="px-2 py-0.5 rounded-md bg-amber-200/80 border border-amber-300 text-[10px] font-bold text-amber-950">
                  4+ Days in WIP / PAT Completed
                </span>
              </div>
              <p className="text-[11px] text-amber-900/90 leading-snug">
                The following FOC projects have remained in <strong>WIP - PAT Pending</strong> or <strong>PAT Completed - Inv Pending</strong> for more than 4 days:{' '}
                <span className="font-mono font-semibold text-amber-950">
                  {dataset.overdueProjects
                    .slice(0, 4)
                    .map((p) => `${p.sltReference} (${p.stageAgeDays}d)`)
                    .join(', ')}
                  {dataset.overdueProjects.length > 4
                    ? ` +${dataset.overdueProjects.length - 4} more`
                    : ''}
                </span>
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() =>
                setFilters((prev) => ({
                  ...prev,
                  stageFilter:
                    prev.stageFilter === 'overdue_4_days' ? 'all_incl_completed' : 'overdue_4_days',
                }))
              }
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-bold transition-all cursor-pointer ${
                filters.stageFilter === 'overdue_4_days'
                  ? 'bg-amber-900 text-white border-amber-950 shadow-2xs'
                  : 'bg-white hover:bg-amber-100/80 text-amber-950 border-amber-300 shadow-2xs'
              }`}
            >
              <Filter className="w-3.5 h-3.5" />
              <span>
                {filters.stageFilter === 'overdue_4_days'
                  ? 'Showing Overdue (Click to Show All)'
                  : `Filter Overdue Projects (${dataset.overdueProjects.length})`}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setShowPreExportReviewModal(true)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-indigo-300 bg-indigo-50/90 hover:bg-indigo-100 text-indigo-950 text-xs font-bold transition-all cursor-pointer shadow-2xs"
            >
              <ClipboardCheck className="w-3.5 h-3.5 text-indigo-700" />
              <span>Review &amp; Advance Stages</span>
            </button>
          </div>
        </div>
      )}

      {/* Unified Multi-Axis Filter Bar */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          {/* Scope Mode Segmented Control */}
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              <Filter className="w-3 h-3" />
              <span>Scope</span>
            </span>
            <div className="inline-flex flex-wrap items-center gap-1.5 p-1 rounded-xl bg-slate-100/70 backdrop-blur-md border border-slate-200/80">
              {(
                [
                  {
                    id: 'all',
                    label: isSriLankaTenant ? 'All (Island-wide)' : 'All (Global)',
                    activeCls:
                      'bg-gradient-to-b from-sky-100/95 to-cyan-200/70 border-sky-300/90 text-sky-950 shadow-[0_3px_10px_-3px_rgba(14,165,233,0.38),inset_0_1px_0_rgba(255,255,255,0.95)] ring-1 ring-sky-300/45',
                    idleCls:
                      'bg-sky-50/55 hover:bg-sky-100/70 border-sky-200/70 text-sky-800/85 shadow-[inset_0_1px_0_rgba(255,255,255,0.8)]',
                  },
                  {
                    id: 'store',
                    label: 'Area / Store-wise',
                    activeCls:
                      'bg-gradient-to-b from-emerald-100/95 to-teal-200/70 border-emerald-300/90 text-emerald-950 shadow-[0_3px_10px_-3px_rgba(16,185,129,0.38),inset_0_1px_0_rgba(255,255,255,0.95)] ring-1 ring-emerald-300/45',
                    idleCls:
                      'bg-emerald-50/55 hover:bg-emerald-100/70 border-emerald-200/70 text-emerald-800/85 shadow-[inset_0_1px_0_rgba(255,255,255,0.8)]',
                  },
                  {
                    id: 'project',
                    label: 'Project-wise',
                    activeCls:
                      'bg-gradient-to-b from-amber-100/95 to-orange-200/65 border-amber-300/90 text-amber-950 shadow-[0_3px_10px_-3px_rgba(245,158,11,0.38),inset_0_1px_0_rgba(255,255,255,0.95)] ring-1 ring-amber-300/45',
                    idleCls:
                      'bg-amber-50/55 hover:bg-amber-100/70 border-amber-200/70 text-amber-800/85 shadow-[inset_0_1px_0_rgba(255,255,255,0.8)]',
                  },
                ] as Array<{ id: FocScopeMode; label: string; activeCls: string; idleCls: string }>
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => handleScopeModeChange(opt.id)}
                  className={`px-3 py-1 rounded-lg text-xs font-bold backdrop-blur-md border transition-all cursor-pointer ${
                    filters.scopeMode === opt.id ? opt.activeCls : opt.idleCls
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          {hasActiveFilters && (
            <button
              type="button"
              onClick={handleResetFilters}
              className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg border border-rose-200/90 bg-gradient-to-b from-rose-50/90 to-pink-100/60 hover:from-rose-100/90 hover:to-pink-100/85 backdrop-blur-md text-xs font-bold text-rose-800 shadow-[0_2px_8px_-3px_rgba(244,63,94,0.25),inset_0_1px_0_rgba(255,255,255,0.9)] transition-all cursor-pointer"
            >
              <RotateCcw className="w-3 h-3 text-rose-600" />
              <span>Reset Filters</span>
            </button>
          )}
        </div>

        {/* Multi-Axis Dropdowns + Search */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-2.5">
          {/* Store / Branch / Area */}
          <div>
            <label className="block text-[10px] font-semibold uppercase tracking-wider text-slate-500 mb-1">
              Store / Branch / Area
            </label>
            <select
              value={filters.storeId}
              onChange={(e) =>
                setFilters((prev) => ({
                  ...prev,
                  storeId: e.target.value,
                  scopeMode: e.target.value && prev.scopeMode === 'all' ? 'store' : prev.scopeMode,
                }))
              }
              className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white text-xs text-slate-800 focus:outline-none focus:border-slate-400"
            >
              <option value="">All Stores ({dataset.filterOptions.stores.length})</option>
              {dataset.filterOptions.stores.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
          </div>

          {/* Project / Reference */}
          <div>
            <label className="block text-[10px] font-semibold uppercase tracking-wider text-slate-500 mb-1">
              Project / Reference
            </label>
            <select
              value={filters.projectId}
              onChange={(e) =>
                setFilters((prev) => ({
                  ...prev,
                  projectId: e.target.value,
                  scopeMode: e.target.value && prev.scopeMode === 'all' ? 'project' : prev.scopeMode,
                }))
              }
              className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white text-xs text-slate-800 focus:outline-none focus:border-slate-400"
            >
              <option value="">All Projects ({dataset.filterOptions.projects.length})</option>
              {dataset.filterOptions.projects.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.label}
                </option>
              ))}
            </select>
          </div>

          {/* Client */}
          <div>
            <label className="block text-[10px] font-semibold uppercase tracking-wider text-slate-500 mb-1">
              Client
            </label>
            {activeMode === 'slt_annex1' ? (
              <div
                title="SLT Annex 1 automatically filters strictly to Sri Lanka Telecom (SLT) records"
                className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 bg-slate-50 text-xs font-semibold text-slate-700 truncate"
              >
                Sri Lanka Telecom (SLT) Only
              </div>
            ) : (
              <select
                value={filters.clientName}
                onChange={(e) => setFilters((prev) => ({ ...prev, clientName: e.target.value }))}
                className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white text-xs text-slate-800 focus:outline-none focus:border-slate-400"
              >
                <option value="">All Clients ({dataset.filterOptions.clients.length})</option>
                {dataset.filterOptions.clients.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            )}
          </div>

          {/* Project Manager */}
          <div>
            <label className="block text-[10px] font-semibold uppercase tracking-wider text-slate-500 mb-1">
              {projectManagerLabel}
            </label>
            <select
              value={filters.projectManager}
              onChange={(e) => setFilters((prev) => ({ ...prev, projectManager: e.target.value }))}
              className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white text-xs text-slate-800 focus:outline-none focus:border-slate-400"
            >
              <option value="">
                All Managers ({dataset.filterOptions.projectManagers.length})
              </option>
              {dataset.filterOptions.projectManagers.map((pm) => (
                <option key={pm} value={pm}>
                  {pm}
                </option>
              ))}
            </select>
          </div>

          {/* Stage / Status */}
          <div>
            <label className="block text-[10px] font-semibold uppercase tracking-wider text-slate-500 mb-1">
              Stage / Status
            </label>
            <select
              value={filters.stageFilter}
              onChange={(e) =>
                setFilters((prev) => ({ ...prev, stageFilter: e.target.value as FocStageFilter }))
              }
              className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white text-xs text-slate-800 focus:outline-none focus:border-slate-400"
            >
              <option value="all_incl_completed">All (Incl. Invoiced / Closed)</option>
              <option value="active_only">Active Only (Excl. Invoiced)</option>
              <option value="overdue_4_days">
                Overdue 4+ Days ({dataset.overdueProjects.length})
              </option>
              <option value="UNISSUED_STORE">1. In Stock / Store</option>
              <option value="WIP_PAT_PENDING">2. WIP - PAT Pending</option>
              <option value="PAT_COMPLETED_INV_PENDING">3. PAT Completed - Inv Pending</option>
              <option value="EXCESS_RETURNED">4. Excess Resolved</option>
              <option value="INVOICED_CLOSED">5. Invoiced / Closed</option>
            </select>
          </div>

          {/* Search */}
          <div>
            <label className="block text-[10px] font-semibold uppercase tracking-wider text-slate-500 mb-1">
              Search Ledger
            </label>
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={filters.search}
                onChange={(e) => setFilters((prev) => ({ ...prev, search: e.target.value }))}
                placeholder="Code, Item, Drum, Ref..."
                className="w-full pl-8 pr-2.5 py-1.5 rounded-lg border border-slate-200 bg-white text-xs text-slate-800 placeholder:text-slate-400 focus:outline-none focus:border-slate-400"
              />
            </div>
          </div>
        </div>
      </div>

      {/* =================================================================== */}
      {/* TAB 1: STANDARD CLIENT FOC BALANCE (UNIVERSAL)                      */}
      {/* =================================================================== */}
      {activeMode === 'standard' && (
        <div className="space-y-4">
          {/* 4-Column Flat KPI Summary Strip */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <div className="bg-white border border-slate-200 rounded-xl p-4">
              <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                Total FOC Received
              </div>
              <div className="mt-1.5 text-2xl font-bold font-mono tabular-nums text-slate-900">
                {formatQty(dataset.standardTotals.focReceived)}
              </div>
              <div className="mt-1 text-[11px] text-slate-500">
                Across {dataset.standardRows.length} tracked lot / drum row(s)
              </div>
            </div>

            <div className="bg-white border border-slate-200 rounded-xl p-4">
              <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                Issued / Consumed on Jobs
              </div>
              <div className="mt-1.5 text-2xl font-bold font-mono tabular-nums text-slate-900">
                {formatQty(dataset.standardTotals.issuedConsumed)}
              </div>
              <div className="mt-1 text-[11px] text-slate-500">
                Installed &amp; recorded usage (incl. wastage)
              </div>
            </div>

            <div className="bg-white border border-slate-200 rounded-xl p-4">
              <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                Excess / Returned
              </div>
              <div className="mt-1.5 text-2xl font-bold font-mono tabular-nums text-slate-900">
                {formatQty(dataset.standardTotals.excessReturned)}
              </div>
              <div className="mt-1 text-[11px] text-slate-500">
                Returned to main store or handed back to client
              </div>
            </div>

            <div className="bg-white border border-slate-200 rounded-xl p-4">
              <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                Current Physical FOC Balance
              </div>
              <div className="mt-1.5 text-2xl font-bold font-mono tabular-nums text-emerald-700">
                {formatQty(dataset.standardTotals.physicalBalance)}
              </div>
              <div className="mt-1 text-[11px] text-slate-500 flex items-center justify-between gap-2">
                <span>In-store unissued &amp; excess</span>
                {dataset.standardTotals.clientStatementTotal > 0 && (
                  <span
                    className={`font-mono font-semibold tabular-nums ${
                      dataset.standardTotals.netVariance === 0
                        ? 'text-emerald-700'
                        : dataset.standardTotals.netVariance < 0
                        ? 'text-rose-600'
                        : 'text-amber-700'
                    }`}
                  >
                    Var: {dataset.standardTotals.netVariance > 0 ? '+' : ''}
                    {formatQty(dataset.standardTotals.netVariance)}
                  </span>
                )}
              </div>
            </div>
          </div>

          {/* Standard FOC Ledger Table Surface */}
          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="px-4 py-3 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
              <div>
                <h2 className="text-sm font-bold text-slate-900">
                  Universal Client FOC Material Balance Ledger
                </h2>
                <p className="text-[11px] text-slate-500">
                  Enter optional Client Statement Qty inline to compute live reconciliation variance per drum, serial, or item lot.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  disabled={exportingType !== 'none'}
                  onClick={handleExportStandardCsv}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-sky-200/90 bg-gradient-to-b from-sky-50/95 to-blue-100/60 hover:from-sky-100/95 hover:to-blue-100/85 backdrop-blur-md text-xs font-bold text-sky-900 shadow-[0_2px_10px_-3px_rgba(14,165,233,0.28),inset_0_1px_0_rgba(255,255,255,0.92)] disabled:opacity-50 transition-all cursor-pointer"
                >
                  {exportingType === 'std_csv' ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin text-sky-600" />
                  ) : (
                    <Download className="w-3.5 h-3.5 text-sky-600" />
                  )}
                  <span>Export .csv</span>
                </button>
                <button
                  type="button"
                  disabled={exportingType !== 'none'}
                  onClick={handleExportStandardExcel}
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl border border-emerald-300/90 bg-gradient-to-b from-emerald-50/95 to-teal-100/75 hover:from-emerald-100/95 hover:to-teal-200/75 backdrop-blur-md text-xs font-bold text-emerald-950 shadow-[0_3px_12px_-4px_rgba(16,185,129,0.35),inset_0_1px_0_rgba(255,255,255,0.92)] disabled:opacity-50 transition-all cursor-pointer"
                >
                  {exportingType === 'std_xlsx' ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin text-emerald-700" />
                  ) : (
                    <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-700" />
                  )}
                  <span>Export .xlsx</span>
                </button>
              </div>
            </div>

            {dataset.standardRows.length === 0 ? (
              <div className="py-14 px-6 text-center space-y-2">
                <p className="text-sm font-semibold text-slate-800">
                  No Client FOC balance records match the current filters.
                </p>
                <p className="text-xs text-slate-500 max-w-md mx-auto">
                  Record client-supplied materials under <span className="font-semibold text-slate-700">Client Free Stock (FOC)</span> or reset your active filters to view all historical and active FOC balances.
                </p>
                {hasActiveFilters && (
                  <button
                    type="button"
                    onClick={handleResetFilters}
                    className="mt-2 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 text-xs font-semibold text-slate-700 cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>Clear All Filters</span>
                  </button>
                )}
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="bg-slate-50 border-b border-slate-200 text-[10px] font-bold uppercase tracking-wider text-slate-600">
                      <th className="py-2.5 px-3 whitespace-nowrap">Client</th>
                      <th className="py-2.5 px-3 whitespace-nowrap">Store / Branch</th>
                      <th className="py-2.5 px-3 whitespace-nowrap">Project / Ref &amp; Stage</th>
                      <th className="py-2.5 px-3 whitespace-nowrap">Item Code</th>
                      <th className="py-2.5 px-3 min-w-[180px]">Item Description</th>
                      <th className="py-2.5 px-3 whitespace-nowrap">Drum / Serial</th>
                      <th className="py-2.5 px-2.5 text-center whitespace-nowrap">UOM</th>
                      <th className="py-2.5 px-3 text-right whitespace-nowrap">FOC Recv</th>
                      <th className="py-2.5 px-3 text-right whitespace-nowrap">Issued / Used</th>
                      <th className="py-2.5 px-3 text-right whitespace-nowrap">Returned</th>
                      <th className="py-2.5 px-3 text-right whitespace-nowrap">Physical Bal</th>
                      <th className="py-2.5 px-3 text-right whitespace-nowrap">Client Stmt Qty</th>
                      <th className="py-2.5 px-3 text-right whitespace-nowrap">Variance</th>
                      <th className="py-2.5 px-3 min-w-[140px]">Remarks</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {dataset.standardRows.map((row) => {
                      const qtyInputVal =
                        stdQtyDrafts[row.metaKey] !== undefined
                          ? stdQtyDrafts[row.metaKey]
                          : row.clientStatementQty !== null
                          ? String(row.clientStatementQty)
                          : '';
                      const remarksInputVal =
                        stdRemarksDrafts[row.metaKey] !== undefined
                          ? stdRemarksDrafts[row.metaKey]
                          : row.remarks;

                      return (
                        <tr
                          key={row.rowKey}
                          className="hover:bg-slate-50/80 transition-colors align-middle"
                        >
                          <td className="py-2 px-3 font-medium text-slate-900 whitespace-nowrap">
                            {row.clientName}
                          </td>
                          <td className="py-2 px-3 text-slate-700 whitespace-nowrap">
                            {row.storeName}
                          </td>
                          <td className="py-2 px-3">
                            <div className="font-semibold text-slate-900 font-mono text-[11px] whitespace-nowrap">
                              {row.sltReference}
                            </div>
                            <div className="text-[10px] text-slate-500 truncate max-w-[200px]">
                              {row.projectName}
                            </div>
                            <div className="mt-1.5">
                              <FocStageStepper
                                stage={row.stage}
                                projectName={row.projectName}
                                projectRef={row.sltReference}
                                ageDays={row.stageAgeDays}
                                isOverdue={row.isStageOverdue}
                                isLocked={row.isLocked}
                                canEdit={!isViewer}
                                variant="compact"
                                showAdvanceButton={!isViewer}
                                remainingPhysicalBalance={row.projectPhysicalBalanceQty}
                                excessResolutionType={row.excessResolutionType}
                                excessResolutionBadge={row.excessResolutionBadge}
                                onChangeStage={(nextStage) =>
                                  handleProjectStageChange(row.projectId, row.sltReference, nextStage)
                                }
                                onRequestResolveExcess={() => setExcessModalProjectId(row.projectId)}
                              />
                            </div>
                          </td>
                          <td className="py-2 px-3 whitespace-nowrap">
                            <div className="font-mono text-[11px] font-semibold text-slate-800">
                              {row.contractorItemCode || '—'}
                            </div>
                            {row.clientItemCode && (
                              <div className="font-mono text-[10px] text-slate-500">
                                {clientCodeLabel.includes('SLT') ? 'SLT:' : 'ERP:'} {row.clientItemCode}
                              </div>
                            )}
                          </td>
                          <td className="py-2 px-3 text-slate-800 font-medium">
                            <div>{row.itemDescription}</div>
                            {row.excessOriginBadge && (
                              <div className="mt-1">
                                <span
                                  title={row.excessOriginBadge}
                                  className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded border border-indigo-200 bg-indigo-50 text-indigo-900 text-[10px] font-bold font-mono"
                                >
                                  <ArrowRightLeft className="w-2.5 h-2.5 text-indigo-600 shrink-0" />
                                  <span>{row.excessOriginBadge}</span>
                                </span>
                              </div>
                            )}
                          </td>
                          <td className="py-2 px-3 font-mono text-[11px] text-slate-700 whitespace-nowrap">
                            {row.drumOrSerial || <span className="text-slate-400">—</span>}
                          </td>
                          <td className="py-2 px-2.5 text-center text-slate-600 whitespace-nowrap">
                            {row.uom}
                          </td>
                          <td className="py-2 px-3 text-right font-mono tabular-nums text-slate-800">
                            {formatQty(row.focReceivedQty)}
                          </td>
                          <td className="py-2 px-3 text-right font-mono tabular-nums text-slate-700">
                            {formatQty(row.issuedConsumedQty)}
                          </td>
                          <td className="py-2 px-3 text-right font-mono tabular-nums text-slate-700">
                            {formatQty(row.excessReturnedQty)}
                          </td>
                          <td className="py-2 px-3 text-right font-mono tabular-nums font-bold text-slate-900">
                            {formatQty(row.physicalBalanceQty)}
                          </td>
                          <td className="py-2 px-3 text-right">
                            {isViewer ? (
                              <span className="font-mono tabular-nums text-slate-700">
                                {row.clientStatementQty !== null
                                  ? formatQty(row.clientStatementQty)
                                  : '—'}
                              </span>
                            ) : (
                              <input
                                type="number"
                                min="0"
                                step="any"
                                value={qtyInputVal}
                                placeholder="—"
                                onChange={(e) =>
                                  setStdQtyDrafts((prev) => ({
                                    ...prev,
                                    [row.metaKey]: e.target.value,
                                  }))
                                }
                                onBlur={(e) => commitStandardQty(row.metaKey, e.target.value)}
                                onKeyDown={(e) => {
                                  if (e.key === 'Enter') {
                                    e.currentTarget.blur();
                                  }
                                }}
                                className="w-24 px-2 py-1 text-right font-mono tabular-nums text-xs rounded border border-slate-200 bg-white focus:outline-none focus:border-slate-500"
                              />
                            )}
                          </td>
                          <td className="py-2 px-3 text-right font-mono tabular-nums font-semibold whitespace-nowrap">
                            {row.variance === null ? (
                              <span className="text-slate-400">—</span>
                            ) : row.variance === 0 ? (
                              <span className="text-emerald-700">0</span>
                            ) : row.variance < 0 ? (
                              <span className="text-rose-600">{formatQty(row.variance)}</span>
                            ) : (
                              <span className="text-amber-700">+{formatQty(row.variance)}</span>
                            )}
                          </td>
                          <td className="py-2 px-3">
                            {isViewer ? (
                              <span className="text-slate-600">{row.remarks || '—'}</span>
                            ) : (
                              <input
                                type="text"
                                value={remarksInputVal}
                                placeholder="Add remark..."
                                onChange={(e) =>
                                  setStdRemarksDrafts((prev) => ({
                                    ...prev,
                                    [row.metaKey]: e.target.value,
                                  }))
                                }
                                onBlur={(e) => commitStandardRemarks(row.metaKey, e.target.value)}
                                onKeyDown={(e) => {
                                  if (e.key === 'Enter') {
                                    e.currentTarget.blur();
                                  }
                                }}
                                className="w-full min-w-[120px] px-2 py-1 text-xs rounded border border-slate-200 bg-white focus:outline-none focus:border-slate-500"
                              />
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                  <tfoot>
                    <tr className="bg-slate-100 border-t-2 border-slate-200 font-bold text-slate-900">
                      <td colSpan={7} className="py-2.5 px-3 text-xs uppercase tracking-wider">
                        Filtered Totals ({dataset.standardRows.length} rows)
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono tabular-nums">
                        {formatQty(dataset.standardTotals.focReceived)}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono tabular-nums">
                        {formatQty(dataset.standardTotals.issuedConsumed)}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono tabular-nums">
                        {formatQty(dataset.standardTotals.excessReturned)}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono tabular-nums text-emerald-800">
                        {formatQty(dataset.standardTotals.physicalBalance)}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono tabular-nums">
                        {formatQty(dataset.standardTotals.clientStatementTotal)}
                      </td>
                      <td
                        className={`py-2.5 px-3 text-right font-mono tabular-nums ${
                          dataset.standardTotals.netVariance < 0
                            ? 'text-rose-700'
                            : dataset.standardTotals.netVariance > 0
                            ? 'text-amber-700'
                            : 'text-emerald-700'
                        }`}
                      >
                        {dataset.standardTotals.netVariance > 0 ? '+' : ''}
                        {formatQty(dataset.standardTotals.netVariance)}
                      </td>
                      <td className="py-2.5 px-3" />
                    </tr>
                  </tfoot>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* =================================================================== */}
      {/* TAB 2: SLT ANNEX 1 FORMAT (SRI LANKA / OVERRIDE ONLY)               */}
      {/* =================================================================== */}
      {showSltAnnex1Tab && activeMode === 'slt_annex1' && (
        <div className="space-y-4">
          {/* Official SLT Annex 1 Header & Export Action Strip */}
          <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-col md:flex-row md:items-center md:justify-between gap-3">
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <h2 className="text-sm font-bold text-slate-900">
                  Sri Lanka Telecom (SLT) — Official 5-Sheet Annex 1 Verification Workbook
                </h2>
                <span className="px-2 py-0.5 rounded border border-slate-200 bg-slate-50 text-[10px] font-bold uppercase tracking-wider text-slate-700">
                  SLT FOC Only
                </span>
              </div>
              <p className="text-xs text-slate-600">
                Automatically isolates SLT-Mobitel / Sri Lanka Telecom (SLT) FOC stock and projects (excluding Dialog, Hutch, and custom clients). Exported workbook includes exact Annex 1 headers, vertical SLT Reference merges, and live <span className="font-mono">SUMIF / SUMIFS</span> reconciliation formulas.
              </p>
            </div>

            <button
              type="button"
              disabled={exportingType !== 'none'}
              onClick={handleRequestExportSltAnnex1}
              className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl border border-indigo-300/90 bg-gradient-to-b from-indigo-50/95 to-violet-100/80 hover:from-indigo-100/95 hover:to-violet-200/80 backdrop-blur-md text-xs font-bold text-indigo-950 shadow-[0_4px_14px_-4px_rgba(99,102,241,0.38),inset_0_1px_0_rgba(255,255,255,0.95)] disabled:opacity-50 shrink-0 transition-all cursor-pointer"
            >
              {exportingType === 'slt_xlsx' ? (
                <Loader2 className="w-4 h-4 animate-spin text-indigo-700" />
              ) : (
                <FileSpreadsheet className="w-4 h-4 text-indigo-700" />
              )}
              <span>Export Official SLT Annex 1 (.xlsx)</span>
            </button>
          </div>

          {/* Readiness Checklist Bar */}
          <div className="bg-white border border-slate-200 rounded-xl p-3.5">
            <div className="flex items-center justify-between gap-2 mb-2.5">
              <div className="flex items-center gap-2 text-xs font-bold text-slate-900">
                {dataset.readiness.isFullyReady ? (
                  <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                ) : (
                  <AlertTriangle className="w-4 h-4 text-amber-600" />
                )}
                <span>Annex 1 Pre-Submission Readiness Check</span>
              </div>
              <span className="text-[11px] font-medium text-slate-500">
                {dataset.readiness.isFullyReady
                  ? 'All required coordinator, GPS, item code, and project stage fields are populated.'
                  : 'Review highlighted items before submitting to SLT verification.'}
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-5 gap-2">
              {/* 1. Coordinator Details */}
              <div
                className={`p-2.5 rounded-lg border text-xs flex items-center justify-between gap-2 ${
                  dataset.readiness.missingCoordinatorFields.length === 0
                    ? 'bg-emerald-50/60 border-emerald-200 text-emerald-900'
                    : 'bg-amber-50/70 border-amber-200 text-amber-900'
                }`}
              >
                <div className="min-w-0">
                  <div className="font-semibold">Main Coordinator</div>
                  <div className="text-[11px] opacity-80 truncate">
                    {dataset.readiness.missingCoordinatorFields.length === 0
                      ? config.mainCoordinatorName || 'Configured'
                      : `Missing: ${dataset.readiness.missingCoordinatorFields.length} field(s)`}
                  </div>
                </div>
                {isCentralAdmin && (
                  <button
                    type="button"
                    onClick={() => setShowConfigModal(true)}
                    className="px-2 py-1 rounded border border-current/25 bg-white/70 hover:bg-white text-[10px] font-semibold shrink-0 cursor-pointer flex items-center gap-1"
                  >
                    <Settings className="w-3 h-3" />
                    <span>Edit</span>
                  </button>
                )}
              </div>

              {/* 2. Store GPS Pins */}
              <div
                className={`p-2.5 rounded-lg border text-xs flex items-center justify-between gap-2 ${
                  dataset.readiness.storesMissingGps.length === 0
                    ? 'bg-emerald-50/60 border-emerald-200 text-emerald-900'
                    : 'bg-amber-50/70 border-amber-200 text-amber-900'
                }`}
              >
                <div className="min-w-0">
                  <div className="font-semibold">Store GPS Pins</div>
                  <div className="text-[11px] opacity-80 truncate">
                    {dataset.readiness.storesMissingGps.length === 0
                      ? `All ${dataset.sltStoreRows.length} store(s) pinned`
                      : `${dataset.readiness.storesMissingGps.length} store(s) missing GPS`}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => navigateTo('sites')}
                  className="px-2 py-1 rounded border border-current/25 bg-white/70 hover:bg-white text-[10px] font-semibold shrink-0 cursor-pointer flex items-center gap-1"
                >
                  <MapPin className="w-3 h-3" />
                  <span>Stores</span>
                </button>
              </div>

              {/* 3. Unmapped OFFLINE Items */}
              <div
                className={`p-2.5 rounded-lg border text-xs flex items-center justify-between gap-2 ${
                  dataset.readiness.unmappedOfflineItemsCount === 0
                    ? 'bg-emerald-50/60 border-emerald-200 text-emerald-900'
                    : 'bg-amber-50/70 border-amber-200 text-amber-900'
                }`}
              >
                <div className="min-w-0">
                  <div className="font-semibold">SLT Item Codes</div>
                  <div className="text-[11px] opacity-80 truncate">
                    {dataset.readiness.unmappedOfflineItemsCount === 0
                      ? 'All active items mapped'
                      : `${dataset.readiness.unmappedOfflineItemsCount} unmapped (OFFLINE)`}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => navigateTo('items')}
                  className="px-2 py-1 rounded border border-current/25 bg-white/70 hover:bg-white text-[10px] font-semibold shrink-0 cursor-pointer"
                >
                  Catalog
                </button>
              </div>

              {/* 4. Project Stages */}
              <div
                className={`p-2.5 rounded-lg border text-xs flex items-center justify-between gap-2 ${
                  dataset.readiness.projectsWithoutExplicitStageCount === 0
                    ? 'bg-emerald-50/60 border-emerald-200 text-emerald-900'
                    : 'bg-amber-50/70 border-amber-200 text-amber-900'
                }`}
              >
                <div className="min-w-0">
                  <div className="font-semibold">Project Stages</div>
                  <div className="text-[11px] opacity-80 truncate">
                    {dataset.readiness.projectsWithoutExplicitStageCount === 0
                      ? 'All SLT projects staged'
                      : `${dataset.readiness.projectsWithoutExplicitStageCount} using inferred stage`}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => navigateTo('projects')}
                  className="px-2 py-1 rounded border border-current/25 bg-white/70 hover:bg-white text-[10px] font-semibold shrink-0 cursor-pointer flex items-center gap-1"
                >
                  <FolderKanban className="w-3 h-3" />
                  <span>Projects</span>
                </button>
              </div>

              {/* 5. Excluded Invoiced / Closed Projects */}
              <div className="p-2.5 rounded-lg border border-slate-200 bg-slate-50 text-slate-800 text-xs flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <div className="font-semibold">Invoiced / Closed</div>
                  <div className="text-[11px] text-slate-600 truncate">
                    {dataset.readiness.excludedInvoicedProjectsCount} excluded from Annex 1
                  </div>
                </div>
                <Lock className="w-3.5 h-3.5 text-slate-400 shrink-0" />
              </div>
            </div>
          </div>

          {/* 5 Interactive Preview Sub-Tabs Surface */}
          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            {/* Sheet Tab Bar */}
            <div className="border-b border-slate-200 bg-slate-50/80 px-3 py-2 flex items-center gap-1.5 overflow-x-auto">
              {sltSubTabs.map((tab) => {
                const isActive = activeSltSheet === tab.id;
                const toneMap: Record<
                  SltSheetSubTab,
                  { active: string; idle: string; badgeActive: string; badgeIdle: string }
                > = {
                  stores: {
                    active:
                      'bg-gradient-to-b from-sky-100/95 to-blue-200/70 border-sky-300/90 text-sky-950 shadow-[0_3px_10px_-3px_rgba(14,165,233,0.35),inset_0_1px_0_rgba(255,255,255,0.95)]',
                    idle: 'bg-sky-50/55 hover:bg-sky-100/70 border-sky-200/70 text-sky-800/85',
                    badgeActive: 'bg-white/85 text-sky-900 border border-sky-200',
                    badgeIdle: 'bg-white/65 text-sky-700',
                  },
                  physical: {
                    active:
                      'bg-gradient-to-b from-emerald-100/95 to-teal-200/70 border-emerald-300/90 text-emerald-950 shadow-[0_3px_10px_-3px_rgba(16,185,129,0.35),inset_0_1px_0_rgba(255,255,255,0.95)]',
                    idle: 'bg-emerald-50/55 hover:bg-emerald-100/70 border-emerald-200/70 text-emerald-800/85',
                    badgeActive: 'bg-white/85 text-emerald-900 border border-emerald-200',
                    badgeIdle: 'bg-white/65 text-emerald-700',
                  },
                  wip_pat: {
                    active:
                      'bg-gradient-to-b from-amber-100/95 to-orange-200/65 border-amber-300/90 text-amber-950 shadow-[0_3px_10px_-3px_rgba(245,158,11,0.35),inset_0_1px_0_rgba(255,255,255,0.95)]',
                    idle: 'bg-amber-50/55 hover:bg-amber-100/70 border-amber-200/70 text-amber-800/85',
                    badgeActive: 'bg-white/85 text-amber-900 border border-amber-200',
                    badgeIdle: 'bg-white/65 text-amber-700',
                  },
                  pat_completed: {
                    active:
                      'bg-gradient-to-b from-violet-100/95 to-purple-200/70 border-violet-300/90 text-violet-950 shadow-[0_3px_10px_-3px_rgba(139,92,246,0.35),inset_0_1px_0_rgba(255,255,255,0.95)]',
                    idle: 'bg-violet-50/55 hover:bg-violet-100/70 border-violet-200/70 text-violet-800/85',
                    badgeActive: 'bg-white/85 text-violet-900 border border-violet-200',
                    badgeIdle: 'bg-white/65 text-violet-700',
                  },
                  summary: {
                    active:
                      'bg-gradient-to-b from-indigo-100/95 to-blue-200/75 border-indigo-300/90 text-indigo-950 shadow-[0_3px_10px_-3px_rgba(99,102,241,0.35),inset_0_1px_0_rgba(255,255,255,0.95)]',
                    idle: 'bg-indigo-50/55 hover:bg-indigo-100/70 border-indigo-200/70 text-indigo-800/85',
                    badgeActive: 'bg-white/85 text-indigo-900 border border-indigo-200',
                    badgeIdle: 'bg-white/65 text-indigo-700',
                  },
                };
                const t = toneMap[tab.id];
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setActiveSltSheet(tab.id)}
                    className={`px-3 py-1.5 text-xs font-bold rounded-lg border backdrop-blur-md transition-all whitespace-nowrap cursor-pointer flex items-center gap-1.5 ${
                      isActive ? t.active : t.idle
                    }`}
                  >
                    <span>{tab.label}</span>
                    <span
                      className={`text-[10px] font-mono font-bold tabular-nums px-1.5 py-0.5 rounded-md ${
                        isActive ? t.badgeActive : t.badgeIdle
                      }`}
                    >
                      {tab.count}
                    </span>
                  </button>
                );
              })}
            </div>

            {/* SHEET 1: Store Location Details */}
            {activeSltSheet === 'stores' && (
              <div className="p-4 space-y-4">
                {/* Coordinator Header Grid (Rows 1-4) */}
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3 p-3.5 rounded-lg border border-slate-200 bg-slate-50 text-xs">
                  <div>
                    <div className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                      Contractor Name
                    </div>
                    <div className="mt-0.5 font-bold text-slate-900">
                      {config.companyName || <span className="text-amber-700">Not configured</span>}
                    </div>
                  </div>
                  <div>
                    <div className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                      Main Cordinator Name
                    </div>
                    <div className="mt-0.5 font-semibold text-slate-900">
                      {config.mainCoordinatorName || (
                        <span className="text-amber-700">Missing — edit in System Settings</span>
                      )}
                    </div>
                  </div>
                  <div>
                    <div className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                      Main Cordinator Contact
                    </div>
                    <div className="mt-0.5 font-mono text-slate-900">
                      {config.mainCoordinatorContact || config.phone || (
                        <span className="text-amber-700">Missing</span>
                      )}
                    </div>
                  </div>
                  <div>
                    <div className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                      Main Cordinator Email
                    </div>
                    <div className="mt-0.5 text-slate-900 truncate">
                      {config.mainCoordinatorEmail || config.email || (
                        <span className="text-amber-700">Missing</span>
                      )}
                    </div>
                  </div>
                </div>

                {/* Store Directory Table (Row 6+) */}
                <div className="overflow-x-auto border border-slate-200 rounded-lg">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr className="bg-slate-900 text-white text-[10px] font-bold uppercase tracking-wider">
                        <th className="py-2.5 px-3">Store Location Name</th>
                        <th className="py-2.5 px-3">Store Address</th>
                        <th className="py-2.5 px-3">GPS</th>
                        <th className="py-2.5 px-3">Stores Contact Person</th>
                        <th className="py-2.5 px-3">Contact Detail</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {dataset.sltStoreRows.length === 0 ? (
                        <tr>
                          <td colSpan={5} className="py-8 text-center text-slate-500">
                            No active stores found for the selected filter.
                          </td>
                        </tr>
                      ) : (
                        dataset.sltStoreRows.map((store) => (
                          <tr key={store.siteId} className="hover:bg-slate-50/80">
                            <td className="py-2.5 px-3 font-semibold text-slate-900 flex items-center gap-1.5">
                              <Building2 className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                              <span>{store.storeLocationName}</span>
                            </td>
                            <td className="py-2.5 px-3 text-slate-700">{store.storeAddress || '—'}</td>
                            <td className="py-2.5 px-3 font-mono text-[11px] whitespace-nowrap">
                              {store.hasGps ? (
                                <span className="text-emerald-700 font-medium">{store.gps}</span>
                              ) : (
                                <span className="text-amber-700 font-medium">GPS not pinned</span>
                              )}
                            </td>
                            <td className="py-2.5 px-3 text-slate-800">
                              {store.storesContactPerson || '—'}
                            </td>
                            <td className="py-2.5 px-3 font-mono text-slate-700">
                              {store.contactDetail || '—'}
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {/* SHEET 2: Physical Stock details */}
            {activeSltSheet === 'physical' && (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="bg-slate-900 text-white text-[10px] font-bold uppercase tracking-wider">
                      <th className="py-2.5 px-3 whitespace-nowrap">Store Location Name</th>
                      <th className="py-2.5 px-3 whitespace-nowrap">SLT Stores Item Code</th>
                      <th className="py-2.5 px-3 whitespace-nowrap">Contractor ID Code</th>
                      <th className="py-2.5 px-3 min-w-[200px]">Item Description</th>
                      <th className="py-2.5 px-3 whitespace-nowrap">Drum / Serial Number</th>
                      <th className="py-2.5 px-3 text-right whitespace-nowrap">Quantity</th>
                      <th className="py-2.5 px-2.5 text-center whitespace-nowrap">UOM</th>
                      <th className="py-2.5 px-3 whitespace-nowrap">Issued Job Reference</th>
                      <th className="py-2.5 px-3 whitespace-nowrap">SLT Project Manager</th>
                      <th className="py-2.5 px-3">Remarks</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {dataset.sltPhysicalRows.length === 0 ? (
                      <tr>
                        <td colSpan={10} className="py-10 text-center text-slate-500">
                          No SLT physical FOC stock balance rows found for the active filters.
                        </td>
                      </tr>
                    ) : (
                      dataset.sltPhysicalRows.map((r) => (
                        <tr
                          key={r.rowKey}
                          className={`hover:bg-slate-50/80 ${!r.sltItemCode ? 'bg-amber-50/40' : ''}`}
                        >
                          <td className="py-2 px-3 font-medium text-slate-900 whitespace-nowrap">
                            {r.storeLocationName}
                          </td>
                          <td className="py-2 px-3 font-mono text-[11px] font-semibold text-slate-900 whitespace-nowrap">
                            {r.sltItemCode || (
                              <span className="text-amber-700 font-sans text-[10px] italic">
                                (Blank — OFFLINE)
                              </span>
                            )}
                          </td>
                          <td className="py-2 px-3 font-mono text-[11px] text-slate-600 whitespace-nowrap">
                            {r.contractorItemCode}
                          </td>
                          <td className="py-2 px-3 text-slate-900">{r.itemDescription}</td>
                          <td className="py-2 px-3 font-mono text-[11px] text-slate-700 whitespace-nowrap">
                            {r.drumOrSerial || '—'}
                          </td>
                          <td className="py-2 px-3 text-right font-mono tabular-nums font-bold text-slate-900">
                            {formatQty(r.quantity)}
                          </td>
                          <td className="py-2 px-2.5 text-center text-slate-600">{r.uom}</td>
                          <td className="py-2 px-3 font-mono text-[11px] text-slate-800 whitespace-nowrap">
                            {r.issuedJobReference}
                          </td>
                          <td className="py-2 px-3 text-slate-700 whitespace-nowrap">
                            {r.sltProjectManager || '—'}
                          </td>
                          <td className="py-2 px-3 text-slate-600">
                            {r.excessOriginBadge && (
                              <div className="mb-1">
                                <span
                                  title={r.excessOriginBadge}
                                  className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded border border-indigo-200 bg-indigo-50 text-indigo-900 text-[10px] font-bold font-mono"
                                >
                                  <ArrowRightLeft className="w-2.5 h-2.5 text-indigo-600 shrink-0" />
                                  <span>{r.excessOriginBadge}</span>
                                </span>
                              </div>
                            )}
                            {(!r.excessOriginBadge || r.remarks !== r.excessOriginBadge) && (
                              <span>{r.remarks || '—'}</span>
                            )}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            )}

            {/* SHEET 3: WIP-PAT pending */}
            {activeSltSheet === 'wip_pat' && (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="bg-slate-900 text-white text-[10px] font-bold uppercase tracking-wider">
                      <th className="py-2.5 px-3 whitespace-nowrap">SLT Reference</th>
                      <th className="py-2.5 px-3 whitespace-nowrap">Item Code</th>
                      <th className="py-2.5 px-3 whitespace-nowrap">Contractor ID Code</th>
                      <th className="py-2.5 px-3 min-w-[200px]">Item Description</th>
                      <th className="py-2.5 px-3 whitespace-nowrap">Drum / Serial Number</th>
                      <th className="py-2.5 px-3 text-right whitespace-nowrap">Quantity</th>
                      <th className="py-2.5 px-2.5 text-center whitespace-nowrap">UOM</th>
                      <th className="py-2.5 px-3 whitespace-nowrap">SLT Project Manager</th>
                      <th className="py-2.5 px-3">Remarks</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {dataset.sltWipPatRows.length === 0 ? (
                      <tr>
                        <td colSpan={9} className="py-10 text-center text-slate-500">
                          No SLT WIP — PAT Pending material usage rows found for the active filters.
                        </td>
                      </tr>
                    ) : (
                      dataset.sltWipPatRows.map((r, idx) => (
                        <tr
                          key={r.rowKey}
                          className={`hover:bg-slate-50/80 ${!r.sltItemCode ? 'bg-amber-50/40' : ''}`}
                        >
                          {wipSpans[idx] > 0 && (
                            <td
                              rowSpan={wipSpans[idx]}
                              className="py-2 px-3 font-mono text-[11px] font-bold text-slate-900 bg-slate-50/70 border-r border-slate-200 align-middle whitespace-nowrap"
                            >
                              <div>{r.sltReference}</div>
                              {!isViewer && r.projectId && (
                                <div className="mt-1 font-sans">
                                  <FocStageStepper
                                    stage="WIP_PAT_PENDING"
                                    projectRef={r.sltReference}
                                    canEdit={!isViewer}
                                    variant="compact"
                                    showAdvanceButton
                                    onChangeStage={(nextStage) =>
                                      handleProjectStageChange(r.projectId, r.sltReference, nextStage)
                                    }
                                  />
                                </div>
                              )}
                            </td>
                          )}
                          <td className="py-2 px-3 font-mono text-[11px] font-semibold text-slate-900 whitespace-nowrap">
                            {r.sltItemCode || (
                              <span className="text-amber-700 font-sans text-[10px] italic">
                                (Blank — OFFLINE)
                              </span>
                            )}
                          </td>
                          <td className="py-2 px-3 font-mono text-[11px] text-slate-600 whitespace-nowrap">
                            {r.contractorItemCode}
                          </td>
                          <td className="py-2 px-3 text-slate-900">{r.itemDescription}</td>
                          <td className="py-2 px-3 font-mono text-[11px] text-slate-700 whitespace-nowrap">
                            {r.drumOrSerial || '—'}
                          </td>
                          <td className="py-2 px-3 text-right font-mono tabular-nums font-bold text-slate-900">
                            {formatQty(r.quantity)}
                          </td>
                          <td className="py-2 px-2.5 text-center text-slate-600">{r.uom}</td>
                          <td className="py-2 px-3 text-slate-700 whitespace-nowrap">
                            {r.sltProjectManager || '—'}
                          </td>
                          <td className="py-2 px-3 text-slate-600">{r.remarks || '—'}</td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            )}

            {/* SHEET 4: PAT Completed Inv sub Pending (Exact column order: Remarks BEFORE SLT Project Manager) */}
            {activeSltSheet === 'pat_completed' && (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="bg-slate-900 text-white text-[10px] font-bold uppercase tracking-wider">
                      <th className="py-2.5 px-3 whitespace-nowrap">SLT Reference</th>
                      <th className="py-2.5 px-3 whitespace-nowrap">Item Code</th>
                      <th className="py-2.5 px-3 whitespace-nowrap">Contractor ID Code</th>
                      <th className="py-2.5 px-3 min-w-[200px]">Item Description</th>
                      <th className="py-2.5 px-3 whitespace-nowrap">Drum / Serial Number</th>
                      <th className="py-2.5 px-3 text-right whitespace-nowrap">Quantity</th>
                      <th className="py-2.5 px-2.5 text-center whitespace-nowrap">UOM</th>
                      <th className="py-2.5 px-3">Remarks</th>
                      <th className="py-2.5 px-3 whitespace-nowrap">SLT Project Manager</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {dataset.sltPatCompletedRows.length === 0 ? (
                      <tr>
                        <td colSpan={9} className="py-10 text-center text-slate-500">
                          No SLT PAT Completed (Invoice HQ Submission Pending) rows found for the active filters.
                        </td>
                      </tr>
                    ) : (
                      dataset.sltPatCompletedRows.map((r, idx) => (
                        <tr
                          key={r.rowKey}
                          className={`hover:bg-slate-50/80 ${!r.sltItemCode ? 'bg-amber-50/40' : ''}`}
                        >
                          {patSpans[idx] > 0 && (
                            <td
                              rowSpan={patSpans[idx]}
                              className="py-2 px-3 font-mono text-[11px] font-bold text-slate-900 bg-slate-50/70 border-r border-slate-200 align-middle whitespace-nowrap"
                            >
                              <div>{r.sltReference}</div>
                              {!isViewer && r.projectId && (
                                <div className="mt-1 font-sans">
                                  <FocStageStepper
                                    stage={r.stage}
                                    projectRef={r.sltReference}
                                    canEdit={!isViewer}
                                    variant="compact"
                                    showAdvanceButton
                                    remainingPhysicalBalance={r.projectPhysicalBalanceQty}
                                    excessResolutionType={r.excessResolutionType}
                                    excessResolutionBadge={r.excessResolutionBadge}
                                    onChangeStage={(nextStage) =>
                                      handleProjectStageChange(r.projectId, r.sltReference, nextStage)
                                    }
                                    onRequestResolveExcess={() => setExcessModalProjectId(r.projectId)}
                                  />
                                </div>
                              )}
                            </td>
                          )}
                          <td className="py-2 px-3 font-mono text-[11px] font-semibold text-slate-900 whitespace-nowrap">
                            {r.sltItemCode || (
                              <span className="text-amber-700 font-sans text-[10px] italic">
                                (Blank — OFFLINE)
                              </span>
                            )}
                          </td>
                          <td className="py-2 px-3 font-mono text-[11px] text-slate-600 whitespace-nowrap">
                            {r.contractorItemCode}
                          </td>
                          <td className="py-2 px-3 text-slate-900">{r.itemDescription}</td>
                          <td className="py-2 px-3 font-mono text-[11px] text-slate-700 whitespace-nowrap">
                            {r.drumOrSerial || '—'}
                          </td>
                          <td className="py-2 px-3 text-right font-mono tabular-nums font-bold text-slate-900">
                            {formatQty(r.quantity)}
                          </td>
                          <td className="py-2 px-2.5 text-center text-slate-600">{r.uom}</td>
                          <td className="py-2 px-3 text-slate-600">{r.remarks || '—'}</td>
                          <td className="py-2 px-3 text-slate-700 whitespace-nowrap">
                            {r.sltProjectManager || '—'}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            )}

            {/* SHEET 5: Summary (Interactive SLT System Qty [a] + Remarks auto-saving to config.sltReconciliationMeta) */}
            {activeSltSheet === 'summary' && (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="bg-slate-900 text-white text-[10px] font-bold uppercase tracking-wider">
                      <th className="py-2.5 px-3 whitespace-nowrap">SLT Stores Item Code</th>
                      <th className="py-2.5 px-3 min-w-[200px]">Item Description</th>
                      <th className="py-2.5 px-3 text-right whitespace-nowrap">
                        Quantity (SLT system Qty) [a]
                      </th>
                      <th className="py-2.5 px-2.5 text-center whitespace-nowrap">UOM</th>
                      <th className="py-2.5 px-3 text-right whitespace-nowrap">
                        Physical Stock Qty (x)
                      </th>
                      <th className="py-2.5 px-3 text-right whitespace-nowrap">
                        WIP-PAT pending Qty (x)
                      </th>
                      <th className="py-2.5 px-3 text-right whitespace-nowrap">
                        PAT completed Inv sub pending Qty (y)
                      </th>
                      <th className="py-2.5 px-3 text-right whitespace-nowrap">
                        Total Contractor Inventory Qty [b=(x+y+z)]
                      </th>
                      <th className="py-2.5 px-3 text-right whitespace-nowrap">Deviation [a-b]</th>
                      <th className="py-2.5 px-3 min-w-[140px]">Remarks</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {dataset.sltSummaryRows.length === 0 ? (
                      <tr>
                        <td colSpan={10} className="py-10 text-center text-slate-500">
                          No active SLT FOC summary items found. Record FOC receipts under Client &ldquo;Sri Lanka Telecom (SLT)&rdquo; to populate Annex 1.
                        </td>
                      </tr>
                    ) : (
                      dataset.sltSummaryRows.map((row) => {
                        const sltQtyVal =
                          sltQtyDrafts[row.metaKey] !== undefined
                            ? sltQtyDrafts[row.metaKey]
                            : String(row.sltSystemQty);
                        const sltRemarksVal =
                          sltRemarksDrafts[row.metaKey] !== undefined
                            ? sltRemarksDrafts[row.metaKey]
                            : row.remarks;

                        return (
                          <tr
                            key={row.metaKey}
                            className={`hover:bg-slate-50/80 transition-colors ${
                              row.isOffline ? 'bg-amber-50/50' : ''
                            }`}
                          >
                            <td className="py-2 px-3 font-mono text-[11px] font-semibold text-slate-900 whitespace-nowrap">
                              {row.sltItemCode || (
                                <span className="text-amber-800 font-sans text-[10px] font-semibold">
                                  (Blank — OFFLINE)
                                </span>
                              )}
                            </td>
                            <td className="py-2 px-3 text-slate-900 font-medium">
                              {row.itemDescription}
                            </td>
                            <td className="py-2 px-3 text-right">
                              {isViewer ? (
                                <span className="font-mono tabular-nums font-semibold text-slate-900">
                                  {formatQty(row.sltSystemQty)}
                                </span>
                              ) : (
                                <input
                                  type="number"
                                  min="0"
                                  step="any"
                                  value={sltQtyVal}
                                  onChange={(e) =>
                                    setSltQtyDrafts((prev) => ({
                                      ...prev,
                                      [row.metaKey]: e.target.value,
                                    }))
                                  }
                                  onBlur={(e) => commitSltQty(row.metaKey, e.target.value)}
                                  onKeyDown={(e) => {
                                    if (e.key === 'Enter') {
                                      e.currentTarget.blur();
                                    }
                                  }}
                                  className="w-24 px-2 py-1 text-right font-mono tabular-nums text-xs rounded border border-slate-300 bg-white focus:outline-none focus:border-slate-900"
                                />
                              )}
                            </td>
                            <td className="py-2 px-2.5 text-center text-slate-600">{row.uom}</td>
                            <td className="py-2 px-3 text-right font-mono tabular-nums text-slate-800">
                              {formatQty(row.physicalStockQty)}
                            </td>
                            <td className="py-2 px-3 text-right font-mono tabular-nums text-slate-800">
                              {formatQty(row.wipPatPendingQty)}
                            </td>
                            <td className="py-2 px-3 text-right font-mono tabular-nums text-slate-800">
                              {formatQty(row.patCompletedInvPendingQty)}
                            </td>
                            <td className="py-2 px-3 text-right font-mono tabular-nums font-bold text-slate-900 bg-slate-50/70">
                              {formatQty(row.totalContractorInventoryQty)}
                            </td>
                            <td
                              className={`py-2 px-3 text-right font-mono tabular-nums font-bold whitespace-nowrap ${
                                row.deviation === 0
                                  ? 'text-emerald-700'
                                  : row.deviation < 0
                                  ? 'text-rose-600'
                                  : 'text-amber-700'
                              }`}
                            >
                              {row.deviation > 0 ? '+' : ''}
                              {formatQty(row.deviation)}
                            </td>
                            <td className="py-2 px-3">
                              {isViewer ? (
                                <span className="text-slate-700">{row.remarks || '—'}</span>
                              ) : (
                                <input
                                  type="text"
                                  value={sltRemarksVal}
                                  placeholder={row.isOffline ? 'OFFLINE' : 'Remarks...'}
                                  onChange={(e) =>
                                    setSltRemarksDrafts((prev) => ({
                                      ...prev,
                                      [row.metaKey]: e.target.value,
                                    }))
                                  }
                                  onBlur={(e) => commitSltRemarks(row.metaKey, e.target.value)}
                                  onKeyDown={(e) => {
                                    if (e.key === 'Enter') {
                                      e.currentTarget.blur();
                                    }
                                  }}
                                  className="w-full min-w-[120px] px-2 py-1 text-xs rounded border border-slate-200 bg-white focus:outline-none focus:border-slate-500"
                                />
                              )}
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                  <tfoot>
                    <tr className="bg-slate-100 border-t-2 border-slate-200 font-bold text-slate-900">
                      <td className="py-2.5 px-3 uppercase tracking-wider">TOTAL</td>
                      <td className="py-2.5 px-3 text-slate-600">
                        {dataset.sltSummaryRows.length} Item(s)
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono tabular-nums">
                        {formatQty(dataset.sltSummaryTotals.sltSystemQty)}
                      </td>
                      <td className="py-2.5 px-2.5" />
                      <td className="py-2.5 px-3 text-right font-mono tabular-nums">
                        {formatQty(dataset.sltSummaryTotals.physicalStockQty)}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono tabular-nums">
                        {formatQty(dataset.sltSummaryTotals.wipPatPendingQty)}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono tabular-nums">
                        {formatQty(dataset.sltSummaryTotals.patCompletedInvPendingQty)}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono tabular-nums">
                        {formatQty(dataset.sltSummaryTotals.totalContractorInventoryQty)}
                      </td>
                      <td
                        className={`py-2.5 px-3 text-right font-mono tabular-nums ${
                          dataset.sltSummaryTotals.deviation === 0
                            ? 'text-emerald-700'
                            : dataset.sltSummaryTotals.deviation < 0
                            ? 'text-rose-700'
                            : 'text-amber-700'
                        }`}
                      >
                        {dataset.sltSummaryTotals.deviation > 0 ? '+' : ''}
                        {formatQty(dataset.sltSummaryTotals.deviation)}
                      </td>
                      <td className="py-2.5 px-3" />
                    </tr>
                  </tfoot>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* PRE-EXPORT REVIEW GATE MODAL: "Verify Project Stages Before Export" */}
      {showPreExportReviewModal && (
        <div className="fixed inset-0 z-50 bg-slate-950/65 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl max-w-3xl w-full max-h-[88vh] flex flex-col overflow-hidden">
            {/* Modal Header */}
            <div className="px-5 py-4 bg-slate-900 text-white flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-8 h-8 rounded-lg bg-indigo-500/25 border border-indigo-400/40 text-indigo-200 flex items-center justify-center shrink-0">
                  <ClipboardCheck className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <h3 className="text-sm sm:text-base font-bold text-white truncate">
                    Verify Project Stages Before Export
                  </h3>
                  <p className="text-[11px] text-slate-300">
                    Review active <span className="font-semibold text-amber-300">WIP - PAT Pending</span>,{' '}
                    <span className="font-semibold text-indigo-200">PAT Completed - Inv Pending</span>, and{' '}
                    <span className="font-semibold text-teal-200">Excess Resolved</span> projects included in this SLT Annex 1 export.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowPreExportReviewModal(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/10 transition cursor-pointer"
                aria-label="Close review modal"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Modal Body */}
            <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-3 bg-slate-50/70">
              {dataset.activeExportReviewProjects.length === 0 ? (
                <div className="p-6 rounded-xl border border-slate-200 bg-white text-center space-y-1.5">
                  <CheckCircle2 className="w-7 h-7 text-emerald-600 mx-auto" />
                  <div className="text-xs font-bold text-slate-900">
                    No active WIP or PAT Completed projects pending stage review.
                  </div>
                  <div className="text-[11px] text-slate-500">
                    You can proceed directly to download the Official SLT Annex 1 Excel workbook.
                  </div>
                </div>
              ) : (
                <>
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600 px-1">
                    <span>
                      Showing <strong className="text-slate-900">{dataset.activeExportReviewProjects.length}</strong> active project(s) in Sheet 3 &amp; Sheet 4. Click any 1-click button below to advance recently completed PAT or Invoiced jobs before generating the Excel file:
                    </span>
                  </div>

                  <div className="space-y-2.5">
                    {dataset.activeExportReviewProjects.map((proj) => (
                      <div
                        key={proj.projectId}
                        className={`p-3.5 rounded-xl border bg-white shadow-2xs flex flex-col gap-2.5 ${
                          proj.isStageOverdue ? 'border-amber-300 bg-amber-50/20' : 'border-slate-200'
                        }`}
                      >
                        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="font-mono text-xs font-bold text-slate-900 px-2 py-0.5 rounded bg-slate-100 border border-slate-200">
                                {proj.sltReference}
                              </span>
                              <span className="text-xs font-bold text-slate-900 truncate">
                                {proj.projectName}
                              </span>
                              {proj.isStageOverdue && (
                                <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded border border-amber-300 bg-amber-100 text-amber-950 text-[10px] font-bold">
                                  <Clock className="w-2.5 h-2.5 text-amber-700" />
                                  <span>{proj.stageAgeDays}d in stage (4+ days overdue)</span>
                                </span>
                              )}
                            </div>
                            <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[11px] text-slate-500">
                              <span>
                                Client: <strong className="text-slate-700">{proj.clientName}</strong>
                              </span>
                              {proj.projectManager && (
                                <span>
                                  PM: <strong className="text-slate-700">{proj.projectManager}</strong>
                                </span>
                              )}
                              <span>
                                Consumed Qty: <strong className="font-mono text-slate-800">{formatQty(proj.totalConsumedQty)}</strong> ({proj.itemLotsCount} lot{proj.itemLotsCount === 1 ? '' : 's'})
                              </span>
                            </div>
                          </div>
                        </div>

                        <FocStageStepper
                          stage={proj.stage}
                          projectName={proj.projectName}
                          projectRef={proj.sltReference}
                          ageDays={proj.stageAgeDays}
                          isOverdue={proj.isStageOverdue}
                          isLocked={proj.isLocked}
                          canEdit={!isViewer}
                          variant="full"
                          showAdvanceButton={!isViewer}
                          remainingPhysicalBalance={proj.totalPhysicalBalQty}
                          excessResolutionType={proj.excessResolutionType}
                          excessResolutionBadge={proj.excessResolutionBadge}
                          onChangeStage={(nextStage) =>
                            handleProjectStageChange(proj.projectId, proj.sltReference, nextStage)
                          }
                          onRequestResolveExcess={() => setExcessModalProjectId(proj.projectId)}
                        />
                      </div>
                    ))}
                  </div>
                </>
              )}
            </div>

            {/* Modal Footer with Prominent Primary Download Action */}
            <div className="px-5 py-3.5 bg-white border-t border-slate-200 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5">
              <div className="text-[11px] text-slate-500">
                Any stage updates or Step 4 excess resolutions immediately update Sheet 2, Sheet 3, Sheet 4, and Invoiced/Closed.
              </div>
              <div className="flex items-center justify-end gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => setShowPreExportReviewModal(false)}
                  className="px-3.5 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={exportingType !== 'none'}
                  onClick={executeExportSltAnnex1}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold shadow-sm transition cursor-pointer disabled:opacity-50"
                >
                  <FileSpreadsheet className="w-4 h-4" />
                  <span>Looks Good — Download Excel Now</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Two-Option Step 4 Excess Resolution Modal */}
      <FocExcessResolutionModal
        projectId={excessModalProjectId}
        isOpen={Boolean(excessModalProjectId)}
        onClose={() => setExcessModalProjectId(null)}
        onResolved={(res) => {
          setToast({ type: 'success', message: res.message });
        }}
      />

      {showConfigModal && (
        <SystemConfigModal isOpen={showConfigModal} onClose={() => setShowConfigModal(false)} />
      )}
    </div>
  );
};
