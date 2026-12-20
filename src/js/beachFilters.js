let confirmedOnly = false;
const beachFilterModes = new Map();
const QUALITY_FILTER_IDS = {
    excellent: "beachFilterQualityExcellent",
    good: "beachFilterQualityGood",
    sufficient: "beachFilterQualitySufficient",
    poor: "beachFilterQualityPoor"
};

// Group keys are translation keys. Each entry defines its UI and evidence sources.
// A national field takes precedence over the fallback reader, even when unknown.
function nationalField(field) {
    const id = "beachResolved-" + field;
    return {id, label: id, field, nationalOnly: true};
}

function isEstuary(type) {
    if (type === "transitional") return true;
    if (type === "coastal" || type === "inland") return false;
    return undefined;
}

function qualityFilter(grade) {
    const id = QUALITY_FILTER_IDS[grade];
    return {
        id, label: id,
        read: facts => matchesAnnualQuality(facts.annualWaterQuality, grade),
        readNational: beach => beach.waterQuality
            ? matchesNationalWaterQuality(beach.waterQuality.grades, grade)
            : matchesAnnualQuality(beach.attributes?.annualWaterQuality, grade)
    };
}

const BEACH_FILTER_GROUPS = {
    beachFilterBathingSeason: [
        {id: "beachFilterPublishedSeason", label: "beachFilterPublishedSeason",
            read: facts => facts.season?.length ? true : undefined},
        {id: "beachFilterSupervision", label: "beachFilterSupervisionCondition", field: "seasonalSupervision",
            read: facts => facts.supervisionArea ? undefined : facts.seasonalSupervision}
    ],
    beachFilterAwards: [
        {id: "beachFilterBlueFlag", label: "beachAttributeBlueFlag", field: "blueFlag", showYear: true,
            read: facts => facts.blueFlag},
        nationalField("goldQuality"),
        nationalField("zeroPollution"),
        nationalField("accessibleBeachAward")
    ],
    beachFilterWaterQuality: [
        {id: "beachFilterTransitional", label: "beachFilterTransitional", unknownLabel: "beachAttributeWater",
            read: facts => isEstuary(facts.waterType),
            readNational: beach => isEstuary(beach.waterEnvironment?.officialCategory)},
        ...Object.keys(QUALITY_FILTER_IDS).map(qualityFilter)
    ],
    beachFilterFacilities: [
        {id: "beachFilterToilets", label: "beachAttributeToilets", field: "toilets",
            read: facts => facts.apaFacilities?.toilets},
        {id: "beachFilterShowers", label: "beachAttributeShowers", field: "showers",
            read: facts => facts.apaFacilities?.showers},
        {id: "beachFilterParking", label: "beachAttributeBeachParking", field: "parking",
            read: facts => facts.parking ?? facts.apaFacilities?.parking},
        {id: "beachFilterAccessibleParking", label: "beachAttributeAccessibleParking", field: "accessibleParking",
            read: facts => facts.accessibleParking},
        {id: "beachFilterFirstAid", label: "beachAttributeFirstAid", field: "firstAid",
            read: facts => facts.apaFacilities?.firstAid},
        {id: "beachFilterBeachSupport", label: "beachAttributeBeachSupport", field: "beachSupport",
            read: facts => facts.apaFacilities?.beachSupport},
        {id: "beachFilterBathingSupport", label: "beachAttributeBathingSupport", field: "bathingSupport",
            read: facts => facts.apaFacilities?.bathingSupport},
        {id: "beachFilterAccessibleBeach", label: "beachAttributeBeachAccessibility", field: "beachAccessibility",
            read: (facts, visitor) => visitor.accessibility?.beachAccessibility ?? facts.apaFacilities?.beachAccessibility},
        {id: "beachFilterAmphibiousChair", label: "beachAttributeAmphibiousChair", field: "amphibiousChair",
            read: (facts, visitor) => visitor.accessibility?.amphibiousChair ?? facts.apaFacilities?.amphibiousChair},
        nationalField("accessibleAccess"),
        nationalField("accessibleRamp"),
        nationalField("accessibleToilets"),
        nationalField("changingRooms")
    ],
    beachAttributeFood: [
        {id: "beachFilterRestaurant", label: "beachFoodRestaurant", field: "restaurant",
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
        nationalField("bar"),
        nationalField("barbecue")
    ],
    beachFilterActivitiesAndNaturism: [
        {id: "beachFilterSurfSchool", label: "beachAttributeSurfSchools",
            read: (_facts, visitor) => visitor.surfSchools?.length ? true : undefined},
        nationalField("grassArea"),
        nationalField("picnicArea"),
        nationalField("playground"),
        nationalField("waterSports"),
        nationalField("outdoorSportsArea"),
        nationalField("tables")
    ],
    beachFilterNaturismGroup: [
        {id: "beachFilterNaturism", label: "beachFilterNaturism",
            read: (_facts, visitor) => ["official", "customary", "officialNearby"].includes(visitor.naturism?.status) ? true : undefined},
        {id: "beachNaturismOfficial", label: "beachNaturismOfficial", nationalOnly: true,
            read: (_facts, visitor) => visitor.naturism?.status === "official" ? true : undefined},
        {id: "beachNaturismCustomary", label: "beachNaturismCustomary", nationalOnly: true,
            read: (_facts, visitor) => visitor.naturism?.status === "customary" ? true : undefined}
    ]
};
const BEACH_FILTER_CONDITIONS = Object.values(BEACH_FILTER_GROUPS).flat();
const BEACH_FILTER_BY_ID = new Map(BEACH_FILTER_CONDITIONS.map(condition => [condition.id, condition]));
const RESOLVED_BEACH_FILTERS = BEACH_FILTER_CONDITIONS.filter(condition => condition.field);
const BEACH_FILTER_CHOICES = [
    ["include", "beachFilterInclude"],
    ["indifferent", "beachFilterIndifferent"],
    ["exclude", "beachFilterExclude"]
];
const RESOLVED_FILTER_VALUES = {present: true, absent: false, notApplicable: false};

function readBeachFilterCondition({read, readNational, field}, beach) {
    if (beach.resolvedAttributes) {
        if (field) {
            const value = beach.resolvedAttributes[field];
            if (value?.awardYears && !value.awardYears.includes(beach.attributeYear)) return undefined;
            return RESOLVED_FILTER_VALUES[value?.state];
        }
        if (readNational) return readNational(beach);
    }
    return read?.(beach.attributes ?? {}, beach.visitorDetails ?? {});
}

function matchesBeachCondition(value, mode) {
    return mode === "indifferent" || (value === undefined && !confirmedOnly) || value === (mode === "include");
}

function matchesNationalWaterQuality(grades, grade) {
    if (!Array.isArray(grades) || !grades.length) return undefined;
    if (grades.includes(grade)) return true;
    return grades.some(value => !Object.hasOwn(QUALITY_FILTER_IDS, value)) ? undefined : false;
}

function matchesAnnualQuality(quality, expected) {
    if (!Object.hasOwn(QUALITY_FILTER_IDS, quality)) return undefined;
    return quality === expected;
}

function hasFood(visitor, predicate) {
    return visitor.food?.some(predicate) ? true : undefined;
}

// Display categories are independent of these inclusion-only logical groups.
const BEACH_FILTER_INCLUDE_GROUPS = {
    waterQuality: Object.values(QUALITY_FILTER_IDS),
    foodType: ["beachFilterRestaurant", "beachFilterCafe", "beachFilterSnackBar", "beachFilterKiosk", "beachResolved-bar"],
    foodLocation: ["beachFilterBeachsideFood", "beachFilterNearbyFood"],
    naturism: ["beachFilterNaturism", "beachNaturismOfficial", "beachNaturismCustomary"]
};
// These relationships concern the same beach record, never another section/venue.
// Facility edges remain disabled: discovery states omit the scope/year needed to
// reconcile independently sourced accessibility and general facility evidence.
const BEACH_FILTER_IMPLICATIONS = [
    {child:"beachFilterSupervision", parent:"beachFilterPublishedSeason", enabled:true},
    {child:"beachFilterAccessibleParking", parent:"beachFilterParking", enabled:false},
    {child:"beachResolved-accessibleToilets", parent:"beachFilterToilets", enabled:false},
    {child:"beachFilterYearRoundRestaurant", parent:"beachFilterRestaurant", enabled:true},
    {child:"beachNaturismOfficial", parent:"beachFilterNaturism", enabled:true},
    {child:"beachNaturismCustomary", parent:"beachFilterNaturism", enabled:true}
];

function validateBeachFilterRegistry(ids, groups, edges) {
    const known = new Set(ids), grouped = new Set();
    if (known.size !== ids.length) throw new Error("Duplicate beach filter ID");
    for (const members of Object.values(groups)) for (const id of members) {
        if (!known.has(id) || grouped.has(id)) throw new Error("Invalid beach filter group: " + id);
        grouped.add(id);
    }
    const parents = new Map(ids.map(id => [id, []]));
    for (const {child, parent} of edges) {
        if (!known.has(child) || !known.has(parent)) throw new Error("Invalid beach filter implication");
        parents.get(child).push(parent);
    }
    const visiting = new Set(), visited = new Set();
    function visit(id) {
        if (visiting.has(id)) throw new Error("Cyclic beach filter implications");
        if (visited.has(id)) return;
        visiting.add(id);
        parents.get(id).forEach(visit);
        visiting.delete(id);
        visited.add(id);
    }
    ids.forEach(visit);
}
validateBeachFilterRegistry(BEACH_FILTER_CONDITIONS.map(({id}) => id), BEACH_FILTER_INCLUDE_GROUPS, BEACH_FILTER_IMPLICATIONS);

function buildBeachFilterRequirements(modes, groups = BEACH_FILTER_INCLUDE_GROUPS, edges = BEACH_FILTER_IMPLICATIONS) {
    const included = [...modes].filter(([, mode]) => mode === "include").map(([id]) => id);
    const excluded = [...modes].filter(([, mode]) => mode === "exclude").map(([id]) => id);
    const grouped = new Set(Object.values(groups).flat());
    const requirements = excluded.map(id => ({id, ids:[id], exclude:true}));
    for (const [id, members] of Object.entries(groups)) {
        const selected = members.filter(member => included.includes(member));
        if (selected.length) requirements.push({id, ids:selected});
    }
    requirements.push(...included.filter(id => !grouped.has(id)).map(id => ({id, ids:[id]})));
    function incompatible(id, visited = new Set()) {
        if (excluded.includes(id)) return true;
        if (visited.has(id)) return false;
        visited.add(id);
        return edges.some(edge => edge.enabled && edge.child === id && incompatible(edge.parent, visited));
    }
    const contradictions = requirements.filter(req => !req.exclude && req.ids.every(id => incompatible(id))).map(req => req.id);
    return {requirements, contradictions};
}

// Pure evidence resolution. Find conflicting paths before deriving anything, so
// results cannot depend on traversal order or retain a tainted intermediate fact.
function resolveBeachFilterEvidence(raw, edges = BEACH_FILTER_IMPLICATIONS, blockedPremises = new Set(), initialConflicts = []) {
    const active = edges.filter(edge => edge.enabled).sort((a, b) =>
        a.child.localeCompare(b.child) || a.parent.localeCompare(b.parent));
    const conflicts = new Set(initialConflicts), diagnostics = [];
    function paths(id, path = [id]) {
        const result = [];
        for (const edge of active.filter(edge => edge.child === id)) {
            if (path.includes(edge.parent)) throw new Error("Cyclic beach filter implications");
            const next = [...path, edge.parent];
            result.push(next, ...paths(edge.parent, next));
        }
        return result;
    }
    for (const id of Object.keys(raw).sort()) {
        if (raw[id] !== true || blockedPremises.has(id) || initialConflicts.includes(id)) continue;
        for (const path of paths(id)) {
            const parent = path.at(-1);
            if (raw[parent] === false && !blockedPremises.has(parent) && !path.some(id => initialConflicts.includes(id))) {
                path.forEach(id => conflicts.add(id));
                diagnostics.push({type:"implication-conflict", path});
            }
        }
    }
    const values = {...raw}, provenance = {};
    for (const id of conflicts) values[id] = undefined;
    // Track independent supporting premises, retaining only nonconflicting paths.
    for (const [id, value] of Object.entries(values)) {
        if (value !== undefined) provenance[id] = [id];
    }
    let changed;
    do {
        changed = false;
        for (const {child, parent} of active) {
            if (conflicts.has(child) || conflicts.has(parent)) continue;
            for (const [source, target, premise] of [[child, parent, true], [parent, child, false]]) {
                if (values[source] !== premise || blockedPremises.has(source)) continue;
                if (values[target] === undefined) { values[target] = premise; changed = true; }
                if (values[target] !== premise || raw[target] !== undefined) continue;
                const support = [...new Set([...(provenance[target] ?? []), ...(provenance[source] ?? [])])].sort();
                if (support.join() !== (provenance[target] ?? []).join()) { provenance[target] = support; changed = true; }
            }
        }
    } while (changed);
    return {raw, values, provenance, conflicts:[...conflicts].sort(), diagnostics};
}

function evaluateBeachFilterEvidence(evidence, plan, strict = false) {
    const unresolved = [], unknownIds = new Set();
    let outcome = plan.contradictions.length ? false : true;
    for (const requirement of plan.requirements) {
        const values = requirement.ids.map(id => evidence.values[id]);
        const value = requirement.exclude ? (values[0] === undefined ? undefined : !values[0])
            : values.includes(true) ? true : values.includes(undefined) ? undefined : false;
        if (value === false) outcome = false;
        else if (value === undefined) {
            if (outcome !== false) outcome = undefined;
            unresolved.push(requirement.id);
            requirement.ids.filter(id => evidence.values[id] === undefined).forEach(id => unknownIds.add(id));
        }
    }
    return {...evidence, outcome, match:outcome === true || (outcome === undefined && !strict),
        certainty:outcome === true ? "confirmed" : outcome === false ? "excluded" : "uncertain",
        unresolved:outcome === undefined ? unresolved : [], unknownIds:outcome === undefined ? [...unknownIds] : [],
        contradictions:plan.contradictions};
}

function readBeachFilterEvidence(beach) {
    const raw = {}, blocked = new Set(), conflicts = [];
    for (const condition of BEACH_FILTER_CONDITIONS) {
        raw[condition.id] = readBeachFilterCondition(condition, beach);
        const resolved = condition.field && beach.resolvedAttributes?.[condition.field];
        if (resolved?.state === "notApplicable") blocked.add(condition.id);
        if (resolved?.conflict || resolved?.state === "conflict") conflicts.push(condition.id);
    }
    return resolveBeachFilterEvidence(raw, BEACH_FILTER_IMPLICATIONS, blocked, conflicts);
}

// A batch cache lives only for one UI refresh, avoiding stale catalogue evidence.
let beachFilterBatch = null;
function evaluateBeachAttributeFilters(beach, preparedPlan) {
    if (beachFilterBatch?.results.has(beach)) return beachFilterBatch.results.get(beach);
    const modes = new Map([...beachFilterModes].filter(([id]) => BEACH_FILTER_BY_ID.has(id)));
    const plan = beachFilterBatch?.plan ?? preparedPlan ?? buildBeachFilterRequirements(modes);
    const result = evaluateBeachFilterEvidence(readBeachFilterEvidence(beach), plan, confirmedOnly);
    beachFilterBatch?.results.set(beach, result);
    return result;
}

function matchesBeachAttributeFilters(beach) {
    return evaluateBeachAttributeFilters(beach).match;
}

function unknownBeachFilterConditions(beach) {
    return evaluateBeachAttributeFilters(beach).unknownIds.map(id => BEACH_FILTER_BY_ID.get(id));
}

function beachFilterUnknownText(beach) {
    const labels = [...new Set(unknownBeachFilterConditions(beach).map(({unknownLabel, label}) => translate(unknownLabel ?? label)))];
    return labels.length ? `${translate("beachAttributeUnknown")} · ${labels.join(", ")}` : "";
}

function renderBeachFilterSummary() {
    const plan = buildBeachFilterRequirements(beachFilterModes);
    const warning = document.getElementById("beachFilterContradiction");
    if (warning) warning.hidden = !plan.contradictions.length;
    const scopedBeaches = beaches.filter(matchesBeachCatalogueScope);
    const active = beachFilterModes.size > 0;
    let confirmed = 0;
    let uncertain = 0;
    const results = active ? new Map(scopedBeaches.map(beach => [beach, evaluateBeachAttributeFilters(beach, plan)])) : null;
    const matching = active ? scopedBeaches.filter(beach => results.get(beach).match) : scopedBeaches;
    const physical = beach => !useNationalCataloguePreview || beach.identityRole !== "parent";
    const physicalTotal = scopedBeaches.filter(physical).length;
    const ids = useNationalCataloguePreview ? new Set(matching.map(beach => beach.id)) : null;
    const parentOnly = useNationalCataloguePreview ? matching.filter(beach =>
        beach.identityRole === "parent" && !beach.sectionBeachIds.some(id => ids.has(id))).length : 0;
    if (active) {
        for (const beach of matching) {
            if (!physical(beach)) continue;
            if (results.get(beach).certainty === "uncertain") uncertain++;
            else confirmed++;
        }
    } else {
        confirmed = physicalTotal;
    }
    const shown = confirmed + uncertain;
    const countLabel = useNationalCataloguePreview ? "beachFilterPhysicalMatching" : "beachFilterMatching";
    const total = `${translate(countLabel)} (${shown}/${physicalTotal})`;
    document.getElementById("beachFilterCount").textContent = active
        ? `${total} · ${confirmed} ${translate("beachFilterConfirmed")} · ${uncertain} ${translate("beachFilterUncertain")} · ${physicalTotal - shown} ${translate("beachFilterRemoved")}`
        : total;
    if (parentOnly) document.getElementById("beachFilterCount").textContent += " · " + parentOnly + " " + translate("beachFilterParentOnly");
    const year = beaches.find(beach => beach.attributeYear)?.attributeYear;
    const awardYear = document.getElementById("beachFilterAwardYear");
    if (awardYear) awardYear.textContent = year ? ` (${year})` : "";
    document.getElementById("beachFilterNumber").textContent = active ? `(${beachFilterModes.size})` : "";
    document.getElementById("beachFiltersActive").hidden = !active;
}

function initializeBeachAttributeFilters() {
    const resetListeners = new Set();
    const changeListeners = new Set();

    function applyFilters() {
        beachFilterBatch = {plan:buildBeachFilterRequirements(beachFilterModes), results:new Map()};
        try {
            renderBeachFilterSummary();
            renderNearbyResults();
            renderBeachMapMarkers();
            for (const listener of changeListeners) listener();
        } finally { beachFilterBatch = null; }
    }

    const radios = new Map();
    const container = document.getElementById("beachFilterGroups");
    container.replaceChildren();
    for (const [heading, conditions] of Object.entries(BEACH_FILTER_GROUPS)) {
        const grid = document.createElement("div");
        grid.className = "beach-filter-controls";
        for (const condition of conditions) {
            if (condition.nationalOnly && !useNationalCataloguePreview) continue;
            if (!(useNationalCataloguePreview && condition.field) &&
                !beaches.some(beach => readBeachFilterCondition(condition, beach) === true)) continue;
            grid.appendChild(createFilter(condition));
        }
        if (!grid.children.length) continue;
        const category = document.createElement("details");
        category.className = "beach-category";
        const summary = document.createElement("summary");
        summary.dataset.i18n = heading;
        summary.textContent = translate(heading);
        category.append(summary, grid);
        container.appendChild(category);
    }

    function createFilter({id, label, showYear}) {
        const fieldset = document.createElement("fieldset");
        fieldset.id = id;
        const legend = document.createElement("legend");
        const title = document.createElement("span");
        title.dataset.i18n = label;
        title.textContent = translate(label);
        legend.appendChild(title);
        if (showYear) {
            const year = document.createElement("span");
            year.id = "beachFilterAwardYear";
            legend.appendChild(year);
        }
        fieldset.appendChild(legend);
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
        fieldset.appendChild(choices);
        return fieldset;
    }

    const certaintyControls = ["Top", "Bottom"].map(position => ({
        include: document.getElementById("includeUnknown" + position),
        confirmed: document.getElementById("confirmedOnly" + position)
    }));

    function setCertainty(strict) {
        confirmedOnly = strict;
        for (const {include, confirmed} of certaintyControls) {
            include.checked = !strict;
            confirmed.checked = strict;
        }
    }

    for (const {include, confirmed} of certaintyControls) {
        for (const input of [include, confirmed]) {
            input.addEventListener("change", () => {
                if (!input.checked) return;
                setCertainty(input === confirmed);
                applyFilters();
            });
        }
    }

    function applyProfile({modes = {}, confirmedOnly: strict}) {
        setCertainty(strict === true);
        beachFilterModes.clear();
        for (const [id, group] of radios) {
            const savedMode = modes[id];
            const mode = group.has(savedMode) ? savedMode : "indifferent";
            for (const [choice, radio] of group) radio.checked = choice === mode;
            if (mode !== "indifferent") beachFilterModes.set(id, mode);
        }
        applyFilters();
    }

    for (const id of ["resetBeachFilters", "resetBeachFiltersTop"]) {
        document.getElementById(id).addEventListener("click", () => {
            applyProfile({});
            for (const listener of resetListeners) listener();
        });
    }
    document.getElementById("collapseBeachFilters").addEventListener("click", () => {
        const panel = document.getElementById("beachFilters");
        for (const category of panel.querySelectorAll(".beach-category")) category.open = false;
        panel.open = false;
        panel.querySelector("summary").focus({preventScroll: true});
        panel.scrollIntoView({block: "nearest"});
    });
    setCertainty(false);
    renderBeachFilterSummary();
    return {
        applyProfile,
        onReset: listener => resetListeners.add(listener),
        onChange: listener => changeListeners.add(listener),
        readProfile: () => ({
            ...(confirmedOnly ? {confirmedOnly} : {}),
            modes: Object.fromEntries(BEACH_FILTER_CONDITIONS
                .filter(({id}) => beachFilterModes.has(id))
                .map(({id}) => [id, beachFilterModes.get(id)]))
        })
    };
}
