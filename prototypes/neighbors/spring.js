// Retargetable springs on one rAF ticker. set() keeps position and velocity, so interruptions never jump.
export const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const live = new Set();
let frame = 0;
let last = 0;

function tick(t) {
  const dt = Math.min(Math.max((t - last) / 1000, 0), 1 / 30);
  last = t;
  for (const s of [...live]) s.step(dt);
  frame = live.size ? requestAnimationFrame(tick) : 0;
}

export function spring({ k, c, from = 0, eps = 0.001, onUpdate = () => {}, onRest }) {
  const s = {
    x: from,
    v: 0,
    to: from,
    set(to) {
      s.to = to;
      if (reduced.matches) return s.snap(to);
      live.add(s);
      if (!frame) {
        last = performance.now();
        frame = requestAnimationFrame(tick);
      }
      return s;
    },
    snap(v) {
      s.x = s.to = v;
      s.v = 0;
      live.delete(s);
      onUpdate(v);
      onRest?.();
      return s;
    },
    stop() { live.delete(s); },
    step(dt) {
      for (let left = dt; left > 0; left -= 0.004) {
        const h = Math.min(left, 0.004);
        s.v += (-k * (s.x - s.to) - c * s.v) * h;
        s.x += s.v * h;
      }
      if (Math.abs(s.x - s.to) < eps && Math.abs(s.v) < eps * 20) s.snap(s.to);
      else onUpdate(s.x);
    },
  };
  return s;
}

// ---- timed tweens for connection lines: a fixed duration and curve, retargetable from the current value ----
function bezier(x1, y1, x2, y2) {
  const f = (a, b, t) => 3 * a * (1 - t) * (1 - t) * t + 3 * b * (1 - t) * t * t + t * t * t;
  return (x) => {
    if (x <= 0) return 0;
    if (x >= 1) return 1;
    let lo = 0, hi = 1, t = x;
    for (let i = 0; i < 18; i++) { t = (lo + hi) / 2; if (f(x1, x2, t) < x) lo = t; else hi = t; }
    return f(y1, y2, t);
  };
}
export const OUT = bezier(0.23, 1, 0.32, 1);
export const MOVE = bezier(0.65, 0, 0.35, 1);
// same surface as spring (x, to, set, snap, stop), plus set(to, { dur, delay, ease }). Reduced motion lands at once.
export function tween({ from = 0, onUpdate = () => {} } = {}) {
  const s = {
    x: from, to: from, x0: from, t0: 0, dur: 1, delay: 0, ease: OUT,
    set(to, { dur = 200, delay = 0, ease = OUT } = {}) {
      if (reduced.matches) return s.snap(to);
      if (to === s.to && (live.has(s) || s.x === to)) return s;
      Object.assign(s, { to, x0: s.x, t0: performance.now(), dur, delay, ease });
      live.add(s);
      if (!frame) { last = performance.now(); frame = requestAnimationFrame(tick); }
      return s;
    },
    snap(v) { s.x = s.to = s.x0 = v; live.delete(s); onUpdate(v); return s; },
    stop() { live.delete(s); },
    step() {
      const u = Math.min(1, (performance.now() - s.t0 - s.delay) / s.dur);
      if (u < 0) return;
      s.x = s.x0 + (s.to - s.x0) * s.ease(u);
      if (u >= 1) { s.x = s.to; live.delete(s); }
      onUpdate(s.x);
    },
  };
  return s;
}
