// Search: keyword at once, meaning once the model is in. Every result is a sentence you can follow.
import { PRESETS } from '../nearest/corpus.js';
import { MODEL_MB } from './engine.js';
import { WORKS } from './graph.js';
import { mark, esc } from './render.js';
import { createEmerge } from './emerge.js';
import { reduced } from './spring.js';

const CHIPS = ['experience', 'projects', 'numbers', 'contact'].map((id) => PRESETS.find((p) => p.id === id));
const WEAK = 0.3;
// the words a visitor types, and the words the sentences use
const ALIAS = [
  [/\b(accessibility|accessible|a11y)\b/i, 'blind low-vision screen reader'],
  [/\bspeed\b/i, 'latency'],
  [/\bclimate\b/i, 'wildfire algal'],
  [/\b(ml|ai)\b/i, 'model'],
  [/\bmoney\b/i, '$1.7M'],
  [/\bstart-?ups?\b/i, 'founder'],
  [/\b(awards?|honou?rs?|prizes?|recognition)\b/i, 'winner ambassador eagle grant'],
  [/\balgae\b/i, 'algal bloom microcystin'],
  [/\b(leadership|leader|lead|managed?)\b/i, 'led founder director organized'],
];
const STOP = new Set('a an and the of to in on for with from by at as is are was were be it its this that i we my our me you what who how which or not no into than then so do does did can about'.split(' '));
const stem = (w) => (w.length > 4 ? w.replace(/(ing|ed|es|s)$/, '') : w);
const words = (q) => [...new Set((q.toLowerCase().match(/[a-z0-9]+(?:[.+][a-z0-9]+)*/g) ?? []).filter((w) => !STOP.has(w)))];
// the query plus the words the sentences use for it. related: an alias widened the search
export function expand(q) {
  const extra = ALIAS.filter(([re]) => re.test(q)).map(([, w]) => w);
  return { text: [q, ...extra].join(' '), related: extra.length > 0 };
}
// how many of the typed words a sentence holds (a word counts when it or one of its aliases is there)
export function termHits(text, q) {
  const t = text.toLowerCase();
  const ws = words(q);
  const hit = ws.filter((w) => [w, ...ALIAS.filter(([re]) => re.test(w)).flatMap(([, a]) => words(a))].some((x) => t.includes(stem(x)))).length;
  return { hit, total: ws.length };
}
export const workOf = (p) => WORKS.find((w) => p.id.startsWith(`${w.id}.`));
const OTHER = { awards: 'Awards', contact: 'Contact', about: 'About' };
const placeOf = (p) => workOf(p)?.name ?? (p.id.startsWith('education') ? 'Education' : OTHER[p.g]);
// only sentences that have somewhere to go on this site
export const findable = (p) =>
  !/\.(role|earlier|code)$/.test(p.id) && !!(workOf(p) || /^(award\.|contact\.|education\.|copy\.person\.line$)/.test(p.id));
const score = (s) => s.toFixed(2).replace(/^0/, '');

export function createSearch(engine, figure, router, { peek }) {
  const stage = document.querySelector('#stage');
  const phone = () => matchMedia('(max-width: 599px)').matches;
  const box = document.createElement('div');
  box.id = 'cmd';
  box.hidden = true;
  box.innerHTML = `<div class="cmd-paper" aria-hidden="true"></div><div class="cmd-in" role="dialog" aria-label="Search my work">
<div class="s-bar"><svg class="s-ico" viewBox="0 0 14 14" aria-hidden="true"><circle cx="6" cy="6" r="4.4"/><path d="M9.4 9.4 13 13"/></svg>
<input id="s-q" type="search" role="combobox" aria-label="Search my work" aria-expanded="false" aria-controls="s-list" aria-autocomplete="list" placeholder="Search my work" autocomplete="off" spellcheck="false" enterkeyhint="go">
<button type="button" class="s-x" data-on="0" tabindex="-1">Clear</button>
</div>
<div class="s-progress" aria-hidden="true"><i></i></div>
<div class="s-modes"><button type="button" class="s-model"></button></div>
<div class="s-body"><p class="s-note"></p><div class="s-chips"></div><ul id="s-list" role="listbox" aria-label="Matching sentences"></ul></div>
<p class="s-foot"><span role="status"></span><button type="button" class="s-esc">Esc to close</button></p></div>`;
  stage.append(box);
  const [input, toggle, bar, note, chips, list, status, clear, esc2] = ['#s-q', '.s-model', '.s-progress i', '.s-note', '.s-chips', '#s-list', '.s-foot [role]', '.s-x', '.s-esc'].map((s) => box.querySelector(s));

  let model = 'idle'; // idle, loading, ready, error
  let meaning = false; // the reader asked for meaning
  let pct = 0;
  let preset = null; // a chip's query has a stored vector, so it ranks by meaning with no model
  let rows = [];
  let active = 0;
  let related = false; // the keyword query was widened by an alias
  let turn = 0; // only the newest query may paint
  let timer = 0;
  let cycle = 0;
  let src = null; // the control the bar grew from, and shrinks back into
  let cam = null; // where the camera was before the results moved it
  let qpos = null; // world position of the query point, when it has one

  // ---- the bar: one spring grows it out of the nav search button and puts it back ----
  const emerge = createEmerge({
    el: box, paper: box.querySelector('.cmd-paper'), content: box.querySelector('.cmd-in'), radius: 18,
    onRest: (p) => { if (p === 0) { box.hidden = true; box.classList.remove('on'); delete stage.dataset.searching; } },
  });
  const isOpen = () => box.classList.contains('on') && emerge.to === 1;
  const origin = () => (src && src.offsetParent ? src : [...document.querySelectorAll('button.find')].find((b) => b.offsetParent) ?? null);

  function paintToggle() {
    const label = {
      idle: `Search by meaning (${MODEL_MB} MB download)`,
      loading: `Downloading meaning search, ${pct}%`,
      ready: meaning ? 'Meaning search on' : 'Meaning search off',
      error: 'Meaning search could not load. Retry',
    }[model];
    const stored = !!preset && model !== 'ready'; // a chip's query ships with its own vector, so it is a meaning result with no download
    toggle.textContent = stored ? 'Meaning search on (stored query)' : label;
    toggle.disabled = model === 'loading';
    toggle.dataset.model = model;
    toggle.setAttribute('aria-pressed', String(stored || (model === 'ready' && meaning)));
    if (!cycle) input.placeholder = model === 'ready' && meaning ? 'Search by meaning' : 'Search my work';
    input.setAttribute('aria-label', model === 'ready' && meaning ? 'Search by meaning' : 'Search my work');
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
    const x = expand(q);
    related = x.related;
    return engine.keyword(x.text);
  }

  // nothing shares a word: Enter asks the model
  const wantsMeaning = () => !rows.length && !!input.value.trim() && model !== 'loading' && !(model === 'ready' && meaning);
  const byMeaning = () => {
    if (model !== 'ready') return load();
    meaning = true;
    paintToggle();
    run();
  };

  // ---- the field: where the free part of the stage is, and the point the query was typed at ----
  const stageH = () => stage.clientHeight;
  const region = () => {
    const H = stageH();
    const under = box.offsetTop + box.offsetHeight + 14;
    return { top: Math.min(under, H - 220), bottom: H - (phone() ? 24 : 56) };
  };
  const typedAt = () => { const r = input.getBoundingClientRect(), s = stage.getBoundingClientRect(); return [r.left - s.left + 30, r.top - s.top + r.height / 2]; };
  const world = (i) => figure.worldPos(i);
  const unplace = () => { qpos = null; figure?.query(null); };

  // the highlighted row: its sentence is ringed in the field, and when the arrows moved it the camera follows
  function select(i, { look = false } = {}) {
    active = i;
    [...list.children].forEach((li, k) => li.setAttribute('aria-selected', String(k === i)));
    const li = list.children[i];
    if (li) {
      input.setAttribute('aria-activedescendant', li.id);
      li.scrollIntoView({ block: 'nearest' });
      const hit = rows[i];
      figure?.ring(hit.p.id);
      const ix = engine.P.indexOf(hit.p);
      if (look && figure) {
        if (qpos) figure.frame([qpos, world(ix)], region());
        else figure.look(ix, phone() ? 0.8 : 0.64);
      }
    } else { input.removeAttribute('aria-activedescendant'); figure?.ring(null); }
  }

  // r: { sc, ms, qv? }, mode: 'keyword' or 'meaning'
  function paint(r, mode, q = input.value.trim()) {
    const order = engine.P.map((p, i) => i).filter((i) => findable(engine.P[i]) && (mode === 'meaning' || r.sc[i] > 0)).sort((a, b) => r.sc[b] - r.sc[a]);
    const best = order.length ? r.sc[order[0]] : 0;
    const weak = mode === 'meaning' && best < WEAK;
    rows = order.slice(0, weak ? 3 : 5).map((i) => ({ p: engine.P[i], s: r.sc[i], mode }));
    list.innerHTML = rows.map(({ p, s }, k) => {
      let segs, label, tip;
      if (mode === 'meaning') {
        segs = Math.max(1, Math.ceil(Math.min(1, Math.max(0, (s - 0.2) / 0.4)) * 5)); // bars scale .20 to .60 so neighbouring scores stay distinguishable
        label = `${score(s)}${weak ? ' weak' : ''}`;
        tip = `cosine similarity ${score(s)}`;
      } else {
        const { hit, total } = termHits(p.text, q);
        segs = Math.max(1, Math.ceil((hit / Math.max(1, total)) * 5));
        label = `${hit}/${total}`;
        tip = `holds ${hit} of ${total} typed ${total === 1 ? 'word' : 'words'}`;
      }
      return `<li id="s-${k}" role="option" aria-selected="false" aria-label="${esc(`${placeOf(p)}. ${p.text}. ${tip}`)}" style="--i:${k}">${mark(p.g)}<span><span class="s-work">${esc(placeOf(p))}</span><span class="s-said">${esc(p.text)}</span></span><span class="s-score" title="${tip}"><span class="s-segs" aria-hidden="true">${[1, 2, 3, 4, 5].map((n) => `<i${n <= segs ? ' class="on"' : ''}></i>`).join('')}</span><span>${label}</span></span></li>`;
    }).join('');
    list.dataset.mode = mode;

    const failed = model === 'error' ? 'Meaning search could not load, keywords only. ' : '';
    let text = failed.trim();
    if (weak) text = `Nothing close. Best match ${score(best)} of 1.00`;
    else if (!rows.length) {
      text = `${failed}0 of ${engine.P.filter(findable).length} sentences share a word with “${q}”.`;
      if (model === 'loading') text += ' The meaning model is still downloading.';
    } else if (mode === 'meaning') text = 'The query sits at the similarity-weighted centre of its five nearest sentences. Line scores are true cosines.';
    note.textContent = text;
    if (!rows.length && model !== 'loading' && mode === 'keyword') {
      const b = document.createElement('button');
      b.type = 'button';
      b.textContent = model === 'error' ? 'Retry meaning search' : model === 'ready' ? 'Search by meaning' : `Search by meaning (${MODEL_MB} MB)`;
      b.onclick = () => { input.focus(); byMeaning(); };
      note.append(b);
    }
    status.textContent = `${rows.length} ${rows.length === 1 ? 'sentence' : 'sentences'} · ${mode === 'keyword' ? (related && rows.length ? 'keywords and related words' : 'keywords') : 'meaning'}${preset && model !== 'ready' && mode === 'meaning' ? ', stored query' : ''} · ${r.ms < 0.1 ? '0.1' : r.ms.toFixed(1)} ms`;
    input.setAttribute('aria-expanded', String(!!rows.length));

    // the field first: marks light, then the point or the camera follows
    const sc = new Array(engine.P.length).fill(0);
    order.forEach((i) => { sc[i] = r.sc[i]; });
    figure?.search(sc.some((v) => v > 0) ? sc : null, { keep: true, halo: mode === 'keyword' });
    qpos = null;
    if (figure && rows.length && mode === 'meaning' && r.qv) {
      const near = order.slice(0, 5);
      const w = near.map((i) => Math.max(0, r.sc[i]));
      const sum = w.reduce((a, b) => a + b, 0) || 1;
      qpos = [0, 1].map((d) => near.reduce((acc, i, k) => acc + (w[k] / sum) * world(i)[d], 0));
      figure.query({ pos: qpos, edges: near.slice(0, 3).map((i) => ({ i, s: r.sc[i] })), from: typedAt(), text: q.length > 26 ? `${q.slice(0, 25)}…` : q });
      figure.focusQuery(r.sc);
      figure.frame([qpos, ...near.map(world)], region());
    } else {
      figure?.query(null);
      if (figure && rows.length) figure.frame(order.slice(0, 8).map(world), region());
    }
    select(0);
  }

  function run() {
    const q = input.value.trim();
    const me = ++turn;
    clearTimeout(timer);
    clear.dataset.on = q ? '1' : '0';
    clear.tabIndex = q ? 0 : -1;
    esc2.textContent = q ? 'Esc to clear' : 'Esc to close';
    chips.innerHTML = q ? '' : CHIPS.map((c) => `<button type="button" data-preset="${c.id}">${esc(c.label)}</button>`).join('');
    if (!q) {
      rows = [];
      list.innerHTML = '';
      note.textContent = model === 'error' ? 'Meaning search could not load. Keyword search still works.' : `Every result is one of ${engine.P.filter(findable).length} sentences from this site. Try one of these.`;
      status.textContent = `${engine.P.filter(findable).length} sentences`;
      input.setAttribute('aria-expanded', 'false');
      input.removeAttribute('aria-activedescendant');
      figure?.ring(null);
      figure?.search(null);
      unplace();
      if (cam) figure?.camTo(cam);
      return;
    }
    if (preset) return paint({ ...engine.cosine(engine.PV[preset]), qv: engine.PV[preset] }, 'meaning', q);
    if (meaning && model === 'ready') {
      // keyword holds the list until the first meaning ranking arrives, so it never blinks
      if (!rows.length) paint(keyword(q), 'keyword', q);
      timer = setTimeout(async () => {
        try {
          const r = await engine.embedText(q);
          if (me === turn) paint({ sc: r.sc, ms: r.embedMs + r.ms, qv: r.qv }, 'meaning', q);
        } catch (err) {
          console.warn(err);
          if (me === turn) paint(keyword(q), 'keyword', q);
        }
      }, 120);
      return;
    }
    paint(keyword(q), 'keyword', q);
  }

  // the placeholder walks the presets while nobody is typing
  const stopCycle = () => { clearInterval(cycle); cycle = 0; };
  function startCycle() {
    stopCycle();
    if (reduced.matches) return;
    let n = 0;
    cycle = setInterval(() => {
      if (input.value) return;
      n = (n + 1) % CHIPS.length;
      input.placeholder = `Try “${CHIPS[n].label.toLowerCase()}”`;
    }, 4000);
  }

  function go(i) {
    const hit = rows[i];
    if (!hit) return;
    const ys = list.children[i].querySelector('.s-said').getBoundingClientRect().top;
    const query = input.value.trim();
    close({ keep: true });
    router.find(hit.p, ys, hit.mode === 'meaning' ? score(hit.s) : '', query);
  }

  function open(from = null) {
    if (isOpen()) { input.focus(); input.select(); return; }
    peek.close();
    src = from ?? [...document.querySelectorAll('button.find')].find((b) => b.offsetParent) ?? null;
    cam = figure?.cam ?? null;
    const reopening = emerge.p > 0;
    box.hidden = false;
    box.classList.add('on');
    stage.dataset.searching = '1';
    paintToggle();
    run();
    if (!reopening) emerge.prime();
    emerge.open(origin()?.getBoundingClientRect() ?? null);
    input.focus({ preventScroll: true });
    input.select();
    startCycle();
  }

  // Escape clears first and closes second. The close, a click outside and the close button all run the same reverse. keep: a work took over the camera.
  function reset() { input.value = ''; preset = null; paintToggle(); run(); }
  function close({ keep = false, focus = false } = {}) {
    if (!box.classList.contains('on') || emerge.to === 0) return;
    turn++;
    clearTimeout(timer);
    stopCycle();
    figure?.search(null);
    figure?.ring(null);
    unplace();
    if (!keep && cam) figure?.camTo(cam);
    emerge.close(origin()?.getBoundingClientRect() ?? null);
    if (focus) origin()?.focus({ preventScroll: true });
    else if (box.contains(document.activeElement)) document.activeElement.blur();
  }

  box.addEventListener('click', (e) => {
    const chip = e.target.closest('[data-preset]');
    const li = e.target.closest('[role="option"]');
    if (chip) {
      preset = chip.dataset.preset; paintToggle();
      input.value = chip.textContent;
      input.focus();
      run();
    } else if (li) go([...list.children].indexOf(li));
    else if (e.target.closest('.s-x')) { reset(); input.focus(); }
    else if (e.target.closest('.s-esc')) { if (input.value) { reset(); input.focus(); } else close({ focus: true }); }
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
  input.addEventListener('input', () => { preset = null; paintToggle(); run(); });
  input.addEventListener('keydown', (e) => {
    const n = rows.length;
    if ((e.key === 'ArrowDown' || e.key === 'ArrowUp') && n) {
      e.preventDefault();
      select((active + (e.key === 'ArrowDown' ? 1 : n - 1)) % n, { look: true });
    } else if (e.key === 'Enter' && !e.isComposing) {
      e.preventDefault();
      if (wantsMeaning()) byMeaning();
      else go(active);
    }
  });
  // Escape reverses the query before anything else may step out
  addEventListener('keydown', (e) => {
    if (e.key !== 'Escape' || !isOpen()) return;
    e.preventDefault();
    e.stopPropagation();
    if (input.value) { reset(); input.focus(); } else close({ focus: true });
  }, true);
  document.addEventListener('pointerdown', (e) => {
    if (isOpen() && !box.contains(e.target) && !e.target.closest('button.find')) close();
  }, true);
  addEventListener('popstate', () => close({ keep: true }));
  document.addEventListener('click', (e) => { const b = e.target.closest('button.find'); if (b && !b.disabled) (isOpen() ? close({ focus: true }) : open(b)); });
  addEventListener('keydown', (e) => {
    if ((e.metaKey || e.ctrlKey) && !e.altKey && e.key.toLowerCase() === 'k') { e.preventDefault(); open(); return; }
    if (e.key !== '/' || e.ctrlKey || e.metaKey || e.altKey || /^(INPUT|TEXTAREA)$/.test(e.target.tagName)) return;
    e.preventDefault();
    open();
  });
  return { open, close, get isOpen() { return isOpen(); } };
}
