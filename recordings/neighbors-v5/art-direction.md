# Nearest Neighbors v5: Quiet Intelligence (art direction)

Baseline: v4 stills in recordings/neighbors-v4. Refine, don't redesign.

## 1. Material tokens (glass only on floating chrome)
```css
:root{
  --glass-thin:   rgb(246 248 249 / .72);   /* nav pill, zoom, home, opencase */
  --glass-reg:    rgb(246 248 249 / .86);   /* open search, phone dock (lists text) */
  --glass-blur:   blur(16px) saturate(1.4);
  --glass-edge:   1px solid rgb(19 26 34 / .09);
  --glass-hi:     inset 0 1px 0 rgb(255 255 255 / .75);   /* top highlight */
  --glass-shadow: 0 1px 2px rgb(19 26 34 / .05), 0 8px 24px -10px rgb(19 26 34 / .14);
  --r-pill:22px; --r-search:16px; --r-small:16px; --r-dock:20px 20px 0 0;
}
.glass{background:var(--glass-thin);-webkit-backdrop-filter:var(--glass-blur);backdrop-filter:var(--glass-blur);
  border:var(--glass-edge);box-shadow:var(--glass-hi),var(--glass-shadow)}
.glass--reg{background:var(--glass-reg)}
@media (prefers-reduced-transparency:reduce){.glass{background:var(--paper);backdrop-filter:none;-webkit-backdrop-filter:none;border-color:var(--rule)}}
@supports not ((backdrop-filter:blur(1px)) or (-webkit-backdrop-filter:blur(1px))){.glass{background:rgb(244 246 247 / .97)}}
```
Small controls (zoom, Close, home): 32px visual / 44px hit via `::after{inset:-6px}`. Never glass: case panel, statement, caption, evidence, phone sheet body (solid `--paper`).

## 2. Resting composition
- Arrival (desktop-1) is crowded mid-left: 7 italic excerpts tangle with labels ("Shipped clustering…" runs under VT NLP Lab/Rebase Labs). Cap resting excerpts at 4, require 24px clearance from any label box, colour `--ink-3`.
- Fig. 1 caption collides with Seren[ad]e hexes (desktop-1) and with zoom controls in case mode (desktop-4). Treat caption, zoom, pill, home, statement as exclusion rects for labels/excerpts; give caption the statement's solid backing; add caption height to fit padding-bottom.
- Zoom "fit" is near-invisible: text `--ink-2`, `.glass`.
- Nav pill: active section gets 1px `--ink` underline 6px below baseline; links 15px/500.
- Phone eyebrow wraps ("…AGAINST MY / WORK"): at <=420px set letter-spacing .02em so it holds one line at 390.
- Keep watermarks at .06; no other colour changes.

## 3. Search
- Closed: existing pill segment (⌕ + `/` keycap), unchanged.
- Open: the pill itself becomes the field. Nav links fade out (opacity, 120ms), input occupies the pill, pill widens leftward to 400px, right edge pinned. Results hang below, same right edge, 400px wide, top = pill bottom + 8px, `max-height:min(52vh,420px)`, `.glass--reg`, radius 16px. No backdrop dim, statement stays at full opacity (v4 greys it out: remove).
- Keyboard-opened (`/`, Cmd-K): instant, no growth. Pointer-opened: width 44→400px via `clip-path: inset()` or scaleX on a backing layer, 220ms `cubic-bezier(.2,.8,.2,1)`; text fades in at 120ms. Reduced motion: 150ms opacity only.
- Empty: "Recent" (last 3 queries, localStorage) then "Jump to" (projects, 5 rows). Esc: clears query, second Esc closes and restores exact camera + selection.
- Typing: no camera movement. Matches emerge locally. Matching marks get a 1.5px ink ring at r+4 and their label goes to weight 600. Non-matches fade to .35 (never lower, the map must still read). Meaning mode draws query-point edges only after 250ms idle, not per keystroke. Matches off screen get an edge-of-viewport tick (6px, project colour) with its cosine.
- Arrow selection: highlights the row and its mark. Pan only if the mark is off screen, 180ms ease-out, no zoom. Enter commits with the existing neighbourhood flight.
- Rows: 14px mono kicker + 16px serif line, 2-line clamp. Replace the 5-block meters (they read full at .42, see search-meaning-desktop) with the cosine as a number plus a 2px hairline bar on an absolute .20–.70 domain.
- Meaning toggle: shrink to a 28px "Words | Meaning" segmented control in the footer. Show "23 MB" beside it while off. Move the italic method note into the footer as one muted line (text unchanged).

## 4. Phone
- Remove the top-right search button. The dock search is the only entry, in the thumb zone. Opening it: the input sits at the bottom above the keyboard (`visualViewport`), results grow upward, max 50% of the visual viewport. The field stays visible above.
- Sheet detents: peek 148px, half 50dvh, full 92dvh. Handle 36×4 with a 44px hit area. Drag follows the finger 1:1. Release velocity >0.5px/ms snaps to the next detent, otherwise the nearest. 240ms ease-out, interruptible.
- Sheet header: title left, Close right (thumb side, convention).
- Neighbour chip row scrolls sideways. Add a 24px right fade mask so the clip ("Stea…") reads as scrollable.
- Collisions to fix: the search label tooltip overlaps "tap a mark · hold to peek" (search-preset-phone). The hint fades out after the first interaction. "My opening line" crowds the field labels (phone-3), so it goes in the exclusion rects. Nomic AI's label is struck by the ring.

## 5. Four semantic details
1. **Bidirectional linking:** hovering a result row rings its mark, and hovering a mark while search is open highlights its row.
2. **Off-screen match ticks:** they carry the cosine and are clickable (a click = intentional selection, so the camera flies).
3. **Edges in cosine order:** on an idle meaning query, edges draw out from the query point by descending cosine (30ms stagger, 160ms each), once per settled query.
4. **Restoration confirm:** after Esc restores context, the selected mark's ring contracts once (scale 1.08→1, 160ms). The visitor sees where they are without any camera motion.

## 6. Do not change
UMAP layout, project colours and glyphs, contour rings, cosine edge labels, the arrival word-resolve, the Bricolage statement and nearest row, the "Open case study" chip, the opaque case panel, the evidence dot-plot (0.761/0.512/0.58–0.64), Fig. captions, the Newsreader body text, the 14px floor, and the one-action Résumé/Contact links. Case studies (pass 5): measure 64ch, caption 15/1.5 serif at 62ch max, tabular lining numerals, sticky panel header with its 1px rule. No other restyling.
