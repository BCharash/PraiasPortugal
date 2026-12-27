"""Cloudless twilight captures through the production celestial simulator."""
import base64
import json


SOLAR_ELEVATIONS = (5, 3, 1, .01, 0, -.01, -.5, -1, -2, -3, -4, -6, -9, -11.99, -12.01, -12, -15, -18)


def check_atmospheric_twilight(client, wait_for, origin, bootstrap, output, enforce=True):
    def run(script):
        return client.evaluate(script)

    bootstrap = bootstrap.replace("'praia-de-santa-rita-norte'", "'praia-de-santa-rita-sul'")
    bootstrap = bootstrap.replace("2026-11-08T12:08:00Z", "2026-12-22T12:08:00Z")
    bootstrap = bootstrap.replace("if(serviceProbe.followClock)", """
        payload.current.time='2026-12-22T12:00';
        payload.hourly.time=Array.from({length:48},(_,i)=>new Date(Date.UTC(2026,11,22,i)).toISOString().slice(0,16));
        for(const [field,values] of Object.entries(payload.hourly)) {
            if(field!=='time') payload.hourly[field]=Array(48).fill(values[0]);
        }
        for(const field of ['cloud_cover','cloud_cover_low','cloud_cover_mid','cloud_cover_high','weather_code']) {
            payload.hourly[field]=Array(48).fill(0);
            payload.current[field]=0;
        }
        payload.hourly.visibility=Array(48).fill(35000);
        payload.current.visibility=35000;
        if(serviceProbe.followClock)
    """)
    probe = client.call("Page.addScriptToEvaluateOnNewDocument", {"source":bootstrap})["identifier"]
    output.mkdir(parents=True,exist_ok=True)
    client.call("Emulation.setDeviceMetricsOverride",
                {"width":1280,"height":900,"deviceScaleFactor":1,"mobile":False})
    try:
        client.call("Page.navigate",{"url":origin+"/index.html?dev&twilight-check"})
        wait_for(client,"typeof currentDashboardData!=='undefined' && currentDashboardData?.weather && !currentDashboardData.marinePending")
        run("""(() => {
            const {latitude,longitude}=currentDashboardData.beach;
            window.twilightAltitude = time => calculateSolarPosition(new Date(time),latitude,longitude,0).altitude;
            window.twilightInstant = (angle,rising) => {
                let low=Date.UTC(2026,11,22,rising ? 3 : 13);
                let high=Date.UTC(2026,11,22,rising ? 10 : 23);
                for(let i=0;i<36;i++) {
                    const mid=(low+high)/2;
                    if ((twilightAltitude(mid)<angle) === rising) low=mid;
                    else high=mid;
                }
                return Math.round((low+high)/2000)*1000;
            };
            window.twilightSet = (angle,rising) => setCelestialSimulatorTime(
                new Date(twilightInstant(angle,rising)),false);
            window.twilightReady = () => document.fonts.ready.then(() => new Promise(resolve =>
                requestAnimationFrame(() => requestAnimationFrame(() => resolve()))));
            window.twilightCapture = () => {
                const canvas=celestialSky.querySelector('.atmospheric-sky-backdrop:not([hidden])');
                const data=canvas?.getContext('2d').getImageData(0,0,canvas.width,canvas.height).data;
                return {diag:getLiveSkyAppearanceDiagnostics(), rgb:data ? Array.from(data) : null,
                    legacy:document.body.style.getPropertyValue('--live-sky-gradient'),
                    time:window.celestialSimulatorTime.toISOString()};
            };
            skyAnimationToggle.checked=false;
            skyAnimationToggle.dispatchEvent(new Event('change'));
            skyPlanetsToggle.checked=false;
            skyPlanetsToggle.dispatchEvent(new Event('change'));
        })()""")

        def mode(engine):
            run(f"skyRenderingEngineSelect.value='{engine}';"
                "skyRenderingEngineSelect.dispatchEvent(new Event('change'))")
            wait_for(client,f"getLiveSkyRenderingDiagnostics().effectiveEngine==='{engine}'")

        def png(name):
            run("twilightReady()")
            shot = client.call("Page.captureScreenshot",{"format":"png"})["data"]
            (output/(name+".png")).write_bytes(base64.b64decode(shot))

        mode("atmospheric")
        run("twilightSet(5,false)")
        wait_for(client,"getLiveSkyAppearanceDiagnostics()?.assetState==='ready'")
        wait_for(client,"serviceProbe.regionalRequests===1")
        counts = run("[serviceProbe.weatherRequests,serviceProbe.marineRequests,serviceProbe.regionalRequests]")
        snapshots = {}
        for angle in SOLAR_ELEVATIONS:
            run(f"twilightSet({angle},false)")
            run("twilightReady()")
            snapshot = run("twilightCapture()")
            assert abs(snapshot["diag"]["solarElevation"]-angle) < .02, snapshot["diag"]
            snapshots[str(angle)] = snapshot
            if angle in (5,1,0,-1,-3,-6,-9,-12,-15,-18):
                png(f"{angle}-atmospheric")
                mode("enhanced")
                png(f"{angle}-enhanced")
                mode("atmospheric")
        for angle in reversed(SOLAR_ELEVATIONS):
            run(f"twilightSet({angle},false)")
            run("twilightReady()")
            assert run("twilightCapture()") == snapshots[str(angle)], angle

        def max_pixel_delta(a,b):
            return max(abs(left-right) for left,right in zip(snapshots[str(a)]["rgb"],snapshots[str(b)]["rgb"]))

        # Exercise the actual Play sunrise/sunset controls. Advance their
        # existing timer at one simulated second per tick without wall waits.
        playback = {}
        for event in ("sunrise","sunset"):
            playback[event] = run(f"""(() => {{
                twilightSet(0,{str(event=="sunrise").lower()});
                const timer=window.setInterval, now=performance.now.bind(performance);
                let tick, elapsed=0;
                try {{
                    window.setInterval=(callback) => {{tick=callback;return 0;}};
                    performance.now=()=>elapsed;
                    document.querySelector('[data-sim-event="{event}"]').click();
                    const states=[getLiveSkyAppearanceDiagnostics()?.solarElevation];
                    for(let i=0;i<160 && celestialSimulatorRunning;i++) {{
                        elapsed+=250;
                        tick();
                        states.push(getLiveSkyAppearanceDiagnostics()?.solarElevation);
                    }}
                    return states;
                }} finally {{
                    window.setInterval=timer;
                    performance.now=now;
                    stopCelestialSimulatorRun();
                }}
            }})()""")
            elevations = playback[event]
            assert len(elevations) > 20 and all(value is not None for value in elevations), event
            direction = 1 if event=="sunrise" else -1
            assert direction*(elevations[-1]-elevations[0]) > .1, event
            progression = run(f"""(() => {{
                const rising={str(event=="sunrise").lower()};
                twilightSet(rising ? -18.1 : 5,rising);
                const timer=window.setInterval;
                let tick;
                try {{
                    window.setInterval=(callback) => {{tick=callback;return 0;}};
                    startCelestialSimulatorRun();
                    const angles=[getLiveSkyAppearanceDiagnostics().solarElevation];
                    for(let i=0;i<180;i++) {{
                        tick();
                        const angle=getLiveSkyAppearanceDiagnostics().solarElevation;
                        angles.push(angle);
                        if(rising ? angle>=5 : angle<=-18) break;
                    }}
                    return angles;
                }} finally {{
                    window.setInterval=timer;
                    stopCelestialSimulatorRun();
                }}
            }})()""")
            assert all(direction*(after-before)>0 for before,after in zip(progression,progression[1:])), event
            assert progression[-1] >= 5 if direction == 1 else progression[-1] <= -18, event
            playback[event] = {"contacts":elevations,"fullTwilight":progression}
        report = {"zeroMaxChannelDelta":max_pixel_delta(.01,-.01),
                  "nauticalMaxChannelDelta":max_pixel_delta(-11.99,-12.01),
                  "snapshots":snapshots,"eventPlayback":playback}
        (output/"twilight.json").write_text(json.dumps(report,separators=(",",":")),encoding="utf-8")
        print("TWILIGHT_CONTINUITY", {key:value for key,value in report.items() if key.endswith("Delta")},flush=True)
        if enforce:
            assert report["zeroMaxChannelDelta"] <= 4, report["zeroMaxChannelDelta"]
            assert report["nauticalMaxChannelDelta"] <= 3, report["nauticalMaxChannelDelta"]
        assert run("[serviceProbe.weatherRequests,serviceProbe.marineRequests,serviceProbe.regionalRequests]") == counts
        assert run("previewErrors.length===0")
    finally:
        client.call("Page.removeScriptToEvaluateOnNewDocument",{"identifier":probe})
        run("localStorage.clear()")
