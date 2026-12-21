# Depth: critique (fresh eyes, judged from f-d.png, f-m.png, final/*, source)

## Verdict

Not there yet. The four signature moves are good: OpenSight splitting "10 min" so you fly through the gap, CoMSAIL tiles stitching into 1.07x, 100K+ assembling from dots, and the [ad] lifting out of Seren[ad]e. The ideas are memorable. The space around them is not. Each chapter is its own `position:fixed` stage with its own `perspective:1100px` (style.css:83). The background is a static radial gradient. Elements switch on and off with `.on`. So the camera never travels through one place. It cuts between ten black slides, each holding one giant numeral. Taken in order the frames read as "slideshow of KPIs on black", which is the dashboard feeling the owner rejected, now with better type. There are dead frames (d19 and m14 are fully empty) and muddy frames where the outgoing numeral blows up past the camera as a huge translucent smear over the next one (d04, m03, m07, m16). The hero tells you a name and not much more. The 10-slot numeric index in the desktop top bar reads like a stock ticker.

What turns it into one inhabited space: one persistent world drawn behind the DOM, driven by the same camera `x`, where chapters are places along a single corridor. Numbers you have resolved stay behind you as distant landmarks instead of vanishing. Add light and particulate atmosphere that respond to motion. Keep all DOM text crisp and keep one canvas.

## Ranked fixes (each sized for one Sonnet pass)

1. **One world canvas: a corridor with atmosphere.** Promote the wildfire canvas to a single full-viewport `<canvas class="world">` under `main` (z-index 0; the stages stay above). Draw two things every frame from global `x`:
   (a) ~900 desktop / 350 mobile dust motes in 3D with world z spread over the whole run (z = chapterIndex*1600 + rand*1600). Project with the same focal length 1100. Camera z = x*1600. Radius 0.6–1.6px, alpha by depth (near 0.5, far 0.05), color `#F2EFE8`, and 12% take the current chapter's accent.
   (b) a faint floor: 14 perspective lines converging to `perspective-origin` (50% 45%) at rgba(242,239,232,.05), plus horizontal rungs every 400 world units scrolling with camera z. That gives continuous parallax between chapters, so motion reads as travel, not fades.
   Move the wildfire dots into this canvas, positioned at that chapter's world z. Cap DPR at 1.5 and skip drawing when `raf` is idle. Do not draw it under reduced motion (keep the static gradient there).

2. **Chapter light.** Inside the world canvas, draw one radial glow per chapter at its world position, projected: radius 0.55·W, alpha 0.10 peak. Color: signal `#FF4A1C` for OpenSight, CoMSAIL, VT, Seren[ad]e and Impact; `--blue` for Algae; paper at 0.05 for Work and Education. Interpolate between neighbours by `x`. That turns flat #0B0B0C into a lit room per chapter and colors the transitions. Remove `body` radial-gradient `fixed` (style.css:6), since the canvas now owns the background.

3. **Resolved numbers become a skyline, not ghosts.** Today the outgoing number flies to z 850 at opacity ~0.3 and smears over the next chapter. In `render()` (main.js:387), cap outgoing `z` at +420 and fade numbers with `1 - ss(out, 0, .45)`. In the world canvas, draw each resolved `after` value (`slot.dataset.a`) as small text (Anybody 750, 64px world size) at its chapter's world z, offset x ±0.32W alternating, alpha 0.18. Looking back down the corridor you see your path, and the top-bar index becomes optional (see 6).

4. **Kill the dead frames.** The d19 and m14 frames are empty: Education clears (`solid ? .6`) before Impact's `inn` starts. Change the `inn` window for every chapter after the first to `ss(x, c.start - T*1.2, c.start + T*.1)` and the out fade for `solid` chapters to `.8`. Acceptance check: sample x in 0.02 steps and assert that the summed max opacity of the live stages stays at or above 0.35 everywhere.

5. **Hero that says who he is in two seconds.** The name is fine. The line under it is mono 11px and underpowered. Set `.role` to Sentient 500 at clamp(18px,1.6vw,24px), paper color, bound to `person.role` + " · " + `person.org` (currently hand-written as "ML researcher at Cornell, founding engineer", which matches no content.js string). Add `person.based` in mono below. Behind the name, instead of one ghost "10 min", show all ten `data-b` values receding down the corridor in the world canvas at their chapter depths (alpha .08→.25). The first frame then promises the whole journey, and the existing 1.4s nudge reads as "move forward".

6. **Desktop top bar: from ticker to quiet chrome.** Hide `nav .slot` at rest. Show the name, a 1px progress hairline (width = x/total, signal color) and the current chapter name in mono. Reveal the slot index only on `.top:hover, .top:focus-within` (opacity transition 200ms). Keep the fly-to-slot animation, but have it land on the progress line when the nav is hidden.

7. **Work is a list, not a place.** It is chronologically scrambled top to bottom (Nomic 2024, VT 2025, Armada Sep 2026, Rebase May 2026, Founding May 2026, CoMSAIL Sep 2026), and at 27° tilt the row text drops to roughly 11px on desktop (d15). Order the rows newest first in the HTML (CoMSAIL, Armada, Founding, Rebase, VT, Nomic) and make sure no CSS reverses them. Reduce tilt to 14° desktop / 10° mobile. Lift `.row .role` to 22px and `.met` to 36px. The `.near` row should come forward `translateZ(60px)` with its metric in signal color, so scrolling walks you along the floor.

8. **Education awards drift.** In m13 the award rows sit at staggered x because per-item `translateZ` under the stage perspective shifts them off-axis. Set `transform-origin: 0 50%` and `perspective-origin` for `.plate` to the left edge (`0% 45%`), or animate y plus opacity only, with no z.

9. **Body copy is too small for the scale of the numerals.** `.fact` and `.why` render around 12–13px at 1440 (d03, d06). Set `.depth .fact` to clamp(17px,1.35vw,21px) and `.why` to clamp(15px,1.1vw,18px), with max-width 38ch. Align the text block's left edge to the numeral's left edge instead of the viewport margin, so caption and figure lock together compositionally.

10. **Mid-transition legibility on mobile.** In m01 and m05 the "before" numeral stands alone for a long stretch with no label. Show the chapter `h2` as soon as `inn > .6` (not `.96`), and on mobile place the `.pre` tag directly under the numeral.

11. **Contact payoff.** "you" → email works. Give it the world: when `u > .6`, the skyline numbers from fix 3 drift toward the center and dim to 0.06, so the whole journey gathers behind the address. Make the copy button state visible ("Copied" in signal color under the hairline, which already exists).

12. **Perf guard for the new canvas.** Measure frame time over the first 60 frames. If the mean is over 12ms, halve the motes and drop the floor rungs. Keep `will-change: transform` only on live stages.

## Factual and copy flags (vs prototypes/shared/content.js)

- Hero `.role` "ML researcher at Cornell, founding engineer" is not a content.js string (`person.role` = "ML researcher and founding engineer", `person.org` = "Cornell University"). Bind it via data-f.
- Algae "Cross-state AUC 0.58–0.64. I report it." "I report it" is invented. Use `projects.algae.tag` or the facts line "The honest transferable signal is cross-state AUC 0.58–0.64…".
- VT "10-person team. 45,000 users in production." and the CoMSAIL "why" line are hand-written paraphrases with no `data-f`. The facts are accurate, but bind them to `copy.experience.vt-nlp.line` and the CoMSAIL facts[2] wording ("~15% accuracy at large scale").
- Experience order: not chronological (fix 7). The dates themselves match content.js.
- Impact: "permanent Virginia law", $1.7M+, 37,976, 107 meetings, 100+ legislators, 550%/72%/75% and 40→88 all match.
