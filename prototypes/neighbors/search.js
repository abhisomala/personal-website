// Search: keyword at once, meaning once the model is in. Every result is a sentence you can follow.
import { PRESETS } from '../nearest/corpus.js';
import { MODEL_MB } from './engine.js';
import { WORKS } from './graph.js';
import { mark, esc } from './render.js';

const CHIPS = ['experience', 'projects', 'numbers', 'contact'].map((id) => PRESETS.find((p) => p.id === id));
const WEAK = 0.3;
// the words a visitor types, and the words the sentences use
const ALIAS = [
  [/\b(accessibility|accessible|a11y)\b/i, 'blind low-vision screen reader'],
  [/\bspeed\b/i, 'latency'],
  [/\bclimate\b/i, 'wildfire algal'],
  [/\b(ml|ai)\b/i, 'model'],
  [/\bmoney\b/i, '$1.7M'],
];
const workOf = (p) => WORKS.find((w) => p.id.startsWith(`${w.id}.`));
const OTHER = { awards: 'Awards', contact: 'Contact', about: 'About' };
const placeOf = (p) => workOf(p)?.name ?? (p.id.startsWith('education') ? 'Education' : OTHER[p.g]);
// only sentences that have somewhere to go on this site
const findable = (p) =>
  !/\.(role|earlier|code)$/.test(p.id) && !!(workOf(p) || /^(award\.|contact\.|education\.|copy\.person\.line$)/.test(p.id));
const score = (s) => s.toFixed(2).replace(/^0/, '');

export function createSearch(engine, figure, router, { peek, sheet }) {
  const box = document.createElement('dialog');
  box.id = 'search';
  box.setAttribute('aria-label', 'Search my work');
  box.innerHTML = `<div class="s-bar">
<input id="s-q" type="search" role="combobox" aria-label="Search my work" aria-expanded="false" aria-controls="s-list" aria-autocomplete="list" placeholder="Search my work" autocomplete="off" spellcheck="false" enterkeyhint="go" autofocus>
<button type="button" class="s-model"></button>
<button type="button" class="s-x" aria-label="Close search">×</button>
</div>
<div class="s-progress" aria-hidden="true"><i></i></div>
<div class="s-body"><p class="s-note"></p><div class="s-chips"></div><ul id="s-list" role="listbox" aria-label="Matching sentences"></ul></div>
<p class="s-foot"><span role="status"></span><button type="button" class="s-esc">Esc to close</button></p>`;
  document.body.append(box);
  const [input, toggle, bar, note, chips, list, status] = ['#s-q', '.s-model', '.s-progress i', '.s-note', '.s-chips', '#s-list', '.s-foot [role]'].map((s) => box.querySelector(s));

  let model = 'idle'; // idle, loading, ready, error
  let meaning = false; // the reader asked for meaning
  let pct = 0;
  let preset = null; // a chip's query has a stored vector, so it ranks by meaning with no model
  let rows = [];
  let active = 0;
  let related = false; // the keyword query was widened by an alias
  let turn = 0; // only the newest query may paint
  let timer = 0;

  function paintToggle() {
    const label = { idle: `Meaning · ${MODEL_MB} MB`, loading: `${pct}%`, ready: meaning ? 'Meaning ✓' : 'Meaning', error: 'Retry meaning' }[model];
    toggle.textContent = label;
    toggle.disabled = model === 'loading';
    toggle.setAttribute('aria-pressed', String(model === 'ready' && meaning));
    toggle.setAttribute('aria-label', model === 'loading' ? `Loading the model, ${pct}%` : model === 'idle' ? `Search by meaning, downloads ${MODEL_MB} megabytes` : label.replace(' ✓', ''));
    input.placeholder = model === 'ready' ? 'Search by meaning' : 'Search my work';
    input.setAttribute('aria-label', input.placeholder);
    bar.style.transform = `scaleX(${model === 'loading' ? Math.max(pct, 2) / 100 : 0})`;
  }

  async function load() {
    if (model === 'loading') return;
    meaning = true;
    model = 'loading';
    pct = 0;
    paintToggle();
    run();
    try {
      await engine.loadModel((e) => {
        if (e.stage !== 'progress') return;
        pct = Math.max(pct, Math.min(99, Math.round((e.loaded / e.total) * 100)));
        paintToggle();
      });
      model = 'ready';
    } catch (err) {
      console.warn('model failed to load', err);
      model = 'error';
      meaning = false;
    }
    paintToggle();
    run();
  }

  function keyword(q) {
    const extra = ALIAS.filter(([re]) => re.test(q)).map(([, words]) => words);
    related = extra.length > 0;
    return engine.keyword([q, ...extra].join(' '));
  }

  // nothing shares a word: Enter asks the model
  const wantsMeaning = () => !rows.length && !!input.value.trim() && model !== 'loading' && !(model === 'ready' && meaning);
  const byMeaning = () => {
    if (model !== 'ready') return load();
    meaning = true;
    paintToggle();
    run();
  };

  function select(i) {
    active = i;
    [...list.children].forEach((li, k) => li.setAttribute('aria-selected', String(k === i)));
    const li = list.children[i];
    if (li) {
      input.setAttribute('aria-activedescendant', li.id);
      li.scrollIntoView({ block: 'nearest' });
    } else input.removeAttribute('aria-activedescendant');
  }

  // r: { sc, ms }, mode: 'keyword' or 'meaning'
  function paint(r, mode) {
    const order = engine.P.map((p, i) => i).filter((i) => findable(engine.P[i]) && (mode === 'meaning' || r.sc[i] > 0)).sort((a, b) => r.sc[b] - r.sc[a]);
    const best = order.length ? r.sc[order[0]] : 0;
    const weak = mode === 'meaning' && best < WEAK;
    rows = order.slice(0, weak ? 3 : 7).map((i) => ({ p: engine.P[i], s: r.sc[i], mode }));
    list.innerHTML = rows.map(({ p, s }, k) => {
      const segs = Math.ceil(Math.min(1, Math.max(0, mode === 'meaning' ? s / 0.5 : s)) * 5);
      const cos = mode === 'meaning' ? `<span>${score(s)}${weak ? ' weak' : ''}</span>` : '';
      return `<li id="s-${k}" role="option" aria-selected="false">${mark(p.g)}<span><span class="s-work">${esc(placeOf(p))}</span><span class="s-said">${esc(p.text)}</span></span><span class="s-score"><span class="s-segs" aria-hidden="true">${[1, 2, 3, 4, 5].map((n) => `<i${n <= segs ? ' class="on"' : ''}></i>`).join('')}</span>${cos}</span></li>`;
    }).join('');

    const failed = model === 'error' ? 'Couldn’t load the model. Showing keyword matches.' : '';
    let text = failed;
    if (weak) text = `Nothing close. Best match ${score(best)}`;
    else if (!rows.length) {
      text = `${failed ? 'Couldn’t load the model. ' : ''}No sentence uses those words.`;
      if (model === 'loading') text += ' The model is still loading.';
    }
    note.textContent = text;
    if (!rows.length && model !== 'loading' && mode === 'keyword') {
      const b = document.createElement('button');
      b.type = 'button';
      b.textContent = model === 'error' ? 'Retry meaning' : model === 'ready' ? 'Enter to search by meaning' : `Enter to search by meaning (${MODEL_MB} MB)`;
      b.onclick = () => { input.focus(); byMeaning(); };
      note.append(b);
    }
    status.textContent = `${rows.length} ${rows.length === 1 ? 'sentence' : 'sentences'} · ${mode === 'keyword' && related && rows.length ? 'related words' : mode}${preset && model !== 'ready' && mode === 'meaning' ? ', stored query' : ''} · ${r.ms < 0.1 ? '0.1' : r.ms.toFixed(1)} ms`;
    input.setAttribute('aria-expanded', String(!!rows.length));
    select(0);
    const sc = new Array(engine.P.length).fill(0);
    order.forEach((i) => { sc[i] = r.sc[i]; });
    figure?.search(sc.some((v) => v > 0) ? sc : null);
  }

  function run() {
    const q = input.value.trim();
    const me = ++turn;
    clearTimeout(timer);
    chips.innerHTML = q ? '' : CHIPS.map((c) => `<button type="button" data-preset="${c.id}">${esc(c.label)}</button>`).join('');
    if (!q) {
      rows = [];
      list.innerHTML = '';
      note.textContent = model === 'error' ? 'Couldn’t load the model. Keyword search still works.' : 'Every result is a sentence from this site. Try one of these.';
      status.textContent = `${engine.P.filter(findable).length} sentences`;
      input.setAttribute('aria-expanded', 'false');
      input.removeAttribute('aria-activedescendant');
      return figure?.search(null);
    }
    if (preset) return paint(engine.cosine(engine.PV[preset]), 'meaning');
    if (meaning && model === 'ready') {
      // keyword holds the list until the first meaning ranking arrives, so it never blinks
      if (!rows.length) paint(keyword(q), 'keyword');
      timer = setTimeout(async () => {
        try {
          const r = await engine.embedText(q);
          if (me === turn) paint({ sc: r.sc, ms: r.embedMs + r.ms }, 'meaning');
        } catch (err) {
          console.warn(err);
          if (me === turn) paint(keyword(q), 'keyword');
        }
      }, 120);
      return;
    }
    paint(keyword(q), 'keyword');
  }

  function go(i) {
    const hit = rows[i];
    if (!hit) return;
    const ys = list.children[i].querySelector('.s-said').getBoundingClientRect().top;
    const query = input.value.trim();
    box.close();
    router.find(hit.p, ys, hit.mode === 'meaning' ? score(hit.s) : '', query);
  }

  function open() {
    if (box.open) return;
    peek.close();
    sheet.lower(() => {
      box.showModal();
      input.select();
      paintToggle();
      run();
    });
  }

  box.addEventListener('close', () => { turn++; clearTimeout(timer); figure?.search(null); });
  box.addEventListener('click', (e) => {
    const chip = e.target.closest('[data-preset]');
    const li = e.target.closest('[role="option"]');
    if (chip) {
      preset = chip.dataset.preset;
      input.value = chip.textContent;
      input.focus();
      run();
    } else if (li) go([...list.children].indexOf(li));
    else if (e.target === box || e.target.closest('.s-x, .s-esc')) box.close();
  });
  list.addEventListener('pointermove', (e) => {
    const li = e.target.closest('[role="option"]');
    const i = li ? [...list.children].indexOf(li) : -1;
    if (i >= 0 && i !== active) select(i);
  });
  toggle.addEventListener('click', () => {
    if (model === 'ready') { meaning = !meaning; paintToggle(); run(); }
    else load();
    input.focus();
  });
  input.addEventListener('input', () => { preset = null; run(); });
  // keys stay in here: Escape must not also move focus on the page behind
  box.addEventListener('keydown', (e) => {
    e.stopPropagation();
    if (e.key === 'Escape') { e.preventDefault(); return box.close(); }
    if (e.target !== input) return;
    const n = rows.length;
    if ((e.key === 'ArrowDown' || e.key === 'ArrowUp') && n) {
      e.preventDefault();
      select((active + (e.key === 'ArrowDown' ? 1 : n - 1)) % n);
    } else if (e.key === 'Enter' && !e.isComposing) {
      e.preventDefault();
      if (wantsMeaning()) byMeaning();
      else go(active);
    }
  });
  addEventListener('popstate', () => box.close());
  document.addEventListener('click', (e) => { if (e.target.closest('button.find')) open(); });
  addEventListener('keydown', (e) => {
    if (e.key !== '/' || e.ctrlKey || e.metaKey || e.altKey || /^(INPUT|TEXTAREA)$/.test(e.target.tagName)) return;
    e.preventDefault();
    open();
  });
}
