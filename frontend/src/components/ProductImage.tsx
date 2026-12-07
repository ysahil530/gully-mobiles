import { useState } from 'react';
import { categoryImages, categorySrcSet } from '@/data/categoryImages';
import { productPhoto } from '@/lib/data';
import type { Product } from '@/lib/schemas';

// Use the same image selection everywhere. A missing individual photo must
// never become a broken request or imply that category artwork is the item.
export function ProductImage({ product, className = '', loading = 'lazy', sizes = '300px', decorative = true }: {
  product: Product;
  className?: string;
  loading?: 'lazy' | 'eager';
  sizes?: string;
  decorative?: boolean;
}) {
  const [failed, setFailed] = useState<string[]>([]);
  const photo = productPhoto(product.slug);
  const category = categoryImages[product.category];
  const categoryPath = `${category.base}-480.webp`;
  const source = [photo, categoryPath, product.image].find((path) => path && !failed.includes(path));
  if (!source) return <span className="grid aspect-square place-items-center bg-surface text-xs text-muted">Image unavailable</span>;
  const illustration = source === categoryPath;
  return <img src={source} srcSet={illustration ? categorySrcSet(category.base) : undefined}
    sizes={illustration ? sizes : undefined} width={illustration ? 480 : 400} height={illustration ? 358 : 400}
    loading={loading} decoding="async" className={className}
    alt={decorative ? '' : illustration ? `${category.alt}; category illustration` : `${product.brand} ${product.name}`}
    onError={() => setFailed((current) => [...current, source])} />;
}
