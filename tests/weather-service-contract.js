/* Every provider response is mocked. The page CSP also forbids network fetches. */
(async () => {
    "use strict";
    const results = {};
    const assert = (value, label) => { if (!value) throw new Error(label); };
    const clone = value => JSON.parse(JSON.stringify(value));
    const beach = {id:"contract-beach",latitude:39.17454,longitude:-9.35688};
    const now = Date.parse("2026-11-08T12:08:00Z");
    const originalNow = Date.now;
    const originalFetch = window.fetch;
    Date.now = () => now;
    const raw = {
        latitude:39.2,longitude:-9.4,timezone:"Europe/Lisbon",utc_offset_seconds:0,
        current:{time:"2026-11-08T12:00",temperature_2m:18,apparent_temperature:17,
            relative_humidity_2m:70,dew_point_2m:12,visibility:20000,wind_speed_10m:15,
            wind_direction_10m:315,wind_gusts_10m:24,weather_code:2,cloud_cover:60,
            cloud_cover_low:20,cloud_cover_mid:60,cloud_cover_high:95,precipitation_probability:30,
            precipitation:0,rain:0,showers:0,snowfall:0,uv_index:3,is_day:1},
        daily:{time:["2026-11-08","2026-11-09"],temperature_2m_max:[21],temperature_2m_min:[14],
            shortwave_radiation_sum:[14.4,-1],uv_index_max:[4,3.8],uv_index_clear_sky_max:[5.2,4.7],
            precipitation_probability_max:[40],sunrise:["2026-11-08T07:13"],sunset:["2026-11-08T17:28"],
            moon_phase:[.96],moonrise:["2026-11-08T06:00"],moonset:["2026-11-08T16:00"]},
        hourly:{time:["2026-11-08T12:00","2026-11-08T13:00"],temperature_2m:[18,19],
            relative_humidity_2m:[70,68],dew_point_2m:[12,12],visibility:[20000,20000],
            cloud_cover:[60,65],cloud_cover_low:[20,25],cloud_cover_mid:[60,62],cloud_cover_high:[95,93],
            wind_speed_10m:[15,16],weather_code:[2,2],shortwave_radiation_instant:[200,150],sunshine_duration:[0,1200]}
    };
    window.weatherContractFixture = clone(raw);
    let calls = [];
    const mock = (value, cloudValue = null) => {
        calls = [];
        window.fetch = async (url, options) => {
            calls.push({url:new URL(url),options});
            const cloud = new URL(url).searchParams.get("models") === "ecmwf_ifs";
            return {ok:!cloud || cloudValue !== null,json:async()=>clone(cloud ? cloudValue : value)};
        };
    };
    const rejects = async (fn, label) => {
        try { await fn(); } catch (error) { assert(error instanceof Error || error instanceof DOMException,label); return error; }
        throw new Error("Expected rejection: " + label);
    };
    try {
        mock(raw);
        const full = await getCurrentWeather(beach);
        const expected = {
            latitude:39.2,longitude:-9.4,timezone:"Europe/Lisbon",utcOffsetSeconds:0,currentTime:raw.current.time,
            airTemperature:18,apparentTemperature:17,relativeHumidity:70,dewPoint:12,visibility:20000,
            highTemperature:21,lowTemperature:14,windSpeed:15,windDirection:315,windGusts:24,
            cloudCover:60,cloudCoverLow:20,cloudCoverMid:60,cloudCoverHigh:95,
            precipitationProbability:30,precipitationProbabilityMax:40,precipitation:0,rain:0,showers:0,snowfall:0,
            weatherCode:2,description:"Partly cloudy",icon:"partly-cloudy-day",hourly:raw.hourly,
            uvIndex:3,uvIndexMax:4,sunrise:raw.daily.sunrise[0],sunset:raw.daily.sunset[0],
            moonPhase:.96,moonrise:raw.daily.moonrise[0],moonset:raw.daily.moonset[0],isDay:true
        };
        for (const [key,value] of Object.entries(expected)) assert(JSON.stringify(full[key])===JSON.stringify(value),"Legacy field changed: "+key);
        assert(full.requestedBeachId===beach.id && full.requestedLatitude===beach.latitude && full.requestedLongitude===beach.longitude,"Requested identity");
        assert(full.conditionTimeMs===Date.parse("2026-11-08T12:00:00Z") && full.fetchedAtMs===now,"Time metadata");
        assert(calls.length===2,"One primary request and one optional ECMWF cloud request");
        const params = calls[0].url.searchParams;
        assert(params.get('current').split(',').includes('is_day') && !params.has('is_day') && !params.get('current').endsWith(','),"is_day query membership");
        assert(params.get('timezone')==='Europe/Lisbon' && !params.has('timeformat') && calls[0].url.origin==='https://api.open-meteo.com',"Legacy query/time contract");
        assert(params.get("daily").split(",").includes("uv_index_clear_sky_max"), "Clear-sky UV uses the existing request");
        assert(params.get("past_days")==="5" && ["wind_gusts_10m", "wind_direction_10m", "is_day", "precipitation_probability", "rain", "showers"].every(
            field => params.get("hourly").split(",").includes(field)),
            "The same weather request fetches historical chart data, gusts and day/night flags");
        assert(full.uvIndexClearSkyMax===5.2 && full.dailyUvForecasts["2026-11-09"].peak===3.8 &&
            full.dailyUvForecasts["2026-11-09"].clearSkyPeak===4.7, "Clear-sky UV belongs to the correct Lisbon date");
        assert(params.get("daily").split(",").includes("shortwave_radiation_sum"), "Daily solar energy uses the existing request");
        assert(full.dailySolarEnergy["2026-11-08"] === 4 && !Object.hasOwn(full.dailySolarEnergy, "2026-11-09"),
            "Daily energy converts MJ/m² to kWh/m² and rejects invalid totals");
        results.legacyShapeAndMetadata = true;

        const history = clone(raw);
        history.daily.time.unshift("2026-11-07");
        history.daily.temperature_2m_max.unshift(50);
        history.daily.temperature_2m_min.unshift(40);
        history.daily.uv_index_max.unshift(10);
        history.daily.uv_index_clear_sky_max.unshift(11);
        history.hourly.wind_gusts_10m = [24, null];
        history.hourly.wind_direction_10m = [315, null];
        history.hourly.is_day = [1, 0];
        history.hourly.precipitation_probability = [20, 45];
        history.hourly.rain = [.2, null];
        history.hourly.showers = [.1, 0];
        history.current.time = "2026-11-08T12:15";
        history.current.pressure_msl = 1016;
        history.hourly.time.unshift("2026-11-08T09:00", "2026-11-08T10:00");
        for (const [field, values] of Object.entries(history.hourly))
            if (field !== "time") values.unshift(null, null);
        history.hourly.pressure_msl = [1019, 1018.6, 1016.2, 1015.8];
        history.daily.sunshine_duration = [3600,10800,0];
        mock(history);
        const historyWeather = await getCurrentWeather(beach);
        assert(historyWeather.highTemperature===21 && historyWeather.lowTemperature===14 &&
            historyWeather.uvIndexMax===4 && historyWeather.uvIndexClearSkyMax===5.2 &&
            historyWeather.hourly.wind_gusts_10m[2]===24 && historyWeather.hourly.wind_gusts_10m[3]===null &&
            historyWeather.hourly.wind_direction_10m[2]===315 && historyWeather.hourly.wind_direction_10m[3]===null &&
            historyWeather.hourly.is_day[2]===1 && historyWeather.hourly.is_day[3]===0,
            "Daily values stay on the current date when chart history precedes the forecast");
        assert(historyWeather.hourly.rain[2]===.2 && historyWeather.hourly.showers[2]===.1 &&
            rainForecastNextSixHours(historyWeather, now).probability===45 &&
            rainForecastNextSixHours(historyWeather, now+3600000).probability===0,
            "Hourly rain values retain missing samples and the six-hour summary drops elapsed forecasts");
        assert(params.get("daily").split(",").includes("sunshine_duration") &&
            historyWeather.sunshineDuration===10800 && historyWeather.dailySunshineDurations["2026-11-09"]===0,
            "Sunshine belongs to the forecast date and preserves valid zero values");
        assert(historyWeather.seaLevelPressure===1016 && Math.abs(getThreeHourPressureChange(historyWeather)+2.8)<1e-8,
            "Pressure trend interpolates both endpoints on the same hourly model timeline");

        for (const [value, expected] of [[989.999,0],[990,1],[1004.999,1],[1005,2],[1019.999,2],[1020,3],[1029.999,3],[1030,4]])
            assert(pressureCategory(value)===expected, "Pressure category " + value);
        for (const sign of [-1,1]) for (const [value, count] of [[0,0],[.94,0],[.95,1],[1,1],[3.54,1],[3.55,2],[3.6,2],[6,2],[6.04,2],[6.05,3],[6.1,3]])
            assert(pressureTendency(sign*value)===(count ? (sign>0 ? "↑":"↓").repeat(count) : "↔"), "Pressure tendency boundary " + sign*value);
        const reference = Date.parse("2026-11-08T12:00Z");
        const endpoints = [1027,1029,1030,1028,1024,1019,1015,1014,1016];
        const series = Array.from({length:25}, (_,i) => i===24 ? endpoints[8] : endpoints[Math.floor(i/3)] + (endpoints[Math.floor(i/3)+1]-endpoints[Math.floor(i/3)])*(i%3)/3);
        const pressureFixture = {conditionTimeMs:reference, utcOffsetSeconds:0,hourly:{time:series.map((_,i)=>new Date(reference+(i-12)*3600000).toISOString().slice(0,16)),pressure_msl:series}};
        const timeline = pressureTimeline(pressureFixture);
        assert(timeline.value===1024 && JSON.stringify(timeline.bars.map(b=>b.delta))===JSON.stringify([2,1,-2,-4,-5,-4,-1,2]), "Pressure handoff series");
        assert(pressureCategory(timeline.value)===3 && pressureTendency(timeline.bars[3].delta)==="↓↓", "Pressure example header");
        pressureFixture.hourly.pressure_msl[9]=null;
        assert(pressureTimeline(pressureFixture).bars[3].delta===null && pressureTimeline(pressureFixture).value===1024, "Missing prior pressure remains independent of current");
        for (const [start, offset] of [["2026-03-29T00:00Z",3600],["2026-10-25T00:00Z",0]]) {
            const first = Date.parse(start);
            // Provider ISO times retain the request-time offset across the
            // transition; they are not DST-aware Lisbon wall-clock labels.
            const dst = {conditionTimeMs:first+12*3600000,utcOffsetSeconds:offset,hourly:{time:Array.from({length:25},(_,i)=>new Date(first+i*3600000+offset*1000).toISOString().slice(0,16)),pressure_msl:Array.from({length:25},(_,i)=>1000+i)}};
            assert(pressureTimeline(dst).bars.every(bar=>bar.delta===3 && bar.end-bar.start===10800000), "Pressure elapsed hours across DST " + start);
        }
        for (const unit of ["hPa","mbar","inHg","mmHg","kPa"]) {
            const settings = {pressureUnit:unit,language:"en"};
            assert(!pressureNumber(-.00001,settings,true).startsWith("-"), "Suppress negative zero " + unit);
            assert(pressureNumber(.00001,settings,true,true)!==pressureNumber(0,settings,true,true), "Tiny changes retain detail " + unit);
        }
        results.pressurePanelCalculations = true;

        window.appState = {settings:{temperatureUnit:"celsius",windSpeedUnit:"kmh"}};
        window.translate = key=>key;
        assert(formatAirTemperature(full)==='18 °C' && formatHumidity(full).includes('70%') && formatWind(full).includes('15 km/h'),"Formatter compatibility");
        const celestial = getCelestialState(full);
        assert(celestial?.sun.position && Number.isFinite(celestial.sun.position.altitude),"Celestial input compatibility");
        results.consumers = true;

        const zero = clone(raw);
        for (const key of Object.keys(zero.current)) if (key!=='time') zero.current[key]=0;
        for (const key of ['temperature_2m_max','temperature_2m_min','uv_index_max','precipitation_probability_max','moon_phase']) zero.daily[key]=[0];
        mock(zero); const z=await getCurrentWeather(beach);
        assert(z.airTemperature===0 && z.relativeHumidity===0 && z.windSpeed===0 && z.uvIndex===0 && z.moonPhase===0 && z.cloudCoverLow===0 && z.isDay===false && z.icon==='clear-night',"Zero is valid data");
        const missing = clone(raw);
        delete missing.daily; delete missing.hourly;
        missing.current.temperature_2m=null; missing.current.wind_speed_10m="15"; missing.current.is_day=null;
        mock(missing); const m=await getCurrentWeather(beach);
        assert(m.airTemperature===null && m.windSpeed===null && m.highTemperature===null && m.sunrise===null && m.moonrise===null && m.hourly===null,"Explicit missing values");
        assert(m.cloudCoverLow===20 && m.cloudCoverMid===60 && m.cloudCoverHigh===95 && m.conditionTimeMs===full.conditionTimeMs,"Missing daily/temperature must preserve valid clouds/time");
        assert(getCelestialState(m)?.sun.position,"Missing daily fields remain safe for solar calculation");
        results.zerosAndOptionalFields = true;

        const badValues = clone(raw);
        badValues.current.cloud_cover_low=-20; badValues.current.cloud_cover_mid="60"; badValues.current.cloud_cover_high=150;
        badValues.current.uv_index="3"; badValues.current.weather_code="0";
        badValues.hourly.time[0]="not-a-time";
        mock(badValues); const bad=await getCurrentWeather(beach);
        assert(bad.cloudCoverLow===0 && bad.cloudCoverMid===null && bad.cloudCoverHigh===100 && bad.weatherCode===null && bad.uvIndex===null && bad.hourly===null,"Malformed numeric/hourly values");
        results.normalization = true;

        for (const patch of [{time:null},{time:"2026-02-30T12:00"}]) {
            const value=clone(raw); Object.assign(value.current,patch); mock(value);
            const w=await getCurrentWeather(beach); assert(w.conditionTimeMs===null && w.currentTime===null && w.airTemperature===18,"Missing/invalid current time");
        }
        const noOffset=clone(raw); delete noOffset.utc_offset_seconds; mock(noOffset);
        const no=await getCurrentWeather(beach);
        assert(no.conditionTimeMs===null && no.currentTime===raw.current.time,"Missing offset must not invent instant");
        const summer=clone(raw);summer.utc_offset_seconds=3600;summer.current.time="2026-07-01T12:00";mock(summer);
        assert((await getCurrentWeather(beach)).conditionTimeMs===Date.parse('2026-07-01T11:00:00Z'),"Summer response offset");
        const parse=weatherTime.parseConditionTime;
        assert(parse('2026-10-25T01:30',0)-parse('2026-10-25T01:30',3600)===3600000,"Repeated autumn hour");
        assert(parse('2026-03-29T02:15',3600)-parse('2026-03-29T00:45',0)===1800000,"Spring transition");
        assert(parse('2024-02-29T00:00',0)!==null && parse('2026-02-29T00:00',0)===null && parse('2026-11-08T24:00',0)===null && parse('2026-11-08T12:00',.5)===null,"Strict calendar/offset validation");
        results.civilTimeAndDST = true;

        for (const value of [null,[],{}, {current:[]}, {...raw,current:{}}, {...raw,current:{time:raw.current.time}}, {...raw,latitude:null}, {...raw,error:true}]) {
            mock(value); await rejects(()=>getCurrentWeather(beach),"Malformed response");
        }
        let jsonCalled=false;
        window.fetch=async()=>({ok:false,status:503,json:async()=>{jsonCalled=true;}});
        await rejects(()=>getCurrentWeather(beach),"HTTP failure");assert(!jsonCalled,"HTTP error must not be normalized");
        window.fetch=async()=>({ok:true,json:async()=>{throw new SyntaxError('Bad JSON');}});
        await rejects(()=>getCurrentWeather(beach),"Malformed JSON");
        window.fetch=async()=>{throw new TypeError('Network unavailable');};
        await rejects(()=>getCurrentWeather(beach),"Network failure");
        mock(raw);
        for (const location of [null,{...beach,id:''},{...beach,id:NaN},{...beach,latitude:91},{...beach,longitude:"-9"}]) await rejects(()=>getCurrentWeather(location),"Invalid requested beach");
        assert(calls.length===0,"Invalid identity must not fetch");
        results.failureHandling = true;

        const abort=new AbortController(); abort.abort(); mock(raw);
        await rejects(()=>getCurrentWeather(beach,{signal:abort.signal}),"Aborted before fetch"); assert(calls.length===0,"Pre-abort must not fetch");
        const active=new AbortController();mock(raw);
        await getCurrentWeather(beach,{signal:active.signal});assert(calls[0].options.signal===active.signal,"Signal forwarded");
        let deliver;
        window.fetch=async url=>new URL(url).searchParams.has("models") ? {ok:false} : ({ok:true,json:()=>new Promise(resolve=>deliver=resolve)});
        const late=new AbortController();const pending=getCurrentWeather(beach,{signal:late.signal});
        while(!deliver) await Promise.resolve();
        late.abort();deliver(clone(raw));
        assert((await rejects(()=>pending,"Late response after ignored abort")).name==='AbortError',"Ignored abort must not publish response");
        const mutable={...beach};mock(raw);const request=getCurrentWeather(mutable);mutable.id='other';mutable.latitude=40;
        const captured=await request;
        assert(captured.requestedBeachId===beach.id && captured.requestedLatitude===beach.latitude,"In-flight identity capture");
        results.abortAndIdentityCapture = true;

        const ecmwf = clone(raw);
        Object.assign(ecmwf.current,{cloud_cover:0,cloud_cover_low:0,cloud_cover_mid:0,cloud_cover_high:0,weather_code:0});
        Object.assign(ecmwf.hourly,{cloud_cover:[0,30],cloud_cover_low:[0,5],cloud_cover_mid:[0,20],cloud_cover_high:[0,25],weather_code:[0,1]});
        mock(raw,ecmwf);
        const selected=await getCurrentWeather(beach);
        assert(calls[1].url.searchParams.get("models")==="ecmwf_ifs" && calls[1].url.searchParams.get("past_days")==="5" && !calls[0].url.searchParams.has("models"), "Only secondary cloud request selects ECMWF");
        assert(selected.cloudCover===0 && selected.cloudCoverLow===0 && selected.cloudCoverMid===0 && selected.cloudCoverHigh===0 && selected.weatherCode===0 && selected.description==='Clear sky' && selected.icon==='clear-day', "Complete ECMWF cloud and condition group");
        assert(selected.cloudSource.model==='ecmwf_ifs' && selected.cloudSource.conditionTimeMs===full.conditionTimeMs, "Cloud source provenance");
        const changed = new Set(['cloudCover','cloudCoverLow','cloudCoverMid','cloudCoverHigh','weatherCode','description','icon','hourly','cloudSource']);
        for (const key of Object.keys(full)) if (!changed.has(key)) assert(JSON.stringify(full[key])===JSON.stringify(selected[key]), 'ECMWF must not change '+key);
        for (const key of Object.keys(full.hourly)) {
            const expected = WEATHER_CLOUD_FIELDS.includes(key) ? ecmwf.hourly[key] : full.hourly[key];
            assert(JSON.stringify(selected.hourly[key])===JSON.stringify(expected), 'Hourly cloud and weather code use ECMWF; other series stay Best Match '+key);
        }
        for (const alternative of [null, {...ecmwf,error:true}, {...ecmwf,current:{...ecmwf.current,time:'2026-11-08T11:45'}}, {...ecmwf,current:{...ecmwf.current,cloud_cover_low:null}}]) {
            mock(raw,alternative);const fallback=await getCurrentWeather(beach);
            assert(fallback.cloudSource.status==='fallback' && fallback.cloudCover===60 && fallback.weatherCode===2 && fallback.hourly.cloud_cover_low.join(',')==='20,25', 'Optional source failure/time mismatch falls back as a group');
        }
        const partial = clone(ecmwf);partial.hourly.time=['2026-11-08T13:00'];partial.hourly.cloud_cover_low=[5];partial.hourly.weather_code=[1];
        mock(raw,partial);const gap=await getCurrentWeather(beach);
        assert(gap.hourly.cloud_cover_low[0]===null && gap.hourly.weather_code[0]===null && gap.hourly.cloud_cover_low[1]===5, 'Hourly ECMWF aligns by timestamp with missing hours kept missing');
        window.fetch=async url => new URL(url).searchParams.has('models') ? new Promise(()=>{}) : {ok:true,json:async()=>clone(raw)};
        const timerOriginal=window.setTimeout;window.setTimeout=(fn,delay,...args)=>timerOriginal(fn,delay===3000 ? 0 : delay,...args);
        try { const timeout=await getCurrentWeather(beach);assert(timeout.cloudSource.status==='fallback' && timeout.airTemperature===18,'Cloud timeout preserves base weather even when fetch ignores abort'); }
        finally {window.setTimeout=timerOriginal;}
        let sourceSignal;
        const outer=new AbortController();
        window.fetch=async (url,options)=>{if(new URL(url).searchParams.has('models')) {sourceSignal=options.signal;return new Promise(()=>{});} return {ok:true,json:async()=>clone(raw)};};
        const cloudAbort=getCurrentWeather(beach,{signal:outer.signal});outer.abort();
        assert((await rejects(()=>cloudAbort,'Cloud request cancellation')).name==='AbortError' && sourceSignal.aborted,'Parent cancellation reaches optional source');
        results.ecmwfCloudSource=true;

        const envelope={beachId:beach.id,latitude:beach.latitude,longitude:beach.longitude,
            fetchedAtMs:full.fetchedAtMs,conditionTimeMs:full.conditionTimeMs,weather:full};
        assert(weatherState.evaluate(envelope,beach,now).status==='fresh' && weatherState.evaluate({...envelope,conditionTimeMs:now-3600000},beach,now).status==='expired',"Shared freshness uses valid time");
        assert(weatherState.condition(86).precipitation==='snow' && weatherState.condition(66).precipitation==='rain' && weatherState.evaluate(envelope,null,now).status==='unavailable',"Shared pure semantics");
        results.sharedState = true;
        window.serviceContractResult={ok:true,results};
    } catch (error) {
        window.serviceContractResult={ok:false,results,error:error.stack || String(error)};
    } finally {
        Date.now=originalNow;window.fetch=originalFetch;
    }
})();
