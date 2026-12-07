import { memo } from 'react';
import { Link } from 'react-router-dom';
import { useCart } from '@/components/CartContext';
import { Icon } from '@/components/Icon';
import { formatPrice } from '@/lib/format';
import { productPhoto } from '@/lib/data';
import { ProductImage } from '@/components/ProductImage';
import { flyToCart } from '@/lib/motion';
import type { Product } from '@/lib/schemas';

function ProductCardView({ product }: { product: Product; index?: number }) {
  const { add } = useCart();
  const name = `${product.brand} ${product.name}`;
  const discount = Math.round((product.mrp_inr - product.price_inr) / product.mrp_inr * 100);
  const months = product.no_cost_emi_months.at(-1);
  const monthly = months ? new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 2 }).format(product.price_inr / months) : null;
  const specs = product.category === 'phones' ? `${product.specs.ram_gb} GB RAM, ${product.specs.storage_gb} GB` : product.highlights[0];
  const photo = productPhoto(product.slug);
  return <li className="product-card group min-w-0 border-b border-divider pb-3.5 motion-safe:transition-transform motion-safe:duration-250 hover:-translate-y-1">
    <div className="product-image-wrap relative aspect-square overflow-hidden rounded-card border border-divider bg-surface">
      <Link to={`/product/${product.slug}`} className="product-image-link block h-full" tabIndex={-1} aria-hidden="true">
        <ProductImage product={product} sizes="(min-width: 1024px) 300px, (min-width: 640px) 40vw, 80vw"
          className="aspect-square size-full object-cover motion-safe:transition-transform motion-safe:duration-300 group-hover:scale-[1.035]" />
      </Link>
      <span className={`product-tag absolute top-2.5 left-2.5 max-w-[calc(100%-20px)] rounded-md px-2 py-1.5 text-xs font-extrabold tracking-wide ${product.stock === 0 ? 'sold-out bg-surface text-muted' : 'bg-white text-accent'}`}>
        {product.stock === 0 ? 'SOLD OUT' : product.no_cost_emi_months.length ? 'NO-COST EMI' : 'STORE PICK'}
      </span>
      <button className="quick-add absolute right-2 bottom-2 grid size-11 place-items-center rounded-card border border-divider bg-white text-ink disabled:opacity-50" type="button" disabled={product.stock === 0}
        aria-label={`Add ${name} to bag`}
        onClick={(event) => { flyToCart(event.currentTarget); add(product); }}>
        <Icon name="plus" size={20} />
      </button>
    </div>
    <div className="product-card-body px-0.5 pt-3.5">
      {!photo && <p className="product-image-disclaimer mb-2 text-xs leading-snug text-muted">Illustrative category image</p>}
      <div className="product-topline flex items-center justify-between gap-1 text-xs font-extrabold tracking-wider text-muted uppercase"><span>{product.brand}</span><span className="rating text-xs tracking-normal whitespace-nowrap text-accent"><span aria-hidden="true">★</span> {product.rating}<span className="sr-only"> out of 5 rating</span></span></div>
      <h3 className="mt-1 text-[15px] leading-tight font-extrabold"><Link className="inline-block min-h-11 min-w-11 py-1.5" to={`/product/${product.slug}`}>{name} ({specs})</Link></h3>
      <p className="product-highlight mt-0.5 min-h-8 text-xs leading-normal text-muted">{product.highlights[0]}</p>
      <div className="product-pricing mt-2 flex flex-wrap items-baseline gap-2"><strong className="text-[15px] font-extrabold lg:text-[17px]">{formatPrice(product.price_inr)}</strong><del className="text-xs text-muted">{formatPrice(product.mrp_inr)}</del>
        {discount > 0 && <span className="text-xs font-extrabold text-accent">{discount}% off</span>}</div>
      <div className="card-offers mt-2.5 grid gap-1 text-xs leading-normal text-muted">
        {monthly && <p>No-cost EMI: {monthly}/month for {months} months</p>}
        {product.exchange_bonus_inr > 0 && <p>Exchange bonus up to {formatPrice(product.exchange_bonus_inr)}</p>}
        {product.stock > 0 && product.stock <= 5 && <p>Only {product.stock} in stock</p>}
        <p>Check delivery by pincode</p>
      </div>
    </div>
  </li>;
}

// Profiler evidence: typing before debounce otherwise renders all 24 unchanged cards.
// Context updates still render the card, so bag actions stay current.
export const ProductCard = memo(ProductCardView);
