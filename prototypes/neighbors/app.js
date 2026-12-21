// Stage 1: the page is prerendered. This refreshes it from the vectors if stale, then draws Fig. 1.
import { createEngine } from './engine.js';
import { createFigure } from './figure.js';
import { page, caption } from './render.js';
import { createRouter } from './follow.js';

const $ = (s) => document.querySelector(s);

function enhance() {
  for (const b of document.querySelectorAll('button.print')) {
    b.hidden = false;
    b.onclick = () => print();
  }
}

function unavailable() {
  $('.plate').innerHTML = '<p class="unavailable">Map unavailable</p>';
}

enhance();
createEngine()
  .then((engine) => {
    const host = $('#page');
    const t = document.createElement('template');
    t.innerHTML = page(engine.P);
    const same = (h) => h.replace(/ hidden=""/g, '').trim(); // enhance() has already revealed the print button
    if (same(t.innerHTML) !== same(host.innerHTML)) {
      console.warn('index.html is stale: rerun prerender.mjs');
      host.innerHTML = t.innerHTML;
      enhance();
    }
    const figure = createFigure($('#fig1'), engine);
    if (!figure) unavailable();
    createRouter(engine, figure, caption(engine.P));
  })
  .catch((err) => {
    console.error(err);
    document.documentElement.classList.remove('deep');
    unavailable();
  });
