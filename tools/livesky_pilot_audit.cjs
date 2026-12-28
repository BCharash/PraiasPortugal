// Assess the fixed two-beach pilot against one actual publication without weather requests.
const fs=require("node:fs"), vm=require("node:vm");
const context=vm.createContext({});
context.window=context;
for(const path of ["src/js/weatherTime.js","src/js/environmentContext.js","src/js/celestialService.js",
    "src/js/directionalSky.js","src/js/regionalAtmosphere.js","src/js/sunsetPrediction.js",
    "src/js/cloud-rendering-v7/sunsetAppearance.js","src/js/sunsetIntegrated.js","tools/livesky_pilot_geometry.js"]) {
    vm.runInContext(fs.readFileSync(path,"utf8"),context,{filename:path});
}
const [bundlePath,day,pilotPath]=process.argv.slice(2);
context.bundle=JSON.parse(fs.readFileSync(bundlePath,"utf8"));
context.day=day;
context.pilot=pilotPath?JSON.parse(require("node:zlib").gunzipSync(fs.readFileSync(pilotPath))):null;
const result=vm.runInContext(`
const eventLocation={id:"pilot",latitude:39.17118,longitude:-9.35859,timeZone:"Europe/Lisbon"};
const event=sunsetIntegrated.eventAt(eventLocation,Date.parse(day+"T15:00:00Z"));
const window=sunsetIntegrated.reconstructionWindow(eventLocation,event);
const base=bundle.model.cloudColumns;
const first=Math.max(...base.map(column=>column.frames[0].validTimeMs));
const last=Math.min(...base.map(column=>column.frames.at(-1).validTimeMs));
const at=time=>{
    const model=regionalAtmosphere.forLocation(bundle,eventLocation,bundle.receivedAtMs,time)?.directionalModel;
    const points=new Map((model?.points??[]).map(point=>[point.latitude+"/"+point.longitude,point]));
    for(const [latitude,longitude,supportKm,frames] of pilot?.columns??[]) {
        const index=frames.findIndex(frame=>frame[0]>=time);
        if(index<0) continue;
        const upper=frames[index],lower=upper[0]===time?upper:frames[index-1];
        if(!lower||upper[0]-lower[0]>3600000) continue;
        const fraction=upper===lower?0:(time-lower[0])/(upper[0]-lower[0]);
        const cover=Object.fromEntries(["low","mid","high"].map((layer,i)=>[layer,
            [lower[i+1],upper[i+1]].every(Number.isFinite)?lower[i+1]+(upper[i+1]-lower[i+1])*fraction:null]));
        if(Object.values(cover).some(Number.isFinite)) points.set(latitude+"/"+longitude,{latitude,longitude,supportKm,cover});
    }
    return [...points.values()];
};
JSON.stringify({window,sunsetMs:event.sunsetMs,first,last,
    sites:pilot?liveskyPilotGeometry.assess(day,at):[]});
`,context);
process.stdout.write(result);
