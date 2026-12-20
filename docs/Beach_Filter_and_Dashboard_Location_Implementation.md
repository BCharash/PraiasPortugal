# Beach filters and saved dashboard location

Implemented 20 December 2026 against the current repository and the user's final
filter instructions. No catalogue records, dependencies or deployment changed.

## Files changed

- `src/js/beachFilters.js`: declarative groups/implications, validated registry,
  pure evidence resolution, contradiction detection and shared matching/certainty.
- `src/js/dashboardLocation.js`: persisted dashboard origins, validation, GPS
  restoration, local place-name precedence and stale-response protection.
- `src/js/display.js`: save a location when it becomes the dashboard origin.
- `src/js/app.js`: startup restoration/options, translated startup location label,
  and safe settings/language rendering while GPS is active.
- `src/js/interfaceTranslations.js`, `index.html`: certainty note, contradiction
  warning and startup wording in all eight supported languages. No food-location
  or GPS explanatory text was added.
- `tests/beach-filter-logic-check.cjs`, `tests/dashboard-location-browser.cjs`:
  new evaluator, catalogue comparison and real Chromium regression checks.
- `tests/dashboard-location-check.cjs`, `tests/catalogue-app-check.js`: storage,
  locality, stale-response and startup-choice coverage; export the existing
  catalogue fixture for reuse without running its suite when imported.
- This report, `Dashboard_GPS.md`, `application-navigation.md` and the original filter specification: final
  behaviour, verification and implementation status.

## Filter semantics

Inclusion groups are automatic OR clauses:

| Group | Included alternatives |
|---|---|
| Water quality | Excellent, good, sufficient, poor |
| Food type | Restaurant, café, snack bar, kiosk, bar |
| Food location | Beachside, nearby |
| Naturism | General, official, customary |

Independent inclusions and active groups combine with AND. Year-round restaurant
and barbecue remain independent requirements. Every exclusion is an independent
NOT requirement. Unknown exclusions remain uncertain matches in permissive mode;
confirmed-only mode rejects them. Contradictions reject all results in both modes,
with a translated warning and no automatic change to selections.

All 43 IDs, existing display categories, three-state controls, visibility rules,
scope handling, reset/listeners and profile structure (`modes`, `confirmedOnly`)
are retained. Profiles need no migration and keep their selections, but matching
changes intentionally for the new OR groups and validated implications.

## Implication validation

| Relationship | Status | Repository basis / limitation |
|---|---|---|
| Seasonal supervision → published bathing season | Enabled | User-confirmed relationship. The legacy builder records seasonal supervision from the annual annex; its reader suppresses supervision limited to a separately named section. The national reader retains the current record's resolved supervision and season. No facts are copied between beach identities. |
| Accessible parking → parking | Disabled | The legacy builder has a separate accessible-parking field and shares its parking source list, but general parking can have a separate year (including a 2024 record). National discovery retains only resolved states, omitting the provenance needed to reconcile those fields across the supported catalogue paths. A global implication would assume compatible geographical and temporal scope. |
| Accessible toilets → toilets | Disabled | National supplemental accessibility evidence can be from a named location and a different year; for example the inland details contain 2025 location evidence while discovery uses attributeYear 2026 and state-only fields. The evaluator cannot validate compatibility with the independently resolved toilets field from discovery alone. |
| Year-round restaurant → restaurant | Enabled | The year-round reader requires the very same visitor venue to have `type: restaurant` and `season: yearRound`. It establishes restaurant presence within that same beach's visitor inventory; it does not correlate separate food filters to a venue. Explicit contradictory national restaurant evidence remains a conflict. |
| Official naturism → general naturism | Enabled | Both readers use the same visitor status, `official`. |
| Customary naturism → general naturism | Enabled | Both readers use the same visitor status, `customary`. General naturism also retains `officialNearby`; that status does not establish either selectable subtype. |

Disabled edges remain in the validated registry for review but perform no
inference or structural contradiction detection. No accessibility, award, ramp,
amphibious-chair or other relationships were added. Enabling the two facility
edges requires a separate scope/period review or sufficient runtime provenance.

## Evidence and conflict handling

- Water-quality readers now inspect only the requested grade, independently of
  selections. Empty/missing lists and unrecognised unresolved grades are unknown;
  any confirmed matching grade wins, including alongside unresolved grades.
  Multiple grades remain supported; excluding poor vetoes poor plus excellent.
- Parking, beach accessibility and amphibious-chair fallbacks use nullish
  precedence, preserving explicit false values. National resolved fields still
  take precedence even when unknown, with existing award-year checks intact.
- Food lists remain partial inventories. Nonmatches do not establish absence.
  Missing food location stays unknown; beachside and nearby are never inferred
  from each other's absence. Food requirements remain independent at beach level.
- Naturism nonmatches remain unknown because the reader does not establish a
  complete, exclusive enumeration of negative subtype evidence.
- `notApplicable` retains its existing false matching value but cannot be used
  as an implication premise. Existing resolved evidence conflicts are treated as
  conflicted unknowns as well as conflicts discovered through enabled edges.

The resolver reads raw evidence before deriving values. Incompatible confirmed
presence/absence along a validated implication path marks the path's attributes
conflicted. It then derives values only through nonconflicting premises and
tracks independent supporting raw IDs. It never writes into catalogue records.
This prevents stale derived facts from surviving a conflicted premise while
retaining independently supported values. Edges and conflict traversal are
ordered deterministically; the registry rejects unknown IDs, duplicate membership
and implication cycles.

`evaluateBeachAttributeFilters(beach)` exposes raw evidence, effective values,
provenance, conflict IDs, diagnostic paths, contradiction IDs, logical outcome,
match, certainty and contributing unresolved requirements. No diagnostic logging
was added. Filtering, summary counts and unknown labels use the same evaluator.
A positive alternative resolves an OR clause without an unknown label for its
other alternatives. Summary evaluation reuses each result; filter refreshes also
share a bounded batch cache with map/nearby results and change listeners. There
is no cross-refresh cache to become stale when catalogue evidence loads.

## Dashboard location

The default startup choice is **Last dashboard location** (`startupBeach: last`),
which restores either the saved beach or the last saved GPS coordinates/name/time
zone. **Last selected beach** (`lastBeach`) and existing explicit beach choices
are also available. Existing specific startup beaches retain precedence. Saved
legacy beach IDs resolve through the existing catalogue migration map; unavailable
origin IDs fall back to the existing selected-beach restoration path.

Opening Beaches preserves the existing behaviour: cancel GPS work and restore
the already selected beach without requiring a selection change. It also saves
that beach as the new dashboard origin. Startup page Beaches has the same effect.

GPS restoration never requests a fresh device fix. Forecast acquisition proceeds
normally, marine eligibility is recalculated locally, and a saved resolved name
avoids another reverse-geocoding request. A new GPS press obtains a fresh fix.
Only origin information is persisted; forecasts and coastline eligibility are not.
Invalid coordinates, versions, time zones or storage data are ignored, and origin
storage failures do not interrupt the active dashboard. Isolated national preview
uses a separate key.

The display prefers neighbourhood, quarter, suburb, city district, hamlet,
village, town, city, municipality, county, state and country, in that order. The
single most local available name is displayed, with coordinates as the silent
fallback. There is no appended city or explanatory text. Actual local-name
coverage remains dependent on the existing reverse-geocoding source.

Changing startup settings/language while GPS is active now renders the selected
catalogue beach's visitor details, rather than passing a GPS point to readers
that require beach-only fields. GPS without a selected beach also keeps its
dashboard name when translations are applied.

## Verification

Passed with the available Node runtime and Chromium, using mocked providers:

- `node tests/beach-filter-logic-check.cjs --compare`: 84 truth-table combinations;
  all four groups and 43 readers; enabled/disabled implications; contradictions;
  direct/transitive conflicts and independent support; order independence;
  not-applicable inference safeguards; water quality; false preservation;
  incomplete food/naturism evidence; reset and translation coverage.
- `node tests/dashboard-location-check.cjs`: existing GPS/coastline behaviour plus
  local-name precedence, origin persistence/validation, no permission request on
  restoration, unavailable storage, invalid fixes and late name/coast responses.
- `node tests/catalogue-app-check.js`: existing catalogue migration, national and
  legacy rendering, saved profiles, reset, scope, physical/parent counts, nearby
  results, map integration and marine request isolation.
- `node tests/dashboard-location-browser.cjs <chromium-executable> --contracts`:
  actual reload/navigation, last GPS/last beach/specific startup choices, Beaches
  restoration without reselecting, saved names without repeated lookup, startup
  page precedence, narrow viewport warning/reset and all eight languages. No
  uncaught browser exceptions. The existing weather service, weather requests,
  environment context and atmospheric state contract pages also passed.
- Existing coastline, contrast-math and celestial-details Node checks passed.
- `git diff --check` passed.

Before/after membership against the checked-out HEAD baseline:

| Profile and certainty | Legacy before → after | National before → after |
|---|---:|---:|
| No filters, either certainty | 173 → 173 | 963 → 963 |
| Excellent or good, permissive | 168 → 168 | 929 → 929 |
| Excellent or good, confirmed only | 155 → 155 | 720 → 720 |
| Restaurant or café, confirmed only | 0 → 27 | 0 → 26 |
| Beachside or nearby food, confirmed only | 0 → 29 | 0 → 29 |
| Official or customary naturism, confirmed only | 0 → 6 | 0 → 11 |
| Supervision included, season excluded, permissive | 11 → 0 | 197 → 0 |
| Exclude bar, permissive | 173 → 173 | 958 → 958 |

These are record-membership comparisons including national parent records;
physical-beach and parent-only UI counts retain their separate existing rules.
The added confirmed matches reflect intended OR semantics. The removed uncertain
matches reflect contradictory selections. Tested no-filter, water-quality and
bar-exclusion memberships are unchanged. Existing profile/count integration
assertions continue to pass without altering filter expectations.

## Remaining limits and deviations

The two facility implications are intentionally disabled for the evidence reasons
above, as permitted by the specification. Otherwise the final filter contract is
implemented without a UI redesign, new filter setting or profile migration.
No optional OR-group explanatory notes were added. The required certainty note
and contradiction warning are present; food-location explanations are absent.

Partial food lists, missing establishment locations, unknown naturism subtypes,
and the lack of same-establishment food matching remain catalogue limitations.
Real geocoder coverage and device permission prompts were not tested against
live services. Chromium checks do not replace physical iPhone/Safari acceptance.
The existing public geocoder integration's application-wide traffic policy is
unchanged; no new provider or continuous location tracking was introduced.
