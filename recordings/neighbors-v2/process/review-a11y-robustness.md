# Review: prototypes/neighbors @ b8fcdac (real Chrome, Windows, channel chrome). Scripts: pw-portfolio/rv2/*.mjs

Totals: HIGH 1, MED 7, LOW 8.

## 1 FACTS: PASS
- All 12 case studies, 4 sections, field labels/stage text dumped and checked: 0 em dashes, 0 semicolons, no rhetorical questions in visible text/aria/alt. Every line >35 chars matches content.js apart from generated UI strings (scores, aria labels, captions). Algae: 0.761, 0.512, 0.58-0.64 shown together in case study, Fig 2 and Resume. Excerpts are verbatim prefixes (ellipsized). Dates/roles match (VT NLP Dec 2025-May 2026, earlier Aug-Dec 2025).
- Stealth startup real name: I do not know it, so could not grep for it. Only the generic "stealth EdTech" appears in visible text/aria (clean). Ask the author to run their own grep for the real name.
- LOW: Work section (sections.js) numbers/orders works by similarity (Algae 01, OpenSight 04) while the prerendered/no-JS list is OpenSight 01. Inconsistent ordering between views.

## HIGH
H1 Hidden prerendered page is in the tab order. index.html `.spread` (#page) stays focusable when the field is on. After the 13 labels, zoom, "My opening line", Tab walks ~35 off-screen links (Work, Experience, every project, nb links, mailto, Print) with no visible focus (tabtrace a2.mjs: stops 26-59, in:false). Inside an open Section dialog on desktop Tab leaves the dialog after 8 rows straight into the invisible page. Also nav/search sit AFTER 13 field labels in DOM order, so keyboard users need ~15 Tabs to reach Work/Résumé/Contact/Search (brief: direct access without forcing exploration).
Repro: load, press Tab 30 times. Fix: when `html.ready`, set `inert` (or `hidden` + aria-hidden is wrong for SR; prefer keeping it SR-visible via `.sr` but `tabindex=-1` on its links/buttons) on `.spread`; move header/nav before #field in DOM (or give skip links "Skip to navigation"); make sections `inert` the rest of stage and trap focus, or aria-modal true plus inert siblings on desktop.

## MED
M1 Blocked/failed embeddings.json: whole field disappears, page falls back to the old static-left/empty-right editorial layout with an empty right column and a caption describing a "ringed point" map that is not there; no Résumé link, no search (Search buttons stay disabled in stage). Console errors x2 (expected). Brief expected field still working. engine.js:31 / app.js:33. Fix: say "Map unavailable" in the plate, drop Fig. 1 caption in fallback, add Résumé link to masthead, or ship a small inlined layout fallback.
M2 Phone: case study then Section leaves everything un-inert while Section has aria-modal=true. follow.js:267 `layer.hooks.closed` sets `el.inert=false` for all `#stage > *` after sections.hooks.opening set them inert. Repro (390x844 touch): `#work-algae` then `location.hash='#experience'`; `#stage > *` inert list is [] (fresh `#experience` load is correct). Fix: in layer.hooks.closed call reinert() / skip when sections.isOpen.
M3 Phone touch targets: field labels are 19-22px tall with no hit slop (tap 14px off a 19px label misses: ph.mjs); zoom buttons 32x32 (and "fit" 43x32), "My opening line" 34px, name link 24px; at 320px the dock Search button is 23x44. Fix: pad hit areas to 44 with ::after/`min-height` or canvas catchment radius >=22px; zoom buttons 44.
M4 Phone neighbor chips collide at 390 and 320: chips shrink and overlap, third chip score clipped (".3"), mark diamonds sit on neighbour borders (m390-chips.png, m320-case.png). Fix: `flex:none` + horizontal scroll with snap, or 2 line wrap.
M5 Perf at 4x CPU throttle (pf.mjs): hover sweep p50 27.8ms p95 146ms (29/98 frames >50ms); open case study p95 271ms max 514ms; Section open p95 215ms; search type p95 90ms; pan p95 29ms, zoom p95 42ms, Follow p95 28ms (fine). Idle is good: 0 rAF in 20s untouched; ambient loop ~25fps for 20s after last input then sleeps (field.js:251-266). Fix: hover work in field.js pointermove (labels re-layout / proximity) is the hotspot, throttle to rAF and avoid layout reads; compositing-only for layer open (animate transform/opacity, no width/height).
M6 Contrast: excerpt text `.xl.on` (Newsreader 12.5px, 3.87:1 on paper) fails 4.5:1; disabled "fit" 2.49 (exempt). Everything else DOM-measurable passed (opacity-0 items ignored). Canvas-drawn edge scores/ghost not testable by DOM, check by eye. Fix: darken excerpt colour to >=4.5:1 or raise to 14px.
M7 200% zoom (720x450 CSS): figcaption overlaps zoom controls and "fit" collides with caption text; labels pile in the left 245px strip (z200-case.png). 320px has no horizontal overflow. Fix: hide figcap under ~480px height or move above controls.

## LOW
L1 Unknown hash while a case study is open (`#work-opensight` then `#/y`): hash changes, layer stays open, title/state unchanged (mismatch URL vs UI). Section case closes properly. follow.js popstate/hashchange.
L2 document.title not updated for sections (stays "Seren[ad]e ..." while Contact open over a case study); section opens on top of an open case study on desktop (both visible).
L3 Enter on a field label moves focus to BODY for ~1s while layer opens (focus lost; then H1 focused). Section to case-study link click leaves focus on BODY. Fix: move focus synchronously to the layer/h1.
L4 aria-labels read brackets: "Seren[ad]e" (screen reader says bracket). Add `aria-label="Serenade"` plus visible bracketed name.
L5 Ambient motion is zero until the first pointer/key input (idle rAF count 0), so first resting screen is static. Acceptable perf-wise; consider a one-time gentle intro drift.
L6 Desktop layer: role=dialog with aria-modal=false and inert only on statement/dock; Tab can reach field labels behind (by design as non-modal), but Escape/focus return works at all levels (verified: Esc closes layer -> neighbourhood -> home, focus returns to label).
L7 Possible stale Contact underline in nav after resize+hash spam (seen once in resize.png, not reproducible in nv.mjs). Check nav.setActive on closing paths with settleAll.
L8 `aria-live` announce on canvas arrow keys: Enter announces neighbourhood, arrow moves not checked as announcing (live empty after arrows). Add announcement of focused sentence/work.

## Verified OK
Hashes '', #/x, #1, %E0%A4%A, #work-nope, #work, #experience, #resume, #contact, #top: no console errors, hash cleaned. Back x6 / Forward x10 spam, 14x Follow spam, 20x hash spam, resize 1440->390->844x390->1440 mid-transition: no errors, consistent end state. 60-step soak + 15 search open/close: listeners 91->91, nodes 1100->1108, heap 3.2->3.4MB, no growth. Blocked fonts: fallback fine, no errors. No JS: prerendered page readable (old split layout, "Map unavailable without JavaScript"). Reduced motion: only 120-150ms opacity fades, ambient off, rAF ~0. Search: `/` opens, role=combobox + aria-activedescendant works, Esc ordering correct, Enter lands on sentence.

Escalation: none required (no security/money/permissions). Final branch review is still advised via dev-architect.
