import { Link, useLocation } from 'react-router-dom';
import { Icon } from '@/components/Icon';
import { useCart } from '@/components/CartContext';
import { HeaderSearch } from '@/components/HeaderSearch';

export function Header({ openCart, openAssistant }: { openCart: () => void; openAssistant: (query: string) => void }) {
  const location = useLocation();
  const { count } = useCart();
  return <header className="site-header relative z-5 border-b border-divider bg-paper">
    <div className="announcement-bar flex min-h-9 items-center justify-center gap-3 bg-accent px-5 py-1.5 text-center text-xs font-bold text-white">
      <span>Browse phones, cameras and accessories.</span>
      <Link className="inline-flex min-h-11 min-w-11 items-center underline underline-offset-4" to="/shop">Explore offers <span aria-hidden="true">↗</span></Link>
    </div>
      <div className="header-inner page-width grid grid-cols-[1fr_auto_auto] items-center gap-x-2 pt-3.5 pb-3 sm:grid-cols-[1fr_minmax(180px,270px)_auto_auto] sm:gap-x-4 sm:py-4 lg:flex lg:gap-5">
        <Link className="brand inline-flex min-h-11 items-center justify-self-start whitespace-nowrap lg:mr-2" to="/">
          <span className="brand-name font-heading text-[19px] leading-[.9] font-extrabold tracking-[-.035em]">GullyMobiles<small className="mt-2 hidden text-xs font-extrabold tracking-[.09em] text-muted sm:block">Phones and cameras, curated</small></span>
          <span className="sr-only">Home</span>
        </Link>
        <nav className="desktop-nav mr-auto hidden items-center gap-6 text-xs font-extrabold lg:flex [&_a]:flex [&_a]:min-h-11 [&_a]:min-w-11 [&_a]:items-center" aria-label="Main navigation">
          <Link to="/shop?category=phones">Phones</Link>
          <Link to="/shop?category=cameras">Cameras</Link>
          <Link to="/shop?category=accessories">Accessories</Link>
        </nav>
        <HeaderSearch key={location.key} initialQuery={location.pathname === '/search' ? new URLSearchParams(location.search).get('q') ?? '' : ''} />
        <button className="header-ai col-start-2 row-start-1 inline-flex min-h-11 items-center justify-center gap-1.5 rounded-card border border-divider px-2.5 text-xs font-extrabold whitespace-nowrap sm:col-auto sm:row-auto" type="button" onClick={() => openAssistant('')}>
          <Icon name="sparkle" size={18} /> <span>Ask AI</span>
        </button>
        <button id="cart-trigger" className="header-cart relative col-start-3 row-start-1 flex min-h-11 min-w-11 items-center justify-center border-0 bg-transparent p-0 sm:col-auto sm:row-auto" type="button" onClick={openCart}
          aria-label={`Shopping bag, ${count} ${count === 1 ? 'item' : 'items'}`}>
          <Icon name="bag" size={23} /><span key={count} aria-hidden="true" className="cart-count absolute top-px right-0 grid h-[19px] min-w-[19px] animate-badge place-items-center rounded-full border-2 border-paper bg-accent px-1 text-xs font-extrabold text-white">{count}</span>
        </button>
      </div>
      <nav className="mobile-nav flex justify-between gap-2 overflow-x-auto px-5 text-xs font-extrabold [scrollbar-width:none] sm:justify-start sm:gap-8 sm:px-8 lg:hidden [&_a]:inline-flex [&_a]:min-h-11 [&_a]:min-w-11 [&_a]:items-center [&_a]:whitespace-nowrap [&_a:last-child]:text-accent" aria-label="Browse categories">
        <Link to="/shop?category=phones">Phones</Link>
        <Link to="/shop?category=cameras">Cameras</Link>
        <Link to="/shop?category=accessories">Accessories</Link>
        <Link to="/shop">Shop all <span aria-hidden="true">↗</span></Link>
      </nav>
  </header>;
}
