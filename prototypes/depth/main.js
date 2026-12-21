import * as C from '../shared/content.js';

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const ss = (v, a = 0, b = 1) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
const lerp = (a, b, t) => a + (b - a) * t;

/* content.js is the source of truth. The HTML holds the same text for readers without JS. */
for (const el of $$('[data-f]')) {
  const v = el.dataset.f.split('.').reduce((o, k) => Array.isArray(o) ? (o.find(x => x.id === k) ?? o[+k]) : o?.[k], C);
  if (typeof v === 'string') el.textContent = v;
}

/* copy email, in both modes */
const end = $('.end'), hint = $('.hint');
$('.email').addEventListener('click', () => navigator.clipboard.writeText(C.contact.email).then(
  () => { hint.textContent = 'Copied'; end.classList.add('copied'); },
  () => { hint.textContent = 'Copying did not work. Select the address to copy it.'; }));

const reduced = matchMedia('(prefers-reduced-motion: reduce)');
reduced.addEventListener('change', () => location.reload());
if (!reduced.matches && CSS.supports('transform-style', 'preserve-3d')) depth();

async function depth() {
  await Promise.all([document.fonts.load('750 100px Anybody', '10min<sx.@'), document.fonts.load('400 12px "Martian Mono"')]).catch(() => {});
  document.documentElement.classList.add('depth');
  history.scrollRestoration = 'manual';

  const T = .5; // transition window, in viewport heights
  let U = 800, W = 0, H = 0, mobile = false, total = 0;
  const REST = {hero:0, opensight:.67, comsail:.66, algae:.72, vtnlp:.64, wildfire:.6, serenade:.5, work:.48, education:.52, impact:.27, contact:1};
  const chapters = $$('.ch').map((el, i) => {
    const len = +el.dataset.len;
    el.style.setProperty('--len', len);
    return {el, i, id:el.id, len, name:el.dataset.name, stage:$('.stage', el), live:null, start:0};
  });
  for (const c of chapters) { c.start = total; total += c.len; }
  const last = chapters.at(-1);
  const restOf = c => c === last ? total - 1 : c.start + c.len * REST[c.id];

  /* ── building blocks ── */
  const put = (el, z, o, x = 0, y = 0, extra = '') => {
    el.style.transform = `translate3d(${x}px,${y}px,${Math.min(z, 420)}px) ${extra}`;
    el.style.opacity = o < .004 ? 0 : o > .996 ? 1 : o.toFixed(3);
    el.style.visibility = o < .004 && !el.matches('.end') ? 'hidden' : ''; // hidden controls must stay tabbable
  };
  const on = (el, v) => el && el.classList.toggle('on', v);

  /* per-character roll. digits run up to their value, everything else rises in */
  function odo(el) {
    const text = el.textContent;
    el.textContent = '';
    const sr = Object.assign(document.createElement('span'), {className:'sr', textContent:text});
    const o = document.createElement('span'); o.className = 'odo'; o.setAttribute('aria-hidden', 'true');
    [...text].forEach((ch, i) => {
      const col = document.createElement('i'), strip = document.createElement('span');
      const seq = /\d/.test(ch) ? Array.from({length:+ch + 1}, (_, k) => k) : [ch];
      strip.style.setProperty('--n', seq.length - 1); strip.style.setProperty('--i', i);
      for (const g of seq) strip.append(Object.assign(document.createElement('s'), {textContent:g === ' ' ? '\u00a0' : g}));
      col.append(strip); o.append(col);
    });
    el.append(sr, o);
    return el;
  }

  /* numerals never wrap: squeeze wdth first, then size */
  function fit(el, wdth, maxW = W * (mobile ? .9 : .86), size = mobile || H > W ? Math.min(H * .22, 300) : Math.min(Math.max(96, W * .24), 380, H * .36)) {
    let w = wdth;
    el.style.fontSize = size + 'px';
    const set = () => el.style.fontVariationSettings = `"wdth" ${w}, "wght" 750`;
    for (set(); el.offsetWidth > maxW && w > 52; set()) w = Math.max(52, w - 7);
    if (el.offsetWidth > maxW) el.style.fontSize = size * maxW / el.offsetWidth + 'px';
    el.wdth = el.cur = w;
    return el;
  }
  const squeeze = (el, v) => {
    const w = Math.round(el.wdth - Math.min(12, Math.abs(v) * 3));
    if (w !== el.cur) { el.cur = w; el.style.fontVariationSettings = `"wdth" ${w}, "wght" 750`; }
  };

  /* ── one scene per chapter ── */
  const scene = {};

  /* hero */
  {
    const c = chapters[0], name = $('.name', c.stage), role = $('.who-is', c.stage), line = $('.line', c.stage);
    scene.hero = {draw({s}) {
      const f = ss(s, .02, 1.15);
      put(name, f * 170 + nudge * .25, 1 - ss(s, .75, 1.18), 0, -f * H * .14);
      put(role, f * 300, 1 - ss(s, .2, .9));
      put(line, f * 200, 1 - ss(s, .1, .8));
    }};
  }

  /* OpenSight: the ten minutes split along the baseline, fly through the gap */
  {
    const c = chapters[1], st = c.stage, before = $('.before', st), after = $('.after', st);
    const text = $('.text', st), pre = $('.pre', st), post = $('.post', st), hair = $('.hair', st), bar = $('i', hair);
    before.classList.add('sl', 'ghosted'); after.classList.add('sl'); odo(after);
    const halves = ['inset(-20% -5% 38% -5%)', 'inset(62% -5% -20% -5%)'].map(clip => {
      const h = document.createElement('span');
      h.className = 'num sl copy'; h.setAttribute('aria-hidden', 'true'); h.textContent = before.textContent; h.style.clipPath = clip;
      st.append(h); return h;
    });
    scene.opensight = {
      after, fit() { fit(before, 150); halves.forEach(h => { h.style.cssText += `;font-size:${before.style.fontSize};font-variation-settings:${before.style.fontVariationSettings}`; h.wdth = h.cur = before.wdth; }); fit(after, 62); },
      draw({p, inn, z, o, v}) {
        const u = ss(p, .28, .52), creep = (p - .5) * 70;
        const zb = z + creep + u * 420, ob = o * (1 - ss(u, .3, .82));
        halves.forEach((h, k) => { put(h, zb, k ? o * (1 - ss(u, .05, .42)) : ob, 0, k ? u * H * .12 : -u * H * .34); squeeze(h, v); });
        put(after, z + creep - 700 * (1 - u), o * ss(u, .3, .95)); squeeze(after, v);
        on(after, u > .4);
        const set = inn > .6;
        on(text, set); on(pre, set && p < .26); on(post, inn > .96 && p > .5);
        hair.style.opacity = ss(u, .8, 1) * o; bar.style.transform = `scaleX(${ss(p, .46, .72)})`;
      }};
  }

  /* CoMSAIL: eight tiles out of register, stitched by scrolling */
  {
    const c = chapters[2], st = c.stage, before = $('.before', st), after = $('.after', st);
    const text = $('.text', st), pre = $('.pre', st), post = $('.post', st);
    before.classList.add('sl', 'ghosted'); after.classList.add('sl');
    const J = [[-.11,-.09,150,-7],[.04,-.2,-120,5],[-.02,-.06,90,-3],[.13,-.13,-160,8],[-.14,.12,-90,6],[.02,.17,160,-5],[.05,.08,-140,4],[.12,.15,110,-8]];
    let tiles = [];
    function build() {
      tiles.forEach(t => t.el.remove());
      const nx = mobile ? 2 : 4, ny = 2;
      tiles = Array.from({length:nx * ny}, (_, k) => {
        const x = k % nx, y = k / nx | 0;
        const el = document.createElement('span'); el.className = 'num sl tile'; el.setAttribute('aria-hidden', 'true');
        el.innerHTML = `<span class="roll"><b>${before.textContent}</b><b>${after.textContent}</b></span>`;
        const t = x * 100 / nx, l = y * 50;
        el.style.clipPath = `inset(${y ? 50 : -20}% ${x === nx - 1 ? -5 : 100 - (x + 1) * 100 / nx}% ${y ? -20 : 49.8}% ${x ? t - .2 : -5}%)`;
        const seam = document.createElement('span'); seam.className = 'seam';
        seam.style.cssText = `left:${t}%;width:${100 / nx}%;top:${l}%;height:50%`;
        el.append(seam); st.append(el);
        const j = J[mobile ? [0, 3, 4, 7][k] : k].map((n, i) => i < 2 ? n * .6 : n);
        return {el, seam, j};
      });
    }
    scene.comsail = {
      after, fit() {
        build();
        fit(before, 135); fit(after, 100);
        const size = Math.min(parseFloat(before.style.fontSize), parseFloat(after.style.fontSize));
        const wdth = Math.min(before.wdth, after.wdth); // one common setting, never wider than either fit
        after.wdth = after.cur = wdth;
        tiles.forEach(({el}) => { el.style.fontSize = size + 'px'; el.style.fontVariationSettings = `"wdth" ${wdth}, "wght" 750`; el.wdth = el.cur = wdth; el.style.width = 'max-content'; });
        after.style.fontSize = size + 'px'; after.style.fontVariationSettings = tiles[0].el.style.fontVariationSettings;
      },
      draw({p, inn, z, o, v}) {
        const u = ss(p, .08, .42), k = 1 - u, set = p > .46, creep = (p - .5) * 80, size = parseFloat(tiles[0].el.style.fontSize);
        const whole = p > .56; // once stitched, one glyph: no hairline where the tiles meet
        tiles.forEach(({el, seam, j}) => {
          put(el, z + creep + k * j[2], whole ? 0 : o, k * j[0] * size * 1.3, k * j[1] * size * 1.3, `rotate(${k * j[3]}deg)`);
          el.classList.toggle('set', set); seam.style.opacity = (1 - ss(p, .3, .44)) * .7;
          squeeze(el, v);
        });
        put(after, z + creep, whole ? o : 0); squeeze(after, v);
        const ready = inn > .6;
        on(text, ready); on(pre, ready && p < .36); on(post, inn > .96 && p > .48);
      }};
  }

  /* Algae: the inflated number falls, the honest one lands */
  {
    const c = chapters[3], st = c.stage, before = $('.before', st), after = $('.after', st);
    const text = $('.text', st), pre = $('.pre', st), post = $('.post', st), u1 = $('.u-pre', st), u2 = $('.u-post', st);
    before.classList.add('sl'); after.classList.add('sl'); odo(after);
    before.innerHTML = `<span><span>${before.textContent}</span></span>`;
    scene.algae = {
      after, fit() { fit(before, 110, W * .8); fit(after, 110, W * .8); },
      draw({p, inn, z, o, v}) {
        const cracked = p > .5;
        st.classList.toggle('cracked', cracked);
        put(before, z - 90 * (1 - ss(p, 0, .5)), o, 0, 0, `scale(${1 + .06 * ss(p, 0, .5)})`); squeeze(before, v);
        put(after, z + (cracked ? (p - .7) * 60 : -700), cracked ? o : 0); squeeze(after, v);
        if (cracked) after.classList.add('landed');
        on(after, p > .52);
        const ready = inn > .6;
        on(text, ready); on(pre, ready && !cracked); on(post, ready && p > .57); on(u1, ready && !cracked); on(u2, ready && p > .57);
      }};
  }

  /* VT NLP: through the empty zero to the filled number */
  {
    const c = chapters[4], st = c.stage, before = $('.before', st), after = $('.after', st);
    const text = $('.text', st), pre = $('.pre', st), post = $('.post', st), u1 = $('.u-pre', st), u2 = $('.u-post', st);
    before.classList.add('sl'); after.classList.add('sl'); odo(after);
    scene.vtnlp = {
      after, fit() { fit(before, 130); fit(after, 100); },
      draw({p, inn, z, o, v}) {
        const u = ss(p, .2, .5), creep = (p - .5) * 70;
        put(before, z + creep + u * 420, o * (1 - ss(u, .15, .5))); squeeze(before, v);
        put(after, z + creep - 650 * (1 - u), o * ss(u, .35, .75)); squeeze(after, v);
        on(after, u > .4);
        const ready = inn > .6;
        on(text, ready); on(pre, ready && u < .05); on(post, ready && u > .9); on(u1, ready && u < .05); on(u2, ready && u > .9);
      }};
  }

  /* Wildfire: the number is made of data points */
  {
    const c = chapters[5], st = c.stage, num = $('.after', st);
    const text = $('.text', st), post = $('.post', st), u2 = $('.u-post', st);
    num.classList.add('sl');
    let dots = [], R = 2, frame = null;
    scene.wildfire = {
      after:num, fit() {
        fit(num, 120, W * (mobile ? .92 : .8));
        const w = num.offsetWidth, h = Math.ceil(parseFloat(num.style.fontSize)), m = document.createElement('canvas');
        m.width = Math.ceil(w); m.height = h;
        const g = m.getContext('2d', {willReadFrequently:true});
        g.font = `800 ${h}px Anybody`;
        if ('fontStretch' in g) g.fontStretch = num.wdth < 70 ? 'extra-condensed' : num.wdth < 90 ? 'condensed' : num.wdth < 110 ? 'normal' : 'expanded';
        const tm = g.measureText('100K+'), asc = tm.actualBoundingBoxAscent;
        g.translate(w / 2, h / 2 + asc / 2); g.scale(Math.min(1, w / tm.width), 1);
        g.textAlign = 'center'; g.letterSpacing = `${h * .035}px`; g.fillText('100K+', 0, 0);
        const px = g.getImageData(0, 0, m.width, h).data;
        let area = 0; for (let i = 3; i < px.length; i += 4) if (px[i] > 140) area++;
        const step = Math.sqrt(area / (mobile ? 800 : 2000));
        let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
        dots = [];
        for (let y = step / 2; y < h; y += step) for (let x = step / 2; x < w; x += step) {
          const jx = x + (rnd() - .5) * step * .5, jy = y + (rnd() - .5) * step * .5;
          if (px[((jy | 0) * m.width + (jx | 0)) * 4 + 3] > 140)
            dots.push({x:jx - w / 2, y:jy - h / 2, sx:(rnd() - .5) * W * 1.25, sy:(rnd() - .5) * H * .9, plane:rnd() * 4 | 0, d:rnd()});
        }
        R = step * (mobile ? .4 : .36);
      },
      draw({p, inn, z, o}) {
        put(num, z, 0);
        frame = {p, z, o};
        const ready = inn > .6;
        on(text, ready); on(post, ready && p > .3); on(u2, ready && p > .3);
      },
      dots(ctx, dpr, lift, fade) { // the number is made of data points, placed in the corridor
        const {p, z, o} = frame, cx = W / 2, cy = H * (mobile ? .31 : .36), oy = H * .45;
        const k = 1100 / (1100 - Math.min(420, z + (p - .5) * 90));
        ctx.setTransform(dpr * k, 0, 0, dpr * k, dpr * cx * (1 - k), dpr * (oy * (1 - k) - lift));
        const conv = ss(p, 0, .42), depthK = [.62, .84, 1.15, 1.45];
        for (const d of dots) {
          const t = ss(conv, d.d * .35, .65 + d.d * .35), s = lerp(depthK[d.plane], 1, t);
          ctx.globalAlpha = o * fade * lerp(.25 + d.plane * .15, 1, t);
          ctx.fillStyle = d.d < .14 ? '#FF4A1C' : '#F2EFE8';
          ctx.beginPath(); ctx.arc(cx + lerp(d.sx, d.x, t) * s, cy + lerp(d.sy, d.y, t) * s, R * s, 0, 7); ctx.fill();
        }
      }};
  }

  /* Seren[ad]e: the ad sits forward of the song, then re-seats */
  {
    const c = chapters[6], st = c.stage, title = $('.big-title', st), ad = $('em', title), text = $('.text', st), post = $('.post', st);
    title.classList.add('sl');
    scene.serenade = {
      after:title, fit() { fit(title, 100, W * (mobile ? .86 : .8)); },
      draw({p, inn, z, o, v}) {
        put(title, z + (p - .5) * 90, o); squeeze(title, v);
        const a = ss(p, .02, .28) * (1 - ss(p, .42, .62));
        ad.style.transform = `translateY(${-.11 * a}em) scale(${1 + .1 * a})`;
        ad.style.margin = `0 ${.06 * a}em`;
        const ready = inn > .6;
        on(text, ready); on(post, ready);
      }};
  }

  /* Work: the camera tilts onto a floor of roles */
  {
    const c = chapters[7], st = c.stage, floor = $('.floor', st), rows = $$('.row', floor), h2 = $('h2', st);
    scene.work = {
      draw({p, inn, z, o}) {
        const tilt = (mobile ? 10 : 14) * ss(p, .02, .24) * (1 - ss(p, .66, .8));
        floor.style.transform = `translate3d(0,0,${Math.min(z, 400)}px) rotateX(${tilt}deg)`;
        floor.style.opacity = o; h2.style.opacity = o * ss(inn, .7, 1);
        const near = clamp(Math.floor((p - .14) / .6 * rows.length), 0, rows.length - 1);
        rows.forEach((r, i) => r.classList.toggle('near', i === near));
      }};
  }

  /* Education and awards, arriving from depth */
  {
    const c = chapters[8], st = c.stage, school = $('.school', st), items = $$('.awards li', st);
    scene.education = {
      draw({inn, z, o, s}) {
        put(school, z, o);
        items.forEach((li, k) => {
          const a = ss(s, c.start - .45 + k * .06, c.start + .2 + k * .06);
          put(li, 0, a * o, 0, (1 - a) * (28 + k * 8));
        });
      }};
  }

  /* Public impact: the law, then the seminar behind it */
  {
    const c = chapters[9], st = c.stage, [money, kids] = $$('.big2 .num', st), capA = $('.law .cap', st), capB = $('.vsas .cap', st), h2 = $('h2', st);
    const before = $('.vsas .before', st), after = $('.vsas .after', st);
    [money, kids, before, after].forEach(el => el.classList.add('sl'));
    [money, kids, after].forEach(odo);
    money.style.setProperty('--dur', '900ms'); kids.style.setProperty('--dur', '900ms');
    const units = [['distributed', -1], ['students with expanded access', 1], ['to', 0]].map(([t, side]) => {
      const p = Object.assign(document.createElement('p'), {className:'under units', textContent:t});
      p.setAttribute('aria-hidden', 'true'); st.append(p); p.side = side; return p;
    });
    scene.impact = {
      after:money, fit() {
        const size = Math.min(W * (mobile ? .34 : .17), H * .22);
        fit(money, mobile ? 80 : 100, W * (mobile ? .86 : .46), size); fit(kids, mobile ? 80 : 100, W * (mobile ? .86 : .44), size);
        fit(before, 130, W * .4); fit(after, 70, W * .46);
      },
      draw({p, inn, z, o}) {
        const u = ss(p, .42, .6), creep = (p - .5) * 60, za = z + creep + u * 250, oa = o * (1 - ss(u, .02, .45)), rise = -u * H * .2;
        const gap = mobile ? parseFloat(money.style.fontSize) * .55 : 0, side = mobile ? 0 : W * .235;
        put(money, za, oa, -side, rise - gap); put(kids, za, oa, side, rise + gap);
        on(money, inn > .3); on(kids, inn > .3);
        units.slice(0, 2).forEach(n => {
          n.style.transform = mobile ? '' : `translateX(${n.side * W * .235}px)`;
          n.style.top = `calc(var(--ay) + ${mobile ? n.side * gap + gap * .8 : parseFloat(money.style.fontSize) * .65}px)`;
        });
        const zb = z + creep - 700 * (1 - u), ob = o * ss(u, .3, .75), dx = mobile ? W * .23 : W * .2;
        put(before, zb, ob, -dx); put(after, zb, ob, dx); on(after, u > .7);
        h2.style.opacity = o * ss(inn, .7, 1);
        const ready = inn > .96 && o > .9;
        units[2].style.top = 'calc(var(--ay) - .8em)';
        on(capA, ready && u < .05); units.slice(0, 2).forEach(n => on(n, ready && u < .05)); on(units[2], ready && u > .9); on(capB, ready && u > .9);
      }};
  }

  /* Contact: you flies past, the address is behind it */
  {
    const c = last, st = c.stage, you = $('.you .num', st), mail = $('.email .num', st);
    you.classList.add('sl');
    let parts;
    function lay() {
      if (!parts) { odo(mail); parts = $('.odo', mail); }
      const cols = [...parts.children];
      cols.forEach(e => e.style.order = '');
      parts.style.flexWrap = ''; parts.style.height = ''; parts.style.width = ''; parts.style.justifyContent = '';
    }
    scene.contact = {
      after:mail, fit() {
        fit(you, 110); lay();
        const at = C.contact.email.indexOf('@'), cols = [...parts.children];
        if (mobile) { // two lines rather than a small one
          mail.style.fontSize = '100px'; mail.style.fontVariationSettings = '"wdth" 62, "wght" 750';
          const wd = a => a.reduce((n, e) => n + e.offsetWidth, 0);
          const size = Math.min(100 * W * .86 / wd(cols.slice(0, at)), 100 * W * .86 / wd(cols.slice(at)));
          mail.style.fontSize = size + 'px';
          let br = parts.querySelector('br-x');
          if (!br) { br = document.createElement('br-x'); br.style.cssText = 'flex-basis:100%;height:0'; cols[at].before(br); }
          parts.style.cssText = 'display:flex;flex-wrap:wrap;justify-content:center;height:auto';
          mail.wdth = 62;
        } else {
          parts.querySelector('br-x')?.remove();
          fit(mail, 62, W * .86, Math.min(W * .14, H * .26));
        }
      },
      draw({p, inn, z, o, s}) {
        const q = clamp((s - c.start) / (c.len - 1)), u = ss(q, .12, .5);
        put(you, z + u * 420, o * (1 - ss(u, .25, .7)));
        const wall = z - 700 * (1 - u);
        put(end, wall, o * ss(u, .45, .9));
        on(mail, u > .6); on(end, u > .9);
      }};
  }

  /* ── camera ── */
  let x = 0, v = 0, target = 0, flying = null, nudge = 0, raf = 0, then = 0;

  function render() {
    const cur = chapters.findLast(c => x >= c.start - T * .5) ?? chapters[0];
    for (const c of chapters) {
      const inn = c.i === 0 ? 1 : ss(x, c.start - T, c.start + T * .2);
      const out = c === last ? 0 : clamp((x - (c.start + c.len - T)) / T);
      const live = inn > 0 && out < .999;
      if (c.live !== live) { c.live = live; c.el.classList.toggle('live', live); if (!live) { $$('.on', c.stage).forEach(e => e.classList.remove('on')); c.stage.style.cssText = ''; } }
      c.stage.style.zIndex = live ? 10 - (c.i > cur.i ? c.i - cur.i : 0) : 0;
      if (!live) continue;
      const solid = c.id === 'work' || c.id === 'education'; // text plates clear out before the next arrives
      let o = c.i === 0 ? 1 : ss(inn, 0, .5);
      if (flying !== null && c !== chapters[flying] && c.i !== 0) o *= Math.abs(v) > .6 ? .15 : 1;
      const z = ss(out) * 300 - (1 - inn) * 1000;
      /* leaving: the camera dips under the whole chapter, so it clears the centre before the next one lands there */
      c.lift = ss(out) * H * .7;
      c.fade = 1 - (solid ? ss(out, .05, .65) : ss(out, .2, .68));
      c.stage.style.translate = `0 ${-c.lift}px`;
      c.stage.style.opacity = c.fade;
      c.stage.style.setProperty('--vis', 1 - ss(out, 0, .25));
      scene[c.id].draw({p:(x - c.start) / c.len, inn, out, z, o, v, s:x});
      if (out > .02 && flying === null) resolve(c, true);
      else if (x > c.start + c.len - T) resolve(c, false);
    }
    current(cur);
    paint();
  }

  /* ── the world: one corridor behind every chapter ── */
  const world = document.createElement('canvas');
  world.className = 'world'; world.setAttribute('aria-hidden', 'true');
  $('#content').before(world);
  const g = world.getContext('2d'), F = 1100, Z = 1600;
  const prog = document.createElement('div');
  prog.className = 'prog'; prog.setAttribute('aria-hidden', 'true'); prog.innerHTML = '<span></span><b><i></i></b>';
  $('.top').append(prog);
  /* only the measured figures become landmarks */
  const marks = [['opensight','10 min','<60 s'],['comsail','74x','1.07x'],['algae','0.761','0.512'],['vtnlp','0','40%+'],['wildfire','100K+','100K+'],['impact','$1.7M+','$1.7M+']]
    .map(([id, b, a], n) => ({i:chapters.findIndex(c => c.id === id), b, a, side:n % 2 ? 1 : -1}));
  const HERO = [[-.82,.3],[.7,.22],[-.34,.17],[.24,.36],[-.5,.42],[.86,.44]];
  const sprite = rgb => {
    const s = document.createElement('canvas'); s.width = s.height = 256;
    const q = s.getContext('2d'), r = q.createRadialGradient(128, 128, 0, 128, 128, 128);
    for (let k = 0; k <= 8; k++) r.addColorStop(k / 8, `rgba(${rgb},${(1 - k / 8) ** 2})`);
    q.fillStyle = r; q.fillRect(0, 0, 256, 256); return s;
  };
  const SIGNAL = sprite('255,74,28'), BLUE = sprite('141,180,255'), PAPER = sprite('242,239,232');
  const light = id => id === 'algae' ? [BLUE, .13, '#8DB4FF'] : id === 'work' || id === 'education' || id === 'hero' || id === 'contact' ? [PAPER, .06, '#F2EFE8'] : [SIGNAL, .11, '#FF4A1C'];
  let motes = [], dpr = 1, rungs = true, cost = 0, frames = 0;

  function build() {
    dpr = Math.min(1.5, devicePixelRatio || 1);
    world.width = W * dpr; world.height = H * dpr;
    let seed = 11; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    motes = Array.from({length:mobile ? 450 : 1200}, () => {
      const z = rnd() * (chapters.length + 1) * Z;
      return {z, x:(rnd() - .5) * W * 2.6, y:(rnd() - .5) * H * 2.4, r:.6 + rnd(), hue:rnd() < .12 ? light(chapters[Math.min(chapters.length - 1, z / Z | 0)].id)[2] : '#F2EFE8'};
    });
  }

  function paint() {
    const t0 = performance.now();
    const here = chapters.findLast(c => x >= c.start) ?? chapters[0];
    const cam = here.i + clamp((x - here.start) / here.len), cz = cam * Z + nudge;
    const cx = W / 2, cy = H * .45;
    g.setTransform(dpr, 0, 0, dpr, 0, 0); g.globalAlpha = 1; g.clearRect(0, 0, W, H);

    for (const c of chapters) { // a lit room per chapter
      const d = (c.i + (c === last ? .9 : REST[c.id]) - cam) * Z;
      const a = 1 - Math.abs(d) / 2200;
      if (a <= 0) continue;
      const [img, peak] = light(c.id), k = F / (F + Math.max(-500, d)), R = Math.max(W, H) * .55 * (.5 + .5 * k);
      g.globalAlpha = peak * a * 1.6;
      g.drawImage(img, cx + (c.i % 2 ? .16 : -.16) * W * k - R, cy - R, R * 2, R * 2);
    }

    g.globalAlpha = 1; g.lineWidth = 1; g.strokeStyle = 'rgba(242,239,232,.055)';
    g.beginPath();
    for (let j = 0; j < 14; j++) { g.moveTo(cx, cy); g.lineTo(cx + (j - 6.5) * W * .3, H * 1.25); }
    g.stroke();
    if (rungs) for (let n = 0, off = 400 - (cz % 400); n < 12; n++) {
      const y = cy + H * .8 * F / (F + off + n * 400 - 200);
      g.globalAlpha = .12 * (1 - n / 12); g.fillStyle = '#F2EFE8'; g.fillRect(0, y, W, 1);
    }

    for (const m of motes) {
      const d = m.z - cz;
      if (d < -600 || d > 4200) continue;
      const k = F / (F + d), px = cx + m.x * k, py = cy + m.y * k;
      if (px < 0 || px > W || py < 0 || py > H) continue;
      const r = m.r * clamp(k * 1.5, .6, 1.6);
      g.globalAlpha = clamp(.5 - d / 8000, .05, .5); g.fillStyle = m.hue;
      g.fillRect(px - r, py - r, r * 2, r * 2);
    }

    /* the path: real figures still ahead stand down the corridor, resolved ones fall back toward the horizon.
       They stay in the lanes around the content, never behind it. */
    const gather = ss(ss(clamp((x - last.start) / (last.len - 1)), .12, .5), .6, 1);
    const open = 1 - ss(x, .5, 1.3); // the hero has the upper sky to itself
    g.textAlign = 'center'; g.textBaseline = 'middle';
    const word = (text, px, py, size, colour, alpha) => {
      const inside = (1 - ss(Math.abs(px - cx), W * .36, W * .42)) * ss(py, H * .17, H * .21);
      alpha *= 1 - inside * (1 - open) * (1 - gather);
      if (alpha < .01 || size < 9) return;
      g.font = `750 ${Math.round(size)}px Anybody`; if ('fontStretch' in g) g.fontStretch = 'condensed';
      const half = g.measureText(text).width / 2; // never a cropped figure, never under a heading
      alpha *= ss(px - half, 0, 32) * (1 - ss(px + half, W - 32, W)) * ss(py - size / 2, H * .06, H * .09);
      if (px < cx && (here.id === 'work' || here.id === 'impact')) alpha *= ss(py, H * .19, H * .23);
      g.globalAlpha = alpha; g.fillStyle = colour; g.fillText(text, px, py);
    };
    const unit = mobile ? .6 : 1;
    marks.forEach((m, n) => {
      const c = chapters[m.i], passed = cam - (m.i + .9);
      if (passed > 0) {
        const near = Math.max(0, 1 - passed * .09), px = cx + m.side * W * .45 * near, py = H * (.13 + (mobile ? .008 : .028) * Math.min(passed, 6));
        word(m.a, lerp(px, cx + m.side * W * (.04 + n * .035), gather), lerp(py, H * (.2 + n * .045), gather),
          unit * Math.max(16, 44 - passed * 6), light(c.id)[2], lerp(.3 * ss(passed, 0, .3), .09, gather));
      } else {
        const d = (m.i + .35 - cam) * lerp(620, Z, ss(x, .1, 1.5)) - nudge, k = F / (F + d);
        const px = lerp(cx + m.side * W * (mobile ? .72 : .9) * k, cx + HERO[n][0] * W * (mobile ? .36 : .42), open);
        const py = lerp(cy - H * .7 * k, H * HERO[n][1], open);
        word(m.b, px, py, unit * lerp(190 * k, 76 - n * 8, open),
          '#F2EFE8', clamp(.28 - n * .025, .1, .28) * ss(d, 300, 900) * (1 - gather));
      }
    });

    const wild = chapters.find(c => c.id === 'wildfire');
    if (wild.live) scene.wildfire.dots(g, dpr, wild.lift, wild.fade ** 3);

    prog.firstChild.textContent = here.i ? here.name : '';
    prog.querySelector('i').style.transform = `scaleX(${clamp(x / (total - 1))})`;

    if (frames < 60) { // weak GPU: thin the air
      cost += performance.now() - t0;
      if (++frames === 60 && cost / 60 > 12) { motes = motes.filter((_, i) => i % 2); rungs = false; }
    }
  }

  function step(now) {
    const dt = Math.min(.05, (now - then) / 1000 || .016); then = now;
    const [k, d] = flying !== null ? [55, 14.8] : [170, 26];
    for (let h = dt; h > 1e-6; h -= 1 / 240) { const s = Math.min(h, 1 / 240); v += (k * (target - x) - d * v) * s; x += v * s; }
    const done = Math.abs(target - x) < .0006 && Math.abs(v) < .006;
    if (done) { x = target; v = 0; flying = null; }
    render();
    raf = done ? 0 : requestAnimationFrame(step);
  }
  const wake = () => { if (!raf) { then = performance.now(); raf = requestAnimationFrame(step); } };
  addEventListener('scroll', () => { target = scrollY / U; wake(); }, {passive:true});

  /* ── index: the resolved number becomes the way back ── */
  const links = $$('nav .slot'), menu = $('.menu'), sheet = $('.sheet');
  menu.hidden = false;
  const seen = new Set();
  function resolve(c, fly) {
    if (seen.has(c.id) || !c.i) return;
    seen.add(c.id);
    const slot = links[c.i - 1], b = $('b', slot), from = scene[c.id].after;
    const settle = () => { b.textContent = slot.dataset.a; slot.classList.add('done'); b.style.opacity = 1; };
    const r = from?.getBoundingClientRect();
    let t = b.getBoundingClientRect();
    if (t.width && getComputedStyle(slot).opacity === '0') {
      const line = prog.querySelector('b').getBoundingClientRect();
      t = {left:line.left + line.width * clamp(x / (total - 1)), top:line.top - 8, width:1};
    }
    if (!fly || !from || !t.width || !r.width || r.bottom < 0 || r.top > H) return settle();
    const g = document.createElement('div');
    g.className = 'fly'; g.setAttribute('aria-hidden', 'true'); g.textContent = slot.dataset.a;
    g.style.cssText = `left:0;top:0;font-size:60px;font-stretch:65%;color:${c.id === 'algae' ? 'var(--blue)' : 'var(--signal)'}`;
    document.body.append(g);
    const w = g.offsetWidth, big = Math.min(r.width / w, 5), small = 17 / 60;
    b.style.opacity = 0;
    g.animate([
      {transform:`translate(${r.left + (r.width - w * big) / 2}px,${r.top + r.height / 2 - 30 * big}px) scale(${big})`, opacity:.5},
      {transform:`translate(${t.left}px,${t.top}px) scale(${small})`, opacity:1}
    ], {duration:700, easing:'cubic-bezier(.2,.8,.2,1)'}).onfinish = () => { g.remove(); settle(); };
  }

  let at = -1;
  function current(c) {
    if (c.i === at) return;
    at = c.i;
    links.forEach((l, i) => l.setAttribute('aria-current', i === c.i - 1));
    menu.textContent = c.i ? `${String(c.i).padStart(2, '0')} / ${chapters.length - 1} ${c.name}` : 'Index';
  }

  function goto(i, jump = true) {
    const c = chapters[clamp(i, 0, chapters.length - 1)];
    target = restOf(c);
    if (jump) flying = c.i;
    scrollTo(0, Math.round(target * U));
    wake();
  }

  sheet.innerHTML = '<form method="dialog"><button>Close</button></form>' + chapters.map(c => `<a href="#${c.id}">${c.name}</a>`).join('');
  menu.addEventListener('click', () => sheet.showModal());
  document.addEventListener('click', e => {
    const a = e.target.closest('a[href^="#"]');
    if (!a) return;
    const i = chapters.findIndex(c => '#' + c.id === a.getAttribute('href'));
    if (i < 0) { if (a.classList.contains('skip')) { e.preventDefault(); $('#content').focus(); } return; }
    e.preventDefault();
    if (sheet.open) sheet.close();
    goto(i);
  });
  addEventListener('keydown', e => {
    if (e.altKey || e.ctrlKey || e.metaKey || sheet.open) return;
    const onControl = e.target.closest?.('a,button');
    const fwd = e.key === 'ArrowDown' || e.key === 'PageDown' || (e.key === ' ' && !e.shiftKey && !onControl);
    const back = e.key === 'ArrowUp' || e.key === 'PageUp' || (e.key === ' ' && e.shiftKey && !onControl);
    const y = target;
    let i = null;
    if (fwd) i = chapters.findIndex(c => restOf(c) > y + .05);
    else if (back) i = chapters.findLastIndex(c => restOf(c) < y - .05);
    else if (e.key === 'Home') i = 0;
    else if (e.key === 'End') i = chapters.length - 1;
    if (i === null) return;
    e.preventDefault();
    if (i >= 0) goto(i);
  });
  /* tab order follows the DOM, focus brings its chapter to rest */
  $('#content').addEventListener('focusin', e => {
    const c = chapters.find(c => c.el.contains(e.target));
    if (!c) return;
    c.stage.scrollTop = 0;
    if (Math.abs(target - restOf(c)) > .2) goto(c.i);
  });

  function layout(keep) {
    const probe = document.createElement('div'); probe.style.cssText = 'position:fixed;height:100svh;width:100%;visibility:hidden';
    document.body.append(probe);
    U = probe.offsetHeight; probe.remove();
    W = document.documentElement.clientWidth; H = innerHeight; mobile = W < 700;
    for (const c of chapters) {
      scene[c.id].fit?.();
      const text = $('.text', c.stage), num = scene[c.id].after;
      if (!text || !num) continue;
      const m = parseFloat(getComputedStyle($('.top')).paddingLeft);
      const left = mobile ? m : Math.max(m, Math.min((W - num.offsetWidth) / 2, W - m - 820));
      text.style.left = left + 'px';
      text.style.right = (mobile ? m : Math.max(m, W - left - Math.max(num.offsetWidth, 880))) + 'px';
    }
    build();
    if (keep !== undefined) scrollTo(0, keep * U);
    target = x = scrollY / U; v = 0;
    render();
  }
  let timer, lastW = innerWidth;
  addEventListener('resize', () => {
    clearTimeout(timer);
    timer = setTimeout(() => { if (innerWidth === lastW && Math.abs(innerHeight - H) < 120) return; const k = target; lastW = innerWidth; layout(k); }, 150);
  });
  layout();
  if (location.hash) { const i = chapters.findIndex(c => '#' + c.id === location.hash); if (i > 0) { scrollTo(0, Math.round(restOf(chapters[i]) * U)); target = x = scrollY / U; render(); } }

  /* one nudge toward the first number, to teach the camera */
  setTimeout(() => {
    if (x > .05) return;
    let t0 = performance.now();
    const ease = t => 1 - (1 - t) ** 4;
    const tick = now => {
      const t = now - t0;
      nudge = t < 450 ? 220 * ease(t / 450) : 220 * (1 - ease(clamp((t - 450) / 600)));
      if (x < 1.5) render();
      if (t < 1050) requestAnimationFrame(tick); else { nudge = 0; render(); }
    };
    requestAnimationFrame(tick);
  }, 1400);

  window.__depth = {chapters, total, restOf:i => restOf(chapters[i]), U:() => U};
}
