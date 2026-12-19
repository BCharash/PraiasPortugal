/* Offline contract checks; all unexpected acquisition and scheduling fail. */
(() => {
    "use strict";
    const assert = (value, label) => { if (!value) throw new Error(label); };
    const now = Date.parse("2026-12-19T12:00Z"), minute = 60000;
    const beach = {id:"A", latitude:39.1, longitude:-9.3, timeZone:"Atlantic/Azores"};
    const weather = {requestedBeachId:"A", requestedLatitude:39.1, requestedLongitude:-9.3,
        latitude:39, longitude:-9, conditionTimeMs:now, fetchedAtMs:now,
        cloudCover:0, cloudCoverLow:20, cloudCoverMid:null, cloudCoverHigh:NaN,
        airTemperature:17, weatherCode:2, rain:0,
        cloudSource:{model:"ecmwf_ifs",status:"available",latitude:39.2,longitude:-9.4}};
    const results = {};
    const originals = {fetch:window.fetch, setTimeout:window.setTimeout, setInterval:window.setInterval};
    try {
        const forbidden = () => { throw new Error("Unexpected I/O or timer"); };
        window.fetch = window.setTimeout = window.setInterval = forbidden;
        const before = JSON.stringify(weather);
        const snapshot = atmosphericState.create(beach,weather,now);
        const local = snapshot.inputs.localWeather;
        assert(snapshot.schemaVersion === 1 && snapshot.status === "fresh" && snapshot.ageMs === 0, "Version and freshness");
        assert(snapshot.asOfMs === now && local.validTimeMs === now && local.issuedAtMs === null && local.observedAtMs === null, "Honest time provenance");
        assert(local.values.cloudCover === 0 && local.values.rain === 0 && local.values.cloudCoverMid === null &&
            local.values.cloudCoverHigh === null && local.values.visibility === null, "Zero and unknown remain distinct");
        assert(local.fieldSources.weatherCode === "clouds" && local.fieldSources.airTemperature === "weather" &&
            local.sources.clouds.model === "ecmwf_ifs" && local.sources.clouds.grid.longitude === -9.4 &&
            local.sources.weather.grid.longitude === -9, "Mixed source attribution and grids");
        assert(snapshot.location.longitude === -9.3 && snapshot.location.timeZone === "Atlantic/Azores", "Requested location is separate");
        assert(["radar","satellite","directionalModel","lightning"].every(key => snapshot.inputs[key] === null), "Future slots are unknown");
        for (const object of [snapshot,snapshot.inputs,local,local.values,local.sources,local.sources.clouds.grid,snapshot.location,local.fieldSources])
            assert(Object.isFrozen(object), "Immutable owned data");
        assert(JSON.stringify(weather) === before && !Object.isFrozen(weather), "Caller data unchanged");
        weather.cloudCoverLow = 90;
        assert(local.values.cloudCoverLow === 20, "Snapshot does not alias caller values");
        results.localContract = true;
        for (const [age,status,present] of [[15,"stale",true],[59,"stale",true],[60,"expired",false]]) {
            const aged = atmosphericState.create(beach,weather,now + age * minute);
            assert(aged.status === status && !!aged.inputs.localWeather === present, "Existing freshness at " + age);
        }
        const oldFetch = atmosphericState.create(beach,{...weather,fetchedAtMs:now-16*minute},now);
        assert(oldFetch.status === "stale", "Retrieval age matters independently");
        for (const invalid of [{...beach,id:"B"},{...beach,longitude:-8},null])
            assert(atmosphericState.create(invalid,weather,now).inputs.localWeather === null, "Reject mismatched location");
        assert(atmosphericState.create(beach,{...weather,conditionTimeMs:now+2*minute},now).inputs.localWeather === null, "Reject future current weather");
        assert(atmosphericState.create(beach,null,now).status === "unavailable", "Missing weather");
        const fallback = atmosphericState.create(beach,{...weather,cloudSource:undefined},now).inputs.localWeather;
        assert(fallback.sources.clouds.model === "best_match" && fallback.sources.clouds.grid.longitude === -9, "Best Match fallback");
        results.freshnessIdentityAndFallback = true;
        for (let i=0;i<100;i++) atmosphericState.create(beach,weather,now);
        results.noAcquisitionOrTimers = true;
        window.atmosphericContractResult = {ok:true,results};
    } catch (error) {
        window.atmosphericContractResult = {ok:false,results,error:error.stack || String(error)};
    } finally {
        Object.assign(window,originals);
        const output = document.createElement("pre");
        output.id = "atmospheric-contract-result";
        output.textContent = JSON.stringify(window.atmosphericContractResult);
        document.documentElement.append(output);
    }
})();
