"""Run the foreground-only contrast lab against the production dashboard fixture."""
import base64
import csv
import html
import json
import os
import pathlib
import time

SCENES = ("clear", "pale", "overcast", "sunset", "twilight", "night")
MODES = {
    "original": "Preferred-color reference",
    "semantic": "Semantic reference",
    "neutral": "Navy / white reference",
    "hybrid": "Hybrid foregrounds",
}


def install_foreground_fixture(client, wait_for, origin, bootstrap):
    root = pathlib.Path(__file__).resolve().parents[1]
    settings = dict(language="en", temperatureUnit="celsius", skyEnabled=True,
                    skyAnimation=False, skyPanelOpacity=25, skyGraphOpacity=85)
    bootstrap = bootstrap.replace(
        "localStorage.removeItem('praiasDePortugalSettings');",
        f"localStorage.setItem('praiasDePortugalSettings', {json.dumps(json.dumps(settings))});")
    client.call("Page.addScriptToEvaluateOnNewDocument", {"source": bootstrap})
    client.call("Network.enable")
    client.call("Network.setBlockedURLs", {"urls": ["https://*"]})
    client.call("Page.navigate", {"url": origin + "/index.html?foreground-lab"})
    wait_for(client, "typeof currentDashboardData !== 'undefined' && !!currentDashboardData?.weather && !currentDashboardData?.marinePending")
    wait_for(client, "!!document.body.style.getPropertyValue('--live-sky-gradient')")
    for script in ("sky-weather-state.js", "sky-fixtures.js", "contrast-lab.js"):
        client.evaluate((root / "labs" / script).read_text(encoding="utf-8-sig"))
def run_contrast_lab(client, wait_for, origin, bootstrap, directory):
    directory.mkdir(parents=True, exist_ok=True)
    install_foreground_fixture(client, wait_for, origin, bootstrap)
    browser = client.call("Browser.getVersion")
    comparisons, rows, stability, audits = [], [], [], []

    def capture(format="png", clip=None):
        options = {"format": format}
        if clip:
            options["clip"] = dict(clip, scale=2)
        if format == "webp":
            options["quality"] = 85
        return client.call("Page.captureScreenshot", options)["data"]

    def viewport(width, height):
        client.call("Emulation.setDeviceMetricsOverride",
                    {"width": width, "height": height, "deviceScaleFactor": 1, "mobile": False})

    def shoot(scene, opacity, font, width, record_images=True, simulate=False, motion=False):
        if record_images:
            client.evaluate("contrastLab.resetHybrid()")
        fixture = client.evaluate(f"contrastLab.scene({json.dumps(scene)}, {opacity}, {font}, {str(motion).lower()})")
        assert fixture["gradient"], fixture
        if scene == "overcast":
            assert {deck["tier"] for deck in fixture["persistentDecks"]} == {"mid", "low"}, fixture
        elif scene in ("clear", "pale"):
            assert not fixture["persistentDecks"], fixture
        baseline = client.evaluate("contrastLab.status()")
        assert all(color == "rgba(0, 0, 0, 0)" for color in baseline["gauges"]), baseline
        assert len(baseline["tiles"]) == 8 and float(baseline["graphOpacity"]) == .85, baseline
        for color in baseline["tiles"]:
            alpha = float(color[5:-1].split(",")[-1]) if color.startswith("rgba(") else 1
            assert abs(alpha - opacity / 100) < .005, (opacity, color)
        if motion:
            client.evaluate("""(()=>{
                for (const animation of document.querySelector('#liveSkyScene').getAnimations({subtree:true}))
                    animation.play();
            })()""")
            time.sleep(.15)
            client.evaluate("""(()=>{
                for (const animation of document.querySelector('#liveSkyScene').getAnimations({subtree:true}))
                    animation.pause();
            })()""")
        client.evaluate("contrastLab.mask()")
        started = time.perf_counter()
        client.evaluate(f"contrastLab.sample({json.dumps(capture())})")
        sampled_ms = (time.perf_counter() - started) * 1000
        if not motion and opacity == 25 and width == 1100 and scene in ("clear", "overcast", "sunset"):
            audits.append({"scene": scene, "readings": client.evaluate("contrastLab.candidateAudit()")})
        shots = {}
        for mode, name in MODES.items():
            check = client.evaluate(f"""(() => {{
                contrastLab.restore();
                const before = contrastLab.gaugeDetails();
                const rows = contrastLab.treatment({json.dumps(mode)});
                const after = contrastLab.gaugeDetails();
                return {{rows, differences: JSON.stringify(before) === JSON.stringify(after) ? null : {{before, after}}}};
            }})()""")
            assert not check["differences"], check["differences"]
            results = check["rows"]
            if mode == "hybrid" and scene == "overcast" and opacity == 25:
                gauges = [row for row in results if row["label"] in ("UV numerical value", "Temperature numerical value")]
                assert len(gauges) == 2 and all(min(row["modeledStandard"], row["modeledProtanopia"]) >= 4.5
                                               for row in gauges), gauges
                if not motion:
                    assert all(row["effective"] >= 4.5 for row in gauges), gauges
            assert any(row["label"] == "UV numerical value" for row in results), results
            assert any(row["label"] == "Sea temperature and unit" for row in results), results
            assert all(row["sampleCount"] > 0 for row in results), results
            for record in results:
                rows.append(dict(scene=scene, slider=opacity, font=font, viewport=width, mode=mode,
                                 motion=motion, **record))
            if record_images:
                path = f"{width}-{font}-{scene}-{opacity}-{mode}.webp"
                (directory / path).write_bytes(base64.b64decode(capture("webp")))
                shots[mode] = {"title": name, "image": path}
                for key, scope in (("text", "adaptable text"), ("gauge", "preserved gauge part")):
                    measured = [row for row in results if row["scope"] == scope]
                    shots[mode][key] = {"minimum": sum(row["effective"] >= row["minimum"] for row in measured),
                                        "enhanced": sum(row["effective"] >= row["enhanced"] for row in measured),
                                        "count": len(measured)}
                if opacity == 25 and width == 1100:
                    shots[mode]["crops"] = {}
                    for region, bounds in client.evaluate("contrastLab.cropRegions()").items():
                        crop = f"{width}-{font}-{scene}-{opacity}-{mode}-{region}-detail.webp"
                        (directory / crop).write_bytes(base64.b64decode(capture("webp", bounds)))
                        shots[mode]["crops"][region] = crop
                if simulate:
                    path = f"{width}-{font}-{scene}-{opacity}-{mode}-protanopia.webp"
                    simulated = client.evaluate(f"contrastLab.simulate({json.dumps(capture())})")
                    assert simulated, path
                    (directory / path).write_bytes(base64.b64decode(simulated))
                    shots[mode]["protanopia"] = path
            assert client.evaluate("contrastLab.status()") == baseline
        client.evaluate("contrastLab.restore()")
        if record_images:
            comparisons.append(dict(scene=scene, slider=opacity, font=font, viewport=width,
                                    fixture=fixture, shots=shots, sampleCaptureMs=round(sampled_ms, 1)))
        return {"palette": {row["label"]: row["paints"] for row in results
                            if row["category"] != "preserved gauge part"},
                "gauges": {row["label"]: {key: row[key] for key in
                          ("modeledStandard", "modeledProtanopia", "standard", "protanopia")}
                           for row in results if row["label"] in ("UV numerical value", "Temperature numerical value")}}

    viewport(1100, 1320)
    smoke = os.environ.get("PRAIAS_CONTRAST_SMOKE")
    smoke_scenes = [key for key in (smoke or "").split(",") if key in SCENES]
    for scene in ((smoke_scenes or ("clear",)) if smoke else SCENES):
        for opacity in ((25,) if smoke else (0, 25, 45, 100)):
            shoot(scene, opacity, 16, 1100, simulate=opacity == 25)
        print(f"Captured {scene}", flush=True)

    if not smoke:
        viewport(390, 1600)
        for scene in ("clear", "overcast", "night"):
            for font in (16, 24):
                shoot(scene, 25, font, 390, simulate=font == 24)
        viewport(1100, 1320)
        previous = None
        client.evaluate("contrastLab.resetHybrid()")
        for scene, opacity in (("clear", 25), ("pale", 25), ("pale", 25), ("pale", 25), ("pale", 20), ("pale", 25),
                               ("pale", 30), ("pale", 25), ("overcast", 25), ("overcast", 25),
                               ("overcast", 25), ("sunset", 25), ("twilight", 25), ("night", 25)):
            step = shoot(scene, opacity, 16, 1100, record_images=False, motion=True)
            palette = step["palette"]
            changed = [] if previous is None else [label for label in palette if label in previous and palette[label] != previous[label]]
            if stability and stability[-1]["scene"] == scene and stability[-1]["opacity"] == opacity:
                assert not changed, changed
            stability.append(dict(scene=scene, opacity=opacity, foregroundChanges=changed, gauges=step["gauges"]))
            previous = palette

    for selector in ("label[for=forecastChartDays]", "label[for=forecastChartDaysBottom]", ".dashboard-attributions"):
        client.evaluate(f"document.querySelector({json.dumps(selector)}).scrollIntoView({{block:'center'}})")
        wait_for(client, f"!!document.querySelector({json.dumps(selector)}).style.getPropertyValue('--sky-label-ink')")
        assert client.evaluate(f"getComputedStyle(document.querySelector({json.dumps(selector)})).textShadow === 'none'")
    assert client.evaluate("!previewErrors.some(error=>/contrastLab|skyPreviewFixtures/.test(error))")
    report = dict(browser=browser, comparisons=comparisons, stability=stability, samples=rows)
    (directory / "results.json").write_text(json.dumps(report, indent=2), encoding="utf-8")
    (directory / "candidate-audit.json").write_text(json.dumps(audits, indent=2), encoding="utf-8")
    with (directory / "contrast.csv").open("w", newline="", encoding="utf-8") as file:
        writer = csv.DictWriter(file, fieldnames=list(rows[0]))
        writer.writeheader()
        writer.writerows(rows)
    failures = [row for row in rows if row["mode"] == "hybrid" and not row["motion"]
                and (min(row["modeledStandard"] or 0, row["modeledProtanopia"] or 0) < row["minimum"]
                     or row["effective"] < row["minimum"])]
    with (directory / "failures.csv").open("w", newline="", encoding="utf-8") as file:
        writer = csv.DictWriter(file, fieldnames=list(rows[0]))
        writer.writeheader()
        writer.writerows(failures)
    write_gallery(directory, comparisons)
    write_review(directory, report)
    print(f"Foreground lab captured {len(comparisons)} comparisons and {len(rows)} element results", flush=True)


def write_gallery(directory, comparisons):
    parts = ["""<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width">
<title>Praias foreground contrast lab</title>
<style>
body{font:16px/1.45 Arial,sans-serif;background:#101a2d;color:#eef3fd;margin:20px}
a{color:#a7e4f4} section{margin:2rem 0} h1,h2,h3{line-height:1.15}
.grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,260px),1fr));gap:12px}
figure{margin:0} img{width:100%;height:auto;background:#182942} figcaption{padding:5px 0}
</style>
<h1>Dashboard foreground contrast lab</h1>
<p>Production components at the selected slider opacity. Gauges are transparent.
Open an image to inspect the rendered glyphs and strokes.</p>
<p><a href="review.md">Summary and palette use</a> &middot;
<a href="contrast.csv">Contrast results by element</a> &middot;
<a href="failures.csv">Remaining failures by element and sky</a> &middot;
<a href="results.json">Fixture details and switching checks</a> &middot;
<a href="candidate-audit.json">Numerical color candidate audit</a></p>"""]
    for row in sorted(comparisons, key=lambda row: (row["slider"] != 25, row["viewport"] != 1100)):
        title = f'{row["scene"].title()} · {row["slider"]}% · {row["font"]} px · {row["viewport"]} px viewport'
        parts.append(f'<section><h2>{html.escape(title)}</h2><div class="grid">')
        for shot in row["shots"].values():
            path = shot["image"]
            name = html.escape(shot["title"])
            simulated = shot.get("protanopia")
            link = f' · <a href="{simulated}">Complete protanopia simulation</a>' if simulated else ''
            crops = shot.get("crops", {})
            details = " &middot; ".join(f'<a href="{url}">{region.title()}</a>' for region, url in crops.items())
            crop_links = f'<br>Enlarged crops &middot; {details}' if crops else ""
            text_counts, gauge_counts = shot["text"], shot["gauge"]
            parts.append(f'<figure><a href="{path}"><img loading="lazy" src="{path}" alt="{name}"></a>'
                         f'<figcaption>{name}{link}{crop_links}<br>Rendered text minimum '
                         f'{text_counts["minimum"]}/{text_counts["count"]} &middot; Enhanced '
                         f'{text_counts["enhanced"]}/{text_counts["count"]}<br>Preserved gauge parts '
                         f'{gauge_counts["minimum"]}/{gauge_counts["count"]} at minimum</figcaption></figure>')
        parts.append("</div></section>")
    (directory / "index.html").write_text("\n".join(parts), encoding="utf-8")


def write_review(directory, report):
    desktop = [row for row in report["samples"] if not row["motion"] and row["viewport"] == 1100
               and row["font"] == 16]
    lines = [
        "# Persistent-overcast foreground laboratory results", "",
        "Counts require both standard and simulated complete protanopia. All text is screened at 4.5:1 "
        "and functional graphics at 3:1. Enhanced goals are 7:1 for text and small icons and 4.5:1 for other graphics.", "",
        "Every treatment in this run preserves non-numerical gauge components.", "",
        "## Adaptable numerical readings and text", "",
        "| Slider | Treatment | Cases | Modeled min / enhanced | Rendered min / enhanced |",
        "|---:|---|---:|---:|---:|",
    ]

    def passes(rows):
        known = [row for row in rows if row["modeledStandard"] is not None]
        model = [sum(min(row["modeledStandard"], row["modeledProtanopia"]) >= row[target]
                     for row in known) for target in ("minimum", "enhanced")]
        frame = [sum(row["effective"] >= row[target] for row in rows) for target in ("minimum", "enhanced")]
        return f"{model[0]} / {model[1]}", f"{frame[0]} / {frame[1]}"

    for opacity in (25, 0, 45, 100):
        for mode, title in MODES.items():
            subset = [row for row in desktop if row["mode"] == mode and row["slider"] == opacity
                      and row["scope"] == "adaptable text"]
            model, frame = passes(subset)
            lines.append(f"| {opacity}% | {title} | {len(subset)} | {model} | {frame} |")

    lines.extend(["", "## Intentionally preserved gauge components", "",
                  "This table is a record of the original gauge design, with neither color selection nor treatment changes.", "",
                  "| Sky at 25% | Cases | Modeled min / enhanced | Rendered min / enhanced |",
                  "|---|---:|---:|---:|"])
    for scene in SCENES:
        subset = [row for row in desktop if row["mode"] == "hybrid" and row["slider"] == 25
                  and row["scene"] == scene and row["scope"] == "preserved gauge part"]
        model, frame = passes(subset)
        lines.append(f"| {scene.title()} | {len(subset)} | {model} | {frame} |")

    lines.extend(["", "## Targeted numerical results at 25%", "",
                  "| Scene | Reading | Foreground | Modeled standard / protanopia | Rendered standard / protanopia |",
                  "|---|---|---|---:|---:|"])
    focus = {"Air value and unit", "Wind value and unit", "Sea temperature and unit",
             "Wave height and unit", "Temperature numerical value", "UV numerical value"}
    for row in desktop:
        if row["mode"] != "hybrid" or row["slider"] != 25 or row["label"] not in focus:
            continue
        if row["scene"] not in ("clear", "overcast", "sunset"):
            continue
        lines.append(f'| {row["scene"].title()} | {row["label"]} | {row["paints"][0]} | '
                     f'{row["modeledStandard"]:.2f} / {row["modeledProtanopia"]:.2f} | '
                     f'{row["standard"]:.2f} / {row["protanopia"]:.2f} |')

    lines.extend(["", "## Switching check", "",
                  "The hybrid selector uses the persistent deck fill and target coverage, independent of drifting "
                  "clouds, openings, rain, snow or current animation progress.", "",
                  "| Scene | Slider | Colors changed | UV frame standard / protanopia | Temperature frame standard / protanopia |",
                  "|---|---:|---:|---:|---:|"])
    for row in report["stability"]:
        uv = row["gauges"]["UV numerical value"]
        temp = row["gauges"]["Temperature numerical value"]
        lines.append(f'| {row["scene"].title()} | {row["opacity"]}% | {len(row["foregroundChanges"])} | '
                     f'{uv["standard"]:.2f} / {uv["protanopia"]:.2f} | {temp["standard"]:.2f} / {temp["protanopia"]:.2f} |')
    lines.extend(["", "[All remaining failures](failures.csv) include a scope column for adaptable text, functional graphics "
                  "and intentionally preserved gauge parts. Model bounds exclude passing clouds. Rendered contrast values "
                  "describe sampled frames, and physical iPhone Safari remains unverified.", ""])
    (directory / "review.md").write_text("\n".join(lines), encoding="utf-8")
