// Portfolio Studio — state, GitHub access and publishing. The studio is a static page: it holds no
// credentials. Marwen signs in with a fine-grained GitHub token (this repository only, Contents: read &
// write; Actions: read optional, for deployment status) that stays in the browser and is sent only to
// api.github.com. Publishing writes ONE fast-forward commit on main; GitHub Actions then redeploys.
import { driveId, type Ratio } from '../data/drive';

export const OWNER = 'marwendrididesigner';
export const REPO = 'portfolio';
export const BRANCH = 'main';
export const P = {
  portfolio: 'src/data/portfolio.json',
  site: 'src/data/site.json',
  assets: 'src/assets/portfolio',
  media: 'src/assets/media',
  public: 'public',
  originals: 'media-originals',
};
const TOKEN_KEY = 'portfolio-admin-token'; // shared with the classic manager

// ---- Data shapes (src/data/portfolio.ts and site.json) -----------------------------------------
export type Video = { id: string; url: string; title: string | null; ratio: Ratio; thumb: string | null };
export type Color = { brand: string; bg: string; source?: 'auto' | 'manual' };
export type Project = { client: string | null; title: string | null; country: string | null; services: string | null; folder: string; boards: string[]; videos?: Video[]; hidden?: boolean; color?: Color };
export type Item = { project: string; boards: string[]; videos?: string[]; covers?: Record<string, string>; hidden?: boolean; cover?: string };
export type Group = { id: string; title: string; chapter: string; chapters: string[]; items: Item[]; hidden?: boolean; settings?: Record<string, unknown> };
export type Chapter = { id: string; title: string; projects: string[]; hidden?: boolean };
export type Portfolio = { chapters: Chapter[]; projects: Record<string, Project>; featured?: Group[]; slider?: Record<string, unknown> };
export type L = { en: string; fr: string };
export type Section = { id: string; type: string; hidden?: boolean; [k: string]: unknown };
export type NavItem = { id: string; target: string; label: L; hidden?: boolean };
// site.json is edited generically (paths); only the parts the studio reasons about are typed
export type Site = {
  sections: Section[]; navigation: NavItem[];
  person: Record<string, string>; metrics: string[]; tools: { group: number; items: string[] }[];
  certifications: { name: string; issuer: string; date: string; iso: string }[];
  copy: Record<'en' | 'fr', Record<string, unknown>>; ui: Record<'en' | 'fr', Record<string, unknown>>;
  showcases: { key: string; chapters: string[] }[];
  i18n: { chapterFr: Record<string, string>; groupFr: Record<string, string>; navShort: Record<'en' | 'fr', Record<string, string>>; deliverables: Record<'en' | 'fr', Record<string, string[]>>; services: Record<string, string>; countries: Record<string, string>; titles: Record<string, string> };
  seo: { ogImage: string }; appearance: Record<string, string>;
  analytics: { measurementId: string; propertyId: string; clientId: string };
  [k: string]: unknown;
};

export interface Upload { blob: Blob; url: string; name: string; hash: string; w: number; h: number; original?: File }
export interface TreeEntry { sha: string; size: number }

// ---- State --------------------------------------------------------------------------------------
export const S = {
  token: '', login: '',
  head: '',                                  // main's commit when loaded / last published
  tree: new Map<string, TreeEntry>(),        // every file on main (path → blob)
  live: { portfolio: {} as Portfolio, site: {} as Site, shaP: '', shaS: '' },
  portfolio: {} as Portfolio,                // the draft
  site: {} as Site,
  uploads: new Map<string, Upload>(),        // repo path → new file (never an existing path)
  copies: new Map<string, string>(),         // new repo path → existing repo path (duplicated projects)
  restore: new Map<string, { sha: string; commit: string }>(), // repo path → blob of an older version
  toDelete: new Set<string>(),               // removed files: deleted once the new site is live
  restoredFrom: '',                          // commit restored into the draft (for the commit message)
  savedSnap: '',                             // draft snapshot at the last "Save"
  deploy: { sha: '', state: 'idle' as 'idle' | 'building' | 'live' | 'failed' | 'unknown', note: '', url: '' },
};

export const clone = <T,>(x: T): T => JSON.parse(JSON.stringify(x));
const listeners = new Set<() => void>();
export const onChange = (fn: () => void) => listeners.add(fn);
export const changed = () => listeners.forEach((f) => f());

// ---- GitHub API ---------------------------------------------------------------------------------
export class GhError extends Error { constructor(msg: string, public status: number) { super(msg); } }
// A copy of the studio served from this computer never writes to GitHub, unless a review harness has
// replaced GitHub with a local simulation (it sets window.__STUDIO_SANDBOX__ before the page runs).
export const LOCAL = /^(localhost|127\.\d+\.\d+\.\d+|\[::1\])$/.test(location.hostname);
export const SANDBOX = !!(globalThis as { __STUDIO_SANDBOX__?: boolean }).__STUDIO_SANDBOX__;
export const WRITES_BLOCKED = LOCAL && !SANDBOX;
export async function gh<T = any>(path: string, init: RequestInit = {}): Promise<T> {
  if (WRITES_BLOCKED && init.method && init.method !== 'GET')
    throw new GhError('This is a local copy of the studio: writing to GitHub is disabled here. Publish from the live studio.', 0);
  const res = await fetch(`https://api.github.com${path}`, {
    ...init, cache: 'no-store',
    headers: { Accept: 'application/vnd.github+json', Authorization: `Bearer ${S.token}`, 'X-GitHub-Api-Version': '2022-11-28', ...(init.body ? { 'Content-Type': 'application/json' } : {}) },
  });
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new GhError(body.message || `GitHub error ${res.status}`, res.status);
  }
  return (res.status === 204 ? null : res.json()) as T;
}
export const repo = (p: string) => `/repos/${OWNER}/${REPO}${p}`;
const b64ToText = (b64: string) => new TextDecoder().decode(Uint8Array.from(atob(b64.replace(/\n/g, '')), (c) => c.charCodeAt(0)));
const blobToB64 = (blob: Blob) => new Promise<string>((ok, fail) => {
  const r = new FileReader();
  r.onload = () => ok(String(r.result).split(',')[1]!);
  r.onerror = () => fail(r.error);
  r.readAsDataURL(blob);
});
export const rawUrl = (path: string, ref = S.head || BRANCH) => `https://raw.githubusercontent.com/${OWNER}/${REPO}/${ref}/${path.split('/').map(encodeURIComponent).join('/')}`;

export const tokenStore = {
  get: () => { try { return sessionStorage.getItem(TOKEN_KEY) ?? localStorage.getItem(TOKEN_KEY); } catch { return null; } },
  set: (t: string, remember: boolean) => { try { (remember ? localStorage : sessionStorage).setItem(TOKEN_KEY, t); } catch {} },
  clear: () => { try { sessionStorage.removeItem(TOKEN_KEY); localStorage.removeItem(TOKEN_KEY); } catch {} },
};

export async function signIn(token: string) {
  S.token = token.trim();
  const user = await gh<{ login: string }>('/user');
  if (user.login.toLowerCase() !== OWNER) throw new Error(`This token belongs to “${user.login}”. Only ${OWNER} can manage the portfolio.`);
  S.login = user.login;
  await loadLive();
}

async function readTree(commit: string) {
  const c = await gh<{ tree: { sha: string } }>(repo(`/git/commits/${commit}`));
  const t = await gh<{ tree: { path: string; type: string; sha: string; size?: number }[]; truncated: boolean }>(repo(`/git/trees/${c.tree.sha}?recursive=1`));
  return new Map(t.tree.filter((x) => x.type === 'blob').map((x) => [x.path, { sha: x.sha, size: x.size ?? 0 }]));
}
async function readJson<T>(path: string, ref: string) {
  const f = await gh<{ content: string; sha: string }>(repo(`/contents/${path}?ref=${ref}`));
  return { data: JSON.parse(b64ToText(f.content)) as T, sha: f.sha };
}

export async function loadLive() {
  S.head = (await gh<{ object: { sha: string } }>(repo(`/git/ref/heads/${BRANCH}`))).object.sha;
  S.tree = await readTree(S.head);
  const [p, s] = await Promise.all([readJson<Portfolio>(P.portfolio, S.head), readJson<Site>(P.site, S.head)]);
  S.live = { portfolio: p.data, site: s.data, shaP: p.sha, shaS: s.sha };
  S.portfolio = clone(p.data);
  S.site = clone(s.data);
  S.savedSnap = snapshot();
}

// ---- Files --------------------------------------------------------------------------------------
export const boardPath = (folder: string, file: string) => `${P.assets}/${folder}/${file}`;
export const mediaPath = (file: string) => `${P.media}/${file}`;
export const ogPath = (file: string) => `${P.public}/${file}`;
// Every file the draft uses, with what uses it (for the media library and the checks)
export function usage(pf = S.portfolio, site = S.site) {
  const u = new Map<string, string[]>();
  const add = (path: string, who: string) => u.set(path, [...(u.get(path) ?? []), who]);
  for (const [id, p] of Object.entries(pf.projects)) {
    const name = projectName(p, id);
    p.boards.forEach((b, i) => add(boardPath(p.folder, b), `${name} — board ${i + 1}`));
    for (const v of p.videos ?? []) if (v.thumb) add(boardPath(p.folder, v.thumb), `${name} — video thumbnail`);
  }
  for (const g of pf.featured ?? []) for (const it of g.items) {
    const p = pf.projects[it.project];
    if (!p) continue;
    if (it.cover) add(boardPath(p.folder, it.cover), `Selected Work cover — ${projectName(p, it.project)}`);
    for (const f of Object.values(it.covers ?? {})) add(boardPath(p.folder, f), `Selected Work video cover — ${projectName(p, it.project)}`);
  }
  for (const s of site.sections ?? []) if (s.type === 'text' && typeof s.image === 'string' && s.image) add(mediaPath(s.image), `Section “${sectionLabel(s)}”`);
  if (site.seo?.ogImage) add(ogPath(site.seo.ogImage), 'Social sharing image');
  return u;
}
export const exists = (path: string) => S.tree.has(path) || S.uploads.has(path) || S.copies.has(path) || S.restore.has(path);
export const isImage = (path: string) => /\.(webp|jpe?g|png|gif|svg)$/i.test(path);
let seq = 0;
export function freshName(dir: string, prefix: string, ext: string) {
  let n: string;
  do n = `${prefix}-${Date.now().toString(36)}${(seq++).toString(36)}.${ext}`; while (exists(`${dir}/${n}`) || S.toDelete.has(`${dir}/${n}`));
  return n;
}
// A file no longer used: a pending upload is dropped, a published file is deleted after the next deploy
export function dropFile(path: string) {
  const u = S.uploads.get(path);
  if (u) { URL.revokeObjectURL(u.url); S.uploads.delete(path); }
  S.copies.delete(path);
  S.restore.delete(path);
  if (S.tree.has(path)) S.toDelete.add(path);
}

// ---- Naming -------------------------------------------------------------------------------------
export const projectName = (p: Project | undefined, id = '') => (p ? [p.client, p.title].filter(Boolean).join(' — ') || id : id);
export const sectionLabel = (s: Section) => {
  const core: Record<string, string> = { hero: 'Hero', stats: 'Key figures', work: 'Selected Work & Portfolio', credentials: 'Credentials', contact: 'Contact & footer' };
  return core[s.type] ?? ((s.title as L | undefined)?.en || s.id);
};
export function slug(s: string) {
  return s.normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40) || 'item';
}
export const chapterOf = (id: string, pf = S.portfolio) => pf.chapters.find((c) => c.projects.includes(id));

// ---- Draft ("Save") — IndexedDB, so pending images survive a reload ------------------------------
export const snapshot = () => JSON.stringify([S.portfolio, S.site, [...S.uploads.keys()], [...S.copies], [...S.restore.keys()], [...S.toDelete]]);
export const unsaved = () => snapshot() !== S.savedSnap;
export const unpublished = () => JSON.stringify(S.portfolio) !== JSON.stringify(S.live.portfolio) || JSON.stringify(S.site) !== JSON.stringify(S.live.site) || S.uploads.size > 0 || S.copies.size > 0;
const db = () => new Promise<IDBDatabase>((ok, fail) => {
  const r = indexedDB.open('portfolio-studio', 1);
  r.onupgradeneeded = () => r.result.createObjectStore('draft');
  r.onsuccess = () => ok(r.result);
  r.onerror = () => fail(r.error);
});
async function idb<T>(mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest): Promise<T> {
  const d = await db();
  return new Promise((ok, fail) => { const r = fn(d.transaction('draft', mode).objectStore('draft')); r.onsuccess = () => ok(r.result as T); r.onerror = () => fail(r.error); });
}
type Stored = { shaP: string; shaS: string; at: number; portfolio: Portfolio; site: Site; uploads: [string, Omit<Upload, 'url'>][]; copies: [string, string][]; restore: [string, { sha: string; commit: string }][]; toDelete: string[]; restoredFrom: string };
export async function saveDraft() {
  const d: Stored = {
    shaP: S.live.shaP, shaS: S.live.shaS, at: Date.now(), portfolio: S.portfolio, site: S.site,
    uploads: [...S.uploads].map(([k, { url: _u, ...rest }]) => [k, rest]), copies: [...S.copies], restore: [...S.restore], toDelete: [...S.toDelete], restoredFrom: S.restoredFrom,
  };
  await idb('readwrite', (s) => s.put(d, 'draft'));
  S.savedSnap = snapshot();
  changed();
}
export const readDraft = () => idb<Stored | undefined>('readonly', (s) => s.get('draft')).catch(() => undefined);
export const clearDraft = () => idb('readwrite', (s) => s.delete('draft')).catch(() => undefined);
export function applyDraft(d: Stored) {
  S.portfolio = d.portfolio; S.site = d.site;
  S.uploads = new Map(d.uploads.map(([k, u]) => [k, { ...u, url: URL.createObjectURL(u.blob) }]));
  S.copies = new Map(d.copies); S.restore = new Map(d.restore); S.toDelete = new Set(d.toDelete); S.restoredFrom = d.restoredFrom;
  S.savedSnap = snapshot();
}
export async function discardDraft() {
  for (const u of S.uploads.values()) URL.revokeObjectURL(u.url);
  S.portfolio = clone(S.live.portfolio); S.site = clone(S.live.site);
  S.uploads.clear(); S.copies.clear(); S.restore.clear(); S.toDelete.clear(); S.restoredFrom = '';
  await clearDraft();
  S.savedSnap = snapshot();
  changed();
}

// ---- What changed (pending list + commit message) ------------------------------------------------
const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);
export function describeChanges() {
  const out: string[] = [];
  const a = S.live.portfolio, b = S.portfolio;
  const ids = new Set([...Object.keys(a.projects ?? {}), ...Object.keys(b.projects ?? {})]);
  const add: string[] = [], del: string[] = [], hid: string[] = [], shown: string[] = [], edit: string[] = [], img: string[] = [], vid: string[] = [], mv: string[] = [];
  for (const id of ids) {
    const x = a.projects?.[id], y = b.projects?.[id];
    if (!x && y) { add.push(projectName(y, id)); continue; }
    if (x && !y) { del.push(projectName(x, id)); continue; }
    if (!x || !y) continue;
    const n = projectName(y, id);
    if (!!x.hidden !== !!y.hidden) (y.hidden ? hid : shown).push(n);
    if (!same([x.client, x.title, x.country, x.services, x.color], [y.client, y.title, y.country, y.services, y.color])) edit.push(n);
    if (!same(x.boards, y.boards)) img.push(n);
    if (!same(x.videos ?? [], y.videos ?? [])) vid.push(n);
    const ca = chapterOf(id, a), cb = chapterOf(id, b);
    if (ca && cb && ca.id !== cb.id) mv.push(`${n} to ${cb.title}`);
  }
  const list = (verb: string, xs: string[]) => xs.length && out.push(`${verb} ${xs.length > 3 ? `${xs.slice(0, 3).join(', ')} +${xs.length - 3}` : xs.join(', ')}`);
  list('add', add); list('delete', del); list('hide', hid); list('unhide', shown); list('edit', edit); list('update images of', img); list('update videos of', vid); list('move', mv);
  const order = (pf: Portfolio) => pf.chapters.map((c) => c.projects.filter((id) => a.projects[id] && b.projects[id] && chapterOf(id, a)?.id === chapterOf(id, b)?.id));
  if (!same(order(a), order(b))) out.push('reorder projects');
  if (!same(a.chapters.map((c) => [c.id, c.title, !!c.hidden]), b.chapters.map((c) => [c.id, c.title, !!c.hidden]))) out.push('update categories');
  if (!same(a.featured ?? [], b.featured ?? [])) out.push('update Selected Work');
  const s1 = S.live.site, s2 = S.site;
  const area: [string, string[]][] = [
    ['website sections', ['sections']], ['navigation', ['navigation']], ['website content', ['person', 'copy', 'metrics', 'tools', 'certifications']],
    ['translations', ['ui', 'i18n']], ['Selected Work showcases', ['showcases']], ['appearance', ['appearance']], ['SEO', ['seo']], ['analytics settings', ['analytics']],
  ];
  for (const [label, keys] of area) if (keys.some((k) => !same(s1[k], s2[k]))) out.push(`update ${label}`);
  const media = [...S.uploads.keys()].filter((k) => k.startsWith(`${P.media}/`)).length;
  if (media) out.push(`upload ${media} media file${media > 1 ? 's' : ''}`);
  if (S.restoredFrom) out.unshift(`restore version ${S.restoredFrom.slice(0, 7)}`);
  return out;
}

// ---- Pre-publication checks ----------------------------------------------------------------------
export interface Check { level: 'error' | 'warning'; text: string; where?: string }
export function runChecks(): Check[] {
  const c: Check[] = [];
  const err = (text: string, where?: string) => c.push({ level: 'error', text, where });
  const warn = (text: string, where?: string) => c.push({ level: 'warning', text, where });
  const pf = S.portfolio, site = S.site;
  const placed = new Map<string, number>();
  for (const ch of pf.chapters) for (const id of ch.projects) {
    placed.set(id, (placed.get(id) ?? 0) + 1);
    if (!pf.projects[id]) err(`Category “${ch.title}” lists a project that does not exist (${id}).`, 'categories');
  }
  for (const [id, p] of Object.entries(pf.projects)) {
    const n = projectName(p, id);
    if (!placed.has(id)) err(`“${n}” is not in any category.`, 'projects');
    if ((placed.get(id) ?? 0) > 1) err(`“${n}” appears in more than one category.`, 'projects');
    if (!p.boards.length && !(p.videos ?? []).length) warn(`“${n}” has no images or videos — it will not appear on the website.`, 'projects');
    if (!p.client && !p.title) warn(`A project has no name (${id}).`, 'projects');
    for (const v of p.videos ?? []) if (!driveId(v.url)) err(`“${n}” has an invalid Google Drive link: ${v.url}`, 'projects');
  }
  for (const [path, who] of usage()) if (!exists(path)) err(`Missing file ${path} (used by ${who[0]}).`, 'media');
  const chapterIds = new Set(pf.chapters.map((x) => x.id));
  for (const g of pf.featured ?? []) {
    if (!chapterIds.has(g.chapter)) err(`Selected Work group “${g.title}” links to a category that no longer exists.`, 'selected');
    for (const it of g.items) {
      const p = pf.projects[it.project];
      if (!p) { err(`Selected Work group “${g.title}” lists a deleted project.`, 'selected'); continue; }
      for (const bd of it.boards) if (!p.boards.includes(bd)) err(`Selected Work: “${projectName(p, it.project)}” shows an image that is no longer in the project.`, 'selected');
      for (const v of it.videos ?? []) if (!(p.videos ?? []).some((x) => x.id === v)) err(`Selected Work: “${projectName(p, it.project)}” shows a removed video.`, 'selected');
      if (!it.boards.length && !(it.videos ?? []).length) err(`Selected Work: “${projectName(p, it.project)}” shows no image or video.`, 'selected');
    }
    if (g.items.length > 12) err(`Selected Work group “${g.title}” has more than 12 projects.`, 'selected');
  }
  for (const ch of pf.chapters) if (!ch.hidden && !ch.projects.some((id) => pf.projects[id] && !pf.projects[id]!.hidden)) warn(`Category “${ch.title}” has no visible projects — it is skipped on the website.`, 'categories');
  const secIds = new Set<string>();
  for (const s of site.sections) {
    if (secIds.has(s.id)) err(`Two sections share the id “${s.id}”.`, 'sections');
    secIds.add(s.id);
    if (s.type === 'text' && !((s.title as L | undefined)?.en || (s.body as L | undefined)?.en)) warn(`Section “${s.id}” has no English headline or text.`, 'sections');
  }
  if (!site.sections.some((s) => s.type === 'work' && !s.hidden)) warn('The portfolio section is hidden — visitors will see no projects.', 'sections');
  const anchors = new Set(['#top', '#selected-work', '#full-portfolio', '#credentials', '#contact', ...site.sections.filter((s) => s.type === 'text').map((s) => `#${s.id}`), ...pf.chapters.map((x) => `#work-${x.id}`)]);
  for (const n of site.navigation) {
    if (!n.label.en.trim()) err('A menu item has no English label.', 'navigation');
    if (n.target.startsWith('#') ? !anchors.has(n.target) : !/^(https?:|mailto:)/.test(n.target)) warn(`Menu item “${n.label.en}” points to “${n.target}”, which is not on the page.`, 'navigation');
  }
  const req: [string, string][] = [['name', 'Name'], ['email', 'E-mail'], ['whatsapp', 'WhatsApp link']];
  for (const [k, label] of req) if (!site.person[k]?.trim()) err(`${label} is empty.`, 'settings');
  if (site.person.email && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(site.person.email)) err('The e-mail address is not valid.', 'settings');
  for (const k of ['whatsapp', 'portfolioPdf']) if (site.person[k] && !/^https:\/\//.test(site.person[k]!)) err(`The ${k === 'whatsapp' ? 'WhatsApp' : 'PDF'} link must start with https://`, 'settings');
  const id = site.analytics?.measurementId?.trim();
  if (id && !/^G-[A-Z0-9]{4,}$/.test(id)) err('The Google Analytics measurement ID must look like G-XXXXXXXXXX.', 'analytics');
  // Missing French text (falls back to English on /fr/)
  let missing = 0;
  const walk = (en: unknown, fr: unknown) => {
    if (typeof en === 'string') { if (en.trim() && !(typeof fr === 'string' && fr.trim())) missing++; return; }
    if (Array.isArray(en)) { if (en.length && !(Array.isArray(fr) && fr.length)) missing++; return; }
    if (en && typeof en === 'object') for (const k of Object.keys(en)) walk((en as Record<string, unknown>)[k], (fr as Record<string, unknown> | undefined)?.[k]);
  };
  walk(site.ui.en, site.ui.fr); walk(site.copy.en, site.copy.fr);
  if (missing) warn(`${missing} text${missing > 1 ? 's have' : ' has'} no French version (English is shown on /fr/).`, 'translations');
  return c;
}

// ---- Publish: one fast-forward commit on main ------------------------------------------------------
export async function publish(say: (t: string) => void, message?: string) {
  const checks = runChecks().filter((x) => x.level === 'error');
  if (checks.length) throw new Error(`Fix ${checks.length} problem${checks.length > 1 ? 's' : ''} first (see the checks).`);
  const head = (await gh<{ object: { sha: string } }>(repo(`/git/ref/heads/${BRANCH}`))).object.sha;
  if (head !== S.head) {
    // Someone (the classic manager, a cleanup, a push) moved main: continue only if the content files are unchanged
    const t = await readTree(head);
    if (t.get(P.portfolio)?.sha !== S.live.shaP || t.get(P.site)?.sha !== S.live.shaS)
      throw new Error('The website content was changed on GitHub since this page loaded. Save your draft, reload, and redo the changes — nothing was published.');
    S.tree = t; S.head = head;
  }
  const used = usage();
  const tree: { path: string; mode: string; type: string; sha: string | null }[] = [];
  const queue = [...S.uploads].filter(([path]) => used.has(path) || path.startsWith(`${P.media}/`));
  for (const [path] of queue) if (S.tree.has(path)) throw new Error(`${path} already exists on GitHub and would be overwritten.`);
  for (const [n, [path, u]] of queue.entries()) {
    say(`Uploading file ${n + 1} of ${queue.length}…`);
    const blob = await gh<{ sha: string }>(repo('/git/blobs'), { method: 'POST', body: JSON.stringify({ content: await blobToB64(u.blob), encoding: 'base64' }) });
    tree.push({ path, mode: '100644', type: 'blob', sha: blob.sha });
    if (u.original) {
      const o = await gh<{ sha: string }>(repo('/git/blobs'), { method: 'POST', body: JSON.stringify({ content: await blobToB64(u.original), encoding: 'base64' }) });
      tree.push({ path: `${P.originals}/${path.split('/').pop()!.replace(/\.\w+$/, '')}--${u.original.name.replace(/[^\w.-]+/g, '_')}`, mode: '100644', type: 'blob', sha: o.sha });
    }
  }
  for (const [to, from] of S.copies) if (used.has(to) && !S.tree.has(to)) {
    const src = S.tree.get(from);
    if (!src) throw new Error(`Cannot duplicate ${from}: it is no longer on GitHub.`);
    tree.push({ path: to, mode: '100644', type: 'blob', sha: src.sha });
  }
  for (const [path, r] of S.restore) if (used.has(path) && !S.tree.has(path)) tree.push({ path, mode: '100644', type: 'blob', sha: r.sha });
  say('Writing content…');
  for (const [path, data, sha] of [[P.portfolio, S.portfolio, S.live.shaP], [P.site, S.site, S.live.shaS]] as const) {
    const live = path === P.portfolio ? S.live.portfolio : S.live.site;
    if (same(live, data)) continue;
    const b = await gh<{ sha: string }>(repo('/git/blobs'), { method: 'POST', body: JSON.stringify({ content: JSON.stringify(data, null, 2) + '\n', encoding: 'utf-8' }) });
    if (b.sha !== sha) tree.push({ path, mode: '100644', type: 'blob', sha: b.sha });
  }
  if (!tree.length) throw new Error('Nothing to publish.');
  const changes = describeChanges();
  // Never write the skip-ci marker here: GitHub would then skip the deployment
  const msg = (message?.trim() || `Portfolio Studio: ${changes.join(', ') || 'update website'}`).replace(/\[(skip ci|ci skip|no ci|skip actions|actions skip)\]/gi, '');
  const base = await gh<{ tree: { sha: string } }>(repo(`/git/commits/${S.head}`));
  const newTree = await gh<{ sha: string }>(repo('/git/trees'), { method: 'POST', body: JSON.stringify({ base_tree: base.tree.sha, tree }) });
  const commit = await gh<{ sha: string }>(repo('/git/commits'), { method: 'POST', body: JSON.stringify({ message: msg, tree: newTree.sha, parents: [S.head] }) });
  await gh(repo(`/git/refs/heads/${BRANCH}`), { method: 'PATCH', body: JSON.stringify({ sha: commit.sha, force: false }) });
  // The draft is now the live content
  for (const e of tree) if (e.sha) S.tree.set(e.path, { sha: e.sha, size: 0 });
  S.head = commit.sha;
  const t = await readTree(commit.sha).catch(() => null);
  if (t) S.tree = t;
  S.live = { portfolio: clone(S.portfolio), site: clone(S.site), shaP: S.tree.get(P.portfolio)?.sha ?? S.live.shaP, shaS: S.tree.get(P.site)?.sha ?? S.live.shaS };
  for (const u of S.uploads.values()) previews.set(u.url, u.url);
  S.uploads.clear(); S.copies.clear(); S.restore.clear(); S.restoredFrom = '';
  await clearDraft();
  S.savedSnap = snapshot();
  S.deploy = { sha: commit.sha, state: 'building', note: 'Saved to GitHub — the website is rebuilding (usually 2–3 minutes).', url: '' };
  changed();
  watchDeploy(commit.sha);
  return commit.sha;
}
const previews = new Map<string, string>();

// ---- Deployment status: GitHub Actions (when the token may read it), else the page's build meta ---
export async function latestRuns() {
  try {
    const r = await gh<{ workflow_runs: { id: number; head_sha: string; status: string; conclusion: string | null; html_url: string; created_at: string; display_title: string }[] }>(repo(`/actions/runs?branch=${BRANCH}&per_page=8`));
    return r.workflow_runs;
  } catch { return null; }
}
async function watchDeploy(sha: string) {
  const t0 = Date.now();
  while (Date.now() - t0 < 12 * 60_000) {
    await new Promise((r) => setTimeout(r, 12_000));
    if (S.deploy.sha !== sha) return;
    const runs = await latestRuns();
    const run = runs?.find((r) => r.head_sha === sha);
    if (run) S.deploy.url = run.html_url;
    if (run?.status === 'completed' && run.conclusion !== 'success') {
      S.deploy = { ...S.deploy, state: 'failed', note: `The deployment failed (${run.conclusion}). Your content is saved on GitHub; open the run to see why.` };
      changed();
      return;
    }
    try {
      const html = await (await fetch(`${new URL('../', location.href).href}?build=${Date.now()}`, { cache: 'no-store' })).text();
      if (html.includes(`name="build" content="${sha}"`)) {
        S.deploy = { ...S.deploy, state: 'live', note: 'Live — the website now shows your changes.' };
        changed();
        await cleanup();
        return;
      }
    } catch {}
    const min = Math.round((Date.now() - t0) / 60_000);
    S.deploy = { ...S.deploy, state: 'building', note: `Saved to GitHub — the website is rebuilding${min ? ` (${min} min)` : ''}${run ? ` · ${run.status.replace('_', ' ')}` : ''}…` };
    changed();
  }
  if (S.deploy.sha === sha) { S.deploy = { ...S.deploy, state: 'unknown', note: 'Saved to GitHub, but the website has not updated after 12 minutes. Check GitHub Actions.' }; changed(); }
}

// Removed files stay on GitHub until the site without them is live, then go in a separate commit
// that skips the deployment (the website itself does not change). Only files nothing references.
async function cleanup() {
  if (!S.toDelete.size || unpublished()) return;
  try {
    const head = (await gh<{ object: { sha: string } }>(repo(`/git/ref/heads/${BRANCH}`))).object.sha;
    const t = await readTree(head);
    const live = await readJson<Portfolio>(P.portfolio, head), site = await readJson<Site>(P.site, head);
    const used = usage(live.data, site.data);
    const gone = [...S.toDelete].filter((k) => t.has(k) && !used.has(k));
    if (gone.length) {
      const base = await gh<{ tree: { sha: string } }>(repo(`/git/commits/${head}`));
      const tree = await gh<{ sha: string }>(repo('/git/trees'), { method: 'POST', body: JSON.stringify({ base_tree: base.tree.sha, tree: gone.map((path) => ({ path, mode: '100644', type: 'blob', sha: null })) }) });
      const commit = await gh<{ sha: string }>(repo('/git/commits'), { method: 'POST', body: JSON.stringify({ message: `Portfolio Studio: delete ${gone.length} unused file${gone.length > 1 ? 's' : ''} [skip ci]`, tree: tree.sha, parents: [head] }) });
      await gh(repo(`/git/refs/heads/${BRANCH}`), { method: 'PATCH', body: JSON.stringify({ sha: commit.sha, force: false }) });
      S.head = commit.sha;
      for (const k of gone) S.tree.delete(k);
      S.deploy.note += ` ${gone.length} unused file${gone.length > 1 ? 's were' : ' was'} removed from GitHub.`;
    }
    S.toDelete.clear();
    changed();
  } catch {} // kept for the next publish to retry
}

// ---- Version history ------------------------------------------------------------------------------
export type Commit = { sha: string; commit: { message: string; author: { name: string; date: string } }; html_url: string };
export async function history(page = 1) {
  return gh<Commit[]>(repo(`/commits?sha=${BRANCH}&path=src/data&per_page=30&page=${page}`));
}
export async function commitFiles(sha: string) {
  return (await gh<{ files: { filename: string; status: string; additions: number; deletions: number }[] }>(repo(`/commits/${sha}`))).files;
}
// Load an older version's content into the draft. Images it used that were deleted since are brought
// back from that version on publish (the blobs are still in the repository's history).
export async function restoreVersion(sha: string) {
  const [p, s, t] = await Promise.all([
    readJson<Portfolio>(P.portfolio, sha),
    readJson<Site>(P.site, sha).catch(() => null), // versions older than Portfolio Studio have no site.json
    readTree(sha),
  ]);
  S.portfolio = p.data;
  if (s) S.site = s.data;
  S.restore.clear();
  for (const path of usage().keys()) if (!S.tree.has(path) && t.has(path)) S.restore.set(path, { sha: t.get(path)!.sha, commit: sha });
  for (const path of [...S.toDelete]) if (usage().has(path)) S.toDelete.delete(path);
  S.restoredFrom = sha;
  changed();
  return { site: !!s };
}

// ---- Images: resized and converted to WebP in the browser (JPEG where WebP encoding is unavailable) --
export const MAX_EDGE = 2400;
const TYPES = ['image/jpeg', 'image/png', 'image/webp'];
export async function processImage(file: File, opts: { maxEdge?: number; minEdge?: number; keepOriginal?: boolean; crop?: [number, number] } = {}): Promise<Upload & { ext: 'webp' | 'jpg' }> {
  const { maxEdge = MAX_EDGE, minEdge = 600 } = opts;
  if (!TYPES.includes(file.type)) throw new Error(`${file.name}: only JPG, PNG or WebP images are accepted.`);
  if (file.size > 25 * 1024 * 1024) throw new Error(`${file.name}: larger than 25 MB.`);
  let bmp: ImageBitmap;
  try { bmp = await createImageBitmap(file, { imageOrientation: 'from-image' }); } catch { throw new Error(`${file.name}: not a readable image.`); }
  if (Math.max(bmp.width, bmp.height) < minEdge) throw new Error(`${file.name}: too small (at least ${minEdge} px on the long side).`);
  const c = document.createElement('canvas');
  let sx = 0, sy = 0, sw = bmp.width, sh = bmp.height;
  if (opts.crop) { // centre-crop to a fixed size (social sharing image)
    const [w, h] = opts.crop, r = w / h;
    if (sw / sh > r) { sw = Math.round(sh * r); sx = Math.round((bmp.width - sw) / 2); } else { sh = Math.round(sw / r); sy = Math.round((bmp.height - sh) / 2); }
    c.width = w; c.height = h;
  } else {
    const scale = Math.min(1, maxEdge / Math.max(sw, sh));
    c.width = Math.round(sw * scale); c.height = Math.round(sh * scale);
  }
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, c.width, c.height);
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(bmp, sx, sy, sw, sh, 0, 0, c.width, c.height);
  bmp.close();
  const encode = (type: string, q: number) => new Promise<Blob | null>((ok) => c.toBlob(ok, type, q));
  let blob = opts.crop ? await encode('image/jpeg', 0.88) : await encode('image/webp', 0.86);
  let ext: 'webp' | 'jpg' = opts.crop ? 'jpg' : 'webp';
  if (!blob || (!opts.crop && blob.type !== 'image/webp')) { blob = await encode('image/jpeg', 0.88); ext = 'jpg'; }
  if (!blob) throw new Error(`${file.name}: could not be processed.`);
  const hash = [...new Uint8Array(await crypto.subtle.digest('SHA-256', await file.arrayBuffer()))].map((x) => x.toString(16).padStart(2, '0')).join('');
  return { blob, ext, url: URL.createObjectURL(blob), name: file.name, hash, w: c.width, h: c.height, ...(opts.keepOriginal ? { original: file } : {}) };
}
