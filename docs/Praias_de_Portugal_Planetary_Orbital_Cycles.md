# Praias de Portugal — Planetary angular diameter and orbital cycles (v2)

## Purpose and scope
Extend the existing Sun, Moon, planets, stars and constellations sky panel with an optional planetary tooltip section explaining apparent size, its evolution, orbital relationships and observing opportunities. Preserve the existing sky projection, controls and forecast-time behavior. This is a proposed handoff for Codex, not an approved UI specification or a source-code patch. Inspect the existing implementation before choosing integration points.

## 1. Compact tooltip (recommended default)
Add a section entitled **Apparent size and orbital cycle** to each planet's existing tooltip. Keep the main sky graphic unchanged: true angular sizes would make planets almost invisible at phone scale.

Example (fictional values and dates, not an ephemeris):

```text
♂ Mars — Approaching opposition
10.8″ ↑                 +0.9″ / 7d
Next opposition          19 Feb · 70d
Upcoming maximum         13.8″ · 17 Feb · 68d
Orbital cycle                         ⌄
```

- Report angular diameter in arcseconds (″), normally to one decimal place.
- Show increasing/decreasing/stable using arrows and accessible text, not color alone. Calculate signed change over the preceding seven days relative to the selected time. Consider a shorter interval for Mercury. Suggested stable threshold: absolute change below 0.05″ per displayed interval; tune after testing.
- Identify whether the next relevant event is approaching or has recently passed. Do not equate opposition with closest approach.
- If size is decreasing, show the next minimum or explicitly label the next maximum as belonging to a later cycle. Never imply that a past maximum is still upcoming.
- All dates and countdowns refer to the selected forecast timestamp, not necessarily wall-clock now. Display local beach time, including Azores/Madeira time zones where applicable.

## 2. Expanded section
Use an independent chevron to reveal:
- Three proportional discs: cycle minimum, selected-time diameter, cycle maximum (with dates). Scale **diameter**, not area, linearly. Use a shared scale within the comparison. Optionally show actual illumination on the current disc.
- A bar labelled “Current diameter / cycle maximum” (not cycle completion). Example 10.8/13.8 = 78%. If comparing against a future peak outside the current cycle, label it accordingly and do not silently clamp values.
- Interactive graph with 30-day, 90-day and full-cycle ranges.
- Current Earth distance, solar elongation (east/west), illuminated fraction, apparent visual magnitude, and relevant event dates/countdowns.
- For Saturn, optionally show globe equatorial diameter, ring-system major-axis angular width and signed ring opening angle, separately labelled.

## 3. Orbital-cycle graph
Default metric: apparent angular diameter in arcseconds. Optional selector: diameter, magnitude, distance, illumination, elongation. Magnitude axis should clearly indicate that lower values mean brighter objects (an inverted axis is reasonable). Use actual dates and a vertical selected-time marker. Touch/drag or keyboard navigation should reveal the date and values without altering the global forecast time unless explicitly requested. Use adaptive label placement on mobile and accessible text alternatives.

Recommended 30/90-day ranges are forward-looking from selected time, optionally with a small past context; document the choice. Full-cycle range should be bounded by actual successive equivalent events, not a fixed average period. For superior planets use consecutive solar conjunctions (so opposition is generally inside); for inferior planets use consecutive superior conjunctions (so inferior conjunction is generally inside). Mark actual extrema and event dates independently. If the selected time is at a boundary, consistently choose the following cycle. Compute adjacent cycles when needed to report the next event.

Approximate synodic periods (search-window hints only): Mercury 116 d; Venus 584 d; Mars 780 d; Jupiter 399 d; Saturn 378 d.

## 4. Planet-specific orbital relationships
### Superior planets: Mars, Jupiter, Saturn
Prioritize opposition, closest approach / maximum diameter, conjunction, farthest approach / minimum diameter, eastern and western quadrature, and optionally retrograde stations. Opposition generally favors observation; conjunction generally does not. Quadrature is approximately 90° solar separation (specify longitude-based or angular-separation definition). Retrograde is apparent westward motion relative to the stellar background. Maximum size and opposition can occur on different dates, especially for Mars. For a fixed physical diameter, maximum angular diameter and minimum Earth distance coincide under the same distance convention.

### Inferior planets: Mercury and Venus
Prioritize inferior conjunction (between Earth and Sun), superior conjunction (beyond Sun), greatest eastern elongation (evening), greatest western elongation (morning), size extrema, phase and brightness. Optional dichotomy (approximately half illuminated), retrograde stations and solar transits. Largest diameter is generally near inferior conjunction, when solar glare makes observation difficult. Greatest brightness need not coincide with maximum diameter or greatest elongation. Never encourage viewing near the Sun with optical instruments without proper solar safety equipment.

Use a phase illustration for Mercury and Venus if desired: full/small near superior conjunction, half near greatest elongation (not necessarily exact), thin crescent/large near inferior conjunction. Orient the illuminated side toward the projected Sun if depicting sky orientation; otherwise label it schematic.

## 5. Calculation and engine integration
Use the existing Astronomy Engine version if suitable; verify installed API signatures and units against its documentation: https://github.com/cosinekitty/astronomy and https://github.com/cosinekitty/astronomy/tree/master/source/js . No new runtime service should be needed.

For spherical apparent diameter:

`diameterArcsec = 2 * asin(radiusKm / distanceKm) * 648000 / PI`

Use consistent units (1 AU = 149597870.7 km). Suggested equatorial radii in km: Mercury 2439.7, Venus 6051.8, Mars 3396.2, Jupiter 71492, Saturn 60268. Verify constants and provenance before implementation. Equatorial diameter is a consistent reporting convention for oblate planets; do not imply it is the polar diameter. Saturn ring width can use a documented outer main-ring radius (approximately 136775 km for outer A-ring edge); label the adopted boundary. Use ring tilt to approximate projected minor-axis width as major width × abs(sin(tilt)). A realistic projected orientation requires additional geometry.

Prefer consistent geocentric apparent distance (including the engine's light-time convention) for cycle graphs and event extrema. The existing topocentric sky positions remain appropriate for local rendering. Do not mix distance conventions silently.

Candidate Astronomy Engine APIs (verify installed version):
- `Illumination(body, date)`: geocentric distance, visual magnitude, phase angle/fraction and Saturn ring tilt where supported.
- `GeoVector(body, date, aberration)`: geocentric vector; vector norm yields AU.
- `Elongation(body, date)`: angular separation and morning/evening classification.
- `SearchRelativeLongitude(body, targetRelLon, startDate)`: conjunction/opposition searches; verify target sign and semantics. For superior planets, relative longitude 0 generally denotes opposition and 180 conjunction; for inferior planets 0 denotes inferior conjunction and 180 superior conjunction. Validate against reference ephemerides rather than assuming this is ordinary solar elongation.
- `SearchMaxElongation(body, startDate)`: Mercury/Venus greatest elongation.
- `SearchPeakMagnitude(body, startDate)`: Venus peak brightness; do not assume support for Mercury. Mercury brightness extrema can be numerically searched, but brightness near solar glare is not an observing recommendation.
- `SearchPlanetApsis(body, startDate)`: heliocentric perihelion/aphelion, NOT closest/farthest Earth approach.
- `SearchTransit(body, startDate)`: optional Mercury/Venus transits.

Numerical searches:
1. Sample Earth distance over the actual cycle, initially at daily intervals (finer if necessary for Mercury).
2. Bracket every local minimum/maximum, including near boundaries by extending sampling into adjacent cycles.
3. Refine using bounded minimization (e.g. golden-section or Brent) to a documented tolerance, such as one minute in time. Deduplicate extrema and retain their dates and diameters. Numerical precision is not a guarantee of physical ephemeris accuracy.
4. For quadrature, solve the chosen solar longitude/separation condition; classify east/west. For retrograde stations, unwrap apparent geocentric ecliptic longitude and bracket/refine zero crossings of its time derivative. For dichotomy, solve phase angle = 90° if offered.
5. Keep opposition/conjunction, extrema and brightness events as separate records even when their dates are close. Return null/unavailable for failed searches rather than fabricated values.

## 6. Approximate long-term diameter ranges
These are orientation values only, not current-cycle extrema or hard validation limits.

| Planet | Approximate diameter | Variation |
|---|---:|---:|
| Mercury | 4.5–13″ | 2.9× |
| Venus | 9.5–66″ | 6.9× |
| Mars | 3.5–25.1″ | 7.2× |
| Jupiter | 29.8–50.1″ | 1.7× |
| Saturn | 14.5–20.1″ | 1.4× |

Saturn values exclude rings. Actual values depend on epoch and adopted diameter convention.

## 7. Optional comparison panel
Show all five planets at the same angular scale at the selected timestamp, with labels and numeric diameters. Draw Saturn's rings separately and distinguish globe diameter from ring width. Use actual phase for Mercury/Venus if practical. Keep this outside the main sky graphic. A normalized per-planet scale must not be used for a cross-planet comparison. No permanent labels added to the existing sky view.

## 8. European Portuguese terminology
| English | European Portuguese |
|---|---|
| Apparent size | Tamanho aparente |
| Angular diameter | Diâmetro angular |
| Orbital cycle | Ciclo orbital |
| Opposition | Oposição |
| Conjunction | Conjunção |
| Inferior/superior conjunction | Conjunção inferior/superior |
| Greatest eastern/western elongation | Elongação máxima oriental/ocidental |
| Quadrature | Quadratura |
| Closest approach to Earth | Aproximação máxima à Terra |
| Maximum/minimum diameter | Diâmetro máximo/mínimo |
| Retrograde motion | Movimento retrógrado |
| Synodic period | Período sinódico |
| Increasing/decreasing | A aumentar/A diminuir |
| Greatest brightness | Brilho máximo |
| Illuminated fraction | Fração iluminada |
| Ring opening angle | Ângulo de abertura dos anéis |

Use the existing localization infrastructure, locale-aware decimal separators and date formatting. Add other supported languages through the same mechanism.

## 9. Architecture, performance and caching
Inspect existing code first; proposed modules are conceptual, not prescribed filenames. Separate ephemeris adapter, orbital event search, cycle sampling/cache and tooltip rendering. Suggested records: body, eventType, timestampUTC, diameterArcsec, distanceAU, phaseFraction, magnitude, elongationDeg, elongationSide, ringTiltDeg (nullable). Store source/version and diameter convention with cached cycle data.

Calculate selected-time values on demand. Lazy-load expanded graphs and event searches; cache geocentric cycles by planet, actual cycle bounds, engine version and algorithm version, not by beach. Reuse across beaches; format dates locally. Keep expensive searches off the main interaction path (chunked work or worker if profiling warrants it). Cancel or ignore stale results when switching planet/time. No new network dependency; retain offline PWA behavior. Avoid recomputing a full cycle on every animation tick. Measure on iPhone and desktop before setting performance targets.

## 10. Implementation stages and acceptance tests
1. Current diameter, trend, next key event and independently calculated extrema in compact tooltip.
2. Expanded proportional discs and event details; phase and Saturn ring information.
3. Interactive graph, metric switching and optional common-scale comparison panel.

Acceptance checks:
- Compare angular diameter, distances, phases and event dates against independent reference data (e.g. NASA JPL Horizons: https://ssd.jpl.nasa.gov/horizons/). Align observer, time scale, apparent/geometric conventions and radius before comparing; document tolerances.
- Test all five planets at multiple dates, especially Mars opposition versus closest approach, Venus inferior conjunction versus peak brightness, Mercury rapid changes, Saturn ring opening near zero.
- Verify both elongation directions, longitude wraparound, retrograde stations, event ordering, extrema at cycle boundaries, past/future selected times, DST and island time zones.
- Verify graph values match tooltip values at identical timestamps, proportional disc diameter ratios, magnitude axis direction, and correct distinction between upcoming and historical extrema.
- Test touch, keyboard/accessibility, narrow iPhone layout, theme contrast, localization, offline reload, cache invalidation and rapid planet switching.
- Confirm no regression to Sun/Moon trajectories, planetary positions, stars, constellation lines or existing forecast controls.

## Open decisions and limitations
The compact/expanded layout, graph windows, comparison panel, numerical precision and optional features are recommendations awaiting implementation review. Existing source code and installed Astronomy Engine version have not been inspected for this handoff. No actual current ephemeris was computed; all example dates and values are illustrative. No application code has been modified. Validate upstream APIs and constants before coding.

## 11. Configurable planetary tooltip parameters (added in v2)

Extend the existing tooltip settings rather than introducing a competing settings system. Use four collapsible groups. The astronomical terms **inferior planets** (Mercury, Venus) and **superior planets** (Mars, Jupiter, Saturn) refer to orbits relative to Earth; do not call Mars an outer solar-system planet. Defaults below are proposals, not approved requirements. Preserve existing user choices and existing defaults wherever possible.

### 11.1 Common to all five planets

| Parameter (English) | European Portuguese | Proposed default for new settings |
|---|---|---|
| Altitude and azimuth | Altura e azimute | On |
| Rise, meridian crossing and set times | Nascimento, passagem meridiana e ocaso | On |
| Maximum daily altitude | Altura máxima diária | Off |
| Constellation | Constelação | On |
| Right ascension and declination | Ascensão reta e declinação | Off |
| Apparent magnitude | Magnitude aparente | On |
| Angular diameter | Diâmetro angular | On |
| Angular diameter trend | Tendência do diâmetro angular | On |
| Next maximum angular diameter | Próximo diâmetro angular máximo | On |
| Next minimum angular diameter | Próximo diâmetro angular mínimo | Off |
| Distance from Earth | Distância à Terra | On |
| Distance from Sun | Distância ao Sol | Off |
| Closest approach to Earth | Aproximação máxima à Terra | Off |
| Farthest distance from Earth | Distância máxima à Terra | Off |
| Solar elongation | Elongação solar | On |
| Illuminated fraction | Fração iluminada | On |
| Phase angle | Ângulo de fase | Off |
| Maximum brightness | Brilho máximo | Off |
| Retrograde status | Estado do movimento retrógrado | On |
| Retrograde start and end | Início e fim do movimento retrógrado | Off |
| Perihelion and aphelion | Periélio e afélio | Off |
| Orbital period | Período orbital | Off |
| Synodic period | Período sinódico | Off |
| Estimated visibility | Visibilidade estimada | On |
| Orbital cycle graph | Gráfico do ciclo sinódico | On (collapsed) |

Grouped rows are presentation suggestions; preserve individual switches if the existing registry already supports them. Maximum brightness applies to all planets, but the engine's dedicated peak-magnitude search may only support Venus; implement and validate numerical searches for other bodies if enabled. Perihelion/aphelion are Sun-distance extrema, not Earth-distance extrema.

### 11.2 Inferior planets — Mercury and Venus

| Parameter | European Portuguese | Proposed default |
|---|---|---|
| Inferior conjunction | Conjunção inferior | On |
| Superior conjunction | Conjunção superior | Off |
| Greatest eastern elongation | Elongação máxima oriental | On |
| Greatest western elongation | Elongação máxima ocidental | On |
| Dichotomy (50% illumination) | Dicotomia | Off |
| Next solar transit | Próximo trânsito solar | Off |
| Morning/evening apparition | Aparição matutina/vespertina | On |

Inferior conjunction places the planet on the near side of the Sun; superior conjunction places it on the far side. These are longitude configurations, not necessarily exact alignments. Greatest eastern elongation generally favors evening observation; western elongation favors morning observation. Show date and elongation angle for each. Dichotomy is geometric half illumination (phase angle 90°); observed dichotomy may differ. Solar transits are rare; search lazily and handle dates far beyond the current cycle. Morning/evening visibility is not physically exclusive to inferior planets, but this alternating apparition classification is useful here. Inferior planets cannot reach opposition or quadrature.

### 11.3 Superior planets — Mars, Jupiter and Saturn

| Parameter | European Portuguese | Proposed default |
|---|---|---|
| Opposition | Oposição | On |
| Solar conjunction | Conjunção solar | On |
| Eastern quadrature | Quadratura oriental | Off |
| Western quadrature | Quadratura ocidental | Off |

Opposition places the planet opposite the Sun in geocentric ecliptic longitude; solar conjunction places it near the Sun in longitude. Quadrature denotes 90° separation under the adopted convention (document whether longitude difference or true angular separation is used). Superior planets cannot reach inferior conjunction or transit the solar disc as seen from Earth. Their solar conjunction is geometrically a superior conjunction, but use the conventional simpler label to avoid duplication. Maximum elongation is not a separate conventional event for superior planets. Phase and retrograde motion apply to both groups; Mars can show noticeable gibbous phases.

### 11.4 Saturn-specific parameters

| Parameter | European Portuguese | Proposed default |
|---|---|---|
| Ring-system angular diameter | Diâmetro angular dos anéis | On |
| Ring opening angle | Ângulo de abertura dos anéis | On |
| Ring opening trend | Tendência da abertura dos anéis | On |
| Next Earth ring-plane crossing | Próxima passagem da Terra pelo plano dos anéis | Off |

Report ring major-axis width separately from globe diameter. Use signed Earth-view ring tilt and its absolute magnitude to determine opening/closing; a signed angle increasing toward zero means closing, not opening. Distinguish Earth-view ring-plane crossing from solar illumination crossing (Saturn equinox). Verify engine conventions and numerical search before enabling predictions.

### 11.5 Shared event detail settings

Allow independent global switches for event date, countdown, angular diameter at event, apparent magnitude at event, illuminated fraction at event. Recommend date, countdown and diameter on initially; brightness and illumination optional. Show defining quantities (e.g. maximum elongation angle) with their event when enabled. Use one consistent event format, localized dates and units. For example (fictional values):

```text
Mars — Next opposition
19 Feb 2027 · 70 days
Diameter at opposition: 13.8″
Next maximum diameter: 13.9″ · 17 Feb 2027

Venus — Greatest eastern elongation
28 Jan 2027 · 48 days
Elongation: 47.1°
Diameter: 24.6″ · Illumination: 49.8%
```

Keep event date and its predicted values tied to the same timestamp; do not substitute the maximum diameter for diameter at opposition. Countdown is relative to selected forecast time. Hide disabled fields, not just their labels. Missing results should not be fabricated.

### 11.6 Registry and settings behavior

Use one registry as the source of truth for settings and rendering. Suggested metadata: stable parameter ID, applicability (`all`, `inferior`, `superior`, `saturn`), localization key, default enabled, value formatter, dependencies, compute cost, and optional event type. Reuse the current architecture and stable IDs where available; do not impose new filenames. Applicability and enabled status are separate predicates. Mercury/Venus receive common + inferior settings; Mars/Jupiter receive common + superior; Saturn receives common + superior + Saturn. Shared event-detail settings apply to enabled events only. Preserve persisted choices across upgrades; add defaults only for new IDs. Provide collapsible groups, enabled/total counts and a restore-defaults action scoped to planetary tooltip settings. Do not duplicate common switches in both groups. Keep expensive calculations lazy and cache shared geocentric results. An unchecked parameter need not be calculated unless required by another enabled feature.

### 11.7 Additional acceptance tests

- Verify each of the five planets receives exactly its applicable enabled fields; no opposition for Venus, no inferior conjunction for Mars, no rings for Jupiter.
- Toggle common fields once and verify all five tooltips respond; toggle group-specific fields and verify unrelated groups remain unchanged.
- Verify individual preferences persist across reloads, upgrades and offline use; restore defaults does not reset unrelated settings.
- Verify event detail switches, missing results, localized text, date/countdown consistency, and event-specific values.
- Test signed ring tilt on both sides of zero and distinguish Earth and solar ring-plane events.
- Verify existing tooltip settings, forecast-time behavior and sky rendering remain intact.

This addendum supersedes any conflicting settings/default recommendations in earlier sections; all other orbital-cycle recommendations remain in force. Existing application code has not been inspected or modified.
