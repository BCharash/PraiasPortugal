/*
 * --------------------------------------------------
 * tideFormatter.js
 * --------------------------------------------------
 *
 * Purpose:
 *     Format tide information for display.
 *
 * Responsibilities:
 *     - Format the current tide height.
 *     - Format the tide trend.
 *     - Format the next high tide.
 *     - Format the next low tide.
 *
 * Notes:
 *     - Tide height uses the application's
 *       wave-height unit setting.
 */

//--------------------------------------------------
// Public Formatters
//--------------------------------------------------

/*
 * Format the current tide height.
 */
function formatCurrentTideHeight(tide) {

    if (!Number.isFinite(tide?.currentHeight))
        return "--";

    const height =
        convertTideHeight(tide.currentHeight);

    return `${height.toFixed(1)} ${getTideHeightSymbol()}`;

}


/*
 * Format the tide trend.
 */
function formatTideTrend(tide, now = Date.now()) {
    if (!tide?.isSteady && tide?.isRising == null) return null;
    const direction = tide.isSteady ? "steady" : tide.isRising ? "rising" : "falling";
    const label = translate({rising:"tideRising", falling:"tideFalling", steady:"tideSteady"}[direction]);
    const start = tide.previous?.instantMs, end = tide.next?.instantMs;
    const progress = Number.isFinite(start) && Number.isFinite(end) && start <= now && now < end
        ? (now - start) / (end - start) : null;
    return {direction, label, progress};
}

function formatTideEvent(event, timezone, showDate = true) {
    if (!event) return "--";
    const time = new Intl.DateTimeFormat(appState.settings.language, {
        timeZone: timezone, ...(showDate ? {day:"numeric", month:"short"} : {}), hour:"2-digit", minute:"2-digit", hourCycle:"h23"
    }).format(event.instantMs);
    const height = convertTideHeight(event.height).toFixed(1);
    const label = translate(event.kind === "high" ? "highTide" : "lowTide");
    return `${label} · ${time} · ${height} ${getTideHeightSymbol()}`;
}


/*
 * Format the next high tide.
 */
function formatNextHighTide(tide) {

    if (!tide || !tide.nextHigh)
        return "--";

    const height =
        convertTideHeight(tide.nextHigh.height);

    return `↑ ${formatTime(tide.nextHigh.time)} ` +
           `(${height.toFixed(1)} ${getTideHeightSymbol()})`;

}


/*
 * Format the next low tide.
 */
function formatNextLowTide(tide) {

    if (!tide || !tide.nextLow)
        return "--";

    const height =
        convertTideHeight(tide.nextLow.height);

    return `↓ ${formatTime(tide.nextLow.time)} ` +
           `(${height.toFixed(1)} ${getTideHeightSymbol()})`;

}


//--------------------------------------------------
// Tide Height Conversion
//--------------------------------------------------

function convertTideHeight(meters) {

    if (typeof appState !== "undefined" &&
        appState.settings &&
        appState.settings.waveHeightUnit === "feet") {

        return meters * 3.28084;

    }

    return meters;

}


function getTideHeightSymbol() {

    if (typeof appState !== "undefined" &&
        appState.settings &&
        appState.settings.waveHeightUnit === "feet") {

        return "ft";

    }

    return "m";

}


//--------------------------------------------------
// Private Helpers
//--------------------------------------------------

/*
 * Format an ISO date/time as HH:MM.
 */
function formatTime(isoTime) {

    const date =
        new Date(isoTime);

    return date.toLocaleTimeString([], {

        hour: "2-digit",
        minute: "2-digit"

    });

}
