# File map

Use the [architecture](architecture.md) for responsibility boundaries and the [documentation index](README.md) for workstreams.

| Area | Runtime or maintenance entry points |
|---|---|
| Entry and preference state | `index.html`, `manifest.json`, `src/js/app.js`, `src/js/preferences.js` |
| Interface languages | `src/js/app.js` for the selector and translation lookup, `src/js/interfaceTranslations.js` for additional locale strings and date locale selection |
| Browse and selected beach | `src/js/data.js`, `src/js/browse.js`, `src/js/beachHeader.js`, `src/js/display.js` |
| Catalogue data and generation | `data/mainland-catalogue.json`, `data/areas.json`, `data/beaches.json`, `labs/catalogue/Build-PilotCatalogue.ps1`, `labs/catalogue/pilot-registry.json` |
| National catalogue preview | `index.html?catalogue=national`, `data/v098/discovery.json`, `labs/catalogue/Test-ProductionV098.ps1`, `labs/catalogue/build-production-v098.cjs`, `tests/catalogue-app-check.js` |
| Dashboard | `src/js/dashboard.js`, `conditions.js`, `dashboardCharts.js`, `dashboardPreferences.js`, `pressurePanel.js`, `alerts.js`, `lightning.js` under `src/js/` |
| Weather acquisition and display | `weatherService.js`, `weatherTime.js`, `weatherState.js`, `weatherRequests.js`, `weatherScheduler.js`, `dataManager.js`, `weatherFormatter.js`, `coastalConditions.js` under `src/js/` |
| Sea and tide | `marineService.js`, `marineFormatter.js`, `tideService.js`, `tideFormatter.js` under `src/js/`; isolated research in `labs/tides/` |
| Air quality | `src/js/airQualityService.js` |
| Shared Sky View clock | `src/js/environmentContext.js`, `src/js/celestialService.js` |
| Weather animation | `src/js/liveSky.js`, `src/js/skyBackground.js`, `src/css/live-sky.css`, `src/css/sky-background.css` |
| Celestial graphics and readings | `celestialFormatter.js`, `celestialPopover.js`, `sunDetails.js`, `moonDetails.js`, `planetDetails.js`, `planetTelescope.js`, `brightStarField.js`, `constellationLines.js` under `src/js/` |
| Bundled astronomy data | `src/vendor/astronomy-engine-2.1.19.min.js` and license, `data/astronomy/`, `assets/astronomy/planets/` |
| Composition | `src/css/conditions.css`, `src/css/dashboard.css` and page-specific styles loaded in `index.html` |
| Verification and diagnostics | `tests/`, `labs/`, `docs/inventory/` |

The [lab guide](../labs/README.md) gives launch and verification commands. The [catalogue lab](../labs/catalogue/README.md) documents reproducible builds and portable source snapshots.

