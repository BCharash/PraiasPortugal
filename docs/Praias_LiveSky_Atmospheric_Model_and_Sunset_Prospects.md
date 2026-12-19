# Praias de Portugal — LiveSky Atmospheric Model and Sunset Prospects

**Status:** Revision 4 — standalone Phase 1 laboratory and satellite-enhanced atmospheric research plan  
**Date:** 19 December 2026  
**Audience:** Praias developer and Codex  
**Scope:** Directional clouds, atmosphere and illumination, satellite observations, forecast/nowcast fusion, sunrise/sunset quality, prediction confidence, validation and mobile/API economy  
**Supersedes as a design proposal:** `Portugal_Sunset_Guide.md`

> This is the cumulative specification and research plan, including the Phase 1 standalone diagnostic lab delivered alongside it. It is not a calibrated forecast product. The current Praias archive has been selectively inspected, including the actual production entry point and application environment coordinator. Inspect the latest source before modifying anything. All numerical scores, sampling settings, opacity mappings and thresholds below are initial experimental defaults unless explicitly established as astronomical definitions.

## 1. Purpose

LiveSky currently represents the daytime and nighttime sky using local Open-Meteo cloud-cover values for low, middle and high cloud layers. That is a valuable starting point, but local total or layer-specific cloud cover does not describe the appearance of the horizon.

At a west-facing Portuguese beach, the observer may have a completely clear sky overhead yet see a marine stratus bank tens of kilometres offshore. Conversely, an observer standing beneath a cloud deck may see an unobstructed strip of sky at the ocean horizon. The latter can produce an especially attractive sunset when light reaches the underside of middle and high clouds.

The proposed improvement has two connected objectives:

1. Render the sky in a geographically and geometrically plausible way, including remote clouds near the horizon and their illumination.
2. Grade the prospects for observing the setting sun, colourful sky/clouds, and post-sunset afterglow.

The same atmospheric data and geometry must drive both features. The score should explain the rendered conditions, rather than independently contradicting them.

### Product goals

- Show clouds at plausible azimuths and apparent elevations, with appropriate scale, haze, colour and motion.
- Cover the full seasonal sunrise-to-sunset sky sector visible in LiveSky, not only the cardinal east–south–west semicircle.
- Preserve the existing astronomical calculations, celestial controls and day/night behaviour.
- Forecast sunset quality for the current beach and future dates; ideally display a compact grade in the daily forecast.
- Explain the dominant positive and negative factors.
- Recognise beautiful clear sunsets, colourful cloud displays, horizon gaps and long afterglows as different experiences.
- Keep quality and confidence distinct.
- Avoid slowing the primary dashboard or increasing API consumption unnecessarily.
- Support empirical validation using observations from Santa Cruz, Santa Rita and other beaches.
- Provide a graceful fallback to the current renderer when remote data is absent.

### Non-goals

- Reconstruct individual real cloud shapes from gridded percentage forecasts.
- Guarantee visibility of a particular gap, precise colour, or exact sunset viewing window.
- Implement a full numerical weather model or atmospheric radiative transfer solver.
- Require a server, subscription, satellite integration or major UI replacement for the first release.
- Treat a 0–100 quality index as a probability of success.

## 2. Sunset physics and terminology

### 2.1 Solar and twilight geometry

Use the application's existing astronomical calculations as the authoritative source for the selected beach and simulation time. Store timestamps in UTC and display times in the beach's local timezone (including daylight saving changes). Distinguish geometric solar-centre elevation from apparent elevation corrected for atmospheric refraction.

Conventional sunrise and sunset occur when the upper limb of the Sun crosses an ideal unobstructed horizon. A commonly used equivalent geometric centre elevation is about −0.833°, combining standard refraction and solar radius. Actual apparent sunset can vary with observer elevation, terrain, marine refraction and atmospheric conditions. Do not apply a second refraction correction if the existing ephemeris already includes one.

| Geometric solar-centre elevation | Visual regime |
|---|---|
| +10° to +3° | Approximate late-day/golden-hour regime |
| +3° to conventional sunset | Low-angle lighting, solar disk, horizon colour |
| Sunset to −3° | Early twilight and possible strong cloud afterglow |
| −3° to −6° | Later civil twilight |
| −6° to −12° | Nautical twilight; residual colour possible |
| −12° to −18° | Astronomical twilight |
| Below −18° | Astronomical night by convention |

Only the twilight boundaries (−6°, −12°, −18°) are conventional definitions; perceived colour and photographic golden hour do not follow a universal timetable. Use calculated times rather than hardcoded clock times. A December sunset in Lisbon near 17:16 is merely an example from the original guide.

### 2.2 Sources of colour

A long atmospheric path preferentially removes shorter wavelengths from direct sunlight through molecular scattering. Aerosols, atmospheric water, multiple scattering and cloud microphysics modify the result. Clouds scatter the already-filtered illumination and may create an extensive coloured canvas.

- High cirrus can remain illuminated after the observer's apparent sunset.
- Middle clouds can create broad orange, gold or pink areas when directly illuminated.
- Low clouds can obstruct direct sunlight yet may also produce spectacular edges or permit illumination through a gap beneath or around them.
- A cloudless sky offers a clear solar disk and smooth atmospheric colour gradient; it should not be classified as poor simply because colourful clouds are absent.
- Dense marine fog, haze, rain or cloud along the viewing path can reduce contrast and conceal the solar disk.
- Aerosols can enhance warm coloration at moderate loading, but heavy loading may attenuate the light and create a muted or milky appearance. This is not a monotonic relationship.
- Surface relative humidity alone does not establish haze or fog. Visibility, dew-point depression and weather conditions are more useful in combination.
- Onshore/offshore winds influence marine conditions and cloud movement, but wind direction alone must not force a penalty or bonus.

The Belt of Venus is an antisolar pinkish band above the Earth's shadow, frequently visible in the eastern sky near sunset. This is distinct from western afterglow.

Faint reddish light may persist near the western horizon well into nautical twilight. Do not attribute all of it to directly lit tropospheric clouds. Scattering by higher atmosphere and aerosols and multiple scattering can contribute after individual cloud regions enter Earth's shadow. Neither a fixed 20–30-minute duration nor an hour-long display is guaranteed.

### 2.3 Two independent atmospheric paths

For a visible, directly illuminated cloud there must be a path from the Sun to the cloud and a path from the cloud to the observer.

```text
Sun ── solar illumination path ──> cloud ── observer viewing path ──> beach
 \
  └── direct solar viewing path ──> beach
```

A low cloud bank can hide the solar disk while leaving higher clouds illuminated. A distant cloud bank invisible from the beach can still interfere with sunlight reaching an elevated cloud. A thick layer near the observer can hide brightly lit clouds farther away.

Model these paths separately. A uniform low-cloud penalty is an inadequate substitute for geometry.

## 3. Shared atmospheric architecture

```text
Existing ephemeris and beach coordinates
                  │
                  ├── Sun/Moon geometry and time
                  │
Data providers ── atmospheric sample cache
                  │
          Spatial/vertical reconstruction
                  │
        Shared atmospheric scene / diagnostics
          ┌───────┴─────────┐
          │                 │
      LiveSky           Sunset evaluator
   projected clouds     path estimates
   illumination         quality/time/confidence
          │                 │
          └── laboratory / observation log
```

Recommended logical modules (names illustrative; adapt to existing source conventions):

| Module | Responsibility |
|---|---|
| Sampling geometry | Generate geographic sample points and sector/corridor definitions |
| Atmospheric provider | Fetch, validate, normalise and cache model data |
| Atmospheric field | Provide interpolated cloud layer, height, visibility and wind information |
| Sky projection | Convert geographic cloud cells to azimuth/elevation and screen positions |
| Illumination | Estimate geometric solar access, cloud shadowing and atmospheric transmission |
| Sunset evaluation | Calculate individual indices, overall grade, peak windows and explanations |
| Diagnostics/lab | Visualise samples, paths, data quality, render comparisons and score breakdowns |
| Observations | Store optional forecast/observation pairs for calibration |

Keep computation independent of DOM rendering. Preserve deterministic functions that accept an explicit beach, time, atmospheric snapshot and configuration. Separate data fetching from rendering and scoring. The proposed sunset score should be recalculable without triggering further requests when all required data is cached.

## 4. Geographic sampling

### 4.1 Coordinate and azimuth conventions

- Latitude/longitude: WGS84 decimal degrees.
- Azimuth clockwise from true north: north 0°, east 90°, south 180°, west 270°.
- Heights in metres above mean sea level (AMSL); terrain-relative height separately labelled.
- Distances in kilometres for configuration; convert consistently to metres for geometry.
- Use geodesic destinations, not naive latitude/longitude offsets.
- Preserve the existing LiveSky azimuth transform, including the displayed direction and annual range.
- If the Moon's annual range or other displayed objects extend outside the solar range, use the union of the displayed sky bounds or gracefully use local clouds outside the remotely sampled region.

At Santa Cruz in mainland Portugal, summer sunrise can occur near 59° and sunset near 301° (approximate; calculate rather than hardcode). Sampling only 90° through 270° misses both summer endpoints.

The inspected celestial service defines the display as 55°–305°, centred on 180°. Use seven display bearings: 55°, 90°, 135°, 180°, 225°, 270°, 305°. Prefer the actual annual LiveSky bounds plus a configurable margin once available. The grid must also work in Madeira and the Azores, with site-specific azimuth and timezone. Handle wrapping across north correctly.

### 4.2 Broad fan (display)

| Setting | Initial default |
|---|---|
| Fan angular interval | Seven bearings listed above |
| Fan extent | 55°–305° |
| Distance rings | 25, 100 km |
| Remote points | 7 bearings × 2 rings = 14 |
| Local point | Existing weather sample |
| Refresh | 30–60 minutes, only as needed and subject to budget |
| Interpolation | Angular, radial and temporal |
| Optional extended rings | 10, 25, 50, 100, 200, 300 km; enable selectively |

Fetch all three cloud-cover layers at each point. Do not issue three separate coordinate requests for the layers.

These are deliberately sparse exploratory defaults, not a meteorologically resolved grid. The coarse fan is for illustrative horizon rendering only, not for estimating narrow solar gaps. A narrow cloud bank could fall between them. The effective source model grid resolution is an additional limit. Adaptive refinement is preferable to making every ring dense: refine near the selected viewing direction or around large gradients.

Recommended representative heights and distance coverage for Phase 1:

| Cloud layer | Representative height | Useful exploratory distance rings |
|---|---:|---|
| Low | 1 km | 10, 25, 50, 75, 100 km |
| Middle | 4 km | 25, 50, 100, 175, 200 km |
| High | 9 km | 50, 100, 175, 250, 300 km |

Represent vertical thickness as a configurable interval, not a zero-thickness screen. Layer heights are approximations; local terrain and cloud base/top matter. The broad fan is the baseline; add targeted rings only as warranted rather than making the entire list mandatory.

### 4.3 Dynamic solar corridor (score and lighting)

The bearing of interest changes with season, location and time. Calculate the actual solar azimuth for each scoring timestamp.

Initial sunset experiment (supersedes earlier dense fan proposals):

- Centre: 0, 10, 25, 50, 75, 100, 150, 200, 300, 400, 500 km.
- Flanks ±10°: 50, 100, 200, 300 km each.
- 19 points including local; 18 remote before deduplication.
- This is a fixed event-centred diagnostic corridor, not complete coverage of every time-varying illumination ray. Calculate actual solar direction at each scoring instant; expand or refine when coverage is insufficient.
- Use model resolution and geometric ray intersections to select additional points. Do not treat 500 km as a physical upper bound.

Do not assume the western horizon is always over water. Some beaches face other directions or have terrain blocking the astronomical sunset. Use orientation/terrain horizon information when available; distinguish unavailable terrain data from a known unobstructed marine horizon.

The corridor must rotate according to the simulated or forecast solar position. For a multi-day forecast, reuse spatial samples when nearby bearings map to the same grid cells; do not generate a new full grid per animation frame or date without necessity.

### 4.4 Spatial interpolation and cell selection

Prefer one consistent source/model over the geographic region. Automatic mixing of weather models with different resolutions and lead times can produce artificial discontinuities.

For offshore samples, explicitly investigate nearest-grid-cell selection and returned coordinates; avoid default land-preferring grid selection silently moving an ocean sample inland. Investigate disabling terrain downscaling where appropriate. Separate local land conditions from marine samples. Deduplicate identical or effectively equivalent model-grid points only after confirming their source coordinates/elevation and model are comparable.

Use continuous interpolation between rings and bearings. For an angular/radial grid this can be bilinear interpolation; an irregular geodesic sample collection may require distance-weighted or other spatial interpolation. Near the origin blend smoothly into local values. Near the boundary fade to a documented fallback, rather than inventing clear sky. Track sample coverage. Do not interpolate across very large missing regions as if the data were reliable.

## 5. Cloud geometry and projection

### 5.1 Earth curvature

For a near-sea-level observer and short-to-moderate distances, apparent geometric elevation can be approximated by:

```text
elevation ≈ atan2(h_cloud − h_observer − d²/(2R), d)
R ≈ 6,371 km
```

All lengths must have identical units. Use radians internally and convert for display.

A more robust spherical implementation for surface arc distance d and heights h:

```text
delta = d / R
horizontal = (R + h_cloud) * sin(delta)
vertical   = (R + h_cloud) * cos(delta) - (R + h_observer)
elevation  = atan2(vertical, horizontal)
```

Handle d = 0 separately (overhead cloud coverage). Use the existing screen transform to project azimuth and elevation, not pixel distance from shore. Refraction is a separate optional correction; avoid treating geometric values as precise observations.

For a sea-level observer and geometric horizon, the approximate maximum distance to a cloud point of altitude h is sqrt(2Rh):

| Cloud altitude | Approximate maximum geographic distance |
|---:|---:|
| 0.5 km | 80 km |
| 1 km | 113 km |
| 2 km | 160 km |
| 4 km | 226 km |
| 6 km | 277 km |
| 9 km | 339 km |
| 12 km | 391 km |

From an elevated observer the distance increases by approximately the observer's own horizon distance. The visible sea horizon is depressed below the horizontal. A cloud point below horizontal elevation can therefore still be visible from a cliff, provided the sightline does not intersect the surface/terrain. Render visibility using a ray–Earth/terrain intersection test rather than blindly clipping all negative elevations. Clouds have thickness, so a hidden base does not imply a hidden top.

### 5.2 Rendering

Retain the existing rendering style and layer controls where feasible. Replace the three spatially uniform local coverage parameters with directional, altitude-aware fields. Local and remote cloud contributions must blend continuously.

- Generate stable procedural clouds or density textures within the reconstructed field. The model describes coverage at a scale, not actual individual cloud outlines.
- Project the estimated bases and tops into angular elevation; account for apparent size and vertical compression with distance.
- Use smaller apparent cloud elements, softer boundaries and reduced contrast for distant clouds; constrain haze by visibility/aerosol data.
- Composite from back to front or with another consistent depth/transmission strategy. Do not simply render high clouds in front of low clouds regardless of geometry.
- Keep stable seeds based on beach/model grid/time epoch and advect or smoothly transition the field. Data refresh must not cause cloud flicker or teleportation.
- Use layer-specific wind where available; surface wind is an imperfect proxy for high cloud motion. Apparent angular motion depends on distance as well as wind.
- Preserve existing sun/moon orbital tracks, stars, planets, horizon, user controls, and sky brightness system.
- Apply cloud occlusion consistently to celestial objects. A procedural gap is not verified solar visibility.
- At night, clouds can obscure stars and planets, and moonlight can illuminate clouds if the Moon is above their geometric horizon. Moon phase, illumination fraction and atmosphere matter. Avoid artificial bright clouds on moonless nights.
- Do not let new clouds compromise the adaptable contrast and readability of existing dashboard elements.

## 6. Atmospheric data and provider research

### 6.1 Phase 1: standard Open-Meteo forecast

| Field | Role |
|---|---|
| cloud_cover_low | Low cloud coverage |
| cloud_cover_mid | Middle cloud coverage |
| cloud_cover_high | High cloud coverage |
| visibility | Near-surface transparency proxy, in metres |
| relative_humidity_2m | Secondary moisture information |
| temperature_2m / dew_point_2m | Dew-point depression; fog/mist context |
| precipitation / weather_code | Rain/fog/occlusion context |
| wind_speed_10m / wind_direction_10m | Marine boundary-layer context, not upper wind |

Start remote requests with the three cloud fields and visibility; reuse local values already acquired by Praias. Add supplementary fields only when they materially improve diagnostics or scoring. Request hourly weather through the required forecast horizon (up to seven days initially), then interpolate instantaneous variables to solar event times.

Illustrative request shape (parameters must be validated against selected model):

```text
https://api.open-meteo.com/v1/forecast
?latitude=<comma-separated-latitudes>
&longitude=<comma-separated-longitudes>
&hourly=cloud_cover_low,cloud_cover_mid,cloud_cover_high,visibility
&timezone=GMT
&forecast_days=7
&cell_selection=nearest
&models=<verified_model_identifier>
```

Remove line breaks when constructing actual URLs. Omit unsupported or unnecessary options. Confirm response is an array for multiple coordinates; map each result by request order and returned coordinates, with explicit mismatch checks. Record provider/model identity, request and fetch times, forecast valid times, requested/returned location, units, data availability and source resolution. Forecast issue time may be unavailable from a particular endpoint; do not infer it from fetch time.

Layer cover is a statistical fraction of a model column, not cloud optical depth or the probability that a particular ray is blocked. Do not add layer percentages to get total cloud cover, or assume independent overlapping layers without documenting the approximation.

### 6.2 Phase 2: pressure-level profiles

Open-Meteo documents cloud cover, geopotential height, winds and moisture at pressure levels. Exact availability depends on model and endpoint; validate requests for target locations, including offshore, before enabling this mode.

| Pressure level | Approximate height AMSL |
|---|---:|
| 1000 hPa | 0.1 km |
| 925 hPa | 0.8 km |
| 850 hPa | 1.5 km |
| 700 hPa | 3.0 km |
| 600 hPa | 4.2 km |
| 500 hPa | 5.6 km |
| 400 hPa | 7.2 km |
| 300 hPa | 9.2 km |
| 250 hPa | 10.4 km |
| 200 hPa | 11.8 km |

Suggested economical initial profile: 925, 850, 700, 500, 300 hPa, expanded if justified.

Example variable naming: `cloud_cover_925hPa`, `geopotential_height_925hPa`, `wind_speed_925hPa`, `wind_direction_925hPa` (verify syntax and availability). A 950 hPa level is not assumed to be available; check before requesting it.

Use returned geopotential heights as approximate physical altitude for projection; do not confuse altitude above sea level with height above ground. Exclude pressure levels below terrain or otherwise invalid. Interpolate between valid levels; infer plausible vertical extent without claiming actual cloud base/top. Thin clouds between sparse levels may be missed. Preserve layer-cover fallback and report which mode is active.

### 6.3 Aerosols and air quality

The Open-Meteo Air Quality API exposes CAMS-derived aerosol optical depth at 550 nm and dust data. These may help distinguish particularly clear, hazy and Saharan-dust-influenced conditions.

AOD is integrated through the atmosphere, not a surface horizontal visibility measure. Do not identify aerosol vertical distribution from it, or multiply arbitrary cloud opacity by it. Start with a conservative bounded scattering/contrast modifier, neutral if data is unavailable, and a confidence indication. Use near-surface visibility and precipitation as independent observational/model context. Avoid repeatedly penalising correlated humidity, fog and visibility.

### 6.4 Satellite integration (updated research priority)

The KNMI MTG-CPP service is now the leading satellite candidate (Section 23). Its documentation confirms a regional numerical data route (WCS) as well as imagery (WMS); the actual offshore response, latency, formats, limits and browser compatibility have not yet been measured. Direct EUMETView and EUMETSAT MTG/FCI products are secondary candidates. Verify provenance, licence/attribution, units, geographic registration, time and availability. Correct or bound parallax where necessary.

Satellite data can validate the presence and location of remote cloud banks in the near term; upper clouds can obscure lower clouds from a satellite viewpoint. Satellite observations do not replace future model forecasts. Never interpret an unavailable or night-limited retrieval as clear.

Potential shared infrastructure with Atmora: a common optional Cloudflare cache/provider or normalised cloud product service may be useful. Do not couple the two apps or deploy a worker until data access, costs and design have been reviewed.

## 7. Illumination and atmospheric transmission

### 7.1 Earth's shadow

For a cloud sample at position vector P (Earth-centred, in metres) and unit vector S from the Earth towards the Sun, determine whether the ray P + tS, t ≥ 0, intersects the Earth sphere. In the idealised spherical model:

```text
tClosest = -dot(P, S)
if tClosest <= 0: geometrically sunlit
else: sunlit if length(P + tClosest*S) > R
```

Use a consistent solar direction and Earth-fixed coordinate frame, calculated for the actual timestamp. This is a point-Sun geometric test; finite solar disk, atmospheric refraction, aerosol scattering and terrain complicate the shadow boundary. Allow a soft transition for rendering, with the approximation explicit.

At altitude h, the geometric Sun can be below the local horizontal by roughly arccos(R/(R+h)) and still reach the cloud. At 1 km this is about 1°, at 4 km about 2°, and at 9 km about 3°. A cloud farther west also experiences a different local solar angle than the beach. Hence use illumination at each cloud sample, not the observer's sunset time to switch all clouds off.

### 7.2 Cloud and air transmission

The most advanced design estimates three separate transmissions:
- T_disk: observer to solar disk.
- T_sun: cloud to Sun (solar illumination path, including Earth shadow).
- T_view: observer to selected cloud.

For actual optical depth tau, transmission follows exp(-tau). If a physical extinction coefficient is unavailable, use a clearly labelled **effective transmission proxy**, not a physical or calibrated probability. Cloud cover cannot uniquely determine tau.

An initial heuristic can sample a ray through reconstructed layers and reduce a transmission proxy according to estimated obstruction, layer occupancy, path length and visibility. Do not independently multiply identical overlapping values for every dense sample — this makes results depend arbitrarily on grid spacing. Aggregate unique or correlated obstruction segments and integrate with explicitly defined path length; test stability when increasing the number of samples.

Consider an ensemble of plausible vertical placements and cloud opacity assumptions. A wide spread between estimates is evidence to lower confidence, not grounds to manufacture precision.

For Phase 1, use simple directional cloud burden estimates and a geometric illumination gate. Introduce ray integration only after checking whether pressure profiles produce meaningful vertical information. Remote illumination paths may extend outside the sampled domain: flag unknown coverage; do not silently assume clear. Diffuse twilight scattering can remain when direct solar illumination vanishes, and must be represented separately from directly lit clouds.

### 7.3 Colour

Preserve the existing day/night background colour system. Add directional cloud lighting:
- Blend daylight cloud colour with warm low-Sun illumination based on sun elevation and estimated T_sun.
- Distinguish directly illuminated edges/underlayers and shadowed cloud portions.
- Use reduced contrast and atmospheric colour blending with distance.
- Fade direct illumination after each cloud enters Earth's shadow; retain plausible diffuse ambient twilight.
- Keep a clear-sky scattering gradient independent of whether clouds exist.

This is a physically informed visual approximation, not a promise of exact colour. Validate with real photos and observation logs rather than tuning to dramatic synthetic examples alone.

## 8. Sunset Prospects — product design

### Three independent quality indices (0–100)

1. **Solar disk visibility (D):** prospects for seeing the sun near its predicted setting time, including local cloud, distant cloud, haze and terrain.
2. **Sunset colour potential (C):** illuminated visible cloud canvas and clear-sky warm gradients near sunset.
3. **Afterglow potential (A):** post-sunset cloud illumination and diffuse twilight colour, with an estimate of persistence.

Display an overall grade, three components, forecast confidence, expected character, sunset time/azimuth, and best viewing window when data resolution permits.

### Grade bands (proposed)

| Score | Label |
|---:|---|
| 90–100 | Exceptional |
| 80–89 | Excellent |
| 65–79 | Very good |
| 45–64 | Worth watching |
| 25–44 | Subtle / muted |
| 0–24 | Poor |
| No sufficient data | Unavailable |

A score of 85/100 is a quality index, not an 85% probability. A score of 0 for disk visibility must not automatically imply a poor sunset. If the event is already over at real-world time, retain the event's forecast/observation and indicate its status; do not mistake the current zero solar visibility at night for a poor sunset.

### Optional viewing preferences

| Profile | Disk | Colour | Afterglow |
|---|---:|---:|---:|
| Balanced (default) | 25% | 50% | 25% |
| Colour / photography | 10% | 60% | 30% |
| Watching the Sun set | 70% | 20% | 10% |

Overall = weighted sum of the three event component indices; round only at presentation. Preferences change the composite, not underlying component scores, and should be stored in app settings if implemented. Avoid exposing complicated algorithm controls in the default production UI.

## 9. Reference scoring model and implementation strategy

### 9.1 Retain the original local-only baseline

The original guide used cloud canvas (up to 70 points), local low-cloud clarity (up to 30), plus low-cloud and humidity multipliers. Its initial canvas curves were:

| Layer | Plateau | Relative quality at 0% | At 100% |
|---|---|---:|---:|
| High | 25–65% coverage | 0.25 | 0.35 |
| Middle | 20–60% coverage | 0.20 | 0.25 |

Use these heuristics as the comparison baseline, not scientific thresholds. A monotonic penalty for low cover fails when the same coverage lies elsewhere in the sky or when a low horizon gap exists. Very high overcast high cloud can still be thin and attractive. Surface humidity is only a weak proxy for haze.

For reproducible A/B tests, implement the baseline as a separate pure function with explicit missing-data checks:

```javascript
const clamp01 = x => Math.max(0, Math.min(1, x));
const validPct = x => Number.isFinite(x) && x >= 0 && x <= 100;

function plateau(coverage, start, end, atZero, atHundred) {
  if (coverage < start) return atZero + (1 - atZero) * coverage / start;
  if (coverage <= end) return 1;
  return 1 - (1 - atHundred) * (coverage - end) / (100 - end);
}

function localSunsetBaseline({ low, mid, high, rh }) {
  if (![low, mid, high, rh].every(validPct)) return null;
  const hq = plateau(high, 25, 65, 0.25, 0.35);
  const mq = plateau(mid, 20, 60, 0.20, 0.25);
  const layerBonus = high >= 15 && high <= 80 &&
                     mid >= 15 && mid <= 80 ? 0.1 : 0;
  const canvas = Math.min(1, 0.6*hq + 0.4*mq + layerBonus) * 70;
  const clarity = 30 * clamp01(
    low <= 15 ? 1 - 0.1*low/15 :
    low <= 65 ? 0.9 - 0.7*(low-15)/50 :
                0.2 - 0.2*(low-65)/35
  );
  const blocker = low > 40 ? Math.max(0.35, 1 - 0.65*(low-40)/60) : 1;
  const humidity = rh > 75 ? Math.max(0.78, 1 - 0.22*(rh-75)/25) : 1;
  return {
    score: Math.round((canvas + clarity)*blocker*humidity),
    canvas, clarity, blocker, humidity
  };
}
```

Original examples recomputed from the supplied function: (low, mid, high, RH) = (5,35,50,62) gives 99; (0,0,5,55) gives 52; (75,20,55,92) gives 39. The latter two correct the arithmetic examples in the original guide. Legacy grade bands can remain in comparison diagnostics; use the new bands for the new product. Missing data returns unavailable rather than defaults to clear.

### 9.2 Phase 1 geographic heuristic

Do not start by promising pressure-level ray tracing. Prove that remote data adds value:

- Compute local and offshore cloud cover by layer and actual solar bearing.
- For disk visibility, derive a low-elevation obstruction proxy from the central solar corridor, weighting cells by apparent elevation overlap and distance, using plausible cloud heights/thickness. Include middle/high layers when geometry permits obstruction. Use neighbouring spokes to assess spatial robustness, not as equal substitutes for the central line.
- For colour, calculate visible middle/high cloud canvas over a wider section of sky. Estimate solar access separately from the disk view using relevant westward samples and approximate heights. Apply basic Earth-shadow calculations to cloud regions.
- For afterglow, repeat cloud illumination estimates after sunset and include a conservative diffuse twilight baseline.
- Include a visibility proxy derived from actual visibility when available; use humidity/dew-point information only as supporting context.
- Use a terrain horizon mask if available. Otherwise flag terrain uncertainty.
- Separate quality from confidence. If central data are missing, do not produce a confident favourable grade.

For the laboratory, expose the assumed mapping from cover and geometric overlap to a normalised obstruction proxy. Test alternatives (e.g. maximum weighted obstruction versus path-length-weighted aggregation) against observations. Do not equate 70% cover at an offshore forecast grid point with exactly 70% disk occultation.

### 9.3 Advanced candidate index formulation

The following is a starting composition of normalised inputs (all in [0,1]), not a calibrated model. Physically necessary conditions act as gates, not small additive penalties. Define the inputs separately and show them in diagnostics.

**D: disk visibility**

- H: geometric disk visibility factor, considering terrain/horizon and the finite solar disk (0 if certainly hidden).
- T_disk: cloud obstruction transmission proxy for observer-to-Sun.
- V_disk: atmospheric transparency proxy for the same viewing direction.

```text
D(t) = 100 × H × T_disk × V_disk
```

If T_disk already includes aerosol/air extinction, set V_disk to 1 rather than double-counting it. Only calculate during the disk viewing interval.

**C: sunset colour**

Use visible cloud cells, with angular-area weights w, cloud-canvas quality Q, direct solar geometric illumination L, cloud-to-Sun transmission T_sun, and observer-to-cloud transmission T_view.

```text
cellContribution = Q × L × T_sun × T_view
canvasColour = weighted_mean(cellContribution, w)
C(t) = 100 × clamp01(0.30 × clearSkyColour + 0.70 × canvasColour)
```

Here clearSkyColour is the estimated visible, warm clear-sky gradient, independent of the cloud canvas; reduce it when low sky is obscured. Define weights from projected angular area and a configurable middle/high emphasis (initially 40:60 when comparable); low clouds may contribute through illuminated edges. Normalise against the total target visible sky area (including cloud-free areas), not only bright cloud cells. If Q already encodes cover fraction, do not multiply occupancy into it again. Tune any plateau preference against data; avoid penalising a possible high thin overcast too harshly.

Direct colour should vanish when direct cloud illumination is absent, but diffuse illumination need not. If desired add a bounded diffuse cell term and renormalise; do not accidentally score darkness as colourful.

**A: afterglow**

Re-evaluate visible illuminated cloud contribution and clear/diffuse glow after conventional sunset. Define G(t), a [0,1] proxy for observed glow including both components. Integrate with time using an explicit twilight window, and rate both peak and persistence:

```text
A = 100 × clamp01(0.60 × sustainedPeak(G) + 0.40 × mean(G over twilight window))
```

For initial testing, evaluate sunset to end of civil twilight as the principal window, and report a separate residual-glow estimate through nautical twilight. Alternative objectives can extend the main window, but do not penalise brief exceptional displays arbitrarily. Keep afterglow distinct from pre-sunset colour.

### 9.4 Event summaries and viewing window

Use time steps around five minutes from approximately 45 minutes before sunset until nautical twilight ends, or from the +10° geometric solar elevation crossing. The solar geometry has fine resolution, but weather data may be hourly or coarser; the resulting five-minute curve is an interpolated estimate, not five-minute predictive skill.

- D event component: average over the last approximately 10–15 minutes before conventional sunset (disk visibility interval), optionally also report terminal visibility.
- C event component: sustained maximum of C(t) around sunset (e.g. highest 10-minute running mean between +5° and −3°).
- A event component: peak plus persistence calculation above.
- Overall event score: weighted combination of event components, not average including daylight/night intervals when a component is inapplicable.
- Viewing window: contiguous period of favourable estimated combined viewing quality, using only eligible components and a smoothing/minimum-duration rule. If disk and afterglow have distinct peaks, report two windows rather than one misleading span.
- Display rounded windows (e.g. 17:05–17:40), with a statement such as “Approximate; weather conditions resolved hourly.”
- If appropriate, report the reason a short window is suggested (e.g. “best colour after the solar disk is obscured”).

Avoid averaging two hours of weather into a single atmospheric state. Interpolate instantaneous cloud/visibility variables appropriately and evaluate actual solar elevation for each instant. Accumulated precipitation must not be interpolated as an instantaneous cloud measurement.

### 9.5 Simple event-composite interface

```javascript
const profiles = {
  balanced:    { disk: 0.25, colour: 0.50, afterglow: 0.25 },
  photography: { disk: 0.10, colour: 0.60, afterglow: 0.30 },
  solarDisk:   { disk: 0.70, colour: 0.20, afterglow: 0.10 }
};

function grade(score) {
  if (!Number.isFinite(score)) return "Unavailable";
  if (score >= 90) return "Exceptional";
  if (score >= 80) return "Excellent";
  if (score >= 65) return "Very good";
  if (score >= 45) return "Worth watching";
  if (score >= 25) return "Subtle / muted";
  return "Poor";
}

function compositeSunset({ disk, colour, afterglow }, profile = "balanced") {
  const values = [disk, colour, afterglow];
  if (!values.every(x => Number.isFinite(x) && x >= 0 && x <= 100))
    return { score: null, rating: "Unavailable" };
  const w = profiles[profile] ?? profiles.balanced;
  const score = Math.round(disk*w.disk + colour*w.colour + afterglow*w.afterglow);
  return { score, rating: grade(score) };
}
```

Illustrative scores (not model forecasts):
| Case | D | C | A | Balanced |
|---|---:|---:|---:|---:|
| Clear golden ocean sunset | 95 | 48 | 35 | 57 |
| Fiery sky with disk visible | 92 | 88 | 78 | 87 |
| Disk hidden but brilliant cloud colour | 10 | 92 | 85 | 70 |
| Dark opaque cloud deck and poor visibility | 5 | 12 | 10 | 10 |

These values deliberately illustrate how viewing preferences matter. For the first case, solar-disk profile yields 80 (excellent), even though balanced is 57. If clear sunsets are deemed undervalued in the balanced profile, adjust weights or clear-sky baseline empirically; do not infer that a clear sunset is inherently mediocre.

## 10. Confidence and provenance

Keep confidence separate from predicted quality. Start with High / Moderate / Low / Unavailable and explicit reason codes; avoid a pseudo-probability.

Consider:
- Forecast lead time and age of data/issue time where available.
- Coverage of local, central corridor and wider fan data.
- Source model resolution versus target cloud geometry.
- Consistency across successive forecasts or supported ensemble members, when available.
- Sensitivity to plausible cloud heights and opacity assumptions.
- Presence or ambiguity of near-horizon gradients.
- Satellite confirmation for near-current conditions, if available.
- Terrain horizon mask availability.
- Weather-model and observation discrepancies.

Suggested initial rules: unavailable if essential local or central-corridor information is missing; low if data are stale, distant lead-time or narrow gaps are unresolved; moderate for fresh deterministic forecasts with adequate coverage; high only when observations or multiple independent indicators support it and the geometry is robust. These rules themselves require calibration.

Missing values are distinct from zero. Never substitute 0% clouds for unknown. If an optional factor is missing, use a documented neutral default only for that optional factor, lower confidence if material, and report it. Allow existing renderer fallback while clearly identifying the sunset forecast as incomplete. Do not re-normalise composite weights silently if a component is unavailable.

Example response shape (illustrative):
```json
{
  "schemaVersion": 1,
  "algorithmVersion": "experimental-geographic-1",
  "beachId": "catalogue-id",
  "dateLocal": "2026-12-18",
  "timezone": "Europe/Lisbon",
  "sunsetUtc": null,
  "sunsetAzimuthDeg": null,
  "status": "example_only",
  "profile": "balanced",
  "quality": {"disk": 92, "colour": 88, "afterglow": 78, "overall": 87, "grade": "Excellent"},
  "confidence": {"level": "moderate", "reasons": ["hourly_model_data", "cloud_heights_estimated"]},
  "character": ["clear_solar_corridor", "favourable_upper_clouds"],
  "viewingWindows": [],
  "source": {"provider": "Open-Meteo", "model": null, "fetchedAtUtc": null, "issueTimeUtc": null},
  "coverage": {"local": true, "corridorFraction": 0.95, "fanFraction": 0.92},
  "warnings": ["illustration_not_forecast"]
}
```

Actual results must carry real timestamps, coverage, input provenance, configuration and relevant missing-data flags. Include a time series only when useful; cache it rather than storing unnecessary duplicate forecast blobs.

## 11. Sunset character and explanations

Generate descriptions deterministically from the dominant factors and score components. Allow more than one character when appropriate.

| Character | Indicative conditions |
|---|---|
| Clear golden sunset | High disk visibility, clear sky, relatively little cloud canvas |
| Fiery sky | Strong illumination and visible middle/high cloud canvas |
| Golden horizon gap | Low-level opening toward sun with more extensive cloud above |
| Extended pink afterglow | High clouds and continued illumination after sunset |
| Hazy / aerosol-influenced | Dust or moderate haze may alter colours; quality uncertain |
| Obscured sunset | Dense cloud/poor visibility along solar and/or viewing paths |
| Mixed conditions | Important components disagree or forecast is spatially variable |

Example explanation: “The western solar corridor is mostly clear, with scattered high clouds likely to remain illuminated into civil twilight.” Conversely: “Offshore low cloud may mask the solar disk, but middle and high clouds could still develop colour.”

Avoid asserting a specific gap or actual colour unless supported by evidence. Use “potential”, “likely”, and “model suggests” where appropriate.

## 12. UI integration in Praias

### Compact display

In the existing LiveSky area or via its solar event details, add a compact item, with access to the full prospects panel:

```text
Sunset  17:16   239° WSW      Prospects 87 · Excellent
```

This example is illustrative, not a live forecast. Consider also a daily forecast entry for each of the next seven dates when data availability and API budget permit.

### Detailed panel

```text
SUNSET PROSPECTS                 87/100 · Excellent
Santa Cruz                       Confidence: Moderate

Solar disk visibility           92/100
Sunset colour potential         88/100
Afterglow potential              78/100

Mostly clear western horizon; favourable upper clouds.
Sunset 17:16 · 239° WSW
Best viewing window ~17:05–17:40
Civil twilight ends [calculated time]
Nautical twilight ends [calculated time]

[View quality timeline]   [Cloud map / diagnostics]
```

Use the selected beach, time and user profile. Clearly identify when a historical or forecast simulation is shown rather than live conditions, and when historical atmospheric data are unavailable.

- Timeline: distinguish disk visibility, colour and afterglow by labels and line styles as well as colour. Indicate actual event times, civil and nautical twilight boundaries, and approximate favourable windows. Show disk curve only when astronomically relevant.
- Data freshness: show source, forecast age and warning for stale/partial data without cluttering the main display.
- Accessibility: do not rely on red/green distinction. Use numerical scores, text labels, contrasting blue/amber/purple or other accessible colours, distinct chart line styles and tested light/dark contrast. Respect existing user-adjustable tile opacity, adaptive halo and font-size settings.
- Controls: viewing preference in Settings; advanced laboratory sampling and algorithm controls outside default dashboard.
- Optional observation entry from the sunset details, and exportable observation pairs.

## 13. Request budgeting, caching and reliability

Open-Meteo supports multi-location requests, but one HTTP request is not necessarily one billable/allowance API unit. Official pricing describes variable count, forecast duration, model and location considerations; verify effective accounting and current access terms before rollout. Do not assume a particular free limit or that batching eliminates the per-location cost.

Revised exploratory load: 14 remote display points, 18 remote sunset points plus one local point, and optionally four aerosol points (including local). Deduplicate compatible samples. A 19-point sunset request with 26 fields for 48 hours contains 23,712 scalar values before metadata. Do not equate this with provider quota units. Prioritise sunset requests; defer the fan until rendering development.

Recommended architecture:
1. Reuse existing local weather and provider abstraction.
2. Fetch remote samples asynchronously only when LiveSky or sunset forecast requires them.
3. Group deduplicated coordinates/variables/model/time coverage in bounded batches (test URL length, latency and error limits).
4. Prioritise local and central corridor, then wider fan/upper profiles.
5. Cache keyed by source/model, coordinate/grid identity, variable set, forecast time range, and configuration version. Store valid UTC times, freshness and provenance.
6. Reuse data across neighbouring beaches and nearby dates only when resolution/provenance genuinely permit it.
7. Invalidate logically when the provider/model/options change; never mix different types without tracking it.
8. Cancel or ignore obsolete requests when switching beach/date; use request generation tokens and AbortController where supported.
9. Handle timeouts, offline, rate limits, partial responses and invalid values; use backoff with jitter and avoid request storms.
10. Show stale data as stale, or unavailable when beyond configured validity. Existing LiveSky remains functional.
11. Keep animation request-free. Use cached frames/fields.
12. Record diagnostics: requested unique coordinates, HTTP requests, estimated API units, actual known quota signals, response bytes, latency, cache hit rate and fallback count. Make explicit when API units are estimated.
13. Test on desktop and iPhone PWA before release; monitor memory, render/frame timing, initial dashboard responsiveness, navigation and offline behaviour.

For a future shared service, Cloudflare Worker/KV/D1/R2 choices depend on the cached data shape and retention requirements. Do not expose private provider credentials or bypass usage terms. No continuous backend polling is required for the initial laboratory. Reassess after empirical budget testing. Preserve required data-provider attribution.

## 14. Forecast validation and observation logging

The scoring system is fundamentally aesthetic and partly subjective. It must be validated against actual observed conditions before numerical thresholds are considered reliable.

### Optional user observations

Capture:
- Beach ID, coordinates, observer elevation if known, date/local time and observing interval.
- Solar disk at horizon: visible / partly / not visible / not observed.
- Overall grade: 1–5, optional.
- Sunset colour: none / mild / strong / exceptional, optional.
- Afterglow: none / mild / strong / exceptional; approximate end time if observed.
- Horizon condition: clear / cloud bank / narrow gap / terrain / haze / unknown.
- Optional notes and photograph (explicit user action; no automatic upload).

Save the forecast snapshot actually used, including lead time, issue/fetch time, raw source fields or reference to immutable snapshot, algorithm/settings version, scores and confidence. Do not overwrite that prediction with a newer forecast when recording the outcome. Missing observations are not negative results. Keep storage local initially and offer JSON/CSV export for analysis.

### Evaluation plan

Start at Santa Cruz/Santa Rita, then include other locations, seasons, elevations and weather patterns. Avoid selecting only spectacular sunsets. Record unsuccessful or ordinary evenings too.

Measure:
- Solar visibility as an ordinal/binary endpoint (respect partly/unknown): confusion matrix, sensitivity, specificity and sample counts if a classification threshold is used.
- Correlation and ordinal agreement of colour/afterglow scores with ratings; report mean absolute error only after defining compatible scales.
- Discrimination of excellent versus ordinary sunsets; precision/recall with denominators.
- Timing-window errors when the actual peak was observed.
- Reliability by lead time, model, and confidence tier; compare whether low-confidence predictions have larger errors.
- Baseline local-only versus geographic heuristic versus pressure-level methods on identical captured forecasts.
- Performance/API cost and data availability.

Do not claim calibrated probability from an aesthetic index. Use held-out dates or locations for evaluation after tuning, not the same examples used to select weights. For historical tests, distinguish model forecasts issued before the event from reanalysis or retrospective observations to avoid forecast hindsight leakage. If only retrospective data are available, use them to test rendering/geometry, not claim forecast skill.

## 15. LiveSky Atmospheric and Sunset Laboratory

Before integration, build a standalone test page or existing-style laboratory entry within the repository, using the existing app's relevant modules without disrupting production.

Required lab features:
- Beach/location selection, including Santa Cruz and Santa Rita.
- Date/time simulation with astronomical event marks.
- Map of requested/returned sample points, ring distances, source grid cells and solar corridor.
- Vertical cross-section along selected bearing showing estimated cloud layer bounds, local horizon, visibility and illuminated regions.
- Side-by-side legacy local renderer and directional renderer at identical time and location; pressure-level renderer when available.
- Controls for fan extent/spacing, distance rings, cloud heights/thickness, visibility/opacity proxy, scoring weights and refresh/cache settings. These controls are experimental, not default production settings.
- Time curves and per-component score explanations.
- Synthetic data fixtures independent of network; real forecast retrieval mode with diagnostics.
- Save/reload configuration and export diagnostic snapshot/observation pair.

A map and cross-section should let the developer answer: “Which remote cloud region led to this dark horizon or favourable colour prediction?” Rendered cloud shapes are illustrative; map sample data and assumptions should be inspectable.

## 16. Test cases and acceptance criteria

### Geometry and data tests

- Bearing 90° east, 180° south, 270° west; summer >270° sunset sector; azimuth wrapping and annual bounds.
- Geodesic distance/destination round-trip, near coast and offshore.
- Same cloud altitude at increasing distance produces decreasing apparent elevation.
- 1 km at approximately 113 km for sea-level observer gives near-zero geometric elevation.
- High observer/sea horizon depression, hidden cloud base but visible top, terrain obstruction.
- Earth's shadow changes with location and cloud height, including western remote clouds after local sunset.
- Correct UTC/local conversion, DST, forecast hourly interpolation, midnight/date changes and simulator navigation.
- Valid zero cover versus missing/null/NaN/out-of-range values; duplicate grid cells; partial arrays; stale/offline source; unsupported pressure levels.
- Offshore returned coordinate checks; pressure heights below terrain rejected.
- Increasing sampling density should not arbitrarily increase opacity or collapse quality solely because more samples are present.

### Synthetic visual/score fixtures

| Fixture | Expected qualitative result |
|---|---|
| Clear local sky; clear ocean corridor | High disk visibility, clear horizon, modest cloud canvas |
| Clear local sky; opaque low cloud wall in west | Low disk visibility; correctly located distant compressed cloud bank |
| Low clouds in east, clear west | Avoid unjustified western sunset penalty |
| Low west cloud obscures disk; upper clouds sunlit and visible | Disk poor; colour/afterglow may remain high |
| Opaque offshore illumination blocker; favourable local high cloud | Reduced direct cloud-colour potential despite ideal cover |
| Overcast overhead with genuine clear solar gap | Potential bright horizon and illuminated underlayer |
| High cirrus after sunset | Direct highlight persists until cloud-specific Earth shadow |
| Persistent surface fog or rain | Lower transparency and visibility despite upper cloud canvas |
| Thin high overcast | Do not automatically classify as poor |
| Night with moon / no moon | Appropriate ambient brightness and occultation, no sunlight from shadowed regions |
| Missing offshore data | Local rendering fallback, incomplete/unavailable or low-confidence forecast |
| Cliff or east-facing beach with land horizon | Terrain-aware result or explicit terrain uncertainty |

Tests should check qualitative inequalities and consistent model responses, not hardcode unsupported exact grades. For fixed synthetic inputs, implement deterministic numerical unit tests of the scoring functions.

### Regression criteria

- Existing LiveSky astronomy and controls unchanged unless explicitly approved.
- Dashboard initial load does not wait on new remote weather fetch.
- Existing user settings and data preserved; feature flag permits disabling and returning to current renderer.
- Smooth spatial/time transitions; no obvious sector seams, refresh flicker or duplicate clouds from overlapping samples.
- Render output and score diagnostics agree about the same atmospheric field; no misleading guarantee of visibility.
- Desktop and iPhone PWA work within established memory/network/render budgets. Measure baseline first and agree acceptable changes rather than inventing pass thresholds.
- All optional external data limitations, provider attribution and unavailable states documented.

## 17. Recommended phased implementation

| Stage | Deliverable | Decision gate |
|---|---|---|
| 0 | Source audit and offshore API probe | Confirm supported fields and actual returned data |
| 1 | Local-only scorer and legacy control | Deterministic fixtures, missing-data handling |
| 2 | Sunset corridor and cross-section | Compare coherent ECMWF and ICON fields |
| 3 | Earth shadow and independent viewing/illumination paths | Geometry tests and sensitivity to assumptions |
| 4 | Compare local, directional, vertical and enhanced scorers | Evidence of improvement, observation logging |
| 5 | Experimental sunset grades in existing lab | Review scores, cost and confidence |
| 6 | Coarse directional horizon and cloud lighting | Preserve mobile rendering and contrast |
| 7 | Production forecast grades and optional LiveSky enhancement | Regression and user approval |
| 8 | Calibration and optional satellite/aerosol enhancements | Held-out observations and measured benefit |

Prediction precedes rendering. Do not modify production during feasibility work. The satellite feasibility and fusion branch described in Section 23 now runs in parallel with the Phase 1 laboratory checks, before deciding the production scoring or renderer contract. It need not block the initial model-only diagnostic run.

### Immediate Codex handoff

Inspect the latest Praias source ZIP/repository first. Report existing file/module architecture and weather request pathways, identify clean extension points, and propose the smallest reversible Stage 0–1 patch. Do not replace the current LiveSky, introduce new dependencies unnecessarily, deploy a cloud service or alter production settings without approval. Use the existing project's code conventions and remove temporary diagnostic noise after validation.

Provide an implementation plan with:
1. A list of relevant source modules and current behaviour.
2. A verified provider capability matrix and sample request/response evidence, including missing offshore values and effective quota accounting.
3. Proposed local cache/data structures and UI/lab route.
4. Synthetic fixture definitions and unit tests.
5. A small end-to-end remote sampling experiment for one beach.
6. A rollback/feature-flag strategy.
7. Explicit open questions and decisions required before proceeding.

Future extensions from the same scene: sunrise quality (solar corridor mirrored dynamically), moonrise/moonset visibility, stargazing and planetary visibility, meteor-shower prospects, golden/blue-hour photography, and beach environmental alerts. Avoid duplicating atmospheric retrieval for each feature.

## 18. References and unresolved issues

Primary documentation reviewed for this proposal (18 December 2026):
- Open-Meteo Forecast API — https://open-meteo.com/en/docs — forecast variables, pressure levels, geographic queries; verify specific model support.
- Open-Meteo Single Runs API — https://open-meteo.com/en/docs/single-runs-api — potential provenance/reproducibility and pressure profiles.
- Open-Meteo Air Quality API — https://open-meteo.com/en/docs/air-quality-api — aerosol optical depth and CAMS-derived air-quality variables.
- Open-Meteo pricing and accounting — https://open-meteo.com/en/pricing — query-unit accounting and attribution.
- Open-Meteo Ensemble API — https://open-meteo.com/en/docs/ensemble-api — optional model-ensemble forecast research.
- US National Weather Service, Definitions of Twilight — https://www.weather.gov/fsd/twilight — conventional geometric solar elevation boundaries.
- EUMETSAT user portal — https://user.eumetsat.int/ — candidate source for direct satellite cloud products; see the more recent KNMI research and source links in Section 23.
- User-supplied Portugal Sunset Guide & Open-Meteo Scorer — baseline scoring heuristic and coastal sunset concepts.

Outstanding research:
- Which fixed source models best cover the near and far Atlantic, at what resolution and with which pressure-level fields?
- What is the effective billable API usage for batched points, variables and multi-day forecast requests under the user's plan?
- Can useful cloud base/top or optical properties be estimated from available data without overclaiming precision?
- How much distant illumination corridor coverage is necessary for improvements over a local-only scorer?
- How accurately do model-grid cloud fractions predict the presence of a visible horizon bank or gap?
- What real sunset observations are sufficient to justify adjusting weights, thresholds and confidence labels?
- Can the documented KNMI regional satellite service deliver actual cloud-mask/top-height and other fields economically, with acceptable latency, registration, quality flags and access rights? See Section 23.

A live API request was attempted on 18 December 2026 but no response could be retrieved (network/DNS and web retrieval limitations). No provider capability is confirmed by that attempt. No production source modifications, subscriptions or satellite requests have been performed. The recommended experimental settings and algorithm weights are provisional; validation is part of the development, not an optional afterthought.

**Core recommendation:** build a single geographically informed atmospheric model, first using the existing three cloud layers and modest remote sampling, then use it consistently for LiveSky appearance and an interpretable sunset quality forecast. Advance to detailed vertical profiles and illumination only when the evidence shows that the added complexity improves actual coastal predictions.


## 19. Source audit — verified integration findings

Reviewed selected source files supplied by Bill, not a complete repository snapshot.

| File | Finding and integration decision |
|---|---|
| `celestialService.js` | Reuse `calculateSolarPosition`, `getSolarHorizonTimes` and existing azimuth mapping. Half-range 125° around south. Distinguish geometric and apparent elevation. |
| `celestialFormatter.js` | Reuse celestial altitude/azimuth projection and horizon inset; verify clipping for elevated observers. |
| `weatherService.js` | Best Match plus `ecmwf_ifs` cloud override, guarded by completeness and time alignment. Existing five-day historical requests must not be copied to remote profiles. Existing local visibility, dew point, clouds, radiation and sunshine duration are useful. |
| `weatherRequests.js`, `weatherScheduler.js`, `weatherState.js` | Existing beach cache, cancellation, generation tokens, freshness and retry architecture. Keep remote atmosphere independently scheduled and cached; reuse patterns, not necessarily cache instances. |
| `weatherFormatter.js` | `pressureTimeline` demonstrates absolute-time interpolation and rejection of missing/discontinuous values. Reuse principle for instantaneous fields, not accumulations. |
| `liveSky.js` | Consumer of application-owned weather and clock. 24-hour preview, renderer update options, adaptive contrast and protanopia handling. No atmospheric fetches inside rendering or animation. |
| `sky-live-preview-adapter.js` | Existing laboratory consumes application environment and isolates settings. Extend this lab rather than create a competing production system. |
| `skyBackground.js` | Shared global `window.createSkyBackground` definition at line 392 in inspected copy. Existing seeded cloud patches, tier morphology, overcast decks, mobile SVG image tiles and animation. Preserve them. Current low/mid cloud fills equal high cloud fill; current palette is primarily solar-elevation dependent, not cloud-specific illumination. |
| `background.js` | Simple CSS theme selector, not detailed cloud renderer. |

The production application environment coordinator has now been located in the supplied archive (see Section 22). The wider import graph and production integration are not yet tested.

### Rendering contract

Extend existing renderer options with optional `atmosphericScene`; absence preserves existing behaviour. Add a non-repeating geographically positioned distant cloud layer, retaining mobile repeating textures for local clouds. Blend local and remote coverage without double-counting. Directional twilight within LiveSky only initially; preserve dashboard vertical gradient and contrast model. Do not let decorative animation move a predicted obstruction into or out of the scoring ray. Rendering settings must never affect scores.

### Additional physics and algorithm decisions

- Exact spherical intersection distance along a ray at elevation a from sea level to shell altitude h: `-R*sin(a) + sqrt(R²*sin²(a) + 2*R*h + h²)`. This is slant distance, not surface arc distance; convert before generating geographic samples.
- Overhead geometric shadow height for solar depression δ: `R*(sec(δ)-1)`. For 1°, 2°, 3° approximately 0.97, 3.88, 8.74 km. Use local solar direction at each cloud, not beach sunset time.
- For cloud fractions 0.4, 0.5, 0.6, maximum-overlap combined cover is 0.6, independent overlap 0.88, disjoint-as-possible 1.0. These are illustrative column-cover assumptions, not slant transmission. Test correlated overlap and opacity sensitivity; do not treat cover as optical depth.
- Surface DNI and clear-sky DNI ratio may be a diagnostic before sunset, only with compatible time conventions and non-negligible denominator. It is not a direct measurement of remote cloud-path transmission. AOD and visibility are distinct quantities; no automatic aerosol bonus.
- Evaluate clear-sky beauty independently of cloud canvas; avoid double penalties and arbitrary coefficient proliferation. Existing score equations remain candidates, not calibrated predictions.

## 20. Reproducible offshore feasibility experiment

Companion `sunset_api_probe.py` uses Python standard library only. Run from a terminal with internet access: `python sunset_api_probe.py`. It calculates a provisional event bearing for Santa Cruz (approximate coordinates 39.13, -9.38), using a simplified solar declination formula solely for sampling. Production must use existing ephemeris and actual catalogue coordinates. Override `--azimuth`, `--latitude`, `--longitude` and `--date` if desired. Forecast starts at provider current UTC date; `--date` selects geometry only, not historical retrieval. Default two-day forecast. Run `--help` for options.

The probe first tests individual model field families at one offshore point; then batches the corridor using supported families. It preserves raw response bodies, request URLs, HTTP status, latency, bytes, requested/returned coordinates, units, non-null counts and duplicate returned coordinate groups. Models: existing `ecmwf_ifs`, candidate `icon_global`, optional `icon_eu`. Pressure candidates 975/950/925/850/700/500/300/200 hPa; test each separately to avoid one unsupported level invalidating all others. Model-specific availability is not presumed. Returned coordinates are a proxy for grid identity, not proof of independent native grid cells. No automatic retries or recurring polling. Actual provider usage units are unknown. Review provider terms before running larger experiments.

Next decision: compare returned profiles and missingness, check actual valid times and near-sunset coverage, then build local and directional scoring fixtures. Do not select a winning model based solely on field availability. The probe does not yet calculate forecast skill or grade sunsets. Preserve its output ZIP or directory for the next review.

## 21. Verified offshore experiment — 18 December 2026

Evidence: user-supplied `sunset_probe_results.zip`, raw JSON and report.json. Approximate Santa Cruz 39.13 N, 9.38 W; bearing 239.9802 degrees; 19 points, 48 hourly timestamps from 18 December 00 UTC to 19 December 23 UTC. 42 HTTP requests, all 200. This is one forecast snapshot, not an observation or skill validation.

| Field | ecmwf_ifs | icon_global |
|---|---|---|
| Native low/mid/high cover | 912/912 each | 912/912 each |
| Visibility | 912/912 | Single-point probe all null |
| DNI, diffuse radiation, RH, dew point | 912/912 each | 912/912 each |
| Cloud cover and geopotential height at all eight candidate levels | Single-point paired and individual probes all null, undefined units; omitted from corridor | 912/912 each of 16 fields |

Do not generalise this ECMWF result to other model identifiers or endpoints. ICON is the leading vertical-profile candidate, not a proven better forecast. Preserve production ECMWF cloud override. ECMWF visibility can be a separately labelled contextual input, not a coherent ICON field. Both radiation fields are surface quantities; verify interval semantics before using them.

| Metric | ECMWF | ICON |
|---|---:|---:|
| Full corridor latency seconds | 0.334 | 0.389 |
| Raw corridor bytes | 60160 | 142360 |
| Distinct returned horizontal coordinates | 19 | 17 |
| Maximum requested/returned horizontal displacement km | 6.22 | 8.81 |

ICON indices 0 and 1 share horizontal coordinates but returned elevations differ (36 and 0 m); indices 3 and 11 share coordinates and elevation. Use returned positions for geometry; preserve requested coordinates and elevation/provenance for cache identity. Quota units and native grid resolution not established by this test.

### Central corridor at 17 UTC, 18 December

| Requested distance km | ECMWF low/mid/high % | ICON low/mid/high % |
|---:|---|---|
| 0 | 17/10/27 | 98/97/90 |
| 10 | 6/59/24 | 98/97/90 |
| 25 | 25/93/40 | 82/87/78 |
| 50 | 92/100/20 | 78/89/1 |
| 75 | 100/100/2 | 69/95/4 |
| 100 | 80/100/8 | 92/94/0 |
| 150 | 99/99/2 | 97/89/1 |
| 200 | 100/100/4 | 86/95/9 |
| 300 | 91/70/15 | 87/80/12 |
| 400 | 44/5/64 | 69/43/19 |
| 500 | 34/5/51 | 49/24/2 |

At 75 km ICON pressure-level cover from 975 to 200 hPa is 0,7,13,100,0,0,0,0 percent, at heights 327,547,771,1474,3060,5724,9444,12105 m. Native mid cover is 95% despite zero at 700 and 500 hPa. This is evidence that sparse pressure sampling cannot replace native layer cover. Elevated cloud and relatively clear lower samples suggest a possible under-deck light path, not proof of a continuous gap. Do not interpolate a clear column solely from zero pressure-level cover. At the beach ECMWF low/mid/high 17/10/27 versus ICON 98/97/90: large model disagreement. Both show extensive offshore low clouds. No actual sunset observation supplied; no calibrated grade justified.

### Next algorithm experiment (no additional API requests required)

Use the captured JSON as immutable fixtures. Implement spherical ray/shell intersections with actual returned coordinates, observer height sensitivity (0, 10, 36 m illustrative, not measured observer elevation), geometric solar centre and finite disk; sample the central ray at each valid time. Reconstruct vertical occupancy with pressure heights and native-layer constraints, compare alternative vertical placements consistent with native cover. Do not infer cloud thickness from a single occupied pressure level. Evaluate low-angle obstruction with correlated-cell aggregation and sensitivity to assumed opacity. Separate cloud-to-Sun and cloud-to-observer paths. Compare full eight levels against reduced subsets using the same snapshot; retain eight until evidence supports reduction. Report uncertainty where ray exits sampled domain or between sparse spokes. Compare local baseline, native directional and profile models, without claiming observed skill. Use existing celestial service with explicit UTC adapter for production. The probe date is geometry only; no forecast issue time captured. The snapshot was retrieved around sunset, so it cannot establish earlier forecast skill.

General horizon remains secondary: seven bearings and two rings using native layers only; prioritize detailed sunset corridor and prediction lab before renderer changes. No production files modified. Next release gate: deterministic geometry and obstruction fixtures, observation capture, then multi-date/model comparison.

## 22. Phase 1 laboratory delivery — 18 December 2026

### Source archive review and isolation

Inspected the directory structure of the supplied PraiasPortugal.zip (45 MB compressed, approximately 145 MB uncompressed, 3,674 entries) without extracting beach assets or images. In that snapshot:

- Production index.html includes src/js/celestialService.js, src/js/dataManager.js and src/js/skyBackground.js.
- src/js/app.js:72 defines subscribeApplicationEnvironment, and :214 constructs createLiveSkyController with that subscription. This is the environment coordinator previously sought.
- src/js/dataManager.js:158 constructs the weather scheduler; it owns acquisition and weather-state lifecycle rather than the sky renderer.
- src/js/skyBackground.js:392 defines the shared window.createSkyBackground factory. It is not merely an isolated test implementation.
- Existing labs/sky-live-preview.html and labs/README.md confirm the existing lab convention. The new sunset lab is intentionally standalone and does not replace that preview.

The lab vendors exact existing celestialService.js, environmentContext.js and weatherTime.js so it uses the same solar mathematics as production, passing UTC-backed civil dates and a zero offset. It does not import the production app, beach catalogue, renderer, animation loop, worker, scheduler or persistent weather cache. No original ZIP or production file is changed.

### What the new lab actually implements

1. Offline startup with both measured model response arrays from the supplied two-day experiment. The default is ICON Global at 17 UTC on 18 December, approximately Santa Cruz. Start with the experiment before requesting additional data.
2. Select model, one-minute valid time, observer altitude above mean sea level (default 2 m, not a surveyed beach height), pressure subset, central sample, pressure level, assumed diagnostic opacity and cross-corridor tolerance (default 25 km, illustrative). Jump to the standard sea-level last-limb sunset. Display geometric solar centre separately from apparent last-limb event.
3. Display requested and provider-returned positions, native low/mid/high cover curves, and paired pressure-level cloud fractions and geopotential heights. Native-layer plots use requested distance, while pressure markers and ray geometry use returned position. The plot is a local tangent projection, not a geographic coastline map. Pressure fields at absent levels remain absent. A zero cloud fraction at a target means that the target is hypothetical, not a forecast cloud.
4. Calculate observer-to-Sun, observer-to-target, and target-to-Sun paths with a spherical Earth (R = 6371 km), a distant Sun represented by a parallel light direction, and actual central-column intersection planes. Above-surface straight centre rays account for curvature and geometric Earth shadow. They do not model terrain, refractive bending or finite solar disc visibility. The same geometry is reused across alternative sampling and pressure configurations.
5. Match sampled columns with a cross-track tolerance; reject unresolved, below-model-surface or above-14-km intersections and points beyond the first Earth intersection. Do not extrapolate vertically outside the valid height range. Linearly interpolate cloud fraction between available valid pressure samples and adjacent hourly values; these are sensitivity approximations, not known continuous occupancy. Sparse or missing intermediate pressure levels can still hide a deck. No horizontal interpolation or three-dimensional cloud volume is inferred. Identical returned horizontal positions/elevations are not counted twice per ray; different returned elevations are retained and explicitly reported, but are not necessarily independent atmospheric cells.
6. Compare native-layer diagnostic (approximate fixed 0–2, 2–6, 6–14 km bands) with all available pressure levels, original eight, and compact six using the existing snapshot. Compact distance subset is 0,25,50,100,200,300,500 km. The only numeric obstruction proxy for now is maximum known sampled fraction times user-chosen opacity. It is not probability, transmittance or a calibrated forecast. Unresolved segments remain unknown and are counted separately. The legacy 0–100 local-only baseline remains explicitly labelled uncalibrated. No new sunset quality number has been manufactured from one forecast capture.
7. Save raw lab dataset JSON, diagnostic JSON and actual observation plus its original data and diagnostics. Import the lab snapshot or extract the original probe zip and select report.json and corridor JSON files together. No ZIP decoding, external libraries, WebGL or dependencies required by the lab. Browser layout is responsive CSS, Canvas 2D only, device pixel ratio capped at 2; no continuous simulation or animation. Computation happens only on control changes, and requests require an explicit click.
8. Optional manual one-batch data acquisition. Set decimal latitude/longitude and select one model, configuration and 1–3 forecast days. The current UTC date's standard sunset bearing is recalculated from project ephemeris. The fixed corridor is not adequate for full midday or sunrise directions. Importing live data never changes the archived fixture; restoring it does not reset the call ledger. Cache exact identical URLs in session for three hours; local UTC-day estimated expenditure is retained in browser storage when available. Failed/cancelled attempts are counted conservatively, no automatic retries, no background fetch. Use the same probe model identifiers; experimental alternatives remain unverified by an actual network response in this lab.

### Why the profile is not yet a grade

At 17 UTC, the same coordinate returned ICON native low/mid/high 98/97/90% versus ECMWF 17/10/27%. Both broadly indicate some offshore low cloud, but the disagreement in coverage at the beach is material. At 75 km ICON native middle cover 95% while the 700 and 500 hPa samples show zero. This is a genuine warning against treating a sparse pressure-profile ray as a clear or blocked continuous path. Both forecast models need to be retained as separate diagnostics in the lab, not averaged to hide disagreement. Implement a native-constrained occupancy range before creating disk, colour or afterglow scores. Candidate scores in Sections 9–12 remain research hypotheses, not production output.

### Additional data investigation and recommendations

Official Open-Meteo documentation reviewed on 18 December 2026:

| Candidate | Finding | Phase 1 / follow-up |
|---|---|---|
| ICON Global pressure-level cover and geopotential heights | Captured eight pairs complete at all 19 points and 48 hours. Provider describes pressure level humidity, temperature and height fields; derived pressure cover is a humidity-based estimate, not direct cloud optical thickness. | Leading vertical-geometry candidate. Try expanded 14 levels once and compare full vs original vs compact on identical capture. Test 1000 hPa carefully near/under surface. |
| ECMWF IFS 9 km | Provider confirms its 9 km HRES endpoint has no pressure-level data; captured data agrees. It does provide native fields and visibility. | Keep native cloud/visibility support. Do not repeatedly request unsupported heights. |
| ECMWF IFS 0.25° open data | Provider documents pressure fields; coarser (~25 km) spatial sampling and native 3/6-hourly times (hourly interpolation). | Optional independent vertical test, not yet probed; use supported documented subset and no presumed visibility. |
| ICON Europe | Regional domain may improve coastal detail but the offshore transect extends hundreds of km. | Optional trial only; reject missing data and do not silently splice models. |
| Pressure-level RH and temperature | Potentially useful for vertical moisture inversion and cloud phase; derived cloud cover is not independent of RH. | Optional checkbox for investigation; do not make standard or count humidity twice. |
| Instant direct normal and diffuse irradiance | Documented; standard radiation averages preceding hour, instant data applies at indicated time. IFS 0.25° direct/diffuse are derived from global radiation and geometry. | Optional checkbox; surface radiation is not remote cloud illumination, especially at/below horizon. Avoid interpolating averaged radiation as instantaneous. |
| CAMS global aerosol optical depth at 550 nm and dust | Global atmospheric composition forecast ~45 km and native 3-hour steps; Europe ~11 km domain differs and does not seamlessly match global. AOD is column aerosol extinction, not low-level visibility or cloud opacity. | Optional four-point batch (0,50,150,300 km), independent context, no automatic aesthetic bonus or grading. Lab records fields in exported diagnostics only. |
| Satellite cloud mask/height | Candidate noted on 18 Dec; on 19 Dec KNMI MTG-CPP documentation established WMS/WCS service and CC BY 4.0 dataset licence. Direct EUMETSAT products are a separate option. | Advance regional satellite feasibility research in parallel with Phase 1 testing (Section 23). Do not add production or mobile raster decoding yet. |
| Previous Model Runs / Single Runs APIs | Potential retrospective lead-time comparison using explicitly archived forecasts rather than today's rolling forecast. | Study later with verified runs and actual observation log; avoid large historical requests. |

References (official documentation; field availability in specific models must still be verified):
- https://open-meteo.com/en/docs/dwd-api
- https://open-meteo.com/en/docs/ecmwf-api
- https://open-meteo.com/en/docs/air-quality-api
- https://open-meteo.com/en/docs
- https://open-meteo.com/en/docs/single-runs-api
- https://open-meteo.com/en/docs/model-updates
- https://open-meteo.com/en/pricing
- https://open-meteo.com/en/terms

### Cost control and mobile performance

Provider pricing documents fractional request weighting when >10 variables or >14 days per location are queried. Terms currently permit noncommercial calls below 10,000/day, 5,000/hour and 600/minute, and rate limits may apply both to application and IP. Those are provider limits, not the lab's own estimates or guarantees. Plan for a shared application budget; do not assume each friend's browser has an independent 10,000/day allowance. Free-use status and attribution must be retained. No numerical claim about actual provider usage for the lab has been verified.

Lab heuristic: locations × max(1, hourly variables / 10) × max(1, days / 14), one model per batch. Approximate units for one 1–3 day batch (without optional fields):

| Configuration | Points | Variables | Estimated weighted units |
|---|---:|---:|---:|
| ICON Global native only | 7 | 5 | 7 |
| ICON Global compact six profile levels | 7 | 17 | 11.9 |
| ICON Global original eight profile levels | 19 | 21 | 39.9 |
| ICON Global expanded 14 profile levels | 19 | 33 | 62.7 |
| ECMWF 9 km native with visibility | 7 | 6 | 7 |
| CAMS global separate aerosol context | 4 | 2 | 4 |

For illustration, four compact ICON refreshes per day on one distinct location would cost about 47.6 units before the rest of the app. Ten users × four such refreshes = about 476 estimated units/day, plus Praias's existing weather, tide, marine, AQ and other calls. Uncached beach switches, differing forecast dates, additional models and optional pressure-level RH/temperature can increase usage materially. Do not make four daily fetches a production default: start on demand when LiveSky or sunset prospects is opened, cache by region/bearing/model/time range, fetch at most near useful forecast updates, and measure existing usage before agreeing an actual global budget. Broad horizon (other than sunset direction) should retain very inexpensive native-layer sampling, not profile acquisition. Potential future shared cache through a Worker would need fair rate limiting, terms review, stale-data handling and actual shared-call measurement; not part of this lab.

Offline snapshot fixture is approximately 198 kB JavaScript; original raw ECMWF corridor 60,160 bytes and ICON 142,360 bytes. Total mobile computation scales on points × pressure levels, not sky pixels or forecast area. Unit tests and DOM harness ran successfully in the supplied execution environment. Three ray traces repeated 100 times took 112–215 ms across three runs (roughly 1.1–2.2 ms per iteration, not including UI/canvas draw or network). This is an execution-environment measurement only; it is not a real iPhone 12 Pro Max or Safari benchmark. The actual Chromium binary in the environment was unavailable. The integration harness uses simulated DOM elements and simulated fetch; real browser layout and new provider requests remain to be tested. The user should first open the offline lab locally. For the immediate research dataset, make a single expanded ICON request with optional pressure-level humidity/temperature and instant radiation if supported; compare compact and expanded subsets offline afterward. Do not repeatedly fetch smaller configurations. See Section 23.8.

### Next release gate

1. Bill runs the lab on Windows via index.html or VS Code Live Server and later on his iPhone over a suitable local/HTTPS dev server. Verify legibility, resize/touch, no overflow, export, and actual acquisition responses if requested. Send diagnostic JSON plus any new raw dataset JSON and observation if available.
2. Compare native and vertical profiles across at least 8–12 varied events, including known marine low cloud, elevated cloud decks, clear sky and cloudy/hazy cases. Capture local sunset time, leading/trailing horizon, disk visibility, cloud colour and afterglow independently; add forecast retrieval/issue time and lead time where possible. Do not tune against only today's snapshot.
3. Resolve finite solar disk, observer elevation/refraction, model-grid geometry, uncertainty and native-constrained occupancy. Test rays at disk offsets and cloud targets above low decks, correlated-cloud overlap independent of native cover, and comparison of pressure reductions.
4. Once robust, implement separate interpretable solar disk, colour and afterglow prospects with unknown/stale outcomes and calibration against observations. Use native-only fallback rather than pretending a lack of pressure data means clear sky.
5. Then integrate through src/js/dataManager.js and app.js environment contract with a versioned atmosphericScene update into liveSky.js and skyBackground.js. Keep scoring outside the renderer; no polling or network requests inside drawing/animation. Leave production rendering unchanged until the user approves.

This Phase 1 delivery intentionally does not implement a production horizon visual, sunset grade, live forecast verification, full three-dimensional reconstruction, satellite acquisition, apparent solar disk ray tracing or iPhone performance certification.

## 23. Satellite-assisted sunset research — 19 December 2026

### 23.1 Decision and current status

Bill has not yet run the Phase 1 laboratory. Keep it unchanged and run it once, obtaining the actual user-side diagnostics and one new expanded model capture. In parallel, investigate satellite acquisition. There is no need to create a competing lab, rebuild Phase 1, or undertake numerous model-only experiments before satellite feasibility is established.

The combination is compelling because each data source answers a different question:

- **Open-Meteo numerical weather models:** What is predicted at future times? What cloud layers, temperatures, moisture and altitude information can be inferred through the atmosphere? Where might a lower cloud layer exist beneath higher clouds?
- **Satellite cloud retrievals:** Where are the clouds observed at a recent acquisition time? What can be determined about their upper surfaces, cloud phase and (in adequate daylight) optical properties?
- **Solar geometry:** Given those inputs and their uncertainties, can light reach a cloud, can the observer see it, and can direct sunlight reach the observer?
- **Ground observation:** Was the solar disk visible, what colours developed and how long did afterglow last? This remains the validation target.

Satellite information is especially valuable for recent positions of Atlantic cloud banks and gaps, not a replacement for the vertical forecast or a standalone prediction of a beautiful sunset. No new score weights or production implementation have been approved.

**Evidence boundary:** The desk research below establishes documented product and service capabilities. No actual current MTG offshore raster, response latency, effective local resolution, numerical format, rate-limit behaviour, or browser CORS has yet been successfully tested. A capabilities lookup to an authenticated KNMI URL through the research retrieval tool was inaccessible; this is not evidence that the actual provider is down or that anonymous access fails. The user-side probe is the next way to verify the service. Phase 1 model data and geometry tests remain as documented in Sections 21–22.

### 23.2 Candidate satellite products

#### Primary: KNMI MTG Cloud Physical Properties (MTG-CPP)

The Royal Netherlands Meteorological Institute (KNMI) introduced its Meteosat Third Generation FCI-based CPP product on 1 August 2026, following the earlier MSG-SEVIRI product. The dataset catalogue identifies `mtg_cpp_products`, version 1.0, continuously updated, with the dataset distributed as NetCDF under Creative Commons Attribution 4.0. The product covers the Meteosat prime viewing disk including mainland Portugal and the adjacent Atlantic. Nominal native spatial resolution is 2 km at the sub-satellite point and temporal sampling is 10 minutes. The actual ground footprint, registration and effective information content at Portuguese latitude must be measured/verified; requesting a finer output raster cannot recover higher native resolution.

| Product family | Relevance to Praias | Important limitation |
|---|---|---|
| Cloud mask | Detect recent clear versus cloudy areas; locate marine bank edges and possible openings. | Cloud-free from above is not a guarantee of clear near-horizontal optical path; ambiguous or unprocessed codes must be retained. |
| Cloud-top height and temperature | Estimate cloud upper surface and apparent angle; help distinguish low banks from elevated decks. | Top height is not base height or a full vertical profile; mixed/ambiguous pixels and quality uncertainty matter. |
| Cloud thermodynamic phase | May distinguish ice from liquid clouds and improve interpretation of upper-layer candidates. | Do not equate phase with colour, opacity, cloud species or cloud base. |
| Cloud optical thickness | Quantitative daylight contextual evidence for relative cloud optical density; helps distinguish optically thin from thick regions. | Retrieval requires sufficient solar illumination (roughly solar zenith angle <84°, or local solar elevation ~6° or more). Cannot assume this field is still retrieved near sunset or at night. It is not slant-path opacity. |
| Effective radius, water/ice path | Secondary microphysics experiments if demonstrably useful. | Do not acquire routinely, double-count correlated variables, or infer unsupported light-scattering detail. |
| Surface global and direct/diffuse solar radiation | Possible diagnostic of whether daylight is reaching the surface. | Not a direct cloud-to-Sun or near-horizontal sunlight transmission measurement. |

Cloud mask and top-height/temperature retrievals use NWC SAF GEO algorithms and are also available at night; KNMI describes an infrared-based phase retrieval as available at night as well. Some optical/microphysical products rely on solar backscatter, so their last usable observation will often precede the critical minutes before sunset. Check illumination at the **location of every sampled cloud**, not just the observer. Preserve per-pixel validity and actual age; do not extend stale optical thickness into twilight as if observed at sunset.

The licence applies to the dataset; the service's fair-use requirements and quotas still apply. Give appropriate attribution to KNMI, EUMETSAT/MTG-FCI and relevant retrieval sources as specified by their documentation, and identify processing/modifications.

#### Secondary: direct EUMETSAT MTG/FCI and EUMETView

| Candidate | Documented nominal resolution or access | Purpose |
|---|---|---|
| FCI HRFI visible 0.6 μm / near-IR 2.2 μm | 0.5 km at nadir | High-detail cloud visualisation during suitable daylight. |
| FCI HRFI infrared 3.8 / 10.5 μm | 1 km at nadir | Day/night visual context, brightness-temperature information; not itself a cloud mask or height field. |
| EUMETSAT Cloud Top Temperature and Height (collection EO:EUM:DAT:0681) | Derived geometric height and pressure, temperature; fractional clouds excluded from that product's height retrieval | Alternative quantitative retrieval, not directly tested. |
| EUMETSAT Optimal Cloud Analysis (collection EO:EUM:DAT:0684) | 2 km at nadir, 10-minute NetCDF; retrieval of phase, height and cloud microphysical properties | Alternative if KNMI's derived subset is inadequate. |
| EUMETView Cloud Type RGB | Daytime multispectral WMS visualisation | Useful for visual verification; colour is not raw quantitative cloud height or optical thickness. |

EUMETView provides some channels as WMS, but the availability/freshness of each layer must be checked through its advertised capabilities and timestamps. Do not infer native resolution from the requested PNG dimensions. Raw higher-resolution FCI radiance products have their own licensing/access arrangements; do not assume KNMI's derived-data licence applies to them. Direct EUMETSAT data-service APIs are transitioning to OAuth2 authentication; the older version 1 endpoints were announced to cease operating after January 2027. Do not build a dependency on the retiring endpoints. A raw full-disk download/decode on a phone is not a preferred architecture.

### 23.3 Obtain only the relevant area: WMS versus WCS

**Web Map Service (WMS; GetMap)** provides a server-rendered, georeferenced PNG/JPEG for a bounding box, projection, layer, valid time and dimensions. Good for a compact lab comparison and possibly a satellite overlay in Atmora. The server handles crop/reprojection. A coloured or smoothed display image is normally not suitable as a quantitative scientific raster, and reading pixels requires CORS if done in a browser.

**Web Coverage Service (WCS; GetCoverage)** returns numerical raster values rather than colours, with geographic subsets, requested sampling/projection and a supported format selected from capabilities. This is the preferred source for Praias analysis. KNMI documents a regional GetCoverage example with explicit BBOX, WIDTH, HEIGHT, CRS, FORMAT=NetCDF4 and time=current. This is an example of a service capability, not a tested MTG cloud-height request. Discover numerical coverage identifiers and supported formats from the actual service; do not invent variable names.

The current KNMI catalogue advertises the versioned WMS dataset parameter `mtg_cpp_products_1.0`:

- Anonymous capabilities: https://anonymous.api.dataplatform.knmi.nl/wms/adaguc-server?DATASET=mtg_cpp_products_1.0&SERVICE=WMS&request=GetCapabilities
- Authenticated capabilities: https://api.dataplatform.knmi.nl/wms/adaguc-server?DATASET=mtg_cpp_products_1.0&SERVICE=WMS&request=GetCapabilities
- The separate KNMI CPP data access guide uses the unversioned `mtg_cpp_products` dataset name in its example, and documents WCS by substituting MTG for MSG. Test the catalogue's current versioned name and allowed endpoint first; if it is unsupported by WCS, record the error and follow the provider's documented WCS path. Do not repeatedly guess endpoints.
- Check methods, formats, coordinate ordering, coverage IDs, timestamp dimensions and authorisation from capabilities. WMS version 1.3.0 may use latitude/longitude ordering for EPSG:4326; confirm version, CRS and axes rather than reuse WCS order blindly. WCS resampling of categorical masks must preserve class codes; avoid averaging categories. Keep native-grid metadata and no-data/quality flags.

#### Example research footprint and data size

For Santa Cruz (illustrative reference 39.13 N, 9.38 W), calculate the actual sunset azimuth for the date from the existing ephemeris. Build a roughly 500 km × 200 km corridor in geodesic coordinates, with the observer on the eastern/near end and appropriate lateral margins. Fetch one enclosing geographic bounding box or a reusable fixed geographic region and then mask/slice the dynamic corridor locally. The provider may return a larger axis-aligned rectangle than the nominal corridor, so actual downloaded cell count can exceed the example. Cross-track width remains adjustable in research, not a permanent scoring threshold.

Approximate raw raster payloads (one scalar field at 16 bits per sample, excluding file metadata, quality fields, coordinates, alignment and compression; not actual network performance):

| Requested sampling | Nominal grid | Sample count | One field | Three fields per frame | Three times × three fields |
|---:|---:|---:|---:|---:|---:|
| 1 km | 500 × 200 | 100,000 | 200 kB | 600 kB | 1.8 MB |
| 2 km | 250 × 100 | 25,000 | 50 kB | 150 kB | 450 kB |
| 4 km | 125 × 50 | 6,250 | 12.5 kB | 37.5 kB | 112.5 kB |
| 5 km | 100 × 40 | 4,000 | 8 kB | 24 kB | 72 kB |

Float32 values double the stated one-field payload. NetCDF may include more arrays and metadata than assumed; compressed file sizes depend on contents. Nominal 2 km or 4 km requested resolution is the starting choice; 1 km can add output pixels without additional native quantitative detail. Benchmark against WMS image sizes separately. General east–south–west horizon treatment should remain inexpensive; a detailed satellite/illumination corridor is only needed in the solar direction or a user-selected research view.

### 23.4 Spatial and temporal fusion: candidate algorithm, not a validated grade

Maintain separate weather and observed cloud representations, then derive an atmospheric scene with explicit provenance. Do not simply average model cloud cover with satellite fractions, apply a global satellite correction to three cloud layers, or replace a three-dimensional profile with cloud-top height. A high cloud can hide the lower column, and satellite retrievals may themselves use numerical-model inputs.

1. **Forecast:** select one coherent vertical model (currently ICON Global candidate); preserve native low/mid/high cover, pressure-level values and uncertainty about cloud base, thickness and intervening levels. Keep ECMWF native context and inter-model disagreements separate.
2. **Observed recent scene:** ingest registered cloud mask, cloud-top height and flags. If available, retain optical thickness and phase as independent *attributes* of that pixel, not separate votes to count as if independent. Mark clear, cloudy, unknown, retrieval-invalid and potentially obscured lower layers explicitly.
3. **Registration:** compare forecast to observations at actual satellite valid time, spatially aggregate to a common analysis resolution (do not interpolate categorical masks), and correct or quantify uncertainty from geostationary parallax. Cloud tops are displaced relative to ground-coordinate projection; the displacement depends on satellite geometry and height. Look for an existing provider correction before applying any further correction, to avoid double shifts. Use known coastal/grid reference features and test synthetic clouds at several heights.
4. **Nowcast:** acquire two or three distinct, recent 10-minute time slices. Determine whether cloud-bank translation is identifiable using coarse correlations or image feature tracking; model winds by cloud height may be an independent constraint. Align these frames on a stable grid, measure motion quality, and allow for cloud growth, dissipation and multilayer motion. Reject uncorrelated or stale frames instead of extrapolating them blindly. Begin with a simple corridor shift using an estimated displacement vector; more expensive optical flow belongs in server research only if it yields demonstrable benefit. Do not presume low and upper decks move together.
5. **Forecast-to-observation transition:** near the event, increase reliance on recent quality-screened observations (and tested motion extrapolation); farther into the future, rely on the model forecast. Use a time-dependent correction/confidence that tends to zero as observation age and forecast lead increase. No fixed validated lead-time limits or weights yet. Starting experiments: compare 0–30, 30–60 and 60–120 min leads; longer leads remain predominantly model-driven. A 6–48-hour forecast needs model predictions, not a static satellite observation projected hours into the future. If satellite data is unavailable, forecast-only pathway must remain unchanged.
6. **Geometry:** use the established observer-to-Sun, observer-to-cloud and cloud-to-Sun spherical paths. Cloud top estimates narrow plausible upper height; model profiles and native layers constrain—not uniquely determine—bases/lower hidden layers. Evaluate plausible occupied ranges, not a single falsely precise cloud slab. Apply geometric Earth shadow, finite solar disc and refraction sensitivity as separate later improvements. Do not treat visible clear satellite pixels as proof of horizontal ray transmission.
7. **Output:** compare direct disk prospects, illuminated cloud canvas/colour prospects, and afterglow independently. Record confidence, timing, uncertainty in gap and cloud placement, age, forecast source and explanation. Keep hypothetical grades distinct from calibrated scores; no guarantee of exact sunset appearance.

Critical test example: a satellite image may show a contiguous upper cloud deck while the model indicates a low clear gap. The disk could remain visible beneath the deck, and the deck's underside might receive low-angle light. Conversely, an apparent clear hole above may still have opaque marine fog near the observer. In both cases the top-down image alone is insufficient. Report the ambiguity or bounds, rather than silently select the optimistic scenario.

#### Suggested internal observational data contract (proposal)

```text
AtmosphereObservationFrame
  schemaVersion
  provider, productId, sourceVersion, attribution
  satelliteId, instrument, nominalResolution
  observedAtUTC, retrievedAtUTC, availableAtUTC (where actually known)
  grid: CRS, bbox, width, height, coordinateConvention, georeferencing
  fieldDescriptors: name, units, scaleFactor, offset, noData, qualityFlagMeaning
  fields: cloudMask, cloudTopHeight, optional cloudPhase/opticalThickness
  validity/quality masks; parallaxStatus: corrected | uncorrected | unknown
  requestIdentity, sourceFrameId, sourceChecksum
```

All optional fields remain nullable. Keep actual scan/observation time and time retrieved separate (10-minute acquisition cadence is not equivalent to 10-minute end-to-end availability). For derived motion store input frame IDs, their true time difference, vector/quality and prediction horizon. For fusion store model, valid time, retrieval and issue/run time if available, spatial resampling method, observation age, confidence and explicitly unresolved layers. Preserve raw fixtures for later reprocessing, and transmit only lightweight derived summaries to production clients if justified.

### 23.5 Mobile burden, API economy and shared infrastructure

KNMI's WMS documentation currently describes anonymous access as 1 request/s per IP with 1,000 requests/h shared, and authenticated access as 20 requests/s with 1,000 requests/h per key. A registered key is preferable if the project needs reliable repeated access; the documented service terms prohibit exposing its secret in a public browser/app. **These are documented WMS limits**, not a proven allowance for all WCS calls; verify WCS entitlement and accounting (including multi-coverage requests) before relying on them. Open-Meteo quota is separate and unchanged.

If a shared server-side collector retrieves three fields separately every 10 minutes from one reusable region, the illustrative budget is 18 requests/hour (3 × 6), or 432/day if operating all day. Two fields would be 12/hour, one 6/hour. Reuse earlier frames rather than retrieving three new time slices every cycle, and do not request optical thickness outside its valid illumination/time range. These are counts of hypothetical HTTP requests, not confirmed charges, quotas, cloud-platform allowances or a commitment to continuous polling. During a four-hour research window, three fields × six new frames/hour would total 72 requests (before one-time discovery or failed requests). Do not assume one request can deliver multiple coverages without verifying.

For Praias production, start with a small stable mainland Portugal/adjacent Atlantic coverage region, or a few fixed shared regional grids. Rotate and crop the sunset direction locally or in the backend instead of a separate arbitrary satellite request for every beach and user. This prevents a large beach catalogue and individual friends from multiplying provider calls. If the region is too large, investigate fixed tiles or regional partitions with overlapping margins and cache identities; test cost per distinct region. Avoid near-duplicate requests by cache key, e.g. provider/product/version/region/resolution/valid-time/field. Cache observation times and preserve a short frame series for nowcasting. Separate WMS display cache from WCS analysis cache. Bound daily request budget and retry/backoff; do not retry permanent unsupported endpoint/field errors. Validate returned times to avoid accidentally storing repeated `latest` scenes as distinct observations.

Potential later infrastructure: reuse existing Cloudflare experience with the Praias lightning collector, with a separate dedicated weather-observation service or shared service with Atmora only after approval. Keep credentials server-side, send compact common regional products or corridor summaries to devices, and cache raw retrievals where allowed. A Worker is not assumed to be a suitable full-disk NetCDF processing environment: determine whether a provider-supported compact raster (or other numerical format) can be decoded within Worker resource limits; otherwise do heavier research or preprocessing in Python on a PC or a suitable server. No secret in Git, JavaScript, URLs, exports or research ZIP. No Cloudflare deployment, scheduler or subscription is authorised by this document.

On iPhone 12 Pro Max, avoid full-disk imagery, NetCDF decompression, image segmentation or continuous optical flow on the rendering/main thread. Use raw regional rasters only for research, and compact decoded arrays or reduced features in production. Keep acquisition and computation separate from LiveSky's animation, with once-per-new-frame processing (or asynchronous/worker computation if measured necessary). The display can use low-cost deterministic native and remote cloud rendering with observer-angle mapping; no production sky should depend on a satellite fetch resolving before initial paint.

### 23.6 Proposed satellite feasibility experiment

This is a research probe, not a new production lab and not an implemented test result. Start with a simple Windows Python standard-library diagnostic similar to the successful Open-Meteo probe; use only a minimal optional offline raster-reader dependency if a verified format requires it. Record HTTP status, content type, byte count, total elapsed time, observation time, retrieval time, headers/cache information, service exceptions and actual returned metadata. Sanitise credentials from URLs/logs and keep raw evidence where permitted. Do not use any browser scraper or reverse-engineer weather-app imagery.

| Step | Experiment | Required decision/evidence |
|---|---|---|
| S0 capabilities | Obtain anonymous WMS capabilities and, where permitted, WCS capabilities/DescribeCoverage for MTG-CPP; identify exact layer and coverage IDs, time ranges, output formats, axes, units/flags. | Confirm endpoints, WCS authorisation, numerical format and product coverage. If anonymous WCS is unavailable, decide whether to request a registered key (no secrets shared in chat or source). |
| S1 visual regional sample | One WMS cloud mask/height or satellite display field, near Santa Cruz / offshore; fixed explicit timestamp. | Confirm geographic coverage, actual observation age, rendered image, transfer times and CORS if relevant. |
| S2 numerical sample | Request cloud mask, then top height as permitted, 2 km or comparable grid; test 4 km reduced sampling. If 1 km useful for imagery, compare, not routine. | Validate scientific values, flags/units, positioning, actual dimensions, file size, decode time and no-data fractions. |
| S3 daylight properties | At a suitable daytime timestamp acquire one optical-depth and/or phase sample, with quality masks; compare near twilight if retrievable. | Establish solar-elevation cutoff, actual usable coverage and staleness behaviour. |
| S4 timing | For one or two consecutive new acquisitions, compare actual frame times versus wall-clock arrival; measure download separately from scan-to-availability lag. Check duplicates. | Determine whether useful near-sunset observations arrive in time. No high-rate retry loop. |
| S5 short motion | Obtain two or three distinct time slices; derive a simple displacement offline and test against third/next observed scene. | Estimate achievable lead-time skill for low banks and gaps; record failures, not just successes. |
| S6 matching | Pair satellite snapshots and an ICON dataset at matched time/location, retain all raw artifacts and source metadata. | Compare model-only versus satellite-informed occupancy and known model disagreement. |
| S7 integration decision | Assess payload, API use, stability, licensing, CORS/server cost, mobile processing and accuracy. | Only then extend the existing lab and agree the client/server boundary. |

Run these at a deliberately low rate. First do capabilities discovery and tiny regional request before full-size or repeated tests; never use full-disk imagery unless a later reason is established. If provider limits/authentication make the preferred route impractical, investigate direct EUMETView WMS for visual comparison and EUMETSAT's numerical alternatives, without assuming that coloured pixels are reliable quantitative values.

### 23.7 Validation and the next version of the same laboratory

Keep the existing `sunset-lab` folder. The next revision should import satellite evidence alongside the existing model datasets and add an optional map pane, time controls and a spatially aligned comparison. No request on startup; explicit fetch or import only. Keep the prior archived weather and observation files reusable as independent fixtures. Model-time slider and satellite observation times must be matched honestly; distinguish forecasts, actual observed time and projected cloud movement. Show data freshness prominently, no misleading extrapolation in a paused preview. A protanopia-friendly colour palette, labels/patterns and accessible tables should accompany cloud categories; optical thickness must not rely on red/green discrimination.

Comparison modes using identical sunset events, valid data and observation criteria:

| Mode | Inputs | Purpose |
|---|---|---|
| A: local baseline | Local Open-Meteo clouds/RH | Existing benchmark. |
| B: directional model | Native and vertical sampled weather | Measure benefit of geographic and vertical geometry. |
| C: satellite observation/nowcast diagnostic | Mask/top height, optional phase/optical thickness, recent frame motion | Measure ability to locate cloud banks/gaps; acknowledge hidden lower clouds. Do not treat as complete sunset forecaster. |
| D: combined forecast + satellite | B + recent quality-screened C plus geometry | Incremental benefit and fallback behaviour. |

For retrospective tests, use only data available before the prediction timestamp (never an observation acquired after the predicted sunset). Log retrieval time and model issue time; ideally obtain an actual run timestamp. Compare weather and satellite data at matching geographic resolution and timestamps. Include clear evenings, marine fog/stratus banks, upper decks with open under-gap, optically thin cirrus, widespread overcast and dust/haze cases. Compare leads separately. The existing suggested 8–12 events are an initial diagnostic set, not statistical calibration; collect substantially more varied observations before trusting numeric probabilities or fixed grade cutoffs. Log disk visibility, time windows, colour and afterglow separately; actual observations and available photographs remain ground evidence, not satellite colour products used as a substitute for what the person saw.

Suggested early performance checks: image and raster download/parse times, bytes and request counts, grid size, memory, prediction runtime, real-browser draw/interaction responsiveness and physical iPhone 12 Pro Max testing. Compare against Phase 1 benchmarks without confusing PC timing with actual phone performance. Keep local-only weather and forecast-only modes available if the satellite service is stale or unreachable.

### 23.8 Immediate user instructions (unchanged Phase 1 lab)

1. Extract the existing Phase 1 ZIP and open its `sunset-lab/index.html` in a browser or through VS Code Live Server. No new Git repository is required.
2. Keep ICON Global selected and click **Jump to standard sunset**. Click **Export diagnostic results** to capture the saved experiment.
3. For **one** fresh research capture, select Santa Cruz default coordinates, ICON Global, 19 points / 14 pressure levels, 2 forecast days, pressure-level temperature and humidity enabled, instant radiation enabled; click **Fetch once**. This configuration is an experiment, not the eventual lightweight default. Estimated model weighted units: 19 × (5 native context + 28 cover/height + 28 temperature/RH + 2 instant radiation)/10 = 119.7 units, below the lab's initial 200-unit cap if there has been no earlier usage that day (actual provider accounting and field availability remain unverified). If unsupported or a request fails, save/report the error; avoid repeated attempts. Export the dataset JSON. Run the existing 100-iteration benchmark and record the time.
4. Send `sunset-analysis.json`, `sunset-dataset.json` and the timing result, and if available one real sunset observation export. Do not manually collect numerous different pressure subsets; compare those offline using the same expanded dataset.
5. The satellite feasibility experiment can proceed in parallel, even while Bill is away from the PC. A later one-off probe may be needed on his computer for real-data access, similar to the Open-Meteo probe. After the feasibility results, revise the **same** lab rather than create a separate satellite lab or modify production.

The original Phase 1 ZIP and its internal copy of this document remain a historical snapshot of Revision 3. This standalone revised Markdown is the current design/handoff; replace the local documentation copy when convenient. Phase 1 code and fixtures have not been altered for this revision. No live satellite measurements, operational satellite collector or satellite-assisted grades exist yet.

### 23.9 References — primary documentation reviewed on 19 December 2026

- KNMI MSG-CPP / MTG-CPP overview, product update and coverage: https://msgcpp.knmi.nl/
- KNMI CPP data access, WMS and WCS examples: https://msgcpp.knmi.nl/data-access.html
- KNMI product description and illumination/algorithm limits: https://msgcpp.knmi.nl/product-description.html
- MTG-CPP v1.0 dataset metadata/licence: https://dataplatform.knmi.nl/dataset/mtg-cpp-products-1-0
- MTG-CPP current access endpoints: https://dataplatform.knmi.nl/dataset/access/mtg-cpp-products-1-0
- KNMI WMS API and quota documentation: https://developer.dataplatform.knmi.nl/wms
- KNMI fair use and credential handling: https://developer.dataplatform.knmi.nl/fair-use
- EUMETSAT FCI L1c HRFI collection: https://api.eumetsat.int/data/browse/1.0.0/collections/EO%3AEUM%3ADAT%3A0665?format=html
- EUMETSAT cloud-top temperature and height: https://api.eumetsat.int/data/browse/collections/EO%3AEUM%3ADAT%3A0681?format=html
- EUMETSAT Optimal Cloud Analysis: https://api.eumetsat.int/data/browse/collections/EO%3AEUM%3ADAT%3A0684?format=html
- EUMETView Cloud Type RGB: https://view.eumetsat.int/productviewer/productDetails/mtg_fd%3Argb_cloudtype
- EUMETSAT data access / authentication transition: https://user.eumetsat.int/services/data-delivery/eumetsat-data-access

Check current provider documentation again at implementation, especially exact coverage IDs, output formats, observation timestamps, data service policy and actual regional availability. These links support the research direction, not a claim that the endpoint has been successfully called.

**Revised recommendation:** maintain inexpensive model-driven general horizon rendering, focus detailed research on the date-specific sunset vector, run Phase 1 once, and evaluate whether recent numerical satellite observations plus short-range cloud motion improve the model-based geometry. Only after measured feasibility and validation should the combined approach inform a new sunset grade or production LiveSky view.
