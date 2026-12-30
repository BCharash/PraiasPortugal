// Interpret physical evidence without changing either prediction model.
const sunsetInterpretation = (() => {
    const finite=Number.isFinite, cadence=300000;
    const warm=row=>row.atmosphere?.warmPotential?.find(item=>item.y0===10)?.value;
    const extent=row=>row.atmosphere?.angularExtentSteradians;
    const west=row=>row.atmosphere?.directionalContrast?.westY;
    const direct=row=>row.scenery?.directPotential;
    const diffuse=row=>row.scenery?.diffusePotential;
    const cover=(row,layer)=>row.scenery?.byLayer?.find(item=>item.layer===layer)?.coverPercent;
    const positive=(row,metric)=>metric(row)>0;
    const usable=row=>row.timeStatus!=="forecast-only-or-pending";
    const peak=(rows,metric)=>rows.reduce((best,row)=>finite(metric(row)) &&
        (!best || metric(row)>metric(best))?row:best,null);

    function pathEvidence(row) {
        const disk=row.disk;
        if (!(disk?.visibleFraction>0)) return null;
        const rays=disk.rays?.map(ray=>ray.path)??[];
        return {
            clear:disk.cloudObstruction==="clear-in-model" || rays.some(path=>path.transmission===1 && path.unsupportedKm===0),
            cloud:disk.cloudObstruction==="intersecting-cloud-cover" || disk.cloudObstruction==="optical-obstruction" ||
                rays.some(path=>path.cloudEvidenceKm>0),
            gap:disk.unsupportedPathFraction>0 || (!rays.length && disk.state==="unknown"),
            unresolved:disk.reasons?.includes("cloud-transmission-unresolved") ||
                rays.some(path=>path.transmission===null)
        };
    }

    function bands(rows,match) {
        const results=[];
        let active=null;
        for (const row of rows) {
            if (!match(row)) { active=null; continue; }
            if (!active || row.instantMs-active.end>cadence) {
                active={start:row.instantMs,end:row.instantMs};
                results.push(active);
            }
            active.end=row.instantMs;
        }
        return results;
    }

    const layers=["low","mid","high"];
    const compass=[
        ["north","norte"],["north-east","nordeste"],["east","este"],["south-east","sudeste"],
        ["south","sul"],["south-west","sudoeste"],["west","oeste"],["north-west","noroeste"]
    ];
    const sector=bearing=>Math.round((bearing+360)/45)%8;
    const angularDistance=(a,b)=>Math.abs(((a-b+540)%360)-180);

    function mainSector(row) {
        const weight=Array(8).fill(0);
        for (const cell of row?.scenery?.records??[]) {
            if (finite(cell.bearing) && cell.area>0) weight[sector(cell.bearing)]+=cell.area;
        }
        const maximum=Math.max(...weight);
        return maximum>0 && weight.filter(value=>value===maximum).length===1?weight.indexOf(maximum):null;
    }

    function compact(prediction,portuguese=false) {
        const t=(en,pt)=>portuguese?pt:en;
        const sunset=prediction?.event?.sunsetMs;
        const rows=(Array.isArray(prediction?.timeline)?prediction.timeline:[])
            .filter(row=>finite(row?.instantMs) && usable(row));
        const pre=rows.filter(row=>row.instantMs<sunset);
        const post=rows.filter(row=>row.instantMs>=sunset);
        let clock;
        const time=instant=>{
            clock??=new Intl.DateTimeFormat(t("en-GB","pt-PT"),{timeZone:prediction?.event?.zone,
                hour:"2-digit",minute:"2-digit",hourCycle:"h23"});
            return clock.format(Math.round(instant/cadence)*cadence);
        };
        const when=range=>time(range.start)+(time(range.start)===time(range.end)?"":"–"+time(range.end));
        const paths=pre.filter(row=>pathEvidence(row));
        const intersecting=bands(pre,row=>pathEvidence(row)?.cloud);
        const clear=bands(pre,row=>pathEvidence(row)?.clear);
        const last=paths.at(-1);
        const nearSunset=last && sunset-last.instantMs<=cadence;
        const unresolved=paths.some(row=>{
            const support=pathEvidence(row);
            return support.unresolved || support.gap;
        });
        const horizon=pre.at(-1);
        const towardSun=pairs=>finite(horizon?.sun?.azimuth) && pairs?.some(pair=>
            pair.some(bearing=>angularDistance(bearing,horizon.sun.azimuth)<=15));
        const bank=towardSun(horizon?.scenery?.horizonBankBearingPairs);
        const opening=towardSun(horizon?.scenery?.horizonGapBearingPairs);
        const cloudInDirection=finite(horizon?.sun?.azimuth) &&
            horizon.scenery?.records?.some(cell=>cell.cover>0 && finite(cell.bearing) &&
                angularDistance(cell.bearing,horizon.sun.azimuth)<=15);

        let sun;
        if (intersecting.length) {
            const sustained=paths.length>1 && intersecting.length===1 && paths.every(row=>pathEvidence(row).cloud);
            const timing=intersecting.slice(0,2).map(when).join(t(" and "," e "));
            const alternates=nearSunset && pathEvidence(last).cloud && clear.length && !sustained;
            const geometry=sustained
                ?t(`Clouds cross the Sun’s direction throughout the sampled approach, around ${timing}.`,
                    `Há nuvens na direção do Sol ao longo do período analisado, cerca das ${timing}.`)
                :alternates?t(`There are clear lines of sight around ${when(clear[0])}, with cloud crossing the Sun’s direction around ${timing}.`,
                    `Há trajetos desimpedidos por volta das ${when(clear[0])}, com nuvens na direção do Sol por volta das ${timing}.`)
                :t(`Clouds cross the Sun’s direction around ${timing}${intersecting.length>2?", among other times":""}.`,
                    `Há nuvens na direção do Sol por volta das ${timing}${intersecting.length>2?", entre outros momentos":""}.`);
            const limit=nearSunset && pathEvidence(last).cloud
                ?t("They may hide the Sun before it reaches the sea horizon.",
                    "Poderão ocultar o Sol antes de este chegar ao horizonte marítimo.")
                :clear.length?t(`Some lines of sight are clear around ${when(clear[0])}.`,
                    `Há trajetos desimpedidos por volta das ${when(clear[0])}.`)
                    :t("How much of the disk the clouds will hide is uncertain.",
                        "É incerto quanto do disco solar ficará oculto.");
            sun=geometry+" "+limit;
        } else if (clear.length) {
            sun=t(`There are clear lines of sight to the Sun around ${when(clear.at(-1))}.`,
                `Há trajetos desimpedidos até ao Sol por volta das ${when(clear.at(-1))}.`);
            if (unresolved) sun+=" "+t("Other lines of sight are still uncertain.",
                "Noutros trajetos, a visibilidade continua incerta.");
        } else if (bank || opening) {
            sun=(bank?t("A bank of cloud is indicated low in the direction of sunset.",
                "Prevê-se uma faixa de nuvens junto ao horizonte na direção do pôr do sol."):
                t("There may be an opening low in the direction of sunset.",
                    "Poderá haver uma abertura junto ao horizonte na direção do pôr do sol."))+
                " "+t("The Sun’s exact line of sight is uncertain.","A visibilidade do disco solar continua incerta.");
        } else if (cloudInDirection) {
            sun=t("Clouds are expected towards sunset, though their position across the Sun’s disk is uncertain.",
                "Prevê-se a presença de nuvens na direção do pôr do sol, mas é incerto se passarão à frente do disco solar.");
        } else {
            sun=t("Cloud cover along the Sun’s line of sight is unknown.",
                "Faltam dados sobre as nuvens na linha de visão do Sol.");
        }

        // Hemisphere warmth and low-sky brightness describe different quantities.
        const supportedSky=row=>!row.selection?.unsupported &&
            !row.atmosphere?.reasons?.includes("solar-elevation-outside-lut");
        const skyRows=rows.filter(supportedSky);
        const warmest=peak(skyRows,warm);
        const warmIndex=skyRows.indexOf(warmest);
        const earlier=skyRows[warmIndex-1];
        const later=skyRows[warmIndex+1];
        const bracketsPeak=earlier && later && finite(warm(earlier)) && finite(warm(later)) &&
            warmest.instantMs-earlier.instantMs<=cadence && later.instantMs-warmest.instantMs<=cadence &&
            warm(earlier)<warm(warmest) && warm(later)<warm(warmest);
        const brighterWest=row=>finite(west(row)) && finite(row.atmosphere?.directionalContrast?.oppositeY) &&
            west(row)>row.atmosphere.directionalContrast.oppositeY;
        let sky;
        if (warmest && warm(warmest)>0) {
            const start=bracketsPeak
                ?t(`In clear air, the forecast shows the warmest tones around ${time(warmest.instantMs)}.`,
                    `Em céu limpo, a previsão indica os tons mais quentes por volta das ${time(warmest.instantMs)}.`)
                :t("Warm tones are possible in clear parts of the sky.","Poderão surgir tons quentes nas partes do céu que estiverem limpas.");
            const broader=bracketsPeak && finite(extent(warmest)) && finite(extent(earlier)) &&
                extent(warmest)>extent(earlier);
            const visibility=bank || cloudInDirection || pathEvidence(horizon??{})?.cloud
                ?t("Clouds towards sunset may limit how much colour you see there.",
                    "As nuvens na direção do pôr do sol poderão esconder parte dessas cores.")
                :brighterWest(warmest)?t("Low sky towards sunset may look brighter than the opposite side.",
                    "O céu junto ao horizonte na direção do pôr do sol poderá parecer mais luminoso do que no lado oposto.")
                    :broader?t("The colour change could spread across more of the clear sky as it develops.",
                        "A mudança de cor poderá alastrar a uma área maior do céu limpo."):"";
            sky=[start,visibility].filter(Boolean).join(" ");
        } else {
            sky=warmest?t("The clear-air forecast shows little tendency towards warm tones.",
                "Em céu limpo, a previsão indica pouca tendência para tons quentes."):
                t("The available data do not establish how the sky’s colours may change.",
                    "Os dados disponíveis não permitem prever como poderão mudar as cores do céu.");
        }

        const local=(row,layer)=>row.localWeather?.["cloud_cover_"+layer]?.value;
        const scenic=pre.filter(row=>layers.some(layer=>finite(cover(row,layer)))).at(-1);
        const localRow=pre.filter(row=>layers.some(layer=>finite(local(row,layer))) ||
            finite(row.localWeather?.cloud_cover?.value)).at(-1);
        const source=scenic??localRow;
        const layerLabel={low:t("Low cloud","As nuvens baixas"),mid:t("Mid-level cloud","As nuvens médias"),
            high:t("High cloud","As nuvens altas")};
        let clouds;
        if (source) {
            const get=layer=>scenic?cover(source,layer):local(source,layer);
            const present=layers.filter(layer=>get(layer)>0);
            const dominant=present.find(layer=>layers.every(other=>other===layer ||
                finite(get(other)) && get(other)<get(layer)));
            const knownClear=layers.every(layer=>get(layer)===0);
            const direction=mainSector(scenic);
            const where=direction===null?"":t(`, especially to the ${compass[direction][0]}`,`, sobretudo a ${compass[direction][1]}`);
            const ground=t(" near the beach"," junto à praia");
            const bankNearSun=towardSun(scenic?.scenery?.horizonBankBearingPairs);
            const availableLayers=present.length===1?layerLabel[present[0]]:null;
            clouds=scenic?.scenery?.state==="supported" && layers.every(layer=>get(layer)===100)
                ?t("Cloud cover looks extensive at several heights.","Prevê-se nebulosidade extensa a várias altitudes.")
                :scenic?.scenery?.layeringPotential>=2
                ?t(`Clouds at several heights may give the sky a layered look${where}.`,
                    `Nuvens a várias altitudes poderão dar ao céu um aspeto estratificado${where}.`)
                :dominant?t(`${layerLabel[dominant]} is the main feature${scenic?where:ground}.`,
                    `${layerLabel[dominant]} predominam${scenic?where:ground}.`)
                :availableLayers?t(`${availableLayers} may be visible${scenic?where:ground}.`,
                    `${availableLayers} poderão ver-se${scenic?where:ground}.`)
                :knownClear?t("The sampled areas look clear of cloud.","Nas zonas analisadas, prevê-se céu limpo.")
                :scenic && present.length?t("The forecast shows cloud in parts of the sky.",
                    "Prevê-se nebulosidade em algumas zonas do céu.")
                :present.length || localRow?.localWeather?.cloud_cover?.value>0
                    ?t("Clouds are expected in parts of the sky near the beach.",
                        "Prevê-se nebulosidade em algumas zonas do céu junto à praia.")
                    :t("The forecast covers only part of the cloud distribution.",
                        "A previsão abrange apenas parte da distribuição das nuvens.");
            if (bankNearSun) clouds+=" "+t("A cloud bank may sit low towards sunset.",
                "Poderá haver uma faixa de nuvens junto ao horizonte na direção do pôr do sol.");
            else if (scenic && dominant && get(dominant)===100) clouds+=" "+t("That layer looks extensive in the sampled area.",
                "Essa camada parece extensa na zona analisada.");
            else if (scenic?.scenery?.records?.some(cell=>cell.direct>0)) clouds+=" "+t(
                "Some of these clouds may catch direct sunlight.","Algumas destas nuvens poderão receber luz solar direta.");
            else if (scenic?.scenery?.records?.some(cell=>cell.clearAirDirectPotential>0 &&
                cell.upstream?.transmission!==0 && cell.foreground?.transmission!==0)) clouds+=" "+t(
                "Some clouds could catch the low Sun if the light reaches them.",
                "Algumas nuvens poderão receber a luz rasante do Sol, se esta lá chegar.");
        } else clouds=t("Cloud heights and their distribution are unknown for this sunset.",
            "Faltam dados sobre a altura e a distribuição das nuvens para este pôr do sol.");

        const highLight=row=>(row.scenery?.records??[]).filter(cell=>cell.layer==="high" &&
            cell.earthVisibleSolarFraction>0 && cell.clearAirDirectPotential>0 && cell.upstream?.transmission!==0 &&
            cell.foreground?.transmission!==0);
        const afterHigh=post.filter(row=>row.instantMs>sunset).flatMap(highLight);
        const upwardCloud=afterHigh.some(cell=>cell.upstream?.cloudEvidenceKm>0);
        const postSky=post.filter(supportedSky);
        const afterWarm=peak(postSky,warm);
        const extentPeak=peak(postSky,extent);
        const extentNext=postSky[postSky.indexOf(extentPeak)+1];
        const contracting=extentPeak && extentNext && extentNext.instantMs-extentPeak.instantMs<=cadence &&
            finite(extent(extentNext)) && extent(extentNext)<extent(extentPeak);
        const fading=afterWarm && bands(postSky,row=>finite(warm(row))).some(range=>
            range.start<=afterWarm.instantMs && range.end>afterWarm.instantMs) &&
            postSky.some(row=>row.instantMs>afterWarm.instantMs && finite(warm(row)) && warm(row)<warm(afterWarm));
        let glow;
        if (afterHigh.length) {
            glow=upwardCloud && fading
                ?t(`High clouds may still catch sunlight after sunset, while the clear-sky warmth is strongest around ${time(afterWarm.instantMs)} and then fades.`,
                    `As nuvens altas poderão continuar iluminadas depois do pôr do sol, enquanto no céu limpo os tons quentes se destacam por volta das ${time(afterWarm.instantMs)} e depois perdem força.`)
                :t("High clouds may still catch sunlight after the Sun sets at the beach.",
                    "As nuvens altas poderão continuar a receber luz solar depois de o Sol se pôr na praia.");
            if (upwardCloud) glow+=" "+t("Other clouds in the Sun’s path may cut off some of that light.",
                "Outras nuvens no trajeto da luz poderão reduzir essa iluminação.");
        } else if (post.some(row=>direct(row)>0 || diffuse(row)>0)) {
            glow=t("Some clouds could stay lit after sunset, but their visible colour is uncertain.",
                "Algumas nuvens poderão continuar iluminadas depois do pôr do sol, mas a sua cor é incerta.");
        }
        if (afterWarm && warm(afterWarm)>0 &&
            !upwardCloud && (fading || !glow)) {
            const colour=fading && contracting
                ?t(`Clear-sky warmth is strongest around ${time(afterWarm.instantMs)}, then weakens as the area of colour change shrinks.`,
                    `Os tons quentes em céu limpo destacam-se por volta das ${time(afterWarm.instantMs)} e depois perdem força, à medida que a área onde o céu muda de cor diminui.`)
                :fading?t(`In clear sky, warm tones are strongest in the forecast around ${time(afterWarm.instantMs)} and then weaken.`,
                    `Em céu limpo, os tons quentes destacam-se mais por volta das ${time(afterWarm.instantMs)} e depois perdem força.`)
                :t("The clear-air forecast shows some warm tones after sunset.",
                    "Em céu limpo, a previsão indica alguns tons quentes depois do pôr do sol.");
            glow=[glow,colour].filter(Boolean).join(" ");
        }
        glow??=afterWarm?t("The clear-air forecast shows little warmth after sunset.",
            "Em céu limpo, a previsão indica poucos tons quentes depois do pôr do sol."):
            t("There is no usable forecast of colour or cloud light after sunset.",
                "Faltam dados para prever a cor do céu ou a iluminação das nuvens depois do pôr do sol.");
        return [[t("Sun","Sol"),sun],[t("Sky colours","Cores do céu"),sky],[t("Clouds","Nuvens"),clouds],
            [t("Afterglow","Cores após o pôr do sol"),glow]];
    }


    function describe(prediction,portuguese=false) {
        const t=(en,pt)=>portuguese?pt:en;
        const fmt=new Intl.DateTimeFormat(portuguese?"pt-PT":"en-GB",{timeZone:prediction.event.zone,
            hour:"2-digit",minute:"2-digit",hourCycle:"h23"});
        const time=value=>fmt.format(value);
        const near=value=>time(Math.round(value/cadence)*cadence);
        const rows=prediction.timeline.filter(usable), sunset=prediction.event.sunsetMs;
        const post=rows.filter(row=>row.instantMs>=sunset);
        const findings=[];
        function group(title) {
            const result={title,findings:[],limits:[]};
            findings.push(result);
            return result;
        }
        function when(ranges) {
            const labels=ranges.slice(0,2).map(({start,end})=>start===end?near(start):near(start)+"–"+near(end));
            return labels.join(t(" and "," e "))+(ranges.length>2?t(" and at other times"," e noutros momentos"):"");
        }
        const moment=row=>row?t("around ","por volta das ")+near(row.instantMs):"";
        const disk=group(t("Solar disk visibility","Visibilidade do disco solar"));
        const visible=rows.filter(row=>pathEvidence(row));
        const clear=bands(rows,row=>pathEvidence(row)?.clear);
        const clouds=bands(rows,row=>pathEvidence(row)?.cloud);
        const gaps=bands(rows,row=>pathEvidence(row)?.gap);
        if (clouds.length) disk.findings.push(t(`Cloud crosses sampled paths to the Sun at about ${when(clouds)}.`,
            `Há nuvens em trajetos amostrados até ao Sol, aproximadamente às ${when(clouds)}.`));
        if (clear.length) disk.findings.push(t(`The model shows some unobstructed paths at about ${when(clear)}.`,
            `O modelo indica alguns trajetos desimpedidos, aproximadamente às ${when(clear)}.`));
        if (!clouds.length && !clear.length && visible.length) disk.findings.push(t(
            "The disk stays geometrically above the sea horizon before sunset. The sampled paths do not establish whether clouds block it.",
            "O disco mantém-se geometricamente acima do horizonte marítimo antes do pôr do sol. Os trajetos amostrados não permitem saber se há nuvens a ocultá-lo."));
        const submerged=rows.some(row=>row.instantMs>=sunset && row.disk?.visibleFraction===0);
        if (submerged) disk.findings.push(t(`The disk drops below the modelled sea horizon around ${near(sunset)}.`,
            `O disco desce abaixo do horizonte marítimo do modelo por volta das ${near(sunset)}.`));
        const transmission=visible.filter(row=>finite(row.disk.clearAirTransmissionRelativeToZenith));
        if (transmission.length>1) {
            const first=transmission[0],last=transmission.at(-1), a=first.disk.clearAirTransmissionRelativeToZenith,
                b=last.disk.clearAirTransmissionRelativeToZenith;
            if (b<a && bands(rows,row=>visible.includes(row) && finite(row.disk.clearAirTransmissionRelativeToZenith)).length===1) {
                disk.findings.push(t("Clear air itself transmits less disk light as the Sun lowers.",
                    "Mesmo em ar limpo, a atmosfera transmite menos luz do disco à medida que o Sol desce."));
            }
        }
        if (gaps.length) disk.limits.push(t(`Some viewing paths leave sampled areas at about ${when(gaps)}.`,
            `Alguns trajetos saem das zonas amostradas, aproximadamente às ${when(gaps)}.`));
        if (visible.some(row=>pathEvidence(row).unresolved)) disk.limits.push(t(
            "Cloud transmission is unresolved on some paths, so the disk could be partly or fully obscured.",
            "A transmissão através das nuvens é incerta em alguns trajetos, pelo que o disco pode ficar parcial ou totalmente oculto."));
        if (visible.length && !transmission.length) disk.limits.push(t("Clear-air transmission is also unavailable.",
            "Também faltam dados sobre a transmissão em ar limpo."));

        const sky=group(t("Sky colours","Cores do céu"));
        const colours=rows.filter(row=>finite(warm(row)));
        const warmth=peak(colours,warm), spread=peak(rows,extent), diversity=peak(rows,row=>row.atmosphere?.colourDiversity);
        if (warmth && warm(warmth)>0) {
            const i=rows.indexOf(warmth), before=rows[i-1], after=rows[i+1];
            const rising=before && before.instantMs+cadence===warmth.instantMs && warm(before)<warm(warmth);
            const falling=after && after.instantMs-warmth.instantMs<=cadence && warm(after)<warm(warmth);
            sky.findings.push(t(
                `Clear-air warmth ${rising?"builds to its sampled peak":"is strongest in the samples"} ${moment(warmth)}${falling?", then fades":""}.`,
                `Em ar limpo, os tons quentes ${rising?"intensificam-se até ao máximo amostrado":"atingem o valor mais alto das amostras"} ${moment(warmth)}${falling?", diminuindo depois":""}.`));
            const uv=warmth.atmosphere.meanChromaticity;
            if (uv?.length===2 && uv.every(finite) && uv[0]<.19783 && uv[1]<.46832) {
                sky.findings.push(t("At that point the sky-wide colour still leans blue relative to neutral.",
                    "Nessa altura, a cor média do céu ainda tende para o azul em relação ao tom neutro."));
            }
            const contrast=warmth.atmosphere.directionalContrast;
            if (finite(contrast?.westY) && finite(contrast?.oppositeY) && contrast.westY>contrast.oppositeY)
                sky.findings.push(t("Low sky towards sunset is brighter than low sky in the opposite direction.",
                    "O céu baixo na direção do pôr do sol é mais luminoso do que no lado oposto."));
        } else sky.findings.push(colours.length?t("The clear-air trace shows no positive shift along the warm-colour axis.",
            "A projeção em ar limpo não indica um desvio positivo para tons quentes."):
            t("No event-time sky-colour trend can be established.","Não é possível determinar a evolução das cores do céu para este evento."));
        if (spread && extent(spread)>0) {
            const next=rows[rows.indexOf(spread)+1];
            const contracts=next && next.instantMs-spread.instantMs<=cadence && extent(next)<extent(spread);
            sky.findings.push(t(`The colour change covers its broadest area ${moment(spread)}${contracts?", then contracts":""}.`,
                `A mudança de cor abrange a maior área do céu ${moment(spread)}${contracts?", diminuindo depois":""}.`));
        }
        if (diversity && diversity.atmosphere.colourDiversity>0 &&
            rows.some(row=>finite(row.atmosphere?.colourDiversity) &&
                row.atmosphere.colourDiversity<diversity.atmosphere.colourDiversity)) {
            sky.findings.push(t(`Differences in colour across the sky are greatest in the samples ${moment(diversity)}.`,
                `As diferenças de cor entre zonas do céu são maiores nas amostras ${moment(diversity)}.`));
        }
        if (colours.length) sky.limits.push(t("These are clear-air colours. Cloud effects on appearance remain uncertain.",
            "Estas são as cores previstas em ar limpo. O efeito das nuvens sobre o aspeto do céu é incerto."));
        if (colours.some(row=>row.selection?.unsupported)) sky.limits.push(t(
            "Some aerosol values reach the edge of the supported model range.",
            "Alguns valores de aerossóis atingem o limite do intervalo representado pelo modelo."));
        if (colours.length<rows.length) sky.limits.push(t("Some times lack usable aerosol or sky data.",
            "Em alguns momentos faltam dados utilizáveis de aerossóis ou do céu."));

        const cloud=group(t("Cloud scenery","Cenário de nuvens"));
        const layers=["low","mid","high"];
        const layerLabel={low:t("Low","Baixas"),mid:t("Middle","Médias"),high:t("High","Altas")};
        const amount=row=>layers.reduce((total,layer)=>total+(cover(row,layer)??0),0);
        const sampled=rows.filter(row=>layers.some(layer=>finite(cover(row,layer))));
        const highest=peak(sampled,amount);
        const dominant=highest && layers.find(layer=>cover(highest,layer)>0 &&
            layers.every(other=>other===layer || (cover(highest,other)??-1)<cover(highest,layer)));
        if (dominant==="high") cloud.findings.push(t("High cloud dominates the sampled distribution.",
            "Predominam as nuvens altas nas zonas amostradas."));
        if (dominant==="mid") cloud.findings.push(t("Middle cloud dominates the sampled distribution.",
            "Predominam as nuvens médias nas zonas amostradas."));
        if (dominant==="low") cloud.findings.push(t("Low cloud dominates the sampled distribution.",
            "Predominam as nuvens baixas nas zonas amostradas."));
        // Means are for a fixed sampled layer footprint, not fractions of the sky dome.
        for (const layer of layers) {
            const known=sampled.filter(row=>finite(cover(row,layer)));
            if (!known.length) continue;
            const first=known[0], last=known.at(-1), a=cover(first,layer), b=cover(last,layer);
            if (known.every(row=>cover(row,layer)===0)) {
                cloud.findings.push(t(`${layerLabel[layer]}: no cloud in the sampled cells.`,
                    `${layerLabel[layer]}: sem nuvens nas células amostradas.`));
            } else if (bands(rows,row=>finite(cover(row,layer))).length===1 && first!==last && Math.round(a)!==Math.round(b)) {
                cloud.findings.push(t(`${layerLabel[layer]} cloud cover ${b>a?"increases":"decreases"} in the sampled area between about ${near(first.instantMs)} and ${near(last.instantMs)}.`,
                    `A nebulosidade ${layer==="low"?"baixa":layer==="mid"?"média":"alta"} ${b>a?"aumenta":"diminui"} na zona amostrada entre cerca das ${near(first.instantMs)} e as ${near(last.instantMs)}.`));
            } else cloud.findings.push(t(`${layerLabel[layer]}: cloud appears in some sampled cells.`,
                `${layerLabel[layer]}: há nuvens em algumas células amostradas.`));
        }
        if (!sampled.length) cloud.findings.push(t("No cloud distribution can be established for this event.",
            "Não é possível determinar a distribuição das nuvens para este evento."));
        const layered=bands(rows,row=>row.scenery?.layeringPotential>=2);
        if (layered.length) cloud.findings.push(t(`More than one layer has appreciable cover at about ${when(layered)}.`,
            `Mais do que uma camada apresenta cobertura relevante, aproximadamente às ${when(layered)}.`));
        const directions=compass.map(labels=>t(...labels));
        function mainDirection(row) {
            return directions[mainSector(row)]??null;
        }
        const firstDirection=mainDirection(sampled[0]), lastDirection=mainDirection(sampled.at(-1));
        if (firstDirection && lastDirection && firstDirection!==lastDirection) {
            cloud.findings.push(t(`The largest sampled cloud footprint shifts from the ${firstDirection} towards the ${lastDirection}.`,
                `A maior área de nuvens amostrada desloca-se de ${firstDirection} para ${lastDirection}.`));
        } else if (mainDirection(highest)) {
            const direction=mainDirection(highest);
            cloud.findings.push(t(`The largest sampled cloud footprint lies towards the ${direction} ${moment(highest)}.`,
                `A maior área de nuvens amostrada fica a ${direction} ${moment(highest)}.`));
        }
        const gap=sampled.find(row=>row.scenery.horizonGapBearingPairs?.length);
        const bank=sampled.find(row=>row.scenery.horizonBankBearingPairs?.length);
        if (gap) {
            const direction=directions[sector(gap.scenery.horizonGapBearingPairs[0][0])];
            cloud.findings.push(t(`A gap is supported near the ${direction} horizon ${moment(gap)}.`,
                `Há indícios de uma abertura junto ao horizonte a ${direction} ${moment(gap)}.`));
        }
        if (bank) {
            const direction=directions[sector(bank.scenery.horizonBankBearingPairs[0][0])];
            cloud.findings.push(t(`Cloud-bank evidence appears near the ${direction} horizon ${moment(bank)}.`,
                `Há indícios de uma faixa de nuvens junto ao horizonte a ${direction} ${moment(bank)}.`));
        }
        const beam=peak(sampled,direct);
        if (beam && direct(beam)>0) cloud.findings.push(t(`Direct sunlight on sampled cloud is most favoured ${moment(beam)}, if incoming sunlight is unobstructed.`,
            `A luz solar direta nas nuvens amostradas é mais favorecida ${moment(beam)}, se o trajeto da luz estiver desimpedido.`));
        if (sampled.some(row=>row.scenery.state==="conditional") || sampled.length<rows.length) cloud.limits.push(t(
            "The samples represent parts of the sky. Unsampled horizon sectors and fine cloud detail remain unknown.",
            "As amostras representam partes do céu. Nas zonas do horizonte sem amostras, a nebulosidade é desconhecida. O modelo não resolve o pormenor das nuvens."));

        const glow=group(t("Afterglow","Luz residual"));
        const after=prediction.afterglow;
        const pending=prediction.timeline.some(row=>!usable(row));
        const commonPeak=[warm,west,extent].every(metric=>peak(post,metric)?.instantMs===sunset && metric(post[0])>0);
        if (commonPeak) glow.findings.push(t(
            "Clear-air warmth, brightness towards sunset and the area of colour change are strongest at sunset in this afterglow trace.",
            "Nesta série de luz residual, os tons quentes em ar limpo, a luminosidade na direção do pôr do sol e a área da mudança de cor atingem o máximo ao pôr do sol."));
        function peakSentence(field,label,metric) {
            const top=peak(post,metric);
            if (!commonPeak && top && metric(top)>0) glow.findings.push(t(
                `${label[0]} ${top.instantMs===sunset?"is strongest in the first post-sunset sample":`peaks ${moment(top)}`}.`,
                `${label[1]} ${top.instantMs===sunset?"atinge o valor mais alto na primeira amostra após o pôr do sol":`atinge o máximo ${moment(top)}`}.`));
            if (pending || !top || metric(top)<=0) return;
            const trace=after?.[field];
            const crossing=trace?.intervals?.find(interval=>interval.startMs<=top.instantMs &&
                interval.endMs>=top.instantMs && !interval.endCensored);
            if (crossing) glow.findings.push(t(
                `${label[0]} drops below half its sampled peak around ${near(crossing.endMs)}.`,
                `${label[1]} diminui para menos de metade do máximo amostrado por volta das ${near(crossing.endMs)}.`));
        }
        peakSentence("atmosphere",["Clear-air warmth","A intensidade dos tons quentes em ar limpo"],warm);
        peakSentence("westernLuminance",["Brightness towards sunset","A luminosidade na direção do pôr do sol"],west);
        peakSentence("atmosphericExtent",["The area affected by the colour change","A área afetada pela mudança de cor"],extent);
        const cloudLight=peak(post,direct), ambient=peak(post,diffuse);
        if (cloudLight && direct(cloudLight)>0) glow.findings.push(t(
            `Direct cloud-light potential is strongest ${moment(cloudLight)}.`,
            `O potencial de iluminação direta das nuvens é maior ${moment(cloudLight)}.`));
        if (ambient && diffuse(ambient)>0 && cloudLight && post.some(row=>row.instantMs>cloudLight.instantMs &&
            direct(row)===0 && diffuse(row)>0)) glow.findings.push(t(
            "Diffuse cloud light can continue after the modelled direct beam ends.",
            "A iluminação difusa das nuvens pode continuar depois de terminar a incidência direta prevista pelo modelo."));
        if (!glow.findings.length) glow.findings.push(t("No supported post-sunset light trend is established.",
            "Não é possível determinar a evolução da luz após o pôr do sol."));
        if (glow.findings.length>1 || post.some(row=>positive(row,warm) || positive(row,west) || positive(row,direct))) {
            glow.limits.push(t("Half-peak times describe the physical traces. How long the glow will be visible remains uncertain.",
                "As horas de meia intensidade descrevem os indicadores físicos. A duração da luz residual visível permanece incerta."));
        }
        if (post.some(row=>!finite(warm(row)) || !finite(direct(row)))) glow.limits.push(t(
            "Gaps in sky or cloud data interrupt the afterglow estimate.",
            "As lacunas nos dados do céu ou das nuvens interrompem a estimativa da luz residual."));
        return findings;
    }

    function charts(prediction,pt=false) {
        const t=(en,portuguese)=>pt?portuguese:en;
        const all=prediction.timeline, post=all.filter(row=>row.instantMs>=prediction.event.sunsetMs);
        const row=(label,metric,maximum=null,rows=all)=>({label,maximum,
            points:rows.map(sample=>({time:sample.instantMs,pending:!usable(sample),value:metric(sample)??null}))});
        const strip=(label,metric)=>{
            const trace=row(label,sample=>{
                const evidence=pathEvidence(sample);
                if (!evidence || sample.disk.state==="unknown" && evidence.gap && !evidence[metric]) return null;
                return Number(evidence[metric]);
            },1);
            for (const [index,point] of trace.points.entries()) {
                point.notApplicable=all[index].disk?.visibleFraction===0;
            }
            return trace;
        };
        return [
            {label:t("Solar disk","Disco solar"),traces:[
                row(t("Disk above horizon","Disco acima do horizonte"),sample=>sample.disk?.visibleFraction,1),
                strip(t("Sampled clear paths","Trajetos desimpedidos"),"clear"),
                strip(t("Cloud crossings","Trajetos com nuvens"),"cloud"),
                strip(t("Gaps in viewing paths","Lacunas nos trajetos"),"gap")]},
            {label:t("Sky colours","Cores do céu"),traces:[
                row(t("Clear-air warmth","Tons quentes em ar limpo"),warm),
                row(t("Area of colour change","Área de mudança de cor"),extent,2*Math.PI)]},
            {label:t("Cloud scenery","Cenário de nuvens"),traces:[
                ...[["low",t("Low cloud","Nuvens baixas")],["mid",t("Middle cloud","Nuvens médias")],
                    ["high",t("High cloud","Nuvens altas")]].map(([layer,label])=>row(label,sample=>cover(sample,layer),100)),
                row(t("Direct cloud light","Luz direta nas nuvens"),direct)]},
            {label:t("Afterglow","Luz residual"),traces:[
                row(t("Warmth after sunset","Tons quentes após o pôr do sol"),warm,null,post),
                row(t("Brightness towards sunset","Luminosidade na direção do pôr do sol"),west,null,post),
                row(t("Area after sunset","Área após o pôr do sol"),extent,2*Math.PI,post),
                row(t("Diffuse cloud light","Luz difusa nas nuvens"),diffuse,null,post)]}
        ];
    }

    return Object.freeze({describe,charts,compact});
})();
