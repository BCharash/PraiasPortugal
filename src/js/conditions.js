//--------------------------------------------------
// Current Conditions Widget
//--------------------------------------------------


//--------------------------------------------------
// Private Variables
//--------------------------------------------------

let airTempElement;

let coastalConditionElement;

let uvElement;
let uvRiskElement;
let uvRangeElement;

// Most recently loaded weather data, reused by the celestial auto-update.
// The timer redraws the graphic only; it does not request new API data.
let latestCelestialWeather = null;
let celestialAutoUpdateTimer = null;
let horizonTransitionNearby = false;
let nextSolarBoundaryMs = Infinity;

//--------------------------------------------------
// Celestial Development Simulator
//--------------------------------------------------

let celestialSimulatorRunning = false;
let celestialSimulatorAdjusted = new URLSearchParams(location.search).has("celestialSim");
let celestialSimulatorTimer = null;
let celestialSimulatorWeather = null;

function hasCelestialSimulatorParameter() {
    if (typeof window === "undefined")
        return false;

    const params = new URLSearchParams(window.location.search);

    // Development mode is deliberately easy to remember and type:
    // https://.../?dev
    if (typeof developerTool==="function")
        return developerTool("celestial") || (params.has("celestialSim") && !params.has("dev"));
    return params.has("dev") || params.has("celestialSim");
}

function formatSimulatorDate(date) {
    return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

function formatSimulatorTime(date) {
    return `${String(date.getHours()).padStart(2, "0")}${String(date.getMinutes()).padStart(2, "0")}`;
}

function parseSimulatorFourDigitTime(value) {

    const normalized = String(value || "").trim();

    if (!/^\d{4}$/.test(normalized))
        return null;

    const hour = Number(normalized.slice(0, 2));
    const minute = Number(normalized.slice(2, 4));

    if (hour > 23 || minute > 59)
        return null;

    return { hour, minute };
}

function simulatorDateFromWeather(weather) {

    const parsed =
        parseCelestialTime(weather?.currentTime);

    // In ?dev mode, always start from the currently loaded real-world time.
    // This means opening/reloading the development web app resets the clock
    // to "now" instead of retaining a previous simulation time.
    if (!parsed)
        return environmentContext.parseCivil(environmentContext.clock().civilTime);

    const urlValue =
        typeof window !== "undefined"
            ? new URLSearchParams(window.location.search).get("celestialSim")
            : null;

    if (urlValue && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(urlValue)) {
        const explicit = parseCelestialTime(urlValue);
        if (explicit)
            return explicit;
    }

    if (urlValue && /^\d{4}$/.test(urlValue)) {
        const hour = Number(urlValue.slice(0, 2));
        const minute = Number(urlValue.slice(2, 4));

        if (hour <= 23 && minute <= 59) {
            parsed.setHours(hour, minute, 0, 0);
            return parsed;
        }

        if (hour === 24 && minute === 0) {
            parsed.setDate(parsed.getDate() + 1);
            parsed.setHours(0, 0, 0, 0);
            return parsed;
        }
    }

    return parsed;
}

function writeCelestialSimulatorUrl(date) {

    if (typeof window === "undefined")
        return;

    const url = new URL(window.location.href);

    // ?dev is a persistent development-mode switch, not a simulation time.
    // Keep it in the URL while the simulated clock lives only in memory.
    if (url.searchParams.has("dev") || !url.searchParams.has("celestialSim"))
        return;

    // Preserve compatibility with the older ?celestialSim mode.
    const hours = String(date.getHours()).padStart(2, "0");
    const minutes = String(date.getMinutes()).padStart(2, "0");

    url.searchParams.set(
        "celestialSim",
        `${formatSimulatorDate(date)}T${hours}:${minutes}`
    );

    window.history.replaceState(null, "", url.toString());
}

function setCelestialSimulatorTime(date, updateUrl = true) {

    if (!(date instanceof Date) || Number.isNaN(date.getTime()))
        return;

    window.celestialSimulatorTime = environmentContext.civilDate(date.getTime());
    celestialSimulatorAdjusted = true;
    liveSkyController?.cancelForecastPreview?.();

    if (updateUrl)
        writeCelestialSimulatorUrl(window.celestialSimulatorTime);

    updateCelestialSimulatorControls();
    updateCelestialGraphicOnly();
}

function getCelestialSimulatorClock(baseClock) {
    if (!hasCelestialSimulatorParameter() || !baseClock ||
        (!celestialSimulatorAdjusted && !new URLSearchParams(location.search).has("dev"))) return null;
    const civil = getCelestialSimulationTime(baseClock.civilTime);
    const date = environmentContext.parseCivil(civil);
    if (!date) return null;
    return environmentContext.clock(date.getTime()-getPortugalUtcOffsetSeconds(date)*1000);
}

function getCelestialSimulatorStep() {
    const root = document.getElementById("celestialSimulator");
    const select = root?.querySelector("[data-sim-step]");
    const value = Number(select?.value);
    return value === 60 ? 60 : value === 10 ? 10 : 1;
}

function getCelestialSimulatorPlayInterval() {
    const root = document.getElementById("celestialSimulator");
    const select = root?.querySelector("[data-sim-play]");
    const value = Number(select?.value);
    return value === 60 ? 60 : value === 10 ? 10 : 1;
}

function stepCelestialSimulator(minutes = null) {

    if (!(window.celestialSimulatorTime instanceof Date))
        return;

    const amount = Number.isFinite(minutes)
        ? minutes
        : getCelestialSimulatorStep();

    const next = environmentContext.civilDate(window.celestialSimulatorTime.getTime());
    next.setMinutes(next.getMinutes() + amount);
    setCelestialSimulatorTime(next);
}

function stopCelestialSimulatorRun() {

    celestialSimulatorRunning = false;
    document.getElementById("celestialSky")?.removeAttribute("data-sunset-playback");

    if (celestialSimulatorTimer) {
        clearInterval(celestialSimulatorTimer);
        celestialSimulatorTimer = null;
    }

    updateCelestialSimulatorControls();
}

function startCelestialSimulatorRun() {

    if (celestialSimulatorRunning)
        return;

    celestialSimulatorRunning = true;
    updateCelestialSimulatorControls();

    // Advance by the selected simulated interval once per second.
    celestialSimulatorTimer =
        setInterval(() => stepCelestialSimulator(getCelestialSimulatorPlayInterval()), 1000);
}

function getCelestialSimulatorContacts(event, date, {latitude, longitude}) {
    const civilDay = formatSimulatorDate(date);
    const noon = environmentContext.parseCivil(`${civilDay}T12:00`);
    if (event === "sunrise" || event === "sunset") {
        const offset = getPortugalUtcOffsetSeconds(noon);
        const contacts = getSolarHorizonTimes(noon, latitude, longitude, offset);
        const upper = contacts?.[event];
        const lower = event === "sunrise" ? contacts?.sunriseEnd : contacts?.sunsetStart;
        return upper && lower ? {
            upper:upper.getTime() - offset * 1000, lower:lower.getTime() - offset * 1000
        } : null;
    }

    const midnight = environmentContext.parseCivil(`${civilDay}T00:00`);
    const start = midnight.getTime() - getPortugalUtcOffsetSeconds(midnight) * 1000;
    const findCrossing = track => {
        const point = event === "moonrise" ? track[0] : track.at(-1);
        return point?.altitude === 0 && point.lowerContactMs !== null &&
            environmentContext.clock(point.instantMs).civilTime.startsWith(civilDay)
            ? {upper:point.instantMs, lower:point.lowerContactMs} : null;
    };
    const firstTrack = getMoonTrajectory(start, latitude, longitude);
    const set = firstTrack.at(-1);
    return findCrossing(firstTrack) ?? (set?.altitude === 0
        ? findCrossing(getMoonTrajectory(set.instantMs + 5000, latitude, longitude)) : null);
}

function jumpCelestialSimulator(event, status) {
    const beach = getDashboardLocation();
    const date = window.celestialSimulatorTime;
    if (!beach || !(date instanceof Date)) return;
    const day = formatSimulatorDate(date);
    const noon = environmentContext.parseCivil(day+"T12:00");
    const zone = beach.timeZone || environmentContext.timeZone();
    const offset = environmentContext.clock(noon.getTime(),zone).utcOffsetSeconds;
    const {latitude,longitude} = beach;
    const contacts = getSolarHorizonTimes(noon,latitude,longitude,offset);
    let time = contacts?.[event]?.getTime();
    const altitudeAt = timeMs=>calculateSolarPosition(environmentContext.civilDate(timeMs),
        latitude,longitude,offset).altitude;
    if (event==="noon") {
        let start = noon.getTime()-4*3600000, end = noon.getTime()+4*3600000;
        while (end-start>1000) {
            const third = (end-start)/3;
            if (altitudeAt(start+third)<altitudeAt(end-third)) start+=third;
            else end-=third;
        }
        time = Math.round((start+end)/2);
    } else if (event.startsWith("twilight")) {
        const altitude = Number(event.slice("twilight".length));
        const start = contacts?.sunset?.getTime();
        if (Number.isFinite(start))
            time = findHorizonCrossing(start,start+3*3600000,timeMs=>altitudeAt(timeMs)-altitude);
    }
    if (!Number.isFinite(time)) {
        status.textContent = translate("developerNoSolarEvent");
        return;
    }
    stopCelestialSimulatorRun();
    status.textContent = "";
    setCelestialSimulatorTime(environmentContext.civilDate(time));
}

function playCelestialSimulatorEvent(event, status) {
    stopCelestialSimulatorRun();
    const data = currentDashboardData;
    const date = window.celestialSimulatorTime;
    if (!data?.beach || !(date instanceof Date)) {
        status.textContent = "Select a beach and date to play an event.";
        return;
    }

    const graphic = document.getElementById("celestialGraphic");
    if (!graphic?.clientWidth || !graphic.clientHeight) {
        status.textContent = "Show Sky View to play an event.";
        return;
    }

    const contacts = getCelestialSimulatorContacts(event, date, data.beach);
    if (contacts === null) {
        status.textContent = `No ${event} on ${formatSimulatorDate(date)}.`;
        return;
    }

    const start = Math.min(contacts.upper, contacts.lower) - 60000;
    const end = Math.max(contacts.upper, contacts.lower) + 120000;
    const eventLabel = `${event[0].toUpperCase()}${event.slice(1)} on ${formatSimulatorDate(date)}`;
    const started = performance.now();
    celestialSimulatorAdjusted = true;
    liveSkyController?.cancelForecastPreview?.();
    const frame = () => {
        if (currentDashboardData?.beach?.id !== data.beach.id) {
            stopCelestialSimulatorRun();
            status.textContent = "Beach changed. Select an event to play it here.";
            return;
        }
        const instant = Math.min(end, start + (performance.now() - started) * 4);
        const clock = environmentContext.clock(instant);
        window.celestialSimulatorTime = environmentContext.parseCivil(clock.civilTime);
        publishApplicationEnvironment();
        renderConditionsCelestial(currentDashboardData, clock);
        if (instant === end) {
            stopCelestialSimulatorRun();
            status.textContent = `${eventLabel} complete.`;
        }
    };
    status.textContent = `Playing ${eventLabel.toLowerCase()} at 4× speed.`;
    celestialSimulatorRunning = true;
    graphic.parentElement.toggleAttribute("data-sunset-playback",event === "sunset");
    celestialSimulatorTimer = setInterval(frame, 250);
    frame();
}

function updateCelestialSimulatorControls(celestialState = null) {

    const root = document.getElementById("celestialSimulator");

    if (!root || root.hidden)
        return;

    const dateInput = root.querySelector("[data-sim-date]");
    const timeInput = root.querySelector("[data-sim-time]");
    const runButton = root.querySelector("[data-sim-run]");
    const stepSelect = root.querySelector("[data-sim-step]");
    const playSelect = root.querySelector("[data-sim-play]");
    const replayClock = liveSkyController?.getCloudReplayScene?.()?.clock;
    const date = replayClock ? environmentContext.parseCivil(replayClock.civilTime) : window.celestialSimulatorTime;
    if (replayClock && celestialSimulatorRunning) stopCelestialSimulatorRun();
    for (const control of root.querySelectorAll(
        "[data-sim-date],[data-sim-time],[data-sim-run],[data-sim-step],[data-sim-play],[data-sim-back],[data-sim-forward],[data-sim-event],[data-sim-jump],[data-sim-live]"
    )) control.disabled = !!replayClock;

    if (date instanceof Date) {
        dateInput.value = formatSimulatorDate(date);
        if (replayClock || document.activeElement !== timeInput)
            timeInput.value = formatSimulatorTime(date);
    }

    if (runButton) {
        runButton.textContent = celestialSimulatorRunning ? "⏸ Pause" : "▶ Play";
        runButton.setAttribute("aria-pressed", celestialSimulatorRunning ? "true" : "false");
    }

    if (celestialState?.sun?.position) {

        const sun = celestialState.sun.position;
        const diagnostics = root.querySelector("[data-sim-diagnostics]");

        if (diagnostics) {
            diagnostics.innerHTML = `
                <span>Time: <strong>${date instanceof Date ? date.toISOString().slice(0, 19).replace("T", " ") : "--"}</strong></span>
                <span>State: <strong>${sun.presentationState || "--"}</strong></span>
                <span>Altitude: <strong>${Number.isFinite(sun.altitude) ? sun.altitude.toFixed(2) + "°" : "--"}</strong></span>
                <span>Azimuth: <strong>${Number.isFinite(sun.azimuth) ? sun.azimuth.toFixed(1) + "°" : "--"}</strong></span>
                <span>Above horizon: <strong>${sun.isBelowHorizon ? "NO" : "YES"}</strong></span>
                <span>Sunrise: <strong>${sun.sunriseTime ? formatSimulatorTime(sun.sunriseTime) : "--"}</strong></span>
                <span>Sunset: <strong>${sun.sunsetTime ? formatSimulatorTime(sun.sunsetTime) : "--"}</strong></span>
                <span>Night parked: <strong>${sun.isNightParked ? "YES" : "NO"}</strong></span>
            `;
        }
    }
}

function initializeCelestialSimulator(weather = null) {

    if (!hasCelestialSimulatorParameter() &&
        !(typeof developerTool==="function" && (developerTool("sky") || developerTool("sunset"))))
        return;

    // The simulator is development-only and is created dynamically so it does
    // not require any change to index.html or the normal Conditions markup.
    let root = document.getElementById("celestialSimulator");

    if (!root) {
        const celestialSky = document.getElementById("celestialSky");

        if (!celestialSky)
            return;

        root = document.createElement("div");
        root.id = "celestialSimulator";
        root.hidden = true;
        const panel = document.getElementById("developerCelestial");
        if (panel && typeof developerEnabled==="function" && developerEnabled()) panel.append(root);
        else celestialSky.parentNode.insertBefore(root, celestialSky.nextSibling);
    }

    root.hidden = false;

    if (weather)
        celestialSimulatorWeather = weather;

    if (!(window.celestialSimulatorTime instanceof Date) ||
        !celestialSimulatorAdjusted && !new URLSearchParams(location.search).has("dev")) {
        window.celestialSimulatorTime =
            simulatorDateFromWeather(
                celestialSimulatorWeather || weather
            );
    }

    // Avoid rebuilding the controls every time weather data updates.
    if (root.dataset.initialized !== "true") {

        root.innerHTML = `
            <details data-developer-group="celestial">
                <summary data-i18n="developer-celestial"></summary>
            <div id="celestialSimulatorControls">
                <label class="celestialSimulatorField">
                    <span>Date</span>
                    <input data-sim-date type="date" aria-label="Simulated date">
                </label>
                <label class="celestialSimulatorField">
                    <span>Time</span>
                    <input data-sim-time type="text" inputmode="numeric" pattern="[0-9]{4}" maxlength="4" placeholder="0713" aria-label="Simulated time, four digits">
                </label>
                <label class="celestialSimulatorField celestialSimulatorSelectField">
                    <span>Step</span>
                    <select data-sim-step aria-label="Step size">
                        <option value="1">1 min</option>
                        <option value="10">10 min</option>
                        <option value="60">60 min</option>
                    </select>
                </label>
                <button type="button" data-sim-back aria-label="Step backward">−</button>
                <button type="button" data-sim-forward aria-label="Step forward">+</button>
                <label class="celestialSimulatorField celestialSimulatorSelectField">
                    <span>Play</span>
                    <select data-sim-play aria-label="Play interval">
                        <option value="1">1 min</option>
                        <option value="10">10 min</option>
                        <option value="60">60 min</option>
                    </select>
                </label>
                <button type="button" data-sim-run aria-pressed="false">▶ Play</button>
            </div>
            <div class="celestialSimulatorEvents">
                <button type="button" data-sim-event="sunrise">Play sunrise</button>
                <button type="button" data-sim-event="sunset">Play sunset</button>
                <button type="button" data-sim-event="moonrise">Play moonrise</button>
                <button type="button" data-sim-event="moonset">Play moonset</button>
                <select data-sim-jump data-i18n-aria="developerSolarEvent">
                    <option value="" data-i18n="developerSolarEvent"></option>
                    <option value="sunrise" data-i18n="developerSunrise"></option>
                    <option value="noon" data-i18n="developerSolarNoon"></option>
                    <option value="sunset" data-i18n="developerSunset"></option>
                    <option value="twilight-6" data-i18n="developerCivilTwilight"></option>
                    <option value="twilight-12" data-i18n="developerNauticalTwilight"></option>
                    <option value="twilight-18" data-i18n="developerAstronomicalTwilight"></option>
                </select>
                <button type="button" data-sim-live></button>
                <span data-sim-event-status role="status"></span>
            </div>
            <div id="celestialSimulatorDiagnostics" data-sim-diagnostics aria-live="polite">
                <span>State: <strong>--</strong></span>
            </div>
            </details>
            <details data-developer-group="sunset">
                <summary data-i18n="developer-sunset"></summary>
            <div class="celestialSimulatorEvents" data-developer-sunset>
                <label><span data-i18n="developerResearchDates"></span> <select data-sim-research-days><option value="1">Selected date</option>
                    <option value="2">Selected + 1 day</option><option value="3">Selected + 2 days</option></select></label>
                <button type="button" data-sim-research-export>Export sunset research JSON</button>
                <span data-sim-research-status role="status"></span>
            </div>
            </details>
            <details data-developer-group="sky">
                <summary data-i18n="developer-sky"></summary>
            <p data-sim-rendering-status></p>
            <button type="button" data-sim-sky-report>Show Sky diagnostics</button>
            <button type="button" data-sim-sky-export>Export Sky diagnostics JSON</button>
            <section data-sim-sky-comparison hidden>
                <p>These samples follow the selected hour when you open or refresh them. The live Sky View above shows the final composite.</p>
                <button type="button" data-sky-review-live>View live composite</button>
                <button type="button" data-sky-review-close>Close and restore layers</button>
                <fieldset>
                    <legend>Temporarily disable layers</legend>
                    <label><input type="checkbox" data-sky-review-layer="legacy"> CSS backing gradients</label>
                    <label><input type="checkbox" data-sky-review-layer="clouds"> Cloud and weather layers</label>
                    <label><input type="checkbox" data-sky-review-layer="decorations"> Stars, markers and gauges</label>
                    <label><input type="checkbox" data-sky-review-layer="filters"> Filters</label>
                    <label><input type="checkbox" data-sky-review-layer="blending"> CSS blending and scene opacity</label>
                </fieldset>
                <p>The CSS controls leave colours painted into the backdrop canvas intact.</p>
                <div data-sky-review-samples></div>
            </section>
            <textarea data-sim-sky-report-output aria-label="Sky diagnostics" rows="8" readonly hidden></textarea>
            </details>
        `;
        for (const node of root.querySelectorAll("[data-i18n]")) node.textContent = translate(node.dataset.i18n);
        if (typeof syncDeveloperGroups==="function" && typeof developerEnabled==="function" && developerEnabled())
            syncDeveloperGroups(root);
        if (new URLSearchParams(location.search).has("dev") && hasCelestialSimulatorParameter())
            root.querySelector('[data-developer-group="celestial"]').open = true;
        if (typeof updateLiveSkyRenderingStatus === "function") updateLiveSkyRenderingStatus();

        const eventStatus = root.querySelector("[data-sim-event-status]");
        const jump = root.querySelector("[data-sim-jump]");
        jump.setAttribute("aria-label",translate("developerSolarEvent"));
        for (const option of jump.options) option.textContent = translate(option.dataset.i18n);
        jump.addEventListener("change",()=>{
            if (jump.value) jumpCelestialSimulator(jump.value,eventStatus);
            jump.value = "";
        });
        const live = root.querySelector("[data-sim-live]");
        live.dataset.i18n = "developerReturnLive";
        live.textContent = translate("developerReturnLive");
        live.addEventListener("click",()=>{
            resetDeveloperExperiments({cloud:false,satellite:false});
            eventStatus.textContent = "";
            renderConditionsCelestial(currentDashboardData);
            publishApplicationEnvironment();
        });
        if (typeof installLiveSkyAppearanceReview === "function") installLiveSkyAppearanceReview(root);
        root.querySelector("[data-sim-research-export]").addEventListener("click", () => {
            const date = root.querySelector("[data-sim-date]").value;
            const days = Number(root.querySelector("[data-sim-research-days]").value);
            const status = root.querySelector("[data-sim-research-status]");
            const result = window.getLiveSkySunsetResearch?.(date,days);
            if (!result?.events.length) {status.textContent="No sunset for the selected date and beach.";return;}
            const url = URL.createObjectURL(new Blob([JSON.stringify(result,null,2)],{type:"application/json"}));
            const link = document.createElement("a");
            link.href = url;
            link.download = `praias-sunset-${date}.json`;
            link.click();
            setTimeout(() => URL.revokeObjectURL(url),1000);
            status.textContent = result.sources.regionalBundle ? "Exported cached forecast and diagnostics." :
                "Exported. No regional forecast was cached for this beach.";
        });
        for (const button of root.querySelectorAll("[data-sim-event]")) {
            button.addEventListener("click", () => playCelestialSimulatorEvent(button.dataset.simEvent, eventStatus));
        }
        for (const [direction, sign] of [["back", -1], ["forward", 1]]) {
            root.querySelector(`[data-sim-${direction}]`).addEventListener("click", () => {
                stopCelestialSimulatorRun();
                eventStatus.textContent = "";
                stepCelestialSimulator(sign * getCelestialSimulatorStep());
            });
        }
        root.querySelector("[data-sim-run]")
            .addEventListener("click", () => {
                if (celestialSimulatorRunning)
                    stopCelestialSimulatorRun();
                else {
                    eventStatus.textContent = "";
                    startCelestialSimulatorRun();
                }
            });

        root.querySelector("[data-sim-time]")
            .addEventListener("change", event => {
                const parsed = parseSimulatorFourDigitTime(event.target.value);
                if (!parsed) {
                    updateCelestialSimulatorControls();
                    return;
                }

                const current =
                    window.celestialSimulatorTime instanceof Date
                        ? environmentContext.civilDate(window.celestialSimulatorTime.getTime())
                        : environmentContext.parseCivil(environmentContext.clock().civilTime);

                current.setHours(parsed.hour, parsed.minute, 0, 0);
                stopCelestialSimulatorRun();
                eventStatus.textContent = "";
                setCelestialSimulatorTime(current);
            });

        root.querySelector("[data-sim-time]")
            .addEventListener("input", event => {
                event.target.value = event.target.value.replace(/\D/g, "").slice(0, 4);
            });
        root.querySelector("[data-sim-time]").addEventListener("keydown", event => {
            if (event.key === "Enter") {
                event.preventDefault();
                event.target.blur();
            }
        });

        root.querySelector("[data-sim-date]")
            .addEventListener("change", event => {

                const value = event.target.value;

                if (!/^\d{4}-\d{2}-\d{2}$/.test(value))
                    return;

                const current =
                    window.celestialSimulatorTime instanceof Date
                        ? environmentContext.civilDate(window.celestialSimulatorTime.getTime())
                        : environmentContext.parseCivil(environmentContext.clock().civilTime);

                const parts = value.split("-").map(Number);

                current.setFullYear(parts[0], parts[1] - 1, parts[2]);
                stopCelestialSimulatorRun();
                eventStatus.textContent = "";
                setCelestialSimulatorTime(current);
            });

        root.dataset.initialized = "true";
    }

    updateCelestialSimulatorControls();
}


//--------------------------------------------------
// Initialization
//--------------------------------------------------

function initializeConditions() {

    airTempElement =
        document.getElementById("dashboardAirTemp");

    coastalConditionElement =
        document.getElementById("dashboardCoastalCondition");

    document.getElementById("currentConditionsForecast").addEventListener("click", () => {
        const dialog = document.getElementById("textForecastDialog");
        if (!dialog.open) dialog.showModal();
    });

    uvElement =
        document.getElementById("dashboardUVValue");

    uvRiskElement =
        document.getElementById("dashboardUVRisk");

    uvRangeElement =
        document.getElementById("dashboardUVRange");


    //--------------------------------------------------
    // Initial Values
    //--------------------------------------------------

    setDashboardGaugeTemperature("--");

    coastalConditionElement.textContent =
        "";

    uvElement.textContent =
        "--";

    uvRiskElement.textContent =
        "--";

}


//--------------------------------------------------
// Celestial auto-update
//--------------------------------------------------

// Redraw only the celestial graphic using the most recently loaded weather.
// This uses the already-loaded weather data; it never requests new API data.
function updateCelestialGraphicOnly() {

    publishApplicationEnvironment();

    if (!latestCelestialWeather)
        return;

    const celestialGraphicElement =
        document.getElementById("celestialGraphic");

    if (celestialGraphicElement?.clientWidth && celestialGraphicElement.clientHeight)
        renderConditionsCelestial(currentDashboardData);
    if (appState.currentPage === "dashboard") {
        updateAlerts(currentDashboardData?.beach);
        void refreshDashboardAirQuality(currentDashboardData);
        const preview = liveSkyController?.getPreview();
        if (!preview) updateUvGauge(currentDashboardData?.weather);
        updateDashboardRainChance(currentDashboardData?.weather, preview?.clock);
        updateDashboardSunshine(preview?.weather ?? currentDashboardData?.weather, preview?.clock);
        const tide = getTideInformation(currentDashboardData?.marine);
        if (currentDashboardData) currentDashboardData.tide = tide;
        updateDashboardTide(tide);
        syncReadingDisclosures();
        updateDashboardChartClock();
    }

}


function scheduleCelestialAutoUpdate() {

    // Use a fresh timeout each time rather than a repeating interval.
    // This keeps every redraw aligned to the actual minute boundary and
    // avoids the timer being repeatedly reset by weather-data refreshes.
    if (celestialAutoUpdateTimer)
        clearTimeout(celestialAutoUpdateTimer);

    const now = new Date();
    const interval = horizonTransitionNearby ? 5000 : 60000;
    const delay = Math.min(interval - now.getTime() % interval,
        nextSolarBoundaryMs > now.getTime() ? nextSolarBoundaryMs - now.getTime() : Infinity);

    celestialAutoUpdateTimer =
        setTimeout(() => {

            updateCelestialGraphicOnly();
            scheduleCelestialAutoUpdate();

        }, delay);
}


function startCelestialAutoUpdate() {

    if (!celestialAutoUpdateTimer)
        scheduleCelestialAutoUpdate();
}


// If the browser temporarily suspends timers while the page is hidden,
// redraw immediately when the page becomes visible again.
if (typeof document !== "undefined") {
    document.addEventListener("visibilitychange", () => {
        if (!document.hidden) {
            updateCelestialGraphicOnly();
            scheduleCelestialAutoUpdate();
        }
    });
}


//--------------------------------------------------
// Updates
//--------------------------------------------------

let planetPlaybackExtraHeight = 0;

function renderConditionsCelestial(data, simulationClock = null) {
    const preview = liveSkyController?.getPreview();
    const recorded=liveSkyController?.getCloudReplayScene?.();
    const useRecorded=recorded && recorded.beach.id===data?.beach?.id;
    const usePreview = !useRecorded && preview && preview.beach.id === data?.beach?.id && !simulationClock;
    const sceneStatus = document.getElementById("developerSceneStatus");
    if (sceneStatus) {
        const key = useRecorded ? "atmosphericReplayTime" :
            data?.beach && hasCelestialSimulatorParameter() && celestialSimulatorAdjusted ? "developerSimulatedSky" : null;
        const caption = key ? translate(key).replace("{time}",recorded?.clock.civilTime.replace("T"," ") ?? "") : "";
        const text = useRecorded ? caption + " · " + recorded.beach.name : caption;
        sceneStatus.hidden = !key;
        if (sceneStatus.textContent!==text) sceneStatus.textContent = text;
    }
    const clock = useRecorded ? recorded.clock : usePreview ? preview.clock : simulationClock;
    const context = environmentContext.create(useRecorded ? recorded.beach : data?.beach,
        useRecorded ? recorded.weather : data?.weather, clock?.instantMs);
    latestCelestialWeather = context?.celestialWeather ?? null;
    const starLayer = document.getElementById("celestialStarLayer")?.firstElementChild;
    if (!context) {
        starLayer?.replaceChildren();
        planetPlaybackExtraHeight = 0;
        const sky = document.getElementById("celestialSky");
        sky?.style.removeProperty("--sky-extra-height");
        celestialPopoverController?.update(null);
        return null;
    }
    const weather = context.celestialWeather;
    if (!usePreview) initializeCelestialSimulator({...weather,currentTime:context.clock.civilTime});
    const tools = document.getElementById("celestialSimulator");
    if (tools && typeof developerTool==="function") {
        tools.querySelector("[data-developer-sunset]").hidden = !developerTool("sunset");
        tools.querySelector("[data-sim-sky-report]").hidden = !developerTool("sky");
        tools.querySelector("[data-sim-sky-export]").hidden = !developerTool("research");
    }
    const celestial = getCelestialState(weather, clock ?? context.clock, !usePreview && !useRecorded);
    if (celestial && (!celestial.sun.isVisible || appState.settings.skyAtmosphere === false) && appState.settings.skyPlanets !== false) {
        celestial.planets = (usePreview && preview.planets) ||
            getSkyPlanets(celestial.moon.instantMs, weather.latitude, weather.longitude);
    }
    const sun = celestial?.sun.position;
    if (sun && appState.settings.skyStars !== false) {
        celestial.stars = getBrightSkyStars(celestial.moon.instantMs, weather.latitude, weather.longitude,
            appState.settings.skyAtmosphere === false ? -18 : sun.altitude, Number(appState.settings.skyStarMagnitude ?? 3.5));
    }
    if (sun && appState.settings.skyStars !== false && appState.settings.skyConstellations === true &&
        (sun.altitude < -3 || appState.settings.skyAtmosphere === false)) {
        celestial.constellationSegments = getSkyConstellationSegments(
            celestial.moon.instantMs, weather.latitude, weather.longitude);
    }
    if (celestial) celestial.unattenuatedSky = appState.settings.skyAtmosphere === false;
    const moon = celestial?.moon.position;
    horizonTransitionNearby = !usePreview && ((sun && Math.abs(getSunCrossing(sun).daylightMs) <= 6 * 60000) ||
        (moon && Math.abs(moon.altitude) <= 0.75));
    nextSolarBoundaryMs = Infinity;
    if (sun && !usePreview && !hasCelestialSimulatorParameter()) {
        const rays = getSunRayWindow(sun);
        const next = [rays.start, sun.sunriseTime.getTime(), sun.sunriseEnd?.getTime(),
            sun.sunsetStart?.getTime(), sun.sunsetTime.getTime(), rays.end]
            .filter(Number.isFinite)
            .find(instant => instant > sun.localTime);
        if (next !== undefined)
            nextSolarBoundaryMs = context.clock.instantMs + next - sun.localTime.getTime();
    }
    startCelestialAutoUpdate();
    updateCelestialSimulatorControls(celestial);
    const graphic = document.getElementById("celestialGraphic");
    if (graphic) {
        const sky = graphic.parentElement;
        const previousHeight = parseFloat(sky.style.getPropertyValue("--sky-extra-height")) || 0;
        const horizon = graphic.clientHeight - previousHeight - SKY_HORIZON_INSET;
        const highestPlanet = usePreview && appState.settings.skyPlanets !== false
            ? preview.maxPlanetAltitude
            : Math.max(0, ...(celestial?.planets ?? []).filter(planet => planet.inFrame).map(planet => planet.altitude));
        const needed = highestPlanet && horizon > 0
            ? Math.max(0, Math.ceil(highestPlanet * getSkyPixelsPerDegree(weather.latitude, horizon) + 22 - horizon))
            : 0;
        planetPlaybackExtraHeight = celestialSimulatorRunning && celestial?.planets
            ? Math.max(needed, planetPlaybackExtraHeight) : 0;
        const extraHeight = Math.max(needed, planetPlaybackExtraHeight);
        sky.style.setProperty("--sky-extra-height", `${extraHeight}px`);
        sky.style.setProperty("--sky-horizon-inset", `${SKY_HORIZON_INSET}px`);
        graphic.innerHTML = celestial ? renderCelestialGraphic(celestial, weather,
            graphic.clientWidth, graphic.clientHeight, extraHeight) : "";
        if (starLayer) {
            starLayer.setAttribute("viewBox", `0 0 ${graphic.clientWidth} ${graphic.clientHeight}`);
            const stars = graphic.querySelectorAll(".bright-star-field, .sky-constellation-lines");
            // The background SVG clips at the horizon in CSS.
            for (const layer of stars) layer.removeAttribute("clip-path");
            starLayer.replaceChildren(...stars);
        }
    }
    celestialPopoverController?.update(celestial, context.beach, {
        simulated:!!usePreview || !!useRecorded || hasCelestialSimulatorParameter() && celestialSimulatorAdjusted,
        civilTime:usePreview || useRecorded?null:window.celestialSimulatorTime?.toISOString().slice(0,19)
    });
    return celestial;
}

function updateCurrentConditionsSummary(summary, forecastText, refreshMessage) {
    const plain = document.getElementById("currentConditionsPlain");
    const trigger = document.getElementById("currentConditionsForecast");
    const dialog = document.getElementById("textForecastDialog");
    const content = document.getElementById("textForecastContent");
    const hasForecast = Boolean(forecastText);

    document.getElementById("dashboardWeatherCondition").textContent = summary;
    document.getElementById("currentConditionsForecastSummary").textContent = summary;
    plain.title = trigger.title = refreshMessage;
    if (!hasForecast && dialog.open) dialog.close();
    content.textContent = forecastText ?? "";
    plain.hidden = hasForecast;
    trigger.hidden = !hasForecast;
}

function updateDashboardRainChance(weather, clock) {
    const node = document.getElementById("dashboardRainChance");
    const {probability, rainfall} = rainForecastNextSixHours(weather, clock?.instantMs);
    node.hidden = probability <= 0;
    if (node.hidden) {
        node.textContent = "";
        return;
    }

    const locale = appState.settings.language;
    const chance = new Intl.NumberFormat(locale, {style: "percent"}).format(probability / 100);
    const label = translate("rainChanceSixHours").replace("{probability}", chance);
    const amount = new Intl.NumberFormat(locale, {maximumFractionDigits: 1});
    node.textContent = rainfall === null ? label : `${label} · ${amount.format(rainfall)} mm`;
}

function arcGaugeAngle(fraction) {
    return `${-135 + 270 * Math.max(0, Math.min(1, fraction))}deg`;
}

function getDailyUvForecast(weather, clock = environmentContext.clock()) {
    const today = clock?.civilTime.slice(0, 10);
    return weather?.dailyUvForecasts?.[today] ??
        (!weather?.dailyUvForecasts && weather?.currentTime?.slice(0, 10) === today
            ? {peak: weather.uvIndexMax, clearSkyPeak: weather.uvIndexClearSkyMax}
            : null);
}

function updateUvGauge(weather, clock) {
    const daily = getDailyUvForecast(weather, clock);
    const peak = daily?.peak;
    const clearSkyPeak = daily?.clearSkyPeak;
    const valid = value => Number.isFinite(value) && value >= 0;
    const hasScale = valid(clearSkyPeak) && clearSkyPeak > 0;
    const scaleLabel = document.getElementById("dashboardUVScaleMax");
    const formatter = new Intl.NumberFormat(appState.settings.language, {maximumFractionDigits: 1});

    uvElement.textContent = formatUVValue(weather);
    uvRiskElement.textContent = formatUVRisk(weather);
    scaleLabel.textContent = valid(clearSkyPeak) ? formatter.format(clearSkyPeak) : "--";
    if (!uvRangeElement) return;

    for (const [id, value, property] of [
        ["dashboardUVCurrentMarker", weather?.uvIndex, "--uv-current-angle"],
        ["dashboardUVMaxMarker", peak, "--uv-maximum-angle"]
    ]) {
        const marker = document.getElementById(id);
        marker.hidden = !hasScale || !valid(value);
        marker.classList.toggle("uv-above-clear-sky", !marker.hidden && value > clearSkyPeak);
        if (marker.hidden) uvRangeElement.style.removeProperty(property);
        else uvRangeElement.style.setProperty(property, arcGaugeAngle(value / clearSkyPeak));
    }
}

function setDashboardGaugeTemperature(reading) {
    const value = airTempElement.querySelector("#dashboardAirTempValue");
    const unit = airTempElement.querySelector("#dashboardAirTempUnit");
    if (!value || !unit) {
        // The dashboard fixture and an older cached page can omit the spans.
        airTempElement.textContent = reading;
        return;
    }
    const separator = reading.indexOf(" ");
    const number = separator < 0 ? reading : reading.slice(0, separator);
    const suffix = separator < 0 ? "" : reading.slice(separator);
    if (value.textContent !== number) value.textContent = number;
    if (unit.textContent !== suffix) unit.textContent = suffix;
}

function updateDashboardWeatherGauges(weather, clock) {
    const finite = Number.isFinite;
    setDashboardGaugeTemperature(formatAirTemperature(weather));
    for (const [id, value] of [["dashboardTempMin", weather?.lowTemperature], ["dashboardTempMax", weather?.highTemperature]]) {
        const label = document.getElementById(id);
        if (label) label.textContent = finite(value) ? `${Math.round(convertTemperature(value))} °` : "--";
    }
    const range = document.getElementById("dashboardTemperatureRange");
    const validRange = finite(weather?.airTemperature) && finite(weather?.lowTemperature) && finite(weather?.highTemperature) &&
        weather.highTemperature > weather.lowTemperature;
    const marker = document.getElementById("dashboardTempMarker");
    if (marker) marker.hidden = !validRange;
    if (range) {
        if (validRange) {
            const fraction = (weather.airTemperature - weather.lowTemperature) / (weather.highTemperature - weather.lowTemperature);
            range.style.setProperty("--temperature-angle", arcGaugeAngle(fraction));
        } else range.style.removeProperty("--temperature-angle");
    }

    updateUvGauge(weather, clock);
}

function updateDashboardConditionText(data, preview) {
    const weather = data?.weather;
    const freshness = data?.weatherStatus?.freshness;
    const stale = freshness === "stale" ? ` · ${translate("weatherStale")}` : "";
    let summary;
    if (preview) summary = getTranslatedWeatherDescription(preview.weather?.weatherCode) + stale;
    else if (weather) summary = formatConditions(weather) + stale;
    else summary = translate(data?.weatherPending ? "weatherLoading" : freshness === "expired" ? "weatherExpired" : "weatherUnavailable");
    const refreshMessage = data?.weatherStatus?.refreshStatus === "error" ? translate("weatherRefreshFailed") : "";
    updateCurrentConditionsSummary(summary, preview ? null : weather?.forecastText, refreshMessage);
    updateDashboardRainChance(weather, preview?.clock);
}

function updateConditions(data) {
    const weather = data.weather;
    const preview = liveSkyController?.getPreview();
    window.testWeather = weather;
    updateDashboardConditionText(data, preview);
    const coastal = weather ? getCurrentCoastalCondition(weather) || getCoastalFogRisk(weather) : null;
    coastalConditionElement.textContent = coastal?.label ?? "";
    coastalConditionElement.hidden = !coastal?.label || (weatherState.condition(weather?.weatherCode).icon === "fog" && coastal?.type === "fog");
    const visibility = weather?.visibility;
    const distance = new Intl.NumberFormat(appState.settings.language, {maximumFractionDigits:0});
    document.getElementById("dashboardVisibility").textContent = !Number.isFinite(visibility) || visibility < 0
        ? "--" : visibility >= 1000 ? `${distance.format(visibility / 1000)} km` : `${distance.format(visibility)} m`;
    updateDashboardWeatherGauges(preview?.weather ?? weather, preview?.clock);
    renderConditionsCelestial(data);
}


//==================================================
// Time Helpers
//==================================================

function parseWeatherTime(value) {

    if (!value)
        return null;


    const parts =
        value.split("T");

    if (parts.length !== 2)
        return null;


    const dateParts =
        parts[0].split("-");

    const timeParts =
        parts[1].split(":");


    if (
        dateParts.length !== 3 ||
        timeParts.length < 2
    )
        return null;


    return new Date(
        Number(dateParts[0]),
        Number(dateParts[1]) - 1,
        Number(dateParts[2]),
        Number(timeParts[0]),
        Number(timeParts[1])
    );

}


function isTimeBetween(
    now,
    start,
    end
) {

    //--------------------------------------------------
    // Normal case:
    // rise and set occur on same local date.
    //--------------------------------------------------

    if (end >= start) {

        return (
            now >= start &&
            now <= end
        );

    }


    //--------------------------------------------------
    // Overnight case.
    //--------------------------------------------------

    return (
        now >= start ||
        now <= end
    );

}




//--------------------------------------------------
// Conditions Formatting Helpers
//--------------------------------------------------

function formatSunTime(value) {

    if (!value)
        return "--";

    const time =
        value.split("T")[1];

    if (!time)
        return "--";

    return time.substring(0, 5);

}
