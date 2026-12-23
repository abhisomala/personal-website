// The town on the delta: instanced houses, roofs and trees at true scale (no vertical exaggeration).
// Buildings rise out of the ground as altitude drops, so detail is a function of altitude, not a pop.
import * as THREE from 'three';
import { TOWN, KM_PER_UNIT } from './world.js';
import { experience } from '../../shared/content.js';

const M = 1 / (KM_PER_UNIT * 1000); // one metre in world units
export const ANG = 0.21;              // street grid rotation, shared with the terrain shader
export const BLOCK = 0.00205;
const c = Math.cos(ANG), s = Math.sin(ANG);
export const toWorld = (lx, lz) => ({ x: TOWN.u + c * lx - s * lz, z: TOWN.v + s * lx + c * lz });

function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

export function createTown(scene, heightAt, sunDir) {
  const group = new THREE.Group(); scene.add(group);
  // from orbit the town is drawn with the same vertical exaggeration as the land, so it reads as a place
  const grow = { value: 1 }, foot = { value: 1 };
  const patch = (m) => { m.onBeforeCompile = (sh) => { sh.uniforms.uGrow = grow; sh.uniforms.uFoot = foot; sh.vertexShader = 'uniform float uGrow, uFoot;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\ntransformed.y *= uGrow; transformed.xz *= uFoot;'); }; return m; };

  const hemi = new THREE.HemisphereLight(0xe6eef2, 0x7d7262, 1.5); scene.add(hemi);
  const sun = new THREE.DirectionalLight(0xfff1de, 2.4); sun.position.copy(sunDir); scene.add(sun);

  const R = rng(7);
  const walls = [0xe9e4da, 0xd9d2c5, 0xcfc8bc, 0xb98a68, 0xdcd6cb, 0xc7cfd2, 0xa9775a];
  const roofs = [0x4b4f55, 0x6a5e55, 0x5a6168, 0x7a5546];
  const boxes = [], roofsList = [], trees = [];
  const r = TOWN.r * 0.92, nB = Math.ceil(r / BLOCK);
  // experience buildings and the OpenSight house claim blocks first
  const special = new Map();
  const claims = [
    ['opensight', 0, 2], ['comsail', 5, -6], ['stealth-edtech', -4, 1], ['rebase', 2, -2], ['armada', 4, -3], ['vt-nlp', -2, -4], ['nomic', -5, -2],
  ];
  for (const [id, bx, bz] of claims) special.set(`${bx},${bz}`, id);
  const anchors = {};

  for (let bz = -nB; bz <= nB; bz++) for (let bx = -nB; bx <= nB; bx++) {
    const lx = (bx + 0.5) * BLOCK, lz = (bz + 0.5) * BLOCK, d = Math.hypot(lx, lz);
    const id = special.get(`${bx},${bz}`);
    if (!id && d > r * (0.85 + 0.25 * R())) continue;
    const core = 1 - d / r;
    if (id) { anchors[id] = placeSpecial(id, lx, lz); continue; }
    // a few lots per block, set back from the street
    const lots = core > 0.55 ? 4 : 3 + (R() < 0.5 ? 1 : 0);
    for (let q = 0; q < lots; q++) {
      const side = q % 4, along = (R() - 0.5) * 0.45;
      const off = 0.27;
      const ox = side === 0 ? along : side === 1 ? off : side === 2 ? -along : -off;
      const oz = side === 0 ? -off : side === 1 ? along : side === 2 ? off : -along;
      const big = core > 0.6 && R() < 0.5;
      const w = (big ? 22 + R() * 14 : 9 + R() * 6) * M, dd = (big ? 18 + R() * 12 : 10 + R() * 5) * M, h = (big ? 10 + R() * 12 : 6 + R() * 3) * M;
      const p = toWorld(lx + ox * BLOCK, lz + oz * BLOCK);
      boxes.push({ x: p.x, z: p.z, w, d: dd, h, rot: -ANG + (side % 2 ? Math.PI / 2 : 0), col: walls[Math.floor(R() * walls.length)] });
      if (!big) roofsList.push({ x: p.x, z: p.z, w, d: dd, h, rh: (3 + R() * 2) * M, rot: -ANG + (side % 2 ? Math.PI / 2 : 0), col: roofs[Math.floor(R() * roofs.length)] });
      // yard trees
      if (R() < 0.8) { const t = toWorld(lx + (ox * 0.4 + (R() - 0.5) * 0.25) * BLOCK, lz + (oz * 0.4 + (R() - 0.5) * 0.25) * BLOCK); trees.push({ x: t.x, z: t.z, s: (5 + R() * 4) * M }); }
    }
    // street trees on the block corners
    for (let q = 0; q < 2; q++) { const t = toWorld(lx + (R() - 0.5) * 0.8 * BLOCK, lz + (R() < 0.5 ? -0.4 : 0.4) * BLOCK); trees.push({ x: t.x, z: t.z, s: (4 + R() * 3) * M }); }
  }
  // a belt of trees around the town edge and up the hillsides
  for (let i = 0; i < 1600; i++) {
    const a = R() * Math.PI * 2, d = r * (0.95 + R() * 1.6);
    const x = TOWN.u + Math.cos(a) * d, z = TOWN.v + Math.sin(a) * d * 0.9;
    trees.push({ x, z, s: (5 + R() * 5) * M });
  }

  function placeSpecial(id, lx, lz) {
    const p = toWorld(lx, lz);
    const spec = {
      opensight: { w: 12, d: 10, h: 7.5, col: 0xe8e2d4, roof: 0x4b4f55 },
      comsail: { w: 46, d: 30, h: 16, col: 0xcfc6b4, roof: 0x5a6168 },
      'stealth-edtech': { w: 34, d: 22, h: 12, col: 0xb98a68, roof: 0x4b4f55, tower: 26 },
      rebase: { w: 26, d: 20, h: 22, col: 0xc7cfd2, roof: 0x3e4449 },
      armada: { w: 24, d: 18, h: 14, col: 0xdcd6cb, roof: 0x6a5e55 },
      'vt-nlp': { w: 40, d: 26, h: 13, col: 0xa9775a, roof: 0x4b4f55 },
      nomic: { w: 30, d: 30, h: 11, col: 0xe9e4da, roof: 0x5a6168, dome: 9 },
    }[id];
    boxes.push({ x: p.x, z: p.z, w: spec.w * M, d: spec.d * M, h: spec.h * M, rot: -ANG, col: spec.col });
    if (id === 'opensight') roofsList.push({ x: p.x, z: p.z, w: spec.w * M, d: spec.d * M, h: spec.h * M, rh: 4 * M, rot: -ANG, col: spec.roof });
    if (spec.tower) { const t = toWorld(lx + 0.12 * BLOCK, lz - 0.05 * BLOCK); boxes.push({ x: t.x, z: t.z, w: 6 * M, d: 6 * M, h: spec.tower * M, rot: -ANG, col: 0xd9d2c5 }); }
    for (let q = 0; q < 5; q++) { const t = toWorld(lx + (R() - 0.5) * 0.85 * BLOCK, lz + (0.3 + R() * 0.12) * BLOCK); trees.push({ x: t.x, z: t.z, s: (5 + R() * 3) * M }); }
    const y = heightAt(p.x, p.z);
    return { x: p.x, z: p.z, y, top: y + (spec.tower || spec.h + 4) * M, w: spec.w * M, d: spec.d * M, h: spec.h * M, lx, lz };
  }

  const boxGeo = new THREE.BoxGeometry(1, 1, 1); boxGeo.translate(0, 0.5, 0);
  const roofGeo = new THREE.ConeGeometry(Math.SQRT1_2, 1, 4, 1); roofGeo.rotateY(Math.PI / 4); roofGeo.translate(0, 0.5, 0);
  const treeGeo = new THREE.IcosahedronGeometry(0.5, 1); treeGeo.translate(0, 0.75, 0);
  const mat = () => patch(new THREE.MeshLambertMaterial({ vertexColors: false }));
  const make = (geo, list, fill) => {
    const m = new THREE.InstancedMesh(geo, mat(), list.length), o = new THREE.Object3D(), col = new THREE.Color();
    list.forEach((b, i) => { fill(o, b); o.updateMatrix(); m.setMatrixAt(i, o.matrix); m.setColorAt(i, col.setHex(b.col ?? 0x4e8f3a)); });
    m.instanceMatrix.needsUpdate = true; m.instanceColor.needsUpdate = true; m.frustumCulled = false; group.add(m); return m;
  };
  make(boxGeo, boxes, (o, b) => { o.position.set(b.x, heightAt(b.x, b.z) - 0.5 * M, b.z); o.rotation.set(0, b.rot, 0); o.scale.set(b.w, b.h + 0.5 * M, b.d); });
  make(roofGeo, roofsList, (o, b) => { o.position.set(b.x, heightAt(b.x, b.z) + b.h, b.z); o.rotation.set(0, b.rot, 0); o.scale.set(b.w * 1.04, b.rh, b.d * 1.04); });
  const tcol = [0x3f7a2f, 0x4e8f3a, 0x5a9443, 0x36692a];
  trees.forEach((t) => { t.col = tcol[Math.floor(R() * tcol.length)]; });
  const treeMesh = make(treeGeo, trees, (o, t) => { o.position.set(t.x, heightAt(t.x, t.z) - 0.6 * t.s, t.z); o.rotation.set(0, R() * 6, 0); o.scale.set(t.s, t.s * 1.25, t.s); });

  // the OpenSight house: a lit front window holding the screen
  const H = anchors.opensight;
  const front = { x: -s, z: c }, right = { x: c, z: s };
  const winW = 2.2 * M, winH = 1.45 * M, winY = 3.2 * M;
  const fx = H.x + front.x * (H.d / 2 + 0.03 * M), fz = H.z + front.z * (H.d / 2 + 0.03 * M);
  const screen = {
    center: new THREE.Vector3(fx, H.y + winY, fz), right: new THREE.Vector3(right.x, 0, right.z), up: new THREE.Vector3(0, 1, 0),
    normal: new THREE.Vector3(front.x, 0, front.z), w: winW, h: winH, az: Math.atan2(front.x, front.z),
  };
  const gcv = document.createElement('canvas'); gcv.width = 256; gcv.height = 160; const gx = gcv.getContext('2d');
  const paintGlow = (tall) => {
    gx.fillStyle = '#0d1a29'; gx.fillRect(0, 0, 256, 160);
    gx.fillStyle = '#f6f7f5'; if (tall) gx.fillRect(6, 6, 244, 66); else gx.fillRect(6, 6, 128, 128);
    gx.fillStyle = '#16283a'; if (tall) gx.fillRect(6, 78, 244, 66); else gx.fillRect(140, 6, 110, 128);
    gx.fillStyle = '#0b1622'; gx.fillRect(0, 142, 256, 18);
    glowTex.needsUpdate = true;
  };
  const glowTex = new THREE.CanvasTexture(gcv); glowTex.colorSpace = THREE.SRGBColorSpace;
  const glow = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: glowTex }));
  glow.position.copy(screen.center).addScaledVector(screen.normal, 0.002 * M); glow.lookAt(glow.position.clone().add(screen.normal)); glow.scale.set(winW, winH, 1);
  group.add(glow);
  const frameMat = new THREE.MeshLambertMaterial({ color: 0x2a3138 });
  const frame = new THREE.Group();
  frame.position.copy(glow.position); frame.lookAt(frame.position.clone().add(screen.normal));
  group.add(frame);
  const fw = 0.12 * M, unit = new THREE.BoxGeometry(1, 1, 0.12 * M);
  const bars = [0, 1, 2, 3].map(() => { const m = new THREE.Mesh(unit, frameMat); frame.add(m); return m; });
  // wall around the window, so the bezel reads as a house at the last step of the zoom
  // clapboard siding around the window, so the last step of the zoom still reads as a house
  const scv = document.createElement('canvas'); scv.width = 16; scv.height = 64; const sx = scv.getContext('2d');
  sx.fillStyle = '#ece7dc'; sx.fillRect(0, 0, 16, 64);
  for (let y = 0; y < 64; y += 16) { const g = sx.createLinearGradient(0, y, 0, y + 16); g.addColorStop(0, '#d8d1c3'); g.addColorStop(0.18, '#f1ece2'); g.addColorStop(1, '#e6e0d3'); sx.fillStyle = g; sx.fillRect(0, y, 16, 16); }
  const sideTex = new THREE.CanvasTexture(scv); sideTex.colorSpace = THREE.SRGBColorSpace; sideTex.wrapS = sideTex.wrapT = THREE.RepeatWrapping;
  const wall = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshLambertMaterial({ map: sideTex }));
  wall.position.set(0, 0, -0.01 * M); frame.add(wall);
  function setWindow(aspect) {
    const h = aspect >= 1 ? 1.45 * M : 2.1 * M, w = h * aspect;
    screen.w = w; screen.h = h;
    glow.scale.set(w, h, 1);
    bars[0].scale.set(w + fw * 2, fw, 1); bars[0].position.set(0, h / 2 + fw / 2, 0);
    bars[1].scale.set(w + fw * 2, fw * 2.4, 1); bars[1].position.set(0, -h / 2 - fw * 1.2, 0);
    bars[2].scale.set(fw, h, 1); bars[2].position.set(-w / 2 - fw / 2, 0, 0);
    bars[3].scale.set(fw, h, 1); bars[3].position.set(w / 2 + fw / 2, 0, 0);
    wall.scale.set(w * 3.2, h * 3.4, 1);
    sideTex.repeat.set(4, (h * 3.4) / (0.2 * M * 4));
    paintGlow(aspect < 1);
  }
  setWindow(1.6);
  // a door and a step, so the facade reads as a house at street level
  const door = new THREE.Mesh(new THREE.BoxGeometry(1.1 * M, 2.2 * M, 0.1 * M), new THREE.MeshLambertMaterial({ color: 0x1b3a52 }));
  const dp = { x: fx + right.x * 3.6 * M, z: fz + right.z * 3.6 * M }; door.position.set(dp.x, H.y + 1.1 * M, dp.z); door.lookAt(door.position.clone().add(screen.normal)); group.add(door);

  // Alert race rings (stealth EdTech): two pulses leave the tower, one at 900 ms and one at 500 ms
  const ringMat = new THREE.MeshBasicMaterial({ color: 0xff6a1a, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide });
  const rings = [0, 1].map(() => { const m = new THREE.Mesh(new THREE.RingGeometry(0.92, 1, 64), ringMat.clone()); m.rotation.x = -Math.PI / 2; m.visible = false; group.add(m); return m; });

  let lastTier = 0;
  return {
    group, anchors, screen, glow, rings, M, setWindow,
    update(alt, t) {
      const o = smooth(0.66, 0.92, alt);
      grow.value = 1 + 7 * o; foot.value = 1 + 1.6 * o;
      group.visible = true;
      treeMesh.visible = lastTier < 2 && alt < 0.8;
    },
    setTier(tier) { lastTier = tier; },
  };
}
const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
export { experience };
