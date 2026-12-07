import {
  extractCalendarDateParts,
  getActiveWorkspaceLocale,
  getActiveWorkspaceTimezone,
  getCountryTodayIsoDate,
  getTimezoneForCountry,
  isDateOnlyOrMidnightUtcIso,
} from './countryTimezoneUtils';

function sanitizeCsvFormulaCell(raw: string): string {
  if (!raw) return '';
  const trimmed = raw.trimStart();
  if (!trimmed) return raw;
  const firstChar = trimmed[0];
  if (firstChar === '=' || firstChar === '+' || firstChar === '@' || firstChar === '\t' || firstChar === '\r') {
    return `'${raw}`;
  }
  // Allow negative numbers / negative formatted currency (e.g. "-150.00", "-$45.00", "-Rs. 1,200.00")
  if (firstChar === '-' && !/^-\s*(?:[0-9]|[$€£₹]|Rs\.|[A-Z]{1,3}\$|[A-Z]{3}\s)/i.test(trimmed)) {
    return `'${raw}`;
  }
  return raw;
}

export function exportToCsv(filename: string, rows: Record<string, unknown>[]) {
  if (!rows || !rows.length) {
    console.warn('No data available to export.');
    return;
  }

  const locale = getActiveWorkspaceLocale();
  const separator = ',';
  const keys = Object.keys(rows[0]);

  const csvContent =
    '\uFEFF' +
    keys.map((k) => `"${sanitizeCsvFormulaCell(k).replace(/"/g, '""')}"`).join(separator) +
    '\n' +
    rows
      .map((row) => {
        return keys
          .map((k) => {
            const rawCell = row[k];
            let cellStr = '';
            if (rawCell !== null && rawCell !== undefined) {
              cellStr =
                rawCell instanceof Date
                  ? rawCell.toLocaleString(locale, { timeZone: getActiveWorkspaceTimezone() })
                  : String(rawCell);
            }
            cellStr = sanitizeCsvFormulaCell(cellStr).replace(/"/g, '""');
            return `"${cellStr}"`;
          })
          .join(separator);
      })
      .join('\n');

  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.setAttribute('href', url);
  link.setAttribute('download', `${filename.replace(/\.csv$/, '')}_${getCountryTodayIsoDate()}.csv`);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function formatCalendarDateOnly(isoString: string, locale?: string): string | null {
  if (!isDateOnlyOrMidnightUtcIso(isoString)) return null;
  const parts = extractCalendarDateParts(isoString);
  if (!parts) return null;
  const utcDate = new Date(Date.UTC(parts.year, parts.month - 1, parts.day));
  return utcDate.toLocaleDateString(locale || getActiveWorkspaceLocale(), {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    timeZone: 'UTC',
  });
}

export function formatDateTime(isoString?: string, countryOrTz?: string, locale?: string): string {
  if (!isoString) return '—';
  const effectiveLocale = locale || getActiveWorkspaceLocale();
  try {
    const calendarOnly = formatCalendarDateOnly(isoString, effectiveLocale);
    if (calendarOnly) return calendarOnly;

    const d = new Date(isoString);
    if (isNaN(d.getTime())) return isoString;
    const tz = countryOrTz ? getTimezoneForCountry(countryOrTz) : getActiveWorkspaceTimezone();
    return d.toLocaleString(effectiveLocale, {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      hour12: true,
      timeZone: tz,
    });
  } catch {
    return isoString;
  }
}

export function formatDateTimeParts(
  isoString?: string,
  countryOrTz?: string,
  locale?: string
): { date: string; time: string } {
  if (!isoString) return { date: '—', time: '' };
  const effectiveLocale = locale || getActiveWorkspaceLocale();
  try {
    const calendarOnly = formatCalendarDateOnly(isoString, effectiveLocale);
    if (calendarOnly) return { date: calendarOnly, time: '' };

    const d = new Date(isoString);
    if (isNaN(d.getTime())) return { date: isoString, time: '' };
    const tz = countryOrTz ? getTimezoneForCountry(countryOrTz) : getActiveWorkspaceTimezone();
    const date = d.toLocaleDateString(effectiveLocale, {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      timeZone: tz,
    });
    const time = d.toLocaleTimeString(effectiveLocale, {
      hour: '2-digit',
      minute: '2-digit',
      hour12: true,
      timeZone: tz,
    });
    return { date, time };
  } catch {
    return { date: isoString, time: '' };
  }
}

export function formatDate(isoString?: string, countryOrTz?: string, locale?: string): string {
  if (!isoString) return '—';
  const effectiveLocale = locale || getActiveWorkspaceLocale();
  try {
    const calendarOnly = formatCalendarDateOnly(isoString, effectiveLocale);
    if (calendarOnly) return calendarOnly;

    const d = new Date(isoString);
    if (isNaN(d.getTime())) return isoString;
    const tz = countryOrTz ? getTimezoneForCountry(countryOrTz) : getActiveWorkspaceTimezone();
    return d.toLocaleDateString(effectiveLocale, {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      timeZone: tz,
    });
  } catch {
    return isoString;
  }
}

export function formatNumber(num: number, locale?: string): string {
  const effectiveLocale = locale || getActiveWorkspaceLocale();
  try {
    return new Intl.NumberFormat(effectiveLocale).format(num);
  } catch {
    return new Intl.NumberFormat('en-US').format(num);
  }
}

export function formatCurrency(
  amount: number,
  currencySymbol = '$',
  locale?: string
): string {
  const safeNum = Number.isFinite(amount) ? amount : 0;
  const effectiveLocale = locale || getActiveWorkspaceLocale();
  const sym = (currencySymbol || '$').trim();
  const sign = safeNum < 0 ? '-' : '';
  const absVal = Math.abs(safeNum);
  let formatted: string;
  try {
    formatted = new Intl.NumberFormat(effectiveLocale, {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(absVal);
  } catch {
    formatted = new Intl.NumberFormat('en-US', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(absVal);
  }
  const needsSpace = sym.length > 1 && !sym.endsWith('$');
  return `${sign}${sym}${needsSpace ? ' ' : ''}${formatted}`;
}
