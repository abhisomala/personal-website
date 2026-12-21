// Builds the point corpus from ../shared/content.js. Every point is a sentence or fact already in content.js.
// Never reads `sources`, `unresolved`, `src`, `claims` or `flags`. Candidates come in priority order (facts and bullets
// first, narrative copy lines after); build-embeddings.mjs drops any candidate whose vector nearly repeats a kept one.
// Used by build-embeddings.mjs (Node) and by the page, so both agree on ids and order.
import * as C from '../shared/content.js';

export const GROUPS = {
  opensight: { name: 'OpenSight', color: '#2B59C3', mark: 'circle' },
  serenade: { name: 'Seren[ad]e', color: '#1D7782', mark: 'hex' },
  wildfire: { name: 'Wildfire', color: '#C2462E', mark: 'triangle' },
  algae: { name: 'Algae Bloom', color: '#3E8E57', mark: 'square' },
  work: { name: 'Work', color: '#7A4FB5', mark: 'diamond' },
  impact: { name: 'Public impact', color: '#A8841C', mark: 'tri-down', ink: '#7D600C' },
  awards: { name: 'Awards', color: '#A8841C', mark: 'star', ink: '#7D600C' },
  skills: { name: 'Skills', color: '#4B5864', mark: 'plus' },
  contact: { name: 'Contact', color: '#4B5864', mark: 'cross' },
  about: { name: 'About', color: '#131A22', mark: 'ring' },
};

// Hand-picked map labels. Each must be a verbatim substring of its point's text, or the build falls back.
const SHORT = {
  'person.line': 'I build ML systems',
  'copy.person.line': 'ML for the people existing tools leave out',
  'copy.person.method': 'Operations Research',
  'copy.person.now.0': 'Reading figures, charts and flowcharts aloud',
  'copy.person.now.1': 'Diffusion models that generate 3D turbulence',
  'opensight.oneLine': 'multi-agent voice assistant',
  'opensight.why': 'screen readers describe a page',
  'opensight.fact.0': 'Top 3 winner across North America',
  'opensight.fact.1': 'under 60s',
  'opensight.fact.2': 'about 10 minutes',
  'opensight.fact.3': 'All 20 participants',
  'opensight.fact.4': 'Blind Institute of Technology',
  'opensight.feature': 'Cross-agent memory',
  'serenade.oneLine': 'Audio ads that end a song',
  'wildfire.oneLine': 'Wildfire spread prediction',
  'wildfire.fact.0': '100K+ NASA environmental datapoints',
  'wildfire.fact.1': 'Kubernetes and Helm',
  'algae.oneLine': 'Harmful algal bloom detection',
  'algae.fact.0': 'lab-measured microcystin',
  'algae.fact.1': 'ROC-AUC 0.761',
  'algae.fact.2': 'ROC-AUC fell to 0.512',
  'algae.fact.3': 'cross-state AUC 0.58–0.64',
  'algae.fact.4': 'MODIS 500 m pixels',
  'algae.status': 'honest negative result',
  'comsail.bullet.0': '74x down to 1.07x',
  'comsail.bullet.1': '3D diffusion model',
  'comsail.bullet.2': '20+ experiments',
  'comsail.bullet.3': '~15% accuracy',
  'stealth-edtech.bullet.0': '900ms to 500ms',
  'stealth-edtech.bullet.1': 'magic-link authentication',
  'vt-nlp.bullet.0': 'Led a 10-person ML team',
  'vt-nlp.bullet.1': '40%+ MAP improvement',
  'vt-nlp.bullet.2': '30%+',
  'vt-nlp.bullet.3': '45,000 users',
  'vt-nlp.earlierBullet.0': 'UMAP + HDBSCAN clustering',
  'vt-nlp.earlierBullet.1': '250ms',
  'nomic.bullet.0': '250,000+ monthly active users',
  'nomic.bullet.1': 'ETL pipelines',
  'nomic.bullet.2': 'Hugging Face Transformers',
  'nomic.bullet.3': '8 throughput bottlenecks',
  'armada.bullet.0': 'student founders',
  'rebase.text': 'AI spend intelligence',
  'stem-c.text': '$1.7M+',
  'stem-c.bullet.0': '107 advocacy meetings',
  'stem-c.bullet.1': '550% increase in FLL teams',
  'vsas.text': '4 STEM education bills',
  'vsas.bullet.0': '8 robotics teams',
  'vsas.bullet.1': 'Breakfast with Robots',
};

const sentences = (s) => (s ? s.match(/[^.!?]+(?:[.!?]+(?=\s|$)|$)/g).map((x) => x.trim()).filter(Boolean) : []);
const hasFigure = (s) => /\d/.test(s.replace(/\b(19|20)\d\d\b/g, '').replace(/\b[A-Z][a-z]{2} \d/g, '').replace(/64³/g, ''));
const cut = (s, n = 34) => (s.length <= n ? s.replace(/\.$/, '') : s.slice(0, s.lastIndexOf(' ', n)).replace(/[,:;(]$/, '') + '…');
const bare = (u) => u.replace(/^https?:\/\/(www\.)?/, '');
const end = (s) => (/[.!?)"]$/.test(s) ? s : `${s}.`);
const figures = (C.copy?.numbers ?? []).map((n) => n.figure).filter((f) => f.length > 2);
const hasFig = (text, f) => { const i = text.indexOf(f); return i >= 0 && !/[\w.]/.test(text[i - 1] ?? ' ') && !/\d/.test(text[i + f.length] ?? ' '); };

export function buildCorpus() {
  const pts = [];
  const add = (id, g, text, extra = {}) => {
    text = end(text.trim());
    const fig = figures.find((f) => hasFig(text, f));
    const short = extra.short ?? (SHORT[id] && text.includes(SHORT[id]) ? SHORT[id] : fig ?? cut(text));
    // Embedded with its section title in front, the way retrieval systems embed chunks with their document title.
    const ctx = g === 'work' && extra.exp ? `Work at ${C.experience.find((x) => x.id === extra.exp).org}` : GROUPS[g].name;
    pts.push({ id, g, text, embed: `${ctx}: ${text}`, fig: !extra.href && hasFigure(text), ...extra, short });
  };
  const P = C.person, CP = C.copy?.person ?? {};

  // About
  if (CP.line) add('copy.person.line', 'about', CP.line);
  add('person.line', 'about', P.line);
  if (CP.method) add('copy.person.method', 'about', CP.method);
  C.education.forEach((e, i) => {
    add(`education.${i}`, 'about', `${e.standing}, ${e.school}. ${e.degree}.`, { short: `${e.standing}, ${e.school}`, kind: 'edu' });
    add(`education.${i}.grad`, 'about', `${e.graduation}. ${e.note}`, { short: e.graduation, kind: 'edu' });
  });

  // Work: role line, then bullets (or text when there are none)
  for (const x of C.experience) {
    const org = x.orgNote ? `${x.org} (${x.orgNote})` : x.org;
    add(`${x.id}.role`, 'work', `${x.role}, ${org}. ${x.dates}.`, { short: x.org, kind: 'role', exp: x.id, current: !!x.current });
    if (x.bullets?.length) x.bullets.forEach((s, i) => add(`${x.id}.bullet.${i}`, 'work', s, { exp: x.id }));
    else if (x.text) add(`${x.id}.text`, 'work', x.text, { exp: x.id });
    if (x.earlier) add(`${x.id}.earlier`, 'work', `${x.earlier.role}, ${x.org}. ${x.earlier.dates}.`, { short: x.earlier.role, kind: 'role', exp: x.id });
    (x.earlierBullets ?? []).forEach((s, i) => add(`${x.id}.earlierBullet.${i}`, 'work', s, { exp: x.id }));
  }

  (CP.now?.items ?? []).forEach((s, i) => add(`copy.person.now.${i}`, 'about', s));

  // Projects
  for (const p of C.projects) {
    const cp = C.copy?.projects?.[p.id] ?? {};
    add(`${p.id}.oneLine`, p.id, p.oneLine, { proj: p.id, kind: 'oneLine' });
    if (p.why) add(`${p.id}.why`, p.id, p.why, { proj: p.id });
    p.facts.forEach((s, i) => add(`${p.id}.fact.${i}`, p.id, s, { proj: p.id }));
    if (p.feature) add(`${p.id}.feature`, p.id, p.feature, { proj: p.id });
    if (p.pipeline) add(`${p.id}.pipeline`, p.id, `${p.name} pipeline: ${p.pipeline.join(', ')}.`, { short: `${p.pipeline[0]} to ${p.pipeline.at(-1)}`, proj: p.id });
    if (cp.team) add(`${p.id}.team`, p.id, cp.team, { short: 'Built by a team of 3', proj: p.id });
    if (p.status) add(`${p.id}.status`, p.id, p.status, { proj: p.id });
    else if (cp.status) add(`${p.id}.status`, p.id, cp.status, { proj: p.id });
    if (p.url) add(`${p.id}.code`, p.id, `Code: ${bare(p.url)}`, { short: `${p.name} code`, href: p.url, proj: p.id });
  }

  // Public impact and awards
  for (const l of C.leadership ?? []) {
    add(`${l.id}.role`, 'impact', `${l.role}, ${l.name}. ${l.place}, ${l.dates}.`, { short: l.name.replace(/ \(.*\)$/, ''), kind: 'role' });
    add(`${l.id}.text`, 'impact', l.text);
    (l.bullets ?? []).forEach((s, i) => add(`${l.id}.bullet.${i}`, 'impact', s));
  }
  C.awards.forEach((a) => add(`award.${a.id}`, 'awards', `${a.name}${a.role ? `, ${a.role}` : ''}. ${a.text}`, { short: a.name.replace(/ \(.*\)$/, ''), award: a.id }));

  // Skills, one point per group
  for (const [cat, list] of Object.entries(C.skills)) add(`skills.${cat}`, 'skills', `${cat}: ${list.join(', ')}.`, { short: cat, kind: 'skill' });

  // Contact
  add('contact.based', 'contact', `Based in ${P.based}.`, { short: P.based });
  add('contact.email', 'contact', `Email: ${C.contact.email}`, { short: C.contact.email, href: `mailto:${C.contact.email}` });
  add('contact.github', 'contact', `GitHub: ${bare(C.contact.github)}`, { short: 'GitHub', href: C.contact.github });
  add('contact.linkedin', 'contact', `LinkedIn: ${bare(C.contact.linkedin)}`, { short: 'LinkedIn', href: C.contact.linkedin });
  return pts;
}

// int8 row -> plain float64 array. Shared by the build and the page so UMAP sees identical numbers in both.
export function deq({ s, b }) {
  const bin = typeof atob === 'function' ? atob(b) : Buffer.from(b, 'base64').toString('binary');
  const out = new Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = ((bin.charCodeAt(i) << 24) >> 24) * s;
  return out;
}
export const mulberry32 = (a) => () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
export const UMAP_PARAMS = { nNeighbors: 8, minDist: 0.45, spread: 1.5, nEpochs: 280, seed: 7 };
export const DEDUPE = 0.78; // cosine above which a later candidate repeats a kept point and is dropped

// Preset queries. Each ranks by cosine to the mean of its query text vector and its example set, both precomputed.
export const PRESETS = [
  { id: 'resume', label: 'Résumé', q: 'résumé: roles, employers, dates, education, awards', pick: (p) => p.kind === 'role' || p.kind === 'edu' },
  { id: 'experience', label: 'Experience', q: 'work experience: my roles, employers and dates', pick: (p) => p.g === 'work' },
  { id: 'projects', label: 'Projects', q: 'projects I built: OpenSight, Seren[ad]e, Wildfire, Algae Bloom', pick: (p) => p.kind === 'oneLine' },
  { id: 'numbers', label: 'Numbers', q: 'measured results and figures: latency, users, rank, accuracy', pick: (p) => p.fig },
  { id: 'contact', label: 'Contact', q: 'how to contact me: email, GitHub, LinkedIn, where I am based', pick: (p) => p.g === 'contact' },
  // Not chips: opening a cluster ranks by these.
  { id: 'opensight', q: 'OpenSight, a voice assistant for blind and low-vision users', pick: (p) => p.proj === 'opensight' },
  { id: 'serenade', q: 'Seren[ad]e, audio ads generated from the song', pick: (p) => p.proj === 'serenade' },
  { id: 'wildfire', q: 'wildfire spread prediction from NASA satellite data', pick: (p) => p.proj === 'wildfire' },
  { id: 'algae', q: 'harmful algal bloom detection from water samples', pick: (p) => p.proj === 'algae' },
  { id: 'about', q: 'who I am and what I build', pick: (p) => p.g === 'about' },
  // VT NLP demo: plain words that share few keywords with the sentences they should find.
  { id: 'mapdemo', q: 'helping people who cannot see the screen', pick: () => false },
];
// Relevance judgments for the MAP demo: OpenSight sentences about the users and the task, not its code or team.
export const mapdemoRelevant = (p) => p.proj === 'opensight' && !/^Code:|team of|pipeline:/.test(p.text);
