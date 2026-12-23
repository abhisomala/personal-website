// Raw WebGL2 relief renderer.
// Pass 1 rasterises paper (sheet z, curl) and relief primitives (Braille dots, raised lines, textured areas)
// into one height buffer at screen resolution. Pass 2 lights that height field with a point lamp:
// normals by finite differences, soft shadows by marching toward the lamp, paper fibre micro-normals,
// and a glossy varnish layer that only shows when the lamp is high.

export const HS = 16;   // height channel scale (CSS px)
export const ZS = 64;   // sheet z scale (CSS px)
export const IDS = 16;  // id scale
export const PRIM_FLOATS = 12;
// primitive types
export const DOT = 0, SEG = 1, BOX = 2;
// box fills (BANA-style textures)
export const PLATEAU = 0, STIPPLE = 1, LINES = 2, GRID = 3, OUTLINE = 4;

const VS_PAPER = `#version 300 es
in vec2 aUV;
uniform vec2 uView; uniform vec4 uRect; uniform vec4 uCurl; // amt, lift, axis(0 x,1 y), sign
out float vZ;
void main(){
  vec2 p = uRect.xy + aUV * uRect.zw;
  float u = uCurl.z < .5 ? aUV.x * uRect.z : aUV.y * uRect.w;     // distance from leading edge
  float v = uCurl.z < .5 ? aUV.y : aUV.x;                          // across the edge, for a corner bias
  if (uCurl.w < 0.) u = (uCurl.z < .5 ? uRect.z : uRect.w) - u;
  float bend = exp(-u / 150.) * (0.45 + 0.55 * v * v);
  vZ = uCurl.y + uCurl.x * bend;
  gl_Position = vec4(p.x / uView.x * 2. - 1., 1. - p.y / uView.y * 2., 0., 1.);
}`;
const FS_PAPER = `#version 300 es
precision highp float;
in float vZ; uniform float uId; out vec4 o;
void main(){ o = vec4(0., 0., vZ / ${ZS}., (uId + 1.) / ${IDS}.); }`;

const VS_RELIEF = `#version 300 es
in vec2 aCorner; in vec4 iA; in vec4 iB; in vec4 iC;
uniform vec2 uView; uniform vec2 uOrigin;
out vec2 vP; flat out vec4 vA; flat out vec4 vB; flat out vec4 vC;
void main(){
  vec2 lo, hi; int t = int(iB.x);
  if (t == 0) { lo = iA.xy - iA.z; hi = iA.xy + iA.z; }
  else if (t == 1) { lo = min(iA.xy, iA.zw) - iB.w; hi = max(iA.xy, iA.zw) + iB.w; }
  else { lo = iA.xy - iA.zw - 1.; hi = iA.xy + iA.zw + 1.; }
  lo -= 1.5; hi += 1.5;
  vec2 p = mix(lo, hi, aCorner);
  vP = p; vA = iA; vB = iB; vC = iC;
  vec2 s = p + uOrigin;
  gl_Position = vec4(s.x / uView.x * 2. - 1., 1. - s.y / uView.y * 2., 0., 1.);
}`;
const FS_RELIEF = `#version 300 es
precision highp float;
in vec2 vP; flat in vec4 vA; flat in vec4 vB; flat in vec4 vC;
uniform vec4 uClip; uniform vec2 uOrigin; out vec4 o;
float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float dome(float r){ r = clamp(r, 0., 1.); float q = 1. - r * r; return q * sqrt(q); } // (1-r^2)^1.5: round top, soft skirt like pressed paper
float sdBox(vec2 p, vec2 b, float r){ vec2 q = abs(p) - b + r; return length(max(q, 0.)) + min(max(q.x, q.y), 0.) - r; }
void main(){
  vec2 s = vP + uOrigin;
  if (s.x < uClip.x || s.y < uClip.y || s.x > uClip.z || s.y > uClip.w) discard;
  int t = int(vB.x); float H = vB.y; float h = 0.;
  if (t == 0) {
    h = H * dome(length(vP - vA.xy) / vA.z);
  } else if (t == 1) {
    vec2 a = vA.xy, b = vA.zw, pa = vP - a, ba = b - a;
    float L = max(length(ba), 1e-3);
    float k = clamp(dot(pa, ba) / (L * L), 0., 1.);
    float d = length(pa - ba * k) / vB.w;
    h = H * dome(d);
    if (vC.x > 0.) { float sp = fract(k * L / vC.x); h *= smoothstep(vC.y, vC.y - .08, sp) * smoothstep(0., .06, sp); }
  } else {
    vec2 q = vP - vA.xy; float r = vB.w; float fill = vC.x; float sp = max(vC.y, 2.);
    float sd = sdBox(q, vA.zw, r);
    float inside = smoothstep(.8, -1.6, sd);
    if (fill < .5) h = H * smoothstep(.5, -2.5, sd);
    else if (fill < 1.5) {
      // stipple: jittered dots on a staggered grid
      vec2 g = vP / sp; g.x += .5 * mod(floor(g.y), 2.);
      vec2 c = floor(g); vec2 f = fract(g) - .5;
      vec2 j = (vec2(hash(c), hash(c + 7.3)) - .5) * .28;
      h = H * dome(length(f - j) / .3) * inside;
    } else if (fill < 2.5) {
      float w = (vP.x + vP.y) * .7071 / sp; float f = abs(fract(w) - .5) * 2.;
      h = H * dome(f / .36) * inside;
    } else if (fill < 3.5) {
      vec2 f = abs(fract(vP / sp) - .5) * 2.;
      h = H * max(dome(f.x / .2), dome(f.y / .2)) * inside;
    } else {
      float ow = vC.z; float d = abs(sd + ow) / ow;
      h = H * dome(d);
    }
  }
  if (h <= 0.002) discard;
  o = vB.z < .5 ? vec4(h / ${HS}., 0., 0., 0.) : vec4(0., h / ${HS}., 0., 0.);
}`;

const VS_FULL = `#version 300 es
const vec2 P[3] = vec2[3](vec2(-1., -1.), vec2(3., -1.), vec2(-1., 3.));
void main(){ gl_Position = vec4(P[gl_VertexID], 0., 1.); }`;

const FS_LIGHT = `#version 300 es
precision highp float;
uniform sampler2D uH; uniform sampler2D uN;
uniform vec2 uRes; uniform float uScale; uniform vec3 uLamp; uniform float uPower;
uniform vec2 uSheet[${IDS}];
uniform float uVarnish;
out vec4 o;
vec4 tex(vec2 css){ vec2 q = css * uScale / uRes; return texture(uH, vec2(q.x, 1. - q.y)); }
float hgt(vec4 t){ return t.r * ${HS}. + t.g * ${HS}. * .1 + t.b * ${ZS}.; } // varnish is a thin coat: almost no relief
float H(vec2 css){ return hgt(tex(css)); }
vec3 toLin(vec3 c){ return pow(c, vec3(2.2)); }
void main(){
  vec2 frag = vec2(gl_FragCoord.x, uRes.y - gl_FragCoord.y);
  vec2 p = frag / uScale;                         // CSS px, y down
  vec4 t0 = tex(p);
  float h0 = hgt(t0);
  float id = floor(t0.a * ${IDS}. + .5) - 1.;
  bool paper = id >= 0.;
  vec2 local = p - (paper ? uSheet[int(id)] : vec2(0.));

  // normal from the height field (1 device px apart)
  float e = 1. / uScale;
  float hx = H(p + vec2(e, 0.)) - H(p - vec2(e, 0.));
  float hy = H(p + vec2(0., e)) - H(p - vec2(0., e));
  vec3 N = normalize(vec3(-hx / (2. * e), -hy / (2. * e), 1.));
  // paper fibre and desk grain: tileable micro-normal
  vec4 nz = texture(uN, local / (paper ? 300. : 520.));
  vec4 nz2 = texture(uN, local / 97. + .37);
  vec2 micro = (nz.gb - .5) * (paper ? .22 : .5) + (nz2.gb - .5) * (paper ? .12 : .1);
  float coat = paper ? clamp(t0.g * ${HS}. * 2.5, 0., 1.) : 0.;
  N = normalize(N + vec3(micro * (1. - coat), 0.));      // varnish fills the fibres, so the coat is smooth

  // lamp (y down screen space, z up)
  vec3 Lv = uLamp - vec3(p, h0);
  float d2 = dot(Lv.xy, Lv.xy);
  vec3 l = normalize(Lv);
  float specI = uPower / (1. + d2 / (460. * 460.));
  float lampI = uPower / (1. + (d2 + Lv.z * Lv.z * .55) / (460. * 460.)); // a raised lamp is farther away, so the paper dims
  float diff = max(dot(N, l), 0.);

  // soft shadow: march the height field toward the lamp
  float vis = 1.;
  float lxy = max(length(Lv.xy), 1e-3);
  vec2 dir = Lv.xy / lxy; float tanE = Lv.z / lxy;
  float tt = .7;
  for (int i = 0; i < 18; i++) {
    if (tt > lxy) break;
    float hs = H(p + dir * tt);
    float ray = h0 + tt * tanE;
    vis = min(vis, (ray - hs) / (tt * .07 + .3));   // penumbra widens with distance from the occluder (lamp has size)
    tt *= 1.36;
  }
  vis = clamp(vis, 0., 1.);
  vis *= smoothstep(-.02, .1, dot(N, l));          // attached shadow on the far side of a dot

  // cavity: darker at the foot of a dot and along sheet edges on the desk
  float r = 2.5;
  float hAvg = (H(p + vec2(r, 0.)) + H(p - vec2(r, 0.)) + H(p + vec2(0., r)) + H(p - vec2(0., r))) * .25;
  float cav = clamp((hAvg - h0) * .35, 0., .35);
  float R2 = 9.;
  float zAvg = (tex(p + vec2(R2, 0.)).b + tex(p - vec2(R2, 0.)).b + tex(p + vec2(0., R2)).b + tex(p - vec2(0., R2)).b) * .25 * ${ZS}.;
  float edgeAO = clamp((zAvg - t0.b * ${ZS}.) * .7, 0., .4);

  vec3 alb; float amb; vec3 spec = vec3(0.);
  vec3 H2 = normalize(l + vec3(0., 0., 1.));
  if (paper) {
    float mott = .965 + .07 * nz.r + .02 * (nz2.r - .5);
    alb = toLin(vec3(.933, .941, .933)) * mott;
    amb = .78;
    float gloss = clamp(t0.g * ${HS}. * 2.5, 0., 1.) * uVarnish;
    alb *= 1. - .02 * gloss;
    float nh = max(dot(N, H2), 0.);
    spec = vec3(.97, .99, 1.) * gloss * (pow(nh, 46.) * 1.3 + pow(nh, 6.) * .3) * specI / uPower
         + vec3(.035) * pow(max(dot(N, H2), 0.), 10.) * lampI;
  } else {
    float grain = .9 + .2 * nz.r;
    alb = toLin(vec3(.58, .61, .615)) * grain;
    amb = .30;
  }
  float shade = (1. - vis) * clamp(lampI * 1.6, 0., 1.);
  vec3 ambC = amb * vec3(.97, .99, 1.) * mix(vec3(1.), vec3(.44, .50, .55), shade * .92) * (.48 + .52 * N.z);
  vec3 lampC = vec3(1., .985, .955) * lampI * diff * vis * (paper ? 1.25 : 1.55);
  vec3 c = alb * (ambC * (1. - cav) * (1. - edgeAO) + lampC) + spec;
  // soft shoulder so the lamp pool rolls into white instead of clipping
  vec3 kn = max(c - .8, 0.); c = min(c, vec3(.8)) + kn / (1. + kn / .2);
  c = min(c, vec3(1.0));
  c = pow(c, vec3(1. / 2.2));
  c += (nz2.a - .5) / 255.;                        // dither against banding in the lamp gradient
  o = vec4(c, 1.);
}`;

function compile(gl, type, src) {
  const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s);
  if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s) + '\n' + src.split('\n').map((l, i) => `${i + 1}: ${l}`).join('\n'));
  return s;
}
function program(gl, vs, fs, attribs = {}) {
  const p = gl.createProgram();
  gl.attachShader(p, compile(gl, gl.VERTEX_SHADER, vs)); gl.attachShader(p, compile(gl, gl.FRAGMENT_SHADER, fs));
  for (const [name, loc] of Object.entries(attribs)) gl.bindAttribLocation(p, loc, name);
  gl.linkProgram(p);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
  const u = {}; const n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
  for (let i = 0; i < n; i++) { const name = gl.getActiveUniform(p, i).name.replace('[0]', ''); u[name] = gl.getUniformLocation(p, name); }
  return { p, u };
}

// Tileable noise: R mottle, GB fibre normal, A dither. Fibres are short random strokes, wrapped at the edges.
function makeNoise(size = 256) {
  const c = document.createElement('canvas'); c.width = c.height = size;
  const x = c.getContext('2d');
  x.fillStyle = '#808080'; x.fillRect(0, 0, size, size);
  let seed = 7; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  x.lineCap = 'round';
  for (let i = 0; i < 1400; i++) {
    const px = rnd() * size, py = rnd() * size, a = rnd() * Math.PI, len = 6 + rnd() * 26, bend = (rnd() - .5) * .6;
    x.strokeStyle = rnd() < .5 ? `rgba(255,255,255,${.05 + rnd() * .12})` : `rgba(0,0,0,${.04 + rnd() * .09})`;
    x.lineWidth = .6 + rnd() * 1.3;
    for (const ox of [-size, 0, size]) for (const oy of [-size, 0, size]) {
      x.beginPath(); x.moveTo(px + ox, py + oy);
      x.quadraticCurveTo(px + ox + Math.cos(a + bend) * len * .5, py + oy + Math.sin(a + bend) * len * .5, px + ox + Math.cos(a) * len, py + oy + Math.sin(a) * len);
      x.stroke();
    }
  }
  const fib = x.getImageData(0, 0, size, size).data;
  // mottle: a few octaves of wrapped value noise
  const grid = (n) => { const g = new Float32Array(n * n); for (let i = 0; i < g.length; i++) g[i] = rnd(); return g; };
  const octaves = [[8, .5], [16, .3], [32, .2]].map(([n, w]) => ({ n, w, g: grid(n) }));
  const sm = (t) => t * t * (3 - 2 * t);
  const out = new Uint8Array(size * size * 4);
  const fh = (i, j) => fib[(((j + size) % size) * size + ((i + size) % size)) * 4] / 255;
  for (let j = 0; j < size; j++) for (let i = 0; i < size; i++) {
    let m = 0;
    for (const o of octaves) {
      const u = i / size * o.n, v = j / size * o.n, i0 = Math.floor(u), j0 = Math.floor(v), fu = sm(u - i0), fv = sm(v - j0);
      const at = (a, b) => o.g[((b % o.n) * o.n) + (a % o.n)];
      m += o.w * ((at(i0, j0) * (1 - fu) + at(i0 + 1, j0) * fu) * (1 - fv) + (at(i0, j0 + 1) * (1 - fu) + at(i0 + 1, j0 + 1) * fu) * fv);
    }
    const nx = (fh(i - 1, j) - fh(i + 1, j)) * 3, ny = (fh(i, j - 1) - fh(i, j + 1)) * 3;
    const k = (j * size + i) * 4;
    out[k] = m * 255; out[k + 1] = Math.max(0, Math.min(255, 128 + nx * 127)); out[k + 2] = Math.max(0, Math.min(255, 128 + ny * 127)); out[k + 3] = rnd() * 255;
  }
  return { size, data: out };
}

export function createRenderer(canvas) {
  const gl = canvas.getContext('webgl2', { antialias: false, alpha: false, depth: false, stencil: false, powerPreference: 'high-performance' });
  if (!gl) return null;
  const floatRT = !!gl.getExtension('EXT_color_buffer_float');
  const paper = program(gl, VS_PAPER, FS_PAPER, { aUV: 0 });
  const relief = program(gl, VS_RELIEF, FS_RELIEF, { aCorner: 0, iA: 1, iB: 2, iC: 3 });
  const light = program(gl, VS_FULL, FS_LIGHT);

  // paper grid mesh (so the curl bends smoothly)
  const GX = 48, GY = 24; const verts = []; const idx = [];
  for (let j = 0; j <= GY; j++) for (let i = 0; i <= GX; i++) verts.push(i / GX, j / GY);
  for (let j = 0; j < GY; j++) for (let i = 0; i < GX; i++) { const a = j * (GX + 1) + i, b = a + 1, c = a + GX + 1, d = c + 1; idx.push(a, b, c, b, d, c); }
  const paperVAO = gl.createVertexArray(); gl.bindVertexArray(paperVAO);
  const vb = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, vb); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(verts), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  const ib = gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(idx), gl.STATIC_DRAW);
  const paperCount = idx.length;
  gl.bindVertexArray(null);

  const quad = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, quad); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), gl.STATIC_DRAW);

  // a primitive batch = VAO + instance buffer
  function batch() {
    const vao = gl.createVertexArray(); const buf = gl.createBuffer();
    gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, quad); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    for (let k = 0; k < 3; k++) { gl.enableVertexAttribArray(1 + k); gl.vertexAttribPointer(1 + k, 4, gl.FLOAT, false, PRIM_FLOATS * 4, k * 16); gl.vertexAttribDivisor(1 + k, 1); }
    gl.bindVertexArray(null);
    const b = { vao, buf, count: 0, cap: 0,
      set(arr) {
        gl.bindBuffer(gl.ARRAY_BUFFER, buf);
        if (arr.length > b.cap) { gl.bufferData(gl.ARRAY_BUFFER, arr, gl.DYNAMIC_DRAW); b.cap = arr.length; } else gl.bufferSubData(gl.ARRAY_BUFFER, 0, arr);
        b.count = arr.length / PRIM_FLOATS;
      } };
    return b;
  }

  // noise texture
  const nz = makeNoise();
  const noiseTex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, noiseTex);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, nz.size, nz.size, 0, gl.RGBA, gl.UNSIGNED_BYTE, nz.data);
  gl.generateMipmap(gl.TEXTURE_2D);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.REPEAT);

  let rt = null, W = 0, Hh = 0;
  function resize(w, h) {
    if (w === W && h === Hh) return; W = w; Hh = h;
    canvas.width = w; canvas.height = h;
    if (rt) { gl.deleteTexture(rt.tex); gl.deleteFramebuffer(rt.fb); }
    const tex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texImage2D(gl.TEXTURE_2D, 0, floatRT ? gl.RGBA16F : gl.RGBA8, w, h, 0, gl.RGBA, floatRT ? gl.HALF_FLOAT : gl.UNSIGNED_BYTE, null);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    const fb = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
    rt = { tex, fb };
  }

  const sheetUniform = new Float32Array(IDS * 2);
  // scene: { view:[vw,vh], scale, lamp:[x,y,z], power, varnish, layers:[{ id, rect:[x,y,w,h], curl:[amt,lift,axis,sign], origin:[x,y], clip:[x0,y0,x1,y1], batches:[batch] }] }
  function render(scene) {
    const [vw, vh] = scene.view;
    gl.bindFramebuffer(gl.FRAMEBUFFER, rt.fb);
    gl.viewport(0, 0, W, Hh);
    gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
    sheetUniform.fill(0);
    for (const L of scene.layers) {
      if (L.paperOrigin) { sheetUniform[L.id * 2] = L.paperOrigin[0]; sheetUniform[L.id * 2 + 1] = L.paperOrigin[1]; }
      if (L.rect) {
        gl.disable(gl.BLEND);
        gl.useProgram(paper.p);
        gl.uniform2f(paper.u.uView, vw, vh); gl.uniform4fv(paper.u.uRect, L.rect); gl.uniform4fv(paper.u.uCurl, L.curl); gl.uniform1f(paper.u.uId, L.id);
        gl.bindVertexArray(paperVAO); gl.drawElements(gl.TRIANGLES, paperCount, gl.UNSIGNED_SHORT, 0);
      }
      if (!L.batches?.length) continue;
      gl.enable(gl.BLEND); gl.blendEquation(gl.MAX);
      gl.useProgram(relief.p);
      gl.uniform2f(relief.u.uView, vw, vh); gl.uniform2fv(relief.u.uOrigin, L.origin); gl.uniform4fv(relief.u.uClip, L.clip);
      for (const b of L.batches) { if (!b.count) continue; gl.bindVertexArray(b.vao); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, b.count); }
    }
    gl.disable(gl.BLEND);
    gl.bindVertexArray(null);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, W, Hh);
    gl.useProgram(light.p);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, rt.tex); gl.uniform1i(light.u.uH, 0);
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, noiseTex); gl.uniform1i(light.u.uN, 1);
    gl.uniform2f(light.u.uRes, W, Hh); gl.uniform1f(light.u.uScale, scene.scale);
    gl.uniform3fv(light.u.uLamp, scene.lamp); gl.uniform1f(light.u.uPower, scene.power); gl.uniform1f(light.u.uVarnish, scene.varnish);
    gl.uniform2fv(light.u.uSheet, sheetUniform);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }

  return { gl, batch, resize, render, floatRT, lost: () => gl.isContextLost() };
}
