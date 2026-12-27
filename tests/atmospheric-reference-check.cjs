// Run with Node. The canvas stub exercises the production sampling and paint path.
const assert = require("node:assert/strict");
const {webcrypto} = require("node:crypto");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const {performance} = require("node:perf_hooks");

const root = path.resolve(__dirname,"..");
const read = file => fs.readFileSync(path.join(root,file));
const manifest = JSON.parse(read("assets/atmospheric/lab07c-a1-v1.json"));
const binary = read("assets/atmospheric/"+manifest.asset);
const bounds = [-18,-12,-9,-6,-3,0,5,10,26.5294829,45,74];
const near = (a,b,tolerance=1e-10) => assert.ok(Math.abs(a-b) <= tolerance,`${a} vs ${b}`);
const normalize = angle => ((angle+180)%360+360)%360-180;

function harness(initialFailure, crypto = webcrypto) {
    let responseMode = initialFailure;
    let paints = 0;
    const calls = [];
    const context = {
        createImageData: (w,h) => ({data:new Uint8ClampedArray(w*h*4)}),
        putImageData: () => { paints++; }
    };
    const canvas = context.canvas = {setAttribute() {}, getContext: () => context};
    const mount = {attributes:new Set(), prepend() {},
        setAttribute(name) { this.attributes.add(name); },
        removeAttribute(name) { this.attributes.delete(name); }};
    const box = vm.createContext({console,URL,AbortController,setTimeout,clearTimeout,atob,crypto,
        document:{currentScript:{src:"http://localhost/src/js/atmosphericSkyLut.js"},createElement:()=>canvas},
        fetch:async (url,options) => {
            calls.push([url.pathname,options.cache]);
            if (responseMode === "missing") return {ok:false,status:404};
            if (url.pathname.endsWith(".json")) return {ok:true,json:async () => {
                if (responseMode === "manifest") return {...manifest,shape:[0,33,49,3]};
                return manifest;
            }};
            const copy = Uint8Array.from(binary);
            if (responseMode === "corrupt") copy[13] ^= 1;
            return {ok:true,arrayBuffer:async () => copy.buffer};
        },
        normalizeSignedAngle:normalize,CELESTIAL_AZIMUTH_HALF_RANGE:125});
    for (const file of ["atmosphericSkyTable","atmosphericSkyLut","atmosphericDisplay",
        "atmosphericSolarReference","atmosphericSky","liveSky"]) {
        vm.runInContext(read(`src/js/${file}.js`).toString("utf8"),box,{filename:file});
    }
    const lut = vm.runInContext("atmosphericSkyLut",box);
    const appearance = vm.runInContext("atmosphericSkyAppearance",box);
    let lastInput;
    let settle;
    const renderer = appearance.create(mount,() => {
        renderer.update(lastInput);
        settle?.();
    });
    const set = input => { lastInput = input; renderer.update(input); };
    return {lut,renderer,set,calls,box,paints:()=>paints,mode:value=>{responseMode=value;},
        settled:()=>new Promise(resolve=>{settle=resolve;})};
}

function input(altitude, profile="clear", azimuth=180) {
    return {altitude,azimuth,maxView:70,profile,weather:{cover:0,visibility:35000,weatherCode:0},
        baseGradient:"base",baseRow:()=>[.2,.3,.4],referenceNightRow:()=>[.03,.05,.08],
        referenceNightGradient:"night",nightRow:altitude < -6 ? ()=>[.03,.05,.08] : null};
}

async function check() {
    const test = harness("missing");
    const scene = input(26.5294829);
    test.set(scene);
    assert.equal(test.renderer.getDiagnostics().assetState,"loading");
    assert.equal(test.renderer.getBackdrop(),null);
    const disk = JSON.stringify(test.renderer.getSolarEmission());
    await test.settled();
    const fallback = test.renderer.getDiagnostics();
    assert.equal(fallback.model,"E3 spherical gas/aerosol single scatter");
    assert.equal(fallback.fallbackReason,"manifest-http-404");
    assert.ok(test.renderer.getBackdrop());
    assert.equal(JSON.stringify(test.renderer.getSolarEmission()),disk);

    test.mode("ready");
    test.set(null);
    test.set(scene);
    assert.strictEqual(test.lut.load(),test.lut.load());
    await test.settled();
    const data = test.lut.getResident();
    assert.equal(test.renderer.getDiagnostics().assetState,"ready");
    assert.ok(test.calls.slice(1).every(([,cache])=>cache==="reload"));
    assert.equal(test.renderer.getSolarEmission().model,"lab07c-matched");
    assert.equal(test.renderer.getSolarEmission().exposure,test.renderer.getDiagnostics().exposure);
    assert.equal(test.calls.length,3);
    const tableChecks = [
        ["clear",0,2604475.0701441793],["haze",0,.6210760032478565],
        ["clear",90,1829339826.1148682],["haze",90,1514493780.7452555]
    ];
    for (const [profile,angle,red] of tableChecks) {
        test.set(input(angle,profile));
        assert.equal(test.renderer.getSolarEmission().rgb[0],Math.fround(red));
    }
    test.set(input(-.5,"clear"));
    assert.equal(test.renderer.getSolarEmission().effectiveTransmissionElevation,0);
    const highlights = [];
    for (const amount of [0,20,100]) {
        test.set({...scene,display:{atmosphericHighlightCompression:amount}});
        highlights.push({mean:test.renderer.getDiagnostics().meanBackdropDisplayY,
            disk:JSON.stringify(test.renderer.getSolarEmission())});
    }
    assert.ok(highlights[0].mean > highlights[1].mean && highlights[1].mean > highlights[2].mean);
    assert.ok(highlights.every(value=>value.disk===highlights[0].disk));

    const {solar,view,azimuth} = manifest.axes;
    let exact = 0;
    let labSamples = 0;
    for (const profile of manifest.profiles) {
        const selected = test.lut.select(.06,profile.id);
        for (const angle of solar) {
            const sample = test.lut.sampler(data,angle,selected);
            for (const elevation of view) {
                for (const bearing of azimuth) {
                    const actual = sample.rgb([0,0,0],sample.row(elevation),sample.column(bearing));
                    for (let c=0; c<3; c++,exact++) {
                        assert.equal(actual[c],binary.readFloatLE(exact*4));
                    }
                }
            }
        }
        const halfway = test.lut.sampler(data,-5,selected);
        const v = (view[0]+view[1])/2, a = (azimuth[0]+azimuth[1])/2;
        const at = (si,vi,ai,c) => binary.readFloatLE(profile.offset+(((si*33+vi)*49+ai)*3+c)*4);
        const angular = si => [0,1,2].map(c=>(at(si,0,0,c)+at(si,0,1,c)+at(si,1,0,c)+at(si,1,1,c))/4);
        const [lo,hi] = [angular(solar.indexOf(-6)),angular(solar.indexOf(-4))];
        halfway.rgb([0,0,0],halfway.row(v),halfway.column(a)).forEach((value,i)=>
            near(value,Math.sqrt(lo[i]*hi[i])));
        const sample = (e,bearing) => halfway.rgb([0,0,0],halfway.row(e),halfway.column(bearing));
        assert.deepEqual(sample(90,180),sample(view[0],-180));
        assert.deepEqual(sample(0,540),sample(view.at(-1),-180));
        for (let c=0; c<3; c++) near(sample(42,180-1e-6)[c],sample(42,-180+1e-6)[c]);

        // Compare off-grid rays with the corrected lab's index math.
        // The extra half-cell at each azimuth edge is checked separately above.
        for (let n=0; n<128; n++) {
            const altitude = -17.9 + (n*17 % 128)/128*107.9;
            const elevation = 89 - (n*37 % 128)/128*88;
            const bearing = -176+(n*53 % 128)/128*352;
            const s = solar.findIndex(angle=>angle > altitude)-1;
            const t = (altitude-solar[s])/(solar[s+1]-solar[s]);
            const u = (bearing+180)*49/360-.5;
            const v = Math.max(0,Math.min(32,(90-elevation)*33/90-.5));
            const i = Math.floor(u), r = Math.min(31,Math.floor(v)), f = u-i, h = v-r;
            const z = (j,c) => (at(j,r,i,c)*(1-f)+at(j,r,i+1,c)*f)*(1-h)+
                (at(j,r+1,i,c)*(1-f)+at(j,r+1,i+1,c)*f)*h;
            const renderer = test.lut.sampler(data,altitude,selected);
            renderer.rgb([0,0,0],renderer.row(elevation),renderer.column(bearing)).forEach((value,c) => {
                const expected = Math.exp(Math.log(z(s,c))*(1-t)+Math.log(z(s+1,c))*t);
                near(value,expected,expected*1e-8);
                labSamples++;
            });
        }
    }

    assert.equal(test.lut.select(.02).effectiveAod,.06);
    assert.equal(test.lut.select(.02).unsupported,true);
    assert.equal(test.lut.select(.60).effectiveAod,.30);
    assert.equal(test.lut.select(.60).unsupported,true);
    assert.equal(test.lut.select(.18).crossComposition,true);
    assert.equal(test.lut.select(.06,"dust-mid").effectiveAod,.50);
    const aodScene = {...scene,profile:null,requestedAod:.02};
    test.set(aodScene);
    assert.equal(test.renderer.getDiagnostics().requestedAod,.02);
    const originalDirect = Array.from(test.renderer.getSolarEmission().rgb);

    const unchangedPhysical = test.renderer.tracePixel(7,9).linearRGB;
    const originalPixels = Buffer.from(test.renderer.getBackdrop().pixels);
    const originalDiagnostics = test.renderer.getDiagnostics();
    const sampler = test.lut.sampler;
    let sampledScenes = 0;
    test.lut.sampler = (...args) => { sampledScenes++; return sampler(...args); };
    test.set({...aodScene,display:{atmosphericBrightness:145,atmosphericSaturation:80}});
    assert.deepEqual(test.renderer.tracePixel(7,9).linearRGB,unchangedPhysical);
    assert.equal(test.renderer.getDiagnostics().meanPhysicalY,originalDiagnostics.meanPhysicalY);
    assert.deepEqual(Array.from(test.renderer.getSolarEmission().rgb),originalDirect);
    assert.notDeepEqual(Buffer.from(test.renderer.getBackdrop().pixels),originalPixels);
    assert.ok(test.renderer.getDiagnostics().exposure > originalDiagnostics.exposure);
    assert.equal(sampledScenes,0);
    const stops = vm.runInContext("skyGradientStops",test.box)(test.renderer.getDashboardGradient());
    assert.equal(stops.length,33);
    assert.ok(stops.every(stop=>stop.rgb.every(channel=>channel>=0 && channel<=1)));
    test.set(aodScene);
    assert.deepEqual(Buffer.from(test.renderer.getBackdrop().pixels),originalPixels);
    assert.equal(sampledScenes,0);

    const physical = {};
    for (const profile of manifest.profiles.map(entry=>entry.id)) {
        const frames = new Map();
        physical[profile] = {};
        for (const angle of bounds) {
            test.set(input(angle,profile,226));
            const result = test.renderer.getDiagnostics();
            const backdrop = test.renderer.getBackdrop();
            frames.set(angle,backdrop ? Buffer.from(backdrop.pixels) : null);
            if (angle === -18) {
                assert.equal(result.nightWeight,0);
                assert.equal(backdrop,null);
                continue;
            }
            const ray = test.renderer.tracePixel(3,6);
            near(ray.viewAltitude,70*(1-6.5/33));
            near(ray.bearingOffset,normalize(180+125*(2*3.5/49-1)-226));
            assert.ok(result.projection.azimuthSpan===250 && result.meanPhysicalY > 0);
            near(result.adaptation.achievedReferenceY,result.adaptation.target,1e-8);
            assert.ok(result.meanBackdropDisplayY >= 0 && result.meanBackdropDisplayY <= 1);
            assert.equal(test.renderer.gradientStops(.5).length,35);
            physical[profile][angle] = [result.meanPhysicalY,result.meanBackdropDisplayY];
        }
        for (const angle of bounds.slice().reverse()) {
            test.set(input(angle,profile,226));
            const backdrop = test.renderer.getBackdrop();
            assert.deepEqual(backdrop ? Buffer.from(backdrop.pixels) : null,frames.get(angle));
        }
        assert.ok(physical[profile][-6][1] > physical[profile][-9][1]);
        assert.ok(physical[profile][-9][1] > physical[profile][-12][1]);
    }
    test.set(input(-18+1e-6));
    assert.ok(test.renderer.getDiagnostics().nightWeight < 1e-10);
    assert.deepEqual(Array.from(test.renderer.getBackdrop().pixels.slice(0,4)),[8,13,20,255]);
    test.set(input(-18));
    const nightY = test.renderer.getDiagnostics().meanBackdropDisplayY;
    assert.equal(test.renderer.getDiagnostics().adaptation.mode,"night-palette");
    const nightSamples = [-18,-17,-16,-15,-14,-13,-12].map(angle=>{
        test.set(input(angle));
        return test.renderer.getDiagnostics().meanBackdropDisplayY;
    });
    assert.equal(nightSamples[0],nightY);
    assert.ok(nightSamples.every((value,i)=>!i || value >= nightSamples[i-1]-.00008),JSON.stringify(nightSamples));
    test.set(input(-19));
    assert.equal(test.renderer.getDiagnostics().solarOutOfRange,true);
    assert.equal(test.renderer.getBackdrop(),null);
    test.set(input(91));
    const upper = Buffer.from(test.renderer.getBackdrop().pixels);
    assert.equal(test.renderer.getDiagnostics().effectiveSolarElevation,90);
    test.set(input(90));
    assert.deepEqual(Buffer.from(test.renderer.getBackdrop().pixels),upper);
    const count = test.paints();
    test.set(input(90));
    assert.equal(test.paints(),count);
    assert.equal(test.calls.length,3);

    for (const [mode, reason] of [["manifest","invalid-manifest"],["corrupt","invalid-payload-checksum-or-length"]]) {
        const broken = harness(mode,null);
        broken.set(scene);
        await broken.settled();
        assert.equal(broken.renderer.getDiagnostics().fallbackReason,reason);
        assert.ok(broken.renderer.getBackdrop());
    }
    const insecure = harness("ready",null);
    insecure.set(scene);
    await insecure.settled();
    assert.equal(insecure.renderer.getDiagnostics().assetState,"ready");

    const durations = [];
    for (let i=0; i<100; i++) {
        const start = performance.now();
        test.set({...input(i/10,null,225),requestedAod:.18});
        durations.push(performance.now()-start);
    }
    durations.sort((a,b)=>a-b);
    console.log(JSON.stringify({exactChannels:exact,labInterpolationChannels:labSamples,
        metrics:"[mean physical Y, mean backdrop linear display Y]",
        samples:physical,vmPaintMs:{p50:durations[49],p95:durations[94],max:durations.at(-1)}}));
}

check().catch(error => { console.error(error); process.exitCode = 1; });
