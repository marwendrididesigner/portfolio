// Appearance settings editable in Portfolio Studio › Appearance. Each one overrides a design token
// from global.css; site.json › appearance holds only the changed ones (empty = the site as designed).
// Shared by the public layout (which emits the overrides) and the admin (which edits them).
export type TokenKind = 'color' | 'font' | 'length';
export interface Token { key: string; label: string; group: 'Colour' | 'Typography' | 'Spacing'; kind: TokenKind; value: string; hint?: string }
export const FONTS: Record<string, string> = {
  Manrope: "'Manrope Variable', 'Manrope', system-ui, sans-serif",
  Inter: "'Inter Variable', 'Inter', system-ui, sans-serif",
  'Argentum Sans': "'Argentum Sans', system-ui, sans-serif",
  System: 'system-ui, sans-serif',
};
export const TOKENS: Token[] = [
  { key: '--canvas', label: 'Page background', group: 'Colour', kind: 'color', value: '#f5f4ef' },
  { key: '--text', label: 'Primary text', group: 'Colour', kind: 'color', value: '#171717' },
  { key: '--text-2', label: 'Secondary text', group: 'Colour', kind: 'color', value: '#6b6b67' },
  { key: '--blue', label: 'Accent (buttons, highlights)', group: 'Colour', kind: 'color', value: '#00a0de' },
  { key: '--ink', label: 'Dark surfaces (header, hero)', group: 'Colour', kind: 'color', value: '#000004' },
  { key: '--cream', label: 'Text on dark surfaces', group: 'Colour', kind: 'color', value: '#fff5ea' },
  { key: '--font-display', label: 'Headline font', group: 'Typography', kind: 'font', value: 'Manrope' },
  { key: '--font-body', label: 'Body font', group: 'Typography', kind: 'font', value: 'Inter' },
  { key: '--section-y', label: 'Section spacing', group: 'Spacing', kind: 'length', value: 'clamp(80px, 9vw, 160px)', hint: 'Vertical padding of sections, e.g. clamp(80px, 9vw, 160px)' },
  { key: '--gap', label: 'Grid gap', group: 'Spacing', kind: 'length', value: '16px' },
];
const COLOR = /^#[0-9a-f]{6}$/i;
const LENGTH = /^(clamp|min|max)?\(?[\d\s.,a-z%()+-]+\)?$/i;
// Only known tokens with safe values reach the page
export function appearanceCss(a: Record<string, string> | undefined) {
  const out: string[] = [];
  for (const t of TOKENS) {
    const v = a?.[t.key]?.trim();
    if (!v || v === t.value) continue;
    if (t.kind === 'color' && COLOR.test(v)) out.push(`${t.key}:${v}`);
    else if (t.kind === 'font' && FONTS[v]) out.push(`${t.key}:${FONTS[v]}`);
    else if (t.kind === 'length' && LENGTH.test(v) && !/[;{}<>]/.test(v)) out.push(`${t.key}:${v}`);
  }
  return out.length ? `:root{${out.join(';')}}` : '';
}
