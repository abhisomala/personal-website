# Critique 2: finished interactive build (art direction)

Real Chrome, 1440x900 and 390x844 touch. Frames: pw-portfolio/ad2, ad3, ad4. Sheets: scratchpad/v2/ad-*.png, am*.png. No console errors. Idle 145fps, worst frame 8ms.

**Verdict.** At rest on desktop the field really is the site. It reads as a place, and the signature lands within 10 seconds. Two things undo the brief. First, the moment you engage on desktop, the build becomes a document with a map in its margin again: the layer takes 64% of the width and L1 lasts about 150ms. Second, on phone the signature is hidden on every Follow. Fix those two before any polish.

## Ranked defects

1. **Phone Follow hides the field.** In `follow.js:133`, `later(760, () => layer.detent('full'))` drives the sheet to 92dvh, so the ride, the reframe and the ring are never seen (ad3 c-follow0 to d-landed, and back). Delete the line so Follow stays at `half`. Go `full` only on drag or on a scroll intent past 40px. The same rule applies to a search pick, where am4 m-22picked shows only a 50px field sliver.

2. **Desktop engagement collapses to journal-plus-margin.** `#layer { left: 34% }` (style.css:609) leaves the field a 470px strip. The strip has dead space, and `Seren[ad]e` is clipped (d-04open1).
   - Set `left: max(44%, calc(100vw - 820px))`. The `#work-view` max-width of 780 already fits.
   - In `field.select(..,'strip')`, solve the frame into the strip rect minus a 24px inset, with labels kept inside it.

3. **L1 is skipped.** One click on a label goes to the case in about 300ms (ad4 o0 to o3), so details do not emerge from exploration. A first click or tap should hold at L1: work name at 32px, bridges and excerpts shown, field at full width. Open the layer on the second click, on Enter, or on an `Open case study →` affordance pinned under the focused label (13px mono, group ink). Lists and search still open in one step.

4. **Shared-element morph reflows live text.** During the card grow, the title doubles (`AlgaeBloom` ghost, o2) and the deck runs into the title (o3). Lay the content out at its final width from frame 0. Animate only the container `clip-path: inset()` plus the title FLIP transform, and fade the body in at `t > 0.6` over 180ms. No text reflow during the morph.

5. **Phone rest hides the flagship works.** OpenSight, Wildfire and Algae Bloom labels are `hidden` at rest (ad3 label dump). Only the hero-fan roles show, and the field band is only about 290px tall.
   - In the phone label pass, always show the 4 project labels, then the fan.
   - Drop phone excerpts from 4 to 0.
   - Raise the hero to `0.36H`.
   - Shrink the statement to `clamp(28px, 7.4vw, 34px)` so the band reaches 360px or more.

6. **Phone loses direct navigation at L1 and L2.** Line 642 sets `.dock { opacity: 0 }` at lvl 1 and 2, and after Escape the field has no Work, Experience, Résumé or Contact (am3 m-18Exp, ad3 i-pan). Keep a 44px nav row: either dock the four links into the sheet header at peek, or show a compact `.dock-nav` alone at `bottom: 0` when no sheet is open. Experience and Contact taps from that state also failed. Recheck.

7. **Phone chip rows overflow and collide.** In the sheet head, `Wildfire .4▸ VT NLP Lab .28 di◆Nomic AI .28 dista` overlaps and clips (am3 m-16item1, am5). Use `flex-wrap: nowrap; overflow-x: auto; scroll-snap-type: x`, 8px gaps and `white-space: nowrap` per chip, plus a 24px right fade mask. Drop the `distant` word on phone and keep the score only.

8. **`My opening line` collides with the sheet at full.** The pill at top 56px overlaps the grip and Close (am5 c-follow, g-backed). On phone at detent `full`, translate it out (`opacity: 0; translateY(-8px)`, 160ms), or cap the full detent at `calc(100dvh - 112px)`.

9. **Desktop peek covers what you hover.** Peek opened over the hovered Wildfire mark and clipped `Stealth EdTech` to `St` (d-03peek). Place it away from the pointer (16px gap), with hovered and work-label rects as obstacles.

10. **Label and excerpt collisions at rest and in flight.**
    - `Wildfire` over `Containerized…` and the `.38` chip over an excerpt (d-04open0).
    - `Nomic AI` over `Rebase Labs` mid-flight on phone (am5 a-open0).
    - `Shipped clustering…` running through a contour loop (d-01rest).

    Hide excerpts for the duration of any camera flight (opacity 0 over 90ms, back in 200ms after settle), and include chips in `taken` before excerpts.

11. **Contours read as noise near clusters.** Tiny loops around single points read as terrain, not distance from the claim. Drop iso-loops with a perimeter under 90px, and smooth the field with a 1.5x larger kernel before solving.

12. **Stale state and duplicates.**
    - The pill underline stays on `Résumé` after the section closes and a search case opens (d-22picked). Clear `aria-current` and `.ul` on section close.
    - The eyebrow `ABHIJIT SOMALA · OPENING LINE…` repeats the masthead name 80px above it. Use `Opening line, measured against my work`.
    - `fit`/`-` zoom text sits at about 3:1 contrast. Raise it to `--ink-2`.

## Not verified
Phone 60fps during Follow. Proximity weight on hover (the peek hid it). Desktop Back mid-flight settles correctly on `#work-algae`, but the titles overlap for about 150ms (ad4 b4).

## Keep
Desktop rest composition, case-study type, Algae metrics, search-to-callout, runhead, and the Follow callout.
