// Writes render.js output into index.html. Rerun after content.js or embeddings change: node prerender.mjs
import { readFile, writeFile } from 'node:fs/promises';
import { createEngine } from './engine.js';
import { page, caption, stage, figcap } from './render.js';

const at = (p) => new URL(p, import.meta.url);
globalThis.fetch = async (u) => {
  const body = await readFile(at(u), 'utf8');
  return { ok: true, json: async () => JSON.parse(body) };
};
const { P } = await createEngine();
let html = await readFile(at('index.html'), 'utf8');
for (const [tag, out] of [['pre', `<div id="page">\n${page(P)}\n</div>`], ['cap', caption(P)], ['stg', stage(P)], ['fcp', figcap(P)]])
  html = html.replace(new RegExp(`<!--${tag}-->[\\s\\S]*<!--/${tag}-->`), () => `<!--${tag}-->${out}<!--/${tag}-->`);
await writeFile(at('index.html'), html);
console.log(`prerendered from ${P.length} sentences`);
