// Lab 7C backdrop with the Phase II-E3 gas disk and asset-failure backdrop.
const atmosphericSkyAppearance = (() => {
    const exposure = 18;
    const linear = channel => channel <= .04045 ? channel/12.92 : ((channel+.055)/1.055)**2.4;
    const linearByte = Float64Array.from({length:256},(_,byte) => linear(byte/255));
    const width = 49, height = 33;
    const referenceWidth = 100, referenceHeight = 36;
    const clamp = (value, low = 0, high = 1) => Math.min(high, Math.max(low, value));
    const mix = (a,b,t) => a+(b-a)*t;
    function smooth(from,to,value) {
        const t = clamp((value-from)/(to-from));
        return t*t*(3-2*t);
    }

    function bracket(grid, value) {
        const found = grid.findIndex(point => point >= value);
        const upper = found < 0 ? grid.length-1 : Math.max(1,found);
        return [upper-1,clamp((value-grid[upper-1])/(grid[upper]-grid[upper-1]))];
    }

    let decodedSky, decodedDisk, matchedDisk;
    function matchedSolarRgb(altitude,selection) {
        if (typeof atmosphericSolarReferenceData === "undefined") return null;
        if (!matchedDisk) {
            const bytes = Uint8Array.from(atob(atmosphericSolarReferenceData),value=>value.charCodeAt(0));
            if (bytes.length !== 3*1801*3*4) return null;
            const view = new DataView(bytes.buffer);
            matchedDisk = Float32Array.from({length:bytes.length/4},(_,i)=>view.getFloat32(i*4,true));
        }
        const position = clamp(altitude,0,90)*20;
        const low = Math.floor(position), high = Math.min(1800,low+1);
        const channel = (profile,c) => mix(matchedDisk[(profile*1801+low)*3+c],
            matchedDisk[(profile*1801+high)*3+c],position-low);
        return [0,1,2].map(c=>selection.blend ? mix(channel(selection.index,c),channel(1,c),selection.blend) :
            channel(selection.index,c));
    }
    function decodeTable(encoded) {
        const bytes = atob(encoded);
        const values = new Float32Array(bytes.length/2);
        for (let i=0; i<values.length; i++) {
            const code = bytes.charCodeAt(2*i) + 256*bytes.charCodeAt(2*i+1);
            values[i] = 10**(code/1000-20);
        }
        return values;
    }

    function axisInterpolation(source, stride, sun, aerosol) {
        const [si,st] = sun, [ai,at] = aerosol;
        const size = atmosphericSkyTable.aod.length;
        const first = si*stride*size + ai*3;
        const next = first+stride*size;
        const plane = new Float32Array(stride);
        for (let offset=0; offset<stride; offset+=3) {
            for (let channel=0; channel<3; channel++) {
                const left = first+offset*size+channel;
                const right = next+offset*size+channel;
                plane[offset+channel] = mix(mix(source[left],source[left+3],at),
                    mix(source[right],source[right+3],at),st);
            }
        }
        return plane;
    }

    // Archive XYZ-to-linear-sRGB matrix, common luminance compression, then
    // gamut clipping and the standard sRGB transfer curve.
    function encode(linear) {
        const channel = clamp(linear);
        return channel <= .0031308 ? channel*12.92 : 1.055*channel**(1/2.4)-.055;
    }
    const display = new Float32Array(3);
    function displayRgb(x,y,z) {
        const gain = exposure/(1+y*exposure);
        display[0] = encode(gain*(3.2406*x-1.5372*y-.4986*z));
        display[1] = encode(gain*(-.9689*x+1.8758*y+.0415*z));
        display[2] = encode(gain*(.0557*x-.2040*y+1.057*z));
        return display;
    }
    function diskEmission(x,y,z) {
        return {rgb:[3.2406*x-1.5372*y-.4986*z,-.9689*x+1.8758*y+.0415*z,
            .0557*x-.2040*y+1.057*z].map(value=>Math.max(0,value)),luminance:y,exposure};
    }

    function optics(weather) {
        const {cover,visibility,relativeHumidity,aerosol} = weather;
        const aod = aerosol?.aod ?? .12;
        const cloudLightingAod = Math.round(Math.max(.06,Math.min(.30,aod))*1000)/1000;
        return {aod,cloudLightingAod,cloudLightingAodOutOfRange:aod < .06 || aod > .30,
            aerosolSource:aerosol?.source ?? "assumed-default",aerosolForecast:aerosol ?? null,
            visibility,relativeHumidity,
            ozoneSource:"assumed-Chappuis-profile", molecularSource:"assumed-standard-column",
            cloudSource:Number.isFinite(cover) ? "forecast-cover-display-blend" : "unresolved"};
    }

    function create(mount, onAssetSettled = () => {}) {
        let frame, frameKey, context, pixels, diagnostics, solarEmission, trace, backdrop;
        let currentInput, assetRequest, assetError;
        let referenceScene, visibleScene, solvedExposure, dashboardGradient, diskKey, cloudDisplay;
        function hideBackdrop() {
            cloudDisplay = null;
            frame = null;
            backdrop = null;
            trace = null;
            dashboardGradient = null;
            mount?.removeAttribute("data-atmospheric-sky");
            if (context) context.canvas.hidden = true;
        }

        function clear() {
            hideBackdrop();
            frameKey = null;
            diagnostics = null;
            solarEmission = null;
            diskKey = null;
            currentInput = null;
            assetError = null;
        }

        function requestReference() {
            if (assetRequest) return;
            assetRequest = atmosphericSkyLut.load().then(() => {
                assetError = null;
            }, error => {
                assetError = error.name === "AbortError" ? "asset-timeout" : error.message;
            }).finally(() => {
                assetRequest = null;
                if (!currentInput) {
                    assetError = null;
                    return;
                }
                frameKey = null;
                onAssetSettled();
            });
        }

        function showBackdrop() {
            context.putImageData(pixels,0,0);
            context.canvas.hidden = false;
            mount.setAttribute("data-atmospheric-sky","");
            frame = pixels.data;
            backdrop = {canvas:context.canvas,pixels:frame};
        }

        function sampleGrid(sample,azimuth,maxView,columns,rows,includeRGB) {
            const luminances = new Float64Array(columns*rows);
            const colors = includeRGB ? new Float64Array(columns*rows*3) : null;
            const bearings = Array.from({length:columns},(_,x) =>
                sample.column(180+CELESTIAL_AZIMUTH_HALF_RANGE*(2*(x+.5)/columns-1)-azimuth));
            const rgb = new Float64Array(3);
            let total = 0, index = 0;
            for (let y=0; y<rows; y++) {
                const row = sample.row(maxView*(1-(y+.5)/rows));
                for (const bearing of bearings) {
                    sample.rgb(rgb,row,bearing);
                    const Y = atmosphericDisplay.luminance(rgb[0],rgb[1],rgb[2]);
                    total += luminances[index] = Y;
                    if (colors) colors.set(rgb,index*3);
                    index++;
                }
            }
            return {colors,luminances,mean:total/luminances.length};
        }

        function renderReference(reference, selection, input, appearance) {
            const {altitude,azimuth,maxView,nightRow} = input;
            const solar = Math.min(90,altitude);
            const sceneKey = [solar,azimuth,selection.index,selection.blend].join("/");
            if (referenceScene?.key !== sceneKey) {
                const sample = atmosphericSkyLut.sampler(reference,solar,selection);
                const grid = sampleGrid(sample,azimuth,90,referenceWidth,referenceHeight,false);
                referenceScene = {key:sceneKey,sample,...grid};
                visibleScene = null;
                solvedExposure = null;
            }
            if (visibleScene?.maxView !== maxView)
                visibleScene = {maxView,...sampleGrid(referenceScene.sample,azimuth,maxView,width,height,true)};
            const {displaySettings} = appearance;
            const adaptation = atmosphericDisplay.target(solar,displaySettings);
            if (solvedExposure?.target !== adaptation.target) {
                solvedExposure = {target:adaptation.target,
                    ...atmosphericDisplay.exposureFor(referenceScene.luminances,adaptation.target)};
            }
            const {exposure,achieved} = solvedExposure;
            const sample = referenceScene.sample;
            if (cloudDisplay?.sample !== sample || cloudDisplay.exposure !== exposure ||
                cloudDisplay.saturation !== displaySettings.atmosphericSaturation/100 ||
                cloudDisplay.compression !== displaySettings.atmosphericHighlightCompression/100) {
                cloudDisplay = {sample,exposure,saturation:displaySettings.atmosphericSaturation/100,
                    compression:displaySettings.atmosphericHighlightCompression/100,
                    skyAt:(elevation,bearing) => sample.rgb([0,0,0],sample.row(Math.max(0,elevation)),
                        sample.column(normalizeSignedAngle(bearing-azimuth)))};
            }
            const {colors,luminances} = visibleScene;
            const saturation = displaySettings.atmosphericSaturation/100;
            const compression = displaySettings.atmosphericHighlightCompression/100;
            const directRgb = matchedSolarRgb(altitude,selection);
            if (directRgb) {
                const sample = referenceScene.sample;
                const skyRgb = sample.rgb([0,0,0],sample.row(Math.max(0,solar)),sample.column(0));
                solarEmission = {rgb:directRgb,skyRgb,luminance:atmosphericDisplay.luminance(...directRgb),
                    exposure,model:"lab07c-matched",effectiveTransmissionElevation:Math.max(0,solar)};
            }
            const night = nightRow && altitude < -9 ?
                Array.from({length:height},(_,y)=>nightRow((y+.5)/height).map(linear)) : null;
            const visibleBeforeNightY = atmosphericDisplay.meanAtExposure(luminances,exposure);
            let nightWeight = 1;
            if (night) {
                const paletteY = night.reduce((sum,rgb)=>sum+atmosphericDisplay.luminance(...rgb),0)/height;
                // Feather out the whole sky as it approaches the night palette's
                // mean. A simple crossfade can dip below that palette and then
                // brighten toward full night.
                const floor = paletteY > 0 ? smooth(1,1.25,visibleBeforeNightY/paletteY) : 1;
                nightWeight = smooth(-18,-12,altitude)*mix(floor,1,smooth(-12,-9,altitude));
            }
            const viewAt = y => maxView*(1-(y+.5)/height);
            const bearingAt = x => normalizeSignedAngle(180+CELESTIAL_AZIMUTH_HALF_RANGE*(2*(x+.5)/width-1)-azimuth);
            const rgb = new Float64Array(3);
            const gradient = [];
            let index = 0, displayY = 0, compressed = 0;
            for (let y=0; y<height; y++) {
                const position = (y+.5)/height;
                const row = [0,0,0];
                for (let x=0; x<width; x++) {
                    const ray = y*width+x, first = ray*3;
                    const factor = atmosphericDisplay.map(rgb,colors[first],colors[first+1],colors[first+2],
                        luminances[ray],exposure,saturation,compression);
                    if (factor < 1) compressed++;
                    for (let c=0; c<3; c++) {
                        const value = night ? mix(night[y][c],rgb[c],nightWeight) : rgb[c];
                        pixels.data[index+c] = 255*encode(value);
                        row[c] += pixels.data[index+c];
                    }
                    displayY += atmosphericDisplay.luminance(linearByte[pixels.data[index]],
                        linearByte[pixels.data[index+1]],linearByte[pixels.data[index+2]]);
                    pixels.data[index+3] = 255;
                    index += 4;
                }
                const hex = row.map(value=>Math.round(value/width).toString(16).padStart(2,"0")).join("");
                gradient.push(`#${hex} ${(position*100).toFixed(3)}%`);
            }
            dashboardGradient = `linear-gradient(180deg, ${gradient.join(", ")})`;
            const rays = width*height;
            diagnostics = Object.freeze({...appearance,nightWeight,spectralWeight:nightWeight,exposure,
                disk:directRgb ? "Lab 7C matched radiance and common exposure" : appearance.disk,
                adaptation:{mode:"lab-b-c",...adaptation,achievedReferenceY:achieved,referencePhysicalY:referenceScene.mean,
                    referenceWidth,referenceHeight,referenceMaxView:90,visibleBeforeNightY,
                    gamutCompressedFraction:compressed/rays},
                meanPhysicalY:visibleScene.mean,meanBackdropDisplayY:displayY/rays,
                projection:{azimuthSpan:2*CELESTIAL_AZIMUTH_HALF_RANGE,centerAzimuth:180,maxView,width,height}});
            trace = (x,y) => {
                const viewAltitude = viewAt(y), bearingOffset = bearingAt(x);
                const ray = y*width+x;
                const linearRGB = Array.from(colors.subarray(ray*3,ray*3+3));
                return {x,y,viewAltitude,bearingOffset,linearRGB,physicalY:luminances[ray],
                    viewClamped:viewAltitude < reference.manifest.axes.view.at(-1) ||
                        viewAltitude > reference.manifest.axes.view[0]};
            };
            showBackdrop();
        }

        function update(input) {
            if (!mount || !input || typeof atmosphericSkyTable === "undefined" ||
                !Number.isFinite(input.altitude) || !Number.isFinite(input.azimuth)) {
                if (currentInput) clear();
                return;
            }
            currentInput = input;
            const {altitude,azimuth,maxView,weather,baseGradient,baseRow,nightRow,referenceNightGradient,
                profile,requestedAod,display} = input;
            const displaySettings = atmosphericDisplay.normalize(display);
            const key = [altitude,azimuth,maxView,weather.cover,weather.visibility,weather.weatherCode,baseGradient,
                weather.relativeHumidity,JSON.stringify(weather.aerosol),referenceNightGradient,
                profile,requestedAod,...Object.values(displaySettings)].join("/");
            if (key === frameKey) return;
            const parameters = optics(weather);
            const nightWeight = smooth(-18,1,altitude);
            // Existing weather-conditioned artwork stays visible in overcast
            // and unknown cases. The blend makes no optical-depth claim.
            const coverageWeight = Number.isFinite(weather.cover) ? .82*(1-.88*smooth(50,100,weather.cover)) : 0;
            const weight = nightWeight*coverageWeight;
            const duskNightWeight = smooth(-18,1,-6);
            const duskFraction = nightRow ? nightWeight/duskNightWeight : 1;
            frameKey = key;
            const legacyAppearance = {...parameters,solarElevation:altitude,solarAzimuth:azimuth,
                exposure,spectralBands:21,spectralWeight:weight,nightWeight,duskFraction,
                model:"E3 spherical gas/aerosol single scatter",disk:"tangent extinction at display horizon"};
            const {solar,view,bearing,aod} = atmosphericSkyTable;
            const nextDiskKey = weight > 0 ? `${altitude}/${parameters.aod}` : null;
            if (nextDiskKey !== diskKey) {
                diskKey = nextDiskKey;
                solarEmission = null;
                if (diskKey !== null) {
                    decodedDisk ??= decodeTable(atmosphericSkyTable.disk);
                    solarEmission = diskEmission(...axisInterpolation(decodedDisk,3,
                        bracket(solar,altitude),bracket(aod,parameters.aod)));
                }
            }

            const lut = typeof atmosphericSkyLut === "undefined" ? null : atmosphericSkyLut;
            const reference = lut?.getResident();
            const selection = lut?.select(requestedAod ?? parameters.aod,profile);
            const fallbackReason = reference ? null : lut ? assetError : "asset-loader-unavailable";
            const referenceAppearance = {...parameters,...selection,solarElevation:altitude,solarAzimuth:azimuth,
                requestedAodSource:selection?.profileMode === "manual" ? "manual-profile" :
                    requestedAod === undefined ? parameters.aerosolSource : "dev-aod-override",
                solarOutOfRange:altitude < -18 || altitude > 90,
                effectiveSolarElevation:altitude < -18 ? null : Math.min(90,altitude),
                model:"Lab 7C multiple-scattering sky",
                exposure:null,displaySettings,spectralBands:81,disk:legacyAppearance.disk,
                lutVersion:reference?.manifest.version ?? null,assetState:reference ? "ready" : fallbackReason ? "failed" : "loading",
                fallbackReason};
            if (!reference && !fallbackReason && altitude > -18) requestReference();
            if (!reference) cloudDisplay = null;
            if (altitude <= -18 || (!reference && (!fallbackReason || weight <= 0))) {
                const night = altitude <= -18;
                const meanNightY = night ? Array.from({length:height},(_,y) => {
                    const rgb = (input.referenceNightRow ?? baseRow)((y+.5)/height).map(linear);
                    return atmosphericDisplay.luminance(...rgb);
                }).reduce((sum,value)=>sum+value,0)/height : null;
                diagnostics = Object.freeze({...referenceAppearance,...(fallbackReason && legacyAppearance),
                    assetState:night && !reference && !assetRequest && !fallbackReason ? "idle" : referenceAppearance.assetState,
                    adaptation:night ? {mode:"night-palette"} : null,meanBackdropDisplayY:meanNightY,
                    spectralWeight:0,nightWeight:0});
                hideBackdrop();
                return;
            }
            if (!context) {
                const canvas = document.createElement("canvas");
                canvas.width = width;
                canvas.height = height;
                canvas.className = "atmospheric-sky-backdrop";
                canvas.setAttribute("aria-hidden","true");
                context = canvas.getContext("2d");
                if (!context) return;
                pixels = context.createImageData(width,height);
                mount.prepend(canvas);
            }
            if (reference) {
                renderReference(reference,selection,{...input,nightRow:input.referenceNightRow},referenceAppearance);
                return;
            }

            decodedSky ??= decodeTable(atmosphericSkyTable.sky);
            dashboardGradient = null;
            const sun = bracket(solar,altitude), aerosol = bracket(aod,parameters.aod);
            const plane = axisInterpolation(decodedSky,view.length*bearing.length*3,sun,aerosol);
            diagnostics = Object.freeze({...referenceAppearance,...legacyAppearance,
                adaptation:{mode:"legacy-fixed-exposure"},
                relativeZenithY:plane[(view.length-1)*bearing.length*3+1]});
            const columns = Array.from({length:width}, (_,x) => {
                const direction = 180+CELESTIAL_AZIMUTH_HALF_RANGE*(2*(x+.5)/width-1);
                return bracket(bearing,Math.abs(normalizeSignedAngle(direction-azimuth)));
            });
            trace = (x,y) => {
                const position = (y+.5)/height;
                const viewAltitude = maxView*(1-position);
                const bearingOffset = Math.abs(normalizeSignedAngle(
                    180+CELESTIAL_AZIMUTH_HALF_RANGE*(2*(x+.5)/width-1)-azimuth));
                const [vi,vt] = bracket(view,viewAltitude);
                const [bi,bt] = columns[x];
                const head=(vi*bearing.length+bi)*3, tail=head+bearing.length*3;
                const xyz = [0,1,2].map(c=>mix(mix(plane[head+c],plane[head+c+3],bt),
                    mix(plane[tail+c],plane[tail+c+3],bt),vt));
                const [X,Y,Z]=xyz;
                const linearRGB=[3.2406*X-1.5372*Y-.4986*Z,-.9689*X+1.8758*Y+.0415*Z,
                    .0557*X-.2040*Y+1.057*Z];
                const exposedRGB=linearRGB.map(value=>value*exposure);
                return {x,y,viewAltitude,bearingOffset,xyz,chromaticity:[X/(X+Y+Z),Y/(X+Y+Z)],
                    linearRGB,exposedRGB,toneMappedRGB:exposedRGB.map(value=>value/(1+Y*exposure)),
                    spectralRGB:Array.from(displayRgb(X,Y,Z),value=>Math.round(value*255)),
                    legacyBackingRGB:baseRow(position).map(value=>Math.round(value*255)),
                    spectralWeight:weight*(1-.68*(1-smooth(0,4,viewAltitude))*(1-smooth(-1,4,altitude)))};
            };
            const xyz = new Float32Array(3);
            let index = 0;
            for (let y=0; y<height; y++) {
                const position = (y+.5)/height;
                const viewAltitude = maxView*(1-position);
                const [vi,vt] = bracket(view,viewAltitude);
                const base = baseRow(position);
                const night = nightRow?.(position);
                // A lower display weight at grazing angles avoids treating a
                // black single-scatter ray as measured horizon brightness.
                const horizonWeight = 1-.68*(1-smooth(0,4,viewAltitude))*(1-smooth(-1,4,altitude));
                const alpha = weight*horizonWeight;
                // Fade the civil-twilight endpoint into the existing night
                // backing with the same night curve as the spectral layer.
                // This preserves the spectral term and avoids reintroducing
                // the legacy fixed dusk/night switch at −12°.
                const duskAlpha = (night ? coverageWeight*duskNightWeight : weight)*horizonWeight;
                const background = night ? base.map((value,channel) =>
                    mix(night[channel],value*(1-duskAlpha),duskFraction)) : base;
                for (const [bi,bt] of columns) {
                    const first = (vi*bearing.length+bi)*3;
                    const next = first+bearing.length*3;
                    for (let channel=0; channel<3; channel++) {
                        const a = first+channel, b = next+channel;
                        xyz[channel] = mix(mix(plane[a],plane[a+3],bt),mix(plane[b],plane[b+3],bt),vt);
                    }
                    const rgb = displayRgb(xyz[0],xyz[1],xyz[2]);
                    for (let channel=0; channel<3; channel++) {
                        const value = night ? background[channel]+rgb[channel]*alpha :
                            mix(background[channel],rgb[channel],alpha);
                        pixels.data[index++] = value*255;
                    }
                    pixels.data[index++] = 255;
                }
            }
            showBackdrop();
        }

        function gradientStops(x) {
            if (!frame) return null;
            // Canvas pixels are sampled at their centres in the CSS backdrop.
            const column = clamp(x*width-.5,0,width-1);
            const left = Math.floor(column), right = Math.min(width-1,left+1);
            const fraction = column-left;
            const stops = Array.from({length:height}, (_,row) => {
                const position = (row+.5)/height;
                const offset = (row*width+left)*4;
                const other = (row*width+right)*4;
                const rgb = [0,1,2].map(channel =>
                    mix(frame[offset+channel],frame[other+channel],fraction)/255);
                return {position,rgb};
            });
            return [{...stops[0],position:0},...stops,{...stops[height-1],position:1}];
        }

        return {update, clear, gradientStops, hasFrame:() => Boolean(frame),
            getDashboardGradient:() => dashboardGradient,
            getSolarEmission:() => solarEmission,
            getCloudDisplay:() => cloudDisplay,
            getBackdrop:() => backdrop ?? null,
            tracePixel:(x,y) => trace?.(x,y),
            getDiagnostics:() => diagnostics};
    }

    let cloudNormalization;
    function getCloudNormalization() {
        if (cloudNormalization) return cloudNormalization;
        const solar = matchedSolarRgb(90,{index:0,blend:0});
        if (!solar) return null;
        const transmission = elevation => atmosphericCloudLight.calculate(elevation,0,0,0,0,.06).sunlight;
        const zenith = transmission(90), daylight = transmission(45);
        const maximum = Math.max(...daylight);
        const diskSolidAngle = 2*Math.PI*(1-Math.cos(.266*Math.PI/180));
        const solarFlux = solar.map((value,i)=>value/zenith[i]*diskSolidAngle);
        return cloudNormalization = {
            method:"relative Lab 7C zenith / E3 clear 45 degree bridge", diskSolidAngle,solarFlux,
            directScale:solarFlux.map((value,i)=>value/Math.PI*daylight[i]/
                (Math.sqrt(maximum)*linear(Math.sqrt(daylight[i]/maximum)))),
            diffuseScale:atmosphericDisplay.luminance(...solarFlux)/9
        };
    }

    return {create,optics,getCloudNormalization,sampleMatchedSolarRgb:matchedSolarRgb};
})();
