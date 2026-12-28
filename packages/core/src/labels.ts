import { z } from 'zod';
import type { BrandId } from './types.ts';
import { brands } from './brands.ts';

/**
 * Short interface texts: buttons, form labels, headings of tools. The key is "group.name"; `{word}` marks a value the
 * site fills in and must stay in the text. Legal and safety notices (what FareHarbor does, "planning only", cookie
 * consent, "form unavailable") are not listed on purpose: they must match what the software really does.
 */
export interface LabelDef {
  key: string;
  label: string;
  text: string;
}
export const LABEL_GROUPS: Record<string, string> = {
  menu: 'Header, footer and phone bar',
  home: 'Home page buttons',
  quick: 'Quick planner (home page)',
  card: 'Boat cards',
  book: 'Booking panel',
  facts: 'Boat facts',
  link: 'Links and small buttons',
  rates: 'Rates page',
  compare: 'Comparison page',
  form: 'Contact form',
  plan: 'Trip planner',
  filter: 'Boat filter',
  search: 'Search page',
  tools: 'Calculator, checklist and map',
  lost: 'Page not found (404)',
  pause: 'Maintenance page',
};

type Row = [key: string, label: string, text: string];
const COMMON: Row[] = [
  ['menu.open', 'Menu button on a phone', 'Menu'],
  ['menu.close', 'Menu button when open', 'Close'],
  ['menu.search', 'Footer link: search', 'Search'],
  ['menu.cookies', 'Footer link: cookies', 'Cookie preferences'],
  ['menu.disclosure', 'Footer link: booking provider', 'Booking provider disclosure'],
  ['menu.hours', 'Footer: opening hours', 'Hours: {hours}'],
  ['menu.call', 'Phone bar: call', 'Call'],
  ['menu.book', 'Phone bar: book', 'Check availability'],
  ['menu.contact', 'Phone bar when booking is off', 'Contact us'],
  ['quick.experience', 'Field: experience', '01 / Experience'],
  ['quick.date', 'Field: date', '02 / Preferred date'],
  ['quick.people', 'Field: people', '03 / People'],
  ['quick.example', 'Example in the people field', 'e.g. 6'],
  ['quick.button', 'Button', 'Check my plan'],
  ['card.capacity', 'Row: capacity', 'Capacity'],
  ['card.price', 'Row: price', 'Price'],
  ['card.priceValue', 'Price text', 'Live rate at checkout'],
  ['card.more', 'Link', 'Explore details'],
  ['card.guide', 'Small heading of the guide card', 'Destination guide'],
  ['card.guideMore', 'Link of the guide card', 'Read the guide'],
  ['book.eyebrow', 'Small heading', 'Book with the operator'],
  ['book.heading', 'Heading', 'Check live availability'],
  ['book.noPrice', 'Text when no price is approved', 'Rates, fees and open dates are shown in the operator’s booking system.'],
  ['book.button', 'Main button', 'Check availability'],
  ['book.call', 'Call button', 'Call {phone}'],
  ['book.plan', 'Planner button', 'Plan date & group first'],
  ['facts.activity', 'Row: activity', 'Activity'],
  ['facts.operator', 'Row: operator', 'Operator'],
  ['facts.departure', 'Row: departure', 'Departure'],
  ['facts.capacity', 'Row: capacity', 'Published capacity'],
  ['facts.durations', 'Row: durations', 'Durations'],
  ['facts.durationsValue', 'Durations text', 'Shown in the booking system'],
  ['facts.price', 'Row: price', 'Price'],
  ['facts.priceValue', 'Price text', 'Live rate in the operator’s checkout'],
  ['facts.inclusions', 'Row: inclusions', 'Published inclusions'],
  ['link.save', 'Save button', 'Save'],
  ['link.saved', 'Save button when saved', 'Saved'],
  ['link.share', 'Share button', 'Share'],
  ['link.email', 'Share by email', 'Email'],
  ['link.copied', 'Message after copying', 'Link copied'],
  ['link.more', 'Link on cards', 'Learn more'],
  ['link.details', 'Link on steps', 'Details'],
  ['link.website', 'Link to another website', 'Visit website'],
  ['link.planner', 'Planner banner button', 'Open trip planner'],
  ['link.gallery', 'Button on the empty gallery', 'Explore the experiences'],
  ['rates.live', 'Price text', 'Live rate in checkout'],
  ['rates.note', 'Text under the price', 'Final price, fees, availability and terms are set by the operator.'],
  ['rates.button', 'Button', 'Check rates'],
  ['rates.ask', 'Button when booking is off', 'Ask for a quote'],
  ['rates.heading', 'Heading above the price tables', 'Seasonal, weekend and holiday rates'],
  ['compare.legend', 'Heading of the switches', 'Show in comparison'],
  ['compare.empty', 'Nothing chosen – bold', 'Nothing selected.'],
  ['compare.emptyHelp', 'Nothing chosen – help', 'Choose one or more options above to compare.'],
  ['compare.book', 'Booking button', 'Check options'],
  ['form.required', 'Note above the form', 'Fields marked * are required. Please don’t include payment details.'],
  ['form.name', 'Field: name', 'Name *'],
  ['form.email', 'Field: email', 'Email *'],
  ['form.phone', 'Field: phone', 'Phone (optional)'],
  ['form.topic', 'Field: topic', 'Topic *'],
  ['form.topicRental', 'Topic 1', 'Choosing a rental or activity'],
  ['form.topicBooking', 'Topic 2', 'Question about a booking'],
  ['form.topicArrival', 'Topic 3', 'Arrival and parking'],
  ['form.topicAccessibility', 'Topic 4', 'Accessibility or special request'],
  ['form.topicOther', 'Topic 5', 'Other question'],
  ['form.activity', 'Field: activity', 'Activity'],
  ['form.activityNone', 'Activity: not chosen', 'Not sure yet'],
  ['form.date', 'Field: date', 'Preferred date'],
  ['form.guests', 'Field: people', 'People'],
  ['form.message', 'Field: message', 'Message *'],
  ['form.send', 'Send button', 'Send message'],
  ['form.sending', 'Send button while sending', 'Sending…'],
  ['form.sent', 'Heading after sending', 'Thank you — your message was received.'],
  ['form.again', 'Button after sending', 'Send another message'],
  ['plan.step1', 'Progress 1', '01 · Experience'],
  ['plan.step2', 'Progress 2', '02 · Cost preview'],
  ['plan.step3', 'Progress 3', '03 · Ready to book'],
  ['plan.choose', 'Heading of part 1', 'Choose your day'],
  ['plan.experience', 'Field: experience', 'Experience'],
  ['plan.date', 'Field: date', 'Preferred date (Destin time)'],
  ['plan.people', 'Field: people', 'People, including children *'],
  ['plan.quote', 'Heading of part 2', 'Review a quote (optional)'],
  ['plan.total', 'Field: quoted total', 'Quoted total (USD)'],
  ['plan.fees', 'Field: other fees', 'Other confirmed fees (USD)'],
  ['plan.button', 'Button', 'Prepare my summary'],
  ['plan.trip', 'Summary – small heading', 'Your trip'],
  ['plan.summary', 'Summary – heading', 'Plan summary'],
  ['plan.sDate', 'Summary: date', 'Date'],
  ['plan.sPeople', 'Summary: people', 'People'],
  ['plan.sTotal', 'Summary: total', 'Entered total'],
  ['plan.sPerPerson', 'Summary: per person', 'Per person'],
  ['plan.continue', 'Booking button', 'Continue to {operator} booking'],
  ['plan.call', 'Call button', 'Call {operator}: {phone}'],
  ['plan.enquiry', 'Contact button', 'Send an enquiry'],
  ['filter.search', 'Field: search', 'Search'],
  ['filter.example', 'Example in the search field', 'e.g. slide, family, fishing'],
  ['filter.type', 'Field: type', 'Type'],
  ['filter.all', 'Type: all', 'All'],
  ['filter.sort', 'Field: sort', 'Sort'],
  ['filter.featured', 'Sort: featured', 'Featured'],
  ['filter.az', 'Sort: A–Z', 'Name A–Z'],
  ['filter.za', 'Sort: Z–A', 'Name Z–A'],
  ['filter.reset', 'Reset button', 'Reset'],
  ['filter.none', 'No match – bold', 'No options match.'],
  ['filter.noneHelp', 'No match – help', 'Try a different word or clear the filters.'],
  ['filter.clear', 'No match – button', 'Clear filters'],
  ['search.label', 'Field label', 'Search all pages'],
  ['search.example', 'Example in the field', 'e.g. parking, life jackets, waterslide'],
  ['search.button', 'Button', 'Search'],
  ['search.none', 'No results', 'No results for “{query}”.'],
  ['search.help', 'No results – help', 'Try a shorter word, or start from one of these:'],
  ['tools.splitEyebrow', 'Calculator – small heading', 'Transparent planning'],
  ['tools.splitTotal', 'Calculator: total', 'Quoted rental total (USD)'],
  ['tools.splitExtra', 'Calculator: other costs', 'Other confirmed costs (USD)'],
  ['tools.splitPeople', 'Calculator: people', 'People sharing'],
  ['tools.splitResult', 'Calculator: above the result', 'Estimated split'],
  ['tools.splitPer', 'Calculator: below the result', 'per person'],
  ['tools.splitEmpty', 'Calculator before use', 'Enter a quote and the number of people.'],
  ['tools.checkCount', 'Checklist progress', '{done} of {total} ready'],
  ['tools.checkReset', 'Checklist button', 'Reset checklist'],
  ['tools.mapEyebrow', 'Map – small heading', 'On the map'],
  ['tools.directions', 'Map: directions', 'Get directions'],
  ['tools.mapCall', 'Map: call', 'Call {phone}'],
  ['tools.mapLoad', 'Map: load button', 'Load interactive map'],
  ['lost.eyebrow', 'Small heading', '404 / Lost at sea'],
  ['lost.heading', 'Heading', 'Let’s get you back on course.'],
  ['lost.home', 'Button 1', 'Return home'],
  ['lost.fleet', 'Button 2', 'Explore experiences'],
  ['lost.search', 'Button 3', 'Search the site'],
  ['pause.heading', 'Heading', 'We’ll be right back.'],
  ['pause.lead', 'Text', 'The website is being updated. Please try again in a little while.'],
];
const OWN: Record<BrandId, Row[]> = {
  aloha: [
    ['menu.cta', 'Main button in the header', brands.aloha.primaryCtaLabel],
    ['home.book', 'Top: booking button', 'Check availability'],
    ['home.explore', 'Top: second button', 'Explore the pontoon'],
    ['home.all', 'Link above the cards', 'View all options'],
    ['home.dine', 'Boat & Dine button', 'Discover Boat & Dine'],
    ['home.crab', 'Crab Island button', 'Explore Crab Island'],
    ['home.guide', 'Trip guide button', 'Read the trip guide'],
    ['compare.details', 'Details button', 'Pontoon details'],
    ['lost.lead', 'Text', 'This page may have moved. Explore our pontoon rentals or contact the team.'],
  ],
  'rent-boats': [
    ['menu.cta', 'Main button in the header', brands['rent-boats'].primaryCtaLabel],
    ['menu.find', 'Phone bar: planner', 'Find your boat'],
    ['home.explore', 'Top: first button', 'Explore the boats'],
    ['home.compare', 'Top: second button', 'Compare activities'],
    ['home.crab', 'Crab Island button', 'Plan your Crab Island day'],
    ['home.dine', 'Dining button', 'Boat & Dine'],
    ['home.faq', 'Link to all questions', 'All questions'],
    ['home.cta', 'Button in the closing banner', 'Find your boat'],
    ['compare.details', 'Details button', 'Full details'],
    ['lost.lead', 'Text', 'This page may have moved. Explore our experiences or contact the team.'],
  ],
};

const order = Object.keys(LABEL_GROUPS);
const groupOf = (key: string) => key.slice(0, key.indexOf('.'));

export function labelDefs(brand: BrandId): (LabelDef & { group: string })[] {
  return [...OWN[brand], ...COMMON].map(([key, label, text]) => ({ key, label, text, group: groupOf(key) })).sort((a, b) => order.indexOf(a.group) - order.indexOf(b.group));
}

export type Labels = Record<string, string>;
export function defaultLabels(brand: BrandId): Labels {
  return Object.fromEntries(labelDefs(brand).map((d) => [d.key, d.text]));
}

const placeholders = (s: string) => [...s.matchAll(/\{[^}]*\}/g)].map((m) => m[0]).sort();
export const labelMax = (text: string) => Math.max(40, text.length * 2);

/** Stored value: changed labels only. Keys that no longer exist are dropped, so an update cannot invalidate the rest. */
export function labelsSchema(brand: BrandId) {
  const defs = new Map(labelDefs(brand).map((d) => [d.key, d]));
  return z.record(z.string(), z.string().trim()).transform((r) => Object.fromEntries(Object.entries(r).filter(([k]) => defs.has(k)))).superRefine((r, ctx) => {
    for (const [k, v] of Object.entries(r)) {
      const d = defs.get(k)!;
      const issue = (message: string) => ctx.addIssue({ code: 'custom', path: [k], message: `${LABEL_GROUPS[d.group]} – ${d.label}: ${message}` });
      if (!v) issue('Required');
      else if (v.length > labelMax(d.text)) issue(`Too long (max ${labelMax(d.text)} characters)`);
      else if (/[\n\r<>]/.test(v)) issue('Use one line of plain text');
      else if (placeholders(v).join() !== placeholders(d.text).join()) issue(placeholders(d.text).length ? `Keep ${placeholders(d.text).join(' and ')} in the text` : 'Do not use curly brackets');
    }
  });
}

/** Fill `{name}` placeholders. */
export function fill(text: string, vars: Record<string, string | number>): string {
  return text.replace(/\{([a-z]+)\}/gi, (m, k: string) => (Object.hasOwn(vars, k) ? String(vars[k]) : m));
}

/** Labels of one group without the prefix — all that one component needs. */
export function labelGroup(labels: Labels, group: string): Labels {
  return Object.fromEntries(Object.entries(labels).filter(([k]) => groupOf(k) === group).map(([k, v]) => [k.slice(group.length + 1), v]));
}
