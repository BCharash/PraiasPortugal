# Cloud geometry audit and PWA replay

## What the renderer uses

Standard builds the local procedural scene from the observer's forecast layer cover, forecast-derived cloud families, and a location seed. Live motion uses the forecast wind profile or the surface wind proxy. Standard can also draw a separate directional forecast plan if regional forecast points are available. The two historical tests share a recorded local forecast and aerosol baseline at 2026-12-30 16:20 UTC. They contain no regional directional forecast baseline.

Reconstructed retains the local scene. It changes the directional scene using pixels with a cloudy mask and a valid retrieved top. It uses raw grid coordinates, assumes a one-kilometre cloud depth, selects procedural sprite textures by height, and does not use cloud optical thickness to set geometry or opacity here. This path admits anchors 12–450 km away, within its bearing window, with a top above the horizon and a projected base/top midpoint of at most 25°. Satellite occupancy therefore cannot populate the under-12 km foreground or overhead geometry. A cloud near the observer can be visually low, so apparent horizon and ground distance are separate measurements.

When a directional forecast exists, the hybrid plan selects up to 22 satellite anchors and up to eight surviving forecast anchors. A selected satellite top can suppress an overlapping forecast candidate when its bearing, distance and vertical interval agree. Clear satellite pixels do not carve out local forecast clouds at merge time. They can influence retirement of unmatched anchors in the separate directional motion scene. Without a directional forecast the hybrid gets up to 30 satellite anchors. If usable satellite geometry is absent, the forecast paths remain available.

## Measured scenes

Headless Edge used the actual Cloudflare endpoint for the 31 December observation and the bundled historical recordings for the other rows. Motion was off for each paired comparison. Counts below describe the render plan and actual sprite draw order. Candidate counts are after geometric eligibility and angular-bin deduplication, before the representative sample limit.

| Observer and observation UTC | Candidates 12–<30 / 30–<80 / 80+ km | Satellite anchors selected in those bands | Satellite anchors with top ≤5° | Identical procedural draws in both modes | Satellite draws whose bounds overlap a later procedural draw |
|---|---:|---:|---:|---:|---:|
| Santa Rita Sul, 31 Dec 10:20 live | 96 / 14 / 0 | 22 / 0 / 0 | 16 / 22 | 19 | 0 / 22 |
| Santa Rita Sul, 30 Dec 16:20 | 156 / 193 / 16 | 18 / 12 / 0 | 13 / 30 | 25 | 0 / 30 |
| Santa Rita Sul, 27 Dec 11:00 | 68 / 314 / 101 | 21 / 9 / 0 | 13 / 30 | 25 | 10 / 30 |
| 39.13865° N, 9.37952° W, 30 Dec 16:20 | 176 / 184 / 18 | 17 / 13 / 0 | 13 / 30 | 23 | 0 / 30 |
| 39.13865° N, 9.37952° W, 27 Dec 11:00 | 83 / 288 / 102 | 22 / 8 / 0 | 14 / 30 | 23 | 3 / 30 |

The nearest eligible band retained 100 of 579 candidates (17.3%), against 42 of 993 (4.2%) at 30–<80 km and 0 of 237 at 80+ km. The sample cap favored nearby **eligible** geometry here. Geometry closer than 12 km was excluded before sample selection. Standard and Reconstructed retained the same 115 procedural draws across the five pairs, including 95 under 12 km. All 142 selected satellite anchors produced a visible sprite. In the live pair the same three directional forecast sprites remained, and no directional forecast candidate met the replacement test. The result was additive in all five pairs.

Later procedural draws overlapped 13 of 142 satellite sprite bounds across two archival comparisons and none in the sampled live comparison. This bounds potential occlusion in those scenes. Rectangular sprite bounds include transparent texels and cannot quantify opacity-weighted coverage. The complete retention of the procedural foreground is a separate effect from overlap and accounts for identical foreground geometry even in scenes with zero measured overlap.

Run `node tests/dashboard-location-browser.cjs <chromium-executable> --knmi-audit` to repeat the geometry measurement using the then-current live frame and both recordings. Developer Mode's research JSON also includes candidate geometry, selected anchors and source-labelled sprite draw order. The measurement adds no periodic diagnostics.

## Historical replay in build 2026-12-31.3

With the Atmospheric engine selected, open the dashboard Developer Mode panel and expand Satellite observations. Choose one of the two historical KNMI scenes or use Import recording. The two scene packages are about 157 kB and 96 kB. A package and its decoder load on selection. A local file is read in the browser, and a recording creates no ongoing refresh requests. Choose Off to return to the live observer and clock.

Replay uses the observer's matching recorded baseline if present and otherwise uses the first recorded observer, named in the replay banner. The current dashboard location preference is retained. The astronomy, forecast layer cover, aerosol conditions and satellite anchors follow the recording. Standard and Reconstructed share the same recorded clock and forecast, including the shared 30 December baseline in the 27 December comparison. Reconstructed adds the historical satellite geometry.

A single version 1 `praias-knmi-replay` JSON file contains `observedAtMs`, `encoding` (`praias-b5c173-planar-gzip-v1`), `grid` (the version 1 definition), `frameBase64` (the original gzip bytes), and `forecastBaseline` (version 1, with `forecastValidAtMs` and recorded `sites`). Each site needs coordinates, the four percentages `cloudCover`, `cloudCoverLow`, `cloudCoverMid` and `cloudCoverHigh` under `weather`, and can include `name`, `timeZone` and `aerosol`. The two bundled JSON files are directly importable examples.

The picker also accepts four files selected together: the version 1 KNMI replay manifest, its named definition JSON, its named gzip frame and the recorded forecast baseline JSON. Imports are bounded to 600 kB total and 400 kB of compressed frame data. Linked resources are resolved from the selected files only. Invalid or incomplete recordings return the sky to live operation.

Run `node tests/dashboard-location-browser.cjs <chromium-executable> --knmi-import` to exercise local file import and on-demand selection on the HTTPS app origin. Use `--knmi-replay` for repeated Standard/Reconstructed comparisons. The browser checks are separate from physical iPhone PWA review and production deployment approval.
