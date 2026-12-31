function createSunsetPredictionView(onResize, reviewRecord=null, {compact=false}={}) {
    const element=document.createElement("details");
    element.className="planet-telescope sunset-prediction";
    const summary=document.createElement("summary");
    const body=document.createElement("div");
    element.append(summary,body);
    const storagePrefix="praiasSunsetPrediction/";
    let current, renderedKey, pending, status, mode, refreshTimer;
    let revisionDatabase;
    let experimentalEnabled = false;
    const revisionCache=new Map();
    const text=(en,pt)=>current?.portuguese?pt:en;
    const sameObserver=(a,b)=>Boolean(a && b && a.id===b.id && a.latitude===b.latitude && a.longitude===b.longitude);
    function read(key) {
        try { return JSON.parse(localStorage.getItem(storagePrefix+key)); } catch { return null; }
    }
    function write(key,value) {
        try { localStorage.setItem(storagePrefix+key,JSON.stringify(value)); return true; } catch { return false; }
    }
    function withStorageLock(key,action) {
        if (location.protocol==="file:" || !navigator.locks) return Promise.resolve(action());
        return navigator.locks.request(storagePrefix+key,action).catch(action);
    }
    async function forecastRevisions(key,value) {
        try {
            if (location.protocol==="file:") throw new Error("Use local storage for file previews");
            revisionDatabase??=new Promise((resolve,reject)=>{
                const request=indexedDB.open("praias-sunset-forecasts",1);
                request.onupgradeneeded=()=>request.result.createObjectStore("events");
                request.onsuccess=()=>resolve(request.result);
                request.onerror=()=>reject(request.error);
            });
            const database=await revisionDatabase;
            const result=await new Promise((resolve,reject)=>{
                const transaction=database.transaction("events",value?"readwrite":"readonly");
                const store=transaction.objectStore("events");
                const operation=value?store.put(value,key):store.get(key);
                transaction.oncomplete=()=>resolve(value??operation.result??[]);
                transaction.onabort=transaction.onerror=()=>reject(transaction.error);
            });
            revisionCache.set(key,result);
            return result;
        } catch {
            const storageKey=key+"/forecast-revisions";
            if (value && !write(storageKey,value)) return null;
            const result=value??read(storageKey)??[];
            revisionCache.set(key,result);
            return result;
        }
    }
    function materialUpdate(previous,next) {
        const oldRows=new Map(previous.prediction.timeline.map(row=>[row.instantMs,row]));
        const changed=(a,b,tolerance)=>Number.isFinite(b) && (!Number.isFinite(a) || Math.abs(a-b)>=tolerance);
        return next.prediction.timeline.some(row=>{
            const old=oldRows.get(row.instantMs);
            if (!old) return false;
            const a=old.directional, b=row.directional;
            const newestSource=model=>Math.max(model?.receivedAtMs??0,...(model?.sources??[]).map(source=>source.receivedAtMs??0));
            const newerIcon=b && (!a || b.initializedAtMs>a.initializedAtMs ||
                b.initializedAtMs===a.initializedAtMs && newestSource(b)>newestSource(a) &&
                b.cells.length>a.cells.length);
            const newerAod=row.cams?.fetchedAtMs>(old.cams?.fetchedAtMs??0) &&
                changed(old.cams?.aod,row.cams?.aod,.01);
            return newerIcon || newerAod || Object.entries(row.localWeather??{}).some(([field,reading])=>
                reading && reading.retrievedAtMs>(old.localWeather?.[field]?.retrievedAtMs??0) &&
                changed(old.localWeather?.[field]?.value??(field==="visibility"?old.visibilityMetres:null),
                    reading.value,field==="visibility"?500:field==="relative_humidity_2m"?5:10));
        });
    }
    function node(tag,label,parent=body) {
        const result=document.createElement(tag);
        result.textContent=label??"";
        parent.append(result);
        return result;
    }
    function button(label,parent,action) {
        const control=node("button",label,parent);
        control.type="button";
        control.onclick=action;
        return control;
    }
    function format(time,date=false,seconds=false) {
        return new Intl.DateTimeFormat(text("en-GB","pt-PT"),{timeZone:current.event.zone,
            ...(date?{day:"numeric",month:"short",year:"numeric"}:{}),hour:"2-digit",minute:"2-digit",
            ...(seconds?{second:"2-digit"}:{}),hourCycle:"h23"}).format(time);
    }
    function closest(rows,time) {
        return rows.reduce((best,row)=>!best || Math.abs(row.instantMs-time)<Math.abs(best.instantMs-time)?row:best,null);
    }
    function download(data) {
        const url=URL.createObjectURL(new Blob([JSON.stringify(data)],{type:"application/json"}));
        const link=document.createElement("a");
        link.href=url;
        link.download=`praias-sunset-${current.event.date}.json`;
        link.click();
        setTimeout(()=>URL.revokeObjectURL(url),1000);
    }
    function timeline(prediction,section,chart,application) {
        const {event,timeline:rows}=prediction;
        const start=rows[0].instantMs, end=rows.at(-1).instantMs;
        const position=time=>100*(time-start)/(end-start);
        const chartNode=node("div","",section);
        chartNode.className="sunset-chart";
        chartNode.setAttribute("role","img");
        chartNode.setAttribute("aria-label",chart.label+". "+application.findings.join(" "));
        for (const trace of chart.traces) {
            const track=node("div","",chartNode);
            track.className="sunset-chart-track";
            node("small",trace.label,track);
            const plot=node("div","",track);
            plot.className="sunset-timeline";
            const maximum=trace.maximum??Math.max(Number.EPSILON,...trace.points.map(point=>point.value??0));
            for (const [index,point] of trace.points.entries()) {
                if (point.notApplicable) continue;
                const from=index? (point.time+trace.points[index-1].time)/2:point.time;
                const to=index+1<trace.points.length?(point.time+trace.points[index+1].time)/2:point.time;
                const bar=node("span","",plot), known=Number.isFinite(point.value);
                bar.className=known?"sunset-light":"sunset-unknown";
                if (point.pending) bar.classList.add("sunset-pending");
                bar.style.left=position(from)+"%";
                bar.style.width=Math.max(.35,position(to)-position(from))+"%";
                bar.style.setProperty("--sunset-light",Math.max(4,100*Math.min(1,point.value/maximum))+"%");
                bar.title=format(point.time)+(point.pending?text(" · Forecast or pending"," · Previsão ou pendente"):
                    known?"":text(" · Unknown"," · Desconhecido"));
            }
            const marker=node("i","",plot);
            marker.style.left=position(event.sunsetMs)+"%";
        }
    }

    function presentation(prediction,expanded) {
        const sections=sunsetInterpretation.describe(prediction,current.portuguese);
        const overview=node("dl");
        overview.className="sunset-overview";
        overview.setAttribute("aria-label",text("Sunset prediction summary","Resumo da previsão do pôr do sol"));
        for (const result of sections) {
            const item=node("div","",overview);
            node("dt",result.title,item);
            node("dd",result.findings[0]??text("No supported result for this event.",
                "Sem resultados sustentados para este evento."),item);
        }
        const parent=node("details");
        parent.className="sunset-analysis";
        node("summary",text("Detailed prediction analysis","Análise detalhada da previsão"),parent);
        parent.open=expanded;
        parent.ontoggle=onResize;
        const plots=sunsetInterpretation.charts(prediction,current.portuguese);
        for (const [index,result] of sections.entries()) {
            const section=node("section","",parent);
            section.className="sunset-interpretation";
            node("h3",result.title,section);
            for (const finding of result.findings) node("p",finding,section);
            if (result.limits.length) {
                const limits=node("p",result.limits.join(" "),section);
                limits.className="sunset-limitations";
            }
            timeline(prediction,section,plots[index],result);
        }
        const rows=prediction.timeline;
        node("small",text("The dashed line marks sunset. The traces have separate scales. Hatched samples are unknown or pending.",
            "A linha tracejada assinala o pôr do sol. As séries têm escalas próprias. As amostras com riscas são desconhecidas ou estão pendentes."),parent);
        node("small",`${format(rows[0].instantMs)} · ${text("Sunset","Pôr do sol")} ${format(prediction.event.sunsetMs)} · ${format(rows.at(-1).instantMs)}`,parent)
            .className="sunset-chart-times";
    }
    const ratings=Array.from({length:5},(_,i)=>[String(i),String(i),String(i)]);
    const observationFields=[
        ["disk","Solar disk","Disco solar",[
            ["fully-visible","Fully visible","Totalmente visível"],["partial","Partially obscured","Parcialmente oculto"],
            ["obscured","Obscured","Oculto"],["below-horizon","Below horizon","Abaixo do horizonte"]]],
        ["skyIntensity","Sky colour intensity","Intensidade da cor do céu",ratings],
        ["skyExtent","Sky colour extent","Extensão da cor do céu",ratings],
        ["hue","Hue (optional)","Tonalidade (opcional)"],
        ["cloudComplexity","Cloud scenery complexity","Complexidade das nuvens",ratings],
        ["cloudLayering","Cloud layering","Camadas de nuvens",[
            ["single","Single","Uma"],["multiple","Multiple","Várias"],["uncertain","Uncertain","Incerto"]]],
        ["cloudIllumination","Cloud illumination","Iluminação das nuvens",ratings],
        ["cloudOktas","Cloud cover in oktas (optional)","Nebulosidade em oitavos (opcional)",
            Array.from({length:9},(_,i)=>[String(i),String(i),String(i)])],
        ["afterglow","Afterglow intensity","Intensidade da luz residual",ratings],
        ["overall","Overall impression (optional)","Impressão geral (opcional)",ratings],
        ["observerId","Observer identifier (optional)","Identificador do observador (opcional)"],
        ["setting","Observation setting","Local da observação",[
            ["outdoors","Outdoors","Ao ar livre"],["remote","Remote app assessment","Avaliação pela aplicação"]]]
    ];
    function research(record) {
        const details=node("details");
        details.className="sunset-research";
        node("summary",text("Developer research and observations","Investigação e observações"),details);
        details.ontoggle=onResize;
        const prediction=record?.prediction;
        const snapshot=reviewRecord?.snapshot??read(current.event.id)??(record?.kind==="prospective"?record:null);
        const recovered=prediction?.directionalColumns && !record?.legacy?.samples?.length?
            sunsetDiagnostics.replay(current.beach,prediction):null;
        const legacy=recovered?.samples.length?recovered:record?.legacy;
        const legacyValue=value=>Number.isFinite(value)?value.toFixed(2):text("Unavailable","Indisponível");
        node("p",legacy ?
            `${text("Existing scorer","Pontuação anterior")} · ${text("Disk","Disco")} ${legacyValue(legacy.disk)} · ${text("Colour","Cor")} ${legacyValue(legacy.colour)} · ${text("Afterglow","Luz residual")} ${legacyValue(legacy.afterglow)}` :
            text("Existing scorer unavailable.","Pontuação anterior indisponível."),details);
        if (legacy && !legacy.samples?.length) node("small",text("No directional samples were eligible for the legacy scorer.",
            "Nenhuma amostra direcional pôde ser utilizada na pontuação anterior."),details);
        if (legacy?.samples?.length && legacy.disk===null) node("small",text(
            "The legacy disk score needs two eligible viewing samples in the final 15 minutes.",
            "A pontuação anterior do disco exige duas amostras utilizáveis nos últimos 15 minutos."),details);
        node("p",text("Physical candidate reports separate indicators. Overall quality is uncalibrated.",
            "O candidato físico apresenta indicadores separados. A qualidade geral não está calibrada."),details);
        const traces=node("details","",details);
        node("summary",text("Physical traces and directional coverage","Dados físicos e cobertura direcional"),traces);
        const trace=node("pre","",traces);
        traces.ontoggle=()=>{
            if(traces.open && !trace.textContent) trace.textContent=JSON.stringify(prediction??null,null,2);
            onResize();
        };
        const key=current.event.id;
        const observationKey=key+"/observations";
        const baselineKey=key.replace(sunsetIntegrated.version,sunsetPrediction.version);
        const readOwnObservations=()=>read(observationKey)??[];
        const readObservations=()=>reviewRecord?.observations??[...(read(baselineKey+"/observations")??[]),...readOwnObservations()];
        const dev = !reviewRecord && prediction && typeof experimentalCloud !== "undefined" &&
            (typeof developerTool==="function" ? developerTool("sunset") :
                new URLSearchParams(location.search).has("dev"));
        if (dev) {
            const label = node("label","",details);
            const toggle = node("input","",label);
            toggle.type = "checkbox";
            toggle.className = "sunset-experimental-cloud";
            toggle.checked = experimentalEnabled;
            label.append(" ",text("Include experimental cloud diagnostics in export",
                "Incluir diagnóstico experimental de nuvens na exportação"));
            toggle.onchange = ()=>{ experimentalEnabled=toggle.checked; };
            const comparison = node("details","",details);
            comparison.className = "sunset-cloud-comparison";
            node("summary",text("Compare established and experimental cloud evidence",
                "Comparar dados de nuvens habituais e experimentais"),comparison);
            node("p",text("The established path samples the visible solar disk. The experiment traces the geometric Sun centre.",
                "O percurso habitual amostra o disco solar visível. O ensaio segue o centro geométrico do Sol."),comparison);
            const selector = node("select","",node("label",text("Forecast time ","Hora da previsão "),comparison));
            const rows = prediction.timeline;
            rows.forEach((row,index)=>{node("option",format(row.instantMs),selector).value=index;});
            const beforeSunset = rows.reduce((index,row,i)=>row.disk?.rays?.length?i:index,0);
            selector.value=beforeSunset;
            const output = node("div","",comparison);
            const missing = text("Unavailable","Indisponível");
            const percent = value=>Number.isFinite(value)?(value*100).toFixed(0)+"%":missing;
            const reasonLabels = {
                "regional-forecast-unavailable":text("Regional forecast unavailable","Previsão regional indisponível"),
                "missing-spatial-support":text("Forecast does not cover part of the ray","A previsão não cobre parte do percurso"),
                "missing-conditional-optics":text("Cloud optical depth unavailable","Espessura óptica da nuvem indisponível"),
                "wavelength-mismatch-or-unselected":text("No matching wavelength selected","Sem comprimento de onda correspondente"),
                "earth-blocked":text("Sun centre below the geometric horizon","Centro do Sol abaixo do horizonte geométrico"),
                "missing-geometry":text("Ray geometry unavailable","Geometria do percurso indisponível"),
                "sea-horizon-occultation":text("Solar disk below the sea horizon","Disco solar abaixo do horizonte marítimo"),
                "cloud-transmission-unresolved":text("Cloud transmission unresolved","Transmissão pelas nuvens indeterminada"),
                "missing-aod":text("Aerosol optical depth unavailable","Espessura óptica dos aerossóis indisponível"),
                "aod-outside-lut":text("Aerosol optical depth outside the reference range","Espessura óptica dos aerossóis fora do intervalo de referência")
            };
            const showComparison = ()=>{
                if (!comparison.open || !rows[selector.value]) return;
                const {established,experimental} = experimentalCloud.compareSunset(record,rows[selector.value]);
                output.replaceChildren();
                for (const [title,value] of [[text("Established","Habitual"),established],[text("Experimental","Experimental"),experimental]]) {
                    node("strong",title,output);
                    const range = value.transmission?.map(percent);
                    const transmission = range ? range[0]===range[1]?range[0]:range.join(" – ") : missing;
                    node("p",text("Solar transmission ","Transmissão solar ")+transmission+
                        " · "+text("Path coverage ","Cobertura do percurso ")+percent(value.coverage),output);
                    node("p",text("Directional evidence ","Dados direcionais ")+(value.source || missing),output);
                    if (value===experimental && value.missingOpticsKm>0) {
                        node("p",text("Supported path with unresolved optics ","Percurso coberto com propriedades ópticas indeterminadas ")+
                            value.missingOpticsKm.toFixed(1)+" km",output);
                    }
                    const reasons = [...value.reasons,...(value.state==="earth-blocked" || value.state==="missing-geometry"?[value.state]:[])];
                    if (reasons.length) node("small",reasons.map(reason=>reasonLabels[reason]??reason).join(" · "),output);
                }
                onResize();
            };
            comparison.ontoggle = showComparison;
            selector.onchange = showComparison;
        }
        const exportData=()=>({
            schemaVersion:5,event:current.event,
            originalForecastId:snapshot?.id??null,
            prospectiveForecastRevisions:[...new Map([snapshot,...(reviewRecord?.prospectiveForecastRevisions??revisionCache.get(key)??[]),
                record?.kind==="prospective"?record:null].filter(Boolean).map(revision=>[revision.id,revision])).values()],
            assessment:!record || record.kind==="prospective"?null:record,
            selectedRecordId:record?.id??null,
            interpretation:prediction?sunsetInterpretation.describe(prediction,current.portuguese):null,
            legacyReplay:recovered?.samples.length?recovered:undefined,
            reconstructionRevisions:read(key+"/revisions")??[],
            baselineSnapshot:read(baselineKey),observations:readObservations(),
            experimentalCloud:dev && experimentalEnabled ? experimentalCloud.sunsetReport(record) : undefined
        });
        const form=node("form","",details);
        form.className="sunset-observation";
        const controls=observationFields.map(([name,en,pt,choices])=>{
            const label=node("label",text(en,pt),form);
            const control=node(choices?"select":"input","",label);
            if (choices) {
                node("option",name==="setting"?text("Choose a setting","Escolher local"):text("Not observed","Não observado"),control).value="";
                for (const [value,english,portuguese] of choices) node("option",text(english,portuguese),control).value=value;
            } else control.type="text";
            return [name,control];
        });
        node("small",text("Leave any unobserved field blank. Do not look directly at the Sun.",
            "Deixe em branco o que não observou. Não olhe diretamente para o Sol."),form);
        const comments=node("textarea","",node("label",text("Optional comments","Comentários opcionais"),form));
        comments.rows=2;
        const count=node("p","",form);
        const showCount=()=>count.textContent=`${text("Observations saved","Observações guardadas")}: ${readObservations().length}`;
        showCount();
        const feedback=node("p","",form);
        feedback.setAttribute("role","status");
        button(text("Save observation now","Guardar observação agora"),form,async ()=>{
            const utcMs=Date.now();
            const beach=current.beach;
            if(sunsetIntegrated.eventAt(beach,utcMs)?.id!==key) {
                feedback.textContent=text("Select the current sunset event to record an observation.",
                    "Selecione o evento de pôr do sol atual para registar uma observação.");
                return;
            }
            const readings=Object.fromEntries(controls.map(([name,control])=>{
                const value=control.value.trim();
                return [name,value===""?null:/^[0-8]$/.test(value) && !["hue","observerId"].includes(name)?Number(value):value];
            }));
            const {setting,observerId,...observation}=readings;
            if (!setting) {
                feedback.textContent=text("Choose outdoors or remote assessment.","Escolha observação ao ar livre ou avaliação remota.");
                return;
            }
            const rows=prediction?.timeline??[];
            const row=rows.length&&utcMs>=rows[0].instantMs&&utcMs<=rows.at(-1).instantMs?closest(rows,utcMs):null;
            const {id,name,latitude,longitude}=beach;
            const env=getApplicationEnvironment();
            const observedInputs=env.beach?.id===id?{
                cams:sampleHourlyAerosol(env.aerosol,utcMs,utcMs),
                visibilityMetres:sunsetResearch.visibilityAt(env.weather,beach,utcMs)
            }:null;
            const observationRecord={utcMs,location:{id,name,latitude,longitude,timeZone:current.event.zone},
                eventId:key,setting,observerId,predictionVersion:prediction?.version??null,
                modelVersions:{lut:prediction?.lutVersion??null,regional:row?.directional?.product??null,
                    baseline:sunsetDiagnostics.version},
                snapshotId:record?.kind==="prospective"?record.id:snapshot?.id??null,assessmentKind:record?.kind??null,
                evidenceStates:row?{disk:row.disk.state,sky:row.atmosphere.state,cloud:row.scenery.state,
                    atmosphereAfterglow:prediction.afterglow.atmosphere.state,
                    cloudAfterglow:prediction.afterglow.cloudDiffuse.state}:null,
                forecastCapturedAtMs:(record?.kind==="prospective"?record:snapshot)?.prediction.asOfMs??null,
                forecastInitializedAtMs:row?.directional?.initializedAtMs??null,forecastValidTimeMs:row?.instantMs??null,
                directionalValidTimeMs:row?.directional?.validTimeMs??null,
                solarGeometry:sunsetPrediction.sunAt(beach,utcMs,current.event.zone),
                atmosphericInputs:row?{cams:row.cams,profile:row.selection,visibilityMetres:row.visibilityMetres}:null,
                observationTimeWeatherInputs:observedInputs,
                observation,comments:comments.value.trim()||null,
                display:{...atmosphericDisplay.normalize(appState.settings),engine:appState.settings.skyRenderingEngine,
                    skyEnabled:appState.settings.skyEnabled,skyClouds:appState.settings.skyClouds,
                    cloudExposureMatching:liveSkyController?.getCloudExposureMatching()??0}};
            const persisted=await withStorageLock(observationKey,()=>
                write(observationKey,[...readOwnObservations(),observationRecord]));
            if(!persisted) {
                feedback.textContent=text("Could not save locally.","Não foi possível guardar localmente.");
                return;
            }
            form.reset();
            showCount();
            feedback.textContent=snapshot?text("Observation saved.","Observação guardada."):
                text("Observation saved without a prospective forecast.","Observação guardada sem previsão prospetiva.");
        });
        return ()=>download(exportData());
    }
    function render(record) {
        const opened=body.querySelector(".sunset-research")?.open;
        const analysisOpened=body.querySelector(".sunset-analysis")?.open===true;
        body.replaceChildren();
        const {event}=current;
        if(!event) { node("p",text("Sunset unavailable.","Pôr do sol indisponível."));return; }
        node("strong",`${text("Sunset","Pôr do sol")} · ${format(event.sunsetMs,true)}`);
        if(status) node("p",status);
        const saved=reviewRecord?.snapshot??read(event.id);
        const newest=(reviewRecord?.prospectiveForecastRevisions??revisionCache.get(event.id))?.at(-1);
        if (saved && record?.kind==="prospective") {
            node("p",`${text("Original forecast","Previsão original")} · ${format(saved.prediction.asOfMs,true,true)}`);
            if (newest) {
                node("p",`${text("Latest forecast","Previsão mais recente")} · ${format(newest.prediction.asOfMs,true,true)}`);
                if (!reviewRecord) button(mode==="original"?text("Show latest forecast","Mostrar previsão mais recente"):
                    text("Show original forecast","Mostrar previsão original"),body,()=>{
                    mode=mode==="original"?null:"original";
                    renderedKey=null;
                    refresh();
                });
            }
        }
        if (saved && !reviewRecord && Date.now()>=event.sunsetMs) {
            button(mode==="reconstruction"?text("Show saved forecast","Mostrar previsão guardada"):
                text("Show retrospective reconstruction","Mostrar reconstrução retrospetiva"),body,()=>{
                mode=mode==="reconstruction"?null:"reconstruction";
                renderedKey=null;
                refresh();
            });
        }
        if (record?.kind?.startsWith("retrospective")) {
            const rows=record.prediction.timeline;
            const gaps=rows.filter(row=>row.timeStatus==="elapsed" && (!row.selection || !row.directional ||
                !row.localWeather?.visibility || !row.localWeather?.relative_humidity_2m ||
                !row.localWeather?.cloud_cover_low || !row.localWeather?.cloud_cover_mid ||
                !row.localWeather?.cloud_cover_high)).length;
            if (gaps) node("p",text("Some event times have missing atmospheric or cloud data.",
                "Faltam dados atmosféricos ou de nebulosidade em algumas horas do evento."));
            if (rows.some(row=>row.timeStatus==="forecast-only-or-pending")) node("p",
                text("Times still ahead contain forecast data or are pending.",
                    "As horas futuras contêm previsões ou aguardam dados."));
            button(text("Refresh reconstruction","Atualizar reconstrução"),body,()=>refresh(true));
        }
        const prediction=record?.prediction;
        if(prediction) presentation(prediction,analysisOpened);
        if (!pending) {
            const exportEvent=research(record);
            const action=button(text("Export sunset data and traces (JSON)","Exportar dados e séries do pôr do sol (JSON)"),
                body,exportEvent);
            action.className="sunset-export";
            body.insertBefore(action,body.querySelector(".sunset-analysis, .sunset-research"));
        }
        const researchPanel=body.querySelector(".sunset-research");
        if(researchPanel && opened) researchPanel.open=true;
        onResize();
    }
    async function refresh(revalidate=false) {
        if(!element.open || !current) return;
        const {event,beach}=current;
        if(!event) {
            if(renderedKey!=="no-event") {renderedKey="no-event";render(null);}
            return;
        }
        const saved=read(event.id);
        const env=getApplicationEnvironment();
        const regionalStatus=getRegionalModelFeedStatus();
        const requestKey=[event.id,current.portuguese,current.simulated,mode,Date.now()>=event.sunsetMs,
            env.aerosol?.fetchedAtMs,env.status?.fetchedAtMs,regionalStatus,
            env.atmosphere?.inputs.directionalModel?.initializedAtMs].join("/");
        if(pending || !revalidate && requestKey===renderedKey) return;
        renderedKey=requestKey;
        const asOfMs=Date.now();
        if(!sameObserver(env.beach,beach)) {
            renderedKey=null;
            return;
        }
        const simulated=current.simulated;
        const selectedMode=mode;
        const active=()=>current.event?.id===event.id && simulated===current.simulated &&
            selectedMode===mode && element.open && !element.closest("[hidden]") &&
            sameObserver(getApplicationEnvironment().beach,beach);
        const prospective=!simulated && asOfMs<event.sunsetMs;
        const retrospective=asOfMs>=event.sunsetMs;
        if (saved && mode!=="reconstruction" && (!prospective || mode==="original")) {
            pending=true;
            const revisions=await forecastRevisions(event.id);
            pending=false;
            if (!active()) {
                renderedKey=null;
                refresh();
                return;
            }
            status=text("Saved prospective forecast","Previsão prospetiva guardada");
            render(mode==="original"?saved:revisions.at(-1)??saved);
            return;
        }
        const pilot=prospective && atmosphericArchive.supportsPilot(beach);
        if(prospective && !saved && !pilot && regionalStatus==="idle" && regionalAtmosphere.supportsMainland(beach) &&
            event.sunsetMs-asOfMs>15000 && !env.atmosphere?.inputs.directionalModel) {
            status=text("Checking shared directional forecast…","A consultar a previsão direcional partilhada…");
            render(null);
            return;
        }
        pending=true;
        status=text("Loading physical forecast…","A carregar a previsão física…");
        render(null);
        const window=retrospective || pilot?sunsetIntegrated.reconstructionWindow(beach,event):null;
        const [reference,archive]=await Promise.all([atmosphericSkyLut.load().catch(()=>null),
            window?atmosphericArchive.load(beach,window.startMs,window.endMs,asOfMs,{revalidate}):null]);
        pending=false;
        if(!active()) {
            renderedKey=null;
            refresh();
            return;
        }
        const eventWindow=window??sunsetIntegrated.reconstructionWindow(beach,event);
        const local=atmosphericArchive.localInputs(beach,env,eventWindow.startMs,eventWindow.endMs,asOfMs,
            archive??{evidence:[]});
        const observationKey=event.id+"/observations";
        const outdoor=window?(read(observationKey)??[]).filter(row=>row.setting==="outdoors" &&
            row.utcMs>=window.startMs && row.utcMs<=Math.min(window.endMs,asOfMs) &&
            Object.values(row.observation??{}).some(value=>value!==null && value!=="")):[];
        const regionalAt=time=>{
            if (retrospective) return atmosphericArchive.regionalAt(archive,beach,time,asOfMs);
            if (archive?.pilotStatus==="pilot-available") {
                const archived=atmosphericArchive.regionalAt(archive,beach,time,asOfMs);
                if (archived) return archived;
            }
            const data=getRegionalAtmosphere(beach,asOfMs,time);
            return data?.directionalModel?.receivedAtMs>asOfMs ? null : data;
        };
        const reconstruction=retrospective?{...local,observationsAt:time=>{
            const observations=outdoor.filter(row=>Math.abs(row.utcMs-time)<=150000)
                .map(({utcMs,location,observation})=>({utcMs,location,observation,source:"outdoor-observation"}));
            const satellite=time<=asOfMs?atmosphericArchive.satelliteAt(archive,beach,time):null;
            if (satellite) observations.push(satellite);
            return observations;
        }}:null;
        const prediction=sunsetIntegrated.evaluate({beach,event,asOfMs,aerosol:env.aerosol,weather:env.weather,
            regionalAt,reference,reconstruction,localInputs:local});
        const legacy=sunsetDiagnostics.replay(beach,prediction);
        const canSave=prospective && Date.now()<event.sunsetMs &&
            (prediction.support.atmosphericSamples>0 || prediction.support.directionalSamples>0);
        const satelliteTimes=prediction.timeline.flatMap(row=>(row.observations??[])
            .filter(observation=>observation.kind==="satellite-cloud-retrieval").map(observation=>observation.observedAtMs));
        const kind=canSave?"prospective":!retrospective?"preview":outdoor.length || satelliteTimes.length?
            "retrospective-with-observations":"retrospective";
        const record={id:event.id+"/"+asOfMs,kind,prediction,legacy,location:{id:beach.id,name:beach.name,
            latitude:beach.latitude,longitude:beach.longitude,timeZone:event.zone}};
        record.provenance={local:local.metadata,...(archive?{pilotStatus:archive.pilotStatus}:null)};
        const savedNow=canSave && await withStorageLock(event.id,async ()=>{
            if (!active() || Date.now()>=event.sunsetMs) return null;
            const original=read(event.id);
            if (!original) return write(event.id,record)?record:null;
            const revisions=await forecastRevisions(event.id);
            const latest=revisions.at(-1)??original;
            if (active() && Date.now()<event.sunsetMs && latest.prediction.asOfMs<asOfMs &&
                materialUpdate(latest,record) && await forecastRevisions(event.id,[...revisions,record])) return record;
            return latest;
        });
        if (!active() || renderedKey!==requestKey) return;
        if (savedNow) {
            status=text("Saved prospective forecast","Previsão prospetiva guardada");
            render(savedNow);
            return;
        }
        if (record.kind==="prospective") record.kind="preview";
        if (retrospective) {
            const revisionKey=event.id+"/revisions";
            const sources=archive.runs.map(run=>run.source);
            record.provenance={local:local.metadata,regional:sources,regionalStatus:archive.reason,
                outdoorSampleCount:outdoor.length,satelliteObservedTimes:[...new Set(satelliteTimes)]};
            const signature=JSON.stringify([local.metadata.weather?.retrievedAtMs,local.metadata.aerosol?.retrievedAtMs,
                sources,outdoor.map(row=>row.utcMs),satelliteTimes,prediction.timeline.filter(row=>row.timeStatus==="elapsed").length]);
            const revisions=read(revisionKey)??[];
            if (revisions.at(-1)?.signature===signature) record.id=revisions.at(-1).id;
            else write(revisionKey,[...revisions.slice(-9),{id:record.id,kind,asOfMs,signature,provenance:record.provenance}]);
        }
        status=record.kind==="retrospective-with-observations"?
            (outdoor.length?text("Retrospective reconstruction · includes outdoor observations",
                "Reconstrução retrospetiva · inclui observações ao ar livre"):
                text("Retrospective reconstruction · includes satellite observations",
                    "Reconstrução retrospetiva · inclui observações de satélite")):
            record.kind==="retrospective"?
            text("Retrospective reconstruction · archived forecasts where available","Reconstrução retrospetiva · previsões arquivadas quando disponíveis"):
            text("Preview only. No prospective snapshot saved.","Pré-visualização sem previsão prospetiva guardada.");
        render(record);
    }
    function sunsetEvent(instantMs,beach,simulated,civilTime) {
        if (simulated && civilTime && beach && sunsetIntegrated.zoneFor(beach)==="Atlantic/Azores") {
            const civil=environmentContext.parseCivil(civilTime);
            const offset=environmentContext.clock(instantMs,"Atlantic/Azores").utcOffsetSeconds;
            if (civil) instantMs=civil.getTime()-offset*1000;
        }
        return sunsetIntegrated.eventAt(beach,instantMs);
    }

    if (compact) {
        const section=document.createElement("section");
        section.className="sunset-compact";
        const heading=document.createElement("h3");
        const readings=document.createElement("dl");
        section.append(heading,readings);
        let latestPrediction=null, displayKey, workKey, eventKey;
        function showCompact(prediction) {
            const key=[eventKey,current.portuguese,prediction?.asOfMs].join("/");
            if (key===displayKey) return;
            displayKey=key;
            heading.textContent=text("Sunset prediction","Previsão do pôr do sol");
            readings.replaceChildren();
            for (const [label,description] of sunsetInterpretation.compact(prediction,current.portuguese)) {
                node("dt",label,readings);
                node("dd",description,readings);
            }
            onResize();
        }
        function refreshCompact(env=getApplicationEnvironment()) {
            if (!current || !section.isConnected || section.closest("[hidden]")) return;
            const {event,beach,simulated}=current;
            const asOfMs=Date.now();
            const expired=event && asOfMs>=event.sunsetMs;
            const regional=env.atmosphere?.inputs.directionalModel;
            const nextEvent=[event?.id,simulated].join("/");
            if (nextEvent!==eventKey) {
                eventKey=nextEvent;
                latestPrediction=null;
            }
            if (!sameObserver(env.beach,beach)) {
                workKey=null;
                showCompact(null);
                return;
            }
            showCompact(latestPrediction);
            const key=[eventKey,Boolean(expired),env.aerosol?.fetchedAtMs,
                env.weather?.fetchedAtMs,env.status?.lastUpdated,env.status?.freshness,
                regional?.initializedAtMs,regional?.receivedAtMs,regional?.expiresAtMs].join("/");
            if (!event || key===workKey) return;
            workKey=key;
            // Yield to the popover paint before loading shared static assets or evaluating.
            setTimeout(async ()=>{
                const active=()=>key===workKey && section.isConnected && !section.closest("[hidden]") &&
                    sameObserver(getApplicationEnvironment().beach,beach);
                if (!active()) { if (key===workKey) workKey=null; return; }
                let prediction=expired?latestPrediction:null;
                if (expired) {
                    const saved=read(event.id);
                    if (saved?.kind==="prospective") {
                        const revisions=await forecastRevisions(event.id);
                        prediction=(revisions.at(-1)??saved).prediction;
                    }
                } else {
                    const reference=env.aerosol ? await atmosphericSkyLut.load().catch(()=>null) : null;
                    if (active() && Date.now()<event.sunsetMs) {
                        const {startMs,endMs}=sunsetIntegrated.reconstructionWindow(beach,event);
                        const localInputs=atmosphericArchive.localInputs(beach,env,startMs,endMs,asOfMs,
                            undefined,{retain:false});
                        prediction=sunsetIntegrated.evaluate({beach,event,asOfMs,aerosol:env.aerosol,
                            weather:env.weather,reference,localInputs,
                            regionalAt:time=>getRegionalAtmosphere(beach,asOfMs,time)});
                    }
                }
                if (active()) {
                    latestPrediction=prediction;
                    showCompact(prediction);
                } else if (key===workKey) workKey=null;
            },0);
        }
        subscribeApplicationEnvironment(refreshCompact);
        let lastUpdate;
        return {element:section,update(instantMs,beach,portuguese,{simulated=false,civilTime=null}={}) {
            const key=[Math.floor(instantMs/60000),beach?.id,beach?.latitude,beach?.longitude,
                portuguese,simulated].join("/");
            if (key===lastUpdate && workKey!==null) return;
            lastUpdate=key;
            current={beach,portuguese,simulated,event:sunsetEvent(instantMs,beach,simulated,civilTime)};
            refreshCompact();
        }};
    }

    if (reviewRecord) return {element,show(record,beach,portuguese) {
        current={beach,portuguese,event:record.prediction.event};
        summary.textContent=text("Sunset prediction","Previsão do pôr do sol");
        render(record);
    }};
    element.ontoggle=()=>{
        clearInterval(refreshTimer);
        if (element.open) refreshTimer=setInterval(()=>{
            if (!document.hidden && !element.closest("[hidden]")) refresh(true);
        },300000);
        syncLiveSkyRegionalFeed();
        refresh();
        onResize();
    };
    subscribeApplicationEnvironment(()=>{
        if(element.isConnected && !element.closest("[hidden]")) refresh();
    });
    return {element,update(instantMs,beach,portuguese,{simulated=false,civilTime=null}={}) {
        const event=sunsetEvent(instantMs,beach,simulated,civilTime);
        if (event?.id!==current?.event?.id) mode=null;
        current={beach,portuguese,simulated,event};
        summary.textContent=text("Sunset prediction","Previsão do pôr do sol");
        refresh();
    }};
}
