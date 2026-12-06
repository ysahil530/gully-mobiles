import { products } from './data';
import { defaultSearch, parsePriceRange, searchProducts } from './search';

describe('offline product search', () => {
  it('matches names, brands, specification values and all query terms', () => {
    expect(searchProducts(products, { ...defaultSearch, query: 'Nivaanq Nazar Pro' }).map((p) => p.id)).toEqual(['ph-08']);
    expect(searchProducts(products, { ...defaultSearch, query: 'Taarq T6' }).map((p) => p.id)).toEqual(['ph-06']);
    expect(searchProducts(products, { ...defaultSearch, query: 'nothing matches here' })).toEqual([]);
  });
  it('understands cheap and camera-phone requests in Hinglish and Hindi', () => {
    const cheap = searchProducts(products, { ...defaultSearch, query: 'sasta phone chahiye' });
    expect(cheap[0]?.id).toBe('ph-01');
    expect(cheap.every((product) => product.category === 'phones')).toBe(true);
    const hinglish = searchProducts(products, { ...defaultSearch, query: 'camera wala phone' });
    const hindi = searchProducts(products, { ...defaultSearch, query: 'कैमरा वाला फोन चाहिए' });
    expect(hinglish.length).toBe(14);
    expect(hindi.map((product) => product.id)).toEqual(hinglish.map((product) => product.id));
    expect(searchProducts(products, { ...defaultSearch, query: 'सस्ता मोबाइल' })[0]?.id).toBe('ph-01');
    expect(searchProducts(products, { ...defaultSearch, query: 'earphones' })[0]?.id).toBe('acc-01');
  });
  it('applies category, brand and inclusive price filters before sorting', () => {
    const filtered = searchProducts(products, {
      ...defaultSearch, category: 'phones', brand: 'Aarvya', minPrice: 13999, maxPrice: 23999, sort: 'price-desc',
    });
    expect(filtered.map((product) => product.id)).toEqual(['ph-06', 'ph-03']);
    const asc = searchProducts(products, { ...defaultSearch, category: 'cameras', sort: 'price-asc' });
    expect(asc[0]?.id).toBe('cam-05');
    const rating = searchProducts(products, { ...defaultSearch, category: 'phones', sort: 'rating' });
    expect(rating[0]?.id).toBe('ph-13');
    expect(products[0]?.id).toBe('ph-01'); // Sorting never mutates the source JSON.
  });
});

describe('price range input', () => {
  it('parses optional and inclusive prices', () => {
    expect(parsePriceRange('', '')).toEqual({ minPrice: null, maxPrice: null, error: '' });
    expect(parsePriceRange(' 100 ', '200')).toEqual({ minPrice: 100, maxPrice: 200, error: '' });
  });
  it.each([['-1', ''], ['', '-1'], ['cat', ''], ['', 'Infinity'], ['200', '100']])(
    'rejects invalid bounds %s to %s', (min, max) => {
      expect(parsePriceRange(min, max).error).not.toBe('');
    },
  );
});
