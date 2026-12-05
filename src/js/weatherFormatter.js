//--------------------------------------------------
// Weather Formatter
//
// Formats weather information for display.
// Uses application unit settings and language.
//--------------------------------------------------


//--------------------------------------------------
// Public Functions
//--------------------------------------------------

function formatAirTemperature(weather) {

    if (!weather || weather.airTemperature == null)
        return "--";

    const temperature =
        convertTemperature(weather.airTemperature);

    return `${temperature.toFixed(0)}${getTemperatureSymbol()}`;

}


function formatHumidity(weather) {

    if (!weather || weather.relativeHumidity == null)
        return "--";

    return `${translate("relativeHumidity")} ` +
           `${Math.round(weather.relativeHumidity)}%`;

}


function formatFeelsLike(weather) {

    if (!weather || weather.apparentTemperature == null)
        return "--";

    const temperature =
        convertTemperature(weather.apparentTemperature);

    return `${translate("feelsLike")} ` +
           `${temperature.toFixed(0)}${getTemperatureSymbol()}`;

}


function formatHighLow(weather) {

    if (!weather ||
        weather.highTemperature == null ||
        weather.lowTemperature == null)
        return "--";

    const high =
        convertTemperature(weather.highTemperature);

    const low =
        convertTemperature(weather.lowTemperature);

    return `${translate("highShort")} ${Math.round(high)}${getTemperatureSymbol()}  ` +
           `${translate("lowShort")} ${Math.round(low)}${getTemperatureSymbol()}`;

}


function formatConditions(weather) {

    if (!weather)
        return "--";

    return getTranslatedWeatherDescription(
        weather.weatherCode,
        weather.description
    );

}


function formatWind(weather) {

    if (!weather ||
        weather.windDirection == null ||
        weather.windSpeed == null)
        return "--";

    const speed =
        convertWindSpeed(weather.windSpeed);

    return `${getWindArrow(weather.windDirection)} ` +
           `${getCompassDirection(weather.windDirection)} ` +
           `${Math.round(weather.windDirection)}° ` +
           `${speed.toFixed(0)} ${getWindSpeedSymbol()}`;

}


function formatWindGusts(weather) {

    if (!weather || weather.windGusts == null)
        return "--";

    const gusts =
        convertWindSpeed(weather.windGusts);

    return `${gusts.toFixed(0)} ${getWindSpeedSymbol()}`;

}

function hourlyRainProbability(hourly, index) {
    const probability = hourly?.precipitation_probability?.[index];
    if (!Number.isFinite(probability) || weatherState.condition(hourly.weather_code?.[index]).precipitation === "snow")
        return null;
    return probability;
}

function peakRainProbabilityNextSixHours(weather, now = Date.now()) {
    const hourly = weather?.hourly;
    if (!Array.isArray(hourly?.time) || !Array.isArray(hourly.precipitation_probability)) return 0;
    const end = now + 6 * 3600000;
    let peak = 0;
    for (const [index, time] of hourly.time.entries()) {
        const instant = weatherTime.parseConditionTime(time, weather.utcOffsetSeconds ?? 0);
        if (instant > now && instant <= end)
            peak = Math.max(peak, hourlyRainProbability(hourly, index) ?? 0);
    }
    return peak;
}

// hPa per unit, using the conventional mercury conversions from NIST SP 811.
const PRESSURE_UNIT_SCALES = new Map([
    ["hPa", 1], ["mbar", 1], ["inHg", 33.86389], ["mmHg", 1.333224]
]);

function getBarometricPressureUnit(value) {
    return PRESSURE_UNIT_SCALES.has(value) ? value : "hPa";
}

function formatBarometricPressure(hpa, settings, isChange = false) {
    if (!Number.isFinite(hpa)) return "--";
    const unit = getBarometricPressureUnit(settings.pressureUnit);
    const precision = isChange ? {maximumFractionDigits: unit === "inHg" ? 3 : 1}
        : unit === "inHg" ? {minimumFractionDigits:1, maximumFractionDigits:1}
        : {maximumSignificantDigits:3};
    const number = new Intl.NumberFormat(settings.language, {
        ...precision,
        useGrouping:false
    });
    return `${number.format(hpa / PRESSURE_UNIT_SCALES.get(unit))} ${unit}`;
}

function getThreeHourPressureChange(weather) {
    const level = weather?.seaLevelPressure;
    const times = weather?.hourly?.time;
    const pressures = weather?.hourly?.pressure_msl;
    if (!Number.isFinite(level) || !Number.isFinite(weather.conditionTimeMs) ||
        !Array.isArray(times) || !Array.isArray(pressures)) return null;

    const target = weather.conditionTimeMs - 3 * 3600000;
    let before = null;
    for (const [i, civil] of times.entries()) {
        const time = weatherTime.parseConditionTime(civil, weather.utcOffsetSeconds ?? 0);
        const value = pressures[i];
        if (time === null) continue;
        if (time === target) return Number.isFinite(value) ? level - value : null;
        if (time > target) {
            if (!before || time - before.time > 3600000 || !Number.isFinite(value)) return null;
            const fraction = (target - before.time) / (time - before.time);
            return level - (before.value + (value - before.value) * fraction);
        }
        before = Number.isFinite(value) ? {time, value} : null;
    }
    return null;
}


//--------------------------------------------------
// UV Index
//--------------------------------------------------

function formatUV(weather) {

    if (!weather || weather.uvIndex == null)
        return "--";

    const uv =
        Math.round(weather.uvIndex);

    return `${uv} ${formatUVRisk(weather)}`;

}


function formatUVValue(weather) {

    if (!weather || weather.uvIndex == null)
        return "--";

    return Math.round(weather.uvIndex);

}


function formatUVRisk(weather) {

    if (!weather || weather.uvIndex == null)
        return "--";

    const uv =
        Math.round(weather.uvIndex);

    if (uv <= 2)
        return translate("uvLow");

    if (uv <= 5)
        return translate("uvModerate");

    if (uv <= 7)
        return translate("uvHigh");

    if (uv <= 10)
        return translate("uvVeryHigh");

    return translate("uvExtreme");

}


//==================================================
// Weather Description Translation
//==================================================

function getTranslatedWeatherDescription(weatherCode, fallbackDescription) {
    const condition = weatherState.condition(weatherCode);
    if (condition.translationKey) return translate(condition.translationKey);
    return fallbackDescription && fallbackDescription !== "Unknown" ? fallbackDescription : translate("weatherUnknown");
}


//--------------------------------------------------
// Temperature Conversion
//--------------------------------------------------

function convertTemperature(celsius) {

    if (getTemperatureUnit() === "fahrenheit")
        return (celsius * 9 / 5) + 32;

    return celsius;

}


function getTemperatureUnit() {

    if (typeof appState !== "undefined" &&
        appState.settings &&
        appState.settings.temperatureUnit) {

        return appState.settings.temperatureUnit;

    }

    return "celsius";

}


function getTemperatureSymbol() {

    if (getTemperatureUnit() === "fahrenheit")
        return "°F";

    return "°C";

}


//--------------------------------------------------
// Wind Speed Conversion
//--------------------------------------------------

function convertWindSpeed(kmh) {

    const unit =
        getWindSpeedUnit();

    if (unit === "knots")
        return kmh / 1.852;

    if (unit === "mph")
        return kmh / 1.609344;

    return kmh;

}


function getWindSpeedUnit() {

    if (typeof appState !== "undefined" &&
        appState.settings &&
        appState.settings.windSpeedUnit) {

        return appState.settings.windSpeedUnit;

    }

    return "kmh";

}


function getWindSpeedSymbol() {

    const unit =
        getWindSpeedUnit();

    if (unit === "knots")
        return "kn";

    if (unit === "mph")
        return "mph";

    return "km/h";

}


//--------------------------------------------------
// Compass Direction
//--------------------------------------------------

function getCompassDirection(degrees) {

    const directions = [

        "N",
        "NNE",
        "NE",
        "ENE",
        "E",
        "ESE",
        "SE",
        "SSE",
        "S",
        "SSW",
        "SW",
        "WSW",
        "W",
        "WNW",
        "NW",
        "NNW"

    ];

    const index =
        Math.round(degrees / 22.5) % 16;

    return directions[index];

}


//--------------------------------------------------
// Wind Arrow
//--------------------------------------------------

function getWindArrow(degrees) {

    const arrows = [

        "↑",
        "↗",
        "↗",
        "↗",
        "→",
        "↘",
        "↘",
        "↘",
        "↓",
        "↙",
        "↙",
        "↙",
        "←",
        "↖",
        "↖",
        "↖"

    ];

    const index =
        Math.round(degrees / 22.5) % 16;

    return arrows[index];

}
