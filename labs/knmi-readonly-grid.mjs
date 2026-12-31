import {encoding} from "../src/js/knmiSatelliteGrid.mjs";

const field=(type,units)=>({resource:"observation",type,units,validity:"per-cell"});
const definition={
    schemaVersion:1,id:"b5c173-regional-v1",width:240,height:300,
    extent:{south:37+1/120,north:42-1/120,west:-12+1/120,east:-8-1/120},
    orientation:{rows:"north-to-south",columns:"west-to-east"},
    fields:{cloudMask:field("uint8","1"),cloudTop:field("float32","m"),opticalThickness:field("float32","1")}
};
const paths={manifest:"/grid/v1/manifest",definition:"/grid/v1/definition",frame:"/grid/v1/frame"};
const frameLimit=400000;

// Service adapter only. The caller supplies region-scoped storage reads and
// a shared limiter. Nothing here acquires data or accesses Worker credentials.
export function createKnmiReadOnlyGrid({
    enabled=false,publicCache=false,origins=[],limit,readLatestTime,readFrame,maxAgeMs,now=Date.now
}={}) {
    const allowed=new Set(origins);
    if (enabled && (!allowed.size || ![...allowed].every(value=>{
        const url=new URL(value);
        return url.protocol==="https:" && url.origin===value;
    }) || typeof limit!=="function" ||
        typeof readLatestTime!=="function" || typeof readFrame!=="function" ||
        !Number.isSafeInteger(maxAgeMs) || maxAgeMs<=0)) {
        throw new TypeError("Incomplete public grid policy");
    }
    return async request=>{
        const url=new URL(request.url);
        const origin=request.headers.get("Origin");
        const headers=new Headers({"Cache-Control":"no-store",Vary:"Origin"});
        const error=status=>new Response(null,{status,headers});
        if (!enabled || !Object.values(paths).includes(url.pathname)) return error(404);
        if (!allowed.has(origin)) return error(403);
        headers.set("Access-Control-Allow-Origin",origin);
        if (request.method!=="GET") return error(405);
        const cacheFor=seconds=>{
            if (publicCache && seconds>0) headers.set("Cache-Control",`public, max-age=${seconds}`);
        };
        const frameCacheFor=(time,limitSeconds)=>cacheFor(
            Math.min(limitSeconds,Math.floor((time+maxAgeMs-now())/1000)));
        const json=value=>Response.json(value,{headers});
        const fresh=time=>Number.isSafeInteger(time) && time>0 && time<=now() && now()-time<=maxAgeMs;
        try {
            if (!await limit(origin)) return error(429);
            if (url.pathname===paths.definition) {
                cacheFor(3600);
                return json(definition);
            }
            if (url.pathname===paths.manifest) {
                const observedAtMs=await readLatestTime();
                if (!fresh(observedAtMs)) {
                    if (!publicCache || !Number.isSafeInteger(observedAtMs) || observedAtMs<=0 || observedAtMs>now())
                        return error(503);
                    headers.set("X-Observed-At-Ms",String(observedAtMs));
                    headers.set("Access-Control-Expose-Headers","X-Observed-At-Ms");
                    return error(410);
                }
                frameCacheFor(observedAtMs,15);
                return json({schemaVersion:1,definitionUrl:paths.definition,observation:{
                    id:String(observedAtMs),observedAtMs,encoding,responseBinding:"praias-grid-v1",
                    url:paths.frame+"?observedAtMs="+observedAtMs,
                    provenance:{provider:"KNMI",product:"MTG-CPP",lineage:"MTG-FCI/EUMETSAT",
                        retrieval:"NWC SAF GEO (cloud mask and cloud-top height)",cotWavelengthNm:null,
                        sourceUrl:"https://dataplatform.knmi.nl/dataset/mtg-cpp-products-1-0",
                        licenseUrl:"https://creativecommons.org/licenses/by/4.0/",
                        processing:"Regional subset, quantized height and optical thickness, planar gzip"}
                }});
            }
            const requested=Number(url.searchParams.get("observedAtMs"));
            if (!fresh(requested)) return error(400);
            const frame=await readFrame(requested);
            if (!frame || frame.observedAtMs!==requested) return error(409);
            if (!(frame.bytes instanceof Uint8Array) || frame.bytes.length<2 || frame.bytes.length>frameLimit ||
                frame.bytes[0]!==31 || frame.bytes[1]!==139 || !fresh(frame.observedAtMs)) return error(503);
            headers.set("Content-Type","application/octet-stream");
            headers.set("X-Observed-At-Ms",String(requested));
            headers.set("X-Praias-Grid-Id",definition.id);
            headers.set("Access-Control-Expose-Headers","X-Observed-At-Ms, X-Praias-Grid-Id");
            frameCacheFor(requested,300);
            return new Response(frame.bytes,{headers});
        } catch {
            return error(503);
        }
    };
}
