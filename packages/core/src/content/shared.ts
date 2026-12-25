import type { LinkItem, PageContent, Section } from '../types.ts';

export const REVIEWED = '2026-12-06';

export const FWC_LINKS: LinkItem[] = [
  { href: 'https://myfwc.com/boating/safety-education/faqs/', label: 'FWC boating education FAQ' },
  { href: 'https://myfwc.com/boating/safety-education/temporary-certificate/', label: 'FWC temporary certificate' },
  { href: 'https://myfwc.com/boating/regulations/liveries/', label: 'FWC livery rules and forms' },
  { href: 'https://www.flsenate.gov/Laws/Statutes/2026/327.54', label: 'Florida Statutes § 327.54' },
];

export const CONDITIONS_LINKS: LinkItem[] = [
  { href: 'https://www.weather.gov/', label: 'National Weather Service' },
  { href: 'https://tidesandcurrents.noaa.gov/', label: 'NOAA tides and currents' },
  { href: 'https://myfwc.com/boating/regulations/', label: 'Florida boating regulations' },
];

export const SAFETY_VIDEO = 'https://www.youtube.com/watch?v=40PAdV2yh08';

export const officialBoatingResources: Section = {
  type: 'resources',
  eyebrow: 'Official Florida resources',
  heading: 'Prepare before operating a boat.',
  body: [
    'For operation of a vessel with 10 horsepower or more, Florida generally requires operators born on or after January 1, 1988 to meet the boating education requirement and carry the appropriate proof and photo ID, subject to statutory exceptions. Check current FWC guidance and the operator’s eligibility rules.',
    'Rental businesses may have livery permit, insurance, rental agreement and mandatory pre-rental instruction requirements. Online guidance cannot replace the operator’s required instruction or signed attestation.',
  ],
  links: FWC_LINKS,
};

export const conditionsResources: Section = {
  type: 'resources',
  eyebrow: 'Check conditions before departure',
  heading: 'Know before you go.',
  body: [
    'Conditions change rapidly. Check official forecasts and follow the operator’s decision; a forecast is not a guarantee of safe boating or departure.',
  ],
  links: [...CONDITIONS_LINKS, { href: '/arrival/', label: 'Arrival and parking' }],
};

export const plannerCta: Section = {
  type: 'planner-cta',
  eyebrow: 'Plan before you book',
  heading: 'Make the day yours.',
  body: 'Check your date and group against the published limits, review any quote, then continue to the operator.',
};

export const bookingFaq: Section = {
  type: 'faq',
  eyebrow: 'Good to know',
  heading: 'Before you book.',
  intro: 'Check the total, cancellation conditions and required arrival time.',
  items: [
    { q: 'Where can I see the exact price?', a: 'The linked operator booking page (FareHarbor) shows the current rate for a selected product and date. This website does not publish prices that have not been confirmed by the operator.' },
    { q: 'Is a date selected on this website a reservation?', a: 'No. Dates chosen here are planning preferences only. Only the operator’s booking system can confirm availability and issue a reservation.' },
    { q: 'What should I bring?', a: 'Ask the operator for its equipment, safety and check-in requirements before departure.' },
  ],
};

interface LegalArgs {
  brandName: string;
  slug: 'privacy' | 'website-terms' | 'cookies' | 'accessibility' | 'operator-disclosure';
  operatorDisclosure?: { heading: string; body: string }[];
}

/**
 * Legal pages are drafts that reflect how this implementation actually behaves.
 * They remain noindex ("legal-pending") until reviewed and approved by counsel/owner.
 */
export function legalPage({ brandName, slug, operatorDisclosure }: LegalArgs): PageContent {
  const common = {
    slug,
    kind: 'legal' as const,
    indexing: 'legal-pending' as const,
    ogImage: `/assets/og/${slug}.jpg`,
    reviewed: REVIEWED,
    eyebrow: 'Information and legal',
  };
  switch (slug) {
    case 'privacy':
      return {
        ...common,
        title: `Privacy policy | ${brandName}`,
        description: `How ${brandName} handles website visitor information, enquiries and booking referrals. Draft pending legal approval.`,
        h1: 'Privacy policy',
        lead: 'Privacy notice for website visitors, enquiries and booking referrals.',
        breadcrumb: 'Privacy policy',
        ogImageAlt: `${brandName} — Privacy policy`,
        sections: [
          { type: 'prose', heading: 'Scope', body: ['This notice covers browsing this website, sending an enquiry and following a link to an operator’s booking system. The final controller identity, postal address, privacy contact and effective date must be approved before publication.'] },
          { type: 'prose', heading: 'Information we process', body: [
            'Enquiry form: your name, email address, optional phone number, topic, preferred date, group size and message. These are stored on our server so the team can reply, and are not added to analytics, URLs or logs.',
            'Security data: a keyed one-way hash of your network address is kept for a short period to limit abuse of the enquiry form. The raw address is not stored by the application.',
            'Analytics: only if analytics is configured and you choose to allow it, Google Analytics 4 receives page views and non-personal interaction events (for example “booking link opened”). No names, email addresses, phone numbers or message text are sent.',
          ] },
          { type: 'prose', heading: 'External booking, maps and video', body: ['FareHarbor and the named operators process reservations and payments under their own terms and privacy notices. Google Maps and YouTube content loads only after you request it. Review each provider’s notice before paying or sharing information.'] },
          { type: 'prose', heading: 'Retention, choices and requests', body: ['Proposed retention: enquiries are deleted or anonymised after a period approved by the business (default proposal: 12 months). You may ask for access, correction or deletion of your enquiry through the Contact page. Final retention periods, regional rights and request procedures require legal review.'] },
        ],
      };
    case 'cookies':
      return {
        ...common,
        title: `Cookies & tracking | ${brandName}`,
        description: `Which cookies and storage ${brandName} uses, and how to change your analytics choice. Draft pending legal approval.`,
        h1: 'Cookies & tracking',
        lead: 'What is stored in your browser, and how to change your choice at any time.',
        breadcrumb: 'Cookies & tracking',
        ogImageAlt: `${brandName} — Cookies & tracking`,
        sections: [
          { type: 'prose', heading: 'Strictly necessary', body: ['destin_consent — remembers your analytics choice (up to 180 days). Saved experiences are kept in your browser’s local storage only and never leave your device.'] },
          { type: 'prose', heading: 'Analytics (optional, off by default)', body: ['When configured by the business and only after you allow it, Google Analytics 4 may set _ga and _ga_<ID> cookies to measure visits and booking-link clicks. Google Consent Mode is set to “denied” until you choose otherwise. No advertising cookies are used.'] },
          { type: 'prose', heading: 'External services', body: ['Booking (FareHarbor), maps (Google Maps) and video (YouTube) are separate services. Maps and video are loaded only when you request them, and the provider’s own cookie policy then applies.'] },
          { type: 'prose', heading: 'Change your choice', body: ['Use the “Cookie preferences” button in the footer to allow or withdraw analytics at any time. Withdrawing deletes analytics cookies set on this domain.'] },
        ],
      };
    case 'website-terms':
      return {
        ...common,
        title: `Website terms of use | ${brandName}`,
        description: `Terms for using the ${brandName} website and following external reservation links. Draft pending legal approval.`,
        h1: 'Website terms of use',
        lead: 'Terms for using the website and following external reservation links.',
        breadcrumb: 'Website terms',
        ogImageAlt: `${brandName} — Website terms of use`,
        sections: [
          { type: 'prose', heading: 'Information and scope', body: ['This website helps visitors explore Destin water activities. The final operator legal identity and contracting role must be confirmed. Information on this website is not a reservation confirmation.'] },
          { type: 'prose', heading: 'Reservations and payment', body: ['The named provider sets availability, prices, inclusions, eligibility, cancellation and payment terms. Review the booking agreement shown in the provider’s checkout before paying. No combined packages are offered.'] },
          { type: 'prose', heading: 'Safety and operator rules', body: ['Follow applicable law and the operator’s instructions. General website information does not replace required pre-rental instruction, a signed rental agreement or official safety documentation.'] },
          { type: 'prose', heading: 'Ownership, acceptable use and disputes', body: ['The final terms must identify rights in text and media, permissible use, governing law, dispute procedure and any legally reviewed limitations. Nothing in these terms waives statutory consumer rights.'] },
        ],
      };
    case 'accessibility':
      return {
        ...common,
        title: `Accessibility statement | ${brandName}`,
        description: `${brandName}’s accessibility commitment, known limitations and how to get booking help.`,
        h1: 'Accessibility statement',
        lead: 'Our commitment to accessible online information and booking assistance.',
        breadcrumb: 'Accessibility',
        ogImageAlt: `${brandName} — Accessibility statement`,
        sections: [
          { type: 'prose', heading: 'Our goal', body: ['We aim to make this website usable by people with different access needs and target WCAG 2.2 level AA. The site supports keyboard navigation, visible focus, screen-reader landmarks, responsive layouts up to 400% zoom and reduced motion. Automated and manual checks are recorded in the QA report; full conformance has not yet been formally established.'] },
          { type: 'prose', heading: 'Reservation assistance', body: ['If a booking interface or a page is difficult to use, contact the team by phone through the Contact page. External providers such as FareHarbor manage their own interfaces.'] },
          { type: 'prose', heading: 'Feedback and known limitations', body: ['Tell us the affected page, browser and barrier. Known limitations: original photography and video (with captions) are not yet available; third-party checkout accessibility has not been reviewed. A formal accessibility contact and response time require owner approval.'] },
        ],
      };
    case 'operator-disclosure':
      return {
        ...common,
        title: `Booking provider disclosure | ${brandName}`,
        description: `Who handles your rental, payment and on-water service when you book through ${brandName}.`,
        h1: 'Booking provider disclosure',
        lead: 'Understand who handles your rental, payment and on-water service.',
        breadcrumb: 'Operator disclosure',
        ogImageAlt: `${brandName} — Booking provider disclosure`,
        sections: [
          ...(operatorDisclosure ?? []).map((d) => ({ type: 'prose' as const, heading: d.heading, body: [d.body] })),
          { type: 'prose', heading: 'Marina Cafe', body: ['Dining reservations are separate from boat rentals. No bundled price, discount or combined cancellation policy is offered.'] },
          { type: 'prose', heading: 'Before paying', body: ['Confirm the merchant of record, total price, inclusions, weather policy, contact details and eligibility in the provider’s checkout. This website does not take payments, hold inventory or confirm reservations.'] },
        ],
      };
  }
}
