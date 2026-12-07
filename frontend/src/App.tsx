import { lazy, startTransition, Suspense, useCallback, useEffect, useRef, useState } from 'react';
import type { MouseEvent } from 'react';
import { Link, Route, Routes, useLocation, useNavigate } from 'react-router-dom';
import { CartDrawer } from '@/components/CartDrawer';
import { CartAnnouncement, CartProvider } from '@/components/CartContext';
import { Header } from '@/components/Header';
import { Icon } from '@/components/Icon';
import { usePageMeta } from '@/hooks/useUI';
import { transitionPage } from '@/lib/motion';

const Home = lazy(() => import('@/pages/Home'));
const Listing = lazy(() => import('@/pages/Listing'));
const ProductPage = lazy(() => import('@/pages/Product'));
const Assistant = lazy(() => import('@/components/Assistant'));

function MissingPage() {
  usePageMeta('Page not found', 'We could not find this page in the GullyMobiles store.');
  return <div className="page-width not-found min-h-[50vh] py-20"><p className="section-kicker">404 · PAGE NOT FOUND</p><h1 className="mt-2 text-[clamp(37px,6vw,60px)] leading-tight font-extrabold">We couldn’t find this page<span className="accent-dot">.</span></h1>
    <p className="mt-3 text-[13px] leading-relaxed text-muted">Check the address or return to the catalogue.</p><Link className="button button-dark mt-6" to="/">Go home <Icon name="arrow" /></Link></div>;
}

function Policies() {
  usePageMeta('Store policies', 'Replacement, warranty and delivery policies.');
  return <div className="page-width policies min-h-[60vh] py-15 [&_section]:mt-8 [&_section]:max-w-[75ch] [&_h2]:mb-2 [&_h2]:text-[22px] [&_p]:leading-relaxed"><p className="section-kicker">CUSTOMER INFORMATION</p><h1 className="mt-2 text-[42px]">Store policies</h1>
    <section id="replacement" tabIndex={-1}><h2>Replacement requests</h2><p>Requests for a defective, damaged or incorrect item can be made within seven calendar days of delivery. Change-of-mind returns are not offered.</p></section>
    <section id="warranty" tabIndex={-1}><h2>Warranty</h2><p>The warranty period is 12 months for phones and cameras and 6 months for accessories, subject to policy exclusions.</p></section>
    <section id="delivery" tabIndex={-1}><h2>Delivery</h2><p>Check a six-digit pincode on a product page for an estimate. Stock and serviceability apply.</p></section>
  </div>;
}

function Store() {
  const [cartOpen, setCartOpen] = useState(false);
  const [assistantOpen, setAssistantOpen] = useState(false);
  const [assistantQuery, setAssistantQuery] = useState('');
  const location = useLocation();
  const navigate = useNavigate();
  const main = useRef<HTMLElement>(null);
  const previousRoute = useRef(location.pathname);
  const closeCart = useCallback(() => setCartOpen(false), []);
  const closeAssistant = useCallback(() => setAssistantOpen(false), []);
  // Keep input/focus feedback paintable while the larger modal subtree renders.
  const openCart = useCallback(() => { startTransition(() => { setAssistantOpen(false); setCartOpen(true); }); }, []);
  const openAssistant = useCallback((query: string) => {
    startTransition(() => {
      setCartOpen(false);
      setAssistantQuery(query);
      setAssistantOpen(true);
    });
  }, []);
  useEffect(() => {
    const changedRoute = previousRoute.current !== location.pathname;
    previousRoute.current = location.pathname;
    const section = location.hash ? document.getElementById(location.hash.slice(1)) : null;
    if (section) {
      section.scrollIntoView?.({ block: 'start', behavior: 'auto' });
      section.focus({ preventScroll: true });
    } else if (changedRoute) {
      window.scrollTo({ top: 0, behavior: 'auto' });
      main.current?.focus({ preventScroll: true });
    }
  }, [location.pathname, location.hash]);

  function transitionLink(event: MouseEvent<HTMLDivElement>) {
    if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    const anchor = event.target instanceof Element ? event.target.closest('a[href]') : null;
    if (!(anchor instanceof HTMLAnchorElement) || anchor.target || anchor.hasAttribute('download')) return;
    const target = new URL(anchor.href);
    if (target.origin !== window.location.origin || target.hash) return;
    event.preventDefault();
    transitionPage(() => { void navigate(target.pathname + target.search); });
  }

  return <>
    <div id="app-shell" onClickCapture={transitionLink}>
      <a className="skip-link fixed top-2 left-2 z-100 -translate-y-[160%] rounded-card bg-white px-5 py-3 text-ink focus:translate-y-0" href="#main">Skip to content</a>
      <Header openCart={openCart} openAssistant={openAssistant} />
      <main id="main" ref={main} tabIndex={-1}>
          <Routes location={location}>
            <Route path="/" element={<Home />} />
            <Route path="/shop" element={<Listing openAssistant={openAssistant} />} />
            <Route path="/search" element={<Listing openAssistant={openAssistant} />} />
            <Route path="/product/:slug" element={<ProductPage key={location.key} openAssistant={openAssistant} />} />
            <Route path="/policies" element={<Policies />} />
            <Route path="*" element={<MissingPage />} />
          </Routes>
      </main>
      <footer className="site-footer bg-ink pt-11 text-white"><div className="page-width footer-top grid gap-8 pb-10 sm:grid-cols-[1.4fr_1fr_1fr_1.2fr]">
        <div><Link className="footer-brand inline-flex min-h-11 items-center font-heading text-[27px] font-extrabold" to="/">GullyMobiles</Link>
          <p className="mt-2.5 max-w-[27ch] text-xs leading-relaxed">Phones and cameras, curated</p></div>
        <div className="footer-links"><span>EXPLORE GULLYMOBILES</span><Link to="/shop?category=phones">Phones</Link>
          <Link to="/shop?category=cameras">Cameras</Link><Link to="/shop?category=accessories">Accessories</Link></div>
        <div className="footer-links"><span>DEMO POLICIES</span><Link to="/policies#replacement">Replacement requests</Link>
          <Link to="/policies#warranty">Warranty</Link><Link to="/policies#delivery">Delivery</Link></div>
        <div className="footer-note text-xs leading-relaxed"><div><p><strong>About this demo</strong><br />A demo project with fictional products, brands, prices, ratings, stock, offers, delivery estimates and policies. Category artwork is illustrative, not a photograph of a specific product. No checkout, payments, real orders, delivery, warranty service or customer care.</p>
          <div className="footer-policy-badges mt-3 flex flex-wrap gap-2 [&_a]:inline-flex [&_a]:min-h-11 [&_a]:items-center [&_a]:rounded-card [&_a]:border [&_a]:border-[#8c8983] [&_a]:px-2.5 [&_a]:py-1.5">
            <Link to="/policies#warranty">Demo warranty details</Link>
            <Link to="/policies#replacement">7-day replacement requests</Link>
          </div></div></div>
      </div><div className="page-width footer-bottom flex flex-wrap justify-between gap-2 border-t border-muted py-5 text-xs font-extrabold tracking-wider"><span>© GULLYMOBILES · A FICTIONAL DEMO</span><span>Phones and cameras, curated</span></div></footer>
    </div>
    <CartAnnouncement />
    <CartDrawer open={cartOpen} onClose={closeCart} />
    {assistantOpen && <Suspense fallback={<div role="status" className="assistant-loading fixed right-5 bottom-5 z-31 rounded-card bg-ink p-4 text-white">Loading assistant…</div>}>
      <Assistant initialQuery={assistantQuery} onClose={closeAssistant} />
    </Suspense>}
  </>;
}

export default function App() {
  // Do not paint a short temporary page and visible footer before the lazy
  // route is ready: replacing that layout caused measured load-time CLS.
  return <CartProvider><Suspense fallback={<main className="initial-loading min-h-dvh" aria-busy="true">
    <span className="sr-only" role="status">Loading catalogue…</span>
    <div className="loading-skeleton pb-12" aria-hidden="true">
      <div className="skeleton-header h-[120px] border-b border-divider bg-lime" /><div className="page-width">
        <div className="skeleton-hero mt-4 aspect-[1/1.65] rounded-card border border-divider bg-lime sm:aspect-[1/1.23] md:aspect-[2.25/1] lg:aspect-[3.2/1]" /><div className="skeleton-title mt-12 mb-6 h-8 w-2/5 rounded-card bg-divider" />
        <div className="skeleton-grid grid grid-cols-2 gap-3 md:grid-cols-4 [&>div]:aspect-square [&>div]:rounded-card [&>div]:bg-divider"><div /><div /><div /><div /></div>
      </div>
    </div>
  </main>}><Store /></Suspense></CartProvider>;
}
