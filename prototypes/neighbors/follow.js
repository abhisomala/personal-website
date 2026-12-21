// Routing, history and anchoring. Following a link keeps the line you were reading at the same height.
import { BY_ID, WORKS, HERO_ID, members, fmt } from './graph.js';
import { dot, groupTextColor } from './engine.js';
import { reading, runhead } from './render.js';
import { settle, snapshot, enter, measure, onScreen, moveWash, slide, fly } from './motion.js';

const $ = (s) => document.querySelector(s);
const idOf = (hash) => {
  const id = hash.startsWith('#work-') ? hash.slice(6) : '';
  return BY_ID[id] ? id : null;
};

// a hash is user input: ids only, never a selector (#/x or #1 would throw)
const byHash = (h) => { try { return document.getElementById(decodeURIComponent(h.slice(1))); } catch { return null; } };
export function createRouter(engine, figure, indexCaption, { peek, sheet }) {
  const view = $('#view');
  const article = $('#work-view');
  const positions = new Map(); // scroll position per history entry
  let now = null;
  let indexY = 0;
  let held = null; // scroll position where a follow landed: until the reader moves, the landed line stays lit
  const key = () => Math.random().toString(36).slice(2);
  history.scrollRestoration = 'manual';
  document.documentElement.classList.add('js'); // the wash replaces :target from here on

  const fresh = (work, extra = {}) => ({ key: key(), work, trail: work ? [{ work }] : [], ...extra });

  function render(state, ride) {
    now = state;
    held = null;
    const { work, arrival } = state;
    document.body.classList.toggle('reading', !!work);
    document.documentElement.classList.remove('deep');
    view.hidden = !work;
    document.querySelector('.skip').href = work ? '#work-view' : '#reading';
    article.style.paddingBottom = '';
    if (work) {
      $('#runhead').innerHTML = runhead(state.trail).replace('class="find" hidden', 'class="find"');
      article.innerHTML = reading(work, engine, arrival);
      document.documentElement.style.setProperty('--accent', groupTextColor(BY_ID[work].g));
      document.title = `${BY_ID[work].name} · Abhijit Somala`;
      $('#fig-cap').innerHTML = `<b>Fig. 1</b> The same map, framed on ${BY_ID[work].name.replace(/&/g, '&amp;')} and its three nearest works. Each score is the cosine of the two most similar sentences. The ring marks the sentence you are reading.`;
    } else {
      article.innerHTML = '';
      document.documentElement.style.removeProperty('--accent');
      document.title = 'Abhijit Somala';
      $('#fig-cap').innerHTML = indexCaption;
    }
    sheet.set(work);
    figure?.show(work, { ...ride, trail: state.trail });
  }

  const lineOf = (link) =>
    link && (link.closest('li')?.querySelector('[data-here]') ?? link.closest('[data-s], h1, .work, .role-row') ?? link);
  const sentenceEl = (id) => (id ? article.querySelector(`[data-s="${id}"]`) : null);
  // Fig. 2 is taller than a phone screen: there the line is the marker's own row
  const row = (el) => (el?.matches('.traced') ? el.querySelector('.marks') : el);

  // Put the anchor sentence where the line you left was. The document's top can make that impossible.
  function land(state) {
    const el = sentenceEl(state.anchor);
    window.scrollTo(0, 0);
    if (!el) return null;
    const want = el.getBoundingClientRect().top - state.ys;
    const room = document.documentElement.scrollHeight - innerHeight;
    if (want > room) article.style.paddingBottom = `${parseFloat(getComputedStyle(article).paddingBottom) + want - room}px`;
    window.scrollTo(0, Math.max(0, want));
    let landed = el.getBoundingClientRect().top;
    // Clamped at the top: the line keeps its natural place. Keep it on screen.
    if (landed > innerHeight - 120) window.scrollBy(0, landed - innerHeight * 0.4);
    landed = el.getBoundingClientRect().top;
    const log = { to: state.work, anchor: state.anchor, ys: Math.round(state.ys), y: Math.round(landed), clamped: want < 0 };
    (window.__follows ??= []).push(log);
    console.debug('follow', log);
    return el;
  }

  // Elements that only change opacity when the page is swapped.
  const blocks = () =>
    now.work
      ? [...article.querySelectorAll('.work-head > *, :scope > :not(.work-head, .facts, .notes, .nearest), .facts li, .notes > *, .nearest > .label, .nearest li')]
      : [...document.querySelectorAll('#page > .masthead, #page .hero, #page .label, #page ol > li, #page section > div, #page ul, #contact > p')];

  // The page title, when it is on screen, arrives from the side its old name was on.
  const titleEl = () => {
    const h1 = article.querySelector('h1');
    return onScreen(h1, 56) ? h1 : null;
  };

  // One transition for every page change. mutate() re-renders and scrolls, then reports what holds.
  function swap(mutate, { name, score } = {}) {
    peek.close();
    settle();
    const wasReading = !!now.work;
    const from = measure(name);
    const plate = $('.plate').getBoundingClientRect();
    const crumbs = new Map([...document.querySelectorAll('#runhead li > a, #runhead li > [aria-current]')].map((el) => [el.textContent, el.getBoundingClientRect()]));
    const chosen = score?.getBoundingClientRect();
    const old = snapshot(wasReading);
    const { anchor = null, ys, washFrom, title = null } = mutate() ?? {};
    const list = blocks();
    if (now.work) list.push(wasReading ? $('#runhead .trail li:last-child') : $('#runhead'));
    // the wash is placed on final positions, before anything starts to move
    moveWash(washFrom, anchor && ys !== undefined ? anchor : null);
    enter({ old, blocks: list, anchor, ys, title: title && from ? { from, el: title } : null });
    if (getComputedStyle($('.fig')).position !== 'fixed') slide($('.plate'), plate);
    if (now.work && wasReading)
      for (const el of document.querySelectorAll('#runhead li > a')) slide(el, crumbs.get(el.textContent));
    if (now.work) fly($('#runhead li:last-child .edge .score'), chosen);
  }

  const save = () => {
    if (!now) return;
    positions.set(now.key, scrollY);
    history.replaceState({ ...now, y: scrollY }, '');
  };

  function push(state, url, ride) {
    save();
    if (!now.work) indexY = scrollY;
    history.pushState(state, '', url);
    render(state, ride);
  }

  function announce(text) {
    $('#live').textContent = text;
  }

  // d: { from, to, a, b, score }. source: the line being read, or null. ys: where it sits.
  function commit(d, source, ys, name, chip) {
    const { from, to, a, b, score } = d;
    const washFrom = source?.getBoundingClientRect();
    const trail = [...(now.work ? now.trail : from ? [{ work: from }] : []), { work: to, score, a, b }];
    const query = d.query;
    swap(() => {
      push({ key: key(), work: to, anchor: b, ys, arrival: { from: from || null, anchor: b, score, a, query }, trail }, `#work-${to}`, { from: a, to: b });
      const anchor = land(now);
      if (anchor) anchor.focus({ preventScroll: true });
      else article.querySelector('h1').focus({ preventScroll: true });
      return { anchor, ys, washFrom, title: titleEl() };
    }, { name, score: chip });
    if (now.anchor) figure?.light(now.anchor);
    held = scrollY;
    // a point picked on the map is not necessarily a nearest one
    const how = d.picked ? 'From' : 'Nearest to';
    if (query !== undefined) return announce(`${BY_ID[to].name}. From your search${score ? `, score ${score}` : ''}.`);
    announce(`${BY_ID[to].name}.${from ? ` ${how} ${BY_ID[from].name}, score ${score}.` : ''}`);
  }

  function follow(link) {
    const d = link.dataset;
    const inRail = !!link.closest('#rail');
    let source = inRail ? (now.work ? sentenceEl(d.a) : $('.hero h1')) : lineOf(link);
    source = row(source);
    let ys = source?.getBoundingClientRect().top;
    if (inRail) {
      // from the rail: hold the source line if it is on screen, otherwise land just above the rail
      const top = $('#rail').getBoundingClientRect().top;
      if (!(ys >= 56 && ys < top - 80)) { source = null; ys = top - 140; }
    } else {
      // remember which link was used, so Back returns focus to it
      now.focus = `[data-follow][data-to="${d.to}"][data-a="${d.a}"]`;
      now.lineY = ys;
    }
    // a paragraph that starts off screen cannot set the height the next one lands at
    if (!inRail) ys = Math.min(Math.max(ys, 72), innerHeight - 160);
    commit(d, source, ys, link.querySelector('.nb-name') ?? link, link.querySelector('.score'));
  }

  // A sentence on the page you are already reading: bring it to the reader.
  function reveal(id) {
    const el = sentenceEl(id);
    el?.scrollIntoView({ block: 'center' });
    el?.focus({ preventScroll: true });
    moveWash(null, el);
    figure?.light(id);
  }

  // A search result: follow to its sentence, holding the height of the row you chose.
  function find(p, ys, score, query) {
    const to = WORKS.find((w) => p.id.startsWith(`${w.id}.`))?.id;
    if (!to) {
      const sel = p.g === 'contact' ? '#contact' : p.g === 'awards' ? '#recognition' : p.id.startsWith('education') ? '#experience' : '#top';
      if (now.work) toIndex(sel);
      else { document.querySelector(sel).scrollIntoView(); history.replaceState(history.state, '', sel); }
      const head = document.querySelector(sel === '#top' ? '.hero h1' : `${sel} h2`);
      head.tabIndex = -1;
      head.focus({ preventScroll: true });
      return;
    }
    if (to === now.work) return reveal(p.id);
    now.focus = null;
    now.lineY = undefined;
    commit({ from: now.work ?? '', to, b: p.id, score, query }, null, Math.min(Math.max(ys, 72), innerHeight - 160));
  }

  // A point on Fig. 1: follow to that sentence, anchored at the figure's centre.
  function pick(p) {
    const to = WORKS.find((w) => p.id.startsWith(`${w.id}.`))?.id;
    if (!to) return;
    sheet.lower(() => {
      if (to === now.work) return reveal(p.id);
      const mine = now.work ? members(now.work, engine.P) : engine.P.filter((q) => q.id === HERO_ID);
      const best = mine.reduce((m, q) => (dot(q.v, p.v) > m.score ? { id: q.id, score: dot(q.v, p.v) } : m), { score: -1 });
      const plate = $('.plate').getBoundingClientRect();
      const ys = matchMedia('(max-width: 599px)').matches ? innerHeight * 0.35 : plate.top + plate.height / 2;
      commit({ from: now.work ?? '', to, a: best.id, b: p.id, score: fmt(best.score), picked: true }, null, ys);
    });
  }
  if (figure) {
    figure.onPick = pick;
    figure.onCursor = (p) => announce(`${WORKS.find((w) => p.id.startsWith(`${w.id}.`))?.name}: ${p.text}`);
  }

  function open(work, link) {
    swap(() => {
      push(fresh(work), `#work-${work}`);
      window.scrollTo(0, 0);
      article.querySelector('h1').focus({ preventScroll: true });
      return { title: article.querySelector('h1') };
    }, { name: link });
    announce(BY_ID[work].name);
  }

  // the name on the index that a work page came from
  const rowName = (id) => document.querySelector(`body > .spread > #page [data-open="${id}"]`);
  function toIndex(hash) {
    if (!now.work) return false;
    const y = indexY;
    const left = now.work;
    swap(() => {
      push(fresh(null), hash && hash !== '#top' ? hash : location.pathname + location.search);
      const target = hash && hash !== '#top' && byHash(hash);
      if (target) target.scrollIntoView();
      else window.scrollTo(0, y);
      const name = rowName(left);
      return { title: onScreen(name) ? name : null };
    }, { name: titleEl() });
    return true;
  }

  article.addEventListener('click', (e) => {
    const x = e.target.closest('.came-x');
    if (!x) return;
    const note = x.closest('.came');
    note.previousElementSibling?.focus({ preventScroll: true });
    note.animate({ opacity: [1, 0] }, { duration: 140, fill: 'forwards' }).finished.then(() => note.remove());
    announce('Note dismissed.');
  });

  document.addEventListener('click', (e) => {
    const link = e.target.closest('a[href^="#"]');
    if (!link || e.defaultPrevented || e.button || e.metaKey || e.ctrlKey || e.shiftKey || link.classList.contains('skip')) return;
    const d = link.dataset;
    const hash = link.getAttribute('href');
    if ('follow' in d) {
      if (link.closest('#rail') && d.to === now.work) return e.preventDefault();
      follow(link);
    } else if ('open' in d) open(d.open, link);
    else if ('return' in d) history.back();
    else if ('crumb' in d) history.go(-Number(d.crumb));
    else if ('index' in d) toIndex();
    else if (!toIndex(hash)) return; // already on the index: the browser scrolls
    e.preventDefault();
  });

  // Back and forward run the same transition, anchored on the bridge that connects the two pages.
  addEventListener('popstate', (e) => {
    const state = e.state ?? fresh(idOf(location.hash));
    if (state.key === now.key) return;
    const left = now;
    const back = state.trail.length < left.trail.length;
    const y = positions.get(state.key) ?? state.y;
    const holding = row(back ? sentenceEl(left.anchor) : sentenceEl(state.arrival?.a) ?? document.querySelector(state.focus ?? null));
    const washFrom = onScreen(holding) ? holding.getBoundingClientRect() : null;
    const ride = back
      ? { from: left.arrival?.anchor, to: left.arrival?.a }
      : { from: state.arrival?.a, to: state.anchor };
    swap(() => {
      render(state, ride);
      if (y !== undefined) window.scrollTo(0, y);
      else if (!state.work) byHash(location.hash || '#top')?.scrollIntoView();
      else window.scrollTo(0, 0);
      const link = state.focus && (state.work ? article : document).querySelector(state.focus);
      if (back && link && state.lineY !== undefined) window.scrollBy(0, row(lineOf(link)).getBoundingClientRect().top - state.lineY);
      (link || (state.work ? article.querySelector('h1') : null))?.focus({ preventScroll: true });
      // the line that was followed from here, or the line this page was entered on
      const line = row(back ? lineOf(link) : sentenceEl(state.anchor));
      const anchor = onScreen(line) && washFrom ? line : null;
      const title = state.work ? titleEl() : rowName(left.work);
      return { anchor, ys: anchor?.getBoundingClientRect().top, washFrom, title: onScreen(title) ? title : null };
    }, { name: left.work ? titleEl() : null });
    if (state.work && state.anchor) { figure?.light(state.anchor); held = scrollY; }
    announce(state.work ? BY_ID[state.work].name : 'Index');
  });

  addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && now?.work) $('#runhead a').focus({ preventScroll: true });
  });

  let queued = false;
  addEventListener('scroll', () => {
    if (queued) return;
    queued = true;
    requestAnimationFrame(() => {
      queued = false;
      if (!now || sheet.open) return;
      positions.set(now.key, scrollY);
      if (!now.work || (held !== null && Math.abs(scrollY - held) < 40)) return;
      held = null;
      const mid = innerHeight * 0.35;
      // distance from the reading height to the sentence, zero while it covers it
      const off = (el) => { const r = el.getBoundingClientRect(); return Math.max(r.top - mid, mid - r.bottom, 0); };
      const all = [...article.querySelectorAll('[data-s]')];
      if (all.length) figure?.light(all.reduce((a, b) => (off(b) < off(a) ? b : a)).dataset.s);
    });
  }, { passive: true });
  addEventListener('pagehide', save);

  // first paint: a deep link or a reload
  const work = idOf(location.hash);
  const state = history.state?.key ? history.state : fresh(work);
  delete state.sheet;
  history.replaceState(state, '');
  render(state);
  if (state.work) {
    window.scrollTo(0, state.y ?? 0);
  } else if (state.y !== undefined) window.scrollTo(0, state.y);
  else if (location.hash) byHash(location.hash)?.scrollIntoView();
  if (state.work && state.anchor) figure?.light(state.anchor);

  return { find };
}
