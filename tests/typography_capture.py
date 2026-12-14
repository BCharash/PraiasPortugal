"""Capture matching production-dashboard views with deterministic provider fixtures."""
import base64
import json


def capture_typography(client, wait_for, origin, bootstrap, directory):
    directory.mkdir(parents=True, exist_ok=True)
    settings = dict(language="en", temperatureUnit="celsius", skyEnabled=True,
                    skyAnimation=False, skyPanelOpacity=25, skyGraphOpacity=85)
    bootstrap = bootstrap.replace(
        "localStorage.removeItem('praiasDePortugalSettings');",
        f"localStorage.setItem('praiasDePortugalSettings', {json.dumps(json.dumps(settings))});")
    bootstrap = bootstrap.replace(
        "if(serviceProbe.followClock)",
        """payload.current.uv_index = 4;
        payload.daily.uv_index_max = payload.daily.time.map(() => 5);
        payload.daily.uv_index_clear_sky_max = payload.daily.time.map(() => 7);
        payload.hourly.precipitation_probability = payload.hourly.time.map(() => 65);
        payload.hourly.rain = payload.hourly.time.map(() => 1.2);
        if(serviceProbe.followClock)""")
    client.call("Page.addScriptToEvaluateOnNewDocument", {"source": bootstrap})
    client.call("Network.enable")
    client.call("Network.setBlockedURLs", {"urls": ["https://*"]})
    client.call("Page.navigate", {"url": origin + "/index.html?typography-capture"})
    wait_for(client, "typeof currentDashboardData !== 'undefined' && !!currentDashboardData?.weather && !currentDashboardData?.marinePending")
    wait_for(client, "!!document.body.style.getPropertyValue('--live-sky-gradient')")
    report = {"browser": client.call("Browser.getVersion"), "styles": []}

    def set_slider(control, value):
        client.evaluate(f"""(async () => {{
            const slider = document.getElementById({json.dumps(control)});
            slider.value = {value};
            slider.dispatchEvent(new Event('input'));
            slider.dispatchEvent(new Event('change'));
            await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
        }})()""")

    def screenshot(name, target):
        client.evaluate(f"""(async () => {{
            document.querySelector({json.dumps(target)}).scrollIntoView();
            await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
        }})()""")
        result = client.call("Page.captureScreenshot", {"format": "png"})
        (directory / f"{name}.png").write_bytes(base64.b64decode(result["data"]))

    for width, height in [(1280, 900), (390, 844)]:
        client.call("Emulation.setDeviceMetricsOverride",
                    {"width": width, "height": height, "deviceScaleFactor": 1, "mobile": False})
        sizes = client.evaluate("[+textSizeSlider.min, 16, 17, 18, 19.7, +textSizeSlider.max]")
        for size in sizes:
            set_slider("textSizeSlider", size)
            snapshot = client.evaluate("""(() => {
                const roles = {
                    beach: '#selectedBeachName',
                    label: '.environment-card-reading > :first-child',
                    primary: '[data-dashboard-pane="airTemperature"] .environment-card-primary .environment-card-value',
                    marine: '#seaCard .environment-card-primary .environment-card-value',
                    qualifier: '.environment-card-primary .environment-value-qualifier',
                    pressureGauge: '.pressure-gauge text',
                    uv: '#dashboardUVValue',
                    chartTitle: '.forecast-chart-card h3',
                    chartAxis: '.forecast-y-label',
                    chartTime: '.forecast-x-tick',
                    chartLegend: '.forecast-chart-legend',
                };
                const typography = selector => {
                    const node = document.querySelector(selector);
                    if (!node) return null;
                    const style = getComputedStyle(node);
                    return {size: style.fontSize, weight: style.fontWeight,
                        family: style.fontFamily, numerals: style.fontVariantNumeric};
                };
                return {preset: document.documentElement.getAttribute('data-text-size'),
                    root: getComputedStyle(document.documentElement).fontSize,
                    panelOpacity: getComputedStyle(document.body).getPropertyValue('--live-sky-panel-opacity').trim(),
                    graphOpacity: getComputedStyle(document.body).getPropertyValue('--live-sky-graph-opacity').trim(),
                    documentWidth: document.documentElement.scrollWidth,
                    roles: Object.fromEntries(Object.entries(roles).map(([role, selector]) =>
                        [role, typography(selector)]))};
            })()""")
            assert snapshot["preset"] is None and float(snapshot["root"][:-2]) == size, snapshot
            assert snapshot["documentWidth"] <= width, snapshot
            assert float(snapshot["panelOpacity"]) == .25 and float(snapshot["graphOpacity"]) == .85, snapshot
            report["styles"].append(dict(snapshot, viewport=width, slider=size))
        set_slider("textSizeSlider", 16)
        screenshot(f"{width}-dashboard-25", "#dashboardDataCards")
        screenshot(f"{width}-uv-25", "#uvPanel")
        screenshot(f"{width}-graphs-85", ".forecast-chart-card")
        screenshot(f"{width}-precipitation-85", "#rainChartHeading")
        set_slider("skyOpacitySlider", 0)
        screenshot(f"{width}-dashboard-0", "#dashboardDataCards")
        set_slider("skyOpacitySlider", 25)
    (directory / "typography.json").write_text(json.dumps(report, indent=2), encoding="utf-8")
