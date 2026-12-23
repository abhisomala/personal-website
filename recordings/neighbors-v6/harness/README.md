# Nearest Neighbors V6 verification harness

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
