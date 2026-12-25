import type { ReactNode } from 'react';
import {
  DAY_TYPE_LABEL, INQUIRY_TOPICS, destinToday, evaluatePlan, fill, formatUsd, quoteFor,
  type NavGroup, type PriceTable, type RuntimeConfig, type ServiceKind,
} from '@destin/core';

/**
 * Interactive parts, rendered completely on the server. `src/browser/main.ts` finds them by their data attributes
 * and adds behaviour; no React is sent to the visitor, so hooks (useId too) are not available here. Alternative states wait in <template> elements.
 */
type T = Record<string, string>;

/** Groups are native <details>, so the menu works without JavaScript. */
export function Nav({ groups, extra, openLabel, closeLabel, path }: { groups: NavGroup[]; extra: { href: string; label: string }[]; openLabel: string; closeLabel: string; path: string }) {
  const current = (href: string) => ((href === '/' ? path === '/' : path.startsWith(href)) ? 'page' : undefined);
  return (
    <div className="nav" data-nav>
      <button type="button" className="nav__toggle" aria-expanded={false} aria-controls="primary-nav" data-open-label={openLabel} data-close-label={closeLabel}>
        <span className="nav__toggle-bars" aria-hidden="true" />
        <span>{openLabel}</span>
      </button>
      <nav id="primary-nav" className="nav__panel" aria-label="Main">
        <ul className="nav__list">
          {groups.map((g, i) => (
            <li key={i} className="nav__group">
              <details>
                <summary>
                  {g.label}
                  <span className="nav__chev" aria-hidden="true" />
                </summary>
                <ul className="nav__menu">
                  {g.links.map((l) => (
                    <li key={l.href + l.label}>
                      <a href={l.href} aria-current={current(l.href)}>{l.label}</a>
                    </li>
                  ))}
                </ul>
              </details>
            </li>
          ))}
          {extra.map((l) => (
            <li key={l.href}>
              <a className="nav__link" href={l.href} aria-current={current(l.href)}>{l.label}</a>
            </li>
          ))}
        </ul>
      </nav>
    </div>
  );
}

/* ---------- Cookie consent ---------- */

export function ConsentButton({ label }: { label: string }) {
  return <button type="button" className="linkbtn" data-consent-open>{label}</button>;
}

/** The banner is hidden in the HTML (pages are cached and shared); the script shows it to visitors who have not decided. */
export function Consent({ cfg }: { cfg: RuntimeConfig }) {
  return (
    <div data-consent data-ga4={cfg.ga4Id ?? undefined} data-cross-domains={cfg.ga4Id ? cfg.analyticsCrossDomains.join(',') || undefined : undefined}>
      {cfg.ga4Id && (
        <section className="consent" aria-label="Cookie choices" data-placement="consent-banner" hidden>
          <p>
            We would like to measure visits and booking-link clicks with Google Analytics. It stays off unless you allow it. <a href="/cookies/">Details</a>
          </p>
          <div className="consent__actions">
            <button type="button" className="btn btn--ghost" data-consent-choice="0">Reject analytics</button>
            <button type="button" className="btn" data-consent-choice="1">Allow analytics</button>
          </div>
        </section>
      )}
      <dialog className="dialog" aria-labelledby="consent-title">
        <h2 id="consent-title">Cookie preferences</h2>
        <p><strong>Strictly necessary:</strong> remembers this choice. Always on.</p>
        {cfg.ga4Id ? (
          <>
            <p><strong>Analytics (Google Analytics 4):</strong> <span data-consent-state>currently off.</span> No personal details or messages are sent.</p>
            <div className="consent__actions">
              <button type="button" className="btn btn--ghost" data-consent-choice="0">Keep analytics off</button>
              <button type="button" className="btn" data-consent-choice="1">Allow analytics</button>
            </div>
          </>
        ) : (
          <p>This website currently loads <strong>no analytics or advertising tags</strong>. There is nothing to opt in to.</p>
        )}
        <form method="dialog"><button className="btn btn--ghost" type="submit">Close</button></form>
      </dialog>
    </div>
  );
}

/* ---------- Lists ---------- */

/** Children carry data-compare-col="id". */
export function CompareToggles({ options, children, t }: { options: { id: string; label: string }[]; children: ReactNode; t: T }) {
  return (
    <div className="compare" data-compare>
      <fieldset className="compare__picker">
        <legend>{t.legend}</legend>
        {options.map((o) => (
          <label key={o.id} className="chip">
            <input type="checkbox" defaultChecked value={o.id} autoComplete="off" />
            <span>{o.label}</span>
          </label>
        ))}
      </fieldset>
      <p className="sr-only" role="status" aria-live="polite">{options.length} of {options.length} shown</p>
      <div className="empty" hidden>
        <p>
          <strong>{t.empty}</strong> {t.emptyHelp}
        </p>
      </div>
      <div className="compare__grid" style={{ ['--cols' as string]: String(Math.max(1, options.length)) }}>{children}</div>
    </div>
  );
}

/** Children are <li data-kind data-name data-text data-order>. Without JavaScript every item stays visible. */
export function Filterable({ kinds, children, t, label = 'experiences' }: { kinds: { value: string; label: string }[]; children: ReactNode; t: T; label?: string }) {
  const id = 'filter';
  return (
    <div className="filterable" data-filter>
      <form className="filters" role="search" aria-label={`Filter ${label}`} autoComplete="off">
        <label htmlFor={`${id}-q`}>
          {t.search}
          <input id={`${id}-q`} type="search" placeholder={t.example} data-q />
        </label>
        <label htmlFor={`${id}-k`}>
          {t.type}
          <select id={`${id}-k`} data-kind-filter>
            <option value="all">{t.all}</option>
            {kinds.map((k) => (
              <option key={k.value} value={k.value}>{k.label}</option>
            ))}
          </select>
        </label>
        <label htmlFor={`${id}-s`}>
          {t.sort}
          <select id={`${id}-s`} data-sort>
            <option value="featured">{t.featured}</option>
            <option value="az">{t.az}</option>
            <option value="za">{t.za}</option>
          </select>
        </label>
        <button type="button" className="btn btn--ghost btn--sm" data-reset>{t.reset}</button>
      </form>
      <p className="filters__status" role="status" aria-live="polite" />
      <ul className="cards cards--fleet">{children}</ul>
      <div className="empty" hidden>
        <p><strong>{t.none}</strong> {t.noneHelp}</p>
        <button type="button" className="btn btn--ghost btn--sm" data-reset>{t.clear}</button>
      </div>
    </div>
  );
}

export interface LightboxItem {
  key: string;
  caption: string;
  thumb: ReactNode;
  full: ReactNode;
}

/** Thumbnails are buttons; large pictures wait in <template>, so nothing is downloaded before the viewer opens. */
export function Lightbox({ items, label }: { items: LightboxItem[]; label: string }) {
  return (
    <div data-lightbox>
      <ul className="gallery" aria-label={label}>
        {items.map((it, i) => (
          <li key={it.key}>
            <button type="button" className="gallery__thumb" aria-label={`Open image ${i + 1} of ${items.length}: ${it.caption}`}>{it.thumb}</button>
            <template>
              <figure>
                {it.full}
                <figcaption>
                  <span>{it.caption}</span>
                  <span aria-live="polite">{i + 1} / {items.length}</span>
                </figcaption>
              </figure>
            </template>
          </li>
        ))}
      </ul>
      <dialog className="lightbox" aria-label="Image viewer">
        <div data-stage />
        <div className="lightbox__controls">
          <button type="button" className="btn btn--ghost btn--sm" data-step="-1" aria-label="Previous image">←</button>
          <button type="button" className="btn btn--ghost btn--sm" data-step="1" aria-label="Next image">→</button>
          <button type="button" className="btn btn--sm" data-close autoFocus>Close</button>
        </div>
      </dialog>
    </div>
  );
}

/* ---------- Contact form ---------- */

const STATUS_TEXT = {
  error: 'Please check the form and try again.',
  unavailable: 'Online enquiries are temporarily unavailable. Please call or email.',
  rate: 'Too many messages from this connection. Please call or email instead, or try again later.',
};
export type ContactStatus = 'sent' | keyof typeof STATUS_TEXT | null;

interface ContactProps {
  services: { id: string; label: string }[];
  status: ContactStatus;
  defaultService?: string;
  fallback: { phone?: { display: string; href: string }; email?: string };
  minDate: string;
  t: T;
}

function Sent({ t }: { t: T }) {
  return (
    <div className="form-status form-status--ok" role="status" tabIndex={-1}>
      <h3>{t.sent}</h3>
      <p>The team replies by email. This is not a booking or availability confirmation.</p>
      <a className="btn btn--ghost btn--sm" href="/contact/#contact-form" data-again>{t.again}</a>
    </div>
  );
}

function Failed({ message, fallback }: { message: string; fallback: ContactProps['fallback'] }) {
  return (
    <div className="form-status form-status--error" role="alert" tabIndex={-1}>
      <p>{message}</p>
      {(fallback.phone || fallback.email) && (
        <p>
          {fallback.phone && <>Call <a href={fallback.phone.href}>{fallback.phone.display}</a></>}
          {fallback.phone && fallback.email && ' or '}
          {fallback.email && <>email <a href={`mailto:${fallback.email}`}>{fallback.email}</a></>}.
        </p>
      )}
    </div>
  );
}

export function ContactForm({ services, status, defaultService, fallback, minDate, t }: ContactProps) {
  if (status === 'sent') return <Sent t={t} />;
  return (
    <div data-contact>
      <form className="form" action="/api/inquiry/" method="post" aria-describedby="contact-req">
        {status && <Failed message={STATUS_TEXT[status]} fallback={fallback} />}
        <p id="contact-req" className="note">{t.required}</p>
        <div className="form__row">
          <label className="field" htmlFor="contact-name">
            <span>{t.name}</span>
            <input id="contact-name" name="name" autoComplete="name" required maxLength={100} />
          </label>
          <label className="field" htmlFor="contact-email">
            <span>{t.email}</span>
            <input id="contact-email" name="email" type="email" autoComplete="email" required maxLength={200} />
          </label>
        </div>
        <div className="form__row">
          <label className="field" htmlFor="contact-phone">
            <span>{t.phone}</span>
            <input id="contact-phone" name="phone" type="tel" autoComplete="tel" maxLength={40} />
          </label>
          <label className="field" htmlFor="contact-topic">
            <span>{t.topic}</span>
            <select id="contact-topic" name="topic" required defaultValue="rental">
              {INQUIRY_TOPICS.map((x) => <option key={x} value={x}>{t[`topic${x.charAt(0).toUpperCase()}${x.slice(1)}`]}</option>)}
            </select>
          </label>
        </div>
        <div className="form__row form__row--3">
          {services.length > 1 ? (
            <label className="field" htmlFor="contact-service">
              <span>{t.activity}</span>
              <select id="contact-service" name="serviceId" defaultValue={defaultService ?? ''}>
                <option value="">{t.activityNone}</option>
                {services.map((s) => <option key={s.id} value={s.id}>{s.label}</option>)}
              </select>
            </label>
          ) : (
            <input type="hidden" name="serviceId" value={services[0]?.id ?? ''} />
          )}
          <label className="field" htmlFor="contact-date">
            <span>{t.date}</span>
            <input id="contact-date" name="preferredDate" type="date" min={minDate} />
          </label>
          <label className="field" htmlFor="contact-guests">
            <span>{t.guests}</span>
            <input id="contact-guests" name="guests" type="number" min={1} max={99} inputMode="numeric" />
          </label>
        </div>
        <label className="field" htmlFor="contact-message">
          <span>{t.message}</span>
          <textarea id="contact-message" name="message" rows={5} required minLength={10} maxLength={2000} />
        </label>
        <div className="hp" aria-hidden="true">
          <label>Leave this field empty<input name="website" tabIndex={-1} autoComplete="off" /></label>
        </div>
        <input type="hidden" name="startedAt" value="1" />
        <label className="check" htmlFor="contact-privacy">
          <input id="contact-privacy" type="checkbox" name="privacy" value="yes" required />
          <span>I have read the <a href="/privacy/">privacy notice</a>. My message is stored so the team can reply. *</span>
        </label>
        <button className="btn" type="submit" data-busy={t.sending}>{t.send}</button>
      </form>
      <template data-tpl="sent"><Sent t={t} /></template>
      <template data-tpl="error"><Failed message="" fallback={fallback} /></template>
    </div>
  );
}

/* ---------- Planner ---------- */

export interface PlannerService {
  id: ServiceKind;
  label: string;
  operator: string;
  publishedMax: number | null;
  bookingUrl: string | null;
  phone: { display: string; href: string } | null;
  /** Owner-approved, non-expired indicative price table (null when none may be shown). */
  priceTable?: PriceTable | null;
}

interface PlannerProps {
  services: PlannerService[];
  initial: { service?: string; date?: string; guests?: string; quote?: string; extra?: string; submitted: boolean };
  contactHref: string;
  t: T;
}

const money = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' });
const longDate = (iso: string) => new Date(`${iso}T12:00:00Z`).toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric', timeZone: 'UTC' });

/**
 * A plain GET form whose answer is calculated here. The script submits it in the background and copies every
 * [data-swap] part from the answer, so the rules exist only on the server.
 */
export function Planner({ services, initial, contactHref, t }: PlannerProps) {
  const svc = services.find((s) => s.id === initial.service) ?? services[0]!;
  const { date = '', guests = '', quote = '', extra = '', submitted } = initial;
  const result = evaluatePlan({ serviceId: svc.id, date: date || undefined, guests, quote: quote || undefined, extra: extra || undefined }, new Date(), services.map((s) => s.id));
  const rate = svc.priceTable && date && !result.errors.date ? quoteFor(svc.priceTable, date) : null;
  const err = (k: keyof typeof result.errors) => (submitted ? result.errors[k] : undefined);
  const step = submitted && result.ok ? 3 : quote || extra ? 2 : 1;
  const Hint = ({ k, hint }: { k: 'date' | 'guests' | 'quote' | 'extra'; hint?: string }) => (
    <small id={`plan-${k}-h`} data-swap={k} className={err(k) ? 'field__error' : 'field__hint'} hidden={!err(k) && !hint}>{err(k) ?? hint}</small>
  );

  return (
    <div className="planner" data-planner>
      <ol className="planner__steps" aria-label="Planning progress" data-swap="steps">
        {[t.step1, t.step2, t.step3].map((x, i) => <li key={i} aria-current={step === i + 1 ? 'step' : undefined}>{x}</li>)}
      </ol>
      <form className="planner__form" action="/plan/#summary" method="get" noValidate>
        <input type="hidden" name="go" value="1" />
        <fieldset>
          <legend>{t.choose}</legend>
          {services.length > 1 ? (
            <div className="field">
              <span id="plan-svc-l">{t.experience}</span>
              <div className="segmented" role="radiogroup" aria-labelledby="plan-svc-l">
                {services.map((s) => (
                  <label key={s.id}>
                    <input type="radio" name="service" value={s.id} defaultChecked={svc.id === s.id} />
                    <span>{s.label}<small>{s.operator}</small></span>
                  </label>
                ))}
              </div>
            </div>
          ) : (
            <input type="hidden" name="service" value={svc.id} />
          )}
          <div className="form__row">
            <label className="field" htmlFor="plan-date">
              <span>{t.date}</span>
              <input id="plan-date" name="date" type="date" min={destinToday()} defaultValue={date} aria-invalid={Boolean(err('date'))} aria-describedby="plan-date-h" />
              <Hint k="date" hint="A preference only — not an available time slot." />
            </label>
            <label className="field" htmlFor="plan-guests">
              <span>{t.people}</span>
              <input id="plan-guests" name="guests" type="number" min={1} max={99} inputMode="numeric" defaultValue={guests} aria-invalid={Boolean(err('guests'))} aria-describedby="plan-guests-h" required />
              <Hint k="guests" hint={svc.publishedMax ? `Published maximum: ${svc.publishedMax} (provisional — confirm for your boat).` : 'Group limit not published — contact the operator.'} />
            </label>
          </div>
        </fieldset>
        <fieldset>
          <legend>{t.quote}</legend>
          <p className="note">Enter a total you received from the operator. Nothing is charged and no price is looked up.</p>
          <div className="form__row">
            <label className="field" htmlFor="plan-quote">
              <span>{t.total}</span>
              <input id="plan-quote" name="quote" type="number" min={0} step="0.01" inputMode="decimal" defaultValue={quote} aria-invalid={Boolean(err('quote'))} aria-describedby="plan-quote-h" />
              <Hint k="quote" />
            </label>
            <label className="field" htmlFor="plan-extra">
              <span>{t.fees}</span>
              <input id="plan-extra" name="extra" type="number" min={0} step="0.01" inputMode="decimal" defaultValue={extra} aria-invalid={Boolean(err('extra'))} aria-describedby="plan-extra-h" />
              <Hint k="extra" />
            </label>
          </div>
        </fieldset>
        <button className="btn" type="submit">{t.button}</button>
      </form>

      <aside className="planner__summary" id="summary" tabIndex={-1} aria-labelledby="plan-sum" data-swap="summary" data-ok={submitted && result.ok ? result.capacityStatus : undefined}>
        <p className="eyebrow">{t.trip}</p>
        <h2 id="plan-sum">{t.summary}</h2>
        <dl>
          <dt>{t.experience}</dt><dd>{svc.label} · {svc.operator}</dd>
          <dt>{t.sDate}</dt><dd>{date && !result.errors.date ? longDate(date) : '—'}</dd>
          <dt>{t.sPeople}</dt><dd>{guests && !result.errors.guests ? guests : '—'}</dd>
          <dt>{t.sTotal}</dt><dd>{result.total !== undefined ? money.format(result.total) : '—'}</dd>
          <dt>{t.sPerPerson}</dt><dd>{result.perPerson !== undefined ? money.format(result.perPerson) : '—'}</dd>
        </dl>
        {rate && (
          <div className="planner__rate" role="status" aria-live="polite">
            {rate.ok ? (
              <>
                <p><strong>Indicative rate for this date</strong> — {rate.season} · {rate.holiday ?? DAY_TYPE_LABEL[rate.dayType]}</p>
                <ul>{rate.options.map((o) => <li key={o.label}>{o.label}: {o.price === null ? 'ask the operator' : formatUsd(o.price)}</li>)}</ul>
                <p className="note">Indicative only. The operator’s checkout sets the final price, fees and availability.</p>
              </>
            ) : (
              <p className="note">No indicative rate is listed for this date. Check the operator’s checkout.</p>
            )}
          </div>
        )}
        {submitted && result.ok && (
          <div className={`verdict verdict--${result.capacityStatus}`} role="status">
            {result.notes.map((n) => <p key={n}>{n}</p>)}
          </div>
        )}
        {submitted && result.ok && result.handoffRecommended && svc.bookingUrl && (
          <>
            <a className="btn btn--block" href={svc.bookingUrl} target="_blank" rel="noopener noreferrer" data-track="booking_handoff" data-track-service-id={svc.id} data-track-operator={svc.operator} data-track-target-id={svc.id} data-placement="planner">
              {fill(t.continue!, { operator: svc.operator })}<span className="sr-only"> (opens FareHarbor in a new tab)</span> ↗
            </a>
            <p className="note">Re-enter your date and group in the operator’s checkout. Only the operator can confirm availability and price.</p>
          </>
        )}
        {submitted && result.ok && !result.handoffRecommended && (
          <div className="handoff-blocked">
            <p><strong>Please contact the operator before booking.</strong></p>
            {svc.phone && <a className="btn btn--block" href={svc.phone.href} data-operator={svc.operator}>{fill(t.call!, { operator: svc.operator, phone: svc.phone.display })}</a>}
            <a className="btn btn--ghost btn--block" href={contactHref}>{t.enquiry}</a>
          </div>
        )}
        {!submitted && <p className="note">Planning summary, not an offer or reservation.</p>}
      </aside>
    </div>
  );
}

/* ---------- Tools ---------- */

export function CostSplit({ id, heading, intro, t }: { id: string; heading: string; intro: string; t: T }) {
  return (
    <section className="section tool" aria-labelledby={id} data-split>
      <div className="tool__head">
        <p className="eyebrow">{t.splitEyebrow}</p>
        <h2 id={id}>{heading}</h2>
        <p>{intro}</p>
      </div>
      <form className="tool__form" noValidate autoComplete="off">
        <label htmlFor={`${id}-b`}>{t.splitTotal}<input id={`${id}-b`} inputMode="decimal" type="number" min="0" step="0.01" /></label>
        <label htmlFor={`${id}-e`}>{t.splitExtra}<input id={`${id}-e`} inputMode="decimal" type="number" min="0" step="0.01" /></label>
        <label htmlFor={`${id}-p`}>{t.splitPeople}<input id={`${id}-p`} inputMode="numeric" type="number" min="1" step="1" /></label>
        <output className="tool__result" htmlFor={`${id}-b ${id}-e ${id}-p`} aria-live="polite"><span>{t.splitEmpty}</span></output>
        <template data-tpl="empty"><span>{t.splitEmpty}</span></template>
        <template data-tpl="invalid"><span>Enter non-negative amounts and at least 1 whole person.</span></template>
        <template data-tpl="result"><span>{t.splitResult}</span><b /><span>{t.splitPer}</span></template>
      </form>
      <noscript><p className="note">The calculator needs JavaScript. Divide the operator’s confirmed total by the number of people.</p></noscript>
      <p className="note">Arithmetic only — not a price, quote or availability check.</p>
    </section>
  );
}

export function Checklist({ id, heading, intro, eyebrow, items, storageKey, t }: { id: string; heading: string; intro?: string; eyebrow?: string; items: string[]; storageKey: string; t: T }) {
  return (
    <section className="section checklist" aria-labelledby={id} data-checklist={storageKey}>
      {eyebrow && <p className="eyebrow">{eyebrow}</p>}
      <h2 id={id}>{heading}</h2>
      {intro && <p>{intro}</p>}
      <div className="checklist__progress">
        <progress max={items.length} value={0} aria-labelledby={`${id}-p`} />
        <span id={`${id}-p`} role="status" aria-live="polite" data-text={fill(t.checkCount!, { total: items.length })}>{fill(t.checkCount!, { done: 0, total: items.length })}</span>
      </div>
      <ul>
        {items.map((it, i) => (
          <li key={i}>
            <label>
              <input type="checkbox" autoComplete="off" />
              <span>{it}</span>
            </label>
          </li>
        ))}
      </ul>
      <button type="button" className="btn btn--ghost btn--sm" data-reset>{t.checkReset}</button>
    </section>
  );
}

/** Google Maps is contacted only after the visitor asks. */
export function MapLoader({ query, address, label }: { query: string; address: string; label: string }) {
  return (
    <div className="map" data-map>
      <div className="map__placeholder">
        <span className="map__pin" aria-hidden="true">⌖</span>
        <p>{address}</p>
        <button type="button" className="btn btn--ghost btn--sm">{label}</button>
        <p className="note">Loads Google Maps only after you ask. Google’s privacy terms then apply.</p>
      </div>
      <template>
        <iframe title={`Map: ${address}`} src={`https://www.google.com/maps?q=${encodeURIComponent(query)}&output=embed`} loading="lazy" referrerPolicy="strict-origin-when-cross-origin" />
      </template>
    </div>
  );
}

export function ShareButtons({ title, serviceId, url, t }: { title: string; serviceId?: string; url: string; t: T }) {
  const enc = encodeURIComponent(url);
  return (
    <div className="share">
      <button type="button" className="linkbtn" data-share={title} data-service={serviceId} data-copied={t.copied}>{t.share}</button>
      <a className="linkbtn" href={`mailto:?subject=${encodeURIComponent(title)}&body=${enc}`}>{t.email}</a>
      <a className="linkbtn" href={`https://www.facebook.com/sharer/sharer.php?u=${enc}`} target="_blank" rel="noopener noreferrer">Facebook<span className="sr-only"> (opens in a new tab)</span></a>
      <span role="status" aria-live="polite" className="share__msg" />
    </div>
  );
}

export function SaveButton({ id, title, t }: { id: string; title: string; t: T }) {
  return (
    <button type="button" className="linkbtn save" aria-pressed={false} data-save={id} data-on={t.saved} data-off={t.save}>
      <span aria-hidden="true">♡</span> <span>{t.save}</span><span className="sr-only"> {title}</span>
    </button>
  );
}
