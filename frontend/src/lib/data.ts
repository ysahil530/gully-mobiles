import productData from '../../../data/products.json';
import { productsSchema } from '@/lib/schemas';

// Parse at the data boundary: the offline store never trusts unvalidated JSON.
export const products = productsSchema.parse(productData);
