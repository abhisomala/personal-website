# Nearest Neighbors V7 verification harness (V6 harness + V7 scripts)

Node scripts on `playwright-core` + the Chromium in `~/.cache/ms-playwright`. No build step. Run from this folder (`npm i` already done).
Every script prints a compact result, exits non-zero on failure and takes `--json` for machine output. Point any of them at the
V5 baseline with `BASE=http://localhost:8742 node <script>`. V6 is the default (`http://localhost:8741`). Where the baseline has no
dark mode (`data-theme="dark"` unsupported) the scripts skip dark and print a `NOTE`. Most take `--theme light|dark` to run one theme.

| script | what it checks | pass bar |
|---|---|---|
| `audit.mjs` | both themes x 320, 360, 390, 412, 768, 1024, 1440, landscape 844x390, 200% zoom (640x400 at dsf 2) x rest, search (typed), neighbourhood, case, experience. Horizontal overflow, visible text under 14px, unintended overlaps (>4px2) among labels and chrome, clipping outside the viewport, page errors | zero failing states (about 3 min) |
| `contrast.mjs` | WCAG contrast of every visible text node, both themes, desktop and phone, states rest, case, search, experience. Resolves colours via canvas, composites over stage gradient, glass and opaque paper. Exemptions (decorative `.terr`, disabled, intentionally dimmed marks) listed separately | none under 4.5:1 (3:1 large) |
| `q30.mjs` | 30 fresh keyword queries through the real UI (`/`, type). Expected work(s) in top 3, keystroke to `#s-list` mutation latency | >= 90% and p95 < 10 ms |
| `interrupt.mjs` | 30 interruption tests per theme (28 desktop, 2 phone), then asserts a clean settled state. `--only N` runs one test | 30/30 per theme |
| `perf.mjs` | rAF frame times with CPU x4 throttling (`THROTTLE=n` to change): hover sweep, 6 case open/close cycles, 2 s typing. Software GL, so compare V5 vs V6 only | p95 toward 33 ms |
| `flows.mjs` | cold loads of `URLS` (edit the list at the top when search or neighbourhood URLs ship), history back/forward, reload, appearance persistence and precedence (`nn-theme`), no theme flash at DOMContentLoaded and first rAF | zero failures |
| `targets.mjs` | 44px hit areas on a coarse pointer (390x844, 320x640) by `elementFromPoint` probing, so `::after` slop counts | none under 44px |
| `rec.mjs <outdir> <desktop\|phone> <light\|dark>` | CDP screencast of a scripted tour into `<kind>-<theme>.webm` plus named stills in `<outdir>/stills` | n/a |
| `frames.mjs <webm> <outdir> <n>` | N evenly spaced PNGs from a recording | n/a |

Shared: `lib.mjs` (launcher, `open()`), `util.mjs` (sizes, state driver `enter()`, helpers). `shot.mjs` is a quick dark screenshot.

Notes. The audit exempts: statement x its own labels, labels under the search drop, the sheet grabber over the sheet header,
`#stage` content past the viewport when `#stage` clips (overflow hidden/clip), field marks the search has dimmed below opacity .5. Timings are on one noisy machine, so rerun a
borderline number once before acting. All checks use real input events.

## V7 additions

Copied from `../../neighbors-v6/harness` (shares its `node_modules` by symlink). `lib.mjs` `open()` now takes `{ base }` so one
process can drive two servers. Servers: V7 `http://localhost:8741` (default), V6 baseline `:8743`, V5 `:8742` (`BASE=...`). All V6
scripts above still work unchanged. New scripts, same conventions (`--json`, `--theme`, non-zero exit on failure):

| script | what it checks | pass bar |
|---|---|---|
| `feedback.mjs [--no4x] [--only name]` | input-to-first-visual-change latency for 26 controls (nav links, Explore incl. keyboard `/`, theme toggle, zoom, home pill, field labels, Open case study, search row/Words/Meaning/Clear/Esc, case Close/Copy link/Follow, phone dock link/Explore/chip/theme/label/Close/Copy). Real CDP input, capture-phase `performance.now()` at dispatch, rAF poll of computed style plus a canvas readback diff for field targets. Runs 1x CPU and then 4x (4x informational). Method details in the file header | every control <= 100 ms at 1x; a control with no visible change in 800 ms fails. "Words" is already selected, so no change is expected and it is excluded (printed `n/a`) |
| `legibility.mjs [--sizes] [--states]` | real rendered contrast of every visible label (`.wl .xl .chip`) at 320/390/768/1440, both themes, rest/neighbourhood/search, from paired screenshots at DPR 2 (text fill hidden in the second). Ring-background contrast, local p10 under glyphs, geometry fraction in the box. Method and limits in the header | none under 4.5:1 (3:1 at >= 20px); worst 10 listed |
| `collisions.mjs [--full]` | label text box vs controls and label vs label, states rest, search, neighbourhood, case, experience, hover a label, selected work with the Open case study pill. Default viewports 320, 390, 768, 1440, landscape 844x390; `--full` = all nine | zero overlaps over 2 px2 |
| `touch44.mjs` | PRIMARY targets only on a coarse pointer at 320x640, 360x740, 390x844 (hit-test probing like `targets.mjs`); a primary control that is never measurable at a size also fails | none under 44 px short side |
| `compare.mjs` | `BASE_A=... BASE_B=... node compare.mjs [--runs 3] [--force]`: perf.mjs scenarios for both servers in the same process, alternating A,B,A,B,A,B at CPU x4, median of per-run p95. Quiet check refuses to run if `os.loadavg()[0] > 2` | B p95 <= 33 ms per scenario (frames are quantised to 16.7 ms ticks, so two frames = 33.4 passes) |
| `rec.mjs` | V6 tour plus: hover an evidence row (`#layer .auc`), hover a sentence of the case text, theme toggle mid case (and back), Follow, search + Enter. Stills have stable slot names (`desktop-light-05-evidence-hover.png`) | n/a |
| `tour.mjs <outdir> [--base URL] [--kinds desktop,phone] [--themes light,dark]` | runs `rec.mjs` for every kind x theme against any BASE into one folder, for before/after. Pair stills by file name | n/a |

Run them one at a time: they time real frames and the machine is shared. Numbers from one noisy machine, software GL.
