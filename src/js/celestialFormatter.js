//--------------------------------------------------
// Celestial Formatter
//
// Creates the visual representation of the sky.
// The graphic uses the fixed Portuguese azimuth
// coordinate system supplied by celestialService.js.
//--------------------------------------------------


function getSunDisplayGraphicPosition(sun) {

    const isNightTime =
        sun?.localTime instanceof Date &&
        sun?.sunsetTime instanceof Date &&
        sun?.nextSunriseTime instanceof Date &&
        sun.localTime > sun.sunsetTime &&
        sun.localTime < sun.nextSunriseTime;

    if ((sun?.isBelowHorizon || sun?.isNightParked || isNightTime) &&
        Number.isFinite(sun.azimuth) &&
        Number.isFinite(sun.sunsetAzimuth) &&
        Number.isFinite(sun.sunriseAzimuth)) {

        return getNightProjectedX(
            sun.azimuth,
            sun.sunsetAzimuth,
            sun.sunriseAzimuth
        );
    }

    const azimuth =
        sun.displayAzimuth != null ? sun.displayAzimuth : sun.azimuth;

    // Daytime horizontal position is a linear astronomical azimuth scale
    // centered on south (180°).  It is deliberately independent of
    // latitude or east/west ground distance.
    return getAzimuthGraphicPosition(azimuth);
}

function normalizeSignedAngle(degrees) {
    let value = Number(degrees);
    if (!Number.isFinite(value))
        return 0;
    value = ((value + 180) % 360 + 360) % 360 - 180;
    return value;
}

function getNightProjectedX(azimuth, sunsetAzimuth, sunriseAzimuth) {

    // The Sun's astronomical azimuth increases with time in this
    // convention.  Therefore the nighttime arc must be the forward
    // (clockwise) arc from sunset to the following sunrise, not the
    // shortest signed arc between the two endpoints.
    //
    // This distinction is crucial in winter.  Near the winter solstice
    // the Sun travels approximately:
    //   southwest -> west -> north -> east -> southeast
    // so the azimuth crosses 360° and the nighttime arc is roughly 240°,
    // not the tempting -120° shortest path.
    const totalArc =
        ((Number(sunriseAzimuth) - Number(sunsetAzimuth)) % 360 + 360) % 360;

    if (totalArc < 0.0001)
        return getAzimuthGraphicPosition(sunsetAzimuth);

    // Unwrap the current azimuth onto that same forward branch.
    const traveled =
        ((Number(azimuth) - Number(sunsetAzimuth)) % 360 + 360) % 360;

    // Project the actual astronomical nighttime azimuth arc onto the
    // horizontal interval occupied by the daytime sunset/sunrise points.
    // The projection therefore preserves the winter turning point at
    // north instead of sending the Sun off the right edge and back onto
    // the left.  It is a projection of astronomical azimuth, not a
    // time-based interpolation.
    // At a numerically rounded contact, clamp to the nearest end of the arc.
    const justBeforeSet = traveled > totalArc && 360 - traveled < traveled - totalArc;
    const progress = justBeforeSet ? 0 : Math.min(1, traveled / totalArc);

    const sunsetX = getAzimuthGraphicPosition(sunsetAzimuth);
    const sunriseX = getAzimuthGraphicPosition(sunriseAzimuth);

    return sunsetX + progress * (sunriseX - sunsetX);
}

const BELOW_HORIZON_TRACK_OFFSET = 21;
const SKY_HORIZON_INSET = 70;
const SUN_DISC_RADIUS = 12;

function getSkyPixelsPerDegree(latitude, horizonY) {
    const solsticeAltitude = 90 - Math.abs(latitude - 23.44);
    return Math.max(0, Math.min(
        (horizonY - SUN_DISC_RADIUS - 22) / solsticeAltitude,
        (horizonY - MOON_GRAPHIC_RADIUS * (1 + MOON_VISIBLE_RADIUS_RATIO) - 1) / (solsticeAltitude + 5.3)
    ));
}
function getSunGraphicState(sun, horizonY, pixelsPerDegree) {
    const crossing = getSunCrossing(sun);
    const rays = getSunRayWindow(sun);
    const showRays = sun.localTime >= rays.start && sun.localTime < rays.end;
    const upperLimbAltitude = sun.altitude - crossing.altitude;
    return {
        y:sun.isNightParked ? horizonY + BELOW_HORIZON_TRACK_OFFSET
            : getDiscY(horizonY, SUN_DISC_RADIUS, upperLimbAltitude, 2 * SOLAR_DISC_RADIUS_DEGREES, pixelsPerDegree),
        night:sun.isNightParked,
        showRays
    };
}

// The enlarged icons cross in two screen radii over one real angular diameter.
function getDiscY(horizonY, radius, upperLimbAltitude, diameter, pixelsPerDegree) {
    const visibleFraction = Math.max(0, Math.min(1, upperLimbAltitude / diameter));
    return horizonY + radius - 2 * radius * visibleFraction
        - Math.max(0, upperLimbAltitude - diameter) * pixelsPerDegree;
}

function getBelowHorizonAltitudeRange(weather, sunrise) {

    if (!weather || !sunrise)
        return 20;

    const horizonTimes =
        getSolarHorizonTimes(
            sunrise,
            weather.latitude,
            weather.longitude,
            getPortugalUtcOffsetSeconds(sunrise)
        );

    if (!horizonTimes?.sunset)
        return 20;

    const nextDay =
        environmentContext.civilDate(
            sunrise.getFullYear(),
            sunrise.getMonth(),
            sunrise.getDate() + 1,
            12, 0, 0, 0, 0
        );

    const nextHorizon =
        getSolarHorizonTimes(
            nextDay,
            weather.latitude,
            weather.longitude,
            getPortugalUtcOffsetSeconds(nextDay)
        );

    if (!nextHorizon?.sunrise)
        return 20;

    let minimumAltitude = 0;
    const samples = 96;

    for (let i = 0; i <= samples; i++) {

        const progress = i / samples;
        const time =
            environmentContext.civilDate(
                horizonTimes.sunset.getTime() +
                progress *
                (nextHorizon.sunrise.getTime() - horizonTimes.sunset.getTime())
            );

        const position =
            calculateSolarPosition(
                time,
                weather.latitude,
                weather.longitude,
                getPortugalUtcOffsetSeconds(time)
            );

        if (position)
            minimumAltitude = Math.min(
                minimumAltitude,
                position.altitude
            );
    }

    // Keep a small floor so the mapping remains stable even in
    // unusual circumstances where the sampled minimum is shallow.
    return Math.max(1, Math.abs(minimumAltitude));

}


//--------------------------------------------------
// Celestial Graphic
//--------------------------------------------------

const MOON_GRAPHIC_RADIUS = 17;
// The lunar phase PNGs have a 95 px disc inside a transparent 128 px canvas.
const MOON_VISIBLE_RADIUS_RATIO = 95 / 128;

function getMoonPhaseImageUrl(phase) {
    const normalizedPhase = Number.isFinite(phase) ? ((phase % 1) + 1) % 1 : 0;
    const imageNumber = Math.round(normalizedPhase * 30) % 30 + 1;
    return `assets/moon/moon-${String(imageNumber).padStart(2, "0")}.png`;
}

function renderHorizonTime(id, x, y, width, time, label, date = "") {
    if (!time || !Number.isFinite(x)) return "";
    const inset = date ? 43 : 20;
    const center = Math.max(inset, Math.min(width - inset, x));
    return `<text id="${id}" class="sky-horizon-time" x="${center}" y="${y}"
        aria-label="${label} ${date} ${time}">${time}${date ? ` · ${date}` : ""}</text>`;
}

function getHorizonTimeLabel(civil, roundedCivil, currentDate) {
    const day = civil.slice(0, 10);
    return {
        time:(roundedCivil.startsWith(day) ? roundedCivil : civil).slice(11, 16),
        date:day === currentDate ? "" : `${day.slice(8, 10)}/${day.slice(5, 7)}`
    };
}

function getMoonReturnRotation(moonX, moonY, sunPosition, phase, fallback) {
    if (!sunPosition || ![moonX, moonY, sunPosition.x, sunPosition.y, phase].every(Number.isFinite)) return fallback;
    const dx = sunPosition.x - moonX, dy = sunPosition.y - moonY;
    // Overlapping centres have no defined screen direction.
    if (Math.hypot(dx, dy) < .001) return fallback;
    const normalizedPhase = ((phase % 1) + 1) % 1;
    return normalizeSignedAngle(Math.atan2(dy, dx) * 180 / Math.PI - (normalizedPhase < .5 ? 0 : 180));
}

function renderMoonTrajectory(moon, weather, width, horizonY, pixelsPerDegree, usePlanetProjection = false, sunPosition = null) {
    if (!moon?.position) return {markup:"", riseSetMarkup:"", parkedDisc:null};

    const radius = Math.min(MOON_GRAPHIC_RADIUS, width / 2);
    const visibleRadius = radius * MOON_VISIBLE_RADIUS_RATIO;
    const projectX = azimuth => width * getAzimuthGraphicPosition(azimuth) / 100;
    const projectY = (altitude, angularRadius) =>
        getDiscY(horizonY, visibleRadius, altitude, 2 * angularRadius, pixelsPerDegree);
    const track = getMoonTrajectory(moon.instantMs, weather.latitude, weather.longitude);
    const rise = track[0];
    const set = track.at(-1);
    // Draw the arc only while the whole disc is above the horizon.
    const arc = track.filter(({instantMs, altitude, angularRadius}) =>
        instantMs === rise.lowerContactMs || instantMs === set.lowerContactMs ||
        altitude >= 2 * angularRadius);
    const path = arc.map(({azimuth, altitude, angularRadius}, i) =>
        `${i === 0 ? "M" : "L"} ${projectX(azimuth).toFixed(2)} ${projectY(altitude, angularRadius).toFixed(2)}`
    ).join(" ");

    const {azimuth, upperLimbAltitude, angularRadius} = moon.position;
    const phase = typeof getMoonDisplayPhase === "function"
        ? getMoonDisplayPhase(moon.instantMs, moon.position.phase) : moon.position.phase;
    const astronomicalRotation = typeof getMoonDisplayRotation === "function"
        ? getMoonDisplayRotation(moon.instantMs, weather, phase) : 0;
    const showOutline = !moon.isVisible && Number.isFinite(phase) && calculateMoonIllumination(phase) < .2;
    const hasTrack = rise?.altitude === 0 && set?.altitude === 0;
    const displayedSet = moon.isVisible ? set : hasTrack
        ? getPreviousMoonSet(moon.instantMs, weather.latitude, weather.longitude, rise.instantMs) : null;
    // The daylight arc previews the next pass. The return track starts at the set just completed.
    const trackSet = displayedSet ?? set;
    const trackY = horizonY + BELOW_HORIZON_TRACK_OFFSET;
    const projectedX = moon.isVisible || !hasTrack ? projectX(azimuth)
        : width * getNightProjectedX(azimuth, trackSet.azimuth, rise.azimuth) / 100;
    const aligned = moon.isVisible && usePlanetProjection;
    const cropped = aligned && !isSkyAzimuthInFrame(azimuth);
    const x = aligned ? projectedX : Math.max(radius, Math.min(width - radius, projectedX));
    const y = moon.isVisible ? projectY(upperLimbAltitude, angularRadius) : trackY;
    // The return track folds the hidden sky into a diagram. Its illumination
    // follows the displayed Sun, while the visible sky keeps its observed tilt.
    const rotation = moon.isVisible ? astronomicalRotation
        : getMoonReturnRotation(x, y, sunPosition, phase, astronomicalRotation);
    const currentDate = environmentContext.clock(moon.instantMs).civilTime.slice(0, 10);
    const moonTime = (id, point, label, event = point) => {
        if (!event || !Number.isFinite(event.instantMs)) return "";
        const civil = environmentContext.clock(event.instantMs).civilTime;
        const rounded = environmentContext.clock(Math.round(event.instantMs / 60000) * 60000).civilTime;
        const {time, date} = getHorizonTimeLabel(civil, rounded, currentDate);
        return renderHorizonTime(id, projectX(point.azimuth), horizonY + 65, width, time, label, date);
    };
    const markup = `
        <path class="moon-trajectory" d="${path}" fill="none" stroke="#cfdef4"
              stroke-width="1.5" stroke-dasharray="3 5" opacity=".55"/>
        ${hasTrack ? `
            <line class="moon-return-track" x1="${projectX(rise.azimuth)}" x2="${projectX(trackSet.azimuth)}"
                  y1="${trackY}" y2="${trackY}" mask="url(#celestialReturnTrackMask)" stroke="#cfdef4" stroke-width="1.5"
                  stroke-dasharray="3 5" opacity=".4"/>` : ""}
        ${cropped ? "" : `<g class="moon-position" opacity="${moon.isVisible ? 1 : .6}"${moon.isVisible
            ? ' clip-path="url(#celestialAboveHorizonClip)"' : ''}>
            <image href="${getMoonPhaseImageUrl(phase)}" x="${x - radius}" y="${y - radius}" width="${radius * 2}" height="${radius * 2}" transform="rotate(${rotation} ${x} ${y})">
                <title>${getMoonPhaseName(phase)}</title>
            </image>
        </g>`}
        ${showOutline ? `<circle class="moon-faint-outline" cx="${x}" cy="${y}" r="${visibleRadius}"
            fill="none" stroke="#464646" stroke-width="1" vector-effect="non-scaling-stroke"
            pointer-events="none" aria-hidden="true"/>` : ""}`;
    const riseSetMarkup = hasTrack ? `
        ${moonTime("dashboardMoonrise", rise, "Moonrise")}
        ${moonTime("dashboardMoonset", trackSet, "Moonset", displayedSet)}` : "";
    return {markup, riseSetMarkup, parkedDisc:moon.isVisible ? null : {x, y, radius:visibleRadius}};
}

function renderCelestialGraphic(
    celestialState,
    weather,
    graphicWidth,
    graphicHeight,
    extraHeight = 0
) {

    if (!celestialState)
        return "";


    const width = graphicWidth;
    const height = graphicHeight;


    //--------------------------------------------------
    // Sun
    //--------------------------------------------------

    if (
        celestialState.sun &&
        celestialState.sun.position
    ) {

        const sun =
            celestialState.sun.position;


        //--------------------------------------------------
        // Keep the horizon and altitude scale stable through the seasons.
        // Leave room for the Sun's rays and for the Moon above the solar arc.
        //--------------------------------------------------

        const horizonY = Math.max(0, graphicHeight - SKY_HORIZON_INSET);

        const pixelsPerDegree = getSkyPixelsPerDegree(weather.latitude, horizonY - extraHeight);
        const figurePaths = new Map();
        const constellationPath = (celestialState.constellationSegments ?? []).map(([az1, alt1, az2, alt2, figure]) => {
            const x1 = width * (.5 + az1 / (2 * CELESTIAL_AZIMUTH_HALF_RANGE));
            const x2 = width * (.5 + az2 / (2 * CELESTIAL_AZIMUTH_HALF_RANGE));
            const y1 = horizonY - alt1 * pixelsPerDegree;
            const y2 = horizonY - alt2 * pixelsPerDegree;
            const path = `M${x1.toFixed(2)} ${y1.toFixed(2)}L${x2.toFixed(2)} ${y2.toFixed(2)}`;
            if (appState.settings.skyConstellationTooltips && !(y1 < 0 && y2 < 0)) {
                figurePaths.set(figure, (figurePaths.get(figure) ?? "") + path);
            }
            return path;
        }).join("");
        const constellationOpacity = celestialState.unattenuatedSky ? .28 : .28 * Math.min(1, Math.max(0, (-sun.altitude - 3) / 12));
        const skyTarget = (key, name) => `class="sky-object-target" data-sky-object="${key}" role="button"
            tabindex="0" aria-controls="celestialPopover" aria-expanded="false"
            aria-label="${name.replaceAll("&", "&amp;").replaceAll('"', "&quot;").replaceAll("<", "&lt;")}"`;
        const constellationTargets = [...figurePaths].map(([figure, path]) => {
            const [code, name] = SKY_CONSTELLATION_FIGURES[figure];
            const label = appState.settings.language === "pt" ? constellationNamesPt[code] ?? name : name;
            return `<path ${skyTarget(`figure-${figure}`, label)}
                d="${path}" fill="none" stroke="transparent" stroke-width="16" pointer-events="stroke"/>`;
        }).join("");
        const starTargets = [];
        const starMarkers = (celestialState.stars ?? []).map(star => {
            const x = width * getAzimuthGraphicPosition(star.azimuth) / 100;
            const y = horizonY - star.altitude * pixelsPerDegree;
            if (appState.settings.skyStarTooltips && star.name && y >= 0 && star.opacity >= .01) {
                starTargets.push(`<circle ${skyTarget(`star-${star.id}`, star.name)}
                    cx="${x.toFixed(2)}" cy="${y.toFixed(2)}" r="13" fill="transparent"/>`);
            }
            return `<circle cx="${x.toFixed(2)}" cy="${y.toFixed(2)}" r="${star.radius.toFixed(2)}"
                fill="${star.color}" opacity="${star.opacity.toFixed(2)}"/>`;
        }).join("");
        const planetMarkers = (celestialState.planets ?? []).filter(planet => planet.inFrame).map(planet => {
            const x = width * getAzimuthGraphicPosition(planet.azimuth) / 100;
            const y = horizonY - planet.altitude * pixelsPerDegree;
            const labelOnLeft = x > width - 18;
            const {radius, opacity} = getPlanetMarkerStyle(planet.magnitude);
            return `<g fill="${planet.color}" opacity="${opacity.toFixed(2)}">
                <circle class="planet-position-${planet.id}" cx="${x}" cy="${y}" r="${radius.toFixed(2)}" />
                <text x="${x + (labelOnLeft ? -7 : 7)}" y="${y}"
                    text-anchor="${labelOnLeft ? "end" : "start"}"
                    dominant-baseline="central" font-size="12">${planet.glyph}</text>
            </g>`;
        }).join("");

        //--------------------------------------------------
        // Current Sun position
        //--------------------------------------------------

        const xPercent =
            getSunDisplayGraphicPosition(
                sun,
                weather
            );


        const x =
            graphicWidth *
            xPercent / 100;


        // Preserve the exact daytime arc away from the horizon while
        // using the visual horizon-transition state around sunrise/sunset.
        const {y, night, showRays} = getSunGraphicState(sun, horizonY, pixelsPerDegree);
        const moonGraphic = renderMoonTrajectory(celestialState.moon, weather, width, horizonY, pixelsPerDegree,
            Boolean(celestialState.planets), {x, y});
        const parkedDiscs = [night ? {x, y, radius:SUN_DISC_RADIUS} : null, moonGraphic.parkedDisc];
        const trackCutouts = parkedDiscs.filter(Boolean).map(disc =>
            `<circle cx="${disc.x}" cy="${disc.y}" r="${disc.radius}" fill="black"/>`).join("");

        //--------------------------------------------------
        // Sun path
        //
        // Use the same solar-position calculation as the current Sun.
        // The arc starts when the disc clears the horizon and ends when
        // it starts to set. Labels and the return track use upper-limb contact.
        //--------------------------------------------------

        // Use the date-aware horizon times carried by the celestial state.
        // These are the correct times for the simulator's displayed date,
        // not necessarily the date on which the weather forecast was loaded.
        const sunrise =
            sun.sunriseTime || null;

        const sunset =
            sun.sunsetTime || null;

        const nextSunrise =
            sun.nextSunriseTime || null;

        const pathPoints = [];
        const pathSegments = 96;
        let sunriseX, sunsetX;

        if (sunrise && sunset && sunset > sunrise) {
            const samples = Array.from({length:pathSegments + 1}, (_, i) =>
                sunrise.getTime() + i / pathSegments * (sunset.getTime() - sunrise.getTime()));
            for (const contact of [sun.sunriseEnd, sun.sunsetStart]) {
                if (contact) samples.push(contact.getTime());
            }
            samples.sort((a, b) => a - b);
            for (const instant of samples) {
                const time = environmentContext.civilDate(instant);
                const position = calculateSolarPosition(time, weather.latitude, weather.longitude,
                    getPortugalUtcOffsetSeconds(time));
                const pathX = width * getAzimuthGraphicPosition(position.azimuth) / 100;
                if (instant === sunrise.getTime()) sunriseX = pathX;
                if (instant === sunset.getTime()) sunsetX = pathX;
                if (!sun.sunriseEnd || !sun.sunsetStart || instant < sun.sunriseEnd || instant > sun.sunsetStart)
                    continue;
                const endpointAltitude = (instant - sunrise < sunset - instant) ? sun.sunriseAltitude : sun.sunsetAltitude;
                const altitude = position.altitude - endpointAltitude;
                const pathY = getDiscY(horizonY, SUN_DISC_RADIUS, altitude, 2 * SOLAR_DISC_RADIUS_DEGREES, pixelsPerDegree);
                pathPoints.push(`${pathPoints.length === 0 ? "M" : "L"} ${pathX} ${pathY}`);
            }
            if (nextSunrise) {
                const nextRise = calculateSolarPosition(nextSunrise, weather.latitude, weather.longitude,
                    getPortugalUtcOffsetSeconds(nextSunrise));
                const nextRiseX = width * getAzimuthGraphicPosition(nextRise.azimuth) / 100;
                const returnY = horizonY + BELOW_HORIZON_TRACK_OFFSET;
                pathPoints.push(`M ${sunsetX} ${returnY} L ${nextRiseX} ${returnY}`);
            }
        }

        const sunPath =
            pathPoints.join(" ");
        const transit = getCelestialTransits(weather, celestialState.moon.instantMs, {sun:celestialState.sun.isVisible, moon:celestialState.moon.isVisible});
        const transitTime = time => {
            if (!Number.isFinite(time)) return "";
            const civil = environmentContext.clock(Math.round(time / 60000) * 60000).civilTime;
            const today = environmentContext.clock(celestialState.moon.instantMs).civilTime.slice(0,10);
            return civil.slice(11,16) + (civil.slice(0,10) === today ? "" : ` · ${civil.slice(8,10)}/${civil.slice(5,7)}`);
        };
        // Labels advance at the opposite crossing while the path retains
        // the current calendar day's geometry.
        const displayedSunrise = sun.localTime >= sunset ? nextSunrise : sunrise;
        const displayedSunset = sun.localTime < sunrise ? sun.previousSunsetTime : sunset;
        const currentDate = sun.localTime.toISOString().slice(0, 10);
        const sunTime = (id, x, event, label) => {
            if (!event) return "";
            const rounded = new Date(Math.round(event.getTime() / 60000) * 60000).toISOString();
            const {time, date} = getHorizonTimeLabel(event.toISOString(), rounded, currentDate);
            return renderHorizonTime(id, x, horizonY + 51, width, time, label, date);
        };



        return `

            <svg
                viewBox="0 0 ${width} ${height}"
                width="100%"
                height="100%"
                preserveAspectRatio="none"
                xmlns="http://www.w3.org/2000/svg"
            >
                ${constellationPath ? `<path class="sky-constellation-lines" d="${constellationPath}"
                    stroke="#d3e2f5" stroke-width=".65" opacity="${constellationOpacity.toFixed(3)}"
                    fill="none" aria-hidden="true" pointer-events="none" clip-path="url(#celestialAboveHorizonClip)"/>` : ""}
                ${starMarkers ? `<g class="bright-star-field" aria-hidden="true" pointer-events="none"
                    clip-path="url(#celestialAboveHorizonClip)">${starMarkers}</g>` : ""}
                ${constellationTargets || starTargets.length
                    ? `<g clip-path="url(#celestialAboveHorizonClip)">${constellationTargets}${starTargets.join("")}</g>` : ""}

                <g class="atmospheric-solar-trajectory">
                    <path
                        data-dashboard-reading="sunPath"
                        d="${sunPath}"
                        mask="url(#celestialReturnTrackMask)"
                        fill="none"
                        stroke="#ffd34d"
                        stroke-width="2"
                        stroke-dasharray="7 7"
                        stroke-linecap="round"
                        opacity="0.30"
                    />
                </g>


                <!-- Fixed geometric horizon: solid blue-green guide. -->
                <line
                    x1="0"
                    y1="${horizonY}"
                    x2="${width}"
                    y2="${horizonY}"
                    stroke="#4f9f9a"
                    stroke-width="1.5"
                    opacity="0.65"
                />

                <g data-dashboard-reading="moonPath">${moonGraphic.markup}</g>
                <g data-dashboard-reading="moonRiseSet">${moonGraphic.riseSetMarkup}</g>
                <g data-dashboard-reading="lunarMeridian">
                    ${renderHorizonTime("dashboardMoonTransit", width / 2, horizonY + 65, width, transitTime(transit?.moon), transit?.moonLower ? "Moon lower transit" : "Moon upper transit")}
                </g>
                <g data-dashboard-reading="sunRiseSet">
                    ${sunTime("dashboardSunrise", sunriseX, displayedSunrise, "Sunrise")}
                    ${sunTime("dashboardSunset", sunsetX, displayedSunset, "Sunset")}
                </g>
                <g data-dashboard-reading="solarMeridian">
                    ${renderHorizonTime("dashboardSunTransit", width / 2, horizonY + 51, width, transitTime(transit?.sun), transit?.sunLower ? "Sun lower transit" : "Sun upper transit")}
                </g>

                <defs>
                    <mask id="celestialReturnTrackMask" maskUnits="userSpaceOnUse" x="0" y="0" width="${width}" height="${height}">
                        <rect width="${width}" height="${height}" fill="white"/>
                        ${trackCutouts}
                    </mask>
                    <mask id="atmosphericSolarTrajectoryMask" maskUnits="userSpaceOnUse"
                        x="0" y="0" width="${width}" height="${height}">
                        <rect width="${width}" height="${height}" fill="white"/>
                        <circle class="atmospheric-solar-cutout" cx="${x}" cy="${y}" r="${SUN_DISC_RADIUS}"
                            fill="black" stroke="black" vector-effect="non-scaling-stroke"/>
                    </mask>
                    <clipPath id="celestialAboveHorizonClip">
                        <rect
                            x="0"
                            y="0"
                            width="${width}"
                            height="${Math.max(0, horizonY)}"
                        />
                    </clipPath>

                </defs>

                <g aria-hidden="true" clip-path="url(#celestialAboveHorizonClip)">${planetMarkers}</g>
                <g
                    data-dashboard-reading="sunPath"
                    opacity="${night ? .3 : 1}"
                    ${night ? "data-solar-parked" : ""}
                >

                    <!-- Soft glow -->
                    <circle
                        class="sun-glow"
                        cx="${x}"
                        cy="${y}"
                        r="19"
                        fill="#ffd34d"
                        opacity="0.12"
                    />

                    <!-- 24 px Sun disk -->
                    <circle
                        class="sun-position"
                        cx="${x}"
                        cy="${y}"
                        r="${SUN_DISC_RADIUS}"
                        fill="#ffd34d"
                        clip-path="${night ? 'none' : 'url(#celestialAboveHorizonClip)'}"
                    />

                    <!-- Sun rays -->
                    ${showRays ? `
                    <g
                        class="sun-rays"
                        stroke="#ffd34d"
                        stroke-width="2"
                        stroke-linecap="round"
                    >

                        <line x1="${x}" y1="${y - 15}" x2="${x}" y2="${y - 20}" />
                        <line x1="${x + 15}" y1="${y}" x2="${x + 20}" y2="${y}" />
                        <line x1="${x}" y1="${y + 15}" x2="${x}" y2="${y + 20}" />
                        <line x1="${x - 15}" y1="${y}" x2="${x - 20}" y2="${y}" />

                        <line x1="${x + 10.6}" y1="${y - 10.6}" x2="${x + 14.2}" y2="${y - 14.2}" />
                        <line x1="${x + 10.6}" y1="${y + 10.6}" x2="${x + 14.2}" y2="${y + 14.2}" />
                        <line x1="${x - 10.6}" y1="${y + 10.6}" x2="${x - 14.2}" y2="${y + 14.2}" />
                        <line x1="${x - 10.6}" y1="${y - 10.6}" x2="${x - 14.2}" y2="${y - 14.2}" />

                    </g>` : ""}

                </g>

            </svg>

        `;

    }


    return "";

}
