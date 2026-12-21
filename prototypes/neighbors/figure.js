// Fig. 1: a still map drawn from the fixed layout in embeddings.json. Marks, work bridges, hero fan, labels.
import { GROUPS } from '../nearest/corpus.js';
import { groupTextColor } from './engine.js';
import { WORKS, BY_ID, HERO_ID, members, bridges, heroNeighbors, fmt } from './graph.js';
import { spring } from './spring.js';

const INK = '#131A22';
const PAPER = '#F4F6F7';
const FIG = '#EEF1F3'; // the phone sheet's ground
const INK2 = '#4A5561';
const INK3 = '#66707B';
const rgba = (hex, a) => `rgba(${[1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)).join(',')},${a})`;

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

// Fit the layout to the box. UMAP has no meaningful orientation, so turn it to match the box's long side.
function place(P, layout, W, H) {
  let pts = P.map((p) => [...layout[p.row]]);
  const bounds = () => [0, 1].map((k) => [Math.min(...pts.map((q) => q[k])), Math.max(...pts.map((q) => q[k]))]);
  let [bx, by] = bounds();
  if ((bx[1] - bx[0] > by[1] - by[0]) !== W > H) pts = pts.map(([x, y]) => [y, -x]);
  [bx, by] = bounds();
  const m = 26;
  let sx = (W - 2 * m) / (bx[1] - bx[0]);
  let sy = (H - 2 * m) / (by[1] - by[0]);
  sx = Math.min(sx, sy * 1.45);
  sy = Math.min(sy, sx * 1.45);
  const ox = (W - sx * (bx[1] - bx[0])) / 2;
  const oy = (H - sy * (by[1] - by[0])) / 2;
  pts = pts.map(([x, y]) => [ox + (x - bx[0]) * sx, oy + (by[1] - y) * sy]);
  // Blend toward rank order on each axis: the dense core gets room, empty space closes, left-right and up-down order hold.
  for (const [k, size] of [[0, W], [1, H]]) {
    [...pts.keys()].sort((i, j) => pts[i][k] - pts[j][k]).forEach((i, rank) => {
      pts[i][k] = 0.35 * pts[i][k] + 0.65 * (m + (rank / (pts.length - 1)) * (size - 2 * m));
    });
  }
  // push overlapping marks apart
  const d = 14;
  for (let it = 0; it < 60; it++)
    for (let i = 0; i < pts.length; i++)
      for (let j = i + 1; j < pts.length; j++) {
        const dx = pts[j][0] - pts[i][0];
        const dy = pts[j][1] - pts[i][1];
        const r = Math.hypot(dx, dy);
        if (r > 0 && r < d) {
          const k = (d - r) / 2 / r;
          pts[i][0] -= dx * k; pts[i][1] -= dy * k;
          pts[j][0] += dx * k; pts[j][1] += dy * k;
        }
      }
  return pts;
}

const overlap = (a, b) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;

// First free spot around (x, y), nearest rings first. Labels never overlap labels, and avoid marks when they can.
function spot(x, y, w, h, taken, marks, W, H, from = 7, pad = 0) {
  for (const strict of [true, false])
    for (let r = from; r < 200; r += 5)
      for (const deg of [0, 180, -90, 90, -35, 35, -145, 145, -65, 65, -115, 115]) {
        const c = Math.cos((deg * Math.PI) / 180);
        const s = Math.sin((deg * Math.PI) / 180);
        const box = { x: x + c * r - (w * (1 - c)) / 2, y: y + s * r - (h * (1 - s)) / 2, w, h };
        if (box.x < 2 || box.y < 2 || box.x + w > W - 2 || box.y + h > H - 2) continue;
        if (taken.some((t) => overlap({ x: t.x - pad, y: t.y - pad, w: t.w + 2 * pad, h: t.h + 2 * pad }, box))) continue;
        if (strict && marks.some(([mx, my]) => overlap(box, { x: mx - 4, y: my - 4, w: 8, h: 8 }))) continue;
        return box;
      }
  return null;
}

// Frame points: zoom and centre so every one of them is on the plate.
function camera(pts, W, H) {
  const xs = pts.map((q) => q[0]);
  const ys = pts.map((q) => q[1]);
  const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  return [Math.min((W - 130) / (x1 - x0 || 1), (H - 90) / (y1 - y0 || 1), 2.2), (x0 + x1) / 2, (y0 + y1) / 2];
}
const project = (at, [z, mx, my], W, H) => at.map(([x, y]) => [W / 2 + (x - mx) * z, H / 2 + (y - my) * z]);
const clamp = (v) => Math.min(1, Math.max(0, v));

export function createFigure(canvas, { P, E }) {
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  const hero = P.findIndex((p) => p.id === HERO_ID);
  const fan = heroNeighbors(P);
  const near = new Map(WORKS.map((w) => [w.id, bridges(w.id, P)]));
  const links = new Map();
  for (const list of near.values()) for (const b of list) links.set([b.a.id, b.b.id].sort().join(), b);
  const idx = new Map(P.map((p, i) => [p.id, i]));
  // only sentences that open a work's page can be picked
  const pickable = WORKS.flatMap((w) => members(w.id, P).map((p) => idx.get(p.id)));

  let subject = null; // work id, or null for the index
  let lit = null; // sentence id being read
  let W = 0;
  let H = 0;
  let base = null; // the fixed layout in this box
  let scene = null;
  let past = null; // the scene being left
  let path = []; // edges already followed, as point index pairs
  let ride = null; // [from, to] the dot is travelling
  let peek = null; // [from, to] being previewed
  let cursor = null; // point under the pointer or the keyboard
  let queued = 0;
  let heat = null; // search scores per sentence, 0 to 1
  let over = null; // index only: the work whose row is hovered or focused

  const request = () => { queued ||= requestAnimationFrame(() => { queued = 0; draw(); }); };
  const sp = (k, c, from, eps) => spring({ k, c, from, eps, onUpdate: request });
  const cam = [sp(120, 22, 1, 0.002), sp(120, 22, 0, 0.1), sp(120, 22, 0, 0.1)];
  const mix = sp(260, 32, 1, 0.004);
  const dot = sp(220, 24, 1, 0.002);
  const grow = sp(520, 46, 0, 0.004);
  const tint = sp(520, 46, 0, 0.004);
  const workAt = new Map(WORKS.flatMap((w) => members(w.id, P).map((p) => [idx.get(p.id), w.id])));

  const accentOf = (id) => (id ? groupTextColor(BY_ID[id].g) : INK);
  const curvePoints = (at, a, b) => {
    const cx = at.reduce((s, q) => s + q[0], 0) / at.length;
    const cy = at.reduce((s, q) => s + q[1], 0) / at.length;
    const [x1, y1] = at[a];
    const [x2, y2] = at[b];
    let nx = -(y2 - y1) * 0.12;
    let ny = (x2 - x1) * 0.12;
    if (((x1 + x2) / 2 - cx) * nx + ((y1 + y2) / 2 - cy) * ny < 0) { nx = -nx; ny = -ny; }
    return [x1, y1, (x1 + x2) / 2 + nx * 2, (y1 + y2) / 2 + ny * 2, x2, y2];
  };

  // Everything that depends on the subject, with labels solved once at the camera's destination.
  function build() {
    const mine = subject ? members(subject, P).map((p) => idx.get(p.id)) : [];
    const out = subject ? near.get(subject) : [];
    const links3 = out.map((n) => [idx.get(n.a.id), idx.get(n.b.id)]);
    // every drawn edge stays on the plate: both ends and the top of its bow
    const bows = [...links3, ...path].map(([a, b]) => {
      const [x1, y1, qx, qy, x2, y2] = curvePoints(base, a, b);
      return [(x1 + 2 * qx + x2) / 4, (y1 + 2 * qy + y2) / 4];
    });
    const framed = [...mine, ...[...links3, ...path].flat()].map((i) => base[i]);
    const target = subject ? camera([...framed, ...bows], W, H) : [1, W / 2, H / 2];
    const at = project(base, target, W, H);
    const accent = accentOf(subject);
    const edges = subject ? links3 : fan.map((n) => [hero, idx.get(n.b.id)]);
    const near5 = new Set(fan.map((n) => n.to));
    const inSubject = new Set(mine);
    const targets = new Set(edges.map(([, b]) => b));
    const sources = new Set(edges.map(([a]) => a));
    const look = P.map((p, i) => {
      if (!subject && i === hero) return [4.5, 0];
      const strong = targets.has(i) || inSubject.has(i) || sources.has(i);
      return [targets.has(i) ? (subject ? 6.5 : 5) : strong ? 4.5 : 3.5, strong ? 1 : subject ? 0.22 : 0.5];
    });

    const taken = [];
    const labels = [];
    const focus = subject ? (lit && idx.has(lit) && inSubject.has(idx.get(lit)) ? idx.get(lit) : null) : hero;
    if (focus !== null) taken.push({ x: at[focus][0] - 11, y: at[focus][1] - 11, w: 22, h: 22 });

    // parts: [text, font, color] drawn as one label, stored relative to its point so it rides the camera
    const label = (i, parts, gap, work) => {
      const [x, y] = at[i];
      if (x < -20 || y < -20 || x > W + 20 || y > H + 20) return;
      const widths = parts.map(([text, font]) => ((ctx.font = font), ctx.measureText(text).width));
      const w = widths.reduce((s, v) => s + v, 6 * (parts.length - 1) + 4);
      const box = spot(x, y, w, 15, taken, at, W, H, gap, W < 600 ? 7 : 0);
      if (!box) return;
      taken.push(box);
      labels.push({ i, dx: box.x - x, dy: box.y - y, w, parts, widths, work });
    };
    const NAME = '600 12px "Bricolage Grotesque", sans-serif';
    const SCORE = '500 12px "Geist Mono", monospace';
    // anchor a work's name on its most central sentence
    const central = (id) => {
      const m = members(id, P).map((p) => idx.get(p.id));
      const mx = m.reduce((s, i) => s + at[i][0], 0) / m.length;
      const my = m.reduce((s, i) => s + at[i][1], 0) / m.length;
      return m.reduce((b, i) => (Math.hypot(at[i][0] - mx, at[i][1] - my) < Math.hypot(at[b][0] - mx, at[b][1] - my) ? i : b));
    };

    if (subject) {
      // each score sits on the point its link reaches, with that work's name
      for (const n of out)
        label(idx.get(n.b.id), [[BY_ID[n.to].name, NAME, groupTextColor(BY_ID[n.to].g)], [fmt(n.score), SCORE, INK]], 10);
      label(central(subject), [[BY_ID[subject].name, '700 14px "Bricolage Grotesque", sans-serif', accent]]);
    } else {
      label(hero, [['My opening line', 'italic 14px Newsreader, serif', INK]]);
      for (const n of fan) label(idx.get(n.b.id), [[fmt(n.score), SCORE, INK]], 11);
      for (const w of WORKS) label(central(w.id), [[w.name, NAME, near5.has(w.id) ? groupTextColor(w.g) : INK2]], undefined, w.id);
    }
    canvas.dataset.labels = JSON.stringify(taken.map((b) => [b.x, b.y, b.w, b.h].map(Math.round)));
    canvas.setAttribute(
      'aria-label',
      `${subject
        ? `Map framed on ${BY_ID[subject].name}. Nearest works: ${out.map((n) => `${BY_ID[n.to].name} ${fmt(n.score)}`).join(', ')}.`
        : 'Map of every sentence on this site, placed by similarity. The ringed point is my opening line.'} Arrow keys move between sentences, Enter follows.`
    );
    return { subject, accent, edges, look, focus, labels, target, targets };
  }

  function draw() {
    if (!scene) return;
    const dpr = window.devicePixelRatio || 1;
    if (canvas.width !== Math.round(W * dpr) || canvas.height !== Math.round(H * dpr)) {
      canvas.width = Math.round(W * dpr);
      canvas.height = Math.round(H * dpr);
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);
    const at = project(base, cam.map((s) => s.x), W, H);
    const m = clamp(mix.x);
    const old = past ?? scene;
    const lerp = (a, b) => a + (b - a) * m;
    const p = peek ? clamp(grow.x) : 0;

    const curve = (a, b, width, style, upto = 1) => {
      const [x1, y1, qx, qy, x2, y2] = curvePoints(at, a, b);
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      // the first `upto` of the curve (de Casteljau)
      const ax = x1 + (qx - x1) * upto;
      const ay = y1 + (qy - y1) * upto;
      const bx = qx + (x2 - qx) * upto;
      const by = qy + (y2 - qy) * upto;
      ctx.quadraticCurveTo(ax, ay, ax + (bx - ax) * upto, ay + (by - ay) * upto);
      ctx.lineWidth = width;
      ctx.strokeStyle = style;
      ctx.stroke();
    };
    const ring = (i, r, color) => {
      ctx.beginPath();
      ctx.arc(...at[i], r, 0, 7);
      ctx.lineWidth = 1.3;
      ctx.strokeStyle = color;
      ctx.stroke();
    };

    // Background links stay barely there. Only the subject's links are drawn to be read.
    for (const l of links.values()) curve(idx.get(l.a.id), idx.get(l.b.id), 0.75, rgba(INK, lerp(old.subject ? 0.05 : 0.08, scene.subject ? 0.05 : 0.08)));
    const fade = 1 - 0.75 * p;
    const shown = (past ? m : 1) * fade;
    // the line being read and its threads are one object: its edges inked, the rest hairlines
    const own = scene.subject && scene.edges.some(([a]) => a === scene.focus);
    if (past && m < 1) for (const [a, b] of past.edges) curve(a, b, past.subject ? 1.5 : 0.75, rgba(past.accent, 0.9 * (1 - m) * fade));
    scene.edges.forEach(([a, b], k) => {
      // on the index only the opening line's nearest is inked
      const strong = scene.subject ? !own || a === scene.focus : k === 0;
      curve(a, b, strong ? 1.5 : own ? 0.6 : 0.75, rgba(scene.accent, (strong ? 0.9 : 0.55) * shown));
    });
    for (const [a, b] of path) if (!(own && a === scene.focus)) curve(a, b, own ? 0.6 : 1.5, rgba(scene.accent, 0.35));
    const h = !scene.subject && over ? clamp(tint.x) : 0;
    if (h) for (const n of near.get(over)) curve(idx.get(n.a.id), idx.get(n.b.id), 1.5, rgba(accentOf(over), 0.9 * h));

    P.forEach((q, i) => {
      if (!scene.subject && i === hero) return;
      const G = GROUPS[q.g];
      const r = lerp(old.look[i][0], scene.look[i][0]);
      let a = lerp(old.look[i][1], scene.look[i][1]) || scene.look[i][1];
      if (heat) a = 0.15 + 0.85 * heat[i];
      if (peek && i !== peek[0] && i !== peek[1]) a *= 1 - 0.75 * p;
      const big = peek && i === peek[1];
      const quiet = !scene.subject && !scene.targets.has(i) && !heat && !big;
      drawMark(ctx, G.mark, ...at[i], big ? r + (7 - r) * p : r, quiet ? rgba(INK3, 0.35) : rgba(G.color, big ? 1 : a));
      if (h && workAt.get(i) === over) drawMark(ctx, G.mark, ...at[i], r + h, rgba(G.color, h));
    });
    if (!scene.subject) {
      drawMark(ctx, 'circle', ...at[hero], 4.5, INK);
      ring(hero, 10, INK);
    } else if (scene.focus !== null) ring(scene.focus, 9, scene.accent);

    if (peek) curve(peek[0], peek[1], 1.5, rgba(scene.accent, 1), p);
    if (ride && dot.x !== dot.to) {
      const [x1, y1, qx, qy, x2, y2] = curvePoints(at, ...ride);
      const t = dot.x;
      const u = 1 - t;
      drawMark(ctx, 'circle', u * u * x1 + 2 * u * t * qx + t * t * x2, u * u * y1 + 2 * u * t * qy + t * t * y2, 5, scene.accent);
    }

    const ground = canvas.closest('.fig.up') ? FIG : PAPER;
    const put = (text, font, color, x, y) => {
      ctx.font = font;
      ctx.textBaseline = 'middle';
      ctx.lineJoin = 'round';
      ctx.lineWidth = 4;
      ctx.strokeStyle = ground;
      ctx.strokeText(text, x, y);
      ctx.fillStyle = color;
      ctx.fillText(text, x, y);
    };
    const labels = (list, alpha) => {
      if (alpha <= 0) return;
      ctx.globalAlpha = alpha;
      for (const { i, dx, dy, w, parts, widths, work } of list) {
        const [x, y] = at[i];
        const bx = x + dx;
        const by = y + dy;
        const lx = Math.min(Math.max(x, bx), bx + w);
        const ly = Math.min(Math.max(y, by), by + 15);
        if (Math.hypot(lx - x, ly - y) > 9) {
          ctx.beginPath();
          ctx.moveTo(x, y);
          ctx.lineTo(lx, ly);
          ctx.lineWidth = 0.75;
          ctx.strokeStyle = rgba(INK, 0.45);
          ctx.stroke();
        }
        // edges never run between a name and its score
        ctx.fillStyle = ground;
        ctx.fillRect(bx, by + 1, w, 14);
        let left = bx + 2;
        parts.forEach(([text, font, color], k) => {
          put(text, font, h && work === over ? accentOf(over) : color, left, by + 8);
          left += widths[k] + 6;
        });
      }
      ctx.globalAlpha = 1;
    };
    // old names leave before new ones arrive, so two sets never overlap
    if (past && m < 1) labels(past.labels, clamp(1 - m * 3));
    labels(scene.labels, (past ? clamp((m - 0.55) / 0.45) : 1) * (1 - 0.75 * p));

    if (cursor !== null) {
      const [x, y] = at[cursor];
      ring(cursor, 9, INK);
      const font = '600 12px "Bricolage Grotesque", sans-serif';
      const work = WORKS.find((w) => P[cursor].id.startsWith(`${w.id}.`));
      const text = `${work ? `${work.name}: ` : ''}${P[cursor].short}`;
      ctx.font = font;
      const w = ctx.measureText(text).width;
      put(text, font, INK, Math.max(4, Math.min(x - w / 2, W - w - 4)), y > 34 ? y - 20 : y + 20);
    }
  }

  // Solve the scene again. travel: spring there, keeping velocity. Otherwise jump.
  function update(travel) {
    if (!base) return;
    const next = build();
    if (travel) { past = scene; mix.snap(0); }
    scene = next;
    cam.forEach((s, k) => (travel ? s.set(next.target[k]) : s.snap(next.target[k])));
    if (travel) mix.set(1);
    request();
  }

  function resize() {
    const box = canvas.getBoundingClientRect();
    const w = canvas.offsetWidth || box.width;
    const h = canvas.offsetHeight || box.height;
    if (!w || !h || (w === W && h === H)) return;
    W = w;
    H = h;
    base = place(P, E.layout, W, H);
    past = null;
    update(false);
    draw();
  }
  new ResizeObserver(resize).observe(canvas);
  document.fonts.ready.then(() => { W = 0; resize(); });

  const hit = (e, reach) => {
    const r = canvas.getBoundingClientRect();
    const at = project(base, cam.map((s) => s.x), W, H);
    let best = null;
    let d = reach;
    for (const i of pickable) {
      const v = Math.hypot(at[i][0] - (e.clientX - r.left), at[i][1] - (e.clientY - r.top));
      if (v < d) { d = v; best = i; }
    }
    return best;
  };
  const point = (i) => {
    if (i === cursor) return;
    cursor = i;
    canvas.style.cursor = i === null ? '' : 'pointer';
    request();
  };

  const api = {
    onPick: null,
    onCursor: null,
    search(sc) {
      const top = sc && Math.max(...sc);
      heat = top > 0 ? sc.map((v) => Math.max(0, v) / top) : null;
      request();
    },
    show(id, { from, to, trail = [] } = {}) {
      subject = id;
      lit = null;
      peek = null;
      cursor = null;
      const pair = (a, b) => (idx.has(a) && idx.has(b) ? [idx.get(a), idx.get(b)] : null);
      path = trail.map((t) => pair(t.a, t.b)).filter(Boolean).slice(-1); // the edge just crossed
      over = null;
      tint.snap(0);
      ride = from && to ? pair(from, to) : null;
      update(true);
      if (ride) { dot.snap(0); dot.set(1); }
    },
    light(id) {
      if (id === lit) return;
      lit = id;
      if (!base) return;
      scene = build();
      request();
    },
    // index: light one work's marks and its three edges, fading back on null
    hover(id) {
      if (subject) return;
      if (!id) return tint.set(0);
      if (id !== over) tint.snap(0);
      over = id;
      tint.set(1);
    },
    preview(a, b) {
      peek = a && idx.has(a) && idx.has(b) ? [idx.get(a), idx.get(b)] : null;
      grow.snap(0);
      if (peek) grow.set(1);
      request();
    },
  };

  canvas.tabIndex = 0;
  canvas.setAttribute('role', 'application');
  canvas.addEventListener('pointermove', (e) => { if (e.pointerType === 'mouse') point(hit(e, 14)); });
  canvas.addEventListener('pointerleave', () => point(null));
  canvas.addEventListener('click', (e) => {
    const i = hit(e, e.pointerType === 'mouse' ? 14 : 24);
    if (i !== null) api.onPick?.(P[i]);
  });
  canvas.addEventListener('focus', () => {
    if (canvas.matches(':focus-visible') && cursor === null) point(scene?.focus !== null && pickable.includes(scene.focus) ? scene.focus : pickable[0]);
  });
  canvas.addEventListener('blur', () => point(null));
  canvas.addEventListener('keydown', (e) => {
    const dir = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
    if (e.key === 'Enter' && cursor !== null) return api.onPick?.(P[cursor]);
    if (!dir || e.altKey) return;
    e.preventDefault();
    if (cursor === null) return point(pickable[0]);
    const at = project(base, scene.target, W, H);
    let best = null;
    let cost = Infinity;
    for (const i of pickable) {
      const dx = at[i][0] - at[cursor][0];
      const dy = at[i][1] - at[cursor][1];
      const along = dx * dir[0] + dy * dir[1];
      const c = along + 2.5 * Math.abs(dx * dir[1] - dy * dir[0]);
      if (along > 1 && c < cost) { cost = c; best = i; }
    }
    if (best === null) return;
    point(best);
    api.onCursor?.(P[best]);
  });
  return api;
}
