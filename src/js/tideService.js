// Tide estimates from hourly marine sea levels, relative to approximate
// Portuguese Hydrographic Zero.
const HYDROGRAPHIC_ZERO_OFFSET = 2.08;

function getTideInformation(marine, now = Date.now(), heightOffset = HYDROGRAPHIC_ZERO_OFFSET) {
    const times = marine?.hourly?.time;
    const seaLevels = marine?.hourly?.tide?.seaLevel;
    if (!Array.isArray(times) || !Array.isArray(seaLevels) || !Number.isFinite(now)) return null;

    const heights = times.map((_, i) => Number.isFinite(seaLevels[i])
        ? seaLevels[i] + heightOffset : null);
    const offsetSeconds = Number.isInteger(marine.utcOffsetSeconds) ? marine.utcOffsetSeconds : 0;
    const instants = times.map(time => weatherTime.parseConditionTime(time, offsetSeconds) ??
        (typeof time === "string" && /(?:Z|[+-]\d\d:\d\d)$/.test(time) ? Date.parse(time) : NaN));
    const valid = i => Number.isFinite(instants[i]) && Number.isFinite(heights[i]);
    const nextIndex = instants.findIndex(instant => instant > now);
    const before = nextIndex === -1 ? instants.length - 1 : nextIndex - 1;
    let currentHeight = null;
    let isRising = null;
    let isSteady = false;
    if (valid(before) && valid(nextIndex) && instants[before] <= now) {
        const change = heights[nextIndex] - heights[before];
        const fraction = (now - instants[before]) / (instants[nextIndex] - instants[before]);
        currentHeight = heights[before] + change * fraction;
        if (change === 0) isSteady = true;
        else isRising = change > 0;
    } else if (valid(before) && instants[before] === now) {
        currentHeight = heights[before];
    }

    let previous = null;
    let next = null;
    let nextHigh = null;
    let nextLow = null;
    for (let first = 1; first < heights.length - 1;) {
        // Treat consecutive equal samples as one turning point when the
        // samples on both sides are lower or both higher.
        let last = first;
        while (last + 1 < heights.length && heights[last + 1] === heights[first]) last++;
        if (valid(first - 1) && valid(first) && valid(last) && valid(last + 1)) {
            const height = heights[first];
            const high = height > heights[first - 1] && height > heights[last + 1];
            const low = height < heights[first - 1] && height < heights[last + 1];
            if (high || low) {
                const instantMs = (instants[first] + instants[last]) / 2;
                const event = {instantMs, time:times[first], height, kind:high ? "high" : "low"};
                if (instantMs <= now) previous = event;
                else {
                    next ??= event;
                    if (high) nextHigh ??= event;
                    else nextLow ??= event;
                }
            }
        }
        first = last + 1;
    }

    return currentHeight === null && !previous && !next ? null : {
        currentHeight, isRising, isSteady, previous, next, nextHigh, nextLow, heights, times,
        timezone: marine.timezone ?? "Europe/Lisbon"
    };
}
