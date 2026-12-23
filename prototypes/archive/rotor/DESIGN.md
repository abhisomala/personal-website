# Rotor: design record

Derived from the shipped build in this folder (index.html, rotor.css, app.js, figures.js). Facts come only from `../../shared/content.js`.

## World
An iPhone on a bus in daylight with VoiceOver on. The VoiceOver rotor, given to everyone: a dial picks a kind of thing (All, Numbers, Projects, Roles, Code, Reach) and a flick steps through every item of that kind across the whole page. The page is one column of real, semantic text. Nothing is drawn that is not also written.

## Tokens
| Token | Black on white | Yellow on blue | White on black |
| --- | --- | --- | --- |
| --ground | #FFFFFF | #10308C | #000000 |
| --ink | #000000 | #FFE14D | #FFFFFF |
| --mute (8:1) | #4F4F4F | #F3DC7C | #CFCFCF |
| --dim (other kinds while dialed, 5:1) | #6E6E6E | #D9C870 | #A8A8A8 |
| --faint (decorative fills only) | #D4D4D4 | #3B57A8 | #3A3A3A |
| caption bar | ink ground, ground text | same inversion | same inversion |

Type: Atkinson Hyperlegible Next 400/500/700/800 for everything, Atkinson Hyperlegible Mono 400/600 for figures, dates and measured timings only. Name 52 to 104 px, weight 800, tracking -0.03em. Body 18 to 22 px, line height 1.45, measure 34em. Figures 38 to 58 px mono.

## The one shared element
The focus cursor: 6 px ink border, 18 px radius, 3 px ground inner ring and 3 px ground outer ring. It lives in viewport space so its stroke never scales. Its rectangle is four springs in content space (stiffness 360, damping ratio 0.68 for position, 0.74 for size), so it overshoots about 4% and carries velocity through any retarget. It is also the keyboard focus indicator inside the document.

## Camera (the magnifier)
Pure transform on the column during flight: `translate(d) scale(z)`, origin 0 0. Pan springs stiffness 70, critically damped. Zoom spring stiffness 60, critically damped, target = fit the item to 90% of the free frame, clamped 1x to 2.4x (1.7x on phones). Dolly: while the subject is far, the zoom target drops to `frameHeight / distance` (floor 0.42x), so long jumps pull back, pan and push in. Native scroll is reconciled once, invisibly, when the camera lands or when the reader takes over (wheel, drag, scroll keys, scrollbar). Other scrolls are ignored, so the camera never drops its subject. The column is a compositor layer only while moving, then re-rasters crisp at the final zoom.

## Dial
Six detents at 60 degrees. Drag tracks the pointer angle 1:1 with magnetic detents (displayed u = raw - 0.42/2pi sin(2pi raw)). Release projects 0.2 s of angular velocity, rounds to a detent and settles on a spring (stiffness 230, damping ratio 0.56, about 8% overshoot). Labels are engraved on the ring and turn over on the lower half. Wheel steps one detent per notch, [ and ] step, 0 to 5 jump, two-finger twist anywhere turns it (a pinch is left to the browser). Detent crossings tick (opt-in sound) and vibrate on Android. The hub flicks: down is next, up is previous, matching VoiceOver.

## Numbers
The Numbers kind walks `copy.numbers` in its curated order, so the camera flies between sections. Each figure is parsed from its string into a trend renderer: damped needle gauges (900ms to 500ms linear, 74x to 1.07x log), an AUC needle that falls from 0.761 to 0.512 with the 0.58 to 0.64 band held, a 250x time-compressed race for about 10 minutes against under 60 seconds, unit dots (1 dot = 1,000 people, partial last dot for 37,976), ratio bars, a $100,000-per-block stack, a rank row for Top 3, and a 100,000-cell pixel field. Every figure's static state already shows the trend (ghost needle, faint before-bar). With sound on, the latency figure plays two chime pairs, 900 ms apart and then 500 ms apart.

## Synthetic, labeled on the page
Pixel field positions, the Wildfire spread simulation, ROC curve shapes (drawn to match the repo's AUCs), the race's compression, and the open "plus" marks. The OpenSight loop on this page is a local matcher, labeled as a stand-in for Gemini on Vertex AI. Its stage timings are measured live in the browser and describe this page, not OpenSight.

## Accessibility
Semantic sections, headings and links; real skip links; one-tap Résumé, Experience, Projects, Contact; the dial is an ARIA slider; caption mirrored to a polite live region; custom gestures use pointer events only (two-finger twist uses touch events and never blocks a pinch); keyboard shortcuts can be turned off in settings (WCAG 2.1.4). Reduced motion: cursor jumps, camera snaps, no overshoot, figures show their final state, the agent steps with short dwells.

## Provenance
No raster assets ship. Every figure is SVG or canvas generated at runtime from content.js. Fonts load from Google Fonts. The favicon is an inline SVG of the cursor.
