// Cast shadows for a low sun, computed once on the CPU by marching each pixel toward the sun over the heightfield.
// The sun never moves, so one pass at load is enough. Soft edge from how far below the horizon a pixel sits.
import { N, HSCALE } from './world.js';

export function sunVector(azimuthDeg, elevationDeg) {
  const a = (azimuthDeg * Math.PI) / 180, e = (elevationDeg * Math.PI) / 180;
  // world: +x east, -z north, +y up
  return [Math.sin(a) * Math.cos(e), Math.sin(e), -Math.cos(a) * Math.cos(e)];
}

export function castShadows(H, sun) {
  const out = new Uint8Array(N * N * 4);
  const hx = sun[0], hz = sun[2], l = Math.hypot(hx, hz), dx = hx / l, dz = hz / l;
  const cell = 2 / N, rise = (sun[1] / l) * cell; // ray height gained per cell walked toward the sun
  const at = (x, y) => { // bilinear height in world units, at fractional cell coordinates
    if (x < 0 || y < 0 || x > N - 1.001 || y > N - 1.001) return -1;
    const i = Math.floor(x), j = Math.floor(y), fx = x - i, fy = y - j, k = j * N + i;
    return (H[k] * (1 - fx) * (1 - fy) + H[k + 1] * fx * (1 - fy) + H[k + N] * (1 - fx) * fy + H[k + N + 1] * fx * fy) * HSCALE;
  };
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const h0 = H[j * N + i] * HSCALE + 0.0004;
    let worst = -1;
    for (let s = 1; s < 110; s++) {
      const t = at(i + dx * s, j + dz * s); if (t < 0) break;
      const d = t - (h0 + rise * s);
      if (d > worst) worst = d;
      if (worst > 0.004) break;
    }
    const sh = Math.min(1, Math.max(0, (worst + 0.0012) / 0.004));
    const k = (j * N + i) * 4;
    out[k] = Math.round(sh * 255); out[k + 3] = 255;
  }
  return out;
}
