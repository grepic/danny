'use client';
import { startTransition, useActionState, useEffect, useId, useState, type FormEvent, type ReactNode } from 'react';

export interface LinkOption {
  href: string;
  label: string;
}

export function Field({ label, value, onChange, max, rows, hint, placeholder }: { label: string; value: string; onChange: (v: string) => void; max: number; rows?: number; hint?: string; placeholder?: string }) {
  const id = useId();
  const over = value.length > max;
  const common = { id, value, placeholder, 'aria-describedby': `${id}-n`, 'aria-invalid': over || undefined };
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      {rows ? <textarea {...common} rows={rows} onChange={(e) => onChange(e.target.value)} /> : <input {...common} onChange={(e) => onChange(e.target.value)} />}
      <small id={`${id}-n`} className={over ? 'msg--err' : 'muted'}>{value.length} / {max}{hint ? ` · ${hint}` : ''}</small>
    </div>
  );
}

export function LinkSelect({ label, value, onChange, links, none }: { label: string; value: string; onChange: (v: string) => void; links: LinkOption[]; none: string }) {
  return (
    <label className="field">{label}
      <select value={value} onChange={(e) => onChange(e.target.value)}>
        <option value="">{none}</option>
        {value && !links.some((l) => l.href === value) && <option value={value}>{value} – page no longer exists</option>}
        {links.map((l) => <option key={l.href} value={l.href}>{l.label}</option>)}
      </select>
    </label>
  );
}

export function move<T>(items: T[], i: number, j: number): T[] {
  const next = [...items];
  [next[i], next[j]] = [next[j]!, next[i]!];
  return next;
}

export function MoveButtons({ noun, i, count, onMove, onRemove, min = 1 }: { noun: string; i: number; count: number; onMove: (to: number) => void; onRemove?: () => void; min?: number }) {
  const n = noun.toLowerCase();
  return (
    <div className="item__tools">
      <button type="button" className="btn btn--ghost" disabled={i === 0} onClick={() => onMove(i - 1)} aria-label={`Move ${n} ${i + 1} up`}>↑ Up</button>
      <button type="button" className="btn btn--ghost" disabled={i === count - 1} onClick={() => onMove(i + 1)} aria-label={`Move ${n} ${i + 1} down`}>↓ Down</button>
      {onRemove && <button type="button" className="btn btn--ghost" disabled={count <= min} onClick={onRemove} aria-label={`Remove ${n} ${i + 1}`}>Remove</button>}
    </div>
  );
}

/** Add / remove / reorder controls shared by every kind of list. */
export function List<T>({ items, onChange, make, noun, max, min = 1, children }: { items: T[]; onChange: (x: T[]) => void; make: () => T; noun: string; max: number; min?: number; children: (x: T, set: (v: T) => void, i: number) => ReactNode }) {
  return (
    <div className="list">
      {items.map((it, i) => (
        <fieldset className="item" key={i}>
          <legend>{noun} {i + 1}</legend>
          {children(it, (v) => onChange(items.map((x, k) => (k === i ? v : x))), i)}
          <MoveButtons noun={noun} i={i} count={items.length} min={min} onMove={(j) => onChange(move(items, i, j))} onRemove={() => onChange(items.filter((_, k) => k !== i))} />
        </fieldset>
      ))}
      <button type="button" className="btn btn--ghost" disabled={items.length >= max} onClick={() => onChange([...items, make()])}>+ Add {noun.toLowerCase()}</button>
    </div>
  );
}

export function LinksEditor({ value, onChange, links, max, textMax = 80, noun = 'Link', min = 0 }: { value: LinkOption[]; onChange: (v: LinkOption[]) => void; links: LinkOption[]; max: number; textMax?: number; noun?: string; min?: number }) {
  return (
    <List items={value} noun={noun} min={min} max={max} make={() => ({ href: '', label: '' })} onChange={onChange}>
      {(l, up) => (
        <div className="row">
          <Field label="Link text" value={l.label} max={textMax} onChange={(label) => up({ ...l, label })} />
          <LinkSelect label="Opens page" value={l.href} links={links} none="Choose a page" onChange={(href) => up({ ...l, href })} />
        </div>
      )}
    </List>
  );
}

/** Editor frame: unsaved-changes guard, sticky save bar; preview/publish controls (`children`) show only when saved. */
export function DraftForm<T>({ initial, fields, save, canEdit, isNew, body, children }: { initial: T; fields: Record<string, string>; save: (fd: FormData) => Promise<{ error?: string; ok?: string }>; canEdit: boolean; isNew?: boolean; body: (v: T, set: (v: T) => void) => ReactNode; children?: ReactNode }) {
  const [v, setV] = useState(initial);
  const [saved, setSaved] = useState(() => (isNew ? '' : JSON.stringify(initial)));
  const [state, action, pending] = useActionState(async (_: unknown, value: string) => {
    const fd = new FormData();
    for (const [k, x] of Object.entries(fields)) fd.set(k, x);
    fd.set('value', value);
    const r = await save(fd);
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
  const submit = (e: FormEvent) => {
    e.preventDefault();
    startTransition(() => action(JSON.stringify(v)));
  };
  return (
    <>
      <form onSubmit={submit} aria-busy={pending}>
        <fieldset className="plain" disabled={!canEdit}>{body(v, setV)}</fieldset>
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
      {dirty ? canEdit && <p className="muted">Save the draft first — then you can preview and publish it.</p> : children}
    </>
  );
}
