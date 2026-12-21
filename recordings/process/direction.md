# Build direction: DEPTH OF FIELD (Delta, rebuilt in real 3D space)

## Scores (1-5: 5s test / transfer / motion=meaning / work as spectacle / feel / composition / floor)
- **Delta 27.** Strongest idea: only he has these numbers and the Algae drop. But it is a stat slideshow. The name is 11px, so the 5-second test fails. Before-grey is muddy. On mobile the numerals wrap ("<60 / s"). Algae shows 0.500 instead of 0.761 (bug). The flying index numeral overlaps labels. Flat, no atmosphere.
- **Resolution 21.** Best hero and most atmosphere. But text turns to mush mid-transition (d2, d5, m5), plus a chip nav and a generic poster. Legibility friction is fatal.
- **Stitch 19.** The stitched cube is the most beautiful frame (m1), but it is an abstract 3D demo. Text collides with cubes (d7, m5), and the work is never the spectacle.

**Winner: Delta.** Keep its core truth: *each piece of work is a measured change, and motion performs that change.* Change three things to make it exceptional:
1. **Real 3D space, one camera.** One dark corridor in depth, with each measurement a monumental slab of type. Scroll dollies the camera through the before value to the after value waiting behind it. Nothing slides in, everything was already there in the distance.
2. **Scroll, not hold.** Scroll, swipe and arrow keys drive everything through a spring. No hold friction, no spring-back.
3. **He leads.** Open on his name at monument scale, with the first delta far down the corridor behind it.

Build it in **DOM with CSS 3D**, not WebGL. Type stays crisp and accessible, the font axes animate natively, and there is no no-WebGL case to handle. The only canvas is the Wildfire dots.

## Architecture
- `index.html`, `main.js` (ES module, imports `../shared/content.js` or a copy at the final path), `style.css`. No libraries.
- The document is a normal tall page. Each chapter is a `<section>` with real headings and text, height `N×100svh`. One `position:fixed` **stage** (`perspective: 1100px; perspective-origin: 50% 45%`) holds a `world` div. `aria-hidden` covers only the decorative duplicates. The readable text is the section DOM, positioned into the stage.
- Global scroll gives `s` (0..total). Each chapter maps its range to local `p` (0..1). Camera: `world.style.transform = translate3d(0,0, camZ)` with `camZ = spring(targetZ)`, k=170, c=26 (critically damped, settles in about 350 ms). Velocity from the spring drives fog density and a subtle `wdth` squeeze on in-flight numerals (max -12 units). Motion responds to speed.
- Object placement: chapter *i* sits at z = −i×2400px. "Before" slab at chapterZ, "after" slab at chapterZ − 600. Fog: per-slab `opacity = clamp(1 − (dist−300)/2200)` plus `filter: blur()` only when dist > 1400 (cap 6px, desktop only).
- Only `transform`, `opacity` and `font-variation-settings` animate. `will-change` only on the active ±1 chapter. Slabs beyond ±2 chapters get `visibility:hidden`.

## Scene script (scroll budget in viewport heights)
**0. Hero (1.5vh).** "Abhijit Somala" at z=0, left aligned in the bottom third. Under it: "ML researcher at Cornell, founding engineer", then his line from content.js. Far behind (z=−2400), fogged: **10 min**. At 1.4 s, the camera nudges 220px toward it and settles (450/600 ms). That teaches the dolly. On scroll you fly past the name with true parallax, never a fade.

**1. OpenSight (2.5vh).** The before slab is **10 min** (wdth 150). At p 0.35–0.6 it splits along its baseline (two clipped copies, top lifts 40vh, bottom drops), and you fly through the gap. Behind waits **<60 s** (wdth 62), rolling in as an odometer, with a signal hairline timer filling beneath. Text settles beside it: the label, the content.js fact sentence, the GDG Top 3 award, the GitHub link, and the why line ("Screen readers describe a page, they don't act on it.").

**2. CoMSAIL (2.5vh).** **74x** is built from 8 tiles (a 4×2 grid of clipped copies). Each tile sits at a different z (±160px) with a slight rotation, so the seams are visibly wrong. As p rises the tiles converge to z=0, the hairline seams fade, and the glyph re-sets to **1.07x**. Stitching is literally performed. Then: "Seam error vs real data, across 64 test volumes", the diffusion-model sentence, and the honest line "Found a training method that removes seams but costs about 15% accuracy at large scale."

**3. Algae Bloom (2.5vh), the honesty beat.** **0.761** rises toward the camera with weight (scale 1→1.06, label "in-sample, inflated"). At p 0.55 it cracks: a 6px horizontal shake over 120 ms, then it falls down the y axis and away in z (520 ms, `cubic-bezier(.55,0,.75,.06)`). **0.512** lands in honest-blue, labelled "unseen states, chance is 0.500". The resting caption: "Cross-state AUC 0.58–0.64. I report it." This is the most important frame on the site. Hold it 0.8vh of scroll before releasing.

**4. VT NLP (1.5vh).** **0 → 40%+**. "No baseline" is set as an empty slab outline (a stroke-only numeral "0"). The camera passes through it and **40%+ MAP** fills solid. Under it: "10-person team. 45,000 users in production."

**5. Wildfire (1.2vh).** No before. **100K+** is set in dots: a 2D canvas samples the glyph mask with about 1,800 dots (desktop) or 700 (mobile), placed at varied z on 4 depth planes, and they converge into the numeral as you pass. Not a simulation, the number is made of data points. Caption: "NASA environmental data points", plus the facts from content.js. Its dates are Sep 2023–Jul 2024.

**6. Seren[ad]e (1vh).** Text only, no invented number. The title is set huge, with "[ad]" in signal orange sitting 80px forward in z, so it separates from "Seren e" as you approach and re-seats. The one-line description comes from content.js, Oct 2026.

**7. Experience: the ledger floor (2vh).** The camera tilts down (`world` rotateX 0→58deg over p 0–0.3) onto a floor of role rows receding into fog. The nearest row is the most recent: CoMSAIL, Stealth EdTech (900ms→500ms, never named), Rebase Labs, Armada, VT NLP (with its earlier role), Nomic AI (250k+). Each row: mono dates, role, org, and a metric only if content.js has one. The floor slides toward you. The nearest row lifts 24px in z. At p 1 the camera tilts back level.

**8. Education + Awards (1vh).** One plate: "Cornell University, B.S. ORIE, expected May 2029", with "Transferred from Virginia Tech (Computer Engineering)." Awards are a typographic list in depth, all 6 from content.js, each one line, staggered at z steps of 60px.

**9. Public impact (2vh).** **$1.7M+** and **37,976 students** roll up together (odometer, 900 ms), with "permanent Virginia law" in signal. Then VSAS as a delta, **40 → 88** students and 4 bills, plus the 550% FLL line and "100+ legislators, 107 meetings."

**10. Contact (1vh).** The corridor ends at a wall. "you" resolves (odometer) to **somala.abhi@gmail.com** at the largest size that fits. Click copies it, with a signal hairline and an aria-live "Copied". GitHub and LinkedIn sit below.

## Type
- Display numerals and the name: **Anybody** variable (self-host woff2, OFL). Numerals use wght 700–800 with wdth 50–150. The name uses wdth 88, wght 650.
- Reading: **Sentient** (Fontshare CSS, 400/500). Labels: **Martian Mono** (self-host, 400, uppercase off, tracking 0.02em).
- Scale:
  - name `clamp(64px, 11.5vw, 184px)`, line-height 0.9, tracking −0.02em
  - numeral `clamp(96px, 24vw, 380px)`, line-height 0.82, `white-space:nowrap`
  - chapter title `clamp(28px, 3.2vw, 48px)`
  - fact `clamp(18px, 1.6vw, 24px)`, line-height 1.35, max 34ch
  - why `clamp(16px, 1.25vw, 19px)`, muted
  - label 12px (mobile 11px) mono
- **Fit rule:** after fonts load, measure each numeral. If it is wider than 88vw, lower `wdth` until it fits, then fall back to font-size. A numeral never wraps.

## Palette (dark only)
Ink `#0B0B0C`. Fog `#141416` (radial vignette center to edge). Paper `#F2EFE8`. Before `#8A847B` (≥4.5:1 on ink, replacing #5E5A54). Muted text `#A8A29A`. Signal `#FF4A1C`, used only for committed or after state, timers and focus rings. Honest-blue `#8DB4FF`, Algae only. Grain: an SVG feTurbulence overlay at 4% opacity, static.

## Motion constants
- Camera spring k=170, c=26. Hero nudge 450/600 ms `cubic-bezier(.16,1,.3,1)`.
- Odometer 520 ms, 30 ms stagger, `cubic-bezier(.2,.8,.2,1)`. Impact roll 900 ms.
- Text settle: opacity plus 16px y, 600 ms `cubic-bezier(.16,1,.3,1)`, 70 ms stagger, max 4 items.
- Index FLIP (resolved after numeral to nav slot) 700 ms `cubic-bezier(.2,.8,.2,1)`. Fire it only once the chapter's p crosses 0.95, and the source must be the after slab's current rect.
- Crack 120 ms, fall 520 ms. Fog follows velocity. Nothing loops or moves at rest, except the hero nudge.

## Navigation
- Top-left: "Abhijit Somala" (small, links to top). Top-right: `somala.abhi@gmail.com` as a plain link. It is always visible, so time to contact is under 2 s.
- Top-center **index**: one slot per chapter, holding the before value until resolved, then the after value in signal (via the FLIP). Labels: OpenSight, CoMSAIL, Algae, VT NLP, Wildfire, Seren[ad]e, Work, Impact, Contact. Click jumps there: a fast spring dolly (k=60, about 900 ms) with chapters in between fogged at 0.15 opacity. It is a flight, never a cut.
- Keys: ArrowDown, ArrowUp, PageDown and Space go to the next or previous chapter's rest point. Home and End work too. Tab order follows the DOM, and focusing an element scrolls its chapter to rest. A skip link goes to `#content`.
- Mobile: the index collapses to "03 / 10 Algae". A tap opens a full-screen list of links.

## Mobile (390×844)
- Same corridor: perspective 800px, chapters 1600px apart. Name on two lines. Numerals follow the fit rule, with facts below them, never beside.
- CoMSAIL tiles 2×2, 700 Wildfire dots, opacity fog only (no blur). Touch scroll stays native, and the spring smooths only `camZ`.

## Reduced motion / no-JS / fallback
- Reduced motion: normal document flow with no camera. Each delta is static ("10 min → <60 s", before muted, after signal). Algae shows all three labelled values. 150 ms fades, instant index jumps.
- No JS, or no `preserve-3d`: the same static document. The DOM is the source of truth.

## Failure modes, ranked
1. **Slideshow feel.** Continuous camera, everything pre-placed in depth, parallax in every frame.
2. **Name or role unclear at 5 s**, or contact takes over 10 s.
3. **Numeral wraps, clips or overlaps.** Test at 320, 390, 768, 1440 and 1920.
4. **Factual drift:** anything not verbatim from content.js, naming the startup, em dashes or semicolons.
5. **Blur at rest.** The focal plane must be perfectly sharp. Snap to integer px at rest.
6. **Jank:** rect reads per frame, multi-layer blur, more than 3 live chapters. Target 60 fps on Intel UHD at 1440.
7. **Chrome creep:** no panels, chips, cards, progress bars or custom cursors.
8. **Scroll hijack.** Never block the wheel.
9. **Gimmick drift.** An effect stays only if it performs its fact.
10. **Accessibility:** one h1, an h2 per chapter, signal focus ring, AA contrast.
