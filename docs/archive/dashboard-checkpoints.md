# Dashboard checkpoints · 4–7 December 2026

These records describe the checkpoint at the time of each review. See the [current documentation](../README.md) for running behaviour and the [design journal](../design-journal.md#decision-index) for decisions.

## Dashboard changes — 4 December 2026

This records the work in the MacBook conversation, including the later lightning planning and Windows handoff. Current build: **2026-12-04.34**. Distinguish implemented browser behavior from physical iPhone acceptance and planned lightning work.

### Build sequence and Git checkpoints

| Build | Main changes | Recorded checkpoint |
| --- | --- | --- |
| 2026-12-04.26 | Initial dashboard cleanup, continuous text sizing, Cloud & sun panel and forecast controls | `7312457` — Refine dashboard layout, add Cloud & sun panel, and improve mobile forecast controls |
| 2026-12-04.27 | Expandable panes, adaptive columns, lighter slider updates and opaque PWA status area | `ea7d0d0` — Add expandable dashboard panes, adaptive columns, smoother text sizing, and opaque PWA status area |
| 2026-12-04.28 | Visible Tide label, matching row heights, readable refresh strip and cloud/sun columns | Included in `ccc896d` refinements checkpoint |
| 2026-12-04.29 | Sunshine shown once; richer UV details shared with the top gauge | `ccc896d` — refinements to dashboard |
| No build change | Lightning review, staged plan and Windows conversation handoff | `5f99837` — Update Lightning_Integration_Plan.md |
| 2026-12-04.30 | Selected swell/wind-wave visibility correction and this daily record | Local follow-up; not committed by Codex |
| 2026-12-04.31 | Simple wind/wave arrowheads, visible wave degrees and verified 16-point labels | Local follow-up; not committed by Codex |
| 2026-12-04.32 | Restore direction circles and reduce arrowhead size, without shafts | Local follow-up; not committed by Codex |
| 2026-12-04.33 | Unboxed refresh controls, stationary Details, smaller report and no empty-warning message | Local follow-up; not committed by Codex |
| 2026-12-04.34 | Retain completed moonset/sunset labels until the next corresponding rise | Local follow-up; not committed by Codex |

These are local Git checkpoints. Push/deployment status was not verified. The day began from build 2026-12-03.25; the table covers the work in this conversation rather than every earlier repository change.

### Text size and responsive layout

- Replaced four discrete typography presets with a continuous 15–24 px body-size range, preserving proportional sizes for semantic text roles and migrating saved preset names.
- Show a rounded integer pixel value while retaining fractional slider adjustments internally.
- Keep the desktop slider position stable. During dragging, update typography on animation frames; save preferences and redraw the dashboard when dragging finishes. Do not reapply language or live-sky settings on every movement.
- Use section-width container queries with font-relative thresholds to choose the number of columns. At 375–390 CSS px, normal text uses two columns and larger text uses one. At 320 px the smallest setting can use two columns.
- Tiles in the same grid row stretch to the height of the tallest tile, including when a tile expands.
- Browser viewport tests do not replace physical iPhone visual acceptance.

### Header, warnings and current conditions

- Show IPMA warning titles and severity only when actual warnings exist. Selecting the banner opens full warning details and the official-source link, following the Santa Rita interaction.
- Remove the persistent no-current/upcoming-warning message from the dashboard. Warning retrieval status remains in refresh Details.
- Keep Refresh, completed-refresh time and a Details disclosure near one another. Put the per-source update report behind Details.
- Use white text on a solid dark refresh strip, with a visible border and no text shadows or refresh-icon shadow. This addresses the user's difficulty reading sky-dependent colors/shadows as a protanope.
- Arrange daylight duration, unlabelled current conditions and visibility across the current-conditions row. Remove duplicate current Fog text from the coastal condition readout while preserving other coastal information.

### Sky and Cloud Cover

- Add daily sun and moon highest-point/transit times centrally, aligned with the corresponding rise/set time rows and colors. Calculate highest altitude rather than using the midpoint between rise and set; cache results by location/date.
- Add Cloud Cover as a compact, expandable pane. Its summary shows cloud percentage and sunshine duration together when the complete readings fit on one line.
- Show sunshine only once: in the summary when it fits, otherwise in expanded details.
- Expanded information separates low/mid/high cloud layers from sun information, with a divider and two columns where space permits. On narrower/larger-text layouts, stack the columns.
- Sun details include solar irradiance, UV current index and risk category, daily UV peak and clear-sky UV peak. Use the same current formatting and daily forecast selection as the top UV gauge.
- Request and normalize solar irradiance from the existing weather provider; do not introduce a separate acquisition loop for the cloud pane.
- Settings control cloud layers, irradiance, sunshine and the additional UV readings independently.

### Air and Sea tiles

- Air temperature uses a thermometer icon with current temperature/range; feels-like temperature and RH follow below. Move sunshine out of the Air card.
- Wind uses an icon, current speed/gusts and direction. Avoid repeating units in the compact gust text; retain the full gust value/unit in its title.
- AQI shows the index name, numeric value and category, with selected pollutant details revealed by touching the pane instead of a separate Details button.
- Replace the ambiguous pressure icon with the label **Pressure**, retaining the pressure trend below.
- Sea temperature uses a thermometer; current speed/direction follow. Use a simple flow arrow for current movement, distinct from the circular origin-direction arrow for wind/waves.
- Surf normally shows height, then period/direction. Selected swell and wind-wave readings belong in the expanded contents. Keep precise wave bearings in accessible text/title while using compact cardinal direction text visually.
- Tide shows a visible Tide label, height and trend. Previous/next events are revealed on touch. Omit their dates when both events share the same local calendar date; retain dates when they differ.
- Native disclosures support touch, mouse and keyboard interaction. A pane with no selected extra readings does not expand. Selecting a Settings field and opening a disclosure are separate states.

### Forecast graphs

- Keep the day-count selector compact beside date navigation and duplicate synchronized controls below the lowest graph.
- Remove the separate date-range paragraph while retaining the current date/time (Now) line.
- Use daytime weather symbols for views longer than two days; add subtle night-hour background shading from the hourly day/night field.
- Automatically collapse Rain when the selected interval has complete probability coverage below 5% throughout and no positive rainfall amount. Missing observations do not count as zero probability.
- Respect manual Rain expansion/collapse within the selected window; reevaluate automatic behavior for a different window and arriving data until the user overrides it.
- Schedule chart resize redraws through animation frames to avoid ResizeObserver feedback errors during typography/viewport changes.

### Home Screen PWA fade — still a device acceptance item

The user supplied a video showing a blurred top strip in the installed iPhone PWA, absent in Safari. The video showed the earlier dashboard, and the user confirmed the effect remained after the initial changes.

- The first attempt used safe-area padding, viewport coverage and a translucent status-bar setting.
- Build 27 switched to an opaque `black` status-bar setting and removed `viewport-fit=cover`.
- Matching Home Screen status-area behavior was found in a WebKit issue, but the cause on this particular phone was not conclusively diagnosed: https://bugs.webkit.org/show_bug.cgi?id=301994
- **No subsequent iPhone confirmation establishes that the fade is gone.** Keep this open; do not describe the metadata adjustment as a proven device fix.

### Surf follow-up — build 30

The user reported that Surf expanded without showing selected swell and wind waves.

The component updater contained a second visibility condition, separate from Settings: it hid a row whenever its height was zero or missing. That made selected readings disappear and could also disable the disclosure. This rule existed before the newest row-height changes; it was inappropriate for the agreed Settings-controlled disclosure behavior.

Build 30 removes this data-value visibility gate. Selected components remain listed in the expanded Surf pane: a genuine zero displays `0.0` in the selected wave-height unit and unavailable values display `--`. Settings still determine which components appear. Missing direction also clears any previous accessible bearing/title. No readings are invented and no additional provider requests are added.

Regression coverage now checks the actual rendered Swell and Wind waves rows, not just whether Surf has an `open` attribute: positive heights, zero heights, missing heights, absent components and independent selection/deselection. Physical iPhone confirmation of the user's exact reported case remains necessary.

### Direction-symbol follow-up — build 31

Wind, Surf, swell and wind waves use simple, unringed arrowheads. Forecast graph wind symbols use the same head-only treatment. Rotate the symbols to the actual normalized bearing; compass text already uses the 16-point rose (N, NNE, NE, ENE, E, ESE, SE, SSE, S, SSW, SW, WSW, W, WNW, NW, NNW). Restore numerical degrees beside all wave directions, matching wind. Preserve the existing origin convention for wind/waves and movement convention for ocean currents; the ocean-current shaft arrow remains distinct. This supersedes build 27's compact wave labels without degrees.

Build 31 dashboard checks passed, including all 16 compass points, exact arrowhead rotation, visible wind/wave degrees, normalization of negative bearings, and the existing Surf and adaptive-layout regression cases. Physical iPhone visual acceptance remains separate.

### Direction-symbol refinement — build 32

The user clarified that the circles were preferred; only the arrow shafts should disappear. Restore circles around wind/Surf/swell/wind-wave direction heads and reduce the head to 60% of the circle's interior. Reduce forecast wind heads too, retaining their shaft-free style. Numerical degrees, actual-bearing rotation and 16-point labels remain in place. This supersedes build 31's unringed tile symbols; ocean-current direction stays distinct.

### Refresh-area refinement — build 33

Remove the opaque refresh strip/background/border. Keep Refresh, time and the Details disclosure on a fixed first grid row; place the expanded report on a separate row so Details does not move when opened. Use smaller report text, without shadows, and contrasting light/dark ink selected against the live background. Suppress the successful no-current/upcoming-warning message entirely while retaining warning/error status when relevant. This supersedes build 28's boxed refresh strip.

### Moonset/sunset label rollover — build 34

The user asked that a completed moonset remain visible until the next moonrise, and that sunset use the same rule. Analysis confirmed that the previous lunar labels switched to the next pass immediately after moonset, while sunset labels switched at civil midnight even before sunrise.

- While the Moon is above the horizon, show the set time for its current pass. Below the horizon, select the most recent completed moonset; at the next moonrise switch to that new pass's moonset.
- Retain the completed sunset throughout the night, including after midnight. At the next sunrise, switch to that day's sunset.
- Append a short `DD/MM` date when the displayed event belongs to a different Lisbon civil date. Retain the existing sunrise/moonrise selection and central transit-time behavior.
- Keep label event selection separate from path and animation selection. The solar path still uses its existing daily geometry; the lunar nighttime path still uses the ongoing/next pass and existing return-track/horizon transition behavior. Retained labels stay at the corresponding existing readout positions.
- Compute the previous lunar pass from actual modelled crossings rather than subtracting 24 hours. Cache its completed set by location and upcoming rise, bounded to 24 entries. This supports cold overnight loads, location changes and simulator time jumps without depending on a previously viewed set.
- Add focused rendered-label tests before/after moonset, midnight and the next moonrise/sunrise, including March/October daylight-saving transition dates. Verify identical label results in Lisbon, Los Angeles and Tokyo browser timezones, and keep the existing path/animation tests.

Build 34 verification passed: `--dashboard-only` and `--live-only`, including weather/request contracts, rendered-label rollover checks with explicit midnight samples, DST dates, identical results in Lisbon/Los Angeles/Tokyo browser timezones, existing celestial path/horizon animation checks, and 16 dashboard width/font combinations. `git diff --check` passed. Physical iPhone visual acceptance remains separate; no astronomical model precision was changed.

### Validation and resume notes

Run the existing isolated-browser checks:

```text
python3 tests/sky-preview-check.py --dashboard-only
python3 tests/sky-preview-check.py --live-only
```

The dashboard runner includes weather-service/request and environment/timezone contracts. Its dashboard checks cover Settings, warnings, disclosures, typography, equal row heights, refresh contrast, sunshine placement, UV consistency, graph behavior and 16 width/font combinations. Live-only covers shared live-sky data, navigation, preferences, freshness, motion and cleanup. The focused Surf checks were added for build 30.

Build 30 verification on the Mac:

- Before the fix, the new rendered-row test reproduced the failure at zero height: selected components could not open Surf.
- After the fix, `--dashboard-only` passed, including visible positive/zero/missing component readings, independent Settings selection, absent component placeholders, stale direction-label cleanup and the existing 16 viewport/font layouts.
- `--live-only` passed, including the shared weather/request/timezone contracts and live-sky integration checks.
- `git diff --check` passed. Documentation links and the build-30 handoff reference were checked locally. None of these results certify Windows compatibility or physical iPhone rendering. The Chrome runner accepts `CHROME_BIN` and defaults to a Mac executable path; inspect paths and configure the Windows installation before using it there.

### Lightning and Windows handoff — planning only

See [Lightning integration plan](../Lightning_Integration_Plan.md) for the full review, staged sequence, source findings and a prompt for the next Windows conversation.

Confirmed direction: a conditional tile immediately above the sky panel, with a radius selected in Settings around the selected beach; later import Atmora and use the same event service for a synchronized map overlay. A fixed 20 km radius was superseded. Proposed radius choices, default radius, qualifying time window, histogram and polling cadence remain proposals.

No lightning diagnostic lab, raw-feed integration, service, Settings controls, production tile, Atmora import or overlay has been implemented. Published IPMA descriptions are distinct from verified raw-feed access, licensing, CORS, latency and coverage. Future source investigation must resolve those questions before production integration.

The handoff and this daily record must be transferred or committed/pushed to reach the Windows checkout. No commit/push is performed merely by writing these documents.

## Dashboard changes — 6 December 2026

The day’s commits cover pressure, the weather model used for clouds and condition codes, Sun and Moon details, and the navigation header. The footer still reads build `2026-12-05.41`. This record identifies the changes by commit. Hosting status was outside this review.

| Commit | Change |
|---|---|
| `7f31f7f`, `657dfd9` | Pressure handoff and collapsible gauge and histogram. Added kPa and whole-number visibility display. |
| `f781cc7` | Celestial popover design and validation handoff. |
| `2abdc11` | Optional ECMWF cloud and condition-code source with a Best Match fallback. |
| `d80eb86` | Reduced the collapsed pressure gauge to two text lines and shortened the cloud source caption. |
| `e0214e4` | Signed, unit-aware pressure tooltip positioned close to the selected bar. |
| `77f13cc` | Moon popover, per-reading Settings, bundled Astronomy Engine, and Settings gear. |
| `0b55a76` | Sun popover, shared interaction, Sun/Moon overlap chooser, and tropical Zodiac sign with symbol. |
| `f1f1197` | Dashboard and Beaches PNG icons and matching 44 × 44 CSS-pixel navigation targets. |
| `349f3ce` | Right-aligned mobile text-size slider that wraps when the controls no longer fit together. |

### Pressure and visibility

The pressure summary uses two lines for mean sea-level pressure and the preceding three-hour tendency. Its expanded histogram shows eight three-hour intervals around the model reference time. Hover, focus or tap a bar for its signed change in the selected unit. The tooltip sits beside the bar and dismisses on outside click or tap, Escape, or panel collapse. Interval times remain available in the accessible bar labels. Visibility displays a whole number in its selected distance unit. [Pressure implementation and precision](../Praias_de_Portugal_Pressure_Panel_Handoff.md)

### Cloud and condition-code source

One weather acquisition starts Best Match and the optional ECMWF IFS request in parallel. ECMWF supplies the current cloud layers and condition code as a complete time-aligned group, and supplies hourly low cloud and weather code joined by absolute timestamp. The optional request has a three-second deadline. A failed or invalid override preserves the Best Match group. The expanded Cloud cover card names the source. Temperature, wind, pressure, and other fields outside the override stay with Best Match. [Weather service contract](../weather-service-contract.md#current-cloud-source-change--6-december-2026)

### Sky View and navigation

Persistent Sun and Moon buttons follow the rendered discs. Hover or focus previews, click pins, and a tap toggles the shared popover. A chooser appears on activation when the two targets overlap. Each body has its own saved reading preferences. The Sun’s Daylight remaining is enabled by default and Total daylight today is optional. The tropical Zodiac sign and astronomical constellation have separate readings and can show different symbols. [Celestial popovers and defaults](../Praias_de_Portugal_Astronomical_Sky_View.md#sun-and-moon)

The header uses Dashboard, Beaches, and Settings icons with localized accessible labels. On narrow screens the text-size slider stays at the right and shrinks before wrapping. When it wraps, it remains right-aligned on the second row. [Application navigation](../application-navigation.md#primary-navigation-controls)

### Verification and resume point

The pressure and cloud handoffs record the fixture checks and the documented ECMWF live comparison for Algés and Santa Rita Sul. The focused celestial checks cover phase and season dates, orbital extrema, reading preferences, Lisbon daylight boundaries, and regressions in the existing paths. Physical iPhone visual and touch acceptance remains open for the final header, bar tooltips, and Sun/Moon popovers. At the end of 6 December, the next mainland catalogue task was 2C. [Current catalogue handoff](catalogue-baseline.md)

## App changes · 7 December 2026

### Catalogue

The regular app now has 45 selectable beaches. The mainland switch moved all 35 original choices to permanent UUIDs, including saved selections, startup preferences and favourites. The Ericeira batch added Algodio, Coxos, Foz do Lizandro, Pescadores, São Lourenço and Sul (Baleia) under **Lisboa → Ericeira**. The review map preserves the municipal and APA references used to assess the pins. Ribeira d’Ilhas and São Julião remain in review. [Integration and verification](../Mainland_Catalogue_Integration_Review.md#ericeira-batch) · [Map review](../../labs/catalogue/mafra-pin-review.html)

The automated checks verified repeatable builds, selection and Dashboard display across all 45 entries, the 35 legacy mappings, and favourite persistence for Coxos. The physical iPhone catalogue check is still open. Open the updated app, select Coxos, verify the Dashboard, favourite it and reload.

### Dashboard

The Air and Sea cards share reading typography, and the Surf icon identifies its row. The pressure histogram has tighter bar spacing. Checked forecast attributes use a dark blue check on white on iPhone. Wind direction arrows in the Air and Wind forecast are larger, and the compass arrows use a slimmer shape. Forecast axes use larger labels, with the Y-axis labels drawn in a separate overlay to address the duplicated unit and maximum seen on iPhone. When a one-day graph moves away from today, its header shows the date in place of the **Now** readout. [Forecast renderer](../../src/js/dashboardCharts.js)

### Sky View and app background

The below-horizon return tracks are masked behind the Sun and Moon discs so the dashed path cannot show through them. A one-pixel grey outline helps locate the below-horizon Moon when illumination is under 20%. The app-wide Live Sky gradient uses a viewport-fixed layer and shares its palette with the Sky View panel. The user confirmed on iPhone that the sunset hues now appear outside Sky View. [Celestial renderer](../../src/js/celestialFormatter.js) · [Live Sky integration](../Praias_de_Portugal_Astronomical_Sky_View.md#live-sky-weather-renderer)
