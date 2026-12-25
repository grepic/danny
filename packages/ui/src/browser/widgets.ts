import { splitCost } from '@destin/core/split';
import { track } from './analytics.ts';
import { $, $$, copy, load, on, store, template } from './dom.ts';

/** Adds single-open menus, closing by Escape or an outside click, and the mobile drawer. */
export function nav(root: HTMLElement) {
  const toggle = $<HTMLButtonElement>('.nav__toggle', root)!;
  const closeAll = (except?: Element) => $$('details[open]', root).forEach((d) => d !== except && d.removeAttribute('open'));
  const setOpen = (open: boolean) => {
    root.toggleAttribute('data-open', open);
    toggle.setAttribute('aria-expanded', String(open));
    toggle.lastElementChild!.textContent = (open ? toggle.dataset.closeLabel : toggle.dataset.openLabel)!;
    document.documentElement.classList.toggle('nav-open', open);
  };
  on(toggle, 'click', () => setOpen(!root.hasAttribute('data-open')));
  root.addEventListener('toggle', (e) => { if ((e.target as HTMLDetailsElement).open) closeAll(e.target as Element); }, true);
  on(document, 'click', (e) => { if (!root.contains(e.target as Node)) closeAll(); });
  on(document, 'keydown', (e) => {
    if (e.key !== 'Escape') return;
    const open = $('details[open]', root);
    if (open) {
      open.removeAttribute('open');
      $('summary', open)?.focus();
    } else if (root.hasAttribute('data-open')) {
      setOpen(false);
      toggle.focus();
    }
  });
  // A page restored by the Back button must not come back with an open menu.
  window.addEventListener('pageshow', (e) => { if (e.persisted) { closeAll(); setOpen(false); } });
}

export function compare(root: HTMLElement) {
  const boxes = $$<HTMLInputElement>('input[type="checkbox"]', root);
  const update = () => {
    const shown = boxes.filter((b) => b.checked).map((b) => b.value);
    $$('[data-compare-col]', root).forEach((el) => { el.hidden = !shown.includes(el.dataset.compareCol!); });
    $('.compare__grid', root)!.style.setProperty('--cols', String(Math.max(1, shown.length)));
    $('[role="status"]', root)!.textContent = `${shown.length} of ${boxes.length} shown`;
    $('.empty', root)!.hidden = shown.length > 0;
  };
  boxes.forEach((b) => on(b, 'change', update));
}

export function filter(root: HTMLElement) {
  const form = $<HTMLFormElement>('form', root)!;
  const list = $('ul', root)!;
  const items = [...list.children] as HTMLElement[];
  const update = () => {
    const needle = $<HTMLInputElement>('[data-q]', form)!.value.trim().toLowerCase();
    const kind = $<HTMLSelectElement>('[data-kind-filter]', form)!.value;
    const sort = $<HTMLSelectElement>('[data-sort]', form)!.value;
    for (const li of items) li.hidden = !((kind === 'all' || li.dataset.kind === kind) && (li.dataset.text ?? '').toLowerCase().includes(needle));
    const name = (li: HTMLElement) => li.dataset.name ?? '';
    list.append(...[...items].sort((a, b) => (sort === 'featured' ? Number(a.dataset.order) - Number(b.dataset.order) : sort === 'az' ? name(a).localeCompare(name(b)) : name(b).localeCompare(name(a)))));
    const n = items.filter((li) => !li.hidden).length;
    $('.filters__status', root)!.textContent = n ? `${n} ${n === 1 ? 'option' : 'options'} shown` : '';
    $('.empty', root)!.hidden = n > 0;
  };
  on(form, 'input', update);
  on(form, 'submit', (e) => e.preventDefault());
  $$('[data-reset]', root).forEach((b) => on(b, 'click', () => { form.reset(); update(); }));
}

export function lightbox(root: HTMLElement) {
  const dialog = $<HTMLDialogElement>('dialog', root)!;
  const thumbs = $$<HTMLButtonElement>('.gallery__thumb', root);
  const pictures = $$<HTMLTemplateElement>('.gallery template', root);
  let index = 0;
  let opener: HTMLElement | undefined;
  const show = (i: number) => {
    index = (i + pictures.length) % pictures.length;
    $('[data-stage]', dialog)!.replaceChildren(copy(pictures[index]!));
  };
  thumbs.forEach((b, i) => on(b, 'click', () => { opener = b; show(i); dialog.showModal(); }));
  $$('[data-step]', dialog).forEach((b) => on(b, 'click', () => show(index + Number(b.dataset.step))));
  on($('[data-close]', dialog), 'click', () => dialog.close());
  on(dialog, 'keydown', (e) => {
    if (e.key === 'ArrowRight') show(index + 1);
    if (e.key === 'ArrowLeft') show(index - 1);
  });
  on(dialog, 'close', () => opener?.focus());
}

export function split(root: HTMLElement) {
  const form = $<HTMLFormElement>('form', root)!;
  const [base, extra, people] = $$<HTMLInputElement>('input', form);
  const money = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' });
  on(form, 'submit', (e) => e.preventDefault());
  on(form, 'input', () => {
    const ready = base!.value !== '' && people!.value !== '';
    const each = ready ? splitCost(Number(base!.value), Number(extra!.value), Number(people!.value)) : null;
    const view = template(form, each !== null ? 'result' : ready ? 'invalid' : 'empty');
    if (each !== null) view.querySelector('b')!.textContent = money.format(each);
    $('output', form)!.replaceChildren(view);
  });
}

export function checklist(root: HTMLElement) {
  const key = `destin.checklist.v1.${root.dataset.checklist}`;
  const boxes = $$<HTMLInputElement>('input', root);
  const count = $('[role="status"]', root)!;
  const update = () => {
    const n = boxes.filter((b) => b.checked).length;
    $<HTMLProgressElement & HTMLElement>('progress', root)!.value = n;
    count.textContent = count.dataset.text!.replace('{done}', String(n));
  };
  const save = () => { update(); store(key, boxes.map((b) => b.checked)); };
  load(key, (v): v is unknown[] => Array.isArray(v) && v.length === boxes.length)?.forEach((v, i) => { boxes[i]!.checked = Boolean(v); });
  update();
  boxes.forEach((b) => on(b, 'change', save));
  on($('[data-reset]', root), 'click', () => { boxes.forEach((b) => { b.checked = false; }); save(); });
}

export function map(root: HTMLElement) {
  on($('button', root), 'click', () => {
    root.replaceChildren(copy($<HTMLTemplateElement>('template', root)!));
    track('map_load', { placement: 'map' });
  });
}

export function share(button: HTMLElement) {
  on(button, 'click', async () => {
    const url = location.origin + location.pathname;
    const service_id = button.dataset.service ?? '';
    try {
      if (navigator.share) {
        await navigator.share({ title: button.dataset.share, url });
        track('share', { method: 'native', service_id });
      } else {
        await navigator.clipboard.writeText(url);
        $('.share__msg', button.parentElement!)!.textContent = button.dataset.copied!;
        track('share', { method: 'copy', service_id });
      }
    } catch {
      /* cancelled */
    }
  });
}

export function saved(buttons: HTMLElement[]) {
  const KEY = 'destin.saved.v1';
  const read = () => load(KEY, (v): v is string[] => Array.isArray(v) && v.every((x) => typeof x === 'string')) ?? [];
  const update = () => {
    const ids = read();
    for (const b of buttons) {
      const yes = ids.includes(b.dataset.save!);
      b.setAttribute('aria-pressed', String(yes));
      b.children[0]!.textContent = yes ? '♥' : '♡';
      b.children[1]!.textContent = (yes ? b.dataset.on : b.dataset.off)!;
    }
  };
  update();
  buttons.forEach((b) => on(b, 'click', () => {
    const id = b.dataset.save!;
    const ids = read();
    store(KEY, ids.includes(id) ? ids.filter((x) => x !== id) : [...ids, id]);
    if (!ids.includes(id)) track('save_experience', { service_id: id });
    update();
  }));
}
