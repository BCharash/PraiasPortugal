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

// The horizontal graphic uses a fixed east/west azimuth projection.
// The projection is continuous for the full 360° azimuth circle, so
// 0°/360° never creates a screen-coordinate discontinuity.
// West is right, east is left; north and south project to the center.
// The fixed horizontal scale is therefore the full east/west component
// of azimuth rather than a date-dependent angular range.
const CELESTIAL_AZIMUTH_HALF_RANGE = 125;

// Apparent solar-disc radius used only for the visual horizon transition.
const SOLAR_DISC_RADIUS_DEGREES = 0.27;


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

    const parts = new Intl.DateTimeFormat("en-GB", {
        timeZone: "Europe/Lisbon",
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit",
        hourCycle: "h23"
    }).formatToParts(new Date(pseudoUtc));

    const values = {};
    for (const part of parts)
        values[part.type] = Number(part.value);

    const zonedPseudoUtc = Date.UTC(
        values.year,
        values.month - 1,
        values.day,
        values.hour,
        values.minute,
        values.second,
        localDate.getMilliseconds()
    );

    return Math.round((zonedPseudoUtc - pseudoUtc) / 1000);

}


function getCelestialState(weather, clock = null) {

    if (!weather)
        return null;


    //--------------------------------------------------
    // Resolve the solar cycle from the actual date/time being displayed.
    // The weather object's sunrise/sunset belong to the forecast load date;
    // they must not be used as the calendar anchor when the clock crosses
    // midnight.
    //--------------------------------------------------

    const displayTime = getCelestialSimulationTime(clock?.civilTime ?? weather.currentTime, weather.sunrise);
    const now = parseCelestialTime(displayTime);
    const currentOffset = clock && displayTime === clock.civilTime
        ? clock.utcOffsetSeconds : getPortugalUtcOffsetSeconds(now);

    let sunrise = null;
    let sunset = null;
    let previousSunset = null;
    let nextSunrise = null;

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

        // For the forecast's loaded date, preserve the exact Open-Meteo
        // civil sunrise/sunset shown elsewhere in the app. For any other
        // simulated date, calculate the corresponding horizon times locally.
        const sameCalendarDate = date => date &&
            date.getFullYear() === today.getFullYear() &&
            date.getMonth() === today.getMonth() && date.getDate() === today.getDate();

        const forecastSunrise = parseCelestialTime(weather.sunrise);
        const forecastSunset = parseCelestialTime(weather.sunset);

        const todayHorizon =
            sameCalendarDate(forecastSunrise) && sameCalendarDate(forecastSunset)
                ? {
                    sunrise: forecastSunrise,
                    sunset: forecastSunset
                }
                : getSolarHorizonTimes(
                    today,
                    weather.latitude,
                    weather.longitude,
                    getPortugalUtcOffsetSeconds(today)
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
                currentOffset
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
            isVisible: moonPosition !== null && moonPosition.altitude >= 0,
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
    return {
        altitude: Math.atan2(up, Math.hypot(east, north)) / radians,
        azimuth: (Math.atan2(east, north) / radians + 360) % 360,
        phase
    };
}

function getMoonTrajectory(instantMs, latitude, longitude) {
    const current = calculateMoonPosition(instantMs, latitude, longitude);
    if (!current) return [];

    const step = 10 * 60000;
    const windowMs = 30 * 3600000;
    const positionAt = time => calculateMoonPosition(time, latitude, longitude);
    const horizonPoint = (inside, outside) => {
        for (let i = 0; i < 8; i++) {
            const middle = (inside + outside) / 2;
            if (positionAt(middle).altitude >= 0) inside = middle;
            else outside = middle;
        }
        return {...positionAt(inside), altitude: 0, instantMs: (inside + outside) / 2};
    };

    // The sample grid is based on UTC instants, so civil midnight and DST
    // changes never split a pass. Use the ongoing pass or the next rise.
    let first = Math.floor(instantMs / step) * step;
    if (current.altitude < 0 && first < instantMs) first += step;
    while (first < instantMs + windowMs && positionAt(first).altitude < 0) first += step;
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
    return points;
}


//--------------------------------------------------
// Temporary celestial time simulation
//--------------------------------------------------

function getCelestialSimulationTime(defaultTime, sunriseTime) {

    if (typeof window === "undefined")
        return defaultTime;

    const params = new URLSearchParams(window.location.search);
    const devMode = params.has("dev");
    const value = params.get("celestialSim");

    // In ?dev mode the simulator keeps the simulated civil time in memory.
    // Use that value as the authoritative clock; the URL itself remains
    // simply ?dev. This also means crossing midnight changes the calendar
    // date used for sunrise/sunset and for both celestial path segments.
    if (devMode &&
        typeof window.celestialSimulatorTime !== "undefined" &&
        window.celestialSimulatorTime instanceof Date &&
        !Number.isNaN(window.celestialSimulatorTime.getTime())) {
        const simulated = window.celestialSimulatorTime;
        const pad = value => String(value).padStart(2, "0");

        return `${simulated.getFullYear()}-${pad(simulated.getMonth() + 1)}-${pad(simulated.getDate())}` +
            `T${pad(simulated.getHours())}:${pad(simulated.getMinutes())}`;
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
// forecast request specifies Europe/Lisbon. The value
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
        localDate.getSeconds();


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

        altitude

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
    utcOffsetSeconds = 0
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
    position.sunsetAzimuth = calculateSolarPosition(
        todaySunset,
        latitude,
        longitude,
        getPortugalUtcOffsetSeconds(todaySunset)
    )?.azimuth ?? null;
    position.sunriseAzimuth = calculateSolarPosition(
        nextSunrise,
        latitude,
        longitude,
        getPortugalUtcOffsetSeconds(nextSunrise)
    )?.azimuth ?? null;
    position.localTime = environmentContext.civilDate(now.getTime());
    position.previousSunsetTime = previousSunset;
    position.sunriseTime = todaySunrise;
    position.sunsetTime = todaySunset;
    position.nextSunriseTime = nextSunrise;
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

    const sunriseTransitionStart =
        environmentContext.civilDate(todaySunrise.getTime() - 4 * 60000);

    const sunriseTransitionEnd =
        environmentContext.civilDate(todaySunrise.getTime() + 5 * 60000);

    const sunsetTransitionStart =
        environmentContext.civilDate(todaySunset.getTime() - 5 * 60000);

    const sunsetTransitionEnd =
        environmentContext.civilDate(todaySunset.getTime() + 4 * 60000);

    //--------------------------------------------------
    // Sunrise / sunset state information.
    //
    // These timestamps are deliberately based on the same civil times
    // shown to the user by Open-Meteo. This prevents the graphic horizon
    // event from drifting away from the displayed sunrise/sunset time.
    //--------------------------------------------------

    position.sunriseTransition =
        now >= sunriseTransitionStart &&
        now <= sunriseTransitionEnd;

    position.sunsetTransition =
        now >= sunsetTransitionStart &&
        now <= sunsetTransitionEnd;

    //--------------------------------------------------
    // Night azimuth.
    //
    // During the visual horizon transition we retain the astronomical
    // azimuth. Once the Sun's entire visual graphic has cleared the
    // horizon, it follows the fixed eastward night track.
    //--------------------------------------------------

    const isBeforeSunrise =
        now < todaySunrise;

    const isAfterSunset =
        now > todaySunset;

    const isNight =
        (isBeforeSunrise && now > previousSunset) ||
        (isAfterSunset && now < nextSunrise);

    const nightParkStart =
        isBeforeSunrise
            ? environmentContext.civilDate(previousSunset.getTime() + 2 * 60000)
            : environmentContext.civilDate(todaySunset.getTime() + 2 * 60000);

    const nightParkEnd =
        isBeforeSunrise
            ? environmentContext.civilDate(todaySunrise.getTime() - 2 * 60000)
            : environmentContext.civilDate(nextSunrise.getTime() - 2 * 60000);

    if (isNight &&
        now >= nightParkStart &&
        now <= nightParkEnd) {

        // From sunset+2 through sunrise-2 the complete dimmed Sun is
        // parked on the fixed below-horizon track. Its horizontal
        // coordinate remains its true astronomical azimuth.
        position.isNightParked = true;
        position.isBelowHorizon = true;
        position.displayAzimuth = position.azimuth;

    } else if (isNight) {

        // Sunset+1 and sunrise-1 remain at the astronomical position.
        // Only the vertical presentation/opacity changes.
        position.isBelowHorizon = true;
        position.displayAzimuth = position.azimuth;
    }


    if (
        now >= sunriseTransitionStart &&
        now <= sunriseTransitionEnd
    ) {
        position.presentationState =
            "SUNRISE TRANSITION";
    } else if (
        now >= sunsetTransitionStart &&
        now <= sunsetTransitionEnd
    ) {
        position.presentationState =
            "SUNSET TRANSITION";
    } else if (
        now > sunriseTransitionEnd &&
        now < sunsetTransitionStart
    ) {
        position.presentationState =
            "DAY";
    } else {
        position.presentationState =
            "NIGHT PARKED";
    }

    return position;

}

//--------------------------------------------------
// Solar Horizon Times
//
// Calculate the geometric sunrise and sunset for the
// same solar-position model used by the graphic. This
// keeps both ends of the path exactly on altitude = 0.
//--------------------------------------------------

function getSolarHorizonTimes(localDate, latitude, longitude, utcOffsetSeconds = 0) {

    if (localDate == null || latitude == null || longitude == null)
        return null;

    const year = localDate.getFullYear();
    const month = localDate.getMonth();
    const day = localDate.getDate();

    const dateAtHour = hour =>
        environmentContext.civilDate(year, month, day, hour, 0, 0, 0);

    const getSolarTerms = date => {
        const y = date.getFullYear();
        const m = date.getMonth() + 1;
        const d = date.getDate();
        const h = date.getHours();
        const min = date.getMinutes();
        const sec = date.getSeconds();

        const decimalHour = h + min / 60 + sec / 3600;
        const dayOfYear = Math.floor(
            (Date.UTC(y, m - 1, d) - Date.UTC(y, 0, 0)) / 86400000
        );

        const gamma = 2 * Math.PI / 365 *
            (dayOfYear - 1 + (decimalHour - 12) / 24);

        const equationOfTime = 229.18 * (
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

        return { equationOfTime, declination };
    };

    // Iterate once or twice because declination/EoT vary slightly
    // across the day. The horizon crossing is geometric altitude 0°.
    let estimate = dateAtHour(12);

    for (let iteration = 0; iteration < 3; iteration++) {
        const terms = getSolarTerms(estimate);
        const lat = latitude * Math.PI / 180;
        const dec = terms.declination;

        const cosH = -Math.tan(lat) * Math.tan(dec);

        if (cosH < -1 || cosH > 1)
            return null;

        const hourAngle = Math.acos(cosH) * 180 / Math.PI;
        const solarNoonMinutes =
            720 - 4 * longitude - terms.equationOfTime + utcOffsetSeconds / 60;

        const sunriseMinutes = solarNoonMinutes - hourAngle * 4;
        const sunsetMinutes = solarNoonMinutes + hourAngle * 4;

        estimate = environmentContext.civilDate(year, month, day, 0, 0, 0, 0);

        return {
            sunrise: environmentContext.civilDate(estimate.getTime() + sunriseMinutes * 60000),
            sunset: environmentContext.civilDate(estimate.getTime() + sunsetMinutes * 60000)
        };
    }

    return null;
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
