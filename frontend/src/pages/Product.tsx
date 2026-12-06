import { useState } from 'react';
import type { FormEvent } from 'react';
import { Link, useParams } from 'react-router-dom';
import { Icon } from '@/components/Icon';
import { useCart } from '@/components/CartContext';
import { usePageMeta } from '@/hooks/useUI';
import { products } from '@/lib/data';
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
    product ? `Explore ${product.brand} ${product.name}: fictional specifications, offers and availability.` : 'This fictional product could not be found.');
  if (!product) return <div className="page-width not-found"><p className="section-kicker">A WRONG TURN IN THE GALLI</p>
    <h1>We couldn’t find that one<span className="accent-dot">.</span></h1><p>Let’s get you back to the good stuff.</p>
    <Link className="button button-dark" to="/shop">Explore the shop <Icon name="arrow" /></Link></div>;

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
  return <div className="page-width product-page">
    <nav className="breadcrumbs" aria-label="Breadcrumb">
      <Link to="/">Home</Link><Icon name="chevron" size={15} />
      <Link to={`/shop?category=${product.category}`}>{product.category}</Link><Icon name="chevron" size={15} />
      <span aria-current="page">{product.name}</span>
    </nav>
    <div className="product-detail-grid">
      <section className="product-gallery" aria-label={`${name} gallery`}>
        <div className="gallery-main"><span className="gallery-label">THE GOOD STUFF / {product.category.toUpperCase()}</span>
          <img src={product.image} alt={`Illustration of ${name}`} width="400" height="400" decoding="async" />
          <span className="gallery-index">01 / 01</span></div>
        <p>Illustration for the demo. Actual colours are fictional.</p>
      </section>
      <section className="product-info" aria-labelledby="product-heading">
        <p className="section-kicker">{product.brand} <span aria-hidden="true">✳</span> THE GALLI COLLECTION</p>
        <h1 id="product-heading">{product.name}<span className="accent-dot">.</span></h1>
        <p className="detail-highlight">{product.highlights[0]}</p>
        <div className="detail-rating"><span aria-hidden="true">★</span> {product.rating} <span>/ 5 fictional rating</span> <i aria-hidden="true" /> {product.stock > 0 ? `${product.stock} in stock` : 'Out of stock'}</div>
        <div className="detail-price"><strong>{formatPrice(product.price_inr)}</strong><del>{formatPrice(product.mrp_inr)}</del>
          <span>LISTED DEMO PRICE</span></div>
        <p className="detail-caption">A little upgrade for the things you love doing every day.</p>
        <div className="detail-colors"><strong>Available colours</strong><ul>{product.colors.map((color) => <li key={color}>{color}</li>)}</ul></div>
        <div className="detail-actions"><button className="button button-dark add-to-bag" disabled={product.stock === 0} type="button"
          onClick={(event) => { flyToCart(event.currentTarget); add(product); }}>
          <Icon name="bag" size={19} /> {product.stock === 0 ? 'Out of stock' : 'Add to bag'} <Icon name="arrow" size={19} /></button>
          <button className="button button-outline" type="button" onClick={() => openAssistant(`Tell me about ${name}`)}>
            <Icon name="sparkle" size={19} /> Ask AI</button></div>
        <div className="offer-box"><div><Icon name="sparkle" /><span><strong>Good news for your wallet</strong>
          {product.emi_available ? product.no_cost_emi_months.length ? <small>No-cost EMI on {product.no_cost_emi_months.join(', ')} months. Eligibility is fictional.</small>
            : <small>EMI available; no no-cost EMI term is listed.</small> : <small>EMI is not available for this item.</small>}</span></div>
          <div><Icon name="exchange" /><span><strong>Exchange offer</strong><small>{product.exchange_bonus_inr > 0
            ? `Up to ${formatPrice(product.exchange_bonus_inr)} exchange bonus. Old-device value not included.`
            : 'No exchange bonus is listed for this item.'}</small></span></div></div>
        <form className="delivery-check" onSubmit={submitDelivery} noValidate>
          <label htmlFor="pincode"><Icon name="truck" size={19} /> Check demo delivery</label>
          <div className="delivery-input"><input id="pincode" type="text" inputMode="numeric" autoComplete="postal-code" maxLength={6}
            value={pincode} onChange={(event) => { setPincode(event.target.value); setResult(null); }} placeholder="Enter 6-digit pincode"
            aria-invalid={result?.kind === 'invalid'} aria-describedby="delivery-message" />
            <button type="submit">Check</button></div>
          <p id="delivery-message" className={result?.kind === 'invalid' ? 'field-error' : ''} aria-live="polite">
            {result?.message ?? 'Fictional estimates only. No address or order is collected.'}</p>
        </form>
      </section>
    </div>
    <section className="spec-section" aria-labelledby="specs-heading">
      <div className="section-heading"><div><p className="section-kicker">THE DETAILS, PLEASE</p><h2 id="specs-heading">The specifications<span className="accent-dot">.</span></h2></div>
        <p>All the little things that make it yours.</p></div>
      <dl className="spec-grid">{specs.map((spec) => <div key={spec.label}><dt>{spec.label}</dt><dd>{spec.value}</dd></div>)}</dl>
    </section>
  </div>;
}
