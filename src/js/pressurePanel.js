function pressureText(en, pt) { return appState.settings.language === "pt" ? pt : en; }

function initializePressurePanel() {
    const card = document.getElementById("pressureCard");
    if (!card) return;
    const histogram = document.getElementById("pressureHistogram");
    const dismiss = () => {
        const tooltip = histogram.querySelector(".pressure-tooltip:not([hidden])");
        if (tooltip) tooltip.hidden = true;
    };
    document.addEventListener("click", event => {
        if (!histogram.contains(event.target.closest(".pressure-bar-row"))) dismiss();
    });
    card.addEventListener("keydown", event => { if (event.key === "Escape") dismiss(); });
    card.addEventListener("toggle", () => { if (!card.open) dismiss(); });
}

function updateDashboardPressure(weather) {
    const card = document.getElementById("pressureCard");
    if (!card) return; // Isolated sky preview does not include this panel.
    const settings = appState.settings, unit = getBarometricPressureUnit(settings.pressureUnit);
    const model = pressureTimeline(weather), category = pressureCategory(model.value);
    const unavailable = pressureText("Unavailable", "Indisponível");
    const categories = pressureText(["Very low", "Low", "Normal", "High", "Very high"], ["Muito baixa", "Baixa", "Normal", "Alta", "Muito alta"]);
    document.getElementById("dashboardPressure").textContent = Number.isFinite(model.value) ? `${pressureNumber(model.value, settings)} ${unit}` : "--";
    const needle = document.getElementById("pressureNeedle");
    needle.hidden = category === null;
    needle.style.display = category === null ? "none" : "";
    needle.setAttribute("transform", `rotate(${category === null ? 0 : (category - 2) * 45} 50 50)`);
    document.getElementById("pressureGaugeMissing").style.display = category === null ? "" : "none";
    document.getElementById("pressureGauge").setAttribute("aria-label", `${translate("barometricPressure")}: ${category === null ? unavailable : categories[category]}`);
    const trend = document.getElementById("dashboardPressureTrend"), delta = model.bars[3].delta;
    trend.hidden = false;
    trend.textContent = pressureTendency(delta) ?? "--";
    trend.setAttribute("aria-label", Number.isFinite(delta) ? `${translate("pressureTrendLabel")}: ${pressureNumber(delta, settings, true, true)} ${unit} / 3 h` : unavailable);
    const date = time => Number.isFinite(time) ? new Intl.DateTimeFormat(settings.language, {timeZone:"Europe/Lisbon", month:"short", day:"numeric", hour:"2-digit", minute:"2-digit", timeZoneName:"short"}).format(time) : "--";
    document.getElementById("pressureReference").textContent = `${pressureText("Model reference", "Referência do modelo")}: ${date(model.reference)}`;
    const histogram = document.getElementById("pressureHistogram");
    histogram.replaceChildren();
    const boundary = i => {
        const node = document.createElement("div");
        node.className = `pressure-boundary${i === 4 ? " pressure-now" : ""}`;
        const label = document.createElement("span");
        label.textContent = i === 4 ? translate("chartNow") : `${i < 4 ? "−" : "+"}${Math.abs(i - 4) * 3}h`;
        node.append(label);
        histogram.append(node);
    };
    model.bars.forEach((bar, i) => {
        boundary(i);
        const button = document.createElement("button");
        button.type = "button";
        button.className = `pressure-bar-row${i >= 4 ? " pressure-forecast" : ""}`;
        const valid = Number.isFinite(bar.delta), overflow = valid && Math.abs(bar.delta) > 8;
        const change = valid ? `${pressureNumber(bar.delta, settings, true, true)} ${unit}` : unavailable;
        const description = `${date(bar.start)} – ${date(bar.end)} · ${i >= 4 ? pressureText("Forecast", "Previsão") : pressureText("Past model", "Modelo passado")} · ${change}`;
        button.setAttribute("aria-label", description);
        const track = document.createElement("span"); track.className = "pressure-bar-track";
        const fill = document.createElement("span"); fill.className = "pressure-bar-fill";
        const width = valid ? Math.min(8, Math.abs(bar.delta)) / 8 * 50 : 0;
        fill.style.width = `${width}%`;
        fill.style.left = `${valid && bar.delta < 0 ? 50 - width : 50}%`;
        if (!valid || Math.abs(bar.delta) < .1) {
            fill.classList.add("pressure-tiny");
            fill.textContent = valid ? "•" : "×";
        }
        track.append(fill);
        const label = document.createElement("span"); label.className = "pressure-inline";
        label.textContent = valid ? `${overflow ? (bar.delta < 0 ? "◀ " : "▶ ") : ""}${pressureNumber(bar.delta, settings, true)}` : "--";
        if (overflow) { const mark = document.createElement("span"); mark.className = "pressure-overflow"; mark.style.left = bar.delta < 0 ? "0" : "calc(100% - 1em)"; mark.textContent = bar.delta < 0 ? "◀" : "▶"; track.append(mark); }
        const tooltip = document.createElement("span");
        tooltip.className = "pressure-tooltip";
        tooltip.setAttribute("aria-hidden", "true");
        tooltip.textContent = change;
        tooltip.hidden = true;
        tooltip.style.setProperty("--pressure-tooltip-x", `${50 + (bar.delta < 0 ? -width : width)}%`);
        track.append(tooltip);
        button.append(track, label);
        const reveal = () => {
            const previous = histogram.querySelector(".pressure-tooltip:not([hidden])");
            if (previous && previous !== tooltip) previous.hidden = true;
            tooltip.hidden = false;
        };
        button.addEventListener("click", reveal);
        button.addEventListener("focus", reveal);
        button.addEventListener("mouseenter", reveal);
        histogram.append(button);
    });
    boundary(8);
    document.getElementById("pressureScale").textContent = `Δ ${unit} / 3 h · ±${pressureNumber(8, settings, true).replace(/^\+/, "")} ${unit}`;
}
