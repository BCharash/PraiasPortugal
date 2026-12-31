// Real browser startup/navigation and narrow-screen checks; all providers mocked.
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const os = require('node:os');
const http = require('node:http');
const {spawn} = require('node:child_process');
const wait = ms => new Promise(resolve => setTimeout(resolve,ms));

function fixture(liveSatellite,productionSatellite) {
    window.fixtureGpsCalls = 0;
    window.fixturePlaceCalls = 0;
    window.fixtureGpsFix = {latitude:41.153,longitude:-8.62};
    Object.defineProperty(navigator,'geolocation',{value:{getCurrentPosition(resolve) {
        window.fixtureGpsCalls++;
        resolve({coords:window.fixtureGpsFix});
    }}});
    if (productionSatellite && !sessionStorage.getItem('blockProductionSatellite')) return;
    const fetchResource = window.fetch;
    window.fetch = (input,options) => {
        const url = new URL(input,location.href);
        if (productionSatellite) {
            if (url.hostname==='praias-clouds.devbillec.workers.dev')
                return Promise.reject(new TypeError('Satellite endpoint unavailable for fallback test'));
            return fetchResource(input,options);
        }
        if (url.origin === location.origin) return fetchResource(input,options);
        if (liveSatellite && url.hostname === 'praias-clouds.devbillec.workers.dev') {
            const stamp = window.fixtureSatelliteTime ??= Date.now()-60000;
            const base = '/research-local/knmi-live-preview/';
            if (url.pathname.endsWith('/manifest')) return Promise.resolve(Response.json({
                schemaVersion:1,definitionUrl:'/grid/v1/definition',observation:{
                    id:String(stamp),observedAtMs:stamp,url:'/grid/v1/frame',
                    encoding:'praias-b5c173-planar-gzip-v1',responseBinding:'praias-grid-v1'
                }
            }));
            if (url.pathname.endsWith('/definition')) return fetchResource(base+'definition.json');
            if (url.pathname.endsWith('/frame')) {
                window.fixtureGridDownloads = (window.fixtureGridDownloads ?? 0)+1;
                return fetchResource(base+'frame.gz').then(async response=>new Response(await response.arrayBuffer(),
                    {headers:{'X-Observed-At-Ms':String(stamp),'X-Praias-Grid-Id':'b5c173-regional-v1'}}));
            }
        }
        if (url.hostname === 'nominatim.openstreetmap.org') {
            window.fixturePlaceCalls++;
            return Promise.resolve(new Response(JSON.stringify({address:{neighbourhood:'Cedofeita',city:'Porto'}})));
        }
        return Promise.resolve(new Response(null,{status:503}));
    };
}

function summarizeGeometry(standard,reconstructed) {
    const bands = samples=>[samples.filter(s=>s.distanceKm<12).length,
        samples.filter(s=>s.distanceKm>=12 && s.distanceKm<30).length,
        samples.filter(s=>s.distanceKm>=30 && s.distanceKm<80).length,
        samples.filter(s=>s.distanceKm>=80).length];
    const local = plan=>plan.drawOrder.filter(item=>item.source==='procedural-forecast');
    const satellite = reconstructed.drawOrder.filter(item=>item.source==='satellite');
    const forecastDirectional = plan=>plan.drawOrder.filter(item=>item.source==='directional-forecast');
    const validBounds = ([a,b,c,d])=>a<c && b<d;
    const overlap = ([a,b,c,d],[e,f,g,h])=>Math.max(a,e)<Math.min(c,g) && Math.max(b,f)<Math.min(d,h);
    const exposed = satellite.filter(item=>validBounds(item.bounds));
    const laterLocal = item=>reconstructed.drawOrder.slice(reconstructed.drawOrder.indexOf(item)+1)
        .filter(later=>later.source==='procedural-forecast' && validBounds(later.bounds));
    const localIdentical = JSON.stringify(local(standard))===JSON.stringify(local(reconstructed));
    return {observedAt:new Date(reconstructed.observedAtMs).toISOString(),
        gridCells:reconstructed.candidateCounts,merge:reconstructed.merge,
        candidateBands:bands(reconstructed.satelliteCandidates),selectedBands:bands(reconstructed.selectedSatellite),
        standardLocalBands:bands(local(standard)),reconstructedLocalBands:bands(local(reconstructed)),localIdentical,
        standardDirectionalBands:bands(forecastDirectional(standard)),
        reconstructedDirectionalForecastBands:bands(forecastDirectional(reconstructed)),
        paintedSatelliteBands:bands(exposed),satelliteDrawn:satellite.length,
        selectedTopAtMostFive:reconstructed.selectedSatellite.filter(sample=>sample.topElevation<=5).length,
        paintedSatelliteWithLaterLocalOverlap:exposed.filter(item=>laterLocal(item).some(other=>overlap(item.bounds,other.bounds))).length,
        localMidpointAtLeast60:local(reconstructed).filter(item=>item.elevation>=60).length};
}

async function main() {
    const browserPath = process.argv[2];
    assert.ok(browserPath,'Usage: node tests/dashboard-location-browser.cjs <chromium-executable>');
    const root = path.resolve(__dirname,'..');
    const server = http.createServer(async (req,res) => {
        const url = new URL(req.url,'http://localhost');
        if (url.pathname === '/__fixture') {res.end('<!doctype html><title>Fixture</title>');return;}
        const file = path.resolve(root,'.' + (url.pathname === '/' ? '/index.html' : decodeURIComponent(url.pathname)));
        if (!file.startsWith(root + path.sep)) {res.writeHead(403);res.end();return;}
        try {
            const body = await fs.readFile(file);
            const type = {'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript',
                '.json':'application/json','.css':'text/css'}[path.extname(file)];
            res.writeHead(200,{'Content-Type':type || 'application/octet-stream'});res.end(body);
        } catch {res.writeHead(404);res.end();}
    });
    await new Promise(resolve => server.listen(0,'127.0.0.1',resolve));
    const localOrigin = 'http://127.0.0.1:' + server.address().port;
    const published = process.argv.includes('--knmi-published');
    const geometryAudit = process.argv.includes('--knmi-audit');
    const importReplay = process.argv.includes('--knmi-import');
    const productionSatellite = published || geometryAudit || importReplay || process.argv.includes('--knmi-production');
    const origin = productionSatellite ? 'https://bcharash.github.io/PraiasPortugal' : localOrigin;
    const profile = await fs.mkdtemp(path.join(os.tmpdir(),'praias-location-browser-'));
    const env = {...process.env};delete env.ELECTRON_RUN_AS_NODE;
    const browser = spawn(browserPath,['--headless=new','--disable-gpu','--no-first-run',
        '--remote-debugging-port=0','--user-data-dir='+profile,'about:blank'],{env,stdio:'ignore',windowsHide:true});
    let socket;
    try {
        let port;
        for(let i=0;i<80 && !port;i++) {
            await wait(100);
            try {port=(await fs.readFile(path.join(profile,'DevToolsActivePort'),'utf8')).split(/\s/)[0];} catch {}
        }
        assert.ok(port,'Browser debugging endpoint unavailable');
        const targets=await (await fetch(`http://127.0.0.1:${port}/json/list`)).json();
        socket=new WebSocket(targets.find(target=>target.type==='page').webSocketDebuggerUrl);
        await new Promise((resolve,reject)=>{socket.onopen=resolve;socket.onerror=reject;});
        const pending=new Map(), errors=[], replayRequests=[];let sequence=0;
        socket.onmessage=event=>{
            const message=JSON.parse(event.data);
            if(message.id) pending.get(message.id)?.(message);
            if(message.method==='Runtime.exceptionThrown') errors.push(message.params.exceptionDetails);
            if(message.method==='Fetch.requestPaused') {
                const {requestId,request:{url}} = message.params;
                const route=url.slice(origin.length);
                if (/knmi-replay\/|knmiReplay\.mjs/.test(route)) replayRequests.push(route);
                void (async()=>{
                    try {
                        if (published && route!=='/__fixture') {
                            await send('Fetch.continueRequest',{requestId});
                            return;
                        }
                        const asset=await fetch(localOrigin+route);
                        await send('Fetch.fulfillRequest',{requestId,responseCode:asset.status,
                            responseHeaders:[{name:'Content-Type',value:asset.headers.get('content-type') || 'text/html'}],
                            body:Buffer.from(await asset.arrayBuffer()).toString('base64')});
                    } catch (error) {
                        errors.push({text:error.message});
                        await send('Fetch.failRequest',{requestId,errorReason:'Failed'}).catch(()=>{});
                    }
                })();
            }
        };
        function send(method,params={}) {
            return new Promise((resolve,reject)=>{
                const id=++sequence;
                const timer=setTimeout(()=>{pending.delete(id);reject(Error('Timed out: '+method));},15000);
                pending.set(id,message=>{clearTimeout(timer);pending.delete(id);message.error?reject(Error(JSON.stringify(message.error))):resolve(message.result);});
                socket.send(JSON.stringify({id,method,params}));
            });
        }
        async function evaluate(expression) {
            const result=await send('Runtime.evaluate',{expression,awaitPromise:true,returnByValue:true});
            if(result.exceptionDetails) throw Error(result.exceptionDetails.exception?.description || result.exceptionDetails.text);
            return result.result.value;
        }
        async function poll(expression) {
            for(let i=0;i<160;i++) {let value;try{value=await evaluate(expression);}catch{} if(value)return value;await wait(75);}
            let detail;
            try {detail=await evaluate(`JSON.stringify({label:document.getElementById('dashboardLocationName')?.textContent,
                settings:typeof appState==='undefined'?null:appState.settings.startupBeach,
                selected:typeof appState==='undefined'?null:appState.selectedBeachId,
                location:typeof getDashboardLocation==='undefined'?null:getDashboardLocation()?.id,
                page:typeof appState==='undefined'?null:appState.currentPage})`);}catch{}
            const exceptions=errors.map(error=>error.exception?.description ?? error.text).join("\n");
            throw Error('Condition timed out: '+expression+' '+detail+(exceptions ? "\n"+exceptions : ""));
        }
        async function open(route,condition) {
            await send('Page.navigate',{url:origin+route});
            await poll(`location.href === ${JSON.stringify(origin+route)} && document.readyState === 'complete'`);
            if(condition) await poll(condition);
        }
        const label = name => `document.getElementById('dashboardLocationName').textContent === ${JSON.stringify(name)}`;
        await send('Page.enable');await send('Runtime.enable');
        const liveSatellite = process.argv.includes('--knmi-live');
        if (productionSatellite) await send('Fetch.enable',{patterns:[{urlPattern:origin+'/*'}]});
        await send('Page.addScriptToEvaluateOnNewDocument',{
            source:'('+fixture.toString()+')('+liveSatellite+','+productionSatellite+');'
        });
        await open('/__fixture');
        if (importReplay) {
            const island={version:1,type:'gps',latitude:37.74,longitude:-25.67,placeName:'Ponta Delgada',
                timeZone:'Atlantic/Azores',capturedAt:Date.now()};
            await evaluate(`localStorage.setItem('praiasDePortugalDashboardOrigin',${JSON.stringify(JSON.stringify(island))});
                localStorage.setItem('praiasDePortugalSettings',JSON.stringify({startupBeach:'last',startupPage:'dashboard',
                    language:'en',skyRenderingEngine:'atmospheric',atmosphericCloudRendering:'reconstructed'}));`);
            await open('/',label(island.placeName));
            assert.deepEqual(replayRequests,[]);
            await evaluate("document.getElementById('developerMode').click()");
            assert.deepEqual(replayRequests,[]);
            await send('DOM.enable');
            const {root:{nodeId}} = await send('DOM.getDocument');
            const {nodeId:fileInput} = await send('DOM.querySelector',{nodeId,selector:'#experimentalCloudReplayImport'});
            const recording = path.join(root,'data','knmi-replay','2026-12-30.json');
            await send('DOM.setFileInputFiles',{nodeId:fileInput,files:[recording]});
            const scene = 'liveSkyController.getCloudReplayScene()';
            const stamp = Date.parse('2026-12-30T16:20:00Z');
            const canvas = "document.querySelector('.preview-sky-enhanced-clouds')";
            await poll(`${canvas}?.dataset.replayFrame==='${stamp}/satellite-hybrid'`);
            const replayScene = await evaluate(scene);
            assert.equal(replayScene.beach.latitude,39.17118);
            assert.equal(replayScene.beach.timeZone,'Europe/Lisbon');
            assert.equal(replayScene.clock.instantMs,stamp);
            assert.equal(await evaluate(label(island.placeName)),true);
            assert.ok(await evaluate("document.getElementById('developerSceneStatus').textContent.includes('Santa Rita Sul')"));
            assert.equal(replayRequests.filter(url=>url.includes('knmi-replay/')).length,0);
            const solar = await evaluate('getLiveSkyAppearanceDiagnostics().solarElevation');
            await evaluate("document.getElementById('atmosphericCloudStandard').click()");
            await poll(`${canvas}?.dataset.replayFrame==='${stamp}/baseline'`);
            assert.equal(await evaluate('getLiveSkyAppearanceDiagnostics().solarElevation'),solar);
            assert.deepEqual(await evaluate(scene),replayScene);
            await evaluate(`(() => {
                const input=document.getElementById('experimentalCloudReplayImport');
                const transfer=new DataTransfer();
                transfer.items.add(new File(['{}'],'malformed.json',{type:'application/json'}));
                input.files=transfer.files;
                input.dispatchEvent(new Event('change'));
            })()`);
            await poll("document.getElementById('experimentalCloudStatus').textContent===translate('atmosphericReplayUnavailable')");
            assert.equal(await evaluate(scene),null);
            assert.equal(await evaluate(label(island.placeName)),true);
            await evaluate(`(() => {
                const replay=document.getElementById('experimentalCloudReplaySelect');
                replay.selectedIndex=2;
                replay.dispatchEvent(new Event('change'));
            })()`);
            await poll(`${scene}?.clock.instantMs===Date.parse('2026-12-27T11:00:00Z')`);
            assert.equal(replayRequests.filter(url=>url.includes('knmi-replay/')).length,1);
            const fixtureDirectory = path.join(root,'research-local','knmi-live-preview');
            await send('DOM.setFileInputFiles',{nodeId:fileInput,files:[
                ...['manifest.json','definition.json','frame.gz'].map(file=>path.join(fixtureDirectory,file)),
                path.join(root,'tests','fixtures','knmi-replay-baseline.json')
            ]});
            await poll(`${scene}?.clock.instantMs===${stamp}`);
            assert.equal(replayRequests.filter(url=>url.includes('knmi-replay/')).length,1);
            assert.deepEqual(errors.map(error=>error.exception?.description ?? error.text),[]);
            console.log('HTTPS PWA replay import, on-demand loading, recorded observer, synchronized modes and invalid-file fallback passed');
            return;
        }
        if (liveSatellite || productionSatellite) {
            if (liveSatellite) await send('Emulation.setDeviceMetricsOverride',{
                width:390,height:844,deviceScaleFactor:1,mobile:true
            });
            const gps={version:1,type:'gps',latitude:39.17118,longitude:-9.35859,placeName:'Santa Rita Sul',
                timeZone:'Europe/Lisbon',capturedAt:Date.now()};
            await evaluate(`localStorage.setItem('praiasDePortugalDashboardOrigin',${JSON.stringify(JSON.stringify(gps))});
                localStorage.setItem('praiasDePortugalSettings',JSON.stringify({startupBeach:'last',startupPage:'dashboard',
                    language:'en',skyRenderingEngine:'atmospheric',atmosphericCloudRendering:'reconstructed',
                    skyAnimation:${!geometryAudit}}));`);
            await open('/',label(gps.placeName));
            const status = "document.getElementById('experimentalCloudModeStatus').textContent";
            await poll(status+".includes('Live satellite observations in use')");
            const click = id=>evaluate(`document.getElementById('${id}').click()`);
            if (geometryAudit) {
                const reports = [];
                const audit = 'liveSkyController.getCloudGeometryAudit()';
                for (const [site,index] of [[gps,0],[gps,1],[gps,2],
                    [{...gps,latitude:39.13865,longitude:-9.37952,placeName:'Praia da Física test point'},1],
                    [{...gps,latitude:39.13865,longitude:-9.37952,placeName:'Praia da Física test point'},2]]) {
                    await evaluate(`localStorage.setItem('praiasDePortugalDashboardOrigin',${JSON.stringify(JSON.stringify(site))})`);
                    await open('/',label(site.placeName));
                    if (index) {
                        await click('developerMode');
                        await evaluate(`(() => {
                            const replay=document.getElementById('experimentalCloudReplaySelect');
                            replay.selectedIndex=${index};
                            replay.dispatchEvent(new Event('change'));
                        })()`);
                    }
                    await click('atmosphericCloudReconstructed');
                    await poll(`${audit}.selectedSatellite.length>0 && ${audit}.drawOrder.some(item=>item.source==='satellite')
                        && ${index ? audit+".observedAtMs===Date.parse('"+[null,'2026-12-30T16:20:00Z','2026-12-27T11:00:00Z'][index]+"')" : "true"}`);
                    const reconstructed = await evaluate(audit);
                    await click('atmosphericCloudStandard');
                    await poll(`${audit}.drawOrder.length && !${audit}.drawOrder.some(item=>item.source==='satellite')`);
                    const standard = await evaluate(audit);
                    reports.push({site:site.placeName,...summarizeGeometry(standard,reconstructed)});
                    if (index) await click('developerMode');
                }
                console.log(JSON.stringify(reports,null,2));
                return;
            }
            await click('atmosphericCloudStandard');
            await poll(status+".includes('available but not in use')");
            await click('atmosphericCloudReconstructed');
            await poll(status+".includes('Live satellite observations in use')");
            if (productionSatellite) {
                const delivery = await evaluate('liveSkyController.getSatelliteDelivery(getDashboardLocation())');
                assert.equal(delivery.replay,false);
                assert.ok(delivery.receivedAtMs>=delivery.observedAtMs);
                assert.ok(Date.now()-delivery.observedAtMs<=2700000);
                assert.equal(delivery.extent.south,37+1/120);
                assert.equal(delivery.extent.north,42-1/120);
                assert.equal(delivery.extent.west,-12+1/120);
                assert.equal(delivery.extent.east,-8-1/120);
                await evaluate("document.querySelector('#refreshDetails summary').click()");
                const details=await evaluate("document.getElementById('satelliteObservationDetails').textContent");
                assert.match(details,/Mainland Portugal coverage.*Observed.*UTC.*Retrieved.*UTC/);
                await evaluate("sessionStorage.setItem('blockProductionSatellite','true')");
                await open('/',label(gps.placeName));
                await poll(status+".includes('Satellite data delivery failed') && "+status+".includes('Forecast clouds in use')");
                await evaluate("sessionStorage.removeItem('blockProductionSatellite')");
                const island = {...gps,latitude:37.74,longitude:-25.67,placeName:'Ponta Delgada',timeZone:'Atlantic/Azores'};
                await evaluate(`localStorage.setItem('praiasDePortugalDashboardOrigin',${JSON.stringify(JSON.stringify(island))})`);
                await open('/',label(island.placeName));
                await poll(status+".includes('outside satellite coverage')");
                assert.equal(await evaluate("performance.getEntriesByType('resource').filter(entry => new URL(entry.name).hostname === 'praias-clouds.devbillec.workers.dev').length"),0);
                assert.equal(await evaluate('developerEnabled()'),false);
                console.log(JSON.stringify({productionSatellite:true,published,delivery,details,
                    forecastFallback:true,outsideCoverageWithoutRequest:true}));
                return;
            }
            assert.equal(await evaluate('fixtureGridDownloads'),1);
            assert.equal(await evaluate('developerEnabled()'),false);
            const switchState = "document.getElementById('developerModeSwitch').getAttribute('aria-checked')";
            assert.equal(await evaluate(switchState),'false');
            await click('developerModeSwitch');
            assert.equal(await evaluate('developerEnabled()'),true);
            assert.equal(await evaluate(switchState),'true');
            assert.equal(await evaluate("document.getElementById('developerMode').checked"),true);
            assert.equal(await evaluate("document.getElementById('developerPanel').hidden"),false);
            assert.equal(await evaluate("document.getElementById('dashboardPage').hidden"),false);
            await poll("!!document.querySelector('#developerPanel [data-sim-time]')");
            await evaluate(`(() => {
                const panel=document.getElementById('developerPanel');
                const celestial=panel.querySelector('[data-developer-group="celestial"]');
                const sunset=panel.querySelector('[data-developer-group="sunset"]');
                celestial.querySelector('summary').click();
                sunset.querySelector('summary').click();
                if (!celestial.open || !sunset.open) throw Error('Developer groups must open independently');
                celestial.querySelector('summary').click();
                if (celestial.open || !sunset.open) throw Error('Closing Celestial must preserve Sunset');
                celestial.open=true;
            })()`);
            const controls = await evaluate(`['[data-sim-date]','[data-sim-time]','[data-sim-jump]',
                '[data-sim-research-days]','[data-i18n="developerResearchDates"]'].map(selector=>
                    getComputedStyle(document.querySelector(selector)).color)`);
            assert.ok(controls.every(ink=>ink==='rgb(23, 39, 56)'),JSON.stringify(controls));
            await evaluate("stepCelestialSimulator(60)");
            assert.equal(await evaluate("location.search"),'');
            assert.equal(await evaluate("celestialSimulatorAdjusted"),true);
            assert.equal(await evaluate("document.getElementById('developerSceneStatus').hidden"),false);
            await evaluate("jumpCelestialSimulator('twilight-12',document.querySelector('[data-sim-event-status]'))");
            const elevation = await evaluate(`(() => {
                const {latitude,longitude}=getDashboardLocation();
                return calculateSolarPosition(celestialSimulatorTime,latitude,longitude,
                    getPortugalUtcOffsetSeconds(celestialSimulatorTime)).altitude;
            })()`);
            assert.ok(Math.abs(elevation+12)<0.02);
            await evaluate("document.querySelector('[data-sim-live]').click()");
            assert.equal(await evaluate("celestialSimulatorAdjusted"),false);
            await open('/',label(gps.placeName));
            assert.equal(await evaluate('developerEnabled()'),true);
            assert.equal(await evaluate("celestialSimulatorAdjusted"),false);
            await evaluate("stepCelestialSimulator(60)");
            await click('developerMode');
            assert.equal(await evaluate('developerEnabled()'),false);
            assert.equal(await evaluate(switchState),'false');
            assert.equal(await evaluate("document.getElementById('developerPanel').hidden"),true);
            assert.equal(await evaluate("celestialSimulatorAdjusted"),false);
            assert.equal(await evaluate("appState.settings.atmosphericCloudRendering"),'reconstructed');
            await poll(status+".includes('Live satellite observations in use')");
            assert.deepEqual(errors.map(error=>error.exception?.description ?? error.text),[]);
            console.log('Live satellite, regional reuse and persistent Developer Mode passed');
            return;
        }
        if (process.argv.includes('--knmi-replay')) {
            const gps={version:1,type:'gps',latitude:39.17118,longitude:-9.35859,placeName:'Santa Rita Sul',
                timeZone:'Europe/Lisbon',capturedAt:Date.now()};
            await evaluate(`localStorage.setItem('praiasDePortugalDashboardOrigin',${JSON.stringify(JSON.stringify(gps))});
                localStorage.setItem('praiasDePortugalSettings',JSON.stringify({startupBeach:'last',startupPage:'dashboard',
                    language:'en',skyRenderingEngine:'atmospheric'}));`);
            await open('/?dev',label(gps.placeName));
            const rendering='getLiveSkyRenderingDiagnostics()';
            await poll(rendering+'?.reason==="data-unavailable"');
            assert.equal(await evaluate(rendering+'.effectiveEngine'),'classic');
            assert.match(await evaluate("document.getElementById('skyEngineStatus').textContent"),/Cloud data unavailable/);
            await evaluate("const replay=document.getElementById('experimentalCloudReplaySelect')");
            const sceneGetter='liveSkyController.getCloudReplayScene()';
            const canvas="document.querySelector('.preview-sky-enhanced-clouds')";
            const appearance='(({solarElevation,solarAzimuth,aerosolForecast})=>({angles:[solarElevation,solarAzimuth],aerosolForecast}))(getLiveSkyAppearanceDiagnostics())';
            const frames=new Map();
            for (const [index,date,time] of [[2,'2026-12-27','11:00'],[1,'2026-12-30','16:20'],[2,'2026-12-27','11:00']]) {
                const stamp=Date.parse(date+'T'+time+':00Z');
                await evaluate(`replay.selectedIndex=${index};replay.dispatchEvent(new Event('change'))`);
                const fields={};
                let baseline, optics;
                for (const [mode,kind] of [['Standard','baseline'],['Reconstructed','satellite-hybrid']]) {
                    await evaluate(`document.getElementById('atmosphericCloud${mode}').click()`);
                    await poll(`${canvas}?.dataset.replayFrame==='${stamp}/${kind}'`);
                    assert.equal(await evaluate(rendering+'.effectiveEngine'),'atmospheric');
                    const scene=await evaluate(sceneGetter);
                    assert.equal(scene.clock.instantMs,stamp);
                    assert.equal(await evaluate("document.querySelector('[data-sim-date]').value"),date);
                    assert.equal(await evaluate("document.querySelector('[data-sim-time]').value"),time.replace(':',''));
                    assert.equal(await evaluate("document.querySelector('[data-sim-run]').disabled"),true);
                    assert.equal(await evaluate(`${canvas}.closest('[data-cloud-motion-rate]').dataset.cloudMotionRate`),'0');
                    const sky=await evaluate(appearance);
                    assert.ok(sky.angles.every(Number.isFinite));
                    assert.ok(sky.aerosolForecast);
                    if (mode==='Standard') {
                        baseline=scene;
                        optics=sky;
                    } else {
                        assert.deepEqual(scene,baseline);
                        assert.deepEqual(sky,optics);
                        const report=await evaluate('liveSkyController.getExperimentalCloudDiagnostics()');
                        assert.equal(report.renderExperiment.reconstruction.observedAtMs,stamp);
                        assert.equal(report.baseline.forecastValidAtMs,Date.parse('2026-12-30T16:20:00Z'));
                        assert.ok(report.baseline.aerosol);
                    }
                    fields[mode]=await evaluate(`(() => {
                        const sample=document.createElement('canvas');
                        sample.width=160;sample.height=90;
                        const ctx=sample.getContext('2d');
                        ctx.drawImage(${canvas},0,0,160,90);
                        return Array.from(ctx.getImageData(0,0,160,90).data).filter((_,i)=>i%4===3);
                    })()`);
                }
                const prior=frames.get(stamp);
                if (prior) assert.deepEqual(fields,prior.fields);
                frames.set(stamp,{fields,position:optics.angles});
            }
            const difference=(a,b)=>a.filter((alpha,i)=>Math.abs(alpha-b[i])>=8).length/a.length;
            const [first,second]=frames.values();
            assert.notDeepEqual(first.position,second.position);
            const standardDifference=difference(first.fields.Standard,second.fields.Standard);
            const rebuiltDifference=difference(first.fields.Reconstructed,second.fields.Reconstructed);
            assert.ok(rebuiltDifference>standardDifference);
            for (const [stamp,{fields,position}] of frames) {
                const share=difference(fields.Standard,fields.Reconstructed);
                assert.ok(share>0);
                console.log(new Date(stamp).toISOString(), 'sun elevation/azimuth', position,
                    'cloud alpha changed', (share*100).toFixed(2)+'%');
            }
            console.log('Between dates, Standard/Reconstructed alpha changed',
                [standardDifference,rebuiltDifference].map(share=>(share*100).toFixed(2)+'%').join('/'));
            await evaluate("replay.value='';replay.dispatchEvent(new Event('change'))");
            await poll(rendering+'?.reason==="data-unavailable"');
            assert.equal(await evaluate(rendering+'.effectiveEngine'),'classic');
            assert.equal(await evaluate(sceneGetter),null);
            assert.equal(await evaluate("document.querySelector('[data-sim-run]').disabled"),false);
            assert.equal(await evaluate(`!!${canvas}?.dataset.replayFrame`),false);
            console.log('PASS synchronized Atmospheric replay, repeatable cloud fields and normal fallback');
            return;
        }
        const gps={version:1,type:'gps',latitude:38.735,longitude:-9.145,placeName:'Saldanha',timeZone:'Europe/Lisbon',capturedAt:Date.now()-86400000};
        await evaluate(`localStorage.clear(); localStorage.setItem('praiasDePortugalSelectedBeach','praia-de-carcavelos');
            localStorage.setItem('praiasDePortugalDashboardOrigin',${JSON.stringify(JSON.stringify(gps))});
            localStorage.setItem('praiasDePortugalSettings',JSON.stringify({startupBeach:'last',startupPage:'dashboard',language:'en'}));`);
        await open('/',label('Saldanha'));
        assert.equal(await evaluate('fixtureGpsCalls + fixturePlaceCalls'),0);
        assert.equal(await evaluate('appState.currentPage'),'dashboard');
        assert.equal(await evaluate('readDashboardOrigin().capturedAt'),gps.capturedAt);
        await poll('!document.getElementById("sunPopoverTrigger").hidden');
        await evaluate('document.getElementById("sunPopoverTrigger").click()');
        await poll('document.querySelector("#celestialPopover:not([hidden]) .sunset-compact")');
        assert.deepEqual(await evaluate('Array.from(document.querySelectorAll(".sunset-compact dt"), item=>item.textContent)'),
            ['Sun','Sky colours','Clouds','Afterglow']);
        assert.ok(await evaluate('document.querySelector("#celestialPopover .sunset-compact").previousElementSibling.textContent.trim()'));
        assert.equal(await evaluate('!!document.querySelector("#celestialPopover .sunset-prediction")'),false);
        await evaluate('document.dispatchEvent(new KeyboardEvent("keydown",{key:"Escape",bubbles:true}))');
        assert.equal(await evaluate('document.getElementById("celestialPopover").hidden'),true);
        await send('Emulation.setDeviceMetricsOverride',{width:390,height:844,deviceScaleFactor:1,mobile:true});
        await evaluate("appState.settings.language='pt';applyLanguage();document.getElementById('sunPopoverTrigger').click()");
        await poll('document.querySelector(".sunset-compact dt")?.textContent === "Sol"');
        assert.deepEqual(await evaluate('Array.from(document.querySelectorAll(".sunset-compact dt"), item=>item.textContent)'),
            ['Sol','Cores do céu','Nuvens','Cores após o pôr do sol']);
        assert.equal(await evaluate(`(() => {const r=document.getElementById('celestialPopover').getBoundingClientRect();
            return r.width>0 && r.left>=0 && r.right<=innerWidth && r.top>=0 && r.bottom<=innerHeight;})()`),true);
        await send('Emulation.clearDeviceMetricsOverride');
        await evaluate(`document.dispatchEvent(new KeyboardEvent("keydown",{key:"Escape",bubbles:true}));
            appState.settings.language='en';applyLanguage();`);
        const beachId=await evaluate('appState.selectedBeachId');
        const beachName=await evaluate('findBeach(appState.selectedBeachId).name');
        assert.equal(await evaluate('beachSelect.value'),beachId,'GPS startup retains selected beach controls');
        assert.deepEqual(await evaluate('Array.from(startupBeachSelect.options).slice(0,2).map(o=>o.value)'),['last','lastBeach']);
        await evaluate(`startupBeachSelect.value='lastBeach';startupBeachSelect.dispatchEvent(new Event('change'));`);
        await open('/',label(beachName));
        assert.equal(await evaluate('fixtureGpsCalls'),0);
        await evaluate(`startupBeachSelect.value='last';startupBeachSelect.dispatchEvent(new Event('change'));document.getElementById('dashboardUseLocation').click();`);
        await poll(label('Cedofeita'));
        assert.equal(await evaluate('fixtureGpsCalls'),1);
        const accepted=await evaluate('getDashboardLocation().id');
        await evaluate("fixtureGpsFix={latitude:41.1532,longitude:-8.62};document.getElementById('dashboardUseLocation').click()");
        await poll('fixtureGpsCalls === 2 && !document.getElementById("dashboardUseLocation").disabled');
        assert.equal(await evaluate('getDashboardLocation().id'),accepted);
        assert.equal(await evaluate('fixturePlaceCalls'),1);
        await evaluate("fixtureGpsFix={latitude:41.16,longitude:-8.62};document.getElementById('dashboardUseLocation').click()");
        await poll('getDashboardLocation().latitude === 41.16 && currentDashboardData.beach.latitude === 41.16');
        assert.equal(await evaluate(`(() => {
            const env=getApplicationEnvironment();
            const observer=environmentContext.create(env.beach,env.weather).beach;
            return sunsetIntegrated.eventAt(observer,Date.now()).id === sunsetIntegrated.eventAt(env.beach,Date.now()).id;
        })()`),true);
        await evaluate(`document.getElementById('beachesNavButton').click()`);
        await poll(`currentDashboardData?.beach.id === ${JSON.stringify(beachId)}`);
        assert.equal(await evaluate('readDashboardOrigin().type'),'beach');
        assert.equal(await evaluate('appState.selectedBeachId'),beachId);
        await evaluate(`document.getElementById('dashboardNavButton').click();document.getElementById('dashboardUseLocation').click();`);
        await poll(label('Cedofeita'));
        await open('/',label('Cedofeita'));
        assert.equal(await evaluate('fixtureGpsCalls + fixturePlaceCalls'),0,'reload uses stored coordinates and name');
        await evaluate(`appState.settings.startupBeach=${JSON.stringify(beachId)};saveSettings();`);
        await open('/',label(beachName));
        // A startup Beaches preference intentionally restores the selected beach.
        await evaluate(`appState.settings.startupBeach='last';appState.settings.startupPage='beaches';saveSettings();document.getElementById('dashboardUseLocation').click();`);
        await poll(label('Cedofeita'));
        await open('/',`typeof currentDashboardData !== 'undefined' && currentDashboardData?.beach.id === ${JSON.stringify(beachId)} && appState.currentPage === 'beaches'`);
        assert.equal(await evaluate('appState.currentPage'),'beaches');
        await send('Emulation.setDeviceMetricsOverride',{width:390,height:844,deviceScaleFactor:1,mobile:true});
        await evaluate(`document.getElementById('beachFilters').open=true;
            document.querySelector('#beachFilterSupervision input[value="include"]').click();
            document.querySelector('#beachFilterPublishedSeason input[value="exclude"]').click();`);
        assert.equal(await evaluate(`document.getElementById('beachFilterContradiction').hidden`),false);
        assert.match(await evaluate(`document.getElementById('beachFilterCount').textContent`),/\(0\//);
        for(const lang of ['en','pt','de','es','fr','it','nl','pl']) {
            await evaluate(`appState.settings.language='${lang}';applyLanguage();`);
            assert.equal(await evaluate(`document.querySelector('[data-i18n="beachFilterUnknownNote"]').textContent === translate('beachFilterUnknownNote')`),true);
            assert.equal(await evaluate(`startupBeachSelect.options[1].textContent === translate('lastSelectedBeach')`),true);
        }
        assert.equal(await evaluate(`(() => {const r=document.getElementById('beachFilterContradiction').getBoundingClientRect();return r.width>0 && r.left>=0 && r.right<=innerWidth;})()`),true);
        await evaluate(`document.getElementById('resetBeachFiltersTop').click()`);
        assert.equal(await evaluate(`document.getElementById('beachFilterContradiction').hidden`),true);
        assert.deepEqual(errors,[]);
        console.log('Browser passed: normal Sun popover, GPS reload, local names, startup choices, Beaches restoration without reselecting, mobile filter warning/reset and all eight languages.');
        if (process.argv.includes('--contracts')) {
            for (const [file,resultName] of [
                ['weather-service','serviceContractResult'], ['weather-requests','requestContractResult'],
                ['environment-context','environmentContractResult'], ['atmospheric-state','atmosphericContractResult']
            ]) {
                await open(`/tests/${file}-contract.html`,`!!window.${resultName}`);
                const result=await evaluate(`window.${resultName}`);
                assert.equal(result.ok,true,JSON.stringify(result));
                console.log(file+' contract passed');
            }
        }
    } finally {socket?.close();browser.kill();server.close();}
}
main().catch(error=>{console.error(error);process.exitCode=1;});
