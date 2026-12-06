import { products, knowledge } from '@/lib/data';
import { formatPrice } from '@/lib/format';

// Phase 1 review surface only. Pages, cart and the assistant belong to later phases.
export default function App() {
  return (
    <>
      <a className="skip-link" href="#main">Skip to catalogue</a>
      <header className="review-header">
        <span className="wordmark">Gadget Galli<span aria-hidden="true"> ✦</span></span>
        <span>Phase 1 · Data review</span>
      </header>
      <main id="main" className="review-main">
        <p className="eyebrow">Fictional gadgets. Real engineering.</p>
        <h1>The catalogue starts here.</h1>
        <p className="intro">
          Review our {products.length} fictional products and {knowledge.length} knowledge entries.
          The storefront and AI shopping assistant will be built after your approval.
        </p>
        <section aria-labelledby="catalogue-heading">
          <h2 id="catalogue-heading">Products for review</h2>
          <ul className="review-grid">
            {products.map((product) => (
              <li key={product.id} className="review-card">
                <img
                  src={product.image}
                  alt={`Original illustration of ${product.brand} ${product.name}`}
                  width="400"
                  height="400"
                  loading="lazy"
                  decoding="async"
                />
                <p className="eyebrow">{product.category} · {product.id}</p>
                <h3>{product.brand} {product.name}</h3>
                <p>{formatPrice(product.price_inr)} <span className="muted">MRP {formatPrice(product.mrp_inr)}</span></p>
                <p className="muted">{product.stock > 0 ? `${product.stock} in stock` : 'Out of stock'}</p>
              </li>
            ))}
          </ul>
        </section>
      </main>
      <footer className="review-footer">Demo project with fictional products, brands, offers and review opinions.</footer>
    </>
  );
}
