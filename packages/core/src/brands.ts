import type { Brand, BrandId, NavGroup } from './types.ts';

const RB_HOME = 'https://rentboatsdestinfl.com/ (v0.21 source audit, 2026-12-04)';

const ADDRESS_NOTE =
  '404 Harbor Blvd is published on rentboatsdestinfl.com and corroborated by directories; an older listing shows 194 Harbor Blvd. Owner must confirm address and map pin.';

const legalLinks = [
  { href: '/privacy/', label: 'Privacy policy' },
  { href: '/website-terms/', label: 'Website terms' },
  { href: '/cookies/', label: 'Cookies & tracking' },
  { href: '/accessibility/', label: 'Accessibility' },
  { href: '/operator-disclosure/', label: 'Booking provider disclosure' },
];

const alohaNav: NavGroup[] = [
  {
    label: 'Explore',
    links: [
      { href: '/fleet/', label: 'Our boats' },
      { href: '/pontoon/', label: 'Pontoon rentals' },
      { href: '/compare/', label: 'Compare durations' },
      { href: '/rates/', label: 'Rates & availability' },
    ],
  },
  {
    label: 'Plan your day',
    links: [
      { href: '/crab-island/', label: 'Crab Island' },
      { href: '/guide/', label: 'Trip guide' },
      { href: '/arrival/', label: 'Arrival & parking' },
      { href: '/safety/', label: 'Safety & requirements' },
      { href: '/faq/', label: 'FAQ' },
      { href: '/plan/', label: 'Trip planner' },
    ],
  },
  {
    label: 'Discover',
    links: [
      { href: '/gallery/', label: 'Gallery' },
      { href: '/boat-and-dine/', label: 'Boat & Dine' },
      { href: '/about/', label: 'About Aloha' },
      { href: '/reviews/', label: 'Guest reviews' },
    ],
  },
];

const rentBoatsNav: NavGroup[] = [
  {
    label: 'Experiences',
    links: [
      { href: '/fleet/', label: 'All experiences' },
      { href: '/pontoon/', label: 'Pontoon rentals' },
      { href: '/double-decker/', label: 'Double-decker slide boats' },
      { href: '/fishing/', label: 'Fishing charters' },
      { href: '/compare/', label: 'Compare activities' },
      { href: '/rates/', label: 'Rates & availability' },
    ],
  },
  {
    label: 'Plan',
    links: [
      { href: '/plan/', label: 'Trip planner' },
      { href: '/crab-island/', label: 'Crab Island' },
      { href: '/guide/', label: 'Trip guide' },
      { href: '/arrival/', label: 'Arrival & departure points' },
      { href: '/safety/', label: 'Safety by activity' },
      { href: '/faq/', label: 'FAQ' },
    ],
  },
  {
    label: 'About',
    links: [
      { href: '/about/', label: 'How Rent Boats works' },
      { href: '/reviews/', label: 'Choosing a provider' },
      { href: '/gallery/', label: 'Gallery' },
      { href: '/boat-and-dine/', label: 'Boat & Dine' },
    ],
  },
];

export const brands: Record<BrandId, Brand> = {
  aloha: {
    id: 'aloha',
    name: 'Aloha Pontoon Rentals',
    shortName: 'Aloha',
    legalName: {
      value: null,
      status: 'unknown',
      note: 'Legal entity / DBA must be confirmed from official records.',
    },
    domain: 'alohapontoonrentals.com',
    productionUrl: 'https://alohapontoonrentals.com',
    tagline: 'A little more paradise.',
    description:
      'Pontoon outings from Destin Harbor for families and friends planning time on the water near Crab Island.',
    themeColor: '#123B39',
    phone: { value: '+1-850-269-3333', status: 'published-unverified', source: RB_HOME },
    email: { value: null, status: 'unknown', note: 'No Aloha-specific email address is published.' },
    address: {
      value: {
        streetAddress: '404 Harbor Blvd',
        addressLocality: 'Destin',
        addressRegion: 'FL',
        postalCode: '32541',
        addressCountry: 'US',
      },
      status: 'conflict',
      source: RB_HOME,
      note: ADDRESS_NOTE,
    },
    openingHours: { value: null, status: 'unknown', note: 'Hours and seasonal hours not published or verified.' },
    mapsUrl: 'https://www.google.com/maps/search/?api=1&query=404+Harbor+Blvd+Destin+FL+32541',
    schemaType: 'LocalBusiness',
    primaryBookingTargetId: 'aloha-fareharbor',
    primaryCtaLabel: 'Check availability',
    nav: alohaNav,
    footer: [
      alohaNav[0]!,
      alohaNav[1]!,
      { label: 'Information', links: [{ href: '/contact/', label: 'Contact' }, { href: '/policies/', label: 'Booking & weather' }, ...legalLinks] },
    ],
    serviceIds: ['pontoon'],
    foundedClaim: {
      value: '2008',
      status: 'published-unverified',
      source: RB_HOME,
      note: 'Rent Boats describes Aloha as serving families since 2008. Awaiting owner confirmation.',
    },
  },
  'rent-boats': {
    id: 'rent-boats',
    name: 'Rent Boats Destin FL',
    shortName: 'Rent Boats',
    legalName: {
      value: null,
      status: 'unknown',
      note: 'Legal entity / DBA and relationship to the listed operators must be confirmed.',
    },
    domain: 'rentboatsdestinfl.com',
    productionUrl: 'https://rentboatsdestinfl.com',
    tagline: 'Go beyond the shore.',
    description:
      'Compare Destin water activities from named operators — Aloha pontoon rentals, Double Fun waterslide boats and Black Diamond fishing charters.',
    themeColor: '#102B39',
    phone: { value: '+1-850-910-3636', status: 'published-unverified', source: RB_HOME },
    email: { value: 'destinmarine@gmail.com', status: 'published-unverified', source: RB_HOME },
    address: {
      value: {
        streetAddress: '404 Harbor Blvd',
        addressLocality: 'Destin',
        addressRegion: 'FL',
        postalCode: '32541',
        addressCountry: 'US',
      },
      status: 'conflict',
      source: RB_HOME,
      note: ADDRESS_NOTE,
    },
    openingHours: { value: null, status: 'unknown' },
    mapsUrl: 'https://www.google.com/maps/search/?api=1&query=404+Harbor+Blvd+Destin+FL+32541',
    schemaType: 'Organization',
    primaryBookingTargetId: 'aloha-fareharbor',
    primaryCtaLabel: 'Find your boat',
    nav: rentBoatsNav,
    footer: [
      rentBoatsNav[0]!,
      rentBoatsNav[1]!,
      { label: 'Information', links: [{ href: '/contact/', label: 'Contact' }, { href: '/policies/', label: 'Booking terms' }, ...legalLinks] },
    ],
    serviceIds: ['pontoon', 'double-decker', 'fishing'],
  },
};

export function getBrand(id: BrandId): Brand {
  return brands[id];
}

/** Format an E.164-ish "+1-850-269-3333" phone into display and tel: forms. */
export function formatPhone(phone: string): { display: string; href: string } {
  const digits = phone.replace(/\D/g, '');
  const local = digits.length === 11 && digits.startsWith('1') ? digits.slice(1) : digits;
  const display = local.length === 10 ? `${local.slice(0, 3)}-${local.slice(3, 6)}-${local.slice(6)}` : phone;
  return { display, href: `tel:+${digits.length === 10 ? '1' + digits : digits}` };
}
