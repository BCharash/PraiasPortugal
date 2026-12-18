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
    const context = vm.createContext({console, AbortSignal, Intl, URL, URLSearchParams, setTimeout, structuredClone,
        currentDashboardData:null, renderCurrentDashboard:() => {},
        portugalCoastline:{lookup:async () => { if (result.error) throw Error('Unavailable'); return result; }},
        appState:{selectedBeachId:'beach'}, findBeach:() => beach,
        document:{getElementById:node}, translate:key => key,
        straightLineDistanceKm:(a,b) => Math.hypot(a.latitude-b.latitude,a.longitude-b.longitude),
        navigator:{geolocation:{getCurrentPosition(resolve,reject) { pendingGps={resolve,reject}; }}},
        fetch:async url => url.includes('nominatim')
            ? {ok:!placeFails, json:async () => placeResult}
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
    pendingGps.resolve({coords:{latitude:40,longitude:-7}});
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
    console.log('Dashboard GPS checks passed');
}
main().catch(error => { console.error(error); process.exitCode=1; });
