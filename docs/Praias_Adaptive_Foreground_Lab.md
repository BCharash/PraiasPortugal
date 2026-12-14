# Adaptive foreground laboratory and rollout strategy

This is a review-only trial. Dashboard opacity remains the actual selected value throughout 0–100%, with 25% as the visual reference. Gauge backgrounds remain fully transparent. The hybrid trial adds no halo, text stroke, outline, arc layer or backing. Arial, the existing typography roles, and the independent graph opacity are retained.

## Hybrid selection

| Role | Semantic candidates after the original color |
|---|---|
| Atmospheric readings and numerical temperature | Warm yellow `#ffe29a`, deep gold `#543900`, dark gold `#352600` |
| Marine readings and beach heading | Pale cyan `#b6f0f5`, deep teal `#005362`, dark teal `#003640` |
| Numerical UV value | Pale lavender `#e8d7ff`, deep lavender `#4b326c`, dark lavender `#302244` |
| Secondary values and labels | Cool white `#edf3fc` |

The shared neutral candidates are navy `#071b33`, deep navy `#020c1d`, white `#ffffff`, and pure black as a last resort. The selector first tries the original computed paint, then the semantic family, then the neutral candidates. It groups the primary atmospheric, wind and sea temperature readings with their corresponding functional icons. Font weight and size stay with the original component. The two central gauge numerals keep their original ink when it passes. Otherwise they select the highest-contrast practical candidate in both profiles, reserving pure black for a case with no passing alternative. If no candidate meets the minimum, the lab shows a best-effort alternative only when it gains at least 0.4 contrast ratio points. Those cases still count as failures.

The model reads the Live Sky gradient, persistent CSS backgrounds, panel opacity and the relevant vertical region. In the celestial panel it resolves the gradient over the scene base at the selected sky panel opacity. The original model omitted the broad low- and mid-level overcast decks, so it measured the gauge numerals against a much darker surface than the one Edge painted.

The updated lab reads the production deck fill and target coverage, combines the broad layers at the actual scene opacity, and bounds the texture's darkening effect. It excludes the coordinates and animation progress of cloud openings, passing cloud patches and precipitation. A high-cloud-only fixture can still look brighter in a particular captured frame, while the palette selection ignores the passing patches. The model stays scoped to the celestial panel. The Air and Sea tiles use the weather-dependent viewport gradient and their own persistent layers.

The stateful comparison retains a passing choice and requires a margin of 0.4 points over the applicable minimum to return to a higher-priority color. The lab drives it through explicit scene and slider steps. A future production implementation would use the Live Sky controller's existing invalidation and scheduling, with changes tied to the persistent scene, layout and slider inputs. It would leave screenshot sampling in the lab.

## Gauge scope

Only the central numerals are eligible. The UV and temperature gauge arcs, gradients, scale labels, units where separate from the numeral, marker shapes, geometry and calculations remain unchanged in the hybrid treatment. The UV dot still represents current index, the tick represents the forecast daily peak, and the clear-sky maximum defines the endpoint. The browser comparison checks the original and hybrid gauge designs immediately around style application.

Some of the unchanged gauge elements remain below the enhanced objectives or the lab's minimum screen in difficult conditions. Their results are included for review. The previous semantic and neutral palettes appear as comparators on eligible readings. This run keeps the non-numerical gauge components fixed in every comparison.

## Laboratory method

The lab opens the production dashboard in a disposable Edge profile, supplies synthetic weather and marine readings, and applies candidate colors only inside that session. Desktop runs cover six skies and four opacity settings. The pale stress case lightens the production daytime palette and keeps the production high-cloud layer. The narrow Chromium fixture compares 16 px and 24 px text settings at 25% opacity. The 25% desktop gallery includes enlarged crops of the Air tiles, Sea tiles, UV gauge, and temperature gauge.

The two contrast columns use the existing sRGB and complete protanopia math. The common laboratory screen is 4.5:1 for text and 3:1 for functional graphics. Enhanced goals are 7:1 for text and small icons and 4.5:1 for other meaningful graphics. Independent bounds and frame samples are useful for comparing alternatives but do not establish continuous contrast, pixel-level glyph coverage, or compliance on iPhone Safari.

The fixture also checks the shadow correction on both Days shown labels and footer attribution, actual opacity on all eight visible tiles, and independent graph opacity. Gauge values stay constant in the synthetic scenes for comparison across changing skies.

## Corrected overcast results

The final local Edge run recorded 30 comparisons and 4,552 element results. At 25% dashboard opacity, 75 of 78 adaptable text cases meet the modeled minimum and 74 meet it in the sampled rendered frames. The 33 enhanced passes are unchanged between those two views. The gallery and report count the original gauge arcs, labels and markers separately.

| 25% fixture and reading | Modeled standard / protanopia | Rendered standard / protanopia |
|---|---:|---:|
| Clear-blue UV numeral | 4.81 / 5.44 | 4.79 / 5.44 |
| Overcast UV numeral | 9.48 / 9.12 | 15.31 / 15.27 |
| Overcast temperature numeral | 9.48 / 9.12 | 13.54 / 13.49 |
| Overcast air value | 4.70 / 4.83 | 4.67 / 4.80 |
| Overcast sea temperature | 5.01 / 5.09 | 5.06 / 5.15 |
| Sunset sea temperature | 4.47 / 4.68 | 4.45 / 4.68 |
| Sunset wave height | 4.47 / 4.68 | 4.47 / 4.69 |

Overcast air and wind use black in this fixture because deep navy reaches only 4.38:1 in the weaker profile. Overcast sea readings pass in deep navy. At sunset, white is the best of the tested marine candidates in the weaker profile. Pure black reaches about 4.40:1 against that modeled region and cannot close the gap. This trial leaves the sunset failure visible in the report while respecting the selected opacity.

Repeated overcast frames caused no additional foreground switches. The early frames captured during the overcast fade still dipped to 4.01:1 standard for UV and 4.20:1 for temperature, even though the settled deck model selected the appropriate ink. These are rendered transition limitations, separate from the steady overcast correction. The conservative deck model does not bound drifting openings or intermediate opacity frames.

## Reproduce

From the repository root, set CHROME_BIN to an installed Chromium browser and run `python tests/sky-preview-check.py --foreground-contrast-dir <output-directory>`. Open the generated `index.html`. The output includes `review.md`, `contrast.csv`, `failures.csv`, and `results.json` with the separate profile scores, selection breakdown, and stability observations.

## Controlled production integration

The production Live Sky controller and the foreground lab share the color candidates, gradient and cloud-deck math, and selection rule. The controller takes the renderer's intended deck fill and opacity. It does not read moving cloud positions or animation progress. The existing animation-frame scheduler coalesces rendering work on sky, opacity, scroll and layout changes. Reading discovery refreshes for dashboard mutations, measurements use a per-frame style cache, and the selector checks a passing current or original color before evaluating alternatives. Foreground variables are written only when their values change.

The dashboard reading shadows were removed in the adapted tiles. Scientific graphics and gauge parts outside the numerals keep their existing styling. The temperature numeral has a separate inline span so the controller can recolor it while preserving the original unit, formatter, and spacing. The forecast label and footer correction remains in place.

Run `python tests/sky-preview-check.py --foreground-production-dir <output-directory>` to verify the production path in a disposable Chromium profile. The test captures the settled overcast dashboard and exercises the gauge paints, responsive layouts, text sizes, panel and graph opacity, native disclosure states, dynamic readings, and scene transitions.
