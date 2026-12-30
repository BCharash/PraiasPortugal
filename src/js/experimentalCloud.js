/* Phase 1 cloud evidence. Distances are km, times are UTC epoch ms. */
const experimentalCloud = (() => {
    const version = "cloud-evidence-4";
    const finite = Number.isFinite;
    const number = value => finite(value) ? value : null;
    const fraction = value => finite(value) && value >= 0 && value <= 1 ? value : null;
    const coordinate = point => finite(point?.latitude) && Math.abs(point.latitude) <= 90 &&
        finite(point?.longitude) && Math.abs(point.longitude) <= 180 ?
        {latitude:point.latitude, longitude:point.longitude} : null;
    const rad = Math.PI / 180;

    // Optical depth is conditional on a fully occupied layer, at the caller's
    // stated wavelength. Null, zero and positive optical depth are distinct.
    function opticalDepth(value) {
        const {lower, upper, wavelengthNm} = value ?? {};
        return finite(lower) && lower >= 0 && finite(upper) && upper >= lower &&
            finite(wavelengthNm) && wavelengthNm > 0 ? {lower, upper, wavelengthNm} : null;
    }

    function motion(value) {
        return finite(value?.eastKmPerSecond) && finite(value?.northKmPerSecond) ?
            {eastKmPerSecond:value.eastKmPerSecond, northKmPerSecond:value.northKmPerSecond,
                source:value.source ?? null} : null;
    }

    const coverFields = {total:"cloudCover",low:"cloudCoverLow",mid:"cloudCoverMid",high:"cloudCoverHigh"};
    const archiveFields = {total:"cloud_cover",low:"cloud_cover_low",mid:"cloud_cover_mid",high:"cloud_cover_high"};
    const percent = value => finite(value) ? fraction(value/100) : null;

    function weatherColumn(values, provenance, position) {
        if (!values) return null;
        return {position,provenance,cover:Object.fromEntries(Object.entries(coverFields)
            .map(([id,field])=>[id,percent(values[field])]))};
    }

    function archivedColumn(values) {
        if (!values) return null;
        return {cover:Object.fromEntries(Object.entries(archiveFields)
            .map(([id,field])=>[id,percent(values[field]?.value)])),
            provenance:{kind:"captured-weather",fields:Object.fromEntries(Object.entries(archiveFields)
                .map(([id,field])=>[id,values[field]?{...values[field],value:undefined}:null]))}};
    }

    function renderCoverage(column) {
        return Object.fromEntries(column.layers.map(({id,occupancy})=>
            [coverFields[id],occupancy===null?null:occupancy*100]));
    }

    function forecast({location, validTimeMs, asOfMs, local, regional, wind}, bands) {
        const origin = coordinate(location);
        function column(point, provenance, isLocal) {
            const position = coordinate(point);
            if (!position) return null;
            return {id:point.id ?? (isLocal ? "local" : position.latitude+"/"+position.longitude),
                position, supportKm:!isLocal &&
                finite(point.supportKm) && point.supportKm > 0 ? point.supportKm : null,
                totalOccupancy:(isLocal ? fraction : percent)(point.cover?.total), provenance,
                layers:bands.map(([id,baseKm,topKm])=>{
                    const vector = wind?.at(position.latitude,position.longitude,(baseKm+topKm)/2);
                    const occupancy = (isLocal ? fraction : percent)(point.cover?.[id]);
                    const depth = opticalDepth(point.optical?.[id]);
                    return {id, altitude:{baseKm,topKm,kind:"representative"},
                        occupancy, opticalDepth:depth, phase:point.phase?.[id] ?? null,
                        motion:motion(point.motion?.[id]) ?? (vector?.source === "regional-profile" ?
                            motion({eastKmPerSecond:vector.e,northKmPerSecond:vector.n,source:vector.source}) : null),
                        uncertainty:[...(occupancy===null?["missing-occupancy"]:[]),
                            ...(depth===null?["missing-optical-depth"]:[]),"representative-altitude"]};
                })};
        }
        const source = regional ? {provider:regional.provider,product:regional.product,
            issuedAtMs:number(regional.issuedAtMs), initializedAtMs:number(regional.initializedAtMs),
            ageAtCaptureMs:finite(regional.initializedAtMs)?asOfMs-regional.initializedAtMs:null,
            receivedAtMs:number(regional.receivedAtMs), publishedAtMs:number(regional.publishedAtMs),
            validTimeMs:number(regional.validTimeMs), sources:regional.sources ?? null} : null;
        const issueTime = source?.issuedAtMs ?? source?.initializedAtMs;
        const eligible = finite(issueTime) && finite(source.receivedAtMs) &&
            issueTime <= Math.min(asOfMs,validTimeMs) && source.receivedAtMs <= asOfMs &&
            (source.publishedAtMs===null || source.publishedAtMs<=asOfMs) &&
            (source.validTimeMs!==null && source.validTimeMs<=validTimeMs);
        const columns = eligible ? (regional.points ?? []).map(point=>column(point,
            {...source,source:point.source ?? null,lowerValidTimeMs:number(point.lowerValidTimeMs),
                upperValidTimeMs:number(point.upperValidTimeMs)},false)).filter(Boolean) : [];
        const localPosition = coordinate(local?.position) ?? origin;
        return {version,origin,validTimeMs,asOfMs,local:local && localPosition ?
            column({...local, ...localPosition},local.provenance ?? null,true) : null,
            columns, fallbackReason:columns.length ? null : "regional-forecast-unavailable"};
    }

    // Explicit placement alternatives. Reverting selects the original coordinates,
    // with no inverse numerical transformation or assumption about the product.
    function satellite(pixel, {asOfMs, validTimeMs, maxAgeMs, placement = "raw", geometry}) {
        const raw = coordinate(pixel?.position);
        const observedAtMs = number(pixel?.observedAtMs);
        const ageMs = observedAtMs === null ? null : validTimeMs-observedAtMs;
        const receivedAtMs = number(pixel?.receivedAtMs);
        const reason = !pixel ? "missing-satellite" :
            !raw || observedAtMs===null || !finite(asOfMs) || !finite(validTimeMs) ||
                !finite(maxAgeMs) || maxAgeMs<0 ? "invalid-satellite" :
            observedAtMs>asOfMs || ageMs<0 || (receivedAtMs!==null &&
                (receivedAtMs>asOfMs || receivedAtMs<observedAtMs)) ? "satellite-not-yet-available" :
            Math.max(ageMs,asOfMs-observedAtMs)>maxAgeMs ? "stale-satellite" : null;
        const fields = pixel?.validity ?? {};
        const mask = fields.mask === true && ["clear","cloudy"].includes(pixel.mask) ? pixel.mask : null;
        const topKm = mask === "cloudy" && fields.top === true &&
            finite(pixel.topKm) && pixel.topKm >= 0 ? pixel.topKm : null;
        const offset = pixel?.parallax;
        const corrected = raw && topKm !== null && finite(offset?.eastKm) && finite(offset?.northKm) &&
            typeof offset.method === "string" && offset.method ?
            coordinate(geometry?.destination(raw,offset.eastKm,offset.northKm)) : null;
        const useCorrection = placement === "corrected" && corrected !== null;
        const depth = mask === "cloudy" && fields.opticalDepth === true ? opticalDepth(pixel.opticalDepth) : null;
        return {usable:reason===null && mask!==null, reason:reason ?? (mask===null?"missing-satellite-mask":null),
            raw, corrected, position:useCorrection ? corrected : raw, placement:useCorrection ? "corrected" : "raw",
            requestedPlacement:placement, correction:corrected ? {...offset} : null,
            observedAtMs, receivedAtMs, ageMs, mask, cloudTopKm:topKm, columnOpticalDepth:depth,
            phase:mask==="cloudy" && fields.phase===true ? pixel.phase ?? null : null,
            motion:fields.motion===true ? motion(pixel.motion) : null,
            validity:{mask:mask!==null,top:topKm!==null,opticalDepth:depth!==null,
                phase:mask==="cloudy" && fields.phase===true && pixel.phase!=null,
                motion:fields.motion===true && motion(pixel.motion)!==null},
            provenance:pixel?.provenance ?? null};
    }

    function gridGeometry(grid, origin, geometry) {
        const observer=coordinate(origin);
        const maskAt=grid.definition.fields.cloudMask.units==="1" ?
            index=>grid.value("cloudMask",index) : ()=>null;
        const topAt=grid.definition.fields.cloudTop?.units==="m" ?
            index=>grid.value("cloudTop",index) : ()=>null;
        function cell(index) {
            const raw=grid.position(index);
            if (!raw) return null;
            const mask=maskAt(index);
            const occupancy=mask===0 || mask===1 ? mask : null;
            const height=topAt(index);
            const retrievedTopMetres=finite(height) && height>0 ? height : null;
            const cloudTopMetres=occupancy===1 ? retrievedTopMetres : null;
            const relative=observer ? geometry.horizontal(observer,raw) : null;
            const distanceKm=relative?.distanceKm ?? null;
            const separated=distanceKm>1e-8;
            return {index,raw,occupancy,retrievedTopMetres,cloudTopMetres,distanceKm,
                bearing:separated ? relative.bearing : null,
                topElevation:cloudTopMetres!==null && distanceKm!==null ?
                    separated ? geometry.elevation(distanceKm,cloudTopMetres/1000) : 90 : null};
        }
        function summarize(bounds,maxCells) {
            const indices=grid.subset(bounds,maxCells);
            let known=0, cloudy=0, cloudyWithTop=0;
            for (const index of indices) {
                const mask=maskAt(index);
                if (mask!==0 && mask!==1) continue;
                known++;
                if (mask===1) {
                    cloudy++;
                    if (topAt(index)>0) cloudyWithTop++;
                }
            }
            return {cells:indices.size,known,cloudy,cloudyWithTop,
                occupancy:known ? cloudy/known : null};
        }
        return Object.freeze({placement:"raw",cell,at:point=>cell(grid.cellAt(point)),summarize});
    }

    function snapshot(inputs, {bands, geometry, satellitePixel, satellitePixels, satellitePolicy, status,
        gridEvidence, gridPolicy, gridStatus} = {}) {
        const base = forecast(inputs,bands);
        const policy = {...satellitePolicy,asOfMs:inputs.asOfMs,validTimeMs:inputs.validTimeMs,geometry};
        const observations = satellitePixels ?? (satellitePixel ? [satellitePixel] : []);
        const satelliteObservations = observations.map(pixel=>satellite(pixel,policy));
        const replayAtMs=gridPolicy?.replayAtMs;
        const satelliteGrid = gridEvidence?.view({validTimeMs:replayAtMs??inputs.validTimeMs,asOfMs:replayAtMs??inputs.asOfMs,
            maxAgeMs:gridPolicy?.maxAgeMs,fieldMaxAgeMs:gridPolicy?.fieldMaxAgeMs}) ?? null;
        return {...base,satellite:satelliteObservations[0] ?? satellite(null,policy),satelliteObservations,
            satelliteStatus:status ?? null,satelliteGrid,satelliteGridStatus:gridStatus ?? null,
            satelliteGeometry:satelliteGrid ? gridGeometry(satelliteGrid,inputs.location,geometry) : null,satelliteReplayAtMs:replayAtMs,
            evidenceMode:satelliteGrid?.usable || satelliteObservations.some(pixel=>pixel.usable) ?
                "forecast-with-satellite":"forecast-only"};
    }

    // The existing spherical path splitter supplies finite length, including at
    // zero elevation. Only regional samples with spatial support enter the path.
    function ray(snapshot, {origin=snapshot.origin, azimuth, elevation, heightKm=0,
        limitKm=Infinity, wavelengthNm=null, domain="observer-to-sun"}, {segments, geometry}) {
        const settings = {origin,azimuth,elevation,heightKm,limitKm:number(limitKm),wavelengthNm,domain,
            evidenceSource:"regional-forecast"};
        if (!coordinate(origin) || ![azimuth,elevation,heightKm].every(finite) ||
            Math.abs(elevation)>90 || heightKm<0 || !(limitKm>0)) {
            return {...settings,state:"missing-geometry",transmission:null,intersections:[]};
        }
        const path = segments(heightKm,elevation,limitKm);
        if (path.blocked) return {...settings,state:"earth-blocked",transmission:[0,0],intersections:[]};
        let lowerTau=0, upperTau=0, unresolved=false;
        const intersections = path.parts.map(part=>{
            const target = geometry.destination(origin,part.distanceKm*Math.sin(azimuth*rad),
                part.distanceKm*Math.cos(azimuth*rad));
            let nearest=null, distanceKm=Infinity;
            for (const column of snapshot.columns) {
                if (column.supportKm===null) continue;
                const distance = geometry.horizontal(target,column.position).distanceKm;
                if (distance<=column.supportKm && distance<distanceKm) {
                    nearest=column;
                    distanceKm=distance;
                }
            }
            const layer = nearest?.layers.find(layer=>layer.id===part.layer);
            const depth = wavelengthNm !== null && layer?.opticalDepth?.wavelengthNm===wavelengthNm ?
                layer.opticalDepth : null;
            const scale = layer ? part.weightKm/(layer.altitude.topKm-layer.altitude.baseKm) : null;
            const bounded = layer?.occupancy===0 || depth?.upper===0;
            const slantOpticalDepth = bounded ? [0,0] : depth ?
                [layer.occupancy===1 ? depth.lower*scale : 0, depth.upper*scale] : null;
            if (slantOpticalDepth) {
                lowerTau+=slantOpticalDepth[0];
                upperTau+=slantOpticalDepth[1];
            } else unresolved=true;
            return {...part,position:target,columnId:nearest?.id ?? null,supportDistanceKm:number(distanceKm),
                slantOpticalDepth,reason:!layer?"missing-spatial-support":
                    !slantOpticalDepth?(layer.opticalDepth ? "wavelength-mismatch-or-unselected" : "missing-conditional-optics"):null};
        });
        return {...settings,state:unresolved?"unresolved":"bounded",
            transmission:[unresolved?0:Math.exp(-upperTau),Math.exp(-lowerTau)],intersections};
    }

    function illumination(path, {clearAirDirect=null, diffuse=null} = {}) {
        return {cloudTransmission:path.transmission,clearAirDirect,
            direct:finite(clearAirDirect) && path.transmission ?
                path.transmission.map(value=>clearAirDirect*value) : null,
            diffuse, scatteredRadiance:null};
    }

    function diagnose(inputs, solar, satelliteOptions = {}) {
        const geometry = directionalSky;
        const evidence = snapshot(inputs,{...satelliteOptions,bands:sunsetIntegrated.layerBands,geometry});
        // Preserve the supplied spectral basis. A mixed set requires explicit
        // selection because this model has no spectral conversion.
        const wavelengths = new Set(evidence.columns.flatMap(column=>column.layers
            .map(layer=>layer.opticalDepth?.wavelengthNm).filter(finite)));
        const requested = satelliteOptions.wavelengthNm;
        const wavelengthNm = finite(requested) && requested>0 ? requested :
            wavelengths.size===1 ? wavelengths.values().next().value : null;
        const path = ray(evidence,{azimuth:solar.azimuth,elevation:solar.altitude,wavelengthNm},
            {geometry,segments:sunsetIntegrated.segments});
        const satelliteObserver=evidence.satelliteGeometry?.at(evidence.origin) ?? null;
        return {evidence, satelliteObserver, path, illumination:illumination(path)};
    }

    function sunsetSample(record, row) {
        const {prediction,location} = record;
        const regional = row.directional ? {...row.directional,points:(row.directional.cells ?? []).map(cell=>
            ({...prediction.directionalColumns?.[cell.id],...cell}))} : null;
        return diagnose({location,validTimeMs:row.instantMs,asOfMs:prediction.asOfMs,
            local:archivedColumn(row.localWeather),regional},row.sun);
    }

    function compareSunset(record,row) {
        const {evidence,path} = sunsetSample(record,row);
        const rays = row.disk?.rays ?? [];
        const weight = rays.reduce((total,ray)=>total+ray.weight,0);
        const established = {transmission:weight>0 ? [0,1].map(fallback=>rays.reduce((total,ray)=>
            total+ray.weight*(ray.path.transmission ?? fallback),0)/weight) : null,
            coverage:finite(row.disk?.unsupportedPathFraction) ? 1-row.disk.unsupportedPathFraction : null,
            source:row.directional ? [row.directional.provider,row.directional.product].filter(Boolean).join(" ") : null,
            reasons:row.disk?.reasons ?? []};
        const required = path.intersections.reduce((total,part)=>total+part.weightKm,0);
        const supported = path.intersections.reduce((total,part)=>total+(part.columnId!==null?part.weightKm:0),0);
        const missingOpticsKm = path.intersections.reduce((total,part)=>total+
            (part.reason && part.columnId!==null?part.weightKm:0),0);
        const supportedIds = new Set(path.intersections.map(part=>part.columnId));
        const source = [...new Set(evidence.columns.filter(column=>supportedIds.has(column.id)).map(column=>
            [column.provenance.provider,column.provenance.product].filter(Boolean).join(" ")).filter(Boolean))].join(", ");
        return {established,experimental:{transmission:path.transmission,coverage:required?supported/required:null,
            missingOpticsKm,source,wavelengthNm:path.wavelengthNm,state:path.state,
            reasons:[...new Set([evidence.fallbackReason,...path.intersections.map(part=>part.reason)].filter(Boolean))]}};
    }

    function sunsetReport(record) {
        if (!record?.prediction) return null;
        const {prediction,location,id,kind} = record;
        return {version,recordId:id,recordKind:kind,baselineVersion:prediction.version,
            timeline:prediction.timeline.map(row=>sunsetSample(record,row))};
    }

    return Object.freeze({version,weatherColumn,archivedColumn,renderCoverage,forecast,satellite,
        snapshot,ray,illumination,diagnose,compareSunset,sunsetReport});
})();
