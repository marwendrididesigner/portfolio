// Interface text for the two public versions (/en/ and /fr/). One site, one portfolio.json: only the
// words change. All wording lives in src/data/site.json and is edited in Portfolio Studio (/admin/).
// English is the source; any French text left empty falls back to English, so the site never breaks.
import site from '../data/site.json';

export const langs = ['en', 'fr'] as const;
export type Lang = (typeof langs)[number];

// The language of the page being rendered, from its URL (/portfolio/fr/… → fr; everything else → en).
export const langOf = (url: URL): Lang => (/\/fr(\/|$)/.test(url.pathname) ? 'fr' : 'en');

// "{title}"-style placeholders in site.json become the functions the components call
const fill = (s: string, names: string[]) => (...a: (string | number)[]) => names.reduce((r, n, i) => r.split(`{${n}}`).join(String(a[i])), s);
type Raw = (typeof site.ui)['en'];
// French entries fall back to the English one when missing or empty
const merge = <T,>(en: T, fr: unknown): T => {
  if (Array.isArray(en)) return (Array.isArray(fr) && fr.length ? fr : en) as T;
  if (en && typeof en === 'object') return Object.fromEntries(Object.entries(en).map(([k, v]) => [k, merge(v, (fr as Record<string, unknown> | undefined)?.[k])])) as T;
  return (typeof fr === 'string' && fr.trim() ? fr : en) as T;
};
const dict = (r: Raw) => ({
  ...r,
  selected: {
    ...r.selected,
    explore: fill(r.selected.explore, ['title']) as (title: string) => string,
    slider: fill(r.selected.slider, ['title']) as (title: string) => string,
    goTo: fill(r.selected.goTo, ['n', 'name']) as (n: number, name: string) => string,
    thumbs: fill(r.selected.thumbs, ['s']) as (s: string) => string,
    overview: fill(r.selected.overview, ['n']) as (n: string) => string,
    count: fill(r.selected.count, ['p', 'd']) as (p: number, d: number) => string,
    showcaseOf: fill(r.selected.showcaseOf, ['c']) as (c: string) => string,
  },
});
type Dict = ReturnType<typeof dict>;
export const ui: Record<Lang, Dict> = { en: dict(site.ui.en), fr: dict(merge(site.ui.en, site.ui.fr)) };

// ---- Portfolio wording (category titles, deliverables, project metadata) -------------------------
// portfolio.json holds the English titles; French comes from site.json › i18n, keyed by the stable
// category / group id. Anything not listed falls back to the English text.
const i18n = site.i18n as {
  chapterFr: Record<string, string>; groupFr: Record<string, string>; navShort: Record<Lang, Record<string, string>>;
  deliverables: Record<Lang, Record<string, string[]>>; services: Record<string, string>; countries: Record<string, string>; titles: Record<string, string>;
};
const or = (s: string | undefined, f: string) => (s && s.trim() ? s : f);
export const chapterTitle = (lang: Lang, id: string, title: string) => (lang === 'fr' ? or(i18n.chapterFr[id], title) : title);
// Carousels added from the admin use their chapter's id, so they get the chapter's French title
export const groupTitle = (lang: Lang, id: string, title: string) => (lang === 'fr' ? or(i18n.groupFr[id], or(i18n.chapterFr[id], title)) : title);
export const navLabel = (lang: Lang, id: string, title: string) => or(i18n.navShort[lang]?.[id], chapterTitle(lang, id, title));

export const deliverables: Record<Lang, Record<string, readonly string[]>> = {
  en: i18n.deliverables.en,
  fr: Object.fromEntries(Object.entries(i18n.deliverables.en).map(([k, v]) => [k, i18n.deliverables.fr?.[k]?.length ? i18n.deliverables.fr[k]! : v])),
};

// Project metadata: services are " · "-separated labels; countries are names. Unknown values stay as entered.
const lower = (m: Record<string, string>) => Object.fromEntries(Object.entries(m).map(([k, v]) => [k.trim().toLowerCase(), v]));
const serviceFr = lower(i18n.services), countryFr = lower(i18n.countries);
export const services = (lang: Lang, s: string) =>
  lang === 'fr' ? s.split(' · ').map((x) => or(serviceFr[x.trim().toLowerCase()], x)).join(' · ') : s;
export const country = (lang: Lang, c: string) => (lang === 'fr' ? or(countryFr[c.trim().toLowerCase()], c) : c);

// Descriptive project titles (not client or brand names) shown in French; anything else is shown as entered.
export const projectText = (lang: Lang, s: string) => (lang === 'fr' ? or(i18n.titles[s], s) : s);
