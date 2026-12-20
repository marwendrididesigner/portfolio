// Portfolio Studio — CONTENT: Website Sections, Projects, Categories, Selected Work, Media Library.
// Every edit goes straight into the draft (S.portfolio / S.site); drawers can revert their own edits.
import { S, P, clone, boardPath, mediaPath, ogPath, usage, freshName, dropFile, projectName, sectionLabel, slug, chapterOf, processImage, isImage, rawUrl, type Project, type Section, type Item, type Group, type L, type Video } from './core';
import { h, icon, btn, toast, modal, confirmBox, drawer, sortable, move, field, input, select, toggle, bilingual, empty, fmtBytes, dropZone, menu, seg, pill, type MenuItem } from './ui';
import { router, touched, thumb, recent, type View } from './shared';
import { openPreview } from './preview';
import { driveId, RATIOS, type Ratio } from '../data/drive';

const MAX_BOARDS = 12, MAX_FEATURED = 12;
const reserved = (): Set<string> => new Set(JSON.parse(document.getElementById('reserved')?.textContent || '[]'));
const get = (obj: unknown, path: string): unknown => path.split('.').reduce<unknown>((o, k) => (o as Record<string, unknown> | undefined)?.[k], obj);
const set = (obj: unknown, path: string, v: unknown) => {
  const ks = path.split('.'), last = ks.pop()!;
  let o = obj as Record<string, unknown>;
  for (const k of ks) o = (o[k] ??= {}) as Record<string, unknown>;
  o[last] = v;
};
// Snapshot-and-revert for drawers: edits apply live; "Discard" puts everything back
function revertable() {
  const pf = clone(S.portfolio), site = clone(S.site), ups = new Set(S.uploads.keys()), cps = new Map(S.copies), del = new Set(S.toDelete);
  const snap = () => JSON.stringify([S.portfolio, S.site, [...S.uploads.keys()]]);
  const start = snap();
  return {
    dirty: () => snap() !== start,
    revert: () => {
      S.portfolio = pf; S.site = site; S.copies = cps; S.toDelete = del;
      for (const [k, u] of [...S.uploads]) if (!ups.has(k)) { URL.revokeObjectURL(u.url); S.uploads.delete(k); }
      touched();
    },
  };
}
async function closeGuard(r: ReturnType<typeof revertable>) {
  if (!r.dirty()) return true;
  return confirmBox('Keep these edits?', 'Your edits are already in the draft. Keep them, or discard everything you changed in this panel.', { action: 'Keep edits' }).then((keep) => { if (!keep) r.revert(); return true; });
}
function drawerWithGuard(title: string, body: Node, extra: Node[] = []) {
  const r = revertable();
  const d = drawer(title, body, [
    btn('Discard changes', async () => { if (!r.dirty() || await confirmBox('Discard changes?', 'Everything you changed in this panel will be undone.', { action: 'Discard', danger: true })) { r.revert(); d.close(); router.rerender(); } }, { kind: 'quiet' }),
    ...extra,
    btn('Done', () => { d.close(); router.rerender(); }, { kind: 'primary', ico: 'check' }),
  ], () => { void closeGuard(r).then(() => { d.close(); router.rerender(); }); return false; });
  return d;
}

// ================================================================================================
// WEBSITE SECTIONS
// ================================================================================================
type F = { label: string; path: string; kind?: 'text' | 'textarea' | 'list'; hint?: string; max?: number };
const t = (label: string, path: string, o: Partial<F> = {}): F => ({ label, path, ...o });
const SCHEMA: Record<string, { about: string; fields: F[]; extra?: (root: HTMLElement) => void }> = {
  hero: {
    about: 'Opening screen: name, role, statement and buttons. The portrait and lettering artwork are fixed design assets.',
    fields: [
      t('Name', 'person.name'), t('Years of experience (number)', 'person.experience'),
      t('Role', 'copy.{l}.role'), t('Location', 'copy.{l}.location'),
      t('Statement (one line each)', 'copy.{l}.hero.statement', { kind: 'list' }), t('Description', 'copy.{l}.hero.support', { kind: 'textarea' }),
      t('“Years of experience” caption', 'ui.{l}.hero.years'),
      t('Primary button', 'ui.{l}.hero.viewWork', { hint: 'Scrolls to Selected Work' }), t('Secondary button', 'ui.{l}.hero.contact', { hint: 'Scrolls to Contact' }),
      t('Disciplines heading', 'ui.{l}.hero.disciplinesLabel'), t('Disciplines (one per line, large screens only)', 'ui.{l}.hero.disciplines', { kind: 'list' }),
      t('Portrait description (alt text)', 'ui.{l}.hero.portraitAlt'),
    ],
  },
  stats: { about: 'The row of key figures under the hero.', fields: [t('Section label (screen readers)', 'ui.{l}.proof.label')], extra: metricsEditor },
  work: {
    about: 'Selected Work showcases, the category bar and the full portfolio. Projects, categories and featured work have their own pages.',
    fields: [
      t('Selected Work — heading', 'ui.{l}.selected.title'), t('Selected Work — introduction', 'ui.{l}.selected.lede', { kind: 'textarea' }),
      t('Selected Work — kicker', 'ui.{l}.selected.kicker'), t('“View full portfolio” button', 'ui.{l}.selected.fullCta'),
      t('Full portfolio — heading', 'ui.{l}.selected.fullTitle'), t('Full portfolio — introduction', 'ui.{l}.selected.fullLede'),
      t('Category bar — “Selected Work” link', 'ui.{l}.catnav.selected'), t('Deliverables label', 'ui.{l}.work.deliverables'),
    ],
  },
  credentials: {
    about: 'Software, certifications and languages.',
    fields: [t('Eyebrow', 'ui.{l}.credentials.eyebrow'), t('Heading', 'ui.{l}.credentials.title'), t('Software heading', 'ui.{l}.credentials.software'), t('Certifications heading', 'ui.{l}.credentials.certifications'), t('Languages heading', 'ui.{l}.credentials.languages'), t('Tool group names (one per line, in order)', 'copy.{l}.toolGroups', { kind: 'list' })],
    extra: credentialsEditor,
  },
  contact: {
    about: 'Contact block and footer. The footer line is built from your name and role.',
    fields: [
      t('Eyebrow', 'ui.{l}.contact.eyebrow'), t('Heading', 'copy.{l}.contact.heading'), t('Text', 'copy.{l}.contact.text', { kind: 'textarea' }),
      t('E-mail button', 'ui.{l}.contact.sendEmail'), t('WhatsApp button', 'ui.{l}.contact.quick'), t('PDF link', 'ui.{l}.contact.pdf'),
      t('“Based in” label', 'ui.{l}.contact.based'), t('WhatsApp pre-filled message (contact button)', 'copy.{l}.whatsappMessage', { kind: 'textarea' }),
      t('WhatsApp pre-filled message (floating button)', 'ui.{l}.whatsapp.message', { kind: 'textarea' }), t('Floating button label', 'ui.{l}.whatsapp.label'),
    ],
    extra: (root) => root.append(h('p', { class: 'hint' }, 'E-mail, phone, WhatsApp and PDF links are in General Settings.'), btn('Open General Settings', () => router.go('settings'), { small: true })),
  },
};
const TYPE_INFO: Record<string, [string, string]> = {
  hero: ['Hero', 'appearance'], stats: ['Key figures', 'analytics'], work: ['Portfolio', 'projects'], credentials: ['Credentials', 'categories'], contact: ['Contact', 'navigation'], text: ['Text & image', 'sections'],
};

function fieldsFor(root: HTMLElement, fields: F[]) {
  for (const f of fields) {
    const parse = (v: string) => (f.kind === 'list' ? v.split('\n').map((x) => x.trim()).filter(Boolean) : v);
    const show = (v: unknown) => (Array.isArray(v) ? v.join('\n') : String(v ?? ''));
    if (f.path.includes('{l}')) {
      const pe = f.path.replace('{l}', 'en'), pfr = f.path.replace('{l}', 'fr');
      root.append(bilingual(f.label, show(get(S.site, pe)), show(get(S.site, pfr)), (lang, v) => { set(S.site, lang === 'en' ? pe : pfr, parse(v)); touched(); }, { multiline: f.kind !== undefined && f.kind !== 'text', rows: f.kind === 'list' ? 4 : 3, hint: f.hint, max: f.max }));
    } else root.append(field(f.label, input(show(get(S.site, f.path)), (v) => { set(S.site, f.path, parse(v)); touched(); }, { multiline: f.kind === 'textarea' || f.kind === 'list' }), f.hint));
  }
}
function metricsEditor(root: HTMLElement) {
  const box = h('div', { class: 'stack' });
  const draw = () => box.replaceChildren(h('p', { class: 'label' }, 'Figures (a “+” is added after each number)'), ...S.site.metrics.map((v, i) => h('div', { class: 'row-3' },
    field('Number', input(v, (x) => { S.site.metrics[i] = x.replace(/\D/g, ''); touched(); }, { type: 'text' })),
    field('Label EN', input(String((S.site.copy.en.metrics as string[])[i] ?? ''), (x) => { (S.site.copy.en.metrics as string[])[i] = x; touched(); })),
    field('Label FR', input(String((S.site.copy.fr.metrics as string[])[i] ?? ''), (x) => { (S.site.copy.fr.metrics as string[])[i] = x; touched(); })),
    btn('Remove figure', () => { S.site.metrics.splice(i, 1); (S.site.copy.en.metrics as string[]).splice(i, 1); (S.site.copy.fr.metrics as string[]).splice(i, 1); touched(); draw(); }, { ico: 'trash', iconOnly: true, kind: 'quiet', small: true }))),
    S.site.metrics.length < 6 ? btn('Add figure', () => { S.site.metrics.push('0'); (S.site.copy.en.metrics as string[]).push(''); (S.site.copy.fr.metrics as string[]).push(''); touched(); draw(); }, { ico: 'plus', small: true }) : null);
  draw();
  root.append(box);
}
function credentialsEditor(root: HTMLElement) {
  const tools = h('div', { class: 'stack' }, h('h3', { class: 'sub' }, 'Software & platforms'),
    ...S.site.tools.map((g) => field(`Group ${g.group + 1}: ${String((S.site.copy.en.toolGroups as string[])[g.group] ?? '')}`, input(g.items.join('\n'), (v) => { g.items = v.split('\n').map((x) => x.trim()).filter(Boolean); touched(); }, { multiline: true, rows: 4 }), 'One per line')));
  const certs = h('div', { class: 'stack' });
  const drawCerts = () => certs.replaceChildren(h('h3', { class: 'sub' }, 'Certifications'), ...S.site.certifications.map((c, i) => h('div', { class: 'card-row' },
    field('Name', input(c.name, (v) => { c.name = v; touched(); })),
    h('div', { class: 'row-3' }, field('Issuer', input(c.issuer, (v) => { c.issuer = v; touched(); })), field('Date (as shown)', input(c.date, (v) => { c.date = v; touched(); }, { placeholder: 'Jan 2026' })), field('Month', input(c.iso, (v) => { c.iso = v; touched(); }, { type: 'month' }))),
    h('div', { class: 'row-actions' }, btn('Up', () => { if (i) { move(S.site.certifications, i, i - 1); touched(); drawCerts(); } }, { ico: 'up', iconOnly: true, small: true, kind: 'quiet', disabled: !i }), btn('Remove', () => { S.site.certifications.splice(i, 1); touched(); drawCerts(); }, { ico: 'trash', iconOnly: true, small: true, kind: 'quiet' })))),
    btn('Add certification', () => { S.site.certifications.push({ name: '', issuer: '', date: '', iso: '' }); touched(); drawCerts(); }, { ico: 'plus', small: true }));
  drawCerts();
  const langs = h('div', { class: 'stack' });
  type Lg = { name: string; level: string };
  const drawLangs = () => {
    const en = S.site.copy.en.languages as Lg[], fr = (S.site.copy.fr.languages ??= []) as Lg[];
    langs.replaceChildren(h('h3', { class: 'sub' }, 'Languages'), ...en.map((l, i) => h('div', { class: 'row-3' },
      bilingual('Language', l.name, fr[i]?.name ?? '', (lg, v) => { ((lg === 'en' ? en : fr)[i] ??= { name: '', level: '' }).name = v; touched(); }),
      bilingual('Level', l.level, fr[i]?.level ?? '', (lg, v) => { ((lg === 'en' ? en : fr)[i] ??= { name: '', level: '' }).level = v; touched(); }),
      btn('Remove', () => { en.splice(i, 1); fr.splice(i, 1); touched(); drawLangs(); }, { ico: 'trash', iconOnly: true, small: true, kind: 'quiet' }))),
      btn('Add language', () => { en.push({ name: '', level: '' }); fr.push({ name: '', level: '' }); touched(); drawLangs(); }, { ico: 'plus', small: true }));
  };
  drawLangs();
  root.append(tools, certs, langs);
}
function textSectionEditor(root: HTMLElement, s: Section) {
  const L = (k: string) => ((s[k] ??= { en: '', fr: '' }) as L);
  const bi = (label: string, k: string, multiline = false) => bilingual(label, L(k).en, L(k).fr, (lg, v) => { L(k)[lg] = v; touched(); }, { multiline, rows: multiline ? 6 : 2 });
  root.append(
    field('Anchor id', input(s.id, (v) => { const n = slug(v); if (n && !S.site.sections.some((x) => x !== s && x.id === n)) { s.id = n; touched(); } }), 'Used in links, e.g. #about. Letters, numbers and hyphens.'),
    bi('Eyebrow', 'eyebrow'), bi('Headline', 'title'), bi('Text (blank line = new paragraph)', 'body', true),
    h('div', { class: 'row-3' },
      field('Tone', select(String(s.tone ?? 'light'), [['light', 'Light'], ['dark', 'Dark']], (v) => { s.tone = v; touched(); })),
      field('Image position', select(String(s.layout ?? 'image-right'), [['image-right', 'Image right'], ['image-left', 'Image left']], (v) => { s.layout = v; touched(); }))));
  const imgBox = h('div', { class: 'stack' });
  const drawImg = () => {
    const file = typeof s.image === 'string' ? s.image : '';
    imgBox.replaceChildren(h('span', { class: 'label' }, 'Image'), file
      ? h('div', { class: 'media-pick' }, h('img', { src: thumb(mediaPath(file)), alt: '' }), h('span', null, file),
        btn('Change', () => pickMedia((f) => { s.image = f; touched(); drawImg(); }), { small: true }), btn('Remove image', () => { s.image = null; touched(); drawImg(); }, { small: true, kind: 'quiet', ico: 'x' }))
      : btn('Choose from Media Library', () => pickMedia((f) => { s.image = f; touched(); drawImg(); }), { ico: 'image', small: true }),
      file ? bi('Image description (alt text)', 'imageAlt') : null);
  };
  drawImg();
  const buttons = h('div', { class: 'stack' });
  type B = { label: L; href: string; style?: string };
  const drawButtons = () => {
    const bs = ((s.buttons ??= []) as B[]);
    buttons.replaceChildren(h('span', { class: 'label' }, 'Buttons'), ...bs.map((b, i) => h('div', { class: 'card-row' },
      bilingual(`Button ${i + 1}`, b.label.en, b.label.fr, (lg, v) => { b.label[lg] = v; touched(); }),
      h('div', { class: 'row-3' }, field('Link', input(b.href, (v) => { b.href = v.trim(); touched(); }, { placeholder: '#contact or https://…' })), field('Style', select(b.style ?? 'primary', [['primary', 'Primary'], ['ghost', 'Outline']], (v) => { b.style = v; touched(); })),
        btn('Remove button', () => { bs.splice(i, 1); touched(); drawButtons(); }, { ico: 'trash', iconOnly: true, kind: 'quiet', small: true })))),
      bs.length < 3 ? btn('Add button', () => { bs.push({ label: { en: '', fr: '' }, href: '#contact', style: 'primary' }); touched(); drawButtons(); }, { ico: 'plus', small: true }) : null);
  };
  drawButtons();
  root.append(imgBox, buttons);
}
function editSection(s: Section) {
  const body = h('div', { class: 'form' });
  if (s.type === 'text') textSectionEditor(body, s);
  else {
    const sc = SCHEMA[s.type];
    if (sc) { body.append(h('p', { class: 'muted' }, sc.about)); fieldsFor(body, sc.fields); sc.extra?.(body); }
  }
  drawerWithGuard(`Edit — ${sectionLabel(s)}`, body, [btn('Preview', () => openPreview({ section: s.id }), { ico: 'eye' })]);
}
const newTextSection = (): Section => ({ id: freshSectionId('section'), type: 'text', tone: 'light', eyebrow: { en: '', fr: '' }, title: { en: 'New section', fr: '' }, body: { en: '', fr: '' }, image: null, imageAlt: { en: '', fr: '' }, buttons: [] });
function freshSectionId(base: string) { let id = base, n = 2; while (S.site.sections.some((x) => x.id === id)) id = `${base}-${n++}`; return id; }

// Schematic thumbnail of each section type (drawn with CSS: no images to load)
const sketch = (s: Section) => {
  const k = s.type, dark = s.type === 'text' && s.tone === 'dark';
  const L = (w: string, cls = '') => h('i', { class: `sk-l${cls}`, style: `width:${w}` });
  const kids: Record<string, () => (Node | null)[]> = {
    hero: () => [h('div', { class: 'sk-col' }, L('40%', ' sk-xs'), L('85%', ' sk-xl'), L('70%', ' sk-xl'), L('60%'), h('div', { class: 'sk-row' }, h('i', { class: 'sk-btn' }), h('i', { class: 'sk-btn sk-ghost' }))), h('i', { class: 'sk-img sk-round' })],
    stats: () => [h('div', { class: 'sk-row sk-spread' }, ...[0, 1, 2, 3].map(() => h('div', { class: 'sk-col sk-c' }, L('70%', ' sk-xl'), L('90%', ' sk-xs'))))],
    work: () => [h('div', { class: 'sk-col' }, L('45%', ' sk-xl'), h('div', { class: 'sk-grid' }, ...[0, 1, 2, 3, 4, 5].map(() => h('i', { class: 'sk-tile' }))))],
    credentials: () => [h('div', { class: 'sk-col' }, L('35%', ' sk-xs'), L('60%', ' sk-xl'), h('div', { class: 'sk-row' }, ...[0, 1, 2].map(() => h('div', { class: 'sk-col sk-box' }, L('80%'), L('60%'), L('70%')))))],
    contact: () => [h('div', { class: 'sk-col sk-c' }, L('30%', ' sk-xs'), L('75%', ' sk-xl'), L('55%'), h('div', { class: 'sk-row sk-center' }, h('i', { class: 'sk-btn' }), h('i', { class: 'sk-btn sk-ghost' })))],
    text: () => { const txt = h('div', { class: 'sk-col' }, L('30%', ' sk-xs'), L('80%', ' sk-xl'), L('90%'), L('75%'), h('i', { class: 'sk-btn' })); const img = s.image ? h('i', { class: 'sk-img' }) : null; return s.layout === 'image-left' ? [img, txt] : [txt, img]; },
  };
  return h('div', { class: `sk sk-${k}${dark ? ' sk-dark' : ''}`, 'aria-hidden': 'true' }, ...(kids[k]?.() ?? [L('60%')]));
};
export const sections: View = {
  title: 'Website Sections', lede: 'Order, visibility and content of every section on the home page.',
  render(root) {
    const list = h('ol', { class: 'srows' });
    S.site.sections.forEach((s, i) => {
      const [typeName] = TYPE_INFO[s.type] ?? [s.type, 'sections'];
      const setHidden = (hide: boolean) => { if (hide) s.hidden = true; else delete s.hidden; touched(); router.rerender(); };
      const dup = () => { const c = clone(s); c.id = freshSectionId(`${s.id}-copy`); S.site.sections.splice(i + 1, 0, c); touched(); router.rerender(); toast('Section duplicated.', 'ok'); };
      const remove = async () => {
        if (!(await confirmBox(`Remove “${sectionLabel(s)}”?`, s.type === 'text' ? 'The section and its text are removed from the draft. Its image stays in the Media Library.' : 'The section disappears from the website. Its content is kept, and you can add it back from “Add section”.', { action: 'Remove', danger: true }))) return;
        S.site.sections.splice(i, 1); touched(); router.rerender();
      };
      list.append(h('li', { class: `srow${s.hidden ? ' is-hidden' : ''}`, 'data-sort': '', tabindex: '0', 'aria-label': `${sectionLabel(s)} — Alt+arrow keys to reorder` },
        h('span', { class: 'handle', title: 'Drag to reorder' }, icon('drag')),
        h('span', { class: 'srow-num tnum' }, String(i + 1).padStart(2, '0')),
        h('button', { type: 'button', class: 'srow-sketch', onclick: () => editSection(s), 'aria-label': `Edit ${sectionLabel(s)}` }, sketch(s)),
        h('div', { class: 'row-main' }, h('strong', { class: 'srow-name' }, sectionLabel(s)),
          h('span', { class: 'badges' }, pill(typeName, 'outline'), s.hidden ? pill('Hidden', 'muted', 'eyeOff') : pill('Visible', 'ok'), s.type === 'text' ? h('code', null, `#${s.id}`) : null)),
        h('div', { class: 'row-actions' },
          btn('Edit', () => editSection(s), { ico: 'edit', small: true }),
          btn(s.hidden ? 'Show section' : 'Hide section', () => setHidden(!s.hidden), { ico: s.hidden ? 'eyeOff' : 'eye', iconOnly: true, kind: 'quiet', small: true }),
          menu([
            { label: 'Edit content', ico: 'edit', run: () => editSection(s) },
            { label: 'Preview', ico: 'eye', run: () => openPreview({ section: s.id }) },
            { label: 'Duplicate', ico: 'copy', run: dup, disabled: s.type !== 'text', hint: s.type !== 'text' ? 'Built-in sections exist once; add a “Text & image” section instead.' : undefined },
            { label: s.hidden ? 'Show on website' : 'Hide from website', ico: s.hidden ? 'eye' : 'eyeOff', run: () => setHidden(!s.hidden) },
            { label: 'Move up', ico: 'up', run: () => { move(S.site.sections, i, i - 1); touched(); router.rerender(); }, disabled: i === 0 },
            { label: 'Move down', ico: 'down', run: () => { move(S.site.sections, i, i + 1); touched(); router.rerender(); }, disabled: i === S.site.sections.length - 1 },
            '-',
            { label: 'Remove section…', ico: 'trash', danger: true, run: remove },
          ] as MenuItem[], { label: `More actions for ${sectionLabel(s)}` }))));
    });
    sortable(list, (a, b) => { move(S.site.sections, a, b); touched(); router.rerender(); });
    const missing = ['hero', 'stats', 'work', 'credentials', 'contact'].filter((ty) => !S.site.sections.some((s) => s.type === ty));
    root.append(
      h('div', { class: 'toolbar' }, h('p', { class: 'muted' }, 'Drag to reorder (or Alt + ↑/↓). Hidden sections keep their content.'), h('span', { class: 'grow' }),
        btn('Preview page', () => openPreview(), { ico: 'eye' }),
        btn('Add section', () => {
          const pick = (s: Section) => { S.site.sections.push(s); touched(); m.close(); router.rerender(); if (s.type === 'text') editSection(s); };
          const card = (s: Section, title: string, text: string) => h('button', { type: 'button', class: 'type-card', onclick: () => pick(s) }, sketch(s), h('strong', null, title), h('span', { class: 'muted small' }, text));
          const m = modal('Add a section', h('div', { class: 'type-grid' },
            card(newTextSection(), 'Text & image', 'Headline, text, buttons and an optional image, in the site’s style.'),
            ...missing.map((ty) => card({ id: ty, type: ty }, TYPE_INFO[ty]![0], 'Restore this section with its existing content.'))), [], { wide: true });
        }, { kind: 'primary', ico: 'plus' })),
      list);
  },
};

// Media picker (Media Library images only) — returns a file name in src/assets/media
function pickMedia(done: (file: string) => void) {
  const files = () => [...new Set([...S.tree.keys(), ...S.uploads.keys()])].filter((p) => p.startsWith(`${P.media}/`) && isImage(p));
  const grid = h('div', { class: 'media-grid compact' });
  const draw = () => grid.replaceChildren(...files().map((p) => h('button', { type: 'button', class: 'tile', onclick: () => { done(p.slice(P.media.length + 1)); m.close(); } }, h('img', { src: thumb(p), alt: '', loading: 'lazy' }), h('span', { class: 'tile-name' }, p.split('/').pop()!))),
    files().length ? null : h('p', { class: 'muted' }, 'No images in the library yet — upload one.'));
  const m = modal('Choose an image', h('div', { class: 'stack' }, dropZone('Upload to the Media Library', async (fs) => { await uploadMedia(fs); draw(); }), grid), [], { wide: true });
  draw();
}
async function uploadMedia(files: File[], keepOriginal = false) {
  let n = 0;
  for (const f of files) {
    try {
      const u = await processImage(f, { minEdge: 200, keepOriginal });
      const base = slug(f.name.replace(/\.\w+$/, '')).slice(0, 32);
      let name = `${base}.${u.ext}`;
      for (let i = 2; S.tree.has(mediaPath(name)) || S.uploads.has(mediaPath(name)) || S.toDelete.has(mediaPath(name)); i++) name = `${base}-${i}.${u.ext}`;
      S.uploads.set(mediaPath(name), u); n++;
    } catch (e) { toast((e as Error).message, 'err'); }
  }
  if (n) { touched(); toast(`${n} image${n > 1 ? 's' : ''} added — published with your next Publish.`, 'ok'); }
}

// ================================================================================================
// PROJECTS
// ================================================================================================
const ui = { view: 'grid' as 'grid' | 'list', q: '', cat: '', status: '', sort: 'order' };
const featuredOf = (id: string) => (S.portfolio.featured ?? []).flatMap((g) => g.items.filter((it) => it.project === id).map((it) => ({ g, it })));
export const coverPath = (id: string) => {
  const p = S.portfolio.projects[id];
  if (!p) return '';
  const f = featuredOf(id)[0]?.it;
  const file = f?.cover ?? f?.boards[0] ?? p.boards[0] ?? (p.videos ?? []).find((v) => v.thumb)?.thumb;
  return file ? boardPath(p.folder, file) : '';
};
function newProjectId(chapter: string, name: string) {
  const taken = (id: string) => !!S.portfolio.projects[id] || Object.values(S.portfolio.projects).some((p) => p.folder === id) || reserved().has(id) || [...S.tree.keys()].some((k) => k.startsWith(`${P.assets}/${id}/`));
  let id = `${chapter}-${slug(name)}`;
  for (let n = 2; taken(id); n++) id = `${chapter}-${slug(name)}-${n}`;
  return id;
}
const projectMenu = (id: string) => {
  const p = S.portfolio.projects[id]!;
  return menu([
    { label: 'Edit project', ico: 'edit', run: () => editProject(id) },
    { label: 'Preview on the website', ico: 'eye', run: () => openPreview({ project: id }) },
    { label: p.hidden ? 'Show on website' : 'Hide from website', ico: p.hidden ? 'eye' : 'eyeOff', run: () => { if (p.hidden) delete p.hidden; else p.hidden = true; touched(); router.rerender(); } },
    { label: 'Duplicate', ico: 'copy', run: () => duplicateProject(id) },
    '-',
    { label: 'Delete project…', ico: 'trash', danger: true, run: () => deleteProject(id) },
  ], { label: `More actions for ${projectName(p, id)}` });
};

export const projects: View = {
  title: 'Projects', lede: 'Every project on the website: details, images, videos, visibility and order.', width: 'wide',
  render(root) {
    const all = S.portfolio.chapters.flatMap((c) => c.projects.map((id) => ({ id, c })));
    const q = ui.q.trim().toLowerCase();
    const rec = new Map(recent.list().map((r) => [r.id, r.at]));
    const shown = all.filter(({ id, c }) => {
      const p = S.portfolio.projects[id];
      if (!p) return false;
      if (ui.cat && c.id !== ui.cat) return false;
      if (ui.status === 'visible' && p.hidden) return false;
      if (ui.status === 'hidden' && !p.hidden) return false;
      if (ui.status === 'featured' && !featuredOf(id).length) return false;
      return !q || [p.client, p.title, p.country, p.services, id].some((x) => x?.toLowerCase().includes(q));
    });
    const name = (id: string) => projectName(S.portfolio.projects[id], id).toLowerCase();
    if (ui.sort === 'name') shown.sort((x, y) => name(x.id).localeCompare(name(y.id)));
    if (ui.sort === 'images') shown.sort((x, y) => S.portfolio.projects[y.id]!.boards.length - S.portfolio.projects[x.id]!.boards.length);
    if (ui.sort === 'recent') shown.sort((x, y) => (rec.get(y.id) ?? 0) - (rec.get(x.id) ?? 0));
    const canSort = !!ui.cat && !q && !ui.status && ui.sort === 'order';
    const search = h('input', { class: 'input search', type: 'search', placeholder: 'Search name, country, service…', value: ui.q, 'aria-label': 'Search projects' });
    let tmr = 0;
    search.addEventListener('input', () => { clearTimeout(tmr); tmr = window.setTimeout(() => { ui.q = search.value; router.rerender(); setTimeout(() => { const s = document.querySelector<HTMLInputElement>('.search'); s?.focus(); s?.setSelectionRange(s.value.length, s.value.length); }); }, 180); });
    const counts = { visible: all.filter(({ id }) => S.portfolio.projects[id] && !S.portfolio.projects[id]!.hidden).length, hidden: all.filter(({ id }) => S.portfolio.projects[id]?.hidden).length, featured: all.filter(({ id }) => featuredOf(id).length).length };
    const bar = h('div', { class: 'filters' },
      h('div', { class: 'toolbar' }, h('span', { class: 'search-wrap search-wide' }, icon('search', 16), search), h('span', { class: 'grow' }),
        btn('New project', () => newProject(), { kind: 'primary', ico: 'plus' })),
      h('div', { class: 'toolbar' },
        select(ui.cat, [['', 'All categories'], ...S.portfolio.chapters.map((c): [string, string] => [c.id, `${c.title} (${c.projects.length})`])], (v) => { ui.cat = v; router.rerender(); }),
        seg(ui.status, [['', `All ${all.length}`], ['visible', `Visible ${counts.visible}`], ['hidden', `Hidden ${counts.hidden}`], ['featured', `Selected ${counts.featured}`]], (v) => { ui.status = v; router.rerender(); }, 'Status'),
        h('span', { class: 'grow' }),
        h('label', { class: 'sort-wrap' }, icon('sort', 16), h('span', { class: 'visually-hidden' }, 'Sort by'), select(ui.sort, [['order', 'Website order'], ['name', 'Name A–Z'], ['images', 'Most images'], ['recent', 'Recently opened']], (v) => { ui.sort = v; router.rerender(); })),
        seg(ui.view, [['grid', 'Grid view', 'grid'], ['list', 'List view', 'list']], (v) => { ui.view = v; router.rerender(); }, 'Layout')));
    const list = h(ui.view === 'grid' ? 'div' : 'ol', { class: ui.view === 'grid' ? 'pgrid is-grid' : 'ptable' });
    if (ui.view === 'list' && shown.length) list.append(h('li', { class: 'ptable-head', 'aria-hidden': 'true' }, h('span'), h('span', null, 'Project'), h('span', null, 'Category'), h('span', null, 'Country'), h('span', null, 'Images'), h('span', null, 'Status'), h('span')));
    for (const { id, c } of shown) {
      const p = S.portfolio.projects[id]!;
      const cover = coverPath(id);
      const feat = featuredOf(id).length > 0;
      const nImg = `${p.boards.length} image${p.boards.length === 1 ? '' : 's'}${(p.videos ?? []).length ? ` · ${p.videos!.length} video${p.videos!.length > 1 ? 's' : ''}` : ''}`;
      const status = h('span', { class: 'badges' }, p.hidden ? pill('Hidden', 'muted', 'eyeOff') : pill('Visible', 'ok'), feat ? pill('Selected', 'accent', 'star') : null);
      const eye = btn(p.hidden ? 'Show on website' : 'Hide from website', () => { if (p.hidden) delete p.hidden; else p.hidden = true; touched(); router.rerender(); }, { ico: p.hidden ? 'eyeOff' : 'eye', iconOnly: true, kind: 'quiet', small: true });
      if (ui.view === 'grid') {
        list.append(h('article', { class: `pcard${p.hidden ? ' is-hidden' : ''}`, 'data-sort': '', tabindex: '0' },
          h('button', { type: 'button', class: 'pcard-img', onclick: () => editProject(id), 'aria-label': `Edit ${projectName(p, id)}` },
            cover ? h('img', { src: thumb(cover), alt: '', loading: 'lazy' }) : icon('image', 28),
            h('span', { class: 'pcard-flags' }, p.hidden ? h('span', { class: 'flag flag-hidden' }, icon('eyeOff', 12), 'Hidden') : null, feat ? h('span', { class: 'flag flag-star' }, icon('star', 12), 'Selected') : null),
            canSort ? h('span', { class: 'handle on-img', title: 'Drag to reorder' }, icon('drag')) : null),
          h('div', { class: 'pcard-body' },
            h('div', { class: 'pcard-text' }, h('strong', { class: 'pcard-name' }, projectName(p, id)), h('span', { class: 'pcard-meta' }, [ui.cat ? '' : c.title, p.country].filter(Boolean).join(' · ')), h('span', { class: 'pcard-meta faint' }, nImg)),
            h('div', { class: 'pcard-actions' }, eye, projectMenu(id)))));
      } else {
        list.append(h('li', { class: `prow${p.hidden ? ' is-hidden' : ''}`, 'data-sort': '', tabindex: '0' },
          canSort ? h('span', { class: 'handle' }, icon('drag')) : h('span'),
          h('button', { type: 'button', class: 'prow-name', onclick: () => editProject(id) }, h('span', { class: 'row-thumb' }, cover ? h('img', { src: thumb(cover), alt: '', loading: 'lazy' }) : icon('image')), h('strong', null, projectName(p, id))),
          h('span', { class: 'muted' }, c.title), h('span', { class: 'muted' }, p.country ?? '—'), h('span', { class: 'muted tnum' }, nImg), status,
          h('span', { class: 'prow-actions' }, btn('Edit', () => editProject(id), { ico: 'edit', small: true }), eye, projectMenu(id))));
      }
    }
    if (canSort) sortable(list, (a, b) => {
      const ch = S.portfolio.chapters.find((x) => x.id === ui.cat)!;
      const ids = shown.map((x) => x.id);
      const [fromId, toId] = [ids[a]!, ids[b]!];
      move(ch.projects, ch.projects.indexOf(fromId), ch.projects.indexOf(toId));
      touched(); router.rerender();
    }, { handle: ui.view === 'grid' ? '.handle' : undefined, item: ui.view === 'grid' ? undefined : ':scope > .prow' });
    root.append(bar,
      h('p', { class: 'muted small' }, `${shown.length} of ${all.length} projects`, canSort ? ' · drag to reorder' : ui.sort !== 'order' ? ' · sorted view (choose “Website order” to reorder)' : ui.cat ? '' : ' · choose a category to reorder by dragging'),
      shown.length ? list : empty('No projects match', 'Change the search or filters, or add a new project.', btn('Clear filters', () => { ui.q = ''; ui.cat = ''; ui.status = ''; router.rerender(); }, { small: true })));
  },
};

export async function newProject() {
  let name = '', chapter = ui.cat || S.portfolio.chapters[0]!.id;
  const m = modal('New project', h('div', { class: 'form' },
    field('Client or project name', input('', (v) => { name = v; }, { placeholder: 'e.g. Mzuri Organics' })),
    field('Category', select(chapter, S.portfolio.chapters.map((c) => [c.id, c.title]), (v) => { chapter = v; }))),
  [btn('Cancel', () => m.close(), { kind: 'quiet' }), btn('Create project', () => {
    if (!name.trim()) { toast('Enter a name.', 'err'); return; }
    const id = newProjectId(chapter, name);
    S.portfolio.projects[id] = { client: name.trim(), title: null, country: null, services: null, folder: id, boards: [] };
    S.portfolio.chapters.find((c) => c.id === chapter)!.projects.push(id);
    touched(); m.close(); router.rerender(); editProject(id, true);
  }, { kind: 'primary', ico: 'plus' })]);
  (m.el.querySelector('input') as HTMLInputElement).focus();
}
function duplicateProject(id: string) {
  const p = S.portfolio.projects[id]!, ch = chapterOf(id)!;
  const nid = newProjectId(ch.id, `${p.client ?? p.title ?? 'project'} copy`);
  const c: Project = { ...clone(p), folder: nid, hidden: true, client: p.client ? `${p.client} (copy)` : p.client, title: p.client ? p.title : `${p.title ?? 'Project'} (copy)` };
  for (const f of [...p.boards, ...(p.videos ?? []).flatMap((v) => (v.thumb ? [v.thumb] : []))]) {
    const from = boardPath(p.folder, f);
    const up = S.uploads.get(from);
    if (up) S.uploads.set(boardPath(nid, f), { ...up, url: URL.createObjectURL(up.blob) }); else S.copies.set(boardPath(nid, f), S.copies.get(from) ?? from);
  }
  S.portfolio.projects[nid] = c;
  ch.projects.splice(ch.projects.indexOf(id) + 1, 0, nid);
  touched(); router.rerender();
  toast('Duplicated as a hidden project — edit it, then show it.', 'ok');
}
async function deleteProject(id: string) {
  const p = S.portfolio.projects[id]!;
  if (!(await confirmBox(`Delete “${projectName(p, id)}”?`, 'The project, its Selected Work entries and its images are removed when you publish. You can bring it back from Version History. To keep it but take it off the website, hide it instead.', { action: 'Delete project', danger: true, typeToConfirm: 'DELETE' }))) return;
  for (const c of S.portfolio.chapters) c.projects = c.projects.filter((x) => x !== id);
  for (const g of S.portfolio.featured ?? []) g.items = g.items.filter((it) => it.project !== id);
  for (const f of [...p.boards, ...(p.videos ?? []).flatMap((v) => (v.thumb ? [v.thumb] : []))]) dropFile(boardPath(p.folder, f));
  delete S.portfolio.projects[id];
  touched(); router.rerender(); toast('Project deleted from the draft.', 'ok');
}
// Keep Selected Work entries consistent after the project's images/videos changed (swap: old → new file)
function syncFeatured(id: string, swap = new Map<string, string>()) {
  const p = S.portfolio.projects[id]!;
  const vids = (p.videos ?? []).map((v) => v.id);
  for (const { it } of featuredOf(id)) {
    it.boards = [...new Set(it.boards.map((b) => swap.get(b) ?? b).filter((b) => p.boards.includes(b)))];
    if (it.cover) { const c = swap.get(it.cover) ?? it.cover; if (p.boards.includes(c) || (p.videos ?? []).some((v) => v.thumb === c)) it.cover = c; else delete it.cover; }
    const v = (it.videos ?? []).filter((x) => vids.includes(x));
    for (const [vid, file] of Object.entries(it.covers ?? {})) if (!v.includes(vid)) { dropFile(boardPath(p.folder, file)); delete it.covers![vid]; }
    if (!it.boards.length && !v.length) { if (p.boards.length) it.boards = [p.boards[0]!]; else if (vids.length) v.push(vids[0]!); }
    if (v.length) it.videos = v; else delete it.videos;
    if (it.covers && !Object.keys(it.covers).length) delete it.covers;
  }
}

export function editProject(id: string, isNew = false) {
  const p = S.portfolio.projects[id]!;
  recent.add(id);
  const body = h('div', { class: 'form' });
  // ---- Details
  const details = h('section', { class: 'panel' }, h('h3', { class: 'sub' }, 'Details'),
    h('div', { class: 'row-2' },
      field('Client', input(p.client ?? '', (v) => { p.client = v.trim() || null; touched(); }), 'Brand or client name, shown as written in both languages'),
      field('Project title', input(p.title ?? '', (v) => { p.title = v.trim() || null; touched(); }), 'Optional, e.g. “Brand imagery”')),
    h('div', { class: 'row-2' },
      field('Country', input(p.country ?? '', (v) => { p.country = v.trim() || null; touched(); }, { placeholder: 'e.g. Kenya' }), 'French name comes from Translations › Countries'),
      field('Category', select(chapterOf(id)?.id ?? '', S.portfolio.chapters.map((c) => [c.id, c.title]), (v) => {
        const from = chapterOf(id)!; from.projects = from.projects.filter((x) => x !== id);
        S.portfolio.chapters.find((c) => c.id === v)!.projects.push(id); touched(); toast('Moved to the end of the new category.');
      }))),
    field('Services', input(p.services ?? '', (v) => { p.services = v.trim() || null; touched(); }, { placeholder: 'Brand Identity · Logo Design' }), 'Separate with “ · ”. Known services are translated automatically.'),
    toggle(!p.hidden, 'Visible on the website', (on) => { if (on) delete p.hidden; else p.hidden = true; touched(); }));
  // ---- Images
  const imgs = h('section', { class: 'panel' });
  const drawImgs = () => {
    const grid = h('ol', { class: 'boards is-grid' });
    p.boards.forEach((b, i) => grid.append(h('li', { class: 'board', 'data-sort': '', tabindex: '0', 'aria-label': `Image ${i + 1} — Alt+arrow keys to reorder` },
      h('img', { src: thumb(boardPath(p.folder, b)), alt: `Image ${i + 1}`, loading: 'lazy' }),
      h('span', { class: 'board-num' }, i === 0 ? 'Cover' : String(i + 1)),
      h('div', { class: 'board-actions' },
        i ? btn('Set as cover (first image)', () => { move(p.boards, i, 0); for (const { it } of featuredOf(id)) if (it.cover && p.boards.includes(it.cover)) it.cover = b; touched(); drawImgs(); }, { ico: 'star', iconOnly: true, small: true }) : null,
        btn('Replace image', () => pickFiles(false, async ([f]) => {
          if (!f) return;
          try {
            const u = await processImage(f);
            const name = freshName(`${P.assets}/${p.folder}`, 'd', u.ext);
            S.uploads.set(boardPath(p.folder, name), u);
            p.boards[i] = name; dropFile(boardPath(p.folder, b)); syncFeatured(id, new Map([[b, name]])); touched(); drawImgs();
          } catch (e) { toast((e as Error).message, 'err'); }
        }), { ico: 'refresh', iconOnly: true, small: true }),
        btn('Remove image', async () => {
          if (!(await confirmBox('Remove this image?', 'It is removed from the project (and from Selected Work). The file is deleted from GitHub after the next publish is live.', { action: 'Remove', danger: true }))) return;
          p.boards.splice(i, 1); dropFile(boardPath(p.folder, b)); syncFeatured(id); touched(); drawImgs();
        }, { ico: 'trash', iconOnly: true, small: true })))));
    sortable(grid, (a, c) => { move(p.boards, a, c); touched(); drawImgs(); });
    imgs.replaceChildren(h('div', { class: 'panel-head' }, h('h3', { class: 'sub' }, `Images (${p.boards.length}/${MAX_BOARDS})`), h('span', { class: 'muted small' }, 'Drag to reorder · the first image is the cover')),
      grid, p.boards.length < MAX_BOARDS ? dropZone('Add images — drop files here or click', (fs) => addBoards(fs)) : null);
  };
  const addBoards = async (fs: File[]) => {
    const room = MAX_BOARDS - p.boards.length;
    if (fs.length > room) toast(`Only ${room} more image${room === 1 ? '' : 's'} fit (maximum ${MAX_BOARDS}).`, 'err');
    const hashes = new Set(p.boards.map((b) => S.uploads.get(boardPath(p.folder, b))?.hash).filter(Boolean));
    for (const f of fs.slice(0, room)) {
      try {
        const u = await processImage(f);
        if (hashes.has(u.hash)) { URL.revokeObjectURL(u.url); toast(`${f.name} is already in this project.`, 'err'); continue; }
        const name = freshName(`${P.assets}/${p.folder}`, 'd', u.ext);
        S.uploads.set(boardPath(p.folder, name), u); p.boards.push(name); hashes.add(u.hash);
      } catch (e) { toast((e as Error).message, 'err'); }
    }
    touched(); drawImgs();
  };
  drawImgs();
  // ---- Videos (Google Drive links)
  const vids = h('section', { class: 'panel' });
  const drawVids = () => {
    const list = (p.videos ??= []);
    vids.replaceChildren(h('div', { class: 'panel-head' }, h('h3', { class: 'sub' }, `Videos (${list.length})`), h('span', { class: 'muted small' }, 'Google Drive links shared as “Anyone with the link”')),
      ...list.map((v, i) => h('div', { class: 'card-row video-row' },
        h('span', { class: 'row-thumb' }, v.thumb ? h('img', { src: thumb(boardPath(p.folder, v.thumb)), alt: '' }) : icon('video')),
        h('div', { class: 'stack grow' },
          field('Google Drive link', input(v.url, (x) => { v.url = x.trim(); touched(); }, { placeholder: 'https://drive.google.com/file/d/…/view' }), driveId(v.url) ? undefined : 'Not a valid Google Drive file link yet'),
          h('div', { class: 'row-3' }, field('Title', input(v.title ?? '', (x) => { v.title = x.trim() || null; touched(); })), field('Frame', select(v.ratio, RATIOS.map((r) => [r, r]), (x) => { v.ratio = x as Ratio; touched(); })))),
        h('div', { class: 'row-actions col' },
          btn('Upload thumbnail', () => pickFiles(false, async ([f]) => {
            if (!f) return;
            try { const u = await processImage(f, { maxEdge: 1920, minEdge: 300 }); const name = freshName(`${P.assets}/${p.folder}`, 'v', u.ext); S.uploads.set(boardPath(p.folder, name), u); if (v.thumb) dropFile(boardPath(p.folder, v.thumb)); v.thumb = name; touched(); drawVids(); } catch (e) { toast((e as Error).message, 'err'); }
          }), { ico: 'image', iconOnly: true, small: true }),
          btn('Move up', () => { if (i) { move(list, i, i - 1); touched(); drawVids(); } }, { ico: 'up', iconOnly: true, small: true, kind: 'quiet', disabled: !i }),
          btn('Remove video', () => { if (v.thumb) dropFile(boardPath(p.folder, v.thumb)); list.splice(i, 1); if (!list.length) delete p.videos; syncFeatured(id); touched(); drawVids(); }, { ico: 'trash', iconOnly: true, small: true, kind: 'quiet' })))),
      btn('Add video', () => { let n = list.length + 1; while (list.some((x) => x.id === `v${n}`)) n++; list.push({ id: `v${n}`, url: '', title: null, ratio: '16:9', thumb: null } as Video); touched(); drawVids(); }, { ico: 'plus', small: true }));
  };
  drawVids();
  // ---- Selected Work
  const feat = h('section', { class: 'panel' });
  const drawFeat = () => {
    const entries = featuredOf(id);
    const groups = S.portfolio.featured ?? [];
    feat.replaceChildren(h('h3', { class: 'sub' }, 'Selected Work'),
      entries.length ? null : h('p', { class: 'muted' }, 'Not featured.'),
      ...entries.map(({ g, it }) => h('div', { class: 'card-row' }, h('div', { class: 'row-main' }, h('strong', null, g.title), h('span', { class: 'muted small' }, `${it.boards.length} image${it.boards.length === 1 ? '' : 's'}${(it.videos ?? []).length ? `, ${it.videos!.length} video` : ''} shown${it.hidden ? ' · hidden in the showcase' : ''}`)),
        btn('Choose images', () => featuredItemEditor(g, it, drawFeat), { small: true, ico: 'image' }),
        btn('Remove from Selected Work', () => { g.items = g.items.filter((x) => x !== it); touched(); drawFeat(); }, { small: true, kind: 'quiet', ico: 'x', iconOnly: true }))),
      groups.length ? h('div', { class: 'inline' }, select('', [['', 'Add to a Selected Work group…'], ...groups.filter((g) => !g.items.some((x) => x.project === id)).map((g): [string, string] => [g.id, `${g.title} (${g.items.length}/${MAX_FEATURED})`])], (gid) => {
        const g = groups.find((x) => x.id === gid);
        if (!g) return;
        if (g.items.length >= MAX_FEATURED) { toast(`“${g.title}” is full (${MAX_FEATURED}).`, 'err'); drawFeat(); return; }
        if (!p.boards.length && !(p.videos ?? []).length) { toast('Add an image or video first.', 'err'); drawFeat(); return; }
        g.items.push(p.boards.length ? { project: id, boards: [p.boards[0]!] } : { project: id, boards: [], videos: [p.videos![0]!.id] }); touched(); drawFeat();
      })) : null);
  };
  drawFeat();
  // ---- Colour
  const col = h('section', { class: 'panel' });
  const c = p.color ?? { brand: '#777773', bg: '#e9e7e0' };
  col.append(h('h3', { class: 'sub' }, 'Colour'), h('p', { class: 'muted small' }, 'Used for showcase backgrounds. Detected from the artwork; a colour you set here is kept.'),
    h('div', { class: 'row-3' },
      field('Brand colour', input(c.brand, (v) => { p.color = { ...(p.color ?? c), brand: v, source: 'manual' }; touched(); }, { type: 'color' })),
      field('Background tint', input(c.bg, (v) => { p.color = { ...(p.color ?? c), bg: v, source: 'manual' }; touched(); }, { type: 'color' })),
      h('div', { class: 'swatch', style: `background:${c.bg};color:${c.brand}` }, 'Aa')));
  const jump = h('nav', { class: 'jump', 'aria-label': 'Jump to' }, ...([['Details', details], ['Images', imgs], ['Videos', vids], ['Selected Work', feat], ['Colour', col]] as [string, HTMLElement][]).map(([l, el]) => h('button', { type: 'button', class: 'jump-link', onclick: () => el.scrollIntoView({ behavior: 'smooth', block: 'start' }) }, l)));
  body.append(jump, details, imgs, vids, feat, col);
  drawerWithGuard(isNew ? 'New project' : `Edit — ${projectName(p, id)}`, body, [btn('Preview', () => openPreview({ project: id }), { ico: 'eye' })]);
}
function pickFiles(multiple: boolean, done: (f: File[]) => void) {
  const i = h('input', { type: 'file', accept: 'image/jpeg,image/png,image/webp', multiple, onchange: () => done([...(i.files ?? [])]) });
  i.click();
}
// Which images/videos of a project Selected Work shows, and its cover
function featuredItemEditor(g: Group, it: Item, after: () => void) {
  const p = S.portfolio.projects[it.project]!;
  const body = h('div', { class: 'stack' });
  const draw = () => body.replaceChildren(
    h('p', { class: 'muted' }, 'Tick the images shown in Selected Work, in this order. The cover is what the showcase displays.'),
    h('div', { class: 'media-grid compact' }, ...p.boards.map((b) => {
      const on = it.boards.includes(b);
      return h('button', { type: 'button', class: `tile${on ? ' is-on' : ''}`, 'aria-pressed': String(on), onclick: () => { it.boards = on ? it.boards.filter((x) => x !== b) : [...it.boards, b]; touched(); draw(); } },
        h('img', { src: thumb(boardPath(p.folder, b)), alt: '' }), on ? h('span', { class: 'tile-check' }, String(it.boards.indexOf(b) + 1)) : null, it.cover === b ? h('span', { class: 'tile-tag' }, 'Cover') : null);
    })),
    field('Cover', select(it.cover ?? '', [['', 'First ticked image'], ...p.boards.map((b, i): [string, string] => [b, `Image ${i + 1}`]), ...(p.videos ?? []).filter((v) => v.thumb).map((v): [string, string] => [v.thumb!, `Video thumbnail — ${v.title ?? v.id}`])], (v) => { if (v) it.cover = v; else delete it.cover; touched(); draw(); })),
    (p.videos ?? []).length ? h('div', { class: 'stack' }, h('span', { class: 'label' }, 'Videos'), ...(p.videos ?? []).map((v) => toggle((it.videos ?? []).includes(v.id), v.title ?? v.url, (on) => { const l = (it.videos ?? []).filter((x) => x !== v.id); if (on) l.push(v.id); if (l.length) it.videos = l; else delete it.videos; touched(); }))) : null,
    toggle(!it.hidden, 'Shown in the showcase', (on) => { if (on) delete it.hidden; else it.hidden = true; touched(); }));
  draw();
  const m = modal(`${projectName(p, it.project)} — ${g.title}`, body, [btn('Done', () => { if (!it.boards.length && !(it.videos ?? []).length) { toast('Select at least one image or video.', 'err'); return; } m.close(); }, { kind: 'primary' })], { wide: true, onClose: after });
}

// ================================================================================================
// CATEGORIES
// ================================================================================================
export const categories: View = {
  title: 'Categories', lede: 'Portfolio chapters: names in both languages, menu labels, deliverables, order and visibility.',
  render(root) {
    const i = S.site.i18n;
    const list = h('ol', { class: 'rows' });
    S.portfolio.chapters.forEach((c, n) => {
      const visible = c.projects.filter((id) => S.portfolio.projects[id] && !S.portfolio.projects[id]!.hidden).length;
      list.append(h('li', { class: `row${c.hidden ? ' is-off' : ''}`, 'data-sort': '', tabindex: '0' },
        h('span', { class: 'handle' }, icon('drag')),
        h('span', { class: 'row-num' }, String(n + 1).padStart(2, '0')),
        h('div', { class: 'row-main' }, h('strong', null, c.title), h('span', { class: 'muted' }, `${i.chapterFr[c.id] || '— no French title'} · ${c.projects.length} project${c.projects.length === 1 ? '' : 's'} (${visible} visible)`)),
        h('div', { class: 'row-actions' },
          toggle(!c.hidden, c.hidden ? 'Hidden' : 'Visible', (on) => { if (on) delete c.hidden; else c.hidden = true; touched(); router.rerender(); }),
          btn('Edit', () => editCategory(c.id), { ico: 'edit', small: true }),
          btn('View projects', () => { ui.cat = c.id; router.go('projects'); }, { ico: 'projects', iconOnly: true, small: true, kind: 'quiet' }),
          btn('Delete', () => deleteCategory(c.id), { ico: 'trash', iconOnly: true, small: true, kind: 'quiet' }))));
    });
    sortable(list, (a, b) => { move(S.portfolio.chapters, a, b); touched(); router.rerender(); });
    root.append(h('div', { class: 'toolbar' }, h('p', { class: 'muted' }, 'Drag to reorder. Numbers on the website follow the visible categories.'), h('span', { class: 'grow' }),
      btn('Add category', () => {
        let title = '';
        const m = modal('Add a category', field('Name (English)', input('', (v) => { title = v; })), [btn('Cancel', () => m.close(), { kind: 'quiet' }), btn('Add', () => {
          if (!title.trim()) return;
          let id = slug(title).split('-').slice(0, 2).join('-'), k = 2;
          while (S.portfolio.chapters.some((c) => c.id === id)) id = `${slug(title)}-${k++}`;
          S.portfolio.chapters.push({ id, title: title.trim(), projects: [] });
          S.site.i18n.deliverables.en[id] = []; S.site.i18n.deliverables.fr[id] = [];
          touched(); m.close(); router.rerender(); editCategory(id);
        }, { kind: 'primary' })]);
      }, { kind: 'primary', ico: 'plus' })), list);
  },
};
function editCategory(id: string) {
  const c = S.portfolio.chapters.find((x) => x.id === id)!;
  const i = S.site.i18n;
  const tr = (m: Record<string, string>, v: string) => { if (v.trim()) m[id] = v; else delete m[id]; touched(); };
  const list = (lang: 'en' | 'fr') => (i.deliverables[lang][id] ?? []).join('\n');
  const body = h('div', { class: 'form' },
    bilingual('Name', c.title, i.chapterFr[id] ?? '', (lg, v) => { if (lg === 'en') { c.title = v; touched(); } else tr(i.chapterFr, v); }),
    bilingual('Short label (category bar)', i.navShort.en[id] ?? '', i.navShort.fr[id] ?? '', (lg, v) => tr(i.navShort[lg], v), { hint: 'Empty = the full name' }),
    bilingual('Deliverables (one per line)', list('en'), list('fr'), (lg, v) => { i.deliverables[lg][id] = v.split('\n').map((x) => x.trim()).filter(Boolean); touched(); }, { multiline: true, rows: 6 }),
    h('p', { class: 'muted small' }, `Id: ${id} (permanent, used in links: #work-${id})`));
  drawerWithGuard(`Category — ${c.title}`, body);
}
async function deleteCategory(id: string) {
  const c = S.portfolio.chapters.find((x) => x.id === id)!;
  const others = S.portfolio.chapters.filter((x) => x.id !== id);
  if (!others.length) { toast('The last category cannot be deleted.', 'err'); return; }
  let target = others[0]!.id;
  const n = c.projects.length;
  const body = h('div', { class: 'stack' }, h('p', null, n ? `“${c.title}” contains ${n} project${n > 1 ? 's' : ''}. They are moved, never deleted:` : `“${c.title}” is empty.`),
    n ? field('Move its projects to', select(target, others.map((x) => [x.id, x.title]), (v) => { target = v; })) : null);
  const m = modal('Delete category', body, [btn('Cancel', () => m.close(), { kind: 'quiet' }), btn(n ? 'Move projects & delete' : 'Delete category', () => {
    const to = S.portfolio.chapters.find((x) => x.id === target)!;
    to.projects.push(...c.projects);
    for (const g of S.portfolio.featured ?? []) { if (g.chapter === id) g.chapter = target; g.chapters = g.chapters.filter((x) => x !== id); if (!g.chapters.length) g.chapters = [g.chapter]; }
    S.portfolio.chapters = others;
    for (const s of S.site.showcases) s.chapters = s.chapters.filter((x) => x !== id);
    touched(); m.close(); router.rerender(); toast(n ? `Projects moved to “${to.title}”; category deleted.` : 'Category deleted.', 'ok');
  }, { kind: 'danger', ico: 'trash' })]);
}

// ================================================================================================
// SELECTED WORK
// ================================================================================================
export const selected: View = {
  title: 'Selected Work', lede: 'The two showcases at the top of the portfolio: which projects, which images, in what order.', width: 'wide',
  render(root) {
    const sw = S.site.showcases, first = (sw[0] ??= { key: 'brand', chapters: [] });
    const en = S.site.ui.en.selected as Record<string, string>, fr = S.site.ui.fr.selected as Record<string, string>;
    root.append(h('section', { class: 'panel' }, h('h3', { class: 'sub' }, 'Showcases'),
      h('p', { class: 'muted small' }, 'Featured projects from the ticked categories go to Showcase 01; all others to Showcase 02.'),
      h('div', { class: 'row-2' },
        h('div', { class: 'stack' }, bilingual('Showcase 01 title', en.show1 ?? '', fr.show1 ?? '', (lg, v) => { ((lg === 'en' ? en : fr)).show1 = v; touched(); }),
          h('div', { class: 'chips' }, ...S.portfolio.chapters.map((c) => toggle(first.chapters.includes(c.id), c.title, (on) => { first.chapters = on ? [...first.chapters, c.id] : first.chapters.filter((x) => x !== c.id); touched(); })))),
        bilingual('Showcase 02 title', en.show2 ?? '', fr.show2 ?? '', (lg, v) => { ((lg === 'en' ? en : fr)).show2 = v; touched(); }))));
    const groups = (S.portfolio.featured ??= []);
    for (const g of groups) {
      const items = h('ol', { class: 'fgrid is-grid' });
      g.items.forEach((it, n) => {
        const p = S.portfolio.projects[it.project];
        if (!p) return;
        const cover = it.cover ?? it.boards[0];
        const off = it.hidden || p.hidden;
        items.append(h('li', { class: `ftile${off ? ' is-hidden' : ''}`, 'data-sort': '', tabindex: '0', 'aria-label': `${projectName(p, it.project)} — Alt+arrow keys to reorder` },
          h('button', { type: 'button', class: 'ftile-img', onclick: () => featuredItemEditor(g, it, () => router.rerender()), 'aria-label': `Choose images for ${projectName(p, it.project)}` },
            cover ? h('img', { src: thumb(boardPath(p.folder, cover)), alt: '', loading: 'lazy' }) : icon('video'),
            h('span', { class: 'ftile-num tnum' }, String(n + 1)),
            off ? h('span', { class: 'pcard-flags' }, h('span', { class: 'flag flag-hidden' }, icon('eyeOff', 12), p.hidden ? 'Project hidden' : 'Hidden here')) : null),
          h('div', { class: 'ftile-body' },
            h('div', { class: 'pcard-text' }, h('strong', { class: 'pcard-name' }, projectName(p, it.project)), h('span', { class: 'pcard-meta faint' }, `${it.boards.length} image${it.boards.length === 1 ? '' : 's'}${(it.videos ?? []).length ? ` · ${it.videos!.length} video` : ''}`)),
            h('div', { class: 'pcard-actions' },
              btn(it.hidden ? 'Show in showcase' : 'Hide in showcase', () => { if (it.hidden) delete it.hidden; else it.hidden = true; touched(); router.rerender(); }, { ico: it.hidden ? 'eyeOff' : 'eye', iconOnly: true, small: true, kind: 'quiet' }),
              menu([
                { label: 'Choose images & cover', ico: 'image', run: () => featuredItemEditor(g, it, () => router.rerender()) },
                { label: 'Edit project', ico: 'edit', run: () => editProject(it.project) },
                { label: 'Move earlier', ico: 'up', run: () => { move(g.items, n, n - 1); touched(); router.rerender(); }, disabled: n === 0 },
                { label: 'Move later', ico: 'down', run: () => { move(g.items, n, n + 1); touched(); router.rerender(); }, disabled: n === g.items.length - 1 },
                '-',
                { label: 'Remove from this group', ico: 'x', danger: true, run: () => { g.items = g.items.filter((x) => x !== it); touched(); router.rerender(); } },
              ] as MenuItem[], { label: `More actions for ${projectName(p, it.project)}` })))));
      });
      sortable(items, (a, b) => { move(g.items, a, b); touched(); router.rerender(); });
      if (g.items.length < MAX_FEATURED) items.append(h('li', { class: 'ftile-add' }, h('button', { type: 'button', onclick: () => addToGroup(g) }, icon('plus', 20), h('span', null, 'Add project'))));
      root.append(h('section', { class: `panel fgroup${g.hidden ? ' is-hidden' : ''}` },
        h('div', { class: 'panel-head' }, h('h3', { class: 'sub' }, g.title), g.hidden ? pill('Hidden on website', 'muted', 'eyeOff') : pill('Visible', 'ok'), h('span', { class: 'muted small tnum' }, `${g.items.length}/${MAX_FEATURED} projects`), h('span', { class: 'grow' }),
          toggle(!g.hidden, 'Show group', (on) => { if (on) delete g.hidden; else g.hidden = true; touched(); router.rerender(); }),
          btn('Rename', () => {
            const m = modal('Group name', bilingual('Name', g.title, S.site.i18n.groupFr[g.id] ?? '', (lg, v) => { if (lg === 'en') g.title = v; else if (v.trim()) S.site.i18n.groupFr[g.id] = v; else delete S.site.i18n.groupFr[g.id]; touched(); }), [btn('Done', () => { m.close(); router.rerender(); }, { kind: 'primary' })]);
          }, { ico: 'edit', small: true })),
        g.items.length ? h('p', { class: 'muted small' }, 'Drag to reorder · click an image to choose which images and cover are shown') : null,
        items));
    }
  },
};
function addToGroup(g: Group) {
  let q = '';
  const list = h('div', { class: 'pick-list' });
  const draw = () => {
    const taken = new Set(g.items.map((x) => x.project));
    const rows = S.portfolio.chapters.flatMap((c) => c.projects.map((id) => ({ id, c }))).filter(({ id }) => {
      const p = S.portfolio.projects[id];
      return p && !taken.has(id) && (!q || projectName(p, id).toLowerCase().includes(q.toLowerCase()));
    });
    list.replaceChildren(...rows.slice(0, 80).map(({ id, c }) => {
      const p = S.portfolio.projects[id]!, cov = coverPath(id);
      return h('button', { type: 'button', class: 'pick', onclick: () => {
        if (!p.boards.length && !(p.videos ?? []).length) { toast('This project has no images or videos.', 'err'); return; }
        g.items.push(p.boards.length ? { project: id, boards: [p.boards[0]!] } : { project: id, boards: [], videos: [p.videos![0]!.id] }); touched(); m.close(); router.rerender();
      } }, h('span', { class: 'row-thumb' }, cov ? h('img', { src: thumb(cov), alt: '' }) : null), h('span', { class: 'row-main' }, h('strong', null, projectName(p, id)), h('span', { class: 'muted small' }, c.title + (p.hidden ? ' · hidden' : ''))));
    }));
  };
  const s = input('', (v) => { q = v; draw(); }, { type: 'search', placeholder: 'Search projects…' });
  const m = modal(`Add to “${g.title}”`, h('div', { class: 'stack' }, s, list), [], { wide: true });
  draw();
  (s as HTMLInputElement).focus();
}

// ================================================================================================
// MEDIA LIBRARY
// ================================================================================================
const mui = { q: '', filter: '', keep: false, sel: '' };
type MFile = { path: string; size: number; kind: 'project' | 'library' | 'website'; owner: string; pending: boolean };
function mediaFiles(): MFile[] {
  const owners = new Map(Object.entries(S.portfolio.projects).map(([id, p]) => [p.folder, projectName(p, id)]));
  const paths = new Set([...S.tree.keys(), ...S.uploads.keys(), ...S.copies.keys(), ...S.restore.keys()]);
  const out: MFile[] = [];
  for (const path of paths) {
    if (!isImage(path)) continue;
    const pending = !S.tree.has(path);
    const size = S.tree.get(path)?.size ?? S.uploads.get(path)?.blob.size ?? 0;
    if (path.startsWith(`${P.assets}/`)) { const folder = path.split('/')[3]!; out.push({ path, size, kind: 'project', owner: owners.get(folder) ?? `${folder} (no project)`, pending }); }
    else if (path.startsWith(`${P.media}/`)) out.push({ path, size, kind: 'library', owner: 'Media Library', pending });
    else if (path.startsWith(`${P.public}/`) && /\.(jpe?g|png|webp)$/i.test(path)) out.push({ path, size, kind: 'website', owner: 'Website (public)', pending });
  }
  return out;
}
export const media: View = {
  title: 'Media Library', lede: 'Every image in the repository, where it is used, and uploads for website sections.', width: 'wide',
  render(root) {
    const used = usage();
    const all = mediaFiles();
    const q = mui.q.toLowerCase();
    const list = all.filter((f) => {
      if (mui.filter === 'used' && !used.has(f.path)) return false;
      if (mui.filter === 'unused' && used.has(f.path)) return false;
      if (['project', 'library', 'website'].includes(mui.filter) && f.kind !== mui.filter) return false;
      return !q || f.path.toLowerCase().includes(q) || f.owner.toLowerCase().includes(q);
    }).sort((a, b) => Number(b.pending) - Number(a.pending) || Number(used.has(b.path)) - Number(used.has(a.path)) || a.owner.localeCompare(b.owner) || a.path.localeCompare(b.path));
    const unused = all.filter((f) => !used.has(f.path) && !S.toDelete.has(f.path));
    const search = h('input', { class: 'input search', type: 'search', placeholder: 'Search file or project…', value: mui.q, 'aria-label': 'Search media' });
    let tmr = 0;
    search.addEventListener('input', () => { clearTimeout(tmr); tmr = window.setTimeout(() => { mui.q = search.value; router.rerender(); setTimeout(() => { const s = document.querySelector<HTMLInputElement>('.search'); s?.focus(); s?.setSelectionRange(s.value.length, s.value.length); }); }, 220); });
    const n = (k: string) => all.filter((f) => f.kind === k).length;
    const aside = h('aside', { class: 'media-aside', 'aria-label': 'Selected image' });
    const tiles = new Map<string, HTMLElement>();
    const choose = (f: MFile | undefined) => {
      mui.sel = f?.path ?? '';
      tiles.forEach((t, k) => { t.classList.toggle('is-on', k === mui.sel); t.setAttribute('aria-pressed', String(k === mui.sel)); });
      aside.replaceChildren(f ? mediaDetail(f) : h('div', { class: 'media-aside-empty' }, h('span', { class: 'empty-ico' }, icon('image', 22)), h('strong', null, 'No image selected'), h('p', { class: 'muted small' }, 'Select an image to see its size, where it is used, and to replace or delete it.')));
    };
    const grid = list.length ? h('div', { class: 'media-grid' }, ...list.slice(0, 400).map((f) => {
      const t = h('button', { type: 'button', class: `tile${S.toDelete.has(f.path) ? ' is-off' : ''}`, 'aria-pressed': 'false', onclick: () => { choose(f); if (matchMedia('(max-width: 1100px)').matches) aside.scrollIntoView({ behavior: 'smooth', block: 'start' }); } },
        h('span', { class: 'tile-img' }, h('img', { src: thumb(f.path), alt: '', loading: 'lazy' })),
        h('span', { class: 'tile-name' }, f.path.split('/').pop()!),
        h('span', { class: 'tile-meta' }, f.owner),
        f.pending ? h('span', { class: 'tile-tag' }, 'New') : S.toDelete.has(f.path) ? h('span', { class: 'tile-tag warn' }, 'Removing') : !used.has(f.path) ? h('span', { class: 'tile-tag muted' }, 'Unused') : null);
      tiles.set(f.path, t);
      return t;
    })) : empty('No files', 'Nothing matches this search.');
    root.append(
      h('div', { class: 'upload-row' }, dropZone('Drop images here to upload them to the library', async (fs) => { await uploadMedia(fs, mui.keep); router.rerender(); }),
        toggle(mui.keep, 'Also keep the original file (stored unmodified in media-originals/, not published on the site)', (on) => { mui.keep = on; })),
      h('div', { class: 'toolbar' }, h('span', { class: 'search-wrap' }, icon('search', 16), search),
        seg(mui.filter, [['', `All ${all.length}`], ['project', `Projects ${n('project')}`], ['library', `Library ${n('library')}`], ['website', `Website ${n('website')}`], ['used', 'In use'], ['unused', `Unused ${unused.length}`]], (v) => { mui.filter = v; router.rerender(); }, 'Filter'),
        h('span', { class: 'grow' }),
        unused.some((f) => f.kind === 'library') ? btn('Remove unused uploads', async () => {
          const lib = unused.filter((f) => f.kind === 'library');
          if (!(await confirmBox(`Remove ${lib.length} unused library image${lib.length > 1 ? 's' : ''}?`, 'They are not used anywhere. They are deleted from GitHub after the next publish is live (Version History can still recover them).', { action: 'Remove', danger: true }))) return;
          lib.forEach((f) => dropFile(f.path)); touched(); router.rerender();
        }, { ico: 'trash', kind: 'quiet' }) : null),
      h('p', { class: 'muted small' }, `${list.length} file${list.length === 1 ? '' : 's'} · uploads are converted to WebP (max 2400 px); the website also generates responsive sizes when it builds.`),
      h('div', { class: 'media-layout' }, h('div', { class: 'stack' }, grid, list.length > 400 ? h('p', { class: 'muted small' }, `Showing 400 of ${list.length} — narrow the search.`) : null), aside));
    choose(list.find((f) => f.path === mui.sel));
  },
};
function mediaDetail(f: MFile) {
  const used = usage().get(f.path) ?? [];
  const dims = h('span', null, '…');
  const img = h('img', { src: thumb(f.path, true), alt: '', class: 'detail-img', onload: () => { dims.textContent = `${img.naturalWidth} × ${img.naturalHeight}px (preview)`; } });
  return h('div', { class: 'stack media-detail' }, img,
    h('div', null, h('strong', { class: 'detail-name' }, f.path.split('/').pop()!), h('div', { class: 'badges' }, f.pending ? pill('New · unpublished', 'info') : null, S.toDelete.has(f.path) ? pill('Removed after next publish', 'warn') : used.length ? pill(`Used in ${used.length} place${used.length > 1 ? 's' : ''}`, 'ok') : pill('Unused', 'muted'))),
    h('dl', { class: 'meta-list' },
      h('dt', null, 'Size'), h('dd', null, f.size ? fmtBytes(f.size) : '—'), h('dt', null, 'Dimensions'), h('dd', null, dims),
      h('dt', null, 'Belongs to'), h('dd', null, f.owner), h('dt', null, 'Path'), h('dd', null, h('code', null, f.path))),
    h('div', { class: 'stack' }, h('span', { class: 'label' }, 'Where it is used'),
      used.length ? h('ul', { class: 'plain usage' }, ...used.map((u) => h('li', null, icon('link', 14), u))) : h('p', { class: 'muted small' }, 'Not used anywhere — safe to delete.')),
    h('div', { class: 'inline' },
      used.length ? btn('Replace everywhere', () => pickFiles(false, async ([file]) => { if (file) { await replaceFile(f.path, file); router.rerender(); } }), { ico: 'refresh', small: true }) : null,
      f.pending ? null : h('a', { class: 'btn btn-quiet btn-sm', href: rawUrl(f.path), target: '_blank', rel: 'noopener' }, icon('external', 16), h('span', null, 'Open original')),
      h('span', { class: 'grow' }),
      btn('Delete', async () => {
        if (used.length) { toast('This image is in use — remove or replace it where it is used first.', 'err'); return; }
        if (!(await confirmBox('Delete this file?', 'It is not used anywhere. It is removed from GitHub after the next publish is live.', { action: 'Delete', danger: true }))) return;
        dropFile(f.path); touched(); mui.sel = ''; router.rerender();
      }, { ico: 'trash', kind: 'quiet', small: true, disabled: used.length > 0 || S.toDelete.has(f.path), title: used.length ? 'In use — replace or remove it where it is used first' : undefined })));
}
// Replace a used image everywhere: the new file gets a new name (nothing published is overwritten)
async function replaceFile(path: string, file: File) {
  try {
    if (path.startsWith(`${P.assets}/`)) {
      const [, , , folder, name] = path.split('/');
      const u = await processImage(file);
      const nn = freshName(`${P.assets}/${folder}`, name!.startsWith('v-') ? 'v' : 'd', u.ext);
      S.uploads.set(boardPath(folder!, nn), u);
      for (const [id, p] of Object.entries(S.portfolio.projects)) {
        if (p.folder !== folder) continue;
        p.boards = p.boards.map((b) => (b === name ? nn : b));
        for (const v of p.videos ?? []) if (v.thumb === name) v.thumb = nn;
        for (const { it } of featuredOf(id)) for (const [k, cv] of Object.entries(it.covers ?? {})) if (cv === name) it.covers![k] = nn;
        syncFeatured(id, new Map([[name!, nn]]));
      }
    } else if (path.startsWith(`${P.media}/`)) {
      const u = await processImage(file, { minEdge: 200 });
      const nn = freshName(P.media, slug(path.split('/').pop()!.replace(/\.\w+$/, '')).slice(0, 24), u.ext);
      S.uploads.set(mediaPath(nn), u);
      const old = path.slice(P.media.length + 1);
      for (const s of S.site.sections) if (s.image === old) s.image = nn;
    } else if (path.startsWith(`${P.public}/`)) {
      const u = await processImage(file, { crop: [1200, 630], minEdge: 600 });
      const nn = freshName(P.public, 'og', u.ext);
      S.uploads.set(ogPath(nn), u);
      S.site.seo.ogImage = nn;
    }
    if (!path.startsWith(`${P.public}/`)) dropFile(path); // public files (the original og.jpg) are kept
    touched(); toast('Image replaced everywhere it was used.', 'ok');
  } catch (e) { toast((e as Error).message, 'err'); }
}
export { replaceFile, uploadMedia };
