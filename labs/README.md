# Labs and verification

Run local pages through Live Server from the repository root. The fixture and live previews are separate comparisons for the main app’s [current Sky View](../docs/Praias_de_Portugal_Astronomical_Sky_View.md).

## Lab entry points

| Lab | Use |
|---|---|
| [Fixture Sky View](sky-preview.html) | Compare fixed weather, cloud style, camera time, motion and opacity. The **Reported showers · 96/77/90/23** fixture reproduces the dense-cloud review case. |
| [Live Sky comparison](sky-live-preview.html) | Compare a selected beach with real weather. Freshness, cloud bands, condition, palette, time and effects are inspectable in Sky inputs. |
| [Catalogue lab](catalogue/README.md) | Build and validate the reviewed registry. Launch the standalone municipal or mainland pin review and keep its evidence separate from the production catalogue. |
| [Harmonic tide pilot](tides/harmonic-pilot.py) | Isolated calculation using the pinned subset and environment. [Measured results and reproducibility](../docs/archive/tide-research.md) |
| [Windows lightning probe](lightning-probe.ps1) | Local IPMA collector for the `/?dev` dashboard. [Setup and source states](../docs/Lightning_Integration_Plan.md) |

Preview loaders adapt the main document and replace its Live Sky controller with a preview-owned adapter. This prevents a second mounted sky. The fixture path has deterministic simulated weather. The live comparison consumes the same normalized model and freshness rules. [Weather contract](../docs/weather-service-contract.md)

## Local checks

Run these commands from the repository root with the browser dependencies of the corresponding test runner. Provider responses in deterministic browser checks are fixtures.

```sh
node tests/catalogue-app-check.js
node tests/celestial-details-check.js
python3 tests/sky-preview-check.py --service-only
python3 tests/sky-preview-check.py --requests-only
python3 tests/sky-preview-check.py --dashboard-only
python3 tests/sky-preview-check.py --live-only
python3 tests/sky-preview-check.py
```

Open [the environment contract](../tests/environment-context-contract.html) for the standalone clock and celestial checks. The browser runner exercises the same inputs in Lisbon, Los Angeles and Tokyo time zones. For catalogue PowerShell and tide environment instructions, follow the corresponding lab or evidence link above.

Use `--review-dir` to produce the fixed-scene gallery and measurements in a local directory. Desktop viewport emulation and archived Mac reviews are separate from physical iPhone/Safari acceptance. [Sky review evidence](../docs/archive/sky-review-evidence.md)
