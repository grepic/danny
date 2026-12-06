'use client';
import { useEffect, useId, useRef, useState } from 'react';
import { INQUIRY_TOPICS, INQUIRY_TOPIC_LABELS } from '@destin/core';
import { track } from './analytics.ts';

interface Props {
  services: { id: string; label: string }[];
  initialStatus: 'sent' | 'error' | 'unavailable' | 'rate' | null;
  defaultService?: string;
  fallback: { phone?: { display: string; href: string }; email?: string };
  minDate: string;
}

type State = { kind: 'idle' } | { kind: 'sending' } | { kind: 'sent' } | { kind: 'error'; message: string; fields: Record<string, string> };

export function ContactForm({ services, initialStatus, defaultService, fallback, minDate }: Props) {
  const id = useId();
  const [state, setState] = useState<State>(() =>
    initialStatus === 'sent' ? { kind: 'sent' } : initialStatus ? { kind: 'error', message: initialStatus === 'rate' ? 'Too many messages from this connection. Please call or email instead, or try again later.' : initialStatus === 'unavailable' ? 'Online enquiries are temporarily unavailable. Please call or email.' : 'Please check the form and try again.', fields: {} } : { kind: 'idle' },
  );
  const [startedAt, setStartedAt] = useState('');
  const statusRef = useRef<HTMLDivElement>(null);
  useEffect(() => setStartedAt(String(Date.now())), []);
  useEffect(() => {
    if (state.kind === 'sent' || state.kind === 'error') statusRef.current?.focus();
  }, [state.kind]);

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    setState({ kind: 'sending' });
    try {
      const res = await fetch(form.action, { method: 'POST', body: new FormData(form), headers: { Accept: 'application/json' } });
      const data = (await res.json().catch(() => ({}))) as { ok?: boolean; errors?: Record<string, string>; message?: string };
      if (res.status === 201 && data.ok) {
        setState({ kind: 'sent' });
        track('inquiry_submit', { topic: String(new FormData(form).get('topic') ?? '') });
        form.reset();
        return;
      }
      setState({ kind: 'error', message: data.message ?? 'Your message could not be sent.', fields: data.errors ?? {} });
    } catch {
      setState({ kind: 'error', message: 'Network error — your message was not sent. Please call or email instead.', fields: {} });
    }
  }

  const err = (f: string) => (state.kind === 'error' ? state.fields[f] : undefined);
  const describedBy = (f: string) => (err(f) ? `${id}-${f}-err` : undefined);
  const Field = ({ name }: { name: string }) => (err(name) ? <span className="field__error" id={`${id}-${name}-err`}>{err(name)}</span> : null);

  if (state.kind === 'sent') {
    return (
      <div className="form-status form-status--ok" role="status" tabIndex={-1} ref={statusRef}>
        <h3>Thank you — your message was received.</h3>
        <p>The team replies by email. This is not a booking or availability confirmation.</p>
        <button type="button" className="btn btn--ghost btn--sm" onClick={() => { setState({ kind: 'idle' }); setStartedAt(String(Date.now())); }}>Send another message</button>
      </div>
    );
  }

  return (
    <form className="form" action="/api/inquiry/" method="post" onSubmit={onSubmit} noValidate aria-describedby={`${id}-req`}>
      {state.kind === 'error' && (
        <div className="form-status form-status--error" role="alert" tabIndex={-1} ref={statusRef}>
          <p>{state.message}</p>
          {(fallback.phone || fallback.email) && (
            <p>
              {fallback.phone && <>Call <a href={fallback.phone.href}>{fallback.phone.display}</a></>}
              {fallback.phone && fallback.email && ' or '}
              {fallback.email && <>email <a href={`mailto:${fallback.email}`}>{fallback.email}</a></>}.
            </p>
          )}
        </div>
      )}
      <p id={`${id}-req`} className="note">Fields marked * are required. Please don’t include payment details.</p>
      <div className="form__row">
        <label className="field" htmlFor={`${id}-name`}>
          <span>Name *</span>
          <input id={`${id}-name`} name="name" autoComplete="name" required maxLength={100} aria-invalid={Boolean(err('name'))} aria-describedby={describedBy('name')} />
          <Field name="name" />
        </label>
        <label className="field" htmlFor={`${id}-email`}>
          <span>Email *</span>
          <input id={`${id}-email`} name="email" type="email" autoComplete="email" required maxLength={200} aria-invalid={Boolean(err('email'))} aria-describedby={describedBy('email')} />
          <Field name="email" />
        </label>
      </div>
      <div className="form__row">
        <label className="field" htmlFor={`${id}-phone`}>
          <span>Phone (optional)</span>
          <input id={`${id}-phone`} name="phone" type="tel" autoComplete="tel" maxLength={40} aria-invalid={Boolean(err('phone'))} aria-describedby={describedBy('phone')} />
          <Field name="phone" />
        </label>
        <label className="field" htmlFor={`${id}-topic`}>
          <span>Topic *</span>
          <select id={`${id}-topic`} name="topic" required defaultValue="rental" aria-invalid={Boolean(err('topic'))} aria-describedby={describedBy('topic')}>
            {INQUIRY_TOPICS.map((t) => <option key={t} value={t}>{INQUIRY_TOPIC_LABELS[t]}</option>)}
          </select>
          <Field name="topic" />
        </label>
      </div>
      <div className="form__row form__row--3">
        {services.length > 1 ? (
          <label className="field" htmlFor={`${id}-svc`}>
            <span>Activity</span>
            <select id={`${id}-svc`} name="serviceId" defaultValue={defaultService ?? ''}>
              <option value="">Not sure yet</option>
              {services.map((s) => <option key={s.id} value={s.id}>{s.label}</option>)}
            </select>
          </label>
        ) : (
          <input type="hidden" name="serviceId" value={services[0]?.id ?? ''} />
        )}
        <label className="field" htmlFor={`${id}-date`}>
          <span>Preferred date</span>
          <input id={`${id}-date`} name="preferredDate" type="date" min={minDate} aria-invalid={Boolean(err('preferredDate'))} aria-describedby={describedBy('preferredDate')} />
          <Field name="preferredDate" />
        </label>
        <label className="field" htmlFor={`${id}-guests`}>
          <span>People</span>
          <input id={`${id}-guests`} name="guests" type="number" min={1} max={99} inputMode="numeric" aria-invalid={Boolean(err('guests'))} aria-describedby={describedBy('guests')} />
          <Field name="guests" />
        </label>
      </div>
      <label className="field" htmlFor={`${id}-msg`}>
        <span>Message *</span>
        <textarea id={`${id}-msg`} name="message" rows={5} required minLength={10} maxLength={2000} aria-invalid={Boolean(err('message'))} aria-describedby={describedBy('message')} />
        <Field name="message" />
      </label>
      <div className="hp" aria-hidden="true">
        <label>Leave this field empty<input name="website" tabIndex={-1} autoComplete="off" /></label>
      </div>
      <input type="hidden" name="startedAt" value={startedAt || '1'} />
      <label className="check" htmlFor={`${id}-privacy`}>
        <input id={`${id}-privacy`} type="checkbox" name="privacy" value="yes" required aria-invalid={Boolean(err('privacy'))} aria-describedby={describedBy('privacy')} />
        <span>I have read the <a href="/privacy/">privacy notice</a>. My message is stored so the team can reply. *</span>
      </label>
      <Field name="privacy" />
      <button className="btn" type="submit" disabled={state.kind === 'sending'}>{state.kind === 'sending' ? 'Sending…' : 'Send message'}</button>
    </form>
  );
}
