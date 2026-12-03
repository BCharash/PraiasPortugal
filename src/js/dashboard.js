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
    initializeAlerts();
    initializeConditions();
    initializeDashboardCharts();
    document.getElementById("dashboardRefresh").addEventListener("click", async () => {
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
    updateDashboardCharts(dashboardData);

}

function updateDashboardPanels({weather, marine, tide, marinePending, marineStatus}) {
    const put = (id, value) => setText(document.getElementById(id), value);
    const airTemperature = value => formatAirTemperature({airTemperature:Number.isFinite(value) ? value : null});
    const speed = (value, decimals) => Number.isFinite(value)
        ? `${convertWindSpeed(value).toFixed(decimals)} ${getWindSpeedSymbol()}` : "--";
    put("dashboardAirReading", airTemperature(weather?.airTemperature));
    const low = airTemperature(weather?.lowTemperature), high = airTemperature(weather?.highTemperature);
    put("dashboardAirRange", low === "--" && high === "--" ? "--" : `${low}–${high}`);
    put("dashboardFeelsLike", airTemperature(weather?.apparentTemperature));
    put("dashboardHumidity", Number.isFinite(weather?.relativeHumidity) ? `${Math.round(weather.relativeHumidity)}%` : "--");
    updateDashboardSunshine(weather);
    put("dashboardWind", speed(weather?.windSpeed, 0));
    const gusts = formatWindGusts(weather);
    put("dashboardWindGusts", gusts === "--" ? "" : `(${translate("windGustsLabel")} ${gusts})`);
    updateDashboardDirection("dashboardWindDirection", weather?.windDirection);

    put("dashboardSeaTemp", Number.isFinite(marine?.sea?.temperature) ? formatSeaTemperature(marine) : "--");
    put("dashboardWaterCurrent", speed(marine?.current?.velocity, 1));
    updateDashboardDirection("dashboardCurrentDirection", marine?.current?.direction);
    put("dashboardSurf", dashboardWaveHeight(marine?.waves?.height));
    put("dashboardSurfPeriod", dashboardWavePeriod(marine?.waves?.period));
    updateDashboardDirection("dashboardSurfDirection", marine?.waves?.direction);
    updateDashboardWaveComponent("Swell", marine?.swell);
    updateDashboardWaveComponent("WindWave", marine?.windWaves);
    updateDashboardTide(tide);

    const status = document.getElementById("dashboardMarineStatus");
    status.hidden = Boolean(marine && marineStatus === "ready");
    status.textContent = status.hidden ? "" : translate(marinePending ? "marineLoading"
        : marine ? "marineRetained" : "marineUnavailable");
}

function updateDashboardSunshine(weather) {
    const today = environmentContext.clock().civilTime.slice(0, 10);
    const seconds = weather?.dailySunshineDurations?.[today] ??
        (!weather?.dailySunshineDurations && weather?.currentTime?.slice(0, 10) === today ? weather?.sunshineDuration : null);
    const number = new Intl.NumberFormat(appState.settings.language, {maximumFractionDigits:1});
    const value = Number.isFinite(seconds) ? `${number.format(seconds / 3600)} h` : "--";
    setText(document.getElementById("dashboardSunshine"), value);
}

function dashboardWaveHeight(height) {
    return Number.isFinite(height) ? `${convertWaveHeight(height).toFixed(1)} ${getWaveHeightSymbol()}` : "--";
}

function dashboardWavePeriod(period) {
    return Number.isFinite(period) ? `${period.toFixed(1)} s` : "--";
}

function updateDashboardWaveComponent(name, waves) {
    const base = `dashboard${name}`;
    const row = document.getElementById(`${base}Row`);
    row.hidden = !Number.isFinite(waves?.height) || waves.height <= 0;
    setText(document.getElementById(`${base}Height`), dashboardWaveHeight(waves?.height));
    setText(document.getElementById(`${base}Period`), dashboardWavePeriod(waves?.period));
    updateDashboardDirection(`${base}Direction`, waves?.direction);
}

function updateDashboardDirection(id, degrees) {
    const node = document.getElementById(id);
    if (!Number.isFinite(degrees)) {
        node.textContent = "--";
        return;
    }
    const bearing = ((degrees % 360) + 360) % 360;
    const arrow = document.createElement("span");
    arrow.className = "environment-compass";
    arrow.setAttribute("aria-hidden", "true");
    arrow.style.setProperty("--bearing", `${Math.round(bearing / 22.5) * 22.5}deg`);
    arrow.textContent = "↑";
    node.replaceChildren(arrow, `${getCompassDirection(bearing)} ${Math.round(bearing) % 360}°`);
}

function updateDashboardTide(tide) {
    const height = formatCurrentTideHeight(tide);
    const trend = formatTideTrend(tide);
    setText(document.getElementById("dashboardTide"), trend === "--" ? height : `${height} · ${trend}`);
    setText(document.getElementById("dashboardPreviousTide"), formatTideEvent(tide?.previous, tide?.timezone));
    setText(document.getElementById("dashboardNextTide"), formatTideEvent(tide?.next, tide?.timezone));
}

function updateDashboardRefresh(data) {
    const button = document.getElementById("dashboardRefresh");
    const report = document.getElementById("dashboardRefreshStatus");
    button.disabled = data.manualRefreshPending || data.marinePending;
    button.setAttribute("aria-busy", String(Boolean(data.manualRefreshPending || data.weatherPending || data.marinePending)));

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

    let marine = translate("refreshMarineUnavailable");
    if (data.marinePending) marine = translate("refreshMarineLoading");
    else if (data.marineStatus === "error") {
        marine = data.marine ? withTime("refreshMarineRetained", Date.parse(data.marine.fetchedAt))
            : translate("refreshMarineFailed");
    } else if (data.marine) {
        marine = withTime("refreshMarineUpdated", Date.parse(data.marine.fetchedAt));
        if (data.tide) marine += ` (${translate("refreshTideRecalculated")})`;
    }
    const text = `${weather} · ${marine}`;
    if (report.textContent !== text) report.textContent = text;
}
