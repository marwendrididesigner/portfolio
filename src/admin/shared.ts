// Portfolio Studio — things every view needs: routing hooks (set by app.ts), the public site URL and
// image thumbnails (build-time WebP thumbnails, else the file on GitHub, else the pending upload).
import { S, rawUrl, changed } from './core';

export type View = { title: string; lede: string; width?: 'wide' | 'narrow'; render: (root: HTMLElement) => void | Promise<void> };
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

// Recently opened projects (this browser only), newest first
const RK = 'studio-recent';
export const recent = {
  list: (): { id: string; at: number }[] => { try { return JSON.parse(localStorage.getItem(RK) || '[]'); } catch { return []; } },
  add(id: string) { try { localStorage.setItem(RK, JSON.stringify([{ id, at: Date.now() }, ...recent.list().filter((x) => x.id !== id)].slice(0, 12))); } catch {} },
};
export const ago = (t: number) => {
  const m = Math.round((Date.now() - t) / 60000);
  return m < 1 ? 'just now' : m < 60 ? `${m} min ago` : m < 1440 ? `${Math.round(m / 60)} h ago` : `${Math.round(m / 1440)} d ago`;
};
