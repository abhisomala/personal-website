// Work, Experience, Résumé and Contact: each opens as an emergent layer over the live field, never as a page.
// Work and Experience are the field's own labels, flown into a ranked list. Desktop grows from the nav item, phone is a bottom sheet.
import * as C from '../shared/content.js';
import { BY_ID, heroNeighbors, fmt } from './graph.js';
import { groupTextColor, groupTextVar } from './engine.js';
import { esc, mark, span } from './render.js';
import { resume } from './finish.js';
import { reduced } from './spring.js';
import { createSheet } from './sheet.js';
import { createEmerge } from './emerge.js';
import { createFlight } from './flight.js';

const $ = (s) => document.querySelector(s);
const phone = () => matchMedia('(max-width: 599px)').matches;
const EASE = 'cubic-bezier(.2,.8,.2,1)';
export const TITLES = { work: 'Work', experience: 'Experience', resume: 'Résumé', contact: 'Contact' };
const DETENT = { work: 'full', experience: 'full', resume: 'full', contact: 'half' };

export function createSections({ engine, field, hooks = {} }) {
  const P = engine.P;
  const el = $('#sect');
  const paper = el.querySelector('.sect-paper');
  const scroller = el.querySelector('.sect-scroll');
  const body = el.querySelector('.sect-body');
  const title = el.querySelector('#sect-t');
  const stage = $('#stage');
  const live = $('#live');
  let kind = null;
  let state = 'closed'; // opening, open, closing, closed
  let opener = null;
  let sheet = null;
  let copyTimer = 0;
  let printTimer = 0;
  let restore = false;

  // ---- content: every line comes from content.js, every score from the vectors ----
  const best = new Map();
  for (const n of heroNeighbors(P, P.length)) if (!best.has(n.to)) best.set(n.to, n.score);
  const dated = (d) => (d ? span(d) : '');
  const ROWS = {
    work: () => C.projects.map((p) => ({ id: p.id, deck: C.copy.projects[p.id].short, meta: p.id === 'algae' ? [p.tier] : [p.dates && !p.tag.includes(p.dates) ? dated(p.dates) : null, p.tag] })),
    experience: () => [
      ...C.experience.map((x) => ({ id: x.id, deck: C.copy.experience[x.id].short.replace(/^Founding engineer\. /, ''), role: x.role, meta: [`${x.current ? 'Now · ' : ''}${dated(x.dates)}`] })),
      ...C.leadership.map((l) => ({ id: l.id, deck: C.copy.leadership[l.id].short, role: l.role, meta: [dated(l.dates)] })),
    ],
  };
  const list = (k) => {
    const rows = ROWS[k]().sort((a, b) => (best.get(b.id) ?? 0) - (best.get(a.id) ?? 0));
    const key = k === 'work' ? 'Ranked by how near each sits to my opening line, cosine' : 'Roles and public impact, ranked by the same similarity';
    return `<p class="s-key">${key}</p><ol class="s-rows">${rows.map((r, i) => `<li><a class="srow" href="#work-${r.id}" data-open="${r.id}" data-glow="${r.id}" style="--c:${groupTextVar(BY_ID[r.id].g)}">
<span class="sr-no" aria-hidden="true">${String(i + 1).padStart(2, '0')}</span>
<span class="sr-main"><span class="sr-name">${esc(BY_ID[r.id].name)}</span>${r.role ? `<span class="sr-role">${esc(r.role)}</span>` : ''}<span class="sr-deck">${esc(r.deck)}</span></span>
<span class="sr-meta">${r.meta.filter(Boolean).map((m) => `<span>${esc(m)}</span>`).join('')}</span>
<span class="sr-score" aria-label="cosine to my opening line ${fmt(best.get(r.id) ?? 0)}">${fmt(best.get(r.id) ?? 0)}</span><span class="sr-go" aria-hidden="true">&#8599;</span></a></li>`).join('')}</ol>`;
  };
  const pageResume = () => {
    const note = C.contact.resumeReady
      ? `<a class="btn" href="${esc(C.contact.resume)}">Download the PDF</a>`
      : `<p class="s-note">A PDF is not posted yet. This page prints as a one-page résumé, or <a href="mailto:${C.contact.email}">email me</a> and I’ll send one.</p>`;
    return `<div class="s-actions">${note}<button type="button" class="btn" data-print>Print</button></div><article class="r-sheet" aria-label="Résumé, one page">${resume()}</article>`;
  };
  const pageContact = () => {
    const mail = C.contact.email;
    return `<p class="c-lab">Email</p>
<button type="button" class="c-email" aria-label="Copy ${esc(mail)}">${[...mail].map((ch) => `<span aria-hidden="true">${esc(ch)}</span>`).join('')}</button>
<div class="s-actions"><button type="button" class="btn c-copy" data-copy><span class="c-copy-t">Copy</span></button><a class="btn" href="mailto:${esc(mail)}">Write ↗</a></div>
<ul class="c-links"><li><a href="${esc(C.contact.github)}">GitHub <span aria-hidden="true">↗</span></a></li><li><a href="${esc(C.contact.linkedin)}">LinkedIn <span aria-hidden="true">↗</span></a></li></ul>
<p class="c-based">${esc(C.person.based)}</p><p class="sr" role="status" id="c-status"></p>`;
  };
  const PAGE = { work: () => list('work'), experience: () => list('experience'), resume: pageResume, contact: pageContact };

  // Experience frames the opening line and its five nearest edges in the part of the stage the panel leaves free
  const frame = (k, on) => {
    if (k !== 'experience' || phone()) return;
    if (!on) return field.frameLine?.(false);
    field.frameLine?.(true, { left: el.offsetLeft + el.offsetWidth + 24, top: 76, right: innerWidth, bottom: innerHeight - 24 });
  };
  function fill(k) {
    kind = k;
    el.dataset.kind = k;
    title.textContent = TITLES[k];
    body.innerHTML = PAGE[k]();
    scroller.scrollTop = 0;
  }

  // ---- copy: the address, with a weight ripple through its letters ----
  function copy() {
    const btn = body.querySelector('.c-copy');
    const t = btn.querySelector('.c-copy-t');
    const say = (s, st) => { t.textContent = s; btn.dataset.state = st ?? ''; body.querySelector('#c-status').textContent = s; };
    clearTimeout(copyTimer);
    const done = (ok) => {
      if (ok) {
        say('Copied ✓', 'ok');
        if (!reduced.matches) body.querySelectorAll('.c-email span').forEach((s, i) => s.animate({ fontWeight: [480, 720, 480] }, { duration: 300, delay: i * 8, easing: 'ease-in-out' }));
      } else {
        getSelection().selectAllChildren(body.querySelector('.c-email'));
        say('Select and copy', 'fail');
      }
      copyTimer = setTimeout(() => say('Copy', ''), 1600);
    };
    (navigator.clipboard ? navigator.clipboard.writeText(C.contact.email).then(() => done(true), () => done(false)) : Promise.resolve(done(false)));
  }
  // letters keep their own width, so the ripple never moves the address
  const pinLetters = () => body.querySelectorAll('.c-email span').forEach((s) => { s.style.width = ''; s.style.width = `${s.getBoundingClientRect().width}px`; });

  // ---- the surface ----
  const flight = createFlight(stage);
  const emerge = createEmerge({
    el, paper, content: scroller, radius: 14,
    onPaint: (p) => flight.on && flight.paint(p),
    onRest: (p) => {
      flight.clear();
      if (p === 1 && state === 'opening') { state = 'open'; arrived(); }
      else if (p === 0 && state === 'closing') finish();
    },
  });
  function arrived() {
    title.focus({ preventScroll: true });
    if (kind === 'contact') pinLetters();
    hooks.opened?.(kind);
  }
  const rise = () => {
    const list = [...body.querySelectorAll('.s-key, .srow, .s-actions, .r-sheet, .c-lab, .c-email, .c-links, .c-based')];
    list.forEach((b, i) => b.animate(reduced.matches ? { opacity: [0, 1] } : { opacity: [0, 1], transform: ['translateY(8px)', 'none'] }, { duration: reduced.matches ? 150 : 320, delay: reduced.matches ? 0 : 160 + Math.min(i, 10) * 26, easing: EASE, fill: 'backwards' }));
  };

  function show(k, { from = null, instant = false } = {}) {
    if (state === 'closing' && kind !== k) finish(true);
    if (state === 'opening' || state === 'open') {
      if (kind === k) return;
      // another section: the paper stays, the content changes
      flight.clear();
      frame('experience', false);
      fill(k);
      rise();
      hooks.swapped?.(k);
      frame(k, true);
      if (phone()) sheet?.to(DETENT[k]);
      return;
    }
    const reopening = state === 'closing';
    restore = false;
    state = 'opening';
    opener = from;
    if (!reopening) {
      fill(k);
      el.hidden = false;
      el.classList.add('on');
      el.setAttribute('aria-modal', String(phone()));
    }
    announce(`${TITLES[k]} open.`);
    hooks.opening?.(k);
    frame(k, true);
    if (phone()) {
      sheet ||= createSheet(el, scroller, { onDismiss: () => hooks.dismiss?.(), onDetent: (d) => hooks.detent?.(d) });
      sheet.to(DETENT[k], { snap: instant });
      if (!instant) rise();
      state = 'open';
      arrived();
      return;
    }
    if (instant || reduced.matches) {
      if (!instant) el.animate({ opacity: [0, 1] }, { duration: 150 });
      emerge.snap(1);
      return;
    }
    if (!reopening) {
      // the paper starts at the nav item, the labels start where they are in the field
      emerge.prime();
      if (k === 'work' || k === 'experience') {
        const room = el.getBoundingClientRect();
        const pairs = [...body.querySelectorAll('.srow')].map((row) => ({ row: row.querySelector('.sr-name'), label: field.labelEl(row.dataset.open) }))
          .filter((x) => x.label && x.row.getBoundingClientRect().bottom < room.bottom - 8);
        flight.build(pairs);
        flight.paint(0);
      }
      rise();
    }
    emerge.open(from ? from.getBoundingClientRect() : null);
  }

  function hide({ instant = false, restoreFocus = false } = {}) {
    if (state === 'closed') return;
    if (restoreFocus) restore = true;
    frame('experience', false);
    if (phone()) {
      state = 'closing';
      hooks.closing?.();
      if (instant) { sheet?.to('hidden', { snap: true }); return finish(); }
      sheet.to('hidden');
      setTimeout(() => state === 'closing' && finish(), 420);
      return;
    }
    if (instant || reduced.matches) { emerge.snap(0); return finish(); }
    state = 'closing';
    hooks.closing?.();
    if (kind === 'work' || kind === 'experience') {
      // interrupted while still landing, or at rest: the same flight, reversed
      if (!flight.on) {
        const room = el.getBoundingClientRect();
        const pairs = [...body.querySelectorAll('.srow')].map((row) => ({ row: row.querySelector('.sr-name'), label: field.labelEl(row.dataset.open) }))
          .filter((x) => x.label && x.row.getBoundingClientRect().bottom < room.bottom - 8);
        flight.build(pairs);
        flight.paint(emerge.p);
      }
    }
    emerge.close(opener && document.contains(opener) && opener.offsetParent ? opener.getBoundingClientRect() : null);
  }
  function finish(quick = false) {
    state = 'closed';
    flight.clear();
    el.classList.remove('on');
    el.hidden = true;
    emerge.clear();
    el.style.transform = '';
    body.innerHTML = '';
    kind = null;
    hooks.closed?.(quick);
    if (restore && opener && document.contains(opener)) opener.focus({ preventScroll: true });
    restore = false;
  }
  const announce = (t) => { live.textContent = ''; setTimeout(() => { live.textContent = t; }, 30); };

  // ---- controls ----
  el.addEventListener('click', (e) => {
    const pr = e.target.closest('[data-print]');
    if (pr) {
      clearTimeout(printTimer);
      pr.dataset.state = 'ok';
      pr.textContent = 'Opening print…';
      live.textContent = 'Opening the print dialog.';
      printTimer = setTimeout(() => { pr.dataset.state = ''; pr.textContent = 'Print'; }, 1600);
      return setTimeout(() => window.print(), 60);
    }
    if (e.target.closest('[data-sclose]')) { e.preventDefault(); hooks.dismiss?.(); return; }
    if (e.target.closest('[data-copy], .c-email')) return copy();
  });
  el.addEventListener('pointerover', (e) => { const r = e.target.closest?.('[data-glow]'); if (r && e.pointerType === 'mouse') field.glow(r.dataset.glow); });
  el.addEventListener('pointerleave', () => field.glow(null));
  el.addEventListener('focusin', (e) => { const r = e.target.closest?.('[data-glow]'); if (r && e.target.matches(':focus-visible')) field.glow(r.dataset.glow); });
  el.addEventListener('focusout', () => field.glow(null));

  return {
    el, show, hide, hooks,
    get kind() { return kind; },
    get state() { return state; },
    get isOpen() { return state === 'opening' || state === 'open'; },
    get sheet() { return sheet; },
    get opener() { return opener; },
    detent(d, o) { sheet?.to(d, o); },
  };
}
