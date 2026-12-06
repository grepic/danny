'use client';
import { useEffect, useId, useRef, useState, type ReactNode } from 'react';

/**
 * Progressive enhancement for a server-rendered list. Children are <li data-kind data-name data-text>.
 * Without JavaScript every item stays visible.
 */
export function Filterable({ kinds, children, label = 'experiences' }: { kinds: { value: string; label: string }[]; children: ReactNode; label?: string }) {
  const [q, setQ] = useState('');
  const [kind, setKind] = useState('all');
  const [sort, setSort] = useState('featured');
  const [count, setCount] = useState<number | null>(null);
  const list = useRef<HTMLUListElement>(null);
  const id = useId();

  useEffect(() => {
    const ul = list.current;
    if (!ul) return;
    const items = Array.from(ul.children) as HTMLElement[];
    const needle = q.trim().toLowerCase();
    let visible = 0;
    for (const li of items) {
      const okKind = kind === 'all' || li.dataset.kind === kind;
      const okText = !needle || (li.dataset.text ?? '').toLowerCase().includes(needle);
      li.hidden = !(okKind && okText);
      if (!li.hidden) visible++;
    }
    const sorted = [...items].sort((a, b) =>
      sort === 'featured' ? Number(a.dataset.order) - Number(b.dataset.order) : sort === 'az' ? (a.dataset.name ?? '').localeCompare(b.dataset.name ?? '') : (b.dataset.name ?? '').localeCompare(a.dataset.name ?? ''),
    );
    sorted.forEach((li) => ul.appendChild(li));
    setCount(visible);
  }, [q, kind, sort]);

  const reset = () => {
    setQ('');
    setKind('all');
    setSort('featured');
  };

  return (
    <div className="filterable">
      <div className="filters" role="search" aria-label={`Filter ${label}`}>
        <label htmlFor={`${id}-q`}>
          Search
          <input id={`${id}-q`} type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="e.g. slide, family, fishing" autoComplete="off" />
        </label>
        <label htmlFor={`${id}-k`}>
          Type
          <select id={`${id}-k`} value={kind} onChange={(e) => setKind(e.target.value)}>
            <option value="all">All</option>
            {kinds.map((k) => (
              <option key={k.value} value={k.value}>{k.label}</option>
            ))}
          </select>
        </label>
        <label htmlFor={`${id}-s`}>
          Sort
          <select id={`${id}-s`} value={sort} onChange={(e) => setSort(e.target.value)}>
            <option value="featured">Featured</option>
            <option value="az">Name A–Z</option>
            <option value="za">Name Z–A</option>
          </select>
        </label>
        <button type="button" className="btn btn--ghost btn--sm" onClick={reset}>Reset</button>
      </div>
      <p className="filters__status" role="status" aria-live="polite">
        {count === null ? '' : count === 0 ? '' : `${count} ${count === 1 ? 'option' : 'options'} shown`}
      </p>
      <ul className="cards cards--fleet" ref={list}>{children}</ul>
      {count === 0 && (
        <div className="empty">
          <p><strong>No options match.</strong> Try a different word or clear the filters.</p>
          <button type="button" className="btn btn--ghost btn--sm" onClick={reset}>Clear filters</button>
        </div>
      )}
    </div>
  );
}
