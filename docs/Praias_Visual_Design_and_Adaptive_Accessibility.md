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

## 15. Incremental implementation checkpoints

1. **Audit only:** inventory CSS and JavaScript, typography roles and slider/preset relationship, sky/compositing, existing contrast variables, panel layouts, graph palette, SVG/canvas, controls and settings. Present architecture, files affected, risks and test plan. Stop for approval.
2. **Typography consolidation:** retain Arial; consolidate semantic sizes, weights and numerical formatting. Verify settings and responsive exceptions.
3. **Panel geometry:** standardize spacing, alignment, borders and equal-height tile behavior; preserve expansion. Obtain visual approval at 25% opacity before continuing.
4. **Icons and controls:** standardize chevrons, functional icons, control appearance and accessible states without changing behavior.
5. **Mathematical foundation:** independently validate color math and protanopia simulation; no broad adaptive visual changes yet.
6. **Background resolution:** integrate existing sky/contrast mechanisms, validate compositing and conservative fallback across opacity range.
7. **Representative lab panels:** test air temperature, wind, marine single-value tile and UV gauge; compare minimal enhancements. Obtain visual approval before rollout.
8. **Dashboard rollout:** consolidate old shadow/contrast rules; verify text and functional icons throughout dashboard.
9. **Scientific graphs:** preserve series palette, axes and independent opacity; validate plot backing, legends and visual hierarchy. Obtain visual approval before continuing.
10. **Remaining surfaces:** celestial graphics, gauges, menus, tooltips, maps, radar and other pages; preserve scientific meaning and accessible alternatives.
11. **Diagnostics and regression:** comprehensive test matrix, mobile performance, offline operation, before/after screenshots, unresolved issues and rollback strategy. Propose any new user-facing settings separately for approval.

At each checkpoint report changed files, tests run and results, limitations, decisions needing approval and next step. Avoid unrelated refactors. Do not change font family, production defaults, palette semantics or scientific calculations without approval. New themes, palette replacement, scientific graphic redesign and additional user-facing sliders are out of scope. Use the existing repository workflow and isolate experiments from production until validated.

## 16. References

- WCAG 2.2: https://www.w3.org/TR/WCAG22/
- Contrast minimum: https://www.w3.org/WAI/WCAG22/Understanding/contrast-minimum.html
- Enhanced contrast: https://www.w3.org/WAI/WCAG22/Understanding/contrast-enhanced.html
- Non-text contrast: https://www.w3.org/WAI/WCAG22/Understanding/non-text-contrast.html
- Use of color: https://www.w3.org/WAI/WCAG22/Understanding/use-of-color.html
- Machado, Oliveira and Fernandes (2009), A Physiologically-based Model for Simulation of Color Vision Deficiency: https://www.inf.ufrgs.br/~oliveira/pubs_files/CVD_Simulation/CVD_Simulation.html

## Final instruction to Codex

Do not treat this as a request for a generic high-contrast theme or a collection of shadow tweaks. The design system defines the intended visual identity; the accessibility engine makes the minimum verified changes needed to maintain readability. Preserve the dynamic sky, navy aesthetic, yellow/cyan dashboard hierarchy, stable graph vocabulary and progressive disclosure. Retain Arial and the existing semantic typography architecture. Use 25% dashboard opacity as the primary aesthetic reference without changing saved preferences or defaults. Start with checkpoint 1 and present the audit for review before substantial implementation.
