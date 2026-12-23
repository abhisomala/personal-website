# Nearest Neighbors V7: Precision & Delight (art direction)
Baseline `v6-baseline` (240f798). Refinement only.

## 1. Readability (priority 1)

### Type tiers (Bricolage, `font-stretch` 95% unless noted; opsz = px)
| tier | desktop | phone | tracking |
|---|---|---|---|
| project (`.proj`) | 18/620 | 16/620 | −.004em |
| work (`.wl`) | 15/560 | 14/580 | +.004em (14px: +.01em) |
| fan (nearest at rest) | 16/600 | 15/600 | 0 |
| target (`.tgt`) | 19/640 | 16/640 | −.004em |
| selected (`.sel`) | 28/700, stretch 94% | 22/700 | −.012em |
| dim | 14/540, `--ink-3` | 14/540 | +.01em |
| excerpt (`.xl`) | Newsreader italic 14/400, **opsz 14** (was 12), lh 1.2, max 32ch then "…" | same | 0 |
| score chip | Geist Mono 14/500 tabular | same | 0 |

Crispness: round label translates to whole px at rest. Drop the .34s `font-size/weight/stretch/opsz` transitions on `.wl`; tiers change instantly with a 180ms FLIP `scale` from the anchor side.

### Halos (replace the 3-blur stacks)
Solid paper core, feathered edge; ink is measured against `--paper`.
- light `.wl,.xl`: `text-shadow: 0 0 1px var(--paper), 0 0 2px var(--paper), 0 0 3px var(--paper), 0 0 6px rgb(var(--paper-rgb)/.85)`
- dark: same, last layer `0 0 8px rgb(var(--paper-rgb)/.9)`
- `.sel/.tgt`: add `0 0 12px rgb(var(--paper-rgb)/.7)`.

Contrast over halo (paper): light opensight 5.84, serenade 5.94, wildfire 4.60, algae 5.68, work 5.36, impact 5.46, skills 6.73, ink-3 4.65, xl 5.92; dark 6.97, 7.76, 7.14, 8.24, 7.25, 9.04, 7.05, ink-3 5.95, xl 6.65. Without the core, light wildfire/ink-3 drop to 4.23/4.28 on `--stage-b`: the core is mandatory.

### Less geometry under text (field.js render)
- After contours, before edges/marks: each shown label/chip rect (pad 4×2px, radius 4) `destination-out` at .7 light / .75 dark. Edges and marks are never knocked out.
- Hover interference set and .40–.45 band: ×0.6 inside label rects (same mask).
- `.terr` watermarks: light .06→.035, dark .032→.024; phone: hidden at rest.
- Phone at rest: contour lines ×0.75.

### Placement (Mapbox-style priority)
Obstacles, hard first: glass UI (+10px), statement (+18px), Fig. 1 caption, selected label, rings (r+6), chips on drawn edges, targets, fan, projects, works, excerpts. Lower never displaces higher.
Anchor order: right, left, top-right, bottom-right, top, bottom; gap 6px. Ties: keep previous anchor unless new cost < 0.8×; fewer marks covered; smaller displacement; farther from viewport edge. Leader 0.75px `--ink-3` .5 if displacement >18px, max 56px.

### Phone disclosure ladder at rest
1. Two fan names (they own the dock chips).
2. One name per other group, by real score to the opening line, on an own mark within 36px, else 56px with a leader. Never another group's mark.
3. Max 7 names; skills/contact none.
4. Works at z≥1.2, excerpts z>2 (cap 8). Zero overlaps at every step.

## 2. V6 defects
1. **One score on phone.** Every drawn edge shows its chip: slide t over .20–.85 (step .05, nearest .62 first); if none is free, offset ±(h/2+3) perpendicular so it still touches its edge. Hide only when the edge is not drawn.
2. **Selected label across rings.** Ring obstacle r+6; anchors right, left, below (8px), above.
3. **Hover card over Fig. 1.** `#figcap` (+8px) in the peek avoid-list; flip, then shift up.
4. **Few names at rest on phone.** §1 ladder.
5. **Follow title under header; flush note.** `scrollTop = min(preserveSentence, h1.offsetTop − headerH − 16)`, headerH measured; note `padding: 12px 16px` from its rule.
6. **Phone framing.** Fit selected + 3 targets into y∈[header+24, detent−24], x∈[24, W−24], zoom ≤3, centred.
7. **.41/.28 bunching.** Chip centres ≥ diagonal + 8px apart; no t within 28px of an edge crossing.
8. **Targets <44px.** Per-label `::after` slop (`--hs-t/r/b/l`) to 44×44; overlaps split at the midline, nearest label wins; primaries (sel, tgt, fan, proj) keep 44px, lower tiers shrink; two conflicting primaries: the lower moves.

## 3. Micro-interactions (priority 2)
Transform/opacity only, ≤300ms, interruptible from current value, keyboard instant, reduced motion = 120ms opacity. Ease-out: `cubic-bezier(.23,1,.32,1)`. Movement across the screen: `cubic-bezier(.65,0,.35,1)`.

| # | trigger | motion | communicates | factual guard | owner | fallback |
|---|---|---|---|---|---|---|
| a | hover a label (fine pointer) or focus | underline at once; after 60ms dwell, its true top-3 marks get a ring with alpha `.25+.75·s/.61`, other labels .55; 160ms in, 120ms out, **no stagger** (replaces uniform 90ms kin stagger) | which works are actually close, and how close | s from E only; no number appears that is not on a drawn edge | polish.js, field.js | focus: instant |
| b | click a label → case | existing flight.js: label text translates and scales to h1 (origin 0 0, baseline to baseline, scale = h1/label px); 260ms `(.32,.72,0,1)`; label copy out by q=.45, title copy in from q=.25; layer fades 180ms together (no child stagger) | the name *is* the case | same string; colour goes group→ink | flight.js, layer.js | Enter: instant |
| c | hover/focus a case sentence or evidence row | its mark gets the 1.5px ring at r+6 in 120ms; if it ends a drawn neighbour edge, that edge →1, others →.35, its chip gets a 1px ring | the evidence's place on the map | no pan, no invented edge; off-screen marks: nothing | sections.js, field.ring | instant |
| d | Follow | one 4px ink dot on the real edge, duration `clamp(len/1.6, 200, 320)`ms (was 700/560), stroke brightens behind it; then target ring 1.08→1, 160ms. The case swap runs in parallel. | where you went, along which relation | the edge is from E | follow.js, field.rideEdge | edge highlight 120ms, no dot |
| e | search | typing: camera still, rows same frame; row hover → mark ring 100ms (arrow keys: instant); click/Enter → camera 220ms ease-out, panel instant | the result's location | keyword hits ring only matched sentences | search.js | instant camera |
| f | any button/pill/chip/dock | pointerdown `scale(.97)` 80ms ease-out; release 160ms ease-out, **no overshoot** (drop `1.2` back-curve) | pressed | none | polish.css | colour only |
| g | theme switch | text/chrome instant, canvas 160ms crossfade, icon crossfade 120ms; label positions identical (assert) | nothing moved, only light changed | — | theme.js | none |
| h | case reading | sentence crossing 40% of layer height (24px hysteresis) moves the field ring (spring k260 c30, ≤250ms) | where this sentence lives | ring only on that sentence's mark | sections.js | instant |

**Remove (decorative):** ambient 6s ride loop; point wander and contour re-solve at rest; `lens`/`keypress` keyframes; theme icon rotation; kin stagger. Arrival (first visit) capped at 480ms.

## 4. Verification
- Feedback ≤100ms: pointerdown → first painted style change (CDP trace), p95 of 50 presses per control, both themes.
- Zero label/label, chip, control, ring overlaps: V6's 90 states + phone neighbourhood, Follow, search.
- Primary targets ≥44×44 (slop included, after midline split); 0 exceptions.
- AA: all text ≥4.5 over its halo in both themes (rerun contrast.mjs); marks ≥3:1.
- Every drawn edge has exactly one visible chip; no chip without an edge.
- Search p95 <10ms (keyword and semantic, 60 queries).
- Frame p95 <33ms, V6 harness (4× throttle, software GL, same machine), V6/V7 side by side. Cuts: backing store `min(dpr,1.25)` while moving, full 140ms after settle; contours cached per (theme, focus, zoom bucket) in an OffscreenCanvas; no ambient re-solve; interference after 120ms dwell; no layout reads per frame (cache rects in flight.paint, chip `offsetWidth` in drawQuery).
- Interruption: positive, negative, boundary (320px, 200%, 844×390), rapid (select→Esc→select <100ms; theme ×5/s; Follow mid-flight). Review recordings in real time.

## 5. Do not change
UMAP layout, glyphs, group hues (both themes), contour levels, dark tokens, glass materials, statement copy and h1 type, evidence values and captions, Newsreader body, 14px floor, Explore control, URL scheme, theme persistence and no-flash script, one-action Résumé/Contact, sheet detents, print stylesheet.
