import { destinToday, getBookingHandoff, type PageContent } from '@destin/core';
import type { SiteData } from '../site.ts';
import { Media } from './Media.tsx';
import { ServiceCard } from './Blocks.tsx';
import { Sections } from './Sections.tsx';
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
  return (
    <>
      <section className="hero-a wrap" aria-labelledby="hero-title">
        <div className="hero-a__copy">
          <p className="eyebrow">{page.eyebrow}</p>
          <h1 id="hero-title">{page.h1}</h1>
          <p className="hero-a__tag">{site.brand.tagline}</p>
          <p className="lead">{page.lead}</p>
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
          <div className="hero-a__label" aria-hidden="true"><small>The Emerald Coast</small><b>Your day. Your pace.</b></div>
        </div>
      </section>
      <div className="ribbon" aria-hidden="true"><span>Destin Harbor</span><span>Crab Island</span><span>Family &amp; friends</span><span>Book direct with Aloha</span></div>
      <div className="wrap"><QuickPlanner site={site} placement="home-planner" /></div>

      <section className="section wrap" aria-labelledby="h-day">
        <div className="section-head">
          <div><p className="eyebrow">On the water</p><h2 id="h-day">Your kind of day.</h2></div>
          <a className="textlink" href="/fleet/">View all options <Arrow /></a>
        </div>
        <div className="duo">
          <ServiceCard s={s} site={site} slot="aloha/index/02" />
          <article className="card">
            <Media slot="aloha/index/03" media={site.media} className="card__media" sizes="(min-width: 900px) 50vw, 100vw" />
            <div className="card__body">
              <p className="card__operator">Destination guide</p>
              <h3 className="card__title"><a className="card__link" href="/crab-island/">Crab Island</a></h3>
              <p>Plan a day on the emerald shallows near Destin Pass.</p>
              <div className="card__foot"><span className="textlink" aria-hidden="true">Read the guide <Arrow /></span></div>
            </div>
          </article>
        </div>
      </section>

      <section className="section wrap" aria-labelledby="h-dine">
        <div className="feature">
          <Media slot="aloha/index/04" media={site.media} className="feature__media" sizes="(min-width: 900px) 50vw, 100vw" />
          <div className="feature__copy">
            <p className="eyebrow">Make a day of it</p>
            <h2 id="h-dine">Cruise by day.<br />Dine by sunset.</h2>
            <p>Continue your Destin day with waterfront dining at Marina Cafe — a separate reservation, made directly with the restaurant.</p>
            <a className="btn btn--light" href="/boat-and-dine/">Discover Boat &amp; Dine</a>
          </div>
        </div>
      </section>

      <section className="section wrap" aria-labelledby="h-slow">
        <div className="editorial">
          <Media slot="aloha/index/05" media={site.media} className="editorial__media" sizes="(min-width: 900px) 40vw, 100vw" />
          <div>
            <p className="eyebrow">A local perspective</p>
            <h2 id="h-slow" className="display">Out here, time slows down.</h2>
            <p className="lead">Make space for the things that matter: turquoise water, good company and a day away from the ordinary.</p>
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
  return (
    <>
      <section className="hero-m" aria-labelledby="hero-title">
        <div className="hero-m__grid">
          <div className="hero-m__copy">
            <p className="eyebrow">{page.eyebrow}</p>
            <h1 id="hero-title">
              <span className="hero-m__kicker">{page.h1}</span>
              <span className="hero-m__display">Go beyond the <em>shore.</em></span>
            </h1>
            <p className="lead">{page.lead}</p>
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
          <div><p className="eyebrow">01 / The collection</p><h2 id="h-collection" className="display">Three ways to <em>get out there.</em></h2></div>
          <p className="section-head__intro">Choose the experience first. Each named operator handles its own booking, conditions and departure details.</p>
        </div>
        <div className="bento">
          {site.services.map((s) => <ServiceCard key={s.id} s={s} site={site} slot={cardSlots[s.id]!} />)}
        </div>
      </section>

      <section className="section wrap" aria-labelledby="h-crab">
        <div className="destination">
          <Media slot="rent-boats/index/06" media={site.media} className="destination__media" sizes="(min-width: 900px) 50vw, 100vw" />
          <div className="destination__copy">
            <p className="eyebrow">02 / Destination</p>
            <h2 id="h-crab" className="display">Meet me at Crab Island.</h2>
            <p>Compare a pontoon and a slide boat for the sandbar, check local conditions and confirm the details with your operator.</p>
            <a className="btn" href="/crab-island/">Plan your Crab Island day <Arrow /></a>
          </div>
        </div>
      </section>

      <section className="section wrap" aria-labelledby="h-steps">
        <p className="eyebrow">03 / Your day, made simple</p>
        <h2 id="h-steps" className="display">Less planning.<br /><em>More water.</em></h2>
        <ol className="steps">
          <li className="step"><span className="step__num">01 / Explore</span><h3>Choose your experience.</h3><p>Pick a pontoon, waterslide boat or fishing charter.</p></li>
          <li className="step"><span className="step__num">02 / Confirm</span><h3>Book with the operator.</h3><p>Check live prices, availability, capacity and terms before paying.</p></li>
          <li className="step"><span className="step__num">03 / Arrive</span><h3>Meet at the harbor.</h3><p>Confirm the departure point and arrival instructions with your provider.</p></li>
        </ol>
      </section>

      <section className="section wrap" aria-label="Dining and questions">
        <div className="split">
          <div className="dine">
            <p className="eyebrow">04 / Beyond the boat</p>
            <h2>Water by day.<br />Dine by sunset.</h2>
            <p>Explore waterfront dining at Marina Cafe after your day on the water. Independent reservations apply.</p>
            <a className="btn btn--ghost" href="/boat-and-dine/">Boat &amp; Dine <Arrow /></a>
          </div>
          <div className="faq faq--compact">
            <p className="eyebrow">05 / Good to know</p>
            <h2>Before you go.</h2>
            <div className="faq__list">
              <details><summary><span>How many people can join?</span></summary><p>Published maximums are up to 12 (Aloha pontoon) and up to 14 (Double Fun). Fishing limits depend on the charter. Confirm for your boat.</p></details>
              <details><summary><span>Where do we meet?</span></summary><p>Each operator sets its own departure point; your confirmation names the dock.</p></details>
              <details><summary><span>Can I see prices and availability?</span></summary><p>Yes — in each operator’s FareHarbor booking page. We don’t publish unconfirmed prices.</p></details>
            </div>
            <a className="textlink" href="/faq/">All questions <Arrow /></a>
          </div>
        </div>
      </section>

      <Sections sections={page.sections} site={site} pageSlug="" />

      <section className="section wrap" aria-labelledby="h-cta">
        <div className="cta-big">
          <h2 id="h-cta" className="display">See you on the water.</h2>
          <a className="btn btn--dark" href="/plan/">Find your boat <Arrow /></a>
        </div>
      </section>
    </>
  );
}
