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
    const ozoneNorm = 20.013138;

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
        return {local:cloud.local,limb:cloud.limb,diskVisible,sunlight,observer};
    }

    return {calculate};
})();
