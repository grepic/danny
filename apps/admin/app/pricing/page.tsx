import { brands, destinToday, FACT_STATUSES, isPriceTableVisible, MAX_HOLIDAYS, MAX_OPTIONS, MAX_SEASONS, priceField, priceTableFormValues, priceTableSchema, type BrandId, type PriceTable } from '@destin/core';
import { can, listOverrides } from '@destin/db';
import { requireUser } from '../../lib/auth';
import { ActionForm } from '../forms';
import { discardContent, publishContent, revertContent, savePriceTable } from '../actions';

const range = (n: number) => Array.from({ length: n }, (_, i) => i);
const KINDS = [['weekday', 'Weekday'], ['weekend', 'Weekend'], ['holiday', 'Holiday']] as const;

function asTable(v: unknown): PriceTable | null {
  const r = priceTableSchema.safeParse(v);
  return r.success ? r.data : null;
}

export default async function Pricing({ searchParams }: { searchParams: Promise<{ brand?: string }> }) {
  const u = await requireUser('content.read');
  const sp = await searchParams;
  const brand: BrandId = sp.brand === 'rent-boats' ? 'rent-boats' : 'aloha';
  const rows = Object.fromEntries((await listOverrides(brand)).map((r) => [r.key, r]));
  const editor = can(u.role, 'content.edit');
  const publisher = can(u.role, 'content.publish');
  const today = destinToday();
  return (
    <>
      <h1>Pricing</h1>
      <p className="muted">
        Indicative rates by season, weekday / weekend / holiday. These are <strong>reference prices only</strong> — FareHarbor remains the source of the final price,
        fees, availability and checkout. A table appears on the public site only when its status is <code>approved</code> with a source, an owner has published it,
        and today is not past “Listed through”, so an outdated table disappears by itself. Leave a cell empty for “not listed”.
      </p>
      <div className="tabs">
        {(['aloha', 'rent-boats'] as const).map((b) => <a key={b} href={`/pricing?brand=${b}`} aria-current={b === brand ? 'page' : undefined}>{b === 'aloha' ? 'Aloha' : 'Rent Boats'}</a>)}
        <a className="btn btn--ghost" href={`/preview?brand=${brand}`}>Preview drafts on site ↗</a>
      </div>
      {brands[brand].serviceIds.map((svc) => {
        const key = `service.${brand}.${svc}.priceTable`;
        const row = rows[key];
        const pub = asTable(row?.published);
        const draft = asTable(row?.draft);
        const shown = Boolean(pub && isPriceTableVisible(pub, today));
        const vals = priceTableFormValues(draft ?? pub);
        const v = (n: string) => vals[n] ?? '';
        const f = `${brand}-${svc}`;
        return (
          <section className="card" key={svc} aria-labelledby={`h-${f}`}>
            <h2 id={`h-${f}`}>{svc}</h2>
            <p>
              {pub ? (shown ? <span className="pill pill--ok">live on site</span> : <span className="pill pill--warn">published but hidden ({pub.status !== 'approved' ? 'status not approved' : `expired ${pub.validThrough}`})</span>) : <span className="pill">no published table</span>}{' '}
              {draft && <span className="pill pill--warn">draft pending</span>}
            </p>
            {editor ? (
              <ActionForm action={savePriceTable} keepValues>
                <input type="hidden" name="brand" value={brand} />
                <input type="hidden" name="service" value={svc} />
                <fieldset>
                  <legend>Approval &amp; validity</legend>
                  <div className="row">
                    <label>Verification status<select name="status" defaultValue={v('status')}>{FACT_STATUSES.map((s) => <option key={s}>{s}</option>)}</select></label>
                    <label>Source / evidence (required unless unknown)<input name="source" defaultValue={v('source')} maxLength={300} placeholder="e.g. owner e-mail 2026-12-10" /></label>
                    <label>Listed through (last day shown)<input name="validThrough" type="date" defaultValue={v('validThrough')} required /></label>
                    <label>Note shown under the table<input name="note" defaultValue={v('note')} maxLength={300} placeholder="e.g. Fuel and tax not included." /></label>
                    <label className="row" style={{ alignItems: 'center', flexDirection: 'row' }}><input type="checkbox" name="weekendIncludesFriday" defaultChecked={v('weekendIncludesFriday') === 'on'} style={{ minHeight: 0 }} /> Friday counts as weekend</label>
                  </div>
                </fieldset>
                <fieldset>
                  <legend>Seasons (date ranges repeat every year; ranges may wrap the new year; must not overlap)</legend>
                  {range(MAX_SEASONS).map((i) => (
                    <div className="row" key={i}>
                      <label>Season {i + 1} name<input name={`s${i}_name`} defaultValue={v(`s${i}_name`)} maxLength={40} /></label>
                      <label>Start (MM-DD)<input name={`s${i}_start`} defaultValue={v(`s${i}_start`)} pattern="\d{2}-\d{2}" placeholder="05-15" maxLength={5} /></label>
                      <label>End (MM-DD)<input name={`s${i}_end`} defaultValue={v(`s${i}_end`)} pattern="\d{2}-\d{2}" placeholder="09-05" maxLength={5} /></label>
                    </div>
                  ))}
                </fieldset>
                <fieldset>
                  <legend>Holidays (exact dates — update every year; override weekend and weekday)</legend>
                  {range(MAX_HOLIDAYS).map((i) => (
                    <div className="row" key={i}>
                      <label>Holiday {i + 1} name<input name={`h${i}_name`} defaultValue={v(`h${i}_name`)} maxLength={60} /></label>
                      <label>First day<input type="date" name={`h${i}_start`} defaultValue={v(`h${i}_start`)} /></label>
                      <label>Last day (empty = one day)<input type="date" name={`h${i}_end`} defaultValue={v(`h${i}_end`)} /></label>
                    </div>
                  ))}
                </fieldset>
                <fieldset>
                  <legend>Prices in whole US dollars (rows = durations / options, columns = seasons × day type)</legend>
                  <div style={{ overflowX: 'auto' }}>
                    <table>
                      <thead>
                        <tr><th rowSpan={2} scope="col">Duration / option</th>{range(MAX_SEASONS).map((s) => <th key={s} colSpan={3} scope="colgroup">Season {s + 1}{v(`s${s}_name`) ? `: ${v(`s${s}_name`)}` : ' (unused)'}</th>)}</tr>
                        <tr>{range(MAX_SEASONS).flatMap((s) => KINDS.map(([k, l]) => <th key={`${s}${k}`} scope="col">{l}</th>))}</tr>
                      </thead>
                      <tbody>
                        {range(MAX_OPTIONS).map((o) => (
                          <tr key={o}>
                            <th scope="row"><input aria-label={`Option ${o + 1} label`} name={`o${o}_label`} defaultValue={v(`o${o}_label`)} maxLength={40} placeholder="e.g. 4 hours" /></th>
                            {range(MAX_SEASONS).flatMap((s) => KINDS.map(([k, l]) => (
                              <td key={`${s}${k}`}><input style={{ width: 84 }} inputMode="numeric" aria-label={`Option ${o + 1}, season ${s + 1}, ${l} price (USD)`} name={priceField(o, s, k)} defaultValue={v(priceField(o, s, k))} /></td>
                            )))}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </fieldset>
                <button className="btn">Save draft</button>
              </ActionForm>
            ) : <p className="muted">View only.</p>}
            <div className="row">
              {publisher && draft && <form action={publishContent}><input type="hidden" name="brand" value={brand} /><input type="hidden" name="key" value={key} /><button className="btn">Publish draft</button></form>}
              {editor && draft && <form action={discardContent}><input type="hidden" name="brand" value={brand} /><input type="hidden" name="key" value={key} /><button className="btn btn--ghost">Discard draft</button></form>}
              {publisher && pub && <form action={revertContent}><input type="hidden" name="brand" value={brand} /><input type="hidden" name="key" value={key} /><button className="btn btn--ghost">Remove published table</button></form>}
            </div>
          </section>
        );
      })}
    </>
  );
}
