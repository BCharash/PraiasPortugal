// Lab 7C ground-observer sky radiance. Display and cloud lighting are separate.
const atmosphericSkyLut = (() => {
    const version = "lab07c-a1-v1";
    const directory = new URL("../../assets/atmospheric/", document.currentScript.src);
    const profiles = ["clear","haze","dust-mid"];
    const profileAod = [.06,.30,.50];
    const solarCount = 19, rows = 33, columns = 49;
    const stride = rows*columns*3;
    const profileBytes = solarCount*stride*4;
    let resident, pending, retry = false;

    function checksum(bytes) {
        const table = Uint32Array.from({length:256}, (_, index) => {
            for (let bit=0; bit<8; bit++) index = (index >>> 1) ^ ((index & 1) ? 0xedb88320 : 0);
            return index;
        });
        let crc = 0xffffffff;
        for (const byte of bytes) crc = (crc >>> 8) ^ table[(crc ^ byte) & 255];
        return ((crc ^ 0xffffffff) >>> 0).toString(16).padStart(8,"0");
    }

    function validate(manifest) {
        const {axes, asset, bytes, encoding, sha256, crc32} = manifest;
        const ordered = (axis, count, direction) => Array.isArray(axis) && axis.length === count &&
            axis.every((value,i) => Number.isFinite(value) && (!i || direction*(value-axis[i-1]) > 0));
        if (manifest.version !== version || encoding !== "float32-le" ||
            JSON.stringify(manifest.axisOrder) !== '["solar","view","azimuth","rgb"]' ||
            JSON.stringify(manifest.shape) !== "[19,33,49,3]" || manifest.azimuthPeriod !== 360 ||
            !ordered(axes?.solar,solarCount,1) || axes.solar[0] !== -18 || axes.solar.at(-1) !== 90 ||
            !ordered(axes?.view,rows,-1) || axes.view[0] >= 90 || axes.view.at(-1) <= 0 ||
            !ordered(axes?.azimuth,columns,1) || axes.azimuth[0] <= -180 || axes.azimuth.at(-1) >= 180 ||
            !Array.isArray(manifest.profiles) || manifest.profiles.length !== profiles.length ||
            !profiles.every((id,i) => manifest.profiles[i]?.id === id &&
                manifest.profiles[i].aod550 === profileAod[i] &&
                manifest.profiles[i].offset === i*profileBytes && manifest.profiles[i].bytes === profileBytes) ||
            bytes !== profiles.length*profileBytes || !/^[a-f0-9]{64}$/.test(sha256) ||
            !/^[a-f0-9]{8}$/.test(crc32) || asset !== `${version}-${sha256.slice(0,16)}.bin`) {
            throw new Error("invalid-manifest");
        }
    }

    async function read() {
        const controller = new AbortController();
        const timeout = setTimeout(() => controller.abort(), 10000);
        const options = {signal:controller.signal,cache:retry ? "reload" : "default"};
        async function request(name, part) {
            const response = await fetch(new URL(name,directory), options);
            if (!response.ok) throw new Error(`${part}-http-${response.status}`);
            return response;
        }
        try {
            const manifest = await (await request(`${version}.json`,"manifest")).json();
            validate(manifest);
            const buffer = await (await request(manifest.asset,"payload")).arrayBuffer();
            if (buffer.byteLength !== manifest.bytes || checksum(new Uint8Array(buffer)) !== manifest.crc32) {
                throw new Error("invalid-payload-checksum-or-length");
            }
            if (globalThis.crypto?.subtle) {
                const hash = new Uint8Array(await crypto.subtle.digest("SHA-256",buffer));
                const hex = Array.from(hash,value=>value.toString(16).padStart(2,"0")).join("");
                if (hex !== manifest.sha256) throw new Error("invalid-payload-sha256");
            }
            const view = new DataView(buffer);
            const values = new Float32Array(buffer.byteLength/4);
            for (let i=0; i<values.length; i++) {
                const value = view.getFloat32(i*4,true);
                if (!Number.isFinite(value) || value < 0) throw new Error("invalid-payload-radiance");
                values[i] = value;
            }
            return {manifest,values};
        } finally {
            clearTimeout(timeout);
        }
    }

    function load() {
        if (resident) return Promise.resolve(resident);
        pending ??= read().then(data => (resident = data), error => {
            retry = true;
            throw error;
        }).finally(() => { pending = null; });
        return pending;
    }

    function select(requestedAod, manual) {
        const index = profiles.indexOf(manual);
        if (index >= 0) {
            const aod = profileAod[index];
            return {index, blend:0, profile:manual, requestedAod:aod,effectiveAod:aod,
                profileMode:"manual",unsupported:false, crossComposition:false,
                profileWeights:{[manual]:1}};
        }
        const effectiveAod = Math.max(.06,Math.min(.30,requestedAod));
        const blend = (effectiveAod-.06)/(.30-.06);
        return {index:blend === 1 ? 1 : 0, blend:blend === 1 ? 0 : blend,
            profile:blend === 0 ? "clear" : blend === 1 ? "haze" : "clear/haze",
            requestedAod,effectiveAod,profileMode:"automatic",unsupported:effectiveAod !== requestedAod,
            aodCoverage:requestedAod < .06 ? "below-clear-profile" :
                requestedAod > .30 ? "above-automatic-profile-range" : "within-automatic-profile-range",
            profileWeights:{clear:1-blend,haze:blend},
            profileInterpolation:blend > 0 && blend < 1 ? "cross-composition-rendering-approximation" : "single-profile",
            crossComposition:blend > 0 && blend < 1};
    }

    // Both endpoints are supported centres. Outside the view axis, use the
    // nearest centre. The azimuth axis instead joins the last/first centres.
    function bracket(axis, value, direction) {
        if (direction*(value-axis[0]) <= 0) return [0,0,0];
        const last = axis.length-1;
        if (direction*(value-axis[last]) >= 0) return [last,last,0];
        let lo=0, hi=last;
        while (hi-lo > 1) {
            const middle = (lo+hi) >> 1;
            if (direction*(value-axis[middle]) >= 0) lo=middle;
            else hi=middle;
        }
        const weight = (value-axis[lo])/(axis[hi]-axis[lo]);
        return [lo,hi,weight];
    }

    function azimuthBracket(axis, value) {
        const wrapped = value >= -180 && value < 180 ? value : ((value+180)%360+360)%360-180;
        const last = axis.length-1;
        if (wrapped >= axis[0] && wrapped <= axis[last]) return bracket(axis,wrapped,1);
        const adjacent = wrapped < axis[0] ? wrapped+360 : wrapped;
        return [last,0,(adjacent-axis[last])/(axis[0]+360-axis[last])];
    }

    function sampler(data, solar, selection, {linearSolar = false} = {}) {
        const {values,manifest:{axes}} = data;
        const [s0,s1,st] = bracket(axes.solar,solar,1);
        const firstProfile = selection.index*solarCount*stride;
        const mix = (a,b,t) => a+(b-a)*t;
        function channel(profile, channelIndex, v0,v1,vt,a0,a1,at) {
            const first = profile+s0*stride+channelIndex;
            const tail = profile+s1*stride+channelIndex;
            const p = (v0*columns+a0)*3, q = (v0*columns+a1)*3;
            const r = (v1*columns+a0)*3, s = (v1*columns+a1)*3;
            const a = mix(mix(values[first+p],values[first+q],at),mix(values[first+r],values[first+s],at),vt);
            if (st === 0) return a;
            const b = mix(mix(values[tail+p],values[tail+q],at),mix(values[tail+r],values[tail+s],at),vt);
            if (linearSolar) return mix(a,b,st);
            if (a === b) return a;
            return Math.exp(mix(Math.log(Math.max(1e-20,a)),Math.log(Math.max(1e-20,b)),st));
        }
        return {
            row: value => bracket(axes.view,value,-1),
            column: value => azimuthBracket(axes.azimuth,value),
            rgb(target, [v0,v1,vt], [a0,a1,at]) {
                for (let c=0; c<3; c++) {
                    const value = channel(firstProfile,c,v0,v1,vt,a0,a1,at);
                    target[c] = selection.blend > 0 ?
                        mix(value,channel(solarCount*stride,c,v0,v1,vt,a0,a1,at),selection.blend) : value;
                }
                return target;
            }
        };
    }

    return {load,select,sampler,getResident:() => resident};
})();
