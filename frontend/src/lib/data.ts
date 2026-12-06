import productData from '../../../data/products.json';
import knowledgeData from '../../../data/knowledge.json';
import { knowledgeEntriesSchema, productsSchema } from '@/lib/schemas';

// Parse at the data boundary: the offline store never trusts unvalidated JSON.
export const products = productsSchema.parse(productData);
export const knowledge = knowledgeEntriesSchema.parse(knowledgeData);
