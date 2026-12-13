/* Main-app sky consumer. Weather requests and solar ticks remain app-owned. */
const SKY_CONTROL_INKS = ["#071b33", "#f8fbff"];

function skyGradientStops(gradient) {
    return Array.from(gradient.matchAll(/#([\da-f]{6})\s+([\d.]+)%/gi), ([, hex, percent]) => ({
        position: Number(percent) / 100,
        rgb: hex.match(/../g).map(channel => parseInt(channel, 16) / 255)
    }));
}

function skyTextContrast(stops, top, bottom) {
    if (stops.length < 2) return "light";
    const clamp = value => Math.max(0, Math.min(1, value));
    const toLinear = value => value <= .04045 ? value / 12.92 : ((value + .055) / 1.055) ** 2.4;
    const luminance = ([r, g, b]) => .2126 * r + .7152 * g + .0722 * b;
    const lightness = rgb => {
        const [r, g, b] = rgb.map(toLinear);
        // Machado et al. full protanopia simulation in linear RGB.
        const protan = [
            .152286 * r + 1.052583 * g - .204868 * b,
            .114503 * r + .786281 * g + .099216 * b,
            -.003882 * r - .048116 * g + 1.051998 * b
        ].map(clamp);
        return [luminance([r, g, b]), luminance(protan)];
    };
    const sample = position => {
        const upper = stops.findIndex(stop => stop.position >= position);
        if (upper <= 0) return stops[upper === 0 ? 0 : stops.length - 1].rgb;
        const start = stops[upper - 1], end = stops[upper];
        const fraction = (position - start.position) / (end.position - start.position);
        return start.rgb.map((value, i) => value + (end.rgb[i] - value) * fraction);
    };
    const positions = [clamp(top), clamp((top + bottom) / 2), clamp(bottom)];
    const backgrounds = positions.map(position => lightness(sample(position)));
    const contrast = color => {
        const ink = lightness(color.slice(1).match(/../g).map(channel => parseInt(channel, 16) / 255));
        return Math.min(...backgrounds.flatMap(background => background.map((value, i) =>
            (Math.max(ink[i], value) + .05) / (Math.min(ink[i], value) + .05))));
    };
    const dark = contrast(SKY_CONTROL_INKS[0]), light = contrast(SKY_CONTROL_INKS[1]);
    // Prefer the shadowed light ink a little sooner on medium-bright skies.
    return dark >= 5.0 && dark >= light ? "dark" : "light";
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
        const locale = options.language === "pt" ? "pt-PT" : "en-GB";
        const dateText = new Intl.DateTimeFormat(locale, {
            timeZone:"Europe/Lisbon", weekday:"short", day:"numeric", month:"short", year:"numeric"
        }).format(date);
        const timeText = new Intl.DateTimeFormat(locale, {
            timeZone:"Europe/Lisbon", hour:"2-digit", minute:"2-digit", hourCycle:"h23"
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
    const controls = Array.from(document.querySelectorAll(
        "#dashboardSkyControls, #dashboardCurrentConditions"));
    let gradient = "", stops = [], contrastFrame = 0;
    function updateControlContrast() {
        contrastFrame = 0;
        if (!stops.length) return;
        const height = Math.max(1, window.innerHeight);
        const measurements = controls.map(control => [control, control.getBoundingClientRect()]);
        for (const [control, {top, bottom, height:controlHeight}] of measurements) {
            if (!controlHeight) continue;
            control.dataset.skyInk = skyTextContrast(stops, top / height, bottom / height);
        }
    }
    function scheduleContrast() {
        if (!contrastFrame && stops.length) contrastFrame = requestAnimationFrame(updateControlContrast);
    }
    function setGradient(value) {
        if (value !== gradient) {
            gradient = value;
            stops = skyGradientStops(value);
            if (value) document.body.style.setProperty("--live-sky-gradient", value);
            else {
                document.body.style.removeProperty("--live-sky-gradient");
                for (const control of controls) delete control.dataset.skyInk;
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
                controls.forEach(control => contrastObserver.observe(control));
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
