import { Component, useEffect, useId, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { productPhoto, products } from '@/lib/data';
import { ProductImage } from '@/components/ProductImage';
import { checkMockDelivery } from '@/lib/delivery';
import { formatPrice } from '@/lib/format';
import { blockSchema } from '@/lib/blocks';
import type { AssistantBlock } from '@/lib/blocks';
import type { Product } from '@/lib/schemas';

export interface Source {
  id: string;
  title: string;
  text: string;
  product_id: string | null;
}

type Props = {
  block: AssistantBlock;
  sources: Source[];
  onSource: (id: string) => void;
  onFollowUp: (value: string) => void;
  onProductNavigate?: () => void;
};

function findProduct(id: string): Product | undefined {
  return products.find((item) => item.id === id);
}

function Text({ block, sources, onSource }: Props) {
  if (block.type !== 'text') return null;
  const parts = block.content.split(/(\[kn-\d{2}\])/g);
  return <p className="assistant-text whitespace-pre-wrap">{parts.map((part, index) => {
    const id = part.slice(1, -1);
    const number = sources.findIndex((source) => source.id === id);
    return number >= 0 && part.startsWith('[')
      ? <button key={index} type="button" className="source-chip mx-0.5 min-h-11 min-w-11 rounded-full border border-accent bg-white px-3 py-1.5 text-xs font-extrabold text-accent" onClick={() => onSource(id)}
        aria-label={`Open source ${number + 1}`}>{number + 1}</button>
      : part;
  })}</p>;
}

function Carousel({ block, onProductNavigate }: Props) {
  if (block.type !== 'product_carousel') return null;
  const items = block.product_ids.map(findProduct);
  if (items.some((item) => !item)) return <p>Product information is unavailable.</p>;
  return <div className="assistant-carousel flex gap-2.5 overflow-x-auto py-2.5" aria-label="Suggested products">
    {items.map((item) => item && <article className="assistant-product flex basis-[140px] shrink-0 flex-col rounded-card bg-white p-2" key={item.id}>
      <Link to={`/product/${item.slug}`} className="flex min-h-11 flex-col gap-1.5 font-extrabold" onClick={(event) => {
        if (event.button === 0 && !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey) onProductNavigate?.();
      }}>
        <ProductImage product={item} className="aspect-square w-full rounded-md object-cover" sizes="124px" />
        <span className="underline">{item.brand} {item.name}</span>
        <strong className="text-[13px]">{formatPrice(item.price_inr)}</strong>
      </Link>
      {!productPhoto(item.slug) && <small className="mt-1 text-xs font-normal text-muted">Category illustration</small>}
    </article>)}
  </div>;
}

function Comparison({ block }: Props) {
  if (block.type !== 'comparison_table') return null;
  const items = block.product_ids.map(findProduct);
  if (items.some((item) => !item)) return <p>Comparison information is unavailable.</p>;
  const rows = ['price_inr', 'rating', 'stock', ...new Set(items.flatMap((item) => Object.keys(item!.specs)))];
  function value(item: Product, key: string): string {
    if (key === 'price_inr') return formatPrice(item.price_inr);
    if (key === 'rating') return String(item.rating);
    if (key === 'stock') return String(item.stock);
    const specs: Record<string, unknown> = item.specs;
    return specs[key] == null ? '—' : String(specs[key]);
  }
  return <div className="comparison-scroll my-2.5 max-w-full overflow-x-auto rounded-card border border-divider" tabIndex={0} role="region" aria-label="Scrollable product comparison">
    <table className="comparison-table border-collapse text-xs [&_th]:min-w-[130px] [&_th]:border [&_th]:border-divider [&_th]:bg-white [&_th]:p-2.5 [&_th]:text-left [&_th]:align-top [&_td]:min-w-[130px] [&_td]:border [&_td]:border-divider [&_td]:bg-white [&_td]:p-2.5 [&_td]:text-left [&_td]:align-top [&_th:first-child]:sticky [&_th:first-child]:left-0 [&_th:first-child]:z-1 [&_th:first-child]:min-w-[100px] [&_th:first-child]:bg-surface">
      <caption className="p-2 text-left font-extrabold">Product comparison</caption>
      <thead><tr><th scope="col">Specification</th>{items.map((item) => item
        && <th key={item.id} scope="col">{item.brand} {item.name}</th>)}</tr></thead>
      <tbody>{rows.map((key) => <tr key={key} className={key === block.highlight_row ? 'highlight-row [&_td]:bg-lime' : ''}>
        <th scope="row">{key.replaceAll('_', ' ')}</th>
        {items.map((item) => item && <td key={item.id}>{value(item, key)}</td>)}
      </tr>)}</tbody>
    </table>
  </div>;
}

function Emi({ block }: Props) {
  if (block.type !== 'emi_calculator') return null;
  const item = findProduct(block.product_id);
  return item && item.emi_available ? <EmiControl item={item} initialMonths={block.default_months} />
    : <p>EMI information is unavailable.</p>;
}

function EmiControl({ item, initialMonths }: { item: Product; initialMonths: number }) {
  const [months, setMonths] = useState(initialMonths);
  const [shown, setShown] = useState(item.price_inr / initialMonths);
  const displayed = useRef(item.price_inr / initialMonths);
  const frame = useRef<number | null>(null);
  const id = useId();
  const formatter = new Intl.NumberFormat('en-IN', {
    style: 'currency', currency: 'INR', minimumFractionDigits: 2, maximumFractionDigits: 2,
  });
  const amount = formatter.format(shown);
  const accessibleAmount = formatter.format(item.price_inr / months);
  useEffect(() => () => { if (frame.current !== null) cancelAnimationFrame(frame.current); }, []);
  function changeMonths(next: number) {
    setMonths(next);
    if (frame.current !== null) cancelAnimationFrame(frame.current);
    const target = item.price_inr / next;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      displayed.current = target;
      setShown(target);
      return;
    }
    const from = displayed.current;
    let started: number | null = null;
    function tick(now: number) {
      started ??= now;
      const progress = Math.min(1, (now - started) / 250);
      displayed.current = from + (target - from) * progress;
      setShown(displayed.current);
      if (progress < 1) frame.current = requestAnimationFrame(tick);
      else frame.current = null;
    }
    frame.current = requestAnimationFrame(tick);
  }
  return <section className="assistant-widget" aria-label={`EMI for ${item.brand} ${item.name}`}>
    <strong>EMI · {item.brand} {item.name}</strong>
    <label htmlFor={id}>Repayment period: {months} months</label>
    <input id={id} type="range" min="1" max="60" step="1" value={months}
      onChange={(event) => changeMonths(Number(event.target.value))} />
    {/* Announce the actual amount once, never the animation's intermediate values. */}
    <output htmlFor={id} aria-label="Monthly EMI" aria-live="polite">
      <span aria-hidden="true">{amount} / month</span>
      <span className="sr-only">{accessibleAmount} per month</span>
    </output>
    <p>Equal instalments at 0% for illustration; excludes fees.
      {item.no_cost_emi_months.includes(months) ? ' This is a listed no-cost term.'
        : ' This term is not listed as a no-cost offer.'}</p>
  </section>;
}

function Delivery({ block }: Props) {
  if (block.type !== 'delivery_card') return null;
  const item = findProduct(block.product_id);
  return item ? <DeliveryControl item={item} initialPincode={block.pincode} />
    : <p>Delivery information is unavailable.</p>;
}

function DeliveryControl({ item, initialPincode }: { item: Product; initialPincode: string }) {
  const [pincode, setPincode] = useState(initialPincode);
  const [result, setResult] = useState(() => checkMockDelivery(initialPincode, item.stock));
  const id = useId();
  return <form className="assistant-widget" aria-label={`Delivery for ${item.name}`} onSubmit={(event) => {
    event.preventDefault();
    setResult(checkMockDelivery(pincode.trim(), item.stock));
  }} noValidate>
    <strong>Delivery · {item.name}</strong>
    <label htmlFor={id}>Pincode</label>
    <div className="delivery-input"><input id={id} value={pincode} maxLength={6} inputMode="numeric"
      aria-invalid={result.kind === 'invalid'} aria-describedby={`${id}-result`}
      onChange={(event) => setPincode(event.target.value)} />
      <button type="submit">Check</button></div>
    <p id={`${id}-result`} className={result.kind === 'invalid' ? 'field-error' : ''}>{result.message}</p>
  </form>;
}

function FollowUps({ block, onFollowUp }: Props) {
  if (block.type !== 'follow_ups') return null;
  return <div className="assistant-followups mt-3 flex flex-wrap gap-1.5" aria-label="Suggested questions">{block.items.map((item) =>
    <button className="min-h-11 rounded-full border border-accent bg-white px-3 py-1.5 text-xs font-extrabold text-accent" type="button" key={item} onClick={() => onFollowUp(item)}>{item}</button>)}</div>;
}

const registry: Record<AssistantBlock['type'], (props: Props) => ReactNode> = {
  text: Text,
  product_carousel: Carousel,
  comparison_table: Comparison,
  emi_calculator: Emi,
  delivery_card: Delivery,
  follow_ups: FollowUps,
};

class BlockBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  render() { return this.state.failed ? <p>Unable to display this content.</p> : this.props.children; }
}

export function AssistantBlocks({ blocks, sources, onSource, onFollowUp, onProductNavigate }: {
  blocks: unknown[];
  sources: Source[];
  onSource: (id: string) => void;
  onFollowUp: (value: string) => void;
  onProductNavigate?: () => void;
}) {
  return <>{blocks.map((raw, index) => {
    const parsed = blockSchema.safeParse(raw);
    if (!parsed.success) return <p key={index}>Unsupported assistant content.</p>;
    const Renderer = registry[parsed.data.type];
    return <BlockBoundary key={index}><Renderer block={parsed.data} sources={sources}
      onSource={onSource} onFollowUp={onFollowUp} onProductNavigate={onProductNavigate} /></BlockBoundary>;
  })}{sources.length > 0 && <div className="assistant-source-links mt-2 flex flex-wrap gap-1.5" aria-label="Answer sources">
    {sources.map((source, index) => <button className="min-h-11 min-w-11 px-2 py-1 text-xs font-extrabold text-accent underline" type="button" key={source.id}
      onClick={() => onSource(source.id)}>Source {index + 1}: {source.title}</button>)}
  </div>}</>;
}
