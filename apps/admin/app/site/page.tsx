import { COMPARE_TOKENS, defaultCompare, defaultMenu, LABEL_GROUPS, labelDefs, labelMax, validateOverride, type BrandId, type CompareText, type SiteMenu } from '@destin/core';
import { can } from '@destin/db';
import { requireUser } from '../../lib/auth';
import { adminPages, linkOptions, overrideRows } from '../../lib/pages';
import { discardSite, publishSite, revertSite } from '../actions';
import { ActionForm } from '../forms';
import { CompareEditor, LabelsEditor, MenuEditor } from './SiteEditors';

const TABS = {
  menu: { name: 'Menu & footer', path: '/', help: 'Links in the header and footer. A link to a page that is not public yet is left out of the site until you publish that page.' },
  labels: { name: 'Buttons & form labels', path: '/', help: 'Words in curly brackets, e.g. {phone}, are filled in by the site: keep them. Notices about FareHarbor, prices, cookies and safety are fixed, because they must match what the site really does.' },
  compare: { name: 'Comparison table', path: '/compare/', help: `Use {${COMPARE_TOKENS.join('}, {')}} to insert the verified facts of the boat (edited under Content).` },
} as const;
type Tab = keyof typeof TABS;

export default async function Site({ searchParams }: { searchParams: Promise<{ brand?: string; tab?: string; done?: string; v?: string }> }) {
  const u = await requireUser('content.read');
  const sp = await searchParams;
  const brand: BrandId = sp.brand === 'rent-boats' ? 'rent-boats' : 'aloha';
  const tab: Tab = Object.hasOwn(TABS, sp.tab ?? '') ? (sp.tab as Tab) : 'menu';
  const key = `${tab}.${brand}`;
  const row = (await overrideRows(brand)).get(key);
  const pick = <T,>(seed: T): T => {
    for (const v of [row?.draft, row?.published]) {
      const r = v == null ? null : validateOverride(brand, key, v);
      if (r?.ok) return r.value as T;
    }
    return seed;
  };
  const draft = row?.draft != null;
  const published = row?.published != null;
  const publisher = can(u.role, 'content.publish');
  const editor = can(u.role, 'content.edit');
  const hidden = <><input type="hidden" name="brand" value={brand} /><input type="hidden" name="kind" value={tab} /></>;
  const done = { published: 'Published. The change is live.', discarded: 'Draft discarded.', reverted: 'Original version restored.' }[sp.done ?? ''];
  const controls = (
    <div className="row">
      {draft && <a className="btn btn--ghost" href={`/preview?brand=${brand}&path=${encodeURIComponent(TABS[tab].path)}`} target="_blank" rel="noopener">Preview on site ↗</a>}
      {publisher && draft && <ActionForm action={publishSite}>{hidden}<button className="btn">Publish</button></ActionForm>}
      {editor && draft && <form action={discardSite}>{hidden}<button className="btn btn--ghost">Discard draft</button></form>}
      {publisher && published && <form action={revertSite}>{hidden}<button className="btn btn--ghost">Restore original version</button></form>}
    </div>
  );
  const common = { brand, canEdit: editor, children: controls };
  const reload = `${key}/${sp.v ?? ''}`;
  return (
    <>
      <h1>Menu &amp; labels</h1>
      <div className="tabs">
        {(['aloha', 'rent-boats'] as const).map((b) => <a key={b} href={`/site?brand=${b}&tab=${tab}`} aria-current={b === brand ? 'page' : undefined}>{b === 'aloha' ? 'Aloha' : 'Rent Boats'}</a>)}
      </div>
      <div className="tabs">
        {(Object.keys(TABS) as Tab[]).map((t) => <a key={t} href={`/site?brand=${brand}&tab=${t}`} aria-current={t === tab ? 'page' : undefined}>{TABS[t].name}</a>)}
      </div>
      {done && <p className="msg msg--ok" role="status">{done}</p>}
      <p className="muted">{TABS[tab].help} {draft && <span className="pill pill--warn">draft waiting</span>} {published && <span className="pill pill--ok">edited</span>}</p>
      {tab === 'menu' && <MenuEditor key={reload} {...common} initial={pick<SiteMenu>(defaultMenu(brand))} links={linkOptions(brand, await adminPages(brand))} />}
      {tab === 'labels' && (
        <LabelsEditor key={reload} {...common} initial={pick<Record<string, string>>({})} groups={Object.entries(LABEL_GROUPS).map(([id, name]) => ({ id, name, rows: labelDefs(brand).filter((d) => d.group === id).map((d) => ({ key: d.key, label: d.label, text: d.text, max: labelMax(d.text) })) })).filter((g) => g.rows.length)} />
      )}
      {tab === 'compare' && <CompareEditor key={reload} {...common} initial={pick<CompareText>(defaultCompare(brand))} />}
    </>
  );
}
