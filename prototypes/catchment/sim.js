// GPU simulations on the 375 m pixel grid, ping-ponged through THREE render targets.
//  fire  : r fuel, g heat (burning), b burnt, a smoke
//  hydro : r ash on the ground, g ash carried by runoff, b lake nutrient, a chlorophyll
//  pred  : the forecast. r P(burning), g P(burned so far), b P(burned) at +1 h, a P(burned) at +2 h (g at +3 h when done)
import * as THREE from 'three';
import { N } from './world.js';

const VS = /* glsl */`out vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }`;
const COMMON = /* glsl */`
precision highp float; precision highp int;
in vec2 vUv; out vec4 o;
const int NN = ${N};
float hash(vec2 p){ p = fract(p * vec2(443.897, 441.423)); p += dot(p, p.yx + 19.19); return fract((p.x + p.y) * p.x); }
bool inside(ivec2 c){ return c.x >= 0 && c.y >= 0 && c.x < NN && c.y < NN; }
`;
// spread weight from neighbour n to this cell: wind along the spread direction, faster uphill
const SPREAD = /* glsl */`
float spreadW(ivec2 d, float eHere, float eThere, vec2 wind){
  vec2 dir = -vec2(d); float L = length(dir); dir /= L;
  float slope = (eHere - eThere) / L;
  float a = dot(dir, wind);
  return exp(a > 0. ? 2.6 * a : 4.2 * a) * exp(clamp(slope * 22.0, -1.2, 1.8)) / L;
}`;

export function createSim(renderer, world, { rgbaType }) {
  const scene = new THREE.Scene(), cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); scene.add(quad);

  // static terrain: r height, g fuel, b lake, a drain direction (0..7, 8 = sink)
  const terr = new Float32Array(N * N * 4), aux = new Float32Array(N * N * 4);
  for (let k = 0; k < N * N; k++) {
    terr[k * 4] = world.H[k]; terr[k * 4 + 1] = world.fuel[k]; terr[k * 4 + 2] = world.lake[k]; terr[k * 4 + 3] = world.dirOf[k];
    aux[k * 4] = Math.log2(world.acc[k]) / 16; aux[k * 4 + 1] = world.lake[k]; aux[k * 4 + 2] = world.cover[k] / 8; aux[k * 4 + 3] = hash01(k);
  }
  const dataTex = (arr, filter) => { const t = new THREE.DataTexture(arr, N, N, THREE.RGBAFormat, THREE.FloatType); t.magFilter = t.minFilter = filter; t.needsUpdate = true; return t; };
  const terrTex = dataTex(terr, THREE.NearestFilter);
  const auxTex = dataTex(aux, THREE.NearestFilter);

  const rt = () => new THREE.WebGLRenderTarget(N, N, { type: rgbaType, format: THREE.RGBAFormat, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false, stencilBuffer: false, generateMipmaps: false });
  const pair = () => { const p = [rt(), rt()]; p.i = 0; p.read = () => p[p.i]; p.write = () => p[1 - p.i]; p.swap = () => { p.i = 1 - p.i; }; return p; };
  const fire = pair(), hydro = pair(), pred = pair();

  const mat = (fs, uniforms) => new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: VS, fragmentShader: COMMON + fs, uniforms, depthTest: false, depthWrite: false });

  const initFire = mat(`uniform sampler2D uTerr; void main(){ vec4 t = texelFetch(uTerr, ivec2(gl_FragCoord.xy), 0); o = vec4(t.g, 0., 0., 0.); }`, { uTerr: { value: terrTex } });
  const initHydro = mat(`uniform sampler2D uTerr; void main(){ float lake = texelFetch(uTerr, ivec2(gl_FragCoord.xy), 0).b; o = vec4(0., 0., 0.02 * lake, 0.012 * lake); }`, { uTerr: { value: terrTex } });

  const stepFire = mat(SPREAD + /* glsl */`
uniform sampler2D uS, uTerr; uniform vec2 uWind; uniform float uSeed, uRain, uK; uniform vec3 uSpark;
void main(){
  ivec2 c = ivec2(gl_FragCoord.xy);
  vec4 s = texelFetch(uS, c, 0); vec4 t = texelFetch(uTerr, c, 0);
  float fuel = s.r, heat = s.g, burnt = s.b;
  if (heat > 0.) {
    fuel = max(0., fuel - 0.15 * (0.5 + heat));
    heat = fuel > 0.04 ? min(1., heat + 0.3) : max(0., heat - 0.22);
    heat *= 1. - uRain * 0.22;
    if (heat < 0.03) heat = 0.;
    burnt = min(1., burnt + 0.14);
  } else if (fuel > 0.05 && burnt < 0.15) {
    float p = 0.;
    for (int dy = -1; dy <= 1; dy++) for (int dx = -1; dx <= 1; dx++) {
      if (dx == 0 && dy == 0) continue;
      ivec2 d = ivec2(dx, dy), nc = c + d; if (!inside(nc)) continue;
      float hn = texelFetch(uS, nc, 0).g; if (hn <= 0.) continue;
      p += hn * spreadW(d, t.r, texelFetch(uTerr, nc, 0).r, uWind);
    }
    float pi = 1. - exp(-uK * p * fuel * (1. - uRain * 0.9));
    if (hash(vec2(c) * 1.37 + uSeed) < pi) heat = 0.15;
  }
  if (uSpark.z > 0. && distance(vec2(c), uSpark.xy) <= uSpark.z && fuel > 0.05 && burnt < 0.15) heat = max(heat, 0.6);
  // smoke drifts downwind (semi-Lagrangian) and thins out
  float adv = texture(uS, vUv - (uWind * 1.5 + vec2(0.12, -0.05)) / float(NN)).a;
  float smoke = clamp(adv * (0.972 - uRain * 0.05) + heat * 0.12, 0., 1.);
  o = vec4(fuel, heat, burnt, smoke);
}`, { uS: { value: null }, uTerr: { value: terrTex }, uWind: { value: new THREE.Vector2() }, uSeed: { value: 0 }, uRain: { value: 0 }, uK: { value: 0.17 }, uSpark: { value: new THREE.Vector3(0, 0, -1) } });

  const stepHydro = mat(/* glsl */`
uniform sampler2D uS, uFire, uTerr, uAux; uniform float uRain, uSeed;
const ivec2 OFF[8] = ivec2[8](ivec2(1,0), ivec2(1,1), ivec2(0,1), ivec2(-1,1), ivec2(-1,0), ivec2(-1,-1), ivec2(0,-1), ivec2(1,-1));
void main(){
  ivec2 c = ivec2(gl_FragCoord.xy);
  vec4 s = texelFetch(uS, c, 0); vec4 t = texelFetch(uTerr, c, 0);
  float ash = s.r, load = s.g, nut = s.b, chl = s.a;
  float heat = texelFetch(uFire, c, 0).g;
  bool lake = t.b > 0.5;
  ash = min(1., ash + heat * 0.09);
  float mob = uRain * ash * 0.09; ash -= mob;
  float k = 0.35 + 0.6 * uRain; // runoff keeps draining a while after the rain stops
  float inflow = 0.;
  for (int d = 0; d < 8; d++) {
    ivec2 nc = c + OFF[d]; if (!inside(nc)) continue;
    int nd = int(texelFetch(uTerr, nc, 0).a + 0.5);
    if (nd == (d + 4) % 8) inflow += texelFetch(uS, nc, 0).g;
  }
  inflow *= k;
  if (lake) {
    nut += inflow * 3.0; load = 0.;
    // mixing with lake neighbours, and a slow drift toward the outlet in the east
    float sumN = 0., sumC = 0., cnt = 0.;
    for (int d = 0; d < 8; d += 2) {
      ivec2 nc = c + OFF[d]; if (!inside(nc)) continue;
      if (texelFetch(uTerr, nc, 0).b < 0.5) continue;
      vec4 ns = texelFetch(uS, nc, 0); sumN += ns.b; sumC += ns.a; cnt += 1.;
    }
    if (cnt > 0.) { nut += 0.85 * (sumN - cnt * nut) / 4.; chl += 0.3 * (sumC - cnt * chl) / 4.; }
    ivec2 wc = c + ivec2(-1, 0);
    if (inside(wc) && texelFetch(uTerr, wc, 0).b > 0.5) { vec4 w = texelFetch(uS, wc, 0); nut = mix(nut, w.b, 0.12); chl = mix(chl, w.a, 0.06); }
    // logistic growth, limited by nutrient, patchy by pixel
    float patchy = 0.6 + 0.8 * texelFetch(uAux, c, 0).a;
    float g = 0.15 * patchy * chl * (nut / (nut + 0.05)) * (1. - chl);
    chl = clamp(chl + g - 0.0015 * chl, 0.012, 1.);
    nut = max(0., nut - g * 0.35 - 0.0004 * nut);
  } else {
    int dir = int(t.a + 0.5);
    load = load * (1. - k) + inflow + mob;
    if (dir == 8) load *= 0.5; // leaves the sheet
    nut = 0.; chl = 0.;
  }
  o = vec4(ash, min(load, 4.), min(nut, 4.), chl);
}`, { uS: { value: null }, uFire: { value: null }, uTerr: { value: terrTex }, uAux: { value: auxTex }, uRain: { value: 0 }, uSeed: { value: 0 } });

  // forecast: a deterministic arrival-time model (Huygens-style relaxation) run from the current truth.
  // It is a different method from the stochastic truth on purpose, so the two visibly disagree.
  //  pred: r = arrival step / 64 (1 = not reached), g = can spread, b = already burned
  const initPred = mat(`uniform sampler2D uF; void main(){ vec4 f = texelFetch(uF, ivec2(gl_FragCoord.xy), 0);
    bool src = f.g > 0.; bool done = f.b > 0.15 && !src;
    o = vec4(src || done ? 0. : 1., src ? 1. : 0., done ? 1. : 0., 0.); }`, { uF: { value: null } });
  const stepPred = mat(SPREAD + /* glsl */`
uniform sampler2D uP, uF, uTerr; uniform vec2 uWind; uniform float uK, uRain, uRos;
void main(){
  ivec2 c = ivec2(gl_FragCoord.xy);
  vec4 p = texelFetch(uP, c, 0); vec4 t = texelFetch(uTerr, c, 0); vec4 f = texelFetch(uF, c, 0);
  float T = p.r * 64., can = p.g;
  if (f.r > 0.05 && f.g <= 0. && f.b < 0.15) {
    for (int dy = -1; dy <= 1; dy++) for (int dx = -1; dx <= 1; dx++) {
      if (dx == 0 && dy == 0) continue;
      ivec2 d = ivec2(dx, dy), nc = c + d; if (!inside(nc)) continue;
      vec4 pn = texelFetch(uP, nc, 0); if (pn.g < 0.5) continue;
      float w = spreadW(d, t.r, texelFetch(uTerr, nc, 0).r, uWind);
      float ros = uRos * (1. - exp(-uK * 2.2 * w * f.r * (1. - uRain * 0.9)));
      if (ros > 0.004) T = min(T, pn.r * 64. + 1. / ros);
    }
    if (T < 63.) can = 1.;
  }
  o = vec4(min(T, 64.) / 64., can, p.b, 0.);
}`, { uP: { value: null }, uF: { value: null }, uTerr: { value: terrTex }, uWind: { value: new THREE.Vector2() }, uK: { value: 0.17 }, uRain: { value: 0 }, uRos: { value: 1.0 } });

  const pass = (m, target) => { quad.material = m; renderer.setRenderTarget(target); renderer.render(scene, cam); };

  const state = { wind: new THREE.Vector2(0.35, -0.15), rain: 0, steps: 0, spark: null, predSteps: 44 };
  function reset() {
    pass(initFire, fire.write()); fire.swap();
    pass(initHydro, hydro.write()); hydro.swap();
    state.steps = 0;
    forecast();
  }

  function step() {
    const u = stepFire.uniforms;
    u.uS.value = fire.read().texture; u.uWind.value.copy(state.wind); u.uSeed.value = (state.steps * 0.6180339) % 97; u.uRain.value = state.rain;
    if (state.spark) { u.uSpark.value.set(state.spark[0], state.spark[1], state.spark[2]); state.spark = null; } else u.uSpark.value.z = -1;
    pass(stepFire, fire.write()); fire.swap();
    state.steps++;
  }
  function stepH() {
    const u = stepHydro.uniforms;
    u.uS.value = hydro.read().texture; u.uFire.value = fire.read().texture; u.uRain.value = state.rain;
    pass(stepHydro, hydro.write()); hydro.swap();
  }
  function forecast() {
    initPred.uniforms.uF.value = fire.read().texture; pass(initPred, pred.write()); pred.swap();
    const u = stepPred.uniforms; u.uF.value = fire.read().texture; u.uWind.value.copy(state.wind); u.uRain.value = state.rain;
    for (let k = 0; k < state.predSteps; k++) { u.uP.value = pred.read().texture; pass(stepPred, pred.write()); pred.swap(); }
  }
  function spark(i, j, r = 1.5) { state.spark = [i, j, r]; }

  // read back a small summary for the HUD and aria-live (one 256x256 read is too slow per frame, so sample)
  const probe = new Float32Array(4 * 64 * 64), probeRT = new THREE.WebGLRenderTarget(64, 64, { type: THREE.FloatType, depthBuffer: false });
  const down = mat(`uniform sampler2D uF, uH; void main(){ ivec2 c = ivec2(gl_FragCoord.xy) * 4; float burning = 0., burnt = 0., chl = 0., load = 0.;
    for (int y = 0; y < 4; y++) for (int x = 0; x < 4; x++) { vec4 f = texelFetch(uF, c + ivec2(x, y), 0); vec4 h = texelFetch(uH, c + ivec2(x, y), 0);
      burning += f.g > 0. ? 1. : 0.; burnt += f.b > 0.5 ? 1. : 0.; chl += h.a; load += h.g; }
    o = vec4(burning, burnt, chl, load); }`, { uF: { value: null }, uH: { value: null } });
  function summary() {
    down.uniforms.uF.value = fire.read().texture; down.uniforms.uH.value = hydro.read().texture;
    pass(down, probeRT);
    try { renderer.readRenderTargetPixels(probeRT, 0, 0, 64, 64, probe); } catch { return null; }
    let burning = 0, burnt = 0, chl = 0, load = 0;
    for (let i = 0; i < probe.length; i += 4) { burning += probe[i]; burnt += probe[i + 1]; chl += probe[i + 2]; load += probe[i + 3]; }
    let lakeN = 0; for (let k = 0; k < N * N; k++) lakeN += world.lake[k];
    return { burning, burnt, bloom: Math.max(0, chl - 0.012 * lakeN) / Math.max(1, lakeN), load };
  }

  return {
    state, reset, step, stepH, forecast, spark, summary,
    tex: { terr: terrTex, aux: auxTex, fire: () => fire.read().texture, hydro: () => hydro.read().texture, pred: () => pred.read().texture },
    done() { renderer.setRenderTarget(null); },
  };
}

function hash01(k) { let h = Math.imul(k ^ 0x9e3779b9, 2654435761); h ^= h >>> 15; h = Math.imul(h, 2246822519); h ^= h >>> 13; return (h >>> 0) / 4294967295; }
