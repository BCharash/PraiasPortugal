# Sun and Moon meridian readouts

## Separate future lunitidal calculation

The [tide production plan](Tide_Production_Implementation_Plan.md) requires independent astronomy qualification and an explicit event/transit pairing convention before displaying a lunitidal interval. Existing upper/lower readout switching is not that pairing algorithm. Reference-port events must not silently use beach-local transit. The implemented meridian display remains unchanged.

Build 2026-12-05.41. Authorized separately from the tide/lunitidal research; that feature remains unimplemented.

The central Sun/Moon times now show each body's upper meridian passage while it is visible and lower passage while it is below the horizon. Each body switches independently at its own set/rise. During the below-horizon pass, retain that pass's lower crossing even after it has occurred, until the next rise. Include DD/MM when the crossing falls on a different civil date. Accessible labels identify upper/lower passage.

Find crossings of the existing models' hour angles rather than assuming a fixed twelve-hour delay or using greatest altitude as meridian passage. These remain model-derived times, rounded to minutes; the low-precision lunar ephemeris has not been upgraded or certified for high-accuracy tidal calculations.

Crossing candidates are cached by civil date and coordinates; upper/lower selection is reevaluated on render, so a warm cache cannot prevent the set/rise switch. Existing Sun/Moon paths, set/rise label rules and weather acquisition remain unchanged.

Changed: `celestialService.js`, `celestialFormatter.js`, build label in `index.html`, and the environment contract. The added checks exercise rendered upper/lower labels and dates over December and both DST-transition weekends, with meridian-root and type checks; the existing runner compares Lisbon, Los Angeles and Tokyo browser timezones. Physical iPhone visual acceptance remains necessary.

Validation passed: `python3 tests/sky-preview-check.py --dashboard-only`, `python3 tests/sky-preview-check.py --live-only` and `git diff --check`. These include shared environment/request contracts, 16 dashboard width/font layouts and live-sky lifecycle checks. No independent ephemeris accuracy certification is implied. Left uncommitted for user testing.
