import React, { useState } from 'react';
import {
  Trash2,
  RotateCcw,
  AlertTriangle,
  Search,
  CheckCircle2,
  Package,
  Building,
  Users,
  Users2,
  ShieldAlert,
  Flame,
  Lock,
  Layers,
  FolderKanban,
} from 'lucide-react';
import { useStock } from '../../context/StockContext';
import { formatDateTime } from '../../utils/exportUtils';
import { RecycleEntityType, RecycleBinItem, isSuperAdmin } from '../../types';
import { ConfirmModal } from '../common/ConfirmModal';
import { RibbonButton } from '../common/RibbonButton';
import { DEFAULT_PAGE_SIZE, TablePaginationBar, usePagination } from '../common/TablePaginationBar';

export const RecycleBinView: React.FC = () => {
  const {
    currentUser,
    recycleBinItems,
    recycleBinCount,
    restoreItem,
    restoreSite,
    restoreUser,
    restoreTeam,
    restoreProject,
    bulkRestore,
    permanentlyDeleteItem,
    permanentlyDeleteSite,
    permanentlyDeleteUser,
    permanentlyDeleteTeam,
    permanentlyDeleteProject,
    bulkPermanentlyDelete,
    emptyRecycleBin,
  } = useStock();

  const isCentralAdmin = isSuperAdmin(currentUser?.role) || currentUser?.username === 'admin';

  const [filterType, setFilterType] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [showEmptyConfirmModal, setShowEmptyConfirmModal] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  // In-app confirmation modal state for permanent delete / purge
  const [confirmModal, setConfirmModal] = useState<{
    isOpen: boolean;
    title: string;
    message: string;
    confirmLabel?: string;
    onConfirm: () => void;
  }>({
    isOpen: false,
    title: '',
    message: '',
    onConfirm: () => {},
  });

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3500);
  };

  const filteredItems = recycleBinItems.filter((item) => {
    const matchesType = filterType === 'all' || item.type === filterType;
    const matchesSearch =
      item.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
      item.subtitle.toLowerCase().includes(searchQuery.toLowerCase()) ||
      item.deletedBy.toLowerCase().includes(searchQuery.toLowerCase());
    return matchesType && matchesSearch;
  });

  const recyclePagination = usePagination(
    filteredItems,
    DEFAULT_PAGE_SIZE,
    `${filterType}|${searchQuery}`
  );

  const selectableItems = filteredItems.filter((i) => isCentralAdmin || i.type !== 'team');

  const handleSelectAll = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.checked) {
      setSelectedIds(selectableItems.map((i) => i.id));
    } else {
      setSelectedIds([]);
    }
  };

  const handleToggleSelect = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handleSingleRestore = (item: RecycleBinItem) => {
    if (item.type === 'team' && !isCentralAdmin) {
      showToast('Only Main Admin can restore archived Field Teams.');
      return;
    }
    try {
      if (item.type === 'item') restoreItem(item.id);
      else if (item.type === 'site') restoreSite(item.id);
      else if (item.type === 'user') restoreUser(item.id);
      else if (item.type === 'team') restoreTeam(item.id);
      else if (item.type === 'project') restoreProject(item.id);
      showToast(`Restored "${item.title}" back to active master records.`);
      setSelectedIds((prev) => prev.filter((id) => id !== item.id));
    } catch (err: any) {
      const msg = String(err?.message || '');
      if (msg.startsWith('BRANCH_QUOTA_REACHED:')) {
        showToast(msg.replace('BRANCH_QUOTA_REACHED:', '').trim());
      } else {
        showToast(msg || 'Could not restore record.');
      }
    }
  };

  const handleSinglePermanentDelete = (item: RecycleBinItem) => {
    if (item.type === 'team' && !isCentralAdmin) {
      showToast('Only Main Admin can permanently delete archived Field Teams.');
      return;
    }
    setConfirmModal({
      isOpen: true,
      title: 'Permanently Purge Record?',
      message: `Are you sure you want to permanently delete "${item.title}"? This record will be completely removed from the database and cannot be recovered.`,
      confirmLabel: 'Permanently Delete',
      onConfirm: () => {
        try {
          if (item.type === 'item') permanentlyDeleteItem(item.id);
          else if (item.type === 'site') permanentlyDeleteSite(item.id);
          else if (item.type === 'user') permanentlyDeleteUser(item.id);
          else if (item.type === 'team') permanentlyDeleteTeam(item.id);
          else if (item.type === 'project') permanentlyDeleteProject(item.id);
          showToast(`Permanently purged "${item.title}" from database.`);
          setSelectedIds((prev) => prev.filter((id) => id !== item.id));
        } catch (err: any) {
          const msg = String(err?.message || '');
          showToast(
            msg
              .replace(/^ITEM_FLOW_LOCKED:\s*/, '')
              .replace(/^SUBSITE_STOCK_LOCKED:\s*/, '')
              .replace(/^SITE_ACTIVITY_LOCKED:\s*/, '')
              .replace(/^ADMIN_ONLY:\s*/, '') || 'Could not permanently delete record.'
          );
        }
      },
    });
  };

  const handleBulkRestore = () => {
    const selectedRecords = filteredItems
      .filter((i) => selectedIds.includes(i.id))
      .map((i) => ({ id: i.id, type: i.type }));

    try {
      bulkRestore(selectedRecords);
      showToast(`Restored ${selectedRecords.length} record(s) back to active master records.`);
      setSelectedIds([]);
    } catch (err: any) {
      const msg = String(err?.message || '');
      if (msg.startsWith('BRANCH_QUOTA_REACHED:')) {
        showToast(msg.replace('BRANCH_QUOTA_REACHED:', '').trim());
      } else {
        showToast(msg || 'Could not restore all selected records.');
      }
    }
  };

  const handleBulkPermanentDelete = () => {
    setConfirmModal({
      isOpen: true,
      title: `Permanently Delete ${selectedIds.length} Records?`,
      message: `Are you sure you want to permanently delete ${selectedIds.length} selected record(s) from the database? This action is irreversible.`,
      confirmLabel: `Permanently Purge (${selectedIds.length})`,
      onConfirm: () => {
        const selectedRecords = filteredItems
          .filter((i) => selectedIds.includes(i.id))
          .map((i) => ({ id: i.id, type: i.type }));

        try {
          bulkPermanentlyDelete(selectedRecords);
          showToast(`Permanently deleted ${selectedRecords.length} record(s).`);
          setSelectedIds([]);
        } catch (err: any) {
          const msg = String(err?.message || '');
          showToast(
            msg
              .replace(/^ITEM_FLOW_LOCKED:\s*/, '')
              .replace(/^SUBSITE_STOCK_LOCKED:\s*/, '')
              .replace(/^SITE_ACTIVITY_LOCKED:\s*/, '')
              .replace(/^ADMIN_ONLY:\s*/, '') || 'Some locked records could not be permanently deleted.'
          );
        }
      },
    });
  };

  const handleConfirmEmptyTrash = () => {
    try {
      emptyRecycleBin();
      setShowEmptyConfirmModal(false);
      setSelectedIds([]);
      showToast('Recycle Bin emptied.');
    } catch (err: any) {
      setShowEmptyConfirmModal(false);
      showToast(String(err?.message || 'Could not empty Recycle Bin.'));
    }
  };

  const getEntityIcon = (type: RecycleEntityType) => {
    switch (type) {
      case 'item':
        return <Package className="w-4 h-4 text-emerald-600" />;
      case 'site':
        return <Building className="w-4 h-4 text-blue-600" />;
      case 'user':
        return <Users className="w-4 h-4 text-purple-600" />;
      case 'team':
        return <Users2 className="w-4 h-4 text-amber-600" />;
      case 'project':
        return <FolderKanban className="w-4 h-4 text-indigo-600" />;
    }
  };

  const getEntityBadge = (type: RecycleEntityType) => {
    switch (type) {
      case 'item':
        return <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200 uppercase">Item</span>;
      case 'site':
        return <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-blue-50 text-blue-700 border border-blue-200 uppercase">Site Branch</span>;
      case 'user':
        return <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-purple-50 text-purple-700 border border-purple-200 uppercase">User</span>;
      case 'team':
        return <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-amber-50 text-amber-700 border border-amber-200 uppercase">Field Team</span>;
      case 'project':
        return <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-indigo-50 text-indigo-700 border border-indigo-200 uppercase">Project</span>;
    }
  };

  return (
    <div className="space-y-6">
      {/* Toast */}
      {toastMessage && (
        <div className="bg-emerald-800 text-white px-4 py-2.5 rounded-lg text-xs font-medium flex items-center gap-2 shadow-md">
          <CheckCircle2 className="w-4 h-4 text-emerald-300" />
          <span>{toastMessage}</span>
        </div>
      )}

      {/* Header */}
      <div className="relative bg-gradient-to-r from-slate-900 via-emerald-950 to-slate-900 text-white rounded-2xl p-6 sm:p-7 border border-slate-800 shadow-sm overflow-hidden">
        <div className="absolute top-0 right-0 -mt-8 -mr-8 w-64 h-64 rounded-full bg-emerald-500/10 blur-3xl pointer-events-none" />
        <div className="absolute bottom-0 left-1/3 -mb-8 w-64 h-64 rounded-full bg-indigo-500/10 blur-3xl pointer-events-none" />

        <div className="relative z-10 flex flex-col lg:flex-row items-start lg:items-center justify-between gap-5">
          <div className="space-y-1.5 max-w-2xl">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-500/15 text-emerald-300 border border-emerald-500/30 text-[11px] font-bold tracking-wider uppercase">
              <span>Data Safety & Recovery</span>
              <span aria-hidden="true" className="text-emerald-400/50">·</span>
              <span className="text-emerald-200">Soft Delete Quarantine</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight">
              Recycle Bin & Data Restoration
            </h1>
            <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
              Deleted items, sites, users, and teams are safely preserved here. Restoring an entity reinstates it into active master lists with all historical stock balances and transaction records completely intact.
            </p>
          </div>

          {/* Global Empty Trash Button */}
          {recycleBinCount > 0 && (
            <button
              onClick={() => setShowEmptyConfirmModal(true)}
              className="px-4 py-2.5 bg-rose-500/20 hover:bg-rose-500/30 text-rose-200 border border-rose-400/40 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-colors shadow-sm shrink-0 cursor-pointer"
            >
              <Flame className="w-4 h-4 text-rose-300" />
              <span>Empty Recycle Bin</span>
            </button>
          )}
        </div>
      </div>

      {/* Notice Card */}
      <div className="bg-amber-50 border border-amber-200 rounded-xl p-4 flex items-start gap-3">
        <ShieldAlert className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
        <div className="text-xs text-amber-900 leading-relaxed">
          <strong>Safe Soft Delete Protection:</strong> Deleting an entity from Master Registrations does not destroy audit trails or warehouse records. You can select records below to <strong>Restore</strong> them immediately, or perform a <strong>Permanent Delete</strong> if you are certain they are no longer needed.
        </div>
      </div>

      {/* Filters and Search Bar */}
      <div className="bg-white p-3.5 rounded-xl border border-slate-200 flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2 py-0.5">
          {[
            { id: 'all', label: 'All', tone: 'theme' as const, icon: Layers, badge: recycleBinCount },
            { id: 'item', label: 'Items', tone: 'emerald' as const, icon: Package },
            { id: 'site', label: 'Sites', tone: 'sky' as const, icon: Building },
            { id: 'user', label: 'Users', tone: 'indigo' as const, icon: Users },
            { id: 'team', label: 'Teams', tone: 'amber' as const, icon: Users2 },
            { id: 'project', label: 'Projects', tone: 'purple' as const, icon: FolderKanban },
          ].map((tab) => (
            <RibbonButton
              key={tab.id}
              size="sm"
              tone={tab.tone}
              icon={tab.icon}
              active={filterType === tab.id}
              badge={'badge' in tab ? tab.badge : undefined}
              onClick={() => setFilterType(tab.id)}
            >
              {tab.label}
            </RibbonButton>
          ))}
        </div>

        <div className="flex items-center gap-2">
          <div className="relative flex-1 sm:w-64">
            <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              placeholder="Search deleted records..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-8 pr-3 py-1.5 border border-slate-200 rounded-lg text-xs focus:ring-1 focus:ring-slate-900 focus:outline-none"
            />
          </div>

          {/* Bulk Actions Toolbar */}
          {selectedIds.length > 0 && (
            <div className="flex items-center gap-1.5">
              <button
                onClick={handleBulkRestore}
                className="px-2.5 py-1.5 bg-emerald-700 hover:bg-emerald-800 text-white rounded-lg text-xs font-semibold flex items-center gap-1 shadow-xs transition-colors"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Restore ({selectedIds.length})</span>
              </button>
              <button
                onClick={handleBulkPermanentDelete}
                className="px-2.5 py-1.5 bg-rose-600 hover:bg-rose-700 text-white rounded-lg text-xs font-semibold flex items-center gap-1 shadow-xs transition-colors"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Purge ({selectedIds.length})</span>
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Recycle Bin Table */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead className="bg-slate-50 text-slate-700 font-semibold border-b border-slate-200">
              <tr>
                <th className="py-3 px-3 w-8">
                  <input
                    type="checkbox"
                    checked={filteredItems.length > 0 && selectedIds.length === filteredItems.length}
                    onChange={handleSelectAll}
                    className="rounded border-slate-300 text-slate-900 focus:ring-slate-900"
                  />
                </th>
                <th className="py-3 px-3">Entity Type</th>
                <th className="py-3 px-4">Record Title & Identifier</th>
                <th className="py-3 px-3">Context / Metadata</th>
                <th className="py-3 px-3">Deleted Date</th>
                <th className="py-3 px-3">Deleted By</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredItems.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-16 text-center text-slate-400">
                    <Trash2 className="w-8 h-8 mx-auto text-slate-300 mb-2" />
                    <div>Recycle Bin is currently empty.</div>
                    <div className="text-[11px] text-slate-400 mt-0.5">No soft-deleted records in quarantine.</div>
                  </td>
                </tr>
              ) : (
                recyclePagination.paginatedItems.map((item) => {
                  const isChecked = selectedIds.includes(item.id);
                  const isTeamLocked = item.type === 'team' && !isCentralAdmin;

                  return (
                    <tr key={`${item.type}-${item.id}`} className={`hover:bg-slate-50/70 transition-colors ${isChecked ? 'bg-slate-50' : ''}`}>
                      <td className="py-3 px-3 ledger-stripe-rose">
                        <input
                          type="checkbox"
                          checked={isChecked}
                          disabled={isTeamLocked}
                          onChange={() => handleToggleSelect(item.id)}
                          className="rounded border-slate-300 text-slate-900 focus:ring-slate-900 disabled:opacity-40 disabled:cursor-not-allowed"
                        />
                      </td>
                      <td className="py-3 px-3 whitespace-nowrap">
                        <div className="flex items-center gap-1.5">
                          {getEntityIcon(item.type)}
                          {getEntityBadge(item.type)}
                        </div>
                      </td>
                      <td className="py-3 px-4">
                        <div className="font-bold text-slate-900 text-sm">{item.title}</div>
                      </td>
                      <td className="py-3 px-3 text-slate-600">
                        {item.subtitle}
                      </td>
                      <td className="py-3 px-3 text-slate-600 whitespace-nowrap font-mono text-[11px]">
                        {formatDateTime(item.deletedAt)}
                      </td>
                      <td className="py-3 px-3 text-slate-700 whitespace-nowrap font-medium">
                        {item.deletedBy}
                      </td>
                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        {isTeamLocked ? (
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-slate-100 text-slate-600 border border-slate-200 text-[11px] font-semibold">
                            <Lock className="w-3 h-3 text-slate-500" />
                            <span>Main Admin Only</span>
                          </span>
                        ) : (
                          <div className="flex items-center justify-end gap-1.5">
                            <button
                              onClick={() => handleSingleRestore(item)}
                              className="px-2.5 py-1 rounded bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200 text-xs font-semibold flex items-center gap-1 transition-colors"
                              title="Restore back to active master list"
                            >
                              <RotateCcw className="w-3 h-3 text-emerald-700" />
                              <span>Restore</span>
                            </button>
                            <button
                              onClick={() => handleSinglePermanentDelete(item)}
                              className="px-2 py-1 rounded hover:bg-rose-50 text-slate-400 hover:text-rose-600 text-xs transition-colors"
                              title="Permanently Delete (Irreversible)"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
        <TablePaginationBar
          currentPage={recyclePagination.currentPage}
          totalPages={recyclePagination.totalPages}
          totalItems={recyclePagination.totalItems}
          pageSize={recyclePagination.pageSize}
          startIndex={recyclePagination.startIndex}
          endIndex={recyclePagination.endIndex}
          onPageChange={recyclePagination.setCurrentPage}
          onPageSizeChange={recyclePagination.setPageSize}
          itemLabel="archived records"
        />
      </div>

      {/* Confirmation Modal for Emptying Entire Recycle Bin */}
      <ConfirmModal
        isOpen={showEmptyConfirmModal}
        title="Empty Recycle Bin?"
        message={`Are you sure you want to permanently delete all ${recycleBinCount} record(s) in the Recycle Bin? Once emptied, these items cannot be restored.`}
        confirmLabel="Permanently Empty All"
        isDestructive={true}
        onConfirm={handleConfirmEmptyTrash}
        onClose={() => setShowEmptyConfirmModal(false)}
      />

      {/* Confirmation Modal for Permanent Purging */}
      <ConfirmModal
        isOpen={confirmModal.isOpen}
        title={confirmModal.title}
        message={confirmModal.message}
        confirmLabel={confirmModal.confirmLabel}
        onConfirm={confirmModal.onConfirm}
        onClose={() => setConfirmModal((prev) => ({ ...prev, isOpen: false }))}
      />
    </div>
  );
};
