// Stage 1: the field is the page. The prerendered editorial text stays in the DOM, visually hidden and still read in order.
import { createEngine } from './engine.js';
import { createField } from './field.js';
import { createNav } from './nav.js';
import { createLayer } from './layer.js';
import { createPeek } from './peek.js';
import { createRouter } from './follow.js';
import { createSearch } from './search.js';
import { page } from './render.js';

const $ = (s) => document.querySelector(s);

// Controls that only work with JavaScript are printed hidden and shown here.
function enhance() {
  for (const el of document.querySelectorAll('button.print, .copy-note')) el.hidden = false;
}

// If the prerendered markup is stale, rebuild it from the vectors.
function refresh(P) {
  const same = (h) => h.replace(/ hidden=""/g, '').trim();
  const t = document.createElement('template');
  t.innerHTML = page(P);
  if (same(t.innerHTML) !== same($('#page').innerHTML)) {
    console.warn('index.html is stale: rerun prerender.mjs');
    $('#page').innerHTML = t.innerHTML;
    enhance();
  }
}

enhance();
createEngine()
  .then((engine) => {
    refresh(engine.P);
    const stageEl = $('#stage');
    const field = createField(stageEl, engine);
    if (!field) throw new Error('canvas unavailable');
    createNav($('.pill'));
    const layer = createLayer({ engine, field });
    const peek = createPeek(engine, field);
    const router = createRouter({ engine, field, layer, peek });
    window.__router = router;
    createSearch(engine, field, router, { peek, sheet: { lower: (f) => f?.() } });
    for (const b of document.querySelectorAll('.pill .find')) b.disabled = false;
    document.documentElement.classList.add('ready');
    window.__field = field;
    window.__layer = layer;
  })
  .catch((err) => {
    console.error(err);
    document.documentElement.classList.remove('field'); // the editorial page is still all there
  });
