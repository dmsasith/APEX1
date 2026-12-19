import React, { useState, useEffect } from 'react';
import {
  X,
  Printer,
  Download,
  FileText,
  Sliders,
  Check,
  Building2,
  PenTool,
  RotateCcw,
} from 'lucide-react';
import { useStock } from '../../context/StockContext';
import { formatDateTime, formatDate, formatNumber } from '../../utils/exportUtils';
import { StockTransferRequest, TeamIssue, TeamReturn, TeamInHandSummary, LetterheadTemplate, DocumentFormatGroupId } from '../../types';
import { printHtmlElement, downloadElementAsPdf } from '../../utils/printUtils';
import { isMachineryItem } from '../../utils/itemTypeUtils';
import { COMPANY_FORMAT_GROUPS, deriveCompanyMonogram } from '../../utils/formatAnalyzerUtils';
import { resolveHqMapUrl, resolveSiteMapUrl } from '../../utils/googleMapsUtils';
import { formatIsoToCountryYyyyMmDd, getCountryTodayIsoDate } from '../../utils/countryTimezoneUtils';

type DocType =
  | { type: 'REQUEST_NOTE'; data: StockTransferRequest }
  | { type: 'ISSUE_NOTE'; data: TeamIssue }
  | { type: 'RETURN_VOUCHER'; data: TeamReturn }
  | { type: 'TEAM_STOCK_REPORT'; data: TeamInHandSummary };

export interface PrintableDocumentItem {
  itemCode: string;
  itemName: string;
  category?: string;
  quantity: number;
  unit?: string;
  remarks?: string;
  serialNumbers?: string[];
}

export interface PrintableDocumentModalProps {
  document?: DocType;
  isOpen?: boolean;
  onClose: () => void;
  title?: string;
  documentNumber?: string;
  documentDate?: string;
  recipientLabel?: string;
  recipientName?: string;
  recipientSubDetails?: string;
  notes?: string;
  items?: PrintableDocumentItem[];
  formatGroupOverride?: DocumentFormatGroupId;
}

export const PrintableDocumentModal: React.FC<PrintableDocumentModalProps> = ({
  document,
  isOpen = true,
  onClose,
  title,
  documentNumber,
  documentDate,
  recipientLabel,
  recipientName,
  recipientSubDetails,
  notes,
  items: customItems,
  formatGroupOverride,
}) => {
  const {
    sites,
    items,
    teams,
    serializedUnits,
    currentTenant,
    config,
    currentUser,
    letterheadTemplates,
    activeTemplateId,
    activeTemplate: contextActiveTemplate,
    setActiveTemplateId,
    updateLetterheadTemplate,
    digitalSignatures,
    getEffectiveSectionFormat,
  } = useStock();

  // Selected template for this print session (auto-enriched with Tenant Company Details from StockContext)
  const [currentTemplateId, setCurrentTemplateId] = useState<string>(activeTemplateId);
  const [requestPrintMode, setRequestPrintMode] = useState<'request_note' | 'issue_note'>('request_note');
  const activeTemplate: LetterheadTemplate = contextActiveTemplate || letterheadTemplates[0];

  const tenantHeaderCompanyName =
    currentTenant?.companyName ||
    config?.companyName ||
    activeTemplate?.companyName ||
    'ISO REGISTERED ENTERPRISE';
  const tenantHeaderTel =
    currentTenant?.contactPhone ||
    config?.phone ||
    activeTemplate?.tel ||
    '';
  const tenantHeaderEmail =
    currentTenant?.contactEmail ||
    config?.email ||
    activeTemplate?.email ||
    '';
  const tenantHeaderAddress =
    config?.address ||
    activeTemplate?.address ||
    (currentTenant?.country ? `${currentTenant.country} — Head Office & Central Warehouse Operations` : 'Head Office & Central Warehouse Operations');
  const tenantHeaderMapUrl = resolveHqMapUrl(config, sites);
  const tenantHeaderMonogram =
    activeTemplate?.logoText || deriveCompanyMonogram(tenantHeaderCompanyName);

  // Determine which Company Format Group applies to this document
  const detectedGroupId: DocumentFormatGroupId = (() => {
    if (formatGroupOverride) return formatGroupOverride;
    if (document) {
      if (document.type === 'RETURN_VOUCHER') return 'RECEIPT_RETURN_FOC';
      return 'REQUISITION_ISSUE_USAGE';
    }
    const upperNum = (documentNumber || '').toUpperCase();
    const upperTitle = (title || '').toUpperCase();
    if (
      upperNum.startsWith('GRN') ||
      upperNum.startsWith('FOC') ||
      upperNum.startsWith('BRM') ||
      upperNum.startsWith('RV') ||
      upperTitle.includes('RETURN') ||
      upperTitle.includes('FREE-ISSUE') ||
      upperTitle.includes('RECEIPT') ||
      upperTitle.includes('GRN')
    ) {
      return 'RECEIPT_RETURN_FOC';
    }
    return 'REQUISITION_ISSUE_USAGE';
  })();

  const effectiveFormat = getEffectiveSectionFormat(detectedGroupId);
  const formatGroupMeta = COMPANY_FORMAT_GROUPS.find((g) => g.groupId === effectiveFormat.groupId) || COMPANY_FORMAT_GROUPS[0];

  // Live Sheet & Signer Customizer Drawer toggle
  const [showSignerEditor, setShowSignerEditor] = useState<boolean>(false);

  // Editable Signers & Metadata state
  const [customPreparedBy, setCustomPreparedBy] = useState<string>('');
  const [customDesigneePrepared, setCustomDesigneePrepared] = useState<string>('');
  const [customDepartmentPrepared, setCustomDepartmentPrepared] = useState<string>('');
  const [customPreparedSigId, setCustomPreparedSigId] = useState<string>('');

  const [customApprovedBy, setCustomApprovedBy] = useState<string>('');
  const [customDesigneeApproved, setCustomDesigneeApproved] = useState<string>('');
  const [customDepartmentApproved, setCustomDepartmentApproved] = useState<string>('');
  const [customApprovedSigId, setCustomApprovedSigId] = useState<string>('');

  const [customReviewedBy, setCustomReviewedBy] = useState<string>('');
  const [customRevSigId, setCustomRevSigId] = useState<string>('');

  const [customIssueNo, setCustomIssueNo] = useState<string>('01');
  const [customRevisionNo, setCustomRevisionNo] = useState<string>('00');
  const [customProjectCode, setCustomProjectCode] = useState<string>(
    effectiveFormat.formRefCode || 'ISO-9001-QMS-F01'
  );
  const [customSiteLocation, setCustomSiteLocation] = useState<string>(
    (sites.find((s) => s.isMainWarehouse)?.name || sites[0]?.name || 'CENTRAL WAREHOUSE').toUpperCase()
  );
  const [customDocNumber, setCustomDocNumber] = useState<string>('');
  const [customDate, setCustomDate] = useState<string>('');
  const [printWithImage, setPrintWithImage] = useState<boolean>(false);
  const [offDigitalSignature, setOffDigitalSignature] = useState<boolean>(
    Boolean(config?.offDigitalSignature)
  );

  useEffect(() => {
    setOffDigitalSignature(Boolean(config?.offDigitalSignature));
  }, [config?.offDigitalSignature, isOpen]);

  // Sync state whenever activeTemplate, effectiveFormat, or document changes
  useEffect(() => {
    if (activeTemplate) {
      const defaultOfficer = currentUser?.fullName || 'Authorized Officer';
      setCustomPreparedBy(
        effectiveFormat.signPreparedName ||
          activeTemplate.preparedBy ||
          activeTemplate.reviewedBy ||
          defaultOfficer
      );
      setCustomDesigneePrepared(
        effectiveFormat.signPreparedDesignation ||
          activeTemplate.designeePrepared ||
          'Storekeeper / Site Officer'
      );
      setCustomDepartmentPrepared(
        effectiveFormat.signPreparedDepartment ||
          activeTemplate.departmentPrepared ||
          'Warehouse & Site Logistics'
      );

      setCustomApprovedBy(
        effectiveFormat.signApprovedName ||
          (activeTemplate.approvedBy && activeTemplate.approvedBy !== 'Arthur Vance'
            ? activeTemplate.approvedBy
            : defaultOfficer)
      );
      setCustomDesigneeApproved(
        effectiveFormat.signApprovedDesignation ||
          activeTemplate.designeeApproved ||
          'Authorized Manager / Head of Operations'
      );
      setCustomDepartmentApproved(
        effectiveFormat.signApprovedDepartment ||
          activeTemplate.departmentApproved ||
          'Central Operations & Quality Control'
      );

      setCustomReviewedBy(
        effectiveFormat.signThirdName || activeTemplate.reviewedBy || defaultOfficer
      );
      setCustomIssueNo(activeTemplate.issueNo || '01');
      setCustomRevisionNo(activeTemplate.revisionNo || '00');
    }
  }, [activeTemplate, effectiveFormat, currentUser]);

  // Derive initial doc number & date
  useEffect(() => {
    setRequestPrintMode('request_note');
    if (document) {
      switch (document.type) {
        case 'REQUEST_NOTE': {
          setCustomDocNumber(document.data.requestNoteNumber);
          setCustomDate(
            document.data.requestedDate
              ? formatIsoToCountryYyyyMmDd(document.data.requestedDate)
              : getCountryTodayIsoDate()
          );
          const reqSite = sites.find((s) => s.id === document.data.siteId);
          if (reqSite) {
            setCustomSiteLocation(reqSite.name.toUpperCase());
          }
          if (document.data.requestedBy) {
            setCustomPreparedBy(document.data.requestedBy);
          }
          if (document.data.approvedBy) {
            setCustomApprovedBy(document.data.approvedBy);
          }
          break;
        }
        case 'ISSUE_NOTE': {
          setCustomDocNumber(document.data.issueNoteNumber);
          setCustomDate(
            document.data.issueDate
              ? formatIsoToCountryYyyyMmDd(document.data.issueDate)
              : getCountryTodayIsoDate()
          );
          const issSite = sites.find((s) => s.id === document.data.siteId);
          if (issSite) {
            setCustomSiteLocation(issSite.name.toUpperCase());
          }
          if (document.data.issuedBy) {
            setCustomPreparedBy(document.data.issuedBy);
          }
          break;
        }
        case 'RETURN_VOUCHER': {
          setCustomDocNumber(document.data.returnVoucherNumber);
          setCustomDate(
            document.data.returnDate
              ? formatIsoToCountryYyyyMmDd(document.data.returnDate)
              : getCountryTodayIsoDate()
          );
          const retSite = sites.find((s) => s.id === document.data.siteId);
          if (retSite) {
            setCustomSiteLocation(retSite.name.toUpperCase());
          }
          if (document.data.returnedBy) {
            setCustomPreparedBy(document.data.returnedBy);
          }
          break;
        }
        case 'TEAM_STOCK_REPORT': {
          setCustomDocNumber(`TSR-${Date.now().toString().slice(-4)}`);
          setCustomDate(getCountryTodayIsoDate());
          setCustomSiteLocation(document.data.site.name.toUpperCase());
          setCustomPreparedBy(document.data.team.teamLeaderName);
          break;
        }
      }
    } else {
      setCustomDocNumber(documentNumber || 'DOC-2026-0001');
      setCustomDate(
        documentDate ? formatIsoToCountryYyyyMmDd(documentDate) : getCountryTodayIsoDate()
      );
      setCustomProjectCode(effectiveFormat.formRefCode || 'ISO-9001-QMS');
    }
  }, [document, documentNumber, documentDate, sites, effectiveFormat.formRefCode]);

  useEffect(() => {
    if (typeof window !== 'undefined' && isOpen) {
      window.document.body.classList.add('has-print-modal');
      return () => {
        window.document.body.classList.remove('has-print-modal');
      };
    }
  }, [isOpen]);

  if (isOpen === false) return null;

  const [isProcessing, setIsProcessing] = useState<boolean>(false);
  const [statusNotice, setStatusNotice] = useState<string | null>(null);

  const handlePrint = async () => {
    setIsProcessing(true);
    setStatusNotice('Opening isolated A4 voucher print preview...');
    try {
      await printHtmlElement('letterhead-printable-area', `${customDocNumber || 'Voucher'}_Print`);
      setStatusNotice('✓ Isolated A4 voucher print dialog opened!');
    } catch (err) {
      console.warn('Print invocation warning, falling back to PDF download:', err);
      try {
        await downloadElementAsPdf('letterhead-printable-area', `${customDocNumber || 'Voucher'}_Print`);
        setStatusNotice('✓ A4 PDF downloaded successfully for printing!');
      } catch (e) {
        console.error('Fallback PDF download failed:', e);
      }
    } finally {
      setTimeout(() => {
        setIsProcessing(false);
        setTimeout(() => setStatusNotice(null), 3000);
      }, 1000);
    }
  };

  const handleDownloadPdf = async () => {
    setIsProcessing(true);
    setStatusNotice('Generating genuine A4 PDF document...');
    try {
      const docName = `${customDocNumber || 'Voucher'}_${tenantHeaderMonogram || 'ISO'}`;
      const ok = await downloadElementAsPdf('letterhead-printable-area', docName);
      if (ok) {
        setStatusNotice('✓ PDF generated and downloaded successfully!');
      } else {
        setStatusNotice('PDF generation encountered an issue. Please try Print.');
      }
    } catch (err) {
      console.error('Download PDF error:', err);
      setStatusNotice('PDF generation encountered an issue. Please try Print.');
    } finally {
      setTimeout(() => {
        setIsProcessing(false);
        setTimeout(() => setStatusNotice(null), 3000);
      }, 1200);
    }
  };

  // Find digital signatures strictly matched to each signer's name (or explicitly chosen ID)
  const findStrictSignature = (explicitId: string, name: string) => {
    if (explicitId) {
      return digitalSignatures.find((s) => s.id === explicitId);
    }
    const clean = (name || '')
      .replace(/\s*\(?\s*as\s+super\s+admin\s*\)?/gi, '')
      .trim()
      .toLowerCase();
    if (!clean) return undefined;
    const exact = digitalSignatures.find((s) => {
      const sigName = s.name.trim().toLowerCase();
      return sigName === clean || sigName.includes(clean) || clean.includes(sigName);
    });
    if (exact) return exact;
    const firstToken = clean.split(/\s+/)[0];
    if (firstToken && firstToken.length >= 2) {
      return digitalSignatures.find(
        (s) => s.name.trim().toLowerCase().split(/\s+/)[0] === firstToken
      );
    }
    return undefined;
  };

  const isPrepSigOff = offDigitalSignature || customPreparedSigId === '__OFF__';
  const isApprSigOff = offDigitalSignature || customApprovedSigId === '__OFF__';
  const isRevSigOff = offDigitalSignature || customRevSigId === '__OFF__';

  const prepSig = isPrepSigOff ? undefined : findStrictSignature(customPreparedSigId, customPreparedBy);
  const apprSig = isApprSigOff ? undefined : findStrictSignature(customApprovedSigId, customApprovedBy);
  const revSig = isRevSigOff ? undefined : findStrictSignature(customRevSigId, customReviewedBy);

  // Save current signers back to template as default
  const handleSaveAsTemplateDefault = () => {
    updateLetterheadTemplate({
      ...activeTemplate,
      preparedBy: customPreparedBy,
      designeePrepared: customDesigneePrepared,
      departmentPrepared: customDepartmentPrepared,
      approvedBy: customApprovedBy,
      designeeApproved: customDesigneeApproved,
      departmentApproved: customDepartmentApproved,
      reviewedBy: customReviewedBy,
      issueNo: customIssueNo,
      revisionNo: customRevisionNo,
    });
  };

  // Dynamic Table Styling from effectiveFormat
  const isModernGrid = effectiveFormat.gridStyle === 'modern_corporate';
  const isMinimalGrid = effectiveFormat.gridStyle === 'minimal_iso';
  const tableHeaderStyle: React.CSSProperties = isModernGrid
    ? { backgroundColor: effectiveFormat.accentColor || '#0f172a', color: '#ffffff' }
    : isMinimalGrid
    ? { backgroundColor: '#f8fafc', color: '#0f172a', borderBottom: `2px solid ${effectiveFormat.accentColor || '#0f172a'}` }
    : { backgroundColor: '#f1f5f9', color: '#000000' };

  const colNo = effectiveFormat.colItemNoLabel || 'Item No';
  const colDesc = effectiveFormat.colDescriptionLabel || 'Item Description';
  const colUnit = effectiveFormat.colUnitLabel || 'Unit';
  const colQty = effectiveFormat.colQtyLabel || 'Quantity';
  const colSec = effectiveFormat.colSecondaryLabel || 'Category';
  const colRem = effectiveFormat.colRemarksLabel || 'Remarks / Condition';

  const renderSerialBadges = (
    serials?: string[],
    label = 'Serial No(s):',
    tone: 'default' | 'amber' = 'default'
  ) => {
    const cleanSerials = Array.from(
      new Set((serials || []).map((s) => (s || '').trim()).filter(Boolean))
    );
    if (cleanSerials.length === 0) return null;
    const badgeClasses =
      tone === 'amber'
        ? 'border-amber-500 bg-amber-50 text-amber-950'
        : 'border-slate-500 bg-slate-100 text-slate-950';
    return (
      <div className="mt-1 flex flex-wrap items-center gap-1">
        <span className="text-[10px] font-bold uppercase tracking-wide text-slate-700 mr-0.5">
          {label}
        </span>
        {cleanSerials.map((sn) => (
          <span
            key={sn}
            className={`inline-block font-mono text-[11px] font-bold px-1.5 py-0.5 rounded border leading-tight ${badgeClasses}`}
          >
            {sn}
          </span>
        ))}
      </div>
    );
  };

  // Render items table based on document type
  const renderTableAndBody = () => {
    if (!document) {
      const displayTitle = effectiveFormat.customMainTitle || title || 'OFFICIAL INVENTORY VOUCHER';
      return (
        <div className="space-y-4">
          <div className="text-center my-2.5">
            <h2
              className="text-base font-extrabold uppercase tracking-wide inline-block px-4 py-1 rounded"
              style={
                isModernGrid
                  ? { backgroundColor: effectiveFormat.accentColor || '#0f172a', color: '#ffffff' }
                  : { color: effectiveFormat.accentColor || '#0f172a' }
              }
            >
              {displayTitle}
            </h2>
          </div>

          {(recipientName || recipientLabel || notes) && (
            <div className="grid grid-cols-2 gap-4 bg-slate-50/90 p-3.5 rounded border border-slate-300 text-[13px] text-slate-800 mb-2">
              <div>
                <div className="font-bold text-slate-900 mb-0.5">
                  {recipientLabel || 'RECIPIENT / DESTINATION'}:
                </div>
                <div className="font-semibold text-slate-900">{recipientName}</div>
                {recipientSubDetails && <div className="text-xs text-slate-700 mt-0.5">{recipientSubDetails}</div>}
              </div>
              <div>
                <div className="font-bold text-slate-900 mb-0.5">PURPOSE / NOTES:</div>
                <div className="text-slate-700 text-xs">{notes || 'Standard logistics transaction processed.'}</div>
              </div>
            </div>
          )}

          <div className="border border-black">
            <table className="w-full text-[13px] border-collapse">
              <thead>
                <tr className="font-bold text-center border-b border-black" style={tableHeaderStyle}>
                  <th className="py-2 px-1.5 w-[7%] border-r border-black/40 font-extrabold">{colNo}</th>
                  <th className="py-2 px-2 w-[41%] text-left border-r border-black/40 font-extrabold">{colDesc}</th>
                  <th className="py-2 px-1 w-[14%] border-r border-black/40 font-extrabold">{colSec}</th>
                  <th className="py-2 px-1 w-[8%] border-r border-black/40 font-extrabold">{colUnit}</th>
                  <th className="py-2 px-1.5 w-[14%] border-r border-black/40 font-extrabold text-right">{colQty}</th>
                  <th className="py-2 px-2 w-[16%] text-left font-extrabold">{colRem}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-black text-black bg-white/90">
                {!customItems || customItems.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-4 text-center text-slate-500 italic">
                      No material items specified in this voucher.
                    </td>
                  </tr>
                ) : (
                  customItems.map((item, idx) => {
                    const matchedItm = items.find(
                      (i) =>
                        i.itemCode.toUpperCase() === (item.itemCode || '').toUpperCase() ||
                        i.itemName === item.itemName
                    );
                    const imgUrl = matchedItm?.imageUrl;
                    return (
                      <tr key={idx} className="h-8">
                        <td className="py-2 px-1.5 text-center font-mono border-r border-black">{idx + 1}</td>
                        <td className="py-2 px-2 text-left border-r border-black font-medium">
                          <div className="flex items-center gap-2">
                            {printWithImage && imgUrl && (
                              <img
                                src={imgUrl}
                                alt={item.itemName}
                                className="w-8 h-8 object-cover rounded border border-slate-400 shrink-0 bg-white"
                              />
                            )}
                            <div>
                              <span className="font-mono font-bold mr-1.5">{item.itemCode}</span>
                              {matchedItm && isMachineryItem(matchedItm) && (
                                <span className="text-[11px] font-bold bg-slate-200 px-1.5 py-0.5 rounded mr-1">
                                  [Machinery]
                                </span>
                              )}
                              <span>{item.itemName}</span>
                              {renderSerialBadges(item.serialNumbers)}
                            </div>
                          </div>
                        </td>
                        <td className="py-2 px-1 text-center border-r border-black text-slate-700">{item.category || 'General'}</td>
                        <td className="py-2 px-1 text-center font-mono border-r border-black">{item.unit || 'Nos'}</td>
                        <td className="py-2 px-1.5 text-right font-mono font-bold border-r border-black">{formatNumber(item.quantity)}</td>
                        <td className="py-2 px-2 text-left text-slate-700 text-xs">{item.remarks || 'Verified / Logged'}</td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      );
    }

    switch (document.type) {
      case 'REQUEST_NOTE': {
        const req = document.data;
        const site = sites.find((s) => s.id === req.siteId);
        const sourceSite = req.sourceSiteId ? sites.find((s) => s.id === req.sourceSiteId) : undefined;
        const parentSite = site?.parentSiteId ? sites.find((s) => s.id === site.parentSiteId) : undefined;
        const resolvedSourceLabel =
          req.sourceSiteName ||
          sourceSite?.name ||
          (site?.parentSiteName ? `${site.parentSiteName} (Parent Branch)` : '') ||
          (parentSite ? `${parentSite.name} (Parent Branch)` : '') ||
          'Main Central Warehouse (HQ Logistics)';

        const isApprovedOrAccepted = req.status === 'Approved / In-Transit' || req.status === 'Accepted';
        const isIssueSlipView = isApprovedOrAccepted && requestPrintMode === 'issue_note';
        const heldItemsCount = isApprovedOrAccepted
          ? req.items.filter((row) => Boolean(row.willNotIssue) || row.approvedQty === 0).length
          : 0;
        const renderedRows = isIssueSlipView
          ? req.items.filter((row) => !row.willNotIssue && (row.approvedQty ?? row.requestedQty) > 0)
          : req.items;

        return (
          <div className="space-y-4">
            <div className="text-center my-2.5">
              <h2
                className="text-base font-extrabold uppercase tracking-wide inline-block px-4 py-1 rounded"
                style={
                  isModernGrid
                    ? { backgroundColor: effectiveFormat.accentColor || '#0f172a', color: '#ffffff' }
                    : { color: effectiveFormat.accentColor || '#0f172a' }
                }
              >
                {isIssueSlipView
                  ? 'APPROVED STOCK ISSUE & SITE DISPATCH NOTE'
                  : effectiveFormat.customMainTitle || 'MATERIAL REQUISITION & TRANSFER NOTE'}
              </h2>
            </div>

            <div className="grid grid-cols-2 gap-4 bg-slate-50/90 p-3.5 rounded border border-slate-300 text-[13px] text-slate-800 mb-2">
              <div>
                <div className="font-bold text-slate-900">SOURCE WAREHOUSE / SUPPLYING BRANCH:</div>
                <div>{resolvedSourceLabel}</div>
                {(() => {
                  const effectiveSourceSite = sourceSite || parentSite || sites.find((s) => s.isMainWarehouse && !s.isDeleted);
                  const sourceMapUrl = resolveSiteMapUrl(effectiveSourceSite) || (!sourceSite && !parentSite ? tenantHeaderMapUrl : '');
                  if (!sourceMapUrl) return null;
                  return (
                    <div className="text-[11px] text-blue-700 break-all mt-0.5">
                      Map:{' '}
                      <a href={sourceMapUrl} target="_blank" rel="noopener noreferrer" className="underline">
                        {sourceMapUrl}
                      </a>
                    </div>
                  );
                })()}
                <div className="mt-1 font-bold text-slate-900">REQUISITION PURPOSE:</div>
                <div className="italic text-xs">{req.purpose || 'Site maintenance & installation project'}</div>
              </div>
              <div>
                <div className="font-bold text-slate-900">
                  {site?.parentSiteId ? 'DESTINATION SUB-SITE BRANCH:' : 'DESTINATION BRANCH SITE:'}
                </div>
                <div className="font-semibold text-slate-900">
                  {site?.name}
                  {site?.parentSiteId && (site.parentSiteName || parentSite?.name) && (
                    <span className="text-xs font-normal text-slate-700">
                      {' '}(Sub-Site under {site.parentSiteName || parentSite?.name})
                    </span>
                  )}
                </div>
                <div>Location: {site?.location} | Supervisor: {site?.supervisorName}</div>
                {resolveSiteMapUrl(site) && (
                  <div className="text-[11px] text-blue-700 break-all mt-0.5">
                    Map:{' '}
                    <a
                      href={resolveSiteMapUrl(site)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="underline"
                    >
                      {resolveSiteMapUrl(site)}
                    </a>
                  </div>
                )}
                <div className="mt-1 font-mono text-xs">
                  Priority: <strong className="text-slate-900">{req.priority}</strong> | Status: <strong>{req.status}</strong>
                </div>
              </div>
            </div>

            <div className="border border-black">
              <table className="w-full text-[13px] border-collapse">
                <thead>
                  <tr className="font-bold text-center border-b border-black" style={tableHeaderStyle}>
                    <th className="py-2 px-1.5 w-[6%] border-r border-black/40 font-extrabold">{colNo}</th>
                    <th className="py-2 px-2 w-[42%] text-left border-r border-black/40 font-extrabold">{colDesc}</th>
                    <th className="py-2 px-1 w-[8%] border-r border-black/40 font-extrabold">{colUnit}</th>
                    <th className="py-2 px-1.5 w-[14%] border-r border-black/40 font-extrabold text-right">Requested Qty</th>
                    <th className="py-2 px-1.5 w-[14%] border-r border-black/40 font-extrabold text-right">
                      {isIssueSlipView ? 'Issued Qty' : 'Approved Qty'}
                    </th>
                    <th className="py-2 px-1.5 w-[16%] text-right font-extrabold">Received Qty</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-black text-black bg-white/90">
                  {renderedRows.map((row, idx) => {
                    const itm = items.find((i) => i.id === row.itemId);
                    const isNotIssued =
                      isApprovedOrAccepted && (Boolean(row.willNotIssue) || row.approvedQty === 0);
                    const fallbackInTransitSerials =
                      (!row.serialNumbers || row.serialNumbers.length === 0) &&
                      req.status === 'Approved / In-Transit'
                        ? serializedUnits
                            .filter(
                              (u) =>
                                !u.isDeleted &&
                                u.inTransitRequestId === req.id &&
                                u.itemId === row.itemId
                            )
                            .map((u) => u.serialNumber)
                        : [];
                    const dispatchedSerials =
                      row.serialNumbers && row.serialNumbers.length > 0
                        ? row.serialNumbers
                        : fallbackInTransitSerials;
                    const receivedSerials = row.receivedSerialNumbers || [];
                    const discrepancySerials = row.discrepancySerialNumbers || [];
                    const hasSerialDiscrepancy = discrepancySerials.length > 0;
                    const primarySerials =
                      dispatchedSerials.length > 0 ? dispatchedSerials : receivedSerials;
                    return (
                      <tr key={row.itemId} className={`h-8 ${isNotIssued ? 'bg-slate-50 text-slate-600' : ''}`}>
                        <td className="py-2 px-1.5 text-center font-mono border-r border-black">{idx + 1}</td>
                        <td className="py-2 px-2 text-left border-r border-black font-medium">
                          <div className="flex items-center gap-2">
                            {printWithImage && itm?.imageUrl && (
                              <img
                                src={itm.imageUrl}
                                alt={itm.itemName}
                                className="w-8 h-8 object-cover rounded border border-slate-400 shrink-0 bg-white"
                              />
                            )}
                            <div>
                              <span className="font-mono font-bold mr-1.5">{itm?.itemCode}</span>
                              {itm && isMachineryItem(itm) && (
                                <span className="text-[11px] font-bold bg-slate-200 px-1.5 py-0.5 rounded mr-1">
                                  [Machinery]
                                </span>
                              )}
                              <span>{itm?.itemName}</span>
                              {isNotIssued && (
                                <span className="ml-1.5 text-[11px] font-bold uppercase px-1.5 py-0.5 rounded bg-amber-100 text-amber-900 border border-amber-400">
                                  {row.shortfallStatus === 'out-of-stock' ? 'Out of Stock (0 Sent)' : 'Will Not Issue'}
                                </span>
                              )}
                              {!isNotIssued &&
                                isApprovedOrAccepted &&
                                row.approvedQty !== undefined &&
                                row.approvedQty < row.requestedQty && (
                                  <span className="ml-1.5 text-[11px] font-bold px-1.5 py-0.5 rounded bg-slate-100 text-slate-800 border border-slate-400">
                                    Short-Closed: {formatNumber(row.shortClosedQty ?? (row.requestedQty - row.approvedQty))}
                                  </span>
                                )}
                              {!isNotIssued && !hasSerialDiscrepancy && renderSerialBadges(primarySerials)}
                              {!isNotIssued && hasSerialDiscrepancy && (
                                <>
                                  {renderSerialBadges(dispatchedSerials, 'Dispatched S/N:')}
                                  {renderSerialBadges(receivedSerials, 'Received S/N:')}
                                  {renderSerialBadges(discrepancySerials, 'Short / Missing S/N:', 'amber')}
                                </>
                              )}
                            </div>
                          </div>
                        </td>
                        <td className="py-2 px-1 text-center font-mono border-r border-black">{itm?.unit}</td>
                        <td className="py-2 px-1.5 text-right font-mono border-r border-black">{formatNumber(row.requestedQty)}</td>
                        <td className="py-2 px-1.5 text-right font-mono font-medium border-r border-black">
                          {isNotIssued
                            ? '0 (Not Issued)'
                            : row.approvedQty !== undefined
                            ? formatNumber(row.approvedQty)
                            : '—'}
                        </td>
                        <td className="py-2 px-1.5 text-right font-mono font-bold text-slate-900">
                          {isNotIssued
                            ? '0'
                            : row.receivedQty !== undefined
                            ? formatNumber(row.receivedQty)
                            : row.approvedQty !== undefined
                            ? formatNumber(row.approvedQty)
                            : '—'}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {isIssueSlipView && heldItemsCount > 0 && (
              <div className="p-2.5 bg-amber-50 border border-amber-300 rounded text-xs text-amber-950">
                <strong>Dispatch Scope Notice:</strong> {heldItemsCount} item(s) originally requested on{' '}
                <span className="font-mono font-bold">{req.requestNoteNumber}</span> were marked{' '}
                <strong>Will Not Issue</strong> and remain recorded on the official Request Note while excluded from this Site Dispatch / Issue Note.
              </div>
            )}

            {!isIssueSlipView && heldItemsCount > 0 && (
              <div className="p-2.5 bg-slate-50 border border-slate-300 rounded text-xs text-slate-800">
                <strong>Requisition Audit Notice:</strong> All {req.items.length} requested item(s) are preserved above.{' '}
                {heldItemsCount} item(s) marked <strong>Will Not Issue (0)</strong> were withheld by approving store/admin and excluded from site dispatch.
              </div>
            )}

            {req.acceptanceNotes && (
              <div className="p-2.5 bg-slate-50 border border-slate-200 rounded text-xs text-slate-800">
                <strong className="text-slate-900">Site Receiving Remarks:</strong> {req.acceptanceNotes}
              </div>
            )}
          </div>
        );
      }

      case 'ISSUE_NOTE': {
        const iss = document.data;
        const site = sites.find((s) => s.id === iss.siteId);
        const team = teams.find((t) => t.id === iss.teamId);
        return (
          <div className="space-y-4">
            <div className="text-center my-2.5">
              <h2
                className="text-base font-extrabold uppercase tracking-wide inline-block px-4 py-1 rounded"
                style={
                  isModernGrid
                    ? { backgroundColor: effectiveFormat.accentColor || '#0f172a', color: '#ffffff' }
                    : { color: effectiveFormat.accentColor || '#0f172a' }
                }
              >
                {effectiveFormat.customMainTitle || 'DAILY FIELD DISPATCH & ISSUE NOTE'}
              </h2>
            </div>

            <div className="grid grid-cols-2 gap-4 bg-slate-50/90 p-3.5 rounded border border-slate-300 text-[13px] text-slate-800 mb-2">
              <div>
                <div className="font-bold text-slate-900">ISSUED TO FIELD TEAM:</div>
                <div className="font-bold text-slate-900">{team?.teamName}</div>
                <div>Team Leader: <strong className="text-slate-900">{team?.teamLeaderName}</strong></div>
                <div>Phone: {team?.contactPhone} | Crew: {team?.crewSize} technicians</div>
              </div>
              <div>
                <div className="font-bold text-slate-900">ISSUING BRANCH & PROJECT:</div>
                <div>Branch Yard: <strong className="text-slate-900">{site?.name}</strong></div>
                {site?.location && <div>Location: {site.location}</div>}
                {resolveSiteMapUrl(site) && (
                  <div className="text-[11px] text-blue-700 break-all">
                    Map:{' '}
                    <a
                      href={resolveSiteMapUrl(site)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="underline"
                    >
                      {resolveSiteMapUrl(site)}
                    </a>
                  </div>
                )}
                <div>Work Order / Ref: <span className="font-mono font-semibold">{iss.workOrderRef}</span></div>
                <div>Issued By: <span className="font-medium">{iss.issuedBy}</span></div>
              </div>
            </div>

            <div className="border border-black">
              <table className="w-full text-[13px] border-collapse">
                <thead>
                  <tr className="font-bold text-center border-b border-black" style={tableHeaderStyle}>
                    <th className="py-2 px-1.5 w-[6%] border-r border-black/40 font-extrabold">{colNo}</th>
                    <th className="py-2 px-2 w-[48%] text-left border-r border-black/40 font-extrabold">{colDesc}</th>
                    <th className="py-2 px-1 w-[10%] border-r border-black/40 font-extrabold">{colUnit}</th>
                    <th className="py-2 px-1.5 w-[18%] border-r border-black/40 font-extrabold text-right">{colQty}</th>
                    <th className="py-2 px-2 w-[18%] text-left font-extrabold">{colRem}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-black text-black bg-white/90">
                  {iss.items.map((row, idx) => {
                    const itm = items.find((i) => i.id === row.itemId);
                    return (
                      <tr key={row.itemId} className="h-8">
                        <td className="py-2 px-1.5 text-center font-mono border-r border-black">{idx + 1}</td>
                        <td className="py-2 px-2 text-left border-r border-black font-medium">
                          <div className="flex items-center gap-2">
                            {printWithImage && itm?.imageUrl && (
                              <img
                                src={itm.imageUrl}
                                alt={itm.itemName}
                                className="w-8 h-8 object-cover rounded border border-slate-400 shrink-0 bg-white"
                              />
                            )}
                            <div>
                              <span className="font-mono font-bold mr-1.5">{itm?.itemCode}</span>
                              {itm && isMachineryItem(itm) && (
                                <span className="text-[11px] font-bold bg-slate-200 px-1.5 py-0.5 rounded mr-1">
                                  [Machinery]
                                </span>
                              )}
                              <span>{itm?.itemName}</span>
                              {renderSerialBadges(row.serialNumbers)}
                            </div>
                          </div>
                        </td>
                        <td className="py-2 px-1 text-center font-mono border-r border-black">{itm?.unit}</td>
                        <td className="py-2 px-1.5 text-right font-mono font-bold text-slate-900 border-r border-black">
                          {formatNumber(row.quantity)}
                        </td>
                        <td className="py-2 px-2 text-left text-slate-700 text-xs">Issued to Crew</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {iss.notes && (
              <div className="p-2.5 bg-slate-50 border border-slate-200 rounded text-xs text-slate-800">
                <strong className="text-slate-900">Dispatch Remarks:</strong> {iss.notes}
              </div>
            )}
          </div>
        );
      }

      case 'RETURN_VOUCHER': {
        const ret = document.data;
        const site = sites.find((s) => s.id === ret.siteId);
        const team = teams.find((t) => t.id === ret.teamId);
        return (
          <div className="space-y-4">
            <div className="text-center my-2.5">
              <h2
                className="text-base font-extrabold uppercase tracking-wide inline-block px-4 py-1 rounded"
                style={
                  isModernGrid
                    ? { backgroundColor: effectiveFormat.accentColor || '#0f172a', color: '#ffffff' }
                    : { color: effectiveFormat.accentColor || '#0f172a' }
                }
              >
                {effectiveFormat.customMainTitle || 'TEAM STOCK RETURN VOUCHER (TO BRANCH YARD)'}
              </h2>
            </div>

            <div className="grid grid-cols-2 gap-4 bg-slate-50/90 p-3.5 rounded border border-slate-300 text-[13px] text-slate-800 mb-2">
              <div>
                <div className="font-bold text-slate-900">RETURNING FIELD TEAM:</div>
                <div className="font-bold text-slate-900">{team?.teamName}</div>
                <div>Leader: {team?.teamLeaderName} | Returned By: {ret.returnedBy}</div>
              </div>
              <div>
                <div className="font-bold text-slate-900">RECEIVING BRANCH SITE:</div>
                <div className="font-semibold text-slate-900">{site?.name}</div>
                <div>Location: {site?.location} | Supervisor: {site?.supervisorName}</div>
                {resolveSiteMapUrl(site) && (
                  <div className="text-[11px] text-blue-700 break-all mt-0.5">
                    Map:{' '}
                    <a
                      href={resolveSiteMapUrl(site)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="underline"
                    >
                      {resolveSiteMapUrl(site)}
                    </a>
                  </div>
                )}
              </div>
            </div>

            <div className="border border-black">
              <table className="w-full text-[13px] border-collapse">
                <thead>
                  <tr className="font-bold text-center border-b border-black" style={tableHeaderStyle}>
                    <th className="py-2 px-1.5 w-[6%] border-r border-black/40 font-extrabold">{colNo}</th>
                    <th className="py-2 px-2 w-[44%] text-left border-r border-black/40 font-extrabold">{colDesc}</th>
                    <th className="py-2 px-1 w-[8%] border-r border-black/40 font-extrabold">{colUnit}</th>
                    <th className="py-2 px-1.5 w-[14%] border-r border-black/40 font-extrabold text-right">{colQty}</th>
                    <th className="py-2 px-1.5 w-[14%] border-r border-black/40 font-extrabold text-center">{colSec}</th>
                    <th className="py-2 px-2 w-[14%] text-left font-extrabold">{colRem}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-black text-black bg-white/90">
                  {(() => {
                    const rowsToRender =
                      ret.batchItems && ret.batchItems.length > 0
                        ? ret.batchItems
                        : [{ itemId: ret.itemId, quantity: ret.quantity, condition: ret.condition, serialNumbers: ret.serialNumbers }];

                    return rowsToRender.map((row, idx) => {
                      const itm = items.find((i) => i.id === row.itemId);
                      const rowSerials =
                        row.serialNumbers && row.serialNumbers.length > 0
                          ? row.serialNumbers
                          : rowsToRender.length === 1
                          ? ret.serialNumbers
                          : undefined;
                      return (
                        <tr key={`${row.itemId}-${idx}`} className="h-8">
                          <td className="py-2 px-1.5 text-center font-mono border-r border-black">{idx + 1}</td>
                          <td className="py-2 px-2 text-left border-r border-black font-medium">
                            <div className="flex items-center gap-2">
                              {printWithImage && itm?.imageUrl && (
                                <img
                                  src={itm.imageUrl}
                                  alt={itm.itemName}
                                  className="w-8 h-8 object-cover rounded border border-slate-400 shrink-0 bg-white"
                                />
                              )}
                              <div>
                                <span className="font-mono font-bold mr-1.5">{itm?.itemCode || 'CODE'}</span>
                                {itm && isMachineryItem(itm) && (
                                  <span className="text-[11px] font-bold bg-slate-200 px-1.5 py-0.5 rounded mr-1">
                                    [Machinery]
                                  </span>
                                )}
                                <span>{itm?.itemName || 'Material Item'}</span>
                                {renderSerialBadges(rowSerials)}
                              </div>
                            </div>
                          </td>
                          <td className="py-2 px-1 text-center font-mono border-r border-black">{itm?.unit || 'Nos'}</td>
                          <td className="py-2 px-1.5 text-right font-mono font-bold text-slate-900 border-r border-black">
                            {formatNumber(row.quantity)}
                          </td>
                          <td className="py-2 px-1.5 text-center text-xs font-semibold border-r border-black">
                            {row.condition}
                          </td>
                          <td className="py-2 px-2 text-left text-slate-700 text-xs">{ret.reason}</td>
                        </tr>
                      );
                    });
                  })()}
                </tbody>
              </table>
            </div>
          </div>
        );
      }

      case 'TEAM_STOCK_REPORT': {
        const rep = document.data;
        const prevSitesToReturn = rep.previousSitesStockToReturn || [];
        return (
          <div className="space-y-4">
            <div className="text-center my-2.5">
              <h2
                className="text-base font-extrabold uppercase tracking-wide inline-block px-4 py-1 rounded"
                style={
                  isModernGrid
                    ? { backgroundColor: effectiveFormat.accentColor || '#0f172a', color: '#ffffff' }
                    : { color: effectiveFormat.accentColor || '#0f172a' }
                }
              >
                {effectiveFormat.customMainTitle || 'FIELD TEAM IN-HAND STOCK BALANCE AUDIT (SITE-SEPARATED)'}
              </h2>
            </div>

            <div className="grid grid-cols-2 gap-4 bg-slate-50/90 p-3.5 rounded border border-slate-300 text-[13px] text-slate-800 mb-2">
              <div>
                <div className="font-bold text-slate-900">AUDITED FIELD TEAM:</div>
                <div className="font-bold text-slate-900">{rep.team.teamName}</div>
                <div>Leader: {rep.team.teamLeaderName} | Crew Size: {rep.team.crewSize}</div>
              </div>
              <div>
                <div className="font-bold text-slate-900">CURRENT ASSIGNED SITE:</div>
                <div className="font-semibold text-slate-900">{rep.site.name}</div>
                {rep.site.location && <div className="text-xs text-slate-700">Location: {rep.site.location}</div>}
                {resolveSiteMapUrl(rep.site) && (
                  <div className="text-[11px] text-blue-700 break-all">
                    Map:{' '}
                    <a
                      href={resolveSiteMapUrl(rep.site)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="underline"
                    >
                      {resolveSiteMapUrl(rep.site)}
                    </a>
                  </div>
                )}
                <div>
                  {rep.site.name} Active Stock: <strong className="font-mono">{formatNumber(rep.totalUnitsHeld)} units</strong>
                </div>
                {prevSitesToReturn.map((prevGrp) => (
                  <div key={prevGrp.siteId} className="text-amber-900 font-bold">
                    Stock to Return - {prevGrp.siteName}: <strong className="font-mono">{formatNumber(prevGrp.totalUnitsHeld)} units</strong>
                  </div>
                ))}
              </div>
            </div>

            {/* Section 1: Unreturned Stock from Previous Site(s) — Stock to Return - [Site Name] */}
            {prevSitesToReturn.map((prevGrp) => (
              <div key={prevGrp.siteId} className="border-2 border-black mb-3">
                <div className="bg-amber-100 text-black font-extrabold text-xs px-2.5 py-2 border-b border-black flex items-center justify-between">
                  <span>STOCK TO RETURN - {prevGrp.siteName.toUpperCase()} (CANNOT BE USED AT {rep.site.name.toUpperCase()})</span>
                  <span className="font-mono">TOTAL TO RETURN: {formatNumber(prevGrp.totalUnitsHeld)} UNITS</span>
                </div>
                <table className="w-full text-[13px] border-collapse">
                  <thead>
                    <tr className="font-bold text-center border-b border-black" style={tableHeaderStyle}>
                      <th className="py-2 px-1.5 w-[6%] border-r border-black/40 font-extrabold">{colNo}</th>
                      <th className="py-2 px-2 w-[44%] text-left border-r border-black/40 font-extrabold">{colDesc}</th>
                      <th className="py-2 px-1 w-[8%] border-r border-black/40 font-extrabold">{colUnit}</th>
                      <th className="py-2 px-1.5 w-[14%] border-r border-black/40 font-extrabold text-right">Issued ({prevGrp.siteName})</th>
                      <th className="py-2 px-1.5 w-[14%] border-r border-black/40 font-extrabold text-right">Returned ({prevGrp.siteName})</th>
                      <th className="py-2 px-1.5 w-[14%] text-right font-extrabold">Stock to Return</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-black text-black bg-white/90">
                    {prevGrp.items
                      .filter((r) => r.currentInHand > 0 || r.totalIssued > 0)
                      .map((row, idx) => {
                        const itm = items.find((i) => i.id === row.itemId || i.itemCode === row.itemCode);
                        return (
                          <tr key={`${prevGrp.siteId}-${row.itemId}`} className="h-8">
                            <td className="py-2 px-1.5 text-center font-mono border-r border-black">{idx + 1}</td>
                            <td className="py-2 px-2 text-left border-r border-black font-medium">
                              <div className="flex items-center gap-2">
                                {printWithImage && itm?.imageUrl && (
                                  <img
                                    src={itm.imageUrl}
                                    alt={row.itemName}
                                    className="w-8 h-8 object-cover rounded border border-slate-400 shrink-0 bg-white"
                                  />
                                )}
                                <div>
                                  <span className="font-mono font-bold mr-1.5">{row.itemCode}</span>
                                  <span>{row.itemName}</span>
                                  <span className="ml-1.5 text-[11px] font-bold uppercase px-1.5 py-0.5 rounded bg-amber-100 border border-black/40">
                                    Stock to Return - {prevGrp.siteName}
                                  </span>
                                </div>
                              </div>
                            </td>
                            <td className="py-1.5 px-1 text-center font-mono border-r border-black">{row.unit}</td>
                            <td className="py-1.5 px-1.5 text-right font-mono border-r border-black">{formatNumber(row.totalIssued)}</td>
                            <td className="py-1.5 px-1.5 text-right font-mono border-r border-black">{formatNumber(row.totalReturned)}</td>
                            <td className="py-1.5 px-1.5 text-right font-mono font-bold text-slate-900">{formatNumber(row.currentInHand)}</td>
                          </tr>
                        );
                      })}
                  </tbody>
                </table>
              </div>
            ))}

            {/* Section 2: Current Assigned Site Usable Stock */}
            <div className="border border-black">
              <div className="bg-slate-100 text-black font-extrabold text-[13px] px-3 py-2 border-b border-black flex items-center justify-between">
                <span>{rep.site.name.toUpperCase()} — ACTIVE SITE STOCK (USABLE ONLY AT {rep.site.name.toUpperCase()})</span>
                <span className="font-mono">ACTIVE USABLE: {formatNumber(rep.totalUnitsHeld)} UNITS</span>
              </div>
              <table className="w-full text-[13px] border-collapse">
                <thead>
                  <tr className="font-bold text-center border-b border-black" style={tableHeaderStyle}>
                    <th className="py-2 px-2 w-[6%] border-r border-black/40 font-extrabold">{colNo}</th>
                    <th className="py-2 px-2.5 w-[44%] text-left border-r border-black/40 font-extrabold">{colDesc}</th>
                    <th className="py-2 px-1.5 w-[8%] border-r border-black/40 font-extrabold">{colUnit}</th>
                    <th className="py-2 px-2 w-[14%] border-r border-black/40 font-extrabold text-right">Issued ({rep.site.name})</th>
                    <th className="py-2 px-2 w-[14%] border-r border-black/40 font-extrabold text-right">Returned ({rep.site.name})</th>
                    <th className="py-2 px-2 w-[14%] text-right font-extrabold">In Hand ({rep.site.name})</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-black text-black bg-white/90">
                  {rep.items.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="py-3 text-center text-slate-500 italic">
                        No stock issued under {rep.site.name}.
                      </td>
                    </tr>
                  ) : (
                    rep.items.map((row, idx) => {
                      const itm = items.find((i) => i.id === row.itemId || i.itemCode === row.itemCode);
                      const teamHeldSerials = serializedUnits
                        .filter(
                          (u) =>
                            !u.isDeleted &&
                            u.itemId === row.itemId &&
                            u.currentLocationType === 'Team' &&
                            u.currentLocationId === rep.team.id &&
                            u.status !== 'Scrapped' &&
                            u.status !== 'Consumed' &&
                            u.status !== 'Returned to Supplier'
                        )
                        .map((u) => u.serialNumber);
                      return (
                        <tr key={row.itemId} className="h-7">
                          <td className="py-1.5 px-1.5 text-center font-mono border-r border-black">{idx + 1}</td>
                          <td className="py-1.5 px-2 text-left border-r border-black font-medium">
                            <div className="flex items-center gap-2">
                              {printWithImage && itm?.imageUrl && (
                                <img
                                  src={itm.imageUrl}
                                  alt={row.itemName}
                                  className="w-8 h-8 object-cover rounded border border-slate-400 shrink-0 bg-white"
                                />
                              )}
                              <div>
                                <span className="font-mono font-bold mr-1.5">{row.itemCode}</span>
                                {itm && isMachineryItem(itm) && (
                                  <span className="text-[11px] font-bold bg-slate-200 px-1.5 py-0.5 rounded mr-1">
                                    [Machinery]
                                  </span>
                                )}
                                <span>{row.itemName}</span>
                                {renderSerialBadges(teamHeldSerials)}
                              </div>
                            </div>
                          </td>
                          <td className="py-1.5 px-1 text-center font-mono border-r border-black">{row.unit}</td>
                          <td className="py-1.5 px-1.5 text-right font-mono border-r border-black">{formatNumber(row.totalIssued)}</td>
                          <td className="py-1.5 px-1.5 text-right font-mono border-r border-black">{formatNumber(row.totalReturned)}</td>
                          <td className="py-1.5 px-1.5 text-right font-mono font-bold text-slate-900">{formatNumber(row.currentInHand)}</td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        );
      }
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-3 sm:p-4 backdrop-blur-xs overflow-y-auto">
      <div className="bg-white rounded-xl shadow-2xl max-w-4xl w-full max-h-[95vh] flex flex-col border border-slate-200">
        {/* Top Control Bar (Hidden on window.print()) */}
        <div className="no-print px-5 py-3 border-b border-slate-200 bg-slate-900 text-white rounded-t-xl flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <FileText className="w-5 h-5 text-emerald-400" />
            <div>
              <div className="font-bold text-sm flex items-center gap-2">
                <span>Official Voucher Print Preview</span>
                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/20 text-emerald-300 border border-emerald-500/40">
                  {formatGroupMeta.groupCode} {effectiveFormat.isCustomUploaded ? '• Custom Format Active' : '• Standard Format'}
                </span>
              </div>
              <div className="text-[10px] text-slate-300">
                Template: <strong className="text-emerald-300">{activeTemplate.templateName}</strong>
                {effectiveFormat.uploadedFileName && (
                  <span className="ml-2 text-amber-300 font-semibold">
                    (Uploaded Ref: {effectiveFormat.uploadedFileName})
                  </span>
                )}
              </div>
            </div>
          </div>

          <div className="flex items-center flex-wrap gap-2">
            {/* Toggle between full Request Note (audit trail) and Site Dispatch / Issue Note (approved items only) */}
            {document?.type === 'REQUEST_NOTE' &&
              (document.data.status === 'Approved / In-Transit' || document.data.status === 'Accepted') && (
                <div className="inline-flex items-center bg-slate-800 border border-slate-700 rounded-lg p-0.5 text-xs">
                  <button
                    type="button"
                    onClick={() => setRequestPrintMode('request_note')}
                    className={`px-2.5 py-1 rounded-md font-bold transition-colors cursor-pointer ${
                      requestPrintMode === 'request_note'
                        ? 'bg-emerald-600 text-white'
                        : 'text-slate-300 hover:text-white'
                    }`}
                    title="Show all originally requested items including Will Not Issue items"
                  >
                    Request Note (All Requested)
                  </button>
                  <button
                    type="button"
                    onClick={() => setRequestPrintMode('issue_note')}
                    className={`px-2.5 py-1 rounded-md font-bold transition-colors cursor-pointer ${
                      requestPrintMode === 'issue_note'
                        ? 'bg-sky-600 text-white'
                        : 'text-slate-300 hover:text-white'
                    }`}
                    title="Show only approved/issued items sent to site"
                  >
                    Issue Note (Approved Only)
                  </button>
                </div>
              )}

            {/* Print with Image Option Checkbox */}
            <label className="inline-flex items-center gap-1.5 bg-slate-800 hover:bg-slate-700/80 px-2.5 py-1.5 rounded-lg border border-amber-500/40 text-xs text-amber-300 font-bold cursor-pointer select-none">
              <input
                type="checkbox"
                checked={printWithImage}
                onChange={(e) => setPrintWithImage(e.target.checked)}
                className="rounded border-slate-600 text-amber-500 focus:ring-amber-500"
              />
              <span>Print with Image</span>
            </label>

            {/* Off Digital Signature (Hand-Sign Blank Space) Option */}
            <label
              className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-xs font-bold cursor-pointer select-none transition-colors ${
                offDigitalSignature
                  ? 'bg-rose-500/20 border-rose-400 text-rose-200 shadow-xs'
                  : 'bg-slate-800 hover:bg-slate-700/80 border-slate-600 text-slate-200'
              }`}
              title="Hide digital signatures and leave blank space for physical hand signing"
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

            {/* ISO Standard & Tenant Auto-Sync Badge */}
            <div className="flex items-center gap-1.5 bg-slate-800 px-2.5 py-1.5 rounded-lg border border-slate-700 text-[11px] text-emerald-300 font-semibold">
              <Building2 className="w-3.5 h-3.5 text-emerald-400" />
              <span>Tenant Header: <strong className="text-white">{tenantHeaderCompanyName}</strong></span>
            </div>

            {/* Customize Signers & Designations Toggle */}
            <button
              type="button"
              onClick={() => setShowSignerEditor(!showSignerEditor)}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                showSignerEditor
                  ? 'bg-amber-500 text-slate-950 font-bold'
                  : 'bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700'
              }`}
            >
              <Sliders className="w-3.5 h-3.5" />
              <span>{showSignerEditor ? 'Close Signers Editor' : '✏️ Edit Signers & Designations'}</span>
            </button>

            {/* Save as PDF Button */}
            <button
              onClick={handleDownloadPdf}
              disabled={isProcessing}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold shadow-xs transition-colors cursor-pointer ${
                isProcessing
                  ? 'bg-slate-700 text-slate-300 cursor-wait'
                  : 'bg-slate-800 hover:bg-slate-700 text-emerald-300 hover:text-white border border-slate-700'
              }`}
              title="Download genuine .pdf document file directly"
            >
              <Download className="w-3.5 h-3.5" />
              <span>{isProcessing ? 'Generating PDF...' : 'Convert / Save as PDF'}</span>
            </button>

            {/* Print Voucher Button */}
            <button
              onClick={handlePrint}
              disabled={isProcessing}
              className={`flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-white text-xs font-semibold shadow-xs transition-colors cursor-pointer ${
                isProcessing
                  ? 'bg-emerald-800 text-emerald-200 cursor-wait'
                  : 'bg-emerald-600 hover:bg-emerald-500'
              }`}
              title="Open browser print dialog"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>{isProcessing ? 'Printing...' : 'Print Voucher'}</span>
            </button>

            <button
              onClick={onClose}
              className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors"
              aria-label="Close Preview"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {statusNotice && (
          <div className="no-print bg-emerald-950 text-emerald-200 px-5 py-2 text-xs font-semibold border-b border-emerald-800 flex items-center justify-between">
            <span>{statusNotice}</span>
          </div>
        )}

        {/* CUSTOMIZE SIGNERS & DESIGNATIONS INLINE DRAWER (Non-print) */}
        {showSignerEditor && (
          <div className="no-print bg-amber-50 border-b border-amber-200 p-4 text-xs space-y-3">
            <div className="flex items-center justify-between">
              <div className="font-bold text-amber-900 flex items-center gap-1.5">
                <Sliders className="w-4 h-4 text-amber-700" />
                <span>Quick Signers, Designations & Metadata Customizer:</span>
              </div>
              <button
                type="button"
                onClick={handleSaveAsTemplateDefault}
                className="text-[11px] font-semibold text-emerald-800 bg-emerald-100 hover:bg-emerald-200 px-2.5 py-1 rounded border border-emerald-300 transition-colors"
              >
                Save as Default for Template
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              {/* Prepared By Signer & Designation */}
              <div className="bg-white p-2.5 rounded border border-amber-200 space-y-2">
                <div className="font-bold text-slate-800 text-[11px]">
                  {effectiveFormat.signPreparedLabel || 'Prepared / Checked By'}:
                </div>
                <input
                  type="text"
                  value={customPreparedBy}
                  onChange={(e) => setCustomPreparedBy(e.target.value)}
                  placeholder="Signer Name"
                  className="w-full p-1 border rounded text-xs font-bold"
                />
                <input
                  type="text"
                  value={customDesigneePrepared}
                  onChange={(e) => setCustomDesigneePrepared(e.target.value)}
                  placeholder="Designation (e.g. Site In-Charge)"
                  className="w-full p-1 border rounded text-xs text-slate-700"
                />
                <select
                  value={offDigitalSignature ? '__OFF__' : customPreparedSigId}
                  onChange={(e) => {
                    if (e.target.value !== '__OFF__' && offDigitalSignature) {
                      setOffDigitalSignature(false);
                    }
                    setCustomPreparedSigId(e.target.value);
                  }}
                  className="w-full p-1 border rounded text-[11px] bg-slate-50"
                >
                  <option value="">Auto-match Digital Signature</option>
                  <option value="__OFF__">✍️ Off Digital Signature (Blank Hand-Sign Space)</option>
                  {digitalSignatures.map((s) => (
                    <option key={s.id} value={s.id}>
                      🖋️ {s.name} ({s.role})
                    </option>
                  ))}
                </select>
              </div>

              {/* Approved By Signer & Designation */}
              <div className="bg-white p-2.5 rounded border border-amber-200 space-y-2">
                <div className="font-bold text-slate-800 text-[11px]">
                  {effectiveFormat.signApprovedLabel || 'Approved By'}:
                </div>
                <input
                  type="text"
                  value={customApprovedBy}
                  onChange={(e) => setCustomApprovedBy(e.target.value)}
                  placeholder="Signer Name"
                  className="w-full p-1 border rounded text-xs font-bold"
                />
                <input
                  type="text"
                  value={customDesigneeApproved}
                  onChange={(e) => setCustomDesigneeApproved(e.target.value)}
                  placeholder="Designation (e.g. Central Project Engineer)"
                  className="w-full p-1 border rounded text-xs text-slate-700"
                />
                <select
                  value={offDigitalSignature ? '__OFF__' : customApprovedSigId}
                  onChange={(e) => {
                    if (e.target.value !== '__OFF__' && offDigitalSignature) {
                      setOffDigitalSignature(false);
                    }
                    setCustomApprovedSigId(e.target.value);
                  }}
                  className="w-full p-1 border rounded text-[11px] bg-slate-50"
                >
                  <option value="">Auto-match Digital Signature</option>
                  <option value="__OFF__">✍️ Off Digital Signature (Blank Hand-Sign Space)</option>
                  {digitalSignatures.map((s) => (
                    <option key={s.id} value={s.id}>
                      🖋️ {s.name} ({s.role})
                    </option>
                  ))}
                </select>
              </div>

              {/* Reviewer, Project Code & Location */}
              <div className="bg-white p-2.5 rounded border border-amber-200 space-y-2">
                <div className="font-bold text-slate-800 text-[11px]">Voucher Reference & Location:</div>
                <div className="grid grid-cols-2 gap-1.5">
                  <input
                    type="text"
                    value={customProjectCode}
                    onChange={(e) => setCustomProjectCode(e.target.value)}
                    placeholder="Project Code"
                    className="p-1 border rounded text-xs font-mono font-bold"
                  />
                  <input
                    type="text"
                    value={customSiteLocation}
                    onChange={(e) => setCustomSiteLocation(e.target.value)}
                    placeholder="Location"
                    className="p-1 border rounded text-xs uppercase font-bold"
                  />
                </div>
                <div className="grid grid-cols-2 gap-1.5">
                  <input
                    type="text"
                    value={customReviewedBy}
                    onChange={(e) => setCustomReviewedBy(e.target.value)}
                    placeholder="Reviewed By"
                    className="p-1 border rounded text-xs"
                  />
                  <input
                    type="date"
                    value={customDate}
                    onChange={(e) => setCustomDate(e.target.value)}
                    className="p-1 border rounded text-xs font-mono"
                  />
                </div>
              </div>
            </div>
          </div>
        )}

        {/* PRINTABLE VOUCHER SHEET BODY */}
        <div className="p-6 sm:p-8 overflow-y-auto printable-document bg-white">
          <div
            id="letterhead-printable-area"
            className="printable-voucher-sheet text-black font-sans leading-tight max-w-[820px] mx-auto bg-white relative"
          >
            {/* Optional Full-Page Stationery Background Overlay */}
            {effectiveFormat.isCustomUploaded &&
              effectiveFormat.renderMode === 'full_page_stationery' &&
              effectiveFormat.uploadedFileDataUrl && (
                <div className="pointer-events-none mb-3 border border-slate-200 rounded overflow-hidden">
                  <img
                    src={effectiveFormat.uploadedHeaderBannerDataUrl || effectiveFormat.uploadedFileDataUrl}
                    alt="Uploaded Company Format Header"
                    className="w-full max-h-[190px] object-contain mx-auto bg-white"
                  />
                </div>
              )}

            {/* 1. HEADER BANNER (Either Uploaded Header Banner OR Dynamic Company Letterhead) */}
            {effectiveFormat.isCustomUploaded &&
            effectiveFormat.renderMode === 'uploaded_header_banner' &&
            effectiveFormat.uploadedHeaderBannerDataUrl ? (
              <div className="pb-2 mb-2 border-b-2 border-black">
                <img
                  src={effectiveFormat.uploadedHeaderBannerDataUrl}
                  alt="Company Uploaded Format Header"
                  className="w-full max-h-[180px] object-contain mx-auto"
                />
              </div>
            ) : !(
                effectiveFormat.isCustomUploaded &&
                effectiveFormat.renderMode === 'full_page_stationery' &&
                effectiveFormat.uploadedFileDataUrl
              ) ? (
              <>
                {/* ISO 9001:2015 CONTROLLED DOCUMENT HEADER WITH AUTO TENANT DETAILS */}
                <div
                  className="print-keep-together avoid-break break-inside-avoid border-2 border-black mb-2 bg-white"
                  style={{ borderColor: effectiveFormat.accentColor || '#000000' }}
                >
                  <div className="grid grid-cols-12 divide-x divide-black">
                    {/* Left: Company Logo / Monogram */}
                    <div className="col-span-2 p-2 flex flex-col items-center justify-center bg-slate-50/60">
                      {activeTemplate.logoType === 'image' && activeTemplate.logoImage ? (
                        <img
                          src={activeTemplate.logoImage}
                          alt="Company Logo"
                          className="max-h-12 max-w-full object-contain"
                        />
                      ) : (
                        <div
                          className="w-12 h-10 rounded border border-black text-white flex items-center justify-center text-xs font-black tracking-widest uppercase"
                          style={{ backgroundColor: effectiveFormat.accentColor || '#0f172a' }}
                        >
                          {tenantHeaderMonogram}
                        </div>
                      )}
                      <span className="text-[11px] font-mono font-bold text-slate-700 uppercase mt-1.5 tracking-wide">
                        ISO 9001:2015
                      </span>
                    </div>

                    {/* Center: Auto-Populated Tenant Company Name & Contact Details */}
                    <div className="col-span-6 p-3 flex flex-col justify-center text-center">
                      <h1
                        className="text-xl sm:text-2xl font-black tracking-tight uppercase leading-tight"
                        style={{ color: effectiveFormat.accentColor || '#000000' }}
                      >
                        {tenantHeaderCompanyName}
                      </h1>
                      <p className="text-xs leading-snug text-slate-700 font-medium mt-1">
                        {activeTemplate.subtitle ||
                          'ISO 9001:2015 Quality Management System — Official Inventory, Warehouse & Site Operations Controlled Document'}
                      </p>
                      <div className="text-xs text-slate-900 font-semibold mt-1.5 pt-1.5 border-t border-slate-200 flex flex-wrap items-center justify-center gap-x-3 gap-y-0.5">
                        <span>{tenantHeaderAddress}</span>
                        {tenantHeaderTel && (
                          <span>
                            • Tel: <strong className="font-mono">{tenantHeaderTel}</strong>
                          </span>
                        )}
                        {tenantHeaderEmail && (
                          <span>
                            • Email: <strong className="font-mono">{tenantHeaderEmail}</strong>
                          </span>
                        )}
                      </div>
                      {tenantHeaderMapUrl && (
                        <div className="text-[10px] text-blue-700 font-medium mt-0.5 break-all">
                          Google Map:{' '}
                          <a
                            href={tenantHeaderMapUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="underline"
                          >
                            {tenantHeaderMapUrl}
                          </a>
                        </div>
                      )}
                    </div>

                    {/* Right: ISO 9001:2015 Document Control Matrix */}
                    <div className="col-span-4 text-[11px] font-sans divide-y divide-black">
                      <div className="px-2.5 py-1.5 flex items-center justify-between gap-1 bg-slate-100">
                        <span className="font-bold text-slate-700 uppercase">Doc Form Code:</span>
                        <span className="font-mono font-black text-black">
                          {effectiveFormat.formRefCode || 'ISO-9001-QMS-F01'}
                        </span>
                      </div>
                      <div className="px-2.5 py-1.5 flex items-center justify-between gap-1">
                        <span className="font-bold text-slate-700 uppercase">Issue / Rev No:</span>
                        <span className="font-mono font-bold text-black">
                          ISS {customIssueNo || '01'} / REV {customRevisionNo || '00'}
                        </span>
                      </div>
                      <div className="px-2.5 py-1.5 flex items-center justify-between gap-1">
                        <span className="font-bold text-slate-700 uppercase">Effective Date:</span>
                        <span className="font-mono font-bold text-black">
                          {customDate || getCountryTodayIsoDate()}
                        </span>
                      </div>
                      <div className="px-2.5 py-1.5 flex items-center justify-between gap-1 bg-emerald-50/60">
                        <span className="font-bold text-slate-700 uppercase">QMS Status:</span>
                        <span className="font-mono font-black text-emerald-900 uppercase">
                          ISO CONTROLLED
                        </span>
                      </div>
                    </div>
                  </div>
                </div>
              </>
            ) : null}

            {/* 2. THREE-BOX METADATA BAR */}
            {effectiveFormat.showMetadataThreeBox !== false && (
              <div className="print-keep-together avoid-break break-inside-avoid my-2.5">
                <div className="border border-black flex items-stretch text-xs divide-x divide-black bg-slate-50/40">
                <div className="w-1/3 p-2 flex items-center justify-between gap-1">
                  <span className="font-bold text-xs uppercase">DATE OF DOCUMENT:</span>
                  <span className="font-mono font-bold text-[13px]">{customDate || getCountryTodayIsoDate()}</span>
                </div>
                <div className="w-1/3 p-2 text-center flex items-center justify-center font-bold gap-1">
                  <span className="text-xs uppercase">VOUCHER / DOC NO:</span>
                  <span className="font-mono font-black text-[13px] underline">{customDocNumber}</span>
                </div>
                <div className="w-1/3 p-1.5 text-center font-bold text-xs leading-snug flex flex-col justify-center">
                  <div className="font-mono text-black font-extrabold">{customProjectCode || effectiveFormat.formRefCode || 'ISO-9001-QMS'}</div>
                  <div className="text-slate-900 font-black uppercase text-xs tracking-wide">{customSiteLocation || 'CENTRAL WAREHOUSE'}</div>
                </div>
                </div>
              </div>
            )}

            {/* 3. DYNAMIC CONTENT & TABLE */}
            {renderTableAndBody()}

            {/* 4. APPROVAL & SIGN-OFF MATRIX + BOTTOM FORM WATERMARK (Kept indivisible across page breaks) */}
            <div className="print-keep-together avoid-break break-inside-avoid mt-4">
              <div className="border border-black text-xs bg-white/95">
              <table className="w-full border-collapse">
                <tbody>
                  {/* Row 1: Prepared & Checked By */}
                  <tr className="border-b border-black">
                    <td className="w-1/4 p-2 font-bold border-r border-black">
                      <div className="text-[11px] text-slate-600 font-sans">Date</div>
                      <div className="font-mono font-bold text-[13px] mt-0.5">{customDate || getCountryTodayIsoDate()}</div>
                    </td>
                    <td className="w-1/4 p-2 border-r border-black align-top">
                      <div className="text-[11px] text-slate-700 font-bold">
                        {effectiveFormat.signPreparedLabel || 'Prepared & Checked By'}
                      </div>
                      {prepSig ? (
                        <div className="h-9 flex items-center justify-start my-0.5">
                          <img
                            src={prepSig.signatureDataUrl}
                            alt="Prepared Signature"
                            className="max-h-8 max-w-[140px] object-contain mix-blend-multiply"
                          />
                        </div>
                      ) : (
                        <div className="h-14 flex flex-col justify-end my-1">
                          <div className="border-b border-dashed border-slate-400 w-full mb-1" />
                          <div className="text-[11px] text-slate-500 italic">Hand Signature &amp; Stamp</div>
                        </div>
                      )}
                      <div className="font-bold text-[13px] text-slate-900">
                        {customPreparedBy || currentUser?.fullName || 'Authorized Officer'}
                      </div>
                    </td>
                    <td className="w-1/4 p-2 border-r border-black align-top">
                      <div className="text-[11px] text-slate-700 font-bold">Designation</div>
                      <div className="font-medium text-slate-900 text-xs mt-0.5">
                        {customDesigneePrepared || activeTemplate.designeePrepared || 'Storekeeper / Site Officer'}
                      </div>
                    </td>
                    <td className="w-1/4 p-2 align-top">
                      <div className="text-[11px] text-slate-700 font-bold">Department</div>
                      <div className="font-medium text-slate-900 text-xs mt-0.5">
                        {customDepartmentPrepared || activeTemplate.departmentPrepared || 'Warehouse & Site Logistics'}
                      </div>
                    </td>
                  </tr>

                  {/* Row 2: Authorized & Approved By */}
                  <tr className={effectiveFormat.showIsoRevisionFooter !== false ? 'border-b border-black' : ''}>
                    <td className="w-1/4 p-2 font-bold border-r border-black align-top">
                      <div className="text-[11px] text-slate-600 font-sans">Date</div>
                      <div className="font-mono font-bold text-[13px] mt-0.5">{customDate || getCountryTodayIsoDate()}</div>
                    </td>
                    <td className="w-1/4 p-2 border-r border-black align-top">
                      <div className="text-[11px] text-slate-700 font-bold">
                        {effectiveFormat.signApprovedLabel || 'Authorized & Approved By'}
                      </div>
                      {apprSig ? (
                        <div className="h-9 flex items-center justify-start my-0.5">
                          <img
                            src={apprSig.signatureDataUrl}
                            alt="Approved Signature"
                            className="max-h-8 max-w-[140px] object-contain mix-blend-multiply"
                          />
                        </div>
                      ) : (
                        <div className="h-14 flex flex-col justify-end my-1">
                          <div className="border-b border-dashed border-slate-400 w-full mb-1" />
                          <div className="text-[11px] text-slate-500 italic">Hand Signature &amp; Stamp</div>
                        </div>
                      )}
                      <div className="font-bold text-[13px] text-slate-900">
                        {customApprovedBy || currentUser?.fullName || 'Authorized Manager'}
                      </div>
                    </td>
                    <td className="w-1/4 p-2 border-r border-black align-top">
                      <div className="text-[11px] text-slate-700 font-bold">Designation</div>
                      <div className="font-medium text-slate-900 text-xs mt-0.5">
                        {customDesigneeApproved || activeTemplate.designeeApproved || 'Authorized Manager / Head of Operations'}
                      </div>
                    </td>
                    <td className="w-1/4 p-2 align-top">
                      <div className="text-[11px] text-slate-700 font-bold">Department</div>
                      <div className="font-medium text-slate-900 text-xs mt-0.5">
                        {customDepartmentApproved || activeTemplate.departmentApproved || 'Central Operations & Quality Control'}
                      </div>
                    </td>
                  </tr>

                  {/* Row 3: Reviewed / Received By + ISO 9001 Document Control (No duplicate Approver) */}
                  {effectiveFormat.showIsoRevisionFooter !== false && (
                    <tr>
                      <td className="w-1/4 p-2 font-bold border-r border-black align-top">
                        <div className="text-[11px] text-slate-600 font-sans">Date</div>
                        <div className="font-mono font-bold text-[13px] mt-0.5">{customDate || getCountryTodayIsoDate()}</div>
                      </td>
                      <td className="w-1/4 p-2 border-r border-black align-top">
                        <div className="text-[11px] text-slate-700 font-bold">
                          {effectiveFormat.signThirdLabel || 'Reviewed / Received By'}
                        </div>
                        {revSig ? (
                          <div className="h-9 flex items-center justify-start my-0.5">
                            <img
                              src={revSig.signatureDataUrl}
                              alt="Reviewed Signature"
                              className="max-h-8 max-w-[140px] object-contain mix-blend-multiply"
                            />
                          </div>
                        ) : (
                          <div className="h-14 flex flex-col justify-end my-1">
                            <div className="border-b border-dashed border-slate-400 w-full mb-1" />
                            <div className="text-[11px] text-slate-500 italic">Hand Signature &amp; Date</div>
                          </div>
                        )}
                        <div className="font-bold text-[13px] text-slate-900">
                          {customReviewedBy || activeTemplate.reviewedBy || currentUser?.fullName || 'Authorized Officer'}
                        </div>
                      </td>
                      <td className="w-1/4 p-2 border-r border-black align-top">
                        <div className="text-[11px] text-slate-700 font-bold mb-1">ISO Document Control</div>
                        <div className="text-xs space-y-0.5">
                          <div>
                            Issue No: <strong className="font-mono">{customIssueNo || activeTemplate.issueNo || '01'}</strong>
                          </div>
                          <div>
                            Revision No: <strong className="font-mono">{customRevisionNo || activeTemplate.revisionNo || '00'}</strong>
                          </div>
                          <div>
                            Effective: <span className="font-mono">{customDate || getCountryTodayIsoDate()}</span>
                          </div>
                        </div>
                      </td>
                      <td className="w-1/4 p-2 align-top">
                        <div className="text-[11px] text-slate-700 font-bold">Official Stamp / Seal</div>
                        <div className="h-16 flex flex-col justify-end my-1">
                          <div className="border border-dashed border-slate-300 rounded h-12 flex items-center justify-center text-[10px] text-slate-400 italic">
                            Company Seal / QMS Stamp
                          </div>
                        </div>
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>

            {/* Bottom Form ID Print Watermark */}
            <div className="flex justify-between items-center text-[11px] text-slate-700 font-mono mt-2.5 pt-1.5 border-t border-slate-300">
              <span>
                ISO 9001:2015 Controlled Form: {effectiveFormat.formRefCode || 'ISO-9001-QMS-F01'} • {customSiteLocation}
              </span>
              <span>
                Official Document · {tenantHeaderCompanyName}
              </span>
            </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
