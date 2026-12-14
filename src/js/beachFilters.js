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
    {id: "beachFilterRestaurant", label: "beachFoodRestaurant",
        read: (_facts, visitor) => hasFood(visitor, venue => venue.type === "restaurant")},
    {id: "beachFilterYearRoundRestaurant", label: "beachFilterYearRoundRestaurant",
        read: (_facts, visitor) => hasFood(visitor, venue => venue.type === "restaurant" && venue.season === "yearRound")},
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
    {id: "beachFilterSurfSchool", label: "beachAttributeSurfSchools",
        read: (_facts, visitor) => visitor.surfSchools?.length ? true : undefined},
    {id: "beachFilterNaturism", label: "beachFilterNaturism",
        read: (_facts, visitor) => ["official", "customary", "officialNearby"].includes(visitor.naturism?.status) ? true : undefined}
];
const BEACH_FILTER_CHOICES = [
    ["include", "beachFilterInclude"],
    ["indifferent", "beachFilterIndifferent"],
    ["exclude", "beachFilterExclude"]
];
const BEACH_FILTER_BY_ID = new Map(BEACH_FILTER_CONDITIONS.map(condition => [condition.id, condition]));
const RESOLVED_FILTER_FIELDS = {
    beachFilterToilets: "toilets", beachFilterShowers: "showers", beachFilterParking: "parking",
    beachFilterAccessibleParking: "accessibleParking", beachFilterFirstAid: "firstAid",
    beachFilterBeachSupport: "beachSupport", beachFilterBathingSupport: "bathingSupport",
    beachFilterAccessibleBeach: "beachAccessibility", beachFilterAmphibiousChair: "amphibiousChair",
    beachFilterSupervision: "seasonalSupervision", beachFilterBlueFlag: "blueFlag",
    beachFilterRestaurant: "restaurant"
};
const RESOLVED_FILTER_VALUES = {present: true, absent: false, notApplicable: false};

function readBeachFilterCondition({id, read}, beach) {
    if (beach.resolvedAttributes) {
        const field = RESOLVED_FILTER_FIELDS[id];
        if (field) {
            const value = beach.resolvedAttributes[field];
            if (field === "blueFlag" && !value?.awardYears?.includes(beach.attributeYear)) return undefined;
            return RESOLVED_FILTER_VALUES[value?.state];
        }
        if (id === WATER_FILTER_IDS.coastal || id === WATER_FILTER_IDS.transitional) {
            const category = beach.waterEnvironment?.officialCategory;
            return category === "inland" ? false : read({waterType: category});
        }
    }
    return read(beach.attributes ?? {}, beach.visitorDetails ?? {});
}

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

function matchesBeachAttributeFilters(beach) {
    for (const [id, mode] of beachFilterModes) {
        const condition = BEACH_FILTER_BY_ID.get(id);
        if (condition && !matchesBeachCondition(readBeachFilterCondition(condition, beach), mode)) return false;
    }
    return true;
}

function unknownBeachFilterConditions(beach) {
    const unknown = [];
    for (const id of beachFilterModes.keys()) {
        const condition = BEACH_FILTER_BY_ID.get(id);
        if (condition && readBeachFilterCondition(condition, beach) === undefined) unknown.push(condition);
    }
    return unknown;
}

function beachFilterUnknownText(beach) {
    const labels = [...new Set(unknownBeachFilterConditions(beach).map(({label}) => translate(label)))];
    return labels.length ? `${translate("beachAttributeUnknown")} · ${labels.join(", ")}` : "";
}

function beachDiscoveryEvidenceText(beach) {
    const environment = beachWaterEnvironment ? beachWaterEnvironmentText(beach) : "";
    return [environment, beachFilterUnknownText(beach)].filter(Boolean).join(" · ");
}

function renderBeachFilterSummary() {
    const coverage = document.getElementById("beachWaterEnvironmentStatus");
    if (coverage) {
        const specificEnvironment = beachWaterEnvironment && beachWaterEnvironment !== "unclassified";
        const noMatches = useNationalCataloguePreview && !beaches.some(matchesBeachDiscovery);
        coverage.hidden = !specificEnvironment && !noMatches;
        coverage.textContent = noMatches ? translate("noBeachMatches")
            : specificEnvironment ? translate("beachEnvironmentUnknownIncluded") : "";
    }
    const scopedBeaches = beaches.filter(matchesBeachCatalogueScope);
    const active = beachFilterModes.size > 0;
    let confirmed = 0;
    let uncertain = 0;
    if (active) {
        for (const beach of scopedBeaches) {
            if (!matchesBeachAttributeFilters(beach)) continue;
            if (unknownBeachFilterConditions(beach).length) uncertain++;
            else confirmed++;
        }
    } else {
        confirmed = scopedBeaches.length;
    }
    const shown = confirmed + uncertain;
    const total = `${translate("beachFilterMatching")} (${shown}/${scopedBeaches.length})`;
    document.getElementById("beachFilterCount").textContent = active
        ? `${total} · ${confirmed} ${translate("beachFilterConfirmed")} · ${uncertain} ${translate("beachFilterUncertain")} · ${scopedBeaches.length - shown} ${translate("beachFilterRemoved")}`
        : total;
    const year = beaches.find(beach => beach.attributeYear)?.attributeYear;
    document.getElementById("beachFilterAwardYear").textContent = year ? ` (${year})` : "";
    document.getElementById("beachFiltersActive").hidden = !active;
}

function initializeBeachAttributeFilters() {
    const changeListeners = new Set();

    function applyFilters() {
        if (useNationalCataloguePreview) refreshBeachBrowse();
        renderBeachFilterSummary();
        renderNearbyResults();
        renderBeachMapMarkers();
        for (const listener of changeListeners) listener();
    }

    const radios = new Map();
    for (const condition of BEACH_FILTER_CONDITIONS) {
        const {id} = condition;
        const fieldset = document.getElementById(id);
        const hasConfirmedBeach = beaches.some(beach => readBeachFilterCondition(condition, beach) === true);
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
        const oldNaturismModes = new Set([modes.beachFilterOfficialNaturism, modes.beachFilterCustomaryNaturism,
            modes.beachFilterNearbyNaturism].filter(mode => mode === "include" || mode === "exclude"));
        const legacyModes = {[oldWaterFilter]: modes.beachFilterWater};
        if (oldNaturismModes.size === 1) legacyModes.beachFilterNaturism = oldNaturismModes.values().next().value;
        beachFilterModes.clear();
        for (const [id, group] of radios) {
            const savedMode = modes[id] ?? legacyModes[id];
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
