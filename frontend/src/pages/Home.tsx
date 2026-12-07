import { Link } from 'react-router-dom';
import { HeroSlider } from '@/components/HeroSlider';
import { ProductCarousel } from '@/components/ProductCarousel';
import { usePageMeta } from '@/hooks/useUI';
import { products } from '@/lib/data';
import { formatPrice } from '@/lib/format';
import { categoryImages, categorySrcSet } from '@/data/categoryImages';

const cameraPhones = products.filter((p) => p.category === 'phones' && p.price_inr <= 25000)
  .sort((a, b) => b.rating - a.rating);
const mirrorless = products.filter((p) => p.category === 'cameras' && p.highlights.some((h) => h.toLowerCase().includes('mirrorless')));
const accessories = products.filter((p) => p.category === 'accessories' && p.price_inr < 3000);
const offer = products.find((p) => p.id === 'ph-06')!;

export default function Home() {
  usePageMeta('Phones and cameras, curated', 'GullyMobiles: phones and cameras, curated. Browse devices, prices and offers.');
  return <>
    <h1 className="sr-only">Phones, cameras and accessories</h1>
    <HeroSlider />
    <section className="departments page-width pt-12" aria-labelledby="departments-heading">
      <div className="section-heading"><div><p className="section-kicker">SHOP BY CATEGORY</p><h2 id="departments-heading">Find the right device.</h2></div>
        <Link className="section-link" to="/shop">Explore the collection <span aria-hidden="true">↗</span></Link></div>
      <div className="department-grid grid gap-3 sm:grid-cols-3">
        <Link className="department department-phones flex flex-col overflow-hidden rounded-card border border-divider bg-lime" to="/shop?category=phones">
          <img src={`${categoryImages.phones.base}-480.webp`} srcSet={categorySrcSet(categoryImages.phones.base)}
            sizes="(min-width: 1384px) 432px, (min-width: 640px) calc((100vw - 88px) / 3), calc(100vw - 40px)"
            alt={categoryImages.phones.alt} width="480" height="358" loading="lazy" decoding="async" className="aspect-[16/10] h-auto w-full object-cover" />
          <div className="department-copy"><span>01 / SMARTPHONES</span><h3>Phones for every day</h3><p>Browse displays, cameras and battery options.</p><strong>Shop phones ↗</strong></div>
        </Link>
        <Link className="department department-cameras flex flex-col overflow-hidden rounded-card border border-divider bg-white" to="/shop?category=cameras">
          <img src={`${categoryImages.cameras.base}-480.webp`} srcSet={categorySrcSet(categoryImages.cameras.base)}
            sizes="(min-width: 1384px) 432px, (min-width: 640px) calc((100vw - 88px) / 3), calc(100vw - 40px)"
            alt={categoryImages.cameras.alt} width="480" height="358" loading="lazy" decoding="async" className="aspect-[16/10] h-auto w-full object-cover" />
          <div className="department-copy"><span>02 / CAMERAS</span><h3>Make room for the shot.</h3><p>Mirrorless, compact and action cameras.</p><strong>Shop cameras ↗</strong></div>
        </Link>
        <Link className="department department-accessories flex flex-col overflow-hidden rounded-card border border-divider bg-white" to="/shop?category=accessories">
          <img src={`${categoryImages.accessories.base}-480.webp`} srcSet={categorySrcSet(categoryImages.accessories.base)}
            sizes="(min-width: 1384px) 432px, (min-width: 640px) calc((100vw - 88px) / 3), calc(100vw - 40px)"
            alt={categoryImages.accessories.alt} width="480" height="358" loading="lazy" decoding="async" className="aspect-[16/10] h-auto w-full object-cover" />
          <div className="department-copy"><span>03 / ACCESSORIES</span><h3>Useful extras.</h3><p>Earbuds, power and more.</p><strong>Shop accessories ↗</strong></div>
        </Link>
      </div>
    </section>
    <ProductCarousel title="Camera phones under ₹25,000" products={cameraPhones} />
    <section className="catalogue-offer page-width mt-18 grid gap-5 rounded-card border border-divider bg-lime p-7 sm:grid-cols-[1fr_1fr_auto] sm:items-center [&_h2]:my-2 [&_h2]:text-[28px] [&_strong]:text-[26px] [&_p:not(.section-kicker)]:max-w-[48ch] [&_p:not(.section-kicker)]:text-[13px] [&_p:not(.section-kicker)]:leading-relaxed [&_p:not(.section-kicker)]:text-muted" aria-labelledby="offer-heading">
      <div><p className="section-kicker">CATALOGUE OFFER</p><h2 id="offer-heading">{offer.brand} {offer.name}</h2><p>{offer.highlights[0]}{offer.category === 'phones' ? ` · ${offer.specs.storage_gb} GB storage` : ''}</p></div>
      <div><strong>{formatPrice(offer.price_inr)}</strong><p>Up to {formatPrice(offer.exchange_bonus_inr)} exchange bonus; old-device value not included.</p></div>
      <Link className="button button-dark justify-self-start" to={`/product/${offer.slug}`}>View offer <span aria-hidden="true">↗</span></Link>
    </section>
    <ProductCarousel title="Mirrorless cameras" products={mirrorless} />
    <ProductCarousel title="Accessories under ₹3,000" products={accessories} />
  </>;
}
