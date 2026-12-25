'use client';
import { useEffect, useId, useRef, useState, type ReactNode } from 'react';

/**
 * Progressive enhancement for a server-rendered list. Children are <li data-kind data-name data-text>.
 * Without JavaScript every item stays visible.
 */
export function Filterable({ kinds, children, t, label = 'experiences' }: { kinds: { value: string; label: string }[]; children: ReactNode; t: Record<string, string>; label?: string }) {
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
          {t.search}
          <input id={`${id}-q`} type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder={t.example} autoComplete="off" />
        </label>
        <label htmlFor={`${id}-k`}>
          {t.type}
          <select id={`${id}-k`} value={kind} onChange={(e) => setKind(e.target.value)}>
            <option value="all">{t.all}</option>
            {kinds.map((k) => (
              <option key={k.value} value={k.value}>{k.label}</option>
            ))}
          </select>
        </label>
        <label htmlFor={`${id}-s`}>
          {t.sort}
          <select id={`${id}-s`} value={sort} onChange={(e) => setSort(e.target.value)}>
            <option value="featured">{t.featured}</option>
            <option value="az">{t.az}</option>
            <option value="za">{t.za}</option>
          </select>
        </label>
        <button type="button" className="btn btn--ghost btn--sm" onClick={reset}>{t.reset}</button>
      </div>
      <p className="filters__status" role="status" aria-live="polite">
        {count === null ? '' : count === 0 ? '' : `${count} ${count === 1 ? 'option' : 'options'} shown`}
      </p>
      <ul className="cards cards--fleet" ref={list}>{children}</ul>
      {count === 0 && (
        <div className="empty">
          <p><strong>{t.none}</strong> {t.noneHelp}</p>
          <button type="button" className="btn btn--ghost btn--sm" onClick={reset}>{t.clear}</button>
        </div>
      )}
    </div>
  );
}
