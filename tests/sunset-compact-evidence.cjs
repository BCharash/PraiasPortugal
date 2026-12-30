const assert=require("node:assert/strict");
const fs=require("node:fs");
const path=require("node:path");
const vm=require("node:vm");
const context=vm.createContext({});
vm.runInContext(fs.readFileSync("src/js/sunsetInterpretation.js","utf8"),context);
const {compact,describe}=vm.runInContext("sunsetInterpretation",context);
const title=Date.parse("2026-12-30T17:20:00Z");
const event={sunsetMs:title,zone:"Europe/Lisbon"};
const row=(minutes,extra={})=>({instantMs:title+minutes*60000,sun:{azimuth:240},...extra});
const clear={visibleFraction:1,cloudObstruction:"clear-in-model"};
const cloud={visibleFraction:1,cloudObstruction:"intersecting-cloud-cover",unsupportedPathFraction:.5,
    reasons:["cloud-transmission-unresolved"]};
const unknown={visibleFraction:1,cloudObstruction:"unresolved",unsupportedPathFraction:1};
const result=(timeline,pt=false)=>compact({event,timeline},pt);

assert.match(result([row(-10,{disk:cloud}),row(-5,{disk:cloud})])[0][1],/throughout.*17:10–17:15.*hide/);
assert.match(result([row(-20,{disk:clear}),row(-10,{disk:cloud}),row(-5,{disk:clear})])[0][1],
    /17:10.*clear around 17:00/);
assert.doesNotMatch(result([row(-20,{disk:cloud}),row(-5,{disk:cloud})])[0][1],/throughout/);
assert.match(result([row(-5,{disk:unknown,scenery:{horizonGapBearingPairs:[[225,240]]}})])[0][1],/opening low/);
assert.match(result([row(-5,{disk:unknown,scenery:{records:[{bearing:239,cover:80}]}})])[0][1],
    /clouds are expected towards sunset.*uncertain/i);
assert.match(result([row(-5,{disk:unknown,scenery:{records:[{bearing:60,cover:100}]}})])[0][1],/line of sight is unknown/);

const warm=value=>({warmPotential:[{y0:10,value}]});
const sky=[row(-10,{atmosphere:warm(1)}),row(-5,{atmosphere:warm(3)}),row(0,{atmosphere:warm(2)})];
assert.match(result(sky)[1][1],/clear air.*17:15/);
assert.doesNotMatch(result([sky[0],sky[1]])[1][1],/17:15/);
assert.doesNotMatch(result([sky[0],sky[1],row(0,{atmosphere:warm(null)})])[1][1],/17:15/);
assert.doesNotMatch(result(sky.map(sample=>({...sample,selection:{unsupported:true}})))[1][1],/warmest tones|17:15/);
assert.match(result([row(-5,{atmosphere:warm(1),scenery:{horizonBankBearingPairs:[[225,240]]}})])[1][1],/limit how much colour/);

const byLayer=["low","mid","high"].map((layer,index)=>({layer,coverPercent:[3,21,49][index]}));
assert.match(result([row(-5,{scenery:{byLayer,layeringPotential:2,records:[{bearing:271,area:1}]}})])[2][1],
    /layered look, especially to the west/);
assert.match(result([row(-5,{localWeather:{cloud_cover_low:{value:95},cloud_cover_mid:{value:10},
    cloud_cover_high:{value:0}}})])[2][1],/Low cloud.*near the beach/);
const lit={layer:"high",earthVisibleSolarFraction:.5,clearAirDirectPotential:1,upstream:{cloudEvidenceKm:3,transmission:null}};
assert.match(result([row(5,{scenery:{records:[lit]}})])[3][1],/High clouds.*Other clouds/);
assert.doesNotMatch(result([row(5,{scenery:{records:[{...lit,upstream:{transmission:0}}]}})])[3][1],/catch sunlight/);
assert.match(result([row(0,{atmosphere:warm(4)}),row(5,{atmosphere:warm(2)})])[3][1],/17:20.*then weaken/);
assert.doesNotMatch(result([row(0,{atmosphere:warm(4)}),row(5,{atmosphere:warm(2)})])[3][1],/half|disappear/i);
assert.match(result([row(-5,{disk:cloud})],true)[0][1],/poderão ocultar o Sol/i);
assert.equal(result([row(-5,{disk:cloud})],true)[3][0],"Cores após o pôr do sol");
assert.doesNotMatch(result([row(-5,{disk:cloud,timeStatus:"forecast-only-or-pending"})])[0][1],/clouds cross/i);

for (const filename of process.argv.slice(2)) {
    const data=JSON.parse(fs.readFileSync(filename,"utf8"));
    const records=Array.from(new Map([data.snapshot,...data.prospectiveForecastRevisions??[]]
        .filter(record=>record?.kind==="prospective" && record.prediction?.timeline?.some(sample=>sample.scenery))
        .map(record=>[record.id,record])).values());
    assert.ok(records.length,filename+" has no saved integrated forecast");
    for (const {prediction} of records) {
        const before=JSON.stringify(prediction);
        console.log("\n## "+path.basename(filename)+" · "+new Date(prediction.asOfMs).toISOString());
        for (const pt of [false,true]) {
            const descriptions=compact(prediction,pt);
            const developer=describe(prediction,pt);
            assert.deepEqual(descriptions,compact(prediction,pt));
            for (const [index,[heading,text]] of descriptions.entries()) {
                assert.ok(text);
                console.log("\n### "+heading+"\n\n"+text);
                for (const line of [...developer[index].findings,...developer[index].limits]) console.log("- "+line);
            }
        }
        assert.equal(JSON.stringify(prediction),before);
        if (prediction.event.date==="2026-12-28") {
            assert.match(compact(prediction)[0][1],/Clouds cross.*hide the Sun/);
            assert.match(compact(prediction)[2][1],/High cloud/);
            assert.match(compact(prediction)[3][1],/High clouds/);
        }
        if (prediction.event.date==="2026-12-30") {
            assert.doesNotMatch(compact(prediction)[0][1],/hide the Sun/);
            assert.match(compact(prediction)[2][1],/several heights|main feature/);
        }
    }
}
console.log("PASS compact evidence interpretations");
