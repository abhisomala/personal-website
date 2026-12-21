// Tactile figures. Each builds relief primitives in its own plate coordinates plus ink and Braille labels.
// Relief channel 0 = embossed (shows under a low raking lamp), channel 1 = varnish (shows under a high lamp).
import { DOT, SEG, BOX, PLATEAU, STIPPLE, LINES, GRID, OUTLINE } from './gl.js';

const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const dot = (x, y, R, H, ch = 0) => [x, y, R, 0, DOT, H, ch, 0, 0, 0, 0, 0];
const seg = (x0, y0, x1, y1, hw, H, ch = 0, dash = 0, duty = 0.55) => [x0, y0, x1, y1, SEG, H, ch, hw, dash, duty, 0, 0];
const box = (cx, cy, hx, hy, H, fill = PLATEAU, sp = 6, r = 2, ch = 0, ow = 2) => [cx, cy, hx, hy, BOX, H, ch, r, fill, sp, ow, 0];
function arrow(out, x0, y0, x1, y1, H = 1.9, hw = 1.7, ch = 0) {
  out.push(seg(x0, y0, x1, y1, hw, H, ch));
  const a = Math.atan2(y1 - y0, x1 - x0), L = 13;
  for (const s of [-1, 1]) out.push(seg(x1, y1, x1 - Math.cos(a + s * 0.5) * L, y1 - Math.sin(a + s * 0.5) * L, hw, H, ch));
}
const poly = (out, pts, hw, H, ch = 0) => { for (let i = 1; i < pts.length; i++) out.push(seg(...pts[i - 1], ...pts[i], hw, H, ch)); };
let seed = 1; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
const gauss = () => { let u = 0, v = 0; while (!u) u = rnd(); while (!v) v = rnd(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); };
const metric = (e) => e.metric || {};

// smooth periodic-free value noise for illustrative fields
function noise2(sd) {
  const g = new Map(); const h = (i, j) => { const k = i * 7919 + j * 104729 + sd * 15485863; if (!g.has(k)) g.set(k, (Math.sin(k) * 43758.5453) % 1); return Math.abs(g.get(k)); };
  const sm = (t) => t * t * (3 - 2 * t);
  return (x, y) => { const i = Math.floor(x), j = Math.floor(y), fx = sm(x - i), fy = sm(y - j);
    return (h(i, j) * (1 - fx) + h(i + 1, j) * fx) * (1 - fy) + (h(i, j + 1) * (1 - fx) + h(i + 1, j + 1) * fx) * fy; };
}
// marching squares on a grid F[nx*ny] at level, cell size c, origin (ox, oy) -> segments
function contour(F, nx, ny, level, c, ox = 0, oy = 0, mask) {
  const segs = [];
  const at = (i, j) => F[j * nx + i];
  const lerp = (a, b, va, vb) => a + (b - a) * ((level - va) / ((vb - va) || 1e-6));
  for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    if (mask && !mask(i, j)) continue;
    const a = at(i, j), b = at(i + 1, j), cc = at(i + 1, j + 1), d = at(i, j + 1);
    if (![a, b, cc, d].every(Number.isFinite)) continue;
    const x = ox + i * c, y = oy + j * c; const pts = [];
    if ((a < level) !== (b < level)) pts.push([lerp(x, x + c, a, b), y]);
    if ((b < level) !== (cc < level)) pts.push([x + c, lerp(y, y + c, b, cc)]);
    if ((d < level) !== (cc < level)) pts.push([lerp(x, x + c, d, cc), y + c]);
    if ((a < level) !== (d < level)) pts.push([x, lerp(y, y + c, a, d)]);
    if (pts.length >= 2) segs.push([...pts[0], ...pts[1]]);
    if (pts.length === 4) segs.push([...pts[2], ...pts[3]]);
  }
  return segs;
}

export const FIGURES = {
  // ---- CoMSAIL: a 2x2 tiled field. Naive stitching leaves a ridge you can feel; the fixed field reads smooth.
  comsail: {
    caption: (e, copy) => {
      const m = metric(e); const cost = copy.numbers?.find((n) => n.ref === 'comsail' && /15%/.test(n.figure));
      return `<strong>${esc(m.label)}: ${esc(m.from)} before, ${esc(m.to)} after</strong>, ${esc(m.extra)}. ${cost ? `${esc(cost.line.replace(/\.$/, ''))}: ${esc(cost.figure)}. ` : ''}Drag a finger across the left plate and the seams catch it. The field texture is an illustration, the numbers are measured.`;
    },
    build(w, mobile, e) {
      const m = metric(e);
      const S = Math.min(mobile ? w : (w - 70) / 2, 280); const gap = mobile ? 0 : 70; const h = mobile ? S * 2 + 200 : S + 120;
      const prims = []; const labels = []; const brs = [];
      const fields = mobile ? [[0, 34], [0, S + 150]] : [[0, 34], [S + gap, 34]];
      const n = 36, c = S / (n - 1);
      fields.forEach(([fx, fy], k) => {
        const naive = k === 0;
        const F = new Float32Array(n * n);
        const tile = [noise2(11), noise2(23), noise2(37), noise2(41)];
        const one = noise2(5);
        for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
          const x = i / (n - 1), y = j / (n - 1);
          const t = (x < 0.5 ? 0 : 1) + (y < 0.5 ? 0 : 2);
          const f = naive ? tile[t] : one;
          F[j * n + i] = f(x * 3.2 + 0.3, y * 3.2 + 0.7) * 0.7 + f(x * 7.1, y * 7.3) * 0.3;
        }
        for (const lv of [0.3, 0.42, 0.54, 0.66]) for (const s of contour(F, n, n, lv, c, fx, fy)) prims.push(seg(...s, 1.25, 1.1));
        prims.push(box(fx + S / 2, fy + S / 2, S / 2, S / 2, 1.4, OUTLINE, 6, 3, 0, 1.6));
        if (naive) { prims.push(seg(fx + S / 2, fy + 2, fx + S / 2, fy + S - 2, 3.2, 3.4)); prims.push(seg(fx + 2, fy + S / 2, fx + S - 2, fy + S / 2, 3.2, 3.4)); }
        labels.push({ x: fx, y: fy - 30, t: naive ? 'Before' : 'After', cls: 'b' });
        const val = naive ? m.from : m.to;
        labels.push({ x: fx, y: fy + S + 14, t: val, cls: 'big' });
        brs.push({ x: fx + 2, y: fy + S + 58, t: val, u: 6.2, h: 0.28 });
      });
      return { h, prims, labels, brs, seams: fields[0], S };
    },
  },

  // ---- Stealth EdTech: two raised bars, BANA textures (grid vs stipple), 900 and 500.
  'stealth-edtech': {
    caption: (e) => { const m = metric(e); return `<strong>${esc(m.label)}: ${esc(m.from)} before, ${esc(m.to)} after.</strong> Bar length is latency. The grid bar is before, the stippled bar is after.`; },
    build(w, mobile, e) {
      const m = metric(e);
      const v = [parseInt(m.from, 10), parseInt(m.to, 10)];
      const x0 = 4, Lmax = Math.min(w - (mobile ? 96 : 190), 560), bh = 22, prims = [], labels = [], brs = [];
      const ys = [38, 118];
      v.forEach((val, k) => {
        const L = Lmax * val / v[0]; const cy = ys[k] + bh;
        prims.push(box(x0 + L / 2, cy, L / 2, bh, 2.2, k ? STIPPLE : GRID, 8, 3));
        prims.push(box(x0 + L / 2, cy, L / 2, bh, 2.6, OUTLINE, 6, 3, 0, 1.8));
        labels.push({ x: x0, y: ys[k] - 26, t: k ? 'After' : 'Before', cls: 'dim' });
        labels.push({ x: x0 + L + 16, y: cy - 22, t: k ? m.to : m.from, cls: 'big' });
        brs.push({ x: x0 + L + 18, y: cy + 16, t: k ? m.to : m.from, u: 5.6, h: 0.28 });
      });
      // a raised scale with a tick every 100ms
      const ay = 196; prims.push(seg(x0, ay, x0 + Lmax, ay, 1.4, 1.5));
      for (let t = 0; t <= v[0]; t += 100) prims.push(dot(x0 + Lmax * t / v[0], ay + 9, 2.6, 1.8));
      labels.push({ x: x0, y: ay + 18, t: '0', cls: 'dim' });
      labels.push({ x: x0 + Lmax, y: ay + 18, t: '900ms', cls: 'dim c' });
      return { h: ay + 44, prims, labels, brs };
    },
  },

  // ---- VT NLP: the team of 10 as raised rings, the 40%+ MAP gain as display Braille.
  'vt-nlp': {
    caption: (e, copy) => { const m = metric(e); const ten = copy.numbers?.find((n) => n.ref === 'vt-nlp' && n.figure === '10'); return `<strong>${esc(m.label)}: ${esc(m.value)}</strong>, ${esc(m.extra)}. ${ten ? `Ten raised rings. ${esc(ten.line)}` : ''}`; },
    build(w, mobile, e) {
      const prims = [], labels = [], brs = [];
      const per = mobile ? 5 : 10, d = mobile ? Math.min(52, (w - 4 * 14) / 5) : Math.min(46, (w - 9 * 14) / 10), gap = 14;
      for (let k = 0; k < 10; k++) {
        const r = Math.floor(k / per), c = k % per;
        const cx = d / 2 + c * (d + gap), cy = 8 + d / 2 + r * (d + gap);
        prims.push(box(cx, cy, d / 2, d / 2, 2.4, OUTLINE, 6, d / 2, 0, 2));
        prims.push(dot(cx, cy, d * 0.16, 1.6));
      }
      const top = 8 + Math.ceil(10 / per) * (d + gap) + 18;
      const m = metric(e);
      labels.push({ x: 0, y: top, t: m.value, cls: 'big' });
      labels.push({ x: 104, y: top + 10, t: m.label, cls: 'b' });
      brs.push({ x: 0, y: top + 46, t: m.value, u: 11, h: 0.28 });
      return { h: top + 46 + 11 * 2 + 30, prims, labels, brs };
    },
  },

  // ---- Nomic: an illustrative embedding map. Points emboss, clusters are varnish (raise the lamp).
  nomic: {
    caption: (e) => { const m = metric(e); return `<strong>${esc(m.label)}: ${esc(m.value)}.</strong> Illustration: simulated points, not Nomic data. Points are embossed, cluster outlines are varnish, so raise the lamp to see the clusters.`; },
    build(w, mobile, e) {
      const val = metric(e).value || ''; const lab = (metric(e).label || '').toLowerCase();
      seed = 42; const h = mobile ? 260 : 250; const prims = [], labels = [], brs = [];
      const W = Math.min(w, 620);
      const cl = [[0.14, 0.35, 0.09], [0.36, 0.7, 0.11], [0.58, 0.3, 0.08], [0.8, 0.62, 0.1], [0.5, 0.52, 0.05]];
      for (const [cx, cy, s] of cl) {
        const X = cx * W, Y = cy * h * 0.86, sx = s * W, sy = s * h * 1.1;
        for (let i = 0; i < 46; i++) prims.push(dot(X + gauss() * sx * 0.55, Y + gauss() * sy * 0.55, 2.6, 1.5));
        const pts = []; for (let a = 0; a <= 24; a++) { const t = a / 24 * Math.PI * 2, wob = 1 + 0.12 * Math.sin(t * 3 + cx * 9); pts.push([X + Math.cos(t) * sx * 1.25 * wob, Y + Math.sin(t) * sy * 1.25 * wob]); }
        poly(prims, pts, 2.6, 1.3, 1);
      }
      for (let i = 0; i < 60; i++) prims.push(dot(rnd() * W, rnd() * h * 0.86, 2.2, 1.2));
      labels.push({ x: mobile ? 0 : W + 24, y: mobile ? h - 6 : 60, t: val, cls: 'big' });
      labels.push({ x: mobile ? 110 : W + 24, y: mobile ? h + 2 : 100, t: lab, cls: 'b' });
      brs.push({ x: mobile ? 0 : W + 26, y: mobile ? h + 38 : 132, t: val, u: 7, h: 0.28 });
      return { h: mobile ? h + 70 : h, prims, labels, brs };
    },
  },

  // ---- OpenSight: the real four stages, the agent fan-out, and the act arrow touching a stippled web page.
  opensight: {
    caption: (p, copy) => `<strong>${esc(p.pipeline.join(', then '))}.</strong> The Agent stage is ${esc(p.pipelineDetail?.find((d) => d.stage === 'Agent')?.tech || '')}. The Shopping agent's arrow presses into the stippled page it acts on. Raise the lamp: the varnished path is one request through the five reasoning steps (${esc((p.reasoningSteps || []).join(', '))}).`,
    build(w, mobile) {
      const prims = [], labels = [], brs = [];
      const stages = ['Speech in', 'Router', 'Agent', 'Speech out'];
      const agents = ['Shopping', 'Research', 'Calendar', 'General'];
      const node = (x, y, bw, bh, t, u = 5) => {
        prims.push(box(x + bw / 2, y + bh / 2, bw / 2, bh / 2, 2.4, OUTLINE, 6, 9, 0, 2));
        labels.push({ x: x + 14, y: y + 12, t, cls: 'b' });
        brs.push({ x: x + 14, y: y + 36, t, u, h: 0.3 });
        return { x, y, w: bw, h: bh, cx: x + bw / 2, cy: y + bh / 2 };
      };
      let h, S = [], A = [], page;
      if (!mobile) {
        const sc = Math.min(1, w / 900); const bw = 160 * sc + 8, gx = (Math.min(w, 900) - 4 * bw) / 3, bh = 66;
        S = stages.map((t, i) => node(i * (bw + gx), 0, bw, bh, t));
        for (let i = 0; i < 3; i++) arrow(prims, S[i].x + bw + 6, bh / 2, S[i + 1].x - 6, bh / 2);
        const aw = 138, ag = 18, ax0 = S[2].cx - (4 * aw + 3 * ag) / 2 + 40;
        A = agents.map((t, i) => node(Math.max(0, ax0) + i * (aw + ag), 150, aw, 62, t, 4.6));
        for (const a of A) prims.push(seg(S[2].cx, bh + 4, a.cx, 150 - 6, 1.5, 1.7));
        page = { x: A[0].x - 10, y: 286, w: 300, h: 92 };
        h = 410;
      } else {
        const bw = Math.min(w, 330), bh = 62;
        S = stages.slice(0, 3).map((t, i) => node(0, i * 92, bw * 0.62, bh, t));
        for (let i = 0; i < 2; i++) arrow(prims, 30, S[i].y + bh + 4, 30, S[i + 1].y - 6);
        const aw = (bw - 14) / 2;
        A = agents.map((t, i) => node((i % 2) * (aw + 14), 300 + Math.floor(i / 2) * 82, aw, 62, t, 4));
        for (const a of A.slice(0, 2)) prims.push(seg(S[2].x + 40, S[2].y + bh + 4, a.cx, 300 - 6, 1.5, 1.7));
        page = { x: 0, y: 482, w: aw + 30, h: 70 };
        S[3] = node(bw * 0.38, 600, bw * 0.62, bh, stages[3]);
        arrow(prims, S[2].x + bw * 0.62 + 6, S[2].y + bh / 2, bw - 8, S[2].y + bh / 2);
        prims.push(seg(bw - 8, S[2].y + bh / 2, bw - 8, 600 - 8, 1.7, 1.9)); arrow(prims, bw - 8, 560, bw - 8, 600 - 6);
        h = 680;
      }
      // the web page the Shopping agent acts on: stippled, and the arrow presses into it
      prims.push(box(page.x + page.w / 2, page.y + page.h / 2, page.w / 2, page.h / 2, 1.6, STIPPLE, 7, 4));
      labels.push({ x: page.x, y: page.y + page.h + 10, t: 'web page', cls: 'dim' });
      arrow(prims, A[0].cx, A[0].y + A[0].h + 6, A[0].cx, page.y + 14, 2.4, 2.1);
      // varnish: one request through the stages, down to the page and back to speech out
      const v = []; const d = 8;
      if (!mobile) { v.push([S[0].cx, S[0].cy + d], [S[1].cx, S[1].cy + d], [S[2].cx - 20, S[2].cy + d], [A[0].cx + 20, A[0].cy], [A[0].cx + 20, page.y + page.h / 2], [S[3].cx, page.y + page.h / 2], [S[3].cx, S[3].cy + d]); }
      else { v.push([S[0].cx, S[0].cy + d], [S[1].cx, S[1].cy + d], [S[2].cx, S[2].cy + d], [A[0].cx + 16, A[0].cy], [A[0].cx + 16, page.y + page.h / 2], [w - 22, page.y + page.h / 2], [w - 22, S[3].cy]); }
      poly(prims, v, 4.2, 1.2, 1);
      return { h, prims, labels, brs };
    },
  },

  // ---- Wildfire: a tactile map. Time runs with the lamp from left to right.
  wildfire: {
    caption: () => `<strong>Illustration: a simulated fire front over simulated fuel, not model output.</strong> Raised dots are unburned fuel, hatching is burned ground, the tall ridge is the front and small squares are detections shaped like VIIRS 375 m pixels. Varnish marks where the front goes next. Move the lamp left to right across the map to run time.`,
    controls: () => `<div class="ctl"><label for="wf-t">Fire front, simulated</label><input id="wf-t" type="range" min="0" max="100" value="35" aria-valuetext="Front 35% of the way through the simulated run"></div>`,
    build(w, mobile, figEl) {
      const W = Math.min(w, 900), H = mobile ? Math.round(W * 0.8) : Math.round(W * 0.42), c = mobile ? 10 : 11;
      const nx = Math.floor(W / c), ny = Math.floor(H / c);
      const lake = { x: 0.64 * W, y: 0.3 * H, hx: 0.1 * W, hy: 0.13 * H };
      const inLake = (x, y) => { const dx = Math.max(Math.abs(x - lake.x) - (lake.hx - lake.hy), 0), dy = Math.abs(y - lake.y); return Math.hypot(dx, dy) < lake.hy + 3; };
      // arrival time by Dijkstra on an anisotropic grid: wind pushes the fire east
      const T = new Float32Array(nx * ny).fill(Infinity); const fuel = noise2(77); const fs = mobile ? 0.07 : 0.045;
      const ig = [Math.round(nx * 0.07), Math.round(ny * 0.62)];
      const open = [[0, ...ig]]; T[ig[1] * nx + ig[0]] = 0;
      const nb = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]];
      while (open.length) {
        let bi = 0; for (let k = 1; k < open.length; k++) if (open[k][0] < open[bi][0]) bi = k;
        const [t, i, j] = open[bi]; open[bi] = open[open.length - 1]; open.pop();
        if (t > T[j * nx + i]) continue;
        for (const [di, dj] of nb) {
          const a = i + di, b = j + dj; if (a < 0 || b < 0 || a >= nx || b >= ny) continue;
          if (inLake(a * c, b * c)) continue;
          const len = Math.hypot(di, dj); const wind = 1 + 0.9 * (di / len);
          const sp = Math.max(0.2, wind * (0.7 + 0.6 * fuel(a * fs, b * fs)));
          const nt = t + len / sp;
          if (nt < T[b * nx + a]) { T[b * nx + a] = nt; open.push([nt, a, b]); }
        }
      }
      // two box-blur passes so the front reads as one continuous ridge
      for (let pass = 0; pass < 2; pass++) { const B = T.slice(); for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) { let sum = 0, n = 0; for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) { const v = B[(j + dj) * nx + i + di]; if (Number.isFinite(v)) { sum += v; n++; } } if (Number.isFinite(B[j * nx + i]) && n) T[j * nx + i] = sum / n; } }
      let max = 0; for (const v of T) if (Number.isFinite(v)) max = Math.max(max, v);
      for (let k = 0; k < T.length; k++) T[k] = Number.isFinite(T[k]) ? T[k] / max : Infinity;
      const prims = [box(W / 2, H / 2, W / 2, H / 2, 1.6, OUTLINE, 6, 4, 0, 1.6), box(lake.x, lake.y, lake.hx, lake.hy, 1.5, LINES, 7, lake.hy)];
      const labels = [{ x: lake.x, y: lake.y - 8, t: 'lake', cls: 'dim c' }, { x: ig[0] * c - 8, y: ig[1] * c + 16, t: 'ignition', cls: 'dim' }];
      prims.push(box(ig[0] * c, ig[1] * c, 7, 7, 2.2, OUTLINE, 6, 7, 0, 1.8));
      return { h: H + 6, prims, labels, brs: [], dynamic: true, T, nx, ny, c, W, H };
    },
    time(f, lamp) {
      const r = f.plate.getBoundingClientRect();
      if (f.manual != null) return f.manual;
      if (lamp.y.x < r.top - 140 || lamp.y.x > r.bottom + 140 || r.bottom < 0 || r.top > innerHeight) return f.t ?? 0.35;
      return Math.max(0, Math.min(1, (lamp.x.x - r.left) / r.width));
    },
    update(f, t) {
      const { T, nx, ny, c } = f.built; const out = [];
      for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) {
        const v = T[j * nx + i]; if (!Number.isFinite(v)) continue;
        const x = i * c, y = j * c;
        if (v > t) out.push(dot(x + ((i * 7 + j * 3) % 5 - 2) * 0.6, y + ((i * 3 + j * 5) % 5 - 2) * 0.6, c * 0.2, 1.2));
        else if (v < t - 0.012) out.push(seg(x - c * 0.32, y + c * 0.32, x + c * 0.32, y - c * 0.32, c * 0.11, 0.9));
        if (v <= t && v > t - 0.05 && (i + j * 3) % 3 === 0) out.push(box(x + c * 0.5, y - c * 0.5, c * 0.28, c * 0.28, 1.7, PLATEAU, 6, 0.6));
      }
      for (const s of contour(T, nx, ny, t, c)) out.push(seg(...s, 3, 3.4));
      if (t < 0.9) for (const s of contour(T, nx, ny, Math.min(1, t + 0.14), c)) out.push(seg(...s, 3.4, 1.1, 1));
      return out;
    },
    onTime(f, t) {
      const inp = f.el.querySelector('#wf-t'); if (!inp || f.manual != null) return;
      inp.value = String(Math.round(t * 100)); inp.setAttribute('aria-valuetext', `Front ${Math.round(t * 100)}% of the way through the simulated run`);
    },
  },

  // ---- Algae Bloom: the honest band. Stippled 0.58–0.64 you can feel, 0.512 raised, 0.761 varnish only.
  algae: {
    caption: (p) => { const m = p.metrics || []; const f = (i) => m[i] ? `${esc(m[i].label)} ${esc(m[i].value)}, ${esc(m[i].verdict)}` : ''; return `<strong>${f(2)}.</strong> ${f(1)}. ${f(0)}. The curve shapes are illustrative, the AUC values are measured. The 0.761 curve and mark are varnish only: they shine under a high lamp and have no relief to feel.`; },
    build(w, mobile, p) {
      const prims = [], labels = [], brs = [];
      const M = p.metrics || []; const inS = M[0]?.value || '0.761', hold = M[1]?.value || '0.512', band = M[2]?.value || '0.58–0.64';
      const [b0, b1] = band.split('–').map(parseFloat), a0 = parseFloat(hold), a1 = parseFloat(inS);
      const S = Math.min(mobile ? w - 30 : 300, 300), ox = 30, oy = 10;
      const X = (x) => ox + x * S, Y = (y) => oy + S - y * S;
      prims.push(seg(X(0), Y(0), X(1), Y(0), 1.6, 1.8), seg(X(0), Y(0), X(0), Y(1), 1.6, 1.8));
      for (const t of [0.5, 1]) { prims.push(dot(X(t), Y(0) + 8, 2.4, 1.7), dot(X(0) - 8, Y(t), 2.4, 1.7)); }
      prims.push(seg(X(0), Y(0), X(1), Y(1), 1.4, 1.4, 0, 11, 0.5));
      const k1 = 1 / b0 - 1, k2 = 1 / b1 - 1, k3 = 1 / a1 - 1;
      seed = 9; const sp = 6.2;
      for (let y = 0; y <= S; y += sp) for (let x = 0; x <= S; x += sp) {
        const fx = (x + (rnd() - 0.5) * 2.2) / S, fy = (y + (rnd() - 0.5) * 2.2) / S;
        if (fx < 0 || fx > 1) continue;
        if (fy <= Math.pow(fx, k2) && fy >= Math.pow(fx, k1)) prims.push(dot(X(fx), Y(fy), 1.9, 1.4));
      }
      const curve = []; for (let i = 0; i <= 40; i++) { const x = i / 40; curve.push([X(x), Y(Math.pow(x, k3))]); }
      poly(prims, curve, 2.6, 1.2, 1);
      labels.push({ x: X(0), y: Y(0) + 18, t: 'False positive rate', cls: 'dim' });
      labels.push({ x: X(0) - 26, y: Y(1) - 28, t: 'True positive rate', cls: 'dim' });
      // AUC ruler: where each measured number sits
      const rx = mobile ? 6 : X(1) + 70, ry = mobile ? Y(0) + 190 : 170, RW = mobile ? w - 30 : Math.min(w - (X(1) + 70) - 20, 360);
      const A = (a) => rx + (a - 0.5) / 0.3 * RW;
      prims.push(seg(A(0.5), ry, A(0.8), ry, 1.5, 1.7));
      for (const a of [0.5, 0.6, 0.7, 0.8]) { prims.push(seg(A(a), ry - 7, A(a), ry + 7, 1.3, 1.6)); labels.push({ x: A(a), y: ry + 14, t: a.toFixed(1), cls: 'dim c' }); }
      const bc = (A(b0) + A(b1)) / 2;
      prims.push(box(bc, ry - 26, (A(b1) - A(b0)) / 2, 12, 1.6, STIPPLE, 5.5, 3));
      prims.push(box(A(a0), ry - 26, 9, 9, 2.4, OUTLINE, 6, 9, 0, 2.2));
      prims.push(dot(A(a1), ry - 26, 10, 2.2, 1));
      labels.push({ x: A(a0), y: ry + 44, t: hold, cls: 'b c' }, { x: A(a0), y: ry + 62, t: 'new states', cls: 'dim c' });
      labels.push({ x: bc, y: ry - 70, t: band, cls: 'b c' }, { x: bc, y: ry - 88, t: 'cross-state', cls: 'dim c' });
      labels.push({ x: A(a1), y: ry + 44, t: inS, cls: 'b c' }, { x: A(a1), y: ry + 62, t: 'in-sample, inflated', cls: 'dim c' });
      brs.push({ x: A(a0) - 18, y: ry + 88, t: hold, u: 4.6, h: 0.3 });
      brs.push({ x: bc - 45, y: ry - 116, t: band, u: 4.4, h: 0.3 });
      return { h: mobile ? ry + 110 : Math.max(S + 50, ry + 110), prims, labels, brs };
    },
  },
};
