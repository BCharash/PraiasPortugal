const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
async function main() {
    let requests=0;
    const data=JSON.parse(fs.readFileSync('data/portugal-coastline.json','utf8'));
    const context=vm.createContext({fetch:async url=>{
        assert.equal(url,'data/portugal-coastline.json');requests++;
        return {ok:true,json:async()=>data};
    }});
    vm.runInContext(fs.readFileSync('src/js/portugalCoastline.js','utf8'),context);
    const coast=vm.runInContext('portugalCoastline',context);
    // Segment middle and endpoint, rather than only distance to sampled vertices.
    assert.ok(coast.segmentDistanceKm([0,0],[0,-1],[0,1])<1e-8);
    assert.ok(Math.abs(coast.segmentDistanceKm([1,0],[0,-1],[0,1])-111.195)<.01);
    assert.ok(Math.abs(coast.segmentDistanceKm([0,2],[0,-1],[0,1])-111.195)<.01);
    assert.ok(coast.segmentDistanceKm([0,0],[0,0],[0,0])<1e-8);
    for (const [name,latitude,longitude,low,high,region] of [
        ['Lisboa centre',38.7223,-9.1393,0,13,'mainland'],
        ['Cascais',38.6979,-9.4215,0,2,'mainland'],
        ['Evora',38.5714,-7.9135,50,150,'mainland'],
        ['Funchal',32.6496,-16.9087,0,2,'madeira'],
        ['Ponta Delgada',37.739,-25.668,0,2,'azores'],
        ['Flores',39.45,-31.12,0,15,'azores'],
        ['Porto Santo',33.06,-16.33,0,6,'madeira']
    ]) {
        const result=await coast.lookup({latitude,longitude});
        console.log(name,result);
        assert.equal(result.region,region);
        assert.ok(result.distanceKm>=low && result.distanceKm<=high,`${name}: ${result.distanceKm} km`);
    }
    assert.equal((await coast.lookup({latitude:51,longitude:0})).distanceKm,null);
    assert.equal(requests,1,'local dataset is cached');
    await assert.rejects(coast.lookup({latitude:NaN,longitude:0}));
    console.log('Portugal coastline checks passed');
}
main().catch(error=>{console.error(error);process.exitCode=1;});
