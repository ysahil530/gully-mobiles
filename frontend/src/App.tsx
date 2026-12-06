import { lazy, startTransition, Suspense, useCallback, useEffect, useRef, useState } from 'react';
import type { MouseEvent } from 'react';
import { Link, Route, Routes, useLocation, useNavigate } from 'react-router-dom';
import { CartDrawer } from '@/components/CartDrawer';
import { CartAnnouncement, CartProvider } from '@/components/CartContext';
import { Header } from '@/components/Header';
import { Icon } from '@/components/Icon';
import { useModal, usePageMeta } from '@/hooks/useUI';
import { transitionPage } from '@/lib/motion';

const Home = lazy(() => import('@/pages/Home'));
const Listing = lazy(() => import('@/pages/Listing'));
const ProductPage = lazy(() => import('@/pages/Product'));

function FutureAssistant({ open, query, onClose }: { open: boolean; query: string; onClose: () => void }) {
  const dialog = useRef<HTMLDivElement>(null);
  useModal(open, onClose, dialog);
  if (!open) return null;
  return <div className="overlay" onClick={(event) => { if (event.target === event.currentTarget) onClose(); }}>
    <div className="assistant-preview" role="dialog" aria-modal="true" aria-labelledby="assistant-title" ref={dialog} tabIndex={-1}>
      <div className="drawer-heading"><div><p className="section-kicker">YOUR GALLI GUIDE</p><h2 id="assistant-title">A little help, coming soon<span className="accent-dot">.</span></h2></div>
        <button type="button" className="icon-button close-button" aria-label="Close AI preview" onClick={onClose}><Icon name="close" /></button></div>
      <div className="assistant-placeholder"><span className="ask-icon"><Icon name="sparkle" size={28} /></span>
        <h3>Good questions deserve good answers.</h3><p>The shopping assistant arrives in a later phase. No message has been sent and no backend is required.</p>
        {query && <div className="saved-query"><strong>Your search is saved for later:</strong><p>{query}</p></div>}
        <button type="button" className="button button-dark" onClick={onClose}>Keep exploring <Icon name="arrow" /></button></div>
    </div>
  </div>;
}

function MissingPage() {
  usePageMeta('Page not found', 'We could not find this page in the fictional Gadget Galli store.');
  return <div className="page-width not-found"><p className="section-kicker">A WRONG TURN IN THE GALLI</p><h1>Nothing here but possibilities<span className="accent-dot">.</span></h1>
    <p>Let’s get you back to the good stuff.</p><Link className="button button-dark" to="/">Go home <Icon name="arrow" /></Link></div>;
}

function Store() {
  const [cartOpen, setCartOpen] = useState(false);
  const [assistantOpen, setAssistantOpen] = useState(false);
  const [assistantQuery, setAssistantQuery] = useState('');
  const location = useLocation();
  const navigate = useNavigate();
  const main = useRef<HTMLElement>(null);
  const previousRoute = useRef(location.key);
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
    if (query) {
      try { sessionStorage.setItem('gadget-galli:assistant-draft', query); } catch { /* Storage may be disabled. */ }
    }
  }, []);
  useEffect(() => {
    if (previousRoute.current === location.key) return;
    previousRoute.current = location.key;
    window.scrollTo({ top: 0, behavior: 'auto' });
    main.current?.focus({ preventScroll: true });
  }, [location.key]);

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
      <a className="skip-link" href="#main">Skip to content</a>
      <Header openCart={openCart} openAssistant={openAssistant} />
      <main id="main" ref={main} tabIndex={-1}>
          <Routes location={location}>
            <Route path="/" element={<Home />} />
            <Route path="/shop" element={<Listing key={location.key} openAssistant={openAssistant} />} />
            <Route path="/search" element={<Listing key={location.key} openAssistant={openAssistant} />} />
            <Route path="/product/:slug" element={<ProductPage key={location.key} openAssistant={openAssistant} />} />
            <Route path="*" element={<MissingPage />} />
          </Routes>
      </main>
      <footer className="site-footer"><div className="page-width footer-top">
        <div><Link className="footer-brand" to="/">gadget<span>galli</span><span className="accent-dot">.</span></Link>
          <p>Good tech. Good life. A little more joy, every day.</p></div>
        <div className="footer-links"><span>EXPLORE THE GALLI</span><Link to="/shop?category=phones">Phones</Link>
          <Link to="/shop?category=cameras">Cameras</Link><Link to="/shop?category=accessories">Accessories</Link></div>
        <div className="footer-note"><Icon name="sparkle" size={22} /><p><strong>Made for the curious.</strong><br />A demo project with fictional products, brands and offers.</p></div>
      </div><div className="page-width footer-bottom"><span>© GADGET GALLI · A FICTIONAL DEMO</span><span>MADE FOR GOOD EVERYDAYS <span aria-hidden="true">✳</span></span></div></footer>
    </div>
    <CartAnnouncement />
    <CartDrawer open={cartOpen} onClose={closeCart} />
    <FutureAssistant open={assistantOpen} query={assistantQuery} onClose={closeAssistant} />
  </>;
}

export default function App() {
  // Do not paint a short temporary page and visible footer before the lazy
  // route is ready: replacing that layout caused measured load-time CLS.
  return <CartProvider><Suspense fallback={<main className="initial-loading" aria-busy="true">
    <span className="sr-only" role="status">Loading the good stuff…</span>
  </main>}><Store /></Suspense></CartProvider>;
}
