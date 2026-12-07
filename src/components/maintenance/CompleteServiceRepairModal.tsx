import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  CheckCircle2,
  X,
  Wrench,
  Calendar,
  AlertTriangle,
  Receipt,
  MapPin,
} from 'lucide-react';
import { ServiceRepairLocationType, ServiceRepairRecord, isSubSite } from '../../types';
import { useStock } from '../../context/StockContext';
import { formatIsoToCountryYyyyMmDd, getCountryTodayIsoDate } from '../../utils/countryTimezoneUtils';

interface CompleteServiceRepairModalProps {
  repair: ServiceRepairRecord | null;
  onClose: () => void;
  onCompleted?: (record: ServiceRepairRecord) => void;
}

export const CompleteServiceRepairModal: React.FC<CompleteServiceRepairModalProps> = ({
  repair,
  onClose,
  onCompleted,
}) => {
  const {
    completeServiceRepairReturn,
    canUserSendLocationToService,
    activeSites,
    config,
    currentTenant,
  } = useStock();

  const [serviceCenterName, setServiceCenterName] = useState('');
  const [repairedDate, setRepairedDate] = useState('');
  const [returnedDate, setReturnedDate] = useState('');
  const [repairNotes, setRepairNotes] = useState('');
  const [repairCost, setRepairCost] = useState('');
  const [jobCardRef, setJobCardRef] = useState('');
  const [receiveTargetKey, setReceiveTargetKey] = useState('ORIGIN');
  const [errorMsg, setErrorMsg] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const submitLockRef = useRef(false);

  const sentDateDay = useMemo(() => {
    if (!repair) return '';
    return formatIsoToCountryYyyyMmDd(
      repair.sentDate || repair.requestedAt,
      currentTenant?.country
    );
  }, [repair, currentTenant?.country]);

  useEffect(() => {
    if (!repair) return;
    const today = getCountryTodayIsoDate(currentTenant?.country);
    const defaultDay = sentDateDay && today < sentDateDay ? sentDateDay : today;
    setServiceCenterName(repair.serviceCenterName || '');
    setRepairedDate(defaultDay);
    setReturnedDate(defaultDay);
    setRepairNotes('');
    setRepairCost('');
    setJobCardRef('');
    setReceiveTargetKey('ORIGIN');
    setErrorMsg('');
    submitLockRef.current = false;
    setIsSubmitting(false);
  }, [repair, sentDateDay, currentTenant?.country]);

  const receiveOptions = useMemo(() => {
    if (!repair) return [];
    const opts: Array<{
      key: string;
      label: string;
      type: ServiceRepairLocationType;
      id: string;
    }> = [];

    if (canUserSendLocationToService(repair.originLocationType, repair.originLocationId)) {
      opts.push({
        key: 'ORIGIN',
        label: `Origin Location (${repair.originLocationName})`,
        type: repair.originLocationType,
        id: repair.originLocationId,
      });
    }

    if (repair.originLocationType !== 'HQ' && canUserSendLocationToService('HQ', 'MAIN')) {
      const mainSite = activeSites.find((s) => s.isMainWarehouse);
      opts.push({
        key: 'HQ',
        label: `Main Central Warehouse (${mainSite?.name || 'HQ'})`,
        type: 'HQ',
        id: 'MAIN',
      });
    }

    if (
      repair.parentRegionId &&
      repair.originLocationId !== repair.parentRegionId &&
      canUserSendLocationToService('Region', repair.parentRegionId)
    ) {
      opts.push({
        key: `SITE:${repair.parentRegionId}`,
        label: `Parent Region (${repair.parentRegionName || 'Region'})`,
        type: 'Region',
        id: repair.parentRegionId,
      });
    }

    return opts;
  }, [repair, activeSites, canUserSendLocationToService]);

  if (!repair) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (submitLockRef.current || isSubmitting) return;
    setErrorMsg('');

    if (!serviceCenterName.trim()) {
      setErrorMsg('Repaired At / Service Center Name is required.');
      return;
    }
    if (!repairedDate) {
      setErrorMsg('Repair Completed Date is required.');
      return;
    }
    if (!returnedDate) {
      setErrorMsg('Returned to Stock Date is required.');
      return;
    }
    if (sentDateDay && repairedDate < sentDateDay) {
      setErrorMsg(`Repair Completed Date (${repairedDate}) cannot be earlier than Sent Date (${sentDateDay}).`);
      return;
    }
    if (returnedDate < repairedDate) {
      setErrorMsg(`Returned to Stock Date (${returnedDate}) cannot be earlier than Repair Completed Date (${repairedDate}).`);
      return;
    }
    if (sentDateDay && returnedDate < sentDateDay) {
      setErrorMsg(`Returned to Stock Date (${returnedDate}) cannot be earlier than Sent Date (${sentDateDay}).`);
      return;
    }

    const chosenTarget =
      receiveOptions.find((o) => o.key === receiveTargetKey) || receiveOptions[0];

    const parsedCost =
      repairCost.trim() !== '' && !Number.isNaN(Number(repairCost))
        ? Math.max(0, Number(repairCost))
        : undefined;

    submitLockRef.current = true;
    setIsSubmitting(true);
    try {
      const res = completeServiceRepairReturn(repair.id, {
        serviceCenterName: serviceCenterName.trim(),
        repairedDate,
        returnedDate,
        repairNotes: repairNotes.trim(),
        repairCost: parsedCost,
        jobCardRef: jobCardRef.trim() || undefined,
        receivedLocationType: chosenTarget?.type,
        receivedLocationId: chosenTarget?.id,
      });

      if (!res.success || !res.record) {
        setErrorMsg(res.message);
        return;
      }

      if (onCompleted) onCompleted(res.record);
      onClose();
    } finally {
      submitLockRef.current = false;
      setIsSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[75] flex items-center justify-center bg-slate-900/65 backdrop-blur-xs p-4 overflow-y-auto"
    >
      <div
        className="w-full max-w-xl bg-white rounded-2xl shadow-2xl border border-slate-200 overflow-hidden my-auto"
      >
        <div className="flex items-center justify-between px-5 py-4 bg-gradient-to-r from-emerald-900 via-teal-900 to-slate-900 text-white">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-emerald-400/20 border border-emerald-300/30 flex items-center justify-center text-emerald-200">
              <CheckCircle2 className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-sm font-bold">Mark as Repaired &amp; Receive Back into Stock</h3>
              <p className="text-[11px] text-emerald-100">
                {repair.repairNumber} • Restores +{repair.quantity} unit to Active Available Stock
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-200 hover:text-white hover:bg-white/10 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4 max-h-[82vh] overflow-y-auto">
          {errorMsg && (
            <div className="flex items-start gap-2 p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-semibold">
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{errorMsg}</span>
            </div>
          )}

          <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-between gap-2 flex-wrap text-xs">
            <div>
              <div className="font-bold text-slate-900">{repair.itemName}</div>
              <div className="text-[11px] text-slate-500 mt-0.5">
                Sent from <span className="font-semibold text-slate-700">{repair.originLocationName}</span> on{' '}
                <span className="font-semibold text-slate-700">
                  {sentDateDay || (repair.sentDate ? repair.sentDate.slice(0, 10) : repair.requestedAt.slice(0, 10))}
                </span>
              </div>
            </div>
            <span className="px-2.5 py-1 rounded-lg bg-indigo-100 text-indigo-800 border border-indigo-200 font-mono font-bold">
              {repair.assetId}
            </span>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">
              Repaired At / Service Center Name <span className="text-rose-500">*</span>
            </label>
            <div className="relative">
              <Wrench className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-2.5" />
              <input
                type="text"
                required
                value={serviceCenterName}
                onChange={(e) => setServiceCenterName(e.target.value)}
                placeholder="Workshop, vendor, or service center name where repair was completed"
                className="w-full pl-9 pr-3 py-2 text-xs border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-500"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                Repair Completed Date <span className="text-rose-500">*</span>
              </label>
              <div className="relative">
                <Calendar className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-2.5" />
                <input
                  type="date"
                  required
                  min={sentDateDay || undefined}
                  value={repairedDate}
                  onChange={(e) => {
                    const nextRepaired = e.target.value;
                    setRepairedDate(nextRepaired);
                    if (returnedDate && nextRepaired && returnedDate < nextRepaired) {
                      setReturnedDate(nextRepaired);
                    }
                  }}
                  className="w-full pl-9 pr-3 py-2 text-xs border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                Returned to Stock Date <span className="text-rose-500">*</span>
              </label>
              <div className="relative">
                <Calendar className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-2.5" />
                <input
                  type="date"
                  required
                  min={repairedDate || sentDateDay || undefined}
                  value={returnedDate}
                  onChange={(e) => setReturnedDate(e.target.value)}
                  className="w-full pl-9 pr-3 py-2 text-xs border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
              </div>
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">
              Work Done / Parts Replaced / Repair Notes <span className="text-rose-500">*</span>
            </label>
            <textarea
              required
              rows={2}
              value={repairNotes}
              onChange={(e) => setRepairNotes(e.target.value)}
              placeholder="Summarize repairs performed, spare parts fitted, and test verification..."
              className="w-full px-3 py-2 text-xs border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-500"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                Repair Cost ({config.currencySymbol || 'Rs.'}) — Optional
              </label>
              <input
                type="number"
                min="0"
                step="0.01"
                value={repairCost}
                onChange={(e) => setRepairCost(e.target.value)}
                placeholder="0.00"
                className="w-full px-3 py-2 text-xs font-semibold tabular-nums border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-500"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                Job Card / Invoice Ref — Optional
              </label>
              <div className="relative">
                <Receipt className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-2.5" />
                <input
                  type="text"
                  value={jobCardRef}
                  onChange={(e) => setJobCardRef(e.target.value)}
                  placeholder="e.g., JC-88412 / INV-2026-99"
                  className="w-full pl-9 pr-3 py-2 text-xs font-mono border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
              </div>
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">
              Receive Back Into Active Stock At
            </label>
            <div className="relative">
              <MapPin className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-2.5" />
              <select
                value={receiveTargetKey}
                onChange={(e) => setReceiveTargetKey(e.target.value)}
                className="w-full pl-9 pr-3 py-2 text-xs font-semibold bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-500"
              >
                {receiveOptions.map((opt) => (
                  <option key={opt.key} value={opt.key}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
            <button
              type="button"
              disabled={isSubmitting}
              onClick={onClose}
              className="px-4 py-2 text-xs font-bold text-slate-600 bg-slate-100 hover:bg-slate-200 rounded-xl cursor-pointer disabled:opacity-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="inline-flex items-center gap-2 px-5 py-2 text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-700 rounded-xl shadow-md cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <CheckCircle2 className="w-4 h-4" />
              {isSubmitting ? 'Restoring Stock...' : 'Confirm Repair & Restore (+1 Stock)'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
