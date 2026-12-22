// Display approximation of the Phase II-E3 gas/aerosol single-scattering sky.
const atmosphericSkyAppearance = (() => {
    const exposure = 18;
    const width = 49, height = 33;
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

    let decoded;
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
        const {cover, visibility, weatherCode} = weather;
        // Visibility can include fog, rain and clouds; use a bounded haze
        // proxy only in dry, lower-cloud conditions. This is not an AOD retrieval.
        const proxy = Number.isFinite(visibility) && visibility > 0 && Number.isFinite(cover) && cover < 65 &&
            [0,1,2,3].includes(weatherCode);
        return {aod:proxy ? mix(.06,.30,1-smooth(5000,35000,visibility)) : .12,
            aerosolSource:proxy ? "inferred-from-forecast-visibility" : "assumed-default",
            ozoneSource:"assumed-Chappuis-profile", molecularSource:"assumed-standard-column",
            cloudSource:Number.isFinite(cover) ? "forecast-cover-display-blend" : "unresolved"};
    }

    function create(mount) {
        let frame, frameKey, context, pixels, diagnostics, solarEmission, trace;
        function clear() {
            frame = null;
            frameKey = null;
            diagnostics = null;
            mount?.removeAttribute("data-atmospheric-sky");
            if (context) context.canvas.hidden = true;
            solarEmission = null;
            trace = null;
        }

        function update(input) {
            if (!mount || !input || typeof atmosphericSkyTable === "undefined" ||
                !Number.isFinite(input.altitude) || !Number.isFinite(input.azimuth)) {
                if (frameKey) clear();
                return;
            }
            const {altitude, azimuth, maxView, weather, baseGradient, baseRow, nightRow} = input;
            const key = [altitude,azimuth,maxView,weather.cover,weather.visibility,weather.weatherCode,baseGradient].join("/");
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
            const appearance = {...parameters,solarElevation:altitude,solarAzimuth:azimuth,
                exposure,spectralBands:21,spectralWeight:weight,nightWeight,duskFraction,
                model:"E3 spherical gas/aerosol single scatter",disk:"tangent extinction at display horizon"};
            diagnostics = Object.freeze(appearance);
            if (!(weight > 0)) {
                frame = null;
                trace = null;
                mount.removeAttribute("data-atmospheric-sky");
                solarEmission = null;
                if (context) context.canvas.hidden = true;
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
            decoded ??= {
                sky:decodeTable(atmosphericSkyTable.sky),
                disk:decodeTable(atmosphericSkyTable.disk)
            };
            const {solar,view,bearing,aod} = atmosphericSkyTable;
            const sun = bracket(solar,altitude), aerosol = bracket(aod,parameters.aod);
            const plane = axisInterpolation(decoded.sky,view.length*bearing.length*3,sun,aerosol);
            diagnostics = Object.freeze({...appearance,relativeZenithY:plane[(view.length-1)*bearing.length*3+1]});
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
            context.putImageData(pixels,0,0);
            context.canvas.hidden = false;
            mount.setAttribute("data-atmospheric-sky","");
            frame = pixels.data;
            solarEmission = diskEmission(...axisInterpolation(decoded.disk,3,sun,aerosol));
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
            getSolarEmission:() => solarEmission,
            getBackdrop:() => frame && {canvas:context.canvas,pixels:frame},
            tracePixel:(x,y) => trace?.(x,y),
            getDiagnostics:() => diagnostics};
    }

    return {create,optics};
})();
