"""Exercise foreground selection through the real Live Sky controller."""
import base64
import json
import pathlib
import runpy


def check_production_foreground(client, wait_for, origin, bootstrap, directory):
    fixture = runpy.run_path(str(pathlib.Path(__file__).with_name("foreground-contrast-lab.py")))
    fixture["install_foreground_fixture"](client, wait_for, origin, bootstrap)
    directory.mkdir(parents=True, exist_ok=True)
    report = {"browser": client.call("Browser.getVersion"), "cases": []}

    def viewport(width, height):
        client.call("Emulation.setDeviceMetricsOverride",
                    {"width": width, "height": height, "deviceScaleFactor": 1, "mobile": False})

    def scene(key, opacity=25, font=16, motion=False):
        client.evaluate(f"contrastLab.scene({json.dumps(key)}, {opacity}, {font}, {str(motion).lower()})")
        wait_for(client, "document.getElementById('dashboardUVValue').dataset.skyForeground === 'text'")

    def snapshot():
        return client.evaluate("""(()=>{
            const status=contrastLab.status();
            const style=id=>getComputedStyle(document.getElementById(id));
            const paints=Object.fromEntries(['dashboardAirTempValue','dashboardUVValue',
                'dashboardAirReading','dashboardWind','dashboardSeaTemp','dashboardSurf'].map(id =>
                [id, style(id).webkitTextFillColor]));
            return {paints, ...status, font:style('dashboardAirReading').fontFamily,
                noGaugeHalos:['dashboardAirTempValue','dashboardUVValue','dashboardAirTempUnit','dashboardUVUnit']
                    .every(id=>style(id).textShadow==='none'),
                unitsMatch:style('dashboardAirTempUnit').webkitTextFillColor===paints.dashboardAirTempValue &&
                    style('dashboardUVUnit').webkitTextFillColor===paints.dashboardUVValue,
                aqiMatch:!document.getElementById('dashboardAqiCategory').hidden &&
                    style('dashboardAqiCategory').webkitTextFillColor===style('dashboardAqiNumber').webkitTextFillColor,
                pressureInk:style('pressureNeedle').stroke,
                pressureFill:getComputedStyle(document.querySelector('#pressureGauge circle')).fill,
                cloudBorder:style('cloudSunCard').borderTop,
                tileBorder:getComputedStyle(document.querySelector('.dashboard-data-card')).borderTop,
                viewport:innerWidth, documentWidth:document.documentElement.scrollWidth};
        })()""")

    rendered_navy = client.evaluate("""(() => {
        const sample = document.createElement('span');
        sample.style.color = skyTrialInk('#020c1d');
        return sample.style.color;
    })()""")

    for width, height in ((1100, 1320), (390, 1600), (320, 1500)):
        viewport(width, height)
        for font in (16, 24):
            for opacity in (0, 25, 45, 100):
                scene("overcast", opacity, font)
                current = snapshot()
                assert all(color == "rgba(0, 0, 0, 0)" for color in current["gauges"]), current
                assert len(current["tiles"]) == 8 and float(current["graphOpacity"]) == .85, current
                for color in current["tiles"]:
                    alpha = float(color[5:-1].split(",")[-1]) if color.startswith("rgba(") else 1
                    assert abs(alpha - opacity / 100) < .005, (opacity, current)
                assert current["font"].startswith("Arial") and current["noGaugeHalos"] and current["unitsMatch"], current
                assert current["pressureInk"] == current["pressureFill"] and current["aqiMatch"], current
                assert current["cloudBorder"] == current["tileBorder"] and current["cloudBorder"].startswith("1px solid"), current
                assert current["documentWidth"] <= width, current
                for id in ("dashboardAirTempValue", "dashboardUVValue"):
                    assert current["paints"][id] == rendered_navy, current
                report["cases"].append(dict(current, fontSize=font, panelOpacity=opacity))
        if width == 320:
            continue
        scene("overcast")
        if width == 1100:
            reference = snapshot()["paints"]
            assert reference["dashboardAirReading"] == reference["dashboardWind"] == "rgb(0, 0, 0)", reference
            assert reference["dashboardSeaTemp"] == reference["dashboardSurf"] == rendered_navy, reference
            assert snapshot()["pressureInk"] in ("rgb(0, 0, 0)", rendered_navy)
        capture = client.call("Page.captureScreenshot", {"format": "webp", "quality": 85})
        (directory / f"overcast-{width}.webp").write_bytes(base64.b64decode(capture["data"]))

    viewport(1100, 1320)
    scene("overcast")
    client.evaluate("""(()=>{
        const start=Date.parse('2026-11-07T00:00Z');
        const time=Array.from({length:25}, (_, i)=>new Date(start+i*3600000).toISOString().slice(0,16));
        updateDashboardPressure({conditionTimeMs: start+12*3600000, utcOffsetSeconds:0,
            hourly:{time, pressure_msl:time.map((_, i)=>1025+Math.max(0,i-3)/2)}});
        document.getElementById('pressureCard').open=true;
    })()""")
    wait_for(client, """!document.getElementById('pressureNeedle').hidden &&
        !!document.getElementById('pressureGauge').style.getPropertyValue('--sky-foreground-ink')""")
    assert snapshot()["pressureInk"] == snapshot()["pressureFill"]
    assert client.evaluate("""(()=>{
        const histogram=document.getElementById('pressureHistogram');
        const bars=[...histogram.querySelectorAll('.pressure-bar-fill:not(.pressure-tiny)')];
        return bars.some(bar=>bar.closest('.pressure-forecast')) &&
            bars.some(bar=>!bar.closest('.pressure-forecast')) &&
            bars.every(bar=>{
                const style=getComputedStyle(bar);
                return style.outlineWidth==='1px' && style.outlineStyle==='solid' &&
                    style.outlineColor==='rgb(7, 27, 51)' && style.outlineOffset==='-1px';
            }) && getComputedStyle(histogram.querySelector('.pressure-tiny')).outlineStyle==='none';
    })()""")
    client.evaluate("document.getElementById('pressureCard').open=false")
    for opacity in (0, 60, 85):
        client.evaluate(f"""(() => {{
            const slider = document.getElementById('skyGraphOpacitySlider');
            slider.value = {opacity};
            slider.dispatchEvent(new Event('input'));
        }})()""")
        wait_for(client, f"Number(document.body.style.getPropertyValue('--live-sky-graph-opacity')) === {opacity / 100}")
        assert all(color == "rgba(27, 39, 71, 0.25)" for color in snapshot()["tiles"])
    assert client.evaluate("!!document.querySelector('#airChartPlot svg path[data-series]')")
    # A prior passing ink may persist during transitions. Reloading the sky
    # controller starts a fresh comparison with the laboratory's reference state.
    client.evaluate("""(async()=>{
        liveSkyToggle.click();
        liveSkyToggle.click();
        await contrastLab.scene('clear',25,16);
    })()""")
    clear = snapshot()
    assert clear["paints"]["dashboardUVValue"] == rendered_navy, clear
    scene("overcast", motion=True)
    before = snapshot()
    client.evaluate("""new Promise(resolve=>setTimeout(resolve,300))""")
    after = snapshot()
    assert before["paints"] == after["paints"], (before, after)
    scene("sunset")
    sunset = snapshot()
    assert all(sunset["paints"][id] == "rgb(255, 255, 255)" for id in
               ("dashboardAirTempValue", "dashboardUVValue", "dashboardAirReading", "dashboardSeaTemp")), sunset
    report["scenes"] = {"clear": clear, "overcast": after, "sunset": sunset}
    scene("overcast")
    gauge = client.evaluate("""(()=>{
        const original=contrastLab.gaugeDetails();
        const values=[document.getElementById('dashboardAirTempValue'),document.getElementById('dashboardUVValue')];
        const inks=values.map(value=>value.style.getPropertyValue('--sky-foreground-ink'));
        values.forEach(value=>value.style.removeProperty('--sky-foreground-ink'));
        const withoutInk=contrastLab.gaugeDetails();
        values.forEach((value,i)=>value.style.setProperty('--sky-foreground-ink',inks[i]));
        return JSON.stringify(original)===JSON.stringify(withoutInk);
    })()""")
    assert gauge, "Gauge geometry, arcs, markers or non-numerical labels changed"
    client.evaluate("""(()=>{
        const pane=document.querySelector('[data-dashboard-pane="airTemperature"]');
        pane.open=true;
        const row=document.createElement('div');
        row.className='environment-card-reading';
        const label=document.createElement('span');
        label.dataset.i18n='feelsLikeLabel';
        label.textContent='Fixture label';
        const value=document.createElement('span');
        value.className='environment-card-value';
        value.id='fixtureGeneratedReading';
        value.textContent='20 °C';
        row.append(label,value);
        pane.querySelector('.pane-details').append(row);
    })()""")
    wait_for(client, """document.getElementById('fixtureGeneratedReading').dataset.skyForeground==='text'""")
    assert client.evaluate("""document.getElementById('fixtureGeneratedReading').style.getPropertyValue('--sky-foreground-ink') !== ''""")
    client.evaluate("""document.querySelector('[data-dashboard-pane="airTemperature"]').open=false""")
    wait_for(client, """document.querySelector('[data-dashboard-pane="airTemperature"] > summary')
        .getAttribute('aria-expanded') === 'false'""")

    for selector in ("label[for=forecastChartDays]", "label[for=forecastChartDaysBottom]", ".dashboard-attributions"):
        client.evaluate(f"document.querySelector({json.dumps(selector)}).scrollIntoView({{block:'center'}})")
        wait_for(client, f"!!document.querySelector({json.dumps(selector)}).style.getPropertyValue('--sky-label-ink')")
        assert client.evaluate(f"getComputedStyle(document.querySelector({json.dumps(selector)})).textShadow === 'none'")
    scene("clear")
    assert client.evaluate("dashboardTextMode.value === 'foreground' && dashboardHaloControls.hidden")
    gauge_colors = {id: snapshot()["paints"][id] for id in ("dashboardAirTempValue", "dashboardUVValue")}

    def appearance_control(id, value, event="change"):
        client.evaluate(f"""(() => {{
            const node = document.getElementById({json.dumps(id)});
            node.value = {json.dumps(value)};
            node.dispatchEvent(new Event({json.dumps(event)}));
        }})()""")

    client.evaluate("""(()=>{
        updateDashboardTide({currentHeight:1.5, isRising:true,
            previous:{instantMs:Date.now()-3600000, height:1, kind:'low'},
            next:{instantMs:Date.now()+3600000, height:2, kind:'high'}});
        syncReadingDisclosures();
        document.getElementById('tideCard').open=true;
    })()""")
    appearance_control("dashboardTextMode", "fixed-halo")
    wait_for(client, """document.querySelector('#dashboardAirReading').style.getPropertyValue('--sky-reading-halo') ===
        '0 0 4px rgba(5, 20, 45, 0.75), 0 0 4px rgba(5, 20, 45, 0.75)'""")
    wait_for(client, """getComputedStyle(dashboardTideTrendCurve).filter.includes('drop-shadow')""")
    assert client.evaluate("""!dashboardHaloControls.hidden &&
        getComputedStyle(dashboardAirReading).webkitTextFillColor === getComputedStyle(dashboardAirReading).color &&
        getComputedStyle(pressureGauge).filter.includes('drop-shadow') &&
        getComputedStyle(dashboardTideTrendCurve).filter.includes('drop-shadow') &&
        !dashboardTideTrendCurve.hidden && !dashboardTideTrendCurve.querySelector('circle').hidden""")
    assert all(snapshot()["paints"][id] == color for id, color in gauge_colors.items())
    appearance_control("dashboardHaloRadius", "2.25", "input")
    appearance_control("dashboardHaloIntensity", "55", "input")
    appearance_control("dashboardHaloLayers", "3")
    wait_for(client, """document.querySelector('#dashboardAirReading').style.getPropertyValue('--sky-reading-halo')
        .split('2.25px').length === 4""")
    assert client.evaluate("""(() => {
        const saved = JSON.parse(readCatalogueStorage(SETTINGS_STORAGE_KEY));
        return saved.dashboardTextMode === 'fixed-halo' && saved.dashboardHaloRadius === 2.25 &&
            saved.dashboardHaloIntensity === 55 && saved.dashboardHaloLayers === 3;
    })()""")
    client.evaluate("document.getElementById('dashboardHaloDefaults').click()")
    wait_for(client, "dashboardHaloRadius.value === '4' && dashboardHaloIntensity.value === '75' && dashboardHaloLayers.value === '2'")

    appearance_control("dashboardTextMode", "adaptive-halo")
    wait_for(client, """getComputedStyle(dashboardAirReading).textShadow !== 'none' &&
        !document.querySelector('#dashboardAirReading').style.getPropertyValue('--sky-reading-halo').includes('4px')""")
    scene("night")
    wait_for(client, "getComputedStyle(dashboardAirReading).textShadow === 'none'")
    appearance_control("dashboardTextMode", "original")
    wait_for(client, "dashboardHaloControls.hidden && getComputedStyle(dashboardAirReading).textShadow === 'none'")
    scene("overcast")
    assert client.evaluate("getComputedStyle(dashboardAirReading).webkitTextFillColor === getComputedStyle(dashboardAirReading).color")
    appearance_control("dashboardTextMode", "foreground")
    wait_for(client, "getComputedStyle(dashboardAirReading).webkitTextFillColor !== getComputedStyle(dashboardAirReading).color")

    client.evaluate("liveSkyToggle.click()")
    wait_for(client, "!document.querySelector('[data-sky-foreground]')")
    assert client.evaluate("!previewErrors.some(error=>/sky|foreground|contrast|temperature/i.test(error))")
    (directory / "results.json").write_text(json.dumps(report, indent=2), encoding="utf-8")
    print(f"PASS: {len(report['cases'])} responsive production cases, sky transitions, gauge preservation, dynamic readings and label shadows")
