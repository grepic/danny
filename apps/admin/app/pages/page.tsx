import { allowedItemLinks, getPages, getPageText, pageTextKey, routePath, validateOverride, type BrandId, type PageContent, type PageText } from '@destin/core';
import { can, listOverrides } from '@destin/db';
import { requireUser, publicUrl } from '../../lib/auth';
import { discardPage, publishPage, revertPage } from '../actions';
import { ActionForm } from '../forms';
import { PageEditor, type PageValue } from './PageEditor';

export default async function Pages({ searchParams }: { searchParams: Promise<{ brand?: string; page?: string; done?: string; v?: string }> }) {
  const u = await requireUser('content.read');
  const sp = await searchParams;
  const brand: BrandId = sp.brand === 'rent-boats' ? 'rent-boats' : 'aloha';
  const pages = getPages(brand).filter((p) => p.indexing !== 'private');
  const rows = Object.fromEntries((await listOverrides(brand)).map((r) => [r.key, r]));
  const keys = (p: PageContent) => ({ title: `page.${brand}.${p.slug || 'home'}.title`, description: `page.${brand}.${p.slug || 'home'}.description`, text: pageTextKey(brand, p) });
  const has = (p: PageContent, f: 'draft' | 'published') => Object.values(keys(p)).some((k) => rows[k]?.[f] != null);
  const tabs = (
    <div className="tabs">
      {(['aloha', 'rent-boats'] as const).map((b) => <a key={b} href={`/pages?brand=${b}`} aria-current={b === brand ? 'page' : undefined}>{b === 'aloha' ? 'Aloha' : 'Rent Boats'}</a>)}
    </div>
  );
  const page = pages.find((p) => (p.slug || 'home') === sp.page);
  if (!page) {
    return (
      <>
        <h1>Pages</h1>
        <p className="muted">Edit headings, texts, questions &amp; answers and the Google title of every page. Changes are saved as a draft; an owner publishes them.</p>
        {tabs}
        <table>
          <thead><tr><th>Page</th><th>Address</th><th>Main heading</th><th>Status</th></tr></thead>
          <tbody>
            {pages.map((p) => {
              const r = validateOverride(brand, pageTextKey(brand, p), rows[pageTextKey(brand, p)]?.published ?? getPageText(p));
              return (
                <tr key={p.slug}>
                  <td><a href={`/pages?brand=${brand}&page=${p.slug || 'home'}`}><strong>{p.breadcrumb}</strong></a></td>
                  <td>{routePath(p.slug)}</td>
                  <td>{r.ok ? (r.value as PageText).h1 : p.h1}</td>
                  <td>{has(p, 'draft') && <span className="pill pill--warn">draft waiting</span>} {has(p, 'published') ? <span className="pill pill--ok">edited</span> : <span className="pill">original</span>}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </>
    );
  }
  const k = keys(page);
  const slug = page.slug || 'home';
  const seed: PageValue = { title: page.title, description: page.description, text: getPageText(page) };
  let outdated = false;
  const pick = <T,>(key: string, fallback: T): T => {
    for (const v of [rows[key]?.draft, rows[key]?.published]) {
      if (v == null) continue;
      const r = validateOverride(brand, key, v);
      if (r.ok) return r.value as T;
      outdated = true;
    }
    return fallback;
  };
  const { edited: _edited, ...text } = pick<PageText>(k.text, seed.text);
  const initial: PageValue = { title: pick(k.title, seed.title), description: pick(k.description, seed.description), text };
  const names = Object.fromEntries(getPages(brand).map((p) => [routePath(p.slug), p.breadcrumb]));
  const links = allowedItemLinks(brand, page).map((href) => ({ href, label: names[href] ? `${names[href]} (${href})` : href }));
  const draft = has(page, 'draft');
  const hidden = <><input type="hidden" name="brand" value={brand} /><input type="hidden" name="page" value={slug} /></>;
  const publisher = can(u.role, 'content.publish');
  const editor = can(u.role, 'content.edit');
  const path = routePath(page.slug);
  const done = { published: 'Published. The page is live.', discarded: 'Draft discarded.', reverted: 'Original texts restored.' }[sp.done ?? ''];
  return (
    <>
      <p><a href={`/pages?brand=${brand}`}>← All pages</a></p>
      <h1>{page.breadcrumb}</h1>
      <p className="muted">{brand === 'aloha' ? 'Aloha' : 'Rent Boats'} · <a href={publicUrl(brand) + path}>{path}</a> · {draft ? <span className="pill pill--warn">draft waiting</span> : has(page, 'published') ? <span className="pill pill--ok">edited</span> : <span className="pill">original</span>}</p>
      {done && <p className="msg msg--ok" role="status">{done}</p>}
      {outdated && <p className="msg msg--err">A saved text no longer fits the current page layout and is not shown on the site. Check the texts below and save again.</p>}
      {page.kind === 'legal' && <p className="msg msg--err">Legal text: have every change checked by a lawyer before publishing.</p>}
      <p className="muted">Plain text only. Enter makes a new line. Write prices, capacities and opening hours only if they are confirmed — they have their own fields under Content and Pricing.</p>
      <PageEditor key={`${brand}/${slug}/${sp.v ?? ''}`} brand={brand} slug={slug} initial={initial} blockLabels={Object.fromEntries((page.blocks ?? []).map((b) => [b.key, b.label]))} links={links} canEdit={editor}>
        <div className="row">
          {draft && <a className="btn btn--ghost" href={`/preview?brand=${brand}&path=${encodeURIComponent(path)}`} target="_blank" rel="noopener">Preview on site ↗</a>}
          {publisher && draft && <ActionForm action={publishPage}>{hidden}<button className="btn">Publish</button></ActionForm>}
          {editor && draft && <form action={discardPage}>{hidden}<button className="btn btn--ghost">Discard draft</button></form>}
          {publisher && has(page, 'published') && <form action={revertPage}>{hidden}<button className="btn btn--ghost">Restore original texts</button></form>}
        </div>
      </PageEditor>
    </>
  );
}
