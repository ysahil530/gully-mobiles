import { flushSync } from 'react-dom';

// BrowserRouter does not implement Link's data-router-only viewTransition option.
// Keep the enhancement here so unavailable/reduced-motion browsers navigate normally.
export function transitionPage(change: () => void): void {
  if (!document.startViewTransition || window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    change();
    return;
  }
  let changed = false;
  try {
    const transition = document.startViewTransition(() => {
      changed = true;
      flushSync(change);
    });
    void transition.finished.catch(() => { /* A skipped animation never cancels navigation. */ });
  } catch {
    if (!changed) change();
  }
}

// The flying dot is decorative: reduced motion keeps the cart action instantaneous.
export function flyToCart(origin: HTMLElement): void {
  const target = document.getElementById('cart-trigger');
  if (!target || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const from = origin.getBoundingClientRect();
  const to = target.getBoundingClientRect();
  const dot = document.createElement('span');
  dot.className = 'flying-dot';
  dot.setAttribute('aria-hidden', 'true');
  dot.style.left = `${from.left + from.width / 2}px`;
  dot.style.top = `${from.top + from.height / 2}px`;
  dot.style.setProperty('--fly-x', `${to.left + to.width / 2 - from.left - from.width / 2}px`);
  dot.style.setProperty('--fly-y', `${to.top + to.height / 2 - from.top - from.height / 2}px`);
  document.body.appendChild(dot);
  window.setTimeout(() => dot.remove(), 400);
}
