import { useEffect, useRef, useState } from 'react';
import { ProductCard } from '@/components/ProductCard';
import type { Product } from '@/lib/schemas';

export function ProductCarousel({ title, products }: { title: string; products: Product[] }) {
  const track = useRef<HTMLUListElement>(null);
  const [ends, setEnds] = useState({ start: true, end: true });
  useEffect(() => {
    const node = track.current;
    if (!node) return;
    const update = () => setEnds({
      start: node.scrollLeft <= 1,
      end: node.scrollLeft + node.clientWidth >= node.scrollWidth - 1,
    });
    update();
    node.addEventListener('scroll', update, { passive: true });
    const observer = new ResizeObserver(update);
    observer.observe(node);
    return () => { node.removeEventListener('scroll', update); observer.disconnect(); };
  }, [products]);
  function scroll(direction: number) {
    const node = track.current;
    if (!node) return;
    node.scrollBy({ left: direction * node.clientWidth,
      behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  }
  return <section className="product-rail page-width mt-16 [contain-intrinsic-size:auto_600px] [content-visibility:auto] last-of-type:mb-18" aria-label={title} aria-roledescription="carousel">
    <div className="rail-heading mb-5 flex items-end justify-between gap-3"><div><p className="section-kicker">BROWSE THE CATALOGUE</p><h2 className="mt-2 text-[clamp(26px,4vw,38px)] leading-[1.1]">{title}</h2></div>
      {products.length > 0 && <div className="rail-controls flex shrink-0 gap-2">
        <button className="icon-button rounded-card border border-divider disabled:opacity-50" type="button" aria-label={`Scroll ${title} left`} disabled={ends.start} onClick={() => scroll(-1)}>←</button>
        <button className="icon-button rounded-card border border-divider disabled:opacity-50" type="button" aria-label={`Scroll ${title} right`} disabled={ends.end} onClick={() => scroll(1)}>→</button>
      </div>}
    </div>
    {products.length ? <ul className="rail-track relative flex snap-x snap-mandatory gap-3 overflow-x-auto overscroll-x-contain pb-3 [scrollbar-width:thin] [&>.product-card]:shrink-0 [&>.product-card]:basis-[calc((100%-12px)/1.3)] [&>.product-card]:snap-start sm:[&>.product-card]:basis-[calc((100%-24px)/2.5)] lg:[&>.product-card]:basis-[calc((100%-48px)/4.5)]" ref={track} tabIndex={0} aria-label={`${title} products`}
      onKeyDown={(event) => {
        if (event.target !== event.currentTarget) return;
        if (event.key === 'ArrowRight') { event.preventDefault(); scroll(1); }
        if (event.key === 'ArrowLeft') { event.preventDefault(); scroll(-1); }
      }}>
      {products.map((product) => <ProductCard product={product} key={product.id} />)}
    </ul> : <p className="rail-empty py-6">No products in this selection.</p>}
  </section>;
}
