import { useState } from 'react';
import type { FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Icon } from '@/components/Icon';
import { useCart } from '@/components/CartContext';
import { transitionPage } from '@/lib/motion';

export function Header({ openCart, openAssistant }: { openCart: () => void; openAssistant: (query: string) => void }) {
  const [query, setQuery] = useState('');
  const navigate = useNavigate();
  const { count } = useCart();
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    transitionPage(() => { void navigate(`/search?q=${encodeURIComponent(query.trim())}`); });
  }
  return <header className="site-header">
    <div className="announcement-bar">
      <span>THE LITTLE TECH FEST</span><span className="announcement-separator">✳</span>
      <span>Fictional Diwali deals, big everyday joy.</span>
      <Link to="/shop">Explore offers <span aria-hidden="true">↗</span></Link>
    </div>
      <div className="header-inner page-width">
        <Link className="brand" to="/">
          <span className="brand-mark" aria-hidden="true">g<span>.</span></span>
          <span className="brand-name">gadget<span>galli</span><small>GOOD TECH, GOOD LIFE.</small></span>
          <span className="sr-only">Home</span>
        </Link>
        <nav className="desktop-nav" aria-label="Main navigation">
          <Link to="/shop?category=phones">Phones</Link>
          <Link to="/shop?category=cameras">Cameras</Link>
          <Link to="/shop?category=accessories">Accessories</Link>
        </nav>
        <form className="header-search" role="search" onSubmit={submit}>
          <Icon name="search" size={19} />
          <label className="sr-only" htmlFor="header-search">Search gadgets</label>
          <input id="header-search" type="search" value={query} onChange={(event) => setQuery(event.target.value)}
            placeholder="Find your next favourite..." />
          <button type="submit" aria-label="Submit gadget search"><Icon name="arrow" size={18} /></button>
        </form>
        <button className="header-ai" type="button" onClick={() => openAssistant('')}>
          <Icon name="sparkle" size={18} /> <span>Ask AI</span>
        </button>
        <button id="cart-trigger" className="header-cart" type="button" onClick={openCart}
          aria-label={`Shopping bag, ${count} ${count === 1 ? 'item' : 'items'}`}>
          <Icon name="bag" size={23} /><span key={count} aria-hidden="true" className="cart-count">{count}</span>
        </button>
      </div>
      <nav className="mobile-nav" aria-label="Browse categories">
        <Link to="/shop?category=phones">Phones</Link>
        <Link to="/shop?category=cameras">Cameras</Link>
        <Link to="/shop?category=accessories">Accessories</Link>
        <Link to="/shop">Shop all <span aria-hidden="true">↗</span></Link>
      </nav>
  </header>;
}
