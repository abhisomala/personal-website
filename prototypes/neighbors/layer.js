// The case study layer: it grows out of the work's label over the live field, and the field keeps ringing the sentence being read.
// Desktop is a panel that opens by clip-path from the label. Phone is a bottom sheet with detents (sheet.js).
import { BY_ID, bridges } from './graph.js';
import { groupTextColor, groupTextVar } from './engine.js';
import { reading, runhead, nb } from './render.js';
import { spring, reduced } from './spring.js';
import { createSheet } from './sheet.js';

const $ = (s) => document.querySelector(s);
const EASE = 'cubic-bezier(.2,.8,.2,1)';
const phone = () => matchMedia('(max-width: 599px)').matches;

export function createLayer({ engine, field, hooks = {} }) {
  const el = $('#layer');
  const scroller = $('.layer-scroll');
  const doc = $('.layer-doc');
  const head = $('#runhead');
  let article = $('#work-view');
  let state = 'closed'; // closed, opening, open, closing
  let work = null;
  let held = null; // scroll position where a follow landed: the rule stays until the reader moves 80px
  let sheet = null;
  let morph = null; // { h1, dx, dy, s }
  const seen = new Map(); // reading position per work, for this session
  const remember = () => { if (work && state !== 'closed') seen.set(work, scroller.scrollTop); };
  let origin = null; // the label element that sits under the layer while it is open

  // ---- paper: four insets and a radius, all springs, so open, close and reversal retarget from where they are ----
  // The paper may reach outside the layer's box (the label can sit anywhere in the field). The content is clipped to the part inside.
  const paper = el.querySelector('.layer-paper');
  const stage = $('#stage');
  const paintClip = () => {
    const [t, r, b, l] = ins.map((s) => s.x);
    paper.style.inset = `${t.toFixed(1)}px ${r.toFixed(1)}px ${b.toFixed(1)}px ${l.toFixed(1)}px`;
    paper.style.borderRadius = `${rad.x.toFixed(1)}px`;
    scroller.style.clipPath = `inset(${Math.max(0, t).toFixed(1)}px ${Math.max(0, r).toFixed(1)}px ${Math.max(0, b).toFixed(1)}px ${Math.max(0, l).toFixed(1)}px round ${rad.x.toFixed(1)}px)`;
  };
  const clearClip = () => { paper.style.inset = ''; paper.style.borderRadius = ''; scroller.style.clipPath = ''; };
  const settled = () => ins.every((s) => s.x === s.to) && rad.x === rad.to && mp.x === mp.to; // a spring that has come to rest sits exactly on its target
  let quiet = false; // snaps while setting up must not look like arrivals
  const onRest = () => {
    if (quiet || !settled()) return;
    if (state === 'opening') { state = 'open'; clearClip(); clearMorph(); if (origin) { hideOrigin(false); origin.animate({ opacity: [0, 1] }, { duration: 420 }); } spy(); hooks.opened?.(); }
    else if (state === 'closing') finishClose();
  };
  const ins = [0, 1, 2, 3].map(() => spring({ k: 260, c: 30, eps: 0.3, onUpdate: paintClip, onRest }));
  const rad = spring({ k: 260, c: 30, from: 14, eps: 0.2, onUpdate: paintClip, onRest });
  const mp = spring({ k: 260, c: 30, from: 1, eps: 0.002, onUpdate: (p) => applyMorph(p), onRest });

  // The name travels as two copies: the label grows into the title while the title grows out of the label.
  // They are fixed above everything, so the paper's edge never clips them. At rest there is only the real title.
  const textStyle = (cs) => ({ fontFamily: cs.fontFamily, fontSize: cs.fontSize, fontWeight: cs.fontWeight, fontStretch: cs.fontStretch, fontVariationSettings: cs.fontVariationSettings, letterSpacing: cs.letterSpacing, lineHeight: cs.lineHeight, color: cs.color });
  function makeFlyers(h1, from, label) {
    const to = h1.getBoundingClientRect();
    const cs = getComputedStyle(h1);
    const mk = (text, css, w) => {
      const f = document.createElement('div');
      f.className = 'flyer-h';
      f.textContent = text;
      f.setAttribute('aria-hidden', 'true');
      Object.assign(f.style, css, { width: w ? `${w}px` : 'auto' });
      stage.append(f);
      return f;
    };
    const lcs = label ? getComputedStyle(label) : cs;
    const a = mk(label?.textContent ?? h1.textContent, { ...textStyle(lcs), whiteSpace: 'nowrap' }, 0);
    const b = mk(h1.textContent, textStyle(cs), to.width + 4);
    morph = { h1, a, b, from: { left: from.left + 2, top: from.top + 1 }, to: { left: to.left, top: to.top }, sUp: parseFloat(cs.fontSize) / parseFloat(lcs.fontSize) };
    h1.style.visibility = 'hidden';
  }
  function applyMorph(p) {
    if (!morph) return;
    const { a, b, from, to, sUp } = morph;
    const x = (from.left + (to.left - from.left) * p).toFixed(1);
    const y = (from.top + (to.top - from.top) * p).toFixed(1);
    a.style.transform = `translate(${x}px,${y}px) scale(${(1 + (sUp - 1) * p).toFixed(4)})`;
    b.style.transform = `translate(${x}px,${y}px) scale(${(1 / sUp + (1 - 1 / sUp) * p).toFixed(4)})`;
    a.style.opacity = String(Math.max(0, 1 - p / 0.55));
    b.style.opacity = String(Math.min(1, Math.max(0, (p - 0.25) / 0.6)));
  }
  function clearMorph() {
    if (!morph) return;
    morph.a.remove();
    morph.b.remove();
    morph.h1.style.visibility = '';
    morph = null;
  }
  const hideOrigin = (on) => { if (origin) origin.style.visibility = on ? 'hidden' : ''; };

  // ---- copy link: in the header beside Close. Fine pointers copy. Phones that can share open the system sheet. ----
  const SHARE = matchMedia('(pointer: coarse)').matches && typeof navigator.share === 'function';
  const ICON = '<svg class="cl-i" viewBox="0 0 16 16" aria-hidden="true"><path class="cl-link" d="M6.6 9.4a2.6 2.6 0 0 0 3.7 0l2.2-2.2a2.6 2.6 0 0 0-3.7-3.7l-.6.6M9.4 6.6a2.6 2.6 0 0 0-3.7 0L3.5 8.8a2.6 2.6 0 0 0 3.7 3.7l.6-.6"/><path class="cl-ok" d="M3.5 8.6 6.7 11.8 12.5 4.8"/></svg>';
  let copyT = 0;
  function addShare() {
    const label = SHARE ? 'Share' : 'Copy link';
    head.querySelector('.close')?.insertAdjacentHTML('afterend', `<button type="button" class="copylink" data-copy aria-label="${label}">${ICON}<span class="cl-t"><span class="cl-a">${label}</span><span class="cl-b" aria-hidden="true">Copied</span></span></button><span class="cl-live" role="status" aria-live="polite"></span>`);
  }
  async function writeClipboard(text) {
    try { await navigator.clipboard.writeText(text); return true; } catch { /* insecure context or denied: fall back */ }
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.setAttribute('readonly', '');
    ta.style.cssText = 'position:fixed;top:0;left:0;opacity:0;pointer-events:none';
    document.body.append(ta);
    ta.select();
    let ok = false;
    try { ok = document.execCommand('copy'); } catch { /* unsupported */ }
    ta.remove();
    return ok;
  }
  head.addEventListener('click', async (e) => {
    const b = e.target.closest('.copylink');
    if (!b) return;
    const url = hooks.shareUrl?.() ?? location.href;
    const say = (t) => { const l = head.querySelector('.cl-live'); if (l) l.textContent = t; };
    if (SHARE) {
      try { await navigator.share({ title: document.title, url }); } catch (err) { if (err?.name !== 'AbortError') say('Could not share this link'); }
      return;
    }
    const ok = await writeClipboard(url);
    clearTimeout(copyT);
    b.dataset.state = ok ? 'copied' : 'failed';
    say(ok ? 'Link copied' : 'Could not copy. The address bar has the link.');
    copyT = setTimeout(() => { delete b.dataset.state; say(''); }, ok ? 1600 : 2400);
  });

  // ---- content ----
  function fill(w, st) {
    head.innerHTML = runhead(st.trail);
    addShare();
    article.innerHTML = reading(w, engine, st.arrival);
    article.style.paddingBottom = '';
    if (phone()) {
      const list = bridges(w, engine.P).map((n) => nb(w, n)).join('');
      article.querySelector('.work-head').insertAdjacentHTML('afterend', `<nav class="sheet-chips" aria-label="Nearest work">${list}</nav>`);
    }
    el.style.setProperty('--accent', groupTextVar(BY_ID[w].g));
    el.setAttribute('aria-label', `${BY_ID[w].name}, case study`);
    work = w;
    held = null;
  }
  const blocks = () => [...article.querySelectorAll('.work-head > :not(h1), :scope > :not(.work-head, .facts, .notes, .nearest), .facts li, .notes > *, .nearest > .label, .nearest li, .sheet-chips')];
  function rise(list, delay = 120) {
    if (reduced.matches) return list.forEach((b) => b.animate({ opacity: [0, 1] }, { duration: 150, fill: 'backwards' }));
    list.forEach((b, i) => b.animate({ opacity: [0, 1], transform: ['translateY(8px)', 'none'] }, { duration: 320, delay: delay + Math.min(i, 14) * 30, easing: EASE, fill: 'backwards' }));
  }

  // the chip row is cut by its fade: once a session it slides 28px and back, so the clip reads as scrollable
  function nudgeChips() {
    const row = article.querySelector('.sheet-chips');
    if (!row || reduced.matches || row.scrollWidth <= row.clientWidth + 4) return;
    try { if (sessionStorage.getItem('nn-chips') === '1') return; sessionStorage.setItem('nn-chips', '1'); } catch { /* private mode */ }
    const t0 = performance.now() + 900;
    const stop = () => { row._nudge = false; };
    row._nudge = true;
    row.addEventListener('touchstart', stop, { once: true, passive: true });
    const step = (t) => {
      if (!row._nudge || !row.isConnected) return;
      const p = Math.min(1, Math.max(0, (t - t0) / 900));
      if (p < 1) row.scrollLeft = 28 * Math.sin(p * Math.PI);
      if (p < 1) requestAnimationFrame(step); else row.scrollLeft = 0;
    };
    requestAnimationFrame(step);
  }

  // ---- open and close ----
  function open(w, st, { from = null, instant = false, label = null } = {}) {
    if (state === 'closing') {
      state = 'opening';
      doc.getAnimations().forEach((a) => a.cancel());
      doc.animate({ opacity: [0.2, 1] }, { duration: 200 });
      ins.forEach((s) => s.set(0));
      rad.set(14);
      mp.set(1);
      return;
    }
    if (state === 'open' || state === 'opening') { if (work !== w) swapNow(w, st); return; }
    origin = label;
    fill(w, st);
    const back = !st.arrival && seen.get(w) > 24 ? seen.get(w) : 0; // reopening the same case study returns to where it was read
    scroller.scrollTop = back;
    el.hidden = false;
    el.classList.add('on');
    scroller.scrollTop = back; // set once the layer is visible: the browser restores a hidden scroller's old offset when it is shown again
    const h1 = article.querySelector('h1');
    if (phone()) {
      state = 'open';
      el.classList.add('sheet');
      sheet ||= createSheet(el, scroller, { onDetent: (d) => hooks.detent?.(d), onDismiss: () => hooks.dismiss?.() });
      sheet.to(back ? 'full' : 'half', { snap: instant });
      if (back) scroller.scrollTop = back;
      if (!instant) { rise(blocks(), 200); h1.animate({ opacity: [0, 1] }, { duration: 260, delay: 120, fill: 'backwards' }); nudgeChips(); }
      hooks.opened?.();
      return;
    }
    if (instant || reduced.matches || !from || back) {
      state = 'open';
      clearClip();
      if (!instant) el.animate({ opacity: [0, 1] }, { duration: 150 });
      hooks.opened?.();
      return;
    }
    state = 'opening';
    const r = el.getBoundingClientRect();
    const p = 8;
    quiet = true;
    ins.forEach((s, k) => s.snap([from.top - p - r.top, r.right - (from.right + p), r.bottom - (from.bottom + p), from.left - p - r.left][k]));
    rad.snap(10);
    paintClip();
    makeFlyers(h1, from, label);
    mp.snap(0);
    quiet = false;
    hideOrigin(true);
    rise(blocks(), 140);
    ins.forEach((s) => s.set(0));
    rad.set(14);
    mp.set(1);
  }

  // to: the rect the label will have once the field is back at its neighbourhood
  function close({ to = null, instant = false, label = null } = {}) {
    if (state === 'closed') return;
    remember();
    origin ||= label;
    if (phone()) { state = 'closing'; if (instant) { sheet?.to('hidden', { snap: true }); return finishClose(); } sheet.to('hidden'); setTimeout(() => state === 'closing' && finishClose(), 420); return; }
    if (instant || reduced.matches || !to) return finishClose();
    state = 'closing';
    hideOrigin(true);
    const r = el.getBoundingClientRect();
    const p = 8;
    const h1 = article.querySelector('h1');
    const hr = h1.getBoundingClientRect();
    const visible = hr.top >= r.top && hr.bottom <= r.bottom;
    ins.forEach((s, k) => s.set([to.top - p - r.top, r.right - (to.right + p), r.bottom - (to.bottom + p), to.left - p - r.left][k]));
    rad.set(10);
    quiet = true;
    if (morph) morph.from = { left: to.left + 2, top: to.top + 1 }; // interrupted while opening: the same flight, reversed
    else if (visible) { makeFlyers(h1, to, origin); mp.snap(1); }
    quiet = false;
    // the body goes quietly first, so only the name and the paper travel
    doc.animate({ opacity: [1, 0] }, { duration: 140, fill: 'forwards' }).finished.catch(() => {});
    mp.set(0);
  }
  function finishClose() {
    state = 'closed';
    el.classList.remove('on', 'sheet');
    el.hidden = true;
    clearClip();
    el.style.transform = '';
    for (const a of doc.getAnimations()) a.cancel();
    clearMorph();
    hideOrigin(false);
    origin?.animate?.({ opacity: [0, 1] }, { duration: 260 });
    origin = null;
    article.innerHTML = '';
    head.innerHTML = '';
    work = null;
    held = null;
    hooks.closed?.();
  }

  // ---- landing: put a sentence at the screen height the reader's eyes were on ----
  function land(target, ys, shift = 0) {
    scroller.scrollTop = 0;
    if (!target) return { y: null, clamped: false };
    const r0 = el.getBoundingClientRect();
    const want = target.getBoundingClientRect().top + shift - ys;
    const room = scroller.scrollHeight - scroller.clientHeight;
    if (want > room) article.style.paddingBottom = `${parseFloat(getComputedStyle(article).paddingBottom) + want - room}px`;
    scroller.scrollTop = Math.max(0, want);
    // the title never rests under the sticky header: the reader may scroll the title off, but a follow never lands it there
    const h1 = article.querySelector('h1');
    if (h1) {
      const hdr = head.getBoundingClientRect().height;
      const h1y = h1.getBoundingClientRect().top - scroller.getBoundingClientRect().top + scroller.scrollTop;
      const cap = Math.max(0, h1y - hdr - 16);
      if (scroller.scrollTop > cap) scroller.scrollTop = cap;
    }
    const y = target.getBoundingClientRect().top + shift;
    held = scroller.scrollTop;
    return { y, clamped: want < 0, off: ys - y, top: r0.top };
  }

  // Follow: the old body fades as a ghost, the new one arrives around the line that holds
  function swapNow(w, st, { anchor = null, ys = null, shift = 0 } = {}) {
    remember();
    settle();
    // the old body moves into a ghost (no copy), the new one is built in a fresh article
    const was = scroller.scrollTop;
    const hh = head.offsetHeight;
    const ghost = document.createElement('div');
    ghost.className = 'layer-ghost';
    ghost.inert = true;
    ghost.setAttribute('aria-hidden', 'true');
    const next = document.createElement('article');
    next.id = 'work-view';
    ghost.append(article);
    doc.append(next);
    article = next;
    fill(w, st);
    const target = anchor ? article.querySelector(`[data-s="${anchor}"]`) : null;
    const out = target ? land(target, ys, shift) : (scroller.scrollTop = 0, { y: null });
    // the old body keeps the place it had on screen, so it fades where it was read
    Object.assign(ghost.style, { top: `${scroller.scrollTop - was + hh}px`, width: `${doc.offsetWidth}px` });
    doc.append(ghost);
    const quick = reduced.matches;
    ghost.animate({ opacity: [1, 0] }, { duration: quick ? 120 : 170, easing: 'ease-in', fill: 'forwards' }).finished.then(() => ghost.remove(), () => ghost.remove());
    const around = blocks().filter((b) => !target || !(b === target || b.contains(target) || target.contains(b)));
    around.forEach((b, i) => b.animate(quick ? { opacity: [0, 1] } : { opacity: [0, 1], transform: ['translateY(6px)', 'none'] }, { duration: quick ? 120 : 260, delay: quick ? 0 : 90 + Math.min(i, 12) * 22, easing: EASE, fill: 'backwards' }));
    article.querySelector('h1').animate({ opacity: [0, 1] }, { duration: quick ? 120 : 240, delay: quick ? 0 : 60, fill: 'backwards' });
    if (target) {
      target.animate({ opacity: [0, 1] }, { duration: quick ? 120 : 200, delay: quick ? 0 : 50, fill: 'backwards' });
      // the document's top kept the line from reaching the height it was read at: the line arrives there, then the page settles up to it as one piece
      if (!quick && out.clamped && Math.abs(out.off) > 2) article.animate({ transform: [`translateY(${out.off}px)`, 'none'] }, { duration: 560, delay: 260, easing: EASE, fill: 'backwards' });
    }
    (window.__follows ??= []).push({ to: w, anchor, ys: ys === null ? null : Math.round(ys), y: out.y === null ? null : Math.round(out.y) });
    return target;
  }
  function settle() {
    for (const g of doc.querySelectorAll('.layer-ghost')) g.remove();
    for (const a of doc.getAnimations({ subtree: true })) { try { a.finish(); } catch { a.cancel(); } }
  }

  // ---- scroll spy: the sentence being read is ringed in the field ----
  let spyQ = false;
  const spy = () => {
    if (spyQ) return;
    spyQ = true;
    requestAnimationFrame(() => {
      spyQ = false;
      if (state === 'closed') return;
      if (held !== null && Math.abs(scroller.scrollTop - held) > 80) { held = null; article.querySelectorAll('.landed').forEach((e) => e.classList.add('settled')); }
      const r = el.getBoundingClientRect();
      const line = r.top + r.height * 0.35;
      const off = (e) => { const b = e.getBoundingClientRect(); return Math.max(b.top - line, line - b.bottom, 0); };
      let best = null;
      for (const e of article.querySelectorAll('[data-s]')) if (!best || off(e) < off(best)) best = e;
      field.ring(best?.dataset.s ?? null);
    });
  };
  scroller.addEventListener('scroll', spy, { passive: true });
  doc.addEventListener('focusin', (e) => { const s = e.target.closest?.('[data-s]'); if (s) field.ring(s.dataset.s); });
  // a note is quiet: dismissing it hands focus back to the line
  doc.addEventListener('click', (e) => {
    const x = e.target.closest('.came-x');
    if (!x) return;
    const note = x.closest('.came');
    note.previousElementSibling?.focus({ preventScroll: true });
    note.animate({ opacity: [1, 0] }, { duration: 140, fill: 'forwards' }).finished.then(() => note.remove(), () => {});
  });

  return {
    el, scroller, hooks,
    get article() { return article; },
    open, close, swap: swapNow, settle, spy,
    get state() { return state; },
    get isOpen() { return state === 'open' || state === 'opening'; },
    get work() { return work; },
    get sheet() { return sheet; },
    detent(d, o) { sheet?.to(d, o); },
    refill(w, st) { fill(w, st); },
    // where a sentence sits in the viewport now
    yOf(id) { const e = article.querySelector(`[data-s="${id}"]`); return e ? e.getBoundingClientRect().top : null; },
    flash(id) {
      const e = article.querySelector(`[data-s="${id}"]`);
      if (!e) return;
      // on a phone below full the visible part is the top of the sheet: bring the line up to it instead of the middle of the scroller
      if (phone() && sheet && sheet.name !== 'full') scroller.scrollTop = Math.max(0, e.getBoundingClientRect().top - scroller.getBoundingClientRect().top + scroller.scrollTop - 150);
      else e.scrollIntoView({ block: 'center' });
      e.focus({ preventScroll: true });
    },
  };
}
