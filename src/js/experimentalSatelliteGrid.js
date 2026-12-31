/* Regional observation transport and indexed evidence. Binary interpretation is injected. */
const experimentalSatelliteGrid = (() => {
    const limits = Object.freeze({cells:250000, fields:16, metadataBytes:65536, payloadBytes:2097152,
        decodedBytes:16777216, subsetCells:16384});
    const finite = Number.isFinite;
    const types = Object.freeze({uint8:"Uint8Array",int8:"Int8Array",uint16:"Uint16Array",int16:"Int16Array",
        uint32:"Uint32Array",int32:"Int32Array",float32:"Float32Array",float64:"Float64Array"});
    const tag = value=>Object.prototype.toString.call(value).slice(8,-1);
    const inside = (bounds,point)=>!!point && point.latitude>=bounds.south && point.latitude<=bounds.north &&
        point.longitude>=bounds.west && point.longitude<=bounds.east;
    const fieldName = name=>typeof name==="string" && /^[A-Za-z][A-Za-z0-9_]{0,47}$/.test(name);
    const label = value=>typeof value==="string" && value.length>0 && value.length<=128;
    const timestamp = value=>Number.isSafeInteger(value) && value>=0;
    const invalid = reason=>{throw new Error(reason);};

    function boundsValid(bounds) {
        const {south,north,west,east} = bounds ?? {};
        return [south,north,west,east].every(finite) && south>=-90 && north<=90 &&
            west>=-180 && east<=180 && south<north && west<east;
    }

    function definition(input) {
        const {schemaVersion,id,width,height,extent,orientation,fields} = input ?? {};
        if (schemaVersion!==1 || !label(id) || !Number.isSafeInteger(width) || !Number.isSafeInteger(height) ||
            width<2 || height<2 || width*height>limits.cells || !boundsValid(extent) ||
            !["north-to-south","south-to-north"].includes(orientation?.rows) ||
            !["west-to-east","east-to-west"].includes(orientation?.columns) ||
            typeof fields!=="object" || !fields || Array.isArray(fields)) invalid("grid-invalid-definition");
        const entries = Object.entries(fields);
        if (!entries.length || entries.length>limits.fields || !Object.hasOwn(fields,"cloudMask")) {
            invalid("grid-invalid-definition");
        }
        const checked = entries.map(([name,field])=>{
            if (!fieldName(name) || !label(field?.units) || !Object.hasOwn(types,field.type) ||
                !["observation","geometry"].includes(field.resource) ||
                !["per-cell","all-valid"].includes(field.validity)) invalid("grid-invalid-definition");
            return [name,Object.freeze({...field})];
        });
        if (fields.cloudMask.resource!=="observation" || fields.cloudMask.validity!=="per-cell" ||
            entries.some(([name,field])=>["cloudTop","opticalThickness"].includes(name) &&
                (field.resource!=="observation" || field.validity!=="per-cell"))) invalid("grid-invalid-definition");
        return Object.freeze({schemaVersion,id,width,height,extent:Object.freeze({...extent}),
            orientation:Object.freeze({...orientation}),fields:Object.freeze(Object.fromEntries(checked))});
    }

    function decoded(def, resource, result) {
        const fields = Object.create(null);
        const buffers = new Set();
        let byteLength = 0;
        function account(array) {
            if (tag(array.buffer)!=="ArrayBuffer") invalid("grid-invalid-decoded-fields");
            if (buffers.has(array.buffer)) return;
            buffers.add(array.buffer);
            byteLength+=array.buffer.byteLength;
            if (byteLength>limits.decodedBytes) invalid("grid-decoded-size-limit");
        }
        for (const [name,descriptor] of Object.entries(def.fields)) {
            if (descriptor.resource!==resource) continue;
            const field = Object.hasOwn(result?.fields ?? {},name) ? result.fields[name] : null;
            if (!field) continue;
            const {values,validity=null} = field;
            const cells = def.width*def.height;
            if (!ArrayBuffer.isView(values) || tag(values)!==types[descriptor.type] || values.length!==cells ||
                (descriptor.validity==="per-cell" ? !ArrayBuffer.isView(validity) || tag(validity)!=="Uint8Array" ||
                    validity.length!==cells : validity!==null)) invalid("grid-invalid-decoded-fields");
            account(values);
            if (validity) account(validity);
            let validCells = 0;
            for (let index=0;index<cells;index++) {
                const marked = validity?.[index] ?? 1;
                if (marked!==0 && marked!==1 || marked===1 && !finite(values[index])) invalid("grid-invalid-decoded-fields");
                validCells+=marked;
            }
            fields[name] = Object.freeze({values,validity,validCells});
        }
        return {fields,byteLength};
    }

    function prepare(def, observation, frame, geometry, receivedAtMs) {
        if (frame.byteLength+(geometry?.byteLength ?? 0)>limits.decodedBytes) invalid("grid-decoded-size-limit");
        const {width,height,extent,orientation} = def;
        const {south,north,west,east} = extent;
        const northFirst = orientation.rows==="north-to-south";
        const westFirst = orientation.columns==="west-to-east";
        const dLat = (north-south)/(height-1), dLon = (east-west)/(width-1);
        const identity = Object.freeze({gridId:def.id,observationId:observation.id});
        function index(row,column) {
            return Number.isInteger(row) && Number.isInteger(column) && row>=0 && row<height &&
                column>=0 && column<width ? row*width+column : -1;
        }
        function position(cell) {
            if (!Number.isInteger(cell) || cell<0 || cell>=width*height) return null;
            const row = Math.floor(cell/width), column = cell%width;
            return {latitude:northFirst?north-row*dLat:south+row*dLat,
                longitude:westFirst?west+column*dLon:east-column*dLon};
        }
        function cellAt(point) {
            if (!point || !inside(extent,point)) return -1;
            return index(Math.round((northFirst?north-point.latitude:point.latitude-south)/dLat),
                Math.round((westFirst?point.longitude-west:east-point.longitude)/dLon));
        }
        function subset(bounds, maxCells=limits.subsetCells) {
            if (!boundsValid(bounds) || !Number.isSafeInteger(maxCells) || maxCells<1 ||
                maxCells>limits.subsetCells) throw new RangeError("Invalid grid subset bounds or budget");
            const tolerance = 1e-8; // Index rounding at a cell centre.
            const firstRow = Math.max(0,Math.ceil((northFirst?north-bounds.north:bounds.south-south)/dLat-tolerance));
            const lastRow = Math.min(height-1,Math.floor((northFirst?north-bounds.south:bounds.north-south)/dLat+tolerance));
            const firstColumn = Math.max(0,Math.ceil((westFirst?bounds.west-west:east-bounds.east)/dLon-tolerance));
            const lastColumn = Math.min(width-1,Math.floor((westFirst?bounds.east-west:east-bounds.west)/dLon+tolerance));
            const size = Math.max(0,lastRow-firstRow+1)*Math.max(0,lastColumn-firstColumn+1);
            if (size>maxCells) throw new RangeError("Grid subset exceeds cell budget");
            return Object.freeze({size,*[Symbol.iterator]() {
                if (!size) return;
                for(let row=firstRow;row<=lastRow;row++) {
                    for(let column=firstColumn;column<=lastColumn;column++) yield row*width+column;
                }
            }});
        }
        function coordinates(cell, {placement="raw",eastKm=null,northKm=null} = {}) {
            const raw = position(cell);
            const corrected = raw && finite(eastKm) && finite(northKm) ?
                directionalSky.destination(raw,eastKm,northKm) : null;
            return {raw,corrected,position:placement==="corrected" && corrected ? corrected : raw};
        }
        function view({validTimeMs,asOfMs,maxAgeMs,fieldMaxAgeMs}) {
            const fields = Object.create(null);
            const statuses = {};
            for (const [name,descriptor] of Object.entries(def.fields)) {
                const data = (descriptor.resource==="geometry"?geometry:frame)?.fields[name];
                const observedAtMs = descriptor.resource==="geometry"?null:
                    observation.fieldObservedAtMs?.[name] ?? observation.observedAtMs;
                const ageMs = observedAtMs===null?null:Math.max(validTimeMs,asOfMs)-observedAtMs;
                const reason = !data?"missing-field":!data.validCells?"no-valid-cells":
                    observedAtMs===null?null:!finite(asOfMs) || !finite(validTimeMs) ||
                        receivedAtMs>asOfMs || observedAtMs>Math.min(asOfMs,validTimeMs)?
                        "field-not-yet-available":ageMs>(fieldMaxAgeMs?.[name] ?? maxAgeMs)?"stale-field":null;
                statuses[name] = Object.freeze({reason,observedAtMs,ageMs,validCells:data?.validCells ?? 0});
                if (!reason) fields[name] = Object.freeze({...data,definition:descriptor});
            }
            const usable = !!fields.cloudMask;
            const summary = Object.freeze({identity,definition:def,receivedAtMs,observedAtMs:observation.observedAtMs,
                provenance:observation.provenance ?? null,usable,reason:statuses.cloudMask.reason,
                fieldStatus:Object.freeze(statuses),decodedBytes:frame.byteLength+(geometry?.byteLength ?? 0)});
            return Object.freeze({...summary,index,position,cellAt,subset,coordinates,
                field:name=>fields[name] ?? null,
                value(name,cell) {
                    const field = fields[name];
                    return field && Number.isInteger(cell) && cell>=0 && cell<width*height &&
                        (field.validity?.[cell] ?? 1)===1 ? field.values[cell] : null;
                },
                toJSON:()=>summary
            });
        }
        return {view};
    }

    function resourceUrl(value, base) {
        const url = new URL(value,base);
        const loopback = ["localhost","127.0.0.1","[::1]"].includes(url.hostname);
        if (!(url.protocol==="https:" || url.protocol==="http:" && loopback) || url.username || url.password) {
            invalid("grid-invalid-url");
        }
        return url.href;
    }

    async function readBytes(response, limit) {
        if (!response.ok) invalid(response.status===410 ? "grid-stale" : "grid-endpoint-unavailable");
        const advertised = Number(response.headers.get("content-length"));
        const length = Number.isSafeInteger(advertised) && advertised>=0 ? advertised : 0;
        if (length>limit) invalid("grid-payload-size-limit");
        const reader = response.body?.getReader();
        if (!reader) invalid("grid-empty-response");
        let buffer = new Uint8Array(Math.min(limit,length || 4096)), used = 0;
        try {
            for (;;) {
                const {done,value} = await reader.read();
                if (done) break;
                if (used+value.byteLength>limit) invalid("grid-payload-size-limit");
                if (used+value.byteLength>buffer.byteLength) {
                    const larger = new Uint8Array(Math.min(limit,Math.max(buffer.byteLength*2,used+value.byteLength)));
                    larger.set(buffer.subarray(0,used));
                    buffer = larger;
                }
                buffer.set(value,used);
                used+=value.byteLength;
            }
            return buffer.subarray(0,used);
        } catch (error) {
            reader.cancel().catch(()=>{});
            throw error;
        } finally {
            reader.releaseLock();
        }
    }

    function feed(onChange, {request=fetch,now=Date.now} = {}) {
        let config, pending, lastCheck=-Infinity, cached, gridDef, geometry, status="grid-unconfigured";
        let staleObservedAtMs, pendingManual = false;
        function pause(includeManual=false) {
            if (pendingManual && !includeManual) return;
            pending?.abort();
            pending = null;
            pendingManual = false;
        }
        function configure(value) {
            let next = null;
            if (value) {
                const {manifestUrl,decoders,maxAgeMs,refreshMs,fieldMaxAgeMs={},replayAtMs,cacheFrames=false} = value;
                if ((typeof manifestUrl!=="string" || !manifestUrl.length || manifestUrl.length>2048) ||
                    !finite(maxAgeMs) || maxAgeMs<=0 || !finite(refreshMs) || refreshMs<=0 ||
                    !decoders || typeof decoders!=="object" || !fieldMaxAgeMs || typeof fieldMaxAgeMs!=="object" ||
                    !Object.entries(fieldMaxAgeMs).every(([name,age])=>fieldName(name) && finite(age) && age>0)) {
                    throw new TypeError("Invalid regional satellite grid policy");
                }
                const resolved=resourceUrl(manifestUrl,location.href);
                const page=new URL(location.href);
                if (replayAtMs!==undefined && (!timestamp(replayAtMs) ||
                    new URL(resolved).origin!==page.origin ||
                    value.replayRequest!==undefined && typeof value.replayRequest!=="function")) {
                    throw new TypeError("Replay requires a same-origin timestamped grid");
                }
                next = {manifestUrl:resolved,replayAtMs,extent:value.extent,cacheFrames,
                    request:replayAtMs!==undefined ? value.replayRequest ?? request : request,
                    decoders:new Map(Object.entries(decoders).filter(([,fn])=>typeof fn==="function")),
                    maxAgeMs,refreshMs,fieldMaxAgeMs:{...fieldMaxAgeMs}};
            }
            pause(true);
            config = next;
            cached = gridDef = geometry = null;
            staleObservedAtMs = undefined;
            lastCheck = -Infinity;
            status = config?"grid-idle":"grid-unconfigured";
            onChange();
        }
        async function refresh(settings,controller,position) {
            const {request} = settings;
            const {signal} = controller;
            const current = ()=>{if (signal.aborted || pending!==controller) invalid("grid-cancelled");};
            const load = async (url,limit,cache="default")=>
                readBytes(await request(url,{signal,credentials:"omit",redirect:"error",cache}),limit);
            const metadata = async (url,cache)=>{
                const bytes = await load(url,limits.metadataBytes,cache);
                try {return JSON.parse(new TextDecoder().decode(bytes));}
                catch {invalid("grid-invalid-metadata");}
            };
            const base = settings.manifestUrl;
            const resolve=path=>{
                const url=resourceUrl(path,base);
                if (new URL(url).origin!==new URL(base).origin)
                    invalid(settings.replayAtMs!==undefined ? "grid-replay-origin-mismatch" : "grid-resource-origin-mismatch");
                return url;
            };
            const manifestResponse = await request(base,{signal,credentials:"omit",redirect:"error",cache:"no-cache"});
            current();
            staleObservedAtMs = undefined;
            if (settings.replayAtMs===undefined && manifestResponse.status===503)
                invalid("grid-observation-unavailable");
            if (manifestResponse.status===410) {
                const time = Number(manifestResponse.headers.get("X-Observed-At-Ms"));
                if (timestamp(time) && time>0 && time<=now()) staleObservedAtMs = time;
            }
            const manifestBytes = await readBytes(manifestResponse,limits.metadataBytes);
            let manifest;
            try { manifest = JSON.parse(new TextDecoder().decode(manifestBytes)); }
            catch { invalid("grid-invalid-metadata"); }
            const frame = manifest?.observation;
            const geometryRef = manifest?.geometry;
            if (manifest?.schemaVersion!==1 || typeof manifest.definitionUrl!=="string" ||
                !label(frame?.id) || !timestamp(frame.observedAtMs) ||
                frame.responseBinding!==undefined && frame.responseBinding!=="praias-grid-v1" ||
                frame.fieldObservedAtMs!==undefined && (!frame.fieldObservedAtMs ||
                    typeof frame.fieldObservedAtMs!=="object" || Array.isArray(frame.fieldObservedAtMs) ||
                    !Object.entries(frame.fieldObservedAtMs).every(([name,time])=>fieldName(name) && timestamp(time)))) {
                invalid("grid-invalid-manifest");
            }
            if (settings.replayAtMs!==undefined && frame.observedAtMs!==settings.replayAtMs)
                invalid("grid-replay-time-mismatch");
            current();
            const definitionUrl = resolve(manifest.definitionUrl);
            const sameDefinition = gridDef?.url===definitionUrl;
            const def = sameDefinition ? gridDef.def : definition(await metadata(definitionUrl));
            current();
            if (!inside(def.extent,position)) {
                if (!gridDef) gridDef = {url:definitionUrl,def};
                return false;
            }
            function reference(ref) {
                if (typeof ref?.url!=="string" || !label(ref.encoding)) invalid("grid-invalid-manifest");
                return {url:resolve(ref.url),encoding:ref.encoding};
            }
            const body = reference(frame);
            const staticBody = geometryRef ? reference(geometryRef) : null;
            const staticKey = staticBody ? JSON.stringify(staticBody) : null;
            const key = JSON.stringify([definitionUrl,staticKey,body,frame.id,frame.observedAtMs,frame.responseBinding,
                Object.entries(frame.fieldObservedAtMs ?? {}).sort(([a],[b])=>a.localeCompare(b))]);
            if (cached?.key===key) return true;
            async function decode(ref,resource) {
                const decoder = settings.decoders.get(ref.encoding);
                if (!decoder) invalid("grid-decoder-unavailable");
                const bindResponse=resource==="observation" && frame.responseBinding==="praias-grid-v1";
                const response=await request(ref.url,{signal,credentials:"omit",redirect:"error",
                    cache:bindResponse && !settings.cacheFrames?"no-store":"default"});
                if (bindResponse && response.ok &&
                    (response.headers.get("X-Observed-At-Ms")!==String(frame.observedAtMs) ||
                    response.headers.get("X-Praias-Grid-Id")!==def.id ||
                    response.headers.get("Content-Encoding"))) {
                    await response.body?.cancel();
                    invalid("grid-response-mismatch");
                }
                const bytes = await readBytes(response,limits.payloadBytes);
                current();
                let result;
                try {
                    result = await decoder({resource,bytes,definition:def,
                        observation:resource==="observation"?frame:null,signal});
                } catch {
                    invalid("grid-decode-failed");
                }
                current();
                return decoded(def,resource,result);
            }
            const staticData = sameDefinition && geometry?.key===staticKey ? geometry.data :
                staticBody ? await decode(staticBody,"geometry") : null;
            const data = await decode(body,"observation");
            current();
            const receivedAtMs=settings.replayAtMs ?? now();
            if (frame.responseBinding && (frame.observedAtMs>receivedAtMs ||
                frame.observedAtMs<(cached?.observedAtMs??0))) invalid("grid-response-mismatch");
            const evidence=prepare(def,frame,data,staticData,receivedAtMs);
            gridDef = {url:definitionUrl,def};
            geometry = {key:staticKey,data:staticData};
            cached = {key,observedAtMs:frame.observedAtMs,receivedAtMs:now(),evidence};
            return true;
        }
        function read(position,{manual=false} = {}) {
            if (!config) return {status};
            const extent = gridDef?.def.extent ?? config.extent;
            const inDomain = !extent || inside(extent,position);
            if (inDomain && !pending && now()-lastCheck>=config.refreshMs) {
                const controller = new AbortController();
                pending = controller;
                pendingManual = manual;
                status = "grid-loading";
                const timer = setTimeout(()=>controller.abort(),10000);
                refresh(config,controller,position).then(insideDomain=>{
                    if (pending===controller) status = insideDomain?"grid-ready":"grid-outside-domain";
                }).catch(error=>{
                    if (pending!==controller) return;
                    status = controller.signal.aborted?"grid-endpoint-timeout":
                        /^grid-/.test(error?.message)?error.message:"grid-endpoint-unavailable";
                }).finally(()=>{
                    clearTimeout(timer);
                    if (pending!==controller) return;
                    lastCheck = status==="grid-outside-domain"?-Infinity:now();
                    pending = null;
                    pendingManual = false;
                    onChange();
                });
            }
            return {...inspect(position),gridEvidence:inDomain?cached?.evidence:null,gridPolicy:config};
        }
        function inspect(position) {
            const extent = gridDef?.def.extent ?? config?.extent;
            return {status:extent && !inside(extent,position) ? "grid-outside-domain" : status,
                extent, observedAtMs:staleObservedAtMs ?? cached?.observedAtMs,
                lastSuccessfulObservedAtMs:cached?.observedAtMs, receivedAtMs:cached?.receivedAtMs,
                maxAgeMs:config?.maxAgeMs};
        }
        function recheck() {
            if (!pending && now()-lastCheck>=15000) lastCheck = -Infinity;
        }
        return {configure,read,pause,inspect,recheck};
    }

    return Object.freeze({feed,limits,validateDefinition:definition});
})();
