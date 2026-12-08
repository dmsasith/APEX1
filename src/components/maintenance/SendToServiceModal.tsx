import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Wrench,
  X,
  AlertTriangle,
  Lock,
  CheckCircle2,
  Building2,
  MapPin,
  Calendar,
  Search,
  Image as ImageIcon,
  ShieldAlert,
  Truck,
} from 'lucide-react';
import {
  Item,
  ServiceRepairLocationType,
  ServiceRepairRecord,
  isSubSite,
  isSuperAdmin,
  isUserAllSites,
  userHasSiteAccess,
  getParentSite,
} from '../../types';
import { useStock } from '../../context/StockContext';
import { isMachineryItem, isSerializedAssetItem } from '../../utils/itemTypeUtils';
import { getCountryTodayIsoDate } from '../../utils/countryTimezoneUtils';
import { ItemImageUploader } from '../common/ItemImageUploader';

interface SendToServiceModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialItem?: Item | null;
  initialAssetId?: string;
  initialFaultDescription?: string;
  initialQuantity?: number;
  initialNotes?: string;
  defaultOriginType?: ServiceRepairLocationType;
  defaultOriginId?: string;
  onSuccess?: (record: ServiceRepairRecord) => void;
}

export const SendToServiceModal: React.FC<SendToServiceModalProps> = ({
  isOpen,
  onClose,
  initialItem,
  initialAssetId,
  initialFaultDescription,
  initialQuantity,
  initialNotes,
  defaultOriginType,
  defaultOriginId,
  onSuccess,
}) => {
  const {
    activeItems,
    activeSites,
    activeSite,
    activeServiceRepairs,
    activeSerializedUnits,
    canUserSendLocationToService,
    getSerializedUnitsAtLocation,
    getMainWarehouseStock,
    getSiteItemStock,
    createServiceRepairRequest,
    updateItem,
  } = useStock();

  // Build available origin locations strictly scoped to the user's service/repair permissions
  const availableOrigins = useMemo(() => {
    const list: Array<{
      type: ServiceRepairLocationType;
      id: string;
      name: string;
      parentRegionName?: string;
    }> = [];

    const mainSite = activeSites.find((s) => s.isMainWarehouse);
    if (canUserSendLocationToService('HQ', 'MAIN')) {
      list.push({
        type: 'HQ',
        id: 'MAIN',
        name: mainSite?.name || 'Main Central Warehouse',
      });
    }

    activeSites
      .filter((s) => !s.isMainWarehouse)
      .forEach((s) => {
        const sub = isSubSite(s);
        const locType: ServiceRepairLocationType = sub ? 'Sub-Site' : 'Region';
        if (!canUserSendLocationToService(locType, s.id)) {
          return;
        }
        const parent = sub ? getParentSite(s, activeSites) : undefined;
        list.push({
          type: locType,
          id: s.id,
          name: s.name,
          parentRegionName: parent?.name || s.parentSiteName,
        });
      });

    return list;
  }, [activeSites, canUserSendLocationToService]);

  const [onlyAssetsFilter, setOnlyAssetsFilter] = useState<boolean>(true);
  const [itemSearch, setItemSearch] = useState<string>('');
  const [selectedItemId, setSelectedItemId] = useState<string>('');
  const [originId, setOriginId] = useState<string>('MAIN');
  const [assetId, setAssetId] = useState<string>('');
  const [quantity, setQuantity] = useState<number>(1);
  const [faultDescription, setFaultDescription] = useState<string>('');
  const [directDestination, setDirectDestination] = useState<'Head Office' | 'External Service Center'>('External Service Center');
  const [serviceCenterName, setServiceCenterName] = useState<string>('');
  const [sentDate, setSentDate] = useState<string>(() => getCountryTodayIsoDate());
  const [dispatchNotes, setDispatchNotes] = useState<string>('');
  const [errorMsg, setErrorMsg] = useState<string>('');
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const submitLockRef = useRef<boolean>(false);

  // Resolve initial state whenever opened
  useEffect(() => {
    if (!isOpen) return;
    submitLockRef.current = false;
    setIsSubmitting(false);
    setErrorMsg('');
    setAssetId(initialAssetId || '');
    setQuantity(Math.max(1, Math.round(Number(initialQuantity || 1))));
    setFaultDescription('');
    setServiceCenterName('');
    setDispatchNotes(initialNotes || '');
    setSentDate(getCountryTodayIsoDate());
    setItemSearch('');

    if (initialItem) {
      setSelectedItemId(initialItem.id);
      setOnlyAssetsFilter(isMachineryItem(initialItem) || /tool|vehicle|machin|equip|gen|pump/i.test(`${initialItem.category} ${initialItem.itemName}`));
    } else {
      setOnlyAssetsFilter(true);
      const firstAsset = activeItems.find(
        (i) =>
          isMachineryItem(i) ||
          /tool|vehicle|machin|equip|gen|pump|drill|welder/i.test(`${i.category} ${i.itemName}`)
      );
      setSelectedItemId(firstAsset?.id || activeItems[0]?.id || '');
    }

    // Resolve default origin
    let resolvedOrigin = defaultOriginId || '';
    if (!resolvedOrigin) {
      if (defaultOriginType === 'HQ') {
        resolvedOrigin = 'MAIN';
      } else if (activeSite) {
        resolvedOrigin = activeSite.isMainWarehouse ? 'MAIN' : activeSite.id;
      } else if (availableOrigins.length > 0) {
        resolvedOrigin = availableOrigins[0].id;
      }
    } else {
      const matchSite = activeSites.find((s) => s.id === resolvedOrigin);
      if (matchSite?.isMainWarehouse) {
        resolvedOrigin = 'MAIN';
      }
    }

    if (resolvedOrigin && availableOrigins.some((o) => o.id === resolvedOrigin)) {
      setOriginId(resolvedOrigin);
    } else if (availableOrigins.length > 0) {
      setOriginId(availableOrigins[0].id);
    }
  }, [
    isOpen,
    initialItem,
    initialAssetId,
    initialFaultDescription,
    initialQuantity,
    initialNotes,
    defaultOriginId,
    defaultOriginType,
    activeSite,
    availableOrigins,
    activeItems,
    activeSites,
  ]);

  const filteredItems = useMemo(() => {
    const q = itemSearch.trim().toLowerCase();
    return activeItems.filter((item) => {
      const isAsset =
        isMachineryItem(item) ||
        /tool|vehicle|machin|equip|gen|pump|drill|welder|crane|lorry|truck/i.test(
          `${item.category} ${item.itemName} ${item.description || ''}`
        );
      if (onlyAssetsFilter && !isAsset && item.id !== selectedItemId) return false;
      if (!q) return true;
      return (
        item.itemName.toLowerCase().includes(q) ||
        item.itemCode.toLowerCase().includes(q) ||
        item.category.toLowerCase().includes(q)
      );
    });
  }, [activeItems, onlyAssetsFilter, itemSearch, selectedItemId]);

  const selectedItem = useMemo(
    () => activeItems.find((i) => i.id === selectedItemId) || null,
    [activeItems, selectedItemId]
  );

  const selectedOrigin = useMemo(
    () => availableOrigins.find((o) => o.id === originId) || availableOrigins[0] || null,
    [availableOrigins, originId]
  );

  const originAvailableStock = useMemo(() => {
    if (!selectedItem || !selectedOrigin) return 0;
    if (selectedOrigin.type === 'HQ') {
      return getMainWarehouseStock(selectedItem.id).availableBalance;
    }
    return getSiteItemStock(selectedOrigin.id, selectedItem.id).availableBalance;
  }, [selectedItem, selectedOrigin, getMainWarehouseStock, getSiteItemStock]);

  const originNeedsRepairStock = useMemo(() => {
    if (!selectedItem || !selectedOrigin) return 0;
    if (selectedOrigin.type === 'HQ') {
      return getMainWarehouseStock(selectedItem.id).needsRepairBalance || 0;
    }
    return getSiteItemStock(selectedOrigin.id, selectedItem.id).needsRepairBalance || 0;
  }, [selectedItem, selectedOrigin, getMainWarehouseStock, getSiteItemStock]);

  const totalRepairableStock = originAvailableStock + originNeedsRepairStock;

  const activeSerialUnitsAtOrigin = useMemo(() => {
    if (!selectedItem || !selectedOrigin) return [];
    return getSerializedUnitsAtLocation(
      selectedItem.id,
      selectedOrigin.type,
      selectedOrigin.id,
      {
        includeInRepair: false,
        includeNeedsRepair: true,
        includeScrapped: false,
        excludeInTransit: true,
      }
    );
  }, [selectedItem, selectedOrigin, getSerializedUnitsAtLocation]);

  const isSelectedItemSerialized = useMemo(
    () => isSerializedAssetItem(selectedItem),
    [selectedItem]
  );

  // Part 2: Detect if entered serial/asset ID is currently held by a Field Team (must return to Site first)
  const teamHeldMatchedUnit = useMemo(() => {
    const clean = assetId.trim().toUpperCase();
    if (!clean) return undefined;
    return activeSerializedUnits.find(
      (u) =>
        u.serialNumber.trim().toUpperCase() === clean &&
        (u.currentLocationType === 'Team' || Boolean(u.assignedTeamId))
    );
  }, [assetId, activeSerializedUnits]);

  const isEnteredSerialValidAtOrigin = useMemo(() => {
    if (!isSelectedItemSerialized) return true;
    const clean = assetId.trim().toUpperCase();
    if (!clean) return false;
    return activeSerialUnitsAtOrigin.some(
      (u) => u.serialNumber.trim().toUpperCase() === clean
    );
  }, [isSelectedItemSerialized, assetId, activeSerialUnitsAtOrigin]);

  const activeDuplicateAsset = useMemo(() => {
    const clean = assetId.trim().toLowerCase();
    if (!clean) return undefined;
    return activeServiceRepairs.find(
      (r) =>
        r.status !== 'Completed / Returned' &&
        (r.assetId.trim().toLowerCase() === clean ||
          (r.serialNumbers || []).some((s) => s.trim().toLowerCase() === clean))
    );
  }, [assetId, activeServiceRepairs]);

  const priorAssetHistoryCount = useMemo(() => {
    const clean = assetId.trim().toLowerCase();
    if (!clean) return 0;
    return activeServiceRepairs.filter(
      (r) => r.status === 'Completed / Returned' && r.assetId.trim().toLowerCase() === clean
    ).length;
  }, [assetId, activeServiceRepairs]);

  if (!isOpen) return null;

  const isOriginSubSite = selectedOrigin?.type === 'Sub-Site';

  const handlePhotoFallbackUpload = (imageUrl: string | undefined, imageSizeKb: number | undefined) => {
    if (!selectedItem) return;
    updateItem(selectedItem.id, { imageUrl, imageSizeKb });
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (submitLockRef.current || isSubmitting) return;
    setErrorMsg('');

    if (!selectedItem) {
      setErrorMsg('Please select a catalog item.');
      return;
    }
    if (!selectedOrigin) {
      setErrorMsg('Please select a valid Origin Location.');
      return;
    }
    if (!assetId.trim()) {
      setErrorMsg('Unique Asset ID / Serial Number is required.');
      return;
    }
    if (teamHeldMatchedUnit) {
      setErrorMsg(
        `Direct Team-to-Repair dispatch is blocked: Serial "${teamHeldMatchedUnit.serialNumber}" is currently held by Field Team "${teamHeldMatchedUnit.currentLocationName}". First complete a Team Return back to its parent Site with condition "Need to be Repaired".`
      );
      return;
    }
    if (isSelectedItemSerialized && !isEnteredSerialValidAtOrigin) {
      setErrorMsg(
        activeSerialUnitsAtOrigin.length === 0
          ? `No Active or Needs Repair serialized units of "${selectedItem.itemName}" are at ${selectedOrigin.name}. If held by a Field Team, complete a Team Return with condition "Need to be Repaired" first.`
          : `Serial Number "${assetId.trim().toUpperCase()}" is not an Active or Needs Repair unit of "${selectedItem.itemName}" at ${selectedOrigin.name}. Please select one of the verified serials listed below.`
      );
      return;
    }
    if (activeDuplicateAsset) {
      setErrorMsg(
        `Asset ID "${assetId.trim()}" already has an open record (${activeDuplicateAsset.repairNumber}: ${activeDuplicateAsset.status}).`
      );
      return;
    }
    if (!faultDescription.trim()) {
      setErrorMsg('Please enter the fault description or service reason.');
      return;
    }
    const effectiveQty = isSelectedItemSerialized
      ? 1
      : Math.max(1, Math.round(Number(quantity) || 1));

    if (totalRepairableStock < effectiveQty) {
      setErrorMsg(
        `Insufficient Active or Needs Repair Stock at ${selectedOrigin.name} (Active: ${originAvailableStock}, Needs Repair: ${originNeedsRepairStock}, Requested: ${effectiveQty}).`
      );
      return;
    }

    submitLockRef.current = true;
    setIsSubmitting(true);
    try {
      const cleanSerialUpper = assetId.trim().toUpperCase();
      const res = createServiceRepairRequest({
        itemId: selectedItem.id,
        assetId: cleanSerialUpper,
        ...(isSelectedItemSerialized ? { serialNumbers: [cleanSerialUpper] } : {}),
        faultDescription: faultDescription.trim(),
        quantity: effectiveQty,
        originLocationType: selectedOrigin.type,
        originLocationId: selectedOrigin.id,
        directDestination: isOriginSubSite ? undefined : directDestination,
        serviceCenterName: isOriginSubSite ? undefined : serviceCenterName.trim() || undefined,
        sentDate: isOriginSubSite ? undefined : sentDate,
        dispatchNotes: isOriginSubSite ? undefined : dispatchNotes.trim() || undefined,
      });

      if (!res.success || !res.record) {
        setErrorMsg(res.message);
        return;
      }

      if (onSuccess) onSuccess(res.record);
      onClose();
    } finally {
      submitLockRef.current = false;
      setIsSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[70] flex items-center justify-center bg-slate-900/65 backdrop-blur-xs p-3 sm:p-5 overflow-y-auto"
    >
      <div
        className="relative w-full max-w-2xl bg-white rounded-2xl shadow-2xl border border-slate-200 overflow-hidden my-auto"
      >
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 bg-gradient-to-r from-slate-900 via-slate-800 to-indigo-950 text-white">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-amber-500/20 border border-amber-400/30 flex items-center justify-center text-amber-300 shrink-0">
              <Wrench className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-bold tracking-tight">Send Asset to Service / Repair</h3>
              <p className="text-xs text-slate-300">
                Serial-tracked maintenance workflow with Sub-Site → Regional approval gate
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-300 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4 max-h-[82vh] overflow-y-auto">
          {errorMsg && (
            <div className="flex items-start gap-2.5 p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-semibold">
              <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
              <span>{errorMsg}</span>
            </div>
          )}

          {/* Origin Location Selection */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1.5">
                Origin Location <span className="text-rose-500">*</span>
              </label>
              <select
                value={selectedOrigin?.id || ''}
                onChange={(e) => setOriginId(e.target.value)}
                disabled={availableOrigins.length <= 1}
                className="w-full px-3 py-2 text-xs font-semibold text-slate-800 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500 disabled:opacity-80"
              >
                {availableOrigins.map((orig) => (
                  <option key={orig.id} value={orig.id}>
                    [{orig.type}] {orig.name}
                  </option>
                ))}
              </select>
              {selectedOrigin && (
                <p className="text-[11px] text-slate-500 mt-1 flex items-center gap-1">
                  <MapPin className="w-3 h-3 text-slate-400" />
                  Location Type:{' '}
                  <span className="font-bold text-slate-700">{selectedOrigin.type}</span>
                  {selectedOrigin.parentRegionName && (
                    <span> • Parent: {selectedOrigin.parentRegionName}</span>
                  )}
                </p>
              )}
            </div>

            {/* Active & Pending Repair Stock Readiness Indicator */}
            <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3 flex items-center justify-between gap-2">
              <div>
                <p className="text-[11px] font-semibold text-slate-500 uppercase tracking-wide">
                  Site Stock Ready for Dispatch
                </p>
                <p
                  className={`text-lg font-extrabold tabular-nums mt-0.5 ${
                    totalRepairableStock > 0 ? 'text-emerald-700' : 'text-rose-600'
                  }`}
                >
                  {originAvailableStock} Active
                  {originNeedsRepairStock > 0 && (
                    <span className="text-amber-700 text-sm font-extrabold ml-1.5">
                      + {originNeedsRepairStock} Needs Repair
                    </span>
                  )}
                </p>
              </div>
              <span
                className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border shrink-0 ${
                  originNeedsRepairStock > 0
                    ? 'bg-amber-50 text-amber-800 border-amber-300'
                    : originAvailableStock > 0
                    ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                    : 'bg-rose-50 text-rose-700 border-rose-200'
                }`}
              >
                {originNeedsRepairStock > 0
                  ? 'Pending Repair Queue Ready'
                  : originAvailableStock > 0
                  ? 'Unit Available (-1 on release)'
                  : 'No Stock Available'}
              </span>
            </div>
          </div>

          {/* Item Picker */}
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <label className="block text-xs font-bold text-slate-700">
                Select Equipment / Tool / Vehicle / Machinery <span className="text-rose-500">*</span>
              </label>
              <button
                type="button"
                onClick={() => setOnlyAssetsFilter((v) => !v)}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold border transition-colors cursor-pointer ${
                  onlyAssetsFilter
                    ? 'bg-indigo-50 text-indigo-700 border-indigo-200'
                    : 'bg-slate-100 text-slate-600 border-slate-200'
                }`}
              >
                {onlyAssetsFilter ? 'Showing Machinery / Tools / Vehicles' : 'Showing Full Catalog'} (Click to toggle)
              </button>
            </div>

            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-2.5" />
              <input
                type="text"
                value={itemSearch}
                onChange={(e) => setItemSearch(e.target.value)}
                placeholder="Search item code, name, or category..."
                className="w-full pl-8 pr-3 py-1.5 text-xs border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>

            <select
              value={selectedItemId}
              onChange={(e) => setSelectedItemId(e.target.value)}
              className="w-full px-3 py-2 text-xs font-semibold text-slate-800 bg-white border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500"
            >
              <option value="">-- Choose Item from Catalog --</option>
              {filteredItems.map((item) => (
                <option key={item.id} value={item.id}>
                  [{item.itemCode}] {item.itemName} — ({item.category})
                </option>
              ))}
            </select>
          </div>

          {/* Selected Item Photo Check + Missing Photo <200KB Fallback Uploader */}
          {selectedItem && (
            selectedItem.imageUrl ? (
              <div className="flex items-center gap-3 p-2.5 rounded-xl bg-slate-50 border border-slate-200">
                <img
                  src={selectedItem.imageUrl}
                  alt={selectedItem.itemName}
                  className="w-12 h-12 rounded-lg object-cover border border-slate-200 bg-white shrink-0"
                />
                <div className="min-w-0">
                  <p className="text-xs font-bold text-slate-800 truncate">{selectedItem.itemName}</p>
                  <p className="text-[11px] text-slate-500">
                    Code: <span className="font-mono font-semibold">{selectedItem.itemCode}</span> • Catalog photo attached
                    {selectedItem.imageSizeKb ? ` (${selectedItem.imageSizeKb} KB)` : ''}
                  </p>
                </div>
              </div>
            ) : (
              <div className="p-3 rounded-xl bg-amber-50/70 border border-amber-200 space-y-2">
                <div className="flex items-center gap-2 text-xs font-bold text-amber-800">
                  <ImageIcon className="w-4 h-4 text-amber-600 shrink-0" />
                  <span>
                    Catalog photo not uploaded during item registration — you can attach a compressed photo (&lt; 200KB) here:
                  </span>
                </div>
                <ItemImageUploader
                  compact
                  imageUrl={selectedItem.imageUrl}
                  imageSizeKb={selectedItem.imageSizeKb}
                  onChange={handlePhotoFallbackUpload}
                  label="Upload & Auto-Compress Item Photo (< 200KB)"
                />
              </div>
            )
          )}

          {/* Unique Asset ID + Fault Reason */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1.5">
                Unique Asset ID / Serial Number <span className="text-rose-500">*</span>
              </label>
              <input
                type="text"
                required
                value={assetId}
                onChange={(e) => setAssetId(e.target.value.toUpperCase())}
                placeholder={
                  isSelectedItemSerialized
                    ? 'Select an Active Serial below or scan...'
                    : 'e.g., GEN-004, VEH-WP-1234, DRL-012'
                }
                className={`w-full px-3 py-2 text-xs font-mono font-bold border rounded-xl focus:outline-none focus:ring-2 ${
                  teamHeldMatchedUnit || activeDuplicateAsset || (isSelectedItemSerialized && assetId.trim() && !isEnteredSerialValidAtOrigin)
                    ? 'border-rose-400 bg-rose-50 text-rose-800 focus:ring-rose-500'
                    : 'border-slate-300 bg-white text-slate-900 focus:ring-indigo-500'
                }`}
              />
              {teamHeldMatchedUnit ? (
                <div className="mt-1.5 p-2 rounded-lg bg-rose-50 border border-rose-300 text-[11px] font-semibold text-rose-800">
                  Direct Team-to-Repair dispatch is blocked. Serial{' '}
                  <span className="font-mono font-bold">{teamHeldMatchedUnit.serialNumber}</span> is held by Field Team{' '}
                  <span className="font-bold">{teamHeldMatchedUnit.currentLocationName}</span>. First complete a{' '}
                  <span className="font-bold">Team Return</span> back to its parent Site selecting condition{' '}
                  <span className="font-bold">&ldquo;Need to be Repaired&rdquo;</span>.
                </div>
              ) : activeDuplicateAsset ? (
                <p className="text-[11px] font-semibold text-rose-600 mt-1">
                  Already active under {activeDuplicateAsset.repairNumber} ({activeDuplicateAsset.status})
                </p>
              ) : isSelectedItemSerialized && assetId.trim() && !isEnteredSerialValidAtOrigin ? (
                <p className="text-[11px] font-semibold text-rose-600 mt-1">
                  Not an Active or Needs Repair serial for this model at {selectedOrigin?.name}. Pick a verified serial below.
                </p>
              ) : priorAssetHistoryCount > 0 ? (
                <p className="text-[11px] font-semibold text-indigo-600 mt-1">
                  {priorAssetHistoryCount} completed prior repair record(s) found for this Asset ID
                </p>
              ) : (
                <p className="text-[11px] text-slate-500 mt-1">
                  {isSelectedItemSerialized
                    ? `Serialized asset: must be Active or Needs Repair at ${selectedOrigin?.name || 'origin'} (never direct from Team)`
                    : 'Tracked individually across repairs & downtime history (Site Stock only — never direct from Team)'}
                </p>
              )}
              {selectedItem && selectedOrigin && (
                activeSerialUnitsAtOrigin.length > 0 ? (
                  <div className="mt-2 space-y-1">
                    <p className="text-[10.5px] font-bold text-indigo-700 uppercase tracking-wide">
                      Eligible Serials at {selectedOrigin.name} ({activeSerialUnitsAtOrigin.length}):
                    </p>
                    <div className="flex flex-wrap gap-1.5 max-h-24 overflow-y-auto">
                      {activeSerialUnitsAtOrigin.map((u) => {
                        const isNeedsRep = u.status === 'Needs Repair';
                        const isPicked = assetId.trim().toUpperCase() === u.serialNumber.toUpperCase();
                        return (
                          <button
                            key={u.id}
                            type="button"
                            onClick={() => setAssetId(u.serialNumber)}
                            className={`px-2 py-0.5 rounded-md font-mono text-[11px] font-bold border transition cursor-pointer ${
                              isPicked
                                ? isNeedsRep
                                  ? 'bg-amber-600 text-white border-amber-600'
                                  : 'bg-indigo-600 text-white border-indigo-600'
                                : isNeedsRep
                                ? 'bg-amber-50 text-amber-900 border-amber-300 hover:bg-amber-100'
                                : 'bg-indigo-50 text-indigo-800 border-indigo-200 hover:bg-indigo-100'
                            }`}
                          >
                            {u.serialNumber}
                            {isNeedsRep ? ' · Needs Repair' : ''}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                ) : isSelectedItemSerialized ? (
                  <div className="mt-2 px-2.5 py-1.5 rounded-lg bg-rose-50 border border-rose-200 text-[11px] font-semibold text-rose-700">
                    No Active or Needs Repair serialized units at {selectedOrigin.name}. If held by a Field Team, log a Team Return with condition &ldquo;Need to be Repaired&rdquo; first.
                  </div>
                ) : null
              )}
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1.5">
                Quantity to Send
              </label>
              {isSelectedItemSerialized ? (
                <div className="px-3 py-2 text-xs font-bold text-slate-700 bg-slate-100 border border-slate-200 rounded-xl tabular-nums">
                  1 {selectedItem?.unit || 'Unit'} (Per Serial / Asset Tracking)
                </div>
              ) : (
                <div className="flex items-center gap-2">
                  <input
                    type="number"
                    min={1}
                    max={Math.max(1, originNeedsRepairStock > 0 ? originNeedsRepairStock : totalRepairableStock)}
                    step={1}
                    value={quantity}
                    onChange={(e) => setQuantity(Math.max(1, Math.round(Number(e.target.value) || 1)))}
                    className="w-28 px-3 py-2 text-xs font-mono font-bold text-slate-900 bg-white border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500 tabular-nums"
                  />
                  <span className="text-xs font-semibold text-slate-600">
                    {selectedItem?.unit || 'Unit(s)'}
                    {originNeedsRepairStock > 0 && (
                      <span className="text-amber-700 font-bold ml-1">
                        (Pending Repair: {originNeedsRepairStock})
                      </span>
                    )}
                  </span>
                </div>
              )}
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1.5">
              Fault Description / Service Reason <span className="text-rose-500">*</span>
            </label>
            <textarea
              required
              rows={2}
              value={faultDescription}
              onChange={(e) => setFaultDescription(e.target.value)}
              placeholder="e.g., Splicer electrode worn out, battery not charging, hydraulic oil leak, motor overheating, or routine service required..."
              className="w-full px-3 py-2 text-xs text-slate-800 placeholder:text-slate-400 border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
            {initialFaultDescription &&
              !/^(work completed, remaining balance returned to site branch\.?|returned by field team\s*[—-]\s*need to be repaired\.?|pending repair dispatch at site\.?|returned for repair \/ maintenance inspection\.?)$/i.test(
                initialFaultDescription.trim()
              ) && (
                <p className="text-[11px] text-slate-500 mt-1">
                  Return remark: <span className="font-semibold text-slate-700">{initialFaultDescription.trim()}</span>
                </p>
              )}
          </div>

          {/* Workflow Routing: Strict Sub-Site Approval Gate vs Direct HQ / Region Release */}
          {isOriginSubSite ? (
            <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-300 space-y-1.5">
              <div className="flex items-center gap-2 text-xs font-extrabold text-amber-900">
                <Lock className="w-4 h-4 text-amber-700 shrink-0" />
                <span>Sub-Site Approval Gate Active — Release Locked Until Regional Approval</span>
              </div>
              <p className="text-[11px] text-amber-800 leading-relaxed">
                This request will be created with status{' '}
                <span className="font-bold">Pending Regional Approval</span>. Your Parent Region (
                <span className="font-bold">{selectedOrigin?.parentRegionName || 'Regional Office'}</span>) must
                review and instruct whether to send the asset to{' '}
                <span className="font-bold">Head Office (H/O)</span> or <span className="font-bold">Region</span>.
                Active stock will remain unchanged until official dispatch is unlocked and confirmed.
              </p>
            </div>
          ) : (
            <div className="p-3.5 rounded-xl bg-indigo-50/70 border border-indigo-200 space-y-3">
              <div className="flex items-center gap-2 text-xs font-extrabold text-indigo-900">
                <Truck className="w-4 h-4 text-indigo-600 shrink-0" />
                <span>HQ / Regional Direct Dispatch — Immediate Release &amp; Active Stock Segregation</span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => setDirectDestination('Head Office')}
                  className={`flex items-center gap-2.5 p-2.5 rounded-xl border text-left transition-all cursor-pointer ${
                    directDestination === 'Head Office'
                      ? 'bg-white border-indigo-500 ring-2 ring-indigo-500/20 text-indigo-950'
                      : 'bg-white/70 border-slate-200 text-slate-700 hover:bg-white'
                  }`}
                >
                  <Building2 className="w-4 h-4 text-indigo-600 shrink-0" />
                  <div>
                    <div className="text-xs font-bold">Head Office (H/O)</div>
                    <div className="text-[10px] text-slate-500">Central HQ Workshop / Maintenance</div>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => setDirectDestination('External Service Center')}
                  className={`flex items-center gap-2.5 p-2.5 rounded-xl border text-left transition-all cursor-pointer ${
                    directDestination === 'External Service Center'
                      ? 'bg-white border-indigo-500 ring-2 ring-indigo-500/20 text-indigo-950'
                      : 'bg-white/70 border-slate-200 text-slate-700 hover:bg-white'
                  }`}
                >
                  <Wrench className="w-4 h-4 text-amber-600 shrink-0" />
                  <div>
                    <div className="text-xs font-bold">External Service Center</div>
                    <div className="text-[10px] text-slate-500">Authorized dealer / repair vendor</div>
                  </div>
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">
                    Service Center / Workshop Name
                  </label>
                  <input
                    type="text"
                    value={serviceCenterName}
                    onChange={(e) => setServiceCenterName(e.target.value)}
                    placeholder={
                      directDestination === 'Head Office'
                        ? 'e.g., Central HQ Workshop'
                        : 'e.g., Caterpillar Authorized Service'
                    }
                    className="w-full px-3 py-1.5 text-xs bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">
                    Sent / Dispatch Date
                  </label>
                  <div className="relative">
                    <Calendar className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-2" />
                    <input
                      type="date"
                      value={sentDate}
                      onChange={(e) => setSentDate(e.target.value)}
                      className="w-full pl-8 pr-2.5 py-1.5 text-xs bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500"
                    />
                  </div>
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-700 mb-1">
                  Dispatch Note (Optional)
                </label>
                <input
                  type="text"
                  value={dispatchNotes}
                  onChange={(e) => setDispatchNotes(e.target.value)}
                  placeholder="Vehicle/courier reference or handover remark..."
                  className="w-full px-3 py-1.5 text-xs bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>
            </div>
          )}

          {/* Footer */}
          <div className="flex items-center justify-end gap-2.5 pt-2 border-t border-slate-100">
            <button
              type="button"
              disabled={isSubmitting}
              onClick={onClose}
              className="px-4 py-2 text-xs font-bold text-slate-600 bg-slate-100 hover:bg-slate-200 rounded-xl transition-colors cursor-pointer disabled:opacity-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={
                isSubmitting ||
                totalRepairableStock < 1 ||
                Boolean(teamHeldMatchedUnit) ||
                Boolean(activeDuplicateAsset) ||
                (isSelectedItemSerialized && !isEnteredSerialValidAtOrigin)
              }
              className={`inline-flex items-center gap-2 px-5 py-2 text-xs font-bold text-white rounded-xl shadow-md transition-all cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed ${
                isOriginSubSite
                  ? 'bg-amber-600 hover:bg-amber-700'
                  : 'bg-indigo-600 hover:bg-indigo-700'
              }`}
            >
              {isSubmitting ? (
                <span>Processing...</span>
              ) : isOriginSubSite ? (
                <>
                  <ShieldAlert className="w-4 h-4" />
                  Submit for Regional Approval
                </>
              ) : (
                <>
                  <CheckCircle2 className="w-4 h-4" />
                  Release to Service / Repair (-{isSelectedItemSerialized ? 1 : Math.max(1, quantity)}{' '}
                  {originNeedsRepairStock > 0 ? 'Pending Repair' : 'Stock'})
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
