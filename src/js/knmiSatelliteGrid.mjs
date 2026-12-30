// Adapted from the supplied KNMI lab's B5C173 Phase 2B adapter.
export const encoding = "praias-b5c173-planar-gzip-v1";

export async function decoder({resource,bytes,definition,signal}) {
    const {width,height}=definition;
    const cells=width*height;
    if (resource!=="observation" || !Number.isInteger(width) || !Number.isInteger(height) ||
        width<1 || height<1 || cells>250000 || !(bytes instanceof Uint8Array) || bytes.byteLength>2097152) {
        throw new Error("Unsupported grid resource or bounds");
    }
    signal?.throwIfAborted();
    const raw=new Uint8Array(5*cells);
    const reader=new Blob([bytes]).stream().pipeThrough(new DecompressionStream("gzip")).getReader();
    const abort=()=>reader.cancel().catch(()=>{});
    signal?.addEventListener("abort",abort,{once:true});
    let offset=0;
    try {
        while (true) {
            signal?.throwIfAborted();
            const {done,value}=await reader.read();
            signal?.throwIfAborted();
            if (done) break;
            if (offset+value.length>raw.length) throw new Error("Expanded grid size limit");
            raw.set(value,offset);
            offset+=value.length;
        }
    } finally {
        signal?.removeEventListener("abort",abort);
        await reader.cancel().catch(()=>{});
        reader.releaseLock();
    }
    if (offset!==raw.length) throw new Error("Incorrect expanded grid length");

    const cloudMask={values:new Uint8Array(cells),validity:new Uint8Array(cells)};
    const cloudTop={values:new Float32Array(cells),validity:new Uint8Array(cells)};
    const opticalThickness={values:new Float32Array(cells),validity:new Uint8Array(cells)};
    const view=new DataView(raw.buffer);
    for (let index=0;index<cells;index++) {
        if (index%4096===0) signal?.throwIfAborted();
        const mask=raw[index];
        const top=view.getUint16(cells+2*index,true);
        const thickness=view.getUint16(3*cells+2*index,true);
        if (mask!==0 && mask!==1 && mask!==255) throw new Error("Invalid cloud mask");
        if (mask!==255) {
            cloudMask.values[index]=mask;
            cloudMask.validity[index]=1;
        }
        if (top!==65535) {
            cloudTop.values[index]=top*10;
            cloudTop.validity[index]=1;
        }
        if (thickness!==65535) {
            opticalThickness.values[index]=thickness/100;
            opticalThickness.validity[index]=1;
        }
    }
    return {fields:{cloudMask,cloudTop,opticalThickness}};
}
