// Selected Work carousel settings — shared by the public carousel (CoverflowCarousel.astro), the admin's
// Slider Management (/admin/) and its live preview, so all three always use the same values and limits.
// Stored in portfolio.json: `slider` (global) and `featured[].settings` (optional per-carousel overrides).
// Missing or invalid values fall back to the defaults / are clamped to the limits, so a hand-edited
// file can never produce a broken carousel.

export interface SliderSettings {
  autoplay: boolean;
  firstDelay: number; // ms before the first move once the carousel is visible
  interval: number;   // ms between later moves
  duration: number;   // ms per move
  zoom: number;       // % zoom of the centred image while it is shown
  opacity1: number;   // % opacity of the cards beside the centre
  opacity2: number;   // % opacity of the outer cards
  blur1: number;      // px blur of the cards beside the centre
  blur2: number;      // px blur of the outer cards
  scale: number;      // % size of the cards beside the centre (outer cards: scale²)
  radius: number;     // px corner radius of every card
  arrows: boolean;
  dots: boolean;
  counter: boolean;
  pause: boolean;     // pause / play button (only shown while autoplay is on)
}

export const SLIDER_DEFAULTS: SliderSettings = {
  autoplay: true, firstDelay: 1500, interval: 2500, duration: 350, zoom: 3,
  opacity1: 45, opacity2: 25, blur1: 4, blur2: 6, scale: 85, radius: 8,
  arrows: true, dots: true, counter: true, pause: true,
};

type NumKey = { [K in keyof SliderSettings]: SliderSettings[K] extends number ? K : never }[keyof SliderSettings];
type BoolKey = Exclude<keyof SliderSettings, NumKey>;
export interface NumField { key: NumKey; label: string; min: number; max: number; step: number; unit: string }
export interface BoolField { key: BoolKey; label: string }

// Order and labels used by the admin form; limits keep the layout and motion sensible
export const SLIDER_NUMBERS: NumField[] = [
  { key: 'firstDelay', label: 'First move after', min: 500, max: 6000, step: 100, unit: 'ms' },
  { key: 'interval', label: 'Autoplay interval', min: 1500, max: 10000, step: 100, unit: 'ms' },
  { key: 'duration', label: 'Transition duration', min: 150, max: 1200, step: 25, unit: 'ms' },
  { key: 'zoom', label: 'Active image zoom', min: 0, max: 8, step: 0.5, unit: '%' },
  { key: 'opacity1', label: 'Inactive card opacity', min: 10, max: 100, step: 5, unit: '%' },
  { key: 'opacity2', label: 'Outer card opacity', min: 0, max: 100, step: 5, unit: '%' },
  { key: 'blur1', label: 'Inactive card blur', min: 0, max: 12, step: 0.5, unit: 'px' },
  { key: 'blur2', label: 'Outer card blur', min: 0, max: 16, step: 0.5, unit: 'px' },
  { key: 'scale', label: 'Secondary card scale', min: 60, max: 95, step: 1, unit: '%' },
  { key: 'radius', label: 'Card corner radius', min: 0, max: 24, step: 1, unit: 'px' },
];
export const SLIDER_TOGGLES: BoolField[] = [
  { key: 'autoplay', label: 'Autoplay' },
  { key: 'arrows', label: 'Navigation arrows' },
  { key: 'dots', label: 'Pagination' },
  { key: 'counter', label: 'Project counter' },
  { key: 'pause', label: 'Pause / play button' },
];

const clamp = (v: unknown, f: NumField) => {
  const n = typeof v === 'number' && Number.isFinite(v) ? v : SLIDER_DEFAULTS[f.key];
  return Math.min(f.max, Math.max(f.min, Math.round(n / f.step) * f.step));
};

// Global settings, then a carousel's own overrides; every value checked
export function resolveSlider(global?: Partial<SliderSettings> | null, own?: Partial<SliderSettings> | null): SliderSettings {
  const src = { ...(global ?? {}), ...(own ?? {}) } as Record<string, unknown>;
  const out = { ...SLIDER_DEFAULTS };
  for (const f of SLIDER_NUMBERS) (out[f.key] as number) = clamp(src[f.key], f);
  for (const f of SLIDER_TOGGLES) if (typeof src[f.key] === 'boolean') (out[f.key] as boolean) = src[f.key] as boolean;
  // A move must finish well before the next one starts
  out.interval = Math.max(out.interval, out.duration + 400);
  return out;
}

// Only the keys that differ from the defaults / from the global settings are stored
export function diffSlider(s: SliderSettings, base: SliderSettings = SLIDER_DEFAULTS): Partial<SliderSettings> {
  const d: Partial<SliderSettings> = {};
  for (const k of Object.keys(s) as (keyof SliderSettings)[]) if (s[k] !== base[k]) (d as Record<string, unknown>)[k] = s[k];
  return d;
}

// The visual settings as CSS custom properties on the carousel root (read by src/styles/coverflow.css)
export const sliderStyle = (s: SliderSettings) => [
  `--t-cf:${s.duration}ms`, `--zoom:${1 + s.zoom / 100}`,
  `--o1:${s.opacity1 / 100}`, `--o2:${s.opacity2 / 100}`, `--b1:${s.blur1}px`, `--b2:${s.blur2}px`,
  `--s1:${s.scale / 100}`, `--s2:${Math.round((s.scale / 100) ** 2 * 1000) / 1000}`, `--radius:${s.radius}px`,
].join(';');
