import { buildSearchIndex, destinToday, formatPhone, formatUsd, fromPrice, isPriceTableVisible, getBookingHandoff, getOperator, getPages, routePath, searchDocs, type PageContent, type ServiceKind } from '@destin/core';
import { CompareToggles, ContactForm, Filterable, Lightbox, Planner, type LightboxItem, type PlannerService } from '../client/index.ts';
import { getGallery, type SiteData } from '../site.ts';
import { BookingPanel, PageHero, ServiceCard, ServiceFacts, capacityText } from './Blocks.tsx';
import { Media, Picture } from './Media.tsx';
import { PriceTableView } from './PriceTableView.tsx';
import { Sections } from './Sections.tsx';
import { Arrow } from './icons.tsx';
import { hasDatabase, mailMode } from '@destin/db';

export type SearchParams = Record<string, string | string[] | undefined>;
const sp = (p: SearchParams, k: string) => (typeof p[k] === 'string' ? (p[k] as string).slice(0, 200) : undefined);

const SERVICE_CARD_SLOT: Record<string, Record<ServiceKind, string>> = {
  aloha: { pontoon: 'aloha/fleet/01', 'double-decker': '', fishing: '' },
  'rent-boats': { pontoon: 'rent-boats/fleet/01', 'double-decker': 'rent-boats/fleet/02', fishing: 'rent-boats/fleet/03' },
};

export function FleetBody({ site, page }: { site: SiteData; page: PageContent }) {
  const b = site.brand.id;
  const kinds: { value: string; label: string }[] = site.services.map((s) => ({ value: s.kind, label: s.shortName }));
  if (b === 'aloha') kinds.push({ value: 'guide', label: 'Destination guides' });
  return (
    <>
      <PageHero page={page} site={site} />
      <section className="section wrap" aria-label="Experiences">
        <Filterable kinds={kinds}>
          {site.services.map((s, i) => (
            <li key={s.id} data-kind={s.kind} data-name={s.name} data-order={i} data-text={`${s.name} ${s.tagline} ${getOperator(s.operatorId).name} ${s.summary}`}>
              <ServiceCard s={s} site={site} slot={SERVICE_CARD_SLOT[b]![s.id]!} />
            </li>
          ))}
          {b === 'aloha' && (
            <li data-kind="guide" data-name="Crab Island" data-order={9} data-text="Crab Island sandbar destination guide tides family">
              <article className="card">
                <Media slot="aloha/fleet/02" media={site.media} className="card__media" sizes="(min-width: 900px) 33vw, 100vw" />
                <div className="card__body">
                  <p className="card__operator">Destination guide</p>
                  <h3 className="card__title"><a className="card__link" href="/crab-island/">Crab Island</a></h3>
                  <p>Plan a family pontoon visit to the sandbar.</p>
                  <div className="card__foot"><span className="textlink" aria-hidden="true">Read the guide <Arrow /></span></div>
                </div>
              </article>
            </li>
          )}
        </Filterable>
      </section>
      <Sections sections={page.sections} site={site} pageSlug={page.slug} />
    </>
  );
}

export function ServiceBody({ site, page }: { site: SiteData; page: PageContent }) {
  const s = site.services.find((x) => x.id === page.serviceId)!;
  const brand = site.brand.id;
  const slots = [1, 2, 3, 4].map((n) => `${brand}/${s.slug}/0${n}`);
  const items: LightboxItem[] = slots.map((slot, i) => ({
    key: slot,
    caption: site.media[slot]?.alt || `${s.name} — original photo ${i + 1} pending`,
    thumb: <Media slot={slot} media={site.media} sizes="(min-width: 900px) 25vw, 50vw" showTag={false} />,
    full: <Media slot={slot} media={site.media} sizes="100vw" />,
  }));
  return (
    <>
      <header className="page-hero wrap page-hero--service">
        <div className="page-hero__copy">
          {page.eyebrow && <p className="eyebrow">{page.eyebrow}</p>}
          <h1>{page.h1}</h1>
          {page.lead && <p className="lead">{page.lead}</p>}
          <ServiceFacts s={s} />
        </div>
        <BookingPanel serviceId={s.id} site={site} />
      </header>
      <section className="section wrap" aria-label={`${s.name} photos`}>
        <Lightbox items={items} label={`${s.name} photos`} />
        {slots.some((slot) => !site.media[slot]) && <p className="note">Original {getOperator(s.operatorId).name} photography is awaiting owner approval — labelled placeholders are shown until then.</p>}
      </section>
      <Sections sections={page.sections} site={site} pageSlug={page.slug} />
    </>
  );
}

export function RatesBody({ site, page }: { site: SiteData; page: PageContent }) {
  const today = destinToday();
  const tables = site.services.flatMap((s) => {
    const t = site.priceTables[s.id];
    return isPriceTableVisible(t, today) ? [{ s, t }] : [];
  });
  return (
    <>
      <PageHero page={page} site={site} />
      <section className="section wrap" aria-labelledby="rate-options" data-placement="rates">
        <h2 id="rate-options" className="sr-only">Rate options by operator</h2>
        <ol className="tiles tiles--3">
          {site.services.map((s, i) => {
            const h = getBookingHandoff(s.id, site.cfg, site.bookingUrlOverrides[s.id]);
            const note = site.pricingNotes[s.id];
            const pt = site.priceTables[s.id];
            const from = isPriceTableVisible(pt, today) ? fromPrice(pt) : null;
            return (
              <li className="tile tile--rate" key={s.id}>
                <span className="tile__kicker">0{i + 1} / {getOperator(s.operatorId).name}</span>
                <h3>{s.name}</h3>
                <p className="tile__price">{from !== null ? `Indicative from ${formatUsd(from)}` : note?.status === 'approved' && note.value ? note.value : 'Live rate in checkout'}</p>
                <p>Final price, fees, availability and terms are set by the operator.</p>
                {h.url ? (
                  <a className="btn btn--sm" href={h.url} target="_blank" rel="noopener noreferrer" data-track="booking_handoff" data-track-service-id={s.id} data-track-operator={h.operatorName} data-track-target-id={h.targetId}>
                    Check rates<span className="sr-only"> with {h.operatorName} (opens FareHarbor in a new tab)</span> ↗
                  </a>
                ) : (
                  <a className="btn btn--sm" href="/contact/">Ask for a quote</a>
                )}
              </li>
            );
          })}
        </ol>
      </section>
      {tables.length > 0 && (
        <section className="section wrap" aria-labelledby="indicative-rates" data-placement="rates-table">
          <h2 id="indicative-rates">Seasonal, weekend and holiday rates</h2>
          {tables.map(({ s, t }) => <PriceTableView key={s.id} id={`rt-${s.id}`} table={t} title={s.name} />)}
        </section>
      )}
      <Sections sections={page.sections} site={site} pageSlug={page.slug} />
    </>
  );
}

export function CompareBody({ site, page }: { site: SiteData; page: PageContent }) {
  const brand = site.brand.id;
  type Col = { id: string; label: string; operator: string; slot: string; rows: [string, string][]; href: string; cta: string; bookingUrl: string | null; serviceId: ServiceKind };
  let cols: Col[];
  if (brand === 'aloha') {
    const s = site.services[0]!;
    const h = getBookingHandoff(s.id, site.cfg, site.bookingUrlOverrides[s.id]);
    const cap = capacityText(s).value;
    cols = [
      { id: 'shorter', label: 'Shorter outing', operator: 'Aloha Pontoon Rentals', slot: 'aloha/compare/01', serviceId: s.id, rows: [['Best for', 'A family visit to Crab Island with young children'], ['Capacity', cap], ['Durations', 'Offered durations shown at checkout'], ['Price', 'Live rate at checkout'], ['Booking', 'Aloha’s FareHarbor page']], href: '/pontoon/', cta: 'Pontoon details', bookingUrl: h.url },
      { id: 'longer', label: 'Longer day afloat', operator: 'Aloha Pontoon Rentals', slot: 'aloha/compare/02', serviceId: s.id, rows: [['Best for', 'A leisurely pace, lunch aboard, more time at the sandbar'], ['Capacity', cap], ['Durations', 'Offered durations shown at checkout'], ['Price', 'Live rate at checkout'], ['Booking', 'Aloha’s FareHarbor page']], href: '/pontoon/', cta: 'Pontoon details', bookingUrl: h.url },
    ];
  } else {
    const slots: Record<string, string> = { pontoon: 'rent-boats/compare/01', 'double-decker': 'rent-boats/compare/02', fishing: 'rent-boats/compare/03' };
    const best: Record<string, string> = { pontoon: 'Relaxed family day, Crab Island', 'double-decker': 'Groups who want waterslides', fishing: 'A fishing-focused trip with crew' };
    const who: Record<string, string> = { pontoon: 'Self-drive or optional paid driver', 'double-decker': 'Optional driver advertised', fishing: 'Captain-led charter' };
    cols = site.services.map((s) => {
      const h = getBookingHandoff(s.id, site.cfg, site.bookingUrlOverrides[s.id]);
      return { id: s.id, label: s.shortName, operator: getOperator(s.operatorId).name, slot: slots[s.id]!, serviceId: s.id, rows: [['Best for', best[s.id]!], ['Who drives', who[s.id]!], ['Capacity', capacityText(s).value], ['Departure', s.departure.value ?? 'Confirm with operator'], ['Price', 'Live rate at checkout'], ['Booking', `${getOperator(s.operatorId).name} on FareHarbor`]], href: `/${s.slug}/`, cta: 'Full details', bookingUrl: h.url };
    });
  }
  return (
    <>
      <PageHero page={page} site={site} />
      <section className="section wrap" aria-label="Comparison">
        <CompareToggles options={cols.map((c) => ({ id: c.id, label: c.label }))}>
          {cols.map((c) => (
            <article className="compare__col" data-compare-col={c.id} key={c.id}>
              <Media slot={c.slot} media={site.media} className="card__media" sizes="(min-width: 900px) 33vw, 100vw" />
              <p className="card__operator">{c.operator}</p>
              <h2 className="compare__title">{c.label}</h2>
              <dl>
                {c.rows.map(([k, v]) => (
                  <div key={k}><dt>{k}</dt><dd>{v}</dd></div>
                ))}
              </dl>
              <div className="compare__actions">
                <a className="btn btn--ghost btn--sm" href={c.href}>{c.cta}</a>
                {c.bookingUrl && (
                  <a className="btn btn--sm" href={c.bookingUrl} target="_blank" rel="noopener noreferrer" data-track="booking_handoff" data-track-service-id={c.serviceId} data-track-operator={c.operator} data-placement="compare">
                    Check options<span className="sr-only"> with {c.operator} (opens FareHarbor in a new tab)</span> ↗
                  </a>
                )}
              </div>
            </article>
          ))}
        </CompareToggles>
      </section>
      <Sections sections={page.sections} site={site} pageSlug={page.slug} />
    </>
  );
}

export function PlanBody({ site, page, params }: { site: SiteData; page: PageContent; params: SearchParams }) {
  const services: PlannerService[] = site.services.map((s) => {
    const h = getBookingHandoff(s.id, site.cfg, site.bookingUrlOverrides[s.id]);
    const op = getOperator(s.operatorId);
    const phoneRaw = h.operatorPhone ?? (s.operatorId === 'aloha' || site.brand.id === 'rent-boats' ? site.brand.phone.value : null);
    const pt = site.priceTables[s.id];
    return { id: s.id, label: s.shortName, operator: op.name, publishedMax: s.capacity.value, bookingUrl: h.url, phone: phoneRaw ? formatPhone(phoneRaw) : null, priceTable: isPriceTableVisible(pt, destinToday()) ? pt : null };
  });
  return (
    <>
      <PageHero page={page} site={site} />
      <div className="wrap">
        <p className="notice" role="note">Planning tool only. Dates are not checked against live inventory, and no reservation, payment or confirmation is made on this website.</p>
        <Planner
          services={services}
          contactHref="/contact/"
          initial={{ service: sp(params, 'service'), date: sp(params, 'date'), guests: sp(params, 'guests'), quote: sp(params, 'quote'), extra: sp(params, 'extra'), submitted: sp(params, 'go') === '1' }}
        />
      </div>
    </>
  );
}

export async function GalleryBody({ site, page }: { site: SiteData; page: PageContent }) {
  const items = await getGallery(site.brand.id);
  return (
    <>
      <PageHero page={page} site={site} />
      <section className="section wrap" aria-label="Photographs">
        {items.length ? (
          <Lightbox
            label="Gallery"
            items={items.map((m) => ({ key: m.id, caption: `${m.alt} — Photo: ${m.credit}`, thumb: <Picture m={m} sizes="(min-width: 900px) 25vw, 50vw" />, full: <Picture m={m} sizes="100vw" /> }))}
          />
        ) : (
          <div className="empty empty--large">
            <h2>Original photography is on its way.</h2>
            <p>We only publish photos of the operators’ own boats and departure points, with written permission. The first approved images will appear here — until then, nothing on this site is a stock or AI image.</p>
            <a className="btn btn--ghost" href="/fleet/">Explore the experiences</a>
          </div>
        )}
      </section>
      <Sections sections={page.sections} site={site} pageSlug={page.slug} />
    </>
  );
}

export function ContactBody({ site, page, params }: { site: SiteData; page: PageContent; params: SearchParams }) {
  const b = site.brand;
  const phone = b.phone.value ? formatPhone(b.phone.value) : null;
  const status = sp(params, 'status');
  const formAvailable = hasDatabase() && (mailMode() !== 'none' || site.cfg.deployEnv !== 'production');
  const svc = sp(params, 'service');
  return (
    <>
      <PageHero page={page} site={site} />
      <section className="section wrap contact" aria-label="Contact options" data-placement="contact">
        <div className="contact__card">
          <p className="eyebrow">Destin Harbor</p>
          <h2>Talk to the team</h2>
          {phone && <p className="contact__big"><a href={phone.href}>{phone.display}</a></p>}
          {b.email.value && <p><a href={`mailto:${b.email.value}`}>{b.email.value}</a></p>}
          {b.id === 'rent-boats' && (
            <p>Existing Aloha pontoon reservation? Call <a href="tel:+18502693333" data-operator="Aloha Pontoon Rentals">850-269-3333</a>. For slide boats and fishing, use the contact in your provider’s confirmation.</p>
          )}
          {b.address.value && <p>{b.address.value.streetAddress}, {b.address.value.addressLocality}, {b.address.value.addressRegion} {b.address.value.postalCode}</p>}
          <p className="note">{b.openingHours.status === 'approved' && b.openingHours.value ? `Hours: ${b.openingHours.value}` : 'Confirm your exact check-in location and time in your booking confirmation.'}</p>
        </div>
        <div className="contact__form" id="contact-form">
          <h2>Send an enquiry</h2>
          {formAvailable ? (
            <ContactForm
              services={site.services.map((s) => ({ id: s.id, label: s.shortName }))}
              defaultService={svc}
              minDate={destinToday()}
              initialStatus={status === 'sent' || status === 'error' || status === 'unavailable' || status === 'rate' ? status : null}
              fallback={{ phone: phone ?? undefined, email: b.email.value ?? undefined }}
            />
          ) : (
            <div className="form-status" role="note">
              <p><strong>Online enquiries are not available yet.</strong> Message delivery has not been configured, so the form is switched off rather than pretending to send.</p>
              <p>{phone && <>Please call <a href={phone.href}>{phone.display}</a></>}{phone && b.email.value && ' or '}{b.email.value && <>email <a href={`mailto:${b.email.value}`}>{b.email.value}</a></>}.</p>
            </div>
          )}
        </div>
      </section>
      <Sections sections={page.sections} site={site} pageSlug={page.slug} />
    </>
  );
}

export function SearchBody({ site, page, params }: { site: SiteData; page: PageContent; params: SearchParams }) {
  const q = sp(params, 'q') ?? '';
  const hits = q ? searchDocs(buildSearchIndex(site.brand.id).filter((d) => site.pages.some((p) => routePath(p.slug) === d.path)), q) : [];
  return (
    <>
      <PageHero page={page} site={site} />
      <section className="section wrap" aria-label="Search">
        <form className="searchbox" role="search" action="/search/" method="get">
          <label htmlFor="q">Search all pages</label>
          <div className="searchbox__row">
            <input id="q" name="q" type="search" defaultValue={q} maxLength={100} placeholder="e.g. parking, life jackets, waterslide" />
            <button className="btn" type="submit">Search</button>
          </div>
        </form>
        {q && (
          <div className="results">
            <p role="status" data-search-count={hits.length}>
              {hits.length ? `${hits.length} result${hits.length === 1 ? '' : 's'} for “${q}”` : `No results for “${q}”.`}
            </p>
            {hits.length ? (
              <ol>
                {hits.map((h) => (
                  <li key={h.path}>
                    <a href={h.path}><strong>{h.heading}</strong></a>
                    <p>{h.snippet}</p>
                  </li>
                ))}
              </ol>
            ) : (
              <div className="empty">
                <p>Try a shorter word, or start from one of these:</p>
                <ul className="linkrow">
                  <li><a className="textlink" href="/fleet/">Experiences</a></li>
                  <li><a className="textlink" href="/faq/">FAQ</a></li>
                  <li><a className="textlink" href="/contact/">Contact</a></li>
                </ul>
              </div>
            )}
          </div>
        )}
      </section>
    </>
  );
}

export function LegalBody({ site, page }: { site: SiteData; page: PageContent }) {
  const legal = getPages(site.brand.id).filter((p) => p.kind === 'legal');
  return (
    <>
      <PageHero page={page} site={site} />
      <div className="wrap legal">
        <nav className="legal__nav" aria-label="Legal information">
          <ul>
            {legal.map((p) => (
              <li key={p.slug}><a href={routePath(p.slug)} aria-current={p.slug === page.slug ? 'page' : undefined}>{p.breadcrumb}</a></li>
            ))}
          </ul>
        </nav>
        <article className="prose">
          {!site.cfg.legalApproved && (
            <p className="notice" role="note">Draft pending legal review. Business identity, effective date and final practices must be confirmed before publication.</p>
          )}
          <Sections sections={page.sections} site={site} pageSlug={page.slug} />
          <p className="note">Last reviewed {page.reviewed}.</p>
        </article>
      </div>
    </>
  );
}

export function ArticleBody({ site, page }: { site: SiteData; page: PageContent }) {
  return (
    <>
      <PageHero page={page} site={site} />
      <Sections sections={page.sections} site={site} pageSlug={page.slug} />
    </>
  );
}
