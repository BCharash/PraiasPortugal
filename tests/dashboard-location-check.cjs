const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

async function main() {
    const nodes = new Map();
    const node = id => nodes.get(id) ?? nodes.set(id, {textContent:'', disabled:false,
        setAttribute(key, value) { this[key] = value; }}).get(id);
    const beach = {id:'beach', name:'Beach', latitude:38, longitude:-9};
    let result = {distanceKm:5,region:'mainland'}, pendingGps, placeResult = {address:{city:'Lisboa'}}, placeFails = false;
    const displays = [];
    const stored = new Map();
    let gpsCalls = 0, placeCalls = 0;
    const context = vm.createContext({console, AbortSignal, Intl, URL, URLSearchParams, setTimeout, structuredClone,
        currentDashboardData:null, renderCurrentDashboard:() => {},
        portugalCoastline:{lookup:async () => { if (result.error) throw Error('Unavailable'); return result; }},
        appState:{selectedBeachId:'beach'}, findBeach:() => beach,
        document:{getElementById:node}, translate:key => key,
        straightLineDistanceKm:(a,b) => 111*Math.hypot(a.latitude-b.latitude,a.longitude-b.longitude),
        localStorage:{getItem:key => stored.get(key) ?? null, setItem:(key,value) => stored.set(key,value)},
        navigator:{geolocation:{getCurrentPosition(resolve,reject) { gpsCalls++; pendingGps={resolve,reject}; }}},
        fetch:async url => url.includes('nominatim')
            ? (placeCalls++, {ok:!placeFails, json:async () => placeResult})
            : {ok:true, json:async () => result},
        displayBeach:async id => displays.push(id)});
    const run = script => vm.runInContext(script,context);
    run(fs.readFileSync('src/js/dashboardLocation.js','utf8'));
    let work = run('useDashboardGps()');
    pendingGps.resolve({coords:{latitude:38,longitude:-9}});
    await work;
    assert.equal(run('getDashboardLocation().name'),'Lisboa');
    assert.equal(run('getDashboardLocation().marineEligible'),true);
    assert.equal(run('getDashboardCoastCheck().status'),'coast-within-radius');
    assert.equal(run('readDashboardOrigin().type'),'gps');
    assert.equal(run('readDashboardOrigin().placeName'),'Lisboa');
    assert.equal(run('readDashboardOrigin().latitude'),38);
    const activeId=run('getDashboardLocation().id');
    const displayCount=displays.length;
    work=run('useDashboardGps()');
    pendingGps.resolve({coords:{latitude:38.0002,longitude:-9}});
    await work;
    assert.equal(run('getDashboardLocation().id'),activeId);
    assert.equal(displays.length,displayCount);
    assert.equal(node('dashboardLocationStatus').textContent,'gpsUnchanged');
    work=run('useDashboardGps()');
    pendingGps.reject({code:2});
    await work;
    assert.equal(run('getDashboardLocation().id'),activeId);
    assert.equal(node('dashboardLocationStatus').textContent,'gpsUnavailable gpsLastFix');
    const savedGps = stored.get('praiasDePortugalDashboardOrigin');
    const savedCalls = {gps:gpsCalls,place:placeCalls};
    run('clearDashboardGps()');
    await run('restoreDashboardGps(readDashboardOrigin())');
    assert.equal(run('getDashboardLocation().name'),'Lisboa');
    assert.equal(gpsCalls,savedCalls.gps,'restore must not ask for a new GPS fix');
    assert.equal(placeCalls,savedCalls.place,'restored place name must avoid another geocoder request');
    assert.equal(stored.get('praiasDePortugalDashboardOrigin'),savedGps);
    displays.length = 2;
    result = {distanceKm:5,region:'mainland'};
    assert.equal(await run('lookupDashboardCoast({latitude:38,longitude:-9})'),true);
    result = {distanceKm:5.001,region:'mainland'};
    assert.equal(await run('lookupDashboardCoast({latitude:38,longitude:-9})'),false);
    result = {distanceKm:null,region:null};
    assert.equal(await run('lookupDashboardCoast({latitude:51,longitude:0})'),false);
    assert.equal(run('getDashboardCoastCheck().status'),'outside-coverage');
    assert.equal(context.appState.selectedBeachId,'beach');
    assert.equal(displays.length,2);
    run('clearDashboardGps()');
    assert.equal(run('getDashboardLocation().id'),'beach');
    work = run('useDashboardGps()');
    run('clearDashboardGps()');
    pendingGps.resolve({coords:{latitude:38,longitude:-9}});
    await work;
    assert.equal(run('getDashboardLocation().id'),'beach','late GPS must not override restored beach');
    work = run('useDashboardGps()');
    pendingGps.reject({code:1});
    await work;
    assert.equal(run('getDashboardLocation().id'),'beach');
    assert.equal(node('dashboardLocationStatus').textContent,'gpsDenied');
    result = {distanceKm:50,region:'mainland'};
    placeFails = true;
    work = run('useDashboardGps()');
    pendingGps.resolve({coords:{latitude:40,longitude:-7}});
    await work;
    assert.equal(run('getDashboardLocation().marineEligible'),false);
    assert.equal(run('getDashboardCoastCheck().status'),'no-coast-within-radius');
    assert.match(run('getDashboardLocation().name'),/40.0000/);
    result = {error:true};
    work = run('useDashboardGps()');
    pendingGps.resolve({coords:{latitude:40.1,longitude:-7}});
    await work;
    assert.equal(run('getDashboardLocation().marineEligible'),false);
    assert.equal(node('dashboardLocationStatus').textContent,'');
    assert.equal(run('getDashboardCoastCheck().status'),'lookup-failed');
    // A coastline timeout must never prevent the independently resolved city.
    placeFails = false;
    work = run('useDashboardGps()');
    pendingGps.resolve({coords:{latitude:38,longitude:-9}});
    await work;
    assert.equal(run('getDashboardLocation().name'),'Lisboa');
    assert.equal(run('getDashboardLocation().marineEligible'),false);
    assert.equal(node('dashboardLocationStatus').textContent,'');
    result = {distanceKm:4,region:'mainland'};
    assert.equal(await run('lookupDashboardCoast({latitude:38.7223,longitude:-9.1393})'),true);
    assert.equal(run('getDashboardCoastCheck().distanceKm'),4);
    assert.equal(run('getDashboardCoastCheck().status'),'coast-within-radius');
    // Prefer the most local mapped area without adding city or explanatory text.
    for (const [address,expected] of [
        [{neighbourhood:'Saldanha',quarter:'Centro',suburb:'Avenidas Novas',city:'Lisboa'},'Saldanha'],
        [{quarter:'Campo Pequeno',suburb:'Avenidas Novas',city:'Lisboa'},'Campo Pequeno'],
        [{neighbourhood:' ',suburb:'Avenidas Novas',city:'Lisboa'},'Avenidas Novas'],
        [{hamlet:'Aldeia',municipality:'Municipality'},'Aldeia'],
        [{city:'Porto'},'Porto'], [{country:'Portugal'},'Portugal']
    ]) {
        placeResult = {address};
        run('dashboardPlaceCache.clear(); dashboardPlaceNextRequest = 0');
        assert.equal(await run('lookupDashboardPlace({latitude:38,longitude:-9})'),expected);
    }
    run('dashboardPlaceCache.clear(); dashboardPlaceNextRequest = 0');
    placeResult = {address:{city:'Lisboa'}};
    run('saveDashboardOrigin({id:"beach"})');
    assert.equal(run('readDashboardOrigin().beachId'),'beach');
    for (const bad of ['broken JSON', 'null', '{}', JSON.stringify({version:1,type:'gps',latitude:91,longitude:0}),
        JSON.stringify({version:1,type:'gps',latitude:38,longitude:-9,capturedAt:1,timeZone:'invalid-zone'}),
        JSON.stringify({version:1,type:'beach',beachId:null})]) {
        stored.set('praiasDePortugalDashboardOrigin',bad);
        assert.equal(run('readDashboardOrigin()'),null);
    }
    const originalStorage = context.localStorage;
    context.localStorage = {getItem(){throw Error('blocked');},setItem(){throw Error('quota');}};
    assert.equal(run('readDashboardOrigin()'),null);
    assert.doesNotThrow(() => run('saveDashboardOrigin({id:"beach"})'));
    context.localStorage = originalStorage;
    const beforeInvalid = stored.get('praiasDePortugalDashboardOrigin');
    work = run('useDashboardGps()');
    pendingGps.resolve({coords:{latitude:100,longitude:0}});
    await work;
    assert.equal(stored.get('praiasDePortugalDashboardOrigin'),beforeInvalid);
    // Late name/coastline responses must not overwrite the origin saved on Beaches.
    let finishPlace, finishCoast;
    const originalFetch = context.fetch, originalCoast = context.portugalCoastline.lookup;
    context.fetch = async () => ({ok:true,json:() => new Promise(resolve => {finishPlace=resolve;})});
    context.portugalCoastline.lookup = () => new Promise(resolve => {finishCoast=resolve;});
    run('dashboardPlaceCache.clear(); dashboardPlaceNextRequest=0');
    work = run('useDashboardGps()');
    pendingGps.resolve({coords:{latitude:39,longitude:-8}});
    // Allow the independent geocoder response body to begin loading.
    await new Promise(resolve => setTimeout(resolve,0));
    run('clearDashboardGps(); saveDashboardOrigin({id:"beach"})');
    finishPlace({address:{neighbourhood:'Late name'}});
    finishCoast({distanceKm:1,region:'mainland'});
    await work;
    assert.equal(run('getDashboardLocation().id'),'beach');
    assert.equal(run('readDashboardOrigin().type'),'beach');
    assert.equal(run('getDashboardCoastCheck()'),null);
    context.fetch = originalFetch;
    context.portugalCoastline.lookup = originalCoast;
    console.log('Dashboard GPS checks passed');
}
main().catch(error => { console.error(error); process.exitCode=1; });
