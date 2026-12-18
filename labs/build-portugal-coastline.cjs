/* Build the small, checked-in lookup from Natural Earth's coastline GeoJSON.
 * Usage: node labs/build-portugal-coastline.cjs <ne_10m_coastline.geojson>
 * Keep source vertices; never join separate lines or create bounding-box edges.
 */
const fs = require('node:fs');
const path = require('node:path');
const {createHash} = require('node:crypto');
const source = fs.readFileSync(process.argv[2]);
const regions = [
    {name:'mainland', bounds:[-10,36,-6,42.3]},
    {name:'azores', bounds:[-31.6,36.5,-24.5,40.1]},
    {name:'madeira', bounds:[-17.5,29.8,-15.5,33.5]}
];
for (const region of regions) {
    const [west,south,east,north] = region.bounds;
    region.lines = [];
    for (const feature of JSON.parse(source).features) {
        const geometry = feature.geometry;
        const lines = geometry.type === 'LineString' ? [geometry.coordinates]
            : geometry.type === 'MultiLineString' ? geometry.coordinates : [];
        for (const line of lines) {
            let run = [];
            for (let i=1;i<line.length;i++) {
                const a=line[i-1], b=line[i];
                const intersects = Math.max(a[0],b[0]) >= west && Math.min(a[0],b[0]) <= east &&
                    Math.max(a[1],b[1]) >= south && Math.min(a[1],b[1]) <= north;
                if (intersects) { if (!run.length) run.push(a); run.push(b); }
                else if (run.length) { region.lines.push(run); run=[]; }
            }
            if (run.length) region.lines.push(run);
        }
    }
    if (!region.lines.length) throw Error(`Missing ${region.name} coastline`);
}
const data = {version:1, source:'Natural Earth 1:10 million coastline',
    sourceUrl:'https://github.com/nvkelso/natural-earth-vector/blob/master/geojson/ne_10m_coastline.geojson',
    sourceSha256:createHash('sha256').update(source).digest('hex'), license:'Public domain',
    coordinateOrder:'longitude,latitude', regions};
const output = path.join(__dirname,'../data/portugal-coastline.json');
fs.writeFileSync(output,JSON.stringify(data)+'\n');
console.log(regions.map(r => `${r.name}: ${r.lines.reduce((n,l)=>n+l.length,0)} vertices`).join('\n'));
console.log(`${fs.statSync(output).size} bytes`);
