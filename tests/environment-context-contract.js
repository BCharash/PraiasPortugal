/* No providers: verify identical civil/solar rendering across browser timezones. */
(() => {
    const assert=(value,label)=>{if(!value)throw new Error(label);};
    const beach={id:'A',latitude:39.17454,longitude:-9.35688};
    const results={}, fingerprints=[];
    const cases=[
        ['2026-03-08T02:30:00Z','2026-03-08T02:30:00',0], // US spring gap, valid in Lisbon
        ['2026-03-29T00:59:00Z','2026-03-29T00:59:00',0],
        ['2026-03-29T01:00:00Z','2026-03-29T02:00:00',3600],
        ['2026-07-08T23:30:00Z','2026-07-09T00:30:00',3600],
        ['2026-10-25T00:30:00Z','2026-10-25T01:30:00',3600],
        ['2026-10-25T01:30:00Z','2026-10-25T01:30:00',0],
        ['2026-12-31T23:59:00Z','2026-12-31T23:59:00',0],
        ['2027-01-01T00:00:00Z','2027-01-01T00:00:00',0]
    ];
    try {
        for(const [instant,civil,offset] of cases){
            const ms=Date.parse(instant), context=environmentContext.create(beach,null,ms);
            assert(context.clock.civilTime===civil && context.clock.utcOffsetSeconds===offset,'Lisbon instant conversion '+instant);
            const state=getCelestialState(context.celestialWeather,context.clock), sun=state.sun.position;
            assert(sun && Number.isFinite(sun.altitude) && sun.localTime.getHours()===Number(civil.slice(11,13)), 'Solar clock '+instant);
            assert(sun.utcOffsetSeconds===offset,'Exact repeated-hour offset '+instant);
            const svg=renderCelestialGraphic(state,context.celestialWeather,600,300);
            assert(svg.includes('<svg') && !svg.includes('NaN'),'Finite solar path '+instant);
            fingerprints.push({civil,offset,altitude:sun.altitude,azimuth:sun.azimuth,
                sunrise:sun.sunriseTime.getTime(),sunset:sun.sunsetTime.getTime(),svg});
        }
        results.lisbonClockDSTAndZoneIndependence=true;
        const weather={requestedBeachId:beach.id,requestedLatitude:beach.latitude,requestedLongitude:beach.longitude,
            latitude:0,longitude:0,currentTime:'2026-07-08T23:45',conditionTimeMs:123,fetchedAtMs:456,
            sunrise:'2026-07-08T06:13',sunset:'2026-07-08T21:01',moonPhase:.5};
        const original=JSON.stringify(weather);
        const loaded=environmentContext.create(beach,weather,Date.parse('2026-07-08T11:00:00Z'));
        const state=getCelestialState(loaded.celestialWeather,loaded.clock);
        assert(loaded.celestialWeather.latitude===beach.latitude && loaded.celestialWeather.longitude===beach.longitude,'Selected location rather than provider grid');
        const beforeWeather = environmentContext.create(beach, null, loaded.clock.instantMs);
        const beforeWeatherSun = getCelestialState(beforeWeather.celestialWeather, beforeWeather.clock).sun.position;
        assert(state.sun.position.sunriseTime.getTime() === beforeWeatherSun.sunriseTime.getTime() &&
            state.sun.position.sunsetTime.getTime() === beforeWeatherSun.sunsetTime.getTime(),
            "Weather arrival does not replace the solar crossing times");
        const midnight=environmentContext.create(beach,weather,Date.parse('2026-07-08T23:30:00Z'));
        const next=getCelestialState(midnight.celestialWeather,midnight.clock).sun.position;
        assert(next.sunriseTime.getDate()===9 && next.sunsetTime.getDate()===9,'Midnight changes horizon calendar');
        assert(JSON.stringify(weather)===original && midnight.celestialWeather.currentTime===weather.currentTime,'Model timestamps remain immutable');
        const mismatch=environmentContext.create({...beach,id:'B'},weather,Date.parse('2026-07-08T11:00:00Z'));
        assert(mismatch.celestialWeather.moonPhase===null && mismatch.celestialWeather.sunrise===null,'Wrong beach weather omitted');
        assert(environmentContext.create(null,weather)===null && environmentContext.clock(NaN)===null,'Unavailable location/clock');
        assert(parseCelestialTime('2026-02-30T12:00')===null,'Invalid civil date rejected');
        assert(parseCelestialTime('2026-03-08T02:30').getHours()===2,'Browser DST gap cannot normalize Lisbon civil time');
        const repeat=cases.slice(4,6).map(([instant])=>{
            const c=environmentContext.create(beach,null,Date.parse(instant));return getCelestialState(c.celestialWeather,c.clock).sun.position.altitude;
        });
        assert(repeat[0]!==repeat[1],'Repeated civil hour retains different physical solar positions');
        results.selectedLocationMidnightAndImmutableModel=true;
        for (const [field, direction] of [["sunriseTime", 1], ["sunsetTime", -1]]) {
            const event = state.sun.position[field].getTime() - loaded.clock.utcOffsetSeconds * 1000;
            const at = delta => {
                const c = environmentContext.create(beach, null, event + delta * direction);
                const state = getCelestialState(c.celestialWeather, c.clock);
                return {marker:getSunGraphicState(state.sun.position, 230, 3),
                    svg:renderCelestialGraphic(state, c.celestialWeather, 600, 300)};
            };
            const rayBoundary = direction === 1 ? 60000 : 240000;
            const night = at(-rayBoundary - 1000), grace = at(-59000), contact = at(0), partway = at(60000), daylight = at(240000);
            const exactRayBoundary = at(-rayBoundary);
            assert(at(-rayBoundary + 1).marker.showRays && !at(-rayBoundary - 1).marker.showRays &&
                exactRayBoundary.marker.showRays === (direction === 1),
                "Ray timing follows the exact astronomical instant at " + field);
            assert(contact.marker.y === 218 && at(-1).marker.y > 218,
                "Disc contact follows the calculated event instead of the rounded label at " + field);
            assert(!night.marker.showRays && !night.svg.includes('class="sun-rays"') &&
                !grace.marker.night && grace.svg.includes('class="sun-rays"'), "Rays respect the separate rise and set windows at " + field);
            assert(grace.marker.y > 218 && Math.abs(contact.marker.y - 218) < .15 &&
                partway.marker.y < contact.marker.y && daylight.marker.y < partway.marker.y &&
                daylight.svg.includes('clip-path="url(#celestialAboveHorizonClip)"'), "Disc moves through the fixed horizon at " + field);
            assert(!at(-90000).marker.night && Math.abs(at(-90000).marker.y - 230) < .15 &&
                Math.abs(at(-179000).marker.y - 242) < .28 &&
                getBelowHorizonDiscY(230, 12, 180000) === 242,
                "Solar disc crosses in three minutes independently of the ray grace period at " + field);
            if (direction === -1) {
                for (const elapsed of [90000, 179999, 180000, 210000, 239999]) {
                    const frame = at(-elapsed);
                    assert(frame.marker.showRays && !frame.marker.night &&
                        frame.svg.includes('clip-path="url(#celestialAboveHorizonClip)"'),
                        "Sunset rays stay visible throughout the crossing and the additional minute");
                    if (elapsed >= 180000)
                        assert(frame.marker.y === 242, "Solid Sun stays fully clipped during the extra minute");
                }
                assert(exactRayBoundary.marker.night && exactRayBoundary.marker.y === 251,
                    "Sun switches to the dim nighttime marker once the sunset rays end");
            } else {
                assert(at(-181000).marker.night, "Sunrise uses the nighttime marker before the three-minute crossing");
            }
        }
        results.horizonPresentation=true;
        const skyAt = instant => {
            const context = environmentContext.create(beach, null, Date.parse(instant));
            const state = getCelestialState(context.celestialWeather, context.clock);
            return {state, svg:renderCelestialGraphic(state, context.celestialWeather, 600, 300)};
        };
        const peakY = svg => {
            const path = svg.match(/<path\s+data-dashboard-reading="sunPath"\s+d="([^"]+)"/)[1];
            return Math.min(...Array.from(path.matchAll(/[ML] \S+ (\S+)/g), point => Number(point[1])));
        };
        const summer = peakY(skyAt("2026-06-21T12:00Z").svg);
        const winter = peakY(skyAt("2026-12-21T12:00Z").svg);
        assert(summer >= 20 && summer < 37 && winter > summer + 100, "Solstice scale fills the plot and preserves the seasonal difference");
        const beforeMidnight = skyAt("2026-06-29T22:59Z");
        const afterMidnight = skyAt("2026-06-29T23:01Z");
        const moonPath = svg => svg.match(/class="moon-trajectory" d="([^"]+)"/)[1];
        const pathHeights = path => Array.from(path.matchAll(/[ML] \S+ (\S+)/g), point => Number(point[1]));
        const lunarHeights = pathHeights(moonPath(beforeMidnight.svg));
        const solarPath = beforeMidnight.svg.match(/<path\s+data-dashboard-reading="sunPath"\s+d="([^"]+)"/)[1];
        const solarHeights = pathHeights(solarPath.split(" M ")[0]);
        assert(solarHeights[0] === 218 && solarHeights.at(-1) === 218 &&
            [lunarHeights[0], lunarHeights.at(-1)].every(y => Math.abs(y - (230 - 17 * 95 / 128)) < .01),
            "Daytime arcs end one visible disc radius above the horizon");
        assert(beforeMidnight.state.moon.isVisible && afterMidnight.state.moon.isVisible &&
            /<image href="assets\/moon\/moon-\d+\.png"[^>]*width="34" height="34">\s*<title>Full Moon<\/title>/.test(beforeMidnight.svg) &&
            moonPath(beforeMidnight.svg) === moonPath(afterMidnight.svg), "Continuous visible lunar pass across Lisbon midnight");
        assert(/id="dashboardMoonrise"[^>]+>\d\d:\d\d · 29\/06<\/text>/.test(afterMidnight.svg) &&
            /id="dashboardMoonset"[^>]+>\d\d:\d\d<\/text>/.test(afterMidnight.svg),
            "The same lunar pass retains the previous date on its moonrise label");
        const lunarPass = getMoonTrajectory(beforeMidnight.state.moon.instantMs, beach.latitude, beach.longitude);
        assert(lunarPass[0].altitude === 0 && lunarPass.at(-1).altitude === 0 &&
            lunarPass.slice(1, -1).every(point => point.altitude > 0), "Lunar path meets the shared horizon at both ends");
        for (const [event, nightDirection] of [[lunarPass[0], -1], [lunarPass.at(-1), 1]]) {
            const lunarMarker = elapsed => {
                const instant = new Date(event.instantMs + elapsed * nightDirection).toISOString();
                return skyAt(instant).svg.match(/<g class="moon-position"([^>]*)>\s*<image [^>]+ y="([^"]+)"/);
            };
            const halfway = lunarMarker(90000);
            const parked = lunarMarker(185000);
            assert(halfway[1].includes("celestialAboveHorizonClip") && Math.abs(Number(halfway[2]) + 17 - 230) < .15 &&
                !parked[1].includes("clip-path") && Number(parked[2]) + 17 === 251,
                "Lunar disc crosses in three minutes, then uses the nighttime track");
        }
        const evening = ["2026-12-02T21:19Z", "2026-12-02T22:19Z"].map(skyAt);
        const moonXs = evening.map(({state, svg}) => {
            const marker = svg.match(/class="moon-position" opacity="0.6">\s*<image [^>]+ x="([^"]+)" y="([^"]+)" width="34" height="34"/);
            const track = svg.match(/class="moon-return-track" x1="([^"]+)" x2="([^"]+)"\s*y1="([^"]+)" y2="([^"]+)"/);
            assert(!state.moon.isVisible && marker && track, "Below-horizon Moon and return track rendered");
            const x = Number(marker[1]) + 17;
            const y = Number(marker[2]) + 17;
            const [, left, right, y1, y2] = track.map(Number);
            assert(y === 251 && y === y1 && y === y2 && x >= left && x <= right,
                "Below-horizon Moon stays on the horizontal line between its arc endpoints");
            const labels = Array.from(svg.matchAll(/<text id="dashboard(?:Sunrise|Sunset|Moonrise|Moonset)"[^>]+ y="(\d+)"/g));
            assert(labels.length === 4 && labels.every(label => Number(label[1]) >= y + 29),
                "Rise and set labels clear the markers on the return tracks");
            return x;
        });
        assert(moonXs[1] < moonXs[0], "Moon moves back toward moonrise on the horizontal track");
        results.solsticeScaleAndLunarPass=true;
        const label = (svg, id) => svg.match(new RegExp('<text id="' + id + '"[^>]*>([^<]*)'))?.[1];
        const expectedEvent = (time, asOf) => {
            const civil = environmentContext.clock(time).civilTime;
            const rounded = environmentContext.clock(Math.round(time / 60000) * 60000).civilTime;
            const today = environmentContext.clock(asOf).civilTime.slice(0,10);
            const day = civil.slice(0,10);
            return (rounded.startsWith(day) ? rounded : civil).slice(11,16) +
                (day === today ? "" : ` · ${day.slice(8,10)}/${day.slice(5,7)}`);
        };
        const at = ms => skyAt(new Date(ms).toISOString());
        for (const seed of ['2026-12-04T00:00Z','2026-03-28T00:00Z','2026-10-24T00:00Z']) {
            const pass = getMoonTrajectory(Date.parse(seed), beach.latitude, beach.longitude);
            const completedSet = pass.at(-1);
            const afterSet = completedSet.instantMs + 60000;
            const nextPass = getMoonTrajectory(afterSet, beach.latitude, beach.longitude);
            const nextRise = nextPass[0].instantMs;
            const previous = at(completedSet.instantMs - 60000);
            assert(label(previous.svg,'dashboardMoonset') === expectedEvent(completedSet.instantMs, completedSet.instantMs-60000), 'Upcoming moonset belongs to the active pass');
            assert(label(previous.svg,'dashboardMoonrise') === expectedEvent(pass[0].instantMs, completedSet.instantMs-60000), 'Moonrise remains on the active pass until moonset');
            assert(!previous.svg.match(/<g class="moon-position"[^>]*>([\s\S]*?)<\/g>/)[1].includes("sun-rays"), "Moon marker uses only the lunar phase image");
            // Deliberately clear the cache before each render: cold loads/simulator jumps
            // must select the completed event without relying on earlier renders.
            const nightSamples = [afterSet, (afterSet+nextRise)/2, nextRise-60000];
            const date = environmentContext.clock(afterSet).civilTime.slice(0,10);
            const midnightCivil = Date.parse(date) + 86400000;
            const midnight = midnightCivil - environmentContext.clock(midnightCivil).utcOffsetSeconds*1000;
            if (midnight-60000 > afterSet && midnight+60000 < nextRise)
                nightSamples.push(midnight-60000,midnight+60000);
            for (const time of nightSamples) {
                moonSetLabelCache.clear();
                const view = at(time);
                assert(!view.state.moon.isVisible && label(view.svg,'dashboardMoonset') === expectedEvent(completedSet.instantMs,time), 'Moonset retained until the next moonrise');
                assert(label(view.svg,'dashboardMoonrise') === expectedEvent(nextRise,time), 'Moonrise advances at moonset and follows the Lisbon date');
                assert(moonPath(view.svg) === moonPath(at(afterSet).svg), 'Overnight label selection does not replace the next lunar path');
                fingerprints.push([seed,environmentContext.clock(time).civilTime,label(view.svg,'dashboardMoonset')]);
            }
            const risen = at(nextRise + 60000);
            assert(risen.state.moon.isVisible && label(risen.svg,'dashboardMoonset') === expectedEvent(nextPass.at(-1).instantMs,nextRise+60000), 'Moonset advances at the next moonrise');
        }
        const physical = civil => civil.getTime() - getPortugalUtcOffsetSeconds(civil)*1000;
        for (const day of ['2026-12-04','2026-03-28','2026-10-24']) {
            const afternoon = skyAt(day+'T12:00Z');
            const sun = afternoon.state.sun.position;
            const completedSet = physical(sun.sunsetTime), nextRise = physical(sun.nextSunriseTime);
            const midnight = physical(environmentContext.parseCivil(sun.nextSunriseTime.toISOString().slice(0,10) + "T00:00"));
            for (const time of [completedSet-60000,completedSet+60000,midnight-60000,midnight+60000,nextRise-60000]) {
                const view = at(time);
                assert(label(view.svg,'dashboardSunset') === expectedEvent(completedSet,time), 'Sunset retained across midnight until sunrise');
                const rise = time < completedSet ? physical(sun.sunriseTime) : nextRise;
                assert(label(view.svg,'dashboardSunrise') === expectedEvent(rise,time), 'Sunrise advances at sunset and follows the Lisbon date');
                fingerprints.push([day,environmentContext.clock(time).civilTime,label(view.svg,'dashboardSunset')]);
            }
            const risen = at(nextRise+60000);
            assert(label(risen.svg,'dashboardSunset') === expectedEvent(physical(risen.state.sun.position.sunsetTime),nextRise+60000), 'Sunset advances at the next sunrise');
        }
        results.setLabelsFollowRiseBoundaries=true;
        window.environmentContractResult={ok:true,results,fingerprints};
    }catch(error){window.environmentContractResult={ok:false,results,error:error.stack||String(error)};}
})();
