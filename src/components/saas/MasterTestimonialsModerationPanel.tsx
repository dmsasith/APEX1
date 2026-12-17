import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Star,
  Check,
  X,
  Edit3,
  Trash2,
  Plus,
  RefreshCw,
  MessageSquareQuote,
  Sparkles,
  Clock,
  CheckCircle2,
  Ban,
  Mail,
  MapPin,
  Building2,
  AlertCircle,
} from 'lucide-react';
import type { LandingTestimonial, TestimonialStatus } from '../../types';
import {
  createAdminTestimonial,
  deleteAdminTestimonial,
  fetchAdminTestimonials,
  updateAdminTestimonial,
  writeCachedApprovedTestimonials,
} from '../../utils/testimonialsApi';
import { formatDateTime } from '../../utils/exportUtils';

const INDUSTRY_OPTIONS = [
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

export interface TestimonialCounts {
  total: number;
  pending: number;
  approved: number;
  rejected: number;
}

interface MasterTestimonialsModerationPanelProps {
  isOpen: boolean;
  onCountsChange: (counts: TestimonialCounts) => void;
  onSyncMirror?: (allTestimonials: LandingTestimonial[]) => void;
  onNotify: (msg: string) => void;
}

export const MasterTestimonialsModerationPanel: React.FC<MasterTestimonialsModerationPanelProps> = ({
  isOpen,
  onCountsChange,
  onSyncMirror,
  onNotify,
}) => {
  const [testimonials, setTestimonials] = useState<LandingTestimonial[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [activeFilter, setActiveFilter] = useState<'all' | TestimonialStatus>('pending');
  const [busyId, setBusyId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  // Add new testimonial inline form
  const [showAddForm, setShowAddForm] = useState(false);
  const [newAuthor, setNewAuthor] = useState('');
  const [newRole, setNewRole] = useState('');
  const [newCompany, setNewCompany] = useState('');
  const [newIndustry, setNewIndustry] = useState(INDUSTRY_OPTIONS[0]);
  const [newLocation, setNewLocation] = useState('');
  const [newRating, setNewRating] = useState(5);
  const [newQuote, setNewQuote] = useState('');
  const [newFeatured, setNewFeatured] = useState(false);
  const [isCreating, setIsCreating] = useState(false);

  // Inline edit state
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editAuthor, setEditAuthor] = useState('');
  const [editRole, setEditRole] = useState('');
  const [editCompany, setEditCompany] = useState('');
  const [editIndustry, setEditIndustry] = useState(INDUSTRY_OPTIONS[0]);
  const [editLocation, setEditLocation] = useState('');
  const [editRating, setEditRating] = useState(5);
  const [editQuote, setEditQuote] = useState('');

  const onCountsChangeRef = useRef(onCountsChange);
  onCountsChangeRef.current = onCountsChange;
  const onSyncMirrorRef = useRef(onSyncMirror);
  onSyncMirrorRef.current = onSyncMirror;

  const computeAndEmit = useCallback(
    (list: LandingTestimonial[], syncMirror = false) => {
      const counts: TestimonialCounts = {
        total: list.length,
        pending: list.filter((t) => t.status === 'pending').length,
        approved: list.filter((t) => t.status === 'approved').length,
        rejected: list.filter((t) => t.status === 'rejected').length,
      };
      onCountsChangeRef.current(counts);
      writeCachedApprovedTestimonials(list.filter((t) => t.status === 'approved'));
      if (syncMirror && onSyncMirrorRef.current) {
        onSyncMirrorRef.current(list);
      }
      return counts;
    },
    []
  );

  const loadTestimonials = useCallback(
    async (silent = false) => {
      if (!silent) setIsLoading(true);
      setErrorMsg(null);
      try {
        const res = await fetchAdminTestimonials();
        setTestimonials(res.testimonials);
        const counts = computeAndEmit(res.testimonials, false);
        // Default to 'approved' view if there are no pending submissions on initial load
        if (!silent && counts.pending === 0) {
          setActiveFilter((prev) => (prev === 'pending' ? 'all' : prev));
        }
      } catch (err: any) {
        setErrorMsg(err?.message || 'Failed to load testimonials queue.');
      } finally {
        setIsLoading(false);
      }
    },
    [computeAndEmit]
  );

  useEffect(() => {
    loadTestimonials(false);
  }, [loadTestimonials]);

  const counts = useMemo<TestimonialCounts>(
    () => ({
      total: testimonials.length,
      pending: testimonials.filter((t) => t.status === 'pending').length,
      approved: testimonials.filter((t) => t.status === 'approved').length,
      rejected: testimonials.filter((t) => t.status === 'rejected').length,
    }),
    [testimonials]
  );

  const filteredList = useMemo(() => {
    if (activeFilter === 'all') return testimonials;
    return testimonials.filter((t) => t.status === activeFilter);
  }, [testimonials, activeFilter]);

  const handleStatusChange = async (item: LandingTestimonial, nextStatus: TestimonialStatus) => {
    setBusyId(item.id);
    setErrorMsg(null);
    try {
      const updated = await updateAdminTestimonial({ id: item.id, status: nextStatus });
      const nextList = testimonials.map((t) => (t.id === item.id ? updated : t));
      setTestimonials(nextList);
      computeAndEmit(nextList, true);
      if (nextStatus === 'approved') {
        onNotify(`Approved & published "${item.authorName}" (${item.companyName}) to the Landing Page.`);
      } else if (nextStatus === 'rejected') {
        onNotify(`Hidden / rejected testimonial from "${item.authorName}".`);
      } else {
        onNotify(`Moved "${item.authorName}" back to Pending Review.`);
      }
    } catch (err: any) {
      setErrorMsg(err?.message || 'Could not update testimonial status.');
    } finally {
      setBusyId(null);
    }
  };

  const handleToggleFeatured = async (item: LandingTestimonial) => {
    setBusyId(item.id);
    setErrorMsg(null);
    try {
      const updated = await updateAdminTestimonial({ id: item.id, featured: !item.featured });
      const nextList = testimonials.map((t) => (t.id === item.id ? updated : t));
      setTestimonials(nextList);
      computeAndEmit(nextList, true);
      onNotify(
        updated.featured
          ? `Pinned "${item.authorName}" as a Featured Landing Page review.`
          : `Unpinned "${item.authorName}" from Featured reviews.`
      );
    } catch (err: any) {
      setErrorMsg(err?.message || 'Could not toggle featured flag.');
    } finally {
      setBusyId(null);
    }
  };

  const handleStartEdit = (item: LandingTestimonial) => {
    setEditingId(item.id);
    setEditAuthor(item.authorName);
    setEditRole(item.roleTitle);
    setEditCompany(item.companyName);
    setEditIndustry(item.industry || INDUSTRY_OPTIONS[0]);
    setEditLocation(item.location || '');
    setEditRating(item.rating || 5);
    setEditQuote(item.quote);
  };

  const handleSaveEdit = async (item: LandingTestimonial) => {
    if (editAuthor.trim().length < 2 || editCompany.trim().length < 2 || editQuote.trim().length < 15) {
      setErrorMsg('Author Name (min 2 chars), Company (min 2 chars), and Quote (min 15 chars) are required.');
      return;
    }
    setBusyId(item.id);
    setErrorMsg(null);
    try {
      const updated = await updateAdminTestimonial({
        id: item.id,
        authorName: editAuthor.trim(),
        roleTitle: editRole.trim() || item.roleTitle,
        companyName: editCompany.trim(),
        industry: editIndustry,
        location: editLocation.trim(),
        rating: editRating,
        quote: editQuote.trim(),
      });
      const nextList = testimonials.map((t) => (t.id === item.id ? updated : t));
      setTestimonials(nextList);
      computeAndEmit(nextList, true);
      setEditingId(null);
      onNotify(`Saved edits for "${updated.authorName}".`);
    } catch (err: any) {
      setErrorMsg(err?.message || 'Failed to save edits.');
    } finally {
      setBusyId(null);
    }
  };

  const handleConfirmDelete = async (item: LandingTestimonial) => {
    setBusyId(item.id);
    setErrorMsg(null);
    try {
      await deleteAdminTestimonial(item.id);
      const nextList = testimonials.filter((t) => t.id !== item.id);
      setTestimonials(nextList);
      computeAndEmit(nextList, true);
      setConfirmDeleteId(null);
      if (editingId === item.id) setEditingId(null);
      onNotify(`Deleted testimonial from "${item.authorName}".`);
    } catch (err: any) {
      setErrorMsg(err?.message || 'Failed to delete testimonial.');
    } finally {
      setBusyId(null);
    }
  };

  const handleCreateManual = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    if (newAuthor.trim().length < 2 || newRole.trim().length < 2 || newCompany.trim().length < 2 || newQuote.trim().length < 15) {
      setErrorMsg('Please complete Name, Role, Company, and a Review of at least 15 characters.');
      return;
    }
    setIsCreating(true);
    try {
      const created = await createAdminTestimonial({
        authorName: newAuthor.trim(),
        roleTitle: newRole.trim(),
        companyName: newCompany.trim(),
        industry: newIndustry,
        location: newLocation.trim() || undefined,
        rating: newRating,
        quote: newQuote.trim(),
        status: 'approved',
        featured: newFeatured,
      });
      const nextList = [created, ...testimonials];
      setTestimonials(nextList);
      computeAndEmit(nextList, true);
      setNewAuthor('');
      setNewRole('');
      setNewCompany('');
      setNewLocation('');
      setNewRating(5);
      setNewQuote('');
      setNewFeatured(false);
      setShowAddForm(false);
      setActiveFilter('approved');
      onNotify(`Added & published testimonial from "${created.authorName}" to the Landing Page.`);
    } catch (err: any) {
      setErrorMsg(err?.message || 'Failed to add testimonial.');
    } finally {
      setIsCreating(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div className="bg-gradient-to-br from-slate-900 via-slate-900 to-slate-950 border-2 border-amber-500/60 rounded-2xl p-5 sm:p-6 text-white shadow-xl space-y-5">
      {/* Panel Header */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 pb-4 border-b border-slate-800">
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-xl bg-amber-500/20 border border-amber-500/40 flex items-center justify-center text-amber-400 shrink-0">
            <MessageSquareQuote className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h2 className="text-base sm:text-lg font-black text-white">
                Landing Page Testimonials &amp; Tenant Review Queue
              </h2>
              {counts.pending > 0 ? (
                <span className="px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider bg-amber-500 text-slate-950 animate-pulse">
                  {counts.pending} Pending Approval
                </span>
              ) : (
                <span className="px-2 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
                  {counts.approved} Live on Landing
                </span>
              )}
            </div>
            <p className="text-xs text-slate-300 mt-0.5">
              Review new testimonials submitted by tenants on the Landing Page. Only <strong>Approved</strong> reviews are displayed publicly.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => loadTestimonials(false)}
            disabled={isLoading}
            className="no-glass-btn px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 text-xs font-bold flex items-center gap-1.5 cursor-pointer transition"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin' : ''}`} />
            <span>Refresh Queue</span>
          </button>

          <button
            type="button"
            onClick={() => setShowAddForm((prev) => !prev)}
            className="no-glass-btn px-3.5 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-black flex items-center gap-1.5 cursor-pointer transition shadow-sm"
          >
            <Plus className="w-3.5 h-3.5 stroke-[2.5]" />
            <span>{showAddForm ? 'Close Add Form' : 'Add Review Directly'}</span>
          </button>
        </div>
      </div>

      {errorMsg && (
        <div className="p-3 rounded-xl bg-rose-950/70 border border-rose-500/50 text-rose-200 text-xs font-semibold flex items-center gap-2">
          <AlertCircle className="w-4 h-4 text-rose-400 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {/* Manual Add Form (Master Admin Pre-Approved) */}
      {showAddForm && (
        <form
          onSubmit={handleCreateManual}
          className="rounded-xl bg-slate-950/90 border border-amber-500/35 p-4 sm:p-5 space-y-3.5"
        >
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-black uppercase tracking-wider text-amber-300">
              Add Verified Client Testimonial (Publishes Immediately)
            </h3>
            <label className="inline-flex items-center gap-2 text-xs font-bold text-slate-200 cursor-pointer">
              <input
                type="checkbox"
                checked={newFeatured}
                onChange={(e) => setNewFeatured(e.target.checked)}
                className="rounded border-slate-600 text-amber-500 focus:ring-amber-400"
              />
              <span>Pin as Featured</span>
            </label>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <input
              type="text"
              required
              maxLength={80}
              value={newAuthor}
              onChange={(e) => setNewAuthor(e.target.value)}
              placeholder="Author Full Name *"
              className="px-3 py-2 rounded-lg bg-slate-900 border border-slate-700 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-amber-400"
            />
            <input
              type="text"
              required
              maxLength={80}
              value={newRole}
              onChange={(e) => setNewRole(e.target.value)}
              placeholder="Role / Designation *"
              className="px-3 py-2 rounded-lg bg-slate-900 border border-slate-700 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-amber-400"
            />
            <input
              type="text"
              required
              maxLength={100}
              value={newCompany}
              onChange={(e) => setNewCompany(e.target.value)}
              placeholder="Company Name *"
              className="px-3 py-2 rounded-lg bg-slate-900 border border-slate-700 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-amber-400"
            />
            <select
              value={newIndustry}
              onChange={(e) => setNewIndustry(e.target.value)}
              className="px-3 py-2 rounded-lg bg-slate-900 border border-slate-700 text-xs text-white focus:outline-none focus:border-amber-400"
            >
              {INDUSTRY_OPTIONS.map((ind) => (
                <option key={ind} value={ind}>
                  {ind}
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <input
              type="text"
              maxLength={60}
              value={newLocation}
              onChange={(e) => setNewLocation(e.target.value)}
              placeholder="Location (optional, e.g., Colombo, Sri Lanka)"
              className="px-3 py-2 rounded-lg bg-slate-900 border border-slate-700 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-amber-400"
            />
            <div className="flex items-center gap-2 px-3 py-2 rounded-lg bg-slate-900 border border-slate-700">
              <span className="text-xs font-bold text-slate-400">Rating:</span>
              {[1, 2, 3, 4, 5].map((star) => (
                <button
                  key={star}
                  type="button"
                  onClick={() => setNewRating(star)}
                  className="no-glass-btn cursor-pointer"
                >
                  <Star
                    className={`w-4 h-4 ${
                      star <= newRating ? 'fill-amber-400 text-amber-400' : 'text-slate-600'
                    }`}
                  />
                </button>
              ))}
              <span className="text-xs font-bold text-amber-300 ml-1">{newRating}.0</span>
            </div>
          </div>

          <textarea
            required
            rows={3}
            minLength={15}
            maxLength={600}
            value={newQuote}
            onChange={(e) => setNewQuote(e.target.value)}
            placeholder="Client testimonial quote (min 15 characters)..."
            className="w-full px-3 py-2 rounded-lg bg-slate-900 border border-slate-700 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-amber-400 resize-none"
          />

          <div className="flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowAddForm(false)}
              className="no-glass-btn px-3.5 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-bold cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isCreating}
              className="no-glass-btn px-4 py-2 rounded-lg bg-emerald-500 hover:bg-emerald-400 disabled:opacity-50 text-slate-950 text-xs font-black flex items-center gap-1.5 cursor-pointer"
            >
              <Check className="w-3.5 h-3.5 stroke-[2.5]" />
              <span>{isCreating ? 'Publishing...' : 'Add & Publish Now'}</span>
            </button>
          </div>
        </form>
      )}

      {/* Filter Tabs */}
      <div className="flex flex-wrap items-center gap-2">
        {(
          [
            {
              key: 'pending',
              label: 'Pending Review',
              count: counts.pending,
              activeCls: 'bg-amber-500 text-slate-950 border-amber-400',
              idleCls: 'bg-slate-950 text-amber-300 border-amber-500/35 hover:bg-slate-800',
            },
            {
              key: 'approved',
              label: 'Approved (Live)',
              count: counts.approved,
              activeCls: 'bg-emerald-500 text-slate-950 border-emerald-400',
              idleCls: 'bg-slate-950 text-emerald-300 border-emerald-500/35 hover:bg-slate-800',
            },
            {
              key: 'rejected',
              label: 'Rejected / Hidden',
              count: counts.rejected,
              activeCls: 'bg-rose-500 text-white border-rose-400',
              idleCls: 'bg-slate-950 text-rose-300 border-rose-500/35 hover:bg-slate-800',
            },
            {
              key: 'all',
              label: 'All Reviews',
              count: counts.total,
              activeCls: 'bg-sky-500 text-slate-950 border-sky-400',
              idleCls: 'bg-slate-950 text-slate-300 border-slate-700 hover:bg-slate-800',
            },
          ] as const
        ).map((tab) => (
          <button
            key={tab.key}
            type="button"
            onClick={() => setActiveFilter(tab.key)}
            className={`no-glass-btn px-3 py-1.5 rounded-lg border text-xs font-bold flex items-center gap-2 transition cursor-pointer ${
              activeFilter === tab.key ? tab.activeCls : tab.idleCls
            }`}
          >
            <span>{tab.label}</span>
            <span className="px-1.5 py-0.5 rounded bg-black/20 text-[10.5px] font-black tabular-nums">
              {tab.count}
            </span>
          </button>
        ))}
      </div>

      {/* Testimonials List */}
      {isLoading ? (
        <div className="py-8 text-center text-xs text-slate-400">
          Loading testimonial review queue...
        </div>
      ) : filteredList.length === 0 ? (
        <div className="rounded-xl bg-slate-950/70 border border-slate-800 p-7 text-center space-y-1.5">
          <div className="text-sm font-bold text-slate-200">
            {activeFilter === 'pending'
              ? 'No Pending Tenant Reviews'
              : activeFilter === 'rejected'
              ? 'No Rejected Testimonials'
              : 'No Testimonials Found'}
          </div>
          <p className="text-xs text-slate-400">
            {activeFilter === 'pending'
              ? 'New reviews submitted from the Landing Page will appear right here for your approval.'
              : 'Switch tabs or click "Add Review Directly" to publish a curated client testimonial.'}
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {filteredList.map((item) => {
            const isEditing = editingId === item.id;
            const isBusy = busyId === item.id;

            return (
              <div
                key={item.id}
                className={`rounded-xl border p-4 transition ${
                  item.status === 'pending'
                    ? 'bg-amber-950/25 border-amber-500/45'
                    : item.status === 'approved'
                    ? 'bg-slate-950/85 border-slate-800'
                    : 'bg-rose-950/20 border-rose-800/40'
                }`}
              >
                {isEditing ? (
                  <div className="space-y-3">
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
                      <input
                        type="text"
                        value={editAuthor}
                        onChange={(e) => setEditAuthor(e.target.value)}
                        placeholder="Author Name"
                        className="px-3 py-1.5 rounded-lg bg-slate-900 border border-slate-700 text-xs text-white"
                      />
                      <input
                        type="text"
                        value={editRole}
                        onChange={(e) => setEditRole(e.target.value)}
                        placeholder="Role / Title"
                        className="px-3 py-1.5 rounded-lg bg-slate-900 border border-slate-700 text-xs text-white"
                      />
                      <input
                        type="text"
                        value={editCompany}
                        onChange={(e) => setEditCompany(e.target.value)}
                        placeholder="Company Name"
                        className="px-3 py-1.5 rounded-lg bg-slate-900 border border-slate-700 text-xs text-white"
                      />
                      <select
                        value={editIndustry}
                        onChange={(e) => setEditIndustry(e.target.value)}
                        className="px-3 py-1.5 rounded-lg bg-slate-900 border border-slate-700 text-xs text-white"
                      >
                        {INDUSTRY_OPTIONS.map((ind) => (
                          <option key={ind} value={ind}>
                            {ind}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      <input
                        type="text"
                        value={editLocation}
                        onChange={(e) => setEditLocation(e.target.value)}
                        placeholder="City / Country"
                        className="px-3 py-1.5 rounded-lg bg-slate-900 border border-slate-700 text-xs text-white"
                      />
                      <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-900 border border-slate-700">
                        <span className="text-xs text-slate-400 font-bold">Rating:</span>
                        {[1, 2, 3, 4, 5].map((star) => (
                          <button
                            key={star}
                            type="button"
                            onClick={() => setEditRating(star)}
                            className="no-glass-btn cursor-pointer"
                          >
                            <Star
                              className={`w-4 h-4 ${
                                star <= editRating ? 'fill-amber-400 text-amber-400' : 'text-slate-600'
                              }`}
                            />
                          </button>
                        ))}
                      </div>
                    </div>

                    <textarea
                      rows={3}
                      maxLength={600}
                      value={editQuote}
                      onChange={(e) => setEditQuote(e.target.value)}
                      className="w-full px-3 py-2 rounded-lg bg-slate-900 border border-slate-700 text-xs text-white resize-none"
                    />

                    <div className="flex items-center justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => setEditingId(null)}
                        className="no-glass-btn px-3 py-1.5 rounded-lg bg-slate-800 text-slate-300 text-xs font-bold cursor-pointer"
                      >
                        Cancel
                      </button>
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => handleSaveEdit(item)}
                        className="no-glass-btn px-3.5 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-black flex items-center gap-1 cursor-pointer"
                      >
                        <Check className="w-3.5 h-3.5" />
                        <span>Save Changes</span>
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4">
                    <div className="space-y-2 flex-1 min-w-0">
                      {/* Top Status & Badges Row */}
                      <div className="flex flex-wrap items-center gap-2">
                        {item.status === 'pending' && (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-amber-500/20 border border-amber-400/45 text-amber-300 text-[10.5px] font-black uppercase tracking-wide">
                            <Clock className="w-3 h-3" />
                            <span>Pending Review</span>
                          </span>
                        )}
                        {item.status === 'approved' && (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-emerald-500/20 border border-emerald-400/45 text-emerald-300 text-[10.5px] font-black uppercase tracking-wide">
                            <CheckCircle2 className="w-3 h-3" />
                            <span>Approved · Live on Landing</span>
                          </span>
                        )}
                        {item.status === 'rejected' && (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-rose-500/20 border border-rose-400/45 text-rose-300 text-[10.5px] font-black uppercase tracking-wide">
                            <Ban className="w-3 h-3" />
                            <span>Rejected / Hidden</span>
                          </span>
                        )}

                        {item.featured && (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-amber-400/15 border border-amber-300/35 text-amber-200 text-[10.5px] font-bold">
                            <Sparkles className="w-3 h-3" />
                            <span>Featured</span>
                          </span>
                        )}

                        {item.isDefaultSeed && (
                          <span className="px-2 py-0.5 rounded-md bg-slate-800 border border-slate-700 text-slate-400 text-[10px] font-bold">
                            Starter Sample
                          </span>
                        )}

                        <div className="flex items-center gap-0.5 ml-1">
                          {Array.from({ length: 5 }).map((_, idx) => (
                            <Star
                              key={idx}
                              className={`w-3.5 h-3.5 ${
                                idx < (item.rating || 5)
                                  ? 'fill-amber-400 text-amber-400'
                                  : 'text-slate-700'
                              }`}
                            />
                          ))}
                        </div>
                      </div>

                      {/* Quote */}
                      <p className="text-xs sm:text-[13px] text-slate-100 leading-relaxed font-medium">
                        &ldquo;{item.quote}&rdquo;
                      </p>

                      {/* Author & Metadata */}
                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-slate-300">
                        <span className="font-extrabold text-white">{item.authorName}</span>
                        <span className="text-sky-300 font-semibold">{item.roleTitle}</span>
                        <span className="inline-flex items-center gap-1 text-slate-200 font-semibold">
                          <Building2 className="w-3 h-3 text-amber-400" />
                          <span>{item.companyName}</span>
                        </span>
                        <span className="text-slate-400">({item.industry})</span>
                        {item.location && (
                          <span className="inline-flex items-center gap-1 text-slate-400">
                            <MapPin className="w-3 h-3" />
                            <span>{item.location}</span>
                          </span>
                        )}
                        {item.submittedByEmail && (
                          <span className="inline-flex items-center gap-1 text-emerald-300/90 font-mono text-[10.5px]">
                            <Mail className="w-3 h-3" />
                            <span>{item.submittedByEmail}</span>
                          </span>
                        )}
                      </div>

                      <div className="text-[10px] text-slate-500">
                        Submitted: {formatDateTime(item.submittedAt)}
                        {item.reviewedAt ? ` · Reviewed: ${formatDateTime(item.reviewedAt)}` : ''}
                      </div>
                    </div>

                    {/* Right Action Controls */}
                    <div className="flex flex-wrap lg:flex-col items-stretch gap-1.5 shrink-0 lg:w-44">
                      {item.status !== 'approved' && (
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => handleStatusChange(item, 'approved')}
                          className="no-glass-btn px-3 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 disabled:opacity-50 text-slate-950 text-xs font-black flex items-center justify-center gap-1.5 cursor-pointer transition shadow-sm"
                        >
                          <Check className="w-3.5 h-3.5 stroke-[2.5]" />
                          <span>Approve &amp; Publish</span>
                        </button>
                      )}

                      {item.status === 'approved' && (
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => handleToggleFeatured(item)}
                          className={`no-glass-btn px-3 py-1.5 rounded-lg border text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer transition ${
                            item.featured
                              ? 'bg-amber-500/20 border-amber-400/50 text-amber-200 hover:bg-amber-500/30'
                              : 'bg-slate-900 border-slate-700 text-slate-300 hover:text-amber-200 hover:border-amber-400/40'
                          }`}
                        >
                          <Sparkles className="w-3.5 h-3.5" />
                          <span>{item.featured ? 'Unpin Featured' : 'Pin Featured'}</span>
                        </button>
                      )}

                      {item.status !== 'rejected' && (
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => handleStatusChange(item, 'rejected')}
                          className="no-glass-btn px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-rose-950/70 border border-slate-700 hover:border-rose-600/60 text-rose-300 text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer transition"
                        >
                          <X className="w-3.5 h-3.5" />
                          <span>{item.status === 'approved' ? 'Unpublish / Hide' : 'Reject'}</span>
                        </button>
                      )}

                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => handleStartEdit(item)}
                          className="no-glass-btn flex-1 px-2.5 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 text-sky-300 text-[11px] font-bold flex items-center justify-center gap-1 cursor-pointer transition"
                        >
                          <Edit3 className="w-3 h-3" />
                          <span>Edit</span>
                        </button>

                        {confirmDeleteId === item.id ? (
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => handleConfirmDelete(item)}
                            className="no-glass-btn flex-1 px-2.5 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-500 text-white text-[11px] font-black cursor-pointer transition"
                          >
                            Confirm?
                          </button>
                        ) : (
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => setConfirmDeleteId(item.id)}
                            className="no-glass-btn p-1.5 rounded-lg bg-slate-900 hover:bg-rose-950/70 border border-slate-700 hover:border-rose-700 text-slate-400 hover:text-rose-400 cursor-pointer transition"
                            title="Delete Permanently"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
