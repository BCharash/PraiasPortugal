// Current readouts belong to panes. Chart series are controlled at their legends.
const DASHBOARD_READING_GROUPS = [
    {pane:"current", title:"currentConditions", readings:[
        ["daylight", "daylightDuration"], ["conditions", "currentConditions"], ["visibility", "visibilityLabel"], ["fog", "coastalFogLabel"], ["rainChance", "chartRainChance"]
    ]},
    {pane:"skyView", title:"skyView", readings:[
        ["temperatureGauge", "airTemperature"], ["uvGauge", "uvGaugeLabel"]
    ]},
    {pane:"celestial", title:"celestialReadings", readings:[
        ["sunPath", "sunTrajectory"], ["moonPath", "moonTrajectory"],
        ["sunRiseSet", "sunRiseSet"], ["moonRiseSet", "moonRiseSet"], ["solarMeridian", "solarMeridian"], ["lunarMeridian", "lunarMeridian"]
    ]},
    {pane:"airTemperature", title:"airTemperature", readings:[
        ["airTemperature", "currentTemperature"], ["airRange", "temperatureRangeLabel"], ["feelsLike", "feelsLikeLabel"],
        ["humidity", "humidityReading"]
    ]},
    {pane:"cloudSun", title:"cloudSun", readings:[["cloudCover", "cloudCoverLabel"], ["cloudLow", "cloudLow"], ["cloudMid", "cloudMid"], ["cloudHigh", "cloudHigh"], ["irradiance", "solarIrradiance"], ["sunshine", "sunshineToday"], ["cloudUv", "uvGaugeLabel"]]},
    {pane:"wind", title:"windLabel", readings:[
        ["windSpeed", "windSpeedLabel"], ["windDirection", "directionLabel"], ["windGusts", "chartGusts"]
    ]},
    {pane:"airQuality", title:"airQuality", readings:[
        ["aqi", "europeanAqi"], ["pm25", "pm25Label"], ["pm10", "pm10Label"], ["dust", "saharanDust"]
    ]},
    {pane:"pressure", title:"barometricPressure", readings:[
        ["pressure", "seaLevelPressure"], ["pressureTrend", "pressureTrendLabel"]
    ]},
    {pane:"water", title:"waterTemperature", readings:[
        ["waterTemperature", "waterTemperature"], ["currentSpeed", "currentSpeedLabel"], ["currentDirection", "currentDirectionLabel"]
    ]},
    {pane:"surf", title:"surfHeight", readings:[
        ["surfHeight", "surfHeight"], ["surfPeriod", "surfPeriod"], ["surfDirection", "directionLabel"],
        ["primarySwell", "primarySwell"], ["windWaves", "windWaves"]
    ]},
    {pane:"tide", title:"tideLabel", readings:[
        ["tideHeight", "tideHeightLabel"], ["tideTrend", "tideTrendLabel"], ["previousTide", "previousTide"], ["nextTide", "nextTide"]
    ]}
];

function dashboardReadingSelectors(hiddenReadings) {
    const selectors = [];
    for (const {pane, readings} of DASHBOARD_READING_GROUPS) {
        for (const [field] of readings) {
            if (hiddenReadings.has(field)) selectors.push(`[data-dashboard-reading="${field}"]`);
        }
        if (pane && readings.every(([field]) => hiddenReadings.has(field)))
            selectors.push(`[data-dashboard-pane="${pane}"]`);
    }
    if (["pm25", "pm10", "dust"].every(field => hiddenReadings.has(field)))
        selectors.push('[data-dashboard-pane="airQualityDetails"]');
    return selectors;
}

function initializeDashboardReadingSettings() {
    const container = document.getElementById("dashboardReadingGroups");
    const knownReadings = new Set(DASHBOARD_READING_GROUPS.flatMap(group => group.readings.map(([field]) => field)));
    const saved = appState.settings.hiddenDashboardReadings;
    const hidden = new Set(Array.isArray(saved) ? saved.filter(field => knownReadings.has(field)) : []);
    const sheet = document.createElement("style");
    document.head.append(sheet);
    const cards = document.querySelectorAll(".environment-panels > [data-dashboard-pane]");
    const groups = [];
    const apply = () => {
        const selectors = dashboardReadingSelectors(hidden);
        sheet.textContent = selectors.length ? `${selectors.join(",\n")} { display: none !important; }` : "";
        for (const card of cards)
            card.hidden = selectors.includes(`[data-dashboard-pane="${card.dataset.dashboardPane}"]`);
        syncReadingDisclosures();
        for (const {all, checkboxes} of groups) {
            let selected = 0;
            for (const [field, checkbox] of checkboxes) {
                checkbox.checked = !hidden.has(field);
                if (checkbox.checked) selected++;
            }
            all.checked = selected === checkboxes.size;
            all.indeterminate = selected > 0 && !all.checked;
        }
    };
    const persist = () => {
        appState.settings.hiddenDashboardReadings = [...hidden];
        apply();
        saveSettings();
    };

    for (const {pane, title, readings} of DASHBOARD_READING_GROUPS) {
        const row = document.createElement("div");
        row.className = "dashboard-reading-group";
        const group = document.createElement("details");
        const heading = document.createElement("summary");
        heading.id = `dashboard-reading-${pane}`;
        heading.dataset.i18n = title;
        const allLabel = document.createElement("label");
        allLabel.className = "dashboard-reading-all";
        const all = document.createElement("input");
        all.type = "checkbox";
        const allName = document.createElement("span");
        allName.id = `${heading.id}-all`;
        allName.dataset.i18n = "dashboardReadingsAll";
        all.setAttribute("aria-labelledby", `${allName.id} ${heading.id}`);
        allLabel.append(all, allName);

        const fields = document.createElement("div");
        fields.className = "dashboard-reading-options";
        const checkboxes = new Map();
        for (const [field, title] of readings) {
            const label = document.createElement("label");
            const checkbox = document.createElement("input");
            checkbox.type = "checkbox";
            checkbox.dataset.reading = field;
            checkboxes.set(field, checkbox);
            const name = document.createElement("span");
            name.dataset.i18n = title;
            label.append(checkbox, name);
            fields.append(label);
        }
        all.addEventListener("change", () => {
            for (const field of checkboxes.keys()) {
                if (all.checked) hidden.delete(field);
                else hidden.add(field);
            }
            persist();
        });
        groups.push({all, checkboxes});
        group.append(heading, fields);
        row.append(group, allLabel);
        (pane === "celestial" ? document.getElementById("celestialReadingSettings") : container).append(row);
    }
    const changeReading = event => {
        const field = event.target.dataset.reading;
        if (!knownReadings.has(field)) return;
        if (event.target.checked) hidden.delete(field);
        else hidden.add(field);
        persist();
    };
    container.addEventListener("change", changeReading);
    document.getElementById("celestialReadingSettings").addEventListener("change", changeReading);
    for (const [toggleId, readings] of [
        ["skySunToggle", ["sunPath", "sunRiseSet", "solarMeridian"]],
        ["skyMoonToggle", ["moonPath", "moonRiseSet", "lunarMeridian"]]
    ]) {
        document.getElementById(toggleId).addEventListener("change", event => {
            for (const field of readings) {
                if (event.target.checked) hidden.delete(field);
                else hidden.add(field);
            }
            persist();
        });
    }
    apply();
}

// Native summaries provide touch, mouse and keyboard disclosure without an extra button.
function syncReadingDisclosures() {
    const hidden = new Set(appState.settings.hiddenDashboardReadings ?? []);
    document.querySelectorAll(".reading-disclosure").forEach(pane => {
        const summary = pane.querySelector(":scope > summary");
        const extras = [...pane.querySelectorAll(".pane-details [data-dashboard-reading]")];
        const available = node => !hidden.has(node.dataset.dashboardReading) && !node.hidden &&
            !(node.dataset.dashboardReading === "sunshine" && pane.dataset.sunshineFits === "true");
        pane.querySelectorAll(".cloud-detail-column, .sun-detail-column").forEach(column => {
            column.hidden = ![...column.querySelectorAll("[data-dashboard-reading]")]
                .some(available);
        });
        const enabled = pane.id === "pressureCard" ? !hidden.has("pressureTrend") : extras.some(available);
        pane.dataset.expandable = String(enabled);
        summary.setAttribute("aria-disabled", String(!enabled));
        summary.tabIndex = enabled ? 0 : -1;
        if (!enabled) pane.open = false;
        summary.setAttribute("aria-expanded", String(pane.open));
    });
}

function initializeReadingDisclosures() {
    document.querySelectorAll(".reading-disclosure").forEach(pane => {
        pane.addEventListener("click", event => {
            if (pane.dataset.expandable !== "true") { event.preventDefault(); return; }
            // The summary toggles natively; touching the expanded readings collapses it too.
            if (pane.id !== "pressureCard" && !event.target.closest("summary, a, button, input, select")) pane.open = !pane.open;
        });
        pane.addEventListener("toggle", () => {
            pane.querySelector(":scope > summary").setAttribute("aria-expanded", String(pane.open));
        });
    });
    syncReadingDisclosures();
}
