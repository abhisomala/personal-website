// Unified Spatial Engine: WebGL 3D relief heightfield + synchronized high-DPI Canvas2D vector overlay
// Automatically falls back to full Canvas2D hillshade + iso-contour rendering if WebGL is unavailable.
import { OS_STEPS } from './artifacts.js';

const GRID = 72; // heightfield mesh & contour resolution

class Spring {
  constructor(val = 0, k = 150, d = 22) {
    this.x = val;
    this.t = val;
    this.v = 0;
    this.k = k;
    this.d = d;
  }
  step(dt) {
    const a = this.k * (this.t - this.x) - this.d * this.v;
    this.v += a * dt;
    this.x += this.v * dt;
  }
  snap(val = this.t) {
    this.x = val;
    this.t = val;
    this.v = 0;
  }
  settled() {
    return Math.abs(this.t - this.x) < 1e-4 && Math.abs(this.v) < 1e-4;
  }
}

function mat4Perspective(fovRad, aspect, near, far) {
  const f = 1 / Math.tan(fovRad / 2);
  const nf = 1 / (near - far);
  return new Float32Array([
    f / aspect, 0, 0, 0,
    0, f, 0, 0,
    0, 0, (far + near) * nf, -1,
    0, 0, 2 * far * near * nf, 0,
  ]);
}

function mat4Mul(a, b) {
  const out = new Float32Array(16);
  for (let c = 0; c < 4; c++) {
    for (let r = 0; r < 4; r++) {
      out[c * 4 + r] =
        a[0 * 4 + r] * b[c * 4 + 0] +
        a[1 * 4 + r] * b[c * 4 + 1] +
        a[2 * 4 + r] * b[c * 4 + 2] +
        a[3 * 4 + r] * b[c * 4 + 3];
    }
  }
  return out;
}

function buildViewMatrix(yaw, pitch, zoom, panX, panY) {
  const dist = 2.35 / Math.max(0.45, zoom);
  const cy = Math.cos(yaw), sy = Math.sin(yaw);
  const cp = Math.cos(pitch), sp = Math.sin(pitch);

  // Camera sits at (0, 0, dist) rotated around target (panX, panY, 0)
  // World coordinates: u in [-1, 1] -> x, v in [-1, 1] -> -y (up on screen), z -> elevation
  // Rotation order: pitch around X, then yaw around Z
  const tx = panX;
  const ty = -panY;

  // Basis vectors for view matrix
  // Forward from camera to target in world space:
  const fx = sy * cp;
  const fy = cy * cp;
  const fz = -sp;

  // World up = (0, 0, 1)
  const rx = cy;
  const ry = -sy;
  const rz = 0;

  const ux = ry * fz - rz * fy;
  const uy = rz * fx - rx * fz;
  const uz = rx * fy - ry * fx;

  const cx = tx - fx * dist;
  const cyPos = ty - fy * dist;
  const cz = 0.05 - fz * dist;

  return new Float32Array([
    rx, ux, -fx, 0,
    ry, uy, -fy, 0,
    rz, uz, -fz, 0,
    -(rx * cx + ry * cyPos + rz * cz),
    -(ux * cx + uy * cyPos + uz * cz),
    -(-fx * cx + -fy * cyPos + -fz * cz),
    1,
  ]);
}

function projectPoint(mvp, x, y, z, width, height) {
  const cx = mvp[0] * x + mvp[4] * y + mvp[8] * z + mvp[12];
  const cy = mvp[1] * x + mvp[5] * y + mvp[9] * z + mvp[13];
  const cz = mvp[2] * x + mvp[6] * y + mvp[10] * z + mvp[14];
  const cw = mvp[3] * x + mvp[7] * y + mvp[11] * z + mvp[15];
  if (cw <= 0.001) return null;
  const nx = cx / cw;
  const ny = cy / cw;
  return {
    x: (nx * 0.5 + 0.5) * width,
    y: (0.5 - ny * 0.5) * height,
    depth: cz / cw,
  };
}

export function createSpatialEngine({
  glCanvas,
  hudCanvas,
  waypointsEl,
  semantic,
  artifacts,
  reduceMotion,
  onSelectPoint,
  onSelectArtifact,
  onEngineReady,
}) {
  const ctx = hudCanvas.getContext('2d');
  const points = semantic.points;
  const N = points.length;

  // Elevation grids
  const terrainSemantic = new Float32Array(GRID * GRID);
  const terrainCurrent = new Float32Array(GRID * GRID);
  const peakBoost = points.map(() => new Spring(0, 110, 18));

  // Camera springs
  const cam = {
    yaw: new Spring(0.24, 110, 20),
    pitch: new Spring(0.68, 110, 20),
    zoom: new Spring(1.05, 120, 21),
    panX: new Spring(0, 130, 22),
    panY: new Spring(0, 130, 22),
    morph: new Spring(0, 100, 20),
  };

  let activeArtifact = null; // null = Semantic Terrain, else project/role id
  let activeSearch = null;
  let hoveredPoint = -1;
  let selectedPoint = -1;
  let width = 800;
  let height = 600;
  let dpr = 1;
  let currentMVP = new Float32Array(16);

  // Create accessible cluster waypoint buttons
  const wpButtons = new Map();
  for (const wp of semantic.waypoints) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'waypoint-btn';
    btn.textContent = wp.label;
    btn.style.setProperty('--wp-color', wp.color);
    btn.dataset.wp = wp.id;
    btn.setAttribute('aria-pressed', 'false');
    btn.addEventListener('click', () => {
      onSelectArtifact(wp.id);
    });
    waypointsEl.appendChild(btn);
    wpButtons.set(wp.id, { btn, wp });
  }

  // ---------- Optional WebGL 1 Heightfield Renderer ----------
  let gl = null;
  let glProg = null;
  let glBuf = null;
  let glIdx = null;
  let glIdxCount = 0;
  let glTex = null;
  let glLoc = {};
  const glTexData = new Uint8Array(GRID * GRID * 4);

  function initWebGL() {
    try {
      gl = glCanvas.getContext('webgl', { antialias: true, alpha: true, premultipliedAlpha: false });
      if (!gl) return false;

      const vsSrc = `
        attribute vec2 aGrid;
        uniform sampler2D uHeightTex;
        uniform mat4 uMVP;
        uniform float uHeightScale;
        varying vec2 vUv;
        varying float vH;
        varying vec3 vNormal;

        float sampleH(vec2 uv) {
          vec4 t = texture2D(uHeightTex, clamp(uv, 0.0, 1.0));
          return t.r;
        }

        void main() {
          vUv = aGrid;
          float h = sampleH(aGrid);
          vH = h;
          float eps = 1.0 / ${GRID.toFixed(1)};
          float hx = sampleH(aGrid + vec2(eps, 0.0)) - sampleH(aGrid - vec2(eps, 0.0));
          float hy = sampleH(aGrid + vec2(0.0, eps)) - sampleH(aGrid - vec2(0.0, eps));
          vNormal = normalize(vec3(-hx * uHeightScale * 18.0, hy * uHeightScale * 18.0, 1.0));
          vec3 pos = vec3((aGrid.x - 0.5) * 2.0, (0.5 - aGrid.y) * 2.0, h * uHeightScale);
          gl_Position = uMVP * vec4(pos, 1.0);
        }
      `;

      const fsSrc = `
        precision mediump float;
        varying vec2 vUv;
        varying float vH;
        varying vec3 vNormal;
        uniform float uMode; // 0 = semantic, 1 = wildfire, 2 = algae, 3 = blueprint
        uniform float uTerrainAlpha;

        void main() {
          vec3 lightDir = normalize(vec3(-0.45, 0.55, 0.72));
          float diff = clamp(dot(normalize(vNormal), lightDir), 0.0, 1.0);
          float shade = 0.74 + 0.26 * diff;

          vec3 baseCol = mix(vec3(0.961, 0.965, 0.953), vec3(0.89, 0.87, 0.83), clamp(vH * 1.1, 0.0, 1.0));
          if (uMode > 0.5 && uMode < 1.5) {
            // Wildfire mineral + vegetation relief
            vec3 veg = vec3(0.306, 0.561, 0.227);
            vec3 soil = vec3(0.769, 0.678, 0.525);
            vec3 water = vec3(0.106, 0.227, 0.322);
            baseCol = vH < 0.055 ? water : mix(soil, veg, smoothstep(0.08, 0.55, vH));
            baseCol = mix(baseCol, vec3(0.95, 0.96, 0.94), 0.32);
          } else if (uMode > 1.5 && uMode < 2.5) {
            // Algae basin
            vec3 water = vec3(0.14, 0.29, 0.41);
            vec3 shore = vec3(0.91, 0.92, 0.89);
            baseCol = vH < 0.06 ? water : mix(shore, vec3(0.82, 0.85, 0.80), clamp(vH, 0.0, 1.0));
          } else if (uMode > 2.5) {
            baseCol = vec3(0.97, 0.975, 0.965);
          }

          vec3 col = baseCol * shade;

          // Subtle topographic contour lines
          float levels = uMode > 2.5 ? 0.0 : 12.0;
          if (levels > 0.0) {
            float f = fract(vH * levels);
            float line = smoothstep(0.0, 0.05, f) * (1.0 - smoothstep(0.93, 1.0, f));
            col = mix(vec3(0.549, 0.400, 0.251), col, 0.72 + 0.28 * line);
          }

          // Edge fade to mineral paper
          float edge = max(abs(vUv.x - 0.5), abs(vUv.y - 0.5)) * 2.0;
          float alpha = (1.0 - smoothstep(0.92, 1.0, edge)) * uTerrainAlpha;
          gl_FragColor = vec4(col, alpha * 0.92);
        }
      `;

      const compile = (type, src) => {
        const s = gl.createShader(type);
        gl.shaderSource(s, src);
        gl.compileShader(s);
        if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
          throw new Error(gl.getShaderInfoLog(s));
        }
        return s;
      };

      glProg = gl.createProgram();
      gl.attachShader(glProg, compile(gl.VERTEX_SHADER, vsSrc));
      gl.attachShader(glProg, compile(gl.FRAGMENT_SHADER, fsSrc));
      gl.linkProgram(glProg);
      if (!gl.getProgramParameter(glProg, gl.LINK_STATUS)) {
        throw new Error(gl.getProgramInfoLog(glProg));
      }

      const verts = new Float32Array(GRID * GRID * 2);
      for (let j = 0; j < GRID; j++) {
        for (let i = 0; i < GRID; i++) {
          const idx = (j * GRID + i) * 2;
          verts[idx] = i / (GRID - 1);
          verts[idx + 1] = j / (GRID - 1);
        }
      }

      const indices = [];
      for (let j = 0; j < GRID - 1; j++) {
        for (let i = 0; i < GRID - 1; i++) {
          const a = j * GRID + i;
          const b = a + 1;
          const c = a + GRID;
          const d = c + 1;
          indices.push(a, c, b, b, c, d);
        }
      }

      glBuf = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, glBuf);
      gl.bufferData(gl.ARRAY_BUFFER, verts, gl.STATIC_DRAW);

      glIdx = gl.createBuffer();
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, glIdx);
      gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(indices), gl.STATIC_DRAW);
      glIdxCount = indices.length;

      glTex = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, glTex);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);

      glLoc = {
        aGrid: gl.getAttribLocation(glProg, 'aGrid'),
        uHeightTex: gl.getUniformLocation(glProg, 'uHeightTex'),
        uMVP: gl.getUniformLocation(glProg, 'uMVP'),
        uHeightScale: gl.getUniformLocation(glProg, 'uHeightScale'),
        uMode: gl.getUniformLocation(glProg, 'uMode'),
        uTerrainAlpha: gl.getUniformLocation(glProg, 'uTerrainAlpha'),
      };

      return true;
    } catch {
      gl = null;
      return false;
    }
  }

  const hasWebGL = initWebGL();
  if (!hasWebGL) {
    document.body.classList.add('no-gl');
  }
  onEngineReady(hasWebGL);

  // ---------- Elevation Field Computation ----------
  function computeFields() {
    // 1. Semantic elevation field from real UMAP coordinates + query peakBoost
    for (let j = 0; j < GRID; j++) {
      const v = j / (GRID - 1);
      for (let i = 0; i < GRID; i++) {
        const u = i / (GRID - 1);
        let h = 0.04;
        for (let pIdx = 0; pIdx < N; pIdx++) {
          const p = points[pIdx];
          const dx = u - p.u;
          const dy = v - p.v;
          const d2 = dx * dx + dy * dy;
          if (d2 < 0.05) {
            const boost = 1 + peakBoost[pIdx].x * 2.1;
            h += Math.exp(-d2 / 0.0052) * 0.085 * boost;
          }
        }
        terrainSemantic[j * GRID + i] = Math.min(1.0, h);
      }
    }

    // 2. Blend toward active causal artifact terrain
    const m = cam.morph.x;
    for (let j = 0; j < GRID; j++) {
      for (let i = 0; i < GRID; i++) {
        const k = j * GRID + i;
        let targetH = terrainSemantic[k];
        if (activeArtifact === 'wildfire' || activeArtifact === 'algae') {
          const si = Math.min(artifacts.SIM_N - 1, Math.floor((i / (GRID - 1)) * (artifacts.SIM_N - 1)));
          const sj = Math.min(artifacts.SIM_N - 1, Math.floor((j / (GRID - 1)) * (artifacts.SIM_N - 1)));
          const sk = sj * artifacts.SIM_N + si;
          targetH = artifacts.lakeMask[sk] ? 0.02 : Math.min(1.0, artifacts.elev[sk] * 0.92);
        } else if (activeArtifact === 'opensight' || activeArtifact === 'stealth-edtech' || activeArtifact === 'vt-nlp') {
          targetH = 0.02;
        } else if (activeArtifact === 'comsail') {
          const u = i / (GRID - 1);
          const v = j / (GRID - 1);
          targetH = 0.14 + 0.12 * Math.sin(u * 14) * Math.cos(v * 14);
        }
        terrainCurrent[k] = terrainSemantic[k] * (1 - m) + targetH * m;
      }
    }
  }

  function sampleField(u, v) {
    const gx = Math.max(0, Math.min(GRID - 1.001, u * (GRID - 1)));
    const gy = Math.max(0, Math.min(GRID - 1.001, v * (GRID - 1)));
    const i = Math.floor(gx);
    const j = Math.floor(gy);
    const fx = gx - i;
    const fy = gy - j;
    const k = j * GRID + i;
    return (
      terrainCurrent[k] * (1 - fx) * (1 - fy) +
      terrainCurrent[k + 1] * fx * (1 - fy) +
      terrainCurrent[k + GRID] * (1 - fx) * fy +
      terrainCurrent[k + GRID + 1] * fx * fy
    );
  }

  // ---------- Resize ----------
  function resize() {
    const rect = hudCanvas.parentElement.getBoundingClientRect();
    width = Math.max(240, Math.round(rect.width));
    height = Math.max(240, Math.round(rect.height));
    dpr = Math.min(2, window.devicePixelRatio || 1);

    glCanvas.width = Math.round(width * dpr);
    glCanvas.height = Math.round(height * dpr);
    hudCanvas.width = Math.round(width * dpr);
    hudCanvas.height = Math.round(height * dpr);

    if (gl) gl.viewport(0, 0, glCanvas.width, glCanvas.height);
  }

  // ---------- Drawing Helpers ----------
  function drawMarker(shape, x, y, r, color, filled = true) {
    ctx.save();
    ctx.translate(x, y);
    ctx.fillStyle = color;
    ctx.strokeStyle = color;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    if (shape === 'circle') {
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      filled ? ctx.fill() : ctx.stroke();
    } else if (shape === 'ring') {
      ctx.arc(0, 0, r * 0.9, 0, Math.PI * 2);
      ctx.stroke();
    } else if (shape === 'square') {
      ctx.rect(-r * 0.85, -r * 0.85, r * 1.7, r * 1.7);
      ctx.fill();
    } else if (shape === 'diamond') {
      ctx.moveTo(0, -r * 1.15);
      ctx.lineTo(r * 1.15, 0);
      ctx.lineTo(0, r * 1.15);
      ctx.lineTo(-r * 1.15, 0);
      ctx.closePath();
      ctx.fill();
    } else if (shape === 'triangle') {
      ctx.moveTo(0, -r * 1.15);
      ctx.lineTo(r * 1.05, r * 0.85);
      ctx.lineTo(-r * 1.05, r * 0.85);
      ctx.closePath();
      ctx.fill();
    } else if (shape === 'tri-down') {
      ctx.moveTo(0, r * 1.15);
      ctx.lineTo(r * 1.05, -r * 0.85);
      ctx.lineTo(-r * 1.05, -r * 0.85);
      ctx.closePath();
      ctx.fill();
    } else if (shape === 'hex') {
      for (let k = 0; k < 6; k++) {
        const a = (k * Math.PI) / 3 - Math.PI / 6;
        const px = Math.cos(a) * r;
        const py = Math.sin(a) * r;
        k === 0 ? ctx.moveTo(px, py) : ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fill();
    } else if (shape === 'star') {
      for (let k = 0; k < 10; k++) {
        const a = (k * Math.PI) / 5 - Math.PI / 2;
        const rr = k % 2 === 0 ? r * 1.15 : r * 0.5;
        const px = Math.cos(a) * rr;
        const py = Math.sin(a) * rr;
        k === 0 ? ctx.moveTo(px, py) : ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fill();
    } else {
      ctx.moveTo(-r * 0.85, 0);
      ctx.lineTo(r * 0.85, 0);
      ctx.moveTo(0, -r * 0.85);
      ctx.lineTo(0, r * 0.85);
      ctx.stroke();
    }
    ctx.restore();
  }

  function renderCanvas2DFallbackTerrain(hScale) {
    // Draw projected contour quads when WebGL is unavailable
    ctx.save();
    const step = 3;
    for (let j = 0; j < GRID - step; j += step) {
      for (let i = 0; i < GRID - step; i += step) {
        const u = i / (GRID - 1);
        const v = j / (GRID - 1);
        const h = terrainCurrent[j * GRID + i];
        const p0 = projectPoint(currentMVP, (u - 0.5) * 2, (0.5 - v) * 2, h * hScale, width, height);
        const p1 = projectPoint(currentMVP, ((i + step) / (GRID - 1) - 0.5) * 2, (0.5 - v) * 2, terrainCurrent[j * GRID + i + step] * hScale, width, height);
        const p2 = projectPoint(currentMVP, (u - 0.5) * 2, (0.5 - (j + step) / (GRID - 1)) * 2, terrainCurrent[(j + step) * GRID + i] * hScale, width, height);
        if (!p0 || !p1 || !p2) continue;

        if (activeArtifact === 'wildfire' || activeArtifact === 'algae') {
          const si = Math.min(artifacts.SIM_N - 1, Math.floor(u * (artifacts.SIM_N - 1)));
          const sj = Math.min(artifacts.SIM_N - 1, Math.floor(v * (artifacts.SIM_N - 1)));
          const isLake = artifacts.lakeMask[sj * artifacts.SIM_N + si];
          ctx.fillStyle = isLake ? 'rgba(27, 58, 82, 0.72)' : `rgba(218, 214, 200, ${0.25 + h * 0.45})`;
        } else {
          ctx.fillStyle = `rgba(216, 208, 194, ${0.14 + h * 0.5})`;
        }
        ctx.beginPath();
        ctx.moveTo(p0.x, p0.y);
        ctx.lineTo(p1.x, p1.y);
        ctx.lineTo(p2.x, p2.y);
        ctx.closePath();
        ctx.fill();

        const lvl = Math.floor(h * 11);
        const lvl1 = Math.floor(terrainCurrent[j * GRID + i + step] * 11);
        if (lvl !== lvl1) {
          ctx.strokeStyle = 'rgba(140, 102, 64, 0.42)';
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.moveTo(p0.x, p0.y);
          ctx.lineTo(p1.x, p1.y);
          ctx.stroke();
        }
      }
    }
    ctx.restore();
  }

  function renderSemanticOverlay(hScale) {
    const fade = 1 - Math.min(1, cam.morph.x * 1.15);
    if (fade <= 0.02) return;

    ctx.save();
    ctx.globalAlpha = fade;

    // Geodesic neighbor arcs when a point is selected/hovered or top search match exists
    const focalIdx = hoveredPoint >= 0 ? hoveredPoint : selectedPoint >= 0 ? selectedPoint : activeSearch?.order?.[0] ?? -1;
    if (focalIdx >= 0) {
      const fp = points[focalIdx];
      const fh = sampleField(fp.u, fp.v) * hScale;
      const fProj = projectPoint(currentMVP, (fp.u - 0.5) * 2, (0.5 - fp.v) * 2, fh, width, height);
      const neighbors = semantic.neighborsOf(focalIdx, 4);

      if (fProj) {
        const tOffsets = [0.36, 0.50, 0.64, 0.44];
        const placedPills = [];
        neighbors.forEach((nb, nbIdx) => {
          const np = points[nb.i];
          const nh = sampleField(np.u, np.v) * hScale;
          const nProj = projectPoint(currentMVP, (np.u - 0.5) * 2, (0.5 - np.v) * 2, nh, width, height);
          const midU = (fp.u + np.u) * 0.5;
          const midV = (fp.v + np.v) * 0.5;
          const midH = Math.max(fh, nh) + 0.14;
          const mProj = projectPoint(currentMVP, (midU - 0.5) * 2, (0.5 - midV) * 2, midH, width, height);

          if (nProj && mProj) {
            ctx.beginPath();
            ctx.moveTo(fProj.x, fProj.y);
            ctx.quadraticCurveTo(mProj.x, mProj.y, nProj.x, nProj.y);
            ctx.strokeStyle = fp.group.color;
            ctx.lineWidth = 1.6;
            ctx.setLineDash([4, 3]);
            ctx.stroke();
            ctx.setLineDash([]);

            // Stagger score pill along the quadratic Bezier curve and skip if overlapping
            const t = tOffsets[nbIdx % tOffsets.length];
            const omt = 1 - t;
            const px = omt * omt * fProj.x + 2 * omt * t * mProj.x + t * t * nProj.x;
            const py = omt * omt * fProj.y + 2 * omt * t * mProj.y + t * t * nProj.y;

            const txt = nb.cos.toFixed(2);
            ctx.font = '500 10px "Martian Mono", monospace';
            const tw = ctx.measureText(txt).width;
            const box = { x: px - tw * 0.5 - 4, y: py - 8, w: tw + 8, h: 15 };
            const overlaps = placedPills.some(
              (b) => !(box.x + box.w + 4 < b.x || box.x > b.x + b.w + 4 || box.y + box.h + 3 < b.y || box.y > b.y + b.h + 3)
            );
            if (!overlaps) {
              placedPills.push(box);
              ctx.fillStyle = 'rgba(252, 252, 250, 0.92)';
              ctx.fillRect(box.x, box.y, box.w, box.h);
              ctx.strokeStyle = '#C2C8BD';
              ctx.lineWidth = 1;
              ctx.strokeRect(box.x, box.y, box.w, box.h);
              ctx.fillStyle = '#0F1922';
              ctx.fillText(txt, box.x + 4, box.y + 11);
            }
          }
        });
      }
    }

    // Draw all 82 semantic points projected onto the 3D relief
    const projected = [];
    for (let i = 0; i < N; i++) {
      const p = points[i];
      const h = sampleField(p.u, p.v) * hScale;
      const scr = projectPoint(currentMVP, (p.u - 0.5) * 2, (0.5 - p.v) * 2, h, width, height);
      if (scr) projected.push({ i, p, scr });
    }
    projected.sort((a, b) => b.scr.depth - a.scr.depth);

    for (const item of projected) {
      const { i, p, scr } = item;
      const boost = peakBoost[i].x;
      const isMatch = activeSearch && activeSearch.scores[i] > 0.25;
      const isFocus = i === hoveredPoint || i === selectedPoint;
      const radius = isFocus ? 6.5 : isMatch ? 5.2 : 3.8 + boost * 1.5;

      // Vertical stem when peak is elevated
      if (boost > 0.08) {
        const base = projectPoint(currentMVP, (p.u - 0.5) * 2, (0.5 - p.v) * 2, 0.04 * hScale, width, height);
        if (base) {
          ctx.beginPath();
          ctx.moveTo(base.x, base.y);
          ctx.lineTo(scr.x, scr.y);
          ctx.strokeStyle = p.group.color;
          ctx.globalAlpha = fade * 0.35;
          ctx.lineWidth = 1;
          ctx.stroke();
          ctx.globalAlpha = fade;
        }
      }

      drawMarker(p.group.mark, scr.x, scr.y, radius, p.group.color, true);

      if (isFocus || (activeSearch && activeSearch.order.indexOf(i) < 5)) {
        ctx.font = '600 11px "Public Sans", sans-serif';
        const label = p.short;
        const tw = ctx.measureText(label).width;
        ctx.fillStyle = 'rgba(252, 252, 250, 0.92)';
        ctx.fillRect(scr.x + 8, scr.y - 10, tw + 8, 17);
        ctx.strokeStyle = '#C2C8BD';
        ctx.lineWidth = 1;
        ctx.strokeRect(scr.x + 8, scr.y - 10, tw + 8, 17);
        ctx.fillStyle = '#0F1922';
        ctx.fillText(label, scr.x + 12, scr.y + 2);
      }

      p._sx = scr.x;
      p._sy = scr.y;
    }

    // Position accessible cluster waypoint buttons
    for (const { btn, wp } of wpButtons.values()) {
      if (activeArtifact) {
        btn.style.opacity = '0';
        btn.style.pointerEvents = 'none';
        btn.tabIndex = -1;
        continue;
      }
      const h = sampleField(wp.u, wp.v) * hScale + 0.04;
      const scr = projectPoint(currentMVP, (wp.u - 0.5) * 2, (0.5 - wp.v) * 2, h, width, height);
      if (!scr || scr.x < 24 || scr.x > width - 24 || scr.y < 24 || scr.y > height - 24) {
        btn.style.opacity = '0';
        btn.style.pointerEvents = 'none';
        btn.tabIndex = -1;
      } else {
        btn.style.opacity = String(fade.toFixed(2));
        btn.style.pointerEvents = 'auto';
        btn.tabIndex = 0;
        btn.style.transform = `translate3d(${Math.round(scr.x - 38)}px, ${Math.round(scr.y - 26)}px, 0)`;
      }
    }

    ctx.restore();
  }

  function renderWildfireOverlay(hScale) {
    const SIM_N = artifacts.SIM_N;
    const f = artifacts.fire;
    ctx.save();

    // Draw burn scar + active fire cells projected on terrain
    for (let j = 0; j < SIM_N; j++) {
      for (let i = 0; i < SIM_N; i++) {
        const k = j * SIM_N + i;
        const heat = f.heat[k];
        const burn = f.burn[k];
        if (heat < 0.06 && burn < 0.08) continue;

        const u = i / (SIM_N - 1);
        const v = j / (SIM_N - 1);
        const h = sampleField(u, v) * hScale + 0.01;
        const p = projectPoint(currentMVP, (u - 0.5) * 2, (0.5 - v) * 2, h, width, height);
        if (!p) continue;

        if (heat > 0.15) {
          ctx.fillStyle = `rgba(255, 106, 26, ${Math.min(0.95, 0.35 + heat * 0.6)})`;
          ctx.fillRect(p.x - 4, p.y - 4, 8, 8);
        } else if (burn > 0.08) {
          ctx.fillStyle = `rgba(138, 58, 44, ${Math.min(0.75, burn * 0.7)})`;
          ctx.fillRect(p.x - 3.5, p.y - 3.5, 7, 7);
        }
      }
    }

    // Huygens forecast contours (+1h, +2h, +3h)
    if (f.showForecast) {
      const thresholds = [1.0, 2.0, 3.0];
      const colors = ['#2B59C3', '#4A5864', '#0F1922'];
      thresholds.forEach((hr, tIdx) => {
        ctx.fillStyle = colors[tIdx];
        for (let j = 1; j < SIM_N - 1; j++) {
          for (let i = 1; i < SIM_N - 1; i++) {
            const k = j * SIM_N + i;
            const val = f.forecast[k];
            if (Math.abs(val - hr) < 0.18) {
              const u = i / (SIM_N - 1);
              const v = j / (SIM_N - 1);
              const h = sampleField(u, v) * hScale + 0.015;
              const p = projectPoint(currentMVP, (u - 0.5) * 2, (0.5 - v) * 2, h, width, height);
              if (p) ctx.fillRect(p.x - 1.5, p.y - 1.5, 3, 3);
            }
          }
        }
      });
    }

    // Wind indicator badge in top-right of canvas
    const cx = width - 58;
    const cy = 54;
    ctx.beginPath();
    ctx.arc(cx, cy, 28, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(252, 252, 250, 0.92)';
    ctx.fill();
    ctx.strokeStyle = '#BFC6B9';
    ctx.lineWidth = 1.2;
    ctx.stroke();

    const rad = (f.windDeg * Math.PI) / 180;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(cx + Math.cos(rad) * 20, cy + Math.sin(rad) * 20);
    ctx.strokeStyle = '#C2462E';
    ctx.lineWidth = 2.4;
    ctx.stroke();
    ctx.font = '500 10px "Martian Mono", monospace';
    ctx.fillStyle = '#0F1922';
    ctx.fillText(`WIND ${f.windDeg}°`, cx - 28, cy + 42);
    ctx.fillText(`T+${f.hours.toFixed(1)}h`, 18, 28);

    ctx.restore();
  }

  function renderAlgaeOverlay(hScale) {
    const SIM_N = artifacts.SIM_N;
    ctx.save();

    // MODIS 500 m pixel grid (~8x8 coarse sensor cells over the valley/lake)
    if (artifacts.state.algae.showModisGrid) {
      const coarse = 14;
      for (let cj = 0; cj < coarse; cj++) {
        for (let ci = 0; ci < coarse; ci++) {
          const u0 = ci / coarse;
          const v0 = cj / coarse;
          const u1 = (ci + 1) / coarse;
          const v1 = (cj + 1) / coarse;

          // Check how much of this 500m pixel is lake vs land
          let waterCount = 0;
          let total = 0;
          const s0x = Math.floor(u0 * SIM_N), s1x = Math.min(SIM_N - 1, Math.floor(u1 * SIM_N));
          const s0y = Math.floor(v0 * SIM_N), s1y = Math.min(SIM_N - 1, Math.floor(v1 * SIM_N));
          for (let sj = s0y; sj <= s1y; sj++) {
            for (let si = s0x; si <= s1x; si++) {
              total++;
              if (artifacts.lakeMask[sj * SIM_N + si]) waterCount++;
            }
          }
          const frac = total ? waterCount / total : 0;
          if (frac === 0) continue;

          const p0 = projectPoint(currentMVP, (u0 - 0.5) * 2, (0.5 - v0) * 2, 0.03 * hScale, width, height);
          const p1 = projectPoint(currentMVP, (u1 - 0.5) * 2, (0.5 - v0) * 2, 0.03 * hScale, width, height);
          const p2 = projectPoint(currentMVP, (u1 - 0.5) * 2, (0.5 - v1) * 2, 0.03 * hScale, width, height);
          const p3 = projectPoint(currentMVP, (u0 - 0.5) * 2, (0.5 - v1) * 2, 0.03 * hScale, width, height);
          if (!p0 || !p1 || !p2 || !p3) continue;

          ctx.beginPath();
          ctx.moveTo(p0.x, p0.y);
          ctx.lineTo(p1.x, p1.y);
          ctx.lineTo(p2.x, p2.y);
          ctx.lineTo(p3.x, p3.y);
          ctx.closePath();

          if (frac < 0.85) {
            // Mixed land + water pixel!
            ctx.fillStyle = 'rgba(194, 70, 46, 0.24)';
            ctx.fill();
            ctx.strokeStyle = 'rgba(194, 70, 46, 0.72)';
            ctx.lineWidth = 1.2;
            ctx.stroke();
          } else {
            ctx.fillStyle = 'rgba(62, 142, 87, 0.34)';
            ctx.fill();
            ctx.strokeStyle = 'rgba(62, 142, 87, 0.78)';
            ctx.lineWidth = 1.2;
            ctx.stroke();
          }
        }
      }
    }

    // Legend card in top-left
    ctx.fillStyle = 'rgba(252, 252, 250, 0.94)';
    ctx.fillRect(16, 16, 260, 56);
    ctx.strokeStyle = '#BFC6B9';
    ctx.strokeRect(16, 16, 260, 56);
    ctx.font = '600 11px "Public Sans", sans-serif';
    ctx.fillStyle = '#0F1922';
    ctx.fillText('MODIS 500 m pixels over narrow lake', 26, 35);
    ctx.font = '400 10.5px "Martian Mono", monospace';
    ctx.fillStyle = '#C2462E';
    ctx.fillText('Red cells: mixed land + water pixel', 26, 54);

    ctx.restore();
  }

  function renderOpenSightOverlay() {
    const step = OS_STEPS[artifacts.state.opensight.step];
    const padX = Math.max(28, width * 0.08);
    const boxW = width - padX * 2;
    const boxY = Math.max(32, height * 0.12);
    const boxH = Math.min(340, height - boxY * 2);

    ctx.save();
    ctx.globalAlpha = cam.morph.x;

    // Subtle blueprint grid
    ctx.strokeStyle = 'rgba(43, 89, 195, 0.10)';
    ctx.lineWidth = 1;
    for (let x = 24; x < width; x += 28) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, height);
      ctx.stroke();
    }
    for (let y = 24; y < height; y += 28) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(width, y);
      ctx.stroke();
    }

    // Pipeline stages across top
    const stages = [
      { title: '1. Speech in', sub: 'Deepgram STT' },
      { title: '2. Router', sub: 'Gemini 3.5 Flash' },
      { title: '3. Specialist Agent', sub: step.agent },
      { title: '4. Speech out', sub: 'Cloud TTS' },
    ];
    const nodeW = Math.min(155, (boxW - 45) / 4);
    const gap = (boxW - nodeW * 4) / 3;

    stages.forEach((st, idx) => {
      const nx = padX + idx * (nodeW + gap);
      const ny = boxY;
      const active = idx === step.stage || (idx < step.stage);
      ctx.fillStyle = idx === step.stage ? '#2B59C3' : '#FCFCFA';
      ctx.strokeStyle = active ? '#2B59C3' : '#BFC6B9';
      ctx.lineWidth = idx === step.stage ? 2 : 1.2;
      ctx.fillRect(nx, ny, nodeW, 64);
      ctx.strokeRect(nx, ny, nodeW, 64);

      ctx.font = '600 12px "Public Sans", sans-serif';
      ctx.fillStyle = idx === step.stage ? '#FCFCFA' : '#0F1922';
      ctx.fillText(st.title, nx + 10, ny + 26);
      ctx.font = '400 10.5px "Martian Mono", monospace';
      ctx.fillStyle = idx === step.stage ? '#E5ECFF' : '#4A5864';
      ctx.fillText(st.sub, nx + 10, ny + 46);

      if (idx < 3) {
        ctx.beginPath();
        ctx.moveTo(nx + nodeW, ny + 32);
        ctx.lineTo(nx + nodeW + gap, ny + 32);
        ctx.strokeStyle = '#2B59C3';
        ctx.lineWidth = 1.6;
        ctx.stroke();
      }
    });

    // 4 Specialist Agents Matrix
    const agents = ['RESEARCH', 'SHOPPING', 'CALENDAR', 'GENERAL'];
    const agY = boxY + 110;
    const agW = Math.min(145, (boxW - 36) / 4);
    const agGap = (boxW - agW * 4) / 3;

    agents.forEach((ag, idx) => {
      const ax = padX + idx * (agW + agGap);
      const isActive = ag === step.agent;
      ctx.fillStyle = isActive ? '#EAF0FC' : '#FCFCFA';
      ctx.strokeStyle = isActive ? '#2B59C3' : '#DCE0D8';
      ctx.lineWidth = isActive ? 2 : 1;
      ctx.fillRect(ax, agY, agW, 56);
      ctx.strokeRect(ax, agY, agW, 56);

      ctx.font = '600 11.5px "Martian Mono", monospace';
      ctx.fillStyle = isActive ? '#2B59C3' : '#4A5864';
      ctx.fillText(ag, ax + 12, agY + 32);
    });

    // Cross-agent memory arc from RESEARCH (0) -> SHOPPING (1)
    if (step.id >= 1) {
      const x0 = padX + agW * 0.5;
      const x1 = padX + (agW + agGap) + agW * 0.5;
      ctx.beginPath();
      ctx.moveTo(x0, agY + 56);
      ctx.quadraticCurveTo((x0 + x1) * 0.5, agY + 112, x1, agY + 56);
      ctx.strokeStyle = '#2B59C3';
      ctx.lineWidth = 2;
      ctx.setLineDash([5, 3]);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.font = '500 10.5px "Martian Mono", monospace';
      ctx.fillStyle = '#2B59C3';
      ctx.fillText('Cross-agent memory: "omega-3"', (x0 + x1) * 0.5 - 92, agY + 106);
    }

    // Speed comparison bars at bottom of OpenSight stage
    const barY = agY + 145;
    if (barY + 60 < height) {
      ctx.font = '500 11px "Martian Mono", monospace';
      ctx.fillStyle = '#0F1922';
      ctx.fillText('Amazon Omega-3 4-step task time:', padX, barY);

      ctx.fillStyle = '#DCE0D8';
      ctx.fillRect(padX, barY + 12, boxW * 0.85, 14);
      ctx.fillStyle = '#4A5864';
      ctx.fillRect(padX, barY + 12, boxW * 0.85, 14);
      ctx.fillText('NVDA Screen Reader (~10 min)', padX, barY + 40);

      ctx.fillStyle = '#2B59C3';
      ctx.fillRect(padX, barY + 50, boxW * 0.085, 14);
      ctx.fillText('OpenSight (< 60s, 20 of 20 testers)', padX + boxW * 0.095, barY + 61);
    }

    ctx.restore();
  }

  function renderComsailOverlay() {
    const blend = artifacts.state.comsail.blend; // 0 = 74x seam, 0.72 = 1.07x, 1 = zero seam (-15% acc)
    const size = Math.min(width, height) * 0.66;
    const x0 = (width - size) * 0.5;
    const y0 = (height - size) * 0.5;
    const half = size * 0.5;
    const gap = Math.max(0, (1 - blend) * 14);

    ctx.save();
    ctx.globalAlpha = cam.morph.x;

    // 4 quadrants representing 64^3 turbulence chunks
    const quads = [
      { ox: x0 - gap * 0.5, oy: y0 - gap * 0.5, phase: 0 },
      { ox: x0 + half + gap * 0.5, oy: y0 - gap * 0.5, phase: (1 - blend) * 2.1 },
      { ox: x0 - gap * 0.5, oy: y0 + half + gap * 0.5, phase: (1 - blend) * -1.7 },
      { ox: x0 + half + gap * 0.5, oy: y0 + half + gap * 0.5, phase: (1 - blend) * 1.4 },
    ];

    quads.forEach((q, qIdx) => {
      ctx.save();
      ctx.beginPath();
      ctx.rect(q.ox, q.oy, half, half);
      ctx.clip();

      ctx.fillStyle = '#FCFCFA';
      ctx.fillRect(q.ox, q.oy, half, half);

      // Draw vorticity contour lines across chunk
      const amp = blend > 0.88 ? 0.85 : 1.0; // zero-seam attenuates large-scale amplitude ~15%
      for (let r = 0; r < 6; r++) {
        ctx.beginPath();
        const baseY = q.oy + ((r + 0.5) / 6) * half;
        for (let sx = 0; sx <= half; sx += 6) {
          const gx = (qIdx % 2) * half + sx;
          const gy = baseY + Math.sin((gx * 0.032 + q.phase + r * 0.6)) * 14 * amp;
          sx === 0 ? ctx.moveTo(q.ox + sx, gy) : ctx.lineTo(q.ox + sx, gy);
        }
        ctx.strokeStyle = r % 2 === 0 ? '#7A4FB5' : '#2B59C3';
        ctx.lineWidth = 1.8;
        ctx.stroke();
      }

      ctx.strokeStyle = blend < 0.25 ? '#C2462E' : '#BFC6B9';
      ctx.lineWidth = blend < 0.25 ? 2 : 1;
      ctx.strokeRect(q.ox, q.oy, half, half);
      ctx.restore();
    });

    ctx.font = '500 11px "Martian Mono", monospace';
    ctx.fillStyle = '#0F1922';
    ctx.fillText('64³ CHUNK STITCHING SLICE', x0, y0 - 14);
    ctx.restore();
  }

  // ---------- Main Frame Loop ----------
  let rafId = 0;
  let lastTime = performance.now();
  let fireAccum = 0;

  function tick(now) {
    const dt = Math.min(0.033, Math.max(0.001, (now - lastTime) / 1000));
    lastTime = now;

    // Step camera & peak springs
    if (reduceMotion()) {
      Object.values(cam).forEach((s) => s.snap());
      peakBoost.forEach((s) => s.snap());
    } else {
      Object.values(cam).forEach((s) => s.step(dt));
      peakBoost.forEach((s) => s.step(dt));
    }

    // Step wildfire simulation smoothly when active (and not reduced-motion)
    if (activeArtifact === 'wildfire' && !reduceMotion()) {
      fireAccum += dt;
      if (fireAccum > 0.14) {
        fireAccum = 0;
        artifacts.stepFire(0.06);
      }
    }

    computeFields();

    const hScale = activeArtifact === 'wildfire' || activeArtifact === 'algae' ? 0.55 : 0.42;
    const aspect = width / (height || 1);
    const proj = mat4Perspective((42 * Math.PI) / 180, aspect, 0.1, 20);
    const view = buildViewMatrix(cam.yaw.x, cam.pitch.x, cam.zoom.x, cam.panX.x, cam.panY.x);
    currentMVP = mat4Mul(proj, view);

    // 1. WebGL Terrain Pass
    const isFlatArtifact = activeArtifact === 'opensight' || activeArtifact === 'comsail';
    const flatFade = isFlatArtifact ? Math.max(0, 1 - Math.max(0, (cam.morph.x - 0.25) / 0.6)) : 1.0;

    if (gl) {
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);

      if (!(isFlatArtifact && cam.morph.x > 0.85)) {
        gl.enable(gl.DEPTH_TEST);
        gl.enable(gl.BLEND);
        gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);

        for (let i = 0; i < GRID * GRID; i++) {
          const byte = Math.max(0, Math.min(255, Math.round(terrainCurrent[i] * 255)));
          const idx = i * 4;
          glTexData[idx] = byte;
          glTexData[idx + 1] = byte;
          glTexData[idx + 2] = byte;
          glTexData[idx + 3] = 255;
        }

        gl.useProgram(glProg);
        gl.bindTexture(gl.TEXTURE_2D, glTex);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, GRID, GRID, 0, gl.RGBA, gl.UNSIGNED_BYTE, glTexData);

        gl.bindBuffer(gl.ARRAY_BUFFER, glBuf);
        gl.enableVertexAttribArray(glLoc.aGrid);
        gl.vertexAttribPointer(glLoc.aGrid, 2, gl.FLOAT, false, 0, 0);
        gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, glIdx);

        const modeVal =
          activeArtifact === 'wildfire' ? 1.0 :
          activeArtifact === 'algae' ? 2.0 :
          isFlatArtifact ? 3.0 : 0.0;

        gl.uniform1i(glLoc.uHeightTex, 0);
        gl.uniformMatrix4fv(glLoc.uMVP, false, currentMVP);
        gl.uniform1f(glLoc.uHeightScale, hScale);
        gl.uniform1f(glLoc.uMode, modeVal);
        gl.uniform1f(glLoc.uTerrainAlpha, flatFade);

        gl.drawElements(gl.TRIANGLES, glIdxCount, gl.UNSIGNED_SHORT, 0);
      }
    }

    // 2. Canvas2D Vector & Artifact Pass
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, width, height);

    if (!gl && activeArtifact !== 'opensight' && activeArtifact !== 'comsail') {
      renderCanvas2DFallbackTerrain(hScale);
    }

    renderSemanticOverlay(hScale);

    if (cam.morph.x > 0.25) {
      if (activeArtifact === 'wildfire') renderWildfireOverlay(hScale);
      else if (activeArtifact === 'algae') renderAlgaeOverlay(hScale);
      else if (activeArtifact === 'opensight') renderOpenSightOverlay();
      else if (activeArtifact === 'comsail') renderComsailOverlay();
    }

    rafId = requestAnimationFrame(tick);
  }

  // ---------- Pointer / Drag / Click Interactions ----------
  let dragging = false;
  let dragStart = null;
  let moved = false;

  hudCanvas.addEventListener('pointerdown', (e) => {
    dragging = true;
    moved = false;
    dragStart = {
      x: e.clientX,
      y: e.clientY,
      yaw: cam.yaw.x,
      pitch: cam.pitch.x,
    };
    hudCanvas.setPointerCapture(e.pointerId);
  });

  hudCanvas.addEventListener('pointermove', (e) => {
    const rect = hudCanvas.getBoundingClientRect();
    const mx = e.clientX - rect.left;
    const my = e.clientY - rect.top;

    if (dragging && dragStart) {
      const dx = e.clientX - dragStart.x;
      const dy = e.clientY - dragStart.y;
      if (Math.hypot(dx, dy) > 4) moved = true;
      cam.yaw.t = Math.max(-1.2, Math.min(1.2, dragStart.yaw - dx * 0.0045));
      cam.pitch.t = Math.max(0.18, Math.min(1.25, dragStart.pitch + dy * 0.004));
      return;
    }

    if (!activeArtifact) {
      let best = -1;
      let bestD = 18;
      for (let i = 0; i < N; i++) {
        const p = points[i];
        if (p._sx == null) continue;
        const d = Math.hypot(mx - p._sx, my - p._sy);
        if (d < bestD) {
          bestD = d;
          best = i;
        }
      }
      hoveredPoint = best;
      hudCanvas.style.cursor = best >= 0 ? 'pointer' : 'grab';
    } else {
      hoveredPoint = -1;
      hudCanvas.style.cursor = activeArtifact === 'wildfire' ? 'crosshair' : 'grab';
    }
  });

  hudCanvas.addEventListener('pointerup', (e) => {
    if (!dragging) return;
    dragging = false;
    if (!moved) {
      const rect = hudCanvas.getBoundingClientRect();
      const mx = e.clientX - rect.left;
      const my = e.clientY - rect.top;

      if (activeArtifact === 'wildfire') {
        // Map click back to grid cell approximately via nearest projected cell
        const SIM_N = artifacts.SIM_N;
        let bestI = 20, bestJ = 20, bestD = Infinity;
        for (let j = 2; j < SIM_N - 2; j += 2) {
          for (let i = 2; i < SIM_N - 2; i += 2) {
            const u = i / (SIM_N - 1);
            const v = j / (SIM_N - 1);
            const scr = projectPoint(currentMVP, (u - 0.5) * 2, (0.5 - v) * 2, 0.25, width, height);
            if (!scr) continue;
            const d = Math.hypot(mx - scr.x, my - scr.y);
            if (d < bestD) {
              bestD = d;
              bestI = i;
              bestJ = j;
            }
          }
        }
        artifacts.igniteAt(bestI, bestJ);
      } else if (!activeArtifact && hoveredPoint >= 0) {
        selectedPoint = hoveredPoint;
        onSelectPoint(points[hoveredPoint]);
      }
    }
  });

  hudCanvas.addEventListener('wheel', (e) => {
    e.preventDefault();
    cam.zoom.t = Math.max(0.7, Math.min(2.2, cam.zoom.t - e.deltaY * 0.001));
  }, { passive: false });

  // ---------- Public Controls ----------
  function setSearch(searchResult) {
    activeSearch = searchResult;
    for (let i = 0; i < N; i++) {
      if (!searchResult) {
        peakBoost[i].t = 0;
      } else {
        const s = searchResult.scores[i];
        peakBoost[i].t = s > 0.22 ? Math.min(1.5, (s - 0.15) * 2.1) : 0;
      }
    }
  }

  function focusArtifact(artifactId) {
    activeArtifact = artifactId || null;
    for (const { btn, wp } of wpButtons.values()) {
      btn.setAttribute('aria-pressed', String(wp.id === activeArtifact));
    }

    if (!activeArtifact) {
      cam.morph.t = 0;
      cam.yaw.t = 0.24;
      cam.pitch.t = 0.68;
      cam.zoom.t = 1.05;
      cam.panX.t = 0;
      cam.panY.t = 0;
      return;
    }

    if (activeArtifact === 'wildfire') {
      cam.morph.t = 1;
      cam.yaw.t = 0.35;
      cam.pitch.t = 0.72;
      cam.zoom.t = 1.15;
      cam.panX.t = 0;
      cam.panY.t = 0;
    } else if (activeArtifact === 'algae') {
      cam.morph.t = 1;
      cam.yaw.t = 0.0;
      cam.pitch.t = 0.28;
      cam.zoom.t = 1.2;
      cam.panX.t = 0.18;
      cam.panY.t = -0.04;
    } else if (activeArtifact === 'opensight' || activeArtifact === 'comsail') {
      cam.morph.t = 1;
      cam.yaw.t = 0;
      cam.pitch.t = 0.18;
      cam.zoom.t = 1.0;
      cam.panX.t = 0;
      cam.panY.t = 0;
    } else {
      // Focus semantic neighborhood of that role/project
      const wp = semantic.waypoints.find((w) => w.id === activeArtifact);
      cam.morph.t = 0;
      if (wp) {
        cam.panX.t = (wp.u - 0.5) * 1.4;
        cam.panY.t = (wp.v - 0.5) * 1.4;
        cam.zoom.t = 1.45;
        cam.pitch.t = 0.55;
      }
      for (let i = 0; i < N; i++) {
        const p = points[i];
        const match = p.proj === activeArtifact || p.exp === activeArtifact || (activeArtifact === 'stem-c' && p.g === 'impact');
        peakBoost[i].t = match ? 1.1 : 0;
      }
    }
  }

  let resizeObs = null;

  function start() {
    resize();
    window.addEventListener('resize', resize);
    if (typeof ResizeObserver !== 'undefined' && hudCanvas.parentElement) {
      resizeObs = new ResizeObserver(() => resize());
      resizeObs.observe(hudCanvas.parentElement);
    }
    rafId = requestAnimationFrame(tick);
  }

  function destroy() {
    cancelAnimationFrame(rafId);
    window.removeEventListener('resize', resize);
    resizeObs?.disconnect();
  }

  return {
    start,
    destroy,
    resize,
    setSearch,
    focusArtifact,
    hasWebGL: () => hasWebGL,
  };
}
