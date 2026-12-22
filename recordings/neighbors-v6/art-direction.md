# Nearest Neighbors v6: Quiet Intelligence (art direction)
Baseline frozen: V5 (7425981). Light tokens unchanged.

## 1. Dark: charcoal research atlas
Tokenise hard-coded `rgb(19 26 34 / a)` as `rgb(var(--ink-rgb) / a)` / `rgb(var(--shadow-rgb) / a)`. Dark: `230 233 236` / `0 0 0`.

| token | dark |
|---|---|
| --paper | #16191D |
| --ink | #E6E9EC |
| --ink-2 | #B0B8C1 |
| --ink-3 | #8E97A1 |
| --rule | #3A4048 |
| --hair | #262B31 |
| --fig | #1D2127 |
| .xl excerpts | #97A0AA, text-shadow in --paper |
| --tint | `color-mix(in srgb, var(--accent) 30%, #A3ACB6)` |
| stage gradient | `radial-gradient(70% 80% at 38% 46%, #1D2126 0%, #16191D 55%, #111417 100%)` |
| canvas INK / INK3 | #E6E9EC / #8E97A1, read from CSS vars |
| contour shade (line, ring) peak | rgb(230 233 236) .26 / .48, falloff ×0.5 (light: .4/.75) |
| .40–.45 band | .045 |
| hover interference / bridges | .34→.17 / .06 |
| halo ring | INK at .7 (light .8) |
| `#cmd mark` | rgb(217 182 83 / .28) |
| ::selection | bg #C9D1DA, text #16191D (11.4:1) |

Groups (V5 hues, lifted; shapes unchanged):

| group | mark | label ink |
|---|---|---|
| opensight | #6E93E6 | #7FA2EE |
| serenade | #4FB0BA | #58BAC4 |
| wildfire | #E57A60 | #EE8A70 |
| algae | #63B57D | #73C28B |
| work | #A38AD8 | #B39AE2 |
| impact, awards | #CFAA3E | #D9B653 |
| skills, contact | #8C97A3 | #9AA5B1 |
| about | #E6E9EC | #E6E9EC |

`groupTextColor` reads the active theme. Similar hues differ by shape.

Proofs: OS bar and CI `--ink`, baseline bar and dashed chance line `--ink-3`, track `--rule`, hover `--accent`.

Smoked glass:
```
--glass-thin: rgb(30 34 39 / .70);  --glass-reg: rgb(30 34 39 / .84);
--glass-blur: blur(18px) saturate(1.15);
--glass-edge: 1px solid rgb(255 255 255 / .08);
--glass-hi: inset 0 1px 0 rgb(255 255 255 / .06);
--glass-shadow: 0 1px 2px rgb(0 0 0 / .3), 0 10px 28px -10px rgb(0 0 0 / .55);
no-blur fallback: rgb(30 34 39 / .97); reduced transparency: #1E2227, border --rule.
```
Computed contrast paper/stage #1D2126 / glass ≈#22272C: ink 14.47/13.28/12.36; ink-2 8.79/8.07/7.51; ink-3 5.95/5.46/5.08; xl 6.65/6.11/5.68; tint base 7.67; labels: opensight 6.97/6.40/5.96, serenade 7.76/7.12/6.62, wildfire 7.14/6.55/6.10, algae 8.24/7.57/7.04, work 7.25/6.66/6.19, impact 9.04/8.30/7.72, skills 7.05/6.47/6.02. Marks ≥5.0 (3:1 needed). Recheck --tint per accent; floor 4.5.

## 2. Theme switching
- `localStorage['nn-theme']` ∈ `light|dark|system`; default `system`.
- First thing in `<head>`: inline script sets `html[data-theme]` from storage or `matchMedia('(prefers-color-scheme: dark)')`, plus `<meta name="color-scheme" content="light dark">` and `:root[data-theme=dark]{color-scheme:dark}`. Follow it live on `system`.
- Control: 32px glass icon button (44px hit), desktop at the right end of the nav pill after a 1px hair divider; phone inside the sheet's Contact page and the menu row, not the dock. `aria-label="Appearance: System"`; cycles System → Light → Dark; icon half-disc / sun / moon, 16px, 1.5px stroke.
- Transition: text and chrome switch instantly (mid-fade text dips below AA). Canvas only: 160ms crossfade from a snapshot. None under reduced motion.

## 3. Search invitation
- Desktop: dedicated glass control, 40px tall, radius 20px, padding 0 14px 0 12px, sitting left of the nav pill with 12px gap, same top line. Content: 16px magnifier (1.5px stroke) · "Explore my work" (15px/500 display, --ink-2) · `/` keycap (14px mono, 20px square, --hair fill).
- Phone: 48px pill, left of the dock's right controls, bottom thumb zone, `env(safe-area-inset-bottom)+12px`; label "Explore my work", no keycap.
- States: hover --glass-reg, label --ink (120ms); press scale .97; focus 2px --ink ring, offset 2px.
- Transform: the V5 bar grows from this exact rect (shared left/top; width to 400px via clip-path, 220ms `cubic-bezier(.2,.8,.2,1)`); label crossfades into the placeholder at 120ms. Keyboard open (`/`, ⌘K) is instant.

## 4. Semantic field
- Label attachment: label and mark share one transform each frame. Anchors: right, left, top-right, bottom-right; 6px gap. If a label displaces >18px, draw a 0.75px --ink-3 leader at .5. Hierarchy (Mapbox): project names 15/600, works 14/520, sentences italic 14 --ink-2; lower tier yields on collision.
- Selection ring: 1.5px --ink at r+5, contracts 1.08→1 in 160ms on select.
- Traversal: active edge 1.5px full ink, others .35, unrelated marks .45.
- Contours: focus ring (.45) 1.6px; on hover of a ring, raise that level to ×1.6 alpha; never recolour.
- Scores: a score renders only when its edge is drawn. It sits on the edge at t∈{.5,.4,.6,.3,.7}, first collision-free point, 14px mono tabular on a --paper chip (padding 1px 4px, radius 3px); otherwise hidden.
- Tooltip: --paper, 1px --rule, radius 10px, max 320px, 8px offset, edge flip, 120ms dwell, none when moving between marks.
- Disclosure: z<1.2 project names + hero; 1.2–2 work names + top-3 scores; >2 sentence labels + all drawn scores.

## 5. Typography
- Statement h1: 620, opsz 96, line-height .98; tracking −.028em ≥64px, −.022em 40–63px, −.012em ≤39px; `text-wrap: balance`; optical left: `margin-left:-.045em`, `hanging-punctuation: first` (manual −.4em on a leading quote).
- Body `text-wrap: pretty`, measure 64ch. Numbers: `tabular-nums lining-nums` for scores, dates, meters; cosines as ".47" (no leading zero) everywhere; ranges with en dash.
- Responsive: h1 clamp(36px,5.84vw,84px); phone h3 30px.

## 6. V5 defects
1. Phone labels drift: §4 attachment; recompute on visualViewport resize.
2. Orphan scores: §4 score rule; assert in test that every visible score has a drawn edge.
3. '01' touching rule: relation-note numeral gets `padding-left:12px` from the 2px rule (or 10px gap in grid), baseline-aligned.
4. Experience frames wrong area: frame `copy.person.line` and its five edges, 15% padding.
5. Fig. 1 legend: contours are LEVELS .10–.45 step .05 (contours.js). True scores to the opening line: max .61 (person.line), then .47 (vt-nlp.bullet.2), .46, .41; median .16. Caption, generated from data: "Rings are cosine similarity to my opening line, .10 to .45 in steps of .05; the closest sentence scores .61."
6. 'distant' in nearest lists: drop the word (render.js:30). Score only.
7. Peek kicker sliver: at peek the sheet shows handle + title only; clip everything below with `clip-path: inset(0 0 calc(100% - var(--peek)) 0)`; round translateY to whole px; dock overlaps sheet by 1px with solid --paper.

## 7. Do not change
UMAP layout, glyphs, light palette, contour levels, arrival resolve, opaque reading surfaces, evidence values, Newsreader body, 14px floor, one-action Résumé/Contact.

Micro-interaction rules: keyboard actions never animate; every motion is interruptible from its current value; ≤300ms (most 120–220ms); transform/opacity only; reduced motion → ≤150ms opacity. Copy link: label becomes "Copied" ✓ for 1.6s, `aria-live="polite"`. Appearance switch: icon rotates 0→90° crossfade 160ms; nothing else moves.
