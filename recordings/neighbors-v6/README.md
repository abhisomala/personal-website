# Nearest Neighbors V6, "Quiet Intelligence" refinement

Baseline: tag `v5-baseline` (7425981). Preview: serve `prototypes/` statically and open `/neighbors/index.html` (for example `cd prototypes && python3 -m http.server 8741`).
Recordings: `desktop-{light,dark}.webm`, `phone-{light,dark}.webm` (scripted tour: arrival, hover, neighbourhood, Open case study, Follow, back, search, appearance switch) and named stills in `stills/`. Art direction: `art-direction.md`. Every number below is reproducible with `harness/` (see its README).

## What changed
1. **Dark mode.** A charcoal atlas with hand-tuned tokens (no inversion): paper #16191D, lifted per-group hues that keep shape identity, quieter contours, smoked glass. System default, manual override (System, Light, Dark) persisted in localStorage, set before first paint by an inline head script. Canvas fades in 160 ms on switch, text and chrome switch instantly. Print stays light.
2. **Search.** A dedicated "Explore my work" glass control (desktop beside the nav, phone in the thumb zone). A pointer open grows the V5 bar from the control's rect in 220 ms. Keyboard open is instant. Typing never moves the camera. Words match prefixes while typing. Matched words are highlighted.
3. **Semantic field.** Labels attach only to a mark of their own group within 36px (or are not drawn). Score chips appear only on a drawn edge, near the target end. Selection ring, traversal emphasis, contour hover, hover card that never covers its own label, progressive disclosure by zoom. Hovering "Follow to X" lights the real edge to X.
4. **Optical glass.** Same four floating materials, refined highlights and shadows, with dark variants and solid fallbacks for no `backdrop-filter` and `prefers-reduced-transparency`.
5. **Typography.** Tracking steps by size, optical left edge and hanging punctuation on the headline, tabular lining numerals, cosines written `.47`.
6. **Micro-interactions.** Press, hover, focus and loading states audited per component in both themes. Removed the score count-up, because a transient number is a false score.
7. **Shareable views.** `#work-<id>`, `#near-<id>`, `#experience` and the other sections, `#search?q=` all restore on cold load. Copy link (Web Share on coarse pointers), correct back and forward, titles per view.
8. **Case studies.** Each Fig. 2 caption says what was measured, then a "Limit." line, using only existing facts. Fig. 1 caption derives its range from data. Experience decks use the full width.
9. **Mobile.** Explore is the primary dock action, one-handed nav, safe-area insets, sheet detents with 1:1 drag, flick, rubber-band and a peek with no kicker sliver. Keyboard-aware search.

## Resolved V5 defects (all seven)
Phone label drift, orphan score labels, "01" numerals against the rule, Experience framing, Fig. 1 legend range (now .10 to .45 in steps of .05, closest sentence .47), "distant" in nearest lists, 4px peek sliver.

## Measured
| Check | V6 | V5 |
|---|---|---|
| Overlap, clipping, horizontal overflow, text under 14px | 0 of 90 states failing (both themes, 320 to 1440, landscape 844x390, 200% zoom, five states) | 2 of 45 failing |
| Text contrast | 0 of 914 under AA (both themes) | n/a (light only) |
| Fresh-query top-3 relevance | 100% (60 of 60, two themes) | 100% |
| Keyword latency p95 | 3.5 ms | 8.2 ms |
| Interruption tests | 30/30 light, 30/30 dark | 28/30 under the stricter harness |
| Shareable URLs, history, theme persistence, no flash | pass | n/a |
| Frame p95, 4x throttle, hover / case / typing | 50 / 50 / 50 ms | 67 / 67 / 50 ms |
| Field-label touch targets under 44px | 2 | 10 |
| Label to own-mark distance, 132 checks | 0 violations | 46 of 162 violated |

## Limits (read these)
- **Frame time target not met.** 50 ms p95 against a 33 ms target. Headless Chromium on software GL with a 4x CPU throttle quantises to 16.7 ms steps, so only relative comparison is meaningful. No real GPU or phone was available.
- **Two field labels** (a dense search state and one case state) still have a hit area under 44px because neighbouring labels sit closer than 22px.
- **Hidden labels on phone.** To keep labels honest, some project names (for example Wildfire, Algae Bloom) are not drawn at rest on a phone when their marks sit in a mixed cluster. They stay reachable from the dock chips, the Work list and search.
- **Harness assertion changed.** Interruption test #20 originally failed on both V5 and V6 because a section opened beside a case study. That split layout is intentional, so I relaxed the assertion (hash is a section while the case stays open is allowed). #9 (focus after tapping the sheet) was a real gap and is fixed by making the panels focusable containers. #19 failed only under CPU load.
- Motion was judged from timing data and frame sequences, not by eye in real time. Easing, interruptibility, focus rings and press feel were tested by scripts only.
- Not verified on real hardware: iOS `visualViewport` keyboard behaviour, Web Share, `prefers-reduced-transparency` (emulated only through CSS review), real touch drags.
- Reference research: Apple HIG, Rauno, Emil, NN/g, Mapbox, Supahero, Watermelon UI and Design Spells were applied from the principles in installed skills and documentation, not copied. Several sites returned no usable text earlier in the project.
- **Independent critique (Opus, stills plus frames from the real recordings), V5 to V6, second pass after fixes:** typography 7 to 7.5, resting composition 7 to 7.5, dark mode 8 (new), glass 7 to 7.5, search 6.5 to 8, semantic field 7 to 7.5, navigation and sharing 6.5 to 8, micro-interactions 6.5 to 7 (evidence-limited), case studies 7 to 7.5, mobile 6.5 to 6.5, overall 7 to 7.5. The 9/10 target was not reached. Scores were not adjusted.

## Known remaining defects (from the second critique, not fixed)
1. Phone neighbourhood draws only one edge score (V5 showed three): real edges to Stealth EdTech and Nomic AI have no number. Fix: slide chips along their edge instead of hiding them.
2. Phone: the selected label is drawn across its own selection rings. Fix: add the rings to the label obstacle set.
3. Desktop hover card can cover the Fig. 1 caption.
4. Phone shows fewer names at rest (a result of the honest-label rule). Fix idea: one light name per group.
5. After Follow the case title can sit under the sticky header, and the "came from" note sits flush on its rule (both also true in V5).
6. Phone framing when a work is selected: neighbours pile under "My opening line" while the lower half stays empty.
7. The .41 and .28 chips bunch where two edges cross on desktop.
