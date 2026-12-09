import React, { useState, useEffect } from 'react';
import {
  Building2,
  Mail,
  Lock,
  User,
  Phone,
  Coins,
  Warehouse,
  CheckCircle2,
  ShieldCheck,
  X,
  ArrowRight,
  AlertCircle,
  AlertTriangle,
  Crown,
  Briefcase,
} from 'lucide-react';
import { useStock } from '../../context/StockContext';
import {
  TenantRegistrationForm,
  SubscriptionPaymentCurrency,
  IndustryType,
  computePlatformPricingMetrics,
  isGenericSuperAdminName,
  stripSuperAdminSuffix,
} from '../../types';
import {
  INDUSTRY_OPTION_GROUPS,
  getIndustryProfile,
  validateIndustrySelection,
} from '../../config/industryProfiles';
import { TermsConditionsModal } from './TermsConditionsModal';
import { LegalDocId } from './legalPoliciesData';
import {
  detectActivePhoneCountry,
  enforceCountryPhoneInput,
  analyzeCountryPhone,
} from '../../utils/phoneCountryUtils';
import { ALL_WORLD_COUNTRIES } from '../../utils/worldCountriesData';
import { PhoneCountryBadge } from '../common/PhoneCountryBadge';
import { SearchableCountrySelect } from '../common/SearchableCountrySelect';

export type LandingSelectedPlan = 'trial' | 'monthly' | 'annual';

interface TenantSignupModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccessLogin?: () => void;
  selectedPlan?: LandingSelectedPlan;
  previewCurrency?: SubscriptionPaymentCurrency;
}

const PREVIEW_CURRENCY_TO_SYMBOL: Record<SubscriptionPaymentCurrency, string> = {
  USD: '$',
  LKR: 'Rs.',
  EUR: '€',
  GBP: '£',
  AUD: 'A$',
  SGD: 'S$',
};

export const TenantSignupModal: React.FC<TenantSignupModalProps> = ({
  isOpen,
  onClose,
  onSuccessLogin,
  selectedPlan = 'trial',
  previewCurrency,
}) => {
  const { registerTenant, platformPricing } = useStock();
  const pricingMetrics = computePlatformPricingMetrics(platformPricing);

  const initialDetectedRule = detectActivePhoneCountry();

  const [formData, setFormData] = useState<TenantRegistrationForm>({
    companyName: '',
    slug: '',
    industryType: '',
    industryLabel: '',
    adminFullName: '',
    adminEmail: '',
    adminPassword: '',
    contactPhone: '',
    currencySymbol: initialDetectedRule.currencies[0] || 'Rs.',
    country: initialDetectedRule.name || 'Sri Lanka',
    initialWarehouseName: 'Central Main Warehouse',
  });

  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [agreedToTerms, setAgreedToTerms] = useState(false);
  const [acknowledgedPreviewMode, setAcknowledgedPreviewMode] = useState(false);
  const [showTermsModal, setShowTermsModal] = useState(false);
  const [legalDocTab, setLegalDocTab] = useState<LegalDocId>('terms');

  useEffect(() => {
    if (isOpen) {
      setErrorMsg(null);
      setSuccessMsg(null);
      setIsSubmitting(false);
      setAcknowledgedPreviewMode(false);
      if (previewCurrency && PREVIEW_CURRENCY_TO_SYMBOL[previewCurrency]) {
        const mappedSymbol = PREVIEW_CURRENCY_TO_SYMBOL[previewCurrency];
        setFormData((prev) =>
          prev.companyName.trim() ? prev : { ...prev, currencySymbol: mappedSymbol }
        );
      }
    }
  }, [isOpen, previewCurrency]);

  if (!isOpen) return null;

  const activeCountryRule = detectActivePhoneCountry({
    phoneValue: formData.contactPhone,
    tenantCountry: formData.country,
    currencySymbol: formData.currencySymbol,
  });

  const generateWorkspaceSlug = (name: string): string =>
    name
      .toLowerCase()
      .replace(/[^a-z0-9]/g, '-')
      .replace(/-+/g, '-')
      .replace(/^-|-$/g, '');

  const handleCompanyNameChange = (name: string) => {
    setFormData((prev) => ({
      ...prev,
      companyName: name,
      slug: generateWorkspaceSlug(name),
    }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    if (!acknowledgedPreviewMode) {
      setErrorMsg(
        'Please confirm that this workspace is for trial testing with sample data only (do not enter real production stock before next year’s official launch).'
      );
      return;
    }

    if (!agreedToTerms) {
      setErrorMsg('You must agree to the Terms & Conditions to proceed.');
      return;
    }

    if (!formData.companyName.trim()) {
      setErrorMsg('Please enter your company or business name.');
      return;
    }
    const industryCheck = validateIndustrySelection(formData.industryType, formData.industryLabel);
    if (!industryCheck.valid || !industryCheck.industryType || !industryCheck.industryLabel) {
      setErrorMsg(industryCheck.error || 'Please select your business industry before continuing.');
      return;
    }
    const cleanAdminName = stripSuperAdminSuffix(formData.adminFullName);
    if (!cleanAdminName || cleanAdminName.length < 2 || isGenericSuperAdminName(cleanAdminName)) {
      setErrorMsg(
        'Super Admin Full Name is mandatory (e.g. Kamal Perera). Generic names like "Admin" or "Super Admin" are not allowed.'
      );
      return;
    }
    if (!formData.adminEmail.trim()) {
      setErrorMsg('Please enter your administrator email address.');
      return;
    }
    if (!formData.adminPassword || formData.adminPassword.length < 6) {
      setErrorMsg('Password must be at least 6 characters.');
      return;
    }
    if ((formData.contactPhone || '').trim()) {
      const phoneCheck = analyzeCountryPhone(formData.contactPhone || '', {
        tenantCountry: formData.country,
        currencySymbol: formData.currencySymbol,
      });
      if (!phoneCheck.isValid) {
        setErrorMsg(phoneCheck.error || 'Please enter a valid phone number for your selected country.');
        return;
      }
    }

    setIsSubmitting(true);
    try {
      const submissionPayload: TenantRegistrationForm = {
        ...formData,
        industryType: industryCheck.industryType,
        industryLabel: industryCheck.industryLabel,
        slug: generateWorkspaceSlug(formData.companyName),
      };
      const res = await registerTenant(submissionPayload);
      if (res.success) {
        setSuccessMsg(res.message);
        setTimeout(() => {
          onClose();
          if (onSuccessLogin) onSuccessLogin();
        }, 1200);
      } else {
        setErrorMsg(res.message);
        setIsSubmitting(false);
      }
    } catch (err: any) {
      setErrorMsg(err?.message || 'Failed to create workspace.');
      setIsSubmitting(false);
    }
  };

  return (
    <>
    <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4 overflow-y-auto">
      <div className="bg-slate-900 border border-slate-800 text-slate-100 rounded-2xl max-w-2xl w-full shadow-2xl overflow-hidden my-auto animate-in fade-in zoom-in-95 duration-200">
        {/* Top Header */}
        <div className="relative px-6 pt-6 pb-5 border-b border-slate-800/80 bg-gradient-to-r from-emerald-950/40 via-slate-900 to-slate-900">
          <button
            type="button"
            onClick={onClose}
            aria-label="Close registration modal"
            className="absolute top-5 right-5 p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>

          <div className="flex flex-wrap items-center gap-2 mb-2 pr-8">
            <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-emerald-500/10 text-emerald-400 border border-emerald-500/30 flex items-center gap-1">
              <ShieldCheck className="w-3 h-3" />
              <span>{pricingMetrics.trialDays}-Day Free Trial · $0 Today</span>
            </span>
            {selectedPlan === 'annual' ? (
              <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-amber-400/15 text-amber-300 border border-amber-400/35 flex items-center gap-1">
                <Crown className="w-3 h-3" />
                <span>
                  Selected: Pro Annual (${pricingMetrics.annualPriceClean}/yr · Save {pricingMetrics.annualSavingsPercent}%)
                </span>
              </span>
            ) : selectedPlan === 'monthly' ? (
              <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-sky-500/15 text-sky-300 border border-sky-400/35">
                Selected: Pro Monthly (${pricingMetrics.monthlyPriceFormatted}/mo after trial)
              </span>
            ) : (
              <span className="text-xs text-slate-400">
                Then ${pricingMetrics.monthlyPriceFormatted}/mo or ${pricingMetrics.annualPriceClean}/yr (Save {pricingMetrics.annualSavingsPercent}%)
              </span>
            )}
          </div>

          <h2 className="text-xl sm:text-2xl font-black text-white tracking-tight">
            Register Your Company Workspace
          </h2>
          <p className="text-xs text-slate-400 mt-1">
            Get instant access to your private, isolated multi-site inventory platform in under 60 seconds.
          </p>
        </div>

        {/* Content & Form */}
        <div className="p-6">
          {/* Pre-Launch Preview & Testing Notice */}
          <div className="mb-4 p-3.5 rounded-xl bg-amber-500/12 border border-amber-400/45 text-amber-100 flex items-start gap-3">
            <AlertTriangle className="w-5 h-5 text-amber-400 shrink-0 mt-0.5" />
            <div className="text-xs leading-relaxed space-y-0.5">
              <div className="font-extrabold text-amber-300">
                Pre-Launch Preview — Trial &amp; Testing Only
              </div>
              <p className="text-amber-100/90 font-medium">
                You are welcome to create an account and test all features using sample data.{' '}
                <strong className="text-white">Please do not enter real/live company stock yet</strong> — official production launch begins <strong className="text-amber-300">next year</strong>.
              </p>
            </div>
          </div>

          {errorMsg && (
            <div className="mb-4 p-3 bg-rose-950/50 border border-rose-800/80 rounded-xl text-xs text-rose-300 flex items-center gap-2">
              <AlertCircle className="w-4 h-4 text-rose-400 shrink-0" />
              <span>{errorMsg}</span>
            </div>
          )}

          {successMsg && (
            <div className="mb-4 p-3.5 bg-emerald-950/60 border border-emerald-700 rounded-xl text-xs text-emerald-300 flex items-center gap-2 font-medium">
              <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0" />
              <span>{successMsg}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            {/* Company Info */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 items-start">
              <div className="flex flex-col">
                <div className="min-h-[22px] flex items-center mb-1.5">
                  <label className="text-xs font-bold text-slate-300 leading-none">
                    Company / Organization Name *
                  </label>
                </div>
                <div className="relative">
                  <Building2 className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    required
                    placeholder="e.g. Apex Telecommunications"
                    value={formData.companyName}
                    onChange={(e) => handleCompanyNameChange(e.target.value)}
                    className="w-full h-10 pl-9 pr-3 bg-slate-950/80 border border-slate-800 rounded-xl text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-emerald-500"
                  />
                </div>
              </div>

              <div className="flex flex-col">
                <div className="min-h-[22px] flex items-center justify-between gap-2 mb-1.5">
                  <label className="text-xs font-bold text-slate-300 leading-none whitespace-nowrap">
                    Workspace Slug
                  </label>
                  <span className="inline-flex items-center gap-1 text-[10px] font-medium text-slate-400 whitespace-nowrap shrink-0">
                    <Lock className="w-3 h-3 text-slate-500" />
                    <span>Auto-generated · View-Only</span>
                  </span>
                </div>
                <div className="relative">
                  <span className="text-[11px] text-slate-500 absolute left-3 top-1/2 -translate-y-1/2 font-mono pointer-events-none">
                    app/
                  </span>
                  <input
                    type="text"
                    readOnly
                    tabIndex={-1}
                    aria-readonly="true"
                    placeholder="auto-generated-from-company"
                    value={formData.slug}
                    className="w-full h-10 pl-11 pr-8 bg-slate-950/45 border border-slate-800/90 rounded-xl text-xs font-mono text-emerald-400/90 placeholder:text-slate-600 cursor-not-allowed select-all focus:outline-none"
                  />
                  <Lock className="w-3.5 h-3.5 text-slate-500 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                </div>
              </div>
            </div>

            {/* Mandatory Industry Selection */}
            <div className="space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 items-start">
                <div className={`flex flex-col ${formData.industryType === 'custom' ? '' : 'sm:col-span-2'}`}>
                  <div className="min-h-[22px] flex items-center justify-between gap-2 mb-1.5">
                    <label htmlFor="signup-industry-select" className="text-xs font-bold text-slate-300 leading-none">
                      Business Industry <span className="text-emerald-400">(Mandatory) *</span>
                    </label>
                    <span className="text-[10px] font-medium text-slate-400">
                      Tailors templates &amp; workflows
                    </span>
                  </div>
                  <div className="relative">
                    <Briefcase className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <select
                      id="signup-industry-select"
                      required
                      value={formData.industryType}
                      onChange={(e) => {
                        const nextVal = e.target.value as IndustryType | '';
                        setFormData((prev) => ({
                          ...prev,
                          industryType: nextVal,
                          industryLabel:
                            nextVal === 'custom'
                              ? prev.industryType === 'custom'
                                ? prev.industryLabel || ''
                                : ''
                              : nextVal
                              ? getIndustryProfile(nextVal).label
                              : '',
                        }));
                      }}
                      className="w-full h-10 pl-9 pr-3 bg-slate-950/80 border border-slate-800 rounded-xl text-xs text-white focus:outline-none focus:border-emerald-500"
                    >
                      <option value="">-- Select Your Business Industry * --</option>
                      {INDUSTRY_OPTION_GROUPS.map((group) => (
                        <optgroup key={group.id} label={group.label}>
                          {group.options.map((opt) => (
                            <option key={opt.value} value={opt.value}>
                              {opt.label}
                            </option>
                          ))}
                        </optgroup>
                      ))}
                    </select>
                  </div>
                </div>

                {formData.industryType === 'custom' && (
                  <div className="flex flex-col">
                    <div className="min-h-[22px] flex items-center justify-between gap-2 mb-1.5">
                      <label htmlFor="signup-custom-industry" className="text-xs font-bold text-slate-300 leading-none">
                        Enter Your Industry Name <span className="text-emerald-400">*</span>
                      </label>
                      <span className="text-[10px] text-slate-400">2–60 chars</span>
                    </div>
                    <input
                      id="signup-custom-industry"
                      type="text"
                      required
                      minLength={2}
                      maxLength={60}
                      placeholder="e.g. Medical Equipment, Marine Engineering"
                      value={formData.industryLabel || ''}
                      onChange={(e) =>
                        setFormData((prev) => ({
                          ...prev,
                          industryLabel: e.target.value,
                        }))
                      }
                      className="w-full h-10 px-3 bg-slate-950/80 border border-emerald-500/60 rounded-xl text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-emerald-400"
                    />
                  </div>
                )}
              </div>

              {formData.industryType && (
                <div className="px-3 py-2 rounded-xl bg-emerald-500/10 border border-emerald-500/25 text-[11px] text-emerald-200 leading-relaxed flex items-start gap-2">
                  <Briefcase className="w-3.5 h-3.5 text-emerald-400 shrink-0 mt-0.5" />
                  <span>
                    <strong className="text-emerald-300">
                      {formData.industryType === 'custom'
                        ? (formData.industryLabel || '').trim() || 'Custom Industry'
                        : getIndustryProfile(formData.industryType).label}
                      :
                    </strong>{' '}
                    {getIndustryProfile(formData.industryType).description}
                  </span>
                </div>
              )}
            </div>

            {/* Administrator Account */}
            <div className="border-t border-slate-800/80 pt-3.5 space-y-3">
              <span className="text-[11px] font-bold uppercase tracking-wider text-emerald-400 block">
                Super Admin Account
              </span>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 items-start">
                <div className="flex flex-col">
                  <div className="min-h-[22px] flex items-center mb-1.5">
                    <label className="text-xs font-bold text-slate-300 leading-none">
                      Super Admin Full Name <span className="text-emerald-400">(Mandatory) *</span>
                    </label>
                  </div>
                  <div className="relative">
                    <User className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type="text"
                      required
                      placeholder="e.g. Kamal Perera"
                      value={formData.adminFullName}
                      onChange={(e) =>
                        setFormData((prev) => ({ ...prev, adminFullName: e.target.value }))
                      }
                      className="w-full h-10 pl-9 pr-3 bg-slate-950/80 border border-slate-800 rounded-xl text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-emerald-500"
                    />
                  </div>
                  <p className="text-[10px] text-slate-400 mt-1.5 leading-snug">
                    Your First Name is verified on Super Admin login &amp; actions log as{' '}
                    <strong className="text-slate-200">
                      {stripSuperAdminSuffix(formData.adminFullName) || 'Your Name'} (as Super Admin)
                    </strong>.
                  </p>
                </div>

                <div className="flex flex-col">
                  <div className="min-h-[22px] flex items-center mb-1.5">
                    <label className="text-xs font-bold text-slate-300 leading-none">
                      Admin Work Email *
                    </label>
                  </div>
                  <div className="relative">
                    <Mail className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type="email"
                      required
                      placeholder="kasun@company.com"
                      value={formData.adminEmail}
                      onChange={(e) =>
                        setFormData((prev) => ({ ...prev, adminEmail: e.target.value }))
                      }
                      className="w-full h-10 pl-9 pr-3 bg-slate-950/80 border border-slate-800 rounded-xl text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-emerald-500"
                    />
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 items-start">
                <div className="flex flex-col">
                  <div className="min-h-[22px] flex items-center mb-1.5">
                    <label className="text-xs font-bold text-slate-300 leading-none">
                      Admin Password * (Min 6 chars)
                    </label>
                  </div>
                  <div className="relative">
                    <Lock className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type="password"
                      required
                      minLength={6}
                      placeholder="••••••••"
                      value={formData.adminPassword}
                      onChange={(e) =>
                        setFormData((prev) => ({ ...prev, adminPassword: e.target.value }))
                      }
                      className="w-full h-10 pl-9 pr-3 bg-slate-950/80 border border-slate-800 rounded-xl text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-emerald-500"
                    />
                  </div>
                </div>

                <div className="flex flex-col">
                  <div className="min-h-[22px] flex items-center justify-between gap-2 mb-1.5">
                    <label className="text-xs font-bold text-slate-300 leading-none whitespace-nowrap">
                      Contact Phone Number
                    </label>
                    <PhoneCountryBadge
                      value={formData.contactPhone}
                      countryOverride={formData.country}
                      currencyOverride={formData.currencySymbol}
                      className="whitespace-nowrap shrink-0"
                      dark
                    />
                  </div>
                  <div className="relative">
                    <Phone className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type="tel"
                      placeholder={activeCountryRule.localPlaceholder}
                      value={formData.contactPhone}
                      onChange={(e) => {
                        const capped = enforceCountryPhoneInput(e.target.value, {
                          tenantCountry: formData.country,
                          currencySymbol: formData.currencySymbol,
                        });
                        setFormData((prev) => ({ ...prev, contactPhone: capped }));
                      }}
                      className="w-full h-10 pl-9 pr-3 bg-slate-950/80 border border-slate-800 rounded-xl text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-emerald-500"
                    />
                  </div>
                </div>
              </div>
            </div>

            {/* Country, Warehouse & Currency Preferences */}
            <div className="border-t border-slate-800/80 pt-3.5">
              <span className="text-[11px] font-bold uppercase tracking-wider text-emerald-400 mb-2.5 block">
                Country, Warehouse &amp; Currency
              </span>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5 items-start">
                <div className="flex flex-col min-w-0">
                  <div className="min-h-[20px] flex items-center mb-1.5">
                    <label className="text-xs font-bold text-slate-300 leading-none whitespace-nowrap">
                      Operating Country
                    </label>
                  </div>
                  <SearchableCountrySelect
                    variant="dark"
                    buttonClassName="h-10"
                    value={formData.country || 'Sri Lanka'}
                    onChange={(selectedCountryObj) => {
                      const nextCurrency = selectedCountryObj.defaultCurrency || formData.currencySymbol;
                      setFormData((prev) => ({
                        ...prev,
                        country: selectedCountryObj.name,
                        currencySymbol: nextCurrency,
                        contactPhone: enforceCountryPhoneInput(prev.contactPhone || '', {
                          tenantCountry: selectedCountryObj.name,
                          currencySymbol: nextCurrency,
                        }),
                      }));
                    }}
                  />
                </div>

                <div className="flex flex-col min-w-0">
                  <div className="min-h-[20px] flex items-center mb-1.5">
                    <label className="text-xs font-bold text-slate-300 leading-none whitespace-nowrap">
                      Default Currency
                    </label>
                  </div>
                  <div className="relative">
                    <Coins className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <select
                      value={formData.currencySymbol}
                      onChange={(e) =>
                        setFormData((prev) => ({ ...prev, currencySymbol: e.target.value }))
                      }
                      className="w-full h-10 pl-9 pr-3 bg-slate-950/80 border border-slate-800 rounded-xl text-xs text-white focus:outline-none focus:border-emerald-500"
                    >
                      <option value="Rs.">Rs. (Sri Lankan Rupee)</option>
                      <option value="$">$ (USD - US Dollar)</option>
                      <option value="€">€ (EUR - Euro)</option>
                      <option value="£">£ (GBP - British Pound)</option>
                      <option value="₹">₹ (INR - Indian Rupee)</option>
                      <option value="AED">AED (UAE Dirham)</option>
                      <option value="A$">A$ (Australian Dollar)</option>
                      <option value="S$">S$ (Singapore Dollar)</option>
                      <option value="QAR">QAR (Qatari Riyal)</option>
                      <option value="SAR">SAR (Saudi Riyal)</option>
                      <option value="MVR">MVR (Maldivian Rufiyaa)</option>
                      {(() => {
                        const presetCurrencies = new Set([
                          'Rs.',
                          '$',
                          '€',
                          '£',
                          '₹',
                          'AED',
                          'A$',
                          'S$',
                          'QAR',
                          'SAR',
                          'MVR',
                        ]);
                        const uniqueExtra = new Map<string, string>();
                        ALL_WORLD_COUNTRIES.forEach((wc) => {
                          if (!presetCurrencies.has(wc.defaultCurrency) && !uniqueExtra.has(wc.defaultCurrency)) {
                            uniqueExtra.set(wc.defaultCurrency, wc.currencyLabel);
                          }
                        });
                        return Array.from(uniqueExtra.entries()).map(([code, label]) => (
                          <option key={code} value={code}>
                            {label}
                          </option>
                        ));
                      })()}
                    </select>
                  </div>
                </div>

                <div className="flex flex-col min-w-0">
                  <div className="min-h-[20px] flex items-center mb-1.5">
                    <label className="text-xs font-bold text-slate-300 leading-none whitespace-nowrap">
                      Initial Main Warehouse
                    </label>
                  </div>
                  <div className="relative">
                    <Warehouse className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type="text"
                      placeholder="Central Main Warehouse"
                      value={formData.initialWarehouseName}
                      onChange={(e) =>
                        setFormData((prev) => ({
                          ...prev,
                          initialWarehouseName: e.target.value,
                        }))
                      }
                      className="w-full h-10 pl-9 pr-3 bg-slate-950/80 border border-slate-800 rounded-xl text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-emerald-500"
                    />
                  </div>
                </div>
              </div>
            </div>

            {/* Trial Guarantee Callout & Terms Checkbox */}
            <div className="space-y-3">
              <div className="bg-slate-950/60 border border-slate-800 rounded-xl p-3 flex items-center gap-3">
                <ShieldCheck className="w-5 h-5 text-emerald-400 shrink-0" />
                <div className="text-[11px] text-slate-400 leading-relaxed">
                  <span className="font-bold text-slate-200">100% Risk Free:</span> No credit card required to start. Your {pricingMetrics.trialDays}-day free trial gives full access to all features. Continue for ${pricingMetrics.monthlyPriceFormatted}/month thereafter.
                </div>
              </div>
              
              <div className="flex items-start gap-2.5 px-3 py-2.5 rounded-xl bg-amber-500/10 border border-amber-400/35">
                <input
                  type="checkbox"
                  id="preview-testing-ack"
                  checked={acknowledgedPreviewMode}
                  onChange={(e) => setAcknowledgedPreviewMode(e.target.checked)}
                  className="w-4 h-4 mt-0.5 rounded border-amber-500/60 bg-slate-950 accent-amber-400 cursor-pointer shrink-0"
                />
                <label htmlFor="preview-testing-ack" className="text-xs text-amber-100 leading-relaxed cursor-pointer">
                  I understand this account is for <strong className="text-amber-300">trial testing only</strong> — I will use sample data and <strong className="text-white">will not enter real production stock</strong> until the official launch next year.
                </label>
              </div>

              <div className="flex items-start gap-2 px-1">
                <input
                  type="checkbox"
                  id="terms"
                  checked={agreedToTerms}
                  onChange={(e) => setAgreedToTerms(e.target.checked)}
                  className="w-4 h-4 mt-0.5 rounded border-slate-700 bg-slate-950 checked:bg-emerald-500 focus:ring-emerald-500 cursor-pointer shrink-0"
                />
                <label htmlFor="terms" className="text-xs text-slate-400 leading-relaxed">
                  I agree to the{' '}
                  <button
                    type="button"
                    onClick={() => {
                      setLegalDocTab('terms');
                      setShowTermsModal(true);
                    }}
                    className="text-emerald-400 hover:underline font-bold cursor-pointer"
                  >
                    Terms &amp; Conditions
                  </button>
                  ,{' '}
                  <button
                    type="button"
                    onClick={() => {
                      setLegalDocTab('privacy');
                      setShowTermsModal(true);
                    }}
                    className="text-emerald-400 hover:underline font-bold cursor-pointer"
                  >
                    Privacy Policy
                  </button>
                  , and{' '}
                  <button
                    type="button"
                    onClick={() => {
                      setLegalDocTab('refund');
                      setShowTermsModal(true);
                    }}
                    className="text-emerald-400 hover:underline font-bold cursor-pointer"
                  >
                    Refund Policy
                  </button>
                  .
                </label>
              </div>
            </div>

            {/* Submit CTA */}
            <div className="pt-2 flex items-center justify-end gap-3">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2.5 rounded-xl text-xs font-bold text-slate-400 hover:text-white hover:bg-slate-800 transition"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={isSubmitting}
                className="px-5 py-2.5 bg-gradient-to-r from-emerald-500 to-teal-600 hover:from-emerald-400 hover:to-teal-500 text-slate-950 font-black rounded-xl text-xs flex items-center gap-2 shadow-lg shadow-emerald-500/20 hover:shadow-emerald-500/30 transition-all cursor-pointer disabled:opacity-50"
              >
                {isSubmitting ? (
                  <span>Provisioning Workspace...</span>
                ) : (
                  <>
                    <span>Create Workspace & Start {pricingMetrics.trialDays}-Day Trial</span>
                    <ArrowRight className="w-4 h-4" />
                  </>
                )}
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
    
    <TermsConditionsModal
      isOpen={showTermsModal}
      onClose={() => setShowTermsModal(false)}
      initialDoc={legalDocTab}
    />
    </>
  );
};
