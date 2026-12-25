import { blockText, destinToday, getBookingHandoff, type PageContent } from '@destin/core';
import type { SiteData } from '../site.ts';
import { Media } from './Media.tsx';
import { ServiceCard } from './Blocks.tsx';
import { Rich, Sections } from './Sections.tsx';
import { Arrow } from './icons.tsx';

function QuickPlanner({ site, placement }: { site: SiteData; placement: string }) {
  const today = destinToday();
  return (
    <form className="quick" action="/plan/" method="get" data-placement={placement} aria-label="Quick trip planner">
      <input type="hidden" name="go" value="1" />
      <label>
        <span>01 / Experience</span>
        {site.services.length > 1 ? (
          <select name="service" defaultValue={site.services[0]!.id}>
            {site.services.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
          </select>
        ) : (
          <>
            <input type="hidden" name="service" value={site.services[0]!.id} />
            <span className="quick__static">{site.services[0]!.name}</span>
          </>
        )}
      </label>
      <label>
        <span>02 / Preferred date</span>
        <input type="date" name="date" min={today} />
      </label>
      <label>
        <span>03 / People</span>
        <input type="number" name="guests" min={1} max={99} inputMode="numeric" placeholder="e.g. 6" />
      </label>
      <button className="btn" type="submit">Check my plan <Arrow /></button>
      <p className="quick__note">Planning only — checked against published group limits. Nothing is sent to a booking system.</p>
    </form>
  );
}

export function AlohaHome({ site, page }: { site: SiteData; page: PageContent }) {
  const s = site.services[0]!;
  const h = getBookingHandoff(s.id, site.cfg, site.bookingUrlOverrides[s.id]);
  const t = (k: string) => blockText(page, k);
  return (
    <>
      <section className="hero-a wrap" aria-labelledby="hero-title">
        <div className="hero-a__copy">
          {page.eyebrow && <p className="eyebrow">{page.eyebrow}</p>}
          <h1 id="hero-title">{page.h1}</h1>
          <p className="hero-a__tag"><Rich text={t('slogan')} /></p>
          {page.lead && <p className="lead">{page.lead}</p>}
          <div className="actions" data-placement="hero">
            {h.url && (
              <a className="btn" href={h.url} target="_blank" rel="noopener noreferrer" data-track="booking_handoff" data-track-service-id={s.id} data-track-operator={h.operatorName} data-track-target-id={h.targetId}>
                Check availability<span className="sr-only"> (opens FareHarbor in a new tab)</span> ↗
              </a>
            )}
            <a className="btn btn--ghost" href="/pontoon/">Explore the pontoon</a>
          </div>
        </div>
        <div className="hero-a__visual">
          <Media slot="aloha/index/01" media={site.media} priority className="hero-a__media" sizes="(min-width: 900px) 50vw, 100vw" />
          <div className="hero-a__label" aria-hidden="true"><small>{t('heroNoteSmall')}</small><b>{t('heroNote')}</b></div>
        </div>
      </section>
      <div className="ribbon" aria-hidden="true">{t('ribbon').split('\n').filter(Boolean).map((x, i) => <span key={i}>{x}</span>)}</div>
      <div className="wrap"><QuickPlanner site={site} placement="home-planner" /></div>

      <section className="section wrap" aria-labelledby="h-day">
        <div className="section-head">
          <div><p className="eyebrow">{t('dayEyebrow')}</p><h2 id="h-day"><Rich text={t('dayHeading')} /></h2></div>
          <a className="textlink" href="/fleet/">View all options <Arrow /></a>
        </div>
        <div className="duo">
          <ServiceCard s={s} site={site} slot="aloha/index/02" />
          <article className="card">
            <Media slot="aloha/index/03" media={site.media} className="card__media" sizes="(min-width: 900px) 50vw, 100vw" />
            <div className="card__body">
              <p className="card__operator">Destination guide</p>
              <h3 className="card__title"><a className="card__link" href="/crab-island/">{t('crabTitle')}</a></h3>
              <p><Rich text={t('crabBody')} plain /></p>
              <div className="card__foot"><span className="textlink" aria-hidden="true">Read the guide <Arrow /></span></div>
            </div>
          </article>
        </div>
      </section>

      <section className="section wrap" aria-labelledby="h-dine">
        <div className="feature">
          <Media slot="aloha/index/04" media={site.media} className="feature__media" sizes="(min-width: 900px) 50vw, 100vw" />
          <div className="feature__copy">
            <p className="eyebrow">{t('dineEyebrow')}</p>
            <h2 id="h-dine"><Rich text={t('dineHeading')} /></h2>
            <p><Rich text={t('dineBody')} plain /></p>
            <a className="btn btn--light" href="/boat-and-dine/">Discover Boat &amp; Dine</a>
          </div>
        </div>
      </section>

      <section className="section wrap" aria-labelledby="h-slow">
        <div className="editorial">
          <Media slot="aloha/index/05" media={site.media} className="editorial__media" sizes="(min-width: 900px) 40vw, 100vw" />
          <div>
            <p className="eyebrow">{t('slowEyebrow')}</p>
            <h2 id="h-slow" className="display"><Rich text={t('slowHeading')} /></h2>
            <p className="lead"><Rich text={t('slowBody')} plain /></p>
            <div className="actions"><a className="btn" href="/crab-island/">Explore Crab Island</a><a className="btn btn--ghost" href="/guide/">Read the trip guide</a></div>
          </div>
        </div>
      </section>

      <Sections sections={page.sections} site={site} pageSlug="" />
    </>
  );
}

export function RentBoatsHome({ site, page }: { site: SiteData; page: PageContent }) {
  const cardSlots: Record<string, string> = { pontoon: 'rent-boats/index/02', 'double-decker': 'rent-boats/index/03', fishing: 'rent-boats/index/04' };
  const t = (k: string) => blockText(page, k);
  return (
    <>
      <section className="hero-m" aria-labelledby="hero-title">
        <div className="hero-m__grid">
          <div className="hero-m__copy">
            {page.eyebrow && <p className="eyebrow">{page.eyebrow}</p>}
            <h1 id="hero-title">
              <span className="hero-m__kicker">{page.h1}</span>
              <span className="hero-m__display"><Rich text={t('slogan')} /></span>
            </h1>
            {page.lead && <p className="lead">{page.lead}</p>}
            <div className="actions">
              <a className="btn" href="#experiences">Explore the boats <Arrow /></a>
              <a className="btn btn--ghost-light" href="/compare/">Compare activities</a>
            </div>
          </div>
          <div className="hero-m__art">
            <Media slot="rent-boats/index/01" media={site.media} priority className="hero-m__media" sizes="(min-width: 900px) 50vw, 100vw" />
            <span className="hero-m__coords" aria-hidden="true">30.39° N / 86.49° W</span>
          </div>
        </div>
      </section>
      <div className="wrap"><QuickPlanner site={site} placement="home-planner" /></div>

      <section className="section wrap" id="experiences" aria-labelledby="h-collection">
        <div className="section-head">
          <div><p className="eyebrow">{t('collectionEyebrow')}</p><h2 id="h-collection" className="display"><Rich text={t('collectionHeading')} /></h2></div>
          <p className="section-head__intro"><Rich text={t('collectionIntro')} plain /></p>
        </div>
        <div className="bento">
          {site.services.map((s) => <ServiceCard key={s.id} s={s} site={site} slot={cardSlots[s.id]!} />)}
        </div>
      </section>

      <section className="section wrap" aria-labelledby="h-crab">
        <div className="destination">
          <Media slot="rent-boats/index/06" media={site.media} className="destination__media" sizes="(min-width: 900px) 50vw, 100vw" />
          <div className="destination__copy">
            <p className="eyebrow">{t('crabEyebrow')}</p>
            <h2 id="h-crab" className="display"><Rich text={t('crabHeading')} /></h2>
            <p><Rich text={t('crabBody')} plain /></p>
            <a className="btn" href="/crab-island/">Plan your Crab Island day <Arrow /></a>
          </div>
        </div>
      </section>

      <section className="section wrap" aria-labelledby="h-steps">
        <p className="eyebrow">{t('stepsEyebrow')}</p>
        <h2 id="h-steps" className="display"><Rich text={t('stepsHeading')} /></h2>
        <ol className="steps">
          {[1, 2, 3].map((n) => (
            <li className="step" key={n}><span className="step__num">{t(`step${n}Label`)}</span><h3>{t(`step${n}Title`)}</h3><p><Rich text={t(`step${n}Body`)} plain /></p></li>
          ))}
        </ol>
      </section>

      <section className="section wrap" aria-label="Dining and questions">
        <div className="split">
          <div className="dine">
            <p className="eyebrow">{t('dineEyebrow')}</p>
            <h2><Rich text={t('dineHeading')} /></h2>
            <p><Rich text={t('dineBody')} plain /></p>
            <a className="btn btn--ghost" href="/boat-and-dine/">Boat &amp; Dine <Arrow /></a>
          </div>
          <div className="faq faq--compact">
            <p className="eyebrow">{t('faqEyebrow')}</p>
            <h2><Rich text={t('faqHeading')} /></h2>
            <div className="faq__list">
              {[1, 2, 3].map((n) => (
                <details key={n}><summary><span>{t(`q${n}`)}</span></summary><p><Rich text={t(`a${n}`)} plain /></p></details>
              ))}
            </div>
            <a className="textlink" href="/faq/">All questions <Arrow /></a>
          </div>
        </div>
      </section>

      <Sections sections={page.sections} site={site} pageSlug="" />

      <section className="section wrap" aria-labelledby="h-cta">
        <div className="cta-big">
          <h2 id="h-cta" className="display"><Rich text={t('ctaHeading')} /></h2>
          <a className="btn btn--dark" href="/plan/">Find your boat <Arrow /></a>
        </div>
      </section>
    </>
  );
}
