const MOON_READINGS = [
    ["phase", "Phase", "Fase", true],
    ["illumination", "Illumination", "Iluminação", true],
    ["age", "Lunar age", "Idade lunar"],
    ["altitude", "Altitude", "Altitude", true],
    ["azimuth", "Azimuth", "Azimute", true],
    ["upcoming", "Upcoming phases", "Próximas fases", true],
    ["constellation", "Constellation", "Constelação"],
    ["declination", "Declination", "Declinação"],
    ["distance", "Distance from Earth", "Distância à Terra", true],
    ["orbit", "Orbital distance gauge", "Indicador da distância orbital"],
    ["apsis", "Next perigee or apogee", "Próximo perigeu ou apogeu"]
];

const ZODIAC_CONSTELLATION_SYMBOLS = {
    Ari:"♈︎", Tau:"♉︎", Gem:"♊︎", Cnc:"♋︎", Leo:"♌︎", Vir:"♍︎", Lib:"♎︎",
    Sco:"♏︎", Oph:"⛎︎", Sgr:"♐︎", Cap:"♑︎", Aqr:"♒︎", Psc:"♓︎"
};

const PORTUGUESE_CONSTELLATIONS = {
    And:"Andrómeda", Ant:"Máquina Pneumática", Aps:"Ave-do-Paraíso", Aqr:"Aquário", Aql:"Águia", Ara:"Altar",
    Ari:"Carneiro", Aur:"Cocheiro", Boo:"Boieiro", Cae:"Buril", Cam:"Girafa", Cnc:"Caranguejo", CVn:"Cães de Caça",
    CMa:"Cão Maior", CMi:"Cão Menor", Cap:"Capricórnio", Car:"Quilha", Cas:"Cassiopeia", Cen:"Centauro",
    Cep:"Cefeu", Cet:"Baleia", Cha:"Camaleão", Cir:"Compasso", Col:"Pomba", Com:"Cabeleira de Berenice",
    CrA:"Coroa Austral", CrB:"Coroa Boreal", Crv:"Corvo", Crt:"Taça", Cru:"Cruzeiro do Sul", Cyg:"Cisne",
    Del:"Delfim", Dor:"Dourado", Dra:"Dragão", Equ:"Cavalo Menor", Eri:"Erídano", For:"Fornalha", Gem:"Gémeos",
    Gru:"Grou", Her:"Hércules", Hor:"Relógio", Hya:"Hidra", Hyi:"Hidra Macho", Ind:"Índio", Lac:"Lagartixa",
    Leo:"Leão", LMi:"Leão Menor", Lep:"Lebre", Lib:"Balança", Lup:"Lobo", Lyn:"Lince", Lyr:"Lira",
    Men:"Mesa", Mic:"Microscópio", Mon:"Unicórnio", Mus:"Mosca", Nor:"Esquadro", Oct:"Oitante", Oph:"Ofiúco",
    Ori:"Oríon", Pav:"Pavão", Peg:"Pégaso", Per:"Perseu", Phe:"Fénix", Pic:"Cavalete", Psc:"Peixes",
    PsA:"Peixe Austral", Pup:"Popa", Pyx:"Bússola", Ret:"Retículo", Sge:"Flecha", Sgr:"Sagitário",
    Sco:"Escorpião", Scl:"Escultor", Sct:"Escudo", Ser:"Serpente", Sex:"Sextante", Tau:"Touro",
    Tel:"Telescópio", Tri:"Triângulo", TrA:"Triângulo Austral", Tuc:"Tucano", UMa:"Ursa Maior",
    UMi:"Ursa Menor", Vel:"Vela", Vir:"Virgem", Vol:"Peixe-Voador", Vul:"Raposa"
};

let moonPopoverController;

function moonReadingFields() {
    const saved = appState.settings.moonPopoverReadings;
    return new Set(MOON_READINGS.filter(([field, , , enabled]) =>
        Array.isArray(saved) ? saved.includes(field) : enabled).map(([field]) => field));
}

function renderMoonPopoverReadings(content, details, fields, portuguese) {
    const locale = portuguese ? "pt-PT" : "en-GB";
    const text = (en, pt) => portuguese ? pt : en;
    const number = (value, digits, sign = false) => Number.isFinite(value)
        ? new Intl.NumberFormat(locale, {minimumFractionDigits:digits, maximumFractionDigits:digits,
            signDisplay:sign ? "exceptZero" : "auto"}).format(Number(value.toFixed(digits)))
        : "—";
    const direction = (motion, distance = false) => {
        const indicator = document.createElement("span");
        indicator.textContent = motion > 0 ? (distance ? "→" : "↑") : motion < 0 ? (distance ? "←" : "↓") : "·";
        indicator.setAttribute("role", "img");
        indicator.setAttribute("aria-label", motion > 0
            ? (distance ? text("Moving away", "A afastar-se") : text("Rising", "A subir"))
            : motion < 0 ? (distance ? text("Moving closer", "A aproximar-se") : text("Falling", "A descer"))
                : text("Nearly stationary", "Quase estacionária"));
        return indicator;
    };
    const countdown = time => {
        const minutes = Math.floor((time - details.instantMs) / 60000);
        const hours = Math.floor(minutes / 60), days = Math.floor(hours / 24);
        if (days) return `${days}d ${hours % 24}h`;
        if (hours) return `${hours}h ${minutes % 60}m`;
        return minutes ? `${minutes}m` : "<1m";
    };
    const eventDate = time => {
        const year = environmentContext.clock(time).civilTime.slice(0, 4);
        const sameYear = year === environmentContext.clock(details.instantMs).civilTime.slice(0, 4);
        return new Intl.DateTimeFormat(locale, {timeZone:"Europe/Lisbon", day:"numeric", month:"short",
            ...(sameYear ? {} : {year:"numeric"}), hour:"2-digit", minute:"2-digit", hourCycle:"h23"}).format(time);
    };
    const phaseName = phase => {
        const names = ["Lua nova", "Crescente", "Quarto crescente", "Gibosa crescente",
            "Lua cheia", "Gibosa minguante", "Quarto minguante", "Minguante"];
        return Number.isFinite(phase) ? (portuguese ? names[Math.round(phase * 8) % 8] : getMoonPhaseName(phase)) : "—";
    };
    const angle = (value, signed = false, digits = 1) => Number.isFinite(value)
        ? `${number(value, digits, signed)}°` : "—";
    const row = (label, ...values) => {
        const element = document.createElement("div");
        element.className = "moon-reading";
        const title = document.createElement("dt");
        const value = document.createElement("dd");
        title.textContent = label;
        value.append(...values);
        element.append(title, value);
        return element;
    };
    const list = document.createElement("dl");
    for (const [field, en, pt] of MOON_READINGS) {
        if (!fields.has(field)) continue;
        const label = text(en, pt);
        switch (field) {
            case "phase": {
                if (!Number.isFinite(details.phase)) { list.append(row(label, "—")); break; }
                const image = document.createElement("img");
                image.src = getMoonPhaseImageUrl(details.phase);
                image.alt = "";
                image.width = image.height = 34;
                list.append(row(label, image, phaseName(details.phase)));
                break;
            }
            case "illumination":
                list.append(row(label, Number.isFinite(details.illumination)
                    ? new Intl.NumberFormat(locale, {style:"percent", maximumFractionDigits:0}).format(details.illumination) : "—"));
                break;
            case "age":
                list.append(row(label, Number.isFinite(details.lastNew)
                    ? `${number((details.instantMs - details.lastNew) / MOON_DAY_MS, 1)} ${text("days", "dias")}` : "—"));
                break;
            case "altitude":
                list.append(row(label, angle(details.altitude, true), ...(Number.isFinite(details.altitude)
                    ? [direction(details.altitudeMotion)] : [])));
                break;
            case "azimuth": {
                const azimuth = Math.round(details.azimuth) % 360;
                const compass = Number.isFinite(details.azimuth) ? getCompassDirection(details.azimuth) : "";
                list.append(row(label, `${angle(azimuth, false, 0)} ${portuguese ? compass.replaceAll("W", "O") : compass}`.trim()));
                break;
            }
            case "upcoming": {
                const events = [[0, details.nextNew], [.5, details.nextFull]]
                    .sort((a, b) => (a[1] ?? Infinity) - (b[1] ?? Infinity));
                const upcoming = document.createElement("div");
                for (const [phase, time] of events) {
                    const event = document.createElement("div");
                    event.className = "moon-phase-event";
                    const icon = document.createElement("img");
                    icon.src = getMoonPhaseImageUrl(phase);
                    icon.alt = "";
                    icon.width = icon.height = 20;
                    const description = document.createElement("span");
                    description.textContent = Number.isFinite(time)
                        ? `${phaseName(phase)} · ${eventDate(time)} · ${countdown(time)}` : `${phaseName(phase)} · —`;
                    event.append(icon, description);
                    upcoming.append(event);
                }
                list.append(row(label, upcoming));
                break;
            }
            case "constellation": {
                const constellation = details.constellation;
                const name = (portuguese && PORTUGUESE_CONSTELLATIONS[constellation?.symbol]) ||
                    constellation?.name || "—";
                const glyph = ZODIAC_CONSTELLATION_SYMBOLS[constellation?.symbol];
                if (!glyph) { list.append(row(label, name)); break; }
                const value = document.createElement("span");
                value.className = "moon-constellation";
                const symbol = document.createElement("span");
                symbol.setAttribute("aria-hidden", "true");
                symbol.textContent = glyph;
                value.append(name, symbol);
                list.append(row(label, value));
                break;
            }
            case "declination":
                list.append(row(label, angle(details.declination, true)));
                break;
            case "distance":
                list.append(row(label, Number.isFinite(details.distance) ? `${number(details.distance, 0)} km` : "—"));
                break;
            case "orbit": {
                if (!Number.isFinite(details.orbitFraction)) { list.append(row(label, "—")); break; }
                const gauge = document.createElement("div");
                gauge.className = "moon-orbit-gauge";
                const track = document.createElement("div");
                track.className = "moon-orbit-track";
                track.setAttribute("role", "meter");
                track.setAttribute("aria-label", label);
                track.setAttribute("aria-valuemin", "0");
                track.setAttribute("aria-valuemax", "100");
                const percent = Math.round(details.orbitFraction * 100);
                track.setAttribute("aria-valuenow", percent);
                track.setAttribute("aria-valuetext", `${percent}% · ${text("Perigee to apogee", "Do perigeu ao apogeu")}`);
                const marker = document.createElement("span");
                marker.className = "moon-orbit-marker";
                marker.style.left = `${details.orbitFraction * 100}%`;
                marker.setAttribute("aria-hidden", "true");
                for (let i = 0; i < 5; i++) {
                    const tick = document.createElement("span");
                    tick.style.left = `${i * 25}%`;
                    tick.className = "moon-orbit-tick";
                    track.append(tick);
                }
                track.append(marker);
                const labels = document.createElement("div");
                labels.className = "moon-orbit-labels";
                labels.append(text("Perigee", "Perigeu"), direction(details.distanceMotion, true), text("Apogee", "Apogeu"));
                gauge.append(track, labels);
                list.append(row(label, gauge));
                break;
            }
            case "apsis": {
                const apsis = details.apsis;
                const name = apsis?.kind === 0 ? text("Perigee", "Perigeu") : text("Apogee", "Apogeu");
                list.append(row(label, apsis ? `${name} · ${countdown(apsis.time.date.getTime())}` : "—"));
                break;
            }
        }
    }
    content.replaceChildren(list);
}

function initializeMoonPopover() {
    const trigger = document.getElementById("moonPopoverTrigger");
    const panel = document.getElementById("moonPopover");
    const settings = document.getElementById("moonPopoverReadings");
    const sky = document.getElementById("celestialSky");
    const graphic = document.getElementById("celestialGraphic");
    if (!trigger || !panel || !settings || !sky || !graphic) return;

    const close = panel.querySelector("button");
    const content = panel.querySelector(".moon-popover-content");
    const choices = new Map();
    for (const [field] of MOON_READINGS) {
        const label = document.createElement("label");
        const input = document.createElement("input");
        input.type = "checkbox";
        input.value = field;
        const caption = document.createElement("span");
        label.append(input, caption);
        settings.append(label);
        choices.set(field, {input, caption});
    }

    let fields = moonReadingFields();
    let snapshot = null;
    let mode = null;
    let hoverDelay = 0;
    let lastReading;
    let frame = 0;
    const clearHover = () => clearTimeout(hoverDelay);
    const dismiss = (restoreFocus = false) => {
        clearHover();
        if (restoreFocus && !trigger.hidden) trigger.focus({preventScroll:true});
        mode = null;
        panel.hidden = true;
        trigger.setAttribute("aria-expanded", "false");
    };
    const positionPanel = () => {
        const rect = trigger.getBoundingClientRect();
        const viewport = window.visualViewport;
        const left = viewport?.offsetLeft ?? 0, top = viewport?.offsetTop ?? 0;
        const right = left + (viewport?.width ?? window.innerWidth);
        const bottom = top + (viewport?.height ?? window.innerHeight);
        const inset = 12;
        panel.style.maxWidth = `${Math.max(1, right - left - 2 * inset)}px`;
        panel.style.maxHeight = `${Math.max(1, bottom - top - 2 * inset)}px`;
        const width = panel.offsetWidth, height = panel.offsetHeight;
        const x = Math.max(left + inset, Math.min(rect.left + rect.width / 2 - width / 2, right - width - inset));
        const preferredY = rect.bottom + 5 + height <= bottom - inset ? rect.bottom + 5 : rect.top - height - 5;
        const y = Math.max(top + inset, Math.min(preferredY, bottom - height - inset));
        panel.style.left = `${x}px`;
        panel.style.top = `${y}px`;
    };
    const render = () => {
        const {moon, observer} = snapshot;
        const key = `${moon.instantMs}:${observer.latitude}:${observer.longitude}:${appState.settings.language}:${[...fields].join(",")}`;
        if (key !== lastReading) {
            renderMoonPopoverReadings(content, getMoonDetails(moon, observer, fields), fields, appState.settings.language === "pt");
            lastReading = key;
        }
        positionPanel();
    };
    const place = () => {
        const rect = sky.getBoundingClientRect();
        trigger.hidden = !snapshot || !fields.size || !rect.width || !rect.height;
        if (trigger.hidden) { if (mode) dismiss(); return; }
        const imageRect = graphic.querySelector(".moon-position image")?.getBoundingClientRect();
        const visible = Boolean(imageRect?.width && imageRect.height);
        trigger.classList.toggle("moon-popover-fallback", !visible);
        const x = visible ? imageRect.left + imageRect.width / 2 - rect.left : rect.width - 22;
        const y = visible ? imageRect.top + imageRect.height / 2 - rect.top : rect.height - 22;
        trigger.style.left = `${Math.max(22, Math.min(rect.width - 22, x))}px`;
        trigger.style.top = `${Math.max(22, Math.min(rect.height - 22, y))}px`;
        if (mode) render();
    };
    const schedule = () => {
        if (!frame) frame = requestAnimationFrame(() => { frame = 0; place(); });
    };
    const show = requestedMode => {
        if (trigger.hidden || !snapshot) return;
        clearHover();
        mode = requestedMode;
        panel.hidden = false;
        trigger.setAttribute("aria-expanded", "true");
        render();
    };
    const leave = event => {
        if (event.pointerType !== "mouse" || mode !== "preview") return;
        clearHover();
        hoverDelay = setTimeout(() => {
            if (mode === "preview" && !panel.contains(document.activeElement)) dismiss();
        }, 200);
    };
    trigger.addEventListener("pointerenter", event => {
        if (event.pointerType === "mouse" && mode !== "pinned") show("preview");
    });
    trigger.addEventListener("pointerleave", leave);
    panel.addEventListener("pointerenter", clearHover);
    panel.addEventListener("pointerleave", leave);
    trigger.addEventListener("focus", () => { if (!mode) show("preview"); });
    trigger.addEventListener("blur", event => {
        if (mode === "preview" && !panel.contains(event.relatedTarget) && !panel.matches(":hover")) dismiss();
    });
    trigger.addEventListener("click", () => { if (mode === "pinned") dismiss(); else show("pinned"); });
    close.addEventListener("click", () => dismiss(true));
    document.addEventListener("pointerdown", event => {
        if (mode && !trigger.contains(event.target) && !panel.contains(event.target)) dismiss();
    });
    document.addEventListener("keydown", event => {
        if (mode && event.key === "Escape" && !event.defaultPrevented) {
            dismiss(trigger.contains(document.activeElement) || panel.contains(document.activeElement));
        }
    });
    document.addEventListener("scroll", event => {
        if (mode && !panel.contains(event.target)) schedule();
    }, {capture:true, passive:true});
    window.visualViewport?.addEventListener("resize", schedule);
    window.visualViewport?.addEventListener("scroll", schedule);
    new ResizeObserver(schedule).observe(sky);
    settings.addEventListener("change", event => {
        const field = event.target.value;
        if (!choices.has(field)) return;
        if (event.target.checked) fields.add(field);
        else fields.delete(field);
        appState.settings.moonPopoverReadings = [...fields];
        saveSettings();
        schedule();
    });

    moonPopoverController = {
        update(moon, observer) {
            snapshot = moon?.position && Number.isFinite(moon.instantMs) ? {moon, observer} : null;
            schedule();
        },
        translate() {
            const portuguese = appState.settings.language === "pt";
            document.getElementById("moonPopoverSettingsHeading").textContent = portuguese ? "Detalhes da Lua" : "Moon popover";
            document.getElementById("moonPopoverTitle").textContent = portuguese ? "Lua" : "Moon";
            trigger.setAttribute("aria-label", portuguese ? "Detalhes da Lua" : "Moon details");
            close.setAttribute("aria-label", portuguese ? "Fechar detalhes da Lua" : "Close Moon details");
            for (const [field, en, pt] of MOON_READINGS) {
                const {input, caption} = choices.get(field);
                input.checked = fields.has(field);
                caption.textContent = portuguese ? pt : en;
            }
            if (mode) render();
        }
    };
    moonPopoverController.translate();
}
