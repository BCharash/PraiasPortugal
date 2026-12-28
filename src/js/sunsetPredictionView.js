function createSunsetPredictionView(onResize) {
    const element=document.createElement("details");
    element.className="planet-telescope sunset-prediction";
    const summary=document.createElement("summary");
    const body=document.createElement("div");
    element.append(summary,body);
    const storagePrefix="praiasSunsetPrediction/";
    let current, renderedKey, pending, status, mode, refreshTimer;
    let revisionDatabase;
    const revisionCache=new Map();
    const text=(en,pt)=>current?.portuguese?pt:en;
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
    function download(data,physical=false) {
        const url=URL.createObjectURL(new Blob([JSON.stringify(data,null,2)],{type:"application/json"}));
        const link=document.createElement("a");
        link.href=url;
        link.download=`praias-sunset-${physical?"physical-traces-":""}${current.event.date}.json`;
        link.click();
        setTimeout(()=>URL.revokeObjectURL(url),1000);
    }
    function timeline(prediction) {
        for(const [label,metric] of [
            [text("Clear-air sky light","Luz em céu limpo"),row=>row.atmosphere?.directionalContrast?.westY],
            [text("Potential direct cloud illumination","Potencial de iluminação direta das nuvens"),row=>row.scenery?.directPotential]
        ]) {
            node("small",label);
            const plot=node("div","",body);
            plot.className="sunset-timeline";
            plot.setAttribute("role","img");
            plot.setAttribute("aria-label",label+" · "+text("Gaps are unknown","As lacunas são desconhecidas"));
            const values=prediction.timeline.map(metric);
            const max=Math.max(Number.EPSILON,...values.map(value=>value??0));
            for(const [i,row] of prediction.timeline.entries()) {
                const cell=node("span","",plot), intensity=values[i];
                cell.className=Number.isFinite(intensity)?"sunset-light":"sunset-unknown";
                if(Number.isFinite(intensity)) cell.style.setProperty("--sunset-light",Math.max(3,100*intensity/max)+"%");
                cell.toggleAttribute("data-sunset",row.instantMs===prediction.event.sunsetMs);
                cell.title=row.timeStatus==="forecast-only-or-pending"?
                    format(row.instantMs)+" · "+text("Forecast or pending","Previsão ou pendente"):
                    Number.isFinite(intensity)?format(row.instantMs):
                    `${format(row.instantMs)} · ${text("Unknown","Desconhecido")}`;
            }
        }
        node("small",`${format(prediction.timeline[0].instantMs)} · ${format(prediction.event.sunsetMs)} ☉ · ${format(prediction.timeline.at(-1).instantMs)}`);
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
        const snapshot=read(current.event.id)??(record?.kind==="prospective"?record:null);
        const legacy=record?.legacy;
        node("p",legacy ?
            `${text("Existing scorer","Pontuação anterior")} · ${text("Disk","Disco")} ${legacy.disk?.toFixed(0)??"—"} · ${text("Colour","Cor")} ${legacy.colour?.toFixed(0)??"—"} · ${text("Afterglow","Luz residual")} ${legacy.afterglow?.toFixed(0)??"—"}` :
            text("Existing scorer unavailable.","Pontuação anterior indisponível."),details);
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
        const readObservations=()=>[...(read(baselineKey+"/observations")??[]),...readOwnObservations()];
        const exportData=()=>({
            schemaVersion:4,event:current.event,snapshot,
            prospectiveForecastRevisions:[snapshot,...(revisionCache.get(key)??[])].filter(Boolean),
            assessment:!record || record.kind==="prospective"?null:record,
            selectedPrediction:prediction??null,reconstructionRevisions:read(key+"/revisions")??[],
            baselineSnapshot:read(baselineKey),observations:readObservations()
        });
        if (prediction) {
            const exportTraces=button(text("Export physical traces JSON","Exportar dados físicos JSON"),traces,
                ()=>download(exportData(),true));
            traces.insertBefore(exportTraces,trace);
        }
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
        button(text("Export sunset JSON","Exportar pôr do sol JSON"),details,()=>download(exportData()));
    }
    function render(record) {
        const opened=body.querySelector(".sunset-research")?.open;
        body.replaceChildren();
        const {event}=current;
        if(!event) { node("p",text("Sunset unavailable.","Pôr do sol indisponível."));return; }
        node("strong",`${text("Sunset","Pôr do sol")} · ${format(event.sunsetMs,true)}`);
        if(status) node("p",status);
        const saved=read(event.id);
        const newest=revisionCache.get(event.id)?.at(-1);
        if (saved && record?.kind==="prospective") {
            node("p",`${text("Original forecast","Previsão original")} · ${format(saved.prediction.asOfMs,true,true)}`);
            if (newest) {
                node("p",`${text("Latest forecast","Previsão mais recente")} · ${format(newest.prediction.asOfMs,true,true)}`);
                button(mode==="original"?text("Show latest forecast","Mostrar previsão mais recente"):
                    text("Show original forecast","Mostrar previsão original"),body,()=>{
                    mode=mode==="original"?null:"original";
                    renderedKey=null;
                    refresh();
                });
            }
        }
        if (saved && Date.now()>=event.sunsetMs) {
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
        if(prediction) {
            const rows=prediction.timeline;
            const row=(name,value)=>{
                const line=node("p");
                node("strong",name,line);
                line.append(" · "+value);
            };
            const hasDirectional=prediction.support.directionalSamples>0;
            const visible=rows.filter(sample=>sample.disk.visibleFraction>0);
            const cloudEvidence=visible.some(sample=>sample.disk.cloudObstruction==="intersecting-cloud-cover");
            const clearPaths=visible.some(sample=>sample.disk.cloudObstruction==="clear-in-model");
            row(text("Solar disk visibility","Visibilidade do disco solar"),cloudEvidence?
                text("Cloud cover intersects some viewing paths. Visibility is uncertain.",
                    "Há nebulosidade em alguns trajetos de observação. A visibilidade é incerta."):
                clearPaths?text("Some sampled viewing paths are clear in the forecast.",
                    "Alguns trajetos de observação estão desimpedidos na previsão."):
                text("Solar geometry available. Cloud obstruction remains uncertain.",
                    "Geometria solar disponível. A ocultação por nuvens é incerta."));
            const hasAtmosphere=prediction.support.atmosphericSamples>0;
            const outside=rows.some(sample=>sample.selection?.unsupported);
            row(text("Sky colours","Cores do céu"),hasAtmosphere?
                outside?text("Clear-air colour potential uses the edge of the aerosol model.",
                    "O potencial de cor em céu limpo usa o limite do modelo de aerossóis."):
                    text("Clear-air colour potential available.","Potencial de cor em céu limpo disponível."):
                text("Event-time aerosol data unavailable.","Dados de aerossóis indisponíveis para o evento."));
            row(text("Cloud scenery","Cenário de nuvens"),hasDirectional?
                text("Forecast samples cover parts of the sky.","A previsão cobre partes do céu."):
                text("Directional cloud forecast unavailable.","Previsão direcional de nuvens indisponível."));
            row(text("Afterglow","Luz residual"),hasAtmosphere?
                text("Clear-air light after sunset can be estimated. Visible duration is uncertain.",
                    "É possível estimar a luz em céu limpo após o pôr do sol. A duração visível é incerta."):
                text("Available data are insufficient to estimate the glow.","Dados insuficientes para estimar a luz residual."));
            timeline(prediction);
            research(record);
        } else if(!pending) research(null);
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
        if(asOfMs<event.sunsetMs &&
            (env.beach?.id!==beach.id || env.beach.latitude!==beach.latitude || env.beach.longitude!==beach.longitude)) {
            renderedKey=null;
            return;
        }
        const simulated=current.simulated;
        const selectedMode=mode;
        const prospective=!simulated && asOfMs<event.sunsetMs;
        const retrospective=asOfMs>=event.sunsetMs;
        if (saved && mode!=="reconstruction" && (!prospective || mode==="original")) {
            pending=true;
            const revisions=await forecastRevisions(event.id);
            pending=false;
            if (current.event?.id!==event.id || selectedMode!==mode || !element.open) {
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
        if(current.event?.id!==event.id || simulated!==current.simulated || selectedMode!==mode || !element.open) {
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
            if (retrospective || archive?.runs.some(run=>run.region==="santa-cruz-pilot-v1")) {
                return atmosphericArchive.regionalAt(archive,beach,time,asOfMs);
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
        const legacy=sunsetDiagnostics.evaluate(beach,asOfMs,event.sunsetMs,time=>({...regionalAt(time),
            visibility:sunsetResearch.visibilityAt(env.weather,beach,time)}));
        const canSave=prospective && Date.now()<event.sunsetMs &&
            (prediction.support.atmosphericSamples>0 || prediction.support.directionalSamples>0);
        const satelliteTimes=prediction.timeline.flatMap(row=>(row.observations??[])
            .filter(observation=>observation.kind==="satellite-cloud-retrieval").map(observation=>observation.observedAtMs));
        const kind=canSave?"prospective":!retrospective?"preview":outdoor.length || satelliteTimes.length?
            "retrospective-with-observations":"retrospective";
        const record={id:event.id+"/"+asOfMs,kind,prediction,legacy,location:{id:beach.id,name:beach.name,
            latitude:beach.latitude,longitude:beach.longitude,timeZone:event.zone}};
        record.provenance={local:local.metadata};
        const savedNow=canSave && await withStorageLock(event.id,async ()=>{
            if (Date.now()>=event.sunsetMs) return null;
            const original=read(event.id);
            if (!original) return write(event.id,record)?record:null;
            const revisions=await forecastRevisions(event.id);
            const latest=revisions.at(-1)??original;
            if (Date.now()<event.sunsetMs && latest.prediction.asOfMs<asOfMs &&
                materialUpdate(latest,record) && await forecastRevisions(event.id,[...revisions,record])) return record;
            return latest;
        });
        if (current.event?.id!==event.id || simulated!==current.simulated ||
            selectedMode!==mode || renderedKey!==requestKey || !element.open) return;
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
        if (simulated && civilTime && beach && sunsetIntegrated.zoneFor(beach)==="Atlantic/Azores") {
            const civil=environmentContext.parseCivil(civilTime);
            const offset=environmentContext.clock(instantMs,"Atlantic/Azores").utcOffsetSeconds;
            if (civil) instantMs=civil.getTime()-offset*1000;
        }
        const event=sunsetIntegrated.eventAt(beach,instantMs);
        if (event?.id!==current?.event?.id) mode=null;
        current={beach,portuguese,simulated,event};
        summary.textContent=text("Sunset prediction","Previsão do pôr do sol");
        refresh();
    }};
}
