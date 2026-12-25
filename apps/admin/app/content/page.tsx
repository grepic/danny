import { editableFields, FACT_STATUSES, STRUCTURED_KINDS, resolveSite, type BrandId, type Fact } from '@destin/core';
import { can, listOverrides } from '@destin/db';
import { requireUser } from '../../lib/auth';
import { ActionForm } from '../forms';
import { discardContent, publishContent, revertContent, saveContentDraft } from '../actions';

function show(v: unknown): string {
  if (v === null || v === undefined) return '—';
  if (typeof v === 'object' && v && 'status' in v) {
    const f = v as Fact<unknown>;
    return `${f.value ?? '(empty)'} · ${f.status}`;
  }
  return String(v);
}

export default async function Content({ searchParams }: { searchParams: Promise<{ brand?: string; group?: string }> }) {
  const u = await requireUser('content.read');
  const sp = await searchParams;
  const brand: BrandId = sp.brand === 'rent-boats' ? 'rent-boats' : 'aloha';
  const fields = editableFields(brand).filter((f) => f.kind !== 'price-table' && !STRUCTURED_KINDS.includes(f.kind));
  const groups = [...new Set(fields.map((f) => f.group))];
  const group = groups.includes(sp.group ?? '') ? sp.group! : groups[0]!;
  const rows = Object.fromEntries((await listOverrides(brand)).map((r) => [r.key, r]));
  const seed = resolveSite(brand);
  const seedValue = (key: string): unknown => {
    const [kind, , a, b] = key.split('.');
    if (kind === 'brand') return (seed.brand as unknown as Record<string, unknown>)[a!];
    if (kind === 'service') {
      const s = seed.services.find((x) => x.id === a);
      if (b === 'capacity') return s?.capacity;
      if (b === 'tagline') return s?.tagline;
      if (b === 'published') return true;
      return undefined;
    }
    if (kind === 'page') {
      const p = seed.pages.find((x) => (x.slug || 'home') === a);
      return b === 'title' ? p?.title : p?.description;
    }
  };
  const editor = can(u.role, 'content.edit');
  const publisher = can(u.role, 'content.publish');
  return (
    <>
      <h1>Content</h1>
      <p className="muted">Edits are saved as drafts, previewed on the private site, then published by an owner. Every value is validated; booking URLs must be registered FareHarbor targets.</p>
      <div className="tabs">
        {(['aloha', 'rent-boats'] as const).map((b) => <a key={b} href={`/content?brand=${b}`} aria-current={b === brand ? 'page' : undefined}>{b === 'aloha' ? 'Aloha' : 'Rent Boats'}</a>)}
        <a className="btn btn--ghost" href={`/preview?brand=${brand}`}>Preview drafts on site ↗</a>
      </div>
      <div className="tabs">
        {groups.map((g) => <a key={g} href={`/content?brand=${brand}&group=${encodeURIComponent(g)}`} aria-current={g === group ? 'page' : undefined}>{g}</a>)}
      </div>
      {fields.filter((f) => f.group === group).map((f) => {
        const row = rows[f.key];
        const current = row?.published ?? seedValue(f.key);
        const draft = row?.draft;
        const base = (draft ?? current) as Fact<unknown> | string | boolean | undefined;
        const fact = typeof base === 'object' && base !== null ? (base as Fact<unknown>) : null;
        return (
          <div className="card" key={f.key}>
            <strong>{f.label}</strong> <code>{f.key}</code>
            <p className="muted">Live: {show(current)} {row?.published !== undefined && row?.published !== null ? <span className="pill">override</span> : <span className="pill">seed</span>} {draft != null && <span className="pill pill--warn">draft: {show(draft)}</span>}</p>
            {f.help && <p className="muted">{f.help}</p>}
            {editor && (
              <ActionForm action={saveContentDraft}>
                <input type="hidden" name="brand" value={brand} />
                <input type="hidden" name="key" value={f.key} />
                <div className="row">
                  {f.kind === 'boolean' ? (
                    <label>Value<select name="value" defaultValue={String(base ?? true)}><option value="true">Shown</option><option value="false">Hidden</option></select></label>
                  ) : f.kind === 'textarea' ? (
                    <label>Value<textarea name="value" defaultValue={String(base ?? '')} maxLength={170} /></label>
                  ) : f.kind.startsWith('fact') ? (
                    <>
                      <label>Value<input name="value" defaultValue={fact?.value == null ? '' : String(fact.value)} /></label>
                      <label>Verification status<select name="status" defaultValue={fact?.status ?? 'unknown'}>{FACT_STATUSES.map((s) => <option key={s}>{s}</option>)}</select></label>
                      <label>Source / evidence<input name="source" defaultValue={fact?.source ?? ''} /></label>
                      <label>Note<input name="note" defaultValue={fact?.note ?? ''} /></label>
                    </>
                  ) : (
                    <label>Value<input name="value" defaultValue={typeof base === 'string' ? base : ''} /></label>
                  )}
                  <button className="btn">Save draft</button>
                </div>
              </ActionForm>
            )}
            <div className="row">
              {publisher && draft != null && <form action={publishContent}><input type="hidden" name="brand" value={brand} /><input type="hidden" name="key" value={f.key} /><button className="btn">Publish</button></form>}
              {editor && draft != null && <form action={discardContent}><input type="hidden" name="brand" value={brand} /><input type="hidden" name="key" value={f.key} /><button className="btn btn--ghost">Discard draft</button></form>}
              {publisher && row?.published != null && <form action={revertContent}><input type="hidden" name="brand" value={brand} /><input type="hidden" name="key" value={f.key} /><button className="btn btn--ghost">Revert to seed</button></form>}
            </div>
          </div>
        );
      })}
    </>
  );
}
