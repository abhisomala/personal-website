// Extract N evenly spaced PNG frames from a recording so motion can be reviewed as stills.
// usage: node frames.mjs <webm> <outdir> <n>
import { mkdirSync, readdirSync } from 'node:fs';
import { execFileSync, spawnSync } from 'node:child_process';
import { homedir } from 'node:os';
import { basename } from 'node:path';
const [webm, outdir, nArg = '12'] = process.argv.slice(2);
if (!webm || !outdir) { console.error('usage: node frames.mjs <webm> <outdir> <n>'); process.exit(2); }
const n = Math.max(1, Number(nArg));
const root = `${homedir()}/.cache/ms-playwright`;
const ffmpeg = readdirSync(root).filter((d) => d.startsWith('ffmpeg-')).map((d) => `${root}/${d}/ffmpeg-linux`)[0];
mkdirSync(outdir, { recursive: true });
// duration: ffmpeg prints it on stderr when given only an input
const probe = spawnSync(ffmpeg, ['-hide_banner', '-i', webm], { encoding: 'utf8' }).stderr;
const m = /Duration: (\d+):(\d+):([\d.]+)/.exec(probe);
let dur = m ? Number(m[1]) * 3600 + Number(m[2]) * 60 + Number(m[3]) : 0;
if (!dur) { // fall back to decoding to null and reading the final time stamp
  const r = spawnSync(ffmpeg, ['-hide_banner', '-i', webm, '-f', 'null', '-'], { encoding: 'utf8' }).stderr;
  const t = [...r.matchAll(/time=(\d+):(\d+):([\d.]+)/g)].pop();
  dur = t ? Number(t[1]) * 3600 + Number(t[2]) * 60 + Number(t[3]) : 0;
}
if (!dur) { console.error('could not determine duration'); process.exit(1); }
const stem = basename(webm).replace(/\.webm$/, '');
for (let i = 0; i < n; i++) {
  const t = n === 1 ? dur / 2 : (i * (dur - 0.05)) / (n - 1);
  execFileSync(ffmpeg, ['-y', '-loglevel', 'error', '-ss', t.toFixed(3), '-i', webm, '-frames:v', '1', `${outdir}/${stem}-${String(i + 1).padStart(2, '0')}-t${t.toFixed(1)}s.png`]);
}
console.log(`${n} frames over ${dur.toFixed(1)}s -> ${outdir}`);
