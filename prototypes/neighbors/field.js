// The field: all 82 sentences placed by similarity, filling the viewport. Canvas draws contours, edges, points and the ride dot.
// Every word is DOM (labels.js). One spring camera [zoom, centre x, centre y]. At rest the focus is the opening line.
import { GROUPS } from '../nearest/corpus.js';
import { groupTextColor, dot as dotp } from './engine.js';
import { WORKS, BY_ID, HERO_ID, members, bridges, heroWorks, fmt } from './graph.js';
import { spring, reduced } from './spring.js';
import { solve, LEVELS } from './contours.js';
import { createLabels } from './labels.js';

const INK = '#131A22';
const INK3 = '#66707B';
const rgba = (hex, a) => `rgba(${[1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)).join(',')},${a})`;
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));

export function drawMark(ctx, mark, x, y, r, color) {
  ctx.beginPath();
  ctx.fillStyle = ctx.strokeStyle = color;
  const poly = (pts) => {
    pts.forEach(([px, py], i) => ctx[i ? 'lineTo' : 'moveTo'](x + px * r, y + py * r));
    ctx.closePath();
    ctx.fill();
  };
  if (mark === 'circle') { ctx.arc(x, y, r, 0, 7); ctx.fill(); }
  else if (mark === 'ring') { ctx.lineWidth = 1.4; ctx.arc(x, y, r * 0.9, 0, 7); ctx.stroke(); }
  else if (mark === 'triangle') poly([[0, -1.15], [1.05, 0.78], [-1.05, 0.78]]);
  else if (mark === 'tri-down') poly([[0, 1.15], [1.05, -0.78], [-1.05, -0.78]]);
  else if (mark === 'square') poly([[-0.85, -0.85], [0.85, -0.85], [0.85, 0.85], [-0.85, 0.85]]);
  else if (mark === 'diamond') poly([[0, -1.15], [1.15, 0], [0, 1.15], [-1.15, 0]]);
  else if (mark === 'hex') poly([0, 1, 2, 3, 4, 5].map((k) => [Math.sin((k * Math.PI) / 3) * 1.08, -Math.cos((k * Math.PI) / 3) * 1.08]));
  else if (mark === 'star') poly([0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map((k) => { const d = k % 2 ? 0.54 : 1.22; return [Math.sin((k * Math.PI) / 5) * d, -Math.cos((k * Math.PI) / 5) * d]; }));
  else {
    ctx.lineWidth = 1.4;
    const d = mark === 'plus' ? [[0, -1, 0, 1], [-1, 0, 1, 0]] : [[-0.8, -0.8, 0.8, 0.8], [0.8, -0.8, -0.8, 0.8]];
    d.forEach(([a, b, c, e]) => { ctx.moveTo(x + a * r, y + b * r); ctx.lineTo(x + c * r, y + e * r); });
    ctx.stroke();
  }
}

// Fit the layout to the box, then pin the opening line to `hero`. UMAP has no orientation, so turn it to match the box.
function place(P, layout, W, H, m, hero, heroAt, clear = null, keep = []) {
  let pts = P.map((p) => [...layout[p.row]]);
  const bounds = () => [0, 1].map((k) => [Math.min(...pts.map((q) => q[k])), Math.max(...pts.map((q) => q[k]))]);
  const [x0, x1, y0, y1] = [m.l, W - m.r, m.t, H - m.b];
  let [bx, by] = bounds();
  if ((bx[1] - bx[0] > by[1] - by[0]) !== (x1 - x0 > y1 - y0)) pts = pts.map(([x, y]) => [y, -x]);
  [bx, by] = bounds();
  pts = pts.map(([x, y]) => [x0 + ((x - bx[0]) / (bx[1] - bx[0])) * (x1 - x0), y1 - ((y - by[0]) / (by[1] - by[0])) * (y1 - y0)]);
  // blend toward rank order on each axis: the dense core gets room, empty space closes, order holds
  for (const [k, lo, hi] of [[0, x0, x1], [1, y0, y1]])
    [...pts.keys()].sort((i, j) => pts[i][k] - pts[j][k]).forEach((i, rank) => {
      pts[i][k] = 0.2 * pts[i][k] + 0.8 * (lo + (rank / (pts.length - 1)) * (hi - lo));
    });
  // the opening line lands exactly on its mark: a monotone warp, so left-right and up-down order hold
  const warp = (v, from, lo, hi, to) => (v <= from ? lo + ((v - lo) / (from - lo)) * (to - lo) : to + ((v - from) / (hi - from)) * (hi - to));
  const h = pts[hero];
  const [hx, hy] = h;
  pts = pts.map(([x, y]) => [warp(x, hx, x0, x1, heroAt[0]), warp(y, hy, y0, y1, heroAt[1])]);
  const d = W < 600 ? 22 : 24;
  for (let it = 0; it < 60; it++)
    for (let i = 0; i < pts.length; i++)
      for (let j = i + 1; j < pts.length; j++) {
        const dx = pts[j][0] - pts[i][0];
        const dy = pts[j][1] - pts[i][1];
        const r = Math.hypot(dx, dy);
        if (r > 0 && r < d) {
          const k = (d - r) / 2 / r;
          const a = i === hero ? 0 : j === hero ? 2 : 1; // the opening line holds its place
          const b = j === hero ? 0 : i === hero ? 2 : 1;
          pts[i][0] -= dx * k * a; pts[i][1] -= dy * k * a;
          pts[j][0] += dx * k * b; pts[j][1] += dy * k * b;
        }
      }
  // the opening line's neighbours stay visible: any that fall under the statement step out below or beside it
  if (clear)
    for (const i of keep) {
      const [x, y] = pts[i];
      if (x > clear.x && x < clear.x + clear.w && y > clear.y && y < clear.y + clear.h) {
        const below = clear.y + clear.h + 26 - y;
        const right = clear.x + clear.w + 26 - x;
        if (below < right) pts[i][1] += below; else pts[i][0] += right;
      }
    }
  return pts;
}

const overlap = (a, b) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;

// First free spot around (x, y), nearest rings first. Labels never overlap labels, and avoid marks when they can.
function spot(x, y, w, h, taken, marks, W, H, from = 8) {
  for (const strict of [true, false])
    for (let r = from; r < 220; r += 5)
      for (const deg of [0, 180, -90, 90, -35, 35, -145, 145, -65, 65, -115, 115]) {
        const c = Math.cos((deg * Math.PI) / 180);
        const s = Math.sin((deg * Math.PI) / 180);
        const box = { x: x + c * r - (w * (1 - c)) / 2, y: y + s * r - (h * (1 - s)) / 2, w, h };
        if (box.x < 6 || box.y < 6 || box.x + w > W - 6 || box.y + h > H - 6) continue;
        if (taken.some((t) => overlap(t, box))) continue;
        if (strict && marks.some(([mx, my]) => overlap(box, { x: mx - 5, y: my - 5, w: 10, h: 10 }))) continue;
        return box;
      }
  return null;
}

const project = (at, [z, mx, my], W, H) => at.map(([x, y]) => [W / 2 + (x - mx) * z, H / 2 + (y - my) * z]);

// a quadratic bow, always curving away from the centre of the field
function curvePoints(at, a, b, mid) {
  const [x1, y1] = at[a];
  const [x2, y2] = at[b];
  let nx = -(y2 - y1) * 0.12;
  let ny = (x2 - x1) * 0.12;
  if (((x1 + x2) / 2 - mid[0]) * nx + ((y1 + y2) / 2 - mid[1]) * ny < 0) { nx = -nx; ny = -ny; }
  return [x1, y1, (x1 + x2) / 2 + nx * 2, (y1 + y2) / 2 + ny * 2, x2, y2];
}

export function createField(root, { P, E }) {
  const canvas = root.querySelector('#field');
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  const $ = (s) => root.querySelector(s);
  const statement = $('#statement');
  const live = $('#sparse');
  const hero = P.findIndex((p) => p.id === HERO_ID);
  const fan = heroWorks(P, 5).map((n, rank) => ({ ...n, rank, i: P.indexOf(n.b) }));
  const near5 = new Set(fan.map((n) => n.to));
  const idx = new Map(P.map((p, i) => [p.id, i]));
  const workAt = new Map(WORKS.flatMap((w) => members(w.id, P).map((p) => [idx.get(p.id), w.id])));
  const pickable = [...workAt.keys()];
  const links = [];
  const seen = new Set();
  for (const w of WORKS)
    for (const b of bridges(w.id, P)) {
      const key = [b.a.id, b.b.id].sort().join();
      if (!seen.has(key)) { seen.add(key); links.push([idx.get(b.a.id), idx.get(b.b.id)]); }
    }
  const TERRS = [
    ['Projects', (p) => ['opensight', 'serenade', 'wildfire', 'algae'].includes(p.g)],
    ['Roles', (p) => p.g === 'work'],
    ['Impact', (p) => p.g === 'impact'],
  ];
  const terrIdx = TERRS.map(([, f]) => P.map((p, i) => (f(p) ? i : -1)).filter((i) => i >= 0));
  const L = createLabels($('#labels'), $('#terr'), {
    works: WORKS.map((w) => ({ id: w.id, name: w.name, fan: near5.has(w.id), color: near5.has(w.id) ? groupTextColor(w.g) : '' })),
    terrs: TERRS.map(([name]) => ({ name })),
    fan: fan.map((n) => ({ first: n.rank === 0, text: fmt(n.score), color: groupTextColor(BY_ID[n.to].g) })),
  });
  const els = { bar: $('.bar'), pill: $('.pill'), zoom: $('.zoom'), figcap: $('#figcap'), dock: $('.dock') };

  // ---- geometry ----
  let W = 0;
  let H = 0;
  let base = []; // fixed layout in this viewport
  let drift = []; // base plus the ambient wander, per frame
  let sx = new Float32Array(P.length);
  let sy = new Float32Array(P.length);
  let mid = [0, 0];
  let heroAt = [0, 0];
  let box = { x: 0, y: 0, w: 0, h: 0 }; // opening statement, screen px
  const FIT = [1, 0, 0];
  let target = [1, 0, 0]; // camera destination
  let cursor = null;
  const par = [0, 0];
  let stacked = false;
  let phone = false;

  const amp = P.map((_, i) => ({ T: 9 + ((i * 7) % 6), ph: i * 2.399, k: 1.3 + (i % 3) * 0.17 }));
  const wander = (i, t) => (i === hero || reduced.matches ? [0, 0] : [1.0 * Math.sin((2 * Math.PI * t) / amp[i].T + amp[i].ph), 1.0 * Math.sin((2 * Math.PI * t) / (amp[i].T * amp[i].k) + amp[i].ph * 1.7)]);

  // ---- render scheduling: on demand, plus a throttled ambient that sleeps when nobody is there ----
  let queued = 0;
  let ambient = 0;
  let lastInput = performance.now();
  const request = () => { queued ||= requestAnimationFrame((t) => { queued = 0; render(t); }); };
  const sp = (k, c, from, eps) => spring({ k, c, from, eps, onUpdate: () => { request(); moved(); } });
  const cam = [sp(120, 22, 1, 0.002), sp(120, 22, 0, 0.1), sp(120, 22, 0, 0.1)];
  const camNow = () => cam.map((s) => s.x);
  let settle = 0;
  const moved = () => { clearTimeout(settle); settle = setTimeout(arrange, 140); syncZoom(); };

  function wake() {
    lastInput = performance.now();
    if (!ambient && !reduced.matches && !document.hidden) { ambient = setTimeout(tick, 33); }
  }
  function tick() {
    ambient = 0;
    if (document.hidden || reduced.matches || performance.now() - lastInput > 20000) return;
    request();
    ambient = setTimeout(tick, 33);
  }
  document.addEventListener('visibilitychange', () => (document.hidden ? (clearTimeout(ambient), (ambient = 0)) : wake()));
  for (const ev of ['pointermove', 'pointerdown', 'keydown', 'wheel']) addEventListener(ev, wake, { passive: true });

  // ---- contours: cached per focus, re-solved from the drifted points at most 4 times a second ----
  const WORLD = () => ({ x0: -0.15 * W, y0: -0.15 * H, x1: 1.15 * W, y1: 1.15 * H });
  let focus = hero;
  let focusScores = P.map((p) => dotp(P[hero].v, p.v));
  let sets = { now: null, old: null, at: 0, dur: 250 };
  let lastSolve = 0;
  function resolve(dur = 250, pts = base) {
    const next = solve(pts, focusScores, WORLD());
    sets = { old: dur ? sets.now : null, now: next, at: performance.now(), dur };
    lastSolve = performance.now();
  }
  const strokeSets = (t) => {
    const f = sets.old ? clamp((t - sets.at) / sets.dur) : 1;
    if (f >= 1) sets.old = null;
    const z = cam[0].x;
    // the lines fade with distance from the focus, so the rings read as ripples from the opening line
    const [fx, fy] = base[focus];
    const R = 0.62 * Math.max(W, H);
    const shade = (peak) => { const g = ctx.createRadialGradient(fx, fy, 0, fx, fy, R); g.addColorStop(0, `rgba(19,26,34,${peak})`); g.addColorStop(1, `rgba(19,26,34,${peak * 0.22})`); return g; };
    const paint = (set, a) => {
      if (!set || a <= 0.01) return;
      ctx.globalAlpha = a;
      for (const { level, path } of set) {
        const ring = level === LEVELS[LEVELS.length - 1];
        ctx.lineWidth = (ring ? 1.5 : 1) / z;
        ctx.strokeStyle = ring ? ringShade : lineShade;
        ctx.stroke(path);
      }
      ctx.globalAlpha = 1;
    };
    const lineShade = shade(0.24);
    const ringShade = shade(0.5);
    paint(sets.old, 1 - f);
    paint(sets.now, f);
  };

  // ---- drawing ----
  const ride = { at: 0, n: 0, running: false };
  function render(t) {
    if (!base.length) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    if (canvas.width !== Math.round(W * dpr) || canvas.height !== Math.round(H * dpr)) {
      canvas.width = Math.round(W * dpr);
      canvas.height = Math.round(H * dpr);
    }
    const [z, cx, cy] = camNow();
    const sec = t / 1000;
    for (let i = 0; i < P.length; i++) {
      const [dx, dy] = wander(i, sec);
      drift[i] = [base[i][0] + dx, base[i][1] + dy];
      sx[i] = W / 2 + (drift[i][0] - cx) * z;
      sy[i] = H / 2 + (drift[i][1] - cy) * z;
    }
    if (ambient && !reduced.matches && t - lastSolve > 250) resolve(250, drift);

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);
    // contours live in world space under the camera
    ctx.save();
    ctx.setTransform(dpr * z, 0, 0, dpr * z, dpr * (W / 2 - cx * z), dpr * (H / 2 - cy * z));
    strokeSets(t);
    ctx.restore();

    // work-to-work bridges, barely there
    ctx.lineWidth = 0.75;
    ctx.strokeStyle = 'rgba(19,26,34,0.055)';
    ctx.beginPath();
    const atAll = P.map((_, i) => [sx[i], sy[i]]);
    for (const [a, b] of links) { const [x1, y1, qx, qy, x2, y2] = curvePoints(atAll, a, b, [W / 2, H / 2]); ctx.moveTo(x1, y1); ctx.quadraticCurveTo(qx, qy, x2, y2); }
    ctx.stroke();

    // the opening line's five edges, each in its target's colour
    const at = P.map((_, i) => [sx[i], sy[i]]);
    const bow = (n) => curvePoints(at, hero, n.i, [W / 2, H / 2]);
    for (const n of fan) {
      const [x1, y1, qx, qy, x2, y2] = bow(n);
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.quadraticCurveTo(qx, qy, x2, y2);
      ctx.lineWidth = n.rank === 0 ? 1.6 : 1.1;
      ctx.strokeStyle = rgba(groupTextColor(BY_ID[n.to].g), n.rank === 0 ? 0.85 : 0.6);
      ctx.stroke();
    }

    // points
    const sources = new Set(fan.map((n) => n.i));
    P.forEach((q, i) => {
      if (i === hero) return;
      const G = GROUPS[q.g];
      const work = workAt.has(i);
      const r = sources.has(i) ? 4.5 : 3.5;
      drawMark(ctx, G.mark, sx[i], sy[i], r, work ? rgba(G.color, 1) : rgba(q.g === 'skills' || q.g === 'contact' || q.id.startsWith('copy.') ? INK3 : G.color, 0.5));
    });
    // opening line: filled, ringed
    drawMark(ctx, 'circle', sx[hero], sy[hero], 4.5, INK);
    ctx.beginPath();
    ctx.arc(sx[hero], sy[hero], 10, 0, 7);
    ctx.lineWidth = 1.3;
    ctx.strokeStyle = INK;
    ctx.stroke();
    // 24px leader from the statement to the ring
    {
      const [lx, ly] = leaderStart();
      const dx = sx[hero] - lx;
      const dy = sy[hero] - ly;
      const d = Math.hypot(dx, dy) || 1;
      ctx.beginPath();
      ctx.moveTo(lx, ly);
      ctx.lineTo(sx[hero] - (dx / d) * 11, sy[hero] - (dy / d) * 11);
      ctx.lineWidth = 1.3;
      ctx.strokeStyle = INK;
      ctx.stroke();
    }

    // the ride: one dot, hero to target, every six seconds in score order
    if (!reduced.matches && ambient) {
      if (!ride.at) ride.at = t - 3500;
      if (!ride.running && t - ride.at > 6000) { ride.running = true; ride.at = t; }
      if (ride.running) {
        const u = clamp((t - ride.at) / 1400);
        if (u >= 1) { ride.running = false; ride.n++; ride.at = t; }
        else {
          const [x1, y1, qx, qy, x2, y2] = bow(fan[ride.n % fan.length]);
          const e = u * u * (3 - 2 * u);
          const v = 1 - e;
          drawMark(ctx, 'circle', v * v * x1 + 2 * v * e * qx + e * e * x2, v * v * y1 + 2 * v * e * qy + e * e * y2, 2, INK);
        }
      }
    }

    if (cursor !== null) {
      ctx.beginPath();
      ctx.arc(sx[cursor], sy[cursor], 9, 0, 7);
      ctx.lineWidth = 1.5;
      ctx.strokeStyle = INK;
      ctx.stroke();
    }

    // DOM follows by transform
    for (const l of L.W) L.put(l, sx[l.i] + l.dx, sy[l.i] + l.dy);
    TERRS.forEach((_, k) => { const c = cen(k, z, cx, cy); L.put(L.T[k], c[0] - L.T[k].w / 2, c[1] - L.T[k].h / 2); });
    for (const [k, n] of fan.entries()) {
      const [x, y] = chipAt(bow(n));
      L.put(L.S[k], x - L.S[k].w / 2, y - L.S[k].h / 2);
    }
    placeStatement(z, cx, cy);
    if (cursor !== null) { tag.style.transform = `translate3d(${Math.max(8, Math.min(sx[cursor] - tag.offsetWidth / 2, W - tag.offsetWidth - 8))}px,${sy[cursor] > 60 ? sy[cursor] - 38 : sy[cursor] + 16}px,0)`; }
  }
  const cenWorld = [];
  const cen = (k, z, cx, cy) => [W / 2 + (cenWorld[k][0] - cx) * z, H / 2 + (cenWorld[k][1] - cy) * z];

  // a score sits on its edge, at least 30px from the ring
  const chipAt = ([x1, y1, qx, qy, x2, y2]) => {
    const len = Math.hypot(x2 - x1, y2 - y1) || 1;
    const t = clamp(Math.max(0.5, 34 / len), 0, 0.8);
    const u = 1 - t;
    return [u * u * x1 + 2 * u * t * qx + t * t * x2, u * u * y1 + 2 * u * t * qy + t * t * y2];
  };

  // ---- the opening statement, pinned to the hero point ----
  const heroScreen = (cc) => [W / 2 + (base[hero][0] - cc[1]) * cc[0], H / 2 + (base[hero][1] - cc[2]) * cc[0]];
  function statementBox(hx, hy) {
    const bw = statement.offsetWidth;
    const bh = statement.offsetHeight;
    return stacked
      ? { x: (W - bw) / 2, y: hy - bh - 38, w: bw, h: bh }
      : { x: hx - bw - 34, y: hy - bh - 16, w: bw, h: bh };
  }
  function leaderStart() {
    return stacked ? [box.x + box.w / 2, box.y + box.h + 6 - 0] : [box.x + box.w + 6, box.y + box.h - 8];
  }
  function placeStatement(z, cx, cy) {
    const [hx, hy] = [sx[hero], sy[hero]];
    statement.classList.add('pinned');
    box = statementBox(hx, hy);
    statement.style.transform = `translate3d(${box.x.toFixed(1)}px,${box.y.toFixed(1)}px,0)`;
  }

  // ---- label offsets, solved once per camera destination ----
  function arrange() {
    if (!base.length || !L.W[0].w) return;
    const at = project(base, target, W, H);
    const hs = [at[hero][0], at[hero][1]];
    const stm = statementBox(hs[0], hs[1]);
    const rect = (el) => { const r = el.getBoundingClientRect(); return { x: r.left, y: r.top, w: r.width, h: r.height }; };
    const taken = [
      { x: stm.x - 18, y: stm.y - 18, w: stm.w + 36, h: stm.h + 36 },
      { x: hs[0] - 14, y: hs[1] - 14, w: 28, h: 28 },
      ...[els.bar, els.pill, els.zoom, phone ? els.dock : els.figcap].map(rect).filter((r) => r.w),
    ];
    // score chips sit on their edges
    for (const [k, n] of fan.entries()) {
      const [x1, y1, qx, qy, x2, y2] = curvePoints(at, hero, n.i, [W / 2, H / 2]);
      [L.S[k].tx, L.S[k].ty] = chipAt([x1, y1, qx, qy, x2, y2]);
      taken.push({ x: L.S[k].tx - L.S[k].w / 2 - 2, y: L.S[k].ty - L.S[k].h / 2 - 2, w: L.S[k].w + 4, h: L.S[k].h + 4 });
    }
    const fanAt = new Map(fan.map((n) => [n.to, n.i]));
    const central = (id) => {
      if (fanAt.has(id)) return fanAt.get(id);
      const m = members(id, P).map((p) => idx.get(p.id));
      const mx = m.reduce((s, i) => s + at[i][0], 0) / m.length;
      const my = m.reduce((s, i) => s + at[i][1], 0) / m.length;
      return m.reduce((b, i) => (Math.hypot(at[i][0] - mx, at[i][1] - my) < Math.hypot(at[b][0] - mx, at[b][1] - my) ? i : b));
    };
    const order = [...L.W].sort((a, b) => (b.fan - a.fan) || 0);
    for (const l of order) {
      l.i = central(l.id);
      const [x, y] = at[l.i];
      const b = spot(x, y, l.w, l.h, taken, at, W, H, 9);
      if (!b) { l.el.style.opacity = '0'; l.dx = 0; l.dy = 0; continue; }
      taken.push({ x: b.x - 2, y: b.y - 1, w: b.w + 4, h: b.h + 2 });
      l.el.style.opacity = '';
      l.dx = b.x - x;
      l.dy = b.y - y;
    }
    request();
  }

  // ---- layout ----
  function layout() {
    const w = canvas.clientWidth;
    const h = canvas.clientHeight;
    if (!w || !h || (w === W && h === H)) return;
    W = w;
    H = h;
    phone = W < 600;
    stacked = phone || H > W * 1.1;
    const m = phone ? { l: 22, r: 22, t: 84, b: 190 } : stacked ? { l: 40, r: 40, t: 100, b: 130 } : { l: 56, r: 56, t: 104, b: 78 };
    // statement size first: it decides where the opening line can sit, and keeps its neighbours in sight
    statement.style.width = `${Math.round(stacked ? Math.min(W - 2 * (phone ? 20 : 40), 640) : Math.max(300, W * 0.38 - 34 - 56))}px`;
    const bh = statement.offsetHeight;
    heroAt = stacked ? [W * 0.5, Math.max(H * (phone ? 0.4 : 0.42), bh + 100 + 38)] : [W * 0.38, Math.max(H * 0.46, bh + 100 + 16)];
    const sb = statementBox(heroAt[0], heroAt[1]);
    base = place(P, E.layout, W, H, m, hero, heroAt, { x: sb.x - 20, y: sb.y - 20, w: sb.w + 40, h: sb.h + 40 }, fan.map((n) => n.i));
    drift = base.map((b) => [...b]);
    mid = [W / 2, H / 2];
    terrIdx.forEach((list, k) => { cenWorld[k] = [list.reduce((s, i) => s + base[i][0], 0) / list.length, list.reduce((s, i) => s + base[i][1], 0) / list.length]; });
    // a territory word never sits under the opening line
    cenWorld.forEach((c, k) => {
      const dx = c[0] - base[hero][0];
      const dy = c[1] - base[hero][1];
      const d = Math.hypot(dx, dy) || 1;
      if (d < 190) cenWorld[k] = [base[hero][0] + (dx / d) * 190 + (dy ? 0 : 190), base[hero][1] + (dy / d) * 190];
    });
    for (const l of L.W) { const m = members(l.id, P).map((p) => idx.get(p.id)); l.i = m[0]; }
    L.measure();
    // territory words keep apart from each other
    for (let k = 0; k < TERRS.length; k++)
      for (let j = 0; j < k; j++) {
        const a = { x: cenWorld[j][0] - L.T[j].w / 2, y: cenWorld[j][1] - L.T[j].h / 2, w: L.T[j].w, h: L.T[j].h };
        const b = { x: cenWorld[k][0] - L.T[k].w / 2, y: cenWorld[k][1] - L.T[k].h / 2, w: L.T[k].w, h: L.T[k].h };
        if (overlap(a, b)) cenWorld[k][1] += (cenWorld[k][1] >= cenWorld[j][1] ? 1 : -1) * (Math.min(a.y + a.h - b.y, b.y + b.h - a.y) + 12);
      }
    target = [1, W / 2, H / 2];
    cam.forEach((s, k) => s.snap(target[k]));
    FIT[1] = W / 2;
    FIT[2] = H / 2;
    resolve(0);
    arrange();
    request();
  }
  new ResizeObserver(layout).observe(canvas);
  document.fonts.ready.then(() => { W = 0; layout(); });

  // ---- camera input ----
  const zoomBtns = root.querySelectorAll('.zoom button');
  const atFit = () => Math.abs(target[0] - 1) < 0.01 && Math.abs(target[1] - W / 2) < 2 && Math.abs(target[2] - H / 2) < 2;
  function syncZoom() {
    const fit = root.querySelector('[data-z="fit"]');
    const done = atFit();
    fit.disabled = done;
    root.classList.toggle('zoomed', !done);
  }
  function go(z, cx, cy, snap = false) {
    z = clamp(z, 0.8, 3);
    cx = clamp(cx, W * 0.05, W * 0.95);
    cy = clamp(cy, H * 0.05, H * 0.95);
    target = [z, cx, cy];
    cam.forEach((s, k) => (snap ? s.snap(target[k]) : s.set(target[k])));
    syncZoom();
    wake();
  }
  const about = (sxp, syp, z2) => {
    const [z, cx, cy] = target;
    const wx = cx + (sxp - W / 2) / z;
    const wy = cy + (syp - H / 2) / z;
    const zc = clamp(z2, 0.8, 3);
    return [zc, wx - (sxp - W / 2) / zc, wy - (syp - H / 2) / zc];
  };
  const fit = () => go(1, W / 2, H / 2);
  const step = (f) => go(...about(W / 2, H / 2, target[0] * f));
  root.addEventListener('click', (e) => {
    const b = e.target.closest?.('.zoom button');
    if (!b) return;
    ({ in: () => step(1.4), out: () => step(1 / 1.4), fit }[b.dataset.z])();
  });
  canvas.addEventListener('wheel', (e) => {
    e.preventDefault();
    const f = Math.exp(-e.deltaY * (e.ctrlKey ? 0.01 : 0.0016));
    go(...about(e.clientX, e.clientY, target[0] * f));
  }, { passive: false });

  const ptrs = new Map();
  let pinch = 0;
  canvas.addEventListener('pointerdown', (e) => {
    canvas.setPointerCapture(e.pointerId);
    ptrs.set(e.pointerId, [e.clientX, e.clientY]);
    pinch = ptrs.size === 2 ? Math.hypot(...[...ptrs.values()].reduce((a, p) => [a[0] - p[0], a[1] - p[1]], [0, 0])) : 0;
  });
  canvas.addEventListener('pointermove', (e) => {
    par[0] = e.clientX / W - 0.5;
    par[1] = e.clientY / H - 0.5;
    if (!ptrs.has(e.pointerId)) { if (e.pointerType === 'mouse') parallax(); return; }
    const prev = ptrs.get(e.pointerId);
    ptrs.set(e.pointerId, [e.clientX, e.clientY]);
    const [z, cx, cy] = camNow();
    if (ptrs.size === 1) {
      go(z, cx - (e.clientX - prev[0]) / z, cy - (e.clientY - prev[1]) / z, true);
    } else if (ptrs.size === 2) {
      const [a, b] = [...ptrs.values()];
      const d = Math.hypot(a[0] - b[0], a[1] - b[1]);
      if (pinch) { cam.forEach((s) => s.stop()); const t0 = target; target = [z, cx, cy]; go(...about((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, z * (d / pinch)), true); void t0; }
      pinch = d;
    }
  });
  const up = (e) => { ptrs.delete(e.pointerId); pinch = 0; };
  canvas.addEventListener('pointerup', up);
  canvas.addEventListener('pointercancel', up);
  let parT = 0;
  function parallax() { if (parT) return; parT = requestAnimationFrame(() => { parT = 0; root.style.setProperty('--px', par[0].toFixed(3)); root.style.setProperty('--py', par[1].toFixed(3)); }); }

  // ---- keyboard: arrows walk the points, 0 fits, + and - zoom ----
  const tag = document.createElement('div');
  tag.className = 'ptag';
  tag.hidden = true;
  tag.setAttribute('aria-hidden', 'true');
  root.append(tag);
  canvas.tabIndex = 0;
  canvas.removeAttribute('aria-hidden');
  canvas.setAttribute('role', 'application');
  canvas.setAttribute('aria-label', 'Map of every sentence on this site, placed by similarity. The ringed point is my opening line. Arrow keys move between sentences. Zoom with plus and minus, fit with zero.');
  const point = (i) => {
    cursor = i;
    tag.hidden = i === null;
    if (i !== null) {
      const w = workAt.get(i);
      tag.textContent = `${w ? `${BY_ID[w].name}: ` : ''}${P[i].short}`;
      live.textContent = tag.textContent;
    }
    request();
  };
  canvas.addEventListener('focus', () => { if (canvas.matches(':focus-visible') && cursor === null) point(hero); });
  canvas.addEventListener('blur', () => point(null));
  canvas.addEventListener('keydown', (e) => {
    if (e.key === '0') return fit();
    if (e.key === '+' || e.key === '=') return step(1.4);
    if (e.key === '-') return step(1 / 1.4);
    const dir = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
    if (!dir || e.altKey) return;
    e.preventDefault();
    const from = cursor ?? hero;
    let best = null;
    let cost = Infinity;
    for (const i of [...pickable, hero]) {
      const dx = sx[i] - sx[from];
      const dy = sy[i] - sy[from];
      const along = dx * dir[0] + dy * dir[1];
      const c = along + 2.5 * Math.abs(dx * dir[1] - dy * dir[0]);
      if (along > 1 && c < cost) { cost = c; best = i; }
    }
    if (best !== null) point(best);
  });

  // ---- API ----
  return {
    focusVector(v, i = null) { focus = i ?? hero; focusScores = P.map((p) => dotp(v, p.v)); resolve(600); request(); },
    focus(i) { this.focusVector(P[i ?? hero].v, i); },
    fit,
    hero: () => ({ at: heroAt, box }),
    reset: layout,
    get stats() { return { W, H, box, z: cam[0].x, ambient: !!ambient }; },
  };
}
