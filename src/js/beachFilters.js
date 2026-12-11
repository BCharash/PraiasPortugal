// Unknown evidence leaves that condition indifferent for the beach.
const beachFilterModes = new Map();
const WATER_FILTER_IDS = {coastal: "beachFilterCoastal", transitional: "beachFilterTransitional"};
const BEACH_FILTER_CONDITIONS = [
    {id: "beachFilterToilets", label: "beachAttributeToilets", read: facts => facts.apaFacilities?.toilets},
    {id: "beachFilterShowers", label: "beachAttributeShowers", read: facts => facts.apaFacilities?.showers},
    {id: "beachFilterParking", label: "beachAttributeBeachParking", read: facts => facts.apaFacilities?.parking},
    {id: "beachFilterSupervision", label: "beachFilterSupervisionCondition",
        read: facts => facts.supervisionArea ? undefined : facts.seasonalSupervision},
    {id: WATER_FILTER_IDS.coastal, label: "beachAttributeWater", read: ({waterType}) => matchesWaterType(waterType, "coastal")},
    {id: WATER_FILTER_IDS.transitional, label: "beachAttributeWater", read: ({waterType}) => matchesWaterType(waterType, "transitional")},
    {id: "beachFilterBlueFlag", label: "beachAttributeBlueFlag", read: facts => facts.blueFlag}
];
const BEACH_FILTER_CHOICES = [
    ["include", "beachFilterInclude"],
    ["indifferent", "beachFilterIndifferent"],
    ["exclude", "beachFilterExclude"]
];

function matchesWaterType(type, expected) {
    // Including both categories allows either water type.
    const either = beachFilterModes.get(WATER_FILTER_IDS.coastal) === "include" &&
        beachFilterModes.get(WATER_FILTER_IDS.transitional) === "include";
    if (type === "coastal" || type === "transitional") return either || type === expected;
    if (either && type === "coastal-or-transitional") return true;
    return undefined;
}

function matchesBeachCondition(value, mode) {
    return mode === "indifferent" || value === undefined || value === (mode === "include");
}

function beachFilterConditions(beach) {
    const facts = beach.attributes ?? {};
    return BEACH_FILTER_CONDITIONS.map(({id, label, read}) => ({
        label, value: read(facts), mode: beachFilterModes.get(id) ?? "indifferent"
    }));
}

function matchesBeachAttributeFilters(beach) {
    return beachFilterConditions(beach).every(({value, mode}) => matchesBeachCondition(value, mode));
}

function unknownBeachFilterConditions(beach) {
    return beachFilterConditions(beach).filter(({value, mode}) => value === undefined && mode !== "indifferent");
}

function beachFilterUnknownText(beach) {
    const labels = [...new Set(unknownBeachFilterConditions(beach).map(({label}) => translate(label)))];
    return labels.length ? `${translate("beachAttributeUnknown")} · ${labels.join(", ")}` : "";
}

function renderBeachFilterSummary() {
    const matching = beaches.filter(matchesBeachAttributeFilters);
    const uncertain = matching.filter(beach => unknownBeachFilterConditions(beach).length).length;
    const total = `${translate("beachFilterMatching")} (${matching.length}/${beaches.length})`;
    document.getElementById("beachFilterCount").textContent = uncertain
        ? `${total} · ${matching.length - uncertain} ${translate("beachFilterConfirmed")} · ${uncertain} ${translate("beachFilterUncertain")}`
        : total;
    const year = beaches.find(beach => beach.attributeYear)?.attributeYear;
    document.getElementById("beachFilterAwardYear").textContent = year ? ` (${year})` : "";
    document.getElementById("beachFiltersActive").hidden =
        [...beachFilterModes.values()].every(mode => mode === "indifferent");
}

function initializeBeachAttributeFilters() {
    const changeListeners = new Set();

    function applyFilters() {
        renderBeachFilterSummary();
        renderBeachSearchResults();
        renderNearbyResults();
        renderBeachMapMarkers();
        for (const listener of changeListeners) listener();
    }

    const radios = new Map();
    for (const {id} of BEACH_FILTER_CONDITIONS) {
        const group = new Map();
        radios.set(id, group);
        const choices = document.createElement("div");
        choices.className = "beach-filter-choices";
        for (const [mode, key] of BEACH_FILTER_CHOICES) {
            const label = document.createElement("label");
            const radio = document.createElement("input");
            radio.type = "radio";
            radio.name = id;
            radio.value = mode;
            radio.checked = mode === "indifferent";
            group.set(mode, radio);
            radio.addEventListener("change", () => {
                if (!radio.checked) return;
                if (mode === "indifferent") beachFilterModes.delete(id);
                else beachFilterModes.set(id, mode);
                applyFilters();
            });
            const text = document.createElement("span");
            text.dataset.i18n = key;
            text.textContent = translate(key);
            label.append(radio, text);
            choices.appendChild(label);
        }
        const fieldset = document.getElementById(id);
        fieldset.insertBefore(choices, fieldset.children[1] ?? null);
    }
    function applyProfile({waterType: savedWaterType, modes = {}}) {
        const oldWaterFilter = WATER_FILTER_IDS[savedWaterType === "transitional" ? "transitional" : "coastal"];
        beachFilterModes.clear();
        for (const [id, group] of radios) {
            const savedMode = modes[id] ?? (id === oldWaterFilter ? modes.beachFilterWater : undefined);
            const mode = group.has(savedMode) ? savedMode : "indifferent";
            for (const [choice, radio] of group) radio.checked = choice === mode;
            if (mode !== "indifferent") beachFilterModes.set(id, mode);
        }
        applyFilters();
    }

    document.getElementById("resetBeachFilters").addEventListener("click", () => applyProfile({}));
    renderBeachFilterSummary();
    return {
        applyProfile,
        onChange: listener => changeListeners.add(listener),
        readProfile: () => ({
            modes: Object.fromEntries(BEACH_FILTER_CONDITIONS
                .filter(({id}) => beachFilterModes.has(id))
                .map(({id}) => [id, beachFilterModes.get(id)]))
        })
    };
}
