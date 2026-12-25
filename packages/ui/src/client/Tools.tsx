'use client';
import { useEffect, useId, useState } from 'react';
import { fill, splitCost } from '@destin/core';
import { track } from './analytics.ts';

const money = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' });

export function CostSplit({ heading, intro, t }: { heading: string; intro: string; t: Record<string, string> }) {
  const [base, setBase] = useState('');
  const [extra, setExtra] = useState('');
  const [people, setPeople] = useState('');
  const id = useId();
  const b = base === '' ? 0 : Number(base);
  const e = extra === '' ? 0 : Number(extra);
  const p = Number(people);
  const result = base === '' || people === '' ? null : splitCost(b, e, p);
  const invalid = (base !== '' || people !== '') && result === null && base !== '' && people !== '';
  return (
    <section className="section tool" aria-labelledby={`${id}-h`}>
      <div className="tool__head">
        <p className="eyebrow">{t.splitEyebrow}</p>
        <h2 id={`${id}-h`}>{heading}</h2>
        <p>{intro}</p>
      </div>
      <form className="tool__form" onSubmit={(ev) => ev.preventDefault()} noValidate>
        <label htmlFor={`${id}-b`}>{t.splitTotal}<input id={`${id}-b`} inputMode="decimal" type="number" min="0" step="0.01" value={base} onChange={(ev) => setBase(ev.target.value)} /></label>
        <label htmlFor={`${id}-e`}>{t.splitExtra}<input id={`${id}-e`} inputMode="decimal" type="number" min="0" step="0.01" value={extra} onChange={(ev) => setExtra(ev.target.value)} /></label>
        <label htmlFor={`${id}-p`}>{t.splitPeople}<input id={`${id}-p`} inputMode="numeric" type="number" min="1" step="1" value={people} onChange={(ev) => setPeople(ev.target.value)} /></label>
        <output className="tool__result" htmlFor={`${id}-b ${id}-e ${id}-p`} aria-live="polite">
          {result !== null ? (
            <>
              <span>{t.splitResult}</span>
              <b>{money.format(result)}</b>
              <span>{t.splitPer}</span>
            </>
          ) : invalid ? (
            <span>Enter non-negative amounts and at least 1 whole person.</span>
          ) : (
            <span>{t.splitEmpty}</span>
          )}
        </output>
      </form>
      <noscript><p className="note">The calculator needs JavaScript. Divide the operator’s confirmed total by the number of people.</p></noscript>
      <p className="note">Arithmetic only — not a price, quote or availability check.</p>
    </section>
  );
}

const CHECK_KEY = 'destin.checklist.v1';

export function Checklist({ heading, intro, eyebrow, items, storageKey, t }: { heading: string; intro?: string; eyebrow?: string; items: string[]; storageKey: string; t: Record<string, string> }) {
  const [done, setDone] = useState<boolean[]>(() => items.map(() => false));
  const id = useId();
  useEffect(() => {
    try {
      const raw = localStorage.getItem(`${CHECK_KEY}.${storageKey}`);
      if (raw) {
        const arr = JSON.parse(raw);
        if (Array.isArray(arr) && arr.length === items.length) setDone(arr.map(Boolean));
      }
    } catch {
      /* storage unavailable */
    }
  }, [items.length, storageKey]);
  const update = (next: boolean[]) => {
    setDone(next);
    try {
      localStorage.setItem(`${CHECK_KEY}.${storageKey}`, JSON.stringify(next));
    } catch {
      /* ignore */
    }
  };
  const n = done.filter(Boolean).length;
  return (
    <section className="section checklist" aria-labelledby={`${id}-h`}>
      {eyebrow && <p className="eyebrow">{eyebrow}</p>}
      <h2 id={`${id}-h`}>{heading}</h2>
      {intro && <p>{intro}</p>}
      <div className="checklist__progress">
        <progress max={items.length} value={n} aria-labelledby={`${id}-p`} />
        <span id={`${id}-p`} role="status" aria-live="polite">{fill(t.checkCount!, { done: n, total: items.length })}</span>
      </div>
      <ul>
        {items.map((it, i) => (
          <li key={i}>
            <label>
              <input type="checkbox" checked={done[i] ?? false} onChange={() => update(done.map((d, j) => (j === i ? !d : d)))} />
              <span>{it}</span>
            </label>
          </li>
        ))}
      </ul>
      <button type="button" className="btn btn--ghost btn--sm" onClick={() => update(items.map(() => false))}>{t.checkReset}</button>
    </section>
  );
}

export function MapLoader({ query, address, label }: { query: string; address: string; label: string }) {
  const [loaded, setLoaded] = useState(false);
  return (
    <div className="map">
      {loaded ? (
        <iframe title={`Map: ${address}`} src={`https://www.google.com/maps?q=${encodeURIComponent(query)}&output=embed`} loading="lazy" referrerPolicy="strict-origin-when-cross-origin" />
      ) : (
        <div className="map__placeholder">
          <span className="map__pin" aria-hidden="true">⌖</span>
          <p>{address}</p>
          <button type="button" className="btn btn--ghost btn--sm" onClick={() => { setLoaded(true); track('map_load', { placement: 'map' }); }}>
            {label}
          </button>
          <p className="note">Loads Google Maps only after you ask. Google’s privacy terms then apply.</p>
        </div>
      )}
    </div>
  );
}

export function ShareButtons({ title, serviceId, t }: { title: string; serviceId?: string; t: Record<string, string> }) {
  const [msg, setMsg] = useState('');
  const [url, setUrl] = useState('');
  useEffect(() => setUrl(location.href.split('#')[0]!.split('?')[0]!), []);
  async function share() {
    try {
      if (navigator.share) {
        await navigator.share({ title, url });
        track('share', { method: 'native', service_id: serviceId ?? '' });
      } else {
        await navigator.clipboard.writeText(url);
        setMsg(t.copied!);
        track('share', { method: 'copy', service_id: serviceId ?? '' });
      }
    } catch {
      /* cancelled */
    }
  }
  const enc = encodeURIComponent(url);
  return (
    <div className="share">
      <button type="button" className="linkbtn" onClick={share}>{t.share}</button>
      <a className="linkbtn" href={`mailto:?subject=${encodeURIComponent(title)}&body=${enc}`}>{t.email}</a>
      <a className="linkbtn" href={`https://www.facebook.com/sharer/sharer.php?u=${enc}`} target="_blank" rel="noopener noreferrer">Facebook<span className="sr-only"> (opens in a new tab)</span></a>
      <span role="status" aria-live="polite" className="share__msg">{msg}</span>
    </div>
  );
}

const SAVE_KEY = 'destin.saved.v1';
function readSaved(): string[] {
  try {
    const v = JSON.parse(localStorage.getItem(SAVE_KEY) ?? '[]');
    return Array.isArray(v) ? v.filter((x) => typeof x === 'string') : [];
  } catch {
    return [];
  }
}

export function SaveButton({ id, title, t }: { id: string; title: string; t: Record<string, string> }) {
  const [saved, setSaved] = useState(false);
  useEffect(() => setSaved(readSaved().includes(id)), [id]);
  const toggle = () => {
    const cur = readSaved();
    const next = cur.includes(id) ? cur.filter((x) => x !== id) : [...cur, id];
    try {
      localStorage.setItem(SAVE_KEY, JSON.stringify(next));
    } catch {
      /* ignore */
    }
    setSaved(next.includes(id));
    if (!cur.includes(id)) track('save_experience', { service_id: id });
    document.dispatchEvent(new Event('destin:saved'));
  };
  return (
    <button type="button" className="linkbtn save" aria-pressed={saved} onClick={toggle}>
      <span aria-hidden="true">{saved ? '♥' : '♡'}</span> {saved ? t.saved : t.save}<span className="sr-only"> {title}</span>
    </button>
  );
}
