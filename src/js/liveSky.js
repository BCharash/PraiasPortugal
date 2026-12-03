/* Main-app sky consumer. Weather requests and solar ticks remain app-owned. */
const SKY_CONTROL_INKS = ["#071b33", "#f8fbff"];

function skyGradientStops(gradient) {
    return Array.from(gradient.matchAll(/#([\da-f]{6})\s+([\d.]+)%/gi), ([, hex, percent]) => ({
        position: Number(percent) / 100,
        rgb: hex.match(/../g).map(channel => parseInt(channel, 16) / 255)
    }));
}

function skyTextContrast(stops, top, bottom) {
    if (stops.length < 2) return {color:SKY_CONTROL_INKS[1], halo:false};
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
    return {color: SKY_CONTROL_INKS[dark >= light ? 0 : 1], halo: Math.max(dark, light) < 4.5};
}

function createLiveSkyController({subscribe, onState = () => {}}) {
    let renderer = null, unsubscribe = null, state = null, options = {};
    const scene = document.getElementById("liveSkyScene");
    const controls = Array.from(document.querySelectorAll(
        "#dashboardRefresh, #dashboardRefreshStatus, #liveSkyDetails summary, #dashboardCurrentConditions"));
    let gradient = "", stops = [], contrastFrame = 0;
    function updateControlContrast() {
        contrastFrame = 0;
        if (!stops.length) return;
        const height = Math.max(1, window.innerHeight);
        const measurements = controls.map(control => [control, control.getBoundingClientRect()]);
        for (const [control, {top, bottom, height:controlHeight}] of measurements) {
            if (!controlHeight) continue;
            const {color, halo} = skyTextContrast(stops, top / height, bottom / height);
            const opposite = color === SKY_CONTROL_INKS[0] ? SKY_CONTROL_INKS[1] : SKY_CONTROL_INKS[0];
            control.style.setProperty("--sky-text", color);
            control.style.setProperty("--sky-text-shadow", halo
                ? `1px 0 ${opposite}, -1px 0 ${opposite}, 0 1px ${opposite}, 0 -1px ${opposite}`
                : "none");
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
                for (const control of controls) {
                    control.style.removeProperty("--sky-text");
                    control.style.removeProperty("--sky-text-shadow");
                }
            }
        }
        scheduleContrast();
    }
    const contrastObserver = new ResizeObserver(scheduleContrast);
    function update(next) {
        state = next;
        if (!renderer) return;
        const visible = !!next?.beach && !!next.clock;
        scene.hidden = !visible;
        renderer.setEnabled(visible);
        renderer.credits.hidden = !visible;
        document.body.dataset.liveSky = visible ? "enabled" : "disabled";
        if (visible) {
            renderer.update(next.beach,next.weather,{
                time:next.clock.civilTime,utcOffsetSeconds:next.clock.utcOffsetSeconds});
            setGradient(renderer.root.style.getPropertyValue("--sky-gradient"));
        } else setGradient("");
        onState(next,renderer.getInputs());
    }
    function stop() {
        unsubscribe?.(); unsubscribe = null;
        renderer?.destroy(); renderer = null;
        scene.hidden = true;
        setGradient("");
        if (contrastFrame) cancelAnimationFrame(contrastFrame);
        contrastFrame = 0;
        contrastObserver.disconnect();
        window.removeEventListener("scroll", scheduleContrast);
        window.removeEventListener("resize", scheduleContrast);
        delete document.body.dataset.liveSky;
    }
    return {
        setOptions(next) {
            options = next;
            if (!options.skyEnabled) {stop();onState(null);return;}
            if (!renderer) {
                renderer = createSkyBackground({mount:scene, creditMount:document.getElementById("liveSkyAttribution")});
                controls.forEach(control => contrastObserver.observe(control));
                window.addEventListener("scroll", scheduleContrast, {passive:true});
                window.addEventListener("resize", scheduleContrast);
            }
            renderer.setRendering(options.skyRendering);
            renderer.setMotionEnabled(options.skyAnimation);
            renderer.setAnimationSpeed(options.skyAnimationSpeed);
            document.body.style.setProperty("--live-sky-panel-opacity",String(options.skyPanelOpacity/100));
            if (!unsubscribe) unsubscribe = subscribe(update);
            else update(state);
        },
        destroy:stop
    };
}
