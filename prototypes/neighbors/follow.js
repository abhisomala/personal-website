// Routing, history and anchoring. Following a link keeps the line you were reading at the same height.
import { BY_ID, bridges } from './graph.js';
import { groupTextColor } from './engine.js';
import { reading, runhead } from './render.js';

const $ = (s) => document.querySelector(s);
const idOf = (hash) => {
  const id = hash.startsWith('#work-') ? hash.slice(6) : '';
  return BY_ID[id] ? id : null;
};

export function createRouter(engine, figure, indexCaption) {
  const view = $('#view');
  const article = $('#work-view');
  const positions = new Map(); // scroll position per history entry
  let now = null;
  let indexY = 0;
  const key = () => Math.random().toString(36).slice(2);
  history.scrollRestoration = 'manual';

  const fresh = (work, extra = {}) => ({ key: key(), work, trail: work ? [{ work }] : [], ...extra });

  function render(state) {
    now = state;
    const { work, arrival } = state;
    document.body.classList.toggle('reading', !!work);
    document.documentElement.classList.remove('deep');
    view.hidden = !work;
    document.querySelector('.skip').href = work ? '#work-view' : '#reading';
    article.style.paddingBottom = '';
    if (work) {
      $('#runhead').innerHTML = runhead(state.trail);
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
    figure?.show(work);
  }

  // Put the anchor sentence where the line you left was. The document's top can make that impossible.
  function land(state) {
    const el = state.anchor && article.querySelector(`[data-s="${state.anchor}"]`);
    window.scrollTo(0, 0);
    if (!el) return article.querySelector('h1')?.focus({ preventScroll: true });
    const want = el.getBoundingClientRect().top - state.ys;
    const room = document.documentElement.scrollHeight - innerHeight;
    if (want > room) article.style.paddingBottom = `${parseFloat(getComputedStyle(article).paddingBottom) + want - room}px`;
    window.scrollTo(0, Math.max(0, want));
    let landed = el.getBoundingClientRect().top;
    // Clamped at the top: the line keeps its natural place. Keep it on screen.
    if (landed > innerHeight - 120) window.scrollBy(0, landed - innerHeight * 0.4);
    landed = el.getBoundingClientRect().top;
    el.focus({ preventScroll: true });
    const log = { to: state.work, anchor: state.anchor, ys: Math.round(state.ys), y: Math.round(landed), clamped: want < 0 };
    (window.__follows ??= []).push(log);
    console.debug('follow', log);
  }

  const save = () => {
    if (!now) return;
    positions.set(now.key, scrollY);
    history.replaceState({ ...now, y: scrollY }, '');
  };

  function push(state, url) {
    save();
    if (!now.work) indexY = scrollY;
    history.pushState(state, '', url);
    render(state);
  }

  function announce(text) {
    $('#live').textContent = text;
  }

  function follow(link) {
    const { from, to, a, b, score } = link.dataset;
    const source = link.closest('li')?.querySelector('[data-here]') ?? link.closest('[data-s], h1, li') ?? link;
    const ys = source.getBoundingClientRect().top;
    // remember which link was used, so Back returns focus to it
    now.focus = `[data-follow][data-to="${to}"][data-a="${a}"]`;
    const trail = [...(now.work ? now.trail : from ? [{ work: from }] : []), { work: to, score }];
    push({ key: key(), work: to, anchor: b, ys, arrival: { from: from || null, anchor: b, score }, trail }, `#work-${to}`);
    land(now);
    announce(`${BY_ID[to].name}.${from ? ` Nearest to ${BY_ID[from].name}, score ${score}.` : ''}`);
  }

  function open(work) {
    push(fresh(work), `#work-${work}`);
    window.scrollTo(0, 0);
    article.querySelector('h1').focus({ preventScroll: true });
    announce(BY_ID[work].name);
  }

  function toIndex(hash) {
    if (now.work) {
      const y = indexY;
      push(fresh(null), hash && hash !== '#top' ? hash : location.pathname + location.search);
      const target = hash && hash !== '#top' && document.querySelector(hash);
      if (target) target.scrollIntoView();
      else window.scrollTo(0, y);
      return true;
    }
    return false;
  }

  document.addEventListener('click', (e) => {
    const link = e.target.closest('a[href^="#"]');
    if (!link || e.defaultPrevented || e.button || e.metaKey || e.ctrlKey || e.shiftKey || link.classList.contains('skip')) return;
    const d = link.dataset;
    const hash = link.getAttribute('href');
    if ('follow' in d) follow(link);
    else if ('open' in d) open(d.open);
    else if ('return' in d) history.back();
    else if ('crumb' in d) history.go(-Number(d.crumb));
    else if ('index' in d) toIndex();
    else if (!toIndex(hash)) return; // already on the index: the browser scrolls
    e.preventDefault();
  });

  addEventListener('popstate', (e) => {
    const state = e.state ?? fresh(idOf(location.hash));
    render(state);
    const y = positions.get(state.key) ?? state.y;
    if (y !== undefined) window.scrollTo(0, y);
    else if (!state.work) document.querySelector(location.hash || '#top')?.scrollIntoView();
    else window.scrollTo(0, 0);
    const back = state.focus && (state.work ? article : document).querySelector(state.focus);
    (back || (state.work ? article.querySelector('h1') : null))?.focus({ preventScroll: true });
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
      if (!now) return;
      positions.set(now.key, scrollY);
      if (!now.work) return;
      const mid = innerHeight * 0.35;
      const off = (el) => Math.abs(el.getBoundingClientRect().top - mid);
      const all = [...article.querySelectorAll('[data-s]')];
      if (all.length) figure?.light(all.reduce((a, b) => (off(b) < off(a) ? b : a)).dataset.s);
    });
  }, { passive: true });
  addEventListener('pagehide', save);

  // first paint: a deep link or a reload
  const work = idOf(location.hash);
  const state = history.state?.key ? history.state : fresh(work);
  history.replaceState(state, '');
  render(state);
  if (state.work) {
    window.scrollTo(0, state.y ?? 0);
  } else if (state.y !== undefined) window.scrollTo(0, state.y);
  else if (location.hash) document.querySelector(location.hash)?.scrollIntoView();
  if (state.work && state.anchor) figure?.light(state.anchor);
}
