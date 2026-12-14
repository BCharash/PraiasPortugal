/* Injected only by the local contrast capture runner. */
(() => {
    const scenarios = {
        clear: ["clear", "12:00"],
        pale: ["high95", "12:00"],
        overcast: ["overcast", "12:00"],
        sunset: ["clear", "17:33"],
        twilight: ["dusk", "18:10"],
        night: ["night", "22:00"]
    };
    const colors = {
        air: ["#ffda83", "#503300", "#332500"],
        sea: ["#94e5f1", "#004e5b", "#003840"],
        uv: ["#d3baff", "#48276a", "#342049"],
        secondary: ["#f8fbff", "#071b33", "#020c1d"]
    };
    const hybridChoices = new Map();

    const targets = [
        ["Beach heading", "#dashboardBeachName", "sea"],
        ["Air value and unit", "#dashboardAirReading", "air"],
        ["Air high–low", "#dashboardAirRange", "secondary"],
        ["Wind value and unit", "#dashboardWind", "air"],
        ["Wind direction and icon", "#dashboardWindDirection", "air"],
        ["Wind gusts", "#dashboardWindGusts", "secondary"],
        ["Gusts label", '[data-dashboard-reading="windGusts"] > :first-child', "secondary"],
        ["Wind tile icon", "#windCard .metric-symbol", "air", "icon"],
        ["Air tile icon", '[data-dashboard-pane="airTemperature"] .metric-symbol', "air", "icon"],
        ["Air tile chevron", '[data-dashboard-pane="airTemperature"] summary', "secondary", "chevron"],
        ["Sea temperature and unit", "#dashboardSeaTemp", "sea"],
        ["Sea temperature icon", "#seaCard .metric-symbol", "sea", "icon"],
        ["Wave height and unit", "#dashboardSurf", "sea"],
        ["Wave period", "#dashboardSurfPeriod", "secondary"],
        ["Cloud label", ".cloud-summary-primary", "secondary"],
        ["Temperature numerical value", ":is(#dashboardAirTempValue,[data-contrast-lab-temperature])", "air"],
        ["Temperature minimum", "#dashboardTempMin", "air"],
        ["Temperature maximum", "#dashboardTempMax", "air"],
        ["Temperature arc", "#dashboardTempTrack", "air", "arc"],
        ["Temperature marker", "#dashboardTempMarker", "air", "marker"],
        ["UV numerical value", "#dashboardUVValue", "uv"],
        ["UV risk label", "#dashboardUVRisk", "uv"],
        ["UV scale labels", "#dashboardUVRange .arc-gauge-endpoints", "uv"],
        ["UV arc", "#dashboardUVTrack", "uv", "arc"],
        ["UV current marker", "#dashboardUVCurrentMarker", "uv", "marker"],
        ["UV forecast peak marker", "#dashboardUVMaxMarker", "uv", "marker"]
    ];

    const sheet = document.createElement("style");
    sheet.textContent = `
        [data-contrast-lab-reference] :where([data-sky-foreground="text"]) {
            -webkit-text-fill-color: currentColor !important;
        }
        [data-contrast-lab-reference] :where([data-sky-foreground="text"] .environment-direction-head) {
            color: var(--reading-color, #f8fbff) !important;
        }
        [data-contrast-lab-reference] :where([data-sky-foreground="svg"]) { stroke: currentColor !important; }
        [data-contrast-lab-reference] :where([data-sky-foreground="chevron"])::after {
            border-color: currentColor !important;
        }
        [data-contrast-lab-hide] { visibility: hidden !important; }
        [data-contrast-lab-quiet] { text-shadow: none !important; }
        [data-contrast-lab-paint] {
            color: var(--contrast-lab-ink) !important;
            -webkit-text-fill-color: var(--contrast-lab-ink) !important;
            text-shadow: none !important;
        }
        [data-contrast-lab-paint] :is(span, strong, b) { color: inherit !important; }
        [data-contrast-lab-pseudo="chevron"]::after { border-color: var(--contrast-lab-ink) !important; }
        [data-contrast-lab-pseudo="arc"]::before {
            background: conic-gradient(from 225deg, var(--contrast-lab-ink) 270deg, transparent 270deg) !important;
        }
        [data-contrast-lab-pseudo="marker"]::before { background: var(--contrast-lab-ink) !important; }
        [data-contrast-lab-mask="chevron"]::after,
        [data-contrast-lab-mask="arc"]::before,
        [data-contrast-lab-mask="marker"]::before { visibility: hidden !important; }
    `;
    document.head.append(sheet);

    const hex = color => color.match(/[\da-f]{2}/gi).map(channel => parseInt(channel, 16) / 255);
    const rgb = color => color.match(/[\d.]+/g).slice(0, 3).map(channel => Number(channel) / 255);
    const toHex = channels => "#" + channels.map(channel => Math.round(channel * 255).toString(16).padStart(2, "0")).join("");
    const overFrames = async () => {
        await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    };
    const imageFrom = async data => {
        const image = new Image();
        image.src = "data:image/png;base64," + data;
        await image.decode();
        const canvas = document.createElement("canvas");
        canvas.width = image.width;
        canvas.height = image.height;
        const context = canvas.getContext("2d", {willReadFrequently:true});
        context.drawImage(image, 0, 0);
        return {canvas, context, pixels: context.getImageData(0, 0, canvas.width, canvas.height)};
    };

    let readings = [], activeScene, activeClouds;
    const remembered = new Set();
    function restore() {
        for (const node of remembered) {
            for (const name of ["paint", "pseudo", "mask", "hide", "quiet"]) node.removeAttribute("data-contrast-lab-" + name);
            node.style.removeProperty("--contrast-lab-ink");
        }
    }

    async function scene(key, opacity, font, animate = false) {
        restore();
        const [fixture, time] = scenarios[key];
        activeScene = key;
        const data = currentDashboardData;
        const weather = {...data.weather, ...skyPreviewFixtures.weather(fixture, data.beach)};
        // Hold the measurement values constant while changing the visual background.
        const currentTime = "2026-11-07T" + time;
        Object.assign(weather, {currentTime, airTemperature:18, lowTemperature:14, highTemperature:21,
            uvIndex:4, uvIndexMax:5, uvIndexClearSkyMax:7,
            dailyUvForecasts: {"2026-11-07": {peak:5, clearSkyPeak:7}}});
        const clock = environmentContext.clock(weatherTime.parseConditionTime(currentTime, 0));
        environmentSubscribers.forEach(listener => listener({...getApplicationEnvironment(), weather, clock}));
        updateDashboard({...data, weather, marine:skyPreviewFixtures.marine(), marineScope:"coastal",
            marinePending:false, marineStatus:"ready", airQuality:{aqi:40, pm25:8, pm10:16, dust:1}});
        const slider = document.getElementById("skyOpacitySlider");
        slider.value = opacity;
        slider.dispatchEvent(new Event("input"));
        if (appState.settings.fontSize !== font) {
            appState.settings.fontSize = font;
            applyTextSize();
        }
        if (appState.settings.skyAnimation !== animate) {
            appState.settings.skyAnimation = animate;
            applyLiveSkySettings();
        }
        activeClouds = weather.cloudCover > 0;
        window.scrollTo(0, 0);
        await overFrames();
        updateDashboardWeatherGauges(weather, clock);
        const temperature = document.getElementById("dashboardAirTemp");
        const match = /^([+-]?\d+(?:[.,]\d+)?)(.*)$/.exec(temperature.textContent);
        if (match && !temperature.querySelector("#dashboardAirTempValue")) {
            const number = document.createElement("span");
            number.dataset.contrastLabTemperature = "";
            number.textContent = match[1];
            temperature.replaceChildren(number, match[2]);
        }
        // Keep the production high-cloud layer and stress the text against a paler
        // version of the daylight gradient, starting at its production bottom stop.
        const sky = document.querySelector("#liveSkyScene .preview-sky");
        const gradient = key === "pale" ? "linear-gradient(180deg, #8ec5fc 0%, #b8dafa 50%, #e8f3ff 100%)"
            : sky.style.getPropertyValue("--sky-gradient");
        document.body.style.setProperty("--live-sky-gradient", gradient);
        return {gradient, cloudy:activeClouds, solarElevation:Number(sky.dataset.solarElevation),
            persistentDecks:skyPersistentDecks(sky), paleStress:key === "pale"};
    }

    function geometry(node, kind, pseudoStyle) {
        const bounds = node.getBoundingClientRect();
        if (kind === "chevron") {
            const size = parseFloat(pseudoStyle.width);
            const left = bounds.right - parseFloat(pseudoStyle.insetInlineEnd) - size;
            const top = bounds.top + parseFloat(pseudoStyle.insetBlockStart);
            return {left:left - 2, right:left + size + 2, top:top - 2, bottom:top + size + 2};
        }
        if (kind === "marker") {
            const size = Math.max(parseFloat(pseudoStyle.width), parseFloat(pseudoStyle.height));
            const width = node.offsetWidth, height = node.offsetHeight;
            const transform = new DOMMatrix(getComputedStyle(node).transform);
            const dy = parseFloat(pseudoStyle.top) - height / 2;
            const x = bounds.left + bounds.width / 2 + transform.c * dy;
            const y = bounds.top + bounds.height / 2 + transform.d * dy;
            return {left:x - size / 2, right:x + size / 2, top:y - size / 2, bottom:y + size / 2};
        }
        if (kind === "text") {
            const range = document.createRange();
            range.selectNodeContents(node);
            return range.getBoundingClientRect();
        }
        return bounds;
    }

    function mask() {
        restore();
        // Compare from the preferred paints even after production enables
        // foreground selection. This attribute is never set by the app.
        document.documentElement.dataset.contrastLabReference = "";
        const decks = skyPersistentDecks(document.querySelector("#liveSkyScene .preview-sky"));
        readings = targets.flatMap(([label, selector, family, kind = "text"]) => {
            const node = document.querySelector(selector);
            if (!node?.getClientRects().length || node.hidden) return [];
            const pseudo = kind === "chevron" ? "::after" : kind === "marker" || kind === "arc" ? "::before" : null;
            const style = getComputedStyle(node, pseudo);
            if (pseudo && style.content === "none") return [];
            const rect = geometry(node, kind, style);
            const {left, top, right, bottom} = rect;
            if (!(bottom > top && right > left) || top < 0 || bottom > innerHeight || left < 0 || right > innerWidth) return [];
            const gauge = node.closest(".arc-gauge");
            const gaugeStyle = gauge && getComputedStyle(gauge);
            const original = kind === "arc" ? ["--arc-start", "--arc-end"].map(name => gaugeStyle.getPropertyValue(name).trim())
                : [toHex(rgb(kind === "chevron" ? style.borderRightColor : kind === "marker" ? style.backgroundColor : style.color))];
            remembered.add(node);
            return [{label, family, kind, node, original, alpha:Number(style.opacity), rect:{left, top, right, bottom},
                segments: modeledSegments(node, rect, decks)}];
        });
        // Collect before hiding so inherited styles and pseudo geometry are unchanged.
        for (const record of readings) {
            const {node, kind} = record;
            if (["chevron", "arc", "marker"].includes(kind)) node.dataset.contrastLabMask = kind;
            else node.dataset.contrastLabHide = "";
        }
    }

    async function sample(data) {
        const {pixels} = await imageFrom(data);
        for (const item of readings) {
            const {left, right, top, bottom} = item.rect;
            const seen = new Set();
            for (let y = Math.floor(top); y < Math.ceil(bottom); y += 2) {
                for (let x = Math.floor(left); x < Math.ceil(right); x += 2) {
                    const i = (y * pixels.width + x) * 4;
                    const [r, g, b] = pixels.data.subarray(i, i + 3);
                    seen.add((r << 16) | (g << 8) | b);
                }
            }
            item.backgrounds = [...seen].map(value => {
                const color = [value >> 16, (value >> 8) & 255, value & 255].map(channel => channel / 255);
                return {color, luminances: contrastMath.luminances(color)};
            });
        }
        restore();
    }

    function scores(paints, backgrounds, alpha) {
        let standard = Infinity, protanopia = Infinity;
        for (const color of paints) {
            const ink = hex(color);
            const opaque = contrastMath.luminances(ink);
            for (const {color: backdrop, luminances} of backgrounds) {
                const painted = alpha === 1 ? opaque : contrastMath.luminances(contrastMath.compositeOverOpaque(ink, alpha, backdrop));
                const ratios = contrastMath.ratios(painted, luminances);
                standard = Math.min(standard, ratios.standard);
                protanopia = Math.min(protanopia, ratios.protanopia);
            }
        }
        return {standard, protanopia, effective:Math.min(standard, protanopia)};
    }

    function modeledSegments(node, rect, decks) {
        const stops = skyGradientStops(document.body.style.getPropertyValue("--live-sky-gradient"));
        const sceneNode = node.closest("#celestialSky");
        let origin = 0, height = innerHeight, layers, scene = null;
        if (sceneNode) {
            const style = getComputedStyle(sceneNode);
            const bounds = sceneNode.getBoundingClientRect();
            origin = bounds.top;
            height = bounds.height - (parseFloat(style.getPropertyValue("--sky-horizon-inset")) || 70);
            if (height <= 0 || rect.top < origin || rect.bottom > origin + height) return null;
            scene = {fill:rgb(style.backgroundColor), decks,
                alpha:Number(document.body.style.getPropertyValue("--live-sky-scene-opacity"))};
            layers = [];
        } else {
            layers = skyTextLayers(node, {includeTarget:true});
        }
        const first = contrastMath.clampUnit((rect.top - origin) / height);
        const last = contrastMath.clampUnit((rect.bottom - origin) / height);
        return skyForegroundSegments(stops, first, last, layers, scene);
    }

    function hybridEligible(item) {
        return !item.node.closest(".arc-gauge") || item.label.endsWith("numerical value");
    }

    function minimumFor(kind) { return kind === "text" ? 4.5 : 3; }

    function selectHybrid(group) {
        const key = group[0].label;
        const color = selectSkyForeground(group.map(item => ({
            ...item, gaugeValue:item.label.endsWith("numerical value"), minimum:minimumFor(item.kind)
        })), hybridChoices.get(key));
        hybridChoices.set(key, color);
        return {color, category: !color ? "original" : SKY_NEUTRAL_INKS.includes(color) ? "neutral" : "semantic"};
    }

    function hybridGroup(item) {
        if (item.label === "Air tile icon" || item.label === "Air value and unit") return "air primary";
        if (item.label === "Wind tile icon" || item.label === "Wind value and unit") return "wind primary";
        if (item.label === "Sea temperature icon" || item.label === "Sea temperature and unit") return "sea primary";
        return item.label;
    }

    function treatment(mode) {
        restore();
        const selections = new Map();
        if (mode === "hybrid") {
            const groups = new Map();
            for (const item of readings.filter(hybridEligible)) {
                const group = hybridGroup(item);
                if (!groups.has(group)) groups.set(group, []);
                groups.get(group).push(item);
            }
            for (const group of groups.values()) {
                const choice = selectHybrid(group);
                for (const item of group) selections.set(item, choice);
            }
        }
        const rows = readings.map(item => {
            const {label, family, kind, node, original, alpha, backgrounds, segments} = item;
            const graphic = kind === "arc" || kind === "marker";
            const minimum = graphic || kind === "icon" || kind === "chevron" ? 3 : 4.5;
            const enhanced = graphic ? 4.5 : 7;
            let active = original, ratios = scores(original, backgrounds, alpha);
            const scope = !hybridEligible(item) ? "preserved gauge part" : kind === "text" ? "adaptable text" : "functional graphic";
            const hybrid = selections.get(item);
            if (mode === "hybrid") {
                if (hybrid && (kind === "text" || kind === "icon")) node.dataset.contrastLabQuiet = "";
                if (hybrid?.color) {
                    active = [hybrid.color];
                    ratios = scores(active, backgrounds, alpha);
                    node.style.setProperty("--contrast-lab-ink", hybrid.color);
                    if (kind === "chevron") node.dataset.contrastLabPseudo = kind;
                    else node.dataset.contrastLabPaint = "";
                }
            } else if (mode !== "original" && scope !== "preserved gauge part") {
                const paintedNode = node;
                const candidates = mode === "neutral" ? colors.secondary : colors[family];
                // Keep the original arc or glyph color when it already meets the minimum.
                // Marker candidates change fill only. Shape and position stay with the application.
                for (const color of (mode === "neutral" || ratios.effective < minimum ? candidates : [])) {
                    const next = scores([color], backgrounds, alpha);
                    if (next.effective > ratios.effective || mode === "neutral" && active === original) {
                        active = [color]; ratios = next;
                    }
                    if (ratios.effective >= minimum) break;
                }
                paintedNode.style.setProperty("--contrast-lab-ink", active[0]);
                if ((graphic && active !== original) || kind === "chevron")
                    paintedNode.dataset.contrastLabPseudo = kind;
                else if (kind === "text" || kind === "icon") paintedNode.dataset.contrastLabPaint = "";
            }
            const modeled = skyModeledRatios(active, segments, alpha);
            return {label, kind, scope, paints:active, ...ratios, minimum, enhanced, sampleCount:backgrounds.length,
                modeledStandard:modeled?.standard ?? null, modeledProtanopia:modeled?.protanopia ?? null,
                category:mode === "hybrid" ? hybrid?.category ?? "preserved gauge part" : null,
                adjacentArcStandard:null, adjacentArcProtanopia:null};
        });
        for (const marker of rows.filter(row => row.kind === "marker")) {
            const arc = rows.find(row => row.label === (marker.label.startsWith("UV") ? "UV arc" : "Temperature arc"));
            if (!arc) continue;
            const adjacent = scores(marker.paints, arc.paints.map(paint => {
                const color = hex(paint);
                return {color, luminances: contrastMath.luminances(color)};
            }), 1);
            marker.adjacentArcStandard = adjacent.standard;
            marker.adjacentArcProtanopia = adjacent.protanopia;
        }
        return rows;
    }

    async function simulate(data) {
        const {canvas, context, pixels} = await imageFrom(data);
        const linear = Array.from({length:256}, (_, i) => contrastMath.linearize(i / 255));
        const encode = c => 255 * (c <= .0031308 ? 12.92 * c : 1.055 * c ** (1 / 2.4) - .055);
        const bytes = pixels.data;
        for (let i = 0; i < bytes.length; i += 4) {
            const color = contrastMath.protanopiaLinear([linear[bytes[i]], linear[bytes[i + 1]], linear[bytes[i + 2]]]);
            bytes[i] = encode(color[0]); bytes[i + 1] = encode(color[1]); bytes[i + 2] = encode(color[2]);
        }
        context.putImageData(pixels, 0, 0);
        return canvas.toDataURL("image/webp", .85).split(",")[1];
    }

    function cropRegions() {
        const regions = {air:document.querySelector("#dashboardAirHeading").parentElement,
            sea:document.querySelector("#dashboardSeaHeading").parentElement,
            temperature:document.getElementById("dashboardTemperatureRange"),
            uv:document.getElementById("dashboardUVRange")};
        return Object.fromEntries(Object.entries(regions).map(([name, node]) => {
            const rect = node.getBoundingClientRect();
            const x = Math.max(0, Math.floor(rect.left) - 5);
            const y = Math.max(0, Math.floor(rect.top) - 5);
            return [name, {x, y, width: Math.min(innerWidth, Math.ceil(rect.right) + 5) - x,
                height: Math.min(innerHeight, Math.ceil(rect.bottom) + 5) - y}];
        }).filter(([, rect]) => rect.width > 0 && rect.height > 0));
    }

    function candidateAudit() {
        const labels = new Set(["Air value and unit", "Wind value and unit", "Sea temperature and unit",
            "Wave height and unit", "Temperature numerical value", "UV numerical value"]);
        return readings.filter(item => labels.has(item.label)).map(({label, family, original, segments, alpha}) => ({
            label, candidates: [original[0], ...SKY_SEMANTIC_INKS[family], ...SKY_NEUTRAL_INKS].map(color =>
                ({color, ...skyModeledRatios([color], segments, alpha)}))
        }));
    }

    function gaugeDetails() {
        return [...document.querySelectorAll(".arc-gauge")].map(node => {
            const style = getComputedStyle(node);
            const arc = getComputedStyle(node.querySelector(".arc-gauge-track"), "::before");
            const properties = element => {
                const paint = getComputedStyle(element);
                return [paint.color, paint.fontSize, paint.fontWeight, paint.textShadow, element.textContent];
            };
            return {
                box: node.getBoundingClientRect().toJSON(),
                fill: style.backgroundColor, stroke: style.getPropertyValue("--arc-stroke"),
                arc: arc.backgroundImage, mask: arc.maskImage,
                labels: [...node.querySelectorAll(".arc-gauge-endpoints span, #dashboardUVRisk, #dashboardUVUnit")]
                    .map(properties),
                markers: [...node.querySelectorAll(".arc-gauge-marker")].map(element => {
                    const paint = getComputedStyle(element, "::before");
                    return [element.hidden, getComputedStyle(element).transform, paint.backgroundColor,
                        paint.width, paint.height, paint.borderRadius, paint.outline];
                })
            };
        });
    }

    window.contrastLab = {scene, mask, sample, treatment, simulate, restore, cropRegions, gaugeDetails, candidateAudit,
        resetHybrid: () => hybridChoices.clear(),
        status: () => ({scene:activeScene, cloudy:activeClouds, tiles:[...document.querySelectorAll(".dashboard-data-card, #cloudSunCard")]
            .map(node => getComputedStyle(node).backgroundColor), gauges:[...document.querySelectorAll(".arc-gauge")]
            .map(node => getComputedStyle(node).backgroundColor),
            graphOpacity: getComputedStyle(document.body).getPropertyValue("--live-sky-graph-opacity")})};
})();
