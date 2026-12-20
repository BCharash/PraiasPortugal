# Praias de Portugal — Beach filter logic improvement

## Codex handoff

Implementation status (20 December 2026): implemented with the final user
amendments. See [implementation report](Beach_Filter_and_Dashboard_Location_Implementation.md)
for enabled/disabled implications, regression evidence and saved-profile behaviour.
The instructions below remain the original specification; the report records
the final decisions, including no food-location explanatory message.

Implement a focused improvement to the existing `beachFilters.js` filter engine. Preserve the existing Include / Indifferent / Exclude controls, global Include unknowns / Confirmed only preference, translation system, catalogue scope, and saved filter profiles. Do not redesign the catalogue or UI. Inspect the current repository before editing; this specification is based on the supplied 353-line version of `beachFilters.js`.

## 1. Existing implementation

- `BEACH_FILTER_GROUPS` (lines 34–113) defines 43 conditions in seven display categories. Display categories are not logical groups.
- `readBeachFilterCondition` (125–135) resolves national fields, award years and fallback readers. Preserve national precedence, including unknown national values.
- `matchesBeachCondition` and `matchesBeachAttributeFilters` (137–165) currently evaluate individual conditions with AND, except water quality readers implement selection-dependent OR behavior.
- `unknownBeachFilterConditions`, `beachFilterUnknownText` and `renderBeachFilterSummary` (167–214) currently classify uncertainty per selected attribute, not per logical requirement.
- `initializeBeachAttributeFilters` (216–353) handles controls, visibility, profiles, reset and refresh of map/nearby results. Preserve these integrations.

## 2. Logical contract

All independent Include requirements and active inclusion groups are joined by AND. Within a designated OR group, at least one included member must be present. Indifferent members impose no requirement. Every Exclude is an independent veto: a confirmed present excluded attribute fails the search, even if an inclusion group succeeds. Exclusions never inherit OR inclusion semantics.

Use three-valued logic: T (present), F (absent), U (unknown). AND: any F => F; otherwise any U => U; otherwise T. OR: any T => T; otherwise any U => U; otherwise F. NOT: T=>F, F=>T, U=>U. Empty conjunction is T; do not evaluate empty OR groups. Apply the global certainty preference only after evaluating the complete expression: T = confirmed match; F = excluded; U = uncertain match if unknowns allowed, otherwise excluded. An irrelevant unknown in a satisfied OR group must not make the result uncertain.

## 3. Complete attribute mapping

Use existing IDs exactly. All rows marked AND are independent inclusion requirements. `nationalField(x)` creates ID `beachResolved-x`.

| Display category | Condition ID | Include logic |
|---|---|---|
| Bathing season | beachFilterPublishedSeason | AND |
| Bathing season | beachFilterSupervision | AND |
| Awards | beachFilterBlueFlag | AND |
| Awards | beachResolved-goldQuality | AND |
| Awards | beachResolved-zeroPollution | AND |
| Awards | beachResolved-accessibleBeachAward | AND |
| Water quality | beachFilterTransitional | AND |
| Water quality | beachFilterQualityExcellent | OR: waterQuality |
| Water quality | beachFilterQualityGood | OR: waterQuality |
| Water quality | beachFilterQualitySufficient | OR: waterQuality |
| Water quality | beachFilterQualityPoor | OR: waterQuality |
| Facilities | beachFilterToilets | AND |
| Facilities | beachFilterShowers | AND |
| Facilities | beachFilterParking | AND |
| Facilities | beachFilterAccessibleParking | AND |
| Facilities | beachFilterFirstAid | AND |
| Facilities | beachFilterBeachSupport | AND |
| Facilities | beachFilterBathingSupport | AND |
| Facilities | beachFilterAccessibleBeach | AND |
| Facilities | beachFilterAmphibiousChair | AND |
| Facilities | beachResolved-accessibleAccess | AND |
| Facilities | beachResolved-accessibleRamp | AND |
| Facilities | beachResolved-accessibleToilets | AND |
| Facilities | beachResolved-changingRooms | AND |
| Food | beachFilterRestaurant | OR: foodType |
| Food | beachFilterYearRoundRestaurant | AND |
| Food | beachFilterCafe | OR: foodType |
| Food | beachFilterSnackBar | OR: foodType |
| Food | beachFilterKiosk | OR: foodType |
| Food | beachFilterBeachsideFood | OR: foodLocation |
| Food | beachFilterNearbyFood | OR: foodLocation |
| Food | beachResolved-bar | OR: foodType |
| Food | beachResolved-barbecue | AND |
| Activities | beachFilterSurfSchool | AND |
| Activities | beachResolved-grassArea | AND |
| Activities | beachResolved-picnicArea | AND |
| Activities | beachResolved-playground | AND |
| Activities | beachResolved-waterSports | AND |
| Activities | beachResolved-outdoorSportsArea | AND |
| Activities | beachResolved-tables | AND |
| Naturism | beachFilterNaturism | OR: naturism |
| Naturism | beachNaturismOfficial | OR: naturism |
| Naturism | beachNaturismCustomary | OR: naturism |

General naturism includes official, customary and officialNearby in the supplied reader. All three selectable naturism attributes belong to the same OR group, explicitly including the general parent. Do not equate general naturism with the union of only the two selectable subtypes. Selecting general plus either subtype is valid and redundant for inclusion.

## 4. Implication rules

Represent these declaratively as directed child-to-parent edges. Confirm that the fields have compatible geographical scope, reporting period and definitions before enabling each edge. The user explicitly confirmed seasonal supervision implies a published bathing season; the remaining edges are proposed semantic relationships to validate against the repository.

| Child | Parent |
|---|---|
| beachFilterSupervision | beachFilterPublishedSeason |
| beachFilterAccessibleParking | beachFilterParking |
| beachResolved-accessibleToilets | beachFilterToilets |
| beachFilterYearRoundRestaurant | beachFilterRestaurant |
| beachNaturismOfficial | beachFilterNaturism |
| beachNaturismCustomary | beachFilterNaturism |

For each valid edge C=>P, infer P=T when C=T and P=U; infer C=F when P=F and C=U. Iterate to a fixed point; validate edge IDs and guard against cycles. Do not infer child presence from parent presence, or parent absence from child absence. Do not infer facts from user selections. Keep raw and derived evidence separate; do not write inferred facts into catalogue records. A logically derived value may satisfy confirmed-only filtering when its premise is confirmed and the relationship is validated.

If C=T and P=F, record an evidence conflict. Never silently overwrite either explicit value. Recommended conservative policy: if the conflict affects an active requirement, mark that requirement unresolved unless independent nonconflicting evidence establishes its outcome; do not count a conflict-dependent result as confirmed. Confirmed unrelated exclusion vetoes still apply. Surface diagnostics and make conflicts available for catalogue review; do not block unrelated searches. Do not treat notApplicable as an inference premise without checking its semantic scope, even though the current reader maps it to false for matching.

Do not infer accessibility from ramps, amphibious chairs, awards or parking without separately validated definitions. Do not infer facilities from awards, picnic areas, surf schools or other associations.

## 5. Reader refactor and evidence safeguards

Make each condition reader independent of `beachFilterModes`. Remove selection-dependent behavior from `matchesAnnualQuality` and `matchesNationalWaterQuality`; return evidence for the requested grade only. Preserve existing national multi-grade semantics: a known matching grade => T; no matching grade with unresolved grades => U; complete known nonmatching grades => F. Inspect schema for empty/missing grade arrays and treat lack of evidence as U rather than assuming absence. A beach may have multiple reported grades; do not assume mutual exclusivity across sampling locations or years. Excluding a grade still vetoes any confirmed occurrence.

Audit `hasFood`, naturism subtype readers, season/supervision readers and fallback expressions using `||`. Current readers often return undefined for nonmatches. Preserve unknown when records are incomplete; return F only when authoritative evidence or a complete enumeration supports absence. Do not globally convert undefined to false. Preserve explicit false values in fallback resolution according to source precedence. For naturism, only infer subtype absence from a different status if the actual schema establishes that statuses are exhaustive and mutually exclusive for the same beach and period. Preserve national field precedence and award-year validity. Do not manufacture evidence from display labels or filter choices.

## 6. Evaluation architecture

Suggested design (names may be adapted to repository conventions):

1. Add `includeGroup` and `implies` metadata to existing definitions or a validated companion registry.
2. Read raw evidence for all relevant conditions, including indifferent implication premises. Resolve implications and track provenance/conflicts.
3. Build an expression from the active profile: individual NOT requirements for exclusions, OR clauses for selected members of each group, individual AND requirements for remaining inclusions.
4. Evaluate using three-valued logic. Return a shared result object containing logical outcome, final match, certainty, unresolved requirement IDs/groups, and relevant diagnostics.
5. Have `matchesBeachAttributeFilters`, `unknownBeachFilterConditions`, `beachFilterUnknownText` and summary counts consume that same result. Preserve their public interfaces where needed. Report only unresolved requirements contributing to uncertainty, not unknown alternatives in satisfied groups.
6. Preserve physical beach versus parent-only counting and existing scope behavior. Keep map, nearby and other search consumers consistent; inspect all call sites rather than changing search scope policy.

Example: Include Restaurant, Café and Parking; Exclude Bar and Kiosk => `(Restaurant OR Café) AND Parking AND NOT Bar AND NOT Kiosk`.

## 7. Contradictory selections

Detect structural contradictions before catalogue matching. An included independent requirement is impossible if its presence (including transitive implied parents) conflicts with an excluded attribute. An OR group is impossible only if every selected alternative is incompatible with exclusions. Do not warn merely because one alternative is impossible. Do not confuse zero catalogue matches with a logical contradiction. Do not assume water grades are mutually exclusive across multiple observations.

Examples: Include supervision + exclude published season => contradiction. Include official OR customary naturism + exclude general naturism => contradiction. Include general OR official naturism + exclude official => not inherently contradictory (other naturism types may qualify). Include year-round restaurant + exclude restaurant => contradiction, even if café is also included. Display a concise translated warning; retain selections so the user can correct them. No automatic clearing.

## 8. UI, profiles and scope boundaries

Keep existing three-state controls and global certainty controls. Add short translated explanatory notes for designated OR groups if feasible without redesign; no AND/OR selector. Preserve existing IDs, translation keys, reset behavior and profile serialization (`modes`, `confirmedOnly`). Existing saved selections remain intact, but their meaning changes for the new OR groups; explicitly document this behavior and do not silently rewrite profiles. Water quality already uses OR. Preserve nationalOnly visibility and existing availability rules; verify that rendering does not accidentally depend on active selections after reader refactor.

Food location/type correlation is a separate unresolved semantic decision: current filters operate at beach level. A nearby restaurant plus a beachside kiosk can satisfy Restaurant AND Beachside food. Do not silently introduce same-establishment matching in this patch; national resolved fields may not support it. Document the limitation and report whether repository data could support a future venue-level implementation. Do not add a general Food available attribute, change catalogue schema, alter awards logic, or add user-configurable group logic in this patch.

## 9. Regression tests / acceptance criteria

Use repository test conventions. Prefer pure evaluator unit tests with synthetic evidence plus integration tests using existing catalogue fixtures. Test both certainty modes where relevant.

| Scenario | Expected |
|---|---|
| No active filters | All scoped beaches; existing counts preserved |
| Include toilets and parking; one absent | Excluded |
| Include excellent and good; only good confirmed | Confirmed match |
| Include excellent and good; excellent T, good U | Confirmed match; no unknown label for good |
| OR group all F | Excluded in both certainty modes |
| OR group F/U | Uncertain if allowed; excluded in strict mode |
| Include restaurant/café; restaurant T, café U; parking T | Confirmed match |
| Same example; parking F | Excluded regardless of café |
| Exclude bar and kiosk; either T | Excluded in both modes |
| Exclude bar; bar U | Uncertain if allowed; excluded in strict mode |
| Include supervision and season; supervision T, season U | Confirmed match via implication |
| Exclude accessible parking; parking F, accessible parking U | Confirmed match via validated reverse absence inference |
| Accessible parking F, parking U | Parking remains U |
| Accessible parking T, parking F | Evidence conflict; no silent overwrite |
| Include supervision, exclude season | Structural contradiction |
| Include official and customary; official T, customary U | Confirmed match |
| Include all three naturism attributes; officialNearby status | Confirmed match via general naturism |
| Include official and customary only; officialNearby | No confirmed match; F or U according to verified status semantics |
| Include general naturism, exclude official | Can match other types; unknown official status remains unresolved |
| Include official and customary, exclude general | Structural contradiction |
| Include general and official, exclude official (synthetic expression test only) | Remaining general alternative is not inherently impossible; actual UI allows only one mode per ID |
| Include year-round restaurant; exclude restaurant | Structural contradiction |
| Exclude poor; national grades include poor and excellent | Excluded |
| Missing national field with legacy positive fallback | Preserve national unknown precedence |
| Expired award evidence | Preserve existing year handling |
| Saved profile load/reset/reload | Selections and certainty preserved; new documented semantics |
| Filter change | Summary, unknown labels, nearby results and map agree |
| National parent/section records | Existing physical counts and parent-only handling preserved |

Additionally test all 43 IDs are mapped exactly once, group membership is valid, implication graph references valid IDs, all modes are selection-independent at evidence-read time, and legacy versus national catalogue behavior remains supported. Verify translations and mobile layout if notes/warnings are added. Run existing regression suite and report any failures rather than masking them.

## 10. Delivery and resource limits

Keep changes narrowly scoped to filter logic, necessary UI text and tests. Inspect current files first; avoid unrelated refactors, external research, new dependencies or catalogue edits. Reuse existing helpers and test infrastructure. If schema inspection invalidates a proposed implication, leave that edge disabled and explain why rather than guessing. If an existing implementation has changed since the supplied snapshot, reconcile the specification with actual code and report deviations.

Return a concise implementation report: files changed, final group and implication registry, unresolved schema/evidence issues, tests run and results, saved-profile behavior, and any manual verification required. Do not deploy or perform unrelated catalogue migration work as part of this task.
