// Temporary inspection controls inside the existing celestial simulator.
function showLiveSkyAppearanceReview(root) {
    const panel = root.querySelector("[data-sim-sky-comparison]");
    const output = root.querySelector("[data-sim-sky-report-output]");
    const live = document.querySelector(".atmospheric-sky-backdrop:not([hidden])");
    const report = window.getLiveSkyDeviceDiagnostics?.();
    const label = (name,element) => {
        const figure=document.createElement("figure");
        const title=document.createElement("figcaption");
        title.textContent=name;
        figure.append(title,element);
        return figure;
    };
    const rgb = channels => `rgb(${channels.join(",")})`;
    const swatch = color => {
        const element=document.createElement("div");
        element.className="sky-review-swatch";
        element.style.background=color;
        return element;
    };
    const copy = scaled => {
        const canvas=document.createElement("canvas");
        canvas.width=live.width;
        canvas.height=live.height;
        if (scaled) {
            canvas.className="sky-review-scaled";
            canvas.style.width=`${report.backdrop.cssWidth}px`;
            canvas.style.height=`${report.backdrop.cssHeight}px`;
        }
        canvas.getContext("2d").drawImage(live,0,0);
        return canvas;
    };
    const samples = panel.querySelector("[data-sky-review-samples]");
    samples.replaceChildren();
    panel.hidden=false;
    if (live && report?.backdrop) {
        const color=report.backdrop.upperRGB;
        const comparison=document.createElement("canvas");
        comparison.width=80;
        comparison.height=36;
        const ctx=comparison.getContext("2d");
        ctx.fillStyle=rgb(color);
        ctx.fillRect(0,0,80,36);
        const native=copy(false),scaled=copy(true);
        const read = (canvas,x,y) => [...canvas.getContext("2d").getImageData(x,y,1,1).data].slice(0,3);
        samples.append(label(`CSS swatch · ${color.join(", ")}`,swatch(rgb(color))),
            label("Canvas swatch · same RGB",comparison),
            label("Backdrop copy · native size",native),
            label("Backdrop copy · Sky View size",scaled));
        report.comparison={cssSwatchRGB:color,canvasSwatchRGB:read(comparison,1,1),
            copyNativePixelRGB:read(native,5,5),copyScaledBackingPixelRGB:read(scaled,5,5),
            copyScaledCSSSize:[scaled.clientWidth,scaled.clientHeight],
            finalComposite:"The live Sky View above is the final composite. Canvas readback excludes CSS and other layers."};
    }
    if (report?.application?.gradient)
        samples.append(label("Shared application background · legacy gradient",swatch(report.application.gradient)));
    if (report?.dashboardTile?.sample)
        samples.append(label("Dashboard tile · calculated composite",swatch(rgb(report.dashboardTile.sample.rgb))));
    output.value=JSON.stringify(report ?? null,null,2);
    output.hidden=false;
}

function installLiveSkyAppearanceReview(root) {
    const panel=root.querySelector("[data-sim-sky-comparison]");
    const isolate=()=> {
        const disabled=[...panel.querySelectorAll("[data-sky-review-layer]:checked")]
            .map(input=>input.dataset.skyReviewLayer);
        const body=document.body;
        if (disabled.length) body.dataset.skyReviewIsolation=disabled.join(" ");
        else delete body.dataset.skyReviewIsolation;
        showLiveSkyAppearanceReview(root);
    };
    root.querySelector("[data-sim-sky-report]").addEventListener("click",()=>showLiveSkyAppearanceReview(root));
    root.querySelector("[data-sim-sky-export]").addEventListener("click",() => {
        const report = window.getLiveSkyDeviceDiagnostics?.();
        if (!report) return;
        const url = URL.createObjectURL(new Blob([JSON.stringify(report,null,2)],{type:"application/json"}));
        const link = document.createElement("a");
        link.href = url;
        link.download = `praias-sky-${new Date().toISOString().replaceAll(":","-")}.json`;
        link.click();
        setTimeout(() => URL.revokeObjectURL(url),1000);
    });
    panel.querySelector("[data-sky-review-live]").addEventListener("click",()=>
        document.getElementById("celestialSky").scrollIntoView({block:"start"}));
    panel.querySelector("[data-sky-review-close]").addEventListener("click",()=>{
        for(const input of panel.querySelectorAll("[data-sky-review-layer]")) input.checked=false;
        delete document.body.dataset.skyReviewIsolation;
        panel.hidden=true;
        root.querySelector("[data-sim-sky-report-output]").hidden=true;
    });
    panel.addEventListener("change",isolate);
}
