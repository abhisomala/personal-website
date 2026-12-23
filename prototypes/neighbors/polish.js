// Small interactions that come from the semantics, not from decoration. Pure DOM on top of the field: no hooks into field.js.
import { bridges, BY_ID } from './graph.js';

const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const $$ = (s, r = document) => [...r.querySelectorAll(s)];

export function createPolish(engine, field) {
  const stage = document.querySelector('#stage');
  const byId = new Map();
  for (const el of $$('#labels a.wl')) byId.set(el.getAttribute('href').replace('#work-', ''), el);

  // 1. Kin ripple. Rest on a name and its three nearest works answer in order of similarity, each by the weight of its real score, together, no stagger.
  //    Only at the overview: inside a neighbourhood the field already says it.
  let lit = [];
  const clear = () => { field?.illuminate?.(null); for (const el of lit) { el.classList.remove('kin', 'quiet'); el.style.removeProperty('--r'); el.style.removeProperty('--s'); } lit = []; stage.classList.remove('kinning'); };
  const ripple = (id, quiet = false) => {
    clear();
    // the field draws the real top-3 rings itself when it can. The label fallback below is the same set, same weights.
    if (field?.illuminate) { if ((stage.dataset.lvl || '0') === '0' && !reduced.matches) field.illuminate(id, { instant: quiet }); return; }
    if (reduced.matches || (stage.dataset.lvl || '0') !== '0' || !byId.has(id)) return;
    bridges(id, engine.P, 3).forEach((b, rank) => {
      const el = byId.get(b.to);
      if (!el) return;
      el.style.setProperty('--r', String(rank));
      el.style.setProperty('--s', b.score.toFixed(2));
      el.classList.add('kin');
      el.classList.toggle('quiet', quiet); // keyboard focus shows the relation without animating it
      lit.push(el);
    });
    stage.classList.add('kinning');
  };
  const idOf = (e) => e.target.closest?.('#labels a.wl')?.getAttribute('href')?.replace('#work-', '');
  let hoverT = 0;
  document.addEventListener('pointerover', (e) => { const id = idOf(e); if (id && e.pointerType !== 'touch') { clearTimeout(hoverT); hoverT = setTimeout(() => ripple(id), 60); } });
  document.addEventListener('pointerout', (e) => { if (idOf(e)) { clearTimeout(hoverT); clear(); } });
  document.addEventListener('focusin', (e) => { const id = idOf(e); if (id) ripple(id, true); });
  document.addEventListener('focusout', clear);
  new MutationObserver(clear).observe(stage, { attributes: true, attributeFilter: ['data-lvl'] });

  // 2. (Scores used to count up from zero. Removed: a transient number is a false score, and a measurement is shown only as measured.)

  // 3. Evidence: hovering or focusing a case sentence or an evidence row rings that sentence's own mark in the field, no pan.
  //    A row names its sentence (data-ev). Off-screen marks and unknown ids show nothing. The field draws the edge it ends, if one is drawn.
  const evOf = (t) => t.closest?.('#layer [data-ev], #layer [data-s]');
  const idEv = (el) => el?.dataset.ev ?? el?.dataset.s ?? null;
  let evOn = null;
  const evRing = (id) => {
    if (id === evOn) return;
    evOn = id;
    if (field?.ringSentence) { field.ringSentence(id); return; }
    // fallback on the existing ring: restore the reader's own anchor when the pointer leaves
    field?.ring?.(id ?? window.__router?.state?.anchor ?? null);
  };
  document.addEventListener('pointerover', (e) => { if (e.pointerType === 'mouse') { const el = evOf(e.target); if (el && el !== evOf(e.relatedTarget ?? document.body)) evRing(idEv(el)); } });
  document.addEventListener('pointerout', (e) => { if (e.pointerType === 'mouse' && evOf(e.target) && !evOf(e.relatedTarget ?? document.body)) evRing(null); });
  document.addEventListener('focusin', (e) => { const el = evOf(e.target); if (el) evRing(idEv(el)); });
  document.addEventListener('focusout', (e) => { if (evOf(e.target)) evRing(null); });

  // 4. Edge preview. Hovering or focusing a link to a neighbouring work lights the real bridge to it in the field, with its true cosine.
  //    Only where the field is framed on a work and a real pair exists. Nothing is drawn for any other link.
  const edgeLink = (t) => t.closest?.('#layer .follow, #layer .sheet-chips a, #layer .nearest a[href^="#work-"]');
  let litK = -1;
  const preview = (el) => {
    const from = window.__router?.state?.work;
    const to = el?.getAttribute('href')?.replace('#work-', '');
    const k = from && to ? bridges(from, engine.P, 3).findIndex((b) => b.to === to) : -1;
    if (k === litK) return;
    litK = k;
    field?.lit?.(k);
  };
  document.addEventListener('pointerover', (e) => { if (e.pointerType === 'mouse') { const a = edgeLink(e.target); if (a) preview(a); } });
  document.addEventListener('pointerout', (e) => { if (e.pointerType === 'mouse' && edgeLink(e.target) && !edgeLink(e.relatedTarget)) preview(null); });
  document.addEventListener('focusin', (e) => { const a = edgeLink(e.target); if (a) preview(a); });
  document.addEventListener('focusout', (e) => { if (edgeLink(e.target)) preview(null); });
  void BY_ID;
}
