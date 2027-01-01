const TELESCOPE_MOONS = [
    ["io", "Io", "Io", "#f5ce80"],
    ["europa", "Europa", "Europa", "#e7ebf5"],
    ["ganymede", "Ganymede", "Ganímedes", "#c5a988"],
    ["callisto", "Callisto", "Calisto", "#adbecd"]
];
const telescopeTextures = new Map();

const telescopeDot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const telescopeCross = (a, b) => [
    a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]
];
const telescopeUnit = vector => {
    const length = Math.hypot(...vector);
    return vector.map(value => value / length);
};
const telescopeVector = ({x, y, z}) => [x, y, z];

function getPlanetTelescopeGeometry(body, instantMs, {latitude, longitude}) {
    const time = new Astronomy.AstroTime(new Date(instantMs));
    const observer = new Astronomy.Observer(latitude, longitude, 0);
    const location = telescopeVector(Astronomy.ObserverVector(time, observer, false));
    const line = telescopeVector(Astronomy.GeoVector(body, time, true)).map((value, i) => value - location[i]);
    const emission = time.AddDays(-Math.hypot(...line) / Astronomy.C_AUDAY);
    const sight = telescopeUnit(line);
    const west = telescopeUnit(telescopeCross(sight, [0, 0, 1]));
    const north = telescopeCross(west, sight);
    const towardViewer = sight.map(value => -value);
    const project = vector => [telescopeDot(west, vector), telescopeDot(north, vector), telescopeDot(towardViewer, vector)];
    const axis = Astronomy.RotationAxis(body, emission);
    const pole = telescopeVector(axis.north);
    const equator = telescopeUnit(telescopeCross([0, 0, 1], pole));
    const sun = telescopeUnit(telescopeVector(Astronomy.HelioVector(body, emission)).map(value => -value));
    const light = project(sun);
    const moons = body === "Jupiter" ? Astronomy.JupiterMoons(emission) : null;
    return {
        pole:project(pole), equator:project(equator), meridian:project(telescopeCross(pole, equator)),
        light, spin:axis.spin / 360,
        ringOpening:Math.asin(Math.max(-1, Math.min(1, telescopeDot(towardViewer, pole)))) * 180 / Math.PI,
        illuminated:(1 + telescopeDot(towardViewer, sun)) / 2,
        moons:moons ? TELESCOPE_MOONS.map(([id, en, pt, color]) => {
            const [x, y, depth] = project(telescopeVector(moons[id])).map(value => value * Astronomy.KM_PER_AU / 71492);
            const position = [x, y, depth];
            const sunward = telescopeDot(position, light);
            // Intersect the ray away from the Sun with Jupiter's spherical surface.
            const discriminant = 1 - telescopeDot(position, position) + sunward ** 2;
            let shadow = null;
            if (sunward > 0 && discriminant >= 0) {
                const distance = sunward - Math.sqrt(discriminant);
                const hit = position.map((value, i) => value - distance * light[i]);
                if (hit[2] > 0) shadow = hit;
            }
            const overlapsDisc = Math.hypot(x, y) < 1;
            return {en, pt, color, x, y, shadow, hidden:depth < 0 && overlapsDisc, transit:depth > 0 && overlapsDisc};
        }).sort((a, b) => a.x - b.x) : []
    };
}

function loadPlanetTexture(filename) {
    if (!telescopeTextures.has(filename)) {
        telescopeTextures.set(filename, new Promise(resolve => {
            const image = new Image();
            image.onload = () => {
                try {
                    const canvas = document.createElement("canvas");
                    canvas.width = image.naturalWidth;
                    canvas.height = image.naturalHeight;
                    const context = canvas.getContext("2d", {willReadFrequently:true});
                    context.drawImage(image, 0, 0);
                    resolve(context.getImageData(0, 0, canvas.width, canvas.height));
                } catch {
                    resolve(null);
                }
            };
            image.onerror = () => resolve(null);
            image.src = `assets/astronomy/planets/${filename}`;
        }));
    }
    return telescopeTextures.get(filename);
}

function saturnRingSample(texture, radius) {
    return Math.round((texture.width - 1) * (radius - 1.24) / (2.27 - 1.24)) * 4;
}

function samplePlanetTexture(texture, u, v, target) {
    const {width, height, data} = texture;
    const x = (u - Math.floor(u)) * width;
    const y = Math.max(0, Math.min(height - 1, v * (height - 1)));
    const left = Math.floor(x), top = Math.floor(y);
    const right = (left + 1) % width, bottom = Math.min(top + 1, height - 1);
    const horizontal = x - left, vertical = y - top;
    const upperLeft = (top * width + left) * 4, upperRight = (top * width + right) * 4;
    const lowerLeft = (bottom * width + left) * 4, lowerRight = (bottom * width + right) * 4;
    for (let channel = 0; channel < 3; channel++) {
        const upper = data[upperLeft + channel] * (1 - horizontal) + data[upperRight + channel] * horizontal;
        const lower = data[lowerLeft + channel] * (1 - horizontal) + data[lowerRight + channel] * horizontal;
        target[channel] = upper * (1 - vertical) + lower * vertical;
    }
}

function drawPlanetGlobe(canvas, body, geometry, texture, color, ringTexture) {
    const context = canvas.getContext("2d");
    const {width, height} = canvas;
    const pixels = context.createImageData(width, height);
    const {pole, equator, meridian, spin, light} = geometry;
    const ringHeight = 2.27 * Math.hypot(pole[0], pole[2]);
    const radius = height * (body === "Saturn" ? Math.min(.34, .46 / ringHeight) : .44);
    const minRingOpening = .5 / (2.27 * radius);
    const ringZ = Math.sign(pole[2] || 1) * Math.max(Math.abs(pole[2]), minRingOpening);
    const ringSun = telescopeDot(pole, light);
    const ringLight = .85 + .65 * Math.sqrt(Math.abs(ringSun));
    const fallbackRing = [160, 143, 125];
    const surfaceColor = color.slice(1).match(/../g).map(channel => parseInt(channel, 16));
    for (let py = 0; py < height; py++) {
        const y = (height / 2 - py - .5) / radius;
        for (let px = 0; px < width; px++) {
            const x = (px + .5 - width / 2) / radius;
            const square = x * x + y * y;
            if (square >= (body === "Saturn" ? 2.27 ** 2 : 1)) continue;
            const surfaceZ = square < 1 ? Math.sqrt(1 - square) : -Infinity;
            const pixel = (py * width + px) * 4;
            if (square < 1) {
                const normal = [x, y, surfaceZ];
                const sunlight = Math.max(0, telescopeDot(normal, light));
                const shade = .012 + .96 * Math.pow(sunlight, .72);
                if (texture) {
                    const longitude = Math.atan2(telescopeDot(normal, meridian), telescopeDot(normal, equator)) / (2 * Math.PI);
                    const u = .5 + longitude - spin;
                    const latitude = Math.asin(Math.max(-1, Math.min(1, telescopeDot(normal, pole))));
                    samplePlanetTexture(texture, u, .5 - latitude / Math.PI, surfaceColor);
                }
                pixels.data[pixel] = surfaceColor[0] * shade;
                pixels.data[pixel + 1] = surfaceColor[1] * shade;
                pixels.data[pixel + 2] = surfaceColor[2] * shade;
                pixels.data[pixel + 3] = 255;
            }
            if (body === "Saturn") {
                const ringDepth = -(pole[0] * x + pole[1] * y) / ringZ;
                const ringRadius = Math.hypot(x, y, ringDepth);
                if (ringDepth <= surfaceZ || ringRadius < 1.24 || ringRadius > 2.27) continue;

                const sample = ringTexture ? saturnRingSample(ringTexture, ringRadius) : 0;
                const alpha = ringTexture ? ringTexture.data[sample + 3] / 255
                    : ringRadius > 1.95 && ringRadius < 2.03 ? .12 : .65;
                const sunward = light[0] * x + light[1] * y + light[2] * ringDepth;
                const inShadow = sunward < 0 && ringRadius ** 2 - sunward ** 2 < 1;
                const illumination = ringLight * (inShadow ? .18 : 1);
                for (let channel = 0; channel < 3; channel++) {
                    const ringColor = ringTexture?.data[sample + channel] ?? fallbackRing[channel];
                    pixels.data[pixel + channel] = square < 1
                        ? pixels.data[pixel + channel] * (1 - alpha) + ringColor * illumination * alpha
                        : ringColor * illumination;
                }
                pixels.data[pixel + 3] = square < 1 ? 255 : 255 * alpha;
            }
        }
    }
    context.putImageData(pixels, 0, 0);
}

function drawJupiterTransits(canvas, moons) {
    const context = canvas.getContext("2d");
    const radius = canvas.height * .44;
    const centerX = canvas.width / 2, centerY = canvas.height / 2;
    context.save();
    context.beginPath();
    context.arc(centerX, centerY, radius, 0, 2 * Math.PI);
    context.clip();
    for (const moon of moons) {
        if (!moon.transit) continue;
        context.beginPath();
        context.arc(centerX + moon.x * radius, centerY - moon.y * radius, 5, 0, 2 * Math.PI);
        context.fillStyle = "#fff";
        context.fill();
    }
    // Draw the shadow cross over the moon dot when their positions overlap.
    for (const moon of moons) {
        if (!moon.shadow) continue;
        const [x, y] = moon.shadow;
        const px = centerX + x * radius, py = centerY - y * radius;
        const arm = 5;
        context.beginPath();
        context.moveTo(px - arm, py);
        context.lineTo(px + arm, py);
        context.moveTo(px, py - arm);
        context.lineTo(px, py + arm);
        context.strokeStyle = "#fff";
        context.lineWidth = 6;
        context.stroke();
        context.strokeStyle = "#151218";
        context.lineWidth = 3.5;
        context.stroke();
    }
    context.restore();
}

function drawJupiterMoons(canvas, moons, globe) {
    const context = canvas.getContext("2d");
    const {width, height} = canvas;
    const scale = Math.min(
        (width / 2 - 12) / Math.max(8, ...moons.map(moon => Math.abs(moon.x) + 1)),
        (height / 2 - 6) / Math.max(1, ...moons.map(moon => Math.abs(moon.y) + 1)),
        (height / 2 - 13) / Math.max(1, ...moons.map(moon => Math.abs(moon.y)))
    );
    const dot = (x, y, radius, color) => {
        context.beginPath();
        context.arc(width / 2 + x * scale, height / 2 - y * scale, radius, 0, 2 * Math.PI);
        context.fillStyle = color;
        context.fill();
    };
    context.clearRect(0, 0, width, height);
    const globeRadius = globe.height * .44;
    const planetRadius = Math.min(height / 2 - 3, Math.max(5, scale) * 2);
    context.drawImage(globe, globe.width / 2 - globeRadius, globe.height / 2 - globeRadius,
        2 * globeRadius, 2 * globeRadius, width / 2 - planetRadius, height / 2 - planetRadius,
        2 * planetRadius, 2 * planetRadius);
    const markers = [];
    for (const moon of moons) {
        if (moon.hidden) continue;
        const distance = Math.hypot(moon.x, moon.y);
        // Keep moons outside the physical limb outside the enlarged disc.
        const displayScale = scale + (planetRadius - scale) / Math.max(1, distance);
        const x = moon.x * displayScale;
        const y = moon.y * displayScale;
        // Separate overlapping dots vertically without changing their left-to-right order.
        const offsets = [0, 5, -5, 10, -10, 15, -15];
        const offset = offsets.find(offset => Math.abs(y + offset) <= height / 2 - 3 &&
            markers.every(marker => Math.hypot(x - marker.x, y + offset - marker.y) >= 5)) ?? 0;
        markers.push({x, y:y + offset});
        dot(x / scale, (y + offset) / scale, 1.8, moon.color);
    }
}

function createPlanetTelescope(planet, onResize) {
    const element = document.createElement("details");
    element.className = "planet-telescope";
    const summary = document.createElement("summary");
    const globe = document.createElement("canvas");
    globe.width = 1080;
    globe.height = 468;
    globe.setAttribute("role", "img");
    const moonView = document.createElement("canvas");
    moonView.width = 360;
    moonView.height = 70;
    moonView.setAttribute("role", "img");
    moonView.hidden = planet.id !== "Jupiter";
    const caption = document.createElement("div");
    caption.className = "planet-telescope-caption";
    const legend = document.createElement("div");
    legend.className = "planet-telescope-legend";
    legend.hidden = moonView.hidden;
    element.append(summary, globe, caption, moonView, legend);
    let current, lastKey;
    async function draw() {
        if (!element.open || !current) return;
        const {instantMs, observer, portuguese} = current;
        const key = `${Math.floor(instantMs / 60000)}:${observer.latitude}:${observer.longitude}:${portuguese}`;
        if (key === lastKey) return;
        lastKey = key;
        const geometry = getPlanetTelescopeGeometry(planet.id, instantMs, observer);
        const [texture, ringTexture] = await Promise.all([
            loadPlanetTexture(`${planet.id.toLowerCase()}.jpg`),
            planet.id === "Saturn" ? loadPlanetTexture("saturn-rings.png") : null
        ]);
        if (!element.open || key !== lastKey) return;
        drawPlanetGlobe(globe, planet.id, geometry, texture, planet.color, ringTexture);

        const text = (en, pt) => portuguese ? pt : en;
        const locale = portuguese ? "pt-PT" : "en-GB";
        const illuminated = new Intl.NumberFormat(locale, {style:"percent", maximumFractionDigits:0});
        const angle = new Intl.NumberFormat(locale, {maximumFractionDigits:1});
        const orientation = text("North up · East left", "Norte para cima · Este à esquerda");
        let detail = "";
        if (planet.id === "Saturn") {
            detail = ` · ${text("Ring opening", "Abertura dos anéis")} ${angle.format(Math.abs(geometry.ringOpening))}°`;
        } else if (planet.id === "Mercury" || planet.id === "Venus") {
            detail = ` · ${illuminated.format(geometry.illuminated)} ${text("illuminated", "iluminado")}`;
        }
        caption.textContent = orientation + detail;
        globe.setAttribute("aria-label", `${planet.titles[Number(portuguese)]} · ${caption.textContent}`);
        if (geometry.moons.length) {
            drawJupiterMoons(moonView, geometry.moons, globe);
            drawJupiterTransits(globe, geometry.moons);
            moonView.setAttribute("aria-label", text("Positions of the Galilean moons", "Posições das luas galileanas"));
            legend.replaceChildren(...geometry.moons.map(moon => {
                const label = document.createElement("span");
                const events = [];
                if (moon.hidden) {
                    label.style.opacity = ".7";
                    label.style.fontStyle = "italic";
                    events.push(text("behind Jupiter", "atrás de Júpiter"));
                }
                if (moon.transit) events.push(text("moon transit", "trânsito da lua"));
                if (moon.shadow) events.push(text("shadow transit", "trânsito da sombra"));
                label.textContent = text(moon.en, moon.pt) +
                    (events.length ? ` (${events.join(", ")})` : "");
                return label;
            }));
        }
        onResize();
    }
    element.addEventListener("toggle", () => {
        if (!element.open) lastKey = undefined;
        onResize();
        void draw();
    });
    return {
        element,
        update(instantMs, observer, portuguese) {
            current = {instantMs, observer, portuguese};
            summary.textContent = portuguese ? "Vista telescópica" : "Telescope view";
            void draw();
        }
    };
}
