"""Reproduce the reported iPhone forecast in the production Sky View."""
import base64
import json


def check_atmospheric_phone_review(client, wait_for, origin, bootstrap, output):
    instant = 1798127343000
    # Inversion of the application's solar calculation at the supplied
    # instant and direction, rather than a reported GPS coordinate.
    bootstrap = bootstrap.replace("2026-11-08T12:08:00Z","2026-12-22T17:40:07Z")
    bootstrap = bootstrap.replace("Date.now=()=>serviceProbe.now;", """
        Date.now=()=>serviceProbe.now;
        localStorage.setItem('praiasDePortugalDashboardOrigin',JSON.stringify({version:1,type:'gps',
            latitude:38.73288258460047,longitude:-9.140069547770052,placeName:'iPhone replay',
            timeZone:'Europe/Lisbon',capturedAt:serviceProbe.now}));
    """)
    bootstrap = bootstrap.replace("if(serviceProbe.followClock)", """
        payload.current.time='2026-12-22T17:40';
        payload.hourly.time=Array.from({length:72},(_,i)=>new Date(Date.UTC(2026,11,22,i)).toISOString().slice(0,16));
        for(const [field,values] of Object.entries(payload.hourly)) {
            if(field!=='time') payload.hourly[field]=Array(72).fill(values[0]);
        }
        payload.hourly.cloud_cover=Array(72).fill(6);
        payload.hourly.weather_code=Array(72).fill(0);
        payload.hourly.visibility=Array(72).fill(41780);
        for(const layer of ['low','mid','high']) payload.hourly['cloud_cover_'+layer]=Array(72).fill(0);
        if(serviceProbe.followClock)
    """)
    run=client.evaluate
    probe=client.call("Page.addScriptToEvaluateOnNewDocument",{"source":bootstrap})["identifier"]
    output.mkdir(parents=True,exist_ok=True)
    reports={}
    try:
        for name,width,height,scale,mobile in (("desktop",1280,900,1,False),("phone-viewport",428,815,3,True)):
            client.call("Emulation.setDeviceMetricsOverride",
                        {"width":width,"height":height,"deviceScaleFactor":scale,"mobile":mobile})
            client.call("Page.navigate",{"url":origin+"/index.html?dev&iphone-exact"})
            wait_for(client,"document.readyState==='complete' && typeof appState!=='undefined' && "
                     "typeof restoreDashboardGps==='function'")
            if not run("getDashboardLocation()?.isGps"):
                run("""restoreDashboardGps({latitude:38.73288258460047,longitude:-9.140069547770052,
                    placeName:'iPhone replay',timeZone:'Europe/Lisbon',capturedAt:serviceProbe.now});null""")
            try:
                wait_for(client,"typeof currentDashboardData!=='undefined' && currentDashboardData?.weather && "
                         "getDashboardLocation()?.isGps && !!document.querySelector('[data-sim-sky-report]')")
            except AssertionError as error:
                raise AssertionError(run("""({location:getDashboardLocation(),page:appState.currentPage,
                   weather:currentDashboardData?.weatherStatus?.freshness, status:currentDashboardData?.beach,
                   settings:appState.settings.startupBeach, now:serviceProbe.now, requests:serviceProbe.weatherRequests,
                   debug:!!document.querySelector('[data-sim-sky-report]')})""")) from error
            run("skyRenderingEngineSelect.value='atmospheric';skyRenderingEngineSelect.dispatchEvent(new Event('change'));"
                "skyAnimationToggle.checked=false;skyAnimationToggle.dispatchEvent(new Event('change'));"
                f"setCelestialSimulatorTime(new Date({instant}),false)")
            wait_for(client,"getLiveSkyDeviceDiagnostics()?.rendering?.effectiveEngine==='atmospheric' && "
                     "getLiveSkyDeviceDiagnostics()?.backdrop?.upperRGB?.join(',')==='63,89,123'")
            with_clouds=run("getLiveSkyDeviceDiagnostics()")
            run("skyCloudsToggle.checked=false;skyCloudsToggle.dispatchEvent(new Event('change'))")
            wait_for(client,"getLiveSkyDeviceDiagnostics()?.backdrop?.upperRGB?.join(',')==='63,89,123'")
            run("document.fonts.ready.then(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve()))))")
            report=run("getLiveSkyDeviceDiagnostics()")
            report["cloudToggleControl"]={"enabled":with_clouds["rendering"],
                "disabled":report["rendering"],"canvasRGBWithClouds":with_clouds["backdrop"]["upperRGB"]}
            assert report["backdrop"]["upperRGB"]==with_clouds["backdrop"]["upperRGB"]
            assert report["displayInstantMs"]==instant and report["weather"]=={"cover":6,"weatherCode":0,"visibility":41780}, report
            assert abs(report["appearance"]["solarElevation"]-13.156393069288427)<1e-8, report
            assert abs(report["appearance"]["solarAzimuth"]-224.71681839199283)<1e-8, report
            png=client.call("Page.captureScreenshot",{"format":"png"})["data"]
            (output/(name+".png")).write_bytes(base64.b64decode(png))
            points={key:data["viewportPoint"] for key,data in report["backdrop"]["samples"].items()}
            points.update({"appAt"+key.title():[2,point[1]] for key,point in points.items()})
            # Read the browser screenshot separately from the source canvas.
            def sample(png):
                return run("""(async ([png,points,dpr])=>{
                const image=new Image();
                image.src='data:image/png;base64,'+png;
                await image.decode();
                const canvas=document.createElement('canvas');
                canvas.width=image.width;canvas.height=image.height;
                const ctx=canvas.getContext('2d');
                ctx.drawImage(image,0,0);
                return Object.fromEntries(Object.entries(points).map(([name,[x,y]])=>
                    [name,[...ctx.getImageData(Math.round(x*dpr),Math.round(y*dpr),1,1).data].slice(0,3)]));
            })("""+json.dumps([png,points,scale])+")")
            report["edgeScreenshotRGB"] = sample(png)
            assert report["layers"][[layer and layer["node"] for layer in report["layers"]].index("sky-mobile-clouds")]["display"] == "none"
            counts=run("[serviceProbe.weatherRequests,serviceProbe.marineRequests,serviceProbe.regionalRequests]")
            run("document.querySelector('[data-sim-sky-report]').click()")
            exported=run("JSON.parse(document.querySelector('[data-sim-sky-report-output]').value)")
            assert exported["comparison"]["canvasSwatchRGB"]==[63,89,123]
            assert exported["comparison"]["copyScaledBackingPixelRGB"]==[63,89,123]
            assert exported["comparison"]["copyScaledCSSSize"]==[
                round(report["backdrop"]["cssWidth"]),round(report["backdrop"]["cssHeight"])]
            run("""(() => {
                const toggle=document.querySelector('[data-sky-review-layer="decorations"]');
                toggle.checked=true;toggle.dispatchEvent(new Event('change',{bubbles:true}));
            })()""")
            assert run("document.body.dataset.skyReviewIsolation==='decorations'")
            run("new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve())))")
            isolated=client.call("Page.captureScreenshot",{"format":"png"})["data"]
            report["edgeIsolatedScreenshotRGB"]=sample(isolated)
            assert max(abs(a-b) for a,b in zip(report["edgeIsolatedScreenshotRGB"]["upper"],[63,89,123]))<=2
            (output/(name+"-isolated.png")).write_bytes(base64.b64decode(isolated))
            run("document.querySelector('[data-sky-review-close]').click()")
            assert run("!document.body.hasAttribute('data-sky-review-isolation') && previewErrors.length===0")
            assert run("[serviceProbe.weatherRequests,serviceProbe.marineRequests,serviceProbe.regionalRequests]")==counts
            reports[name]=report
        assert reports["desktop"]["backdrop"]["upperRGB"]==reports["phone-viewport"]["backdrop"]["upperRGB"]
        (output/"reproduction.json").write_text(json.dumps(reports,indent=2),encoding="utf-8")
        print("PASS: reported iPhone forecast replays at RGB 63/89/123 and developer controls restore the live view",flush=True)
    finally:
        client.call("Page.removeScriptToEvaluateOnNewDocument",{"identifier":probe})
        run("localStorage.clear()")
        client.call("Emulation.setDeviceMetricsOverride",
                    {"width":1280,"height":900,"deviceScaleFactor":1,"mobile":False})
