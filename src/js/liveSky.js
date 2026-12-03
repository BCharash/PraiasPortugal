/* Main-app sky consumer. Weather requests and solar ticks remain app-owned. */
function createLiveSkyController({subscribe, onState = () => {}}) {
    let renderer = null, unsubscribe = null, state = null, options = {};
    const scene = document.getElementById("liveSkyScene");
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
            document.body.style.setProperty("--live-sky-gradient",renderer.root.style.getPropertyValue("--sky-gradient"));
        }
        onState(next,renderer.getInputs());
    }
    function stop() {
        unsubscribe?.(); unsubscribe = null;
        renderer?.destroy(); renderer = null;
        scene.hidden = true;
        document.body.style.removeProperty("--live-sky-gradient");
        delete document.body.dataset.liveSky;
    }
    return {
        setOptions(next) {
            options = next;
            if (!options.skyEnabled) {stop();onState(null);return;}
            if (!renderer) renderer = createSkyBackground({mount:scene, creditMount:document.getElementById("liveSkyAttribution")});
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
