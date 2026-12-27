function createSunsetPredictionView(onResize) {
    const element=document.createElement("details");
    element.className="planet-telescope sunset-prediction";
    const summary=document.createElement("summary");
    const body=document.createElement("div");
    element.append(summary,body);
    const storagePrefix="praiasSunsetPrediction/";
    let current, renderedKey, pending, preview, status, assetFailure=false;
    const text=(en,pt)=>current?.portuguese?pt:en;
    function read(key) {
        try { return JSON.parse(localStorage.getItem(storagePrefix+key)); } catch { return null; }
    }
    function write(key,value) {
        try { localStorage.setItem(storagePrefix+key,JSON.stringify(value)); return true; } catch { return false; }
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
    function format(time,date=false) {
        return new Intl.DateTimeFormat(text("en-GB","pt-PT"),{timeZone:current.event.zone,
            ...(date?{day:"numeric",month:"short",year:"numeric"}:{}),hour:"2-digit",minute:"2-digit",
            hourCycle:"h23"}).format(time);
    }
    function closest(rows,time) {
        return rows.reduce((best,row)=>!best || Math.abs(row.instantMs-time)<Math.abs(best.instantMs-time)?row:best,null);
    }
    function download(data) {
        const url=URL.createObjectURL(new Blob([JSON.stringify(data,null,2)],{type:"application/json"}));
        const link=document.createElement("a");
        link.href=url;
        link.download=`praias-sunset-${current.event.date}.json`;
        link.click();
        setTimeout(()=>URL.revokeObjectURL(url),1000);
    }
    function timeline(prediction) {
        for(const [label,metric] of [
            [text("Clear-air sky light","Luz em céu limpo"),row=>row.atmosphere?.west.luminance],
            [text("Direct cloud illumination","Iluminação direta das nuvens"),row=>row.directional?.relativeDirectPotential]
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
                cell.title=`${format(row.instantMs)} · ${Number.isFinite(intensity)?intensity.toPrecision(3):text("Unknown","Desconhecido")}`;
            }
        }
        node("small",`${format(prediction.timeline[0].instantMs)} · ${format(prediction.event.sunsetMs)} ☉ · ${format(prediction.timeline.at(-1).instantMs)}`);
    }
    const observationFields=[
        ["diskVisible","Solar disk visible","Disco solar visível"],
        ["cloudIllumination","Cloud illumination","Iluminação das nuvens"],
        ["sunsetColour","Sunset colour","Cor do pôr do sol"],
        ["afterglow","Afterglow","Luz residual"],
        ["overall","Overall quality","Qualidade geral"]
    ];
    function research(snapshot,prediction) {
        const details=node("details");
        details.className="sunset-research";
        node("summary",text("Developer research and observations","Investigação e observações"),details);
        details.ontoggle=onResize;
        const legacy=snapshot?.legacy??preview?.legacy;
        node("p",legacy ?
            `${text("Existing scorer","Pontuação anterior")} · ${text("Disk","Disco")} ${legacy.disk?.toFixed(0)??"—"} · ${text("Colour","Cor")} ${legacy.colour?.toFixed(0)??"—"} · ${text("Afterglow","Luz residual")} ${legacy.afterglow?.toFixed(0)??"—"}` :
            text("Existing scorer unavailable.","Pontuação anterior indisponível."),details);
        node("p",text("Physical candidate reports separate indicators. Overall quality is uncalibrated.",
            "O candidato físico apresenta indicadores separados. A qualidade geral não está calibrada."),details);
        const traces=node("details","",details);
        node("summary",text("Physical traces and directional coverage","Dados físicos e cobertura direcional"),traces);
        const trace=node("pre","",traces);
        traces.ontoggle=()=>{
            if(traces.open && !trace.textContent) trace.textContent=JSON.stringify(prediction?.timeline??[],null,2);
            onResize();
        };
        const key=current.event.id;
        const observationKey=key+"/observations";
        const readObservations=()=>read(observationKey)??[];
        const form=node("form","",details);
        form.className="sunset-observation";
        const controls=observationFields.map(([name,en,pt],index)=>{
            const label=node("label",text(en,pt),form);
            const select=node("select","",label);
            const choices=[[ "",text("Unknown","Desconhecido")],...(index===0?
                [["true",text("Yes","Sim")],["false",text("No","Não")]]:
                Array.from({length:5},(_,i)=>[String(i),String(i)]))];
            for(const [value,title] of choices) node("option",title,select).value=value;
            return [name,select];
        });
        node("small",text("Intensity and quality: 0 none / very poor, 4 very strong / excellent.",
            "Intensidade e qualidade: 0 nula / muito fraca, 4 muito forte / excelente."),form);
        const comments=node("textarea","",node("label",text("Optional comments","Comentários opcionais"),form));
        comments.rows=2;
        const count=node("p","",form);
        const showCount=()=>count.textContent=`${text("Observations saved","Observações guardadas")}: ${readObservations().length}`;
        showCount();
        const feedback=node("p","",form);
        feedback.setAttribute("role","status");
        button(text("Save observation now","Guardar observação agora"),form,()=>{
            const utcMs=Date.now();
            const beach=current.beach;
            if(sunsetPrediction.eventAt(beach,utcMs)?.id!==key) {
                feedback.textContent=text("Select the current sunset event to record an observation.",
                    "Selecione o evento de pôr do sol atual para registar uma observação.");
                return;
            }
            const readings=Object.fromEntries(controls.map(([name,control])=>[name,control.value===""?null:
                name==="diskVisible"?control.value==="true":Number(control.value)]));
            if(Object.values(readings).every(value=>value===null)&&!comments.value.trim()) return;
            const rows=snapshot?.prediction.timeline??[];
            const row=rows.length&&utcMs>=rows[0].instantMs&&utcMs<=rows.at(-1).instantMs?closest(rows,utcMs):null;
            const {id,name,latitude,longitude}=beach;
            const record={utcMs,location:{id,name,latitude,longitude,timeZone:current.event.zone},
                eventId:key,predictionVersion:snapshot?.prediction.version??null,
                forecastCapturedAtMs:snapshot?.prediction.asOfMs??null,
                forecastInitializedAtMs:row?.directional?.initializedAtMs??null,forecastValidTimeMs:row?.instantMs??null,
                directionalValidTimeMs:row?.directional?.validTimeMs??null,
                solarElevation:sunsetPrediction.sunAt(beach,utcMs,current.event.zone).altitude,
                atmosphericInputs:row?{cams:row.cams,profile:row.selection,visibilityMetres:row.visibilityMetres}:null,
                observation:readings,comments:comments.value.trim()||null,
                display:{...atmosphericDisplay.normalize(appState.settings),engine:appState.settings.skyRenderingEngine,
                    cloudExposureMatching:liveSkyController?.getCloudExposureMatching()??0}};
            if(!write(observationKey,[...readObservations(),record])) {
                feedback.textContent=text("Could not save locally.","Não foi possível guardar localmente.");
                return;
            }
            form.reset();
            showCount();
            feedback.textContent=snapshot?text("Observation saved.","Observação guardada."):
                text("Observation saved without a prospective forecast.","Observação guardada sem previsão prospetiva.");
        });
        button(text("Export JSON","Exportar JSON"),details,()=>download({
            schemaVersion:1,event:current.event,snapshot,candidate:snapshot?null:prediction,observations:readObservations()
        }));
    }
    function render(record) {
        const opened=body.querySelector(".sunset-research")?.open;
        body.replaceChildren();
        const {event}=current;
        if(!event) { node("p",text("Sunset unavailable.","Pôr do sol indisponível."));return; }
        node("strong",`${text("Sunset","Pôr do sol")} · ${format(event.sunsetMs,true)}`);
        if(status) node("p",status);
        const prediction=record?.prediction;
        if(prediction) {
            const windows=prediction.windows;
            const unknown=text("Unknown","Desconhecido");
            const windowText=value=>value?`${format(value.startMs)}–${format(value.endMs)}`:unknown;
            const row=(name,value)=>node("p",`${name} · ${value}`);
            row(text("Overall sunset quality","Qualidade geral do pôr do sol"),text("Uncalibrated","Não calibrada"));
            const diskRows=prediction.timeline.filter(sample=>sample.disk.visibleFraction>0 &&
                sample.instantMs>=event.sunsetMs-15*60000);
            const path=diskRows.filter(sample=>sample.directional?.diskPathCoverage>0);
            row(text("Solar disk visibility","Visibilidade do disco solar"),unknown+(path.length ?
                ` · ${text("partial ICON path evidence","dados parciais ICON no trajeto")}`:""));
            row(text("Clear-air disk window","Período do disco em céu limpo"),windowText(windows.disk));
            row(text("Sunset colour potential","Potencial de cor do pôr do sol"),windowText(windows.colour));
            const lit=prediction.timeline.filter(sample=>sample.directional?.relativeDirectPotential>0).length;
            row(text("Illuminated cloud potential","Potencial de nuvens iluminadas"),lit ?
                windowText(windows.cloud)+` · ${text("sampled sectors","setores amostrados")}` : unknown);
            const glow=prediction.afterglow;
            row(text("Clear-air afterglow","Luz residual em céu limpo"),glow ?
                `${windowText(windows.afterglow)} · Y ${glow.relativePeakLuminance.toPrecision(2)} · ${glow.durationMinutes===null?
                    unknown:`${glow.durationMinutes} min`}` : unknown);
            timeline(prediction);
            row(text("Forecast confidence","Confiança da previsão"),
                text("Uncalibrated","Não calibrada")+` · ICON ${prediction.confidence.directionalSamples}/${prediction.confidence.totalSamples}`);
            node("small",text("Clear-air indicators and sparse model support. Cloud opacity, terrain and visible afterglow remain uncertain.",
                "Indicadores em céu limpo e cobertura limitada do modelo. A opacidade das nuvens, o relevo e a luz residual visível são incertos."));
            research(record===preview?null:record,prediction);
        } else if(!pending) research(null,null);
        const researchPanel=body.querySelector(".sunset-research");
        if(researchPanel && opened) researchPanel.open=true;
        onResize();
    }
    async function refresh() {
        if(!element.open || !current) return;
        const {event,beach}=current;
        if(!event) {
            if(renderedKey!=="no-event") {renderedKey="no-event";render(null);}
            return;
        }
        const saved=read(event.id);
        const env=getApplicationEnvironment();
        const regionalStatus=getRegionalModelFeedStatus();
        const requestKey=[event.id,current.portuguese,env.aerosol?.fetchedAtMs,env.status?.fetchedAtMs,
            regionalStatus,env.atmosphere?.inputs.directionalModel?.initializedAtMs].join("/");
        if(saved) {
            const key=`saved/${event.id}/${current.portuguese}`;
            if(renderedKey!==key) {
                renderedKey=key;
                status=text("Saved prospective forecast","Previsão prospetiva guardada");
                render(saved);
            }
            return;
        }
        if(pending || requestKey===renderedKey) return;
        renderedKey=requestKey;
        const asOfMs=Date.now();
        if(asOfMs>=event.sunsetMs) {
            status=text("No forecast was saved before this sunset.","Não foi guardada uma previsão antes deste pôr do sol.");
            render(null);
            return;
        }
        if(env.beach?.id!==beach.id || env.beach.latitude!==beach.latitude || env.beach.longitude!==beach.longitude) return;
        if(regionalStatus==="idle" && regionalAtmosphere.supportsMainland(beach) &&
            event.sunsetMs-asOfMs>15000 && !env.atmosphere?.inputs.directionalModel) {
            status=text("Checking shared directional forecast…","A consultar a previsão direcional partilhada…");
            render(null);
            return;
        }
        pending=true;
        status=text("Loading physical forecast…","A carregar a previsão física…");
        render(null);
        const reference=assetFailure?null:await atmosphericSkyLut.load().catch(()=>{assetFailure=true;return null;});
        pending=false;
        if(current.event?.id!==event.id || !element.open) {
            renderedKey=null;
            refresh();
            return;
        }
        const regionalAt=time=>{
            const data=getRegionalAtmosphere(beach,asOfMs,time);
            return data?.directionalModel?.receivedAtMs>asOfMs ? null : data;
        };
        const prediction=sunsetPrediction.evaluate({beach,event,asOfMs,aerosol:env.aerosol,weather:env.weather,regionalAt,reference});
        const legacy=sunsetDiagnostics.evaluate(beach,asOfMs,event.sunsetMs,time=>({...regionalAt(time),
            visibility:sunsetResearch.visibilityAt(env.weather,beach,time)}));
        preview={prediction,legacy,location:{id:beach.id,name:beach.name,latitude:beach.latitude,
            longitude:beach.longitude,timeZone:event.zone}};
        const useful=prediction.confidence.atmosphericSamples>0 || prediction.confidence.directionalSamples>0;
        if(useful && Date.now()<event.sunsetMs && (read(event.id) || write(event.id,preview))) {
            renderedKey=null;
            refresh();
        } else {
            status=text("Preview only. No prospective snapshot saved.","Pré-visualização. Sem previsão prospetiva guardada.");
            render(preview);
        }
    }
    element.ontoggle=()=>{
        syncLiveSkyRegionalFeed();
        refresh();
        onResize();
    };
    subscribeApplicationEnvironment(()=>{
        if(element.isConnected && !element.closest("[hidden]")) refresh();
    });
    return {element,update(instantMs,beach,portuguese) {
        current={beach,portuguese,event:sunsetPrediction.eventAt(beach,instantMs)};
        summary.textContent=text("Sunset prediction","Previsão do pôr do sol");
        refresh();
    }};
}
