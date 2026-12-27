// Display-referred adaptation for the Lab 7C backdrop.
const atmosphericDisplay = (() => {
    const ranges = Object.freeze({
        atmosphericBrightness:[50,200],
        atmosphericTwilight:[0,200],
        atmosphericLateTwilight:[0,200],
        atmosphericSaturation:[70,130],
        atmosphericHighlightCompression:[0,100]
    });
    const defaults = Object.freeze({
        atmosphericBrightness:100,atmosphericTwilight:100,atmosphericLateTwilight:100,
        atmosphericSaturation:100,atmosphericHighlightCompression:20
    });
    const knots = [[-18,.0001],[-12,.0028],[-6,.034],[-3,.102],[0,.21],[5,.366],[10,.425],[45,.48],[90,.50]];
    const clamp = (value,min,max) => Math.min(max,Math.max(min,value));
    const mix = (a,b,t) => a+(b-a)*t;
    const luminance = (r,g,b) => .2126*r+.7152*g+.0722*b;

    function normalize(settings = {}) {
        return Object.fromEntries(Object.entries(ranges).map(([key,[min,max]]) =>
            [key,Number.isFinite(settings?.[key]) ? Math.round(clamp(settings[key],min,max)) : defaults[key]]));
    }

    function target(solar, settings) {
        let i=0;
        while (i < knots.length-2 && solar > knots[i+1][0]) i++;
        const [start,a] = knots[i], [end,b] = knots[i+1];
        const baseline = Math.exp(mix(Math.log(a),Math.log(b),clamp((solar-start)/(end-start),0,1)));
        const d = clamp(5-solar,0,12);
        const labB = .065, labC = .13;
        const t = clamp((-6-solar)/6,0,1);
        const lateWeight = t*t*(3-2*t);
        const earlyCoefficient = (labB+labC)/2*settings.atmosphericTwilight/100;
        const lateCoefficient = labB*settings.atmosphericLateTwilight/100;
        const coefficient = mix(earlyCoefficient,lateCoefficient,lateWeight);
        const adapted = baseline*Math.exp(coefficient*d);
        const brightness = settings.atmosphericBrightness/100;
        // High calibration settings can overtake the +5° endpoint and make
        // the sky brighten into sunset. Keep the target continuous and bounded
        // by that endpoint until the daylight segment takes over.
        const sunsetCeiling = .366;
        const sunsetCeilingApplied = solar < 5 && adapted > sunsetCeiling;
        const requestedTarget = adapted*brightness;
        return {baseline,labBTarget:baseline*Math.exp(labB*d),labCTarget:baseline*Math.exp(labC*d),
            earlyCoefficient,lateCoefficient,coefficient,lateWeight,requestedTarget,sunsetCeilingApplied,
            target:clamp((sunsetCeilingApplied ? sunsetCeiling : adapted)*brightness,.00001,.75)};
    }

    function meanAtExposure(values,exposure) {
        let sum = 0;
        for (let i=0; i<values.length; i++) {
            const scaled = exposure*values[i];
            sum += scaled/(1+scaled);
        }
        return sum/values.length;
    }

    function exposureFor(values,target) {
        // Same log-exposure bisection and bounds as the adaptation lab.
        let lo=-35, hi=35;
        for (let i=0; i<32; i++) {
            const mid = (lo+hi)/2;
            if (meanAtExposure(values,Math.exp(mid)) < target) lo=mid;
            else hi=mid;
        }
        const exposure = Math.exp((lo+hi)/2);
        return {exposure,achieved:meanAtExposure(values,exposure)};
    }

    function map(target,r,g,b,y,exposure,saturation,compression=0) {
        let gain = exposure/(1+y*exposure);
        const tone = y*gain;
        const level = tone-compression*.55*Math.max(0,(tone-.45)/.55)**2;
        if (compression && tone > .45) gain *= level/tone;
        r = (r*gain-level)*saturation;
        g = (g*gain-level)*saturation;
        b = (b*gain-level)*saturation;
        const high = Math.max(r,g,b), low = Math.min(r,g,b);
        const factor = Math.min(1,high > 0 ? (1-level)/high : 1,low < 0 ? -level/low : 1);
        target[0] = level+r*factor;
        target[1] = level+g*factor;
        target[2] = level+b*factor;
        return factor;
    }

    return {ranges,defaults,normalize,target,luminance,meanAtExposure,exposureFor,map};
})();
