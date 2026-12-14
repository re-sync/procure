import React from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';

const pagerButton =
  'inline-flex h-10 cursor-pointer items-center justify-center gap-1 rounded-[10px] border border-line bg-card px-3 text-xs font-semibold text-ink transition hover:bg-line focus-visible:outline focus-visible:outline-2 focus-visible:outline-ink disabled:cursor-not-allowed disabled:opacity-45 disabled:hover:bg-card sm:h-[34px]';

export default function Pagination({ page, totalPages, totalItems, onPageChange }) {
  if (totalPages <= 1) return null;

  return (
    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pt-3 border-t border-line text-xs text-muted">
      <span>
        Halaman <strong className="text-ink">{page}</strong> dari{' '}
        <strong className="text-ink">{totalPages}</strong> ({totalItems} pasangan menu)
      </span>

      <div className="flex items-center space-x-2">
        <button type="button" disabled={page <= 1} onClick={() => onPageChange(page - 1)} className={pagerButton}>
          <ChevronLeft className="w-3.5 h-3.5" />
          <span>Sebelumnya</span>
        </button>
        <button type="button" disabled={page >= totalPages} onClick={() => onPageChange(page + 1)} className={pagerButton}>
          <span>Berikutnya</span>
          <ChevronRight className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );
}
