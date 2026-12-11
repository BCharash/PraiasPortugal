// Unknown evidence leaves that condition indifferent for the beach.
let beachFilterWaterType = "coastal";
let beachFilterVisitDate = "";
const beachFilterModes = new Map();
const BEACH_FILTER_CONDITIONS = [
    {id: "beachFilterToilets", label: "beachAttributeToilets", read: facts => facts.apaFacilities?.toilets},
    {id: "beachFilterShowers", label: "beachAttributeShowers", read: facts => facts.apaFacilities?.showers},
    {id: "beachFilterParking", label: "beachAttributeBeachParking", read: facts => facts.apaFacilities?.parking},
    {id: "beachFilterSeason", label: "beachFilterSeasonCondition", read: (facts, beach) => {
        if (!facts.season || !beachFilterVisitDate.startsWith(`${beach.attributeYear}-`)) return undefined;
        const [start, end] = facts.season;
        return start <= beachFilterVisitDate && beachFilterVisitDate <= end;
    }},
    {id: "beachFilterSupervision", label: "beachFilterSupervisionCondition",
        read: facts => facts.supervisionArea ? undefined : facts.seasonalSupervision},
    {id: "beachFilterWater", label: "beachAttributeWater", read: ({waterType}) =>
        waterType === "coastal" || waterType === "transitional" ? waterType === beachFilterWaterType : undefined},
    {id: "beachFilterBlueFlag", label: "beachAttributeBlueFlag", read: facts => facts.blueFlag}
];
const BEACH_FILTER_CHOICES = [
    ["include", "beachFilterInclude"],
    ["indifferent", "beachFilterIndifferent"],
    ["exclude", "beachFilterExclude"]
];

function matchesBeachCondition(value, mode) {
    return mode === "indifferent" || value === undefined || value === (mode === "include");
}

function beachFilterConditions(beach) {
    const facts = beach.attributes ?? {};
    return BEACH_FILTER_CONDITIONS.map(({id, label, read}) => ({
        label, value: read(facts, beach), mode: beachFilterModes.get(id) ?? "indifferent"
    }));
}

function matchesBeachAttributeFilters(beach) {
    return beachFilterConditions(beach).every(({value, mode}) => matchesBeachCondition(value, mode));
}

function unknownBeachFilterConditions(beach) {
    return beachFilterConditions(beach).filter(({value, mode}) => value === undefined && mode !== "indifferent");
}

function beachFilterUnknownText(beach) {
    const labels = unknownBeachFilterConditions(beach).map(({label}) => translate(label));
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
    const seasonYear = document.getElementById("beachFilterSeasonYear");
    const outsideYear = year && beachFilterVisitDate && !beachFilterVisitDate.startsWith(`${year}-`);
    seasonYear.hidden = !outsideYear;
    seasonYear.textContent = outsideYear ? `${translate("beachFilterAvailableSeasonYear")} ${year}` : "";
    document.getElementById("beachFiltersActive").hidden =
        [...beachFilterModes.values()].every(mode => mode === "indifferent");
}

function initializeBeachAttributeFilters() {
    const waterType = document.getElementById("beachFilterWaterType");
    const visitDate = document.getElementById("beachFilterVisitDate");
    function applyFilters() {
        renderBeachFilterSummary();
        renderBeachSearchResults();
        renderNearbyResults();
        renderBeachMapMarkers();
    }

    const defaultRadios = [];
    const activeSeasonRadios = [];
    let defaultSeasonRadio;
    for (const {id} of BEACH_FILTER_CONDITIONS) {
        const choices = document.createElement("div");
        choices.className = "beach-filter-choices";
        for (const [mode, key] of BEACH_FILTER_CHOICES) {
            const label = document.createElement("label");
            const radio = document.createElement("input");
            radio.type = "radio";
            radio.name = id;
            radio.value = mode;
            radio.checked = mode === "indifferent";
            if (radio.checked) defaultRadios.push(radio);
            if (id === "beachFilterSeason") {
                if (radio.checked) defaultSeasonRadio = radio;
                else activeSeasonRadios.push(radio);
            }
            radio.addEventListener("change", () => {
                if (!radio.checked) return;
                beachFilterModes.set(id, mode);
                applyFilters();
            });
            const text = document.createElement("span");
            text.dataset.i18n = key;
            text.textContent = translate(key);
            label.append(radio, text);
            choices.appendChild(label);
        }
        document.getElementById(id).appendChild(choices);
    }
    waterType.addEventListener("change", () => {
        beachFilterWaterType = waterType.value;
        applyFilters();
    });
    function updateSeasonControls() {
        beachFilterVisitDate = visitDate.value;
        for (const radio of activeSeasonRadios) radio.disabled = !beachFilterVisitDate;
        if (!beachFilterVisitDate) {
            defaultSeasonRadio.checked = true;
            beachFilterModes.delete("beachFilterSeason");
        }
    }

    visitDate.addEventListener("change", () => {
        updateSeasonControls();
        applyFilters();
    });
    document.getElementById("resetBeachFilters").addEventListener("click", () => {
        waterType.value = "coastal";
        beachFilterWaterType = waterType.value;
        for (const radio of defaultRadios) radio.checked = true;
        beachFilterModes.clear();
        visitDate.value = "";
        updateSeasonControls();
        applyFilters();
    });
    updateSeasonControls();
    renderBeachFilterSummary();
}
