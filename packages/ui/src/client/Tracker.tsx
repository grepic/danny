'use client';
import { useEffect } from 'react';
import { track } from './analytics.ts';

/**
 * Delegated click instrumentation. Markup declares intent with data-track attributes,
 * so links keep working without JavaScript. tel:, mailto: and map links are detected automatically.
 */
export function Tracker() {
  useEffect(() => {
    function onClick(ev: MouseEvent) {
      const el = (ev.target as Element | null)?.closest?.('a,button') as HTMLElement | null;
      if (!el) return;
      const placement = el.closest('[data-placement]')?.getAttribute('data-placement') ?? 'page';
      const explicit = el.dataset.track;
      if (explicit) {
        const params: Record<string, string> = { placement };
        for (const [k, v] of Object.entries(el.dataset)) {
          if (k.startsWith('track') && k !== 'track' && v) params[k.slice(5).replace(/[A-Z]/g, (c) => '_' + c.toLowerCase()).replace(/^_/, '')] = v;
        }
        track(explicit, params);
        return;
      }
      const href = el.getAttribute('href') ?? '';
      if (href.startsWith('tel:')) track('phone_click', { placement, operator: el.dataset.operator ?? '' });
      else if (href.startsWith('mailto:')) track('email_click', { placement });
      else if (/google\.com\/maps/.test(href)) track('directions_click', { placement });
      else if (/marinacafe\.com/.test(href)) track('dining_referral', { placement });
    }
    document.addEventListener('click', onClick, { capture: true });
    return () => document.removeEventListener('click', onClick, { capture: true });
  }, []);
  return null;
}
