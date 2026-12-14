# Praias de Portugal — Visual Design Refinement and Adaptive Accessibility

> For dashboard tiles and the UV and temperature gauges, follow the [revised foreground-only laboratory strategy](Praias_Adaptive_Foreground_Lab.md). Its transparency requirements supersede the backing treatments below for those surfaces.

## Codex handoff specification

### Purpose and scope

Refine the existing PWA rather than redesign it. Establish a coherent design system and a shared, mathematically grounded accessibility engine that works with the live weather-dependent sky, independently adjustable dashboard and graph opacity, and the primary user's complete protanopia. Preserve existing functionality and scientific meaning. Begin with an audit and obtain approval before production changes.

This proposal is based on the user's descriptions and screenshots of dashboard tiles at 45% and 0% opacity and forecast graphs at 85% and 25% opacity. Eight supplied CSS files (base, components, conditions, dashboard, layout, live-sky, sky-background and styles) informed this revision. The full repository, JavaScript and exact rendered pixel contrast have not been audited. The primary dashboard aesthetic reference is now 25% opacity, as confirmed by the user; 45% remains a comparison condition. Retain Arial for this project; font-family selection is deferred. This specification supersedes the earlier version.

## 1. Preserve the existing visual identity

- Retain the live sky, including blue daytime, orange/yellow sunrise and sunset, grey clouds, twilight and dark night.
- Retain the full supported opacity range, including 0% dashboard opacity, and independent graph opacity. Do not silently change saved preferences. The user normally uses 25% dashboard opacity. Use this as the primary aesthetic reference, not a new default. Graph opacity remains independent; 25% and 85% graph screenshots are comparison cases, not a confirmed graph preference. Do not change defaults.
- Prefer deep navy to pure black for text, outlines, halos, surfaces and borders where contrast permits.
- Retain yellow primary atmospheric values, cyan primary marine values and white secondary values where readable.
- Retain the existing graph vocabulary: yellow temperature (air and water, left axis in the shown graphs), cyan wind/surf height, lavender dashed gusts/tide. Preserve legend associations, units, axis mapping and line styles. Do not force dashboard color semantics onto graphs.
- Retain expandable panels, equal-height adjacent tiles, weather symbols, scientific gauges, sky view, forecast controls, selectable series and day/night shading.
- Preserve data, calculation logic, navigation, settings, responsive behavior and offline operation.

## 2. Screenshot observations and cleanup priorities

| Observation | Recommended action |
|---|---|
| UV gauge value nearly disappears against blue | Audit actual foreground and gauge background; resolve text independently of gauge arc colors |
| Cyan beach heading and marine values have weak separation on blue | Preserve preferred hue where possible using validated navy enhancement; otherwise use accessible variant |
| Yellow and white text rely on noticeable shadows | Remove permanent embossed/directional effect where contrast permits; use adaptive centered enhancement |
| Faint chevrons, wind arrows and astronomical paths | Evaluate meaningful strokes independently; improve thickness/contrast without changing meaning |
| Primary numbers vary in size with available space | Standardize typography by information role, not tile occupancy |
| Single-value tiles have unused space | Center content vertically or use coherent spacing; do not inflate numbers merely to fill space |
| At 25% graph opacity, gridlines compete with curves and cyan/lavender are less prominent | Preserve series colors; enhance plotting surface and subordinate gridlines |
| At 85% graph opacity, curves are more distinct | Retain dark navy scientific surface as a preferred visual reference |
| Forecast controls and repeated navigation rows | Standardize padding, height, focus, icons and native control contrast; preserve both navigation locations if useful |

These are qualitative observations, not verified WCAG failures.

## 3. Design tokens and palette

Separate semantic roles from actual rendered colors. Audit existing CSS variables before introducing new ones. Existing production colors are the initial preferred candidates. The following alternative palette is retained only as reference for later review, not for initial implementation:

| Role | Example sRGB |
|---|---|
| Deep navy | `#081B33` |
| Scientific surface | `#203659` |
| Border navy | `#173D66` |
| Soft white | `#F5F8FC` |
| Air primary yellow | `#FFE078` |
| Marine primary cyan | `#9CE9F4` |
| Dark gold alternative | `#594000` |
| Dark ocean alternative | `#00465C` |
| Graph temperature | `#F5D778` |
| Graph wind/surf | `#8DDDEB` |
| Graph gusts/tide | `#D2B9EF` |

Observed CSS candidates include atmospheric #FFDA83, marine #94E5F1, secondary #F4F8FF, card #182942, translucent panel base #1B2747, UV reading #D3BAFF and beach heading #35C7E8. Verify cascade and actual rendered colors before relying on these values. Do not replace the palette during initial implementation; adaptive foreground variants remain permitted when needed for readability. These example colors are not universally contrast compliant. Keep pure black/white as emergency candidates, not default aesthetic choices.

Suggested semantic tokens: `--foreground-air-primary`, `--foreground-sea-primary`, `--foreground-secondary`, `--foreground-heading`, `--foreground-functional-icon`, `--foreground-warning`, `--foreground-graph-label`, `--foreground-astronomical`. Graph series should have their own tokens. Resolve tokens through shared accessibility policies, not independent hardcoded rules. Preserve semantic hue and relative importance whenever possible; never rely solely on hue to communicate essential information.

## 4. Typography and spacing

Retain the existing Arial, Helvetica, sans-serif stack. Do not introduce web fonts or a font selector in this project. Preserve and consolidate the existing semantic typography system in `base.css`, rather than replacing it with proportional scaling. Its declared sizes (CSS px) are:

| Role | Small | Normal | Large | Extra large |
|---|---:|---:|---:|---:|
| Body | 15 | 16 | 17 | 18 |
| Beach heading | 17 | 18 | 20 | 22 |
| Section heading | 14 | 15 | 17 | 19 |
| Widget heading | 13 | 14 | 16 | 18 |
| Primary metric | 19 | 21 | 24 | 28 |
| Secondary metric | 10 | 11 | 14 | 16 |
| Chart title | 13 | 14 | 16 | 18 |
| Chart axis | 9 | 10 | 12 | 14 |
| Chart legend | 10 | 11 | 13 | 15 |
| Chart tooltip | 11 | 12 | 14 | 16 |

These are declarations, not verified rendered sizes. Audit the relationship between the continuous font-size slider, four `data-text-size` presets, CSS cascade and JavaScript-generated styles. Preserve existing settings and persistence. Identify unused or overridden roles, consolidate fixed px/rem/container-relative declarations where appropriate, and introduce roles only when necessary. In particular inspect dashboard readings, chart SVG labels, celestial popovers and gauge size ceilings. Retain justified responsive exceptions; prefer reflow to clipping or silent shrinking. Do not assume every role must scale identically.

Centralize semantic font weights (regular 400, medium 500, semibold 600, bold 700 as candidate tokens); Arial may map intermediate weights to available faces, so verify actual rendering rather than assuming four distinct weights. Prefer consistent primary value weight, smaller but legible units (55–65% of primary size where practical), supporting text and headings. Extend existing `font-variant-numeric: lining-nums tabular-nums` to appropriate numerical displays, verifying font support and SVG/canvas behavior. Do not dim meaningful secondary text through opacity. Test all slider settings, long translations and narrow screens. Preserve independent chart typography. Make visual consistency independently testable with adaptive contrast disabled.

## 5. Dashboard geometry and progressive disclosure

Standardize padding, gaps, corner radii, thin borders, icon sizes, value/unit baselines and chevron placement. Adjacent collapsed tiles should share height, but height may grow to accommodate content and user font scaling. Avoid fixed heights that clip text.

Use three reusable internal layout patterns:

- Single measurement (sea temperature, wave height): vertically centered content, same primary font size as other tiles.
- Multiple measurements (air temperature, wind): structured rows with consistent primary baseline and secondary spacing.
- Measurement with graphic (pressure, tide): coordinated value and graphic; use additional width for a useful graphic rather than oversized digits.

Allow deliberate hero typography in the main sky panel, not arbitrary enlargement based on empty space. Preserve the full-width tide panel and scientific curve. Keep section spacing consistent. Empty space is acceptable and can improve scanning.

Retain progressive disclosure: collapsed tiles show essential information; expansion reveals additional detail without unnecessary duplication or resizing of the original primary value. Keep chevrons consistent, with clear expanded/collapsed state and accessible names/`aria-expanded`. Prefer generous touch targets (44 CSS px where feasible; WCAG 2.2 AA target-size minimum generally 24 CSS px subject to exceptions). Preserve keyboard focus and scroll position where practical. Do not introduce accordion exclusivity unless approved.

## 6. Accessibility mathematics

Implement WCAG 2.2 relative luminance and contrast, using normalized sRGB channels:

```js
function linear(c) {
  return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
}
function luminance([r,g,b]) { return .2126*r + .7152*g + .0722*b; }
function contrast(a,b) { return (Math.max(a,b)+.05)/(Math.min(a,b)+.05); }
const PROTANOPIA = [
  [.152286, 1.052583, -.204868],
  [.114503, .786281, .099216],
  [-.003882, -.048116, 1.051998]
];
```

Apply Machado et al. (2009) severity 1.0 matrix to linear RGB, not encoded sRGB. Document and validate gamut clipping (e.g. clamp transformed linear channels to [0,1]). Compute WCAG luminance on original and simulated colors. Define effective contrast as the minimum of standard and simulated contrast when protanopia profile is active. Do not globally simulate/recolor the actual UI. This is a supplemental engineering metric, not a standardized protanopia contrast test or proof of individual readability. Do not round before threshold comparisons.

| Element | WCAG AA baseline where applicable | Proposed enhanced target |
|---|---:|---:|
| Ordinary text | 4.5:1 | 7:1 |
| Large text | 3:1 | 7:1 |
| Small functional icons | 3:1 | 7:1 |
| Other meaningful graphical boundaries, data lines, needles, controls | 3:1 | 4.5:1 |
| Decorative graphics | none | unrestricted |

Focus indicators must also meet applicable WCAG focus requirements; contrast alone is insufficient. Disabled controls have relevant exceptions. Proposed enhanced targets exceed WCAG requirements in several cases. Standard and simulated results should be reported separately. Thin strokes and small type require visual testing even when nominal ratios pass.

## 7. Resolve actual composited backgrounds

For ordinary encoded-sRGB source-over compositing over an opaque background, `C = alpha * panel + (1-alpha) * sky` per channel. Match the actual browser color space and rendering pipeline before linearization. Include nested backgrounds, gradients, images, backdrop filters, blending, foreground opacity and ancestor opacity. Prefer background alpha rather than CSS opacity on a whole tile, which also fades text/icons.

Use known sky rendering inputs and local coordinates to resolve background colors. Evaluate worst relevant contrast across occupied regions, not average tile color. For spatial variation, use analytical bounds or validated sampling. Sparse samples cannot guarantee contrast on arbitrary backgrounds. Browser DOM APIs do not generally expose arbitrary composited pixels; do not pretend computed CSS background is the rendered pixel. Unknown background requires conservative backing or explicit unknown diagnostic. Avoid continuous screenshot capture or full DOM pixel scanning in production.

## 8. Adaptive rendering policy

Choose the least intrusive verified treatment, prioritizing preservation of existing colors. Keep related content visually coherent rather than independently switching each letter or label.

1. Retain preferred semantic foreground if it passes.
2. Prefer a minimal centered navy halo or outline where it preserves the existing yellow, cyan, white or lavender. Use zero directional offset, minimal blur/spread and no permanent shadow when unnecessary. Credit only verified immediate adjacent contrast; avoid obscuring glyphs.
3. Where necessary, apply a coherent local translucent navy or light-neutral backing behind a logical group. Compute minimum sufficient opacity using validated compositing and bounded search. Avoid individual pills and unnecessary whole-panel darkening, especially at the preferred 25% opacity.
4. Evaluate alternative navy/white or semantic foreground variants if previous treatments are ineffective or visually distracting. This is a preferred sequence, not a rigid algorithm: a clean navy heading on bright sky may be preferable to a heavy halo or backing.
5. If unresolved, use a controlled opaque backing and verified foreground. Ensure ancestor opacity does not invalidate fallback. Preserve saved opacity; disclose local accessibility enhancement.

For uniform backgrounds, pure black and white cannot meet 7:1 when standard relative luminance is strictly between 0.10 and 0.30. A backing or equivalent controlled adjacent surface is therefore essential in some conditions. At 0% opacity accessibility may necessarily introduce visible local backing; absolute transparency and guaranteed contrast cannot always coexist.

Use coherent policy per surface: dashboard tiles (semantic color preservation with adaptive enhancement), graphs (stable series palette and adaptive plotting surface), sky view (scientific/representational fidelity), controls/menus (predictable navy or adaptive neutral), tooltips/dialogs (controlled high contrast). Do not require another user-facing plotting opacity slider.

## 9. Icons, symbols and interactive states

- Monochrome functional icons: inherit adaptive `currentColor` for SVG stroke/fill where suitable; evaluate independently if their background differs from adjacent text. Standardize size and stroke weight by role.
- Multicolored weather, beach and astronomical icons: retain meaningful internal colors; adapt outer stroke, halo or backing. Evaluate necessary internal boundaries as well as silhouette. Do not indiscriminately invert icons.
- Semantic indicators: use shape, orientation, pattern, text or number in addition to color. Examples: checkmark, warning triangle, cross; upward/downward/horizontal trend arrows. Never rely exclusively on red/green discrimination.
- External SVG/raster/emoji: audit controllability; use masks or controllable SVG variants where needed. Provide accompanying text or accessible alternatives for important symbols that cannot be reliably adapted. Preserve weather icon character where possible.
- Controls: selected tabs, filters, favorites, toggles, checkboxes, sliders, dropdowns, active markers, focus and errors must be distinguishable independently of hue. Check native select/spinner arrows, particularly dark arrows on navy controls in the screenshots. Preserve keyboard and touch behavior, accessible names and state semantics. Distinguish disabled from merely unselected.
- Map markers: adapt outlines and use distinguishable shapes; do not alter map data. For external map labels outside application control, document limitations and alternatives.

## 10. Scientific graphs

Keep graph colors stable across weather and opacity changes. Preserve yellow temperature for both air and water and its left-axis association in the shown graphs; cyan wind/surf and lavender dashed gusts/tide retain their right-axis associations. Preserve scientific scaling, dual axes, legends, series toggles, time navigation and units. Do not recolor each curve independently to maximize contrast.

At low opacity, prefer automatically adding a coherent navy plotting-area backing, including axis label region where appropriate. Compute minimum additional opacity using all relevant day/night shaded regions. Container opacity remains the user's chosen value; additional local opacity is a separate accessibility intervention. For two layers of the same color, combined alpha is `1-(1-a)*(1-b)`; otherwise use full compositing. Legends and headers outside the plot need independent contrast evaluation.

Visual hierarchy: data curves first; axes/values/units readable; current-time indicator distinct; day/night shading contextual; decorative gridlines subdued. Avoid dark prominent gridlines competing with data at low opacity. Preserve day/night shading meaning, not just color. Ensure weather icons and tiny wind arrows remain visible. Standardize line widths and dash patterns, testing actual rendered sizes and overlaps. Add marker shapes or direct labels only if needed for distinguishability; avoid clutter. Match legend samples to actual curves. Ensure graph checkboxes and chevrons have sufficient contrast.

Retain separate graph opacity preference; validate 0%, 25%, 85%, 100% and intermediate values. Do not silently impose an opacity floor on the saved setting. A controlled plot backing is preferable to changing established series colors. If a palette variant becomes necessary, require review and update all corresponding legends coherently.

## 11. Gauges, sky view and radar

Evaluate UV and temperature gauge numbers, labels, endpoint values, arc boundaries, needles and markers separately. Do not let a risk category color make the UV value unreadable. Preserve numeric values and labels as redundant risk encoding. Pressure gauge and tide curve should retain scientific shape and orientation; improve necessary strokes and marker contrast.

Preserve sun/moon/planet colors and scientific relationships. Improve trajectory visibility using appropriate contrast, line patterns and thickness while keeping trajectories subordinate to celestial objects. Preserve relative stellar brightness and magnitude; do not brighten all stars equally. Use accessible identification markers or tooltips where needed. Decorative stars may be exempt; meaningful interactive objects need an accessible alternative. Preserve rise/set/transit information and astronomical calculations.

For radar and continuous scientific scales, use validated protanopia-compatible ordered palettes where feasible, with meaningful thresholds, legend consistency and numerical information. Do not dynamically recolor individual intensity pixels based on sky color. Document external imagery limitations. Preserve underlying data and scientific interpretation.

## 12. Architecture and performance

Audit current modules before naming or creating new ones. In `live-sky.css`, existing mechanisms include `--live-sky-gradient`, `--live-sky-panel-opacity`, `--live-sky-graph-opacity`, `--sky-label-ink`, `--sky-dashboard-halo` and `--sky-icon-shadow`. Trace their JavaScript producers, cascade, consumers and invalidation. Extend or consolidate existing mechanisms into one authoritative contrast engine; do not layer a competing engine over them. Audit moving clouds, precipitation, scene opacity and celestial layers; use conservative background bounds and stable local backings instead of tracking every moving cloud behind each glyph. Separate visual design and adaptive accessibility into independently testable stages. Suggested shared layers:

- Color mathematics: sRGB, luminance, contrast, compositing, CVD transformation.
- Background resolver: known sky gradient, local coordinates, nested surfaces and conservative bounds.
- Contrast engine: preferred candidates, effective contrast, halo/outline/backing/fallback selection.
- Rendering policies: text, icons, semantic indicators, graphs, gauges, controls and astronomical objects.
- Adapters: HTML/CSS variables, SVG, canvas and supported external assets.
- Design tokens, settings, diagnostics and tests.

Return foreground, stroke, halo/backing parameters, standard/simulated/worst contrast, target, enhancement level and pass/fail/unknown with evaluation method. Avoid duplicated per-component math. Recompute on relevant sky, opacity, theme, profile, layout, orientation and animation changes. Cache shared calculations, batch updates and avoid forced layouts or continuous full-page scans. Preserve offline PWA operation and test performance on older iPhone Safari/standalone mode and desktop Chromium. Use hysteresis only while current treatment remains compliant; prevent flicker and inaccessible intermediate CSS transition colors. Coordinate foreground and backing updates.

## 13. Settings and diagnostics

Integrate with existing settings rather than adding unnecessary controls. Defer new user-facing accessibility settings until the engine is validated and the user approves them; use development-only configuration for testing profiles and targets. Proposed vision profiles: standard and complete protanopia initially; other validated profiles later if useful. Proposed contrast choices: standard 4.5:1, enhanced 7:1 (preferred), very high 10:1 (custom, not WCAG level). Define corresponding graphical policies. Preserve existing preferences; use protanopia for primary user's configuration after approval. Automatic enhancement should be enabled for accessibility guarantees; if disabled, report unmet targets honestly.

Diagnostic mode (off in normal use) should report component/element ID, role, foreground/background colors or ranges, alpha layers, standard and simulated ratios, worst effective ratio, target, enhancement, evaluation method, and pass/fail/unknown. Distinguish analytically verified, sampled estimate, controlled backing and unresolved cases. Provide counts of failures, unknowns, exclusions, halos, backings and opaque fallbacks. Consider visual overlay and structured JSON export. Diagnostics must themselves be accessible.

## 14. Regression testing and acceptance

Unit tests: sRGB conversion, luminance, 21:1 black/white, 1:1 identical colors, known WCAG examples, compositing/nested alpha, Machado published reference values, neutral preservation within tolerance, clipping, unrounded thresholds, foreground choice, minimum backing opacity and fallback. Test ancestor opacity and unknown backgrounds explicitly.

Environmental matrix: actual production clear blue, pale sky, overcast, grey clouds, orange/yellow/red horizon, purple twilight, dark blue and near-black night, gradients and intermediate transitions. Dashboard and graph opacity 0–100% in 5% increments where supported, with extra threshold cases; explicitly include 0/10/25/45/75/85/100%. Use 25% dashboard opacity as the primary visual acceptance reference, with 0% as a stress test. Graph opacity is independent. Test both standard and protanopia profiles, all text roles, icons, controls, graphs, gauges, maps, radar legends and astronomical displays. Test font slider extremes, long localized labels, narrow screens, portrait/landscape, expanded/collapsed panels, desktop and iPhone Safari/PWA. Include opacity dragging, sky transitions and scroll/layout changes.

Use rendered screenshot regression tests where practical; compare predicted colors to actual browser rendering. Do not mistake antialiased edge pixels for nominal WCAG glyph colors. Provide before/after screenshots at matching conditions and sizes, including simulated views for developer review. User's own visual assessment remains essential. Measure performance against baseline; report regressions rather than claiming untested speed.

Acceptance: cleaner and more consistent appearance even with adaptive contrast disabled; visual identity preserved at 25% dashboard opacity; readability at 0% with local enhancements as needed; redundant styling consolidated rather than accumulating overrides; no material scrolling/rendering regression on iPhone 12 Pro Max; all meaningful text meets selected effective target with enhancement enabled; meaningful graphics meet assigned targets or documented accessible alternatives; unknown backgrounds trigger controlled fallback; no unverified passes; semantic colors and graph mappings preserved where possible; saved opacity unchanged; consistent typography and panel geometry; no clipping or distracting flicker; existing functionality and scientific calculations unchanged; offline operation; documented exceptions and regression coverage. Mathematical contrast is not a guarantee of readability under every outdoor lighting condition or for every individual.

## 15. Implementation status and next review gate

Status reviewed on 14 December 2026 against commit `162b8f8` and the existing browser and laboratory records. This was a source and evidence review. It adds no new visual or device verification.

The [foreground laboratory and rollout strategy](Praias_Adaptive_Foreground_Lab.md) records the approved decisions that govern this stage. Dashboard opacity follows the slider through 0–100%, with 25% as the visual reference. The foreground policy uses the underlying gradient and persistent layers, including the broad overcast deck. Passing clouds and precipitation are excluded. The UV and temperature gauges remain transparent. Their numerals and units adapt together and their arcs, scale labels, marker shapes and geometry are preserved. The pressure dial and AQI category now also adapt, and the pressure histogram uses a 1 px dark inset edge on past and forecast bars. No further work on the accepted residual contrast cases is planned for this stage. The original implementation ideas above provide design context where these later decisions superseded them.

### Typography

| Area | Implemented | Remaining work |
|---|---|---|
| Primary readings | Configurable tile primaries share the slider-driven primary metric role, bold weight and line height. The old occupancy-dependent primary size was removed from the reading. The retained occupancy-dependent scale controls the tide graphic. | Verify primary readings with actual pressure, tide, current and swell values and at alternate primary selections. Keep the same role size in single- and multi-reading tiles. Reserve a larger value for a deliberate hero role with a clear hierarchy, such as a sky-panel gauge, rather than enlarging a number because its tile is sparse. |
| Secondary values, labels and headings | Expanded readings share a flex reading pattern. There are established body, heading and secondary tokens. Settings persist through the existing continuous slider. | Several secondary readings still draw sizes from the card or row, while metrics, cloud details, beach heading, forecast labels and gauge labels have separate overrides or caps. Define the intended hierarchy for secondary values and labels, trace the active styles, and consolidate declarations that serve the same role. Leave scientific graphic sizing for its own checkpoint. |
| Units and alignment | The shared measurement formatter creates unit spans within an unbroken measurement. Configurable readings align labels and values on a baseline, and wind can share a unit. The temperature and UV gauge numerals and units keep their own geometry and share the foreground choice. | Inspect mixed units, negative values, ranges, locale-specific decimals, wrapped rows and large text. Check the baseline between the icon and the reading for pressure, tide and surf. Confirm where a whole range should wrap and where a measurement must remain together. |
| Font family, weights and numerals | Arial is retained. Primary values use bold and a number of dashboard readouts request lining and tabular numerals. The old CSS text-size preset blocks were removed. The slider drives role sizes and root-relative sizing, with migration for legacy saved size names. | Compare actual weights and digits on desktop and iPhone. The use of 500, 600 and 700, and requests for tabular numerals, do not establish that Arial supplies distinct faces or equal digit widths on every platform. Consolidate only after checking which declarations take effect. Chart role tokens still exist alongside chart-specific sizes and need a later consumer audit. |

Primary sources are [base.css](../src/css/base.css), [dashboard.css](../src/css/dashboard.css), [conditions.css](../src/css/conditions.css), [app.js](../src/js/app.js), [dashboard.js](../src/js/dashboard.js) and [dashboardPreferences.js](../src/js/dashboardPreferences.js). The [typography comparison](typography-review/README.md) records the earlier computed sizes and representative screenshots. It predates the final foreground integration.

### Tile geometry and layout

- Adjacent tiles share grid row height. Air and Sea use consistent gaps and padding, the Tide tile spans the Sea row, and a text-size-sensitive container rule allows a single column. Tiles keep their native disclosures and expanded content grows in normal flow.
- Tiles share a 1 px border and 10 px radius. Cloud cover and Sunshine share the border, with their existing section radius and a compact summary. The border remains visible when the background slider is at 0%. Adapted tile text no longer takes the tile-level halo. The celestial panel and other surfaces retain their own styling.
- Configurable tile summaries use a minimum height and vertically centered content. Readings with extra rows, a gauge, or a trend curve still use their own internal arrangement. AQI placement was deliberately left alone after review. The space above AQI when expanded remains a visual review item. Do not shift it between states as part of routine cleanup.
- The [geometry comparison](panel-geometry-review/README.md) and later production fixture cover equal heights, expansion and narrow layouts. The comparison used marine placeholders. Review populated Sea, pressure and tide content, alternate summary placements, long translations and text scaling in both orientations. Strong candidates for cleanup are icon-to-value inset, vertical balance between sparse and dense cards, detail separators, and spacing across the Cloud, Air and Sea sections. Keep content-specific layouts and individual expansion.

Primary sources are [dashboard.css](../src/css/dashboard.css), [dashboardPreferences.js](../src/js/dashboardPreferences.js) and [index.html](../index.html).

### Symbols and graphics

| Element | Current treatment | Remaining work |
|---|---|---|
| Wind, wave and swell directions | Wind, surf, swell and wind-wave directions use the same rotated SVG arrowhead in a circular marker, with a compass reading and accessible direction. The current-flow arrow is a separate rotated glyph and uses direction-toward semantics. The arrowhead inherits the color of a targeted reading. | Compare optical size, stroke, spacing and baseline across all appearances at 25%, including expanded swell and wind-wave rows. Keep the difference between direction-from and direction-toward. |
| Pressure trend and histogram | The trend uses repeated rise or fall arrow glyphs and a steady glyph, with a spoken label. The pressure dial's scale strokes, needle, center and missing-value mark can share the adaptive foreground. Histogram bars have a 1 px dark inset edge, with fill and forecast stripes retaining their meanings. | The trend glyph is part of text where it is a targeted reading. Compare its width, baseline and weight with other indicators, particularly repeated arrows. Histogram axes, bars and markers have their own graphic treatment and no general adaptive plot policy. |
| Chevrons and functional icons | Dashboard and forecast disclosure chevrons share size, stroke and orientation rules. Forecast controls have keyboard focus styles and larger coarse-pointer targets. Monochrome tile SVGs share a common stroke and can inherit an adaptive color. | Verify the optical position of tile versus graph chevrons, cloud disclosure and control targets in Safari. The Cloud/Sunshine chevron has a shared shape but is outside the tile-chevron foreground selector. Other functional controls still use native or existing styling. |
| Weather and scientific marks | Multicolored weather or surf symbols, emoji and scientific traces retain their meaning and existing rendering. The temperature and UV numerals and their units are adapted as pairs. Gauge arcs, tick labels, risk label and marker styling are preserved. The tide curve retains its own SVG stroke and marker treatment. | Review visual prominence and alignment in context. Monochrome functional marks can share the foreground policy when appropriate. Keep meaningful colors, shapes and scientific encodings for weather and data graphics. The accepted UV and temperature gauge design is settled for this stage. |

See [dashboard.js](../src/js/dashboard.js), [weatherFormatter.js](../src/js/weatherFormatter.js), [pressurePanel.js](../src/js/pressurePanel.js), [conditions.css](../src/css/conditions.css) and [dashboardCharts.js](../src/js/dashboardCharts.js).

### Exact adaptive foreground scope

The production selector and grouping rules are in [liveSky.js](../src/js/liveSky.js). [live-sky.css](../src/css/live-sky.css) applies text paint, direction fills, the selected monochrome SVG strokes and active chevron edges. Selection runs with Live Sky enabled, evaluates visible regions, and takes the weaker result of standard and simulated complete protanopia. Ratings use modeled backgrounds, so they are not continuous guarantees for the rendered sky.

| Coverage | Included | Outside this policy or handled separately |
|---|---|---|
| Primary and secondary numbers | Configurable card values in visible summary or expanded content, the AQI number and category, and swell and wind-wave secondary spans. Existing units and direction glyphs inside targeted readings inherit the result. | Untargeted text outside those selectors, such as dashboard status, marine availability, the air-quality status message, and text in the pressure histogram. |
| Units, labels and headings | Temperature and UV central number/unit pairs, beach heading, visible generated reading labels, Cloud/Sunshine summary and its detail terms and values. | Air, Sea and Forecast section headings, general sky and current-condition labels, gauge endpoint and UV risk labels, and cloud source text are outside the hybrid selector. Some retain existing Live Sky halo styling. |
| Functional and scientific paint | SVG tile icons, direction symbols within targeted values, expandable dashboard data-tile chevrons, and the pressure dial. | The surf emoji, tide curve stroke and dot, pressure histogram paints, forecast plot and legend series, other controls, and celestial graphics have separate existing styles. UV and temperature arcs and markers retain their approved paint. |
| Forecast labels and footer | Both Days shown labels, forecast date line and marked footer text use the earlier shared text rule and remain shadow-free. | That is a separate text-treatment path inside the same controller. It can use its existing local backing when a label needs it. Chart series and plot opacity have not been integrated into the hybrid policy. |
| Dynamically generated content | The controller re-discovers matching readings when dashboard structure or eligible visibility changes. Generated measurements, directions, AQI category text and forecast label clones use their applicable role once visible. | Discovery is selector-based. New dynamic content outside the covered dashboard surfaces needs an explicit role or its own existing rendering policy. |

### Original checkpoint status

**Verification scope.** Existing records cover matched Edge captures and math, weather-service, request and environment contracts. The production fixture passed 24 cases at 320, 390 and 1100 px, 16 and 24 px text, and 0%, 25%, 45% and 100% dashboard opacity, with targeted checks for disclosure, dynamic readings, contrast treatment and independent graph opacity. Physical iPhone Safari/PWA, full localization coverage and device performance remain unverified. The broader dashboard suite stops at the known catalogue-count assertion. The separate Live Sky preview startup error also reproduced on the committed baseline. Passing checks establish the tested behavior, not full visual acceptance.

| # | Original checkpoint | Status | Remaining work, files and decisions |
|---|---|---|---|
| 1 | Audit only | **Completed and verified** as the initial source audit and approval gate. | The review here updates the audit baseline. No revisit is needed before the dashboard refinement pass. |
| 2 | Typography consolidation | **Partially completed**, production with Edge evidence. | Finish role sizes and weights for secondary values, labels, headings and units, audit surviving duplicate declarations, and check numeral widths, alignment and long labels. Review [base.css](../src/css/base.css), [dashboard.css](../src/css/dashboard.css), [conditions.css](../src/css/conditions.css), [app.js](../src/js/app.js) and [dashboard.js](../src/js/dashboard.js). Preserve Arial and slider persistence. |
| 3 | Panel geometry | **Partially completed**, production with Edge evidence. | Review populated panels and expanded spacing at 25%, including sparse AQI and dense wind, pressure and tide. Check alignment, consistent borders and radius by role, and narrow portrait and landscape layouts. Use [dashboard.css](../src/css/dashboard.css), [dashboardPreferences.js](../src/js/dashboardPreferences.js) and [index.html](../index.html). Obtain visual approval before any changes to centered summaries. |
| 4 | Icons and controls | **Partially completed**, production with Edge checks for common controls. | Finish direction and trend symbol consistency, tile-icon and chevron alignment, and Safari focus, native control and touch checks. Use [dashboard.js](../src/js/dashboard.js), [weatherFormatter.js](../src/js/weatherFormatter.js), [dashboard.css](../src/css/dashboard.css) and [dashboardCharts.js](../src/js/dashboardCharts.js). Preserve meaningful weather and scientific colors. |
| 5 | Mathematical foundation | **Completed and verified** for the approved color math. | The shared math in [contrastMath.js](../src/js/contrastMath.js) has executable tests for luminance, simulated complete protanopia and compositing. Extend only when a later surface has a demonstrated need. |
| 6 | Background resolution | **Completed for the approved dashboard model** and verified in the laboratory and Edge fixtures. The earlier backing-first approach was **superseded** for tiles and the two sky gauges. | [liveSky.js](../src/js/liveSky.js) and [skyBackground.js](../src/js/skyBackground.js) model the gradient, persistent layers and broad overcast decks. Broader surface modeling belongs to checkpoints 9 and 10. Actual transient frames remain an acknowledged limitation. |
| 7 | Representative lab panels | **Completed and verified in the isolated laboratory**. The first opacity-floor and layered-gauge trials were **superseded** and rolled back. | The approved hybrid and deck correction were evaluated in [the lab](Praias_Adaptive_Foreground_Lab.md) using [contrast-lab.js](../labs/contrast-lab.js) and the [capture runner](../tests/foreground-contrast-lab.py). Preserve this reference for review; do not resume rejected treatments. |
| 8 | Dashboard rollout | **Partially completed**. Approved hybrid behavior is implemented and verified on desktop Chromium. Physical iPhone and broader scope are **not verified**. | Review the target gaps above, native Safari rendering and real-device scrolling. Align any extension with checkpoints 2–4 and the existing scheduler. See [liveSky.js](../src/js/liveSky.js), [live-sky.css](../src/css/live-sky.css) and the [production fixture](../tests/production-foreground-check.py). |
| 9 | Scientific graphs | **Not started** as an adaptive scientific-graph pass. | Existing plots and refined controls are already in production. After dashboard approval, review air, marine and precipitation plots at independent opacity, with 85% as the initial reference. Check axes, legends, bars, series distinction, overlaps, gridline hierarchy and day/night shading. Use [dashboardCharts.js](../src/js/dashboardCharts.js), [dashboard.css](../src/css/dashboard.css) and [live-sky.css](../src/css/live-sky.css). Review any proposed backing or palette treatment before rollout. |
| 10 | Remaining surfaces | **Partially completed** for the approved gauge scope; broad rollout **not started**. | Gauge numerals, units and pressure dial have controlled production coverage. Later review celestial trajectories and labels, menus, tooltips, maps, radar and external imagery alternatives. Start with [celestialFormatter.js](../src/js/celestialFormatter.js), [conditions.css](../src/css/conditions.css), [live-sky.css](../src/css/live-sky.css) and each surface's renderer. Preserve astronomy and gauge meaning; review the degree of adaptation per surface. |
| 11 | Diagnostics and regression | **Partially completed**. | Contrast math checks, local lab outputs, captures and production fixtures exist. Complete the cross-surface diagnostics and exception inventory, resolve or isolate baseline fixture blockers and verify iPhone Safari/PWA, font and locale ranges, input responsiveness and scrolling. Document existing offline behavior and rollback evidence. See [contrast-math-check.cjs](../tests/contrast-math-check.cjs), [sky-preview-check.py](../tests/sky-preview-check.py) and [production-foreground-check.py](../tests/production-foreground-check.py). New offline infrastructure remains out of scope. |

### Priority after approval

1. **Finish dashboard typography.** Compare populated Air, Sea, Tide and pressure cards at 25%, with 0% as a stress test. Record sizes, weight, numeric widths and baselines at normal and maximum text settings, in English and representative long translations. Consolidate active roles and preserve the deliberate gauge and hero exceptions.
2. **Finish panel layout.** Use the same fixtures to review single and multiple readings, collapsed and expanded states, and alternate primary settings. Refine insets and alignment with existing layout rules. Keep the native disclosures and the settled AQI placement unless explicitly reviewed.
3. **Finish dashboard symbols and foreground verification.** Review monochrome icons, direction and trend marks and chevrons together. Check the listed foreground gaps with a specific intended role for each, and keep the approved gauges and weather encodings. Validate on a physical iPhone and present the dashboard for design approval.
4. **Then evaluate scientific graphs**, starting at 85% graph opacity and testing precipitation alongside air and marine plots. Seek visual approval before extending the treatment to celestial displays or other remaining surfaces.
5. **Close the cross-surface regression and diagnostics work** with device measurements, documented exceptions and baseline comparisons.

The current gate is review of this plan. No application changes were made in this review.

## 16. References

- WCAG 2.2: https://www.w3.org/TR/WCAG22/
- Contrast minimum: https://www.w3.org/WAI/WCAG22/Understanding/contrast-minimum.html
- Enhanced contrast: https://www.w3.org/WAI/WCAG22/Understanding/contrast-enhanced.html
- Non-text contrast: https://www.w3.org/WAI/WCAG22/Understanding/non-text-contrast.html
- Use of color: https://www.w3.org/WAI/WCAG22/Understanding/use-of-color.html
- Machado, Oliveira and Fernandes (2009), A Physiologically-based Model for Simulation of Color Vision Deficiency: https://www.inf.ufrgs.br/~oliveira/pubs_files/CVD_Simulation/CVD_Simulation.html

## Final instruction to Codex

Do not treat this as a request for a generic high-contrast theme or a collection of shadow tweaks. The design system defines the intended visual identity; the accessibility engine makes the minimum verified changes needed to maintain readability. Preserve the dynamic sky, navy aesthetic, yellow/cyan dashboard hierarchy, stable graph vocabulary and progressive disclosure. Retain Arial and the existing semantic typography architecture. Use 25% dashboard opacity as the primary aesthetic reference without changing saved preferences or defaults. Use the status and approval gate in section 15 to sequence the remaining work.
