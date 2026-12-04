# Earth Live Simulator

A browser simulator that starts you in geostationary orbit (~35,786 km), seeing Earth
the way the **GOES-19** satellite sees it right now, and takes you down in one
continuous descent to drone altitude (~150 m) over Google Photorealistic 3D Tiles.

Longer term, the descent becomes the way into an investigation game set on real
terrain with fictional cases. That part is not in the prototype or the MVP; see
[After the MVP](#after-the-mvp).

> [!NOTE]
> **Status: Phase 0 (technical spike) passed — moving to MVP implementation.** The code
> lives on the [`feat/fase0-fundacao-spike`](https://github.com/b0r1sOm4g0/earth-live-simulator/tree/feat/fase0-fundacao-spike)
> branch; `master` holds the docs. The design spec, Phase 0 report and MVP plan in
> [`docs/superpowers/`](docs/superpowers/) are written in Portuguese. See the
> [roadmap](#roadmap) for what comes next.

## Simulator preview

### From orbit to southern Brazil

https://github.com/user-attachments/assets/9159c34d-1d9a-46e8-8886-d785003e6fc4

A 27-second descent in the Phase 0 prototype: from 35,786 km to about 150 m
above the terrain at **29.5603° S, 50.2516° W**. The destination stays centered
as the view transitions from GOES-19 GeoColor imagery to Google Photorealistic 3D
Tiles. The camera slows and tilts on the final approach.
[See the destination in Google Earth](https://earth.google.com/web/@-29.5603079,-50.25160048,150.48082895a,29525.98906708d,35y,29.81957799h,53.16633768t,-0r/data=CgRCAggBQgIIAA).

### GOES-19 screenshots

| Earth from 12,500 km | Caribbean from 3,000 km |
| --- | --- |
| ![Earth's full disk with the Americas visible, rendered in the simulator](docs/media/goes-orbit.webp) | ![Close-up of the Caribbean, Central America, and northern South America](docs/media/goes-caribbean.webp) |

<details>
<summary>Watch the orbital zoom (4-second GIF)</summary>

![The camera zooms from a full view of Earth toward the Caribbean](docs/media/goes-zoom.gif)

</details>

The screenshots and GIF use the bundled GOES-19 GeoColor frame (NOAA/NESDIS)
without Google Photorealistic 3D Tiles.

## How it works

- **Altitude drives everything.** A single altitude value decides layer opacity,
  the simulated platform and sensor, camera tilt, and what the HUD shows. Nothing
  depends on a map "zoom level".
- **Surface:** Google Photorealistic 3D Tiles, streamed by `3d-tiles-renderer`
  and navigated with its `GlobeControls` (zoom to cursor, grab to pan, damping).
- **GOES-19 layer:** the latest Full Disk GeoColor frame (5424 × 5424 px, about
  2 km per pixel) from the NOAA STAR CDN. A shader reprojects it onto a transparent
  shell 12 km above the ground using the GOES-R fixed-grid projection, and an
  approximate cloud mask (high brightness, low saturation) keeps the clouds. The
  layer fades out in three acts: the GOES ground disappears between 5,000 and
  500 km, the clouds thin out between 500 and 30 km, and below 30 km the layer is off.
- **Atmosphere:** physically based sky, planet limb, and aerial perspective from
  `@takram/three-atmosphere`, with the sun placed at the time of the GOES frame.
- **Scale bands:** as you descend, the simulated platform changes. The HUD shows
  the ground sample distance (GSD) of that simulated sensor (`altitude × IFOV`),
  not the real resolution of the tiles.

| Band | Altitude | Simulated platform | Sensor |
| --- | --- | --- | --- |
| GEO | 36,000 → 1,000 km | GOES-19 ABI | GeoColor |
| LEO | 1,000 → 50 km | LEO satellite (Sentinel-2 class) | RGB |
| HALE | 50 → 5 km | RQ-4 Global Hawk | RGB |
| DRONE | 5 km → 200 m | DJI Matrice 4TD | RGB |
| HOVER | below 200 m | DJI Matrice 4TD | RGB |

## Stack

TypeScript + Vite, [three.js](https://threejs.org/),
[3d-tiles-renderer](https://github.com/NASA-AMMOS/3DTilesRendererJS),
[@takram/three-atmosphere](https://github.com/takram-design-engineering/three-geospatial),
[postprocessing](https://github.com/pmndrs/postprocessing) and Vitest.
The MVP plan adds React + Zustand for the HUD and Playwright for visual tests.

## Getting started

Requires Node.js 22.12+ or 24+ and a browser with WebGL 2.

```bash
git clone https://github.com/b0r1sOm4g0/earth-live-simulator.git
cd earth-live-simulator
git switch feat/fase0-fundacao-spike   # the code lives here during Phase 0
npm install
cp .env.example .env.local             # then fill in the key (see below)
npm run dev                            # open http://localhost:5173/spike.html
```

Checks:

```bash
npm test             # unit tests (Vitest)
npm run typecheck    # TypeScript, no emit
```

`spike.html` is the Phase 0 prototype. `index.html` is a placeholder for the MVP app.

### Google Map Tiles API key

1. In the [Google Cloud Console](https://console.cloud.google.com), enable the
   **Map Tiles API** in a project with billing enabled.
2. Create an API key and **restrict it**:
   - API restriction: Map Tiles API only;
   - application restriction: HTTP referrers `http://localhost:5173/*`.
3. Set a budget with a billing alert.
4. Put the key in `.env.local` as `VITE_GOOGLE_MAP_TILES_KEY=...`.

`.env.local` is in `.gitignore`. Never commit it. `VITE_*` variables are embedded in
the JavaScript that ships to the browser, so anyone who opens a published build can
read the key. If you publish a build, use a separate key restricted to the published
domain.

### Spike debug options

The spike page shows a telemetry overlay (fps, altitude, band, GSD, lat/lon, GOES
frame age) and a small panel to tune the cloud mask. These URL parameters help with
measurements and reproducible screenshots:

| Parameter | Effect |
| --- | --- |
| `?atm=0` | Turns the atmosphere off, to compare fps and visuals. |
| `?lat=…&lon=…&alt=…` | Camera start point (degrees, degrees, meters). |
| `?goes=off` / `?goes=full` | Hides the GOES layer / forces the GOES ground fully opaque. |
| `?time=<ISO 8601>` | Sun time for the atmosphere (default: the GOES frame time). |
| `?goesFile=<file>` | Pins one frame from the NOAA CDN, e.g. `20263341500_GOES19-ABI-FD-GEOCOLOR-5424x5424.jpg`. |
| `?rec=9x16` | Vertical recording mode: hides the telemetry overlay and the GOES panel, and moves the attribution inside the Reels/TikTok/Shorts safe area. Use with a 432×768 viewport at device scale 2.5 (1080×1920 px). |

Example: `http://localhost:5173/spike.html?lat=-30.03&lon=-51.23&alt=150&atm=0`.

Measurement scripts (for example, Playwright) can read the camera state through the
read-only `window.__spike` object: `altitude()`, `latLon()`, `fps()`, `goesReady()`
and `tilesLoadProgress()`.

### Project layout

On the `feat/fase0-fundacao-spike` branch:

```text
src/
  core/            scale bands + GSD, opacity and tilt curves, pt-BR unit formatting
  layers/          GOES-R fixed-grid projection (lat/lon ↔ scan angles)
  data/            GOES Full Disk feed: latest frame, timestamps, fallback
spike/             throwaway Phase 0 prototype (globe, GOES shell, atmosphere, overlay)
tests/unit/        Vitest tests for the modules in src/
public/fallback/   bundled GOES frame, used when the live feed is unavailable
docs/superpowers/  design spec and implementation plans (Portuguese)
docs/media/        README screenshots and clips
```

## Roadmap

The full plan is in the
[design spec](docs/superpowers/specs/2026-10-06-earth-live-simulator-design.md)
(sections 11 and 14).

### Phase 0: technical spike (passed)

The spike checked whether three.js + 3d-tiles-renderer + Takram can carry the whole
descent before writing MVP code.

- [x] Pure, tested modules: scale bands and GSD, opacity and tilt curves, unit
      formatting, GOES-R projection checked against the GOES-R Product User Guide,
      GOES feed with fallback.
- [x] Prototype: 3D Tiles globe, reprojected GOES shell with cloud mask, Takram
      atmosphere, debug overlay and measurement hooks.
- [x] Measure the pass/no-pass criteria and publish the
      [spike report](docs/superpowers/spikes/2026-10-06-fase0-resultado.md):
  - at least 45 fps on desktop during a full descent (48–56 fps min / 58–59 mean in
    native window on Intel Iris Xe; additional GPU reports welcome);
  - the GOES coastline lines up with the 3D Tiles within a few km (Río de la Plata
    6.3 km, Lagoa dos Patos 5.9 km, Chiloé 3.7 km — ~1–2 GOES pixels);
  - the atmosphere works with the 3D Tiles from 36,000 km down to 150 m (standard
    depth buffer + GOES overlay pass; `reconstructNormal` / `sunLight` artifact fix
    mapped for the MVP);
  - no jitter or z-fighting at 150 m (0.0000% static frame diff, smooth 10 s orbit).

Decision: **PASS** — proceeding with the
[MVP implementation plan (Plan 2)](docs/superpowers/plans/2026-12-04-mvp-fases-1-5.md)
on Three.js + `3d-tiles-renderer` + `@takram/three-atmosphere`.

### MVP

1. **Altitude, camera and surface:** continuous logarithmic zoom, zoom to cursor,
   grab to pan, automatic tilt (straight down above 50 km, 35° at 150 m), a safe
   minimum height over the terrain, and a Home button back to geostationary orbit.
2. **GOES layer:** live feed refreshed every 10 minutes with a crossfade, cloud mask,
   the three opacity acts, and a warning when the frame is more than 1 hour old.
3. **Atmosphere and sensor lens:** a post-processing look per band (satellite grain
   at GEO, clean at LEO/HALE, drone camera vignette and noise near the ground).
4. **HUD:** logarithmic altimeter, telemetry (altitude, GSD, platform, sensor,
   lat/lon, heading, tilt), GOES frame timestamp, responsive layout.
5. **First drone zone:** Porto Alegre's historic center and Guaíba waterfront, with
   a fictional drone base, patrol routes, low-poly vehicles, and a
   "no drone coverage" message with the nearest base when you descend outside a zone.

Visual regression tests will capture the descent at fixed altitudes
(36,000 / 5,000 / 500 / 30 / 1 / 0.15 km) with a pinned GOES frame.

### After the MVP

- **Investigation game (concept):** a fictional case set in real geography.
  Players switch between simulated sensors on the map and cross-check what they
  see and hear to solve it. The rule is **real terrain, fictional people**:
  imagery, maps and buildings are real; people, vehicles, devices, conversations
  and cases are generated by the game.
- **Live exploration (to evaluate):** a curated map of links to camera,
  microphone and radio streams that their owners publish on purpose, embedded only
  where the source's terms allow it. A device that happens to be reachable on the
  internet is not a public stream. Streams can show people, so this mode also has
  to respect privacy law (such as Brazil's LGPD): no recording, storing or
  identifying people. Real streams stay out of the investigation game.
- Thermal sensor mode, VR through WebXR, volumetric clouds, real day and night at
  low altitude, and more zones.

## Contributing

Contributions are welcome. The project is early and the design can still change, so
please [open an issue](https://github.com/b0r1sOm4g0/earth-live-simulator/issues)
before starting anything bigger than a small fix. Issues are also the place for
questions and ideas.

### Where you can help now

- **Run the spike on your hardware.** Phase 0 needs fps numbers from different GPUs
  and browsers. Open an issue with your GPU (from `chrome://gpu` or
  `about:support`), browser, OS, window resolution, and the lowest fps you saw during
  a full descent, with and without `?atm=0`.
- **Check GOES alignment.** Pin a daytime frame with `?goesFile=`, compare the GOES
  coastline with the 3D Tiles, and report the offset in km and where you measured it.
- **Tune the cloud mask.** Use the GOES panel to find brightness and saturation
  thresholds that keep clouds and drop snow, sand and other bright ground.
- **Translate the docs.** English versions of the spec and plans in
  `docs/superpowers/` are welcome.
- **Add tests.** Edge cases for the pure modules in `src/` (unit boundaries,
  altitudes out of range, points off the GOES disk).

### Workflow

1. Fork the repository and create a branch:
   - code changes: from `feat/fase0-fundacao-spike` (until it is merged into `master`);
   - documentation only: from `master`.
2. Keep each pull request small and about one thing.
3. Run `npm test` and `npm run typecheck` before you push.
4. Open the pull request against the branch you started from. Say what changed and
   how you tested it. For visual changes, attach a screenshot or a short clip.

### Conventions

- Small, single-purpose TypeScript files with comments.
- Math and data modules in `src/` don't import three.js and are covered by Vitest
  tests. Rendering code depends on them, not the other way around.
- `spike/` is throwaway prototype code. Don't build new features on top of it.
- Identifiers are in English. Code comments and on-screen text are currently in
  Brazilian Portuguese; follow the language of the file you're editing.
- Commit messages are in English and use
  [Conventional Commits](https://www.conventionalcommits.org/) prefixes:
  `feat:`, `fix:`, `docs:`, `test:`, `chore:`, `spike:`.
- Never commit `.env.local` or API keys, and don't paste keys in issues or
  screenshots. Don't commit cached Google 3D Tiles data.

### Reporting bugs

Include your browser and version, OS, GPU, the full URL (with parameters), errors
from the browser console, and a screenshot if the problem is visual.

By contributing, you agree that your contributions are licensed under the
[GNU AGPL-3.0](LICENSE), the same license as the project.

## Third-party data and licenses

- **GOES-19 (NOAA/NESDIS):** public-domain imagery. The frame in `public/fallback/`
  is shown when the live feed is unavailable.
- **Google Photorealistic 3D Tiles:** accessed through the API under the
  [Google Maps Platform terms](https://cloud.google.com/maps-platform/terms).
  Attribution is required, and tiles must not be cached or redistributed.

## License

The code in this repository is licensed under the [GNU AGPL-3.0](LICENSE). That
license does not cover the third-party data listed above, which keeps its own
licenses.
