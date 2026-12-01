import React from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import type { PaginationMeta } from '../../types/api';

interface PaginationProps {
  meta?: PaginationMeta;
  onPageChange: (page: number) => void;
}

export const Pagination: React.FC<PaginationProps> = ({ meta, onPageChange }) => {
  if (!meta || meta.last_page <= 1) return null;

  return (
    <div className="mt-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-cream-200 bg-cream-50 px-4 py-3 text-xs text-sage-700">
      <span>
        Halaman <strong>{meta.current_page}</strong> dari <strong>{meta.last_page}</strong> · Total{' '}
        <strong>{meta.total}</strong> data
      </span>
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={() => onPageChange(meta.current_page - 1)}
          disabled={meta.current_page <= 1}
          className="inline-flex items-center gap-1 rounded-full border border-cream-300 bg-white px-3 py-1.5 font-semibold text-sage-800 transition-colors hover:bg-sage-50 disabled:opacity-40"
        >
          <ChevronLeft className="h-3.5 w-3.5" />
          Sebelumnya
        </button>
        <button
          type="button"
          onClick={() => onPageChange(meta.current_page + 1)}
          disabled={meta.current_page >= meta.last_page}
          className="inline-flex items-center gap-1 rounded-full border border-cream-300 bg-white px-3 py-1.5 font-semibold text-sage-800 transition-colors hover:bg-sage-50 disabled:opacity-40"
        >
          Berikutnya
          <ChevronRight className="h-3.5 w-3.5" />
        </button>
      </div>
    </div>
  );
};
