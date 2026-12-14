// Detail packs are fetched only after opening the evidence disclosure.
const nationalEvidencePacks = new Map();
const EVIDENCE_SCOPES = new Set(["mainland", "mainland-inland", "azores", "madeira"]);
const evidenceTypes = {
    present: "beachAttributeYes", absent: "beachAttributeNo",
    unknown: "beachAttributeUnknown", notApplicable: "beachEvidenceNotApplicable"
};

function loadNationalEvidence(scope) {
    if (!EVIDENCE_SCOPES.has(scope)) return Promise.reject(new Error("Unsupported catalogue scope"));
    if (!nationalEvidencePacks.has(scope)) {
        const request = fetch("data/v098/details/" + scope + ".json").then(async response => {
            if (!response.ok) throw new Error("Catalogue evidence is unavailable");
            const data = await response.json();
            if (data.version !== "0.98" || data.scope !== scope || !data.byBeachId || !data.waterHistory)
                throw new Error("Invalid catalogue evidence");
            return data;
        }).catch(error => {
            nationalEvidencePacks.delete(scope);
            throw error;
        });
        nationalEvidencePacks.set(scope, request);
    }
    return nationalEvidencePacks.get(scope);
}

function evidenceElement(tag, value) {
    const node = document.createElement(tag);
    node.textContent = value;
    return node;
}

function evidenceLink(url, label) {
    const link = evidenceElement("a", label);
    link.href = url;
    link.target = "_blank";
    link.rel = "noopener noreferrer";
    return link;
}

function evidenceList(container, title, rows, empty) {
    if (!rows.length && !empty) return;
    container.append(evidenceElement("h5", translate(title)));
    if (!rows.length) { container.append(evidenceElement("p", translate(empty))); return; }
    const list = document.createElement("ul");
    for (const row of rows) list.append(evidenceElement("li", row));
    container.append(list);
}

function renderNationalWaterHistory(container, beach, histories) {
    container.append(evidenceElement("h5", translate("beachAnnualHistory")));
    if (!beach.bathingWaterCodes.length) {
        container.append(evidenceElement("p", translate("beachHistoryUnavailable")));
        return;
    }
    for (const code of beach.bathingWaterCodes) {
        const record = histories[code];
        if (!record) continue;
        const water = document.createElement("details");
        water.append(evidenceElement("summary", [record.name, code].filter(Boolean).join(" · ")));
        const grades = Object.entries(record.history).sort(([first], [second]) => Number(second) - Number(first));
        const list = document.createElement("dl");
        for (const [year, value] of grades) list.append(evidenceElement("dt", year),
            evidenceElement("dd", value || translate("beachAttributeUnknown")));
        water.append(list, evidenceElement("p", [record.source?.split("/").at(-1), record.page ?
            translate("beachEvidencePage") + " " + record.page : null].filter(Boolean).join(" · ")));
        container.append(water);
    }
}

function renderNationalEvidenceContent(container, beach, pack) {
    const evidence = pack.byBeachId[beach.id] ?? {};
    container.replaceChildren();
    renderNationalWaterHistory(container, beach, pack.waterHistory);
    evidenceList(container, "beachMappedFood", (evidence.food ?? []).map(item => item.name + " · " + item.metres + " m"), "beachNoMappedListings");
    evidenceList(container, "beachMappedSurf", (evidence.surf ?? []).map(item => item.name + " · " + item.metres + " m"), "beachNoMappedListings");

    const water = beach.waterEnvironment;
    const waterLabels = ["beachPhysicalEnvironment", "beachRegulatoryCategory", "beachTidalInfluence", "beachSalinity"];
    const waterValues = [water?.candidate, water?.officialCategory, water?.tidalInfluence, water?.salinity];
    const unknown = translate("beachAttributeUnknown");
    const environment = waterValues.map((value, i) => translate(waterLabels[i]) + " · " + (value || unknown) +
        (i === 0 && value && value !== "unknown" && water?.evidenceState !== "confirmed" ? " · " + translate("beachProvisionalEvidence") : ""));
    evidenceList(container, "beachHydrologyEvidence", environment);

    const fields = [...BEACH_FILTER_CONDITIONS, ...NATIONAL_EXTRA_CONDITIONS].filter(condition =>
        condition.field || RESOLVED_FILTER_FIELDS[condition.id]);
    const attributeRows = fields.flatMap(condition => {
        const field = condition.field ?? RESOLVED_FILTER_FIELDS[condition.id];
        const resolved = beach.resolvedAttributes[field];
        const rawEvidence = evidence.attributes?.[field];
        if (!resolved && !rawEvidence?.conflict) return [];
        const details = [beachFilterLabel(condition), translate(evidenceTypes[resolved?.state ?? "unknown"])];
        if (resolved?.awardYears?.length) details.push(resolved.awardYears.join(", "));
        if (rawEvidence?.conflict) details.push(translate("beachConflictingEvidence"));
        for (const item of rawEvidence?.evidence ?? []) {
            const rawValue = ["boolean", "number", "string"].includes(typeof item.value) ? String(item.value) : "";
            const description = [rawValue, item.scope, item.year, item.path].filter(Boolean).join(" / ");
            if (description && !details.includes(description)) details.push(description);
        }
        return [details.join(" · ")];
    });
    evidenceList(container, "beachEvidenceAttributes", attributeRows, "beachEvidenceMissing");
    evidenceList(container, "beachSurfaceEvidence", (evidence.surface?.evidence ?? []).map(item =>
        [item.value, item.status, item.scope].filter(Boolean).join(" · ")));
    const naturism = evidence.naturism;
    evidenceList(container, "beachAttributeNaturism", [
        ...(naturism?.designationEvidence ?? []).map(item => [item.value, item.year, item.scope].filter(Boolean).join(" · ")),
        ...(!naturism?.designationEvidence?.length && naturism?.visitorEvidence?.status ? [naturism.visitorEvidence.status] : [])
    ]);

    const references = new Map();
    const add = (url, name) => { if (typeof url === "string" && /^https?:\/\//i.test(url) && !references.has(url)) references.set(url, name); };
    const pointStatus = beach.representativePoint?.verificationStatus === "provisional-source-point"
        ? " · " + translate("beachProvisionalEvidence") : "";
    add(beach.representativePoint?.source, translate("beachPointEvidence") + pointStatus);
    if (REVIEWED_OFFSHORE_SECTIONS.has(beach.id)) add("https://ambiente.cascais.pt/pt/espacos/praias/praia-carcavelos", translate("chartOffshoreReference"));
    for (const url of Object.values(evidence.resolvedSources ?? {})) add(url, translate("beachEvidenceAttributes"));
    for (const urls of Object.values({...evidence.sources, ...beach.visitorDetails?.sources}))
        for (const url of urls) add(url, translate("beachEvidenceSource"));
    for (const url of evidence.seasonSources ?? []) add(url, translate("beachAttributeSeason"));
    for (const item of evidence.surface?.evidence ?? []) add(item.source, translate("beachSurfaceEvidence"));
    for (const item of naturism?.designationEvidence ?? []) add(item.source, translate("beachAttributeNaturism"));
    for (const url of naturism?.visitorSources ?? []) add(url, translate("beachAttributeNaturism"));
    if (evidence.food?.length) add(MAPPED_FOOD_SOURCE.url, translate("beachMappedFood"));
    if (evidence.surf?.length) add(MAPPED_SURF_SOURCE.url, translate("beachMappedSurf"));
    if (references.size) {
        container.append(evidenceElement("h5", translate("beachEvidenceSources")));
        const list = document.createElement("ul");
        for (const [url, label] of references) {
            const item = document.createElement("li");
            item.append(evidenceLink(url, label + " · " + new URL(url).hostname));
            list.append(item);
        }
        container.append(list);
    }
}

function renderNationalBeachEvidence(beach) {
    const disclosure = document.getElementById("nationalBeachEvidence");
    if (!disclosure) return;
    disclosure.hidden = !useNationalCataloguePreview || !beach;
    if (disclosure.hidden) return;
    disclosure.ontoggle = () => { if (disclosure.open) renderNationalBeachEvidence(findBeach(appState.selectedBeachId)); };
    if (!disclosure.open) return;
    const container = document.getElementById("nationalBeachEvidenceContent");
    const selection = beach.id;
    if (container.dataset.beach !== selection) {
        container.dataset.beach = selection;
        container.textContent = translate("beachEvidenceLoading");
    }
    loadNationalEvidence(beach.scope).then(pack => {
        if (appState.selectedBeachId === selection && disclosure.open) renderNationalEvidenceContent(container, beach, pack);
    }).catch(() => {
        if (appState.selectedBeachId === selection) container.textContent = translate("beachEvidenceUnavailable");
    });
}
