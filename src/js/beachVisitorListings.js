const nearbyListingPacks = new Map();
const foodExtensionPacks = new Map();
const LISTING_RADII = new Set([100, 250, 500, 750, 1000]);
const LISTING_RADIUS_KEY = nationalPreviewStorageKey("praiasDePortugalBeachListingRadius");

function beachListingRadius() {
    try {
        const stored = Number(localStorage.getItem(LISTING_RADIUS_KEY));
        if (LISTING_RADII.has(stored)) return stored;
    } catch {
        // Privacy settings can block storage. The selector still works for the open page.
    }
    return 500;
}

function loadScopedListings(scope, path, cache, isValid) {
    if (!EVIDENCE_SCOPES.has(scope)) return Promise.reject(new Error("Unsupported catalogue scope"));
    if (!cache.has(scope)) {
        const request = fetch("data/v098/" + path + "/" + scope + ".json").then(async response => {
            if (!response.ok) throw new Error("Nearby listings are unavailable");
            const data = await response.json();
            if (data.version !== "0.98" || data.scope !== scope || !isValid(data))
                throw new Error("Invalid nearby listings");
            return data;
        }).catch(error => {
            cache.delete(scope);
            throw error;
        });
        cache.set(scope, request);
    }
    return cache.get(scope);
}

function loadNearbyListings(scope) {
    return loadScopedListings(scope, "listings", nearbyListingPacks, data => data.coverage && data.food && data.surf);
}

function loadFoodExtension(scope) {
    return loadScopedListings(scope, "food-extension", foodExtensionPacks, data => data.foodExtension && data.foodExtensionSource);
}

function filterNearbyListings(records, radius) {
    return records.filter(item => Number.isFinite(item.metres) && item.metres >= 0 && item.metres <= radius)
        .sort((a, b) => a.metres - b.metres || a.name.localeCompare(b.name));
}

function visitorListingAction(item, beach) {
    const {latitude, longitude} = item;
    if (Number.isFinite(latitude) && Math.abs(latitude) <= 90 && Number.isFinite(longitude) && Math.abs(longitude) <= 180) {
        return {url: beachMapUrl(item), label: translate("nearbyOpenInMaps")};
    }
    if (!item.name || !beach.municipality) return null;
    const query = [item.name, beach.municipality, "Portugal"].join(", ");
    return {
        url: "https://www.google.com/maps/search/?api=1&query=" + encodeURIComponent(query),
        label: translate("beachListingSearchMap")
    };
}

function appendVisitorListing(list, item, labels, beach) {
    const row = evidenceElement("li", "");
    row.append(evidenceElement("span", [item.name, ...labels].filter(Boolean).join(" · ")));
    const action = visitorListingAction(item, beach);
    if (action) {
        const pin = evidenceLink(action.url, "📍");
        pin.className = "beach-listing-map-pin";
        pin.setAttribute("aria-label", action.label + " · " + item.name);
        pin.title = action.label;
        row.append(pin);
    }
    list.append(row);
}

function hasFoodListingExtension(pack, beachId) {
    return pack.foodExtensionAvailable && (!pack.foodExtensionBeachIds || pack.foodExtensionBeachIds.includes(beachId));
}

async function loadVisitorListingSources(beach) {
    const pack = await loadNearbyListings(beach.scope);
    const sources = [];
    for (const [kind, fallback] of [["food", MAPPED_FOOD_SOURCE], ["surf", MAPPED_SURF_SOURCE]]) {
        if (!pack[kind][beach.id]?.length) continue;
        const source = pack.listingSourcesByBeachId?.[beach.id]?.[kind] ?? pack.listingSources?.[kind];
        const label = source?.attribution ?? fallback.label;
        sources.push([source?.url, label], [source?.license, label], [fallback.url, fallback.label]);
    }
    if (hasFoodListingExtension(pack, beach.id)) {
        const extension = await loadFoodExtension(beach.scope).catch(() => null);
        if (extension?.foodExtension[beach.id]?.length) {
            const source = extension.foodExtensionSource;
            sources.push([source.url, source.attribution], [source.license, "ODbL"]);
        }
    }
    return sources;
}

function documentedListingLabels(item, kind) {
    const labels = [item.type, item.location].filter(value => Object.hasOwn(BEACH_FOOD_LABELS, value))
        .map(value => translate(BEACH_FOOD_LABELS[value]));
    const season = (kind === "surf" ? SURF_SCHOOL_SEASON_LABELS : BEACH_FOOD_LABELS)[item.season];
    return season ? [...labels, translate(season)] : labels;
}

function renderListingGroup(kind, beach, pack, radius) {
    const count = document.getElementById("beachListingCount-" + kind);
    const container = document.getElementById("beachListingContent-" + kind);
    const records = pack[kind][beach.id] ?? [];
    const extension = kind === "food" ? pack.foodExtension?.[beach.id] ?? [] : [];
    const listings = filterNearbyListings([...records, ...extension], radius);
    count.textContent = " (" + listings.length + " " + translate("beachListingMappedCount") + ")";
    container.replaceChildren();
    const coverage = pack.coverage[kind];
    if (coverage && radius > coverage) {
        container.append(evidenceElement("p", translate("beachListingCoverageLimit").replace("{distance}", coverage)));
    }
    if (!coverage) container.append(evidenceElement("p", translate("beachListingNoCoverage")));
    if (!listings.length) container.append(evidenceElement("p", translate("beachNoMappedListings")));
    if (listings.length) {
        const list = evidenceElement("ul", "");
        for (const item of listings) {
            const key = MAPPED_FOOD_LABELS[item.category];
            appendVisitorListing(list, item, [key ? translate(key) : item.category, item.metres + " m"], beach);
        }
        container.append(list);
    }
    const documented = ((kind === "food" ? beach.visitorDetails?.food : beach.visitorDetails?.surfSchools) ?? [])
        .map(item => typeof item === "string" ? {name: item} : item).filter(item => item.name);
    if (documented.length) {
        container.append(evidenceElement("p", translate("beachListingDocumentedServices")));
        const list = evidenceElement("ul", "");
        for (const item of documented) appendVisitorListing(list, item, documentedListingLabels(item, kind), beach);
        container.append(list);
    }
}

function renderBeachVisitorListings(beach) {
    const panel = document.getElementById("beachVisitorListings");
    if (!panel) return;
    panel.hidden = !useNationalCataloguePreview || !beach;
    if (panel.hidden) return;
    const control = document.getElementById("beachListingRadius");
    const error = document.getElementById("beachListingStatus");
    const selection = beach.id;
    if (!control.dataset.initialized) {
        control.value = String(beachListingRadius());
        control.dataset.initialized = "true";
    }
    if (panel.dataset.beach !== selection) {
        panel.dataset.beach = selection;
        error.textContent = translate("beachEvidenceLoading");
        for (const kind of ["food", "surf"]) {
            document.getElementById("beachListingCount-" + kind).textContent = "";
            document.getElementById("beachListingContent-" + kind).replaceChildren();
        }
    }
    control.onchange = () => {
        try { localStorage.setItem(LISTING_RADIUS_KEY, control.value); } catch { /* Session selection still applies. */ }
        renderBeachVisitorListings(beach);
    };
    loadNearbyListings(beach.scope).then(pack => {
        if (appState.selectedBeachId !== selection) return;
        const radius = Number(control.value);
        error.textContent = "";
        for (const kind of ["food", "surf"]) renderListingGroup(kind, beach, pack, radius);
        if (radius <= 500 || !hasFoodListingExtension(pack, beach.id)) return;
        error.textContent = translate("beachListingLoadingExtension");
        const isCurrent = () => appState.selectedBeachId === selection && Number(control.value) === radius;
        loadFoodExtension(beach.scope).then(extension => {
            if (!isCurrent()) return;
            error.textContent = "";
            renderListingGroup("food", beach, {...pack, ...extension,
                coverage: {...pack.coverage, food: extension.foodExtensionSource.outerMetresInclusive}}, radius);
        }).catch(() => {
            if (isCurrent()) error.textContent = translate("beachListingExtensionUnavailable");
        });
    }).catch(() => {
        if (appState.selectedBeachId === selection) error.textContent = translate("beachListingUnavailable");
    });
}
