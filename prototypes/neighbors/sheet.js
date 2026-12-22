// Phone: the case study layer is a bottom sheet with three detents. It follows the finger, then springs to the nearest detent,
// and a flick above 0.5 px/ms goes one detent further. Content scrolls only at the full detent.
import { spring, reduced } from './spring.js';

export const DETENTS = ['peek', 'half', 'full'];

export function createSheet(el, scroller, { onDetent, onDismiss, onDrag } = {}) {
  let name = 'hidden';
  let H = innerHeight;
  const height = () => el.offsetHeight || H * 0.92;
  const shown = (d) => ({ peek: 148, half: H * 0.5, full: H * 0.92 }[d] ?? 0);
  const yOf = (d) => height() - shown(d);
  const y = spring({
    k: 300, c: 30, from: 1e4, eps: 0.2,
    onUpdate: (v) => { el.style.transform = `translate3d(0,${v.toFixed(1)}px,0)`; onDrag?.(v, height()); },
  });
  const sync = () => { el.dataset.detent = name; scroller.style.overflowY = name === 'full' ? 'auto' : 'hidden'; };

  function to(d, { snap = false } = {}) {
    H = innerHeight;
    if (y.x > 5000) y.snap(height() + 12);
    const was = name;
    name = d;
    sync();
    if (d === 'hidden') { y.set(height() + 12); if (snap || reduced.matches) y.snap(height() + 12); }
    else if (snap) y.snap(yOf(d)); else y.set(yOf(d));
    if (was !== d) onDetent?.(d, was);
  }

  // gestures: the grip always drags. Content drags the sheet below full, and at the top of the scroll when pulled down.
  let g = null;
  el.addEventListener('touchstart', (e) => {
    if (name === 'hidden' || e.touches.length > 1) return;
    const grip = !!e.target.closest('.layer-grip, #runhead, .sheet-head');
    g = { y0: e.touches[0].clientY, y: e.touches[0].clientY, base: y.x, mode: grip ? 'sheet' : 'undecided', moved: false, samples: [[performance.now(), e.touches[0].clientY]] };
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
    if (g.mode !== 'sheet') return;
    e.preventDefault();
    g.moved = true;
    g.samples.push([performance.now(), ty]);
    if (g.samples.length > 12) g.samples.shift();
    const lo = yOf('full');
    let v = g.base + dy;
    if (v < lo) v = lo - (lo - v) * 0.25; // rubber band above full
    y.snap(v);
  }, { passive: false });
  const end = () => {
    if (!g) return;
    const s = g.samples;
    const was = g;
    g = null;
    if (was.mode !== 'sheet' || !was.moved) { if (name !== 'hidden') y.set(yOf(name)); return; } // a tap moves nothing, but it may have caught the sheet in flight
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
    to(best.d);
  };
  const dismiss = () => { to('hidden'); onDismiss?.(); };
  el.addEventListener('touchend', end);
  el.addEventListener('touchcancel', end);
  addEventListener('resize', () => { H = innerHeight; if (name !== 'hidden') y.snap(name === 'hidden' ? height() + 12 : yOf(name)); });

  return { to, get name() { return name; }, get y() { return y; }, dismiss, shownPx: shown };
}
