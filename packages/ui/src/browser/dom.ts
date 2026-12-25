export const $ = <E extends HTMLElement = HTMLElement>(sel: string, root: ParentNode = document) => root.querySelector<E>(sel);
export const $$ = <E extends HTMLElement = HTMLElement>(sel: string, root: ParentNode = document) => [...root.querySelectorAll<E>(sel)];
export const on = <K extends keyof HTMLElementEventMap>(el: EventTarget | null | undefined, type: K, fn: (e: HTMLElementEventMap[K]) => void) => el?.addEventListener(type, fn as EventListener);
export const copy = (tpl: HTMLTemplateElement) => tpl.content.cloneNode(true) as DocumentFragment;
export const template = (root: ParentNode, name: string) => copy($<HTMLTemplateElement>(`template[data-tpl="${name}"]`, root)!);

export function load<V>(key: string, valid: (v: unknown) => v is V): V | null {
  try {
    const v: unknown = JSON.parse(localStorage.getItem(key) ?? 'null');
    return valid(v) ? v : null;
  } catch {
    return null;
  }
}
export function store(key: string, value: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* storage unavailable */
  }
}
