// Subdivide each great-circle edge before projecting it onto the flat sky panel.
function constellationEdgePoints(start, end) {
    const dot = start.x * end.x + start.y * end.y + start.z * end.z;
    const arc = Math.acos(Math.max(-1, Math.min(1, dot)));
    const steps = Math.max(1, Math.ceil(arc / (Math.PI / 45)));
    const points = [Astronomy.HorizonFromVector(start, "normal")];
    for (let step = 1; step < steps; step++) {
        const fraction = step / steps;
        const from = Math.sin((1 - fraction) * arc);
        const to = Math.sin(fraction * arc);
        const vector = new Astronomy.Vector(
            from * start.x + to * end.x, from * start.y + to * end.y,
            from * start.z + to * end.z, start.t
        );
        points.push(Astronomy.HorizonFromVector(vector, "normal"));
    }
    points.push(Astronomy.HorizonFromVector(end, "normal"));
    return points;
}

let lastConstellationSegments;
const constellationLineFigures = SKY_CONSTELLATION_FIGURES.flatMap(([, , , count], index) =>
    Array(count).fill(index));
const constellationNamesPt = {
    Aql:"Águia", And:"Andrómeda", Scl:"Escultor", Ara:"Altar", Lib:"Balança",
    Cet:"Baleia", Ari:"Carneiro", Sct:"Escudo", Pyx:"Bússola", Boo:"Boieiro",
    Cae:"Buril", Cha:"Camaleão", Cnc:"Caranguejo", Cap:"Capricórnio", Car:"Quilha",
    Cas:"Cassiopeia", Cen:"Centauro", Cep:"Cefeu", Com:"Cabeleira de Berenice",
    CVn:"Cães de Caça", Aur:"Cocheiro", Col:"Pomba", Cir:"Compasso", Crt:"Taça",
    CrA:"Coroa Austral", CrB:"Coroa Boreal", Crv:"Corvo", Cru:"Cruzeiro do Sul",
    Cyg:"Cisne", Del:"Golfinho", Dor:"Dourado", Dra:"Dragão", Nor:"Esquadro",
    Eri:"Erídano", Sge:"Flecha", For:"Fornalha", Gem:"Gémeos", Cam:"Girafa",
    CMa:"Cão Maior", UMa:"Ursa Maior", Gru:"Grou", Her:"Hércules", Hor:"Relógio",
    Hya:"Hidra", Hyi:"Hidra Macho", Ind:"Índio", Lac:"Lagarto", Mon:"Unicórnio",
    Lep:"Lebre", Leo:"Leão", Lup:"Lobo", Lyn:"Lince", Lyr:"Lira", Ant:"Máquina Pneumática",
    Mic:"Microscópio", Mus:"Mosca", Oct:"Oitante", Aps:"Ave-do-Paraíso",
    Oph:"Ofiúco", Ori:"Orionte", Pav:"Pavão", Peg:"Pégaso", Pic:"Cavalete do Pintor",
    Per:"Perseu", Equ:"Cavalo Menor", CMi:"Cão Menor", LMi:"Leão Menor",
    Vul:"Raposa", UMi:"Ursa Menor", Phe:"Fénix", Psc:"Peixes", PsA:"Peixe Austral",
    Vol:"Peixe Voador", Pup:"Popa", Ret:"Retículo", Sgr:"Sagitário", Sco:"Escorpião",
    Ser:"Serpente", Sex:"Sextante", Men:"Montanha da Mesa", Tau:"Touro",
    Tel:"Telescópio", Tuc:"Tucano", Tri:"Triângulo", TrA:"Triângulo Austral",
    Aqr:"Aquário", Vir:"Virgem", Vel:"Vela"
};

function getSkyConstellationSegments(instantMs, latitude, longitude) {
    if (![instantMs, latitude, longitude].every(Number.isFinite)) return [];
    const projection = getStarProjection(Math.floor(instantMs / 60000), latitude, longitude);
    if (lastConstellationSegments?.key === projection.key) return lastConstellationSegments.segments;
    const vertices = SKY_CONSTELLATION_VERTICES.map(([ra, dec, pmRa, pmDec]) =>
        horizontalStarVector(projection, ra * 15, dec, pmRa, pmDec));
    const segments = [];
    for (const [index, line] of SKY_CONSTELLATION_LINES.entries()) {
        for (let i = 1; i < line.length; i++) {
            const points = constellationEdgePoints(vertices[line[i - 1]], vertices[line[i]]);
            for (let j = 1; j < points.length; j++) {
                const from = points[j - 1], to = points[j];
                const x1 = getRelativeAzimuth(from.lon), x2 = getRelativeAzimuth(to.lon);
                const limit = CELESTIAL_AZIMUTH_HALF_RANGE;
                if (Math.abs(x1 - x2) > 180 || (x1 < -limit && x2 < -limit) || (x1 > limit && x2 > limit) ||
                    (from.lat <= 0 && to.lat <= 0)) continue;
                segments.push([x1, from.lat, x2, to.lat, constellationLineFigures[index]]);
            }
        }
    }
    lastConstellationSegments = {key:projection.key, segments};
    return segments;
}
