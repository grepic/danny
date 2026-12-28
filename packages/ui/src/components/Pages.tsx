import { blockText, buildSearchIndex, destinToday, fill, formatPhone, labelGroup, formatUsd, fromPrice, isPriceTableVisible, getBookingHandoff, getOperator, routePath, searchDocs, type PageContent, type ServiceKind } from '@destin/core';
import { CompareToggles, ContactForm, Filterable, Lightbox, Planner, type LightboxItem, type PlannerService } from './Widgets.tsx';
import type { SiteData } from '../site.ts';
import type { PublicMedia } from '@destin/db';
import { BookingPanel, PageHero, ServiceCard, ServiceFacts, capacityText } from './Blocks.tsx';
import { Media, Picture, SIZES } from './Media.tsx';
import { PriceTableView } from './PriceTableView.tsx';
import { Rich, Sections } from './Sections.tsx';
import { Arrow } from './icons.tsx';
import { canTakeInquiries } from '@destin/db';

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
      <section className="section wrap" aria-labelledby="experience-list">
        <h2 id="experience-list" className="sr-only">Experiences</h2>
        <Filterable kinds={kinds} t={labelGroup(site.labels, 'filter')}>
          {site.services.map((s, i) => (
            <li key={s.id} data-kind={s.kind} data-name={s.name} data-order={i} data-text={`${s.name} ${s.tagline} ${getOperator(s.operatorId).name} ${s.summary}`}>
              <ServiceCard s={s} site={site} slot={SERVICE_CARD_SLOT[b]![s.id]!} />
            </li>
          ))}
          {b === 'aloha' && (
            <li data-kind="guide" data-name={blockText(page, 'crabTitle')} data-order={9} data-text="Crab Island sandbar destination guide tides family">
              <article className="card">
                <Media slot="aloha/fleet/02" media={site.media} className="card__media" sizes={SIZES.card} />
                <div className="card__body">
                  <p className="card__operator">{site.labels['card.guide']}</p>
                  <h3 className="card__title"><a className="card__link" href="/crab-island/">{blockText(page, 'crabTitle')}</a></h3>
                  <p>{blockText(page, 'crabBody')}</p>
                  <div className="card__foot"><span className="textlink" aria-hidden="true">{site.labels['card.guideMore']} <Arrow /></span></div>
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
    thumb: <Media slot={slot} media={site.media} sizes={i === 0 ? SIZES.galleryLarge : i === 3 ? SIZES.galleryLast : SIZES.gallerySmall} showTag={false} />,
    full: <Media slot={slot} media={site.media} sizes={SIZES.full} />,
  }));
  return (
    <>
      <header className="page-hero wrap page-hero--service">
        <div className="page-hero__copy">
          {page.eyebrow && <p className="eyebrow">{page.eyebrow}</p>}
          <h1>{page.h1}</h1>
          {page.lead && <p className="lead">{page.lead}</p>}
          <ServiceFacts s={s} site={site} />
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
                <p className="tile__price">{from !== null ? `Indicative from ${formatUsd(from)}` : note?.status === 'approved' && note.value ? note.value : site.labels['rates.live']}</p>
                <p>{site.labels['rates.note']}</p>
                {h.url ? (
                  <a className="btn btn--sm" href={h.url} target="_blank" rel="noopener noreferrer" data-track="booking_handoff" data-track-service-id={s.id} data-track-operator={h.operatorName} data-track-target-id={h.targetId}>
                    {site.labels['rates.button']}<span className="sr-only"> with {h.operatorName} (opens FareHarbor in a new tab)</span> ↗
                  </a>
                ) : (
                  <a className="btn btn--sm" href="/contact/">{site.labels['rates.ask']}</a>
                )}
              </li>
            );
          })}
        </ol>
      </section>
      {tables.length > 0 && (
        <section className="section wrap" aria-labelledby="indicative-rates" data-placement="rates-table">
          <h2 id="indicative-rates">{site.labels['rates.heading']}</h2>
          {tables.map(({ s, t }) => <PriceTableView key={s.id} id={`rt-${s.id}`} table={t} title={s.name} />)}
        </section>
      )}
      <Sections sections={page.sections} site={site} pageSlug={page.slug} />
    </>
  );
}

export function CompareBody({ site, page }: { site: SiteData; page: PageContent }) {
  const brand = site.brand.id;
  const slots = brand === 'aloha' ? ['aloha/compare/01', 'aloha/compare/02'] : ['rent-boats/compare/01', 'rent-boats/compare/02', 'rent-boats/compare/03'];
  const cols = site.compare.columns.flatMap((c, i) => {
    // Aloha compares two lengths of the same rental; Rent Boats has one column per service.
    const s = brand === 'aloha' ? site.services[0] : site.services.find((x) => x.id === c.id);
    if (!s) return [];
    const operator = getOperator(s.operatorId).name;
    const facts = { capacity: capacityText(s).value, departure: s.departure.value ?? 'Confirm with operator', operator };
    return [{ id: c.id, label: c.label, operator, slot: slots[i]!, serviceId: s.id, rows: site.compare.rows.map((r) => [r.label, fill(r.values[i]!, facts)] as const), href: `/${s.slug}/`, bookingUrl: getBookingHandoff(s.id, site.cfg, site.bookingUrlOverrides[s.id]).url }];
  });
  return (
    <>
      <PageHero page={page} site={site} />
      <section className="section wrap" aria-label="Comparison">
        <CompareToggles options={cols.map((c) => ({ id: c.id, label: c.label }))} t={labelGroup(site.labels, 'compare')}>
          {cols.map((c) => (
            <article className="compare__col" data-compare-col={c.id} key={c.id}>
              <Media slot={c.slot} media={site.media} className="card__media" sizes={cols.length > 2 ? SIZES.compare3 : SIZES.compare2} />
              <p className="card__operator">{c.operator}</p>
              <h2 className="compare__title">{c.label}</h2>
              <dl>
                {c.rows.map(([k, v], i) => (
                  <div key={i}><dt>{k}</dt><dd>{v}</dd></div>
                ))}
              </dl>
              <div className="compare__actions">
                <a className="btn btn--ghost btn--sm" href={c.href}>{site.labels['compare.details']}</a>
                {c.bookingUrl && (
                  <a className="btn btn--sm" href={c.bookingUrl} target="_blank" rel="noopener noreferrer" data-track="booking_handoff" data-track-service-id={c.serviceId} data-track-operator={c.operator} data-placement="compare">
                    {site.labels['compare.book']}<span className="sr-only"> with {c.operator} (opens FareHarbor in a new tab)</span> ↗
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
          t={labelGroup(site.labels, 'plan')}
          initial={{ service: sp(params, 'service'), date: sp(params, 'date'), guests: sp(params, 'guests'), quote: sp(params, 'quote'), extra: sp(params, 'extra'), submitted: sp(params, 'go') === '1' }}
        />
      </div>
      <Sections sections={page.sections} site={site} pageSlug={page.slug} />
    </>
  );
}

export function GalleryBody({ site, page, photos }: { site: SiteData; page: PageContent; photos: PublicMedia[] }) {
  return (
    <>
      <PageHero page={page} site={site} />
      <section className="section wrap" aria-label="Photographs">
        {photos.length ? (
          <Lightbox
            label="Gallery"
            items={photos.map((m, i) => ({ key: m.id, caption: `${m.alt} — Photo: ${m.credit}`, thumb: <Picture m={m} sizes={i === 0 ? SIZES.galleryLarge : i === 3 && photos.length === 4 ? SIZES.galleryLast : SIZES.gallerySmall} />, full: <Picture m={m} sizes={SIZES.full} /> }))}
          />
        ) : (
          <div className="empty empty--large">
            <h2>{blockText(page, 'emptyHeading')}</h2>
            <p><Rich text={blockText(page, 'emptyBody')} plain /></p>
            <a className="btn btn--ghost" href="/fleet/">{site.labels['link.gallery']}</a>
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
  const formAvailable = canTakeInquiries(b.id);
  const svc = sp(params, 'service');
  return (
    <>
      <PageHero page={page} site={site} />
      <section className="section wrap contact" aria-label="Contact options" data-placement="contact">
        <div className="contact__card">
          <p className="eyebrow">{blockText(page, 'teamEyebrow')}</p>
          <h2>{blockText(page, 'teamHeading')}</h2>
          {phone && <p className="contact__big"><a href={phone.href}>{phone.display}</a></p>}
          {b.email.value && <p><a href={`mailto:${b.email.value}`}>{b.email.value}</a></p>}
          {b.id === 'rent-boats' && (
            <p>Existing Aloha pontoon reservation? Call <a href="tel:+18502693333" data-operator="Aloha Pontoon Rentals">850-269-3333</a>. For slide boats and fishing, use the contact in your provider’s confirmation.</p>
          )}
          {b.address.value && <p>{b.address.value.streetAddress}, {b.address.value.addressLocality}, {b.address.value.addressRegion} {b.address.value.postalCode}</p>}
          <p className="note">{b.openingHours.status === 'approved' && b.openingHours.value ? fill(site.labels['menu.hours']!, { hours: b.openingHours.value }) : 'Confirm your exact check-in location and time in your booking confirmation.'}</p>
        </div>
        <div className="contact__form" id="contact-form">
          <h2>{blockText(page, 'formHeading')}</h2>
          {formAvailable ? (
            <ContactForm
              services={site.services.map((s) => ({ id: s.id, label: s.shortName }))}
              defaultService={svc}
              minDate={destinToday()}
              t={labelGroup(site.labels, 'form')}
              status={status === 'sent' || status === 'error' || status === 'unavailable' || status === 'rate' ? status : null}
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
  const t = labelGroup(site.labels, 'search');
  const hits = q ? searchDocs(buildSearchIndex(site.brand.id, site.pages), q) : [];
  return (
    <>
      <PageHero page={page} site={site} />
      <section className="section wrap" aria-label="Search">
        <form className="searchbox" role="search" action="/search/" method="get">
          <label htmlFor="q">{t.label}</label>
          <div className="searchbox__row">
            <input id="q" name="q" type="search" defaultValue={q} maxLength={100} placeholder={t.example} />
            <button className="btn" type="submit">{t.button}</button>
          </div>
        </form>
        {q && (
          <div className="results">
            <p role="status" data-search-count={hits.length}>
              {hits.length ? `${hits.length} result${hits.length === 1 ? '' : 's'} for “${q}”` : fill(t.none!, { query: q })}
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
                <p>{t.help}</p>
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
      <Sections sections={page.sections} site={site} pageSlug={page.slug} />
    </>
  );
}

export function LegalBody({ site, page }: { site: SiteData; page: PageContent }) {
  const legal = site.pages.filter((p) => p.kind === 'legal');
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
          <Sections sections={page.sections} site={site} pageSlug={page.slug} inArticle />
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
