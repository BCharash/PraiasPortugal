// Observer-side visual transmission. The sprite alpha gives display coverage,
// never a retrieved optical depth or a modifier of another illumination path.
function createAtmosphericSolarDisk(mount) {
    const size = 32;
    const makeCanvas = () => Object.assign(document.createElement("canvas"),{width:size,height:size});
    const output = makeCanvas();
    output.className = "atmospheric-solar-disk";
    output.setAttribute("aria-hidden","true");
    output.hidden = true;
    const context = output.getContext("2d");
    const sample = makeCanvas().getContext("2d",{willReadFrequently:true});
    const result = context?.createImageData(size,size);
    const clamp = value => Math.max(0,Math.min(1,value));
    const linear = Float32Array.from({length:256},(_,i) => {
        const c = i/255;
        return c<=.04045 ? c/12.92 : ((c+.055)/1.055)**2.4;
    });
    const encode = Uint8ClampedArray.from({length:4097},(_,i) => {
        const c=i/4096;
        return 255*(c<=.0031308 ? 12.92*c : 1.055*c**(1/2.4)-.055);
    });
    let diagnostics = null;
    let previous;
    let obscured = false;

    function clear() {
        output.hidden = true;
        previous = null;
        diagnostics = null;
        obscured = false;
        mount.removeAttribute("data-atmospheric-sun-obscured");
        mount.removeAttribute("data-atmospheric-sun-disk-visible");
    }

    function region(source,box) {
        const bounds = source.getBoundingClientRect();
        if (!bounds.width || !bounds.height) return null;
        const x = source.width/bounds.width, y = source.height/bounds.height;
        return {left:(box.left-bounds.left)*x,top:(box.top-bounds.top)*y,width:box.width*x,height:box.height*y};
    }

    function readCloud({canvas,bounds},box) {
        const r = region(canvas,box);
        if (!r || (bounds && !bounds.some(([left,top,right,bottom]) =>
            left<r.left+r.width && right>r.left && top<r.top+r.height && bottom>r.top))) return null;
        sample.clearRect(0,0,size,size);
        sample.drawImage(canvas,r.left,r.top,r.width,r.height,0,0,size,size);
        return sample.getImageData(0,0,size,size).data;
    }

    function backgroundSampler(backdrop,box) {
        const r=backdrop && region(backdrop.canvas,box);
        const ground=[16,25,45];
        if (!r) return (x,y,c)=>ground[c];
        const {width,height}=backdrop.canvas;
        const coordinates = (offset,span,limit) => Array.from({length:size},(_,i) => {
            const value=Math.max(0,Math.min(limit-1,offset+(i+.5)*span/size-.5));
            const low=Math.floor(value);
            return [low,Math.min(low+1,limit-1),value-low];
        });
        const columns=coordinates(r.left,r.width,width), rows=coordinates(r.top,r.height,height);
        const {pixels}=backdrop;
        return (x,y,c) => {
            const [a,b,tx]=columns[x], [p,q,ty]=rows[y];
            const near=pixels[(p*width+a)*4+c]*(1-tx)+pixels[(p*width+b)*4+c]*tx;
            const far=pixels[(q*width+a)*4+c]*(1-tx)+pixels[(q*width+b)*4+c]*tx;
            return (near*(1-ty)+far*ty);
        };
    }

    function update(input,clouds,sceneOpacity,backdrop = null,cloudTransmission) {
        if (!result || !sample || !input) {clear();return;}
        const disk = mount.querySelector(".sun-position");
        if (!disk) {clear();return;}
        if (disk.closest("[data-solar-parked]")) {
            clear();
            diagnostics = {physicalVisible:false,reason:"below-horizon",markerState:"parked"};
            return;
        }
        const box = disk.getBoundingClientRect();
        const origin = mount.getBoundingClientRect();
        const clip = mount.querySelector("#celestialAboveHorizonClip rect");
        const horizon = clip && new DOMPoint(0,Number(clip.getAttribute("height"))).matrixTransform(disk.getScreenCTM()).y;
        const width = box.width, height = box.height;
        if (!(width>0 && height>0) || horizon<=box.top) {clear();return;}
        const key = [input,clouds,box.left-origin.left,box.top-origin.top,width,height,horizon-box.top,sceneOpacity,backdrop,cloudTransmission];
        if (previous?.every((value,i)=>value===key[i])) return;
        const pixels = clouds?.canvas && readCloud(clouds,box);
        const background = backgroundSampler(backdrop,box);
        const matched = input.model === "lab07c-matched";
        const matchedColors = matched ? [] : null;
        function matchedColor(alpha) {
            if (matchedColors[alpha]) return matchedColors[alpha];
            const rgb = input.skyRgb.map((value,c)=>value+input.rgb[c]*(1-alpha/255));
            const display = [0,0,0];
            atmosphericDisplay.map(display,...rgb,atmosphericDisplay.luminance(...rgb),input.exposure,1);
            return (matchedColors[alpha] = display);
        }
        const matchedSky = matched ? matchedColor(255) : null;
        const ground = [16,25,45];
        let visible = 0, transmission = 0, painted = false;
        for(let y=0;y<size;y++) for(let x=0;x<size;x++) {
            const i=(y*size+x)*4;
            const inside = (2*(x+.5)/size-1)**2+(2*(y+.5)/size-1)**2<=1 &&
                box.top+(y+.5)*height/size<horizon;
            const cloudAlpha = pixels?.[i+3] ?? 0;
            const coverage = cloudAlpha/255;
            const transmitted = cloudTransmission ?? 1-coverage;
            result.data[i+3]=0;
            if (!inside) continue;
            visible++;
            transmission+=transmitted;
            if (transmitted<=0) continue;
            const exposed = input.exposure*transmitted;
            const diskGain = exposed/(1+input.luminance*exposed);
            const exposedDisk = matched ? matchedColor(cloudTransmission===undefined ? cloudAlpha : Math.round(255*(1-transmitted))) : null;
            if (matched && !exposedDisk.some((value,c)=>encode[Math.round(clamp(value)*4096)] !==
                encode[Math.round(clamp(matchedSky[c])*4096)])) continue;
            let changed=false;
            for(let c=0;c<3;c++) {
                const back = ground[c]+(background(x,y,c)-ground[c])*sceneOpacity;
                const alpha = coverage*sceneOpacity;
                const base = Math.round(back+((pixels?.[i+c] ?? back)-back)*alpha);
                // The observer mask attenuates the gas-only source before
                // its tone curve. Use the existing display-referred scene's
                // remaining highlight headroom, then encode to sRGB.
                // In clear air, use the lab's absolute mapped sky+disk colour.
                // Across cloud edges, retain the sampled display backing and
                // apply the transmitted disk's mapped difference once.
                const radiance = matched ? cloudAlpha === 0 ? exposedDisk[c] :
                    linear[base]+exposedDisk[c]-matchedSky[c]+transmitted*(matchedSky[c]-linear[Math.round(back)]) :
                    linear[base]+(1-linear[base])*clamp(input.rgb[c]*diskGain);
                result.data[i+c]=encode[Math.round(clamp(radiance)*4096)];
                changed ||= matched ? result.data[i+c]!==base : result.data[i+c]>base;
            }
            if (changed) result.data[i+3]=255;
            painted ||= changed;
        }
        previous = key;
        context.putImageData(result,0,0);
        if (!output.isConnected) mount.append(output);
        Object.assign(output.style,{
            left:`${box.left-origin.left}px`,top:`${box.top-origin.top}px`,
            width:`${width}px`,height:`${height}px`
        });
        output.hidden = false;
        const meanVisualTransmission = visible ? transmission/visible : null;
        // Keep the thin outline while the emitting disk is materially visible.
        // A small hysteresis band avoids swapping outlines at near-opaque edges.
        obscured = meanVisualTransmission !== null &&
            meanVisualTransmission <= (obscured ? 3 : 1)/255;
        mount.toggleAttribute("data-atmospheric-sun-obscured",obscured);
        mount.toggleAttribute("data-atmospheric-sun-disk-visible",painted);
        diagnostics = {physicalVisible:visible>0 && transmission>0,
            paintedDiskVisible:painted,markerState:obscured ? "obscured" : "visible",
            coverageSource:cloudTransmission!==undefined ? "experimental cloud transmission" : clouds?.canvas ? "rendered cloud coverage proxy" : "no cloud silhouette supplied",
            meanVisualTransmission,
            gasDiskRadiance:input};
    }

    return {update,clear,getDiagnostics:()=>diagnostics};
}
