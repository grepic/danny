/**
 * The only script public pages load. It is deferred (type="module"), has no framework, and every page is complete
 * without it. Built by scripts/build-assets.mjs; e2e/routes.spec.ts keeps it small.
 */
import { trackClicks } from './analytics.ts';
import { consent } from './consent.ts';
import { $$ } from './dom.ts';
import { contact, planner } from './forms.ts';
import { checklist, compare, filter, lightbox, map, nav, saved, share, split } from './widgets.ts';

trackClicks();
consent();
const parts: [string, (el: HTMLElement) => void][] = [
  ['nav', nav], ['compare', compare], ['filter', filter], ['lightbox', lightbox], ['split', split],
  ['checklist', checklist], ['map', map], ['share', share], ['planner', planner], ['contact', contact],
];
for (const [name, start] of parts) $$(`[data-${name}]`).forEach(start);
saved($$('[data-save]'));
