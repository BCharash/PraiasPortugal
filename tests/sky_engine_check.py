"""Exercise the production engine selector with the offline browser runner."""
import base64
import json
import time


def check_sky_engines(client, wait_for, origin, bootstrap, args):
    def run(script):
        return client.evaluate(script)

    def select(engine):
        run(f"skyRenderingEngineSelect.value='{engine}';"
            "skyRenderingEngineSelect.dispatchEvent(new Event('change'))")

    def wait_engine(engine):
        wait_for(client, f"getLiveSkyRenderingDiagnostics()?.effectiveEngine === '{engine}'")

    def counts():
        return run("[serviceProbe.weatherRequests,serviceProbe.marineRequests,serviceProbe.regionalRequests]")

    def capture():
        return client.call("Page.captureScreenshot", {"format": "png"})["data"]

    def compare_images(first, second):
        return run("""(async images => {
            const read = async data => {
                const image = new Image();
                image.src = 'data:image/png;base64,' + data;
                await image.decode();
                const canvas = document.createElement('canvas');
                canvas.width = image.width;
                canvas.height = image.height;
                const ctx = canvas.getContext('2d');
                ctx.drawImage(image, 0, 0);
                return ctx.getImageData(0, 0, image.width, image.height);
            };
            const [a,b] = await Promise.all(images.map(read));
            if (a.width !== b.width || a.height !== b.height) throw Error('Capture dimensions differ');
            let changed = 0, maxDelta = 0;
            const bounds = [a.width,a.height,-1,-1];
            for (let i=0; i<a.data.length; i+=4) {
                const delta = Math.max(...[0,1,2,3].map(channel => Math.abs(a.data[i+channel]-b.data[i+channel])));
                if (delta) {
                    changed++;
                    const x=(i/4)%a.width, y=Math.floor(i/4/a.width);
                    bounds[0]=Math.min(bounds[0],x);
                    bounds[1]=Math.min(bounds[1],y);
                    bounds[2]=Math.max(bounds[2],x);
                    bounds[3]=Math.max(bounds[3],y);
                }
                maxDelta = Math.max(maxDelta, delta);
            }
            return {pixels:a.width*a.height, changed, maxDelta, bounds:changed ? bounds : null};
        })(""" + json.dumps([first, second]) + ")")

    def frames():
        return run("""new Promise(resolve => {
            const gaps = [];
            let last;
            function sample(now) {
                if (last !== undefined) gaps.push(now-last);
                last = now;
                if (gaps.length < 120) requestAnimationFrame(sample);
                else {
                    gaps.sort((a,b) => a-b);
                    resolve({p50:gaps[59], p95:gaps[113], max:gaps[119]});
                }
            }
            requestAnimationFrame(sample);
        })""")

    def open_dashboard(query):
        client.call("Page.navigate", {"url": origin + "/index.html?" + query})
        wait_for(client, "document.readyState === 'complete' && typeof currentDashboardData !== 'undefined' && "
                 "currentDashboardData && !currentDashboardData.weatherPending && !currentDashboardData.marinePending")

    def set_animation(enabled):
        run(f"skyAnimationToggle.checked={str(enabled).lower()};"
            "skyAnimationToggle.dispatchEvent(new Event('change'))")

    def viewport(width, height):
        client.call("Emulation.setDeviceMetricsOverride",
                    {"width":width, "height":height, "deviceScaleFactor":1, "mobile":False})
        wait_for(client, f"innerWidth === {width} && innerHeight === {height}")

    def compare_scene(name):
        shots, cloud_shots, metrics = {}, {}, {}
        # Check the shared renderer against the Checkpoint 1 baseline with
        # Atmospheric colour disabled in both engines.
        run("skyAtmosphereToggle.checked=false;skyAtmosphereToggle.dispatchEvent(new Event('change'))")
        for engine in ("enhanced", "atmospheric"):
            select("classic")
            before = counts()
            started = time.perf_counter()
            select(engine)
            wait_engine(engine)
            elapsed = (time.perf_counter()-started)*1000
            after = counts()
            assert before == after, (engine, before, after)
            assert run("""(() => {
                const canvas = document.querySelector('[data-enhanced-clouds] .preview-sky-enhanced-clouds');
                return classicCloudControls.hidden && canvas.getContext('2d')
                    .getImageData(0,0,canvas.width,canvas.height).data
                    .some((value,index) => index % 4 === 3 && value > 0);
            })()""")
            run("document.fonts.ready.then(() => new Promise(resolve => "
                "requestAnimationFrame(() => requestAnimationFrame(() => resolve()))))")
            cloud_shots[engine] = run("document.querySelector('.preview-sky-enhanced-clouds').toDataURL().split(',')[1]")
            shots[engine] = capture()
            metrics[engine] = {"switchToPaintMs":elapsed, "requests":after}
            if args.engine_review_dir:
                set_animation(True)
                metrics[engine]["framesMs"] = frames()
                set_animation(False)
        difference = compare_images(shots["enhanced"], shots["atmospheric"])
        cloud_difference = compare_images(cloud_shots["enhanced"], cloud_shots["atmospheric"])
        result = {"dashboardPixels":difference, "cloudPixels":cloud_difference, "engines":metrics}
        print("ENGINE_PARITY", name, result, flush=True)
        if args.engine_review_dir:
            directory = args.engine_review_dir
            directory.mkdir(parents=True, exist_ok=True)
            for engine, png in shots.items():
                (directory / f"{name}-{engine}.png").write_bytes(base64.b64decode(png))
            (directory / f"{name}.json").write_text(json.dumps(result, indent=2), encoding="utf-8")
        assert cloud_difference["changed"] == 0, (name, result)
        # A resize can change compositing round-off in the full-page capture.
        assert difference["maxDelta"] <= 1 and difference["changed"] <= difference["pixels"]*.001, (name, result)
        run("skyAtmosphereToggle.checked=true;skyAtmosphereToggle.dispatchEvent(new Event('change'))")

    # Keep preference across the explicit reloads while retaining real startup.
    bootstrap = bootstrap.replace(
        "localStorage.removeItem('praiasDePortugalSettings');",
        "if (!location.search.includes('engine-restore')) localStorage.removeItem('praiasDePortugalSettings');"
    ).replace("weatherFailure:false", "weatherFailure:location.search.includes('offline-weather')")
    if args.regional_bundle:
        bundle = json.loads(args.regional_bundle.read_text(encoding="utf-8-sig"))
        bootstrap = bootstrap.replace("Date.now=()=>serviceProbe.now;", """
            if (location.search.includes('engine-regional')) {
                serviceProbe.regionalBundle = REGIONAL_BUNDLE;
                serviceProbe.now = serviceProbe.regionalBundle.receivedAtMs;
                serviceProbe.followClock = true;
            }
            Date.now=()=>serviceProbe.now;
        """.replace("REGIONAL_BUNDLE", json.dumps(bundle)))
    probe = client.call("Page.addScriptToEvaluateOnNewDocument", {"source":bootstrap})["identifier"]
    try:
        viewport(1280, 900)
        open_dashboard("engine-check")
        wait_engine("classic")
        assert run("!classicCloudControls.hidden && skyRenderingEngineSelect.value === 'classic'")
        set_animation(False)
        # The first eligible read is shared even if its fixture is unavailable.
        select("enhanced")
        wait_engine("enhanced")
        compare_scene("local-desktop")
        select("enhanced")
        wait_engine("enhanced")
        canvas_stays = run("""(() => {
            const canvas = document.querySelector('.preview-sky-enhanced-clouds');
            skyRenderingEngineSelect.value = 'atmospheric';
            skyRenderingEngineSelect.dispatchEvent(new Event('change'));
            return canvas === document.querySelector('.preview-sky-enhanced-clouds');
        })()""")
        assert canvas_stays
        wait_engine("atmospheric")
        before = counts()
        for hour in ("1", "2", "1", "0"):
            run(f"liveSkyScrubber.value='{hour}'; liveSkyScrubber.dispatchEvent(new Event('input'))")
            if hour == "0":
                wait_for(client, "!liveSkyController.getPreview()")
            else:
                wait_for(client, "liveSkyController.getPreview()?.clock.instantMs === "
                         f"serviceProbe.now + {hour}*3600000")
            if hour == "2":
                # The local fixture ends after the first forecast hour.
                wait_for(client, "getLiveSkyRenderingDiagnostics().reason==='data-unavailable'")
                wait_engine("classic")
            else:
                wait_engine("atmospheric")
        set_animation(True)
        assert run("document.querySelector('[data-enhanced-clouds]').dataset.cloudMotionRate==='1'")
        set_animation(False)
        assert run("document.querySelector('[data-enhanced-clouds]').dataset.cloudMotionRate==='0'")
        assert counts() == before
        run("history.replaceState(null,'','?engine-check&dev');"
            "renderConditionsCelestial(currentDashboardData);"
            "setCelestialSimulatorTime(parseCelestialTime('2026-11-08T13:00'),false)")
        wait_engine("atmospheric")
        assert run("document.querySelector('[data-sim-rendering-status]').textContent.includes('Atmospheric')")
        assert counts() == before
        run("history.replaceState(null,'','?engine-check');stopCelestialSimulatorRun();"
            "delete window.celestialSimulatorTime;publishApplicationEnvironment()")
        run("skyCloudsToggle.checked=false;skyCloudsToggle.dispatchEvent(new Event('change'))")
        assert run("getLiveSkyRenderingDiagnostics().reason==='clouds-hidden' && "
                   "!document.querySelector('.preview-sky-enhanced-clouds')")
        run("skyCloudsToggle.checked=true;skyCloudsToggle.dispatchEvent(new Event('change'))")
        wait_engine("atmospheric")
        select("classic")
        run("""window.decodeSprite = HTMLImageElement.prototype.decode;
            HTMLImageElement.prototype.decode = function () {
                return this.src.includes('/cloud-rendering-v7/') ?
                    Promise.reject(new Error('Fixture texture failure')) : decodeSprite.call(this);
            };""")
        select("atmospheric")
        wait_for(client, "getLiveSkyRenderingDiagnostics().reason==='asset-failed'")
        assert run("getLiveSkyDeviceDiagnostics().backdrop?.cssWidth>0 && "
                   "getLiveSkyDeviceDiagnostics().rendering.effectiveEngine==='classic'")
        assert run("getLiveSkyRenderingDiagnostics().effectiveEngine==='classic' && "
                   "skyEngineStatus.textContent.includes('Cloud textures unavailable') && "
                   "JSON.parse(localStorage.getItem('praiasDePortugalSettings')).skyRenderingEngine==='atmospheric'")
        run("HTMLImageElement.prototype.decode=decodeSprite;publishApplicationEnvironment()")
        wait_engine("atmospheric")
        assert counts() == before
        run("""(() => {
            window.skyHidden = true;
            Object.defineProperty(document,'hidden',{configurable:true,get:()=>skyHidden});
            document.dispatchEvent(new Event('visibilitychange'));
        })()""")
        select("classic")
        select("atmospheric")
        assert run("!document.querySelector('[data-enhanced-clouds]') && "
                   "getLiveSkyRenderingDiagnostics().reason==='loading'")
        run("delete document.hidden;document.dispatchEvent(new Event('visibilitychange'))")
        wait_engine("atmospheric")
        assert counts() == before
        run("""(() => {
            const beach = legacyBeachIds.get('praia-de-porto-novo');
            serviceProbe.deferWeather = true;
            saveSelectedBeach(beach);
            window.engineBeachChange = displayBeach(beach);
        })()""")
        wait_for(client, "serviceProbe.pendingWeather.length === 1 && "
                 "getLiveSkyRenderingDiagnostics().reason==='data-unavailable'")
        assert run("!document.querySelector('[data-enhanced-clouds]') && "
                   "getLiveSkyRenderingDiagnostics().selectedEngine==='atmospheric'")
        run("serviceProbe.pendingWeather.pop()();serviceProbe.deferWeather=false")
        wait_engine("atmospheric")
        open_dashboard("engine-restore&offline-weather")
        wait_for(client, "getLiveSkyRenderingDiagnostics()?.reason==='data-unavailable'")
        assert run("skyRenderingEngineSelect.value==='atmospheric' && "
                   "getLiveSkyRenderingDiagnostics().effectiveEngine==='classic' && classicCloudControls.hidden")
        open_dashboard("engine-restore")
        wait_engine("atmospheric")
        run("serviceProbe.now+=61*60000;publishApplicationEnvironment()")
        wait_for(client, "getLiveSkyRenderingDiagnostics().reason==='data-unavailable'")
        run("serviceProbe.now-=61*60000;publishApplicationEnvironment()")
        wait_engine("atmospheric")
        run("appState.settings.language='pt';applyLanguage();applyLiveSkySettings()")
        assert run("skyRenderingEngineSelect.selectedOptions[0].textContent==='Atmosférico' && "
                   "skyEngineStatus.textContent.includes('Motor em uso: Atmosférico')")
        run("localStorage.setItem('praiasDePortugalSettings',JSON.stringify({skyRenderingEngine:'unknown'}))")
        open_dashboard("engine-restore")
        wait_engine("classic")
        assert run("skyRenderingEngineSelect.value==='classic' && previewErrors.length===0")

        if args.regional_bundle:
            open_dashboard("engine-regional")
            set_animation(False)
            select("enhanced")
            wait_for(client, "Number(document.querySelector('[data-enhanced-clouds]')?.dataset.directionalPaintedClouds)>0")
            compare_scene("regional-desktop")
            viewport(390, 844)
            compare_scene("regional-mobile")
            viewport(1280, 900)
            # Each selected canvas engine loads the same shared bundle once.
            for engine in ("enhanced", "atmospheric"):
                select(engine)
                open_dashboard("engine-restore&engine-regional")
                wait_engine(engine)
                wait_for(client, "Number(document.querySelector('[data-enhanced-clouds]')?.dataset.directionalPaintedClouds)>0")
                assert counts() == [1,1,1], (engine, counts())
        assert run("previewErrors.length===0")
        print("PASS: engine persistence, fallback and recovery, simulator/scrub, preferences and request parity", flush=True)
    finally:
        client.call("Page.removeScriptToEvaluateOnNewDocument", {"identifier":probe})
        run("localStorage.clear()")
