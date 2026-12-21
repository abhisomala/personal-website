// A surface that grows out of the control that opened it, on one spring. The paper's four insets run from the control's rect to the surface's own box,
// the content rises as it arrives, and everything reverses from where it is when the answer changes mid-flight.
import { spring } from './spring.js';

const lerp = (a, b, t) => a + (b - a) * t;
const ramp = (p, a, b) => Math.min(1, Math.max(0, (p - a) / (b - a)));

export function createEmerge({ el, paper, content, radius = 14, onPaint, onRest }) {
  let from = null; // [top, right, bottom, left] insets of the control, relative to the surface
  let r0 = 22;
  let quiet = false;
  const clear = () => { content.style.clipPath = ''; paper.style.inset = ''; paper.style.borderRadius = ''; content.style.opacity = ''; content.style.transform = ''; };
  function paint(p) {
    if (quiet) return;
    if (from && p < 1) {
      const t = Math.min(p, 1);
      const ins = from.map((v) => `${lerp(v, 0, t).toFixed(1)}px`).join(' ');
      const rad = `${lerp(r0, radius, t).toFixed(1)}px`;
      paper.style.inset = ins;
      paper.style.borderRadius = rad;
      content.style.clipPath = `inset(${ins.replace(/-\d+(\.\d+)?px/g, '0px')} round ${rad})`; // content never leaves the paper
    }
    const a = ramp(p, 0.35, 0.85);
    content.style.opacity = a.toFixed(3);
    content.style.transform = `translate3d(0,${((1 - a) * 8).toFixed(1)}px,0)`;
    onPaint?.(p);
  }
  const s = spring({
    k: 260, c: 30, from: 0, eps: 0.002,
    onUpdate: paint,
    onRest: () => { if (quiet) return; if (s.x === 1) clear(); onRest?.(s.x); },
  });
  return {
    // rect: the control to grow from. The surface must already be laid out (display on) so its box can be measured.
    open(rect) {
      const b = el.getBoundingClientRect();
      if (rect && s.x < 0.02) {
        from = [rect.top - b.top, b.right - rect.right, b.bottom - rect.bottom, rect.left - b.left];
        r0 = Math.min(22, rect.height / 2);
      }
      s.set(1);
    },
    close(rect) {
      if (rect) {
        const b = el.getBoundingClientRect();
        from = [rect.top - b.top, b.right - rect.right, b.bottom - rect.bottom, rect.left - b.left];
        r0 = Math.min(22, rect.height / 2);
      }
      s.set(0);
    },
    snap(v) { quiet = false; s.snap(v); if (v === 1) clear(); },
    // set up the start state without announcing a rest
    prime() { quiet = true; s.snap(0); quiet = false; },
    get p() { return s.x; },
    get to() { return s.to; },
    clear,
  };
}
