const assert=require("node:assert/strict");
const fs=require("node:fs");
const vm=require("node:vm");

async function main() {
    class Element {
        constructor() { this.children=[]; this.isConnected=true; }
        append(...nodes) { this.children.push(...nodes); }
        replaceChildren() { this.children=[]; }
        closest() { return null; }
    }
    const beach={id:"beach",name:"Beach",latitude:39,longitude:-9,timeZone:"Europe/Lisbon"};
    const gps={id:"gps:38,-8",name:"GPS",latitude:38,longitude:-8,timeZone:"Atlantic/Azores"};
    const releases=[], evaluated=[];
    let active=beach, notify;
    const getApplicationEnvironment=()=>({beach:active,aerosol:{fetchedAtMs:1}});
    const context=vm.createContext({document:{createElement:()=>new Element()},setTimeout,
        getApplicationEnvironment,subscribeApplicationEnvironment:listener=>{notify=listener;},
        atmosphericSkyLut:{load:()=>new Promise(resolve=>releases.push(resolve))},
        atmosphericArchive:{localInputs:()=>({})},
        sunsetIntegrated:{
            eventAt:(point,instant)=>({id:point.id,sunsetMs:instant+3600000}),
            reconstructionWindow:()=>({startMs:0,endMs:1}),
            evaluate:({beach:point,asOfMs})=>{evaluated.push(point.id);return {asOfMs,location:point.name};}
        },
        sunsetInterpretation:{compact:prediction=>[["Sun",prediction?.location??"pending"]]}
    });
    vm.runInContext(fs.readFileSync("src/js/sunsetPredictionView.js","utf8"),context);
    const view=vm.runInContext("createSunsetPredictionView(()=>{},null,{compact:true})",context);
    const yieldTimer=()=>new Promise(resolve=>setTimeout(resolve,10));
    const displayed=()=>view.element.children[1].children[1].textContent;
    view.update(Date.now(),beach,false);
    await yieldTimer();
    assert.equal(releases.length,1);
    active=gps;
    notify(getApplicationEnvironment());
    releases.shift()(null);
    await yieldTimer();
    assert.deepEqual(evaluated,[]);
    assert.equal(displayed(),"pending");
    view.update(Date.now(),gps,false);
    await yieldTimer();
    releases.shift()(null);
    await yieldTimer();
    assert.deepEqual(evaluated,[gps.id]);
    assert.equal(displayed(),"GPS");
    notify(getApplicationEnvironment());
    await yieldTimer();
    assert.equal(releases.length,0);
    console.log("PASS stale sunset response discarded and fresh observer result reused");
}
main().catch(error=>{console.error(error);process.exitCode=1;});
