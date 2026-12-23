// The synthetic valley, generated once on the CPU. One grid cell = one VIIRS I-band pixel (375 m).
// Nothing here is observed data: it is a made-up Finger Lakes-like trough built to run the simulations.
export const N = 256;
export const KM_PER_PX = 0.375;
export const KM_PER_UNIT = (N * KM_PER_PX) / 2; // world spans x,z in [-1, 1]
export const VEXAG = 8;
export const RELIEF_KM = 0.52;
export const HSCALE = (RELIEF_KM / KM_PER_UNIT) * VEXAG; // world height of the full relief
export const WATER = 0.035; // normalized lake level

// ---- deterministic noise ----
function hash(x, y, s) {
  let h = (x * 374761393 + y * 668265263 + s * 982451653) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967295;
}
function vnoise(x, y, s) {
  const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi;
  const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
  const a = hash(xi, yi, s), b = hash(xi + 1, yi, s), c = hash(xi, yi + 1, s), d = hash(xi + 1, yi + 1, s);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
function fbm(x, y, s, oct = 5) {
  let f = 0, a = 0.5, n = 0;
  for (let i = 0; i < oct; i++) { f += a * vnoise(x, y, s + i * 17); n += a; x *= 2.03; y *= 2.03; a *= 0.5; }
  return f / n;
}
function ridged(x, y, s, oct = 4) {
  let f = 0, a = 0.5, n = 0;
  for (let i = 0; i < oct; i++) { const r = 1 - Math.abs(vnoise(x, y, s + i * 31) * 2 - 1); f += a * r * r; n += a; x *= 2.1; y *= 2.1; a *= 0.5; }
  return f / n;
}
const sstep = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

// ---- valley skeleton: a river runs west to east into a long glacial lake that leaves the east edge ----
export const LAKE_U0 = 0.2;
export function riverZ(u) { return 0.07 * Math.sin(u * 2.4 + 0.9) + 0.03 * Math.sin(u * 6.3 + 0.2) + 0.02; }
const LZ0 = riverZ(LAKE_U0);
export function lakeZ(u) { return LZ0 - (u - LAKE_U0) * 0.1 + 0.012 * Math.sin(u * 9); }
export function axisZ(u) { return u < LAKE_U0 ? riverZ(u) : lakeZ(u); }
export function lakeHalfWidth(u) { return u < LAKE_U0 ? 0 : 0.034 * sstep(LAKE_U0, LAKE_U0 + 0.1, u) * (1 + 0.25 * Math.sin(u * 7 + 1)); }

export const TOWN = { u: 0.175, v: 0.0, r: 0.034 }; // set below from the axis
TOWN.v = axisZ(TOWN.u) + 0.04;
export const RIDGE = { u: -0.43, v: -0.34 };

function rawHeight(u, v) {
  const cz = axisZ(u), d = Math.abs(v - cz);
  const trough = 1 - Math.exp(-((d / 0.17) ** 2));
  const floor = 0.05 + 0.2 * (1 - sstep(-1, LAKE_U0 + 0.05, u));
  const upl = 0.42 + 0.28 * fbm(u * 2.1 + 3, v * 2.1 - 1, 3) + 0.24 * ridged(u * 3.6, v * 3.6, 9);
  const grain = 0.07 * (fbm(u * 1.1, v * 8, 21) - 0.5); // glacial streamlining along the valley
  const massif = 0.42 * Math.exp(-(((u - RIDGE.u) ** 2) / 0.07 + ((v - RIDGE.v - 0.04) ** 2) / 0.02));
  const east = 0.12 * Math.exp(-(((u - 0.62) ** 2) / 0.05 + ((v + 0.38) ** 2) / 0.03)); // east hill (campus)
  let h = floor + trough * (upl + grain + massif + east - floor);
  // sheet edge: the relief settles into the paper near the neat line
  const e = Math.max(Math.abs(u), Math.abs(v));
  h *= 1 - sstep(0.9, 1.0, e) * 0.85;
  return h;
}

export function build() {
  const n = N * N;
  const H = new Float32Array(n), lake = new Uint8Array(n);
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const u = ((i + 0.5) / N) * 2 - 1, v = ((j + 0.5) / N) * 2 - 1, k = j * N + i;
    const lw = lakeHalfWidth(u);
    if (lw > 0 && Math.abs(v - lakeZ(u)) < lw) { lake[k] = 1; H[k] = WATER; continue; }
    H[k] = Math.max(WATER + 0.004, rawHeight(u, v));
    // town sits on the delta flat
    const td = Math.hypot(u - TOWN.u, v - TOWN.v) / TOWN.r;
    if (td < 1.6) H[k] = H[k] + (WATER + 0.012 - H[k]) * (1 - sstep(0.9, 1.6, td));
  }

  // ---- drainage: priority-flood from the lake and the sheet edge, so every pixel drains somewhere ----
  const down = new Int32Array(n).fill(-1), order = new Int32Array(n), seen = new Uint8Array(n), Hf = H.slice();
  const heap = new Int32Array(n); let hn = 0, on = 0;
  const less = (a, b) => Hf[a] < Hf[b];
  const push = (k) => { let i = hn++; heap[i] = k; while (i > 0) { const p = (i - 1) >> 1; if (!less(heap[i], heap[p])) break; [heap[i], heap[p]] = [heap[p], heap[i]]; i = p; } };
  const pop = () => { const top = heap[0]; heap[0] = heap[--hn]; let i = 0; for (;;) { const l = 2 * i + 1, r = l + 1; let m = i; if (l < hn && less(heap[l], heap[m])) m = l; if (r < hn && less(heap[r], heap[m])) m = r; if (m === i) break; [heap[i], heap[m]] = [heap[m], heap[i]]; i = m; } return top; };
  for (let k = 0; k < n; k++) { const i = k % N, j = (k / N) | 0; if (lake[k] || i === 0 || j === 0 || i === N - 1 || j === N - 1) { seen[k] = 1; push(k); } }
  const DX = [1, 1, 0, -1, -1, -1, 0, 1], DY = [0, 1, 1, 1, 0, -1, -1, -1];
  const dirOf = new Int8Array(n).fill(8); // 0..7 = neighbour it drains to, 8 = sink (lake / edge)
  while (hn) {
    const c = pop(); order[on++] = c; const ci = c % N, cj = (c / N) | 0;
    for (let d = 0; d < 8; d++) {
      const ni = ci + DX[d], nj = cj + DY[d]; if (ni < 0 || nj < 0 || ni >= N || nj >= N) continue;
      const nk = nj * N + ni; if (seen[nk]) continue; seen[nk] = 1;
      if (Hf[nk] <= Hf[c]) Hf[nk] = Hf[c] + 1e-5;
      down[nk] = c; dirOf[nk] = (d + 4) % 8; push(nk);
    }
  }
  const acc = new Float32Array(n).fill(1);
  for (let q = n - 1; q >= 0; q--) { const c = order[q]; if (down[c] >= 0) acc[down[c]] += acc[c]; }
  // carve gorges along the streams (the Ithaca kind)
  for (let k = 0; k < n; k++) if (!lake[k] && acc[k] > 30) H[k] = Math.max(WATER + 0.003, H[k] - 0.016 * Math.log2(acc[k] / 30));

  // ---- land cover per pixel ----
  const COVER = { forest: 1, field: 2, soil: 3, urban: 4, wet: 5, water: 6, river: 7 };
  const cover = new Uint8Array(n), fuel = new Float32Array(n), rgb = new Uint8Array(n * 4);
  const hex = (h) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
  const C = { veg: hex('#4E8F3A'), soil: hex('#C4AD86'), water: hex('#1B3A52'), urban: [150, 141, 152], wet: [86, 120, 78], crop: [112, 150, 70], stubble: [208, 192, 150] };
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const k = j * N + i, u = ((i + 0.5) / N) * 2 - 1, v = ((j + 0.5) / N) * 2 - 1;
    const hx = H[Math.min(N - 1, i + 1) + j * N] - H[Math.max(0, i - 1) + j * N];
    const hz = H[i + Math.min(N - 1, j + 1) * N] - H[i + Math.max(0, j - 1) * N];
    const slope = Math.hypot(hx, hz) * 40;
    let c, col, f;
    const jit = (hash(i, j, 77) - 0.5) * 0.09;
    if (lake[k]) { c = COVER.water; col = C.water; f = 0; }
    else if (acc[k] > 700) { c = COVER.river; col = [36, 74, 98]; f = 0; }
    else if (Math.hypot(u - TOWN.u, v - TOWN.v) < TOWN.r * (0.85 + 0.35 * vnoise(i * 0.7, j * 0.7, 5))) { c = COVER.urban; col = C.urban; f = 0; }
    else if (H[k] < WATER + 0.03 && acc[k] > 60) { c = COVER.wet; col = C.wet; f = 0.25; }
    else {
      const forestness = slope * 0.32 + (H[k] - 0.55) * 0.8 + (fbm(u * 5, v * 5, 41) - 0.5) * 2.2 + Math.exp(-(((u - RIDGE.u) ** 2) / 0.06 + ((v - RIDGE.v) ** 2) / 0.035)) * 1.6;
      if (forestness > 0.42) { c = COVER.forest; const t = vnoise(i * 0.35, j * 0.35, 8); col = [C.veg[0] * (0.78 + 0.3 * t), C.veg[1] * (0.8 + 0.26 * t), C.veg[2] * (0.8 + 0.3 * t)]; f = 0.78 + 0.22 * t; }
      else {
        // fields: parcels of 2-4 pixels, each with its own crop state
        const pi = Math.floor((i + 0.5 * vnoise(j * 0.3, 0, 2) * 3) / 3), pj = Math.floor((j + 0.5 * vnoise(i * 0.3, 0, 4) * 3) / 2.5);
        const p = hash(pi, pj, 13);
        if (p < 0.42) { c = COVER.field; col = C.crop; f = 0.45; }
        else if (p < 0.78) { c = COVER.soil; col = C.soil; f = 0.18; }
        else { c = COVER.soil; col = C.stubble; f = 0.3; }
      }
    }
    cover[k] = c; fuel[k] = f;
    const m = 1 + jit;
    rgb[k * 4] = Math.min(255, col[0] * m); rgb[k * 4 + 1] = Math.min(255, col[1] * m); rgb[k * 4 + 2] = Math.min(255, col[2] * m); rgb[k * 4 + 3] = 255;
  }
  return { H, lake, down, dirOf, acc, cover, fuel, rgb, COVER };
}

// bilinear height in world units at (u, v)
export function sampler(world) {
  const { H } = world;
  return (u, v) => {
    const x = Math.min(N - 1.001, Math.max(0, ((u + 1) / 2) * N - 0.5)), y = Math.min(N - 1.001, Math.max(0, ((v + 1) / 2) * N - 0.5));
    const i = Math.floor(x), j = Math.floor(y), fx = x - i, fy = y - j, k = j * N + i;
    const h = H[k] * (1 - fx) * (1 - fy) + H[k + 1] * fx * (1 - fy) + H[k + N] * (1 - fx) * fy + H[k + N + 1] * fx * fy;
    return h * HSCALE;
  };
}

// synthetic coordinates: the sheet is centred on a made-up point near Ithaca so the readouts look like a quad
export function lonlat(u, v) {
  const lat = 42.44 - (v * KM_PER_UNIT) / 111.0;
  const lon = -76.5 + (u * KM_PER_UNIT) / (111.0 * Math.cos((42.44 * Math.PI) / 180));
  return [lat, lon];
}
