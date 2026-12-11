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
const BEACH_NATURISM_LABELS = {
    customary: "beachNaturismCustomary",
    official: "beachNaturismOfficial",
    officialNearby: "beachNaturismOfficialNearby"
};

function renderOptionalBeachAttribute(id, value) {
    document.getElementById(`${id}Row`).hidden = !value;
    setText(document.getElementById(id), value);
}

function renderBeachAttributeSources(sources = {}) {
    const details = document.getElementById("beachAttributeSources");
    const list = document.getElementById("beachAttributeSourceLinks");
    const labels = {
        water: "beachAttributeWaterSource",
        season: "beachAttributeSeasonSource",
        award: "beachAttributeBlueFlagSource",
        parking: "beachAttributeParkingSource",
        facilities: "beachAttributeFacilitiesSource",
        quality: "beachAttributeQualitySource",
        food: "beachAttributeFood",
        surfSchools: "beachAttributeSurfSchools",
        naturism: "beachAttributeNaturism"
    };
    const items = Object.entries(labels).flatMap(([group, label]) => {
        const urls = sources[group] ?? [];
        return urls.map((url, index) => {
            const item = document.createElement("li");
            const link = document.createElement("a");
            link.href = url;
            link.target = "_blank";
            link.rel = "noopener";
            link.textContent = translate(label) + (urls.length > 1 ? ` (${index + 1})` : "");
            item.appendChild(link);
            return item;
        });
    });
    details.hidden = items.length === 0;
    list.replaceChildren(...items);
}

function renderBeachAttributes(beach) {
    const panel = document.getElementById("beachAttributes");
    panel.hidden = !beach;
    if (!beach) return;

    const facts = beach.attributes ?? {};
    const unknown = translate("beachAttributeUnknown");
    const yes = translate("beachAttributeYes");
    const listed = translate("beachAttributeApaListed");
    const year = document.getElementById("beachAttributesYear");
    year.hidden = !beach.attributeYear;
    year.textContent = beach.attributeYear
        ? `${translate("beachAttributesPublished")} · ${beach.attributeYear}` : "";

    let season = unknown;
    if (facts.season) {
        const locale = document.documentElement.lang === "pt" ? "pt-PT" : "en-GB";
        const format = new Intl.DateTimeFormat(locale, {month: "short", day: "numeric", timeZone: "UTC"});
        season = facts.season.map(date => format.format(new Date(date))).join(" – ");
        if (facts.sharedSeason) season += ` · ${translate("beachAttributeSharedWater")}`;
    }
    const supervision = facts.seasonalSupervision
        ? translate("beachAttributeSeasonal") + (facts.supervisionArea ? ` · ${facts.supervisionArea}` : "")
        : unknown;
    const award = facts.blueFlag
        ? translate("beachAttributeAwarded") + (facts.awardAreas ? ` · ${facts.awardAreas.join(", ")}` : "")
        : facts.blueFlag === false ? translate("beachAttributeNoAward") : unknown;
    const parking = facts.parking
        ? yes + (facts.parkingYear ? ` · ${translate("beachAttributeReported")} ${facts.parkingYear}` : "")
        : facts.apaFacilities?.parking ? listed : unknown;

    setText(document.getElementById("beachAttributeWater"),
        translate(BEACH_WATER_LABELS[facts.waterType] ?? "beachAttributeUnknown"));
    setText(document.getElementById("beachAttributeSeason"), season);
    setText(document.getElementById("beachAttributeSupervision"), supervision);
    setText(document.getElementById("beachAttributeBlueFlag"), award);
    setText(document.getElementById("beachAttributeParking"), parking);
    setText(document.getElementById("beachAttributeToilets"), facts.apaFacilities?.toilets ? yes : unknown);
    setText(document.getElementById("beachAttributeShowers"), facts.apaFacilities?.showers ? yes : unknown);
    setText(document.getElementById("beachAttributeAccessibleParking"), facts.accessibleParking ? yes : unknown);
    for (const [field, id] of Object.entries(OPTIONAL_BEACH_FACILITIES)) {
        renderOptionalBeachAttribute(id, facts.apaFacilities?.[field] ? yes : "");
    }
    const quality = BEACH_WATER_QUALITY_LABELS[facts.annualWaterQuality];
    renderOptionalBeachAttribute("beachAttributeAnnualWaterQuality", quality && beach.attributeYear
        ? `${translate(quality)} · ${beach.attributeYear}` : "");
    const visitorDetails = beach.visitorDetails ?? {};
    const food = (visitorDetails.food ?? []).map(({name, type, location, season}) => {
        const labels = [type, location, season]
            .filter(value => Object.hasOwn(BEACH_FOOD_LABELS, value))
            .map(value => translate(BEACH_FOOD_LABELS[value]));
        return [name, ...labels].join(" · ");
    });
    const naturism = visitorDetails.naturism;
    const naturismLabel = BEACH_NATURISM_LABELS[naturism?.status];
    renderOptionalBeachAttribute("beachAttributeFood", food.join(" / "));
    renderOptionalBeachAttribute("beachAttributeSurfSchools", (visitorDetails.surfSchools ?? []).join(", "));
    renderOptionalBeachAttribute("beachAttributeNaturism", naturismLabel
        ? [translate(naturismLabel), naturism.site].filter(Boolean).join(" · ") : "");
    renderBeachAttributeSources({...facts.sources, ...visitorDetails.sources});
}

// Re-render accepted state only. Never fetch on units/language/text-size changes.
function renderCurrentDashboard() {
    publishApplicationEnvironment();
    const data = currentDashboardData;
    if (!data || appState.selectedBeachId !== data.beach.id) return;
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

async function displayBeach(beachId, {forceWeather = false, manualRefresh = false} = {}) {
    const found = findBeach(beachId);
    if (!found || appState.selectedBeachId !== found.id) return;
    const beach = {...found};
    const generation = ++beachDisplayGeneration;
    const current = () => generation === beachDisplayGeneration && appState.selectedBeachId === beach.id &&
        findBeach(beach.id)?.latitude === beach.latitude && findBeach(beach.id)?.longitude === beach.longitude;
    const previous = currentDashboardData?.beach.id === beach.id &&
        currentDashboardData.beach.latitude === beach.latitude && currentDashboardData.beach.longitude === beach.longitude
        ? currentDashboardData : null;
    const beforeWeather = getDataStatus("weather",beach);
    const data = {beach, weather:getDatasetData("weather",beach),
        marine:manualRefresh ? previous?.marine ?? null : null, tide:manualRefresh ? previous?.tide ?? null : null,
        airQuality:previous?.airQuality ?? null, airQualityFailed:previous?.airQualityFailed ?? false,
        airQualityNextCheck:previous?.airQualityNextCheck ?? 0,
        weatherStatus:beforeWeather, weatherPending:true,
        marineStatus:"loading", marinePending:true, manualRefreshPending:manualRefresh};
    currentDashboardData = data;
    setText(document.getElementById("selectedBeachName"), beach.name);
    renderBeachAttributes(beach);
    setText(regionSpan, beach.region);
    setText(municipalitySpan, beach.municipality);
    setText(districtSpan, beach.district);
    setText(latitudeSpan, beach.latitude);
    setText(longitudeSpan, beach.longitude);
    const link = document.getElementById("viewOnMapLink");
    if (link) link.href = `https://www.google.com/maps/search/?api=1&query=${beach.latitude},${beach.longitude}`;
    updateFavoriteButton();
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
    const marineWork = (async () => {
        try {
            const marine = await getCurrentMarineConditions(beach, {signal:manualRefresh ? AbortSignal.timeout(10000) : undefined});
            if (!current()) return;
            if (marine) {
                data.tide = getTideInformation(marine);
                data.marine = marine;
                data.marineStatus = "ready";
            } else data.marineStatus = data.marine ? "error" : "unavailable";
        } catch (error) {
            if (!current()) return;
            data.marineStatus = "error";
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
    const isCurrent = () => currentDashboardData === data && appState.selectedBeachId === data.beach.id;
    if (!isCurrent()) return;
    data.airQualityPending = true;
    renderCurrentDashboard();
    try {
        const quality = await getCurrentAirQuality(data.beach, {signal:AbortSignal.timeout(10000)});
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
