// Portfolio Studio — things every view needs: routing hooks (set by app.ts), the public site URL and
// image thumbnails (build-time WebP thumbnails, else the file on GitHub, else the pending upload).
import { S, rawUrl, changed } from './core';

export type View = { title: string; lede: string; render: (root: HTMLElement) => void | Promise<void> };
export const router = { go: (_id: string) => {}, rerender: () => {} };
// Views edit S.* directly and then call this (top bar, badges)
export const touched = () => changed();
export const LIVE = new URL('../', location.href).href; // the public site (…/portfolio/)

const read = (id: string): Record<string, string> => { try { return JSON.parse(document.getElementById(id)?.textContent || '{}'); } catch { return {}; } };
const thumbs = read('thumbs'), large = read('large');
export function thumb(path: string, big = false) {
  const u = S.uploads.get(path);
  if (u) return u.url;
  const src = S.copies.get(path) ?? path;
  const built = (big ? large : thumbs)[src];
  if (built) return built;
  const r = S.restore.get(path);
  return rawUrl(src, r?.commit);
}
