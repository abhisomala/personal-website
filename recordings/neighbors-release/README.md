# Nearest Neighbors, release candidate

Rollback checkpoints: tags `v8-baseline` (f3c439b, before this pass), `v7-baseline`, `v6-baseline`. The homepage that was in production before this pass is kept at `prototypes/archive/previous-home/` (noindex) and in git history.

## What this pass changed
- **Typography.** Map labels +1 to +2 px (desktop work 16, project 20, nearest 17, target 20. Phone work 15, project 18, nearest 16, target 17). Navigation 15 px (14 px under 360 px wide so four links still fit). Pipeline descriptions, figure captions and the AUC note 16 px. Axis notes and the Fig. 1 caption and "nearest" line 15 px. Headline tracking -0.022em to -0.012em, width 93% to 95%, line height .98 to 1. Case-study body unchanged.
- **Wildfire hit area.** A primary label that a close neighbour cuts short now takes the lost slop from the side with free room (it was 39 to 41 px at 320 wide in the case state). The same rule now covers the phone case sheet.
- **Search deep link race.** `#search?q=...` asked the field for a ring before the first layout had placed any mark, and threw. It now waits for the positions (up to 2 s). The error was also in V7. It showed up on a fast server, which is what Vercel's CDN is.
- **Production homepage.** `vercel.json` serves `/` and `/index.html` from `prototypes/neighbors/index.html`. The robots `noindex` is removed from that page only (the other prototypes and the archived homepage keep theirs). Canonical and Open Graph tags added (no `og:image`: no image asset exists). Asset paths in the page are absolute so it works from `/`, and the embeddings are fetched relative to the module, not the document. `.vercelignore` keeps `recordings/` and `.claude/` out of the deploy.
- **Micro-interactions.** Hover, press, glass search, connection-line timing, evidence highlighting and case transitions were reviewed (V8 measurements below, same code) and left as they are: no defect found that a change would clearly improve. The only motion-adjacent fix is the deep-link race above.

## Verification (production mirror: the repo root served with the same rewrite, page at `/`; both themes)
| Check | Result |
|---|---|
| Overlap, clipping, overflow, text under 14 px (90 states, 320 to 1440, landscape, 200% zoom) | 0 failing |
| Label placement rule (130 labels) | 0 violations |
| Label and control collisions (70 states, 404 labels) | 0 |
| Primary touch targets under 44 px | 0 of 49 |
| Text contrast (AA) | 0 of 892 failing |
| Interruption tests | 30/30 light, 30/30 dark |
| Keyword top-3 relevance | 100%. Latency p95 8.2 ms on a loaded machine (bar 10 ms) |
| Cold URLs, history, theme persistence, no flash | 0 failures |
| Pointer-down to first visual change, 26 controls | 0 over 100 ms (p95 48 ms, max 95 ms) |
| `/`, `/#work-opensight`, `/#near-opensight`, `/#experience`, `/#search?q=latency&m=meaning` | load, 0 failed requests, 0 page errors, title and state restored |
| Metadata on `/` | title, description, canonical, og:title/description/type/url, no robots tag |
| Résumé, Contact | see limits |

## Limits and release blockers
- **No résumé PDF exists.** `content.js` has `resume: null`. The Résumé panel says "A PDF is not posted yet. This page prints as a one-page résumé, or email me and I'll send one" and offers Print and an email link. The previous homepage had no PDF either. Decision needed: supply a PDF (set `resume` and `resumeReady`) or ship as is.
- **Phone naming.** With the larger labels OpenSight is no longer named at rest at 390 wide (5 groups named, V8 had 6). It stays reachable from the dock, Work list and search.
- **Frame time** is unchanged from V8 and the 33 ms target is not met on this software-GL harness. No real device was available.
- **Not verified on real hardware:** iOS keyboard and safe areas, Web Share, reduced-transparency, real touch.
- **The preview is behind Vercel's login** (the project's default preview protection). I verified the same files through a local production mirror and confirmed the deployment is Ready with target preview. I did not fetch the preview over the network because the CLI's authenticated fetch creates a protection-bypass secret on the project, which is a project setting I did not change.
- **After promotion, `main` still holds the old homepage.** The deployment can be promoted as is, but the next push to `main` would redeploy the old site unless PR #7 is merged first.
