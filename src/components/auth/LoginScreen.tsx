import React, { useState, useEffect } from 'react';
import {
  Lock,
  User as UserIcon,
  Eye,
  EyeOff,
  Building2,
  Boxes,
  Factory,
  ShieldCheck,
  Award,
  Crown,
  Cpu,
  Layers,
  ArrowRight,
  Shield,
  AlertCircle,
  LogIn,
  ChevronLeft,
  Mail,
  KeyRound,
  CheckCircle2,
  X,
  RefreshCw,
} from 'lucide-react';
import { useStock } from '../../context/StockContext';
import { verifyFirebaseResetCode } from '../../firebase';
import { getMasterAuthStatus, claimMasterAdminPasscode } from '../../utils/securityUtils';
import { TenantSignupModal } from '../landing/TenantSignupModal';
import { TermsConditionsModal } from '../landing/TermsConditionsModal';
import { LegalDocId } from '../landing/legalPoliciesData';
import { isGenericSuperAdminName, stripSuperAdminSuffix } from '../../types';
import { SplitActionButton } from '../common/SplitActionButton';

const PRESET_ICONS = [
  { id: 'building', icon: Building2 },
  { id: 'boxes', icon: Boxes },
  { id: 'factory', icon: Factory },
  { id: 'shield', icon: ShieldCheck },
  { id: 'sparkles', icon: Award },
  { id: 'cpu', icon: Cpu },
  { id: 'layers', icon: Layers },
];

interface LoginScreenProps {
  onBackToLanding?: () => void;
}

export const LoginScreen: React.FC<LoginScreenProps> = ({ onBackToLanding }) => {
  const {
    config,
    tenants,
    login,
    requestTenantPasswordReset,
    completeTenantPasswordReset,
  } = useStock();

  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [workspaceCode, setWorkspaceCode] = useState(() => {
    if (typeof window !== 'undefined') {
      const p = new URLSearchParams(window.location.search);
      const urlWs = p.get('workspace')?.trim();
      if (urlWs) return urlWs;
    }
    return '';
  });
  const [showPassword, setShowPassword] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [resetNoticeMsg, setResetNoticeMsg] = useState<string | null>(null);
  const [collisionCompanies, setCollisionCompanies] = useState<{ id: string; name: string; slug: string }[]>([]);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [superAdminIdentityStep, setSuperAdminIdentityStep] = useState<{
    mode: 'verify-first-name' | 'register-initial-name';
    accountLabel: string;
    workspaceName: string;
  } | null>(null);
  const [actingAdminName, setActingAdminName] = useState('');
  const [showSignupModal, setShowSignupModal] = useState(false);
  const [legalModalDoc, setLegalModalDoc] = useState<LegalDocId | null>(null);

  // Forgot Password modal state
  const [forgotOpen, setForgotOpen] = useState(false);
  const [forgotStep, setForgotStep] = useState<'request' | 'sent' | 'confirm-reset'>('request');
  const [resetEmailInput, setResetEmailInput] = useState('');
  const [resetWorkspaceCode, setResetWorkspaceCode] = useState('');
  const [resetSending, setResetSending] = useState(false);
  const [resetError, setResetError] = useState<string | null>(null);
  const [resetSuccessMsg, setResetSuccessMsg] = useState<string | null>(null);
  const [resetResolvedCompany, setResetResolvedCompany] = useState<{ name?: string; slug?: string } | null>(null);
  const [resetCollisions, setResetCollisions] = useState<{ id: string; name: string; slug: string }[]>([]);
  const [resetOobCode, setResetOobCode] = useState('');
  const [resetVerifiedEmail, setResetVerifiedEmail] = useState('');
  const [resetVerifyingCode, setResetVerifyingCode] = useState(false);
  const [newPassInput, setNewPassInput] = useState('');
  const [confirmNewPassInput, setConfirmNewPassInput] = useState('');
  const [showNewPass, setShowNewPass] = useState(false);

  // First-run Master Admin claim state (used only when MASTER_ADMIN_PASSCODE env secret is unset)
  const [masterNeedsClaim, setMasterNeedsClaim] = useState(false);
  const [claimPassInput, setClaimPassInput] = useState('');
  const [claimConfirmInput, setClaimConfirmInput] = useState('');
  const [claimingMaster, setClaimingMaster] = useState(false);

  useEffect(() => {
    getMasterAuthStatus().then((st) => {
      if (!st.configured && st.source === 'unset' && !st.claimDisabled) {
        setMasterNeedsClaim(true);
      }
    });
  }, []);

  // Handle Firebase password reset return parameters (?mode=resetPassword&oobCode=... or ?resetEmail=...)
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const params = new URLSearchParams(window.location.search);
    const mode = params.get('mode')?.trim();
    const oobCode = params.get('oobCode')?.trim();
    const resetEmail = params.get('resetEmail')?.trim();
    const urlWs = params.get('workspace')?.trim();

    if (mode === 'resetPassword' && oobCode) {
      setForgotOpen(true);
      setForgotStep('confirm-reset');
      setResetOobCode(oobCode);
      setResetWorkspaceCode(urlWs || '');
      setResetVerifyingCode(true);
      setResetError(null);

      // Clean one-time Firebase action params from URL while keeping workspace if present
      const cleanParams = new URLSearchParams();
      if (urlWs) cleanParams.set('workspace', urlWs);
      const nextUrl = cleanParams.toString()
        ? `${window.location.pathname}?${cleanParams.toString()}`
        : window.location.pathname;
      window.history.replaceState({}, document.title, nextUrl);

      verifyFirebaseResetCode(oobCode).then((res) => {
        setResetVerifyingCode(false);
        if (res.valid && res.email) {
          setResetVerifiedEmail(res.email);
          setResetEmailInput(res.email);
        } else {
          setResetError(
            res.message || 'This password reset link is invalid or has expired. Please request a new reset email.'
          );
        }
      });
    } else if (resetEmail) {
      setUsername(resetEmail);
      if (urlWs) setWorkspaceCode(urlWs);
      setResetNoticeMsg(
        `Password reset link completed for ${resetEmail}. Enter your new password below to sign in to your workspace.`
      );

      const cleanParams = new URLSearchParams();
      if (urlWs) cleanParams.set('workspace', urlWs);
      const nextUrl = cleanParams.toString()
        ? `${window.location.pathname}?${cleanParams.toString()}`
        : window.location.pathname;
      window.history.replaceState({}, document.title, nextUrl);
    }
  }, []);

  const openForgotPasswordModal = () => {
    setResetError(null);
    setResetSuccessMsg(null);
    setResetCollisions([]);
    setResetResolvedCompany(null);
    setResetVerifiedEmail('');
    setResetOobCode('');
    setNewPassInput('');
    setConfirmNewPassInput('');
    setForgotStep('request');
    setResetEmailInput(username.includes('@') ? username.trim() : '');
    setResetWorkspaceCode(workspaceCode.trim());
    setForgotOpen(true);
  };

  const handleSendResetEmail = async (overrideSlug?: string) => {
    setResetError(null);
    setResetSuccessMsg(null);
    const targetEmail = resetEmailInput.trim();
    if (!targetEmail) {
      setResetError('Please enter your registered Work Email address.');
      return;
    }

    const effectiveSlug = (overrideSlug ?? resetWorkspaceCode).trim() || undefined;
    setResetSending(true);
    const res = await requestTenantPasswordReset(targetEmail, effectiveSlug);
    setResetSending(false);

    if (!res.success) {
      setResetError(res.message);
      if (res.collisionCompanies && res.collisionCompanies.length > 0) {
        setResetCollisions(res.collisionCompanies);
      } else {
        setResetCollisions([]);
      }
      return;
    }

    setResetCollisions([]);
    setResetResolvedCompany({
      name: res.resolvedCompanyName,
      slug: res.resolvedWorkspaceSlug,
    });
    if (res.resolvedWorkspaceSlug) {
      setResetWorkspaceCode(res.resolvedWorkspaceSlug);
    }
    setResetSuccessMsg(res.message);
    setForgotStep('sent');
  };

  const handleCompleteInAppReset = async (e: React.FormEvent) => {
    e.preventDefault();
    setResetError(null);
    if (newPassInput.trim().length < 6) {
      setResetError('New password must be at least 6 characters long.');
      return;
    }
    if (newPassInput !== confirmNewPassInput) {
      setResetError('Passwords do not match. Please enter the same password twice.');
      return;
    }

    setResetSending(true);
    const res = await completeTenantPasswordReset(
      resetOobCode,
      newPassInput,
      resetWorkspaceCode.trim() || undefined
    );
    setResetSending(false);

    if (!res.success) {
      setResetError(res.message);
      return;
    }

    if (res.email) setUsername(res.email);
    if (res.workspaceSlug) setWorkspaceCode(res.workspaceSlug);
    setPassword('');
    setErrorMessage(null);
    setResetNoticeMsg(res.message);
    setForgotOpen(false);
  };

  // Render the Company Logo (matches Header)
  const renderLogo = () => {
    if (config.logoType === 'image' && config.logoImage) {
      return (
        <img
          src={config.logoImage}
          alt={config.companyName}
          className="w-full h-full object-contain rounded-xl p-1"
        />
      );
    }
    if (config.logoType === 'monogram' && config.logoMonogram) {
      return (
        <div className="w-full h-full rounded-xl bg-emerald-600 flex items-center justify-center font-black text-white text-lg tracking-widest shadow-inner">
          {config.logoMonogram}
        </div>
      );
    }
    const iconObj = PRESET_ICONS.find((p) => p.id === config.logoIcon) || PRESET_ICONS[0];
    const IconComp = iconObj.icon;
    return <IconComp className="w-8 h-8 text-emerald-600" />;
  };

  const handleClaimMasterPasscode = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    if (claimPassInput.trim().length < 8) {
      setErrorMessage('Master Admin passcode must be at least 8 characters long.');
      return;
    }
    if (claimPassInput !== claimConfirmInput) {
      setErrorMessage('Master Admin passcodes do not match.');
      return;
    }
    setClaimingMaster(true);
    const claimRes = await claimMasterAdminPasscode(claimPassInput.trim());
    if (!claimRes.success) {
      setClaimingMaster(false);
      setErrorMessage(claimRes.message);
      return;
    }
    setMasterNeedsClaim(false);
    setUsername('admin');
    setPassword(claimPassInput.trim());
    const loginRes = await login('admin', claimPassInput.trim());
    setClaimingMaster(false);
    if (!loginRes.success) {
      if (loginRes.requiresSuperAdminIdentity) {
        setActingAdminName('');
        setSuperAdminIdentityStep({
          mode: loginRes.superAdminVerificationMode || 'verify-first-name',
          accountLabel: loginRes.matchedAdminAccountLabel || 'admin',
          workspaceName: loginRes.matchedWorkspaceName || 'Apex Developer',
        });
      } else {
        setErrorMessage(loginRes.message);
      }
    }
  };

  const handleFormLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);

    const inputUser = username.trim();
    const inputPass = password;

    if (!inputUser || !inputPass) {
      setErrorMessage('Please enter both username and password.');
      return;
    }

    setIsSubmitting(true);
    const res = await login(inputUser, inputPass, workspaceCode.trim() || undefined);
    if (!res.success) {
      if (res.requiresSuperAdminIdentity) {
        setCollisionCompanies([]);
        setErrorMessage(null);
        setActingAdminName('');
        setSuperAdminIdentityStep({
          mode: res.superAdminVerificationMode || 'verify-first-name',
          accountLabel: res.matchedAdminAccountLabel || inputUser,
          workspaceName: res.matchedWorkspaceName || 'Workspace',
        });
        setIsSubmitting(false);
        return;
      }
      setErrorMessage(res.message);
      if (res.collisionCompanies && res.collisionCompanies.length > 0) {
        setCollisionCompanies(res.collisionCompanies);
      } else {
        setCollisionCompanies([]);
      }
      setIsSubmitting(false);
    } else {
      setCollisionCompanies([]);
    }
  };

  const handleConfirmSuperAdminIdentity = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    const cleanName = stripSuperAdminSuffix(actingAdminName);
    if (!cleanName || isGenericSuperAdminName(cleanName)) {
      setErrorMessage(
        superAdminIdentityStep?.mode === 'verify-first-name'
          ? 'Please enter your registered First Name. Generic labels like "System Super Admin" cannot be used.'
          : 'Please enter the acting person’s actual Full Name (e.g. Sasith Dissanayake). Generic labels like "System Super Admin" cannot be used.'
      );
      return;
    }
    setIsSubmitting(true);
    const res = await login(
      username.trim(),
      password,
      workspaceCode.trim() || undefined,
      cleanName
    );
    if (!res.success) {
      setErrorMessage(res.message);
      setIsSubmitting(false);
    }
  };

  return (
    <>
      <div className="min-h-screen liquid-glass-canvas flex flex-col justify-between text-slate-900 p-4 sm:p-6 lg:p-8 relative overflow-hidden">
        {/* Lightweight Zero-Lag Ambient Gradient Mesh */}
        <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_top_left,rgba(14,165,233,0.14),transparent_48%),radial-gradient(ellipse_at_top_right,rgba(16,185,129,0.14),transparent_46%),radial-gradient(ellipse_at_bottom_center,rgba(99,102,241,0.10),transparent_50%)]" />

        {/* Top Liquid Glass Navigation Bar */}
        <div className="relative z-10 max-w-6xl w-full mx-auto flex flex-wrap items-center justify-between gap-3 py-2.5 px-4 rounded-2xl bg-white/82 backdrop-blur-md border border-white/95 shadow-[0_10px_28px_-10px_rgba(15,23,42,0.09),inset_0_1.5px_0_rgba(255,255,255,1)] text-xs">
          <div className="flex items-center gap-2.5">
            {onBackToLanding && (
              <button
                type="button"
                onClick={onBackToLanding}
                className="flex items-center gap-1.5 text-sky-900 hover:text-sky-950 font-bold py-1.5 px-3.5 rounded-xl bg-sky-50/95 hover:bg-sky-100 border border-sky-200/90 shadow-2xs transition-all duration-150 hover:-translate-y-0.5 cursor-pointer"
              >
                <ChevronLeft className="w-3.5 h-3.5 text-sky-600" />
                <span>Back to Home & Plans</span>
              </button>
            )}
            <div className="hidden sm:flex items-center gap-1.5 text-emerald-800 font-bold px-2.5 py-1.5 rounded-xl bg-emerald-50/90 border border-emerald-200/80 shadow-2xs">
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
              <span>Cloud Sync Protected</span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 min-w-0 max-w-full">
            <div className="hidden md:flex items-center gap-1.5 bg-indigo-50/85 border border-indigo-200/80 rounded-xl px-3 py-1.5 shadow-2xs max-w-full min-w-0">
              <span className="text-amber-500 font-bold shrink-0">◆</span>
              <span className="font-bold text-slate-800 text-[11px] tracking-tight leading-tight break-words">
                Apex Developer | System Developed By Sasith Dissanayake
              </span>
            </div>
          </div>
        </div>

        {/* Center Main Liquid Glass Login Card */}
        <div className="relative z-10 max-w-md w-full mx-auto my-8">
          <div className="bg-white/85 backdrop-blur-md border border-white/95 rounded-[30px] shadow-[0_24px_56px_-16px_rgba(15,23,42,0.14),0_8px_22px_-6px_rgba(16,185,129,0.08),inset_0_2px_0_0_rgba(255,255,255,1)] overflow-hidden">
            {/* Color-Coded Mode Accent Strip */}
            <div
              className={`h-1.5 w-full bg-gradient-to-r ${
                superAdminIdentityStep
                  ? 'from-amber-500 via-orange-500 to-indigo-500'
                  : collisionCompanies.length > 0
                  ? 'from-sky-500 via-indigo-500 to-purple-500'
                  : 'from-emerald-500 via-teal-500 to-sky-500'
              }`}
            />

            {/* Hero Header Inside Login Card */}
            <div className="glass-waterfall-band px-7 pt-7 pb-6 text-center border-b border-slate-200/70 bg-gradient-to-b from-white/85 via-slate-50/45 to-transparent">
              {/* Liquid Glass Logo Capsule */}
              <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-white via-emerald-50/70 to-sky-50/70 border border-white shadow-[0_12px_28px_-6px_rgba(16,185,129,0.22),inset_0_1.5px_0_rgba(255,255,255,1)] mx-auto flex items-center justify-center mb-4">
                {renderLogo()}
              </div>

              <div
                className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-bold mb-2 border shadow-2xs ${
                  superAdminIdentityStep
                    ? 'bg-amber-50/95 border-amber-300/80 text-amber-900'
                    : collisionCompanies.length > 0
                    ? 'bg-sky-50/95 border-sky-300/80 text-sky-900'
                    : 'bg-emerald-50/95 border-emerald-300/80 text-emerald-800'
                }`}
              >
                <ShieldCheck
                  className={`w-3.5 h-3.5 ${
                    superAdminIdentityStep
                      ? 'text-amber-600'
                      : collisionCompanies.length > 0
                      ? 'text-sky-600'
                      : 'text-emerald-600'
                  }`}
                />
                <span>
                  {superAdminIdentityStep
                    ? 'Super Admin Identity Verification'
                    : collisionCompanies.length > 0
                    ? 'Select Company Workspace'
                    : 'Client Workspace Portal'}
                </span>
              </div>

              <h1 className="text-2xl sm:text-[26px] font-extrabold tracking-tight bg-gradient-to-r from-slate-900 via-slate-800 to-emerald-800 bg-clip-text text-transparent leading-tight">
                {config.systemName || 'ApexStox Stock & Site Management System'}
              </h1>
              <p className="text-xs text-slate-600 font-medium mt-1.5">
                Secure Central Warehouse & Multi-Site Logistics Access
              </p>
            </div>

            <div className="p-7">
              <div className="mb-5 p-3.5 rounded-2xl bg-amber-50/95 border border-amber-300/90 text-amber-950 text-xs flex items-start gap-2.5 shadow-2xs">
                <AlertCircle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                <div className="leading-relaxed">
                  <span className="font-extrabold text-amber-950">Pre-Launch Preview (Trial Testing Only): </span>
                  <span className="font-medium text-amber-900">
                    Use sample data for testing and please <strong>do not enter real production stock yet</strong>. Official launch starts <strong>next year</strong>.
                  </span>
                </div>
              </div>

              {resetNoticeMsg && (
                <div className="mb-5 p-3.5 rounded-2xl bg-emerald-50/95 border border-emerald-200 border-l-4 border-l-emerald-500 text-emerald-900 text-xs font-semibold flex items-start gap-2.5 shadow-2xs">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                  <span>{resetNoticeMsg}</span>
                </div>
              )}

              {errorMessage && (
                <div className="mb-5 p-3.5 rounded-2xl bg-rose-50/95 border border-rose-200 border-l-4 border-l-rose-500 text-rose-900 text-xs font-semibold flex items-center gap-2.5 shadow-2xs">
                  <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
                  <span>{errorMessage}</span>
                </div>
              )}

              {/* Interactive Workspace Chooser on Collision */}
              {collisionCompanies.length > 0 && (
                <div className="glass-waterfall-band mb-5 p-4 bg-gradient-to-br from-sky-50/95 via-white/95 to-indigo-50/90 border border-sky-200/90 border-l-4 border-l-sky-500 rounded-2xl space-y-2.5 shadow-sm">
                  <div className="flex items-center gap-2 text-xs font-extrabold text-sky-950">
                    <Building2 className="w-4 h-4 text-sky-600" />
                    <span>Choose Your Company Workspace:</span>
                  </div>
                  <div className="space-y-2">
                    {collisionCompanies.map((comp) => (
                      <button
                        key={comp.id}
                        type="button"
                        onClick={async () => {
                          setWorkspaceCode(comp.slug);
                          setCollisionCompanies([]);
                          setErrorMessage(null);
                          setIsSubmitting(true);
                          const res = await login(username.trim(), password, comp.slug);
                          if (!res.success) {
                            if (res.requiresSuperAdminIdentity) {
                              setActingAdminName('');
                              setSuperAdminIdentityStep({
                                mode: res.superAdminVerificationMode || 'verify-first-name',
                                accountLabel: res.matchedAdminAccountLabel || username.trim(),
                                workspaceName: res.matchedWorkspaceName || comp.name,
                              });
                            } else {
                              setErrorMessage(res.message);
                            }
                            setIsSubmitting(false);
                          }
                        }}
                        className="w-full p-2.5 rounded-xl bg-white/95 hover:bg-sky-50 border border-sky-200/80 hover:border-sky-400 flex items-center justify-between text-left transition-all cursor-pointer group shadow-2xs"
                      >
                        <div className="flex items-center gap-2.5">
                          <div className="w-7 h-7 rounded-lg bg-gradient-to-br from-sky-600 to-indigo-600 text-white flex items-center justify-center text-xs font-bold shadow-2xs">
                            {comp.name.charAt(0)}
                          </div>
                          <span className="text-xs font-bold text-slate-900 group-hover:text-sky-900 transition">
                            {comp.name}
                          </span>
                        </div>
                        <span className="text-[10px] font-mono text-sky-900 bg-sky-100/90 px-2 py-0.5 rounded-md border border-sky-200 font-semibold">
                          {comp.slug}
                        </span>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* Active Company Workspace Badge */}
              {Boolean(workspaceCode) && (
                <div className="glass-waterfall-band mb-5 p-3.5 rounded-2xl bg-gradient-to-r from-emerald-50/95 via-teal-50/90 to-sky-50/85 border border-emerald-200/90 border-l-4 border-l-emerald-500 flex items-center justify-between shadow-2xs">
                  <div className="flex items-center gap-2.5">
                    <div className="w-9 h-9 rounded-xl bg-emerald-600 border border-emerald-500 flex items-center justify-center text-white shadow-xs">
                      <Building2 className="w-4 h-4" />
                    </div>
                    <div>
                      <div className="text-[10px] text-emerald-800 font-bold uppercase tracking-wider">
                        Logging in to Workspace
                      </div>
                      <div className="text-xs font-extrabold text-slate-900">
                        {tenants
                          .filter(
                            (t) =>
                              t.slug.toLowerCase() === workspaceCode.toLowerCase() ||
                              t.id === workspaceCode
                          )
                          .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())[0]?.companyName ||
                          workspaceCode}
                      </div>
                    </div>
                  </div>
                  <span className="text-[10px] font-mono font-bold bg-white/95 text-emerald-800 px-2.5 py-1 rounded-full border border-emerald-200 shadow-2xs">
                    {workspaceCode}
                  </span>
                </div>
              )}

              {superAdminIdentityStep ? (
                <form onSubmit={handleConfirmSuperAdminIdentity} className="space-y-4 animate-in fade-in duration-150">
                  <div className="glass-waterfall-band p-4 rounded-2xl bg-gradient-to-br from-amber-50/95 via-white/95 to-orange-50/90 border border-amber-300/90 border-l-4 border-l-amber-500 space-y-1.5 shadow-2xs">
                    <div className="flex items-center gap-2 text-xs font-extrabold text-amber-950">
                      <ShieldCheck className="w-4 h-4 text-amber-600 shrink-0" />
                      <span>
                        {superAdminIdentityStep.mode === 'verify-first-name'
                          ? 'Verify Registered Super Admin First Name'
                          : 'Register Personal Super Admin Name'}
                      </span>
                    </div>
                    <p className="text-[11px] text-amber-900 leading-relaxed">
                      {superAdminIdentityStep.mode === 'verify-first-name' ? (
                        <>
                          Credentials verified for <strong>{superAdminIdentityStep.accountLabel}</strong> ({superAdminIdentityStep.workspaceName}). Enter the registered Super Admin’s <strong>First Name</strong> to match your account and attribute logs individually.
                        </>
                      ) : (
                        <>
                          Signed in as <strong>{superAdminIdentityStep.accountLabel}</strong> ({superAdminIdentityStep.workspaceName}). Register your personal Full Name once so all future logins verify your First Name and logs identify you individually.
                        </>
                      )}
                    </p>
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1.5">
                      {superAdminIdentityStep.mode === 'verify-first-name'
                        ? 'Registered Admin First Name *'
                        : 'Acting Administrator Full Name *'}
                    </label>
                    <div className="relative">
                      <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
                        <UserIcon className="w-4 h-4 text-amber-600" />
                      </div>
                      <input
                        type="text"
                        required
                        autoFocus
                        autoComplete="off"
                        value={actingAdminName}
                        onChange={(e) => setActingAdminName(e.target.value)}
                        placeholder={
                          superAdminIdentityStep.mode === 'verify-first-name'
                            ? 'Enter your registered First Name'
                            : 'e.g. Sasith Dissanayake / Kamal Perera'
                        }
                        className="w-full pl-10 pr-3.5 py-2.5 bg-white border border-amber-300 rounded-2xl text-sm font-semibold text-slate-900 placeholder-slate-400 shadow-2xs focus:outline-none focus:border-amber-600 focus:ring-4 focus:ring-amber-500/15 transition-all"
                      />
                    </div>
                    {superAdminIdentityStep.mode === 'verify-first-name' && (
                      <p className="text-[11px] text-slate-500 mt-1.5 leading-relaxed">
                        Unregistered or mismatching names are rejected. Actions are logged under the registered admin’s full name <code className="font-mono">(as Super Admin)</code>.
                      </p>
                    )}
                  </div>

                  {superAdminIdentityStep.mode === 'register-initial-name' && (
                    <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 text-[11px] text-slate-600 space-y-1">
                      <div className="font-semibold text-slate-500 uppercase tracking-wider text-[10px]">
                        Audit Log &amp; Header Attribution Preview
                      </div>
                      <div className="font-extrabold text-slate-900 text-xs">
                        {stripSuperAdminSuffix(actingAdminName) && !isGenericSuperAdminName(actingAdminName)
                          ? `${stripSuperAdminSuffix(actingAdminName)} (as Super Admin)`
                          : 'Your Name (as Super Admin)'}
                      </div>
                    </div>
                  )}

                  <div className="flex items-center gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => {
                        setSuperAdminIdentityStep(null);
                        setActingAdminName('');
                        setErrorMessage(null);
                      }}
                      className="px-4 py-3 rounded-2xl border border-slate-200 text-xs font-bold text-slate-600 hover:bg-slate-50 transition cursor-pointer"
                    >
                      Back
                    </button>
                    <SplitActionButton
                      type="submit"
                      tone="indigo"
                      size="lg"
                      icon={ShieldCheck}
                      disabled={isSubmitting}
                      className="flex-1"
                    >
                      {isSubmitting
                        ? 'Verifying...'
                        : superAdminIdentityStep.mode === 'verify-first-name'
                        ? 'Verify First Name & Enter'
                        : 'Register Name & Enter'}
                    </SplitActionButton>
                  </div>
                </form>
              ) : (
                /* Secure Sign In Form */
                <form onSubmit={handleFormLogin} className="space-y-4">
                  {/* Username / Email Input */}
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1.5">
                      Username or Work Email
                    </label>
                    <div className="relative">
                      <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none">
                        <UserIcon className="w-4 h-4 text-sky-600" />
                      </div>
                      <input
                        type="text"
                        required
                        value={username}
                        onChange={(e) => setUsername(e.target.value)}
                        placeholder="e.g. admin or yourname@company.com"
                        className="w-full pl-10 pr-3.5 py-2.5 bg-white/95 border border-slate-200/90 rounded-2xl text-sm text-slate-900 placeholder-slate-400 shadow-[0_2px_8px_-2px_rgba(15,23,42,0.04),inset_0_1px_0_rgba(255,255,255,1)] focus:outline-none focus:bg-white focus:border-sky-500 focus:ring-4 focus:ring-sky-500/15 transition-all"
                      />
                    </div>
                  </div>

                  {/* Password Input */}
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1.5">
                      Password
                    </label>
                    <div className="relative">
                      <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none">
                        <Lock className="w-4 h-4 text-emerald-600" />
                      </div>
                      <input
                        type={showPassword ? 'text' : 'password'}
                        required
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder="Enter your password"
                        className="w-full pl-10 pr-10 py-2.5 bg-white/95 border border-slate-200/90 rounded-2xl text-sm text-slate-900 placeholder-slate-400 shadow-[0_2px_8px_-2px_rgba(15,23,42,0.04),inset_0_1px_0_rgba(255,255,255,1)] focus:outline-none focus:bg-white focus:border-emerald-500 focus:ring-4 focus:ring-emerald-500/15 transition-all"
                      />
                      <button
                        type="button"
                        tabIndex={-1}
                        aria-label={showPassword ? 'Hide password' : 'Show password'}
                        onClick={() => setShowPassword(!showPassword)}
                        className="absolute inset-y-0 right-0 pr-3.5 flex items-center text-slate-400 hover:text-slate-700 cursor-pointer"
                      >
                        {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                    <div className="mt-1.5 flex justify-end">
                      <button
                        type="button"
                        onClick={openForgotPasswordModal}
                        className="text-[11px] font-bold text-sky-700 hover:text-sky-900 hover:underline transition cursor-pointer"
                      >
                        Forgot Password?
                      </button>
                    </div>
                  </div>

                  {/* Company Workspace Code (Optional) */}
                  <div>
                    <div className="flex items-center justify-between mb-1.5">
                      <label className="block text-xs font-bold text-slate-700">
                        Company Workspace Code <span className="text-slate-400 font-medium">(Optional)</span>
                      </label>
                      {workspaceCode && (
                        <button
                          type="button"
                          onClick={() => setWorkspaceCode('')}
                          className="text-[11px] font-semibold text-indigo-700 hover:text-indigo-900 underline cursor-pointer"
                        >
                          Clear Code
                        </button>
                      )}
                    </div>
                    <div className="relative">
                      <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none">
                        <Building2 className="w-4 h-4 text-indigo-500" />
                      </div>
                      <input
                        type="text"
                        value={workspaceCode}
                        onChange={(e) => setWorkspaceCode(e.target.value)}
                        placeholder="e.g. apex-telecom (or leave blank)"
                        className="w-full pl-10 pr-3.5 py-2.5 bg-white/95 border border-slate-200/90 rounded-2xl text-xs text-slate-900 placeholder-slate-400 font-mono shadow-[0_2px_8px_-2px_rgba(15,23,42,0.04),inset_0_1px_0_rgba(255,255,255,1)] focus:outline-none focus:bg-white focus:border-indigo-500 focus:ring-4 focus:ring-indigo-500/15 transition-all"
                      />
                    </div>
                    <p className="text-[11px] text-slate-500 mt-1.5 leading-relaxed">
                      If your username exists in multiple companies, specify your Workspace Code or use your direct company link.
                    </p>
                  </div>

                  {/* Submit Button */}
                  <SplitActionButton
                    type="submit"
                    tone="emerald"
                    size="lg"
                    icon={Lock}
                    disabled={isSubmitting}
                    className="w-full mt-2"
                  >
                    {isSubmitting ? 'Signing In...' : 'Log In to Workspace'}
                  </SplitActionButton>
                </form>
              )}

              {masterNeedsClaim && (
                <form
                  onSubmit={handleClaimMasterPasscode}
                  className="mt-5 p-4 rounded-2xl bg-amber-50/90 border border-amber-300 space-y-3 shadow-2xs"
                >
                  <div className="flex items-start gap-2 text-xs font-extrabold text-amber-950">
                    <KeyRound className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                    <div>
                      <div>First-Run Owner Setup: Claim Master Admin Passcode</div>
                      <p className="text-[11px] font-medium text-amber-800 mt-0.5">
                        Set the initial Master Admin password on the server (minimum 8 characters), or configure <code className="font-mono font-bold">MASTER_ADMIN_PASSCODE</code> in environment secrets.
                      </p>
                    </div>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <input
                      type="password"
                      required
                      minLength={8}
                      value={claimPassInput}
                      onChange={(e) => setClaimPassInput(e.target.value)}
                      placeholder="New Master Passcode (8+ chars)"
                      className="px-3 py-2 bg-white border border-amber-300 rounded-xl text-xs text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-amber-600"
                    />
                    <input
                      type="password"
                      required
                      minLength={8}
                      value={claimConfirmInput}
                      onChange={(e) => setClaimConfirmInput(e.target.value)}
                      placeholder="Confirm Passcode"
                      className="px-3 py-2 bg-white border border-amber-300 rounded-xl text-xs text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-amber-600"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={claimingMaster}
                    className="w-full py-2 px-3 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-extrabold transition cursor-pointer disabled:opacity-50"
                  >
                    {claimingMaster ? 'Securing Master Account...' : 'Claim & Sign In as Master Admin'}
                  </button>
                </form>
              )}
            </div>

            {/* New Company Workspace Link */}
            <div className="px-7 py-4 bg-gradient-to-r from-amber-50/85 via-white/90 to-emerald-50/85 border-t border-amber-200/60 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs">
              <span className="text-slate-700 font-semibold">Need a private company workspace?</span>
              <button
                type="button"
                onClick={() => setShowSignupModal(true)}
                className="text-emerald-700 hover:text-emerald-950 font-extrabold flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/90 border border-emerald-200/80 shadow-2xs transition cursor-pointer"
              >
                <Crown className="w-3.5 h-3.5 text-amber-500" />
                <span>Start 7-Day Free Trial</span>
              </button>
            </div>

            {/* Footer Security Note */}
            <div className="px-7 py-3 bg-gradient-to-r from-slate-50/90 via-sky-50/55 to-slate-50/90 border-t border-slate-200/60 flex items-center justify-center gap-2 text-[11px] font-semibold text-slate-600">
              <Shield className="w-3.5 h-3.5 text-sky-600 shrink-0" />
              <span>Multi-User Session Protected with Real-Time Cloud Sync</span>
            </div>
          </div>
        </div>

        {/* Bottom Footer Details */}
        <div className="relative z-10 max-w-6xl w-full mx-auto text-center py-2 text-xs font-medium text-slate-500 space-y-1.5">
          <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-1 text-[11px] font-semibold text-slate-600">
            <button
              type="button"
              onClick={() => setLegalModalDoc('privacy')}
              className="hover:text-emerald-700 hover:underline transition cursor-pointer"
            >
              Privacy Policy
            </button>
            <span aria-hidden="true" className="text-slate-300">·</span>
            <button
              type="button"
              onClick={() => setLegalModalDoc('refund')}
              className="hover:text-emerald-700 hover:underline transition cursor-pointer"
            >
              Refund Policy
            </button>
            <span aria-hidden="true" className="text-slate-300">·</span>
            <button
              type="button"
              onClick={() => setLegalModalDoc('terms')}
              className="hover:text-emerald-700 hover:underline transition cursor-pointer"
            >
              Terms &amp; Conditions
            </button>
          </div>
          <p>© {new Date().getFullYear()} {config.companyName}. All rights reserved.</p>
        </div>
      </div>

      {/* Modals rendered outside main container so fixed positioning covers 100% of viewport */}
      <TenantSignupModal
        isOpen={showSignupModal}
        onClose={() => setShowSignupModal(false)}
      />

      <TermsConditionsModal
        isOpen={legalModalDoc !== null}
        onClose={() => setLegalModalDoc(null)}
        initialDoc={legalModalDoc || 'privacy'}
        agreeLabel="Close"
      />

      {/* Tenant Forgot Password & In-App Reset Modal */}
      {forgotOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/55 flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white/95 backdrop-blur-md border border-white rounded-[28px] max-w-md w-full shadow-[0_24px_60px_-15px_rgba(15,23,42,0.28)] overflow-hidden my-auto">
            {/* Color Accent Top Strip */}
            <div
              className={`h-1.5 w-full bg-gradient-to-r ${
                forgotStep === 'confirm-reset'
                  ? 'from-purple-500 via-indigo-500 to-sky-500'
                  : forgotStep === 'sent'
                  ? 'from-emerald-500 via-teal-500 to-cyan-500'
                  : 'from-sky-500 via-indigo-500 to-emerald-500'
              }`}
            />
            {/* Modal Header */}
            <div
              className={`px-6 py-5 border-b border-slate-200/70 flex items-center justify-between bg-gradient-to-r ${
                forgotStep === 'confirm-reset'
                  ? 'from-purple-50/85 via-white to-indigo-50/75'
                  : forgotStep === 'sent'
                  ? 'from-emerald-50/85 via-white to-teal-50/75'
                  : 'from-sky-50/85 via-white to-indigo-50/75'
              }`}
            >
              <div className="flex items-center gap-3">
                <div
                  className={`w-10 h-10 rounded-2xl text-white flex items-center justify-center shadow-sm ${
                    forgotStep === 'confirm-reset'
                      ? 'bg-purple-600'
                      : forgotStep === 'sent'
                      ? 'bg-emerald-600'
                      : 'bg-sky-600'
                  }`}
                >
                  <KeyRound className="w-5 h-5" />
                </div>
                <div>
                  <h2 className="text-base font-extrabold text-slate-900 leading-tight">
                    {forgotStep === 'confirm-reset'
                      ? 'Set New Workspace Password'
                      : forgotStep === 'sent'
                      ? 'Password Reset Email Sent'
                      : 'Reset Workspace Password'}
                  </h2>
                  <p className="text-[11px] text-slate-500 font-medium">
                    {forgotStep === 'confirm-reset'
                      ? 'Create a strong new password for your account'
                      : 'Verified email recovery for tenant accounts'}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setForgotOpen(false)}
                className="p-2 rounded-xl text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition cursor-pointer"
                aria-label="Close Forgot Password modal"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-6">
              {resetError && (
                <div className="mb-4 p-3.5 rounded-2xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-semibold flex items-start gap-2.5">
                  <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                  <span>{resetError}</span>
                </div>
              )}

              {forgotStep === 'request' && (
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    handleSendResetEmail();
                  }}
                  className="space-y-4"
                >
                  <p className="text-xs text-slate-600 leading-relaxed">
                    Enter the <strong>Work Email address</strong> registered on your company workspace account. We will send a secure password reset link directly to your inbox.
                  </p>

                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1.5">
                      Registered Work Email *
                    </label>
                    <div className="relative">
                      <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none">
                        <Mail className="w-4 h-4 text-emerald-600" />
                      </div>
                      <input
                        type="email"
                        required
                        value={resetEmailInput}
                        onChange={(e) => setResetEmailInput(e.target.value)}
                        placeholder="e.g. admin@yourcompany.com"
                        className="w-full pl-10 pr-3.5 py-2.5 bg-slate-50/70 border border-slate-200 rounded-2xl text-sm text-slate-900 placeholder-slate-400 focus:outline-none focus:bg-white focus:border-emerald-500 focus:ring-4 focus:ring-emerald-500/15 transition-all"
                      />
                    </div>
                  </div>

                  <div>
                    <div className="flex items-center justify-between mb-1.5">
                      <label className="block text-xs font-bold text-slate-700">
                        Company Workspace Code <span className="text-slate-400 font-normal">(Optional)</span>
                      </label>
                      {resetWorkspaceCode && (
                        <button
                          type="button"
                          onClick={() => setResetWorkspaceCode('')}
                          className="text-[11px] font-semibold text-emerald-700 hover:underline cursor-pointer"
                        >
                          Clear
                        </button>
                      )}
                    </div>
                    <div className="relative">
                      <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none">
                        <Building2 className="w-4 h-4 text-slate-400" />
                      </div>
                      <input
                        type="text"
                        value={resetWorkspaceCode}
                        onChange={(e) => setResetWorkspaceCode(e.target.value)}
                        placeholder="e.g. apex-telecom (optional)"
                        className="w-full pl-10 pr-3.5 py-2.5 bg-slate-50/70 border border-slate-200 rounded-2xl text-xs font-mono text-slate-900 placeholder-slate-400 focus:outline-none focus:bg-white focus:border-emerald-500 focus:ring-4 focus:ring-emerald-500/15 transition-all"
                      />
                    </div>
                  </div>

                  {/* Multi-Workspace Collision Picker for Reset */}
                  {resetCollisions.length > 0 && (
                    <div className="p-3.5 rounded-2xl bg-emerald-50/70 border border-emerald-200 space-y-2">
                      <div className="text-xs font-extrabold text-slate-900 flex items-center gap-1.5">
                        <Building2 className="w-3.5 h-3.5 text-emerald-600" />
                        <span>Select Your Company Workspace:</span>
                      </div>
                      <div className="space-y-1.5">
                        {resetCollisions.map((comp) => (
                          <button
                            key={comp.id}
                            type="button"
                            disabled={resetSending}
                            onClick={() => {
                              setResetWorkspaceCode(comp.slug);
                              handleSendResetEmail(comp.slug);
                            }}
                            className="w-full p-2.5 rounded-xl bg-white hover:bg-emerald-50 border border-slate-200 hover:border-emerald-300 flex items-center justify-between text-left transition cursor-pointer"
                          >
                            <span className="text-xs font-bold text-slate-900">{comp.name}</span>
                            <span className="text-[10px] font-mono font-semibold text-emerald-800 bg-emerald-100 px-2 py-0.5 rounded-md">
                              {comp.slug}
                            </span>
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  <div className="pt-1 flex items-center gap-2.5">
                    <button
                      type="button"
                      onClick={() => setForgotOpen(false)}
                      className="px-4 py-2.5 rounded-2xl border border-slate-200 text-xs font-bold text-slate-600 hover:bg-slate-50 transition cursor-pointer"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      disabled={resetSending}
                      className="flex-1 py-2.5 px-4 rounded-2xl bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white text-xs font-extrabold flex items-center justify-center gap-2 shadow-md transition cursor-pointer disabled:opacity-50"
                    >
                      {resetSending ? (
                        <>
                          <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                          <span>Sending Reset Email...</span>
                        </>
                      ) : (
                        <>
                          <Mail className="w-3.5 h-3.5" />
                          <span>Send Reset Email</span>
                        </>
                      )}
                    </button>
                  </div>
                </form>
              )}

              {forgotStep === 'sent' && (
                <div className="space-y-4">
                  <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200 flex items-start gap-3">
                    <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
                    <div className="space-y-1 text-xs">
                      <div className="font-extrabold text-emerald-900">Reset Email Dispatched!</div>
                      <p className="text-emerald-800 leading-relaxed">
                        {resetSuccessMsg}
                      </p>
                    </div>
                  </div>

                  {resetResolvedCompany && (resetResolvedCompany.name || resetResolvedCompany.slug) && (
                    <div className="p-3 rounded-2xl bg-slate-50 border border-slate-200 flex items-center justify-between text-xs">
                      <span className="text-slate-600 font-semibold">Workspace:</span>
                      <span className="font-extrabold text-slate-900">
                        {resetResolvedCompany.name}{' '}
                        {resetResolvedCompany.slug && (
                          <span className="font-mono text-emerald-700">({resetResolvedCompany.slug})</span>
                        )}
                      </span>
                    </div>
                  )}

                  <div className="p-3.5 rounded-2xl bg-amber-50/80 border border-amber-200/80 text-[11px] text-amber-900 leading-relaxed">
                    <strong>Tip:</strong> If you do not see the email within 1 minute, check your <strong>Spam / Junk</strong> folder. Click the link inside the email to set a new password, then return to sign in.
                  </div>

                  <div className="flex items-center gap-2.5 pt-1">
                    <button
                      type="button"
                      onClick={() => {
                        setResetError(null);
                        setForgotStep('request');
                      }}
                      className="px-4 py-2.5 rounded-2xl border border-slate-200 text-xs font-bold text-slate-600 hover:bg-slate-50 transition cursor-pointer"
                    >
                      Send Again
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setUsername(resetEmailInput.trim());
                        if (resetResolvedCompany?.slug) {
                          setWorkspaceCode(resetResolvedCompany.slug);
                        }
                        setForgotOpen(false);
                      }}
                      className="flex-1 py-2.5 px-4 rounded-2xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-extrabold flex items-center justify-center gap-2 shadow-sm transition cursor-pointer"
                    >
                      <span>Back to Sign In</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              )}

              {forgotStep === 'confirm-reset' && (
                <div>
                  {resetVerifyingCode ? (
                    <div className="py-8 flex flex-col items-center justify-center gap-3 text-xs text-slate-600 font-semibold">
                      <RefreshCw className="w-6 h-6 text-emerald-600 animate-spin" />
                      <span>Verifying your secure password reset link...</span>
                    </div>
                  ) : !resetVerifiedEmail ? (
                    <div className="space-y-4">
                      <p className="text-xs text-slate-600 leading-relaxed">
                        You can request a fresh password reset link for your registered Work Email below.
                      </p>
                      <button
                        type="button"
                        onClick={() => {
                          setResetError(null);
                          setForgotStep('request');
                        }}
                        className="w-full py-2.5 px-4 rounded-2xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-extrabold transition cursor-pointer"
                      >
                        Request New Reset Email
                      </button>
                    </div>
                  ) : (
                    <form onSubmit={handleCompleteInAppReset} className="space-y-4">
                      <div className="p-3 rounded-2xl bg-emerald-50/80 border border-emerald-200 text-xs flex items-center justify-between">
                        <span className="text-emerald-800 font-semibold">Verified Account:</span>
                        <span className="font-mono font-bold text-emerald-950">{resetVerifiedEmail}</span>
                      </div>

                      <div>
                        <label className="block text-xs font-bold text-slate-700 mb-1.5">
                          New Password * <span className="text-slate-400 font-normal">(min 6 characters)</span>
                        </label>
                        <div className="relative">
                          <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none">
                            <Lock className="w-4 h-4 text-emerald-600" />
                          </div>
                          <input
                            type={showNewPass ? 'text' : 'password'}
                            required
                            minLength={6}
                            value={newPassInput}
                            onChange={(e) => setNewPassInput(e.target.value)}
                            placeholder="Enter new password"
                            className="w-full pl-10 pr-10 py-2.5 bg-slate-50/70 border border-slate-200 rounded-2xl text-sm text-slate-900 focus:outline-none focus:bg-white focus:border-emerald-500 focus:ring-4 focus:ring-emerald-500/15 transition-all"
                          />
                          <button
                            type="button"
                            onClick={() => setShowNewPass(!showNewPass)}
                            className="absolute inset-y-0 right-0 pr-3.5 flex items-center text-slate-400 hover:text-slate-700 cursor-pointer"
                          >
                            {showNewPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                          </button>
                        </div>
                      </div>

                      <div>
                        <label className="block text-xs font-bold text-slate-700 mb-1.5">
                          Confirm New Password *
                        </label>
                        <div className="relative">
                          <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none">
                            <Lock className="w-4 h-4 text-emerald-600" />
                          </div>
                          <input
                            type={showNewPass ? 'text' : 'password'}
                            required
                            minLength={6}
                            value={confirmNewPassInput}
                            onChange={(e) => setConfirmNewPassInput(e.target.value)}
                            placeholder="Confirm new password"
                            className="w-full pl-10 pr-3.5 py-2.5 bg-slate-50/70 border border-slate-200 rounded-2xl text-sm text-slate-900 focus:outline-none focus:bg-white focus:border-emerald-500 focus:ring-4 focus:ring-emerald-500/15 transition-all"
                          />
                        </div>
                      </div>

                      <div className="pt-1 flex items-center gap-2.5">
                        <button
                          type="button"
                          onClick={() => setForgotOpen(false)}
                          className="px-4 py-2.5 rounded-2xl border border-slate-200 text-xs font-bold text-slate-600 hover:bg-slate-50 transition cursor-pointer"
                        >
                          Cancel
                        </button>
                        <button
                          type="submit"
                          disabled={resetSending}
                          className="flex-1 py-2.5 px-4 rounded-2xl bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white text-xs font-extrabold flex items-center justify-center gap-2 shadow-md transition cursor-pointer disabled:opacity-50"
                        >
                          {resetSending ? (
                            <>
                              <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                              <span>Updating Password...</span>
                            </>
                          ) : (
                            <>
                              <ShieldCheck className="w-4 h-4" />
                              <span>Save New Password</span>
                            </>
                          )}
                        </button>
                      </div>
                    </form>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
};
