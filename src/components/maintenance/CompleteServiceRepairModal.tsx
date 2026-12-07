import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  CheckCircle2,
  X,
  Wrench,
  Calendar,
  AlertTriangle,
  Receipt,
  MapPin,
  PackageCheck,
  ShieldCheck,
  Lock,
} from 'lucide-react';
import { ServiceRepairLocationType, ServiceRepairRecord } from '../../types';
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
    markServiceRepairDoneReady,
    completeServiceRepairReturn,
    canUserMarkRepairDone,
    canUserReceiveServiceRepair,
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

  const isMarkDoneMode = repair?.status === 'Sent to Service / Repair';
  const isReceiveToStockMode = repair?.status === 'Repair Done & Ready to Release Back';

  const isAuthorizedForCurrentStep = useMemo(() => {
    if (!repair) return false;
    if (isMarkDoneMode) return canUserMarkRepairDone(repair);
    if (isReceiveToStockMode) return canUserReceiveServiceRepair(repair);
    return false;
  }, [repair, isMarkDoneMode, isReceiveToStockMode, canUserMarkRepairDone, canUserReceiveServiceRepair]);

  const sentDateDay = useMemo(() => {
    if (!repair) return '';
    return formatIsoToCountryYyyyMmDd(
      repair.sentDate || repair.requestedAt,
      currentTenant?.country
    );
  }, [repair, currentTenant?.country]);

  const existingRepairedDay = useMemo(() => {
    if (!repair?.repairedDate) return '';
    return formatIsoToCountryYyyyMmDd(repair.repairedDate, currentTenant?.country);
  }, [repair?.repairedDate, currentTenant?.country]);

  useEffect(() => {
    if (!repair) return;
    const today = getCountryTodayIsoDate(currentTenant?.country);
    const defaultRepaired =
      existingRepairedDay || (sentDateDay && today < sentDateDay ? sentDateDay : today);
    const minReturn = defaultRepaired || sentDateDay;
    const defaultReturned = minReturn && today < minReturn ? minReturn : today;

    setServiceCenterName(
      repair.serviceCenterName ||
        (repair.approvedDestination === 'Head Office'
          ? 'Head Office Maintenance Bay'
          : repair.approvedDestination === 'Region' && repair.parentRegionName
          ? `${repair.parentRegionName} Regional Workshop`
          : '')
    );
    setRepairedDate(defaultRepaired);
    setReturnedDate(defaultReturned);
    setRepairNotes(repair.repairNotes || '');
    setRepairCost(repair.repairCost !== undefined ? String(repair.repairCost) : '');
    setJobCardRef(repair.jobCardRef || '');
    setReceiveTargetKey(
      repair.designatedReturnLocationId &&
        repair.designatedReturnLocationId !== repair.originLocationId
        ? repair.designatedReturnLocationType === 'HQ'
          ? 'HQ'
          : `SITE:${repair.designatedReturnLocationId}`
        : 'ORIGIN'
    );
    setErrorMsg('');
    submitLockRef.current = false;
    setIsSubmitting(false);
  }, [repair, sentDateDay, existingRepairedDay, currentTenant?.country]);

  // Designated Site Stock options — strictly Site Stock ONLY ('HQ' | 'Region' | 'Sub-Site', NEVER 'Team')
  const siteStockReturnOptions = useMemo(() => {
    if (!repair) return [];
    const opts: Array<{
      key: string;
      label: string;
      type: ServiceRepairLocationType;
      id: string;
    }> = [];

    const addIfMissing = (opt: {
      key: string;
      label: string;
      type: ServiceRepairLocationType;
      id: string;
    }) => {
      if (!opts.some((existing) => existing.id === opt.id && existing.type === opt.type)) {
        opts.push(opt);
      }
    };

    if (isMarkDoneMode) {
      // Repair facility selects designated Site Stock return location (defaults to originating Site)
      addIfMissing({
        key: 'ORIGIN',
        label: `Originating Site Stock (${repair.originLocationName} · ${repair.originLocationType})`,
        type: repair.originLocationType,
        id: repair.originLocationId,
      });
      if (repair.parentRegionId && repair.originLocationId !== repair.parentRegionId) {
        addIfMissing({
          key: `SITE:${repair.parentRegionId}`,
          label: `Parent Region Stock (${repair.parentRegionName || 'Region'})`,
          type: 'Region',
          id: repair.parentRegionId,
        });
      }
      if (repair.originLocationType !== 'HQ') {
        const mainSite = activeSites.find((s) => s.isMainWarehouse);
        addIfMissing({
          key: 'HQ',
          label: `Head Office Central Stock (${mainSite?.name || 'Main Central Warehouse'})`,
          type: 'HQ',
          id: 'MAIN',
        });
      }
      return opts;
    }

    // Receive to Stock mode: strictly scoped to authorized return locations
    const designatedType = repair.designatedReturnLocationType || repair.originLocationType;
    const designatedId = repair.designatedReturnLocationId || repair.originLocationId;
    const designatedName = repair.designatedReturnLocationName || repair.originLocationName;

    if (canUserSendLocationToService(designatedType, designatedId)) {
      addIfMissing({
        key:
          designatedId === repair.originLocationId
            ? 'ORIGIN'
            : designatedType === 'HQ'
            ? 'HQ'
            : `SITE:${designatedId}`,
        label: `Designated Site Stock (${designatedName} · ${designatedType})`,
        type: designatedType,
        id: designatedId,
      });
    }

    if (
      designatedId !== repair.originLocationId &&
      canUserSendLocationToService(repair.originLocationType, repair.originLocationId)
    ) {
      addIfMissing({
        key: 'ORIGIN',
        label: `Originating Site Stock (${repair.originLocationName})`,
        type: repair.originLocationType,
        id: repair.originLocationId,
      });
    }

    if (
      repair.parentRegionId &&
      canUserSendLocationToService('Region', repair.parentRegionId)
    ) {
      addIfMissing({
        key: `SITE:${repair.parentRegionId}`,
        label: `Parent Region Stock (${repair.parentRegionName || 'Region'})`,
        type: 'Region',
        id: repair.parentRegionId,
      });
    }

    if (canUserSendLocationToService('HQ', 'MAIN')) {
      const mainSite = activeSites.find((s) => s.isMainWarehouse);
      addIfMissing({
        key: 'HQ',
        label: `Head Office Central Stock (${mainSite?.name || 'Main Central Warehouse'})`,
        type: 'HQ',
        id: 'MAIN',
      });
    }

    return opts;
  }, [repair, isMarkDoneMode, activeSites, canUserSendLocationToService]);

  if (!repair) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (submitLockRef.current || isSubmitting) return;
    setErrorMsg('');

    if (!isAuthorizedForCurrentStep) {
      setErrorMsg('ACCESS_DENIED: You are not authorized to perform this repair stage.');
      return;
    }

    const chosenTarget =
      siteStockReturnOptions.find((o) => o.key === receiveTargetKey) || siteStockReturnOptions[0];

    if (isMarkDoneMode) {
      if (!serviceCenterName.trim()) {
        setErrorMsg('Repaired At / Service Center Name is required.');
        return;
      }
      if (!repairedDate) {
        setErrorMsg('Repair Completed Date is required.');
        return;
      }
      if (sentDateDay && repairedDate < sentDateDay) {
        setErrorMsg(
          `Repair Completed Date (${repairedDate}) cannot be earlier than Sent Date (${sentDateDay}).`
        );
        return;
      }
      if (!repairNotes.trim()) {
        setErrorMsg('Work Done / Repair Notes are required.');
        return;
      }

      const parsedCost =
        repairCost.trim() !== '' && !Number.isNaN(Number(repairCost))
          ? Math.max(0, Number(repairCost))
          : undefined;

      submitLockRef.current = true;
      setIsSubmitting(true);
      try {
        const res = markServiceRepairDoneReady(repair.id, {
          serviceCenterName: serviceCenterName.trim(),
          repairedDate,
          repairNotes: repairNotes.trim(),
          repairCost: parsedCost,
          jobCardRef: jobCardRef.trim() || undefined,
          designatedReturnLocationType: chosenTarget?.type,
          designatedReturnLocationId: chosenTarget?.id,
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
      return;
    }

    // Receive to Stock Mode
    if (!returnedDate) {
      setErrorMsg('Received to Stock Date is required.');
      return;
    }
    const minCompareDate = existingRepairedDay || sentDateDay;
    if (minCompareDate && returnedDate < minCompareDate) {
      setErrorMsg(
        `Received to Stock Date (${returnedDate}) cannot be earlier than ${
          existingRepairedDay ? `Repair Completed Date (${existingRepairedDay})` : `Sent Date (${sentDateDay})`
        }.`
      );
      return;
    }

    submitLockRef.current = true;
    setIsSubmitting(true);
    try {
      const res = completeServiceRepairReturn(repair.id, {
        returnedDate,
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
    <div className="fixed inset-0 z-[75] flex items-center justify-center bg-slate-900/65 backdrop-blur-xs p-4 overflow-y-auto">
      <div className="w-full max-w-xl bg-white rounded-2xl shadow-2xl border border-slate-200 overflow-hidden my-auto">
        <div
          className={`flex items-center justify-between px-5 py-4 text-white ${
            isMarkDoneMode
              ? 'bg-gradient-to-r from-indigo-950 via-slate-900 to-teal-950'
              : 'bg-gradient-to-r from-emerald-900 via-teal-900 to-slate-900'
          }`}
        >
          <div className="flex items-center gap-3">
            <div
              className={`w-9 h-9 rounded-xl flex items-center justify-center border ${
                isMarkDoneMode
                  ? 'bg-cyan-400/20 border-cyan-300/30 text-cyan-200'
                  : 'bg-emerald-400/20 border-emerald-300/30 text-emerald-200'
              }`}
            >
              {isMarkDoneMode ? (
                <Wrench className="w-5 h-5" />
              ) : (
                <PackageCheck className="w-5 h-5" />
              )}
            </div>
            <div>
              <h3 className="text-sm font-bold">
                {isMarkDoneMode
                  ? 'Mark Repair Done & Ready to Release Back'
                  : 'Receive Repaired Asset to Site Stock'}
              </h3>
              <p className="text-[11px] text-slate-200">
                {isMarkDoneMode
                  ? `${repair.repairNumber} • Authorized Facility Sign-Off (Unlocks "Receive to Stock")`
                  : `${repair.repairNumber} • Restores +${repair.quantity} unit to Active Site Stock (AVAILABLE)`}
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

          {!isAuthorizedForCurrentStep && (
            <div className="flex items-start gap-2 p-3 rounded-xl bg-amber-50 border border-amber-300 text-amber-900 text-xs font-semibold">
              <Lock className="w-4 h-4 shrink-0 mt-0.5 text-amber-700" />
              <span>
                {isMarkDoneMode
                  ? `Restricted Action: Only ${
                      repair.approvedDestination === 'Head Office' || repair.originLocationType === 'HQ'
                        ? 'Head Office / Central HQ users'
                        : `users assigned to ${repair.parentRegionName || repair.originLocationName} Region`
                    } can mark this repair as "Repair Done & Ready to Release Back". Originating Sub-Site users cannot perform this step.`
                  : 'Restricted Action: Only authorized users at the designated return Site, Region, or Head Office can execute "Receive to Stock".'}
              </span>
            </div>
          )}

          <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-between gap-2 flex-wrap text-xs">
            <div>
              <div className="font-bold text-slate-900">{repair.itemName}</div>
              <div className="text-[11px] text-slate-500 mt-0.5">
                Origin: <span className="font-semibold text-slate-700">{repair.originLocationName}</span> • Sent{' '}
                <span className="font-semibold text-slate-700">
                  {sentDateDay ||
                    (repair.sentDate ? repair.sentDate.slice(0, 10) : repair.requestedAt.slice(0, 10))}
                </span>
                {repair.approvedDestination && (
                  <>
                    {' '}
                    → <span className="font-semibold text-indigo-700">{repair.approvedDestination}</span>
                  </>
                )}
              </div>
            </div>
            <span className="px-2.5 py-1 rounded-lg bg-indigo-100 text-indigo-800 border border-indigo-200 font-mono font-bold">
              {repair.assetId}
            </span>
          </div>

          {isMarkDoneMode ? (
            <>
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
                    placeholder="Workshop, HQ bay, or vendor where repair was completed"
                    className="w-full pl-9 pr-3 py-2 text-xs border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-cyan-500"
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
                      onChange={(e) => setRepairedDate(e.target.value)}
                      className="w-full pl-9 pr-3 py-2 text-xs border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-cyan-500"
                    />
                  </div>
                </div>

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
                    className="w-full px-3 py-2 text-xs font-semibold tabular-nums border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-cyan-500"
                  />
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
                  className="w-full px-3 py-2 text-xs border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-cyan-500"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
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
                      className="w-full pl-9 pr-3 py-2 text-xs font-mono border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-cyan-500"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Designated Return Site Stock
                  </label>
                  <div className="relative">
                    <MapPin className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-2.5" />
                    <select
                      value={receiveTargetKey}
                      onChange={(e) => setReceiveTargetKey(e.target.value)}
                      className="w-full pl-9 pr-3 py-2 text-xs font-semibold bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-cyan-500"
                    >
                      {siteStockReturnOptions.map((opt) => (
                        <option key={opt.key} value={opt.key}>
                          {opt.label}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              </div>

              <div className="p-3 rounded-xl bg-cyan-50 border border-cyan-200 text-[11px] text-cyan-900 flex items-start gap-2">
                <ShieldCheck className="w-4 h-4 text-cyan-700 shrink-0 mt-0.5" />
                <span>
                  Marking <strong>Repair Done &amp; Ready to Release Back</strong> unlocks the{' '}
                  <strong>Receive to Stock</strong> action for the designated Site / Region / Head Office. Repaired
                  items always return to <strong>Site Stock only</strong> (never directly to a Field Team).
                </span>
              </div>
            </>
          ) : (
            <>
              {/* Read-Only Summary of Repair Completed by Authorized Facility */}
              <div className="p-3.5 rounded-xl bg-teal-50/70 border border-teal-200 space-y-2 text-xs">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <span className="font-extrabold text-teal-900 flex items-center gap-1.5">
                    <CheckCircle2 className="w-4 h-4 text-teal-600" />
                    Repair Done &amp; Ready to Release Back
                  </span>
                  {repair.repairDoneBy && (
                    <span className="text-[11px] font-semibold text-teal-800">
                      Signed off by {repair.repairDoneBy}
                    </span>
                  )}
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-[11px] text-slate-700">
                  <div>
                    <span className="text-slate-500">Workshop / Facility:</span>{' '}
                    <strong className="text-slate-900">{repair.serviceCenterName || '—'}</strong>
                  </div>
                  <div>
                    <span className="text-slate-500">Repair Completed:</span>{' '}
                    <strong className="text-slate-900">{existingRepairedDay || '—'}</strong>
                  </div>
                  {repair.repairCost !== undefined && (
                    <div>
                      <span className="text-slate-500">Repair Cost:</span>{' '}
                      <strong className="text-slate-900 tabular-nums">
                        {config.currencySymbol || 'Rs.'} {repair.repairCost.toLocaleString()}
                      </strong>
                    </div>
                  )}
                  {repair.jobCardRef && (
                    <div>
                      <span className="text-slate-500">Job Card / Ref:</span>{' '}
                      <strong className="font-mono text-slate-900">{repair.jobCardRef}</strong>
                    </div>
                  )}
                </div>
                {repair.repairNotes && (
                  <p className="text-[11px] text-slate-800 pt-1 border-t border-teal-200/70">
                    <span className="font-bold text-teal-900">Work Done:</span> {repair.repairNotes}
                  </p>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Received to Stock Date <span className="text-rose-500">*</span>
                  </label>
                  <div className="relative">
                    <Calendar className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-2.5" />
                    <input
                      type="date"
                      required
                      min={existingRepairedDay || sentDateDay || undefined}
                      value={returnedDate}
                      onChange={(e) => setReturnedDate(e.target.value)}
                      className="w-full pl-9 pr-3 py-2 text-xs border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-500"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Receive Into Active Site Stock At <span className="text-rose-500">*</span>
                  </label>
                  <div className="relative">
                    <MapPin className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-2.5" />
                    <select
                      value={receiveTargetKey}
                      onChange={(e) => setReceiveTargetKey(e.target.value)}
                      className="w-full pl-9 pr-3 py-2 text-xs font-semibold bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-500"
                    >
                      {siteStockReturnOptions.map((opt) => (
                        <option key={opt.key} value={opt.key}>
                          {opt.label}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              </div>

              <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-[11px] text-emerald-900 flex items-start gap-2">
                <ShieldCheck className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5" />
                <span>
                  This asset will be received directly into <strong>Active Site Stock (AVAILABLE / IN_STOCK)</strong>{' '}
                  with no Field Team assignment. To re-issue it to a Field Team, create a new{' '}
                  <strong>Issue to Team</strong> transaction afterwards.
                </span>
              </div>
            </>
          )}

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
              disabled={isSubmitting || !isAuthorizedForCurrentStep}
              className={`inline-flex items-center gap-2 px-5 py-2 text-xs font-bold text-white rounded-xl shadow-md cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed ${
                isMarkDoneMode
                  ? 'bg-cyan-700 hover:bg-cyan-800'
                  : 'bg-emerald-600 hover:bg-emerald-700'
              }`}
            >
              {isMarkDoneMode ? (
                <>
                  <CheckCircle2 className="w-4 h-4" />
                  {isSubmitting ? 'Saving...' : 'Mark Repair Done & Ready to Release Back'}
                </>
              ) : (
                <>
                  <PackageCheck className="w-4 h-4" />
                  {isSubmitting ? 'Receiving...' : `Receive to Stock (+${repair.quantity} Active)`}
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
