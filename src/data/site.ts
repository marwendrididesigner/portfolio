// Personal details and copy, edited in Portfolio Studio (/admin/) and stored in src/data/site.json.
// Text that differs between /en/ and /fr/ lives in `copy` (English is the source); everything else is shared.
import type { Lang } from '../i18n/ui';
import site from './site.json';

export const content = site;
export const person = site.person;
// Social proof strip. The "+" is always a suffix. Labels: copy[lang].metrics, same order.
export const metrics = site.metrics;
export const tools = site.tools;
export const certifications = site.certifications;
type Copy = (typeof site.copy)['en'];
const fr = site.copy.fr as Partial<Copy>;
const pick = <T,>(v: T | undefined, en: T) => (v === undefined || v === null || (typeof v === 'string' && !v.trim()) || (Array.isArray(v) && !v.length) ? en : v);
export const copy: Record<Lang, Copy> = {
  en: site.copy.en,
  fr: Object.fromEntries(Object.entries(site.copy.en).map(([k, v]) => [k, k === 'hero' || k === 'contact'
    ? Object.fromEntries(Object.entries(v as object).map(([kk, vv]) => [kk, pick((fr as Record<string, Record<string, unknown>>)[k]?.[kk], vv)]))
    : pick((fr as Record<string, unknown>)[k], v)])) as Copy,
};

// "Jan 2026" (as written in the profile) / "janv. 2026"
export const certDate = (lang: Lang, c: { date: string; iso: string }) =>
  lang === 'en' ? c.date : new Intl.DateTimeFormat('fr-FR', { month: 'short', year: 'numeric', timeZone: 'UTC' }).format(new Date(`${c.iso}-01T00:00:00Z`));
