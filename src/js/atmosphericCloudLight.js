// Gas paths adapted from Phase II-C/E3. This is sprite shading, with unresolved
// cloud optical thickness and no cloud extinction applied to other light paths.
const atmosphericCloudLight = (() => {
    const radius = 6371, radians = Math.PI/180, diskRadius = .266;
    const shells = [0,.25,.5,1,2,4,8,13,20,40,80];
    const gauss = [-.8611363116,-.3399810436,.3399810436,.8611363116];
    const weights = [.3478548451,.6521451549,.6521451549,.3478548451];
    const wavelengths = [650,550,450];
    const clamp = (x,lo=0,hi=1) => Math.min(hi,Math.max(lo,x));
    const columnDensity = (height,scale) => Math.exp(-height/scale)/(scale*(1-Math.exp(-80/scale)));
    const ozoneNorm = 19.9932729268;
    let diffuseFlux;

    function exit(origin,along,height) {
        return -along+Math.sqrt(Math.max(0,along*along+(radius+height)**2-origin**2));
    }

    function columns(origin,along,end) {
        const cuts = [0,end];
        for (const altitude of shells) {
            const discriminant = along*along+(radius+altitude)**2-origin**2;
            if (discriminant <= 0) continue;
            const root = Math.sqrt(discriminant);
            for (const cut of [-along-root,-along+root]) {
                if (cut > 0 && cut < end) cuts.push(cut);
            }
        }
        cuts.sort((a,b) => a-b);
        const total = [0,0,0];
        for (let i=1; i<cuts.length; i++) {
            const half = (cuts[i]-cuts[i-1])/2;
            const midpoint = cuts[i-1]+half;
            for (let j=0; j<gauss.length; j++) {
                const distance = midpoint+half*gauss[j];
                const height = Math.max(0,Math.sqrt(origin**2+2*along*distance+distance**2)-radius);
                const weight = half*weights[j];
                total[0] += weight*columnDensity(height,8);
                total[1] += weight*columnDensity(height,1.5);
                total[2] += weight*Math.exp(-.5*((height-22)/8)**2)/ozoneNorm;
            }
        }
        return total;
    }

    function transmittance([air,aerosol,ozone],aod) {
        return wavelengths.map(w => Math.exp(-(.1*(550/w)**4*air+
            aod*(550/w)**1.3*aerosol+.04*Math.exp(-.5*((w-600)/58)**2)*ozone)));
    }

    function bracket(grid,value) {
        const index = grid.findIndex(point=>point>=value);
        const upper = index < 0 ? grid.length-1 : Math.max(1,index);
        const low = upper-1;
        return [low,clamp((value-grid[low])/(grid[upper]-grid[low]))];
    }

    function sampleDiffuse(height,local,aod) {
        if (typeof atmosphericCloudDiffuseTable === "undefined") return null;
        const table = atmosphericCloudDiffuseTable;
        if (height<table.height[0] || height>table.height.at(-1)) return null;
        if (!diffuseFlux) {
            const bytes = atob(table.flux);
            diffuseFlux = new Float32Array(bytes.length/2);
            for(let i=0;i<diffuseFlux.length;i++) {
                diffuseFlux[i] = 10**((bytes.charCodeAt(2*i)+256*bytes.charCodeAt(2*i+1))/1000-20);
            }
        }
        const [h,hf] = bracket(table.height,height);
        const [s,sf] = bracket(table.solar,local);
        const [a,af] = bracket(table.aod,aod);
        const values = [0,0,0,0,0,0];
        for(let i=0;i<=1;i++) for(let j=0;j<=1;j++) for(let k=0;k<=1;k++) {
            const offset = (((h+i)*table.solar.length+s+j)*table.aod.length+a+k)*6;
            const weight = (i?hf:1-hf)*(j?sf:1-sf)*(k?af:1-af);
            for(let channel=0;channel<6;channel++) values[channel] += weight*diffuseFlux[offset+channel];
        }
        return {upper:values.slice(0,3),lower:values.slice(3)};
    }

    function calculate(altitude,azimuth,bearing,distance,height,aod=.12) {
        aod = Number.isFinite(aod) ? clamp(aod,.06,.30) : .12;
        const cloud = SunsetAppearance.cloudSun(altitude,azimuth,bearing,distance,height);
        const fraction = clamp(cloud.limb/diskRadius,-1,1);
        const diskVisible = (Math.acos(-fraction)+fraction*Math.sqrt(1-fraction*fraction))/Math.PI;
        const origin = radius+height;
        // Partial disk transmission uses the centre of the unobstructed
        // elevation interval. The visible fraction separately accounts for occultation.
        const beamElevation = diskVisible < 1 ? (cloud.local+diskRadius-cloud.dip)/2 : cloud.local;
        const along = origin*Math.sin(beamElevation*radians);
        const sunlight = diskVisible > 0 ?
            transmittance(columns(origin,along,exit(origin,along,80)),aod) : [0,0,0];
        const arc = distance/radius;
        const opposite = origin*Math.cos(arc)-radius;
        const adjacent = origin*Math.sin(arc);
        const length = Math.hypot(opposite,adjacent);
        // A partly visible sprite can have its representative centre behind
        // the horizon. Sample the tangent ray for its visible portion.
        const observer = length > 0 ?
            transmittance(columns(radius,radius*Math.max(0,opposite)/length,length),aod) : [1,1,1];
        return {local:cloud.local,limb:cloud.limb,diskVisible,sunlight,observer,
            diffuse:sampleDiffuse(height,cloud.local,aod),
            opticalProperties:"unresolved; atlas response, no slab lookup"};
    }

    return {calculate};
})();
