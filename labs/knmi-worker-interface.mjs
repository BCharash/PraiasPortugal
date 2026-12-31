import {createKnmiReadOnlyGrid} from "./knmi-readonly-grid.mjs";

const region="portugal-mainland";
const gridPrefix="/grid/v1/";

// Compose with the scheduled Worker in its maintenance workspace. Existing
// acquisition, diagnostics and routes are delegated to that Worker.
export function withKnmiWorkerGrid(worker) {
    return {
        scheduled:(event,env,ctx)=>worker.scheduled(event,env,ctx),
        async fetch(request,env,ctx) {
            if (!new URL(request.url).pathname.startsWith(gridPrefix)) {
                return worker.fetch(request,{...env,PUBLIC_ENABLED:"false"},ctx);
            }
            if (env.PUBLIC_GRID_ENABLED!=="true") {
                if (env.GRID_DIAGNOSTIC_ENABLED!=="true") return new Response(null,{status:404});
                if (!env.DIAGNOSTIC_KEY || request.headers.get("Authorization")!==`Bearer ${env.DIAGNOSTIC_KEY}`)
                    return new Response(null,{status:401,headers:{"Cache-Control":"no-store"}});
            }
            if (!env.DB || typeof env.GRID_LIMITER?.limit!=="function") return new Response(null,{status:503});
            try {
                const serve=createKnmiReadOnlyGrid({
                    enabled:true,
                    publicCache:env.PUBLIC_GRID_ENABLED==="true",
                    origins:(env.GRID_ALLOWED_ORIGINS??"").split(",").map(value=>value.trim()).filter(Boolean),
                    maxAgeMs:Number(env.GRID_MAX_AGE_MS),
                    limit:async origin=>(await env.GRID_LIMITER.limit({key:origin})).success===true,
                    readLatestTime:async ()=>{
                        const row=await env.DB.prepare("SELECT observed_at FROM synchronized_frame WHERE region = ?")
                            .bind(region).first();
                        return row?.observed_at;
                    },
                    readFrame:async observedAtMs=>{
                        const row=await env.DB.prepare(
                            "SELECT observed_at, body FROM synchronized_frame WHERE region = ? AND observed_at = ? AND length(body) <= 400000")
                            .bind(region,observedAtMs).first();
                        return row && {observedAtMs:row.observed_at,bytes:new Uint8Array(row.body)};
                    }
                });
                return await serve(request);
            } catch {
                return new Response(null,{status:503});
            }
        }
    };
}
