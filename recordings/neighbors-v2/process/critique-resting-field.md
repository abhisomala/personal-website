# Critique 1: Stage 1 rest screens

**Verdict: the structure is right, but the execution is underpowered. Not yet exceptional.** The hierarchy reversal works. The statement is a strong poster mass, the hero fan with printed scores is the right idea, and nothing reads as a dashboard. Everything else is too timid. Marks are 3.5px specks at 50% alpha. Labels are 17px on a 1440 canvas. The contours stop 200px from the hero, and roughly 55% of the paper carries no information. The territory words are misplaced: `Projects` floats in empty space, `Roles` sits on Nomic AI, and `Impact` sits on STEM+C. The name is a 22px masthead, so "who is this" takes a second read. At 820 and 390 the hero cluster collides: Stealth, Rebase and Nomic stack up, and the .29 and .33 chips touch. Nothing invites the hand. It holds as a print, not as a place.

Ranked fixes, sized for one pass alongside stage 2:

1. **The field is made of his words (density).** In `field.js arrange()`, after the work labels, place excerpt labels for member sentences. Use the first 4 to 5 words plus `…`, Newsreader italic 400, 12.5px, `--ink-3` at 70%, opsz 12. Run them through the same `spot()` with `from = 7`, a 40px max radius, and no fallback to non-strict. Caps: 18 at ≥1280, 10 at 820, 5 on phone. Priority goes to sentences with the highest hero score. Add them in `labels.js` as `X` (aria-hidden), and fade them in after the work labels (+240 ms). This fills the paper with real content and gives the hover something to light.

2. **Marks and type at poster scale.** Points: members 3.5 to **4.5px** at alpha **.72**. Each work's central point is **6px** at full alpha. Copy and skill points are 3.5px at .45. Hero: dot 5px, ring 10 to **13px**, plus a second ring at **22px**, 1px, ink 25%. Work labels (`.wl`): 17 to **20px**, wght 600, wdth 86, opsz 20. Fan works: **23px**, wght 680, wdth 84, opsz 23. Phone: 15px and 17px. Chips: 11 to **12px**, weight 500.

3. **Contours across the whole field.** In `contours.js`, set `LEVELS = [.10,.15,.20,.25,.30,.35,.40,.45]` so the rings sweep the page as a topography of distance from his claim. In `strokeSets`, raise line peak .24 to **.40**, the falloff floor `peak*.22` to **`peak*.5`**, and R to **0.85·max(W,H)**. The .45 ring goes to 1.6px at **.75**. Fill one band only, between .40 and .45, at ink **3.5%**. The core gets weight while the rest stays line.

4. **Breathing contours, steady labels.** Solve contours from drift with amplitude ×3 (±3.6px), while points and labels keep ±1.2px. This keeps the stage-1 limit of 1.5px or less on labels. Raise the re-solve rate from 4 to **6 per second**, with a 160 ms crossfade. The ride dot goes from 2 to **3px** with a 24px fading tail (4 trailing dots, alpha .5 to .1). On arrival, the target label pulses wght +90 over 260 ms.

5. **Territory words at density peaks, not centroids.** In `layout()`, replace the centroid with the member point that has the most same-group members within 160px. Then place the word with a rect search: try offsets in 40px steps within 0.3W, and reject overlap with the statement, the pill, the dock, the caption, or the viewport inset of 16px. Push it into `taken` **before** the work labels. Desktop: **150px**, wght 200, wdth 75, opsz 96, ink **9%**. Use 96px at 820 and 64px on phone. Back plane only (see 8).

6. **Label solver rules (`spot()` / `arrange()`).**
   - Taken padding goes from 2/1 to **6/4px**.
   - Max radius goes from 220 to **64px**. Past that, hide the label. Non-fan labels on phone yield first, and fan labels never hide.
   - Every hero edge is an obstacle: sample each bow at 12 points as 10px boxes, strict pass only.
   - Chips space themselves along the edge. If two are within 30px, move t to .62 or .38. Chips must not overlap labels.
   - Phone caps: 8 work labels, with the 5 fan labels always shown. The rest show only as marks until L1.
   - Re-run `arrange()` on `document.fonts.ready` and after `L.measure()` on resize. Widths are currently stale until fonts load.

7. **Clear all points under the statement.** In `place()`, apply `clear` to **every** point, not just `keep`, with a 14px margin, and nudge points toward the nearer free side. Phone: set the field top `m.t` to `statement bottom + 18`. Nothing is drawn above the statement except the masthead. This removes the VSAS/Armada/OpenSight clutter under the masthead and the `Impact` clip at x<0.

8. **Three depth planes.** Back is the territory words and contours. Mid is the bridges, edges and points. Front is labels, chips and the statement.
   - Pointer parallax on desktop at rest: back plane ±8px, mid ±3px, front 0. Spring k 90, c 20, applied by transform on the back host and a canvas offset.
   - The paper gradient stays put, with its edge stop darkened from `#EDF0F2` to `#E9EDEF`.
   - Drift and parallax are off under reduced motion.

9. **Identity in one glance.** Change the eyebrow `MY OPENING LINE` to `ABHIJIT SOMALA · OPENING LINE, MEASURED AGAINST MY WORK` in mono 11px, .08em, ink-2. The masthead name goes 22 to **26px** wght 700 wdth 82. The role line is Newsreader italic 16px, ink-2. Statement desktop size: `clamp(38px, min(4.6vw, 7.4vh), 72px)`, width `0.40W`, max 13ch. Measure the 1280 frame so the statement never exceeds 5 lines.

10. **Invite the hand (stage-2 entry points that also improve the still).**
    - **Proximity moiré.** When the pointer is within 28px of a mark, crossfade a second contour set for that point at **35%** over the hero set (k 200, c 26). The interference follows the hand and dies 600 ms after leave. Moiré stays a transient, never a texture.
    - **Cursor hairline (delight 1).** Make it ready at rest.
    - **Hint.** Bottom-left caption line 2 gains `· hover a mark · / to search` (phone: `tap a mark · hold to peek`). Remove it after the first interaction and keep it removed for the session.
    - **Touch target.** Hit radius 22px, with the nearest mark lit on `pointerdown` at 1.6x before release.

Leave unchanged: palette, group marks, pill, hero fan with scores, caption, sheet peek chips, no-JS document.
