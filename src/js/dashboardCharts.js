/* Shared calendar window for the atmospheric and marine time series. */
const FORECAST_DAY_MS = 86400000;
let dashboardChartData = null;
let dashboardChartStart = null;
let dashboardChartMinute = null;
let dashboardChartSelection = null;
const forecastChartStates = new WeakMap();

function forecastCivilDay(instant) {
    const civil = environmentContext.clock(instant)?.civilTime;
    return civil ? Date.parse(civil.slice(0, 10)) / FORECAST_DAY_MS : null;
}

function forecastDayInstant(day, hour = 0) {
    const civilTime = day * FORECAST_DAY_MS + hour * 3600000;
    const offset = environmentContext.clock(civilTime).utcOffsetSeconds;
    const approximate = civilTime - offset * 1000;
    return civilTime - environmentContext.clock(approximate).utcOffsetSeconds * 1000;
}

function forecastSampleTime(value, offset) {
    return weatherTime.parseConditionTime(value, offset) ??
        (typeof value === "string" && /(?:Z|[+-]\d\d:\d\d)$/.test(value) ? Date.parse(value) : NaN);
}

function buildForecastChartSeries(data) {
    const temperature = getTemperatureSymbol(), speed = getWindSpeedSymbol(), height = getWaveHeightSymbol();
    const marine = data?.marine, weather = data?.weather;
    const offshore = data?.marineScope === "offshore-reference";
    const series = (label, unit, axis, color, dash, source, values, convert) => {
        const times = source?.hourly?.time;
        const offset = source?.utcOffsetSeconds ?? 0;
        const samples = Array.isArray(times) ? times.map((value, i) => ({
            time: forecastSampleTime(value, offset),
            value: Number.isFinite(values?.[i]) ? convert(values[i]) : null
        })).filter(point => Number.isFinite(point.time)) : [];
        return {id:label, label:translate(label), unit, axis, color, dash, samples};
    };
    const hourly = weather?.hourly;
    const rainChance = hourly?.time?.map((_, i) => hourlyRainProbability(hourly, i));
    const rainfall = hourly?.time?.map((_, i) => {
        const amounts = [hourly.rain?.[i], hourly.showers?.[i]].filter(Number.isFinite);
        return amounts.length ? amounts.reduce((total, amount) => total + amount, 0) : null;
    });
    return [
        [
            series("airTemperature", temperature, 0, "#ffda83", "", weather, weather?.hourly?.temperature_2m, convertTemperature),
            series("windLabel", speed, 1, "#82ddf4", "", weather, weather?.hourly?.wind_speed_10m, convertWindSpeed),
            series("chartGusts", speed, 1, "#d5b9ff", "5 4", weather, weather?.hourly?.wind_gusts_10m, convertWindSpeed)
        ],
        [
            {...series("chartRainChance", "%", 0, "#83ddf4", "", weather, rainChance, value => value), domain:[0, 100]},
            {...series("chartRainfall", "mm", 1, "#b8a5ff", "", weather, rainfall, value => value), bars:true}
        ],
        [
            series("waterTemperature",
                temperature, 0, "#ffda83", "", marine, marine?.hourly?.seaTemperature, convertTemperature),
            series("surfHeight",
                height, 1, "#82ddf4", "", marine, marine?.hourly?.waves?.height, convertWaveHeight),
            series("tideLabel",
                height, 1, "#d5b9ff", "5 4", marine, marine?.hourly?.tide?.seaLevel,
                value => offshore ? convertWaveHeight(value) : convertTideHeight(value + HYDROGRAPHIC_ZERO_OFFSET))
        ]
    ];
}

function forecastChartWindow(groups, days, requestedStart, now) {
    const today = forecastCivilDay(now);
    const available = groups.flatMap(group => group.flatMap(series => series.samples
        .filter(point => Number.isFinite(point.value)).map(point => point.time)));
    const first = available.length ? forecastCivilDay(Math.min(...available)) : today;
    const last = available.length ? forecastCivilDay(Math.max(...available)) : today;
    const lastStart = Math.max(first, last - days + 1);
    const start = Math.max(first, Math.min(lastStart, requestedStart ?? today));
    return {start, end:start + days, canPrevious:start > first, canNext:start < lastStart};
}

function initializeDashboardCharts() {
    const controls = forecastChartElements();
    const step = increment => {
        const days = Number(controls.days.value);
        const chart = forecastChartWindow(buildForecastChartSeries(dashboardChartData), days, dashboardChartStart, Date.now());
        dashboardChartStart = chart.start + increment;
        renderDashboardCharts();
    };
    const original = controls.days.closest(".forecast-chart-controls");
    const duplicate = original.cloneNode(true);
    duplicate.dataset.position = "bottom";
    duplicate.querySelectorAll("[id]").forEach(node => { node.id += "Bottom"; });
    duplicate.querySelector("label").htmlFor = "forecastChartDaysBottom";
    const bottomDate = controls.now.cloneNode(true);
    bottomDate.id += "Bottom";
    document.getElementById("dashboardForecastCharts").append(bottomDate, duplicate);
    for (const [name, node] of Object.entries({days:controls.days, previous:controls.previous, today:controls.today, next:controls.next})) {
        const bottom = document.getElementById(node.id + "Bottom");
        bottom.addEventListener(name === "days" ? "change" : "click", () => {
            if (name === "days") { node.value = bottom.value; node.dispatchEvent(new Event("change")); }
            else node.click();
        });
    }
    controls.previous.addEventListener("click", () => step(-1));
    controls.next.addEventListener("click", () => step(1));
    controls.today.addEventListener("click", () => {
        dashboardChartStart = null;
        renderDashboardCharts();
    });
    controls.days.addEventListener("change", renderDashboardCharts);
    const rainCard = controls.rain.plot.closest("details");
    rainCard.querySelector("summary").addEventListener("click", () => { rainCard.dataset.manual = rainCard.dataset.window; });
    const charts = [controls.air, controls.rain, controls.sea];
    charts.forEach(initializeForecastChartInteraction);
    document.addEventListener("pointerdown", event => {
        if (dashboardChartSelection === null) return;
        const chart = charts.find(({plot}) => plot.contains(event.target));
        if (!chart || forecastPlotPointerX(forecastChartStates.get(chart.plot), event) === null)
            setDashboardChartSelection(null);
    }, {capture:true});
    let resizeFrame = 0;
    const observer = new ResizeObserver(() => {
        if (!resizeFrame) resizeFrame = requestAnimationFrame(() => {
            resizeFrame = 0;
            renderDashboardCharts();
        });
    });
    document.querySelectorAll(".forecast-chart-plot").forEach(plot => observer.observe(plot.parentElement));
}

function forecastPlotPointerX({model, surface}, event) {
    if (!model) return null;
    const bounds = surface.getBoundingClientRect();
    if (!bounds.width || !bounds.height) return null;
    const x = (event.clientX - bounds.left) / bounds.width * model.width;
    const y = (event.clientY - bounds.top) / bounds.height * model.height;
    return x >= model.left && x <= model.right && y >= model.top && y <= model.bottom ? x : null;
}

function initializeForecastChartInteraction({plot, legend}) {
    const state = {
        hidden: new Set(), labels: new Map(), model: null,
        surface: plot.querySelector(".forecast-chart-surface"),
        cursor: plot.querySelector(".forecast-chart-cursor"),
        tooltip: plot.querySelector(".forecast-chart-tooltip"),
        plot
    };
    forecastChartStates.set(plot, state);
    legend.addEventListener("change", event => {
        const {series} = event.target.dataset;
        if (!series) return;
        if (event.target.checked) state.hidden.delete(series);
        else state.hidden.add(series);
        renderDashboardCharts();
    });

    const clear = () => setDashboardChartSelection(null);
    const inspect = event => {
        const x = forecastPlotPointerX(state, event);
        if (x === null) { clear(); return; }
        const model = state.model;
        if (!model?.times.length) return;
        const fraction = (x - model.left) / (model.right - model.left);
        const time = model.start + (model.end - model.start) * fraction;
        const nearest = model.times.reduce((best, sample) => Math.abs(sample - time) < Math.abs(best - time) ? sample : best);
        setDashboardChartSelection(nearest);
    };
    plot.addEventListener("pointerdown", inspect);
    plot.addEventListener("pointermove", event => {
        if (event.pointerType === "mouse" || event.buttons === 1) inspect(event);
    });
    plot.addEventListener("pointerleave", event => { if (event.pointerType === "mouse") clear(); });
    plot.addEventListener("blur", clear);
    plot.addEventListener("keydown", event => {
        if (event.key === "Escape") { clear(); return; }
        if (!["ArrowLeft", "ArrowRight"].includes(event.key) || !state.model?.times.length) return;
        event.preventDefault();
        const times = state.model.times;
        const index = times.indexOf(dashboardChartSelection);
        const next = index < 0 && event.key === "ArrowLeft" ? times.length - 1
            : Math.max(0, Math.min(times.length - 1, index + (event.key === "ArrowRight" ? 1 : -1)));
        setDashboardChartSelection(times[next]);
    });
}

function setDashboardChartSelection(time) {
    if (time === dashboardChartSelection) return;
    dashboardChartSelection = time;
    for (const id of ["airChartPlot", "rainChartPlot", "seaChartPlot"]) {
        const state = forecastChartStates.get(document.getElementById(id));
        if (state) showForecastChartSample(state);
    }
}

function showForecastChartSample(state) {
    const {tooltip, cursor, model} = state;
    const selected = dashboardChartSelection;
    const inWindow = model && selected !== null && selected >= model.start && selected <= model.end;
    tooltip.hidden = cursor.hidden = !inWindow;
    if (!inWindow) return;

    const condition = model.conditions.get(selected);
    const heading = document.createElement("strong");
    const timestamp = model.timeFormat.format(selected);
    heading.textContent = condition?.label ?? timestamp;
    const rows = model.readings.get(selected);
    const items = model.lines.map(line => {
        const item = document.createElement("div");
        const value = rows?.get(line.id);
        item.textContent = `${line.label} · ${Number.isFinite(value) ? `${model.number.format(value)} ${line.unit}` : "—"}`;
        return item;
    });
    if (condition) {
        const time = document.createElement("div");
        time.textContent = timestamp;
        items.unshift(time);
    }
    tooltip.replaceChildren(heading, ...items);
    const marker = model.x(selected) / model.width * 100;
    cursor.style.left = `${marker}%`;
    const markerPixels = state.plot.clientWidth * marker / 100;
    const popupWidth = tooltip.offsetWidth;
    const fitsOnRight = markerPixels + popupWidth + 6 <= state.plot.clientWidth;
    tooltip.style.left = `${fitsOnRight ? markerPixels + 6 : Math.max(0, markerPixels - popupWidth - 6)}px`;
}

function forecastChartElements() {
    const byId = id => document.getElementById(id);
    return {
        days:byId("forecastChartDays"), previous:byId("forecastChartPrevious"), next:byId("forecastChartNext"),
        today:byId("forecastChartToday"), now:byId("forecastChartNow"),
        air:{plot:byId("airChartPlot"), legend:byId("airChartLegend"), title:"chartAtmospheric"},
        rain:{plot:byId("rainChartPlot"), legend:byId("rainChartLegend"), title:"chartRain"},
        sea:{plot:byId("seaChartPlot"), legend:byId("seaChartLegend"), title:"chartMarine"}
    };
}

function updateDashboardCharts(data) {
    if (dashboardChartData?.beach.id !== data.beach.id) {
        dashboardChartStart = null;
        setDashboardChartSelection(null);
    }
    dashboardChartData = data;
    renderDashboardCharts();
}

function updateDashboardChartClock() {
    if (dashboardChartMinute !== Math.floor(Date.now() / 60000)) renderDashboardCharts();
}

function renderDashboardCharts() {
    const controls = forecastChartElements();
    if (!controls.days) return;
    const seaHeading = document.getElementById("seaChartHeading");
    const marineScope = dashboardChartData?.marineScope;
    if (seaHeading) {
        seaHeading.textContent = translate(controls.sea.title);
        const card = seaHeading.closest("details");
        if (card) card.hidden = marineScope === "unverified";
    }
    const now = Date.now(), days = Number(controls.days.value);
    dashboardChartMinute = Math.floor(now / 60000);
    const groups = buildForecastChartSeries(dashboardChartData);
    const range = forecastChartWindow(groups, days, dashboardChartStart, now);
    const start = forecastDayInstant(range.start), end = forecastDayInstant(range.end);
    const dateFormat = new Intl.DateTimeFormat(appState.settings.language, {timeZone:environmentContext.timeZone(), day:"numeric", month:"short"});
    const nowFormat = new Intl.DateTimeFormat(appState.settings.language, {
        timeZone:environmentContext.timeZone(), day:"numeric", month:"short", hour:"2-digit", minute:"2-digit", hourCycle:"h23"
    });
    const showSingleDate = days === 1 && range.start !== forecastCivilDay(now);
    controls.now.textContent = showSingleDate
        ? dateFormat.format(start)
        : `${translate("chartNow")} · ${nowFormat.format(now)}`;
    const bottomDate = document.getElementById("forecastChartNowBottom");
    if (bottomDate) bottomDate.textContent = controls.now.textContent;
    controls.previous.disabled = !range.canPrevious;
    controls.next.disabled = !range.canNext;
    for (const node of [controls.days, controls.previous, controls.today, controls.next]) {
        const bottom = document.getElementById(node.id + "Bottom");
        if (bottom) { bottom.disabled = node.disabled; if (node === controls.days) bottom.value = node.value; }
    }
    const rainCard = controls.rain.plot.closest("details");
    const rainKey = `${start}:${end}`;
    // Reevaluate arriving data until the user chooses the disclosure state for this window.
    if (rainCard.dataset.window !== rainKey || rainCard.dataset.manual !== rainKey) {
        const chance = groups[1][0].samples.filter(p => p.time >= start && p.time < end);
        const amount = groups[1][1].samples.filter(p => p.time >= start && p.time < end);
        const expected = Math.round((end-start)/3600000);
        const dry = chance.length >= expected && chance.every(p => Number.isFinite(p.value) && p.value < 5)
            && !amount.some(p => Number.isFinite(p.value) && p.value > 0);
        rainCard.open = !dry;
        rainCard.dataset.window = rainKey;
    }
    const conditions = getForecastChartConditions(dashboardChartData?.weather, start, end);
    const frame = {start, end, range, now, dateFormat, timeFormat:nowFormat};
    renderForecastChart(controls.air, groups[0], frame, conditions);
    renderForecastChart(controls.rain, groups[1], frame);
    renderForecastChart(controls.sea, groups[2], frame);
}

function getForecastChartConditions(weather, start, end) {
    const icons = {
        clear:"☀", "mainly-clear":"☀", "partly-cloudy":"⛅", cloud:"☁",
        fog:"≋", rain:"☂", snow:"❄", storm:"ϟ"
    };
    return new Map((weather?.hourly?.time ?? []).flatMap((civil, i) => {
        const time = forecastSampleTime(civil, weather.utcOffsetSeconds ?? 0);
        if (!(time >= start && time < end)) return [];
        const condition = weatherState.condition(weather.hourly.weather_code?.[i]);
        if (!condition.translationKey) return [];
        const night = end - start <= 2 * FORECAST_DAY_MS && weather.hourly.is_day?.[i] === 0;
        const icon = night && ["clear", "mainly-clear"].includes(condition.icon) ? "clear-night"
            : night && condition.icon === "partly-cloudy" ? "☁" : icons[condition.icon];
        const wind = weather.hourly.wind_direction_10m?.[i];
        const windBearing = Number.isFinite(wind) && wind >= 0 && wind <= 360 ? wind % 360 : null;
        return [[time, {icon, label:translate(condition.translationKey), windBearing}]];
    }));
}

function getForecastTimeTicks(range, x, plotWidth, diagonal) {
    const hours = (range.end - range.start) * 24;
    const minimumGap = diagonal ? 25 : 39;
    // Intervals longer than a day still rotate through different local times.
    const interval = [3, 6, 9, 12, 18, 30, 36, 54].find(step => step * plotWidth / hours >= minimumGap) ?? 54;
    const ticks = [];
    for (let elapsed = 0; elapsed < hours; elapsed += interval) {
        const hour = elapsed % 24;
        const position = x(forecastDayInstant(range.start + Math.floor(elapsed / 24), hour));
        if (ticks.length && position - ticks.at(-1).position < minimumGap) continue;
        ticks.push({position, label:`${String(hour).padStart(2, "0")}:00`});
    }
    return ticks;
}

function renderForecastChart({plot, legend, title}, series, frame, conditions = new Map()) {
    const {start, end, range, now, dateFormat, timeFormat} = frame;
    const state = forecastChartStates.get(plot);
    if (!state) return;
    const visible = series.map(line => ({
        ...line, samples:line.samples.filter(point => point.time >= start && point.time <= end)
    }));
    for (const line of visible) {
        if (!state.labels.has(line.id)) {
            const label = document.createElement("label");
            const checkbox = document.createElement("input");
            const name = document.createElement("span");
            checkbox.type = "checkbox";
            checkbox.checked = true;
            checkbox.dataset.series = line.id;
            name.style.setProperty("--series-color", line.color);
            name.style.setProperty("--series-style", line.dash ? "dashed" : "solid");
            if (line.bars) name.className = "forecast-legend-bars";
            label.append(checkbox, name);
            legend.append(label);
            state.labels.set(line.id, name);
        }
        state.labels.get(line.id).textContent = `${line.label} (${line.unit})`;
    }
    const valuesFor = axis => visible.filter(line => line.axis === axis)
        .flatMap(line => line.samples.map(point => point.value).filter(Number.isFinite));
    const leftValues = valuesFor(0), rightValues = valuesFor(1);
    if (!leftValues.length && !rightValues.length && !conditions.size) {
        state.surface.textContent = translate("chartNoData");
        state.model = null;
        showForecastChartSample(state);
        return;
    }

    const width = Math.max(220, plot.clientWidth);
    const singleDay = range.end - range.start === 1;
    const diagonalTimeLabels = !singleDay && width < 500;
    const forecastConditions = Array.from(conditions.values());
    const hasWindArrows = forecastConditions.some(({windBearing}) => Number.isFinite(windBearing));
    const iconBand = !forecastConditions.length ? 0 : hasWindArrows ? 44 : 28;
    const left = 42, right = width - 42, top = 16 + iconBand, bottom = top + 153;
    const height = bottom + (singleDay ? 23 : diagonalTimeLabels ? 52 : 36);
    const x = time => left + (time - start) / (end - start) * (right - left);
    const axisScale = (values, axis) => {
        const domain = visible.find(line => line.axis === axis && line.domain)?.domain;
        const bars = visible.some(line => line.axis === axis && line.bars);
        if (!values.length && !domain) return null;
        const min = Math.min(...values), max = Math.max(...values);
        const step = Math.max(1, Math.ceil((max - min) / 4));
        const floor = domain?.[0] ?? (bars ? 0 : Math.floor(min / step) * step);
        const ceiling = domain?.[1] ?? (bars ? Math.max(.4, Math.ceil(max * 2.5) * .4)
            : Math.max(floor + step, Math.ceil(max / step) * step));
        return {floor, ceiling, y:value => bottom - (value - floor) / (ceiling - floor) * (bottom - top)};
    };
    const axes = [leftValues, rightValues].map(axisScale);
    const number = new Intl.NumberFormat(appState.settings.language, {maximumFractionDigits:1});
    const tickPositions = Array.from({length:5}, (_, i) => bottom - (bottom - top) * i / 4);
    const grid = tickPositions.map(y =>
        `<line x1="${left}" y1="${y}" x2="${right}" y2="${y}" class="forecast-grid"/>`).join("");
    const axisEdges = [left, right];
    const axisLines = axes.map((axis, i) => axis
        ? `<line x1="${axisEdges[i]}" y1="${top}" x2="${axisEdges[i]}" y2="${bottom}" class="forecast-axis"/>`
        : "").join("");
    const axisLabels = axes.map((axis, i) => {
        if (!axis) return "";
        const side = i === 0 ? "left" : "right";
        const labelX = (axisEdges[i] + (i === 0 ? -5 : 5)) / width * 100;
        const label = (className, text, y) => `<span class="forecast-y-label ${className}" data-axis="${side}"
            style="left:${labelX}%;top:${y / height * 100}%">${text}</span>`;
        const unit = visible.find(line => line.axis === i).unit;
        return label("forecast-y-unit", unit, top - 10) + tickPositions.map((y, tick) =>
            label("forecast-y-tick", number.format(axis.floor + (axis.ceiling - axis.floor) * tick / 4), y)).join("");
    }).join("");
    const days = range.end - range.start;
    const dayStride = Math.max(1, Math.ceil(33 * days / (right - left)));
    const dates = singleDay
        ? [0, 6, 12, 18].map(hour => {
            const time = forecastDayInstant(range.start, hour);
            return `<text class="forecast-x-tick" x="${x(time)}" y="${bottom + 15}" text-anchor="${hour ? "middle" : "start"}">${String(hour).padStart(2, "0")}:00</text>`;
        }).join("")
        : Array.from({length: days}, (_, i) => {
            const midnight = x(forecastDayInstant(range.start + i));
            const noon = x(forecastDayInstant(range.start + i, 12));
            const date = dateFormat.format(forecastDayInstant(range.start + i));
            return `<line x1="${midnight}" y1="${top}" x2="${midnight}" y2="${bottom}" class="forecast-grid"/>
                ${i % dayStride === 0 ? `<text class="forecast-x-tick" x="${noon}" y="${bottom + 15}" text-anchor="middle">${date}</text>` : ""}`;
        }).join("");
    const timeLabels = singleDay ? "" : getForecastTimeTicks(range, x, right - left, diagonalTimeLabels)
        .map(({position, label}) => {
            const textY = bottom + 29;
            const textX = diagonalTimeLabels ? position + 3 : position;
            const rotation = diagonalTimeLabels ? ` transform="rotate(-45 ${textX} ${textY})"` : "";
            return `<line x1="${position}" y1="${bottom}" x2="${position}" y2="${bottom + 4}" class="forecast-axis"/>
                <text class="forecast-x-tick forecast-time-tick" x="${textX}" y="${textY}" text-anchor="${diagonalTimeLabels ? "end" : "middle"}"${rotation}>${label}</text>`;
        }).join("");
    const readings = new Map();
    const lines = visible.filter(line => !state.hidden.has(line.id));
    const paths = [...lines].sort((a, b) => Number(Boolean(b.bars)) - Number(Boolean(a.bars))).map(line => {
        const axis = axes[line.axis];
        if (!axis) return "";
        const barWidth = Math.min(20, Math.max(1, (right - left) * 2880000 / (end - start)));
        let last = null;
        const points = line.samples.flatMap(point => {
            if (!Number.isFinite(point.value)) { last = null; return []; }
            if (!readings.has(point.time)) readings.set(point.time, new Map());
            readings.get(point.time).set(line.id, point.value);
            if (line.bars) {
                const end = x(point.time), start = Math.max(left, end - barWidth);
                return point.value > 0 && end > start ? [`<rect x="${start}" y="${axis.y(point.value)}"
                    width="${end - start}" height="${bottom - axis.y(point.value)}"/>`] : [];
            }
            const draw = last !== null && point.time - last <= 5400000;
            last = point.time;
            return [`${draw ? "L" : "M"} ${x(point.time).toFixed(1)} ${axis.y(point.value).toFixed(1)}`];
        }).join(" ");
        if (line.bars) return `<g data-series="${line.id}" fill="${line.color}" opacity=".72">${points}</g>`;
        return `<path data-series="${line.id}" d="${points}" fill="none" stroke="${line.color}" stroke-width="2"
            stroke-dasharray="${line.dash}" stroke-linecap="round" stroke-linejoin="round"/>`;
    }).join("");
    const nowLine = now >= start && now < end ? `<line x1="${x(now)}" y1="${top - 5}" x2="${x(now)}" y2="${bottom}"
        class="forecast-now-line"/><text x="${Math.min(right - 25, x(now) + 4)}" y="${top - 4}">${translate("chartNow")}</text>` : "";
    let lastIconX = -Infinity;
    const weatherStrip = Array.from(conditions, ([time, {icon, label, windBearing}]) => {
        const position = x(time);
        if (!icon || position - lastIconX < 43) return "";
        lastIconX = position;
        const arrow = Number.isFinite(windBearing) ? `
            <path class="forecast-wind-arrow" d="M 0 -3.5 L 2.35 2.8 L 0 .2 L -2.35 2.8 Z"
                transform="translate(${position} 34) rotate(${windBearing}) scale(1.4)"
                role="img" aria-label="${translate("windLabel")} ${translate("directionFrom").toLocaleLowerCase()} ${getCompassDirection(windBearing)} ${Math.round(windBearing) % 360}°"/>` : "";
        const title = `<title>${timeFormat.format(time)} · ${label}</title>`;
        const weatherIcon = icon === "clear-night"
            ? `<g class="forecast-weather-icon forecast-clear-night-icon" transform="translate(${position} 3.5)">${title}
                <path d="M -5 5 L -3.2 11.2 L 2 13 L -3.2 14.8 L -5 21 L -6.8 14.8 L -12 13 L -6.8 11.2 Z"/>
                <path d="M 7 11 L 8.3 14.7 L 12 16 L 8.3 17.3 L 7 21 L 5.7 17.3 L 2 16 L 5.7 14.7 Z"/>
                <path d="M 5 3 L 6 5.5 L 8.5 6.5 L 6 7.5 L 5 10 L 4 7.5 L 1.5 6.5 L 4 5.5 Z"/>
            </g>`
            : `<text class="forecast-weather-icon" x="${position}" y="24" text-anchor="middle">${icon}${title}</text>`;
        return weatherIcon + arrow;
    }).join("");
    const nightBands = (dashboardChartData?.weather?.hourly?.time ?? []).map((civil, i) => {
        const weather = dashboardChartData.weather;
        const time = forecastSampleTime(civil, weather.utcOffsetSeconds ?? 0);
        if (weather.hourly.is_day?.[i] !== 0 || time >= end || time + 3600000 <= start) return "";
        const a = x(Math.max(start,time)), b = x(Math.min(end,time+3600000));
        return `<rect class="forecast-night" x="${a}" y="${top}" width="${b-a}" height="${bottom-top}" fill="#b7c9e8" opacity=".09"/>`;
    }).join("");
    state.surface.innerHTML = `<svg width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" role="img" aria-label="${translate(title)}">
        ${nightBands}${weatherStrip}${grid}${dates}${timeLabels}${paths}${nowLine}${axisLines}</svg>
        <div class="forecast-y-labels" aria-hidden="true">${axisLabels}</div>`;
    const times = Array.from(readings.keys()).sort((a, b) => a - b);
    state.model = {readings, lines, times, width, height, left, right, top, bottom, start, end, x, timeFormat, number, conditions};
    plot.style.setProperty("--forecast-plot-top", `${top / height * 100}%`);
    plot.style.setProperty("--forecast-plot-bottom", `${bottom / height * 100}%`);
    showForecastChartSample(state);
}
