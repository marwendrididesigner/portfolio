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
