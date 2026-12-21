# Catchment: design record

Derived from the shipped build in this folder (`index.html`, `main.js`, `world.js`, `sim.js`, `terrain-shader.js`, `rig.js`, `town.js`, `shadow.js`, `ui.js`, `doc.js`, `opensight.js`, `style.css`, `doc.css`). Facts come only from `../../shared/content.js`.

## Thesis
Abhijit's work is one causal landscape: fire on a ridge, ash-laden runoff, a bloom in the lake, and a town that needs to act in time. The visitor sets the wind, lights the ridge, holds rain, and flies smoothly from 100 km orbit into the town street and onto the OpenSight window.

## World & Tokens
A synthetic Finger Lakes valley seen from the 13:30 VIIRS I-band pass (375 m pixels), fused with a USGS topographic quad collar.
- Vegetation `#4E8F3A`, soil `#C4AD86`, burn scar `#8A3A2C`, fire pixel `#FF6A1A`, water `#1B3A52`, bloom `#69A84B`, smoke `#DCE6EC`, contour `#8C6640`, label ink `#0F1B24` on `#F3F5F1` paper halos.
- Type: Public Sans (400/500/650/700, italic for sub-captions and statement) for cartographic labels and document copy; Martian Mono (400/500) only for band telemetry, coordinates, timestamps, and figures.

## Simulation & Altitude Scale
`world.js` builds a deterministic 256×256 elevation field with priority-flood drainage and land cover. `sim.js` runs three ping-ponged WebGL render targets at 375 m cell resolution:
- `fire`: fuel, heat, burnt scar, and wind-advected smoke.
- `hydro`: ash mobilization under rain, downhill runoff into the river, lake nutrients, and logistic chlorophyll bloom.
- `pred`: a separate Huygens arrival-time relaxation forecast (+1, +2, +3 h contours) that visibly disagrees with the stochastic fire spread.
One normalized altitude scalar (`rig.alt()`) drives pixel quantization, terrain detail, street/building emergence, fog, label density, and simulation speed.

## Camera & OpenSight Homography
`rig.js` drives target, log-distance, azimuth, and pitch with critically damped springs and Catmull-Rom flights so any flight is interruptible and reversible mid-air via Escape. `opensight.js` flies from orbit to the OpenSight house window and maps a live interactive DOM re-enactment (`matrix3d` projective homography solved every frame) directly onto the 3D window geometry.

## Navigation, Fallback & Accessibility
- Trail-blaze tabs (`Résumé`, `Experience`, `Projects`, `Contact`) and ruled map captions open the semantic collar sheet (`doc.js`) at any time, including a printable one-page résumé and interactive Algae Bloom ROC-AUC split gauge and Stealth EdTech real-time latency race.
- Keyboard: arrows move the ignition reticle, Shift+arrows set wind, Enter/Space ignites, R holds rain, M toggles forecast, +/- zoom, Escape closes the sheet or retraces camera flights.
- Reduced motion: skips swath animation and shows the valley immediately, disables flight interpolation, enables a `Step 1 h` button, and snaps gauges/races.
- WebGL fallback (`body.no-gl`): initializes the document UI without WebGL, renders a centered semantic column with a clear WebGL notice, and keeps all tabs, facts, figures, and contact links operational.
