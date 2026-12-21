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
