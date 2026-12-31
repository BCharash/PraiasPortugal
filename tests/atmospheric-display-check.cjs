// Run with Node. Set PRAIAS_ADAPTATION_LAB to the supplied HTML for the dense lab comparison.
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const {performance} = require("node:perf_hooks");

const root = path.resolve(__dirname,"..");
const read = file => fs.readFileSync(path.join(root,file),"utf8");
const box = vm.createContext({document:{currentScript:{src:"http://localhost/src/js/atmosphericSkyLut.js"}},URL});
vm.runInContext(read("src/js/atmosphericDisplay.js"),box);
const display = vm.runInContext("atmosphericDisplay",box);
const {defaults} = display;
const elevations = [90,74,45,26.5294829,10,5,0,-3,-6,-9,-12,-15,-18];
const near = (a,b,tolerance=1e-10) => assert.ok(Math.abs(a-b) <= tolerance,`${a} vs ${b}`);
const plain = value => JSON.parse(JSON.stringify(value));

function checkCurve() {
    for (const compression of [0,.2,1]) {
        const mapped = [];
        display.map(mapped,4,4,4,4,1,1,compression);
        const expected = .8-compression*.55*((.8-.45)/.55)**2;
        mapped.forEach(channel=>near(channel,expected));
    }
    const anchors = [[-18,.0001],[-12,.0028],[-6,.034],[-3,.102],[0,.21],[5,.366],[10,.425],[45,.48],[90,.50]];
    for (const [solar,target] of anchors) {
        const zero = {...defaults,atmosphericTwilight:0,atmosphericLateTwilight:0};
        const baseline = display.target(solar,zero);
        near(baseline.target,target);
    }
    for (const elevation of elevations) {
        const params = display.target(elevation,defaults);
        const d = Math.max(0,Math.min(12,5-elevation));
        near(params.labBTarget,params.baseline*Math.exp(.065*d));
        near(params.labCTarget,params.baseline*Math.exp(.13*d));
        if (elevation >= -6) near(params.coefficient,.0975);
        if (elevation <= -12) near(params.coefficient,.065);
        assert.ok(params.target >= params.labBTarget-1e-12 && params.target <= params.labCTarget+1e-12);
    }
    near(display.target(-9,defaults).coefficient,.08125);
    for (const elevation of [-18,-12,-9,-7,-6,-3,0,5,10,45,90]) {
        near(display.target(elevation-1e-6,defaults).target,display.target(elevation+1e-6,defaults).target,1e-6);
    }
    for (const knobs of [defaults,{...defaults,atmosphericTwilight:0,atmosphericLateTwilight:200},
        {...defaults,atmosphericTwilight:200,atmosphericLateTwilight:0}]) {
        let last = 0;
        for (let i=0; i<=1080; i++) {
            const value = display.target(-18+i/10,knobs).target;
            assert.ok(value >= last-1e-10,`reverse at ${-18+i/10}`);
            last = value;
        }
    }
    assert.equal(display.target(90,{...defaults,atmosphericBrightness:200}).target,.75);
    for (const target of [.0001,.02,.2,.48,.75]) {
        const values = Float64Array.of(.003,.05,.6,2,900,52000);
        const solved = display.exposureFor(values,target);
        near(solved.achieved,target,1e-8);
        for (const color of [[.1,1,7],[20,.1,9],[0,0,.1],[0,0,0],[.5,.5,.5]]) {
            const Y = display.luminance(...color);
            for (const saturation of [.7,1,1.3]) {
                const mapped = [];
                display.map(mapped,...color,Y,solved.exposure,saturation);
                near(display.luminance(...mapped),Y*solved.exposure/(1+Y*solved.exposure));
                assert.ok(mapped.every(channel=>channel>=-1e-12 && channel<=1+1e-12));
            }
        }
    }
}

function checkSettings() {
    const source = read("src/js/app.js");
    const uiCode = source.slice(source.indexOf("function syncAtmosphericDisplayControls"),
        source.indexOf("function updateLiveSkyDetails"));
    const storageCode = source.slice(source.indexOf("function loadSettings"),source.indexOf("\n}",source.indexOf("function saveSettings"))+2);
    const nodes = new Map();
    const document = {getElementById(id) {
        if (!nodes.has(id)) nodes.set(id,{addEventListener(event,listener) { this[event] = listener; }});
        return nodes.get(id);
    }};
    const key = "praiasDePortugalSettings";
    let stored;
    let cloudExposure=35;
    const changes = [];
    const prefs = vm.createContext({atmosphericDisplay:display,document,applyLiveSkySettings:()=>{},
        URLSearchParams,location:{search:""},
        developerTool:()=>prefs.location.search==="?dev",translate:key=>key,
        appState:{settings:{skyRenderingEngine:"classic",skyClouds:false,skySceneOpacity:35}},
        liveSkyController:{setAtmosphericDisplay:value=>changes.push(plain(value)),
            getCloudExposureMatching:()=>cloudExposure,
            setCloudExposureMatching:value=>{ cloudExposure=value; }},
        localStorage:{setItem:(name,value)=>{ assert.equal(name,key); stored=value; }},
        readCatalogueStorage:name=>{ assert.equal(name,key); return stored; },SETTINGS_STORAGE_KEY:key});
    vm.runInContext(uiCode+"\n"+storageCode+"\ninitializeAtmosphericDisplayControls()",prefs);
    const sync = vm.runInContext("syncAtmosphericDisplayControls",prefs);
    const load = vm.runInContext("loadSettings",prefs);
    assert.deepEqual(plain(sync()),plain(defaults));
    assert.equal(nodes.get("atmosphericDisplayControls").hidden,true);
    assert.equal(nodes.get("atmosphericCloudRendering").hidden,true);
    prefs.appState.settings.skyRenderingEngine = "enhanced";
    sync();
    assert.equal(nodes.get("atmosphericDisplayControls").hidden,true);
    prefs.appState.settings.skyRenderingEngine = "atmospheric";
    sync();
    assert.equal(nodes.get("atmosphericDisplayControls").hidden,false);
    assert.equal(nodes.get("atmosphericCloudRendering").hidden,false);
    assert.equal(nodes.get("atmosphericCloudStandard").checked,true);
    assert.equal(nodes.get("cloudExposureMatchingRow").hidden,true);
    prefs.location.search="?dev";
    sync();
    assert.equal(nodes.get("cloudExposureMatchingRow").hidden,false);
    assert.equal(nodes.get("cloudExposureMatchingValue").value,"35%");
    const saved = {atmosphericBrightness:150,atmosphericTwilight:0,atmosphericLateTwilight:125,
        atmosphericSaturation:129,atmosphericHighlightCompression:85};
    for (const [setting,value] of Object.entries(saved)) {
        const node = nodes.get(setting);
        node.valueAsNumber = value;
        node.input();
        assert.equal(nodes.get(setting+"Value").value,`${value}%`);
    }
    assert.deepEqual(changes.at(-1),saved);
    prefs.appState.settings = {};
    load();
    assert.deepEqual(plain(sync()),saved);
    nodes.get("atmosphericRestoreDefaults").click();
    assert.deepEqual(changes.at(-1),plain(defaults));
    assert.equal(cloudExposure,0);
    assert.equal(defaults.atmosphericHighlightCompression,20);
    assert.deepEqual(JSON.parse(stored),{skyRenderingEngine:"atmospheric",skyClouds:false,skySceneOpacity:35,...defaults});
    const reconstructed=nodes.get("atmosphericCloudReconstructed");
    reconstructed.checked=true;
    reconstructed.value="reconstructed";
    reconstructed.change();
    assert.equal(JSON.parse(stored).atmosphericCloudRendering,"reconstructed");
    prefs.appState.settings = {};
    load();
    sync();
    assert.equal(nodes.get("atmosphericCloudReconstructed").checked,true);
    assert.deepEqual(plain(display.normalize({atmosphericBrightness:201,atmosphericTwilight:-5,
        atmosphericLateTwilight:"29",atmosphericSaturation:NaN})),
        {...defaults,atmosphericBrightness:200,atmosphericTwilight:0});
}

function compareLab(filename) {
    const html = fs.readFileSync(filename,"utf8");
    const manifest = JSON.parse(read("assets/atmospheric/lab07c-a1-v1.json"));
    const bytes = fs.readFileSync(path.join(root,"assets/atmospheric",manifest.asset));
    const values = new Float32Array(bytes.length/4);
    for (let i=0; i<values.length; i++) values[i] = bytes.readFloatLE(i*4);
    const lab = new Function("E",html.slice(html.indexOf("const W=750"),html.indexOf("function sr("))+
        "\nreturn {W,H,Y,interp,curve};")(manifest.axes.solar);
    const fitBody = html.match(/let target=curve\(s\)\*g;.*?let e=Math\.exp\(\(lo\+hi\)\/2\)/s)[0];
    const fit = new Function("curve","cl","ys","s","n","g","adapt",fitBody+";return {target,exposure:e};");
    // Load the pure sampler in this realm so the sampling timing excludes VM crossings.
    const lut = new Function("document",read("src/js/atmosphericSkyLut.js")+"\nreturn atmosphericSkyLut;")(box.document);
    const clamp = (x,l,h) => Math.max(l,Math.min(h,x));
    const gridSizes = [[75,27],[100,36],[125,45]];
    const stats = gridSizes.map(([width,height])=>({width,height,exposureError:0,meanError:0,ms:[]}));
    let comparisons = 0;
    for (const profile of manifest.profiles) {
        const first = profile.offset/4;
        const data = values.subarray(first,first+profile.bytes/4);
        const scenes = elevations.flatMap(solar=>[[solar,solar > 10 ? 180 : 260],[solar,solar > 10 ? 55 : 305]]);
        for (const [solar,azimuth] of scenes) {
            const solarSample = lut.sampler({manifest,values},solar,lut.select(profile.aod550,profile.id));
            const dense = new Float32Array(lab.W*lab.H);
            for (let y=0; y<lab.H; y++) {
                const view = 90-(y+.5)/lab.H*90;
                for (let x=0; x<lab.W; x++) {
                    const relative = ((55+(x+.5)/lab.W*250-azimuth+540)%360)-180;
                    const rgb = [0,1,2].map(c=>Math.fround(lab.interp(data,solar,relative,view,c)));
                    dense[y*lab.W+x] = lab.Y(...rgb);
                }
            }
            const params = display.target(solar,defaults);
            for (const [panel,expected] of [[1,params.labBTarget],[2,params.labCTarget]]) {
                const labResult = fit(lab.curve,clamp,dense,solar,panel,1,true);
                near(labResult.target,expected);
                const result = display.exposureFor(dense,expected);
                near(result.exposure,labResult.exposure,labResult.exposure*1e-10);
                comparisons++;
            }
            const exact = display.exposureFor(dense,params.target);
            for (const result of stats) {
                const {width,height} = result;
                const start = performance.now();
                const tiny = new Float64Array(width*height);
                const rgb = [0,0,0];
                const bearings = Array.from({length:width},(_,x)=>solarSample.column(55+(x+.5)/width*250-azimuth));
                for (let y=0; y<height; y++) {
                    const row = solarSample.row(90-(y+.5)/height*90);
                    for (let x=0; x<width; x++) {
                        solarSample.rgb(rgb,row,bearings[x]);
                        tiny[y*width+x] = lab.Y(...rgb);
                    }
                }
                const guess = display.exposureFor(tiny,params.target);
                result.ms.push(performance.now()-start);
                result.exposureError = Math.max(result.exposureError,Math.abs(guess.exposure/exact.exposure-1));
                result.meanError = Math.max(result.meanError,Math.abs(display.meanAtExposure(dense,guess.exposure)-params.target));
            }
        }
    }
    for (const result of stats) {
        result.ms.sort((a,b)=>a-b);
        result.p95Ms = result.ms[Math.ceil(result.ms.length*.95)-1];
        delete result.ms;
        assert.ok(result.meanError < .004,JSON.stringify(result));
    }
    console.log("Lab B/C target and solver comparisons:",comparisons,JSON.stringify(stats));
}

checkCurve();
checkSettings();
console.log("Atmospheric display curve, luminance preservation and production settings checks passed");
if (process.env.PRAIAS_ADAPTATION_LAB) compareLab(process.env.PRAIAS_ADAPTATION_LAB);
