// CP5B.2 uses forecast geometry and unexposed Lab 7C quantities only.
const sunsetIntegrated = (() => {
    const version = "integrated-candidate-2.0.0";
    const R = 6371, rad = Math.PI/180, minute = 60000, step = 5*minute;
    const layers = [["low",.4,1.8],["mid",2.8,5.5],["high",7,10]];
    const gap = (a,b) => Math.abs(((a-b+540)%360+360)%360-180);
    const y = ([r,g,b]) => .2126*r+.7152*g+.0722*b;
    const sum = values => values.reduce((total,value)=>total+value,0);
    const finite = Number.isFinite;
    const evidence = (state,...reasons) => ({state,reasons});
    const zoneFor = beach => beach.territory === "azores" || (beach.latitude>=36 && beach.latitude<=40 &&
        beach.longitude>=-32 && beach.longitude<=-24.5) ? "Atlantic/Azores" : beach.timeZone || "Europe/Lisbon";

    function eventAt(beach,time) {
        if (!beach) return null;
        const event = sunsetPrediction.eventAt({...beach,timeZone:zoneFor(beach)},time);
        return event && {...event,id:event.id.replace(sunsetPrediction.version,version)};
    }

    // Distances are along a straight ray. Split at every spherical layer boundary.
    function segments(height,elevation,limit=Infinity) {
        const radius = R+height, angle = elevation*rad;
        const along = radius*Math.sin(angle), tangent = radius*Math.cos(angle);
        const roots = shell => {
            const discriminant = (R+shell)**2-tangent**2;
            if (discriminant<0) return [];
            const delta = Math.sqrt(discriminant);
            return [-along-delta,-along+delta];
        };
        const ground = roots(0).find(distance=>distance>1e-6);
        if (elevation<0 && (height===0 || ground<limit)) return {blocked:true,parts:[]};
        const cuts = [0,...layers.flatMap(([,base,top])=>[...roots(base),...roots(top)])
            .filter(distance=>distance>0 && distance<limit),...(finite(limit)?[limit]:[])].sort((a,b)=>a-b);
        const parts = [];
        for (let i=1;i<cuts.length;i++) {
            const length = cuts[i]-cuts[i-1];
            if (length<=0) continue;
            const distance = (cuts[i]+cuts[i-1])/2;
            const altitude = Math.hypot(radius+distance*Math.sin(angle),distance*Math.cos(angle))-R;
            const layer = layers.find(([,base,top])=>altitude>=base && altitude<=top)?.[0];
            if (!layer) continue;
            const count = Math.ceil(length/6);
            for (let j=0;j<count;j++) {
                const mid = cuts[i-1]+length*(j+.5)/count;
                const arc = Math.atan2(mid*Math.cos(angle),radius+mid*Math.sin(angle));
                parts.push({layer,distanceKm:R*arc,weightKm:length/count});
            }
        }
        return {blocked:false,parts};
    }

    function pool(model) {
        // The feed exposes returned grid centres, with no separate native grid index.
        const cells = new Map();
        for (const point of model?.points??[]) {
            const id = [model.provider,model.product,point.latitude,point.longitude].join("/");
            if (!cells.has(id)) cells.set(id,{...point,id});
        }
        return [...cells.values()];
    }

    function locate(target,points) {
        let nearest=null, distanceKm=Infinity;
        for (const point of points) {
            const distance=directionalSky.horizontal(target,point).distanceKm;
            if (distance<distanceKm) { nearest=point; distanceKm=distance; }
        }
        return {distanceKm:finite(distanceKm)?distanceKm:null,
            point:distanceKm<=nearest?.supportKm?nearest:null};
    }

    function destination(origin,bearing,distance) {
        return directionalSky.destination(origin,distance*Math.sin(bearing*rad),distance*Math.cos(bearing*rad));
    }

    function corridor(origin,bearing,height,elevation,points,limit) {
        const {blocked,parts} = segments(height,elevation,limit);
        if (blocked) return {transmission:0,state:"supported",classification:"earth-blocked",
            requiredKm:0,unsupportedKm:0,maximumSupportDistanceKm:null,cells:[]};
        const used = new Map();
        let unsupportedKm=0, supportedKm=0, cloudEvidenceKm=0, maximumSupportDistanceKm=null;
        let nearestColumnDistanceKmWeighted=0, comparedKm=0;
        for (const part of parts) {
            const {point,distanceKm}=locate(destination(origin,bearing,part.distanceKm),points);
            if (distanceKm!==null) {
                nearestColumnDistanceKmWeighted+=distanceKm*part.weightKm;
                comparedKm+=part.weightKm;
            }
            const cover=point?.cover?.[part.layer], tau=point?.opticalDepth?.[part.layer];
            const optical=typeof tau==="number" && tau>=0;
            if (!finite(cover) && !optical) { unsupportedKm+=part.weightKm; continue; }
            supportedKm+=part.weightKm;
            maximumSupportDistanceKm=Math.max(maximumSupportDistanceKm??0,distanceKm);
            if (cover>0 || tau>0) cloudEvidenceKm+=part.weightKm;
            used.set(point.id+"/"+part.layer,optical?Math.exp(-tau):cover===0?1:null);
        }
        const values=[...used.values()];
        const transmission=values.includes(0)?0:unsupportedKm>0||values.includes(null)?null:
            values.reduce((product,value)=>product*value,1);
        return {transmission,state:transmission!==null?"supported":supportedKm?"conditional":"unknown",
            classification:transmission===1?"clear-in-model":transmission!==null?"optical-obstruction":
                cloudEvidenceKm?"intersecting-cloud-cover":"unresolved",
            requiredKm:supportedKm+unsupportedKm,supportedKm,unsupportedKm,cloudEvidenceKm,
            maximumSupportDistanceKm,
            meanNearestColumnDistanceKm:comparedKm?nearestColumnDistanceKmWeighted/comparedKm:null,
            cells:[...used.keys()]};
    }

    function solarDisk(beach,sun,points,selection,reference) {
        // Constant standard horizon refraction for limb visibility. Straight
        // cloud rays use the resulting apparent angles as a sensitivity proxy.
        const centre=sun.altitude+34/60, radius=16/60;
        const offset=Math.max(-1,Math.min(1,centre/radius));
        const fraction=(Math.acos(-offset)+offset*Math.sqrt(1-offset**2))/Math.PI;
        if (fraction===0) return {visibleFraction:0,...evidence("not applicable","sea-horizon-occultation")};
        const rays=[];
        const bottom=Math.max(-centre,-radius);
        for (let i=0;i<8;i++) {
            const vertical=bottom+(radius-bottom)*(i+.5)/8;
            const halfWidth=Math.sqrt(radius**2-vertical**2);
            for (const side of [-.75,-.25,.25,.75]) {
                const elevation=centre+vertical;
                const azimuth=sun.azimuth+side*halfWidth/Math.cos(centre*rad);
                const path=corridor(beach,azimuth,0,elevation,points);
                const rgb=selection && atmosphericSkyAppearance.sampleMatchedSolarRgb(elevation-34/60,selection);
                rays.push({weight:halfWidth,path,luminance:rgb?y(rgb):null});
            }
        }
        const weight=sum(rays.map(ray=>ray.weight));
        const mean=key=>sum(rays.map(ray=>ray.weight*key(ray)))/weight;
        const clear=selection?mean(ray=>ray.luminance):null;
        const resolved=rays.every(ray=>ray.path.transmission!==null);
        const supported=rays.some(ray=>ray.path.supportedKm>0);
        const lower=selection?fraction*mean(ray=>ray.luminance*(ray.path.transmission??0)):null;
        const upper=selection?fraction*mean(ray=>ray.luminance*(ray.path.transmission??1)):null;
        const zenith=selection && atmosphericSkyAppearance.sampleMatchedSolarRgb(90,selection);
        const sky=selection && reference && atmosphericSkyLut.sampler(reference,sun.altitude,selection,{linearSolar:true});
        const annulus=sky && Array.from({length:16},(_,i)=>{
            const angle=i*Math.PI/8, elevation=sun.altitude+.5*Math.sin(angle);
            return elevation>0?y(sky.rgb([0,0,0],sky.row(elevation),sky.column(.5*Math.cos(angle)))):null;
        }).filter(finite);
        const background=annulus?.length?sum(annulus)/annulus.length:null;
        return {visibleFraction:fraction,clearAirMeanLuminance:clear,
            clearAirTransmissionRelativeToZenith:clear!==null && zenith && y(zenith)>0?clear/y(zenith):null,
            clearAirAnnularBackgroundY:background,
            clearAirContrast:clear!==null && background>0?(clear-background)/background:null,
            cloudObstruction:resolved?rays.every(ray=>ray.path.transmission===1)?"clear-in-model":"optical-obstruction":
                rays.some(ray=>ray.path.cloudEvidenceKm>0)?"intersecting-cloud-cover":"unresolved",
            visibleDiskMeanLuminance:resolved && lower!==null?lower/fraction:null,
            integratedContribution:resolved?lower:null,conditionalContributionBounds:selection?[lower,upper]:null,
            units:"matched solar LUT luminance units; contribution weighted by full-disk area",
            unsupportedPathFraction:mean(ray=>ray.path.requiredKm?ray.path.unsupportedKm/ray.path.requiredKm:0),
            ...evidence(resolved?(selection && !selection.unsupported?"supported":"conditional"):
                supported?"conditional":"unknown",...(resolved?[]:["cloud-transmission-unresolved"]),
                ...(selection?.unsupported?["aod-outside-lut"]:[]),...(!selection?["missing-aod"]:[])),
            assumptions:["sea horizon","34 arcmin refraction for visibility","16 arcmin solar radius","straight cloud rays"],
            rays};
    }

    function chromaticity([r,g,b]) {
        const x=.4124564*r+.3575761*g+.1804375*b;
        const z=.0193339*r+.119192*g+.9503041*b;
        const luminance=y([r,g,b]), denominator=x+15*luminance+3*z;
        return denominator>0?[4*x/denominator,9*luminance/denominator]:null;
    }

    function colours(reference,sun,selection) {
        if (!reference || !selection) return evidence("unknown",!selection?"missing-aod":"missing-lut");
        const sample=atmosphericSkyLut.sampler(reference,sun.altitude,selection,{linearSolar:true});
        const daylight=atmosphericSkyLut.sampler(reference,10,selection,{linearSolar:true});
        const neutral=[.19783,.46832], axis=[.30-neutral[0],.53-neutral[1]];
        const norm=Math.hypot(...axis), axisSolar=reference.manifest.axes.solar;
        const bins=[];
        for (let lo=0;lo<90;lo+=5) for (let az=-175;az<180;az+=10) {
            const elevation=lo+2.5;
            if (Math.hypot(elevation-sun.altitude,az*Math.cos(elevation*rad))<.27) continue;
            const row=sample.row(elevation), column=sample.column(az);
            const rgb=sample.rgb([0,0,0],row,column);
            const uv=chromaticity(rgb), ordinary=chromaticity(daylight.rgb([0,0,0],row,column));
            if (!uv || !ordinary) continue;
            const luminance=y(rgb), weight=(Math.sin((lo+5)*rad)-Math.sin(lo*rad))/36;
            const delta=Math.hypot(uv[0]-ordinary[0],uv[1]-ordinary[1]);
            const warm=((uv[0]-neutral[0])*axis[0]+(uv[1]-neutral[1])*axis[1])/norm;
            bins.push({az,elevation,weight,uv,luminance,delta,warm});
        }
        if (!bins.length) return evidence("unknown","invalid-lut-radiance");
        const mean=(rows,metric)=>rows.length?sum(rows.map(row=>row.weight*metric(row)))/sum(rows.map(row=>row.weight)):null;
        const centre=[0,1].map(channel=>mean(bins,row=>row.uv[channel]));
        const west=mean(bins.filter(row=>Math.abs(row.az)<=25 && row.elevation<15),row=>row.luminance);
        const opposite=mean(bins.filter(row=>Math.abs(row.az)>=155 && row.elevation<15),row=>row.luminance);
        const extent=mean(bins,row=>Number(row.delta>=.02 && row.luminance>=10));
        const distribution=[...bins].sort((a,b)=>a.luminance-b.luminance);
        const totalWeight=sum(distribution.map(bin=>bin.weight));
        const luminanceQuantiles=[.1,.5,.9].map(quantile=>{
            let weight=0;
            return distribution.find(bin=>(weight+=bin.weight)>=quantile*totalWeight).luminance;
        });
        return {...evidence("conditional","clear-air-sky",
            ...(selection.unsupported?["aod-outside-lut"]:[]),
            ...(sun.altitude<axisSolar[0] || sun.altitude>axisSolar.at(-1)?["solar-elevation-outside-lut"]:[])),
            assumptions:["D65 neutral","same-profile daylight at +10 degrees","experimental extent cutoffs: delta uv 0.02 and Y 10",
                "linear RGB interpolation","5 by 10 degree hemisphere integration bins"],
            daylightRelativeChange:mean(bins,row=>row.delta*row.luminance/(row.luminance+10)),
            warmPotential:[1,10,100].map(y0=>({y0,value:mean(bins,row=>Math.max(0,row.warm)*row.luminance/(row.luminance+y0))})),
            colourDiversity:Math.sqrt(mean(bins,row=>(row.uv[0]-centre[0])**2+(row.uv[1]-centre[1])**2)),
            angularExtentSteradians:extent*sum(bins.map(row=>row.weight))*2*Math.PI,
            directionalContrast:{westY:west,oppositeY:opposite,differenceY:west-opposite},
            luminance:mean(bins,row=>row.luminance),units:"Lab 7C Y; CIE 1976 u-prime/v-prime; steradians",
            meanChromaticity:centre,luminanceQuantiles};
    }

    function illumination(beam,diffuse,foreground,upstream) {
        const direct=beam===null?null:beam===0 || foreground===0 || upstream===0?0:
            foreground===null || upstream===null?null:beam*foreground*upstream;
        return {direct,directBounds:beam===null?null:[direct??0,direct??beam*(foreground??1)*(upstream??1)],
            diffuse:diffuse===null || foreground===null?null:diffuse*foreground,
            diffuseClearAirPotential:diffuse};
    }

    function scenery(beach,sun,points,selection) {
        const records=[];
        const sectors=Array.from({length:24},(_,index)=>({bearing:index*15,required:0,supported:0,
            horizonRequired:0,horizonCloud:0,horizonClear:0}));
        // Panorama requirements are independent of solar azimuth. Coverage
        // counts diagnostic targets, separately from statistics of native cells.
        for (const sector of sectors) for (const distance of [12,25,50,100,150,225,325]) {
            const {point}=locate(destination(beach,sector.bearing,distance),points);
            for (const [layer,,top] of layers) {
                const elevation=directionalSky.elevation(distance,top);
                if (elevation<=0) continue;
                sector.required++;
                if (elevation<=5) sector.horizonRequired++;
                const cover=point?.cover?.[layer];
                if (!finite(cover)) continue;
                sector.supported++;
                if (elevation<=5 && cover>=70) sector.horizonCloud++;
                if (elevation<=5 && cover===0) sector.horizonClear++;
            }
        }
        for (const point of points) {
            const {distanceKm,bearing}=directionalSky.horizontal(beach,point);
            for (const [layer,base,top] of layers) {
                const cover=point.cover?.[layer];
                const topElevation=directionalSky.elevation(distanceKm,top);
                if (!finite(cover) || topElevation<=0 || distanceKm<.01 || distanceKm>360) continue;
                const bottomElevation=Math.max(0,directionalSky.elevation(distanceKm,base));
                const radiansWide=2*Math.atan2(point.supportKm,distanceKm);
                const area=radiansWide*(Math.sin(topElevation*rad)-Math.sin(bottomElevation*rad))*cover/100;
                const height=(base+top)/2;
                const elevation=directionalSky.elevation(distanceKm,height);
                const length=Math.hypot((R+height)*Math.cos(distanceKm/R)-R,(R+height)*Math.sin(distanceKm/R));
                const centre={id:point.id,layer,cover,distanceKm,bearing,height,area,latitude:point.latitude,
                    longitude:point.longitude,areaWeightKm2:Math.PI*point.supportKm**2};
                if (cover>0 && elevation>=0) {
                    const local=SunsetAppearance.cloudSun(sun.altitude,sun.azimuth,bearing,distanceKm,height);
                    const fraction=Math.max(-1,Math.min(1,local.limb/(16/60)));
                    const visible=(Math.acos(-fraction)+fraction*Math.sqrt(1-fraction*fraction))/Math.PI;
                    // E3 supplies the local solar elevation. Use geographic
                    // azimuth at the cloud for the independent upstream path.
                    const foreground=corridor(beach,bearing,0,elevation,points,length);
                    const upstream=visible===0?null:corridor(point,sun.azimuthAt(point),height,
                        visible<1?(local.local+16/60-local.dip)/2:local.local,points);
                    const light=selection?atmosphericCloudLight.calculate(sun.altitude,sun.azimuth,bearing,
                        distanceKm,height,selection.effectiveAod):null;
                    const beam=visible===0?0:light?area*visible*y(light.sunlight.map((value,i)=>value*light.observer[i])):null;
                    const diffuse=light?.diffuse?area*(light.diffuse.upper[1]+light.diffuse.lower[1])/2*light.observer[1]:null;
                    Object.assign(centre,{earthVisibleSolarFraction:visible,foreground,upstream,
                        clearAirDirectPotential:beam,...illumination(beam,diffuse,foreground.transmission,
                            visible===0?0:upstream.transmission)});
                }
                records.push(centre);
            }
        }
        const byLayer=layers.map(([layer])=>{
            const rows=records.filter(row=>row.layer===layer);
            const differences=rows.flatMap((row,i)=>rows.slice(i+1).filter(neighbor=>
                directionalSky.horizontal(row,neighbor).distanceKm<=35).map(neighbor=>Math.abs(row.cover-neighbor.cover)));
            return {layer,uniqueCells:rows.length,coverPercent:rows.length?
                sum(rows.map(row=>row.cover*row.areaWeightKm2))/sum(rows.map(row=>row.areaWeightKm2)):null,
                neighbourVariationPercent:differences.length?sum(differences)/differences.length:null};
        });
        const supported=sum(sectors.map(sector=>sector.supported)), required=sum(sectors.map(sector=>sector.required));
        const covers=byLayer.map(layer=>layer.coverPercent);
        const total=sum(covers), proportions=covers.filter(cover=>cover>0).map(cover=>cover/total);
        const evaluated=records.filter(row=>row.foreground);
        const lit=evaluated.filter(row=>finite(row.clearAirDirectPotential));
        const cloudless=records.length>0 && supported===required && covers.every(cover=>cover===0);
        const direct=lit.length && lit.length===evaluated.length?
            sum(lit.map(row=>row.clearAirDirectPotential)):cloudless?0:null;
        const diffuse=evaluated.filter(row=>finite(row.diffuseClearAirPotential));
        const horizonPairs=predicate=>sectors.flatMap((sector,index)=>{
            const next=sectors[(index+1)%sectors.length];
            return predicate(sector) && predicate(next)?[[sector.bearing,next.bearing]]:[];
        });
        return {...evidence(records.length?supported===required?"supported":"conditional":"unknown",
            ...(supported<required?["incomplete-panorama-support"]:[]),"coarse-model-cells"),
            assumptions:["representative cloud height bands","angular footprint overlap unresolved","no resolved texture",
                "E3 cloud light at representative layer midpoint","no optical depth inferred from cover"],
            units:"percent cover, kilometres, steradians, relative E3 illumination × steradians",
            supportedTargets:supported,requiredTargets:required,sectors,byLayer,records,
            horizonBankBearingPairs:horizonPairs(sector=>sector.horizonCloud>0),
            horizonGapBearingPairs:horizonPairs(sector=>sector.horizonRequired>0 &&
                sector.horizonClear===sector.horizonRequired),
            altitudeDiversity:covers.every(finite) && total>0?-sum(proportions.map(p=>p*Math.log(p)))/Math.log(3):null,
            layeringPotential:covers.filter(cover=>cover>=20).length,
            directPotential:direct,diffusePotential:diffuse.length && diffuse.length===evaluated.length?
                sum(diffuse.map(row=>row.diffuseClearAirPotential)):cloudless?0:null,
            angularFootprintProxy:records.length?sum(records.map(row=>row.area)):null,
            layerIllumination:layers.map(([layer])=>({layer,
                samples:lit.filter(row=>row.layer===layer).map(row=>({cell:row.id,
                    direct:row.clearAirDirectPotential,diffuse:row.diffuseClearAirPotential}))}))};
    }

    function temporal(samples,metric,{log=false,absoluteThreshold=null}={}) {
        const rows=samples.map(row=>({time:row.instantMs,value:metric(row)}));
        const peak=rows.reduce((best,row)=>finite(row.value) && (!best || row.value>best.value)?row:best,null);
        if (!peak) return evidence("unknown","no-supported-trace");
        const threshold=absoluteThreshold??peak.value/2, intervals=[];
        let integral=0, coveredMs=0, active=null;
        for (let i=1;i<rows.length;i++) {
            const a=rows[i-1], b=rows[i], span=b.time-a.time;
            if (!finite(a.value)||!finite(b.value)||span<=0||span>step) {active=null;continue;}
            coveredMs+=span;
            integral+=(a.value+b.value)/2*span/minute;
            const aboveA=a.value>=threshold && a.value>0, aboveB=b.value>=threshold && b.value>0;
            if (!aboveA && !aboveB) {active=null;continue;}
            let crossing=null;
            if (aboveA!==aboveB) {
                const scale=log && a.value>0 && b.value>0 && threshold>0?Math.log:value=>value;
                crossing=a.time+span*(scale(threshold)-scale(a.value))/(scale(b.value)-scale(a.value));
            }
            if (!active) {
                active={startMs:aboveA?a.time:crossing,endMs:null,startCensored:aboveA,endCensored:true};
                intervals.push(active);
            }
            active.endMs=aboveB?b.time:crossing;
            active.endCensored=aboveB;
            if (!aboveB) active=null;
        }
        return {...evidence("conditional","experimental-physical-threshold"),peak,threshold,
            thresholdMethod:absoluteThreshold===null?"half sampled peak":"fixed diagnostic threshold",
            crossingInterpolation:log?"log positive values; linear fallback":"linear",
            integralValueMinutes:integral,coveredMinutes:coveredMs/minute,
            delayedPeakMinutes:(peak.time-rows[0].time)/minute,intervals,
            persistenceMinutes:sum(intervals.map(interval=>(interval.endMs-interval.startMs)/minute))};
    }

    function reconstructionWindow(beach,event) {
        let left=event.sunsetMs, right=left+180*minute;
        if (sunsetPrediction.sunAt(beach,right,event.zone).altitude>-12) {
            return {startMs:event.sunsetMs-60*minute,endMs:right,hasNauticalEnd:false};
        }
        while (right-left>1000) {
            const middle=Math.floor((left+right)/2);
            if (sunsetPrediction.sunAt(beach,middle,event.zone).altitude>-12) left=middle;
            else right=middle;
        }
        return {startMs:event.sunsetMs-60*minute,endMs:Math.round(right),hasNauticalEnd:true};
    }

    function evaluate(inputs) {
        const {beach,event,regionalAt}=inputs;
        const reconstruction=inputs.reconstruction;
        const window=reconstructionWindow(beach,event);
        const times=[];
        for(let time=window.startMs;time<window.endMs;time+=step) times.push(time);
        times.push(window.endMs);
        const rows=times.map(instantMs=>{
            const solar=sunsetPrediction.sunAt(beach,instantMs,event.zone);
            const cams=inputs.localInputs?.aerosolAt(instantMs)??reconstruction?.aerosolAt(instantMs)??
                sampleHourlyAerosol(inputs.aerosol,instantMs,inputs.asOfMs);
            const localWeather=inputs.localInputs?.weatherAt(instantMs)??reconstruction?.weatherAt(instantMs);
            return {instantMs,sun:{altitude:solar.altitude,azimuth:solar.azimuth},
                cams,selection:finite(cams.aod)?atmosphericSkyLut.select(cams.aod):null,
                visibilityMetres:localWeather?.visibility?.value??
                    (localWeather?null:sunsetResearch.visibilityAt(inputs.weather,beach,instantMs)),localWeather};
        });
        const columnRegistry=new Map();
        const timeline=rows.map(row=>{
            const {instantMs,cams,selection}=row;
            const sun={...row.sun,azimuthAt:point=>sunsetPrediction.sunAt(point,instantMs,event.zone).azimuth};
            const candidate=regionalAt(instantMs)?.directionalModel;
            const model=candidate && candidate.initializedAtMs<=Math.min(inputs.asOfMs,instantMs) &&
                candidate.receivedAtMs<=inputs.asOfMs?candidate:null;
            const points=pool(model);
            for (const {id,latitude,longitude,supportKm} of points) {
                columnRegistry.set(id,{latitude,longitude,supportKm});
            }
            return {instantMs,sun:row.sun,cams,selection,visibilityMetres:row.visibilityMetres,
                localWeather:row.localWeather,
                timeStatus:reconstruction?(instantMs>inputs.asOfMs?"forecast-only-or-pending":"elapsed"):undefined,
                observations:reconstruction?.observationsAt(instantMs),
                disk:solarDisk(beach,sun,points,selection,inputs.reference),
                atmosphere:colours(inputs.reference,sun,selection),
                scenery:scenery(beach,sun,points,selection),
                directional:model?{provider:model.provider,product:model.product,initializedAtMs:model.initializedAtMs,
                    validTimeMs:model.validTimeMs,receivedAtMs:model.receivedAtMs,
                    publishedAtMs:model.publishedAtMs,sources:model.sources,
                    cells:points.map(({id,cover,lowerValidTimeMs,upperValidTimeMs,source})=>
                        ({id,cover,lowerValidTimeMs,upperValidTimeMs,source}))}:null,
                directionalReason:model?null:regionalAtmosphere.supportsMainland(beach)?
                    "regional-run-or-time-bracket-unavailable":"outside-mainland-icon-domain"};
        });
        for (let i=1;i<timeline.length;i++) {
            const left=timeline[i-1].atmosphere, right=timeline[i].atmosphere;
            right.temporalChangePerMinute=finite(left.daylightRelativeChange) && finite(right.daylightRelativeChange)?
                (right.daylightRelativeChange-left.daylightRelativeChange)*minute/(timeline[i].instantMs-timeline[i-1].instantMs):null;
        }
        const post=timeline.filter(row=>row.instantMs>=event.sunsetMs);
        const trace=(metric,options)=>temporal(post,metric,options);
        const intervals=read=>timeline.slice(1).flatMap((right,index)=>{
            const left=timeline[index], state=read(left);
            return state===read(right) && ["supported","conditional"].includes(state)?
                [{startMs:left.instantMs,endMs:right.instantMs,state}]:[];
        });
        return {version,event,asOfMs:inputs.asOfMs,timeline,lutVersion:inputs.reference?.manifest.version??null,
            timelineWindow:window,reconstructionWindow:reconstruction?window:undefined,
            reconstructionVersion:reconstruction?"atmospheric-reconstruction-1.0.0":undefined,
            directionalColumns:Object.fromEntries(columnRegistry),
            evidenceIntervals:{disk:intervals(row=>row.disk.state),sky:intervals(row=>row.atmosphere.state),
                scenery:intervals(row=>row.scenery.state)},
            afterglow:{
                atmosphere:trace(row=>row.atmosphere.warmPotential?.[1].value),
                atmosphericExtent:trace(row=>row.atmosphere.angularExtentSteradians),
                westernLuminance:trace(row=>row.atmosphere.directionalContrast?.westY,{log:true}),
                cloudDirect:trace(row=>row.scenery.directPotential),
                cloudDiffuse:trace(row=>row.scenery.diffusePotential),
                cloudExtent:trace(row=>row.scenery.angularFootprintProxy)},
            support:{atmosphericSamples:timeline.filter(row=>finite(row.atmosphere.luminance)).length,
                directionalSamples:timeline.filter(row=>row.scenery.records.length>0).length,
                totalSamples:timeline.length}};
    }

    return Object.freeze({version,layerBands:Object.freeze(layers.map(layer=>Object.freeze([...layer]))),zoneFor,eventAt,reconstructionWindow,evaluate,pool,segments,corridor,solarDisk,colours,scenery,temporal,illumination});
})();
