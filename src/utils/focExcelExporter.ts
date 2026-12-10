import type {
  FocReconciliationDataset,
  FocReconciliationFilterState,
} from './focReconciliationUtils';
import { getStageDisplayLabel } from './focReconciliationUtils';
import type { SystemConfig } from '../types';

function triggerBrowserDownload(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}

function safeFileSlug(raw: string): string {
  return (raw || 'ApexStox')
    .trim()
    .replace(/[^a-zA-Z0-9_-]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 48) || 'ApexStox';
}

const THIN_BORDER = {
  top: { style: 'thin' as const, color: { argb: 'FFCBD5E1' } },
  left: { style: 'thin' as const, color: { argb: 'FFCBD5E1' } },
  bottom: { style: 'thin' as const, color: { argb: 'FFCBD5E1' } },
  right: { style: 'thin' as const, color: { argb: 'FFCBD5E1' } },
};

const HEADER_BORDER = {
  top: { style: 'medium' as const, color: { argb: 'FF0F172A' } },
  left: { style: 'thin' as const, color: { argb: 'FF334155' } },
  bottom: { style: 'medium' as const, color: { argb: 'FF0F172A' } },
  right: { style: 'thin' as const, color: { argb: 'FF334155' } },
};

function autoFitColumns(ws: any, minWidth = 12, maxWidth = 46) {
  ws.columns.forEach((col: any) => {
    let maxLen = minWidth;
    if (col && typeof col.eachCell === 'function') {
      col.eachCell({ includeEmpty: false }, (cell: any) => {
        const val = cell.value;
        let text = '';
        if (val === null || val === undefined) {
          text = '';
        } else if (typeof val === 'object' && 'result' in val && val.result !== undefined) {
          text = String(val.result);
        } else if (typeof val === 'object' && 'richText' in val) {
          text = (val.richText || []).map((r: any) => r.text || '').join('');
        } else {
          text = String(val);
        }
        const longestLine = text.split('\n').reduce((m, s) => Math.max(m, s.length), 0);
        if (longestLine + 3 > maxLen) {
          maxLen = longestLine + 3;
        }
      });
    }
    col.width = Math.min(maxWidth, Math.max(minWidth, maxLen));
  });
}

function mergeConsecutiveColumnA(ws: any, startRow: number, endRow: number) {
  if (endRow <= startRow) return;
  let runStart = startRow;
  let runValue = String(ws.getCell(startRow, 1).value ?? '').trim();

  for (let r = startRow + 1; r <= endRow + 1; r++) {
    const val = r <= endRow ? String(ws.getCell(r, 1).value ?? '').trim() : '__END_SENTINEL__';
    if (val !== runValue) {
      if (runValue && r - 1 > runStart) {
        ws.mergeCells(runStart, 1, r - 1, 1);
        const topCell = ws.getCell(runStart, 1);
        topCell.alignment = { vertical: 'middle', horizontal: 'left', wrapText: true };
      }
      runStart = r;
      runValue = val;
    }
  }
}

/**
 * Exports Standard Multi-Country / Multi-Industry Client FOC Balance as CSV.
 */
export function exportStandardFocBalanceCsv(params: {
  dataset: FocReconciliationDataset;
  config: SystemConfig;
  reportDate: string;
}) {
  const { dataset, config, reportDate } = params;
  const headers = [
    'Client',
    'Project / Reference',
    'Project Name',
    'Stage',
    'Project Manager',
    'Store / Branch',
    'Client / SLT Item Code',
    'Contractor Item Code',
    'Item Description',
    'Drum / Serial / Batch No.',
    'UOM',
    'FOC Received',
    'Issued / Consumed',
    'Excess / Returned',
    'Physical FOC Balance',
    'Client Statement Qty',
    'Variance / Deviation',
    'Remarks',
  ];

  const escapeCsv = (val: unknown) => {
    const s = val === null || val === undefined ? '' : String(val);
    if (/[",\n\r]/.test(s)) return `"${s.replace(/"/g, '""')}"`;
    return s;
  };

  const lines = [
    headers.map(escapeCsv).join(','),
    ...dataset.standardRows.map((r) =>
      [
        r.clientName,
        r.sltReference,
        r.projectName,
        getStageDisplayLabel(r.stage),
        r.projectManager,
        r.storeName,
        r.clientItemCode,
        r.contractorItemCode,
        r.itemDescription,
        r.drumOrSerial,
        r.uom,
        r.focReceivedQty,
        r.issuedConsumedQty,
        r.excessReturnedQty,
        r.physicalBalanceQty,
        r.clientStatementQty ?? '',
        r.variance ?? '',
        [r.excessOriginBadge, r.excessResolutionBadge, r.remarks]
          .filter((v, idx, arr) => Boolean(v) && arr.indexOf(v) === idx)
          .join(' | '),
      ]
        .map(escapeCsv)
        .join(',')
    ),
  ];

  const blob = new Blob([`\uFEFF${lines.join('\r\n')}`], { type: 'text/csv;charset=utf-8;' });
  triggerBrowserDownload(
    blob,
    `${safeFileSlug(config.companyName)}_Client_FOC_Balance_${reportDate}.csv`
  );
}

/**
 * Exports Standard Multi-Country / Multi-Industry Client FOC Balance as styled .xlsx via exceljs.
 */
export async function exportStandardFocBalanceExcel(params: {
  dataset: FocReconciliationDataset;
  config: SystemConfig;
  reportDate: string;
  filters: FocReconciliationFilterState;
  isSriLanka: boolean;
}) {
  const { dataset, config, reportDate, filters, isSriLanka } = params;
  const ExcelJS = await import('exceljs');
  const wb = new ExcelJS.Workbook();
  wb.creator = config.companyName || 'ApexStox';
  wb.created = new Date();

  const ws = wb.addWorksheet('Client FOC Balance', {
    views: [{ state: 'frozen', ySplit: 5 }],
  });

  ws.mergeCells('A1:R1');
  ws.getCell('A1').value = `${config.companyName || 'Organization'} — Client FOC Material Balance & Reconciliation`;
  ws.getCell('A1').font = { name: 'Calibri', size: 14, bold: true, color: { argb: 'FFFFFFFF' } };
  ws.getCell('A1').fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF0F172A' } };
  ws.getCell('A1').alignment = { vertical: 'middle', horizontal: 'left' };
  ws.getRow(1).height = 28;

  ws.getCell('A2').value = 'Report Date:';
  ws.getCell('A2').font = { bold: true, size: 10 };
  ws.getCell('B2').value = reportDate;
  ws.getCell('D2').value = 'Scope:';
  ws.getCell('D2').font = { bold: true, size: 10 };
  ws.getCell('E2').value =
    filters.scopeMode === 'store'
      ? 'Area / Store-wise'
      : filters.scopeMode === 'project'
      ? 'Project-wise'
      : 'All (Global / Island-wide)';
  ws.getCell('H2').value = 'Stage Filter:';
  ws.getCell('H2').font = { bold: true, size: 10 };
  ws.getCell('I2').value = filters.stageFilter;

  const headers = [
    'Client',
    'Project / Reference',
    'Project Name',
    'Reconciliation Stage',
    isSriLanka ? 'SLT Project Manager' : 'Client Project Manager',
    'Store / Branch',
    isSriLanka ? 'SLT Stores Item Code' : 'Client ERP Code',
    'Contractor Item Code',
    'Item Description',
    'Drum / Serial / Batch No.',
    'UOM',
    'FOC Received',
    'Issued / Consumed',
    'Excess / Returned',
    'Physical FOC Balance',
    'Client Statement Qty',
    'Variance / Deviation',
    'Remarks',
  ];

  const headerRow = ws.getRow(5);
  headerRow.values = headers;
  headerRow.height = 26;
  headerRow.eachCell((cell) => {
    cell.font = { name: 'Calibri', size: 10, bold: true, color: { argb: 'FFFFFFFF' } };
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF1E293B' } };
    cell.alignment = { vertical: 'middle', horizontal: 'center', wrapText: true };
    cell.border = HEADER_BORDER;
  });

  dataset.standardRows.forEach((r, idx) => {
    const rowNum = 6 + idx;
    const row = ws.getRow(rowNum);
    row.values = [
      r.clientName,
      r.sltReference,
      r.projectName,
      getStageDisplayLabel(r.stage),
      r.projectManager,
      r.storeName,
      r.clientItemCode,
      r.contractorItemCode,
      r.itemDescription,
      r.drumOrSerial,
      r.uom,
      r.focReceivedQty,
      r.issuedConsumedQty,
      r.excessReturnedQty,
      r.physicalBalanceQty,
      r.clientStatementQty ?? '',
      r.clientStatementQty !== null
        ? {
            formula: `P${rowNum}-(O${rowNum}+M${rowNum})`,
            result: r.variance ?? 0,
          }
        : '',
      [r.excessOriginBadge, r.excessResolutionBadge, r.remarks]
        .filter((v, idx, arr) => Boolean(v) && arr.indexOf(v) === idx)
        .join(' | '),
    ];
    row.height = 20;
    row.eachCell({ includeEmpty: true }, (cell, colNumber) => {
      cell.font = { name: 'Calibri', size: 10, color: { argb: 'FF0F172A' } };
      cell.border = THIN_BORDER;
      if (colNumber >= 12 && colNumber <= 17) {
        cell.alignment = { vertical: 'middle', horizontal: 'right' };
        cell.numFmt = '#,##0.###';
      } else {
        cell.alignment = { vertical: 'middle', horizontal: 'left', wrapText: true };
      }
      if (idx % 2 === 1) {
        cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFF8FAFC' } };
      }
    });
  });

  const lastDataRow = 5 + dataset.standardRows.length;
  const totalRowNum = lastDataRow + 1;
  const totalRow = ws.getRow(totalRowNum);
  totalRow.getCell(1).value = 'TOTAL';
  if (dataset.standardRows.length > 0) {
    totalRow.getCell(12).value = {
      formula: `SUM(L6:L${lastDataRow})`,
      result: dataset.standardTotals.focReceived,
    };
    totalRow.getCell(13).value = {
      formula: `SUM(M6:M${lastDataRow})`,
      result: dataset.standardTotals.issuedConsumed,
    };
    totalRow.getCell(14).value = {
      formula: `SUM(N6:N${lastDataRow})`,
      result: dataset.standardTotals.excessReturned,
    };
    totalRow.getCell(15).value = {
      formula: `SUM(O6:O${lastDataRow})`,
      result: dataset.standardTotals.physicalBalance,
    };
    totalRow.getCell(16).value = {
      formula: `SUM(P6:P${lastDataRow})`,
      result: dataset.standardTotals.clientStatementTotal,
    };
    totalRow.getCell(17).value = {
      formula: `SUM(Q6:Q${lastDataRow})`,
      result: dataset.standardTotals.netVariance,
    };
  }
  totalRow.height = 22;
  for (let c = 1; c <= 18; c++) {
    const cell = totalRow.getCell(c);
    cell.font = { name: 'Calibri', size: 10, bold: true, color: { argb: 'FF0F172A' } };
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFE2E8F0' } };
    cell.border = HEADER_BORDER;
    if (c >= 12 && c <= 17) {
      cell.alignment = { vertical: 'middle', horizontal: 'right' };
      cell.numFmt = '#,##0.###';
    }
  }

  autoFitColumns(ws, 12, 42);

  const buffer = await wb.xlsx.writeBuffer();
  const blob = new Blob([buffer], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
  triggerBrowserDownload(
    blob,
    `${safeFileSlug(config.companyName)}_Client_FOC_Balance_${reportDate}.xlsx`
  );
}

/**
 * Official 5-Sheet Sri Lanka Telecom (SLT) Annex 1 Excel Workbook Generator via exceljs.
 * Preserves exact sheet names, header coordinates, column orders, vertical merges on Sheets 3 & 4,
 * coded SUMIF + uncoded OFFLINE SUMIFS live formulas on Sheet 5, and empty-sheet guards.
 */
export async function exportSltAnnex1Workbook(params: {
  dataset: FocReconciliationDataset;
  config: SystemConfig;
  reportDate: string;
}) {
  const { dataset, config, reportDate } = params;
  const ExcelJS = await import('exceljs');
  const wb = new ExcelJS.Workbook();
  wb.creator = config.companyName || 'ApexStox';
  wb.created = new Date();
  wb.calcProperties.fullCalcOnLoad = true;

  const contractorName = (config.companyName || '').trim();
  const coordinatorName = (config.mainCoordinatorName || '').trim();
  const coordinatorContact = (config.mainCoordinatorContact || config.phone || '').trim();
  const coordinatorEmail = (config.mainCoordinatorEmail || config.email || '').trim();

  // =========================================================================
  // SHEET 1: Store Location Details
  // =========================================================================
  const ws1 = wb.addWorksheet('Store Location Details', {
    views: [{ state: 'frozen', ySplit: 6 }],
  });

  const s1MetaRows: Array<[string, string]> = [
    ['Contractor Name', contractorName],
    ['Main Cordinator Name', coordinatorName],
    ['Main Cordinator Contact', coordinatorContact],
    ['Main Cordinator Email', coordinatorEmail],
  ];

  s1MetaRows.forEach(([label, val], idx) => {
    const r = idx + 1;
    ws1.getCell(`A${r}`).value = label;
    ws1.getCell(`A${r}`).font = { name: 'Calibri', size: 11, bold: true, color: { argb: 'FF0F172A' } };
    ws1.getCell(`A${r}`).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFF1F5F9' } };
    ws1.getCell(`A${r}`).border = THIN_BORDER;

    ws1.mergeCells(`C${r}:E${r}`);
    ws1.getCell(`C${r}`).value = val;
    ws1.getCell(`C${r}`).font = { name: 'Calibri', size: 11, bold: idx === 0, color: { argb: 'FF0F172A' } };
    ws1.getCell(`C${r}`).border = THIN_BORDER;
    ws1.getRow(r).height = 22;
  });

  const s1Headers = [
    'Store Location Name',
    'Store Address',
    'GPS',
    'Stores Contact Person',
    'Contact Detail',
  ];
  const s1HeaderRow = ws1.getRow(6);
  s1HeaderRow.values = s1Headers;
  s1HeaderRow.height = 26;
  s1HeaderRow.eachCell((cell) => {
    cell.font = { name: 'Calibri', size: 10, bold: true, color: { argb: 'FFFFFFFF' } };
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF0F2942' } };
    cell.alignment = { vertical: 'middle', horizontal: 'center', wrapText: true };
    cell.border = HEADER_BORDER;
  });

  dataset.sltStoreRows.forEach((store, idx) => {
    const row = ws1.getRow(7 + idx);
    row.values = [
      store.storeLocationName,
      store.storeAddress,
      store.gps,
      store.storesContactPerson,
      store.contactDetail,
    ];
    row.height = 22;
    row.eachCell({ includeEmpty: true }, (cell) => {
      cell.font = { name: 'Calibri', size: 10, color: { argb: 'FF0F172A' } };
      cell.alignment = { vertical: 'middle', horizontal: 'left', wrapText: true };
      cell.border = THIN_BORDER;
      if (idx % 2 === 1) {
        cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFF8FAFC' } };
      }
    });
  });

  autoFitColumns(ws1, 18, 48);

  // Helper for D2:L2 / D3:L3 header blocks on Sheets 2, 3, 4
  const applyStandardSltSheetHeader = (ws: any, title: string, lastHeaderColLetter: string) => {
    ws.mergeCells(`A1:${lastHeaderColLetter}1`);
    ws.getCell('A1').value = title;
    ws.getCell('A1').font = { name: 'Calibri', size: 13, bold: true, color: { argb: 'FFFFFFFF' } };
    ws.getCell('A1').fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF0F2942' } };
    ws.getCell('A1').alignment = { vertical: 'middle', horizontal: 'left' };
    ws.getRow(1).height = 26;

    ws.getCell('C2').value = 'Contractor Name';
    ws.getCell('C2').font = { name: 'Calibri', size: 10, bold: true, color: { argb: 'FF0F172A' } };
    ws.getCell('C2').fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFF1F5F9' } };
    ws.getCell('C2').border = THIN_BORDER;
    ws.mergeCells('D2:L2');
    ws.getCell('D2').value = contractorName;
    ws.getCell('D2').font = { name: 'Calibri', size: 10, bold: true, color: { argb: 'FF0F172A' } };
    ws.getCell('D2').border = THIN_BORDER;
    ws.getRow(2).height = 20;

    ws.getCell('C3').value = 'Date';
    ws.getCell('C3').font = { name: 'Calibri', size: 10, bold: true, color: { argb: 'FF0F172A' } };
    ws.getCell('C3').fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFF1F5F9' } };
    ws.getCell('C3').border = THIN_BORDER;
    ws.mergeCells('D3:L3');
    ws.getCell('D3').value = reportDate;
    ws.getCell('D3').font = { name: 'Calibri', size: 10, color: { argb: 'FF0F172A' } };
    ws.getCell('D3').border = THIN_BORDER;
    ws.getRow(3).height = 20;
  };

  // =========================================================================
  // SHEET 2: Physical Stock details
  // =========================================================================
  const ws2 = wb.addWorksheet('Physical Stock details', {
    views: [{ state: 'frozen', ySplit: 4 }],
  });
  applyStandardSltSheetHeader(ws2, 'Physical Stock Details (Unissued FOC Stock & Excess Balances)', 'J');

  const s2Headers = [
    'Store Location Name',
    'SLT Stores Item Code',
    'Contractor Identification Code',
    'Item Description',
    'Drum Number / Serial Number',
    'Quantity',
    'UOM',
    'Issued Job Reference',
    'SLT Project Manager',
    'Remarks',
  ];
  const s2HeaderRow = ws2.getRow(4);
  s2HeaderRow.values = s2Headers;
  s2HeaderRow.height = 28;
  s2HeaderRow.eachCell((cell) => {
    cell.font = { name: 'Calibri', size: 10, bold: true, color: { argb: 'FFFFFFFF' } };
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF1E293B' } };
    cell.alignment = { vertical: 'middle', horizontal: 'center', wrapText: true };
    cell.border = HEADER_BORDER;
  });

  dataset.sltPhysicalRows.forEach((r, idx) => {
    const row = ws2.getRow(5 + idx);
    row.values = [
      r.storeLocationName,
      r.sltItemCode, // Strictly blank '' when unmapped
      r.contractorItemCode,
      r.itemDescription,
      r.drumOrSerial,
      r.quantity,
      r.uom,
      r.issuedJobReference,
      r.sltProjectManager,
      r.remarks,
    ];
    row.height = 21;
    row.eachCell({ includeEmpty: true }, (cell, colNumber) => {
      cell.font = { name: 'Calibri', size: 10, color: { argb: 'FF0F172A' } };
      cell.border = THIN_BORDER;
      if (colNumber === 6) {
        cell.alignment = { vertical: 'middle', horizontal: 'right' };
        cell.numFmt = '#,##0.###';
      } else if (colNumber === 7) {
        cell.alignment = { vertical: 'middle', horizontal: 'center' };
      } else {
        cell.alignment = { vertical: 'middle', horizontal: 'left', wrapText: true };
      }
      if (idx % 2 === 1) {
        cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFF8FAFC' } };
      }
    });
  });

  autoFitColumns(ws2, 14, 44);

  // =========================================================================
  // SHEET 3: WIP-PAT pending
  // =========================================================================
  const ws3 = wb.addWorksheet('WIP-PAT pending', {
    views: [{ state: 'frozen', ySplit: 4 }],
  });
  applyStandardSltSheetHeader(ws3, 'WIP - PAT Pending (Issued / Installed Client FOC Materials)', 'I');

  const s3Headers = [
    'SLT Reference',
    'Item Code',
    'Contractor Identification Code',
    'Item Description',
    'Drum Number / Serial Number',
    'Quantity',
    'UOM',
    'SLT Project Manager',
    'Remarks',
  ];
  const s3HeaderRow = ws3.getRow(4);
  s3HeaderRow.values = s3Headers;
  s3HeaderRow.height = 28;
  s3HeaderRow.eachCell((cell) => {
    cell.font = { name: 'Calibri', size: 10, bold: true, color: { argb: 'FFFFFFFF' } };
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF1E293B' } };
    cell.alignment = { vertical: 'middle', horizontal: 'center', wrapText: true };
    cell.border = HEADER_BORDER;
  });

  dataset.sltWipPatRows.forEach((r, idx) => {
    const row = ws3.getRow(5 + idx);
    row.values = [
      r.sltReference,
      r.sltItemCode,
      r.contractorItemCode,
      r.itemDescription,
      r.drumOrSerial,
      r.quantity,
      r.uom,
      r.sltProjectManager,
      r.remarks,
    ];
    row.height = 21;
    row.eachCell({ includeEmpty: true }, (cell, colNumber) => {
      cell.font = { name: 'Calibri', size: 10, color: { argb: 'FF0F172A' } };
      cell.border = THIN_BORDER;
      if (colNumber === 6) {
        cell.alignment = { vertical: 'middle', horizontal: 'right' };
        cell.numFmt = '#,##0.###';
      } else if (colNumber === 7) {
        cell.alignment = { vertical: 'middle', horizontal: 'center' };
      } else {
        cell.alignment = { vertical: 'middle', horizontal: 'left', wrapText: true };
      }
      if (idx % 2 === 1) {
        cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFF8FAFC' } };
      }
    });
  });

  if (dataset.sltWipPatRows.length > 1) {
    mergeConsecutiveColumnA(ws3, 5, 4 + dataset.sltWipPatRows.length);
  }
  autoFitColumns(ws3, 14, 44);

  // =========================================================================
  // SHEET 4: PAT Completed Inv sub Pending (Exact column order: Remarks before SLT Project Manager)
  // =========================================================================
  const ws4 = wb.addWorksheet('PAT Completed Inv sub Pending', {
    views: [{ state: 'frozen', ySplit: 4 }],
  });
  applyStandardSltSheetHeader(
    ws4,
    'PAT Completed (Invoice HQ Submission Pending) — Excludes Invoiced / Closed Projects',
    'I'
  );

  const s4Headers = [
    'SLT Reference',
    'Item Code',
    'Contractor Identification Code',
    'Item Description',
    'Drum Number / Serial Number',
    'Quantity',
    'UOM',
    'Remarks',
    'SLT Project Manager',
  ];
  const s4HeaderRow = ws4.getRow(4);
  s4HeaderRow.values = s4Headers;
  s4HeaderRow.height = 28;
  s4HeaderRow.eachCell((cell) => {
    cell.font = { name: 'Calibri', size: 10, bold: true, color: { argb: 'FFFFFFFF' } };
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF1E293B' } };
    cell.alignment = { vertical: 'middle', horizontal: 'center', wrapText: true };
    cell.border = HEADER_BORDER;
  });

  dataset.sltPatCompletedRows.forEach((r, idx) => {
    const row = ws4.getRow(5 + idx);
    row.values = [
      r.sltReference,
      r.sltItemCode,
      r.contractorItemCode,
      r.itemDescription,
      r.drumOrSerial,
      r.quantity,
      r.uom,
      r.remarks,
      r.sltProjectManager,
    ];
    row.height = 21;
    row.eachCell({ includeEmpty: true }, (cell, colNumber) => {
      cell.font = { name: 'Calibri', size: 10, color: { argb: 'FF0F172A' } };
      cell.border = THIN_BORDER;
      if (colNumber === 6) {
        cell.alignment = { vertical: 'middle', horizontal: 'right' };
        cell.numFmt = '#,##0.###';
      } else if (colNumber === 7) {
        cell.alignment = { vertical: 'middle', horizontal: 'center' };
      } else {
        cell.alignment = { vertical: 'middle', horizontal: 'left', wrapText: true };
      }
      if (idx % 2 === 1) {
        cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFF8FAFC' } };
      }
    });
  });

  if (dataset.sltPatCompletedRows.length > 1) {
    mergeConsecutiveColumnA(ws4, 5, 4 + dataset.sltPatCompletedRows.length);
  }
  autoFitColumns(ws4, 14, 44);

  // =========================================================================
  // SHEET 5: Summary (Header block in C2:K2 & C3:K3 + Live SUMIF/SUMIFS Formulas)
  // =========================================================================
  const ws5 = wb.addWorksheet('Summary', {
    views: [{ state: 'frozen', ySplit: 4 }],
  });

  ws5.mergeCells('A1:J1');
  ws5.getCell('A1').value = 'Sri Lanka Telecom (SLT) — Annex 1 Client FOC Reconciliation Summary';
  ws5.getCell('A1').font = { name: 'Calibri', size: 13, bold: true, color: { argb: 'FFFFFFFF' } };
  ws5.getCell('A1').fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF0F2942' } };
  ws5.getCell('A1').alignment = { vertical: 'middle', horizontal: 'left' };
  ws5.getRow(1).height = 26;

  ws5.getCell('B2').value = 'Contractor Name';
  ws5.getCell('B2').font = { name: 'Calibri', size: 10, bold: true, color: { argb: 'FF0F172A' } };
  ws5.getCell('B2').fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFF1F5F9' } };
  ws5.getCell('B2').border = THIN_BORDER;
  ws5.mergeCells('C2:K2');
  ws5.getCell('C2').value = contractorName;
  ws5.getCell('C2').font = { name: 'Calibri', size: 10, bold: true, color: { argb: 'FF0F172A' } };
  ws5.getCell('C2').border = THIN_BORDER;
  ws5.getRow(2).height = 20;

  ws5.getCell('B3').value = 'Date';
  ws5.getCell('B3').font = { name: 'Calibri', size: 10, bold: true, color: { argb: 'FF0F172A' } };
  ws5.getCell('B3').fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFF1F5F9' } };
  ws5.getCell('B3').border = THIN_BORDER;
  ws5.mergeCells('C3:K3');
  ws5.getCell('C3').value = reportDate;
  ws5.getCell('C3').font = { name: 'Calibri', size: 10, color: { argb: 'FF0F172A' } };
  ws5.getCell('C3').border = THIN_BORDER;
  ws5.getRow(3).height = 20;

  const s5Headers = [
    'SLT Stores Item Code',
    'Item Description',
    'Quantity (SLT system Qty) [a]',
    'UOM',
    'Physical Stock Qty (x)',
    'WIP-PAT pending Qty (x)',
    'PAT completed Inv sub pending Qty (y)',
    'Total Contractor Inventory Qty [b=(x+y+z)]',
    'Deviation [a-b]',
    'Remarks',
  ];
  const s5HeaderRow = ws5.getRow(4);
  s5HeaderRow.values = s5Headers;
  s5HeaderRow.height = 34;
  s5HeaderRow.eachCell((cell) => {
    cell.font = { name: 'Calibri', size: 10, bold: true, color: { argb: 'FFFFFFFF' } };
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF0F2942' } };
    cell.alignment = { vertical: 'middle', horizontal: 'center', wrapText: true };
    cell.border = HEADER_BORDER;
  });

  const s2Count = dataset.sltPhysicalRows.length;
  const s3Count = dataset.sltWipPatRows.length;
  const s4Count = dataset.sltPatCompletedRows.length;
  const s2End = 4 + s2Count;
  const s3End = 4 + s3Count;
  const s4End = 4 + s4Count;

  dataset.sltSummaryRows.forEach((r, idx) => {
    const rowNum = 5 + idx;
    const row = ws5.getRow(rowNum);

    const buildSheetFormula = (
      sheetName: string,
      rowCount: number,
      endRow: number,
      cachedResult: number
    ) => {
      if (rowCount === 0) {
        return { formula: '0', result: 0 };
      }
      if (!r.isOffline && r.sltItemCode) {
        return {
          formula: `SUMIF('${sheetName}'!$B$5:$B$${endRow},A${rowNum},'${sheetName}'!$F$5:$F$${endRow})`,
          result: cachedResult,
        };
      }
      // Uncoded OFFLINE item: match blank Item Code ("") AND Item Description (Col D -> B{rowNum})
      return {
        formula: `SUMIFS('${sheetName}'!$F$5:$F$${endRow},'${sheetName}'!$B$5:$B$${endRow},"",'${sheetName}'!$D$5:$D$${endRow},B${rowNum})`,
        result: cachedResult,
      };
    };

    row.values = [
      r.sltItemCode, // Blank '' for OFFLINE rows
      r.itemDescription,
      r.sltSystemQty,
      r.uom,
      buildSheetFormula('Physical Stock details', s2Count, s2End, r.physicalStockQty),
      buildSheetFormula('WIP-PAT pending', s3Count, s3End, r.wipPatPendingQty),
      buildSheetFormula(
        'PAT Completed Inv sub Pending',
        s4Count,
        s4End,
        r.patCompletedInvPendingQty
      ),
      {
        formula: `SUM(E${rowNum}:G${rowNum})`,
        result: r.totalContractorInventoryQty,
      },
      {
        formula: `C${rowNum}-H${rowNum}`,
        result: r.deviation,
      },
      r.remarks || (r.isOffline ? 'OFFLINE' : ''),
    ];

    row.height = 22;
    row.eachCell({ includeEmpty: true }, (cell, colNumber) => {
      cell.font = {
        name: 'Calibri',
        size: 10,
        bold: colNumber === 8 || colNumber === 9,
        color: {
          argb:
            colNumber === 9 && r.deviation < 0
              ? 'FFDC2626'
              : colNumber === 9 && r.deviation > 0
              ? 'FFB45309'
              : 'FF0F172A',
        },
      };
      cell.border = THIN_BORDER;
      if (colNumber === 3 || (colNumber >= 5 && colNumber <= 9)) {
        cell.alignment = { vertical: 'middle', horizontal: 'right' };
        cell.numFmt = '#,##0.###';
      } else if (colNumber === 4) {
        cell.alignment = { vertical: 'middle', horizontal: 'center' };
      } else {
        cell.alignment = { vertical: 'middle', horizontal: 'left', wrapText: true };
      }
      if (r.isOffline) {
        cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFFFFBEB' } };
      } else if (idx % 2 === 1) {
        cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFF8FAFC' } };
      }
    });
  });

  // Bottom Totals Row on Sheet 5
  const s5Count = dataset.sltSummaryRows.length;
  const s5LastDataRow = 4 + s5Count;
  const s5TotalRowNum = s5LastDataRow + 1;
  const s5TotalRow = ws5.getRow(s5TotalRowNum);
  s5TotalRow.getCell(1).value = 'TOTAL';
  s5TotalRow.getCell(2).value = `${s5Count} Item(s)`;

  const sumCol = (col: string, cached: number) =>
    s5Count > 0 ? { formula: `SUM(${col}5:${col}${s5LastDataRow})`, result: cached } : 0;

  s5TotalRow.getCell(3).value = sumCol('C', dataset.sltSummaryTotals.sltSystemQty);
  s5TotalRow.getCell(5).value = sumCol('E', dataset.sltSummaryTotals.physicalStockQty);
  s5TotalRow.getCell(6).value = sumCol('F', dataset.sltSummaryTotals.wipPatPendingQty);
  s5TotalRow.getCell(7).value = sumCol('G', dataset.sltSummaryTotals.patCompletedInvPendingQty);
  s5TotalRow.getCell(8).value = sumCol('H', dataset.sltSummaryTotals.totalContractorInventoryQty);
  s5TotalRow.getCell(9).value = sumCol('I', dataset.sltSummaryTotals.deviation);

  s5TotalRow.height = 24;
  for (let c = 1; c <= 10; c++) {
    const cell = s5TotalRow.getCell(c);
    cell.font = { name: 'Calibri', size: 10, bold: true, color: { argb: 'FF0F172A' } };
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFE2E8F0' } };
    cell.border = HEADER_BORDER;
    if (c === 3 || (c >= 5 && c <= 9)) {
      cell.alignment = { vertical: 'middle', horizontal: 'right' };
      cell.numFmt = '#,##0.###';
    }
  }

  autoFitColumns(ws5, 14, 42);

  const buffer = await wb.xlsx.writeBuffer();
  const blob = new Blob([buffer], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
  triggerBrowserDownload(
    blob,
    `${safeFileSlug(contractorName)}_SLT_Annex1_Reconciliation_${reportDate}.xlsx`
  );
}
