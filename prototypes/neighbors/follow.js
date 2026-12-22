// Routing, history and Follow. The field is always there. A history entry is a level: 0 overview, 1 neighbourhood, 2 case study.
// Following a bridge keeps the sentence you were reading at the same screen height, and keeps the one you came from as a note.
import { BY_ID, WORKS, bridges, fmt, HERO_ID, heroWorks, members } from './graph.js';
import { groupTextColor, groupTextVar } from './engine.js';
import { reduced } from './spring.js';

const $ = (s) => document.querySelector(s);
const phone = () => matchMedia('(max-width: 599px)').matches;
// a hash is user input: match ids by pattern and look elements up by id, never as a selector (#/x or #1 would throw)
export const idOf = (hash) => { const m = /^#work-([a-z0-9-]+)$/.exec(hash || ''); return m && BY_ID[m[1]] ? m[1] : null; };
// The address is the view. #work-<id> a case study, #near-<id> a neighbourhood, #experience / #work / #resume / #contact a section,
// #search the overview with search open. Optional ?s=<sentence id> (the line landed on) and ?q=<query>&m=meaning (search open).
// Old links are the same strings, so nothing that was shared breaks. Anything else (#reading, #top) is a plain in-page anchor.
const SECT_RE = /^(work|experience|resume|contact)$/;
export function parseHash(hash) {
  const m = /^#([^?&]*)(?:[?&](.*))?$/.exec(hash || '');
  if (!m) return null;
  const [, path, qs] = m;
  const out = { work: null, level: 0, sect: null, anchor: null, q: '', m: '' };
  let r;
  if ((r = /^work-([a-z0-9-]+)$/.exec(path)) && BY_ID[r[1]]) { out.work = r[1]; out.level = 2; }
  else if ((r = /^near-([a-z0-9-]+)$/.exec(path)) && BY_ID[r[1]]) { out.work = r[1]; out.level = 1; }
  else if (SECT_RE.test(path)) out.sect = path;
  else if (path !== 'search' && !(path === '' && qs)) return null;
  const p = new URLSearchParams(qs || '');
  const s = p.get('s');
  if (s && out.work && s.startsWith(`${out.work}.`) && /^[a-z0-9.-]+$/i.test(s)) out.anchor = s;
  out.q = (p.get('q') || '').trim().slice(0, 120);
  out.m = out.q && p.get('m') === 'meaning' ? 'meaning' : '';
  return out;
}
const NAMES = { work: 'Work', experience: 'Experience', resume: 'Résumé', contact: 'Contact' };
export const titleOf = (st) => (st.sect ? `${NAMES[st.sect]} | Abhijit Somala` : st.work ? `${BY_ID[st.work].name} | Abhijit Somala` : 'Abhijit Somala');
export const byHash = (h) => { try { return document.getElementById(decodeURIComponent((h || '').slice(1))); } catch { return null; } };

export function createRouter({ engine, field, layer, peek, sections, nav }) {
  const P = engine.P;
  const idx = new Map(P.map((p, i) => [p.id, i]));
  const live = $('#live');
  const states = [];
  let now = null;
  const key = () => Math.random().toString(36).slice(2);
  history.scrollRestoration = 'manual';
  const base = () => location.pathname + location.search;
  // the address of a state. withQ: include the open search, which a shared link to a project leaves out
  const hashOf = (st, withQ = true) => {
    const path = st.sect ? st.sect : st.level === 2 ? `work-${st.work}` : st.level === 1 ? `near-${st.work}` : st.q && withQ ? 'search' : '';
    const p = new URLSearchParams();
    if (st.level === 2 && st.anchor) p.set('s', st.anchor);
    if (withQ && st.q) { p.set('q', st.q); if (st.m) p.set('m', st.m); }
    const qs = p.toString();
    return path || qs ? `#${path}${qs ? `?${qs}` : ''}` : '';
  };
  const urlOf = (st) => base() + hashOf(st);
  const announce = (t) => { live.textContent = ''; setTimeout(() => { live.textContent = t; }, 30); };
  const workOfIndex = (i) => WORKS.find((w) => P[i].id.startsWith(`${w.id}.`))?.id ?? null;

  // ---- what is in flight: timed steps that finish at once when anything new happens. Nothing queues. ----
  let fx = [];
  const later = (ms, fn, cancelable = false) => {
    if (reduced.matches) { fn(); return; }
    const o = { fn, cancelable, done: false };
    o.id = setTimeout(() => { o.done = true; fn(); }, ms);
    fx.push(o);
  };
  function settleAll({ cancel = false } = {}) {
    const list = fx;
    fx = [];
    for (const o of list) { clearTimeout(o.id); if (!o.done && !(cancel && o.cancelable)) o.fn(); }
    field.stopRide();
    layer.settle();
    hideOpen();
  }

  // ---- page chrome ----
  const favicon = (w) => {
    const c = w ? groupTextColor(BY_ID[w].g) : '#131A22';
    const link = $('link[rel="icon"]');
    if (link) link.href = `data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 16 16'%3E%3Ccircle cx='8' cy='8' r='3' fill='${encodeURIComponent(c)}'/%3E%3Ccircle cx='8' cy='8' r='6.5' fill='none' stroke='${encodeURIComponent(c)}'/%3E%3C/svg%3E`;
  };
  function chrome(st) {
    document.title = titleOf(st);
    favicon(st.work);
    const cap = $('#figcap');
    if (cap) cap.innerHTML = st.work
      ? `<b>Fig. 1</b> The same map, framed on ${BY_ID[st.work].name.replace(/&/g, '&amp;')} and its three nearest works. A score is the cosine of the two most similar sentences. The ring marks the sentence you are reading.`
      : cap.dataset.home ?? cap.innerHTML;
    document.querySelector('.skip').href = st.work ? '#work-view' : '#reading';
  }
  const figcapHome = $('#figcap');
  if (figcapHome) figcapHome.dataset.home = figcapHome.innerHTML;

  // ---- states ----
  const fresh = (work, level, extra = {}) => ({ key: key(), n: now ? now.n + 1 : 0, work, level, trail: work ? [{ work }] : [], arrival: null, ...extra });
  function commit(st, replace = false) {
    if (now) { if (now.level === 2 && layer.isOpen) now.scroll = layer.scroller.scrollTop; history.replaceState({ ...now }, ''); }
    const url = urlOf(st);
    // anything that is not a section puts the open section away: its history entry stays below, so Back returns to it
    if (!st.sect && sections.isOpen) { sections.hide(); nav.setActive(null); }
    if (replace) { st.n = now.n; history.replaceState(st, '', url); } else history.pushState(st, '', url);
    states.length = st.n;
    states[st.n] = st;
    now = st;
    chrome(st);
    return st;
  }
  const focusLabel = (w) => { const e = field.labelEl(w); if (e && field.level) e.focus({ preventScroll: true }); else $('#field')?.focus({ preventScroll: true }); };

  // a case study that comes back (reload, Back, a pasted link) returns to where it was read: the saved offset, else the linked line
  function restoreReading(st) {
    if (!layer.isOpen || st.arrival?.a) return;
    if (st.scroll > 24) {
      if (phone() && layer.sheet?.name !== 'full') layer.detent('full', { snap: true });
      layer.scroller.scrollTop = st.scroll;
    } else if (st.anchor && !st.arrival) later(0, () => layer.flash(st.anchor));
  }
  // reading position is kept in the entry itself, quietly: replaceState, after the reader stops
  let scrollT = 0;
  layer.scroller.addEventListener('scroll', () => {
    clearTimeout(scrollT);
    scrollT = setTimeout(() => {
      if (!now || now.level !== 2 || !layer.isOpen || layer.state !== 'open') return;
      const y = Math.round(layer.scroller.scrollTop);
      if (y === now.scroll) return;
      now.scroll = y;
      history.replaceState({ ...now }, '');
    }, 250);
  }, { passive: true });

  // ---- the transitions ----
  // L0 -> L1 -> L2: the camera flies to the neighbourhood, its bridges draw on, then the case study grows out of the label
  function showWork(st, { label = null, instant = false } = {}) {
    settleAll();
    peek.close();
    const w = st.work;
    const ph = phone();
    const already = field.selected === w && field.level >= 1;
    field.select(w, ph ? 'half' : 'full', { snap: instant });
    const go = () => {
      const from = instant ? null : field.labelRect(w);
      if (!ph) field.reframe('strip', instant);
      layer.open(w, st, { from, instant, label: field.labelEl(w) });
      restoreReading(st);
      announce(`${BY_ID[w].name}, case study open. Nearest: ${bridges(w, P).map((n) => `${BY_ID[n.to].name} ${fmt(n.score)}`).join(', ')}.`);
      if (st.anchor) field.ring(st.anchor); else later(60, () => layer.spy());
    };
    if (instant || ph) later(instant ? 0 : 140, go);
    else later(already ? 0 : 380, go);
  }
  function showNeighborhood(st, { instant = false } = {}) {
    settleAll();
    peek.close();
    const w = st.work;
    if (layer.isOpen) {
      field.reframe('full', instant);
      layer.close({ to: field.labelTargetRect(w), instant, label: field.labelEl(w) });
    } else field.select(w, 'full', { snap: instant });
    if (layer.isOpen || layer.state === 'closing') field.ring(null);
    announce(`${BY_ID[w].name}. Nearest: ${bridges(w, P).map((n) => `${BY_ID[n.to].name} ${fmt(n.score)}`).join(', ')}. Press Enter to read.`);
    later(instant || reduced.matches ? 0 : 700, placeOpen);
  }
  // the one way on from a neighbourhood: a quiet mono line pinned under the held name
  const oc = document.createElement('button');
  oc.type = 'button';
  oc.className = 'opencase';
  oc.innerHTML = 'Open case study <span aria-hidden="true">&rarr;</span>';
  oc.addEventListener('click', () => { if (now.work && now.level === 1) openWork(now.work, { label: field.labelEl(now.work) }); });
  $('#stage').append(oc);
  function hideOpen() { oc.classList.remove('on'); oc.inert = true; }
  hideOpen();
  function placeOpen() {
    const r = now.work && now.level === 1 && !layer.isOpen && !sections.isOpen ? field.labelRect(now.work) : null;
    if (!r) return hideOpen();
    const w = oc.offsetWidth || 150;
    const h = oc.offsetHeight || 30;
    const clampX = (x) => Math.min(Math.max(x, 12), innerWidth - w - 12);
    const ctl = [...document.querySelectorAll('.zoom, .home, .dock')].map((e) => e.getBoundingClientRect()).filter((q) => q.width);
    const others = [...ctl, ...field.otherRects(now.work), { left: r.left - 2, right: r.right + 2, top: r.top - 2, bottom: r.bottom + 2 }];
    const rings = field.heldPoints().map(([px, py]) => ({ left: px - 18, right: px + 18, top: py - 18, bottom: py + 18 }));
    others.push(...rings);
    const hit = (x, y) => others.some((o) => x < o.right + 4 && x + w + 4 > o.left && y < o.bottom + 4 && y + h + 4 > o.top);
    // under the name first, then under its right end, then above it, then beside it, then sliding further down
    const tries = [[r.left, r.bottom + 6], [r.right - w, r.bottom + 6], [r.left, r.top - h - 6], [r.right + 10, r.top + (r.height - h) / 2], [r.right - w, r.top - h - 6]];
    for (let dy = 14; dy <= 96; dy += 12) tries.push([r.left, r.bottom + 6 + dy], [r.right - w, r.bottom + 6 + dy], [(r.left + r.right - w) / 2, r.bottom + 6 + dy]);
    // a crowded neighbourhood: sweep the whole width at growing distances above and below the name
    for (let dy = 14; dy <= 200; dy += 14) for (let tx = 12; tx <= innerWidth - w - 12; tx += 24) tries.push([tx, r.bottom + 6 + dy], [tx, r.top - h - 6 - dy]);
    const pick = tries.map(([tx, ty]) => [clampX(tx), ty]).find(([tx, ty]) => ty > 60 && ty + h < innerHeight - 12 && !hit(tx, ty)) || [clampX(r.left), r.bottom + 6];
    const [x, y] = pick;
    oc.style.setProperty('--c', groupTextVar(BY_ID[now.work].g));
    oc.style.transform = `translate3d(${x.toFixed(1)}px,${y.toFixed(1)}px,0)`;
    oc.inert = false;
    oc.classList.add('on');
  }
  addEventListener('resize', () => { if (oc.classList.contains('on')) placeOpen(); });
  function showHome(instant = false) {
    settleAll();
    peek.close();
    if (layer.isOpen) { const w = layer.work; field.reframe('full', instant); layer.close({ to: field.labelTargetRect(w), instant, label: field.labelEl(w) }); }
    field.ring(null);
    field.home();
    announce('Overview. My opening line, with my work around it.');
  }

  // the ride lasts as long as the edge is long: clamp(len/1.6, 200, 320) ms. Without a measured length the middle of the range.
  const rideMs = (a, b) => { const len = field.edgeLen?.(a, b); return Math.round(Math.min(320, Math.max(200, Number.isFinite(len) ? len / 1.6 : 260))); };

  // Follow: the dot rides the real edge, the new case study lands with its sentence at the height the old one was
  function followVisual(st, { a, b, ys, reverse = false, fromWork, kb = false }) {
    settleAll();
    peek.close();
    const ph = phone();
    const anchor = reverse ? b : st.anchor; // the sentence to land
    const w = st.work;
    const swap = () => layer.swap(w, st, { anchor, ys, shift: ph ? innerHeight * 0.08 - layer.el.getBoundingClientRect().top : 0 });
    const ring = () => field.ring(anchor);
    // keyboard and reduced motion: the new case lands at once, the edge is shown, no dot rides
    if (reduced.matches || kb) { field.select(w, ph ? 'half' : 'strip', { snap: true }); swap(); ring(); return; }
    const ms = rideMs(a, b);
    if (!ph) {
      field.ride(a, b, ms);
      later(Math.round(ms * 0.15), () => field.select(w, 'strip'));
      later(Math.round(ms * 0.45), () => { swap(); ring(); });
    } else {
      // the case lands at the detent the reader was at. From full the sheet steps down to half for the ride, so the field is visible, then returns.
      const keep = layer.sheet?.name || 'half';
      const frame = keep === 'peek' ? 'peek' : 'half';
      if (keep === 'full') layer.detent('half');
      later(120, () => field.ride(a, b, ms));
      later(120 + Math.round(ms * 0.3), () => field.select(w, frame));
      later(120 + Math.round(ms * 0.85), () => { swap(); ring(); });
      if (keep === 'full') later(160 + ms, () => layer.detent('full'));
    }
  }

  // a bridge d: { to, a, b, score } followed from the work being read, or from the field
  function followEdge(d, { srcEl = null, ys = null, label = null, kb = false } = {}) {
    const to = d.to;
    const from = now.work;
    if (!from || to === from) return;
    if (now.level === 2 && layer.isOpen) {
      const r = layer.el.getBoundingClientRect();
      const top = phone() ? innerHeight * 0.08 : r.top;
      const y0 = srcEl ? srcEl.getBoundingClientRect().top : (ys ?? top + r.height * 0.38);
      const yy = Math.min(Math.max(y0, top + 96), (phone() ? innerHeight : r.bottom) - 170);
      now.src = { a: d.a, ys: yy, el: null };
      now.focus = { a: d.a, to };
      const st = fresh(to, 2, { trail: [...now.trail, { work: to, score: d.score, a: d.a, b: d.b }], arrival: { from, anchor: d.b, score: d.score, a: d.a }, anchor: d.b });
      commit(st);
      followVisual(st, { a: d.a, b: d.b, ys: yy, fromWork: from, kb });
      focusAfter(st);
      announce(`${BY_ID[to].name}. Nearest to ${BY_ID[from].name}, score ${d.score}. The sentence you were reading, and this one, are joined by that edge.`);
      return;
    }
    // at L1: the field follows the edge, and the next press opens it
    settleAll();
    const st = fresh(to, 1);
    commit(st);
    const ms = rideMs(d.a, d.b);
    field.ride(d.a, d.b, ms);
    field.cursorTo(d.b);
    later(Math.round(ms * 0.15), () => field.select(to, phone() ? 'half' : 'full'));
    later(reduced.matches ? 0 : ms + 120, placeOpen);
    announce(`${BY_ID[to].name}. Nearest to ${BY_ID[from].name}, score ${d.score}. Press Enter to read.`);
  }
  const focusAfter = (st) => later(reduced.matches ? 0 : 340, () => { const e = layer.article.querySelector(`[data-s="${st.anchor}"]`); (e ?? layer.article.querySelector('h1'))?.focus({ preventScroll: true }); });

  // ---- entry points ----
  function openWork(id, { label = null, instant = false } = {}) {
    if (!BY_ID[id]) return;
    if (now.work === id && now.level === 2) return;
    // from the overview the neighbourhood is a real step: Back from the case study returns to it
    if (!(now.work === id && now.level === 1)) commit(fresh(id, 1));
    const st = commit(fresh(id, 2));
    showWork(st, { label, instant });
  }
  function selectWork(id) {
    if (!BY_ID[id]) return;
    if (now.level >= 1 && now.work === id) return now.level === 1 ? openWork(id) : undefined;
    const st = commit(fresh(id, 1));
    showNeighborhood(st);
  }
  function closeToL1() {
    if (now.level !== 2) return false;
    const prev = states[now.n - 1];
    if (prev && prev.work === now.work && prev.level === 1) { history.back(); return true; }
    const st = commit({ ...now, key: key(), level: 1, arrival: null, anchor: null }, true);
    showNeighborhood(st);
    return true;
  }
  function toHome() {
    if (now.level === 0) return false;
    const prev = states[now.n - 1];
    if (now.level === 1 && prev && prev.level === 0) { history.back(); return true; }
    const st = commit(fresh(null, 0), true);
    showHome();
    return true;
  }

  // ---- sections: Work, Experience, Résumé, Contact are layers over whatever the field is showing ----
  const SECT = /^#(work|experience|resume|contact)$/;
  function openSection(name, opener = null) {
    if (now.sect === name) return closeSection();
    const st = { ...now, key: key(), sect: name };
    if (now.sect) commit(st, true); // another section replaces this one in place
    else commit({ ...st, n: now.n + 1, pushed: true });
    sections.show(name, { from: opener });
  }
  function closeSection() {
    if (!now.sect) return false;
    if (now.pushed) history.back();
    else { commit({ ...now, key: key(), sect: null }, true); sections.hide({ restoreFocus: true }); }
    return true;
  }
  const sectState = (h) => { const m = SECT.exec(h || ''); return m ? m[1] : null; };

  // ---- links ----
  document.addEventListener('click', (e) => {
    const link = e.target.closest('a[href^="#"], button[data-close]');
    if (!link || e.defaultPrevented || e.button || e.metaKey || e.ctrlKey || e.shiftKey) return;
    if (link.matches('button[data-close]')) { e.preventDefault(); closeToL1(); return; }
    const d = link.dataset;
    const href = link.getAttribute('href');
    if (link.classList.contains('skip')) return;
    if ('follow' in d && layer.el.contains(link)) {
      e.preventDefault();
      const srcEl = link.closest('[data-s]') ?? link.closest('li')?.querySelector('[data-here]') ?? link.closest('.sheet-chips') ?? link;
      followEdge({ to: d.to, a: d.a, b: d.b, score: d.score }, { srcEl, kb: e.detail === 0 });
      return;
    }
    if ('return' in d) { e.preventDefault(); history.back(); return; }
    if ('crumb' in d) { e.preventDefault(); history.go(-Number(d.crumb)); return; }
    const id = idOf(href);
    if (id) {
      e.preventDefault();
      if (link.closest('#sect')) sections.hide();
      // while a case study is open, another work's name in the field is a bridge to follow when one joins them
      if (now.level === 2 && link.classList.contains('wl') && id !== now.work) {
        const n = field.bridges.find((x) => x.to === id);
        if (n) return followEdge({ to: id, a: n.a.id, b: n.b.id, score: fmt(n.score) }, {});
      }
      // a first press on a name in the field holds at its neighbourhood. Enter, or a second press, opens it.
      if (link.classList.contains('wl') && e.detail > 0 && now.level < 2 && !(now.level === 1 && now.work === id)) { selectWork(id); return; }
      openWork(id, { label: link.classList.contains('wl') ? link : null });
      return;
    }
    if (href === '#top') { e.preventDefault(); toHome(); return; }
    if (SECT.test(href)) {
      e.preventDefault();
      openSection(href.slice(1), link);
    }
  });

  // ---- the field ----
  field.onPick = (i, how = {}) => {
    const w = workOfIndex(i);
    if (!w) return;
    // at L1 a bridge's far sentence follows that edge, anything else of the same work opens it
    if (field.level >= 1) {
      const n = field.bridges.find((x) => x.bi === i);
      if (n && w !== now.work) return followEdge({ to: n.to, a: n.a.id, b: n.b.id, score: fmt(n.score) });
      if (w === now.work) return now.level === 1 ? openWork(w, { label: field.labelEl(w) }) : undefined;
    }
    selectWork(w);
  };
  field.onHome = () => { if (now.level === 2) closeToL1(); else toHome(); };
  field.onFollowEdge = (n) => followEdge({ to: n.to, a: n.a.id, b: n.b.id, score: fmt(n.score) });
  // a finger on the map during a phone Follow ends the ride and leaves the sheet at half
  $('#field').addEventListener('pointerdown', () => { if (fx.some((o) => o.cancelable && !o.done)) settleAll({ cancel: true }); });
  layer.hooks.closed = () => { if (phone() && sections.isOpen) { for (const el of document.querySelectorAll('#stage > :not(#sect, #live, #sparse)')) el.inert = true; } else for (const el of document.querySelectorAll('#stage > *')) el.inert = false; if (now.work && now.level === 1) focusLabel(now.work); };
  layer.hooks.opened = () => { if (now.level === 2 && !now.anchor) layer.article.querySelector('h1')?.focus({ preventScroll: true }); };
  layer.hooks.shareUrl = () => location.origin + base() + hashOf(now, false);
  layer.hooks.dismiss = () => { if (now.level === 2) closeToL1(); };
  layer.hooks.detent = (d) => {
    if (!phone() || now.level !== 2) return;
    field.reframe(d === 'full' || d === 'half' ? 'half' : 'peek');
    // the phone dock (sections, search) stays live at every detent, so the sheet is never modal
    for (const el of document.querySelectorAll('#stage > :not(#layer, #live, #sparse, .dock)')) el.inert = d === 'full';
    layer.el.setAttribute('aria-modal', 'false');
  };

  // ---- section hooks: the nav marks where you are, the field steps aside, a phone sheet takes the screen ----
  const others = '#stage > :not(#sect, #live, #sparse)';
  const reinert = () => {
    const full = phone() && layer.isOpen && layer.sheet?.name === 'full';
    for (const el of document.querySelectorAll(others)) el.inert = full && el !== layer.el && !el.classList.contains('dock');
  };
  Object.assign(sections.hooks, {
    opening: (k) => {
      nav.setActive(k);
      $('#stage').dataset.sect = k;
      if (phone()) for (const el of document.querySelectorAll(others)) el.inert = true;
      else if (k !== 'contact') field.shift(innerWidth * 0.12);
    },
    swapped: (k) => { nav.setActive(k); $('#stage').dataset.sect = k; field.shift(k === 'contact' || phone() ? 0 : innerWidth * 0.12); },
    closing: () => { nav.setActive(null); delete $('#stage').dataset.sect; field.shift(0); },
    closed: () => { nav.setActive(null); delete $('#stage').dataset.sect; field.shift(0); if (phone()) reinert(); },
    dismiss: () => closeSection(),
  });

  // ---- search is part of the view. It is kept in the address with replaceState, so typing never adds an entry ----
  // The search owner can take this over by setting router.searchHook = { open(q, mode), close(), state() }
  const dom = {
    box: () => document.getElementById('cmd'),
    input: () => document.getElementById('s-q'),
    state() {
      const b = this.box();
      if (!b || !b.classList.contains('on')) return null;
      const meaning = b.querySelector('[data-m="meaning"]');
      return { q: this.input().value.trim().slice(0, 120), m: meaning?.getAttribute('aria-pressed') === 'true' && meaning.dataset.model === 'ready' ? 'meaning' : '' };
    },
    open(q) {
      const btn = [...document.querySelectorAll('button.find')].find((x) => x.offsetParent && !x.disabled);
      if (!btn) return false;
      btn.click();
      const i = this.input();
      if (q && i) { i.value = q; i.dispatchEvent(new Event('input', { bubbles: true })); }
      return true;
    },
    close() {
      for (let k = 0; k < 2 && this.state(); k++) this.input().dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }));
    },
  };
  const hook = { searchHook: null };
  const sh = () => hook.searchHook ?? dom;
  let restoring = false;
  let syncT = 0;
  function syncSearch() {
    if (!now || restoring) return;
    const s = sh().state();
    const q = s?.q ?? '';
    const m = s?.m ?? '';
    if ((now.q ?? '') === q && (now.m ?? '') === m) return;
    now.q = q;
    now.m = m;
    history.replaceState({ ...now }, '', urlOf(now));
  }
  const syncSoon = () => { clearTimeout(syncT); syncT = setTimeout(syncSearch, 350); };
  // open or close search to match a state that came back from history or from a link
  function syncSearchTo(st) {
    const open = sh().state();
    if (!!st.q === !!open && (!open || open.q === st.q)) return;
    restoring = true;
    if (st.q) {
      sh().open(st.q, st.m === 'meaning' ? 'words' : st.m);
      if (st.m === 'meaning') announce('Meaning search needs its model, so these are keyword results. Choose Meaning to download it.');
    } else sh().close();
    setTimeout(() => { restoring = false; }, 60);
  }
  // app.js calls this once search exists: watch it, and bring back the query from the first address
  function attachSearch() {
    const b = dom.box();
    if (b) new MutationObserver(syncSoon).observe(b, { attributes: true, attributeFilter: ['class'] });
    document.addEventListener('input', (e) => { if (e.target.id === 's-q') syncSoon(); }, true);
    document.addEventListener('click', (e) => { if (e.target.closest?.('#cmd [data-m]')) syncSoon(); }, true);
    if (now.q) syncSearchTo({ ...now });
  }

  // a resize or rotation across the phone breakpoint swaps panel and sheet: rebuild in place, no opening animation, same reading position
  let wasPhone = phone();
  addEventListener('resize', () => {
    const p = phone();
    if (p === wasPhone) return;
    wasPhone = p;
    if (!now) return;
    if (layer.isOpen && now.level === 2) {
      const y = layer.scroller.scrollTop;
      now.scroll = y;
      layer.close({ instant: true });
      showWork({ ...now, arrival: now.arrival, anchor: null }, { instant: true });
      later(30, () => { layer.scroller.scrollTop = y; });
    } else if (now.level === 1) showNeighborhood(now, { instant: true });
  });

  // ---- history ----
  // a state read from an address: a pasted link, an edited hash, a cold load
  const fromHash = (hash, n = 0) => {
    const h = parseHash(hash) ?? { work: null, level: 0, sect: null, anchor: null, q: '', m: '' };
    return { key: key(), n, work: h.work, level: h.level, trail: h.work ? [{ work: h.work }] : [], arrival: null, sect: h.sect, anchor: h.anchor, q: h.q, m: h.m };
  };
  addEventListener('popstate', (e) => {
    const st = e.state?.key ? e.state : fromHash(location.hash, now ? now.n + 1 : 0);
    if (!now || st.key === now.key) return;
    const prev = now;
    const back = st.n < prev.n;
    now = st;
    states[st.n] = st;
    chrome(st);
    const same = prev.work === st.work && prev.level === st.level;
    syncSearchTo(st);
    if (st.sect) {
      if (!same) { if (!st.work) showHome(); else if (st.level === 1) showNeighborhood(st); else showWork(st); }
      if (sections.kind === st.sect && sections.isOpen) return;
      sections.show(st.sect, { from: nav.item(st.sect) });
      return;
    }
    if (prev.sect) { sections.hide({ restoreFocus: true }); if (same) return; }
    if (!st.work) return showHome();
    if (st.level === 1) return showNeighborhood(st);
    if (prev.level === 2 && layer.isOpen && prev.work !== st.work) {
      // Back and forward run the same Follow, along the same edge, with the line where it was
      const src = back ? st.src : prev.src;
      const arr = back ? prev.arrival : st.arrival;
      const a = back ? arr?.anchor : arr?.a;
      const b = back ? arr?.a : arr?.anchor;
      const ys = src?.ys ?? innerHeight * 0.4;
      const target = { ...st, anchor: back ? (st.src?.a ?? null) : st.anchor };
      if (a && b) {
        followVisual({ ...st, anchor: target.anchor }, { a, b, ys, reverse: back, fromWork: prev.work });
        if (back) layer.el.dataset.back = '1';
        focusAfter({ ...st, anchor: target.anchor });
        announce(`${BY_ID[st.work].name}.`);
        return;
      }
    }
    showWork(st, {});
  });
  addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      if (peek.close()) return;
      if (now.sect) { e.preventDefault(); closeSection(); return; }
      if (document.querySelector('dialog[open]')) return;
      if (settleCheck()) { e.preventDefault(); return; }
      if (now.level === 2) { e.preventDefault(); closeToL1(); } else if (now.level === 1) { e.preventDefault(); toHome(); }
    }
  });
  // Escape mid-flight first finishes the flight, then steps out
  const settleCheck = () => false;
  window.__state = () => now;

  // ---- first paint: a deep link or a reload ----
  const hs = history.state?.key ? history.state : null;
  const st0 = hs ?? fromHash(location.hash);
  states[st0.n] = st0;
  now = st0;
  // an address that names no view and no element on the page is dropped, one that does is left alone
  const known = parseHash(location.hash) || byHash(location.hash) || !location.hash;
  history.replaceState(st0, '', known ? (parseHash(location.hash) ? base() + hashOf(st0) : undefined) : base());
  chrome(st0);
  if (st0.work) {
    if (st0.level === 2) showWork(st0, { instant: true });
    else showNeighborhood(st0, { instant: true });
  }
  if (st0.sect) sections.show(st0.sect, { instant: true });
  // a search result: its work opens with that sentence landed and lit, at the height of the row that was chosen
  function find(p, ys, score, query) {
    const to = WORKS.find((w) => p.id.startsWith(`${w.id}.`))?.id;
    sections.hide();
    if (!to) { announce(`${p.text}`); return; }
    if (now.work === to && now.level === 2) { layer.flash(p.id); field.ring(p.id); return; }
    const st = fresh(to, 2, { arrival: { from: null, anchor: p.id, score, a: null, query }, anchor: p.id });
    // from an open search, Back returns to that search, so the neighbourhood is not a step of its own
    if (!(now.work === to && now.level === 1) && now.level !== 2 && !now.q) commit(fresh(to, 1));
    commit(st);
    showWork(st, {});
    later(reduced.matches ? 0 : 900, () => { layer.flash(p.id); field.ring(p.id); });
  }
  return { attachSearch, get searchHook() { return hook.searchHook; }, set searchHook(v) { hook.searchHook = v; }, urlOf, hashOf, shareUrl: () => location.origin + base() + hashOf(now, false), openQuery: (q, m = '') => { restoring = true; sh().open(q, m); setTimeout(() => { restoring = false; syncSearch(); }, 60); }, openWork, selectWork, closeToL1, toHome, followEdge, find, openSection, closeSection, get state() { return now; }, settleAll };
}
