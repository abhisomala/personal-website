// The floating pill: an ink underline slides between items on a spring and rests when the pointer or focus leaves.
import { spring } from './spring.js';

export function createNav(pill) {
  const ul = pill.querySelector('.ul');
  const items = [...pill.querySelectorAll('a')];
  let on = false;
  const x = spring({ k: 380, c: 32, from: 0, eps: 0.05, onUpdate: paint });
  const w = spring({ k: 380, c: 32, from: 0, eps: 0.05, onUpdate: paint });
  function paint() { ul.style.transform = `translate3d(${x.x}px,0,0)`; ul.style.width = `${Math.max(w.x, 0)}px`; }
  function to(a) {
    const first = !on;
    on = true;
    const l = a.offsetLeft + 12;
    const r = a.offsetWidth - 24;
    if (first) { x.snap(l); w.snap(r); } else { x.set(l); w.set(r); }
    ul.style.opacity = '1';
  }
  const off = () => { on = false; ul.style.opacity = '0'; };
  for (const a of items) {
    a.addEventListener('pointerenter', (e) => e.pointerType === 'mouse' && to(a));
    a.addEventListener('focus', () => a.matches(':focus-visible') && to(a));
  }
  pill.addEventListener('pointerleave', off);
  pill.addEventListener('focusout', (e) => { if (!pill.contains(e.relatedTarget)) off(); });
}
