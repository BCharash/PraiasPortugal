/* Versioned read-only view of accepted local weather. No I/O, timers or prediction. */
(() => {
    "use strict";
    const fields = ["airTemperature", "apparentTemperature", "relativeHumidity", "dewPoint",
        "visibility", "seaLevelPressure", "solarIrradiance", "windSpeed", "windDirection", "windGusts",
        "cloudCover", "cloudCoverLow", "cloudCoverMid", "cloudCoverHigh", "weatherCode",
        "precipitationProbability", "precipitation", "rain", "showers", "snowfall", "uvIndex"];
    const cloudFields = new Set(["cloudCover", "cloudCoverLow", "cloudCoverMid", "cloudCoverHigh", "weatherCode"]);
    const number = value => Number.isFinite(value) ? value : null;
    const grid = source => Object.freeze({latitude:number(source?.latitude), longitude:number(source?.longitude)});

    function create(beach, weather, asOfMs, regional = null) {
        const state = weatherState.evaluate(weather ? {
            beachId:weather.requestedBeachId, latitude:weather.requestedLatitude,
            longitude:weather.requestedLongitude, conditionTimeMs:weather.conditionTimeMs,
            fetchedAtMs:weather.fetchedAtMs, weather
        } : null, beach, asOfMs);
        const accepted = state.weather;
        const local = accepted ? Object.freeze({
            kind:"model", validTimeMs:accepted.conditionTimeMs, fetchedAtMs:accepted.fetchedAtMs,
            issuedAtMs:null, observedAtMs:null,
            sources:Object.freeze({
                weather:Object.freeze({provider:"Open-Meteo", model:"best_match", grid:grid(accepted)}),
                clouds:Object.freeze({provider:"Open-Meteo", model:accepted.cloudSource?.model || "best_match",
                    status:accepted.cloudSource?.status || "fallback",
                    grid:grid(accepted.cloudSource?.model === "ecmwf_ifs" ? accepted.cloudSource : accepted)})
            }),
            values:Object.freeze(Object.fromEntries(fields.map(field => [field, number(accepted[field])]))),
            fieldSources:Object.freeze(Object.fromEntries(fields.map(field => [field, cloudFields.has(field) ? "clouds" : "weather"])))
        }) : null;
        return Object.freeze({schemaVersion:1, asOfMs,
            location:beach ? Object.freeze({beachId:beach.id, latitude:beach.latitude,
                longitude:beach.longitude, timeZone:beach.timeZone || "Europe/Lisbon"}) : null,
            status:state.status, reason:state.reason, ageMs:state.ageMs,
            inputs:Object.freeze({localWeather:local, directionalModel:regional?.directionalModel ?? null,
                windProfile:regional?.windProfile ?? null, satellite:regional?.satellite ?? null, radar:null, lightning:null})});
    }
    window.atmosphericState = Object.freeze({schemaVersion:1, create});
})();
