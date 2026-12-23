// The 12 works and the real links between their sentences. Every score comes from the vectors passed in.
import { dot } from './engine.js';

export const WORKS = [
  { id: 'opensight', g: 'opensight', name: 'OpenSight' },
  { id: 'serenade', g: 'serenade', name: 'Seren[ad]e' },
  { id: 'wildfire', g: 'wildfire', name: 'Wildfire' },
  { id: 'algae', g: 'algae', name: 'Algae Bloom' },
  { id: 'comsail', g: 'work', name: 'CoMSAIL Lab' },
  { id: 'stealth-edtech', g: 'work', name: 'Stealth EdTech' },
  { id: 'rebase', g: 'work', name: 'Rebase Labs' },
  { id: 'armada', g: 'work', name: 'Armada' },
  { id: 'vt-nlp', g: 'work', name: 'VT NLP Lab' },
  { id: 'nomic', g: 'work', name: 'Nomic AI' },
  { id: 'stem-c', g: 'impact', name: 'STEM+C Grant' },
  { id: 'vsas', g: 'impact', name: 'VSAS' },
];
export const BY_ID = Object.fromEntries(WORKS.map((w) => [w.id, w]));
export const HERO_ID = 'copy.person.line';

// Job titles, code links and team lines cannot create links.
export const members = (id, P) =>
  P.filter((p) => p.id.startsWith(`${id}.`) && !/\.(role|earlier|code|team)$/.test(p.id));

export const strength = (s) => (s >= 0.45 ? 'close' : s >= 0.35 ? 'related' : 'distant');
export const fmt = (s) => s.toFixed(2).replace(/^0/, '');

// Top k works by their single most similar pair of sentences: [{ to, score, strength, a, b }]
export function bridges(id, P, k = 3) {
  const mine = members(id, P);
  return WORKS.filter((w) => w.id !== id)
    .map((w) => {
      let best = { to: w.id, score: -1 };
      for (const a of mine)
        for (const b of members(w.id, P)) {
          const score = dot(a.v, b.v);
          if (score > best.score) best = { to: w.id, score, a, b };
        }
      best.strength = strength(best.score);
      return best;
    })
    .sort((x, y) => y.score - x.score)
    .slice(0, k);
}

// The k work sentences nearest the line at the top of the page: [{ to, score, strength, b }]
export function heroNeighbors(P, k = 5) {
  const hero = P.find((p) => p.id === HERO_ID);
  return WORKS.flatMap((w) => members(w.id, P).map((b) => ({ to: w.id, b, score: dot(hero.v, b.v) })))
    .sort((x, y) => y.score - x.score)
    .slice(0, k)
    .map((n) => ({ ...n, strength: strength(n.score) }));
}

// The k works nearest the opening line, each by its best sentence: [{ to, b, score, strength }]
export function heroWorks(P, k = 5) {
  const seen = new Set();
  return heroNeighbors(P, P.length).filter((n) => !seen.has(n.to) && seen.add(n.to)).slice(0, k);
}
