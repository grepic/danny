'use client';
import { useEffect, useRef, useState } from 'react';
import { usePathname } from 'next/navigation';
import type { NavGroup } from '@destin/core';

/**
 * Primary navigation. Groups are native <details> disclosures, so they work without
 * JavaScript; JS adds single-open behaviour, Escape/outside-click closing and the mobile drawer.
 */
export function Nav({ groups, extra, openLabel, closeLabel }: { groups: NavGroup[]; extra: { href: string; label: string }[]; openLabel: string; closeLabel: string }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const toggleRef = useRef<HTMLButtonElement>(null);
  const pathname = usePathname();

  useEffect(() => {
    setOpen(false);
    ref.current?.querySelectorAll('details[open]').forEach((d) => d.removeAttribute('open'));
  }, [pathname]);

  useEffect(() => {
    const root = ref.current;
    if (!root) return;
    const closeAll = (except?: Element) => root.querySelectorAll('details[open]').forEach((d) => d !== except && d.removeAttribute('open'));
    const onToggle = (e: Event) => {
      const d = e.target as HTMLDetailsElement;
      if (d.open) closeAll(d);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      const openD = root.querySelector('details[open]');
      if (openD) {
        openD.removeAttribute('open');
        (openD.querySelector('summary') as HTMLElement | null)?.focus();
      } else if (open) {
        setOpen(false);
        toggleRef.current?.focus();
      }
    };
    const onDoc = (e: MouseEvent) => {
      if (!root.contains(e.target as Node)) closeAll();
    };
    root.addEventListener('toggle', onToggle, true);
    document.addEventListener('keydown', onKey);
    document.addEventListener('click', onDoc);
    return () => {
      root.removeEventListener('toggle', onToggle, true);
      document.removeEventListener('keydown', onKey);
      document.removeEventListener('click', onDoc);
    };
  }, [open]);

  useEffect(() => {
    document.documentElement.classList.toggle('nav-open', open);
  }, [open]);

  const isCurrent = (href: string) => (href === '/' ? pathname === '/' : pathname?.startsWith(href));

  return (
    <div className="nav" ref={ref} data-open={open || undefined}>
      <button ref={toggleRef} type="button" className="nav__toggle" aria-expanded={open} aria-controls="primary-nav" onClick={() => setOpen((v) => !v)}>
        <span className="nav__toggle-bars" aria-hidden="true" />
        <span>{open ? closeLabel : openLabel}</span>
      </button>
      <nav id="primary-nav" className="nav__panel" aria-label="Main">
        <ul className="nav__list">
          {groups.map((g, i) => (
            <li key={i} className="nav__group">
              <details>
                <summary>
                  {g.label}
                  <span className="nav__chev" aria-hidden="true" />
                </summary>
                <ul className="nav__menu">
                  {g.links.map((l) => (
                    <li key={l.href + l.label}>
                      <a href={l.href} aria-current={isCurrent(l.href) ? 'page' : undefined}>
                        {l.label}
                      </a>
                    </li>
                  ))}
                </ul>
              </details>
            </li>
          ))}
          {extra.map((l) => (
            <li key={l.href}>
              <a className="nav__link" href={l.href} aria-current={isCurrent(l.href) ? 'page' : undefined}>
                {l.label}
              </a>
            </li>
          ))}
        </ul>
      </nav>
    </div>
  );
}
