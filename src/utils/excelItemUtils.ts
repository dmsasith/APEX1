import * as XLSX from 'xlsx';
import JSZip from 'jszip';
import { Item, ExcelItemRow } from '../types';
import { formatCurrency } from './exportUtils';
import {
  defaultIsSerializedForCategory,
  isMachineryItem,
  STANDARD_MATERIAL_CATEGORIES,
  STANDARD_MACHINERY_CATEGORIES,
  STANDARD_MATERIAL_UNITS,
  STANDARD_MACHINERY_UNITS,
} from './itemTypeUtils';

/**
 * Standard pre-filled sample rows covering BOTH normal Materials/Consumables
 * and serialized Machinery/Tools/Vehicles for Master Registration bulk import.
 */
export const SAMPLE_TEMPLATE_ROWS: ExcelItemRow[] = [
  {
    itemNo: 1,
    itemCode: 'ITM-0001',
    barcode: 'APX-100001',
    itemName: 'FTTH Drop Wire Fiber Optic Cable 2-Core (SM)',
    itemType: 'Material',
    isSerialized: false,
    category: 'Telecom, FTTH & Fiber',
    unit: 'm',
    unitPrice: 120.0,
    lowStockThreshold: 500,
    description: 'Outdoor self-supporting 2-core single-mode drop cable for FTTH installations',
  },
  {
    itemNo: 2,
    itemCode: 'ITM-0002',
    barcode: 'APX-100002',
    itemName: 'Heavy Duty PVC Conduit Pipe 25mm (3m Length)',
    itemType: 'Material',
    isSerialized: false,
    category: 'Electrical & Power',
    unit: 'Pcs',
    unitPrice: 850.0,
    lowStockThreshold: 50,
    description: 'High-impact UV-resistant 25mm PVC electrical & telecom conduit pipe',
  },
  {
    itemNo: 3,
    itemCode: 'ITM-0003',
    barcode: 'APX-100003',
    itemName: 'Precast Concrete Hand Hole Enclosure Type HH-1',
    itemType: 'Material',
    isSerialized: false,
    category: 'Civil, Road & Municipal',
    unit: 'Pcs',
    unitPrice: 14500.0,
    lowStockThreshold: 10,
    description: 'Reinforced concrete hand hole assembly unit type HH-1 with heavy cover',
  },
  {
    itemNo: 4,
    itemCode: 'ITM-0004',
    barcode: 'APX-100004',
    itemName: 'Galvanized Drop Wire Clamp / S-Hook Assembly',
    itemType: 'Material',
    isSerialized: false,
    category: 'Hardware & Fasteners',
    unit: 'Pcs',
    unitPrice: 260.0,
    lowStockThreshold: 100,
    description: 'Hot-dip galvanized tension clamp and S-hook hardware for aerial drops',
  },
  {
    itemNo: 5,
    itemCode: 'MCH-0001',
    barcode: 'APX-200001',
    itemName: 'Optical Fiber Fusion Splicer (Core Alignment)',
    itemType: 'Machinery',
    isSerialized: true,
    category: 'Machinery',
    unit: 'Nos',
    unitPrice: 450000.0,
    lowStockThreshold: 2,
    description: 'Precision core-alignment fiber optic fusion splicer tracked per Serial Number',
  },
  {
    itemNo: 6,
    itemCode: 'MCH-0002',
    barcode: 'APX-200002',
    itemName: 'Silent Diesel Generator 15kVA 3-Phase',
    itemType: 'Machinery',
    isSerialized: true,
    category: 'Generator',
    unit: 'Nos',
    unitPrice: 1250000.0,
    lowStockThreshold: 1,
    description: 'Site backup 15kVA silent diesel generator with serial & maintenance tracking',
  },
  {
    itemNo: 7,
    itemCode: 'MCH-0003',
    barcode: 'APX-200003',
    itemName: 'Heavy Duty Rotary Hammer Drill 1500W (SDS-Max)',
    itemType: 'Machinery',
    isSerialized: true,
    category: 'Power Tools',
    unit: 'Nos',
    unitPrice: 48000.0,
    lowStockThreshold: 3,
    description: 'Concrete drilling and chiseling rotary hammer drill tracked individually',
  },
  {
    itemNo: 8,
    itemCode: 'MCH-0004',
    barcode: 'APX-200004',
    itemName: 'Plate Compactor 5.5HP Petrol Vibratory',
    itemType: 'Machinery',
    isSerialized: true,
    category: 'Compactor',
    unit: 'Nos',
    unitPrice: 185000.0,
    lowStockThreshold: 2,
    description: 'Civil trench reinstatement vibratory plate compactor tracked per Asset ID',
  },
];

const escapeCsvCell = (val: unknown): string => {
  const s = String(val ?? '');
  if (s.includes(',') || s.includes('"') || s.includes('\n') || s.includes('\r')) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
};

/**
 * Downloads a plain UTF-8 CSV sample template (fallback for plain text tools).
 */
export const downloadSampleItemsCsvTemplate = () => {
  const headers = [
    'Item Code',
    'Item Type',
    'Item Name',
    'Category',
    'Unit',
    'Serialized Tracking',
    'Unit Price',
    'Low Stock Threshold',
    'Barcode',
    'Description',
  ];

  const rows = SAMPLE_TEMPLATE_ROWS.map((row) => [
    row.itemCode,
    row.itemType || 'Material',
    row.itemName,
    row.category || 'Electrical & Power',
    row.unit || 'Pcs',
    row.isSerialized ? 'Yes' : 'No',
    row.unitPrice ?? 0,
    row.lowStockThreshold ?? 10,
    row.barcode || '',
    row.description || '',
  ]);

  const csvLines = [
    headers.map(escapeCsvCell).join(','),
    ...rows.map((r) => r.map(escapeCsvCell).join(',')),
  ];

  const blob = new Blob(['\uFEFF' + csvLines.join('\r\n')], {
    type: 'text/csv;charset=utf-8;',
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = 'Master_Items_Machinery_Sample.csv';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
};

export interface SampleTemplateDropdownOptions {
  extraMaterialCategories?: string[];
  extraMachineryCategories?: string[];
  extraUnits?: string[];
}

const dedupePreserveCase = (values: string[]): string[] => {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const raw of values) {
    const clean = String(raw || '').trim();
    if (!clean) continue;
    const key = clean.toLowerCase();
    if (!seen.has(key)) {
      seen.add(key);
      out.push(clean);
    }
  }
  return out;
};

/**
 * Injects strict ECMA-376 Excel-compliant <dataValidations> (referencing workbook
 * Defined Names so Microsoft Excel opens with ZERO recovery warnings) and a proper
 * Freeze Top Row pane into sheet1.xml of an .xlsx workbook buffer.
 */
const injectExcelDropdownValidations = async (
  xlsxArrayBuffer: ArrayBuffer
): Promise<Blob> => {
  const zip = await JSZip.loadAsync(xlsxArrayBuffer);
  const sheet1File = zip.file('xl/worksheets/sheet1.xml');

  if (sheet1File) {
    let xml = await sheet1File.async('string');

    // Freeze Row 1 using Excel's exact pane + selection XML structure
    if (xml.includes('<sheetView workbookViewId="0"/>')) {
      xml = xml.replace(
        '<sheetView workbookViewId="0"/>',
        '<sheetView tabSelected="1" workbookViewId="0">' +
          '<pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/>' +
          '<selection pane="bottomLeft" activeCell="A2" sqref="A2"/>' +
          '</sheetView>'
      );
    }

    // Standard OOXML <dataValidations> referencing workbook <definedNames>
    // (Required by Microsoft Excel 2007-365 for cross-sheet dropdown lists without recovery prompts)
    const dataValidationsXml =
      `<dataValidations count="4">` +
      `<dataValidation type="list" allowBlank="1" showInputMessage="1" showErrorMessage="1" ` +
      `errorTitle="Invalid Item Type" error="Please select Material or Machinery from the dropdown list." ` +
      `promptTitle="Item Type" prompt="Select Material or Machinery from the dropdown list." sqref="B2:B1000">` +
      `<formula1>List_ItemType</formula1>` +
      `</dataValidation>` +
      `<dataValidation type="list" errorStyle="warning" allowBlank="1" showInputMessage="1" showErrorMessage="1" ` +
      `errorTitle="Check Category Name" error="Choose a system Category from the dropdown list to prevent spelling mismatches." ` +
      `promptTitle="System Category" prompt="Select an official Material or Machinery Category from the dropdown list." sqref="D2:D1000">` +
      `<formula1>List_Category</formula1>` +
      `</dataValidation>` +
      `<dataValidation type="list" errorStyle="warning" allowBlank="1" showInputMessage="1" showErrorMessage="1" ` +
      `errorTitle="Check Unit" error="Select a standard Unit from the dropdown list to keep stock units consistent." ` +
      `promptTitle="Unit of Measure" prompt="Select a standard system Unit from the dropdown list (Pcs, m, Nos, kg, etc.)." sqref="E2:E1000">` +
      `<formula1>List_Unit</formula1>` +
      `</dataValidation>` +
      `<dataValidation type="list" allowBlank="1" showInputMessage="1" showErrorMessage="1" ` +
      `errorTitle="Invalid Option" error="Please select Yes or No from the dropdown list." ` +
      `promptTitle="Serialized Tracking" prompt="Select Yes for Machinery, Tools or Vehicles tracked by Serial No, or No for bulk Materials." sqref="F2:F1000">` +
      `<formula1>List_Serialized</formula1>` +
      `</dataValidation>` +
      `</dataValidations>`;

    // Strict ECMA-376 CT_Worksheet child element order:
    // <dataValidations> comes after <sheetData>/<mergeCells> and before <hyperlinks>/<pageMargins>/<ignoredErrors>/</worksheet>
    const insertAnchorRegex =
      /(<(?:hyperlinks|printOptions|pageMargins|pageSetup|headerFooter|rowBreaks|colBreaks|customProperties|cellWatches|ignoredErrors|smartTags|drawing|legacyDrawing|extLst)\b|<\/worksheet>)/;

    if (insertAnchorRegex.test(xml)) {
      xml = xml.replace(insertAnchorRegex, `${dataValidationsXml}$1`);
    } else {
      xml = xml.replace('</worksheet>', `${dataValidationsXml}</worksheet>`);
    }

    zip.file('xl/worksheets/sheet1.xml', xml);
  }

  return await zip.generateAsync({
    type: 'blob',
    compression: 'DEFLATE',
    compressionOptions: { level: 6 },
    mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
};

/**
 * Downloads a formatted .xlsx Excel template with live in-cell dropdown menus
 * for Item Type, Category, Unit, and Serialized Tracking populated directly
 * from the active system's official lists (compatible with Excel, Google Sheets & LibreOffice).
 */
export const downloadSampleExcelTemplate = async (
  options?: SampleTemplateDropdownOptions
): Promise<void> => {
  const itemTypes = ['Material', 'Machinery'];
  const serializedOptions = ['No', 'Yes'];

  const allCategories = dedupePreserveCase([
    ...STANDARD_MATERIAL_CATEGORIES,
    ...(options?.extraMaterialCategories || []),
    ...STANDARD_MACHINERY_CATEGORIES,
    ...(options?.extraMachineryCategories || []),
  ]);

  const allUnits = dedupePreserveCase([
    ...STANDARD_MATERIAL_UNITS,
    'pairs',
    ...STANDARD_MACHINERY_UNITS,
    ...(options?.extraUnits || []),
  ]);

  const mainRows = SAMPLE_TEMPLATE_ROWS.map((row) => ({
    'Item Code': row.itemCode,
    'Item Type': row.itemType || 'Material',
    'Item Name': row.itemName,
    'Category': row.category || 'Electrical & Power',
    'Unit': row.unit || 'Pcs',
    'Serialized Tracking': row.isSerialized ? 'Yes' : 'No',
    'Unit Price': row.unitPrice ?? 0,
    'Low Stock Threshold': row.lowStockThreshold ?? 10,
    'Barcode': row.barcode || '',
    'Description': row.description || '',
  }));

  const mainSheet = XLSX.utils.json_to_sheet(mainRows);
  mainSheet['!cols'] = [
    { wch: 15 }, // A: Item Code
    { wch: 14 }, // B: Item Type (Dropdown)
    { wch: 44 }, // C: Item Name
    { wch: 36 }, // D: Category (Dropdown)
    { wch: 12 }, // E: Unit (Dropdown)
    { wch: 20 }, // F: Serialized Tracking (Dropdown)
    { wch: 14 }, // G: Unit Price
    { wch: 20 }, // H: Low Stock Threshold
    { wch: 18 }, // I: Barcode
    { wch: 52 }, // J: Description
  ];

  // Build Sheet 2 (Dropdown_Lists) with the system's exact dropdown values
  const maxListLen = Math.max(
    itemTypes.length,
    allCategories.length,
    allUnits.length,
    serializedOptions.length
  );

  const listAoA: string[][] = [
    ['Item Type', 'Category', 'Unit', 'Serialized Tracking'],
  ];
  for (let i = 0; i < maxListLen; i++) {
    listAoA.push([
      itemTypes[i] ?? '',
      allCategories[i] ?? '',
      allUnits[i] ?? '',
      serializedOptions[i] ?? '',
    ]);
  }

  const listsSheet = XLSX.utils.aoa_to_sheet(listAoA);
  listsSheet['!cols'] = [
    { wch: 16 },
    { wch: 42 },
    { wch: 16 },
    { wch: 20 },
  ];

  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, mainSheet, 'Items & Machinery');
  XLSX.utils.book_append_sheet(workbook, listsSheet, 'Dropdown_Lists');

  // Register official workbook Defined Names pointing to Dropdown_Lists ranges
  workbook.Workbook = {
    Names: [
      { Name: 'List_ItemType', Ref: `Dropdown_Lists!$A$2:$A$${1 + itemTypes.length}` },
      { Name: 'List_Category', Ref: `Dropdown_Lists!$B$2:$B$${1 + allCategories.length}` },
      { Name: 'List_Unit', Ref: `Dropdown_Lists!$C$2:$C$${1 + allUnits.length}` },
      { Name: 'List_Serialized', Ref: `Dropdown_Lists!$D$2:$D$${1 + serializedOptions.length}` },
    ],
  };

  const rawArrayBuffer = XLSX.write(workbook, {
    bookType: 'xlsx',
    type: 'array',
  }) as ArrayBuffer;

  const validatedBlob = await injectExcelDropdownValidations(rawArrayBuffer);

  const url = URL.createObjectURL(validatedBlob);
  const link = document.createElement('a');
  link.href = url;
  link.download = 'Master_Items_Machinery_Template.xlsx';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
};

/**
 * Exports current system items list to Excel (.xlsx)
 */
export const exportItemsToExcel = (
  items: Item[],
  filename = 'Master_Items_Catalog.xlsx',
  currencySymbol = '$'
) => {
  const data = items.map((item, index) => ({
    'Item No': index + 1,
    'Unit Designation (Code)': item.itemCode,
    'Client / SLT Item Code': item.clientItemCode || '',
    'Item Type': isMachineryItem(item) ? 'Machinery' : 'Material',
    'Barcode / EAN': item.barcode || item.itemCode,
    'Item Name / Assembly Unit': item.itemName,
    'Category': item.category,
    'Unit': item.unit,
    'Serialized Tracking': item.isSerialized ? 'Yes' : 'No',
    'Unit Price': formatCurrency(Number(item.unitPrice || 0), currencySymbol),
    'Low Stock Threshold': item.lowStockThreshold,
    'Description': item.description || '',
    'Status': item.isDeleted ? 'In Recycle Bin' : 'Active',
    'Created At': item.createdAt ? new Date(item.createdAt).toLocaleDateString() : '',
  }));

  const worksheet = XLSX.utils.json_to_sheet(data);
  worksheet['!cols'] = [
    { wch: 10 },
    { wch: 24 },
    { wch: 24 },
    { wch: 14 },
    { wch: 22 },
    { wch: 45 },
    { wch: 30 },
    { wch: 12 },
    { wch: 18 },
    { wch: 14 },
    { wch: 20 },
    { wch: 40 },
    { wch: 16 },
    { wch: 16 },
  ];

  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, 'Active Items');
  XLSX.writeFile(workbook, filename);
};

/**
 * Intelligent normalization of sheet row headers
 */
const normalizeKey = (key: string): string => {
  return key
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '')
    .trim();
};

const parseBooleanFlag = (raw: string): boolean | undefined => {
  const v = raw.trim().toLowerCase();
  if (!v) return undefined;
  if (['yes', 'y', 'true', '1', 'serialized', 'serial', 'on'].includes(v)) return true;
  if (['no', 'n', 'false', '0', 'bulk', 'off'].includes(v)) return false;
  return undefined;
};

const parseItemTypeValue = (raw: string): 'Material' | 'Machinery' | undefined => {
  const v = raw.trim().toLowerCase();
  if (!v) return undefined;
  if (
    v.includes('machin') ||
    v.includes('equip') ||
    v.includes('tool') ||
    v.includes('vehicle') ||
    v.includes('plant') ||
    v === 'asset' ||
    v === 'mch'
  ) {
    return 'Machinery';
  }
  if (
    v.includes('material') ||
    v.includes('consumable') ||
    v.includes('stock') ||
    v === 'item' ||
    v === 'itm'
  ) {
    return 'Material';
  }
  return undefined;
};

/**
 * Parses an uploaded .csv, .xlsx, or .xls file into validated ExcelItemRow array
 * supporting BOTH Materials and Machinery/Tools/Vehicles.
 */
export const parseExcelItemsFile = async (
  file: File
): Promise<{
  rows: ExcelItemRow[];
  errors: string[];
  warnings: string[];
  totalRawRows: number;
}> => {
  return new Promise((resolve) => {
    const isCsv = /\.csv$/i.test(file.name) || file.type === 'text/csv';
    const reader = new FileReader();

    reader.onload = (e) => {
      try {
        let workbook: XLSX.WorkBook;
        if (isCsv) {
          const text = String(e.target?.result ?? '').replace(/^\uFEFF/, '');
          workbook = XLSX.read(text, { type: 'string', raw: false });
        } else {
          const data = new Uint8Array(e.target?.result as ArrayBuffer);
          workbook = XLSX.read(data, { type: 'array' });
        }

        if (!workbook.SheetNames || workbook.SheetNames.length === 0) {
          resolve({
            rows: [],
            errors: ['The uploaded file contains no readable sheets or rows.'],
            warnings: [],
            totalRawRows: 0,
          });
          return;
        }

        const firstSheetName = workbook.SheetNames[0];
        const worksheet = workbook.Sheets[firstSheetName];

        const rawJson: Array<Record<string, unknown>> = XLSX.utils.sheet_to_json(worksheet, {
          defval: '',
          raw: false,
        });

        if (!rawJson || rawJson.length === 0) {
          resolve({
            rows: [],
            errors: ['The selected file is empty. Please add items/machinery or download the Sample CSV template.'],
            warnings: [],
            totalRawRows: 0,
          });
          return;
        }

        const parsedRows: ExcelItemRow[] = [];
        const errors: string[] = [];
        const warnings: string[] = [];
        const seenCodes = new Set<string>();

        rawJson.forEach((row, index) => {
          const rowNumber = index + 2; // +2 for 1-based index and header row

          let itemCode = '';
          let clientItemCode = '';
          let barcode = '';
          let itemName = '';
          let unit = '';
          let category = '';
          let description = '';
          let unitPrice = 0;
          let lowStockThreshold = 10;
          let itemNo: number | string = index + 1;
          let explicitItemType: 'Material' | 'Machinery' | undefined;
          let explicitIsSerialized: boolean | undefined;

          for (const [rawKey, rawVal] of Object.entries(row)) {
            const normKey = normalizeKey(rawKey);
            const valStr = String(rawVal ?? '').trim();

            // Match Client ERP / SLT Stores Item Code (optional, never falls back to itemCode)
            if (
              normKey.includes('sltstoresitemcode') ||
              normKey.includes('sltitemcode') ||
              normKey.includes('clientitemcode') ||
              normKey.includes('clienterpcode') ||
              normKey.includes('clientsltitemcode') ||
              normKey === 'sltcode'
            ) {
              clientItemCode = valStr;
            }
            // Match Barcode / EAN / UPC
            else if (
              normKey.includes('barcode') ||
              normKey === 'ean' ||
              normKey === 'ean13' ||
              normKey === 'upc' ||
              normKey === 'skubarcode'
            ) {
              barcode = valStr;
            }
            // Match Item Type / Classification (Material vs Machinery)
            else if (
              normKey === 'itemtype' ||
              normKey === 'type' ||
              normKey === 'classification' ||
              normKey === 'itemclassification' ||
              normKey === 'assettype'
            ) {
              explicitItemType = parseItemTypeValue(valStr);
            }
            // Match Serialized Tracking flag
            else if (
              normKey.includes('serial') ||
              normKey === 'trackserial' ||
              normKey === 'isserialized'
            ) {
              explicitIsSerialized = parseBooleanFlag(valStr);
            }
            // Match Unit Designation / Item Code
            else if (
              normKey.includes('unitdesignat') ||
              normKey.includes('designat') ||
              normKey.includes('itemcode') ||
              normKey === 'code' ||
              normKey.includes('partno') ||
              normKey.includes('productcode') ||
              normKey === 'sku'
            ) {
              itemCode = valStr;
            }
            // Match Description of Assembly Unit / Item Name
            else if (
              normKey.includes('descriptionofassembly') ||
              normKey.includes('assemblyunit') ||
              normKey.includes('itemname') ||
              normKey === 'name' ||
              normKey.includes('materialdescription') ||
              normKey.includes('machineryname') ||
              normKey.includes('equipmentname')
            ) {
              itemName = valStr;
            }
            // Match Unit of Measure
            else if (
              normKey === 'unit' ||
              normKey.includes('unitofmeasure') ||
              normKey === 'uom' ||
              normKey === 'units'
            ) {
              unit = valStr;
            }
            // Match Category
            else if (
              normKey.includes('category') ||
              normKey.includes('group')
            ) {
              category = valStr;
            }
            // Match Unit Price / Rate / Cost
            else if (
              normKey.includes('price') ||
              normKey.includes('unitprice') ||
              normKey.includes('rate') ||
              normKey.includes('cost')
            ) {
              const parsedNum = parseFloat(valStr.replace(/[^0-9.-]/g, ''));
              if (!isNaN(parsedNum)) unitPrice = Math.max(0, parsedNum);
            }
            // Match Low Stock Threshold
            else if (
              normKey.includes('threshold') ||
              normKey.includes('lowstock') ||
              normKey.includes('minstock') ||
              normKey.includes('minlevel') ||
              normKey.includes('minimum')
            ) {
              const parsedNum = parseInt(valStr.replace(/[^0-9]/g, ''), 10);
              if (!isNaN(parsedNum)) lowStockThreshold = Math.max(0, parsedNum);
            }
            // Match Description / Notes
            else if (
              normKey.includes('description') ||
              normKey.includes('detail') ||
              normKey.includes('notes') ||
              normKey.includes('spec')
            ) {
              description = valStr;
            }
            // Match Item No / SNo
            else if (
              normKey.includes('itemno') ||
              normKey.includes('itemn') ||
              normKey === 'no' ||
              normKey === 'sno'
            ) {
              itemNo = valStr || index + 1;
            }
          }

          if (!itemCode && (row['Item Code'] || row['Code'] || row['Unit Designation'])) {
            itemCode = String(row['Item Code'] || row['Code'] || row['Unit Designation']).trim();
          }
          if (!itemName && (row['Item Name'] || row['Description'] || row['Description of Assembly Unit'])) {
            itemName = String(row['Item Name'] || row['Description'] || row['Description of Assembly Unit']).trim();
          }

          if (!itemCode && !itemName) {
            return;
          }

          if (!itemCode) {
            errors.push(`Row ${rowNumber}: Missing "Item Code".`);
            return;
          }

          if (!itemName) {
            errors.push(`Row ${rowNumber}: Missing "Item Name" for code "${itemCode}".`);
            return;
          }

          const upperCode = itemCode.toUpperCase();

          if (seenCodes.has(upperCode)) {
            warnings.push(`Row ${rowNumber}: Duplicate item code "${upperCode}" detected in file. The later row will be used.`);
          }
          seenCodes.add(upperCode);

          // Resolve Item Type (Material vs Machinery)
          const resolvedItemType: 'Material' | 'Machinery' =
            explicitItemType ||
            (upperCode.startsWith('MCH-') ||
            isMachineryItem({ category, itemName, description })
              ? 'Machinery'
              : 'Material');

          const resolvedCategory =
            category ||
            (resolvedItemType === 'Machinery' ? 'Machinery' : 'Electrical & Power');

          const resolvedUnit =
            unit || (resolvedItemType === 'Machinery' ? 'Nos' : 'Pcs');

          const resolvedIsSerialized =
            explicitIsSerialized !== undefined
              ? explicitIsSerialized
              : defaultIsSerializedForCategory(resolvedCategory, resolvedItemType);

          parsedRows.push({
            itemNo,
            itemCode: upperCode,
            clientItemCode: clientItemCode ? clientItemCode.trim().toUpperCase() : undefined,
            barcode: barcode ? barcode.trim().toUpperCase() : undefined,
            itemName,
            itemType: resolvedItemType,
            isSerialized: resolvedIsSerialized,
            unit: resolvedUnit,
            category: resolvedCategory,
            unitPrice,
            lowStockThreshold,
            description: description || itemName,
          });
        });

        resolve({
          rows: parsedRows,
          errors,
          warnings,
          totalRawRows: rawJson.length,
        });
      } catch (err: unknown) {
        const msg = err instanceof Error ? err.message : 'Unknown file parsing error.';
        resolve({
          rows: [],
          errors: [`Failed to parse file: ${msg}. Please upload a valid .csv, .xlsx, or .xls file.`],
          warnings: [],
          totalRawRows: 0,
        });
      }
    };

    reader.onerror = () => {
      resolve({
        rows: [],
        errors: ['File read error. Please try uploading the file again.'],
        warnings: [],
        totalRawRows: 0,
      });
    };

    if (isCsv) {
      reader.readAsText(file, 'UTF-8');
    } else {
      reader.readAsArrayBuffer(file);
    }
  });
};
