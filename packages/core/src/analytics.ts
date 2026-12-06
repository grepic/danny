/**
 * Consent-aware analytics contract. Only allow-listed, non-personal events are sent.
 * A booking handoff is NEVER a purchase; purchase events must come from the booking
 * provider's authoritative completion data (see docs/ANALYTICS.md).
 */
export const ANALYTICS_EVENTS = {
  booking_handoff: ['service_id', 'operator', 'target_id', 'placement'],
  phone_click: ['placement', 'operator'],
  email_click: ['placement'],
  directions_click: ['placement'],
  inquiry_submit: ['topic'],
  dining_referral: ['placement'],
  service_select: ['service_id', 'placement'],
  planner_complete: ['service_id', 'capacity_status'],
  search: ['result_count'],
  share: ['method', 'service_id'],
  save_experience: ['service_id'],
  map_load: ['placement'],
} as const;

export type AnalyticsEventName = keyof typeof ANALYTICS_EVENTS;
export type AnalyticsParams = Record<string, string | number | boolean>;

const PII_PATTERNS = [/@/, /\+?\d[\d\s().-]{7,}\d/, /\b\d{5}(-\d{4})?\b.*\b\d{5}\b/];

export function isAnalyticsEvent(name: string): name is AnalyticsEventName {
  return Object.prototype.hasOwnProperty.call(ANALYTICS_EVENTS, name);
}

/** Drop unknown params, truncate strings and remove anything that looks like PII. */
export function sanitizeEvent(name: string, params: Record<string, unknown> = {}): { name: AnalyticsEventName; params: AnalyticsParams } | null {
  if (!isAnalyticsEvent(name)) return null;
  const allowed = ANALYTICS_EVENTS[name] as readonly string[];
  const out: AnalyticsParams = {};
  for (const key of allowed) {
    const v = params[key];
    if (v === undefined || v === null) continue;
    if (typeof v === 'number' && Number.isFinite(v)) out[key] = v;
    else if (typeof v === 'boolean') out[key] = v;
    else if (typeof v === 'string') {
      const s = v.slice(0, 64);
      if (PII_PATTERNS.some((re) => re.test(s))) continue;
      out[key] = s;
    }
  }
  return { name, params: out };
}

/* ---------------- Consent ---------------- */

export const CONSENT_COOKIE = 'destin_consent';
export const CONSENT_VERSION = 1;
export const CONSENT_MAX_AGE_DAYS = 180;

export interface ConsentState {
  version: number;
  analytics: boolean;
  /** ISO timestamp of the decision */
  decidedAt: string;
}

export function serializeConsent(c: ConsentState): string {
  return `v${c.version}.a${c.analytics ? 1 : 0}.${encodeURIComponent(c.decidedAt)}`;
}

export function parseConsent(raw: string | undefined | null): ConsentState | null {
  if (!raw) return null;
  const m = /^v(\d+)\.a([01])\.(.+)$/.exec(raw);
  if (!m) return null;
  const version = Number(m[1]);
  if (version !== CONSENT_VERSION) return null; // re-ask when policy version changes
  const decidedAt = decodeURIComponent(m[3]!);
  if (Number.isNaN(Date.parse(decidedAt))) return null;
  return { version, analytics: m[2] === '1', decidedAt };
}
