import type { PageItem } from '@/hooks/usePagination';

export function Pagination({ page, totalPages, items, onChange }: {
  page: number; totalPages: number; items: PageItem[]; onChange: (page: number) => void;
}) {
  if (totalPages <= 1) return null;
  const buttonClass = 'min-h-11 min-w-11 rounded-card border border-divider px-2.5 py-1 text-sm font-bold disabled:opacity-50 aria-[current=page]:border-accent aria-[current=page]:bg-accent aria-[current=page]:text-white';
  return <nav className="pagination mt-8 flex flex-wrap items-center justify-center gap-1" aria-label="Search result pages">
    <button className={buttonClass} type="button" disabled={page === 1} onClick={() => onChange(page - 1)}>Previous</button>
    {items.map((item, index) => item === 'ellipsis'
      ? <span aria-hidden="true" className="pagination-ellipsis inline-grid min-w-8 place-items-center" key={`ellipsis-${index}`}>…</span>
      : <button className={buttonClass} key={item} type="button" aria-label={`Page ${item}`}
        aria-current={item === page ? 'page' : undefined} onClick={() => onChange(item)}>{item}</button>)}
    <button className={buttonClass} type="button" disabled={page === totalPages} onClick={() => onChange(page + 1)}>Next</button>
  </nav>;
}
