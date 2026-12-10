# Praias de Portugal — Barometric Pressure Panel
## Implemented behavior and design reference

### Scope
The collapsible pressure card uses the dashboard’s disclosure controls, unit preferences, and the Best Match hourly pressure series. The [6 December change record](archive/dashboard-checkpoints.md#dashboard-changes--6-december-2026) lists the implementation commits.

### Collapsed state (default)
- Left: compact monochrome semicircular gauge alongside two text lines, with five ticks and a needle at one of five discrete positions: −90°, −45°, 0°, +45°, +90° relative to vertical (very low through very high).
- Right, first line: current mean sea-level pressure and selected unit, without a label.
- Right, below: preceding three-hour tendency, using ↑, ↑↑, ↑↑↑, ↓, ↓↓, ↓↓↓ or ↔ (steady). Do not use a single right arrow for steady.
- Tap the summary to expand or collapse it. The corner chevron indicates the state, and the header stays visible when expanded.
- Gauge and arrows must remain legible without color; no red/green good/bad encoding. No animation required.

### Data and time semantics
Use Open-Meteo `pressure_msl` (hPa), not `surface_pressure`. Reuse the existing forecast request if it contains sufficient past and future hourly data; otherwise extend its coverage (e.g. past_days where supported). Historical model values are not necessarily observations. Never silently substitute surface pressure or fabricate missing values.

Use a common reference instant T for the header and histogram. Prefer the app's current weather reference time; if it is not on the hourly grid, linearly interpolate between valid bracketing hourly values. If the app already uses a nearest-hour reference, use that consistently and expose the actual reference time in details. Do not mix a current endpoint from one model/time with hourly endpoints from another without checking consistency. Compute elapsed hours using timestamps, not local clock arithmetic across DST. Fetch enough data to bracket T−12h through T+12h. No extrapolation across missing samples. These are implementation recommendations; inspect existing time handling first.

### Absolute pressure classification
Classify the unrounded canonical hPa value. Lower boundaries inclusive, upper boundaries exclusive.

| Category | hPa/mbar | Needle | Portuguese (PT-PT) |
|---|---|---|---|
| Very low | <990 | −90° | Muito baixa |
| Low | [990,1005) | −45° | Baixa |
| Normal | [1005,1020) | 0° | Normal |
| High | [1020,1030) | +45° | Alta |
| Very high | ≥1030 | +90° | Muito alta |

Converted boundaries (approximate, reference only):

| hPa/mbar | inHg | mmHg | kPa |
|---:|---:|---:|---:|
| 990 | 29.2347 | 742.56 | 99.0 |
| 1005 | 29.6776 | 753.81 | 100.5 |
| 1020 | 30.1206 | 765.06 | 102.0 |
| 1030 | 30.4159 | 772.56 | 103.0 |

### Three-hour tendency
Calculate raw signed delta = P(T) − P(T−3h). Retain raw precision for plotting and conversion. For classification only, round the absolute magnitude to one decimal hPa (nearest tenth, ties upward in magnitude; ensure symmetric treatment of positive and negative changes). Then:

| Rounded magnitude (hPa/3h) | Rising | Falling | Description |
|---|---|---|---|
| <1.0 | ↔ | ↔ | Steady / Estável |
| 1.0–3.5 | ↑ | ↓ | Rising / Subida; Falling / Descida |
| 3.6–6.0 | ↑↑ | ↓↓ | Rapid / Rápida |
| >6.0 | ↑↑↑ | ↓↓↓ | Very rapid / Muito rápida |

| Reference magnitude (hPa/mbar) | inHg | mmHg | kPa |
|---:|---:|---:|---:|
| 1.0 | 0.02953 | 0.75006 | 0.10 |
| 3.5 | 0.10335 | 2.62522 | 0.35 |
| 3.6 | 0.10631 | 2.70022 | 0.36 |
| 6.0 | 0.17718 | 4.50037 | 0.60 |
| 6.1 | 0.18013 | 4.57538 | 0.61 |

These are converted rounded-hPa thresholds, not independent classification rules. Raw transition magnitudes are 0.95, 3.55 and 6.05 hPa under the specified rounding rule. Do not classify rounded display units. Direction comes from the signed raw delta. Steady means small change, not necessarily zero. The absolute category and tendency are independent.

### Expanded state
Below the unchanged header, show a vertical diverging histogram covering eight successive non-overlapping three-hour intervals. Time runs downward. Labels sit at boundaries; bars are centered between boundaries. Left = falling, right = rising; zero axis shared by all bars. Mark Now with a horizontal divider. Distinguish forecast from past using opacity, pattern or other non-color-only treatment. Fixed scale ±8 hPa/3h across beaches; clip larger bars and indicate overflow, while preserving true values in details. Show a central marker for zero or visually tiny changes; distinguish missing data with a separate unavailable indicator. Do not replace small nonzero values with zero for plotting.

Example (hypothetical; all values hPa):

```text
          [gauge] 1024 hPa  ⌃
                  ↓↓
               −   │   +
−12h               │
                   │██ +2
 −9h               │
                   │█ +1
 −6h               │
              −2 ██│
 −3h               │
            −4 ████│
 Now ──────────────┼────────
           −5 █████│
 +3h               │
            −4 ████│
 +6h               │
               −1 █│
 +9h               │
                   │██ +2
+12h               │
          Δ hPa / 3h
```

For i=0..7, start=T−12h+i×3h; end=start+3h; delta=P(end)−P(start). The fourth bar must agree with the header tendency. The example pressure endpoints are 1027,1029,1030,1028,1024,1019,1015,1014,1016 hPa.

### Values and interaction
Show signed changes beside bars when space permits, with a shared unit and interval caption. On hover, keyboard focus, or tap, show the signed change and selected unit in a tooltip above the end of the bar. Accessible bar labels include the actual interval timestamps and the past or forecast status. Clicking or tapping elsewhere, pressing Escape, or collapsing the panel dismisses the tooltip. Activating a bar keeps the panel expanded. The summary remains keyboard operable.

### Unit conversions and precision
Canonical hPa internally; convert only for display. Reuse existing unit conversion utilities if accurate. Factors from hPa: mbar=1; inHg≈0.0295299831; mmHg≈0.750061683; kPa=0.1. Use locale-aware formatting, signed deltas, and suppress negative zero.

| Unit | Absolute decimals | Inline delta decimals | Example absolute / delta |
|---|---:|---:|---|
| hPa | 0 | 0 | 1024 / −4 |
| mbar | 0 | 0 | 1024 / −4 |
| mmHg | 0 | 0 | 768 / −3 |
| inHg | 2 | 2 | 30.24 / −0.12 |
| kPa | 1 | 2 | 102.4 / −0.40 |

Tooltip default: one additional decimal for deltas, with more precision if necessary to distinguish nonzero from zero. Do not change global unit formatting elsewhere unless explicitly required. Scale remains ±8 hPa internally (±0.23624 inHg, ±6.00049 mmHg, ±0.8 kPa). Switching units must not change gauge position, arrow count or bar geometry.

### Acceptance tests
- Absolute boundaries: test just below and exactly at 990,1005,1020,1030; verify all five needle positions.
- Tendency: test both signs at 0,0.94,0.95,1.0,3.54,3.55,3.6,6.0,6.04,6.05,6.1; expected magnitude classes respectively steady,steady,single,single,single,double,double,double,double,triple,triple. Test floating-point boundary handling.
- Example series above produces +2,+1,−2,−4,−5,−4,−1,+2; header 1024 hPa, high needle, ↓↓.
- Verify exact zero, small nonzero changes, missing endpoints, overflow in both directions, no misleading missing-as-steady behavior. If current pressure unavailable show unavailable gauge/value; if only prior endpoint unavailable show unavailable tendency independently.
- Verify chronological ordering and 3-hour elapsed intervals across DST, midnight and date boundaries; reference instant matches header.
- Verify narrow mobile layouts, desktop hover, keyboard focus, touch, chevron toggle, unit switching, locale formatting and no dependence on color. Check iPhone Safari and desktop browsers used by the app.
- Verify no unnecessary API calls, no regression to existing weather panels and graceful behavior with incomplete coverage.

### Status and limitations
The UI, 24-hour window, five absolute categories, tendency thresholds, fixed scale and precision rules are agreed product design choices, not universal meteorological standards. The three-hour tendency interval is meteorologically conventional. Absolute thresholds have not been validated against Portuguese coastal climatology. The specification above records the agreed design; implementation status is recorded below. No changes to unrelated panels are intended.


### Implementation checkpoint — 6 December 2026
- Implemented in `657dfd9`, with the compact gauge in `d80eb86` and the bar tooltip in `e0214e4`.
- `src/js/pressurePanel.js` renders the gauge, arrows, eight intervals and accessible interval details. Calculations and display conversions live in `weatherFormatter.js`.
- Header and interval endpoints all interpolate hourly `pressure_msl` at the weather reference instant. The existing request already supplies this field and five past days; no request changes or additional calls were needed.
- Pressure parses the provider ISO timeline using the response’s fixed UTC offset throughout, as specified by Open-Meteo, including across DST. Details format the resulting instants in Europe/Lisbon. Interpolation requires adjacent valid hourly endpoints and never extrapolates.
- Existing pressure/trend Settings switches remain effective. kPa was added to the pressure unit selector. Visibility now rounds to a whole number in its existing km/m display unit; underlying measurements are retained.
- `python3 tests/sky-preview-check.py --dashboard-only` checks pressure thresholds, example series, interpolation, missing data, DST, units, locales, disclosure/bar interactions, overflow and integer visibility alongside existing service/request/dashboard contracts. Fixtures run in Lisbon, Los Angeles and Tokyo host time zones.
- The original expanded panel was inspected at 320, 375 and 1280 pixels in Chrome emulation. Focused checks covered the later tooltip’s values, dismissal, and anchor. The final placement and touch behavior still need physical iPhone acceptance.

The 7 December Dashboard polish reduced the histogram bar gap. The signed, unit-aware tooltip still follows the selected bar. [7 December changes](archive/dashboard-checkpoints.md#dashboard)
