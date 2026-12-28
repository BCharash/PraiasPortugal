// Lossless input capture plus an optional trace of the existing sunset baseline.
const sunsetResearch = (() => {
    const minute = 60000;
    const clockAt = (time, beach) => environmentContext.clock(time,beach.timeZone || "Europe/Lisbon");
    const positionAt = (time, beach) => {
        const clock = clockAt(time,beach);
        const {altitude,azimuth} = calculateSolarPosition(environmentContext.parseCivil(clock.civilTime),
            beach.latitude,beach.longitude,clock.utcOffsetSeconds);
        return {altitude,azimuth};
    };

    function visibilityAt(weather, beach, instantMs) {
        const hourly = weather?.hourly;
        const time = clockAt(instantMs,beach).civilTime;
        const key = time.slice(0,13)+":00";
        const index = hourly?.time?.indexOf(key) ?? -1;
        const weight = Number(time.slice(14,16))/60;
        const a = hourly?.visibility?.[index], b = hourly?.visibility?.[index+1];
        const consecutive = hourly?.time?.[index+1] && weatherTime.parseConditionTime(hourly.time[index+1],0) -
            weatherTime.parseConditionTime(key,0) === 3600000;
        return Number.isFinite(a) && !weight ? a :
            index>=0 && consecutive && Number.isFinite(a) && Number.isFinite(b) ? a+(b-a)*weight : null;
    }

    function create({beach, weather = null, bundle = null, asOfMs, selectedDate, days = 1}) {
        if (beach) beach={...beach,timeZone:sunsetIntegrated.zoneFor(beach)};
        if (!beach || !Number.isFinite(asOfMs) || !/^\d{4}-\d{2}-\d{2}$/.test(selectedDate)) return null;
        const startDate = environmentContext.parseCivil(selectedDate+"T12:00:00");
        if (!startDate) return null;
        const events = [];
        for (let day=0;day<Math.min(3,Math.max(1,days));day++) {
            const date = new Date(startDate.getTime()+day*86400000).toISOString().slice(0,10);
            const noon = new Date(date+"T12:00:00Z").getTime();
            const intermediates = [];
            const inputsAt = time => ({...regionalAtmosphere.forLocation(bundle,beach,asOfMs,time),
                visibility:visibilityAt(weather,beach,time)});
            const result = sunsetDiagnostics.evaluate(beach,asOfMs,noon,inputsAt,trace=>intermediates.push(trace));
            if (!result) continue;
            const {sunsetMs} = result;
            const twilight = altitude => {
                let low=sunsetMs, high=sunsetMs+180*minute;
                if (positionAt(high,beach).altitude>altitude) return null;
                while (high-low>1000) {
                    const mid=(low+high)/2;
                    if (positionAt(mid,beach).altitude>altitude) low=mid;
                    else high=mid;
                }
                return Math.round((low+high)/2);
            };
            const civilEndMs=twilight(-6), nauticalEndMs=twilight(-12);
            const timeline = [];
            const times = [];
            for(let time=sunsetMs-90*minute;nauticalEndMs!==null&&time<nauticalEndMs;time+=5*minute) times.push(time);
            if (nauticalEndMs!==null) times.push(nauticalEndMs);
            for(const time of times) {
                const {directionalModel,visibility,windProfile} = inputsAt(time);
                const points = directionalModel?.points ?? [];
                timeline.push({instantMs:time,sun:positionAt(time,beach),visibilityMetres:visibility,
                    modelValidTimeMs:directionalModel?.validTimeMs ?? null, windProfileSupplied:!!windProfile,
                    knownCloudValues:points.reduce((n,point)=>n+Object.values(point.cover).filter(Number.isFinite).length,0)});
            }
            const initialized = bundle?.model?.initializedAtMs;
            events.push({date,sunsetMs,civilEndMs,nauticalEndMs,sunAtSunset:positionAt(sunsetMs,beach),
                leadFromInitializationMs:Number.isFinite(initialized)?sunsetMs-initialized:null,
                leadFromCaptureMs:sunsetMs-asOfMs,
                capturedBeforeSunset:asOfMs<sunsetMs,timeline,result,intermediates});
        }
        return {schemaVersion:1,kind:"praias-sunset-research",algorithmVersion:sunsetDiagnostics.version,
            asOfMs,selectedDate,observer:{id:beach.id,name:beach.name??null,latitude:beach.latitude,longitude:beach.longitude,
                timeZone:beach.timeZone||"Europe/Lisbon",elevationMetres:Number.isFinite(beach.elevation)?beach.elevation:null,
                baselineHorizonMetres:0},reservedIndices:{goldenHourIllumination:null,atmosphericTransparency:null},
            configuration:{sampleMinutes:5,inputMinutesBeforeSunset:90,scoreMinutesBeforeSunset:45,
                scoreMaximumMinutesAfterSunset:100,nominalWeatherMinutes:60,nauticalThresholdDegrees:-12,
                civilThresholdDegrees:-6,assumedBaseTopKm:[[.4,1.8],[2.8,5.5],[7,10]],
                diskPathStepKm:15,diskPathLimitKm:300,diskCloudPenalty:.75,diskVisibilityScaleMetres:25000,
                colourHalfSectorDegrees:35,canvasNormalizationSquareDegrees:840,upstreamTransmissionProxy:.7,
                overallWeights:{disk:.25,colour:.5,afterglow:.25},confidenceCap:.35},
            sources:{regionalBundle:bundle, localWeather:weather},events};
    }
    return Object.freeze({create,visibilityAt});
})();
