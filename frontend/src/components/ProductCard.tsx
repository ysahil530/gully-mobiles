import { Link } from 'react-router-dom';
import { useCart } from '@/components/CartContext';
import { Icon } from '@/components/Icon';
import { useReveal } from '@/hooks/useUI';
import { formatPrice } from '@/lib/format';
import { flyToCart } from '@/lib/motion';
import type { Product } from '@/lib/schemas';

export function ProductCard({ product, index = 0 }: { product: Product; index?: number }) {
  const { add } = useCart();
  const ref = useReveal<HTMLLIElement>();
  const name = `${product.brand} ${product.name}`;
  return <li ref={ref} className="product-card" style={{ '--stagger': `${(index % 4) * 55}ms` } as React.CSSProperties}>
    <div className="product-image-wrap">
      <Link to={`/product/${product.slug}`} className="product-image-link" tabIndex={-1} aria-hidden="true">
        <img src={product.image} alt="" width="400" height="400" loading="lazy" decoding="async" />
      </Link>
      <span className={`product-tag ${product.stock === 0 ? 'sold-out' : ''}`}>
        {product.stock === 0 ? 'SOLD OUT' : product.no_cost_emi_months.length ? 'NO-COST EMI' : 'GALLI PICK'}
      </span>
      <button className="quick-add" type="button" disabled={product.stock === 0}
        aria-label={`Add ${name} to bag`}
        onClick={(event) => { flyToCart(event.currentTarget); add(product); }}>
        <Icon name="plus" size={20} />
      </button>
    </div>
    <div className="product-card-body">
      <div className="product-topline"><span>{product.brand}</span><span className="rating"><span aria-hidden="true">★</span> {product.rating}<span className="sr-only"> out of 5, fictional rating</span></span></div>
      <h3><Link to={`/product/${product.slug}`}>{product.name}<span className="sr-only"> by {product.brand}</span></Link></h3>
      <p className="product-highlight">{product.highlights[0]}</p>
      <div className="product-pricing"><strong>{formatPrice(product.price_inr)}</strong><del>{formatPrice(product.mrp_inr)}</del></div>
    </div>
  </li>;
}
