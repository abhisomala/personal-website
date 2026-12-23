# Nearest Neighbors 2.0: Design Record

## Why 2.0 changed architecture
Nearest Neighbors 1.0 placed all 82 sentence paragraphs on the same coordinate plane as the UMAP scatter plot, flying, resizing (27.5 px down to 15 px), and reordering DOM text on every keystroke or pointer pass. That caused layout jitter, hair-trigger hover expansion, an 80-row flood of `0.00` keyword misses, overlapping `Work` / `About` / `Skills` cluster hulls, and a `Fig. 1` caption colliding with UMAP axis ticks.

## Core architectural rules
1. **Stable typography, animated geometry**: Reading text never flies, resizes, or morphs across the viewport. On desktop, the left pane (`clamp(400px, 44vw, 580px)`) is a fixed editorial Evidence Dossier; on mobile (`<= 820px`), a segmented `Evidence | Semantic Map` toggle switches cleanly between full-width cards and the touch manifold.
2. **Real semantic engine reused directly**: Imports `../shared/content.js`, `../nearest/corpus.js`, and fetches `../nearest/embeddings.json` directly (all-MiniLM-L6-v2, 384 dimensions, int8 quantized, plus BM25 keyword fallback and optional on-device transformer loading).
3. **Living Semantic Manifold (`manifold.js`)**:
   - Damped-spring camera (`fitAll`, `fitIndices`, wheel zoom, drag pan) is 100% interruptible mid-flight.
   - Non-overlapping cluster pill solver computes pairwise repelled anchors with hairline leader ticks to cluster centroids, eliminating the `Work` / `About` / `Skills` collision.
   - Selecting any point, project, role, or query animates a similarity ripple, threshold ring, and curved Bezier k-NN geodesic arcs linking to its top 5 real semantic neighbors.
   - `Fig. 1` lives in a dedicated `.manifold-footer` strip below the canvas stage, completely separate from UMAP axis ticks.
4. **Progressive disclosure & interactive proof modules (`evidence.js`)**:
   - Search shows strong matches grouped by section/project with a calm `"Show N lower-scoring sentences"` toggle, and clears stale input when switching to Overview or Résumé.
   - Project and role Evidence Cards include interactive proof modules for OpenSight (4-stage trace + validation bars), Algae Bloom (3-split ROC-AUC chart: 0.761 in-sample vs 0.512 unseen holdout vs 0.58–0.64 cross-state), Virginia Tech NLP (live Keyword BM25 vs Embedding Cosine AP on the 82 sentences), Stealth EdTech (900 ms vs 500 ms vs live local cosine timing), and CoMSAIL (74x to 1.07x 64³ seam error).
