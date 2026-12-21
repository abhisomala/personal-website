# Raised Dots: design record

Derived from the shipped build, not from intentions.

## World
A sheet of heavy Braille paper on a grey desk, lit by one low lamp that is the visitor's pointer (tap or tilt on phones). Relief exists only where a real embossed sheet has it: Braille and tactile figures. All UI chrome is ink on paper: no extruded buttons, no inner shadows, no glow.

## Tokens
| Token | Value | Use |
| --- | --- | --- |
| paper | #EEF0EE (lit in shader, floor luminance kept at or above 0.57) | sheets, tabs, lamp slip |
| relief shadow | #8C969B tint, cast and attached shadow multiply | Braille and figure shadows |
| highlight | #FFFFFF | lamp side of dots, varnish gleam |
| ink | #1B2125, secondary #3A4348 | all text |
| link ink | #2246C7 | links, printed letters under the finger, focus ring |
| desk | linear grey, ambient 0.30 | around the sheet |

Type: Luciole 400/700 only (self-hosted, CC BY 4.0, see fonts/PROVENANCE.txt). Display name clamp(52px, 8.6vw, 128px), sheet headings 36 to 60px, body 17px, captions 15px. No mono, no all caps.

## Braille
UEB grade 1, generated in braille.js from a letter table plus capital, capitals-word, numeric, grade 1 symbol, accent (acute) and punctuation rules. A self-check of 22 known strings runs before anything renders and throws on mismatch. One 6-bit mask per cell drives the relief dots, the ink printed under the finger, the slider's aria-valuetext ("b, dots 1 2") and the Unicode transcription table. Real proportions: pitch 2.45u, row 4u, dot radius 0.36u, height 0.22 to 0.3u. Flagged on the page: "Braille: UEB grade 1, pending check by a Braille reader."

## Rendering
Raw WebGL2, two passes (gl.js). Pass 1 rasterises paper sheets (grid mesh with curl displacement) and instanced relief primitives (dot, raised line, textured box: plateau, stipple, lines, grid, outline) into an RGBA16F height buffer at screen resolution, every frame, so scroll and transitions stay in sync with the DOM in the same rAF. Pass 2 lights it: finite-difference normals, an 18-step geometric heightfield march for soft shadows with a lamp-size penumbra, cavity and sheet-edge occlusion, paper fibre micro-normals from a runtime tileable texture, inverse-square lamp falloff on 3D distance. Channel G is varnish: almost no height, smooth (fibres suppressed), glossy, so a low lamp shows the embossed data layer and a high lamp shows the varnished model layer. Render on demand only, paused when hidden, DPR clamped to 2 with a step-down tier.

## Motion
- Sheet pull: a sheet slides out from under the tab rail (right edge on desktop, bottom edge on phones), its leading edge curls by spring velocity and casts a moving shadow. Springs (k 150, c 23) retarget mid-flight. Skipped sheets fan in or out 55ms apart. Reduced motion: instant swap, no curl.
- Lamp: spring-followed pointer (k 240), one intro sweep across the name (2.4s), skipped under reduced motion and cancelled by any input. Hold lamp pins it.
- Reading: pointer or finger on a Braille line drops the lamp to 34px beside the cell and prints the cell's ink above it, fading 2.6s after release.

## Figures
| Figure | Embossed (low lamp) | Varnish (high lamp) | Synthetic |
| --- | --- | --- | --- |
| CoMSAIL seam plate | contour field, ridged seams on Before | none | field texture |
| Stealth EdTech latency | grid bar 900ms, stipple bar 500ms, tick scale | none | no |
| VT NLP | 10 rings, 40%+ in display Braille | none | no |
| Nomic | scattered points | cluster outlines | all points |
| OpenSight | 4 stages, agent fan-out, arrow into stippled page | one request's path | no |
| Wildfire | fuel stipple, burned hatch, front ridge, detections | next front | all of it |
| Algae Bloom | axes, chance line, stippled 0.58–0.64 band, 0.512 ring | 0.761 curve and mark | curve shapes |

## Finish review (self, against the contract)
- Thesis, world, first viewport, signature, tabs in ink and Braille: met.
- Accessibility: all content is semantic DOM, Braille relief aria-hidden except the name slider, inert inactive sheets, focus moves to the new sheet heading, aria-live announcements, AA contrast measured on rendered pixels (darkest paper under link ink 4.5:1 after the ambient floor fix).
- Known gaps: Braille transcription unverified by a Braille reader. Seam plate only catches horizontal drags on touch (pan-y kept for scrolling). Phone tab labels drop their Braille for width. Scroll-linked relief can trail native scrolling by one frame on some engines.
- Verdict: ship as a challenger prototype.
