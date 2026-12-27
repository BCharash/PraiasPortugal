"""Use the production SVG, CSS and disk renderer to check the solar mask."""

import base64
import json


def check_atmospheric_solar_mask(client, wait_for, origin, bootstrap, output):
    run = client.evaluate
    probe = client.call("Page.addScriptToEvaluateOnNewDocument", {"source":bootstrap})["identifier"]
    output.mkdir(parents=True, exist_ok=True)

    def frame():
        return run("new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve())))")

    def png(width, height):
        return client.call("Page.captureScreenshot", {"format":"png","clip":{
            "x":0,"y":0,"width":width,"height":height,"scale":1
        }})["data"]

    try:
        client.call("Emulation.setDeviceMetricsOverride",
                    {"width":960,"height":800,"deviceScaleFactor":1,"mobile":False})
        client.call("Page.navigate",{"url":origin+"/index.html?dev&solar-mask"})
        wait_for(client,"typeof currentDashboardData!=='undefined' && currentDashboardData?.weather && "
                 "document.querySelector('.sun-position') && !!document.querySelector('[data-sim-event=sunset]')")

        def engine(name):
            run(f"skyRenderingEngineSelect.value='{name}';"
                "skyRenderingEngineSelect.dispatchEvent(new Event('change'))")

        for name in ("classic","enhanced","atmospheric"):
            engine(name)
            assert run("celestialSky.hasAttribute('data-atmospheric-sun')") == (name == "atmospheric")
            assert run("getComputedStyle(document.querySelector('.atmospheric-solar-trajectory')).maskImage"
                       "==='none'") == (name != "atmospheric")
        for enabled in (False,True):
            run(f"skyAtmosphereToggle.checked={str(enabled).lower()};"
                "skyAtmosphereToggle.dispatchEvent(new Event('input'))")
            run("skyAtmosphereToggle.dispatchEvent(new Event('change'))")
            assert run("celestialSky.hasAttribute('data-atmospheric-sun')") == enabled
        geometry = """
            (() => {
                const marker = document.querySelector('.sun-position');
                const mask = document.querySelector('.atmospheric-solar-cutout');
                const spec = node=>['cx','cy','r'].map(key=>node.getAttribute(key)).join('/');
                if (spec(marker)!==spec(mask)) throw Error('Mask and marker geometry differ');
                const a=marker.getBoundingClientRect();
                return {source:spec(marker),bounds:[a.left,a.top,a.width,a.height],parked:!!marker.closest('[data-solar-parked]')};
            })()
        """
        times = [11,12,15,17,19]

        def seek(hour):
            run(f"setCelestialSimulatorTime(new Date(Date.UTC(2026,10,8,{hour})),false)")
            frame()
            return run(geometry)

        forward = {hour:seek(hour) for hour in times}
        assert len({entry["source"] for entry in forward.values()}) > 3
        assert not forward[12]["parked"] and forward[19]["parked"]
        for hour in reversed(times):
            assert seek(hour) == forward[hour], hour
        seek(12)
        run("skySunToggle.checked=false;skySunToggle.dispatchEvent(new Event('change'))")
        assert run("getComputedStyle(document.querySelector('path[data-dashboard-reading=sunPath]')).display") == "none"
        run("skySunToggle.checked=true;skySunToggle.dispatchEvent(new Event('change'))")
        assert run("getComputedStyle(document.querySelector('path[data-dashboard-reading=sunPath]')).display") != "none"
        (output/"production-sky.png").write_bytes(base64.b64decode(
            client.call("Page.captureScreenshot",{"format":"png"})["data"]))
        assert run("""(() => {
            const interval=window.setInterval, clock=performance.now;
            let tick, time=0;
            try {
                window.setInterval=(callback)=>{tick=callback;return 0;};
                performance.now=()=>time;
                document.querySelector('[data-sim-event=sunset]').click();
                const hidden=()=>getComputedStyle(document.querySelector('.atmospheric-solar-trajectory')).display==='none';
                if(!hidden()) return false;
                time+=120000;
                tick();
                return !hidden() && !celestialSky.hasAttribute('data-sunset-playback');
            } finally {
                window.setInterval=interval;performance.now=clock;
                stopCelestialSimulatorRun();
            }
        })()""")
        responsive = {}
        for orientation,width,height,angle in (("portrait",428,860,0),("landscape",860,428,90)):
            client.call("Emulation.setDeviceMetricsOverride",{"width":width,"height":height,
                        "deviceScaleFactor":3,"mobile":True,
                        "screenOrientation":{"type":orientation+"Primary","angle":angle}})
            responsive[orientation] = seek(12)
            (output/(f"production-{orientation}.png")).write_bytes(base64.b64decode(
                client.call("Page.captureScreenshot",{"format":"png"})["data"]))
        assert responsive["portrait"]["bounds"] != responsive["landscape"]["bounds"], responsive
        client.call("Emulation.setDeviceMetricsOverride",
                    {"width":960,"height":800,"deviceScaleFactor":1,"mobile":False})
        seek(12)

        # Isolate a production SVG in a fixture with a controlled backing and
        # rendered cloud alpha. Cross the same projected circle with several
        # stroke directions so an illuminated disk cannot hide a mask defect.
        run("""(() => {
            const original=document.getElementById('celestialSky');
            original.remove();
            window.scrollTo(0,0);
            const mount=document.createElement('div');
            mount.id='celestialSky';
            mount.setAttribute('data-atmospheric-sun','');
            mount.setAttribute('data-atmospheric-sky','');
            Object.assign(mount.style,{position:'fixed',left:'0',top:'0',zIndex:'1000000',
                background:'repeating-linear-gradient(15deg,#122844 0px 4px,#306171 4px 8px)',
                isolation:'isolate',width:'300px',height:'260px',overflow:'hidden'});
            const weather=latestCelestialWeather;
            const clock=environmentContext.clock(Date.UTC(2026,10,8,12));
            const state=getCelestialState(weather,clock);
            mount.innerHTML=renderCelestialGraphic(state,weather,300,260,0);
            Object.assign(mount.firstElementChild.style,{position:'relative',zIndex:'2'});
            const marker=mount.querySelector('.sun-position');
            const path=mount.querySelector('path[data-dashboard-reading=sunPath]');
            const [x,y]=['cx','cy'].map(key=>Number(marker.getAttribute(key)));
            path.setAttribute('d',`M${x-55} ${y}h110 M${x-40} ${y-32}l80 64 M${x-24} ${y+48}l48 -96`);
            path.removeAttribute('stroke-dasharray');
            path.setAttribute('stroke','#ff4060');
            path.setAttribute('opacity','1');
            path.style.setProperty('display','inline','important');
            const cloud=document.createElement('canvas');
            cloud.width=300;cloud.height=260;
            Object.assign(cloud.style,{position:'absolute',inset:'0',width:'100%',height:'100%',zIndex:'0'});
            mount.prepend(cloud);
            document.body.append(mount);
            const ctx=cloud.getContext('2d');
            const disk=createAtmosphericSolarDisk(mount);
            const gas={rgb:[2500,1000,-60],skyRgb:[900,500,200],luminance:1243.168,
                exposure:.0015,model:'lab07c-matched'};
            window.solarMaskFixture={mount,path,marker,disk,gas,pixel(x) {
                const canvas=mount.querySelector('.atmospheric-solar-disk');
                return Array.from(canvas.getContext('2d').getImageData(x,16,1,1).data);
            },paint(kind) {
                ctx.clearRect(0,0,300,260);
                if (kind==='partial') {
                    ctx.fillStyle='#618694';
                    ctx.fillRect(0,0,x,260);
                } else if (kind!=='clear') {
                    let alpha=1;
                    if(typeof kind==='number') alpha=1-kind/255;
                    for(let i=0;i<300;i+=6) {
                        ctx.fillStyle=i%12 ? `rgba(97,134,148,${alpha})` : `rgba(75,117,131,${alpha})`;
                        ctx.fillRect(i,0,6,260);
                    }
                }
                disk.update(gas,{canvas:cloud},1);
                return disk.getDiagnostics();
            }};
        })()""")
        assert run("solarMaskFixture.paint('clear').meanVisualTransmission") == 1
        clear_pixel = run("solarMaskFixture.pixel(24)")
        assert clear_pixel[3] == 255, clear_pixel
        partial = run("solarMaskFixture.paint('partial')")
        assert .4 < partial["meanVisualTransmission"] < .6 and partial["markerState"] == "visible", partial
        assert run("solarMaskFixture.pixel(24)") == clear_pixel
        assert run("solarMaskFixture.pixel(8)")[3] == 0
        assert run("solarMaskFixture.paint('overcast').markerState") == "obscured"
        assert run("solarMaskFixture.pixel(24)")[3] == 0
        assert run("solarMaskFixture.paint(2).markerState") == "obscured"
        assert run("solarMaskFixture.paint(5).markerState") == "visible"
        assert run("solarMaskFixture.paint(2).markerState") == "visible"
        assert run("solarMaskFixture.paint(0).markerState") == "obscured"
        assert run("solarMaskFixture.paint('clear').markerState") == "visible"
        # Isolate the SVG when comparing screenshots so canvas emission cannot
        # cover an arc pixel. Its state attributes still come from real paints.
        run("solarMaskFixture.mount.querySelector('.atmospheric-solar-disk').style.visibility='hidden'")
        compare = """(async ([masked,unmasked,absent,box,width,height,stroke])=>{
            async function pixels(data) {
                const image=new Image();
                image.src='data:image/png;base64,'+data;
                await image.decode();
                const canvas=document.createElement('canvas');
                canvas.width=image.width;canvas.height=image.height;
                const context=canvas.getContext('2d');
                context.drawImage(image,0,0);
                return {width:image.width,height:image.height,rgba:context.getImageData(0,0,image.width,image.height).data};
            }
            const [a,b,c]=await Promise.all([masked,unmasked,absent].map(pixels));
            const [left,top,w,h]=box, rx=w/2, ry=h/2;
            const scaleX=a.width/width, scaleY=a.height/height;
            const differs=(one,two,i)=>one.rgba[i]!==two.rgba[i] || one.rgba[i+1]!==two.rgba[i+1] || one.rgba[i+2]!==two.rgba[i+2];
            let interior=0, baselineInterior=0, exterior=0, exteriorChanges=0;
            for(let y=0;y<a.height;y++) for(let x=0;x<a.width;x++){
                const dx=(x+.5)/scaleX-left-rx, dy=(y+.5)/scaleY-top-ry;
                const norm=Math.hypot(dx/rx,dy/ry);
                const distance=(norm-1)*Math.min(rx,ry);
                const i=(y*a.width+x)*4;
                if(distance<=stroke/2){
                    interior+=differs(a,c,i);
                    baselineInterior+=differs(b,c,i);
                } else if (distance>stroke/2+2) {
                    exterior+=differs(b,c,i);
                    exteriorChanges+=differs(a,b,i);
                }
            }
            return {interior,baselineInterior,exterior,exteriorChanges,dpr:scaleX};
        })"""
        reports = {}
        for dpr, width, height in ((1,300,260),(2,240,290),(3,340,235)):
            client.call("Emulation.setDeviceMetricsOverride",
                        {"width":960,"height":800,"deviceScaleFactor":dpr,"mobile":False})
            run(f"Object.assign(solarMaskFixture.mount.style,{{width:'{width}px',height:'{height}px'}})")
            for coverage, stroke in (("clear",1),("partial",1),("overcast",2)):
                run(f"solarMaskFixture.paint('{coverage}')")
                state = run("""(() => {
                    const {marker,path}=solarMaskFixture;
                    const rect=marker.getBoundingClientRect();
                    const style=getComputedStyle(marker);
                    return {stroke:parseFloat(style.strokeWidth),fill:style.fill,
                        box:[rect.left,rect.top,rect.width,rect.height],
                        mask:getComputedStyle(path.parentElement).maskImage};
                })()""")
                assert state["stroke"] == stroke and state["mask"] != "none", state
                assert (state["fill"] == "none") == (coverage == "overcast"), state
                frame()
                masked = png(width,height)
                run("solarMaskFixture.path.parentElement.style.mask='none'")
                frame()
                unmasked = png(width,height)
                run("solarMaskFixture.path.style.visibility='hidden'")
                frame()
                absent = png(width,height)
                run("solarMaskFixture.path.style.visibility='';solarMaskFixture.path.parentElement.style.mask=''")
                report = run(compare+"("+json.dumps([masked,unmasked,absent,state["box"],width,height,stroke])+")")
                name = f"dpr{dpr}-{coverage}"
                if not report["baselineInterior"] or not report["exterior"] or report["interior"] or report["exteriorChanges"]:
                    (output/(name+"-unmasked.png")).write_bytes(base64.b64decode(unmasked))
                    (output/(name+"-absent.png")).write_bytes(base64.b64decode(absent))
                reports[name] = report
                (output/(name+".png")).write_bytes(base64.b64decode(masked))
                assert report["dpr"] == dpr and report["baselineInterior"] > 0 and report["exterior"] > 0, (state,report)
                assert report["interior"] == 0 and report["exteriorChanges"] == 0, (dpr,coverage,state,report)
                if coverage == "overcast":
                    run("document.body.dataset.skySunPosition='false'")
                    assert run("getComputedStyle(solarMaskFixture.path.parentElement).maskImage") == "none"
                    run("solarMaskFixture.paint('clear')")
                    assert run("getComputedStyle(solarMaskFixture.path.parentElement).maskImage") != "none"
                    run("document.body.dataset.skySunPosition='true'")
        (output/"solar-mask.json").write_text(json.dumps({"pixelChecks":reports,"responsive":responsive},indent=2),
                                            encoding="utf-8")
        print("PASS: nine solar-mask screenshot comparisons at DPR 1/2/3, forward/reverse scrubs and sunset suppression",
              flush=True)
    finally:
        client.call("Page.removeScriptToEvaluateOnNewDocument",{"identifier":probe})
