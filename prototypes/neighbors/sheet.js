// Phone: Fig. 1 is a bottom rail of the three nearest works, opening into a full-height sheet.
import { spring, reduced } from './spring.js';
import { bridges, heroNeighbors, HERO_ID } from './graph.js';
import { nb } from './render.js';

export function createSheet({ P }) {
  const fig = document.querySelector('.fig');
  const phone = matchMedia('(max-width: 599px)');
  const rail = document.createElement('nav');
  rail.id = 'rail';
  rail.setAttribute('aria-label', 'Nearest works');
  document.body.append(rail);
  const bar = document.createElement('button');
  bar.type = 'button';
  bar.className = 'sheet-close';
  bar.innerHTML = '<i aria-hidden="true"></i>Close map';
  fig.prepend(bar);

  const scrim = document.createElement('div');
  scrim.className = 'scrim';
  scrim.hidden = true;
  scrim.setAttribute('aria-hidden', 'true');
  document.body.append(scrim);
  const shade = (v) => {
    scrim.style.opacity = Math.max(0, Math.min(1, 1 - v));
    scrim.hidden = !phone.matches || v >= 0.999;
  };

  let open = false;
  let after = null; // what to do once the history entry is gone
  const y = spring({
    k: 300, c: 34, from: 1, eps: 0.002,
    onUpdate: (v) => { fig.style.transform = phone.matches ? `translateY(${v * 100}%)` : ''; shade(v); },
    onRest: () => { if (!open) fig.classList.remove('up'); },
  });

  function show(on) {
    if (on === open) return;
    open = on;
    fig.classList.toggle('up', true);
    document.documentElement.classList.toggle('sheet-open', on);
    for (const el of document.querySelectorAll('body > .spread > :not(.fig), body > .spread > #page > :not(.fig), #rail')) el.inert = on;
    if (on) {
      fig.setAttribute('role', 'dialog');
      fig.setAttribute('aria-modal', 'true');
      fig.setAttribute('aria-label', 'Map');
    } else {
      for (const a of ['role', 'aria-modal', 'aria-label']) fig.removeAttribute(a);
    }
    y.set(on ? 0 : 1);
    if (on) bar.focus({ preventScroll: true });
    else rail.querySelector('button')?.focus({ preventScroll: true });
  }

  const raise = () => {
    if (open) return;
    history.pushState({ ...history.state, sheet: true }, '');
    show(true);
  };
  const lower = (then) => {
    if (!open) return then?.();
    after = then ?? null;
    history.back();
  };

  // Registered before the router's listener: closing the sheet is not a page change.
  addEventListener('popstate', (e) => {
    if (!open) return;
    e.stopImmediatePropagation();
    show(false);
    const then = after;
    after = null;
    then?.();
  });
  addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && open) { e.stopImmediatePropagation(); lower(); }
  }, true);
  bar.addEventListener('click', () => lower());
  scrim.addEventListener('click', () => lower());
  rail.addEventListener('click', (e) => { if (e.target.closest('button')) raise(); });

  let start = null;
  rail.addEventListener('touchstart', (e) => { start = e.touches[0].clientY; }, { passive: true });
  rail.addEventListener('touchmove', (e) => {
    if (start !== null && start - e.touches[0].clientY > 28) { start = null; raise(); }
  }, { passive: true });
  let drag = null;
  bar.addEventListener('touchstart', (e) => { drag = { y: e.touches[0].clientY, d: 0 }; y.stop(); }, { passive: true });
  bar.addEventListener('touchmove', (e) => {
    if (!drag) return;
    e.preventDefault();
    drag.d = Math.max(0, e.touches[0].clientY - drag.y);
    y.x = drag.d / fig.offsetHeight;
    fig.style.transform = `translateY(${drag.d}px)`;
    shade(y.x);
  }, { passive: false });
  bar.addEventListener('touchend', () => {
    if (!drag) return;
    if (drag.d > 90) lower();
    else y.set(0);
    drag = null;
  });
  phone.addEventListener('change', () => { if (!phone.matches) { lower(); fig.style.transform = ''; } });
  if (reduced.matches) y.snap(1);

  return {
    get open() { return open; },
    lower,
    // the rail's chips: the current work's three links, or the opening line's three nearest works
    set(work) {
      let list = work ? bridges(work, P) : heroNeighbors(P, 40);
      list = list.filter((n, i) => list.findIndex((m) => m.to === n.to) === i).slice(0, 3);
      rail.innerHTML = `<p class="rail-kicker">Nearest to ${work ? 'this page' : 'my opening line'}</p><div class="chips">${list.map((n) => nb(work, n.a ? n : { ...n, a: { id: HERO_ID } })).join('')}</div><button type="button" aria-label="Open the map"><span aria-hidden="true">↑</span> Map</button>`;
    },
  };
}
