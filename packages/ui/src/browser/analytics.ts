import { CONSENT_COOKIE, parseConsent, sanitizeEvent } from '@destin/core/analytics';

declare global {
  interface Window {
    dataLayer?: unknown[];
    gtag?: (...args: unknown[]) => void;
    __destinEvents?: { name: string; params: Record<string, unknown>; sent: boolean }[];
  }
}

export function readConsent() {
  const raw = document.cookie.split('; ').find((c) => c.startsWith(`${CONSENT_COOKIE}=`))?.slice(CONSENT_COOKIE.length + 1);
  return parseConsent(raw ? decodeURIComponent(raw) : null);
}

/**
 * Send an allow-listed, PII-free event. Events are only forwarded to GA4 when the visitor granted analytics consent
 * and GA4 is configured. Outside production every event is also recorded in window.__destinEvents, so automated
 * tests can verify instrumentation without any network traffic.
 */
export function track(name: string, params: Record<string, unknown> = {}): void {
  const e = sanitizeEvent(name, params);
  if (!e) return;
  const sent = readConsent()?.analytics === true && typeof window.gtag === 'function';
  if (sent) window.gtag!('event', e.name, e.params);
  if (document.documentElement.dataset.analyticsDebug === 'true') (window.__destinEvents ??= []).push({ ...e, sent });
}

/** Markup declares intent with data-track attributes; tel:, mailto: and map links are detected automatically. */
export function trackClicks() {
  document.addEventListener('click', (ev) => {
    const el = (ev.target as Element | null)?.closest?.<HTMLElement>('a,button');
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
  }, true);
}
