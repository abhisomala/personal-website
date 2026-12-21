// Fig. 1: a still map drawn from the fixed layout in embeddings.json. Marks, work bridges, hero fan, labels.
import { GROUPS } from '../nearest/corpus.js';
import { groupTextColor } from './engine.js';
import { WORKS, HERO_ID, members, bridges, heroNeighbors, fmt } from './graph.js';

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
      pts[i][k] = 0.55 * pts[i][k] + 0.45 * (m + (rank / (pts.length - 1)) * (size - 2 * m));
    });
  }
  // push overlapping marks apart
  const d = 10;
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
function spot(x, y, w, h, taken, marks, W, H) {
  for (const strict of [true, false])
    for (let r = 7; r < 200; r += 5)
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

export function createFigure(canvas, { P, E }) {
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  const hero = P.findIndex((p) => p.id === HERO_ID);
  const fan = heroNeighbors(P);
  const links = new Map();
  for (const w of WORKS)
    for (const b of bridges(w.id, P)) links.set([b.a.id, b.b.id].sort().join(), b);
  const idx = new Map(P.map((p, i) => [p.id, i]));

  function draw() {
    const { width: W, height: H } = canvas.getBoundingClientRect();
    if (!W || !H) return;
    const dpr = window.devicePixelRatio || 1;
    canvas.width = W * dpr;
    canvas.height = H * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const at = place(P, E.layout, W, H);
    const cx = at.reduce((s, q) => s + q[0], 0) / at.length;
    const cy = at.reduce((s, q) => s + q[1], 0) / at.length;

    // quadratic curve bowed 12% away from the centre of the map
    const curve = (a, b, width, style) => {
      const [x1, y1] = at[a];
      const [x2, y2] = at[b];
      let nx = -(y2 - y1) * 0.12;
      let ny = (x2 - x1) * 0.12;
      if (((x1 + x2) / 2 - cx) * nx + ((y1 + y2) / 2 - cy) * ny < 0) { nx = -nx; ny = -ny; }
      const q = [(x1 + x2) / 2 + nx * 2, (y1 + y2) / 2 + ny * 2];
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.quadraticCurveTo(q[0], q[1], x2, y2);
      ctx.lineWidth = width;
      ctx.strokeStyle = style;
      ctx.stroke();
      return (t) => [0, 1].map((k) => (1 - t) ** 2 * at[a][k] + 2 * (1 - t) * t * q[k] + t * t * at[b][k]);
    };

    const scores = [...links.values()].map((l) => l.score);
    const lo = Math.min(...scores);
    const hi = Math.max(...scores);
    for (const l of links.values())
      curve(idx.get(l.a.id), idx.get(l.b.id), 1, rgba(INK, 0.12 + (0.28 * (l.score - lo)) / (hi - lo || 1)));
    const spokes = fan.map((n) => ({ n, at: curve(hero, idx.get(n.b.id), 0.9, rgba(INK, 0.72)) }));

    const inFan = new Set(fan.map((n) => n.b.id));
    P.forEach((p, i) => {
      if (i === hero) return;
      const G = GROUPS[p.g];
      const strong = inFan.has(p.id);
      drawMark(ctx, G.mark, ...at[i], strong ? 4.5 : 3.5, rgba(G.color, strong ? 1 : 0.65));
    });

    // the opening line: a ringed ink point
    const [hx, hy] = at[hero];
    drawMark(ctx, 'circle', hx, hy, 4.5, INK);
    ctx.beginPath();
    ctx.arc(hx, hy, 10, 0, 7);
    ctx.lineWidth = 1.2;
    ctx.strokeStyle = INK;
    ctx.stroke();

    const taken = [{ x: hx - 11, y: hy - 11, w: 22, h: 22 }];
    const label = (x, y, text, font, color, leader) => {
      ctx.font = font;
      const w = ctx.measureText(text).width + 4;
      const h = 15;
      const box = spot(x, y, w, h, taken, at, W, H);
      if (!box) return;
      taken.push(box);
      const lx = Math.min(Math.max(x, box.x), box.x + w);
      const ly = Math.min(Math.max(y, box.y), box.y + h);
      if (leader && Math.hypot(lx - x, ly - y) > 9) {
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(lx, ly);
        ctx.lineWidth = 0.75;
        ctx.strokeStyle = rgba(INK, 0.4);
        ctx.stroke();
      }
      ctx.textBaseline = 'middle';
      ctx.lineJoin = 'round';
      ctx.lineWidth = 3.5;
      ctx.strokeStyle = PAPER;
      ctx.strokeText(text, box.x + 2, box.y + h / 2 + 0.5);
      ctx.fillStyle = color;
      ctx.fillText(text, box.x + 2, box.y + h / 2 + 0.5);
    };

    label(hx, hy, 'My opening line', 'italic 14px Newsreader, serif', INK, true);
    spokes.forEach((s) => label(...s.at(0.62), fmt(s.n.score), '400 11px "Geist Mono", monospace', INK, false));
    for (const w of WORKS) {
      const m = members(w.id, P).map((p) => idx.get(p.id));
      const mx = m.reduce((s, i) => s + at[i][0], 0) / m.length;
      const my = m.reduce((s, i) => s + at[i][1], 0) / m.length;
      // anchor on the work's most central sentence
      const a = m.reduce((b, i) => (Math.hypot(at[i][0] - mx, at[i][1] - my) < Math.hypot(at[b][0] - mx, at[b][1] - my) ? i : b));
      label(...at[a], w.name, '600 12px "Bricolage Grotesque", sans-serif', groupTextColor(w.g), true);
    }
    canvas.dataset.labels = JSON.stringify(taken.slice(1).map((b) => [b.x, b.y, b.w, b.h].map(Math.round)));
  }

  new ResizeObserver(draw).observe(canvas);
  document.fonts.ready.then(draw);
  return { draw };
}
