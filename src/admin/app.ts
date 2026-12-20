// Portfolio Studio — shell: sign-in, sidebar, top bar, routing, draft save/restore, unsaved warnings.
import { S, SANDBOX, WRITES_BLOCKED, signIn, tokenStore, onChange, unsaved, unpublished, saveDraft, readDraft, applyDraft, discardDraft, describeChanges, type GhError } from './core';
import { h, $, icon, btn, toast, confirmBox } from './ui';
import { openPreview } from './preview';
import { router, LIVE, type View } from './shared';
import * as content from './views-content';
import * as site from './views-site';
import * as system from './views-system';

const NAV: [string, [string, string, View][]][] = [
  ['Workspace', [['overview', 'Overview', system.overview], ['analytics', 'Analytics', system.analytics]]],
  ['Content', [['sections', 'Website Sections', content.sections], ['projects', 'Projects', content.projects], ['categories', 'Categories', content.categories], ['selected', 'Selected Work', content.selected], ['media', 'Media Library', content.media]]],
  ['Website', [['navigation', 'Navigation', site.navigation], ['translations', 'Translations', site.translations], ['appearance', 'Appearance', site.appearance], ['seo', 'SEO', site.seo], ['settings', 'General Settings', site.settings]]],
  ['System', [['history', 'Version History', system.history], ['publishing', 'Publishing', system.publishing]]],
];
const VIEWS = new Map(NAV.flatMap(([, items]) => items.map(([id, , v]) => [id, v] as const)));
let current = 'overview';

// ---- Theme & sidebar (remembered per browser) ------------------------------------------------------
const pref = (k: string, v?: string) => { try { if (v === undefined) return localStorage.getItem(`studio-${k}`); localStorage.setItem(`studio-${k}`, v); } catch {} return null; };
const applyTheme = () => {
  const t = pref('theme') ?? (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light');
  document.documentElement.dataset.theme = t;
};
applyTheme();
if (pref('collapsed') === '1') document.documentElement.classList.add('collapsed');

// ---- Sign in -------------------------------------------------------------------------------------
function signInScreen(msg = '') {
  const form = h('form', { class: 'signin-card' },
    h('p', { class: 'brand-lg' }, 'Portfolio ', h('span', null, 'Studio')),
    h('h1', null, 'Sign in'),
    h('p', { class: 'muted' }, 'Use a fine-grained GitHub token for the “portfolio” repository with Contents: Read and write (add Actions: Read to see deployment progress). It stays in this browser and is sent only to GitHub.'),
    h('label', { class: 'field' }, h('span', { class: 'label' }, 'GitHub token'), h('input', { class: 'input', name: 'token', type: 'password', autocomplete: 'off', required: true, spellcheck: 'false' })),
    h('label', { class: 'check' }, h('input', { type: 'checkbox', name: 'remember' }), h('span', null, 'Keep me signed in on this device')),
    h('p', { class: 'form-msg', role: 'status' }, msg),
    h('button', { class: 'btn btn-primary btn-block', type: 'submit' }, 'Sign in'),
    h('a', { class: 'link muted', href: 'https://github.com/settings/personal-access-tokens/new', target: '_blank', rel: 'noopener' }, 'Create a token on GitHub ↗'));
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const t = (form.elements.namedItem('token') as HTMLInputElement).value;
    const remember = (form.elements.namedItem('remember') as HTMLInputElement).checked;
    $('.form-msg', form).textContent = 'Checking…';
    try { await signIn(t); tokenStore.set(t, remember); start(); }
    catch (err) { S.token = ''; $('.form-msg', form).textContent = explain(err); }
  });
  $('#app').replaceChildren(h('div', { class: 'signin' }, form));
}
const explain = (e: unknown) => {
  const s = (e as GhError).status;
  return s === 401 ? 'GitHub rejected this token (expired or mistyped).'
    : s === 403 || s === 404 ? 'This token cannot read the portfolio repository. Give it access to “portfolio” with Contents: Read and write.'
    : (e as Error).message;
};

// ---- Shell ---------------------------------------------------------------------------------------
function shell() {
  const side = h('aside', { class: 'side', 'aria-label': 'Studio navigation' },
    h('div', { class: 'side-top' }, h('a', { class: 'brand', href: '#overview' }, h('span', { class: 'mark' }, (S.site.person?.name || 'P').trim().split(/\s+/).map((w) => w[0]).slice(0, 2).join('').toUpperCase()), h('span', { class: 'brand-text' }, h('b', null, 'Studio'), h('small', null, S.site.person?.name || 'Portfolio'))),
      btn('Collapse sidebar', () => { const c = document.documentElement.classList.toggle('collapsed'); pref('collapsed', c ? '1' : '0'); }, { ico: 'sidebar', iconOnly: true, kind: 'quiet', small: true })),
    h('nav', { class: 'side-nav' }, ...NAV.map(([group, items]) => h('div', { class: 'nav-group' },
      h('p', { class: 'nav-label' }, group),
      ...items.map(([id, label]) => h('a', { href: `#${id}`, class: 'nav-item', 'data-nav': id, title: label }, icon(id), h('span', null, label), id === 'publishing' ? h('span', { class: 'nav-badge', 'data-pending': '' }) : null))))),
    h('div', { class: 'side-foot' },
      h('a', { class: 'nav-item view-site', href: LIVE + 'en/', target: '_blank', rel: 'noopener', title: 'View website' }, icon('external'), h('span', null, 'View Website')),
      h('div', { class: 'who' }, h('span', { class: 'avatar' }, S.login.slice(0, 1).toUpperCase()), h('span', { class: 'who-name' }, S.login),
        btn('Sign out', signOut, { ico: 'logout', iconOnly: true, kind: 'quiet', small: true }))));
  const env = SANDBOX ? h('div', { class: 'env env-sandbox', role: 'note' }, icon('shield', 16), h('strong', null, 'Local review'), h('span', null, 'GitHub is simulated on this computer — saving, publishing and restoring never reach the live website.'))
    : WRITES_BLOCKED ? h('div', { class: 'env env-local', role: 'note' }, icon('shield', 16), h('strong', null, 'Local copy'), h('span', null, 'Reading from GitHub only — publishing is disabled here.')) : null;
  const top = h('header', { class: 'top' },
    h('div', { class: 'top-title' }, h('h1', { 'data-title': '' }), h('p', { class: 'muted', 'data-lede': '' })),
    h('div', { class: 'top-actions' },
      h('span', { class: 'status-pill', 'data-state': '' }),
      themeBtn(),
      btn('Preview', () => openPreview(), { ico: 'eye' }),
      h('span', { 'data-save': '' }),
      h('span', { 'data-publish': '' })));
  $('#app').replaceChildren(h('div', { class: 'layout' }, side, h('div', { class: 'main' }, env, top, h('main', { class: 'content', id: 'view', tabindex: '-1' }))));
}
function themeBtn(): HTMLElement {
  const dark = document.documentElement.dataset.theme === 'dark';
  const b = btn(dark ? 'Switch to light mode' : 'Switch to dark mode', () => { pref('theme', dark ? 'light' : 'dark'); applyTheme(); b.replaceWith(themeBtn()); }, { ico: dark ? 'sun' : 'moon', iconOnly: true, kind: 'quiet' });
  return b;
}
function refreshBar() {
  const pending = describeChanges().length;
  const dirty = unsaved(), pub = unpublished();
  $('[data-save]').replaceChildren(btn(dirty ? 'Save draft' : 'Saved', async () => { await saveDraft(); toast('Draft saved in this browser.', 'ok'); }, { ico: 'save', disabled: !dirty }));
  $('[data-publish]').replaceChildren(btn(pending ? `Publish (${pending})` : 'Publish', () => go('publishing'), { kind: 'primary', ico: 'publishing', disabled: !pub && current === 'publishing' }));
  const badge = document.querySelector<HTMLElement>('[data-pending]');
  if (badge) { badge.textContent = pending ? String(pending) : ''; badge.hidden = !pending; }
  const st = $('[data-state]');
  const d = S.deploy;
  st.className = `status-pill ${d.state === 'building' ? 'is-busy' : d.state === 'failed' || d.state === 'unknown' ? 'is-err' : dirty ? 'is-warn' : pub ? 'is-info' : 'is-ok'}`;
  st.replaceChildren(h('span', { class: 'pill-dot' }), d.state === 'building' ? 'Deploying…' : d.state === 'failed' ? 'Deploy failed' : dirty ? 'Unsaved edits' : pub ? 'Draft saved · not published' : 'Live · up to date');
  st.title = d.note || (dirty ? 'Edits are only in this tab. Save draft (Ctrl+S) keeps them in this browser.' : pub ? 'Your draft is saved in this browser. Publish to put it on the website.' : 'The website shows exactly what is here.');
}

async function go(id: string) {
  if (!VIEWS.has(id)) id = 'overview';
  current = id;
  if (location.hash !== `#${id}`) history.replaceState(null, '', `#${id}`);
  const v = VIEWS.get(id)!;
  document.querySelectorAll('[data-nav]').forEach((a) => a.toggleAttribute('aria-current', (a as HTMLElement).dataset.nav === id));
  $('[data-title]').textContent = v.title;
  $('[data-lede]').textContent = v.lede;
  $('#view').dataset.width = v.width ?? '';
  document.title = `${v.title} · Portfolio Studio`;
  const root = $('#view');
  root.replaceChildren();
  try { await v.render(root); } catch (e) { root.append(h('div', { class: 'callout callout-err' }, icon('alert'), h('p', null, `This page could not load: ${(e as Error).message}`))); }
  refreshBar();
}
router.go = go;
router.rerender = () => go(current);

async function signOut() {
  if (unsaved() && !(await confirmBox('Sign out?', 'You have unsaved changes. Save them first, or they will be lost.', { action: 'Sign out anyway', danger: true }))) return;
  tokenStore.clear();
  location.reload();
}

async function start() {
  shell();
  onChange(refreshBar);
  const d = await readDraft();
  if (d) {
    if (d.shaP === S.live.shaP && d.shaS === S.live.shaS) {
      applyDraft(d);
      toast(`Restored your saved draft from ${new Date(d.at).toLocaleString('en-GB')}.`);
    } else if (await confirmBox('Restore saved draft?', `A draft saved on ${new Date(d.at).toLocaleString('en-GB')} was based on an older version of the website (it changed on GitHub since). Restoring it would undo those newer changes when you publish.`, { action: 'Restore draft' })) {
      applyDraft(d);
    } else await discardDraft();
  }
  addEventListener('hashchange', () => go(location.hash.slice(1)));
  addEventListener('beforeunload', (e) => { if (unsaved()) { e.preventDefault(); e.returnValue = ''; } });
  addEventListener('keydown', (e) => { if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') { e.preventDefault(); if (unsaved()) saveDraft().then(() => toast('Draft saved.', 'ok')); } });
  go(location.hash.slice(1) || 'overview');
}


(async () => {
  const saved = tokenStore.get();
  if (!saved) return signInScreen();
  $('#app').replaceChildren(h('div', { class: 'boot' }, h('span', { class: 'spinner' }), 'Loading the website content from GitHub…'));
  try { await signIn(saved); start(); }
  catch (e) { tokenStore.clear(); S.token = ''; signInScreen(explain(e)); }
})();
