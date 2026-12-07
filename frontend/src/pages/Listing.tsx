import { useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Icon } from '@/components/Icon';
import { ProductCard } from '@/components/ProductCard';
import { Pagination } from '@/components/Pagination';
import { PAGE_SIZE, usePagination } from '@/hooks/usePagination';
import { useDebouncedValue, usePageMeta } from '@/hooks/useUI';
import { products } from '@/lib/data';
import { parsePriceRange, searchProducts } from '@/lib/search';
import type { Category, SortOrder } from '@/lib/search';

const categories = ['phones', 'cameras', 'accessories'] as const;
const names: Record<Category, string> = { all: 'All the good stuff', phones: 'Phones', cameras: 'Cameras', accessories: 'Accessories' };

export default function Listing({ openAssistant }: { openAssistant: (query: string) => void }) {
  const [params, setParams] = useSearchParams();
  const requested = params.get('category');
  const category: Category = categories.find((value) => value === requested) ?? 'all';
  const query = params.get('q') ?? '';
  const brand = params.get('brand') ?? '';
  const minimum = params.get('min') ?? '';
  const maximum = params.get('max') ?? '';
  const rawSort = params.get('sort');
  const sort: SortOrder = (['price-asc', 'price-desc', 'rating'] as const).find((value) => value === rawSort) ?? 'relevance';
  const debouncedQuery = useDebouncedValue(query, 220);
  const range = parsePriceRange(minimum, maximum);
  const results = searchProducts(products, { query: debouncedQuery, category, brand, minPrice: range.minPrice, maxPrice: range.maxPrice, sort });
  const pagination = usePagination(results.length, params.get('page'));
  const heading = useRef<HTMLHeadingElement>(null);
  const pendingPageFocus = useRef(false);
  const [announcement, setAnnouncement] = useState('');
  const brands = Array.from(new Set(products.map((product) => product.brand))).sort();
  usePageMeta(category === 'all' ? 'Shop gadgets' : `Shop ${names[category]}`, 'Browse phones, cameras and accessories. Filter by price, brand and more.');
  function update(name: string, value: string, replace = false) {
    const next = new URLSearchParams(params);
    if (value && !(name === 'category' && value === 'all') && !(name === 'sort' && value === 'relevance')) next.set(name, value);
    else next.delete(name);
    next.delete('page');
    setParams(next, { replace });
  }
  function reset() {
    const next = new URLSearchParams(params);
    ['category', 'brand', 'min', 'max', 'q', 'sort', 'page'].forEach((key) => next.delete(key));
    setParams(next);
  }
  const rawPage = params.get('page');
  useEffect(() => {
    // Do not clamp a history-restored page against the previous query's results.
    if (!rawPage || query !== debouncedQuery) return;
    const canonical = pagination.page === 1 ? null : String(pagination.page);
    if (rawPage === canonical) return;
    const next = new URLSearchParams(params);
    if (canonical) next.set('page', canonical); else next.delete('page');
    setParams(next, { replace: true });
  }, [query, debouncedQuery, rawPage, pagination.page, params, setParams]);
  useEffect(() => {
    if (!pendingPageFocus.current) return;
    pendingPageFocus.current = false;
    heading.current?.scrollIntoView?.({ block: 'start', behavior: 'auto' });
    heading.current?.focus({ preventScroll: true });
  }, [pagination.page, pagination.totalPages, pagination.start, pagination.end, results.length]);
  function changePage(page: number) {
    if (page === pagination.page) return;
    pendingPageFocus.current = true;
    const start = (page - 1) * PAGE_SIZE + 1;
    const end = Math.min(page * PAGE_SIZE, results.length);
    setAnnouncement(`Page ${page} of ${pagination.totalPages}, showing ${start} to ${end} of ${results.length} results`);
    const next = new URLSearchParams(params);
    if (page === 1) next.delete('page'); else next.set('page', String(page));
    setParams(next);
  }
  return <div className="page-width listing-page pt-11 pb-20">
    <div className="listing-intro">
      <p className="section-kicker">THE CATALOGUE</p>
      <h1 className="mt-2.5 text-[clamp(37px,6vw,60px)] leading-[1.1] font-extrabold">{names[category]}<span className="accent-dot">.</span></h1>
      <p className="mt-3 text-[13px] leading-relaxed text-muted">Browse phones, cameras and accessories by price, brand or specification.</p>
    </div>
    <div className="shop-layout mt-8 grid gap-7 lg:grid-cols-[230px_minmax(0,1fr)]">
      <aside className="filters-panel self-start rounded-card border border-divider bg-white p-5" aria-labelledby="filters-heading">
        <div className="filter-heading mb-4 flex items-center justify-between gap-2"><h2 id="filters-heading" className="flex items-center gap-2 text-base font-extrabold"><Icon name="filter" size={18} /> Filters</h2><button className="text-button min-w-11 text-accent" type="button" onClick={reset}>Clear all</button></div>
        <div className="filter-controls grid grid-cols-2 gap-x-3 gap-y-4 sm:grid-cols-4 lg:grid-cols-1">
          <div className="filter-field filter-search col-span-full sm:col-span-2 lg:col-span-1"><label htmlFor="shop-search">Search products</label>
            <div className="input-icon relative"><Icon name="search" size={18} className="pointer-events-none absolute top-3 left-3 text-muted" /><input id="shop-search" type="search" value={query}
              onChange={(event) => update('q', event.target.value, true)} placeholder="Name, brand or specs" className="pl-10" autoComplete="off" /></div></div>
          <div className="filter-field"><label htmlFor="category">Category</label>
            <select id="category" value={category} onChange={(event) => update('category', event.target.value)}>
              <option value="all">All categories</option><option value="phones">Phones</option><option value="cameras">Cameras</option><option value="accessories">Accessories</option>
            </select></div>
          <div className="filter-field"><label htmlFor="brand">Brand</label>
            <select id="brand" value={brand} onChange={(event) => update('brand', event.target.value)}>
              <option value="">All brands</option>{brands.map((name) => <option key={name} value={name}>{name}</option>)}
            </select></div>
          <fieldset className="filter-field price-filter col-span-full border-0 p-0 sm:col-span-2 lg:col-span-1"><legend>Price range <span className="font-normal text-muted">(₹)</span></legend>
            <div className="price-inputs flex items-center gap-2 [&_label]:m-0 [&_label]:min-w-0 [&_label]:flex-1"><label><span className="sr-only">Minimum price in rupees</span><input type="number" min="0" inputMode="numeric" placeholder="Min"
              value={minimum} onChange={(event) => update('min', event.target.value, true)} aria-invalid={Boolean(range.error)} aria-describedby={range.error ? 'price-error' : undefined} /></label>
              <span aria-hidden="true">—</span><label><span className="sr-only">Maximum price in rupees</span><input type="number" min="0" inputMode="numeric" placeholder="Max"
                value={maximum} onChange={(event) => update('max', event.target.value, true)} aria-invalid={Boolean(range.error)} aria-describedby={range.error ? 'price-error' : undefined} /></label></div>
            {range.error && <p id="price-error" className="field-error mt-2">{range.error}</p>}
          </fieldset>
        </div>
        <div className="filter-note mt-6 hidden items-start gap-2 rounded-card bg-lime p-3 text-xs leading-relaxed text-muted lg:flex"><Icon name="sparkle" size={18} className="shrink-0 text-accent" /><p>Need a little guidance?<br /><strong>Ask our AI advisor.</strong></p></div>
      </aside>
      <section className="listing-results min-w-0" aria-labelledby="results-heading">
        <div className="results-bar mb-4 flex flex-wrap items-center justify-between gap-2.5"><h2 id="results-heading" className="text-sm font-extrabold" ref={heading} tabIndex={-1}>{results.length} {results.length === 1 ? 'good find' : 'good finds'}</h2>
          <div className="sort-control flex items-center gap-2 text-xs text-muted"><label htmlFor="sort">Sort by</label><select id="sort" className="min-h-11 max-w-[180px] rounded-card border border-divider bg-white p-2 text-xs font-bold text-ink" value={sort} onChange={(event) => update('sort', event.target.value)}>
            <option value="relevance">Featured</option><option value="price-asc">Price: low to high</option><option value="price-desc">Price: high to low</option><option value="rating">Top rated</option>
          </select></div></div>
        <p className="result-count mb-5 text-[13px] text-muted">Showing {pagination.start} to {pagination.end} of {results.length} results</p>
        <p className="sr-only" aria-live="polite" aria-atomic="true">{announcement}</p>
        {results.length > 0 ? <ul className="product-grid listing-grid grid grid-cols-2 gap-x-3 gap-y-7 sm:grid-cols-3 xl:grid-cols-4">{results.slice(pagination.start - 1, pagination.end).map((product, index) => <ProductCard product={product} key={product.id} index={index} />)}</ul> :
          <div className="empty-results grid justify-items-center rounded-card border border-dashed border-divider px-5 py-12 text-center"><span className="empty-icon grid size-14 place-items-center text-accent"><Icon name="search" size={30} /></span><h3 className="mt-4 text-xl font-extrabold">No matching products.</h3>
            <p className="mt-2 mb-5 max-w-[35ch] text-xs leading-relaxed text-muted">Try another search or clear your filters to browse the catalogue.</p><button className="button button-dark" type="button" onClick={reset}>Clear filters <Icon name="arrow" /></button></div>}
        {debouncedQuery.trim() && results.length <= 2 && <div className="ask-handoff mt-6 flex flex-wrap items-center gap-4 rounded-card bg-lime p-5">
          <span className="ask-icon grid size-14 shrink-0 place-items-center text-accent"><Icon name="sparkle" size={23} /></span><div className="min-w-[170px] flex-1"><h3 className="text-[17px] font-extrabold">Need a little more help?</h3><p className="mt-1 text-xs leading-relaxed text-muted">Ask our AI advisor using this exact search.</p></div>
          <button className="button button-dark" type="button" onClick={() => openAssistant(debouncedQuery)}>Ask AI <Icon name="arrow" size={18} /></button>
        </div>}
        <Pagination {...pagination} onChange={changePage} />
      </section>
    </div>
  </div>;
}
