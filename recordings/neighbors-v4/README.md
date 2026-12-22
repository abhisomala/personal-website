# Neighbors v4 release candidate: evidence

Recorded in headless Chromium with software GL (swiftshader). Clips are 24 fps encodes of DevTools screencast frames, so timing is approximate. They were not reviewed frame by frame. Stills were reviewed.

Files: `desktop.webm`, `phone.webm`, desktop-1..9 and phone-1..5 stills, `kin-ripple.png`, search stills (meaning query as a point on desktop, stored-query chip and keyword on phone).

## Measured (same harness before and after, baseline = commit f7faaa0, 4x CPU throttle, software GL)
- Hover sweep p95: 51-57 ms before, 52-55 ms after. Open and close a case study p95: 47-49 ms before, 50-53 ms after. Parity, not an improvement. Real-GPU 60 fps not measured.
- Keyword search per keystroke including layout: p50 2.6 ms, p95 4.1 ms (93 keystrokes).
- Search relevance: right sentence in the top 3 for 10 of 10 representative queries (6 of 10 before aliases were added).
- Overlap and overflow audit (rest, neighbourhood, case study) at 320, 390, 768, 1440 and a 640x400 (200% zoom) window: no horizontal scroll, no clipped text, no text under 14px. One 3 px box overlap between the opening line and a score chip at 768 rest.
- Text contrast: AA everywhere measured except the decorative territory watermarks and the disabled fit button (both exempt).
- Phone: field labels get a 44 px hit area through invisible padding.

## Independent critique (Opus, stills plus a fact sheet for motion), before the last fixes
Typography 7, navigation 7.5, search 7.5, motion 8, originality 8.5, mobile 6 (baselines 5, 6, about 4, not assessable, 8, 5). The 9 target was not reached. Fixes made after it: keyword rows no longer show a meter, stored-query chips show the toggle as on, the meaning meter scales .20 to .60, zoom controls hide during search, and a 200% zoom window stacks the statement over the field.

## Known limits
- Phone opening view: the cluster sits in one band and the lower third of the field is sparse, with some label collisions on the right. Needs a retune of the field solver.
- Follow on phone drops the sheet from full to half (follow.js).
- The Supahero, Watermelon and Design Spells research was not available: ui.watermelon.sh does not resolve, and the other two pages returned no CSS. No principles were extracted from them.
- The meaning model download (23 MB) was verified once in the sandbox. Motion quality was judged from stills and measurements, not from watching the clips.
