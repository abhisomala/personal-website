// Small interactions that come from the semantics, not from decoration. Pure DOM on top of the field: no hooks into field.js.
import { bridges, BY_ID } from './graph.js';

const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const $$ = (s, r = document) => [...r.querySelectorAll(s)];

export function createPolish(engine) {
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

  // 2. Score roll. A score counts up to its true value when it first appears, so the eye reads it as a measurement being taken.
  const fmtScore = (v) => v.toFixed(2).replace(/^0/, '');
  const rolling = new WeakMap();
  const roll = (el) => {
    const text = el.textContent.trim();
    if (el.dataset.final === text || !/^\.\d\d$/.test(text)) return;
    el.dataset.final = text;
    if (reduced.matches) return;
    el.dataset.busy = '1';
    const to = parseFloat(`0${text}`);
    const t0 = performance.now();
    cancelAnimationFrame(rolling.get(el));
    const step = (t) => {
      const u = Math.min(1, (t - t0) / 420);
      const e = 1 - (1 - u) ** 4;
      el.textContent = u < 1 ? fmtScore(to * e) : text;
      if (u < 1) rolling.set(el, requestAnimationFrame(step));
      else queueMicrotask(() => setTimeout(() => delete el.dataset.busy, 0));
    };
    rolling.set(el, requestAnimationFrame(step));
  };
  const chipObserver = new MutationObserver((list) => {
    for (const m of list) {
      const el = m.target.nodeType === 3 ? m.target.parentElement : m.target;
      if (el?.classList?.contains('lc') && !el.dataset.busy) roll(el);
    }
  });
  chipObserver.observe(document.querySelector('#labels'), { childList: true, characterData: true, subtree: true });

  // 3. The search key. Pressing / or Cmd+K presses the key drawn in the nav, so the shortcut teaches itself.
  addEventListener('keydown', (e) => {
    if (e.key !== '/' && !((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k')) return;
    for (const k of $$('.find kbd')) { k.classList.remove('pressed'); void k.offsetWidth; k.classList.add('pressed'); }
    for (const f of $$('.find')) { f.classList.remove('pull'); void f.offsetWidth; f.classList.add('pull'); }
  });
  void BY_ID;
}
