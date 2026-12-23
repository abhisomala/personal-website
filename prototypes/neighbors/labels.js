// Every word in the field is DOM, so it stays crisp, selectable and readable. Canvas draws no text.
// Elements ride their points by transform only. Offsets from the point are solved once per camera destination.

export function createLabels(host, terrHost, { works, terrs, fan, excerpts = [], levelChips = 3 }) {
  const make = (parent, tag, cls, text, attrs = {}) => {
    const el = document.createElement(tag);
    el.className = cls;
    el.textContent = text;
    for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v);
    parent.append(el);
    return el;
  };
  const W = works.map((w) => {
    const el = make(host, 'a', `wl${w.fan ? ' fan' : ''}${w.proj ? ' proj' : ''}`, w.name, { href: `#work-${w.id}` });
    el.style.setProperty('--c', w.color);
    return { ...w, el, w: 0, h: 0, dx: 0, dy: 0 };
  });
  const T = terrs.map((t) => ({ ...t, el: make(terrHost, 'div', 'terr', t.name), w: 0, h: 0 }));
  const S = fan.map((f) => ({ ...f, el: make(host, 'span', `chip${f.first ? ' first' : ''}`, f.text, { 'aria-hidden': 'true' }), w: 0, h: 0 }));
  const X = excerpts.map((x) => ({ ...x, el: make(host, 'span', 'xl', x.text, { 'aria-hidden': 'true' }), w: 0, h: 0, dx: 0, dy: 0 }));
  const C = Array.from({ length: levelChips }, () => ({ el: make(host, 'span', 'chip lc', '', { 'aria-hidden': 'true' }), w: 0, h: 0, on: false }));
  // whole pixels once the camera has settled, so type is crisp. Moving, it keeps its sub-pixel position so nothing steps.
  const put = (it, x, y, snap = false) => { it.el.style.transform = snap ? `translate3d(${Math.round(x)}px,${Math.round(y)}px,0)` : `translate3d(${x.toFixed(2)}px,${y.toFixed(2)}px,0)`; };
  // work-name boxes at the size they are about to have. Classes are not applied yet, and a transition would report the old size.
  // All the probes are written first and read after, so the page lays out once.
  const probes = W.map((l) => { const p = make(host, 'span', 'wl probe', '', { 'aria-hidden': 'true' }); Object.assign(p.style, { visibility: 'hidden', transition: 'none', pointerEvents: 'none', left: '-9999px' }); return p; });
  const sizeAll = (cls) => {
    W.forEach((l, i) => { probes[i].className = `wl probe${l.fan ? ' fan' : ''}${l.proj ? ' proj' : ''} ${cls(l)}`; probes[i].textContent = l.el.textContent; });
    W.forEach((l, i) => { l.w = probes[i].offsetWidth; l.h = probes[i].offsetHeight; });
  };
  // a chip with no visible score is display:none, so it is shown for an instant to be measured
  const size = (it) => { if (it.gone) it.el.style.display = ''; it.w = it.el.offsetWidth; it.h = it.el.offsetHeight; if (it.gone) it.el.style.display = 'none'; };
  const measure = () => { for (const it of [...W, ...T, ...S, ...X, ...C]) size(it); };
  // opacity follows the edge a score sits on. Below .05 it is out of layout and out of the accessibility tree, and it can never show at 0,0.
  const fade = (it, o) => {
    const gone = !(o >= 0.05);
    if (gone !== !!it.gone) { it.gone = gone; it.el.style.display = gone ? 'none' : ''; }
    it.el.style.opacity = gone ? '0' : String(+o.toFixed(3));
  };
  return { W, T, S, X, C, put, measure, make, sizeAll, size, fade };
}
