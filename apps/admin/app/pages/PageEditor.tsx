'use client';
import { startTransition, useActionState, useEffect, useId, useState, type FormEvent, type ReactNode } from 'react';
import type { PageText, SectionText } from '@destin/core';
import { savePage } from '../actions';

export interface PageValue {
  title: string;
  description: string;
  text: PageText;
}

type Item = Record<string, string>;
const SECTION_NAMES: Record<SectionText['type'], string> = {
  cards: 'Cards', steps: 'Steps', faq: 'Questions & answers', local: 'Text block', prose: 'Text with paragraphs', resources: 'Text with links',
  checklist: 'Checklist', 'cost-split': 'Cost calculator', map: 'Map', 'planner-cta': 'Trip planner banner',
};

function Field({ label, value, onChange, max, rows, hint }: { label: string; value: string; onChange: (v: string) => void; max: number; rows?: number; hint?: string }) {
  const id = useId();
  const over = value.length > max;
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      {rows ? (
        <textarea id={id} value={value} rows={rows} aria-describedby={`${id}-n`} aria-invalid={over || undefined} onChange={(e) => onChange(e.target.value)} />
      ) : (
        <input id={id} value={value} aria-describedby={`${id}-n`} aria-invalid={over || undefined} onChange={(e) => onChange(e.target.value)} />
      )}
      <small id={`${id}-n`} className={over ? 'msg--err' : 'muted'}>{value.length} / {max}{hint ? ` · ${hint}` : ''}</small>
    </div>
  );
}

/** Add / remove / reorder controls shared by every kind of list. */
function List<T>({ items, onChange, make, noun, max, children }: { items: T[]; onChange: (x: T[]) => void; make: () => T; noun: string; max: number; children: (x: T, set: (v: T) => void, i: number) => ReactNode }) {
  const swap = (i: number, j: number) => {
    const next = [...items];
    [next[i], next[j]] = [next[j]!, next[i]!];
    onChange(next);
  };
  return (
    <div>
      {items.map((it, i) => (
        <fieldset className="item" key={i}>
          <legend>{noun} {i + 1}</legend>
          {children(it, (v) => onChange(items.map((x, k) => (k === i ? v : x))), i)}
          <div className="item__tools">
            <button type="button" className="btn btn--ghost" disabled={i === 0} onClick={() => swap(i, i - 1)} aria-label={`Move ${noun.toLowerCase()} ${i + 1} up`}>↑ Up</button>
            <button type="button" className="btn btn--ghost" disabled={i === items.length - 1} onClick={() => swap(i, i + 1)} aria-label={`Move ${noun.toLowerCase()} ${i + 1} down`}>↓ Down</button>
            <button type="button" className="btn btn--ghost" disabled={items.length === 1} onClick={() => onChange(items.filter((_, k) => k !== i))} aria-label={`Remove ${noun.toLowerCase()} ${i + 1}`}>Remove</button>
          </div>
        </fieldset>
      ))}
      <button type="button" className="btn btn--ghost" disabled={items.length >= max} onClick={() => onChange([...items, make()])}>+ Add {noun.toLowerCase()}</button>
    </div>
  );
}

const isNumbered = (items: Item[]) => items.every((i) => /^\d\d$/.test(i.kicker ?? ''));
const renumber = (items: Item[]) => items.map((it, i) => ({ ...it, kicker: String(i + 1).padStart(2, '0') }));

function SectionEditor({ s, onChange, links }: { s: SectionText; onChange: (s: SectionText) => void; links: { href: string; label: string }[] }) {
  const set = (patch: object) => onChange({ ...s, ...patch } as SectionText);
  const numbered = (s.type === 'cards' || s.type === 'steps') && isNumbered(s.items);
  return (
    <>
      {'eyebrow' in s && <Field label="Small heading above (optional)" value={s.eyebrow} max={80} onChange={(eyebrow) => set({ eyebrow })} />}
      <Field label="Heading" value={s.heading} max={140} onChange={(heading) => set({ heading })} />
      {'intro' in s && <Field label="Introduction" value={s.intro} max={500} rows={2} onChange={(intro) => set({ intro })} />}
      {(s.type === 'local' || s.type === 'planner-cta') && <Field label="Text" value={s.body} max={s.type === 'local' ? 3000 : 500} rows={4} onChange={(body) => set({ body })} />}
      {(s.type === 'prose' || s.type === 'resources') && (
        <List items={s.body} noun="Paragraph" max={40} make={() => ''} onChange={(body) => set({ body })}>
          {(p, up) => <Field label="Text" value={p} max={3000} rows={4} onChange={up} />}
        </List>
      )}
      {s.type === 'checklist' && (
        <List items={s.items} noun="Checklist line" max={40} make={() => ''} onChange={(items) => set({ items })}>
          {(p, up) => <Field label="Text" value={p} max={300} onChange={up} />}
        </List>
      )}
      {s.type === 'faq' && (
        <List items={s.items} noun="Question" max={40} make={() => ({ q: '', a: '' })} onChange={(items) => set({ items })}>
          {(it, up) => (
            <>
              <Field label="Question" value={it.q} max={200} onChange={(q) => up({ ...it, q })} />
              <Field label="Answer" value={it.a} max={3000} rows={3} onChange={(a) => up({ ...it, a })} />
            </>
          )}
        </List>
      )}
      {(s.type === 'cards' || s.type === 'steps') && (
        <List items={s.items} noun={s.type === 'cards' ? 'Card' : 'Step'} max={12} make={() => ({ kicker: '', title: '', body: '', href: '' })} onChange={(items) => set({ items: numbered ? renumber(items) : items })}>
          {(it, up) => (
            <>
              {!numbered && <Field label="Small label (optional)" value={it.kicker} max={40} onChange={(kicker) => up({ ...it, kicker })} />}
              <Field label="Title" value={it.title} max={140} onChange={(title) => up({ ...it, title })} />
              <Field label="Text" value={it.body} max={3000} rows={3} onChange={(body) => up({ ...it, body })} />
              <label>Link (optional)
                <select value={it.href} onChange={(e) => up({ ...it, href: e.target.value })}>
                  <option value="">No link</option>
                  {links.map((l) => <option key={l.href} value={l.href}>{l.label}</option>)}
                </select>
              </label>
            </>
          )}
        </List>
      )}
    </>
  );
}

export function PageEditor({ brand, slug, initial, blockLabels, links, canEdit, children }: { brand: string; slug: string; initial: PageValue; blockLabels: Record<string, string>; links: { href: string; label: string }[]; canEdit: boolean; children?: ReactNode }) {
  const [v, setV] = useState(initial);
  const [saved, setSaved] = useState(() => JSON.stringify(initial));
  const [state, action, pending] = useActionState(async (_: unknown, value: string) => {
    const fd = new FormData();
    fd.set('brand', brand);
    fd.set('page', slug);
    fd.set('value', value);
    const r = await savePage(fd);
    if (r.ok) setSaved(value);
    return r;
  }, undefined);
  const dirty = JSON.stringify(v) !== saved;
  useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [dirty]);
  const text = (patch: Partial<PageText>) => setV({ ...v, text: { ...v.text, ...patch } });
  const submit = (e: FormEvent) => {
    e.preventDefault();
    startTransition(() => action(JSON.stringify(v)));
  };
  return (
    <>
      <form onSubmit={submit} aria-busy={pending}>
        <fieldset className="plain" disabled={!canEdit}>
          <section className="card" aria-labelledby="ed-seo">
            <h2 id="ed-seo">Google result (SEO)</h2>
            <Field label="SEO title" value={v.title} max={70} hint="shown as the blue link in Google" onChange={(title) => setV({ ...v, title })} />
            <Field label="Meta description" value={v.description} max={170} rows={2} hint="at least 50" onChange={(description) => setV({ ...v, description })} />
          </section>
          <section className="card" aria-labelledby="ed-top">
            <h2 id="ed-top">Top of the page</h2>
            <Field label="Small heading above (optional)" value={v.text.eyebrow} max={80} onChange={(eyebrow) => text({ eyebrow })} />
            <Field label="Main heading (H1)" value={v.text.h1} max={100} onChange={(h1) => text({ h1 })} />
            <Field label="Introduction" value={v.text.lead} max={500} rows={3} onChange={(lead) => text({ lead })} />
          </section>
          {Object.keys(blockLabels).length > 0 && (
            <section className="card" aria-labelledby="ed-blocks">
              <h2 id="ed-blocks">Fixed parts of this page</h2>
              {Object.entries(blockLabels).map(([k, label]) => (
                <Field key={k} label={label} value={v.text.blocks[k] ?? ''} max={3000} rows={(v.text.blocks[k] ?? '').length > 60 || (v.text.blocks[k] ?? '').includes('\n') ? 3 : 1} onChange={(x) => text({ blocks: { ...v.text.blocks, [k]: x } })} />
              ))}
            </section>
          )}
          {v.text.sections.map((s, i) => (
            <section className="card" key={i} aria-labelledby={`ed-s${i}`}>
              <h2 id={`ed-s${i}`}>Section {i + 1}: {SECTION_NAMES[s.type]}</h2>
              <SectionEditor s={s} links={links} onChange={(n) => text({ sections: v.text.sections.map((x, k) => (k === i ? n : x)) })} />
            </section>
          ))}
        </fieldset>
        {canEdit && (
          <div className="savebar">
            <button className="btn" disabled={pending || !dirty}>{pending ? 'Saving…' : 'Save draft'}</button>
            <p role="status" aria-live="polite" className={state?.error && !pending ? 'msg msg--err' : 'msg msg--ok'}>
              {pending ? '' : state?.error ?? (dirty ? '' : state?.ok ?? '')}
            </p>
            {dirty && <span className="pill pill--warn">Unsaved changes</span>}
          </div>
        )}
      </form>
      {dirty ? <p className="muted">Save the draft first — then you can preview and publish it.</p> : children}
    </>
  );
}
