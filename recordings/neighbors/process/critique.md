# Nearest Neighbors: critique (independent pass)

Evidence: st-d/st-m sheets, plus my own frames in /tmp/claude-1001/s/814321890911/scratchpad/nn/crit/ (S-dfol.png Follow desktop, S-mfol.png Follow + Back mobile, S-dmisc.png search/scroll/back, S-msheet.png phone map, d-peek.png, d-int1.png click-then-Back interruption).

## Verdict

**Still: strong. In use: good mechanics, but the signature moment isn't there yet.** The index is the best thing on the site. The condensed hero, the inline `◆ VT NLP Lab .47` after the full stop, and the Fig. 1 caption feel authored and unlike anyone else's portfolio. Reading pages (OpenSight pipeline, the Algae Bloom three-number figure) look like real editorial work. Line-holding is accurate: the logged ys equals the landed y on desktop and mobile. Interruption also holds: a Back at 90 ms resolves cleanly.

Three things stand between this and "exceptional":
1. **The Follow transition double-exposes two pages of body text.** At about 60 ms (d-fol1.png), the OpenSight title and pipeline sit as grey ghosts under the full-strength Nomic text. A reader sees muddle when they should see continuity.
2. **The map and the text disagree.** After the Follow, the ring that marks the sentence being read is not where that sentence's edges start, and one edge runs off the plate.
3. **Fig. 1 on the index uses 6 hues and 6 mark shapes, so it reads as a scatter-plot demo.** It competes with the hero instead of serving it.

Delight is close to zero outside the peek. Search fails its own thesis: "accessibility" returns 0 results.

## Ranked fixes (one Sonnet pass)

1. **Follow without the double exposure** (`motion.js` `enter()`):
   - Old ghost: `opacity [1,0]`, 90 ms, `ease-in`. It should be gone before the new text is legible.
   - New blocks: `opacity [0,1]` plus `translateY(4px→0)`, 220 ms, `cubic-bezier(.2,.8,.2,1)`. Delay 80 ms (130 ms when `glide`).
   - Anchor: start at `opacity .4` rather than 0, run 140 ms with no delay. The height the reader was looking at must never go blank.
   - Keep the 90/120 ms reduced-motion path.

2. **Make the map agree with the line** (`figure.js` `draw()` / `light()`):
   - On Nomic AI with `nomic.bullet.1` ringed, the inline chips say Wildfire .48 and VT NLP .43. The drawn edges leave from other Nomic points, and the ring sits apart at about (1272,333) (S-dfol.png end frame).
   - Verify that `ring(scene.focus)` and the edge endpoints use the same projected, spring-updated coordinates.
   - When the focus sentence has inline links, draw those edges from the ring in accent at 1.5 px, and drop the other work edges to 0.6 px hairlines.
   - Signature payoff: the line you are reading and its threads on the map become one object.

3. **Keep edges on the plate** (`figure.js` `camera()`): include both endpoints of every drawn edge in the framing bounds, with 32 px padding. The Follow end frame shows an edge leaving the plate top-right, and it reads as a bug.

4. **Labels need a halo, and the peek must not cover the map** (`figure.js` label draw; `peek.js` `open()`):
   - Before each `fillText`, call `strokeText` with `lineWidth 4`, `strokeStyle var(--paper)` and `lineJoin round`. Edges currently cut through "Nomic AI / .38" (d-int1.png).
   - Clamp the peek's right edge to the reading column's right edge (the first column of `.spread`). Today it lands on Fig. 1 and hides the very edge it previews (d-peek.png).

5. **Quiet Fig. 1 on the index, and tie it to the list** (`figure.js` idle scene; `finish.js` or `app.js` wiring):
   - Idle state: marks outside the hero's five nearest go to `--ink-3` at 35%, and their labels to `--ink-2`.
   - Hovering or focusing a work row (`[data-open]`) calls a new `figure.preview(workId)`. That work's cluster and its 3 edges fade to their hue over 200 ms and fade back on leave.
   - Result: still, one quiet figure with one inked path. In use, the list and the map breathe together.

6. **Search keeps its promise** (`search.js`):
   - Placeholder: "Search my work" until the model is ready. Only then "Search by meaning".
   - On zero keyword hits, make "Search by meaning" the default action so that Enter loads it, and say "Enter to search by meaning (23 MB)".
   - Add a small alias table applied before `engine.keyword`:
     - accessibility / a11y → blind, low-vision, screen reader
     - speed → latency
     - climate → wildfire, algal
     - ML / AI → model
     - money → $1.7M
   - Status text reads "related words".
   - Today the thesis word of the flagship project returns nothing (d-search.png).

7. **Arrival orientation and one delight** (`style.css`, `render.js` `.came`, `follow.js` `swap()`):
   - Add a 20 px paper fade under the sticky runhead: `::after`, `linear-gradient(var(--paper),transparent)`, `pointer-events:none`. Today the landing shows a clipped orphan, "250,000+ monthly active users.", jammed under the rule (3follow-d, 3follow-m).
   - Change the `.came` label to "OpenSight → Nomic AI · .38 related", so the place you arrived at is named beside the line you're reading.
   - Delight: FLIP the clicked chip's `.score` element into the runhead arrow's score with the existing `slide()`, 260 ms. The number you chose becomes the bridge you crossed. One element, real meaning.

8. **Phone map sheet** (`sheet.js`, `style.css` ~l.360):
   - The open sheet leaves a ~10 px clipped sliver of the masthead at the top (m-sheetend.png).
   - Stop the sheet at `top: 56px` (the bar stays whole), and add a `color-mix(in srgb, var(--ink) 18%, transparent)` scrim over the page that fades with the spring's progress.
   - At 390 px, the Rebase Labs and Nomic AI labels collide. Raise the label avoidance radius for `W<600`, or hide non-focus labels at idle.

9. **Phone rail reads as an app tab bar** (`style.css` l.348–357):
   - Remove the chip borders and use 1 px `--rule` vertical dividers between the three items.
   - Names at 13 px, 100% stretch, height 52 px kept for touch.
   - Add a 10 px mono kicker above the chips: "Nearest to this page" (index: "Nearest to my opening line"). The index rail currently shows scores with no referent.

10. **Typography and fact hygiene** (`render.js`):
    - Dates render with an ASCII hyphen ("Mar-Jun 2026", "Sep 2023-Jul 2024"). `content.js` uses en dashes; use `–` with thin spaces.
    - The role line "ML researcher, Cornell ORIE · Founding engineer" is hard-coded at render.js:43 and index.html:24, not taken from content.js. content.js `nameLine`/`short` say "ML researcher at Cornell, founding engineer at a stealth EdTech startup". The research role is in the CoMSAIL Lab; ORIE is his degree. Render from `content.js` (`short`) or use "ML researcher at Cornell · Founding engineer".

## Factual check

Spot-checked against prototypes/shared/content.js: Top 3 · North America, Mar–Jun 2026, HackHarvard Oct 2026, 100K+ NASA points, 900ms→500ms, 250,000+ MAU, $1.7M+, 37,976 students, 2023 Congressional App Challenge, about 10 min vs under 60 s (NVDA, omega-3), 0.761 / 0.512 / 0.58–0.64, the ambassador roles, résumé not posted. **No numeric violations.** Two issues: the hard-coded "Cornell ORIE" role framing (fix 10) and the ASCII-hyphen date ranges.

## Leave alone

Hero type and the inline neighbor after the full stop; the Fig. 1/Fig. 2 caption voice; line-holding in `land()`; the Back/interruption handling; the peek's edge preview; the Algae Bloom number figure.
