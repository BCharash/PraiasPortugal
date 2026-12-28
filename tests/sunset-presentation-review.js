// Local review only. Pass the original 28 December export in the fixture query parameter.
(async ()=>{
    const params=new URLSearchParams(location.search);
    const result=document.getElementById("result");
    try {
        const response=await fetch(params.get("fixture"));
        if (!response.ok) throw new Error("Cannot read the reference fixture");
        const fixture=await response.json();
        const record=fixture.prospectiveForecastRevisions.at(-1);
        const pt=params.has("pt");
        document.documentElement.lang=pt?"pt-PT":"en-GB";
        document.querySelector("h2").textContent=pt?"Santa Rita Sul · 28 de dezembro":"Santa Rita Sul · 28 December";
        const view=createSunsetPredictionView(()=>{},fixture);
        document.getElementById("view").append(view.element);
        view.element.open=true;
        view.show(record,record.location,pt);
        const analysis=view.element.querySelector(".sunset-analysis");
        const separate=view.element.querySelector(".sunset-research");
        const structure=!analysis.open && !separate.open && analysis.parentElement===separate.parentElement &&
            view.element.querySelectorAll(".sunset-overview dt").length===4 &&
            analysis.querySelectorAll(".sunset-chart").length===4;
        if (!params.has("verify")) return;

        let captured, filename;
        const createUrl=URL.createObjectURL, click=HTMLAnchorElement.prototype.click;
        try {
            URL.createObjectURL=blob=>{captured=blob;return "blob:test";};
            HTMLAnchorElement.prototype.click=function(){filename=this.download;};
            const buttons=view.element.querySelectorAll(".sunset-export");
            const button=buttons[0], rect=button.getBoundingClientRect();
            const reached=document.elementFromPoint(rect.x+rect.width/2,rect.y+rect.height/2)===button;
            button.click();
            const payload=JSON.parse(await captured.text());
            const legacy=payload.legacyReplay;
            const source=fixture.prospectiveForecastRevisions;
            const matches=payload.prospectiveForecastRevisions.every((item,i)=>JSON.stringify(item)===JSON.stringify(source[i]));
            result.textContent=JSON.stringify({result:structure && buttons.length===1 && reached && rect.height>=44 && matches &&
                payload.prospectiveForecastRevisions.length===source.length && Number.isFinite(legacy?.colour) &&
                payload.selectedRecordId===record.id?"PASS":"FAIL",width:innerWidth,buttons:buttons.length,reached,
                structure,exportBytes:captured.size,legacy:{disk:legacy?.disk,colour:legacy?.colour,afterglow:legacy?.afterglow,
                    samples:legacy?.samples.length},matches,filename});
        } finally {
            URL.createObjectURL=createUrl;
            HTMLAnchorElement.prototype.click=click;
        }
    } catch (error) {
        result.textContent=JSON.stringify({result:"FAIL",error:error.message});
    }
})();
