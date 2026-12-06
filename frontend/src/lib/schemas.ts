import { z } from 'zod';

const label = z.string().trim().min(1);
const positiveInt = z.number().int().positive();
const phoneSpecs = z.strictObject({
  display: label,
  chipset: label,
  ram_gb: positiveInt,
  storage_gb: positiveInt,
  battery_mah: positiveInt,
  charging_w: positiveInt,
  main_camera: label,
  front_camera: label,
  os: label,
});
const cameraSpecs = z.strictObject({
  sensor: label,
  lens_mount: label,
  video: label,
  weight_g: positiveInt,
});
const accessorySpecs = z.strictObject({
  kind: z.enum(['earbuds', 'power_bank', 'charger', 'tripod']),
  connection: label,
  weight_g: positiveInt,
  battery_mah: positiveInt.optional(),
  charging_w: positiveInt.optional(),
  playback_hours: positiveInt.optional(),
  max_load_kg: z.number().positive().optional(),
});
const baseProduct = {
  id: z.string().regex(/^(ph|cam|acc)-\d{2}$/),
  slug: z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/),
  brand: label,
  name: label,
  price_inr: positiveInt,
  mrp_inr: positiveInt,
  rating: z.number().min(0).max(5),
  stock: z.number().int().nonnegative(),
  emi_available: z.boolean(),
  no_cost_emi_months: z.array(positiveInt),
  exchange_bonus_inr: z.number().int().nonnegative(),
  highlights: z.array(label).min(2),
  colors: z.array(label).min(1),
  image: z.string().regex(/^\/products\/[a-z0-9-]+\.svg$/),
};

// Mirror backend/app/schemas.py; both validate the same JSON, not duplicate product facts.
export const productSchema = z.discriminatedUnion('category', [
  z.strictObject({ ...baseProduct, category: z.literal('phones'), specs: phoneSpecs }),
  z.strictObject({ ...baseProduct, category: z.literal('cameras'), specs: cameraSpecs }),
  z.strictObject({ ...baseProduct, category: z.literal('accessories'), specs: accessorySpecs }),
]).superRefine((product, ctx) => {
  if (product.mrp_inr < product.price_inr) {
    ctx.addIssue({ code: 'custom', path: ['mrp_inr'], message: 'MRP must cover the sale price.' });
  }
  if (!product.emi_available && product.no_cost_emi_months.length > 0) {
    ctx.addIssue({ code: 'custom', path: ['no_cost_emi_months'], message: 'EMI is unavailable.' });
  }
  if (new Set(product.no_cost_emi_months).size !== product.no_cost_emi_months.length) {
    ctx.addIssue({ code: 'custom', path: ['no_cost_emi_months'], message: 'Duplicate EMI term.' });
  }
});

export const knowledgeSchema = z.strictObject({
  id: z.string().regex(/^kn-\d{2}$/),
  type: z.enum(['review', 'buying_guide', 'policy']),
  title: label,
  product_id: z.string().regex(/^(ph|cam|acc)-\d{2}$/).optional(),
  text: label.refine((text) => {
    const words = text.split(/\s+/).length;
    return words >= 60 && words <= 150;
  }, 'Knowledge entries must contain 60–150 words.'),
});

export const productsSchema = z.array(productSchema).min(1).superRefine((products, ctx) => {
  for (const field of ['id', 'slug'] as const) {
    if (new Set(products.map((product) => product[field])).size !== products.length) {
      ctx.addIssue({ code: 'custom', message: `Product ${field}s must be unique.` });
    }
  }
});
export const knowledgeEntriesSchema = z.array(knowledgeSchema);
export type Product = z.infer<typeof productSchema>;
export type KnowledgeEntry = z.infer<typeof knowledgeSchema>;
