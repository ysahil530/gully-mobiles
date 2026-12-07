import { useRef } from 'react';
import { Link } from 'react-router-dom';
import { useCart } from '@/components/CartContext';
import { Icon } from '@/components/Icon';
import { useModal } from '@/hooks/useUI';
import { formatPrice } from '@/lib/format';
import { ProductImage } from '@/components/ProductImage';

export function CartDrawer({ open, onClose }: { open: boolean; onClose: () => void }) {
  const dialog = useRef<HTMLDivElement>(null);
  const { lines, count, total, setQuantity, remove } = useCart();
  useModal(open, onClose, dialog);
  if (!open) return null;
  return <div className="overlay" onClick={(event) => { if (event.target === event.currentTarget) onClose(); }}>
    <div ref={dialog} className="cart-drawer flex max-h-dvh min-h-dvh w-[min(100%,480px)] animate-drawer flex-col overflow-y-auto bg-paper px-6 pt-6 pb-[max(24px,env(safe-area-inset-bottom))]" role="dialog" aria-modal="true" aria-labelledby="cart-title" tabIndex={-1}>
      <div className="drawer-heading">
        <div><span className="section-kicker">THE GOOD STUFF</span><h2 id="cart-title">Your bag <span>({count})</span></h2></div>
        <button type="button" className="icon-button close-button -mt-1 -mr-2 bg-surface" onClick={onClose} aria-label="Close shopping bag"><Icon name="close" /></button>
      </div>
      {lines.length === 0 ? <div className="empty-bag grid flex-1 content-center justify-items-center px-2.5 py-11 text-center">
        <div className="empty-bag-icon grid size-18 place-items-center text-accent"><Icon name="bag" size={34} /></div>
        <h3 className="mt-5 text-[22px] font-extrabold">Your bag is feeling light.</h3><p className="mt-2 mb-5 text-xs text-muted">Let’s find something good to put in it.</p>
        <Link className="button button-dark" to="/shop" onClick={onClose}>Explore the shop <Icon name="arrow" /></Link>
      </div> : <>
        <ul className="cart-lines flex-1">
          {lines.map(({ product, quantity }) => <li className="cart-line grid grid-cols-[92px_minmax(0,1fr)] gap-4 border-b border-divider py-5" key={product.id}>
            <ProductImage product={product} className="size-[92px] rounded-card object-cover" sizes="92px" />
            <div className="cart-line-info min-w-0">
              <span className="small-label">{product.brand}</span>
              <h3 className="mt-1 text-[15px] font-extrabold"><Link className="inline-flex min-h-11 min-w-11 items-center" to={`/product/${product.slug}`} onClick={onClose}>{product.name}</Link></h3>
              <strong className="mt-1 block text-[13px]">{formatPrice(product.price_inr)}</strong>
              <div className="cart-line-actions mt-2.5 flex flex-wrap items-center gap-2.5">
                <div className="quantity-control inline-flex items-center rounded-card border border-divider [&_button]:grid [&_button]:size-11 [&_button]:place-items-center [&_button:disabled]:text-muted [&_span]:min-w-6 [&_span]:text-center [&_span]:text-xs [&_span]:font-extrabold" aria-label={`Quantity for ${product.brand} ${product.name}`}>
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
        <div className="cart-summary pt-5">
          <div className="flex items-baseline justify-between text-sm"><span>Subtotal</span><strong className="text-[22px]">{formatPrice(total)}</strong></div>
          <p className="mt-2 mb-5 text-xs text-muted">No checkout or payment is available.</p>
          <button type="button" className="button button-dark w-full" onClick={onClose}>Continue exploring <Icon name="arrow" /></button>
        </div>
      </>}
    </div>
  </div>;
}
