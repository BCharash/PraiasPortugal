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

    return `${temperature.toFixed(0)} ${getTemperatureSymbol()}`;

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

function rainForecastNextSixHours(weather, start = Date.now()) {
    const hourly = weather?.hourly;
    const hours = 6;
    const end = start + hours * 3600000;
    let probability = 0;
    let rainfall = 0;
    let completeHours = 0;
    for (const [index, time] of (hourly?.time ?? []).entries()) {
        const instant = weatherTime.parseConditionTime(time, weather.utcOffsetSeconds ?? 0);
        if (!(instant > start && instant <= end)) continue;
        probability = Math.max(probability, hourlyRainProbability(hourly, index) ?? 0);
        const rain = hourly.rain?.[index];
        const showers = hourly.showers?.[index];
        if (Number.isFinite(rain) && Number.isFinite(showers)) {
            rainfall += rain + showers;
            completeHours++;
        }
    }
    return {probability, rainfall: completeHours === hours ? rainfall : null};
}

// hPa per unit, using the conventional mercury conversions from NIST SP 811.
const PRESSURE_UNIT_SCALES = new Map([
    ["hPa", 1], ["mbar", 1], ["inHg", 33.86389], ["mmHg", 1.333224], ["kPa", 10]
]);

function getBarometricPressureUnit(value) {
    return PRESSURE_UNIT_SCALES.has(value) ? value : "hPa";
}

function formatBarometricPressure(hpa, settings, isChange = false) {
    if (!Number.isFinite(hpa)) return "--";
    return `${pressureNumber(hpa, settings, isChange)} ${getBarometricPressureUnit(settings.pressureUnit)}`;
}

/* Pressure stays in hPa; every interval uses the same hourly model timeline. */
function pressureCategory(value) {
    return !Number.isFinite(value) ? null : value < 990 ? 0 : value < 1005 ? 1 : value < 1020 ? 2 : value < 1030 ? 3 : 4;
}

function pressureTendency(delta) {
    if (!Number.isFinite(delta)) return null;
    // Ties round upward in magnitude, including subtraction noise at boundaries.
    const tenths = Math.floor(Math.abs(delta) * 10 + .5 + 1e-9);
    const count = tenths < 10 ? 0 : tenths <= 35 ? 1 : tenths <= 60 ? 2 : 3;
    return count ? (delta > 0 ? "↑" : "↓").repeat(count) : "↔";
}

function pressureTimeline(weather) {
    const reference = weather?.conditionTimeMs;
    const times = weather?.hourly?.time ?? [];
    const values = weather?.hourly?.pressure_msl ?? [];
    // Open-Meteo ISO timestamps use the response's fixed UTC offset throughout
    // the series, including across DST. Parse that provider grid consistently;
    // only presentation converts the resulting instants to Lisbon civil time.
    const samples = times.map((time, i) => ({
        time:weatherTime.parseConditionTime(time, weather.utcOffsetSeconds ?? 0), value:values[i]
    }));
    const at = target => {
        if (!Number.isFinite(target)) return null;
        let before = null;
        for (const sample of samples) {
            if (!Number.isFinite(sample.time)) continue;
            if (sample.time === target) return Number.isFinite(sample.value) ? sample.value : null;
            if (sample.time > target) {
                if (!before || sample.time - before.time !== 3600000 || !Number.isFinite(before.value) || !Number.isFinite(sample.value)) return null;
                return before.value + (sample.value - before.value) * (target - before.time) / 3600000;
            }
            before = sample;
        }
        return null;
    };
    const endpoints = Array.from({length:9}, (_, i) => at(Number.isFinite(reference) ? reference + (i - 4) * 3 * 3600000 : NaN));
    const bars = Array.from({length:8}, (_, i) => ({
        start:reference + (i - 4) * 3 * 3600000, end:reference + (i - 3) * 3 * 3600000,
        delta:Number.isFinite(endpoints[i]) && Number.isFinite(endpoints[i+1]) ? endpoints[i+1] - endpoints[i] : null
    }));
    return {reference, value:endpoints[4], bars};
}

function pressureNumber(value, settings, change = false, detail = false) {
    if (!Number.isFinite(value)) return "--";
    const unit = getBarometricPressureUnit(settings.pressureUnit);
    const converted = value / PRESSURE_UNIT_SCALES.get(unit);
    let digits = unit === "inHg" ? 2 : unit === "kPa" ? (change ? 2 : 1) : 0;
    if (detail) {
        digits++;
        while (converted !== 0 && Math.abs(converted) < .5 * 10 ** -digits && digits < 10) digits++;
    }
    const rounded = Number(converted.toFixed(digits));
    return new Intl.NumberFormat(settings.language, {minimumFractionDigits:digits, maximumFractionDigits:digits,
        useGrouping:false, signDisplay:change ? "exceptZero" : "auto"}).format(rounded === 0 ? 0 : rounded);
}


function getThreeHourPressureChange(weather) { return pressureTimeline(weather).bars[3].delta; }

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
