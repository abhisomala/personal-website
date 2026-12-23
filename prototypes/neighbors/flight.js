// Shared-element text flight: a label in the field and the row it becomes are one thing. Two copies cross-fade in flight so type is never stretched at rest.
// pairs: [{ label: Element, row: Element }]. paint(p) is driven by the surface's own spring, so the flight reverses and retargets with it.
const clamp = (v) => Math.min(1, Math.max(0, v));
const props = (cs) => ({ fontFamily: cs.fontFamily, fontSize: cs.fontSize, fontWeight: cs.fontWeight, fontStretch: cs.fontStretch, fontVariationSettings: cs.fontVariationSettings, letterSpacing: cs.letterSpacing, lineHeight: cs.lineHeight, color: cs.color });
const STAGGER = 0.03;

export function createFlight(host) {
  let items = [];
  const mk = (text, cs, w) => {
    const f = document.createElement('div');
    f.className = 'flyer-h';
    f.setAttribute('aria-hidden', 'true');
    f.textContent = text;
    Object.assign(f.style, props(cs), { whiteSpace: 'nowrap', width: w ? `${w}px` : 'auto', transformOrigin: '0 0' });
    host.append(f);
    return f;
  };
  return {
    get on() { return items.length > 0; },
    build(pairs) {
      this.clear();
      const out = pairs.map(({ label, row }, i) => {
        const to = row.getBoundingClientRect();
        const rcs = getComputedStyle(row);
        const lcs = getComputedStyle(label);
        const seen = parseFloat(lcs.opacity) > 0.1 && lcs.visibility !== 'hidden';
        const sUp = parseFloat(rcs.fontSize) / parseFloat(lcs.fontSize);
        const fr = label.getBoundingClientRect(); // read once: paint never touches layout
        return { label, row, i, to, seen, sUp, fr, a: seen ? mk(label.textContent, lcs, 0) : null, b: mk(row.textContent, rcs, to.width + 4) };
      });
      // all reads are done, now the writes
      for (const it of out) { it.label.classList.add('flown'); it.row.style.visibility = 'hidden'; }
      items = out;
    },
    paint(p) {
      const n = items.length;
      if (!n) return;
      const span = 1 - n * STAGGER;
      for (const it of items) {
        const q = clamp((p - it.i * STAGGER) / span);
        const f = it.fr;
        const fx = f.left + 2;
        const fy = f.top + 1;
        const x = (fx + (it.to.left - fx) * q).toFixed(1);
        const y = (fy + (it.to.top - fy) * q).toFixed(1);
        if (it.a) {
          it.a.style.transform = `translate(${x}px,${y}px) scale(${(1 + (it.sUp - 1) * q).toFixed(4)})`;
          it.a.style.opacity = String(Math.max(0, 1 - q / 0.45)); // the label copy is gone by q .45, the title copy arrives from q .25
        }
        it.b.style.transform = `translate(${x}px,${y}px) scale(${(1 / it.sUp + (1 - 1 / it.sUp) * q).toFixed(4)})`;
        it.b.style.opacity = String(it.a ? clamp((q - 0.25) / 0.6) : clamp(q * 1.4));
      }
    },
    // landed (arrived is true) or home: the copies go and the real things show
    clear() {
      for (const it of items) { it.a?.remove(); it.b.remove(); it.label.classList.remove('flown'); it.row.style.visibility = ''; }
      items = [];
    },
  };
}
