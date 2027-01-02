/* IPMA area IDs follow its official districts and islands registry. */
const IPMA_WARNING_FEED = "https://api.ipma.pt/open-data/forecast/warnings/warnings_www.json";
const IPMA_DISTRICTS = {"Aveiro":"AVR","Beja":"BJA","Braga":"BRG","Bragança":"BGC","Castelo Branco":"CBO",
    "Coimbra":"CBR","Évora":"EVR","Faro":"FAR","Guarda":"GDA","Leiria":"LRA","Lisboa":"LSB","Portalegre":"PTG",
    "Porto":"PTO","Santarém":"STM","Setúbal":"STB","Viana do Castelo":"VCT","Vila Real":"VRL","Viseu":"VIS"};
const IPMA_ISLANDS = {"Porto Santo":["MPS","Porto Santo"],
    "São Miguel":["AOR","Açores · Grupo Oriental"],"Santa Maria":["AOR","Açores · Grupo Oriental"],
    "Terceira":["ACE","Açores · Grupo Central"],"Graciosa":["ACE","Açores · Grupo Central"],
    "São Jorge":["ACE","Açores · Grupo Central"],"Pico":["ACE","Açores · Grupo Central"],"Faial":["ACE","Açores · Grupo Central"],
    "Flores":["AOC","Açores · Grupo Ocidental"],"Corvo":["AOC","Açores · Grupo Ocidental"]};

const MADEIRA_NORTH_MUNICIPALITIES = new Set(["Porto Moniz", "São Vicente", "Santana"]);
const MADEIRA_SOUTH_MUNICIPALITIES = new Set(["Calheta", "Ponta do Sol", "Ribeira Brava", "Câmara de Lobos", "Funchal", "Santa Cruz"]);

function ipmaWarningArea(beach) {
    if (beach?.territory === "madeira" && beach.region === "Madeira") {
        const north = MADEIRA_NORTH_MUNICIPALITIES.has(beach.municipality) ||
            (beach.municipality === "Machico" && ["Maiata", "Alagoa"].includes(beach.name));
        if (north) return ["MCN", "Madeira · Costa Norte"];
        if (MADEIRA_SOUTH_MUNICIPALITIES.has(beach.municipality)) return ["MCS", "Madeira · Costa Sul"];
        return [];
    }
    if (beach?.territory === "azores" || beach?.territory === "madeira") return IPMA_ISLANDS[beach.region] ?? [];
    const district = beach?.district;
    if (!beach?.territory && district !== "Lisboa") return [];
    return Object.hasOwn(IPMA_DISTRICTS, district) ? [IPMA_DISTRICTS[district], district] : [];
}
const IPMA_WARNING_LEVELS = new Map([["yellow", 1], ["orange", 2], ["red", 3]]);
const IPMA_LEVEL_LABELS = {yellow: "ipmaYellow", orange: "ipmaOrange", red: "ipmaRed"};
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
        renderIpmaWarnings(getDashboardLocation());
    }
}

function updateAlerts(beach) {
    const state = ipmaWarningsState;
    if (ipmaWarningArea(beach)[0] && !document.hidden &&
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
    const [area, areaName] = ipmaWarningArea(beach);
    const now = Date.now();
    const warnings = activeIpmaWarnings(state.warnings, area, now);
    const status = !beach ? "" : !area ? translate("ipmaWarningsUnmapped")
        : state.failed ? translate(warnings.length ? "ipmaWarningsRetained" : "ipmaWarningsUnavailable")
        : !state.warnings ? translate("ipmaWarningsLoading")
        : warnings.length ? translate("ipmaWarningsIssued") : translate("refreshNoWarnings");
    const key = JSON.stringify([area, areaName, beach?.timeZone, status, appState.settings.language,
        warnings.map(warning => [warning, warning.start <= now])]);
    if (key === state.renderKey) return;
    state.renderKey = key;

    document.getElementById("dashboardAlerts").textContent = "";
    document.getElementById("dashboardAlerts").hidden = true;
    document.getElementById("warningCheckStatus").textContent = status;
    const banner = document.getElementById("ipmaWarningBanner");
    const dialog = document.getElementById("ipmaWarningDialog");
    banner.onclick = () => { if (!dialog.open) dialog.showModal(); };
    if (!("closedBy" in dialog)) {
        const isBackdrop = event => {
            if (event.target !== dialog) return false;
            const bounds = dialog.getBoundingClientRect();
            return event.clientX < bounds.left || event.clientX > bounds.right ||
                event.clientY < bounds.top || event.clientY > bounds.bottom;
        };
        let startedOutside = false;
        dialog.onpointerdown = event => { startedOutside = isBackdrop(event); };
        dialog.onclick = event => {
            if (startedOutside && isBackdrop(event)) dialog.close();
            startedOutside = false;
        };
    }
    const summaries = new Map();
    for (const {level, hazard} of warnings) {
        const name = hazard.trim();
        summaries.set(JSON.stringify([level, name]), {level, name});
    }
    const items = [...summaries.values()];
    banner.replaceChildren(...items.flatMap(({level, name}, index) => {
        const text = document.createElement("span");
        text.dataset.level = level;
        text.textContent = name ? "IPMA · " + name : "IPMA";
        return index ? [" | ", text] : [text];
    }));
    banner.setAttribute("aria-label", items.map(({level, name}) =>
        ["IPMA", name, translate(IPMA_LEVEL_LABELS[level])].filter(Boolean).join(" · ")).join(" | "));
    const widget = document.getElementById("alertsWidget");
    widget.hidden = warnings.length === 0;
    document.getElementById("ipmaWarningArea").textContent = areaName ?? "";
    const format = new Intl.DateTimeFormat(appState.settings.language, {
        timeZone: beach?.timeZone || "Europe/Lisbon", day:"numeric", month:"short", hour:"2-digit", minute:"2-digit", hourCycle:"h23"
    });
    const list = document.getElementById("ipmaWarningList");
    list.replaceChildren(...warnings.map(warning => {
        const item = document.createElement("li");
        const title = document.createElement("strong");
        const dates = document.createElement("p");
        const level = translate(IPMA_LEVEL_LABELS[warning.level]);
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
