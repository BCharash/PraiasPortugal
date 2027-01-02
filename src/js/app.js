//--------------------------------------------------
// Praias de Portugal
// Application State
//--------------------------------------------------


let currentDashboardData = null;

const appState = {

    currentPage: "dashboard",

    selectedBeachId: null,

    favorites: [],

    settings: {

        temperatureUnit: "celsius",
        windSpeedUnit: "kmh",
        waveHeightUnit: "meters",
        distanceUnit: "km",
        pressureUnit: "hPa",
        lightningRadiusKm: 20,
        lightningWindowMinutes: 30,
        lightningFeed: "cloudflare",

        startupPage: "dashboard",
        startupBeach: "last",
        
        language: "en",
        fontSize: "normal",
        skyEnabled: true,
        rainMode: "symmetrical",
        rainContrast: 100,
        rainScale: 100,
        rainOffset: 55,
        skySun: true,
        skySunPosition: true,
        skyMoon: true,
        skyAtmosphere: true,
        skyClouds: true,
        skyPlanets: true,
        skyStars: true,
        skyConstellations: false,
        skySunTooltips: true,
        skyMoonTooltips: true,
        skyPlanetTooltips: true,
        skyStarTooltips: false,
        skyConstellationTooltips: false,
        skyStarMagnitude: "3.5",
        skyAnimation: true,
        skyAnimationSpeed: .2,
        skyPanelOpacity: 45,
        skySceneOpacity: 0,
        skyGraphOpacity: 85,
        skyRendering: "revised",
        skyRenderingEngine: "classic",
        atmosphericCloudRendering: "standard"

    }

};


// Application-published environment for optional consumers. Data acquisition
// remains in the manager; subscribing and reading never request weather.
const environmentSubscribers = new Set();
function getApplicationEnvironment() {
    const beach = getDashboardLocation();
    if (!beach) {
        const clock = environmentContext.clock();
        return {beach:null,weather:null,status:null,clock,
            atmosphere:atmosphericState.create(null,null,clock.instantMs)};
    }
    const status = getDataStatus("weather",beach);
    const context = environmentContext.create(beach,status.data);
    const asOfMs = context?.clock.instantMs ?? Date.now();
    const activeBeach = currentDashboardData?.beach;
    const aerosol = activeBeach?.id === beach.id && activeBeach.latitude === beach.latitude &&
        activeBeach.longitude === beach.longitude
        ? currentDashboardData.airQuality?.aerosol ?? null : null;
    return {beach:{...beach},weather:status.data,status,clock:context?.clock ?? null,
        aerosol,
        atmosphere:atmosphericState.create(beach,status.data,asOfMs,getRegionalAtmosphere(beach,asOfMs))};
}
// Explicit developer/pilot ingestion. No URL, provider key, timer, or automatic request.
window.publishLiveSkyRegionalData = value => {
    if (!acceptRegionalAtmosphere(value)) return false;
    publishApplicationEnvironment();
    return true;
};
window.getLiveSkySunsetDiagnostics = (targetMs = Date.now()) => {
    const {beach,weather,clock} = getApplicationEnvironment();
    if (!beach || !clock) return null;
    const hourly = weather?.hourly;
    return sunsetDiagnostics.evaluate(beach,clock.instantMs,targetMs,validTimeMs => {
        const regional = getRegionalAtmosphere(beach,clock.instantMs,validTimeMs);
        const time = environmentContext.clock(validTimeMs,beach.timeZone).civilTime;
        const key = time.slice(0,13)+":00";
        const index = hourly?.time?.indexOf(key) ?? -1;
        const weight = Number(time.slice(14,16))/60;
        const a = hourly?.visibility?.[index], b = hourly?.visibility?.[index+1];
        const consecutive = hourly?.time?.[index+1] && weatherTime.parseConditionTime(hourly.time[index+1],0) -
            weatherTime.parseConditionTime(key,0) === 3600000;
        const visibility = Number.isFinite(a) && !weight ? a :
            index>=0 && consecutive && Number.isFinite(a) && Number.isFinite(b) ? a+(b-a)*weight : null;
        return {...regional,visibility};
    });
};
window.getLiveSkySunsetResearch = (selectedDate,days=1) => {
    if (!developerTool("sunset")) return null;
    const {beach,weather,clock} = getApplicationEnvironment();
    if (!beach || !clock) return null;
    const asOfMs = clock.instantMs;
    return sunsetResearch.create({beach,weather,bundle:getSunsetResearchBundle(beach,asOfMs),
        asOfMs,selectedDate,days});
};
function publishApplicationEnvironment() {
    if (!environmentSubscribers.size) return;
    const snapshot = getApplicationEnvironment();
    environmentSubscribers.forEach(listener => listener(snapshot));
    syncLiveSkyRegionalFeed(snapshot.beach);
}
function syncLiveSkyRegionalFeed(beach = getDashboardLocation()) {
    if (typeof regionalAtmosphere === "undefined") return;
    const predictionOpen = developerTool("sunset") &&
        !!document.querySelector("#celestialPopover:not([hidden]) .sunset-prediction[open]");
    syncRegionalModelFeed(!document.hidden && appState.currentPage === "dashboard" &&
        (predictionOpen || (appState.settings.skyEnabled && appState.settings.skyClouds !== false &&
        ["enhanced","atmospheric"].includes(appState.settings.skyRenderingEngine))) &&
        regionalAtmosphere.supportsMainland(beach),
        publishApplicationEnvironment);
}
function subscribeApplicationEnvironment(listener) {
    environmentSubscribers.add(listener);
    listener(getApplicationEnvironment());
    return () => environmentSubscribers.delete(listener);
}

// Main-app sky options are persisted with existing settings; no lab adapter.
let liveSkyController = null;
const developerGroups = ["celestial","sky","cloud","satellite","sunset","weather","performance","research"];
let developerSessionChoice, replaySelectionVersion=0;
let developerPanelOpen = false;
function developerEnabled() {
    return developerSessionChoice ??
        (new URLSearchParams(location.search).has("dev") || appState.settings.developerMode===true);
}
function developerTool(group) {
    return developerEnabled() && appState.settings.developerTools?.[group]!==false;
}

function exportDeveloperJson(name, report) {
    const url = URL.createObjectURL(new Blob([JSON.stringify(report)],{type:"application/json"}));
    const link = document.createElement("a");
    link.href = url;
    link.download = name;
    link.click();
    setTimeout(()=>URL.revokeObjectURL(url),1000);
}
function resetDeveloperExperiments({celestial=true, satellite=true, cloud=true} = {}) {
    if (celestial) {
        stopCelestialSimulatorRun();
        celestialSimulatorAdjusted = false;
        delete window.celestialSimulatorTime;
        const url = new URL(location.href);
        if (url.searchParams.has("celestialSim")) {
            url.searchParams.delete("celestialSim");
            history.replaceState(null,"",url);
        }
        document.getElementById("celestialSimulator")?.querySelector("[data-sky-review-close]")?.click();
    }
    if (satellite) {
        replaySelectionVersion++;
        document.getElementById("experimentalCloudReplaySelect").value = "";
        document.getElementById("experimentalCloudReplayImport").value = "";
        document.getElementById("experimentalCloudStatus").textContent = "";
    }
    liveSkyController?.resetDeveloperExperiments({cloud,satellite});
}
function syncDeveloperGroups(root) {
    for (const section of root.querySelectorAll("[data-developer-group]")) {
        section.hidden = !developerTool(section.dataset.developerGroup);
        if (section.hidden) section.open = false;
    }
}
function syncDeveloperPanel(enabled) {
    const toggle = document.getElementById("developerModeSwitch");
    const expanded = enabled && developerPanelOpen;
    toggle.hidden = !enabled;
    toggle.setAttribute("aria-expanded", String(expanded));
    document.getElementById("developerPanel").hidden = !expanded;
}
function syncDeveloperControls() {
    const enabled = developerEnabled();
    document.getElementById("developerMode").checked = enabled;
    document.getElementById("developerToolGroups").hidden = !enabled;
    const panel = document.getElementById("developerPanel");
    syncDeveloperPanel(enabled);
    const simulator = document.getElementById("celestialSimulator");
    if (simulator) {
        const container = document.getElementById("developerCelestial");
        if (enabled && simulator.parentElement !== container) container.append(simulator);
        simulator.hidden = !enabled && !hasCelestialSimulatorParameter();
    }
    syncDeveloperGroups(panel);
    document.getElementById("celestialPopover").querySelector(".celestial-popover-close")?.click();
    syncAtmosphericDisplayControls();
    if (currentDashboardData) renderConditionsCelestial(currentDashboardData);
    publishApplicationEnvironment();
}
function initializeDeveloperControls() {
    const master = document.getElementById("developerMode");
    const panel = document.getElementById("developerPanel");
    document.getElementById("developerCloud").append(document.getElementById("cloudExposureMatchingRow"));
    document.getElementById("developerSatellite").append(document.getElementById("experimentalCloudRow"));
    function setDeveloperMode(enabled) {
        developerSessionChoice = appState.settings.developerMode = enabled;
        if (enabled) developerPanelOpen = false;
        if (!enabled) resetDeveloperExperiments();
        saveSettings();
        syncDeveloperControls();
    }

    master.addEventListener("change", () => setDeveloperMode(master.checked));
    document.getElementById("developerModeSwitch").addEventListener("click", () => {
        developerPanelOpen = !developerPanelOpen;
        syncDeveloperPanel(developerEnabled());
    });
    const groups = document.getElementById("developerToolGroups");
    for (const group of developerGroups) {
        const label = document.createElement("label");
        const input = document.createElement("input");
        input.type = "checkbox";
        input.checked = appState.settings.developerTools?.[group]!==false;
        input.addEventListener("change",()=>{
            appState.settings.developerTools = {...appState.settings.developerTools,[group]:input.checked};
            if (!input.checked && ["celestial","satellite","cloud","sky"].includes(group)) {
                if (group==="sky")
                    document.getElementById("celestialSimulator")?.querySelector("[data-sky-review-close]")?.click();
                resetDeveloperExperiments({celestial:group==="celestial",satellite:group==="satellite",cloud:group==="cloud"});
            }
            saveSettings();
            syncDeveloperControls();
        });
        const title = document.createElement("span");
        title.dataset.i18n = "developer-"+group;
        title.textContent = translate(title.dataset.i18n);
        label.append(input,title);
        groups.append(label,document.createElement("br"));
    }
    document.getElementById("developerReset").addEventListener("click",()=>{
        resetDeveloperExperiments();
        syncDeveloperControls();
    });
    for (const button of panel.querySelectorAll("[data-developer-export]")) button.addEventListener("click",()=>{
        const group = button.dataset.developerExport;
        if (!developerTool(group)) return;
        const {beach,weather,clock} = getApplicationEnvironment();
        const resources = group!=="weather" && developerTool("performance") ? performance.getEntriesByType("resource") : null;
        const report = {schemaVersion:1,capturedAtMs:Date.now(),observer:beach && {
            latitude:beach.latitude,longitude:beach.longitude,name:beach.name},clock,
            solar:liveSkyController?.getSolarDiagnostics(),
            rendering:liveSkyController?.getRenderingStatus(),
            atmosphericCloudMode:appState.settings.atmosphericCloudRendering,
            parameters:{cloudExposureMatchingPercent:liveSkyController?.getCloudExposureMatching() || null},
            satellite:liveSkyController?.getSatelliteDelivery(beach),
            cloudGeometry:group==="research" && developerTool("satellite") ?
                liveSkyController?.getCloudGeometryAudit() : null,
            reconstruction:group==="research" && developerTool("satellite") ?
                liveSkyController?.getExperimentalCloudDiagnostics() : null,
            forecast:developerTool("weather") && weather ? {
                cloudCover:weather.cloudCover,weatherCode:weather.weatherCode
            } : null,
            performance:resources ? {resourceEntries:resources.length,
                reportedTransferBytes:resources.reduce((sum,entry)=>sum+(entry.transferSize || 0),0),
                javascriptHeapBytes:performance.memory?.usedJSHeapSize ?? null,
                device:liveSkyController?.getDeviceDiagnostics()} : null};
        const selection = group==="research" ? report : {
            schemaVersion:report.schemaVersion,capturedAtMs:report.capturedAtMs,observer:report.observer,
            clock:report.clock,...(group==="weather" ? {forecast:report.forecast,satellite:report.satellite} :
                {performance:report.performance})
        };
        exportDeveloperJson("praias-"+group+"-"+report.capturedAtMs+".json",selection);
    });
    syncDeveloperControls();
}
window.configureExperimentalCloud = config => liveSkyController?.configureExperimentalCloud(config) ?? false;
function updateRefreshDiagnosticLines(node, lines) {
    if (node.children.length === lines.length &&
        lines.every((line, index) => node.children[index].textContent === line)) return;
    node.replaceChildren(...lines.map(line => {
        const row = document.createElement("p");
        row.textContent = line;
        return row;
    }));
}

function satelliteDeliveryFailure(status) {
    if (status === "grid-observation-unavailable") return "satelliteAcquisitionUnavailable";
    if (["grid-endpoint-unavailable", "grid-endpoint-timeout", "grid-empty-response"].includes(status))
        return "satelliteDeliveryFailed";
    if (status && !["grid-unconfigured", "grid-outside-domain", "grid-stale", "grid-ready",
        "grid-idle", "grid-loading", "grid-cancelled"].includes(status)) return "satelliteDecodingFailed";
    return null;
}

function updateExperimentalCloudModeStatus() {
    const node = document.getElementById("experimentalCloudModeStatus");
    if (!node) return;
    const delivery = liveSkyController?.getSatelliteDelivery(getDashboardLocation()) ?? {};
    const {status, extent, observedAtMs, lastSuccessfulObservedAtMs, receivedAtMs,
        maxAgeMs, replay, inUse, forecastValidAtMs} = delivery;
    const age = Number.isFinite(observedAtMs) ? Date.now()-observedAtMs : null;
    const stale = status==="grid-stale" || !replay && age!==null && age>maxAgeMs;
    const failure = satelliteDeliveryFailure(status);
    const key = inUse ? replay ? "atmosphericReplayActive" : "satelliteLive" : failure ?? (
        status==="grid-outside-domain" ? "satelliteOutside" : stale ? "satelliteStale" :
        replay && (status==="grid-ready" || status==="grid-idle") ? "satelliteReplayAvailable" :
        age!==null ? "satelliteAvailable" : status==="grid-loading" ? "satelliteLoading" :
        status==="grid-idle" ? "satelliteUnchecked" :
        "satelliteDisconnected");
    const active = appState.settings.skyEnabled && appState.settings.skyClouds!==false &&
        appState.settings.skyRenderingEngine==="atmospheric" &&
        appState.settings.atmosphericCloudRendering==="reconstructed";
    const value = translate(key) + (active && !inUse ? " " + translate("refreshForecastClouds") : "");
    if (node.textContent!==value) node.textContent = value;

    document.getElementById("satelliteGeometryStatus").textContent =
        active && !inUse && status === "grid-ready" && !stale ? translate("refreshSatelliteGeometryUnavailable") : "";

    const locale = interfaceLocale(appState.settings.language);
    const formatDate = time=>new Date(time).toLocaleString(locale,{timeZone:"UTC"})+" UTC";
    const formatAge = minutes=>new Intl.NumberFormat(locale,
        {style:"unit",unit:"minute",unitDisplay:"short"}).format(minutes);
    const report = [];
    if (failure && inUse) report.push(translate(failure));
    if (failure && stale) report.push(translate("satelliteStale"));
    if (extent) report.push(translate("satelliteMainland"));
    const describeObservation = (label,time)=>translate(label)+" "+formatDate(time)+" ("+
        formatAge(Math.max(0,Math.floor((Date.now()-time)/60000)))+")";
    if (age!==null && (observedAtMs!==lastSuccessfulObservedAtMs || !failure && !stale))
        report.push(describeObservation("satelliteObserved",observedAtMs));
    if ((failure || stale) && Number.isFinite(lastSuccessfulObservedAtMs))
        report.push(describeObservation("satelliteLastSuccessful",lastSuccessfulObservedAtMs));
    if (Number.isFinite(receivedAtMs)) report.push(translate("satelliteRetrieved")+" "+formatDate(receivedAtMs));
    if (replay && Number.isFinite(forecastValidAtMs)) report.push(
        translate(forecastValidAtMs===observedAtMs ? "satelliteReplayBaseline" : "satelliteReplaySharedBaseline")+
        " "+formatDate(forecastValidAtMs));
    updateRefreshDiagnosticLines(document.getElementById("satelliteObservationDetails"), report);
    document.getElementById("satelliteAttribution").hidden = !extent;
}
window.getLiveSkyRenderingDiagnostics = () => liveSkyController?.getRenderingStatus() ?? null;
window.getLiveSkyAppearanceDiagnostics = () => liveSkyController?.getAppearanceDiagnostics() ?? null;
window.getLiveSkySolarDiagnostics = () => liveSkyController?.getSolarDiagnostics() ?? null;
window.getLiveSkyDeviceDiagnostics = () => liveSkyController?.getDeviceDiagnostics() ?? null;

function updateLiveSkyRenderingStatus() {
    const status = window.getLiveSkyRenderingDiagnostics();
    if (!status) return;
    const names = {classic:"skyEngineClassic", enhanced:"skyEngineEnhanced",
        atmospheric:"skyEngineAtmospheric"};
    const effective = translate(names[status.effectiveEngine] ?? "skyEngineInactive");
    const label = translate("skyEngineEffective").replace("{engine}", effective);
    const reason = status.reason ? translate("skyEngineReason-" + status.reason) : "";
    const text = reason ? `${label} · ${reason}` : label;
    for (const node of document.querySelectorAll("#skyEngineStatus, [data-sim-rendering-status]")) {
        if (node.textContent !== text) node.textContent = text;
    }
}
let rainDiagnostics = null;
const skyControlMap = {
    rainMode:["rainMode","value"], rainContrast:["rainContrast","number"],
    rainScale:["rainScale","number"], rainOffset:["rainOffset","number"],
    liveSkyToggle:["skyEnabled","checked"],skyAnimationToggle:["skyAnimation","checked"],
    skyPlanetsToggle:["skyPlanets","checked"],
    skySunToggle:["skySun","checked"],skyMoonToggle:["skyMoon","checked"],
    skySunPositionToggle:["skySunPosition","checked"],
    skyAtmosphereToggle:["skyAtmosphere","checked"],skyCloudsToggle:["skyClouds","checked"],
    skyStarsToggle:["skyStars","checked"],skyStarDensitySelect:["skyStarMagnitude","value"],
    skyConstellationsToggle:["skyConstellations","checked"],
    skySunTooltipsToggle:["skySunTooltips","checked"],
    skyMoonTooltipsToggle:["skyMoonTooltips","checked"],
    skyPlanetTooltipsToggle:["skyPlanetTooltips","checked"],
    skyStarTooltipsToggle:["skyStarTooltips","checked"],
    skyConstellationTooltipsToggle:["skyConstellationTooltips","checked"],
    skySpeedSlider:["skyAnimationSpeed","number"],skyOpacitySlider:["skyPanelOpacity","number"],
    topBarOpacitySlider:["topBarOpacity","number"],
    skyGraphOpacitySlider:["skyGraphOpacity","number"],
    skySceneOpacitySlider:["skySceneOpacity","number"],
    skyRenderingSelect:["skyRendering","value"],
    skyRenderingEngineSelect:["skyRenderingEngine","value"]
};
const dashboardHaloDefaults = {dashboardHaloRadius:4, dashboardHaloIntensity:75, dashboardHaloLayers:2};
const dashboardAppearanceControls = {
    dashboardTextMode:["dashboardTextMode","value"],
    dashboardHaloRadius:["dashboardHaloRadius","number"],
    dashboardHaloIntensity:["dashboardHaloIntensity","number"],
    dashboardHaloLayers:["dashboardHaloLayers","number"]
};

function syncDashboardAppearance() {
    const settings = appState.settings;
    if (!["adaptive-halo","fixed-halo","foreground","original"].includes(settings.dashboardTextMode))
        settings.dashboardTextMode = "foreground";
    for (const [key, maximum, step] of [["dashboardHaloRadius",6,.25], ["dashboardHaloIntensity",100,5]]) {
        const value = Number.isFinite(settings[key]) ? settings[key] : dashboardHaloDefaults[key];
        settings[key] = Math.round(Math.max(0, Math.min(maximum, value)) / step) * step;
    }
    if (![1,2,3].includes(settings.dashboardHaloLayers)) settings.dashboardHaloLayers = dashboardHaloDefaults.dashboardHaloLayers;
    for (const [id,[key]] of Object.entries(dashboardAppearanceControls)) {
        const control = document.getElementById(id);
        if (control) control.value = settings[key];
    }
    const group = document.getElementById("dashboardHaloControls");
    if (group) group.hidden = !settings.dashboardTextMode.endsWith("-halo");
    const radius = document.getElementById("dashboardHaloRadiusValue");
    const intensity = document.getElementById("dashboardHaloIntensityValue");
    if (radius) radius.value = `${settings.dashboardHaloRadius} px`;
    if (intensity) intensity.value = `${settings.dashboardHaloIntensity}%`;
}

function initializeDashboardAppearance() {
    const apply = () => {
        syncDashboardAppearance();
        saveSettings();
        liveSkyController?.setTextAppearance(appState.settings);
    };
    for (const [id,[key,type]] of Object.entries(dashboardAppearanceControls)) {
        const control = document.getElementById(id);
        if (!control) continue;
        control.addEventListener(control.type === "range" ? "input" : "change", () => {
            appState.settings[key] = type === "number" ? Number(control.value) : control.value;
            apply();
        });
    }
    document.getElementById("dashboardHaloDefaults")?.addEventListener("click", () => {
        Object.assign(appState.settings, dashboardHaloDefaults);
        apply();
    });
}

function normalizeSkySettings() {
    const settings=appState.settings;
    if (!["original","symmetrical","offset"].includes(settings.rainMode)) settings.rainMode="symmetrical";
    for (const [key,min,max,fallback] of [["rainContrast",25,150,100],["rainScale",50,200,100],["rainOffset",0,85,55]]) {
        const value = Number.isFinite(settings[key]) ? settings[key] : fallback;
        settings[key] = Math.round(Math.max(min,Math.min(max,value))/5)*5;
    }
    const offsetControl = document.getElementById("rainOffsetRow");
    if (offsetControl) offsetControl.hidden = settings.rainMode !== "offset";
    for (const key of ["rainContrast","rainScale","rainOffset"]) {
        const output = document.getElementById(key+"Value");
        if (output) output.value = settings[key]+"%";
    }
    settings.skyEnabled=settings.skyEnabled !== false;
    for (const key of ["skySun","skySunPosition","skyMoon","skyAtmosphere","skyClouds"]) settings[key]=settings[key] !== false;
    settings.skyPlanets=settings.skyPlanets !== false;
    settings.skyStars=settings.skyStars !== false;
    settings.skyConstellations=settings.skyConstellations === true;
    settings.skySunTooltips=settings.skySunTooltips !== false;
    settings.skyMoonTooltips=settings.skyMoonTooltips !== false;
    settings.skyPlanetTooltips=settings.skyPlanetTooltips !== false;
    settings.skyStarTooltips=settings.skyStarTooltips === true;
    settings.skyConstellationTooltips=settings.skyConstellationTooltips === true;
    if (!["2.5","3.5","4.5","5"].includes(settings.skyStarMagnitude)) settings.skyStarMagnitude="3.5";
    settings.skyAnimation=typeof settings.skyAnimation === "boolean" ? settings.skyAnimation : true;
    settings.skyAnimationSpeed=Number.isFinite(settings.skyAnimationSpeed) ? Math.max(0,Math.min(2,settings.skyAnimationSpeed)) : .2;
    settings.skyPanelOpacity=Number.isFinite(settings.skyPanelOpacity) ? Math.max(0,Math.min(100,settings.skyPanelOpacity)) : 45;
    settings.topBarOpacity = Number.isFinite(settings.topBarOpacity)
        ? Math.round(Math.max(0, Math.min(100, settings.topBarOpacity)))
        : Math.round(settings.skyPanelOpacity);
    settings.skyGraphOpacity=Number.isFinite(settings.skyGraphOpacity) ? Math.max(0,Math.min(100,settings.skyGraphOpacity)) : 85;
    settings.skySceneOpacity=Number.isFinite(settings.skySceneOpacity) ? Math.max(0,Math.min(100,settings.skySceneOpacity)) : 0;
    if (!["revised","baseline"].includes(settings.skyRendering)) settings.skyRendering="revised";
    if (!["classic","enhanced","atmospheric"].includes(settings.skyRenderingEngine)) settings.skyRenderingEngine="classic";
    if (settings.atmosphericCloudRendering!=="reconstructed") settings.atmosphericCloudRendering="standard";
}
function syncSkyControls() {
    normalizeSkySettings();
    syncDashboardAppearance();
    const classic = document.getElementById("classicCloudControls");
    if (classic) classic.hidden = appState.settings.skyRenderingEngine !== "classic";
    const positionRow = document.getElementById("skySunPositionRow");
    if (positionRow) positionRow.hidden = appState.settings.skyRenderingEngine !== "atmospheric";
    const starOptions = document.getElementById("skyStarDisplayOptions");
    if (starOptions) starOptions.hidden = !appState.settings.skyStars;
    syncAtmosphericDisplayControls();
    for (const [id,[key,type]] of Object.entries(skyControlMap)) {
        const node=document.getElementById(id);
        if (node) node[type === "checked" ? "checked" : "value"]=appState.settings[key];
    }
    const speed=document.getElementById("skySpeedValue"), opacity=document.getElementById("skyOpacityValue");
    if (speed) speed.value=String(appState.settings.skyAnimationSpeed);
    const graphOpacity=document.getElementById("skyGraphOpacityValue");
    if (graphOpacity) graphOpacity.value=`${appState.settings.skyGraphOpacity}%`;
    const sceneOpacity=document.getElementById("skySceneOpacityValue");
    if (sceneOpacity) sceneOpacity.value=`${appState.settings.skySceneOpacity}%`;
    if (opacity) opacity.value=`${appState.settings.skyPanelOpacity}%`;
    const topBarOpacity = document.getElementById("topBarOpacityValue");
    if (topBarOpacity) topBarOpacity.value = `${appState.settings.topBarOpacity}%`;
    document.getElementById("applicationHeader")?.style.setProperty(
        "--top-bar-opacity", String(appState.settings.topBarOpacity / 100));
}
function syncAtmosphericDisplayControls() {
    const values = atmosphericDisplay.normalize(appState.settings);
    Object.assign(appState.settings,values);
    const controls = document.getElementById("atmosphericDisplayControls");
    if (controls) controls.hidden = appState.settings.skyRenderingEngine !== "atmospheric";
    const selector=document.getElementById("atmosphericCloudRendering");
    if (selector) selector.hidden=controls.hidden;
    for (const [id,value] of [["atmosphericCloudStandard","standard"],["atmosphericCloudReconstructed","reconstructed"]]) {
        const radio=document.getElementById(id);
        if (radio) radio.checked=(appState.settings.atmosphericCloudRendering??"standard")===value;
    }
    const cloudExposureRow = document.getElementById("cloudExposureMatchingRow");
    cloudExposureRow.hidden = controls.hidden || !developerTool("cloud");
    const experimentalRow = document.getElementById("experimentalCloudRow");
    if (experimentalRow) experimentalRow.hidden = controls.hidden || !developerTool("satellite");
    const exportButton = document.getElementById("experimentalCloudExport");
    if (exportButton) exportButton.disabled=appState.settings.atmosphericCloudRendering!=="reconstructed";
    syncExperimentalParameter(cloudExposureParameter);
    for (const [key,value] of Object.entries(values)) {
        const slider = document.getElementById(key);
        const output = document.getElementById(key+"Value");
        if (slider) slider.value = value;
        if (output) output.value = `${value}%`;
    }
    return values;
}
const cloudExposureParameter = {
    id:"cloudExposureMatching", automatic:0,
    read:()=>liveSkyController?.getCloudExposureMatching() ?? 0,
    write:value=>liveSkyController?.setCloudExposureMatching(value),
    format:value=>`${value}%`
};
function syncExperimentalParameter({id,automatic,read,format}) {
    const value = read();
    document.getElementById(id).value = value;
    document.getElementById(id+"Number").value = value;
    document.getElementById(id+"Value").value = value===automatic ? translate("developerAuto") : format(value);
}
function bindExperimentalParameter(parameter) {
    const {id,automatic,write} = parameter;
    const apply = value=>{
        write(Number.isFinite(value) ? value : automatic);
        syncExperimentalParameter(parameter);
    };
    document.getElementById(id).addEventListener("input",event=>apply(event.target.valueAsNumber));
    document.getElementById(id+"Number").addEventListener("change",event=>apply(event.target.valueAsNumber));
    document.getElementById(id+"Reset").addEventListener("click",()=>apply(automatic));
}
function initializeAtmosphericDisplayControls() {
    const apply = () => {
        const values = syncAtmosphericDisplayControls();
        saveSettings();
        liveSkyController?.setAtmosphericDisplay(values);
    };
    for (const key of Object.keys(atmosphericDisplay.defaults)) {
        const slider = document.getElementById(key);
        slider?.addEventListener("input",() => {
            appState.settings[key] = slider.valueAsNumber;
            apply();
        });
    }
    document.getElementById("atmosphericRestoreDefaults")?.addEventListener("click",() => {
        Object.assign(appState.settings,atmosphericDisplay.defaults);
        liveSkyController?.setCloudExposureMatching(0);
        apply();
    });
    for (const id of ["atmosphericCloudStandard","atmosphericCloudReconstructed"]) {
        const radio=document.getElementById(id);
        radio?.addEventListener("change",()=>{
            if (!radio.checked) return;
            appState.settings.atmosphericCloudRendering=radio.value;
            saveSettings();
            applyLiveSkySettings();
        });
    }
    const replay = document.getElementById("experimentalCloudReplaySelect");
    const exportButton = document.getElementById("experimentalCloudExport");
    const replayImport = document.getElementById("experimentalCloudReplayImport");
    const imported = document.getElementById("experimentalCloudReplayImported");
    const status = document.getElementById("experimentalCloudStatus");
    let lastImport;
    async function selectRecording(source) {
        const version = ++replaySelectionVersion;
        liveSkyController?.configureExperimentalCloud({satelliteGrid:null});
        status.textContent = "";
        if (!source || !developerTool("satellite")) return;
        status.textContent = translate("satelliteReplayLoading");
        try {
            const {loadKnmiReplay} = await import("./knmiReplay.mjs");
            const recording = await loadKnmiReplay(source,getDashboardLocation());
            if (version!==replaySelectionVersion || !developerTool("satellite")) return;
            liveSkyController?.configureExperimentalCloud(recording);
            status.textContent = "";
        } catch {
            if (version!==replaySelectionVersion) return;
            replay.value = "";
            status.textContent = translate("atmosphericReplayUnavailable");
        }
    }
    replay?.addEventListener("change",()=>selectRecording(replay.value==="imported" ? lastImport : replay.value));
    replayImport?.addEventListener("change",()=>{
        const files = Array.from(replayImport.files);
        if (!files.length) return;
        replayImport.value = "";
        lastImport = files.length===1 ? files[0] : files;
        imported.hidden = false;
        replay.value = "imported";
        void selectRecording(lastImport);
    });
    exportButton?.addEventListener("click",()=>{
        const report = liveSkyController?.getExperimentalCloudDiagnostics();
        const status = document.getElementById("experimentalCloudStatus");
        status.textContent = report ? "" : translate("experimentalCloudUnavailable");
        if (!report) return;
        const url = URL.createObjectURL(new Blob([JSON.stringify(report)],{type:"application/json"}));
        const link = document.createElement("a");
        link.href = url;
        link.download = "praias-live-sky-cloud-" + report.evidence.validTimeMs + ".json";
        link.click();
        setTimeout(()=>URL.revokeObjectURL(url),1000);
    });
    bindExperimentalParameter(cloudExposureParameter);
}
function updateLiveSkyDetails(state,inputs) {
    if (!state && currentDashboardData) state = {weather:currentDashboardData.weather,status:currentDashboardData.weatherStatus};
    const details=document.getElementById("liveSkyDetails");
    if (!details) return;
    details.hidden=false;
    const put=(id,value)=>{const node=document.getElementById(id);if(node) node.textContent=value;};
    const percent=value=>Number.isFinite(value) ? `${Math.round(Math.max(0,Math.min(100,value)))}%` : "--";
    put("liveSkyTotal",percent(state?.weather?.cloudCover));
    for (const [id, field] of [["Low","cloudCoverLow"],["Mid","cloudCoverMid"],["High","cloudCoverHigh"]])
        put(`liveSkyCloud${id}`, percent(state?.weather?.[field]));
    put("liveSkyLayers",["cloudCoverLow","cloudCoverMid","cloudCoverHigh"].map(key=>percent(state?.weather?.[key])).join(" / "));
    put("liveSkySun",Number.isFinite(inputs?.solarElevation) ? `${inputs.solarElevation.toFixed(1)}°` : "--");
    const freshness=state?.status?.freshness;
    const label=state?.status?.refreshing && !state.weather ? "weatherLoading" : freshness === "fresh" ? "weatherFresh"
        : freshness === "stale" ? "weatherStale" : freshness === "expired" ? "weatherExpired" : "weatherUnavailable";
    const age=Number.isFinite(state?.status?.ageMs) ? ` · ${Math.floor(state.status.ageMs/60000)} ${translate("skyMinutesOld")}` : "";
    put("liveSkyFreshness",translate(label)+age);
    updateLiveSkyHorizonStatus();
}
let liveSkyHorizonPaint = null;
function updateLiveSkyHorizonStatus() {
    const node = document.getElementById("liveSkyHorizonStatus");
    if (!node) return;
    const {skyEnabled, skyClouds, skyRenderingEngine, language} = appState.settings;
    node.hidden = !skyEnabled || skyClouds === false || skyRenderingEngine === "classic";
    if (node.hidden) return;
    if (!liveSkyHorizonPaint) {
        node.textContent = translate(regionalAtmosphere.supportsMainland(getDashboardLocation()) &&
            getRegionalModelFeedStatus() === "idle" ? "skyHorizonLoading" : "skyHorizonUnavailable");
        return;
    }
    const {provider, product, clouds, profileClouds, kind, validTimeMs} = liveSkyHorizonPaint;
    const valid = new Intl.DateTimeFormat(interfaceLocale(language),{
        dateStyle:"short", timeStyle:"short", timeZone:"UTC"
    }).format(validTimeMs);
    node.textContent = translate(kind === "model" ? "skyHorizonModel" : "skyHorizonSatellite")
        .replace("{source}", `${provider} ${product}`).replace("{valid}", valid)
        .replace("{clouds}", clouds).replace("{winds}", profileClouds);
}
function applyLiveSkySettings() {
    syncSkyControls();
    document.body.dataset.skyEnabled=String(appState.settings.skyEnabled);
    document.body.dataset.skySun=String(appState.settings.skySun);
    document.body.dataset.skySunPosition=String(appState.settings.skySunPosition);
    document.body.dataset.skyMoon=String(appState.settings.skyMoon);
    liveSkyController?.setOptions({...appState.settings, rainDiagnostics});
    updateLiveSkyRenderingStatus();
    updateExperimentalCloudModeStatus();
    syncLiveSkyRegionalFeed();
}
function initializeLiveSky() {
    // Preview documents remove the main controller and supply their own adapter.
    if (typeof createLiveSkyController !== "function") return;
    let wasPreviewing = false;
    liveSkyController=createLiveSkyController({
        subscribe:subscribeApplicationEnvironment,
        onSatelliteStatus:updateExperimentalCloudModeStatus,
        onRenderingStatus:()=>{
            updateLiveSkyRenderingStatus();
            updateExperimentalCloudModeStatus();
        },
        onHorizonPaint(result) {
            liveSkyHorizonPaint = result;
            updateLiveSkyHorizonStatus();
        },
        onState(state, inputs) {
            const preview = liveSkyController.getPreview();
            const weather = state ? state.weather : currentDashboardData?.weather;
            updateLiveSkyDetails(state, inputs);
            updateExperimentalCloudModeStatus();
            updateDashboardCloudSun(weather, preview?.clock);
            updateDashboardWeatherGauges(weather, preview?.clock);
            if (preview || wasPreviewing) updateDashboardConditionText(currentDashboardData, preview);
            wasPreviewing = Boolean(preview);
        },
        onScrub() {
            renderConditionsCelestial(currentDashboardData);
        }
    });
    liveSkyController.configureLiveGrid({
        manifestUrl:"https://praias-clouds.devbillec.workers.dev/grid/v1/manifest",
        extent:{south:37+1/120,north:42-1/120,west:-12+1/120,east:-8-1/120},
        decoders:{"praias-b5c173-planar-gzip-v1":async args=>(await import("./knmiSatelliteGrid.mjs")).decoder(args)},
        maxAgeMs:2700000,refreshMs:300000,cacheFrames:true
    });
    for (const [id,[key,type]] of Object.entries(skyControlMap)) {
        const node=document.getElementById(id);
        if (!node) continue;
        node.addEventListener(node.type === "range" ? "input" : "change",()=>{
            appState.settings[key]=type === "checked" ? node.checked : type === "number" ? Number(node.value) : node.value;
            normalizeSkySettings();saveSettings();applyLiveSkySettings();
            if (["skyEnabled","skySun","skyMoon","skyAtmosphere","skyPlanets","skyStars","skyStarMagnitude","skyConstellations",
                "skySunTooltips","skyMoonTooltips","skyPlanetTooltips","skyStarTooltips","skyConstellationTooltips","skyRenderingEngine"].includes(key) && currentDashboardData)
                renderConditionsCelestial(currentDashboardData);
        });
    }
    initializeDashboardAppearance();
    initializeAtmosphericDisplayControls();
    initializeDeveloperControls();
    const updateRainDiagnostics = () => {
        for (const id of ["rainDiagnosticWindSpeed","rainDiagnosticWindDirection","rainDiagnosticViewAzimuth",
            "rainDiagnosticWindInfluence","rainDiagnosticMaxInclination"]) {
            if (!document.getElementById(id).checkValidity()) return;
        }
        const enabled = document.getElementById("rainDiagnosticEnabled").checked;
        rainDiagnostics = enabled ? {
            enabled:true,
            sky:document.getElementById("rainDiagnosticSky").value,
            precipitation:document.getElementById("rainDiagnosticPrecipitation").value,
            offset:Number(document.getElementById("rainDiagnosticOffset").value),
            windSpeed:Number(document.getElementById("rainDiagnosticWindSpeed").value),
            windDirection:Number(document.getElementById("rainDiagnosticWindDirection").value),
            viewAzimuth:Number(document.getElementById("rainDiagnosticViewAzimuth").value),
            windInfluence:Number(document.getElementById("rainDiagnosticWindInfluence").value),
            maxInclination:Number(document.getElementById("rainDiagnosticMaxInclination").value)
        } : null;
        document.getElementById("rainDiagnosticControls").hidden = !enabled;
        document.getElementById("rainDiagnosticOffsetValue").value =
            document.getElementById("rainDiagnosticOffset").value+"%";
        applyLiveSkySettings();
    };
    for (const id of ["rainDiagnosticEnabled","rainDiagnosticSky","rainDiagnosticPrecipitation","rainDiagnosticOffset",
        "rainDiagnosticWindSpeed","rainDiagnosticWindDirection","rainDiagnosticViewAzimuth",
        "rainDiagnosticWindInfluence","rainDiagnosticMaxInclination"]) {
        document.getElementById(id).addEventListener("input", updateRainDiagnostics);
    }
    document.getElementById("rainDefaults").addEventListener("click", () => {
        Object.assign(appState.settings,{rainMode:"symmetrical",rainContrast:100,rainScale:100,rainOffset:55});
        syncSkyControls();
        saveSettings();
        applyLiveSkySettings();
    });
    applyLiveSkySettings();
}

//--------------------------------------------------
// User Interface
//--------------------------------------------------

const regionSelect =
    document.getElementById("regionSelect");

const areaSelect =
    document.getElementById("areaSelect");

const beachSelect =
    document.getElementById("beachSelect");


const regionSpan =
    document.getElementById("region");

const municipalitySpan =
    document.getElementById("municipality");

const districtSpan =
    document.getElementById("district");

const latitudeSpan =
    document.getElementById("latitude");

const longitudeSpan =
    document.getElementById("longitude");



//--------------------------------------------------
// Favorite Beach Control
//--------------------------------------------------

const favoriteBeachButton =
    document.getElementById(
        "favoriteBeachButton"
    );


const favoriteBeachSelect =
    document.getElementById(
        "favoriteBeachSelect"
    );


//--------------------------------------------------
// Pages
//--------------------------------------------------

const dashboardPage =
    document.getElementById("dashboardPage");

const beachesPage =
    document.getElementById("beachesPage");

const settingsPage =
    document.getElementById("settingsPage");


//--------------------------------------------------
// Navigation
//--------------------------------------------------

const dashboardNavButton =
    document.getElementById("dashboardNavButton");

const beachesNavButton =
    document.getElementById("beachesNavButton");

const settingsNavButton =
    document.getElementById("settingsNavButton");


//--------------------------------------------------
// Settings Controls
//--------------------------------------------------

const temperatureUnitSelect =
    document.getElementById(
        "temperatureUnitSelect"
    );

const windSpeedUnitSelect =
    document.getElementById(
        "windSpeedUnitSelect"
    );

const waveHeightUnitSelect =
    document.getElementById(
        "waveHeightUnitSelect"
    );

const distanceUnitSelect = document.getElementById("distanceUnitSelect");
const pressureUnitSelect = document.getElementById("pressureUnitSelect");

const startupPageSelect =
    document.getElementById(
        "startupPageSelect"
    );

const startupBeachSelect =
    document.getElementById(
        "startupBeachSelect"
    );


const languageSelect =
    document.getElementById(
        "languageSelect"
    );


const textSizeSlider =

    document.getElementById(

        "textSizeSlider"

    );


//--------------------------------------------------
// Settings Storage
//--------------------------------------------------

const SETTINGS_STORAGE_KEY =
    nationalPreviewStorageKey("praiasDePortugalSettings");

const BEACH_STORAGE_KEY =
    useCataloguePreview ? "praiasDePortugalCataloguePreviewSelectedBeach" : nationalPreviewStorageKey("praiasDePortugalSelectedBeach");

const FAVORITES_STORAGE_KEY =
    useCataloguePreview ? "praiasDePortugalCataloguePreviewFavorites" : nationalPreviewStorageKey("praiasDePortugalFavorites");

const RECENT_BEACHES_STORAGE_KEY =
    useCataloguePreview ? "praiasDePortugalCataloguePreviewRecentBeaches" : nationalPreviewStorageKey("praiasDePortugalRecentBeaches");
const RECENT_BEACH_LIMIT = 6;


//==================================================
// LANGUAGE SYSTEM
//==================================================

const translations = {

    //--------------------------------------------------
    // English
    //--------------------------------------------------

    en: {
        liveSky: "Live sky — celestial and atmospheric",
        liveSkyEnable: "Enable",
        celestial: "Celestial", celestialReadings: "Paths and times", showSun: "Show Sun", showMoon: "Show Moon",
        showSunPosition: "Show faint Sun position marker",
        atmospheric: "Atmospheric", atmosphericBackground: "Daylight and twilight background",
        clouds: "Clouds", showClouds: "Show clouds",
        showPlanets: "Show planets",
        showStars: "Show stars",
        showConstellations: "Show constellation lines",
        showCelestialTooltip: "Show tooltip",
        starDensity: "Star density",
        starDensitySparse: "Sparse",
        starDensityNormal: "Normal",
        starDensityDense: "Dense",
        starDensityVeryDense: "Very dense",
        enableLiveSky: "Enable Live sky",
        skyConditions: "Sky conditions",
        uvDailyPeak: "UV daily peak", uvClearSkyPeak: "UV clear-sky peak",
        cloudSourceEcmwf: "ECMWF via Open-Meteo",
        cloudSourceFallback: "Best Match via Open-Meteo",
        pressureShort: "Pressure", cloudLow: "Low cloud", cloudMid: "Mid cloud", cloudHigh: "High cloud",
        cloudSun: "Cloud cover", cloudCoverLabel: "Cloud cover", solarIrradiance: "Solar irradiance", daylightDuration: "Daylight", airQualityIndex: "Air Quality Index", surfLabel: "Surf", swellLabel: "Swell",
        skyCloudTotal: "Total cloud",
        skyCloudLayers: "Low / mid / high",
        currentConditions: "Current conditions",
        textForecast: "Text forecast",
        closeForecast: "Close",
        skySun: "Sun elevation",
        skyFreshness: "Data status",
        skyAnimation: "Animate clouds",
        skySpeed: "Animation speed (0–2)",
        dashboardTextAppearance: "Dashboard text appearance",
        dashboardForegroundMode: "Foreground treatment",
        dashboardAdaptiveHalo: "Adaptive halo",
        dashboardFixedHalo: "Fixed halo",
        dashboardAdaptiveForeground: "Adaptive foreground color",
        dashboardOriginalColors: "Fixed colors",
        dashboardHaloRadiusLabel: "Halo radius",
        dashboardHaloIntensityLabel: "Halo intensity",
        dashboardHaloLayersLabel: "Overlapping halos",
        dashboardHaloSingle: "Single",
        dashboardHaloDouble: "Double",
        dashboardHaloTriple: "Triple",
        dashboardRestoreHaloDefaults: "Restore halo defaults",
        opacitySettings: "Opacity",
        skyOpacity: "Panel opacity",
        topBarOpacity: "Top bar opacity",
        skySceneOpacity: "Sky panel opacity",
        skyGraphOpacity: "Graph opacity",
        skyStyle: "Cloud style",
        skyRenderingEngine: "Sky Rendering Engine",
        skyEngineClassic: "Classic",
        skyEngineEnhanced: "Enhanced",
        skyEngineAtmospheric: "Atmospheric",
        atmosphericAdvancedSettings: "Advanced settings",
        atmosphericHighlightCompression: "Sky highlight compression",
        cloudExposureMatching: "Cloud exposure matching",
        experimentalCloud: "Cloud rendering comparison",
        experimentalCloudEstablished: "Established rendering",
        experimentalCloudTrial: "Experimental rendering",
        experimentalCloudApplied: "Experimental rendering inputs applied.",
        experimentalCloudReplay: "Recorded satellite geometry over the current forecast.",
        experimentalCloudBaseline: "Showing established cloud rendering while experimental inputs are unavailable.",
        experimentalCloudExport: "Export cloud diagnostics (JSON)",
        experimentalCloudUnavailable: "Open the dashboard with Atmospheric clouds enabled and try again.",
        atmosphericHighlightCompressionHelp: "Softens the brightest sky colours. At 0%, this adjustment is off.",
        atmosphericBrightness: "Overall sky brightness",
        atmosphericBrightnessHelp: "Adjusts how bright the sky appears throughout the day.",
        atmosphericTwilight: "Twilight compensation",
        atmosphericTwilightHelp: "Adjusts how slowly the sky fades as the sun approaches and passes the horizon.",
        atmosphericLateTwilight: "Late twilight compensation",
        atmosphericLateTwilightHelp: "Adjusts sky brightness as nautical twilight ends.",
        atmosphericSaturation: "Colour saturation",
        atmosphericSaturationHelp: "Adjusts the strength of the sky colours while preserving luminance.",
        atmosphericRestoreDefaults: "Restore research defaults",
        skyEngineEffective: "Effective engine: {engine}",
        skyEngineInactive: "Inactive",
        "skyEngineReason-clouds-hidden": "Clouds are hidden",
        "skyEngineReason-sky-disabled": "Live Sky is off",
        "skyEngineReason-scene-unavailable": "Sky scene unavailable",
        "skyEngineReason-rain-diagnostics": "Rain diagnostics are active",
        "skyEngineReason-renderer-unavailable": "Rendering engine unavailable",
        "skyEngineReason-data-unavailable": "Cloud data unavailable",
        "skyEngineReason-loading": "Preparing cloud rendering",
        "skyEngineReason-asset-failed": "Cloud textures unavailable",
        "skyEngineReason-draw-failed": "Cloud rendering failed",
        skyHorizonLoading: "Loading regional cloud model…",
        skyHorizonUnavailable: "Regional horizon data unavailable. Local conditions only.",
        skyHorizonModel: "{source} forecast · {valid} UTC · {clouds} horizon clouds drawn · {winds} with altitude winds",
        skyHorizonSatellite: "{source} observation · {valid} UTC · {clouds} horizon clouds drawn · {winds} with altitude winds",
        skyComposite: "Composite",
        skyPatches: "Individual patches",
        weatherFresh: "Fresh",
        skyMinutesOld: "min old",


        // Navigation

        dashboard: "Dashboard",
        weatherLoading: "Loading weather…",
        refreshDataButton: "Refresh data",
        refreshWeatherUnavailable: "Weather unavailable",
        refreshWeatherFailed: "Weather check failed",
        refreshWeatherRetained: "Weather check failed, showing data fetched at",
        refreshWeatherChecked: "Weather checked at",
        refreshModelUnchanged: "model time unchanged",
        refreshMarineUnavailable: "Marine data unavailable",
        refreshMarineLoading: "Checking marine data…",
        refreshMarineFailed: "Marine check failed",
        refreshMarineRetained: "Marine check failed, showing data fetched at",
        refreshMarineUpdated: "Marine refreshed at",
        refreshTideRecalculated: "tide recalculated",
        weatherUnavailable: "Weather unavailable",
        weatherExpired: "Weather expired",
        weatherStale: "stale",
        weatherRefreshFailed: "Weather refresh failed; showing the last valid conditions when available.",
        marineLoading: "Loading sea conditions…",
        marineUnavailable: "Sea conditions unavailable",
        marineGridConcern: "The model grid may be too far offshore or separated from this beach by land.",
        chartOffshoreReference: "Offshore marine forecast",
        offshoreSurfaceTemperature: "Modelled sea surface temperature",
        offshoreWaveHeight: "Offshore wave height",
        offshoreModelSeaLevel: "Offshore model sea level",
        marineRetained: "Showing the last successful sea data",
        dashboardAir: "Air",
        dashboardSea: "Sea",
        airTemperature: "Air temperature",
        feelsLikeLabel: "Feels like",
        windLabel: "Wind",
        directionFrom: "From",
        directionToward: "Towards",
        windGustsLabel: "gusts",
        waterTemperature: "Water temperature",
        dashboardCharts: "Forecast graphs",
        chartWindow: "Days shown",
        chartPrevious: "Previous day",
        chartNext: "Next day",
        chartToday: "Today",
        chartNow: "Now",
        chartAtmospheric: "Atmospheric & Wind",
        chartMarine: "Marine & Surf",
        chartNoData: "No data in this date range",
        chartGusts: "Gusts",
        surfHeight: "Surf height",
        surfPeriod: "Period",
        visibilityLabel: "Visibility",
        solarDailyEnergy: "Daily solar energy", solarClearSky: "Clear sky", solarForecast: "Forecast",
        sunshineToday: "Sunshine today",
        sunshineForecastHour: "Sunshine this hour",
        skyPreviewTime: "Sky preview time",
        skyPreviewNow: "Now",
        skyPreviewForecast: "Forecast",
        dashboardReadings: "Dashboard data",
        dashboardReadingsAll: "All",
        dashboardPrimaryReading: "Primary reading",
        dashboardReadingAlways: "Always visible",
        dashboardReadingExpanded: "On expand",
        dashboardReadingHidden: "Hidden",
        dashboardReadingReset: "Reset to default",
        coastalFogLabel: "Coastal fog and mist",
        skyView: "Sky view",
        uvGaugeLabel: "UV gauge",
        sunTrajectory: "Sun trajectory",
        moonTrajectory: "Moon trajectory",
        sunRiseSet: "Sunrise / Sunset",
        moonRiseSet: "Moonrise / Moonset",
        solarMeridian: "Solar meridian",
        lunarMeridian: "Lunar meridian",
        currentTemperature: "Current temperature",
        temperatureRangeLabel: "Temperature range",
        humidityReading: "Relative humidity",
        windSpeedLabel: "Wind speed",
        directionLabel: "Direction",
        airQuality: "Air quality",
        airQualityDetails: "Details",
        airQualityData: "Air quality data",
        europeanAqi: "European AQI",
        aqiShortLabel: "AQI",
        pm25Label: "PM₂.₅",
        pm10Label: "PM₁₀",
        saharanDust: "Sahara",
        barometricPressure: "Barometric pressure",
        pressureUnits: "Barometric pressure",
        lightning: "Lightning",
        lightningUnavailable: "Lightning data unavailable",
        lightningCurrent: "Current lightning data",
        lightningDelayed: "Delayed lightning data",
        lightningStale: "Stale lightning data",
        lightningTimestamps: "Published {source} · Retrieved {provider}",
        lightningLatestInSnapshot: "Latest detection {time}",
        lightningEmptySnapshot: "Snapshot contains no detections",
        lightningCoverageUnknown: "Coverage unknown",
        lightningLastFailure: "Attempt at {time} failed ({error})",
        lightningFetchFailed: "request failed",
        lightningHttpFailed: "HTTP {status}",
        lightningTimeout: "timed out",
        lightningInvalidData: "invalid or older snapshot",
        lightningChecking: "Checking lightning data…",
        lightningLocalWaiting: "Lightning · waiting for the local IPMA collector",
        lightningLocalUpdated: "IPMA lightning · data updated {time}",
        lightningLocalStale: "IPMA lightning · stale data from {time}",
        lightningRadius: "Radius from selected location",
        lightningWindow: "Lookback period",
        lightningFeed: "Lightning source",
        lightningShowMap: "Show on map",
        lightningMapTitle: "Lightning map",
        lightningMapClose: "Close",
        lightningCloudflareUnavailable: "IPMA via Cloudflare (unavailable)",
        lightningMapLoading: "Loading map",
        lightningMapUnavailable: "The lightning map is unavailable.",
        lightningLoadSample: "Load lightning sample",
        lightningClearSample: "Clear sample",
        lightningSample: "Sample data",
        lightningOneDetection: "1 detection",
        lightningDetections: "{count} detections",
        lightningSummary: "{count} within {radius} km in the last {minutes} min",
        lightningNearest: "Nearest",
        lightningLatest: "Most recent",
        seaLevelPressure: "Sea-level pressure",
        pressureTrendLabel: "Three-hour trend",
        pressureSteady: "Steady over 3 h",
        pressureRising: "Rising",
        pressureFalling: "Falling",
        pressureOverThreeHours: "over 3 h",
        currentSpeedLabel: "Current speed",
        currentDirectionLabel: "Current direction",
        tideHeightLabel: "Tide height",
        tideTrendLabel: "Rising or falling",
        aqiGood: "Good",
        aqiFair: "Fair",
        aqiModerate: "Moderate",
        aqiPoor: "Poor",
        aqiVeryPoor: "Very poor",
        aqiExtremelyPoor: "Extremely poor",
        airQualityLoading: "Checking air quality…",
        airQualityUnavailable: "Air quality unavailable",
        airQualityRetained: "Showing the last successful air quality reading",
        airQualityRetainedAt: "Air quality check failed, showing data from",
        airQualityChecked: "Air quality checked at",
        rainChanceSixHours: "{probability} probability of rain next 6h",
        primarySwell: "Swell",
        windWaves: "Wind waves",
        chartRain: "Rain",
        chartRainChance: "Rain chance",
        chartRainfall: "Rainfall",
        tideLabel: "Tide",
        previousTide: "Previous",
        nextTide: "Next",
        highTide: "High tide",
        lowTide: "Low tide",
        tideRising: "Rising",
        tideFalling: "Falling",
        tideSteady: "Steady",
        weatherFreezingDrizzle: "Freezing drizzle",
        weatherFreezingRain: "Freezing rain",
        weatherSnowGrains: "Snow grains",
        weatherSnowShowers: "Snow showers",
        weatherUnknown: "Conditions unavailable",

        beaches: "Beaches",
        findOnMap: "Browse on map",
        mapOfBeaches: "Map of beaches",
        mapLoading: "Loading map…",
        mapUnavailable: "The map could not load.",
        mapTilesUnavailable: "Some map tiles could not load. Beach pins are still available.",
        mapRetry: "Retry map",
        mapSelectBeach: "Select beach",
        nearbyBeaches: "Browse nearby",
        nearbyOriginLabel: "Choose starting point",
        nearbyUseLocation: "Use my location",
        nearbyUseBeach: "Use selected beach",
        nearbyPickPoint: "Pick on map",
        nearbyUseMapCentre: "Use map centre",
        nearbyCancelPick: "Cancel",
        nearbyPickInstructions: "Tap the map to set the starting point, or pan to the point and use the map centre.",
        nearbyLocating: "Finding your location…",
        nearbyDeviceLocation: "Device location",
        nearbyMapLocation: "Map location",
        nearbyLocationDenied: "Location permission was denied. Pick a point on the map or use the selected beach.",
        nearbyLocationUnavailable: "Current location is unavailable. Pick a point on the map or use the selected beach.",
        nearbyLocationTimedOut: "Your location took too long to resolve. Try again or choose another starting point.",
        nearbyMeasure: "Measure",
        distanceUnits: "Distance", distanceKilometres: "Kilometres", distanceMiles: "Miles",
        nearbyTimeLimit: "Maximum driving time (min)",
        nearbyDistanceLimit: "Maximum driving distance ({unit})",
        nearbyRoutingPrivacy: "Searching sends your starting point to the routing service. Times are estimates without live traffic.",
        nearbySearch: "Search",
        nearbyRoutingCredit: "Routing by FOSSGIS",
        nearbyReportMapIssue: "Report a map issue",
        nearbyOpenInMaps: "Open in Maps",
        nearbyInvalidLimit: "Enter a valid driving limit.",
        nearbyNoResults: "No beaches found within this driving limit.",
        nearbyRouting: "Calculating driving routes…",
        nearbyRoutingUnavailable: "Driving estimates are unavailable. Try again.",
        nearbyNoRoutes: "No driving routes found to these beaches.",
        nearbySomeRoutesMissing: "Some beaches have no driving route.",
        settings: "Settings",

        // Dashboard

        noBeachSelected: "No beach selected",
        beachAttributes: "Attributes",
        beachAttributesValidFor: "Valid for",
        beachAttributeWater: "Water type",
        beachAttributeSeason: "Bathing season",
        beachAttributeSupervision: "Supervision",
        beachAttributeBlueFlag: "Blue Flag",
        beachAttributeParking: "Parking",
        beachAttributeBeachParking: "Beach parking",
        beachAttributeToilets: "Toilets",
        beachAttributeShowers: "Showers",
        beachAttributeFirstAid: "First aid",
        beachAttributeBeachSupport: "Beach support facilities",
        beachAttributeBathingSupport: "Bathing support facilities",
        beachAttributeBeachAccessibility: "Accessible beach",
        beachAttributeAmphibiousChair: "Amphibious chair",
        beachAttributeAnnualWaterQuality: "Annual water quality",
        beachAttributeFood: "Food and drink",
        beachAttributeSurfSchools: "Surf schools",
        beachAttributeNaturism: "Naturism",
        beachFoodRestaurant: "Restaurant",
        beachFoodCafe: "Café",
        beachFoodSnackBar: "Snack bar",
        beachFoodKiosk: "Kiosk",
        beachFoodBar: "Bar",
        beachFoodFastFood: "Fast food",
        beachFoodPub: "Pub",
        beachFoodBeerGarden: "Beer garden",
        beachFoodIceCream: "Ice cream",
        beachFoodCourt: "Food court",
        beachAttributeVerified: "Verified",
        beachAttributeUnverified: "Unverified",
        beachAttributeMoreListings: "More listings",
        beachListingSchoolLocation: "Mapped school location",
        beachFoodBeachside: "Beachside",
        beachFoodNearby: "Nearby",
        beachFoodYearRound: "Year-round",
        beachFoodWinterService: "Winter service · check closures",
        beachNaturismCustomary: "Customary use",
        beachNaturismOfficial: "Official designation",
        beachNaturismOfficialNearby: "Official naturist beach nearby",
        beachAttributeQualityExcellent: "Excellent",
        beachAttributeQualityGood: "Good",
        beachAttributeQualitySufficient: "Sufficient",
        beachAttributeQualityPoor: "Poor",
        beachAttributeApaListed: "Listed by APA",
        beachAttributeAccessibleParking: "Accessible parking",
        beachAttributeUnknown: "Unknown",
        beachAttributeYes: "Yes",
        beachAttributeNo: "No",
        beachAttributeSouthSection: "South section",
        beachSurfOutsideBathingSeason: "Outside the bathing season",
        beachAttributeCoastal: "Coastal",
        beachAttributeTransitional: "Transitional",
        beachAttributeCoastalOrTransitional: "Coastal or transitional",
        beachAttributeSeasonal: "During the published bathing season",
        beachAttributeSupervisedInSeason: "Yes (During Bathing Season)",
        beachAttributeSharedWater: "Shared bathing water",
        beachAttributeAwarded: "Awarded",
        beachAttributeReported: "Reported in",
        beachAttributeSources: "Sources",
        beachAttributeWaterSource: "APA beach profile",
        beachAttributeSeasonSource: "Bathing season",
        beachAttributeBlueFlagSource: "Blue Flag award",
        beachAttributeParkingSource: "Parking and access",
        beachAttributeFacilitiesSource: "APA facility profile",
        beachAttributeQualitySource: "APA annual water quality",
        beachFilters: "Attribute filters",
        beachFiltersActive: "· Active",
        beachFilterFacilities: "Facilities and access",
        beachFilterBathingSeason: "Bathing season and supervision",
        beachFilterPublishedSeason: "Published bathing season",
        beachFilterQualityExcellent: "Excellent annual water quality",
        beachFilterQualityGood: "Good annual water quality",
        beachFilterQualitySufficient: "Sufficient annual water quality",
        beachFilterQualityPoor: "Poor annual water quality",
        beachFilterYearRoundRestaurant: "Year-round restaurant",
        beachFilterBeachsideFood: "Food at the beach",
        beachFilterNearbyFood: "Food nearby",
        beachFilterNaturism: "Naturism at or near the beach",
        beachFilterSupervisionCondition: "Seasonally supervised",
        beachFilterAwards: "Awards",
        beachFilterWaterQuality: "Water type and quality",
        beachFilterTransitional: "Estuary / river mouth",
        beachFilterIndifferent: "Indifferent",
        beachFilterInclude: "Include",
        beachFilterExclude: "Exclude",
        beachFilterMatching: "Beaches shown",
        beachFilterConfirmed: "confirmed matches",
        beachFilterUncertain: "kept with unknown values",
        beachFilterRemoved: "filtered out",
        beachFilterReset: "Reset filters",
        beachProfiles: "Profiles",
        beachCertainty: "Attribute certainty",
        includeUnknown: "Include unknowns",
        confirmedOnly: "Confirmed only",
        collapseBeachFilters: "Collapse all",
        beachFilterNaturismGroup: "Naturism",
        beachFilterActivitiesAndNaturism: "Recreation and amenities",
        beachProfileChoose: "Choose a profile",
        beachProfileApply: "Apply",
        beachProfileName: "Name",
        beachProfileSaveHeading: "Save Profile",
        beachProfileSave: "Save",
        beachProfileUpdate: "Update",
        beachProfileDelete: "Delete",
        beachProfileNameRequired: "Enter a profile name.",
        beachProfileReplaceQuestion: "Replace this profile?",
        beachProfileDeleteQuestion: "Delete this profile?",
        beachProfileReplace: "Replace",
        beachProfileCancel: "Cancel",
        beachProfileSaved: "Profile saved.",
        beachProfileUpdated: "Profile updated.",
        beachProfileDeleted: "Profile deleted.",
        beachProfileApplied: "Profile applied.",
        beachProfileStorageError: "Profiles could not be saved on this device.",

        ipmaWarnings: "IPMA warnings",
        ipmaOfficialWarnings: "Official IPMA warnings",
        ipmaWarningsLoading: "Checking IPMA warnings…",
        ipmaWarningsIssued: "IPMA warnings issued for this district",
        noIpmaWarnings: "No current or upcoming IPMA warnings",
        ipmaWarningsUnavailable: "IPMA warnings unavailable",
        ipmaWarningsRetained: "IPMA check failed. Showing previously fetched warnings.",
        ipmaWarningsUnmapped: "IPMA warnings not available for this location",
        ipmaYellow: "Yellow warning",
        ipmaOrange: "Orange warning",
        ipmaRed: "Red warning",
        ipmaUpcoming: "Upcoming",
        ipmaActive: "Active",

        currentConditions: "Current Conditions",

        airLabel: "🌡 Air",
        seaLabel: "🌊 Sea",
        windLabel: "🌬 Wind",
        swellLabel: "🌊 Swell",
        tideLabel: "🌙 Tide",
        uvLabel: "☀ UV",

        // Beach selection

        selectBeach: "Select Beach",
        searchBeaches: "Search by beach name",
        browseForBeaches: "Browse for beaches",
        beachFilterPhysicalMatching: "Physical places shown",
        beachNaturismOfficial: "Official naturist designation",
        beachNaturismCustomary: "Documented customary naturism",
        "beachFilterParentOnly": "whole-beach matches shown separately",
        "beachWaterQuality": "Bathing water quality",
        "beachQualityUnavailable": "Unavailable",
        "beachQualityProvenance": "Monitored water and source",
        "beachQualityYearUnavailable": "Classification unavailable for {year}",
        "beachQualityPartialYear": "Some monitored waters lack a {year} classification",
        "beachQualityStreak": "{grade} for {count} consecutive years",
        "beachQualityMixed": "Classifications vary across monitored waters",
        "beachQualityYearCount": "{count} reporting years",
        "beachListingRadius": "Nearby distance",
        "beachListingStraightLine": "Straight-line distances from the beach pin.",
        "beachListingSearchMap": "Search map",
        "beachListingCoverageLimit": "The mapped dataset only extends to {distance} m.",
        "beachListingDocumentedServices": "Independently documented services (separate from mapped results)",
        "beachListingMappedCount": "mapped",
        "beachListingNoCoverage": "This release has no mapped source coverage for this listing type here.",
        "beachListingUnavailable": "Nearby listings couldn’t load.",
        "beachListingLoadingExtension": "Loading mapped food and drink beyond 500 m.",
        "beachListingExtensionUnavailable": "Mapped food and drink beyond 500 m couldn’t load.",
        "beachNationalEvidence": "Beach evidence and sources",
        "beachAnnualHistory": "Annual bathing-water classifications",
        "beachQualityNoData": "No data available",
        "beachEvidencePage": "Page",
        "beachMappedFood": "Mapped food and drink nearby",
        "beachMappedSurf": "Mapped surf schools nearby",
        "beachNoMappedListings": "No mapped establishments within this distance.",
        "beachPhysicalEnvironment": "Physical environment",
        "beachRegulatoryCategory": "Regulatory bathing-water category",
        "beachTidalInfluence": "Tidal influence",
        "beachSalinity": "Salinity",
        "beachProvisionalEvidence": "Provisional",
        "beachHydrologyEvidence": "Water environment evidence",
        "beachEvidenceAttributes": "Resolved beach attributes",
        "beachEvidenceNotApplicable": "Not applicable",
        "beachEvidenceMissing": "No resolved evidence in this release",
        "beachConflictingEvidence": "Conflicting evidence",
        "beachSurfaceEvidence": "Surface evidence",
        beachAttributeSurface: "Beach surface",
        beachAttributeOtherAwards: "Other awards",
        beachAttributeAccessDetails: "Accessibility features",
        beachAttributeAmenities: "Amenities and features",
        beachSurfaceSand: "Sand",
        beachSurfacePebbles: "Pebbles",
        beachSurfaceRock: "Rock",
        beachSurfaceGravel: "Gravel",
        beachSurfaceShingle: "Shingle",
        beachSurfaceGrass: "Grass",
        "beachPointEvidence": "Representative point",
        beachVerifiedPointEvidence: "Representative point manually verified",
        beachOriginalPointEvidence: "Original representative point source",
        "beachEvidenceSource": "Source record",
        "beachEvidenceSources": "Sources",
        "beachEvidenceLoading": "Loading beach evidence",
        "beachEvidenceUnavailable": "Beach evidence unavailable. Close and reopen to retry",
        "beachResolved-goldQuality": "Gold Quality award",
        "beachResolved-zeroPollution": "Zero Pollution award",
        "beachResolved-accessibleBeachAward": "Accessible Beach award",
        "beachResolved-accessibleAccess": "Accessible route",
        "beachResolved-accessibleRamp": "Accessible ramp",
        "beachResolved-accessibleToilets": "Accessible toilets",
        "beachResolved-bar": "Bar",
        "beachResolved-barbecue": "Barbecue",
        "beachResolved-changingRooms": "Changing rooms",
        "beachResolved-grassArea": "Grass area",
        "beachResolved-picnicArea": "Picnic area",
        "beachResolved-playground": "Playground",
        "beachResolved-waterSports": "Water sports",
        "beachResolved-outdoorSportsArea": "Outdoor sports area",
        "beachResolved-tables": "Tables",
        "beachResolved-localWeir": "Local weir",
        browseSelectRegion: "Select a region", browseSelectArea: "Select an area", browseSelectBeach: "Select a beach",
        beachCatalogueScope: "Browse scope",
        catalogueStartupFailed: "The beach catalogue could not load.",
        catalogueRetryLabel: "Retry",
        gpsUseLocation: "Use current GPS location",
        gpsLocating: "Finding your location…",
        gpsDenied: "Location permission denied. Allow location access in your browser and try again.",
        gpsUnavailable: "Unable to get your location. Please try again.",
        gpsLastFix: "The dashboard is still showing the last accepted GPS position.",
        gpsUnchanged: "The new GPS reading is close to the position already shown.",
        catalogueMainlandFallback: "Open the mainland catalogue",
        startupBeachUnavailable: "Saved beach unavailable in this catalogue",
        beachCatalogueAll: "All Portugal",
        beachCatalogueMainlandCoastal: "Mainland coastal",
        beachCatalogueMainlandInland: "Mainland inland",
        beachCatalogueAzores: "Azores",
        beachCatalogueMadeira: "Madeira",
        recentBeaches: "Recent beaches",
        clearRecentBeaches: "Clear all",
        removeRecentBeach: "Remove from recent beaches",
        noBeachMatches: "No matching beaches",

        region: "Region:",
        beachComplex: "Area:",
        beach: "Beach:",
        favorites: "Favorites",
        selectFavorite: "Select Favorite",

        // Beach information

        municipality: "Municipality:",
        district: "District:",
        latitude: "Latitude:",
        longitude: "Longitude:",

        // Settings

        units: "Units",
        unitPreferences: "Unit Preferences",

        temperature: "Temperature:",
        windSpeed: "Wind speed:",
        height: "Height:",

        startup: "Startup",
        startupPage: "Startup page:",
        startupBeach: "Startup location:",

        updateDataOnStartup:
            "Update data when application starts",

        language: "Language:",

        // Unit options

        celsius: "Celsius (°C)",
        fahrenheit: "Fahrenheit (°F)",

        kmh: "km/h",
        knots: "Knots",
        mph: "mph",

        meters: "Meters (m)",
        feet: "Feet (ft)",

        // Startup options

        dashboardOption: "Dashboard",
        beachesOption: "Beaches",

        lastSelectedBeach:
            "Last selected beach",

        // Weather formatter

        relativeHumidity: "RH",
        feelsLike: "Feels like",
        highShort: "H",
        lowShort: "L",

        uvLow: "Low",
        uvModerate: "Moderate",
        uvHigh: "High",
        uvVeryHigh: "Very High",
        uvExtreme: "Extreme",

        weatherClearSky: "Clear sky",
        weatherMainlyClear: "Mainly clear",
        weatherPartlyCloudy: "Partly cloudy",
        weatherOvercast: "Overcast",
        weatherFog: "Fog",
        weatherDrizzle: "Drizzle",
        weatherRain: "Rain",
        weatherSnow: "Snow",
        weatherRainShowers: "Rain showers",
        weatherThunderstorm: "Thunderstorm",
        weatherThunderstormHail:
            "Thunderstorm with hail",

        // Languages

        english: "English",
        portuguese: "Português"

    },


    //--------------------------------------------------
    // Portuguese
    //--------------------------------------------------

    pt: {
        liveSky: "Céu em tempo real — celeste e atmosférico",
        liveSkyEnable: "Ativar",
        celestial: "Celeste", celestialReadings: "Trajetórias e horas", showSun: "Mostrar Sol", showMoon: "Mostrar Lua",
        showSunPosition: "Mostrar marcador discreto da posição do Sol",
        atmospheric: "Atmosférico", atmosphericBackground: "Fundo diurno e crepuscular",
        clouds: "Nuvens", showClouds: "Mostrar nuvens",
        showPlanets: "Mostrar planetas",
        showStars: "Mostrar estrelas",
        showConstellations: "Mostrar linhas das constelações",
        showCelestialTooltip: "Mostrar informação",
        starDensity: "Densidade de estrelas",
        starDensitySparse: "Baixa",
        starDensityNormal: "Normal",
        starDensityDense: "Alta",
        starDensityVeryDense: "Muito alta",
        enableLiveSky: "Ativar céu em tempo real",
        skyConditions: "Condições do céu",
        uvDailyPeak: "Máximo UV diário", uvClearSkyPeak: "Máximo UV com céu limpo",
        cloudSourceEcmwf: "ECMWF via Open-Meteo",
        cloudSourceFallback: "Best Match via Open-Meteo",
        pressureShort: "Pressão", cloudLow: "Nuvens baixas", cloudMid: "Nuvens médias", cloudHigh: "Nuvens altas",
        cloudSun: "Nebulosidade", cloudCoverLabel: "Nebulosidade", solarIrradiance: "Irradiância solar", daylightDuration: "Luz do dia", airQualityIndex: "Índice de qualidade do ar", surfLabel: "Surf", swellLabel: "Ondulação",
        skyCloudTotal: "Nebulosidade total",
        skyCloudLayers: "Baixas / médias / altas",
        currentConditions: "Condições atuais",
        textForecast: "Previsão descritiva",
        closeForecast: "Fechar",
        skySun: "Elevação solar",
        skyFreshness: "Estado dos dados",
        skyAnimation: "Animar nuvens",
        skySpeed: "Velocidade da animação (0–2)",
        dashboardTextAppearance: "Aspeto do texto do painel",
        dashboardForegroundMode: "Tratamento do texto",
        dashboardAdaptiveHalo: "Halo adapt?vel",
        dashboardFixedHalo: "Halo fixo",
        dashboardAdaptiveForeground: "Cor do texto adapt?vel",
        dashboardOriginalColors: "Cores fixas",
        dashboardHaloRadiusLabel: "Raio do halo",
        dashboardHaloIntensityLabel: "Intensidade do halo",
        dashboardHaloLayersLabel: "Halos sobrepostos",
        dashboardHaloSingle: "Simples",
        dashboardHaloDouble: "Duplo",
        dashboardHaloTriple: "Triplo",
        dashboardRestoreHaloDefaults: "Repor valores do halo",
        opacitySettings: "Opacidade",
        skyOpacity: "Opacidade dos painéis",
        topBarOpacity: "Opacidade da barra superior",
        skySceneOpacity: "Opacidade do painel do céu",
        skyGraphOpacity: "Opacidade dos gráficos",
        skyStyle: "Estilo das nuvens",
        skyRenderingEngine: "Motor de renderização do céu",
        skyEngineClassic: "Clássico",
        skyEngineEnhanced: "Avançado",
        skyEngineAtmospheric: "Atmosférico",
        atmosphericAdvancedSettings: "Definições avançadas",
        atmosphericHighlightCompression: "Compressão das altas luzes do céu",
        cloudExposureMatching: "Ajuste da exposição das nuvens",
        experimentalCloud: "Comparação da representação das nuvens",
        experimentalCloudEstablished: "Representação habitual",
        experimentalCloudTrial: "Representação experimental",
        experimentalCloudApplied: "Dados experimentais aplicados à representação das nuvens.",
        experimentalCloudReplay: "Geometria de satélite arquivada sobre a previsão atual.",
        experimentalCloudBaseline: "A mostrar a representação habitual enquanto os dados experimentais estão indisponíveis.",
        experimentalCloudExport: "Exportar diagnóstico de nuvens (JSON)",
        experimentalCloudUnavailable: "Abra o painel com as nuvens do modo Atmosférico ativadas e tente novamente.",
        atmosphericHighlightCompressionHelp: "Suaviza as cores mais luminosas do céu. A 0%, este ajuste está desligado.",
        atmosphericBrightness: "Luminosidade do céu",
        atmosphericBrightnessHelp: "Ajusta a luminosidade aparente do céu ao longo do dia.",
        atmosphericTwilight: "Compensação do crepúsculo",
        atmosphericTwilightHelp: "Ajusta a rapidez com que o céu escurece quando o Sol se aproxima do horizonte e desce abaixo dele.",
        atmosphericLateTwilight: "Compensação do crepúsculo tardio",
        atmosphericLateTwilightHelp: "Ajusta a luminosidade do céu no final do crepúsculo náutico.",
        atmosphericSaturation: "Saturação das cores",
        atmosphericSaturationHelp: "Ajusta a intensidade das cores do céu, preservando a luminância.",
        atmosphericRestoreDefaults: "Repor valores predefinidos de investigação",
        skyEngineEffective: "Motor em uso: {engine}",
        skyEngineInactive: "Inativo",
        "skyEngineReason-clouds-hidden": "Nuvens ocultas",
        "skyEngineReason-sky-disabled": "Céu em direto desativado",
        "skyEngineReason-scene-unavailable": "Vista do céu indisponível",
        "skyEngineReason-rain-diagnostics": "Diagnóstico de chuva ativo",
        "skyEngineReason-renderer-unavailable": "Motor de renderização indisponível",
        "skyEngineReason-data-unavailable": "Dados de nuvens indisponíveis",
        "skyEngineReason-loading": "A preparar a renderização das nuvens",
        "skyEngineReason-asset-failed": "Texturas de nuvens indisponíveis",
        "skyEngineReason-draw-failed": "Falha na renderização das nuvens",
        skyHorizonLoading: "A carregar o modelo regional de nuvens…",
        skyHorizonUnavailable: "Dados regionais do horizonte indisponíveis. Apenas condições locais.",
        skyHorizonModel: "Previsão {source} · {valid} UTC · {clouds} nuvens no horizonte · {winds} com vento em altitude",
        skyHorizonSatellite: "Observação {source} · {valid} UTC · {clouds} nuvens no horizonte · {winds} com vento em altitude",
        skyComposite: "Composto",
        skyPatches: "Nuvens individuais",
        weatherFresh: "Atual",
        skyMinutesOld: "min de idade",


        // Navegação

        dashboard: "Painel",
        weatherLoading: "A carregar…",
        refreshDataButton: "Atualizar dados",
        refreshWeatherUnavailable: "Sem dados meteorológicos",
        refreshWeatherFailed: "Falha na consulta meteorológica",
        refreshWeatherRetained: "Falha na consulta meteorológica, a mostrar dados obtidos às",
        refreshWeatherChecked: "Meteorologia consultada às",
        refreshModelUnchanged: "hora do modelo inalterada",
        refreshMarineUnavailable: "Sem dados marítimos",
        refreshMarineLoading: "A consultar dados marítimos…",
        refreshMarineFailed: "Falha na consulta marítima",
        refreshMarineRetained: "Falha na consulta marítima, a mostrar dados obtidos às",
        refreshMarineUpdated: "Dados marítimos atualizados às",
        refreshTideRecalculated: "maré recalculada",
        weatherUnavailable: "Sem dados meteorológicos",
        weatherExpired: "Dados expirados",
        weatherStale: "desatualizado",
        weatherRefreshFailed: "Falha na atualização; a mostrar as últimas condições válidas quando disponíveis.",
        marineLoading: "A carregar condições do mar…",
        marineUnavailable: "Condições do mar indisponíveis",
        marineGridConcern: "A célula do modelo pode estar demasiado afastada ou separada desta praia por terra.",
        chartOffshoreReference: "Previsão marítima ao largo",
        offshoreSurfaceTemperature: "Temperatura da superfície do mar prevista pelo modelo",
        offshoreWaveHeight: "Altura das ondas ao largo",
        offshoreModelSeaLevel: "Nível do mar ao largo (modelo)",
        marineRetained: "A mostrar os últimos dados do mar disponíveis",
        dashboardAir: "Ar",
        dashboardSea: "Mar",
        airTemperature: "Temperatura do ar",
        feelsLikeLabel: "Sensação térmica",
        windLabel: "Vento",
        directionFrom: "De",
        directionToward: "Para",
        windGustsLabel: "rajadas",
        waterTemperature: "Temperatura da água",
        dashboardCharts: "Gráficos da previsão",
        chartWindow: "Dias apresentados",
        chartPrevious: "Dia anterior",
        chartNext: "Dia seguinte",
        chartToday: "Hoje",
        chartNow: "Agora",
        chartAtmospheric: "Atmosfera e vento",
        chartMarine: "Mar e ondas",
        chartNoData: "Sem dados neste intervalo",
        chartGusts: "Rajadas",
        surfHeight: "Altura das ondas",
        surfPeriod: "Período",
        visibilityLabel: "Visibilidade",
        solarDailyEnergy: "Energia solar diária", solarClearSky: "Céu limpo", solarForecast: "Previsão",
        sunshineToday: "Sol hoje",
        sunshineForecastHour: "Sol nesta hora",
        skyPreviewTime: "Hora da previsão do céu",
        skyPreviewNow: "Agora",
        skyPreviewForecast: "Previsão",
        dashboardReadings: "Dados do painel",
        dashboardReadingsAll: "Todos",
        dashboardPrimaryReading: "Leitura principal",
        dashboardReadingAlways: "Sempre visível",
        dashboardReadingExpanded: "Ao expandir",
        dashboardReadingHidden: "Oculta",
        dashboardReadingReset: "Repor predefinições",
        coastalFogLabel: "Nevoeiro e neblina costeiros",
        skyView: "Vista do céu",
        uvGaugeLabel: "Indicador UV",
        sunTrajectory: "Trajetória do Sol",
        moonTrajectory: "Trajetória da Lua",
        sunRiseSet: "Nascer / Pôr do Sol",
        moonRiseSet: "Nascer / Pôr da Lua",
        solarMeridian: "Meridiano solar",
        lunarMeridian: "Meridiano lunar",
        currentTemperature: "Temperatura atual",
        temperatureRangeLabel: "Intervalo de temperatura",
        humidityReading: "Humidade relativa",
        windSpeedLabel: "Velocidade do vento",
        directionLabel: "Direção",
        airQuality: "Qualidade do ar",
        airQualityDetails: "Detalhes",
        airQualityData: "Dados de qualidade do ar",
        europeanAqi: "Índice europeu de qualidade do ar",
        aqiShortLabel: "IQA",
        pm25Label: "PM₂.₅",
        pm10Label: "PM₁₀",
        saharanDust: "Saara",
        barometricPressure: "Pressão atmosférica",
        pressureUnits: "Pressão atmosférica",
        lightning: "Descargas elétricas",
        lightningUnavailable: "Dados de descargas elétricas indisponíveis",
        lightningCurrent: "Dados de descargas atualizados",
        lightningDelayed: "Dados de descargas atrasados",
        lightningStale: "Dados de descargas desatualizados",
        lightningTimestamps: "Publicado {source} · Recolhido {provider}",
        lightningLatestInSnapshot: "Última deteção {time}",
        lightningEmptySnapshot: "O registo recebido não contém deteções",
        lightningCoverageUnknown: "Cobertura desconhecida",
        lightningLastFailure: "Tentativa às {time} falhou ({error})",
        lightningFetchFailed: "pedido falhou",
        lightningHttpFailed: "HTTP {status}",
        lightningTimeout: "tempo limite excedido",
        lightningInvalidData: "registo inválido ou mais antigo",
        lightningChecking: "A consultar dados de descargas…",
        lightningLocalWaiting: "Descargas elétricas · a aguardar o coletor local do IPMA",
        lightningLocalUpdated: "Descargas elétricas IPMA · dados atualizados às {time}",
        lightningLocalStale: "Descargas elétricas IPMA · dados desatualizados das {time}",
        lightningRadius: "Raio a partir do local selecionado",
        lightningWindow: "Período de observação",
        lightningFeed: "Fonte das descargas elétricas",
        lightningShowMap: "Mostrar no mapa",
        lightningMapTitle: "Mapa de descargas elétricas",
        lightningMapClose: "Fechar",
        lightningCloudflareUnavailable: "IPMA via Cloudflare (indisponível)",
        lightningMapLoading: "A carregar o mapa",
        lightningMapUnavailable: "O mapa de descargas elétricas está indisponível.",
        lightningLoadSample: "Carregar dados de exemplo",
        lightningClearSample: "Limpar exemplo",
        lightningSample: "Dados de exemplo",
        lightningOneDetection: "1 descarga",
        lightningDetections: "{count} descargas",
        lightningSummary: "{count} num raio de {radius} km nos últimos {minutes} min",
        lightningNearest: "Mais próxima",
        lightningLatest: "Mais recente",
        seaLevelPressure: "Pressão ao nível do mar",
        pressureTrendLabel: "Tendência em três horas",
        pressureSteady: "Estável nas últimas 3 h",
        pressureRising: "A subir",
        pressureFalling: "A descer",
        pressureOverThreeHours: "em 3 h",
        currentSpeedLabel: "Velocidade da corrente",
        currentDirectionLabel: "Direção da corrente",
        tideHeightLabel: "Altura da maré",
        tideTrendLabel: "A subir ou a descer",
        aqiGood: "Boa",
        aqiFair: "Razoável",
        aqiModerate: "Moderada",
        aqiPoor: "Fraca",
        aqiVeryPoor: "Muito fraca",
        aqiExtremelyPoor: "Extremamente fraca",
        airQualityLoading: "A consultar a qualidade do ar…",
        airQualityUnavailable: "Qualidade do ar indisponível",
        airQualityRetained: "A mostrar os últimos dados de qualidade do ar",
        airQualityRetainedAt: "Falha na consulta da qualidade do ar, a mostrar dados das",
        airQualityChecked: "Qualidade do ar consultada às",
        rainChanceSixHours: "{probability} de probabilidade de chuva nas próximas 6 h",
        primarySwell: "Ondulação",
        windWaves: "Ondas de vento",
        chartRain: "Chuva",
        chartRainChance: "Probabilidade de chuva",
        chartRainfall: "Precipitação",
        tideLabel: "Maré",
        previousTide: "Anterior",
        nextTide: "Seguinte",
        highTide: "Preia-mar",
        lowTide: "Baixa-mar",
        tideRising: "A subir",
        tideFalling: "A descer",
        tideSteady: "Estável",
        weatherFreezingDrizzle: "Chuvisco gelado",
        weatherFreezingRain: "Chuva gelada",
        weatherSnowGrains: "Grãos de neve",
        weatherSnowShowers: "Aguaceiros de neve",
        weatherUnknown: "Condições indisponíveis",

        beaches: "Praias",
        findOnMap: "Explorar no mapa",
        mapOfBeaches: "Mapa de praias",
        mapLoading: "A carregar o mapa…",
        mapUnavailable: "Não foi possível carregar o mapa.",
        mapTilesUnavailable: "Parte do mapa não carregou. Os marcadores das praias continuam disponíveis.",
        mapRetry: "Tentar novamente",
        mapSelectBeach: "Selecionar praia",
        nearbyBeaches: "Explorar nas proximidades",
        nearbyOriginLabel: "Escolha um ponto de partida",
        nearbyUseLocation: "Usar a minha localização",
        nearbyUseBeach: "Usar a praia selecionada",
        nearbyPickPoint: "Escolher no mapa",
        nearbyUseMapCentre: "Usar o centro do mapa",
        nearbyCancelPick: "Cancelar",
        nearbyPickInstructions: "Toque no mapa para definir o ponto de partida ou desloque o mapa até ao ponto e use o centro.",
        nearbyLocating: "A obter a sua localização…",
        nearbyDeviceLocation: "Localização do dispositivo",
        nearbyMapLocation: "Localização no mapa",
        nearbyLocationDenied: "A permissão de localização foi recusada. Escolha um ponto no mapa ou use a praia selecionada.",
        nearbyLocationUnavailable: "A localização atual está indisponível. Escolha um ponto no mapa ou use a praia selecionada.",
        nearbyLocationTimedOut: "Não foi possível obter a sua localização a tempo. Tente novamente ou escolha outro ponto de partida.",
        nearbyMeasure: "Medida",
        distanceUnits: "Distância", distanceKilometres: "Quilómetros", distanceMiles: "Milhas",
        nearbyTimeLimit: "Tempo máximo de viagem de carro (min)",
        nearbyDistanceLimit: "Distância máxima de viagem de carro ({unit})",
        nearbyRoutingPrivacy: "A pesquisa envia o ponto de partida ao serviço de cálculo de rotas. Os tempos são estimados sem dados de trânsito em tempo real.",
        nearbySearch: "Pesquisar",
        nearbyRoutingCredit: "Rotas por FOSSGIS",
        nearbyReportMapIssue: "Comunicar um problema no mapa",
        nearbyOpenInMaps: "Abrir no mapa",
        nearbyInvalidLimit: "Introduza um limite de viagem válido.",
        nearbyNoResults: "Não foram encontradas praias dentro deste limite de viagem.",
        nearbyRouting: "A calcular rotas de carro…",
        nearbyRoutingUnavailable: "As estimativas de viagem estão indisponíveis. Tente novamente.",
        nearbyNoRoutes: "Não foram encontradas rotas de carro para estas praias.",
        nearbySomeRoutesMissing: "Algumas praias não têm rota de carro.",
        settings: "Definições",

        // Painel

        beachAttributes: "Características",
        beachAttributesValidFor: "Válido para",
        beachAttributeWater: "Tipo de água",
        beachAttributeSeason: "Época balnear",
        beachAttributeSupervision: "Vigilância",
        beachAttributeBlueFlag: "Bandeira Azul",
        beachAttributeParking: "Estacionamento",
        beachAttributeBeachParking: "Estacionamento na praia",
        beachAttributeToilets: "Instalações sanitárias",
        beachAttributeShowers: "Duches",
        beachAttributeFirstAid: "Primeiros socorros",
        beachAttributeBeachSupport: "Apoio de praia",
        beachAttributeBathingSupport: "Apoio balnear",
        beachAttributeBeachAccessibility: "Praia acessível",
        beachAttributeAmphibiousChair: "Cadeira anfíbia",
        beachAttributeAnnualWaterQuality: "Classificação anual da água",
        beachAttributeFood: "Comida e bebidas",
        beachAttributeSurfSchools: "Escolas de surf",
        beachAttributeNaturism: "Naturismo",
        beachFoodRestaurant: "Restaurante",
        beachFoodCafe: "Café",
        beachFoodSnackBar: "Snack-bar",
        beachFoodKiosk: "Quiosque",
        beachFoodBar: "Bar",
        beachFoodFastFood: "Comida rápida",
        beachFoodPub: "Pub",
        beachFoodBeerGarden: "Cervejaria ao ar livre",
        beachFoodIceCream: "Gelataria",
        beachFoodCourt: "Zona de restauração",
        beachAttributeVerified: "Verificado",
        beachAttributeUnverified: "Por confirmar",
        beachAttributeMoreListings: "Mais locais",
        beachListingSchoolLocation: "Localização da escola no mapa",
        beachFoodBeachside: "Junto à praia",
        beachFoodNearby: "Nas proximidades",
        beachFoodYearRound: "Todo o ano",
        beachFoodWinterService: "Serviço no inverno · consultar encerramentos",
        beachNaturismCustomary: "Prática habitual",
        beachNaturismOfficial: "Designação oficial",
        beachNaturismOfficialNearby: "Praia naturista oficial nas proximidades",
        beachAttributeQualityExcellent: "Excelente",
        beachAttributeQualityGood: "Boa",
        beachAttributeQualitySufficient: "Aceitável",
        beachAttributeQualityPoor: "Má",
        beachAttributeApaListed: "Indicado pela APA",
        beachAttributeAccessibleParking: "Estacionamento acessível",
        beachAttributeUnknown: "Desconhecido",
        beachAttributeYes: "Sim",
        beachAttributeNo: "Não",
        beachAttributeSouthSection: "Setor sul",
        beachSurfOutsideBathingSeason: "Fora da época balnear",
        beachAttributeCoastal: "Costeira",
        beachAttributeTransitional: "De transição",
        beachAttributeCoastalOrTransitional: "Costeira ou de transição",
        beachAttributeSeasonal: "Durante a época balnear publicada",
        beachAttributeSupervisedInSeason: "Sim (Durante a época balnear)",
        beachAttributeSharedWater: "Água balnear partilhada",
        beachAttributeAwarded: "Galardoada",
        beachAttributeReported: "Registado em",
        beachAttributeSources: "Fontes",
        beachAttributeWaterSource: "Perfil da praia na APA",
        beachAttributeSeasonSource: "Época balnear",
        beachAttributeBlueFlagSource: "Galardão Bandeira Azul",
        beachAttributeParkingSource: "Estacionamento e acesso",
        beachAttributeFacilitiesSource: "Perfil de equipamentos da APA",
        beachAttributeQualitySource: "Classificação anual da água pela APA",
        beachFilters: "Filtros de características",
        beachFiltersActive: "· Ativos",
        beachFilterFacilities: "Equipamentos e acessos",
        beachFilterBathingSeason: "Época balnear e vigilância",
        beachFilterPublishedSeason: "Época balnear publicada",
        beachFilterQualityExcellent: "Qualidade anual da água excelente",
        beachFilterQualityGood: "Qualidade anual da água boa",
        beachFilterQualitySufficient: "Qualidade anual da água aceitável",
        beachFilterQualityPoor: "Qualidade anual da água má",
        beachFilterYearRoundRestaurant: "Restaurante aberto todo o ano",
        beachFilterBeachsideFood: "Restauração junto à praia",
        beachFilterNearbyFood: "Restauração nas proximidades",
        beachFilterNaturism: "Naturismo na praia ou nas proximidades",
        beachFilterSupervisionCondition: "Com vigilância sazonal",
        beachFilterAwards: "Galardões",
        beachFilterWaterQuality: "Tipo e qualidade da água",
        beachFilterTransitional: "Estuário / foz",
        beachFilterIndifferent: "Indiferente",
        beachFilterInclude: "Incluir",
        beachFilterExclude: "Excluir",
        beachFilterMatching: "Praias apresentadas",
        beachFilterConfirmed: "correspondências confirmadas",
        beachFilterUncertain: "incluídas com valores desconhecidos",
        beachFilterRemoved: "excluídas pelo filtro",
        beachFilterReset: "Repor filtros",
        beachProfiles: "Perfis",
        beachCertainty: "Certeza dos atributos",
        includeUnknown: "Incluir desconhecidos",
        confirmedOnly: "Apenas confirmados",
        collapseBeachFilters: "Recolher tudo",
        beachFilterNaturismGroup: "Naturismo",
        beachFilterActivitiesAndNaturism: "Lazer e equipamentos",
        beachProfileChoose: "Escolher um perfil",
        beachProfileApply: "Aplicar",
        beachProfileName: "Nome",
        beachProfileSaveHeading: "Guardar perfil",
        beachProfileSave: "Guardar",
        beachProfileUpdate: "Atualizar",
        beachProfileDelete: "Eliminar",
        beachProfileNameRequired: "Introduza um nome para o perfil.",
        beachProfileReplaceQuestion: "Substituir este perfil?",
        beachProfileDeleteQuestion: "Eliminar este perfil?",
        beachProfileReplace: "Substituir",
        beachProfileCancel: "Cancelar",
        beachProfileSaved: "Perfil guardado.",
        beachProfileUpdated: "Perfil atualizado.",
        beachProfileDeleted: "Perfil eliminado.",
        beachProfileApplied: "Perfil aplicado.",
        beachProfileStorageError: "Não foi possível guardar os perfis neste dispositivo.",
        noBeachSelected:
            "Nenhuma praia selecionada",

        ipmaWarnings: "Avisos do IPMA",
        ipmaOfficialWarnings: "Avisos oficiais do IPMA",
        ipmaWarningsLoading: "A consultar os avisos do IPMA…",
        ipmaWarningsIssued: "Há avisos do IPMA para este distrito",
        noIpmaWarnings: "Sem avisos atuais ou previstos do IPMA",
        ipmaWarningsUnavailable: "Avisos do IPMA indisponíveis",
        ipmaWarningsRetained: "Falha na consulta ao IPMA. A mostrar os avisos obtidos anteriormente.",
        ipmaWarningsUnmapped: "Avisos do IPMA indisponíveis para este local",
        ipmaYellow: "Aviso amarelo",
        ipmaOrange: "Aviso laranja",
        ipmaRed: "Aviso vermelho",
        ipmaUpcoming: "Previsto",
        ipmaActive: "Ativo",

        currentConditions:
            "Condições atuais",

        airLabel: "🌡 Ar",
        seaLabel: "🌊 Mar",
        windLabel: "🌬 Vento",
        swellLabel: "🌊 Ondulação",
        tideLabel: "🌙 Maré",
        uvLabel: "☀ UV",

        // Seleção de praia

        selectBeach:
            "Selecionar praia",
        searchBeaches: "Pesquisar pelo nome da praia",
        browseForBeaches: "Explorar praias",
        beachFilterPhysicalMatching: "Locais físicos apresentados",
        beachNaturismOfficial: "Designação oficial naturista",
        beachNaturismCustomary: "Naturismo habitual documentado",
        "beachFilterParentOnly": "resultados da praia completa apresentados separadamente",
        "beachWaterQuality": "Qualidade da água balnear",
        "beachQualityUnavailable": "Indisponível",
        "beachQualityProvenance": "Água monitorizada e fonte",
        "beachQualityYearUnavailable": "Classificação indisponível para {year}",
        "beachQualityPartialYear": "Algumas águas monitorizadas não têm classificação para {year}",
        "beachQualityStreak": "{grade} durante {count} anos consecutivos",
        "beachQualityMixed": "A classificação varia entre as águas monitorizadas",
        "beachQualityYearCount": "{count} anos de registos",
        "beachListingRadius": "Distância nas proximidades",
        "beachListingStraightLine": "Distâncias em linha reta a partir do ponto da praia.",
        "beachListingSearchMap": "Pesquisar no mapa",
        "beachListingCoverageLimit": "Os dados mapeados abrangem apenas até {distance} m.",
        "beachListingDocumentedServices": "Serviços com documentação independente (separados dos locais mapeados)",
        "beachListingMappedCount": "mapeados",
        "beachListingNoCoverage": "Esta versão não tem cobertura cartográfica para este tipo de serviço aqui.",
        "beachListingUnavailable": "Não foi possível carregar os locais próximos.",
        "beachListingLoadingExtension": "A carregar locais de restauração para além de 500 m.",
        "beachListingExtensionUnavailable": "Não foi possível carregar os locais de restauração para além de 500 m.",
        "beachNationalEvidence": "Informação da praia e fontes",
        "beachAnnualHistory": "Classificações anuais da água balnear",
        "beachQualityNoData": "Sem dados disponíveis",
        "beachEvidencePage": "Página",
        "beachMappedFood": "Restauração próxima no mapa",
        "beachMappedSurf": "Escolas de surf próximas no mapa",
        "beachNoMappedListings": "Sem estabelecimentos mapeados dentro desta distância.",
        "beachPhysicalEnvironment": "Ambiente físico",
        "beachRegulatoryCategory": "Categoria oficial da água balnear",
        "beachTidalInfluence": "Influência da maré",
        "beachSalinity": "Salinidade",
        "beachProvisionalEvidence": "Provisório",
        "beachHydrologyEvidence": "Dados sobre o ambiente aquático",
        "beachEvidenceAttributes": "Características documentadas",
        "beachEvidenceNotApplicable": "Não aplicável",
        "beachEvidenceMissing": "Sem informação nesta versão",
        "beachConflictingEvidence": "Informação contraditória",
        "beachSurfaceEvidence": "Tipo de superfície",
        beachAttributeSurface: "Superfície da praia",
        beachAttributeOtherAwards: "Outros galardões",
        beachAttributeAccessDetails: "Condições de acessibilidade",
        beachAttributeAmenities: "Equipamentos e características",
        beachSurfaceSand: "Areia",
        beachSurfacePebbles: "Seixos",
        beachSurfaceRock: "Rocha",
        beachSurfaceGravel: "Cascalho",
        beachSurfaceShingle: "Calhau rolado",
        beachSurfaceGrass: "Relva",
        "beachPointEvidence": "Ponto representativo",
        beachVerifiedPointEvidence: "Ponto representativo verificado manualmente",
        beachOriginalPointEvidence: "Fonte do ponto representativo original",
        "beachEvidenceSource": "Registo de origem",
        "beachEvidenceSources": "Fontes",
        "beachEvidenceLoading": "A carregar informação da praia",
        "beachEvidenceUnavailable": "Informação indisponível. Feche e volte a abrir para tentar novamente",
        "beachResolved-goldQuality": "Praia com Qualidade de Ouro",
        "beachResolved-zeroPollution": "Praia Zero Poluição",
        "beachResolved-accessibleBeachAward": "Galardão Praia Acessível",
        "beachResolved-accessibleAccess": "Percurso acessível",
        "beachResolved-accessibleRamp": "Rampa acessível",
        "beachResolved-accessibleToilets": "Sanitários acessíveis",
        "beachResolved-bar": "Bar",
        "beachResolved-barbecue": "Churrasqueira",
        "beachResolved-changingRooms": "Vestiários",
        "beachResolved-grassArea": "Área relvada",
        "beachResolved-picnicArea": "Parque de merendas",
        "beachResolved-playground": "Parque infantil",
        "beachResolved-waterSports": "Desportos aquáticos",
        "beachResolved-outdoorSportsArea": "Área desportiva exterior",
        "beachResolved-tables": "Mesas",
        "beachResolved-localWeir": "Açude local",
        browseSelectRegion: "Selecione uma região", browseSelectArea: "Selecione uma área", browseSelectBeach: "Selecione uma praia",
        beachCatalogueScope: "Âmbito da pesquisa",
        catalogueStartupFailed: "Não foi possível carregar o catálogo de praias.",
        catalogueRetryLabel: "Tentar novamente",
        gpsUseLocation: "Usar localização GPS atual",
        gpsLocating: "A obter a sua localização…",
        gpsDenied: "Permissão de localização recusada. Permita o acesso no navegador e tente novamente.",
        gpsUnavailable: "Não foi possível obter a localização. Tente novamente.",
        gpsLastFix: "O painel continua a mostrar a última posição GPS aceite.",
        gpsUnchanged: "A nova posição GPS é próxima da posição já apresentada.",
        catalogueMainlandFallback: "Abrir o catálogo do continente",
        startupBeachUnavailable: "Praia guardada indisponível neste catálogo",
        beachCatalogueAll: "Todo o Portugal",
        beachCatalogueMainlandCoastal: "Continente litoral",
        beachCatalogueMainlandInland: "Continente interior",
        beachCatalogueAzores: "Açores",
        beachCatalogueMadeira: "Madeira",
        recentBeaches: "Praias recentes",
        clearRecentBeaches: "Limpar tudo",
        removeRecentBeach: "Remover das praias recentes",
        noBeachMatches: "Não foram encontradas praias",

        region: "Região:",
        beachComplex:
            "Área:",
        beach: "Praia:",
        favorites: "Favoritos:",
        selectFavorite: "Selecionar favorito",

        // Informação da praia

        municipality: "Município:",
        district: "Distrito:",
        latitude: "Latitude:",
        longitude: "Longitude:",

        // Definições

        units: "Unidades",
        unitPreferences:
            "Preferências de unidades",

        temperature: "Temperatura:",
        windSpeed:
            "Velocidade do vento:",
        height: "Altura:",

        startup: "Arranque",
        startupPage:
            "Página inicial:",
        startupBeach:
            "Localização inicial:",

        updateDataOnStartup:
            "Atualizar dados ao iniciar a aplicação",

        language: "Idioma:",

        // Opções de unidades

        celsius: "Celsius (°C)",
        fahrenheit: "Fahrenheit (°F)",

        kmh: "km/h",
        knots: "Nós",
        mph: "mph",

        meters: "Metros (m)",
        feet: "Pés (ft)",

        // Opções de arranque

        dashboardOption: "Painel",
        beachesOption: "Praias",

        lastSelectedBeach:
            "Última praia selecionada",

        // Formatação meteorológica

        relativeHumidity: "HR",
        feelsLike: "Sensação térmica",
        highShort: "Máx.",
        lowShort: "Mín.",

        uvLow: "Baixo",
        uvModerate: "Moderado",
        uvHigh: "Alto",
        uvVeryHigh: "Muito alto",
        uvExtreme: "Extremo",

        weatherClearSky: "Céu limpo",
        weatherMainlyClear:
            "Pouco nublado",
        weatherPartlyCloudy:
            "Parcialmente nublado",
        weatherOvercast: "Nublado",
        weatherFog: "Nevoeiro",
        weatherDrizzle: "Chuvisco",
        weatherRain: "Chuva",
        weatherSnow: "Neve",
        weatherRainShowers:
            "Aguaceiros",
        weatherThunderstorm:
            "Trovoada",
        weatherThunderstormHail:
            "Trovoada com granizo",

        // Idiomas

        english: "English",
        portuguese: "Português"

    }

};


//--------------------------------------------------
// Translate
//--------------------------------------------------

function translate(key) {

    const language =
        appState.settings.language;

    return translations[language]?.[key]
        || interfaceTranslations[language]?.[key]
        || translations.en[key]
        || interfaceTranslations.en[key]
        || key;

}

function initializeLanguageSelector() {
    const options = [...languageSelect.options];
    const toggleOption = document.createElement("option");
    toggleOption.value = "toggle-languages";
    let expanded = false;

    function render() {
        const selected = appState.settings.language;
        const visible = options.filter(option =>
            expanded || !option.hasAttribute("data-extra-language") || option.value === selected);
        toggleOption.textContent = translate(expanded ? "showFewerLanguages" : "showMoreLanguages");
        languageSelect.replaceChildren(...visible, toggleOption);
        languageSelect.value = selected;
    }

    render();
    languageSelect.addEventListener("change", () => {
        if (languageSelect.value === toggleOption.value) expanded = !expanded;
        else handleSettingsChange();
        render();
    });
}


//--------------------------------------------------
// Apply Translation To Element
//--------------------------------------------------

function setTranslatedText(element, key) {

    if (!element || !key)
        return;

    element.textContent =
        translate(key);

}


//--------------------------------------------------
// Apply Language
//--------------------------------------------------

function applyLanguage() {

    const language =
        appState.settings.language;


    //--------------------------------------------------
    // HTML Language
    //--------------------------------------------------

    document.documentElement.lang =
        language;
    celestialPopoverController?.translate();


    //--------------------------------------------------
    // Translate All Elements With data-i18n
    //--------------------------------------------------

    document.querySelectorAll("[data-i18n-aria]").forEach(element =>
        element.setAttribute("aria-label", translate(element.dataset.i18nAria)));
    document.querySelectorAll("[data-region-group-label]").forEach(group => {
        group.label = translate(group.dataset.regionGroupLabel);
    });
    const elements =
        document.querySelectorAll(
            "[data-i18n]"
        );


    elements.forEach(element => {

        const key =
            element.dataset.i18n;

        if (!key)
            return;

        element.textContent =
            translate(key);

    });

    renderBeachAttributes(findBeach(appState.selectedBeachId));
    renderBeachFilterSummary();

    //--------------------------------------------------
    // Dashboard Default Beach Text
    //--------------------------------------------------

    if (!appState.selectedBeachId && !dashboardGpsLocation) {

        setTranslatedText(

            document.getElementById(
                "dashboardLocationName"
            ),

            "noBeachSelected"

        );
        setTranslatedText(document.getElementById("selectedBeachName"), "noBeachSelected");

    }


    //--------------------------------------------------
    // Page Title
    //--------------------------------------------------

    document.title =
        "Praias de Portugal";

}


//--------------------------------------------------
// Apply Text Size
//--------------------------------------------------

function applyTextSize() {
    const legacy = {small:15, normal:16, large:17, "extra-large":18};
    const saved = appState.settings.fontSize;
    const px = Math.max(15, Math.min(24, Number(legacy[saved] ?? saved) || 16));
    appState.settings.fontSize = px;
    document.documentElement.removeAttribute("data-text-size");
    document.documentElement.style.fontSize = `${px}px`;
    // Interpolate the existing role sizes, then scale beyond the old 18px maximum.
    const sizes = {
        "--font-body": [15, 16, 18],
        "--font-navigation": [11, 12, 14],
        "--font-page-heading": [17, 18, 22],
        "--font-section-heading": [14, 15, 19],
        "--font-widget-heading": [13, 14, 18],
        "--font-dashboard-beach": [17, 18, 22],
        "--font-dashboard-alert": [11, 12, 16],
        "--font-alert-heading": [12, 13, 17],
        "--font-alert-body": [13, 14, 18],
        "--font-condition-label": [10, 11, 15],
        "--font-condition-value": [15, 17, 22],
        "--font-primary-metric": [19, 21, 28],
        "--font-secondary-metric": [10, 11, 16],
        "--font-form-label": [15, 16, 18],
        "--font-select": [13, 14, 17],
        "--font-beach-information": [15, 16, 18],
        "--font-chart-title": [13, 14, 18],
        "--font-chart-axis": [9, 10, 14],
        "--font-chart-legend": [10, 11, 15],
        "--font-chart-data": [10, 11, 16],
        "--font-chart-tooltip": [11, 12, 16]
    };
    for (const [name, [small, normal, large]] of Object.entries(sizes)) {
        const value = px < 16 ? small + (normal-small)*(px-15) : px <= 18 ? normal + (large-normal)*(px-16)/2 : large * px / 18;
        document.documentElement.style.setProperty(name, `${value}px`);
    }
    textSizeSlider.value = px;
    textSizeSlider.setAttribute("aria-valuetext", `${Math.round(px)} pixels`);
    document.getElementById("textSizeValue").textContent = `${Math.round(px)}px`;
}



//==================================================
// SETTINGS STORAGE
//==================================================

//--------------------------------------------------
// Load Settings
//--------------------------------------------------

function loadSettings() {

    const storedSettings =
        readCatalogueStorage(
            SETTINGS_STORAGE_KEY
        );


    if (!storedSettings)
        return;


    try {

        const settings =
            JSON.parse(
                storedSettings
            );


        appState.settings = {

            ...appState.settings,
            ...settings

        };

    }

    catch (error) {

        // Ignore invalid stored settings.
        // Defaults remain active.

    }

}


//--------------------------------------------------
// Save Settings
//--------------------------------------------------

function saveSettings() {

    localStorage.setItem(

        SETTINGS_STORAGE_KEY,

        JSON.stringify(
            appState.settings
        )

    );

}


//==================================================
// SELECTED BEACH STORAGE
//==================================================

//--------------------------------------------------
// Load Selected Beach
//--------------------------------------------------

function loadSelectedBeach() {

    const beachId =
        readCatalogueStorage(
            BEACH_STORAGE_KEY
        );


    if (beachId)
        appState.selectedBeachId =
            beachId;

}


//--------------------------------------------------
// Save Selected Beach
//--------------------------------------------------

function saveSelectedBeach(beachId) {

    appState.selectedBeachId =
        beachId;
    updateNearbySelectedBeachOption();


    localStorage.setItem(

        BEACH_STORAGE_KEY,

        beachId

    );

}


//==================================================
// FAVORITES
//==================================================

//--------------------------------------------------
// Load Favorites
//--------------------------------------------------

function loadFavorites() {

    const storedFavorites =
        readCatalogueStorage(
            FAVORITES_STORAGE_KEY
        );


    if (!storedFavorites)
        return;


    try {

        const favorites =
            JSON.parse(
                storedFavorites
            );


        if (Array.isArray(favorites)) {

            appState.favorites =
                favorites.map(
                    beachId =>
                        String(beachId)
                );

        }

    }

    catch (error) {

        // Ignore invalid stored favorites.
        // Start with an empty favorite list.

        appState.favorites = [];

    }

}


//--------------------------------------------------
// Save Favorites
//--------------------------------------------------

function saveFavorites() {

    localStorage.setItem(

        FAVORITES_STORAGE_KEY,

        JSON.stringify(
            appState.favorites
        )

    );

}

function loadRecentBeachIds({includeUnresolved = false} = {}) {
    try {
        const stored = JSON.parse(readCatalogueStorage(RECENT_BEACHES_STORAGE_KEY));
        if (Array.isArray(stored)) {
            const ids = [...new Set(stored.filter(id => typeof id === "string").map(id => legacyBeachIds.get(id) ?? id))];
            return includeUnresolved ? ids : ids.filter(id => findBeach(id)).slice(0, RECENT_BEACH_LIMIT);
        }
    } catch (error) {
        // A missing or unreadable history starts empty.
    }
    return [];
}

function recordRecentBeach(beachId) {
    saveRecentBeachIds([beachId, ...loadRecentBeachIds({includeUnresolved: true}).filter(id => id !== beachId)]);
}

function saveRecentBeachIds(recent) {
    let visibleCount = 0;
    const retained = recent.filter(id => !findBeach(id) || visibleCount++ < RECENT_BEACH_LIMIT);
    try {
        localStorage.setItem(RECENT_BEACHES_STORAGE_KEY, JSON.stringify(retained));
    } catch (error) {
        // The finder remains usable if history cannot be saved.
    }
    renderRecentBeaches(retained.filter(id => findBeach(id)));
    populateStartupBeachOptions();
}

function migrateSavedBeachIds() {
    if (!legacyBeachIds.size) return;
    const selected = legacyBeachIds.get(appState.selectedBeachId);
    if (selected) saveSelectedBeach(selected);

    const startup = legacyBeachIds.get(appState.settings.startupBeach);
    if (startup) {
        appState.settings.startupBeach = startup;
        saveSettings();
    }

    const favorites = [...new Set(appState.favorites.map(id => legacyBeachIds.get(id) ?? id))];
    if (favorites.length !== appState.favorites.length || favorites.some((id, i) => id !== appState.favorites[i])) {
        appState.favorites = favorites;
        saveFavorites();
    }
}

//--------------------------------------------------
// Is Beach A Favorite?
//--------------------------------------------------

function isFavorite(beachId) {

    if (!beachId)
        return false;


    return appState.favorites.includes(
        String(beachId)
    );

}


//--------------------------------------------------
// Populate Favorites Dropdown
//--------------------------------------------------

function populateFavoriteBeachOptions() {

    if (!favoriteBeachSelect)
        return;


    //--------------------------------------------------
    // Clear existing options
    //--------------------------------------------------

    favoriteBeachSelect.innerHTML = "";


    //--------------------------------------------------
    // Placeholder
    //--------------------------------------------------

    const placeholder =
        document.createElement("option");

    placeholder.value = "";

    placeholder.textContent =
        "Select Favorite";

    favoriteBeachSelect.appendChild(
        placeholder
    );


    //--------------------------------------------------
    // Add each favorite
    //--------------------------------------------------

    appState.favorites.forEach(
        favoriteId => {

            const favoriteIdString =
                String(favoriteId);

            const favoriteBeach = findBeach(favoriteIdString);

            //--------------------------------------------------
            // Add favorite if found
            //--------------------------------------------------

            if (favoriteBeach) {

                const option =
                    document.createElement("option");

                option.value =
                    favoriteIdString;

                option.textContent =
                    favoriteBeach.name;

                favoriteBeachSelect.appendChild(
                    option
                );

            }

        }
    );


    //--------------------------------------------------
    // Reflect current selection
    //--------------------------------------------------

    if (
        appState.selectedBeachId &&
        isFavorite(
            appState.selectedBeachId
        )
    ) {

        favoriteBeachSelect.value =
            String(
                appState.selectedBeachId
            );

    }

}


//--------------------------------------------------
// Update Geographic Beach Selectors
//--------------------------------------------------

async function selectBeach(beachId, {fromFavorite = false, fromBrowse = false} = {}) {
    if (!findBeach(beachId)) return;

    clearDashboardGps();
    saveSelectedBeach(beachId);
    recordRecentBeach(beachId);
    if (!fromBrowse) updateBeachSelectors(beachId);
    if (!fromFavorite) favoriteBeachSelect.value = "";
    await displayBeach(beachId);
    updateFavoriteButton();
}

function updateBeachSelectors(beachId) {

    if (!beachId)
        return;


    const targetBeachId =
        String(beachId);

    syncBeachCatalogueScope(targetBeachId);

    //--------------------------------------------------
    // Search all regions
    //--------------------------------------------------

    for (const region of getRegions()) {

        const areas =
            getAreas(region);


        //--------------------------------------------------
        // Search all areas
        //--------------------------------------------------

        for (const area of areas) {

            const beaches =
                getBeaches(area.id);


            const beach =
                beaches.find(
                    item =>
                        String(item.id) ===
                        targetBeachId
                );


            if (!beach)
                continue;


            //--------------------------------------------------
            // Update Region
            //--------------------------------------------------

            regionSelect.value =
                region;


            //--------------------------------------------------
            // Update Area
            //--------------------------------------------------

            populateAreas(
                region
            );

            areaSelect.value =
                area.id;


            //--------------------------------------------------
            // Update Beach List
            //--------------------------------------------------

            populateBeaches(
                area.id
            );

            beachSelect.value =
                beach.id;


            return;

        }

    }

}


//--------------------------------------------------
// Update Favorite Button
//--------------------------------------------------

function updateFavoriteButton() {

    if (!favoriteBeachButton)
        return;


    //--------------------------------------------------
    // No beach selected
    //--------------------------------------------------

    if (!appState.selectedBeachId) {

        favoriteBeachButton.textContent =
            "♡";

        favoriteBeachButton.disabled =
            true;

        favoriteBeachButton.setAttribute(
            "aria-label",
            "Add to favorites"
        );

        favoriteBeachButton.setAttribute(
            "title",
            "Add to favorites"
        );

        return;

    }


    //--------------------------------------------------
    // Beach selected
    //--------------------------------------------------

    favoriteBeachButton.disabled =
        false;


    if (
        isFavorite(
            appState.selectedBeachId
        )
    ) {

        favoriteBeachButton.textContent =
            "♥";

        favoriteBeachButton.setAttribute(
            "aria-label",
            "Remove from favorites"
        );

        favoriteBeachButton.setAttribute(
            "title",
            "Remove from favorites"
        );

    }

    else {

        favoriteBeachButton.textContent =
            "♡";

        favoriteBeachButton.setAttribute(
            "aria-label",
            "Add to favorites"
        );

        favoriteBeachButton.setAttribute(
            "title",
            "Add to favorites"
        );

    }

}


//--------------------------------------------------
// Toggle Favorite
//--------------------------------------------------

function toggleFavorite() {

    //--------------------------------------------------
    // Nothing selected
    //--------------------------------------------------

    if (!appState.selectedBeachId)
        return;


    const beachId =
        String(
            appState.selectedBeachId
        );


    //--------------------------------------------------
    // Remove existing favorite
    //--------------------------------------------------

    if (isFavorite(beachId)) {

    appState.favorites =
        appState.favorites.filter(
            id => id !== beachId
        );


}


    //--------------------------------------------------
    // Add new favorite
    //--------------------------------------------------

    else {

        appState.favorites.push(
            beachId
        );

    }


    //--------------------------------------------------
    // Save
    //--------------------------------------------------

    saveFavorites();


    //--------------------------------------------------
    // Update Favorites Dropdown
    //--------------------------------------------------

    populateFavoriteBeachOptions();


    //--------------------------------------------------
    // Update Startup Beach Options
    //--------------------------------------------------

    populateStartupBeachOptions();



    //--------------------------------------------------
    // Update UI immediately
    //--------------------------------------------------

    updateFavoriteButton();

}


//==================================================
// RESTORE SAVED BEACH
//==================================================

//--------------------------------------------------
// Restore the saved beach after the beach lists
// have been populated.
//--------------------------------------------------

async function restoreSavedBeach() {
    const savedOrigin = appState.settings.startupBeach === "last" ? readDashboardOrigin() : null;
    if (savedOrigin?.type === "gps") {
        if (findBeach(appState.selectedBeachId)) updateBeachSelectors(appState.selectedBeachId);
        await restoreDashboardGps(savedOrigin);
        return true;
    }

       //--------------------------------------------------
    // Determine which beach to restore
    //--------------------------------------------------

    let beachIdToRestore;


    if (
        ["last", "lastBeach"].includes(appState.settings.startupBeach)
    ) {

        const savedId = savedOrigin?.type === "beach" ? (legacyBeachIds.get(savedOrigin.beachId) ?? savedOrigin.beachId) : null;
        beachIdToRestore = savedId && findBeach(savedId) ? savedId : appState.selectedBeachId;

    }

    else {

        beachIdToRestore =
            appState.settings.startupBeach;

    }


    //--------------------------------------------------
    // No beach available
    //--------------------------------------------------

    if (!beachIdToRestore)
        return false;


    const savedBeachId =
        String(
            beachIdToRestore
        );

    syncBeachCatalogueScope(savedBeachId);

    const regions =
        getRegions();


    //--------------------------------------------------
    // Search every region.
    //--------------------------------------------------

    for (const region of regions) {

        const areas =
            getAreas(
                region
            );


        //--------------------------------------------------
        // Search every area.
        //--------------------------------------------------

        for (const area of areas) {

            const beaches =
                getBeaches(
                    area.id
                );


            //--------------------------------------------------
            // Find saved beach.
            //--------------------------------------------------

            const beach =
                beaches.find(
                    item =>
                        String(item.id) ===
                        savedBeachId
                );


            if (!beach)
                continue;


            //--------------------------------------------------
            // Restore Region
            //--------------------------------------------------

            populateAreas(
                region
            );


            regionSelect.value =
                region;


            //--------------------------------------------------
            // Restore Area
            //--------------------------------------------------

            areaSelect.value =
                area.id;


            populateBeaches(
                area.id
            );


            //--------------------------------------------------
            // Restore Beach
            //--------------------------------------------------

            beachSelect.value =
                beach.id;


            //--------------------------------------------------
            // Display Saved Beach
            //--------------------------------------------------

            appState.selectedBeachId = beach.id;
            updateNearbySelectedBeachOption();
            await displayBeach(
                beach.id
            );


            //--------------------------------------------------
            // Update Favorite Button
            //--------------------------------------------------

            updateFavoriteButton();


            return true;

        }

    }


    //--------------------------------------------------
    // Saved beach could not be found.
    //--------------------------------------------------

    return false;

}


//==================================================
// SETTINGS
//==================================================



//--------------------------------------------------
// Populate Startup Beach Options
//--------------------------------------------------

function populateStartupBeachOptions() {
    while (startupBeachSelect.options.length > 1) {
        startupBeachSelect.remove(startupBeachSelect.options.length - 1);
    }
    addOption(startupBeachSelect, "lastBeach", translate("lastSelectedBeach"));
    startupBeachSelect.options[1].dataset.i18n = "lastSelectedBeach";

    const currentValue = appState.settings.startupBeach;
    const favoriteIds = new Set(appState.favorites);
    // Keep an explicit startup choice available after it drops out of recents.
    const beachIds = new Set([...favoriteIds, ...loadRecentBeachIds(), currentValue]);
    for (const id of beachIds) {
        const beach = findBeach(id);
        if (!beach) continue;

        const label = favoriteIds.has(id) ? `♥ ${beach.name}` : beach.name;
        addOption(startupBeachSelect, id, label);
    }

    if (currentValue && !["last", "lastBeach"].includes(currentValue) && !findBeach(currentValue)) {
        addOption(startupBeachSelect, currentValue, translate("startupBeachUnavailable"));
    }
    startupBeachSelect.value = currentValue || "last";
}


//--------------------------------------------------
// Synchronize Settings Controls
//--------------------------------------------------

function updateSettingsControls() {

    syncSkyControls();

    temperatureUnitSelect.value =
        appState.settings.temperatureUnit;


    windSpeedUnitSelect.value =
        appState.settings.windSpeedUnit;


    waveHeightUnitSelect.value =
        appState.settings.waveHeightUnit;

    distanceUnitSelect.value = getDistanceUnit();
    pressureUnitSelect.value = getBarometricPressureUnit(appState.settings.pressureUnit);

    startupPageSelect.value =
        appState.settings.startupPage;


    startupBeachSelect.value =
        appState.settings.startupBeach;


   

    languageSelect.value =
        appState.settings.language;


    applyTextSize();

}


//--------------------------------------------------
// Settings Changes
//--------------------------------------------------

async function handleSettingsChange() {

    //--------------------------------------------------
    // Read Current Settings
    //--------------------------------------------------

    appState.settings.temperatureUnit =
        temperatureUnitSelect.value;


    appState.settings.windSpeedUnit =
        windSpeedUnitSelect.value;


    appState.settings.waveHeightUnit =
        waveHeightUnitSelect.value;

    appState.settings.distanceUnit = distanceUnitSelect.value === "mi" ? "mi" : "km";
    appState.settings.pressureUnit = getBarometricPressureUnit(pressureUnitSelect.value);

    appState.settings.startupPage =
        startupPageSelect.value;


    appState.settings.startupBeach =
        startupBeachSelect.value;


   
    appState.settings.language =
        languageSelect.value;


    appState.settings.fontSize = Number(textSizeSlider.value);


    //--------------------------------------------------
    // Apply Text Size
    //--------------------------------------------------

    applyTextSize();


    //--------------------------------------------------
    // Save
    //--------------------------------------------------

    saveSettings();


    //--------------------------------------------------
    // Apply Language Immediately
    //--------------------------------------------------

    applyLanguage();
    applyLiveSkySettings();
    renderNearbyResults();
    renderRecentBeaches(loadRecentBeachIds());


    //--------------------------------------------------
    // Re-render Current Beach (no acquisition)
    //--------------------------------------------------

    renderCurrentDashboard();


    //--------------------------------------------------
    // Keep Favorite Button Correct
    //--------------------------------------------------

    updateFavoriteButton();

}


//==================================================
// PAGE NAVIGATION
//==================================================

//--------------------------------------------------
// Show Page
//--------------------------------------------------

function showPage(page) {

    if (appState.currentPage === "dashboard" && page !== "dashboard")
        celestialPopoverController?.dismiss();

    if (appState.currentPage === "settings" && page !== "settings") {
        for (const section of settingsPage.querySelectorAll("details[open]"))
            section.open = false;
    }

    appState.currentPage =
        page;


    dashboardPage.hidden =
        page !== "dashboard";


    beachesPage.hidden =
        page !== "beaches";

    settingsPage.hidden =
        page !== "settings";

    if (page === "dashboard") liveSkyController?.checkPreviewDeadline();
    syncLiveSkyRegionalFeed();
    if (page === "beaches") {
        const hadGps = Boolean(dashboardGpsLocation);
        clearDashboardGps();
        if (hadGps && appState.selectedBeachId) void displayBeach(appState.selectedBeachId);
        void showBeachMap();
    }
}


//--------------------------------------------------
// Show Dashboard
//--------------------------------------------------

function showDashboard() {

    showPage(
        "dashboard"
    );


    //--------------------------------------------------
    // Refresh Dashboard After It Becomes Visible
    //--------------------------------------------------

    renderCurrentDashboard();

}


//--------------------------------------------------
// Show Beaches
//--------------------------------------------------

function showBeaches() {

    showPage(
        "beaches"
    );

}


//--------------------------------------------------
// Show Settings
//--------------------------------------------------

function showSettings() {

    showPage(
        "settings"
    );

}


//==================================================
// APPLICATION STARTUP
//==================================================

//--------------------------------------------------
// Initialize Application
//--------------------------------------------------

// The data manager owns weather timing; UI subscription only publishes the
// currently selected identity and never starts a marine or weather request.
subscribeWeatherUpdates(({beach, weather, status}) => {
    const data = currentDashboardData;
    if (!data || !isDashboardObserver(beach) || data.beach.id !== beach.id ||
        data.beach.latitude !== beach.latitude || data.beach.longitude !== beach.longitude) return;
    if (weather && status.lastUpdated !== data.weatherStatus?.lastUpdated &&
        status.conditionTimeMs === data.weatherStatus?.conditionTimeMs)
        data.weatherModelUnchanged = status.lastUpdated;
    data.weather = weather;
    data.weatherStatus = status;
    data.weatherPending = status.refreshing;
    renderCurrentDashboard();
});

document.addEventListener("visibilitychange", () => {
    if (document.hidden) pauseDataUpdates();
    else {
        liveSkyController?.checkPreviewDeadline();
        resumeDataUpdates();
    }
    syncLiveSkyRegionalFeed();
});
window.addEventListener("pagehide", event => {
    syncRegionalModelFeed(false);
    if (event.persisted) pauseDataUpdates();
    else {shutdownDataManager();liveSkyController?.destroy();}
});
window.addEventListener("pageshow", () => {
    if (document.hidden) pauseDataUpdates();
    else {
        liveSkyController?.checkPreviewDeadline();
        resumeDataUpdates();
    }
    syncLiveSkyRegionalFeed();
});

async function initializeApplication() {

    //--------------------------------------------------
    // Load Persistent State
    //--------------------------------------------------

    loadSettings();

    loadSelectedBeach();

    loadFavorites();


    //--------------------------------------------------
    // Initialize Data
    //--------------------------------------------------

    try {
        await initializeData();
    } catch (error) {
        console.error(error);
        document.getElementById("applicationHeader").hidden = true;
        document.getElementById("dashboardPage").hidden = true;
        document.getElementById("catalogueStartupError").hidden = false;
        document.getElementById("catalogueRetry").onclick = () => location.reload();
        applyLanguage();
        return;
    }
    migrateSavedBeachIds();


    //--------------------------------------------------
    // Initialize Dashboard
    //--------------------------------------------------

    initializeDashboard();


    //--------------------------------------------------
    // Initial Dashboard Background
    //--------------------------------------------------

    updateBackground(
        "sunny"
    );


    //--------------------------------------------------
    // Synchronize Settings UI
    //--------------------------------------------------

    updateSettingsControls();


    //--------------------------------------------------
    // Apply Saved Language
    //--------------------------------------------------

    applyLanguage();
    const applicationHeader = document.getElementById("applicationHeader");
    const syncHeaderScroll = () => applicationHeader.toggleAttribute("data-scrolled", window.scrollY > 0);
    window.addEventListener("scroll", syncHeaderScroll, {passive:true});
    syncHeaderScroll();
    initializeLiveSky();
    syncAtmosphericDisplayControls();


    //--------------------------------------------------
    // Populate Beaches
    //--------------------------------------------------

    const savedBrowseScope = initializeBeachCatalogueScope();
    populateRegions();
    initializeBeachSearch();
    initializeBeachProfiles(initializeBeachAttributeFilters());
    initializeRecentBeaches();


    //--------------------------------------------------
    // Populate Favorites
    //--------------------------------------------------

    populateFavoriteBeachOptions();
 

    //--------------------------------------------------
    // Populate Startup Beach Options
    //--------------------------------------------------

    populateStartupBeachOptions();


    //--------------------------------------------------
    // Restore Saved Beach
    //--------------------------------------------------

    if (document.hidden) pauseDataUpdates();
    const savedBeachRestoration = restoreSavedBeach();
    if (savedBrowseScope !== undefined && savedBrowseScope !== beachCatalogueScope) setBeachCatalogueScope(savedBrowseScope);


    //--------------------------------------------------
    // Clear Favorite Selection
    //--------------------------------------------------

    favoriteBeachSelect.value = "";


    //--------------------------------------------------
    // Update Favorite Button
    //--------------------------------------------------

    updateFavoriteButton();


    //--------------------------------------------------
    // Navigation
    //--------------------------------------------------

    dashboardNavButton.addEventListener(
        "click",
        showDashboard
    );


    beachesNavButton.addEventListener(
        "click",
        showBeaches
    );

    document.getElementById("beachMapFinder").addEventListener("toggle", event => {
        if (event.currentTarget.open) void showBeachMap();
        else cancelBeachMapPointPick();
    });
    document.getElementById("beachMapRetry").addEventListener("click", showBeachMap);
    document.getElementById("beachMapUseCentre").addEventListener("click", () => {
        chooseBeachMapPoint(beachMap?.getCenter());
    });
    document.getElementById("beachMapCancelPoint").addEventListener("click", cancelBeachMapPointPick);
    initializeNearbyFinder();

    settingsNavButton.addEventListener(
        "click",
        showSettings
    );


    //--------------------------------------------------
    // Favorite Button
    //--------------------------------------------------

    favoriteBeachButton.addEventListener(
        "click",
        toggleFavorite
    );


//--------------------------------------------------
// Favorite Beach Selection
//--------------------------------------------------

favoriteBeachSelect.addEventListener(
    "change",
    () => selectBeach(favoriteBeachSelect.value, {fromFavorite: true})
);


    //--------------------------------------------------
    // Settings
    //--------------------------------------------------

    temperatureUnitSelect.addEventListener(
        "change",
        handleSettingsChange
    );


    windSpeedUnitSelect.addEventListener(
        "change",
        handleSettingsChange
    );


    waveHeightUnitSelect.addEventListener(
        "change",
        handleSettingsChange
    );

    distanceUnitSelect.addEventListener("change", handleSettingsChange);
    pressureUnitSelect.addEventListener("change", handleSettingsChange);


    startupPageSelect.addEventListener(
        "change",
        handleSettingsChange
    );


    startupBeachSelect.addEventListener(
        "change",
        handleSettingsChange
    );


    initializeLanguageSelector();


    let textSizeFrame = 0;
    textSizeSlider.addEventListener("input", () => {
        appState.settings.fontSize = Number(textSizeSlider.value);
        if (!textSizeFrame) textSizeFrame = requestAnimationFrame(() => {
            textSizeFrame = 0;
            applyTextSize();
        });
    });
    // Dragging only adjusts typography. Persist and redraw graphics when it settles.
    textSizeSlider.addEventListener("change", () => {
        if (textSizeFrame) { cancelAnimationFrame(textSizeFrame); textSizeFrame = 0; }
        appState.settings.fontSize = Number(textSizeSlider.value);
        applyTextSize();
        saveSettings();
        renderCurrentDashboard();
    });


    //--------------------------------------------------
    // Region Selection
    //--------------------------------------------------

    regionSelect.addEventListener(
        "change",
        () => {

            populateAreas(
                regionSelect.value
            );

        }
    );


    //--------------------------------------------------
    // Area Selection
    //--------------------------------------------------

    areaSelect.addEventListener(
        "change",
        () => {

            populateBeaches(
                areaSelect.value
            );

        }
    );


    //--------------------------------------------------
    // Beach Selection
    //--------------------------------------------------

    beachSelect.addEventListener(
        "change",
        () => selectBeach(beachSelect.value, {fromBrowse: true})
    );


   
    
 //--------------------------------------------------
// Initial Page
//--------------------------------------------------
//
// If no beach is selected, always open the
// Beaches page so the user can choose one.
//
// Otherwise, respect the user's Startup Page
// preference.
//

if (!currentDashboardData) {

    showBeaches();

}

else if (
    appState.settings.startupPage === "beaches"
) {

    showBeaches();

}

else {

    showDashboard();

}   
    // Controls and initial page are ready even while a dataset is still loading.
    await savedBeachRestoration;
}


//--------------------------------------------------
// Application Entry Point
//--------------------------------------------------

initializeApplication();
