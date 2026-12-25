'use client';
import { useState, type ReactNode } from 'react';
import type { PageText, SectionText } from '@destin/core';
import type { PageValue } from '../../lib/pages';
import { savePage } from '../actions';
import { DraftForm, Field, LinksEditor, LinkSelect, List, move, MoveButtons, type LinkOption } from '../editor';

type Type = SectionText['type'];
type Item = Record<string, string>;
const SECTION_NAMES: Record<Type, string> = {
  cards: 'Cards', steps: 'Steps', faq: 'Questions & answers', local: 'Text block', prose: 'Text with paragraphs', resources: 'Text with links',
  checklist: 'Checklist', 'cost-split': 'Cost calculator', map: 'Map', 'planner-cta': 'Trip planner banner',
};
const emptyItem = () => ({ kicker: '', title: '', body: '', href: '' });

function emptySection(type: Type): SectionText {
  const base = { eyebrow: '', heading: '' };
  switch (type) {
    case 'cards': return { type, ...base, intro: '', items: [emptyItem()], links: [] };
    case 'steps': return { type, ...base, items: [{ ...emptyItem(), kicker: '01' }] };
    case 'faq': return { type, ...base, intro: '', items: [{ q: '', a: '' }] };
    case 'local': return { type, ...base, body: '', links: [] };
    case 'prose': return { type, heading: '', body: [''] };
    case 'resources': return { type, ...base, body: [''], links: [] };
    case 'checklist': return { type, ...base, intro: '', items: [''] };
    case 'cost-split':
    case 'map': return { type, heading: '', intro: '' };
    case 'planner-cta': return { type, ...base, body: '' };
  }
}

const isNumbered = (items: Item[]) => items.every((i) => /^\d\d$/.test(i.kicker ?? ''));
const renumber = (items: Item[]) => items.map((it, i) => ({ ...it, kicker: String(i + 1).padStart(2, '0') }));

function SectionEditor({ s, onChange, links }: { s: SectionText; onChange: (s: SectionText) => void; links: LinkOption[] }) {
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
        <List items={s.items} noun={s.type === 'cards' ? 'Card' : 'Step'} max={12} make={emptyItem} onChange={(items) => set({ items: numbered ? renumber(items) : items })}>
          {(it, up) => (
            <>
              {!numbered && <Field label="Small label (optional)" value={it.kicker} max={40} onChange={(kicker) => up({ ...it, kicker })} />}
              <Field label="Title" value={it.title} max={140} onChange={(title) => up({ ...it, title })} />
              <Field label="Text" value={it.body} max={3000} rows={3} onChange={(body) => up({ ...it, body })} />
              <LinkSelect label="Link (optional)" value={it.href} links={links} none="No link" onChange={(href) => up({ ...it, href })} />
            </>
          )}
        </List>
      )}
      {'links' in s && (
        <>
          <h3>Links below the section (optional)</h3>
          <LinksEditor value={s.links} links={links} max={8} onChange={(l) => set({ links: l })} />
        </>
      )}
    </>
  );
}

function AddSection({ types, onAdd }: { types: Type[]; onAdd: (t: Type) => void }) {
  const [t, setT] = useState<Type>(types.includes('local') ? 'local' : types[0]!);
  const value = types.includes(t) ? t : types[0]!;
  return (
    <div className="card row">
      <label>New section
        <select value={value} onChange={(e) => setT(e.target.value as Type)}>{types.map((x) => <option key={x} value={x}>{SECTION_NAMES[x]}</option>)}</select>
      </label>
      <button type="button" className="btn btn--ghost" onClick={() => onAdd(value)}>+ Add section</button>
    </div>
  );
}

export function PageEditor({ brand, slug, initial, isNew, blockLabels, partLabels, heroButton, addable, single, links, canEdit, children }: {
  brand: string; slug: string; initial: PageValue; isNew: boolean; blockLabels: Record<string, string>; partLabels: Record<string, string>; heroButton: boolean;
  addable: Type[]; single: string[]; links: LinkOption[]; canEdit: boolean; children?: ReactNode;
}) {
  return (
    <DraftForm initial={initial} isNew={isNew} fields={{ brand, page: slug }} save={savePage} canEdit={canEdit} body={(v, setV) => {
      const text = (patch: Partial<PageText>) => setV({ ...v, text: { ...v.text, ...patch } });
      const { sections, parts, cta, blocks } = v.text;
      const types = addable.filter((t) => !single.includes(t) || !sections.some((s) => s.type === t));
      const remove = (i: number) => {
        if (!sections[i]!.heading || window.confirm(`Remove the section “${sections[i]!.heading}”?`)) text({ sections: sections.filter((_, k) => k !== i) });
      };
      return (
        <>
          <section className="card" aria-labelledby="ed-seo">
            <h2 id="ed-seo">Google result (SEO)</h2>
            {v.name !== undefined && <Field label="Page name" value={v.name} max={40} hint="short name in the breadcrumb and site search" onChange={(name) => setV({ ...v, name })} />}
            <Field label="SEO title" value={v.title} max={70} hint="shown as the blue link in Google" onChange={(title) => setV({ ...v, title })} />
            <Field label="Meta description" value={v.description} max={170} rows={2} hint="at least 50" onChange={(description) => setV({ ...v, description })} />
            {v.noindex !== undefined && <label className="tick"><input type="checkbox" checked={v.noindex} onChange={(e) => setV({ ...v, noindex: e.target.checked })} /> Hide this page from Google</label>}
          </section>
          <section className="card" aria-labelledby="ed-top">
            <h2 id="ed-top">Top of the page</h2>
            <Field label="Small heading above (optional)" value={v.text.eyebrow} max={80} onChange={(eyebrow) => text({ eyebrow })} />
            <Field label="Main heading (H1)" value={v.text.h1} max={100} onChange={(h1) => text({ h1 })} />
            <Field label="Introduction" value={v.text.lead} max={500} rows={3} onChange={(lead) => text({ lead })} />
            {heroButton && (
              <div className="row">
                <Field label="Button text (optional)" value={cta.label} max={60} onChange={(label) => text({ cta: { ...cta, label } })} />
                <LinkSelect label="Button opens page" value={cta.href} links={links} none="No button" onChange={(href) => text({ cta: { ...cta, href } })} />
              </div>
            )}
          </section>
          {parts.length > 0 && (
            <section className="card" aria-labelledby="ed-parts">
              <h2 id="ed-parts">Order of the page</h2>
              <p className="muted">The top photo with the slogan always stays first.</p>
              {parts.map((p, i) => (
                <div className="item part" key={p.key} role="group" aria-label={partLabels[p.key] ?? p.key}>
                  <label className="tick"><input type="checkbox" checked={p.show} onChange={(e) => text({ parts: parts.map((x, k) => (k === i ? { ...x, show: e.target.checked } : x)) })} /> {partLabels[p.key] ?? p.key}</label>
                  <MoveButtons noun="Part" i={i} count={parts.length} onMove={(j) => text({ parts: move(parts, i, j) })} />
                </div>
              ))}
            </section>
          )}
          {Object.keys(blockLabels).length > 0 && (
            <section className="card" aria-labelledby="ed-blocks">
              <h2 id="ed-blocks">Texts of the fixed parts</h2>
              {Object.entries(blockLabels).map(([k, label]) => {
                const x = blocks[k] ?? '';
                return <Field key={k} label={label} value={x} max={3000} rows={x.length > 60 || x.includes('\n') ? 3 : undefined} onChange={(n) => text({ blocks: { ...blocks, [k]: n } })} />;
              })}
            </section>
          )}
          {sections.map((s, i) => (
            <section className="card" key={i} aria-labelledby={`ed-s${i}`}>
              <div className="card__head">
                <h2 id={`ed-s${i}`}>Section {i + 1}: {SECTION_NAMES[s.type]}</h2>
                <MoveButtons noun="Section" i={i} count={sections.length} min={0} onMove={(j) => text({ sections: move(sections, i, j) })} onRemove={() => remove(i)} />
              </div>
              <SectionEditor s={s} links={links} onChange={(n) => text({ sections: sections.map((x, k) => (k === i ? n : x)) })} />
            </section>
          ))}
          {sections.length < 20 && <AddSection types={types} onAdd={(t) => text({ sections: [...sections, emptySection(t)] })} />}
        </>
      );
    }}>
      {children}
    </DraftForm>
  );
}
