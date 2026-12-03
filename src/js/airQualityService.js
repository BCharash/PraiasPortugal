const AIR_QUALITY_URL = "https://air-quality-api.open-meteo.com/v1/air-quality";

async function getCurrentAirQuality(beach, {signal} = {}) {
    const url = new URL(AIR_QUALITY_URL);
    url.search = new URLSearchParams({
        latitude:beach.latitude, longitude:beach.longitude,
        current:"european_aqi,pm2_5,pm10,dust", timezone:"GMT"
    });
    const response = await fetch(url.href, {signal});
    if (!response.ok) throw new Error("Unable to retrieve air quality.");
    const payload = await response.json();
    const current = payload?.current;
    const concentration = value => Number.isFinite(value) && value >= 0 ? value : null;
    if (payload?.error || !current || !["european_aqi", "pm2_5", "pm10", "dust"].some(key => concentration(current[key]) !== null))
        throw new Error("Air quality response contains no usable readings.");
    return {
        aqi:concentration(current.european_aqi),
        pm25:concentration(current.pm2_5),
        pm10:concentration(current.pm10),
        dust:concentration(current.dust),
        modelTimeMs:weatherTime.parseConditionTime(current.time, 0),
        fetchedAtMs:Date.now()
    };
}
