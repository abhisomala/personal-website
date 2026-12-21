// Shared-element transitions. The old page fades as a fixed ghost, the new one fades in around the line
// that stays, and titles and the wash travel between their two places.
import { spring, reduced } from './spring.js';

const $ = (s) => document.querySelector(s);
let running = []; // animations and springs of the transition in flight
let ghost = null;

// A new commit snaps whatever is in flight to its end state. Nothing queues.
export function settle() {
  for (const r of running) r();
  running = [];
  ghost?.remove();
  ghost = null;
}

const animate = (el, frames, opts) => {
  const a = el.animate(frames, { easing: 'cubic-bezier(.25,.6,.35,1)', fill: 'backwards', ...opts });
  running.push(() => a.cancel());
  return a;
};
const travel = (k, c, apply, done) => {
  const s = spring({ k, c, onUpdate: apply, onRest: done });
  apply(0);
  s.set(1);
  running.push(() => { s.stop(); done?.(); });
};

export const measure = (el) => el && { rect: el.getBoundingClientRect(), size: parseFloat(getComputedStyle(el).fontSize), text: el.textContent };
export const onScreen = (el, top = 0) => {
  const r = el?.getBoundingClientRect();
  return !!r && r.width > 0 && r.top >= top - 4 && r.bottom <= innerHeight + 4;
};

// Copy of what is on screen now, taken before the page is re-rendered.
export function snapshot(reading, shared) {
  shared?.setAttribute('data-shared', '');
  const src = reading ? $('#work-view') : $('body > .spread');
  const box = src.getBoundingClientRect();
  const node = src.cloneNode(true);
  shared?.removeAttribute('data-shared'); // the copy keeps it, to hide the name if it flies
  if (!reading) {
    node.querySelector('#view')?.remove();
    node.querySelector('#live')?.remove();
    const fig = node.querySelector('.fig');
    const h = $('.fig').getBoundingClientRect().height;
    fig.innerHTML = '';
    fig.style.height = getComputedStyle($('.fig')).position === 'fixed' ? '0' : `${h}px`;
  }
  node.classList.add('ghost');
  node.inert = true;
  node.setAttribute('aria-hidden', 'true');
  Object.assign(node.style, { top: `${box.top}px`, left: `${box.left}px`, width: `${box.width}px` });
  return node;
}

// Fly an element in from where its name was.
function fly(el, from) {
  const to = el.getBoundingClientRect();
  const s0 = from.size / parseFloat(getComputedStyle(el).fontSize);
  const dx = from.rect.left - to.left;
  const dy = from.rect.top - to.top;
  el.classList.add('flying');
  travel(420, 40, (p) => {
    el.style.transform = `translate(${dx * (1 - p)}px, ${dy * (1 - p)}px) scale(${s0 + (1 - s0) * p})`;
  }, () => { el.style.transform = ''; el.classList.remove('flying'); });
}

// The accent wash under the landed line: one element in page coordinates that morphs from line to line.
const wash = { el: null, springs: null, timer: 0 };
export function moveWash(fromRect, toEl) {
  if (!wash.el) {
    wash.el = document.createElement('div');
    wash.el.className = 'wash';
    wash.el.setAttribute('aria-hidden', 'true');
    document.body.append(wash.el);
    wash.springs = ['left', 'top', 'width', 'height'].map((key) =>
      spring({ k: 300, c: 32, eps: 0.3, onUpdate: (v) => { wash.el.style[key] = `${v}px`; } }));
  }
  const doc = (r) => [r.left + scrollX - 10, r.top + scrollY - 6, r.width + 20, r.height + 12];
  clearTimeout(wash.timer);
  wash.el.style.transition = toEl ? '' : 'none'; // leaving a page: gone at once, not lingering over the next
  if (!toEl) return wash.el.classList.remove('on');
  // a figure lands on its trace, not on the whole plate
  const to = doc((toEl.querySelector('.trace') ?? toEl).getBoundingClientRect());
  // only a line morphs into a line: a whole headline or row would sweep a slab across the page
  const from = fromRect && fromRect.height < 110 ? doc(fromRect) : to;
  wash.springs.forEach((s, i) => { s.snap(from[i]); s.set(to[i]); });
  wash.el.classList.add('on');
  wash.timer = setTimeout(() => wash.el.classList.remove('on'), 1600);
}

/* old: ghost from snapshot(). blocks: new elements that only change opacity. anchor: the line that holds.
   ys: where the old line was. title: { from, el } shared name. */
export function enter({ old, blocks, anchor, ys, title }) {
  const quick = reduced.matches;
  ghost = old;
  document.body.append(old);
  animate(old, { opacity: [1, 0] }, { duration: quick ? 120 : 110, fill: 'forwards' }).finished.then(
    () => old.remove(), () => {});
  // Clamp: the document's bounds kept the line from reaching ys, so only that line glides.
  const dy = anchor && ys !== undefined ? ys - anchor.getBoundingClientRect().top : 0;
  const glide = !quick && Math.abs(dy) > 2;
  const flying = !quick && title?.from && title.el && title.from.text === title.el.textContent;
  // a title crossing the page gets there before the text it crosses appears
  const h1 = flying && title.el.tagName === 'H1';
  // a block holding the flying title fades around it, so the title stays visible on its way
  const around = (el) => (flying && el !== title.el && el.contains(title.el) ? [...el.children].flatMap(around) : [el]);
  for (const el of blocks.flatMap(around)) {
    if (el === anchor || el === title?.el || anchor?.contains(el)) continue;
    animate(el, { opacity: [0, 1] }, quick ? { duration: 120 } : { duration: 220, delay: glide ? 130 : h1 ? 110 : 60 });
  }
  if (anchor) animate(anchor, { opacity: [0, 1] }, quick ? { duration: 120 } : { duration: 180, delay: 70 });
  if (glide) travel(300, 30, (p) => { anchor.style.transform = `translateY(${dy * (1 - p)}px)`; }, () => { anchor.style.transform = ''; });
  if (flying) {
    old.querySelector('[data-shared]')?.style.setProperty('visibility', 'hidden');
    fly(title.el, title.from);
  }
}

// Slide an element from where it used to be (the figure's plate, older crumbs).
export function slide(el, before) {
  if (!el || !before || reduced.matches) return;
  const after = el.getBoundingClientRect();
  const dx = before.left - after.left;
  const dy = before.top + before.height / 2 - after.top - after.height / 2;
  if (Math.abs(dx) < 2 && Math.abs(dy) < 2) return;
  travel(260, 30, (p) => { el.style.transform = `translate(${dx * (1 - p)}px, ${dy * (1 - p)}px)`; }, () => { el.style.transform = ''; });
}
