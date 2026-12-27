/*
--------------------------------------------------
display.js
--------------------------------------------------

Purpose:

    Display information in the user interface.

Responsibilities:

    - Display information about the selected beach.

This module should not:

    - Load data.
    - Search for data.
    - Start the application.

*/

//--------------------------------------------------
// Display Helpers
//--------------------------------------------------

/*
Display text in an HTML element.

Parameters:

    element - The HTML element to update.

    value   - The value to display.

If the value is null or undefined, an empty string
is displayed instead.
*/

function setText(element, value) {

    element.textContent = value ?? "";

}


//--------------------------------------------------
// Beach Display
//--------------------------------------------------

/*
Display the information for the selected beach.

Parameters:

    beachId - The unique identifier of the beach.

*/

let beachDisplayGeneration = 0;
let previewMarineRequest = null;

const BEACH_WATER_LABELS = {
    coastal: "beachAttributeCoastal",
    transitional: "beachAttributeTransitional",
    "coastal-or-transitional": "beachAttributeCoastalOrTransitional"
};
const BEACH_WATER_QUALITY_LABELS = {
    excellent: "beachAttributeQualityExcellent",
    good: "beachAttributeQualityGood",
    sufficient: "beachAttributeQualitySufficient",
    poor: "beachAttributeQualityPoor"
};
const OPTIONAL_BEACH_FACILITIES = {
    firstAid: "beachAttributeFirstAid",
    beachSupport: "beachAttributeBeachSupport",
    bathingSupport: "beachAttributeBathingSupport",
    beachAccessibility: "beachAttributeBeachAccessibility",
    amphibiousChair: "beachAttributeAmphibiousChair"
};
const BEACH_FOOD_LABELS = {
    restaurant: "beachFoodRestaurant",
    cafe: "beachFoodCafe",
    snackBar: "beachFoodSnackBar",
    kiosk: "beachFoodKiosk",
    beachside: "beachFoodBeachside",
    nearby: "beachFoodNearby",
    seasonal: "beachAttributeSeasonal",
    yearRound: "beachFoodYearRound",
    winterService: "beachFoodWinterService"
};
const MAPPED_FOOD_LABELS = {
    restaurant: "beachFoodRestaurant",
    cafe: "beachFoodCafe",
    bar: "beachFoodBar",
    fast_food: "beachFoodFastFood",
    pub: "beachFoodPub",
    biergarten: "beachFoodBeerGarden",
    ice_cream: "beachFoodIceCream",
    food_court: "beachFoodCourt"
};
const MAPPED_FOOD_SOURCE = {
    label: "© OpenStreetMap contributors",
    url: "https://osmfoundation.org/wiki/Licence"
};
const MAPPED_SURF_SOURCE = {
    label: "Turismo de Portugal · SIGTUR",
    url: "https://geo.turismodeportugal.pt/server/rest/services/TDP/SIGTUR_TurismoNautico/FeatureServer/32"
};
const BEACH_NATURISM_LABELS = {
    customary: "beachNaturismCustomary",
    official: "beachNaturismOfficial",
    officialNearby: "beachNaturismOfficialNearby"
};
const BEACH_SECTION_LABELS = {south: "beachAttributeSouthSection"};
const SURF_SCHOOL_SEASON_LABELS = {
    bathingSeason: "beachAttributeSeasonal",
    outsideBathingSeason: "beachSurfOutsideBathingSeason"
};

function beachEvidenceBadge(verified) {
    const badge = document.createElement("span");
    const label = translate(verified ? "beachAttributeVerified" : "beachAttributeUnverified");
    badge.className = `beach-evidence ${verified ? "beach-evidence-verified" : "beach-evidence-unverified"}`;
    badge.setAttribute("role", "img");
    badge.setAttribute("aria-label", label);
    badge.title = label;
    return badge;
}

function renderVerifiedBeachAttribute(id, value) {
    document.getElementById(`${id}Row`).hidden = !value;
    const field = document.getElementById(id);
    setText(field, value);
    if (value) field.append(beachEvidenceBadge(true));
}

function renderBeachListingAttribute(id, verified, unverified) {
    const row = document.getElementById(`${id}Row`);
    row.hidden = !verified.length && !unverified.length;
    function item(text, confirmed) {
        const entry = document.createElement("div");
        entry.className = "beach-listing-entry";
        const name = document.createElement("span");
        name.textContent = text;
        entry.append(name, beachEvidenceBadge(confirmed));
        return entry;
    }
    const entries = [
        ...verified.map(text => item(text, true)),
        ...unverified.slice(0, 3).map(text => item(text, false))
    ];
    if (unverified.length > 3) {
        const more = document.createElement("details");
        more.className = "beach-listing-more";
        const summary = document.createElement("summary");
        summary.textContent = `${translate("beachAttributeMoreListings")} (${unverified.length - 3})`;
        more.append(summary, ...unverified.slice(3).map(text => item(text, false)));
        entries.push(more);
    }
    document.getElementById(id).replaceChildren(...entries);
    return !row.hidden;
}

function renderBeachAttributeSources(sources = {}, listingSources = []) {
    const details = document.getElementById("beachAttributeSources");
    const list = document.getElementById("beachAttributeSourceLinks");
    const labels = {
        water: "beachAttributeWaterSource",
        season: "beachAttributeSeasonSource",
        award: "beachAttributeBlueFlagSource",
        parking: "beachAttributeParkingSource",
        facilities: "beachAttributeFacilitiesSource",
        quality: "beachAttributeQualitySource",
        accessibility: "beachAttributeBeachAccessibility",
        food: "beachAttributeFood",
        surfSchools: "beachAttributeSurfSchools",
        naturism: "beachAttributeNaturism"
    };
    const links = Object.entries(labels).flatMap(([group, label]) => {
        const urls = sources[group] ?? [];
        return urls.map((url, index) => ({
            url, label: translate(label) + (urls.length > 1 ? ` (${index + 1})` : "")
        }));
    });
    const items = [...links, ...listingSources].map(({url, label}) => {
        const item = document.createElement("li");
        const link = document.createElement("a");
        link.href = url;
        link.target = "_blank";
        link.rel = "noopener";
        link.textContent = label;
        item.appendChild(link);
        return item;
    });
    details.hidden = items.length === 0;
    list.replaceChildren(...items);
}

function renderSelectedBeachSources(beach) {
    const listingSources = nearbyRouteSources();
    if (useNationalCataloguePreview) {
        renderBeachAttributeSources({}, listingSources);
        return;
    }
    if (beach?.mappedFoodListings?.length) listingSources.push(MAPPED_FOOD_SOURCE);
    if (beach?.mappedSurfSchools?.length) listingSources.push(MAPPED_SURF_SOURCE);
    renderBeachAttributeSources({...beach?.attributes?.sources, ...beach?.visitorDetails?.sources}, listingSources);
}

const BEACH_SURFACE_LABELS = {
    sand: "beachSurfaceSand", pebblestone: "beachSurfacePebbles", rocky: "beachSurfaceRock",
    gravel: "beachSurfaceGravel", shingle: "beachSurfaceShingle", grass: "beachSurfaceGrass"
};

function renderBeachAttributes(beach) {
    if (typeof renderNationalBeachEvidence === "function") renderNationalBeachEvidence(beach);
    if (typeof renderBeachWaterQuality === "function") renderBeachWaterQuality(beach);
    if (typeof renderBeachVisitorListings === "function") renderBeachVisitorListings(beach);
    const panel = document.getElementById("beachAttributes");
    panel.hidden = !beach;
    if (!beach) {
        renderSelectedBeachSources(beach);
        return;
    }

    const facts = beach.attributes ?? {};
    const visitorDetails = beach.visitorDetails ?? {};
    const yes = translate("beachAttributeYes");
    const listed = translate("beachAttributeApaListed");
    const yesNo = value => value === true ? yes : value === false ? translate("beachAttributeNo") : "";

    let season = "";
    if (facts.season) {
        const locale = interfaceLocale(document.documentElement.lang);
        const format = new Intl.DateTimeFormat(locale, {month: "short", day: "numeric", timeZone: "UTC"});
        season = facts.season.map(date => format.format(new Date(date))).join(" – ");
        if (facts.sharedSeason) season += ` · ${translate("beachAttributeSharedWater")}`;
    }
    const supervision = facts.seasonalSupervision
        ? translate("beachAttributeSupervisedInSeason")
        : yesNo(facts.seasonalSupervision);
    const award = facts.blueFlag
        ? translate("beachAttributeAwarded") + (facts.awardAreas ? ` · ${facts.awardAreas.join(", ")}` : "")
        : (facts.blueFlag === false || beach.attributeYear ? translate("beachAttributeNo") : "");
    const parking = facts.parking
        ? yes + (facts.parkingYear ? ` · ${translate("beachAttributeReported")} ${facts.parkingYear}` : "")
        : facts.apaFacilities?.parking ? listed : yesNo(facts.parking ?? facts.apaFacilities?.parking);

    const water = BEACH_WATER_LABELS[facts.waterType];
    const rows = {
        beachAttributeWater: water ? translate(water) : "",
        beachAttributeSeason: season,
        beachAttributeSupervision: supervision,
        beachAttributeBlueFlag: award,
        beachAttributeParking: parking,
        beachAttributeToilets: yesNo(facts.apaFacilities?.toilets),
        beachAttributeShowers: yesNo(facts.apaFacilities?.showers),
        beachAttributeAccessibleParking: yesNo(facts.accessibleParking)
    };
    const resolved = beach.resolvedAttributes ?? {};
    const presentLabels = fields => fields.filter(field => resolved[field]?.state === "present")
        .map(field => translate("beachResolved-" + field));
    rows.beachAttributeSurface = (beach.surface ?? []).map(({value, status}) => {
        const label = Object.hasOwn(BEACH_SURFACE_LABELS, value) ? translate(BEACH_SURFACE_LABELS[value]) : value;
        return status === "confirmed" ? label : label + " (" + translate("beachProvisionalEvidence") + ")";
    }).join(", ");
    rows.beachAttributeOtherAwards = ["goldQuality", "zeroPollution", "accessibleBeachAward"]
        .filter(field => resolved[field]?.state === "present")
        .map(field => [translate("beachResolved-" + field), resolved[field].awardYears?.join(", ")]
            .filter(Boolean).join(" · ")).join(" / ");
    rows.beachAttributeAccessDetails = presentLabels(["accessibleAccess", "accessibleRamp", "accessibleToilets"]).join(", ");
    rows.beachAttributeAmenities = presentLabels([
        "picnicArea", "playground", "changingRooms", "barbecue", "tables", "grassArea",
        "waterSports", "outdoorSportsArea", "localWeir",
        ...["bar", "restaurant"].filter(type => !visitorDetails.food?.some(venue => venue.type === type))
    ]).join(", ");
    const accessibility = visitorDetails.accessibility;
    const accessSection = BEACH_SECTION_LABELS[accessibility?.section];
    for (const [field, id] of Object.entries(OPTIONAL_BEACH_FACILITIES)) {
        const facility = facts.apaFacilities?.[field];
        rows[id] = facility !== true && accessibility?.[field] === true
            ? [yes, accessSection ? translate(accessSection) : ""].filter(Boolean).join(" · ")
            : yesNo(facility);
    }
    const quality = BEACH_WATER_QUALITY_LABELS[facts.annualWaterQuality];
    rows.beachAttributeAnnualWaterQuality = quality
        ? [translate(quality), beach.attributeYear].filter(Boolean).join(" · ") : "";
    const year = document.getElementById("beachAttributesYear");
    year.hidden = !beach.attributeYear || !Object.values(rows).some(Boolean);
    year.textContent = year.hidden ? "" : `${translate("beachAttributesValidFor")} ${beach.attributeYear}`;

    const food = (visitorDetails.food ?? []).map(({name, type, location, season}) => {
        const labels = [type, location, season]
            .filter(value => Object.hasOwn(BEACH_FOOD_LABELS, value))
            .map(value => translate(BEACH_FOOD_LABELS[value]));
        return [name, ...labels].join(" · ");
    });
    const surfSchools = (visitorDetails.surfSchools ?? []).map(school => {
        if (typeof school === "string") return school;
        const label = SURF_SCHOOL_SEASON_LABELS[school.season];
        return label ? `${school.name} · ${translate(label)}` : school.name;
    });
    const mappedFood = (beach.mappedFoodListings ?? []).map(({name, category, metres}) =>
        [name, translate(MAPPED_FOOD_LABELS[category]), `${metres} m`].join(" · "));
    const mappedSchools = (beach.mappedSurfSchools ?? []).map(({name, metres}) =>
        [name, translate("beachListingSchoolLocation"), `${metres} m`].join(" · "));
    const showFood = renderBeachListingAttribute("beachAttributeFood", useNationalCataloguePreview ? [] : food, mappedFood);
    const showSchools = renderBeachListingAttribute("beachAttributeSurfSchools", useNationalCataloguePreview ? [] : surfSchools, mappedSchools);
    const naturism = visitorDetails.naturism;
    const naturismLabel = BEACH_NATURISM_LABELS[naturism?.status];
    const naturismSection = BEACH_SECTION_LABELS[naturism?.section];
    rows.beachAttributeNaturism = naturismLabel
        ? [translate(naturismLabel), naturism.site, naturismSection && translate(naturismSection)]
            .filter(Boolean).join(" · ") : "";
    for (const [id, value] of Object.entries(rows)) renderVerifiedBeachAttribute(id, value);
    panel.hidden = !useNationalCataloguePreview && !showFood && !showSchools && !Object.values(rows).some(Boolean);
    renderSelectedBeachSources(beach);
}

// Re-render accepted state only. Never fetch on units/language/text-size changes.
function renderCurrentDashboard() {
    publishApplicationEnvironment();
    const data = currentDashboardData;
    if (!data || getDashboardLocation()?.id !== data.beach.id) return;
    // Reuse the single solar tick even when selection starts in Beaches/Settings.
    startCelestialAutoUpdate();
    if (data.weather) {
        const weather = data.weather;
        const state = weatherState.evaluate({beachId:weather.requestedBeachId,
            latitude:weather.requestedLatitude, longitude:weather.requestedLongitude,
            conditionTimeMs:weather.conditionTimeMs, fetchedAtMs:weather.fetchedAtMs, weather}, data.beach, Date.now());
        data.weather = state.weather;
        data.weatherStatus = {...data.weatherStatus, freshness:state.status};
    }
    if (appState.currentPage === "dashboard") updateDashboard(data);
}

function beachMapUrl(beach) {
    return `https://www.google.com/maps/search/?api=1&query=${beach.latitude},${beach.longitude}`;
}

async function displayBeach(beachId, {forceWeather = false, manualRefresh = false} = {}) {
    const found = getDashboardLocation();
    if (!found || found.id !== beachId) return;
    saveDashboardOrigin(found);
    const beach = {...found};
    const generation = ++beachDisplayGeneration;
    previewMarineRequest?.abort();
    previewMarineRequest = null;
    const current = () => generation === beachDisplayGeneration && getDashboardLocation()?.id === beach.id &&
        getDashboardLocation()?.latitude === beach.latitude && getDashboardLocation()?.longitude === beach.longitude;
    const previous = currentDashboardData?.beach.id === beach.id &&
        currentDashboardData.beach.latitude === beach.latitude && currentDashboardData.beach.longitude === beach.longitude
        ? currentDashboardData : null;
    const beforeWeather = getDataStatus("weather",beach);
    if (typeof environmentContext !== "undefined") environmentContext.setTimeZone(beach.timeZone);
    const offshoreLocation = beach.isGps ? (beach.marineEligible ? beach : null) : useNationalCataloguePreview ? offshoreForecastLocation(beach) : null;
    const offshoreReference = Boolean(offshoreLocation);
    const marineEligible = beach.isGps ? beach.marineEligible : !useNationalCataloguePreview || offshoreReference;
    const marineScope = beach.isGps ? (marineEligible ? "offshore-reference" : "unverified") : useNationalCataloguePreview ? offshoreReference ? "offshore-reference" : "unverified" : null;
    const data = {beach, weather:getDatasetData("weather",beach),
        marine:marineEligible && manualRefresh ? previous?.marine ?? null : null,
        tide:marineEligible && manualRefresh ? previous?.tide ?? null : null,
        marineGridConcern:marineEligible && manualRefresh ? previous?.marineGridConcern : undefined,
        airQuality:previous?.airQuality ?? null, airQualityFailed:previous?.airQualityFailed ?? false,
        airQualityNextCheck:previous?.airQualityNextCheck ?? 0,
        weatherStatus:beforeWeather, weatherPending:true,
        marineScope, marineStatus:marineEligible ? "loading" : "unverified",
        marinePending:marineEligible, manualRefreshPending:manualRefresh};
    currentDashboardData = data;
    const seaSection = document.getElementById("dashboardSeaSection");
    if (seaSection) seaSection.hidden = marineScope === "unverified";
    if (!beach.isGps) {
        setText(document.getElementById("selectedBeachName"), beach.name);
        renderBeachAttributes(beach);
        setText(regionSpan, beach.region);
        setText(municipalitySpan, beach.municipality);
        setText(districtSpan, beach.district);
        setText(latitudeSpan, beach.latitude.toFixed(6));
        setText(longitudeSpan, beach.longitude.toFixed(6));
        const link = document.getElementById("viewOnMapLink");
        if (link) link.href = beachMapUrl(beach);
        updateFavoriteButton();
    }
    renderCurrentDashboard();

    const weatherWork = refreshWeatherDataset(beach, {force:forceWeather || manualRefresh}).then(result => {
        if (!current() || !isWeatherResultActive(result)) return;
        data.weather = isWeatherResultCurrent(result) ? result.data : null;
        data.weatherStatus = getDataStatus("weather",beach);
        if (result.outcome === "success" && result.data?.conditionTimeMs === beforeWeather?.conditionTimeMs)
            data.weatherModelUnchanged = data.weatherStatus.lastUpdated;
        data.weatherPending = false;
        renderCurrentDashboard();
    }, error => {
        if (!current()) return;
        data.weather = null;
        data.weatherStatus = {freshness:"unavailable", refreshStatus:"error", error};
        data.weatherPending = false;
        renderCurrentDashboard();
    });
    const marineWork = marineEligible && (async () => {
        const request = new AbortController();
        previewMarineRequest = request;
        const timer = setTimeout(() => request.abort(), 10000);
        const signal = request.signal;
        try {
            const marine = await getCurrentMarineConditions(offshoreLocation ?? beach, {signal, offshoreReference});
            if (!current()) return;
            if (marine) {
                data.tide = offshoreReference ? getTideInformation(marine, Date.now(), 0) : getTideInformation(marine);
                data.marine = marine;
                if (offshoreReference && Number.isFinite(marine.modelLatitude) && Number.isFinite(marine.modelLongitude)) {
                    const grid = {latitude: marine.modelLatitude, longitude: marine.modelLongitude};
                    const reviewed = beach.marineGridReview?.grid;
                    data.marineGridConcern = reviewed && Math.abs(grid.latitude - reviewed.latitude) < 0.0002 &&
                        Math.abs(grid.longitude - reviewed.longitude) < 0.0002 ? beach.marineGridReview.flags[0]
                        : straightLineDistanceKm(offshoreLocation, grid) > 25 ? "distant-grid" : undefined;
                }
                data.marineStatus = "ready";
            } else data.marineStatus = data.marine ? "error" : "unavailable";
        } catch (error) {
            if (!current()) return;
            data.marineStatus = "error";
        } finally {
            clearTimeout(timer);
            if (previewMarineRequest === request) previewMarineRequest = null;
        }
        if (!current()) return;
        data.marinePending = false;
        renderCurrentDashboard();
    })();
    await Promise.all([weatherWork, marineWork, refreshDashboardAirQuality(data, manualRefresh)]);
    if (manualRefresh && current()) {
        data.manualRefreshPending = false;
        renderCurrentDashboard();
    }
}

async function refreshDashboardAirQuality(data, force = false) {
    if (!data || document.hidden || data.airQualityPending ||
        (!force && Date.now() < data.airQualityNextCheck)) return;
    const isCurrent = () => currentDashboardData === data && getDashboardLocation()?.id === data.beach.id;
    if (!isCurrent()) return;
    data.airQualityPending = true;
    renderCurrentDashboard();
    try {
        const quality = await getCurrentAirQuality(data.beach, {signal:AbortSignal.timeout(10000),
            tryGlobalAerosol:appState.settings.skyRenderingEngine === "atmospheric"});
        if (!isCurrent()) return;
        data.airQuality = quality;
        data.airQualityFailed = false;
        data.airQualityNextCheck = Date.now() + 30 * 60000;
    } catch {
        if (!isCurrent()) return;
        data.airQualityFailed = true;
        data.airQualityNextCheck = Date.now() + 5 * 60000;
        if (data.airQuality && Date.now() - data.airQuality.fetchedAtMs >= 60 * 60000) data.airQuality = null;
    } finally {
        data.airQualityPending = false;
        if (isCurrent()) renderCurrentDashboard();
    }
}
