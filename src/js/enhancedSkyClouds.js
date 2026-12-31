// Production adapter for the revision 7 synthetic cloud atlas and scene.
const enhancedCloudAtlasUrl = new URL("../../assets/cloud-rendering-v7/", document.currentScript.src);

function projectEnhancedHorizonCloud(item, degreesToCanvasFraction, pixelFraction) {
    const top = Math.min(1, item.topElevation * degreesToCanvasFraction);
    const base = Math.max(0, item.baseElevation * degreesToCanvasFraction);
    const heightFraction = Math.max(pixelFraction, top - base);
    return {...item, y:1-base-heightFraction/2, heightFraction};
}

function createEnhancedSkyClouds(root, onHorizonPaint = () => {}, onRenderingStatus = () => {},
    onCloudFrame = () => {}) {
    const celestialGraphic = document.getElementById("celestialGraphic");
    const canvas = document.createElement("canvas");
    canvas.className = "preview-sky-enhanced-clouds";
    canvas.hidden = true;
    root.querySelector(".preview-sky-rain").before(canvas);
    const canvasOfSize = (width, height) => {
        const surface = document.createElement("canvas");
        surface.width = width;
        surface.height = height;
        return surface;
    };
    const atlas = new Map(), pending = new Map();
    let renderer = CloudRender.makeRenderer(atlas, canvasOfSize);
    let replayScene;
    const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
    const scenes = new Map();
    let active, sunlight, speed = 0, location, latitude, frame = 0, last = 0;
    let failed = null, destroyed = false;
    let reported, lastHorizonReport = -Infinity, paintedPlan, cloudDisplay, cloudExposureMatching = 0;
    let displayFrame = 0, lastPaint;

    function reportHorizon(result) {
        const key = result && [result.validTimeMs,result.kind,result.clouds,result.profileClouds].join("/");
        if (key === reported) return;
        reported = key;
        root.dataset.directionalPaintedClouds = String(result?.clouds ?? 0);
        onHorizonPaint(result);
    }

    async function loadSprite(name) {
        const maps = [], kind = name.slice(0, name.lastIndexOf("-"));
        let width, height;
        for (let channel = 0; channel < 3; channel++) {
            const image = new Image();
            image.src = new URL(`${name}-${channel}.png`, enhancedCloudAtlasUrl).href;
            await image.decode();
            if (destroyed || failed) return;
            width = image.naturalWidth;
            height = image.naturalHeight;
            const context = canvasOfSize(width, height).getContext("2d", {willReadFrequently:true});
            context.drawImage(image, 0, 0);
            maps.push(context.getImageData(0, 0, width, height).data);
        }
        atlas.set(name, {width, height, maps, kind});
    }

    function showEnhanced(visible) {
        canvas.hidden = !visible;
        root.toggleAttribute("data-enhanced-clouds", visible);
        if (!visible) {
            delete canvas.dataset.replayFrame;
            reportHorizon(null);
            onCloudFrame(null);
        }
    }

    function stopFrame() {
        cancelAnimationFrame(frame);
        frame = last = 0;
    }

    function fallback(reason) {
        if (destroyed || failed) return;
        failed = reason;
        stopFrame();
        showEnhanced(false);
        onRenderingStatus(reason);
    }

    function schedule() {
        if (!frame && active && !failed && !document.hidden && !destroyed) {
            frame = requestAnimationFrame(draw);
        }
    }

    function draw(now, displayOnly = false) {
        if (!displayOnly) frame = 0;
        if (!active || failed || destroyed || document.hidden) return;
        if (displayOnly) {
            if (lastPaint && !canvas.hidden && lastPaint.sunlight === sunlight) {
                const bounds = paint(lastPaint.items);
                if (sunlight.cloudAod != null) onCloudFrame({canvas,bounds});
            }
            return;
        }
        if (last && now - last < 32) { schedule(); return; }
        const motion = !reducedMotion.matches && speed > 0;
        if (last && motion) {
            active.scene.step((now - last) / 1000, speed);
            active.horizon.step((now - last) / 1000, speed);
        }
        last = now;
        const width = Math.min(root.clientWidth, root.clientWidth <= 760 ? 600 : 900);
        const style = getComputedStyle(root);
        const horizonInset = parseFloat(style.getPropertyValue("--sky-horizon-inset")) || 70;
        const extraHeight = parseFloat(style.getPropertyValue("--sky-extra-height")) || 0;
        const skyHeight = Math.max(0, root.clientHeight - horizonInset);
        const height = Math.min(340, Math.round(width * skyHeight / root.clientWidth));
        if (!width || !height) return;
        // Use the same linear altitude scale as the production Sun, Moon and horizon.
        // The lab panorama's square-root scale lifted low banks off the horizon.
        const graphicHeight = celestialGraphic?.clientHeight || root.clientHeight;
        const scale = getSkyPixelsPerDegree(latitude,graphicHeight-horizonInset-extraHeight)/skyHeight;
        const horizonItems = active.horizon.items().map(item => projectEnhancedHorizonCloud(item, scale,1/height));
        const items = [...active.scene.items(), ...horizonItems].sort((a, b) => b.depth - a.depth);
        const missing = new Set(items.map(item => item.name).filter(name => !atlas.has(name)));
        for (const name of missing) {
            if (pending.has(name)) continue;
            pending.set(name, loadSprite(name).catch(() => fallback("asset-failed")).finally(() => {
                pending.delete(name);
                schedule();
            }));
        }
        if (missing.size) {
            return;
        }
        if (canvas.width !== width) canvas.width = width;
        if (canvas.height !== height) canvas.height = height;
        let bounds;
        try {
            bounds = paint(items);
        } catch {
            fallback("draw-failed");
            return;
        }
        lastPaint = {items,sunlight};
        if (replayScene) {
            canvas.dataset.replayFrame = [replayScene.next.clock.instantMs,
                active.directional?.kind ?? "baseline"].join("/");
        }
        showEnhanced(true);
        onRenderingStatus(null);
        if (sunlight.cloudAod != null) onCloudFrame({canvas,bounds});
        if (active.directional && (active.directional !== paintedPlan || now-lastHorizonReport >= 1000)) {
            const geographicallyPlaced = items.filter(item => item.directional);
            paintedPlan = active.directional;
            lastHorizonReport = now;
            reportHorizon({kind:active.directional.kind, provider:active.directional.provider,
                product:active.directional.product, validTimeMs:active.directional.validTimeMs,
                clouds:new Set(geographicallyPlaced.map(item => item.id)).size,
                profileClouds:new Set(geographicallyPlaced.filter(item => item.windSample?.source === "regional-profile")
                    .map(item => item.id)).size});
        } else if (!active.directional) reportHorizon(null);
        const moving = scene => scene.clouds.some(cloud => cloud.vE || cloud.vN || cloud.windAge === Infinity);
        if (motion && (active.scene.activeTransition() || active.horizon.activeTransition() ||
            moving(active.scene) || moving(active.horizon))) schedule();
        else last = 0;
    }

    function paint(items) {
        return renderer.draw(canvas,items,sunlight,false,{
            enhanced:true,haze:30,incoming:100,motion:true,deform:true,
            cloudDisplay,cloudExposureWeight:cloudExposureMatching/100,
            opacity:active.opacity,illumination:active.illumination
        });
    }

    function refresh() {
        stopFrame();
        schedule();
    }

    const resize = new ResizeObserver(refresh);
    resize.observe(root);
    document.addEventListener("visibilitychange", refresh);
    reducedMotion.addEventListener("change", refresh);

    function updateHorizon(entry, directional, canAnimate) {
        if (!directional) {
            if (entry.directional) entry.horizon = new CloudMotion.Scene({max:64});
            entry.directional = null;
            return;
        }
        if (entry.directional === directional) return;
        let prior = entry.directional;
        if (prior?.kind === directional.kind && directional.validTimeMs < prior.validTimeMs &&
            (directional.mode === "replay" || entry.mode === "preview" && directional.kind === "model")) {
            entry.horizon = new CloudMotion.Scene({max:64});
            prior = null;
        }
        let revised = false;
        if (prior && prior.kind === directional.kind && prior.provider === directional.provider &&
            prior.product === directional.product && prior.mode === directional.mode) {
            revised = prior.validTimeMs === directional.validTimeMs &&
                ((directional.initializedAtMs ?? 0) > (prior.initializedAtMs ?? 0) ||
                    directional.kind === "satellite-hybrid" && directional.geometryRevision !== prior.geometryRevision);
            if (prior.validTimeMs >= directional.validTimeMs && !revised) return;
        } else if (prior) {
            entry.horizon = new CloudMotion.Scene({max:64});
        }
        entry.horizon.setWind(directional.kind==="satellite-hybrid" && directional.mode==="replay" ?
            () => ({e:0,n:0,source:"unavailable"}) : entry.remoteWind);
        const satelliteCount = directional.kind==="satellite-hybrid" ? directional.diagnostics.satelliteAnchors : 0;
        const anchors = directionalSky.representatives(directional).map(sample => {
            const geometrySource = directional.samples.indexOf(sample)<satelliteCount ? "satellite" : "directional-forecast";
            const bearing = sample.bearing * Math.PI / 180;
            const height = (sample.topKm + sample.baseKm) / 2;
            const layer = height >= 6 ? 0 : height >= 2.5 ? 1 : 2;
            const kind = ["cirrus_fibrous", "altostratus", "stratocumulus"][layer];
            const variant = Math.floor(sample.bearing * 13 + sample.distanceKm) % CloudFamilies.counts[kind];
            return {e:sample.distanceKm*Math.sin(bearing), n:sample.distanceKm*Math.cos(bearing),
                h:height, windHeightKm:sample.windHeightKm, layer, kind, name:`${kind}-${variant}`,
                size:Math.min(sample.footprintKm * 1.8, sample.distanceKm *
                    2 * Math.tan(sample.angularWidth * Math.PI / 360)),
                verticalHalfKm:(sample.topKm - sample.baseKm)/2,
                opacity:sample.cover * .82, flip:variant % 2 === 0, aspect:1, directional:true,geometrySource};
        });
        entry.horizon.satellite(anchors, directional.validTimeMs, directional.knownAt, !prior, revised);
        entry.directional = directional;
        if (!canAnimate) {
            for (let i = 0; i < 160 && entry.horizon.activeTransition(); i++) entry.horizon.step(.25, 0);
        }
    }

    return {
        setCloudDisplay(display,percent) {
            if (cloudDisplay === display && cloudExposureMatching === percent) return;
            const repaint = cloudExposureMatching || percent;
            cloudDisplay = display;
            cloudExposureMatching = percent;
            if (repaint && !displayFrame) {
                displayFrame = requestAnimationFrame(now => {
                    displayFrame = 0;
                    draw(now,true);
                });
            }
        },
        getCloudGeometry() {
            return canvas.hidden || !lastPaint ? [] : renderer.inspectGeometry(canvas,lastPaint.items);
        },
        getCloudDisplayDiagnostics() {
            return {percent:cloudExposureMatching,sceneExposure:cloudDisplay?.exposure ?? null,
                normalization:cloudDisplay ? atmosphericSkyAppearance.getCloudNormalization() : null,
                foregroundMethod:"infinite clear-sky ray times one minus E3 observer transmission (approximate)",
                luminanceBasis:"sprite texels with alpha > 16 before canvas compositing",
                representatives:canvas.hidden ? [] : renderer.inspect(cloudDisplay)};
        },
        update(beach, weather, sun, options) {
            if (replayScene !== options.replayScene) {
                replayScene = options.replayScene;
                stopFrame();
                showEnhanced(false);
                scenes.clear();
                active = lastPaint = paintedPlan = null;
                renderer = CloudRender.makeRenderer(atlas, canvasOfSize);
            }
            if (failed && (!options.retryResources || pending.size)) {
                onRenderingStatus(failed);
                return;
            }
            // Retry on the next ordinary environment update, after the failed
            // batch settles. A failed draw never schedules its own retry.
            failed = null;
            const layers = [weather?.cloudCoverHigh, weather?.cloudCoverMid, weather?.cloudCoverLow];
            if (!beach || (!layers.every(Number.isFinite) && !options.directional) || !Number.isFinite(sun?.azimuth)) {
                if (active) scenes.delete(active.mode);
                active = null;
                stopFrame();
                showEnhanced(false);
                onRenderingStatus("data-unavailable");
                delete root.dataset.directionalClouds;
                delete root.dataset.directionalValidTime;
                delete root.dataset.cloudWind;
                delete root.dataset.cloudMotionRate;
                return;
            }
            const key = JSON.stringify([beach.id, beach.latitude, beach.longitude]);
            latitude = beach.latitude;
            if (location !== key) {
                location = key;
                scenes.clear();
                showEnhanced(false);
            }
            const mode = options.preview ? "preview" : "live";
            let entry = scenes.get(mode);
            const initial = !entry;
            if (initial) {
                entry = {mode, scene:new CloudMotion.Scene(), horizon:new CloudMotion.Scene({max:64})};
                scenes.set(mode, entry);
            }
            if (active !== entry) {
                showEnhanced(false);
                stopFrame();
            }
            active = entry;
            sunlight = sun;
            const replay = options.preview && (options.wind?.mode === "replay" || options.directional?.mode === "replay");
            speed = options.animate ? replay && Number.isFinite(options.playbackRate) ?
                Math.max(0, Math.min(20, options.playbackRate)) : 1 : 0;
            const surface = CloudMotion.windVector(weather?.windSpeed, weather?.windDirection);
            const wind = options.wind;
            if (entry.wind !== wind || entry.surfaceE !== surface?.e || entry.surfaceN !== surface?.n || !entry.remoteWind) {
                entry.wind = wind;
                entry.surfaceE = surface?.e;
                entry.surfaceN = surface?.n;
                entry.remoteWind = cloud => {
                    if (wind) {
                        const {latitude, longitude} = directionalSky.destination(beach, cloud.e, cloud.n);
                        return wind.at(latitude, longitude, cloud.anchor?.windHeightKm ?? cloud.windHeightKm ?? cloud.h);
                    }
                    return {e:0, n:0, source:"unavailable"};
                };
                // The selected beach's surface wind is a local visual proxy only.
                entry.scene.setWind(cloud => {
                    const physical = entry.remoteWind(cloud);
                    return physical.source === "unavailable" && surface ? {...surface, source:"surface-proxy"} : physical;
                });
                if (entry.directional?.kind!=="satellite-hybrid" || entry.directional.mode!=="replay")
                    entry.horizon.setWind(entry.remoteWind);
            }
            if (entry.experimentalPlacement !== !!options.experimentalPlacement) {
                entry.experimentalPlacement = !!options.experimentalPlacement;
                entry.directional = null;
                entry.horizon = new CloudMotion.Scene({max:64});
            }
            entry.opacity = options.opacity;
            entry.illumination = options.illumination;
            updateHorizon(entry, options.directional, speed && !reducedMotion.matches);
            const families = CloudFamilies.infer(weather ?? {}).layers;
            const target = JSON.stringify([layers, families]);
            if (target !== entry.target || ((!speed || reducedMotion.matches) && entry.scene.activeTransition())) {
                const seed = Array.from(key).reduce((hash, char) => Math.imul(hash, 31) + char.charCodeAt(0) | 0, 0);
                const [high, mid, low] = layers.map(value => Number.isFinite(value) ? value : 0);
                entry.target = target;
                entry.scene.local({seed, high, mid, low, west:0, merge:0, families}, initial);
                if (!speed || reducedMotion.matches) {
                    for (let i = 0; i < 160 && entry.scene.activeTransition(); i++) entry.scene.step(.25, 0);
                }
            }
            if (!speed) stopFrame();
            if (canvas.hidden) onRenderingStatus("loading");
            root.dataset.cloudWind = wind ? "regional-profile-with-fallback" : surface ? "local-surface-proxy" : "stationary";
            root.dataset.cloudMotionRate = String(speed);
            if (entry.directional) {
                root.dataset.directionalClouds = `${entry.directional.mode}-${entry.directional.kind}`;
                root.dataset.directionalValidTime = new Date(entry.directional.validTimeMs).toISOString();
            } else {
                delete root.dataset.directionalClouds;
                delete root.dataset.directionalValidTime;
            }
            schedule();
        },
        destroy() {
            destroyed = true;
            cancelAnimationFrame(displayFrame);
            stopFrame();
            resize.disconnect();
            document.removeEventListener("visibilitychange", refresh);
            reducedMotion.removeEventListener("change", refresh);
            showEnhanced(false);
            delete root.dataset.directionalClouds;
            delete root.dataset.directionalValidTime;
            delete root.dataset.cloudWind;
            delete root.dataset.cloudMotionRate;
            delete root.dataset.directionalPaintedClouds;
            canvas.remove();
            atlas.clear();
            scenes.clear();
        }
    };
}
