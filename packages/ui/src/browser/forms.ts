import { track } from './analytics.ts';
import { $, $$, on, template } from './dom.ts';

/* ---------- Planner: the server calculates, this copies the changed parts ---------- */

export function planner(root: HTMLElement) {
  const form = $<HTMLFormElement>('form', root)!;
  let submitted = Boolean($('#summary[data-ok], [aria-invalid="true"]', root));
  let latest = 0;
  let timer = 0;

  const query = () => {
    const q = new URLSearchParams();
    for (const [k, v] of new FormData(form)) if (typeof v === 'string' && v && (k !== 'go' || submitted)) q.set(k, v);
    return q;
  };

  async function refresh(): Promise<boolean> {
    const run = ++latest;
    const res = await fetch(`/plan/?${query()}`);
    const next = $('[data-planner]', new DOMParser().parseFromString(res.ok ? await res.text() : '', 'text/html'));
    if (!next) throw new Error('no answer');
    if (run !== latest) return false; // a newer answer is on its way
    for (const el of $$('[data-swap]', root)) {
      const from = $(`[data-swap="${el.dataset.swap}"]`, next);
      if (!from) continue;
      el.className = from.className;
      el.hidden = from.hidden;
      if (from.dataset.ok) el.dataset.ok = from.dataset.ok;
      else delete el.dataset.ok;
      el.replaceChildren(...from.childNodes);
    }
    for (const el of $$<HTMLInputElement>('[aria-invalid]', form)) el.setAttribute('aria-invalid', $(`#${el.id}`, next)?.getAttribute('aria-invalid') ?? 'false');
    return true;
  }

  on(form, 'input', (e) => {
    const el = e.target as HTMLInputElement;
    if (el.name === 'service') track('service_select', { service_id: el.value, placement: 'planner' });
    clearTimeout(timer);
    timer = window.setTimeout(() => refresh().catch(() => {}), 150);
  });

  on(form, 'submit', async (e) => {
    e.preventDefault();
    clearTimeout(timer);
    submitted = true;
    try {
      if (!(await refresh())) return;
    } catch {
      form.submit(); // an ordinary page load gives the same answer
      return;
    }
    history.replaceState(null, '', `?${query()}#summary`);
    const summary = $('#summary', root)!;
    if (summary.dataset.ok) {
      track('planner_complete', { service_id: query().get('service') ?? '', capacity_status: summary.dataset.ok });
      summary.focus();
    } else $('[aria-invalid="true"]', form)?.focus();
  });
}

/* ---------- Contact form ---------- */

export function contact(root: HTMLElement) {
  const form = $<HTMLFormElement>('form', root)!;
  const button = $<HTMLButtonElement>('button[type="submit"]', form)!;
  const label = button.textContent;
  const started = () => { $<HTMLInputElement>('[name="startedAt"]', form)!.value = String(Date.now()); };
  form.noValidate = true; // the server's messages are shown next to the fields
  started();

  const clear = () => {
    $$('.form-status', root).forEach((x) => x.remove());
    $$('.field__error', form).forEach((x) => x.remove());
    $$('[aria-invalid]', form).forEach((x) => { x.removeAttribute('aria-invalid'); x.removeAttribute('aria-describedby'); });
  };

  const fail = (message: string, fields: Record<string, string> = {}) => {
    form.prepend(template(root, 'error'));
    const box = $('.form-status', form)!;
    $('p', box)!.textContent = message;
    for (const [name, text] of Object.entries(fields)) {
      const input = $$<HTMLInputElement>('[name]', form).find((x) => x.name === name);
      if (!input) continue;
      const span = document.createElement('span');
      span.className = 'field__error';
      span.id = `${input.id}-err`;
      span.textContent = text;
      if (input.type === 'checkbox') input.closest('label')!.after(span);
      else input.after(span);
      input.setAttribute('aria-invalid', 'true');
      input.setAttribute('aria-describedby', span.id);
    }
    box.focus();
  };

  on(form, 'submit', async (e) => {
    e.preventDefault();
    clear();
    button.disabled = true;
    button.textContent = button.dataset.busy!;
    const body = new FormData(form);
    try {
      const res = await fetch(form.action, { method: 'POST', body, headers: { Accept: 'application/json' } });
      const data = (await res.json().catch(() => ({}))) as { ok?: boolean; errors?: Record<string, string>; message?: string };
      if (res.status === 201 && data.ok) {
        track('inquiry_submit', { topic: String(body.get('topic') ?? '') });
        form.reset();
        form.hidden = true;
        root.append(template(root, 'sent'));
        const box = $('.form-status', root)!;
        on($('[data-again]', box), 'click', (ev) => {
          ev.preventDefault();
          clear();
          started();
          form.hidden = false;
          $('#contact-name', form)?.focus();
        });
        box.focus();
      } else fail(data.message ?? 'Your message could not be sent.', data.errors);
    } catch {
      fail('Network error — your message was not sent. Please call or email instead.');
    }
    button.disabled = false;
    button.textContent = label;
  });
}
