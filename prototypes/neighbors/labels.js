// Every word in the field is DOM, so it stays crisp, selectable and readable. Canvas draws no text.
// Elements ride their points by transform only. Offsets from the point are solved once per camera destination.

export function createLabels(host, terrHost, { works, terrs, fan, excerpts = [] }) {
  const make = (parent, tag, cls, text, attrs = {}) => {
    const el = document.createElement(tag);
    el.className = cls;
    el.textContent = text;
    for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v);
    parent.append(el);
    return el;
  };
  const W = works.map((w) => {
    const el = make(host, 'a', `wl${w.fan ? ' fan' : ''}`, w.name, { href: `#work-${w.id}` });
    el.style.setProperty('--c', w.color);
    return { ...w, el, w: 0, h: 0, dx: 0, dy: 0 };
  });
  const T = terrs.map((t) => ({ ...t, el: make(terrHost, 'div', 'terr', t.name), w: 0, h: 0 }));
  const S = fan.map((f) => ({ ...f, el: make(host, 'span', `chip${f.first ? ' first' : ''}`, f.text, { 'aria-hidden': 'true' }), w: 0, h: 0 }));
  const X = excerpts.map((x) => ({ ...x, el: make(host, 'span', 'xl', x.text, { 'aria-hidden': 'true' }), w: 0, h: 0, dx: 0, dy: 0 }));
  const put = (it, x, y) => { it.el.style.transform = `translate3d(${x.toFixed(2)}px,${y.toFixed(2)}px,0)`; };
  const measure = () => { for (const it of [...W, ...T, ...S, ...X]) { it.w = it.el.offsetWidth; it.h = it.el.offsetHeight; } };
  return { W, T, S, X, put, measure };
}
