// Living Semantic Manifold canvas, UMAP coordinate system, non-overlapping cluster pills,
// damped-spring camera framing, similarity ripple, and k-NN geodesic arcs.
import { mulberry32 } from '../nearest/corpus.js';
import { groupTextColor } from './engine.js';

const UMAP_URL = 'https://cdn.jsdelivr.net/npm/umap-js@1.4.0/+esm';

const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const smooth = (a, b, x) => {
  const t = clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};

const spring = (s, K, D, dt) => {
  s.v += (K * (s.t - s.x) - D * s.v) * dt;
  s.x += s.v * dt;
};
const settled = (s, eps = 0.03) => Math.abs(s.t - s.x) < eps && Math.abs(s.v) < eps;
const snap = (s, t = s.t) => {
  s.x = s.t = t;
  s.v = 0;
};

const hexToRgba = (hex, a) => {
  const r = parseInt(hex.slice(1, 3), 16);
  const g = parseInt(hex.slice(3, 5), 16);
  const b = parseInt(hex.slice(5, 7), 16);
  return `rgba(${r},${g},${b},${a})`;
};

function convexHull(pts) {
  if (pts.length < 3) return pts;
  const sorted = [...pts].sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const cross = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const lo = [];
  const up = [];
  for (const p of sorted) {
    while (lo.length >= 2 && cross(lo[lo.length - 2], lo[lo.length - 1], p) <= 0) lo.pop();
    lo.push(p);
  }
  for (let i = sorted.length - 1; i >= 0; i--) {
    const p = sorted[i];
    while (up.length >= 2 && cross(up[up.length - 2], up[up.length - 1], p) <= 0) up.pop();
    up.push(p);
  }
  return lo.slice(0, -1).concat(up.slice(0, -1));
}

function drawMark(ctx, mark, x, y, r, color, strokeOnly = false) {
  ctx.save();
  ctx.translate(x, y);
  ctx.fillStyle = color;
  ctx.strokeStyle = color;
  ctx.lineWidth = Math.max(1.4, r * 0.34);

  switch (mark) {
    case 'circle':
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      if (strokeOnly) ctx.stroke();
      else ctx.fill();
      break;
    case 'ring':
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.92, 0, Math.PI * 2);
      ctx.stroke();
      break;
    case 'triangle':
      ctx.beginPath();
      ctx.moveTo(0, -r * 1.15);
      ctx.lineTo(r * 1.05, r * 0.78);
      ctx.lineTo(-r * 1.05, r * 0.78);
      ctx.closePath();
      ctx.fill();
      break;
    case 'tri-down':
      ctx.beginPath();
      ctx.moveTo(0, r * 1.15);
      ctx.lineTo(r * 1.05, -r * 0.78);
      ctx.lineTo(-r * 1.05, -r * 0.78);
      ctx.closePath();
      ctx.fill();
      break;
    case 'square':
      ctx.fillRect(-r * 0.85, -r * 0.85, r * 1.7, r * 1.7);
      break;
    case 'diamond':
      ctx.beginPath();
      ctx.moveTo(0, -r * 1.15);
      ctx.lineTo(r * 1.15, 0);
      ctx.lineTo(0, r * 1.15);
      ctx.lineTo(-r * 1.15, 0);
      ctx.closePath();
      ctx.fill();
      break;
    case 'hex':
      ctx.beginPath();
      for (let k = 0; k < 6; k++) {
        const a = (k * Math.PI) / 3 - Math.PI / 2;
        const px = Math.cos(a) * r * 1.08;
        const py = Math.sin(a) * r * 1.08;
        if (k === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fill();
      break;
    case 'star':
      ctx.beginPath();
      for (let k = 0; k < 10; k++) {
        const a = (k * Math.PI) / 5 - Math.PI / 2;
        const rad = k % 2 === 0 ? r * 1.22 : r * 0.54;
        const px = Math.cos(a) * rad;
        const py = Math.sin(a) * rad;
        if (k === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fill();
      break;
    case 'plus':
      ctx.beginPath();
      ctx.moveTo(0, -r * 1.05);
      ctx.lineTo(0, r * 1.05);
      ctx.moveTo(-r * 1.05, 0);
      ctx.lineTo(r * 1.05, 0);
      ctx.stroke();
      break;
    case 'cross':
      ctx.beginPath();
      ctx.moveTo(-r * 0.8, -r * 0.8);
      ctx.lineTo(r * 0.8, r * 0.8);
      ctx.moveTo(r * 0.8, -r * 0.8);
      ctx.lineTo(-r * 0.8, r * 0.8);
      ctx.stroke();
      break;
    default:
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.fill();
  }
  ctx.restore();
}

export function createManifold({
  stageEl,
  canvasEl,
  clusterLayerEl,
  tooltipEl,
  fallbackEl,
  engine,
  onSelectPoint,
  onSelectCluster,
  onEpochChange,
  isReducedMotion,
}) {
  const ctx = canvasEl.getContext?.('2d');
  if (!ctx) {
    fallbackEl.hidden = false;
    canvasEl.hidden = true;
    return {
      ready: false,
      resize: () => {},
      setFocus: () => {},
      fitAll: () => {},
      zoomBy: () => {},
      replayUMAP: () => {},
      cancelReplay: () => {},
      getHoverIndex: () => -1,
    };
  }

  const { P, N, E, GROUPS } = engine;
  const GKEYS = Object.keys(GROUPS).filter((g) => P.some((p) => p.g === g));

  let W = 0;
  let H = 0;
  let DPR = 1;
  let A = 1;
  let rawB = { x0: 0, x1: 1, y0: 0, y1: 1 };
  const L = P.map(() => [0.5, 0.5]);
  const inHull = P.map(() => true);

  // Camera springs
  const cam = {
    cx: { x: 0, v: 0, t: 0 },
    cy: { x: 0, v: 0, t: 0 },
    w: { x: 100, v: 0, t: 100 },
    h: { x: 100, v: 0, t: 100 },
    z: { x: 1, v: 0, t: 1 },
    px: { x: 0, v: 0, t: 0 },
    py: { x: 0, v: 0, t: 0 },
  };
  const camKeys = Object.keys(cam);

  // Active semantic state
  let focus = {
    kind: 'none', // 'none' | 'point' | 'group' | 'query'
    primarySet: new Set(),
    neighborMap: new Map(), // index -> score
    neighbors: [], // [{ index, score }]
    anchorIdx: -1,
    anchorPos: null, // [u, v] in normalized coords
    activeGroup: null,
    scoreMap: null, // Map or Array of scores
    rippleStart: 0,
  };

  let hoverIdx = -1;
  let hoverNeighbors = [];
  let umapRun = null; // live UMAP replay state
  let raf = 0;
  let lastT = 0;
  let pillDirty = true;

  // Accessible cluster pill buttons
  const pillEls = new Map();
  for (const g of GKEYS) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'cluster-pill';
    btn.textContent = GROUPS[g].name;
    btn.style.setProperty('--c', groupTextColor(g));
    btn.style.setProperty('--dot', GROUPS[g].color);
    btn.setAttribute('aria-pressed', 'false');
    btn.setAttribute('aria-label', `${GROUPS[g].name} cluster, filter and focus`);
    btn.addEventListener('click', () => onSelectCluster?.(g));
    clusterLayerEl.appendChild(btn);
    pillEls.set(g, { btn, w: 0, h: 0, x: 0, y: 0, cx: 0, cy: 0, visible: true });
  }

  function plotBounds() {
    const padL = W < 420 ? 34 : 48;
    const padR = W < 420 ? 14 : 24;
    const padT = 22;
    const padB = W < 420 ? 34 : 38;
    return {
      x: padL,
      y: padT,
      w: Math.max(80, W - padL - padR),
      h: Math.max(80, H - padT - padB),
    };
  }

  function fitRegion(r) {
    let w = r.w;
    let h = r.h;
    const ra = r.w / (r.h || 1);
    const maxStretch = 1.45;
    if (ra > A * maxStretch) w = h * A * maxStretch;
    else if (ra < A / maxStretch) h = (w / A) * maxStretch;
    return { cx: r.x + r.w / 2, cy: r.y + r.h / 2, w, h };
  }

  function normalize(emb, relax = true) {
    let x0 = Infinity;
    let x1 = -Infinity;
    let y0 = Infinity;
    let y1 = -Infinity;
    for (const [x, y] of emb) {
      x0 = Math.min(x0, x);
      x1 = Math.max(x1, x);
      y0 = Math.min(y0, y);
      y1 = Math.max(y1, y);
    }
    rawB = { x0, x1, y0, y1 };
    A = clamp((x1 - x0) / (y1 - y0 || 1), 0.7, 1.5);
    emb.forEach(([x, y], i) => {
      const u = (x - x0) / (x1 - x0 || 1);
      const v = 1 - (y - y0) / (y1 - y0 || 1);
      L[i] = [u, v];
    });
    if (relax) {
      const d = 0.044;
      for (let it = 0; it < 75; it++) {
        for (let i = 0; i < N; i++) {
          for (let j = i + 1; j < N; j++) {
            const dx = (L[j][0] - L[i][0]) * A;
            const dy = L[j][1] - L[i][1];
            const r = Math.hypot(dx, dy);
            if (r < d && r > 0) {
              const m = (d - r) / 2 / r;
              L[i][0] -= (dx * m) / A;
              L[i][1] -= dy * m;
              L[j][0] += (dx * m) / A;
              L[j][1] += dy * m;
            }
          }
        }
      }
      // Keep inside [0.02, 0.98]
      for (let i = 0; i < N; i++) {
        L[i][0] = clamp(L[i][0], 0.02, 0.98);
        L[i][1] = clamp(L[i][1], 0.02, 0.98);
      }
    }
    hullMembership();
    pillDirty = true;
  }

  function hullMembership() {
    for (const g of GKEYS) {
      const m = P.filter((p) => p.g === g);
      const cx = m.reduce((s, p) => s + L[p.i][0], 0) / m.length;
      const cy = m.reduce((s, p) => s + L[p.i][1], 0) / m.length;
      const dists = m.map((p) => Math.hypot((L[p.i][0] - cx) * A, L[p.i][1] - cy));
      const sorted = [...dists].sort((a, b) => a - b);
      const med = sorted[Math.floor(sorted.length / 2)] || 0.06;
      const cap = Math.max(1.7 * med, 0.085);
      m.forEach((p, k) => {
        inHull[p.i] = dists[k] <= cap;
      });
    }
  }

  const mapX = (i) => cam.cx.x + (L[i][0] - 0.5) * cam.w.x * cam.z.x + cam.px.x;
  const mapY = (i) => cam.cy.x + (L[i][1] - 0.5) * cam.h.x * cam.z.x + cam.py.x;
  const uvToScreen = (u, v) => [
    cam.cx.x + (u - 0.5) * cam.w.x * cam.z.x + cam.px.x,
    cam.cy.x + (v - 0.5) * cam.h.x * cam.z.x + cam.py.x,
  ];
  const uvToTarget = (u, v) => [
    cam.cx.t + (u - 0.5) * cam.w.t * cam.z.t + cam.px.t,
    cam.cy.t + (v - 0.5) * cam.h.t * cam.z.t + cam.py.t,
  ];

  function camTo({ z = 1, px = 0, py = 0, now = false } = {}) {
    const r = plotBounds();
    const f = fitRegion(r);
    const next = { cx: f.cx, cy: f.cy, w: f.w, h: f.h, z, px, py };
    const instant = now || isReducedMotion();
    for (const k of camKeys) {
      cam[k].t = next[k];
      if (instant) snap(cam[k]);
    }
    pillDirty = true;
    kick();
  }

  function fitAll({ now = false } = {}) {
    camTo({ z: 1, px: 0, py: 0, now });
  }

  function fitIndices(indices, { maxZoom = 2.6, now = false } = {}) {
    if (!indices || !indices.length || !W || !H) {
      fitAll({ now });
      return;
    }
    const r = plotBounds();
    const f = fitRegion(r);
    let u0 = Infinity;
    let u1 = -Infinity;
    let v0 = Infinity;
    let v1 = -Infinity;
    for (const i of indices) {
      u0 = Math.min(u0, L[i][0]);
      u1 = Math.max(u1, L[i][0]);
      v0 = Math.min(v0, L[i][1]);
      v1 = Math.max(v1, L[i][1]);
    }
    const spanW = Math.max((u1 - u0) * f.w, 84);
    const spanH = Math.max((v1 - v0) * f.h, 84);
    const z = clamp(Math.min((r.w * 0.62) / spanW, (r.h * 0.62) / spanH), 1.1, maxZoom);
    const cu = (u0 + u1) / 2;
    const cv = (v0 + v1) / 2;
    const px = -(cu - 0.5) * f.w * z;
    const py = -(cv - 0.5) * f.h * z;
    camTo({ z, px, py, now });
  }

  function zoomBy(factor, anchorX = W / 2, anchorY = H / 2) {
    const z0 = cam.z.t;
    const z1 = clamp(z0 * factor, 1, 5.5);
    if (z1 === 1) {
      cam.z.t = 1;
      cam.px.t = 0;
      cam.py.t = 0;
    } else {
      const ox = anchorX - cam.cx.t;
      const oy = anchorY - cam.cy.t;
      cam.z.t = z1;
      cam.px.t = ox - ((ox - cam.px.t) * z1) / z0;
      cam.py.t = oy - ((oy - cam.py.t) * z1) / z0;
    }
    if (isReducedMotion()) {
      snap(cam.z);
      snap(cam.px);
      snap(cam.py);
    }
    pillDirty = true;
    kick();
  }

  function setFocus(nextFocus, { frame = true } = {}) {
    focus = {
      kind: nextFocus?.kind ?? 'none',
      primarySet: new Set(nextFocus?.primaryIndices ?? []),
      neighborMap: new Map((nextFocus?.neighbors ?? []).map((n) => [n.index, n.score])),
      neighbors: nextFocus?.neighbors ?? [],
      anchorIdx: nextFocus?.anchorIdx ?? -1,
      anchorPos: nextFocus?.anchorPos ?? null,
      activeGroup: nextFocus?.activeGroup ?? null,
      scoreMap: nextFocus?.scoreMap ?? null,
      rippleStart: performance.now(),
    };

    for (const [g, item] of pillEls) {
      item.btn.setAttribute('aria-pressed', String(focus.activeGroup === g));
    }

    if (frame) {
      const frameList = [...focus.primarySet, ...focus.neighbors.map((n) => n.index)];
      if (focus.kind === 'none' || !frameList.length) fitAll();
      else fitIndices(frameList);
    }
    kick();
  }

  // Non-overlapping cluster pill solver (uses target camera coordinates)
  function solvePillLayout() {
    pillDirty = false;
    if (!W || !H) return;
    const r = plotBounds();
    const nodes = [];
    for (const g of GKEYS) {
      const item = pillEls.get(g);
      const members = P.filter((p) => p.g === g && inHull[p.i]);
      const pts = members.length ? members : P.filter((p) => p.g === g);
      if (!pts.length) continue;

      if (!item.w) {
        item.w = item.btn.offsetWidth || 64;
        item.h = item.btn.offsetHeight || 26;
      }

      let sx = 0;
      let sy = 0;
      let minY = Infinity;
      for (const p of pts) {
        const [tx, ty] = uvToTarget(L[p.i][0], L[p.i][1]);
        sx += tx;
        sy += ty;
        if (ty < minY) minY = ty;
      }
      const cx = sx / pts.length;
      const cy = sy / pts.length;
      item.cx = cx;
      item.cy = cy;

      const margin = 16;
      const inView =
        cx >= r.x - margin &&
        cx <= r.x + r.w + margin &&
        cy >= r.y - margin &&
        cy <= r.y + r.h + margin;

      if (!inView) {
        item.visible = false;
        item.btn.style.opacity = '0';
        item.btn.style.pointerEvents = 'none';
        item.btn.style.visibility = 'hidden';
        item.btn.setAttribute('aria-hidden', 'true');
        continue;
      }

      item.visible = true;
      item.btn.style.opacity = '1';
      item.btn.style.pointerEvents = 'auto';
      item.btn.style.visibility = 'visible';
      item.btn.removeAttribute('aria-hidden');

      nodes.push({
        g,
        item,
        cx,
        cy,
        x: clamp(cx, r.x + item.w / 2 + 4, r.x + r.w - item.w / 2 - 4),
        y: clamp(minY - 18, r.y + item.h / 2 + 4, r.y + r.h - item.h / 2 - 6),
        w: item.w,
        h: item.h,
      });
    }

    // Iterative repulsion so cluster labels NEVER collide (fixes Work / About / Skills overlap)
    const gapX = 10;
    const gapY = 8;
    for (let iter = 0; iter < 36; iter++) {
      for (let i = 0; i < nodes.length; i++) {
        const a = nodes[i];
        // Gentle pull back toward ideal spot above centroid
        a.x += (a.cx - a.x) * 0.06;
        a.y += (a.cy - 22 - a.y) * 0.05;

        for (let j = i + 1; j < nodes.length; j++) {
          const b = nodes[j];
          const ox = (a.w + b.w) / 2 + gapX - Math.abs(a.x - b.x);
          const oy = (a.h + b.h) / 2 + gapY - Math.abs(a.y - b.y);
          if (ox > 0 && oy > 0) {
            if (ox < oy * 1.4) {
              const dir = a.x <= b.x ? -1 : 1;
              a.x += dir * (ox * 0.52);
              b.x -= dir * (ox * 0.52);
            } else {
              const dir = a.y <= b.y ? -1 : 1;
              a.y += dir * (oy * 0.52);
              b.y -= dir * (oy * 0.52);
            }
          }
        }
        a.x = clamp(a.x, r.x + a.w / 2 + 4, r.x + r.w - a.w / 2 - 4);
        a.y = clamp(a.y, r.y + a.h / 2 + 4, r.y + r.h - a.h / 2 - 6);
      }
    }

    for (const n of nodes) {
      n.item.x = n.x;
      n.item.y = n.y;
      const left = Math.round(n.x - n.w / 2);
      const top = Math.round(n.y - n.h / 2);
      n.item.btn.style.transform = `translate3d(${left}px, ${top}px, 0)`;
    }
  }

  function drawAxes(r) {
    const x0 = cam.cx.x - (cam.w.x / 2) * cam.z.x + cam.px.x;
    const x1 = cam.cx.x + (cam.w.x / 2) * cam.z.x + cam.px.x;
    const y0 = cam.cy.x - (cam.h.x / 2) * cam.z.x + cam.py.x;
    const y1 = cam.cy.x + (cam.h.x / 2) * cam.z.x + cam.py.x;

    ctx.save();
    ctx.beginPath();
    ctx.rect(r.x, r.y, r.w, r.h);
    ctx.clip();

    ctx.strokeStyle = 'rgba(19, 26, 34, 0.065)';
    ctx.lineWidth = 1;
    for (let k = 0; k <= 4; k++) {
      const gx = x0 + ((x1 - x0) * k) / 4;
      const gy = y0 + ((y1 - y0) * k) / 4;
      if (gx >= r.x && gx <= r.x + r.w) {
        ctx.beginPath();
        ctx.moveTo(gx, r.y);
        ctx.lineTo(gx, r.y + r.h);
        ctx.stroke();
      }
      if (gy >= r.y && gy <= r.y + r.h) {
        ctx.beginPath();
        ctx.moveTo(r.x, gy);
        ctx.lineTo(r.x + r.w, gy);
        ctx.stroke();
      }
    }
    ctx.restore();

    // Axis ticks outside clip, inside plot margins
    ctx.save();
    ctx.fillStyle = '#48535F';
    ctx.font = '500 10px "Geist Mono", ui-monospace, monospace';
    for (let k = 0; k <= 4; k++) {
      const gx = x0 + ((x1 - x0) * k) / 4;
      const gy = y0 + ((y1 - y0) * k) / 4;
      if (gx >= r.x + 8 && gx <= r.x + r.w - 8) {
        const vx = rawB.x0 + ((rawB.x1 - rawB.x0) * k) / 4;
        ctx.textAlign = 'center';
        ctx.fillText(vx.toFixed(1), gx, r.y + r.h + 14);
      }
      if (gy >= r.y + 8 && gy <= r.y + r.h - 8) {
        const vy = rawB.y1 - ((rawB.y1 - rawB.y0) * k) / 4;
        ctx.textAlign = 'right';
        ctx.fillText(vy.toFixed(1), r.x - 7, gy + 3.5);
      }
    }
    ctx.textAlign = 'right';
    ctx.fillText('UMAP 1', r.x + r.w, r.y + r.h + 28);
    ctx.save();
    ctx.translate(14, r.y + 6);
    ctx.rotate(-Math.PI / 2);
    ctx.textAlign = 'right';
    ctx.fillText('UMAP 2', 0, 0);
    ctx.restore();
    ctx.restore();
  }

  function drawHullsAndLeaders(r) {
    ctx.save();
    ctx.beginPath();
    ctx.rect(r.x, r.y, r.w, r.h);
    ctx.clip();

    const pad = 12 * Math.sqrt(cam.z.x);
    for (const g of GKEYS) {
      const ring = [];
      let sx = 0;
      let sy = 0;
      let cnt = 0;
      for (const p of P) {
        if (p.g !== g || !inHull[p.i]) continue;
        const x = mapX(p.i);
        const y = mapY(p.i);
        sx += x;
        sy += y;
        cnt++;
        for (let a = 0; a < 8; a++) {
          ring.push([x + pad * Math.cos((a * Math.PI) / 4), y + pad * Math.sin((a * Math.PI) / 4)]);
        }
      }
      const poly = convexHull(ring);
      if (poly.length >= 3) {
        const isActive = focus.activeGroup === g;
        const dimmed = focus.kind !== 'none' && focus.activeGroup && !isActive;
        ctx.globalAlpha = dimmed ? 0.32 : 1;
        ctx.beginPath();
        poly.forEach(([x, y], k) => (k === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)));
        ctx.closePath();
        ctx.fillStyle = hexToRgba(GROUPS[g].color, isActive ? 0.095 : 0.042);
        ctx.fill();
        ctx.strokeStyle = hexToRgba(GROUPS[g].color, isActive ? 0.62 : 0.24);
        ctx.lineWidth = isActive ? 1.4 : 1;
        ctx.lineJoin = 'round';
        ctx.stroke();
      }

      // Leader tick from solved cluster pill to live cluster centroid
      const item = pillEls.get(g);
      if (cnt && item && item.visible) {
        const cx = sx / cnt;
        const cy = sy / cnt;
        const dist = Math.hypot(item.x - cx, item.y - cy);
        if (dist > 18) {
          ctx.globalAlpha = focus.activeGroup && focus.activeGroup !== g ? 0.25 : 0.52;
          ctx.strokeStyle = GROUPS[g].color;
          ctx.lineWidth = 1;
          ctx.setLineDash([2, 2]);
          ctx.beginPath();
          ctx.moveTo(item.x, item.y);
          ctx.lineTo(cx, cy);
          ctx.stroke();
          ctx.setLineDash([]);
        }
      }
    }
    ctx.restore();
  }

  function drawGeodesics(r, now) {
    const reduced = isReducedMotion();
    ctx.save();
    ctx.beginPath();
    ctx.rect(r.x, r.y, r.w, r.h);
    ctx.clip();

    // Hover light preview edges when hovering a non-selected dot
    if (hoverIdx >= 0 && hoverIdx !== focus.anchorIdx && hoverNeighbors.length) {
      const sx = mapX(hoverIdx);
      const sy = mapY(hoverIdx);
      for (const n of hoverNeighbors) {
        const tx = mapX(n.index);
        const ty = mapY(n.index);
        const mx = (sx + tx) / 2;
        const my = (sy + ty) / 2;
        const dx = tx - sx;
        const dy = ty - sy;
        const dist = Math.hypot(dx, dy) || 1;
        const off = clamp(dist * 0.16, 10, 32);
        const cx = mx - (dy / dist) * off;
        const cy = my + (dx / dist) * off;

        ctx.strokeStyle = hexToRgba(P[hoverIdx].G.color, 0.34);
        ctx.lineWidth = 1.1;
        ctx.setLineDash([3, 3]);
        ctx.beginPath();
        ctx.moveTo(sx, sy);
        ctx.quadraticCurveTo(cx, cy, tx, ty);
        ctx.stroke();
        ctx.setLineDash([]);
      }
    }

    if (focus.kind === 'none' || (!focus.neighbors.length && focus.anchorIdx < 0 && !focus.anchorPos)) {
      ctx.restore();
      return;
    }

    let ax = 0;
    let ay = 0;
    if (focus.anchorIdx >= 0) {
      ax = mapX(focus.anchorIdx);
      ay = mapY(focus.anchorIdx);
    } else if (focus.anchorPos) {
      [ax, ay] = uvToScreen(focus.anchorPos[0], focus.anchorPos[1]);
    } else {
      ctx.restore();
      return;
    }

    // Similarity ripple + threshold contour ring
    const elapsed = now - focus.rippleStart;
    let maxDist = 0;
    for (const n of focus.neighbors) {
      maxDist = Math.max(maxDist, Math.hypot(mapX(n.index) - ax, mapY(n.index) - ay));
    }
    const ringRadius = clamp(maxDist * 0.92, 42, Math.min(r.w, r.h) * 0.45);
    const ringColor = focus.anchorIdx >= 0 ? P[focus.anchorIdx].G.color : '#2B59C3';

    ctx.strokeStyle = hexToRgba(ringColor, 0.24);
    ctx.lineWidth = 1;
    ctx.setLineDash([4, 4]);
    ctx.beginPath();
    ctx.arc(ax, ay, ringRadius, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);

    if (!reduced && elapsed < 900) {
      const rp = smooth(0, 900, elapsed);
      ctx.strokeStyle = hexToRgba(ringColor, (1 - rp) * 0.48);
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(ax, ay, 8 + rp * ringRadius, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Draw k-NN geodesic arcs
    focus.neighbors.forEach((n, idx) => {
      const tx = mapX(n.index);
      const ty = mapY(n.index);
      const dx = tx - ax;
      const dy = ty - ay;
      const dist = Math.hypot(dx, dy) || 1;
      const sign = idx % 2 === 0 ? 1 : -1;
      const off = clamp(dist * 0.17, 14, 44) * sign;
      const cx = (ax + tx) / 2 - (dy / dist) * off;
      const cy = (ay + ty) / 2 + (dx / dist) * off;

      const weight = clamp(n.score, 0.15, 0.95);
      const edgeColor = P[n.index].G.color;

      ctx.strokeStyle = hexToRgba(edgeColor, 0.35 + weight * 0.5);
      ctx.lineWidth = 1.1 + weight * 2.1;
      ctx.beginPath();
      ctx.moveTo(ax, ay);
      ctx.quadraticCurveTo(cx, cy, tx, ty);
      ctx.stroke();

      // Animated directional pulse along Bezier
      if (!reduced) {
        const t = ((now * 0.0005 + idx * 0.18) % 1);
        const omt = 1 - t;
        const px = omt * omt * ax + 2 * omt * t * cx + t * t * tx;
        const py = omt * omt * ay + 2 * omt * t * cy + t * t * ty;
        ctx.fillStyle = edgeColor;
        ctx.beginPath();
        ctx.arc(px, py, 2.6, 0, Math.PI * 2);
        ctx.fill();
      }

      // Crisp score tag near target
      const lx = tx + (tx >= ax ? 9 : -9);
      const ly = ty - 7;
      ctx.font = '500 10px "Geist Mono", ui-monospace, monospace';
      ctx.textAlign = tx >= ax ? 'left' : 'right';
      ctx.fillStyle = '#FBFCFC';
      const label = n.score.toFixed(2);
      const tw = ctx.measureText(label).width;
      ctx.fillRect(tx >= ax ? lx - 2 : lx - tw - 2, ly - 9, tw + 4, 12);
      ctx.fillStyle = '#131A22';
      ctx.fillText(label, lx, ly);
    });

    ctx.restore();
  }

  function drawPoints(r) {
    ctx.save();
    ctx.beginPath();
    ctx.rect(r.x, r.y, r.w, r.h);
    ctx.clip();

    const hasFocus = focus.kind !== 'none';
    const zoomScale = Math.sqrt(cam.z.x);

    // Draw background/dimmed points first, then neighbors, then primaries/selected on top
    const ordered = [...P].sort((a, b) => {
      const rankOf = (p) => {
        if (p.i === focus.anchorIdx || p.i === hoverIdx) return 4;
        if (focus.primarySet.has(p.i)) return 3;
        if (focus.neighborMap.has(p.i)) return 2;
        return 1;
      };
      return rankOf(a) - rankOf(b);
    });

    for (const p of ordered) {
      const x = mapX(p.i);
      const y = mapY(p.i);
      const isSelected = p.i === focus.anchorIdx;
      const isPrimary = focus.primarySet.has(p.i);
      const isNeighbor = focus.neighborMap.has(p.i);
      const isHover = p.i === hoverIdx;

      let alpha = 0.88;
      let radius = clamp(4.2 * zoomScale, 4, 6.2);

      if (hasFocus) {
        if (isSelected) {
          alpha = 1;
          radius = clamp(5.8 * zoomScale, 5.5, 8);
        } else if (isPrimary) {
          alpha = 1;
          radius = clamp(5.0 * zoomScale, 4.8, 7.2);
        } else if (isNeighbor) {
          alpha = 1;
          radius = clamp(4.8 * zoomScale, 4.6, 6.8);
        } else if (isHover) {
          alpha = 0.92;
          radius = clamp(4.8 * zoomScale, 4.5, 6.5);
        } else {
          alpha = 0.24;
          radius = clamp(3.6 * zoomScale, 3.2, 5.0);
        }
      } else if (isHover) {
        alpha = 1;
        radius = clamp(5.4 * zoomScale, 5, 7.2);
      }

      ctx.globalAlpha = alpha;

      // Halo behind highlighted markers
      if (isSelected || isNeighbor || isHover) {
        ctx.fillStyle = '#FBFCFC';
        ctx.beginPath();
        ctx.arc(x, y, radius + 3, 0, Math.PI * 2);
        ctx.fill();
      }

      drawMark(ctx, p.G.mark, x, y, radius, p.G.color);

      if (isSelected || isHover) {
        ctx.globalAlpha = 1;
        ctx.strokeStyle = '#131A22';
        ctx.lineWidth = isSelected ? 1.8 : 1.3;
        ctx.beginPath();
        ctx.arc(x, y, radius + 3.5, 0, Math.PI * 2);
        ctx.stroke();
      }
    }
    ctx.restore();
  }

  function draw(now) {
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    ctx.clearRect(0, 0, W, H);
    const r = plotBounds();
    drawAxes(r);
    drawHullsAndLeaders(r);
    drawGeodesics(r, now);
    drawPoints(r);
  }

  function updateTooltip() {
    if (hoverIdx < 0) {
      tooltipEl.hidden = true;
      return;
    }
    const p = P[hoverIdx];
    const x = mapX(p.i);
    const y = mapY(p.i);
    const sc = focus.scoreMap ? focus.scoreMap[p.i] : focus.neighborMap.get(p.i);
    const scoreTxt = typeof sc === 'number' && sc > 0 ? ` · ${sc.toFixed(2)}` : '';
    tooltipEl.textContent = `${p.G.name}: ${p.short}${scoreTxt}`;
    tooltipEl.hidden = false;
    const tw = tooltipEl.offsetWidth || 160;
    const th = tooltipEl.offsetHeight || 26;
    const tx = clamp(x + 12, 10, Math.max(10, W - tw - 10));
    const ty = y - th - 12 < 8 ? clamp(y + 14, 8, Math.max(8, H - th - 8)) : y - th - 12;
    tooltipEl.style.transform = `translate3d(${Math.round(tx)}px, ${Math.round(ty)}px, 0)`;
  }

  function tick(now) {
    raf = 0;
    const dt = Math.min(1 / 30, Math.max(1 / 240, (now - lastT) / 1000));
    lastT = now;

    let busy = false;
    if (umapRun) {
      const target = Math.floor(umapRun.nE * clamp((now - umapRun.t0) / 1800, 0, 1));
      while (umapRun.e < target) {
        umapRun.um.step();
        umapRun.e++;
      }
      const curEmb = umapRun.um.getEmbedding();
      normalize(P.map((p) => curEmb[p.row]), umapRun.e >= umapRun.nE);
      onEpochChange?.(umapRun.e, umapRun.nE);
      if (umapRun.e >= umapRun.nE) {
        umapRun = null;
        pillDirty = true;
      } else {
        busy = true;
      }
    }

    const steps = Math.max(1, Math.round(dt / (1 / 120)));
    const h = dt / steps;
    let camMoving = false;
    for (let s = 0; s < steps; s++) {
      for (const k of camKeys) spring(cam[k], 165, 2 * Math.sqrt(165) * 0.94, h);
    }
    for (const k of camKeys) {
      if (!settled(cam[k], 0.02)) {
        busy = true;
        camMoving = true;
      } else {
        snap(cam[k]);
      }
    }

    if (pillDirty || camMoving) solvePillLayout();

    draw(now);
    if (hoverIdx >= 0) updateTooltip();

    const reduced = isReducedMotion();
    if (!reduced && focus.kind !== 'none' && (focus.neighbors.length || now - focus.rippleStart < 950)) {
      busy = true;
    }

    if (busy) kick();
  }

  function kick() {
    if (!raf && !document.hidden) {
      lastT = performance.now();
      raf = requestAnimationFrame(tick);
    }
  }

  // Pointer interactions: hover tooltip + light neighbor preview, click select, drag pan, wheel zoom
  let dragState = null;

  function findHit(clientX, clientY) {
    const rect = canvasEl.getBoundingClientRect();
    const x = clientX - rect.left;
    const y = clientY - rect.top;
    let best = -1;
    let bestD = 16;
    for (const p of P) {
      const d = Math.hypot(mapX(p.i) - x, mapY(p.i) - y);
      if (d < bestD) {
        bestD = d;
        best = p.i;
      }
    }
    return best;
  }

  canvasEl.addEventListener('pointerdown', (e) => {
    if (e.button !== 0) return;
    dragState = {
      id: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      lastX: e.clientX,
      lastY: e.clientY,
      moved: false,
    };
    try {
      canvasEl.setPointerCapture(e.pointerId);
    } catch {}
  });

  canvasEl.addEventListener('pointermove', (e) => {
    if (dragState && dragState.id === e.pointerId) {
      const dx = e.clientX - dragState.lastX;
      const dy = e.clientY - dragState.lastY;
      if (!dragState.moved && Math.hypot(e.clientX - dragState.startX, e.clientY - dragState.startY) > 5) {
        dragState.moved = true;
        hoverIdx = -1;
        hoverNeighbors = [];
        updateTooltip();
      }
      if (dragState.moved) {
        dragState.lastX = e.clientX;
        dragState.lastY = e.clientY;
        cam.px.t += dx;
        cam.py.t += dy;
        snap(cam.px);
        snap(cam.py);
        pillDirty = true;
        kick();
        return;
      }
    }
    const idx = findHit(e.clientX, e.clientY);
    if (idx !== hoverIdx) {
      hoverIdx = idx;
      hoverNeighbors = idx >= 0 ? engine.nearestToPoint(idx, 5) : [];
      canvasEl.style.cursor = idx >= 0 ? 'pointer' : 'grab';
      updateTooltip();
      kick();
    } else if (idx >= 0) {
      updateTooltip();
    }
  });

  const endPointer = (e) => {
    if (!dragState || dragState.id !== e.pointerId) return;
    const wasMoved = dragState.moved;
    dragState = null;
    if (!wasMoved) {
      const idx = findHit(e.clientX, e.clientY);
      if (idx >= 0) onSelectPoint?.(idx);
    }
  };
  canvasEl.addEventListener('pointerup', endPointer);
  canvasEl.addEventListener('pointercancel', endPointer);
  canvasEl.addEventListener('pointerleave', () => {
    if (!dragState) {
      hoverIdx = -1;
      hoverNeighbors = [];
      updateTooltip();
      kick();
    }
  });

  canvasEl.addEventListener(
    'wheel',
    (e) => {
      e.preventDefault();
      const rect = canvasEl.getBoundingClientRect();
      const factor = Math.exp(-e.deltaY * (e.ctrlKey ? 0.008 : 0.0014));
      zoomBy(factor, e.clientX - rect.left, e.clientY - rect.top);
    },
    { passive: false }
  );

  function resize() {
    const rect = stageEl.getBoundingClientRect();
    W = Math.max(0, Math.round(rect.width));
    H = Math.max(0, Math.round(rect.height));
    DPR = Math.min(2, window.devicePixelRatio || 1);
    canvasEl.width = Math.round(W * DPR);
    canvasEl.height = Math.round(H * DPR);
    if (W && H) {
      fitRegion(plotBounds());
      const r = plotBounds();
      const f = fitRegion(r);
      cam.cx.t = f.cx;
      cam.cy.t = f.cy;
      cam.w.t = f.w;
      cam.h.t = f.h;
      snap(cam.cx);
      snap(cam.cy);
      snap(cam.w);
      snap(cam.h);
      pillDirty = true;
      kick();
    }
  }

  async function replayUMAP() {
    if (isReducedMotion()) {
      normalize(P.map((p) => E.layout[p.row]), true);
      onEpochChange?.(E.umap.nEpochs, E.umap.nEpochs);
      fitAll({ now: true });
      return;
    }
    try {
      const { UMAP } = await import(UMAP_URL);
      const { seed, ...u } = E.umap;
      const um = new UMAP({ ...u, nComponents: 2, random: mulberry32(seed) });
      const rawAll = E.vectors.map((v) => {
        const bin = atob(v.b);
        const out = new Array(bin.length);
        for (let i = 0; i < bin.length; i++) out[i] = ((bin.charCodeAt(i) << 24) >> 24) * v.s;
        return out;
      });
      const nE = um.initializeFit(rawAll);
      umapRun = { um, nE, e: 0, t0: performance.now() };
      const emb0 = um.getEmbedding();
      normalize(P.map((p) => emb0[p.row]), false);
      fitAll({ now: true });
      onEpochChange?.(0, nE);
      kick();
    } catch {
      normalize(P.map((p) => E.layout[p.row]), true);
      onEpochChange?.(E.umap.nEpochs, E.umap.nEpochs);
      kick();
    }
  }

  function cancelReplay() {
    if (!umapRun) return;
    umapRun = null;
    normalize(P.map((p) => E.layout[p.row]), true);
    onEpochChange?.(E.umap.nEpochs, E.umap.nEpochs);
    kick();
  }

  // Initial precomputed layout so startup is instantaneous and stable
  normalize(P.map((p) => E.layout[p.row]), true);
  const ro = new ResizeObserver(() => resize());
  ro.observe(stageEl);
  resize();
  fitAll({ now: true });

  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      cancelAnimationFrame(raf);
      raf = 0;
    } else {
      kick();
    }
  });

  return {
    ready: true,
    resize,
    setFocus,
    fitAll,
    zoomBy,
    replayUMAP,
    cancelReplay,
    getHoverIndex: () => hoverIdx,
  };
}
