// The field: all 82 sentences placed by similarity, filling the viewport. Canvas draws contours, edges, points and the ride dot.
// Every word is DOM (labels.js). One spring camera [zoom, centre x, centre y]. At rest the focus is the opening line.
import { GROUPS } from '../nearest/corpus.js';
import { groupTextColor, groupTextVar, groupMarkColor, dot as dotp } from './engine.js';
import { inkColor, ink3Color, inkRgb, contourScale, onTheme, isDark } from './theme.js';
import { WORKS, BY_ID, HERO_ID, members, bridges, heroWorks, fmt } from './graph.js';
import { spring, tween, OUT, MOVE, reduced } from './spring.js';
import { solve, LEVELS } from './contours.js';
import { createLabels } from './labels.js';

let INK = inkColor();
let INK3 = ink3Color();
let IRGB = inkRgb();
let CS = contourScale();
const ia = (a) => `rgba(${IRGB},${a * CS})`;
const rgba = (hex, a) => `rgba(${[1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)).join(',')},${a})`;
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const dk = (light, dark) => (isDark() ? dark : light);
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
  // blend toward rank order on each axis: the dense core gets room, empty space closes, order holds. A tall phone field leans further on it,
  // so the cluster uses the whole band between the statement and the dock. Only screen positions change: every cosine is computed from the vectors.
  const rw = W < 600 ? 0.93 : 0.8;
  for (const [k, lo, hi] of [[0, x0, x1], [1, y0, y1]])
    [...pts.keys()].sort((i, j) => pts[i][k] - pts[j][k]).forEach((i, rank) => {
      pts[i][k] = (1 - rw) * pts[i][k] + rw * (lo + (rank / (pts.length - 1)) * (hi - lo));
    });
  // the opening line lands exactly on its mark: a monotone warp, so left-right and up-down order hold
  const warp = (v, from, lo, hi, to) => (v <= from ? lo + ((v - lo) / (from - lo)) * (to - lo) : to + ((v - from) / (hi - from)) * (hi - to));
  const h = pts[hero];
  const [hx, hy] = h;
  pts = pts.map(([x, y]) => [warp(x, hx, x0, x1, heroAt[0]), warp(y, hy, y0, y1, heroAt[1])]);
  const d = W < 600 ? 22 : 24;
  const separate = (n) => {
    for (let it = 0; it < n; it++)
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
  };
  separate(60);
  // nothing is drawn under the statement: every point that falls beneath it steps out to the nearer free side
  const clears = clear ? [].concat(clear) : [];
  if (clears.length)
    for (let pass = 0; pass < 3; pass++) {
      let moved = false;
      pts.forEach(([x, y], i) => {
        if (i === hero) return;
        for (const c of clears)
          if (x > c.x && x < c.x + c.w && y > c.y && y < c.y + c.h) {
            const below = c.y + c.h + 14 - y;
            const right = c.x + c.w + 14 - x;
            const left = x - (c.x - 14);
            const up = y - (c.y - 14);
            const opts = [...(c.y + c.h < H - 60 ? [[below, 1, 1]] : []), ...(c.x + c.w < W - 60 ? [[right, 0, 1]] : []), ...(c.x > 120 ? [[left, 0, -1]] : []), ...(c.y > 110 ? [[up, 1, -1]] : [])].sort((a, b) => a[0] - b[0]);
            if (!opts.length) continue;
            const [dist, k, sgn] = opts[0];
            pts[i][k] += sgn * dist;
            moved = true;
          }
      });
      if (!moved) break;
      separate(16);
    }
  return pts;
}

const overlap = (a, b) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;

const lim = { x0: 16, y0: 6, x1: 1e9, y1: 1e9 }; // where labels may sit: the whole field, or the strip the layer leaves
// First free spot around (x, y), nearest rings first. Labels never overlap labels, and avoid marks when they can.
function spot(x, y, w, h, taken, marks, W, H, from = 8, max = 64, loose = false) {
  for (const strict of loose ? [true, false] : [true])
    for (let r = from; r < max; r += 4)
      for (const deg of [0, 180, -90, 90, -35, 35, -145, 145, -65, 65, -115, 115]) {
        const c = Math.cos((deg * Math.PI) / 180);
        const s = Math.sin((deg * Math.PI) / 180);
        const box = { x: x + c * r - (w * (1 - c)) / 2, y: y + s * r - (h * (1 - s)) / 2, w, h };
        if (box.x < lim.x0 || box.y < lim.y0 || box.x + w > Math.min(W - 16, lim.x1) || box.y + h > Math.min(H - 6, lim.y1)) continue;
        if (taken.some((t) => overlap(t, box))) continue;
        if (strict && marks.some(([mx, my]) => overlap(box, { x: mx - 6, y: my - 6, w: 12, h: 12 }))) continue;
        return box;
      }
  return null;
}

// Cartographic attachment: a label sits at one of four anchors on its own mark, 6px clear of it. Only when all four are taken does it
// search outward, and then it is joined to its mark by a leader. Returns { box, lead } or null.
const GAP = 6;
const rectGap = (b, x, y) => Math.hypot(Math.max(b.x - x, 0, x - (b.x + b.w)), Math.max(b.y - y, 0, y - (b.y + b.h)));
function anchored(x, y, r, w, h, taken, marks, W, H, { loose = false, reach = 0, from = 0 } = {}) {
  const okBox = (box, strict) => !(box.x < lim.x0 || box.y < lim.y0 || box.x + w > Math.min(W - 16, lim.x1) || box.y + h > Math.min(H - 6, lim.y1)
    || taken.some((t) => overlap(t, box))
    || (strict && marks.some(([mx, my]) => (mx !== x || my !== y) && overlap(box, { x: mx - 5, y: my - 5, w: 10, h: 10 }))));
  const g = r + GAP;
  const cand = [
    { x: x + g, y: y - h / 2 },
    { x: x - g - w, y: y - h / 2 },
    { x: x + r * 0.3, y: y - g - h },
    { x: x + r * 0.3, y: y + g },
  ].map((c) => ({ ...c, w, h }));
  for (const strict of loose ? [true, false] : [true]) for (const box of cand) if (okBox(box, strict)) return { box, lead: false };
  if (!reach) return null;
  const b = spot(x, y, w, h, taken, marks, W, H, g + 4, reach, loose);
  return b ? { box: b, lead: rectGap(b, x, y) > r + GAP + 18 } : null;
}

// A project label belongs to its own marks. Every candidate sits beside one mark of the labelled work, within OWN_MAX of it, and nearer to it
// than to any mark of another group. Returns { box, mark, a, gap, lead } or null, in which case the label is not drawn.
// Anchors in Mapbox order: right, left, top-right, bottom-right, top, bottom. A label that held an anchor keeps it unless another costs under 0.8x.
// A selected label (sel) uses right, left, below at 8px, above, clear of the ring.
const OWN_MAX = 36;
const LEAD_MAX = 24;
function attachOwn(own, other, at, w, h, taken, marks, W, H, { loose = false, pref = -1, centre = null, r = 6, only = false, free = false, max = OWN_MAX, prev = null, sel = false, plain = null, avoid = null } = {}) {
  // plain: the other names' boxes without their reach. With it, this name's own 44px reach must clear them too.
  const gx = Math.max(0, (44 - w) / 2);
  const gy = Math.max(0, (44 - h) / 2);
  const okBox = (box, strict, skip) => !(box.x < lim.x0 || box.y < lim.y0 || box.x + w > Math.min(W - 16, lim.x1) || box.y + h > Math.min(H - 6, lim.y1)
    || taken.some((t) => overlap(t, box))
    || (plain && plain.some((t) => overlap(t, { x: box.x - gx, y: box.y - gy, w: w + 2 * gx, h: h + 2 * gy })))
    || (strict && marks.some(([mx, my]) => (mx !== at[skip][0] || my !== at[skip][1]) && overlap(box, { x: mx - 5, y: my - 5, w: 10, h: 10 }))));
  const ownGap = (box) => own.reduce((d, i) => Math.min(d, rectGap(box, at[i][0], at[i][1])), 1e9);
  const otherGap = (box) => other.reduce((d, i) => Math.min(d, rectGap(box, at[i][0], at[i][1])), 1e9);
  const inView = (i) => at[i][0] > 4 && at[i][0] < W - 4 && at[i][1] > 4 && at[i][1] < H - 4;
  const order = (pref >= 0 && inView(pref) ? [pref] : []).concat(only && pref >= 0 ? [] : own.filter((i) => i !== pref && inView(i)).sort((a, b) => (centre ? Math.hypot(at[a][0] - centre[0], at[a][1] - centre[1]) - Math.hypot(at[b][0] - centre[0], at[b][1] - centre[1]) : 0)));
  let best = null;
  const tiers = sel ? [r + GAP] : [r + GAP, r + 14, r + 22, r + 28, r + 40];
  for (const strict of loose ? [true, false] : [true])
    for (const [gi, g] of tiers.entries())
      for (const [k, i] of order.entries()) {
        const [x, y] = at[i];
        const d = g * 0.7;
        const cand = sel
          ? [{ x: x + g, y: y - h / 2 }, { x: x - g - w, y: y - h / 2 }, { x: x - w / 2, y: y + r + 8 }, { x: x - w / 2, y: y - r - 8 - h }, { x: x - w + 10, y: y + r + 8 }, { x: x - w + 10, y: y - r - 8 - h }, { x: x - 10, y: y + r + 8 }, { x: x - 10, y: y - r - 8 - h }, ...[14, 28].flatMap((e) => [x - w / 2, x - w + 10, x - 10, x - w + 24].flatMap((cx) => [{ x: cx, y: y + r + 8 + e }, { x: cx, y: y - r - 8 - e - h }]))]
          : [{ x: x + g, y: y - h / 2 }, { x: x - g - w, y: y - h / 2 }, { x: x + d, y: y - d - h }, { x: x + d, y: y + d }, { x: x - w / 2, y: y - g - h }, { x: x - w / 2, y: y + g }];
        if (gi && !sel) cand.push({ x: x - d - w, y: y - d - h }, { x: x - d - w, y: y + d });
        for (const [ai, c] of cand.entries()) {
          const box = { ...c, w, h };
          if (!okBox(box, strict, i)) continue;
          const og = ownGap(box);
          if (og > max || (!free && otherGap(box) < Math.max(og + 4, 6))) continue;
          let cost = free ? -(otherGap(box) - og) * 4 + gi : gi * 40 + (strict ? 0 : 100) + (i === pref ? 0 : 6 + k) + ai * 1.5;
          if (avoid) cost += 80 * avoid.filter(([mx, my]) => overlap(box, { x: mx - 7, y: my - 7, w: 14, h: 14 })).length; // never over the bridge ends a score joins
          if (prev && prev.mark === i && prev.a === ai && !free) cost *= 0.8; // hold the anchor it had
          if (!best || cost < best.cost) best = { box, mark: i, a: ai, gap: og, lead: og > 18 || (og > 12 && og < LEAD_MAX), cost };
        }
      }
  return best;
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

// stroke a bowed edge up to p (0..1) of its length
function strokeBow(ctx, [x1, y1, qx, qy, x2, y2], p = 1) {
  ctx.moveTo(x1, y1);
  if (p >= 0.995) return ctx.quadraticCurveTo(qx, qy, x2, y2);
  const n = Math.max(2, Math.round(28 * p));
  for (let k = 1; k <= n; k++) {
    const t = (k / n) * p;
    const u = 1 - t;
    ctx.lineTo(u * u * x1 + 2 * u * t * qx + t * t * x2, u * u * y1 + 2 * u * t * qy + t * t * y2);
  }
}
const bowAt = ([x1, y1, qx, qy, x2, y2], t) => { const u = 1 - t; return [u * u * x1 + 2 * u * t * qx + t * t * x2, u * u * y1 + 2 * u * t * qy + t * t * y2]; };
const bowLen = ([x1, y1, qx, qy, x2, y2]) => (Math.hypot(qx - x1, qy - y1) + Math.hypot(x2 - qx, y2 - qy) + Math.hypot(x2 - x1, y2 - y1)) / 2;
// the one head every travelling highlight shares: a tapering tail of 8 round-capped segments and a small ink dot, no blur. It fades over the last tenth of the edge.
function drawHead(ctx, bw, p, { A = dk(0.85, 0.9), r = 1.1, color = INK } = {}) {
  const f = p > 0.9 ? clamp((1 - p) / 0.1) : 1;
  if (f <= 0.01 || p <= 0.002) return;
  const tau = Math.min(0.22, 40 / Math.max(bowLen(bw), 1));
  const p0 = Math.max(0, p - tau);
  const pts = Array.from({ length: 9 }, (_, i) => bowAt(bw, p0 + ((p - p0) * i) / 8));
  ctx.lineCap = 'round';
  ctx.strokeStyle = color;
  for (let k = 0; k < 8; k++) {
    ctx.beginPath(); ctx.moveTo(pts[k][0], pts[k][1]); ctx.lineTo(pts[k + 1][0], pts[k + 1][1]);
    ctx.lineWidth = 1.5 + (1.1 * k) / 7;
    ctx.globalAlpha = A * ((k + 1) / 8) ** 1.8 * f;
    ctx.stroke();
  }
  ctx.globalAlpha = A * f;
  drawMark(ctx, 'circle', pts[8][0], pts[8][1], r, color);
  ctx.globalAlpha = 1;
  ctx.lineCap = 'butt';
}


// ---- score chips ----
// Every drawn edge shows exactly one chip, and the chip sits on its edge. t slides over .20 to .85 in .05 steps, nearest .62 first. If no
// spot on the edge is free the chip steps off it perpendicular, just far enough that it still touches the edge. Chips never sit within
// 28px of a place two edges cross, and their centres keep a diagonal plus 8px apart.
const CHIP_T = Array.from({ length: 14 }, (_, k) => +(0.2 + 0.05 * k).toFixed(2)).sort((a, b) => Math.abs(a - 0.62) - Math.abs(b - 0.62) || a - b);
const bowTan = ([x1, y1, qx, qy, x2, y2], t) => [2 * ((1 - t) * (qx - x1) + t * (x2 - qx)), 2 * ((1 - t) * (qy - y1) + t * (y2 - qy))];
function crossings(bows) {
  const poly = bows.map((bw) => Array.from({ length: 33 }, (_, k) => bowAt(bw, k / 32)));
  const out = [];
  const seg = (p, q, r, s2) => {
    const d = (q[0] - p[0]) * (s2[1] - r[1]) - (q[1] - p[1]) * (s2[0] - r[0]);
    if (!d) return null;
    const u = ((r[0] - p[0]) * (s2[1] - r[1]) - (r[1] - p[1]) * (s2[0] - r[0])) / d;
    const v = ((r[0] - p[0]) * (q[1] - p[1]) - (r[1] - p[1]) * (q[0] - p[0])) / d;
    return u >= 0 && u <= 1 && v >= 0 && v <= 1 ? [p[0] + u * (q[0] - p[0]), p[1] + u * (q[1] - p[1])] : null;
  };
  for (let a = 0; a < poly.length; a++) for (let b = a + 1; b < poly.length; b++)
    for (let i = 0; i < 32; i++) for (let j = 0; j < 32; j++) { const c = seg(poly[a][i], poly[a][i + 1], poly[b][j], poly[b][j + 1]); if (c) out.push(c); }
  return out;
}
// bows: screen curves. dims: [{ w, h }] chip sizes. hard: rects a chip may never cover. held(k): marks edge k's chip must not cover.
// Returns [{ t, off, c }] in edge order, which is priority order.
function placeChips(bows, dims, hard, held) {
  const cross = crossings(bows);
  const done = [];
  return bows.map((bw, k) => {
    const cw = (dims[k].w || 40);
    const ch = (dims[k].h || 22);
    const rectAt = (c) => ({ x: c[0] - cw / 2 - 3, y: c[1] - ch / 2 - 3, w: cw + 6, h: ch + 6 });
    const diag = Math.hypot(cw, ch) + 8;
    const okHard = (c) => !hard.some((r) => overlap(rectAt(c), r));
    const okMarks = (c) => !held(k).some(([mx, my]) => Math.abs(mx - c[0]) < cw / 2 + 2 && Math.abs(my - c[1]) < ch / 2 + 1);
    const okChips = (c) => !done.some((d) => overlap(rectAt(c), rectAt(d.c)));
    const okSpace = (c) => done.every((d) => Math.hypot(d.c[0] - c[0], d.c[1] - c[1]) >= diag);
    const okCross = (c) => cross.every((x) => Math.hypot(x[0] - c[0], x[1] - c[1]) >= 28);
    const tiers = [(c) => okHard(c) && okMarks(c) && okSpace(c) && okCross(c), (c) => okHard(c) && okMarks(c) && okChips(c), (c) => okHard(c) && okChips(c)];
    let pick = null;
    for (const ok of tiers) {
      for (const t of CHIP_T) { const c = bowAt(bw, t); if (ok(c)) { pick = { t, off: 0, c }; break; } }
      if (pick) break;
    }
    // none free on the edge: step off it, to whichever side is clear, by half the chip's reach along the normal plus 3px
    for (const needHard of [true]) {
      if (pick) break;
      for (const t of CHIP_T) {
        const [tx, ty] = bowTan(bw, t);
        const d = Math.hypot(tx, ty) || 1;
        const reach = (Math.abs(ty / d) * cw) / 2 + (Math.abs(tx / d) * ch) / 2 + 3;
        for (const [sgn, mul] of [[1, 1], [-1, 1], [1, 1.8], [-1, 1.8], [1, 2.6], [-1, 2.6]]) {
          const off = sgn * reach * mul;
          const c = [bowAt(bw, t)[0] - (ty / d) * off, bowAt(bw, t)[1] + (tx / d) * off];
          if ((!needHard || okHard(c)) && okChips(c)) { pick = { t, off, c }; break; }
        }
        if (pick) break;
      }
    }
    if (!pick) { // everything overlaps something: take the spot that overlaps the other scores least
      const ov = (r, c) => { const x = Math.min(c[0] + cw / 2, r.x + r.w) - Math.max(c[0] - cw / 2, r.x); const y = Math.min(c[1] + ch / 2, r.y + r.h) - Math.max(c[1] - ch / 2, r.y); return x > 0 && y > 0 ? x * y : 0; };
      const area = (c) => 4 * hard.reduce((n, r) => n + ov(r, c), 0) + done.reduce((n, d) => { const x = Math.min(c[0] + cw / 2, d.c[0] + cw / 2) - Math.max(c[0] - cw / 2, d.c[0] - cw / 2); const y = Math.min(c[1] + ch / 2, d.c[1] + ch / 2) - Math.max(c[1] - ch / 2, d.c[1] - ch / 2); return n + (x > 0 && y > 0 ? x * y : 0); }, 0);
      let best = Infinity;
      for (const t of CHIP_T) {
        const [tx, ty] = bowTan(bw, t);
        const d = Math.hypot(tx, ty) || 1;
        const reach = (Math.abs(ty / d) * cw) / 2 + (Math.abs(tx / d) * ch) / 2 + 3;
        const p0 = bowAt(bw, t);
        for (const off of [0, reach, -reach]) {
          const c = [p0[0] - (ty / d) * off, p0[1] + (tx / d) * off];
          const a2 = area(c);
          if (a2 < best) { best = a2; pick = { t, off, c }; }
        }
      }
    }
    done.push(pick);
    return pick;
  });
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
  // verbatim openings of real sentences: the first five words, then an ellipsis. Nothing is paraphrased.
  const excerpt = (p) => {
    const words = p.text.trim().split(/\s+/);
    const frag = words.slice(0, 5);
    if (/[—;"]|:|\.\s|\.$/.test(frag.slice(0, -1).join(' ')) || /^\d/.test(frag[0])) return null;
    const last = frag[frag.length - 1].replace(/[,.:;]+$/, '');
    return `${[...frag.slice(0, -1), last].join(' ')}${words.length > 5 ? '…' : ''}`;
  };
  const heroV = P[hero].v;
  const exc = [...workAt.keys()]
    .filter((i) => i !== hero)
    .sort((a, b) => dotp(heroV, P[b].v) - dotp(heroV, P[a].v))
    .map((i) => ({ i, text: excerpt(P[i]) }))
    .filter((x) => x.text)
    .map((x, rank) => ({ ...x, l0: rank < 36 }));
  const L = createLabels($('#labels'), $('#terr'), {
    excerpts: exc,
    works: WORKS.map((w) => ({ id: w.id, name: w.name, proj: ['opensight', 'wildfire', 'algae', 'serenade'].includes(w.id), fan: near5.has(w.id), color: near5.has(w.id) ? groupTextVar(w.g) : '' })),
    terrs: TERRS.map(([name]) => ({ name })),
    fan: fan.map((n) => ({ first: n.rank === 0, text: fmt(n.score), color: groupTextVar(BY_ID[n.to].g) })),
  });
  for (const x of L.X) x.i0 = x.i;
  for (const w of L.W) w.shown = true;
  const els = { bar: $('header.bar'), pill: $('.pill'), zoom: $('.zoom'), figcap: $('#figcap'), dock: $('.dock') };

  // ---- geometry ----
  let W = 0;
  let H = 0;
  let base = []; // fixed layout in this viewport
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
  let homeB = 0; // the opening-line pill's bottom edge, read at layout
  let barB = 56; // the masthead's bottom edge, read at layout so framing never reads layout

  // ---- levels: 0 overview, 1 neighbourhood, 2 case study layer. One selected work, its three bridges, drawn on over the field ----
  let lvl = 0;
  let sel = null; // work id
  let mode = 'full'; // camera frame: full, strip (desktop layer), half (phone sheet), peek
  let nbs = []; // the selected work's bridges, with sentence indexes
  let lit3 = -1; // bridge lit by [ ] or hover
  let ringEdge = -1; // bridge that the ringed case sentence ends
  const edgeP = [0, 1, 2].map(() => tween({ onUpdate: () => request() }));
  // the opening fan: first visit only, five edges drawn from the hero by rank, done by 410 ms. Any input snaps them all to 1.
  const fanFirst = (() => { try { return sessionStorage.getItem('nn-fan') !== '1'; } catch { return false; } })();
  const fanP = [0, 1, 2, 3, 4].map(() => tween({ from: fanFirst ? 0 : 1, onUpdate: () => request() }));
  let ghost = null; // the travelled edge, fading out when the new work's top three do not include the old one
  const dim = spring({ k: 130, c: 22, from: 0, eps: 0.003, onUpdate: () => request() });
  const away = spring({ k: 150, c: 24, from: 0, eps: 0.003, onUpdate: () => { request(); statement.style.opacity = String(Math.max(0, 1 - away.x * 2.2)); statement.style.pointerEvents = away.x > 0.5 ? 'none' : ''; statement.inert = away.x > 0.5; home.style.opacity = String(away.x); home.style.pointerEvents = away.x > 0.5 ? '' : 'none'; } });
  const blend = spring({ k: 110, c: 20, from: 1, eps: 0.004, onUpdate: () => request() });
  const ring = { i: -1, x: 0, y: 0, a: spring({ k: 260, c: 30, from: 0, eps: 0.003, onUpdate: () => request() }), px: spring({ k: 260, c: 30, from: 0, eps: 0.05, onUpdate: () => request() }), py: spring({ k: 260, c: 30, from: 0, eps: 0.05, onUpdate: () => request() }) };
  const rideDot = { on: false, a: -1, b: -1, ms: 280, t0: 0, done: null, dot: true, land: 0 };
  const REV = [0, 45, 80]; // reveal delay by rank
  // the radius a mark is drawn at, so a ring can sit at r + 6
  const markR = (i) => (centrals.has(i) ? 6 : workAt.has(i) ? 4.5 : 3.5);
  // illumination: easing in 160ms and out 120ms, retargeted from wherever it is
  const ill = { id: null, set: [], x0: 0, x: 0, to: 0, t0: 0, dur: 160 };
  const illX = (t) => {
    const u = clamp((performance.now() - ill.t0) / ill.dur);
    ill.x = ill.x0 + (ill.to - ill.x0) * (1 - (1 - u) ** 3);
    if (u < 1) request();
    return ill.x;
  };
  const rel = new Int8Array(P.length); // 2 selected work, 1 bridge target sentence
  const home = document.createElement('button');
  home.type = 'button';
  home.className = 'home';
  home.innerHTML = 'My opening line <span aria-hidden="true">&#8599;</span>';
  home.style.opacity = '0';
  home.style.pointerEvents = 'none';
  root.append(home);
  const api = { onPick: null, onHome: null, onHover: null };
  // keyboard-initiated changes never animate: they land at once. Pointer and touch changes spring and stay interruptible.
  let lastKey = 0;
  let lastPtr = 0;
  addEventListener('keydown', () => { lastKey = performance.now(); }, true);
  for (const ev of ['pointerdown', 'wheel']) addEventListener(ev, () => { lastPtr = performance.now(); }, { capture: true, passive: true });
  const byKey = () => lastKey > lastPtr && performance.now() - lastKey < 450;
  // relationship traversal: the active edge goes to full ink, the others step back to .35
  const travS = spring({ k: 300, c: 32, from: 0, eps: 0.003, onUpdate: () => request() });
  const actS = [0, 1, 2].map(() => spring({ k: 300, c: 32, from: 0, eps: 0.003, onUpdate: () => request() }));
  const selPulse = { t0: 0 };
  function syncLit(snap = false) {
    const m = snap || byKey() ? 'snap' : 'set';
    const e = lit3 >= 0 ? lit3 : ringEdge; // a hovered case sentence that ends a drawn edge lights that edge the same way
    travS[m](e >= 0 ? 1 : 0);
    actS.forEach((a, k) => a[m](k === e ? 1 : 0));
    L.C.forEach((c, k) => c.el.classList.toggle('ringed', k === e && lit3 < 0));
    request();
  }

  let centrals = new Set(); // the sentence each work name sits beside
  const lit = spring({ k: 520, c: 46, from: 0, eps: 0.002, onUpdate: () => request() });
  const moi = spring({ k: 200, c: 26, from: 0, eps: 0.002, onUpdate: () => request() });
  let litI = -1;
  let moiTimer = 0;
  let moiDwell = 0;

  // ---- render scheduling: on demand only. Nothing animates at rest, so nothing renders at rest. ----
  let queued = 0;
  const request = () => { queued ||= requestAnimationFrame((t) => { queued = 0; render(t); }); };
  const sp = (k, c, from, eps) => spring({ k, c, from, eps, onUpdate: () => { request(); moved(); } });
  const cam = [sp(120, 22, 1, 0.002), sp(120, 22, 0, 0.1), sp(120, 22, 0, 0.1)];
  const camNow = () => cam.map((s) => s.x);
  let settle = 0;
  let moving = false; // the camera is in motion: lower backing scale, sub-pixel labels. 140ms after it stops, everything settles at full quality.
  const moved = () => { moving = true; clearTimeout(settle); settle = setTimeout(() => { moving = false; arrange(); request(); }, 140); syncZoom(); };

  // appearance switch: the canvas repaints in the new ink and fades up from a quieter frame (160ms, none under reduced motion). Text and chrome switch instantly.
  onTheme(() => {
    INK = inkColor(); INK3 = ink3Color(); IRGB = inkRgb(); CS = contourScale(); themeVer++;
    wake();
    if (!matchMedia('(prefers-reduced-motion: reduce)').matches) canvas.animate({ opacity: [0.35, 1] }, { duration: 160, easing: 'ease-out' });
  });

  const wake = () => request();

  // ---- contours: cached per focus, re-solved from the drifted points at most 4 times a second ----
  const WORLD = () => ({ x0: -0.45 * W, y0: -0.45 * H, x1: 1.45 * W, y1: 1.45 * H });
  let focus = hero;
  let focusPt = null; // search: contours centre on the query point instead of a sentence
  let focusScores = P.map((p) => dotp(P[hero].v, p.v));
  let sets = { now: null, old: null, at: 0, dur: 250, id: 0 };
  let solveId = 0;
  let themeVer = 0;
  let moiSet = null;
  let moiI = -1;
  const ringHot = { level: -1, x: 0 };
  const hotS = spring({ k: 300, c: 32, from: 0, eps: 0.003, onUpdate: (v) => { ringHot.x = v; request(); } });
  // which contour line is under the pointer, if any (world space, 8px tolerance)
  let hotAt = 0;
  function hoverRing(x, y) {
    const now = performance.now();
    if (now - hotAt < 60 || !sets.now) return;
    hotAt = now;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const [z, cx, cy] = camNow();
    ctx.save();
    ctx.setTransform(dpr * z, 0, 0, dpr * z, dpr * (W / 2 - cx * z), dpr * (H / 2 - cy * z));
    ctx.lineWidth = 9 / z;
    let hit = -1;
    for (const { level, path } of sets.now) if (ctx.isPointInStroke(path, x * dpr, y * dpr)) hit = level;
    ctx.restore();
    if (hit < 0) { if (hotS.to) hotS.set(0); return; }
    if (hit !== ringHot.level) { ringHot.level = hit; hotS.snap(0); }
    hotS.set(1);
  }
  let lastSolve = 0;
  const moiCache = new Map();
  function resolve(dur = 250, pts = base) {
    const next = solve(pts, focusScores, WORLD());
    sets = { old: dur ? sets.now : null, now: next, at: performance.now(), dur, id: ++solveId };
    moiCache.clear();
    lastSolve = performance.now();
  }
  // the contour layer: base lines and the .40 to .45 band. Painted into `g` under the camera transform already set on it.
  const paintBase = (g, t, z) => {
    const f = sets.old ? clamp((t - sets.at) / sets.dur) : 1;
    if (f >= 1) sets.old = null;
    // the lines fade with distance from the focus, so the rings read as ripples from the opening line
    const [fx, fy] = focusPt ? [Q.x.x, Q.y.x] : base[focus];
    const R = 0.85 * Math.max(W, H);
    const shade = (peak) => { const gr = g.createRadialGradient(fx, fy, 0, fx, fy, R); gr.addColorStop(0, ia(peak)); gr.addColorStop(1, ia(peak * 0.5)); return gr; };
    const quiet = phone && lvl === 0 ? 0.75 : 1; // a phone at rest draws its lines at three quarters
    const paint = (set, a) => {
      if (!set || a <= 0.01) return;
      g.globalAlpha = a * quiet;
      const band = new Path2D();
      for (const { level, path } of set) if (level === 0.4 || level === 0.45) band.addPath(path);
      g.fillStyle = dk(ia(0.035), 'rgba(230,233,236,0.045)');
      g.fill(band, 'evenodd');
      for (const { level, path } of set) {
        const ring = level === LEVELS[LEVELS.length - 1];
        g.lineWidth = (ring ? 1.6 : 1) / z;
        const hot = hotLine && level === ringHot.level;
        g.strokeStyle = ring ? (hot ? hotRing : ringShade) : (hot ? hotLine : lineShade);
        g.stroke(path);
      }
      g.globalAlpha = 1;
    };
    const lineShade = shade(0.4);
    const ringShade = shade(0.75);
    // pointing at a ring raises that level to 1.6x. Same ink, never a new colour
    const up = 1 + 0.6 * ringHot.x;
    const hotLine = ringHot.x > 0.01 ? shade(0.4 * up) : null;
    const hotRing = ringHot.x > 0.01 ? shade(0.75 * up) : null;
    paint(sets.old, 1 - f);
    paint(sets.now, f);
  };
  // the interference follows the hand: a second contour set for the mark under the pointer, over the first
  const paintMoi = (z) => {
    if (!moiSet || moi.x <= 0.01) return;
    ctx.globalAlpha = 0.35 * moi.x;
    const [mx, my] = base[moiI];
    const R = 0.85 * Math.max(W, H);
    const g = ctx.createRadialGradient(mx, my, 0, mx, my, R);
    g.addColorStop(0, ia(0.5)); g.addColorStop(1, ia(0.25));
    ctx.strokeStyle = g;
    ctx.lineWidth = 1 / z;
    for (const { path } of moiSet) ctx.stroke(path);
    ctx.globalAlpha = 1;
  };
  // Contours are cached per (theme, solve, camera, size, backing scale). A settled camera paints them once into an off-screen layer, and every
  // hover, ring and edge frame after that is one drawImage. While the camera moves they are painted directly, at the lower backing scale.
  const cache = { c: null, g: null, key: '' };
  function drawContours(t, dpr, z, cx, cy, still) {
    const fading = sets.old && (t - sets.at) / sets.dur < 1;
    const world = (g) => g.setTransform(dpr * z, 0, 0, dpr * z, dpr * (W / 2 - cx * z), dpr * (H / 2 - cy * z));
    if (!still || fading || ringHot.x > 0.01) { ctx.save(); world(ctx); paintBase(ctx, t, z); paintMoi(z); ctx.restore(); return; }
    const key = `${themeVer}|${sets.id}|${z.toFixed(4)}|${cx.toFixed(2)}|${cy.toFixed(2)}|${W}x${H}|${dpr}|${phone && lvl === 0}|${focusPt ? `${Q.x.x.toFixed(1)},${Q.y.x.toFixed(1)}` : focus}`;
    if (cache.key !== key) {
      if (!cache.c) { cache.c = typeof OffscreenCanvas === 'function' ? new OffscreenCanvas(1, 1) : document.createElement('canvas'); cache.g = cache.c.getContext('2d'); }
      if (cache.c.width !== canvas.width || cache.c.height !== canvas.height) { cache.c.width = canvas.width; cache.c.height = canvas.height; }
      cache.g.setTransform(1, 0, 0, 1, 0, 0);
      cache.g.clearRect(0, 0, cache.c.width, cache.c.height);
      world(cache.g);
      paintBase(cache.g, t, z);
      cache.key = key;
    }
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.drawImage(cache.c, 0, 0);
    world(ctx);
    paintMoi(z);
    ctx.restore();
  }

  // ---- QUERY POINT (search.js drives this) ----
  // A query with a real vector is drawn as a point at the similarity-weighted centre of its nearest sentences
  // (an interpolation, and the caption says so), with bowed edges to its three nearest carrying the true cosines.
  // A keyword query has no vector, so it only rings the sentences that contain the word. Nothing here invents a relation.
  const halo = { set: [], a: spring({ k: 200, c: 26, from: 0, eps: 0.003, onUpdate: () => request() }) };
  const Q = {
    a: spring({ k: 170, c: 24, from: 0, eps: 0.003, onUpdate: () => request() }),
    x: spring({ k: 150, c: 22, from: 0, eps: 0.05, onUpdate: () => request() }),
    y: spring({ k: 150, c: 22, from: 0, eps: 0.05, onUpdate: () => request() }),
    e: [0, 1, 2].map(() => spring({ k: 420, c: 38, from: 0, eps: 0.004, onUpdate: () => request() })), // edges draw in about 160 ms each
    to: [-1, -1, -1], s: [0, 0, 0], timers: [0, 0, 0], from: null, fade: 0,
    ek: -1, // the edge a pointed or arrowed result row names: 0 to 2 in the top three, -2 for a temporary edge, -1 none
    em: tween({ onUpdate: () => request() }),
    tmp: { i: -1, p: tween({ onUpdate: () => request() }) },
  };
  const mkQ = (cls, text = '') => { const el = document.createElement('span'); el.className = cls; el.textContent = text; el.setAttribute('aria-hidden', 'true'); el.style.opacity = '0'; root.querySelector('#labels').append(el); return el; };
  Q.tag = mkQ('qtag');
  Q.chips = [0, 1, 2].map(() => mkQ('chip qchip'));
  Q.cf = Q.chips.map((el) => ({ el }));
  let ghostC = null;
  const ghostChip = () => (ghostC ||= { el: mkQ('chip qchip') });
  let tickSet = [];
  let tickPick = null;
  let tickOcc = null;
  const ticks = [0, 1, 2, 3, 4].map(() => {
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'stick'; b.hidden = true; b.tabIndex = -1; b.setAttribute('aria-hidden', 'true');
    b.innerHTML = '<i></i><span></span>';
    b.addEventListener('click', () => tickPick?.(+b.dataset.i));
    root.querySelector('#labels').append(b);
    return b;
  });
  const toWorld = ([px, py]) => { const [z, cx, cy] = camNow(); return [cx + (px - W / 2) / z, cy + (py - H / 2) / z]; };
  // under reduced motion the point does not travel: it fades in 120 ms
  function fadeQ(to) {
    cancelAnimationFrame(Q.fade);
    if (!reduced.matches) return Q.a.set(to);
    const x0 = Q.a.x;
    const t0 = performance.now();
    const step = (t) => { const u = clamp((t - t0) / 120); Q.a.x = Q.a.to = x0 + (to - x0) * u; request(); if (u < 1) Q.fade = requestAnimationFrame(step); };
    Q.a.stop();
    Q.fade = requestAnimationFrame(step);
  }
  const queryApi = {
    // spec: { pos: [wx, wy] world, edges: [{ i, s }] up to 3, from: [px, py] screen, text } or null
    // emphasis from a result row with a real query to sentence cosine: the edge it ends goes to 2.25 px, the others step back. Outside the top three a temporary edge draws.
    queryEmph(ix, s, { instant = false } = {}) {
      const go = (tw, to, dur) => (instant ? tw.snap(to) : tw.set(to, { dur }));
      if (Q.a.to === 0 || !(ix >= 0)) { Q.ek = -1; go(Q.em, 0, 120); go(Q.tmp.p, 0, 120); return; }
      const k = Q.to.indexOf(ix);
      if (k >= 0) { Q.ek = k; go(Q.em, 1, 120); go(Q.tmp.p, 0, 120); return; }
      if (!Number.isFinite(s)) { Q.ek = -1; go(Q.em, 0, 120); go(Q.tmp.p, 0, 120); return; }
      if (Q.tmp.i !== ix) { Q.tmp.p.snap(0); Q.tmp.i = ix; }
      Q.ek = -2; go(Q.em, 1, 120); go(Q.tmp.p, 1, 200);
    },
    query(spec) {
      Q.ek = -1; Q.em.snap(0); Q.tmp.p.snap(0);
      if (!spec) {
        if (Q.a.to === 0 && Q.a.x < 0.01) return;
        if (Q.from) { const [fx, fy] = toWorld(Q.from); Q.x.set(fx); Q.y.set(fy); }
        Q.e.forEach((e, k) => { clearTimeout(Q.timers[k]); e.set(0); });
        fadeQ(0);
        return;
      }
      const fresh = Q.a.to === 0;
      Q.from = spec.from;
      if (fresh) { const [fx, fy] = toWorld(spec.from); Q.x.snap(fx); Q.y.snap(fy); Q.e.forEach((e) => e.snap(0)); Q.to.fill(-1); }
      Q.x.set(spec.pos[0]);
      Q.y.set(spec.pos[1]);
      Q.text = spec.text ?? '';
      if (Q.tag.textContent !== Q.text) { Q.tag.textContent = Q.text; Q.tagW = 0; }
      for (let k = 0; k < 3; k++) {
        const ed = spec.edges[k];
        clearTimeout(Q.timers[k]);
        if (!ed) { Q.to[k] = -1; Q.e[k].set(0); continue; }
        Q.s[k] = ed.s;
        Q.chips[k].textContent = ed.s.toFixed(2).replace(/^0/, '');
        L.size(Q.cf[k]);
        if (Q.to[k] !== ed.i) { Q.to[k] = ed.i; Q.e[k].snap(0); Q.timers[k] = setTimeout(() => Q.e[k].set(1), k * 30); } else Q.e[k].set(1); // nearest first, 30 ms apart
      }
      fadeQ(1);
      wake();
    },
    // the camera frames world points inside a screen region (the part of the stage the search panel leaves free)
    frame(pts, reg = {}) {
      if (!pts.length || !base.length) return;
      const { top = 0, bottom = H, left = 0, right = W } = reg;
      const xs = pts.map((p) => p[0]);
      const ys = pts.map((p) => p[1]);
      const bw = Math.max(...xs) - Math.min(...xs);
      const bh = Math.max(...ys) - Math.min(...ys);
      const z = clamp(Math.min((right - left - 120) / (bw || 1), (bottom - top - 90) / (bh || 1)), 0.9, 2.2);
      const mx = (Math.max(...xs) + Math.min(...xs)) / 2;
      const my = (Math.max(...ys) + Math.min(...ys)) / 2;
      go(z, mx - ((left + right) / 2 - W / 2) / z, my - ((top + bottom) / 2 - H / 2) / z);
    },
    // contours of true cosine to the query, centred on the query point
    focusQuery(scores) { focusScores = scores; focusPt = [0, 0]; resolve(400); request(); },
    worldPos(i) { return base[i].slice(); },
    // an arrow moved the highlight: pan only when the mark is out of sight or under the panel, 180 ms, no zoom. true when it moved
    reveal(i, occ) {
      if (!base.length) return false;
      const [z, cx, cy] = camNow();
      const px = W / 2 + (base[i][0] - cx) * z;
      const py = H / 2 + (base[i][1] - cy) * z;
      const m = 60;
      const wide = occ && occ.right - occ.left > W * 0.6;
      const under = occ && px > occ.left - 20 && px < occ.right + 20 && py > occ.top - 20 && py < occ.bottom + 20;
      if (!under && px >= m && px <= W - m && py >= m && py <= H - m) return false;
      const tx = clamp(px, m, occ && !wide ? occ.left - 60 : W - m);
      const ty = clamp(py, m + 20, occ && wide ? occ.top - 50 : H - m);
      const x1 = cx + (px - tx) / z;
      const y1 = cy + (py - ty) / z;
      cancelAnimationFrame(Q.pan);
      if (reduced.matches) { go(z, x1, y1, true); return true; }
      const t0 = performance.now();
      const step = (t) => { const u = clamp((t - t0) / 180); const e = 1 - (1 - u) ** 3; go(z, cx + (x1 - cx) * e, cy + (y1 - cy) * e, true); if (u < 1) Q.pan = requestAnimationFrame(step); };
      Q.pan = requestAnimationFrame(step);
      return true;
    },
    // matches the camera cannot see get a small tick at the edge. list: [{ i, text }] or null. pick(i) runs on a click, occ() is the panel's rect
    matches(list, pick, occ) {
      tickSet = list ? list.slice(0, ticks.length) : [];
      tickPick = pick ?? null;
      tickOcc = occ ?? null;
      ticks.forEach((t, k) => {
        const m = tickSet[k];
        t.hidden = !m;
        if (!m) return;
        t.dataset.i = m.i;
        t.style.setProperty('--c', groupTextVar(P[m.i].g));
        t.lastChild.textContent = m.text;
        t.lastChild.hidden = !m.text;
        t.tw = 0;
        t.setAttribute('aria-label', `${P[m.i].text.slice(0, 60)}, off screen`);
      });
      request();
    },
    // after Esc restores the view the selected mark's ring contracts once, so the reader sees where they are
    confirm() { Q.pulse = performance.now(); request(); },
    get queryAt() { return Q.a.x > 0.05 ? [Q.x.x, Q.y.x] : null; },
  };
  function drawQuery(at, z, cx, cy, t) {
    // matched sentences in a keyword search: a quiet ring on the mark
    if (halo.a.x > 0.01 && halo.set.length) {
      ctx.lineWidth = 1.5;
      ctx.strokeStyle = INK;
      ctx.globalAlpha = dk(0.8, 0.7) * halo.a.x;
      for (const i of halo.set) {
        const v = searchSc ? clamp(searchSc[i] / searchMax) : 0;
        ctx.beginPath(); ctx.arc(sx[i], sy[i], (workAt.has(i) ? 4.5 : 3.5) * (1 + 0.9 * v) + 4, 0, 7); ctx.stroke();
      }
      ctx.globalAlpha = 1;
    }
    // restoration: the selected mark's ring contracts once, 1.08 to 1 in 160 ms, then lets go
    if (Q.pulse) {
      const u = (performance.now() - Q.pulse) / 160;
      const li = sel ? L.W.find((l) => l.id === sel)?.c : hero;
      if (u >= 2 || li == null || li < 0) Q.pulse = 0;
      else {
        ctx.beginPath(); ctx.arc(sx[li], sy[li], 13 * (1 + 0.08 * (1 - clamp(u))), 0, 7);
        ctx.lineWidth = 1.5; ctx.strokeStyle = INK; ctx.globalAlpha = 0.55 * (1 - clamp(u - 1)); ctx.stroke(); ctx.globalAlpha = 1;
        request();
      }
    }
    // matches out of sight: a tick at the edge of the viewport, with its cosine
    const o = tickOcc?.();
    const placed = [];
    for (let k = 0; k < ticks.length; k++) {
      const m = tickSet[k];
      const t = ticks[k];
      if (!m) continue;
      const x = sx[m.i], y = sy[m.i];
      const out = x < 14 || x > W - 14 || y < 14 || y > H - 14;
      if (!out) { t.style.opacity = '0'; t.style.pointerEvents = 'none'; continue; }
      let tx = clamp(x, 34, W - 34), ty = clamp(y, 34, H - 34);
      if (o && tx > o.left - 12 && tx < o.right + 12 && ty > o.top - 12 && ty < o.bottom + 12) { if (o.right - o.left > W * 0.6) ty = o.top - 28; else tx = o.left - 40; }
      // ticks that land on the same spot slide apart along the edge
      const tw = t.tw ||= t.offsetWidth;
      const w = tw + 6;
      const alongX = ty <= 34 || ty >= H - 34 || (o && ty === o.top - 28);
      for (let n = 0; n < 6 && placed.some(([px, py]) => Math.abs(px - tx) < w && Math.abs(py - ty) < 30); n++) { if (alongX) tx -= w; else ty -= 30; }
      placed.push([tx, ty]);
      t.style.opacity = '1'; t.style.pointerEvents = '';
      t.style.transform = `translate3d(${(tx - tw / 2).toFixed(1)}px,${(ty - (t.th ||= t.offsetHeight) / 2).toFixed(1)}px,0)`;
    }
    const a = Q.a.x;
    if (a < 0.01) { if (Q.tag.style.opacity !== '0') { Q.tag.style.opacity = '0'; Q.cf.forEach((c) => L.fade(c, 0)); } return; }
    const qx = W / 2 + (Q.x.x - cx) * z;
    const qy = H / 2 + (Q.y.x - cy) * z;
    ctx.globalAlpha = a;
    for (let k = 0; k < 3; k++) {
      const i = Q.to[k];
      const p = Q.e[k].x;
      const chip = Q.chips[k];
      if (i < 0 || p < 0.01) { L.fade(Q.cf[k], 0); continue; }
      const bw = curvePoints([[qx, qy], [sx[i], sy[i]]], 0, 1, [W / 2, H / 2]);
      ctx.beginPath();
      strokeBow(ctx, bw, clamp(p));
      const hot = Q.ek === k;
      const w0 = k === 0 ? 2 : 1.4;
      const a0 = k === 0 ? 0.95 : 0.7;
      ctx.lineWidth = hot ? w0 + (2.25 - w0) * Q.em.x : w0;
      ctx.strokeStyle = rgba(groupTextColor(P[i].g), hot ? a0 + (1 - a0) * Q.em.x : a0 + (0.35 - a0) * Q.em.x);
      ctx.stroke();
      const [x, y] = chipAt(bw);
      chip.style.setProperty('--c', groupTextVar(P[i].g));
      L.fade(Q.cf[k], clamp((p - 0.7) * 3.3) * a);
      chip.style.transform = `translate3d(${(x - Q.cf[k].w / 2).toFixed(1)}px,${(y - Q.cf[k].h / 2).toFixed(1)}px,0)`;
    }
    if (Q.tmp.i >= 0 && Q.tmp.p.x > 0.01) {
      const i = Q.tmp.i;
      const bw = curvePoints([[qx, qy], [sx[i], sy[i]]], 0, 1, [W / 2, H / 2]);
      ctx.beginPath();
      strokeBow(ctx, bw, clamp(Q.tmp.p.x));
      ctx.lineWidth = 2.25; ctx.strokeStyle = rgba(groupTextColor(P[i].g), 1); ctx.stroke();
      if (Q.tmp.p.x < 0.99) drawHead(ctx, bw, clamp(Q.tmp.p.x), { A: 0.9 });
    }
    // the point: a dashed halo around a solid dot, unlike any sentence mark
    ctx.fillStyle = INK;
    ctx.beginPath(); ctx.arc(qx, qy, 5.5, 0, 7); ctx.fill();
    ctx.setLineDash([3, 3.5]);
    ctx.beginPath(); ctx.arc(qx, qy, 12, 0, 7);
    ctx.lineWidth = 1.5; ctx.strokeStyle = INK; ctx.stroke();
    ctx.setLineDash([]);
    ctx.globalAlpha = 1;
    Q.tag.style.opacity = String(a);
    const qw = Q.tagW ||= Q.tag.offsetWidth;
    Q.tag.style.transform = `translate3d(${clamp(qx - qw / 2, 8, W - qw - 8).toFixed(1)}px,${(qy > 70 ? qy - 40 : qy + 20).toFixed(1)}px,0)`;
  }

  // ---- drawing ----
  const maskRects = [];
  function render(t) {
    if (!base.length) return;
    const now = performance.now();
    const still = !moving;
    const dprFull = Math.min(window.devicePixelRatio || 1, 2);
    const dpr = still ? dprFull : Math.min(dprFull, 1.25); // a moving camera paints at 1.25x at most, the full scale returns after it settles
    if (canvas.width !== Math.round(W * dpr) || canvas.height !== Math.round(H * dpr)) {
      canvas.width = Math.round(W * dpr);
      canvas.height = Math.round(H * dpr);
    }
    const [z, cx, cy] = camNow();
    for (let i = 0; i < P.length; i++) {
      sx[i] = W / 2 + (base[i][0] - cx) * z;
      sy[i] = H / 2 + (base[i][1] - cy) * z;
    }
    const at = P.map((_, i) => [sx[i], sy[i]]);
    placeDom(at, z, still);

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);
    drawContours(t, dpr, z, cx, cy, still);
    // less geometry under text: the contour layer is knocked back under every shown word and score, never the edges and marks drawn after it
    if (maskRects.length) {
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const m = new Path2D();
      for (const r of maskRects) m.roundRect(r.x - 4, r.y - 2, r.w + 8, r.h + 4, 4);
      ctx.globalCompositeOperation = 'destination-out';
      ctx.fillStyle = `rgba(0,0,0,${dk(0.7, 0.75)})`;
      ctx.fill(m);
      ctx.globalCompositeOperation = 'source-over';
    }

    // work-to-work bridges, barely there
    ctx.lineWidth = 0.75;
    ctx.strokeStyle = dk(ia(0.055), 'rgba(230,233,236,0.06)');
    ctx.beginPath();
    for (const [a, b] of links) { const [x1, y1, qx, qy, x2, y2] = curvePoints(at, a, b, [W / 2, H / 2]); ctx.moveTo(x1, y1); ctx.quadraticCurveTo(qx, qy, x2, y2); }
    ctx.stroke();

    // the opening line's five edges, each in its target's colour
    const bow = (n) => curvePoints(at, hero, n.i, [W / 2, H / 2]);
    for (const [k, n] of fan.entries()) {
      if (!fanShown(n)) continue;
      const bw = bow(n);
      const fp = clamp(fanP[k].x);
      if (fp < 0.002) continue;
      ctx.beginPath();
      strokeBow(ctx, bw, fp);
      ctx.lineWidth = n.rank === 0 ? 1.6 : 1.1;
      ctx.strokeStyle = rgba(groupTextColor(BY_ID[n.to].g), (n.rank === 0 ? 0.85 : 0.6) * fanVis());
      ctx.stroke();
      if (fp < 0.99) drawHead(ctx, bw, fp, { A: 0.6 * fanVis() });
    }

    // the selected work's bridges draw on, each in its target's colour
    for (let k = 0; k < nbs.length; k++) {
      const p = edgeP[k].x;
      if (p < 0.01) continue;
      const n = nbs[k];
      const bw = curvePoints(at, n.ai, n.bi, [W / 2, H / 2]);
      const act = actS[k].x;
      const quiet = 0.88 - 0.53 * travS.x;
      ctx.lineWidth = 1.5;
      if (act < 0.99) {
        ctx.beginPath();
        strokeBow(ctx, bw, clamp(p));
        ctx.strokeStyle = rgba(groupTextColor(BY_ID[n.to].g), quiet * (1 - act));
        ctx.stroke();
      }
      if (act > 0.01) {
        ctx.beginPath();
        strokeBow(ctx, bw, clamp(p));
        ctx.strokeStyle = INK;
        ctx.globalAlpha = act;
        ctx.stroke();
        ctx.globalAlpha = 1;
      }
      if (p < 0.99 && p > 0.002) drawHead(ctx, bw, clamp(p));
    }
    // the travelled edge fades out over 240 ms when the new work's top three do not hold the old one
    if (ghost) {
      const u = clamp((now - ghost.t0) / 240);
      const bw = curvePoints(at, ghost.ai, ghost.bi, [W / 2, H / 2]);
      ctx.beginPath(); strokeBow(ctx, bw, 1);
      ctx.lineWidth = 1.5; ctx.strokeStyle = rgba(groupTextColor(ghost.g), 0.88 * (1 - u)); ctx.stroke();
      const [gx, gy] = chipPos(bw, ghost.t, ghost.off);
      ghost.chip.el.style.transform = `translate3d(${(gx - ghost.chip.w / 2).toFixed(1)}px,${(gy - ghost.chip.h / 2).toFixed(1)}px,0)`;
      L.fade(ghost.chip, 1 - u);
      if (u >= 1) { L.fade(ghost.chip, 0); ghost = null; } else request();
    }

    // points
    P.forEach((q, i) => {
      if (i === hero) return;
      const G = GROUPS[q.g];
      const work = workAt.has(i);
      const isC = centrals.has(i);
      const quiet = q.g === 'skills' || q.g === 'contact' || q.id.startsWith('copy.') || q.id.startsWith('award.') || q.id.startsWith('education.');
      let r = isC ? 6 : work ? 4.5 : 3.5;
      if (i === litI) r *= 1 + 0.6 * lit.x;
      const rl = rel[i];
      let keep = rl ? 1 : 1 - 0.55 * dim.x;
      if (searchSc) { const v = clamp(searchSc[i] / searchMax); keep = Math.min(1, 0.35 + 0.9 * v); r *= 1 + 0.9 * v; }
      if (rl) r *= 1 + (rl === 2 ? 0.3 : 0.4) * dim.x;
      drawMark(ctx, G.mark, sx[i], sy[i], r, work ? rgba(groupMarkColor(P[i].g), (isC ? 1 : 0.72) * keep) : rgba(quiet ? INK3 : groupMarkColor(P[i].g), 0.45 * keep));
    });
    // opening line: filled, ringed
    drawMark(ctx, 'circle', sx[hero], sy[hero], 5, INK);
    ctx.beginPath();
    ctx.arc(sx[hero], sy[hero], 13, 0, 7);
    ctx.lineWidth = 1.4;
    ctx.strokeStyle = INK;
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(sx[hero], sy[hero], 22, 0, 7);
    ctx.lineWidth = 1;
    ctx.strokeStyle = ia(0.25);
    ctx.stroke();
    // the selected work: a 1.5px ring at r+5 that contracts 1.08 to 1 in 160ms when it is chosen
    if (sel && dim.x > 0.01) {
      const sc = L.W.find((l) => l.id === sel)?.c;
      if (sc !== undefined && sc >= 0) {
        const u = selPulse.t0 ? clamp((performance.now() - selPulse.t0) / 160) : 1;
        const k = 1 + 0.08 * (1 - (1 - (1 - u) ** 3));
        ctx.beginPath();
        ctx.arc(sx[sc], sy[sc], (6 * (1 + 0.3 * dim.x) + 5) * k, 0, 7);
        ctx.lineWidth = 1.5;
        ctx.strokeStyle = INK;
        ctx.globalAlpha = clamp(dim.x);
        ctx.stroke();
        ctx.globalAlpha = 1;
        if (u < 1) request();
      }
    }
    // 24px leader from the statement to the ring
    if (away.x < 0.98) {
      ctx.globalAlpha = 1 - away.x;
      const [lx, ly] = leaderStart();
      const dx = sx[hero] - lx;
      const dy = sy[hero] - ly;
      const d = Math.hypot(dx, dy) || 1;
      ctx.beginPath();
      ctx.moveTo(lx, ly);
      ctx.lineTo(sx[hero] - (dx / d) * 14, sy[hero] - (dy / d) * 14);
      ctx.lineWidth = 1.3;
      ctx.strokeStyle = INK;
      ctx.stroke();
      ctx.globalAlpha = 1;
    }

    // the sentence being read (or pointed at in the case) is ringed in the field: one 1.5px ring at the mark's radius + 6, nothing when it is off screen
    if (ring.a.x > 0.01 && ring.i >= 0) {
      const rx = W / 2 + (ring.px.x - cx) * z;
      const ry = H / 2 + (ring.py.x - cy) * z;
      if (rx > -20 && rx < W + 20 && ry > -20 && ry < H + 20) {
        ctx.globalAlpha = ring.a.x;
        ctx.beginPath();
        ctx.arc(rx, ry, markR(ring.i) + 6, 0, 7);
        ctx.lineWidth = 1.5;
        ctx.strokeStyle = INK;
        ctx.stroke();
        ctx.globalAlpha = 1;
      }
    }
    // semantic illumination: the true top three neighbours of the pointed-at name, ringed by how close they are (alpha .25 + .75 * s / .61)
    const ix = illX(t);
    if (ix > 0.01 && ill.set.length) {
      ctx.lineWidth = 1.5;
      ctx.strokeStyle = INK;
      for (const { i, s: sc } of ill.set) {
        if (sx[i] < -20 || sx[i] > W + 20 || sy[i] < -20 || sy[i] > H + 20) continue;
        ctx.globalAlpha = (0.25 + 0.75 * clamp(sc / 0.61)) * ix;
        ctx.beginPath(); ctx.arc(sx[i], sy[i], markR(i) + 6, 0, 7); ctx.stroke();
      }
      ctx.globalAlpha = 1;
    }

    drawQuery(at, z, cx, cy, t);

    // Follow: the shared head rides the real edge (the edge and its score stay, only the tail brightens), then one ripple opens at the target
    if (rideDot.on) {
      const u = clamp((t - rideDot.t0) / rideDot.ms);
      const bw = curvePoints(at, rideDot.a, rideDot.b, [W / 2, H / 2]);
      if (rideDot.dot) drawHead(ctx, bw, MOVE(u), { r: 3.5 });
      else { ctx.beginPath(); strokeBow(ctx, bw, 1); ctx.lineWidth = 2; ctx.strokeStyle = INK; ctx.globalAlpha = 0.85 * (1 - u); ctx.stroke(); ctx.globalAlpha = 1; }
      if (u >= 1) { rideDot.on = false; rideDot.land = rideDot.dot ? performance.now() : 0; const d = rideDot.done; rideDot.done = null; d?.(); } else request();
    }
    if (rideDot.land) {
      const u = (performance.now() - rideDot.land) / 280;
      if (u >= 1 || rideDot.b < 0) rideDot.land = 0;
      else {
        const e = OUT(u);
        ctx.beginPath(); ctx.arc(sx[rideDot.b], sy[rideDot.b], markR(rideDot.b) + 6 + 14 * e, 0, 7);
        ctx.lineWidth = 1.5 - 0.75 * e; ctx.strokeStyle = INK; ctx.globalAlpha = 0.55 * (1 - e); ctx.stroke(); ctx.globalAlpha = 1;
        request();
      }
    }

    if (hairA.x > 0.01 && hair.i >= 0) {
      ctx.beginPath();
      ctx.moveTo(hair.x, hair.y);
      ctx.lineTo(sx[hair.i], sy[hair.i]);
      ctx.lineWidth = 1;
      ctx.globalAlpha = 0.45 * hairA.x;
      ctx.strokeStyle = INK;
      ctx.stroke();
      ctx.globalAlpha = 1;
      hl.style.opacity = hairA.x.toFixed(2);
      hl.style.transform = `translate3d(${((hair.x + sx[hair.i]) / 2).toFixed(1)}px,${((hair.y + sy[hair.i]) / 2 - 9).toFixed(1)}px,0)`;
    } else if (hl.style.opacity !== '0') hl.style.opacity = '0';
    if (cursor !== null) {
      ctx.beginPath();
      ctx.arc(sx[cursor], sy[cursor], 11, 0, 7);
      ctx.lineWidth = 1.5;
      ctx.strokeStyle = INK;
      ctx.stroke();
    }

    drawLeads();
    if (cursor !== null) { tag.style.transform = `translate3d(${Math.max(8, Math.min(sx[cursor] - tagW(), W - tagW() - 8))}px,${sy[cursor] > 60 ? sy[cursor] - 38 : sy[cursor] + 16}px,0)`; }
  }
  // a label that could not sit on its mark is joined to it: 0.75px, half strength
  function drawLeads() {
    const bl = blend.x;
    for (const l of L.W) {
      if (!l.lead || l.shown === false || l.el.style.opacity === '0') continue;
      const mx = sx[l.i];
      const my = sy[l.i];
      const bx = mx + l.dx;
      const by = my + l.dy;
      const nx = clamp(mx, bx, bx + l.w);
      const ny = clamp(my, by, by + l.h);
      const d = Math.hypot(nx - mx, ny - my);
      if (d > 14) {
        ctx.beginPath();
        ctx.moveTo(mx + ((nx - mx) / d) * 7, my + ((ny - my) / d) * 7);
        ctx.lineTo(nx, ny);
        ctx.lineWidth = 0.75;
        ctx.strokeStyle = INK3;
        ctx.globalAlpha = 0.5 * bl;
        ctx.stroke();
        ctx.globalAlpha = 1;
      }
    }
  }
  let tagWc = 0;
  const tagW = () => tagWc || (tagWc = tag.offsetWidth);
  // every edge that is drawn: the fan's five at rest, and the selected work's three. Its score chip sits on it.
  const edgeA = () => (1 - 0.82 * away.x) * (1 - 0.8 * Math.max(halo.a.x, Q.a.x));
  const fanVis = () => clamp((edgeA() - 0.2) / 0.6);
  // phone at rest draws only the two edges the dock chips name: all five bunch at the query point, hiding marks and the ring. Every edge returns once you zoom or select.
  const fanShown = (n) => !(phone && lvl === 0 && target[0] < 1.2 && n.rank >= 2);
  // the words and scores follow their marks by transform. Positions are whole pixels once the camera has settled, so type stays crisp.
  function placeDom(at, z, still) {
    const bl = blend.x;
    const snap = still && bl > 0.999;
    maskRects.length = 0;
    const put = (it, x, y) => { L.put(it, x, y, snap); if (it.w) maskRects.push({ x: snap ? Math.round(x) : x, y: snap ? Math.round(y) : y, w: it.w, h: it.h }); };
    for (const l of [...L.W, ...L.X]) {
      if (l.tdx !== undefined) { l.dx = l.pdx + (l.tdx - l.pdx) * bl; l.dy = l.pdy + (l.tdy - l.pdy) * bl; }
      if (l.shown === false) continue;
      if (l.el.style.opacity === '0') L.put(l, sx[l.i] + l.dx, sy[l.i] + l.dy, snap); else put(l, sx[l.i] + l.dx, sy[l.i] + l.dy);
      if (!l.el.classList.contains('on')) l.el.classList.add('on');
    }
    const mid2 = [W / 2, H / 2];
    nbs.forEach((n, k) => {
      const c = L.C[k];
      if (!c.on) return;
      const [x, y] = chipPos(curvePoints(at, n.ai, n.bi, mid2), n.t, c.off);
      L.fade(c, clamp((edgeP[k].x - (n.t ?? 0.5)) / 0.08)); // a score arrives with the head and exists only while its edge is drawn
      if (c.gone) L.put(c, x - c.w / 2, y - c.h / 2); else put(c, x - c.w / 2, y - c.h / 2);
    });
    const [cx, cy] = [camNow()[1], camNow()[2]];
    TERRS.forEach((_, k) => { const c = cen(k, z, cx, cy); L.put(L.T[k], c[0] - L.T[k].w / 2, c[1] - L.T[k].h / 2); });
    const fv = fanVis();
    for (const [k, n] of fan.entries()) {
      const c = L.S[k];
      const [x, y] = chipPos(curvePoints(at, hero, n.i, mid2), c.t ?? 0.62, c.off);
      L.fade(c, c.hid || lvl > 0 || !fanShown(n) ? 0 : fv * clamp((fanP[k].x - (c.t ?? 0.62)) / 0.08));
      if (c.gone) L.put(c, x - c.w / 2, y - c.h / 2); else put(c, x - c.w / 2, y - c.h / 2);
    }
    placeStatement(z, cx, cy);
  }
  const cenWorld = [];
  const cen = (k, z, cx, cy) => [W / 2 + (cenWorld[k][0] - cx) * z, H / 2 + (cenWorld[k][1] - cy) * z];

  // a score sits on its edge, at least 30px from the ring; t can be moved to keep chips apart
  const chipPos = (bw, t, off = 0) => {
    const [x, y] = chipAt(bw, t);
    if (!off) return [x, y];
    const [x1, y1, qx, qy, x2, y2] = bw;
    const dx = 2 * ((1 - t) * (qx - x1) + t * (x2 - qx));
    const dy = 2 * ((1 - t) * (qy - y1) + t * (y2 - qy));
    const d = Math.hypot(dx, dy) || 1;
    return [x - (dy / d) * off, y + (dx / d) * off];
  };
  const chipAt = ([x1, y1, qx, qy, x2, y2], t0) => {
    const len = Math.hypot(x2 - x1, y2 - y1) || 1;
    const t = t0 ?? clamp(Math.max(0.5, 34 / len), 0, 0.8);
    const u = 1 - t;
    return [u * u * x1 + 2 * u * t * qx + t * t * x2, u * u * y1 + 2 * u * t * qy + t * t * y2];
  };

  // ---- the opening statement, pinned to the hero point ----
  const heroScreen = (cc) => [W / 2 + (base[hero][0] - cc[1]) * cc[0], H / 2 + (base[hero][1] - cc[2]) * cc[0]];
  // the statement's size is cached (a layout read on every frame forced a style recalc); the observer drops it when the box changes
  const stmSize = { w: null, h: null };
  new ResizeObserver(() => { stmSize.w = stmSize.h = null; }).observe(statement);
  function statementBox(hx, hy) {
    const bw = stmSize.w ??= statement.offsetWidth;
    const bh = stmSize.h ??= statement.offsetHeight;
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
  const rectOf = (el) => { const r = el.getBoundingClientRect(); return { x: r.left, y: r.top, w: r.width, h: r.height }; };
  const pad = (r, a, b = a) => ({ x: r.x - a, y: r.y - b, w: r.w + 2 * a, h: r.h + 2 * b });
  const centralOf = (id, at, fanAt) => {
    if (fanAt.has(id)) return fanAt.get(id);
    let m = members(id, P).map((p) => idx.get(p.id));
    // a name belongs beside a mark that can be seen: prefer the members inside the viewport
    const seen = m.filter((i) => at[i][0] > 16 && at[i][0] < W - 16 && at[i][1] > 16 && at[i][1] < H - 16);
    if (seen.length) m = seen;
    const mx = m.reduce((s, i) => s + at[i][0], 0) / m.length;
    const my = m.reduce((s, i) => s + at[i][1], 0) / m.length;
    return m.reduce((b, i) => (Math.hypot(at[i][0] - mx, at[i][1] - my) < Math.hypot(at[b][0] - mx, at[b][1] - my) ? i : b));
  };
  const fanAt = new Map(fan.map((n) => [n.to, n.i]));
  const ownOf = new Map(WORKS.map((w) => [w.id, members(w.id, P).map((p) => idx.get(p.id))]));
  const otherOf = new Map(WORKS.map((w) => [w.id, [...workAt].filter(([, wid]) => BY_ID[wid].g !== w.g).map(([i]) => i)]));
  const attachW = (l, at, taken, marks, loose, pref = -1, r = 6, only = false, free = false) => attachOwn(ownOf.get(l.id), otherOf.get(l.id), at, l.w, l.h, taken, marks, W, H, { loose, pref, r, only, free, centre: at[centralOf(l.id, at, fanAt)] });
  const edgeSamples = (at) => fan.flatMap((n) => {
    const [x1, y1, qx, qy, x2, y2] = curvePoints(at, hero, n.i, [W / 2, H / 2]);
    return Array.from({ length: 12 }, (_, k) => { const t = (k + 0.5) / 12; const u = 1 - t; return [u * u * x1 + 2 * u * t * qx + t * t * x2, u * u * y1 + 2 * u * t * qy + t * t * y2]; });
  });
  const uiRects = () => [els.bar, els.pill, els.zoom, ...(document.querySelector('#cmd.on .s-drop') ? [document.querySelector('#cmd.on .s-drop')] : []), phone ? els.dock : els.figcap, ...(lvl ? [home] : []), ...(hint?.classList.contains('ph') ? [hint] : [])].map(rectOf).filter((r) => r.w);

  // a label takes a new anchor and offset: it glides there from where it is on screen now. When its tier changed size it also FLIPs a
  // 180ms scale from its anchor side, from the size it had, so type never morphs through odd weights.
  function slot(it, i, tdx, tdy) {
    const was = it.shown && it.i !== undefined;
    if (was) { it.pdx = sx[it.i] + (it.dx || 0) - sx[i]; it.pdy = sy[it.i] + (it.dy || 0) - sy[i]; }
    else { it.pdx = tdx; it.pdy = tdy; }
    it.i = i; it.tdx = tdx; it.tdy = tdy; it.dx = it.pdx; it.dy = it.pdy; it.shown = true;
    it.el.style.opacity = '';
    if (was && it.pw && it.w && L.W.includes(it) && Math.abs(it.pw / it.w - 1) > 0.03 && !reduced.matches && !byKey() && it.el.animate) {
      const cur = it.flip && it.flip.playState === 'running' ? parseFloat(getComputedStyle(it.el).scale) || 1 : 1; // animate from the current value
      it.flip?.cancel();
      it.el.style.transformOrigin = tdx + it.w <= 0 ? '100% 50%' : tdx >= 0 ? '0 50%' : '50% 50%';
      const from = cur !== 1 ? cur : it.pw / it.w;
      it.flip = it.el.animate({ scale: [from, 1] }, { duration: 180, easing: 'cubic-bezier(.23, 1, .32, 1)' });
    }
  }
  const hide = (it) => { it.el.style.opacity = '0'; it.el.classList.remove('on'); it.shown = false; it.lead = false; };
  const sizeClass = (l, c) => { for (const k of ['sel', 'tgt', 'dim']) l.el.classList.toggle(k, k === c); };
  // 44px hit areas. Each name gets slop to a 44x44 target in --hs-t/r/b/l. Where two meet, the slop is split at the midline between their
  // boxes, and a primary name (selected, target, fan, project) keeps its 44px while a lower tier gives way.
  const PRIMARY = (l) => l.fan || l.proj || l.el.classList.contains('sel') || l.el.classList.contains('tgt');
  // project names outrank the selected and target names, which outrank fan names, which outrank the rest: the lower one gives up slop
  const RANK = (l) => (l.proj ? 3 : l.el.classList.contains('sel') || l.el.classList.contains('tgt') ? 2 : l.fan ? 1 : 0);
  function slop() {
    const items = L.W.filter((l) => l.shown !== false && l.el.style.opacity !== '0').map((l) => ({
      l, x: sx[l.i] + (l.tdx ?? l.dx), y: sy[l.i] + (l.tdy ?? l.dy), w: l.w, h: l.h, p: RANK(l),
      e: { t: Math.max(0, (44 - l.h) / 2), b: Math.max(0, (44 - l.h) / 2), l: Math.max(6, (44 - l.w) / 2), r: Math.max(6, (44 - l.w) / 2) },
    }));
    // the Open case study button sits a few px under the selected name and keeps the slop below it: the name takes the rest above
    for (const it of items) if (it.l.el.classList.contains('sel')) it.e.t = Math.max(it.e.t, 44 - it.h - 6);
    // an open search list covers what is under it: a name above it keeps its 44px by taking the lost slop at the top
    // the same holds for the case sheet on a phone: it covers the lower part of the field, so names above its top edge take the lost slop above
    const lyr = phone ? document.querySelector('#layer:not([hidden])')?.getBoundingClientRect() : null;
    for (const dr of [document.querySelector('#cmd.on .s-drop')?.getBoundingClientRect(), lyr?.top > 0 ? lyr : null]) {
      if (dr?.width) for (const it of items) if (it.x < dr.right && dr.left < it.x + it.w && it.y + it.h <= dr.top + 2) {
        const lost = Math.max(0, it.e.b - Math.max(0, dr.top - (it.y + it.h)));
        if (lost) { it.e.b -= lost; if (it.p >= 2) it.e.t += lost; }
      }
    }
    for (let a = 0; a < items.length; a++) for (let b = a + 1; b < items.length; b++) {
      let [p, q] = [items[a], items[b]];
      const xo = p.x - Math.max(p.e.l, 0) < q.x + q.w + q.e.r && q.x - q.e.l < p.x + p.w + p.e.r; // slop ranges meet along x
      const yo = p.y - p.e.t < q.y + q.h + q.e.b && q.y - q.e.t < p.y + p.h + p.e.b;
      if (!(xo && yo)) continue;
      const split = (gap, lo, hi, kLo, kHi) => { // lo is above or left of hi; gap between their boxes
        const sum = lo.e[kLo] + hi.e[kHi];
        if (sum <= Math.max(gap, 0)) return;
        if (lo.p > hi.p) { hi.e[kHi] = Math.max(0, Math.min(hi.e[kHi], gap - lo.e[kLo])); if (lo.e[kLo] > gap) lo.e[kLo] = Math.max(0, gap + (lo.p === 3 ? 6 : 0)); }
        else if (hi.p > lo.p) { lo.e[kLo] = Math.max(0, Math.min(lo.e[kLo], gap - hi.e[kHi])); if (hi.e[kHi] > gap) hi.e[kHi] = Math.max(0, gap + (hi.p === 3 ? 6 : 0)); }
        else { const m = Math.max(0, gap) / 2; lo.e[kLo] = Math.min(lo.e[kLo], m); hi.e[kHi] = Math.min(hi.e[kHi], m); }
      };
      const gx = Math.max(q.x - (p.x + p.w), p.x - (q.x + q.w));
      const gy = Math.max(q.y - (p.y + p.h), p.y - (q.y + q.h));
      if (gy >= gx) { if (q.y < p.y) [p, q] = [q, p]; split(q.y - (p.y + p.h), p, q, 'b', 't'); }
      else { if (q.x < p.x) [p, q] = [q, p]; split(q.x - (p.x + p.w), p, q, 'r', 'l'); }
    }
    // a primary name cut short by a close neighbour takes what it lost from whichever side still has free room, so it keeps its 44px
    for (const it of items) {
      if (it.p < 2) continue;
      let def = 44 - (it.h + it.e.t + it.e.b);
      for (const side of def > 0 ? ['t', 'b'] : []) {
        const dir = side === 't' ? -1 : 1;
        let room = 60;
        for (const o of items) {
          if (o === it || !(it.x - it.e.l < o.x + o.w + o.e.r && o.x - o.e.l < it.x + it.w + it.e.r)) continue;
          const gap = dir < 0 ? it.y - (o.y + o.h) : o.y - (it.y + it.h);
          if (gap >= -1) room = Math.min(room, gap - (dir < 0 ? o.e.b : o.e.t));
        }
        const add = Math.min(def, Math.max(0, room - it.e[side]));
        it.e[side] += add; def -= add;
      }
    }
    for (const { l, e } of items) {
      const st = l.el.style;
      st.setProperty('--hs-t', `${e.t.toFixed(1)}px`); st.setProperty('--hs-b', `${e.b.toFixed(1)}px`);
      st.setProperty('--hs-l', `${e.l.toFixed(1)}px`); st.setProperty('--hs-r', `${e.r.toFixed(1)}px`);
    }
  }

  // the 44px a primary name needs around it, so the next name keeps clear of its hit area (touch only)
  const reach = (box, pd, py = 4) => (phone ? { x: box.x - Math.max(pd, (44 - box.w) / 2), y: box.y - Math.max(py, (44 - box.h) / 2), w: box.w + 2 * Math.max(pd, (44 - box.w) / 2), h: box.h + 2 * Math.max(py, (44 - box.h) / 2) } : pad(box, pd, py));
  const ringHit = (x, y, r) => ({ x: x - r, y: y - r, w: 2 * r, h: 2 * r });
  const anchorOf = (l) => l.anc || null;

  // the search list opens over the field: names above it re-split their slop once it has settled
  const onCmd = () => setTimeout(() => { if (L.W.some((l) => l.shown)) slop(); }, 420);
  const watchCmd = () => { const c = document.getElementById('cmd'); if (!c) return false; new MutationObserver(onCmd).observe(c, { attributes: true, attributeFilter: ['class'] }); return true; };
  if (!watchCmd()) { const mo = new MutationObserver(() => { if (watchCmd()) mo.disconnect(); }); mo.observe(document.body, { childList: true, subtree: true }); }
  function arrange() {
    if (!base.length || !L.W[0].w) return;
    const at = project(base, target, W, H);
    L.W.forEach((l) => { l.pw = l.w; });
    if (lvl > 0) return arrangeLevel(at);
    lim.x0 = 16; lim.y0 = 6; lim.x1 = lim.y1 = 1e9;
    for (const l of L.W) l.el.classList.remove('lite');
    L.sizeAll(() => '');
    L.W.forEach((l) => sizeClass(l, ''));
    const hs = [at[hero][0], at[hero][1]];
    const stm = statementBox(hs[0], hs[1]);
    const ui = uiRects();
    // hard obstacles first: glass controls (+10), the statement (+18), Fig. 1's caption, the opening line's ring (r+6)
    const taken = [pad(stm, 18), ringHit(hs[0], hs[1], 30), ...ui.map((r) => pad(r, 10))];
    for (const ri of [...(ring.i >= 0 && ring.a.to > 0.5 ? [ring.i] : []), ...(halo.a.to > 0.5 && halo.set.length <= 6 ? halo.set : [])]) taken.push(ringHit(at[ri][0], at[ri][1], 19)); // the sentence ring a search or section places
    const marks = [...at, ...edgeSamples(at)];
    const z = target[0];
    // progressive disclosure: below 1.2 the projects and the opening line, then every work, then sentences. Scores follow their edges: all five, always
    const showWorks = z >= 1.2;
    // every drawn edge shows exactly one score on it. Scores outrank every name, so they are placed first.
    const shownK = fan.map((n, k) => (fanShown(n) ? k : -1)).filter((k) => k >= 0);
    const bowsAt = shownK.map((k) => curvePoints(at, hero, fan[k].i, [W / 2, H / 2]));
    const picksShown = placeChips(bowsAt, shownK.map((k) => L.S[k]), [pad(stm, 2), ...ui.map((r) => pad(r, 4))], (k) => at.filter((_, mi) => mi !== hero && mi !== fan[shownK[k]].i && workAt.has(mi)));
    fan.forEach((n, k) => { if (!fanShown(n)) L.S[k].hid = true; });
    picksShown.forEach((pk, j) => {
      const c = L.S[shownK[j]];
      c.t = pk.t; c.off = pk.off; c.hid = false;
      taken.push({ x: pk.c[0] - c.w / 2 - 3, y: pk.c[1] - c.h / 2 - 3, w: c.w + 6, h: c.h + 6 });
    });
    centrals = new Set();
    for (const l of L.W) { const ci = centralOf(l.id, at, fanAt); l.c = ci; centrals.add(ci); }
    const reachR = []; const reachFan = new Set(); // the 44px a primary name needs around it (touch): later names keep clear of it while there is room, then of the box only
    const put = (it, i, res, pd = 6, primary = false) => { taken.push(pad(res.box, pd, 4)); if (primary && phone) { const rr = reach(res.box, pd); reachR.push(rr); if (it.fan) reachFan.add(rr); } it.lead = res.lead; it.anc = { mark: i, a: res.a }; slot(it, i, res.box.x - at[i][0], res.box.y - at[i][1]); };
    const attach = (it, i, r = 6, loose = false) => { const [x, y] = at[i]; return anchored(x, y, r, it.w, it.h, taken.concat(reachR), marks, W, H, { loose }); };
    // the opening line's nearest works first, then the projects: named at any zoom while they have a mark of their own in reach.
    // A name never drifts to another group's marks: with none close enough it is not drawn (the dock, Work list and search still reach it).
    const place = (l, loose = true, far = false) => {
      const o = { loose, pref: l.fan ? l.c : -1, r: 6, only: l.fan, free: false, prev: anchorOf(l), centre: at[centralOf(l.id, at, fanAt)] };
      const tryAt = (tk, extra = {}) => attachOwn(ownOf.get(l.id), otherOf.get(l.id), at, l.w, l.h, tk, marks, W, H, { ...o, ...extra, plain: (tk === full || tk === plainFull) && phone ? taken : null });
      // on a phone a new name leaves room for its own 44px as well as for the earlier names' (their reach plus 12px of the new one's), so two
      // names never share a gap too small for both. A fan name owns a dock chip, so if there is no such room it keeps the plain rule.
      const plainFull = taken.concat(reachR);
      const full = taken.concat(phone ? reachR.map((r) => (!l.fan && reachFan.has(r) ? r : pad(r, 6, 12))) : reachR);
      const chain = (f) => tryAt(f) || (far && tryAt(f, { max: 56 })) || (phone && tryAt(f, { only: false, pref: -1, max: 56 }));
      let b = chain(full) || (phone && l.fan && chain(plainFull));
      // no room for the lower name's 44px reach: it is not drawn rather than given a cramped hit area (the dock, Work list and search reach it)
      if (b) { l.c = b.mark; centrals.add(b.mark); put(l, b.mark, b, 6, true); } else hide(l);
    };
    const KEY = ['opensight', 'wildfire', 'algae', 'serenade'];
    if (phone && !showWorks) {
      // the phone's disclosure ladder: the two fan names (they own the dock chips), then one name per other group by its real score to the
      // opening line, then nothing else. Skills and contact are never named. Seven at most.
      const top2 = new Set(fan.slice(0, 2).map((n) => n.to));
      const used = new Set([...top2].map((id) => BY_ID[id].g));
      const picked = new Set(top2);
      for (const n of heroWorks(P, 12)) { const g = BY_ID[n.to].g; if (!used.has(g) && !['skills', 'contact'].includes(g) && picked.size < 7) { used.add(g); picked.add(n.to); } }
      const order = [...fan.slice(0, 2).map((n) => n.to), ...[...picked].filter((id) => !top2.has(id))];
      for (const id of order) place(L.W.find((w) => w.id === id), true, true);
      L.W.filter((w) => !picked.has(w.id)).forEach(hide);
      // discoverability: a group still without a name gets one light name (14px, a little quieter) on its nearest work, only where the
      // same 44px-reach test as every other name finds room. If it collides with anything, it stays unnamed.
      const named = new Set(L.W.filter((l) => l.shown && picked.has(l.id)).map((l) => BY_ID[l.id].g));
      // below 340px wide the extra names crowd the selection that follows, so the V7 ladder stands there
      for (const g of W < 340 ? [] : new Set(WORKS.map((w) => w.g))) {
        if (named.has(g) || ['skills', 'contact'].includes(g)) continue;
        for (const n of heroWorks(P, 12).filter((q) => BY_ID[q.to].g === g)) {
          const l = L.W.find((w) => w.id === n.to);
          const [w0, h0] = [l.w, l.h];
          l.el.classList.add('lite');
          l.w = Math.ceil(w0 * 14 / 15); l.h = Math.ceil(h0 * 14 / 15);
          place(l, true, true);
          if (l.shown) break;
          l.w = w0; l.h = h0; l.el.classList.remove('lite');
        }
      }
    } else {
      for (const l of L.W.filter((w) => w.fan)) place(l);
      // territory words are back plane, but the remaining labels still keep clear of them
      terrRects(at).forEach((r) => taken.push(r));
      L.W.filter((w) => !w.fan && KEY.includes(w.id)).forEach((l) => place(l, true, true));
      // the other works come in at 1.2, and yield to anything already placed
      L.W.filter((w) => !w.fan && !KEY.includes(w.id)).forEach((l) => { if (showWorks) place(l, false); else hide(l); });
    }
    // sentences come in past 2: the field is made of his words
    const cap = z > 2 ? (phone ? 8 : 24) : 0;
    let n = 0;
    for (const x of L.X) {
      if (n >= cap || centrals.has(x.i0)) { hide(x); continue; }
      const b = attach(x, x.i0, 3.5);
      if (b) { put(x, x.i0, b, 4); n++; } else hide(x);
    }
    L.C.forEach((c) => { c.on = false; L.fade(c, 0); });
    blend.snap(0);
    blend.set(1);
    slop();
    request();
  }

  // levels 1 and 2: the selected work grows, its three bridges are named with their scores, everything else steps back
  function arrangeLevel(at) {
    // the layer covers the right of the field on desktop and the bottom of it on phone
    lim.x0 = 16; lim.y0 = 6; lim.x1 = 1e9; lim.y1 = 1e9;
    const cover = [];
    if (mode === 'strip') { lim.x1 = stripX() - 14; cover.push({ x: stripX() - 14, y: 0, w: W, h: H }); }
    if (mode === 'half' || mode === 'peek') { lim.y1 = mode === 'half' ? H * 0.48 - 8 : H - 170; cover.push({ x: 0, y: lim.y1, w: W, h: H }); }
    const selW = L.W.find((l) => l.id === sel);
    const tg = nbs.map((n) => L.W.find((l) => l.id === n.to));
    const cls = (l) => (l === selW ? 'sel' : tg.includes(l) ? 'tgt' : 'dim');
    nbs.forEach((n, k) => { L.C[k].el.textContent = fmt(n.score); L.C[k].el.style.setProperty('--c', groupTextVar(BY_ID[n.to].g)); });
    L.sizeAll(cls);
    for (const it of [...L.X, ...L.C]) L.size(it);
    L.W.forEach((l) => sizeClass(l, cls(l)));
    const ui = uiRects();
    const taken = [...ui.map((r) => pad(r, 4)), ...cover, { x: 0, y: 0, w: W, h: 70 }];
    const marks = [...at];
    const bows = nbs.map((n) => curvePoints(at, n.ai, n.bi, [W / 2, H / 2]));
    for (const bw of bows) for (let k = 0; k < 14; k++) marks.push(bowAt(bw, (k + 0.5) / 14));
    const put = (it, i, res, pd = 5, primary = false) => { taken.push(primary ? reach(res.box, pd, 3) : pad(res.box, pd, 3)); it.lead = res.lead; it.anc = { mark: i, a: res.a }; slot(it, i, res.box.x - at[i][0], res.box.y - at[i][1]); };
    const ok = (it, i, r = 9) => { const [x, y] = at[i]; return anchored(x, y, r, it.w, it.h, taken, marks, W, H, { loose: false }); };
    // the selected work first, clear of its ring (r+6): right, left, below, above. Then its targets: these never hide
    const placeW = (l, i, isSel = false) => {
      const base0 = { avoid: isSel ? nbs.map((n) => at[n.bi]) : null, loose: true, pref: i, r: isSel ? 14 : 9, only: false, free: false, prev: anchorOf(l), sel: isSel, centre: at[centralOf(l.id, at, fanAt)] };
      const b = attachOwn(ownOf.get(l.id), otherOf.get(l.id), at, l.w, l.h, taken, marks, W, H, { ...base0, only: true })
        || attachOwn(ownOf.get(l.id), otherOf.get(l.id), at, l.w, l.h, taken, marks, W, H, base0)
        || attachOwn(ownOf.get(l.id), otherOf.get(l.id), at, l.w, l.h, taken, marks, W, H, { ...base0, free: true })
        || (isSel ? attachOwn(ownOf.get(l.id), otherOf.get(l.id), at, l.w, l.h, taken, marks, W, H, { ...base0, sel: false, r: 9 }) : null);
      if (b) { l.c = b.mark; centrals.add(b.mark); put(l, b.mark, b, 5, true); } else hide(l);
    };
    centrals = new Set();
    selW.c = nbs.length ? nbs[0].ai : bestHome(sel);
    centrals.add(selW.c);
    // the ring around the selected mark is an obstacle at r+6, so no name sits across it
    taken.push(ringHit(at[selW.c][0], at[selW.c][1], 12.8 * 1.08 + 6));
    for (const ri of [...(ring.i >= 0 && ring.a.to > 0.5 ? [ring.i] : []), ...(halo.a.to > 0.5 && halo.set.length <= 6 ? halo.set : [])]) taken.push(ringHit(at[ri][0], at[ri][1], 19));
    // scores outrank targets: each is placed on its edge before any name beside the targets
    const held = new Set([...members(sel, P).map((p) => idx.get(p.id)), ...nbs.flatMap((m) => [m.ai, m.bi])]); // the marks a score must not cover: the held work's and the bridge ends
    placeW(selW, selW.c, true);
    const picks = placeChips(bows, nbs.map((_, k) => L.C[k]), taken.slice(), () => [...held].map((mi) => at[mi]));
    nbs.forEach((n, k) => {
      const ch = L.C[k];
      const pk = picks[k];
      n.t = pk.t; ch.off = pk.off; ch.on = true;
      taken.push({ x: pk.c[0] - ch.w / 2 - 3, y: pk.c[1] - ch.h / 2 - 3, w: ch.w + 6, h: ch.h + 6 });
    });
    for (let k = nbs.length; k < 3; k++) { L.C[k].on = false; L.fade(L.C[k], 0); }
    L.S.forEach((c) => L.fade(c, 0));
    nbs.forEach((n, k) => { tg[k].c = n.bi; centrals.add(n.bi); placeW(tg[k], n.bi); });
    // excerpts of the sentences the edges join
    const exWant = nbs.flatMap((n) => [n.bi, n.ai]);
    let ex = 0;
    const deep = target[0] > 2; // past 2 the sentences themselves are named
    for (const x of L.X) {
      if ((!exWant.includes(x.i0) && !deep) || ex >= (phone ? 4 : 7) + (deep ? (phone ? 6 : 16) : 0) || centrals.has(x.i0)) { hide(x); continue; }
      const b = ok(x, x.i0, 4.5);
      if (b) { put(x, x.i0, b, 4); ex++; } else hide(x);
    }
    // the rest of the works, small and quiet, only where there is room
    L.W.filter((l) => l !== selW && !tg.includes(l)).forEach((l) => {
      const i = centralOf(l.id, at, fanAt);
      l.c = i;
      const [x, y] = at[i];
      const inside = x > lim.x0 && x < Math.min(W - 6, lim.x1) && y > lim.y0 && y < Math.min(H - 6, lim.y1);
      const b = inside && !phone && target[0] >= 1.2 ? attachW(l, at, taken, marks, false) : null;
      if (b) { l.c = b.mark; put(l, b.mark, b, 4); } else hide(l);
    });
    blend.snap(0);
    blend.set(1);
    slop();
    request();
  }
  // the sentence a work's name sits beside: its most central, as at rest
  const bestHome = (id) => centralOf(id, base, fanAt);
  function terrRects(at) {
    return L.T.map((t, k) => {
      const [x, y] = project([cenWorld[k]], target, W, H)[0];
      return { x: x - t.w / 2, y: y - t.h / 2, w: t.w, h: t.h };
    });
  }

  // ---- layout ----
  function layout() {
    const w = canvas.clientWidth;
    const h = canvas.clientHeight;
    if (!w || !h || (w === W && h === H)) return;
    W = w;
    H = h;
    phone = W < 600;
    barB = els.bar ? Math.max(56, els.bar.getBoundingClientRect().bottom) : 56;
    homeB = home?.isConnected ? home.getBoundingClientRect().bottom : 0;
    stacked = phone || H > W * 1.1 || H < 520; // a short window (200% zoom) stacks the statement over the field rather than beside it
    const m = phone ? { l: 22, r: 22, t: 84, b: 190 } : stacked ? { l: 40, r: 40, t: 100, b: 130 } : { l: 56, r: 56, t: 104, b: 78 };
    // statement size first: it decides where the opening line can sit, and keeps its neighbours in sight
    const hx = stacked ? W * 0.5 : W * 0.47;
    statement.style.width = `${Math.round(stacked ? Math.min(W - 2 * (phone ? 20 : 40), 640) : Math.max(300, Math.min(W * 0.4, hx - 90)))}px`;
    stmSize.w = stmSize.h = null;
    const bh = statement.offsetHeight;
    heroAt = stacked ? [hx, Math.max(H * (phone ? 0.36 : 0.3), bh + 100 + 38)] : [hx, Math.max(H * 0.5, bh + 100 + 16)];
    const sb = statementBox(heroAt[0], heroAt[1]);
    if (stacked) m.t = Math.min(sb.y + sb.h + 18, heroAt[1] - 40);
    // the caption has a solid backing and marks do not sit under it
    const cr = !phone && els.figcap.offsetWidth ? rectOf(els.figcap) : null;
    base = place(P, E.layout, W, H, m, hero, heroAt, [{ x: sb.x - 20, y: sb.y - 20, w: sb.w + 40, h: sb.h + 40 }, ...(cr ? [{ x: cr.x - 14, y: cr.y - 16, w: Math.min(cr.w, 440) + 28, h: cr.h + 36 }] : [])], []);
    // phone arrival: one uniform zoom about the opening line (it stays under its statement) brings every mark, plus 12px at the sides and
    // bottom, inside x 16..W-16 and above the dock, then a plain shift takes up what is left. Never stretched, never larger than 1.
    if (phone) {
      const dockTop = H - (matchMedia('(max-height: 700px)').matches ? 174 : 200) - 16; // the dock at rest, whatever level it is in now
      const [hx0, hy0] = base[hero];
      const bw = Math.max(...base.map((q) => q[0])) - Math.min(...base.map((q) => q[0])) + 24;
      let s = Math.min(1, (W - 32) / bw);
      for (const [, y] of base) { const dy = y - hy0; if (dy < 0) s = Math.min(s, (hy0 - (sb.y + sb.h)) / -dy); else if (dy > 0) s = Math.min(s, (dockTop - 12 - hy0) / dy); }
      if (s < 1) base = base.map(([x, y]) => [hx0 + (x - hx0) * s, hy0 + (y - hy0) * s]);
      const xs = base.map((q) => q[0]);
      const ys = base.map((q) => q[1]);
      const tx = Math.max(...xs) > W - 28 ? W - 28 - Math.max(...xs) : Math.min(...xs) < 28 ? 28 - Math.min(...xs) : 0;
      const ty = Math.min(0, dockTop - 12 - Math.max(...ys));
      if (tx || ty) base = base.map(([x, y]) => [x + tx, y + ty]);
    }
    mid = [W / 2, H / 2];
    for (const l of L.W) l.i = fanAt.get(l.id) ?? idx.get(members(l.id, P)[0].id);
    L.measure();
    // territory words sit at density peaks: the member with the most same-group neighbours, then the freest rect nearby
    const ctrSet = new Set(WORKS.map((w) => centralOf(w.id, base, fanAt)));
    const obst = [pad(sb, 18), ...uiRects().map((r) => pad(r, 6)), ...(stacked ? [{ x: 0, y: 0, w: W, h: sb.y + sb.h + 12 }] : [])];
    const edgePts = edgeSamples(base);
    const placedT = [];
    terrIdx.forEach((list, k) => {
      let best = list[0];
      let bn = -1;
      for (const i of list) {
        let n = 0;
        for (const j of list) if (Math.hypot(base[i][0] - base[j][0], base[i][1] - base[j][1]) < 160) n++;
        if (n > bn) { bn = n; best = i; }
      }
      const [px, py] = base[best];
      const { w, h } = L.T[k];
      let pick = null;
      let cost = Infinity;
      for (let dy = -0.3 * H; dy <= 0.3 * H; dy += 40)
        for (let dx = -0.3 * W; dx <= 0.3 * W; dx += 40) {
          const r = { x: px + dx - w / 2, y: py + dy - h / 2, w, h };
          if (r.x < 16 || r.y < 16 || r.x + w > W - 16 || r.y + h > H - 16) continue;
          if (obst.some((o) => overlap(o, r)) || placedT.some((o) => overlap(pad(o, 10), r))) continue;
          const under = (q) => q[0] > r.x && q[0] < r.x + w && q[1] > r.y && q[1] < r.y + h;
          const c = base.reduce((n, q, i) => n + (i === hero ? 6 : under(q) ? (ctrSet.has(i) ? 4 : 0.4) : 0), 0) + edgePts.filter(under).length * 0.5 + Math.hypot(dx, dy) * 0.012;
          if (c < cost) { cost = c; pick = r; }
        }
      pick ||= { x: Math.min(Math.max(px - w / 2, 16), W - w - 16), y: Math.min(Math.max(py - h / 2, 16), H - h - 16), w, h };
      placedT.push(pick);
      cenWorld[k] = [pick.x + w / 2, pick.y + h / 2];
    });
    target = [1, W / 2, H / 2];
    cam.forEach((s, k) => s.snap(target[k]));
    FIT[1] = W / 2;
    FIT[2] = H / 2;
    resolve(0);
    if (pendingSel) { const a = pendingSel; pendingSel = null; sel = null; select(...a); return; }
    if (sel) { nbs = bridges(sel, P).map((n) => ({ ...n, ai: idx.get(n.a.id), bi: idx.get(n.b.id) })); frameTo(true); }
    arrange();
    request();
  }
  new ResizeObserver(layout).observe(canvas);
  // the visual viewport changes without the canvas changing (browser bars, keyboard): marks and labels are re-solved against what is actually visible
  let vvT = 0;
  window.visualViewport?.addEventListener('resize', () => { clearTimeout(vvT); vvT = setTimeout(() => { layout(); if (base.length) { L.measure(); arrange(); request(); } }, 60); });
  addEventListener('orientationchange', () => { clearTimeout(vvT); vvT = setTimeout(() => { layout(); if (base.length) { arrange(); request(); } }, 250); });
  // the caption's height is a layout input for what sits above it (zoom in case mode)
  if (els.figcap) new ResizeObserver(() => root.style.setProperty('--cap-h', `${els.figcap.offsetHeight}px`)).observe(els.figcap);
  document.fonts.ready.then(() => { W = 0; layout(); wake(); });
  // the opening fan draws once per session, the moment the field is shown. Any input snaps it to its end.
  function startFan() {
    if (!fanFirst) return;
    try { sessionStorage.setItem('nn-fan', '1'); } catch { /* private mode */ }
    if (lvl > 0 || sel || reduced.matches) return fanP.forEach((e) => e.snap(1));
    const ac = new AbortController();
    const skip = () => { ac.abort(); fanP.forEach((e) => e.snap(1)); };
    for (const ev of ['pointerdown', 'keydown', 'wheel', 'touchstart']) addEventListener(ev, skip, { capture: true, passive: true, signal: ac.signal });
    fanP.forEach((e, k) => e.set(1, { dur: 300, delay: [0, 35, 65, 90, 110][k] }));
    setTimeout(() => ac.abort(), 700);
  }
  if (fanFirst) {
    const root0 = document.documentElement;
    const go = () => requestAnimationFrame(() => requestAnimationFrame(startFan));
    if (root0.classList.contains('ready')) go();
    else new MutationObserver((_, ob) => { if (root0.classList.contains('ready')) { ob.disconnect(); go(); } }).observe(root0, { attributes: true, attributeFilter: ['class'] });
  }

  // ---- camera input ----
  const zoomBtns = root.querySelectorAll('.zoom button');
  const atFit = () => Math.abs(target[0] - 1) < 0.01 && Math.abs(target[1] - W / 2) < 2 && Math.abs(target[2] - H / 2) < 2;
  function syncZoom() {
    const fit = root.querySelector('[data-z="fit"]');
    const done = atFit();
    fit.disabled = done;
    root.classList.toggle('zoomed', !done);
  }
  function go(z, cx, cy, snap = false, free = false) {
    if (!free) { z = clamp(z, lvl ? 0.3 : 0.8, 3); cx = clamp(cx, W * 0.05, W * 0.95); cy = clamp(cy, H * 0.05, H * 0.95); }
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
    ({ in: () => step(1.4), out: () => step(1 / 1.4), fit: () => api.fit() }[b.dataset.z])();
  });
  canvas.addEventListener('wheel', (e) => {
    e.preventDefault();
    const f = Math.exp(-e.deltaY * (e.ctrlKey ? 0.01 : 0.0016));
    go(...about(e.clientX, e.clientY, target[0] * f));
  }, { passive: false });

  const ptrs = new Map();
  let pinch = 0;
  let tap = null;
  canvas.addEventListener('pointerdown', (e) => {
    canvas.setPointerCapture(e.pointerId);
    ptrs.set(e.pointerId, [e.clientX, e.clientY]);
    clearTimeout(tap?.timer);
    tap = ptrs.size === 1 ? { x: e.clientX, y: e.clientY, t: performance.now(), moved: false, held: false, type: e.pointerType } : null;
    if (tap && e.pointerType !== 'mouse') {
      const r = canvas.getBoundingClientRect();
      const press = tap;
      press.timer = setTimeout(() => {
        const i = nearestTo(press.x - r.left, press.y - r.top, 30);
        if (press.moved || i < 0) return;
        press.held = true;
        navigator.vibrate?.(8);
        light(i);
        api.onHover?.(i, 'press');
      }, 380);
    }
    pinch = ptrs.size === 2 ? Math.hypot(...[...ptrs.values()].reduce((a, p) => [a[0] - p[0], a[1] - p[1]], [0, 0])) : 0;
  });
  canvas.addEventListener('pointermove', (e) => {
    par[0] = e.clientX / W - 0.5;
    par[1] = e.clientY / H - 0.5;
    if (!ptrs.has(e.pointerId)) { if (e.pointerType === 'mouse') parallax(); return; }
    const prev = ptrs.get(e.pointerId);
    ptrs.set(e.pointerId, [e.clientX, e.clientY]);
    if (tap && Math.hypot(e.clientX - tap.x, e.clientY - tap.y) > 8) { tap.moved = true; clearTimeout(tap.timer); }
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
  canvas.addEventListener('pointerup', (e) => {
    const t = tap;
    tap = null;
    clearTimeout(t?.timer);
    if (!t || t.moved) return;
    if (t.held) { api.onHover?.(null); return; }
    const r = canvas.getBoundingClientRect();
    const i = nearestTo(e.clientX - r.left, e.clientY - r.top, e.pointerType === 'mouse' ? 24 : 26);
    if (i === hero) api.onHome?.();
    else if (i >= 0) api.onPick?.(i, { point: true });
    else if (lvl && e.pointerType === 'mouse') { /* empty field: nothing opens */ }
  });
  canvas.addEventListener('pointerup', up);
  canvas.addEventListener('pointercancel', (e) => { clearTimeout(tap?.timer); tap = null; api.onHover?.(null); up(e); });
  let parT = 0;
  function parallax() { if (parT || reduced.matches) return; parT = requestAnimationFrame(() => { parT = 0; const px = par[0].toFixed(3); const py = par[1].toFixed(3); /* set on the two consumers only: a root-level custom property restyles the whole tree on every move */ for (const el of [canvas, ...root.querySelectorAll('.terr')]) { el.style.setProperty('--px', px); el.style.setProperty('--py', py); } }); }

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
      tagWc = 0;
      live.textContent = tag.textContent;
    }
    request();
  };
  canvas.addEventListener('focus', () => { if (canvas.matches(':focus-visible') && cursor === null) point(hero); });
  canvas.addEventListener('blur', () => point(null));
  canvas.addEventListener('keydown', (e) => {
    if (e.key === '0') return api.fit();
    if (e.key === '+' || e.key === '=') return step(1.4);
    if (e.key === '-') return step(1 / 1.4);
    if ((e.key === 'Enter' || e.key === ' ') && cursor !== null) { e.preventDefault(); return cursor === hero ? api.onHome?.() : api.onPick?.(cursor, { key: true }); }
    if ((e.key === '[' || e.key === ']') && nbs.length) {
      lit3 = (lit3 + (e.key === ']' ? 1 : nbs.length - 1) + (lit3 < 0 && e.key === '[' ? 1 : 0)) % nbs.length;
      syncLit();
      const n = nbs[lit3];
      live.textContent = `${BY_ID[sel].name}, bridge ${fmt(n.score)} to ${BY_ID[n.to].name}, ${lit3 + 1} of ${nbs.length}`;
      request();
      return;
    }
    if (e.key === 'f' && nbs.length && lit3 >= 0) return api.onFollowEdge?.(nbs[lit3]);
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

  // ---- hand: proximity moire, press light, cursor hairline, one-time hint ----
  const nearestTo = (x, y, rad) => {
    let best = -1;
    let d0 = rad;
    for (let i = 0; i < P.length; i++) { const d = Math.hypot(sx[i] - x, sy[i] - y); if (d < d0) { d0 = d; best = i; } }
    return best;
  };
  function light(i) {
    if (i === litI) return;
    litI = i;
    root.dispatchEvent(new CustomEvent('markhover', { detail: { i } }));
    lit.snap(0);
    lit.set(1);
    clearTimeout(moiTimer);
    clearTimeout(moiDwell);
    if (i === hero) return;
    // the interference needs a contour solve: it starts after a 120ms dwell, so sweeping across marks never pays for it
    moiDwell = setTimeout(() => {
      if (litI !== i) return;
      if (!moiCache.has(i)) moiCache.set(i, solve(base, P.map((p) => dotp(P[i].v, p.v)), WORLD()));
      moiSet = moiCache.get(i);
      moiI = i;
      moi.set(1);
    }, 120);
  }
  function unlight() {
    if (litI < 0) return;
    root.dispatchEvent(new CustomEvent('markhover', { detail: { i: -1 } }));
    lit.set(0);
    const was = litI;
    clearTimeout(moiTimer);
    clearTimeout(moiDwell);
    moiTimer = setTimeout(() => { moi.set(0); }, 600);
    setTimeout(() => { if (litI === was && lit.x < 0.02) litI = -1; request(); }, 400);
  }
  const hair = { on: false, x: 0, y: 0, i: -1, a: 0, t: 0 };
  const hl = document.createElement('div');
  hl.className = 'hl';
  hl.setAttribute('aria-hidden', 'true');
  root.append(hl);
  const hairA = spring({ k: 200, c: 26, from: 0, eps: 0.004, onUpdate: () => request() });
  function hairline(x, y) {
    const i = nearestTo(x, y, 260);
    if (i < 0 || i === hero) { hairA.set(0); return; }
    hair.x = x; hair.y = y; hair.i = i;
    hl.textContent = fmt(dotp(heroV, P[i].v));
    hairA.set(1);
    clearTimeout(hair.t);
    hair.t = setTimeout(() => hairA.set(0), 900);
    request();
  }
  let hint = null;
  const hinted = (() => { try { return sessionStorage.getItem('nn-hint') === '1'; } catch { return false; } })();
  if (!hinted) {
    hint = document.createElement('span');
    hint.className = 'hint';
    const touch = matchMedia('(pointer: coarse)').matches || phone;
    hint.textContent = touch ? 'tap a mark · hold to peek' : '· hover a mark · / to search';
    if (touch) { hint.classList.add('ph'); root.append(hint); } else els.figcap.append(hint);
  }
  const dismissHint = () => {
    if (!hint) return;
    const h = hint;
    hint = null;
    try { sessionStorage.setItem('nn-hint', '1'); } catch { /* private mode */ }
    h.classList.add('gone');
    setTimeout(() => h.remove(), 400);
  };
  root.addEventListener('pointermove', (e) => {
    if (e.pointerType !== 'mouse' || ptrs.size || !base.length) return;
    const r = canvas.getBoundingClientRect();
    const x = e.clientX - r.left;
    const y = e.clientY - r.top;
    if (e.target.closest?.('.wl')) { hairA.set(0); return; }
    if (e.target.closest?.('.pill, .zoom, .ptag, .statement a')) { unlight(); hairA.set(0); return; }
    const i = nearestTo(x, y, 28);
    if (i >= 0) { light(i); hairA.set(0); dismissHint(); if (hotS.to) hotS.set(0); } else { unlight(); hairline(x, y); hoverRing(x, y); }
    if (i !== hovered) { hovered = i; api.onHover?.(i >= 0 && i !== hero ? i : null); }
  });
  let hovered = -1;
  root.addEventListener('pointerleave', () => { unlight(); hairA.set(0); hotS.set(0); if (hovered >= 0) { hovered = -1; api.onHover?.(null); } });
  for (const l of L.W) {
    l.el.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse') { hovered = l.c; light(l.c); api.onHover?.(l.c); } });
    l.el.addEventListener('pointerleave', (e) => { if (e.pointerType === 'mouse') { hovered = -1; unlight(); api.onHover?.(null); } });
  }
  home.addEventListener('click', () => api.onHome?.());
  canvas.addEventListener('pointerdown', (e) => {
    dismissHint();
    const r = canvas.getBoundingClientRect();
    const i = nearestTo(e.clientX - r.left, e.clientY - r.top, 22);
    if (i >= 0) light(i);
  });
  for (const ev of ['pointerup', 'pointercancel']) canvas.addEventListener(ev, unlight);
  addEventListener('keydown', dismissHint);
  canvas.addEventListener('wheel', dismissHint, { passive: true });

  // ---- levels: select a work, frame its neighbourhood, light its bridges ----
  const stripX = () => Math.max(W * 0.44, W - 820); // where the desktop layer begins: the field keeps this much
  function rectFor() {
    if (mode === 'strip') { const y0 = Math.max(H * 0.16, homeB + 36); return { x: 24, y: y0, w: stripX() - 14 - 48, h: Math.max(100, H - 36 - y0) }; }
    if (phone) {
      // the selected work and its three targets fit y from the header + 24 to the detent - 24, x from 24 to W - 24
      const y0 = Math.max(barB, homeB + 12) + 24; // below the pill, so chips never touch it
      const y1 = (mode === 'half' ? H * 0.5 : mode === 'peek' ? H - 170 : H - 170) - 24;
      return { x: 24, y: y0, w: W - 48, h: Math.max(80, y1 - y0) };
    }
    return { x: W * 0.06, y: H * 0.17, w: W * 0.88, h: H * 0.66 };
  }
  function frameTo(snap = false) {
    // phone: only the selected mark(s) and the three target ends decide the zoom, so the names have room. Desktop frames the whole work.
    const set = new Set(phone ? [] : members(sel, P).map((p) => idx.get(p.id)));
    for (const n of nbs) { set.add(n.ai); set.add(n.bi); }
    if (!set.size) members(sel, P).forEach((p) => set.add(idx.get(p.id)));
    let [x0, y0, x1, y1] = [1e9, 1e9, -1e9, -1e9];
    for (const i of set) { x0 = Math.min(x0, base[i][0]); x1 = Math.max(x1, base[i][0]); y0 = Math.min(y0, base[i][1]); y1 = Math.max(y1, base[i][1]); }
    const R = rectFor();
    const padX = phone ? (W < 360 ? 56 : 0) : mode === 'strip' ? 120 : 150;
    const padY = phone ? 0 : 80;
    const z = clamp(Math.min((R.w - padX) / Math.max(x1 - x0, 120), (R.h - padY) / Math.max(y1 - y0, 100)), 0.3, phone ? 3 : 2.1);
    const mx = (x0 + x1) / 2;
    const my = (y0 + y1) / 2;
    go(z, mx - (R.x + R.w / 2 - W / 2) / z, my - (R.y + R.h / 2 - H / 2) / z, snap, true);
  }
  const timers = [];
  const focusOn = (i) => { focus = i; focusPt = null; focusScores = P.map((p) => dotp(P[i].v, p.v)); resolve(600); };
  let panned = null;
  let lineFrom = null;
  let searchSc = null; // search lights the field: radius and opacity follow score
  let searchMax = 1;
  let pendingSel = null; // asked for before the first layout: applied as soon as there is one
  function select(id, m = 'full', { snap = false } = {}) {
    if (!base.length) { pendingSel = [id, m, { snap: true }]; return; }
    snap ||= byKey();
    const fresh = id !== sel;
    const prev = sel, oldNbs = nbs, oldP = edgeP.map((e) => e.x);
    if (fresh && !snap && !reduced.matches) selPulse.t0 = performance.now(); else if (snap) selPulse.t0 = 0;
    sel = id;
    mode = m;
    lvl = m === 'full' ? 1 : 2;
    root.dataset.lvl = String(lvl);
    nbs = bridges(id, P).map((n) => ({ ...n, ai: idx.get(n.a.id), bi: idx.get(n.b.id), t: 0.5 }));
    rel.fill(0);
    for (const p of members(id, P)) rel[idx.get(p.id)] = 2;
    for (const n of nbs) rel[n.bi] = 1;
    lit3 = -1; ringEdge = -1;
    syncLit(true);
    timers.splice(0).forEach(clearTimeout);
    // continuity: the edge between the old work and this one stays when the old one is in this one's top three, otherwise it fades out in 240 ms
    let keep = -1;
    ghost = null;
    if (fresh && prev && !snap) {
      const ko = oldNbs.findIndex((n) => n.to === id);
      if (ko >= 0 && oldP[ko] > 0.98) {
        keep = nbs.findIndex((n) => n.to === prev);
        const c = L.C[ko];
        if (keep < 0 && !reduced.matches && c.el.textContent) {
          const gc = ghostChip();
          gc.el.textContent = c.el.textContent; gc.el.style.setProperty('--c', c.el.style.getPropertyValue('--c')); L.size(gc);
          ghost = { ai: oldNbs[ko].ai, bi: oldNbs[ko].bi, g: BY_ID[id].g, t: oldNbs[ko].t ?? 0.5, off: c.off, t0: performance.now(), chip: gc };
        }
      }
    }
    if (fresh) edgeP.forEach((e, k) => { if (k !== keep) e.snap(0); });
    away[snap ? 'snap' : 'set'](1);
    dim[snap ? 'snap' : 'set'](1);
    if (fresh) { moiSet = null; moi.snap(0); }
    focusOn(nbs.length ? nbs[0].ai : idx.get(members(id, P)[0].id));
    frameTo(snap);
    if (keep >= 0) edgeP[keep].snap(1);
    let rank = 0;
    nbs.forEach((n, k) => {
      if (snap || k === keep) return snap ? edgeP[k].snap(1) : undefined;
      edgeP[k].set(1, { dur: clamp(edgeLenAt(n.ai, n.bi, target) / 1.8, 240, 360), delay: REV[rank++] ?? 80 });
    });
    arrange();
    wake();
  }
  function homeAgain() {
    pendingSel = null;
    sel = null; lvl = 0; mode = 'full'; nbs = []; lit3 = -1; ringEdge = -1; syncLit(true);
    timers.splice(0).forEach(clearTimeout);
    root.dataset.lvl = '0';
    rel.fill(0);
    const sn = byKey() ? 'snap' : 'set';
    edgeP.forEach((e) => (sn === 'snap' ? e.snap(0) : e.set(0, { dur: 160 })));
    ghost = null; L.fade(ghostChip(), 0);
    away[sn](0); dim[sn](0);
    ring.a.set(0);
    focusOn(hero);
    go(1, W / 2, H / 2, byKey(), true);
    arrange();
    wake();
  }
  // retarget the camera frame without changing the selection (the layer opens or the sheet changes detent)
  function reframe(m, snap = false) { if (pendingSel) { pendingSel[1] = m; return; } if (!sel) return; mode = m; lvl = m === 'full' ? 1 : 2; root.dataset.lvl = String(lvl); frameTo(snap); arrange(); }
  function setRing(id, opts = {}) {
    const i = id ? idx.get(id) : undefined;
    // a deep link can ask for a ring before the first layout has placed any mark: wait for the positions, for up to two seconds
    if (i !== undefined && !base[i]) { if ((opts.tries || 0) < 120) requestAnimationFrame(() => setRing(id, { ...opts, tries: (opts.tries || 0) + 1 })); return; }
    if (i === undefined) { ring.a.set(0); if (ringEdge >= 0) { ringEdge = -1; syncLit(); } return; }
    const ke = nbs.findIndex((n) => (n.ai === i || n.bi === i) && edgeP[nbs.indexOf(n)].x > 0.5);
    if (ke !== ringEdge) { ringEdge = ke; syncLit(); }
    const instant = opts.snap || byKey();
    if (instant || ring.i < 0 || ring.a.x < 0.05) { ring.px.snap(base[i][0]); ring.py.snap(base[i][1]); } else { ring.px.set(base[i][0]); ring.py.set(base[i][1]); }
    ring.i = i;
    ring.a[instant ? 'snap' : 'set'](1);
  }
  // Follow: a dot rides the edge a to b (sentence ids) in ms, then done() runs. Screen length of that edge, for the caller's duration.
  const edgeLenAt = (a, b, cam) => bowLen(curvePoints(project(base, cam, W, H), a, b, [W / 2, H / 2]));
  function edgeLen(aId, bId) {
    const a = idx.get(aId);
    const b = idx.get(bId);
    if (a === undefined || b === undefined) return 0;
    return edgeLenAt(a, b, camNow());
  }
  function rideEdge(aId, bId, ms, done) {
    const a = idx.get(aId);
    const b = idx.get(bId);
    if (a === undefined || b === undefined) return done?.();
    if (rideDot.on) { const d = rideDot.done; rideDot.on = false; rideDot.done = null; d?.(); }
    // reduced motion: the edge brightens for 120ms and no dot travels
    Object.assign(rideDot, { on: true, a, b, ms: reduced.matches ? 120 : ms, t0: performance.now(), done, dot: !reduced.matches, land: 0 });
    request();
  }
  // Semantic illumination (hover or focus on a name): after the caller's dwell, the true top three neighbours' marks ring by their cosine,
  // and every other name steps to .55. id null releases it. Returns the three { to, s } it used, or null. Nothing is drawn that is not a bridge.
  function illuminate(id, opts = {}) {
    const now = performance.now();
    const into = (to, dur) => { ill.x0 = ill.x; ill.to = to; ill.t0 = now; ill.dur = opts.instant || reduced.matches ? 1 : dur; request(); };
    if (!id || !BY_ID[id]) { ill.id = null; into(0, 120); root.classList.remove('illum'); L.W.forEach((l) => l.el.classList.remove('ill')); return null; }
    const br = bridges(id, P);
    ill.id = id;
    ill.set = br.map((n) => ({ i: idx.get(n.b.id), s: n.score }));
    const kin = new Set([id, ...br.map((n) => n.to)]);
    L.W.forEach((l) => l.el.classList.toggle('ill', kin.has(l.id)));
    root.classList.add('illum');
    into(1, 160);
    return br.map((n) => ({ to: n.to, s: n.score }));
  }
  const stopRide = () => { if (!rideDot.on) return; rideDot.on = false; const d = rideDot.done; rideDot.done = null; d?.(); request(); };

  // ---- API ----
  Object.defineProperties(api, Object.getOwnPropertyDescriptors({
    focusVector(v, i = null) { focus = i ?? hero; focusScores = P.map((p) => dotp(v, p.v)); resolve(600); request(); },
    focus(i) { this.focusVector(P[i ?? hero].v, i); },
    fit: () => (lvl ? api.onHome?.() : fit()),
    hero: () => ({ at: heroAt, box }),
    reset: layout,
    lines: () => ({ e: edgeP.map((e) => e.x), t: nbs.map((n) => n.t ?? 0.5), c: L.C.map((c) => +c.el.style.opacity || 0), fan: fanP.map((e) => e.x), fc: L.S.map((c) => +c.el.style.opacity || 0), ghost: !!ghost, ride: rideDot.on }),
    select, home: homeAgain, reframe, ring: setRing, ringSentence: setRing, ride: rideEdge, edgeLen, illuminate, stopRide,
    lit(k) { lit3 = k; syncLit(); },
    search(sc, opts) {
      searchSc = sc;
      searchMax = sc ? Math.max(0.01, ...sc) : 1;
      halo.set = sc && opts?.ring ? opts.ring : opts?.halo && sc ? sc.map((v, i) => (v > 0 ? i : -1)).filter((i) => i >= 0) : [];
      halo.a.set(halo.set.length ? 1 : 0);
      if (sc && opts?.keep) { /* keyword hits light marks and names only, the rings stay where they were */ } else if (sc) { focus = sc.indexOf(Math.max(...sc)); focusScores = sc.map((v) => v * (0.45 / searchMax)); resolve(400); } else focusOn(sel ? (nbs.length ? nbs[0].ai : focus) : hero);
      // the works that hold the best hits light their names, the rest recede
      const hit = new Set();
      if (sc) for (const [i, w] of workAt) if (sc[i] >= 0.5 * searchMax) hit.add(w);
      for (const l of L.W) l.el.classList.toggle('hit', hit.has(l.id));
      if (sc) root.dataset.search = '1'; else delete root.dataset.search;
      if (halo.set.length && halo.set.length <= 6) arrange(); // names keep clear of the sentence rings
      request();
    },
    // a section panel opens over the left: the field slides right and comes back
    // Experience: the opening line and its five nearest edges fill the free part of the stage, 15% padded. Off puts the camera back.
    frameLine(on, reg = {}) {
      if (!base.length) return;
      if (!on) { if (lineFrom) { const c = lineFrom; lineFrom = null; go(c[0], c[1], c[2], byKey(), true); } return; }
      if (lvl) return;
      const pts = [hero, ...fan.map((n) => n.i)].map((i) => base[i]);
      const { left = 0, top = 0, right = W, bottom = H } = reg;
      const xs = pts.map((q) => q[0]);
      const ys = pts.map((q) => q[1]);
      const bw = Math.max(...xs) - Math.min(...xs);
      const bh = Math.max(...ys) - Math.min(...ys);
      const z = clamp(Math.min(((right - left) * 0.7) / (bw || 1), ((bottom - top) * 0.7) / (bh || 1)), 0.8, 3);
      const mx = (Math.max(...xs) + Math.min(...xs)) / 2;
      const my = (Math.max(...ys) + Math.min(...ys)) / 2;
      lineFrom ||= target.slice();
      go(z, mx - ((left + right) / 2 - W / 2) / z, my - ((top + bottom) / 2 - H / 2) / z, byKey(), true);
    },
    // every visible work name with its distance to the nearest own mark and to the nearest mark of another group, for tests
    labelAudit() {
      const c = canvas.getBoundingClientRect();
      const gap = (r, x, y) => Math.hypot(Math.max(r.left - c.left - x, 0, x - (r.right - c.left)), Math.max(r.top - c.top - y, 0, y - (r.bottom - c.top)));
      return L.W.filter((l) => l.el.isConnected && l.shown && +getComputedStyle(l.el).opacity > 0.05).map((l) => {
        const r = l.el.getBoundingClientRect();
        let own = 1e9; let other = 1e9;
        for (const [i, wid] of workAt) {
          const d = gap(r, sx[i], sy[i]);
          if (wid === l.id) own = Math.min(own, d); else if (BY_ID[wid].g !== BY_ID[l.id].g) other = Math.min(other, d);
        }
        return { id: l.id, own: +own.toFixed(1), other: +other.toFixed(1), lead: !!l.lead };
      });
    },
    // every visible score with the edge it belongs to, for tests: each one must sit on a drawn edge
    scores() {
      const out = [];
      const seen = (el) => el.isConnected && +getComputedStyle(el).opacity > 0.05;
      const onCurve = (bw, r, p) => { let d = 1e9; for (let k = 0; k <= 40; k++) { const [x, y] = bowAt(bw, k / 40); d = Math.min(d, Math.hypot(x - p.cx, y - p.cy)); } return d; };
      const at = P.map((_, i) => [sx[i], sy[i]]);
      const rc = (el) => { const r = el.getBoundingClientRect(); const c = canvas.getBoundingClientRect(); return { cx: r.left - c.left + r.width / 2, cy: r.top - c.top + r.height / 2 }; };
      L.S.forEach((c, k) => { if (!seen(c.el)) return; const bw = curvePoints(at, hero, fan[k].i, [W / 2, H / 2]); out.push({ kind: 'fan', edge: `${HERO_ID}>${fan[k].to}`, text: c.el.textContent, drawn: 1 - 0.82 * away.x > 0.5, off: +onCurve(bw, 0, rc(c.el)).toFixed(1) }); });
      L.C.forEach((c, k) => { if (!c.on || !seen(c.el) || !nbs[k]) return; const bw = curvePoints(at, nbs[k].ai, nbs[k].bi, [W / 2, H / 2]); out.push({ kind: 'bridge', edge: `${nbs[k].a.id}>${nbs[k].b.id}`, text: c.el.textContent, drawn: edgeP[k].x > 0.9, off: +onCurve(bw, 0, rc(c.el)).toFixed(1) }); });
      Q.chips.forEach((c, k) => { if (!seen(c) || Q.to[k] < 0) return; const bw = curvePoints([[W / 2 + (Q.x.x - target[1]) * target[0], H / 2 + (Q.y.x - target[2]) * target[0]], at[Q.to[k]]], 0, 1, [W / 2, H / 2]); out.push({ kind: 'query', edge: `query>${P[Q.to[k]].id}`, text: c.textContent, drawn: Q.e[k].x > 0.9, off: +onCurve(bw, 0, rc(c)).toFixed(1) }); });
      return out;
    },
    shift(px) {
      if (px && !panned && lvl === 0) { panned = target.slice(); go(target[0], target[1] - px / target[0], target[2]); }
      else if (!px && panned) { if (lvl === 0) go(panned[0], panned[1], panned[2]); panned = null; }
    },
    // the camera follows the highlighted result, landing it at a screen height (a fraction of the viewport)
    look(i, f = 0.5) { const z = Math.max(target[0], 1.5); go(z, base[i][0], base[i][1] - (H * f - H / 2) / z); },
    get cam() { return target.slice(); },
    ...queryApi,
    camTo(c, snap = false) { go(c[0], c[1], c[2], snap, true); },
    glow(id) { const l = id && L.W.find((w) => w.id === id); if (l) light(l.c); else unlight(); },
    cursorTo(id) { const i = idx.get(id); if (i !== undefined && cursor !== null) point(i); },
    get level() { return lvl; },
    get selected() { return sel; },
    get bridges() { return nbs; },
    // every visible score chip: the hover card treats them as obstacles so it never hides a number
    edgeChipRects(id) {
      const out = [];
      const add = (c) => { if (c.el.isConnected && !c.gone && +getComputedStyle(c.el).opacity > 0.05) { const r = c.el.getBoundingClientRect(); if (r.width) out.push(r); } };
      L.S.forEach(add);
      L.C.forEach(add);
      return out;
    },
    labelRect(id) { const l = L.W.find((w) => w.id === id); return l ? l.el.getBoundingClientRect() : null; },
    // on-screen rects of every other visible word, so a control placed near the held name can keep clear of them
    // labels already on screen, plus the neighbours' labels that are still fading in: those are placed at their final spot so a control never lands where one is about to appear
    otherRects(id) {
      const out = [];
      for (const l of [...L.W, ...L.X, ...L.C]) {
        if (l.id === id || !l.el.isConnected) continue;
        if (+getComputedStyle(l.el).opacity > 0.05) { const r = l.el.getBoundingClientRect(); if (r.width) out.push(r); }
        else if (l.fan && L.W.includes(l)) { const r = this.labelTargetRect(l.id); if (r && r.width) out.push(r); }
      }
      return out;
    },
    labelTargetRect(id) {
      const l = L.W.find((w) => w.id === id);
      if (!l) return null;
      const [px, py] = project([base[l.i]], target, W, H)[0];
      const left = px + (l.tdx ?? l.dx ?? 0);
      const top = py + (l.tdy ?? l.dy ?? 0);
      return { left, top, right: left + l.w, bottom: top + l.h, width: l.w, height: l.h };
    },
    labelEl(id) { return L.W.find((w) => w.id === id)?.el; },
    pointAt(i) { return [sx[i], sy[i]]; },
    // screen points of the held work's marks and its bridge ends, so a control placed beside the name keeps off their rings
    heldPoints() { return [...new Set([...members(sel, P).map((p) => idx.get(p.id)), ...nbs.flatMap((m) => [m.ai, m.bi])])].map((i) => [sx[i] + canvas.getBoundingClientRect().left, sy[i] + canvas.getBoundingClientRect().top]); },
    workPoint(id) { const l = L.W.find((w) => w.id === id); return l ? [sx[l.i], sy[l.i]] : null; },
    nearest(x, y, rad = 28) { return nearestTo(x, y, rad); },
    get stats() { return { W, H, box, z: cam[0].x, lvl, sel, mode, hot: +ringHot.x.toFixed(2), hotLevel: ringHot.level, leads: L.W.filter((l) => l.lead).map((l) => [l.id, l.dx, l.dy, l.i, l.c]) }; },
  }));
  window.__nnScores = () => api.scores();
  return api;
}
