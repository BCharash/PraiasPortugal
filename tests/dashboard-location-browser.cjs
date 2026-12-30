// Real browser startup/navigation and narrow-screen checks; all providers mocked.
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const os = require('node:os');
const http = require('node:http');
const {spawn} = require('node:child_process');
const wait = ms => new Promise(resolve => setTimeout(resolve,ms));

function fixture() {
    window.fixtureGpsCalls = 0;
    window.fixturePlaceCalls = 0;
    window.fixtureGpsFix = {latitude:41.153,longitude:-8.62};
    Object.defineProperty(navigator,'geolocation',{value:{getCurrentPosition(resolve) {
        window.fixtureGpsCalls++;
        resolve({coords:window.fixtureGpsFix});
    }}});
    const fetchResource = window.fetch;
    window.fetch = (input,options) => {
        const url = new URL(input,location.href);
        if (url.origin === location.origin) return fetchResource(input,options);
        if (url.hostname === 'nominatim.openstreetmap.org') {
            window.fixturePlaceCalls++;
            return Promise.resolve(new Response(JSON.stringify({address:{neighbourhood:'Cedofeita',city:'Porto'}})));
        }
        return Promise.resolve(new Response(null,{status:503}));
    };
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
    const origin = 'http://127.0.0.1:' + server.address().port;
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
        const pending=new Map(), errors=[];let sequence=0;
        socket.onmessage=event=>{
            const message=JSON.parse(event.data);
            if(message.id) pending.get(message.id)?.(message);
            if(message.method==='Runtime.exceptionThrown') errors.push(message.params.exceptionDetails);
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
            throw Error('Condition timed out: '+expression+' '+detail);
        }
        async function open(route,condition) {
            await send('Page.navigate',{url:origin+route});
            await poll(`location.href === ${JSON.stringify(origin+route)} && document.readyState === 'complete'`);
            if(condition) await poll(condition);
        }
        const label = name => `document.getElementById('dashboardLocationName').textContent === ${JSON.stringify(name)}`;
        await send('Page.enable');await send('Runtime.enable');
        await send('Page.addScriptToEvaluateOnNewDocument',{source:'('+fixture.toString()+')();'});
        await open('/__fixture');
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
            await evaluate(`const replay=document.getElementById('experimentalCloudReplaySelect');
                replay.selectedIndex=1;replay.dispatchEvent(new Event('change'));`);
            await poll(rendering+'?.effectiveEngine==="atmospheric"');
            const scene=await evaluate('JSON.stringify(liveSkyController.getCloudReplayScene())');
            const clock=await evaluate('liveSkyController.getCloudReplayScene().clock.instantMs');
            assert.equal(clock,Date.parse('2026-12-30T16:20:00Z'));
            const sun='JSON.stringify((({solarElevation,solarAzimuth})=>[solarElevation,solarAzimuth])(getLiveSkyAppearanceDiagnostics()))';
            const position=await evaluate(sun);
            assert.ok(JSON.parse(position).every(Number.isFinite));
            await evaluate("document.getElementById('atmosphericCloudReconstructed').click()");
            await poll("liveSkyController.getExperimentalCloudStatus()==='satellite-replay-active'");
            assert.equal(await evaluate(rendering+'.effectiveEngine'),'atmospheric');
            assert.equal(await evaluate('JSON.stringify(liveSkyController.getCloudReplayScene())'),scene);
            assert.equal(await evaluate(sun),position);
            await evaluate("document.getElementById('atmosphericCloudStandard').click()");
            await poll("!document.querySelector('[data-directional-clouds=replay-satellite-hybrid]')");
            assert.equal(await evaluate(rendering+'.effectiveEngine'),'atmospheric');
            await evaluate("replay.value='';replay.dispatchEvent(new Event('change'))");
            await poll(rendering+'?.reason==="data-unavailable"');
            assert.equal(await evaluate(rendering+'.effectiveEngine'),'classic');
            console.log('PASS equal Atmospheric replay baseline and solar position, reconstructed placement and normal fallback');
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
