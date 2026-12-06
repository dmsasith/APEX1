import { Item } from '../types';

/**
 * Keywords commonly used in construction, telecom, electrical and heavy engineering
 * for machinery, plant, tools, and heavy equipment.
 */
const MACHINERY_KEYWORDS = [
  'machinery',
  'machine',
  'equipment',
  'heavy',
  'vehicle',
  'truck',
  'lorry',
  'excavator',
  'backhoe',
  'loader',
  'roller',
  'compactor',
  'mixer',
  'concrete mixer',
  'generator',
  'genset',
  'welder',
  'welding',
  'compressor',
  'pump',
  'submersible',
  'drilling',
  'drill',
  'saw',
  'cutter',
  'vibrator',
  'crane',
  'boom truck',
  'forklift',
  'scaffold',
  'ladder',
  'total station',
  'theodolite',
  'plant',
  'tool',
  'power tool',
  'winch',
  'hoist',
  'breaker',
  'jackhammer',
  'fusion machine',
  'splicer',
  'otdr',
  'blower',
];

/**
 * Checks if an item is classified as Machinery, Equipment, or Tool
 * versus consumable raw Materials.
 */
export function isMachineryItem(item: {
  itemType?: 'Material' | 'Machinery';
  category?: string;
  itemName?: string;
  description?: string;
}): boolean {
  if (item.itemType === 'Machinery') return true;
  if (item.itemType === 'Material') return false;

  const combined = `${item.category || ''} ${item.itemName || ''} ${item.description || ''}`.toLowerCase();
  return MACHINERY_KEYWORDS.some((kw) => combined.includes(kw));
}

export function getItemClassification(item: {
  itemType?: 'Material' | 'Machinery';
  category?: string;
  itemName?: string;
  description?: string;
}): 'Material' | 'Machinery' {
  return isMachineryItem(item) ? 'Machinery' : 'Material';
}

/**
 * Categories & keywords that enforce 1-by-1 serialized asset registration & stock receiving
 * (Machinery, Tools, Vehicles, Heavy Equipment). Standard consumables (cables, hooks, etc.)
 * stay in normal bulk quantity mode.
 */
const SERIALIZED_CATEGORY_KEYWORDS = [
  'machinery',
  'machine',
  'tool',
  'tools',
  'power tool',
  'vehicle',
  'vehicles',
  'equipment',
  'excavator',
  'compactor',
  'generator',
  'genset',
  'welding plant',
  'welder',
  'heavy machinery',
  'crane',
  'lorry',
  'truck',
  'forklift',
  'backhoe',
  'roller',
];

/**
 * Checks if an item belongs to a serialized asset category (Machinery, Tools, or Vehicles)
 * requiring 1-by-1 Serial Number / Asset ID entry instead of bulk quantities.
 */
export function isSerializedAssetItem(item?: {
  itemType?: 'Material' | 'Machinery';
  category?: string;
  itemName?: string;
  description?: string;
  isSerialized?: boolean;
} | null): boolean {
  if (!item) return false;
  if (item.isSerialized === true) return true;
  if (item.itemType === 'Machinery') return true;
  const catLower = (item.category || '').trim().toLowerCase();
  if (!catLower) return false;
  return SERIALIZED_CATEGORY_KEYWORDS.some((kw) => catLower.includes(kw));
}

export const INDUSTRY_ITEM_CATEGORIES = [
  'Electrical & Power',
  'Telecom, FTTH & Fiber',
  'Solar PV & Net-Metering',
  'Water Supply & Pipeline',
  'Pantry Cupboards & Joinery',
  'Ceiling Installation (Gypsum, PVC & T-Grid)',
  'Landscaping, Hardscaping & Irrigation',
  'Aluminum Fabrication & Glazing',
  'HVAC, AC & Refrigeration',
  'CCTV, Security & Fire Alarm',
  'Civil, Road & Municipal',
] as const;

export const GENERAL_MATERIAL_CATEGORIES = [
  'Structural Steel',
  'Civil & Concrete',
  'Safety & PPE',
  'Hardware & Fasteners',
  'Telecom & Signal',
  'Equipment & Tools',
] as const;

export const STANDARD_MATERIAL_CATEGORIES = [
  ...INDUSTRY_ITEM_CATEGORIES,
  ...GENERAL_MATERIAL_CATEGORIES,
] as const;

export type StandardMaterialCategory = (typeof STANDARD_MATERIAL_CATEGORIES)[number];

/**
 * Standard categories for serialized Machinery, Tools & Vehicles
 */
export const STANDARD_MACHINERY_CATEGORIES = [
  'Machinery',
  'Tools',
  'Vehicles',
  'Excavator',
  'Compactor',
  'Generator',
  'Welding Plant',
  'Power Tools',
  'Heavy Machinery',
] as const;

export type StandardMachineryCategory = (typeof STANDARD_MACHINERY_CATEGORIES)[number];

export const STANDARD_MACHINERY_UNITS = [
  'Nos',
  'Pcs',
  'Units',
  'Sets',
  'Machines',
  'Hours',
] as const;

export const STANDARD_MATERIAL_UNITS = [
  'Pcs',
  'm',
  'm3',
  'kg',
  'boxes',
  'sets',
  'bags',
  'coils',
  'drums',
  'rolls',
] as const;
