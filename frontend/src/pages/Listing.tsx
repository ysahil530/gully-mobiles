import { startTransition, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Icon } from '@/components/Icon';
import { ProductCard } from '@/components/ProductCard';
import { useDebouncedValue, usePageMeta } from '@/hooks/useUI';
import { products } from '@/lib/data';
import { parsePriceRange, searchProducts } from '@/lib/search';
import type { Category, SortOrder } from '@/lib/search';

const categories = ['phones', 'cameras', 'accessories'] as const;
const names: Record<Category, string> = { all: 'All the good stuff', phones: 'Phones', cameras: 'Cameras', accessories: 'Accessories' };

export default function Listing({ openAssistant }: { openAssistant: (query: string) => void }) {
  const [params] = useSearchParams();
  const requested = params.get('category');
  const initialCategory: Category = categories.find((category) => category === requested) ?? 'all';
  const [category, setCategory] = useState<Category>(initialCategory);
  const [query, setQuery] = useState(params.get('q') ?? '');
  const [brand, setBrand] = useState('');
  const [minimum, setMinimum] = useState('');
  const [maximum, setMaximum] = useState('');
  const [sort, setSort] = useState<SortOrder>('relevance');
  const debouncedQuery = useDebouncedValue(query, 220);
  const range = parsePriceRange(minimum, maximum);
  const results = searchProducts(products, { query: debouncedQuery, category, brand, minPrice: range.minPrice, maxPrice: range.maxPrice, sort });
  const brands = Array.from(new Set(products.map((product) => product.brand))).sort();
  usePageMeta(category === 'all' ? 'Shop gadgets' : `Shop ${names[category]}`, 'Browse fictional phones, cameras and accessories. Filter by price, brand and more.');
  function reset() {
    // Resetting can mount all 24 cards; let the pressed control paint first.
    startTransition(() => {
      setCategory('all'); setBrand(''); setMinimum(''); setMaximum(''); setQuery(''); setSort('relevance');
    });
  }
  return <div className="page-width listing-page">
    <div className="listing-intro">
      <p className="section-kicker">COME ON IN <span aria-hidden="true">✳</span></p>
      <h1>{names[category]}<span className="accent-dot">.</span></h1>
      <p>Thoughtfully picked, wonderfully fictional. Find the tech that feels like you.</p>
    </div>
    <div className="shop-layout">
      <aside className="filters-panel" aria-labelledby="filters-heading">
        <div className="filter-heading"><h2 id="filters-heading"><Icon name="filter" size={18} /> Filters</h2><button type="button" onClick={reset}>Clear all</button></div>
        <div className="filter-controls">
          <div className="filter-field filter-search"><label htmlFor="shop-search">Search products</label>
            <div className="input-icon"><Icon name="search" size={18} /><input id="shop-search" type="search" value={query}
              onChange={(event) => setQuery(event.target.value)} placeholder="Name, brand or specs" /></div></div>
          <div className="filter-field"><label htmlFor="category">Category</label>
            <select id="category" value={category} onChange={(event) => setCategory(event.target.value as Category)}>
              <option value="all">All categories</option><option value="phones">Phones</option><option value="cameras">Cameras</option><option value="accessories">Accessories</option>
            </select></div>
          <div className="filter-field"><label htmlFor="brand">Brand</label>
            <select id="brand" value={brand} onChange={(event) => setBrand(event.target.value)}>
              <option value="">All brands</option>{brands.map((name) => <option key={name} value={name}>{name}</option>)}
            </select></div>
          <fieldset className="filter-field price-filter"><legend>Price range <span>(₹)</span></legend>
            <div className="price-inputs"><label><span className="sr-only">Minimum price in rupees</span><input type="number" min="0" inputMode="numeric" placeholder="Min"
              value={minimum} onChange={(event) => setMinimum(event.target.value)} aria-invalid={Boolean(range.error)} aria-describedby={range.error ? 'price-error' : undefined} /></label>
              <span aria-hidden="true">—</span><label><span className="sr-only">Maximum price in rupees</span><input type="number" min="0" inputMode="numeric" placeholder="Max"
                value={maximum} onChange={(event) => setMaximum(event.target.value)} aria-invalid={Boolean(range.error)} aria-describedby={range.error ? 'price-error' : undefined} /></label></div>
            {range.error && <p id="price-error" className="field-error">{range.error}</p>}
          </fieldset>
        </div>
        <div className="filter-note"><Icon name="sparkle" size={18} /><p>Need a little guidance?<br /><strong>Our AI advisor is coming soon.</strong></p></div>
      </aside>
      <section className="listing-results" aria-labelledby="results-heading">
        <div className="results-bar"><h2 id="results-heading" aria-live="polite">{results.length} {results.length === 1 ? 'good find' : 'good finds'}</h2>
          <div className="sort-control"><label htmlFor="sort">Sort by</label><select id="sort" value={sort} onChange={(event) => setSort(event.target.value as SortOrder)}>
            <option value="relevance">Featured</option><option value="price-asc">Price: low to high</option><option value="price-desc">Price: high to low</option><option value="rating">Top rated</option>
          </select></div></div>
        {results.length > 0 ? <ul className="product-grid listing-grid">{results.map((product, index) => <ProductCard product={product} key={product.id} index={index} />)}</ul> :
          <div className="empty-results"><span className="empty-icon"><Icon name="search" size={30} /></span><h3>No good finds just yet.</h3>
            <p>Try a different search or loosen your filters. There’s something here for you.</p><button className="button button-dark" type="button" onClick={reset}>Clear filters <Icon name="arrow" /></button></div>}
        {debouncedQuery.trim() && results.length <= 2 && <div className="ask-handoff">
          <span className="ask-icon"><Icon name="sparkle" size={23} /></span><div><h3>Need a little more help?</h3><p>Save your exact search for our upcoming AI advisor.</p></div>
          <button className="button button-dark" type="button" onClick={() => openAssistant(debouncedQuery)}>Ask AI <Icon name="arrow" size={18} /></button>
        </div>}
      </section>
    </div>
  </div>;
}
