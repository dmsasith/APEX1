import React, { useState, useEffect } from 'react';
import {
  FileText,
  Search,
  Download,
  Printer,
  Filter,
  CheckCircle2,
  Clock,
  ArrowRightLeft,
  Send,
  RotateCcw,
  Boxes,
  PenTool,
} from 'lucide-react';
import { useStock } from '../../context/StockContext';
import { formatDateTime, exportToCsv } from '../../utils/exportUtils';
import { printHtmlElement, downloadElementAsPdf } from '../../utils/printUtils';
import { resolveSignerInfo } from '../../utils/signatureUtils';
import { AuditAction } from '../../types';
import { DEFAULT_PAGE_SIZE, TablePaginationBar, usePagination } from '../common/TablePaginationBar';
import { SplitActionButton } from '../common/SplitActionButton';

export const AuditTrailReportsView: React.FC = () => {
  const { auditLogs, refreshAuditLogsFromCloud, sites, config, activeTemplate, digitalSignatures, currentUser } = useStock();

  useEffect(() => {
    void refreshAuditLogsFromCloud();
  }, []);

  const [offDigitalSignature, setOffDigitalSignature] = useState<boolean>(
    Boolean(config?.offDigitalSignature)
  );
  useEffect(() => {
    setOffDigitalSignature(Boolean(config?.offDigitalSignature));
  }, [config?.offDigitalSignature]);

  const [filterAction, setFilterAction] = useState<string>('all');
  const [filterSite, setFilterSite] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState('');

  const filteredLogs = auditLogs.filter((log) => {
    const matchesAction = filterAction === 'all' || log.action.includes(filterAction);
    const matchesSite = filterSite === 'all' || log.siteName.toLowerCase().includes(filterSite.toLowerCase());
    const matchesSearch =
      log.referenceNo.toLowerCase().includes(searchQuery.toLowerCase()) ||
      log.performedBy.toLowerCase().includes(searchQuery.toLowerCase()) ||
      log.details.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (log.itemCode && log.itemCode.toLowerCase().includes(searchQuery.toLowerCase()));

    return matchesAction && matchesSite && matchesSearch;
  });

  const logsPagination = usePagination(
    filteredLogs,
    DEFAULT_PAGE_SIZE,
    `${filterAction}|${filterSite}|${searchQuery}`
  );

  const exportAuditCsv = () => {
    const rows = filteredLogs.map((log) => ({
      Timestamp: formatDateTime(log.timestamp),
      'Action Type': log.action,
      'Reference No': log.referenceNo,
      'Site / Location': log.siteName,
      'Performed By': log.performedBy,
      'Item Code': log.itemCode || '—',
      'Quantity Delta': log.quantityChanged !== undefined ? log.quantityChanged : '—',
      Details: log.details,
    }));
    exportToCsv('System_Audit_Trail_Report', rows);
  };

  const getActionBadge = (action: AuditAction) => {
    switch (action) {
      case 'MAIN_STOCK_RECEIPT':
        return <span className="px-2 py-0.5 rounded text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">Main Stock Receipt</span>;
      case 'SITE_REQUEST_CREATED':
      case 'SITE_REQUEST_APPROVED':
      case 'SITE_REQUEST_ACCEPTED':
      case 'SITE_REQUEST_REJECTED':
        return <span className="px-2 py-0.5 rounded text-xs font-semibold bg-blue-50 text-blue-700 border border-blue-200">Branch Request</span>;
      case 'TEAM_ISSUE_DISPATCHED':
        return <span className="px-2 py-0.5 rounded text-xs font-semibold bg-purple-50 text-purple-700 border border-purple-200">Team Issue</span>;
      case 'TEAM_RETURN_LOGGED':
        return <span className="px-2 py-0.5 rounded text-xs font-semibold bg-amber-50 text-amber-700 border border-amber-200">Team Return</span>;
      case 'SERVICE_REPAIR_REQUESTED':
        return <span className="px-2 py-0.5 rounded text-xs font-semibold bg-amber-50 text-amber-800 border border-amber-200">Service Requested</span>;
      case 'SERVICE_REPAIR_REGIONAL_APPROVED':
        return <span className="px-2 py-0.5 rounded text-xs font-semibold bg-sky-50 text-sky-800 border border-sky-200">Service Regional Approved</span>;
      case 'SERVICE_REPAIR_RELEASED':
        return <span className="px-2 py-0.5 rounded text-xs font-semibold bg-indigo-50 text-indigo-800 border border-indigo-200">Sent to Service</span>;
      case 'SERVICE_REPAIR_DONE_READY':
        return <span className="px-2 py-0.5 rounded text-xs font-semibold bg-cyan-50 text-cyan-900 border border-cyan-300">Repair Done &amp; Ready</span>;
      case 'SERVICE_REPAIR_RETURNED':
        return <span className="px-2 py-0.5 rounded text-xs font-semibold bg-emerald-50 text-emerald-800 border border-emerald-200">Received to Stock</span>;
      case 'SERIALIZED_GRN_RECEIPT':
        return <span className="px-2 py-0.5 rounded text-xs font-semibold bg-emerald-50 text-emerald-800 border border-emerald-200">Serialized GRN Receipt</span>;
      case 'SERIALIZED_UNIT_TRANSFER':
        return <span className="px-2 py-0.5 rounded text-xs font-semibold bg-sky-50 text-sky-800 border border-sky-200">Serialized Unit Transfer</span>;
      case 'SERIALIZED_UNIT_RETURN':
        return <span className="px-2 py-0.5 rounded text-xs font-semibold bg-amber-50 text-amber-800 border border-amber-200">Serialized Unit Return</span>;
      case 'PURCHASE_ORDER_CREATED':
      case 'PURCHASE_ORDER_UPDATED':
        return <span className="px-2 py-0.5 rounded text-xs font-semibold bg-cyan-50 text-cyan-800 border border-cyan-200">Purchase Order</span>;
      case 'SUPPLIER_CREATED':
      case 'SUPPLIER_UPDATED':
      case 'SUPPLIER_DELETED':
      case 'SUPPLIER_RETURN_CREATED':
      case 'SUPPLIER_RETURN_UPDATED':
      case 'SUPPLIER_RETURN_DISPATCHED':
      case 'SUPPLIER_RETURN_SETTLED':
        return <span className="px-2 py-0.5 rounded text-xs font-semibold bg-orange-50 text-orange-800 border border-orange-200">Supplier / RTV</span>;
      case 'CONFIG_CHANGED':
        return <span className="px-2 py-0.5 rounded text-xs font-semibold bg-violet-50 text-violet-800 border border-violet-200">System Config</span>;
      case 'TENANT_SUBSCRIPTION_UPDATED':
      case 'TENANT_DETAILS_UPDATED':
      case 'PLATFORM_PRICING_UPDATED':
      case 'TENANT_DELETED':
        return <span className="px-2 py-0.5 rounded text-xs font-semibold bg-rose-50 text-rose-800 border border-rose-200">SaaS Governance</span>;
      case 'SERIALIZED_ASSET_REGISTERED':
        return <span className="px-2 py-0.5 rounded text-xs font-semibold bg-indigo-50 text-indigo-800 border border-indigo-200">Serialized Asset Registered</span>;
      default:
        return <span className="px-2 py-0.5 rounded text-xs font-semibold bg-slate-100 text-slate-700">Master Record</span>;
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="relative bg-gradient-to-r from-slate-900 via-emerald-950 to-slate-900 text-white rounded-2xl p-6 sm:p-7 border border-slate-800 shadow-sm overflow-hidden">
        <div className="absolute top-0 right-0 -mt-8 -mr-8 w-64 h-64 rounded-full bg-emerald-500/10 blur-3xl pointer-events-none" />
        <div className="absolute bottom-0 left-1/3 -mb-8 w-64 h-64 rounded-full bg-indigo-500/10 blur-3xl pointer-events-none" />

        <div className="relative z-10 flex flex-col 2xl:flex-row items-start 2xl:items-center justify-between gap-5">
          <div className="space-y-1.5 min-w-0 max-w-2xl">
            <div className="inline-flex flex-wrap items-center gap-x-2 gap-y-0.5 px-3 py-1 rounded-full bg-emerald-500/15 text-emerald-300 border border-emerald-500/30 text-[11px] font-bold tracking-wider uppercase max-w-full">
              <span>Compliance & Traceability</span>
              <span aria-hidden="true" className="text-emerald-400/50">·</span>
              <span className="text-emerald-200">Universal Log Ledger</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight">
              Audit Trail & Transaction Reports
            </h1>
            <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
              Complete, timestamped system logs for all operational activities: Main Warehouse receipts, branch transfer notes, field team dispatches, and returns.
            </p>
          </div>

          <div className="split-pill-toolbar 2xl:w-auto 2xl:justify-end">
            <label
              className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-full border text-xs font-bold cursor-pointer select-none transition-colors ${
                offDigitalSignature
                  ? 'bg-rose-500/20 border-rose-400 text-rose-200'
                  : 'bg-white/10 hover:bg-white/20 border-white/20 text-slate-200'
              }`}
              title="Hide digital signatures on Print & PDF and leave blank hand-sign space"
            >
              <input
                type="checkbox"
                checked={offDigitalSignature}
                onChange={(e) => setOffDigitalSignature(e.target.checked)}
                className="rounded border-slate-400 text-rose-500 focus:ring-rose-500"
              />
              <PenTool className="w-3.5 h-3.5 shrink-0" />
              <span>Off Digital Signature</span>
            </label>
            <SplitActionButton
              tone="ice"
              icon={Download}
              onClick={exportAuditCsv}
            >
              Export CSV
            </SplitActionButton>
            <SplitActionButton
              tone="emerald"
              icon={Printer}
              onClick={() => printHtmlElement('audit-trail-printable-area', 'System_Audit_Trail_Ledger')}
            >
              Print Ledger
            </SplitActionButton>
            <SplitActionButton
              tone="lime"
              icon={Download}
              onClick={() => downloadElementAsPdf('audit-trail-printable-area', 'System_Audit_Trail_Ledger')}
            >
              Download PDF
            </SplitActionButton>
          </div>
        </div>
      </div>

      {/* Filter Toolbar */}
      <div className="bg-white p-3 rounded-xl border border-slate-200 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
        <div className="relative w-full sm:w-80 md:w-96 min-w-[220px]">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            placeholder="Search ref #, actor, item, or details..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full pl-9 pr-8 py-2 bg-slate-50 hover:bg-white focus:bg-white border border-slate-200 focus:border-slate-900 focus:ring-2 focus:ring-slate-900/10 rounded-xl text-xs sm:text-sm font-semibold text-slate-900 placeholder:text-slate-400 transition-all shadow-2xs focus:outline-none"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 p-0.5 rounded-full hover:bg-slate-200 text-xs font-bold cursor-pointer"
              title="Clear Search"
            >
              ✕
            </button>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={filterAction}
            onChange={(e) => setFilterAction(e.target.value)}
            className="border border-slate-200 rounded-lg px-3 py-2 text-[13px] font-medium text-slate-700 bg-white focus:outline-none"
          >
            <option value="all">All Transaction Types</option>
            <option value="MAIN_STOCK">Main Stock Receipts</option>
            <option value="REQUEST">Branch Transfer Requests</option>
            <option value="ISSUE">Team Dispatches</option>
            <option value="RETURN">Team Returns</option>
            <option value="SERVICE_REPAIR">Asset Service &amp; Repair</option>
            <option value="SERIALIZED_">Serialized Assets &amp; Units</option>
            <option value="MASTER">Master Setup</option>
          </select>

          <select
            value={filterSite}
            onChange={(e) => setFilterSite(e.target.value)}
            className="border border-slate-200 rounded-lg px-3 py-2 text-[13px] font-medium text-slate-700 bg-white focus:outline-none"
          >
            <option value="all">All Sites & Hubs</option>
            {sites.map((s) => (
              <option key={s.id} value={s.name}>
                {s.name}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Audit Log Table */}
      <div id="audit-trail-printable-area" className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
        <div className="p-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <h2 className="font-semibold text-[15px] text-slate-900">Recorded Audit Entries ({filteredLogs.length})</h2>
            <span className="text-xs text-slate-500 font-mono">· Immutable system audit trail</span>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-[13.5px] text-left">
            <thead className="bg-slate-50 text-slate-700 font-bold text-xs uppercase tracking-wider border-b border-slate-200">
              <tr>
                <th className="py-3 px-3">Timestamp</th>
                <th className="py-3 px-3">Category</th>
                <th className="py-3 px-3">Reference #</th>
                <th className="py-3 px-3">Site / Location</th>
                <th className="py-3 px-3">User / Actor</th>
                <th className="py-3 px-3">Item Code</th>
                <th className="py-3 px-4">Event Description</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredLogs.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-10 text-center text-slate-400">
                    No audit records match your filters.
                  </td>
                </tr>
              ) : (
                logsPagination.paginatedItems.map((log) => (
                  <tr key={log.id} className="hover:bg-slate-50">
                    <td
                      className={`py-3 px-3 text-slate-600 whitespace-nowrap font-mono text-xs ${
                        log.action.includes('DELETE') || log.action.includes('REJECT')
                          ? 'ledger-stripe-rose'
                          : log.action.includes('RETURN') || log.action.includes('RESTORE') || log.action.includes('RECEIVE') || log.action.includes('INBOUND')
                          ? 'ledger-stripe-teal'
                          : log.action.includes('ISSUE') || log.action.includes('TRANSFER')
                          ? 'ledger-stripe-sky'
                          : log.action.includes('EDIT') || log.action.includes('UPDATE')
                          ? 'ledger-stripe-amber'
                          : 'ledger-stripe-indigo'
                      }`}
                    >
                      {formatDateTime(log.timestamp)}
                    </td>
                    <td className="py-3 px-3 whitespace-nowrap">
                      {getActionBadge(log.action)}
                    </td>
                    <td className="py-3 px-3 font-mono font-bold text-slate-900 whitespace-nowrap">
                      {log.referenceNo}
                    </td>
                    <td className="py-3 px-3 text-slate-700 whitespace-nowrap font-medium">
                      {log.siteName}
                    </td>
                    <td className="py-3 px-3 text-slate-800 whitespace-nowrap">
                      {log.performedBy}
                    </td>
                    <td className="py-3 px-3 font-mono text-slate-900 whitespace-nowrap font-semibold">
                      {log.itemCode || '—'}
                    </td>
                    <td className="py-3 px-4 text-slate-700 leading-relaxed max-w-md">
                      {log.details}
                      {log.quantityChanged !== undefined && (
                        <span className="font-mono font-bold text-slate-900 ml-1.5">
                          [Δ {log.quantityChanged > 0 ? `+${log.quantityChanged}` : log.quantityChanged}]
                        </span>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
        <TablePaginationBar
          currentPage={logsPagination.currentPage}
          totalPages={logsPagination.totalPages}
          totalItems={logsPagination.totalItems}
          pageSize={logsPagination.pageSize}
          startIndex={logsPagination.startIndex}
          endIndex={logsPagination.endIndex}
          onPageChange={logsPagination.setCurrentPage}
          onPageSizeChange={logsPagination.setPageSize}
          itemLabel="audit logs"
          className="no-print"
        />

        {/* Official Sign-Off Footer (Included on Print & Download PDF) */}
        {(() => {
          const prepSigner = resolveSignerInfo(
            digitalSignatures,
            activeTemplate?.preparedBy || currentUser?.fullName,
            'prepared',
            offDigitalSignature,
            currentUser?.fullName
          );
          const revSigner = resolveSignerInfo(
            digitalSignatures,
            activeTemplate?.reviewedBy || currentUser?.fullName,
            'reviewed',
            offDigitalSignature,
            currentUser?.fullName
          );
          const apprSigner = resolveSignerInfo(
            digitalSignatures,
            activeTemplate?.approvedBy || currentUser?.fullName,
            'approved',
            offDigitalSignature,
            currentUser?.fullName
          );
          return (
            <div className="hidden print:block print-keep-together avoid-break mt-8 px-6 pb-6 pt-6 border-t-2 border-slate-300 break-inside-avoid">
              <div className="grid grid-cols-3 gap-8 text-center text-xs">
                <div>
                  {prepSigner.signature ? (
                    <div className="h-14 flex items-end justify-center pb-1 border-b border-slate-400">
                      <img
                        src={prepSigner.signature.signatureDataUrl}
                        alt="Prepared Signature"
                        className="max-h-12 max-w-[140px] object-contain mix-blend-multiply"
                      />
                    </div>
                  ) : (
                    <div className="h-16 flex items-end justify-center pb-1 border-b border-dashed border-slate-400 text-[11px] text-slate-400 italic">
                      Hand Signature
                    </div>
                  )}
                  {prepSigner.displayName && (
                    <div className="font-extrabold text-slate-950 text-[13px] mt-1.5">{prepSigner.displayName}</div>
                  )}
                  <div className="font-bold text-slate-800 mt-0.5">Prepared By</div>
                  <div className="text-[11px] text-slate-500">
                    {activeTemplate?.designeePrepared || 'Audit & Compliance Officer'}
                  </div>
                  <div className="text-[11px] text-slate-500 font-mono mt-0.5">Date: ________________</div>
                </div>
                <div>
                  {revSigner.signature ? (
                    <div className="h-14 flex items-end justify-center pb-1 border-b border-slate-400">
                      <img
                        src={revSigner.signature.signatureDataUrl}
                        alt="Verified Signature"
                        className="max-h-12 max-w-[140px] object-contain mix-blend-multiply"
                      />
                    </div>
                  ) : (
                    <div className="h-16 flex items-end justify-center pb-1 border-b border-dashed border-slate-400 text-[11px] text-slate-400 italic">
                      Hand Signature
                    </div>
                  )}
                  {revSigner.displayName && (
                    <div className="font-extrabold text-slate-950 text-[13px] mt-1.5">{revSigner.displayName}</div>
                  )}
                  <div className="font-bold text-slate-800 mt-0.5">Verified / Reviewed By</div>
                  <div className="text-[11px] text-slate-500">Internal Audit Verification</div>
                  <div className="text-[11px] text-slate-500 font-mono mt-0.5">Date: ________________</div>
                </div>
                <div>
                  {apprSigner.signature ? (
                    <div className="h-14 flex items-end justify-center pb-1 border-b border-slate-400">
                      <img
                        src={apprSigner.signature.signatureDataUrl}
                        alt="Approved Signature"
                        className="max-h-12 max-w-[140px] object-contain mix-blend-multiply"
                      />
                    </div>
                  ) : (
                    <div className="h-16 flex items-end justify-center pb-1 border-b border-dashed border-slate-400 text-[11px] text-slate-400 italic">
                      Hand Signature &amp; Stamp
                    </div>
                  )}
                  {apprSigner.displayName && (
                    <div className="font-extrabold text-slate-950 text-[13px] mt-1.5">{apprSigner.displayName}</div>
                  )}
                  <div className="font-bold text-slate-800 mt-0.5">Authorized &amp; Approved By</div>
                  <div className="text-[11px] text-slate-500">
                    {activeTemplate?.designeeApproved || 'Authorized Manager / Operations'}
                  </div>
                  <div className="text-[11px] text-slate-500 font-mono mt-0.5">Date: ________________</div>
                </div>
              </div>
            </div>
          );
        })()}
      </div>
    </div>
  );
};
