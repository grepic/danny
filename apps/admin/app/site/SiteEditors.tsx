'use client';
import type { ReactNode } from 'react';
import type { CompareText, SiteMenu } from '@destin/core';
import { saveSite } from '../actions';
import { DraftForm, Field, LinksEditor, List, type LinkOption } from '../editor';

interface Base {
  brand: string;
  canEdit: boolean;
  children?: ReactNode;
}

function Groups({ value, onChange, noun, max, min, links }: { value: SiteMenu['groups']; onChange: (v: SiteMenu['groups']) => void; noun: string; max: number; min: number; links: LinkOption[] }) {
  return (
    <List items={value} noun={noun} max={max} min={min} make={() => ({ label: '', links: [{ href: '', label: '' }] })} onChange={onChange}>
      {(g, up) => (
        <>
          <Field label="Name" value={g.label} max={40} onChange={(label) => up({ ...g, label })} />
          <LinksEditor textMax={40} value={g.links} min={1} max={12} links={links} onChange={(l) => up({ ...g, links: l })} />
        </>
      )}
    </List>
  );
}

export function MenuEditor({ initial, links, brand, canEdit, children }: Base & { initial: SiteMenu; links: LinkOption[] }) {
  return (
    <DraftForm initial={initial} fields={{ brand, kind: 'menu' }} save={saveSite} canEdit={canEdit} body={(v, set) => (
      <>
        <section className="card" aria-labelledby="m-groups">
          <h2 id="m-groups">Header: dropdown menus</h2>
          <Groups value={v.groups} noun="Dropdown menu" min={0} max={5} links={links} onChange={(groups) => set({ ...v, groups })} />
        </section>
        <section className="card" aria-labelledby="m-links">
          <h2 id="m-links">Header: direct links</h2>
          <LinksEditor textMax={40} value={v.links} noun="Direct link" max={3} links={links} onChange={(l) => set({ ...v, links: l })} />
        </section>
        <section className="card" aria-labelledby="m-footer">
          <h2 id="m-footer">Footer columns</h2>
          <Groups value={v.footer} noun="Footer column" min={1} max={3} links={links} onChange={(footer) => set({ ...v, footer })} />
        </section>
      </>
    )}>{children}</DraftForm>
  );
}

export interface LabelRow {
  key: string;
  label: string;
  text: string;
  max: number;
}

/** Shows every label; only texts that differ from the original are stored. */
export function LabelsEditor({ initial, groups, brand, canEdit, children }: Base & { initial: Record<string, string>; groups: { id: string; name: string; rows: LabelRow[] }[] }) {
  return (
    <DraftForm initial={initial} fields={{ brand, kind: 'labels' }} save={saveSite} canEdit={canEdit} body={(v, set) => groups.map((g) => (
      <details className="card" key={g.id} open={g.id === 'menu' || undefined}>
        <summary><h2>{g.name}</h2> {g.rows.some((r) => v[r.key] !== undefined) && <span className="pill pill--ok">edited</span>}</summary>
        <div className="labels">
          {g.rows.map((r) => (
            <Field key={r.key} label={r.label} value={v[r.key] ?? r.text} max={r.max} hint={v[r.key] === undefined ? undefined : `original: ${r.text}`} onChange={(x) => {
              const next = { ...v };
              if (x === r.text) delete next[r.key];
              else next[r.key] = x;
              set(Object.fromEntries(Object.entries(next).sort(([a], [b]) => (a < b ? -1 : 1))));
            }} />
          ))}
        </div>
      </details>
    ))}>{children}</DraftForm>
  );
}

export function CompareEditor({ initial, brand, canEdit, children }: Base & { initial: CompareText }) {
  return (
    <DraftForm initial={initial} fields={{ brand, kind: 'compare' }} save={saveSite} canEdit={canEdit} body={(v, set) => (
      <>
        <section className="card" aria-labelledby="c-cols">
          <h2 id="c-cols">Columns</h2>
          <div className="row">
            {v.columns.map((c, i) => <Field key={c.id} label={`Column ${i + 1} heading`} value={c.label} max={40} onChange={(label) => set({ ...v, columns: v.columns.map((x, k) => (k === i ? { ...x, label } : x)) })} />)}
          </div>
        </section>
        <section className="card" aria-labelledby="c-rows">
          <h2 id="c-rows">Rows</h2>
          <List items={v.rows} noun="Row" max={15} make={() => ({ label: '', values: v.columns.map(() => '') })} onChange={(rows) => set({ ...v, rows })}>
            {(r, up) => (
              <>
                <Field label="Row name" value={r.label} max={40} onChange={(label) => up({ ...r, label })} />
                <div className="row">
                  {r.values.map((x, i) => <Field key={i} label={v.columns[i]?.label || `Column ${i + 1}`} value={x} max={200} rows={2} onChange={(n) => up({ ...r, values: r.values.map((y, k) => (k === i ? n : y)) })} />)}
                </div>
              </>
            )}
          </List>
        </section>
      </>
    )}>{children}</DraftForm>
  );
}
