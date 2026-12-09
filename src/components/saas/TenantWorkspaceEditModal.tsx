import React, { useState, useEffect } from 'react';
import { Building2, Mail, Phone, DollarSign, X, Check, Edit3, Briefcase, AlertTriangle } from 'lucide-react';
import { Tenant, IndustryType } from '../../types';
import {
  INDUSTRY_OPTION_GROUPS,
  getIndustryProfile,
  resolveTenantIndustry,
  validateIndustrySelection,
} from '../../config/industryProfiles';
import {
  detectActivePhoneCountry,
  enforceCountryPhoneInput,
  analyzeCountryPhone,
} from '../../utils/phoneCountryUtils';
import { PhoneCountryBadge } from '../common/PhoneCountryBadge';
import { SearchableCountrySelect } from '../common/SearchableCountrySelect';
import { getDefaultCurrencyForCountry } from '../../utils/countryTimezoneUtils';

interface TenantWorkspaceEditModalProps {
  tenant: Tenant | null;
  isOpen: boolean;
  onClose: () => void;
  onSave: (
    tenantId: string,
    updates: Partial<
      Pick<
        Tenant,
        | 'companyName'
        | 'contactEmail'
        | 'contactPhone'
        | 'currencySymbol'
        | 'country'
        | 'slug'
        | 'industryType'
        | 'industryLabel'
      >
    >
  ) => void;
}

export const TenantWorkspaceEditModal: React.FC<TenantWorkspaceEditModalProps> = ({
  tenant,
  isOpen,
  onClose,
  onSave,
}) => {
  const [companyName, setCompanyName] = useState('');
  const [contactEmail, setContactEmail] = useState('');
  const [contactPhone, setContactPhone] = useState('');
  const [currencySymbol, setCurrencySymbol] = useState('$');
  const [country, setCountry] = useState('');
  const [slug, setSlug] = useState('');
  const [industryType, setIndustryType] = useState<IndustryType>('general_trading');
  const [industryLabel, setIndustryLabel] = useState('');
  const [initialIndustryType, setInitialIndustryType] = useState<IndustryType>('general_trading');
  const [initialIndustryLabel, setInitialIndustryLabel] = useState('');
  const [confirmIndustrySwitch, setConfirmIndustrySwitch] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    if (tenant && isOpen) {
      setCompanyName(tenant.companyName || '');
      setContactEmail(tenant.contactEmail || '');
      setContactPhone(tenant.contactPhone || '');
      const nextCountry = tenant.country || '';
      setCountry(nextCountry);
      setCurrencySymbol(tenant.currencySymbol || getDefaultCurrencyForCountry(nextCountry) || '$');
      setSlug(tenant.slug || '');
      const resolved = resolveTenantIndustry(tenant);
      setIndustryType(resolved.industryType);
      setIndustryLabel(resolved.industryLabel);
      setInitialIndustryType(resolved.industryType);
      setInitialIndustryLabel(resolved.industryLabel);
      setConfirmIndustrySwitch(false);
      setErrorMsg('');
    }
  }, [tenant, isOpen]);

  if (!isOpen || !tenant) return null;

  const activeCountryRule = detectActivePhoneCountry({
    phoneValue: contactPhone,
    tenantCountry: country,
    currencySymbol,
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanCompany = companyName.trim();
    const cleanEmail = contactEmail.trim();

    if (!cleanCompany) {
      setErrorMsg('Company Name is required.');
      return;
    }
    if (!cleanEmail || !cleanEmail.includes('@')) {
      setErrorMsg('Please enter a valid admin contact email address.');
      return;
    }
    if (contactPhone.trim()) {
      const check = analyzeCountryPhone(contactPhone, {
        tenantCountry: country,
        currencySymbol,
      });
      if (!check.isValid) {
        setErrorMsg(check.error || 'Please enter a valid phone number for the selected country.');
        return;
      }
    }

    const isIndustryChanging =
      industryType !== initialIndustryType ||
      (industryType === 'custom' &&
        industryLabel.trim().toLowerCase() !== initialIndustryLabel.trim().toLowerCase());

    const industryCheck = validateIndustrySelection(industryType, industryLabel);
    if (!industryCheck.valid || !industryCheck.industryType || !industryCheck.industryLabel) {
      setErrorMsg(industryCheck.error || 'Please select a valid business industry.');
      return;
    }

    if (isIndustryChanging && !confirmIndustrySwitch) {
      setErrorMsg(
        'Please confirm the Safe Industry Switch checkbox before updating this tenant’s industry.'
      );
      return;
    }

    const cleanSlug = (slug.trim() || cleanCompany.toLowerCase().replace(/[^a-z0-9]/g, '-')).replace(/-+/g, '-');

    onSave(tenant.id, {
      companyName: cleanCompany,
      contactEmail: cleanEmail,
      contactPhone: contactPhone.trim(),
      currencySymbol: currencySymbol.trim() || getDefaultCurrencyForCountry(country) || '$',
      country: country.trim(),
      slug: cleanSlug,
      industryType: industryCheck.industryType,
      industryLabel: industryCheck.industryLabel,
    });

    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-xs flex items-center justify-center p-3 sm:p-5 overflow-y-auto">
      <div className="bg-white rounded-2xl shadow-2xl max-w-lg w-full border border-slate-200 overflow-hidden my-auto animate-in fade-in zoom-in-95 duration-150">
        {/* Header */}
        <div className="bg-slate-900 text-white p-5 flex items-center justify-between border-b border-slate-800">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-teal-500/20 border border-teal-500/40 flex items-center justify-center text-teal-400">
              <Edit3 className="w-5 h-5" />
            </div>
            <div>
              <h2 className="font-bold text-base text-white">Edit Workspace Details</h2>
              <p className="text-xs text-slate-400">Update company profile, admin email &amp; credentials</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          {errorMsg && (
            <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl text-xs font-bold text-rose-700">
              {errorMsg}
            </div>
          )}

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">
              Company / Workspace Name *
            </label>
            <div className="relative">
              <Building2 className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                required
                value={companyName}
                onChange={(e) => setCompanyName(e.target.value)}
                placeholder="e.g. Apex Developer"
                className="w-full pl-9 pr-3 py-2 border border-slate-300 rounded-xl text-xs font-semibold bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className={industryType === 'custom' ? '' : 'sm:col-span-2'}>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                Business Industry *
              </label>
              <div className="relative">
                <Briefcase className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <select
                  value={industryType}
                  onChange={(e) => {
                    const next = e.target.value as IndustryType;
                    setIndustryType(next);
                    setConfirmIndustrySwitch(false);
                    setIndustryLabel(
                      next === 'custom'
                        ? industryType === 'custom'
                          ? industryLabel
                          : ''
                        : getIndustryProfile(next).label
                    );
                  }}
                  className="w-full pl-9 pr-3 py-2 border border-slate-300 rounded-xl text-xs font-semibold bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900"
                >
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

            {industryType === 'custom' && (
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Custom Industry Name *
                </label>
                <input
                  type="text"
                  required
                  minLength={2}
                  maxLength={60}
                  value={industryLabel}
                  onChange={(e) => {
                    setIndustryLabel(e.target.value);
                    setConfirmIndustrySwitch(false);
                  }}
                  placeholder="e.g. Medical Supplies"
                  className="w-full px-3 py-2 border border-emerald-400 rounded-xl text-xs font-semibold bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
              </div>
            )}
          </div>

          {(industryType !== initialIndustryType ||
            (industryType === 'custom' &&
              industryLabel.trim().toLowerCase() !== initialIndustryLabel.trim().toLowerCase())) && (
            <div className="p-3 rounded-xl bg-amber-50 border border-amber-300 space-y-2">
              <div className="flex items-start gap-2 text-amber-900 text-[11px] leading-relaxed">
                <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                <div>
                  <div className="font-extrabold">
                    Safe Non-Destructive Industry Switch ({initialIndustryLabel} →{' '}
                    {industryType === 'custom'
                      ? industryLabel.trim() || 'Custom Industry'
                      : getIndustryProfile(industryType).label}
                    )
                  </div>
                  <p className="text-amber-800 mt-0.5">
                    All existing items, projects, sections, clients, and FOC history in this tenant workspace will remain 100% preserved and accessible.
                  </p>
                </div>
              </div>
              <label className="flex items-start gap-2 cursor-pointer text-[11px] font-bold text-amber-950">
                <input
                  type="checkbox"
                  checked={confirmIndustrySwitch}
                  onChange={(e) => setConfirmIndustrySwitch(e.target.checked)}
                  className="mt-0.5 rounded border-amber-400 text-emerald-600 focus:ring-emerald-500"
                />
                <span>Confirm industry switch for this workspace.</span>
              </label>
            </div>
          )}

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">
              Admin Contact Email *
            </label>
            <div className="relative">
              <Mail className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="email"
                required
                value={contactEmail}
                onChange={(e) => setContactEmail(e.target.value)}
                placeholder="e.g. support@apexstox.com"
                className="w-full pl-9 pr-3 py-2 border border-slate-300 rounded-xl text-xs font-semibold bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900"
              />
            </div>
            <p className="text-[10px] text-slate-500 mt-1">
              Used in Client Workspaces Directory, invoices, and billing verification queues.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <div className="flex items-center justify-between gap-1 mb-1">
                <label className="block text-xs font-bold text-slate-700">
                  Contact Phone Number
                </label>
                <PhoneCountryBadge
                  value={contactPhone}
                  countryOverride={country}
                  currencyOverride={currencySymbol}
                />
              </div>
              <div className="relative">
                <Phone className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="tel"
                  value={contactPhone}
                  onChange={(e) =>
                    setContactPhone(
                      enforceCountryPhoneInput(e.target.value, {
                        tenantCountry: country,
                        currencySymbol,
                      })
                    )
                  }
                  placeholder={activeCountryRule.localPlaceholder}
                  className="w-full pl-9 pr-3 py-2 border border-slate-300 rounded-xl text-xs font-medium bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                Currency Symbol
              </label>
              <div className="relative">
                <DollarSign className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={currencySymbol}
                  onChange={(e) => setCurrencySymbol(e.target.value)}
                  placeholder="e.g. $, €, £, Rs."
                  className="w-full pl-9 pr-3 py-2 border border-slate-300 rounded-xl text-xs font-bold bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900"
                />
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                Country (Search &amp; Select)
              </label>
              <SearchableCountrySelect
                variant="light"
                value={country}
                onChange={(selectedCountryObj) => {
                  const nextCurrency = selectedCountryObj.defaultCurrency || currencySymbol;
                  setCountry(selectedCountryObj.name);
                  setCurrencySymbol(nextCurrency);
                  setContactPhone((prev) =>
                    enforceCountryPhoneInput(prev, {
                      tenantCountry: selectedCountryObj.name,
                      currencySymbol: nextCurrency,
                    })
                  );
                }}
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                Workspace URL Slug
              </label>
              <input
                type="text"
                value={slug}
                onChange={(e) => setSlug(e.target.value)}
                placeholder="e.g. apex-developer"
                className="w-full px-3 py-2 border border-slate-300 rounded-xl text-xs font-mono font-medium bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900"
              />
            </div>
          </div>

          {/* Action Footer */}
          <div className="pt-4 border-t border-slate-200 flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 border border-slate-300 rounded-xl text-xs font-bold text-slate-600 hover:bg-slate-50 transition cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-5 py-2 bg-slate-900 hover:bg-slate-800 text-white rounded-xl text-xs font-bold transition flex items-center gap-1.5 shadow-md cursor-pointer"
            >
              <Check className="w-4 h-4 text-emerald-400" />
              <span>Save Workspace Details</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
