# Nearest Neighbors v5, "Quiet Intelligence"

Baseline is tag `v4-baseline` (ddee7fe). Preview: serve `prototypes/` statically and open `/neighbors/index.html`.
The stills in this folder use the same states as `../neighbors-v4/`. `desktop.webm` and `phone.webm` are screen-cast recordings.

## What changed
- Glass is used only for the nav pill, search, zoom and home controls and the phone dock. Case studies stay solid. Solid fallbacks exist for no `backdrop-filter` and for `prefers-reduced-transparency`.
- Search is a compact control that grows from the nav. The field stays visible. Typing never moves the camera: matches get a local ring and the rest fade. Edges and the "you" point appear after 250 ms idle. Arrow keys pan only if the mark is off screen. Esc clears, then closes, then restores the exact view. Keyword rows show the matched words, highlighted.
- Resting field shows at most four excerpts, kept clear of labels and chrome.
- Phone: nav and search live in the bottom thumb zone at every level. The sheet drags 1:1 with spring release and one-stop flicks. Follow keeps the detent. The dock turns solid under an open sheet.
- Case studies: 19px body, 62 to 66ch measure, evidence rows with exact readouts on hover and focus, draw-in bars that run once.
- Details: kin ripple on hover (quiet on keyboard focus), score roll-up, press states, search-key press.

## Fixed after the independent critique
- `#stage` was scrollable by 30px when focus moved near its edge. This lifted the phone dock and clipped the name. It is now `overflow: clip`.
- A closed case study's scroll offset leaked into the next case opened. Fixed in `layer.js`.
- The search method note no longer covers result rows. The empty state says "66 of the 82 sentences" instead of implying 66 is the whole map.
- Axis ticks in the Algae figure are centred on their true values.
- Hover readout reads "this sentence's nearest in X" so it is not confused with the project pair score.

## Measured (headless Chromium, software GL)
| Check | Result |
|---|---|
| Overlap, clipping, horizontal overflow, text under 14px | none at 320, 360, 390, 412, 768, 1024, 1440 and at 640x400 (200% zoom) |
| Contrast | AA except decorative territory watermarks and the disabled "fit" button |
| Top-three relevance, 30 fresh queries | 29/30 (97%). Miss: "Y Combinator", the corpus says "YC-backed" |
| Keyword latency | p95 4.2 ms |
| Interruption tests | 30/30 |
| Frame time, 4x CPU throttle, hover sweep p95 | v4 54 to 55 ms, v5 51 to 57 ms. Parity |
| Frame time, case open and close p95 | v4 45 to 47 ms, v5 48 to 50 ms. Parity |

## Honest limits
- Frame times did NOT improve and are well above the 33 ms target. This harness uses swiftshader and a 4x throttle, so it is a relative comparison only. No real GPU or phone was available.
- Independent critique (Opus, from stills plus a motion fact sheet, not recordings): v4 to v5 scored typography 7 to 7.5, composition 7.5 to 8, search 6 to 7.5, navigation 7 to 7.5, micro-interactions 7 to 8, case studies 7 to 7, mobile 6.5 to 6.5, overall 7 to 7.5. Its regressions were fixed afterwards and not re-scored. The 9/10 target was not reached.
- Open items from that critique: phone label drift from marks, orphaned score labels where no edge is drawn, "01" numerals touching the coloured rule, Experience view framing, the Fig. 1 legend range, the "distant" tag inside nearest lists, and a 4px kicker sliver at phone peek.
- Apple HIG, supahero.io and designspells.com returned nothing usable and ui.watermelon.sh does not resolve. Principles came from Emil Kowalski, Rauno and Linear. The Emil, Motion, Ponytail and Superpowers skills were not available, so they were not read.
- Not verified: real iOS `visualViewport` behaviour, `prefers-reduced-transparency` (the browser cannot emulate it), and the motion itself by eye.
