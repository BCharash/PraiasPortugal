// Current readouts belong to panes. Chart series are controlled at their legends.
const DASHBOARD_READING_GROUPS = [
    {pane:"current", title:"currentConditions", readings:[
        ["daylight", "daylightDuration"], ["conditions", "currentConditions"], ["visibility", "visibilityLabel"], ["fog", "coastalFogLabel"], ["rainChance", "chartRainChance"]
    ]},
    {pane:"skyView", title:"skyView", readings:[
        ["temperatureGauge", "airTemperature"], ["uvGauge", "uvGaugeLabel"], ["sunPath", "sunTrajectory"], ["moonPath", "moonTrajectory"]
    ]},
    {pane:"airTemperature", title:"airTemperature", readings:[
        ["airTemperature", "currentTemperature"], ["airRange", "temperatureRangeLabel"], ["feelsLike", "feelsLikeLabel"],
        ["humidity", "humidityReading"]
    ]},
    {pane:"cloudSun", title:"cloudSun", readings:[["cloudCover", "cloudCoverLabel"], ["irradiance", "solarIrradiance"], ["sunshine", "sunshineToday"]]},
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
    const groups = [];
    const apply = () => {
        const selectors = dashboardReadingSelectors(hidden);
        sheet.textContent = selectors.length ? `${selectors.join(",\n")} { display: none !important; }` : "";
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
        container.append(row);
    }
    container.addEventListener("change", event => {
        const field = event.target.dataset.reading;
        if (!knownReadings.has(field)) return;
        if (event.target.checked) hidden.delete(field);
        else hidden.add(field);
        persist();
    });
    apply();
}
