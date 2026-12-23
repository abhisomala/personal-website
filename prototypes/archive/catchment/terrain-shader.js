// The land: one shader that turns the sims into a VIIRS false-colour swath on a USGS quad.
// uAlt (0 street .. 1 orbit) is the one scalar: it sets pixel quantization, light, contour weight and street detail.
import { N, HSCALE, WATER } from './world.js';

export const terrainVS = /* glsl */`
varying vec2 vUv; varying vec3 vW; varying vec3 vN;
void main(){ vUv = uv; vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; vN = normal; gl_Position = projectionMatrix * viewMatrix * w; }`;

export const terrainFS = /* glsl */`
precision highp float;
varying vec2 vUv; varying vec3 vW; varying vec3 vN;
uniform sampler2D uCover, uTerr, uFire, uHydro, uPred, uShadow;
uniform float uAlt, uSwath, uTime, uModel, uRain, uModis, uDim;
uniform vec3 uSun, uCam, uFogColor, uReticle, uHover, uTown;
uniform vec2 uFog, uWind;
const float NN = ${N}.;
const float HS = ${HSCALE.toFixed(6)};
const float WL = ${WATER.toFixed(4)};
const vec3 VEG = vec3(0.306, 0.561, 0.227), SOIL = vec3(0.769, 0.678, 0.525), SCAR = vec3(0.541, 0.227, 0.173);
const vec3 FIRE = vec3(1., 0.416, 0.102), WATERC = vec3(0.106, 0.227, 0.322), BLOOM = vec3(0.412, 0.659, 0.294);
const vec3 SMOKE = vec3(0.863, 0.902, 0.925), INK = vec3(0.059, 0.106, 0.141), PAPER = vec3(0.953, 0.961, 0.945);
const vec3 CONTOUR = vec3(0.55, 0.40, 0.25);

float h1(vec2 p){ p = fract(p * vec2(443.897, 441.423)); p += dot(p, p.yx + 19.19); return fract((p.x + p.y) * p.x); }
float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
  return mix(mix(h1(i), h1(i + vec2(1, 0)), f.x), mix(h1(i + vec2(0, 1)), h1(i + 1.), f.x), f.y); }
float fbm(vec2 p){ float s = 0., a = .5; for (int i = 0; i < 4; i++) { s += a * vn(p); p *= 2.07; a *= .5; } return s; }
float line(float v, float w){ float d = abs(fract(v - .5) - .5) / max(fwidth(v), 1e-5); return 1. - smoothstep(w - .5, w + .5, d); }

void main(){
  float q = smoothstep(0.62, 0.84, uAlt);            // 1 = sensor pixels visible
  vec2 cell = floor(vUv * NN); vec2 uq = (cell + .5) / NN;
  vec2 us = mix(vUv, uq, q);
  vec4 cov = texture2D(uCover, us);
  vec3 col = cov.rgb;

  // light: per-pixel normals at orbit (the sensor sees one value per pixel), smooth near the ground
  float hl = texture2D(uTerr, uq - vec2(1. / NN, 0)).r, hr = texture2D(uTerr, uq + vec2(1. / NN, 0)).r;
  float hu = texture2D(uTerr, uq - vec2(0, 1. / NN)).r, hd = texture2D(uTerr, uq + vec2(0, 1. / NN)).r;
  // cartographic hillshade: the z-factor is stronger from orbit, where the eye needs help to read relief
  float zf = mix(1.6, 4.5, q);
  vec3 nq = normalize(vec3((hl - hr) * HS * NN / 4. * zf, 1., (hu - hd) * HS * NN / 4. * zf));
  vec3 vn3 = normalize(vN); vn3 = normalize(vec3(vn3.x * zf, vn3.y, vn3.z * zf));
  vec3 n = normalize(mix(vn3, nq, q));
  float diff = max(dot(n, uSun), 0.);
  float sky = 0.5 + 0.5 * n.y;
  float shade = 0.26 + 0.62 * diff + 0.24 * sky;
  float hgt = vW.y / HS;
  bool isWater = hgt < WL + 0.0015;
  float shadowAmt = texture2D(uShadow, mix(vUv, uq, q * 0.85)).r;
  shade *= 1. - 0.56 * shadowAmt;

  // land detail near the ground: field texture, tree canopy grain
  float near = 1. - smoothstep(0.35, 0.7, uAlt);
  if (!isWater && near > 0.) {
    float g = fbm(vW.xz * 2400.) - .5;
    col *= 1. + g * 0.22 * near;
  }

  // town: streets and lots appear as you come down
  float td = length(vW.xz - uTown.xy) / uTown.z;
  if (td < 1.15 && near > 0.) {
    vec2 tp = vW.xz - uTown.xy; float a = 0.21; tp = mat2(cos(a), -sin(a), sin(a), cos(a)) * tp;
    vec2 blk = tp / 0.00205; vec2 f = abs(fract(blk) - .5);
    float road = 1. - smoothstep(0.43, 0.445, max(f.x, f.y));
    float lot = smoothstep(0.37, 0.36, max(f.x, f.y));
    vec3 lotc = mix(vec3(0.47, 0.6, 0.36), vec3(0.62, 0.6, 0.58), step(0.55, h1(floor(blk))));
    vec3 tc = mix(mix(vec3(0.74, 0.73, 0.70), lotc, lot), vec3(0.36, 0.37, 0.39), 1. - road);
    float inTown = 1. - smoothstep(0.9, 1.15, td);
    col = mix(col, tc, inTown * near);
  }

  // water: smooth shoreline at low altitude, pixel shoreline at orbit
  vec4 hy = texture2D(uHydro, us);
  float lakeQ = texture2D(uTerr, uq).b;
  float wat = mix(isWater ? 1. : 0., lakeQ, q);
  if (wat > 0.) {
    vec3 wc = WATERC * (0.92 + 0.12 * fbm(vW.xz * 300. + uTime * .02));
    float chl = smoothstep(0.025, 0.4, hy.a);
    vec3 bl = BLOOM * (0.85 + 0.35 * vn(vW.xz * 900. + uTime * .05));
    wc = mix(wc, bl, chl);
    wc = mix(wc, vec3(0.32, 0.29, 0.24), clamp(hy.b * 0.25, 0., 0.45)); // ash-laden, turbid
    col = mix(col, wc, wat);
    shade = mix(shade, 0.98 + 0.06 * pow(max(dot(reflect(normalize(vW - uCam), vec3(0, 1, 0)), uSun), 0.), 30.) * near, wat);
  }
  // streams (hydrography), carrying ash after rain
  float st = smoothstep(0.66, 0.9, cov.a) * (1. - wat) * mix(1., 0.8, q);
  vec3 stc = mix(vec3(0.20, 0.36, 0.48), vec3(0.36, 0.30, 0.25), clamp(hy.g * 3., 0., 1.));
  col = mix(col, stc, st * mix(0.75, 0.9, q));
  col = mix(col, vec3(0.33, 0.27, 0.22), clamp(hy.g * 5., 0., 0.9) * (1. - wat) * smoothstep(0.1, 0.45, cov.a));

  // fire: burn scar on the land, then FIRMS-style square detections on top
  vec4 fs = texture2D(uFire, uq);
  float burnt = smoothstep(0.05, 0.8, fs.b);
  vec3 scar = mix(SCAR, vec3(0.25, 0.21, 0.2), clamp(hy.r * 1.5, 0., 0.6));
  col = mix(col, scar, burnt * (1. - wat));
  col *= shade;

  // cloud deck while it rains: what the sensor actually sees in a storm
  if (uRain > 0.01) {
    vec2 cp = vW.xz * 2.4 + uWind * uTime * 0.02;
    float cd = smoothstep(0.62 - uRain * 0.3, 0.9 - uRain * 0.25, fbm(cp + vec2(3.1, 7.7)));
    float cs = smoothstep(0.62 - uRain * 0.3, 0.9 - uRain * 0.25, fbm(cp + vec2(3.1, 7.7) + vec2(-0.05, 0.03) * 2.4));
    col *= 1. - cs * 0.35 * uRain;
    col = mix(col, vec3(0.93, 0.94, 0.95), cd * uRain * mix(0.35, 0.8, uAlt));
  }

  // smoke: soft (it is not quantized in the imagery either), with a shadow toward the sun
  float sm = texture2D(uFire, vUv).a, sms = texture2D(uFire, vUv - uSun.xz * 0.012).a;
  col *= 1. - smoothstep(0., 0.9, sms) * 0.25;
  col = mix(col, SMOKE, smoothstep(0.02, 0.85, sm) * 0.82);

  vec2 f = fract(vUv * NN);
  float edge = min(min(f.x, f.y), min(1. - f.x, 1. - f.y));
  if (fs.g > 0.) {
    float hot = fs.g;
    vec3 fc = mix(FIRE, vec3(1., 0.86, 0.55), smoothstep(0.6, 1., hot) * 0.7);
    float px = fwidth(vUv.x * NN);
    float sq = smoothstep(0.06, 0.06 + px, edge);
    col = mix(col, vec3(0.45, 0.08, 0.02), 1. - sq);            // detection outline
    col = mix(col, fc * (1.05 + 0.25 * sin(uTime * 9. + cell.x * 1.7 + cell.y)), sq * (0.75 + 0.25 * hot));
  }

  // USGS contours, strongest at mid altitude and on the bare quad before the swath arrives
  float hc = hgt / 0.04;
  float cl = line(hc, 0.6) * (1. - wat), idx = line(hc / 5., 1.1) * (1. - wat);
  float cA = mix(0.06, 0.26, 1. - abs(uAlt - 0.62) * 2.);

  // the model's forecast, drawn as a map (lines), over the simulated truth (pixels)
  if (uModel > 0.01) {
    float T = texture2D(uPred, vUv).r * 64.;   // forecast arrival, in 5-minute steps from now
    float fw = max(fwidth(T), 1e-3);
    float ok = 1. - smoothstep(3., 6., fw);     // no isochrone across a firebreak (lake, river, town)
    float d1 = abs(T - 12.) / fw, d2 = abs(T - 24.) / fw, d3 = abs(T - 36.) / fw;
    float along = (vW.x * 0.8 + vW.z * 0.6) * 260. / max(uAlt, 0.2);
    float dash = step(.42, fract(along)), dot_ = step(.72, fract(along * 1.6));
    float w1 = 1. - smoothstep(0.7, 1.6, d1), w2 = (1. - smoothstep(0.6, 1.4, d2)) * dash, w3 = (1. - smoothstep(0.6, 1.4, d3)) * dot_;
    float halo = max(1. - smoothstep(1.5, 2.6, d1), max(1. - smoothstep(1.4, 2.4, d2) * 1., 1. - smoothstep(1.4, 2.3, d3)));
    col = mix(col, PAPER, halo * 0.5 * uModel * ok);
    col = mix(col, INK, max(w1, max(w2 * .9, w3 * .85)) * uModel * ok);
  }

  // MODIS 500 m grid over the lake: pixels that mix land and water get hatched
  if (uModis > 0.01) {
    vec2 m = vUv * 192.; vec2 mc = floor(m);
    float wf = 0.;
    for (int y = 0; y < 4; y++) for (int x = 0; x < 4; x++) { vec2 s = (mc + (vec2(x, y) + .5) / 4.) / 192.; wf += texture2D(uTerr, s).b; }
    wf /= 16.;
    vec2 mf = fract(m); float gl = 1. - smoothstep(0., fwidth(m.x) * 1.2, min(min(mf.x, mf.y), min(1. - mf.x, 1. - mf.y)));
    float mixed = step(0.05, wf) * step(wf, 0.95);
    float hatch = step(0.5, fract((m.x + m.y) * 2.5));
    float nearLake = step(0.01, wf);
    col = mix(col, INK, gl * 0.6 * uModis * max(nearLake, 0.25));
    col = mix(col, mix(col, vec3(0.98, 0.84, 0.3), 0.75), mixed * hatch * uModis);
  }

  col = mix(col, CONTOUR, (cl * cA + idx * cA * 1.2) * (1. - st));

  // the swath: before the pass, a bare quad; the scanner paints 32-line scans west to east, south to north
  float scan = floor((NN - 1. - cell.y) / 32.);
  float tCell = (scan + (cell.x / NN) * 0.94) / 8.;
  float painted = step(tCell, uSwath);
  vec3 quad = PAPER * (0.86 + 0.14 * diff) ;
  quad = mix(quad, CONTOUR, cl * 0.45 + idx * 0.6);
  quad = mix(quad, vec3(0.38, 0.55, 0.68), (isWater ? 0.55 : 0.) + st * 0.6);
  float ed = smoothstep(0.03, 0., uSwath - tCell) * painted * step(uSwath, 0.999);
  col = mix(quad, col, painted);
  col = mix(col, vec3(1., 0.97, 0.9), ed * 0.65);

  // reticle (keyboard ignition point) and hover pixel
  if (uReticle.z > 0.) { vec2 d = abs(cell - uReticle.xy); if (max(d.x, d.y) <= 1.5) { vec2 lf = fract(vUv * NN); float e = max(d.x, d.y) > .5 ? 1. : 0.;
    float bx = (d.x > .5 && d.x < 1.5 && (abs(cell.x - uReticle.x - 1.) < .5 ? lf.x > .82 : lf.x < .18)) ? 1. : 0.;
    float by = (d.y > .5 && d.y < 1.5 && (abs(cell.y - uReticle.y - 1.) < .5 ? lf.y > .82 : lf.y < .18)) ? 1. : 0.;
    col = mix(col, INK, max(bx, by) * e); } }
  if (uHover.z > 0. && cell == uHover.xy) { float o = 1. - smoothstep(0.08, 0.08 + fwidth(vUv.x * NN) * 1.5, edge); col = mix(col, INK, o * 0.85); }

  // sheet edge fades to paper; haze with distance near the ground
  vec2 e2 = abs(vUv * 2. - 1.); float ee = max(e2.x, e2.y);
  col = mix(col, uFogColor, smoothstep(0.9, 0.99, ee));
  float fd = length(vW - uCam);
  col = mix(col, uFogColor, smoothstep(uFog.x, uFog.y, fd) * mix(0.92, 1., step(0.85, uAlt)));
  col = mix(col, PAPER, uDim);
  gl_FragColor = vec4(col, 1.);
}`;
