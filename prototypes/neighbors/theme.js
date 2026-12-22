// Appearance: system by default, a manual override persists. The head script has already set data-theme before first paint.
const KEY = 'nn-theme';
const DOM = typeof document !== 'undefined'; // prerender.mjs imports engine.js in node
const root = DOM ? document.documentElement : { dataset: {} };
const mq = DOM ? matchMedia('(prefers-color-scheme: dark)') : { matches: false, addEventListener() {} };
const ORDER = ['system', 'light', 'dark'];
const LABEL = { system: 'System', light: 'Light', dark: 'Dark' };
const read = () => { if (!DOM) return 'system'; try { const v = localStorage.getItem(KEY); return ORDER.includes(v) ? v : 'system'; } catch { return 'system'; } };
const resolve = (pref) => (pref === 'system' ? (mq.matches ? 'dark' : 'light') : pref);

let pref = read();
export const theme = () => root.dataset.theme === 'dark' ? 'dark' : 'light';
export const preference = () => pref;
const listeners = new Set();
export const onTheme = (fn) => { listeners.add(fn); return () => listeners.delete(fn); };

function apply(next) {
  pref = next;
  try { next === 'system' ? localStorage.removeItem(KEY) : localStorage.setItem(KEY, next); } catch { /* private mode */ }
  const t = resolve(next);
  const changed = root.dataset.theme !== t;
  root.dataset.theme = t;
  root.dataset.themePref = next;
  for (const b of document.querySelectorAll('[data-theme-toggle]')) paint(b);
  if (changed) listeners.forEach((fn) => fn(t));
}

const ICON = {
  system: '<svg viewBox="0 0 16 16" aria-hidden="true"><circle cx="8" cy="8" r="5.5"/><path d="M8 2.5v11a5.5 5.5 0 0 0 0-11Z" fill="currentColor" stroke="none"/></svg>',
  light: '<svg viewBox="0 0 16 16" aria-hidden="true"><circle cx="8" cy="8" r="3"/><path d="M8 1.5v1.6M8 12.9v1.6M1.5 8h1.6M12.9 8h1.6M3.4 3.4l1.1 1.1M11.5 11.5l1.1 1.1M3.4 12.6l1.1-1.1M11.5 4.5l1.1-1.1"/></svg>',
  dark: '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M13.2 9.6A5.6 5.6 0 0 1 6.4 2.8a5.6 5.6 0 1 0 6.8 6.8Z"/></svg>',
};
let pointer = false; // a pointer press crossfades the icon in 120ms. The keyboard changes it with no motion.
function paint(b) {
  const old = pointer && !matchMedia('(prefers-reduced-motion: reduce)').matches ? b.querySelector('svg') : null;
  b.innerHTML = ICON[pref];
  if (old) {
    const nu = b.querySelector('svg');
    nu.classList.add('swap-in');
    old.classList.remove('swap-in', 'swap-out');
    old.classList.add('swap-out');
    b.append(old);
    old.addEventListener('animationend', () => old.remove(), { once: true });
    setTimeout(() => old.remove(), 200);
  }
  b.setAttribute('aria-label', `Appearance: ${LABEL[pref]}. Change`);
  b.title = `Appearance: ${LABEL[pref]}`;
}

// a button that cycles System, Light, Dark. Pass any container; the control keeps itself in step with the preference.
export function themeToggle(host) {
  const b = document.createElement('button');
  b.type = 'button';
  b.className = 'theme-toggle';
  b.dataset.themeToggle = '';
  paint(b);
  b.addEventListener('click', (e) => { pointer = e.detail > 0; apply(ORDER[(ORDER.indexOf(pref) + 1) % 3]); pointer = false; });
  host.append(b);
  return b;
}

if (DOM) {
  mq.addEventListener('change', () => { if (pref === 'system') apply('system'); });
  addEventListener('storage', (e) => { if (e.key === KEY) apply(read()); });
  apply(pref);
}

// ---- canvas and per-group colours: the dark set is tuned by hand (hue kept, lightness lifted, 4.5:1 for text on the charcoal paper)
const DARK_MARK = { opensight: '#6E93E6', serenade: '#4FB0BA', wildfire: '#E57A60', algae: '#63B57D', work: '#A38AD8', impact: '#CFAA3E', awards: '#CFAA3E', skills: '#8C97A3', contact: '#8C97A3', about: '#E6E9EC' };
const DARK_TEXT = { opensight: '#7FA2EE', serenade: '#58BAC4', wildfire: '#EE8A70', algae: '#73C28B', work: '#B39AE2', impact: '#D9B653', awards: '#D9B653', skills: '#9AA5B1', contact: '#9AA5B1', about: '#E6E9EC' };
export const darkMark = (g) => DARK_MARK[g];
export const darkText = (g) => DARK_TEXT[g];
export const isDark = () => root.dataset.theme === 'dark';
export const inkColor = () => (isDark() ? '#E6E9EC' : '#131A22');
export const ink3Color = () => (isDark() ? '#8E97A1' : '#66707B');
export const inkRgb = () => (isDark() ? '230,233,236' : '19,26,34');
// the light contour alphas were tuned on paper; on charcoal the same ink reads brighter, so the dark set is quieter
export const contourScale = () => (isDark() ? 0.65 : 1);
