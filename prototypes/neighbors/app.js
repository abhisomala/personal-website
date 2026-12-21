// Stage 1: the page is prerendered. This refreshes it from the vectors if stale, then draws Fig. 1.
import { createEngine } from './engine.js';
import { createFigure } from './figure.js';
import { page, caption } from './render.js';
import { createRouter } from './follow.js';
import { createPeek } from './peek.js';
import { createSheet } from './sheet.js';
import { createSearch } from './search.js';
import { createContact } from './finish.js';

const $ = (s) => document.querySelector(s);

// Controls that only work with JavaScript are printed hidden and shown here.
function enhance() {
  for (const el of document.querySelectorAll('button.print, button.find, .copy-note')) el.hidden = false;
}

function unavailable() {
  $('.plate').innerHTML = '<p class="unavailable">Map unavailable</p>';
  document.querySelectorAll('button.find').forEach((b) => { b.hidden = true; }); // search needs the same vectors
}

createContact();
enhance();
createEngine()
  .then((engine) => {
    const host = $('#page');
    const t = document.createElement('template');
    t.innerHTML = page(engine.P);
    const same = (h) => h.replace(/ hidden=""/g, '').trim(); // enhance() has already revealed the controls
    if (same(t.innerHTML) !== same(host.innerHTML)) {
      console.warn('index.html is stale: rerun prerender.mjs');
      host.innerHTML = t.innerHTML;
      enhance();
    }
    const figure = createFigure($('#fig1'), engine);
    if (!figure) unavailable();
    // the sheet and preview listen first, so Escape and Back close them before anything else moves
    const peek = createPeek(engine, figure);
    const sheet = createSheet(engine);
    const router = createRouter(engine, figure, caption(engine.P), { peek, sheet });
    createSearch(engine, figure, router, { peek, sheet });
    // the list and the map answer each other: a row under the pointer or the focus inks its work
    const rowWork = (t) => t?.closest?.('#page .work, #page .role-row')?.querySelector('[data-open]')?.dataset.open ?? null;
    document.addEventListener('pointerover', (e) => { if (e.pointerType === 'mouse') figure?.hover(rowWork(e.target)); });
    document.addEventListener('focusin', (e) => figure?.hover(rowWork(e.target)));
  })
  .catch((err) => {
    console.error(err);
    document.documentElement.classList.remove('deep');
    unavailable();
  });
