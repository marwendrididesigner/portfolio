// Portfolio Studio — small DOM toolkit: elements, icons, dialogs, toasts, drag-and-drop lists, fields.

// Views build markup with `cond ? node : null`: append / prepend / replaceChildren skip null, undefined
// and false in the studio (types below match).
type Maybe = Node | string | null | undefined | false;
declare global {
  interface ParentNode { append(...nodes: Maybe[]): void; prepend(...nodes: Maybe[]): void; replaceChildren(...nodes: Maybe[]): void }
}
for (const proto of [Element.prototype, DocumentFragment.prototype, Document.prototype] as unknown as Record<string, (...a: unknown[]) => void>[])
  for (const m of ['append', 'prepend', 'replaceChildren']) {
    const orig = proto[m]!;
    proto[m] = function (this: unknown, ...a: unknown[]) { return orig.apply(this, a.filter((x) => x !== null && x !== undefined && x !== false)); };
  }
type Attrs = Record<string, string | number | boolean | null | undefined | EventListener>;
type Kid = Node | string | number | null | undefined | false | Kid[];
export function h<K extends keyof HTMLElementTagNameMap>(tag: K, attrs: Attrs | null = null, ...kids: Kid[]): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs ?? {})) {
    if (v === null || v === undefined || v === false) continue;
    if (k.startsWith('on') && typeof v === 'function') e.addEventListener(k.slice(2), v as EventListener);
    else if (k === 'class') e.className = String(v);
    else if (k === 'html') e.innerHTML = String(v);
    else if (k in e && typeof v !== 'string' && k !== 'style') (e as unknown as Record<string, unknown>)[k] = v;
    else e.setAttribute(k, v === true ? '' : String(v));
  }
  append(e, kids);
  return e;
}
const append = (e: Node, kids: Kid[]) => { for (const k of kids.flat(9 as 1)) if (k !== null && k !== undefined && k !== false) e.appendChild(k instanceof Node ? k : document.createTextNode(String(k))); };
export const $ = <T extends Element = HTMLElement>(s: string, root: ParentNode = document) => root.querySelector<T>(s)!;

// Icons: 24 px grid, 1.6 stroke (Lucide-style geometry, drawn here so nothing is loaded from a CDN)
const P: Record<string, string> = {
  overview: 'M3 3h7v9H3zM14 3h7v5h-7zM14 12h7v9h-7zM3 16h7v5H3z',
  analytics: 'M3 3v18h18M7 15l4-4 3 3 6-6',
  sections: 'M4 5h16M4 12h16M4 19h10',
  projects: 'M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z',
  categories: 'M3 12l9-9h8v8l-9 9zM15.5 8.5h.01',
  selected: 'M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1L3.2 9.5l6.1-.9z',
  media: 'M4 5h16v14H4zM4 15l4-4 5 5M14 14l2-2 4 4M15 9h.01',
  navigation: 'M4 6h16M4 12h16M4 18h16',
  translations: 'M4 5h8M8 3v2M6 5c0 4 3 7 6 8M10 5c0 3-3 7-6 8M13 21l4-9 4 9M14.5 18h5',
  appearance: 'M12 3a9 9 0 1 0 0 18c1 0 1.5-.8 1.5-1.5 0-1.2-1-1.5-1-2.5 0-.8.7-1.5 1.5-1.5H16a5 5 0 0 0 5-5c0-4-4-7.5-9-7.5zM7.5 11h.01M10 7h.01M15 7.5h.01',
  seo: 'M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14zM21 21l-5-5',
  settings: 'M12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6zM19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-2.9 1.2V21a2 2 0 1 1-4 0v-.1A1.7 1.7 0 0 0 7 19.4a1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1A1.7 1.7 0 0 0 3.6 15H3a2 2 0 1 1 0-4h.1A1.7 1.7 0 0 0 4.6 7a1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1A1.7 1.7 0 0 0 9 3.6V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 2.9 1.2l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z',
  history: 'M3 12a9 9 0 1 0 3-6.7L3 8M3 3v5h5M12 7v5l3 2',
  publishing: 'M12 16V4M7 9l5-5 5 5M5 20h14',
  external: 'M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5',
  eye: 'M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12zM12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6z',
  eyeOff: 'M3 3l18 18M10.6 5.1A10 10 0 0 1 12 5c6.4 0 10 7 10 7a17 17 0 0 1-3.2 4M6.6 6.6A17 17 0 0 0 2 12s3.6 7 10 7a9.7 9.7 0 0 0 5.4-1.6M9.9 9.9a3 3 0 0 0 4.2 4.2',
  copy: 'M9 9h11v11H9zM5 15H4V4h11v1',
  trash: 'M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3',
  edit: 'M4 20h4L19 9l-4-4L4 16zM14 6l4 4',
  plus: 'M12 5v14M5 12h14',
  drag: 'M9 5h.01M15 5h.01M9 12h.01M15 12h.01M9 19h.01M15 19h.01',
  sun: 'M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8zM12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4',
  moon: 'M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z',
  sidebar: 'M3 4h18v16H3zM9 4v16',
  check: 'M5 12l5 5L20 7',
  x: 'M6 6l12 12M18 6L6 18',
  alert: 'M12 9v4M12 17h.01M10.3 3.9L1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z',
  grid: 'M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z',
  list: 'M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01',
  monitor: 'M3 4h18v12H3zM8 20h8M12 16v4',
  phone: 'M7 2h10v20H7zM11 18h2',
  more: 'M5 12h.01M12 12h.01M19 12h.01',
  up: 'M12 19V5M5 12l7-7 7 7',
  down: 'M12 5v14M19 12l-7 7-7-7',
  logout: 'M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9',
  refresh: 'M21 12a9 9 0 1 1-2.6-6.4L21 8M21 3v5h-5',
  upload: 'M12 16V4M7 9l5-5 5 5M4 20h16',
  save: 'M5 3h11l3 3v15H5zM8 3v5h8M8 21v-7h8v7',
  image: 'M4 5h16v14H4zM4 15l4-4 5 5M15 9h.01',
  star: 'M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1L3.2 9.5l6.1-.9z',
  video: 'M3 6h13v12H3zM16 10l5-3v10l-5-3',
  link: 'M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1',
  search: 'M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14zM21 21l-5-5',
  globe: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM3 12h18M12 3c2.5 2.6 3.8 5.6 3.8 9s-1.3 6.4-3.8 9c-2.5-2.6-3.8-5.6-3.8-9S9.5 5.6 12 3z',
  cloud: 'M7 18a4.5 4.5 0 0 1-.6-9A6 6 0 0 1 18 8.5a4.8 4.8 0 0 1-.5 9.5z',
  clock: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM12 7v5l3 2',
  sort: 'M7 4v16M3 16l4 4 4-4M17 20V4M13 8l4-4 4 4',
  shield: 'M12 3l8 3v6c0 4.5-3.4 8.2-8 9-4.6-.8-8-4.5-8-9V6z',
  arrowRight: 'M5 12h14M13 6l6 6-6 6',
};
export function icon(name: keyof typeof P | string, size = 18) {
  const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('width', String(size)); s.setAttribute('height', String(size));
  s.setAttribute('aria-hidden', 'true'); s.setAttribute('class', 'ico');
  const p = document.createElementNS('http://www.w3.org/2000/svg', 'path');
  p.setAttribute('d', P[name] ?? P.more!);
  s.append(p);
  return s;
}
export const btn = (label: string, onclick: () => void, o: { kind?: 'primary' | 'ghost' | 'danger' | 'quiet'; ico?: string; title?: string; disabled?: boolean; iconOnly?: boolean; small?: boolean } = {}) =>
  h('button', { type: 'button', class: `btn btn-${o.kind ?? 'ghost'}${o.iconOnly ? ' btn-icon' : ''}${o.small ? ' btn-sm' : ''}`, title: o.title ?? (o.iconOnly ? label : null), 'aria-label': o.iconOnly ? label : null, disabled: !!o.disabled, onclick: (e: Event) => { e.stopPropagation(); onclick(); } },
    o.ico ? icon(o.ico, o.small ? 16 : 18) : null, o.iconOnly ? null : h('span', null, label));

// ---- Contextual menu: a "⋯" button with a keyboard-friendly popover of actions -------------------------
export type MenuItem = { label: string; ico?: string; run: () => void; danger?: boolean; disabled?: boolean; hint?: string } | '-';
let openMenu: (() => void) | null = null;
export function menu(items: MenuItem[], o: { label?: string; small?: boolean } = {}) {
  const trigger = h('button', { type: 'button', class: `btn btn-quiet btn-icon${o.small === false ? '' : ' btn-sm'}`, 'aria-haspopup': 'menu', 'aria-expanded': 'false', 'aria-label': o.label ?? 'More actions', title: o.label ?? 'More actions' }, icon('more', 18));
  trigger.addEventListener('click', (e) => {
    e.stopPropagation();
    if (openMenu) { const was = trigger.getAttribute('aria-expanded') === 'true'; openMenu(); if (was) return; }
    const pop = h('div', { class: 'menu', role: 'menu' }, ...items.map((it) => it === '-' ? h('div', { class: 'menu-sep', role: 'separator' }) :
      h('button', { type: 'button', role: 'menuitem', class: `menu-item${it.danger ? ' is-danger' : ''}`, disabled: !!it.disabled, title: it.hint ?? null, onclick: (ev: Event) => { ev.stopPropagation(); close(); it.run(); } }, it.ico ? icon(it.ico, 16) : h('span', { class: 'menu-gap' }), h('span', null, it.label))));
    document.body.append(pop);
    const r = trigger.getBoundingClientRect(), w = pop.offsetWidth, ph = pop.offsetHeight;
    pop.style.left = `${scrollX + Math.max(8, Math.min(r.right - w, innerWidth - w - 8))}px`;
    pop.style.top = `${scrollY + (r.bottom + 6 + ph > innerHeight - 8 ? Math.max(8, r.top - ph - 6) : r.bottom + 6)}px`;
    trigger.setAttribute('aria-expanded', 'true');
    const btns = () => [...pop.querySelectorAll<HTMLButtonElement>('.menu-item:not(:disabled)')];
    const onKey = (ev: KeyboardEvent) => {
      const b = btns(), i = b.indexOf(document.activeElement as HTMLButtonElement);
      if (ev.key === 'Escape') { ev.preventDefault(); close(); trigger.focus(); }
      else if (ev.key === 'ArrowDown') { ev.preventDefault(); b[(i + 1) % b.length]?.focus(); }
      else if (ev.key === 'ArrowUp') { ev.preventDefault(); b[(i - 1 + b.length) % b.length]?.focus(); }
      else if (ev.key === 'Tab') close();
    };
    const onOut = (ev: Event) => { if (!pop.contains(ev.target as Node)) close(); };
    const close = () => { pop.remove(); trigger.setAttribute('aria-expanded', 'false'); removeEventListener('keydown', onKey, true); removeEventListener('pointerdown', onOut, true); removeEventListener('resize', close); openMenu = null; };
    addEventListener('keydown', onKey, true); addEventListener('pointerdown', onOut, true); addEventListener('resize', close);
    openMenu = close;
    btns()[0]?.focus();
  });
  return trigger;
}
// Segmented control (mutually exclusive choices)
export function seg<T extends string>(value: T, options: [T, string, string?][], onPick: (v: T) => void, label: string) {
  return h('div', { class: 'seg', role: 'radiogroup', 'aria-label': label }, ...options.map(([v, text, ico]) =>
    h('button', { type: 'button', role: 'radio', class: `seg-btn${v === value ? ' is-on' : ''}`, 'aria-checked': String(v === value), title: ico ? text : null, 'aria-label': ico ? text : null, onclick: () => onPick(v) }, ico ? icon(ico, 16) : null, ico ? null : text)));
}
// Status pill: tone = ok | warn | info | err | muted | accent
export const pill = (text: string, tone = 'muted', ico?: string) => h('span', { class: `pill pill-${tone}` }, ico ? icon(ico, 12) : h('span', { class: 'pill-dot' }), text);

// ---- Toasts ------------------------------------------------------------------------------------
export function toast(text: string, kind: 'ok' | 'err' | 'info' = 'info') {
  const box = $('#toasts');
  const t = h('div', { class: `toast toast-${kind}`, role: kind === 'err' ? 'alert' : 'status' }, icon(kind === 'err' ? 'alert' : 'check', 16), h('span', null, text));
  box.append(t);
  setTimeout(() => { t.classList.add('out'); setTimeout(() => t.remove(), 300); }, kind === 'err' ? 7000 : 3600);
}

// ---- Dialogs (modal) and drawers ----------------------------------------------------------------
export function modal(title: string, body: Node, actions: Maybe[] = [], o: { wide?: boolean; onClose?: () => void } = {}) {
  const d = h('dialog', { class: `modal${o.wide ? ' modal-wide' : ''}` });
  const close = () => { d.close(); };
  d.addEventListener('close', () => { o.onClose?.(); d.remove(); });
  d.addEventListener('click', (e) => { if (e.target === d) close(); });
  d.append(h('header', { class: 'modal-head' }, h('h2', null, title), btn('Close', close, { ico: 'x', iconOnly: true, kind: 'quiet' })), h('div', { class: 'modal-body' }, body), actions.length ? h('footer', { class: 'modal-foot' }, ...(actions as Kid[])) : null);
  document.body.append(d);
  d.showModal();
  return { el: d, close };
}
export function confirmBox(title: string, text: string, o: { action?: string; danger?: boolean; typeToConfirm?: string } = {}) {
  return new Promise<boolean>((ok) => {
    let result = false;
    const input = o.typeToConfirm ? h('input', { class: 'input', autocomplete: 'off', 'aria-label': `Type ${o.typeToConfirm} to confirm` }) : null;
    const go = btn(o.action ?? 'Confirm', () => { result = true; m.close(); }, { kind: o.danger ? 'danger' : 'primary', disabled: !!input });
    input?.addEventListener('input', () => { (go as HTMLButtonElement).disabled = input.value.trim() !== o.typeToConfirm; });
    const m = modal(title, h('div', { class: 'stack' }, h('p', null, text), input ? h('label', { class: 'field' }, h('span', { class: 'label' }, `Type ${o.typeToConfirm} to confirm`), input) : null), [btn('Cancel', () => m.close(), { kind: 'quiet' }), go], { onClose: () => ok(result) });
    (input ?? go).focus();
  });
}
export function drawer(title: string, body: Node, foot: Maybe[] = [], onClose?: () => boolean | void) {
  const d = h('dialog', { class: 'drawer' });
  const close = () => { if (onClose?.() === false) return; d.close(); };
  d.addEventListener('cancel', (e) => { e.preventDefault(); close(); });
  d.addEventListener('close', () => d.remove());
  d.addEventListener('click', (e) => { if (e.target === d) close(); });
  d.append(h('div', { class: 'drawer-panel' }, h('header', { class: 'drawer-head' }, h('h2', null, title), btn('Close', close, { ico: 'x', iconOnly: true, kind: 'quiet' })), h('div', { class: 'drawer-body' }, body), foot.length ? h('footer', { class: 'drawer-foot' }, ...(foot as Kid[])) : null));
  document.body.append(d);
  d.showModal();
  return { el: d, close: () => d.close() };
}

// ---- Drag-and-drop ordering (mouse, touch and keyboard: Alt+↑/↓ on a focused row) ----------------
export function sortable(list: HTMLElement, onMove: (from: number, to: number) => void, opts: { handle?: string; item?: string } = {}) {
  const itemSel = opts.item ?? ':scope > [data-sort]';
  let dragged: HTMLElement | null = null, from = -1;
  const items = () => [...list.querySelectorAll<HTMLElement>(itemSel)];
  for (const it of items()) {
    const handle = opts.handle ? it.querySelector<HTMLElement>(opts.handle) : it;
    if (!handle) continue;
    handle.addEventListener('pointerdown', () => { it.draggable = true; });
    it.addEventListener('dragstart', (e) => { dragged = it; from = items().indexOf(it); it.classList.add('dragging'); e.dataTransfer!.effectAllowed = 'move'; e.dataTransfer!.setData('text/plain', String(from)); });
    it.addEventListener('dragend', () => {
      it.draggable = false; it.classList.remove('dragging');
      const to = items().indexOf(it);
      dragged = null;
      if (from >= 0 && to >= 0 && to !== from) onMove(from, to);
    });
    it.addEventListener('keydown', (e) => {
      if (!e.altKey || (e.key !== 'ArrowUp' && e.key !== 'ArrowDown' && e.key !== 'ArrowLeft' && e.key !== 'ArrowRight')) return;
      e.preventDefault();
      const i = items().indexOf(it), j = i + (e.key === 'ArrowUp' || e.key === 'ArrowLeft' ? -1 : 1);
      if (j >= 0 && j < items().length) onMove(i, j);
    });
  }
  list.addEventListener('dragover', (e) => {
    if (!dragged) return;
    e.preventDefault();
    const over = (e.target as HTMLElement).closest<HTMLElement>(itemSel.replace(':scope > ', ''));
    if (!over || over === dragged || over.parentElement !== list) return;
    const r = over.getBoundingClientRect();
    const after = list.classList.contains('is-grid') ? e.clientX > r.left + r.width / 2 : e.clientY > r.top + r.height / 2;
    over[after ? 'after' : 'before'](dragged);
  });
}
export const move = <T,>(arr: T[], from: number, to: number) => { const [x] = arr.splice(from, 1); arr.splice(to, 0, x!); };

// ---- Form fields -------------------------------------------------------------------------------
export function field(label: string, control: HTMLElement, hint?: string) {
  return h('label', { class: 'field' }, h('span', { class: 'label' }, label), control, hint ? h('span', { class: 'hint' }, hint) : null);
}
export function input(value: string, onInput: (v: string) => void, o: { placeholder?: string; type?: string; multiline?: boolean; rows?: number; max?: number; lang?: string } = {}) {
  const e = o.multiline
    ? h('textarea', { class: 'input', rows: o.rows ?? 3, placeholder: o.placeholder ?? '', lang: o.lang ?? null })
    : h('input', { class: 'input', type: o.type ?? 'text', placeholder: o.placeholder ?? '', lang: o.lang ?? null });
  e.value = value ?? '';
  const counter = o.max ? h('span', { class: 'count' }) : null;
  const upd = () => { if (counter) { counter.textContent = `${e.value.length} / ${o.max}`; counter.classList.toggle('over', e.value.length > o.max!); } };
  e.addEventListener('input', () => { onInput(e.value); upd(); });
  upd();
  return counter ? h('span', { class: 'with-count' }, e, counter) : e;
}
export function select(value: string, options: [string, string][], onChange: (v: string) => void) {
  const s = h('select', { class: 'input', onchange: () => onChange(s.value) }, ...options.map(([v, l]) => h('option', { value: v }, l)));
  s.value = value;
  return s;
}
export function toggle(on: boolean, label: string, onChange: (v: boolean) => void) {
  const i = h('input', { type: 'checkbox', class: 'switch-input', onchange: () => onChange(i.checked) });
  i.checked = on;
  return h('label', { class: 'switch' }, i, h('span', { class: 'switch-ui', 'aria-hidden': 'true' }), h('span', null, label));
}
// Two-language row: EN | FR side by side
export function bilingual(label: string, en: string, fr: string, set: (lang: 'en' | 'fr', v: string) => void, o: { multiline?: boolean; rows?: number; hint?: string; max?: number } = {}) {
  return h('div', { class: 'field bi' }, h('span', { class: 'label' }, label),
    h('div', { class: 'bi-row' },
      h('div', { class: 'bi-col' }, h('span', { class: 'lang-tag lang-en' }, 'EN'), input(en, (v) => set('en', v), { ...o, lang: 'en' })),
      h('div', { class: 'bi-col' }, h('span', { class: 'lang-tag lang-fr' }, 'FR'), input(fr, (v) => set('fr', v), { ...o, lang: 'fr', placeholder: en ? `Falls back to: ${en.slice(0, 60)}` : '' }))),
    o.hint ? h('span', { class: 'hint' }, o.hint) : null);
}
export const empty = (title: string, text: string, action?: Node) => h('div', { class: 'empty' }, h('span', { class: 'empty-ico' }, icon('image', 22)), h('h3', null, title), h('p', null, text), action ?? null);
export const fmtBytes = (n: number) => (n > 1048576 ? `${(n / 1048576).toFixed(1)} MB` : `${Math.max(1, Math.round(n / 1024))} KB`);
export const fmtDate = (s: string | number) => new Intl.DateTimeFormat('en-GB', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(s));
// Drop zone: click or drop files
export function dropZone(label: string, onFiles: (files: File[]) => void, o: { multiple?: boolean; accept?: string } = {}) {
  const inp = h('input', { type: 'file', accept: o.accept ?? 'image/jpeg,image/png,image/webp', multiple: o.multiple ?? true, class: 'visually-hidden', onchange: () => { onFiles([...(inp.files ?? [])]); inp.value = ''; } });
  const z = h('label', { class: 'drop' }, inp, h('span', { class: 'drop-ico' }, icon('upload', 20)), h('span', { class: 'drop-text' }, h('span', { class: 'drop-title' }, label), h('span', { class: 'hint' }, 'JPG, PNG or WebP · converted to optimised WebP')), h('span', { class: 'btn btn-ghost btn-sm drop-btn' }, 'Browse files'));
  z.addEventListener('dragover', (e) => { e.preventDefault(); z.classList.add('over'); });
  z.addEventListener('dragleave', () => z.classList.remove('over'));
  z.addEventListener('drop', (e) => { e.preventDefault(); z.classList.remove('over'); onFiles([...(e.dataTransfer?.files ?? [])]); });
  return z;
}
