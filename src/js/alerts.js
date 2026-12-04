/* IPMA publishes one feed for every warning area. All catalogued beaches
 * currently belong to Lisboa (LSB). Unmapped districts stay unverified. */
const IPMA_WARNING_FEED = "https://api.ipma.pt/open-data/forecast/warnings/warnings_www.json";
const IPMA_WARNING_AREAS = new Map([["Lisboa", "LSB"]]);
const IPMA_WARNING_LEVELS = new Map([["yellow", 1], ["orange", 2], ["red", 3]]);
const ipmaWarningsState = {warnings:null, pending:false, failed:false, nextCheck:0, renderKey:""};

function normalizeIpmaWarnings(payload) {
    if (!Array.isArray(payload)) throw new Error("Invalid IPMA warnings response.");
    return payload.flatMap(record => {
        const area = record?.idAreaAviso;
        const level = record?.awarenessLevelID?.toLowerCase();
        if (!IPMA_WARNING_LEVELS.has(level)) return [];
        // The official IPMA warning timeline defines validity times in UTC.
        const time = value => weatherTime.parseConditionTime(value, 0) ??
            (typeof value === "string" && /(?:Z|[+-]\d\d:\d\d)$/.test(value) ? Date.parse(value) : NaN);
        const start = time(record.startTime), end = time(record.endTime);
        if (typeof area !== "string" || !Number.isFinite(start) || !Number.isFinite(end) || end <= start)
            throw new Error("Invalid IPMA warning area or validity interval.");
        return [{area, level, start, end,
            hazard: typeof record.awarenessTypeName === "string" ? record.awarenessTypeName : "",
            description: typeof record.text === "string" ? record.text.trim() : ""}];
    });
}

async function refreshIpmaWarnings() {
    const state = ipmaWarningsState;
    state.pending = true;
    try {
        const response = await fetch(IPMA_WARNING_FEED, {cache:"no-cache", signal:AbortSignal.timeout(10000)});
        if (!response.ok) throw new Error("IPMA warning feed request failed.");
        state.warnings = normalizeIpmaWarnings(await response.json());
        state.failed = false;
        state.nextCheck = Date.now() + 10 * 60000;
    } catch {
        state.failed = true;
        state.nextCheck = Date.now() + 60000;
    } finally {
        state.pending = false;
        renderIpmaWarnings(findBeach(appState.selectedBeachId));
    }
}

function updateAlerts(beach) {
    const state = ipmaWarningsState;
    if (IPMA_WARNING_AREAS.has(beach?.district) && !document.hidden &&
        !state.pending && Date.now() >= state.nextCheck) void refreshIpmaWarnings();
    renderIpmaWarnings(beach);
}

function activeIpmaWarnings(warnings, area, now) {
    return (warnings ?? []).filter(warning => warning.area === area && warning.end > now)
        .sort((a, b) => Number(a.start > now) - Number(b.start > now) ||
            IPMA_WARNING_LEVELS.get(b.level) - IPMA_WARNING_LEVELS.get(a.level) || a.start - b.start);
}

function renderIpmaWarnings(beach) {
    const state = ipmaWarningsState;
    const area = IPMA_WARNING_AREAS.get(beach?.district);
    const now = Date.now();
    const warnings = activeIpmaWarnings(state.warnings, area, now);
    const status = !beach ? "" : !area ? translate("ipmaWarningsUnmapped")
        : state.failed ? translate(warnings.length ? "ipmaWarningsRetained" : "ipmaWarningsUnavailable")
        : !state.warnings ? translate("ipmaWarningsLoading")
        : warnings.length ? translate("ipmaWarningsIssued") : translate("noIpmaWarnings");
    const key = JSON.stringify([beach?.district, status, appState.settings.language,
        warnings.map(warning => [warning, warning.start <= now])]);
    if (key === state.renderKey) return;
    state.renderKey = key;

    document.getElementById("dashboardAlerts").textContent = "";
    document.getElementById("dashboardAlerts").hidden = true;
    document.getElementById("warningCheckStatus").textContent = status;
    const banner = document.getElementById("ipmaWarningBanner");
    const dialog = document.getElementById("ipmaWarningDialog");
    banner.onclick = () => { if (!dialog.open) dialog.showModal(); };
    banner.textContent = warnings.map(warning => `⚠ ${translate("ipmaWarnings")} · ${warning.hazard} (${translate({yellow:"ipmaYellow", orange:"ipmaOrange", red:"ipmaRed"}[warning.level])})`).join(" · ");
    const widget = document.getElementById("alertsWidget");
    widget.hidden = warnings.length === 0;
    document.getElementById("ipmaWarningArea").textContent = beach?.district ?? "";
    const format = new Intl.DateTimeFormat(appState.settings.language, {
        timeZone:"Europe/Lisbon", day:"numeric", month:"short", hour:"2-digit", minute:"2-digit", hourCycle:"h23"
    });
    const list = document.getElementById("ipmaWarningList");
    list.replaceChildren(...warnings.map(warning => {
        const item = document.createElement("li");
        const title = document.createElement("strong");
        const dates = document.createElement("p");
        const level = translate({yellow:"ipmaYellow", orange:"ipmaOrange", red:"ipmaRed"}[warning.level]);
        title.textContent = warning.hazard ? level + " · " + warning.hazard : level;
        dates.textContent = translate(warning.start > now ? "ipmaUpcoming" : "ipmaActive") +
            " · " + format.formatRange(warning.start, warning.end);
        item.dataset.level = warning.level;
        item.append(title, dates);
        if (warning.description) {
            const description = document.createElement("p");
            description.lang = "pt";
            description.textContent = warning.description;
            item.append(description);
        }
        return item;
    }));
}
