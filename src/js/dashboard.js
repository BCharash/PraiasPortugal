/*
 * --------------------------------------------------
 * dashboard.js
 * --------------------------------------------------
 *
 * Purpose:
 *     Coordinate the dashboard widgets.
 *
 * Responsibilities:
 *     - Initialize dashboard widgets.
 *     - Update dashboard widgets.
 */

//--------------------------------------------------
// Initialization
//--------------------------------------------------

function initializeDashboard() {

    initializeBeachHeader();
    initializeConditions();
    initializeCelestialPopovers();
    initializeDashboardCharts();
    initializeDashboardReadingSettings();
    initializeReadingDisclosures();
    initializePressurePanel();
    initializeCloudSummaryLayout();
    initializeLightning();
    document.getElementById("dashboardRefresh").addEventListener("click", async () => {
        void refreshLightning(true);
        const beachId = appState.selectedBeachId;
        if (beachId != null && !currentDashboardData?.manualRefreshPending)
            await displayBeach(beachId, {manualRefresh:true});
    });

}


//--------------------------------------------------
// Updates
//--------------------------------------------------

function updateDashboard(dashboardData) {

    updateBeachHeader(dashboardData.beach);

    updateAlerts(dashboardData.beach);

    updateConditions(dashboardData);
    updateDashboardPanels(dashboardData);
    updateDashboardRefresh(dashboardData);
    updateDashboardLightning(dashboardData.beach);
    updateDashboardCharts(dashboardData);
    syncReadingDisclosures();

}

function updateDashboardPanels({weather, marine, tide, marinePending, marineStatus, marineScope, marineGridConcern, airQuality, airQualityPending, airQualityFailed}) {
    const put = (id, value) => {
        const node = document.getElementById(id);
        // The isolated sky preview omits the cloud disclosure.
        if (node) setText(node, value);
    };
    const temperatureDecimals = getTemperatureUnit() === "fahrenheit" ? 0 : 1;
    const temperatureUnit = getTemperatureSymbol();
    const temperatureValue = value => Number.isFinite(value)
        ? convertTemperature(value).toFixed(temperatureDecimals) : null;
    const airTemperature = value => value === null ? "--" : `${value} ${temperatureUnit}`;
    const speedUnit = getWindSpeedSymbol();
    const speed = (value, decimals) => Number.isFinite(value)
        ? `${convertWindSpeed(value).toFixed(decimals)} ${speedUnit}` : "--";
    updateDashboardMeasurement("dashboardAirReading", airTemperature(temperatureValue(weather?.airTemperature)), temperatureUnit);
    const low = temperatureValue(weather?.lowTemperature), high = temperatureValue(weather?.highTemperature);
    const range = low !== null && high !== null ? `${low}–${airTemperature(high)}` : airTemperature(low ?? high);
    updateDashboardMeasurement("dashboardAirRange", range, temperatureUnit);
    updateDashboardMeasurement("dashboardFeelsLike", airTemperature(temperatureValue(weather?.apparentTemperature)), temperatureUnit);
    updateDashboardMeasurement("dashboardHumidity", Number.isFinite(weather?.relativeHumidity) ? `${Math.round(weather.relativeHumidity)}%` : "--", "%");
    const preview = liveSkyController?.getPreview();
    updateDashboardCloudSun(preview?.weather ?? weather, preview?.clock);
    const context = environmentContext.create(findBeach(appState.selectedBeachId), weather);
    const celestial = context && getCelestialState(context.celestialWeather, context.clock);
    const sun = celestial?.sun.position;
    if (!preview) updateLiveSkyDetails({weather, status:currentDashboardData?.weatherStatus}, {solarElevation:sun?.altitude});
    const minutes = sun?.sunriseTime && sun?.sunsetTime ? Math.round((sun.sunsetTime - sun.sunriseTime) / 60000) : null;
    put("dashboardDaylight", `${translate("daylightDuration")} ${minutes === null ? "--" : `${Math.floor(minutes/60)}h\u00a0${minutes%60}m`}`);
    updateDashboardMeasurement("dashboardWind", speed(weather?.windSpeed, 0), speedUnit);
    const gusts = formatWindGusts(weather);
    updateDashboardMeasurement("dashboardWindGusts", gusts, speedUnit);
    document.getElementById("dashboardWindGusts").title = gusts === "--" ? "" : `${translate("windGustsLabel")} ${gusts}`;
    updateDashboardDirection("dashboardWindDirection", weather?.windDirection);
    updateDashboardAirQuality(airQuality, airQualityPending, airQualityFailed);
    updateDashboardPressure(weather);

    updateDashboardMeasurement("dashboardSeaTemp", Number.isFinite(marine?.sea?.temperature) ? formatSeaTemperature(marine) : "--", temperatureUnit);
    updateDashboardMeasurement("dashboardWaterCurrent", speed(marine?.current?.velocity, 1), speedUnit);
    updateDashboardDirection("dashboardCurrentDirection", marine?.current?.direction);
    updateDashboardMeasurement("dashboardSurf", dashboardWaveHeight(marine?.waves?.height), getWaveHeightSymbol());
    updateDashboardMeasurement("dashboardSurfPeriod", dashboardWavePeriod(marine?.waves?.period), "s");
    updateDashboardDirection("dashboardSurfDirection", marine?.waves?.direction);
    updateDashboardWaveComponent("Swell", marine?.swell);
    updateDashboardWaveComponent("WindWave", marine?.windWaves, 1);
    updateDashboardTide(tide);
    const seaLevelLabel = document.getElementById("dashboardOffshoreSeaLevelLabel");
    if (seaLevelLabel) seaLevelLabel.hidden = marineScope !== "offshore-reference" || !tide;
    const tideHeading = document.getElementById("tideHeading");
    if (tideHeading) {
        const label = marineScope === "offshore-reference" ? "offshoreModelSeaLevel" : "tideLabel";
        tideHeading.dataset.i18nAria = label;
        tideHeading.setAttribute("aria-label", translate(label));
    }

    const reference = document.getElementById("dashboardMarineReference");
    reference.hidden = marineScope !== "offshore-reference";
    const status = document.getElementById("dashboardMarineStatus");
    if (marineScope === "unverified") {
        status.hidden = true;
        status.textContent = "";
        return;
    }
    const availability = marine && marineStatus === "ready" ? "" : translate(marinePending ? "marineLoading"
        : marine ? "marineRetained" : "marineUnavailable");
    const concern = marineGridConcern && marine ? translate("marineGridConcern") : "";
    status.textContent = [availability, concern].filter(Boolean).join(" · ");
    status.hidden = !status.textContent;
}


function updateDashboardMeasurement(id, formatted, unit) {
    const node = document.getElementById(id);
    if (node) node.replaceChildren(dashboardMeasurementContent(formatted, unit));
}

function dashboardMeasurementContent(formatted, unit) {
    const content = document.createDocumentFragment();
    const escapedUnit = unit.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const measurements = new RegExp(`([+−-]?\\d+(?:[.,\\u00a0\\u202f]\\d+)*) ?(${escapedUnit})(?![\\p{L}\\p{N}])`, "gu");
    let end = 0;
    for (const match of formatted.matchAll(measurements)) {
        const [text, value, symbol] = match;
        const measurement = document.createElement("span");
        measurement.className = "environment-measurement";
        const unitLabel = document.createElement("span");
        unitLabel.className = "environment-value-qualifier";
        unitLabel.textContent = symbol;
        measurement.append(`${value} `, unitLabel);
        content.append(formatted.slice(end, match.index), measurement);
        end = match.index + text.length;
    }
    content.append(formatted.slice(end));
    return content;
}

function updateDashboardAirQuality(quality, pending, failed) {
    const number = new Intl.NumberFormat(appState.settings.language, {maximumFractionDigits:1});
    const aqi = quality?.aqi;
    const status = document.getElementById("dashboardAirQualityStatus");
    const aqiText = document.getElementById("dashboardAqi");
    const categories = ["aqiGood", "aqiFair", "aqiModerate", "aqiPoor", "aqiVeryPoor", "aqiExtremelyPoor"];
    const hasAqi = Number.isFinite(aqi);
    const band = hasAqi ? Math.min(5, Math.max(0, Math.ceil(aqi / 20) - 1)) : 0;
    const category = document.getElementById("dashboardAqiCategory");
    setText(document.getElementById("dashboardAqiNumber"), hasAqi ? number.format(aqi) : "--");
    setText(category, hasAqi ? translate(categories[band]) : "");
    category.hidden = !hasAqi;
    aqiText.classList.toggle("air-quality-elevated", band >= 2);
    for (const [id, value, elevated] of [
        ["dashboardPm25", quality?.pm25, quality?.pm25 > 15],
        ["dashboardPm10", quality?.pm10, quality?.pm10 > 45],
        ["dashboardDust", quality?.dust, false]
    ]) {
        const reading = document.getElementById(id);
        updateDashboardMeasurement(id, Number.isFinite(value) ? `${number.format(value)} µg/m³` : "--", "µg/m³");
        reading.classList.toggle("air-quality-elevated", elevated);
    }
    const message = pending ? "airQualityLoading" : failed && quality ? "airQualityRetained"
        : quality ? null : "airQualityUnavailable";
    status.hidden = !message;
    status.textContent = message ? translate(message) : "";
}

function updateDashboardCloudSun(weather, clock) {
    const put = (id, value) => {
        const node = document.getElementById(id);
        if (node) setText(node, value);
    };
    updateDashboardSunshine(weather, clock);
    put("dashboardCloudCover", Number.isFinite(weather?.cloudCover) ? `${Math.round(weather.cloudCover)}%` : "--");
    const cloudSource = document.getElementById("dashboardCloudSource");
    if (cloudSource) {
        cloudSource.hidden = !weather?.cloudSource;
        cloudSource.textContent = !weather?.cloudSource ? "" : translate(weather.cloudSource.model === "ecmwf_ifs" ? "cloudSourceEcmwf" : "cloudSourceFallback");
    }
    put("dashboardCloudUv", formatUVValue(weather));
    put("dashboardCloudUvRisk", formatUVRisk(weather));
    const uvForecast = getDailyUvForecast(weather, clock);
    const uvNumber = new Intl.NumberFormat(appState.settings.language, {maximumFractionDigits:1});
    const uvPeak = value => Number.isFinite(value) && value >= 0 ? uvNumber.format(value) : "--";
    put("dashboardCloudUvPeak", uvPeak(uvForecast?.peak));
    put("dashboardCloudUvClearSky", uvPeak(uvForecast?.clearSkyPeak));
    put("dashboardIrradiance", Number.isFinite(weather?.solarIrradiance) ? `${Math.round(weather.solarIrradiance)} W/m²` : "--");
}

function updateDashboardSunshine(weather, clock) {
    const today = environmentContext.clock().civilTime.slice(0, 10);
    const seconds = clock ? weather?.hourlySunshineDuration : weather?.dailySunshineDurations?.[today] ??
        (!weather?.dailySunshineDurations && weather?.currentTime?.slice(0, 10) === today ? weather?.sunshineDuration : null);
    const number = new Intl.NumberFormat(appState.settings.language, {maximumFractionDigits:1});
    const value = !Number.isFinite(seconds) ? "--"
        : clock ? `${Math.round(seconds / 60)} min` : `${number.format(seconds / 3600)} h`;
    for (const id of ["dashboardSunshine", "dashboardSunshineSummary"]) {
        const node = document.getElementById(id);
        if (node) setText(node, value);
        const label = document.getElementById(`${id}Label`);
        if (label) setText(label, translate(clock ? "sunshineForecastHour" : "sunshineToday"));
    }
}

function dashboardWaveHeight(height) {
    return Number.isFinite(height) ? `${convertWaveHeight(height).toFixed(1)} ${getWaveHeightSymbol()}` : "--";
}

function dashboardWavePeriod(period, decimals = 0) {
    return Number.isFinite(period) ? `${period.toFixed(decimals)} s` : "--";
}

function updateDashboardWaveComponent(name, waves, periodDecimals) {
    const base = `dashboard${name}`;
    const row = document.getElementById(`${base}Row`);
    // Settings owns visibility. Calm (zero) and unavailable readings still belong
    // in the selected disclosure; their values distinguish them without hiding rows.
    row.hidden = false;
    updateDashboardMeasurement(`${base}Height`, dashboardWaveHeight(waves?.height), getWaveHeightSymbol());
    updateDashboardMeasurement(`${base}Period`, dashboardWavePeriod(waves?.period, periodDecimals), "s");
    updateDashboardDirection(`${base}Direction`, waves?.direction);
}

function updateDashboardDirection(id, degrees) {
    const node = document.getElementById(id);
    if (!Number.isFinite(degrees)) {
        node.textContent = "--";
        node.removeAttribute("aria-label");
        node.removeAttribute("title");
        return;
    }
    const bearing = ((degrees % 360) + 360) % 360;
    const arrow = document.createElement("span");
    const current = id === "dashboardCurrentDirection";
    arrow.className = current ? "environment-flow-arrow" : "environment-direction-head";
    node.setAttribute("aria-label", `${translate(id === "dashboardCurrentDirection" ? "directionToward" : "directionFrom")} ${getCompassDirection(bearing)} ${Math.round(bearing)}°`);
    arrow.setAttribute("aria-hidden", "true");
    arrow.style.setProperty("--bearing", `${bearing}deg`);
    if (current) arrow.textContent = "↑";
    else arrow.innerHTML = '<svg viewBox="0 0 12 12" focusable="false"><path d="M6 1 10.25 11 6 7.2 1.75 11Z"/></svg>';
    node.title = `${Math.round(bearing) % 360}°`;
    node.replaceChildren(arrow, dashboardMeasurementContent(`${getCompassDirection(bearing)} ${Math.round(bearing) % 360}°`, "°"));
}

function updateDashboardTide(tide) {
    const height = formatCurrentTideHeight(tide);
    const trend = formatTideTrend(tide);
    const unit = getTideHeightSymbol();
    updateDashboardMeasurement("dashboardTide", height, unit);
    const trendElement = document.getElementById("dashboardTideTrend");
    const curve = document.getElementById("dashboardTideTrendCurve");
    curve.toggleAttribute("hidden", !trend);
    document.getElementById("dashboardTideTrendUnavailable").hidden = Boolean(trend);
    if (trend) {
        trendElement.setAttribute("role", "img");
        trendElement.setAttribute("aria-label", trend.label);
        const startY = trend.direction === "rising" ? 19 : trend.direction === "falling" ? 5 : 12;
        const endY = 24 - startY;
        curve.querySelector("path").setAttribute("d", `M 3 ${startY} C 15 ${startY} 27 ${endY} 39 ${endY}`);
        const dot = curve.querySelector("circle");
        dot.toggleAttribute("hidden", trend.progress === null);
        if (trend.progress !== null) {
            const t = trend.progress;
            dot.setAttribute("cx", 3 + 36 * t);
            dot.setAttribute("cy", startY + (endY - startY) * t * t * (3 - 2 * t));
        }
    } else {
        trendElement.removeAttribute("role");
        trendElement.removeAttribute("aria-label");
    }
    const day = ms => new Intl.DateTimeFormat("en-CA", {timeZone:tide?.timezone, year:"numeric", month:"2-digit", day:"2-digit"}).format(ms);
    const showDate = !tide?.previous || !tide?.next || day(tide.previous.instantMs) !== day(tide.next.instantMs);
    updateDashboardMeasurement("dashboardPreviousTide", formatTideEvent(tide?.previous, tide?.timezone, showDate), unit);
    updateDashboardMeasurement("dashboardNextTide", formatTideEvent(tide?.next, tide?.timezone, showDate), unit);
}

function updateDashboardRefresh(data) {
    const button = document.getElementById("dashboardRefresh");
    const report = document.getElementById("dashboardRefreshStatus");
    button.disabled = data.manualRefreshPending || data.marinePending || data.airQualityPending;
    button.setAttribute("aria-busy", String(Boolean(data.manualRefreshPending || data.weatherPending || data.marinePending || data.airQualityPending)));

    const withTime = (key, ms) => {
        const civil = Number.isFinite(ms) ? environmentContext.clock(ms)?.civilTime : null;
        if (!civil) return translate(key);
        const today = environmentContext.clock().civilTime.slice(0, 10);
        const time = civil.slice(0, 10) === today ? civil.slice(11, 16) : civil.slice(0, 16).replace("T", " ");
        return `${translate(key)} ${time}`;
    };
    const status = data.weatherStatus;
    const weatherTime = status?.lastUpdated;
    let weather = translate("refreshWeatherUnavailable");
    if (status?.refreshing || data.weatherPending) weather = translate("weatherLoading");
    else if (status?.refreshStatus === "error") {
        weather = data.weather ? withTime("refreshWeatherRetained", weatherTime) : translate("refreshWeatherFailed");
    } else if (Number.isFinite(weatherTime) && data.weather) {
        weather = withTime("refreshWeatherChecked", weatherTime);
        if (data.weatherModelUnchanged === weatherTime) weather += ` (${translate("refreshModelUnchanged")})`;
    }

    let marine = data.marineScope === "unverified" ? "" : translate("refreshMarineUnavailable");
    if (data.marinePending) marine = translate("refreshMarineLoading");
    else if (data.marineStatus === "error") {
        marine = data.marine ? withTime("refreshMarineRetained", Date.parse(data.marine.fetchedAt))
            : translate("refreshMarineFailed");
    } else if (data.marine) {
        marine = withTime("refreshMarineUpdated", Date.parse(data.marine.fetchedAt));
        if (data.tide && data.marineScope !== "offshore-reference") marine += ` (${translate("refreshTideRecalculated")})`;
    }
    const airQuality = data.airQualityPending ? translate("airQualityLoading")
        : data.airQualityFailed && data.airQuality ? withTime("airQualityRetainedAt", data.airQuality.fetchedAtMs)
        : data.airQuality ? withTime("airQualityChecked", data.airQuality.fetchedAtMs)
        : translate("airQualityUnavailable");
    const busy = button.getAttribute("aria-busy") === "true";
    const stamp = document.getElementById("dashboardRefreshTime");
    const key = JSON.stringify([weatherTime, data.marine?.fetchedAt, data.airQuality?.fetchedAtMs, status?.refreshStatus]);
    if (!busy && (stamp.dataset.key !== key || stamp.dataset.wasBusy === "true")) {
        stamp.dataset.key = key;
        stamp.dateTime = new Date(Date.now()).toISOString();
        stamp.textContent = environmentContext.clock().civilTime.slice(11,16);
    }
    stamp.dataset.wasBusy = String(busy);
    const text = [weather, marine, airQuality].filter(Boolean).join(" · ");
    if (report.textContent !== text) report.textContent = text;
}

// Keep sunshine beside cloud cover only when both complete readings fit.
function initializeCloudSummaryLayout() {
    const pane = document.getElementById("cloudSunCard");
    const summary = pane?.querySelector(":scope > summary");
    const cloud = summary?.querySelector(".cloud-summary-primary");
    const sun = summary?.querySelector(".cloud-summary-sun");
    if (!summary || !cloud || !sun) return;
    let frame = 0;
    const observer = new ResizeObserver(() => {
        if (frame) return;
        frame = requestAnimationFrame(() => {
            frame = 0;
            const style = getComputedStyle(summary);
            const gap = parseFloat(style.columnGap) || 0;
            const padding = parseFloat(style.paddingInlineStart) + parseFloat(style.paddingInlineEnd);
            const fits = summary.clientWidth - padding >= cloud.getBoundingClientRect().width + sun.getBoundingClientRect().width + gap;
            if (pane.dataset.sunshineFits !== String(fits)) {
                pane.dataset.sunshineFits = String(fits);
                syncReadingDisclosures();
            }
        });
    });
    [summary, cloud, sun].forEach(node => observer.observe(node));
}
