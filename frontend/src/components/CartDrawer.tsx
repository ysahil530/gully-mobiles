import { useRef } from 'react';
import { Link } from 'react-router-dom';
import { useCart } from '@/components/CartContext';
import { Icon } from '@/components/Icon';
import { useModal } from '@/hooks/useUI';
import { formatPrice } from '@/lib/format';

export function CartDrawer({ open, onClose }: { open: boolean; onClose: () => void }) {
  const dialog = useRef<HTMLDivElement>(null);
  const { lines, count, total, setQuantity, remove } = useCart();
  useModal(open, onClose, dialog);
  if (!open) return null;
  return <div className="overlay" onClick={(event) => { if (event.target === event.currentTarget) onClose(); }}>
    <div ref={dialog} className="cart-drawer" role="dialog" aria-modal="true" aria-labelledby="cart-title" tabIndex={-1}>
      <div className="drawer-heading">
        <div><span className="section-kicker">THE GOOD STUFF</span><h2 id="cart-title">Your bag <span>({count})</span></h2></div>
        <button type="button" className="icon-button close-button" onClick={onClose} aria-label="Close shopping bag"><Icon name="close" /></button>
      </div>
      {lines.length === 0 ? <div className="empty-bag">
        <div className="empty-bag-icon"><Icon name="bag" size={34} /></div>
        <h3>Your bag is feeling light.</h3><p>Let’s find something good to put in it.</p>
        <Link className="button button-dark" to="/shop" onClick={onClose}>Explore the shop <Icon name="arrow" /></Link>
      </div> : <>
        <ul className="cart-lines">
          {lines.map(({ product, quantity }) => <li className="cart-line" key={product.id}>
            <img src={product.image} alt="" width="96" height="96" />
            <div className="cart-line-info">
              <span className="small-label">{product.brand}</span>
              <h3><Link to={`/product/${product.slug}`} onClick={onClose}>{product.name}</Link></h3>
              <strong>{formatPrice(product.price_inr)}</strong>
              <div className="cart-line-actions">
                <div className="quantity-control" aria-label={`Quantity for ${product.brand} ${product.name}`}>
                  <button type="button" aria-label={`Decrease ${product.name} quantity`} onClick={() => setQuantity(product.id, quantity - 1)}><Icon name="minus" size={15} /></button>
                  <span aria-label={`Quantity ${quantity}`}>{quantity}</span>
                  <button type="button" aria-label={`Increase ${product.name} quantity`} disabled={quantity >= product.stock}
                    onClick={() => setQuantity(product.id, quantity + 1)}><Icon name="plus" size={15} /></button>
                </div>
                <button type="button" className="text-button" onClick={() => remove(product.id)}
                  aria-label={`Remove ${product.brand} ${product.name} from bag`}>Remove</button>
              </div>
            </div>
          </li>)}
        </ul>
        <div className="cart-summary">
          <div><span>Subtotal</span><strong>{formatPrice(total)}</strong></div>
          <p>Demo only. No checkout or payment is available.</p>
          <button type="button" className="button button-dark full-width" onClick={onClose}>Continue exploring <Icon name="arrow" /></button>
        </div>
      </>}
    </div>
  </div>;
}
