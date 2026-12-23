// Phone: the case study layer is a bottom sheet with three detents. It follows the finger, then springs to the nearest detent,
// and a flick above 0.5 px/ms goes one detent further. Content scrolls only at the full detent.
import { spring, reduced } from './spring.js';

export const DETENTS = ['peek', 'half', 'full'];

export function createSheet(el, scroller, { onDetent, onDismiss, onDrag } = {}) {
  let name = 'hidden';
  let H = innerHeight;
  const height = () => el.offsetHeight || H * 0.92;
  // peek shows the handle and the header and nothing else: its height is measured from the header's bottom edge plus the dock that sits over the sheet, in whole pixels
  const dockH = () => document.querySelector('.dock')?.offsetHeight || 62;
  const headBottom = () => { const h = el.querySelector('#runhead'); return h ? Math.ceil(h.getBoundingClientRect().bottom - el.getBoundingClientRect().top) : 70; };
  let peekHead = 70;
  const measure = () => { const hb = headBottom(); if (hb > 20 && hb < 140) peekHead = hb; el.style.setProperty('--peek', `${peekHead}px`); };
  const shown = (d) => Math.round({ peek: peekHead + dockH() - 1, half: H * 0.5, full: H * 0.92 }[d] ?? 0);
  const yOf = (d) => Math.round(height() - shown(d));
  const y = spring({
    k: 380, c: 38, from: 1e4, eps: 0.2,
    onUpdate: (v) => { el.style.transform = `translate3d(0,${Math.round(v)}px,0)`; onDrag?.(v, height()); },
  });
  const sync = () => { el.dataset.detent = name; scroller.style.overflowY = name === 'full' ? 'auto' : 'hidden'; };

  function to(d, { snap = false } = {}) {
    H = innerHeight;
    if (d !== 'hidden') measure();
    if (y.x > 5000) y.snap(height() + 12);
    const was = name;
    name = d;
    sync();
    if (d === 'hidden') { y.set(height() + 12); if (snap || reduced.matches) y.snap(height() + 12); }
    else if (snap) y.snap(yOf(d)); else y.set(yOf(d));
    // reduced motion: no travel, a short fade so the change still reads
    if (reduced.matches && !snap && d !== 'hidden' && was !== d) el.animate({ opacity: [0.6, 1] }, { duration: 120, easing: 'ease-out' });
    if (was !== d) onDetent?.(d, was);
  }

  // gestures: the grip always drags. Content drags the sheet below full, and at the top of the scroll when pulled down.
  let g = null;
  el.addEventListener('touchstart', (e) => {
    if (name === 'hidden' || e.touches.length > 1) return;
    const grip = !!e.target.closest('.layer-grip, #runhead, .sheet-head');
    g = { y0: e.touches[0].clientY, y: e.touches[0].clientY, base: y.x, mode: grip ? 'sheet' : 'undecided', prev: e.touches[0].clientY, top: null, grip, target: e.target, moved: false, samples: [[performance.now(), e.touches[0].clientY]] };
    y.stop();
  }, { passive: true });
  el.addEventListener('touchmove', (e) => {
    if (!g) return;
    const ty = e.touches[0].clientY;
    const dy = ty - g.y0;
    if (g.mode === 'undecided') {
      if (Math.abs(dy) < 6) return;
      const canScroll = name === 'full' && (scroller.scrollTop > 0 || dy < 0);
      g.mode = canScroll ? 'scroll' : 'sheet';
    }
    g.samples.push([performance.now(), ty]);
    if (g.samples.length > 12) g.samples.shift();
    // scroll to drag: at the full detent, once the content is at its top and the same finger keeps moving down more than 6px, the drag takes
    // over from where the content stopped (no jump), with the finger's velocity carried on
    if (g.mode === 'scroll' && name === 'full') {
      if (scroller.scrollTop > 0 || ty <= g.prev) g.top = null;
      else if (g.top == null) g.top = g.prev;
      if (g.top != null && ty - g.top > 6) { g.mode = 'sheet'; g.y0 = g.top; g.base = y.x; y.stop(); }
    }
    g.prev = ty;
    if (g.mode !== 'sheet') return;
    e.preventDefault();
    g.moved = true;
    el.dataset.drag = '';
    const lo = yOf('full');
    let v = g.base + dy;
    if (v < lo) v = lo - (lo - v) * 0.35; // rubber band above full: the sheet follows at .35
    y.snap(v);
  }, { passive: false });
  const end = () => {
    if (!g) return;
    const s = g.samples;
    const was = g;
    g = null;
    delete el.dataset.drag;
    if (was.mode !== 'sheet' || !was.moved) {
      if (name === 'hidden') return;
      // a tap on the handle or header while peeking opens the sheet to half. Controls keep their own taps.
      if (name === 'peek' && was.grip && !was.target?.closest?.('a, button')) return to('half');
      y.set(yOf(name));
      return;
    } // a tap moves nothing, but it may have caught the sheet in flight
    // velocity over the last 90ms only: a finger that paused before lifting is not a flick
    const t1 = s.length ? s[s.length - 1][0] : 0;
    const stale = performance.now() - t1 > 160; // the finger rested before lifting
    const recent = stale ? [] : s.filter(([t]) => t1 - t <= 90);
    const vel = recent.length > 1 ? (recent[recent.length - 1][1] - recent[0][1]) / Math.max(1, recent[recent.length - 1][0] - recent[0][0]) : 0; // px per ms, down is positive
    const at = [...DETENTS].map((d) => ({ d, off: yOf(d) }));
    const proj = y.x + vel * 140;
    let best = at.reduce((a, b) => (Math.abs(b.off - proj) < Math.abs(a.off - proj) ? b : a));
    if (Math.abs(vel) > 0.5) {
      // a flick goes exactly one stop on from where the sheet was, and only a flick down from peek dismisses
      const i = DETENTS.indexOf(name === 'hidden' ? 'peek' : name);
      const nx = vel < 0 ? Math.min(2, i + 1) : Math.max(-1, i - 1);
      if (nx < 0) return dismiss();
      best = at[nx];
    } else if (proj > yOf('peek') + 70) return dismiss();
    // the finger's velocity goes into the spring, capped so it can never carry past the stop (ω·distance for k 380)
    const run = yOf(best.d) - y.x;
    to(best.d);
    if (Math.sign(vel) === Math.sign(run) && vel) y.v = Math.sign(vel) * Math.min(Math.abs(vel) * 1000, 17 * Math.abs(run));
  };
  const dismiss = () => { to('hidden'); onDismiss?.(); };
  el.addEventListener('touchend', end);
  el.addEventListener('touchcancel', end);
  let W0 = innerWidth;
  // the on-screen keyboard shrinks the viewport without changing its width: the sheet keeps its detents rather than jumping
  addEventListener('resize', () => { if (innerWidth === W0 && innerHeight < H - 150) return; W0 = innerWidth; H = innerHeight; if (name !== 'hidden') { measure(); y.snap(yOf(name)); } });

  return { to, get name() { return name; }, get y() { return y; }, dismiss, shownPx: shown };
}
