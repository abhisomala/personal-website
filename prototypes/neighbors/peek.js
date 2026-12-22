// A preview before you commit: hover, focus or long-press on a mark, a work name or a Follow link shows the neighbour sentence and its score.
// The card appears by opacity only, at a fixed size and place, so nothing on the page moves under the pointer.
import { BY_ID, WORKS, HERO_ID, members, heroWorks, strength, fmt } from './graph.js';
import { dot } from './engine.js';
import { esc } from './render.js';

export function createPeek({ P }, field) {
  const text = Object.fromEntries(P.map((p) => [p.id, p.text]));
  const box = document.createElement('div');
  box.id = 'peek';
  box.setAttribute('role', 'tooltip');
  box.hidden = true;
  box.dataset.on = '0';
  document.body.append(box);
  let wait = 0;
  let owner = null;
  const workOf = (p) => WORKS.find((w) => p.id.startsWith(`${w.id}.`));
  const tagOf = (p) => { const w = workOf(p); return `${w ? w.name : 'Site'} · ${p.id.split('.').slice(1).join(' ').replace(/[._]/g, ' ') || p.g}`; };

  // the nearest sentence of any other work to sentence p
  function nearestOther(p) {
    const mine = workOf(p)?.id;
    let best = null;
    for (const w of WORKS) {
      if (w.id === mine) continue;
      for (const q of members(w.id, P)) {
        const s = dot(p.v, q.v);
        if (!best || s > best.s) best = { s, q, w };
      }
    }
    return best;
  }

  // the card sits 8px from the thing it describes, above it, and flips below when there is no room. Keyboard and focus previews appear at once.
  function show(html, a, who, side = 'auto', instant = false, avoid = null) {
    box.innerHTML = html;
    box.hidden = false;
    box.classList.toggle('kb', instant);
    const w = box.offsetWidth;
    const h = box.offsetHeight;
    const above = a.top - 8 - h;
    let below = side === 'below' || (side === 'auto' && above < 8);
    // the card never covers the name of the mark's own group: it takes the first side that leaves the name and its underline clear
    const lay = document.querySelector('#layer.on:not(.sheet)')?.getBoundingClientRect();
    const room = lay && a.right <= lay.left + 8 ? lay.left - 12 : innerWidth - 12;
    const clampX = (x) => Math.max(12, Math.min(x, room - w));
    const clampY = (y) => Math.max(8, Math.min(y, innerHeight - h - 8));
    const cx = a.left + a.width / 2;
    const cy = a.top + a.height / 2;
    const sides = {
      above: [clampX(cx - w / 2), above], below: [clampX(cx - w / 2), a.bottom + 8],
      right: [a.right + 10, clampY(cy - h / 2)], left: [a.left - 10 - w, clampY(cy - h / 2)],
    };
    const fits = ([x, y]) => y >= 8 && y + h <= innerHeight - 8 && x >= 12 && x + w <= room;
    // Fig. 1's caption (+8px) is an obstacle like the name: the card flips, then shifts up, and never covers it
    const cr = document.getElementById('figcap')?.getBoundingClientRect();
    const cap = cr && cr.width ? { left: cr.left - 8, right: cr.right + 8, top: cr.top - 8, bottom: cr.bottom + 8 } : null;
    const meets = (o, x, y, m) => o && o.left < x + w + m && x - m < o.right && o.top < y + h + m && y - m < o.bottom;
    // hard obstacles: the described label and the chips on its edges (8px), Fig. 1's caption (already padded), the mark itself (4px)
    const hard = [].concat(avoid || []).filter((o) => o && o.width !== 0).map((o) => [o, 8]);
    if (cap) hard.push([cap, 0]);
    if (who === null) hard.push([a, 4]);
    const hits = ([x, y]) => hard.some(([o, m]) => meets(o, x, y, m));
    const order = below ? ['below', 'above', 'right', 'left'] : ['above', 'below', 'right', 'left'];
    let at = side === 'auto' && hard.length ? order.map((k) => sides[k]).find((p) => fits(p) && !hits(p)) : null;
    if (!at && hard.length && side === 'auto') { // no side is clear: shift outward from the mark in 12px steps to the nearest clear spot
      let best = null;
      for (let y = 8; y <= innerHeight - h - 8; y += 12) for (let x = 12; x <= room - w; x += 12) {
        if (hits([x, y])) continue;
        const d = Math.hypot(x + w / 2 - cx, y + h / 2 - cy);
        if (!best || d < best.d) best = { d, p: [x, y] };
      }
      at = best?.p ?? null;
    }
    const dflt = [clampX(cx - w / 2), Math.max(8, Math.min(below ? a.bottom + 8 : above, innerHeight - h - 8))];
    at ||= dflt;
    box.style.left = `${Math.round(at[0])}px`;
    box.style.top = `${Math.round(at[1])}px`;
    box.dataset.on = '1';
    owner = who;
  }
  function close() {
    clearTimeout(wait);
    if (box.dataset.on !== '1') return false;
    box.dataset.on = '0';
    box.hidden = true;
    owner?.removeAttribute?.('aria-describedby');
    owner = null;
    return true;
  }

  // a mark on the field
  function atPoint(i, how) {
    clearTimeout(wait);
    if (i === null || i === undefined) return close();
    close(); // moving from one mark to the next shows nothing in between
    const p = P[i];
    const near = nearestOther(p);
    if (!near || !workOf(p)) return;
    const [x, y] = field.pointAt(i);
    const open = () => show(
      `<p class="pk-tag">${esc(tagOf(p))}</p><p class="pk-said">${esc(p.text)}</p><p class="pk-near"><span class="score">${fmt(near.s)}</span> this sentence's nearest in <b>${esc(near.w.name)}</b>, ${esc(strength(near.s))}</p><p class="pk-said pk-nb">${esc(near.q.text)}</p>`,
      { left: x - 6, top: y - 6, width: 12, height: 12, right: x + 6, bottom: y + 6 }, null, 'auto', false, [field.labelRect(workOf(p).id), ...(field.edgeChipRects?.(workOf(p).id) || [])]);
    if (how === 'press') open(); else wait = setTimeout(open, 120);
  }

  // a Follow link in the case study, or a nearest-work link beside the opening line
  function atLink(a, kb = false) {
    const d = a.dataset;
    let b = d.b;
    let score = d.score;
    let name = BY_ID[d.to]?.name;
    let from = BY_ID[d.from]?.name;
    if (!b) {
      const id = /^#work-([a-z0-9-]+)$/.exec(a.getAttribute('href') || '')?.[1];
      const n = heroWorks(P, 12).find((x) => x.to === id);
      if (!n || !BY_ID[id] || !a.closest('.statement, .dock')) return;
      b = n.b.id; score = fmt(n.score); name = BY_ID[id].name; from = 'My opening line';
    }
    const s = +score;
    const r = a.getBoundingClientRect();
    show(`<p class="pk-tag">${esc(from ?? '')} &rarr; ${esc(name)}</p><p class="pk-said">${esc(text[b] ?? '')}</p><p class="pk-near"><span class="score">${score}</span> ${strength(s)}</p>`, r, a, r.top < 260 ? 'below' : 'auto', kb);
    a.setAttribute('aria-describedby', 'peek');
    // the move to the target is the same edge the field draws
    if (d.a && d.b) field.lit?.(field.bridges.findIndex((n) => n.to === d.to));
  }
  const linkOf = (t) => t.closest?.('a[data-follow], .statement .nearest a, .dock .chips a');
  document.addEventListener('pointerover', (e) => {
    const a = e.pointerType === 'mouse' && linkOf(e.target);
    if (!a || a === owner) return;
    clearTimeout(wait);
    wait = setTimeout(() => atLink(a), 120);
  });
  document.addEventListener('pointerout', (e) => {
    const a = e.pointerType === 'mouse' && linkOf(e.target);
    if (a && !a.contains(e.relatedTarget)) { close(); field.lit?.(-1); }
  });
  document.addEventListener('focusin', (e) => { const a = linkOf(e.target); if (a?.matches(':focus-visible')) atLink(a, true); });
  document.addEventListener('focusout', (e) => { if (e.target === owner) { close(); field.lit?.(-1); } });
  addEventListener('scroll', close, { capture: true, passive: true });
  field.onHover = atPoint;

  // touch: a long press on a link previews it, lifting on it follows
  let press = null;
  document.addEventListener('touchstart', (e) => {
    close();
    const a = e.touches.length === 1 && linkOf(e.target);
    if (!a || !a.closest('#layer, .statement, .dock')) return;
    const { clientX: x, clientY: y } = e.touches[0];
    press = { a, x, y, held: false, timer: setTimeout(() => { press.held = true; navigator.vibrate?.(8); atLink(a); }, 380) };
  }, { passive: true });
  document.addEventListener('touchmove', (e) => {
    if (!press) return;
    const t = e.touches[0];
    if (press.held) return e.preventDefault();
    if (Math.hypot(t.clientX - press.x, t.clientY - press.y) > 10) { clearTimeout(press.timer); press = null; }
  }, { passive: false });
  const lift = (e) => {
    if (!press) return;
    clearTimeout(press.timer);
    const { a, held } = press;
    press = null;
    if (!held) return;
    e.preventDefault();
    const t = e.changedTouches?.[0];
    const hit = t && document.elementFromPoint(t.clientX, t.clientY);
    close();
    if (hit && a.contains(hit)) a.click();
  };
  document.addEventListener('touchend', lift, { passive: false });
  document.addEventListener('touchcancel', () => { clearTimeout(press?.timer); press = null; close(); });
  document.addEventListener('contextmenu', (e) => { if (press && linkOf(e.target)) e.preventDefault(); });

  return { close, atPoint };
}
