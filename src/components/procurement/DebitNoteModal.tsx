import React, { useRef, useState } from 'react';
import {
  X,
  Printer,
  Download,
  Mail,
  Building2,
  Phone,
  MapPin,
  Calendar,
  Truck,
  RotateCcw,
  DollarSign,
  AlertTriangle,
  CheckCircle2,
  FileText,
  ShieldAlert,
  PenTool,
} from 'lucide-react';
import { SupplierReturn } from '../../types';
import { useStock } from '../../context/StockContext';
import { formatNumber, formatDate, formatDateTime } from '../../utils/exportUtils';
import { exportElementToPdf, printHtmlElement } from '../../utils/printUtils';
import { resolveSignerInfo } from '../../utils/signatureUtils';
import { resolveHqMapUrl } from '../../utils/googleMapsUtils';

interface DebitNoteModalProps {
  supplierReturn: SupplierReturn | null;
  isOpen: boolean;
  onClose: () => void;
}

export const DebitNoteModal: React.FC<DebitNoteModalProps> = ({
  supplierReturn,
  isOpen,
  onClose,
}) => {
  const { currentTenant, config, activeSites, activeTemplate, digitalSignatures, getEffectiveSectionFormat } = useStock();
  const printAreaRef = useRef<HTMLDivElement>(null);
  const [isExporting, setIsExporting] = useState(false);
  const [offDigitalSignature, setOffDigitalSignature] = useState<boolean>(
    Boolean(config?.offDigitalSignature)
  );

  if (!isOpen || !supplierReturn) return null;

  const rtvFormat = getEffectiveSectionFormat('SUPPLIER_RETURN_DEBIT_NOTE');
  const tenantCompanyName =
    currentTenant?.companyName ||
    config.companyName ||
    activeTemplate?.companyName ||
    'ISO REGISTERED ENTERPRISE';
  const tenantPhone = currentTenant?.contactPhone || config.phone || activeTemplate?.tel || '';
  const tenantEmail = currentTenant?.contactEmail || config.email || activeTemplate?.email || '';
  const tenantAddress =
    config.address ||
    activeTemplate?.address ||
    'Head Office & Central Warehouse Operations';
  const tenantMapUrl = resolveHqMapUrl(config, activeSites);

  const handlePrint = () => {
    if (!printAreaRef.current) return;
    printHtmlElement(printAreaRef.current, `Debit_Note_${supplierReturn.rtvNumber}`);
  };

  const handleDownloadPdf = async () => {
    if (!printAreaRef.current) return;
    setIsExporting(true);
    try {
      await exportElementToPdf(printAreaRef.current, `Debit_Note_${supplierReturn.rtvNumber}`);
    } catch (e) {
      console.error('PDF generation error:', e);
    } finally {
      setIsExporting(false);
    }
  };

  // Open default mail client with prefilled debit note details
  const handleSendEmail = () => {
    const to = supplierReturn.supplierEmail || '';
    const subject = encodeURIComponent(
      `DEBIT NOTE & RETURN TO VENDOR: ${supplierReturn.rtvNumber} - ${tenantCompanyName}`
    );
    const bodyLines = [
      `Dear ${supplierReturn.supplierContactPerson || supplierReturn.supplierName},`,
      '',
      `Please find our official Return to Vendor (RTV) & Debit Note details below:`,
      '',
      `Document No: ${supplierReturn.rtvNumber}`,
      `Date: ${formatDate(supplierReturn.returnDate)}`,
      `Supplier: ${supplierReturn.supplierName}`,
      `Original PO Ref: ${supplierReturn.poReference || 'N/A'}`,
      `Settlement Type: ${supplierReturn.settlementType}`,
      `Total Debit Claim: ${config.currencySymbol} ${supplierReturn.grandTotal.toLocaleString()}`,
      '',
      '--- RETURNED ITEMS ---',
      ...supplierReturn.items.map(
        (it, idx) =>
          `${idx + 1}. [${it.itemCode}] ${it.itemName} - ${it.quantity} ${it.unit} @ ${config.currencySymbol} ${it.unitCost} = ${config.currencySymbol} ${it.totalCost.toLocaleString()} (Reason: ${it.reasonCategory}${it.defectRemarks ? ' - ' + it.defectRemarks : ''})`
      ),
      '',
      supplierReturn.transporterName ? `Transporter: ${supplierReturn.transporterName} (Vehicle: ${supplierReturn.vehicleNo || 'N/A'}, Gate Pass: ${supplierReturn.gatePassNo || 'N/A'})` : '',
      supplierReturn.notes ? `Notes: ${supplierReturn.notes}` : '',
      '',
      'Please acknowledge receipt and issue credit note or dispatch replacement items accordingly.',
      '',
      `Sincerely,`,
      `${supplierReturn.preparedBy || 'Central Logistics & Procurement Dept'}`,
      `${tenantCompanyName}`,
      `${tenantPhone} | ${tenantEmail}`
    ].filter(Boolean);

    const body = encodeURIComponent(bodyLines.join('\n'));
    window.location.href = `mailto:${to}?subject=${subject}&body=${body}`;
  };

  const getStatusBadge = () => {
    switch (supplierReturn.status) {
      case 'Draft':
        return <span className="px-2.5 py-1 text-xs font-bold rounded-md bg-slate-100 text-slate-700 border border-slate-300">DRAFT RETURN</span>;
      case 'Dispatched to Supplier':
        return <span className="px-2.5 py-1 text-xs font-bold rounded-md bg-blue-100 text-blue-800 border border-blue-300">DISPATCHED TO SUPPLIER</span>;
      case 'Debit Note Settled':
        return <span className="px-2.5 py-1 text-xs font-bold rounded-md bg-emerald-100 text-emerald-800 border border-emerald-300">DEBIT NOTE SETTLED (CREDITED)</span>;
      case 'Replacement Stock Received':
        return <span className="px-2.5 py-1 text-xs font-bold rounded-md bg-teal-100 text-teal-800 border border-teal-300">REPLACEMENT RECEIVED</span>;
      case 'Cancelled':
        return <span className="px-2.5 py-1 text-xs font-bold rounded-md bg-rose-100 text-rose-800 border border-rose-300">CANCELLED</span>;
      default:
        return null;
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/70 backdrop-blur-xs flex items-center justify-center p-2 sm:p-4 overflow-y-auto">
      <div className="bg-white rounded-2xl shadow-2xl max-w-4xl w-full max-h-[96vh] flex flex-col border border-slate-200 overflow-hidden my-auto animate-in fade-in zoom-in-95 duration-150">
        {/* Header Bar */}
        <div className="px-5 py-3.5 bg-slate-900 text-white flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2">
            <RotateCcw className="w-5 h-5 text-amber-400" />
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-sm font-bold tracking-tight">Return to Vendor (RTV) & Official Debit Note</h2>
                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-500/20 text-amber-300 border border-amber-500/40">
                  FORMAT-04 {rtvFormat.isCustomUploaded ? '• Custom Format Active' : '• Standard Format'}
                </span>
              </div>
              <p className="text-[11px] text-slate-300 font-medium">
                Voucher #{supplierReturn.rtvNumber} · {supplierReturn.supplierName}
                {rtvFormat.uploadedFileName && (
                  <span className="ml-2 text-emerald-300">(Ref: {rtvFormat.uploadedFileName})</span>
                )}
              </p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <label
              className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-xs font-bold cursor-pointer select-none transition-colors ${
                offDigitalSignature
                  ? 'bg-rose-500/20 border-rose-400 text-rose-200'
                  : 'bg-slate-800 hover:bg-slate-700 border-slate-700 text-slate-200'
              }`}
              title="Hide digital signatures and leave blank space for manual hand signing"
            >
              <input
                type="checkbox"
                checked={offDigitalSignature}
                onChange={(e) => setOffDigitalSignature(e.target.checked)}
                className="rounded border-slate-500 text-rose-500 focus:ring-rose-500"
              />
              <PenTool className="w-3.5 h-3.5 shrink-0" />
              <span>Off Digital Signature</span>
            </label>
            <button
              onClick={handleSendEmail}
              className="px-3 py-1.5 bg-slate-800 hover:bg-slate-700 text-white text-xs font-semibold rounded-lg flex items-center gap-1.5 transition-colors border border-slate-700 cursor-pointer"
              title="Open email draft with supplier"
            >
              <Mail className="w-3.5 h-3.5 text-amber-300" />
              <span className="hidden sm:inline">Email Supplier</span>
            </button>
            <button
              onClick={handlePrint}
              className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold rounded-lg flex items-center gap-1.5 transition-colors cursor-pointer"
              title="Print document"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>Print</span>
            </button>
            <button
              onClick={handleDownloadPdf}
              disabled={isExporting}
              className="px-3 py-1.5 bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white text-xs font-semibold rounded-lg flex items-center gap-1.5 transition-colors cursor-pointer"
              title="Download as PDF"
            >
              <Download className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">{isExporting ? 'Generating...' : 'PDF'}</span>
            </button>
            <button
              onClick={onClose}
              className="p-1.5 text-slate-400 hover:text-white rounded-lg hover:bg-slate-800 transition-colors ml-1 cursor-pointer"
              aria-label="Close"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Printable Paper Canvas Area */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-8 bg-slate-100 flex justify-center">
          <div
            ref={printAreaRef}
            className="bg-white border border-slate-300 shadow-md p-6 sm:p-10 max-w-3xl w-full text-slate-900 font-sans print:shadow-none print:border-none print:p-0"
            style={{ minHeight: '1000px' }}
          >
            {/* Letterhead Header (Uploaded Header Banner OR Standard Company Header) */}
            {rtvFormat.isCustomUploaded &&
            (rtvFormat.renderMode === 'uploaded_header_banner' || rtvFormat.renderMode === 'full_page_stationery') &&
            (rtvFormat.uploadedHeaderBannerDataUrl || rtvFormat.uploadedFileDataUrl) ? (
              <div className="border-b-2 border-slate-900 pb-3 mb-5">
                <img
                  src={rtvFormat.uploadedHeaderBannerDataUrl || rtvFormat.uploadedFileDataUrl}
                  alt="Uploaded Company RTV Header"
                  className="w-full max-h-[185px] object-contain mx-auto mb-2"
                />
                <div className="flex items-center justify-between pt-2 border-t border-slate-200">
                  <div
                    className="inline-block text-white font-black text-xs uppercase px-3 py-1 rounded tracking-wider"
                    style={{ backgroundColor: rtvFormat.accentColor || '#0f172a' }}
                  >
                    {rtvFormat.customMainTitle || 'DEBIT NOTE / RETURN TO VENDOR (RTV)'}
                  </div>
                  <div>{getStatusBadge()}</div>
                </div>
              </div>
            ) : (
              <div
                className="border-2 border-slate-900 mb-5 bg-white"
                style={{ borderColor: rtvFormat.accentColor || '#0f172a' }}
              >
                <div className="grid grid-cols-12 divide-x divide-slate-900">
                  <div className="col-span-8 p-4">
                    <div className="text-xs font-mono font-bold uppercase tracking-wider text-slate-600 mb-0.5">
                      ISO 9001:2015 Controlled Non-Conformance & Return Document
                    </div>
                    <h1
                      className="text-xl sm:text-2xl font-black uppercase tracking-tight"
                      style={{ color: rtvFormat.accentColor || '#0f172a' }}
                    >
                      {tenantCompanyName}
                    </h1>
                    <p className="text-xs text-slate-700 leading-snug mt-1">
                      {activeTemplate?.subtitle ||
                        'ISO 9001:2015 Quality Management System — Official Inventory, Warehouse & Site Operations Controlled Document'}
                    </p>
                    <p className="text-xs text-slate-800 font-semibold mt-1.5">
                      {tenantAddress}
                    </p>
                    {tenantMapUrl && (
                      <p className="text-[10px] text-blue-700 font-medium mt-0.5 break-all">
                        Map:{' '}
                        <a href={tenantMapUrl} target="_blank" rel="noopener noreferrer" className="underline">
                          {tenantMapUrl}
                        </a>
                      </p>
                    )}
                    <div className="flex flex-wrap items-center gap-3 text-xs text-slate-800 mt-0.5">
                      {tenantPhone && <span><strong>Tel:</strong> {tenantPhone}</span>}
                      {tenantEmail && <span><strong>Email:</strong> {tenantEmail}</span>}
                    </div>
                  </div>

                  <div className="col-span-4 text-xs divide-y divide-slate-900 flex flex-col justify-between">
                    <div
                      className="p-2 text-white font-black text-xs uppercase tracking-wider text-center"
                      style={{ backgroundColor: rtvFormat.accentColor || '#0f172a' }}
                    >
                      {rtvFormat.customMainTitle || 'DEBIT NOTE / RTV'}
                    </div>
                    <div className="px-2.5 py-1.5 flex items-center justify-between bg-slate-50">
                      <span className="font-bold text-slate-700">Form Code:</span>
                      <span className="font-mono font-black text-slate-900">{rtvFormat.formRefCode || 'ISO-9001-QMS-F04'}</span>
                    </div>
                    <div className="px-2.5 py-1.5 flex items-center justify-between">
                      <span className="font-bold text-slate-700">Issue / Rev:</span>
                      <span className="font-mono font-bold text-slate-900">
                        ISS {activeTemplate?.issueNo || '01'} / REV {activeTemplate?.revisionNo || '00'}
                      </span>
                    </div>
                    <div className="px-2.5 py-1.5 flex items-center justify-between">
                      <span className="font-bold text-slate-700">Status:</span>
                      <div>{getStatusBadge()}</div>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* Document Info & Supplier Details Box */}
            <div className="grid grid-cols-2 gap-4 mb-6 text-[13px]">
              {/* Supplier Info */}
              <div className="border border-slate-200 rounded-lg p-3.5 bg-slate-50/60">
                <div className="text-xs font-black uppercase text-slate-600 tracking-wider mb-1">
                  DEBIT TO (SUPPLIER / VENDOR)
                </div>
                <div className="font-bold text-slate-900 text-sm">{supplierReturn.supplierName}</div>
                {supplierReturn.supplierContactPerson && (
                  <div className="text-slate-700 mt-0.5">Attn: {supplierReturn.supplierContactPerson}</div>
                )}
                {supplierReturn.supplierAddress && (
                  <div className="text-slate-600 mt-0.5">{supplierReturn.supplierAddress}</div>
                )}
                <div className="text-slate-600 mt-1 flex flex-wrap gap-2 text-xs">
                  {supplierReturn.supplierPhone && <span>Tel: {supplierReturn.supplierPhone}</span>}
                  {supplierReturn.supplierEmail && <span>Email: {supplierReturn.supplierEmail}</span>}
                  {supplierReturn.supplierTaxNo && <span>Tax / VAT Reg: {supplierReturn.supplierTaxNo}</span>}
                </div>
              </div>

              {/* RTV Meta Details */}
              <div className="border border-slate-200 rounded-lg p-3.5 bg-slate-50/60 space-y-1">
                <div className="flex justify-between">
                  <span className="text-slate-500 font-medium">Debit Note / RTV Ref:</span>
                  <span className="font-mono font-bold text-slate-900">{supplierReturn.rtvNumber}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500 font-medium">Return Date:</span>
                  <span className="font-bold text-slate-800">{formatDate(supplierReturn.returnDate)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500 font-medium">Origin Location:</span>
                  <span className="font-semibold text-slate-800">
                    {supplierReturn.locationType === 'Main Stock' ? 'Main Central Warehouse' : supplierReturn.siteName || 'Site Yard'}
                  </span>
                </div>
                {supplierReturn.poReference && (
                  <div className="flex justify-between">
                    <span className="text-slate-500 font-medium">Against Purchase Order:</span>
                    <span className="font-mono font-bold text-slate-800">{supplierReturn.poReference}</span>
                  </div>
                )}
                <div className="flex justify-between">
                  <span className="text-slate-500 font-medium">Settlement Claim:</span>
                  <span className="font-semibold text-blue-800">{supplierReturn.settlementType}</span>
                </div>
                {supplierReturn.expectedSettlementDate && (
                  <div className="flex justify-between">
                    <span className="text-slate-500 font-medium">Expected Settlement:</span>
                    <span className="text-slate-700">{formatDate(supplierReturn.expectedSettlementDate)}</span>
                  </div>
                )}
              </div>
            </div>

            {/* Items Table */}
            <div className="mb-6">
              <table className="w-full text-left border-collapse text-[13px]">
                <thead>
                  <tr
                    className="text-white text-xs uppercase tracking-wider"
                    style={{ backgroundColor: rtvFormat.accentColor || '#0f172a' }}
                  >
                    <th className="py-2.5 px-3 font-semibold text-center w-10">
                      {rtvFormat.colItemNoLabel || '#'}
                    </th>
                    <th className="py-2.5 px-3 font-semibold w-24">Item Code</th>
                    <th className="py-2.5 px-3 font-semibold">
                      {rtvFormat.colDescriptionLabel || 'Description & Defect Reason'}
                    </th>
                    <th className="py-2.5 px-3 font-semibold text-right w-20">
                      {rtvFormat.colQtyLabel || 'Quantity'}
                    </th>
                    <th className="py-2.5 px-3 font-semibold text-right w-24">
                      {rtvFormat.colSecondaryLabel || 'Rate'} ({config.currencySymbol})
                    </th>
                    <th className="py-2.5 px-3 font-semibold text-right w-28">
                      {rtvFormat.colRemarksLabel || 'Debit Amount'} ({config.currencySymbol})
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 border-x border-b border-slate-200">
                  {supplierReturn.items.map((row, idx) => (
                    <tr key={idx} className={idx % 2 === 0 ? 'bg-white' : 'bg-slate-50/50'}>
                      <td className="py-2.5 px-3 text-center text-slate-600 font-mono text-xs">{idx + 1}</td>
                      <td className="py-2.5 px-3 font-mono font-bold text-slate-800 text-xs">{row.itemCode}</td>
                      <td className="py-2.5 px-3">
                        <div className="font-semibold text-slate-900">{row.itemName}</div>
                        <div className="text-xs text-amber-800 font-medium mt-0.5 flex items-center gap-1">
                          <AlertTriangle className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                          <span>Reason: <strong>{row.reasonCategory}</strong></span>
                        </div>
                        {row.defectRemarks && (
                          <div className="text-xs text-slate-600 italic mt-0.5">Remarks: {row.defectRemarks}</div>
                        )}
                        {row.batchNo && (
                          <div className="text-xs text-slate-500">Batch / Heat No: {row.batchNo}</div>
                        )}
                      </td>
                      <td className="py-2.5 px-3 text-right font-bold text-slate-900">
                        {row.quantity} <span className="text-xs font-normal text-slate-600">{row.unit}</span>
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono text-slate-700">
                        {formatNumber(row.unitCost)}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono font-bold text-slate-900">
                        {formatNumber(row.totalCost)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>

              {/* Totals Summary */}
              <div className="print-keep-together avoid-break break-inside-avoid">
                <div className="flex justify-end mt-3">
                <div className="w-72 border border-slate-200 rounded-lg p-3 bg-slate-50/70 text-xs space-y-1.5">
                  <div className="flex justify-between text-slate-600">
                    <span>Subtotal:</span>
                    <span className="font-mono font-semibold">{config.currencySymbol} {formatNumber(supplierReturn.subtotal)}</span>
                  </div>
                  {supplierReturn.taxAmount ? (
                    <div className="flex justify-between text-slate-600">
                      <span>VAT / Tax Claim:</span>
                      <span className="font-mono">{config.currencySymbol} {formatNumber(supplierReturn.taxAmount)}</span>
                    </div>
                  ) : null}
                  <div className="border-t border-slate-300 pt-1.5 flex justify-between font-bold text-slate-900 text-sm">
                    <span>Total Debit Claim:</span>
                    <span className="font-mono text-emerald-800">{config.currencySymbol} {formatNumber(supplierReturn.grandTotal)}</span>
                  </div>
                </div>
              </div>
              </div>
            </div>

            {/* Transporter / Gate Pass Outward Info */}
            {(supplierReturn.gatePassNo || supplierReturn.transporterName || supplierReturn.vehicleNo || supplierReturn.notes) && (
              <div className="print-keep-together avoid-break break-inside-avoid border border-slate-200 rounded-lg p-3.5 bg-slate-50/50 mb-5 text-[13px]">
                <div className="text-xs font-black uppercase text-slate-600 tracking-wider mb-1 flex items-center gap-1.5">
                  <Truck className="w-3.5 h-3.5 text-slate-600" />
                  <span>Outward Logistics & Dispatch Details</span>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-slate-700 mt-1">
                  {supplierReturn.gatePassNo && (
                    <div><span className="text-slate-600">Gate Pass:</span> <strong>{supplierReturn.gatePassNo}</strong></div>
                  )}
                  {supplierReturn.transporterName && (
                    <div><span className="text-slate-600">Carrier:</span> <strong>{supplierReturn.transporterName}</strong></div>
                  )}
                  {supplierReturn.vehicleNo && (
                    <div><span className="text-slate-600">Vehicle No:</span> <strong>{supplierReturn.vehicleNo}</strong></div>
                  )}
                  {supplierReturn.driverContact && (
                    <div><span className="text-slate-600">Driver Phone:</span> {supplierReturn.driverContact}</div>
                  )}
                </div>
                {supplierReturn.notes && (
                  <div className="mt-2 text-slate-700 pt-1.5 border-t border-slate-200 text-xs">
                    <strong>Instructions / Remarks:</strong> {supplierReturn.notes}
                  </div>
                )}
              </div>
            )}

            {/* Settlement Status Record (if settled) */}
            {(supplierReturn.settledDate || supplierReturn.settlementRef) && (
              <div className="print-keep-together avoid-break break-inside-avoid border border-emerald-200 bg-emerald-50/60 rounded-lg p-3.5 mb-5 text-[13px] text-emerald-900">
                <div className="font-bold flex items-center gap-1.5 text-emerald-800">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                  <span>Settlement Fulfilled ({supplierReturn.status})</span>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 mt-1.5 text-xs">
                  <div>Settled Date: <strong>{formatDate(supplierReturn.settledDate || '')}</strong></div>
                  <div>Settlement Ref / Credit Note: <strong>{supplierReturn.settlementRef || 'N/A'}</strong></div>
                  <div>Settled By: <strong>{supplierReturn.settledBy || 'Finance Dept'}</strong></div>
                </div>
                {supplierReturn.settlementNotes && (
                  <div className="text-xs text-emerald-800 mt-1 italic">Remarks: {supplierReturn.settlementNotes}</div>
                )}
              </div>
            )}

            {/* Official Signature Blocks + Footer Disclaimer (Kept indivisible across page breaks) */}
            <div className="print-keep-together avoid-break break-inside-avoid">
            {(() => {
              const prepSigner = resolveSignerInfo(
                digitalSignatures,
                supplierReturn.preparedBy || activeTemplate?.preparedBy,
                'prepared',
                offDigitalSignature,
                'Storekeeper'
              );
              const apprSigner = resolveSignerInfo(
                digitalSignatures,
                supplierReturn.approvedBy || activeTemplate?.approvedBy,
                'approved',
                offDigitalSignature,
                'Operations Head'
              );
              return (
                <div className="grid grid-cols-3 gap-4 pt-6 border-t border-slate-300 mt-8 text-center text-[13px]">
                  <div>
                    {prepSigner.signature ? (
                      <div className="h-14 border-b border-dashed border-slate-400 mb-1 flex items-end justify-center pb-1">
                        <img
                          src={prepSigner.signature.signatureDataUrl}
                          alt="Prepared Signature"
                          className="max-h-12 max-w-[140px] object-contain mix-blend-multiply"
                        />
                      </div>
                    ) : (
                      <div className="h-16 border-b border-dashed border-slate-400 mb-1 flex items-end justify-center pb-1 text-slate-500 text-xs italic">
                        Hand Signature &amp; Date
                      </div>
                    )}
                    <div className="font-bold text-slate-900">{prepSigner.displayName || 'Storekeeper'}</div>
                    <div className="font-semibold text-slate-700 text-xs">{rtvFormat.signPreparedLabel || 'Prepared By'}</div>
                    <div className="text-xs text-slate-600">Storekeeper / Yard In-Charge</div>
                  </div>

                  <div>
                    {apprSigner.signature ? (
                      <div className="h-14 border-b border-dashed border-slate-400 mb-1 flex items-end justify-center pb-1">
                        <img
                          src={apprSigner.signature.signatureDataUrl}
                          alt="Approved Signature"
                          className="max-h-12 max-w-[140px] object-contain mix-blend-multiply"
                        />
                      </div>
                    ) : (
                      <div className="h-16 border-b border-dashed border-slate-400 mb-1 flex items-end justify-center pb-1 text-slate-500 text-xs italic">
                        Hand Signature &amp; Stamp
                      </div>
                    )}
                    <div className="font-bold text-slate-900">{apprSigner.displayName || 'Operations Head'}</div>
                    <div className="font-semibold text-slate-700 text-xs">{rtvFormat.signApprovedLabel || 'Authorized By'}</div>
                    <div className="text-xs text-slate-600">Procurement / Logistics Manager</div>
                  </div>

                  <div>
                    <div className="h-16 border-b border-dashed border-slate-400 mb-1 flex items-end justify-center pb-1 text-slate-500 text-xs italic">
                      Signature &amp; Company Rubber Stamp
                    </div>
                    <div className="text-xs font-medium text-slate-700 mb-0.5">Name: _______________________</div>
                    <div className="font-bold text-slate-800">{rtvFormat.signThirdLabel || 'Supplier Acknowledgment'}</div>
                    <div className="text-xs text-slate-600">Receiver Name, Date &amp; Seal</div>
                  </div>
                </div>
              );
            })()}

            {/* Footer Disclaimer */}
            <div className="mt-6 pt-3 border-t border-slate-200 flex flex-col sm:flex-row items-center justify-between text-[11px] text-slate-600 gap-2">
              <span>Form Ref: {rtvFormat.formRefCode || 'PROC-RTV-DN-009'}</span>
              <span className="text-center">
                {rtvFormat.termsAndConditionsText ||
                  `This Debit Note serves as an official accounting claim against delivered stock. Generated by ${config.systemName || 'ApexStox Stock & Site Management System'}.`}
              </span>
            </div>
            </div>
          </div>
        </div>

        {/* Modal Actions Footer */}
        <div className="px-6 py-3.5 bg-slate-50 border-t border-slate-200 flex items-center justify-between text-xs shrink-0">
          <span className="text-slate-500">
            Status: <strong className="text-slate-800">{supplierReturn.status}</strong>
          </span>
          <div className="flex items-center gap-2">
            <button
              onClick={handlePrint}
              className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white font-semibold rounded-lg flex items-center gap-1.5 transition-colors cursor-pointer"
            >
              <Printer className="w-4 h-4" />
              <span>Print Debit Note</span>
            </button>
            <button
              onClick={onClose}
              className="px-4 py-2 bg-slate-200 hover:bg-slate-300 text-slate-700 font-semibold rounded-lg transition-colors cursor-pointer"
            >
              Close
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
