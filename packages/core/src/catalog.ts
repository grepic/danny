import type { BookingTarget, Operator, OperatorId, Service, ServiceKind } from './types.ts';

/**
 * Operators, booking targets and services.
 * Values are taken from the v0.21 source package and its LOCAL-SEO audit.
 * Statuses deliberately stay "published-unverified" until the owner approves them in the admin.
 */

const RB_HOME = 'https://rentboatsdestinfl.com/ (v0.21 source audit, 2026-12-04)';

export const operators: Record<OperatorId, Operator> = {
  aloha: {
    id: 'aloha',
    name: 'Aloha Pontoon Rentals',
    website: { value: 'https://alohapontoonrentals.com/', status: 'published-unverified', source: RB_HOME },
    phone: { value: '+1-850-269-3333', status: 'published-unverified', source: RB_HOME },
    relationship: {
      value: 'Pontoon rental operator listed on Rent Boats Destin FL',
      status: 'published-unverified',
      source: RB_HOME,
    },
    reviewsSearchUrl:
      'https://www.google.com/maps/search/?api=1&query=Aloha+Pontoon+Rentals+404+Harbor+Blvd+Destin+FL',
    summary: 'Pontoon rentals from Destin Harbor; Bentley pontoons and optional drivers are advertised.',
  },
  'double-fun': {
    id: 'double-fun',
    name: 'Double Fun Watersports',
    website: {
      value: 'https://www.doublefunwatersports.com/',
      status: 'published-unverified',
      source: 'https://www.doublefunwatersports.com/contact.html',
    },
    phone: {
      value: null,
      status: 'conflict',
      source: 'https://www.doublefunwatersports.com/contact.html',
      note: 'Operator lists 850-316-4224; Rent Boats publishes 850-910-3636 for waterslide enquiries. Owner must confirm which number to show.',
    },
    relationship: {
      value: null,
      status: 'unknown',
      note: 'Commercial relationship, merchant of record and media rights with Rent Boats must be confirmed.',
    },
    reviewsSearchUrl:
      'https://www.google.com/maps/search/?api=1&query=Double+Fun+Watersports+Destin+Harbor+FL',
    summary: 'Double-decker waterslide boats; departures advertised from Destin Harbor and Okaloosa Island.',
  },
  'black-diamond': {
    id: 'black-diamond',
    name: 'Black Diamond Fishing Charters',
    website: {
      value: 'https://fishingboatsdestin.com/',
      status: 'published-unverified',
      source: 'https://fishingboatsdestin.com/',
    },
    phone: { value: '+1-850-654-0005', status: 'published-unverified', source: 'https://fishingboatsdestin.com/' },
    relationship: {
      value: null,
      status: 'unknown',
      note: 'Named service provider on Rent Boats; not asserted as a subsidiary.',
    },
    reviewsSearchUrl:
      'https://www.google.com/maps/search/?api=1&query=Black+Diamond+Fishing+Charters+Destin+Florida',
    summary: 'Bay, nearshore, offshore and family fishing trips aboard a published 36-foot power catamaran.',
  },
  'marina-cafe': {
    id: 'marina-cafe',
    name: 'Marina Cafe',
    website: { value: 'https://marinacafe.com/', status: 'published-unverified', source: 'https://marinacafe.com/' },
    phone: { value: null, status: 'unknown' },
    relationship: {
      value: null,
      status: 'unknown',
      note: 'Dining referral only. No package, discount or combined booking until approved by both businesses.',
    },
    summary: 'Independent waterfront restaurant in Destin. Reservations are made directly with the restaurant.',
  },
};

/** The only external booking destinations the applications will ever link to. */
export const bookingTargets: Record<string, BookingTarget> = {
  'aloha-fareharbor': {
    id: 'aloha-fareharbor',
    operatorId: 'aloha',
    provider: 'fareharbor',
    url: 'https://fareharbor.com/embeds/book/alohapontoonrentals/?full-items=yes',
    status: 'published-unverified',
    source: 'BOOKING-CTA-INVENTORY-v0.21.json — published on original Rent Boats site; live checkout untested',
  },
  'double-fun-fareharbor': {
    id: 'double-fun-fareharbor',
    operatorId: 'double-fun',
    provider: 'fareharbor',
    url: 'https://fareharbor.com/embeds/book/doublefunwatersports-dockside/items/351504/?flow=no&full-items=yes',
    status: 'published-unverified',
    source: 'BOOKING-CTA-INVENTORY-v0.21.json — published on original Rent Boats site; live checkout untested',
  },
  'black-diamond-fareharbor': {
    id: 'black-diamond-fareharbor',
    operatorId: 'black-diamond',
    provider: 'fareharbor',
    url: 'https://fareharbor.com/embeds/book/fishingboatsdestin/?full-items=yes',
    status: 'published-unverified',
    source: 'BOOKING-CTA-INVENTORY-v0.21.json — published on original Rent Boats site; live checkout untested',
  },
};

export const services: Record<ServiceKind, Service> = {
  pontoon: {
    id: 'pontoon',
    slug: 'pontoon',
    operatorId: 'aloha',
    kind: 'pontoon',
    name: 'Pontoon rentals',
    shortName: 'Pontoon',
    tagline: 'A relaxed day on the water with family and friends.',
    summary:
      'Plan your own relaxed pontoon day from Destin Harbor. Aloha advertises Bentley pontoons and an optional paid driver.',
    capacity: {
      value: 12,
      status: 'published-unverified',
      source: RB_HOME,
      note: 'Published maximum only. The approved limit of the assigned boat — including any driver — must be confirmed.',
    },
    durations: {
      value: null,
      status: 'unknown',
      note: 'Half-day / full-day options appear in the design source but are not confirmed against FareHarbor.',
    },
    departure: { value: 'Destin Harbor', status: 'published-unverified', source: RB_HOME },
    pricing: { value: null, status: 'unknown', note: 'Live rates are shown only in the operator booking system.' },
    inclusions: { value: null, status: 'unknown' },
    bookingTargetId: 'aloha-fareharbor',
    brands: ['aloha', 'rent-boats'],
  },
  'double-decker': {
    id: 'double-decker',
    slug: 'double-decker',
    operatorId: 'double-fun',
    kind: 'double-decker',
    name: 'Double-decker waterslide boats',
    shortName: 'Double-decker',
    tagline: 'Waterslide adventures with Double Fun Watersports.',
    summary:
      'A double-decker boat with waterslides from Double Fun Watersports. Two slides and optional drivers are advertised.',
    capacity: {
      value: 14,
      status: 'published-unverified',
      source: RB_HOME,
      note: 'Published maximum only. Verify the exact vessel, captain arrangement and passenger limit.',
    },
    durations: { value: null, status: 'unknown' },
    departure: {
      value: 'Destin Harbor or Okaloosa Island (operator lists multiple launch points)',
      status: 'published-unverified',
      source: 'https://www.doublefunwatersports.com/contact.html',
    },
    pricing: { value: null, status: 'unknown', note: 'Live rates are shown only in the operator booking system.' },
    inclusions: { value: null, status: 'unknown' },
    bookingTargetId: 'double-fun-fareharbor',
    brands: ['rent-boats'],
  },
  fishing: {
    id: 'fishing',
    slug: 'fishing',
    operatorId: 'black-diamond',
    kind: 'fishing',
    name: 'Fishing charters',
    shortName: 'Fishing',
    tagline: 'Bay, nearshore, offshore and family fishing trips from Black Diamond.',
    summary:
      'Black Diamond Fishing Charters publishes bay, nearshore, offshore and child-focused trips aboard a 36-foot power catamaran.',
    capacity: {
      value: null,
      status: 'unknown',
      note: 'Fishing party limit depends on the assigned charter and has not been published or verified.',
    },
    durations: { value: null, status: 'unknown' },
    departure: { value: null, status: 'unknown', note: 'Confirm dock with the charter operator.' },
    pricing: { value: null, status: 'unknown', note: 'Live rates are shown only in the operator booking system.' },
    inclusions: {
      value: ['Standard fishing supplies', 'Fuel', 'Fish cleaning'],
      status: 'published-unverified',
      source: 'https://fishingboatsdestin.com/',
      note: 'Food, drinks and captain gratuity are published as separate. Confirm for your trip.',
    },
    bookingTargetId: 'black-diamond-fareharbor',
    brands: ['rent-boats'],
  },
};

export function getService(id: ServiceKind): Service {
  return services[id];
}

export function getOperator(id: OperatorId): Operator {
  return operators[id];
}

export function getBookingTarget(id: string): BookingTarget | undefined {
  return bookingTargets[id];
}
