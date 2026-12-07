/*
--------------------------------------------------
display.js
--------------------------------------------------

Purpose:

    Display information in the user interface.

Responsibilities:

    - Display information about the selected beach.

This module should not:

    - Load data.
    - Search for data.
    - Start the application.

*/

//--------------------------------------------------
// Display Helpers
//--------------------------------------------------

/*
Display text in an HTML element.

Parameters:

    element - The HTML element to update.

    value   - The value to display.

If the value is null or undefined, an empty string
is displayed instead.
*/

function setText(element, value) {

    element.textContent = value ?? "";

}


//--------------------------------------------------
// Beach Display
//--------------------------------------------------

/*
Display the information for the selected beach.

Parameters:

    beachId - The unique identifier of the beach.

*/

let beachDisplayGeneration = 0;

// Re-render accepted state only. Never fetch on units/language/text-size changes.
function renderCurrentDashboard() {
    publishApplicationEnvironment();
    const data = currentDashboardData;
    if (!data || appState.selectedBeachId !== data.beach.id) return;
    // Reuse the single solar tick even when selection starts in Beaches/Settings.
    startCelestialAutoUpdate();
    if (data.weather) {
        const weather = data.weather;
        const state = weatherState.evaluate({beachId:weather.requestedBeachId,
            latitude:weather.requestedLatitude, longitude:weather.requestedLongitude,
            conditionTimeMs:weather.conditionTimeMs, fetchedAtMs:weather.fetchedAtMs, weather}, data.beach, Date.now());
        data.weather = state.weather;
        data.weatherStatus = {...data.weatherStatus, freshness:state.status};
    }
    if (appState.currentPage === "dashboard") updateDashboard(data);
}

async function displayBeach(beachId, {forceWeather = false, manualRefresh = false} = {}) {
    const found = findBeach(beachId);
    if (!found || appState.selectedBeachId !== found.id) return;
    const beach = {...found};
    const generation = ++beachDisplayGeneration;
    const current = () => generation === beachDisplayGeneration && appState.selectedBeachId === beach.id &&
        findBeach(beach.id)?.latitude === beach.latitude && findBeach(beach.id)?.longitude === beach.longitude;
    const previous = currentDashboardData?.beach.id === beach.id &&
        currentDashboardData.beach.latitude === beach.latitude && currentDashboardData.beach.longitude === beach.longitude
        ? currentDashboardData : null;
    const beforeWeather = getDataStatus("weather",beach);
    const data = {beach, weather:getDatasetData("weather",beach),
        marine:manualRefresh ? previous?.marine ?? null : null, tide:manualRefresh ? previous?.tide ?? null : null,
        airQuality:previous?.airQuality ?? null, airQualityFailed:previous?.airQualityFailed ?? false,
        airQualityNextCheck:previous?.airQualityNextCheck ?? 0,
        weatherStatus:beforeWeather, weatherPending:true,
        marineStatus:"loading", marinePending:true, manualRefreshPending:manualRefresh};
    currentDashboardData = data;
    setText(document.getElementById("selectedBeachName"), beach.name);
    setText(regionSpan, beach.region);
    setText(municipalitySpan, beach.municipality);
    setText(districtSpan, beach.district);
    setText(latitudeSpan, beach.latitude);
    setText(longitudeSpan, beach.longitude);
    const link = document.getElementById("viewOnMapLink");
    if (link) link.href = `https://www.google.com/maps/search/?api=1&query=${beach.latitude},${beach.longitude}`;
    updateFavoriteButton();
    renderCurrentDashboard();

    const weatherWork = refreshWeatherDataset(beach, {force:forceWeather || manualRefresh}).then(result => {
        if (!current() || !isWeatherResultActive(result)) return;
        data.weather = isWeatherResultCurrent(result) ? result.data : null;
        data.weatherStatus = getDataStatus("weather",beach);
        if (result.outcome === "success" && result.data?.conditionTimeMs === beforeWeather?.conditionTimeMs)
            data.weatherModelUnchanged = data.weatherStatus.lastUpdated;
        data.weatherPending = false;
        renderCurrentDashboard();
    }, error => {
        if (!current()) return;
        data.weather = null;
        data.weatherStatus = {freshness:"unavailable", refreshStatus:"error", error};
        data.weatherPending = false;
        renderCurrentDashboard();
    });
    const marineWork = (async () => {
        try {
            const marine = await getCurrentMarineConditions(beach, {signal:manualRefresh ? AbortSignal.timeout(10000) : undefined});
            if (!current()) return;
            if (marine) {
                data.tide = getTideInformation(marine);
                data.marine = marine;
                data.marineStatus = "ready";
            } else data.marineStatus = data.marine ? "error" : "unavailable";
        } catch (error) {
            if (!current()) return;
            data.marineStatus = "error";
        }
        if (!current()) return;
        data.marinePending = false;
        renderCurrentDashboard();
    })();
    await Promise.all([weatherWork, marineWork, refreshDashboardAirQuality(data, manualRefresh)]);
    if (manualRefresh && current()) {
        data.manualRefreshPending = false;
        renderCurrentDashboard();
    }
}

async function refreshDashboardAirQuality(data, force = false) {
    if (!data || document.hidden || data.airQualityPending ||
        (!force && Date.now() < data.airQualityNextCheck)) return;
    const isCurrent = () => currentDashboardData === data && appState.selectedBeachId === data.beach.id;
    if (!isCurrent()) return;
    data.airQualityPending = true;
    renderCurrentDashboard();
    try {
        const quality = await getCurrentAirQuality(data.beach, {signal:AbortSignal.timeout(10000)});
        if (!isCurrent()) return;
        data.airQuality = quality;
        data.airQualityFailed = false;
        data.airQualityNextCheck = Date.now() + 30 * 60000;
    } catch {
        if (!isCurrent()) return;
        data.airQualityFailed = true;
        data.airQualityNextCheck = Date.now() + 5 * 60000;
        if (data.airQuality && Date.now() - data.airQuality.fetchedAtMs >= 60 * 60000) data.airQuality = null;
    } finally {
        data.airQualityPending = false;
        if (isCurrent()) renderCurrentDashboard();
    }
}
