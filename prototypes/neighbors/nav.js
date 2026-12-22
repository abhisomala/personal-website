// The floating pill: an ink underline slides between items on a spring. At rest it sits under the open section, otherwise it goes away.
import { spring } from './spring.js';

export function createNav(pill) {
  const ul = pill.querySelector('.ul');
  const items = [...pill.querySelectorAll('a')];
  let on = false;
  let current = null; // the item whose section is open
  const x = spring({ k: 380, c: 32, from: 0, eps: 0.05, onUpdate: paint });
  const w = spring({ k: 380, c: 32, from: 0, eps: 0.05, onUpdate: paint });
  function paint() { ul.style.transform = `translate3d(${x.x}px,0,0)`; ul.style.width = `${Math.max(w.x, 0)}px`; }
  function to(a) {
    if (!a.offsetParent) return off(); // the phone has no pill
    const first = !on;
    on = true;
    const l = a.offsetLeft + 12;
    const r = a.offsetWidth - 24;
    if (first) { x.snap(l); w.snap(r); } else { x.set(l); w.set(r); }
    ul.style.opacity = '1';
  }
  const off = () => { on = false; ul.style.opacity = '0'; };
  const rest = () => (current ? to(current) : off());
  for (const a of items) {
    a.addEventListener('pointerenter', (e) => e.pointerType === 'mouse' && to(a));
    a.addEventListener('focus', () => a.matches(':focus-visible') && to(a));
  }
  // the explore control sits left of the pill, so it needs the pill's width (the pill is as wide as its content)
  const stage = pill.closest('#stage');
  const size = () => { if (!stage || !pill.offsetWidth) return; stage.style.setProperty('--pill-w', `${pill.offsetWidth}px`); stage.dataset.pw = ''; };
  if (stage && typeof ResizeObserver !== 'undefined') new ResizeObserver(size).observe(pill);
  size();
  // the appearance icon turns for a pointer press. The keyboard changes it with no motion
  document.addEventListener('click', (e) => {
    const t = e.target.closest?.('[data-theme-toggle]');
    if (!t) return;
    if (e.detail > 0) t.setAttribute('data-swap', ''); else t.removeAttribute('data-swap');
  });
  pill.addEventListener('pointerleave', rest);
  pill.addEventListener('focusout', (e) => { if (!pill.contains(e.relatedTarget)) rest(); });
  const find = (name) => items.find((a) => a.getAttribute('href') === `#${name}`) ?? null;
  return {
    item: (name) => [...document.querySelectorAll('.pill a, .dock-nav a')].find((a) => a.getAttribute('href') === `#${name}` && a.offsetParent) ?? null,
    // the open section: marked in the pill and in the phone dock
    setActive(name) {
      for (const a of document.querySelectorAll('.pill a, .dock-nav a')) {
        if (a.getAttribute('href') === `#${name}`) a.setAttribute('aria-current', 'true'); else a.removeAttribute('aria-current');
      }
      current = name ? find(name) : null;
      rest();
    },
  };
}
