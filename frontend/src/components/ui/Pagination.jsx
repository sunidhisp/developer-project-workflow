import { ChevronLeft, ChevronRight } from './Icons';

/** Works with the Page wrapper: { page, totalPages, totalElements }. */
export default function Pagination({ page, totalPages, totalElements, onChange }) {
  if (!totalPages || totalPages <= 1) {
    return totalElements != null ? <p className="mt-3 text-xs text-ink-soft">{totalElements} total</p> : null;
  }
  return (
    <nav className="mt-4 flex items-center justify-between gap-2 text-sm" aria-label="Pagination">
      <p className="text-ink-soft">Page {page + 1} of {totalPages}, {totalElements} total</p>
      <div className="flex gap-1">
        <button type="button" className="btn-secondary btn-sm" disabled={page === 0} onClick={() => onChange(page - 1)}>
          <ChevronLeft size={14} /> Previous
        </button>
        <button type="button" className="btn-secondary btn-sm" disabled={page >= totalPages - 1} onClick={() => onChange(page + 1)}>
          Next <ChevronRight size={14} />
        </button>
      </div>
    </nav>
  );
}
