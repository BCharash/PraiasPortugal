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
    updateDashboardRefresh(dashboardData);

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
