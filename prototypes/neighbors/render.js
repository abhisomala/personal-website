// Pure HTML builders, shared by the browser and prerender.mjs. Facts come only from content.js.
import * as C from '../shared/content.js';
import { GROUPS } from '../nearest/corpus.js';
import { BY_ID, bridges, heroNeighbors, fmt } from './graph.js';

const esc = (s) => String(s).replace(/(\w)'/g, '$1’').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

const poly = (n, r, inner = r, turn = 0) =>
  Array.from({ length: n }, (_, k) => {
    const a = (k * 2 * Math.PI) / n - Math.PI / 2 + turn;
    const rad = k % 2 ? inner : r;
    return `${(Math.cos(a) * rad).toFixed(2)},${(Math.sin(a) * rad).toFixed(2)}`;
  }).join(' ');
const SHAPES = {
  circle: '<circle r="4"/>',
  hex: `<polygon points="${poly(6, 4.6)}"/>`,
  triangle: '<polygon points="0,-4.8 4.4,3.3 -4.4,3.3"/>',
  'tri-down': '<polygon points="0,4.8 4.4,-3.3 -4.4,-3.3"/>',
  square: '<rect x="-3.6" y="-3.6" width="7.2" height="7.2"/>',
  diamond: '<polygon points="0,-4.8 4.8,0 0,4.8 -4.8,0"/>',
};
export const mark = (g) =>
  `<svg class="mark" viewBox="-5 -5 10 10" aria-hidden="true" fill="${GROUPS[g].color}">${SHAPES[GROUPS[g].mark]}</svg>`;

// A footnote-style marker: the neighbor's mark, name and cosine score. Weak links say so.
const nb = (from, n) => {
  const w = BY_ID[n.to];
  const weak = n.strength === 'distant' ? ' <span class="weak">distant</span>' : '';
  return `<a class="nb" href="#work-${n.to}" aria-label="${esc(`Nearest to ${from}: ${w.name}, score ${fmt(n.score)}, ${n.strength}`)}">${mark(w.g)}<span class="nb-name">${esc(w.name)}</span> <span class="score">${fmt(n.score)}</span>${weak}</a>`;
};

// "Mar 2026–Jun 2026" prints as "Mar–Jun 2026"
const span = (d = '') => d.replace(/^(\w{3}) (\d{4})–(\w{3}) \2$/, '$1–$3 $2');

export function masthead() {
  const P = C.person;
  return `<header class="masthead">
<div class="who"><a class="name" href="#top">${esc(P.name)}</a><p class="role">ML researcher, Cornell ORIE · Founding engineer</p></div>
<nav aria-label="Sections"><a href="#work">Work</a><a href="#experience">Experience</a><a href="#contact">Contact</a></nav>
</header>`;
}

function hero(P) {
  const n = heroNeighbors(P, 1)[0];
  return `<section class="hero" aria-label="Introduction">
<h1><span class="line">${esc(C.person.line)}</span><span class="tail">&#8288;${nb('the line above', n)}</span></h1>
</section>`;
}

function works(P) {
  const rows = C.projects.map((p, i) => {
    const top = bridges(p.id, P, 1)[0];
    return `<li class="work" id="work-${p.id}">
<span class="no">${String(i + 1).padStart(2, '0')}</span>
<div class="work-main"><h3>${esc(p.name)}</h3><p class="deck">${esc(C.copy.projects[p.id].short)}</p></div>
<div class="work-side">${p.dates && !p.tag.includes(p.dates) ? `<p class="meta">${esc(span(p.dates))}</p>` : ''}<p class="meta tag">${esc(p.tag)}</p>${nb(p.name, top)}</div>
</li>`;
  });
  return `<section id="work" aria-labelledby="h-work">
<h2 class="label" id="h-work"><span>Work</span><span class="key">Nearest neighbor, cosine</span></h2>
<ol class="works">${rows.join('\n')}</ol>
</section>`;
}

const row = (P, id, { dates, current, role, org, line }) => {
  const top = bridges(id, P, 1)[0];
  return `<li class="role-row" id="work-${id}">
<p class="meta when">${current ? '<span class="now">Now</span>' : ''}<span>${esc(span(dates))}</span></p>
<div><h3>${esc(org)}</h3><p class="title">${esc(role)}</p><p class="said">${esc(line)}</p></div>
<div class="near">${nb(org, top)}</div>
</li>`;
};

function experience(P) {
  const jobs = C.experience.map((x) =>
    row(P, x.id, { ...x, org: x.org, line: C.copy.experience[x.id].short.replace(/^Founding engineer\. /, '') })
  );
  const civic = C.leadership.map((l) =>
    row(P, l.id, { dates: l.dates, role: l.role, org: l.name.replace(/ \(.*\)$/, ''), line: C.copy.leadership[l.id].short })
  );
  const e = C.education[0];
  return `<section id="experience" aria-labelledby="h-exp">
<h2 class="label" id="h-exp"><span>Experience</span></h2>
<ol class="ledger">${jobs.join('\n')}</ol>
<h2 class="label sub"><span>Public impact</span></h2>
<ol class="ledger">${civic.join('\n')}</ol>
<h2 class="label sub"><span>Education</span></h2>
<div class="role-row">
<p class="meta when"><span>${esc(e.graduation)}</span></p>
<div><h3>${esc(e.school)}</h3><p class="title">${esc(e.degree)}</p><p class="said">${esc(C.copy.person.education)}</p></div>
</div>
</section>`;
}

function recognition() {
  const A = C.copy.awards;
  const big = [
    ['$1.7M+', A['stem-c'].line],
    ['Top 3', A.gdg.line],
    ['2023', A['congressional-app-challenge'].line],
  ];
  const rest = C.awards.filter((a) => !['stem-c', 'gdg', 'congressional-app-challenge'].includes(a.id));
  return `<section id="recognition" aria-labelledby="h-rec">
<h2 class="label" id="h-rec"><span>Recognition</span></h2>
<ul class="figures">${big.map(([n, s]) => `<li><p class="numeral">${n}</p><p class="source">${esc(s)}</p></li>`).join('\n')}</ul>
<ul class="also">${rest.map((a) => `<li>${esc(a.name)}</li>`).join('')}</ul>
</section>`;
}

function contact() {
  const c = C.contact;
  const resume = c.resumeReady
    ? `<a href="${esc(c.resume)}">Résumé (PDF)</a>`
    : `<span class="quiet">Résumé: PDF not posted yet</span><button type="button" class="print" hidden>Print this page</button>`;
  return `<section id="contact" aria-labelledby="h-contact">
<h2 class="label" id="h-contact"><span>Contact</span></h2>
<p class="email"><a href="mailto:${c.email}">${c.email.replace('@', '<wbr>@')}</a></p>
<p class="links"><a href="${c.github}">GitHub ↗</a><a href="${c.linkedin}">LinkedIn ↗</a>${resume}</p>
<p class="colophon">Set in Bricolage Grotesque, Newsreader and Geist Mono. Every score on this page is computed from the sentence vectors. <a href="${c.source}">Source ↗</a></p>
</section>`;
}

export const page = (P) =>
  [masthead(), `<main id="reading">`, hero(P), works(P), experience(P), recognition(), contact(), `</main>`].join('\n');

export const caption = (P) =>
  `<b>Fig. 1</b> ${P.length} sentences from this site, placed by similarity (all-MiniLM-L6-v2, UMAP). The ringed point is my opening line, with hairlines to its five nearest work sentences. Each work links to its 3 nearest works. A link’s score is the cosine of its most similar pair of sentences. Job titles, code links and team lines are excluded. Unlabeled marks are sentences about me, my skills, awards and contact details.`;
