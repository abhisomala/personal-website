// Iso-lines of cosine similarity to a focus. A grid of inverse-distance-weighted scores, marching squares, Chaikin smoothing.
// solve() returns one Path2D per level in the same coordinates as the points, so the camera is just a canvas transform.

export const LEVELS = [0.1, 0.15, 0.2, 0.25, 0.3, 0.35, 0.4, 0.45];

export function solve(pts, scores, box, levels = LEVELS, cell = 22) {
  const cols = Math.ceil((box.x1 - box.x0) / cell) + 1;
  const rows = Math.ceil((box.y1 - box.y0) / cell) + 1;
  const n = pts.length;
  const px = new Float64Array(n);
  const py = new Float64Array(n);
  const sc = new Float64Array(n);
  for (let k = 0; k < n; k++) { px[k] = pts[k][0]; py[k] = pts[k][1]; sc[k] = scores[k]; }
  const v = new Float32Array(cols * rows);
  for (let j = 0; j < rows; j++) {
    const y = box.y0 + j * cell;
    for (let i = 0; i < cols; i++) {
      const x = box.x0 + i * cell;
      let num = 0;
      let den = 0;
      for (let k = 0; k < n; k++) {
        const dx = px[k] - x;
        const dy = py[k] - y;
        const w = 1 / (dx * dx + dy * dy + 4);
        num += w * sc[k];
        den += w;
      }
      v[j * cols + i] = num / den;
    }
  }
  return levels.map((level) => ({ level, path: build(v, cols, rows, box, cell, level) }));
}

function build(v, cols, rows, box, cell, t) {
  // a crossing is named by its grid edge: h = between (i,j) and (i+1,j), v = between (i,j) and (i,j+1)
  const at = (key) => {
    const [kind, i, j] = key;
    const a = v[j * cols + i];
    const b = kind === 0 ? v[j * cols + i + 1] : v[(j + 1) * cols + i];
    const f = (t - a) / (b - a);
    return kind === 0 ? [box.x0 + (i + f) * cell, box.y0 + j * cell] : [box.x0 + i * cell, box.y0 + (j + f) * cell];
  };
  const id = (kind, i, j) => (j * cols + i) * 2 + kind;
  const back = new Map();
  const segs = [];
  const add = (a, b) => segs.push([a, b]);
  for (let j = 0; j < rows - 1; j++)
    for (let i = 0; i < cols - 1; i++) {
      const a = v[j * cols + i] >= t;
      const b = v[j * cols + i + 1] >= t;
      const c = v[(j + 1) * cols + i + 1] >= t;
      const d = v[(j + 1) * cols + i] >= t;
      const code = (a ? 8 : 0) | (b ? 4 : 0) | (c ? 2 : 0) | (d ? 1 : 0);
      if (code === 0 || code === 15) continue;
      const top = id(0, i, j);
      const bottom = id(0, i, j + 1);
      const left = id(1, i, j);
      const right = id(1, i + 1, j);
      back.set(top, [0, i, j]).set(bottom, [0, i, j + 1]).set(left, [1, i, j]).set(right, [1, i + 1, j]);
      const mid = (v[j * cols + i] + v[j * cols + i + 1] + v[(j + 1) * cols + i + 1] + v[(j + 1) * cols + i]) / 4 >= t;
      switch (code) {
        case 1: case 14: add(left, bottom); break;
        case 2: case 13: add(bottom, right); break;
        case 3: case 12: add(left, right); break;
        case 4: case 11: add(top, right); break;
        case 6: case 9: add(top, bottom); break;
        case 7: case 8: add(top, left); break;
        case 5: mid ? (add(top, right), add(left, bottom)) : (add(top, left), add(bottom, right)); break;
        case 10: mid ? (add(top, left), add(bottom, right)) : (add(top, right), add(left, bottom)); break;
      }
    }
  // chain segments into polylines
  const ends = new Map();
  segs.forEach(([a, b], s) => {
    for (const e of [a, b]) (ends.get(e) ?? ends.set(e, []).get(e)).push(s);
  });
  const used = new Uint8Array(segs.length);
  const path = new Path2D();
  const follow = (s, from) => {
    const line = [from];
    let key = from;
    let cur = s;
    for (;;) {
      used[cur] = 1;
      const [a, b] = segs[cur];
      key = a === key ? b : a;
      line.push(key);
      const next = (ends.get(key) ?? []).find((q) => !used[q]);
      if (next === undefined) return line;
      cur = next;
    }
  };
  const ordered = [...ends.keys()].filter((k) => ends.get(k).length === 1); // open ends first, then loops
  const lines = [];
  for (const k of ordered) { const s = ends.get(k)[0]; if (!used[s]) lines.push(follow(s, k)); }
  segs.forEach(([a], s) => { if (!used[s]) lines.push(follow(s, a)); });
  for (const keys of lines) {
    if (keys.length < 3) continue;
    let pts = keys.map((k) => at(back.get(k)));
    const closed = keys[0] === keys[keys.length - 1];
    for (let pass = 0; pass < 2; pass++) pts = chaikin(pts, closed);
    path.moveTo(pts[0][0], pts[0][1]);
    for (let q = 1; q < pts.length; q++) path.lineTo(pts[q][0], pts[q][1]);
    if (closed) path.closePath();
  }
  return path;
}

function chaikin(p, closed) {
  const out = [];
  const m = closed ? p.length - 1 : p.length - 1; // a closed loop repeats its first point
  if (!closed) out.push(p[0]);
  for (let i = 0; i < m; i++) {
    const a = p[i];
    const b = p[i + 1];
    out.push([0.75 * a[0] + 0.25 * b[0], 0.75 * a[1] + 0.25 * b[1]], [0.25 * a[0] + 0.75 * b[0], 0.25 * a[1] + 0.75 * b[1]]);
  }
  if (closed) out.push(out[0]);
  else out.push(p[p.length - 1]);
  return out;
}
