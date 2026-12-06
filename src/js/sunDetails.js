let solarDetailDay;
let solarApsisBracket;
const solarSeasonEvents = new Map();

function solarCivilToInstant(civilDate) {
    return civilDate ? civilDate.getTime() - getPortugalUtcOffsetSeconds(civilDate) * 1000 : NaN;
}

function solarDetailAltitudeAt(instantMs, observer) {
    const offset = environmentContext.clock(instantMs).utcOffsetSeconds;
    return calculateSolarPosition(environmentContext.civilDate(instantMs + offset * 1000),
        observer.latitude, observer.longitude, offset).altitude;
}

function getSunDetails(sun, instantMs, observer, fields) {
    const details = {instantMs, altitude:sun.altitude, azimuth:sun.azimuth};
    if (fields.has("altitude")) {
        const difference = solarDetailAltitudeAt(instantMs + 60000, observer) - solarDetailAltitudeAt(instantMs - 60000, observer);
        details.altitudeMotion = Math.abs(difference) > .01 ? Math.sign(difference) : 0;
    }

    const sunrise = solarCivilToInstant(sun.sunriseTime), sunset = solarCivilToInstant(sun.sunsetTime);
    if (Number.isFinite(sunrise) && sunset > sunrise) {
        details.daylight = sunset - sunrise;
        details.beforeSunrise = instantMs < sunrise;
        details.daylightRemaining = Math.max(0, sunset - Math.max(instantMs, sunrise));
        const key = `${sunrise}:${sunset}:${observer.latitude}:${observer.longitude}`;
        if (solarDetailDay?.key !== key) solarDetailDay = {key};
        if (fields.has("daylightChange") && !("daylightChange" in solarDetailDay)) {
            const previousDay = environmentContext.civilDate(sun.sunriseTime.getTime());
            previousDay.setDate(previousDay.getDate() - 1);
            previousDay.setHours(12, 0, 0, 0);
            const previous = getSolarHorizonTimes(previousDay, observer.latitude, observer.longitude,
                getPortugalUtcOffsetSeconds(previousDay));
            const previousDuration = solarCivilToInstant(previous?.sunset) - solarCivilToInstant(previous?.sunrise);
            solarDetailDay.daylightChange = details.daylight - previousDuration;
        }
        if (fields.has("maximumAltitude") && !("maximumAltitude" in solarDetailDay)) {
            let left = sunrise, right = sunset;
            while (right - left > 1000) {
                const first = (2 * left + right) / 3, second = (left + 2 * right) / 3;
                if (solarDetailAltitudeAt(first, observer) < solarDetailAltitudeAt(second, observer)) left = first;
                else right = second;
            }
            solarDetailDay.maximumAltitude = solarDetailAltitudeAt((left + right) / 2, observer);
        }
        details.daylightChange = solarDetailDay.daylightChange;
        details.maximumAltitude = solarDetailDay.maximumAltitude;
    }
    if (!globalThis.Astronomy) return details;

    const time = new Date(instantMs);
    if (fields.has("zodiacSign")) {
        // Tropical signs divide the ecliptic into twelve equal sectors from the March equinox.
        const longitude = Astronomy.SunPosition(time).elon;
        if (Number.isFinite(longitude)) details.zodiacSign = Math.floor(((longitude % 360 + 360) % 360) / 30);
    }
    if (fields.has("constellation") || fields.has("declination")) {
        const vector = Astronomy.GeoVector("Sun", time, true);
        if (fields.has("constellation")) {
            const equatorial = Astronomy.EquatorFromVector(vector);
            details.constellation = Astronomy.Constellation(equatorial.ra, equatorial.dec);
        }
        if (fields.has("declination")) {
            details.declination = Astronomy.EquatorFromVector(
                Astronomy.RotateVector(Astronomy.Rotation_EQJ_EQD(time), vector)).dec;
        }
    }
    if (fields.has("season")) {
        for (const year of [time.getUTCFullYear(), time.getUTCFullYear() + 1]) {
            if (!solarSeasonEvents.has(year)) {
                if (solarSeasonEvents.size >= 8) solarSeasonEvents.clear();
                solarSeasonEvents.set(year, Astronomy.Seasons(year));
            }
            const events = solarSeasonEvents.get(year);
            const season = ["mar_equinox", "jun_solstice", "sep_equinox", "dec_solstice"]
                .find(type => events[type].date.getTime() > instantMs);
            if (season) {
                details.season = {type:season, instantMs:events[season].date.getTime()};
                break;
            }
        }
    }
    if (fields.has("distance") || fields.has("orbit")) {
        details.distance = Astronomy.HelioDistance("Earth", time) * Astronomy.KM_PER_AU;
    }
    if (fields.has("orbit") || fields.has("apsis")) {
        solarApsisBracket = findCelestialApsisBracket(instantMs, solarApsisBracket, 400,
            date => Astronomy.SearchPlanetApsis("Earth", date), apsis => Astronomy.NextPlanetApsis("Earth", apsis));
        addCelestialOrbitDetails(details, solarApsisBracket);
    }
    return details;
}
