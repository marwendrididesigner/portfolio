// Portfolio Studio — draft preview. Loads the live page (same origin) in a desktop- or phone-sized frame
// and applies the draft on top: text, section order/visibility, new text sections, menu, hidden projects
// and categories, appearance. New or replaced images and layout changes show exactly once published.
import { S, mediaPath, type L, type Section } from './core';
import { h, btn } from './ui';
import { thumb, LIVE } from './shared';
import { TOKENS, FONTS } from '../data/appearance';

type Opts = { device?: 'desktop' | 'mobile'; lang?: 'en' | 'fr'; section?: string; project?: string };
const SEL: Record<string, string> = { hero: 'section.hero', stats: '[data-proof]', work: '.browse', credentials: '#credentials', contact: '#contact' };
const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);

// Text that changed between the live content and the draft, for one language (longest first)
function pairs(lang: 'en' | 'fr') {
  const out = new Map<string, string>();
  const walk = (a: unknown, b: unknown) => {
    if (typeof a === 'string' && typeof b === 'string') { if (a.trim() && b.trim() && a !== b && !a.includes('{')) out.set(a, b); return; }
    if (a && b && typeof a === 'object' && typeof b === 'object') for (const k of Object.keys(a)) walk((a as Record<string, unknown>)[k], (b as Record<string, unknown>)[k]);
  };
  const l = S.live.site, d = S.site;
  walk(l.ui[lang], d.ui[lang]); walk(l.copy[lang], d.copy[lang]); walk(l.person, d.person);
  if (lang === 'fr') walk(l.i18n, d.i18n);
  walk(l.navigation.map((n) => n.label[lang]), d.navigation.map((n) => n.label[lang]));
  for (const [id, p] of Object.entries(S.live.portfolio.projects)) { const q = S.portfolio.projects[id]; if (q) walk([p.client, p.title, p.country, p.services], [q.client, q.title, q.country, q.services]); }
  if (lang === 'en') walk(S.live.portfolio.chapters.map((c) => c.title), S.live.portfolio.chapters.map((c) => S.portfolio.chapters.find((x) => x.id === c.id)?.title ?? c.title));
  return [...out].sort((x, y) => y[0].length - x[0].length);
}
function textSection(doc: Document, s: Section, lang: 'en' | 'fr') {
  const tx = (v?: unknown) => { const x = v as Partial<L> | undefined; return (x?.[lang]?.trim() || x?.en || '').trim(); };
  const img = typeof s.image === 'string' && s.image ? thumb(mediaPath(s.image), true) : '';
  const btns = ((s.buttons ?? []) as { label: L; href: string; style?: string }[]).filter((b) => tx(b.label));
  const el = doc.createElement('section');
  el.className = `tsec tsec--${String(s.tone ?? 'light')}${img ? ` tsec--${String(s.layout ?? 'image-right')}` : ''}`;
  el.id = s.id; el.dataset.section = s.id;
  el.innerHTML = `<div class="container tsec-in"><div class="tsec-copy">${tx(s.eyebrow) ? `<p class="eyebrow">${esc(tx(s.eyebrow))}</p>` : ''}${tx(s.title) ? `<h2 class="tsec-title">${esc(tx(s.title))}</h2>` : ''}${tx(s.body).split(/\n{2,}/).filter(Boolean).map((p) => `<p class="tsec-body">${esc(p)}</p>`).join('')}${btns.length ? `<p class="tsec-actions">${btns.map((b) => `<a class="btn btn--${esc(b.style ?? 'primary')}" href="${esc(b.href)}">${esc(tx(b.label))}</a>`).join('')}</p>` : ''}</div>${img ? `<img class="tsec-img" src="${esc(img)}" alt="">` : ''}</div>`;
  return el;
}
function apply(doc: Document, lang: 'en' | 'fr', o: Opts) {
  const main = doc.querySelector('main');
  if (!main) return;
  // Sections: order, visibility, text sections
  const found = new Map<string, Element>();
  for (const s of S.live.site.sections) { const e = main.querySelector(SEL[s.type] ?? `[data-section="${s.id}"]`); if (e) found.set(s.id, e); }
  const keep = new Set<Element>();
  for (const s of S.site.sections) {
    let e = s.type === 'text' ? textSection(doc, s, lang) : found.get(s.id) ?? main.querySelector(SEL[s.type] ?? '#none');
    if (s.type === 'text') found.get(s.id)?.remove();
    if (!e || s.hidden) { e?.remove(); continue; }
    main.append(e); keep.add(e);
  }
  for (const e of found.values()) if (!keep.has(e)) e.remove();
  // Hidden projects and categories
  for (const [id, p] of Object.entries(S.portfolio.projects)) if (p.hidden) doc.getElementById(id)?.remove();
  for (const id of Object.keys(S.live.portfolio.projects)) if (!S.portfolio.projects[id]) doc.getElementById(id)?.remove();
  for (const c of S.portfolio.chapters) if (c.hidden) { doc.getElementById(`work-${c.id}`)?.remove(); doc.querySelectorAll(`a[href="#work-${c.id}"]`).forEach((a) => a.closest('li')?.remove()); }
  // Menu
  const ul = doc.querySelector('#site-nav ul');
  // Cloned from an existing item so the site's scoped styles (data-astro-cid-*) still apply
  const tpl = ul?.querySelector('li');
  if (ul && tpl) ul.replaceChildren(...S.site.navigation.filter((n) => !n.hidden).map((n) => {
    const li = tpl.cloneNode(true) as HTMLElement, a = li.querySelector('a')!;
    a.setAttribute('href', n.target); a.textContent = n.label[lang]?.trim() || n.label.en;
    return li;
  }));
  // Text
  const ps = pairs(lang);
  if (ps.length) {
    const w = doc.createTreeWalker(doc.body, NodeFilter.SHOW_TEXT);
    for (let n = w.nextNode(); n; n = w.nextNode()) { let v = n.nodeValue ?? ''; for (const [a, b] of ps) if (v.includes(a)) v = v.split(a).join(b); if (v !== n.nodeValue) n.nodeValue = v; }
    doc.querySelectorAll('[alt],[aria-label]').forEach((e) => { for (const at of ['alt', 'aria-label']) { const v = e.getAttribute(at); if (!v) continue; let x = v; for (const [a, b] of ps) if (x.includes(a)) x = x.split(a).join(b); if (x !== v) e.setAttribute(at, x); } });
  }
  // Appearance: every token set explicitly, so a reset to default shows too
  const css = TOKENS.map((t) => { const v = S.site.appearance?.[t.key] || t.value; return `${t.key}:${t.kind === 'font' ? FONTS[v] ?? v : v}`; }).join(';');
  const st = doc.createElement('style'); st.textContent = `:root{${css}}`; doc.head.append(st);
  // Reveal animations would hide content in a scrolled frame: show everything
  doc.querySelectorAll('.reveal').forEach((e) => e.classList.remove('reveal'));
  const target = o.project ? doc.getElementById(o.project) : o.section ? main.querySelector(SEL[S.site.sections.find((s) => s.id === o.section)?.type ?? ''] ?? `[data-section="${o.section}"]`) : null;
  target?.scrollIntoView({ block: 'start' });
}

export function openPreview(o: Opts = {}) {
  const state = { device: o.device ?? 'desktop', lang: o.lang ?? 'en' } as Required<Pick<Opts, 'device' | 'lang'>>;
  const frame = h('iframe', { class: 'pv-frame', title: 'Website preview' });
  const wrap = h('div', { class: 'pv-stage' }, h('div', { class: 'pv-device' }, frame));
  const note = h('p', { class: 'pv-note' }, 'Draft applied to the live page: text, sections, menu, visibility and appearance. New images and layout changes appear exactly after publishing.');
  const seg = (items: [string, string, string][], key: 'device' | 'lang') => h('div', { class: 'seg' }, ...items.map(([v, label, ico]) => {
    const b = btn(label, () => { (state as Record<string, string>)[key] = v; load(); }, { ico: ico || undefined, small: true, kind: state[key] === v ? 'primary' : 'quiet' });
    b.dataset.v = v; b.dataset.k = key;
    return b;
  }));
  const bar = h('header', { class: 'pv-bar' }, h('strong', null, 'Preview'), seg([['desktop', 'Desktop', 'monitor'], ['mobile', 'Mobile', 'phone']], 'device'), seg([['en', 'EN', ''], ['fr', 'FR', '']], 'lang'), h('span', { class: 'grow' }), note,
    btn('Close preview', () => d.close(), { ico: 'x', iconOnly: true, kind: 'quiet' }));
  const d = h('dialog', { class: 'pv' }, bar, wrap);
  d.addEventListener('close', () => d.remove());
  document.body.append(d);
  d.showModal();
  function load() {
    d.querySelectorAll<HTMLButtonElement>('[data-k]').forEach((b) => { b.className = b.className.replace(/btn-(primary|quiet)/, state[b.dataset.k as 'device' | 'lang'] === b.dataset.v ? 'btn-primary' : 'btn-quiet'); });
    wrap.dataset.device = state.device;
    frame.onload = () => { try { apply(frame.contentDocument!, state.lang, o); } catch { note.textContent = 'This preview shows the live website (the draft could not be applied here).'; } };
    frame.src = `${LIVE}${state.lang}/?preview=${Date.now()}`;
  }
  load();
}
