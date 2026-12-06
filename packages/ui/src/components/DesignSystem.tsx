import type { PageContent } from '@destin/core';
import type { SiteData } from '../site.ts';
import { PageHero } from './Blocks.tsx';
import { Media } from './Media.tsx';

const TOKENS: Record<string, string[]> = {
  aloha: ['--ink', '--paper', '--sand', '--emerald', '--teal', '--champagne', '--line', '--muted'],
  'rent-boats': ['--navy', '--paper', '--accent', '--ink', '--muted', '--line', '--surface'],
};

/** Private design-system review (dev/staging only — 404 in production). */
export function DesignSystemBody({ site, page }: { site: SiteData; page: PageContent }) {
  return (
    <>
      <PageHero page={page} site={site} />
      <div className="wrap ds">
        <section className="section" aria-labelledby="ds-colors">
          <h2 id="ds-colors">Colour tokens</h2>
          <ul className="ds__swatches">
            {TOKENS[site.brand.id]!.map((t) => (
              <li key={t}><span className="ds__swatch" style={{ background: `var(${t})` }} /><code>{t}</code></li>
            ))}
          </ul>
          {site.brand.id === 'rent-boats' && <p className="note">Pacific Signature is the provisional palette. Electric Marine and Luxury Ocean are compared in the private admin design-review screen — there is no public theme switch.</p>}
        </section>
        <section className="section" aria-labelledby="ds-type">
          <h2 id="ds-type">Typography</h2>
          <p className="eyebrow">Eyebrow / label</p>
          <p className="display" style={{ margin: 0 }}>Display heading</p>
          <h3>Heading level 3</h3>
          <p className="lead">Lead paragraph for introductions.</p>
          <p>Body copy at a comfortable measure for reading on every device.</p>
        </section>
        <section className="section" aria-labelledby="ds-btn">
          <h2 id="ds-btn">Buttons &amp; links</h2>
          <div className="actions">
            <button className="btn" type="button">Primary</button>
            <button className="btn btn--ghost" type="button">Secondary</button>
            <button className="btn btn--sm" type="button">Small</button>
            <button className="btn" type="button" disabled>Disabled</button>
            <a className="textlink" href="#ds-btn">Text link</a>
          </div>
        </section>
        <section className="section" aria-labelledby="ds-form">
          <h2 id="ds-form">Form controls</h2>
          <form className="form" onSubmit={undefined}>
            <div className="form__row">
              <label className="field" htmlFor="ds-a"><span>Text input</span><input id="ds-a" /></label>
              <label className="field" htmlFor="ds-b"><span>Invalid input</span><input id="ds-b" aria-invalid="true" aria-describedby="ds-b-e" /><span className="field__error" id="ds-b-e">Error message example.</span></label>
            </div>
          </form>
        </section>
        <section className="section" aria-labelledby="ds-media">
          <h2 id="ds-media">Media placeholders (review only)</h2>
          <div className="duo">
            <Media slot={`${site.brand.id}/gallery/01`} media={site.media} />
            <Media slot={`${site.brand.id}/gallery/0${site.brand.id === 'aloha' ? 4 : 9}`} media={site.media} />
          </div>
        </section>
      </div>
    </>
  );
}
