// Run the same scripted tour (rec.mjs) against any server and write to a chosen folder, for before/after comparisons.
// usage: node tour.mjs <outdir> [--base http://localhost:8741] [--kinds desktop,phone] [--themes light,dark]
// Equivalent to `BASE=<base> node rec.mjs <outdir> <kind> <theme>` for each kind x theme, run one after another (one browser at a
// time, shared machine). Outputs <outdir>/<kind>-<theme>.webm and <outdir>/stills/<kind>-<theme>-<slot>-<label>.png with the
// same file names for every BASE, so `diff`-style side-by-side is a matter of pairing names.
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { dirname } from 'node:path';
const a = process.argv.slice(2);
const opt = (k, d) => { const i = a.indexOf(`--${k}`); return i >= 0 ? a[i + 1] : d; };
const out = a.find((x, i) => !x.startsWith('--') && !(i > 0 && a[i - 1].startsWith('--')));
if (!out) { console.error('usage: node tour.mjs <outdir> [--base URL] [--kinds desktop,phone] [--themes light,dark]'); process.exit(2); }
const base = opt('base', process.env.BASE || 'http://localhost:8741');
const here = dirname(fileURLToPath(import.meta.url));
let bad = 0;
for (const kind of opt('kinds', 'desktop,phone').split(',')) for (const theme of opt('themes', 'light,dark').split(',')) {
  const r = spawnSync('node', [`${here}/rec.mjs`, out, kind, theme], { env: { ...process.env, BASE: base }, stdio: 'inherit' });
  if (r.status) bad++;
}
process.exit(bad ? 1 : 0);
