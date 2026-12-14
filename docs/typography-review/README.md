# Checkpoint 2 typography review

The captures use the production dashboard, fixed provider fixtures, a temporary Edge profile, and paused sky motion. Desktop and narrow captures use 1280 × 900 and 390 × 844 CSS pixels. The files capture the dashboard viewport after scrolling to the named area.

| View | Desktop before and after | Narrow before and after |
|---|---|---|
| Dashboard, 25% | [Before](before/1280-dashboard-25.png) · [After](after/1280-dashboard-25.png) | [Before](before/390-dashboard-25.png) · [After](after/390-dashboard-25.png) |
| Dashboard, 0% | [Before](before/1280-dashboard-0.png) · [After](after/1280-dashboard-0.png) | [Before](before/390-dashboard-0.png) · [After](after/390-dashboard-0.png) |
| UV gauge, 25% | [Before](before/1280-uv-25.png) · [After](after/1280-uv-25.png) | [Before](before/390-uv-25.png) · [After](after/390-uv-25.png) |
| Forecast, 85% | [Before](before/1280-graphs-85.png) · [After](after/1280-graphs-85.png) | [Before](before/390-graphs-85.png) · [After](after/390-graphs-85.png) |
| Precipitation, 85% | [Before](before/1280-precipitation-85.png) · [After](after/1280-precipitation-85.png) | [Before](before/390-precipitation-85.png) · [After](after/390-precipitation-85.png) |

[Before measurements](before/typography.json) · [After measurements](after/typography.json)

Set CHROME_BIN to an installed Edge or Chrome executable and run `python tests/sky-preview-check.py --typography-dir <output-directory>` from the repository root. Use the same browser build and viewport settings for comparison. The desktop graph captures can share the same viewport because scrolling is limited by the footer. The fixture provides rain and both UV markers. Marine values are unavailable at the fixture beach, so the marine typography comparison uses its rendered placeholder.

These captures are from desktop Edge, including the narrow viewport. Physical iPhone Safari, long translations and separate standard and simulated complete protanopia contrast measurements remain open. The UV screenshot shows the current value, endpoint labels, arc and both markers. It also shows weak separation of the blue value from the sky under this fixture.
