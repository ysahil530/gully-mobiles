import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import knowledgeData from '../../../data/knowledge.json';
import { products } from './data';
import { productSchema, productsSchema, knowledgeSchema, knowledgeEntriesSchema } from './schemas';

const knowledge = knowledgeEntriesSchema.parse(knowledgeData);

describe('shared catalogue contract', () => {
  it('contains the exact category mix and original SVG assets', () => {
    expect(products).toHaveLength(24);
    expect(products.filter((p) => p.category === 'phones')).toHaveLength(14);
    expect(products.filter((p) => p.category === 'cameras')).toHaveLength(6);
    expect(products.filter((p) => p.category === 'accessories')).toHaveLength(4);
    for (const product of products) {
      expect(existsSync(resolve(process.cwd(), 'public', product.image.slice(1)))).toBe(true);
    }
  });
  it('has forty unique passages and valid product references', () => {
    expect(knowledge).toHaveLength(40);
    expect(new Set(knowledge.map((entry) => entry.id)).size).toBe(40);
    for (const entry of knowledge) {
      if (entry.product_id) expect(products.some((product) => product.id === entry.product_id)).toBe(true);
    }
  });
  it('rejects inconsistent offers and duplicate identifiers', () => {
    const product = products[0]!;
    expect(productSchema.safeParse({ ...product, mrp_inr: 1 }).success).toBe(false);
    expect(productSchema.safeParse({ ...product, emi_available: false, no_cost_emi_months: [3] }).success).toBe(false);
    expect(productSchema.safeParse({ ...product, no_cost_emi_months: [3, 3] }).success).toBe(false);
    expect(productsSchema.safeParse([product, product]).success).toBe(false);
    expect(productsSchema.safeParse([{ ...product, id: 'ph-99' }, product]).success).toBe(false);
  });
  it('rejects malformed product specs and unknown fields', () => {
    expect(productSchema.safeParse({ ...products[0], specs: {} }).success).toBe(false);
    expect(productSchema.safeParse({ ...products[0], invented_price: 2 }).success).toBe(false);
  });
  it('rejects passages outside the agreed word range', () => {
    expect(knowledgeSchema.safeParse({ ...knowledge[0], text: 'Too short.' }).success).toBe(false);
    expect(knowledgeSchema.safeParse({ ...knowledge[0], text: 'word '.repeat(151) }).success).toBe(false);
  });
});
