# PraiasPortugal

PraiasPortugal is a web application that provides weather, marine conditions, tides, and beach information for beaches throughout Portugal.

## Documentation and current plan

The app's mainland catalogue contains 57 beaches, including the latest additions at São Jacinto, Vieira, Torreira and Cavacos. The catalogue handoff records the current decisions and where to resume. [Resume catalogue work](docs/Mainland_Catalogue_Expansion_and_Attributes.md#resume-here) · [Move to another computer](labs/catalogue/README.md#resume-on-another-computer) · [Beach discovery and tide plan](docs/Mainland_Beach_Discovery_and_Tide_Plan.md)

See the [documentation index](docs/README.md) for architecture, specialist plans, research, and verification records.

## Recent work

See [7 December 2026 changes](docs/Changes_2026-12-07.md), [6 December 2026 dashboard changes](docs/Changes_2026-12-06.md),
[4 December 2026 dashboard changes](docs/Changes_2026-12-04.md), and the
[lightning plan / Windows handoff](docs/Lightning_Integration_Plan.md).

## Live sky (development)

Open `index.html` with Live Server. Enable **Live sky** in Settings to apply the
selected beach's weather background. The same section provides animation, speed
and cloud style. The **Opacity** section contains the panel and graph controls.
Preferences are saved; the background persists across all views. The Lisbon
clock/sunrise/sunset fixes from the sky branch are retained.

See [main-app integration](docs/main-live-sky.md) for behaviour, focused checks and
remaining visual/device review. The old preview pages remain optional comparisons.

## Goals

- Fast
- Simple
- Mobile-friendly
- No frameworks
- Minimal dependencies
- Easy to maintain
- Publicly hosted using GitHub Pages

## Development Philosophy

Every commit should leave the application in a working state.

Features are added incrementally and tested before proceeding to the next feature.
