import { useState } from 'react';
import type { FormEvent } from 'react';
import { Link, useParams } from 'react-router-dom';
import { Icon } from '@/components/Icon';
import { ProductImage } from '@/components/ProductImage';
import { useCart } from '@/components/CartContext';
import { usePageMeta } from '@/hooks/useUI';
import { productPhoto, products } from '@/lib/data';
import { checkMockDelivery } from '@/lib/delivery';
import type { DeliveryResult } from '@/lib/delivery';
import { formatPrice } from '@/lib/format';
import { flyToCart } from '@/lib/motion';

export default function ProductPage({ openAssistant }: { openAssistant: (query: string) => void }) {
  const { slug } = useParams();
  const product = products.find((candidate) => candidate.slug === slug);
  const [pincode, setPincode] = useState('');
  const [result, setResult] = useState<DeliveryResult | null>(null);
  const { add } = useCart();
  usePageMeta(product ? `${product.brand} ${product.name}` : 'Product not found',
    product ? `Explore ${product.brand} ${product.name}: specifications, offers and availability.` : 'This product could not be found.');
  if (!product) return <div className="page-width not-found min-h-[50vh] py-20"><p className="section-kicker">PAGE NOT FOUND</p>
    <h1 className="mt-2 text-4xl font-extrabold">We couldn’t find that one<span className="accent-dot">.</span></h1><p className="mt-3 text-muted">Let’s get you back to the good stuff.</p>
    <Link className="button button-dark mt-6" to="/shop">Explore the shop <Icon name="arrow" /></Link></div>;

  const name = `${product.brand} ${product.name}`;
  const specs = Object.entries(product.specs).map(([key, value]) => ({
    label: key.replaceAll('_', ' ').replace(/\b\w/g, (letter) => letter.toUpperCase())
      .replace(/\bGb\b/g, 'GB').replace(/\bMah\b/g, 'mAh').replace(/\bOs\b/g, 'OS').replace(/\bW\b/g, 'W'),
    value: String(value),
  }));
  function submitDelivery(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setResult(checkMockDelivery(pincode.trim(), product!.stock));
  }
  return <div className="page-width product-page pb-[130px] sm:pb-20">
    <nav className="breadcrumbs flex flex-wrap items-center gap-1 py-5 text-xs text-muted [&_a]:inline-flex [&_a]:min-h-11 [&_a]:min-w-11 [&_a]:items-center [&_a]:px-2 [&_a]:underline [&_a]:underline-offset-4" aria-label="Breadcrumb">
      <Link to="/">Home</Link><Icon name="chevron" size={15} />
      <Link to={`/shop?category=${product.category}`}>{product.category}</Link><Icon name="chevron" size={15} />
      <span className="font-bold text-ink" aria-current="page">{product.name}</span>
    </nav>
    <div className="product-detail-grid grid gap-7 sm:grid-cols-2 sm:gap-9 lg:gap-16">
      <section className="product-gallery min-w-0" aria-label={`${name} gallery`}>
        <div className="gallery-main relative grid aspect-square place-items-center overflow-hidden rounded-card border border-divider bg-surface">
          <span className="gallery-label absolute top-4 left-4 z-1 rounded bg-white px-2 py-1 text-xs font-extrabold tracking-wider text-muted">{product.category.toUpperCase()}</span>
          <ProductImage product={product} key={product.slug} loading="eager" decorative={false}
            sizes="(min-width: 1384px) 627px, (min-width: 640px) 48vw, calc(100vw - 40px)"
            className="aspect-square size-full object-contain" />
        </div>
        {!productPhoto(product.slug) && <p className="mt-2.5 text-xs text-muted">Category illustration; individual product photograph not yet available.</p>}
      </section>
      <section className="product-info min-w-0 pt-1.5" aria-labelledby="product-heading">
        <p className="section-kicker">{product.brand} <span aria-hidden="true">✳</span> THE GULLYMOBILES COLLECTION</p>
        <h1 id="product-heading" className="mt-2 text-[clamp(30px,4vw,46px)] leading-[1.1] font-extrabold">{name}{product.category === 'phones' ? ` (${product.specs.ram_gb} GB RAM, ${product.specs.storage_gb} GB)` : ''}</h1>
        <p className="detail-highlight mt-2 text-sm text-muted">{product.highlights[0]}</p>
        <div className="detail-rating mt-4 flex flex-wrap items-center gap-1.5 text-xs font-extrabold"><span className="text-accent" aria-hidden="true">★</span> {product.rating} <span className="font-normal text-muted">/ 5 rating</span> <i className="mx-1 size-1 rounded-full bg-divider" aria-hidden="true" /> {product.stock > 0 ? `${product.stock} in stock` : 'Out of stock'}</div>
        <div className="detail-price mt-6 flex flex-wrap items-baseline gap-2.5"><strong className="text-3xl font-extrabold">{formatPrice(product.price_inr)}</strong><del className="text-[15px] text-muted">{formatPrice(product.mrp_inr)}</del></div>
        <div className="detail-actions mt-6 flex flex-wrap gap-2.5"><button className="button button-dark add-to-bag min-w-[180px] flex-1 justify-between" disabled={product.stock === 0} type="button"
          onClick={(event) => { flyToCart(event.currentTarget); add(product); }}>
          <Icon name="bag" size={19} /> {product.stock === 0 ? 'Out of stock' : 'Add to bag'} <Icon name="arrow" size={19} /></button>
          <button className="button button-outline min-w-[120px] flex-1" type="button" onClick={() => openAssistant(`Tell me about ${name}`)}>
            <Icon name="sparkle" size={19} /> Ask AI</button></div>
        <div className="offer-box mt-6 grid gap-4 rounded-card bg-lime p-5 text-xs [&>div]:flex [&>div]:items-start [&>div]:gap-2.5 [&_svg]:shrink-0 [&_svg]:text-accent [&_strong]:block [&_small]:mt-1 [&_small]:block [&_small]:text-xs [&_small]:leading-normal [&_small]:text-muted"><div><Icon name="sparkle" /><span><strong>Good news for your wallet</strong>
          {product.emi_available ? product.no_cost_emi_months.length ? <small>No-cost EMI on {product.no_cost_emi_months.join(', ')} months.</small>
            : <small>EMI available; no no-cost EMI term is listed.</small> : <small>EMI is not available for this item.</small>}</span></div>
          <div><Icon name="exchange" /><span><strong>Exchange offer</strong><small>{product.exchange_bonus_inr > 0
            ? `Up to ${formatPrice(product.exchange_bonus_inr)} exchange bonus. Old-device value not included.`
            : 'No exchange bonus is listed for this item.'}</small></span></div></div>
        <form className="delivery-check mt-6" onSubmit={submitDelivery} noValidate>
          <label className="flex items-center gap-2 text-xs font-extrabold" htmlFor="pincode"><Icon name="truck" size={19} /> Check delivery</label>
          <div className="delivery-input"><input id="pincode" type="text" inputMode="numeric" autoComplete="postal-code" maxLength={6}
            value={pincode} onChange={(event) => { setPincode(event.target.value); setResult(null); }} placeholder="Enter 6-digit pincode"
            aria-invalid={result?.kind === 'invalid'} aria-describedby="delivery-message" />
            <button type="submit">Check</button></div>
          <p id="delivery-message" className={`mt-2 min-h-4 text-xs leading-relaxed text-muted ${result?.kind === 'invalid' ? 'field-error' : ''}`} aria-live="polite">
            {result?.message ?? 'Enter your pincode to check availability and estimated delivery.'}</p>
        </form>
      </section>
    </div>
    <section className="spec-section mt-16" aria-labelledby="specs-heading">
      <div className="section-heading"><div><p className="section-kicker">THE DETAILS, PLEASE</p><h2 id="specs-heading">The specifications<span className="accent-dot">.</span></h2></div>
        <p>All the little things that make it yours.</p></div>
      <dl className="spec-grid m-0 grid grid-cols-2 border-t border-divider sm:grid-cols-3 lg:grid-cols-4">{specs.map((spec) => <div className="border-b border-divider py-4 pr-3" key={spec.label}><dt className="text-xs font-bold text-muted">{spec.label}</dt><dd className="mt-2 text-xs leading-normal font-extrabold [overflow-wrap:anywhere]">{spec.value}</dd></div>)}</dl>
    </section>
    <div className="mobile-product-bar fixed inset-x-0 bottom-0 z-10 flex items-center justify-between gap-4 border-t border-divider bg-white px-5 pt-2.5 pb-[max(10px,env(safe-area-inset-bottom))] sm:hidden"><div><small className="block text-xs text-muted">Price</small><strong className="block text-base">{formatPrice(product.price_inr)}</strong></div>
      <button className="button button-dark" type="button" disabled={product.stock === 0}
        aria-label={product.stock === 0 ? `Out of stock: ${name}` : `Add to cart: ${name}`}
        onClick={(event) => { flyToCart(event.currentTarget); add(product); }}>
        {product.stock === 0 ? 'Out of stock' : 'Add to cart'}</button></div>
  </div>;
}
