'use client';
import { useEffect, useRef, useState, type ReactNode } from 'react';

/** Column toggles for a server-rendered comparison grid (children carry data-compare-col="id"). */
export function CompareToggles({ options, children }: { options: { id: string; label: string }[]; children: ReactNode }) {
  const [selected, setSelected] = useState<string[]>(options.map((o) => o.id));
  const grid = useRef<HTMLDivElement>(null);
  const toggle = (id: string) => setSelected((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id]));

  useEffect(() => {
    grid.current?.querySelectorAll<HTMLElement>('[data-compare-col]').forEach((el) => {
      el.hidden = !selected.includes(el.dataset.compareCol ?? '');
    });
  }, [selected]);

  return (
    <div className="compare">
      <fieldset className="compare__picker">
        <legend>Show in comparison</legend>
        {options.map((o) => (
          <label key={o.id} className="chip">
            <input type="checkbox" checked={selected.includes(o.id)} onChange={() => toggle(o.id)} />
            <span>{o.label}</span>
          </label>
        ))}
      </fieldset>
      <p className="sr-only" role="status" aria-live="polite">
        {selected.length} of {options.length} shown
      </p>
      {selected.length === 0 && (
        <div className="empty">
          <p>
            <strong>Nothing selected.</strong> Choose one or more options above to compare.
          </p>
        </div>
      )}
      <div className="compare__grid" ref={grid} style={{ ['--cols' as string]: String(Math.max(1, selected.length)) }}>
        {children}
      </div>
    </div>
  );
}
