'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import { CONSENT_COOKIE, CONSENT_MAX_AGE_DAYS, CONSENT_VERSION, serializeConsent, parseConsent } from '@destin/core';

interface Props {
  ga4Id: string | null;
  crossDomains: string[];
  initialConsent: string | undefined;
}

function writeConsent(analytics: boolean) {
  const value = serializeConsent({ version: CONSENT_VERSION, analytics, decidedAt: new Date().toISOString() });
  const secure = location.protocol === 'https:' ? '; Secure' : '';
  document.cookie = `${CONSENT_COOKIE}=${encodeURIComponent(value)}; Max-Age=${CONSENT_MAX_AGE_DAYS * 86400}; Path=/; SameSite=Lax${secure}`;
}

function clearAnalyticsCookies() {
  for (const c of document.cookie.split('; ')) {
    const name = c.split('=')[0]!;
    if (name === '_ga' || name.startsWith('_ga_')) {
      const host = location.hostname.split('.').slice(-2).join('.');
      for (const domain of ['', `; Domain=.${host}`]) document.cookie = `${name}=; Max-Age=0; Path=/${domain}`;
    }
  }
}

function gtagInit(ga4Id: string, crossDomains: string[]) {
  window.dataLayer = window.dataLayer || [];
  // eslint-disable-next-line prefer-rest-params
  window.gtag = function gtag() { window.dataLayer!.push(arguments); };
  window.gtag('consent', 'default', { analytics_storage: 'denied', ad_storage: 'denied', ad_user_data: 'denied', ad_personalization: 'denied', wait_for_update: 500 });
  window.gtag('js', new Date());
  window.gtag('config', ga4Id, {
    anonymize_ip: true,
    allow_google_signals: false,
    allow_ad_personalization_signals: false,
    ...(crossDomains.length ? { linker: { domains: crossDomains } } : {}),
  });
}

function loadGtag(ga4Id: string) {
  if (document.getElementById('ga4-loader')) return;
  const s = document.createElement('script');
  s.id = 'ga4-loader';
  s.async = true;
  s.src = `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(ga4Id)}`;
  document.head.appendChild(s);
}

export function ConsentManager({ ga4Id, crossDomains, initialConsent }: Props) {
  const [decided, setDecided] = useState(() => parseConsent(initialConsent) !== null);
  const [analytics, setAnalytics] = useState(() => parseConsent(initialConsent)?.analytics ?? false);
  const dialog = useRef<HTMLDialogElement>(null);

  const apply = useCallback(
    (granted: boolean) => {
      if (!ga4Id) return;
      if (!window.gtag) gtagInit(ga4Id, crossDomains);
      window.gtag!('consent', 'update', { analytics_storage: granted ? 'granted' : 'denied' });
      if (granted) loadGtag(ga4Id);
      else clearAnalyticsCookies();
    },
    [ga4Id, crossDomains],
  );

  useEffect(() => {
    if (ga4Id && decided && analytics) apply(true);
    const open = () => dialog.current?.showModal();
    document.addEventListener('destin:open-consent', open);
    return () => document.removeEventListener('destin:open-consent', open);
  }, [apply, decided, analytics, ga4Id]);

  function choose(granted: boolean) {
    writeConsent(granted);
    setAnalytics(granted);
    setDecided(true);
    apply(granted);
    dialog.current?.close();
  }

  return (
    <>
      {ga4Id && !decided && (
        <section className="consent" aria-label="Cookie choices" data-placement="consent-banner">
          <p>
            We would like to measure visits and booking-link clicks with Google Analytics. It stays off unless you allow it. <a href="/cookies/">Details</a>
          </p>
          <div className="consent__actions">
            <button type="button" className="btn btn--ghost" onClick={() => choose(false)}>Reject analytics</button>
            <button type="button" className="btn" onClick={() => choose(true)}>Allow analytics</button>
          </div>
        </section>
      )}
      <dialog ref={dialog} className="dialog" aria-labelledby="consent-title">
        <h2 id="consent-title">Cookie preferences</h2>
        <p><strong>Strictly necessary:</strong> remembers this choice. Always on.</p>
        {ga4Id ? (
          <>
            <p><strong>Analytics (Google Analytics 4):</strong> {analytics ? 'currently allowed.' : 'currently off.'} No personal details or messages are sent.</p>
            <div className="consent__actions">
              <button type="button" className="btn btn--ghost" onClick={() => choose(false)}>Keep analytics off</button>
              <button type="button" className="btn" onClick={() => choose(true)}>Allow analytics</button>
            </div>
          </>
        ) : (
          <p>This website currently loads <strong>no analytics or advertising tags</strong>. There is nothing to opt in to.</p>
        )}
        <form method="dialog"><button className="btn btn--ghost" type="submit">Close</button></form>
      </dialog>
    </>
  );
}

export function ConsentButton({ label }: { label: string }) {
  return (
    <button type="button" className="linkbtn" onClick={() => document.dispatchEvent(new Event('destin:open-consent'))}>
      {label}
    </button>
  );
}
