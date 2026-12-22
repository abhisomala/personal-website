// Stage 1: the field is the page. The prerendered editorial text stays in the DOM, visually hidden and still read in order.
import { createEngine } from './engine.js';
import { createField } from './field.js';
import { createNav } from './nav.js';
import { createLayer } from './layer.js';
import { createSections } from './sections.js';
import { createContact } from './finish.js';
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

// The prerendered page stays real text for screen readers and without JavaScript. With the field live it is not a place to tab through.
function quiet() {
  for (const el of document.querySelectorAll('#page a, #page button')) el.tabIndex = -1;
}

enhance();
createEngine()
  .then((engine) => {
    refresh(engine.P);
    quiet();
    const stageEl = $('#stage');
    const field = createField(stageEl, engine);
    if (!field) throw new Error('canvas unavailable');
    const nav = createNav($('.pill'));
    const layer = createLayer({ engine, field });
    const peek = createPeek(engine, field);
    const sections = createSections({ engine, field });
    const router = createRouter({ engine, field, layer, peek, sections, nav });
    window.__router = router;
    createSearch(engine, field, router, { peek });
    createContact();
    for (const b of document.querySelectorAll('button.find')) b.disabled = false;
    document.documentElement.classList.add('ready');
    window.__field = field;
    window.__layer = layer;
    window.__sections = sections;
  })
  .catch((err) => {
    console.error(err);
    document.documentElement.classList.remove('field'); // the editorial page is still all there, as one column
    document.documentElement.classList.add('lite');
  });
