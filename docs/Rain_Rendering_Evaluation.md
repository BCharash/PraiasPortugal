# Rain rendering evaluation

## Local Phase 1

Rain controls are available under Settings → Live Sky → Rain, below Clouds.
A minor separator divides Clouds and Rain, and a major separator divides
Celestial and Atmospheric. Rain provides Original, Symmetrical
and Offset modes, contrast from 25–150%, scale from 50–200%, and an Offset-only
permanent offset control from 0–85%. All numeric controls advance by 5%.
Reset rain appearance restores Symmetrical, 100% contrast, 100% scale and 55%
offset. Preferences use the existing settings storage and normalization.

Open Temporary rain diagnostics within Rain and enable diagnostic
preview. Select a sky and precipitation independently, then use the appearance
controls above to compare modes. The experimental offset accepts 0–150%.
Disable diagnostic preview to restore the weather-driven background. Diagnostic
state is held in memory and is cleared on deactivation or reload. Its offset
never enters saved preferences. Keep Live Sky and clouds enabled to evaluate
the cloud backgrounds. Existing dashboard opacity controls remain available.

The renderer continues using repeated SVG background tiles and CSS translation.
Each dual-luminance drop consists of two paths in the same tile. No per-drop
animated elements, shadows, filters, network calls or frame measurements were
added. Phone layout retains only the foreground rain layer.

The seeded positions, widths, lengths and variation remain stable between modes.
Bright widths use the ranges below before applying scale. Symmetrical dark widths
are 1.5 times bright width for drizzle and 2 times for ordinary rain.
Offset dark widths are 1.33 times bright width. The dark offset
uses the normalized perpendicular to the existing fall vector.

Foreground bright and dark opacities use nominal maxima of .85 and .65,
multiplied by one shared per-drop variation from .70 to 1 and contrast.
Distant components receive an additional .55 multiplier. Improved rain layer
opacity is 1. Independent clamping at 1 means high contrast can change the
bright-to-dark ratio. Original retains its original opacity treatment at default
contrast and scale. Drizzle timing and lengths are retained.

### Current numerical parameters

| Parameter | Drizzle foreground | Drizzle distant | Ordinary rain foreground | Ordinary rain distant |
| --- | --- | --- | --- | --- |
| Bright stroke width before scale | 0.55–0.85 px | 0.35–0.60 px | 0.85–1.50 px | 0.55–1.20 px |
| Vertical streak length | 3–8 px | 3–8 px | 6–27 px | 6–18 px |
| Animation duration | 1.55 s | 1.55 s | 0.85 s | 1.25 s |
| Tile dimensions | 144 × 432 px | 144 × 432 px | 144 × 432 px | 144 × 432 px |

Drop counts per tile per layer are 14 for drizzle, 24 for light rain, 48 for
moderate rain and 83 for heavy rain, excluding wrapping copies. Density follows
the weather-code category. It does not scale directly with rainfall in mm.
All drizzle codes share the same drizzle tile density. Phone layout hides the
distant layer.

Tune tile dimensions and counts in src/js/skyBackground.js in rainTile().
The length, dx, strokeWidth and darkWidth declarations control streak geometry.
Horizontal displacement is one third of vertical length. Randomized length
upper bounds are exclusive and widths are rounded to two decimal places.
The rainScale preference multiplies the listed widths.

Tune durations in src/css/sky-background.css under .preview-rain-field,
the adjacent foreground field rule and the data-drizzle override.
Changing tile dimensions also requires matching the field inset and
previewSkyRainFall translation in that stylesheet.

Round-cap bounds for both paths determine edge and corner copies. Tile images
are cached with a 64-entry limit so repeated slider changes do not grow the cache
indefinitely. Appearance changes replace background images without replacing the
animated fields. SVG decoding and repaint costs still require device assessment.

New diagnostic labels are currently English. Existing translated controls retain
their established behaviour.

## Phase 2 wind proposal

The sustained-wind implementation is now available locally for evaluation.
It uses a south-facing default, .5 wind influence, a 70-degree cap and no gust
simulation. The proposal below records its modelling assumptions.

Temporary rain diagnostics now includes sustained wind speed, wind-from
direction, viewing azimuth, visual influence and maximum inclination.
These values affect only the background preview and are cleared on deactivation.
An easterly wind moves rain right when facing south, and a westerly wind moves
it left. North/south wind projects to vertical rain.

Forecast previews now select hourly speed, direction and gust fields explicitly.
Missing wind data uses the original illustrative drift. Valid calm wind renders
vertically. Wind vectors transition over two seconds, with angle and playback
rate derived from the same interpolated vector. Animation phase is preserved
through playback-rate updates.

Wind-driven tiles use vertical local streaks and a vertical full-tile translation.
A shared orientation wrapper rotates the fields. Its square uses the viewport
diagonal for both dimensions, guaranteeing rotated coverage with the existing
one-tile travel allowance. This conservative allocation can increase the painted
area on tall screens and requires iPhone performance evaluation.
SVG tiles are regenerated for appearance changes or switching between wind and
fallback geometry, while wind-angle transitions reuse the same images.

Syntax checks and focused direction, calm, along-view, inclination cap and
missing-data checks passed. Browser visual, wrapping and performance checks
remain pending. No physical iPhone test was performed for wind integration.

### Data and time

weatherService.js requests wind_speed_10m, wind_direction_10m and wind_gusts_10m
for current and hourly data. Speed remains in provider-default km/h internally,
with display-unit conversion separate. Direction is a meteorological bearing in
degrees. These are 10 m model fields, not measurements of wind at each drop.
Current time, hourly civil timestamps and the provider UTC offset supply context.
Invalid numeric readings normalize to null. Hourly direction and gusts are
optional and may be absent.

Use the same weather source and selected preview clock as the dashboard.
skyForecastWeather() previously inherited current wind fields when constructing
forecast weather. It now explicitly selects hourly speed, direction and gusts
for the selected forecast hour, returning missing values when forecast fields
are unavailable. No additional requests are needed.

### Orientation and motion

Recommend a configurable internal viewing azimuth, initially south (180 degrees),
adjustable in diagnostics. A fixed orientation makes screen direction explainable.
The celestial azimuth plot, including its nighttime remapping, does not establish
a camera heading. Sharing it requires a separate projection design. Permanent
user orientation controls and beach seaward metadata can be reconsidered later.
An illustrative fixed drift is simpler but cannot represent geographic direction.

Convert from-bearing to movement-bearing by adding 180 degrees modulo 360.
Project screen wind as speed / 3.6 * sin(movementBearing - viewingAzimuth).
Use vx = .5 * projectedWind and vy = representative fall speed. Ignore the
along-view component initially. The m/s-to-pixels conversion is a visual scale,
not an inferred physical camera distance.

Use the proposed representative fall speeds of 1.5, 4, 5.5 and 7 m/s for
drizzle, light, moderate and heavy rain as explicit illustrative assumptions.
Reported intensity cannot establish drop diameters or terminal velocities.
CSS stroke width must remain independent of physical drop diameter. Start with
one velocity per layer to preserve coherent tile translation. Per-drop velocity
variation would require additional independently moving fields or a different
animation architecture.

For pure crosswind, the proposed physical and displayed inclinations are

| Category and sustained speed | Physical | Displayed with K=.5 |
| --- | --- | --- |
| Calm drizzle, 0 km/h | 0 degrees | 0 degrees |
| Drizzle, 10 km/h | 61.6 degrees | 42.8 degrees |
| Light rain, 20 km/h | 54.2 degrees | 34.8 degrees |
| Moderate rain, 40 km/h | 63.7 degrees | 45.3 degrees |
| Heavy rain, 60 km/h | 67.2 degrees | 50.0 degrees |

Wind originating left of the view produces rightward drift and vice versa.
Wind moving toward or away from the viewer projects to vertical rain.
At 45 degrees to the view, screen wind is .707 times the full horizontal speed.
Under identical crosswind, the smaller representative drizzle fall speed
produces a larger inclination. Start with a 70-degree visual cap, applying it
to the horizontal vector used for both streak geometry and movement.

Keep gust simulation disabled initially. Gust readings describe potential
variation without supplying event timing. A future implementation could use
slow, bounded coherent modulation between sustained and gust speeds.
The listed gust scenarios therefore do not change these initial angles.

### Repeated tile geometry

The current translation is one tile width horizontally and one tile height
vertically. Arbitrary vectors cannot simply replace that displacement because
the animation loop must return to the same periodic texture phase.

Evaluate generating tiles in local coordinates aligned to the fall vector,
then rotating the complete rain field, including both luminance components.
Translate by a full tile period along the local fall direction. This keeps
streak direction and translation aligned and keeps the perpendicular offset
local to each drop. Expand the field to cover the viewport at the maximum
rotation, using rotated viewport bounds. Keep the viewport wrapper clipped.
An orientation update rotates the field without regenerating each SVG frame.
This needs a prototype to confirm coverage and acceptable tile repetition.

Derive CSS duration from tile travel distance and screen-space speed. Use the
existing near/far durations as visual calibration. Smooth vector components
over a short transition when data or preview time changes, then derive angle
and duration. Preserve animation phase when updating speed. Test direction
reversals and 0/360-degree transitions. Missing speed or direction should use
the existing illustrative drift; calm valid wind should produce vertical rain.

Likely files are skyBackground.js, sky-background.css, liveSky.js, app.js,
index.html and a focused diagnostic test. Keep wind influence, angle cap and
viewing azimuth internal and diagnostic initially. Any permanent wind toggle
can be selected after evaluation. Do not expose gust controls until implemented.

### Verification and remaining decisions

Before the subsequent numerical adjustments, Phase 1 changed JavaScript passed
syntax compilation. A focused generation
check exercised 288 combinations across precipitation categories, depths,
modes, scale endpoints and diagnostic offsets without invalid numeric geometry.
Git whitespace checks passed. The subsequent drizzle and light-rain numerical
adjustments are reserved for user visual testing.

Desktop browser and physical iPhone checks remain outstanding. Visual seams,
stroke separation at large offsets, dashboard readability, frame stability and
battery behaviour have not been verified. No physical iPhone testing is claimed.
The temporary interface and all modes remain available for user testing.

The south-facing initial orientation, K=.5, 70-degree cap, representative fall
speeds and rotated-field approach were accepted for implementation. Wind visual
defaults remain subject to desktop and iPhone evaluation. Phase 1 visibility
was accepted on desktop and iPhone before wind integration.
