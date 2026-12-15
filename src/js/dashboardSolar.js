// Haurwitz clear-sky global horizontal irradiance, in W/m².
function dashboardClearSkyIrradiance(elevation) {
    const sine = Math.sin(elevation * Math.PI / 180);
    return sine > 0 ? 1098 * sine * Math.exp(-0.059 / sine) : 0;
}

function dashboardClearSkyDay(day, latitude, longitude, offset) {
    const horizon = getSolarHorizonTimes(day, latitude, longitude, offset);
    if (!horizon?.sunrise || !horizon.sunset) return null;
    const start = horizon.sunrise.getTime();
    const end = horizon.sunset.getTime();
    const intervals = 96;
    const samples = Array.from({length: intervals + 1}, (_, index) => {
        const time = start + (end - start) * index / intervals;
        const {altitude} = calculateSolarPosition(environmentContext.civilDate(time), latitude, longitude, offset);
        return {time, irradiance: dashboardClearSkyIrradiance(altitude)};
    });
    // The endpoints are at the horizon, where this model returns zero.
    const energy = samples.reduce((sum, point) => sum + point.irradiance, 0) * (end - start) / intervals / 3.6e9;
    return {start, end, samples, energy};
}

function dashboardSolarForecastAt(weather, samples, displayOffset) {
    const hour = 3600000;
    const sourceOffset = weather?.utcOffsetSeconds ?? displayOffset;
    const hourly = weather?.hourly;
    const forecast = new Map();
    hourly?.shortwave_radiation_instant?.forEach((value, index) => {
        const time = weatherTime.parseConditionTime(hourly.time[index], 0);
        if (time !== null && Number.isFinite(value) && value >= 0) forecast.set(time, value);
    });
    return samples.map(({time, irradiance}) => {
        const sourceTime = time + (sourceOffset - displayOffset) * 1000;
        const left = Math.floor(sourceTime / hour) * hour;
        const before = forecast.get(left);
        if (sourceTime === left && before !== undefined) return {time, irradiance: Math.min(irradiance, before)};
        const after = forecast.get(left + hour);
        if (before === undefined || after === undefined) return {time, irradiance: null};
        const value = before + (after - before) * (sourceTime - left) / hour;
        return {time, irradiance: Math.min(irradiance, value)};
    });
}

function dashboardSolarArea(samples, x, y) {
    let path = "", lastX = null;
    for (const {time, irradiance} of samples) {
        if (irradiance === null) {
            if (lastX !== null) path += `L${lastX},88Z`;
            lastX = null;
            continue;
        }
        const position = x(time).toFixed(2);
        if (lastX === null) path += `M${position},88`;
        path += `L${position},${y(irradiance).toFixed(2)}`;
        lastX = position;
    }
    return lastX === null ? path : path + `L${lastX},88Z`;
}

let dashboardSolarReference;

function updateDashboardSolarGraphics(weather, previewClock) {
    const chart = document.getElementById("solarChart");
    if (!chart) return;
    const beach = findBeach(appState.selectedBeachId);
    const now = environmentContext.clock();
    const clock = previewClock ?? now;
    const date = clock.civilTime.slice(0, 10);
    const day = environmentContext.parseCivil(`${date}T00:00`);
    const offset = clock.utcOffsetSeconds;
    const key = `${date}/${offset}/${beach?.latitude}/${beach?.longitude}`;
    if (dashboardSolarReference?.key !== key) {
        // For Portugal under a fixed standard atmosphere, the June solstice
        // gives the annual clear-sky reference for daily energy.
        const solstice = environmentContext.civilDate(day.getFullYear(), 5, 21);
        const model = day => dashboardClearSkyDay(day, beach?.latitude, beach?.longitude, offset);
        dashboardSolarReference = {key, today: model(day), annual: model(solstice)};
    }
    const {today, annual} = dashboardSolarReference;
    const node = id => document.getElementById(id);
    const put = (id, value) => setText(node(id), value);
    const percent = new Intl.NumberFormat(appState.settings.language, {style: "percent"});
    const formatEnergy = new Intl.NumberFormat(appState.settings.language, {maximumFractionDigits: 2});
    const forecastEnergy = weather?.dailySolarEnergy?.[date];
    const valid = today && annual?.energy > 0;
    const forecastRatio = valid && Number.isFinite(forecastEnergy) ? forecastEnergy / annual.energy : null;
    const clearRatio = valid ? Math.min(1, today.energy / annual.energy) : null;
    const gauge = node("solarEnergyGauge");
    gauge.classList.toggle("has-reference", Boolean(valid));
    gauge.style.setProperty("--solar-fill", `${100 * Math.min(1, forecastRatio ?? 0)}%`);
    gauge.style.setProperty("--solar-clear", `${100 * (clearRatio ?? 0)}%`);
    put("dashboardSolarEnergy", forecastRatio === null ? "--"
        : `${formatEnergy.format(forecastEnergy)} kWh/m² · ${percent.format(forecastRatio)}`);
    put("solarEnergyClearMax", clearRatio === null ? "--" : percent.format(clearRatio));

    const peak = 1000;
    const y = irradiance => 88 - 71 * Math.min(1, irradiance / peak);
    const noon = day.getTime() + 12 * 3600000;
    const twoHours = 2 * 3600000;
    // Round outwards to even hours and keep local noon at the center.
    const halfSpan = valid ? Math.ceil(Math.max(noon - today.start, today.end - noon) / twoHours) * twoHours : 0;
    const plotStart = noon - halfSpan;
    const plotEnd = noon + halfSpan;
    const x = time => 23 + 134 * (time - plotStart) / (plotEnd - plotStart);
    const forecast = valid ? dashboardSolarForecastAt(weather, today.samples, offset) : [];
    const hasForecast = forecast.some(point => point.irradiance !== null);
    node("solarClearArea").setAttribute("d", valid ? dashboardSolarArea(today.samples, x, y) : "");
    const outline = valid ? today.samples.filter(point => point.irradiance > 0)
        .map(({time, irradiance}, index) => `${index === 0 ? "M" : "L"}${x(time).toFixed(2)},${y(irradiance).toFixed(2)}`)
        .join("") : "";
    node("solarClearOutline").setAttribute("d", outline);
    node("solarForecastArea").setAttribute("d", hasForecast ? dashboardSolarArea(forecast, x, y) : "");
    const timeLabel = time => new Date(Math.round(time / 60000) * 60000).toISOString().slice(11, 16);
    put("solarChartStart", valid ? timeLabel(plotStart) : "--");
    put("solarChartEnd", valid ? timeLabel(plotEnd) : "--");
    const nowTime = weatherTime.parseConditionTime(now.civilTime, 0);
    const showNow = valid && nowTime >= plotStart && nowTime <= plotEnd;
    const line = node("solarNowLine");
    line.setAttribute("visibility", showNow ? "visible" : "hidden");
    if (showNow) {
        line.setAttribute("x1", x(nowTime));
        line.setAttribute("x2", x(nowTime));
    }
    node("solarNowKey").hidden = !showNow;
    node("solarForecastKey").hidden = !hasForecast;
    put("solarChartDescription", valid
        ? `${timeLabel(plotStart)}–${timeLabel(plotEnd)}, 0–${peak} W/m². ${translate("solarClearSky")}${hasForecast ? `, ${translate("solarForecast")}` : ""}${showNow ? `, ${translate("chartNow")} ${timeLabel(nowTime)}` : ""}`
        : "--");
}

