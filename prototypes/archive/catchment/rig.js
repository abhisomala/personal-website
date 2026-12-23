// Camera rig: springs on target, log-distance, azimuth and pitch. Flights run along keyframed paths driven by one
// progress spring, so any flight can be reversed mid-air from its current speed, and Escape retraces it exactly.
import * as THREE from 'three';

export class Spring {
  constructor(v, k = 120, zeta = 1) { this.v = v; this.to = v; this.vel = 0; this.k = k; this.z = zeta; }
  step(dt) {
    const c = 2 * Math.sqrt(this.k) * this.z, n = Math.max(1, Math.ceil(dt / 0.008)), h = dt / n;
    for (let i = 0; i < n; i++) { this.vel += (this.k * (this.to - this.v) - c * this.vel) * h; this.v += this.vel * h; }
  }
  snap() { this.v = this.to; this.vel = 0; }
  rest(eps = 1e-4) { return Math.abs(this.to - this.v) < eps && Math.abs(this.vel) < eps * 10; }
}

const KEYS = ['tx', 'tz', 'lift', 'ld', 'az', 'pitch'];
export const LMIN = Math.log(2.2e-5), LMAX = Math.log(2.8);
const cr = (p0, p1, p2, p3, t) => { const t2 = t * t, t3 = t2 * t; return 0.5 * (2 * p1 + (-p0 + p2) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t2 + (-p0 + 3 * p1 - 3 * p2 + p3) * t3); };

export class Rig {
  constructor(heightAt) {
    this.h = heightAt;
    this.s = Object.fromEntries(KEYS.map((k) => [k, new Spring(0, k === 'ld' ? 70 : 90, 1)]));
    this.target = new THREE.Vector3();
    this.path = null; this.history = []; this.onArrive = null; this.minLd = Math.log(0.0009);
  }
  set(st) { for (const k of KEYS) if (k in st) { this.s[k].v = this.s[k].to = st[k]; this.s[k].vel = 0; } }
  snapshot() { return Object.fromEntries(KEYS.map((k) => [k, this.path ? this.interp(this.path.p.v)[k] : this.s[k].v])); }
  dist() { return Math.exp(this.cur.ld); }
  alt() { return Math.min(1, Math.max(0, (this.cur.ld - LMIN) / (LMAX - LMIN))); }
  get cur() { return this._cur || this.snapshot(); }

  // ---- flights ----
  // speed (segments per second): the progress target walks at a constant pace and a stiff spring follows it,
  // so long flights have an even powers-of-ten rhythm instead of a spring's front-loaded lurch
  fly(keys, { k = 10, speed = 0, reduce = false, onArrive = null, tag = '' } = {}) {
    const from = this.snapshot();
    const all = [from, ...keys];
    for (let i = 1; i < all.length; i++) { // azimuth takes the short way round
      let d = all[i].az - all[i - 1].az; d = Math.atan2(Math.sin(d), Math.cos(d)); all[i] = { ...all[i], az: all[i - 1].az + d };
    }
    if (this.path) this.history.push(this.path);
    const p = new Spring(0, speed ? 28 : k, 1);
    p.to = speed ? 0 : all.length - 1;
    this.path = { keys: all, p, tag, onArrive, dir: 1, speed, goal: all.length - 1 };
    if (reduce) { p.to = p.v = all.length - 1; p.vel = 0; }
    return this.path;
  }
  // Escape: reverse the flight in progress, or retrace the last one
  retrace(reduce = false) {
    if (this.path) {
      const P = this.path, back = P.goal > 0;
      P.goal = back ? 0 : P.keys.length - 1;
      if (!P.speed) P.p.to = P.goal;
      P.dir = back ? -1 : 1;
      if (reduce) { P.p.to = P.p.v = P.goal; P.p.vel = 0; }
      return back ? 'back' : 'forward';
    }
    const last = this.history.pop();
    if (!last) return null;
    const keys = last.keys.slice(0, -1).reverse();
    const from = this.snapshot();
    const all = [from, ...keys];
    const p = new Spring(0, last.p.k, 1); p.to = last.speed ? 0 : all.length - 1;
    this.path = { keys: all, p, tag: last.tag + ':back', dir: 1, retracing: true, speed: last.speed ? last.speed * 1.15 : 0, goal: all.length - 1 };
    if (reduce) { p.to = p.v = all.length - 1; p.vel = 0; }
    return 'retrace';
  }
  interp(pv) {
    const K = this.path.keys, n = K.length - 1, x = Math.min(n, Math.max(0, pv)), i = Math.min(n - 1, Math.floor(x)), t = x - i;
    const a = K[Math.max(0, i - 1)], b = K[i], c = K[i + 1], d = K[Math.min(n, i + 2)];
    const o = {};
    for (const k of KEYS) o[k] = cr(a[k], b[k], c[k], d[k], t);
    return o;
  }
  // the user takes over: stop where the camera is, keep nothing pending
  grab() {
    if (!this.path) { for (const k of KEYS) { this.s[k].to = this.s[k].v; this.s[k].vel = 0; } return; }
    const st = this.interp(this.path.p.v);
    for (const k of KEYS) { this.s[k].v = this.s[k].to = st[k]; this.s[k].vel = 0; }
    if (!this.path.retracing) this.history.push(this.path);
    this.path = null;
  }
  release() {}
  applyDirect(st) { for (const k of KEYS) if (k in st) { this.s[k].v = this.s[k].to = st[k]; this.s[k].vel = 0; } this._cur = this.snapshot(); }
  zoomAbout(f, g) {
    this.grab();
    const s = this.s, ld0 = s.ld.to, ld1 = Math.min(LMAX - 0.05, Math.max(Math.min(this.minLd, ld0), ld0 + Math.log(f))), k = Math.exp(ld1 - ld0);
    if (g) { s.tx.to = g.x + (s.tx.to - g.x) * k; s.tz.to = g.z + (s.tz.to - g.z) * k; }
    s.ld.to = ld1;
    const alt = (ld1 - LMIN) / (LMAX - LMIN);
    s.pitch.to = pitchFor(alt, s.pitch.to);
    s.lift.to = 0;
  }
  screenAxes() {
    const az = this.cur.az;
    return { right: { x: Math.cos(az), z: -Math.sin(az) }, up: { x: -Math.sin(az), z: -Math.cos(az) } };
  }
  screenToGround(dx, dy) { const a = this.screenAxes(); return { x: dx * a.right.x - dy * a.up.x, z: dx * a.right.z - dy * a.up.z }; }

  update(dt, camera, noStep) {
    let st;
    if (this.path) {
      const P = this.path;
      if (!noStep) {
        if (P.speed) { const d = P.goal - P.p.to, m = P.speed * dt; P.p.to = Math.abs(d) <= m ? P.goal : P.p.to + Math.sign(d) * m; }
        P.p.step(dt);
      }
      st = this.interp(P.p.v);
      if (P.p.to === P.goal && P.p.rest(2e-3)) {
        const p = this.path; st = this.interp(p.p.to);
        for (const k of KEYS) { this.s[k].v = this.s[k].to = st[k]; this.s[k].vel = 0; }
        this.path = null;
        if (p.goal !== 0 && !p.retracing) this.history.push(p);
        const end = p.goal === 0 ? 'start' : 'end';
        p.onArrive && p.onArrive(end);
        this.onSettle && this.onSettle(p, end);
      }
    } else {
      if (!noStep) for (const k of KEYS) this.s[k].step(dt);
      const s = this.s;
      s.tx.v = Math.max(-1, Math.min(1, s.tx.v)); s.tz.v = Math.max(-1, Math.min(1, s.tz.v));
      st = this.snapshot();
    }
    this._cur = st;
    const D = Math.exp(st.ld);
    const ty = this.h(st.tx, st.tz) + st.lift;
    this.target.set(st.tx, ty, st.tz);
    const cp = Math.cos(st.pitch);
    camera.position.set(st.tx + D * Math.sin(st.az) * cp, ty + D * Math.sin(st.pitch), st.tz + D * Math.cos(st.az) * cp);
    // never under the land
    const g = this.h(camera.position.x, camera.position.z) + D * 0.05;
    if (camera.position.y < g) camera.position.y = g;
    camera.up.set(0, 1, 0);
    camera.lookAt(this.target);
    camera.updateMatrixWorld();
  }
}

export function pitchFor(alt, cur) {
  // orbit looks down steeply, the street looks along the ground
  const t = Math.min(1, Math.max(0, (alt - 0.35) / 0.55));
  const target = 0.3 + (0.56 - 0.3) * (t * t * (3 - 2 * t));
  return cur === undefined ? target : target;
}
