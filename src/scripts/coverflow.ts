// Selected Work carousel behaviour — shared by the website (CoverflowCarousel.astro) and the admin's live
// preview. Timings come from the root's data attributes (src/data/slider.ts → data-autoplay, data-first,
// data-interval, data-move); everything visual is CSS (src/styles/coverflow.css).
//
// Autoplay: the first move comes `first` ms after a carousel becomes mostly visible, later ones every
// `interval` ms. It pauses on hover, focus, touch, off screen, in a hidden tab, with the pause button and
// with prefers-reduced-motion. Every move sets the final state at once; CSS transitions animate it, so
// rapid clicks simply retarget the motion. Cards are not interactive (a visual showcase); only the
// arrows, dots, pause button, keyboard arrows and swipe move the carousel.
// Returns a function that removes every timer, observer and listener (used by the admin preview).
export function initCoverflow(root: HTMLElement): () => void {
  const cards = [...root.querySelectorAll<HTMLElement>('[data-cf-card]')];
  const count = cards.length;
  if (count < 2) return () => {};
  const ac = new AbortController();
  const on = { signal: ac.signal };
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  const num = (v: string | undefined, d: number) => (Number.isFinite(Number(v)) && v !== undefined && v !== '' ? Number(v) : d);
  const DWELL = num(root.dataset.interval, 2500), FIRST = num(root.dataset.first, 1500), MOVE = num(root.dataset.move, 350);
  const autoplay = root.dataset.autoplay !== 'false';

  const captions = [...root.querySelectorAll<HTMLElement>('[data-cf-caption]')];
  const dots = [...root.querySelectorAll<HTMLButtonElement>('[data-cf-dot]')];
  const current = root.querySelector<HTMLElement>('[data-cf-current]');
  const toggle = root.querySelector<HTMLButtonElement>('[data-cf-toggle]');
  const live = root.querySelector<HTMLElement>('[data-cf-captions]');
  const stage = root.querySelector<HTMLElement>('[data-cf-stage]')!;
  const track = root.querySelector<HTMLElement>('[data-cf-track]')!;
  const reach = count >= 5 ? 2 : 1;
  const paused = new Set<string>(['offscreen', ...(calm.matches ? ['calm'] : []), ...(autoplay ? [] : ['off'])]);
  let index = 0, timer = 0, started = false, touchTimer = 0;

  // Position of card i relative to the centre: 0 = centre, ±1 / ±2 = beside it, 'h' = in the stack behind
  const posOf = (i: number) => {
    let o = (((i - index) % count) + count) % count;
    if (o > count / 2) o -= count;
    return Math.abs(o) <= reach ? String(o) : 'h';
  };

  // Layering: the incoming centre card is on top at once and the outgoing one directly below it, so the
  // new card always glides over the old one. A card that travels through the stack (into or out of the
  // hidden stack, across the centre, or several places at once) stays at the very back for the whole
  // move and only takes its new layer when it has arrived — it can never cross in front of a card.
  const LAYER: Record<string, number> = { '0': 5, '1': 4, '-1': 4, '2': 3, '-2': 3, h: 1 };
  const raise = cards.map(() => 0);
  const show = (i: number) => {
    index = ((i % count) + count) % count;
    cards.forEach((c, k) => {
      const active = k === index;
      const from = c.dataset.pos!, to = posOf(k);
      c.dataset.pos = to;
      clearTimeout(raise[k]);
      const a = Number(from), b = Number(to);
      const through = from === 'h' || to === 'h' || Math.abs(a - b) > 1 || a * b < 0;
      if (from === to || to === '0' || !through) c.style.zIndex = String(LAYER[to]);
      else { c.style.zIndex = '0'; raise[k] = window.setTimeout(() => { c.style.zIndex = String(LAYER[to]); }, MOVE); }
      if (active) c.removeAttribute('aria-hidden'); else c.setAttribute('aria-hidden', 'true');
      captions[k]?.classList.toggle('is-active', active);
      if (active) captions[k]?.removeAttribute('aria-hidden'); else captions[k]?.setAttribute('aria-hidden', 'true');
      if (active) dots[k]?.setAttribute('aria-current', 'true'); else dots[k]?.removeAttribute('aria-current');
    });
    if (current) current.textContent = String(index + 1).padStart(2, '0');
  };

  const stop = () => { clearTimeout(timer); timer = 0; };
  const schedule = () => {
    stop();
    if (paused.size) return;
    timer = window.setTimeout(() => { started = true; show(index + 1); schedule(); }, started ? DWELL : FIRST);
  };
  const pause = (why: string) => { paused.add(why); stop(); root.classList.add('is-paused'); };
  const resume = (why: string) => {
    paused.delete(why);
    root.classList.toggle('is-paused', paused.size > 0);
    if (!paused.size) schedule();
  };
  // Manual moves are announced (autoplay is not) and restart the interval
  const go = (i: number) => { live?.setAttribute('aria-live', 'polite'); show(i); schedule(); };

  root.querySelector('[data-cf-prev]')?.addEventListener('click', () => go(index - 1), on);
  root.querySelector('[data-cf-next]')?.addEventListener('click', () => go(index + 1), on);
  dots.forEach((d, k) => d.addEventListener('click', () => go(k), on));

  if (toggle) {
    const sync = () => {
      const off = paused.has('user');
      toggle.setAttribute('aria-label', off ? toggle.dataset.labelPlay! : toggle.dataset.labelPause!);
      toggle.classList.toggle('is-off', off);
    };
    toggle.addEventListener('click', () => { if (paused.has('user')) resume('user'); else pause('user'); sync(); }, on);
    toggle.hidden = calm.matches || !autoplay;
  }

  root.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowLeft') { e.preventDefault(); go(index - 1); }
    else if (e.key === 'ArrowRight') { e.preventDefault(); go(index + 1); }
  }, on);
  // Hover pauses only when the mouse really moves over the carousel — not when the page is scrolled
  // under a resting cursor (browsers report that as a hover too, which held carousels still)
  root.addEventListener('pointermove', (e) => { if (e.pointerType === 'mouse' && (e.movementX || e.movementY) && !paused.has('hover')) pause('hover'); }, on);
  root.addEventListener('pointerleave', (e) => { if (e.pointerType === 'mouse') resume('hover'); }, on);
  root.addEventListener('focusin', () => pause('focus'), on);
  root.addEventListener('focusout', (e) => {
    if (root.contains(e.relatedTarget as Node)) return;
    resume('focus'); live?.setAttribute('aria-live', 'off');
  }, on);

  // Drag / swipe: the stack follows the pointer a little, then moves one card on release
  let x0 = 0, y0 = 0, dx = 0, dragging = false, moved = false;
  stage.addEventListener('pointerdown', (e) => {
    if (e.button) return;
    x0 = e.clientX; y0 = e.clientY; dx = 0; dragging = true; moved = false;
    if (e.pointerType !== 'mouse') { clearTimeout(touchTimer); pause('touch'); }
  }, on);
  addEventListener('pointermove', (e) => {
    if (!dragging) return;
    dx = e.clientX - x0;
    if (!moved && Math.abs(dx) > 8 && Math.abs(dx) > Math.abs(e.clientY - y0)) { moved = true; root.classList.add('is-dragging'); }
    if (moved) track.style.translate = `${Math.max(-60, Math.min(60, dx * 0.3))}px 0`;
  }, { passive: true, signal: ac.signal });
  const end = (e: PointerEvent) => {
    if (!dragging) return;
    dragging = false;
    root.classList.remove('is-dragging');
    track.style.translate = '';
    if (moved && Math.abs(dx) > 40) go(index + (dx < 0 ? 1 : -1));
    if (e.pointerType !== 'mouse') touchTimer = window.setTimeout(() => resume('touch'), 1200);
  };
  addEventListener('pointerup', end, on);
  addEventListener('pointercancel', end, on);

  // Only carousels that are mostly visible play; a hidden tab pauses them too
  const io = new IntersectionObserver(([e]) => { if (e?.isIntersecting) resume('offscreen'); else pause('offscreen'); }, { threshold: 0.55 });
  io.observe(root);
  document.addEventListener('visibilitychange', () => { if (document.hidden) pause('tab'); else resume('tab'); }, on);
  calm.addEventListener('change', () => {
    if (toggle) toggle.hidden = calm.matches || !autoplay;
    if (calm.matches) pause('calm'); else resume('calm');
  }, on);

  root.classList.add('is-ready');
  show(0);

  return () => {
    ac.abort(); io.disconnect(); stop(); clearTimeout(touchTimer); raise.forEach(clearTimeout);
    root.classList.remove('is-ready', 'is-paused', 'is-dragging');
  };
}
