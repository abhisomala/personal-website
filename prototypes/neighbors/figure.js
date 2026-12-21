// Fig. 1: a still map drawn from the fixed layout in embeddings.json. Marks, work bridges, hero fan, labels.
import { GROUPS } from '../nearest/corpus.js';
import { groupTextColor } from './engine.js';
import { WORKS, BY_ID, HERO_ID, members, bridges, heroNeighbors, fmt } from './graph.js';

const INK = '#131A22';
const PAPER = '#F4F6F7';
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
function spot(x, y, w, h, taken, marks, W, H, from = 7) {
  for (const strict of [true, false])
    for (let r = from; r < 200; r += 5)
      for (const deg of [0, 180, -90, 90, -35, 35, -145, 145, -65, 65, -115, 115]) {
        const c = Math.cos((deg * Math.PI) / 180);
        const s = Math.sin((deg * Math.PI) / 180);
        const box = { x: x + c * r - (w * (1 - c)) / 2, y: y + s * r - (h * (1 - s)) / 2, w, h };
        if (box.x < 2 || box.y < 2 || box.x + w > W - 2 || box.y + h > H - 2) continue;
        if (taken.some((t) => overlap(t, box))) continue;
        if (strict && marks.some(([mx, my]) => overlap(box, { x: mx - 4, y: my - 4, w: 8, h: 8 }))) continue;
        return box;
      }
  return null;
}

// Frame a set of points: the camera for a work and its neighbours.
function camera(at, ids, W, H) {
  const xs = ids.map((i) => at[i][0]);
  const ys = ids.map((i) => at[i][1]);
  const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  const z = Math.min((W - 130) / (x1 - x0 || 1), (H - 90) / (y1 - y0 || 1), 2.2);
  return at.map(([x, y]) => [W / 2 + (x - (x0 + x1) / 2) * z, H / 2 + (y - (y0 + y1) / 2) * z]);
}

export function createFigure(canvas, { P, E }) {
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  const hero = P.findIndex((p) => p.id === HERO_ID);
  const fan = heroNeighbors(P);
  const near = new Map(WORKS.map((w) => [w.id, bridges(w.id, P)]));
  const links = new Map();
  for (const list of near.values()) for (const b of list) links.set([b.a.id, b.b.id].sort().join(), b);
  const idx = new Map(P.map((p, i) => [p.id, i]));
  let subject = null; // work id, or null for the index
  let lit = null; // sentence id being read

  function draw() {
    const { width: W, height: H } = canvas.getBoundingClientRect();
    if (!W || !H) return;
    const dpr = window.devicePixelRatio || 1;
    canvas.width = W * dpr;
    canvas.height = H * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    let at = place(P, E.layout, W, H);
    const mine = subject ? members(subject, P).map((p) => idx.get(p.id)) : [];
    const out = subject ? near.get(subject) : [];
    if (subject) at = camera(at, [...mine, ...out.map((n) => idx.get(n.b.id))], W, H);
    const cx = at.reduce((s, q) => s + q[0], 0) / at.length;
    const cy = at.reduce((s, q) => s + q[1], 0) / at.length;

    // quadratic curve bowed 12% away from the centre of the map
    const curve = (a, b, width, style) => {
      const [x1, y1] = at[a];
      const [x2, y2] = at[b];
      let nx = -(y2 - y1) * 0.12;
      let ny = (x2 - x1) * 0.12;
      if (((x1 + x2) / 2 - cx) * nx + ((y1 + y2) / 2 - cy) * ny < 0) { nx = -nx; ny = -ny; }
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.quadraticCurveTo((x1 + x2) / 2 + nx * 2, (y1 + y2) / 2 + ny * 2, x2, y2);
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
    for (const l of links.values()) curve(idx.get(l.a.id), idx.get(l.b.id), 0.75, rgba(INK, subject ? 0.05 : 0.08));
    const accent = subject ? groupTextColor(BY_ID[subject].g) : INK;
    const edges = subject
      ? out.map((n) => [idx.get(n.a.id), idx.get(n.b.id)])
      : fan.map((n) => [hero, idx.get(n.b.id)]);
    for (const [a, b] of edges) curve(a, b, 1.5, rgba(accent, 0.9));

    const inSubject = new Set(mine);
    const targets = new Set(edges.map(([, b]) => b));
    const sources = new Set(edges.map(([a]) => a));
    P.forEach((p, i) => {
      if (!subject && i === hero) return;
      const G = GROUPS[p.g];
      const strong = targets.has(i) || inSubject.has(i) || sources.has(i);
      const r = targets.has(i) ? (subject ? 6.5 : 5) : strong ? 4.5 : 3.5;
      drawMark(ctx, G.mark, ...at[i], r, rgba(G.color, strong ? 1 : subject ? 0.22 : 0.5));
    });

    const taken = [];
    const focus = subject ? (lit && idx.has(lit) && inSubject.has(idx.get(lit)) ? idx.get(lit) : null) : hero;
    if (!subject) {
      drawMark(ctx, 'circle', ...at[hero], 4.5, INK);
      ring(hero, 10, INK);
    } else if (focus !== null) ring(focus, 9, accent);
    if (focus !== null) taken.push({ x: at[focus][0] - 11, y: at[focus][1] - 11, w: 22, h: 22 });

    // parts: [text, font, color] drawn as one label
    const label = (x, y, parts, gap) => {
      if (x < -20 || y < -20 || x > W + 20 || y > H + 20) return;
      const widths = parts.map(([text, font]) => ((ctx.font = font), ctx.measureText(text).width));
      const w = widths.reduce((s, v) => s + v, 6 * (parts.length - 1) + 4);
      const h = 15;
      const box = spot(x, y, w, h, taken, at, W, H, gap);
      if (!box) return;
      taken.push(box);
      const lx = Math.min(Math.max(x, box.x), box.x + w);
      const ly = Math.min(Math.max(y, box.y), box.y + h);
      if (Math.hypot(lx - x, ly - y) > 9) {
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(lx, ly);
        ctx.lineWidth = 0.75;
        ctx.strokeStyle = rgba(INK, 0.45);
        ctx.stroke();
      }
      ctx.textBaseline = 'middle';
      ctx.lineJoin = 'round';
      let left = box.x + 2;
      parts.forEach(([text, font, color], i) => {
        ctx.font = font;
        ctx.lineWidth = 3.5;
        ctx.strokeStyle = PAPER;
        ctx.strokeText(text, left, box.y + h / 2 + 0.5);
        ctx.fillStyle = color;
        ctx.fillText(text, left, box.y + h / 2 + 0.5);
        left += widths[i] + 6;
      });
    };
    const NAME = '600 12px "Bricolage Grotesque", sans-serif';
    const SCORE = '500 12px "Geist Mono", monospace';
    // anchor a work's name on its most central sentence
    const central = (id) => {
      const m = members(id, P).map((p) => idx.get(p.id));
      const mx = m.reduce((s, i) => s + at[i][0], 0) / m.length;
      const my = m.reduce((s, i) => s + at[i][1], 0) / m.length;
      return at[m.reduce((b, i) => (Math.hypot(at[i][0] - mx, at[i][1] - my) < Math.hypot(at[b][0] - mx, at[b][1] - my) ? i : b))];
    };

    if (subject) {
      // each score sits on the point its link reaches, with that work's name
      for (const n of out)
        label(...at[idx.get(n.b.id)], [[BY_ID[n.to].name, NAME, groupTextColor(BY_ID[n.to].g)], [fmt(n.score), SCORE, INK]], 10);
      label(...central(subject), [[BY_ID[subject].name, '700 14px "Bricolage Grotesque", sans-serif', accent]]);
    } else {
      label(...at[hero], [['My opening line', 'italic 14px Newsreader, serif', INK]]);
      for (const n of fan) label(...at[idx.get(n.b.id)], [[fmt(n.score), SCORE, INK]], 11);
      for (const w of WORKS) label(...central(w.id), [[w.name, NAME, groupTextColor(w.g)]]);
    }
    canvas.dataset.labels = JSON.stringify(taken.map((b) => [b.x, b.y, b.w, b.h].map(Math.round)));
    canvas.setAttribute(
      'aria-label',
      subject
        ? `Map framed on ${BY_ID[subject].name}. Nearest works: ${out.map((n) => `${BY_ID[n.to].name} ${fmt(n.score)}`).join(', ')}.`
        : 'Map of every sentence on this site, placed by similarity. The ringed point is my opening line.'
    );
  }

  new ResizeObserver(draw).observe(canvas);
  document.fonts.ready.then(draw);
  return {
    show(id) { subject = id; lit = null; draw(); },
    light(id) { if (id !== lit) { lit = id; draw(); } },
  };
}
