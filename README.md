# PraiasPortugal

PraiasPortugal is a web application that provides weather, marine conditions, tides, and beach information for beaches throughout Portugal.

## Documentation and current plan

The [mainland beach discovery and tide plan](docs/Mainland_Beach_Discovery_and_Tide_Plan.md) covers the catalogue audit, durable beach IDs, finder modes, attribute filters, and mainland harmonic-tide qualification. Resume at [checkpoint 2C](docs/Mainland_Beach_Discovery_and_Tide_Plan.md#resume-at-checkpoint-2c) for the catalogue maintenance and change report.

See the [documentation index](docs/README.md) for architecture, specialist plans, research, and verification records.

## Recent work

See [6 December 2026 dashboard changes](docs/Changes_2026-12-06.md),
[4 December 2026 dashboard changes](docs/Changes_2026-12-04.md), and the
[lightning plan / Windows handoff](docs/Lightning_Integration_Plan.md).

## Live sky (development)

Open `index.html` with Live Server. On Dashboard, check **Live sky** to enable the
selected beach's weather background. Uncheck to restore the original appearance.
Settings → Live sky provides animation, speed, panel opacity and cloud style.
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
