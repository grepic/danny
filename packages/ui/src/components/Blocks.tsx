import { destinToday, fill, formatPhone, labelGroup, formatUsd, fromPrice, getBookingHandoff, isPriceTableVisible, getOperator, type PageContent, type Service, type ServiceKind } from '@destin/core';
import { SaveButton, ShareButtons } from './Widgets.tsx';
import type { SiteData } from '../site.ts';
import { Media } from './Media.tsx';
import { Arrow } from './icons.tsx';
import { serializeJsonLd } from '@destin/core';

export function JsonLd({ data }: { data: unknown }) {
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: serializeJsonLd(data) }} />;
}

export function PageHero({ page, site, aside }: { page: PageContent; site: SiteData; aside?: React.ReactNode }) {
  const hasMedia = Boolean(page.heroSlot);
  return (
    <header className={`page-hero wrap ${hasMedia || aside ? 'page-hero--split' : ''}`}>
      <div className="page-hero__copy">
        {page.eyebrow && <p className="eyebrow">{page.eyebrow}</p>}
        <h1>{page.h1}</h1>
        {page.lead && <p className="lead">{page.lead}</p>}
        {page.primaryCta && (
          <div className="actions">
            <a className="btn" href={page.primaryCta.href} {...(/^https?:/.test(page.primaryCta.href) ? { target: '_blank', rel: 'noopener noreferrer' } : {})}>
              {page.primaryCta.label} <Arrow />
            </a>
          </div>
        )}
      </div>
      {aside ?? (hasMedia && <Media slot={page.heroSlot!} media={site.media} priority className="page-hero__media" sizes="(min-width: 900px) 45vw, 100vw" />)}
    </header>
  );
}

export function capacityText(s: Service): { value: string; note?: string } {
  const c = s.capacity;
  if (c.value === null || c.status === 'unknown') return { value: 'Confirm with operator', note: c.note };
  if (c.status === 'approved') return { value: `Up to ${c.value} guests` };
  return { value: `Up to ${c.value} guests*`, note: c.note };
}

export function ServiceCard({ s, site, slot, headingLevel = 3 }: { s: Service; site: SiteData; slot: string; headingLevel?: 2 | 3 }) {
  const op = getOperator(s.operatorId);
  const H = `h${headingLevel}` as 'h2' | 'h3';
  const cap = capacityText(s);
  const t = labelGroup(site.labels, 'card');
  return (
    <article className="card">
      <Media slot={slot} media={site.media} sizes="(min-width: 900px) 33vw, 100vw" className="card__media" />
      <div className="card__body">
        <p className="card__operator">{op.name}</p>
        <H className="card__title">
          <a href={`/${s.slug}/`} className="card__link" data-track="service_select" data-track-service-id={s.id}>{s.name}</a>
        </H>
        <p>{s.tagline}</p>
        <dl className="card__facts">
          <div><dt>{t.capacity}</dt><dd>{cap.value}</dd></div>
          <div><dt>{t.price}</dt><dd>{t.priceValue}</dd></div>
        </dl>
        <div className="card__foot">
          <span className="textlink" aria-hidden="true">{t.more} <Arrow /></span>
          <SaveButton id={s.id} title={s.name} t={labelGroup(site.labels, 'link')} />
        </div>
      </div>
    </article>
  );
}

export function BookingPanel({ serviceId, site }: { serviceId: ServiceKind; site: SiteData }) {
  const s = site.services.find((x) => x.id === serviceId)!;
  const h = getBookingHandoff(serviceId, site.cfg, site.bookingUrlOverrides[serviceId]);
  const op = getOperator(s.operatorId);
  const brandPhone = site.brand.phone.value ? formatPhone(site.brand.phone.value) : null;
  const opPhone = h.operatorPhone ? formatPhone(h.operatorPhone) : null;
  const phone = s.operatorId === 'aloha' ? opPhone ?? brandPhone : opPhone ?? brandPhone;
  const pricing = site.pricingNotes[serviceId];
  const pt = site.priceTables[serviceId];
  const from = isPriceTableVisible(pt, destinToday()) ? fromPrice(pt) : null;
  const t = labelGroup(site.labels, 'book');
  return (
    <aside className="booking" aria-labelledby={`book-${serviceId}`} data-placement="booking-panel">
      <p className="eyebrow">{t.eyebrow}</p>
      <h2 id={`book-${serviceId}`}>{t.heading}</h2>
      <p className="booking__price">
        {from !== null ? `Indicative rates from ${formatUsd(from)} — varies by season, weekend and holiday. Final price in checkout.` : pricing?.status === 'approved' && pricing.value ? pricing.value : t.noPrice}
      </p>
      {h.url ? (
        <a className="btn btn--block" href={h.url} target="_blank" rel="noopener noreferrer" data-track="booking_handoff" data-track-service-id={serviceId} data-track-operator={op.name} data-track-target-id={h.targetId}>
          {t.button}<span className="sr-only"> with {op.name} (opens FareHarbor in a new tab)</span> ↗
        </a>
      ) : (
        <p className="note">Online booking links are temporarily disabled. Please call or send an enquiry.</p>
      )}
      <p className="note">{h.disclosure}</p>
      <div className="booking__alt">
        {phone && <a className="btn btn--ghost btn--block" href={phone.href} data-operator={op.name}>{fill(t.call!, { phone: phone.display })}</a>}
        <a className="btn btn--ghost btn--block" href={`/plan/?service=${serviceId}`}>{t.plan}</a>
      </div>
      <div className="booking__social">
        <SaveButton id={s.id} title={s.name} t={labelGroup(site.labels, 'link')} />
        <ShareButtons title={s.name} serviceId={s.id} url={`${site.cfg.siteUrl}/${s.slug}/`} t={labelGroup(site.labels, 'link')} />
      </div>
    </aside>
  );
}

export function ServiceFacts({ s, site }: { s: Service; site: SiteData }) {
  const t = labelGroup(site.labels, 'facts') as Record<string, string>;
  const op = getOperator(s.operatorId);
  const cap = capacityText(s);
  const rows: [string, string][] = [
    [t.activity!, s.name],
    [t.operator!, op.name],
    [t.departure!, s.departure.value ? `${s.departure.value}${s.departure.status === 'approved' ? '' : ' (confirm at booking)'}` : 'Confirm at booking'],
    [t.capacity!, cap.value],
    [t.durations!, s.durations.status === 'approved' && s.durations.value ? s.durations.value.join(', ') : t.durationsValue!],
    [t.price!, t.priceValue!],
  ];
  if (s.inclusions.value) rows.push([t.inclusions!, `${s.inclusions.value.join(', ')}${s.inclusions.status === 'approved' ? '' : '*'}`]);
  return (
    <div className="facts">
      <dl>
        {rows.map(([k, v], i) => (
          <div key={i}><dt>{k}</dt><dd>{v}</dd></div>
        ))}
      </dl>
      {(cap.note || s.inclusions.note) && (
        <p className="note">
          {cap.note && <>* {cap.note} </>}
          {s.inclusions.value && s.inclusions.note && <>* {s.inclusions.note}</>}
        </p>
      )}
    </div>
  );
}
