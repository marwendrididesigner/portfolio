// Portfolio Studio — WORKSPACE (Overview, Analytics) and SYSTEM (Version History, Publishing).
import { S, OWNER, REPO, describeChanges, runChecks, publish, latestRuns, history as listHistory, commitFiles, restoreVersion, discardDraft, unpublished, unsaved, saveDraft, usage, type Check } from './core';
import { h, icon, btn, toast, confirmBox, fmtDate, input, field } from './ui';
import { router, touched, LIVE, type View } from './shared';
import { openPreview } from './preview';

const stat = (label: string, value: string | number, sub?: string, go?: string) =>
  h(go ? 'a' : 'div', { class: 'stat', href: go ? `#${go}` : null }, h('span', { class: 'stat-label' }, label), h('span', { class: 'stat-value' }, String(value)), sub ? h('span', { class: 'muted small' }, sub) : null);
const AREA: Record<string, string> = { projects: 'Projects', categories: 'Categories', selected: 'Selected Work', media: 'Media Library', sections: 'Website Sections', navigation: 'Navigation', settings: 'General Settings', analytics: 'Analytics', translations: 'Translations' };
const checkList = (cs: Check[]) => h('ul', { class: 'checks' }, ...cs.map((c) => h('li', { class: `check-${c.level}` }, icon(c.level === 'error' ? 'alert' : 'alert', 16), h('span', null, c.text), c.where ? h('a', { href: `#${c.where}`, class: 'link small' }, AREA[c.where] ?? c.where) : null)));

// ================================================================================================
export const overview: View = {
  title: 'Overview', lede: 'Your website at a glance.',
  render(root) {
    const ps = Object.values(S.portfolio.projects);
    const hidden = ps.filter((p) => p.hidden).length;
    const feat = new Set((S.portfolio.featured ?? []).flatMap((g) => g.items.map((i) => i.project))).size;
    const files = [...S.tree.keys()].filter((p) => /^src\/assets\/(portfolio|media)\//.test(p) && /\.(webp|jpe?g|png)$/i.test(p));
    const used = usage();
    const changes = describeChanges(), checks = runChecks();
    const errors = checks.filter((c) => c.level === 'error');
    root.append(
      h('div', { class: 'stats' },
        stat('Projects', ps.length - hidden, hidden ? `${hidden} hidden` : 'all visible', 'projects'),
        stat('Categories', S.portfolio.chapters.filter((c) => !c.hidden).length, `${S.portfolio.chapters.length} in total`, 'categories'),
        stat('Selected Work', feat, `${(S.portfolio.featured ?? []).length} groups`, 'selected'),
        stat('Media', files.length, `${files.filter((f) => !used.has(f)).length} unused`, 'media'),
        stat('Sections', S.site.sections.filter((s) => !s.hidden).length, `${S.site.sections.length} in total`, 'sections')),
      h('div', { class: 'cols-2' },
        h('section', { class: 'panel' }, h('div', { class: 'panel-head' }, h('h3', { class: 'sub' }, 'Draft'), h('span', { class: 'grow' }), changes.length ? btn('Review & publish', () => router.go('publishing'), { kind: 'primary', small: true, ico: 'publishing' }) : null),
          changes.length ? h('ul', { class: 'plain changes' }, ...changes.map((c) => h('li', null, icon('edit', 14), c))) : h('p', { class: 'muted' }, 'No unpublished changes — the website shows exactly what is here.'),
          errors.length ? h('p', { class: 'callout callout-err' }, icon('alert'), `${errors.length} problem${errors.length > 1 ? 's' : ''} to fix before publishing.`) : null,
          unsaved() ? h('p', { class: 'muted small' }, 'Unsaved edits — press Save draft (Ctrl+S) to keep them in this browser.') : null),
        h('section', { class: 'panel' }, h('h3', { class: 'sub' }, 'Website'),
          h('p', null, S.deploy.note || 'Live and up to date with GitHub.'),
          h('div', { class: 'inline' },
            h('a', { class: 'btn btn-ghost btn-sm', href: LIVE + 'en/', target: '_blank', rel: 'noopener' }, icon('external', 16), h('span', null, 'English site')),
            h('a', { class: 'btn btn-ghost btn-sm', href: LIVE + 'fr/', target: '_blank', rel: 'noopener' }, icon('external', 16), h('span', null, 'French site')),
            btn('Preview draft', () => openPreview(), { ico: 'eye', small: true })),
          h('p', { class: 'muted small' }, `Live commit ${S.head.slice(0, 7)} on ${REPO}/main.`))),
      h('section', { class: 'panel' }, h('h3', { class: 'sub' }, 'Quick actions'),
        h('div', { class: 'quick' }, ...[['projects', 'Add or edit a project'], ['selected', 'Curate Selected Work'], ['sections', 'Edit website text'], ['media', 'Upload images'], ['translations', 'Review French text'], ['history', 'Restore an earlier version']].map(([id, label]) => h('a', { class: 'quick-item', href: `#${id}` }, icon(id!), h('span', null, label))))));
  },
};

// ================================================================================================
export const analytics: View = {
  title: 'Analytics', lede: 'Visitors, page views, project views and contact clicks (Google Analytics 4).',
  render(root) {
    const a = S.site.analytics ?? { measurementId: '', propertyId: '', clientId: '' };
    const live = S.live.site.analytics?.measurementId;
    const range = h('div', { class: 'seg', role: 'group', 'aria-label': 'Date range' }, ...['7 days', '30 days', '90 days'].map((r, i) => h('button', { type: 'button', class: `btn btn-sm ${i === 1 ? 'btn-primary' : 'btn-quiet'}`, disabled: true }, r)));
    const steps = h('ol', { class: 'steps' },
      h('li', { class: a.measurementId ? 'done' : '' }, h('strong', null, 'Tracking'), ' — create a GA4 property and web data stream for the website, then paste its Measurement ID (G-…) below. Once published, the site records page views, project views (a project scrolled into view) and contact clicks (e-mail, WhatsApp). Nothing is loaded while it is empty.'),
      h('li', { class: a.propertyId && a.clientId ? 'done' : '' }, h('strong', null, 'Reporting'), ' — showing the numbers here needs read access to GA4. This page would ask you to sign in with Google (read-only “Analytics” permission) using a public OAuth client ID from a free Google Cloud project. No password or secret is ever stored in the repository or the website. This connection is not switched on yet: it needs your approval.'));
    root.append(
      h('div', { class: 'toolbar' }, h('span', { class: 'grow' }), range),
      h('div', { class: 'callout callout-info' }, icon('analytics'), h('div', null,
        h('strong', null, live ? 'Tracking is active — reporting is not connected yet' : 'Setup required'),
        h('p', null, live ? `The website sends data to ${live}. Connect reporting to see it here.` : 'No analytics data exists yet, so nothing is shown here — figures are never estimated.'))),
      h('section', { class: 'panel' }, h('h3', { class: 'sub' }, 'Setup'), steps,
        field('Measurement ID', input(a.measurementId, (v) => { S.site.analytics = { ...a, measurementId: v.trim().toUpperCase() }; touched(); }, { placeholder: 'G-XXXXXXXXXX' }), 'Saved in the draft; it goes live when you publish.'),
        h('p', { class: 'muted small' }, 'Privacy: visitors from the EU/UK may need a consent banner before GA4 runs. Decide this before turning tracking on.')),
      h('div', { class: 'stats ghosted', 'aria-hidden': 'true' }, ...['Unique visitors', 'Page views', 'Project views', 'Contact clicks'].map((l) => stat(l, '—', 'awaiting setup'))),
      h('div', { class: 'cols-2 ghosted', 'aria-hidden': 'true' }, ...['Visitor activity', 'Most viewed projects', 'Countries', 'Traffic sources', 'Desktop vs mobile'].map((l) => h('section', { class: 'panel' }, h('h3', { class: 'sub' }, l), h('p', { class: 'muted small' }, 'No data')))));
  },
};

// ================================================================================================
let page = 1;
export const history: View = {
  title: 'Version History', lede: 'Every published change to the website content. Restore any version into your draft, review it, then publish.',
  async render(root) {
    const list = h('ol', { class: 'rows' });
    root.append(h('div', { class: 'toolbar' }, h('p', { class: 'muted' }, 'Restoring never publishes by itself: it loads that version into the draft. Images it used are brought back automatically.'), h('span', { class: 'grow' }),
      h('a', { class: 'btn btn-quiet btn-sm', href: `https://github.com/${OWNER}/${REPO}/commits/main`, target: '_blank', rel: 'noopener' }, icon('external', 16), h('span', null, 'All commits on GitHub'))), list);
    list.append(h('li', { class: 'row' }, h('span', { class: 'spinner' }), 'Loading…'));
    const commits = await listHistory(page);
    list.replaceChildren(...commits.map((c, i) => {
      const files = h('div', { class: 'files', hidden: true });
      const [title] = c.commit.message.split('\n');
      return h('li', { class: 'row row-tall' },
        h('span', { class: `dot${i === 0 && page === 1 ? ' dot-live' : ''}` }),
        h('div', { class: 'row-main grow' }, h('strong', null, title!), h('span', { class: 'muted small' }, `${fmtDate(c.commit.author.date)} · ${c.commit.author.name} · ${c.sha.slice(0, 7)}${i === 0 && page === 1 ? ' · live' : ''}`), files),
        h('div', { class: 'row-actions' },
          btn('Changed files', async () => { if (!files.hidden) { files.hidden = true; return; } files.hidden = false; files.textContent = 'Loading…'; const fs = await commitFiles(c.sha); files.replaceChildren(h('ul', { class: 'plain small' }, ...fs.slice(0, 30).map((f) => h('li', null, h('code', null, f.filename), ` · ${f.status} +${f.additions} −${f.deletions}`)), fs.length > 30 ? h('li', null, `…and ${fs.length - 30} more`) : null)); }, { small: true, kind: 'quiet', ico: 'list' }),
          h('a', { class: 'btn btn-quiet btn-sm btn-icon', href: c.html_url, target: '_blank', rel: 'noopener', title: 'Open on GitHub', 'aria-label': 'Open on GitHub' }, icon('external', 16)),
          i === 0 && page === 1 ? null : btn('Restore', async () => {
            if (!(await confirmBox('Restore this version into the draft?', `The draft will contain the website content as of ${fmtDate(c.commit.author.date)} (“${title}”). Nothing is published until you press Publish. Your current unpublished edits are replaced.`, { action: 'Restore into draft' }))) return;
            try { const r = await restoreVersion(c.sha); toast(`Version ${c.sha.slice(0, 7)} restored into the draft${r.site ? '' : ' (projects only — it predates the editable website text)'}. Review it, then publish.`, 'ok'); router.go('publishing'); }
            catch (e) { toast(`Could not restore: ${(e as Error).message}`, 'err'); }
          }, { small: true, ico: 'history' })));
    }));
    root.append(h('div', { class: 'toolbar' }, page > 1 ? btn('Newer', () => { page--; router.rerender(); }, { small: true }) : null, commits.length === 30 ? btn('Older', () => { page++; router.rerender(); }, { small: true }) : null));
  },
};

// ================================================================================================
export const publishing: View = {
  title: 'Publishing', lede: 'Review your draft, run the checks and put it live. One publish = one commit on GitHub.',
  async render(root) {
    const changes = describeChanges(), checks = runChecks();
    const errors = checks.filter((c) => c.level === 'error'), warnings = checks.filter((c) => c.level === 'warning');
    const say = h('p', { class: 'publish-status', role: 'status' });
    let msg = '';
    const deploy = S.deploy;
    root.append(
      deploy.state !== 'idle' ? h('div', { class: `callout ${deploy.state === 'live' ? 'callout-ok' : deploy.state === 'building' ? 'callout-info' : 'callout-err'}` }, deploy.state === 'building' ? h('span', { class: 'spinner' }) : icon(deploy.state === 'live' ? 'check' : 'alert'), h('p', null, deploy.note, deploy.url ? h('a', { class: 'link', href: deploy.url, target: '_blank', rel: 'noopener' }, ' View the run ↗') : null)) : null,
      h('div', { class: 'cols-2' },
        h('section', { class: 'panel' }, h('h3', { class: 'sub' }, `Changes (${changes.length})`),
          changes.length ? h('ul', { class: 'plain changes' }, ...changes.map((c) => h('li', null, icon('edit', 14), c))) : h('p', { class: 'muted' }, 'Nothing to publish.'),
          changes.length ? field('Commit message (optional)', input('', (v) => { msg = v; }, { placeholder: `Portfolio Studio: ${changes.join(', ').slice(0, 80)}` })) : null,
          h('div', { class: 'inline' },
            btn('Preview desktop', () => openPreview({ device: 'desktop' }), { ico: 'monitor', small: true }),
            btn('Preview mobile', () => openPreview({ device: 'mobile' }), { ico: 'phone', small: true }),
            unsaved() ? btn('Save draft', async () => { await saveDraft(); router.rerender(); }, { ico: 'save', small: true }) : null,
            unpublished() ? btn('Discard draft', async () => { if (await confirmBox('Discard the whole draft?', 'Every unpublished change (including new images) is thrown away and the studio shows the live website again.', { action: 'Discard draft', danger: true })) { await discardDraft(); router.rerender(); } }, { kind: 'quiet', small: true, ico: 'trash' }) : null)),
        h('section', { class: 'panel' }, h('h3', { class: 'sub' }, 'Pre-publication checks'),
          !checks.length ? h('p', { class: 'check-ok' }, icon('check', 16), ' All checks passed: files, references, links and required content.') : null,
          errors.length ? h('div', null, h('p', { class: 'label' }, `${errors.length} must be fixed`), checkList(errors)) : null,
          warnings.length ? h('div', null, h('p', { class: 'label' }, `${warnings.length} warning${warnings.length > 1 ? 's' : ''}`), checkList(warnings)) : null)),
      h('div', { class: 'publish-bar' },
        btn(changes.length ? 'Publish to the website' : 'Nothing to publish', async () => {
          if (!(await confirmBox('Publish now?', `${changes.length} change${changes.length > 1 ? 's' : ''} will go live on the public website (about 2–3 minutes).`, { action: 'Publish' }))) return;
          try { await publish((t) => { say.textContent = t; }, msg); toast('Published — the website is rebuilding.', 'ok'); router.rerender(); }
          catch (e) { say.textContent = ''; toast((e as Error).message, 'err'); }
        }, { kind: 'primary', ico: 'publishing', disabled: !changes.length || errors.length > 0 || deploy.state === 'building' }),
        say),
      h('section', { class: 'panel' }, h('h3', { class: 'sub' }, 'Recent deployments'), h('div', { 'data-runs': '' }, h('span', { class: 'spinner' }))));
    const runs = await latestRuns();
    const box = root.querySelector('[data-runs]');
    box?.replaceChildren(runs === null
      ? h('p', { class: 'muted small' }, 'Give your token “Actions: Read” to see deployments here. Until then the studio confirms a publish by checking the live page.')
      : h('ul', { class: 'plain runs' }, ...runs.map((r) => h('li', null, h('span', { class: `run run-${r.status === 'completed' ? r.conclusion : 'busy'}` }, r.status === 'completed' ? r.conclusion ?? '' : r.status.replace('_', ' ')), h('a', { class: 'link', href: r.html_url, target: '_blank', rel: 'noopener' }, r.display_title), h('span', { class: 'muted small' }, ` · ${fmtDate(r.created_at)}`)))));
  },
};
