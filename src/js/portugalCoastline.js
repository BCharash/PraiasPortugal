/* Local shoreline distance: independent of remote query services and beaches. */
const portugalCoastline = (() => {
    let loading;
    const radiusKm = 6371.0088;
    const radians = Math.PI / 180;
    const vector = ([lon,lat]) => [Math.cos(lat*radians)*Math.cos(lon*radians),
        Math.cos(lat*radians)*Math.sin(lon*radians), Math.sin(lat*radians)];
    const dot = (a,b) => a.reduce((sum,value,i)=>sum+value*b[i],0);
    const cross = (a,b) => [a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
    const angle = (a,b) => Math.atan2(Math.hypot(...cross(a,b)),dot(a,b));
    function segmentDistanceKm(point, first, second) {
        const p=vector(point), a=vector(first), b=vector(second);
        let distance=Math.min(angle(p,a),angle(p,b));
        const normal=cross(a,b), squared=dot(normal,normal);
        if (squared > 1e-24) {
            const projection=p.map((value,i)=>value-normal[i]*dot(p,normal)/squared);
            const length=Math.hypot(...projection);
            if (length > 1e-12) {
                const q=projection.map(value=>value/length);
                if (angle(a,q)+angle(q,b) <= angle(a,b)+1e-10)
                    distance=Math.min(distance,angle(p,q));
            }
        }
        return distance*radiusKm;
    }
    async function load() {
        if (!loading) loading = fetch('data/portugal-coastline.json').then(async response => {
            if (!response.ok) throw Error('Coastline file unavailable');
            const data=await response.json();
            if (data.version !== 1 || data.regions?.length !== 3 ||
                !data.regions.every(region=>region.bounds?.length === 4 && region.lines?.length &&
                    region.lines.every(line=>line.length >= 2 && line.every(p=>p.length===2 &&
                        Number.isFinite(p[0]) && Number.isFinite(p[1]) && Math.abs(p[0])<=180 && Math.abs(p[1])<=90))))
                throw Error('Invalid coastline file');
            return data;
        }).catch(error=>{loading=null;throw error;});
        return loading;
    }
    async function lookup({latitude,longitude}) {
        if (!Number.isFinite(latitude) || !Number.isFinite(longitude) || Math.abs(latitude)>90 || Math.abs(longitude)>180)
            throw Error('Invalid coordinates');
        const data=await load();
        const region=data.regions.find(({bounds:[w,s,e,n]})=>longitude>=w && longitude<=e && latitude>=s && latitude<=n);
        if (!region) return {distanceKm:null, region:null};
        let distanceKm=Infinity;
        for (const line of region.lines) for (let i=1;i<line.length;i++)
            distanceKm=Math.min(distanceKm,segmentDistanceKm([longitude,latitude],line[i-1],line[i]));
        return {distanceKm,region:region.name};
    }
    return {lookup,segmentDistanceKm};
})();
