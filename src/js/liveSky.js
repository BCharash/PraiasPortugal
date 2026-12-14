/* Main-app sky consumer. Weather requests and solar ticks remain app-owned. */
const SKY_TILES = ".dashboard-data-card, #cloudSunCard";
const SKY_SWITCHABLE_LABELS = ".forecast-chart-controls[data-position='bottom'] > label, .app-build";
const SKY_HALO_TARGETS = [
    "#dashboardPage", "#dashboardStatus", "#alertsWidget", "#dashboardLightning",
    "#dashboardSkyControls", "#dashboardCurrentConditions", "#currentConditionsForecast",
    "#celestialGraphic", "#conditionsOverlay", "#liveSkyPreviewTime",
    SKY_TILES, "#dashboardAirHeading", "#dashboardSeaHeading", "#dashboardMarineStatus",
    "#dashboardChartsHeading", ".forecast-chart-controls > *", ".forecast-chart-range", ".forecast-chart-card",
    "#dashboardPage .app-build", "#dashboardPage dialog"
].join(", ");

function clampSkyChannel(value) {
    return Math.max(0, Math.min(1, value));
}

function skyGradientStops(gradient) {
    return Array.from(gradient.matchAll(/#([\da-f]{6})\s+([\d.]+)%/gi), ([, hex, percent]) => ({
        position: Number(percent) / 100,
        rgb: hex.match(/../g).map(channel => parseInt(channel, 16) / 255)
    }));
}

function skyLuminances(rgb) {
    const toLinear = value => value <= .04045 ? value / 12.92 : ((value + .055) / 1.055) ** 2.4;
    const luminance = ([r, g, b]) => .2126 * r + .7152 * g + .0722 * b;
    const [r, g, b] = rgb.map(toLinear);
    // Machado et al. full protanopia simulation in linear RGB.
    const protan = [
        .152286 * r + 1.052583 * g - .204868 * b,
        .114503 * r + .786281 * g + .099216 * b,
        -.003882 * r - .048116 * g + 1.051998 * b
    ].map(clampSkyChannel);
    return [luminance([r, g, b]), luminance(protan)];
}

function sampleSkyGradient(stops, position) {
    const upper = stops.findIndex(stop => stop.position >= position);
    if (upper <= 0) return stops[upper === 0 ? 0 : stops.length - 1].rgb;
    const start = stops[upper - 1], end = stops[upper];
    const fraction = (position - start.position) / (end.position - start.position);
    return start.rgb.map((value, i) => value + (end.rgb[i] - value) * fraction);
}

function skyMinimumContrast(backgrounds, color) {
    const ink = skyLuminances(color.slice(1).match(/../g).map(channel => parseInt(channel, 16) / 255));
    return Math.min(...backgrounds.flatMap(background => background.map((value, i) =>
        (Math.max(ink[i], value) + .05) / (Math.min(ink[i], value) + .05))));
}

function skyHaloAppearance(stops, positions, tint, opacity, canSwitchInk = false) {
    const backgrounds = positions.map(position => {
        const sky = sampleSkyGradient(stops, position);
        return skyLuminances(sky.map((channel, i) => channel * (1 - opacity) + tint[i] * opacity));
    });
    if (canSwitchInk && skyMinimumContrast(backgrounds, "#ffffff") < 4.5) {
        const navyContrast = skyMinimumContrast(backgrounds, "#071b33");
        if (navyContrast >= 4.5)
            return {darkInk: true, strength: .32 + .3 * clampSkyChannel((7 - navyContrast) / 2.5)};
    }
    return {darkInk: false, strength: clampSkyChannel((5 - skyMinimumContrast(backgrounds, "#c4d5e9")) / 3.5) * .78};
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
        solarIrradiance:read("shortwave_radiation_instant"),
        uvIndex:read("uv_index"),
        hourlySunshineDuration:hourly?.sunshine_duration?.[sunshineIndex] ?? null
    };
}

function createLiveSkyController({subscribe, onState = () => {}, onScrub = () => {}}) {
    let renderer = null, unsubscribe = null, state = null, options = {};
    const scene = document.getElementById("liveSkyScene");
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
        preview = {...next, clock, weather:skyForecastWeather(next.weather, clock), planets, maxPlanetAltitude};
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
    const haloTargets = Array.from(document.querySelectorAll(SKY_HALO_TARGETS));
    const celestialSky = document.getElementById("celestialSky");
    let gradient = "", stops = [], contrastFrame = 0;
    function measureHalo(target, viewportHeight, scene) {
        const bounds = target.getBoundingClientRect();
        if (!bounds.height || bounds.bottom <= 0 || bounds.top >= viewportHeight) return null;
        const isSceneText = scene && celestialSky.contains(target);
        const fill = (isSceneText ? scene.fill : getComputedStyle(target).backgroundColor).match(/[\d.]+/g)?.map(Number);
        if (!fill || fill.length < 3) return null;
        const [red, green, blue, opacity = 1] = fill;
        const tint = [red, green, blue].map(channel => channel / 255);
        let visibleBounds = [bounds];
        if (target.matches(SKY_TILES)) {
            const summary = "summary .environment-card-reading, .cloud-summary-primary, " +
                ":scope[data-sunshine-fits='true'] .cloud-summary-sun, :scope > .metric-secondary";
            const readings = target.querySelectorAll(target.open
                ? summary + ", .pane-details .environment-card-reading, .environment-metrics > div, .pane-details .metric-secondary"
                : summary);
            const visibleReadings = [...readings].map(reading => reading.getBoundingClientRect())
                .filter(({height, top, bottom}) => height && bottom > 0 && top < viewportHeight);
            if (visibleReadings.length) visibleBounds = visibleReadings;
        }
        const positions = visibleBounds.flatMap(({top, bottom}) => {
            const origin = isSceneText ? scene.top : 0;
            const span = isSceneText ? scene.height : viewportHeight;
            const first = Math.max(top, origin, 0), last = Math.min(bottom, origin + span, viewportHeight);
            if (first > last) return [];
            return [first, (first + last) / 2, last].map(y => clampSkyChannel((y - origin) / span));
        });
        if (!positions.length) return {darkInk: false, strength: 0};
        const surfaceOpacity = isSceneText ? (options.skySceneOpacity ?? 0) / 100 : opacity;
        return skyHaloAppearance(stops, positions, tint, surfaceOpacity, target.matches(SKY_SWITCHABLE_LABELS));
    }

    function updateDashboardHalo() {
        contrastFrame = 0;
        if (!stops.length) return;
        const height = Math.max(1, window.innerHeight);
        let scene = null;
        if (celestialSky) {
            const bounds = celestialSky.getBoundingClientRect();
            const style = getComputedStyle(celestialSky);
            const horizon = parseFloat(style.getPropertyValue("--sky-horizon-inset")) || 70;
            if (bounds.height > horizon) scene = {top: bounds.top, height: bounds.height - horizon, fill: style.backgroundColor};
        }
        const measurements = haloTargets.map(target => [target, measureHalo(target, height, scene)]);
        for (const [target, appearance] of measurements) {
            if (!appearance) continue;
            const {darkInk, strength} = appearance;
            const compact = target.matches(".forecast-chart-controls > label, .forecast-chart-range, .app-build");
            const core = Math.min(.98, strength * (compact ? 1.65 : 1));
            const edge = strength * (compact ? 1.1 : .65);
            const haloColor = darkInk ? "255 255 255" : "7 27 51";
            const halo = strength > .01
                ? `0 0 1px rgb(${haloColor} / ${core.toFixed(2)}), 0 0 ${compact ? 2 : 3}px rgb(${haloColor} / ${edge.toFixed(2)})`
                : "none";
            target.dataset.skyHalo = "";
            target.style.setProperty("--sky-dashboard-halo", halo);
            if (darkInk) target.style.setProperty("--sky-label-ink", "#071b33");
            else target.style.removeProperty("--sky-label-ink");
        }
    }
    function scheduleContrast() {
        if (!contrastFrame && stops.length) contrastFrame = requestAnimationFrame(updateDashboardHalo);
    }
    function setGradient(value) {
        if (value !== gradient) {
            gradient = value;
            stops = skyGradientStops(value);
            if (value) document.body.style.setProperty("--live-sky-gradient", value);
            else {
                document.body.style.removeProperty("--live-sky-gradient");
                for (const target of haloTargets) {
                    delete target.dataset.skyHalo;
                    target.style.removeProperty("--sky-dashboard-halo");
                    target.style.removeProperty("--sky-label-ink");
                }
            }
        }
        scheduleContrast();
    }
    const contrastObserver = new ResizeObserver(scheduleContrast);
    function update(next) {
        if (next?.beach?.id !== state?.beach?.id || next?.beach?.latitude !== state?.beach?.latitude ||
            next?.beach?.longitude !== state?.beach?.longitude) resetPreview();
        state = next;
        if (!renderer) return;
        const visible = !!next?.beach && !!next.clock;
        scene.hidden = !visible;
        scrubber.hidden = !visible;
        renderer.setEnabled(visible);
        renderer.credits.hidden = !visible;
        document.body.dataset.liveSky = visible ? "enabled" : "disabled";
        if (visible) {
            next = updatePreview(next);
            renderer.update(next.beach,next.weather,{
                time:next.clock.civilTime,utcOffsetSeconds:next.clock.utcOffsetSeconds,
                atmosphere:options.skyAtmosphere !== false});
            setGradient(options.skyAtmosphere === false
                ? "linear-gradient(180deg, #10192d 0%, #10192d 100%)"
                : renderer.root.style.getPropertyValue("--sky-gradient"));
        } else {
            resetPreview();
            setGradient("");
        }
        onState(next,renderer.getInputs());
    }
    function stop() {
        unsubscribe?.(); unsubscribe = null;
        renderer?.destroy(); renderer = null;
        scene.hidden = true;
        scrubber.hidden = true;
        resetPreview();
        setGradient("");
        if (contrastFrame) cancelAnimationFrame(contrastFrame);
        contrastFrame = 0;
        contrastObserver.disconnect();
        window.removeEventListener("scroll", scheduleContrast);
        window.removeEventListener("resize", scheduleContrast);
        delete document.body.dataset.liveSky;
    }
    return {
        getPreview: () => preview,
        checkPreviewDeadline,
        onTooltipVisibilityChange: schedulePreviewReset,
        setOptions(next) {
            options = next;
            if (!options.skyEnabled) {stop();onState(null);return;}
            if (!renderer) {
                renderer = createSkyBackground({
                    mount:scene,
                    creditMount:document.getElementById("liveSkyAttribution"),
                    decorativeStars:false
                });
                haloTargets.forEach(target => contrastObserver.observe(target));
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
        destroy:stop
    };
}
