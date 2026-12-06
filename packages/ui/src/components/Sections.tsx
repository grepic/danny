import type { LinkItem, Section } from '@destin/core';
import { Checklist, CostSplit, MapLoader } from '../client/index.ts';
import type { SiteData } from '../site.ts';
import { formatPhone } from '@destin/core';
import { Arrow } from './icons.tsx';

export function isExternal(href: string) {
  return /^https?:\/\//.test(href);
}

export function SmartLink({ href, children, className, track }: { href: string; children: React.ReactNode; className?: string; track?: Record<string, string> }) {
  const ext = isExternal(href);
  const data = track ? Object.fromEntries(Object.entries(track).map(([k, v]) => [`data-${k}`, v])) : {};
  return (
    <a className={className} href={href} {...(ext ? { target: '_blank', rel: 'noopener noreferrer' } : {})} {...data}>
      {children}
      {ext && <span className="sr-only"> (opens in a new tab)</span>}
    </a>
  );
}

function LinkRow({ links }: { links?: LinkItem[] }) {
  if (!links?.length) return null;
  return (
    <ul className="linkrow">
      {links.map((l) => (
        <li key={l.href}>
          <SmartLink href={l.href} className="textlink">
            {l.label} <Arrow />
          </SmartLink>
        </li>
      ))}
    </ul>
  );
}

export function SectionView({ section, site, pageSlug, index }: { section: Section; site: SiteData; pageSlug: string; index: number }) {
  const hid = `s-${pageSlug || 'home'}-${index}`;
  switch (section.type) {
    case 'cards':
      return (
        <section className="section wrap" aria-labelledby={hid}>
          <div className="section-head">
            <div>
              {section.eyebrow && <p className="eyebrow">{section.eyebrow}</p>}
              <h2 id={hid}>{section.heading}</h2>
            </div>
            {section.intro && <p className="section-head__intro">{section.intro}</p>}
          </div>
          <ol className={`tiles tiles--${Math.min(section.items.length, 4)}`}>
            {section.items.map((it) => (
              <li className="tile" key={it.title}>
                {it.kicker && <span className="tile__kicker" aria-hidden="true">{it.kicker}</span>}
                <h3>{it.title}</h3>
                <p>{it.body}</p>
                {it.href && <SmartLink href={it.href} className="textlink">Learn more <Arrow /></SmartLink>}
              </li>
            ))}
          </ol>
          <LinkRow links={section.links} />
        </section>
      );
    case 'steps':
      return (
        <section className="section wrap" aria-labelledby={hid}>
          {section.eyebrow && <p className="eyebrow">{section.eyebrow}</p>}
          <h2 id={hid} className="display">{section.heading}</h2>
          <ol className="steps">
            {section.items.map((it) => (
              <li className="step" key={it.title}>
                <span className="step__num">{it.kicker}</span>
                <h3>{it.title}</h3>
                <p>{it.body}</p>
                {it.href && <SmartLink href={it.href} className="textlink">{isExternal(it.href) ? 'Visit website' : 'Details'} <Arrow /></SmartLink>}
              </li>
            ))}
          </ol>
        </section>
      );
    case 'faq':
      return (
        <section className="section wrap faq" aria-labelledby={hid}>
          <div className="section-head">
            <div>
              {section.eyebrow && <p className="eyebrow">{section.eyebrow}</p>}
              <h2 id={hid}>{section.heading}</h2>
            </div>
            {section.intro && <p className="section-head__intro">{section.intro}</p>}
          </div>
          <div className="faq__list">
            {section.items.map((it) => (
              <details key={it.q}>
                <summary><span>{it.q}</span></summary>
                <p>{it.a}</p>
              </details>
            ))}
          </div>
        </section>
      );
    case 'local':
      return (
        <section className="section wrap" aria-labelledby={hid}>
          <div className="local">
            {section.eyebrow && <p className="eyebrow">{section.eyebrow}</p>}
            <h2 id={hid}>{section.heading}</h2>
            <p>{section.body}</p>
            <LinkRow links={section.links} />
          </div>
        </section>
      );
    case 'prose':
      return (
        <section className="prose__block" aria-labelledby={hid}>
          <h2 id={hid}>{section.heading}</h2>
          {section.body.map((p) => <p key={p}>{p}</p>)}
        </section>
      );
    case 'resources':
      return (
        <section className="section wrap" aria-labelledby={hid}>
          <div className="panel">
            {section.eyebrow && <p className="eyebrow">{section.eyebrow}</p>}
            <h2 id={hid}>{section.heading}</h2>
            {section.body.map((p) => <p key={p}>{p}</p>)}
            <LinkRow links={section.links} />
          </div>
        </section>
      );
    case 'checklist':
      return (
        <div className="wrap">
          <Checklist heading={section.heading} intro={section.intro} eyebrow={section.eyebrow} items={section.items} storageKey={`${site.brand.id}.${pageSlug}`} />
        </div>
      );
    case 'cost-split':
      return (
        <div className="wrap">
          <CostSplit heading={section.heading} intro={section.intro} />
        </div>
      );
    case 'map': {
      const a = site.brand.address.value;
      const addr = a ? `${a.streetAddress}, ${a.addressLocality}, ${a.addressRegion} ${a.postalCode}` : 'Destin Harbor, Destin, FL';
      const phone = site.brand.phone.value ? formatPhone(site.brand.phone.value) : null;
      return (
        <section className="section wrap" aria-labelledby={hid} data-placement="map">
          <div className="mapblock">
            <div className="mapblock__copy">
              <p className="eyebrow">On the map</p>
              <h2 id={hid}>{section.heading}</h2>
              <p className="mapblock__addr">{addr}</p>
              <p>{section.intro}</p>
              {site.brand.address.status !== 'approved' && (
                <p className="note">Published address. The exact dock and check-in point are confirmed in your booking confirmation.</p>
              )}
              <div className="actions">
                <a className="btn" href={site.brand.mapsUrl} target="_blank" rel="noopener noreferrer">Get directions<span className="sr-only"> in Google Maps (opens in a new tab)</span> ↗</a>
                {phone && <a className="btn btn--ghost" href={phone.href}>Call {phone.display}</a>}
              </div>
            </div>
            <MapLoader query={addr} address={addr} />
          </div>
        </section>
      );
    }
    case 'feature':
      return null;
    case 'planner-cta':
      return (
        <section className="section wrap" aria-labelledby={hid}>
          <div className="cta-band">
            <div>
              <p className="eyebrow">Plan before you book</p>
              <h2 id={hid}>Make the day yours.</h2>
              <p>Check your date and group against the published limits, review any quote, then continue to the operator.</p>
            </div>
            <a className="btn" href="/plan/">Open trip planner <span aria-hidden="true">→</span></a>
          </div>
        </section>
      );
  }
}

export function Sections({ sections, site, pageSlug }: { sections: Section[]; site: SiteData; pageSlug: string }) {
  return (
    <>
      {sections.map((s, i) => (
        <SectionView key={i} index={i} section={s} site={site} pageSlug={pageSlug} />
      ))}
    </>
  );
}
