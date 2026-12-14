const WATER_QUALITY_GRADES = new Map([["Má", "poor"], ["Aceitável", "sufficient"], ["Boa", "good"], ["Excelente", "excellent"]]);
const WATER_QUALITY_ORDER = [...WATER_QUALITY_GRADES.values()];
let waterQualityRequest;

function loadWaterQualityHistory() {
    if (!waterQualityRequest) {
        waterQualityRequest = fetch("data/v098/water-quality.json").then(async response => {
            if (!response.ok) throw new Error("Bathing-water history unavailable");
            const data = await response.json();
            if (data.version !== "0.98" || !Array.isArray(data.years) || !data.waterHistory)
                throw new Error("Invalid bathing-water history");
            return data;
        }).catch(error => {
            waterQualityRequest = null;
            throw error;
        });
    }
    return waterQualityRequest;
}

function annualWaterClassification(status) {
    const base = status?.split(" (")[0];
    const grade = WATER_QUALITY_GRADES.get(base);
    return {grade, label: grade ? translate(BEACH_WATER_QUALITY_LABELS[grade]) + status.slice(base.length)
        : status || translate("beachQualityUnavailable")};
}

function waterQualityOverview(codes, archive) {
    const waters = codes.flatMap(code => archive.waterHistory[code] ? [{code, ...archive.waterHistory[code]}] : []);
    const years = [...archive.years].sort((a, b) => a - b).map(year => {
        const ratings = waters.map(water => annualWaterClassification(water.history[year]));
        const grades = WATER_QUALITY_ORDER.filter(grade => ratings.some(rating => rating.grade === grade));
        return {year, ratings, grades, incomplete: ratings.some(rating => !rating.grade)};
    });
    const latest = [...years].reverse().find(entry => entry.grades.length);
    let streak = 0;
    if (latest?.grades.length === 1 && !latest.incomplete) {
        for (let i = years.indexOf(latest); i >= 0; i--) {
            const entry = years[i];
            if (entry.year !== latest.year - streak || entry.incomplete || entry.grades.length !== 1 ||
                entry.grades[0] !== latest.grades[0]) break;
            streak++;
        }
    }
    return {waters, years, latest, streak};
}

function waterGradeLabel(grades) {
    const ordered = grades.map(grade => translate(BEACH_WATER_QUALITY_LABELS[grade]));
    return ordered.length > 1 ? ordered[0] + " – " + ordered.at(-1) : ordered[0] ?? translate("beachQualityUnavailable");
}

function renderWaterQualityStrip(container, overview) {
    const strip = evidenceElement("div", "");
    strip.className = "water-quality-strip";
    strip.setAttribute("role", "group");
    strip.setAttribute("aria-label", translate("beachAnnualHistory"));
    const tooltip = evidenceElement("p", "");
    tooltip.className = "water-quality-tooltip";
    tooltip.setAttribute("role", "status");
    tooltip.hidden = true;
    let pinned = null;
    function show(segment) {
        tooltip.textContent = segment.getAttribute("aria-label");
        tooltip.hidden = false;
    }
    function clear() {
        if (pinned) { show(pinned); return; }
        tooltip.hidden = true;
    }
    for (const year of overview.years) {
        const segment = evidenceElement("button", "");
        segment.type = "button";
        const labels = [...new Set(year.ratings.map(rating => rating.label))];
        const text = year.year + " · " + labels.join(" / ");
        segment.setAttribute("aria-label", text);
        segment.title = text;
        segment.setAttribute("aria-pressed", "false");
        const swatch = evidenceElement("span", "");
        swatch.className = "water-quality-swatch";
        swatch.setAttribute("aria-hidden", "true");
        const states = year.incomplete || !year.grades.length ? [...year.grades, "unknown"] : year.grades;
        for (const grade of states) {
            const color = evidenceElement("span", "");
            color.dataset.grade = grade;
            swatch.append(color);
        }
        segment.append(swatch);
        segment.addEventListener("mouseenter", () => show(segment));
        segment.addEventListener("mouseleave", clear);
        segment.addEventListener("focus", () => show(year, segment));
        segment.addEventListener("blur", clear);
        segment.addEventListener("click", () => {
            pinned?.setAttribute("aria-pressed", "false");
            pinned = pinned === segment ? null : segment;
            pinned?.setAttribute("aria-pressed", "true");
            clear();
        });
        segment.addEventListener("keydown", event => {
            if (event.key !== "Escape") return;
            pinned?.setAttribute("aria-pressed", "false");
            pinned = null;
            clear();
        });
        strip.append(segment);
    }
    const range = evidenceElement("div", "");
    range.className = "water-quality-years";
    range.append(evidenceElement("span", overview.years[0].year), evidenceElement("span", overview.years.at(-1).year));
    container.append(strip, range, tooltip);
}

function renderAnnualWaterHistories(container, overview, sourceDocuments) {
    container.replaceChildren();
    for (const water of overview.waters) {
        const area = evidenceElement("section", "");
        if (overview.waters.length > 1) area.append(evidenceElement("h5", water.name));
        const list = evidenceElement("dl", "");
        list.className = "water-quality-annual";
        for (const {year} of [...overview.years].reverse()) {
            const row = evidenceElement("div", "");
            row.append(evidenceElement("dt", year), evidenceElement("dd", annualWaterClassification(water.history[year]).label));
            list.append(row);
        }
        const source = evidenceElement("details", "");
        source.append(evidenceElement("summary", translate("beachQualityProvenance")));
        source.append(evidenceElement("p", [water.name, water.code].filter(Boolean).join(" · ")));
        const file = water.source?.split("/").at(-1);
        if (file) {
            const label = [file, water.page ? translate("beachEvidencePage") + " " + water.page : null].filter(Boolean).join(" · ");
            const url = sourceDocuments?.[water.source];
            source.append(url ? evidenceLink(url + (water.page ? "#page=" + water.page : ""), label) : evidenceElement("p", label));
        }
        area.append(list, source);
        container.append(area);
    }
}

function renderBeachWaterQuality(beach) {
    const panel = document.getElementById("beachWaterQualityPanel");
    if (!panel) return;
    panel.hidden = !useNationalCataloguePreview || !beach;
    if (panel.hidden) return;
    const button = document.getElementById("beachWaterQualityToggle");
    const headline = document.getElementById("beachWaterQualityHeadline");
    const overviewNode = document.getElementById("beachWaterQualityOverview");
    const expanded = document.getElementById("beachWaterQualityExpanded");
    const selection = beach.id;
    if (panel.dataset.beach !== selection) {
        panel.dataset.beach = selection;
        panel.dataset.ready = "";
        expanded.hidden = true;
        expanded.replaceChildren();
        overviewNode.replaceChildren();
        button.setAttribute("aria-expanded", "false");
    }
    if (!beach.bathingWaterCodes.length) {
        button.disabled = true;
        headline.textContent = translate("beachHistoryUnavailable");
        return;
    }
    if (!panel.dataset.ready) {
        button.disabled = true;
        headline.textContent = translate("beachEvidenceLoading");
    }
    loadWaterQualityHistory().then(archive => {
        if (appState.selectedBeachId !== selection) return;
        const overview = waterQualityOverview(beach.bathingWaterCodes, archive);
        panel.dataset.ready = "true";
        const {latest, streak, years, waters} = overview;
        headline.textContent = latest ? waterGradeLabel(latest.grades) + " · " + latest.year : translate("beachQualityUnavailable");
        overviewNode.replaceChildren();
        if (!waters.length || !years.length) { button.disabled = true; return; }
        button.disabled = false;
        renderWaterQualityStrip(overviewNode, overview);
        const lastYear = years.at(-1).year;
        const notes = [];
        if (latest?.year !== lastYear) notes.push(translate("beachQualityYearUnavailable").replace("{year}", lastYear));
        else if (latest.incomplete) notes.push(translate("beachQualityPartialYear").replace("{year}", lastYear));
        if (streak >= 2) notes.push(translate("beachQualityStreak").replace("{grade}", waterGradeLabel(latest.grades)).replace("{count}", streak));
        else if (latest?.grades.length > 1) notes.push(translate("beachQualityMixed"));
        else if (!notes.length) notes.push(translate("beachQualityYearCount").replace("{count}", years.length));
        overviewNode.append(evidenceElement("p", notes.join(" · ")));
        if (!expanded.hidden) renderAnnualWaterHistories(expanded, overview, archive.sourceDocuments);
        button.onclick = () => {
            expanded.hidden = !expanded.hidden;
            button.setAttribute("aria-expanded", String(!expanded.hidden));
            if (!expanded.hidden) renderAnnualWaterHistories(expanded, overview, archive.sourceDocuments);
        };
    }).catch(() => {
        if (appState.selectedBeachId !== selection) return;
        headline.textContent = translate("beachEvidenceUnavailable");
        button.disabled = false;
        button.onclick = () => renderBeachWaterQuality(beach);
    });
}
