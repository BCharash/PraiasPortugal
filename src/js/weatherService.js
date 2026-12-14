//--------------------------------------------------
// Weather Service: Best Match readings with an optional ECMWF cloud override.
// Refresh, freshness policy and deadlines belong to the data manager.
//--------------------------------------------------

const WEATHER_CURRENT_FIELDS = [
    "temperature_2m", "apparent_temperature", "relative_humidity_2m", "dew_point_2m",
    "visibility", "wind_speed_10m", "wind_direction_10m", "wind_gusts_10m",
    "weather_code", "cloud_cover", "cloud_cover_low", "cloud_cover_mid", "cloud_cover_high",
    "precipitation_probability", "precipitation", "rain", "showers", "snowfall", "uv_index", "is_day", "pressure_msl", "shortwave_radiation"
];
const WEATHER_HOURLY_FIELDS = [
    "temperature_2m", "relative_humidity_2m", "dew_point_2m", "visibility",
    "cloud_cover_low", "wind_speed_10m", "weather_code"
];
const WEATHER_OPTIONAL_HOURLY_FIELDS = [
    "wind_gusts_10m", "wind_direction_10m", "is_day", "precipitation_probability", "rain", "showers", "pressure_msl",
    "cloud_cover", "cloud_cover_mid", "cloud_cover_high", "shortwave_radiation_instant", "uv_index", "sunshine_duration"
];
const WEATHER_DAILY_FIELDS = [
    "temperature_2m_max", "temperature_2m_min", "uv_index_max", "uv_index_clear_sky_max", "precipitation_probability_max",
    "sunrise", "sunset", "sunshine_duration", "shortwave_radiation_sum", "moon_phase", "moonrise", "moonset"
];

// All cloud layers and condition codes move together; other readings stay Best Match.
const WEATHER_CLOUD_FIELDS = ["cloud_cover", "cloud_cover_low", "cloud_cover_mid", "cloud_cover_high", "weather_code"];

async function getCurrentWeather(beach, {signal} = {}) {
    if (!beach || !(typeof beach.id === "string" ? beach.id.trim() !== "" : Number.isFinite(beach.id)) ||
        !Number.isFinite(beach.latitude) || Math.abs(beach.latitude) > 90 ||
        !Number.isFinite(beach.longitude) || Math.abs(beach.longitude) > 180) {
        throw new Error("A valid beach identity and coordinates are required for weather.");
    }
    // Capture identity before awaiting: callers cannot retarget an in-flight response.
    const requested = {id: beach.id, latitude: beach.latitude, longitude: beach.longitude};
    const timeZone = beach.timeZone || "Europe/Lisbon";
    const url = new URL("https://api.open-meteo.com/v1/forecast");
    url.search = new URLSearchParams({
        latitude: requested.latitude, longitude: requested.longitude,
        current: WEATHER_CURRENT_FIELDS.join(","), hourly: [...WEATHER_HOURLY_FIELDS, ...WEATHER_OPTIONAL_HOURLY_FIELDS].join(","),
        past_days: 5,
        daily: WEATHER_DAILY_FIELDS.join(","), timezone: timeZone
    });
    const checkAbort = () => {
        if (signal?.aborted) throw signal.reason || new DOMException("Weather request aborted", "AbortError");
    };
    checkAbort();
    const cloudUrl = new URL("https://api.open-meteo.com/v1/forecast");
    cloudUrl.search = new URLSearchParams({
        latitude:requested.latitude, longitude:requested.longitude, models:"ecmwf_ifs",
        current:WEATHER_CLOUD_FIELDS.join(","), hourly:WEATHER_CLOUD_FIELDS.join(","),
        past_days:5, timezone:timeZone
    });
    // The optional source cannot hold up otherwise usable weather for more than 3 s.
    const cloudController = new AbortController();
    const abortCloud = () => cloudController.abort();
    signal?.addEventListener("abort", abortCloud, {once:true});
    const cloudTimer = setTimeout(abortCloud, 3000);
    const primary = fetch(url.href, {signal});
    const clouds = Promise.race([
        fetch(cloudUrl.href, {signal:cloudController.signal})
            .then(response => response.ok ? response.json() : null).catch(() => null),
        new Promise(resolve => cloudController.signal.addEventListener("abort", () => resolve(null), {once:true}))
    ]);
    try {
        const response = await primary;
        checkAbort();
        if (!response.ok) throw new Error(`Unable to retrieve weather (HTTP ${response.status}).`);
        const data = await response.json();
        checkAbort();
        const weather = normalizeWeatherResponse(data, requested, Date.now());
        const cloudData = await clouds;
        checkAbort();
        return applyEcmwfClouds(weather, cloudData);
    } finally {
        clearTimeout(cloudTimer);
        signal?.removeEventListener("abort", abortCloud);
        abortCloud();
    }
}

// Override only a complete, time-aligned cloud group. A failed secondary request
// retains the original group and records the fallback for the cloud-panel label.
function applyEcmwfClouds(weather, data) {
    const current = data?.current;
    const sourceTime = weatherTime.parseConditionTime(current?.time, data?.utc_offset_seconds);
    const valid = !data?.error && Number.isFinite(data?.latitude) && Math.abs(data.latitude) <= 90 &&
        Number.isFinite(data?.longitude) && Math.abs(data.longitude) <= 180 &&
        Number.isFinite(sourceTime) && sourceTime === weather.conditionTimeMs &&
        WEATHER_CLOUD_FIELDS.slice(0,4).every(field => Number.isFinite(current?.[field]) && current[field] >= 0 && current[field] <= 100) &&
        Number.isInteger(current?.weather_code) && !!weatherState.condition(current.weather_code).translationKey;
    if (!valid) return {...weather, cloudSource:{model:"best_match", status:"fallback"}};
    const hourly = weather.hourly ? {...weather.hourly} : null;
    if (hourly) {
        const times = data.hourly?.time;
        const source = new Map(Array.isArray(times) ? times.flatMap((time, i) => {
            const instant = weatherTime.parseConditionTime(time, data.utc_offset_seconds);
            return Number.isFinite(instant) ? [[instant, i]] : [];
        }) : []);
        // Missing ECMWF hours stay missing, rather than silently mixing models.
        const samples = hourly.time.map(time => source.get(weatherTime.parseConditionTime(time, weather.utcOffsetSeconds)));
        for (const field of WEATHER_CLOUD_FIELDS) {
            hourly[field] = samples.map(index => {
                const value = data.hourly?.[field]?.[index];
                if (field === "weather_code")
                    return Number.isInteger(value) && weatherState.condition(value).translationKey ? value : null;
                return Number.isFinite(value) && value >= 0 && value <= 100 ? value : null;
            });
        }
    }
    const code = current.weather_code;
    return {...weather, cloudCover:current.cloud_cover, cloudCoverLow:current.cloud_cover_low,
        cloudCoverMid:current.cloud_cover_mid, cloudCoverHigh:current.cloud_cover_high,
        weatherCode:code, description:getWeatherDescription(code),
        icon:weather.isDay === null && [0,1,2].includes(code) ? "unknown" : getWeatherIcon(code, weather.isDay), hourly,
        cloudSource:{model:"ecmwf_ifs", status:"available", conditionTimeMs:sourceTime, latitude:data.latitude, longitude:data.longitude}};
}

function normalizeWeatherResponse(data, requested, fetchedAtMs) {
    const object = value => value !== null && typeof value === "object" && !Array.isArray(value);
    if (!object(data) || data.error || !object(data.current) ||
        !WEATHER_CURRENT_FIELDS.some(field => Object.hasOwn(data.current, field)) ||
        !Number.isFinite(data.latitude) || Math.abs(data.latitude) > 90 ||
        !Number.isFinite(data.longitude) || Math.abs(data.longitude) > 180) {
        throw new Error("Invalid weather response.");
    }
    const current = data.current;
    const daily = object(data.daily) ? data.daily : {};
    const number = value => Number.isFinite(value) ? value : null;
    const cover = value => Number.isFinite(value) ? Math.max(0, Math.min(100, value)) : null;
    const currentDay = Array.isArray(daily.time)
        ? daily.time.indexOf(typeof current.time === "string" ? current.time.slice(0, 10) : null)
        : 0;
    const first = field => Array.isArray(daily[field]) ? daily[field][currentDay] : null;
    const civil = value => weatherTime.parseConditionTime(value, 0) !== null ? value : null;
    const dailyTemperatureRanges = Array.isArray(daily.time)
        ? Object.fromEntries(daily.time.flatMap((date, index) => civil(`${date}T00:00`) ? [[date, {
            low: number(daily.temperature_2m_min?.[index]),
            high: number(daily.temperature_2m_max?.[index])
        }]] : []))
        : null;
    const dailyUvForecasts = Array.isArray(daily.time)
        ? Object.fromEntries(daily.time.flatMap((date, index) => civil(`${date}T00:00`) ? [[date, {
            peak: number(daily.uv_index_max?.[index]),
            clearSkyPeak: number(daily.uv_index_clear_sky_max?.[index])
        }]] : []))
        : null;
    const sunshineSeconds = value => Number.isFinite(value) && value >= 0 ? value : null;
    const dailySunshineDurations = Array.isArray(daily.time) && Array.isArray(daily.sunshine_duration)
        ? Object.fromEntries(daily.time.flatMap((date, index) => civil(`${date}T00:00`)
            ? [[date, sunshineSeconds(daily.sunshine_duration[index])]] : []))
        : null;
    const dailySolarEnergy = Array.isArray(daily.time) && Array.isArray(daily.shortwave_radiation_sum)
        ? Object.fromEntries(daily.time.flatMap((date, index) => {
            const energy = daily.shortwave_radiation_sum[index];
            // Convert Open-Meteo's daily total from MJ/m² to kWh/m².
            return civil(`${date}T00:00`) && Number.isFinite(energy) && energy >= 0 ? [[date, energy / 3.6]] : [];
        }))
        : null;
    const code = Number.isInteger(current.weather_code) ? current.weather_code : null;
    const isDay = current.is_day === 1 ? true : current.is_day === 0 ? false : null;
    const offset = Number.isInteger(data.utc_offset_seconds) && Math.abs(data.utc_offset_seconds) <= 14 * 3600
        ? data.utc_offset_seconds : null;

    let hourly = null;
    if (object(data.hourly) && Array.isArray(data.hourly.time) && data.hourly.time.every(time => civil(time) !== null) &&
        WEATHER_HOURLY_FIELDS.every(field => Array.isArray(data.hourly[field]) && data.hourly[field].length === data.hourly.time.length)) {
        hourly = {...data.hourly, time: [...data.hourly.time]};
        for (const field of WEATHER_HOURLY_FIELDS) {
            hourly[field] = data.hourly[field].map(field === "cloud_cover_low" ? cover : number);
        }
        for (const field of WEATHER_OPTIONAL_HOURLY_FIELDS) {
            const values = data.hourly[field];
            if (!Array.isArray(values) || values.length !== hourly.time.length) {
                delete hourly[field];
                continue;
            }
            if (field === "is_day") hourly[field] = values.map(value => value === 0 || value === 1 ? value : null);
            else if (field === "precipitation_probability" || field.startsWith("cloud_cover")) hourly[field] = values.map(cover);
            else hourly[field] = values.map(value => Number.isFinite(value) && value >= 0 ? value : null);
        }
    }

    return {
        // Keep model-grid coordinates and all existing civil-time fields intact.
        latitude: data.latitude, longitude: data.longitude,
        timezone: typeof data.timezone === "string" ? data.timezone : null,
        utcOffsetSeconds: offset, currentTime: civil(current.time),
        requestedBeachId: requested.id, requestedLatitude: requested.latitude, requestedLongitude: requested.longitude,
        conditionTimeMs: weatherTime.parseConditionTime(current.time, offset), fetchedAtMs,
        airTemperature: number(current.temperature_2m), apparentTemperature: number(current.apparent_temperature),
        relativeHumidity: number(current.relative_humidity_2m), dewPoint: number(current.dew_point_2m),
        visibility: number(current.visibility),
        seaLevelPressure: number(current.pressure_msl),
        solarIrradiance: number(current.shortwave_radiation),
        highTemperature: number(first("temperature_2m_max")), lowTemperature: number(first("temperature_2m_min")),
        dailyTemperatureRanges,
        windSpeed: number(current.wind_speed_10m), windDirection: number(current.wind_direction_10m), windGusts: number(current.wind_gusts_10m),
        cloudCover: cover(current.cloud_cover), cloudCoverLow: cover(current.cloud_cover_low),
        cloudCoverMid: cover(current.cloud_cover_mid), cloudCoverHigh: cover(current.cloud_cover_high),
        precipitationProbability: number(current.precipitation_probability),
        precipitationProbabilityMax: number(first("precipitation_probability_max")),
        precipitation: number(current.precipitation), rain: number(current.rain),
        showers: number(current.showers), snowfall: number(current.snowfall),
        weatherCode: code, description: getWeatherDescription(code),
        forecastText: typeof data.forecast_text === "string" ? data.forecast_text.trim() || null : null,
        icon: isDay === null && [0,1,2].includes(code) ? "unknown" : getWeatherIcon(code, isDay),
        hourly,
        uvIndex: number(current.uv_index), uvIndexMax: number(first("uv_index_max")),
        uvIndexClearSkyMax: number(first("uv_index_clear_sky_max")), dailyUvForecasts,
        sunshineDuration: sunshineSeconds(first("sunshine_duration")), dailySunshineDurations, dailySolarEnergy,
        sunrise: civil(first("sunrise")), sunset: civil(first("sunset")),
        moonPhase: number(first("moon_phase")), moonrise: civil(first("moonrise")), moonset: civil(first("moonset")),
        isDay
    };
}

// Shared condition semantics; product translation remains in formatters.
function getWeatherDescription(weatherCode) {
    const condition = weatherState.condition(weatherCode);
    if (!condition.translationKey) return "Unknown";
    if (weatherCode === 0) return "Clear sky";
    return condition.label[0] + condition.label.slice(1).toLowerCase();
}

function getWeatherIcon(weatherCode, isDay) {
    const condition = weatherState.condition(weatherCode);
    if (condition.icon === "clear") return isDay ? "clear-day" : "clear-night";
    if (condition.icon === "mainly-clear") return isDay ? "mainly-clear-day" : "mainly-clear-night";
    if (condition.icon === "partly-cloudy") return isDay ? "partly-cloudy-day" : "partly-cloudy-night";
    if (condition.icon === "cloud") return "cloudy";
    if (condition.icon === "storm") return "thunderstorm";
    return condition.drizzle ? "drizzle" : condition.icon;
}
