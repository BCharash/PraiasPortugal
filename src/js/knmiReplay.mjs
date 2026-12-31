import {decoder,encoding} from "./knmiSatelliteGrid.mjs";

const maxFileBytes = 600000;
const maxFrameBytes = 400000;
const validTime = value=>Number.isSafeInteger(value) && value>0 && value<=Date.now();
const validCover = value=>Number.isFinite(value) && value>=0 && value<=100;

async function readRecording(source) {
    if (source instanceof Blob) {
        if (source.size>maxFileBytes) throw new Error("Recording too large");
        return JSON.parse(await source.text());
    }
    const url = new URL(source,location.href);
    if (url.origin!==location.origin) throw new Error("Recording must be same-origin");
    const response = await fetch(url,{credentials:"omit",redirect:"error",signal:AbortSignal.timeout(15000)});
    if (!response.ok || !response.body) throw new Error("Recording unavailable");
    const reader = response.body.getReader();
    const chunks = [];
    let length = 0;
    try {
        for (;;) {
            const {done,value} = await reader.read();
            if (done) break;
            length += value.byteLength;
            if (length>maxFileBytes) throw new Error("Recording too large");
            chunks.push(value);
        }
    } finally {
        await reader.cancel().catch(()=>{});
        reader.releaseLock();
    }
    return JSON.parse(await new Blob(chunks).text());
}

async function readRecordingFiles(files) {
    if (files.length!==4 || files.reduce((total,file)=>total+file.size,0)>maxFileBytes ||
        new Set(files.map(file=>file.name)).size!==files.length) throw new Error("Unsupported replay files");
    const jsonFiles = files.filter(file=>file.name.toLowerCase().endsWith(".json"));
    const documents = await Promise.all(jsonFiles.map(async file=>({name:file.name,data:await readRecording(file)})));
    const manifest = documents.find(entry=>entry.data?.observation)?.data;
    const frame = manifest?.observation;
    const grid = documents.find(entry=>entry.name===manifest?.definitionUrl)?.data;
    const forecastBaseline = documents.find(entry=>Array.isArray(entry.data?.sites))?.data;
    const binary = files.find(file=>file.name===frame?.url && !jsonFiles.includes(file));
    if (jsonFiles.length!==3 || manifest?.schemaVersion!==1 || manifest.geometry || !binary ||
        binary.size>maxFrameBytes || !grid || !forecastBaseline) throw new Error("Incomplete KNMI replay files");
    return {record:{kind:"praias-knmi-replay",schemaVersion:1,grid,observedAtMs:frame.observedAtMs,
        encoding:frame.encoding,forecastBaseline},bytes:new Uint8Array(await binary.arrayBuffer())};
}

export async function loadKnmiReplay(source,observer) {
    const {record,bytes:binary} = Array.isArray(source) ? await readRecordingFiles(source) :
        {record:await readRecording(source)};
    const {schemaVersion,observedAtMs,grid,frameBase64,forecastBaseline} = record ?? {};
    if (schemaVersion!==1 || record.kind!=="praias-knmi-replay" || record.encoding!==encoding ||
        !validTime(observedAtMs) || forecastBaseline?.schemaVersion!==1 ||
        !validTime(forecastBaseline.forecastValidAtMs) || !Array.isArray(forecastBaseline.sites) ||
        forecastBaseline.sites.length<1 || forecastBaseline.sites.length>32 ||
        (!binary && (typeof frameBase64!=="string" || frameBase64.length>Math.ceil(maxFrameBytes/3)*4))) {
        throw new Error("Unsupported replay recording");
    }
    const definition = experimentalSatelliteGrid.validateDefinition(grid);
    const {south,north,west,east} = definition.extent;
    const sites = forecastBaseline.sites.map(site=>{
        const {latitude,longitude,weather,aerosol} = site ?? {};
        if (!Number.isFinite(latitude) || !Number.isFinite(longitude) || latitude<south || latitude>north ||
            longitude<west || longitude>east || !["cloudCover","cloudCoverLow","cloudCoverMid","cloudCoverHigh"]
                .every(key=>validCover(weather?.[key]))) throw new Error("Invalid recorded observer or forecast");
        const recordedWeather = Object.fromEntries([
            "cloudCover","cloudCoverLow","cloudCoverMid","cloudCoverHigh","relativeHumidity",
            "visibility","weatherCode","windSpeed","windDirection","temperature"
        ].filter(key=>Number.isFinite(weather[key])).map(key=>[key,weather[key]]));
        const timeZone = site.timeZone ?? "Europe/Lisbon";
        environmentContext.clock(observedAtMs,timeZone);
        return {latitude,longitude,timeZone,
            name:typeof site.name==="string" ? site.name.trim().slice(0,100) : "",
            weather:recordedWeather,aerosol:Number.isFinite(aerosol?.aod) && aerosol.aod>=0 ?
                {aod:aerosol.aod,dustUgM3:Number.isFinite(aerosol.dustUgM3)?aerosol.dustUgM3:null,
                    source:typeof aerosol.source==="string"?aerosol.source.slice(0,100):"Recorded AOD"} : null};
    });
    const site = sites.find(point=>Math.abs(point.latitude-observer?.latitude)<.00001 &&
        Math.abs(point.longitude-observer?.longitude)<.00001) ?? sites[0];
    const bytes = binary ?? Uint8Array.from(atob(frameBase64),character=>character.charCodeAt(0));
    if (bytes.length>maxFrameBytes) throw new Error("Replay frame too large");
    const decoded = await decoder({resource:"observation",bytes,definition});
    if (!decoded.fields.cloudMask.validity.some(Boolean)) throw new Error("Replay mask is unavailable");
    const base = new URL("./.praias-replay/",location.href);
    const manifest = {schemaVersion:1,definitionUrl:"definition",observation:{
        id:String(observedAtMs),observedAtMs,encoding,url:"frame",
        provenance:{provider:"KNMI",product:"MTG-CPP",mode:"historical replay",
            sourceUrl:"https://dataplatform.knmi.nl/dataset/mtg-cpp-products-1-0",
            licenseUrl:"https://creativecommons.org/licenses/by/4.0/",
            processing:"Regional subset, quantized height and optical thickness, planar gzip"}
    }};
    const manifestUrl = new URL("manifest",base).href;
    const definitionUrl = new URL("definition",base).href;
    const frameUrl = new URL("frame",base).href;
    const replayRequest = async (url,{signal})=>{
        signal.throwIfAborted();
        if (url===manifestUrl) return Response.json(manifest);
        if (url===definitionUrl) return Response.json(grid);
        if (url===frameUrl) return new Response(bytes);
        return new Response(null,{status:404});
    };
    return {replayBaseline:{schemaVersion:1,forecastValidAtMs:forecastBaseline.forecastValidAtMs,
        sites:[site],useRecordedObserver:true},satelliteGrid:{
        manifestUrl,replayRequest,replayAtMs:observedAtMs,
        decoders:{[encoding]:()=>decoded},maxAgeMs:1200000,refreshMs:Number.MAX_SAFE_INTEGER
    }};
}
