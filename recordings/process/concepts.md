# Three interaction concepts

Shared rules: content.js is the only source of facts. Copy is in the first person, with no em dashes and no semicolons. The stealth startup is never named. Real DOM text is always present and in the accessibility tree, and canvas/WebGL is `aria-hidden`. No side panels, chips or card grids. The work is the spectacle.
Fact conflict to resolve before build: PRODUCT.md says Algae "0.58-0.69 and nothing higher", content.js says cross-state 0.58–0.64 and in-sample 0.761. Use content.js (newer, reconciled) and label 0.761 as "inflated".

---

## A. DELTA: the portfolio is a sequence of before/after numbers you physically compress

**Idea.** Every piece of his work is a transformation he measured: 10 min to <60 s, 74x to 1.07x, 900 ms to 500 ms, 0 to 40%+ MAP. Each one is set as a wall of type, and the visitor makes the change happen.

**First 5 s.** A black screen. Small top left: "Abhijit Somala / ML researcher at Cornell, founding engineer". Center, at 24vw: **10 min**, ultra wide. Under it in one line: "Hold to run it with OpenSight." The first delta plays once on its own after 1.2 s, so a passive visitor still sees the idea.

**Signature interaction.** Press and hold anywhere (pointer, Space or touch). Scroll and wheel drive the same progress `p`. As `p` goes from 0 to 1, the numerals squeeze along the variable width axis (150 to 50), the digits roll like an odometer into **<60 s**, a hairline timer underneath fills, and the fact sentence types in beneath. If you release early, it springs back: the change has to be earned. At `p = 1` the finished numeral shrinks and flies up into a running index at the top edge (spatial continuity: the number becomes the nav item), and the next "before" rises from below.
**Honesty beat:** with Algae, holding makes **0.761** climb with a satisfying weight, then it cracks and falls to **0.512**, tagged "chance level". The final value is **0.58–0.64**. "Limits included" becomes something you feel.

**Content.** Projects: OpenSight, CoMSAIL (74x→1.07x), Algae, Wildfire (100K+ NASA points, a counter with no before) and Seren[ad]e (text only, no invented number). Experience: a ledger strip of roles, each showing the delta it owns (VT 0→40%+ MAP, 45k users, stealth 900→500 ms, Nomic 250k+). Rebase and Armada appear as text lines, with no fake numbers. Impact: $1.7M+ and 37,976 students roll up together. Contact: the last "before" is the visitor's empty inbox line, and holding resolves it to `somala.abhi@gmail.com` (copied to the clipboard), with GitHub and LinkedIn beneath. The index numbers at the top are the navigation. Click one to rewind to it.

**Palette.** Ink `#0B0B0C`, paper `#F2EFE8`, before-grey `#5E5A54`, signal `#FF4A1C` (the timer line and committed state), honest-blue `#8DB4FF` (only for the Algae drop).
**Type.** Anybody (Google, variable wdth 50–150, wght) for numerals. Sentient (Fontshare) for sentences. Martian Mono (Google) for units and labels.

**Mobile.** Each delta fills the screen. Hold with your thumb anywhere, or swipe up to scrub. Completion fires `navigator.vibrate(12)`. The index becomes a top strip that scrolls horizontally.
**Reduced motion.** No squeeze or roll. Each delta shows "10 min → <60 s" statically. Sections change with a 150 ms crossfade. The hold becomes a "Show result" button.

**Prototype spec (single HTML, no libraries, about 400 lines).**
- 3 deltas: OpenSight `10 min`→`<60 s`, CoMSAIL `74x`→`1.07x`, Algae `0.761`→`0.512` (then a 0.58–0.64 caption).
- State: `p` (0..1). The target is 1 while holding, or comes from wheel/touch-drag accumulation. Integrate with a critically damped spring (k=90, d=19) in rAF.
- Numeral: `font-variation-settings: "wdth" lerp(150,50,p), "wght" lerp(800,600,p)`. Each character is a span column of glyphs, translated in Y for the odometer, with staggered 30 ms per column.
- Algae: p 0..0.6 raises the value toward 0.761 and scales it 1→1.06. p 0.6..1 snaps it down to 0.512 with a 6px shake and the blue color.
- At p≥0.999: lock, FLIP-animate the numeral into an index slot in the top bar (measure rects, transform, 700 ms, `cubic-bezier(.2,.8,.2,1)`), and bring in the next delta from translateY(40vh).
- Keyboard: Space/Enter hold, Left/Right navigate the index. `aria-live="polite"` reads the full sentence on completion.
- `prefers-reduced-motion` branch as above.

**Biggest risk.** It becomes a stat slideshow. Holding feels like friction, and the story of who he is gets lost between numbers. Mitigations: autoplay the first one, let scroll drive everything, and write a one-sentence "why" for each delta.

---

## B. STITCH: a sculpted volume of chunks you fly through, seams closing as you arrive

**Idea.** Taken from CoMSAIL. The site is one large object built from cubic chunks, the way his diffusion model stitches 64³ volumes. Each chunk holds a piece of his work, and arriving at one makes its seams disappear.

**First 5 s.** A dark void. A 4×3×2 block of marbled translucent cubes hangs slightly apart and misaligned. Their inner patterns do not match, so the seams are visible. As the name sets in large type at the bottom left, the cubes pull together and the marbling becomes one continuous flow. A small readout counts `seam error 74x → 1.07x`.

**Signature interaction.** Scrolling moves the camera along a spline through the volume. The chunk you approach drifts apart slightly, then reseals as you enter it. Its faces dissolve into a full-bleed DOM page for that project. Going back pulls the camera out, and the chunk closes behind you. Because it is one camera in one world, every transition is a physical flight.

**Content.** Each project and role is a chunk, with the flagship chunks larger. Impact (STEM+C, VSAS) is the base layer. Contact is the single solid chunk at the end of the spline. A small minimap of the volume's silhouette sits top right and acts as navigation.

**Palette.** Void `#070A10`, stone `#1A2230`, marble `#9FB3C8`, seam glow `#6CF2C2`, text `#E8EEF5`.
**Type.** Panchang (Fontshare, wide) for the name and titles. Switzer (Fontshare) for body. JetBrains Mono for readouts.

**Mobile.** A 2×2×2 volume, scroll-driven, DPR capped at 1.5. **Reduced motion.** A static stitched render as the hero, sections as normal pages with fades. **No WebGL:** the DOM pages alone.

**Prototype spec (three.js via importmap, about 450 lines).**
- 24 `BoxGeometry` chunks with a custom `ShaderMaterial`: 3D fbm noise sampled at `worldPos*freq + seed*(1-stitch)`. When stitch=1 every chunk samples the same field, so the seams vanish. Edges get fresnel plus seam glow scaled by `(1-stitch)`.
- Intro: animate stitch from 0 to 1 over 2.4 s while chunk offsets ease to the lattice. Bind the counter to stitch (74 → 1.07, log interpolation).
- One fly-in: click or Enter on the OpenSight chunk. Its local stitch drops to 0.6 then back to 1, the camera tweens into it over 1.4 s, the FOV widens, and the DOM section fades in once the camera passes through the face. Esc returns.
- Cap at 60 fps with a single draw per chunk and no postprocessing.

**Biggest risk.** It reads as a generic "abstract 3D tech demo". The person disappears behind cubes, and it is a cousin of the rejected Catchment. It is also the heaviest GPU cost.

---

## C. RESOLUTION: you see him through a coarse sensor, and attention sharpens it

**Idea.** His work is about what tools fail to resolve: screen readers that cannot act, and MODIS 500 m pixels that miss small lakes (81% of bloom events sit on waterbodies CyAN cannot reliably resolve). The site is rendered through a sensor, and the visitor's attention is what raises the resolution.

**First 5 s.** A full-screen mosaic of 48 px blocks in false-color greens. A shape that might be a name. Within 1 s the blocks step down 48→24→12→6→1 in audible-feeling quantized jumps, and **Abhijit Somala** snaps sharp with his line. The edges of the viewport stay coarse.

**Signature interaction.** Resolution follows attention and stillness. The band at the center of the viewport and the area around the pointer are sharp. Fast scrolling coarsens everything in proportion to velocity, which acts as motion blur made of sensor pixels. When you stop, the content resolves in quantized steps. Dwelling 600 ms on a project expands it in place, and its sub-content resolves outward from the pointer.
**Honesty beat:** the Algae section never resolves past 12 px blocks in its imagery band. The caption, always sharp, reads "Cross-state AUC 0.58–0.64. The binding constraint is sensor resolution."

**Content.** A single tall composed poster, with the projects as large sections. Experience is a dense timeline that only becomes sharp under focus. Impact appears as two huge sharp figures. Contact is the only region that is always full resolution. Navigation is a five-word index at the bottom. Clicking it whips the scroll, and the speed-mosaic itself becomes the transition.

**Palette.** Field `#0E1A14`, mid `#2F4A3E`, bloom `#C8F25A`, paper `#F4F1EA`, water `#5B8FA8`.
**Type.** Zodiak (Fontshare) for display. Gambetta (Fontshare) for reading. Martian Mono for sensor labels.

**Mobile.** The center band is sharp, the edges coarse, and swipe velocity drives the mosaic. **Reduced motion.** Always sharp. Only the Algae imagery stays pixelated, because that is content, not motion. **No WebGL:** plain DOM.

**Prototype spec (WebGL1 fullscreen quad, no libraries, about 350 lines).**
- Typeset the page into an offscreen 2D canvas (per viewport, redrawn on scroll), uploaded as a texture. The real DOM sits underneath at `opacity:0` but is still focusable, and focus scrolls to it.
- Fragment shader: `block = mix(coarse, 1, focus)`, quantized to {48,24,12,6,3,1}. `focus = max(centerBand, pointerFalloff(dwell))*(1-clamp(velocity/k))`. Sample at `floor(uv*res/block)*block`, and tint toward the palette ramp when block>1.
- Intro step-down at 140 ms per step. Algae rect clamps block≥12.

**Biggest risk.** Legibility friction. A recruiter reads blur and leaves. The DOM-to-canvas text also costs crispness and performance. Rule: anything static near center must be fully sharp within 300 ms.

---

## Prediction

**A (Delta) is strongest.** It passes the transfer test hardest: no other engineer has these numbers or the Algae drop. The motion carries the meaning, because the squeeze is literally "how much faster" and the crack is literally "limits included". It is the cheapest to make 60 fps and accessible, it works natively on mobile with a thumb hold, and his work is the spectacle at 24vw. **C** is the dark horse with the most atmosphere. **B** is the most likely to collapse into a demo. If A wins and lacks depth, borrow one idea from B: a single 3D moment of real camera travel between the index and a project.

## Judging criteria (score each prototype 1–5)
1. **5-second test.** A cold viewer can say who he is and one thing he built.
2. **Transfer test.** Swap in another engineer's content. Does it still work? It must not.
3. **Motion is meaning.** Freeze the motion. Does the understanding drop? It should.
4. **Work as spectacle.** The largest, most beautiful object on screen is his work or his name, never chrome.
5. **Feel.** The hold or scroll has weight and interruptibility. Nothing feels like a spinner.
6. **Composition and type** at 1440 and 390 widths. Screenshots look art-directed with no UI chrome.
7. **Floor.** 60 fps on a mid laptop. Keyboard and reduced-motion parity. Time to contact under 10 s.
