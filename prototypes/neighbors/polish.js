// Small interactions that come from the semantics, not from decoration. Pure DOM on top of the field: no hooks into field.js.
import { bridges, BY_ID } from './graph.js';

const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const $$ = (s, r = document) => [...r.querySelectorAll(s)];

export function createPolish(engine, field) {
  const stage = document.querySelector('#stage');
  const byId = new Map();
  for (const el of $$('#labels a.wl')) byId.set(el.getAttribute('href').replace('#work-', ''), el);

  // 1. Kin ripple. Rest on a name and its three nearest works answer in order of similarity, each by the weight of its real score.
  //    Only at the overview: inside a neighbourhood the field already says it.
  let lit = [];
  const clear = () => { for (const el of lit) { el.classList.remove('kin', 'quiet'); el.style.removeProperty('--r'); el.style.removeProperty('--s'); } lit = []; stage.classList.remove('kinning'); };
  const ripple = (id, quiet = false) => {
    clear();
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
  document.addEventListener('pointerover', (e) => { const id = idOf(e); if (id && e.pointerType !== 'touch') { clearTimeout(hoverT); hoverT = setTimeout(() => ripple(id), 140); } });
  document.addEventListener('pointerout', (e) => { if (idOf(e)) { clearTimeout(hoverT); clear(); } });
  document.addEventListener('focusin', (e) => { const id = idOf(e); if (id) ripple(id, true); });
  document.addEventListener('focusout', clear);
  new MutationObserver(clear).observe(stage, { attributes: true, attributeFilter: ['data-lvl'] });

  // 2. (Scores used to count up from zero. Removed: a transient number is a false score, and a measurement is shown only as measured.)

  // 3. The search key. Pressing / or Cmd+K presses the key drawn in the nav, so the shortcut teaches itself.
  addEventListener('keydown', (e) => {
    if (e.key !== '/' && !((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k')) return;
    for (const k of $$('.find kbd')) { k.classList.remove('pressed'); void k.offsetWidth; k.classList.add('pressed'); }
    for (const f of $$('.find')) { f.classList.remove('pull'); void f.offsetWidth; f.classList.add('pull'); }
  });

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
