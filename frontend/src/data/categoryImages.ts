import type { Product } from '@/lib/schemas';

// These are category illustrations, not photographs of individual products.
export const categoryImages: Record<Product['category'], { base: string; alt: string }> = {
  phones: { base: '/images/category-mobiles', alt: 'A selection of smartphones' },
  cameras: { base: '/images/category-cameras', alt: 'A camera and lens on a table' },
  accessories: { base: '/images/category-accessories', alt: 'Earbuds, a power bank and charging accessories' },
};

export function categorySrcSet(base: string, includeHeroSize = false) {
  return `${base}-480.webp 480w, ${base}-800.webp 800w${includeHeroSize ? `, ${base}-1440.webp 1440w` : ''}`;
}
