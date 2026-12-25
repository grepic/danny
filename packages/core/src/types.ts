/**
 * Domain model shared by both public applications and the admin.
 * Every business fact carries a verification status so the UI, structured data
 * and release gate can distinguish approved facts from published-but-unverified
 * claims and genuinely unknown values. Nothing here may be invented.
 */

export type BrandId = 'aloha' | 'rent-boats';

export type FactStatus =
  /** Confirmed by the owner in writing / through the admin approval workflow. */
  | 'approved'
  /** Publicly published by the business (e.g. existing website) but not yet confirmed by the owner. */
  | 'published-unverified'
  /** Conflicting public sources exist; must be resolved before release. */
  | 'conflict'
  /** No reliable source. Must not be displayed as fact. */
  | 'unknown';

export interface Fact<T> {
  value: T | null;
  status: FactStatus;
  /** Where the value came from (URL or document); required unless status is unknown. */
  source?: string;
  note?: string;
}

export interface PostalAddress {
  streetAddress: string;
  addressLocality: string;
  addressRegion: string;
  postalCode: string;
  addressCountry: 'US';
}

export type OperatorId = 'aloha' | 'double-fun' | 'black-diamond' | 'marina-cafe';

export interface Operator {
  id: OperatorId;
  name: string;
  /** Official website URL of the operator, if published. */
  website: Fact<string>;
  phone: Fact<string>;
  /** Description of the relationship to the Rent Boats brand (merchant, partner…). */
  relationship: Fact<string>;
  reviewsSearchUrl?: string;
  /** Short neutral description in the operator's own published terms. */
  summary: string;
}

export type BookingTargetStatus = 'published-unverified' | 'verified' | 'disabled';

export interface BookingTarget {
  id: string;
  operatorId: OperatorId;
  provider: 'fareharbor';
  /** Exact URL as published by the operator. Never augmented with arbitrary parameters. */
  url: string;
  status: BookingTargetStatus;
  source: string;
}

export type ServiceKind = 'pontoon' | 'double-decker' | 'fishing';

export interface Service {
  id: ServiceKind;
  slug: string;
  operatorId: OperatorId;
  kind: ServiceKind;
  name: string;
  shortName: string;
  tagline: string;
  summary: string;
  capacity: Fact<number>;
  /** Duration options offered — unknown until confirmed against FareHarbor. */
  durations: Fact<string[]>;
  departure: Fact<string>;
  pricing: Fact<string>;
  inclusions: Fact<string[]>;
  bookingTargetId: string;
  /** Which brands may present this service. */
  brands: BrandId[];
}

export interface NavLink {
  href: string;
  label: string;
  external?: boolean;
}

export interface NavGroup {
  label: string;
  links: NavLink[];
}

export interface Brand {
  id: BrandId;
  name: string;
  shortName: string;
  legalName: Fact<string>;
  domain: string;
  /** Canonical production origin. Overridable per environment with SITE_URL. */
  productionUrl: string;
  tagline: string;
  description: string;
  themeColor: string;
  phone: Fact<string>;
  email: Fact<string>;
  address: Fact<PostalAddress>;
  openingHours: Fact<string>;
  mapsUrl: string;
  /** Schema.org type: Aloha is a named local operator, Rent Boats an Organization until GBP eligibility is verified. */
  schemaType: 'LocalBusiness' | 'Organization';
  primaryBookingTargetId: string;
  primaryCtaLabel: string;
  nav: NavGroup[];
  footer: NavGroup[];
  serviceIds: ServiceKind[];
  foundedClaim?: Fact<string>;
}

/* ------------------------------------------------------------------ */
/* Page content model                                                   */
/* ------------------------------------------------------------------ */

export type Indexing =
  /** Eligible for indexing after owner approval and release gate pass. */
  | 'candidate'
  /** Legal draft — remains noindex until legal approval. */
  | 'legal-pending'
  /** Utility page (search, planner, 404) — never indexed. */
  | 'utility'
  /** Private design/review route — never public in production. */
  | 'private';

export type PageKind =
  | 'home'
  | 'fleet'
  | 'service'
  | 'rates'
  | 'compare'
  | 'plan'
  | 'guide'
  | 'article'
  | 'gallery'
  | 'contact'
  | 'search'
  | 'legal'
  | 'components';

export interface LinkItem {
  href: string;
  label: string;
}

export interface CardItem {
  kicker?: string;
  title: string;
  body: string;
  href?: string;
}

export type Section =
  | {
      type: 'cards';
      eyebrow?: string;
      heading: string;
      intro?: string;
      items: CardItem[];
      links?: LinkItem[];
    }
  | { type: 'steps'; eyebrow?: string; heading: string; items: CardItem[] }
  | { type: 'faq'; eyebrow?: string; heading: string; intro?: string; items: { q: string; a: string }[] }
  | { type: 'local'; eyebrow?: string; heading: string; body: string; links?: LinkItem[] }
  | { type: 'prose'; heading: string; body: string[] }
  | { type: 'resources'; eyebrow?: string; heading: string; body: string[]; links?: LinkItem[] }
  | { type: 'checklist'; eyebrow?: string; heading: string; intro?: string; items: string[] }
  | { type: 'cost-split'; heading: string; intro: string }
  | { type: 'map'; heading: string; intro: string }
  | { type: 'planner-cta'; eyebrow?: string; heading: string; body: string };

/** A text that belongs to a fixed layout position. A line break in `text` is kept; *asterisks* mark emphasised words. */
export interface TextBlock {
  key: string;
  label: string;
  text: string;
}

/** A fixed layout part of a page (home page) that the admin can reorder or hide. */
export interface PagePart {
  key: string;
  label: string;
  hidden?: boolean;
}

export interface PageContent {
  slug: string; // '' for home
  kind: PageKind;
  serviceId?: ServiceKind;
  /** <title> */
  title: string;
  description: string;
  h1: string;
  eyebrow?: string;
  lead?: string;
  breadcrumb: string;
  indexing: Indexing;
  /** Search index keywords beyond visible text. */
  keywords?: string[];
  heroSlot?: string;
  primaryCta?: LinkItem;
  sections: Section[];
  /** Texts of the page's fixed layout parts (hero slogan, home page features …). */
  blocks?: TextBlock[];
  /** Order of the layout parts below the hero; the part "sections" stands for `sections`. */
  parts?: PagePart[];
  /** Created in the admin (not part of the content files). */
  custom?: boolean;
  ogImage: string;
  ogImageAlt: string;
  /** Last substantive content review (ISO date). */
  reviewed: string;
}

export interface MediaSlot {
  slot: string;
  brand: BrandId;
  page: string;
  category: string;
  context: string;
  eligible_owners: string[];
  primary: boolean;
  status: string;
}
