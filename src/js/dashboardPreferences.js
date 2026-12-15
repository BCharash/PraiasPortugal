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
    {pane:"cloudSun", title:"cloudSun", readings:[["cloudCover", "cloudCoverLabel"], ["cloudLow", "cloudLow"], ["cloudMid", "cloudMid"], ["cloudHigh", "cloudHigh"], ["irradiance", "solarIrradiance"], ["sunshine", "sunshineToday"], ["solarEnergy", "solarDailyEnergy"]]},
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

const ENVIRONMENT_CARD_VALUES = {
    airTemperature: ["dashboardAirReading", "dashboardAirRange", "dashboardFeelsLike", "dashboardHumidity"],
    wind: ["dashboardWind", "dashboardWindDirection", "dashboardWindGusts"],
    airQuality: ["dashboardAqi", "dashboardPm25", "dashboardPm10", "dashboardDust"],
    pressure: ["dashboardPressure", "dashboardPressureTrend"],
    water: ["dashboardSeaTemp", "dashboardWaterCurrent", "dashboardCurrentDirection"],
    surf: ["dashboardSurf", "dashboardSurfPeriod", "dashboardSurfDirection", "dashboardSwellHeight", "dashboardWindWaveHeight"],
    tide: ["dashboardTide", "dashboardTideTrend", "dashboardPreviousTide", "dashboardNextTide"]
};
const ENVIRONMENT_EXPANDED_DEFAULTS = new Set([
    "feelsLike", "humidity", "pm25", "pm10", "dust", "primarySwell", "windWaves", "previousTide", "nextTide"
]);
const ENVIRONMENT_HIDDEN_LABELS = new Set([
    "airTemperature", "airRange", "waterTemperature", "windSpeed", "windDirection",
    "currentSpeed", "currentDirection", "pressure", "pressureTrend", "surfHeight", "surfPeriod", "surfDirection",
    "tideHeight", "tideTrend"
]);
const ENVIRONMENT_INLINE_TRENDS = {pressureTrend: "pressure", tideTrend: "tideHeight"};
const ENVIRONMENT_DETAIL_GROUPS = {
    surf: [["surfHeight", "surfPeriod", "surfDirection"], ["primarySwell"], ["windWaves"]],
    tide: [["tideHeight", "tideTrend"], ["previousTide"], ["nextTide"]]
};

function dashboardLabel(tag, key) {
    const label = document.createElement(tag);
    label.dataset.i18n = key;
    label.textContent = translate(key);
    return label;
}

function initializeEnvironmentCard(pane, title, readings, values) {
    const card = document.querySelector(`.environment-panels > [data-dashboard-pane="${pane}"]`);
    if (!card || values.some(id => !card.querySelector(`#${id}`))) return null;

    const status = card.querySelector("#dashboardAirQualityStatus");
    const pressureChart = card.querySelector(".pressure-details");
    const symbolSlot = icon => {
        if (!icon) return null;
        const slot = document.createElement("span");
        slot.className = "environment-symbol-slot";
        slot.append(icon);
        return slot;
    };
    const iconSlot = symbolSlot(card.querySelector(".metric-symbol:not([data-reading-symbol])"));
    const readingsByField = new Map(readings.map(([field, key], index) => {
        let value = card.querySelector(`#${values[index]}`);
        if (value.tagName === "DD") {
            const span = document.createElement("span");
            span.id = value.id;
            span.textContent = value.textContent;
            value = span;
        }
        delete value.dataset.dashboardReading;
        value.classList.add("environment-card-value");
        const row = value.closest(".surf-component") ?? document.createElement("div");
        row.classList.add("environment-card-reading");
        row.dataset.dashboardReading = field;
        if (!row.contains(value)) {
            const cardLabel = {aqi: "aqiShortLabel", humidity: "humidityCardLabel"}[field] ?? key;
            const label = dashboardLabel("span", cardLabel);
            if (field === "humidity") {
                row.dataset.i18nAria = key;
                row.setAttribute("role", "group");
                row.setAttribute("aria-label", translate(key));
            }
            if (ENVIRONMENT_HIDDEN_LABELS.has(field))
                label.classList.add("environment-card-label-hidden");
            const ownSymbol = symbolSlot(card.querySelector(`[data-reading-symbol="${field}"]`));
            row.append(label);
            if (ownSymbol) row.append(ownSymbol);
            row.append(" ", value);
        } else {
            row.classList.remove("environment-line");
            row.firstElementChild.dataset.i18n = key;
        }
        if (field === "pressure") {
            const pressureValues = document.createElement("div");
            pressureValues.className = "pressure-reading-values";
            pressureValues.append(value);
            row.append(card.querySelector("#pressureGauge"), pressureValues);
        }
        return [field, row];
    }));

    const summary = document.createElement("summary");
    const primary = document.createElement("div");
    const pressureValues = readingsByField.get("pressure")?.querySelector(".pressure-reading-values");
    const secondary = document.createElement("div");
    const details = document.createElement("div");
    primary.className = "environment-card-primary";
    secondary.className = "environment-card-secondary";
    details.className = "pane-details environment-card-details";
    const summaryContent = document.createElement("div");
    summaryContent.className = "environment-card-summary";
    summaryContent.append(primary, secondary);
    summary.append(summaryContent);
    const detailGroups = (ENVIRONMENT_DETAIL_GROUPS[pane] ?? [readings.map(([field]) => field)]).map(fields => {
        const element = document.createElement("div");
        element.className = "environment-card-detail-group";
        return {fields, element};
    });
    const detailGroupByField = new Map(detailGroups.flatMap(({fields, element}) =>
        fields.map(field => [field, element])));
    const chartGroup = detailGroupByField.get("pressureTrend");
    if (pressureChart) chartGroup.append(pressureChart);
    card.removeAttribute("aria-labelledby");
    card.dataset.i18nAria = title;
    card.classList.add("configurable-environment-card");
    card.replaceChildren(summary, details);

    return (selected, placement) => {
        const selectedRow = readingsByField.get(selected);
        primary.replaceChildren(...(selectedRow ? [selectedRow] : []));
        if (selectedRow && iconSlot && !selectedRow.querySelector(":scope > .environment-symbol-slot"))
            primary.prepend(iconSlot);
        const primaryGroup = detailGroupByField.get(selected);
        for (const {element} of detailGroups)
            element.classList.toggle("environment-card-detail-group-primary", element === primaryGroup);
        const otherGroups = detailGroups.map(({element}) => element).filter(element => element !== primaryGroup);
        details.replaceChildren(...(primaryGroup ? [primaryGroup, ...otherGroups] : otherGroups));
        if (status) details.append(status);
        for (const [field, row] of readingsByField) {
            const trendPrimary = ENVIRONMENT_INLINE_TRENDS[field];
            const inline = Boolean(trendPrimary && selected === trendPrimary && placement(field) === "summary");
            if (trendPrimary) {
                row.hidden = false;
                row.classList.toggle("environment-card-inline-trend", inline);
            }
            if (field !== selected) {
                let slot = secondary;
                if (placement(field) === "expanded") slot = detailGroupByField.get(field);
                else if (inline) slot = (selected === "pressure" && pressureValues) || readingsByField.get(selected);
                slot.insertBefore(row, slot === chartGroup ? pressureChart : null);
            }
        }
    };
}

function createEnvironmentReadingSettings(group, hidden, persist, values) {
    const {pane, title, readings} = group;
    const renderCard = initializeEnvironmentCard(pane, title, readings, values);
    if (!renderCard) return null;
    const fields = document.createElement("div");
    fields.className = "environment-reading-settings";
    const primary = document.createElement("select");
    const preferred = appState.settings.environmentCardReadings?.[pane];
    const placements = new Map();
    const controls = new Map();
    const effectivePlacement = field => placements.get(field) ??
        (ENVIRONMENT_EXPANDED_DEFAULTS.has(field) ? "expanded" : "summary");
    const defaultPrimary = readings[0][0];
    let preferredPrimary = readings.some(([field]) => field === preferred?.primary) ? preferred.primary : defaultPrimary;
    function addOption(select, value, key) {
        const option = dashboardLabel("option", key);
        option.value = value;
        select.append(option);
    }

    const primaryLabel = document.createElement("label");
    primaryLabel.append(dashboardLabel("span", "dashboardPrimaryReading"), primary);
    fields.append(primaryLabel);
    for (const [field, key] of readings) {
        addOption(primary, field, key);
        const label = document.createElement("label");
        const select = document.createElement("select");
        select.dataset.reading = field;
        for (const [value, optionKey] of [
            ["summary", "dashboardReadingAlways"], ["expanded", "dashboardReadingExpanded"], ["hidden", "dashboardReadingHidden"]
        ]) addOption(select, value, optionKey);
        const saved = preferred?.placements?.[field];
        if (saved === "summary" || saved === "expanded") placements.set(field, saved);
        label.append(dashboardLabel("span", key), select);
        fields.append(label);
        controls.set(field, {label, select});
        select.addEventListener("change", () => {
            if (select.value === "hidden") hidden.add(field);
            else {
                hidden.delete(field);
                placements.set(field, select.value);
            }
            save();
        });
    }
    function save() {
        appState.settings.environmentCardReadings = {
            ...appState.settings.environmentCardReadings,
            [pane]: {primary: preferredPrimary, placements: Object.fromEntries(placements)}
        };
        persist();
    }
    primary.addEventListener("change", () => {
        preferredPrimary = primary.value;
        hidden.delete(preferredPrimary);
        save();
    });
    primary.className = "environment-primary-select";
    const reset = dashboardLabel("button", "dashboardReadingReset");
    reset.type = "button";
    reset.addEventListener("click", () => {
        preferredPrimary = defaultPrimary;
        placements.clear();
        for (const [field] of readings) hidden.delete(field);
        save();
    });
    fields.append(reset);
    return {
        fields,
        apply() {
            const selected = !hidden.has(preferredPrimary) ? preferredPrimary :
                readings.find(([field]) => !hidden.has(field))?.[0];
            primary.value = selected ?? preferredPrimary;
            for (const [field, {label, select}] of controls) {
                label.hidden = field === selected;
                select.value = hidden.has(field) ? "hidden" : effectivePlacement(field);
            }
            renderCard(selected, effectivePlacement);
        }
    };
}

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
        for (const {all, readings, checkboxes, environment} of groups) {
            environment?.apply();
            const selected = readings.filter(([field]) => !hidden.has(field)).length;
            for (const [field, checkbox] of checkboxes) checkbox.checked = !hidden.has(field);
            all.checked = selected === readings.length;
            all.indeterminate = selected > 0 && !all.checked;
        }
        syncReadingDisclosures();
    };
    const persist = () => {
        appState.settings.hiddenDashboardReadings = [...hidden];
        apply();
        saveSettings();
    };

    for (const readingGroup of DASHBOARD_READING_GROUPS) {
        const {pane, title, readings} = readingGroup;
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
        const values = ENVIRONMENT_CARD_VALUES[pane];
        const environment = values && createEnvironmentReadingSettings(readingGroup, hidden, persist, values);
        for (const [field, title] of environment ? [] : readings) {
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
            for (const [field] of readings) {
                if (all.checked) hidden.delete(field);
                else hidden.add(field);
            }
            persist();
        });
        groups.push({all, readings, checkboxes, environment});
        group.append(heading, environment?.fields ?? fields);
        row.append(group, allLabel);
        (pane === "celestial" ? document.getElementById("celestialReadingSettings") : container).append(row);
    }
    const changeReading = event => {
        if (event.target.type !== "checkbox") return;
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
        pane.querySelectorAll(".environment-card-detail-group").forEach(group => {
            group.hidden = ![...group.children].some(available);
        });
        const secondary = pane.querySelector(".environment-card-secondary");
        if (secondary) {
            const hasValue = row => [...row.querySelectorAll(".environment-card-value, .wave-secondary > span")].some(node => {
                const value = node.textContent.trim();
                return (value !== "" && value !== "--") || Boolean(node.querySelector(".tide-trend-curve:not([hidden])"));
            });
            const inlineTrend = pane.querySelector(".environment-card-inline-trend");
            secondary.hidden = ![...secondary.children].some(row => available(row) && hasValue(row));
            if (inlineTrend) inlineTrend.hidden = hidden.has(inlineTrend.dataset.dashboardReading) || !hasValue(inlineTrend);
            pane.dataset.hasSecondary = String(!secondary.hidden);
        }
        if (pane.id === "windCard") {
            const speed = document.getElementById("dashboardWind");
            const gusts = document.getElementById("dashboardWindGusts");
            const shareUnit = !hidden.has("windSpeed") && speed.querySelector(".environment-value-qualifier") &&
                !gusts.closest(".environment-card-primary") &&
                (!speed.closest(".pane-details") || gusts.closest(".pane-details"));
            gusts.classList.toggle("shared-environment-unit", Boolean(shareUnit));
        }
        const enabled = extras.some(available);
        pane.dataset.expandable = String(enabled);
        summary.setAttribute("aria-disabled", String(!enabled));
        summary.tabIndex = enabled ? 0 : -1;
        if (!enabled) pane.open = false;
        summary.setAttribute("aria-expanded", String(pane.open));
    });
}

function initializeEnvironmentSummaryLayout() {
    const panels = [...document.querySelectorAll(".environment-panels")];
    const observer = new ResizeObserver(() => {
        const offsets = [];
        for (const panel of panels) {
            const rows = new Map();
            for (const card of panel.querySelectorAll(":scope > .configurable-environment-card:not([hidden])")) {
                const bounds = card.getBoundingClientRect();
                if (!bounds.width) continue;
                const summary = card.querySelector(":scope > summary");
                const content = summary.firstElementChild.getBoundingClientRect().height;
                const padding = parseFloat(getComputedStyle(summary).paddingBlockEnd);
                const style = getComputedStyle(card);
                const borders = parseFloat(style.borderBlockStartWidth) + parseFloat(style.borderBlockEndWidth);
                // Measure the collapsed summary independently of the current row height.
                const intrinsic = content + 2 * padding + borders;
                const height = Math.max(parseFloat(style.minBlockSize), intrinsic);
                if (!rows.has(bounds.top)) rows.set(bounds.top, []);
                rows.get(bounds.top).push({summary, height, intrinsic});
            }
            for (const row of rows.values()) {
                const height = Math.max(...row.map(tile => tile.height));
                for (const {summary, intrinsic} of row) offsets.push([summary, (height - intrinsic) / 2]);
            }
        }
        for (const [summary, offset] of offsets) {
            const value = `${offset}px`;
            if (summary.style.getPropertyValue("--summary-leading-space") !== value)
                summary.style.setProperty("--summary-leading-space", value);
        }
    });
    for (const panel of panels) {
        observer.observe(panel);
        panel.querySelectorAll(".environment-card-summary").forEach(content => observer.observe(content));
    }
}

function initializeReadingDisclosures() {
    initializeEnvironmentSummaryLayout();
    document.querySelectorAll(".reading-disclosure").forEach(pane => {
        pane.addEventListener("click", event => {
            if (pane.dataset.expandable !== "true") { event.preventDefault(); return; }
            if (!pane.classList.contains("configurable-environment-card") &&
                !event.target.closest("summary, a, button, input, select")) pane.open = !pane.open;
        });
        pane.addEventListener("toggle", () => {
            pane.querySelector(":scope > summary").setAttribute("aria-expanded", String(pane.open));
        });
    });
    syncReadingDisclosures();
}
