import productData from '../../../data/products.json';
import availablePhotos from '@/data/productPhotos.json';
import { productsSchema } from '@/lib/schemas';

// Parse at the data boundary: the offline store never trusts unvalidated JSON.
export const products = productsSchema.parse(productData);

// This manifest is rebuilt from local WebP files before dev/build, avoiding missing-image requests.
export function productPhoto(slug: string): string | undefined {
  const path = `/products/${slug}.webp`;
  return (availablePhotos as string[]).includes(path) ? path : undefined;
}
