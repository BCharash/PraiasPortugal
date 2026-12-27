"""Matched production Sky View optics captures with an explicit synthetic forecast."""
import base64
import json


def check_atmospheric_sky(client, wait_for, origin, bootstrap, output):
    def run(script):
        return client.evaluate(script)

    def select(engine):
        run(f"skyRenderingEngineSelect.value='{engine}';"
            "skyRenderingEngineSelect.dispatchEvent(new Event('change'))")
        wait_for(client,f"getLiveSkyRenderingDiagnostics().effectiveEngine==='{engine}'")
        if engine == "atmospheric":
            wait_for(client, """['failed','idle'].includes(getLiveSkyAppearanceDiagnostics()?.assetState)""")

    fixture = """
        payload.hourly.time = Array.from({length:48}, (_,i) =>
            new Date(Date.UTC(2026,10,8,i)).toISOString().slice(0,16));
        for (const [field, values] of Object.entries(payload.hourly)) {
            if (field !== 'time') payload.hourly[field] = Array(48).fill(values[0]);
        }
        payload.hourly.cloud_cover = Array.from({length:48}, (_,i) => i===11 ? 100 : 8);
        payload.hourly.cloud_cover_low = payload.hourly.cloud_cover.map(value => value===100 ? 100 : 5);
        payload.hourly.cloud_cover_mid = payload.hourly.cloud_cover.map(value => value===100 ? 100 : 3);
        payload.hourly.cloud_cover_high = payload.hourly.cloud_cover.map(value => value===100 ? 85 : 2);
        payload.hourly.weather_code = payload.hourly.cloud_cover.map(value => value===100 ? 3 : 0);
        payload.hourly.visibility = Array(48).fill(35000);
        payload.current.visibility = 6000;
        payload.current.cloud_cover = 8;
        payload.current.weather_code = 0;
        if (location.search.includes('forecast-visibility')) {
            Object.assign(payload.current,{cloud_cover:100, cloud_cover_low:100,
                cloud_cover_mid:100, cloud_cover_high:100, weather_code:3, visibility:4500});
            payload.hourly.visibility[34] = null;
            payload.hourly.visibility[35] = 35000;
            payload.hourly.visibility[36] = 5000;
        }
    """
    bootstrap = bootstrap.replace("if(serviceProbe.followClock)",fixture+"if(serviceProbe.followClock)")
    bootstrap = bootstrap.replace("'praia-de-santa-rita-norte'","'praia-de-santa-rita-sul'")
    probe = client.call("Page.addScriptToEvaluateOnNewDocument",{"source":bootstrap})["identifier"]
    output.mkdir(parents=True,exist_ok=True)
    client.call("Emulation.setDeviceMetricsOverride",
                {"width":1280,"height":900,"deviceScaleFactor":1,"mobile":False})
    try:
        client.call("Page.navigate",{"url":origin+"/index.html?dev&optical-check"})
        wait_for(client,"typeof currentDashboardData!=='undefined' && "
                 "currentDashboardData?.weather && !currentDashboardData.marinePending")
        cloud_optics = run("""(() => {
            const light = (altitude,bearing,distance,height,aod=.12) =>
                atmosphericCloudLight.calculate(altitude,250,bearing,distance,height,aod);
            const low=light(-2,250,10,1.2), high=light(-2,250,10,8.5);
            const toward=light(-2,250,110,1.2), away=light(-2,70,110,1.2);
            const day=light(30,250,10,1.2);
            const near=light(4,250,10,3), distant=light(4,250,110,3);
            const samples=Array.from({length:101},(_,i)=>light(-4+i*.04,250,10,8.5).diskVisible);
            const entry={width:1,height:1,kind:'cirrocumulus',maps:[
                Uint8Array.of(181,230,190,255),Uint8Array.of(190,150,240,255),Uint8Array.of(150,230,100,255)]};
            const shade = physicalLight => Array.from(CloudRender.shadePixels(entry,-2,250,250,10,false,false,
                {enhanced:true,height:1.2,layer:0,haze:30,incoming:100,physicalLight}));
            const diffuseOnly={...high,diskVisible:0,observer:[1,1,1]};
            const dark={...diffuseOnly,diffuse:{upper:[0,0,0],lower:[0,0,0]}};
            return {low,high,toward,away,day,near,distant,samples,
                legacyPixel:shade(undefined),shadowPixel:shade(low),litPixel:shade(high),
                diffusePixel:shade(diffuseOnly),darkPixel:shade(dark),
                opaqueGasDiffuse:shade({...diffuseOnly,observer:[0,0,0]}),
                opaqueGasDirect:shade({...high,observer:[0,0,0]}),
                unsupported:light(-2,250,10,16).diffuse};
        })()""")
        assert cloud_optics["low"]["diskVisible"] == cloud_optics["away"]["diskVisible"] == 0
        assert cloud_optics["high"]["diskVisible"] == cloud_optics["day"]["diskVisible"] == 1
        assert cloud_optics["high"]["sunlight"][0] > cloud_optics["high"]["sunlight"][2] > 0
        assert cloud_optics["toward"]["local"] > cloud_optics["away"]["local"]
        assert cloud_optics["near"]["observer"][1] > cloud_optics["distant"]["observer"][1]
        assert all(a <= b and b-a < .11 for a,b in zip(cloud_optics["samples"],cloud_optics["samples"][1:]))
        assert all(cloud_optics[name][3] == 181 for name in ("legacyPixel","shadowPixel","litPixel"))
        assert cloud_optics["shadowPixel"] != cloud_optics["litPixel"]
        assert cloud_optics["high"]["diffuse"]["upper"][1] > 0
        assert cloud_optics["high"]["diffuse"]["lower"][1] > 0
        assert cloud_optics["unsupported"] is None
        assert cloud_optics["diffusePixel"] != cloud_optics["darkPixel"]
        assert cloud_optics["opaqueGasDiffuse"] == cloud_optics["opaqueGasDirect"]
        assert cloud_optics["diffusePixel"][3] == cloud_optics["darkPixel"][3] == 181
        (output/"cloud-light.json").write_text(json.dumps(cloud_optics,indent=2),encoding="utf-8")
        print("PASS: cloud gas paths, Earth shadow, direct sunlight continuity and unchanged sprite opacity",flush=True)
        run("""(() => {
            skyAnimationToggle.checked=false;
            skyAnimationToggle.dispatchEvent(new Event('change'));
            window.opticalDate = (hour,minute=0) => new Date(Date.UTC(2026,10,8,hour,minute));
            window.opticalEvent = (altitude, rising) => {
                const {latitude,longitude} = currentDashboardData.beach;
                let low=opticalDate(rising ? 3 : 13).getTime(), high=opticalDate(rising ? 10 : 23).getTime();
                for (let i=0; i<24; i++) {
                    const mid=(low+high)/2;
                    if ((calculateSolarPosition(new Date(mid),latitude,longitude,0).altitude < altitude) === rising)
                        low=mid;
                    else high=mid;
                }
                return new Date(Math.round((low+high)/2000)*1000);
            };
            window.opticalSet = time => setCelestialSimulatorTime(time,false);
            window.opticalCounts = () => [serviceProbe.weatherRequests,serviceProbe.marineRequests,serviceProbe.regionalRequests];
            window.opticalBackdrop = () =>
                celestialSky.querySelector('.atmospheric-sky-backdrop:not([hidden])')?.toDataURL() ?? "";
            window.opticalReady = () => document.fonts.ready.then(() => new Promise(resolve =>
                requestAnimationFrame(() => requestAnimationFrame(() => resolve()))));
            window.scrollTo(0,0);
        })()""")
        select("enhanced")
        wait_for(client,"serviceProbe.regionalRequests===1")
        requests = run("opticalCounts()")
        scenes = {
            "midday":"opticalDate(12,20)",
            "low-afternoon":"opticalEvent(12,false)",
            "hazy-daytime":None,
            "before-sunset":"opticalEvent(2,false)",
            "sunset":"opticalEvent(-.75,false)",
            "twilight-minus-3":"opticalEvent(-3,false)",
            "twilight-minus-6":"opticalEvent(-6,false)",
            "twilight-minus-12":"opticalEvent(-12,false)",
            "twilight-minus-18":"opticalEvent(-18.05,false)",
            "overcast":"opticalDate(11,30)",
            "sunrise":"opticalEvent(-.75,true)",
            "night":"opticalDate(23,30)"
        }
        timings = {}
        report = {}
        for name, instant in scenes.items():
            select("enhanced")
            if instant:
                run("history.replaceState(null,'','?dev&optical-check');"+f"opticalSet({instant});null")
            else:
                run("history.replaceState(null,'','?optical-check');publishApplicationEnvironment()")
            wait_for(client,"getLiveSkyRenderingDiagnostics().effectiveEngine==='enhanced'")
            baseline = run("""({
                gradient:document.body.style.getPropertyValue('--live-sky-gradient'),
                solar:document.querySelector('.sun-position')?.getAttribute('cy'),
                radius:document.querySelector('.sun-position')?.getAttribute('r'),
                horizon:document.querySelector('#celestialGraphic svg')?.getAttribute('viewBox')
            })""")
            for engine in ("classic","enhanced","atmospheric"):
                select(engine)
                run("opticalReady()")
                png = client.call("Page.captureScreenshot",{"format":"png"})["data"]
                (output / f"{name}-{engine}.png").write_bytes(base64.b64decode(png))
                if engine != "atmospheric":
                    assert not run("opticalBackdrop()")
            appearance = run("getLiveSkyAppearanceDiagnostics()")
            if name in ("night","twilight-minus-18"):
                assert appearance["assetState"] in ("failed","idle") and appearance["spectralWeight"] == 0, appearance
            else:
                assert appearance["fallbackReason"] == "manifest-http-404", appearance
                assert appearance["spectralBands"] == 21 and appearance["exposure"] == 18, appearance
            assert bool(run("opticalBackdrop()")) == (name not in ("night","twilight-minus-18")), name
            assert run("""(() => {
                const sun=document.querySelector('.sun-position');
                return JSON.stringify({
                    gradient:document.body.style.getPropertyValue('--live-sky-gradient'),
                    solar:sun?.getAttribute('cy'), radius:sun?.getAttribute('r'),
                    horizon:document.querySelector('#celestialGraphic svg')?.getAttribute('viewBox')
                });
            })()""") == json.dumps(baseline,separators=(",",":")), (name,baseline)
            report[name] = appearance
        assert report["hazy-daytime"]["aod"] > report["midday"]["aod"]
        assert report["overcast"]["spectralWeight"] < report["midday"]["spectralWeight"]
        daylight = [report[name]["relativeZenithY"] for name in
                    ("midday","low-afternoon","before-sunset","twilight-minus-3",
                     "twilight-minus-6","twilight-minus-12")]
        assert all(current > following for current,following in zip(daylight,daylight[1:])), daylight
        assert all(report[f"twilight-minus-{altitude}"]["solarElevation"] < -altitude+.1
                   for altitude in (3,6,12,18))
        assert run("opticalCounts()") == requests
        # Check repeatability at sunrise, sunset and across midnight.
        for origin_time in ("opticalEvent(0,true)","opticalEvent(0,false)","opticalDate(24)"):
            result = run(f"""(() => {{
                const time={origin_time}.getTime();
                opticalSet(new Date(time-120000));
                const first=opticalBackdrop();
                opticalSet(new Date(time+120000));
                const second=opticalBackdrop();
                opticalSet(new Date(time-120000));
                return {{repeat:opticalBackdrop()===first, moved:first!==second}};
            }})()""")
            assert result["repeat"] and (origin_time=="opticalDate(24)" or result["moved"]), result
        # Exercise opacity, adaptive foreground and expanded dashboard surfaces.
        run("""opticalSet(opticalDate(12,20));
            document.getElementById('dashboardTextMode').value='adaptive-halo';
            document.getElementById('dashboardTextMode').dispatchEvent(new Event('change'));
            skyOpacitySlider.value='30';skyOpacitySlider.dispatchEvent(new Event('input'));
            skySceneOpacitySlider.value='40';skySceneOpacitySlider.dispatchEvent(new Event('input'));
            cloudSunCard.open=true;windCard.open=true;seaCard.open=false;""")
        run("opticalReady()")
        assert run("opticalBackdrop() && previewErrors.length===0 && "
                   "document.body.style.getPropertyValue('--live-sky-scene-opacity')==='0.6' && "
                   "dashboardAirTempValue.dataset.skyForeground==='text' && "
                   "getComputedStyle(dashboardAirTempValue).webkitTextFillColor==="
                   "getComputedStyle(dashboardAirTempUnit).webkitTextFillColor")
        run("window.scrollTo(0,document.getElementById('liveSkyScrubber').offsetTop-110);opticalReady()")
        dashboard_png = client.call("Page.captureScreenshot",{"format":"png"})["data"]
        (output/"dashboard-translucency.png").write_bytes(base64.b64decode(dashboard_png))
        run("window.scrollTo(0,0)")
        run("skyCloudsToggle.checked=false;skyCloudsToggle.dispatchEvent(new Event('change'))")
        assert run("opticalBackdrop() && getLiveSkyRenderingDiagnostics().reason==='clouds-hidden'")
        run("skyCloudsToggle.checked=true;skyCloudsToggle.dispatchEvent(new Event('change'))")
        wait_for(client,"getLiveSkyRenderingDiagnostics().effectiveEngine==='atmospheric'")
        for engine in ("enhanced","atmospheric"):
            select("classic")
            run("window.opticalSwitchStarted=performance.now()")
            select(engine)
            switch_ms = run("performance.now()-opticalSwitchStarted")
            timings[engine] = run("""new Promise(resolve => {
                const gaps=[], updates=[];
                let previous;
                function frame(now) {
                    if (previous !== undefined) gaps.push(now-previous);
                    previous=now;
                    if (gaps.length===30) {
                        const stats = values => {
                            values.sort((a,b)=>a-b);
                            return {p50:values[Math.ceil(values.length*.5)-1],
                                p95:values[Math.ceil(values.length*.95)-1],max:values[values.length-1]};
                        };
                        resolve({frameMs:stats(gaps),syncScrubMs:stats(updates)});
                        return;
                    }
                    const start=performance.now();
                    opticalSet(opticalDate(15,gaps.length));
                    updates.push(performance.now()-start);
                    requestAnimationFrame(frame);
                }
                requestAnimationFrame(frame);
            })""")
            timings[engine]["warmSwitchMs"] = switch_ms
            run("skyAnimationToggle.checked=true;skyAnimationToggle.dispatchEvent(new Event('change'))")
            timings[engine]["animatedFramesMs"] = run("""new Promise(resolve => {
                const intervals=[];
                let last;
                function frame(now) {
                    if (last!==undefined) intervals.push(now-last);
                    last=now;
                    if (intervals.length<120) requestAnimationFrame(frame);
                    else {
                        intervals.sort((a,b)=>a-b);
                        resolve({p50:intervals[59],p95:intervals[113],max:intervals[119]});
                    }
                }
                requestAnimationFrame(frame);
            })""")
            run("skyAnimationToggle.checked=false;skyAnimationToggle.dispatchEvent(new Event('change'))")
        assert run("opticalCounts()") == requests and run("previewErrors.length===0")

        client.call("Page.navigate",{"url":origin+"/index.html?forecast-visibility"})
        wait_for(client,"typeof currentDashboardData!=='undefined' && "
                 "currentDashboardData?.weather && !currentDashboardData.marinePending")
        run("skyAnimationToggle.checked=false;skyAnimationToggle.dispatchEvent(new Event('change'))")
        select("atmospheric")
        wait_for(client,"serviceProbe.regionalRequests===1")
        initial = run("getLiveSkyAppearanceDiagnostics()")
        assert initial["aerosolSource"] == "assumed-default" and initial["spectralWeight"] < .1, initial
        initial_requests = run("[serviceProbe.weatherRequests,serviceProbe.marineRequests,serviceProbe.regionalRequests]")

        def scrub(hour):
            run(f"liveSkyScrubber.value='{hour}';liveSkyScrubber.dispatchEvent(new Event('input'))")
            wait_for(client,f"liveSkyController.getPreview()?.clock.instantMs===serviceProbe.now+{hour}*3600000")
            wait_for(client,"getLiveSkyRenderingDiagnostics().effectiveEngine==='atmospheric'")
            return run("getLiveSkyAppearanceDiagnostics()")

        clear = scrub(23)
        assert clear["aod"] == .06 and clear["spectralWeight"] == .82, clear
        clear_texture = run("celestialSky.querySelector('.atmospheric-sky-backdrop').toDataURL()")
        missing = scrub(22)
        assert missing["aod"] == .12 and missing["aerosolSource"] == "assumed-default", missing
        assert scrub(23) == clear
        assert run("celestialSky.querySelector('.atmospheric-sky-backdrop').toDataURL()") == clear_texture
        hazy = scrub(24)
        assert abs(hazy["aod"]-.30) < 1e-10, hazy
        assert scrub(23) == clear
        assert run("celestialSky.querySelector('.atmospheric-sky-backdrop').toDataURL()") == clear_texture
        assert run("[serviceProbe.weatherRequests,serviceProbe.marineRequests,serviceProbe.regionalRequests]") == initial_requests
        print("PASS: forecast visibility follows the scrubbed hour in both directions",flush=True)

        # Exercise the actual production disk compositor against transparent,
        # partially overlapping and opaque visual coverage. The artificial
        # mask is only a display control, independent of the cloud-light model.
        solar = run("""(() => {
            const mount=document.createElement('div');
            Object.assign(mount.style,{position:'fixed',width:'64px',height:'64px',top:0,left:0});
            document.body.append(mount);
            try {
                mount.innerHTML='<svg width="64" height="64"><defs><clipPath id="celestialAboveHorizonClip">'
                    +'<rect width="64" height="56"/></clipPath></defs>'
                    +'<circle class="sun-position" cx="32" cy="32" r="12"/></svg>';
                const cloud = document.createElement('canvas');
                cloud.width=cloud.height=64;
                Object.assign(cloud.style,{position:'absolute',inset:0});
                mount.append(cloud);
                const ctx=cloud.getContext('2d');
                const renderer=createAtmosphericSolarDisk(mount);
                const probe = () => {
                    renderer.update({rgb:[.8,.4,.1],luminance:.5,exposure:2},{canvas:cloud},1);
                    const disk=mount.querySelector('.atmospheric-solar-disk').getContext('2d');
                    const pixel=x=>Array.from(disk.getImageData(x,16,1,1).data);
                    return {state:renderer.getDiagnostics(),left:pixel(8),right:pixel(24)};
                };
                const clear=probe();
                ctx.fillRect(0,0,32,64);
                const partial=probe();
                ctx.fillRect(32,0,32,64);
                const obscured=probe();
                return {clear,partial,obscured};
            } finally { mount.remove(); }
        })()""")
        assert solar["clear"]["state"]["meanVisualTransmission"] == 1
        assert solar["partial"]["state"]["meanVisualTransmission"] == .5
        assert solar["partial"]["left"][3] == 0 and solar["partial"]["right"] == solar["clear"]["right"]
        assert solar["obscured"]["state"]["meanVisualTransmission"] == 0
        assert solar["obscured"]["right"][3] == solar["obscured"]["left"][3] == 0
        print("PASS: clear, partial and complete solar obscuration preserve gas colour and use independent visual coverage",flush=True)

        desktop = run("getLiveSkyDeviceDiagnostics()")
        desktop_png = client.call("Page.captureScreenshot",{"format":"png"})["data"]
        (output/"desktop-viewport-clear-forecast.png").write_bytes(base64.b64decode(desktop_png))
        client.call("Emulation.setDeviceMetricsOverride",
                    {"width":428,"height":926,"deviceScaleFactor":3,"mobile":True})
        client.call("Emulation.setTouchEmulationEnabled",{"enabled":True})
        # Start with the narrow viewport so the astronomical SVG and panel
        # use the same dimensions from the first render.
        client.call("Page.navigate",{"url":origin+"/index.html?forecast-visibility"})
        wait_for(client,"typeof currentDashboardData!=='undefined' && "
                 "currentDashboardData?.weather && !currentDashboardData.marinePending")
        run("skyAnimationToggle.checked=false;skyAnimationToggle.dispatchEvent(new Event('change'))")
        select("atmospheric")
        scrub(23)
        wait_for(client,"getLiveSkyDeviceDiagnostics()?.cloudLayout==='phone' && "
                 "getLiveSkyDeviceDiagnostics()?.appearance?.aod===.06")
        phone = run("getLiveSkyDeviceDiagnostics()")
        assert phone["weather"]["visibility"] == 35000 and phone["backdrop"]["cssWidth"] > 0
        assert phone["backdrop"]["upperRGB"][2] > phone["backdrop"]["upperRGB"][0], phone
        assert phone["displayTime"] != phone["currentTime"]
        assert phone["displayInstantMs"] == desktop["displayInstantMs"]
        assert phone["backdrop"]["upperRGB"] == desktop["backdrop"]["upperRGB"], (phone,desktop)
        phone_png = client.call("Page.captureScreenshot",{"format":"png"})["data"]
        (output/"phone-viewport-clear-forecast.png").write_bytes(base64.b64decode(phone_png))
        client.call("Emulation.setTouchEmulationEnabled",{"enabled":False})
        client.call("Emulation.setDeviceMetricsOverride",
                    {"width":1280,"height":900,"deviceScaleFactor":1,"mobile":False})
        (output/"solar-and-phone.json").write_text(json.dumps({"solar":solar,"edgePhoneViewport":phone,"edgeDesktop":desktop},
            indent=2),encoding="utf-8")
        (output/"measurements.json").write_text(json.dumps(
            {"fixture":"synthetic forecast", "scenes":report, "timings":timings, "requests":requests},
            indent=2),encoding="utf-8")
        rows = "\n".join(f'<section><h2>{name.replace("-", " ")}</h2><div class="pair">'
                         f'<img src="{name}-classic.png" alt="Classic">'
                         f'<img src="{name}-enhanced.png" alt="Enhanced">'
                         f'<img src="{name}-atmospheric.png" alt="Atmospheric"></div></section>'
                         for name in scenes)
        (output/"review.html").write_text("""<!doctype html><meta charset="utf-8">
<title>Atmospheric Sky View comparisons</title>
<style>body{font:16px system-ui;margin:1.5rem;background:#10192d;color:#eef3fc}
.pair{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:1rem}
img{width:100%;height:auto}a{color:#92d8ff}</style>
<h1>Atmospheric Sky View comparisons</h1>
<p>Praia de Santa Rita Sul, synthetic forecast. Classic, Enhanced, and Atmospheric from left to right.</p>
<p><a href="measurements.json">Scene inputs and timing measurements</a></p>
<p><a href="dashboard-translucency.png">Dashboard translucency and expanded Wind tile</a></p>
""" + rows,encoding="utf-8")
        print("ATMOSPHERIC_COLOUR", {"scenes":len(report),"timings":timings,"requests":requests},flush=True)
    finally:
        client.call("Page.removeScriptToEvaluateOnNewDocument",{"identifier":probe})
        run("localStorage.clear()")
