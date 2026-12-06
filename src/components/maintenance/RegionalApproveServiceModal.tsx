import React, { useState } from 'react';
import {
  ShieldCheck,
  X,
  Building2,
  MapPin,
  AlertTriangle,
  CheckCircle2,
  LockOpen,
} from 'lucide-react';
import { ServiceRepairRecord } from '../../types';
import { useStock } from '../../context/StockContext';

interface RegionalApproveServiceModalProps {
  repair: ServiceRepairRecord | null;
  onClose: () => void;
  onApproved?: (record: ServiceRepairRecord) => void;
}

export const RegionalApproveServiceModal: React.FC<RegionalApproveServiceModalProps> = ({
  repair,
  onClose,
  onApproved,
}) => {
  const { approveSubSiteServiceRepair } = useStock();
  const [destination, setDestination] = useState<'Head Office' | 'Region' | ''>('');
  const [approvalNotes, setApprovalNotes] = useState<string>('');
  const [errorMsg, setErrorMsg] = useState<string>('');

  if (!repair) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');

    if (destination !== 'Head Office' && destination !== 'Region') {
      setErrorMsg('Please select a destination instruction: Head Office (H/O) or Region.');
      return;
    }

    const res = approveSubSiteServiceRepair(repair.id, destination, approvalNotes);
    if (!res.success || !res.record) {
      setErrorMsg(res.message);
      return;
    }

    if (onApproved) onApproved(res.record);
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-[75] flex items-center justify-center bg-slate-900/65 backdrop-blur-xs p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg bg-white rounded-2xl shadow-2xl border border-slate-200 overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-5 py-4 bg-gradient-to-r from-indigo-900 to-slate-900 text-white">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-emerald-500/20 border border-emerald-400/30 flex items-center justify-center text-emerald-300">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-sm font-bold">Regional Approval &amp; Destination Instruction</h3>
              <p className="text-[11px] text-slate-300">
                {repair.repairNumber} • Unlock Sub-Site dispatch
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-300 hover:text-white hover:bg-white/10 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          {errorMsg && (
            <div className="flex items-start gap-2 p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-semibold">
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{errorMsg}</span>
            </div>
          )}

          {/* Request Context */}
          <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-2 text-xs">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <span className="font-bold text-slate-900 text-sm">{repair.itemName}</span>
              <span className="px-2.5 py-0.5 rounded-md bg-indigo-100 text-indigo-800 border border-indigo-200 font-mono font-bold">
                Asset ID: {repair.assetId}
              </span>
            </div>
            <div className="grid grid-cols-2 gap-2 text-[11px] text-slate-600">
              <div>
                <span className="font-semibold text-slate-500">Origin Sub-Site:</span>{' '}
                <span className="font-bold text-slate-800">{repair.originLocationName}</span>
              </div>
              <div>
                <span className="font-semibold text-slate-500">Requested By:</span>{' '}
                <span className="font-semibold text-slate-800">{repair.requestedBy}</span>
              </div>
            </div>
            <div className="pt-1.5 border-t border-slate-200">
              <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wide">
                Fault Reported:
              </span>
              <p className="text-xs text-slate-800 font-medium mt-0.5">{repair.faultDescription}</p>
            </div>
          </div>

          {/* Mandatory Destination Choice */}
          <div className="space-y-2">
            <label className="block text-xs font-bold text-slate-800">
              Instruct Dispatch Destination (Required) <span className="text-rose-500">*</span>
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => setDestination('Head Office')}
                className={`p-3 rounded-xl border text-left transition-all cursor-pointer ${
                  destination === 'Head Office'
                    ? 'bg-indigo-50 border-indigo-500 ring-2 ring-indigo-500/20'
                    : 'bg-white border-slate-200 hover:border-indigo-300'
                }`}
              >
                <div className="flex items-center gap-2 font-bold text-xs text-slate-900">
                  <Building2 className="w-4 h-4 text-indigo-600" />
                  1. Send to Head Office (H/O)
                </div>
                <p className="text-[11px] text-slate-500 mt-1">
                  Unlock Sub-Site to release asset directly to Central Head Office.
                </p>
              </button>

              <button
                type="button"
                onClick={() => setDestination('Region')}
                className={`p-3 rounded-xl border text-left transition-all cursor-pointer ${
                  destination === 'Region'
                    ? 'bg-emerald-50 border-emerald-500 ring-2 ring-emerald-500/20'
                    : 'bg-white border-slate-200 hover:border-emerald-300'
                }`}
              >
                <div className="flex items-center gap-2 font-bold text-xs text-slate-900">
                  <MapPin className="w-4 h-4 text-emerald-600" />
                  2. Send to Region
                </div>
                <p className="text-[11px] text-slate-500 mt-1">
                  Unlock Sub-Site to send asset to {repair.parentRegionName || 'Regional Office'}.
                </p>
              </button>
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">
              Regional Officer Instructions / Remarks (Optional)
            </label>
            <textarea
              rows={2}
              value={approvalNotes}
              onChange={(e) => setApprovalNotes(e.target.value)}
              placeholder="Transport or handling instruction for Sub-Site storekeeper..."
              className="w-full px-3 py-2 text-xs border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </div>

          <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-bold text-slate-600 bg-slate-100 hover:bg-slate-200 rounded-xl cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={!destination}
              className="inline-flex items-center gap-2 px-5 py-2 text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-700 rounded-xl shadow-md disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
            >
              <LockOpen className="w-4 h-4" />
              Approve &amp; Unlock Release
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
