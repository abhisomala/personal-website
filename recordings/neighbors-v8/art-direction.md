# Nearest Neighbors V8 art direction
Baseline `v7-baseline`. Reuse `edgeP`, `rideDot`, `Q.e`, `bowAt`. No new files.
`OUT = cubic-bezier(.23,1,.32,1)`, `MOVE = cubic-bezier(.65,0,.35,1)`. Keyboard snaps. Reduced motion: final state, or 120 ms opacity.

## 1. Connection lines: one stroke, one head
**Head recipe.** Body: `strokeBow(bw, p)` at V7 colour and alpha. Tail τ = min(.22, 40px/len). Sample `bowAt` at 9 points over [p−τ, p], giving 8 segments. Segment k (0 = oldest): width `1.5 + 1.1·k/7`, `INK`, alpha `A·((k+1)/8)^1.8`, round caps. Head: a 2.2 px ink dot at p, alpha A (.85 light, .9 dark). Fade head and tail by `(1−p)/.1` once p > .9. No shadowBlur or filters.

**(a) Edge reveal.** A tween in `edgeP[k].x` replaces the timeouts.
- Delays by rank: 0 / 45 / 80 ms. Duration `clamp(len/1.8, 240, 360)` ms, OUT, worst case 440 ms.
- Chip: `L.fade(c, clamp((p − c.t)/.08))`: the score arrives with the head.
- Interrupt: retract from the current p in 160 ms.

**(b) Follow pulse.** The dot becomes the head recipe (r 3.5) on the real edge. Duration `clamp(len/1.6, 200, 320)`, MOVE. The edge and chip stay. Only the tail brightens.

**(c) Arrival ripple.** Replaces `rideDot.land`, Follow only. One ring at the target: markR+6 to markR+20, width 1.5 to .75, alpha .55 to 0, 280 ms OUT.

**(d) Continuity.** Follow A to B:
- **A in `bridges(B)` top 3:** that edge keeps p = 1 and its chip. No `snap(0)`. Only the other two reveal, at 0 and 45 ms.
- **A not in the top 3:** the travelled edge and its chip fade out in 240 ms. The runhead holds the relation.

The camera reframes in parallel (MOVE). Label anchors freeze while `rideDot.on` and re-arrange on arrival.

**(e) Opening fan.** First visit only (`sessionStorage 'nn-fan'`). The five edges draw from the hero by rank. Delays 0 / 35 / 65 / 90 / 110 ms, 300 ms OUT each, done by 410 ms. A = .6. Any input snaps everything to 1.

**(f) Search.**
- Meaning mode, pointer hover on a `Q.to` row: that edge goes to width 2.25 and alpha 1, the others to .35, in 120 ms.
- A row outside the top 3 that has a real cosine draws a temporary edge with the head recipe in 200 ms. It retracts in 120 ms.
- Arrow keys: the same state, instant. Keyword mode: ring only.

## 2. Refinements
- **Numerals.**
  - Chips, breadcrumb, `.auc-num`, `.bar-val`: `tabular-nums lining-nums`.
  - Case body: `lining-nums`.
- **Rhythm.** Scale 8/12/16/24/32/48/72.
  - Kicker→h1 16, h1→lede 16, lede→note 24, note→body 32, body→figure 48, figure→facts 48.
- **Glass, dark.**
  - `--glass-thin rgb(24 27 31/.72)`, edge `rgb(255 255 255/.08)`.
  - `--glass-hi inset 0 1px 0 rgb(255 255 255/.06)`.
  - Shadow `0 1px 2px rgb(0 0 0/.3), 0 10px 28px -12px rgb(0 0 0/.55)`.
- **Score chips.**
  - Padding 2px 6px, radius 6, line-height 1.25, background `paper/.94`.
  - Ringed: `box-shadow 0 0 0 1px` in the chip colour at 55%, `.lc` included. No layout shift.
- **Diagrams.**
  - AUC: baseline 1px `--rule`. Ticks 1×6 px. Labels mono 14, 8 px below. "chance" in serif italic 14 `--ink-2`. No legend.
  - Pipeline: 9 px nodes on a 1px rule, gap 24. Stage 16/600, tech 15/1.45. Below a 760 px layer width, 2×2.
- **Controls.** Hover 140 ms. Press .97 in 80 ms, release 160 ms OUT. Focus ring 2px `--ink`, offset 3, radius follows the shape (pill 999, chip 6, row 8).

## 3. Mobile
- **Arrival.**
  - V7 clips the right cluster at 390 px. Fit the bounding box of all marks plus 12px into x∈[16, W−16], y∈[statement bottom + 16, dock top − 16].
  - Uniform zoom = min(bandW/mapW, bandH/mapH), translate only.
  - Names: the V7 ladder, then one light name (14/560, .85) per unnamed group, only if its halo and 44 px slop collide with nothing.
- **Framing.** Selected + 3 targets into [header + 24, sheet top − 24].
- **Drawer.**
  - Spring k 380, c 38, no overshoot. Flick .5 px/ms. Rubber band past full ×.35.
  - Handle 36×5, r 3, ink .28/.32 (light/dark), in a 96×44 hit area. Press `scaleX(1.2)` in 80 ms.
  - At full with `scrollTop ≤ 0`, a downward move over 6 px hands over to the drag under the same pointer, with velocity.

## 4. Keep only if demonstrably better
Same harness and tour. Watch both in real time, then frame-step.
1. 0 frames with a chip ahead of its head, or without its edge.
2. Click to first edge pixel ≤ 50 ms. Reveal ≤ 440 ms, fan ≤ 410 ms.
3. When A ∈ top3(B), the A–B edge is present in every frame of the Follow.
4. Phone arrival: 0 marks off-screen. Named groups ≥ V7, with 0 collisions.
5. Frame p95 hover / case / typing ≤ 16.8 / 33.4 / 33.4 ms. Select reveal and fan ≤ 33.4.
6. V7 suites hold: 0 collisions, 0 targets under 44 px, 0 contrast failures, search p95 < 10 ms, interruption 30/30.
7. Select→Esc within 100 ms leaves no head on the next frame.

**Revert if:**
- any p95 regresses by one 16.7 ms quantum;
- a head reads as glow;
- an anchor flips mid-ride;
- drawer overshoot is visible;
- phone names fall below the V7 ladder count;
- any animation outlives its budget or runs without a trigger.
