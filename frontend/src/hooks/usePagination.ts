export const PAGE_SIZE = 8;
export type PageItem = number | 'ellipsis';

export function pageRange(current: number, total: number): PageItem[] {
  if (total <= 0) return [];
  const page = Math.min(Math.max(current, 1), total);
  const pages = new Set([1, total]);
  for (let n = Math.max(1, page - 1); n <= Math.min(total, page + 1); n++) pages.add(n);
  const sorted = [...pages].sort((a, b) => a - b);
  const result: PageItem[] = [];
  sorted.forEach((value, index) => {
    const previous = sorted[index - 1];
    if (previous !== undefined) {
      if (value - previous === 2) result.push(previous + 1);
      else if (value - previous > 2) result.push('ellipsis');
    }
    result.push(value);
  });
  return result;
}

export function getPagination(total: number, rawPage: string | null, pageSize = PAGE_SIZE) {
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const requested = rawPage && /^[1-9]\d*$/.test(rawPage) ? Number(rawPage) : 1;
  const page = Number.isSafeInteger(requested) ? Math.min(requested, totalPages) : 1;
  const start = total ? (page - 1) * pageSize + 1 : 0;
  const end = Math.min(page * pageSize, total);
  return { page, totalPages, start, end, items: pageRange(page, totalPages) };
}

export function usePagination(total: number, rawPage: string | null, pageSize = PAGE_SIZE) {
  return getPagination(total, rawPage, pageSize);
}
