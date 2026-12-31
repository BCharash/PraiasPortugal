//--------------------------------------------------
// Celestial Service
//
// Calculates the astronomical state of the Sun and
// Moon and supplies the coordinates used by the sky
// graphic.
//--------------------------------------------------


//--------------------------------------------------
// Fixed Portuguese display envelope
//--------------------------------------------------

// The visible azimuth window is centred on south, with east on the left.
// The legacy Sun and Moon tracks clamp positions to the window edges.
const CELESTIAL_AZIMUTH_HALF_RANGE = 125;

function isSkyAzimuthInFrame(azimuth) {
    return Math.abs(getRelativeAzimuth(azimuth)) <= CELESTIAL_AZIMUTH_HALF_RANGE;
}

// Standard sea-level horizon refraction and mean solar semidiameter.
const HORIZON_REFRACTION_DEGREES = 34 / 60;
const SOLAR_DISC_RADIUS_DEGREES = 16 / 60;
const SUN_RAY_GRACE_MS = 60000;


//--------------------------------------------------
// Public Functions
//--------------------------------------------------
// Portugal civil-time offset for a simulated local wall-clock date.
// The simulator must use the offset that applies on the simulated date
// (WET in winter, WEST in summer), not the offset from the weather load date.
function getPortugalUtcOffsetSeconds(localDate) {

    if (!(localDate instanceof Date) || Number.isNaN(localDate.getTime()))
        return 0;

    const pseudoUtc = Date.UTC(
        localDate.getFullYear(),
        localDate.getMonth(),
        localDate.getDate(),
        localDate.getHours(),
        localDate.getMinutes(),
        localDate.getSeconds(),
        localDate.getMilliseconds()
    );

    return environmentContext.clock(pseudoUtc).utcOffsetSeconds;

}


function getCelestialState(weather, clock = null, useSimulator = true) {

    if (!weather)
        return null;


    //--------------------------------------------------
    // Resolve the solar cycle from the actual date/time being displayed.
    // The weather object's sunrise/sunset belong to the forecast load date;
    // they must not be used as the calendar anchor when the clock crosses
    // midnight.
    //--------------------------------------------------

    const civilTime = clock?.civilTime ?? weather.currentTime;
    const displayTime = useSimulator ? getCelestialSimulationTime(civilTime, weather.sunrise) : civilTime;
    const now = parseCelestialTime(displayTime);
    const usesClock = clock && displayTime === clock.civilTime;
    const currentOffset = usesClock
        ? clock.utcOffsetSeconds : getPortugalUtcOffsetSeconds(now);
    if (usesClock && now)
        now.setMilliseconds(new Date(clock.instantMs).getUTCMilliseconds());

    let sunrise = null;
    let sunset = null;
    let previousSunset = null;
    let nextSunrise = null;
    let solarContacts = null;

    if (now) {

        const today = environmentContext.civilDate(
            now.getFullYear(),
            now.getMonth(),
            now.getDate(),
            12, 0, 0, 0
        );

        const yesterday = environmentContext.civilDate(today.getTime());
        yesterday.setDate(yesterday.getDate() - 1);

        const tomorrow = environmentContext.civilDate(today.getTime());
        tomorrow.setDate(tomorrow.getDate() + 1);

        const todayHorizon = getSolarHorizonTimes(
            today, weather.latitude, weather.longitude, getPortugalUtcOffsetSeconds(today)
        );
        const yesterdayHorizon =
            getSolarHorizonTimes(
                yesterday,
                weather.latitude,
                weather.longitude,
                getPortugalUtcOffsetSeconds(yesterday)
            );

        const tomorrowHorizon =
            getSolarHorizonTimes(
                tomorrow,
                weather.latitude,
                weather.longitude,
                getPortugalUtcOffsetSeconds(tomorrow)
            );

        sunrise = todayHorizon?.sunrise || null;
        sunset = todayHorizon?.sunset || null;
        solarContacts = todayHorizon;
        previousSunset = yesterdayHorizon?.sunset || null;
        nextSunrise = tomorrowHorizon?.sunrise || null;
    }


    //--------------------------------------------------
    // Sun
    //--------------------------------------------------

    let sunPosition = null;

    if (
        now &&
        sunrise &&
        sunset &&
        previousSunset &&
        nextSunrise
    ) {

        sunPosition =
            getSunDisplayPosition(
                now,
                sunrise,
                sunset,
                previousSunset,
                nextSunrise,
                weather.latitude,
                weather.longitude,
                currentOffset,
                solarContacts
            );
    }


    const sunIsVisible =
        sunrise !== null &&
        sunset !== null &&
        now !== null &&
        now >= sunrise &&
        now <= sunset;


    //--------------------------------------------------
    // Moon
    //--------------------------------------------------

    const moonInstant = now ? now.getTime() - currentOffset * 1000 : null;
    const moonPosition = calculateMoonPosition(moonInstant, weather.latitude, weather.longitude);


    const moonPhase =
        normalizeMoonPhase(weather.moonPhase);

    const moonIllumination =
        calculateMoonIllumination(moonPhase);


    return {

        azimuthHalfRange:
            CELESTIAL_AZIMUTH_HALF_RANGE,

        sun: {
            isVisible: sunIsVisible,
            position: sunPosition
        },

        moon: {
            isVisible: moonPosition !== null && moonPosition.upperLimbAltitude >= 0,
            phase: moonPhase,
            illumination: moonIllumination,
            phaseName: getMoonPhaseName(moonPhase),
            position: moonPosition,
            instantMs: moonInstant
        }
    };

}

// Low-precision lunar ephemeris for the Sky view. Orbital elements and major
// perturbations follow Paul Schlyter, https://stjarnhimlen.se/comp/ppcomp.html.
function calculateMoonPosition(instantMs, latitude, longitude) {
    if (![instantMs, latitude, longitude].every(Number.isFinite)) return null;

    const radians = Math.PI / 180;
    const days = (instantMs - Date.UTC(1999, 11, 31)) / 86400000;
    const solarAnomaly = (356.047 + .9856002585 * days) * radians;
    const solarMeanLongitude = (282.9404 + .0000470935 * days) * radians + solarAnomaly;
    const node = (125.1228 - .0529538083 * days) * radians;
    const perigee = (318.0634 + .1643573223 * days) * radians;
    const anomaly = (115.3654 + 13.0649929509 * days) * radians;
    const eccentricity = .0549;
    const eccentricAnomaly = anomaly + eccentricity * Math.sin(anomaly) *
        (1 + eccentricity * Math.cos(anomaly));
    const orbitX = Math.cos(eccentricAnomaly) - eccentricity;
    const orbitY = Math.sqrt(1 - eccentricity ** 2) * Math.sin(eccentricAnomaly);
    const orbitLongitude = Math.atan2(orbitY, orbitX) + perigee;
    const inclination = 5.1454 * radians;
    const elongation = anomaly + perigee + node - solarMeanLongitude;
    const argumentOfLatitude = anomaly + perigee;

    const eclipticLongitude = node + Math.atan2(Math.sin(orbitLongitude) *
        Math.cos(inclination), Math.cos(orbitLongitude)) + radians * (
        -1.274 * Math.sin(anomaly - 2 * elongation) +
        .658 * Math.sin(2 * elongation) - .186 * Math.sin(solarAnomaly));
    const eclipticLatitude = Math.asin(Math.sin(orbitLongitude) * Math.sin(inclination)) -
        .173 * radians * Math.sin(argumentOfLatitude - 2 * elongation);
    const distance = 60.2666 * Math.hypot(orbitX, orbitY) -
        .58 * Math.cos(anomaly - 2 * elongation) - .46 * Math.cos(2 * elongation);

    const obliquity = (23.4393 - .0000003563 * days) * radians;
    const eclipticX = Math.cos(eclipticLongitude) * Math.cos(eclipticLatitude);
    const eclipticY = Math.sin(eclipticLongitude) * Math.cos(eclipticLatitude);
    const eclipticZ = Math.sin(eclipticLatitude);
    const equatorialY = eclipticY * Math.cos(obliquity) - eclipticZ * Math.sin(obliquity);
    const equatorialZ = eclipticY * Math.sin(obliquity) + eclipticZ * Math.cos(obliquity);
    const rightAscension = Math.atan2(equatorialY, eclipticX);
    const declination = Math.asin(equatorialZ);

    const siderealAngle = (280.46061837 + 360.98564736629 * (days - 1.5) + longitude) * radians;
    const hourAngle = siderealAngle - rightAscension;
    const observerLatitude = latitude * radians;
    const meridianComponent = Math.cos(declination) * Math.cos(hourAngle);
    const east = -Math.cos(declination) * Math.sin(hourAngle);
    const north = Math.sin(declination) * Math.cos(observerLatitude) -
        meridianComponent * Math.sin(observerLatitude);
    // Subtract the observer's Earth radius along the local vertical for parallax.
    const up = Math.sin(declination) * Math.sin(observerLatitude) +
        meridianComponent * Math.cos(observerLatitude) - 1 / distance;
    const solarLongitude = solarMeanLongitude + 1.915 * radians * Math.sin(solarAnomaly);
    const phase = ((eclipticLongitude - solarLongitude) / (2 * Math.PI) % 1 + 1) % 1;
    const altitude = Math.atan2(up, Math.hypot(east, north)) / radians;
    const observerDistance = distance * Math.hypot(east, north, up);
    const angularRadius = Math.asin(0.2725 / observerDistance) / radians;
    return {
        altitude,
        hourAngleDegrees: ((hourAngle / radians % 360) + 360) % 360,
        angularRadius,
        upperLimbAltitude: altitude + HORIZON_REFRACTION_DEGREES + angularRadius,
        azimuth: (Math.atan2(east, north) / radians + 360) % 360,
        phase
    };
}

function getMoonTrajectory(instantMs, latitude, longitude, {previousIfBelow = false} = {}) {
    const current = calculateMoonPosition(instantMs, latitude, longitude);
    if (!current) return [];

    const step = 10 * 60000;
    const windowMs = 30 * 3600000;
    const positionAt = time => {
        const position = calculateMoonPosition(time, latitude, longitude);
        return {...position, altitude:position.upperLimbAltitude, instantMs:time};
    };
    const horizonPoint = (inside, outside) => {
        const rising = inside > outside;
        const instantMs = findHorizonCrossing(Math.min(inside, outside), Math.max(inside, outside),
            time => positionAt(time).altitude);
        const inward = instantMs + (rising ? step : -step);
        const lowerContactMs = findHorizonCrossing(Math.min(instantMs, inward), Math.max(instantMs, inward),
            time => {
                const position = positionAt(time);
                return position.altitude - 2 * position.angularRadius;
            });
        return {...positionAt(instantMs), altitude:0, lowerContactMs};
    };

    // Geometry keeps the ongoing pass or next rise. Label selection may request
    // the completed pass while below the horizon, without changing that geometry.
    let first = Math.floor(instantMs / step) * step;
    if (previousIfBelow && current.upperLimbAltitude < 0) {
        while (first > instantMs - windowMs && positionAt(first).altitude < 0) first -= step;
    } else {
        if (current.upperLimbAltitude < 0 && first < instantMs) first += step;
        while (first < instantMs + windowMs && positionAt(first).altitude < 0) first += step;
    }
    if (positionAt(first).altitude < 0) return [];
    while (first > instantMs - windowMs && positionAt(first - step).altitude >= 0) first -= step;

    const points = [];
    if (positionAt(first - step).altitude < 0) points.push(horizonPoint(first, first - step));
    for (let time = first; time <= first + windowMs; time += step) {
        const position = positionAt(time);
        if (position.altitude < 0) {
            points.push(horizonPoint(time - step, time));
            break;
        }
        points.push(position);
    }
    for (const contact of [points[0], points.at(-1)]) {
        if (Number.isFinite(contact?.lowerContactMs)) points.push(positionAt(contact.lowerContactMs));
    }
    return points.sort((a, b) => a.instantMs - b.instantMs);
}


// Cache the completed set for each below-horizon interval. This also works on
// a fresh overnight page load and when the simulator jumps backwards in time.
const moonSetLabelCache = new Map();
function getPreviousMoonSet(instantMs, latitude, longitude, nextRiseInstant) {
    const key = `${latitude}:${longitude}:${nextRiseInstant}`;
    if (moonSetLabelCache.has(key)) return moonSetLabelCache.get(key);
    const event = getMoonTrajectory(instantMs, latitude, longitude, {previousIfBelow:true}).at(-1);
    const set = event?.altitude === 0 && event.instantMs <= instantMs ? event : null;
    if (set) {
        if (moonSetLabelCache.size >= 24) moonSetLabelCache.clear();
        moonSetLabelCache.set(key, set);
    }
    return set;
}

//--------------------------------------------------
// Temporary celestial time simulation
//--------------------------------------------------

function getCelestialSimulationTime(defaultTime, sunriseTime) {

    if (typeof window === "undefined")
        return defaultTime;

    const params = new URLSearchParams(window.location.search);
    const devMode = typeof developerTool==="function" ? developerTool("celestial") : params.has("dev");
    const value = params.get("celestialSim");

    // In ?dev mode the simulator keeps the simulated civil time in memory.
    // Use that value as the authoritative clock; the URL itself remains
    // simply ?dev. This also means crossing midnight changes the calendar
    // date used for sunrise/sunset and for both celestial path segments.
    if (devMode && (params.has("dev") || typeof celestialSimulatorAdjusted!=="undefined" && celestialSimulatorAdjusted) &&
        typeof window.celestialSimulatorTime !== "undefined" &&
        window.celestialSimulatorTime instanceof Date &&
        !Number.isNaN(window.celestialSimulatorTime.getTime())) {
        return window.celestialSimulatorTime.toISOString().slice(0, 19);
    }

    if (!value)
        return defaultTime;

    // New simulator format: an explicit local civil date and time.
    if (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(value))
        return value;

    // Backward-compatible four-digit time format. In this legacy mode
    // retain the forecast date rather than inventing a sunrise-to-sunrise
    // date shift; the new simulator carries the date explicitly.
    if (!/^\d{4}$/.test(value))
        return defaultTime;

    const base = parseCelestialTime(defaultTime);
    if (!base)
        return defaultTime;

    const hour = Number(value.slice(0, 2));
    const minute = Number(value.slice(2, 4));

    if (hour > 23 || minute > 59)
        return defaultTime;

    base.setHours(hour, minute, 0, 0);

    return `${base.getFullYear()}-${String(base.getMonth() + 1).padStart(2, "0")}-${String(base.getDate()).padStart(2, "0")}T${String(hour).padStart(2, "0")}:${String(minute).padStart(2, "0")}`;
}


//--------------------------------------------------
// Time Parsing
//--------------------------------------------------

// Open-Meteo supplies local civil times because the
// forecast request specifies the selected location time zone. The value
// is therefore deliberately parsed as a wall-clock time
// rather than allowing the browser's timezone to alter it.
function parseCelestialTime(value) {

    return environmentContext.parseCivil(value);

}


//--------------------------------------------------
// Solar Position
//
// NOAA/Meeus-style solar position calculation.
// Azimuth: 0=N, 90=E, 180=S, 270=W.
// Altitude: degrees above/below the horizon.
//--------------------------------------------------

function calculateSolarPosition(
    localDate,
    latitude,
    longitude,
    utcOffsetSeconds = 0
) {

    if (latitude == null || longitude == null)
        return null;


    //--------------------------------------------------
    // The input Date represents a local civil wall-clock
    // time. Use its local calendar/time components directly.
    // The UTC offset is applied exactly once in the true
    // solar-time correction below.
    //--------------------------------------------------

    const year =
        localDate.getFullYear();

    const month =
        localDate.getMonth() + 1;

    const day =
        localDate.getDate();

    const hour =
        localDate.getHours();

    const minute =
        localDate.getMinutes();

    const second =
        localDate.getSeconds() + localDate.getMilliseconds() / 1000;


    const decimalHour =
        hour +
        minute / 60 +
        second / 3600;


    const dayOfYear =
        Math.floor(
            (Date.UTC(year, month - 1, day) -
             Date.UTC(year, 0, 0)) /
            86400000
        );


    const gamma =
        2 * Math.PI / 365 *
        (dayOfYear - 1 +
         (decimalHour - 12) / 24);


    const equationOfTime =
        229.18 * (
            0.000075 +
            0.001868 * Math.cos(gamma) -
            0.032077 * Math.sin(gamma) -
            0.014615 * Math.cos(2 * gamma) -
            0.040849 * Math.sin(2 * gamma)
        );


    const declination =
        0.006918 -
        0.399912 * Math.cos(gamma) +
        0.070257 * Math.sin(gamma) -
        0.006758 * Math.cos(2 * gamma) +
        0.000907 * Math.sin(2 * gamma) -
        0.002697 * Math.cos(3 * gamma) +
        0.00148 * Math.sin(3 * gamma);


    //--------------------------------------------------
    // True solar time
    //
    // local civil time
    // + equation of time
    // + longitude correction
    // - UTC-offset correction
    //
    // This converts the Portugal civil clock directly to
    // the local apparent solar time at the beach.
    //--------------------------------------------------

    const trueSolarMinutes =
        decimalHour * 60 +
        equationOfTime +
        4 * longitude -
        utcOffsetSeconds / 60;


    let hourAngle =
        trueSolarMinutes / 4 - 180;


    while (hourAngle < -180)
        hourAngle += 360;

    while (hourAngle > 180)
        hourAngle -= 360;


    const latitudeRadians =
        latitude * Math.PI / 180;

    const declinationRadians =
        declination;

    const hourAngleRadians =
        hourAngle * Math.PI / 180;


    const cosZenith =
        Math.sin(latitudeRadians) *
        Math.sin(declinationRadians) +
        Math.cos(latitudeRadians) *
        Math.cos(declinationRadians) *
        Math.cos(hourAngleRadians);


    const zenith =
        Math.acos(
            Math.max(-1, Math.min(1, cosZenith))
        );


    const altitude =
        90 -
        zenith * 180 / Math.PI;


    const azimuthRadians =
        Math.atan2(
            Math.sin(hourAngleRadians),
            Math.cos(hourAngleRadians) *
                Math.sin(latitudeRadians) -
                Math.tan(declinationRadians) *
                Math.cos(latitudeRadians)
        );


    let azimuth =
        azimuthRadians * 180 / Math.PI + 180;


    if (azimuth < 0)
        azimuth += 360;

    if (azimuth >= 360)
        azimuth -= 360;


    return {

        azimuth,

        altitude,
        hourAngleDegrees: (hourAngle + 360) % 360

    };

}


//--------------------------------------------------
// Sun display position
//
// Above the horizon, use absolute astronomical azimuth.
// Below the horizon, use a relative night-time azimuth
// running from sunset (right) to the following sunrise
// (left). The underlying astronomical azimuth is still
// available on the solar position itself.
//--------------------------------------------------

function getSunDisplayPosition(
    now,
    todaySunrise,
    todaySunset,
    previousSunset,
    nextSunrise,
    latitude,
    longitude,
    utcOffsetSeconds = 0,
    solarContacts
) {

    const position =
        calculateSolarPosition(
            now,
            latitude,
            longitude,
            utcOffsetSeconds
        );

    if (!position)
        return null;

    // Keep the astronomical position intact. The formatter is responsible
    // for reconciling that position with the deliberately oversized Sun
    // graphic at the horizon.
    position.displayAzimuth = position.azimuth;
    const nightSunset = now < todaySunrise ? previousSunset : todaySunset;
    const nightSunrise = now < todaySunrise ? todaySunrise : nextSunrise;
    position.sunsetAzimuth = calculateSolarPosition(
        nightSunset,
        latitude,
        longitude,
        getPortugalUtcOffsetSeconds(nightSunset)
    )?.azimuth ?? null;
    position.sunriseAzimuth = calculateSolarPosition(
        nightSunrise,
        latitude,
        longitude,
        getPortugalUtcOffsetSeconds(nightSunrise)
    )?.azimuth ?? null;
    position.localTime = environmentContext.civilDate(now.getTime());
    position.previousSunsetTime = previousSunset;
    position.sunriseTime = todaySunrise;
    position.sunsetTime = todaySunset;
    position.nextSunriseTime = nextSunrise;
    position.sunriseEnd = solarContacts.sunriseEnd;
    position.sunsetStart = solarContacts.sunsetStart;
    position.sunriseAltitude =
        calculateSolarPosition(
            todaySunrise,
            latitude,
            longitude,
            getPortugalUtcOffsetSeconds(todaySunrise)
        )?.altitude ?? 0;
    position.sunsetAltitude =
        calculateSolarPosition(
            todaySunset,
            latitude,
            longitude,
            getPortugalUtcOffsetSeconds(todaySunset)
        )?.altitude ?? 0;
    position.latitude = latitude;
    position.longitude = longitude;
    position.utcOffsetSeconds = utcOffsetSeconds;
    position.isBelowHorizon = false;
    position.isNightParked = false;

    if (!todaySunrise || !todaySunset || !nextSunrise)
        return position;

    const crossing = getSunCrossing(position);
    position.isBelowHorizon = crossing.daylightMs < 0;
    const rays = getSunRayWindow(position);
    position.isNightParked = position.isBelowHorizon &&
        (crossing.rising ? now < rays.start : now >= rays.end);
    position.presentationState = position.isNightParked ? "NIGHT PARKED"
        : crossing.daylightMs <= 5 * 60000 ? (crossing.rising ? "SUNRISE TRANSITION" : "SUNSET TRANSITION")
        : "DAY";
    return position;

}

//--------------------------------------------------
function getSunCrossing(sun) {
    const sinceRise = sun.localTime - sun.sunriseTime;
    const untilSet = sun.sunsetTime - sun.localTime;
    return sinceRise <= untilSet
        ? {rising:true, daylightMs:sinceRise, altitude:sun.sunriseAltitude}
        : {rising:false, daylightMs:untilSet, altitude:sun.sunsetAltitude};
}

function getSunRayWindow(sun) {
    return {start:sun.sunriseTime.getTime() - SUN_RAY_GRACE_MS,
        end:sun.sunsetTime.getTime() + SUN_RAY_GRACE_MS};
}

function findHorizonCrossing(left, right, altitudeAt) {
    const firstAbove = altitudeAt(left) >= 0;
    if (firstAbove === (altitudeAt(right) >= 0)) return null;
    while (right - left > 100) {
        const middle = Math.floor((left + right) / 2);
        if ((altitudeAt(middle) >= 0) === firstAbove) left = middle;
        else right = middle;
    }
    return Math.round((left + right) / 2);
}

// Solve both crossings with the same solar position model as the graphics.
// The apparent upper limb touches a sea-level horizon near −50 arcminutes.
function getSolarHorizonTimes(localDate, latitude, longitude, utcOffsetSeconds = 0) {
    if (!localDate || !Number.isFinite(latitude) || !Number.isFinite(longitude)) return null;
    const day = environmentContext.civilDate(localDate.getTime());
    day.setHours(0, 0, 0, 0);
    const start = day.getTime(), halfDay = 12 * 3600000;
    const crossing = (left, right, limbOffset) => {
        const instant = findHorizonCrossing(left, right, time =>
            calculateSolarPosition(environmentContext.civilDate(time),
                latitude, longitude, utcOffsetSeconds).altitude + HORIZON_REFRACTION_DEGREES + limbOffset);
        return instant === null ? null : environmentContext.civilDate(instant);
    };
    const noon = start + halfDay, midnight = noon + halfDay;
    return {
        sunrise:crossing(start, noon, SOLAR_DISC_RADIUS_DEGREES),
        sunriseEnd:crossing(start, noon, -SOLAR_DISC_RADIUS_DEGREES),
        sunsetStart:crossing(noon, midnight, -SOLAR_DISC_RADIUS_DEGREES),
        sunset:crossing(noon, midnight, SOLAR_DISC_RADIUS_DEGREES)
    };
}


//--------------------------------------------------
// Relative Azimuth
//
// Converts absolute azimuth into angular distance from
// South. This is the coordinate used horizontally by
// the graphic.
//--------------------------------------------------

function getRelativeAzimuth(azimuth) {

    let a = Number(azimuth);

    if (!Number.isFinite(a))
        return 0;

    // Use true astronomical azimuth as the horizontal coordinate.
    // South (180°) is the center; east is left and west is right.
    // Do not project through sine: that would make the Sun turn around
    // before sunrise/sunset instead of moving monotonically along the
    // visible solar arc.
    let relative = a - 180;

    while (relative < -180) relative += 360;
    while (relative > 180) relative -= 360;

    return relative;

}


//--------------------------------------------------
// Graphic X Position
//--------------------------------------------------

function getAzimuthGraphicPosition(azimuth) {

    const projectedAngle =
        getRelativeAzimuth(azimuth);

    const normalized =
        projectedAngle / CELESTIAL_AZIMUTH_HALF_RANGE;

    const x =
        50 + normalized * 50;

    return Math.max(
        0,
        Math.min(100, x)
    );

}


//--------------------------------------------------
// Moon Phase
//--------------------------------------------------

function normalizeMoonPhase(phase) {

    if (phase == null)
        return null;


    return (
        ((phase % 1) + 1) % 1
    );

}


function calculateMoonIllumination(phase) {

    if (phase == null)
        return null;


    return (
        1 -
        Math.cos(
            2 * Math.PI * phase
        )
    ) / 2;

}


function getMoonPhaseName(phase) {

    if (phase == null)
        return "--";


    if (
        phase < 0.0625 ||
        phase >= 0.9375
    ) {
        return "New Moon";
    }

    if (phase < 0.1875)
        return "Waxing Crescent";

    if (phase < 0.3125)
        return "First Quarter";

    if (phase < 0.4375)
        return "Waxing Gibbous";

    if (phase < 0.5625)
        return "Full Moon";

    if (phase < 0.6875)
        return "Waning Gibbous";

    if (phase < 0.8125)
        return "Last Quarter";

    return "Waning Crescent";

}

// Cache crossings around the civil day, not the selected label: the label must
// switch at each body's set/rise even when the daily crossing cache is warm.
const celestialTransitCache = new Map();
function getCelestialTransits(weather, instantMs, visibility = {}) {
    if (![weather?.latitude, weather?.longitude, instantMs].every(Number.isFinite)) return null;
    const date = environmentContext.clock(instantMs).civilTime.slice(0, 10);
    const key = `${date}:${weather.latitude}:${weather.longitude}`;
    const position = (time, moon) => moon
        ? calculateMoonPosition(time, weather.latitude, weather.longitude)
        : calculateSolarPosition(parseCelestialTime(environmentContext.clock(time).civilTime), weather.latitude,
            weather.longitude, environmentContext.clock(time).utcOffsetSeconds);
    let crossings = celestialTransitCache.get(key);
    if (!crossings) {
        const start = Date.parse(date) - 36 * 3600000;
        const end = Date.parse(date) + 60 * 3600000;
        const find = moon => {
            const events = [];
            const component = time => Math.sin(position(time, moon).hourAngleDegrees * Math.PI / 180);
            let before = component(start);
            for (let time = start + 600000; time <= end; time += 600000) {
                const after = component(time);
                if (before * after <= 0) {
                    let left = time - 600000, right = time;
                    for (let i = 0; i < 20; i++) {
                        const mid = (left + right) / 2;
                        if (component(left) * component(mid) <= 0) right = mid;
                        else left = mid;
                    }
                    const instant = (left + right) / 2;
                    const lower = Math.cos(position(instant, moon).hourAngleDegrees * Math.PI / 180) < 0;
                    events.push({instantMs:instant, lower});
                }
                before = after;
            }
            return events;
        };
        crossings = {sun:find(false), moon:find(true)};
        if (celestialTransitCache.size > 24) celestialTransitCache.clear();
        celestialTransitCache.set(key, crossings);
    }
    const result = {};
    for (const [body, moon] of [["sun", false], ["moon", true]]) {
        const current = position(instantMs, moon);
        const visible = visibility[body] ?? (moon ? current.upperLimbAltitude >= 0 : current.altitude >= -0.833);
        const lower = !visible;
        // The nearest crossing of the selected type belongs to this above- or
        // below-horizon pass, including after midnight and after the crossing.
        const event = crossings[body].filter(event => event.lower === lower)
            .sort((a,b) => Math.abs(a.instantMs-instantMs) - Math.abs(b.instantMs-instantMs))[0];
        result[body] = event?.instantMs ?? null;
        result[`${body}Lower`] = lower;
    }
    return result;
}
