import {pathToFileURL} from "node:url";
import {decoder,encoding} from "../src/js/knmiSatelliteGrid.mjs";

const expectedGrid="b5c173-regional-v1";
const frameLimit=400000;

async function bounded(response,limit) {
    if (!response.ok || !response.body) throw new Error("Read-only verification returned HTTP "+response.status);
    const reader=response.body.getReader();
    const buffer=new Uint8Array(limit);
    let length=0;
    try {
        while (true) {
            const {done,value}=await reader.read();
            if (done) break;
            if (length+value.length>limit) throw new Error("Response exceeded the expected size");
            buffer.set(value,length);
            length+=value.length;
        }
    } finally {
        await reader.cancel().catch(()=>{});
        reader.releaseLock();
    }
    return buffer.subarray(0,length);
}

function verifyDefinition(definition) {
    const {id,width,height,orientation,extent,fields}=definition;
    if (definition.schemaVersion!==1 || id!==expectedGrid || width!==240 || height!==300 ||
        orientation?.rows!=="north-to-south" || orientation?.columns!=="west-to-east") {
        throw new Error("Unexpected KNMI grid identity, dimensions or orientation");
    }
    const centers={south:37+1/120,north:42-1/120,west:-12+1/120,east:-8-1/120};
    for (const [edge,value] of Object.entries(centers)) {
        if (!Number.isFinite(extent?.[edge]) || Math.abs(extent[edge]-value)>1e-10)
            throw new Error("Unexpected KNMI cell centre extent");
    }
    for (const [name,type,units] of [["cloudMask","uint8","1"],["cloudTop","float32","m"],["opticalThickness","float32","1"]]) {
        const field=fields?.[name];
        if (field?.type!==type || field.units!==units || field.resource!=="observation" || field.validity!=="per-cell")
            throw new Error("Unexpected KNMI field definition");
    }
}

export async function verifyKnmiWorker({base,origin,token,maxAgeMs,fetcher=fetch,now=Date.now}) {
    const endpoint=new URL(base);
    if (endpoint.protocol!=="https:" || endpoint.username || endpoint.password || !token ||
        new URL(origin).origin!==origin || !Number.isSafeInteger(maxAgeMs) || maxAgeMs<=0) {
        throw new Error("Supply an HTTPS Worker URL, exact app origin, age limit in ms and local diagnostic token");
    }
    const get=(path,authorized=true)=>{
        const url=new URL(path,endpoint.origin);
        if (url.origin!==endpoint.origin) throw new Error("Unexpected manifest URL origin");
        return fetcher(url,{headers:{...(authorized?{Authorization:`Bearer ${token}`}:null),Origin:origin},
            redirect:"error",cache:"no-store",signal:AbortSignal.timeout(10000)});
    };
    const metadata=async path=>{
        const content=await bounded(await get(path),65536);
        try { return JSON.parse(new TextDecoder().decode(content)); }
        catch { throw new Error("Invalid JSON grid metadata"); }
    };
    const anonymous=await Promise.all([get("/grid/v1/manifest",false),get("/frame",false)]);
    for (const response of anonymous) await response.body?.cancel();
    if (anonymous.some(response=>![401,403,404].includes(response.status)))
        throw new Error("Read-only verification requires both routes to be protected");
    const manifest=await metadata("/grid/v1/manifest");
    const frame=manifest.observation;
    if (manifest.schemaVersion!==1 || manifest.definitionUrl!=="/grid/v1/definition" ||
        frame?.encoding!==encoding || frame.responseBinding!=="praias-grid-v1" ||
        !Number.isSafeInteger(frame.observedAtMs) || frame.observedAtMs<=0 ||
        frame.url!=="/grid/v1/frame?observedAtMs="+frame.observedAtMs) {
        throw new Error("Unexpected KNMI observation manifest");
    }
    const ageMs=now()-frame.observedAtMs;
    if (ageMs<0 || ageMs>maxAgeMs) throw new Error("Live observation is outside the configured freshness limit");
    const definition=await metadata(manifest.definitionUrl);
    verifyDefinition(definition);
    const [bound,legacy]=await Promise.all([get(frame.url),get("/frame")]);
    for (const response of [bound,legacy]) {
        if (response.status===409) throw new Error("Frame rolled over during verification. Retry against the new manifest.");
        if (!response.ok || response.headers.get("Content-Type")!=="application/octet-stream" ||
            response.headers.get("Content-Encoding")) throw new Error("Expected an unencoded gzip body");
        if (response.headers.get("X-Observed-At-Ms")!==String(frame.observedAtMs))
            throw new Error("Frame rolled over during verification. Retry against the new manifest.");
    }
    if (bound.headers.get("X-Praias-Grid-Id")!==definition.id ||
        bound.headers.get("Access-Control-Allow-Origin")!==origin ||
        !["x-observed-at-ms","x-praias-grid-id"].every(header=>bound.headers.get("Access-Control-Expose-Headers")
            ?.toLowerCase().split(",").map(value=>value.trim()).includes(header))) {
        throw new Error("Grid identity or browser response headers are missing");
    }
    const [bytes,original]=await Promise.all([bounded(bound,frameLimit),bounded(legacy,frameLimit)]);
    if (bytes.length!==original.length || !bytes.every((value,index)=>value===original[index]))
        throw new Error("Versioned and existing protected bodies differ");
    const {fields}=await decoder({resource:"observation",bytes,definition});
    const validCells=Object.fromEntries(Object.entries(fields).map(([field,data])=>
        [field,data.validity.reduce((total,value)=>total+value,0)]));
    if (!validCells.cloudMask) throw new Error("Live cloud mask has no valid cells");
    return {observedAt:new Date(frame.observedAtMs).toISOString(),ageMs,encoding,
        grid:definition.id,compressedBytes:bytes.length,validCells,anonymousReadsDenied:true,protectedBodiesMatch:true};
}

export async function verifyExistingKnmiFrame({base,token,maxAgeMs,fetcher=fetch,now=Date.now}) {
    const url=new URL("/frame",base);
    if (url.protocol!=="https:" || url.username || url.password || !token ||
        !Number.isSafeInteger(maxAgeMs) || maxAgeMs<=0) throw new Error("Invalid protected frame options");
    const options={redirect:"error",cache:"no-store"};
    const anonymous=await fetcher(url,{...options,signal:AbortSignal.timeout(10000)});
    await anonymous.body?.cancel();
    if (![401,403,404].includes(anonymous.status)) throw new Error("The existing frame is not protected");
    const response=await fetcher(url,{...options,headers:{Authorization:`Bearer ${token}`},
        signal:AbortSignal.timeout(10000)});
    const stamp=response.headers.get("X-Observed-At-Ms");
    const observed=Number(stamp);
    const ageMs=now()-observed;
    if (!response.ok || response.headers.get("Content-Type")!=="application/octet-stream" ||
        response.headers.get("Content-Encoding")) throw new Error("Expected protected binary frame. HTTP "+response.status);
    if (!Number.isSafeInteger(observed) || observed<=0 || String(observed)!==stamp || ageMs<0 || ageMs>maxAgeMs)
        throw new Error("The existing frame has an invalid or stale timestamp");
    const bytes=await bounded(response,frameLimit);
    const {fields}=await decoder({resource:"observation",bytes,definition:{width:240,height:300}});
    const cloudMaskCells=fields.cloudMask.validity.reduce((sum,value)=>sum+value,0);
    if (!cloudMaskCells) throw new Error("Live cloud mask has no valid cells");
    const cloudTopCells=fields.cloudTop.validity.reduce((sum,value)=>sum+value,0);
    return {observedAt:new Date(observed).toISOString(),ageMs,encoding,compressedBytes:bytes.length,
        cloudMaskCells,cloudTopCells,anonymousReadsDenied:true};
}

if (process.argv[1] && import.meta.url===pathToFileURL(process.argv[1]).href) {
    try {
        const [first,second,third]=process.argv.slice(2);
        const token=process.env.PRAIAS_GRID_DIAGNOSTIC_TOKEN;
        const summary=first==="--legacy"
            ?await verifyExistingKnmiFrame({base:second,maxAgeMs:Number(third),token})
            :await verifyKnmiWorker({base:first,origin:second,maxAgeMs:Number(third),token});
        console.log(JSON.stringify(summary,null,2));
    } catch (error) {
        console.error("KNMI verification failed. "+(error instanceof TypeError ?
            "Check URL, connectivity and credentials." : error.message));
        process.exitCode=1;
    }
}
