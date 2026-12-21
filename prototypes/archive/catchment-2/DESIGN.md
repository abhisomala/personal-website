# Catchment 2.0: design record

Built inside `prototypes/catchment-2/` (`index.html`, `style.css`, `main.js`, `stations.js`, `ui.js`, `doc.js`, `opensight.js`). All facts, metrics, dates, copy, and links import directly from `../../shared/content.js`. All WebGL terrain, GPU simulation, camera spring rig, shadow casting, and town geometry import directly from `../catchment/` (`world.js`, `sim.js`, `terrain-shader.js`, `rig.js`, `shadow.js`, `town.js`) with zero duplicated simulation or shader files.

## What Changed From Catchment 1.0
- Replaced the minigame entry prompt ("Drag to set the wind. Click the ridge to light it."), sprawling bottom-left legend, and oversized compass with a restrained **Field Dossier Rail** (`max-width: 390px` on desktop) and a compact top-right cartographic collar pill.
- Moved Abhijit Somala's identity block cleanly into the rail header so it never drapes across noisy terrain pixels or clips on pan.
- Replaced the full-height opaque white drawer that covered the valley with a split spatial workspace: clicking any station in the rail or on the 3D map smoothly flies the camera (`Rig`) to that station while updating the rail's **Station Inspector** alongside the live 3D scene.
- Added `camera.setViewOffset(w, h, -railRight / 2, 0, w, h)` on desktop so every camera target (OpenSight house window, Wildfire ridge, Finger Lake shore, town buildings) frames cleanly in the center of the open viewport to the right of the rail.

## Station-Scoped Causal Labs
- **Overview**: Valley overview with clickable top proof points (`Top 3 NA`, `74x to 1.07x`, `40%+ MAP`, `250,000+`, `900ms to 500ms`, `0.58–0.64`) and Cornell ORIE education summary.
- **OpenSight**: Smooth flight from orbit down to the town house window with live projective `matrix3d` DOM homography, sized clear of the rail, plus interactive 4-stage stepping (`1. Research`, `2. Shopping`, `3. Open Product`, `4. Ingredients`), replay, sound toggle, and Escape return.
- **Wildfire**: Ridge flight with `Run Forecast Divergence`, `Wind Angle` and `Wind Speed` controls, `375m VIIRS Pixels` altitude toggle, `Forecast Lines` toggle, and `Step 1 h` manual stepping.
- **Algae Bloom**: Finger Lake flight with `500 m MODIS Mixed-Pixel Overlay` (`uModis`), `Rain Runoff Pulse` (`uRain` mobilizing ridge ash into the lake), and the damped-needle **Validation Split Gauge** (`0.761` inflated vs `0.512` chance vs `0.58–0.64` cross-state).
- **Seren[ad]e**: Interactive 4-stage audio pipeline stepper (`Listener context` -> `Ad selection (Chalk)` -> `Droid pipeline` -> `Mixed audio out`).
- **Experience Landmarks**: Town building flights for `CoMSAIL Lab` (with interactive `74x vs 1.07x` 64³ seam comparison), `Stealth EdTech` (with synchronized `900ms` vs `500ms` 3D tower pulse rings and real-time race bar), `Virginia Tech NLP`, `Nomic AI`, `Rebase Labs`, and `Armada`.

## Accessibility, Print & Fallback
- Keyboard: `1`–`4` jump to project stations, `0` or `Escape` return to Overview/close modal sheets, `Arrow` keys step station pills, visible `:focus-visible` rings, and `aria-live` announcements.
- Reduced motion: skips swath animation, snaps springs, steps simulations manually via `Step 1 h`, and disables CSS transform transitions.
- WebGL fallback (`body.no-gl`): switches cleanly to a centered semantic portfolio column where all stations, interactive gauges, latency race, résumé, and contact tools work without WebGL.
- Print (`@media print`): formats the Résumé sheet into a clean single-page printable document.
