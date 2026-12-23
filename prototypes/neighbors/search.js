// Search: keyword at once, meaning once the model is in. Every result is a sentence you can follow.
import { PRESETS } from '../nearest/corpus.js';
import { MODEL_MB } from './engine.js';
import { WORKS } from './graph.js';
import { mark, esc } from './render.js';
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
const score2 = (s) => s.toFixed(2).replace(/^0/, '');

const RECENT = 'nn-recent';
const recents = () => { try { return JSON.parse(sessionStorage.getItem(RECENT) ?? '[]').slice(0, 5); } catch { return []; } };
const remember = (q) => { try { sessionStorage.setItem(RECENT, JSON.stringify([q, ...recents().filter((x) => x.toLowerCase() !== q.toLowerCase())].slice(0, 5))); } catch { /* private mode */ } };
const JUMP = [['work', 'Work'], ['experience', 'Experience'], ['resume', 'Résumé'], ['contact', 'Contact']];
// the cosine scale is absolute, so one number means the same thing in every row
const frac = (s) => Math.min(1, Math.max(0, (s - 0.2) / 0.5));


// keyword rows show the words that matched: the excerpt is windowed around the first hit and the hit is marked
function snippet(text, q, mode) {
  const terms = mode === 'keyword' ? q.toLowerCase().split(/[^\p{L}\p{N}+$.-]+/u).filter((t) => t.length > 1 && !STOP.has(t)) : [];
  const low = text.toLowerCase();
  const at = terms.map((t) => low.indexOf(t)).filter((i) => i >= 0).sort((a, b) => a - b)[0];
  let from = 0;
  if (at !== undefined && at > 70) from = Math.max(0, text.lastIndexOf(' ', at - 40) + 1);
  const body = text.slice(from);
  const marked = terms.length ? esc(body).replace(new RegExp(`(${terms.map((t) => esc(t).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|')})`, 'gi'), '<mark>$1</mark>') : esc(body);
  return (from ? '… ' : '') + marked;
}

export function createSearch(engine, figure, router, { peek }) {
  const stage = document.querySelector('#stage');
  const phone = () => matchMedia('(max-width: 599px)').matches;
  const box = document.createElement('div');
  box.id = 'cmd';
  box.hidden = true;
  box.setAttribute('role', 'dialog');
  box.setAttribute('aria-label', 'Search my work');
  box.innerHTML = `<div class="s-bar"><svg class="s-ico" viewBox="0 0 14 14" aria-hidden="true"><circle cx="6" cy="6" r="4.4"/><path d="M9.4 9.4 13 13"/></svg>
<input id="s-q" type="search" role="combobox" aria-label="Search my work" aria-expanded="false" aria-controls="s-list" aria-autocomplete="list" placeholder="Search my work" autocomplete="off" spellcheck="false" enterkeyhint="go">
<button type="button" class="s-x" data-on="0" tabindex="-1">Clear</button></div>
<div class="s-drop"><div class="s-body"><p class="s-note"></p><div class="s-chips"></div><ul id="s-list" role="listbox" aria-label="Matching sentences"></ul></div>
<div class="s-foot"><p class="s-method"></p><span class="s-status" role="status"></span><div class="s-row"><span class="s-seg" role="group" aria-label="Search by"><button type="button" data-m="words">Words</button><button type="button" data-m="meaning">Meaning</button></span><span class="s-mb"></span><button type="button" class="s-esc">Esc to close</button></div></div></div>`;
  stage.append(box);
  const [input, segW, segM, mb, note, chips, list, status, method, clear, esc2, drop, barEl] = ['#s-q', '[data-m="words"]', '[data-m="meaning"]', '.s-mb', '.s-note', '.s-chips', '#s-list', '.s-status', '.s-method', '.s-x', '.s-esc', '.s-drop', '.s-bar'].map((s) => box.querySelector(s));

  let model = 'idle'; // idle, loading, ready, error
  let meaning = false; // the reader asked for meaning
  let pct = 0;
  let preset = null; // a chip's query has a stored vector, so it ranks by meaning with no model
  let rows = []; // result rows, or the actions of the empty state
  let active = 0;
  let related = false; // the keyword query was widened by an alias
  let turn = 0; // only the newest query may paint
  let timer = 0;
  let idle = 0; // the query point and its edges wait for the typing to settle
  let hideT = 0;
  let cycle = 0;
  let src = null; // the control that opened the bar, and gets focus back
  let cam = null; // where the camera was before an arrow moved it
  let panned = false;
  let qpos = null;
  const opts = () => [...list.querySelectorAll('[role="option"]')];

  const isOpen = () => box.classList.contains('on');
  const origin = () => (src && src.offsetParent ? src : [...document.querySelectorAll('button.find')].find((b) => b.offsetParent) ?? null);

  function paintToggle() {
    const stored = !!preset && model !== 'ready'; // a chip's query ships with its own vector, so it is a meaning result with no download
    const on = stored || (model === 'ready' && meaning) || model === 'loading';
    segW.setAttribute('aria-pressed', String(!on));
    segM.setAttribute('aria-pressed', String(on));
    segM.textContent = model === 'loading' ? `Meaning ${pct}%` : model === 'error' ? 'Retry' : 'Meaning';
    segM.setAttribute('aria-label', { idle: `Search by meaning, ${MODEL_MB} MB download`, loading: `Downloading meaning search, ${pct}%`, ready: 'Search by meaning', error: 'Meaning search could not load. Retry' }[model] + (stored ? ', stored query' : ''));
    segM.disabled = model === 'loading';
    segM.dataset.model = model;
    segM.style.setProperty('--p', `${model === 'loading' ? Math.max(pct, 3) : 0}%`);
    mb.textContent = model === 'idle' ? `${MODEL_MB} MB download` : '';
    if (!cycle) input.placeholder = model === 'ready' && meaning ? 'Search by meaning' : 'Search my work';
    input.setAttribute('aria-label', model === 'ready' && meaning ? 'Search by meaning' : 'Search my work');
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

  // ---- the field: where the panel covers it, and the point the query was typed at ----
  const world = (i) => figure.worldPos(i);
  const typedAt = () => { const r = input.getBoundingClientRect(), s = stage.getBoundingClientRect(); return [r.left - s.left + 30, r.top - s.top + r.height / 2]; };
  const unplace = () => { clearTimeout(idle); qpos = null; figure?.query(null); };
  const covered = () => {
    const s = stage.getBoundingClientRect();
    const a = barEl.getBoundingClientRect();
    const b = drop.offsetHeight ? drop.getBoundingClientRect() : a;
    return { left: Math.min(a.left, b.left) - s.left, right: Math.max(a.right, b.right) - s.left, top: Math.min(a.top, b.top) - s.top, bottom: Math.max(a.bottom, b.bottom) - s.top };
  };
  const rowFor = (li) => rows[opts().indexOf(li)];

  // the highlighted row: its sentence is ringed in the field. Arrows pan only when the mark is out of sight
  function select(i, { look = false, kb = false, emph = true } = {}) {
    active = i;
    const os = opts();
    os.forEach((li, k) => li.setAttribute('aria-selected', String(k === i)));
    const li = os[i];
    const hit = rows[i];
    if (li) {
      input.setAttribute('aria-activedescendant', li.id);
      li.scrollIntoView({ block: 'nearest' });
    } else input.removeAttribute('aria-activedescendant');
    if (!hit?.p) { figure?.ring(null); figure?.queryEmph?.(-1); return; }
    figure?.ring(hit.p.id, { snap: kb });
    if (emph) figure?.queryEmph?.(hit.mode === 'meaning' ? hit.ix : -1, hit.s, { instant: kb }); // only a real query to sentence cosine draws // arrow keys land at once, a pointer hover springs in about 100ms
    if (look && figure && figure.reveal(engine.P.indexOf(hit.p), covered())) panned = true;
  }

  // r: { sc, ms, qv? }, mode: 'keyword' or 'meaning'
  function paint(r, mode, q = input.value.trim()) {
    const order = engine.P.map((p, i) => i).filter((i) => findable(engine.P[i]) && (mode === 'meaning' || r.sc[i] > 0)).sort((a, b) => r.sc[b] - r.sc[a]);
    const best = order.length ? r.sc[order[0]] : 0;
    const weak = mode === 'meaning' && best < WEAK;
    rows = order.slice(0, weak ? 3 : 5).map((i) => ({ p: engine.P[i], ix: i, s: r.sc[i], mode }));
    list.innerHTML = rows.map(({ p, s }, k) => {
      let score = '';
      let tip;
      if (mode === 'meaning') {
        score = `<span class="s-score" title="cosine similarity ${score2(s)}"><b>${score2(s)}</b><i style="--f:${frac(s).toFixed(3)}"></i></span>`;
        tip = `cosine similarity ${score2(s)}${weak ? ', weak' : ''}`;
      } else {
        const { hit, total } = termHits(p.text, q);
        tip = `holds ${hit} of ${total} typed ${total === 1 ? 'word' : 'words'}`;
      }
      return `<li id="s-${k}" role="option" aria-selected="false" aria-label="${esc(`${placeOf(p)}. ${p.text}. ${tip}`)}" style="--i:${k}">${mark(p.g)}<span><span class="s-work">${esc(placeOf(p))}</span><span class="s-said">${snippet(p.text, q, mode)}</span></span>${score}</li>`;
    }).join('');
    list.dataset.mode = mode;
    chips.innerHTML = '';

    const failed = model === 'error' ? 'Meaning search could not load, keywords only. ' : '';
    let text = failed.trim();
    if (weak) text = `Nothing close. Best match ${score2(best)} of 1.00`;
    else if (!rows.length) {
      text = `${failed}No searchable sentence has a word like “${q}”.`;
      if (model === 'loading') text += ' The meaning model is still downloading.';
    }
    note.textContent = text;
    method.textContent = rows.length && mode === 'meaning' ? 'The query sits at the similarity-weighted centre of its five nearest sentences. Line scores are true cosines.' : ''; method.title = method.textContent;
    if (!rows.length && (model === 'loading' || mode === 'keyword')) {
      if (model !== 'error' && model !== 'loading') note.append(' Meaning search finds related sentences that share no word.');
      const b = document.createElement('button');
      b.type = 'button';
      // while the model downloads the button stays, disabled, so the drop does not change height under the pointer
      b.textContent = model === 'loading' ? 'Downloading meaning search' : model === 'error' ? 'Retry meaning search' : model === 'ready' ? 'Search by meaning' : `Search by meaning (${MODEL_MB} MB)`;
      b.disabled = model === 'loading';
      b.onclick = () => { input.focus(); byMeaning(); };
      note.append(b);
    }
    status.textContent = `${rows.length} ${rows.length === 1 ? 'sentence' : 'sentences'} · ${mode === 'keyword' ? (related && rows.length ? 'keywords and related words' : 'keywords') : 'meaning'}${preset && model !== 'ready' && mode === 'meaning' ? ', stored query' : ''} · ${r.ms < 0.1 ? '0.1' : r.ms.toFixed(1)} ms`;
    input.setAttribute('aria-expanded', String(!!rows.length));

    // the field answers locally: matches ring, the rest quiets. The camera does not move while typing
    const sc = new Array(engine.P.length).fill(0);
    order.forEach((i) => { sc[i] = r.sc[i]; });
    const shown = rows.map((x) => x.ix);
    figure?.search(sc.some((v) => v > 0) ? sc : null, { keep: true, halo: mode === 'keyword', ring: mode === 'meaning' ? shown : null });
    figure?.matches(rows.length ? rows.map(({ ix, s }) => ({ i: ix, text: mode === 'meaning' ? score2(s) : '' })) : null, (i) => { const k = rows.findIndex((x) => x.ix === i); if (k >= 0) go(k); }, covered);
    // the point and its edges wait until the typing settles, then draw once in cosine order
    clearTimeout(idle);
    qpos = null;
    if (figure && rows.length && mode === 'meaning' && r.qv) {
      const near = order.slice(0, 5);
      const w = near.map((i) => Math.max(0, r.sc[i]));
      const sum = w.reduce((a, b) => a + b, 0) || 1;
      qpos = [0, 1].map((d) => near.reduce((acc, i, k) => acc + (w[k] / sum) * world(i)[d], 0));
      const at = qpos;
      figure.query(null);
      idle = setTimeout(() => {
        if (!isOpen()) return;
        figure.query({ pos: at, edges: near.slice(0, 3).map((i) => ({ i, s: r.sc[i] })), from: typedAt(), text: q.length > 26 ? `${q.slice(0, 25)}…` : q });
        figure.focusQuery(r.sc);
      }, 250);
    } else figure?.query(null);
    select(0, { emph: false });
  }

  // the empty state: where you were, and where you can go
  function empty() {
    const rec = recents();
    rows = [
      ...rec.map((q) => ({ act: 'recent', q })),
      ...JUMP.map(([id, label]) => ({ act: 'jump', id, label })),
    ];
    const li = (r, k) => `<li id="s-${k}" role="option" aria-selected="false" class="s-act" style="--i:${k}"><span class="s-said">${esc(r.act === 'recent' ? r.q : r.label)}</span></li>`;
    list.innerHTML = (rec.length ? `<li role="presentation" class="s-h">Recent</li>${rows.slice(0, rec.length).map((r, k) => li(r, k)).join('')}` : '')
      + `<li role="presentation" class="s-h">Jump to</li>${rows.slice(rec.length).map((r, k) => li(r, k + rec.length)).join('')}`;
    list.dataset.mode = 'empty';
    chips.innerHTML = rec.length ? '' : CHIPS.map((c) => `<button type="button" data-preset="${c.id}">${esc(c.label)}</button>`).join('');
    note.textContent = model === 'error' ? 'Meaning search could not load. Keyword search still works.' : rec.length ? '' : `Search covers ${engine.P.filter(findable).length} of the ${engine.P.length} sentences on the map, the ones with a page to open. Try one of these.`;
    method.textContent = '';
    status.textContent = `${engine.P.filter(findable).length} of ${engine.P.length} sentences`;
    input.setAttribute('aria-expanded', 'true');
    active = -1;
    input.removeAttribute('aria-activedescendant');
  }

  function run() {
    const q = input.value.trim();
    const me = ++turn;
    clearTimeout(timer);
    clear.dataset.on = q ? '1' : '0';
    clear.tabIndex = q ? 0 : -1;
    esc2.textContent = q ? 'Esc to clear' : 'Esc to close';
    if (!q) {
      empty();
      figure?.ring(null);
      figure?.search(null);
      figure?.matches(null);
      unplace();
      return;
    }
    if (preset) return paint({ ...engine.cosine(engine.PV[preset]), qv: engine.PV[preset] }, 'meaning', q);
    if (meaning && model === 'ready') {
      // keyword holds the list until the first meaning ranking arrives, so it never blinks
      if (!rows.length || !rows[0].p) paint(keyword(q), 'keyword', q);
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

  // choosing a result: the panel is gone in that frame and the camera does the moving
  const handOff = () => { stage.dataset.instant = '1'; };
  function go(i) {
    const hit = rows[i];
    if (!hit) return;
    if (hit.act === 'recent') { input.value = hit.q; preset = null; paintToggle(); input.focus(); run(); return; }
    if (hit.act === 'jump') {
      handOff();
      close({ keep: true });
      if (router.state?.sect !== hit.id) router.openSection(hit.id);
      return;
    }
    const li = opts()[i];
    const ys = li.querySelector('.s-said').getBoundingClientRect().top;
    const query = input.value.trim();
    if (query) remember(query);
    handOff();
    close({ keep: true });
    router.find(hit.p, ys, hit.mode === 'meaning' ? score2(hit.s) : '', query);
  }

  // the bar shares the control's left edge and top. gl and gw are the control's place inside the bar, for the clip it grows from
  function place() {
    if (phone()) { for (const k of ['--cx', '--gl', '--gw', '--gt', '--gh']) box.style.removeProperty(k); return; }
    const c = origin();
    const s = stage.getBoundingClientRect();
    if (!c) return;
    const r = c.getBoundingClientRect();
    const W = Math.min(400, innerWidth - 32);
    const cx = Math.max(16, Math.min(r.left - s.left, s.width - 16 - W));
    box.style.setProperty('--cx', `${cx}px`);
    box.style.setProperty('--gl', `${r.left - s.left - cx}px`);
    box.style.setProperty('--gw', `${r.width}px`);
    box.style.setProperty('--gt', `${Math.max(0, r.top - s.top - 20)}px`);
    box.style.setProperty('--gh', `${r.height}px`);
  }

  // the keyboard opens instantly. A pointer grows the bar out of the control in at most 220 ms
  function open(from = null, { pointer = false } = {}) {
    if (isOpen()) { input.focus(); input.select(); return; }
    peek.close();
    clearTimeout(hideT);
    src = from ?? [...document.querySelectorAll('button.find')].find((b) => b.offsetParent) ?? null;
    cam = figure?.cam ?? null;
    panned = false;
    delete box.dataset.out;
    box.dataset.grow = pointer ? '1' : '0';
    place();
    // a pointer open starts the bar at the control's rect and lets it grow. It runs on transitions, so a quick close reverses from where it is
    if (pointer && !phone() && !reduced.matches) box.dataset.from = '1';
    else delete box.dataset.from;
    box.classList.remove('go');
    box.hidden = false; // after the start state is set, so the first style already holds it
    void box.offsetWidth;
    box.classList.add('on', 'go');
    delete box.dataset.from;
    stage.dataset.searching = '1';
    if (pointer) delete stage.dataset.instant; else stage.dataset.instant = '1';
    viewport();
    input.value = '';
    preset = null;
    paintToggle();
    run();
    input.focus({ preventScroll: true });
    input.select();
    startCycle();
  }

  // Escape clears first and closes second. keep: a work or section took over the view, or the visitor moved on by hand
  function reset() { input.value = ''; preset = null; paintToggle(); run(); }
  function close({ keep = false, focus = false } = {}) {
    if (!isOpen()) return;
    turn++;
    clearTimeout(timer);
    stopCycle();
    figure?.search(null);
    figure?.ring(null);
    figure?.matches(null);
    unplace();
    const back = !keep && panned && cam;
    if (back) figure.camTo(cam);
    if (!keep && figure) setTimeout(() => figure.confirm(), back ? 220 : 0);
    box.classList.remove('on', 'go');
    box.dataset.out = '1';
    const shrink = !stage.dataset.instant && !phone() && !reduced.matches && box.dataset.grow === '1' && !!origin();
    if (shrink) { place(); box.dataset.from = '1'; }
    delete stage.dataset.searching;
    clearTimeout(hideT);
    hideT = setTimeout(() => { if (!isOpen()) { box.hidden = true; delete box.dataset.out; delete box.dataset.from; delete stage.dataset.instant; } }, stage.dataset.instant ? 0 : shrink ? 200 : 140);
    if (focus) origin()?.focus({ preventScroll: true });
    else if (box.contains(document.activeElement)) document.activeElement.blur();
  }

  // the phone: the bar rides above the keyboard and the results grow upward, never past half the visible height
  const vv = window.visualViewport;
  function viewport() {
    if (!phone()) { box.style.removeProperty('--kb'); box.style.removeProperty('--vvh'); return; }
    const h = vv ? vv.height : innerHeight;
    box.style.setProperty('--kb', `${vv ? Math.max(0, innerHeight - vv.height - vv.offsetTop) : 0}px`);
    box.style.setProperty('--vvh', `${(h / 100).toFixed(2)}px`);
  }
  vv?.addEventListener('resize', () => isOpen() && viewport());
  vv?.addEventListener('scroll', () => isOpen() && viewport());

  box.addEventListener('click', (e) => {
    const chip = e.target.closest('[data-preset]');
    const li = e.target.closest('[role="option"]');
    const seg = e.target.closest('[data-m]');
    if (chip) {
      preset = chip.dataset.preset; paintToggle();
      input.value = chip.textContent;
      input.focus();
      run();
    } else if (li) go(opts().indexOf(li));
    else if (seg) {
      if (seg.dataset.m === 'words') { meaning = false; preset = null; paintToggle(); run(); } else if (model === 'ready') { meaning = true; paintToggle(); run(); } else load();
      input.focus();
    } else if (e.target.closest('.s-x')) { reset(); input.focus(); }
    else if (e.target.closest('.s-esc')) { if (input.value) { reset(); input.focus(); } else close({ focus: true }); }
  });
  list.addEventListener('pointermove', (e) => {
    const li = e.target.closest('[role="option"]');
    const i = li ? opts().indexOf(li) : -1;
    if (i >= 0 && i !== active) select(i);
  });
  // hovering a mark in the field lights its row
  stage.addEventListener('markhover', (e) => {
    if (!isOpen()) return;
    const os = opts();
    os.forEach((li, k) => li.classList.toggle('hov', rows[k]?.ix === e.detail.i && e.detail.i >= 0));
    const on = os.find((li) => li.classList.contains('hov'));
    on?.scrollIntoView({ block: 'nearest' });
  });
  input.addEventListener('input', () => { preset = null; paintToggle(); run(); });
  input.addEventListener('keydown', (e) => {
    const n = rows.length;
    if ((e.key === 'ArrowDown' || e.key === 'ArrowUp') && n) {
      e.preventDefault();
      const next = active < 0 ? (e.key === 'ArrowDown' ? 0 : n - 1) : (active + (e.key === 'ArrowDown' ? 1 : n - 1)) % n;
      select(next, { look: true, kb: true });
    } else if (e.key === 'Enter' && !e.isComposing) {
      e.preventDefault();
      if (wantsMeaning()) byMeaning();
      else if (active >= 0) go(active);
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
    if (isOpen() && !box.contains(e.target) && !e.target.closest('button.find, .stick')) close({ keep: true });
  }, true);
  addEventListener('popstate', () => close({ keep: true }));
  document.addEventListener('click', (e) => { const b = e.target.closest('button.find'); if (b && !b.disabled) (isOpen() ? close({ focus: true }) : open(b, { pointer: e.detail > 0 })); });
  addEventListener('keydown', (e) => {
    if ((e.metaKey || e.ctrlKey) && !e.altKey && e.key.toLowerCase() === 'k') { e.preventDefault(); open(); return; }
    if (e.key !== '/' || e.ctrlKey || e.metaKey || e.altKey || /^(INPUT|TEXTAREA)$/.test(e.target.tagName)) return;
    e.preventDefault();
    open();
  });
  return { open, close, get isOpen() { return isOpen(); } };
}
