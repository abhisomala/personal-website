# Nearest Neighbors V8, release candidate

Baseline: tag `v7-baseline` (810b4f1). Same identity, content, layout, semantic accuracy, search, dark mode and navigation. Reuses V7 code (`edgeP`, `bowAt`, `spring.js`); the diff is 9 files, +291/-59 lines.
Preview: V8 `http://localhost:8741/neighbors/index.html`, V7 `:8744`, V6 `:8743`, V5 `:8742` (static servers over `prototypes/`).
Recordings: `v8/` (this round) against `../neighbors-v7/v7/` (same tour, same harness, same file names). Flipbooks (consecutive real-timestamp frames of one interaction): `flipbooks/`. Spec: `art-direction.md`. Harness: `harness/` (adds `flip.mjs`).

## What changed
**Connection lines, one language.** Every highlight is the same stroke, a thin tapering tail and a 2.2 px head, drawn by segment sampling with no blur or glow.
- Edge reveal: the three real bridges draw out with delays 0/45/80 ms, 240 to 360 ms each, and each score appears as its head arrives. First edge pixel at about +33 ms and done by about +330 ms (V7: about +160 and +750 ms).
- Follow: the same head rides the real edge in clamp(len/1.6, 200, 320) ms, then one arrival ripple at the target mark. If the place you left is among the new work's three nearest, that real edge stays drawn and only the other two reveal. If it is not, the travelled edge and its score fade out in 240 ms.
- First visit only (`sessionStorage`): the five opening-line edges draw outward by rank, about 260 ms, and any input snaps them to the end.
- Search: in Meaning mode, hovering a result row emphasises its real query edge and dims the others. A row outside the top three with a real cosine gets a temporary edge.
- Nothing loops. Every animation starts from an action and ends. Keyboard actions and reduced motion land on the final state.

**Typography and case studies.** Tabular lining numerals on scores, AUC and bar values. Section rhythm on a 16/16/24/32/48 scale. AUC figure: 1 px baseline, 1x6 px ticks, labels 8 px under, "chance" in serif italic. Pipeline figure: 9 px nodes, 24 px gap, 2x2 under 1400 px.
**Glass, chips, controls.** Dark glass tokens, chip radius 6 with a ring in the chip's own colour, focus rings that follow each control's shape.
**Mobile.** Arrival: V7 clipped marks on both sides at 390 wide. Now one uniform zoom (0.84 at 390) and a plain shift, so nothing is stretched and nothing is off-screen. One light name per unnamed group where it collides with nothing (groups named at rest at 320/360/390/412, counted by the polish agent before the 320 px gate below: V7 4/5/4/4, V8 5/6/5/4. I did not recount after turning the extra names off under 340 px). Drawer: spring k 380 c 38, 0.00 px overshoot in a CDP flick test (V7 1.00 px), rubber band past full, a 36x5 handle that presses to scaleX 1.2, and a swipe down at scroll-top 0 now hands over to the drag (V7 had none).

## Measured on the final tree (both themes)
| Check | V8 | V7 |
|---|---|---|
| Overlap, clipping, overflow, 14 px floor (90 states) | 0 failing | 0 |
| Label placement rule | 134 labels, 0 violations | 0 of 132 |
| Label and control collisions (70 states) | 0 | 0 |
| Interruption tests | 30/30 light, 30/30 dark | 30/30 each |
| Text contrast (AA) | 0 of 898 failing | 0 of 892 |
| Keyword top-3 relevance | 100% | 100% |
| Keyword latency p95 | 6.6 ms (shared machine under load) | 5.6 ms |
| Cold URLs, history, theme persistence, no flash | 0 failures | 0 |
| Pointer-down to first visual change, 26 controls | 0 failing. 1x p50 15 ms, p95 40 ms, max 82 ms | 0 failing, p95 57 ms |
| Primary touch targets under 44 px | 1 of 51 (see limits) | 0 of 49 |
| Select reveal: first edge pixel, all edges done | +33 ms, +330 ms | +160 ms, +750 ms |
| Chips shown without their edge, across fan, select, reselect x6, Follow | 0 frames | n/a |
| Esc 60 ms after a select | all edges at 0 on the next frame | n/a |

## Limits
- **Frame time is unchanged, and not proven good.** In the same-run comparison V8 equals V7: hover 33.3/33.3, case open and close 49.9/49.9, typing 50.0/49.9 ms (3 alternating runs). That machine was shared with other tools (`droid`, `codex`), and V7 itself read 17/33/33 ms in an earlier quiet run and 33/50/50 later, so the harness resolves only the 16.7 ms frame step and this run cannot show a gain or a loss. The 33 ms target is not met on this software-GL harness. I did not measure on real hardware.
- **Wildfire label hit area is 41 px** (3 px short of 44) on the phone in the case state: a neighbouring label's slop caps it at the midline. V7 measured 0 short. Not fixed.
- **Narrowest phones (under 340 px)** keep the V7 naming ladder, because the extra light names produced a label over a score chip at 320 when OpenSight was selected. Found in review, fixed by turning the extra names off there.
- **Watching in real time was not possible.** I reviewed the recordings as consecutive-frame contact sheets (about 40 to 60 ms apart) and measured timings, not by eye at 60 fps. Easing feel, the exact look of the head in motion and drawer feel are unverified by eye. Phone and dark flipbooks were reviewed for select only. Fan, Follow and search emphasis were checked by scripted frame facts and light-mode flipbooks.
- Not verified on real hardware: iOS keyboard and safe areas, Web Share, reduced-transparency, real touch drags (the drawer test used CDP touch events).
- `touch44.mjs` still reports the Follow link as unmeasurable at 320 and 360 (the harness scrolls it under the map; the link itself is 44 px tall and hit correctly). `legibility.mjs` diagnostic flags a few search-dimmed names and the `.41` chip (an edge line in the sampling band).
- A last collision fix round was cut short by a usage limit, so there was no further independent critique of V8. Scores for V8 are not given.
