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

const SUN_READINGS = [
    ["constellation", "Constellation", "Constelação", true],
    ["zodiacSign", "Zodiac sign", "Signo do zodíaco", true],
    ["altitude", "Altitude", "Altitude", true],
    ["azimuth", "Azimuth", "Azimute", true],
    ["daylightRemaining", "Daylight remaining", "Luz do dia restante", true],
    ["daylight", "Total daylight today", "Duração da luz do dia"],
    ["daylightChange", "Daylight change since yesterday", "Variação da luz do dia desde ontem", true],
    ["maximumAltitude", "Maximum altitude today", "Altitude máxima de hoje"],
    ["season", "Next solstice or equinox", "Próximo solstício ou equinócio", true],
    ["declination", "Declination", "Declinação"],
    ["distance", "Distance from Earth", "Distância à Terra"],
    ["orbit", "Orbital distance gauge", "Indicador da distância orbital"],
    ["apsis", "Next perihelion or aphelion", "Próximo periélio ou afélio"]
];

const SOLAR_SEASON_NAMES = {
    mar_equinox:["Spring equinox", "Equinócio da primavera"],
    jun_solstice:["Summer solstice", "Solstício de verão"],
    sep_equinox:["Autumn equinox", "Equinócio de outono"],
    dec_solstice:["Winter solstice", "Solstício de inverno"]
};

const ZODIAC_CONSTELLATION_SYMBOLS = {
    Ari:"♈︎", Tau:"♉︎", Gem:"♊︎", Cnc:"♋︎", Leo:"♌︎", Vir:"♍︎", Lib:"♎︎",
    Sco:"♏︎", Oph:"⛎︎", Sgr:"♐︎", Cap:"♑︎", Aqr:"♒︎", Psc:"♓︎"
};

const TROPICAL_ZODIAC_SIGNS = [
    ["Ari", "Aries"], ["Tau", "Taurus"], ["Gem", "Gemini"], ["Cnc", "Cancer"],
    ["Leo", "Leo"], ["Vir", "Virgo"], ["Lib", "Libra"], ["Sco", "Scorpio"],
    ["Sgr", "Sagittarius"], ["Cap", "Capricorn"], ["Aqr", "Aquarius"], ["Psc", "Pisces"]
];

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

let celestialPopoverController;

function celestialReadingFields(body = "moon") {
    const saved = appState.settings[`${body}PopoverReadings`];
    return new Set((body === "sun" ? SUN_READINGS : MOON_READINGS).filter(([field, , , enabled]) =>
        Array.isArray(saved) ? saved.includes(field) : enabled).map(([field]) => field));
}

function renderCelestialPopoverReadings(content, details, fields, portuguese, body = "moon") {
    const solar = body === "sun";
    const locale = portuguese ? "pt-PT" : "en-GB";
    const text = (en, pt) => portuguese ? pt : en;
    const near = solar ? text("Perihelion", "Periélio") : text("Perigee", "Perigeu");
    const far = solar ? text("Aphelion", "Afélio") : text("Apogee", "Apogeu");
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
    const daylightDuration = duration => {
        if (!Number.isFinite(duration)) return "—";
        const minutes = Math.floor(duration / 60000);
        if (minutes === 0) return duration > 0 ? "<1 min" : "0 min";
        return minutes < 60 ? `${minutes} min` : `${Math.floor(minutes / 60)}h ${minutes % 60}m`;
    };
    const eventDate = time => {
        const year = environmentContext.clock(time).civilTime.slice(0, 4);
        const sameYear = year === environmentContext.clock(details.instantMs).civilTime.slice(0, 4);
        return new Intl.DateTimeFormat(locale, {timeZone:environmentContext.timeZone(), day:"numeric", month:"short",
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
        element.className = "celestial-reading";
        const title = document.createElement("dt");
        const value = document.createElement("dd");
        title.textContent = label;
        value.append(...values);
        element.append(title, value);
        return element;
    };
    const list = document.createElement("dl");
    for (const [field, en, pt] of (solar ? SUN_READINGS : MOON_READINGS)) {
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
            case "constellation":
            case "zodiacSign": {
                const sign = TROPICAL_ZODIAC_SIGNS[details.zodiacSign];
                const constellation = field === "constellation" ? details.constellation
                    : {symbol:sign?.[0], name:sign?.[1]};
                const name = (portuguese && PORTUGUESE_CONSTELLATIONS[constellation?.symbol]) ||
                    constellation?.name || "—";
                const glyph = ZODIAC_CONSTELLATION_SYMBOLS[constellation?.symbol];
                if (!glyph) { list.append(row(label, name)); break; }
                const value = document.createElement("span");
                value.className = "celestial-constellation";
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
            case "daylightRemaining":
                list.append(row(details.beforeSunrise ? text("Daylight ahead today", "Luz do dia prevista para hoje") : label,
                    daylightDuration(details.daylightRemaining)));
                break;
            case "daylight":
                list.append(row(label, daylightDuration(details.daylight)));
                break;
            case "daylightChange": {
                if (!Number.isFinite(details.daylightChange)) { list.append(row(label, "—")); break; }
                const seconds = Math.round(Math.abs(details.daylightChange) / 1000);
                const sign = !seconds ? "" : details.daylightChange < 0 ? "−" : "+";
                list.append(row(label, `${sign}${Math.floor(seconds / 60)}m ${String(seconds % 60).padStart(2, "0")}s`));
                break;
            }
            case "maximumAltitude":
                list.append(row(label, angle(details.maximumAltitude)));
                break;
            case "season": {
                const season = details.season;
                list.append(row(label, season ?
                    `${text(...SOLAR_SEASON_NAMES[season.type])} · ${eventDate(season.instantMs)} · ${countdown(season.instantMs)}` : "—"));
                break;
            }
            case "distance":
                list.append(row(label, Number.isFinite(details.distance) ? (solar
                    ? `${number(details.distance / 1000000, 1)} ${text("million km", "milhões de km")}`
                    : `${number(details.distance, 0)} km`) : "—"));
                break;
            case "orbit": {
                if (!Number.isFinite(details.orbitFraction)) { list.append(row(label, "—")); break; }
                const gauge = document.createElement("div");
                gauge.className = "celestial-orbit-gauge";
                const track = document.createElement("div");
                track.className = "celestial-orbit-track";
                track.setAttribute("role", "meter");
                track.setAttribute("aria-label", label);
                track.setAttribute("aria-valuemin", "0");
                track.setAttribute("aria-valuemax", "100");
                const percent = Math.round(details.orbitFraction * 100);
                track.setAttribute("aria-valuenow", percent);
                track.setAttribute("aria-valuetext", `${percent}% · ${near} → ${far}`);
                const marker = document.createElement("span");
                marker.className = "celestial-orbit-marker";
                marker.style.left = `${details.orbitFraction * 100}%`;
                marker.setAttribute("aria-hidden", "true");
                for (let i = 0; i < 5; i++) {
                    const tick = document.createElement("span");
                    tick.style.left = `${i * 25}%`;
                    tick.className = "celestial-orbit-tick";
                    track.append(tick);
                }
                track.append(marker);
                const labels = document.createElement("div");
                labels.className = "celestial-orbit-labels";
                labels.append(near, direction(details.distanceMotion, true), far);
                gauge.append(track, labels);
                list.append(row(label, gauge));
                break;
            }
            case "apsis": {
                const apsis = details.apsis;
                const name = apsis?.kind === 0 ? near : far;
                list.append(row(label, apsis ? `${name} · ${countdown(apsis.time.date.getTime())}` : "—"));
                break;
            }
        }
    }
    content.replaceChildren(list);
}

function initializeCelestialPopovers() {
    const panel = document.getElementById("celestialPopover");
    const sky = document.getElementById("celestialSky");
    const graphic = document.getElementById("celestialGraphic");
    if (!panel || !sky || !graphic) return;

    const close = panel.querySelector(".celestial-popover-close");
    const content = panel.querySelector(".celestial-popover-content");
    const picker = panel.querySelector(".celestial-popover-picker");
    const title = document.getElementById("celestialPopoverTitle");
    const bodies = {
        moon:{readings:MOON_READINGS, selector:".moon-position image", titles:["Moon", "Lua"], tooltipSetting:"skyMoonTooltips"},
        sun:{readings:SUN_READINGS, selector:".sun-position", titles:["Sun", "Sol"], tooltipSetting:"skySunTooltips"}
    };
    for (const [body, item] of Object.entries(bodies)) {
        item.trigger = document.getElementById(`${body}PopoverTrigger`);
        item.settings = document.getElementById(`${body}PopoverReadings`);
        item.choice = picker.querySelector(`[data-body="${body}"]`);
        if (!item.trigger || !item.settings || !item.choice) return;
        item.fields = celestialReadingFields(body);
        item.controls = new Map();
        for (const [field] of item.readings) {
            const label = document.createElement("label");
            const input = document.createElement("input");
            input.type = "checkbox";
            input.value = field;
            const caption = document.createElement("span");
            label.append(input, caption);
            item.settings.append(label);
            item.controls.set(field, {input, caption});
        }
    }
    initializePlanetReadingSettings();
    const planetSettings = document.getElementById("planetPopoverReadings");
    const planetControls = new Map();
    for (const [field] of PLANET_READINGS) {
        const label = document.createElement("label"), input = document.createElement("input"), caption = document.createElement("span");
        input.type = "checkbox"; input.value = field;
        label.append(input, caption); planetSettings.append(label);
        planetControls.set(field, {input, caption});
    }
    planetSettings.addEventListener("change", event => {
        if (!planetControls.has(event.target.value)) return;
        const fields = planetReadingFields();
        if (event.target.checked) fields.add(event.target.value); else fields.delete(event.target.value);
        appState.settings.planetPopoverReadings = [...fields];
        saveSettings(); schedule();
    });
    const skyReadingGroups = {
        star:[
            ["magnitude", "Apparent magnitude", "Magnitude aparente"],
            ["altitude", "Altitude", "Altura"],
            ["azimuth", "Azimuth", "Azimute"],
            ["constellation", "Host constellation", "Constelação"]
        ],
        constellation:[
            ["abbreviation", "Abbreviation", "Abreviatura"],
            ["figure", "Figure", "Figura"]
        ]
    };
    const skyReadings = Object.entries(skyReadingGroups).map(([group, definitions]) => {
        const key = `${group}PopoverReadings`;
        const saved = appState.settings[key];
        const settings = document.getElementById(key);
        const fields = definitions.map(([id, en, pt]) => {
            const label = document.createElement("label");
            const input = document.createElement("input");
            input.type = "checkbox";
            input.checked = !Array.isArray(saved) || saved.includes(id);
            const caption = document.createElement("span");
            label.append(input, caption);
            settings?.append(label);
            return {id, en, pt, input, caption};
        });
        settings?.addEventListener("change", () => {
            appState.settings[key] = fields.filter(field => field.input.checked).map(field => field.id);
            lastReading = undefined;
            saveSettings();
            schedule();
        });
        return [group, fields];
    });
    const skyReadingFields = Object.fromEntries(skyReadings);
    for (const planet of SKY_PLANETS) {
        const trigger = document.createElement("button");
        trigger.type = "button";
        trigger.className = "celestial-popover-trigger";
        trigger.setAttribute("aria-controls", panel.id);
        trigger.setAttribute("aria-expanded", "false");
        trigger.hidden = true;
        sky.append(trigger);
        const choice = document.createElement("button");
        choice.type = "button";
        picker.append(choice);
        bodies[planet.id] = {...planet, trigger, choice, selector:`.planet-position-${planet.id}`, tooltipSetting:"skyPlanetTooltips"};
    }

    let state, observer, active, mode, lastReading, planetPanel, sunsetPanel, sunsetClock;
    let skyObjectAnchor;
    let hostFigureSelected = false;
    const extraChoices = new Map();
    const sunsetDeveloper=()=>typeof developerTool==="function" ? developerTool("sunset") :
        new URLSearchParams(location.search).has("dev");
    let hoverDelay = 0, frame = 0;
    const portuguese = () => appState.settings.language === "pt";
    const text = (en, pt) => portuguese() ? pt : en;
    const clearHover = () => clearTimeout(hoverDelay);
    const skyObjectTarget = node => node?.closest?.("[data-sky-object]");
    const skyTargetFor = key => graphic.querySelector(`[data-sky-object="${key}"]`);
    const skyTargetsAt = (x, y, touch) => {
        const targets = new Set(document.elementsFromPoint(x, y).map(skyObjectTarget)
            .filter(target => target && graphic.contains(target)));
        const clip = touch && graphic.querySelector("#celestialAboveHorizonClip rect");
        if (clip) {
            // Confirm touch hits even when the browser targets the SVG instead of the transparent stroke.
            const point = new DOMPoint(x, y);
            for (const target of graphic.querySelectorAll('path[data-sky-object^="figure-"]')) {
                if (targets.has(target)) continue;
                const matrix = target.getScreenCTM();
                if (!matrix) continue;
                const local = point.matrixTransform(matrix.inverse());
                if (local.x >= 0 && local.x <= clip.width.baseVal.value &&
                    local.y >= 0 && local.y <= clip.height.baseVal.value &&
                    target.isPointInStroke?.(local)) targets.add(target);
            }
        }
        return targets;
    };
    const isTouchClick = event => event.pointerType === "touch" ||
        (!event.pointerType && window.matchMedia("(pointer: coarse)").matches);
    const activeSkyTarget = () => active && !bodies[active] ? skyTargetFor(active) : null;
    const constellationChoicesEnabled = () => appState.settings.skyConstellationTooltips &&
        Array.isArray(state?.constellationSegments);
    const insideTrigger = node => skyObjectTarget(node) || Object.values(bodies).some(item => item.trigger.contains(node));
    const dismiss = (restoreFocus = false) => {
        clearHover();
        const wasOpen = !panel.hidden;
        const trigger = bodies[active]?.trigger ?? activeSkyTarget();
        if (restoreFocus && trigger && !trigger.hidden) trigger.focus({preventScroll:true});
        trigger?.setAttribute("aria-expanded", "false");
        active = mode = null;
        skyObjectAnchor = undefined;
        hostFigureSelected = false;
        delete panel.dataset.skyObjectMode;
        panel.hidden = true;
        if (wasOpen) {
            liveSkyController?.onTooltipVisibilityChange();
            if (sunsetDeveloper()) syncLiveSkyRegionalFeed();
        }
    };
    const positionPanel = (trigger = bodies[active]?.trigger, anchor, boundary) => {
        const rect = anchor ?? trigger.getBoundingClientRect();
        const viewport = window.visualViewport;
        const viewportLeft = viewport?.offsetLeft ?? 0, viewportTop = viewport?.offsetTop ?? 0;
        const inset = 12;
        let left = viewportLeft + inset, top = viewportTop + inset;
        let right = viewportLeft + (viewport?.width ?? window.innerWidth) - inset;
        let bottom = viewportTop + (viewport?.height ?? window.innerHeight) - inset;
        if (boundary) {
            left = Math.max(left, boundary.left + 4);
            top = Math.max(top, boundary.top + 4);
            right = Math.min(right, boundary.right - 4);
            bottom = Math.min(bottom, boundary.bottom - 4);
            if (right <= left || bottom <= top) { dismiss(); return; }
        }
        panel.style.maxWidth = `${Math.max(1, right - left)}px`;
        panel.style.maxHeight = `${Math.max(1, bottom - top)}px`;
        const width = panel.offsetWidth, height = panel.offsetHeight;
        const x = Math.max(left, Math.min(rect.left + rect.width / 2 - width / 2, right - width));
        const preferredY = rect.bottom + 5 + height <= bottom ? rect.bottom + 5 : rect.top - height - 5;
        const y = Math.max(top, Math.min(preferredY, bottom - height));
        panel.style.left = `${x}px`;
        panel.style.top = `${y}px`;
    };
    const renderSkyObject = () => {
        const trigger = activeSkyTarget();
        const hostAvailable = hostFigureSelected && constellationChoicesEnabled();
        if ((!trigger && !hostAvailable) || appState.settings.skyEnabled === false) { dismiss(); return; }
        panel.dataset.skyObjectMode = mode;
        trigger?.setAttribute("aria-expanded", "true");
        picker.hidden = true;
        content.hidden = false;
        const [type, id] = active.split("-");
        const star = type === "star" ? state?.stars?.find(star => star.id === Number(id)) : null;
        if (type === "star" && !star) { dismiss(); return; }
        const key = `${active}:${state?.moon?.instantMs}:${appState.settings.language}`;
        if (key !== lastReading) {
            const number = new Intl.NumberFormat(portuguese() ? "pt-PT" : "en-GB", {maximumFractionDigits:2});
            let values;
            if (star) {
                title.textContent = star.name;
                const host = SKY_CONSTELLATION_FIGURES.find(([code]) => code === star.constellation);
                const hostName = host ? text(host[1], constellationNamesPt[host[0]] ?? host[1]) : star.constellation;
                values = {
                    magnitude:number.format(star.magnitude),
                    altitude:`${number.format(star.altitude)}°`,
                    azimuth:`${number.format(star.azimuth)}°`,
                    constellation:hostName ? `${hostName} (${star.constellation})` : undefined
                };
            } else {
                const [code, name, english] = SKY_CONSTELLATION_FIGURES[Number(id)];
                title.textContent = name;
                const figure = text(english, constellationNamesPt[code] ?? name);
                values = {abbreviation:code, figure:figure !== name ? figure : undefined};
            }
            const readings = document.createElement("dl");
            const plainDetails = [];
            for (const {id, en, pt, input} of skyReadingFields[star ? "star" : "constellation"]) {
                if (!input.checked || !values[id]) continue;
                if (!star || id === "constellation") {
                    const detail = document.createElement("p");
                    detail.textContent = values[id];
                    plainDetails.push(detail);
                    continue;
                }
                const term = document.createElement("dt"), detail = document.createElement("dd");
                term.textContent = text(en, pt);
                detail.textContent = values[id];
                readings.append(term, detail);
            }
            content.replaceChildren(...(readings.childElementCount ? [readings] : []), ...plainDetails);
            planetPanel = undefined;
            lastReading = key;
        }
        const rect = sky.getBoundingClientRect();
        const anchor = type === "figure" && skyObjectAnchor
            ? new DOMRect(rect.left + skyObjectAnchor.x, rect.top + skyObjectAnchor.y, 0, 0) : undefined;
        positionPanel(trigger, anchor, rect);
    };
    const render = () => {
        const item = bodies[active];
        if (!item) { renderSkyObject(); return; }
        delete panel.dataset.skyObjectMode;
        const picking = mode === "choose";
        picker.hidden = !picking;
        content.hidden = picking;
        title.textContent = picking ? text("Choose an object", "Escolher um astro") : text(...item.titles);
        if (picking) {
            const choices = overlappingBodies(active);
            for (const [body, entry] of Object.entries(bodies)) entry.choice.hidden = !choices.includes(body);
            for (const [key, {button, host}] of extraChoices) {
                button.hidden = !skyTargetFor(key) && !(host && constellationChoicesEnabled());
            }
        }
        if (!picking) {
            const instantMs = state.moon.instantMs;
            const key = `${active}:${instantMs}:${observer.latitude}:${observer.longitude}:${appState.settings.language}:${[...(item.fields ?? planetReadingFields())].join(",")}`;
            if (key !== lastReading) {
                if (item.id) {
                    const planet = state.planets.find(planet => planet.id === active);
                    if (planetPanel?.body !== active) {
                        const readings = document.createElement("div");
                        const telescope = createPlanetTelescope(planet, schedule);
                        planetPanel = {body:active, readings, telescope};
                        content.replaceChildren(readings, telescope.element);
                    }
                    const {readings, telescope} = planetPanel;
                    renderPlanetReadings(readings, planet, instantMs, observer, portuguese());
                    telescope.update(instantMs, observer, portuguese());
                } else {
                    planetPanel = undefined;
                    const details = active === "sun" ? getSunDetails(state.sun.position, instantMs, observer, item.fields)
                        : getMoonDetails(state.moon, observer, item.fields);
                    if(active==="sun") {
                        if(!sunsetPanel) sunsetPanel={readings:document.createElement("div"),
                            prediction:createSunsetPredictionView(schedule,null,{compact:!sunsetDeveloper()})};
                        const {readings,prediction}=sunsetPanel;
                        if(readings.parentElement!==content) content.replaceChildren(readings,prediction.element);
                        renderCelestialPopoverReadings(readings,details,item.fields,portuguese(),active);
                    } else renderCelestialPopoverReadings(content, details, item.fields, portuguese(), active);
                }
                lastReading = key;
            }
            if(active==="sun" && sunsetPanel) {
                const time=sunsetClock?.simulated?instantMs:Date.now();
                sunsetPanel.prediction.update(time,observer,portuguese(),sunsetClock);
            }
        }
        positionPanel();
    };
    const place = () => {
        const rect = sky.getBoundingClientRect();
        for (const [body, item] of Object.entries(bodies)) {
            const trigger = item.trigger;
            const imageRect = graphic.querySelector(item.selector)?.getBoundingClientRect();
            const visible = Boolean(imageRect?.width && imageRect.height);
            const enabled = appState.settings.skyEnabled !== false && appState.settings[item.tooltipSetting] !== false &&
                (body !== "sun" || appState.settings.skySun !== false) && (body !== "moon" || appState.settings.skyMoon !== false);
            const available = !enabled ? false : item.id ? visible && state?.planets?.some(planet => planet.id === body)
                : state?.[body]?.position && Number.isFinite(state.moon?.instantMs) &&
                    (item.fields.size || body === "sun") &&
                    (body !== "moon" || !state.planets || !state.moon.isVisible ||
                        isSkyAzimuthInFrame(state.moon.position.azimuth));
            trigger.hidden = !available || !rect.width || !rect.height;
            if (trigger.hidden) continue;
            trigger.classList.toggle("celestial-popover-fallback", !visible);
            const x = visible ? imageRect.left + imageRect.width / 2 - rect.left : rect.width - (body === "sun" ? 66 : 22);
            const y = visible ? imageRect.top + imageRect.height / 2 - rect.top : rect.height - 22;
            trigger.style.left = `${Math.max(22, Math.min(rect.width - 22, x))}px`;
            trigger.style.top = `${Math.max(22, Math.min(rect.height - 22, y))}px`;
        }
        if (!mode) return;
        if (!bodies[active]) { renderSkyObject(); return; }
        if (bodies[active].trigger.hidden) { dismiss(); return; }
        if (mode === "choose" && overlappingBodies(active).length < 2 &&
            ![...extraChoices].some(([key, {host}]) => skyTargetFor(key) || (host && constellationChoicesEnabled()))) mode = "pinned";
        render();
    };
    const schedule = () => {
        if (!frame) frame = requestAnimationFrame(() => { frame = 0; place(); });
    };
    const show = (body, requestedMode) => {
        if (bodies[body].trigger.hidden || !state) return;
        const wasClosed = panel.hidden;
        clearHover();
        (bodies[active]?.trigger ?? activeSkyTarget())?.setAttribute("aria-expanded", "false");
        skyObjectAnchor = undefined;
        hostFigureSelected = false;
        active = body;
        mode = requestedMode;
        panel.hidden = false;
        if (wasClosed) liveSkyController?.onTooltipVisibilityChange();
        bodies[active].trigger.setAttribute("aria-expanded", "true");
        render();
    };
    const overlappingBodies = body => {
        const a = bodies[body].trigger.getBoundingClientRect();
        return Object.keys(bodies).filter(candidate => {
            const trigger = bodies[candidate].trigger;
            if (trigger.hidden) return false;
            const b = trigger.getBoundingClientRect();
            return a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;
        });
    };
    const buildExtraChoices = (body, nearbyBodies, event) => {
        for (const {button} of extraChoices.values()) button.remove();
        extraChoices.clear();
        const triggerRect = bodies[body].trigger.getBoundingClientRect();
        const x = event.detail ? event.clientX : triggerRect.left + triggerRect.width / 2;
        const y = event.detail ? event.clientY : triggerRect.top + triggerRect.height / 2;
        const rect = sky.getBoundingClientRect();
        const anchor = {x:x - rect.left, y:y - rect.top};
        const keys = new Map();
        for (const target of skyTargetsAt(x, y, event.detail > 0 && isTouchClick(event)))
            keys.set(target.dataset.skyObject, false);
        if (nearbyBodies.length > 1 && constellationChoicesEnabled() && observer) {
            const date = new Date(state.moon.instantMs);
            for (const id of nearbyBodies.filter(id => bodies[id].id)) {
                const {symbol} = getPlanetConstellation(id, date, observer);
                const figure = SKY_CONSTELLATION_FIGURES.findIndex(([code]) => code === symbol);
                if (figure >= 0) keys.set(`figure-${figure}`, true);
            }
        }
        for (const [key, host] of keys) {
            const target = skyTargetFor(key);
            const figure = key.startsWith("figure-") ? SKY_CONSTELLATION_FIGURES[Number(key.slice(7))] : null;
            if (!target && !figure) continue;
            const button = document.createElement("button");
            button.type = "button";
            button.textContent = target?.getAttribute("aria-label") ?? text(figure[1], constellationNamesPt[figure[0]] ?? figure[1]);
            button.addEventListener("click", event => {
                openSkyObject(key, anchor, "pinned", host);
                if (event.detail === 0) close.focus({preventScroll:true});
            });
            extraChoices.set(key, {button, host});
            picker.append(button);
        }
    };
    const leave = event => {
        if (event.pointerType !== "mouse" || mode !== "preview") return;
        clearHover();
        hoverDelay = setTimeout(() => {
            if (mode === "preview" && !panel.contains(document.activeElement)) dismiss();
        }, 200);
    };
    for (const [body, item] of Object.entries(bodies)) {
        const {trigger, settings} = item;
        trigger.addEventListener("pointerenter", event => {
            if (event.pointerType === "mouse" && (!mode || mode === "preview")) show(body, "preview");
        });
        trigger.addEventListener("pointerleave", leave);
        trigger.addEventListener("focus", () => { if (!mode || mode === "preview") show(body, "preview"); });
        trigger.addEventListener("blur", event => {
            if (active === body && mode === "preview" && !panel.contains(event.relatedTarget) && !panel.matches(":hover"))
                dismiss();
        });
        trigger.addEventListener("click", event => {
            if ((mode === "pinned" || mode === "choose") && active === body) { dismiss(); return; }
            const nearbyBodies = overlappingBodies(body);
            buildExtraChoices(body, nearbyBodies, event);
            if (nearbyBodies.length + extraChoices.size > 1) {
                show(body, "choose");
                if (event.detail === 0) item.choice.focus({preventScroll:true});
            } else show(body, "pinned");
        });
        item.choice.addEventListener("click", event => {
            show(body, "pinned");
            if (event.detail === 0) close.focus({preventScroll:true});
        });
        settings?.addEventListener("change", event => {
            const field = event.target.value;
            if (!item.controls.has(field)) return;
            if (event.target.checked) item.fields.add(field);
            else item.fields.delete(field);
            appState.settings[`${body}PopoverReadings`] = [...item.fields];
            saveSettings();
            schedule();
        });
    }

    const openSkyObject = (key, anchor, requestedMode, host = false) => {
        if (!state) return;
        if (active === key && mode === "pinned" && requestedMode === "pinned") { dismiss(); return; }
        const wasClosed = panel.hidden;
        clearHover();
        (bodies[active]?.trigger ?? activeSkyTarget())?.setAttribute("aria-expanded", "false");
        skyObjectAnchor = anchor;
        hostFigureSelected = host;
        active = key;
        mode = requestedMode;
        panel.hidden = false;
        if (wasClosed) liveSkyController?.onTooltipVisibilityChange();
        renderSkyObject();
    };
    const selectSkyObject = (target, event, requestedMode = "pinned") => {
        if (!target) return;
        const rect = sky.getBoundingClientRect();
        const anchor = event.type === "keydown" ? undefined : {x:event.clientX - rect.left, y:event.clientY - rect.top};
        openSkyObject(target.dataset.skyObject, anchor, requestedMode);
        if (event.type === "keydown") close.focus({preventScroll:true});
    };
    graphic.addEventListener("pointerover", event => {
        const target = skyObjectTarget(event.target);
        if (!target || event.pointerType !== "mouse" || (mode && mode !== "preview")) return;
        clearHover();
        if (target.dataset.skyObject.startsWith("figure-")) {
            hoverDelay = setTimeout(() => {
                if (target.matches(":hover") && (!mode || mode === "preview")) selectSkyObject(target, event, "preview");
            }, 250);
        } else selectSkyObject(target, event, "preview");
    });
    graphic.addEventListener("pointerout", event => {
        const target = skyObjectTarget(event.target);
        if (!target || event.pointerType !== "mouse" || (mode && mode !== "preview")) return;
        clearHover();
        if (mode === "preview" && activeSkyTarget()) leave(event);
    });
    graphic.addEventListener("click", event => {
        const target = skyObjectTarget(event.target) ??
            (isTouchClick(event) ? skyTargetsAt(event.clientX, event.clientY, true).values().next().value : null);
        selectSkyObject(target, event);
    });
    graphic.addEventListener("keydown", event => {
        const target = skyObjectTarget(event.target);
        if (!target || (event.key !== "Enter" && event.key !== " ")) return;
        event.preventDefault();
        selectSkyObject(target, event);
    });

    panel.addEventListener("pointerenter", clearHover);
    panel.addEventListener("pointerleave", leave);
    panel.addEventListener("click", event => {
        if (panel.dataset.skyObjectMode === "pinned" && !picker.contains(event.target)) dismiss();
    });
    close.addEventListener("click", () => dismiss(true));
    document.addEventListener("pointerdown", event => {
        if (mode && !insideTrigger(event.target) && !panel.contains(event.target)) dismiss();
    });
    document.addEventListener("keydown", event => {
        if (mode && event.key === "Escape" && !event.defaultPrevented) {
            dismiss(insideTrigger(document.activeElement) || panel.contains(document.activeElement));
        }
    });
    document.addEventListener("scroll", event => {
        if (mode && !panel.contains(event.target)) schedule();
    }, {capture:true, passive:true});
    window.visualViewport?.addEventListener("resize", schedule);
    window.visualViewport?.addEventListener("scroll", schedule);
    new ResizeObserver(schedule).observe(sky);

    celestialPopoverController = {
        dismiss,
        update(celestial, location, predictionClock) {
            if (observer && (!location || observer.id!==location.id || observer.latitude!==location.latitude ||
                observer.longitude!==location.longitude)) dismiss();
            state = celestial;
            observer = location;
            sunsetClock = predictionClock;
            schedule();
        },
        translate() {
            for (const [field, en, pt] of PLANET_READINGS) {
                const {input, caption} = planetControls.get(field);
                input.checked = planetReadingFields().has(field); caption.textContent = text(en, pt);
            }
            for (const [, fields] of skyReadings) {
                for (const {en, pt, caption} of fields) caption.textContent = text(en, pt);
            }
            close.setAttribute("aria-label", text("Close celestial details", "Fechar detalhes celestes"));
            bodies.sun.trigger.setAttribute("aria-label", text("Sun details", "Detalhes do Sol"));
            bodies.moon.trigger.setAttribute("aria-label", text("Moon details", "Detalhes da Lua"));
            for (const item of Object.values(bodies)) {
                item.choice.textContent = text(...item.titles);
                if (item.id) {
                    item.trigger.setAttribute("aria-label", text(...item.titles));
                    continue;
                }
                for (const [field, en, pt] of item.readings) {
                    const {input, caption} = item.controls.get(field);
                    input.checked = item.fields.has(field);
                    caption.textContent = text(en, pt);
                }
            }
            if (mode) render();
        }
    };
    celestialPopoverController.translate();
}
