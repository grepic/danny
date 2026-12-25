import { addableSections, allowedItemLinks, getPageText, hasHeroButton, routePath, SINGLE_SECTIONS, validateOverride, type BrandId, type PageText } from '@destin/core';
import { can } from '@destin/db';
import { requireUser, publicUrl } from '../../lib/auth';
import { adminPages, findAdminPage, linkOptions, type AdminPage, type PageValue } from '../../lib/pages';
import { discardPage, newPage, publishPage, revertPage } from '../actions';
import { ActionForm } from '../forms';
import { PageEditor } from './PageEditor';

const Status = ({ p }: { p: AdminPage }) => (
  <>
    {p.draft && <span className="pill pill--warn">draft waiting</span>}{' '}
    {p.custom ? <span className={`pill ${p.published ? 'pill--ok' : ''}`}>{p.published ? 'new page, live' : 'new page, not public'}</span> : p.published ? <span className="pill pill--ok">edited</span> : <span className="pill">original</span>}
  </>
);

export default async function Pages({ searchParams }: { searchParams: Promise<{ brand?: string; page?: string; name?: string; done?: string; v?: string }> }) {
  const u = await requireUser('content.read');
  const sp = await searchParams;
  const brand: BrandId = sp.brand === 'rent-boats' ? 'rent-boats' : 'aloha';
  const publisher = can(u.role, 'content.publish');
  const editor = can(u.role, 'content.edit');
  const pages = await adminPages(brand);
  const p = typeof sp.page === 'string' ? findAdminPage(brand, pages, sp.page) : null;
  const isNew = Boolean(p && !pages.includes(p));
  const done = { published: 'Published. The page is live.', discarded: 'Draft discarded.', reverted: 'Original texts restored.', deleted: 'Page deleted.' }[sp.done ?? ''];
  if (!p || (isNew && !editor)) {
    return (
      <>
        <h1>Pages</h1>
        <p className="muted">Edit headings, texts, sections, questions &amp; answers and the Google title of every page. Changes are saved as a draft; an owner publishes them.</p>
        {done && <p className="msg msg--ok" role="status">{done}</p>}
        <div className="tabs">
          {(['aloha', 'rent-boats'] as const).map((b) => <a key={b} href={`/pages?brand=${b}`} aria-current={b === brand ? 'page' : undefined}>{b === 'aloha' ? 'Aloha' : 'Rent Boats'}</a>)}
        </div>
        <table>
          <thead><tr><th>Page</th><th>Address</th><th>Main heading</th><th>Status</th></tr></thead>
          <tbody>
            {pages.map((x) => {
              const f = x.fields.find((y) => y.name === 'text');
              const r = f && f.published !== null ? validateOverride(brand, f.key, f.published) : null;
              return (
                <tr key={x.slug}>
                  <td><a href={`/pages?brand=${brand}&page=${x.slug}`}><strong>{x.page.breadcrumb}</strong></a></td>
                  <td>{routePath(x.page.slug)}</td>
                  <td>{r?.ok ? (r.value as PageText).h1 : x.page.h1}</td>
                  <td><Status p={x} /></td>
                </tr>
              );
            })}
          </tbody>
        </table>
        {editor && (
          <section className="card" aria-labelledby="new-page" style={{ marginTop: 18 }}>
            <h2 id="new-page">Add a new page</h2>
            <ActionForm action={newPage} keepValues>
              <input type="hidden" name="brand" value={brand} />
              <div className="row">
                <label>Page name<input name="name" maxLength={40} required placeholder="Dolphin tours" /></label>
                <label>Address<input name="slug" maxLength={42} required placeholder="dolphin-tours" autoCapitalize="none" /></label>
                <button className="btn">Continue</button>
              </div>
            </ActionForm>
            <p className="muted">The page opens in the editor. It is not public until you publish it; then add it to the menu under <a href={`/site?brand=${brand}&tab=menu`}>Menu &amp; labels</a>.</p>
          </section>
        )}
      </>
    );
  }
  const { page, slug, custom } = p;
  let outdated = false;
  const current = Object.fromEntries(
    p.fields.map((f) => {
      for (const v of [f.draft, f.published]) {
        if (v === null) continue;
        const r = validateOverride(brand, f.key, v);
        if (r.ok) return [f.name, r.value];
        outdated = true;
      }
      return [f.name, f.seed];
    }),
  );
  const value = (custom ? current.page ?? { name: (sp.name ?? page.breadcrumb).slice(0, 40), title: '', description: '', noindex: false, text: getPageText(page) } : current) as PageValue;
  const { edited: _edited, ...text } = value.text;
  const hidden = <><input type="hidden" name="brand" value={brand} /><input type="hidden" name="page" value={slug} /></>;
  const path = routePath(page.slug);
  const addable = [...new Set([...addableSections(page), ...page.sections.map((s) => s.type)])];
  return (
    <>
      <p><a href={`/pages?brand=${brand}`}>← All pages</a></p>
      <h1>{value.name || page.breadcrumb || 'New page'}</h1>
      <p className="muted">{brand === 'aloha' ? 'Aloha' : 'Rent Boats'} · {custom && !p.published ? path : <a href={publicUrl(brand) + path}>{path}</a>} · {isNew ? <span className="pill">not saved yet</span> : <Status p={p} />}</p>
      {done && <p className="msg msg--ok" role="status">{done}</p>}
      {outdated && <p className="msg msg--err">A saved text no longer fits the current page layout and is not shown on the site. Check the texts below and save again.</p>}
      {page.kind === 'legal' && <p className="msg msg--err">Legal text: have every change checked by a lawyer before publishing.</p>}
      <p className="muted">Plain text only. Enter makes a new line. Write prices, capacities and opening hours only if they are confirmed — they have their own fields under Content and Pricing.</p>
      <PageEditor
        key={`${brand}/${slug}/${sp.v ?? ''}`} brand={brand} slug={slug} isNew={isNew} canEdit={editor}
        initial={{ ...value, text }}
        blockLabels={Object.fromEntries((page.blocks ?? []).map((b) => [b.key, b.label]))}
        partLabels={Object.fromEntries((page.parts ?? []).map((x) => [x.key, x.label]))}
        heroButton={hasHeroButton(page)} addable={addable} single={[...SINGLE_SECTIONS]}
        links={linkOptions(brand, pages, custom ? [] : allowedItemLinks(brand, page))}
      >
        <div className="row">
          {p.draft && <a className="btn btn--ghost" href={`/preview?brand=${brand}&path=${encodeURIComponent(path)}`} target="_blank" rel="noopener">Preview on site ↗</a>}
          {publisher && p.draft && <ActionForm action={publishPage}>{hidden}<button className="btn">Publish</button></ActionForm>}
          {editor && p.draft && <form action={discardPage}>{hidden}<button className="btn btn--ghost">Discard draft</button></form>}
          {publisher && p.published && !custom && <form action={revertPage}>{hidden}<button className="btn btn--ghost">Restore original texts</button></form>}
        </div>
        {publisher && p.published && custom && (
          <details>
            <summary>Delete this page</summary>
            <p>The address {path} will stop working and links to it disappear from the site.</p>
            <form action={revertPage}>{hidden}<button className="btn btn--danger">Delete page</button></form>
          </details>
        )}
      </PageEditor>
    </>
  );
}
