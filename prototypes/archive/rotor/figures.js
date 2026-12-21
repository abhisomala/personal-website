// Figures that show trend as well as value. Every figure animates from a time function, so it can
// be replayed, interrupted or shown at its final state (reduced motion) without stored state.
const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const ease = (p) => 1 - Math.pow(1 - clamp(p, 0, 1), 3);
const css = (n) => getComputedStyle(document.documentElement).getPropertyValue(n).trim();
// damped needle: from -> to, holding `hold` ms at the old value first
function damped(from, to, t, { hold = 380, w = 8.5, z = 0.26 } = {}) {
  const s = Math.max(0, t - hold) / 1000;
  if (s <= 0) return from;
  const wd = w * Math.sqrt(1 - z * z);
  return to + (from - to) * Math.exp(-z * w * s) * (Math.cos(wd * s) + (z * w / wd) * Math.sin(wd * s));
}
const svg = (w, h, inner) => `<svg viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" role="presentation">${inner}</svg>`;
const num = (s) => parseFloat(String(s).replace(/[^0-9.]/g, ''));

// ------------------------------------------------------------ parse a curated figure into a renderer spec
export function specFor(entry) {
  const f = entry.figure, line = entry.line || '';
  let m;
  if ((m = f.match(/^Top (\d+)$/i))) return { type: 'rank', n: +m[1], key: 'Field size is not stated, so the other teams fade out.' };
  if ((m = f.match(/^([\d.]+)ms to ([\d.]+)ms$/))) return { type: 'gauge', from: +m[1], to: +m[2], min: 0, max: 1000, unit: 'ms', ticks: [0, 250, 500, 750, 1000], key: 'The needle settles where it runs now. The ghost marks where it started.' };
  if ((m = f.match(/^([\d.]+)x to ([\d.]+)x$/))) return { type: 'gauge', from: +m[1], to: +m[2], min: 1, max: 100, log: true, unit: 'x', ticks: [1, 2, 5, 10, 20, 50, 100], zero: 'real data', key: 'Log scale. 1x is real data. The ghost marks where it started.' };
  if ((m = f.match(/^(0\.\d+) to (0\.\d+)$/))) return +m[1] > +m[2] ? { type: 'auc', mode: 'drop', from: +m[1], to: +m[2], key: 'ROC-AUC scale. Chance is 0.5. The dark band is the cross-state signal, held fixed.' } : { type: 'auc', mode: 'band', band: [+m[1], +m[2]], key: 'ROC-AUC scale. Chance is 0.5. The needle starts at the unseen-state score and settles in the band.' };
  if ((m = f.match(/^under (\d+) seconds$/i))) { const mm = line.match(/about (\d+) minutes/i); return { type: 'race', bound: +m[1], slow: mm ? +mm[1] * 60 : null, key: 'Time runs 250 times faster here. The 60 s mark is a bound, not a measured time.' }; }
  if ((m = f.match(/^\$([\d.]+)M(\+?)$/))) return { type: 'blocks', n: Math.round(+m[1] * 10), plus: !!m[2], key: `One block is $100,000.${m[2] ? ' The open block is the plus.' : ''}` };
  if ((m = f.match(/^(\d+) to (\d+)$/))) return { type: 'bars', a: +m[1], b: +m[2], la: m[1], lb: m[2], key: 'Bars to scale.' };
  if ((m = f.match(/^(\d+) of (\d+)$/))) return { type: 'dots', n: +m[2], filled: +m[1], check: true, cols: 10, big: true, key: 'One dot per tester.' };
  if ((m = f.match(/^about (\d+)%$/i))) return { type: 'bars', a: 1, b: 1 - m[1] / 100, la: 'before', lb: `about ${m[1]}% less`, fuzzy: true, key: 'Bar lengths show the ratio only.' };
  if ((m = f.match(/^(\d+)%(\+?)$/))) {
    const p = +m[1] / 100;
    if (/\bincrease/i.test(line)) return { type: 'bars', a: 1, b: 1 + p, la: '1x', lb: `${(1 + p).toFixed(1)}x`, key: 'Bar lengths show the ratio only.' };
    if (/\bcut\b/i.test(line)) return { type: 'bars', a: 1, b: 1 - p, la: 'before', lb: `${m[1]}%${m[2]} less`, open: !!m[2], dirDown: true, key: 'Bar lengths show the ratio only.' };
    return { type: 'bars', a: 1, b: 1 + p, la: 'before', lb: `${m[1]}%${m[2]} higher`, open: !!m[2], key: 'Bar lengths show the ratio only.' };
  }
  if ((m = f.match(/^(\d+)ms$/))) return { type: 'cut', ms: +m[1], key: `Only the ${m[1]} ms cut is to scale. The total is not stated.` };
  if ((m = f.match(/^([\d,]+)(\+?)$/))) {
    const n = +m[1].replace(/,/g, ''), plus = !!m[2];
    if (n >= 100000) return { type: 'pixels', n, key: `One cell per datapoint, ${n.toLocaleString('en-US')} drawn. Positions are synthetic.` };
    if (n >= 1000) {
      const k = n / 1000, rem = n % 1000;
      return { type: 'dots', n: Math.ceil(k), part: rem ? rem / 1000 : 0, plus, cols: n > 99000 ? 25 : n > 40000 ? 15 : 19, key: `One dot is 1,000.${plus ? ' The open row is the plus.' : ''}${rem ? ` The last dot is ${rem} of 1,000.` : ''}` };
    }
    return { type: 'dots', n, plus, cols: n > 40 ? 27 : 10, big: n <= 40, key: n > 40 ? 'One dot each.' : '' };
  }
  return { type: 'none' };
}

// ------------------------------------------------------------ renderers
const R = {};
R.gauge = (el, s) => {
  const W = 348, H = 182, cx = 174, cy = 160, r = 124;
  const norm = (v) => (s.log ? Math.log(v / s.min) / Math.log(s.max / s.min) : (v - s.min) / (s.max - s.min));
  const pt = (v, rr = r) => { const a = Math.PI * (1 - clamp(norm(v), 0, 1)); return [cx + rr * Math.cos(a), cy - rr * Math.sin(a)]; };
  const arc = (a, b, rr) => { const [x1, y1] = pt(a, rr), [x2, y2] = pt(b, rr); return `M${x1.toFixed(1)} ${y1.toFixed(1)}A${rr} ${rr} 0 0 1 ${x2.toFixed(1)} ${y2.toFixed(1)}`; };
  const fmt = (v) => (s.unit === 'ms' ? `${Math.round(v)}ms` : `${v < 10 ? v.toFixed(2) : v.toFixed(1)}x`);
  let g = `<path d="${arc(s.min, s.max, r)}" fill="none" stroke="currentColor" stroke-width="3"/>`;
  g += `<path d="${arc(Math.min(s.from, s.to), Math.max(s.from, s.to), r - 14)}" fill="none" style="stroke:var(--faint)" stroke-width="22"/>`;
  for (const t of s.ticks) { const [x1, y1] = pt(t, r), [x2, y2] = pt(t, r + 10), [lx, ly] = pt(t, r + 26 + (norm(t) < 0.02 || norm(t) > 0.98 ? 10 : 0)); g += `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="currentColor" stroke-width="3" stroke-linecap="round"/><text x="${lx}" y="${ly + 5}" font-size="13" text-anchor="middle">${t}${s.unit === 'x' ? 'x' : ''}</text>`; }
  const [gx, gy] = pt(s.from, r - 4);
  g += `<line x1="${cx}" y1="${cy}" x2="${gx}" y2="${gy}" stroke="currentColor" stroke-width="2" stroke-dasharray="5 5" opacity="0.7"/>`;
  g += `<g class="ndl"><line x1="${cx}" y1="${cy}" x2="${cx}" y2="${cy - r + 10}" stroke="currentColor" stroke-width="6" stroke-linecap="round"/></g><circle cx="${cx}" cy="${cy}" r="11" fill="currentColor"/><circle cx="${cx}" cy="${cy}" r="4" style="fill:var(--ground)"/>`;
  g += `<text class="ro" x="${cx - 66}" y="${cy - 18}" font-size="22" font-weight="600" text-anchor="middle"></text>`;
  if (s.zero) { const [zx, zy] = pt(s.min, r + 24); g += `<text class="lbl" x="${zx + 2}" y="${zy + 22}" font-size="12" text-anchor="middle">${s.zero}</text>`; }
  el.innerHTML = svg(W, H, g);
  const ndl = el.querySelector('.ndl'), ro = el.querySelector('.ro');
  return { dur: 2600, draw(t) { const v = damped(s.from, s.to, t); const a = 90 - 180 * (1 - norm(clamp(v, s.min, s.max * 1.08))); ndl.setAttribute('transform', `rotate(${(-a + 0).toFixed(2)} ${cx} ${cy})`); ro.textContent = fmt(Math.max(s.min, v)); } };
};
R.auc = (el, s) => {
  const W = 340, H = 112, x = (v) => 16 + ((v - 0.4) / 0.4) * 308, y0 = 34, y1 = 76;
  const band = s.band || [0.58, 0.64];
  let g = `<line x1="${x(0.4)}" y1="${y1}" x2="${x(0.8)}" y2="${y1}" stroke="currentColor" stroke-width="3"/>`;
  for (let v = 0.4; v <= 0.8001; v += 0.05) { const major = Math.abs((v * 10) % 1) < 0.01 || Math.abs((v * 10) % 1 - 1) < 0.01; g += `<line x1="${x(v)}" y1="${y1}" x2="${x(v)}" y2="${y1 + (major ? 10 : 6)}" stroke="currentColor" stroke-width="${major ? 3 : 2}"/>${major ? `<text x="${x(v)}" y="${y1 + 26}" font-size="13" text-anchor="middle">${v.toFixed(1)}</text>` : ''}`; }
  g += `<line x1="${x(0.5)}" y1="${y0 - 14}" x2="${x(0.5)}" y2="${y1}" stroke="currentColor" stroke-width="2" stroke-dasharray="4 4"/><text class="lbl" x="${x(0.5) - 4}" y="${y0 - 18}" font-size="12" text-anchor="end">chance</text>`;
  g += `<rect class="band" x="${x(band[0])}" y="${y0}" width="${x(band[1]) - x(band[0])}" height="${y1 - y0}" fill="currentColor"/><text class="lbl" x="${(x(band[0]) + x(band[1])) / 2}" y="${y0 - 6}" font-size="12" text-anchor="middle" font-weight="700">cross-state</text>`;
  if (s.mode === 'drop') g += `<line x1="${x(s.from)}" y1="${y0}" x2="${x(s.from)}" y2="${y1}" stroke="currentColor" stroke-width="2" stroke-dasharray="4 4"/><text class="lbl" x="${x(s.from)}" y="${y0 - 6}" font-size="12" text-anchor="middle">in-sample</text>`;
  g += `<g class="ndl"><line x1="0" y1="${y0 - 4}" x2="0" y2="${y1}" stroke="currentColor" stroke-width="5"/><path d="M-8 ${y0 - 14}h16l-8 10z" fill="currentColor"/><rect x="-1" y="${y0}" width="2" height="${y1 - y0}" style="fill:var(--ground)"/></g>`;
  g += `<text class="ro" x="${W - 4}" y="${y0 - 18}" font-size="15" font-weight="600" text-anchor="end"></text>`;
  el.innerHTML = svg(W, H, g);
  const ndl = el.querySelector('.ndl'), ro = el.querySelector('.ro'), bandEl = el.querySelector('.band');
  const from = s.mode === 'drop' ? s.from : 0.512, to = s.mode === 'drop' ? s.to : (band[0] + band[1]) / 2;
  return { dur: 2700, draw(t) {
    const v = damped(from, to, t, { w: 7, z: 0.3, hold: 450 });
    ndl.setAttribute('transform', `translate(${x(v).toFixed(2)} 0)`);
    ro.textContent = s.mode === 'drop' ? `AUC ${v.toFixed(3)}` : (t > 1700 ? `AUC ${band[0]} to ${band[1]}` : `AUC ${v.toFixed(3)}`);
    bandEl.style.opacity = s.mode === 'drop' ? 0.9 : (0.25 + 0.65 * ease((t - 600) / 1200)).toFixed(3);
  } };
};
R.race = (el, s) => {
  const W = 340, H = 108, X0 = 112, X1 = 330, slow = s.slow || 600, x = (sec) => X0 + (sec / slow) * (X1 - X0);
  let g = `<text class="lbl" x="0" y="34" font-size="13">screen reader</text><text class="lbl" x="0" y="72" font-size="13" font-weight="700">OpenSight</text>`;
  g += `<rect class="b1" x="${X0}" y="20" height="20" width="0" fill="currentColor"/><rect class="b1f" x="${x(slow * 0.93)}" y="20" height="20" width="${x(slow * 1.0) - x(slow * 0.93)}" fill="url(#fz)" opacity="0"/>`;
  g += `<defs><linearGradient id="fz"><stop offset="0" stop-color="currentColor"/><stop offset="1" stop-color="currentColor" stop-opacity="0"/></linearGradient><pattern id="hz" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="3" height="6" fill="currentColor"/></pattern></defs>`;
  g += `<rect class="b2" x="${X0}" y="58" height="20" width="0" fill="url(#hz)" stroke="currentColor" stroke-width="2"/><path d="M${x(s.bound)} 52v32" stroke="currentColor" stroke-width="3"/><text x="${x(s.bound) + 6}" y="73" font-size="13" font-weight="600">under ${s.bound} s</text>`;
  g += `<line x1="${X0}" y1="94" x2="${X1}" y2="94" stroke="currentColor" stroke-width="2"/>`;
  for (let mnt = 0; mnt <= slow / 60; mnt += 2) g += `<line x1="${x(mnt * 60)}" y1="94" x2="${x(mnt * 60)}" y2="100" stroke="currentColor" stroke-width="2"/><text x="${x(mnt * 60)}" y="108" font-size="11" text-anchor="middle">${mnt}m</text>`;
  g += `<text class="ro" x="${X1}" y="12" font-size="13" text-anchor="end"></text>`;
  el.innerHTML = svg(W, H + 2, g);
  const b1 = el.querySelector('.b1'), b1f = el.querySelector('.b1f'), b2 = el.querySelector('.b2'), ro = el.querySelector('.ro');
  return { dur: 2700, draw(t) {
    const sec = clamp(t / 2400, 0, 1) * slow;
    b1.setAttribute('width', Math.max(0, x(Math.min(sec, slow * 0.93)) - X0));
    b1f.setAttribute('opacity', sec >= slow * 0.93 ? 1 : 0);
    b2.setAttribute('width', Math.max(0, x(Math.min(sec, s.bound * 0.98)) - X0));
    const mm = Math.floor(sec / 60), ss = Math.floor(sec % 60);
    ro.textContent = t >= 2400 ? 'about 10:00 against under 1:00' : `${mm}:${String(ss).padStart(2, '0')}`;
  } };
};
R.dots = (el, s) => {
  const r = s.big ? 9 : s.n > 120 ? 4.4 : 6, gap = s.big ? 26 : s.n > 120 ? 12 : 17, cols = s.cols;
  const extra = s.plus ? Math.min(cols, s.big ? 3 : 8) : 0, total = s.n + extra;
  const rows = Math.ceil(total / cols), W = cols * gap + 4, H = rows * gap + 4;
  let g = '', dots = [];
  for (let i = 0; i < total; i++) {
    const cx = (i % cols) * gap + gap / 2 + 2, cy = Math.floor(i / cols) * gap + gap / 2 + 2;
    if (i >= s.n) { g += `<circle cx="${cx}" cy="${cy}" r="${r - 1}" fill="none" stroke="currentColor" stroke-width="1.6" stroke-dasharray="2.5 2.5" opacity="${(1 - (i - s.n) / extra) * 0.9}"/>`; continue; }
    const last = i === s.n - 1 && s.part;
    if (last) {
      const a = s.part * Math.PI * 2, lx = cx + r * Math.sin(a), ly = cy - r * Math.cos(a);
      g += `<g class="d"><circle cx="${cx}" cy="${cy}" r="${r - 0.8}" fill="none" stroke="currentColor" stroke-width="1.6"/><path d="M${cx} ${cy}V${cy - r}A${r} ${r} 0 ${s.part > 0.5 ? 1 : 0} 1 ${lx.toFixed(2)} ${ly.toFixed(2)}Z" fill="currentColor"/></g>`;
    } else if (s.check && i < s.filled) g += `<g class="d"><circle cx="${cx}" cy="${cy}" r="${r}" fill="currentColor"/><path d="M${cx - 4} ${cy}l3 3l5-6" fill="none" style="stroke:var(--ground)" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></g>`;
    else g += `<circle class="d" cx="${cx}" cy="${cy}" r="${r}" fill="currentColor"/>`;
  }
  el.innerHTML = svg(W, H, g);
  dots = [...el.querySelectorAll('.d')];
  const dur = clamp(500 + s.n * 6, 700, 1700);
  return { dur: dur + 100, draw(t) { const shown = Math.floor(dots.length * Math.pow(clamp(t / dur, 0, 1), 1.35) + 1e-9); dots.forEach((d, i) => (d.style.opacity = i < shown ? 1 : 0.12)); } };
};
R.bars = (el, s) => {
  const W = 360, H = 86, X0 = 2, max = Math.max(s.a, s.b) * 1.02, sc = (v) => (v / max) * 210;
  let g = `<rect x="${X0}" y="10" height="24" width="${sc(s.a)}" style="fill:var(--faint)" stroke="currentColor" stroke-width="2"/><text class="lbl" x="${X0 + sc(s.a) + 10}" y="27" font-size="14">${esc(s.la)}</text>`;
  g += `<rect class="b" x="${X0}" y="48" height="24" width="${sc(s.a)}" fill="currentColor"/>`;
  if (s.fuzzy) g += `<rect class="fz" y="48" height="24" width="14" fill="currentColor" opacity="0.3"/>`;
  g += `<g class="tag">${s.open ? `<path d="M0 60h18m-7-7l7 7l-7 7" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" transform="${s.dirDown ? 'translate(18 0) scale(-1 1)' : ''}"/>` : ''}<text class="lbl" x="${s.open ? 26 : 0}" y="65" font-size="14" font-weight="700">${esc(s.lb)}</text></g>`;
  el.innerHTML = svg(W, H, g);
  const b = el.querySelector('.b'), tag = el.querySelector('.tag'), fz = el.querySelector('.fz');
  return { dur: 2000, draw(t) {
    const v = damped(s.a, s.b, t, { hold: 300, w: 9, z: 0.42 }), w = Math.max(2, sc(v));
    b.setAttribute('width', w.toFixed(1));
    tag.setAttribute('transform', `translate(${(X0 + w + (s.fuzzy ? 22 : 8)).toFixed(1)} 0)`);
    if (fz) fz.setAttribute('x', (X0 + w).toFixed(1));
  } };
};
R.cut = (el, s) => {
  const W = 340, H = 60, X0 = 4, px = 0.7;
  let g = `<rect x="${X0}" y="16" width="${W - 30}" height="24" fill="none" stroke="currentColor" stroke-width="2" stroke-dasharray="6 5"/><text class="lbl" x="${X0}" y="58" font-size="12">inference time, total not stated</text>`;
  g += `<g class="blk"><rect x="${W - 30 - s.ms * px}" y="16" width="${s.ms * px}" height="24" fill="currentColor"/><text x="${W - 30 - s.ms * px / 2}" y="33" font-size="13" font-weight="600" text-anchor="middle" style="fill:var(--ground)">−${s.ms} ms</text></g>`;
  el.innerHTML = svg(W, H, g);
  const blk = el.querySelector('.blk');
  return { dur: 1600, draw(t) { const p = ease((t - 350) / 1000); blk.setAttribute('transform', `translate(${(p * 40).toFixed(1)} ${(p * -10).toFixed(1)})`); blk.style.opacity = (1 - p * 0.75).toFixed(2); } };
};
R.blocks = (el, s) => {
  const bw = 15, gap = 3, n = s.n + (s.plus ? 1 : 0), W = n * (bw + gap) + 2, H = 46;
  let g = '';
  for (let i = 0; i < n; i++) g += i < s.n ? `<rect class="k" x="${i * (bw + gap) + 1}" y="6" width="${bw}" height="34" rx="3" fill="currentColor"/>` : `<rect x="${i * (bw + gap) + 1.5}" y="6.5" width="${bw - 1}" height="33" rx="3" fill="none" stroke="currentColor" stroke-width="1.6" stroke-dasharray="3 3"/>`;
  el.innerHTML = svg(W, H, g);
  const ks = [...el.querySelectorAll('.k')];
  return { dur: 1300, draw(t) { ks.forEach((k, i) => { const p = ease((t - i * 55) / 260); k.setAttribute('transform', `translate(0 ${((1 - p) * 14).toFixed(1)})`); k.style.opacity = p.toFixed(2); }); } };
};
R.rank = (el, s) => {
  const W = 340, H = 58, field = 26;
  let g = '';
  for (let i = 0; i < field; i++) {
    const x = 10 + i * 12.4, top = i < s.n;
    g += top ? `<g class="tp"><rect x="${-12 + i * 32}" y="6" width="28" height="40" rx="6" fill="currentColor"/><text x="${2 + i * 32}" y="32" font-size="16" font-weight="700" text-anchor="middle" style="fill:var(--ground)">${i + 1}</text></g>` : `<rect class="fd" x="${x + 92}" y="${18}" width="8" height="16" rx="2" fill="currentColor" opacity="${(0.55 * (1 - i / field)).toFixed(2)}"/>`;
  }
  el.innerHTML = svg(W, H, `<g transform="translate(14 0)">${g}</g>`);
  const tp = [...el.querySelectorAll('.tp')], fd = [...el.querySelectorAll('.fd')];
  return { dur: 1500, draw(t) {
    fd.forEach((r, i) => (r.style.opacity = ease((t - i * 18) / 300) * (0.55 * (1 - (i + s.n) / field))));
    tp.forEach((r, i) => { const p = ease((t - 520 - (s.n - 1 - i) * 140) / 420); r.setAttribute('transform', `translate(0 ${((1 - p) * 18).toFixed(1)})`); r.style.opacity = p; });
  } };
};
R.pixels = (el, s) => {
  const w = 400, h = Math.ceil(s.n / 400);
  el.innerHTML = `<canvas class="px" width="${w}" height="${h}" style="width:${w}px;max-width:100%"></canvas>`;
  const cv = el.querySelector('canvas'), ctx = cv.getContext('2d');
  let img = null;
  // synthetic field: value noise, a few warm cores, a diagonal swath edge (illustrative only)
  const field = new Float32Array(w * h);
  const hash = (x, y) => { let n = x * 374761393 + y * 668265263; n = (n ^ (n >> 13)) * 1274126177; return ((n ^ (n >> 16)) >>> 0) / 4294967295; };
  const vn = (x, y) => { const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi, sx = xf * xf * (3 - 2 * xf), sy = yf * yf * (3 - 2 * yf); const a = hash(xi, yi), b = hash(xi + 1, yi), c = hash(xi, yi + 1), d = hash(xi + 1, yi + 1); return a + (b - a) * sx + (c - a) * sy + (a - b - c + d) * sx * sy; };
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    let v = 0, amp = 0.55, fq = 1 / 48; for (let o = 0; o < 4; o++) { v += amp * vn(x * fq, y * fq); amp *= 0.5; fq *= 2; }
    const core = Math.exp(-(((x - 120) ** 2) / 900 + ((y - 90) ** 2) / 500)) + 0.8 * Math.exp(-(((x - 290) ** 2) / 1400 + ((y - 170) ** 2) / 700));
    field[y * w + x] = clamp(v * 0.75 + core * 0.7 + (hash(x, y) - 0.5) * 0.18, 0, 1);
  }
  function paint() {
    const ink = css('--ink') || '#000', gr = css('--ground') || '#fff';
    const p = (c) => { const d = document.createElement('canvas').getContext('2d'); d.fillStyle = c; d.fillRect(0, 0, 1, 1); return d.getImageData(0, 0, 1, 1).data; };
    const I = p(ink), G = p(gr);
    img = ctx.createImageData(w, h);
    for (let i = 0; i < w * h; i++) { const a = Math.pow(field[i], 1.6); img.data[i * 4] = G[0] + (I[0] - G[0]) * a; img.data[i * 4 + 1] = G[1] + (I[1] - G[1]) * a; img.data[i * 4 + 2] = G[2] + (I[2] - G[2]) * a; img.data[i * 4 + 3] = 255; }
  }
  return { dur: 1500, draw(t) { if (!img) paint(); const rows = Math.round(h * ease(t / 1400)); ctx.fillStyle = css('--ground'); ctx.fillRect(0, 0, w, h); if (rows > 0) ctx.putImageData(img, 0, 0, 0, 0, w, rows); if (rows < h) { ctx.fillStyle = css('--ink'); ctx.fillRect(0, rows, w, 2); } }, repaint() { img = null; } };
};
R.none = (el) => { el.remove(); return { dur: 0, draw() {} }; };

export function buildFigure(spec, el) {
  const r = (R[spec.type] || R.none)(el, spec);
  let t0 = -1;
  return {
    play(now) { t0 = now; r.draw(0); },
    frame(now) { if (t0 < 0) return false; const t = now - t0; if (t >= r.dur) { r.draw(r.dur * 20); t0 = -1; return false; } r.draw(t); return true; },
    final() { r.repaint?.(); r.draw(r.dur * 20); t0 = -1; },
  };
}

// ------------------------------------------------------------ live project figures
export function buildLive(id, el, p) {
  if (id === 'opensight') return livePipe(el, p, true);
  if (id === 'serenade') return livePipe(el, p, false);
  if (id === 'wildfire') return liveFire(el);
  if (id === 'algae') return liveRoc(el, p);
  return { start() {}, frame() { return false; }, running: () => false };
}

function livePipe(el, p, reasoning) {
  const detail = Object.fromEntries((p.pipelineDetail || []).map((d) => [d.stage, d.tech]));
  const arrow = '<div class="arrow"><svg width="18" height="14" viewBox="0 0 18 14" aria-hidden="true"><path d="M9 1v10m-6-5l6 6l6-6" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/></svg></div>';
  const stages = p.pipeline.map((s, i) => `<div class="st" data-say="${esc(`${s}. ${detail[s] || ''}`)}"><b>${esc(s)}</b>${detail[s] ? `<span>${esc(detail[s])}</span>` : ''}</div>${i < p.pipeline.length - 1 ? arrow : ''}`).join('');
  const steps = reasoning && p.reasoningSteps ? `<div class="flow"><p class="flow-h">Reasoning flow</p><ol>${p.reasoningSteps.map((s, i) => `<li data-i="${i}"><span class="n">${i + 1}</span>${esc(s)}<em></em></li>`).join('')}</ol></div>` : '';
  el.innerHTML = `<div class="pipe">${stages}</div>${steps}<p class="live-note">${reasoning ? 'The four stages are the code’s real pipeline. The reasoning flow is the app’s own panel. Flick through the stages in Projects.' : 'The four stages of the hackathon pipeline.'}</p>`;
  const st = [...el.querySelectorAll('.st')], li = [...el.querySelectorAll('.flow li')];
  let t0 = -1, manual = -1;
  const paint = (i) => st.forEach((s, j) => s.classList.toggle('lit', j === i));
  return {
    light(i) { manual = i; paint(i); },
    start() { t0 = performance.now(); },
    running: () => t0 >= 0,
    frame(now) {
      const t = now - t0, step = 420;
      const i = Math.floor(t / step);
      if (manual < 0) paint(i < st.length ? i : -1);
      li.forEach((x, j) => { const k = Math.floor((t - st.length * step * 0.4) / 360); x.classList.toggle('on', j === k); x.classList.toggle('done', j < k); x.querySelector('em').textContent = j < k ? 'done' : j === k ? 'active' : ''; });
      if (t > Math.max(st.length * step, st.length * step * 0.4 + li.length * 360 + 400)) { t0 = -1; paint(manual); return false; }
      return true;
    },
  };
}

function liveFire(el) {
  const W = 168, H = 96;
  el.innerHTML = `<canvas class="px hit" width="${W}" height="${H}" style="width:504px;max-width:100%;cursor:crosshair" aria-label="Spread figure. Click to light a new fire."></canvas><p class="live-note">Illustration. Simulated spread on synthetic terrain with an east wind, not the trained model's output. Click or tap the figure to light a fire.</p>`;
  const cv = el.querySelector('canvas'), ctx = cv.getContext('2d');
  const fuel = new Float32Array(W * H), st = new Uint8Array(W * H), age = new Uint8Array(W * H);
  const hash = (x, y) => { let n = x * 374761393 + y * 668265263; n = (n ^ (n >> 13)) * 1274126177; return ((n ^ (n >> 16)) >>> 0) / 4294967295; };
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const ridge = Math.sin(x / 11 + Math.sin(y / 9) * 1.4) * 0.25; fuel[y * W + x] = clamp(0.55 + ridge + (hash(x, y) - 0.5) * 0.5 - (Math.abs(y - 62 - Math.sin(x / 14) * 8) < 2.2 ? 0.9 : 0), 0, 1); }
  let img = ctx.createImageData(W, H), last = 0, live = false, tStart = 0, I, G;
  const colours = () => { const p = (c) => { const d = document.createElement('canvas').getContext('2d'); d.fillStyle = c; d.fillRect(0, 0, 1, 1); return d.getImageData(0, 0, 1, 1).data; }; I = p(css('--ink')); G = p(css('--ground')); };
  function reset() { st.fill(0); age.fill(0); }
  function ignite(cx, cy) { for (let y = -2; y <= 2; y++) for (let x = -2; x <= 2; x++) { const i = (cy + y) * W + cx + x; if (cx + x >= 0 && cx + x < W && cy + y >= 0 && cy + y < H && fuel[i] > 0.1) st[i] = 1; } live = true; tStart = performance.now(); }
  function stepSim() {
    const next = st.slice();
    let burning = 0;
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const i = y * W + x;
      if (st[i] === 1) { burning++; if (++age[i] > 3) next[i] = 2; continue; }
      if (st[i] !== 0 || fuel[i] < 0.1) continue;
      let p = 0;
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { if (!dx && !dy) continue; const xx = x + dx, yy = y + dy; if (xx < 0 || yy < 0 || xx >= W || yy >= H) continue; if (st[yy * W + xx] === 1) p += 0.13 * (1 - 0.55 * dx) * (dx && dy ? 0.7 : 1); }
      if (p && hash(x + ((performance.now() * 7) | 0), y) < p * fuel[i] * 1.6) next[i] = 1;
    }
    st.set(next);
    return burning;
  }
  function draw() {
    if (!I) colours();
    for (let i = 0; i < W * H; i++) {
      let a;
      if (st[i] === 1) a = 1; else if (st[i] === 2) a = 0.42; else a = (Math.floor(i / W) + (i % W)) % 3 === 0 ? fuel[i] * 0.28 : fuel[i] * 0.06;
      img.data[i * 4] = G[0] + (I[0] - G[0]) * a; img.data[i * 4 + 1] = G[1] + (I[1] - G[1]) * a; img.data[i * 4 + 2] = G[2] + (I[2] - G[2]) * a; img.data[i * 4 + 3] = 255;
    }
    ctx.putImageData(img, 0, 0);
  }
  cv.addEventListener('click', (e) => { const r = cv.getBoundingClientRect(); ignite(Math.floor(((e.clientX - r.left) / r.width) * W), Math.floor(((e.clientY - r.top) / r.height) * H)); last = 0; window.dispatchEvent(new Event('rotor:kick')); });
  draw();
  return {
    start() { reset(); ignite(14, 40); },
    running: () => live,
    frame(now) { if (now - last > 50) { last = now; const b = stepSim(); draw(); if (!b || now - tStart > 9000) live = false; } return live; },
    redraw() { I = null; draw(); },
  };
}

// standard normal CDF and inverse, for binormal ROC curves with a given AUC
const erf = (x) => { const t = 1 / (1 + 0.3275911 * Math.abs(x)); const y = 1 - (((((1.061405429 * t - 1.453152027) * t) + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t * Math.exp(-x * x); return x >= 0 ? y : -y; };
const Phi = (x) => 0.5 * (1 + erf(x / Math.SQRT2));
function PhiInv(p) { let lo = -8, hi = 8; for (let i = 0; i < 60; i++) { const m = (lo + hi) / 2; if (Phi(m) < p) lo = m; else hi = m; } return (lo + hi) / 2; }
function rocPts(auc, S) { const a = Math.SQRT2 * PhiInv(auc); const pts = []; for (let i = 0; i <= 40; i++) { const f = Math.pow(i / 40, 2.2); const t = f <= 0 ? 0 : f >= 1 ? 1 : Phi(a + PhiInv(f)); pts.push([f * S, S - t * S]); } return pts; }
const pathOf = (pts, o) => 'M' + pts.map(([x, y]) => `${(x + o).toFixed(1)} ${(y + 6).toFixed(1)}`).join('L');

function liveRoc(el, p) {
  const m = p.metrics || [], vals = m.map((x) => x.value);
  const hi = num(vals[0]) || 0.761, lo = num(vals[1]) || 0.512, band = String(vals[2] || '0.58–0.64').split(/[–-]/).map(num);
  const S = 240, O = 34;
  const up = rocPts(band[1], S), dn = rocPts(band[0], S);
  const bandPath = pathOf(up, O) + 'L' + [...dn].reverse().map(([x, y]) => `${(x + O).toFixed(1)} ${(y + 6).toFixed(1)}`).join('L') + 'Z';
  let g = `<rect x="${O}" y="6" width="${S}" height="${S}" fill="none" stroke="currentColor" stroke-width="2.5"/><path d="M${O} ${S + 6}L${O + S} 6" stroke="currentColor" stroke-width="2" stroke-dasharray="5 5"/>`;
  g += `<path class="bd" d="${bandPath}" fill="currentColor" opacity="0"/><path class="cv" fill="none" stroke="currentColor" stroke-width="4" stroke-linejoin="round"/><path class="gh" d="${pathOf(rocPts(hi, S), O)}" fill="none" stroke="currentColor" stroke-width="2" stroke-dasharray="3 5" opacity="0"/>`;
  g += `<text x="${O + S / 2}" y="${S + 32}" font-size="12" text-anchor="middle" class="lbl">false positive rate</text><text x="12" y="${S / 2 + 6}" font-size="12" text-anchor="middle" class="lbl" transform="rotate(-90 12 ${S / 2 + 6})">true positive rate</text>`;
  g += `<text class="ro" x="${O + S - 8}" y="${S - 8}" font-size="15" font-weight="600" text-anchor="end"></text>`;
  el.innerHTML = `${svg(S + O + 8, S + 40, g)}<p class="live-note">Illustration. Curve shapes are synthetic, drawn to match the repo's reported AUCs: ${esc(vals[0])} in-sample, ${esc(vals[1])} on unseen states, ${esc(vals[2])} across states (dark band).</p>`;
  const cv = el.querySelector('.cv'), gh = el.querySelector('.gh'), bd = el.querySelector('.bd'), ro = el.querySelector('.ro');
  let t0 = -1;
  const draw = (t) => {
    const k = ease((t - 700) / 1300), auc = hi + (lo - hi) * k;
    cv.setAttribute('d', pathOf(rocPts(auc, S), O));
    gh.setAttribute('opacity', k > 0.05 ? 0.8 : 0);
    bd.setAttribute('opacity', (0.85 * ease((t - 2000) / 700)).toFixed(2));
    ro.textContent = t < 2000 ? `AUC ${auc.toFixed(3)}` : `band ${vals[2]}`;
  };
  draw(0);
  return { start() { t0 = performance.now(); }, running: () => t0 >= 0, frame(now) { const t = now - t0; draw(Math.min(t, 2800)); if (t > 2800) { t0 = -1; return false; } return true; }, redraw() { draw(2800); } };
}

// ------------------------------------------------------------ sound (opt-in)
let ac = null, on = false;
const voice = () => window.speechSynthesis;
function blip(freq, dur, type = 'sine', gain = 0.12, at = 0) {
  if (!on || !ac) return;
  const t = ac.currentTime + at, o = ac.createOscillator(), g = ac.createGain();
  o.type = type; o.frequency.setValueAtTime(freq, t);
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(gain, t + 0.004); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(ac.destination); o.start(t); o.stop(t + dur + 0.02);
}
export const sound = {
  enable(v) { on = v; if (v && !ac) { try { ac = new (window.AudioContext || window.webkitAudioContext)(); } catch { ac = null; } } if (v) ac?.resume?.(); else voice()?.cancel(); },
  tick(i = 0) { blip(1500 + i * 70, 0.035, 'square', 0.05); },
  bonk() { blip(170, 0.12, 'sine', 0.18); },
  chime(at = 0) { blip(1046.5, 0.9, 'sine', 0.16, at); blip(2093, 0.5, 'sine', 0.05, at); },
  // the old latency, then the new one: two pairs of chimes, 900 ms apart, then 500 ms apart
  latency(from = 900, to = 500) { this.chime(0); this.chime(from / 1000); this.chime(from / 1000 + 0.9); this.chime(from / 1000 + 0.9 + to / 1000); },
  say(text) { if (!on || !voice()) return; voice().cancel(); const u = new SpeechSynthesisUtterance(text); u.rate = 1.1; voice().speak(u); },
  stopSpeech() { voice()?.cancel(); },
  get on() { return on; },
};
