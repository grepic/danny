'use client';
import { sanitizeEvent, parseConsent, CONSENT_COOKIE } from '@destin/core';

declare global {
  interface Window {
    dataLayer?: unknown[];
    gtag?: (...args: unknown[]) => void;
    __destinEvents?: { name: string; params: Record<string, unknown>; sent: boolean }[];
  }
}

export function readConsent() {
  if (typeof document === 'undefined') return null;
  const raw = document.cookie.split('; ').find((c) => c.startsWith(`${CONSENT_COOKIE}=`))?.slice(CONSENT_COOKIE.length + 1);
  return parseConsent(raw ? decodeURIComponent(raw) : null);
}

/**
 * Send an allow-listed, PII-free event. Events are only forwarded to GA4 when the visitor
 * granted analytics consent and GA4 is configured. In non-production builds every event is
 * also recorded in window.__destinEvents so automated tests can verify instrumentation
 * without any network traffic.
 */
export function track(name: string, params: Record<string, unknown> = {}): void {
  const e = sanitizeEvent(name, params);
  if (!e) return;
  const granted = readConsent()?.analytics === true;
  const sent = Boolean(granted && typeof window.gtag === 'function');
  if (sent) window.gtag!('event', e.name, e.params);
  if (process.env.NODE_ENV !== 'production' || document.documentElement.dataset.analyticsDebug === 'true') {
    (window.__destinEvents ??= []).push({ ...e, sent });
  }
}
