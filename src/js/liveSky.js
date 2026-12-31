/* Main-app sky consumer. Weather requests and solar ticks remain app-owned. */
const SKY_FOREGROUND_TARGETS = [
    "#dashboardBeachName", "#dashboardAirTempValue", "#dashboardAirTempUnit", "#dashboardUVValue", "#dashboardUVUnit",
    "#pressureGauge", "#dashboardTideTrendCurve",
    ".dashboard-data-card .environment-card-value:not(#dashboardAqi)",
    ".dashboard-data-card :is(#dashboardAqiNumber, #dashboardAqiCategory, .wave-secondary > span)",
    ".dashboard-data-card .environment-card-reading > span[data-i18n]:not(.environment-card-label-hidden)",
    ".dashboard-data-card .metric-symbol > svg",
    ".dashboard-data-card[data-expandable='true'] > summary",
    "#cloudSunCard :is(.cloud-summary-primary, .cloud-summary-sun, dt, dd)",
    "#cloudSunCard[data-expandable='true'] > summary"
].join(", ");
const SKY_FOREGROUND_SURFACES = "#dashboardDataCards, #cloudSunCard, #dashboardBeachName, #celestialSky";
const SKY_SEMANTIC_INKS = {
    air: ["#ffe29a", "#543900", "#352600"],
    sea: ["#b6f0f5", "#005362", "#003640"],
    uv: ["#e8d7ff", "#4b326c", "#302244"],
    secondary: ["#edf3fc"]
};
const SKY_NEUTRAL_INKS = ["#071b33", "#020c1d", "#ffffff", "#000000"];
// Temporary visual trial. Keep the selected ink in contrast calculations and history.
function skyTrialInk(ink) {
    return ink === "#071b33" || ink === "#020c1d" ? "#204a78" : ink;
}
const SKY_ADAPTIVE_TEXT = "[data-sky-adaptive-text]";
const SKY_HALO_TARGETS = [
    "#dashboardPage", "#dashboardStatus", "#alertsWidget", "#dashboardLightning",
    "#dashboardSkyControls", "#dashboardCurrentConditions", "#currentConditionsForecast",
    "#celestialGraphic", "#conditionsOverlay", "#liveSkyPreviewTime",
    "#dashboardAirHeading", "#dashboardSeaHeading", "#dashboardMarineStatus",
    "#dashboardChartsHeading", ".forecast-chart-controls > :not(label)", ".forecast-chart-card",
    SKY_ADAPTIVE_TEXT, "#dashboardPage dialog"
].join(", ");

function skyGradientStops(gradient) {
    // The renderer emits a vertical gradient of six-digit sRGB stops.
    const match = /^linear-gradient\(180deg,\s*(.*)\)$/.exec(gradient);
    if (!match) return [];
    const stops = [];
    for (const entry of match[1].split(",")) {
        const stop = /^\s*#([\da-f]{6})\s+([\d.]+)%\s*$/i.exec(entry);
        if (!stop) return [];
        const [, hex, percent] = stop;
        const position = Number(percent) / 100;
        if (!(position >= 0 && position <= 1) || (stops.length && position <= stops[stops.length - 1].position))
            return [];
        stops.push({position, rgb: hex.match(/../g).map(channel => parseInt(channel, 16) / 255)});
    }
    return stops.length >= 2 ? stops : [];
}

function sampleSkyGradient(stops, position) {
    const upper = stops.findIndex(stop => stop.position >= position);
    if (upper <= 0) return stops[upper === 0 ? 0 : stops.length - 1].rgb;
    const start = stops[upper - 1], end = stops[upper];
    const fraction = (position - start.position) / (end.position - start.position);
    return start.rgb.map((value, i) => value + (end.rgb[i] - value) * fraction);
}

function skyDiagnosticColor(rgb) {
    const srgb=rgb.map(channel=>channel/255);
    const linear=srgb.map(contrastMath.linearize);
    const [r,g,b]=linear;
    const xyz=[.4124*r+.3576*g+.1805*b,.2126*r+.7152*g+.0722*b,.0193*r+.1192*g+.9505*b];
    const total=xyz.reduce((sum,value)=>sum+value,0);
    const high=Math.max(...rgb);
    return {rgb,linearRGB:linear,relativeLuminance:xyz[1],
        chromaticity:total ? xyz.slice(0,2).map(value=>value/total) : null,
        hsvSaturation:high ? (high-Math.min(...rgb))/high : 0,
        simulatedProtanopiaLinearRGB:contrastMath.protanopiaLinear(linear)};
}

function skyMinimumContrast(backgrounds, color) {
    const ink = contrastMath.luminances(color.slice(1).match(/../g).map(channel => parseInt(channel, 16) / 255));
    return Math.min(...backgrounds.map(background => {
        const {standard, protanopia} = contrastMath.ratios(ink, background);
        return Math.min(standard, protanopia);
    }));
}

function skyHaloAppearance(stops, positions, tint, opacity) {
    const backgrounds = positions.map(position => {
        const sky = sampleSkyGradient(stops, position);
        return contrastMath.luminances(contrastMath.compositeOverOpaque(tint, opacity, sky));
    });
    return contrastMath.clampUnit((5 - skyMinimumContrast(backgrounds, "#c4d5e9")) / 3.5) * .78;
}

function skyTextAppearance(stops, first, last, layers) {
    const opaqueBacking = {ink: "#ffffff", backing: "#071b33"};
    const segments = skyForegroundSegments(stops, first, last, layers);
    if (!segments) return opaqueBacking;
    for (const ink of ["#ffffff", "#071b33"]) {
        const {effective} = skyModeledRatios([ink], segments, 1);
        if (effective >= 4.5) return {ink, backing: null};
    }
    return opaqueBacking;
}

function skyRgb(value) {
    const match = /^rgba?\(([^)]+)\)$/.exec(value);
    if (!match) return null;
    const [red, green, blue, alpha = 1] = match[1].split(",").map(Number);
    return [red, green, blue, alpha].every(Number.isFinite)
        ? {color: [red / 255, green / 255, blue / 255], alpha} : null;
}

function skyTextLayers(target, {includeTarget = false, styleFor = getComputedStyle} = {}) {
    const layers = [];
    for (let node = target; node && node !== document.body; node = node.parentElement) {
        const style = styleFor(node);
        if (style.backgroundImage !== "none" || Number(style.opacity) !== 1 ||
            style.mixBlendMode !== "normal" || style.filter !== "none" ||
            (style.backdropFilter || style.webkitBackdropFilter || "none") !== "none") return null;
        const layer = skyRgb(style.backgroundColor);
        if (!layer) return null;
        if (layer.alpha > 0 && (includeTarget || node !== target)) layers.unshift(layer);
    }
    return layers;
}

function skyHexColor(color) {
    return color.slice(1).match(/../g).map(channel => parseInt(channel, 16) / 255);
}

function skyPersistentDecks(sky, styleFor) {
    if (!sky || sky.dataset.clouds === "off" || sky.hasAttribute("data-enhanced-clouds")) return [];
    const layerSelector = sky.dataset.skyLayout === "phone" ? ".sky-mobile-clouds:not([hidden]) svg" : ":scope > svg.preview-sky-clouds";
    // The target opacity describes the broad deck. Do not read animated
    // opacity or the current locations of patches and drifting openings.
    return ["mid", "low"].flatMap(tier => {
        const deck = sky.querySelector(`${layerSelector}[data-tier="${tier}"] .sky-cloud-deck`);
        const opacity = Number(deck?.style.opacity);
        const color = sky.style.getPropertyValue(`--cloud-${tier}-fill`).trim();
        if (!(opacity > 0) || styleFor(deck).display === "none" || !/^#[\da-f]{6}$/i.test(color)) return [];
        const textureOpacity = Number(deck.lastElementChild.getAttribute("opacity"));
        return [{tier, opacity, color, textureOpacity}];
    });
}

function skyDeckBackdrop(background, decks, sceneAlpha, shaded) {
    let coverage = 0;
    let premultiplied = [0, 0, 0];
    for (const {opacity, color, textureOpacity} of decks) {
        const fill = skyHexColor(color);
        const multiplier = shaded ? 1 - textureOpacity : 1;
        coverage = coverage * (1 - opacity) + opacity;
        premultiplied = premultiplied.map((channel, i) =>
            channel * (1 - opacity) + opacity * multiplier * fill[i]);
    }
    return background.map((channel, i) => channel * (1 - sceneAlpha * coverage) + sceneAlpha * premultiplied[i]);
}

function skyForegroundSegments(stops, first, last, layers, scene = null) {
    if (!stops.length || !layers) return null;
    const cuts = [first, ...stops.map(stop => stop.position).filter(position => position > first && position < last), last];
    const backgrounds = cuts.map(position => {
        const sky = sampleSkyGradient(stops, position);
        const base = scene ? contrastMath.compositeOverOpaque(sky, scene.alpha, scene.fill) : sky;
        return layers.reduce((background, layer) =>
            contrastMath.compositeOverOpaque(layer.color, layer.alpha, background), base);
    });
    return backgrounds.slice(1).map((background, i) => {
        const previous = backgrounds[i];
        if (!scene?.decks.length || !scene.alpha) return [previous, background];
        const lower = background.map((value, j) => Math.min(previous[j], value));
        const upper = background.map((value, j) => Math.max(previous[j], value));
        return [skyDeckBackdrop(lower, scene.decks, scene.alpha, true), skyDeckBackdrop(upper, scene.decks, scene.alpha, false)];
    });
}

function skyModeledRatios(paints, segments, alpha) {
    if (!segments) return null;
    let standard = Infinity, protanopia = Infinity;
    const edgeRatio = ([inkLow, inkHigh], [bgLow, bgHigh]) => {
        if (inkLow > bgHigh) return (inkLow + .05) / (bgHigh + .05);
        if (bgLow > inkHigh) return (bgLow + .05) / (inkHigh + .05);
        return 1;
    };
    for (const pair of segments) {
        const bg = contrastMath.luminanceBounds(...pair);
        for (const paint of paints) {
            const ink = skyHexColor(paint);
            const fg = contrastMath.luminanceBounds(...pair.map(color =>
                contrastMath.compositeOverOpaque(ink, alpha, color)));
            standard = Math.min(standard, edgeRatio(fg.standard, bg.standard));
            protanopia = Math.min(protanopia, edgeRatio(fg.protanopia, bg.protanopia));
        }
    }
    return {standard, protanopia, effective: Math.min(standard, protanopia)};
}

function selectSkyForeground(group, previous) {
    const {family, gaugeValue} = group[0];
    const candidates = [null, ...SKY_SEMANTIC_INKS[family], ...SKY_NEUTRAL_INKS];
    const margin = .4;
    const scores = [];
    function score(index) {
        if (scores[index] !== undefined) return scores[index];
        const color = candidates[index];
        scores[index] = Math.min(...group.map(({original, segments, alpha, minimum}) => {
            const ratios = skyModeledRatios(color ? [color] : original, segments, alpha);
            return ratios ? ratios.effective - minimum : -Infinity;
        }));
        return scores[index];
    }

    const prior = candidates.indexOf(previous);
    const lightTemperatureInk = gaugeValue && family === "air"
        ? candidates.findIndex((color, index) => (color === "#ffe29a" || color === "#ffffff") && score(index) >= 0)
        : -1;
    if (prior >= 0 && score(prior) >= 0) {
        const preferred = gaugeValue ? (score(0) >= margin ? 0 : -1)
            : candidates.findIndex((_, index) => index < prior && score(index) >= margin);
        if (preferred >= 0 && preferred < prior) return candidates[preferred];
        if (lightTemperatureInk >= 0 && score(lightTemperatureInk) >= margin &&
            previous !== "#ffe29a" && previous !== "#ffffff" && prior !== 0) return candidates[lightTemperatureInk];
        return previous;
    }
    const passing = candidates.findIndex((_, index) => score(index) >= 0);
    if (passing === 0) return null;
    if (lightTemperatureInk >= 0) return candidates[lightTemperatureInk];
    if (passing > 0 && !gaugeValue) return candidates[passing];
    const best = candidates.reduce((selected, _, index) => score(index) > score(selected) ? index : selected, 0);
    if (passing > 0) {
        const bestNonBlack = candidates.slice(0, -1).reduce(
            (selected, _, index) => score(index) > score(selected) ? index : selected, 0);
        return candidates[score(bestNonBlack) >= 0 ? bestNonBlack : best];
    }
    const retained = Math.max(prior, 0);
    return score(best) > -Infinity && score(best) >= score(retained) + margin ? candidates[best] : candidates[retained];
}

// A visual response to a contrast deficit. The blur receives no contrast credit.
function skyHaloPaint({dashboardHaloRadius:radius, dashboardHaloIntensity:intensity, dashboardHaloLayers:layers}, need) {
    if (need <= 0 || !intensity) return {text:"none", svg:"none"};
    const fixed = need === 1;
    const snappedRadius = fixed ? radius : Math.round(radius * Math.sqrt(need) * 4) / 4;
    const opacity = fixed ? intensity / 100 : Math.round(intensity * need / 2.5) / 40;
    const count = fixed ? layers : Math.min(layers, need < .45 ? 1 : need < .8 ? 2 : 3);
    const color = `rgba(5, 20, 45, ${opacity})`;
    const layersOf = (shadow, delimiter) => Array(count).fill(shadow).join(delimiter);
    return {text:layersOf(`0 0 ${snappedRadius}px ${color}`, ", "),
        svg:layersOf(`drop-shadow(0 0 ${snappedRadius / 2}px ${color})`, " ")};
}

function skyForecastWeather(weather, clock) {
    const hourly = weather?.hourly;
    const civilHour = clock.civilTime.slice(0, 13) + ":00";
    const index = hourly?.time?.indexOf(civilHour) ?? -1;
    const read = field => index >= 0 ? hourly[field]?.[index] ?? null : null;
    const date = civilHour.slice(0, 10);
    const temperatureRange = weather?.dailyTemperatureRanges?.[date] ??
        (weather?.currentTime?.slice(0, 10) === date
            ? {low: weather.lowTemperature, high: weather.highTemperature}
            : null);
    // Open-Meteo's sunshine duration describes the hour ending at its timestamp.
    const hourMs = 3600000;
    const hourEnd = environmentContext.clock((Math.floor(clock.instantMs / hourMs) + 1) * hourMs);
    const sunshineIndex = hourly?.time?.indexOf(hourEnd.civilTime.slice(0, 16)) ?? -1;
    return {
        ...weather,
        airTemperature:read("temperature_2m"),
        lowTemperature:temperatureRange?.low ?? null,
        highTemperature:temperatureRange?.high ?? null,
        cloudCover:read("cloud_cover"),
        cloudCoverLow:read("cloud_cover_low"),
        cloudCoverMid:read("cloud_cover_mid"),
        cloudCoverHigh:read("cloud_cover_high"),
        weatherCode:read("weather_code"),
        windSpeed:read("wind_speed_10m"),
        windDirection:read("wind_direction_10m"),
        windGusts:read("wind_gusts_10m"),
        solarIrradiance:read("shortwave_radiation_instant"),
        uvIndex:read("uv_index"),
        hourlySunshineDuration:hourly?.sunshine_duration?.[sunshineIndex] ?? null
    };
}

function skyStarVisibility(weather, cloudsEnabled) {
    if (!cloudsEnabled || !weather) return 1;
    const cover = Math.max(0, ...[weather.cloudCover, weather.cloudCoverLow,
        weather.cloudCoverMid, weather.cloudCoverHigh].filter(Number.isFinite));
    // An overcast deck can still have transparent texture or scene opacity.
    return contrastMath.clampUnit((95 - cover) / 10);
}

function createLiveSkyController({subscribe, onState = () => {}, onScrub = () => {}, onSatelliteStatus = () => {},
    onHorizonPaint = () => {}, onRenderingStatus = () => {}}) {
    let enhancedClouds;
    let directionalCache;
    let windCache;
    let experimentalInput = null, experimentalBaseline = null, experimentalPaint = null;
    let experimentalAlgorithm, satelliteOptions;
    let replayAtMs, replayScene, replayBaseline=null, configuringSatelliteGrid=false;
    const reconstructSatellite = typeof experimentalCloudApplication !== "undefined" ?
        experimentalCloudApplication.satelliteReconstruction() : null;
    const satelliteGridFeed = typeof experimentalSatelliteGrid !== "undefined" ?
        experimentalSatelliteGrid.feed(()=>{
            if (!configuringSatelliteGrid && state && renderer) update({...state,clock:environmentContext.clock()});
        }) : null;
    const liveGridFeed = typeof experimentalSatelliteGrid !== "undefined" ?
        experimentalSatelliteGrid.feed(()=>{
            if (state && renderer) update({...state,clock:environmentContext.clock()});
            onSatelliteStatus();
        }) : null;
    let experimentalGridSelected = false;
    const satelliteFeed = typeof experimentalCloudApplication !== "undefined" ?
        experimentalCloudApplication.satelliteFeed(()=>{
            if (state && renderer) update({...state,clock:environmentContext.clock()});
        }) : null;

    function windFor(next, asOfMs) {
        const inputs = next.atmosphere?.inputs;
        const input = inputs?.windProfile ?? inputs?.directionalModel?.windProfile;
        const initializedAtMs = input?.initializedAtMs ?? input?.issuedAtMs;
        if (!input || input.mode !== "live" || !(input.expiresAtMs > asOfMs) ||
            !(initializedAtMs <= Math.min(asOfMs,next.clock.instantMs)) ||
            typeof cloudWind === "undefined") return null;
        const minute = Math.floor(next.clock.instantMs / 60000) * 60000;
        if (windCache?.input !== input || windCache.minute !== minute) {
            windCache = {input, minute, value:cloudWind.prepare(input, Math.max(minute,initializedAtMs),"live",asOfMs)};
        }
        return windCache.value;
    }

    function horizonFor(next, asOfMs) {
        const {satellite, directionalModel} = next.atmosphere?.inputs ?? {};
        if (typeof directionalSky === "undefined" || (!satellite && !directionalModel)) return null;
        const {beach, clock} = next;
        const location = JSON.stringify([beach.id, beach.latitude, beach.longitude, clock.civilTime.slice(0, 10)]);
        for (const input of [satellite, directionalModel]) {
            if (!input || input.mode !== "live" || input.validTimeMs > clock.instantMs ||
                !(input.expiresAtMs > asOfMs)) continue;
            if (directionalCache?.location === location && directionalCache.input === input) return directionalCache.horizon;
            const solar = directionalSky.solarBearings(beach, clock);
            const horizon = directionalSky.derive(beach, input, {instantMs:clock.instantMs, asOfMs, solar});
            if (horizon) {
                directionalCache = {location, input, horizon};
                return horizon;
            }
        }
        return null;
    }
    let renderer = null, unsubscribe = null, state = null, options = {};
    const developerAccess = group=>typeof developerTool==="function" ? developerTool(group) :
        new URLSearchParams(location.search).has("dev");
    const cloudExposureKey = "praiasDevCloudExposureMatching";
    const normalizeCloudExposure = value => Math.max(0,Math.min(100,Math.round((Number(value)||0)/5)*5));
    let cloudExposureMatching = 0;
    if (new URLSearchParams(location.search).has("dev")) {
        try { cloudExposureMatching = normalizeCloudExposure(localStorage.getItem(cloudExposureKey)); } catch {}
    }
    let renderingStatus;
    function reportRendering(effectiveEngine, reason = null) {
        const selectedEngine = options.skyRenderingEngine || "classic";
        if (renderingStatus?.selectedEngine === selectedEngine &&
            renderingStatus.effectiveEngine === effectiveEngine && renderingStatus.reason === reason) return;
        renderingStatus = Object.freeze({selectedEngine, effectiveEngine, reason});
        refreshSkyDisplay();
        onRenderingStatus();
    }

    // Both canvas engines consume the same resolved scene. Atmospheric's
    // appearance can extend this path without owning projection or motion.
    function appearanceWeather(next,forecast) {
        const recorded=replayScene?.next.weather;
        if (recorded) return {cover:recorded.cloudCover,weatherCode:recorded.weatherCode,
            visibility:recorded.visibility,relativeHumidity:recorded.relativeHumidity,aerosol:replayScene.aerosol};
        const local = next.atmosphere?.inputs.localWeather?.values;
        const weather = forecast ?? local;
        const hour = forecast?.hourly?.time?.indexOf(next.clock.civilTime.slice(0,13)+":00") ?? -1;
        return {cover:weather?.cloudCover,weatherCode:weather?.weatherCode,
            visibility:forecast ? forecast.hourly?.visibility?.[hour] : local?.visibility,
            relativeHumidity:forecast ? forecast.hourly?.relative_humidity_2m?.[hour] : local?.relativeHumidity,
            aerosol:sampleHourlyAerosol(next.aerosol,next.clock.instantMs,state.clock.instantMs)};
    }

    function updateCloudEngine(next, forecast) {
        experimentalInput = experimentalBaseline = experimentalPaint = null;
        const engine = options.skyRenderingEngine;
        const reason = options.skyClouds === false ? "clouds-hidden" :
            options.rainDiagnostics?.enabled ? "rain-diagnostics" : null;
        if (!reason && (engine === "enhanced" || engine === "atmospheric") &&
            typeof createEnhancedSkyClouds === "function" && window.CloudRender &&
            window.CloudMotion && window.CloudFamilies && window.SunsetAppearance) {
            enhancedClouds ??= createEnhancedSkyClouds(renderer.root, onHorizonPaint, fallback => {
                reportRendering(fallback ? "classic" : options.skyRenderingEngine, fallback);
            },frame => {
                solarCloudFrame = frame;
                scheduleSolar();
            });
            const {solarElevation, solarAzimuth} = renderer.getInputs();
            const weather = forecast ? {
                cloudCoverLow:forecast.cloudCoverLow, cloudCoverMid:forecast.cloudCoverMid,
                cloudCoverHigh:forecast.cloudCoverHigh, weatherCode:forecast.weatherCode,
                windSpeed:forecast.windSpeed, windDirection:forecast.windDirection
            } : next.atmosphere?.inputs.localWeather?.values;
            const asOfMs = replayScene?.next.clock.instantMs ?? state.clock.instantMs;
            const wind = windFor(next,asOfMs), directional = horizonFor(next,asOfMs);
            if (engine === "atmospheric" && options.atmosphericCloudRendering==="reconstructed" &&
                (!replayScene || replayScene.next.weather)) {
                const localWeather = next.atmosphere?.inputs.localWeather;
                const source = localWeather?.sources.clouds;
                const local = experimentalCloud.weatherColumn(forecast ?? weather,{
                    source, issuedAtMs:null, receivedAtMs:localWeather?.fetchedAtMs ?? null,
                    requestedTimeMs:next.clock.instantMs,
                    validTimeMs:forecast ? Date.parse(next.clock.civilTime.slice(0,13)+":00:00Z") -
                        next.clock.utcOffsetSeconds*1000 : localWeather?.validTimeMs ?? null,
                    kind:forecast ? "display-hourly" : "current-model"
                },source?.grid?.latitude!=null && source?.grid?.longitude!=null ? source.grid : undefined);
                experimentalInput = {location:next.beach, validTimeMs:next.clock.instantMs, asOfMs, local,
                    regional:next.atmosphere?.inputs.directionalModel, wind};
                experimentalBaseline = {weather,horizon:directional,wind,
                    mode:replayScene?"replay":preview?"preview":forecast?"simulation":"live"};
                const pointOptions = satelliteFeed?.read(next.beach);
                const grid = experimentalGridSelected ? satelliteGridFeed?.read(next.beach) :
                    (!preview && !replayScene && next.clock.instantMs===state.clock.instantMs ?
                        liveGridFeed?.read(next.beach) : null);
                satelliteOptions = {...pointOptions,gridEvidence:grid?.gridEvidence,gridPolicy:grid?.gridPolicy,
                    gridStatus:grid?.status};
                const algorithm = experimentalAlgorithm ?? (grid?.gridEvidence ? reconstructSatellite : null);
                const paintContext = algorithm ? {evidence:experimentalCloud.snapshot(experimentalInput,
                    {...satelliteOptions,bands:sunsetIntegrated.layerBands,geometry:directionalSky}),
                    clock:next.clock,solar:{altitude:solarElevation,azimuth:solarAzimuth},baseline:{weather,wind,directional}} : null;
                experimentalPaint = experimentalCloudApplication.rendering(algorithm,paintContext);
            } else {
                satelliteFeed?.clear();
                satelliteGridFeed?.pause();
                liveGridFeed?.pause();
            }
            const cloudAod = engine === "atmospheric" && options.skyAtmosphere !== false &&
                typeof atmosphericSkyAppearance !== "undefined" && typeof atmosphericCloudLight !== "undefined" ?
                atmosphericSkyAppearance.optics(appearanceWeather(next,forecast)).cloudLightingAod : null;
            if (cloudAod === null) solarCloudFrame = null;
            enhancedClouds.update(next.beach, weather, {
                altitude:options.skyAtmosphere === false ? -18 : solarElevation,
                azimuth:solarAzimuth,cloudAod
            }, {preview:!!forecast, replayScene, animate:options.skyAnimation && !replayScene,
                wind:experimentalPaint?.wind ?? wind, directional:experimentalPaint?.directional ?? directional,
                experimentalPlacement:!!experimentalPaint?.directional,
                opacity:experimentalPaint?.opacity, illumination:experimentalPaint?.illumination,
                retryResources:engine === "atmospheric"});
            // A mode switch may keep the existing canvas and its last frame.
            if (renderer.root.hasAttribute("data-enhanced-clouds")) reportRendering(engine);
            return;
        }
        satelliteFeed?.clear();
        satelliteGridFeed?.pause();
        liveGridFeed?.pause();
        enhancedClouds?.destroy();
        enhancedClouds = null;
        reportRendering(reason === "clouds-hidden" ? null : "classic",
            reason || (engine && engine !== "classic" ? "renderer-unavailable" : null));
    }
    const scene = document.getElementById("liveSkyScene");
    const starLayer = document.getElementById("celestialStarLayer");
    const scrubber = document.getElementById("liveSkyScrubber");
    const previewTime = document.getElementById("liveSkyPreviewTime");
    const tooltip = document.getElementById("celestialPopover");
    let preview = null, anchor = null, previewPlanets = null, maxPlanetAltitude = 0, scrubFrame = 0;
    let previewTimer, previewDeadline = 0;
    const hourMs = 3600000;
    const previewIdleMs = 30000;

    function clearPreviewDeadline() {
        clearTimeout(previewTimer);
        previewTimer = undefined;
        previewDeadline = 0;
    }

    function tooltipIsOpen() {
        return tooltip && !tooltip.hidden;
    }

    function resetPreview() {
        clearPreviewDeadline();
        if (scrubFrame) cancelAnimationFrame(scrubFrame);
        scrubFrame = 0;
        preview = anchor = previewPlanets = null;
        scrubber.value = "0";
        previewTime.hidden = true;
        previewTime.removeAttribute("datetime");
    }

    function returnToLive() {
        if (tooltipIsOpen() || (!preview && scrubber.value === "0")) return;
        resetPreview();
        if (!renderer || !state?.clock) return;
        update({...state, clock:environmentContext.clock()});
        onScrub();
    }

    function updatePreview(next) {
        const hour = Number(scrubber.value);
        previewTime.hidden = hour === 0;
        if (!hour) {
            preview = anchor = previewPlanets = null;
            previewTime.removeAttribute("datetime");
            scrubber.setAttribute("aria-valuetext", translate("skyPreviewNow"));
            return next;
        }
        anchor ??= Date.now();
        const clock = environmentContext.clock(anchor + hour * hourMs);
        if (!previewPlanets && options.skyPlanets !== false) {
            const {latitude, longitude} = next.beach;
            previewPlanets = Array.from({length:24}, (_, index) =>
                getSkyPlanets(anchor + (index + 1) * hourMs, latitude, longitude));
            maxPlanetAltitude = Math.max(0, ...previewPlanets.flat()
                .filter(planet => planet.inFrame).map(planet => planet.altitude));
        }
        const planets = previewPlanets?.[hour - 1];
        const date = new Date(clock.instantMs);
        const locale = interfaceLocale(options.language);
        const dateText = new Intl.DateTimeFormat(locale, {
            timeZone:environmentContext.timeZone(), weekday:"short", day:"numeric", month:"short", year:"numeric"
        }).format(date);
        const timeText = new Intl.DateTimeFormat(locale, {
            timeZone:environmentContext.timeZone(), hour:"2-digit", minute:"2-digit", hourCycle:"h23"
        }).format(date);
        previewTime.dateTime = date.toISOString();
        previewTime.textContent = `${translate("skyPreviewForecast")} · ${dateText} · ${timeText}`;
        scrubber.setAttribute("aria-valuetext", previewTime.textContent);
        const regional = getRegionalAtmosphere(next.beach, next.clock.instantMs, clock.instantMs);
        const inputs = {...next.atmosphere?.inputs, directionalModel:null, windProfile:null, satellite:null, ...regional};
        preview = {...next, clock, weather:skyForecastWeather(next.weather, clock), planets, maxPlanetAltitude,
            atmosphere:{...next.atmosphere, inputs}};
        return preview;
    }

    function schedulePreviewReset() {
        clearPreviewDeadline();
        if (tooltipIsOpen() || scrubber.value === "0") return;
        const now = Date.now();
        previewDeadline = now + previewIdleMs;
        checkPreviewDeadline(now);
    }

    function checkPreviewDeadline(now = Date.now()) {
        if (!previewDeadline || tooltipIsOpen()) return;
        const remaining = previewDeadline - now;
        if (remaining <= 0) returnToLive();
        else if (previewTimer === undefined) {
            previewTimer = setTimeout(() => {
                previewTimer = undefined;
                checkPreviewDeadline();
            }, remaining);
        }
    }

    function handleScrub() {
        if (!renderer || !state?.clock || !state.beach) return;
        schedulePreviewReset();
        if (scrubFrame) return;
        scrubFrame = requestAnimationFrame(() => {
            scrubFrame = 0;
            update(state);
            onScrub();
        });
    }

    scrubber.addEventListener("input", handleScrub);
    // A native touch slider can commit its final value through change.
    scrubber.addEventListener("change", handleScrub);
    const haloTargets = new Set(document.querySelectorAll(SKY_HALO_TARGETS));
    const dashboard = document.getElementById("dashboardPage");
    function updateTextTargets() {
        for (const target of haloTargets) {
            if (target.matches(SKY_ADAPTIVE_TEXT) && !dashboard.contains(target)) {
                contrastObserver.unobserve(target);
                haloTargets.delete(target);
            }
        }
        for (const target of dashboard.querySelectorAll(SKY_ADAPTIVE_TEXT)) {
            if (haloTargets.has(target)) continue;
            haloTargets.add(target);
            contrastObserver.observe(target);
        }
        scheduleContrast();
    }
    const celestialSky = document.getElementById("celestialSky");
    const atmosphericAppearance = typeof atmosphericSkyAppearance === "undefined" ? null :
        atmosphericSkyAppearance.create(celestialSky,refreshSkyDisplay);
    const solarGraphic = document.getElementById("celestialGraphic");
    let solarLayer, solarFrame = 0, solarCloudFrame = null, lastSolarPaint = -Infinity, displayFrame = 0;
    function paintSolar(now) {
        solarFrame = 0;
        const gas = options.skySun !== false && atmosphericAppearance?.getSolarEmission();
        if (!appearanceState || !gas || document.hidden || typeof createAtmosphericSolarDisk !== "function") {
            solarLayer?.clear();
            return;
        }
        // The cloud canvas paints at roughly 30 Hz. Coalesce faster scrub
        // events rather than reading a new solar patch on every video frame.
        if (now-lastSolarPaint < 30) {
            solarFrame = requestAnimationFrame(paintSolar);
            return;
        }
        lastSolarPaint = now;
        solarLayer ??= createAtmosphericSolarDisk(celestialSky);
        solarLayer.update(gas,options.skyClouds === false ? null : solarCloudFrame,
            1-options.skySceneOpacity/100,atmosphericAppearance.getBackdrop(),
            options.skyClouds === false ? undefined : experimentalPaint?.solarTransmission);
    }

    function scheduleSolar() {
        if (appearanceState && !document.hidden && !solarFrame &&
            (solarLayer || atmosphericAppearance?.getSolarEmission())) {
            solarFrame = requestAnimationFrame(paintSolar);
        }
    }
    const solarObserver = new MutationObserver(scheduleSolar);
    let appearanceState = null, appearanceProjection = null;
    function refreshAtmosphericAppearance() {
        if (!atmosphericAppearance) return;
        const atmosphericSelected = renderingStatus?.selectedEngine === "atmospheric";
        // A cloud atlas failure falls back to Classic clouds. The independent
        // spectral backdrop can still render when its forecast inputs exist.
        const active = atmosphericSelected && (renderingStatus.effectiveEngine === "atmospheric" ||
            ["clouds-hidden","loading","asset-failed","draw-failed","renderer-unavailable"].includes(renderingStatus.reason));
        if (!appearanceState || !active ||
            options.skyAtmosphere === false) {
            atmosphericAppearance.update(null);
            solarLayer?.clear();
            return;
        }
        if (document.hidden) return;
        const {next,forecast} = appearanceState;
        const {solarElevation,solarAzimuth} = renderer.getInputs();
        if (!appearanceProjection) {
            const horizon = parseFloat(getComputedStyle(celestialSky).getPropertyValue("--sky-horizon-inset")) || 70;
            const height = celestialSky.clientHeight;
            const graphicHeight = document.getElementById("celestialGraphic")?.clientHeight || height;
            appearanceProjection = {skyHeight:Math.max(0,height-horizon),graphicHeight:graphicHeight-horizon};
        }
        const {skyHeight,graphicHeight} = appearanceProjection;
        const extra = parseFloat(celestialSky.style.getPropertyValue("--sky-extra-height")) || 0;
        const scale = getSkyPixelsPerDegree(next.beach.latitude,graphicHeight-extra);
        const baseGradient = renderer.root.style.getPropertyValue("--sky-gradient");
        const backing = solarElevation < 0 ? renderer.getTwilightBacking() : null;
        const legacyTwilight = solarElevation < -6;
        const baseStops = skyGradientStops(legacyTwilight ? backing.dusk : baseGradient);
        const nightStops = backing && skyGradientStops(backing.night);
        if (!baseStops.length || (nightStops && !nightStops.length)) {
            atmosphericAppearance.update(null);
            return;
        }
        const query = new URLSearchParams(location.search);
        const dev = query.has("dev");
        const aod = dev && query.get("skyAod")?.trim() ? Number(query.get("skyAod")) : NaN;
        const nightRow = nightStops && (position => sampleSkyGradient(nightStops,position));
        atmosphericAppearance.update({altitude:solarElevation,azimuth:solarAzimuth,
            baseGradient,baseRow:position => sampleSkyGradient(baseStops,position),
            nightRow:legacyTwilight && nightRow,referenceNightRow:nightRow,referenceNightGradient:backing?.night,
            profile:dev ? query.get("skyProfile") : null,requestedAod:Number.isFinite(aod) ? aod : undefined,
            display:options,
            maxView:scale > 0 ? Math.min(90,skyHeight/scale) : 90,
            weather:appearanceWeather(next,forecast)});
        scheduleSolar();
    }
    function refreshSkyDisplay() {
        refreshAtmosphericAppearance();
        updateCloudDisplay();
        if (appearanceState) publishSkyGradient();
    }

    function updateCloudDisplay() {
        const enabled = developerAccess("cloud") && options.skyRenderingEngine === "atmospheric";
        enhancedClouds?.setCloudDisplay(enabled ? atmosphericAppearance?.getCloudDisplay() : null,
            enabled ? cloudExposureMatching : 0);
    }

    function backdropStops(pane, x) {
        const local = pane && stops.length && Number.isFinite(x) ?
            atmosphericAppearance?.gradientStops((x-pane.left)/pane.width) : null;
        return local || stops;
    }
    const textRange = document.createRange();
    let foregroundTargets = new Set(), foregroundDirty = true, foregroundChoices = new WeakMap(), haloNeeds = new WeakMap();
    let gradient = "", stops = [], contrastFrame = 0;
    const textObserver = new MutationObserver(records => {
        if (records.some(record => record.target.closest?.(SKY_FOREGROUND_SURFACES))) {
            foregroundDirty = true;
            scheduleContrast();
        }
        if (records.some(record => [...record.addedNodes, ...record.removedNodes].some(node =>
            node.nodeType === 1 && (node.matches(SKY_ADAPTIVE_TEXT) || node.querySelector(SKY_ADAPTIVE_TEXT)))))
            updateTextTargets();
    });

    function clearForeground(target) {
        target.removeAttribute("data-sky-foreground");
        target.style.removeProperty("--sky-foreground-ink");
        target.style.removeProperty("--sky-reading-halo");
        target.style.removeProperty("--sky-symbol-halo");
    }

    function foregroundBounds(target, kind, pseudo) {
        if (kind === "text") {
            textRange.selectNodeContents(target);
            return textRange.getBoundingClientRect();
        }
        const rect = target.getBoundingClientRect();
        if (kind !== "chevron") return rect;
        const top = rect.top + parseFloat(pseudo.insetBlockStart);
        return {top: top - 2, bottom: top + parseFloat(pseudo.height) + 2};
    }

    function foregroundRole(target, kind) {
        if (target.matches("#dashboardUVValue, #dashboardUVUnit")) return "uv";
        if (target.matches("#dashboardAirTempValue, #dashboardAirTempUnit")) return "air";
        if (target.id === "dashboardBeachName") return "sea";
        if (kind === "chevron") return "secondary";
        const pane = target.closest(".dashboard-data-card")?.dataset.dashboardPane;
        if (kind === "svg" || target.closest(".environment-card-primary") &&
            target.matches(".environment-card-value, #dashboardAqiNumber, #dashboardAqiCategory")) {
            return ["water", "surf", "tide"].includes(pane) ? "sea" : "air";
        }
        if (target.id === "dashboardWindDirection") return "air";
        return "secondary";
    }

    function measureForeground(target, height, scene, styleFor) {
        if (target.closest(".pane-details") && !target.closest("details")?.open) return null;
        const kind = target.localName === "summary" ? "chevron" : target.localName === "svg" ? "svg" : "text";
        const pseudo = kind === "chevron" ? getComputedStyle(target, "::after") : null;
        const bounds = foregroundBounds(target, kind, pseudo);
        if (!(bounds.bottom > bounds.top) || bounds.bottom <= 0 || bounds.top >= height) return null;
        const style = styleFor(target);
        if (style.visibility !== "visible") return null;
        const original = skyRgb(style.color)?.color;
        if (!original) return null;
        const gaugeValue = target.matches("#dashboardAirTempValue, #dashboardAirTempUnit, #dashboardUVValue, #dashboardUVUnit");
        const pane = gaugeValue ? scene : null;
        if (gaugeValue && (!pane || bounds.top < pane.top || bounds.bottom > pane.top + pane.height)) return null;
        const origin = pane?.top ?? 0;
        const span = pane?.height ?? height;
        const first = contrastMath.clampUnit((bounds.top - origin) / span);
        const last = contrastMath.clampUnit((bounds.bottom - origin) / span);
        // The SVG filter paints the symbol only. Measure its parent surface so
        // the selected halo cannot invalidate the next background measurement.
        const layerTarget = kind === "svg" ? target.parentElement : target;
        const needsModel = gaugeValue || !["fixed-halo", "original"].includes(options.dashboardTextMode);
        const layers = pane ? [] : needsModel ? skyTextLayers(layerTarget, {includeTarget:true, styleFor}) : null;
        const rgbHex = "#" + original.map(channel => Math.round(channel * 255).toString(16).padStart(2, "0")).join("");
        const family = foregroundRole(target, kind);
        const primary = target.closest(".environment-card-primary");
        const aqi = target.matches("#dashboardAqiNumber, #dashboardAqiCategory");
        const isPrimary = primary && (kind === "svg" ||
            target.matches(":is(.environment-card-reading, .pressure-reading-values) > .environment-card-value"))
            && !target.closest(".environment-card-inline-trend");
        const key = gaugeValue || aqi ? target.parentElement : isPrimary ? primary : target;
        const segments = pane && atmosphericAppearance?.hasFrame() ?
            [...new Set([bounds.left,(bounds.left+bounds.right)/2,bounds.right])]
            .flatMap(x => skyForegroundSegments(backdropStops(pane,x),first,last,layers,pane) ?? []) :
            skyForegroundSegments(stops,first,last,layers,pane);
        return {target, key, kind, family, gaugeValue, original:[rgbHex], alpha:Number((pseudo || style).opacity),
            minimum:kind === "text" ? 4.5 : 3, segments:segments?.length ? segments : null};
    }

    function measureDashboardForegrounds(height, scene, styleFor) {
        if (!dashboard) return [];
        const measurements = [];
        if (foregroundDirty) {
            const next = new Set(dashboard.querySelectorAll(SKY_FOREGROUND_TARGETS));
            for (const target of foregroundTargets) {
                if (!next.has(target)) measurements.push({target});
            }
            foregroundTargets = next;
            foregroundDirty = false;
        }
        const groups = new Map();
        for (const target of foregroundTargets) {
            const item = measureForeground(target, height, scene, styleFor);
            if (!item) continue;
            if (!groups.has(item.key)) groups.set(item.key, []);
            groups.get(item.key).push(item);
        }
        for (const [key, items] of groups) {
            const mode = items[0].gaugeValue ? "foreground" : options.dashboardTextMode || "foreground";
            if (mode === "foreground") {
                if (items[0].target.matches("#cloudSunCard > summary, #dashboardTideTrendCurve")) {
                    measurements.push({target:items[0].target});
                    continue;
                }
                const ink = selectSkyForeground(items, foregroundChoices.get(key));
                foregroundChoices.set(key, ink);
                for (const {target, kind, gaugeValue} of items) measurements.push({target, kind, ink, gaugeValue});
                continue;
            }

            let halo;
            if (mode === "fixed-halo") {
                halo = skyHaloPaint(options, 1);
            } else if (mode === "adaptive-halo") {
                const need = Math.max(...items.map(({original, segments, alpha, minimum}) => {
                    const ratios = skyModeledRatios(original, segments, alpha);
                    return ratios ? contrastMath.clampUnit((minimum - ratios.effective) / (minimum - 1)) : 0;
                }));
                // A small deadband avoids changes from adjacent gradient bands.
                const previous = haloNeeds.get(key) ?? 0;
                const stable = need === 0 || previous === 0 || Math.abs(previous - need) >= .06 ? need : previous;
                haloNeeds.set(key, stable);
                halo = skyHaloPaint(options, stable);
            }
            for (const {target, kind} of items) measurements.push({target, kind, halo});
        }
        return measurements;
    }

    function measureHalo(target, viewportHeight, scene) {
        const bounds = target.getBoundingClientRect();
        if (!bounds.height || bounds.bottom <= 0 || bounds.top >= viewportHeight) return null;
        if (target.matches(SKY_ADAPTIVE_TEXT)) {
            const first = Math.max(0, bounds.top) / viewportHeight;
            const last = Math.min(viewportHeight, bounds.bottom) / viewportHeight;
            return skyTextAppearance(stops, first, last, skyTextLayers(target));
        }
        if (!stops.length) return null;
        const isSceneText = scene && celestialSky.contains(target);
        const fill = (isSceneText ? scene.fillCss : getComputedStyle(target).backgroundColor).match(/[\d.]+/g)?.map(Number);
        if (!fill || fill.length < 3) return null;
        const [red, green, blue, opacity = 1] = fill;
        const tint = [red, green, blue].map(channel => channel / 255);
        const origin = isSceneText ? scene.top : 0;
        const span = isSceneText ? scene.height : viewportHeight;
        const first = Math.max(bounds.top, origin, 0), last = Math.min(bounds.bottom, origin + span, viewportHeight);
        if (first > last) return 0;
        const positions = [first, (first + last) / 2, last].map(y => contrastMath.clampUnit((y - origin) / span));
        const surfaceOpacity = isSceneText ? (options.skySceneOpacity ?? 0) / 100 : opacity;
        return skyHaloAppearance(backdropStops(isSceneText ? scene : null,(bounds.left+bounds.right)/2),
            positions,tint,surfaceOpacity);
    }

    function updateDashboardContrast() {
        contrastFrame = 0;
        if (!gradient) return;
        const height = Math.max(1, window.innerHeight);
        let scene = null;
        const styleCache = new Map();
        const styleFor = node => {
            if (!styleCache.has(node)) styleCache.set(node, getComputedStyle(node));
            return styleCache.get(node);
        };
        if (celestialSky) {
            const bounds = celestialSky.getBoundingClientRect();
            const style = styleFor(celestialSky);
            const horizon = parseFloat(style.getPropertyValue("--sky-horizon-inset")) || 70;
            const fill = skyRgb(style.backgroundColor);
            if (bounds.height > horizon && fill) scene = {top:bounds.top, left:bounds.left,
                width:bounds.width, height:bounds.height-horizon,
                fill:fill.color, fillCss:style.backgroundColor, alpha:1 - options.skySceneOpacity / 100,
                decks:skyPersistentDecks(renderer?.root, styleFor)};
        }
        const foregrounds = measureDashboardForegrounds(height, scene, styleFor);
        const measurements = Array.from(haloTargets, target => [target, measureHalo(target, height, scene)]);
        for (const {target, ink, kind, halo, gaugeValue} of foregrounds) {
            if (!kind) {
                clearForeground(target);
                continue;
            }
            if (target.dataset.skyForeground !== kind) target.dataset.skyForeground = kind;
            const value = (gaugeValue ? ink : skyTrialInk(ink)) || "currentColor";
            if (target.style.getPropertyValue("--sky-foreground-ink") !== value)
                target.style.setProperty("--sky-foreground-ink", value);
            const text = kind === "text" ? halo?.text || "" : "";
            const svg = halo?.svg || "";
            if (target.style.getPropertyValue("--sky-reading-halo") !== text)
                target.style.setProperty("--sky-reading-halo", text);
            if (target.style.getPropertyValue("--sky-symbol-halo") !== svg)
                target.style.setProperty("--sky-symbol-halo", svg);
        }
        for (const [target, appearance] of measurements) {
            if (appearance === null) continue;
            if (target.matches(SKY_ADAPTIVE_TEXT)) {
                target.style.setProperty("--sky-label-ink", skyTrialInk(appearance.ink));
                target.style.setProperty("--sky-label-backing", appearance.backing || "transparent");
                continue;
            }
            target.dataset.skyHalo = "";
            const strength = appearance;
            const core = Math.min(.98, strength);
            const edge = strength * .65;
            const halo = strength > .01
                ? `0 0 1px rgb(7 27 51 / ${core.toFixed(2)}), 0 0 3px rgb(7 27 51 / ${edge.toFixed(2)})`
                : "none";
            target.style.setProperty("--sky-dashboard-halo", halo);
        }
    }
    function scheduleContrast() {
        if (!contrastFrame && gradient) contrastFrame = requestAnimationFrame(updateDashboardContrast);
    }
    function setGradient(value) {
        if (value !== gradient) {
            gradient = value;
            stops = skyGradientStops(value);
            if (value) document.body.style.setProperty("--live-sky-gradient", value);
            else {
                document.body.style.removeProperty("--live-sky-gradient");
                foregroundTargets.forEach(clearForeground);
                foregroundTargets.clear();
                foregroundChoices = new WeakMap();
                haloNeeds = new WeakMap();
                foregroundDirty = true;
                for (const target of haloTargets) {
                    delete target.dataset.skyHalo;
                    target.style.removeProperty("--sky-dashboard-halo");
                    target.style.removeProperty("--sky-label-ink");
                    target.style.removeProperty("--sky-label-backing");
                }
            }
        }
        scheduleContrast();
    }
    function publishSkyGradient() {
        setGradient(options.skyAtmosphere === false
            ? "linear-gradient(180deg, #10192d 0%, #10192d 100%)"
            : atmosphericAppearance?.getDashboardGradient() ?? renderer.root.style.getPropertyValue("--sky-gradient"));
    }
    const contrastObserver = new ResizeObserver(entries => {
        if (entries.some(entry => entry.target === celestialSky)) {
            appearanceProjection = null;
            refreshSkyDisplay();
        }
        scheduleContrast();
    });
    function update(next) {
        if (next?.beach?.id !== state?.beach?.id || next?.beach?.latitude !== state?.beach?.latitude ||
            next?.beach?.longitude !== state?.beach?.longitude) {
            resetPreview();
            replayScene=null;
        }
        state = next;
        if (!renderer) return;
        const visible = !!next?.beach && !!next.clock;
        scene.hidden = !visible;
        const replaying=visible && replayAtMs!==undefined && options.skyRenderingEngine==="atmospheric";
        scrubber.hidden = !visible || replaying;
        renderer.setMotionEnabled(options.skyAnimation && !replaying);
        renderer.setEnabled(visible);
        renderer.credits.hidden = !visible;
        document.body.dataset.liveSky = visible ? "enabled" : "disabled";
        if (visible) {
            if (replaying) {
                if (!replayScene) {
                    const {id,latitude,longitude}=next.beach;
                    const sites=replayBaseline?.schemaVersion===1 && Number.isFinite(replayBaseline.forecastValidAtMs) &&
                        Array.isArray(replayBaseline.sites) ? replayBaseline.sites : [];
                    const site=replayBaseline?.useRecordedObserver ? sites[0] :
                        sites.find(point=>Math.abs(point.latitude-latitude)<.00001 &&
                            Math.abs(point.longitude-longitude)<.00001);
                    const observer = replayBaseline?.useRecordedObserver && site ? {...next.beach,
                        latitude:site.latitude,longitude:site.longitude,name:site.name || `${site.latitude}, ${site.longitude}`,
                        timeZone:site.timeZone} : next.beach;
                    const clock=environmentContext.clock(replayAtMs,observer.timeZone || environmentContext.timeZone());
                    const weather=site?.weather;
                    const valid=["cloudCoverLow","cloudCoverMid","cloudCoverHigh","cloudCover"].every(key=>
                        Number.isFinite(weather?.[key]) && weather[key]>=0 && weather[key]<=100);
                    replayScene={aerosol:valid?site.aerosol:null,
                        forecastValidAtMs:valid?replayBaseline.forecastValidAtMs:null,next:{...next,beach:observer,clock,aerosol:null,
                            atmosphere:null,weather:valid?{...weather,requestedBeachId:id,requestedLatitude:observer.latitude,
                                requestedLongitude:observer.longitude,currentTime:clock.civilTime}:null}};
                }
                next=replayScene.next;
                const recorded=new Date(replayAtMs);
                previewTime.hidden=false;
                previewTime.dateTime=recorded.toISOString();
                previewTime.textContent=translate("atmosphericReplayTime").replace("{time}",
                    new Intl.DateTimeFormat(interfaceLocale(options.language),{
                        timeZone:next.beach.timeZone || environmentContext.timeZone(),dateStyle:"short",timeStyle:"short"
                    }).format(recorded)) + " · " + next.beach.name;
            } else {
                replayScene=null;
                next=updatePreview(next);
            }
            const simulationClock = !replaying && !preview && typeof getCelestialSimulatorClock === "function" ?
                getCelestialSimulatorClock(next.clock) : null;
            if (simulationClock) {
                const regional = getRegionalAtmosphere(next.beach,next.clock.instantMs,simulationClock.instantMs);
                next = {...next,clock:simulationClock,weather:skyForecastWeather(next.weather,simulationClock),
                    atmosphere:{...next.atmosphere,inputs:{...next.atmosphere?.inputs,
                        directionalModel:null,windProfile:null,satellite:null,...regional}}};
            }
            if (starLayer) starLayer.style.opacity = String(skyStarVisibility(next.weather, options.skyClouds !== false));
            renderer.update(next.beach,next.weather,{
                time:next.clock.civilTime,utcOffsetSeconds:next.clock.utcOffsetSeconds,
                atmosphere:options.skyAtmosphere !== false,
                rainMode:options.rainMode, rainContrast:options.rainContrast,
                rainViewAzimuth:options.rainViewAzimuth,
                rainScale:options.rainScale, rainOffset:options.rainOffset,
                rainDiagnostics:options.rainDiagnostics});
            const forecast = preview?.weather ?? (simulationClock || replaying ? next.weather : null);
            appearanceState = {next,forecast};
            updateCloudEngine(next,forecast);
            refreshSkyDisplay();
        } else {
            replayScene=null;
            satelliteFeed?.clear();
            satelliteGridFeed?.pause();
            liveGridFeed?.pause();
            experimentalInput = experimentalBaseline = experimentalPaint = null;
            appearanceState = null;
            atmosphericAppearance?.clear();
            enhancedClouds?.destroy();
            enhancedClouds = null;
            reportRendering(null, "scene-unavailable");
            resetPreview();
            setGradient("");
        }
        onState(next,renderer.getInputs());
    }
    function stop() {
        unsubscribe?.(); unsubscribe = null;
        satelliteFeed?.clear();
        satelliteGridFeed?.pause();
        liveGridFeed?.pause();
        experimentalInput = experimentalBaseline = experimentalPaint = null;
        appearanceState = null;
        appearanceProjection = null;
        atmosphericAppearance?.clear();
        if (solarFrame) cancelAnimationFrame(solarFrame);
        if (displayFrame) cancelAnimationFrame(displayFrame);
        displayFrame = 0;
        solarFrame = 0;
        lastSolarPaint = -Infinity;
        solarCloudFrame = null;
        solarLayer?.clear();
        celestialSky?.removeAttribute("data-atmospheric-sun");
        solarObserver.disconnect();
        enhancedClouds?.destroy(); enhancedClouds = null;
        directionalCache = null;
        windCache = null;
        renderer?.destroy(); renderer = null;
        scene.hidden = true;
        scrubber.hidden = true;
        resetPreview();
        setGradient("");
        if (contrastFrame) cancelAnimationFrame(contrastFrame);
        contrastFrame = 0;
        contrastObserver.disconnect();
        textObserver.disconnect();
        window.removeEventListener("scroll", scheduleContrast);
        window.removeEventListener("resize", scheduleContrast);
        delete document.body.dataset.liveSky;
    }
    return {
        getPreview: () => preview,
        getCloudReplayScene: () => options.skyEnabled && options.skyRenderingEngine==="atmospheric" ?
            replayScene?.next ?? null : null,
        getRenderingStatus: () => renderingStatus,
        resetDeveloperExperiments({cloud,satellite}) {
            if (cloud) {
                cloudExposureMatching = 0;
                try { localStorage.removeItem(cloudExposureKey); } catch {}
                updateCloudDisplay();
            }
            if (satellite) {
                configuringSatelliteGrid = true;
                try { satelliteGridFeed?.configure(null); }
                finally { configuringSatelliteGrid = false; }
                experimentalGridSelected = false;
                experimentalAlgorithm = replayAtMs = undefined;
                replayScene = replayBaseline = null;
                resetPreview();
                satelliteFeed?.configure(null);
            }
        },
        configureLiveGrid(config) { liveGridFeed?.configure(config); },
        refreshLiveGrid(beach) {
            if (!beach || replayAtMs!==undefined) return;
            liveGridFeed?.recheck();
            liveGridFeed?.read(beach,{manual:true});
            onSatelliteStatus();
        },
        getSatelliteDelivery(beach) {
            const active = renderingStatus?.effectiveEngine==="atmospheric" &&
                experimentalPaint?.directional?.kind==="satellite-hybrid";
            const replay = experimentalGridSelected && replayAtMs!==undefined;
            const delivery = replay ? satelliteGridFeed?.inspect(replayScene?.next.beach ?? beach) :
                liveGridFeed?.inspect(beach);
            return {...delivery,replay,forecastValidAtMs:replay ? replayScene?.forecastValidAtMs : undefined,
                inUse:active && (replay || !experimentalGridSelected)};
        },
        configureExperimentalCloud({satelliteEndpoint,satelliteGrid,algorithm,replayBaseline:baseline} = {}) {
            if (!developerAccess("satellite")) return false;
            if (algorithm!==undefined && algorithm!==null && typeof algorithm!=="function") {
                throw new TypeError("Expected a synchronous experimental cloud algorithm");
            }
            if (satelliteEndpoint!==undefined) satelliteFeed.configure(satelliteEndpoint);
            if (satelliteGrid!==undefined) {
                configuringSatelliteGrid=true;
                try {
                    satelliteGridFeed.configure(satelliteGrid);
                    experimentalGridSelected=Boolean(satelliteGrid);
                    if (experimentalGridSelected) liveGridFeed?.pause();
                } finally {
                    configuringSatelliteGrid=false;
                }
                const replayChanged=replayAtMs!==undefined || satelliteGrid?.replayAtMs!==undefined;
                if (replayChanged) {
                    replayAtMs=satelliteGrid?.replayAtMs;
                    replayBaseline=replayAtMs===undefined ? null : baseline;
                    replayScene=null;
                    resetPreview();
                }
                if (state && renderer) update(state);
                if (replayChanged) onScrub();
            }
            if (algorithm!==undefined) {
                experimentalAlgorithm = algorithm;
                if (state && renderer) update(state);
            }
            return true;
        },
        getExperimentalCloudStatus: () => renderingStatus?.effectiveEngine==="atmospheric" ?
            experimentalPaint?.directional?.kind==="satellite-hybrid" && experimentalPaint.directional.mode==="replay" ?
                "satellite-replay-active":experimentalPaint?.status : null,
        getCloudGeometryAudit() {
            const plan = experimentalPaint?.directional;
            const source = plan?.kind==="satellite-hybrid" ? reconstructSatellite?.inspect() : null;
            const samples = plan ? directionalSky.representatives(plan) : [];
            const satellite = source?.hybrid?.samples.slice(0,source.hybrid.diagnostics.satelliteAnchors) ?? [];
            return {scene:replayScene?.next.clock.instantMs ?? state?.clock?.instantMs,
                observer:replayScene?.next.beach ?? state?.beach,
                renderMode:options.atmosphericCloudRendering,observedAtMs:plan?.observedAtMs,
                candidateCounts:source?.observed?.diagnostics,
                satelliteCandidates:source?.observed?.samples ?? [],
                selectedSatellite:samples.filter(sample=>satellite.includes(sample)),
                forecastCandidates:source?.forecast?.samples ?? [],merge:plan?.diagnostics,
                drawOrder:enhancedClouds?.getCloudGeometry() ?? []};
        },
        getExperimentalCloudDiagnostics() {
            if (!experimentalInput || renderingStatus?.effectiveEngine !== "atmospheric") return null;
            const {solarElevation,solarAzimuth} = renderer.getInputs();
            const plan=experimentalPaint?.directional;
            const wind=experimentalPaint?.wind ?? experimentalBaseline?.wind;
            const anchors=plan ? directionalSky.representatives(plan) : [];
            const windSupported=wind && options.skyAnimation && !replayScene ? anchors.filter(sample=>{
                const profile=wind.at(sample.latitude,sample.longitude,sample.windHeightKm??(sample.baseKm+sample.topKm)/2);
                return profile?.source!=="unavailable" && Number.isFinite(profile?.e) && Number.isFinite(profile?.n);
            }).length : 0;
            return {kind:"praias-live-sky-cloud-comparison",version:experimentalCloud.version,
                baseline:{rendering:renderingStatus,...experimentalBaseline,
                    ...(replayScene?{forecastValidAtMs:replayScene.forecastValidAtMs,aerosol:replayScene.aerosol}:{})},
                renderExperiment:{status:experimentalPaint?.status,applied:experimentalPaint?.applied ?? [],
                    directionalMotion:replayScene?"stationary-replay":!windSupported?"stationary":
                        experimentalPaint?.wind?"experimental-profile":"forecast-profile",
                    directionalWindCoverage:{anchors:anchors.length,supported:windSupported},
                    reconstruction:experimentalPaint?.directional?.kind==="satellite-hybrid" ?
                        {mode:experimentalPaint.directional.mode,observedAtMs:experimentalPaint.directional.observedAtMs,
                            geometry:experimentalPaint.directional.geometry,counts:experimentalPaint.directional.diagnostics} : null},
                ...experimentalCloud.diagnose(experimentalInput,{altitude:solarElevation,azimuth:solarAzimuth},satelliteOptions)};
        },
        getAppearanceDiagnostics: () => atmosphericAppearance?.getDiagnostics() ?? null,
        getSolarDiagnostics: () => solarLayer?.getDiagnostics() ?? null,
        getDeviceDiagnostics() {
            const resolved = appearanceState;
            const backdrop = celestialSky?.querySelector(".atmospheric-sky-backdrop:not([hidden])");
            const sources = [...document.querySelectorAll("script[src], link[rel=stylesheet]")]
                .map(asset => new URL(asset.src || asset.href))
                .filter(url => /\/(app|conditions|celestialService|environmentContext|weatherService|atmosphericState|liveSky|atmosphericSky|atmosphericSkyTable|atmosphericSolarDisk|atmosphericCloudLight|atmosphericCloudDiffuseTable|enhancedSkyClouds|renderer|skyBackground)\.js$|\/live-sky\.css$/.test(url.pathname))
                .map(url => [url.pathname.split("/").at(-1),url.searchParams.get("release")]);
            const styleReport = (node,pseudo) => {
                if (!node) return null;
                const css=getComputedStyle(node,pseudo);
                return {node:node.id || node.className || node.localName,opacity:css.opacity,
                    background:css.backgroundColor,backgroundImage:css.backgroundImage.startsWith("url") ?
                        "image" : css.backgroundImage,display:css.display,visibility:css.visibility,
                    filter:css.filter,backdropFilter:css.backdropFilter || css.webkitBackdropFilter || "none",
                    blend:css.mixBlendMode,zIndex:css.zIndex,isolation:css.isolation,
                    imageRendering:css.imageRendering};
            };
            const shared = document.body.style.getPropertyValue("--live-sky-gradient");
            const stops = skyGradientStops(shared);
            const tile = document.querySelector(".dashboard-data-card");
            const tileLayers = tile && skyTextLayers(tile,{includeTarget:true});
            const tileBox = tile?.getBoundingClientRect();
            const applicationAt = fraction => stops.length ? sampleSkyGradient(stops,contrastMath.clampUnit(fraction)) : null;
            const tileAt = fraction => {
                const base=applicationAt(fraction);
                return base && tileLayers?.reduce((under,layer)=>contrastMath.compositeOverOpaque(layer.color,layer.alpha,under),base);
            };
            const measure=rgb=>rgb && skyDiagnosticColor(rgb.map(value=>Math.round(value*255)));
            let canvasReport = null;
            if (backdrop) {
                const {width,height}=backdrop;
                const context=backdrop.getContext("2d");
                const image=context.getImageData(0,0,width,height);
                const skyBox=backdrop.getBoundingClientRect();
                const sun=solarGraphic?.querySelector(".sun-position")?.getBoundingClientRect();
                const grid = value=>Math.max(0,Math.min(1,value));
                const toPixel = (x,y)=>[Math.round(grid(x)*(width-1)),Math.round(grid(y)*(height-1))];
                const sunPoint = sun && toPixel((sun.left+sun.width/2-skyBox.left)/skyBox.width,
                    (sun.top+sun.height/2-skyBox.top)/skyBox.height);
                const sites={upper:[5,5],middle:toPixel(.5,.5),horizon:toPixel(.5,.97),
                    east:toPixel(.1,.55),west:toPixel(.9,.55)};
                if(sunPoint) sites.nearSun=sunPoint;
                const samples=Object.fromEntries(Object.entries(sites).map(([name,[x,y]])=>{
                    const index=(y*width+x)*4;
                    const fraction=(y+.5)/height;
                    const viewportY=skyBox.top+fraction*skyBox.height;
                    return [name,{...atmosphericAppearance.tracePixel(x,y),
                        viewportPoint:[skyBox.left+(x+.5)*skyBox.width/width,viewportY],
                        canvas:skyDiagnosticColor([...image.data.slice(index,index+3)]),
                        applicationAtMatchingNormalizedHeight:measure(applicationAt(fraction)),
                        applicationAtSampleViewportY:measure(applicationAt(viewportY/innerHeight))}];
                }));
                canvasReport={width,height,cssWidth:skyBox.width,cssHeight:skyBox.height,
                    upperRGB:samples.upper.canvas.rgb,opacity:getComputedStyle(backdrop).opacity,
                    colorSpace:image.colorSpace ?? context.getContextAttributes?.().colorSpace ?? null,samples};
            }
            return {
                userAgent:navigator.userAgent, viewport:[innerWidth,innerHeight,devicePixelRatio],
                releases:Object.fromEntries(sources), rendering:renderingStatus,
                cloudAtlasResources:[...new Set(performance.getEntriesByType("resource")
                    .map(entry=>new URL(entry.name))
                    .filter(url=>url.pathname.includes("/assets/cloud-rendering-v7/"))
                    .map(url=>url.pathname+url.search))],
                displayTime:resolved?.next.clock.civilTime, displayInstantMs:resolved?.next.clock.instantMs,
                currentTime:state?.clock?.civilTime,
                beach:resolved?.next.beach && {id:resolved.next.beach.id,name:resolved.next.beach.name,
                    latitude:resolved.next.beach.latitude,longitude:resolved.next.beach.longitude},
                weather:resolved ? appearanceWeather(resolved.next,resolved.forecast) : null,
                appearance:atmosphericAppearance?.getDiagnostics() ?? null,
                backdrop:canvasReport,
                application:{source:atmosphericAppearance?.getDashboardGradient() ?
                    "row-mean adapted Atmospheric backdrop" : "legacy skyBackground palette at the display instant",gradient:shared,
                    normalizedSamples:[1/6,.5,5/6].map(fraction=>measure(applicationAt(fraction))),
                    layer:styleReport(document.body,"::before")},
                dashboardTile:{source:"application gradient plus computed tile and ancestor fills",
                    fills:tileLayers,layer:styleReport(tile),
                    sample:measure(tileAt(tileBox ? (tileBox.top+tileBox.height/2)/innerHeight : .5))},
                layers:[styleReport(document.body),styleReport(document.getElementById("dashboardPage")),
                    styleReport(backdrop),styleReport(celestialSky),styleReport(celestialSky,"::before"),
                    styleReport(scene),styleReport(scene.querySelector(".preview-sky")),
                    styleReport(scene.querySelector(".preview-sky-enhanced-clouds")),
                    styleReport(scene.querySelector(".sky-mobile-clouds")),
                    styleReport(scene.querySelector(".preview-sky-rain")),
                    styleReport(scene.querySelector(".preview-sky-snow")),
                    styleReport(solarGraphic),styleReport(document.getElementById("conditionsWidget"))],
                isolation:document.body.dataset.skyReviewIsolation ?? "",
                cloudLayout:renderer?.root.dataset.skyLayout,
                cloudExposure:developerAccess("cloud") && options.skyRenderingEngine === "atmospheric" ?
                    enhancedClouds?.getCloudDisplayDiagnostics() ?? {percent:cloudExposureMatching} : null,
                solar:solarLayer?.getDiagnostics() ?? null
            };
        },
        cancelForecastPreview:resetPreview,
        checkPreviewDeadline,
        onTooltipVisibilityChange: schedulePreviewReset,
        getCloudExposureMatching:() => cloudExposureMatching,
        setCloudExposureMatching(value) {
            if (!developerAccess("cloud")) return;
            cloudExposureMatching = normalizeCloudExposure(value);
            try { localStorage.setItem(cloudExposureKey,String(cloudExposureMatching)); } catch {}
            updateCloudDisplay();
        },
        setAtmosphericDisplay(settings) {
            options = {...options,...settings};
            if (options.skyRenderingEngine !== "atmospheric" || !appearanceState || displayFrame) return;
            displayFrame = requestAnimationFrame(() => {
                displayFrame = 0;
                refreshSkyDisplay();
            });
        },
        setTextAppearance(settings) {
            if (!options) return;
            options = {...options, dashboardTextMode:settings.dashboardTextMode,
                dashboardHaloRadius:settings.dashboardHaloRadius, dashboardHaloIntensity:settings.dashboardHaloIntensity,
                dashboardHaloLayers:settings.dashboardHaloLayers};
            scheduleContrast();
        },
        setOptions(next) {
            options = next;
            celestialSky?.toggleAttribute("data-atmospheric-sun",
                options.skyEnabled && options.skyAtmosphere !== false && options.skyRenderingEngine === "atmospheric");
            if (!options.skyEnabled) {
                stop();
                reportRendering(null, "sky-disabled");
                onState(null);
                return;
            }
            if (!renderer) {
                renderer = createSkyBackground({
                    mount:scene,
                    creditMount:document.getElementById("liveSkyAttribution"),
                    creditLabel:"Live sky · Weather data:",
                    decorativeStars:false
                });
                haloTargets.forEach(target => contrastObserver.observe(target));
                if (celestialSky) contrastObserver.observe(celestialSky);
                if (solarGraphic) solarObserver.observe(solarGraphic,{childList:true});
                if (dashboard) {
                    updateTextTargets();
                    textObserver.observe(dashboard, {childList:true, subtree:true, attributes:true,
                        attributeFilter:["hidden", "open", "data-expandable"]});
                    dashboard.querySelectorAll(SKY_FOREGROUND_SURFACES).forEach(target => contrastObserver.observe(target));
                }
                window.addEventListener("scroll", scheduleContrast, {passive:true});
                window.addEventListener("resize", scheduleContrast);
            }
            renderer.root.dataset.clouds = options.skyClouds === false ? "off" : "on";
            renderer.setRendering(options.skyRendering);
            renderer.setMotionEnabled(options.skyAnimation);
            renderer.setAnimationSpeed(options.skyAnimationSpeed);
            document.body.style.setProperty("--live-sky-panel-opacity",String(options.skyPanelOpacity/100));
            document.body.style.setProperty("--live-sky-graph-opacity",String(options.skyGraphOpacity/100));
            document.body.style.setProperty("--live-sky-scene-opacity",String((100-options.skySceneOpacity)/100));
            if (!unsubscribe) unsubscribe = subscribe(update);
            else update(state);
        },
        destroy() {
            liveGridFeed?.pause(true);
            stop();
        }
    };
}
