import type { ServiceKind } from './types.ts';
import { getService } from './catalog.ts';

export const DESTIN_TIME_ZONE = 'America/Chicago';
export const MAX_PLANNING_DAYS = 365;

/** Today's calendar date in Destin (YYYY-MM-DD), independent of the visitor's time zone. */
export function destinToday(now: Date = new Date()): string {
  const parts = new Intl.DateTimeFormat('en-CA', { timeZone: DESTIN_TIME_ZONE, year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(now);
  const get = (t: string) => parts.find((p) => p.type === t)!.value;
  return `${get('year')}-${get('month')}-${get('day')}`;
}

function isIsoDate(s: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
  const d = new Date(`${s}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === s;
}

function daysBetween(a: string, b: string): number {
  return Math.round((Date.parse(`${b}T00:00:00Z`) - Date.parse(`${a}T00:00:00Z`)) / 86_400_000);
}

export interface PlanInput {
  serviceId: string;
  date?: string;
  guests?: number | string;
  quote?: number | string;
  extra?: number | string;
}

export type CapacityStatus =
  | 'within-published-maximum'
  | 'exceeds-published-maximum'
  | 'capacity-unknown';

export interface PlanResult {
  ok: boolean;
  errors: Partial<Record<'serviceId' | 'date' | 'guests' | 'quote' | 'extra', string>>;
  serviceId?: ServiceKind;
  capacityStatus?: CapacityStatus;
  publishedMaximum?: number | null;
  /** Booking handoff is only recommended when the combination is within published limits. */
  handoffRecommended: boolean;
  total?: number;
  perPerson?: number;
  notes: string[];
}

const SERVICE_IDS: ServiceKind[] = ['pontoon', 'double-decker', 'fishing'];

function toNumber(v: unknown): number | null {
  if (v === undefined || v === null || v === '') return null;
  const n = typeof v === 'number' ? v : Number(String(v).trim());
  return Number.isFinite(n) ? n : NaN;
}

export function evaluatePlan(input: PlanInput, now: Date = new Date(), allowed: ServiceKind[] = SERVICE_IDS): PlanResult {
  const errors: PlanResult['errors'] = {};
  const notes: string[] = [];
  if (!allowed.includes(input.serviceId as ServiceKind)) {
    errors.serviceId = 'Choose an experience.';
    return { ok: false, errors, handoffRecommended: false, notes };
  }
  const serviceId = input.serviceId as ServiceKind;
  const service = getService(serviceId);

  if (input.date) {
    const today = destinToday(now);
    if (!isIsoDate(input.date)) errors.date = 'Enter a valid date.';
    else if (input.date < today) errors.date = 'Choose today or a future date (Destin time).';
    else if (daysBetween(today, input.date) > MAX_PLANNING_DAYS) errors.date = `Choose a date within the next ${MAX_PLANNING_DAYS} days.`;
  }

  const guests = toNumber(input.guests);
  let capacityStatus: CapacityStatus | undefined;
  if (guests === null) errors.guests = 'Enter the number of people, including children.';
  else if (Number.isNaN(guests) || !Number.isInteger(guests) || guests < 1) errors.guests = 'Enter a whole number of 1 or more.';
  else if (guests > 99) errors.guests = 'For groups this large, contact the operator directly.';
  else {
    const max = service.capacity.value;
    if (max === null || service.capacity.status === 'unknown') {
      capacityStatus = 'capacity-unknown';
      notes.push('The group limit for this activity has not been published. Contact the operator before booking.');
    } else if (guests > max) {
      capacityStatus = 'exceeds-published-maximum';
      notes.push(`Your group is larger than the published maximum of ${max}. Contact the operator about options — do not split or overload a boat.`);
    } else {
      capacityStatus = 'within-published-maximum';
      notes.push(`Within the published maximum of ${max}. This is not an approved limit for every boat — confirm with the operator, including any driver or captain.`);
    }
  }

  const quote = toNumber(input.quote);
  const extra = toNumber(input.extra);
  if (quote !== null && (Number.isNaN(quote) || quote < 0 || quote > 100_000)) errors.quote = 'Enter a quote between 0 and 100,000.';
  if (extra !== null && (Number.isNaN(extra) || extra < 0 || extra > 100_000)) errors.extra = 'Enter an amount between 0 and 100,000.';

  const ok = Object.keys(errors).length === 0;
  let total: number | undefined;
  let perPerson: number | undefined;
  if (ok && (quote !== null || extra !== null)) {
    total = Math.round(((quote ?? 0) + (extra ?? 0)) * 100) / 100;
    if (guests && guests > 0) perPerson = Math.round((total / guests) * 100) / 100;
  }
  return {
    ok,
    errors,
    serviceId,
    capacityStatus,
    publishedMaximum: service.capacity.value,
    handoffRecommended: ok && capacityStatus === 'within-published-maximum',
    total,
    perPerson,
    notes,
  };
}

/** Pure cost split used by the rates calculator. Returns null for invalid input. */
export function splitCost(base: number, extra: number, people: number): number | null {
  if (![base, extra, people].every(Number.isFinite)) return null;
  if (base < 0 || extra < 0 || people < 1 || !Number.isInteger(people)) return null;
  return Math.round(((base + extra) / people) * 100) / 100;
}
