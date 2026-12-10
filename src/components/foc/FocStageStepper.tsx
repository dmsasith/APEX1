import React, { useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  ArrowRightLeft,
  Check,
  CheckCircle2,
  Clock,
  Lock,
  PackageCheck,
  RotateCcw,
  X,
} from 'lucide-react';
import type { ExcessResolutionType, ProjectReconciliationStage } from '../../types';
import {
  FOC_STAGE_OVERDUE_THRESHOLD_DAYS,
  PROJECT_RECONCILIATION_STAGE_OPTIONS,
} from '../../utils/focReconciliationUtils';

const STAGE_ORDER: ProjectReconciliationStage[] = [
  'UNISSUED_STORE',
  'WIP_PAT_PENDING',
  'PAT_COMPLETED_INV_PENDING',
  'EXCESS_RETURNED',
  'INVOICED_CLOSED',
];

export interface FocStageStepperProps {
  stage: ProjectReconciliationStage;
  projectName?: string;
  projectRef?: string;
  ageDays?: number;
  isOverdue?: boolean;
  isLocked?: boolean;
  canEdit?: boolean;
  variant?: 'compact' | 'full';
  showAdvanceButton?: boolean;
  remainingPhysicalBalance?: number;
  excessResolutionType?: ExcessResolutionType;
  excessResolutionBadge?: string;
  onChangeStage?: (nextStage: ProjectReconciliationStage) => void;
  onRequestResolveExcess?: () => void;
}

export const FocStageStepper: React.FC<FocStageStepperProps> = ({
  stage,
  projectName,
  projectRef,
  ageDays = 0,
  isOverdue = false,
  isLocked = false,
  canEdit = true,
  variant = 'compact',
  showAdvanceButton = true,
  remainingPhysicalBalance,
  excessResolutionType,
  excessResolutionBadge,
  onChangeStage,
  onRequestResolveExcess,
}) => {
  const [confirmInvoicedOpen, setConfirmInvoicedOpen] = useState(false);

  const currentIdx = Math.max(0, STAGE_ORDER.indexOf(stage));
  const currentOption =
    PROJECT_RECONCILIATION_STAGE_OPTIONS.find((o) => o.value === stage) ||
    PROJECT_RECONCILIATION_STAGE_OPTIONS[0];

  // Hard Lock: Step 5 (INVOICED_CLOSED) is strictly locked until Step 4 (EXCESS_RETURNED) is completed
  const isStep5Unlocked = stage === 'EXCESS_RETURNED' || stage === 'INVOICED_CLOSED';

  const handleAdvanceClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (!canEdit) return;
    if (stage === 'UNISSUED_STORE') {
      onChangeStage?.('WIP_PAT_PENDING');
    } else if (stage === 'WIP_PAT_PENDING') {
      onChangeStage?.('PAT_COMPLETED_INV_PENDING');
    } else if (stage === 'PAT_COMPLETED_INV_PENDING') {
      onRequestResolveExcess?.();
    } else if (stage === 'EXCESS_RETURNED') {
      setConfirmInvoicedOpen(true);
    }
  };

  const handleConfirmInvoiced = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (!canEdit || !onChangeStage || !isStep5Unlocked) return;
    setConfirmInvoicedOpen(false);
    onChangeStage('INVOICED_CLOSED');
  };

  const getStepTone = (stepIdx: number, stepValue: ProjectReconciliationStage) => {
    const isCompleted = stepIdx < currentIdx || stage === 'INVOICED_CLOSED';
    const isCurrent = stepIdx === currentIdx && stage !== 'INVOICED_CLOSED';

    if (isCompleted) {
      return {
        nodeCls:
          'bg-emerald-600 text-white border-emerald-600 shadow-[0_1px_4px_rgba(5,150,105,0.3)]',
        labelCls: 'text-emerald-800 font-semibold',
        barCls: 'bg-emerald-500',
      };
    }
    if (isCurrent) {
      if (stepValue === 'UNISSUED_STORE') {
        return {
          nodeCls:
            'bg-sky-600 text-white border-sky-600 ring-2 ring-sky-200 shadow-[0_1px_5px_rgba(2,132,199,0.35)]',
          labelCls: 'text-sky-900 font-bold',
          barCls: 'bg-slate-200',
        };
      }
      if (stepValue === 'WIP_PAT_PENDING') {
        return {
          nodeCls:
            'bg-amber-500 text-white border-amber-500 ring-2 ring-amber-200 shadow-[0_1px_5px_rgba(245,158,11,0.35)]',
          labelCls: 'text-amber-900 font-bold',
          barCls: 'bg-slate-200',
        };
      }
      if (stepValue === 'PAT_COMPLETED_INV_PENDING') {
        return {
          nodeCls:
            'bg-indigo-600 text-white border-indigo-600 ring-2 ring-indigo-200 shadow-[0_1px_5px_rgba(79,70,229,0.35)]',
          labelCls: 'text-indigo-900 font-bold',
          barCls: 'bg-slate-200',
        };
      }
      if (stepValue === 'EXCESS_RETURNED') {
        return {
          nodeCls:
            'bg-teal-600 text-white border-teal-600 ring-2 ring-teal-200 shadow-[0_1px_5px_rgba(13,148,136,0.35)]',
          labelCls: 'text-teal-900 font-bold',
          barCls: 'bg-slate-200',
        };
      }
    }
    return {
      nodeCls: 'bg-slate-100 text-slate-400 border-slate-300',
      labelCls: 'text-slate-400 font-medium',
      barCls: 'bg-slate-200',
    };
  };

  const activeBadgeTone =
    stage === 'INVOICED_CLOSED'
      ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
      : stage === 'EXCESS_RETURNED'
      ? 'bg-teal-50 text-teal-900 border-teal-200'
      : stage === 'PAT_COMPLETED_INV_PENDING'
      ? 'bg-indigo-50 text-indigo-800 border-indigo-200'
      : stage === 'WIP_PAT_PENDING'
      ? 'bg-amber-50 text-amber-900 border-amber-200'
      : 'bg-sky-50 text-sky-800 border-sky-200';

  const resolutionBadgeTone =
    excessResolutionType === 'REASSIGNED_TO_PROJECT'
      ? 'bg-indigo-50 text-indigo-900 border-indigo-200'
      : excessResolutionType === 'RETURNED_TO_CLIENT'
      ? 'bg-teal-50 text-teal-900 border-teal-200'
      : 'bg-emerald-50 text-emerald-900 border-emerald-200';

  const hasPositiveBalance =
    typeof remainingPhysicalBalance === 'number' && remainingPhysicalBalance > 0;

  return (
    <div
      className="flex flex-col gap-1.5"
      onClick={(e) => {
        if (confirmInvoicedOpen) e.stopPropagation();
      }}
    >
      {/* 5-Step Visual Progress Bar */}
      {variant === 'full' ? (
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-1.5">
          {PROJECT_RECONCILIATION_STAGE_OPTIONS.map((opt, idx) => {
            const isPast = idx < currentIdx || stage === 'INVOICED_CLOSED';
            const isCurrent = idx === currentIdx && stage !== 'INVOICED_CLOSED';
            const isStep5HardLocked = opt.value === 'INVOICED_CLOSED' && !isStep5Unlocked;
            const tone = getStepTone(idx, opt.value);
            const canClickStep =
              canEdit &&
              !isStep5HardLocked &&
              (opt.value === 'EXCESS_RETURNED' ? Boolean(onRequestResolveExcess) : Boolean(onChangeStage));

            return (
              <button
                key={opt.value}
                type="button"
                disabled={!canClickStep}
                onClick={(e) => {
                  e.stopPropagation();
                  if (!canClickStep || opt.value === stage) return;
                  if (opt.value === 'EXCESS_RETURNED') {
                    onRequestResolveExcess?.();
                  } else if (opt.value === 'INVOICED_CLOSED') {
                    setConfirmInvoicedOpen(true);
                  } else {
                    onChangeStage?.(opt.value);
                  }
                }}
                title={
                  isStep5HardLocked
                    ? 'Locked: Complete Step 4 (Excess Resolved) before marking Invoiced / Closed'
                    : `${opt.label} — ${opt.description}`
                }
                className={`flex items-center gap-1.5 px-2 py-1.5 rounded-lg border text-left transition-all ${
                  isStep5HardLocked
                    ? 'bg-slate-100/80 border-slate-200 opacity-60 cursor-not-allowed'
                    : isCurrent
                    ? 'bg-white border-slate-300 shadow-2xs'
                    : isPast
                    ? 'bg-emerald-50/50 border-emerald-200/80'
                    : 'bg-slate-50/70 border-slate-200/70 opacity-75'
                } ${canClickStep && !isStep5HardLocked ? 'hover:border-slate-400 cursor-pointer' : ''}`}
              >
                <span
                  className={`w-4 h-4 rounded-full border text-[9px] font-bold flex items-center justify-center shrink-0 ${tone.nodeCls}`}
                >
                  {isStep5HardLocked ? (
                    <Lock className="w-2.5 h-2.5 text-slate-400" />
                  ) : isPast ? (
                    <Check className="w-2.5 h-2.5 stroke-[3]" />
                  ) : (
                    idx + 1
                  )}
                </span>
                <span className={`text-[10.5px] leading-tight truncate ${tone.labelCls}`}>
                  {opt.stepperLabel}
                </span>
              </button>
            );
          })}
        </div>
      ) : (
        <div className="flex flex-wrap items-center gap-1.5">
          {/* Compact 5-Step Connected Dots + Active Label */}
          <div
            className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md bg-slate-50 border border-slate-200/90"
            title={`5-Step FOC Reconciliation Stage: ${currentOption.label}`}
          >
            {PROJECT_RECONCILIATION_STAGE_OPTIONS.map((opt, idx) => {
              const isPast = idx < currentIdx || stage === 'INVOICED_CLOSED';
              const isStep5HardLocked = opt.value === 'INVOICED_CLOSED' && !isStep5Unlocked;
              const tone = getStepTone(idx, opt.value);
              return (
                <React.Fragment key={opt.value}>
                  <span
                    title={
                      isStep5HardLocked
                        ? 'Step 5 Locked — Complete Step 4 (Excess Resolved) first'
                        : `Step ${idx + 1}: ${opt.stepperLabel}`
                    }
                    className={`w-3.5 h-3.5 rounded-full border text-[8.5px] font-bold flex items-center justify-center shrink-0 ${tone.nodeCls}`}
                  >
                    {isStep5HardLocked ? (
                      <Lock className="w-2 h-2 text-slate-400" />
                    ) : isPast ? (
                      <Check className="w-2 h-2 stroke-[3]" />
                    ) : (
                      idx + 1
                    )}
                  </span>
                  {idx < PROJECT_RECONCILIATION_STAGE_OPTIONS.length - 1 && (
                    <span className={`w-1.5 h-0.5 rounded-full ${tone.barCls}`} />
                  )}
                </React.Fragment>
              );
            })}
          </div>

          <span
            className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded border text-[10px] font-semibold whitespace-nowrap ${activeBadgeTone}`}
          >
            {isLocked && <Lock className="w-2.5 h-2.5 shrink-0" />}
            <span>{currentOption.stepperLabel}</span>
          </span>

          {/* 4+ Days Overdue Stage Badge */}
          {isOverdue && (
            <span
              title={`Project has been in "${currentOption.stepperLabel}" for ${ageDays} days (threshold: ${FOC_STAGE_OVERDUE_THRESHOLD_DAYS}+ days)`}
              className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded border border-amber-300 bg-amber-100/90 text-amber-950 text-[10px] font-bold whitespace-nowrap"
            >
              <Clock className="w-2.5 h-2.5 text-amber-700 shrink-0" />
              <span>{ageDays}d Overdue</span>
            </span>
          )}
        </div>
      )}

      {/* Compact Source Project Excess Resolution Audit Badge (Returned MRN / Re-assigned -> Target Ref) */}
      {excessResolutionBadge && (
        <div className="flex flex-wrap items-center gap-1.5">
          <span
            title={excessResolutionBadge}
            className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md border text-[10px] font-bold max-w-full truncate ${resolutionBadgeTone}`}
          >
            {excessResolutionType === 'REASSIGNED_TO_PROJECT' ? (
              <ArrowRightLeft className="w-2.5 h-2.5 shrink-0 text-indigo-700" />
            ) : excessResolutionType === 'RETURNED_TO_CLIENT' ? (
              <RotateCcw className="w-2.5 h-2.5 shrink-0 text-teal-700" />
            ) : (
              <PackageCheck className="w-2.5 h-2.5 shrink-0 text-emerald-700" />
            )}
            <span className="truncate font-mono">{excessResolutionBadge}</span>
          </span>
        </div>
      )}

      {/* Contextual 1-Click Next-Stage Advance Row */}
      {showAdvanceButton && canEdit && stage !== 'INVOICED_CLOSED' && (
        <div className="flex flex-wrap items-center gap-1.5">
          {variant === 'full' && isOverdue && (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md border border-amber-300 bg-amber-100/90 text-amber-950 text-[10.5px] font-bold">
              <Clock className="w-3 h-3 text-amber-700 shrink-0" />
              <span>{ageDays} days in current stage (4+ days overdue)</span>
            </span>
          )}

          {stage === 'UNISSUED_STORE' && onChangeStage && (
            <button
              type="button"
              onClick={handleAdvanceClick}
              className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md border border-amber-300/90 bg-gradient-to-b from-amber-50/95 to-orange-100/70 hover:from-amber-100 hover:to-orange-200/80 text-amber-950 text-[10px] font-bold shadow-2xs transition-all cursor-pointer whitespace-nowrap"
              title="Advance FOC project stage to WIP - PAT Pending"
            >
              <span>Move to WIP - PAT Pending</span>
              <ArrowRight className="w-2.5 h-2.5 text-amber-700 shrink-0" />
            </button>
          )}

          {stage === 'WIP_PAT_PENDING' && onChangeStage && (
            <button
              type="button"
              onClick={handleAdvanceClick}
              className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md border border-indigo-300/90 bg-gradient-to-b from-indigo-50/95 to-violet-100/75 hover:from-indigo-100 hover:to-violet-200/85 text-indigo-950 text-[10.5px] font-bold shadow-2xs transition-all cursor-pointer whitespace-nowrap"
              title="1-click advance to PAT Completed (Invoice HQ Submission Pending)"
            >
              <span>Mark PAT Completed →</span>
            </button>
          )}

          {stage === 'PAT_COMPLETED_INV_PENDING' && onRequestResolveExcess && (
            <button
              type="button"
              onClick={handleAdvanceClick}
              className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md border border-teal-400/90 bg-gradient-to-b from-teal-50/95 to-cyan-100/75 hover:from-teal-100 hover:to-cyan-200/85 text-teal-950 text-[10.5px] font-bold shadow-2xs transition-all cursor-pointer whitespace-nowrap"
              title={
                hasPositiveBalance
                  ? 'Resolve remaining physical FOC balance (Return to Client or Re-assign to Project) to unlock Step 5'
                  : 'Confirm zero excess FOC stock to unlock Step 5 (Invoiced / Closed)'
              }
            >
              <PackageCheck className="w-3 h-3 text-teal-700 shrink-0" />
              <span>Resolve Excess →</span>
            </button>
          )}

          {stage === 'EXCESS_RETURNED' && onChangeStage && !confirmInvoicedOpen && (
            <button
              type="button"
              onClick={handleAdvanceClick}
              className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md border border-emerald-300/90 bg-gradient-to-b from-emerald-50/95 to-teal-100/75 hover:from-emerald-100 hover:to-teal-200/85 text-emerald-950 text-[10.5px] font-bold shadow-2xs transition-all cursor-pointer whitespace-nowrap"
              title="Step 4 Excess Resolved complete — mark project as Invoiced / Closed"
            >
              <CheckCircle2 className="w-3 h-3 text-emerald-700 shrink-0" />
              <span>Mark Invoiced / Closed ✓</span>
            </button>
          )}
        </div>
      )}

      {/* Brief Inline Confirmation Dialog before marking INVOICED_CLOSED */}
      {confirmInvoicedOpen && isStep5Unlocked && (
        <div
          onClick={(e) => e.stopPropagation()}
          className="mt-1 p-2.5 rounded-lg border border-emerald-300 bg-emerald-50/95 text-emerald-950 text-[11px] space-y-2 shadow-sm"
        >
          <div className="flex items-start gap-1.5">
            <AlertTriangle className="w-3.5 h-3.5 text-emerald-700 shrink-0 mt-0.5" />
            <div className="leading-snug">
              <span className="font-bold">Confirm Invoiced / Closed:</span>{' '}
              {projectRef || projectName ? (
                <span>
                  Mark <strong className="font-mono">{projectRef || projectName}</strong> as{' '}
                  <strong>Invoiced / Closed</strong>?
                </span>
              ) : (
                <span>Mark this project as Invoiced / Closed?</span>
              )}{' '}
              It will be preserved in historical FOC ledgers and excluded from active SLT Annex 1 open stock.
            </div>
          </div>
          <div className="flex items-center justify-end gap-1.5">
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setConfirmInvoicedOpen(false);
              }}
              className="inline-flex items-center gap-1 px-2 py-1 rounded border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-[10.5px] font-semibold cursor-pointer"
            >
              <X className="w-3 h-3" />
              <span>Cancel</span>
            </button>
            <button
              type="button"
              onClick={handleConfirmInvoiced}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-emerald-700 hover:bg-emerald-800 text-white text-[10.5px] font-bold cursor-pointer shadow-2xs"
            >
              <CheckCircle2 className="w-3 h-3" />
              <span>Confirm Invoiced / Closed</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
