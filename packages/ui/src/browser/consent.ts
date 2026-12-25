import { CONSENT_COOKIE, CONSENT_MAX_AGE_DAYS, CONSENT_VERSION, serializeConsent } from '@destin/core/analytics';
import { readConsent } from './analytics.ts';
import { $, $$, on } from './dom.ts';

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

function startGtag(ga4Id: string, crossDomains: string[]) {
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

export function consent() {
  const root = $('[data-consent]');
  if (!root) return;
  const dialog = $<HTMLDialogElement>('dialog', root)!;
  const banner = $('.consent', root);
  const state = $('[data-consent-state]', root);
  const { ga4, crossDomains } = root.dataset;

  const apply = (granted: boolean) => {
    if (state) state.textContent = granted ? 'currently allowed.' : 'currently off.';
    if (!ga4) return;
    if (!window.gtag) startGtag(ga4, crossDomains ? crossDomains.split(',') : []);
    window.gtag!('consent', 'update', { analytics_storage: granted ? 'granted' : 'denied' });
    if (!granted) return clearAnalyticsCookies();
    if ($('#ga4-loader')) return;
    const s = document.createElement('script');
    s.id = 'ga4-loader';
    s.async = true;
    s.src = `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(ga4)}`;
    document.head.append(s);
  };

  const decided = readConsent();
  if (banner) banner.hidden = decided !== null;
  if (decided?.analytics) apply(true);

  $$('[data-consent-open]').forEach((b) => on(b, 'click', () => dialog.showModal()));
  $$('[data-consent-choice]', root).forEach((b) => on(b, 'click', () => {
    const granted = b.dataset.consentChoice === '1';
    writeConsent(granted);
    apply(granted);
    if (banner) banner.hidden = true;
    dialog.close();
  }));
}
