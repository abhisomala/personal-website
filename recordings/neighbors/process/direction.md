# Nearest Neighbors: final direction

## 1. The idea
The site reads like a printed journal page about Abhi's work, and its margin figure is the real embedding map of every sentence on that page. A sentence with a close neighbor in another work carries a footnote-style marker with the cosine score. Following the marker keeps the line you were reading exactly where your eye is while the rest of the page changes around it.

It is his because he built embedding visualization at Nomic AI and reports limits, and the site applies that method to him. Each link shows its score and its two sentences, and weak links say so.

## 2. Visual system

**Type (Google Fonts).** Bricolage Grotesque (opsz, wdth, wght) for display and UI. Newsreader (opsz, wght, italic) for every prose sentence. Geist Mono 400/500 with tabular-nums for scores, dates and captions.

| role | 1440 | 390 | settings |
|---|---|---|---|
| hero statement | 84/0.98 | 42/1.02 | Bricolage wght 620, wdth 82, opsz 96, tracking -0.025em, `text-wrap: balance` |
| work title | 64/1.0 | 38/1.04 | same as hero |
| deck (oneLine) | 28/1.32 | 21/1.35 | Newsreader 400, opsz 28 |
| body sentence | 19/1.58 | 17/1.58 | Newsreader 400, opsz 16, max 64ch |
| section label | 11/1.3 | 11 | Geist Mono 500, uppercase, +0.08em |
| UI and nav | 14/1.3 | 15 | Bricolage 520, opsz 14 |
| score, date | 12/1.4 | 12 | Geist Mono 400 |
| big numeral | 56/1.0 | 40 | Bricolage 300, wdth 75, tabular |

**Color tokens**
```
--paper #F4F6F7  --ink #131A22  --ink-2 #4A5561  --ink-3 #66707B (12px+ only, check 4.5:1)
--rule #D3D8DC   --hair #E6E9EB --fig #EEF1F3 (figure ground)
--accent: the current work's groupTextColor(g), --ink on the index
group colors: GROUPS in ../nearest/corpus.js, verbatim
```
--accent colors the marker underline, selection, caret, lit ring and running-head rule. No gradients. The only shadow is on the popover (0 8px 24px rgb(19 26 34 / .10)). Radii are 2px, or 999px for pills.

**Grid.** At 1440: 12 columns, 64px margins, 24px gutters. Reading takes columns 1–7 (text max 640px). Fig. 1 takes columns 8–12 (532px), sticky at top 88px, height 100vh−120px. At 390: one column, 20px margins. Fig. 1 becomes a 64px bottom rail above the safe area, which opens a full-height sheet.

**Opening view (1440)**
```
Abhijit Somala                         Work  Experience  Contact   [/ Search]
ML researcher, Cornell ORIE · founding engineer
                                         +-- Fig. 1 -----------------------+
I build ML for the people existing       |  . OpenSight      . Seren[ad]e  |
tools leave out, and I report how        |   o-o.   .          ..         |
well it works, limits included.¹ ⟶ .xx  |  (*)----edges------ .           |
                                         |   Wildfire ^^   Algae []        |
01 OpenSight      Top 3 · NA   2026  ⟶ Seren[ad]e .49                      |
02 Seren[ad]e     ...                ⟶ OpenSight .49                       |
03 Wildfire       ...                ⟶ Nomic AI .48                        |
04 Algae Bloom    ...                ⟶ Wildfire .41                        |
EXPERIENCE  (ledger, see below)          | Fig. 1  82 sentences, MiniLM... |
```
The hero sentence is point (*). Its five nearest neighbors are drawn as hairlines, so the figure explains itself when the page is completely still.

**Reading view (1440)**
```
← Index   OpenSight ─.49→ Seren[ad]e            (running head, sticky, 48px)
FLAGSHIP · TOP 3 NORTH AMERICA · MAR–JUN 2026
OpenSight                                  +-- Fig. 1 (camera on work) --+
A real-time multi-agent voice assistant... |   OpenSight hull lit        |
We built it because screen readers...      |    o lit point              |
Fig. 2  Pipeline trace  [Speech in][Router]|     \__ .49 __ Seren[ad]e   |
OpenSight pipeline: Speech in, Router,     |          \_ .38 _ Nomic AI  |
Agent, Speech out.  ◇Seren[ad]e .49        |                             |
1  Top 3 winner across North America...    | Fig. 1 caption + edge rule  |
NEAREST WORK  3 rows: score · pair of sentences · Follow
```

**Following a connection (mid-transition)**
```
running head: OpenSight ─.49→ [Seren[ad]e morphing in]
(old text fading in place, no movement)
OpenSight pipeline: Speech in...  ⇢  Seren[ad]e pipeline: ...   <- same y, crossfade
(new text fading in place)          Fig.: dot travelling along the .49 edge
```

**Search (1440, popover under the input in the running head)**
```
[ latency                         Meaning ✓ | x ]
  WORK ◆ Cut backend pipeline latency from 900ms to 500ms.   ▮▮▮▮▯ .41
  WORK ◆ Engineered PyTorch feature pipelines ... 250ms.       ▮▮▯▯▯ .27
  3 sentences · keyword · 0.4 ms        Esc to close
```

**Experience (ledger in the index, also at /#experience)**
```
EXPERIENCE
● now  Sep 2026–   ML Research Assistant      CoMSAIL Lab, Cornell   ⟶ .31
● now  May 2026–   Founding Engineer          Stealth EdTech startup ⟶ .42
...    Dec 2025–May 2026  Applied ML Eng. Lead  Virginia Tech NLP Lab  ⟶ .43
```

**Contact**
```
CONTACT
somala.abhi@gmail.com            (display 56px, click copies)
GitHub ↗   LinkedIn ↗   Résumé: PDF not posted yet · Print this page
```

**Mobile 390x844**
```
Abhijit Somala            [⌕]      | reading view:            
I build ML for the                 | ← OpenSight → Seren[ad]e  
people existing tools              | OpenSight (38px)          
leave out, and I report            | deck, body, markers       
how well it works,                 | ...                       
limits included. .xx               |                           
01 OpenSight  ⟶ .49                |                           
02 Seren[ad]e ⟶ .49                |                           
[ Fig. 1 rail: ••• 3 nearest chips ]  [ ◇Seren .49  ▢Nomic .38  ↑ ]
```

## 3. Signature interaction: Follow

**The data.** There are 12 works: 4 projects, 6 roles and the leadership entries `stem-c` and `vsas`. A work's points are the corpus ids with its prefix, excluding ids ending `.role`, `.earlier`, `.code` or `.team`, so job titles can't create links. The bridge for works A and B is the pair (a in A, b in B) that maximizes `dot(a.v, b.v)`. Each work keeps its top 3. Measured: OpenSight→Seren[ad]e .49 (the pipeline lines), Wildfire→Nomic .48, Algae→Wildfire .41, stem-c→vsas .75. Strength words: ≥.45 "close", .35–.44 "related", <.35 "distant". Scores print as `.49`. Fig. 1's caption says: "Each work links to its 3 nearest works. A link's score is the cosine of its most similar pair of sentences (all-MiniLM-L6-v2). Job titles, code links and team lines are excluded."

**Markers.** An inline `<button class="nb">` ends each bridge's source sentence: the target's SVG group mark, its name and the score in mono. At most 3 per work. When one sentence sources several, they sit together.

**Steps (desktop)**
1. *Preview* (hover 120ms or focus). The source sentence gets a 2px accent underline. A popover shows the full target sentence and "Seren[ad]e · .49 close · Enter to follow". Fig. 1 draws the edge in (180ms ease-out) and the target point grows from r4 to r7. No text moves.
2. *Commit* (click or Enter). Record `ys = srcSentence.getBoundingClientRect().top`. Render the destination in a hidden sibling and swap it in. Set scrollTop so the destination bridge sentence's top equals `ys`. Non-bridge text changes opacity only: old 1→0 over 140ms, new 0→1 over 220ms from 80ms.
3. *Shared elements.* (a) The bridge line holds its top and left while its text crossfades to the destination sentence. It keeps an 8% accent wash for 1.6s, which then fades over 600ms. (b) In the running head, the old name joins the trail and the new name fades in. Width springs at k 380, c 34. (c) The Fig. 1 camera springs from fit(A + neighbors) to fit(B + neighbors) at k 120, c 22, with no overshoot. A 5px accent dot rides the edge at k 220, c 24, settling with a slight overshoot. The ridden edge stays at 35%.
4. *Landing.* A return marker "← OpenSight .49" follows the new sentence. --accent eases to B's color over 300ms. document.title updates, and a polite live region says "Seren[ad]e. Nearest to OpenSight, score .49."
5. *Clamp.* When the document's bounds keep the sentence from reaching `ys`, clamp the scroll. Then only the bridge line glides with translateY to 0 (k 300, c 30). This is the single case where text moves.

**Interruption.** A new commit snaps in-flight opacities to their end states. Springs retarget from current position and velocity. Nothing queues.

**Back and reverse.** Each commit calls `pushState({work, anchorId, ys})`. Popstate runs the same transition, anchored on the bridge it arrived by. Trail crumbs (up to 4, older ones collapsed into `…`) jump the same way. ← Index exits.

**Keyboard.** Markers are tab stops in reading order. Fig. 1 brings back 1.0's roving tabindex: arrows move to the nearest point in that direction, and Enter follows to that point's sentence, anchored at the figure's center. `/` opens search. Esc closes a popover or search first, then focuses the running head. Alt+← is native back.

**Touch.** A tap on a marker commits, since the marker already shows the target and score. A 450ms long press opens the preview, and lifting outside it cancels. The bottom rail holds 3 bridge chips, which anchor at the rail's top. Swiping the rail up opens the Fig. 1 sheet, and dragging down or the back gesture closes it.

**Reduced motion.** No springs, dot or glides. Text swaps with one 120ms fade. Anchoring stays, since it is position, not motion.

## 4. Components and states

**Points (canvas, 1.0 mark shapes).** Rest r3.5 at 65%. Current work r4.5 at 100%. Lit: the sentence at 35% of the viewport (IntersectionObserver), r4.5 plus a 9px accent ring. Hover shows the `short` label (Bricolage 12/600). Bridge target r7 with a score label. Search alpha = .15 + .85 × normalized score. Others drop to 25% while previewing.

**Edges.** Quadratic curves bowed 12% away from the work centroid. At rest, work bridges draw at 1px ink with alpha .12–.4 by score (12 works × 3, deduplicated). Preview is 1.5px accent, drawn in. Path history sits at 35%. The only sentence-level fan is the hero's five.

**Labels.** Work names are plain text with hairline leaders, placed by the nearest-2 pill solver without pill chrome. They never collide.

**Navigation.** Desktop: name (home), Work, Experience, Contact, Search, replaced by the sticky running head in reading view. Mobile: name and a search icon. The active item's 2px underline morphs between items (k 380, c 34).

**Search.**
- Empty focus: 4 PRESETS as chips. Placeholder: "Search my work by meaning".
- Typing: BM25 runs instantly.
- Model not loaded: a "Meaning · 23 MB" toggle inside the input.
- Loading: 1px progress line plus a mono `41%`, with keyword results still live.
- Ready: "Meaning ✓", re-ranking with a 120ms debounce.
- Error: "Couldn't load the model. Showing keyword matches." The toggle retries.
- Results: up to 7 rows (mark, work, sentence, 5-segment bar, score) and a footer with count, mode and ms. Arrows move between rows. Enter follows with the row's y as `ys`.
- No keyword hits: "No sentence uses those words." plus [Search by meaning]. Meaning best under .30: "Nothing close. Best match .21" plus the top 3, labeled weak.
- Fig. 1 alpha always tracks the scores.

**Reading view, in order.** Kicker (mono: tier · tag · dates), title, deck, why, proof figure "Fig. 2", numbered facts, status and limits (Newsreader italic), stack in mono, Code ↗. It ends with "Nearest work": 3 rows of score, strength word, the two sentences side by side and Follow.

**Evidence figures.** Port the logic from nearest-2/evidence.js and restyle each as a print figure with a hairline frame, a mono caption and no card.
- OpenSight: 4-stage trace, plus ~10 min (screen reader) vs under 60 s.
- Algae: 0.761 "in-sample, inflated", 0.512 with CI "unseen holdout" and the 0.58–0.64 band. Never one number.
- VT NLP: live BM25 vs cosine AP, labeled "this page, not the lab's system".
- Stealth EdTech: 900 → 500 ms, plus this page's measured ranking time.
- CoMSAIL: 74x→1.07x.
- Other works: none.

**Experience ledger.** Rows show mono dates, role, org, a "now" dot when current and the top bridge score. Hover tints --hair, and Enter opens the role's reading view.

**Recognition.** Three big numerals, from content.js only: STEM+C (permanent Virginia law, $1.7M+, 37,976 students), GDG Top 3 North America, Congressional App Challenge. Each sits above its source sentence. The other awards form a plain list.

**Résumé (resumeReady false).** Plain text "PDF not posted yet" beside [Print this page], a print stylesheet over the ported print builder. When resumeReady becomes true, the same slot becomes a download link.

**Contact.** Clicking the email copies it, and the label below morphs "Click to copy" → "Copied" for 2s. On failure, select the text and show "Press Ctrl+C" (⌘C on Mac). "Write ↗" is the mailto link. Focus rings everywhere are 2px --ink at 2px offset.

**Delight (only these).** The traveling dot, the page taking on the reading work's color, the hero sentence's own runtime-scored marker and the "Copied" morph.

**Failures.** Without embeddings or canvas, the prerendered text stays readable, markers hide and Fig. 1 reads "Map unavailable". Without JS, markers render as plain links ("Nearest: Seren[ad]e .49").

## 5. Architecture: `prototypes/neighbors/`

Import these in place, without moving them: `../shared/content.js`, `../nearest/corpus.js`, `../nearest/embeddings.json` and `../nearest/build-embeddings.mjs`. Copy `nearest-2/engine.js` verbatim, since its relative paths still resolve. Drop live UMAP and use `E.layout` as the fixed map, because stillness matters more than the replay. Port, never import, from nearest-2. Leave nearest/ and nearest-2/ untouched.

| file | role | ~lines |
|---|---|---|
| index.html | shell, fonts, prerendered content between `<!--pre-->` markers | 160 |
| style.css | tokens, grid, type, components, print, reduced motion | 900 |
| engine.js | nearest-2 copy | 222 |
| graph.js | WORKS, eligibility, `bridges(id)` → [{to, score, strength, a, b}] | 110 |
| spring.js | retargetable `spring({k,c})`, one rAF ticker | 60 |
| figure.js | canvas from E.layout: marks, hulls, labels, camera, edges, dot, roving focus (from manifold.js) | 450 |
| render.js | pure HTML builders shared by browser and prerender | 350 |
| proofs.js | 5 evidence figures, print résumé builder (from evidence.js) | 340 |
| follow.js | preview, commit, anchor, interruption, history, trail | 200 |
| search.js | input, model states, popover, keyboard | 220 |
| app.js | hash router (`#`, `#work-<id>`, `#experience`, `#contact`), state, live region | 220 |
| prerender.mjs | writes render.js output into index.html, rerun on content change | 50 |

Invariants:
- Reading text never resizes or moves, except in the clamp glide.
- Every score comes from the vectors at runtime.
- Copy has no em dashes or semicolons.
- The stealth startup stays unnamed.
- No framework and no page build step.

## 6. Build order (commit each stage)

1. **Still composition.** Tokens, type, hero, works index, static Fig. 1 (hero fan plus work bridges), ledger, recognition, contact, prerender. Accept at 1440×900 and 390×844:
   - The hero reads as a poster from a distance.
   - The figure belongs to the page, not a panel.
   - No labels collide.
   - The 1440 fold shows the hero, the figure and works 01–02.
   - With JS off, only the canvas is missing.
   - --ink-3 passes AA.
2. **Reading view and bridges, no motion.** graph.js, reading view, proofs, markers, Nearest work, lit-point sync, camera snap. Accept:
   - The §3 scores reproduce.
   - Every follow lands the anchor within 2px of `ys` (logged).
   - Back restores the previous work and y.
   - Algae shows three numbers.
   - The keyboard alone can follow and go back.
3. **Signature motion and mobile.** Preview, crossfade, running head, springs, interruption, reverse, clamp glide, rail and sheet, long press, reduced motion. Accept, from a 60fps recording:
   - No text pixel outside the bridge line moves.
   - Three rapid clicks end cleanly on the last target.
   - Back mirrors forward.
   - The rail sits in the thumb zone.
   - No frame runs over 16ms.
4. **Search, contact, résumé, finish.** Every search state (throttle and block the CDN), copy and its failure path, print, the live region, a focus audit and a fact pass. Accept:
   - Every search state has a screenshot.
   - "latency" ranks the 900→500 ms line first.
   - Print fits one clean page.
   - axe reports nothing serious.
   - Every number appears in content.js.
