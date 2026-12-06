import type { BookingTarget, ServiceKind } from './types.ts';
import { bookingTargets, getOperator, getService } from './catalog.ts';
import type { RuntimeConfig } from './config.ts';

export const ALLOWED_BOOKING_HOSTS = ['fareharbor.com'] as const;

/**
 * Validate that a URL is one of the registered booking targets.
 * The application never builds booking URLs from user input and never appends
 * undocumented parameters (date, guests…) to the provider URL.
 */
export function isRegisteredBookingUrl(url: string): boolean {
  try {
    const u = new URL(url);
    if (u.protocol !== 'https:') return false;
    if (!ALLOWED_BOOKING_HOSTS.includes(u.hostname as (typeof ALLOWED_BOOKING_HOSTS)[number])) return false;
  } catch {
    return false;
  }
  return Object.values(bookingTargets).some((t) => t.url === url && t.status !== 'disabled');
}

export interface BookingHandoff {
  available: boolean;
  url: string | null;
  targetId: string;
  operatorName: string;
  operatorPhone: string | null;
  status: BookingTarget['status'] | 'disabled-by-config';
  disclosure: string;
}

export function getBookingHandoff(serviceId: ServiceKind, cfg: Pick<RuntimeConfig, 'bookingMode'>, overrideUrl?: string | null): BookingHandoff {
  const service = getService(serviceId);
  const target = bookingTargets[service.bookingTargetId]!;
  const operator = getOperator(service.operatorId);
  const url = overrideUrl && isRegisteredBookingUrl(overrideUrl) ? overrideUrl : target.url;
  const disabled = cfg.bookingMode === 'disabled' || target.status === 'disabled';
  return {
    available: !disabled,
    url: disabled ? null : url,
    targetId: target.id,
    operatorName: operator.name,
    operatorPhone: operator.phone.status !== 'unknown' && operator.phone.status !== 'conflict' ? operator.phone.value : null,
    status: disabled ? 'disabled-by-config' : target.status,
    disclosure: `Opens ${operator.name}’s booking page on FareHarbor in a new tab. Availability, final price and terms are confirmed there — nothing is reserved or charged on this website.`,
  };
}
