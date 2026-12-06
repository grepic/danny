'use client';
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';

export interface LightboxItem {
  key: string;
  caption: string;
  thumb: ReactNode;
  full: ReactNode;
}

/** Accessible gallery: thumbnails are buttons; the viewer is a modal <dialog> with arrow-key navigation. */
export function Lightbox({ items, label }: { items: LightboxItem[]; label: string }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [index, setIndex] = useState(0);
  const opener = useRef<HTMLButtonElement | null>(null);
  const go = useCallback((d: number) => setIndex((i) => (i + d + items.length) % items.length), [items.length]);

  useEffect(() => {
    const dlg = dialog.current;
    if (!dlg) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'ArrowRight') go(1);
      if (e.key === 'ArrowLeft') go(-1);
    };
    const onClose = () => opener.current?.focus();
    dlg.addEventListener('keydown', onKey);
    dlg.addEventListener('close', onClose);
    return () => {
      dlg.removeEventListener('keydown', onKey);
      dlg.removeEventListener('close', onClose);
    };
  }, [go]);

  const current = items[index];
  return (
    <>
      <ul className="gallery" aria-label={label}>
        {items.map((it, i) => (
          <li key={it.key}>
            <button
              type="button"
              className="gallery__thumb"
              onClick={(e) => {
                opener.current = e.currentTarget;
                setIndex(i);
                dialog.current?.showModal();
              }}
              aria-label={`Open image ${i + 1} of ${items.length}: ${it.caption}`}
            >
              {it.thumb}
            </button>
          </li>
        ))}
      </ul>
      <dialog ref={dialog} className="lightbox" aria-label="Image viewer">
        {current && (
          <figure>
            {current.full}
            <figcaption>
              <span>{current.caption}</span>
              <span aria-live="polite">{index + 1} / {items.length}</span>
            </figcaption>
          </figure>
        )}
        <div className="lightbox__controls">
          <button type="button" className="btn btn--ghost btn--sm" onClick={() => go(-1)} aria-label="Previous image">←</button>
          <button type="button" className="btn btn--ghost btn--sm" onClick={() => go(1)} aria-label="Next image">→</button>
          <button type="button" className="btn btn--sm" onClick={() => dialog.current?.close()} autoFocus>Close</button>
        </div>
      </dialog>
    </>
  );
}
