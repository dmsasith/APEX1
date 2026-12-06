/**
 * Shared financial rounding & discrete-unit quantity validation helpers.
 * - `roundCurrency`: eliminates IEEE-754 floating-point drift (e.g., 0.1 + 0.2 -> 0.30).
 * - `DISCRETE_UNITS` & `assertValidUnitQuantity`: enforces whole integers on countable units
 *   while allowing decimals on continuous measurement units (m, kg, L, ft, etc.).
 */

export const roundCurrency = (value: number): number => {
  const num = Number(value);
  if (!Number.isFinite(num)) return 0;
  return Math.round((num + Number.EPSILON) * 100) / 100;
};

export const DISCRETE_UNITS = new Set<string>([
  'pcs',
  'pc',
  'piece',
  'pieces',
  'nos',
  'no',
  'unit',
  'units',
  'set',
  'sets',
  'box',
  'boxes',
  'pair',
  'pairs',
  'ea',
  'each',
]);

export const isDiscreteUnit = (unit?: string | null): boolean => {
  if (!unit) return false;
  return DISCRETE_UNITS.has(String(unit).trim().toLowerCase());
};

export const getUnitStep = (unit?: string | null, isSerialized?: boolean): '1' | 'any' => {
  return isSerialized || isDiscreteUnit(unit) ? '1' : 'any';
};

export const getUnitMin = (unit?: string | null, isSerialized?: boolean): '1' | '0.01' => {
  return isSerialized || isDiscreteUnit(unit) ? '1' : '0.01';
};

export const assertValidUnitQuantity = (
  qty: number,
  item?: { itemName?: string; itemCode?: string; unit?: string } | null,
  options?: { allowZero?: boolean; contextLabel?: string }
): void => {
  const num = Number(qty);
  const label = item?.itemName
    ? item.itemCode
      ? `[${item.itemCode}] ${item.itemName}`
      : item.itemName
    : item?.itemCode || 'Item';
  const prefix = options?.contextLabel ? `${options.contextLabel}: ` : '';

  if (!Number.isFinite(num) || (options?.allowZero ? num < 0 : num <= 0)) {
    throw new Error(
      `${prefix}Quantity for "${label}" must be ${options?.allowZero ? 'zero or greater' : 'greater than zero'}.`
    );
  }

  if (item?.unit && isDiscreteUnit(item.unit) && !Number.isInteger(num)) {
    throw new Error(
      `${prefix}Quantity for "${label}" (${num} ${item.unit}) must be a whole integer because "${item.unit}" is a discrete unit.`
    );
  }
};
