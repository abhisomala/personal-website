// Pure HTML builders, shared by the browser and prerender.mjs. Facts come only from content.js.
import * as C from '../shared/content.js';
import { GROUPS } from '../nearest/corpus.js';
import { BY_ID, HERO_ID, bridges, heroNeighbors, heroWorks, fmt, strength } from './graph.js';
import { proof } from './proofs.js';
import { LEVELS } from './contours.js';

export const esc = (s) => String(s).replace(/(\w)'/g, '$1’').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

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
  `<svg class="mark" viewBox="-5 -5 10 10" aria-hidden="true" style="fill:var(--mk-${g})">${SHAPES[GROUPS[g].mark]}</svg>`;

// A footnote-style marker: the neighbor's mark, name and cosine score.
// `from` is the work the link starts at (null for the opening line). `n` is a bridge.
export const nb = (from, n, label = BY_ID[from]?.name ?? 'the line above') => {
  const w = BY_ID[n.to];
  return `<a class="nb" href="#work-${n.to}" data-follow data-from="${from ?? ''}" data-to="${n.to}" data-a="${n.a?.id ?? HERO_ID}" data-b="${n.b.id}" data-score="${fmt(n.score)}" aria-label="${esc(`Nearest to ${label}: ${w.name}, score ${fmt(n.score)}, ${n.strength}`)}">${mark(w.g)}<span class="nb-name">${esc(w.name)}</span> <span class="score">${fmt(n.score)}</span></a>`;
};
const title = (id, name) => `<a href="#work-${id}" data-open="${id}">${esc(name)}</a>`;

// "Mar 2026–Jun 2026" prints as "Mar–Jun 2026"
export const span = (d = '') => d.replace(/^(\w{3}) (\d{4})–(\w{3}) \2$/, '$1–$3 $2').replace('–', '\u2009–\u2009');

const find = `<button type="button" class="find" hidden aria-haspopup="dialog" aria-keyshortcuts="/"><svg viewBox="0 0 14 14" aria-hidden="true"><circle cx="6" cy="6" r="4.4"/><path d="M9.4 9.4 13 13"/></svg><span>Search</span><kbd aria-hidden="true">/</kbd></button>`;

export function masthead() {
  const P = C.person;
  return `<header class="masthead">
<div class="who"><a class="name" href="#top">${esc(P.name)}</a><p class="role">${esc(C.copy.person.short.replace(/\.$/, ''))}</p></div>
<nav aria-label="Sections"><a href="#work">Work</a><a href="#experience">Experience</a><a href="#contact">Résumé and contact</a>${find}</nav>
</header>`;
}

function hero(P) {
  const n = heroNeighbors(P, 1)[0];
  return `<section class="hero" aria-label="Introduction">
<h1><span class="line">${esc(C.person.line)}</span><span class="tail">&#8288;${nb(null, n)}</span></h1>
</section>`;
}

// The three algae numbers never appear apart.
const aucLines = () =>
  `<dl class="meta auc3" aria-label="ROC-AUC"><div><dt>inflated</dt><dd>0.761</dd></div><div><dt>unseen states</dt><dd>0.512</dd></div><div><dt>cross-state</dt><dd>0.58–0.64</dd></div></dl>`;

function works(P) {
  const rows = C.projects.map((p, i) => {
    const top = bridges(p.id, P, 1)[0];
    return `<li class="work" id="work-${p.id}">
<span class="no">${String(i + 1).padStart(2, '0')}</span>
<div class="work-main"><h3>${title(p.id, p.name)}</h3><p class="deck">${esc(C.copy.projects[p.id].short)}</p></div>
<div class="work-side">${p.dates && !p.tag.includes(p.dates) ? `<p class="meta">${esc(span(p.dates))}</p>` : ''}${p.id === 'algae' ? aucLines() : `<p class="meta tag">${esc(p.tag)}</p>`}${nb(p.id, top)}</div>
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
<div><h3>${title(id, org)}</h3><p class="title">${esc(role)}</p><p class="said">${esc(line)}</p></div>
<div class="near">${nb(id, top)}</div>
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
    : `<span class="quiet">Résumé: PDF not posted yet</span><button type="button" class="print" hidden>Print a one-page résumé</button>`;
  return `<section id="contact" aria-labelledby="h-contact">
<h2 class="label" id="h-contact"><span>Contact</span></h2>
<p class="email"><a href="mailto:${c.email}">${c.email.replace('@', '<wbr>@')}</a></p>
<p class="copy-note" id="copy-note" aria-live="polite" hidden><span>Press the address to copy it</span></p>
<p class="links"><a href="mailto:${c.email}">Write ↗</a><a href="${c.github}">GitHub ↗</a><a href="${c.linkedin}">LinkedIn ↗</a>${resume}</p>
<p class="colophon">Set in Bricolage Grotesque, Newsreader and Geist Mono. Every score on this page is computed from the sentence vectors. <a href="${c.source}">Source ↗</a></p>
</section>`;
}

export const page = (P) =>
  [masthead(), `<main id="reading">`, hero(P), works(P), experience(P), recognition(), contact(), `</main>`].join('\n');

export const caption = (P) =>
  `<b>Fig. 1</b> ${P.length} sentences from this site, placed by similarity (all-MiniLM-L6-v2, UMAP). The ringed point is my opening line, with hairlines to its five nearest work sentences. Each work links to its 3 nearest works. A link’s score is the cosine of its most similar pair of sentences. Job titles, code links and team lines are excluded. Only one sentence per work is named. The other marks are its remaining sentences and my skills, awards and contact details.`;

// ---------- the field's own text: masthead, opening line, nav pill, phone dock ----------

const NAV = [['Work', '#work'], ['Experience', '#experience'], ['Résumé', '#resume'], ['Contact', '#contact']];
const navLinks = () => NAV.map(([t, h]) => `<a href="${h}" data-t="${t}">${t}</a>`).join('');
const lens = '<svg viewBox="0 0 14 14" aria-hidden="true"><circle cx="6" cy="6" r="4.4"/><path d="M9.4 9.4 13 13"/></svg>';

export function stage(P) {
  const near = heroWorks(P, 5);
  const link = (n) => `<a href="#work-${n.to}">${esc(BY_ID[n.to].name)} <span class="score">${fmt(n.score)}</span></a>`;
  return `<header class="bar"><a class="name" href="#top">${esc(C.person.name)}</a><p class="role">${esc(C.copy.person.short.replace(/\.$/, ''))}</p></header>
<nav class="pill" aria-label="Sections"><span class="ul" aria-hidden="true"></span>${navLinks()}<span class="theme-host" role="presentation"></span></nav>
<button type="button" class="find explore" disabled aria-keyshortcuts="/ Meta+K Control+K" aria-haspopup="dialog">${lens}<span class="explore-label">Explore my work</span><kbd aria-hidden="true">/</kbd></button>
<span class="theme-host theme-host--phone" role="presentation"></span>
<div class="statement" id="statement"><p class="eyebrow" aria-hidden="true">Opening line, measured against my work</p><p class="line" aria-hidden="true">${esc(C.person.line)}</p><nav class="nearest" aria-label="Nearest work to my opening line"><span>nearest:</span> ${near.slice(0, 3).map(link).join(' <i aria-hidden="true">·</i> ')}</nav></div>
<aside class="dock" aria-label="Nearest to my opening line"><span class="grip" aria-hidden="true"></span><p class="dock-h">Nearest to my opening line</p><div class="chips">${near.slice(0, 3).map(link).join('')}</div><nav class="dock-nav" aria-label="Sections">${navLinks()}<button type="button" class="find dock-find explore" disabled aria-keyshortcuts="/" aria-label="Explore my work">${lens}<span class="explore-label">Explore my work</span></button></nav></aside>`;
}

export const figcap = (P) => {
  const [lo, hi] = [LEVELS[0], LEVELS.at(-1)];
  const step = +(LEVELS[1] - lo).toFixed(2);
  return `<b>Fig. 1</b> ${P.length} sentences from this site, placed by similarity (all-MiniLM-L6-v2, UMAP). Rings are cosine similarity to my opening line, ${fmt(lo)} to ${fmt(hi)} in steps of ${fmt(step)}. The closest sentence scores ${fmt(heroNeighbors(P, 1)[0].score)}.`;
};

// ---------- reading view ----------

const orgName = (l) => l.name.replace(/ \(.*\)$/, '');

// Everything a work's page says, each sentence tagged with its corpus id so links can land on it.
function record(id) {
  const p = C.projects.find((x) => x.id === id);
  if (p) {
    const cp = C.copy.projects[id] ?? {};
    const status = p.status ?? cp.status;
    return {
      kicker: [p.tier, p.id === 'algae' ? null : p.tag, p.dates && !p.tag.includes(p.dates) ? span(p.dates) : null],
      title: p.name,
      deck: [`${id}.oneLine`, p.oneLine],
      why: p.why && [`${id}.why`, p.why],
      pipeline: p.pipeline && [`${id}.pipeline`, `${p.name} pipeline: ${p.pipeline.join(', ')}.`],
      facts: p.facts.map((s, i) => [`${id}.fact.${i}`, s]),
      notes: [p.feature && [`${id}.feature`, p.feature], status && [`${id}.status`, status], cp.team && [`${id}.team`, cp.team]],
      stack: p.stack,
      links: [p.links?.repo && ['Code', p.links.repo], p.links?.demo && ['Demo video', p.links.demo]],
    };
  }
  const x = C.experience.find((e) => e.id === id);
  if (x) {
    const list = (x.bullets?.length ? x.bullets : [x.text]).map((s, i) => [x.bullets?.length ? `${id}.bullet.${i}` : `${id}.text`, s]);
    return {
      kicker: [span(x.dates), x.location, x.current ? 'Now' : null],
      title: x.org,
      deck: [null, x.orgNote ? `${x.role}. ${x.orgNote}.` : `${x.role}.`],
      why: [null, C.copy.experience[id].line],
      facts: list,
      earlier: x.earlier && {
        head: `Earlier: ${x.earlier.role}, ${span(x.earlier.dates)}`,
        facts: (x.earlierBullets ?? []).map((s, i) => [`${id}.earlierBullet.${i}`, s]),
      },
      notes: [id === 'stealth-edtech' && [null, C.copy.site.status.stealth], x.note && [null, x.note]],
    };
  }
  const l = C.leadership.find((e) => e.id === id);
  return {
    kicker: ['Public impact', span(l.dates), l.place],
    title: orgName(l),
    deck: [null, `${l.role}.`],
    why: [null, C.copy.leadership[id].line],
    facts: [[`${id}.text`, l.text], ...(l.bullets ?? []).map((s, i) => [`${id}.bullet.${i}`, s])],
    notes: [],
  };
}

// arrival: { from, anchor, score } when the reader followed a link here
export function reading(id, engine, arrival) {
  const r = record(id);
  const near = bridges(id, engine.P);
  // The line you came from, set under the line you landed on so that it never moves it.
  const came = (tag) => {
    const { from, a, score, query } = arrival;
    const said = query ?? engine.P.find((p) => p.id === a)?.text;
    if (!said) return '';
    const name = query !== undefined ? 'Your search' : from ? BY_ID[from].name : 'My opening line';
    const cos = score ? `<span class="score">· ${score} ${strength(+score)}</span>` : '';
    return `<${tag} class="came" role="note" aria-label="Where you came from">
<p class="came-head"><a href="${from ? `#work-${from}` : '#top'}" data-return>${esc(name)} <span aria-hidden="true">→</span><span class="sr">to</span> ${esc(r.title)}</a>${cos}<button type="button" class="came-x" aria-label="Dismiss this note">×</button></p>
<p class="came-said">${esc(said)}</p>
</${tag}>`;
  };
  const sentence = (pair, tag = 'p', cls = '', body = null) => {
    if (!pair) return '';
    const [sid, text] = pair;
    const landed = sid && sid === arrival?.anchor;
    // A link back to where you came from lives in the note under the line, not in a second marker.
    const out = near.filter((n) => n.a.id === sid && !(landed && n.to === arrival.from));
    const marks = out.map((n) => nb(id, n)).join('');
    return `<${tag} class="${cls}${landed ? ' landed' : ''}"${sid ? ` data-s="${sid}" tabindex="-1"` : ''}>${body ?? `<span class="said-line">${esc(text)}</span>`}${marks ? `<span class="marks"><span class="marks-lab">nearest sentence in</span>${marks}</span>` : ''}</${tag}>${landed ? came(tag === 'li' ? 'li' : 'div') : ''}`;
  };
  const facts = (list) => `<ol class="facts">${list.map((f) => sentence(f, 'li')).join('')}</ol>`;
  const notes = r.notes.filter(Boolean);
  const links = (r.links ?? []).filter(Boolean);
  const here = (n) => engine.P.find((p) => p.id === n.a.id).text;
  return `<header class="work-head">
<p class="kicker">${r.kicker.filter(Boolean).map((k) => `<span>${esc(k)}</span>`).join('')}</p>
<h1 tabindex="-1">${esc(r.title)}</h1>
${sentence(r.deck, 'p', 'lede')}
${sentence(r.why, 'p', 'why')}
</header>
${id === 'opensight' ? sentence(r.pipeline, 'div', 'traced', proof(id, engine)) : `${proof(id, engine)}\n${sentence(r.pipeline, 'p', 'pipe-line')}`}
${facts(r.facts)}
${r.earlier ? `<h2 class="label sub"><span>${esc(r.earlier.head)}</span></h2>${facts(r.earlier.facts)}` : ''}
${notes.length ? `<div class="notes">${notes.map((n) => sentence(n)).join('')}</div>` : ''}
${r.stack ? `<p class="stack">${r.stack.map((s) => `<span>${esc(s)}</span>`).join(' ')}</p>` : ''}
${links.length ? `<p class="links">${links.map(([t, u]) => `<a href="${esc(u)}">${t} ↗</a>`).join('')}</p>` : ''}
<section class="nearest" aria-labelledby="h-near">
<h2 class="label" id="h-near"><span>Nearest work</span><span class="key">The two closest sentences</span></h2>
<ol>${near
    .map((n) => {
      const w = BY_ID[n.to];
      return `<li>
<p class="big"><span class="cos">${fmt(n.score)}</span><span class="word">${n.strength}</span></p>
<div class="pair">
<p class="from" data-here><span class="who-said">${esc(BY_ID[id].name)}</span>${esc(here(n))}</p>
<p class="to"><span class="who-said">${mark(w.g)}${esc(w.name)}</span>${esc(n.b.text)}</p>
<p><a class="follow" href="#work-${n.to}" data-follow data-from="${id}" data-to="${n.to}" data-a="${n.a.id}" data-b="${n.b.id}" data-score="${fmt(n.score)}" aria-label="${esc(`Follow to ${w.name}, score ${fmt(n.score)}, ${n.strength}`)}">Follow to ${esc(w.name)} <span aria-hidden="true">→</span></a></p>
</div>
</li>`;
    })
    .join('')}</ol>
</section>`;
}

// trail: [{ work, score }] oldest first, ending with the current work
export function runhead(trail) {
  const shown = trail.slice(-4);
  const hidden = trail.length - shown.length;
  const crumbs = shown.map((t, i) => {
    const last = i === shown.length - 1;
    const edge = i && t.score ? `<span class="edge"><span class="score">${t.score}</span></span>` : i ? '<span class="edge"></span>' : '';
    const name = last
      ? `<span aria-current="page">${esc(BY_ID[t.work].name)}</span>`
      : `<a href="#work-${t.work}" data-crumb="${shown.length - 1 - i}">${esc(BY_ID[t.work].name)}</a>`;
    return `<li>${edge}${name}</li>`;
  });
  return `<button type="button" class="close" data-close aria-label="Close case study. Escape"><span aria-hidden="true">&times;</span> Close</button>
<ol class="trail" aria-label="Path">${hidden ? '<li>…<span class="edge"></span></li>' : ''}${crumbs.join('')}</ol>`;
}
