import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, ChevronsLeft, ChevronsRight } from 'lucide-react';

export const DEFAULT_PAGE_SIZE = 20;

export interface PaginationState<T> {
  paginatedItems: T[];
  currentPage: number;
  setCurrentPage: React.Dispatch<React.SetStateAction<number>>;
  pageSize: number;
  setPageSize: (size: number) => void;
  totalItems: number;
  totalPages: number;
  startIndex: number;
  endIndex: number;
}

export function usePagination<T>(
  items: T[],
  defaultPageSize: number = DEFAULT_PAGE_SIZE,
  resetKey?: unknown
): PaginationState<T> {
  const [currentPage, setCurrentPage] = useState<number>(1);
  const [pageSize, setPageSizeState] = useState<number>(defaultPageSize);
  const prevResetKeyRef = useRef<unknown>(resetKey);

  useEffect(() => {
    if (prevResetKeyRef.current !== resetKey) {
      prevResetKeyRef.current = resetKey;
      setCurrentPage(1);
    }
  }, [resetKey]);

  const totalItems = items.length;
  const totalPages = Math.max(1, Math.ceil(totalItems / pageSize));
  const safePage = Math.min(Math.max(1, currentPage), totalPages);
  const startIndex = totalItems === 0 ? 0 : (safePage - 1) * pageSize;
  const endIndex = Math.min(totalItems, safePage * pageSize);

  const paginatedItems = useMemo(
    () => items.slice(startIndex, endIndex),
    [items, startIndex, endIndex]
  );

  const setPageSize = (nextSize: number) => {
    setPageSizeState(nextSize);
    setCurrentPage(1);
  };

  return {
    paginatedItems,
    currentPage: safePage,
    setCurrentPage,
    pageSize,
    setPageSize,
    totalItems,
    totalPages,
    startIndex,
    endIndex,
  };
}

interface TablePaginationBarProps<T = unknown> {
  pagination?: PaginationState<T>;
  currentPage?: number;
  totalPages?: number;
  totalItems?: number;
  pageSize?: number;
  startIndex?: number;
  endIndex?: number;
  onPageChange?: (page: number) => void;
  onPageSizeChange?: (size: number) => void;
  itemLabel?: string;
  className?: string;
  pageSizeOptions?: number[];
}

export function TablePaginationBar<T = unknown>({
  pagination,
  currentPage,
  totalPages,
  totalItems,
  pageSize,
  startIndex,
  endIndex,
  onPageChange,
  onPageSizeChange,
  itemLabel = 'rows',
  className = '',
  pageSizeOptions = [20, 50, 100],
}: TablePaginationBarProps<T>) {
  const resolvedCurrentPage = pagination ? pagination.currentPage : (currentPage ?? 1);
  const resolvedTotalPages = pagination ? pagination.totalPages : (totalPages ?? 1);
  const resolvedTotalItems = pagination ? pagination.totalItems : (totalItems ?? 0);
  const resolvedPageSize = pagination ? pagination.pageSize : (pageSize ?? DEFAULT_PAGE_SIZE);
  const resolvedStartIndex = pagination ? pagination.startIndex : (startIndex ?? 0);
  const resolvedEndIndex = pagination ? pagination.endIndex : (endIndex ?? 0);
  const handlePageChange = pagination ? pagination.setCurrentPage : onPageChange;
  const handlePageSizeChange = pagination ? pagination.setPageSize : onPageSizeChange;

  const pageNumbers = useMemo<(number | 'ellipsis')[]>(() => {
    if (resolvedTotalPages <= 7) {
      return Array.from({ length: resolvedTotalPages }, (_, i) => i + 1);
    }
    const pages: (number | 'ellipsis')[] = [1];
    const left = Math.max(2, resolvedCurrentPage - 1);
    const right = Math.min(resolvedTotalPages - 1, resolvedCurrentPage + 1);

    if (left > 2) pages.push('ellipsis');
    for (let p = left; p <= right; p++) {
      pages.push(p);
    }
    if (right < resolvedTotalPages - 1) pages.push('ellipsis');
    pages.push(resolvedTotalPages);
    return pages;
  }, [resolvedCurrentPage, resolvedTotalPages]);

  if (resolvedTotalItems === 0) return null;

  const showSizeSelect =
    Boolean(handlePageSizeChange) &&
    (resolvedTotalItems > pageSizeOptions[0] || resolvedPageSize !== pageSizeOptions[0]);

  return (
    <div
      className={`pagination-bar no-print flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 px-4 py-2.5 bg-slate-50/90 dark:bg-slate-800/50 border-t border-slate-200 dark:border-slate-800 text-xs text-slate-600 dark:text-slate-300 ${className}`}
    >
      {/* Left: Range Count & Optional Rows Per Page */}
      <div className="flex flex-wrap items-center gap-3">
        <span className="font-medium tabular-nums">
          Showing{' '}
          <strong className="font-mono font-bold text-slate-900 dark:text-white">
            {resolvedStartIndex + 1}–{resolvedEndIndex}
          </strong>{' '}
          of{' '}
          <strong className="font-mono font-bold text-slate-900 dark:text-white">
            {resolvedTotalItems}
          </strong>{' '}
          {itemLabel}
        </span>

        {showSizeSelect && handlePageSizeChange && (
          <label className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-slate-500 dark:text-slate-400">
            <span>Rows:</span>
            <select
              value={resolvedPageSize}
              onChange={(e) => handlePageSizeChange(Number(e.target.value))}
              className="px-2 py-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-200 font-mono font-bold text-[11px] focus:outline-none focus:ring-1 focus:ring-emerald-500 cursor-pointer"
            >
              {pageSizeOptions.map((opt) => (
                <option key={opt} value={opt}>
                  {opt} / page
                </option>
              ))}
            </select>
          </label>
        )}
      </div>

      {/* Right: Page Controls */}
      {resolvedTotalPages > 1 && handlePageChange && (
        <div className="flex flex-wrap items-center gap-1">
          <button
            type="button"
            onClick={() => handlePageChange(1)}
            disabled={resolvedCurrentPage <= 1}
            className="hidden sm:inline-flex items-center justify-center w-7 h-7 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-40 disabled:pointer-events-none transition-colors cursor-pointer"
            title="First Page"
          >
            <ChevronsLeft className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => handlePageChange(Math.max(1, resolvedCurrentPage - 1))}
            disabled={resolvedCurrentPage <= 1}
            className="inline-flex items-center gap-1 px-2.5 h-7 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 font-semibold disabled:opacity-40 disabled:pointer-events-none transition-colors cursor-pointer"
            title="Previous Page"
          >
            <ChevronLeft className="w-3.5 h-3.5" />
            <span>Prev</span>
          </button>

          <div className="flex items-center gap-1">
            {pageNumbers.map((pageNum, idx) =>
              pageNum === 'ellipsis' ? (
                <span
                  key={`ellipsis-${idx}`}
                  className="px-1.5 text-slate-400 font-mono select-none"
                >
                  …
                </span>
              ) : (
                <button
                  key={pageNum}
                  type="button"
                  onClick={() => handlePageChange(pageNum)}
                  className={`min-w-[28px] h-7 px-2 rounded-lg font-mono font-bold text-[11px] transition-colors cursor-pointer border ${
                    pageNum === resolvedCurrentPage
                      ? 'bg-slate-900 dark:bg-emerald-600 text-white border-slate-900 dark:border-emerald-600 shadow-2xs'
                      : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800'
                  }`}
                >
                  {pageNum}
                </button>
              )
            )}
          </div>

          <button
            type="button"
            onClick={() => handlePageChange(Math.min(resolvedTotalPages, resolvedCurrentPage + 1))}
            disabled={resolvedCurrentPage >= resolvedTotalPages}
            className="inline-flex items-center gap-1 px-2.5 h-7 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 font-semibold disabled:opacity-40 disabled:pointer-events-none transition-colors cursor-pointer"
            title="Next Page"
          >
            <span>Next</span>
            <ChevronRight className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => handlePageChange(resolvedTotalPages)}
            disabled={resolvedCurrentPage >= resolvedTotalPages}
            className="hidden sm:inline-flex items-center justify-center w-7 h-7 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-40 disabled:pointer-events-none transition-colors cursor-pointer"
            title="Last Page"
          >
            <ChevronsRight className="w-3.5 h-3.5" />
          </button>
        </div>
      )}
    </div>
  );
}
