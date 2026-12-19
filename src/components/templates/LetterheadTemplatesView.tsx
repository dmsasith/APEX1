import React, { useState, useRef, useEffect, useMemo } from 'react';
import {
  Plus,
  Trash2,
  Check,
  CheckCircle2,
  PenTool,
  Upload,
  RotateCcw,
  Eye,
  Building2,
  Award,
  Printer,
  Download,
  Sliders,
  FileUp,
  ArrowRight,
  ArrowLeft,
  RefreshCw,
  ChevronDown,
  ChevronUp,
  Sparkles,
  FileCheck2,
} from 'lucide-react';
import { useStock } from '../../context/StockContext';
import {
  LetterheadTemplate,
  DocumentFormatGroupId,
  SectionFormatConfig,
  FormatRenderMode,
  FormatGridStyle,
  DigitalSignature,
} from '../../types';
import { ConfirmModal } from '../common/ConfirmModal';
import { PrintableDocumentModal } from '../common/PrintableDocumentModal';
import { getCountryTodayIsoDate } from '../../utils/countryTimezoneUtils';
import { printHtmlElement, downloadElementAsPdf } from '../../utils/printUtils';
import { enforceCountryPhoneInput, detectActivePhoneCountry } from '../../utils/phoneCountryUtils';
import { PhoneCountryBadge } from '../common/PhoneCountryBadge';
import {
  COMPANY_FORMAT_GROUPS,
  FormatGroupDefinition,
  analyzeUploadedFormatFile,
  recropHeaderBannerFromImage,
  deriveCompanyMonogram,
} from '../../utils/formatAnalyzerUtils';
import {
  compressLogoOrSignatureBlob,
  dataUrlToBlob,
  deleteImageAssetFromR2,
  uploadImageAssetToR2,
} from '../../utils/r2AssetUploader';
import {
  getAllowedLetterheadStarterPresetsForIndustry,
  type IndustryLetterheadStarterPreset,
} from '../../config/industryProfiles';

type SetupStep = 1 | 2 | 3 | 4;

const SIGNER_1_DESIGNATION_SUGGESTIONS = [
  'Storekeeper / Site Officer',
  'Site Engineer',
  'Procurement Officer',
  'Project Coordinator',
  'Warehouse Supervisor',
];

const SIGNER_2_DESIGNATION_SUGGESTIONS = [
  'Project Manager',
  'Operations Manager',
  'Head of Logistics',
  'Managing Director',
  'Central Project Engineer',
];

const GROUP_SHORT_LABELS: Record<DocumentFormatGroupId, { shortTitle: string; shortDesc: string }> = {
  REQUISITION_ISSUE_USAGE: {
    shortTitle: 'Requisitions, Issues & Usage',
    shortDesc: 'Internal requests, team dispatches, project material usage & team stock audits.',
  },
  RECEIPT_RETURN_FOC: {
    shortTitle: 'GRN, Client FOC & Returns',
    shortDesc: 'Supplier receipts (GRN), client FOC stock-in, team & branch stock returns.',
  },
  PURCHASE_ORDER: {
    shortTitle: 'Supplier Purchase Orders (PO)',
    shortDesc: 'Official commercial Purchase Orders with pricing, VAT/tax and terms.',
  },
  SUPPLIER_RETURN_DEBIT_NOTE: {
    shortTitle: 'Vendor Returns & Debit Notes',
    shortDesc: 'Return to Vendor (RTV) claims, debit notes and outward gate passes.',
  },
};

export const LetterheadTemplatesView: React.FC = () => {
  const {
    currentTenant,
    activeIndustryType,
    activeIndustryLabel,
    activeIndustryProfile,
    clientFreeIssues,
    config,
    updateConfig,
    currentUser,
    letterheadTemplates,
    activeTemplateId,
    activeTemplate,
    updateLetterheadTemplate,
    digitalSignatures,
    addDigitalSignature,
    deleteDigitalSignature,
    sectionFormats,
    updateSectionFormat,
    resetSectionFormat,
    getEffectiveSectionFormat,
  } = useStock();

  const industryLetterheadStarters = useMemo(
    () => getAllowedLetterheadStarterPresetsForIndustry(activeIndustryType),
    [activeIndustryType]
  );

  const autoTenantCompanyName =
    currentTenant?.companyName ||
    config?.companyName ||
    activeTemplate.companyName ||
    'ISO REGISTERED ENTERPRISE';
  const autoTenantTel =
    currentTenant?.contactPhone ||
    config?.phone ||
    activeTemplate.tel ||
    '';
  const autoTenantEmail =
    currentTenant?.contactEmail ||
    config?.email ||
    activeTemplate.email ||
    '';
  const autoTenantAddress =
    config?.address ||
    activeTemplate.address ||
    (currentTenant?.country
      ? `${currentTenant.country} — Head Office & Central Warehouse Operations`
      : 'Head Office & Central Warehouse Operations');
  const autoTenantMonogram = deriveCompanyMonogram(autoTenantCompanyName);
  const autoTenantOfficer = currentUser?.fullName || 'Authorized Officer';

  // ------------------ 4-STEP GUIDED WIZARD STATE ------------------
  const [currentStep, setCurrentStep] = useState<SetupStep>(1);
  const [editingGroupId, setEditingGroupId] = useState<DocumentFormatGroupId>('REQUISITION_ISSUE_USAGE');
  const [formatSourceChoice, setFormatSourceChoice] = useState<'iso' | 'custom'>(() =>
    sectionFormats.REQUISITION_ISSUE_USAGE?.isCustomUploaded ? 'custom' : 'iso'
  );
  const [showAdvancedLayout, setShowAdvancedLayout] = useState(false);
  const [showCompanyHeaderEditor, setShowCompanyHeaderEditor] = useState(false);
  const [applySignersGlobally, setApplySignersGlobally] = useState(true);

  // Uploads & saving states
  const [uploadingGroupId, setUploadingGroupId] = useState<DocumentFormatGroupId | null>(null);
  const [isUploadingLetterheadLogo, setIsUploadingLetterheadLogo] = useState(false);
  const [isUploadingSig, setIsUploadingSig] = useState(false);
  const [isSavingAll, setIsSavingAll] = useState(false);
  const [testPrintGroupId, setTestPrintGroupId] = useState<DocumentFormatGroupId | null>(null);

  // Active Section Format Draft
  const [draftFormat, setDraftFormat] = useState<SectionFormatConfig>(() =>
    getEffectiveSectionFormat('REQUISITION_ISSUE_USAGE')
  );

  // Master Letterhead & Company Identity Form State
  const [templateName, setTemplateName] = useState(
    activeTemplate.templateName || 'ISO 9001:2015 Standard Controlled Format'
  );
  const [companyName, setCompanyName] = useState(activeTemplate.companyName || autoTenantCompanyName);
  const [subtitle, setSubtitle] = useState(activeTemplate.subtitle || '');
  const [tel, setTel] = useState(activeTemplate.tel || autoTenantTel);
  const [fax, setFax] = useState(activeTemplate.fax || '');
  const [email, setEmail] = useState(activeTemplate.email || autoTenantEmail);
  const [address, setAddress] = useState(activeTemplate.address || autoTenantAddress);
  const [logoText, setLogoText] = useState(activeTemplate.logoText || autoTenantMonogram);
  const [logoType, setLogoType] = useState<'text' | 'image'>(activeTemplate.logoType || 'text');
  const [logoImage, setLogoImage] = useState<string>(activeTemplate.logoImage || '');
  const [issueNo, setIssueNo] = useState(activeTemplate.issueNo || '01');
  const [revisionNo, setRevisionNo] = useState(activeTemplate.revisionNo || '00');

  // Signer Names, Designations & Departments (synced per selected group or globally)
  const [preparedBy, setPreparedBy] = useState(
    activeTemplate.preparedBy || activeTemplate.reviewedBy || autoTenantOfficer
  );
  const [designeePrepared, setDesigneePrepared] = useState(
    activeTemplate.designeePrepared || 'Storekeeper / Site Officer'
  );
  const [departmentPrepared, setDepartmentPrepared] = useState(
    activeTemplate.departmentPrepared || 'Warehouse & Site Logistics'
  );
  const [approvedBy, setApprovedBy] = useState(activeTemplate.approvedBy || autoTenantOfficer);
  const [designeeApproved, setDesigneeApproved] = useState(
    activeTemplate.designeeApproved || 'Authorized Manager / Head of Operations'
  );
  const [departmentApproved, setDepartmentApproved] = useState(
    activeTemplate.departmentApproved || 'Central Operations & Quality Control'
  );
  const [reviewedBy, setReviewedBy] = useState(activeTemplate.reviewedBy || autoTenantOfficer);

  // Notifications
  const [feedbackMsg, setFeedbackMsg] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  // Digital Signature Modal State
  const [showSigModal, setShowSigModal] = useState(false);
  const [sigTargetSlot, setSigTargetSlot] = useState<'prepared' | 'approved' | 'library'>('library');
  const [sigName, setSigName] = useState('');
  const [sigRole, setSigRole] = useState('Storekeeper / Site Officer');
  const [sigDept, setSigDept] = useState('Warehouse & Site Logistics');
  const [sigInputMode, setSigInputMode] = useState<'draw' | 'upload'>('draw');
  const [sigDataUrl, setSigDataUrl] = useState('');
  const [sigLocalPreviewUrl, setSigLocalPreviewUrl] = useState('');
  const [sigModalError, setSigModalError] = useState<string | null>(null);
  const [deleteSigId, setDeleteSigId] = useState<string | null>(null);

  // Canvas & unsaved R2 cleanup refs
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const isDrawing = useRef<boolean>(false);
  const hasDrawnStrokeRef = useRef<boolean>(false);
  const unsavedLetterheadLogosRef = useRef<Set<string>>(new Set());
  const unsavedSigUrlsRef = useRef<Set<string>>(new Set());

  const showFeedback = (text: string, type: 'success' | 'error' = 'success') => {
    setFeedbackMsg({ type, text });
    window.setTimeout(() => setFeedbackMsg(null), 4500);
  };

  const discardUnsavedLetterheadLogos = (keepUrl?: string) => {
    const activeTenantId = currentTenant?.id || 'tenant-apex-main';
    unsavedLetterheadLogosRef.current.forEach((url) => {
      if (url && url !== keepUrl) {
        void deleteImageAssetFromR2(url, activeTenantId);
      }
    });
    unsavedLetterheadLogosRef.current.clear();
  };

  const discardUnsavedSigUploads = (keepUrl?: string) => {
    const activeTenantId = currentTenant?.id || 'tenant-apex-main';
    unsavedSigUrlsRef.current.forEach((url) => {
      if (url && url !== keepUrl) {
        void deleteImageAssetFromR2(url, activeTenantId);
      }
    });
    unsavedSigUrlsRef.current.clear();
  };

  useEffect(() => {
    return () => {
      discardUnsavedLetterheadLogos();
      discardUnsavedSigUploads();
    };
  }, []);

  // Sync draftFormat & per-group signers whenever editingGroupId or sectionFormats changes
  useEffect(() => {
    const current = sectionFormats[editingGroupId];
    if (current) {
      setDraftFormat({ ...current });
      setFormatSourceChoice(current.isCustomUploaded ? 'custom' : 'iso');

      const hasGroupOverride = Boolean(
        current.signPreparedName ||
          current.signPreparedDesignation ||
          current.signApprovedName ||
          current.signApprovedDesignation
      );
      setApplySignersGlobally(!hasGroupOverride);

      setPreparedBy(
        current.signPreparedName ||
          activeTemplate.preparedBy ||
          activeTemplate.reviewedBy ||
          autoTenantOfficer
      );
      setDesigneePrepared(
        current.signPreparedDesignation ||
          activeTemplate.designeePrepared ||
          'Storekeeper / Site Officer'
      );
      setDepartmentPrepared(
        current.signPreparedDepartment ||
          activeTemplate.departmentPrepared ||
          'Warehouse & Site Logistics'
      );
      setApprovedBy(
        current.signApprovedName || activeTemplate.approvedBy || autoTenantOfficer
      );
      setDesigneeApproved(
        current.signApprovedDesignation ||
          activeTemplate.designeeApproved ||
          'Authorized Manager / Head of Operations'
      );
      setDepartmentApproved(
        current.signApprovedDepartment ||
          activeTemplate.departmentApproved ||
          'Central Operations & Quality Control'
      );
      setReviewedBy(
        current.signThirdName || activeTemplate.reviewedBy || autoTenantOfficer
      );
    }
  }, [editingGroupId, sectionFormats, activeTemplate, autoTenantOfficer]);

  // Sync company header details when activeTemplate or tenant changes
  useEffect(() => {
    const tpl = activeTemplate;
    if (!tpl) return;
    setTemplateName(tpl.templateName || 'ISO 9001:2015 Standard Controlled Format');
    setCompanyName(tpl.companyName || autoTenantCompanyName);
    setSubtitle(
      tpl.subtitle ||
        'ISO 9001:2015 Quality Management System — Official Inventory, Warehouse & Site Operations Controlled Document'
    );
    setTel(tpl.tel || autoTenantTel);
    setFax(tpl.fax || '');
    setEmail(tpl.email || autoTenantEmail);
    setAddress(tpl.address || autoTenantAddress);
    setLogoText(tpl.logoText || autoTenantMonogram);
    setLogoType(tpl.logoType || 'text');
    setLogoImage(tpl.logoImage || '');
    setIssueNo(tpl.issueNo || '01');
    setRevisionNo(tpl.revisionNo || '00');
  }, [
    activeTemplate,
    autoTenantCompanyName,
    autoTenantTel,
    autoTenantEmail,
    autoTenantAddress,
    autoTenantMonogram,
  ]);

  const isFormat02LinkedTo01 =
    sectionFormats.RECEIPT_RETURN_FOC?.linkedToGroupId === 'REQUISITION_ISSUE_USAGE';

  const currentEditingGroupDef: FormatGroupDefinition =
    COMPANY_FORMAT_GROUPS.find((g) => g.groupId === editingGroupId) || COMPANY_FORMAT_GROUPS[0];

  const getAffectedSectionsForGroup = (group: FormatGroupDefinition) => {
    const rawList =
      group.groupId === 'REQUISITION_ISSUE_USAGE' && isFormat02LinkedTo01
        ? [...group.affectedSections, ...COMPANY_FORMAT_GROUPS[1].affectedSections]
        : group.affectedSections;
    const hasExistingClientFocData = clientFreeIssues.some((e) => !e.isDeleted);
    return activeIndustryProfile.featureFlags.enableClientFoc || hasExistingClientFocData
      ? rawList
      : rawList.filter((s) => s.tabId !== 'client-free-stock');
  };

  const currentAffectedSections = getAffectedSectionsForGroup(currentEditingGroupDef);

  // Match digital signatures strictly by signer name for live preview & Step 3 status
  const findMatchingSignature = (signerName: string): DigitalSignature | undefined => {
    const clean = (signerName || '').trim().toLowerCase();
    if (!clean) return undefined;
    const exact = digitalSignatures.find((s) => {
      const sigName = s.name.trim().toLowerCase();
      return sigName === clean || sigName.includes(clean) || clean.includes(sigName);
    });
    if (exact) return exact;
    const first = clean.split(/\s+/)[0];
    if (first && first.length >= 2) {
      return digitalSignatures.find(
        (s) => s.name.trim().toLowerCase().split(/\s+/)[0] === first
      );
    }
    return undefined;
  };

  const exactPrepSig = findMatchingSignature(preparedBy);
  const exactApprSig = findMatchingSignature(approvedBy);
  const exactRevSig = findMatchingSignature(reviewedBy);
  const prepSig = exactPrepSig;
  const apprSig = exactApprSig;

  // ------------------ HANDLERS ------------------
  const handleSyncFromTenantAccount = () => {
    const syncedCompany = currentTenant?.companyName || config?.companyName || 'ISO REGISTERED ENTERPRISE';
    const syncedTel = currentTenant?.contactPhone || config?.phone || '';
    const syncedEmail = currentTenant?.contactEmail || config?.email || '';
    const syncedAddress =
      config?.address ||
      (currentTenant?.country
        ? `${currentTenant.country} — Head Office & Central Warehouse Operations`
        : 'Head Office & Central Warehouse Operations');
    const syncedMonogram = deriveCompanyMonogram(syncedCompany);
    const syncedSubtitle =
      'ISO 9001:2015 Quality Management System — Official Inventory, Warehouse & Site Operations Controlled Document';

    setCompanyName(syncedCompany);
    setSubtitle(syncedSubtitle);
    setTel(syncedTel);
    setEmail(syncedEmail);
    setAddress(syncedAddress);
    setLogoText(syncedMonogram);

    showFeedback(`Synced company profile details (${syncedCompany}) into the document header.`);
  };

  const handleApplyIndustryLetterheadPreset = (preset: IndustryLetterheadStarterPreset) => {
    setTemplateName(preset.templateName);
    setSubtitle(preset.subtitle);
    setDesigneePrepared(preset.designeePrepared);
    setDesigneeApproved(preset.designeeApproved);
    setDepartmentPrepared(preset.departmentPrepared);
    setDepartmentApproved(preset.departmentApproved);
    showFeedback(
      `Applied "${preset.templateName}" designations & subtitle for ${activeIndustryLabel}. Click Save & Apply to persist.`
    );
  };

  const handleToggleShareFormat01With02 = (share: boolean) => {
    const fmt02 = sectionFormats.RECEIPT_RETURN_FOC;
    const updated02: SectionFormatConfig = {
      ...fmt02,
      linkedToGroupId: share ? 'REQUISITION_ISSUE_USAGE' : '',
      updatedAt: new Date().toISOString(),
    };
    updateSectionFormat('RECEIPT_RETURN_FOC', updated02);
    if (editingGroupId === 'RECEIPT_RETURN_FOC') {
      if (share) {
        setEditingGroupId('REQUISITION_ISSUE_USAGE');
      } else {
        setDraftFormat(updated02);
      }
    }
    showFeedback(
      share
        ? 'Unified Format enabled: FORMAT-01 now covers GRN, Client FOC & Stock Returns too.'
        : 'FORMAT-02 separated: You can now configure GRN, Client FOC & Returns independently.'
    );
  };

  const handleFormatFileUpload = async (
    groupId: DocumentFormatGroupId,
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    e.target.value = '';

    if (file.size > 1 * 1024 * 1024) {
      const sizeMb = (file.size / (1024 * 1024)).toFixed(2);
      showFeedback(`File size (${sizeMb} MB) exceeds the 1MB limit. Please upload a PDF or Image under 1MB.`, 'error');
      return;
    }

    setUploadingGroupId(groupId);
    setEditingGroupId(groupId);

    try {
      const activeTenantId = currentTenant?.id || 'tenant-apex-main';
      const currentCfg = sectionFormats[groupId];
      const cropPct = currentCfg?.headerCropHeightPercent || 22;
      const analysis = await analyzeUploadedFormatFile(file, cropPct, autoTenantCompanyName);

      const [fullPageUpload, bannerUpload] = await Promise.all([
        uploadImageAssetToR2({
          fileOrBlob: dataUrlToBlob(analysis.fullPageDataUrl),
          tenantId: activeTenantId,
          category: 'letterhead',
        }),
        uploadImageAssetToR2({
          fileOrBlob: dataUrlToBlob(analysis.headerBannerDataUrl),
          tenantId: activeTenantId,
          category: 'letterhead',
        }),
      ]);

      const newConfig: SectionFormatConfig = {
        ...currentCfg,
        groupId,
        isCustomUploaded: true,
        uploadedFileName: file.name,
        uploadedFileType: analysis.fileType,
        uploadedFileDataUrl: fullPageUpload.url,
        uploadedHeaderBannerDataUrl: bannerUpload.url,
        headerCropHeightPercent: cropPct,
        renderMode: 'uploaded_header_banner',
        accentColor: analysis.detectedAccentColor || currentCfg.accentColor || '#0f172a',
        formRefCode: analysis.metadata.formRefCode || currentCfg.formRefCode,
        customMainTitle: analysis.metadata.detectedTitle || currentCfg.customMainTitle || '',
        signPreparedLabel: analysis.metadata.signPreparedLabel || currentCfg.signPreparedLabel,
        signApprovedLabel: analysis.metadata.signApprovedLabel || currentCfg.signApprovedLabel,
        signThirdLabel: analysis.metadata.signThirdLabel || currentCfg.signThirdLabel,
        extractedSummary: analysis.metadata.summaryText,
        linkedToGroupId: '',
        updatedAt: new Date().toISOString(),
      };

      updateSectionFormat(groupId, newConfig);
      setDraftFormat(newConfig);
      setFormatSourceChoice('custom');

      showFeedback(`Uploaded "${file.name}" and applied its header banner to ${currentEditingGroupDef.groupCode}.`);
    } catch (err) {
      console.error('Format upload analysis error:', err);
      showFeedback(
        err instanceof Error ? err.message : 'Could not process the uploaded file. Try a valid PDF, PNG, or JPG.',
        'error'
      );
    } finally {
      setUploadingGroupId(null);
    }
  };

  const handleCropPercentChange = async (newPercent: number) => {
    setDraftFormat((prev) => ({ ...prev, headerCropHeightPercent: newPercent }));
    if (draftFormat.uploadedFileDataUrl) {
      const recropped = await recropHeaderBannerFromImage(draftFormat.uploadedFileDataUrl, newPercent);
      setDraftFormat((prev) => ({
        ...prev,
        headerCropHeightPercent: newPercent,
        uploadedHeaderBannerDataUrl: recropped,
      }));
    }
  };

  const handleLogoImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    e.target.value = '';
    if (!file.type.startsWith('image/')) {
      showFeedback('Please select a valid image file (PNG, JPG, or WebP).', 'error');
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      const sizeMb = (file.size / (1024 * 1024)).toFixed(2);
      showFeedback(`Logo image (${sizeMb} MB) exceeds the 5MB limit.`, 'error');
      return;
    }
    setIsUploadingLetterheadLogo(true);
    try {
      const activeTenantId = currentTenant?.id || 'tenant-apex-main';
      const compressed = await compressLogoOrSignatureBlob(file, {
        maxWidth: 600,
        maxHeight: 600,
        preserveTransparency: true,
      });
      const uploaded = await uploadImageAssetToR2({
        fileOrBlob: compressed.blob,
        tenantId: activeTenantId,
        category: 'letterhead',
      });
      if (
        logoImage &&
        unsavedLetterheadLogosRef.current.has(logoImage) &&
        logoImage !== uploaded.url
      ) {
        unsavedLetterheadLogosRef.current.delete(logoImage);
        void deleteImageAssetFromR2(logoImage, activeTenantId);
      }
      unsavedLetterheadLogosRef.current.add(uploaded.url);
      setLogoImage(uploaded.url);
      setLogoType('image');
      showFeedback(`Company logo uploaded (${compressed.sizeKb} KB). Click Save & Apply to finalize.`);
    } catch (err) {
      showFeedback(err instanceof Error ? err.message : 'Failed to upload company logo.', 'error');
    } finally {
      setIsUploadingLetterheadLogo(false);
    }
  };

  // Unified Atomic Save: Saves BOTH Section Format + Company Header + Signers in 1 Click
  const handleSaveAll = async () => {
    setIsSavingAll(true);
    try {
      const activeTenantId = currentTenant?.id || 'tenant-apex-main';
      const nowIso = new Date().toISOString();

      let finalFormat: SectionFormatConfig = {
        ...draftFormat,
        groupId: editingGroupId,
        isCustomUploaded: formatSourceChoice === 'custom' && Boolean(draftFormat.uploadedFileDataUrl),
        renderMode:
          formatSourceChoice === 'iso'
            ? 'smart_reconstructed'
            : draftFormat.renderMode || 'uploaded_header_banner',
        // Save per-category overrides when scoped to this category only; clear them when global mode is active
        signPreparedName: applySignersGlobally ? '' : preparedBy.trim(),
        signPreparedDesignation: applySignersGlobally ? '' : designeePrepared.trim(),
        signPreparedDepartment: applySignersGlobally ? '' : departmentPrepared.trim(),
        signApprovedName: applySignersGlobally ? '' : approvedBy.trim(),
        signApprovedDesignation: applySignersGlobally ? '' : designeeApproved.trim(),
        signApprovedDepartment: applySignersGlobally ? '' : departmentApproved.trim(),
        signThirdName: applySignersGlobally ? '' : reviewedBy.trim(),
        updatedAt: nowIso,
      };

      if (finalFormat.uploadedHeaderBannerDataUrl?.startsWith('data:image/')) {
        const uploadedBanner = await uploadImageAssetToR2({
          fileOrBlob: dataUrlToBlob(finalFormat.uploadedHeaderBannerDataUrl),
          tenantId: activeTenantId,
          category: 'letterhead',
        });
        finalFormat = { ...finalFormat, uploadedHeaderBannerDataUrl: uploadedBanner.url };
      }

      if (finalFormat.uploadedFileDataUrl?.startsWith('data:image/')) {
        const uploadedFull = await uploadImageAssetToR2({
          fileOrBlob: dataUrlToBlob(finalFormat.uploadedFileDataUrl),
          tenantId: activeTenantId,
          category: 'letterhead',
        });
        finalFormat = { ...finalFormat, uploadedFileDataUrl: uploadedFull.url };
      }

      const existingTpl =
        letterheadTemplates.find((t) => t.id === activeTemplateId) || activeTemplate;
      const finalLogoImage = logoType === 'image' ? logoImage : undefined;

      const mergedSectionFormats: Partial<Record<DocumentFormatGroupId, SectionFormatConfig>> = {
        ...(existingTpl.sectionFormats || {}),
        [editingGroupId]: finalFormat,
      };

      const updatedTemplate: LetterheadTemplate = {
        ...existingTpl,
        templateName: templateName.trim() || 'ISO 9001:2015 Standard Controlled Format',
        companyName: companyName.trim() || autoTenantCompanyName,
        subtitle: subtitle.trim(),
        tel: tel.trim(),
        fax: fax.trim(),
        email: email.trim(),
        address: address.trim(),
        logoText: logoText.trim() || autoTenantMonogram,
        logoType,
        logoImage: finalLogoImage,
        // If global signers enabled, update master template signers so all modules use them immediately
        preparedBy: applySignersGlobally ? preparedBy.trim() : existingTpl.preparedBy,
        designeePrepared: applySignersGlobally
          ? designeePrepared.trim()
          : existingTpl.designeePrepared,
        departmentPrepared: applySignersGlobally
          ? departmentPrepared.trim()
          : existingTpl.departmentPrepared,
        approvedBy: applySignersGlobally ? approvedBy.trim() : existingTpl.approvedBy,
        designeeApproved: applySignersGlobally
          ? designeeApproved.trim()
          : existingTpl.designeeApproved,
        departmentApproved: applySignersGlobally
          ? departmentApproved.trim()
          : existingTpl.departmentApproved,
        reviewedBy: applySignersGlobally ? reviewedBy.trim() : existingTpl.reviewedBy,
        issueNo: issueNo.trim() || '01',
        revisionNo: revisionNo.trim() || '00',
        paperSize: 'a4',
        orientation: 'portrait',
        sectionFormats: mergedSectionFormats,
        updatedAt: nowIso,
      };

      updateLetterheadTemplate(updatedTemplate);
      setDraftFormat(finalFormat);
      discardUnsavedLetterheadLogos(finalLogoImage);

      showFeedback(
        `Saved ${currentEditingGroupDef.groupCode} (${GROUP_SHORT_LABELS[editingGroupId].shortTitle}), company header & signers across ${currentAffectedSections.length} section(s).`
      );
    } catch (err) {
      showFeedback(
        err instanceof Error ? err.message : 'Failed to save template settings.',
        'error'
      );
    } finally {
      setIsSavingAll(false);
    }
  };

  const handleDownloadLivePdf = async () => {
    try {
      await downloadElementAsPdf(
        'live-format-preview-sheet',
        `${currentEditingGroupDef.groupCode}_Format_Preview`
      );
      showFeedback(`Downloaded ${currentEditingGroupDef.groupCode} sample PDF.`);
    } catch (err) {
      console.error('PDF export failed:', err);
      showFeedback('Could not generate PDF preview.', 'error');
    }
  };

  const handlePrintLivePreview = async () => {
    try {
      await printHtmlElement(
        'live-format-preview-sheet',
        `${currentEditingGroupDef.groupCode}_Format_Preview`
      );
    } catch {
      await handleDownloadLivePdf();
    }
  };

  // ------------------ SIGNATURE MODAL HANDLERS ------------------
  const openSignatureCaptureFor = (slot: 'prepared' | 'approved' | 'library') => {
    setSigTargetSlot(slot);
    setSigDataUrl('');
    setSigLocalPreviewUrl('');
    setSigModalError(null);
    hasDrawnStrokeRef.current = false;
    setSigInputMode('draw');
    if (slot === 'prepared') {
      setSigName(preparedBy || autoTenantOfficer);
      setSigRole(designeePrepared || 'Storekeeper / Site Officer');
      setSigDept(departmentPrepared || 'Warehouse & Site Logistics');
    } else if (slot === 'approved') {
      setSigName(approvedBy || autoTenantOfficer);
      setSigRole(designeeApproved || 'Project Manager');
      setSigDept(departmentApproved || 'Operations & Quality Control');
    } else {
      setSigName('');
      setSigRole('Project Manager');
      setSigDept('Operations');
    }
    setShowSigModal(true);
  };

  const handleCloseSigModal = () => {
    discardUnsavedSigUploads();
    setSigDataUrl('');
    setSigLocalPreviewUrl('');
    setSigModalError(null);
    hasDrawnStrokeRef.current = false;
    setShowSigModal(false);
  };

  const getCanvasPoint = (
    e: React.MouseEvent<HTMLCanvasElement> | React.TouchEvent<HTMLCanvasElement>,
    canvas: HTMLCanvasElement
  ) => {
    const rect = canvas.getBoundingClientRect();
    const clientX = 'touches' in e ? (e.touches[0]?.clientX ?? e.changedTouches[0]?.clientX ?? 0) : e.clientX;
    const clientY = 'touches' in e ? (e.touches[0]?.clientY ?? e.changedTouches[0]?.clientY ?? 0) : e.clientY;
    const scaleX = rect.width > 0 ? canvas.width / rect.width : 1;
    const scaleY = rect.height > 0 ? canvas.height / rect.height : 1;
    return {
      x: (clientX - rect.left) * scaleX,
      y: (clientY - rect.top) * scaleY,
    };
  };

  const startDrawing = (e: React.MouseEvent<HTMLCanvasElement> | React.TouchEvent<HTMLCanvasElement>) => {
    isDrawing.current = true;
    hasDrawnStrokeRef.current = true;
    setSigModalError(null);
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const { x, y } = getCanvasPoint(e, canvas);
    ctx.beginPath();
    ctx.moveTo(x, y);
  };

  const draw = (e: React.MouseEvent<HTMLCanvasElement> | React.TouchEvent<HTMLCanvasElement>) => {
    if (!isDrawing.current) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const { x, y } = getCanvasPoint(e, canvas);
    ctx.lineTo(x, y);
    ctx.strokeStyle = '#0f2b5c';
    ctx.lineWidth = 2.5;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.stroke();
  };

  const stopDrawing = () => {
    if (!isDrawing.current) return;
    isDrawing.current = false;
    const canvas = canvasRef.current;
    if (canvas && hasDrawnStrokeRef.current) {
      setSigDataUrl(canvas.toDataURL('image/png'));
    }
  };

  const clearCanvas = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    hasDrawnStrokeRef.current = false;
    setSigDataUrl('');
    setSigLocalPreviewUrl('');
    setSigModalError(null);
  };

  const handleFileUploadSig = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    e.target.value = '';
    setSigModalError(null);
    if (!file.type.startsWith('image/')) {
      const msg = 'Please select a valid signature image (PNG, JPG, or WebP).';
      setSigModalError(msg);
      showFeedback(msg, 'error');
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      const msg = 'Signature image exceeds the 5MB limit.';
      setSigModalError(msg);
      showFeedback(msg, 'error');
      return;
    }
    setIsUploadingSig(true);
    try {
      const activeTenantId = currentTenant?.id || 'tenant-apex-main';
      const compressed = await compressLogoOrSignatureBlob(file, {
        maxWidth: 600,
        maxHeight: 300,
        preserveTransparency: true,
        preferPng: true,
      });
      // Generate immediate local preview so preview is always visible even before network image decode
      const previewDataUrl = await new Promise<string>((resolve) => {
        const reader = new FileReader();
        reader.onloadend = () => resolve(typeof reader.result === 'string' ? reader.result : '');
        reader.onerror = () => resolve('');
        reader.readAsDataURL(compressed.blob);
      });
      const uploaded = await uploadImageAssetToR2({
        fileOrBlob: compressed.blob,
        tenantId: activeTenantId,
        category: 'signature',
      });
      if (sigDataUrl && unsavedSigUrlsRef.current.has(sigDataUrl) && sigDataUrl !== uploaded.url) {
        unsavedSigUrlsRef.current.delete(sigDataUrl);
        void deleteImageAssetFromR2(sigDataUrl, activeTenantId);
      }
      unsavedSigUrlsRef.current.add(uploaded.url);
      setSigDataUrl(uploaded.url);
      if (previewDataUrl) {
        setSigLocalPreviewUrl(previewDataUrl);
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to upload signature image.';
      setSigModalError(msg);
      showFeedback(msg, 'error');
    } finally {
      setIsUploadingSig(false);
    }
  };

  const handleSaveSignature = async (e: React.FormEvent) => {
    e.preventDefault();
    setSigModalError(null);
    if (!sigName.trim()) {
      const msg = 'Please enter Signer Full Name.';
      setSigModalError(msg);
      showFeedback(msg, 'error');
      return;
    }

    let resolvedSigInput = sigDataUrl;
    if (!resolvedSigInput && sigInputMode === 'draw' && canvasRef.current && hasDrawnStrokeRef.current) {
      resolvedSigInput = canvasRef.current.toDataURL('image/png');
      setSigDataUrl(resolvedSigInput);
    }

    if (!resolvedSigInput) {
      const msg = 'Please draw or upload a signature image.';
      setSigModalError(msg);
      showFeedback(msg, 'error');
      return;
    }

    setIsUploadingSig(true);
    try {
      let finalSigUrl = resolvedSigInput;
      if (finalSigUrl.startsWith('data:image/')) {
        const uploaded = await uploadImageAssetToR2({
          fileOrBlob: dataUrlToBlob(finalSigUrl),
          tenantId: currentTenant?.id || 'tenant-apex-main',
          category: 'signature',
        });
        finalSigUrl = uploaded.url;
      }

      const trimmedName = sigName.trim();
      const trimmedRole = sigRole.trim() || 'Logistics Officer';
      const trimmedDept = sigDept.trim() || 'Operations';

      addDigitalSignature({
        name: trimmedName,
        role: trimmedRole,
        department: trimmedDept,
        signatureDataUrl: finalSigUrl,
      });

      // Automatically link to whichever signer slot opened the modal
      if (sigTargetSlot === 'prepared') {
        setPreparedBy(trimmedName);
        setDesigneePrepared(trimmedRole);
        setDepartmentPrepared(trimmedDept);
      } else if (sigTargetSlot === 'approved') {
        setApprovedBy(trimmedName);
        setDesigneeApproved(trimmedRole);
        setDepartmentApproved(trimmedDept);
      }

      if (config?.offDigitalSignature) {
        updateConfig({ offDigitalSignature: false });
      }

      discardUnsavedSigUploads(finalSigUrl);
      setShowSigModal(false);
      setSigName('');
      setSigDataUrl('');
      setSigLocalPreviewUrl('');
      setSigModalError(null);
      hasDrawnStrokeRef.current = false;
      showFeedback(`Saved digital signature for ${trimmedName}.`);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to save signature.';
      setSigModalError(msg);
      showFeedback(msg, 'error');
    } finally {
      setIsUploadingSig(false);
    }
  };

  const applySavedSigToSlot = (sig: DigitalSignature, slot: 'prepared' | 'approved') => {
    if (slot === 'prepared') {
      setPreparedBy(sig.name);
      if (sig.role) setDesigneePrepared(sig.role);
      if (sig.department) setDepartmentPrepared(sig.department);
      showFeedback(`Assigned ${sig.name} (${sig.role}) to 1st Signer.`);
    } else {
      setApprovedBy(sig.name);
      if (sig.role) setDesigneeApproved(sig.role);
      if (sig.department) setDepartmentApproved(sig.department);
      showFeedback(`Assigned ${sig.name} (${sig.role}) to 2nd Signer.`);
    }
  };

  const handleSelectNextCategory = () => {
    const idx = COMPANY_FORMAT_GROUPS.findIndex((g) => g.groupId === editingGroupId);
    const nextGroup = COMPANY_FORMAT_GROUPS[(idx + 1) % COMPANY_FORMAT_GROUPS.length];
    setEditingGroupId(nextGroup.groupId);
    setCurrentStep(1);
  };

  const STEPS: { id: SetupStep; label: string; hint: string }[] = [
    { id: 1, label: '1. Document Category', hint: 'Choose which forms' },
    { id: 2, label: '2. Format & Header', hint: 'ISO or upload PDF' },
    { id: 3, label: '3. Signers & Designations', hint: 'Who signs & titles' },
    { id: 4, label: '4. Review & Save', hint: 'Verify & test print' },
  ];

  const isUsingUploadedHeader =
    formatSourceChoice === 'custom' &&
    draftFormat.isCustomUploaded &&
    (draftFormat.renderMode === 'uploaded_header_banner' ||
      draftFormat.renderMode === 'full_page_stationery') &&
    Boolean(draftFormat.uploadedHeaderBannerDataUrl || draftFormat.uploadedFileDataUrl);

  return (
    <div className="space-y-5">
      {/* Clean Enterprise Page Header */}
      <div className="bg-white rounded-xl border border-slate-200 px-5 py-4 sm:px-6 sm:py-5">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
              <span className="font-medium text-emerald-700">Document Templates</span>
              <span aria-hidden="true">·</span>
              <span>{autoTenantCompanyName}</span>
              <span aria-hidden="true">·</span>
              <span>{activeIndustryLabel}</span>
            </div>
            <h1 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight">
              Document Formats &amp; Signer Setup
            </h1>
            <p className="text-xs sm:text-sm text-slate-600 max-w-2xl">
              Set up your printed vouchers in 4 simple steps — pick the category, choose the ISO standard or upload your own format, assign signers with designations, and save.
            </p>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => setTestPrintGroupId(editingGroupId)}
              className="px-3.5 py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer transition-colors"
            >
              <Printer className="w-3.5 h-3.5 text-slate-600" />
              <span>Test Print</span>
            </button>
            <button
              type="button"
              onClick={handleSaveAll}
              disabled={isSavingAll}
              className="px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer transition-colors"
            >
              <Check className="w-3.5 h-3.5" />
              <span>{isSavingAll ? 'Saving...' : 'Save & Apply'}</span>
            </button>
          </div>
        </div>

        {/* 4-Step Guided Progress Bar */}
        <div className="mt-5 pt-4 border-t border-slate-100">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-2">
            {STEPS.map((step) => {
              const isActive = currentStep === step.id;
              const isCompleted = currentStep > step.id;
              return (
                <button
                  key={step.id}
                  type="button"
                  onClick={() => setCurrentStep(step.id)}
                  className={`text-left px-3.5 py-2.5 rounded-lg border transition-colors cursor-pointer flex items-center gap-3 ${
                    isActive
                      ? 'bg-emerald-50/80 border-emerald-600 text-slate-900'
                      : isCompleted
                      ? 'bg-slate-50 border-slate-200 text-slate-800 hover:bg-slate-100/70'
                      : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
                  }`}
                >
                  <div
                    className={`w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold tabular-nums shrink-0 ${
                      isActive
                        ? 'bg-emerald-600 text-white'
                        : isCompleted
                        ? 'bg-emerald-100 text-emerald-700'
                        : 'bg-slate-100 text-slate-500'
                    }`}
                  >
                    {isCompleted ? <Check className="w-3.5 h-3.5" /> : step.id}
                  </div>
                  <div className="min-w-0">
                    <div className={`text-xs font-bold truncate ${isActive ? 'text-emerald-900' : 'text-slate-900'}`}>
                      {step.label.replace(/^\d+\.\s*/, '')}
                    </div>
                    <div className="text-[11px] text-slate-500 truncate">{step.hint}</div>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Feedback Banner */}
      {feedbackMsg && (
        <div
          className={`px-4 py-3 rounded-lg border text-xs sm:text-sm font-medium flex items-center justify-between ${
            feedbackMsg.type === 'success'
              ? 'bg-emerald-50 text-emerald-900 border-emerald-200'
              : 'bg-rose-50 text-rose-900 border-rose-200'
          }`}
        >
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{feedbackMsg.text}</span>
          </div>
          <button
            type="button"
            onClick={() => setFeedbackMsg(null)}
            className="text-xs font-semibold hover:underline ml-3 cursor-pointer"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Main 2-Column Workspace: Left 7 cols = Guided Step Controls | Right 5 cols = Live Sticky A4 Preview */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
        {/* LEFT COLUMN: ACTIVE WIZARD STEP */}
        <div className="xl:col-span-7 bg-white rounded-xl border border-slate-200 overflow-hidden">
          {/* =====================================================================
              STEP 1: CHOOSE DOCUMENT CATEGORY
             ===================================================================== */}
          {currentStep === 1 && (
            <div className="p-5 sm:p-6 space-y-5">
              <div>
                <div className="text-xs font-semibold text-emerald-700">Step 1 of 4</div>
                <h2 className="text-lg font-bold text-slate-900 mt-0.5">
                  Which document category do you want to set up?
                </h2>
                <p className="text-xs text-slate-500 mt-1">
                  Click one of the 4 document groups below to view which modules it controls, then continue to Step 2.
                </p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                {COMPANY_FORMAT_GROUPS.map((group) => {
                  const rawFmt = sectionFormats[group.groupId];
                  const isSelected = editingGroupId === group.groupId;
                  const isLinkedTo01 =
                    group.groupId === 'RECEIPT_RETURN_FOC' && isFormat02LinkedTo01;
                  const sections = getAffectedSectionsForGroup(group);
                  const shortInfo = GROUP_SHORT_LABELS[group.groupId];

                  const statusLabel = isLinkedTo01
                    ? 'Shared with FORMAT-01'
                    : rawFmt?.isCustomUploaded
                    ? `Custom ${rawFmt.uploadedFileType?.toUpperCase() || 'File'} Active`
                    : 'ISO 9001:2015 Default';

                  return (
                    <div
                      key={group.groupId}
                      onClick={() => {
                        if (isLinkedTo01) {
                          setEditingGroupId('REQUISITION_ISSUE_USAGE');
                        } else {
                          setEditingGroupId(group.groupId);
                        }
                      }}
                      className={`rounded-xl border p-4 transition-colors cursor-pointer flex flex-col justify-between gap-3 ${
                        isSelected
                          ? 'border-emerald-600 bg-emerald-50/40 ring-1 ring-emerald-600/20'
                          : 'border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50/50'
                      }`}
                    >
                      <div className="space-y-2">
                        <div className="flex items-center justify-between gap-2 text-xs text-slate-500">
                          <div className="flex items-center gap-1.5 font-mono font-bold text-slate-800">
                            <span>{group.groupCode}</span>
                            <span className="text-slate-300 font-sans">·</span>
                            <span className="font-sans font-medium text-slate-500 tabular-nums">
                              {sections.length} {sections.length === 1 ? 'section' : 'sections'}
                            </span>
                          </div>
                          <span
                            className={`text-[11px] font-semibold ${
                              isLinkedTo01
                                ? 'text-blue-700'
                                : rawFmt?.isCustomUploaded
                                ? 'text-emerald-700'
                                : 'text-slate-500'
                            }`}
                          >
                            {statusLabel}
                          </span>
                        </div>

                        <div>
                          <h3 className="text-sm font-bold text-slate-900">{shortInfo.shortTitle}</h3>
                          <p className="text-xs text-slate-500 mt-0.5 leading-relaxed">
                            {shortInfo.shortDesc}
                          </p>
                        </div>

                        {/* Clean Unboxed List of Affected Modules */}
                        <div className="pt-2 border-t border-slate-100 space-y-1">
                          <div className="text-[11px] font-semibold text-slate-500">
                            Applies to:
                          </div>
                          <div className="space-y-1">
                            {sections.map((sec, idx) => (
                              <div
                                key={`${sec.tabId}-${sec.docCode}-${idx}`}
                                className="flex items-center justify-between gap-2 text-xs"
                              >
                                <span className="text-slate-700 truncate">{sec.sectionName}</span>
                                <span className="font-mono text-[11px] text-slate-400 shrink-0">
                                  {sec.docCode}
                                </span>
                              </div>
                            ))}
                          </div>
                        </div>
                      </div>

                      <div className="pt-2 border-t border-slate-100 flex items-center justify-between gap-2">
                        {isLinkedTo01 ? (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleToggleShareFormat01With02(false);
                              setEditingGroupId('RECEIPT_RETURN_FOC');
                            }}
                            className="text-xs font-semibold text-blue-700 hover:underline cursor-pointer"
                          >
                            Use Separate Format
                          </button>
                        ) : (
                          <span className="text-[11px] font-medium text-slate-500">
                            {isSelected ? 'Selected for setup' : 'Click to select'}
                          </span>
                        )}

                        {!isLinkedTo01 && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setEditingGroupId(group.groupId);
                              setCurrentStep(2);
                            }}
                            className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                              isSelected
                                ? 'bg-emerald-600 hover:bg-emerald-700 text-white'
                                : 'bg-slate-100 hover:bg-slate-200 text-slate-800'
                            }`}
                          >
                            <span>Configure</span>
                            <ArrowRight className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Single-Format Toggle for FORMAT-01 & FORMAT-02 */}
              <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 flex items-start gap-3">
                <input
                  id="share-format-01-02"
                  type="checkbox"
                  checked={isFormat02LinkedTo01}
                  onChange={(e) => handleToggleShareFormat01With02(e.target.checked)}
                  className="mt-0.5 w-4 h-4 rounded accent-emerald-600 cursor-pointer"
                />
                <label htmlFor="share-format-01-02" className="cursor-pointer space-y-0.5">
                  <div className="text-xs font-bold text-slate-900">
                    Use one common format (FORMAT-01) for GRN, Client FOC &amp; Stock Returns too
                  </div>
                  <div className="text-xs text-slate-500">
                    Turn this on if your company uses the same voucher layout for requisitions, issues, usage, GRNs, FOC receipts, and returns.
                  </div>
                </label>
              </div>

              {/* Step Footer Navigation */}
              <div className="pt-4 border-t border-slate-100 flex items-center justify-between">
                <div className="text-xs text-slate-500">
                  Selected: <strong className="text-slate-900">{currentEditingGroupDef.groupCode}</strong> — {GROUP_SHORT_LABELS[editingGroupId].shortTitle}
                </div>
                <button
                  type="button"
                  onClick={() => setCurrentStep(2)}
                  className="px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <span>Next: Format &amp; Header</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          )}

          {/* =====================================================================
              STEP 2: FORMAT STYLE & COMPANY HEADER
             ===================================================================== */}
          {currentStep === 2 && (
            <div className="p-5 sm:p-6 space-y-5">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <div className="text-xs font-semibold text-emerald-700">
                    Step 2 of 4 · {currentEditingGroupDef.groupCode}
                  </div>
                  <h2 className="text-lg font-bold text-slate-900 mt-0.5">
                    Choose your document format &amp; header
                  </h2>
                  <p className="text-xs text-slate-500 mt-1">
                    Use the ready-made ISO 9001:2015 letterhead or upload your own printed PDF / image form.
                  </p>
                </div>

                {/* Quick Category Switcher */}
                <select
                  value={editingGroupId}
                  onChange={(e) => setEditingGroupId(e.target.value as DocumentFormatGroupId)}
                  className="text-xs px-3 py-1.5 rounded-lg border border-slate-300 bg-white font-semibold text-slate-800 cursor-pointer"
                  aria-label="Switch document category"
                >
                  {COMPANY_FORMAT_GROUPS.map((g) => (
                    <option key={g.groupId} value={g.groupId}>
                      {g.groupCode} — {GROUP_SHORT_LABELS[g.groupId].shortTitle}
                    </option>
                  ))}
                </select>
              </div>

              {/* Binary Choice: ISO Standard vs Upload Custom File */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => setFormatSourceChoice('iso')}
                  className={`text-left p-4 rounded-xl border transition-colors cursor-pointer space-y-1.5 ${
                    formatSourceChoice === 'iso'
                      ? 'border-emerald-600 bg-emerald-50/50 ring-1 ring-emerald-600/20'
                      : 'border-slate-200 bg-white hover:bg-slate-50'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2 text-sm font-bold text-slate-900">
                      <Award className="w-4 h-4 text-emerald-600" />
                      <span>ISO 9001:2015 Standard</span>
                    </div>
                    {formatSourceChoice === 'iso' && (
                      <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                    )}
                  </div>
                  <p className="text-xs text-slate-500 leading-relaxed">
                    Clean built-in controlled layout auto-filled with your company name, logo, and contacts.
                  </p>
                </button>

                <button
                  type="button"
                  onClick={() => setFormatSourceChoice('custom')}
                  className={`text-left p-4 rounded-xl border transition-colors cursor-pointer space-y-1.5 ${
                    formatSourceChoice === 'custom'
                      ? 'border-emerald-600 bg-emerald-50/50 ring-1 ring-emerald-600/20'
                      : 'border-slate-200 bg-white hover:bg-slate-50'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2 text-sm font-bold text-slate-900">
                      <FileUp className="w-4 h-4 text-emerald-600" />
                      <span>Upload Custom PDF / Image</span>
                    </div>
                    {formatSourceChoice === 'custom' && (
                      <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                    )}
                  </div>
                  <p className="text-xs text-slate-500 leading-relaxed">
                    Use your company&apos;s own pre-printed letterhead or form banner (.PDF, .PNG, .JPG up to 1MB).
                  </p>
                </button>
              </div>

              {/* OPTION A: ISO STANDARD COMPANY HEADER CONTROLS */}
              {formatSourceChoice === 'iso' && (
                <div className="rounded-xl border border-slate-200 bg-slate-50/60 p-4 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5">
                      <Building2 className="w-4 h-4 text-emerald-600" />
                      <div>
                        <div className="text-xs font-bold text-slate-900">
                          Company Header Details
                        </div>
                        <div className="text-[11px] text-slate-500">
                          {companyName || autoTenantCompanyName} · {tel || autoTenantTel || 'No phone'} · {email || autoTenantEmail || 'No email'}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={handleSyncFromTenantAccount}
                        className="px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        <RefreshCw className="w-3 h-3" />
                        <span>Sync Profile</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setShowCompanyHeaderEditor((v) => !v)}
                        className="px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-800 text-xs font-semibold flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        <span>{showCompanyHeaderEditor ? 'Hide Header Editor' : 'Edit Header & Logo'}</span>
                        {showCompanyHeaderEditor ? (
                          <ChevronUp className="w-3.5 h-3.5" />
                        ) : (
                          <ChevronDown className="w-3.5 h-3.5" />
                        )}
                      </button>
                    </div>
                  </div>

                  {/* Quick Logo Mode Row (Always Accessible!) */}
                  <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-slate-200">
                    <div className="flex items-center gap-3">
                      {logoType === 'image' && logoImage ? (
                        <div className="relative h-11 px-2 rounded-lg border border-slate-300 bg-white flex items-center justify-center">
                          <img
                            src={logoImage}
                            alt="Company Logo"
                            className="max-h-9 max-w-[100px] object-contain"
                          />
                          <button
                            type="button"
                            onClick={() => {
                              if (unsavedLetterheadLogosRef.current.has(logoImage)) {
                                unsavedLetterheadLogosRef.current.delete(logoImage);
                                void deleteImageAssetFromR2(
                                  logoImage,
                                  currentTenant?.id || 'tenant-apex-main'
                                );
                              }
                              setLogoImage('');
                              setLogoType('text');
                            }}
                            className="ml-2 text-slate-400 hover:text-rose-600 cursor-pointer"
                            title="Remove Logo"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      ) : (
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-semibold text-slate-600">Logo Monogram:</span>
                          <input
                            type="text"
                            maxLength={8}
                            value={logoText}
                            onChange={(e) => {
                              setLogoText(e.target.value);
                              setLogoType('text');
                            }}
                            placeholder={autoTenantMonogram}
                            className="w-24 text-xs px-2.5 py-1.5 bg-white border border-slate-300 rounded-lg font-mono uppercase font-bold text-center"
                          />
                        </div>
                      )}
                    </div>

                    <label className="px-3 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0">
                      <Upload className="w-3.5 h-3.5 text-emerald-600" />
                      <span>
                        {isUploadingLetterheadLogo
                          ? 'Uploading...'
                          : logoType === 'image' && logoImage
                          ? 'Replace Logo Image'
                          : 'Upload Company Logo'}
                      </span>
                      <input
                        type="file"
                        accept="image/*"
                        onChange={handleLogoImageUpload}
                        disabled={isUploadingLetterheadLogo}
                        className="hidden"
                      />
                    </label>
                  </div>

                  {/* Expandable Full Company Header Editor */}
                  {showCompanyHeaderEditor && (
                    <div className="pt-3 border-t border-slate-200 space-y-3">
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div>
                          <label className="block text-xs font-semibold text-slate-700 mb-1">
                            Company Name *
                          </label>
                          <input
                            type="text"
                            value={companyName}
                            onChange={(e) => setCompanyName(e.target.value)}
                            className="w-full text-xs px-3 py-2 bg-white border border-slate-300 rounded-lg font-semibold"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-semibold text-slate-700 mb-1">
                            Official Email
                          </label>
                          <input
                            type="text"
                            value={email}
                            onChange={(e) => setEmail(e.target.value)}
                            className="w-full text-xs px-3 py-2 bg-white border border-slate-300 rounded-lg"
                          />
                        </div>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div>
                          <div className="flex items-center justify-between gap-1 mb-1">
                            <label className="block text-xs font-semibold text-slate-700">Telephone</label>
                            <PhoneCountryBadge value={tel} />
                          </div>
                          <input
                            type="tel"
                            value={tel}
                            placeholder={detectActivePhoneCountry({ phoneValue: tel }).localPlaceholder}
                            onChange={(e) => setTel(enforceCountryPhoneInput(e.target.value))}
                            className="w-full text-xs px-3 py-2 bg-white border border-slate-300 rounded-lg"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-semibold text-slate-700 mb-1">
                            Registered Address
                          </label>
                          <input
                            type="text"
                            value={address}
                            onChange={(e) => setAddress(e.target.value)}
                            className="w-full text-xs px-3 py-2 bg-white border border-slate-300 rounded-lg"
                          />
                        </div>
                      </div>

                      <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1">
                          Header Subtitle / Scope Line
                        </label>
                        <input
                          type="text"
                          value={subtitle}
                          onChange={(e) => setSubtitle(e.target.value)}
                          className="w-full text-xs px-3 py-2 bg-white border border-slate-300 rounded-lg"
                        />
                      </div>

                      {industryLetterheadStarters.length > 0 && (
                        <div className="pt-2 border-t border-slate-200 space-y-1.5">
                          <div className="text-[11px] font-semibold text-slate-600 flex items-center gap-1.5">
                            <Sparkles className="w-3.5 h-3.5 text-emerald-600" />
                            <span>Quick Industry Presets ({activeIndustryLabel}):</span>
                          </div>
                          <div className="flex flex-wrap gap-2">
                            {industryLetterheadStarters.map((preset) => (
                              <button
                                key={preset.id}
                                type="button"
                                onClick={() => handleApplyIndustryLetterheadPreset(preset)}
                                className="px-2.5 py-1 rounded-lg bg-white border border-slate-300 hover:border-emerald-500 text-xs font-medium text-slate-700 hover:text-emerald-800 cursor-pointer transition-colors"
                              >
                                {preset.templateName}
                              </button>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              )}

              {/* OPTION B: UPLOAD CUSTOM PDF / IMAGE FORMAT */}
              {formatSourceChoice === 'custom' && (
                <div className="rounded-xl border border-slate-200 bg-slate-50/60 p-4 space-y-4">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 rounded-xl border border-dashed border-emerald-400 bg-white">
                    <div className="flex items-center gap-3 min-w-0">
                      {draftFormat.isCustomUploaded &&
                      (draftFormat.uploadedHeaderBannerDataUrl || draftFormat.uploadedFileDataUrl) ? (
                        <img
                          src={draftFormat.uploadedHeaderBannerDataUrl || draftFormat.uploadedFileDataUrl}
                          alt="Uploaded format banner"
                          className="w-20 h-14 object-contain rounded border border-slate-200 bg-slate-50 p-1 shrink-0"
                        />
                      ) : (
                        <div className="w-11 h-11 rounded-lg bg-emerald-50 text-emerald-700 flex items-center justify-center shrink-0">
                          <FileUp className="w-5 h-5" />
                        </div>
                      )}
                      <div className="min-w-0">
                        <div className="text-xs font-bold text-slate-900 truncate">
                          {draftFormat.isCustomUploaded && draftFormat.uploadedFileName
                            ? `Uploaded: ${draftFormat.uploadedFileName}`
                            : `Upload Company Form for ${currentEditingGroupDef.groupCode}`}
                        </div>
                        <div className="text-[11px] text-slate-500 mt-0.5">
                          Supports .PDF, .PNG, .JPG, .WEBP (Max 1MB)
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <label className="px-3.5 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer whitespace-nowrap">
                        {uploadingGroupId === editingGroupId ? (
                          <>
                            <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                            <span>Analyzing...</span>
                          </>
                        ) : (
                          <>
                            <Upload className="w-3.5 h-3.5" />
                            <span>{draftFormat.isCustomUploaded ? 'Replace File' : 'Choose PDF / Image'}</span>
                          </>
                        )}
                        <input
                          type="file"
                          accept="application/pdf,image/png,image/jpeg,image/jpg,image/webp,.pdf,.png,.jpg,.jpeg,.webp"
                          onChange={(e) => handleFormatFileUpload(editingGroupId, e)}
                          className="hidden"
                        />
                      </label>

                      {draftFormat.isCustomUploaded && (
                        <button
                          type="button"
                          onClick={() => {
                            resetSectionFormat(editingGroupId);
                            setFormatSourceChoice('iso');
                            showFeedback(`Reset ${currentEditingGroupDef.groupCode} back to ISO 9001:2015 Standard.`);
                          }}
                          className="px-2.5 py-2 rounded-lg border border-slate-300 bg-white hover:bg-rose-50 text-rose-600 text-xs font-semibold flex items-center gap-1 cursor-pointer whitespace-nowrap"
                        >
                          <RotateCcw className="w-3.5 h-3.5" />
                          <span>Reset</span>
                        </button>
                      )}
                    </div>
                  </div>

                  {draftFormat.isCustomUploaded && draftFormat.uploadedFileDataUrl && (
                    <div className="space-y-3 pt-1">
                      <div>
                        <div className="flex items-center justify-between text-xs mb-1">
                          <span className="font-semibold text-slate-700">Header Banner Crop Height</span>
                          <span className="font-mono font-bold text-emerald-700 tabular-nums">
                            {draftFormat.headerCropHeightPercent || 22}%
                          </span>
                        </div>
                        <input
                          type="range"
                          min={10}
                          max={42}
                          value={draftFormat.headerCropHeightPercent || 22}
                          onChange={(e) => handleCropPercentChange(Number(e.target.value))}
                          className="w-full accent-emerald-600 cursor-pointer"
                        />
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                        {[
                          {
                            id: 'uploaded_header_banner' as FormatRenderMode,
                            title: 'Header Banner + Table',
                            hint: 'Recommended',
                          },
                          {
                            id: 'full_page_stationery' as FormatRenderMode,
                            title: 'Full Stationery Header',
                            hint: 'With live fields',
                          },
                          {
                            id: 'smart_reconstructed' as FormatRenderMode,
                            title: 'System ISO Header',
                            hint: 'Uses brand color only',
                          },
                        ].map((opt) => (
                          <button
                            key={opt.id}
                            type="button"
                            onClick={() => setDraftFormat((prev) => ({ ...prev, renderMode: opt.id }))}
                            className={`text-left p-2.5 rounded-lg border text-xs cursor-pointer transition-colors ${
                              draftFormat.renderMode === opt.id
                                ? 'bg-emerald-50 border-emerald-600 text-emerald-950'
                                : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                            }`}
                          >
                            <div className="font-bold">{opt.title}</div>
                            <div className="text-[11px] text-slate-500">{opt.hint}</div>
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* Collapsible Advanced Layout, Colors & Column Names (Optional) */}
              <div className="rounded-xl border border-slate-200 overflow-hidden">
                <button
                  type="button"
                  onClick={() => setShowAdvancedLayout((v) => !v)}
                  className="w-full px-4 py-3 bg-white hover:bg-slate-50 flex items-center justify-between text-xs font-semibold text-slate-700 cursor-pointer transition-colors"
                >
                  <span className="flex items-center gap-2">
                    <Sliders className="w-3.5 h-3.5 text-slate-500" />
                    <span>Optional: Brand Color, ISO Form Code &amp; Table Column Names</span>
                  </span>
                  {showAdvancedLayout ? (
                    <ChevronUp className="w-4 h-4 text-slate-400" />
                  ) : (
                    <ChevronDown className="w-4 h-4 text-slate-400" />
                  )}
                </button>

                {showAdvancedLayout && (
                  <div className="p-4 border-t border-slate-200 bg-slate-50/50 space-y-4">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                          Table Style
                        </label>
                        <select
                          value={draftFormat.gridStyle}
                          onChange={(e) =>
                            setDraftFormat((prev) => ({
                              ...prev,
                              gridStyle: e.target.value as FormatGridStyle,
                            }))
                          }
                          className="w-full text-xs px-3 py-2 bg-white border border-slate-300 rounded-lg font-medium"
                        >
                          <option value="classic_bordered">Classic ISO Boxed Grid</option>
                          <option value="modern_corporate">Modern Corporate Colored Bar</option>
                          <option value="minimal_iso">Minimalist Underlined Header</option>
                        </select>
                      </div>

                      <div>
                        <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                          Accent Color
                        </label>
                        <div className="flex items-center gap-2">
                          <input
                            type="color"
                            value={draftFormat.accentColor || '#0f172a'}
                            onChange={(e) =>
                              setDraftFormat((prev) => ({ ...prev, accentColor: e.target.value }))
                            }
                            className="h-9 w-11 rounded border border-slate-300 cursor-pointer bg-white p-0.5"
                          />
                          <input
                            type="text"
                            value={draftFormat.accentColor || '#0f172a'}
                            onChange={(e) =>
                              setDraftFormat((prev) => ({ ...prev, accentColor: e.target.value }))
                            }
                            className="flex-1 text-xs px-2.5 py-2 bg-white border border-slate-300 rounded-lg font-mono uppercase"
                          />
                        </div>
                      </div>

                      <div>
                        <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                          ISO Form Control Code
                        </label>
                        <input
                          type="text"
                          value={draftFormat.formRefCode}
                          onChange={(e) =>
                            setDraftFormat((prev) => ({ ...prev, formRefCode: e.target.value }))
                          }
                          placeholder="e.g. ISO-9001-QMS-F01"
                          className="w-full text-xs px-3 py-2 bg-white border border-slate-300 rounded-lg font-mono font-semibold"
                        />
                      </div>

                      <div>
                        <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                          Custom Document Title (Optional)
                        </label>
                        <input
                          type="text"
                          value={draftFormat.customMainTitle || ''}
                          onChange={(e) =>
                            setDraftFormat((prev) => ({ ...prev, customMainTitle: e.target.value }))
                          }
                          placeholder="Auto-filled per voucher if blank"
                          className="w-full text-xs px-3 py-2 bg-white border border-slate-300 rounded-lg"
                        />
                      </div>
                    </div>

                    <div className="pt-2 border-t border-slate-200">
                      <div className="text-[11px] font-semibold text-slate-600 mb-2">
                        Table Column Headings
                      </div>
                      <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
                        <div>
                          <label className="block text-[10px] text-slate-500 mb-0.5">Col 1</label>
                          <input
                            type="text"
                            value={draftFormat.colItemNoLabel}
                            onChange={(e) =>
                              setDraftFormat((prev) => ({ ...prev, colItemNoLabel: e.target.value }))
                            }
                            className="w-full text-xs px-2 py-1.5 bg-white border border-slate-300 rounded-md"
                          />
                        </div>
                        <div className="col-span-2">
                          <label className="block text-[10px] text-slate-500 mb-0.5">Col 2 (Description)</label>
                          <input
                            type="text"
                            value={draftFormat.colDescriptionLabel}
                            onChange={(e) =>
                              setDraftFormat((prev) => ({
                                ...prev,
                                colDescriptionLabel: e.target.value,
                              }))
                            }
                            className="w-full text-xs px-2 py-1.5 bg-white border border-slate-300 rounded-md"
                          />
                        </div>
                        <div>
                          <label className="block text-[10px] text-slate-500 mb-0.5">Col 3 (Unit)</label>
                          <input
                            type="text"
                            value={draftFormat.colUnitLabel}
                            onChange={(e) =>
                              setDraftFormat((prev) => ({ ...prev, colUnitLabel: e.target.value }))
                            }
                            className="w-full text-xs px-2 py-1.5 bg-white border border-slate-300 rounded-md"
                          />
                        </div>
                        <div>
                          <label className="block text-[10px] text-slate-500 mb-0.5">Col 4 (Qty)</label>
                          <input
                            type="text"
                            value={draftFormat.colQtyLabel}
                            onChange={(e) =>
                              setDraftFormat((prev) => ({ ...prev, colQtyLabel: e.target.value }))
                            }
                            className="w-full text-xs px-2 py-1.5 bg-white border border-slate-300 rounded-md"
                          />
                        </div>
                      </div>
                    </div>
                  </div>
                )}
              </div>

              {/* Step 2 Footer Navigation */}
              <div className="pt-4 border-t border-slate-100 flex items-center justify-between gap-3">
                <button
                  type="button"
                  onClick={() => setCurrentStep(1)}
                  className="px-3.5 py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  <span>Back</span>
                </button>
                <button
                  type="button"
                  onClick={() => setCurrentStep(3)}
                  className="px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
                >
                  <span>Next: Signers &amp; Designations</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          )}

          {/* =====================================================================
              STEP 3: SIGNERS, DESIGNATIONS & DIGITAL SIGNATURES (UNIFIED!)
             ===================================================================== */}
          {currentStep === 3 && (
            <div className="p-5 sm:p-6 space-y-5">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <div className="text-xs font-semibold text-emerald-700">
                    Step 3 of 4 · {currentEditingGroupDef.groupCode}
                  </div>
                  <h2 className="text-lg font-bold text-slate-900 mt-0.5">
                    Who signs this document &amp; what are their designations?
                  </h2>
                  <p className="text-xs text-slate-500 mt-1">
                    Enter each signer&apos;s name, job title (designation), and attach or draw their digital signature right here.
                  </p>
                </div>

                {/* Global Digital vs Hand-Sign Toggle */}
                <div className="flex items-center p-1 bg-slate-100 rounded-lg border border-slate-200 shrink-0">
                  <button
                    type="button"
                    onClick={() => {
                      updateConfig({ offDigitalSignature: false });
                      showFeedback('Digital Signatures ON — saved signatures will print automatically.');
                    }}
                    className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                      !config?.offDigitalSignature
                        ? 'bg-white text-emerald-800 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    Digital Signatures
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      updateConfig({ offDigitalSignature: true });
                      showFeedback('Hand-Sign Mode ON — vouchers will leave blank lines for ink signatures.');
                    }}
                    className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                      config?.offDigitalSignature
                        ? 'bg-white text-amber-800 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    Hand-Sign Lines
                  </button>
                </div>
              </div>

              {/* Scope Toggle: Apply to all categories vs this category only */}
              <div className="px-4 py-3 rounded-xl bg-slate-50 border border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <label className="flex items-center gap-2.5 cursor-pointer text-xs text-slate-800">
                  <input
                    type="checkbox"
                    checked={applySignersGlobally}
                    onChange={(e) => setApplySignersGlobally(e.target.checked)}
                    className="w-4 h-4 rounded accent-emerald-600 cursor-pointer"
                  />
                  <span>
                    <strong>Use these signers for all document categories</strong>{' '}
                    <span className="text-slate-500">
                      (uncheck if {currentEditingGroupDef.groupCode} needs different signers)
                    </span>
                  </span>
                </label>
              </div>

              {/* SIGNER 1 CARD */}
              <div className="rounded-xl border border-slate-200 p-4 space-y-3.5 bg-white">
                <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-slate-100">
                  <div className="flex items-center gap-2">
                    <span className="w-5 h-5 rounded-full bg-slate-900 text-white text-[11px] font-bold flex items-center justify-center tabular-nums">
                      1
                    </span>
                    <span className="text-sm font-bold text-slate-900">1st Signer — Prepared / Requested By</span>
                  </div>

                  {digitalSignatures.length > 0 && (
                    <select
                      value=""
                      onChange={(e) => {
                        const found = digitalSignatures.find((s) => s.id === e.target.value);
                        if (found) applySavedSigToSlot(found, 'prepared');
                      }}
                      className="text-xs px-2.5 py-1 rounded-lg border border-slate-300 bg-slate-50 text-slate-700 font-medium cursor-pointer"
                    >
                      <option value="">Quick pick from saved signatures...</option>
                      {digitalSignatures.map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.name} ({s.role})
                        </option>
                      ))}
                    </select>
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Signer Full Name *
                    </label>
                    <input
                      type="text"
                      value={preparedBy}
                      onChange={(e) => setPreparedBy(e.target.value)}
                      placeholder="e.g. Kamal Perera"
                      className="w-full text-xs px-3 py-2 bg-white border border-slate-300 rounded-lg font-semibold focus:outline-none focus:ring-2 focus:ring-emerald-500/30 focus:border-emerald-600"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Designation / Job Title *
                    </label>
                    <input
                      type="text"
                      value={designeePrepared}
                      onChange={(e) => setDesigneePrepared(e.target.value)}
                      placeholder="e.g. Storekeeper / Site Officer"
                      className="w-full text-xs px-3 py-2 bg-white border border-slate-300 rounded-lg font-medium focus:outline-none focus:ring-2 focus:ring-emerald-500/30 focus:border-emerald-600"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Department
                    </label>
                    <input
                      type="text"
                      value={departmentPrepared}
                      onChange={(e) => setDepartmentPrepared(e.target.value)}
                      placeholder="e.g. Warehouse & Site Logistics"
                      className="w-full text-xs px-3 py-2 bg-white border border-slate-300 rounded-lg"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Box Title on Voucher
                    </label>
                    <input
                      type="text"
                      value={draftFormat.signPreparedLabel}
                      onChange={(e) =>
                        setDraftFormat((prev) => ({ ...prev, signPreparedLabel: e.target.value }))
                      }
                      placeholder="Prepared & Checked By"
                      className="w-full text-xs px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg"
                    />
                  </div>
                </div>

                {/* Quick Designation Suggestions */}
                <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                  <span className="text-slate-500">Quick titles:</span>
                  {SIGNER_1_DESIGNATION_SUGGESTIONS.map((role) => (
                    <button
                      key={role}
                      type="button"
                      onClick={() => setDesigneePrepared(role)}
                      className={`px-2 py-0.5 rounded border text-[11px] cursor-pointer transition-colors ${
                        designeePrepared === role
                          ? 'bg-emerald-50 border-emerald-500 text-emerald-800 font-semibold'
                          : 'bg-white border-slate-200 text-slate-600 hover:border-slate-300'
                      }`}
                    >
                      {role}
                    </button>
                  ))}
                </div>

                {/* Inline Signature Link Status */}
                {!config?.offDigitalSignature && (
                  <div className="pt-2.5 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2">
                    {exactPrepSig ? (
                      <div className="flex items-center gap-2.5">
                        <img
                          src={exactPrepSig.signatureDataUrl}
                          alt={exactPrepSig.name}
                          className="h-8 max-w-[110px] object-contain border border-slate-200 rounded px-1.5 py-0.5 bg-slate-50 mix-blend-multiply"
                        />
                        <span className="text-xs text-emerald-700 font-medium">
                          Digital signature matched ({exactPrepSig.name})
                        </span>
                      </div>
                    ) : (
                      <span className="text-xs text-slate-500">
                        No digital signature saved for <strong>{preparedBy || '1st Signer'}</strong> yet.
                      </span>
                    )}

                    <button
                      type="button"
                      onClick={() => openSignatureCaptureFor('prepared')}
                      className="px-3 py-1.5 rounded-lg border border-emerald-300 bg-emerald-50/70 hover:bg-emerald-100 text-emerald-800 text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
                    >
                      <PenTool className="w-3.5 h-3.5" />
                      <span>{exactPrepSig ? 'Replace Signature' : 'Draw / Upload Signature'}</span>
                    </button>
                  </div>
                )}
              </div>

              {/* SIGNER 2 CARD */}
              <div className="rounded-xl border border-slate-200 p-4 space-y-3.5 bg-white">
                <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-slate-100">
                  <div className="flex items-center gap-2">
                    <span className="w-5 h-5 rounded-full bg-slate-900 text-white text-[11px] font-bold flex items-center justify-center tabular-nums">
                      2
                    </span>
                    <span className="text-sm font-bold text-slate-900">2nd Signer — Authorized / Approved By</span>
                  </div>

                  {digitalSignatures.length > 0 && (
                    <select
                      value=""
                      onChange={(e) => {
                        const found = digitalSignatures.find((s) => s.id === e.target.value);
                        if (found) applySavedSigToSlot(found, 'approved');
                      }}
                      className="text-xs px-2.5 py-1 rounded-lg border border-slate-300 bg-slate-50 text-slate-700 font-medium cursor-pointer"
                    >
                      <option value="">Quick pick from saved signatures...</option>
                      {digitalSignatures.map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.name} ({s.role})
                        </option>
                      ))}
                    </select>
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Approver Full Name *
                    </label>
                    <input
                      type="text"
                      value={approvedBy}
                      onChange={(e) => setApprovedBy(e.target.value)}
                      placeholder="e.g. Nimal Silva"
                      className="w-full text-xs px-3 py-2 bg-white border border-slate-300 rounded-lg font-semibold focus:outline-none focus:ring-2 focus:ring-emerald-500/30 focus:border-emerald-600"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Designation / Job Title *
                    </label>
                    <input
                      type="text"
                      value={designeeApproved}
                      onChange={(e) => setDesigneeApproved(e.target.value)}
                      placeholder="e.g. Project Manager / Operations Manager"
                      className="w-full text-xs px-3 py-2 bg-white border border-slate-300 rounded-lg font-medium focus:outline-none focus:ring-2 focus:ring-emerald-500/30 focus:border-emerald-600"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Department
                    </label>
                    <input
                      type="text"
                      value={departmentApproved}
                      onChange={(e) => setDepartmentApproved(e.target.value)}
                      placeholder="e.g. Central Operations & Quality Control"
                      className="w-full text-xs px-3 py-2 bg-white border border-slate-300 rounded-lg"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Box Title on Voucher
                    </label>
                    <input
                      type="text"
                      value={draftFormat.signApprovedLabel}
                      onChange={(e) =>
                        setDraftFormat((prev) => ({ ...prev, signApprovedLabel: e.target.value }))
                      }
                      placeholder="Authorized & Approved By"
                      className="w-full text-xs px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg"
                    />
                  </div>
                </div>

                {/* Quick Designation Suggestions */}
                <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                  <span className="text-slate-500">Quick titles:</span>
                  {SIGNER_2_DESIGNATION_SUGGESTIONS.map((role) => (
                    <button
                      key={role}
                      type="button"
                      onClick={() => setDesigneeApproved(role)}
                      className={`px-2 py-0.5 rounded border text-[11px] cursor-pointer transition-colors ${
                        designeeApproved === role
                          ? 'bg-emerald-50 border-emerald-500 text-emerald-800 font-semibold'
                          : 'bg-white border-slate-200 text-slate-600 hover:border-slate-300'
                      }`}
                    >
                      {role}
                    </button>
                  ))}
                </div>

                {!config?.offDigitalSignature && (
                  <div className="pt-2.5 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2">
                    {exactApprSig ? (
                      <div className="flex items-center gap-2.5">
                        <img
                          src={exactApprSig.signatureDataUrl}
                          alt={exactApprSig.name}
                          className="h-8 max-w-[110px] object-contain border border-slate-200 rounded px-1.5 py-0.5 bg-slate-50 mix-blend-multiply"
                        />
                        <span className="text-xs text-emerald-700 font-medium">
                          Digital signature matched ({exactApprSig.name})
                        </span>
                      </div>
                    ) : (
                      <span className="text-xs text-slate-500">
                        No digital signature saved for <strong>{approvedBy || '2nd Signer'}</strong> yet.
                      </span>
                    )}

                    <button
                      type="button"
                      onClick={() => openSignatureCaptureFor('approved')}
                      className="px-3 py-1.5 rounded-lg border border-emerald-300 bg-emerald-50/70 hover:bg-emerald-100 text-emerald-800 text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
                    >
                      <PenTool className="w-3.5 h-3.5" />
                      <span>{exactApprSig ? 'Replace Signature' : 'Draw / Upload Signature'}</span>
                    </button>
                  </div>
                )}
              </div>

              {/* SIGNER 3 CARD (Reviewer / Receiver + ISO Control) */}
              <div className="rounded-xl border border-slate-200 p-4 space-y-3 bg-white">
                <div className="flex items-center gap-2 pb-2 border-b border-slate-100">
                  <span className="w-5 h-5 rounded-full bg-slate-900 text-white text-[11px] font-bold flex items-center justify-center tabular-nums">
                    3
                  </span>
                  <span className="text-sm font-bold text-slate-900">
                    3rd Signer &amp; ISO Revision Control
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Reviewer / Receiver Name
                    </label>
                    <input
                      type="text"
                      value={reviewedBy}
                      onChange={(e) => setReviewedBy(e.target.value)}
                      placeholder="e.g. Site In-Charge"
                      className="w-full text-xs px-3 py-2 bg-white border border-slate-300 rounded-lg font-medium"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      3rd Box Title on Voucher
                    </label>
                    <input
                      type="text"
                      value={draftFormat.signThirdLabel}
                      onChange={(e) =>
                        setDraftFormat((prev) => ({ ...prev, signThirdLabel: e.target.value }))
                      }
                      placeholder="Reviewed / Received By"
                      className="w-full text-xs px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      ISO Issue Number
                    </label>
                    <input
                      type="text"
                      value={issueNo}
                      onChange={(e) => setIssueNo(e.target.value)}
                      className="w-full text-xs px-3 py-2 bg-white border border-slate-300 rounded-lg font-mono"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      ISO Revision Number
                    </label>
                    <input
                      type="text"
                      value={revisionNo}
                      onChange={(e) => setRevisionNo(e.target.value)}
                      className="w-full text-xs px-3 py-2 bg-white border border-slate-300 rounded-lg font-mono"
                    />
                  </div>
                </div>
              </div>

              {/* INLINE DIGITAL SIGNATURES LIBRARY */}
              <div className="rounded-xl border border-slate-200 bg-slate-50/50 p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <div className="text-xs font-bold text-slate-900">
                      Saved Digital Signatures ({digitalSignatures.length})
                    </div>
                    <div className="text-[11px] text-slate-500">
                      Click any saved officer to assign them directly as Signer 1 or Signer 2.
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => openSignatureCaptureFor('library')}
                    className="px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Add Signature</span>
                  </button>
                </div>

                {digitalSignatures.length === 0 ? (
                  <div className="p-4 rounded-lg border border-dashed border-slate-300 bg-white text-center text-xs text-slate-500">
                    No digital signatures saved yet. Click <strong>Add Signature</strong> to draw or upload one.
                  </div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {digitalSignatures.map((sig) => (
                      <div
                        key={sig.id}
                        className="p-3 rounded-lg border border-slate-200 bg-white flex flex-col justify-between gap-2"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <div className="text-xs font-bold text-slate-900 truncate">{sig.name}</div>
                            <div className="text-[11px] text-slate-500 truncate">
                              {sig.role} · {sig.department}
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() => setDeleteSigId(sig.id)}
                            className="text-slate-400 hover:text-rose-600 p-1 rounded cursor-pointer shrink-0"
                            title="Delete Signature"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>

                        <div className="h-12 bg-slate-50 rounded border border-slate-100 flex items-center justify-center p-1">
                          <img
                            src={sig.signatureDataUrl}
                            alt={sig.name}
                            className="max-h-10 max-w-full object-contain mix-blend-multiply"
                          />
                        </div>

                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => applySavedSigToSlot(sig, 'prepared')}
                            className="flex-1 py-1 rounded border border-slate-200 hover:border-emerald-500 hover:text-emerald-800 text-[11px] font-semibold text-slate-700 cursor-pointer transition-colors"
                          >
                            Set as Signer 1
                          </button>
                          <button
                            type="button"
                            onClick={() => applySavedSigToSlot(sig, 'approved')}
                            className="flex-1 py-1 rounded border border-slate-200 hover:border-emerald-500 hover:text-emerald-800 text-[11px] font-semibold text-slate-700 cursor-pointer transition-colors"
                          >
                            Set as Signer 2
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Step 3 Footer Navigation */}
              <div className="pt-4 border-t border-slate-100 flex items-center justify-between gap-3">
                <button
                  type="button"
                  onClick={() => setCurrentStep(2)}
                  className="px-3.5 py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  <span>Back</span>
                </button>
                <button
                  type="button"
                  onClick={() => setCurrentStep(4)}
                  className="px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
                >
                  <span>Next: Review &amp; Save</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          )}

          {/* =====================================================================
              STEP 4: REVIEW, SAVE & TEST PRINT
             ===================================================================== */}
          {currentStep === 4 && (
            <div className="p-5 sm:p-6 space-y-5">
              <div>
                <div className="text-xs font-semibold text-emerald-700">
                  Step 4 of 4 · {currentEditingGroupDef.groupCode}
                </div>
                <h2 className="text-lg font-bold text-slate-900 mt-0.5">
                  Review your template &amp; apply
                </h2>
                <p className="text-xs text-slate-500 mt-1">
                  Check the summary below and the live A4 preview on the right. One click saves your format, header, and signers together.
                </p>
              </div>

              {/* Clean Review Table */}
              <div className="rounded-xl border border-slate-200 divide-y divide-slate-200 bg-white">
                <div className="p-4 flex items-start justify-between gap-3">
                  <div>
                    <div className="text-[11px] font-semibold text-slate-500">1. Document Category</div>
                    <div className="text-sm font-bold text-slate-900 mt-0.5">
                      {currentEditingGroupDef.groupCode} — {GROUP_SHORT_LABELS[editingGroupId].shortTitle}
                    </div>
                    <div className="text-xs text-slate-500 mt-0.5">
                      Applies to: {currentAffectedSections.map((s) => s.sectionName).join(', ')}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setCurrentStep(1)}
                    className="text-xs font-semibold text-emerald-700 hover:underline shrink-0 cursor-pointer"
                  >
                    Change
                  </button>
                </div>

                <div className="p-4 flex items-start justify-between gap-3">
                  <div>
                    <div className="text-[11px] font-semibold text-slate-500">2. Format &amp; Company Header</div>
                    <div className="text-sm font-bold text-slate-900 mt-0.5">
                      {isUsingUploadedHeader
                        ? `Custom Uploaded Format (${draftFormat.uploadedFileName || 'Uploaded File'})`
                        : 'ISO 9001:2015 Standard Controlled Format'}
                    </div>
                    <div className="text-xs text-slate-500 mt-0.5">
                      Header: {companyName || autoTenantCompanyName} · Form Code:{' '}
                      <span className="font-mono">{draftFormat.formRefCode || 'ISO-9001-QMS'}</span>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setCurrentStep(2)}
                    className="text-xs font-semibold text-emerald-700 hover:underline shrink-0 cursor-pointer"
                  >
                    Edit
                  </button>
                </div>

                <div className="p-4 flex items-start justify-between gap-3">
                  <div className="space-y-1.5">
                    <div className="text-[11px] font-semibold text-slate-500">
                      3. Signers &amp; Designations ({config?.offDigitalSignature ? 'Hand-Sign Mode' : 'Digital Signatures ON'})
                    </div>
                    <div className="text-xs text-slate-800 space-y-1">
                      <div>
                        <span className="text-slate-500">{draftFormat.signPreparedLabel}:</span>{' '}
                        <strong>{preparedBy || autoTenantOfficer}</strong> — {designeePrepared}
                        {departmentPrepared ? ` (${departmentPrepared})` : ''}
                      </div>
                      <div>
                        <span className="text-slate-500">{draftFormat.signApprovedLabel}:</span>{' '}
                        <strong>{approvedBy || autoTenantOfficer}</strong> — {designeeApproved}
                        {departmentApproved ? ` (${departmentApproved})` : ''}
                      </div>
                      <div>
                        <span className="text-slate-500">{draftFormat.signThirdLabel}:</span>{' '}
                        <strong>{reviewedBy || autoTenantOfficer}</strong> · Issue{' '}
                        <span className="font-mono">{issueNo}</span> / Rev{' '}
                        <span className="font-mono">{revisionNo}</span>
                      </div>
                    </div>
                    <div className="text-[11px] text-slate-500">
                      Scope: {applySignersGlobally ? 'Applied to all document categories' : `Only ${currentEditingGroupDef.groupCode}`}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setCurrentStep(3)}
                    className="text-xs font-semibold text-emerald-700 hover:underline shrink-0 cursor-pointer"
                  >
                    Edit
                  </button>
                </div>
              </div>

              {/* Primary Save & Test Print Actions */}
              <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setCurrentStep(3)}
                  className="px-3.5 py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  <span>Back</span>
                </button>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setTestPrintGroupId(editingGroupId)}
                    className="px-3.5 py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-800 text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
                  >
                    <Printer className="w-3.5 h-3.5 text-slate-600" />
                    <span>Test Print Modal</span>
                  </button>

                  <button
                    type="button"
                    onClick={handleSaveAll}
                    disabled={isSavingAll}
                    className="px-5 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
                  >
                    <FileCheck2 className="w-4 h-4" />
                    <span>{isSavingAll ? 'Saving Template...' : 'Save & Apply Template'}</span>
                  </button>
                </div>
              </div>

              {/* Helpful Next Category Shortcut */}
              <div className="pt-4 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500">
                <span>Want to set up another document category next?</span>
                <button
                  type="button"
                  onClick={handleSelectNextCategory}
                  className="font-semibold text-emerald-700 hover:underline flex items-center gap-1 cursor-pointer"
                >
                  <span>Configure Next Category</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          )}
        </div>

        {/* =====================================================================
            RIGHT STICKY COLUMN: ALWAYS-VISIBLE LIVE A4 DOCUMENT PREVIEW
           ===================================================================== */}
        <div className="xl:col-span-5 xl:sticky xl:top-4 space-y-3">
          <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
            {/* Preview Toolbar */}
            <div className="px-4 py-3 border-b border-slate-200 bg-slate-50/70 flex items-center justify-between gap-2">
              <div className="min-w-0">
                <div className="text-xs font-bold text-slate-900 flex items-center gap-1.5">
                  <Eye className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                  <span className="truncate">Live A4 Preview — {currentEditingGroupDef.groupCode}</span>
                </div>
                <div className="text-[11px] text-slate-500 truncate">
                  {currentStep === 2
                    ? 'Highlighting header section'
                    : currentStep === 3
                    ? 'Highlighting signers & designations'
                    : `${currentAffectedSections.length} linked section(s)`}
                </div>
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={handleDownloadLivePdf}
                  className="px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-100 text-slate-700 text-[11px] font-semibold flex items-center gap-1 cursor-pointer"
                  title="Download Sample PDF"
                >
                  <Download className="w-3 h-3" />
                  <span>PDF</span>
                </button>
                <button
                  type="button"
                  onClick={handlePrintLivePreview}
                  className="px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-100 text-slate-700 text-[11px] font-semibold flex items-center gap-1 cursor-pointer"
                  title="Print Sample"
                >
                  <Printer className="w-3 h-3" />
                  <span>Print</span>
                </button>
              </div>
            </div>

            {/* A4 Sheet Canvas */}
            <div className="p-4 bg-slate-100/70">
              <div
                id="live-format-preview-sheet"
                className="printable-voucher-sheet bg-white border border-slate-300 rounded-lg p-4 text-black font-sans text-[11px] shadow-xs"
              >
                {/* HEADER REGION (Softly highlighted on Step 2) */}
                <div
                  className={`rounded transition-all ${
                    currentStep === 2 ? 'ring-2 ring-emerald-500/60 ring-offset-2' : ''
                  }`}
                >
                  {isUsingUploadedHeader ? (
                    <div className="pb-2 mb-2.5 border-b-2 border-black">
                      <img
                        src={draftFormat.uploadedHeaderBannerDataUrl || draftFormat.uploadedFileDataUrl}
                        alt="Uploaded Company Header Banner"
                        className="w-full max-h-[120px] object-contain mx-auto"
                      />
                    </div>
                  ) : (
                    <div
                      className="border-2 border-black mb-2.5 bg-white"
                      style={{ borderColor: draftFormat.accentColor || '#0f172a' }}
                    >
                      <div className="grid grid-cols-12 divide-x divide-black">
                        <div className="col-span-2 p-1.5 flex flex-col items-center justify-center bg-slate-50">
                          {logoType === 'image' && logoImage ? (
                            <img
                              src={logoImage}
                              alt="Company Logo"
                              className="max-h-8 max-w-full object-contain"
                            />
                          ) : (
                            <div
                              className="w-9 h-7 rounded border border-black text-white flex items-center justify-center text-[10px] font-black uppercase"
                              style={{ backgroundColor: draftFormat.accentColor || '#0f172a' }}
                            >
                              {logoText || autoTenantMonogram}
                            </div>
                          )}
                          <span className="text-[8px] font-mono font-bold text-slate-600 uppercase mt-1">
                            ISO 9001
                          </span>
                        </div>

                        <div className="col-span-6 p-2 flex flex-col justify-center text-center">
                          <div
                            className="text-sm font-black tracking-tight uppercase leading-tight"
                            style={{ color: draftFormat.accentColor || '#0f172a' }}
                          >
                            {companyName || autoTenantCompanyName}
                          </div>
                          <div className="text-[9px] leading-snug text-slate-600 mt-0.5 line-clamp-2">
                            {subtitle}
                          </div>
                          <div className="text-[8.5px] text-slate-800 font-medium mt-1 pt-1 border-t border-slate-200 truncate">
                            {[address || autoTenantAddress, tel || autoTenantTel, email || autoTenantEmail]
                              .filter(Boolean)
                              .join(' · ')}
                          </div>
                        </div>

                        <div className="col-span-4 text-[8.5px] divide-y divide-black">
                          <div className="px-1.5 py-1 flex items-center justify-between gap-1 bg-slate-100">
                            <span className="font-bold text-slate-600">FORM:</span>
                            <span className="font-mono font-black truncate">
                              {draftFormat.formRefCode || 'ISO-9001-F01'}
                            </span>
                          </div>
                          <div className="px-1.5 py-1 flex items-center justify-between gap-1">
                            <span className="font-bold text-slate-600">ISS/REV:</span>
                            <span className="font-mono font-bold">
                              {issueNo || '01'} / {revisionNo || '00'}
                            </span>
                          </div>
                          <div className="px-1.5 py-1 flex items-center justify-between gap-1">
                            <span className="font-bold text-slate-600">DATE:</span>
                            <span className="font-mono font-bold">
                              {getCountryTodayIsoDate()}
                            </span>
                          </div>
                        </div>
                      </div>
                    </div>
                  )}
                </div>

                {/* VOUCHER TITLE */}
                <div className="text-center my-2">
                  <span
                    className="inline-block px-3 py-0.5 rounded text-xs font-extrabold uppercase tracking-wide"
                    style={
                      draftFormat.gridStyle === 'modern_corporate'
                        ? { backgroundColor: draftFormat.accentColor || '#0f172a', color: '#ffffff' }
                        : { color: draftFormat.accentColor || '#0f172a' }
                    }
                  >
                    {draftFormat.customMainTitle ||
                      currentEditingGroupDef.affectedSections[0]?.voucherTitle.toUpperCase()}
                  </span>
                </div>

                {/* SAMPLE ITEMS TABLE */}
                <div className="border border-black my-2">
                  <table className="w-full text-[10px] border-collapse">
                    <thead>
                      <tr
                        className="font-bold text-center border-b border-black"
                        style={
                          draftFormat.gridStyle === 'modern_corporate'
                            ? { backgroundColor: draftFormat.accentColor || '#0f172a', color: '#ffffff' }
                            : { backgroundColor: '#f1f5f9', color: '#000000' }
                        }
                      >
                        <th className="py-1 px-1 w-[10%] border-r border-black/30">
                          {draftFormat.colItemNoLabel || 'No'}
                        </th>
                        <th className="py-1 px-1.5 w-[48%] text-left border-r border-black/30">
                          {draftFormat.colDescriptionLabel || 'Description'}
                        </th>
                        <th className="py-1 px-1 w-[12%] border-r border-black/30">
                          {draftFormat.colUnitLabel || 'UOM'}
                        </th>
                        <th className="py-1 px-1 w-[14%] text-right border-r border-black/30">
                          {draftFormat.colQtyLabel || 'Qty'}
                        </th>
                        <th className="py-1 px-1 w-[16%] text-left">
                          {draftFormat.colRemarksLabel || 'Remarks'}
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-black">
                      <tr>
                        <td className="py-1.5 px-1 text-center font-mono border-r border-black">01</td>
                        <td className="py-1.5 px-1.5 border-r border-black">Sample Controlled Material Item 01</td>
                        <td className="py-1.5 px-1 text-center font-mono border-r border-black">NOS</td>
                        <td className="py-1.5 px-1 text-right font-mono font-bold border-r border-black">100</td>
                        <td className="py-1.5 px-1 text-slate-600">Verified</td>
                      </tr>
                      <tr>
                        <td className="py-1.5 px-1 text-center font-mono border-r border-black">02</td>
                        <td className="py-1.5 px-1.5 border-r border-black">Sample Controlled Material Item 02</td>
                        <td className="py-1.5 px-1 text-center font-mono border-r border-black">MTR</td>
                        <td className="py-1.5 px-1 text-right font-mono font-bold border-r border-black">250</td>
                        <td className="py-1.5 px-1 text-slate-600">Verified</td>
                      </tr>
                    </tbody>
                  </table>
                </div>

                {/* SIGN-OFF MATRIX REGION (Softly highlighted on Step 3) */}
                <div
                  className={`border border-black text-[10px] mt-2.5 rounded-xs transition-all ${
                    currentStep === 3 ? 'ring-2 ring-emerald-500/70 ring-offset-2' : ''
                  }`}
                >
                  <div className="grid grid-cols-3 divide-x divide-black">
                    <div className="p-2">
                      <div className="text-[9px] text-slate-600 font-bold truncate">
                        {draftFormat.signPreparedLabel || 'Prepared & Checked By'}
                      </div>
                      {!config?.offDigitalSignature && prepSig ? (
                        <img
                          src={prepSig.signatureDataUrl}
                          alt="Signer 1 Signature"
                          className="h-7 object-contain my-1 mix-blend-multiply"
                        />
                      ) : (
                        <div className="h-9 flex flex-col justify-end my-1">
                          <div className="border-b border-dashed border-slate-400 w-full mb-0.5" />
                          <div className="text-[8.5px] text-slate-400 italic">Signature</div>
                        </div>
                      )}
                      <div className="font-bold text-slate-900 truncate">
                        {preparedBy || autoTenantOfficer}
                      </div>
                      <div className="text-[9px] text-slate-600 truncate">{designeePrepared}</div>
                      {departmentPrepared && (
                        <div className="text-[8.5px] text-slate-400 truncate">{departmentPrepared}</div>
                      )}
                    </div>

                    <div className="p-2">
                      <div className="text-[9px] text-slate-600 font-bold truncate">
                        {draftFormat.signApprovedLabel || 'Authorized & Approved By'}
                      </div>
                      {!config?.offDigitalSignature && apprSig ? (
                        <img
                          src={apprSig.signatureDataUrl}
                          alt="Signer 2 Signature"
                          className="h-7 object-contain my-1 mix-blend-multiply"
                        />
                      ) : (
                        <div className="h-9 flex flex-col justify-end my-1">
                          <div className="border-b border-dashed border-slate-400 w-full mb-0.5" />
                          <div className="text-[8.5px] text-slate-400 italic">Signature</div>
                        </div>
                      )}
                      <div className="font-bold text-slate-900 truncate">
                        {approvedBy || autoTenantOfficer}
                      </div>
                      <div className="text-[9px] text-slate-600 truncate">{designeeApproved}</div>
                      {departmentApproved && (
                        <div className="text-[8.5px] text-slate-400 truncate">{departmentApproved}</div>
                      )}
                    </div>

                    <div className="p-2">
                      <div className="text-[9px] text-slate-600 font-bold truncate">
                        {draftFormat.signThirdLabel || 'Reviewed / Received By'}
                      </div>
                      {!config?.offDigitalSignature && exactRevSig ? (
                        <img
                          src={exactRevSig.signatureDataUrl}
                          alt="Signer 3 Signature"
                          className="h-7 object-contain my-1 mix-blend-multiply"
                        />
                      ) : (
                        <div className="h-9 flex flex-col justify-end my-1">
                          <div className="border-b border-dashed border-slate-400 w-full mb-0.5" />
                          <div className="text-[8.5px] text-slate-400 italic">Sign &amp; Stamp</div>
                        </div>
                      )}
                      <div className="font-bold text-slate-900 truncate">
                        {reviewedBy || autoTenantOfficer}
                      </div>
                      <div className="text-[9px] text-slate-600 font-mono">
                        ISS {issueNo || '01'} / REV {revisionNo || '00'}
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* TEST PRINT MODAL */}
      {testPrintGroupId && (
        <PrintableDocumentModal
          isOpen={!!testPrintGroupId}
          onClose={() => setTestPrintGroupId(null)}
          formatGroupOverride={testPrintGroupId}
          title={
            sectionFormats[testPrintGroupId]?.customMainTitle ||
            COMPANY_FORMAT_GROUPS.find((g) => g.groupId === testPrintGroupId)?.affectedSections[0]?.voucherTitle.toUpperCase() ||
            'ISO 9001:2015 CONTROLLED VOUCHER FORMAT PREVIEW'
          }
          documentNumber={
            COMPANY_FORMAT_GROUPS.find((g) => g.groupId === testPrintGroupId)?.affectedSections[0]?.docCode ||
            'DOC-2026-0001'
          }
          documentDate={new Date().toISOString()}
          recipientLabel="DESTINATION / CUSTODIAN"
          recipientName={`${autoTenantCompanyName} — Warehouse & Site Operations`}
          recipientSubDetails={`Format: ${testPrintGroupId}`}
          notes="Official ISO 9001:2015 Controlled Document preview."
          items={[
            {
              itemCode: 'ITM-001',
              itemName: 'STANDARD CONTROLLED INVENTORY ITEM ROW 01',
              category: 'Standard Material',
              quantity: 100,
              unit: 'NOS',
              remarks: 'ISO QMS Verified',
            },
            {
              itemCode: 'ITM-002',
              itemName: 'STANDARD CONTROLLED INVENTORY ITEM ROW 02',
              category: 'Standard Material',
              quantity: 250,
              unit: 'MTRS',
              remarks: 'ISO QMS Verified',
            },
          ]}
        />
      )}

      {/* MODAL: CAPTURE / UPLOAD DIGITAL SIGNATURE */}
      {showSigModal && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4 backdrop-blur-xs">
          <div className="bg-white rounded-xl shadow-2xl max-w-md w-full border border-slate-200 p-6 space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
                <PenTool className="w-4 h-4 text-emerald-600" />
                <span>Add Digital Signature</span>
              </h3>
              <button
                type="button"
                onClick={handleCloseSigModal}
                className="text-slate-400 hover:text-slate-700 font-bold cursor-pointer"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleSaveSignature} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Signer Full Name *
                </label>
                <input
                  type="text"
                  required
                  value={sigName}
                  onChange={(e) => setSigName(e.target.value)}
                  placeholder={autoTenantOfficer}
                  className="w-full text-xs px-3 py-2 border border-slate-300 rounded-lg font-semibold"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Designation
                  </label>
                  <input
                    type="text"
                    value={sigRole}
                    onChange={(e) => setSigRole(e.target.value)}
                    className="w-full text-xs px-3 py-2 border border-slate-300 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Department
                  </label>
                  <input
                    type="text"
                    value={sigDept}
                    onChange={(e) => setSigDept(e.target.value)}
                    className="w-full text-xs px-3 py-2 border border-slate-300 rounded-lg"
                  />
                </div>
              </div>

              <div className="flex items-center justify-between pt-1">
                <span className="text-xs font-semibold text-slate-700">Signature Input:</span>
                <div className="inline-flex rounded-lg border border-slate-200 bg-slate-100 p-0.5 text-xs">
                  <button
                    type="button"
                    onClick={() => setSigInputMode('draw')}
                    className={`px-2.5 py-1 rounded-md font-semibold transition-colors cursor-pointer ${
                      sigInputMode === 'draw' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
                    }`}
                  >
                    Draw on Screen
                  </button>
                  <button
                    type="button"
                    onClick={() => setSigInputMode('upload')}
                    className={`px-2.5 py-1 rounded-md font-semibold transition-colors cursor-pointer ${
                      sigInputMode === 'upload' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
                    }`}
                  >
                    Upload Image
                  </button>
                </div>
              </div>

              {sigInputMode === 'draw' ? (
                <div className="relative border-2 border-dashed border-slate-300 rounded-lg bg-slate-50 overflow-hidden">
                  <canvas
                    ref={canvasRef}
                    width={380}
                    height={120}
                    className="cursor-crosshair w-full h-[120px] touch-none"
                    onMouseDown={startDrawing}
                    onMouseMove={draw}
                    onMouseUp={stopDrawing}
                    onMouseLeave={stopDrawing}
                    onTouchStart={startDrawing}
                    onTouchMove={draw}
                    onTouchEnd={stopDrawing}
                  />
                  <button
                    type="button"
                    onClick={clearCanvas}
                    className="absolute top-2 right-2 text-[10px] font-bold text-slate-500 hover:text-slate-800 bg-white/90 px-2 py-1 rounded border cursor-pointer"
                  >
                    Clear Pad
                  </button>
                </div>
              ) : (
                <div className="space-y-2">
                  <label className="border-2 border-dashed border-slate-300 rounded-lg p-5 flex flex-col items-center justify-center cursor-pointer hover:bg-slate-50 transition-colors">
                    <Upload className="w-5 h-5 text-slate-400 mb-1.5" />
                    <span className="text-xs font-semibold text-slate-700 text-center">
                      {isUploadingSig
                        ? 'Optimizing & uploading signature...'
                        : 'Choose signature image (PNG / JPG / WebP)'}
                    </span>
                    <input
                      type="file"
                      accept="image/*"
                      onChange={handleFileUploadSig}
                      disabled={isUploadingSig}
                      className="hidden"
                    />
                  </label>
                  {(sigLocalPreviewUrl || sigDataUrl) && (
                    <div className="h-16 bg-slate-50 border rounded-lg flex items-center justify-center p-2">
                      <img
                        src={sigLocalPreviewUrl || sigDataUrl}
                        alt="Signature Preview"
                        className="max-h-14 object-contain"
                      />
                    </div>
                  )}
                </div>
              )}

              {sigModalError && (
                <div className="px-3 py-2 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 text-xs font-medium">
                  {sigModalError}
                </div>
              )}

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={handleCloseSigModal}
                  disabled={isUploadingSig}
                  className="px-4 py-2 rounded-lg border border-slate-200 text-slate-700 text-xs font-semibold hover:bg-slate-50 disabled:opacity-60 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isUploadingSig}
                  className="px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white text-xs font-semibold cursor-pointer"
                >
                  {isUploadingSig ? 'Saving...' : 'Save Signature'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* CONFIRM DELETE SIGNATURE MODAL */}
      <ConfirmModal
        isOpen={deleteSigId !== null}
        title="Delete Digital Signature"
        message="Are you sure you want to remove this digital signature from the library?"
        confirmLabel="Remove Signature"
        isDestructive={true}
        onConfirm={() => {
          if (deleteSigId) {
            deleteDigitalSignature(deleteSigId);
            setDeleteSigId(null);
            showFeedback('Digital signature removed.');
          }
        }}
        onCancel={() => setDeleteSigId(null)}
      />
    </div>
  );
};
