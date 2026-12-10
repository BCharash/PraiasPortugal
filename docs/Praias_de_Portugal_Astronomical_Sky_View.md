# Praias de Portugal — Unified Astronomical Sky View

## Current Sky View

Sky View combines the existing Sun and Moon display with the five naked-eye planets, a catalogue-based star field, optional constellation figures and the animated Live Sky weather background. Positions follow the selected beach and the resolved Sky View instant, including the development simulator. Astronomy Engine 2.1.19, the sky catalogues and the telescope textures are bundled locally. Offline relaunch of the installed app remains unverified. [Astronomy Engine license](../src/vendor/astronomy-engine-LICENSE.txt)

### Settings

**Live sky** and its toggle are at the top of the settings section. Dividers mark the planet, star and cloud controls. Fresh settings enable Live Sky, planets and stars. Constellation lines default off and have their own toggle. Saved choices take precedence. Star density defaults to **Normal**, with Sparse, Dense and Very dense available. [Settings markup](../index.html)

### Projection and horizon

The **250° azimuth window** runs from 55° to 305°, with south at the centre, east on the left and west on the right. The Sun’s daily arc shows its path across the local sky. The display has no separate ecliptic line. Above-horizon planets appear after sunset if they fall inside the azimuth window. The separate planet list below Sky View was removed.

The panel retains its vertical scale and grows upward when an in-frame planet needs extra room. Playback retains the extra height already needed while the planet layer is active. The Moon disc and its arc use the same altitude mapping through moonset. The Sun and Moon retain their below-horizon return tracks. [Renderer](../src/js/celestialFormatter.js) · [Sky View state and height](../src/js/conditions.js)

### Planets and popovers

Mercury, Venus, Mars, Jupiter and Saturn appear as small coloured circles, slightly larger than star dots. Each has a matching symbol beside it with no background. Apparent magnitude changes the dot size and opacity within a range that keeps faint planets legible. Markers use the shared celestial popover and its overlap chooser. [Planet positions and appearance](../src/js/planetDetails.js) · [Popover](../src/js/celestialPopover.js)

The popover shows altitude, azimuth and compass direction, apparent magnitude, and the rise and set of the pass containing the selected instant. The app searches backward for the rise and forward for the set. Times use the existing **Europe/Lisbon** Sky View clock. Same-day events show the time alone. Events on another calendar day show the time first and then a short date, for example **Rise: 22:31 9 Dec · Set: 11:57**. A dash indicates an unavailable event. [Rise and set lookup](../src/js/planetDetails.js)

### Bright stars and constellation figures

The local HYG v4.1 subset contains **1,637 stars** through magnitude 5.0. Stars use J2000 coordinates, proper motion and B−V colour where available. The layer updates on the selected minute and clips at the horizon and panel edges. Stars are unlabeled, brighten through twilight and disappear during daylight. Sparse, Normal, Dense and Very dense use limiting magnitudes of 2.5, 3.5, 4.5 and 5.0 respectively. The main Live Sky scene omits the original fixed decorative dots. The astronomical layer sits above the animated clouds. [Star data and license](../data/astronomy/README.md) · [Star projection](../src/js/brightStarField.js) · [Weather layering](../src/css/live-sky.css)

The optional layer draws **88 Stellarium Modern figures** using 710 HYG vertices. Strokes are 0.65 CSS pixels wide, faint and unlabeled. The figures share the stars’ projection and twilight timing, with a fade beginning below −3° solar altitude. Segments are subdivided on the sphere and clipped at the horizon and sides of the panel. The separate toggle allows the lines to be shown with stars hidden. [Figure data and license](../data/astronomy/README.md#constellation-figures) · [Constellation projection](../src/js/constellationLines.js)

### Telescope view

Expand **Telescope view** inside a planet popover to see an enlarged textured simulation, oriented north up and east left. Textures load on demand. All five globes render at **1080 × 468 pixels** with interpolated texture sampling and fit the same responsive space in the popover. [Telescope renderer](../src/js/planetTelescope.js) · [Texture credits and license](../assets/astronomy/planets/README.md)

- **Mercury and Venus** show their illuminated fraction and the position of the bright limb relative to the Sun. **Mars** uses the same textured globe and lighting model.
- **Jupiter** has a separate diagram of Io, Europa, Ganymede and Callisto at the selected time. Moon dots are enlarged for legibility. The legend identifies moons hidden behind Jupiter.
- **Saturn** uses the viewing geometry to set the apparent ring opening and orientation. A radial colour and transparency texture shows fine bands and gaps, and Saturn casts a shadow onto the rings.

### Verification and history

Automated checks covered the six existing environment and Sky View checks, night-only planet markers, the azimuth window, adaptive height, and the Moon’s alignment near moonset. Star checks covered twilight, density, movement with simulator time, Sirius’s projection and its alignment with a constellation vertex. Rise and set checks covered midnight and daylight-saving transitions. Telescope checks covered lighting fractions, Saturn’s ring opening, changing Jovian moon positions, lazy loading, and renders using all five bundled maps. The user checked the planet display and moonset behaviour in Live Server. Visual checks of the latest telescope renders and benchmarking on iPhone Safari are still open. [Environment regression harness](../tests/environment-context-contract.html)

| Commit | Change |
|---|---|
| `f160be9` | Nighttime planets, adaptive height and default-on Live Sky |
| `d10bc89` | Catalogue-based stars, twilight and density controls |
| `2d0343f` | Optional constellation lines, magnitude-based planet styling and rise/set details |
| `37eb1ca` | Telescope previews, finer Saturn rings, higher-resolution planet renders and removal of the planet list |

## Proposed improvements

### Time scrubber

Add a compact timeline to Sky View for moving through the selected beach’s evening and overnight sky. Use the existing simulator’s resolved-instant path so the Sun, Moon, planets, stars, constellation lines, popover readings and telescope preview follow the same selected instant. Show the date and time next to the slider and provide **Now** to return to the live clock. Keep sky geometry independent of the availability of forecast weather.

Use the existing Lisbon clock for the initial version so the slider and all popovers agree. If the app moves to beach-local time, update the clock, simulator and event formatting together, including Azores and daylight-saving changes. Check dragging and keyboard stepping across midnight, date rollover in rise/set labels, touch behaviour on narrow screens, and redraw performance with the telescope open.

### Bright-star tooltips

Keep the field unlabeled at rest. Hovering near a bright rendered star could open a small tooltip with its common name or catalogue designation, apparent magnitude, altitude and compass direction. On touch screens, tap the star to identify it. Keep keyboard identification available without adding a tab stop for every star.

Carry the stable HYG ID into the rendered star data and bundle a compact name lookup for the brightest stars. Use the nearest visible plotted position within a small hit radius. Let Sun, Moon and planet controls take precedence where targets overlap. Dismiss the tooltip when the star leaves the view or the pointer moves away. Verify that density changes, twilight and scrubbing keep the tooltip tied to the correct star.

### Other ideas

- Add subtle compass marks to the horizon.
- Label Jupiter’s moons directly when there is room, distinguish foreground transits, and add an optional zoom for Saturn’s rings.
- Consider a compact **Tonight’s Sky** forecast summary with astronomical viewing windows and separate cloud information.

## Original design handoff

<details>
<summary>Original proposals, candidate data sources and acceptance criteria</summary>

Revision 2 — planets, bright stars and constellation figures

### Purpose

Extend the existing HTML PWA sky panel, which dynamically displays the Sun and Moon, to include the five classical naked-eye planets: Mercury, Venus, Mars, Jupiter and Saturn. Preserve the existing solar and lunar functionality and keep the interface suitable for small iPhone screens.

Also extend the panel with accurately positioned, unlabeled bright stars and optional unlabeled constellation figures.

## 1. Astronomical engine
Recommend evaluating [Astronomy Engine](https://github.com/cosinekitty/astronomy) (MIT license), a client-side JavaScript library with no external dependencies. Its stated positional accuracy is approximately one arcminute (0.017°); its minified bundle was previously estimated at 116 KB, but verify the actual selected release and bundle size. It supports atmospheric refraction, historical and future dates, and validation against reference astronomical models including JPL Horizons.

Bundle a pinned version locally, preserve its license, and cache it through the PWA service worker. No astronomical API, subscription or internet connection should be required once the assets are cached. Weather-dependent visibility still requires available weather data.

First inspect the existing astronomy implementation. If it already provides reliable planetary ephemerides, reuse it rather than introducing a redundant dependency. Do not replace working Sun/Moon calculations without regression testing.

### Suggested API mapping
- `Equator`: observer-relative equatorial coordinates, using the equator of date and appropriate aberration settings.
- `Horizon`: altitude and azimuth, with consistent atmospheric refraction settings.
- `SearchRiseSet`: rise and set events.
- `SearchHourAngle`: upper meridian transit (hour angle zero).
- `Constellation`: astronomical constellation, using coordinates in the frame expected by the API (J2000).
- `Illumination`: apparent magnitude, phase fraction, distance and related quantities.
- `Elongation`: angular separation from the Sun and morning/evening geometry.
- `SearchRelativeLongitude` and other event searches: evaluate for conjunctions/oppositions as appropriate to the planet.

Verify exact signatures against the pinned version's documentation. Use the selected beach's coordinates, not necessarily the device location. Use the panel's selected instant, including when displaying forecast or historical times. Compute in UTC and format in the beach's local time zone (including Azores and daylight-saving transitions).

## 2. Visual presentation
Keep Sun and Moon as the dominant visual elements. Add smaller planet markers using the existing coordinate projection; do not assume the current graphic is a full-sky azimuth/altitude map until inspected.

| Planet | Symbol | European Portuguese | Suggested appearance |
|---|---|---|---|
| Mercury | ☿ | Mercúrio | Small neutral-gray marker |
| Venus | ♀ | Vénus | Bright pale marker |
| Mars | ♂ | Marte | Warm-toned marker |
| Jupiter | ♃ | Júpiter | Slightly larger cream marker |
| Saturn | ♄ | Saturno | Small ringed marker |

Use shape or symbols as well as color, so distinctions remain accessible. Consider consistent SVG icons rather than relying on platform-dependent glyph rendering. Sizes are symbolic, not angular diameters.

- Provide an optional **Show planets / Mostrar planetas** setting.
- Avoid permanent names and five additional trajectories in the compact panel; optionally show a selected planet's trajectory.
- Hide below-horizon planets from the main sky graphic.
- Touch, click or keyboard-focus a marker to identify it and open its tooltip, following the Sun/Moon interaction pattern.
- Provide generous invisible hit areas, collision handling and an accessible alternative list for overlapping markers. Avoid moving the astronomical position itself to resolve overlap; use label offsets or a selection menu instead.
- If the existing projection collapses azimuth into a daily arc, explicitly account for that limitation rather than implying an accurate full-sky map.

## 3. Planetary tooltip

| Attribute | Estimated difficulty |
|---|---|
| Current altitude | Very easy |
| Azimuth and compass direction | Very easy |
| Rise and set times | Easy |
| Upper meridian crossing | Easy |
| Maximum daily altitude | Easy |
| Astronomical constellation | Easy |
| Earth distance | Easy |
| Apparent magnitude | Easy |
| Solar elongation | Easy |
| Illuminated fraction | Easy |
| Next relevant opposition/conjunction | Moderate |
| Retrograde motion | Moderate |
| Naked-eye visibility estimate | Moderate |

### Illustrative Venus tooltip

**♀ Venus — Likely visible after sunset**

| Field | Example |
|---|---|
| Altitude | 24.3° |
| Azimuth | 238° SW |
| Constellation | Sagittarius |
| Magnitude | −4.2 |
| Illumination | 63% |
| Distance from Earth | 112 million km |
| Solar elongation | 38.5° |
| Rise | 09:14 |
| Meridian crossing | 14:02 |
| Set | 18:50 |

These are mock interface values, not a calculated or necessarily mutually consistent ephemeris. Display actual calculated values in production. Distinguish astronomical IAU constellations from astrological zodiac signs. For Mercury and Venus, conjunctions and greatest elongations are especially useful; opposition applies to the outer planets. Handle missing events and events outside the selected local day gracefully.

## 4. Above the horizon versus visible
Being above the horizon does not guarantee naked-eye visibility. Estimate observability using:

- Planet altitude and apparent magnitude.
- Solar altitude (daylight and twilight).
- Angular separation from the Sun.
- Open-Meteo cloud cover at the relevant beach and time.
- Atmospheric visibility, if available; this is only an indirect indicator of astronomical transparency.
- Optionally lunar brightness and separation, and local horizon obstructions if known.

| State | Meaning | Suggested representation |
|---|---|---|
| Likely visible | Favorable astronomical and weather conditions | Solid marker with halo |
| Difficult to see | Twilight, low altitude or unfavorable brightness | Dimmed marker |
| Not expected to be visible | Daylight, solar glare or heavy cloud | Hollow/dashed marker |
| Below horizon | Geometrically unavailable | Omit from main graphic; retain in list |

These are estimates, not guarantees. Keep astronomical suitability distinct from weather suitability and show unknown weather explicitly rather than treating it as clear sky. Venus can occasionally be seen in daylight, but the default casual-observer estimate should be conservative. Never encourage searching near the Sun with optical instruments.

Thresholds should be configurable, documented and validated before being presented as reliable visibility guidance. Avoid color-only status encoding.

## 5. Performance and architecture
- Use a shared astronomy adapter for all celestial bodies where practical.
- Separate position calculation, event calculation, visibility estimation, projection and rendering.
- Update instantaneous positions about once per minute or whenever selected time/location changes. Smooth interpolation is optional.
- Calculate and cache daily trajectories and events per beach, local date, time zone and relevant settings; avoid repeating event searches on every animation frame.
- Recompute on date/location changes and invalidate cache when algorithm/library versions change.
- Load planetary features lazily if appropriate. Verify service-worker updates and offline behavior.
- Performance is expected to be manageable on an iPhone 12 Pro Max, but benchmark rather than assume.

## 6. Preliminary implementation effort

| Task | Estimate |
|---|---:|
| Integrate Astronomy Engine | 30–60 minutes |
| Calculate planetary positions | 30–60 minutes |
| Integrate planetary markers | 1–2 hours |
| Interactive tooltips | 1–2 hours |
| Visibility estimation | 2–3 hours |
| Settings and multilingual labels | 1–2 hours |
| Desktop and iPhone testing | 1–2 hours |

Basic implementation: a few hours. Polished implementation: approximately one or two working days, assuming a reusable existing sky projection and no major refactoring. Estimates are provisional because the current source has not been inspected.

## 7. Recommended staged rollout

### Stage 1 — Planetary positions
Add optional dynamic markers for the five planets, integrate with the existing selected time and beach, and make markers touch-sensitive. Preserve Sun/Moon behavior.

### Stage 2 — Tooltips and visibility
Add detailed astronomical information and estimated naked-eye visibility using available weather conditions. Validate accessibility and overlapping-marker interactions.

### Stage 3 — Tonight's Sky
Add an optional expandable section listing planets likely to be observable, compass directions and estimated viewing windows. Define the evening/overnight interval in the beach's local time zone and handle midnight crossings. This can help users select a beach for an evening visit.

## 8. Testing and acceptance criteria
- Compare representative positions and events with [JPL Horizons](https://ssd.jpl.nasa.gov/horizons/) or another independent ephemeris, using consistent coordinate frames and refraction assumptions.
- Test mainland Portugal, Madeira and Azores; local midnight, daylight-saving changes, and different selected dates.
- Test planets near the horizon, Sun and each other; no-rise/no-set-in-day results; morning and evening apparitions.
- Confirm that markers and tooltips correspond to the same selected instant and beach.
- Test offline astronomical calculations, missing/stale weather, service-worker upgrades and cache invalidation.
- Test iPhone Safari and installed PWA, desktop browsers, narrow screens, touch, keyboard and accessibility.
- Verify no regressions in Sun/Moon positions, events, existing tooltips or sky panel layout.

## 9. Broader architectural benefit
Astronomy Engine may also support the previously discussed lunar apogee/perigee information, constellation identification, twilight times, eclipses and upcoming lunar phases. Evaluate these as shared capabilities rather than introducing separate astronomy dependencies for each feature.

## Open decisions
Inspect current source before choosing the dependency and projection integration. The planet toggle's default, exact marker artwork, tooltip field ordering, visibility thresholds, and Tonight's Sky layout remain proposals rather than approved requirements. No live ephemeris verification or device benchmarking has been performed for this handoff.


## 10. Bright stars and constellations — expanded scope
The user's requested visual effect is stars and constellations simply present in the sky, without permanent labels. Preserve Sun and Moon prominence; planets remain distinguishable. Use real astronomical positions, never random decorative stars. Constellation lines are a proposed optional overlay, not a requirement to draw labels or boundaries. Star tooltips are optional future work, not necessary for initial delivery.

### Recommended source catalogues
| Source | Role | Links and licensing considerations |
|---|---|---|
| HYG Stellar Database | Preferred star positions, magnitude, color index, Hipparcos ID, optional name, distance and proper motion | [Current repository](https://codeberg.org/astronexus/hyg), [GitHub archive](https://github.com/astronexus/HYG-Database). Approximately 120,000 stars; J2000 coordinates. CC BY-SA 4.0 as previously identified; verify selected release and preserve attribution and applicable share-alike terms for derived data. |
| D3-Celestial | Preferred conventional constellation line figures; optional boundaries and names | [Repository](https://github.com/ofrohn/d3-celestial), [line data](https://github.com/ofrohn/d3-celestial/blob/master/data/constellations.lines.json), [constellation data](https://github.com/ofrohn/d3-celestial/blob/master/data/constellations.json). Project BSD-3-Clause; verify separate upstream dataset terms before redistribution. No D3 runtime required. |
| Stellarium | Alternative constellation figures and optional future cultural sky traditions | [Sky cultures](https://github.com/Stellarium/stellarium/tree/master/skycultures). Verify the license of the specific culture and version; do not assume the software license covers all data. |
| Astronomy Engine | Shared coordinate transformations and planetary ephemerides | See section 1. |

Prefer HYG plus D3-Celestial, subject to licensing verification. Conventional Western figures are a proposed default. All 88 IAU constellations may be supported; their boundaries are standardized but stick figures are not. Do not bundle boundaries or names unless needed. D3 line data uses coordinate geometry; inspect its coordinate conventions and match endpoints to catalogue stars where feasible. Alternatively use the line dataset coordinates directly with the same transformation, avoiding mismatched epochs or visible detached endpoints.

### Build-time preprocessing
- Pin source versions/commits, record source URLs, licenses, checksums, retrieval dates and transformation script version in sources.json. Retain attribution and notices in LICENSES.md. Verify redistribution rights before committing derived assets.
- Filter HYG to apparent visual magnitude <= 5.0 (roughly 1,600 stars across the entire sphere), plus any fainter stars needed as constellation vertices. Exclude the Sun and invalid coordinates; handle duplicate/multiple-star entries consistently. Do not restrict the catalogue to Portugal's latitude.
- Store stable IDs, J2000 RA/Dec, apparent magnitude, optional B-V, proper motion and optional metadata. Check units explicitly: HYG RA is typically hours; GeoJSON longitude is degrees. Normalize to a documented internal convention. Preserve enough precision for the display.
- Retain fainter constellation vertices separately or flag them; do not automatically show every vertex as a bright star when the selected magnitude cutoff excludes it. Avoid visibly disconnected lines; decide whether to dim/hide segments whose endpoints are not rendered.
- Generate compact deterministic JSON locally during development, not at runtime. No remote catalogue requests or API keys. Report actual record counts, asset sizes and compressed sizes after generation.

### Density and appearance
| Setting | Limiting magnitude |
|---|---:|
| Sparse | 2.5 |
| Normal (proposed default) | 3.5 |
| Dense | 4.5 |
| Very dense | 5.0 |

Approximate cumulative all-sky counts: magnitude 2.0 ~48; 3.0 ~171; 3.5 ~300; 4.0 ~513; 4.5 ~900; 5.0 ~1,600; 6.0 ~5,070; 6.5 ~8,920. Actual counts depend on catalogue and multiple-star treatment. Only a subset is above the horizon and within the displayed field. Use magnitude-dependent diameter and opacity, bounded for readability. Optional subtle B-V colors, never color alone to convey brightness. Constellation lines should be thin and low opacity, behind stars and solar/lunar/planet markers. No permanent labels. Independent proposed settings: Show stars, Show constellation lines, Show planets, and star density. Confirm defaults after inspecting the current panel.

### Coordinate transformation and projection
Use the selected beach and selected forecast instant, not necessarily current time or device location. Convert J2000 equatorial coordinates to equator of date, then local altitude/azimuth with the shared astronomy adapter; account for precession and consistent nutation/refraction conventions, and proper motion if needed for supported date range. Verify the pinned library's rotation and horizon APIs. Do not register thousands of custom star bodies merely to calculate fixed-star positions. Reuse shared time-dependent rotation matrices where practical. Validate RA units, azimuth direction, epoch and longitude sign. Clip stars below the horizon and outside the panel field; clip constellation segments at horizon and projection boundaries, including azimuth wrap. Subdivide long spherical segments if needed to avoid incorrect straight chords. If the current panel is only a time-versus-altitude trajectory chart, it cannot accurately represent a simultaneous star field without a suitable sky projection; preserve the existing panel and propose a compatible view before refactoring.

### Twilight and weather rendering
| Solar altitude | Proposed visual treatment |
|---|---|
| Above 0 degrees | No stars |
| 0 to -6 degrees | Gradually introduce brightest stars |
| -6 to -12 degrees | Increasing numbers |
| -12 to -18 degrees | Most selected stars |
| Below -18 degrees | Full selected density |

Use continuous opacity transitions rather than abrupt switching. These are illustrative rendering rules, not calibrated naked-eye visibility predictions. Optional enhancements: dim near-horizon stars for extinction; reduce faint-star prominence with bright above-horizon Moon; optionally dim with forecast cloud cover. Keep geometrical sky rendering distinguishable from weather-dependent visibility, and never assume missing weather is clear. Constellation lines should fade consistently with the star layer. No star labels or hit targets required for initial rollout; optional future tap-to-identify can use nearest-star lookup without interfering with planet/Sun/Moon tooltips.

### Proposed asset layout (adapt to existing repository)
```
astronomy/
  data/
    stars.json
    constellationLines.json
    constellationNames.json  # optional
    sources.json
    LICENSES.md
  engine/
    astronomy-engine.js
    starPositions.js
    planetPositions.js
    skyVisibility.js
    skyProjection.js
```
Keep preprocessing scripts and source manifests under version control. Cache versioned generated assets with the service worker. Load lazily if appropriate. Recompute on selected time/location changes, not on every animation frame; minute-level refresh is adequate for ordinary live viewing. Use existing rendering technology unless profiling shows a need for Canvas or batching. Avoid hundreds of interactive DOM nodes for noninteractive stars.

### Preliminary effort and size
Catalogue preparation ~1 hour; coordinate transformation ~1 hour; star rendering 1–2 hours; constellation lines 1–2 hours; twilight/brightness 1–2 hours; settings/testing 1–2 hours. These are incremental estimates, not commitments. Prior size estimate: Astronomy Engine 116 KB; filtered stars 60–180 KB; lines 30–80 KB; optional names 5–10 KB; additional logic 10–30 KB; combined 221–416 KB (including shared engine, not additive to planetary estimate). Actual sizes and performance must be measured. No device benchmark or upstream license audit has yet been performed.

## 11. Revised rollout and acceptance criteria
1. Inspect existing sky geometry, time controls, astronomy dependencies, settings, rendering and service-worker architecture. Agree on any necessary projection changes before implementation.
2. Establish shared astronomy adapter and validate existing Sun/Moon behavior. Implement planetary positions and tooltips per sections 1–7.
3. Prepare licensed local star and constellation datasets; implement unlabeled star field and optional subtle lines, density and twilight fading.
4. Add optional visibility refinements and Tonight's Sky after basic rendering is validated. Star tooltips and alternative sky cultures remain future options.

Additional acceptance tests: compare Sirius, Polaris, Vega and representative constellation vertices with independent Stellarium or other reference positions for mainland Portugal, Madeira and Azores at known UTC instants; test northern/southern azimuths, horizon clipping, wraparound, twilight transitions, selected forecast time, midnight and DST. Verify constellation endpoints align with star positions, no labels appear by default, layers toggle independently, Sun/Moon/planet interactions remain intact, and all astronomical data works offline. Measure startup, redraw time and memory on iPhone 12 Pro Max and desktop. Confirm no redundant engine downloads, no runtime catalogue requests and no stale mixed-version assets. Record source licenses and measured catalogue counts/sizes in implementation notes.

Stars and constellation figures should be unlabeled. Density defaults, line styling, weather dimming, star interaction and catalogue choice are recommendations pending implementation review.

</details>
