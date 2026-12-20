const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const {execFileSync} = require('node:child_process');
const {makeApp} = require('./catalogue-app-check.js');
const source = fs.readFileSync('src/js/beachFilters.js', 'utf8');
const context = vm.createContext({});
const run = code => vm.runInContext(code, context);
run(source);
const plain = value => JSON.parse(JSON.stringify(value));
const groups = plain(run('BEACH_FILTER_INCLUDE_GROUPS'));
const edges = plain(run('BEACH_FILTER_IMPLICATIONS'));
const ids = plain(run('BEACH_FILTER_CONDITIONS.map(({id}) => id)'));
const plan = modes => run('buildBeachFilterRequirements')(new Map(Object.entries(modes)));
function evaluate(raw, modes, strict = false, customEdges = edges, blocked = new Set()) {
    return run('evaluateBeachFilterEvidence')(
        run('resolveBeachFilterEvidence')(raw, customEdges, blocked),
        run('buildBeachFilterRequirements')(new Map(Object.entries(modes)), groups, customEdges), strict);
}
const T = true, F = false, U = undefined;
const restaurant = 'beachFilterRestaurant', cafe = 'beachFilterCafe', parking = 'beachFilterParking';
assert.equal(ids.length, 43);
assert.equal(new Set(ids).size, 43);
assert.equal(Object.keys(groups).length, 4);
assert.equal(edges.length, 6);
assert.throws(() => run('validateBeachFilterRegistry')(['a'], {}, [{child:'a', parent:'missing'}]));
assert.throws(() => run('validateBeachFilterRegistry')(['a','b'], {}, [{child:'a',parent:'b'},{child:'b',parent:'a'}]));
assert.throws(() => run('validateBeachFilterRegistry')(['a'], {x:['a'], y:['a']}, []));

let cases = 0;
for (const members of Object.values(groups)) {
    const [a,b] = members;
    for (const va of [T,F,U]) for (const vb of [T,F,U]) for (const strict of [false,true]) {
        const result = evaluate({[a]:va,[b]:vb}, {[a]:'include',[b]:'include'}, strict, []);
        const expected = va === T || vb === T ? T : va === U || vb === U ? U : F;
        assert.equal(result.outcome, expected);
        assert.equal(result.match, expected === T || expected === U && !strict);
        if (expected === T) assert.equal(result.unknownIds.length, 0);
        cases++;
    }
    // Exclusions within each inclusion group still veto individually.
    assert.equal(evaluate({[a]:T,[b]:T}, {[a]:'include',[b]:'exclude'}).match, false);
}
for (const value of [T,F,U]) for (const mode of ['include','exclude']) for (const strict of [false,true]) {
    const result = evaluate({[parking]:value}, {[parking]:mode}, strict);
    const outcome = value === U ? U : mode === 'include' ? value : !value;
    assert.equal(result.outcome, outcome);
    assert.equal(result.match, outcome === T || outcome === U && !strict);
    cases++;
}
assert.equal(evaluate({}, {}).certainty, 'confirmed');
assert.equal(evaluate({[restaurant]:T,[cafe]:U,[parking]:T}, {[restaurant]:'include',[cafe]:'include',[parking]:'include'}).certainty, 'confirmed');
assert.equal(evaluate({[restaurant]:T,[cafe]:U,[parking]:F}, {[restaurant]:'include',[cafe]:'include',[parking]:'include'}).match, false);
assert.equal(evaluate({'beachResolved-bar':T}, {'beachResolved-bar':'exclude',beachFilterKiosk:'exclude'}).match, false);
for (const edge of edges.filter(edge => edge.enabled)) {
    assert.equal(evaluate({[edge.child]:T}, {[edge.parent]:'include'}, true).certainty, 'confirmed');
    assert.equal(evaluate({[edge.parent]:F}, {[edge.child]:'exclude'}, true).certainty, 'confirmed');
    assert.equal(evaluate({[edge.child]:F}, {[edge.parent]:'include'}).certainty, 'uncertain');
    // Conflicted attributes are unknown in either direction and certainty mode.
    for (const id of [edge.child,edge.parent]) for (const mode of ['include','exclude']) for (const strict of [false,true]) {
        const result = evaluate({[edge.child]:T,[edge.parent]:F}, {[id]:mode}, strict);
        assert.equal(result.outcome, U);
        assert.equal(result.match, !strict);
        assert.deepEqual(plain(result.conflicts).sort(), [edge.child,edge.parent].sort());
    }
    const raw = {[edge.child]:T,[edge.parent]:F,[parking]:T};
    assert.equal(evaluate(raw, {[parking]:'include'}).certainty, 'confirmed');
    assert.equal(evaluate({...raw,[parking]:F}, {[parking]:'include'}).certainty, 'excluded');
    assert.equal(evaluate({}, {[edge.child]:'include',[edge.parent]:'exclude'}).match, false, 'contradictions reject even unknown evidence');
    const blocked = evaluate({[edge.parent]:F}, {[edge.child]:'exclude'}, true, edges, new Set([edge.parent]));
    assert.equal(blocked.outcome, U, 'notApplicable cannot establish child absence');
}
for (const edge of edges.filter(edge => !edge.enabled)) {
    assert.equal(evaluate({[edge.child]:T}, {[edge.parent]:'include'}, true).match, false);
    assert.equal(plan({[edge.child]:'include',[edge.parent]:'exclude'}).contradictions.length, 0);
}
assert.equal(plan({beachNaturismOfficial:'include',beachNaturismCustomary:'include',beachFilterNaturism:'exclude'}).contradictions.length, 1);
assert.equal(plan({[restaurant]:'exclude',beachFilterYearRoundRestaurant:'include',[cafe]:'include'}).contradictions.length, 1);
assert.equal(plan({[restaurant]:'include',[cafe]:'include',beachFilterYearRoundRestaurant:'exclude'}).contradictions.length, 0);
// Test synthetic same-ID overlap, which actual three-state controls cannot create.
const overlap = [['beachFilterNaturism','include'],['beachNaturismOfficial','include'],['beachNaturismOfficial','exclude']];
const overlapPlan = run('buildBeachFilterRequirements')(overlap);
assert.equal(overlapPlan.contradictions.length, 0);
const overlapEvidence = run('resolveBeachFilterEvidence')({beachFilterNaturism:T,beachNaturismOfficial:F});
assert.equal(run('evaluateBeachFilterEvidence')(overlapEvidence,overlapPlan,true).certainty,'confirmed');
// Independent positive alternative masks a conflicted OR member.
const synthetic = [{child:restaurant,parent:parking,enabled:true}];
assert.equal(evaluate({[restaurant]:T,[parking]:F,[cafe]:T}, {[restaurant]:'include',[cafe]:'include'}, true, synthetic).certainty, 'confirmed');
assert.equal(run('buildBeachFilterRequirements')(new Map([[restaurant,'include'],[cafe,'include'],[parking,'exclude']]), groups, synthetic).contradictions.length,0);
assert.equal(evaluate({[cafe]:T,[parking]:F}, {[restaurant]:'include',[cafe]:'include',[parking]:'exclude'},true,synthetic).certainty,'confirmed');
// A tainted premise must not leave derived values behind; independent support survives.
const chain = [
    {child:'a',parent:'b',enabled:true}, {child:'a',parent:'d',enabled:true},
    {child:'e',parent:'d',enabled:true}, {child:'d',parent:'f',enabled:true}
];
const resolve = run('resolveBeachFilterEvidence');
const raw = {a:T,b:F,e:T};
const resolved = resolve(raw, chain);
assert.equal(resolved.values.d,T);
assert.equal(resolved.values.f,T);
assert.deepEqual(plain(resolved.provenance.d),['e']);
assert.equal(resolve({a:T,b:F},chain).values.d,U);
assert.deepEqual(plain(resolve(Object.fromEntries(Object.entries(raw).reverse()), [...chain].reverse())), plain(resolved));
assert.deepEqual(raw,{a:T,b:F,e:T},'catalogue evidence is unchanged');
const transitive = [{child:'a',parent:'b',enabled:true},{child:'b',parent:'c',enabled:true}];
assert.deepEqual(plain(resolve({a:T,c:F},transitive).conflicts),['a','b','c']);
assert.equal(resolve({a:T},transitive).values.c,T);
assert.equal(resolve({c:F},transitive).values.a,F);

const read = run('readBeachFilterCondition');
const condition = id => run('BEACH_FILTER_BY_ID').get(id);
assert.equal(read(condition(parking),{attributes:{parking:F,apaFacilities:{parking:T}}}),F);
for (const [id,field] of [['beachFilterAccessibleBeach','beachAccessibility'],['beachFilterAmphibiousChair','amphibiousChair']]) {
    assert.equal(read(condition(id),{attributes:{apaFacilities:{[field]:T}},visitorDetails:{accessibility:{[field]:F}}}),F);
}
assert.equal(read(condition(parking),{resolvedAttributes:{},attributes:{parking:T}}),U);
assert.equal(read(condition('beachFilterBlueFlag'),{resolvedAttributes:{blueFlag:{state:'present',awardYears:[2025]}},attributeYear:2026}),U);
assert.equal(run('matchesNationalWaterQuality')([], 'excellent'),U);
assert.equal(run('matchesNationalWaterQuality')(null, 'excellent'),U);
assert.equal(run('matchesNationalWaterQuality')(['excellent',null], 'excellent'),T);
assert.equal(run('matchesNationalWaterQuality')(['good',null], 'excellent'),U);
assert.equal(run('matchesNationalWaterQuality')(['good'], 'excellent'),F);
run(`beachFilterModes.set('beachFilterQualityPoor','exclude')`);
assert.equal(run('evaluateBeachAttributeFilters')({resolvedAttributes:{},waterQuality:{grades:['poor','excellent']}}).match,false);
run('beachFilterModes.clear()');
assert.equal(read(condition('beachFilterSupervision'),{attributes:{seasonalSupervision:T,supervisionArea:'section'}}),U);
for (const status of ['official','customary','officialNearby',undefined]) {
    const beach = {visitorDetails:{naturism:{status}}};
    assert.equal(read(condition('beachFilterNaturism'),beach),status ? T : U);
    if (status === 'officialNearby') {
        assert.equal(read(condition('beachNaturismOfficial'),beach),U);
        assert.equal(read(condition('beachNaturismCustomary'),beach),U);
    }
}
const incomplete = {visitorDetails:{food:[{type:'restaurant'}, {type:'kiosk',location:'beachside'}]}};
assert.equal(read(condition('beachFilterNearbyFood'),incomplete),U);
assert.equal(read(condition('beachFilterBeachsideFood'),incomplete),T);
assert.equal(read(condition('beachFilterYearRoundRestaurant'),incomplete),U);
assert.equal(read(condition(cafe),incomplete),U);
for (const fixture of [incomplete, {attributes:{annualWaterQuality:'excellent'}},
    {resolvedAttributes:{},waterQuality:{grades:['good',null]}}]) {
    const snapshot = ids.map(id => read(condition(id),fixture));
    for (const id of ids) for (const mode of ['include','exclude','indifferent']) {
        run('beachFilterModes').set(id, mode);
        assert.deepEqual(ids.map(id => read(condition(id),fixture)),snapshot);
    }
    run('beachFilterModes.clear()');
}
run('beachFilterModes.clear()');
const translations = vm.createContext({});
vm.runInContext(fs.readFileSync('src/js/interfaceTranslations.js','utf8'),translations);
for (const lang of ['en','pt','de','es','fr','it','nl','pl']) for (const key of ['beachFilterUnknownNote','beachFilterContradiction','lastDashboardLocation']) {
    assert.ok(vm.runInContext(`interfaceTranslations.${lang}.${key}`,translations));
}

async function catalogueChecks() {
    const app = makeApp('?catalogue=national');
    await app.evaluate('initializeData()');
    app.evaluate('const filters = initializeBeachAttributeFilters();');
    app.evaluate(`filters.applyProfile({modes:{beachFilterSupervision:'include',beachFilterPublishedSeason:'exclude'}})`);
    assert.equal(app.nodes.get('beachFilterContradiction').hidden,false);
    assert.match(app.nodes.get('beachFilterCount').textContent,/\(0\//);
    app.nodes.get('resetBeachFilters').click();
    assert.equal(app.nodes.get('beachFilterContradiction').hidden,true);
    assert.equal(app.evaluate('beachFilterModes.size'),0);
    assert.equal(app.evaluate('confirmedOnly'),false);
    console.log(`Beach filter logic passed: ${cases} truth-table cases, all 43 readers, conflicts, implications, profiles/reset and translations.`);
    if (!process.argv.includes('--compare')) return;
    const before = execFileSync('git',['show','HEAD:src/js/beachFilters.js'],{encoding:'utf8'});
    const profiles = {
        'no filters':{},
        'excellent OR good':{beachFilterQualityExcellent:'include',beachFilterQualityGood:'include'},
        'restaurant OR cafe':{[restaurant]:'include',[cafe]:'include'},
        'beachside OR nearby':{beachFilterBeachsideFood:'include',beachFilterNearbyFood:'include'},
        'official OR customary':{beachNaturismOfficial:'include',beachNaturismCustomary:'include'},
        'supervision without season':{beachFilterSupervision:'include',beachFilterPublishedSeason:'exclude'},
        'exclude bar':{'beachResolved-bar':'exclude'}
    };
    for (const route of ['', '?catalogue=national']) {
        const fixture = makeApp(route);
        await fixture.evaluate('initializeData()');
        const beaches = plain(fixture.evaluate('beaches'));
        for (const [name,modes] of Object.entries(profiles)) for (const strict of [false,true]) {
            const results = [before,source].map(code => {
                const ctx=vm.createContext({beaches});vm.runInContext(code,ctx);
                vm.runInContext(`confirmedOnly=${strict}; for(const [id,mode] of ${JSON.stringify(Object.entries(modes))}) beachFilterModes.set(id,mode)`,ctx);
                return vm.runInContext('beaches.filter(matchesBeachAttributeFilters).map(b=>b.id)',ctx);
            });
            const added=results[1].filter(id=>!results[0].includes(id)).length;
            const removed=results[0].filter(id=>!results[1].includes(id)).length;
            console.log(`${route || 'legacy'} | ${name} | ${strict?'strict':'permissive'} | ${results[0].length} -> ${results[1].length} | +${added} -${removed}`);
            if (['no filters','excellent OR good','exclude bar'].includes(name)) assert.deepEqual(results[1],results[0]);
        }
    }
}
catalogueChecks().catch(error => {console.error(error);process.exitCode=1;});
