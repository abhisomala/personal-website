// Preview of a link before committing: hover or focus on desktop, long press on touch.
import { BY_ID } from './graph.js';
import { mark, esc } from './render.js';

export function createPeek({ P }, figure) {
  const text = Object.fromEntries(P.map((p) => [p.id, p.text]));
  const box = document.createElement('div');
  box.id = 'peek';
  box.setAttribute('role', 'tooltip');
  box.hidden = true;
  document.body.append(box);
  let link = null;
  let line = null;
  let wait = 0;
  let held = false;
  let press = null;

  function close() {
    clearTimeout(wait);
    if (!link) return false;
    link.removeAttribute('aria-describedby');
    line?.classList.remove('previewing');
    figure?.preview(null);
    box.hidden = true;
    link = line = null;
    return true;
  }

  function open(a, hint) {
    close();
    const d = a.dataset;
    if (!a.isConnected || !BY_ID[d.to]) return;
    link = a;
    const s = +d.score;
    line = a.closest('li')?.querySelector('[data-here]') ?? a.closest('[data-s], .work, .role-row, h1');
    line?.classList.add('previewing');
    box.innerHTML = `<p class="peek-said">${esc(text[d.b] ?? '')}</p><p class="peek-meta">${mark(BY_ID[d.to].g)}<b>${esc(BY_ID[d.to].name)}</b><span class="score">${d.score} ${s >= 0.45 ? 'close' : s >= 0.35 ? 'related' : 'distant'}</span><span class="hint">${hint}</span></p>`;
    box.hidden = false;
    a.setAttribute('aria-describedby', 'peek');
    const r = a.getBoundingClientRect();
    const w = box.offsetWidth;
    const h = box.offsetHeight;
    const below = r.bottom + 10 + h < innerHeight - (hint === 'Lift to follow' ? 92 : 8);
    // it stays in the reading column, so it never covers the edge it previews
    const col = a.closest('main, #work-view')?.getBoundingClientRect().right || innerWidth - 12; // main has no box below 1024px
    box.style.left = `${Math.max(12, Math.min(r.left, col - w, innerWidth - w - 12))}px`;
    box.style.top = `${below ? r.bottom + 10 : Math.max(8, r.top - h - 10)}px`;
    figure?.preview(d.a, d.b);
  }

  const followLink = (t) => t.closest?.('a[data-follow]:not(#rail a)');
  document.addEventListener('pointerover', (e) => {
    const a = e.pointerType === 'mouse' && followLink(e.target);
    if (!a || a === link) return;
    clearTimeout(wait);
    wait = setTimeout(() => open(a, 'Click to follow'), 120);
  });
  document.addEventListener('pointerout', (e) => {
    const a = e.pointerType === 'mouse' && followLink(e.target);
    if (a && !a.contains(e.relatedTarget)) close();
  });
  document.addEventListener('focusin', (e) => {
    const a = followLink(e.target);
    if (a && a.matches(':focus-visible')) open(a, 'Enter to follow');
  });
  document.addEventListener('focusout', (e) => { if (e.target === link) close(); });
  addEventListener('scroll', () => { if (!held) close(); }, { passive: true });
  addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && close()) e.stopImmediatePropagation();
  }, true);

  // Touch: a tap commits. A 450ms press previews, and lifting outside cancels.
  const cancelPress = () => { clearTimeout(press?.timer); press = null; if (held) close(); held = false; };
  document.addEventListener('touchstart', (e) => {
    cancelPress();
    close();
    const a = followLink(e.target);
    if (!a || e.touches.length > 1) return;
    const { clientX: x, clientY: y } = e.touches[0];
    press = { a, x, y, timer: setTimeout(() => { held = true; open(a, 'Lift to follow'); }, 450) };
  }, { passive: true });
  document.addEventListener('touchmove', (e) => {
    if (!press) return;
    if (held) return e.preventDefault();
    const t = e.touches[0];
    if (Math.hypot(t.clientX - press.x, t.clientY - press.y) > 10) cancelPress();
  }, { passive: false });
  document.addEventListener('touchend', (e) => {
    if (!press) return;
    const { a } = press;
    const was = held;
    clearTimeout(press.timer);
    press = null;
    held = false;
    if (!was) return;
    e.preventDefault();
    const t = e.changedTouches[0];
    const hit = document.elementFromPoint(t.clientX, t.clientY);
    close();
    if (hit && (a.contains(hit) || box.contains(hit))) a.click();
  }, { passive: false });
  document.addEventListener('touchcancel', cancelPress);
  document.addEventListener('contextmenu', (e) => { if (press && followLink(e.target)) e.preventDefault(); });

  return { close };
}
