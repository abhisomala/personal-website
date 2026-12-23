# Nearest Neighbors V7, Precision and Delight

Built on V6 (tag `v6-baseline`, 240f798). Same identity, content, semantic field, dark mode, search and shareable URLs. No redesign.
Side by side: V7 `http://localhost:8741/neighbors/index.html`, V6 `:8743`, V5 `:8742` (static servers over `prototypes/`).
Recordings, identical tour and conditions for both: `v7/` and `v6/` hold `desktop-{light,dark}.webm`, `phone-{light,dark}.webm` and `stills/` with the same file names in both folders, so any pair can be opened side by side. Art direction: `art-direction.md`. Harness: `harness/` (README inside).

## Priority 1, readability
- **Label tiers and halos.** Size, weight and tracking per tier (project, work, nearest, target, selected, excerpt), a solid paper core plus a feathered halo per theme, whole-pixel positions at rest, no font transitions.
- **Less geometry under text.** Contour lines are knocked back under every label and score chip. Territory words are quieter and hidden on phone at rest. Edges and marks are never masked.
- **Placement.** Mapbox-style anchor order with memory, hard obstacles first (glass UI, statement, Fig. 1, rings, chips), a label stays tied to a mark of its own group, 12 px and up to 56 px leader only as a fallback.
- **Scores.** Every drawn edge has exactly one score, which slides along its own edge to a free spot, keeps clear of crossings and of other chips. Phone at rest draws only the two edges that the dock chips name, and all five return on zoom or selection.
- **V6 defects.** Phone edge scores, selected label clear of its rings, hover card off the label and Fig. 1, case title below the sticky header after Follow and a padded "came from" note, phone framing in the visible band under the pill, bunching chips, label hit areas to 44 px, OpenSight clipped at the right edge.

## Priority 2, micro-interactions (all interruptible, under 300 ms, transform and opacity, keyboard instant, reduced motion = short fade)
- One press language: scale .97 in 80 ms, release 160 ms ease-out, no overshoot.
- Hovering a label lights its true three nearest works (ring strength from the real cosine).
- Hovering an evidence row or a case sentence rings that sentence's real mark and, where a real neighbour edge exists, draws that edge forward.
- Follow rides a dot along the real edge in clamp(len/1.6, 200, 320) ms (was up to 700).
- Theme switch: only the light changes, positions identical, icon crossfade 120 ms.
- Removed as decoration: ambient ride loop, point wander, contour re-solve at rest, lens and keypress keyframes, theme icon rotation, kin stagger.

## Measured on the final tree (live, both themes unless noted)
| Check | V7 | V6 |
|---|---|---|
| Overlap, clipping, overflow, 14px floor (9 sizes, landscape, 200% zoom, 5 states) | 0 of 90 failing | 0 of 90 |
| Label placement rule (own mark within 36 px, no other group nearer) | 132 labels, 0 violations | 0 of 132 |
| Label vs label and label vs control collisions over 2 px2 (70 states) | 0 | 14 (mostly labels under the search popover, plus landscape setups with no visible project label, measured by the same script) |
| Primary touch targets under 44 px (`targets.mjs`, coarse pointer) | 0 of 49 | 2 of 51 |
| Text contrast (AA) | 0 of 892 failing | 0 of 914 |
| Interruption tests | 30/30 light, 30/30 dark | 30/30 and 30/30 |
| Keyword top-3 relevance on fresh queries | 100% | 100% |
| Keyword latency p95 | 5.6 ms (2.9 ms on a quiet run) | 3.5 ms |
| Shareable URLs, history, theme persistence, no flash | 0 failures | 0 failures |
| Pointer-down to first visual change, 26 controls | 0 failing. 1x p50 15 ms, p95 57 ms, max 89 ms | 1 failing (Follow link 149 ms) |
| Frame p95, 4x CPU throttle, software GL, same run, alternating 3 times: hover / case open and close / typing | 16.8 / 33.4 / 33.4 ms | 50.0 / 50.0 / 33.4 ms |

## Independent critique (Opus, from recordings and stills, run on the build before the last regression pass)
V6 to V7: label readability 6 to 7, typography 7 to 7.5, resting composition 6.5 to 7 (desktop), field truthfulness 7 to 8, dark mode 7.5 to 8, case studies 7 to 8, micro-interactions 6 to 7 (evidence limited), mobile 6 to 5.5, overall 6.5 to 7. Nothing reached 9. It found two regressions, phone framing under the header pill and the hover card covering its label. Both were fixed afterwards and verified by screenshots, but the critic did not re-score the fixed build.

## Honest limits
- **Frame time.** 33.4 ms is the two-frame boundary on this harness, so typing and case open and close sit on the 33 ms target and do not clear it strictly. Hover clears it. Frames are quantised at 16.7 ms on software GL, so these figures compare versions, not real devices. No real GPU or phone was available.
- **Search typing** is no faster than V6.
- **Phone at rest** shows two of the five opening-line edges, by design, to stop scores covering marks. Wildfire and Algae Bloom are not named at 390 wide at rest, because their marks sit in mixed clusters, and are reachable from the dock, Work list and search.
- **Harness gap.** `touch44.mjs` reports the Follow link as "never measurable" at 320x640 and 360x740. The link works (it is hit at 44 px tall once scrolled into the half sheet), the script scrolls it under the map. A rendered-legibility diagnostic (`legibility.mjs`) reports 8 of 208 labels under 4.5:1. The `.41` chip is a sampling artefact of an edge line, the rest are names dimmed on purpose beneath the search popover. The nominal AA check (`contrast.mjs`) passes at 0 of 892.
- **Motion** was judged from frames and measured timings. Easing, interruption feel, press scale and the Follow ride cannot be seen in stills, and I did not watch the recordings in real time.
- Not verified on real hardware: iOS keyboard and safe areas, Web Share, `prefers-reduced-transparency`, real touch.
- The hover card still says "distant" for a low cosine (.26). It is derived from the score, unchanged from V6.
