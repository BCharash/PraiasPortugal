// Unknown evidence leaves that condition indifferent for the beach.
const beachFilterModes = new Map();
const WATER_FILTER_IDS = {coastal: "beachFilterCoastal", transitional: "beachFilterTransitional"};
const QUALITY_FILTER_IDS = {
    excellent: "beachFilterQualityExcellent",
    good: "beachFilterQualityGood",
    sufficient: "beachFilterQualitySufficient",
    poor: "beachFilterQualityPoor"
};
const BEACH_FILTER_CONDITIONS = [
    {id: "beachFilterToilets", label: "beachAttributeToilets",
        read: facts => facts.apaFacilities?.toilets},
    {id: "beachFilterShowers", label: "beachAttributeShowers",
        read: facts => facts.apaFacilities?.showers},
    {id: "beachFilterParking", label: "beachAttributeBeachParking",
        read: facts => facts.parking || facts.apaFacilities?.parking},
    {id: "beachFilterAccessibleParking", label: "beachAttributeAccessibleParking",
        read: facts => facts.accessibleParking},
    {id: "beachFilterFirstAid", label: "beachAttributeFirstAid",
        read: facts => facts.apaFacilities?.firstAid},
    {id: "beachFilterBeachSupport", label: "beachAttributeBeachSupport",
        read: facts => facts.apaFacilities?.beachSupport},
    {id: "beachFilterBathingSupport", label: "beachAttributeBathingSupport",
        read: facts => facts.apaFacilities?.bathingSupport},
    {id: "beachFilterAccessibleBeach", label: "beachAttributeBeachAccessibility",
        read: (facts, visitor) => visitor.accessibility?.beachAccessibility || facts.apaFacilities?.beachAccessibility},
    {id: "beachFilterAmphibiousChair", label: "beachAttributeAmphibiousChair",
        read: (facts, visitor) => visitor.accessibility?.amphibiousChair || facts.apaFacilities?.amphibiousChair},
    {id: "beachFilterPublishedSeason", label: "beachFilterPublishedSeason",
        read: facts => facts.season?.length ? true : undefined},
    {id: "beachFilterSupervision", label: "beachFilterSupervisionCondition",
        read: facts => facts.supervisionArea ? undefined : facts.seasonalSupervision},
    {id: WATER_FILTER_IDS.coastal, label: "beachAttributeWater",
        read: facts => matchesWaterType(facts.waterType, "coastal")},
    {id: WATER_FILTER_IDS.transitional, label: "beachAttributeWater",
        read: facts => matchesWaterType(facts.waterType, "transitional")},
    {id: "beachFilterBlueFlag", label: "beachAttributeBlueFlag",
        read: facts => facts.blueFlag},
    {id: QUALITY_FILTER_IDS.excellent, label: "beachFilterQualityExcellent",
        read: facts => matchesAnnualQuality(facts.annualWaterQuality, "excellent")},
    {id: QUALITY_FILTER_IDS.good, label: "beachFilterQualityGood",
        read: facts => matchesAnnualQuality(facts.annualWaterQuality, "good")},
    {id: QUALITY_FILTER_IDS.sufficient, label: "beachFilterQualitySufficient",
        read: facts => matchesAnnualQuality(facts.annualWaterQuality, "sufficient")},
    {id: QUALITY_FILTER_IDS.poor, label: "beachFilterQualityPoor",
        read: facts => matchesAnnualQuality(facts.annualWaterQuality, "poor")},
    {id: "beachFilterFood", label: "beachAttributeFood",
        read: (_facts, visitor) => visitor.food?.length ? true : undefined},
    {id: "beachFilterRestaurant", label: "beachFoodRestaurant",
        read: (_facts, visitor) => hasFood(visitor, venue => venue.type === "restaurant")},
    {id: "beachFilterYearRoundRestaurant", label: "beachFilterYearRoundRestaurant",
        read: (_facts, visitor) => hasFood(visitor, venue => venue.type === "restaurant" && venue.season === "yearRound")},
    {id: "beachFilterWinterRestaurant", label: "beachFilterWinterRestaurant",
        read: (_facts, visitor) => hasFood(visitor, venue => venue.type === "restaurant" && ["yearRound", "winterService"].includes(venue.season))},
    {id: "beachFilterSeasonalRestaurant", label: "beachFilterSeasonalRestaurant",
        read: (_facts, visitor) => hasFood(visitor, venue => venue.type === "restaurant" && venue.season === "seasonal")},
    {id: "beachFilterCafe", label: "beachFoodCafe",
        read: (_facts, visitor) => hasFood(visitor, venue => venue.type === "cafe")},
    {id: "beachFilterSnackBar", label: "beachFoodSnackBar",
        read: (_facts, visitor) => hasFood(visitor, venue => venue.type === "snackBar")},
    {id: "beachFilterKiosk", label: "beachFoodKiosk",
        read: (_facts, visitor) => hasFood(visitor, venue => venue.type === "kiosk")},
    {id: "beachFilterBeachsideFood", label: "beachFilterBeachsideFood",
        read: (_facts, visitor) => hasFood(visitor, venue => venue.location === "beachside")},
    {id: "beachFilterNearbyFood", label: "beachFilterNearbyFood",
        read: (_facts, visitor) => hasFood(visitor, venue => venue.location === "nearby")},
    {id: "beachFilterSeasonalFood", label: "beachFilterSeasonalFood",
        read: (_facts, visitor) => hasFood(visitor, venue => venue.season === "seasonal")},
    {id: "beachFilterSurfSchool", label: "beachAttributeSurfSchools",
        read: (_facts, visitor) => visitor.surfSchools?.length ? true : undefined},
    {id: "beachFilterOfficialNaturism", label: "beachFilterOfficialNaturism",
        read: (_facts, visitor) => hasNaturism(visitor, "official")},
    {id: "beachFilterCustomaryNaturism", label: "beachFilterCustomaryNaturism",
        read: (_facts, visitor) => hasNaturism(visitor, "customary")},
    {id: "beachFilterNearbyNaturism", label: "beachNaturismOfficialNearby",
        read: (_facts, visitor) => hasNaturism(visitor, "officialNearby")}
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

function matchesAnnualQuality(quality, expected) {
    if (!Object.hasOwn(QUALITY_FILTER_IDS, quality)) return undefined;
    if (beachFilterModes.get(QUALITY_FILTER_IDS[expected]) === "include") {
        return beachFilterModes.get(QUALITY_FILTER_IDS[quality]) === "include";
    }
    return quality === expected;
}

function hasFood(visitor, predicate) {
    return visitor.food?.some(predicate) ? true : undefined;
}

function hasNaturism(visitor, status) {
    return visitor.naturism?.status === status ? true : undefined;
}

function beachFilterConditions(beach) {
    const facts = beach.attributes ?? {};
    const visitor = beach.visitorDetails ?? {};
    return BEACH_FILTER_CONDITIONS.map(({id, label, read}) => ({
        label, value: read(facts, visitor), mode: beachFilterModes.get(id) ?? "indifferent"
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
    const active = beachFilterModes.size > 0;
    let confirmed = 0;
    let uncertain = 0;
    if (active) {
        for (const beach of beaches) {
            const conditions = beachFilterConditions(beach);
            if (!conditions.every(({value, mode}) => matchesBeachCondition(value, mode))) continue;
            if (conditions.some(({value, mode}) => value === undefined && mode !== "indifferent")) uncertain++;
            else confirmed++;
        }
    } else {
        confirmed = beaches.length;
    }
    const shown = confirmed + uncertain;
    const total = `${translate("beachFilterMatching")} (${shown}/${beaches.length})`;
    document.getElementById("beachFilterCount").textContent = active
        ? `${total} · ${confirmed} ${translate("beachFilterConfirmed")} · ${uncertain} ${translate("beachFilterUncertain")} · ${beaches.length - shown} ${translate("beachFilterRemoved")}`
        : total;
    const year = beaches.find(beach => beach.attributeYear)?.attributeYear;
    document.getElementById("beachFilterAwardYear").textContent = year ? ` (${year})` : "";
    document.getElementById("beachFiltersActive").hidden = !active;
}

function initializeBeachAttributeFilters() {
    const changeListeners = new Set();

    function applyFilters() {
        renderBeachFilterSummary();
        renderNearbyResults();
        renderBeachMapMarkers();
        for (const listener of changeListeners) listener();
    }

    const radios = new Map();
    for (const {id, read} of BEACH_FILTER_CONDITIONS) {
        const fieldset = document.getElementById(id);
        const hasConfirmedBeach = beaches.some(beach => read(beach.attributes ?? {}, beach.visitorDetails ?? {}) === true);
        fieldset.hidden = !hasConfirmedBeach;
        if (!hasConfirmedBeach) continue;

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
