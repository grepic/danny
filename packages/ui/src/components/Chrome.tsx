import { fill, formatPhone, labelGroup, type BrandId, type PageContent } from '@destin/core';
import { breadcrumbTrail } from '@destin/core';
import { Nav, ConsentButton } from './Widgets.tsx';
import { BrandMark, Wordmark } from './icons.tsx';
import type { SiteData } from '../site.ts';
import { getBookingHandoff } from '@destin/core';

export function SkipLink() {
  return <a className="skip" href="#main">Skip to content</a>;
}

export function PreviewBar({ site }: { site: SiteData }) {
  const notes: string[] = [];
  if (site.preview) notes.push('Draft preview — unpublished changes are visible.');
  if (site.cfg.deployEnv !== 'production') notes.push(`${site.cfg.deployEnv.toUpperCase()} build · not the live website · indexing off`);
  if (!notes.length) return null;
  return (
    <div className="envbar" role="note">
      {notes.join(' · ')}
      {site.preview && <a href="/api/draft/?disable=1">Exit preview</a>}
    </div>
  );
}

export function Header({ site, path }: { site: SiteData; path: string }) {
  const b = site.brand;
  const primaryService = b.serviceIds[0]!;
  const handoff = getBookingHandoff(primaryService, site.cfg, site.bookingUrlOverrides[primaryService]);
  const cta =
    b.id === 'aloha' && handoff.url
      ? { href: handoff.url, external: true }
      : { href: b.id === 'aloha' ? '/contact/' : '/plan/', external: false };
  return (
    <header className="site-header" data-placement="header">
      {site.announcement && <p className="announce">{site.announcement}</p>}
      <div className="site-header__inner wrap">
        <a className="brand" href="/">
          <BrandMark brand={b.id} />
          <Wordmark brand={b.id} />
          <span className="sr-only"> home</span>
        </a>
        <Nav groups={b.nav} extra={site.navLinks} openLabel={site.labels['menu.open']!} closeLabel={site.labels['menu.close']!} path={path} />
        <a
          className="btn site-header__cta"
          href={cta.href}
          {...(cta.external
            ? { target: '_blank', rel: 'noopener noreferrer', 'data-track': 'booking_handoff', 'data-track-service-id': primaryService, 'data-track-operator': handoff.operatorName, 'data-track-target-id': handoff.targetId }
            : {})}
        >
          {site.labels['menu.cta']}
          {cta.external && <span className="sr-only"> (opens FareHarbor in a new tab)</span>}
          <span aria-hidden="true"> ↗</span>
        </a>
      </div>
    </header>
  );
}

export function Footer({ site }: { site: SiteData }) {
  const b = site.brand;
  const phone = b.phone.value ? formatPhone(b.phone.value) : null;
  const addr = b.address.value;
  const year = new Date().getFullYear();
  return (
    <footer className="site-footer" data-placement="footer">
      <div className="wrap site-footer__grid">
        <div className="site-footer__brand">
          <a className="brand" href="/">
            <BrandMark brand={b.id} />
            <Wordmark brand={b.id} />
            <span className="sr-only"> home</span>
          </a>
          <p>{b.description}</p>
          <address>
            {addr && (
              <>
                {addr.streetAddress}, {addr.addressLocality}, {addr.addressRegion} {addr.postalCode}
                <br />
              </>
            )}
            {phone && <a href={phone.href}>{phone.display}</a>}
            {b.email.value && (
              <>
                <br />
                <a href={`mailto:${b.email.value}`}>{b.email.value}</a>
              </>
            )}
          </address>
          {b.openingHours.status === 'approved' && b.openingHours.value && <p>{fill(site.labels['menu.hours']!, { hours: b.openingHours.value })}</p>}
        </div>
        {b.footer.map((g, i) => (
          <nav key={i} aria-label={`Footer: ${g.label}`}>
            <h2>{g.label}</h2>
            <ul>
              {g.links.map((l) => (
                <li key={l.href + l.label}><a href={l.href}>{l.label}</a></li>
              ))}
            </ul>
          </nav>
        ))}
        <div className="site-footer__fine">
          <p>
            © {year} {b.name}. Reservations, payments and on-water services are provided by the named operator through its own booking system.
            {b.id === 'rent-boats' ? ' Rent Boats Destin FL does not operate the listed boats.' : ''}
          </p>
          <p className="site-footer__links">
            <a href="/search/">{site.labels['menu.search']}</a>
            <ConsentButton label={site.labels['menu.cookies']!} />
            <a href="/operator-disclosure/">{site.labels['menu.disclosure']}</a>
          </p>
        </div>
      </div>
    </footer>
  );
}

export function Breadcrumbs({ brand, page }: { brand: BrandId; page: PageContent }) {
  if (!page.slug) return null;
  const trail = breadcrumbTrail(brand, page);
  return (
    <nav className="crumbs wrap" aria-label="Breadcrumb">
      <ol>
        {trail.map((c, i) => (
          <li key={c.path}>{i === trail.length - 1 ? <span aria-current="page">{c.name}</span> : <a href={c.path}>{c.name}</a>}</li>
        ))}
      </ol>
    </nav>
  );
}

/** Mobile sticky booking bar. Plain links (no JS); body padding prevents overlap; respects safe-area insets. */
export function StickyCta({ site, serviceId }: { site: SiteData; serviceId?: string }) {
  const b = site.brand;
  const t = labelGroup(site.labels, 'menu');
  const sid = (serviceId ?? b.serviceIds[0]) as (typeof b.serviceIds)[number];
  const h = getBookingHandoff(sid, site.cfg, site.bookingUrlOverrides[sid]);
  const phone = b.phone.value ? formatPhone(b.phone.value) : null;
  return (
    <div className="sticky-cta" data-placement="sticky-cta">
      {phone && (
        <a className="btn btn--ghost" href={phone.href}>
          {t.call}<span className="sr-only"> {phone.display}</span>
        </a>
      )}
      {b.id === 'rent-boats' && !serviceId ? (
        <a className="btn" href="/plan/">{t.find}</a>
      ) : h.url ? (
        <a className="btn" href={h.url} target="_blank" rel="noopener noreferrer" data-track="booking_handoff" data-track-service-id={sid} data-track-operator={h.operatorName} data-track-target-id={h.targetId}>
          {t.book}<span className="sr-only"> with {h.operatorName} (opens FareHarbor in a new tab)</span> ↗
        </a>
      ) : (
        <a className="btn" href="/contact/">{t.contact}</a>
      )}
    </div>
  );
}
