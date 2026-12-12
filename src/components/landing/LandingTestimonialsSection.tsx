import React, { useEffect, useMemo, useState } from 'react';
import {
  Star,
  MessageSquarePlus,
  CheckCircle2,
  X,
  ShieldCheck,
  Quote,
  Building2,
  MapPin,
  Send,
  AlertCircle,
  Sparkles,
} from 'lucide-react';
import type { LandingTestimonial } from '../../types';
import {
  fetchPublicApprovedTestimonials,
  readCachedApprovedTestimonials,
  submitPublicTestimonial,
} from '../../utils/testimonialsApi';

const TESTIMONIAL_INDUSTRIES = [
  'Telecom & FTTH Fiber',
  'Civil Construction & EPC',
  'Electrical Power & MEP',
  'Solar PV & Renewable Energy',
  'Water Pipeline & Utilities',
  'Aluminum, Glazing & Facade',
  'HVAC & Mechanical Systems',
  'Interior Joinery & Pantry',
  'Ceiling & Gypsum Works',
  'CCTV, Security & ELV',
  'Landscaping & Irrigation',
  'Multi-Site Contracting / Other',
];

const RATING_LABELS: Record<number, string> = {
  1: 'Needs Improvement',
  2: 'Fair',
  3: 'Good',
  4: 'Very Good',
  5: 'Outstanding',
};

function getAuthorInitials(name: string): string {
  const parts = name
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length === 0) return 'AX';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export const LandingTestimonialsSection: React.FC = () => {
  const [testimonials, setTestimonials] = useState<LandingTestimonial[]>(() =>
    readCachedApprovedTestimonials()
  );
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [showAll, setShowAll] = useState<boolean>(false);

  // Submit Testimonial Modal State
  const [isModalOpen, setIsModalOpen] = useState<boolean>(false);
  const [authorName, setAuthorName] = useState('');
  const [roleTitle, setRoleTitle] = useState('');
  const [companyName, setCompanyName] = useState('');
  const [industry, setIndustry] = useState(TESTIMONIAL_INDUSTRIES[0]);
  const [location, setLocation] = useState('');
  const [submittedByEmail, setSubmittedByEmail] = useState('');
  const [rating, setRating] = useState<number>(5);
  const [hoverRating, setHoverRating] = useState<number>(0);
  const [quote, setQuote] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submittedRecord, setSubmittedRecord] = useState<{
    authorName: string;
    companyName: string;
    message: string;
  } | null>(null);

  useEffect(() => {
    let mounted = true;
    fetchPublicApprovedTestimonials()
      .then((approved) => {
        if (!mounted) return;
        setTestimonials(approved);
      })
      .finally(() => {
        if (mounted) setIsLoading(false);
      });
    return () => {
      mounted = false;
    };
  }, []);

  const averageRating = useMemo(() => {
    if (testimonials.length === 0) return '5.0';
    const sum = testimonials.reduce((acc, item) => acc + (item.rating || 5), 0);
    return (sum / testimonials.length).toFixed(1);
  }, [testimonials]);

  const visibleTestimonials = showAll ? testimonials : testimonials.slice(0, 6);
  const gridColsClass =
    visibleTestimonials.length === 4
      ? 'grid-cols-1 md:grid-cols-2'
      : 'grid-cols-1 md:grid-cols-2 lg:grid-cols-3';

  const resetForm = () => {
    setAuthorName('');
    setRoleTitle('');
    setCompanyName('');
    setIndustry(TESTIMONIAL_INDUSTRIES[0]);
    setLocation('');
    setSubmittedByEmail('');
    setRating(5);
    setHoverRating(0);
    setQuote('');
    setSubmitError(null);
    setSubmittedRecord(null);
  };

  const handleOpenModal = () => {
    resetForm();
    setIsModalOpen(true);
  };

  const handleCloseModal = () => {
    if (isSubmitting) return;
    setIsModalOpen(false);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitError(null);

    const cleanName = authorName.trim();
    const cleanRole = roleTitle.trim();
    const cleanCompany = companyName.trim();
    const cleanQuote = quote.trim();
    const cleanEmail = submittedByEmail.trim();

    if (cleanName.length < 2) {
      setSubmitError('Please enter your full name (at least 2 characters).');
      return;
    }
    if (cleanRole.length < 2) {
      setSubmitError('Please enter your role or designation (e.g., Operations Manager).');
      return;
    }
    if (cleanCompany.length < 2) {
      setSubmitError('Please enter your company or workspace name.');
      return;
    }
    if (cleanQuote.length < 15) {
      setSubmitError('Please write at least 15 characters describing your experience with ApexStox.');
      return;
    }
    if (cleanEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setSubmitError('Please enter a valid work email address or leave it blank.');
      return;
    }

    setIsSubmitting(true);
    try {
      const res = await submitPublicTestimonial({
        authorName: cleanName,
        roleTitle: cleanRole,
        companyName: cleanCompany,
        industry,
        location: location.trim() || undefined,
        rating,
        quote: cleanQuote,
        submittedByEmail: cleanEmail || undefined,
      });
      setSubmittedRecord({
        authorName: cleanName,
        companyName: cleanCompany,
        message: res.message,
      });
    } catch (err: any) {
      setSubmitError(err?.message || 'Could not submit your testimonial right now. Please try again.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <section
      id="testimonials"
      className="py-12 sm:py-20 relative z-10 scroll-mt-20"
    >
      <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8">
        {/* Section Header + Write Review CTA */}
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 mb-9 sm:mb-12">
          <div className="max-w-2xl">
            <div className="text-xs font-extrabold text-amber-300 tracking-wide mb-2">
              Verified Field &amp; Contractor Reviews
            </div>
            <h2 className="text-2xl sm:text-4xl font-bold text-white leading-tight text-balance">
              Trusted by Multi-Site Operations &amp; Contracting Teams
            </h2>
            <p className="text-xs sm:text-sm text-slate-300 mt-2.5 font-medium leading-relaxed">
              Real feedback from warehouse managers, telecom engineers, and project directors running ApexStox across regional branches and field crews.
            </p>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center gap-3.5 shrink-0">
            {testimonials.length > 0 && (
              <div className="flex items-center gap-2.5 px-4 py-2.5 rounded-xl bg-[#07122b]/80 border border-white/14">
                <div className="flex items-center gap-0.5 text-amber-400">
                  {Array.from({ length: 5 }).map((_, idx) => (
                    <Star key={idx} className="w-3.5 h-3.5 fill-amber-400 text-amber-400" />
                  ))}
                </div>
                <div className="text-xs">
                  <span className="font-black text-white tabular-nums">{averageRating}</span>
                  <span className="text-slate-300 font-semibold"> / 5.0</span>
                  <span className="text-slate-400 mx-1.5">·</span>
                  <span className="text-sky-300 font-bold tabular-nums">
                    {testimonials.length} {testimonials.length === 1 ? 'Review' : 'Reviews'}
                  </span>
                </div>
              </div>
            )}

            <button
              type="button"
              onClick={handleOpenModal}
              className="no-glass-btn inline-flex items-center justify-center gap-2 px-4 sm:px-5 py-2.5 rounded-xl bg-gradient-to-r from-amber-300 via-amber-400 to-yellow-300 hover:from-amber-200 hover:to-yellow-200 text-[#071026] font-black text-xs sm:text-sm shadow-[0_12px_28px_-10px_rgba(251,191,36,0.55)] transition-all cursor-pointer active:scale-95 whitespace-nowrap"
            >
              <MessageSquarePlus className="w-4 h-4 stroke-[2.3]" />
              <span>Submit Your Review</span>
            </button>
          </div>
        </div>

        {/* Approved Testimonials Grid */}
        {isLoading && testimonials.length === 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-5">
            {Array.from({ length: 4 }).map((_, idx) => (
              <div
                key={idx}
                className="landing-glass-card rounded-2xl p-6 animate-pulse space-y-4 border border-white/10"
              >
                <div className="h-4 w-28 bg-white/10 rounded" />
                <div className="space-y-2">
                  <div className="h-3.5 bg-white/10 rounded w-full" />
                  <div className="h-3.5 bg-white/10 rounded w-11/12" />
                  <div className="h-3.5 bg-white/10 rounded w-4/5" />
                </div>
                <div className="h-10 bg-white/10 rounded-xl w-56" />
              </div>
            ))}
          </div>
        ) : testimonials.length === 0 ? (
          <div className="landing-glass-card rounded-2xl p-8 sm:p-10 text-center border border-white/14 space-y-3">
            <Quote className="w-8 h-8 text-amber-400/80 mx-auto" />
            <h3 className="text-base sm:text-lg font-bold text-white">
              Be the First Tenant to Share Your ApexStox Story
            </h3>
            <p className="text-xs sm:text-sm text-slate-300 max-w-md mx-auto">
              Using ApexStox for your warehouse, project sites, or field teams? Submit a quick review and our Master Admin team will feature it here.
            </p>
            <button
              type="button"
              onClick={handleOpenModal}
              className="no-glass-btn mt-2 inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-[#071026] font-black text-xs cursor-pointer transition"
            >
              <MessageSquarePlus className="w-4 h-4" />
              <span>Write a Testimonial</span>
            </button>
          </div>
        ) : (
          <>
            <div className={`grid ${gridColsClass} gap-4 sm:gap-5`}>
              {visibleTestimonials.map((item) => (
                <article
                  key={item.id}
                  className={`relative rounded-2xl p-5 sm:p-6 flex flex-col justify-between transition-all duration-200 ${
                    item.featured
                      ? 'bg-gradient-to-br from-[#0a1b42]/92 via-[#071431]/90 to-[#061026]/92 border border-amber-300/35 shadow-[0_18px_45px_-16px_rgba(2,6,23,0.85)]'
                      : 'landing-glass-card border border-white/14 hover:border-sky-300/35'
                  }`}
                >
                  {item.featured && (
                    <div
                      aria-hidden="true"
                      className="pointer-events-none absolute top-0 inset-x-6 h-[1.5px] bg-gradient-to-r from-transparent via-amber-300/85 to-transparent"
                    />
                  )}

                  <div>
                    {/* Top Row: Stars + Featured Indicator */}
                    <div className="flex items-center justify-between gap-2 mb-3.5">
                      <div className="flex items-center gap-0.5" aria-label={`${item.rating} out of 5 stars`}>
                        {Array.from({ length: 5 }).map((_, starIdx) => (
                          <Star
                            key={starIdx}
                            className={`w-4 h-4 ${
                              starIdx < (item.rating || 5)
                                ? 'fill-amber-400 text-amber-400'
                                : 'text-slate-600'
                            }`}
                          />
                        ))}
                      </div>

                      <div className="flex items-center gap-1.5">
                        {item.featured && (
                          <span className="inline-flex items-center gap-1 text-[10.5px] font-extrabold text-amber-300 tracking-wide">
                            <Sparkles className="w-3 h-3" />
                            <span>Featured</span>
                          </span>
                        )}
                        <Quote className="w-4 h-4 text-sky-300/40 shrink-0" />
                      </div>
                    </div>

                    {/* Quote Content */}
                    <blockquote className="text-xs sm:text-[13.5px] text-slate-100 leading-relaxed font-medium">
                      &ldquo;{item.quote}&rdquo;
                    </blockquote>
                  </div>

                  {/* Author Identity Footer */}
                  <div className="mt-5 pt-4 border-t border-white/10 flex items-center gap-3">
                    <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-sky-400/25 via-blue-500/25 to-amber-400/20 border border-white/20 flex items-center justify-center text-xs font-black text-amber-200 shrink-0 tracking-tight">
                      {getAuthorInitials(item.authorName)}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="text-sm font-bold text-white truncate">
                        {item.authorName}
                      </div>
                      <div className="text-[11.5px] text-sky-300/95 font-semibold truncate">
                        {item.roleTitle} · <span className="text-slate-200">{item.companyName}</span>
                      </div>
                      <div className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5 mt-1 text-[10.5px] text-slate-400 font-medium">
                        <span className="inline-flex items-center gap-1">
                          <Building2 className="w-3 h-3 text-amber-400/80 shrink-0" />
                          <span>{item.industry}</span>
                        </span>
                        {item.location && (
                          <span className="inline-flex items-center gap-1">
                            <MapPin className="w-3 h-3 text-sky-400/80 shrink-0" />
                            <span>{item.location}</span>
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                </article>
              ))}
            </div>

            {testimonials.length > 6 && (
              <div className="mt-6 text-center">
                <button
                  type="button"
                  onClick={() => setShowAll((prev) => !prev)}
                  className="no-glass-btn px-5 py-2.5 rounded-xl bg-white/[0.08] hover:bg-white/[0.14] border border-white/18 text-xs font-bold text-white transition cursor-pointer"
                >
                  {showAll
                    ? 'Show Fewer Reviews'
                    : `View All ${testimonials.length} Approved Reviews`}
                </button>
              </div>
            )}
          </>
        )}

        {/* Bottom New-Tenant Submission Callout Strip */}
        <div className="mt-7 sm:mt-9 rounded-2xl bg-[#07132f]/80 border border-white/14 px-5 py-4 sm:px-6 sm:py-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start sm:items-center gap-3.5">
            <div className="w-10 h-10 rounded-xl bg-amber-400/15 border border-amber-300/35 flex items-center justify-center text-amber-300 shrink-0">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <div>
              <div className="text-sm font-bold text-white">
                Are you an ApexStox tenant or trial workspace user?
              </div>
              <p className="text-xs text-slate-300 mt-0.5 leading-relaxed">
                Share how ApexStox helps your warehouse and field teams. Every submission is verified by our Master Admin before publishing.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={handleOpenModal}
            className="no-glass-btn shrink-0 inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-white/[0.09] hover:bg-white/[0.16] border border-amber-300/40 text-amber-200 hover:text-white font-extrabold text-xs transition cursor-pointer whitespace-nowrap"
          >
            <MessageSquarePlus className="w-3.5 h-3.5 text-amber-300" />
            <span>Write a Tenant Review</span>
          </button>
        </div>
      </div>

      {/* ==================== TENANT TESTIMONIAL SUBMISSION MODAL ==================== */}
      {isModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-[#030816]/80 backdrop-blur-md overflow-y-auto"
          role="dialog"
          aria-modal="true"
          aria-labelledby="testimonial-modal-title"
        >
          <div className="relative w-full max-w-xl rounded-2xl bg-gradient-to-b from-[#0a1838] to-[#060f24] border border-white/20 shadow-[0_32px_90px_-15px_rgba(0,0,0,0.9)] text-white my-auto overflow-hidden">
            <div className="h-[2px] w-full bg-gradient-to-r from-transparent via-amber-400/85 to-transparent" />

            {/* Modal Header */}
            <div className="px-5 sm:px-6 py-4 border-b border-white/12 flex items-center justify-between gap-3">
              <div>
                <h3 id="testimonial-modal-title" className="text-base sm:text-lg font-black text-white">
                  Submit a Client Testimonial
                </h3>
                <p className="text-[11.5px] text-slate-300 mt-0.5">
                  Reviewed by the ApexStox Master Admin before appearing on the landing page.
                </p>
              </div>
              <button
                type="button"
                onClick={handleCloseModal}
                disabled={isSubmitting}
                className="no-glass-btn w-8 h-8 rounded-lg bg-white/10 hover:bg-white/20 border border-white/15 flex items-center justify-center text-slate-200 hover:text-white transition cursor-pointer shrink-0"
                aria-label="Close modal"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {submittedRecord ? (
              <div className="p-6 sm:p-8 text-center space-y-4">
                <div className="w-14 h-14 rounded-2xl bg-emerald-500/20 border border-emerald-400/40 flex items-center justify-center mx-auto text-emerald-300">
                  <CheckCircle2 className="w-7 h-7" />
                </div>
                <div className="space-y-1.5">
                  <h4 className="text-lg font-black text-white">
                    Testimonial Submitted for Review
                  </h4>
                  <p className="text-xs sm:text-sm text-slate-200 leading-relaxed max-w-md mx-auto">
                    {submittedRecord.message}
                  </p>
                </div>

                <div className="rounded-xl bg-white/[0.06] border border-white/12 px-4 py-3 text-left text-xs space-y-1 max-w-md mx-auto">
                  <div className="flex items-center justify-between">
                    <span className="text-slate-400 font-semibold">Submitted By</span>
                    <span className="text-white font-bold">{submittedRecord.authorName}</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-slate-400 font-semibold">Company</span>
                    <span className="text-slate-100 font-semibold">{submittedRecord.companyName}</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-slate-400 font-semibold">Status</span>
                    <span className="text-amber-300 font-extrabold">Pending Master Admin Approval</span>
                  </div>
                </div>

                <div className="pt-2 flex items-center justify-center gap-3">
                  <button
                    type="button"
                    onClick={handleCloseModal}
                    className="no-glass-btn px-5 py-2.5 rounded-xl bg-gradient-to-r from-amber-300 to-amber-400 hover:from-amber-200 hover:to-amber-300 text-[#071026] font-black text-xs cursor-pointer transition"
                  >
                    Done
                  </button>
                </div>
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="p-5 sm:p-6 space-y-4">
                {submitError && (
                  <div className="p-3 rounded-xl bg-rose-500/15 border border-rose-400/40 text-rose-200 text-xs font-semibold flex items-start gap-2">
                    <AlertCircle className="w-4 h-4 text-rose-300 shrink-0 mt-0.5" />
                    <span>{submitError}</span>
                  </div>
                )}

                {/* Star Rating Picker */}
                <div>
                  <label className="block text-xs font-bold text-slate-200 mb-1.5">
                    Overall Experience Rating <span className="text-amber-400">*</span>
                  </label>
                  <div className="flex items-center gap-3">
                    <div className="flex items-center gap-1">
                      {[1, 2, 3, 4, 5].map((star) => {
                        const active = star <= (hoverRating || rating);
                        return (
                          <button
                            key={star}
                            type="button"
                            onMouseEnter={() => setHoverRating(star)}
                            onMouseLeave={() => setHoverRating(0)}
                            onClick={() => setRating(star)}
                            className="no-glass-btn p-1 rounded-lg hover:bg-white/10 transition cursor-pointer"
                            aria-label={`Rate ${star} out of 5 stars`}
                          >
                            <Star
                              className={`w-6 h-6 transition-colors ${
                                active
                                  ? 'fill-amber-400 text-amber-400'
                                  : 'text-slate-500'
                              }`}
                            />
                          </button>
                        );
                      })}
                    </div>
                    <span className="text-xs font-bold text-amber-300">
                      {hoverRating || rating}.0 · {RATING_LABELS[hoverRating || rating]}
                    </span>
                  </div>
                </div>

                {/* Author & Role */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <div>
                    <label className="block text-xs font-bold text-slate-200 mb-1">
                      Your Full Name <span className="text-amber-400">*</span>
                    </label>
                    <input
                      type="text"
                      required
                      maxLength={80}
                      value={authorName}
                      onChange={(e) => setAuthorName(e.target.value)}
                      placeholder="e.g., Kasun Wickramasinghe"
                      className="w-full px-3.5 py-2.5 rounded-xl bg-white/[0.07] border border-white/18 text-xs text-white placeholder-slate-400 focus:outline-none focus:border-amber-400/70"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-200 mb-1">
                      Role / Designation <span className="text-amber-400">*</span>
                    </label>
                    <input
                      type="text"
                      required
                      maxLength={80}
                      value={roleTitle}
                      onChange={(e) => setRoleTitle(e.target.value)}
                      placeholder="e.g., Operations Manager"
                      className="w-full px-3.5 py-2.5 rounded-xl bg-white/[0.07] border border-white/18 text-xs text-white placeholder-slate-400 focus:outline-none focus:border-amber-400/70"
                    />
                  </div>
                </div>

                {/* Company & Industry */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <div>
                    <label className="block text-xs font-bold text-slate-200 mb-1">
                      Company / Workspace Name <span className="text-amber-400">*</span>
                    </label>
                    <input
                      type="text"
                      required
                      maxLength={100}
                      value={companyName}
                      onChange={(e) => setCompanyName(e.target.value)}
                      placeholder="e.g., Horizon Infra Engineering"
                      className="w-full px-3.5 py-2.5 rounded-xl bg-white/[0.07] border border-white/18 text-xs text-white placeholder-slate-400 focus:outline-none focus:border-amber-400/70"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-200 mb-1">
                      Industry <span className="text-amber-400">*</span>
                    </label>
                    <select
                      value={industry}
                      onChange={(e) => setIndustry(e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-xl bg-[#0c1d44] border border-white/18 text-xs text-white focus:outline-none focus:border-amber-400/70"
                    >
                      {TESTIMONIAL_INDUSTRIES.map((ind) => (
                        <option key={ind} value={ind} className="bg-[#07122b] text-white">
                          {ind}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                {/* Location & Optional Email */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <div>
                    <label className="block text-xs font-bold text-slate-200 mb-1">
                      City / Country <span className="text-slate-400 font-normal">(Optional)</span>
                    </label>
                    <input
                      type="text"
                      maxLength={60}
                      value={location}
                      onChange={(e) => setLocation(e.target.value)}
                      placeholder="e.g., Colombo, Sri Lanka"
                      className="w-full px-3.5 py-2.5 rounded-xl bg-white/[0.07] border border-white/18 text-xs text-white placeholder-slate-400 focus:outline-none focus:border-amber-400/70"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-200 mb-1">
                      Work Email <span className="text-slate-400 font-normal">(Private, not shown)</span>
                    </label>
                    <input
                      type="email"
                      maxLength={120}
                      value={submittedByEmail}
                      onChange={(e) => setSubmittedByEmail(e.target.value)}
                      placeholder="you@company.com"
                      className="w-full px-3.5 py-2.5 rounded-xl bg-white/[0.07] border border-white/18 text-xs text-white placeholder-slate-400 focus:outline-none focus:border-amber-400/70"
                    />
                  </div>
                </div>

                {/* Testimonial Quote */}
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="block text-xs font-bold text-slate-200">
                      Your Review <span className="text-amber-400">*</span>
                    </label>
                    <span
                      className={`text-[10.5px] font-semibold tabular-nums ${
                        quote.trim().length > 560 ? 'text-amber-300' : 'text-slate-400'
                      }`}
                    >
                      {quote.length} / 600
                    </span>
                  </div>
                  <textarea
                    required
                    rows={4}
                    minLength={15}
                    maxLength={600}
                    value={quote}
                    onChange={(e) => setQuote(e.target.value)}
                    placeholder="Tell other contractors how ApexStox helps your Central Warehouse, site transfers, FOC reconciliation, or field crews..."
                    className="w-full px-3.5 py-2.5 rounded-xl bg-white/[0.07] border border-white/18 text-xs text-white placeholder-slate-400 focus:outline-none focus:border-amber-400/70 resize-none leading-relaxed"
                  />
                </div>

                {/* Moderation Notice */}
                <div className="rounded-xl bg-sky-500/10 border border-sky-400/25 px-3.5 py-2.5 flex items-start gap-2.5 text-[11px] text-sky-100 leading-relaxed">
                  <ShieldCheck className="w-4 h-4 text-sky-300 shrink-0 mt-0.5" />
                  <span>
                    Submissions go directly to the <strong>Master Admin Review Queue</strong> and will only display on the public landing page after approval.
                  </span>
                </div>

                {/* Modal Actions */}
                <div className="pt-1 flex items-center justify-end gap-2.5">
                  <button
                    type="button"
                    onClick={handleCloseModal}
                    disabled={isSubmitting}
                    className="no-glass-btn px-4 py-2.5 rounded-xl bg-white/[0.08] hover:bg-white/[0.14] border border-white/15 text-xs font-bold text-slate-200 cursor-pointer transition"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={isSubmitting}
                    className="no-glass-btn inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-gradient-to-r from-amber-300 via-amber-400 to-yellow-300 hover:from-amber-200 hover:to-yellow-200 disabled:opacity-60 text-[#071026] font-black text-xs cursor-pointer transition shadow-lg shadow-amber-500/20"
                  >
                    <Send className="w-3.5 h-3.5" />
                    <span>{isSubmitting ? 'Submitting...' : 'Submit for Approval'}</span>
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}
    </section>
  );
};
