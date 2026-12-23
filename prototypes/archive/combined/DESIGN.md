# Combined: Living Portfolio Design Record

## Unifying Thesis
Abhijit's work is one continuous Semantic & Causal Relief. Every claim from `../../shared/content.js` lives in a 384-dimensional embedding manifold (`../../nearest/embeddings.json`), projected onto UMAP coordinates and elevated into a continuous topological surface. Searching elevates matching semantic ridges and draws geodesic cosine links across projects. Selecting a project or role continuously morphs the spatial frame from semantic terrain into that artifact's live causal model while keeping the left-hand Editorial Dossier calm, scannable, and free of jumping text.

## Visual & Typographic Tokens
- Ground mineral paper `#F5F6F3`, crisp panel surface `#FCFCFA`, deep slate ink `#0F1922`, muted slate `#4A5864`, rules `#DCE0D8` and `#BFC6B9`.
- Restrained domain accents: OpenSight `#2B59C3`, Wildfire `#C2462E`, Algae `#3E8E57` (`#2D6F42` for small text), ML Research/Work `#7A4FB5` (`#683FA3` for small text), topographic contours `#8C6640`.
- Typography: `Public Sans` for editorial copy, navigation, and labels. `Martian Mono` strictly for cosine scores, timings, coordinates, and measured metrics.

## Architecture (`prototypes/combined/`)
- `index.html`: Semantic two-column shell (Editorial Dossier + Unified Spatial Stage), dedicated 1-page `#print-resume`, `<meta name="robots" content="noindex">`, and `<noscript>` fallback.
- `style.css`: Mineral paper design tokens, GPU-composited transitions (`transform`, `opacity` only), `@media (hover: hover)` gating, `:active` scale feedback, `@media (prefers-reduced-motion: reduce)`, mobile view switching (`>= 44px` tap targets, zero horizontal overflow down to `320px`), and `@media print` 1-page Résumé rules.
- `semantic.js`: Loads `../../nearest/corpus.js` and `../../nearest/embeddings.json`. Provides instant hybrid BM25 + 384-d centroid search, theme filters (`Latency`, `Accessibility`, `Validation`, `Production ML`), real 384-d neighbor lookup, optional on-device `Xenova/all-MiniLM-L6-v2` upgrade, and the live MAP benchmark for VT NLP.
- `artifacts.js`: Interactive causal artifact controllers and simulation models (`OpenSight` 4-step multi-agent trace, `Wildfire` 375 m VIIRS/MODIS valley spread vs. Huygens forecast using `../catchment/world.js`, `Algae Bloom` 500 m MODIS pixel grid + ROC-AUC Validation Split Gauge, `CoMSAIL` 64³ chunk seam stitcher, `Stealth EdTech` real-time 900 ms vs. 500 ms latency race, and `VT NLP` live Keyword vs. Embedding MAP benchmark).
- `spatial-engine.js`: Unified WebGL heightfield shader + synchronized high-DPI Canvas2D vector overlay with automatic Canvas2D hillshade and iso-contour fallback (`body.no-gl`) when WebGL is unavailable. Driven by interruptible springs (`cam`, `morph`, `peakBoost`).
- `dossier.js` & `app.js`: Renders all facts strictly from `../../shared/content.js`, binds keyboard shortcuts (`/`, `Escape`, `ArrowLeft`/`ArrowRight`), and sets `window.__ready = true` once initialized.

## Metric Honesty & Guardrails
- Stealth EdTech startup is never named anywhere.
- Algae Bloom reports `0.761` (in-sample inflated), `0.512` (untouched MI+MO holdout, `95% CI [0.445, 0.587]`), and `0.58–0.64` (cross-state transfer).
- Wildfire and OpenSight interactive models are explicitly labeled illustrative/simulated.
- VT NLP MAP demo computes average precision live on the portfolio's 82 sentences and explicitly states it is not the lab's production dataset.
