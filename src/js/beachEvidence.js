// Detail packs are fetched only after opening the evidence disclosure.
const nationalEvidencePacks = new Map();
const CARCAVELOS_OFFSHORE_EVIDENCE_SECTIONS = new Set([
    "5490dad6-20e3-5811-afe7-4d10fa1ea0ad",
    "c4efd814-9b0a-5a0f-b6f1-139846dab91d"
]);
const EVIDENCE_SCOPES = new Set(["mainland", "mainland-inland", "azores", "madeira"]);
const evidenceTypes = {
    present: "beachAttributeYes", absent: "beachAttributeNo",
    unknown: "beachAttributeUnknown", notApplicable: "beachEvidenceNotApplicable"
};

function loadNationalEvidence(scope) {
    if (!EVIDENCE_SCOPES.has(scope)) return Promise.reject(new Error("Unsupported catalogue scope"));
    if (!nationalEvidencePacks.has(scope)) {
        const request = fetchNationalCatalogueAsset("details/" + scope + ".json").then(data => {
            if (data.version !== "0.98" || data.scope !== scope || !data.byBeachId)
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

function renderNationalEvidenceContent(container, beach, pack, listingSources = []) {
    const evidence = pack.byBeachId[beach.id] ?? {};
    container.replaceChildren();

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
    const point = beach.representativePoint;
    if (point?.verificationStatus === "manually-verified") {
        container.append(evidenceElement("p", translate("beachVerifiedPointEvidence")));
        add(point.originalSourcePoint?.source, translate("beachOriginalPointEvidence"));
    } else {
        add(point?.source, translate("beachPointEvidence") + pointStatus);
    }
    if (CARCAVELOS_OFFSHORE_EVIDENCE_SECTIONS.has(beach.id)) add("https://ambiente.cascais.pt/pt/espacos/praias/praia-carcavelos", translate("chartOffshoreReference"));
    for (const url of Object.values(evidence.resolvedSources ?? {})) add(url, translate("beachEvidenceAttributes"));
    const {quality, ...attributeSources} = evidence.sources ?? {};
    for (const urls of Object.values({...attributeSources, ...beach.visitorDetails?.sources}))
        for (const url of urls) add(url, translate("beachEvidenceSource"));
    for (const url of evidence.seasonSources ?? []) add(url, translate("beachAttributeSeason"));
    for (const item of evidence.surface?.evidence ?? []) add(item.source, translate("beachSurfaceEvidence"));
    for (const item of naturism?.designationEvidence ?? []) add(item.source, translate("beachAttributeNaturism"));
    for (const url of naturism?.visitorSources ?? []) add(url, translate("beachAttributeNaturism"));
    for (const [url, label] of listingSources) add(url, label);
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
    Promise.all([
        loadNationalEvidence(beach.scope),
        loadVisitorListingSources(beach).catch(() => [])
    ]).then(([pack, listingSources]) => {
        if (appState.selectedBeachId === selection && disclosure.open) {
            renderNationalEvidenceContent(container, beach, pack, listingSources);
        }
    }).catch(() => {
        if (appState.selectedBeachId === selection) container.textContent = translate("beachEvidenceUnavailable");
    });
}
