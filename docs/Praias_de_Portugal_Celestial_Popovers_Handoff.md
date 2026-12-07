# Praias de Portugal — Sun and Moon interactive popovers

## Current implementation — 6 December 2026

The Moon shipped in `77f13cc` and the Sun in `0b55a76`. Both use one popover outside the clipped Sky View. The persistent 44 × 44 CSS-pixel HTML buttons follow the SVG discs through normal redraws and simulator playback. Hover or keyboard focus previews a body. Click pins or closes it, and touch toggles it. Activating overlapping targets opens a Sun/Moon chooser. Outside touch and Escape dismiss the popover.

| Body | Default readings in display order | Optional readings |
|---|---|---|
| Moon | Phase, illumination, altitude, azimuth, upcoming full and new moons, distance from Earth | Lunar age, constellation, declination, orbital distance gauge, next perigee or apogee |
| Sun | Constellation, Zodiac sign, altitude, azimuth, daylight remaining, daylight change since yesterday, next solstice or equinox | Total daylight today, maximum altitude today, declination, distance from Earth, orbital distance gauge, next perihelion or aphelion |

Each body has its own Settings checkboxes. With all of its readings hidden, its trigger is unavailable. Before sunrise the Sun row reads **Daylight ahead today**. After sunset it shows **0 min**. The tropical Zodiac sign follows the Sun’s ecliptic longitude in twelve equal sectors. The constellation follows astronomical boundaries. Recognized glyphs appear next to the names on the same line.

`celestialPopover.js` owns the shared controls, formatting, and interaction. `moonDetails.js` and `sunDetails.js` compute the additional values. Both read the resolved Sky View instant and use its plotted altitude and azimuth. The Moon disc and popover share the phase from the bundled Astronomy Engine 2.1.19. The astronomy calculations run locally. Local date and time formatting follows the current mainland `Europe/Lisbon` clock.

`node tests/celestial-details-check.js` covers the default selections, rendering, phase and season dates, winter daylight, the Lisbon DST boundary, and orbital endpoints. The existing environment-context checks cover the underlying paths and labels. Focused interaction checks exercised switching and overlap logic. Physical iPhone placement and touch acceptance remain open. The original specification below supplies conventions and further validation targets.

## 1. Scope and approved design
The popovers supplement the existing dynamically positioned Sun and Moon in the sky panel. Rise, set, and meridian crossing times stay on the graph. Use the current implementation section for the shipped defaults and behavior.

## 2. Interaction and responsive layout
- Desktop: hover previews; click pins/unpins. Keyboard focus previews; Enter/Space toggles; Escape dismisses and restores focus. Hover must remain usable when moving into the popover.
- Touch: tap opens/closes; outside tap dismisses. Avoid hover emulation causing double toggles. Only one popover open at a time.
- Each moving body has an invisible target of at least 44 × 44 CSS px, independent of icon size and SVG scaling. Use accessible names, focus indicators and expanded state. A nonmodal popover is preferable to a native title tooltip; do not trap focus.
- SVG: attach events to a group containing icon and transparent hit area, or use positioned HTML buttons. Canvas: maintain screen-coordinate hit regions or overlay accessible HTML buttons; account for device pixel ratio and transforms. Reuse existing renderer rather than replace it.
- Anchor to the rendered body, reposition on time changes, scrolling, resize and orientation changes. Flip/shift within viewport and safe areas; use a scrollable constrained popover on small screens. Avoid clipping by the sky panel's overflow container. On mobile a compact anchored sheet is an acceptable fallback.
- If hit regions overlap, offer an accessible two-body selector. If a body is not rendered below the horizon, provide a compact stationary access icon; reuse existing legend/icons if possible. No extra permanent panel space otherwise.
- Preserve open selection across beach/time changes, update content and anchor; dismiss on panel removal. Avoid rebuilding focusable elements every animation frame.

## 3. Moon content (ordered)
Header: representative phase graphic, localized phase name, whole-percent illumination, lunar age in days (one decimal).

| Field | Format |
|---|---|
| Altitude | signed degrees, 1 decimal, rising/falling arrow |
| Azimuth | whole degrees + localized compass direction |
| Declination | signed degrees, 1 decimal |
| Constellation | localized official astronomical name; optional recognized symbol |
| Distance from Earth | whole km, locale grouping |
| Orbital gauge | perigee left, apogee right, position marker and motion arrow |
| Next orbital extremum | name and countdown |
| Upcoming lunar phases | next full AND next new moon, sorted chronologically, each with icon, local date/time and countdown |

Example layout (synthetic values, not an ephemeris):
```
Waxing gibbous
81% illuminated · 11.6 days old
Altitude                  32.4° ↑
Azimuth                   124° SE
Declination                +18.6°
Constellation              Pisces
Distance               371,420 km
Perigee ├──●←─┼────┼────┼────┤ Apogee
Approaching perigee · 3d 5h
Upcoming lunar phases
Full moon   10 Dec · 14:32   3d 4h
New moon    25 Dec · 08:16   18d 22h
```

## 4. Sun content (ordered)
Header: Sun icon, localized astronomical constellation name and optional symbol.

| Field | Format |
|---|---|
| Altitude (inclination) | signed degrees, 1 decimal, rising/falling arrow |
| Azimuth | whole degrees + compass direction |
| Maximum altitude today | degrees, 1 decimal |
| Declination | signed degrees, 1 decimal |
| Daylight duration | hours and minutes |
| Daylight remaining | hours and minutes |
| Daily daylight change | signed minutes and seconds vs previous local calendar day |
| Distance from Earth | million km, 1 decimal |
| Orbital gauge | perihelion left, aphelion right, marker and motion arrow |
| Next orbital extremum | name and countdown |
| Next seasonal event | solstice/equinox name, local date/time and countdown |

```
Sun · Ophiuchus
Altitude                   28.4° ↑
Azimuth                   153° SSE
Maximum altitude today       29.1°
Declination                 −22.2°
Daylight duration           9h 32m
Daylight remaining          5h 18m
Daily daylight change      −1m 02s
Distance          147.4 million km
Perihelion ├─●←──┼───┼───┼───┤ Aphelion
Approaching perihelion · 28d
Next seasonal event
Winter solstice  21 Dec · 20:50
```
Omit shadow length, golden/blue hour and upcoming quarter events in this release.

## 5. Calculation conventions and library integration
Use selected beach coordinates and selected sky-panel instant, not device position or wall-clock time. Internally use UTC instants; format in beach IANA zone (Europe/Lisbon, Atlantic/Madeira, Atlantic/Azores as applicable). Determine local calendar day using zone-aware date boundaries, including DST. Do not parse localized strings back into dates. Use existing astronomy engine where adequate; otherwise evaluate pinned Astronomy Engine JS (https://github.com/cosinekitty/astronomy). Check installed version, license, bundle size, signatures, coordinate frames and units against its documentation before implementation. Function names below are proposed Astronomy Engine APIs, not tested against this repository. No new network service required; cache dependency for offline PWA use.

### Position
- Obtain topocentric equatorial coordinates of Sun/Moon with `Equator`, using observer and equator-of-date coordinates for `Horizon`. Use the same refraction policy as existing sky graphic. For declination use geocentric equator-of-date coordinates consistently and document that convention; verify the library conversion (e.g. GeoVector plus rotation). Do not pass J2000 coordinates directly to Horizon.
- Azimuth clockwise from true north, normalize [0,360); round then wrap 360 to 0. Use 16-point compass sectors, localized. Altitude is angle above horizon, negative below. At zenith azimuth may be undefined; show unavailable if appropriate.
- Rising/falling refers to derivative of altitude, not distance or azimuth. Compare altitude at t ± 60 seconds; suggested neutral threshold 0.01° difference (tune against numerical precision). Show neutral at turning points. Use text accessibility labels in addition to arrows.
- Constellation: use geocentric direction in J2000 equatorial coordinates with `Constellation` (verify expected frame); do not feed equator-of-date coordinates. Use official IAU boundaries, not equal 30° zodiac signs. Include Ophiuchus and non-zodiac lunar constellations. Localize by stable constellation identifier; no invented symbols.

### Moon phase
- `MoonPhase(t)` gives phase longitude difference, normalized 0–360. `Illumination(Body.Moon,t)` provides illuminated fraction; multiply by 100 and round. Do not infer illumination solely from age.
- Suggested explicit naming convention: nearest of eight 45° phase centers: new 0, waxing crescent 45, first quarter 90, waxing gibbous 135, full 180, waning gibbous 225, last quarter 270, waning crescent 315. Half-open bins centered on these values; exact phase events remain distinct from phase labels. This bin convention is a proposed implementation choice, not a universal standard; verify against existing UI if present.
- Phase graphic should represent actual illumination and waxing/waning, not just fixed emoji. Northern-hemisphere conventional orientation is acceptable; do not claim exact local limb orientation unless calculated. Accessible label includes phase and percent.
- Lunar age = elapsed UTC days since most recent exact new moon, not phase angle divided by average rate. Search forward from t−35 days and iterate to last event at or before t (or use supported backward search after verification).
- `SearchMoonPhase(0,t,35)` and `SearchMoonPhase(180,t,35)` are proposed searches for next new/full moon. Define upcoming as strictly after selected instant; handle exact event equality with a small forward offset and avoid returning the same event repeatedly. If search fails, show unavailable, not fabricated dates. Sort by UTC timestamp.

### Solar daily and seasonal data
- Reuse existing sunrise/sunset/transit calculations with the same horizon convention. Daylight duration = sunset−sunrise (actual elapsed seconds). Daylight remaining = full duration before sunrise, sunset−t during daylight, zero after sunset. If events absent, handle polar day/night explicitly or show unavailable; do not assume 24h. Portugal normally has both events.
- Daily daylight change = current local day's duration minus previous local calendar day's duration, not t−24h across DST. Round seconds only at display.
- Maximum altitude: evaluate geometric/apparent altitude consistently at upper transit; for true daily maximum use bounded numerical maximization near transit (declination changes slightly), verify within local day. Do not call transit exactly zenith unless altitude is 90°.
- `Seasons(year)` returns seasonal events; collect adjacent years as needed and select first strictly after t. Use northern hemisphere names for Portugal. Localize name and date/time.

## 6. Orbital distance gauges
Both gauges represent relative distance, NOT fraction of orbital time. Use actual adjacent extrema bracketing selected instant, one minimum and one maximum. For Moon use `SearchLunarApsis` and `NextLunarApsis`; for Earth orbit use `SearchPlanetApsis(Body.Earth,...)` and `NextPlanetApsis` (verify signatures). Search from sufficiently earlier than t (suggest 60 days lunar, 400 days Earth) and iterate until previous and next extrema bracket t. Validate types and chronological progression; bound loops. Handle exact extremum as endpoint, with neutral motion at the instant and next strictly future event.

Current Moon distance: magnitude of `GeoMoon(t)` in AU converted to km (1 AU = 149597870.7 km). Sun distance: magnitude of geocentric Sun vector or consistent Earth heliocentric radius. Verify consistency with extrema distance definition; Earth center vs Earth-Moon barycenter must not be silently mixed. Use the same distance convention for gauge and extrema; if engine's Earth apsides use a different center, compute matching extrema numerically or document and use a consistent alternative. No topocentric distance in gauge.

`p = (d - dMin)/(dMax - dMin)`; marker x = left + p × usable width. Validate finite values and positive denominator. Clamp only small numerical overshoots; significant discrepancies are errors to investigate, not conceal. If extrema unavailable, retain distance and omit gauge/countdown with unavailable state.

Five evenly spaced marks at 0,25,50,75,100%; endpoints labeled. Moon cool accent, Sun warm accent, but do not rely on color (including color-vision accessibility). Direction arrow left for decreasing distance, right for increasing; derive from next extremum and/or distance derivative. Neutral at extrema; use explicit approaching perigee/apogee/perihelion/aphelion text. Countdown to next extremum. Distances are not fixed averages. Lunar phase and perigee proximity are relevant to spring tidal ranges but not direct predictions of local tide timing or magnitude.

## 7. Formatting and localization
- Countdown based on selected instant: ≥24h `3d 4h`; ≥1h and <24h `18h 25m`; <1h `42m`; <1m localized ` <1m` or `now` at exact event. Floor remaining whole units to avoid claiming an event is farther away; use UTC elapsed duration, not local clock subtraction. Strictly future events; never negative countdowns.
- Dates use localized short day/month and 24-hour HH:mm consistent with app; include year when different from selected local year. Format using beach zone, not browser default. Date/time rounded or truncated consistently with existing event displays.
- Signed angles and daily changes retain sign, suppress negative zero. Locale-aware decimal separators, thousands grouping, units, compass directions, phase names, constellation names, event names, ARIA labels. Preserve existing language selection. No reliance on emoji rendering or color alone.
- Unavailable values use localized dash/unavailable; avoid NaN, undefined, stale values from another beach/time.

## 8. Suggested architecture and caching
Inspect existing sky panel renderer, state/time source, timezone mapping, astronomical calculations, localization, service worker, and tests. Extend existing modules rather than introducing competing sources of truth. Suggested interfaces (names illustrative): `getCelestialSnapshot(body, instant, observer)`, `getDailySolarEvents(localDate, observer, zone)`, `getLunarPhaseEvents(instant)`, `getOrbitalBracket(body, instant)`, `getNextSeason(instant)`, `formatCelestialPopover(snapshot, locale, zone)`.

Use pure computation separate from DOM rendering. Return structured values in canonical units, UTC event timestamps, validity flags. Position calculations depend on observer/time; phase, geocentric distance, apsides and seasonal events are global. Cache daily events by coordinates, zone, local date and horizon policy; cache orbital brackets by body and interval; phase event windows by validity interval; seasonal events by year. Invalidate on relevant changes and bound cache size. Reuse existing data and avoid duplicate calculations. Compute on opening and selected-time changes, not every animation frame. Coalesce rapid scrubbing, reject stale async results if any, keep UI responsive; measure before adding workers. Offline service worker must include any new dependency and translations. No network calls needed for astronomical values.

## 9. Acceptance tests
1. Desktop hover, pin, outside click, Escape and keyboard access; mobile tap toggles once; no accidental scroll blocking.
2. Moving bodies remain clickable throughout time scrubbing; targets ≥44 CSS px at responsive scales; overlap selector works; below-horizon access works.
3. Popover stays visible at all viewport edges, small iPhone portrait/landscape, scroll and zoom; focus remains stable. Existing panel layout and rise/set/transit unchanged.
4. Selected beach and time drive all data; switching beaches/time zones updates correct fields; no stale results. Mainland, Madeira and Azores; DST transitions, midnight, year boundary and historical/future dates.
5. Compare position, illumination, phases, apsides and seasonal events against trusted independent ephemerides (e.g. JPL Horizons or USNO) using matching frames, observer, refraction and time scales. Suggested initial targets: geometric altitude/azimuth within 0.1° away from singularities; phase illumination within 1 percentage point; major phase and seasonal events within 5 min; lunar distance within 100 km; apsis time within 1 hour (review engine accuracy and adjust only with documented evidence). These are proposed validation targets, not verified performance claims.
6. Test all eight phase bins and boundaries, phase wrap, exact new/full event, age reset, chronological ordering and both future events. Test upcoming countdown transitions and exact equality.
7. Test both orbital extrema, midrange and both motion directions; adjacent extrema change after crossing; endpoints and direction agree with distances; no fixed average endpoints. Test failed search and significant out-of-range values.
8. Test sunrise, sunset, before/after daylight, maximum altitude and previous-day difference, including DST; no rise/set/transit duplication.
9. Test constellation boundary cases, Ophiuchus and lunar non-zodiac constellation, coordinate frame correctness, signed declination, azimuth wrap and negative zero.
10. Test all supported locales, screen readers, contrast, keyboard, offline reload and rapid scrubbing performance. No regressions in existing sky panel or weather/tide functions.

## 10. Delivery sequence for Codex
The implementation sequence was astronomy adapter, formatting and settings, then shared interaction. Continue acceptance against the checks above, including the independent ephemeris comparisons and physical device checks still outstanding. Preserve the underlying trajectories and time labels when refining placement or accessibility.

The 7 December Sky View changes mask the return tracks behind both below-horizon discs and add a subtle outline to the below-horizon Moon under 20% illumination. The existing Sun/Moon target chooser continues to handle activation where the two targets overlap. [7 December changes](Changes_2026-12-07.md#sky-view-and-app-background)
