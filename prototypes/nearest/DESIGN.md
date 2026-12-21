# Nearest Neighbors: design record

Derived from the shipped build, not from intent.

## Thesis
Every sentence in `../shared/content.js` is a point. Retrieval is the navigation: a query ranks the points and they fly from the map into a ranked list, each landing as a readable line with its cosine score.

## One matrix
`embeddings.json` holds every vector (all-MiniLM-L6-v2, q8, mean pooled, int8 per row), the preset query vectors and the seeded UMAP fallback layout. The same rows drive the live UMAP layout, the ranking, the hulls and the accessible list (`ol#pts`, reordered into rank order on every query).
Rebuild after any content change: `npm i --no-save @huggingface/transformers@4.3.2 umap-js@1.4.0 && node build-embeddings.mjs`. `corpus.js` generates candidates from facts, bullets and copy lines, embeds each with its section title in front, and drops near repeats (cosine > 0.78 on the bare sentence).

## World
A scatter plot printed for lab meeting. Ground #F4F6F7, ink #131A22. Colour lives at point level only: OpenSight #2B59C3, Seren[ad]e #1D7782, Wildfire #C2462E, Algae #3E8E57, roles #7A4FB5, awards and public impact #A8841C (label ink #7D600C), skills and contact #4B5864. Each group also has its own marker shape, as in a printed plot.
Type: Bricolage Grotesque for everything read, with `opsz` set to the true rendered size (map labels follow zoom, list lines follow rank). Geist Mono only for scores, timings, axis ticks and epochs.

## Depth
One rank integer maps to size, weight, opacity and gap through `depth(r)` in app.js. The front line is 27.5 px at weight 650, the tail 15 px at 400 and 64% opacity (AA on the ground). On the map the same rank enlarges the nearest labels.

## Motion
Own spring integrator (k 170, c 20.5) on x and y, with a rank-staggered start (0.36 s max, shrinking gaps). A line becomes readable only as its mark lands. Every query retargets from the current position and velocity. Escape returns each point to its exact map position (max error 0.000 px in the harness). Camera and mode fades are springs too. The intro is UMAP's own epochs (280 over 1.8 s, seed 7), not an animation. Reduced motion: precomputed layout, positions snap, the list cross-fades in order.

## Navigation
Link row (desktop) and dock chips (all sizes): Résumé, Experience, Projects, Numbers, Contact. Clusters are buttons. Points are a roving-tabindex list: arrows walk rank order in the list and the nearest point in that direction on the map. `/` focuses search, Escape returns to the map. Phones open on the ranked list with the map as a strip at the right edge: scrub it with a thumb to re-rank, pinch out or tap Map for the full map.

## Honesty
Wildfire's dense cloud is labelled as 1,600 simulated marks. Algae shows 0.761 (inflated), 0.512 with its 95% CI, and the 0.58–0.64 band, never one number. The MAP demo computes average precision on this page's own sentences and says it is not the lab's system. Latency bars put 900 ms and 500 ms next to this page's measured ranking time. No rasters ship.
