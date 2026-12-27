const AIR_QUALITY_URL = "https://air-quality-api.open-meteo.com/v1/air-quality";

async function getCurrentAirQuality(beach, {signal, tryGlobalAerosol = false} = {}) {
    const parameters = {
        latitude:beach.latitude, longitude:beach.longitude,
        hourly:"aerosol_optical_depth,dust", timezone:"GMT", past_days:1, forecast_days:3
    };
    async function request(extra) {
        const url = new URL(AIR_QUALITY_URL);
        url.search = new URLSearchParams({...parameters,...extra});
        const response = await fetch(url.href, {signal});
        if (!response.ok) throw new Error("Unable to retrieve air quality.");
        const payload = await response.json();
        if (payload?.error) throw new Error("Invalid air quality response.");
        return payload;
    }
    const payload = await request({current:"european_aqi,pm2_5,pm10,dust"});
    let aerosol = readHourlyAerosol(payload, "auto");
    const current = payload?.current;
    const hasCurrent = ["european_aqi", "pm2_5", "pm10", "dust"]
        .some(key => airQualityNumber(current?.[key]) !== null);
    if (!aerosol && tryGlobalAerosol && !signal?.aborted) {
        try {
            aerosol = readHourlyAerosol(await request({domains:"cams_global"}), "cams_global");
        } catch {
            // Optional atmospheric data must not prevent the dashboard readings.
        }
    }
    if (!hasCurrent && !aerosol)
        throw new Error("Air quality response contains no usable readings.");
    return {
        aqi:airQualityNumber(current?.european_aqi),
        pm25:airQualityNumber(current?.pm2_5),
        pm10:airQualityNumber(current?.pm10),
        dust:airQualityNumber(current?.dust),
        modelTimeMs:weatherTime.parseConditionTime(current?.time, 0),
        aerosol,
        fetchedAtMs:Date.now()
    };
}

function airQualityNumber(value) {
    return Number.isFinite(value) && value >= 0 ? value : null;
}

function readHourlyAerosol(payload, domain) {
    const {hourly} = payload;
    if (!Array.isArray(hourly?.time) || !Array.isArray(hourly.aerosol_optical_depth)) return null;
    const hourMs = 3600000;
    const hours = Object.create(null);
    hourly.time.forEach((time,index) => {
        const validTimeMs = weatherTime.parseConditionTime(time,0);
        const aod = airQualityNumber(hourly.aerosol_optical_depth[index]);
        if (Number.isFinite(validTimeMs) && validTimeMs % hourMs === 0 && aod !== null) {
            hours[validTimeMs] = {aod,dust:airQualityNumber(hourly.dust?.[index])};
        }
    });
    if (!Object.keys(hours).length) return null;
    return {domain,hours,fetchedAtMs:Date.now()};
}

function sampleHourlyAerosol(series, forecastTimeMs, asOfMs) {
    const fallback = reason => ({source:"assumed-default",forecastTimeMs,reason,
        domain:series?.domain ?? null,fetchedAtMs:series?.fetchedAtMs ?? null});
    if (!series) return fallback("hourly-aod-unavailable");
    if (asOfMs - series.fetchedAtMs >= 3600000) return fallback("hourly-aod-stale");
    const hourMs = 3600000;
    const lowerTimeMs = Math.floor(forecastTimeMs/hourMs)*hourMs;
    const fraction = (forecastTimeMs-lowerTimeMs)/hourMs;
    const upperTimeMs = lowerTimeMs + (fraction ? hourMs : 0);
    const lower = series.hours[lowerTimeMs], upper = series.hours[upperTimeMs];
    if (!lower || !upper) return fallback("missing-hourly-aod-bracket");
    const blend = field => lower[field] === null || upper[field] === null ? null :
        lower[field]+(upper[field]-lower[field])*fraction;
    return {source:"open-meteo-cams-hourly-aod550",domain:series.domain,fetchedAtMs:series.fetchedAtMs,
        forecastTimeMs,lowerTimeMs,upperTimeMs,fraction,lowerAod:lower.aod,upperAod:upper.aod,
        aod:blend("aod"),dustUgM3:blend("dust")};
}
