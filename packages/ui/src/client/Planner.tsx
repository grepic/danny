'use client';
import { useEffect, useId, useMemo, useState } from 'react';
import { evaluatePlan, fill, destinToday, quoteFor, DAY_TYPE_LABEL, formatUsd, type PriceTable, type ServiceKind } from '@destin/core';
import { track } from './analytics.ts';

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

interface Props {
  services: PlannerService[];
  initial: { service?: string; date?: string; guests?: string; quote?: string; extra?: string; submitted: boolean };
  contactHref: string;
  t: Record<string, string>;
}

const money = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' });
const longDate = (iso: string) => new Date(`${iso}T12:00:00Z`).toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric', timeZone: 'UTC' });

export function Planner({ services, initial, contactHref, t }: Props) {
  const id = useId();
  const [service, setService] = useState(initial.service && services.some((s) => s.id === initial.service) ? initial.service : services[0]!.id);
  const [date, setDate] = useState(initial.date ?? '');
  const [guests, setGuests] = useState(initial.guests ?? '');
  const [quote, setQuote] = useState(initial.quote ?? '');
  const [extra, setExtra] = useState(initial.extra ?? '');
  const [submitted, setSubmitted] = useState(initial.submitted);
  const [today, setToday] = useState('');
  useEffect(() => setToday(destinToday()), []);

  const result = useMemo(
    () => evaluatePlan({ serviceId: service, date: date || undefined, guests, quote: quote || undefined, extra: extra || undefined }, new Date(), services.map((s) => s.id)),
    [service, date, guests, quote, extra, services],
  );
  const svc = services.find((s) => s.id === service)!;
  const rate = useMemo(() => (svc.priceTable && date && !result.errors.date ? quoteFor(svc.priceTable, date) : null), [svc, date, result.errors.date]);
  const showErr = (k: keyof typeof result.errors) => (submitted ? result.errors[k] : undefined);

  function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setSubmitted(true);
    const params = new URLSearchParams({ service, ...(date && { date }), ...(guests && { guests }), ...(quote && { quote }), ...(extra && { extra }), go: '1' });
    history.replaceState(null, '', `?${params.toString()}#summary`);
    if (result.ok) {
      track('planner_complete', { service_id: service, capacity_status: result.capacityStatus ?? 'n/a' });
      requestAnimationFrame(() => document.getElementById('summary')?.focus());
    } else {
      requestAnimationFrame(() => (document.querySelector('.planner [aria-invalid="true"]') as HTMLElement | null)?.focus());
    }
  }

  const step: number = submitted && result.ok ? 3 : quote || extra ? 2 : 1;

  return (
    <div className="planner">
      <ol className="planner__steps" aria-label="Planning progress">
        <li aria-current={step === 1 ? 'step' : undefined}>{t.step1}</li>
        <li aria-current={step === 2 ? 'step' : undefined}>{t.step2}</li>
        <li aria-current={step === 3 ? 'step' : undefined}>{t.step3}</li>
      </ol>
      <form className="planner__form" action="/plan/" method="get" onSubmit={onSubmit} noValidate>
        <input type="hidden" name="go" value="1" />
        <fieldset>
          <legend>{t.choose}</legend>
          {services.length > 1 ? (
            <div className="field">
              <span id={`${id}-svc-l`}>{t.experience}</span>
              <div className="segmented" role="radiogroup" aria-labelledby={`${id}-svc-l`}>
                {services.map((s) => (
                  <label key={s.id}>
                    <input type="radio" name="service" value={s.id} checked={service === s.id} onChange={() => { setService(s.id); track('service_select', { service_id: s.id, placement: 'planner' }); }} />
                    <span>{s.label}<small>{s.operator}</small></span>
                  </label>
                ))}
              </div>
            </div>
          ) : (
            <input type="hidden" name="service" value={service} />
          )}
          <div className="form__row">
            <label className="field" htmlFor={`${id}-date`}>
              <span>{t.date}</span>
              <input id={`${id}-date`} name="date" type="date" min={today || undefined} value={date} onChange={(e) => setDate(e.target.value)} aria-invalid={Boolean(showErr('date'))} aria-describedby={`${id}-date-h`} />
              <small id={`${id}-date-h`} className={showErr('date') ? 'field__error' : 'field__hint'}>{showErr('date') ?? 'A preference only — not an available time slot.'}</small>
            </label>
            <label className="field" htmlFor={`${id}-guests`}>
              <span>{t.people}</span>
              <input id={`${id}-guests`} name="guests" type="number" min={1} max={99} inputMode="numeric" value={guests} onChange={(e) => setGuests(e.target.value)} aria-invalid={Boolean(showErr('guests'))} aria-describedby={`${id}-guests-h`} required />
              <small id={`${id}-guests-h`} className={showErr('guests') ? 'field__error' : 'field__hint'}>
                {showErr('guests') ?? (svc.publishedMax ? `Published maximum: ${svc.publishedMax} (provisional — confirm for your boat).` : 'Group limit not published — contact the operator.')}
              </small>
            </label>
          </div>
        </fieldset>
        <fieldset>
          <legend>{t.quote}</legend>
          <p className="note">Enter a total you received from the operator. Nothing is charged and no price is looked up.</p>
          <div className="form__row">
            <label className="field" htmlFor={`${id}-q`}>
              <span>{t.total}</span>
              <input id={`${id}-q`} name="quote" type="number" min={0} step="0.01" inputMode="decimal" value={quote} onChange={(e) => setQuote(e.target.value)} aria-invalid={Boolean(showErr('quote'))} />
              {showErr('quote') && <small className="field__error">{showErr('quote')}</small>}
            </label>
            <label className="field" htmlFor={`${id}-x`}>
              <span>{t.fees}</span>
              <input id={`${id}-x`} name="extra" type="number" min={0} step="0.01" inputMode="decimal" value={extra} onChange={(e) => setExtra(e.target.value)} aria-invalid={Boolean(showErr('extra'))} />
              {showErr('extra') && <small className="field__error">{showErr('extra')}</small>}
            </label>
          </div>
        </fieldset>
        <button className="btn" type="submit">{t.button}</button>
      </form>

      <aside className="planner__summary" id="summary" tabIndex={-1} aria-labelledby={`${id}-sum`}>
        <p className="eyebrow">{t.trip}</p>
        <h2 id={`${id}-sum`}>{t.summary}</h2>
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
