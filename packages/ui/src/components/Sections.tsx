import { Fragment } from 'react';
import type { LinkItem, Section } from '@destin/core';
import { Checklist, CostSplit, MapLoader } from './Widgets.tsx';
import type { SiteData } from '../site.ts';
import { fill, formatPhone, labelGroup } from '@destin/core';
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

/** Plain text with line breaks; *words* become emphasis unless `plain`. Never interprets HTML. */
export function Rich({ text, plain }: { text: string; plain?: boolean }) {
  return text.split('\n').map((line, i) => (
    <Fragment key={i}>
      {i > 0 && <br />}
      {plain ? line : line.split(/\*([^*]+)\*/).map((part, j) => (j % 2 ? <em key={j}>{part}</em> : part))}
    </Fragment>
  ));
}

function LinkRow({ links }: { links?: LinkItem[] }) {
  if (!links?.length) return null;
  return (
    <ul className="linkrow">
      {links.map((l) => (
        <li key={l.href + l.label}>
          <SmartLink href={l.href} className="textlink">
            {l.label} <Arrow />
          </SmartLink>
        </li>
      ))}
    </ul>
  );
}

export function SectionView({ section, site, pageSlug, index, inArticle }: { section: Section; site: SiteData; pageSlug: string; index: number; inArticle?: boolean }) {
  const link = labelGroup(site.labels, 'link');
  const tools = labelGroup(site.labels, 'tools');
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
            {section.items.map((it, i) => (
              <li className="tile" key={i}>
                {it.kicker && <span className="tile__kicker" aria-hidden="true">{it.kicker}</span>}
                <h3>{it.title}</h3>
                <p><Rich text={it.body} plain /></p>
                {it.href && <SmartLink href={it.href} className="textlink">{link.more} <Arrow /></SmartLink>}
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
            {section.items.map((it, i) => (
              <li className="step" key={i}>
                <span className="step__num">{it.kicker}</span>
                <h3>{it.title}</h3>
                <p><Rich text={it.body} plain /></p>
                {it.href && <SmartLink href={it.href} className="textlink">{isExternal(it.href) ? link.website : link.details} <Arrow /></SmartLink>}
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
            {section.items.map((it, i) => (
              <details key={i}>
                <summary><span>{it.q}</span></summary>
                <p><Rich text={it.a} plain /></p>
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
            <p><Rich text={section.body} plain /></p>
            <LinkRow links={section.links} />
          </div>
        </section>
      );
    case 'prose': {
      const block = (
        <section className={inArticle ? 'prose__block' : 'prose prose__block'} aria-labelledby={hid}>
          <h2 id={hid}>{section.heading}</h2>
          {section.body.map((p, i) => <p key={i}><Rich text={p} plain /></p>)}
        </section>
      );
      return inArticle ? block : <div className="section wrap">{block}</div>;
    }
    case 'resources':
      return (
        <section className="section wrap" aria-labelledby={hid}>
          <div className="panel">
            {section.eyebrow && <p className="eyebrow">{section.eyebrow}</p>}
            <h2 id={hid}>{section.heading}</h2>
            {section.body.map((p, i) => <p key={i}><Rich text={p} plain /></p>)}
            <LinkRow links={section.links} />
          </div>
        </section>
      );
    case 'checklist':
      return (
        <div className="wrap">
          <Checklist id={hid} heading={section.heading} intro={section.intro} eyebrow={section.eyebrow} items={section.items} storageKey={`${site.brand.id}.${pageSlug}`} t={tools} />
        </div>
      );
    case 'cost-split':
      return (
        <div className="wrap">
          <CostSplit id={hid} heading={section.heading} intro={section.intro} t={tools} />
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
              <p className="eyebrow">{tools.mapEyebrow}</p>
              <h2 id={hid}>{section.heading}</h2>
              <p className="mapblock__addr">{addr}</p>
              <p>{section.intro}</p>
              {site.brand.address.status !== 'approved' && (
                <p className="note">Published address. The exact dock and check-in point are confirmed in your booking confirmation.</p>
              )}
              <div className="actions">
                <a className="btn" href={site.brand.mapsUrl} target="_blank" rel="noopener noreferrer">{tools.directions}<span className="sr-only"> in Google Maps (opens in a new tab)</span> ↗</a>
                {phone && <a className="btn btn--ghost" href={phone.href}>{fill(tools.mapCall!, { phone: phone.display })}</a>}
              </div>
            </div>
            <MapLoader query={addr} address={addr} label={tools.mapLoad!} />
          </div>
        </section>
      );
    }
    case 'planner-cta':
      return (
        <section className="section wrap" aria-labelledby={hid}>
          <div className="cta-band">
            <div>
              {section.eyebrow && <p className="eyebrow">{section.eyebrow}</p>}
              <h2 id={hid}>{section.heading}</h2>
              <p><Rich text={section.body} plain /></p>
            </div>
            <a className="btn" href="/plan/">{link.planner} <span aria-hidden="true">→</span></a>
          </div>
        </section>
      );
  }
}

export function Sections({ sections, site, pageSlug, inArticle }: { sections: Section[]; site: SiteData; pageSlug: string; inArticle?: boolean }) {
  return (
    <>
      {sections.map((s, i) => (
        <SectionView key={i} index={i} section={s} site={site} pageSlug={pageSlug} inArticle={inArticle} />
      ))}
    </>
  );
}
