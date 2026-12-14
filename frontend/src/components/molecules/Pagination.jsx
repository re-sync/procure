import React from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import Button from '../atoms/Button.jsx';

export default function Pagination({ page, totalPages, totalItems, onPageChange }) {
  if (totalPages <= 1) return null;

  return (
    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pt-3 border-t border-line text-xs text-muted">
      <span>
        Halaman <strong className="text-ink">{page}</strong> dari{' '}
        <strong className="text-ink">{totalPages}</strong> ({totalItems} pasangan menu)
      </span>

      <div className="flex items-center space-x-2">
        <Button
          variant="secondary"
          disabled={page <= 1}
          onClick={() => onPageChange(page - 1)}
          className="min-h-[40px] sm:min-h-0 px-3 py-1.5 text-xs"
        >
          <ChevronLeft className="w-3.5 h-3.5" />
          <span>Sebelumnya</span>
        </Button>
        <Button
          variant="secondary"
          disabled={page >= totalPages}
          onClick={() => onPageChange(page + 1)}
          className="min-h-[40px] sm:min-h-0 px-3 py-1.5 text-xs"
        >
          <span>Berikutnya</span>
          <ChevronRight className="w-3.5 h-3.5" />
        </Button>
      </div>
    </div>
  );
}
