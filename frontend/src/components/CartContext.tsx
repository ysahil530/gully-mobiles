/* eslint-disable react-refresh/only-export-components -- provider and its hook share one small contract. */
import { createContext, useContext, useEffect, useState } from 'react';
import type { ReactNode } from 'react';
import { z } from 'zod';
import { products } from '@/lib/data';
import type { Product } from '@/lib/schemas';

const STORAGE_KEY = 'gullymobiles:cart:v1';
// Read the previous key only when the new key is absent; an empty new cart wins.
const LEGACY_STORAGE_KEY = 'gadget-galli:cart:v1';
const storedCart = z.array(z.strictObject({
  id: z.string(),
  quantity: z.number().int().positive().safe(),
}));

type Quantities = Record<string, number>;
export interface CartLine { product: Product; quantity: number }
interface CartValue {
  lines: CartLine[];
  count: number;
  total: number;
  announcement: string;
  add: (product: Product) => void;
  setQuantity: (id: string, quantity: number) => void;
  remove: (id: string) => void;
}
const CartContext = createContext<CartValue | null>(null);

function restoreCart(): Quantities {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY) ?? window.localStorage.getItem(LEGACY_STORAGE_KEY);
    if (!raw) return {};
    const parsed = storedCart.safeParse(JSON.parse(raw));
    if (!parsed.success) return {};
    const result: Quantities = {};
    for (const item of parsed.data) {
      const product = products.find((candidate) => candidate.id === item.id);
      if (product && product.stock > 0) {
        result[item.id] = Math.min(product.stock, (result[item.id] ?? 0) + item.quantity);
      }
    }
    return result;
  } catch {
    // Storage can be corrupt or unavailable in private browsing; an empty bag is safe.
    return {};
  }
}

export function CartProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<Quantities>(restoreCart);
  const [announcement, setAnnouncement] = useState('');
  const lines: CartLine[] = products.flatMap((product) => {
    const quantity = items[product.id];
    return quantity ? [{ product, quantity }] : [];
  });
  const count = lines.reduce((sum, line) => sum + line.quantity, 0);
  const total = lines.reduce((sum, line) => sum + line.product.price_inr * line.quantity, 0);

  useEffect(() => {
    try {
      const data = Object.entries(items).map(([id, quantity]) => ({ id, quantity }));
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
      // Remove the legacy copy only after the new write succeeds.
      window.localStorage.removeItem(LEGACY_STORAGE_KEY);
    } catch {
      // Shopping remains usable for this session even if storage is unavailable.
    }
  }, [items]);

  function add(product: Product): void {
    if (product.stock <= 0) return;
    const next = Math.min((items[product.id] ?? 0) + 1, product.stock);
    setItems((previous) => ({ ...previous, [product.id]: Math.min((previous[product.id] ?? 0) + 1, product.stock) }));
    setAnnouncement(`${product.brand} ${product.name} in bag, quantity ${next}.`);
  }

  function setQuantity(id: string, quantity: number): void {
    const product = products.find((candidate) => candidate.id === id);
    if (!product || !items[id] || !Number.isSafeInteger(quantity)) return;
    if (quantity <= 0) {
      setItems((previous) => {
        const next = { ...previous };
        delete next[id];
        return next;
      });
      setAnnouncement(`${product.brand} ${product.name} removed from bag.`);
      return;
    }
    const bounded = Math.min(quantity, product.stock);
    setItems((previous) => ({ ...previous, [id]: bounded }));
    setAnnouncement(`${product.brand} ${product.name} in bag, quantity ${bounded}.`);
  }

  function remove(id: string): void { setQuantity(id, 0); }

  return <CartContext.Provider value={{ lines, count, total, announcement, add, setQuantity, remove }}>
    {children}
  </CartContext.Provider>;
}

export function useCart(): CartValue {
  const value = useContext(CartContext);
  if (!value) throw new Error('useCart must be used within CartProvider');
  return value;
}

// Subscribe the announcement alone, not the entire routed layout, to updates.
export function CartAnnouncement() {
  const { announcement } = useCart();
  return <div className="sr-only" role="status" aria-live="polite" aria-atomic="true">{announcement}</div>;
}
