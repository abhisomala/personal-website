# Nearest Neighbors v2: the field is the page

## 1. Composition at rest
The whole viewport is the semantic field of his 82 real sentences, and his opening line is set as the largest label in it, at its own embedding point, wired to its five nearest work sentences with scores printed. It is his alone: his one claim about himself sits among the evidence, measured against it, by his own vectors.

At rest (paper #F4F6F7, ink #131A22, group colors and marks unchanged):
- **Contours = meaning.** Hairline iso-lines (1px `--rule` 70%; the .45 ring 1.5px) of cosine similarity *to the current focus* at .25/.30/.35/.40/.45. At rest the focus is the opening line, so the rings show how far his work sits from his claim.
- **Moiré, transient only.** On any focus change (Follow, search, open) the old contour set fades out over 600 ms while the new fades in. The interference is the moiré. Never a static texture.
- **Territories.** `Projects`, `Roles`, `Impact` at group centroids. Bricolage wdth 75, wght 220, opsz 96, 120px (phone 64px), ink 7%, aria-hidden.
- **Work labels.** 12 DOM names, Bricolage 600 17px wdth 88. The five hero-fan works use group ink, the rest `--ink-2`.
- **Points.** 82 marks at 3.5px. The hero is 4.5px and ringed. Copy and skill sentences are at 50%.
- **Ambient.** Each point drifts on a Lissajous path (±1.2px, period 9 to 14s, phase by index). Contours re-solve from drifted points at most 4 times per second, cross-faded, so they breathe. Every 6s one hero edge carries a 2px dot hero to target (1.4s), in score order.
- **Hero statement.** `I build ML for the people existing tools leave out, and I report how well it works, limits included.` Set in Bricolage 720, clamp(34px, 4.2vw, 64px)/0.98, wdth 80, opsz 96, max 13ch. It sits up-left of the hero point with a 24px leader ending in the ring. The L0 camera is solved so the hero point lands at (0.38W, 0.46H) on desktop and (0.5W, 0.40H) on phone. A paper knockout (92%, 18px feather) mutes the points beneath it. Under it, Geist Mono 12px links: `nearest: VT NLP Lab .47 · Nomic AI .33 · Rebase Labs .32`.

```
1440x900
+-----------------------------------------------------------------------------------+
| Abhijit Somala                         ( Work  Experience  Résumé  Contact  [/] ) |
| ML researcher, Cornell                                                            |
|            .    Projects (7%)          . OpenSight .                              |
|   .  ( ( (  .        .  .           .     .                Seren[ad]e .           |
|  I build ML for the people     . (  (    .   ) )  .              .                |
|  existing tools leave out,       \.47   .  ) )        Wildfire .   Algae Bloom    |
|  and I report how well it  ------( O )-------.33---- Nomic AI .                   |
|  works, limits included.          / .32  \   ) ) )     Impact (7%)                |
|  nearest: VT NLP Lab .47 · ...   Rebase Labs   VT NLP Lab    STEM+C Grant .      |
|     Roles (7%)    .  Stealth EdTech .  CoMSAIL Lab .      VSAS .                  |
| Fig. 1  82 sentences, all-MiniLM-L6-v2 ...             [ - ] [ fit ] [ + ]        |
+-----------------------------------------------------------------------------------+

390x844
+---------------------------------+
| Abhijit Somala               [/]|
|  I build ML for the people      |
|  existing tools leave out,      |
|  and I report how well it       |
|  works, limits included.        |
|        \  .  OpenSight .        |
|   ( ( ( O )-.47- VT NLP Lab )   |
|   Nomic AI .33   Rebase .32     |
|    Projects    Roles   Impact   |
|---------------------------------|  sheet, peek detent 148px
|  ===  Nearest to my opening line|
|  [VT NLP Lab .47][Nomic .33][>  |
|  Work  Experience  Résumé  Mail |
+---------------------------------+
```

## 2. The field as a place
Regions come from the real layout (`place()`). Each territory word sits at its group centroid, and each work name anchors on its most central sentence (`central()`). There is one spring camera `[z,cx,cy]` (k 120, c 22).
- **L0 Overview.** The whole field with the hero pinned. Shows the hero statement, 12 works, 3 territories and 3 hero scores.
- **L1 Neighborhood.** Framed on a work plus its 3 bridges (existing `camera()`). The work name grows to 32px wght 700 wdth 84 in group ink. Bridge targets show name and score at 15px. Member sentences get 6-word Newsreader italic 13px excerpts where they fit without collision. The hero statement morphs into a 13px italic `My opening line` button at top-left that returns to L0.
- **L2 Project.** The case study layer is open (section 6). The L1 frame is re-solved into the visible strip: left 34% on desktop, top 38% on phone.

**Type by level.** Only field labels animate axes. Reading text never does.
- `opsz` equals the rendered px (12 to 96).
- Size is `base * z^0.35`, and labels under 11px hide.
- Proximity p (smoothstep within 140px) adds wght +120 and wdth up to 100, on a spring over about 180 ms via CSS custom props.
- Focus sets wght 720 and draws a 1px group-ink underline from the point outward.
- Hierarchy: hero > focused work > bridge targets > other works > excerpts > territories.
- Collisions are solved once per camera destination (`spot()`), so labels ride points by transform and never jitter.

## 3. Proximity, hover, touch
- **Pointer within 28px of a point.** The mark scales to 1.6x (k 520, c 46), its work label gains weight, and its top bridge (or hero edge) draws on over 220 ms. A mono tag reads `Nomic AI · bullet 2`. After 450 ms the peek card (peek.js) opens with the sentence and its top neighbor and score.
- **Pointer within 8px of an edge.** The edge goes 1 to 2px, both endpoint excerpts show, and the score sits at the bow.
- **Neighbors yield.** Points within 60px that are outside the hovered work's neighborhood ease 4px away and drop to 35%. Neighbors are drawn 2px closer.
- **Click.** A point or label goes to L1. A second click or Enter at L1 goes to L2.
- **Touch.** Tap means select (L1). Long-press (380 ms, `vibrate(8)`) opens the peek. Hit radius is 22px.

## 4. Navigation, always reachable
Floating pill, top right: `Work  Experience  Résumé  Contact  [/]`, 44px, paper 88%, 12px blur, 1px rule, radius 22. The active item has a sliding ink underline (k 380, c 32). On phone, the same row sits in the sheet's peek and search sits in the top bar.
- **Work.** The 12 field labels FLIP from their points (18 ms stagger by hero score) into a 12-row index over the left of the field: name 28px wght 640, deck in Newsreader 16px, date and top neighbor score in mono. The field dims to 45% and pans right 12%. Row hover lights its node and contours. Escape or a second press flies the labels home.
- **Experience.** The same mechanic for roles. The `Roles` territory word morphs into the list heading, and the camera frames the Roles region.
- **Résumé.** The case study layer opens with finish.js `resume()`, the line `PDF not posted yet`, and a Print button. The field returns to L0 behind it.
- **Contact.** The pill morphs (width and height spring, content cross-fade) into a 320px popover: email in Bricolage 26px, Copy, GitHub, LinkedIn. Contact sentences light in the field.

## 5. Shared-element transformations
Add one helper, `morph(fromEl, toEl, {k,c})`: measure, render `toEl`, invert by transform, spring to identity. Text may translate and scale only in flight (at most 400 ms). At rest it is always unscaled DOM.

**A. Label to case study (L1 to L2).**
1. The work label morphs into the layer `h1` (Bricolage 64px, wdth 82).
2. The panel grows from the label rect (clip-path inset spring, k 260, c 30) while the camera re-solves into the strip.
3. Body blocks rise 8px and fade in, staggered 30 ms from 120 ms. Neighborhood edges stay drawn throughout.

Still: points, the nav pill.

**B. Follow, the signature.** The reader clicks an nb link beside the sentence they are reading.
1. Record that sentence's viewport y (follow.js `ys`).
2. The dot rides the real edge a to b in the strip (700 ms). The a and b contours overlap into moiré.
3. The title cross-morphs to the new work, and the runhead gains `A ─.38→ B`.
4. The new case study renders with sentence b at the old anchor y. The old body fades while the new fades in around b, so the line under the reader's eyes is replaced in place by its nearest neighbor.
5. b keeps a 2px group-ink rule until the reader scrolls 80px.

Still: the anchor y, the nav, the runhead position.

**C. Search to illumination.** `/` or the pill's search morphs the segment into a 560px command bar at top center. Search uses keyword ranking immediately and meaning once the model loads (search.js).
- The field is the results: point radius and opacity follow score, and contours re-center on the query vector (keyword mode uses the mean of the top 3).
- At most 5 rows sit under the bar. Each row's mark is a shared element with its point, and the arrow-selected row is wired to its point by a hairline.
- Enter morphs the row's work name into the title (as in A) with the matched sentence anchored and lit.
- Empty: 4 preset chips. No hits: `No sentence shares a word with “x”. Try meaning →`, and the field stays at rest.

**D. Back and interruption.** Every value is a spring retargeting from current position and velocity, so a new action mid-flight redirects (A then Escape at 200 ms reverses from where it is).
- Browser Back pops router state. L2 returns to L1 with the title morphing back. A Follow pops to the previous work with the previous anchor at the same y.
- Escape steps out one level: popover or search first, then L2 to L1, then L1 to L0.

## 6. Case study as an emergent layer
- **Desktop panel.** From x 34% to right minus 24px, inset 24px vertically. Paper, 1px rule, radius 14, shadow `0 30px 80px -40px #131A2240`. It scrolls internally with `overscroll-behavior: contain`.
- **Live strip.** The left strip keeps the field alive. The neighborhood stays drawn, and the topmost body sentence in the panel's viewport is ringed in the field and moves as the reader scrolls (scroll spy into `field.hover`). That is the integration.
- **Content.** render.js `reading()` with proofs.js figures verbatim: OpenSight pipeline and latency bars, Algae's three honest numbers (0.761 inflated, 0.512, 0.58 to 0.64), VT NLP and EdTech figures. Mono eyebrow, title, Newsreader 20px/1.6 deck, then sentences with nb links, measure 64ch. A `Nearest work` footer lists the 3 bridges as large Follow targets.
- **Close.** A 36px button that runs A in reverse.
- **Phone.** The layer is the sheet's full detent.

## 7. Controls and delight
Every control has rest, hover (pointer only), press (scale .97, 80 ms), focus-visible (2px ink ring, offset 2), disabled (40%) and busy states.
- **Nav.** Hover takes wght 520 to 600 on an axis spring.
- **Search.** The placeholder cycles presets every 4s while idle. The Meaning toggle reads `Meaning · 23 MB`, then `Loading 41%` with a progress hairline, then `Meaning`. On error: `Meaning unavailable, keyword only`. The `×` shows only with text.
- **Chips.** Hover lights the target point and its edge.
- **Zoom and fit.** 32px ghost buttons at bottom right. `fit` is disabled when already fit. Wheel and pinch zoom about the cursor, clamped 0.8 to 3.
- **Copy.** Morphs to `Copied ✓` for 1.6s, or `Select and copy` on failure.

**Delight (4):**
1. Over empty field, a hairline runs from the cursor to the nearest sentence with its cosine to the hero (`.31`). It fades after 900 ms of stillness. Every place has a neighbor.
2. Edges crossed by Follow stay as dashed hairlines with scores for the session. Reading becomes a route.
3. Copying runs a weight ripple through the email letters, 400 to 720 to 400, over 420 ms.
4. The favicon shows the current work's mark and color.

## 8. Mobile, touch native
- **Field.** Full screen. One-finger pan with inertia and a 40px rubber-band, pinch about the midpoint, double-tap to L1 on the nearest work. Tap and long-press as in section 3.
- **Sheet.** sheet.js with detents at 148px (peek), 52% (half) and 92% (full). Drag by the handle, or by content at scrollTop 0. Velocity above 0.5 px/ms flicks a detent. Spring k 300, c 30.
  - Peek holds the signature on the home screen: `Nearest to my opening line` chips with scores. Tapping one rides the hero edge, then opens half.
  - Half shows name, deck, evidence figure and 3 Follow chips, with the field at L1 above.
  - Full is the case study.
- **Phone Follow.** The sheet drops to half (220 ms), the dot rides (600 ms), then the sheet returns to full with b at the anchor y. A tap during the ride cancels and stays at half.
- **Thumbs.** Targets are at least 44px.

## 9. Accessibility and no-JS
- **No-JS.** The prerendered `#page` remains the full editorial document. JS adds `html.field` and moves `#page` into a visually hidden `.sr` region that screen readers still read in order. Field labels are `aria-hidden` duplicates, except the 12 work labels, which are real `<a href="#work-id">`.
- **Focus order.** Skip link, pill, hero nearest links, field (one roving stop), zoom, caption.
- **Layer.** Focus order is close, title, body, nearest work. It is `role=dialog`: non-modal on desktop, modal at phone full. Focus returns to the originating label.
- **Field keys.** Arrows go to the nearest point in that direction (existing). Enter or Space selects, then opens. `[` and `]` cycle bridges with the edge lit, and `f` follows. `0` fits, `+` and `-` zoom, Escape steps out. The live region announces `Nomic AI, bridge .38 to OpenSight, 3 of 3`.
- **Reduced motion.** No drift, ride dot, moiré or axis animation. Morphs become 150 ms fades, and the camera snaps.
- **Contrast.** Text 4.5:1, work points 3:1.

## 10. Architecture delta
- **Reuse:** engine, graph, spring, proofs, render (`reading`, `record`, `runhead`, `page`), prerender.mjs, search ranking, peek, finish, follow.js router and anchor logic, motion.js (`snapshot`, `enter`, `fly`).
- **`figure.js` becomes `field.js`.** A full-viewport canvas for contours, edges, points and the dot, and nothing else. Keep `place`, `spot`, `camera`, `curvePoints` and `build`. Add the level state, drift and heat. The API stays (`show`, `search`, `hover`, `onPick`) and gains `level(n)`, `focusVector(v)` and `pin(rect)`.
- **New `labels.js`.** All field text is DOM for crispness and selection: hero, works, scores, excerpts, territories. Spans move by `transform`, axes are set via `--w` and `--d`. Canvas draws no text.
- **New `contours.js`.** A 72x45 grid, IDW (power 2, 8 nearest) of focus scores, marching squares and Chaikin smoothing. Cached per focus, under 2 ms.
- **New `layer.js`** holds the panel, `morph()` and the scroll spy. **New `nav.js`** holds the pill, index morphs and contact popover.
- **`app.js`** rewires everything. **`style.css`** drops the 12-column spread under `html.field` and keeps it for no-JS.

**Performance.**
- Per frame: 4 ms JS plus 3 ms paint, DPR cap 2. Labels move by transform only, at most 3 animate axes at once.
- Ambient runs at 30 fps and pauses when the tab is hidden, under reduced motion, with the phone layer at full, or after 20s without input (it resumes on pointermove). Interaction renders at 60 fps on demand.

**Stages**, each committed and viewable at `/prototypes/neighbors/`:

**Stage 1: field as home.** Field, in-field hero, territories, hero contours, pill (anchors for now), zoom and fit, no-JS intact.
- Rest, 1440 and 390: no split, statement is the dominant mass, quiet contours, holds as a poster.
- Motion, 10s at 30 fps: drift is visible only across distant frames, the dot keeps schedule, and no label moves more than 1.5px.

**Stage 2: proximity and levels.** Hover, yield, edge draw-on, L0 and L1, axes, the Work and Experience index morph, peek.
- Axis change shifts baselines less than 0.5px.
- No label overlap in any frame of an L0 to L1 sequence.
- Index rows land on one left edge.

**Stage 3: layer, Follow, search.** Layer, morph A, Follow B, search C, Back and Escape interruption, scroll spy, walked path.
- In a Follow sequence the anchored line's y varies less than 2px, and moiré appears only mid-transition.
- Escape at 200 ms reverses with frame deltas under 40px.
- Illumination paints before list rows.

**Stage 4: phone and finish.** Sheet and gestures, phone Follow, contact, résumé, copy, delight, keyboard, reduced motion, a11y, perf.
- At 390 the peek shows the signature chips at rest, and phone Follow frames show the ride between sheet moves.
- Axe is clean, and keyboard-only completes open, Follow, back and contact.
- Reduced-motion frames show no partial transforms.
- The perf trace shows p95 frames under 16.7 ms and idle CPU near 0 after 20s.
