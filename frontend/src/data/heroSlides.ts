import { products } from '@/lib/data';
import { formatPrice } from '@/lib/format';
import { categoryImages } from '@/data/categoryImages';

export interface HeroSlide {
  id: string;
  heading: string;
  supportingLine: string;
  ctaLabel: string;
  link: string;
  image: string;
  alt: string;
  accent: '#006B55';
}

const phone = products.find((item) => item.id === 'ph-06')!;
const camera = products.find((item) => item.id === 'cam-01')!;
const accessory = products.find((item) => item.id === 'acc-01')!;

// Every price/offer comes from the catalogue; the festival adds no invented discount.
export const heroSlides: HeroSlide[] = [
  { id: 'festival', heading: 'Festival-ready phones', supportingLine: `${phone.brand} ${phone.name} · ${formatPrice(phone.price_inr)}`,
    ctaLabel: 'Shop phones', link: '/shop?category=phones', image: '/images/hero-desktop-1440.webp',
    alt: '', accent: '#006B55' },
  { id: 'camera', heading: 'Find your next camera', supportingLine: `${camera.brand} ${camera.name} · ${formatPrice(camera.price_inr)}`,
    ctaLabel: 'Shop cameras', link: '/shop?category=cameras', image: categoryImages.cameras.base,
    alt: '', accent: '#006B55' },
  { id: 'exchange', heading: 'Trade in, save more', supportingLine: `Up to ${formatPrice(phone.exchange_bonus_inr)} exchange bonus on ${phone.brand} ${phone.name}. Old-device value not included.`,
    ctaLabel: 'View exchange offer', link: `/product/${phone.slug}`, image: categoryImages.phones.base,
    alt: '', accent: '#006B55' },
  { id: 'accessories', heading: 'Accessories under ₹3,000', supportingLine: `${accessory.brand} ${accessory.name} · ${formatPrice(accessory.price_inr)}`,
    ctaLabel: 'Shop accessories', link: '/shop?category=accessories&max=2999', image: categoryImages.accessories.base,
    alt: '', accent: '#006B55' },
];
