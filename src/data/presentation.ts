import { getImage } from 'astro:assets';
import { featured, type PortfolioProject, type Visual } from './portfolio';

// Shared artwork presentation: responsive sources + the crop box that removes a baked-in solid margin
// (artwork-trim.json). The crop is applied in CSS (.art in global.css), so the files are never altered
// and the same image files are reused by the full portfolio and the viewer.
const WIDTHS = [640, 960, 1400, 1920];

export interface Art { src: string; srcset: string; alt: string; width: number; height: number; style: string; portrait: boolean }

export async function art(v: Visual, lang: 'en' | 'fr'): Promise<Art> {
  const img = await getImage({ src: v.src, widths: WIDTHS, format: 'webp', quality: 82 });
  const [x, y, w, h] = (v.trim ?? [0, 0, 1, 1]) as number[];
  const ar = (v.src.width * w!) / (v.src.height * h!);
  return {
    src: img.src, srcset: img.srcSet.attribute, alt: lang === 'fr' ? v.altFr : v.alt,
    width: v.src.width, height: v.src.height, portrait: ar < 0.95,
    style: `--ar:${ar.toFixed(4)};--tx:${x};--ty:${y};--tw:${w};--th:${h}`,
  };
}

// Featured entries by project id (Selected Work selection and admin slider cover)
const featuredById = new Map(featured.flatMap((g) => g.projects.map((p) => [p.id, p] as const)));

// One representative artwork per project: admin cover → first selected board → first board → video thumb
export function representative(p: PortfolioProject): Visual | undefined {
  const f = featuredById.get(p.id);
  return f?.cover ?? f?.boards[0] ?? p.boards[0] ?? (f?.videos ?? p.videos).find((v) => v.thumb)?.thumb ?? p.videos.find((v) => v.thumb)?.thumb;
}

// Displayed (trimmed) aspect ratio of an artwork
export const ratioOf = (v: Visual) => {
  const [, , w, h] = (v.trim ?? [0, 0, 1, 1]) as number[];
  return (v.src.width * w!) / (v.src.height * h!);
};
// The visual closest to a target ratio (e.g. 2:3 portrait panels); keeps the first on ties
export const closestTo = (vs: Visual[], target: number) =>
  vs.reduce<Visual | undefined>((best, v) => !best || Math.abs(Math.log(ratioOf(v) / target)) < Math.abs(Math.log(ratioOf(best) / target)) - 0.05 ? v : best, undefined);

// Text colour coordinated with a project's tint: the brand hue, deep enough for AA contrast on the tint
export function inkFor(brand: string): string {
  const n = parseInt(brand.slice(1), 16), r = (n >> 16) / 255, g = ((n >> 8) & 255) / 255, b = (n & 255) / 255;
  const max = Math.max(r, g, b), min = Math.min(r, g, b), d = max - min;
  let h = 0;
  if (d) h = max === r ? ((g - b) / d) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  h = (h * 60 + 360) % 360;
  const s = Math.min(0.55, d ? d / (1 - Math.abs(max + min - 1)) : 0), l = 0.19;
  const c = (1 - Math.abs(2 * l - 1)) * s, x = c * (1 - Math.abs(((h / 60) % 2) - 1)), m = l - c / 2;
  const [R, G, B] = h < 60 ? [c, x, 0] : h < 120 ? [x, c, 0] : h < 180 ? [0, c, x] : h < 240 ? [0, x, c] : h < 300 ? [x, 0, c] : [c, 0, x];
  return '#' + [R, G, B].map((v) => Math.round((v + m) * 255).toString(16).padStart(2, '0')).join('');
}
