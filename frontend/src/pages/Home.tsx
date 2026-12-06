import { Link } from 'react-router-dom';
import { Icon } from '@/components/Icon';
import { ProductCard } from '@/components/ProductCard';
import { usePageMeta } from '@/hooks/useUI';
import { products } from '@/lib/data';
import { formatPrice } from '@/lib/format';

const heroProduct = products.find((product) => product.id === 'ph-06')!;
const featuredIds = ['ph-06', 'ph-05', 'cam-01', 'acc-01'];
const featured = featuredIds.flatMap((id) => products.filter((product) => product.id === id));
const categories = [
  { title: 'Phones', sub: 'Your everyday plus-one.', category: 'phones', productId: 'ph-06', icon: 'phone' as const, count: '01' },
  { title: 'Cameras', sub: 'For the moments that matter.', category: 'cameras', productId: 'cam-01', icon: 'camera' as const, count: '02' },
  { title: 'Accessories', sub: 'Little things. Big energy.', category: 'accessories', productId: 'acc-01', icon: 'headphones' as const, count: '03' },
];

export default function Home() {
  usePageMeta('Good tech, good life', 'Meet Gadget Galli, a fictional Indian gadget store with delightful devices and demo festival offers.');
  return <>
    <section className="hero page-width" aria-labelledby="hero-heading">
      <div className="hero-glow" aria-hidden="true" />
      <div className="hero-copy">
        <p className="hero-eyebrow"><span className="hero-dot" /> THE LITTLE TECH FEST <span>✳</span> DIWALI EDITION</p>
        <h1 id="hero-heading">A little more <em>wow.</em><br />Every day.</h1>
        <p className="hero-description">Good tech is a feeling. Find your next favourite thing, at a price that feels just right.</p>
        <div className="hero-actions">
          <Link className="button button-light" to="/shop">Explore the collection <Icon name="arrow" /></Link>
          <span>THE GOOD STUFF, ALL IN ONE GALLI <span aria-hidden="true">↗</span></span>
        </div>
        <div className="hero-bottom"><span>01 / 03</span><span className="hero-line" /><span>CURATED FOR YOUR EVERYDAY</span></div>
      </div>
      <div className="hero-art">
        <span className="orbit orbit-one" aria-hidden="true" /><span className="orbit orbit-two" aria-hidden="true" />
        <span className="art-star star-one" aria-hidden="true">✳</span><span className="art-star star-two" aria-hidden="true">✦</span>
        <Link to={`/product/${heroProduct.slug}`} className="hero-device" aria-label={`Explore ${heroProduct.brand} ${heroProduct.name}`}>
          <img src="/hero-device.svg" alt="" width="500" height="540" />
        </Link>
        <div className="hero-product-label"><span>THE EVERYDAY ICON</span><strong>{heroProduct.brand} {heroProduct.name}</strong><small>From {formatPrice(heroProduct.price_inr)} <span aria-hidden="true">↗</span></small></div>
        <div className="hero-sticker" aria-hidden="true"><span>GOOD<br />TECH</span><b>✳</b></div>
      </div>
    </section>

    <div className="benefit-strip page-width" aria-label="Store features">
      <div><Icon name="truck" /><span><strong>Delivery, demystified</strong><small>Check your pincode</small></span></div>
      <div><Icon name="sparkle" /><span><strong>Little wins, big offers</strong><small>On selected devices</small></span></div>
      <div><Icon name="shield" /><span><strong>Thoughtfully fictional</strong><small>A demo made for exploring</small></span></div>
    </div>

    <section className="category-section page-width" aria-labelledby="category-heading">
      <div className="section-heading"><div><p className="section-kicker">A GALLI FOR EVERY GOOD THING</p><h2 id="category-heading">What are you into<span className="accent-dot">?</span></h2></div><p>Something exciting is just around the corner.</p></div>
      <div className="category-grid">
        {categories.map(({ title, sub, category, productId, icon, count }) =>
          <Link className={`category-tile category-${category}`} to={`/shop?category=${category}`} key={category}>
            <div className="category-top"><span>{count} / EXPLORE</span><Icon name={icon} size={22} /></div>
            <div className="category-copy"><h3>{title}</h3><p>{sub}</p><span className="category-arrow" aria-hidden="true"><Icon name="arrow" /></span></div>
            <img src={products.find((product) => product.id === productId)!.image} alt="" width="400" height="400" loading="lazy" decoding="async" />
          </Link>)}
      </div>
    </section>

    <section className="featured-section page-width" aria-labelledby="featured-heading">
      <div className="section-heading"><div><p className="section-kicker">GOOD TASTE, GREAT TECH</p><h2 id="featured-heading">The current favourites<span className="accent-dot">.</span></h2></div>
        <Link className="section-link" to="/shop">See everything <Icon name="arrow" size={18} /></Link></div>
      <ul className="product-grid featured-grid">{featured.map((product, index) => <ProductCard key={product.id} product={product} index={index} />)}</ul>
    </section>

    <section className="editorial-banner page-width" aria-labelledby="editorial-heading">
      <span className="editorial-spark" aria-hidden="true">✳</span>
      <div><p className="section-kicker">A NOTE FROM THE GALLI</p><h2 id="editorial-heading">Good things don’t have<br />to be complicated.</h2><p>From your first phone to your next great shot, find tech that fits your kind of everyday.</p></div>
      <Link className="button button-dark" to="/shop">Find your thing <Icon name="arrow" /></Link>
    </section>
  </>;
}
