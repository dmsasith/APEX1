import { ServiceRepairRecord } from '../types';

/**
 * Formats a human-readable "Currently in" physical location string for an active
 * (unreturned) Service / Repair record so branch and HQ stock views always show
 * exactly where a site-owned asset currently is.
 */
export function formatServiceRepairCurrentLocation(rec: ServiceRepairRecord): string {
  if (rec.status === 'Pending Regional Approval') {
    return `${rec.originLocationName} (Awaiting ${rec.parentRegionName || 'Regional'} Approval)`;
  }
  if (rec.status === 'Approved - Ready to Release') {
    return `${rec.originLocationName} (Ready → ${rec.approvedDestination || 'Service'})`;
  }

  const center = (rec.serviceCenterName || '').trim();
  const dest = rec.approvedDestination;

  if (rec.status === 'Repair Done & Ready to Release Back') {
    const returnDest = rec.designatedReturnLocationName || rec.originLocationName;
    const base =
      center ||
      (dest === 'Head Office'
        ? 'Head Office'
        : dest === 'Region'
        ? `${rec.parentRegionName || 'Regional'} Office`
        : 'Workshop');
    return `Repair Done at ${base} → Ready for ${returnDest}`;
  }

  if (dest === 'Head Office') {
    if (!center) return 'Head Office (H/O)';
    if (/head\s*office|\bh\/?o\b|\bhq\b/i.test(center)) {
      return center;
    }
    return `Head Office · ${center}`;
  }

  if (dest === 'Region') {
    const regionLabel = rec.parentRegionName
      ? `${rec.parentRegionName} Regional Office`
      : 'Regional Office';
    if (!center) return regionLabel;
    if (
      rec.parentRegionName &&
      center.toLowerCase().includes(rec.parentRegionName.trim().toLowerCase())
    ) {
      return center;
    }
    return `${regionLabel} · ${center}`;
  }

  // External Service Center or custom destination
  if (center) {
    return center;
  }
  return dest || 'External Service Center';
}

export interface GroupedRepairLocationSummary {
  location: string;
  count: number;
  assetIds: string[];
}

/**
 * Groups active out-for-repair ("Sent to Service / Repair" or "Repair Done & Ready to Release Back")
 * records by their current physical location for compact rendering in item summary rows.
 */
export function summarizeActiveRepairsLocations(
  records: ServiceRepairRecord[]
): GroupedRepairLocationSummary[] {
  const map = new Map<string, GroupedRepairLocationSummary>();
  records
    .filter(
      (r) =>
        r.status === 'Sent to Service / Repair' ||
        r.status === 'Repair Done & Ready to Release Back'
    )
    .forEach((rec) => {
      const loc = formatServiceRepairCurrentLocation(rec);
      const qty = Math.max(1, Number(rec.quantity || 1));
      const existing = map.get(loc);
      if (existing) {
        existing.count += qty;
        if (rec.assetId?.trim()) existing.assetIds.push(rec.assetId.trim());
      } else {
        map.set(loc, {
          location: loc,
          count: qty,
          assetIds: rec.assetId?.trim() ? [rec.assetId.trim()] : [],
        });
      }
    });
  return Array.from(map.values());
}
