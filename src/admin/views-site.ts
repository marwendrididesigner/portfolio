// Portfolio Studio — WEBSITE: Navigation, Translations, Appearance, SEO, General Settings.
import { S, P, ogPath, processImage, freshName, slug, type NavItem } from './core';
import { h, icon, btn, toast, confirmBox, sortable, move, field, input, select, toggle, bilingual, dropZone } from './ui';
import { router, touched, thumb, LIVE, type View } from './shared';
import { openPreview } from './preview';
import { TOKENS, FONTS } from '../data/appearance';

// ================================================================================================
// NAVIGATION
// ================================================================================================
const anchors = () => [
  ['#top', 'Top of page'], ['#selected-work', 'Selected Work'], ['#full-portfolio', 'Full portfolio'], ['#credentials', 'Credentials'], ['#contact', 'Contact'],
  ...S.site.sections.filter((s) => s.type === 'text').map((s): [string, string] => [`#${s.id}`, `Section: ${(s.title as { en?: string })?.en || s.id}`]),
  ...S.portfolio.chapters.map((c): [string, string] => [`#work-${c.id}`, `Category: ${c.title}`]),
] as [string, string][];
export const navigation: View = {
  title: 'Navigation', width: 'narrow', lede: 'The header menu (desktop and mobile) and its links.',
  render(root) {
    const nav = S.site.navigation;
    const list = h('ol', { class: 'rows' });
    nav.forEach((n, i) => {
      const options = anchors();
      const custom = !options.some(([v]) => v === n.target);
      const url = input(custom ? n.target : '', (v) => { n.target = v.trim(); touched(); }, { placeholder: 'https://…' });
      url.hidden = !custom;
      list.append(h('li', { class: `row row-tall${n.hidden ? ' is-off' : ''}`, 'data-sort': '', tabindex: '0' },
        h('span', { class: 'handle' }, icon('drag')),
        h('div', { class: 'row-main grow stack' },
          bilingual('Label', n.label.en, n.label.fr, (lg, v) => { n.label[lg] = v; touched(); }),
          h('div', { class: 'row-2' }, field('Links to', select(custom ? 'custom' : n.target, [...options, ['custom', 'Custom URL…']], (v) => { if (v === 'custom') { url.hidden = false; (url as HTMLInputElement).focus(); } else { url.hidden = true; n.target = v; touched(); } })), url)),
        h('div', { class: 'row-actions col' },
          toggle(!n.hidden, 'Visible', (on) => { if (on) delete n.hidden; else n.hidden = true; touched(); }),
          btn('Remove', async () => { if (await confirmBox('Remove menu item?', `“${n.label.en}” is removed from the menu.`, { action: 'Remove', danger: true })) { nav.splice(i, 1); touched(); router.rerender(); } }, { ico: 'trash', iconOnly: true, small: true, kind: 'quiet' }))));
    });
    sortable(list, (a, b) => { move(nav, a, b); touched(); router.rerender(); }, { handle: '.handle' });
    const pdf = S.site.ui.en.header as Record<string, string>, pdfFr = S.site.ui.fr.header as Record<string, string>;
    root.append(
      h('div', { class: 'toolbar' }, h('p', { class: 'muted' }, 'Drag to reorder. The language switch (EN / FR) is always shown.'), h('span', { class: 'grow' }),
        btn('Preview', () => openPreview(), { ico: 'eye' }),
        btn('Add menu item', () => { const id = slug(`link-${nav.length + 1}`); nav.push({ id, target: '#contact', label: { en: 'New link', fr: '' } } as NavItem); touched(); router.rerender(); }, { kind: 'primary', ico: 'plus' })),
      list,
      h('section', { class: 'panel' }, h('h3', { class: 'sub' }, 'Portfolio PDF button'),
        bilingual('Label', pdf.pdf ?? '', pdfFr.pdf ?? '', (lg, v) => { (lg === 'en' ? pdf : pdfFr).pdf = v; touched(); }),
        field('Link', input(S.site.person.portfolioPdf ?? '', (v) => { S.site.person.portfolioPdf = v.trim(); touched(); }), 'Also used in Contact and the footer')));
  },
};

// ================================================================================================
// TRANSLATIONS — every interface text, EN and FR side by side, plus the dictionaries for project data
// ================================================================================================
const tui = { q: '', missing: false, tab: 'interface' };
const GROUP_NAMES: Record<string, string> = { meta: 'SEO', header: 'Header', hero: 'Hero', proof: 'Key figures', catnav: 'Category bar', selected: 'Selected Work', work: 'Portfolio & viewer', credentials: 'Credentials', contact: 'Contact & footer', whatsapp: 'WhatsApp button' };
export const translations: View = {
  title: 'Translations', width: 'narrow', lede: 'English and French text for the whole interface. Empty French text falls back to English.',
  render(root) {
    const tabs = h('div', { class: 'tabs', role: 'tablist' }, ...[['interface', 'Interface text'], ['content', 'Content text'], ['services', 'Services'], ['countries', 'Countries'], ['titles', 'Project titles']].map(([id, label]) =>
      h('button', { type: 'button', role: 'tab', class: 'tab', 'aria-selected': String(tui.tab === id), onclick: () => { tui.tab = id!; router.rerender(); } }, label)));
    const search = h('input', { class: 'input search', type: 'search', placeholder: 'Search text…', value: tui.q, 'aria-label': 'Search translations' });
    search.addEventListener('change', () => { tui.q = search.value; router.rerender(); });
    root.append(tabs, h('div', { class: 'toolbar' }, h('span', { class: 'search-wrap' }, icon('search', 16), search), toggle(tui.missing, 'Only missing French', (on) => { tui.missing = on; router.rerender(); })));
    const q = tui.q.toLowerCase();
    if (tui.tab === 'interface' || tui.tab === 'content') {
      const base = tui.tab === 'interface' ? S.site.ui : S.site.copy;
      const rows: HTMLElement[] = [];
      let lastGroup = '';
      const walk = (en: unknown, path: string[]) => {
        if (Array.isArray(en) && en.some((x) => x && typeof x === 'object')) { en.forEach((v, i) => walk(v, [...path, String(i)])); return; }
        if (en && typeof en === 'object' && !Array.isArray(en)) { for (const [k, v] of Object.entries(en as Record<string, unknown>)) walk(v, [...path, k]); return; }
        if (typeof en !== 'string' && !(Array.isArray(en) && en.every((x) => typeof x === 'string'))) return;
        if (['htmlLang', 'ogLocale'].includes(path[0]!)) return;
        const frObj = path.reduce<unknown>((o, k) => (o as Record<string, unknown> | undefined)?.[k], base.fr);
        const show = (v: unknown) => (Array.isArray(v) ? v.join('\n') : String(v ?? ''));
        const enS = show(en), frS = show(frObj);
        if (tui.missing && frS.trim()) return;
        if (q && !enS.toLowerCase().includes(q) && !frS.toLowerCase().includes(q) && !path.join('.').toLowerCase().includes(q)) return;
        const g = path[0]!;
        if (g !== lastGroup) { rows.push(h('h3', { class: 'sub group-head' }, GROUP_NAMES[g] ?? g)); lastGroup = g; }
        const setV = (lang: 'en' | 'fr', v: string) => {
          let o = base[lang] as Record<string, unknown>;
          path.slice(0, -1).forEach((k, i) => { o = (o[k] ??= /^\d+$/.test(path[i + 1]!) ? [] : {}) as Record<string, unknown>; });
          o[path.at(-1)!] = Array.isArray(en) ? v.split('\n').map((x) => x.trim()).filter(Boolean) : v;
          touched();
        };
        const hint = /\{\w+\}/.test(enS) ? `Keep placeholders like ${enS.match(/\{\w+\}/g)!.join(' ')} — they are filled in by the website.` : undefined;
        rows.push(bilingual(path.slice(1).join(' › ') || path[0]!, enS, frS, setV, { multiline: Array.isArray(en) || enS.length > 80, rows: Array.isArray(en) ? 4 : 2, hint }));
      };
      walk(base.en, []);
      if (tui.tab === 'content') root.append(h('p', { class: 'muted small' }, 'Lists (one item per line) and languages are also editable in Website Sections.'));
      root.append(rows.length ? h('div', { class: 'form' }, ...rows) : h('p', { class: 'muted' }, 'Nothing matches.'));
      return;
    }
    // Dictionaries: English value → French value
    const dict = tui.tab === 'services' ? S.site.i18n.services : tui.tab === 'countries' ? S.site.i18n.countries : S.site.i18n.titles;
    const known = new Set<string>();
    for (const p of Object.values(S.portfolio.projects)) {
      if (tui.tab === 'services') p.services?.split(' · ').forEach((x) => x.trim() && known.add(x.trim()));
      if (tui.tab === 'countries' && p.country) known.add(p.country);
      if (tui.tab === 'titles' && p.title) known.add(p.title);
    }
    const keyOf = (k: string) => Object.keys(dict).find((x) => x.toLowerCase() === k.toLowerCase());
    const keys = [...new Set([...Object.keys(dict), ...[...known].filter((k) => !keyOf(k))])].sort((a, b) => a.localeCompare(b));
    const table = h('div', { class: 'dict' }, h('div', { class: 'dict-head' }, h('span', null, 'English (as entered)'), h('span', null, 'French'), h('span')));
    for (const k of keys) {
      const fr = dict[keyOf(k) ?? k] ?? '';
      if (tui.missing && fr.trim()) continue;
      if (q && !k.toLowerCase().includes(q) && !fr.toLowerCase().includes(q)) continue;
      table.append(h('div', { class: 'dict-row' }, h('span', { class: known.has(k) || [...known].some((x) => x.toLowerCase() === k.toLowerCase()) ? '' : 'muted' }, k),
        input(fr, (v) => { const kk = keyOf(k) ?? (tui.tab === 'titles' ? k : k.toLowerCase()); if (v.trim()) dict[kk] = v; else delete dict[kk]; touched(); }, { placeholder: 'Same as English', lang: 'fr' }),
        dict[keyOf(k) ?? ''] !== undefined && !known.has(k) ? btn('Remove', () => { delete dict[keyOf(k)!]; touched(); router.rerender(); }, { ico: 'x', iconOnly: true, small: true, kind: 'quiet' }) : h('span')));
    }
    root.append(h('p', { class: 'muted small' }, tui.tab === 'titles' ? 'Descriptive project titles only — brand and client names stay as written.' : 'Values used in projects are listed automatically; greyed entries are not used by any project.'), table);
  },
};

// ================================================================================================
// APPEARANCE
// ================================================================================================
export const appearance: View = {
  title: 'Appearance', width: 'narrow', lede: 'A few carefully chosen design settings. Leave them as designed unless you mean to change the look.',
  render(root) {
    const a = (S.site.appearance ??= {});
    const groups = [...new Set(TOKENS.map((x) => x.group))];
    for (const g of groups) {
      const panel = h('section', { class: 'panel' }, h('h3', { class: 'sub' }, g));
      for (const tk of TOKENS.filter((x) => x.group === g)) {
        const cur = a[tk.key] ?? tk.value;
        const slot = h('span');
        const drawReset = () => slot.replaceChildren(a[tk.key] ? btn('Reset', () => { delete a[tk.key]; touched(); router.rerender(); }, { small: true, kind: 'quiet', ico: 'refresh' }) : h('span', { class: 'muted small' }, 'Default'));
        const setV = (v: string) => { if (!v || v === tk.value) delete a[tk.key]; else a[tk.key] = v; touched(); drawReset(); if (code) code.textContent = v; };
        let code: HTMLElement | null = null;
        const control = tk.kind === 'color' ? h('span', { class: 'color-field' }, input(cur, setV, { type: 'color' }), (code = h('code', null, cur)))
          : tk.kind === 'font' ? select(cur, Object.keys(FONTS).map((f) => [f, f]), setV)
          : input(cur, setV, { placeholder: tk.value });
        drawReset();
        panel.append(h('div', { class: 'token-row' }, h('div', { class: 'row-main' }, h('strong', null, tk.label), h('span', { class: 'muted small' }, tk.hint ?? `Default: ${tk.value}`)), control, slot));
      }
      root.append(panel);
    }
    root.append(h('div', { class: 'toolbar' }, btn('Preview changes', () => openPreview(), { ico: 'eye', kind: 'primary' }),
      Object.keys(a).length ? btn('Reset all to the original design', async () => { if (await confirmBox('Reset appearance?', 'All settings go back to the original design.', { action: 'Reset' })) { S.site.appearance = {}; touched(); router.rerender(); } }, { kind: 'quiet' }) : null));
  },
};

// ================================================================================================
// SEO
// ================================================================================================
export const seo: View = {
  title: 'SEO', width: 'narrow', lede: 'How the website appears in search results and when shared on social media.',
  render(root) {
    const m = { en: S.site.ui.en.meta as Record<string, string>, fr: S.site.ui.fr.meta as Record<string, string> };
    const snippet = (lang: 'en' | 'fr') => h('div', { class: 'serp' }, h('span', { class: 'serp-url' }, `${new URL(LIVE).host}${new URL(LIVE).pathname}${lang}/`), h('span', { class: 'serp-title' }, m[lang].title || m.en.title), h('span', { class: 'serp-desc' }, m[lang].description || m.en.description));
    const prev = h('div', { class: 'row-2' }, snippet('en'), snippet('fr'));
    const redraw = () => prev.replaceChildren(snippet('en'), snippet('fr'));
    const og = S.site.seo.ogImage || 'og.jpg';
    root.append(
      h('section', { class: 'panel' }, h('h3', { class: 'sub' }, 'Search results'),
        bilingual('Page title', m.en.title ?? '', m.fr.title ?? '', (lg, v) => { m[lg].title = v; touched(); redraw(); }, { max: 70, hint: 'About 50–60 characters show in Google.' }),
        bilingual('Description', m.en.description ?? '', m.fr.description ?? '', (lg, v) => { m[lg].description = v; touched(); redraw(); }, { multiline: true, rows: 3, max: 170, hint: 'About 150–160 characters.' }),
        h('span', { class: 'label' }, 'Preview'), prev),
      h('section', { class: 'panel' }, h('h3', { class: 'sub' }, 'Social sharing image'),
        h('div', { class: 'og' }, h('img', { src: thumb(ogPath(og), true), alt: '', class: 'og-img' }),
          h('div', { class: 'stack' }, h('p', { class: 'muted small' }, `Shown when the site is shared (1200 × 630). Current file: public/${og}`),
            dropZone('Upload a new sharing image (cropped to 1200 × 630)', async ([f]) => {
              if (!f) return;
              try { const u = await processImage(f, { crop: [1200, 630], minEdge: 600 }); const n = freshName(P.public, 'og', u.ext); S.uploads.set(ogPath(n), u); S.site.seo.ogImage = n; touched(); router.rerender(); toast('Sharing image updated in the draft.', 'ok'); }
              catch (e) { toast((e as Error).message, 'err'); }
            }, { multiple: false }),
            og !== 'og.jpg' ? btn('Use the original image again', () => { S.site.seo.ogImage = 'og.jpg'; touched(); router.rerender(); }, { small: true, kind: 'quiet' }) : null)),
        bilingual('Image description', m.en.ogAlt ?? '', m.fr.ogAlt ?? '', (lg, v) => { m[lg].ogAlt = v; touched(); })),
      h('p', { class: 'muted small' }, 'Structured data (name, job title, e-mail, location) is generated from General Settings and the Hero section.'));
  },
};

// ================================================================================================
// GENERAL SETTINGS
// ================================================================================================
export const settings: View = {
  title: 'General Settings', width: 'narrow', lede: 'Profile, contact details and integrations used across the website.',
  render(root) {
    const pr = S.site.person;
    const f = (label: string, k: string, hint?: string, type = 'text') => field(label, input(pr[k] ?? '', (v) => { pr[k] = v.trim(); touched(); }, { type }), hint);
    const an = (S.site.analytics ??= { measurementId: '', propertyId: '', clientId: '' });
    root.append(
      h('section', { class: 'panel' }, h('h3', { class: 'sub' }, 'Profile'),
        h('div', { class: 'row-2' }, f('Name', 'name', 'Header, hero and footer'), f('Years of experience', 'experience', 'e.g. 8+'))),
      h('section', { class: 'panel' }, h('h3', { class: 'sub' }, 'Contact'),
        h('div', { class: 'row-2' }, f('E-mail', 'email', undefined, 'email'), f('Phone (as displayed)', 'phoneDisplay')),
        h('div', { class: 'row-2' }, f('WhatsApp link', 'whatsapp', 'https://wa.me/<number>'), f('Portfolio PDF link', 'portfolioPdf', 'Google Drive share link'))),
      h('section', { class: 'panel' }, h('h3', { class: 'sub' }, 'Google Analytics 4'),
        field('Measurement ID', input(an.measurementId, (v) => { an.measurementId = v.trim().toUpperCase(); touched(); }, { placeholder: 'G-XXXXXXXXXX' }), 'Public ID from GA4 › Admin › Data streams. Empty = no tracking at all.'),
        h('div', { class: 'row-2' },
          field('Property ID (for the Analytics page)', input(an.propertyId, (v) => { an.propertyId = v.replace(/\D/g, ''); touched(); }, { placeholder: '123456789' })),
          field('OAuth client ID (for the Analytics page)', input(an.clientId, (v) => { an.clientId = v.trim(); touched(); }, { placeholder: '….apps.googleusercontent.com' }), 'Public identifier — never a secret')),
        btn('About analytics setup', () => router.go('analytics'), { small: true, kind: 'quiet' })),
      h('section', { class: 'panel' }, h('h3', { class: 'sub' }, 'Studio'),
        h('p', { class: 'muted small' }, 'The previous portfolio manager stays available while you get used to the studio. Use one at a time.'),
        h('a', { class: 'btn btn-ghost btn-sm', href: '../admin-classic/' }, icon('external', 16), h('span', null, 'Open the classic manager')),
        h('p', { class: 'muted small' }, `Signed in as ${S.login}. Content: src/data/site.json and src/data/portfolio.json on GitHub (main).`)));
  },
};
