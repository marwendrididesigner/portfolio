// Portfolio Studio — WORKSPACE (Overview, Analytics) and SYSTEM (Version History, Publishing).
import { S, OWNER, REPO, chapterOf, projectName, describeChanges, runChecks, publish, latestRuns, history as listHistory, commitFiles, restoreVersion, discardDraft, unpublished, unsaved, saveDraft, usage, type Check } from './core';
import { h, icon, btn, toast, confirmBox, fmtDate, input, field, pill } from './ui';
import { router, touched, LIVE, thumb, recent, ago, type View } from './shared';
import { newProject, editProject, coverPath } from './views-content';
import { openPreview } from './preview';

const stat = (label: string, value: string | number, sub?: string, go?: string) =>
  h(go ? 'a' : 'div', { class: 'stat', href: go ? `#${go}` : null }, h('span', { class: 'stat-label' }, label), h('span', { class: 'stat-value' }, String(value)), sub ? h('span', { class: 'muted small' }, sub) : null);
const AREA: Record<string, string> = { projects: 'Projects', categories: 'Categories', selected: 'Selected Work', media: 'Media Library', sections: 'Website Sections', navigation: 'Navigation', settings: 'General Settings', analytics: 'Analytics', translations: 'Translations' };
const checkList = (cs: Check[]) => h('ul', { class: 'checks' }, ...cs.map((c) => h('li', { class: `check-${c.level}` }, icon(c.level === 'error' ? 'alert' : 'alert', 16), h('span', null, c.text), c.where ? h('a', { href: `#${c.where}`, class: 'link small' }, AREA[c.where] ?? c.where) : null)));

// Three states, always told apart: edits in this tab → draft saved in this browser → live website
export function stateStrip() {
  const dirty = unsaved(), pub = unpublished(), n = describeChanges().length, d = S.deploy;
  const step = (n_: string, title: string, value: string, tone: string, note: string) =>
    h('div', { class: `state state-${tone}` }, h('span', { class: 'state-num' }, n_), h('div', { class: 'state-main' }, h('span', { class: 'state-title' }, title), h('strong', null, value), h('span', { class: 'muted small' }, note)));
  return h('div', { class: 'states', role: 'group', 'aria-label': 'Content status' },
    step('1', 'Edits in this tab', dirty ? 'Unsaved edits' : 'All saved', dirty ? 'warn' : 'ok', dirty ? 'Save draft (Ctrl+S) to keep them in this browser.' : 'Nothing that would be lost on reload.'),
    step('2', 'Draft · this browser', pub ? `${n} unpublished change${n === 1 ? '' : 's'}` : 'Same as the website', pub ? 'info' : 'ok', pub ? 'Only you can see it. Publish to put it live.' : 'No unpublished changes.'),
    step('3', 'Live website', d.state === 'building' ? 'Deploying…' : d.state === 'failed' ? 'Deploy failed' : d.state === 'unknown' ? 'Status unknown' : 'Online', d.state === 'building' ? 'info' : d.state === 'failed' || d.state === 'unknown' ? 'err' : 'ok', `Commit ${S.head.slice(0, 7)} on ${REPO}/main${d.state === 'live' ? ' · just published' : ''}.`));
}

// ================================================================================================
export const overview: View = {
  title: 'Overview', lede: 'Your website at a glance: status, recent work and shortcuts.',
  render(root) {
    const ps = Object.entries(S.portfolio.projects);
    const hidden = ps.filter(([, p]) => p.hidden).length;
    const feat = new Set((S.portfolio.featured ?? []).flatMap((g) => g.items.map((i) => i.project))).size;
    const files = [...S.tree.keys()].filter((p) => /^src\/assets\/(portfolio|media)\//.test(p) && /\.(webp|jpe?g|png)$/i.test(p));
    const used = usage();
    const checks = runChecks();
    const errors = checks.filter((c) => c.level === 'error').length, warns = checks.length - errors;
    // Recently edited: projects changed in the draft first, then the ones opened lately in this browser
    const live = S.live.portfolio.projects ?? {};
    const changedIds = ps.filter(([id, p]) => JSON.stringify(live[id]) !== JSON.stringify(p)).map(([id]) => id);
    const opened = recent.list().filter((r) => S.portfolio.projects[r.id] && !changedIds.includes(r.id));
    const recentRows = [...changedIds.map((id) => ({ id, at: 0 })), ...opened].slice(0, 6);
    const action = (ico: string, label: string, note: string, run: () => void, primary = false) =>
      h('button', { type: 'button', class: `action${primary ? ' action-primary' : ''}`, onclick: run }, h('span', { class: 'action-ico' }, icon(ico, 20)), h('span', { class: 'action-text' }, h('strong', null, label), h('span', null, note)), icon('arrowRight', 16));
    const an = S.live.site.analytics?.measurementId;
    root.append(
      stateStrip(),
      h('div', { class: 'actions' },
        action('plus', 'New project', 'Add a client project with images', () => { router.go('projects'); setTimeout(() => newProject(), 0); }, true),
        action('upload', 'Upload media', 'Images for sections and projects', () => router.go('media')),
        action('sections', 'Edit website sections', 'Hero, figures, credentials, contact', () => router.go('sections')),
        action('selected', 'Curate Selected Work', 'Showcase projects and order', () => router.go('selected'))),
      h('div', { class: 'ov-grid' },
        h('section', { class: 'panel' },
          h('div', { class: 'panel-head' }, h('h3', { class: 'sub' }, 'Recently edited projects'), h('span', { class: 'grow' }), h('a', { class: 'link small', href: '#projects' }, 'All projects')),
          recentRows.length ? h('ul', { class: 'recent' }, ...recentRows.map(({ id, at }) => {
            const p = S.portfolio.projects[id]!, cov = coverPath(id);
            return h('li', null, h('button', { type: 'button', class: 'recent-row', onclick: () => { router.go('projects'); setTimeout(() => editProject(id), 0); } },
              h('span', { class: 'row-thumb' }, cov ? h('img', { src: thumb(cov), alt: '', loading: 'lazy' }) : icon('image')),
              h('span', { class: 'row-main' }, h('strong', null, projectName(p, id)), h('span', { class: 'muted small' }, chapterOf(id)?.title ?? '')),
              at ? h('span', { class: 'muted small' }, ago(at)) : pill(live[id] ? 'Unpublished edit' : 'New · unpublished', 'info'),
              p.hidden ? pill('Hidden', 'muted', 'eyeOff') : null));
          })) : h('p', { class: 'muted' }, 'Projects you open or change appear here.')),
        h('div', { class: 'stack' },
          h('section', { class: 'panel' }, h('h3', { class: 'sub' }, 'Content'),
            h('dl', { class: 'kv' },
              ...([['Projects', `${ps.length - hidden}`, hidden ? `+ ${hidden} hidden` : 'all visible', 'projects'], ['Categories', `${S.portfolio.chapters.filter((c) => !c.hidden).length}`, `${S.portfolio.chapters.length} in total`, 'categories'], ['Selected Work', `${feat}`, `${(S.portfolio.featured ?? []).length} groups`, 'selected'], ['Images', `${files.length}`, `${files.filter((f) => !used.has(f)).length} unused`, 'media'], ['Sections', `${S.site.sections.filter((x) => !x.hidden).length}`, `${S.site.sections.length} in total`, 'sections']] as const)
                .flatMap(([k, v, sub, to]) => [h('dt', null, h('a', { href: `#${to}` }, k)), h('dd', null, h('strong', null, v), h('span', { class: 'muted small' }, sub))]))),
          h('section', { class: 'panel' }, h('div', { class: 'panel-head' }, h('h3', { class: 'sub' }, 'Checks'), h('span', { class: 'grow' }), errors ? pill(`${errors} to fix`, 'err') : warns ? pill(`${warns} warning${warns > 1 ? 's' : ''}`, 'warn') : pill('All clear', 'ok', 'check')),
            h('p', { class: 'muted small' }, errors ? 'Fix these before publishing.' : warns ? 'Nothing blocks publishing.' : 'Files, references, links and required content are fine.'),
            checks.length ? h('a', { class: 'link small', href: '#publishing' }, 'Review in Publishing') : null),
          h('section', { class: 'panel' }, h('div', { class: 'panel-head' }, h('h3', { class: 'sub' }, 'Analytics'), h('span', { class: 'grow' }), an ? pill('Tracking on', 'ok') : pill('Setup required', 'muted')),
            h('p', { class: 'muted small' }, an ? `The website sends visits to ${an}. Reporting inside the studio is not connected yet — numbers are never estimated.` : 'No tracking is installed, so there are no figures to show.'),
            h('a', { class: 'link small', href: '#analytics' }, an ? 'Analytics' : 'How to set it up')))),
      h('div', { class: 'ov-links' },
        h('a', { class: 'btn btn-ghost btn-sm', href: LIVE + 'en/', target: '_blank', rel: 'noopener' }, icon('external', 16), h('span', null, 'English site')),
        h('a', { class: 'btn btn-ghost btn-sm', href: LIVE + 'fr/', target: '_blank', rel: 'noopener' }, icon('external', 16), h('span', null, 'French site')),
        btn('Preview draft', () => openPreview(), { ico: 'eye', small: true }),
        h('a', { class: 'btn btn-quiet btn-sm', href: '#history' }, icon('history', 16), h('span', null, 'Version History'))));
  },
};

// ================================================================================================
export const analytics: View = {
  title: 'Analytics', width: 'narrow', lede: 'Visitors, page views, project views and contact clicks (Google Analytics 4).',
  render(root) {
    const a = S.site.analytics ?? { measurementId: '', propertyId: '', clientId: '' };
    const live = S.live.site.analytics?.measurementId;
    const range = h('div', { class: 'seg', role: 'group', 'aria-label': 'Date range' }, ...['7 days', '30 days', '90 days'].map((r, i) => h('button', { type: 'button', class: `btn btn-sm ${i === 1 ? 'btn-primary' : 'btn-quiet'}`, disabled: true }, r)));
    const idOk = /^G-[A-Z0-9]{4,}$/.test(a.measurementId);
    const step = (n: string, title: string, status: HTMLElement, ...body: (Node | null)[]) => h('li', { class: 'setup-step' }, h('span', { class: 'state-num' }, n), h('div', { class: 'stack' }, h('div', { class: 'panel-head' }, h('strong', null, title), h('span', { class: 'grow' }), status), ...body));
    root.append(
      h('div', { class: 'toolbar' }, h('span', { class: 'grow' }), range),
      h('div', { class: 'callout callout-info' }, icon('analytics'), h('div', null,
        h('strong', null, live ? 'Tracking is active — reporting is not connected yet' : 'Setup required'),
        h('p', null, live ? `The website sends data to ${live}. Connect reporting to see it here.` : 'No analytics data exists yet, so nothing is shown here — figures are never estimated.'))),
      h('section', { class: 'panel' }, h('h3', { class: 'sub' }, 'Set up in three steps'),
        h('ol', { class: 'setup' },
          step('1', 'Create a GA4 property', pill('In Google Analytics', 'muted'),
            h('p', { class: 'muted small' }, 'In Google Analytics, create a property and a “Web” data stream for the website address. It is free.'),
            h('a', { class: 'link small', href: 'https://analytics.google.com/', target: '_blank', rel: 'noopener' }, 'Open Google Analytics ↗')),
          step('2', 'Turn on tracking', live ? pill('Live', 'ok', 'check') : idOk ? pill('In draft · publish to activate', 'info') : pill('Not set', 'muted'),
            h('p', { class: 'muted small' }, 'Paste the stream’s Measurement ID. After publishing, the website records page views, project views and contact clicks (e-mail, WhatsApp). Nothing loads while this is empty.'),
            field('Measurement ID', input(a.measurementId, (v) => { S.site.analytics = { ...a, measurementId: v.trim().toUpperCase() }; touched(); }, { placeholder: 'G-XXXXXXXXXX' }), a.measurementId && !idOk ? 'This does not look like a Measurement ID (G- followed by letters and numbers).' : 'Public identifier — safe in the website code.')),
          step('3', 'Show the numbers here', pill('Needs your approval', 'warn'),
            h('p', { class: 'muted small' }, 'The studio would ask you to sign in with Google (read-only Analytics permission). It needs the GA4 property ID and a public OAuth client ID from a free Google Cloud project. No password or secret is stored in the repository or on the website. Not switched on yet.'))),
        h('p', { class: 'callout callout-warn small' }, icon('alert', 16), h('span', null, 'Privacy: visitors from the EU/UK may need a consent banner before GA4 runs. Decide this before turning tracking on.'))),
      h('div', { class: 'stats ghosted', 'aria-hidden': 'true' }, ...['Unique visitors', 'Page views', 'Project views', 'Contact clicks'].map((l) => stat(l, '—', 'awaiting setup'))),
      h('div', { class: 'cols-2 ghosted', 'aria-hidden': 'true' }, ...['Visitor activity', 'Most viewed projects', 'Countries', 'Traffic sources', 'Desktop vs mobile'].map((l) => h('section', { class: 'panel' }, h('h3', { class: 'sub' }, l), h('p', { class: 'muted small' }, 'No data')))));
  },
};

// ================================================================================================
let page = 1;
export const history: View = {
  title: 'Version History', width: 'narrow', lede: 'Every published change to the website content. Restore any version into your draft, review it, then publish.',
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
      stateStrip(),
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
