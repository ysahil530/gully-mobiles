import type { Product } from '@/lib/schemas';

export type Category = Product['category'] | 'all';
export type SortOrder = 'relevance' | 'price-asc' | 'price-desc' | 'rating';

export interface SearchOptions {
  query: string;
  category: Category;
  brand: string;
  minPrice: number | null;
  maxPrice: number | null;
  sort: SortOrder;
}

export const defaultSearch: SearchOptions = {
  query: '', category: 'all', brand: '', minPrice: null, maxPrice: null, sort: 'relevance',
};

function normalise(value: string): string {
  return value.normalize('NFKC').toLocaleLowerCase('en-IN').replace(/[^\p{L}\p{M}\p{N}]+/gu, ' ').trim();
}

// These deliberately small intent translations keep search offline and explainable.
function searchIntent(query: string): { terms: string[]; cheap: boolean; phoneIntent: boolean } {
  let value = normalise(query);
  const cheap = /\b(sasta|sasti|budget|cheap|affordable)\b/u.test(value) || value.includes('सस्ता');
  value = value
    .replace(/\bcamera\s+wa?ala\b/gu, 'camera phone')
    .replace(/कैमरा\s+वाला/gu, 'camera phone')
    .replace(/\b(mobile|mobiles|phones)\b/gu, 'phone')
    .replace(/मोबाइल|फोन/gu, 'phone')
    .replace(/कैमरा/gu, 'camera')
    .replace(/\b(earphone|earphones|earbud)\b/gu, 'earbuds')
    .replace(/\b(sasta|sasti|budget|cheap|affordable|wala|waala|chahiye|under)\b/gu, ' ')
    .replace(/सस्ता|चाहिए/gu, ' ');
  const words = value.split(/\s+/u).filter(Boolean);
  const phoneIntent = words.includes('phone') && !words.includes('tripod') && !words.includes('clamp');
  return { terms: phoneIntent ? words.filter((word) => word !== 'phone') : words, cheap, phoneIntent };
}

function searchableText(product: Product): string {
  // Keys matter too: e.g. "camera" matches camera specifications on a phone.
  return normalise([
    product.brand, product.name, product.category, ...product.highlights,
    ...product.colors, JSON.stringify(product.specs),
  ].join(' '));
}

export function searchProducts(products: readonly Product[], options: SearchOptions): Product[] {
  const { terms, cheap, phoneIntent } = searchIntent(options.query);
  const found = products.filter((product) => {
    if (phoneIntent && product.category !== 'phones') return false;
    if (options.category !== 'all' && product.category !== options.category) return false;
    if (options.brand && product.brand !== options.brand) return false;
    if (options.minPrice !== null && product.price_inr < options.minPrice) return false;
    if (options.maxPrice !== null && product.price_inr > options.maxPrice) return false;
    const text = searchableText(product);
    return terms.every((term) => text.includes(term));
  });

  if (options.sort === 'price-asc' || (options.sort === 'relevance' && cheap)) {
    found.sort((a, b) => a.price_inr - b.price_inr || a.name.localeCompare(b.name));
  } else if (options.sort === 'price-desc') {
    found.sort((a, b) => b.price_inr - a.price_inr || a.name.localeCompare(b.name));
  } else if (options.sort === 'rating') {
    found.sort((a, b) => b.rating - a.rating || a.price_inr - b.price_inr);
  }
  return found;
}

export function parsePriceRange(minimum: string, maximum: string): {
  minPrice: number | null; maxPrice: number | null; error: string;
} {
  const parse = (value: string) => value.trim() === '' ? null : Number(value);
  const minPrice = parse(minimum);
  const maxPrice = parse(maximum);
  if ((minPrice !== null && (!Number.isFinite(minPrice) || minPrice < 0))
    || (maxPrice !== null && (!Number.isFinite(maxPrice) || maxPrice < 0))) {
    return { minPrice: null, maxPrice: null, error: 'Enter a valid, non-negative price.' };
  }
  if (minPrice !== null && maxPrice !== null && minPrice > maxPrice) {
    return { minPrice: null, maxPrice: null, error: 'Minimum price must not exceed maximum price.' };
  }
  return { minPrice, maxPrice, error: '' };
}
