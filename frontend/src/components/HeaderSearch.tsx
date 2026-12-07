import { useState } from 'react';
import type { FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { z } from 'zod';
import { Icon } from '@/components/Icon';
import { transitionPage } from '@/lib/motion';

const STORAGE = 'gullymobiles:recent-searches-v1';
const searchesSchema = z.array(z.string().trim().min(1).max(200)).max(5);

function restoreSearches(): string[] {
  try {
    const result = searchesSchema.safeParse(JSON.parse(localStorage.getItem(STORAGE) ?? '[]'));
    return result.success ? result.data : [];
  } catch { return []; }
}

export function HeaderSearch({ initialQuery }: { initialQuery: string }) {
  const [query, setQuery] = useState(initialQuery);
  const [recent, setRecent] = useState(restoreSearches);
  const [open, setOpen] = useState(false);
  const navigate = useNavigate();
  function search(raw: string) {
    const value = raw.trim();
    if (!value) return;
    const next = [value.slice(0, 200), ...recent.filter((item) => item.toLocaleLowerCase() !== value.toLocaleLowerCase())].slice(0, 5);
    setRecent(next);
    try { localStorage.setItem(STORAGE, JSON.stringify(next)); } catch { /* Optional history. */ }
    setOpen(false);
    transitionPage(() => { void navigate(`/search?q=${encodeURIComponent(value)}`); });
  }
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    search(query);
  }
  return <div className="header-search-wrap relative col-span-full row-start-2 mt-3 min-w-0 sm:col-span-1 sm:row-auto sm:mt-0 lg:w-[min(24vw,290px)] lg:flex-none"
    onFocus={() => setOpen(true)}
    onBlur={(event) => { if (!event.currentTarget.contains(event.relatedTarget)) setOpen(false); }}
    onKeyDown={(event) => { if (event.key === 'Escape') { event.stopPropagation(); setOpen(false); } }}>
    <form className="header-search flex h-[50px] min-w-0 items-center gap-2 rounded-card border border-[#aaa89e] bg-white py-0.5 pr-[3px] pl-3 text-muted focus-within:border-accent focus-within:ring-2 focus-within:ring-accent"
      role="search" aria-label="Search catalogue" onSubmit={submit} autoComplete="off">
      <Icon name="search" size={19} className="shrink-0" />
      <label className="sr-only" htmlFor="header-search">Search gadgets</label>
      <input id="header-search" type="search" value={query} onChange={(event) => setQuery(event.target.value)} onClick={() => setOpen(true)}
        placeholder="Search products" autoComplete="off" maxLength={200}
        className="min-h-11 w-full min-w-0 flex-1 border-0 bg-transparent text-sm text-ink outline-none placeholder:text-muted focus-visible:outline-none" />
      <button type="submit" aria-label="Submit gadget search"
        className="flex min-h-11 shrink-0 items-center justify-center gap-1 rounded-[5px] border-0 bg-accent px-2.5 text-xs font-extrabold text-white focus-visible:outline-offset-[-3px] focus-visible:outline-white">
        <span>Search</span><Icon name="arrow" size={18} />
      </button>
    </form>
    {open && !query.trim() && recent.length > 0 && <section className="recent-searches absolute inset-x-0 top-full z-20 mt-2 rounded-card border border-divider bg-white p-3 shadow-md"
      aria-label="Recent searches">
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-xs font-extrabold">Recent searches</h2>
        <button type="button" className="text-button min-w-11" onClick={() => {
          setRecent([]);
          try { localStorage.removeItem(STORAGE); } catch { /* Optional history. */ }
        }}>Clear</button>
      </div>
      <ul>{recent.map((item) => <li key={item}><button type="button" onClick={() => search(item)}
        className="flex min-h-11 w-full items-center gap-2 rounded px-2 text-left text-sm hover:bg-surface">
        <Icon name="search" size={16} className="shrink-0" /><span className="break-words [overflow-wrap:anywhere]">{item}</span>
      </button></li>)}</ul>
    </section>}
  </div>;
}
