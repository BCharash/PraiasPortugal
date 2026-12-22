/* Shared opt-in renderer adapted from ipma-radar's accepted interim sky.
 * CSS owns motion; no weather requests, JavaScript timers or application state.
 */
(() => {
    "use strict";
    let nextInstance = 0;
    const rainTiles = new Map();

function rainTile(intensity, depth, settings = {}) {
    const mode = settings.rainMode ?? "original";
    const scale = (settings.rainScale ?? 100) / 100;
    const contrast = (settings.rainContrast ?? 100) / 100;
    const offset = (settings.rainOffset ?? 55) / 100;
    const vertical = settings.rainVertical === true;
    const key = JSON.stringify([intensity, depth, mode, scale, contrast, offset, vertical]);
    if (rainTiles.has(key)) return rainTiles.get(key);
    const width = 144, height = 432;
    const count = {drizzle:14, light:24, moderate:48, heavy:83}[intensity];
    const drizzle = intensity === "drizzle";
    let seed = depth === "near" ? 347 : 593;
    const random = () => {
        seed = (Math.imul(seed,1664525)+1013904223)>>>0;
        return seed/4294967296;
    };
    const strokes = [];
    for (let i=0; i<count; i++) {
        const x = 1+Math.floor(random()*(width-1)), y = 1+Math.floor(random()*(height-1));
        const length = drizzle ? 3+random()*5 : 6+random()*(depth === "near" ? 21 : 12);
        const dx = vertical ? 0 : length/3;
        const opacity = (.12+random()*(depth === "near" ? .46 : .28)).toFixed(2);
        const strokeWidth = ((drizzle ? (depth === "near" ? .55 : .35) : (depth === "near" ? .85 : .55))+random()*(drizzle ? (depth === "near" ? .30 : .25) : .65)).toFixed(2);
        const brightWidth = Number(strokeWidth) * scale;
        const darkWidth = brightWidth * (mode === "offset" ? 1.33 : (drizzle ? 1.5 : 2));
        const magnitude = Math.hypot(dx, length);
        const shiftX = mode === "offset" ? -length / magnitude * brightWidth * offset : 0;
        const shiftY = mode === "offset" ? dx / magnitude * brightWidth * offset : 0;
        const radius = brightWidth / 2;
        const darkRadius = mode === "original" ? 0 : darkWidth / 2;
        const minX = Math.min(x - radius, x + shiftX - darkRadius);
        const maxX = Math.max(x + dx + radius, x + dx + shiftX + darkRadius);
        const minY = Math.min(y - radius, y + shiftY - darkRadius);
        const maxY = Math.max(y + length + radius, y + length + shiftY + darkRadius);
        const columns = [0];
        const rows = [0];
        if (minX < 0) columns.push(width);
        if (maxX > width) columns.push(-width);
        if (minY < 0) rows.push(height);
        if (maxY > height) rows.push(-height);
        const variation = .7 + (Number(opacity) - .12) / (depth === "near" ? .46 : .28) * .3;
        const strength = contrast * variation * (depth === "near" ? 1 : .55);
        for (const column of columns) for (const row of rows) {
            const path = `M${x+column} ${y+row}l${dx.toFixed(2)} ${length.toFixed(2)}`;
            if (mode === "original") {
                strokes.push(`<path d="${path}" opacity="${Math.min(1,Number(opacity)*contrast)}" stroke-width="${brightWidth}" />`);
            } else {
                strokes.push(`<path d="${path}" transform="translate(${shiftX} ${shiftY})" stroke="#101C2C" opacity="${Math.min(1,.65*strength)}" stroke-width="${darkWidth}"/>`);
                strokes.push(`<path d="${path}" stroke="#E6F1FF" opacity="${Math.min(1,.85*strength)}" stroke-width="${brightWidth}"/>`);
            }
        }
    }
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}"><g fill="none" stroke="#dcecff" stroke-linecap="round">${strokes.join("")}</g></svg>`;
    const image = `url("data:image/svg+xml,${encodeURIComponent(svg)}")`;
    if (rainTiles.size >= 64) rainTiles.delete(rainTiles.keys().next().value);
    rainTiles.set(key,image);
    return image;
}

// Keep the warmest colors low in the sky and below the solar rise/set level.
const clearHorizonPalettes = [
  [-6, [9, 13, 26], [30, 27, 75], [49, 46, 129]],
  [-4, [30, 41, 59], [131, 56, 58], [207, 89, 49]],
  [-2, [35, 67, 117], [169, 77, 72], [249, 119, 62]],
  [-.83, [40, 100, 177], [102, 143, 191], [249, 157, 91]],
  [0, [34, 111, 212], [104, 170, 230], [235, 181, 133]],
  [2, [29, 111, 233], [79, 172, 254], [160, 202, 244]],
  [12, [29, 111, 233], [79, 172, 254], [142, 197, 252]]
];

function getClearHorizonGradient(elevation) {
  const index = clearHorizonPalettes.findIndex(([angle]) => elevation <= angle);
  const [low, ...from] = clearHorizonPalettes[index - 1];
  const [high, ...to] = clearHorizonPalettes[index];
  const fraction = (elevation - low) / (high - low);
  // Live Sky's text contrast calculation reads the hex stops.
  const stops = from.map((color, i) => "#" + color.map((channel, j) =>
    Math.round(channel + (to[i][j] - channel) * fraction).toString(16).padStart(2, "0")).join(""));
  return `linear-gradient(180deg, ${stops[0]} 0%, ${stops[1]} 50%, ${stops[2]} 100%)`;
}

function getSkyPalette(elevation, weather, revised) {
  const totalClouds = weather?.total ?? 0;
  const overcastFactor = Math.max(0, Math.min(1, (totalClouds - 50) / 45)); // 0 (clear) to 1 (full overcast)
  const isRaining = !!weatherState.condition(weather?.weatherCode).precipitation;

  let gradient = "";
  let label = "";
  let cloudHighFill = "#ffffff";
  let isDark = false;

  if (elevation > 12) {
    // Broad Daylight
    if (isRaining) {
      gradient = "linear-gradient(180deg, #374151 0%, #4b5563 50%, #6b7280 100%)";
      label = "Daylight · precipitation";
      cloudHighFill = "#cbd5e1";
      isDark = true;
    } else if (overcastFactor > 0.4) {
      // Overcast silver/slate sky
      gradient = "linear-gradient(180deg, #5c6b7a 0%, #8292a1 50%, #a4b3c2 100%)";
      label = "Daylight · overcast";
      cloudHighFill = "#e2e8f0";
      isDark = false;
    } else {
      // Clear azure / sky blue
      gradient = "linear-gradient(180deg, #1d6fe9 0%, #4facfe 50%, #8ec5fc 100%)";
      label = "Daylight · clear";
      cloudHighFill = "#ffffff";
      isDark = false;
    }
  } else if (elevation > 3) {
    // Golden Hour
    if (revised && overcastFactor > 0.5 && isRaining) {
      gradient = "linear-gradient(180deg, #495360 0%, #707b87 55%, #9da6ad 100%)";
      label = "Golden hour · overcast precipitation";
      cloudHighFill = "#b6bec6";
      isDark = true;
    } else if (overcastFactor > 0.5) {
      gradient = "linear-gradient(180deg, #334155 0%, #64748b 50%, #94a3b8 100%)";
      label = "Golden hour · overcast";
      cloudHighFill = "#cbd5e1";
      isDark = false;
    } else {
      gradient = getClearHorizonGradient(elevation);
      label = "Daylight · clear";
      isDark = false;
    }
  } else if (elevation > -4 || (elevation > -6 && overcastFactor <= 0.6)) {
    // Sunset / Sunrise / Civil Twilight
    if (overcastFactor > 0.6) {
      gradient = "linear-gradient(180deg, #1e293b 0%, #475569 50%, #64748b 100%)";
      label = "Twilight · overcast";
      cloudHighFill = "#94a3b8";
      isDark = true;
    } else {
      gradient = getClearHorizonGradient(elevation);
      label = elevation >= 0 ? "Daylight · clear" : "Twilight · warm";
      cloudHighFill = elevation >= 0 ? "#ffffff" : "#fed7aa";
      isDark = elevation < 0;
    }
  } else if (elevation > -12) {
    // Nautical Twilight / Dusk
    gradient = "linear-gradient(180deg, #090d1a 0%, #1e1b4b 50%, #312e81 100%)";
      label = "Dusk";
    cloudHighFill = "#4338ca";
    isDark = true;
  } else {
    // Full Night
    if (overcastFactor > 0.6) {
      gradient = "linear-gradient(180deg, #020617 0%, #0b1120 55%, #151f38 100%)";
      label = "Night · overcast";
    } else {
      gradient = "linear-gradient(180deg, #030712 0%, #0b1329 55%, #111d3d 100%)";
      label = "Night";
    }
    cloudHighFill = "#40506a";
    isDark = true;
  }

  // Shared illumination: altitude does not determine cloud darkness.
  const cloudMidFill=cloudHighFill;
  const cloudLowFill=cloudHighFill;

  // Coverage controls patch count/size; tier opacity remains independently tuned.
  const opacity=(cover,maximum)=>Number.isFinite(cover) && cover>0 ? maximum : 0;
  const highOpacity=opacity(weather?.high,0.75);
  const midOpacity=opacity(weather?.mid,0.85);
  const lowOpacity=opacity(weather?.low,0.95);

  return {
    gradient,
    label,
    cloudHighFill,
    cloudMidFill,
    cloudLowFill,
    highOpacity,
    midOpacity,
    lowOpacity,
    isDark
  };
}

// One-way horizontal drift for every cloud/type. Wrap only beyond the view;
// varied per-cloud speeds remain, without opposing or alternating directions.
function setCloudDrift(node,index,seed,originX,sceneWidth) {
    node.classList.add("sky-cloud-motion");
    const margin=400, travel=sceneWidth+2*margin;
    const duration=(35+(index*17+seed)%75)*travel/150;
    node.style.setProperty("--cloud-from-x",`${-originX-margin}px`);
    node.style.setProperty("--cloud-to-x",`${sceneWidth-originX+margin}px`);
    node.style.setProperty("--cloud-from-y","0px");
    node.style.setProperty("--cloud-to-y","0px");
    node.style.setProperty("--cloud-duration",`${duration}s`);
    // Start at the existing position instead of queuing every cloud offscreen.
    node.style.setProperty("--cloud-phase",`${-duration*(originX+margin)/travel}s`);
}

function renderSkyClouds(group,tier,cover,opacity,id,inPane){
  if(!group) return;
  const count=24;
  const widths={high:1400,mid:1200,low:1300};
  const layouts={high:{seed:5,step:7,offset:3},mid:{seed:13,step:11,offset:13},low:{seed:23,step:5,offset:7}};
  const layout=layouts[tier];
  if(!group.children.length){
    const ns="http://www.w3.org/2000/svg";
    for(let i=0;i<count;i++){
      const outer=document.createElementNS(ns,"g");
      const x=(i%8+0.5)*widths[tier]/8+((i*17+layout.seed*11)%23-11)*2;
      // Spread patches through the full scene instead of repeating three rows.
      // A fixed low-discrepancy sequence keeps each tier stable and distinct.
      const verticalPosition=(i*0.61803398875+layout.seed*0.137)%1;
      const y=inPane ? 340+verticalPosition*220 : 50+verticalPosition*800;
      outer.setAttribute("transform",`translate(${x} ${y})`);
      const patch=document.createElementNS(ns,"g");
      patch.classList.add("sky-cloud-patch");
      patch.style.opacity="0";
      patch.style.transform="scale(0)";
      const width=0.9+((i*11+layout.seed)%19)/50;
      if(tier==="high"){
        const tilt=-3+(i*5%7);
        patch.innerHTML=`<g fill="var(--cloud-high-fill)" transform="scale(${width} 1) rotate(${tilt})">
          <path d="M -120 12 Q -50 -17 30 -14 Q 80 -13 118 -23 Q 68 -1 4 4 Q -66 6 -120 12 Z" opacity=".5"/>
          <path d="M -92 25 Q -26 2 48 4 Q 91 6 125 -2 Q 71 20 5 17 Q -53 18 -92 25 Z" opacity=".24"/>
        </g>`;
      }else if(tier==="mid"){
        const thickness=.8+(i*5%7)/10;
        patch.innerHTML=`<g fill="var(--cloud-mid-fill)" transform="scale(${width} ${thickness})">
          <path d="M -116 2 Q -89 -22 -48 -16 Q -12 -28 26 -15 Q 70 -22 116 -1 Q 84 13 42 10 Q 0 22 -38 12 Q -84 20 -116 2 Z"/>
          <path d="M -82 17 Q -35 7 9 16 Q 43 11 83 21 Q 41 31 2 26 Q -45 31 -82 17 Z" opacity=".35"/>
        </g>`;
      }else{
        const height=.75+(i*3%7)/15;
        const tops=[
          "M -104 15 Q -110 -13 -79 -16 Q -74 -45 -41 -36 Q -23 -69 10 -43 Q 42 -52 55 -23 Q 89 -29 96 -1 Q 115 2 110 24",
          "M -104 15 Q -112 -7 -88 -13 Q -89 -37 -59 -33 Q -44 -63 -15 -43 Q 16 -58 35 -28 Q 66 -38 77 -13 Q 106 -17 110 24",
          "M -104 15 Q -106 -19 -73 -17 Q -57 -51 -29 -31 Q -6 -65 22 -39 Q 52 -41 60 -16 Q 91 -24 97 3 Q 113 7 110 24"
        ];
        const outline=`${tops[i%3]} Q 53 32 0 28 Q -63 33 -104 24 Z`;
        patch.innerHTML=`<g transform="scale(${width} ${height})">
          <path d="${outline}" fill="var(--cloud-low-fill)"/>
          <path d="${outline}" fill="url(#${id}-low-volume)"/>
        </g>`;
      }
      const motion=document.createElementNS(ns,"g");
      setCloudDrift(motion,i,layout.seed,x,widths[tier]);
      const baseline=document.createElementNS(ns,"g");
      baseline.classList.add("sky-shape-baseline");
      while(patch.firstChild) baseline.append(patch.firstChild);
      if (inPane) {
        baseline.setAttribute("transform","scale(.62)");
        for (const shape of baseline.querySelectorAll(`[fill="var(--cloud-${tier}-fill)"]`)) {
          shape.setAttribute("fill",`url(#${id}-${tier}-light)`);
        }
      }
      const revised=baseline.cloneNode(true);
      revised.setAttribute("class","sky-shape-revised");
      let seed=layout.seed*997+i*131;
      const random=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
      const outlines=new Map();
      const variation=inPane ? .34 : .7;
      for(const path of revised.querySelectorAll("path")) {
        const original=path.getAttribute("d");
        if(!outlines.has(original)) outlines.set(original,original.replace(/-?\d+(?:\.\d+)?/g,value=>(Number(value)*(1-variation/2+random()*variation)).toFixed(2)));
        path.setAttribute("d",outlines.get(original));
      }
      const breadth=tier === "high" ? .55+random()*1.5 : .6+random()*1.15;
      const depth=tier === "high" ? .3+random()*1.1 : .55+random()*1.05;
      const scale=inPane ? .62 : 1;
      revised.setAttribute("transform",`rotate(${-6+random()*12}) scale(${breadth*scale} ${depth*scale})`);
      revised.setAttribute("opacity",String(.72+random()*.28));
      motion.append(baseline,revised);patch.append(motion);
      outer.appendChild(patch);group.appendChild(outer);
    }
  }
  const amount=Number.isFinite(cover) ? Math.max(0,Math.min(100,cover))/100 : 0;
  // Patches spread as coverage rises, as well as becoming more numerous.
  // Low clouds are already broad, while high clouds have no continuous deck.
  const spread=1+amount*({high:1.2,mid:.55,low:.35}[tier]);
  group.setAttribute("opacity",opacity.toFixed(2));
  Array.from(group.children).forEach((outer,i)=>{
    const rank=(i*layout.step+layout.offset)%count;
    const growth=Math.max(0,Math.min(1,amount*count-rank));
    const patch=outer.firstElementChild;
    patch.style.opacity=String(growth);
    patch.style.transform=`scale(${growth ? (0.3+0.85*growth)*spread : 0})`;
  });
}


// Dense low/mid cloud becomes a continuous, softly textured sheet with
// elongated, tapered openings. It is a composition heuristic, not a claim
// that model coverage equals a measured percentage of this particular view.
function createCloudDeck(svg,tier,id,width) {
    if (tier === "high") return null; // High cloud keeps the accepted thin veils.
    const ns = "http://www.w3.org/2000/svg";
    const defs = svg.querySelector("defs");
    defs.insertAdjacentHTML("beforeend", `
        <filter id="${id}-${tier}-edge">
            <feTurbulence class="sky-desktop-deck-edge" type="fractalNoise" baseFrequency=".018 .045"
                numOctaves="2" seed="${tier === "low" ? 29 : 53}" result="edgeNoise"/>
            <feDisplacementMap class="sky-desktop-deck-edge" in="SourceGraphic" in2="edgeNoise"
                scale="22" xChannelSelector="R" yChannelSelector="G"/>
            <feGaussianBlur stdDeviation="9 3.5"/>
        </filter>
        <filter id="${id}-${tier}-texture" x="0" y="0" width="100%" height="100%">
            <feTurbulence type="fractalNoise" baseFrequency=".004 .007" numOctaves="2" seed="${tier === "low" ? 37 : 71}"/>
            <feColorMatrix type="saturate" values="0"/>
        </filter>
        <filter id="${id}-${tier}-rain-texture" x="0" y="0" width="100%" height="100%">
            <feTurbulence type="fractalNoise" baseFrequency=".002 .012" numOctaves="3" seed="${tier === "low" ? 37 : 71}"/>
            <feColorMatrix type="saturate" values="0"/>
        </filter>
        <mask id="${id}-${tier}-deck-mask" maskUnits="userSpaceOnUse" x="-300" y="-300" width="${width+600}" height="1500" style="mask-type:luminance">
            <rect x="-300" y="-300" width="${width+600}" height="1500" fill="white"/>
            <g class="sky-deck-openings" fill="black" filter="url(#${id}-${tier}-edge)"></g>
        </mask>`);
    const openings = defs.querySelector(".sky-deck-openings");
    const seed = tier === "low" ? 17 : 43;
    for (let i=0;i<18;i++) {
        const outer = document.createElementNS(ns,"g"), hole = document.createElementNS(ns,"path");
        const length = 320 + (i*37+seed)%220;
        const thickness = 28 + (i*19+seed)%42;
        const sections = Array.from({length:11}, (_, j) => {
            const fraction = j/10;
            const x = (fraction-.5)*length;
            const center = 14*Math.sin(fraction*6 + i) + .08*x*Math.sin(i+seed);
            const taper = Math.sin(Math.PI*fraction)*thickness;
            return {
                top: [x, center-taper*(.3+((i*17+j*31+seed)%23)/34)],
                bottom: [x, center+taper*(.3+((i*19+j*23+seed)%29)/40)]
            };
        });
        const points = [...sections.map(section => section.top), ...sections.reverse().slice(1,-1).map(section => section.bottom)];
        const midpoint = (a,b) => `${((a[0]+b[0])/2).toFixed(1)} ${((a[1]+b[1])/2).toFixed(1)}`;
        hole.setAttribute("d", `M${midpoint(points.at(-1),points[0])}` + points.map(([x,y],j) =>
            `Q${x.toFixed(1)} ${y.toFixed(1)} ${midpoint(points[j],points[(j+1)%points.length])}`).join("") + "Z");
        hole.classList.add("sky-deck-hole");
        const x=-100+((i*.754877666+seed*.137)%1)*(width+200);
        outer.setAttribute("transform",`translate(${x} ${-80+((i*.569840296+seed*.193)%1)*1060})`);
        const motion=document.createElementNS(ns,"g");
        setCloudDrift(motion,i,seed,x,width);
        motion.append(hole);outer.append(motion);openings.append(outer);
    }
    const deck = document.createElementNS(ns,"g");
    deck.classList.add("sky-cloud-deck");deck.style.opacity="0";
    deck.setAttribute("mask",`url(#${id}-${tier}-deck-mask)`);
    deck.innerHTML=`<rect x="-300" y="-300" width="${width+600}" height="1500" fill="var(--cloud-${tier}-fill)"/>
        <rect x="-300" y="-300" width="${width+600}" height="1500" filter="url(#${id}-${tier}-texture)" opacity=".22" style="mix-blend-mode:multiply"/>`;
    svg.querySelector(".preview-sky-drift").prepend(deck);
    return {deck,openings,texture:deck.lastElementChild};
}

// Phone clouds are painted once into image tiles. Only the HTML image layers
// move, avoiding per-frame SVG blur/mask work and desktop-scene cropping.
function cloudTile(svg,fill,mode) {
    const tile=svg.cloneNode(true), {width,height}=svg.viewBox.baseVal;
    tile.setAttribute("xmlns","http://www.w3.org/2000/svg");
    tile.setAttribute("width",width);tile.setAttribute("height",height);
    tile.setAttribute("preserveAspectRatio","xMidYMid meet");
    tile.removeAttribute("class");
    tile.querySelectorAll(mode === "revised" ? ".sky-shape-baseline" : ".sky-shape-revised,.sky-cloud-deck").forEach(node=>node.remove());
    tile.querySelectorAll(".sky-desktop-deck-edge").forEach(node=>node.remove());
    tile.querySelectorAll(".sky-cloud-motion").forEach(node=>node.removeAttribute("style"));
    for (const node of tile.querySelectorAll(".sky-cloud-patch,.sky-deck-hole,.sky-cloud-deck")) {
        if (node.style.opacity) node.setAttribute("opacity",node.style.opacity);
        if (node.style.transform) node.setAttribute("transform",node.style.transform);
        node.removeAttribute("style");
    }
    // Wrap edge-crossing clouds/openings, so repeated tiles do not cut shapes.
    for (const original of [tile.querySelector(".preview-sky-tier"),tile.querySelector(".sky-deck-openings")]) {
        if (!original) continue;
        for (const x of [-width,0,width]) for (const y of [-height,0,height]) {
            if (!x && !y) continue;
            const copy=original.cloneNode(true);
            copy.setAttribute("transform",`translate(${x} ${y})`);
            original.parentNode.append(copy);
        }
    }
    const xml=new XMLSerializer().serializeToString(tile).replace(/var\(--cloud-(?:high|mid|low)-fill\)/g,fill);
    return `url("data:image/svg+xml,${encodeURIComponent(xml)}")`;
}

    window.createSkyBackground = function ({
        creditLabel = "Illustrative sky · Weather data:",
        mount = null,
        creditMount = document.body,
        maxAnimationSpeed = mount === null ? 1 : 2,
        independentCloudDrift = mount !== null,
        decorativeStars = true
    } = {}) {
        const inPane = mount !== null;
        const cloudDriftRates = independentCloudDrift ? {high:.4,mid:1,low:2.4} : null;
        const viewBoxHeight = inPane ? 300 : 900;
        const viewBoxTop = (900-viewBoxHeight)/2;
        const id = `preview-sky-${++nextInstance}`;
        const root = document.createElement("div");
        root.className = "preview-sky";
        root.dataset.motion = "on";
        root.dataset.rendering = "revised";
        root.setAttribute("aria-hidden", "true");
        root.innerHTML = `
            ${decorativeStars ? `<svg class="preview-sky-stars" viewBox="0 0 1400 900" preserveAspectRatio="xMidYMid slice" hidden>
                ${Array.from({length: 48}, (_, i) => `<circle cx="${(i * 317 + 73) % 1400}" cy="${(i * 173 + 29) % 900}" r="${i % 3 === 0 ? 1.5 : 1}" fill="white" opacity=".6"/>`).join("")}
            </svg>` : ""}
            ${["high", "mid", "low"].map((tier, index) => `
                <svg class="preview-sky-clouds" data-tier="${tier}" viewBox="0 ${viewBoxTop} ${[1400,1200,1300][index]} ${viewBoxHeight}" preserveAspectRatio="xMidYMid slice" fill="none">
                    <defs>
                        <filter id="${id}-${tier}-blur" x="-20%" y="-100%" width="140%" height="300%">
                            ${inPane ? `<feTurbulence type="fractalNoise" baseFrequency=".025 .055" numOctaves="3" seed="${19+index*11}" result="noise"/>
                            <feDisplacementMap in="SourceGraphic" in2="noise" scale="${[14,17,20][index]}" xChannelSelector="R" yChannelSelector="G"/>` : ""}
                            <feGaussianBlur stdDeviation="${(inPane ? [3.5,2.4,1.8] : [8,7,5])[index]}"/>
                        </filter>
                        ${inPane ? `<linearGradient id="${id}-${tier}-light" x1="0%" y1="0%" x2="15%" y2="100%">
                            <stop offset="0%" stop-color="var(--cloud-${tier}-fill)"/>
                            <stop offset="54%" stop-color="var(--cloud-${tier}-fill)" stop-opacity=".93"/>
                            <stop offset="100%" stop-color="var(--cloud-${tier}-fill)" stop-opacity=".45"/>
                        </linearGradient>` : ""}
                        ${tier === "low" ? `<linearGradient id="${id}-low-volume" x1="0%" y1="0%" x2="0%" y2="100%">
                            <stop offset="0%" stop-color="#172b4d" stop-opacity="0"/>
                            <stop offset="45%" stop-color="#172b4d" stop-opacity="0"/>
                            <stop offset="100%" stop-color="#172b4d" stop-opacity=".12"/>
                        </linearGradient>` : ""}
                    </defs>
                    <g class="preview-sky-drift">
                        <g class="preview-sky-tier" filter="url(#${id}-${tier}-blur)"></g>
                    </g>
                </svg>`).join("")}
            <div class="preview-sky-rain" hidden>
                <div class="preview-rain-orientation">
                <div class="preview-rain-field"></div>
                <div class="preview-rain-field"></div>
                </div>
            </div>
            <div class="preview-sky-snow" hidden></div>`;
        const groups = Object.fromEntries(["high", "mid", "low"].map(tier =>
            [tier, root.querySelector(`[data-tier="${tier}"] .preview-sky-tier`)]));
        const decks = Object.fromEntries(["mid","low"].map((tier,index)=>[tier,
            createCloudDeck(root.querySelector(`[data-tier="${tier}"]`),tier,id,[1200,1300][index])]));
        const stars = root.querySelector(".preview-sky-stars");
        const rain = root.querySelector(".preview-sky-rain");
        const rainOrientation = root.querySelector(".preview-rain-orientation");
        let rainFrame = 0, rainVector = null, rainTarget = null, rainStart = null, rainStarted = 0;
        function sizeRainField() {
            const diagonal = Math.ceil(Math.hypot(root.clientWidth, root.clientHeight));
            rainOrientation.style.width = diagonal + "px";
            rainOrientation.style.height = diagonal + "px";
        }
        function drawRainVector(vector) {
            const angle = Math.atan2(vector.x, vector.y);
            rainOrientation.style.transform = `translate(-50%,-50%) rotate(${-angle}rad)`;
            const rate = Math.hypot(vector.x, vector.y) / vector.y;
            for (const animation of rain.getAnimations({subtree:true})) {
                if (animation instanceof CSSAnimation && animation.animationName === "previewSkyRainFall")
                    animation.updatePlaybackRate(rate);
            }
        }
        function animateRain(now) {
            const fraction = Math.min(1, (now - rainStarted) / 2000);
            const blend = fraction * fraction * (3 - 2 * fraction);
            rainVector = {
                x:rainStart.x + (rainTarget.x - rainStart.x) * blend,
                y:rainStart.y + (rainTarget.y - rainStart.y) * blend
            };
            drawRainVector(rainVector);
            rainFrame = fraction < 1 ? requestAnimationFrame(animateRain) : 0;
        }
        function updateRainWind(weather, diagnostic, intensity, options) {
            const speed = diagnostic?.enabled ? diagnostic.windSpeed : weather?.windSpeed;
            const direction = diagnostic?.enabled ? diagnostic.windDirection : weather?.windDirection;
            const valid = Number.isFinite(speed) && speed >= 0 &&
                (speed === 0 || (Number.isFinite(direction) && direction >= 0 && direction <= 360));
            rain.dataset.wind = valid ? "on" : "off";
            if (!valid) {
                cancelAnimationFrame(rainFrame);
                rainFrame = 0;
                rainVector = rainTarget = null;
                rainOrientation.style.transform = "translate(-50%,-50%)";
                for (const animation of rain.getAnimations({subtree:true}))
                    if (animation instanceof CSSAnimation) animation.updatePlaybackRate(1);
                return false;
            }
            const gaze = diagnostic?.enabled ? diagnostic.viewAzimuth : (options.rainViewAzimuth ?? 180);
            const influence = (diagnostic?.enabled ? diagnostic.windInfluence : .5) *
                (intensity === "drizzle" ? .6 : 1);
            const cap = diagnostic?.enabled ? diagnostic.maxInclination : 70;
            const fall = {drizzle:1.5,light:4,moderate:5.5,heavy:7}[intensity];
            const crosswind = speed === 0 ? 0 : speed / 3.6 * Math.sin((direction + 180 - gaze) * Math.PI / 180);
            const limit = fall * Math.tan(cap * Math.PI / 180);
            const target = {x:Math.max(-limit,Math.min(limit,crosswind * influence)),y:fall};
            rain.dataset.projectedWind = crosswind.toFixed(2);
            rain.dataset.inclination = (Math.atan2(target.x,target.y)*180/Math.PI).toFixed(1);
            if (rainTarget?.x === target.x && rainTarget?.y === target.y) return true;
            cancelAnimationFrame(rainFrame);
            rainTarget = target;
            if (!rainVector || root.dataset.motion === "off") {
                rainVector = target;
                drawRainVector(target);
                rainFrame = 0;
            } else {
                rainStart = {...rainVector};
                rainStarted = performance.now();
                rainFrame = requestAnimationFrame(animateRain);
            }
            return true;
        }
        const snow = root.querySelector(".preview-sky-snow");
        // Large, independently seeded fields avoid the former small repeating
        // dot grid. Build once; intensity selects a denser prefix of each field.
        for (const [depth, width, height] of [[0,521,587],[1,613,541],[2,487,647]]) {
            const field = document.createElement("span");
            field.className = "preview-snow-field";
            let seed = 731 + depth * 193;
            const random = () => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 4294967296; };
            const flakes = Array.from({length:85}, () => {
                const x = 3 + random() * (width - 6), y = 3 + random() * (height - 6);
                const radius = .5 + random() * (depth === 2 ? 1.6 : 1.1);
                return `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${radius.toFixed(2)}" opacity="${(.3 + random() * .65).toFixed(2)}"/>`;
            });
            for (const [level, count] of [["light",18],["moderate",40],["heavy",85]]) {
                const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" fill="white">${flakes.slice(0,count).join("")}</svg>`;
                field.style.setProperty(`--snow-${level}`, `url("data:image/svg+xml,${encodeURIComponent(svg)}")`);
            }
            field.style.backgroundSize = `${width}px ${height}px`;
            field.style.setProperty("--snow-fall-distance", `${height}px`);
            field.style.setProperty("--snow-fall-duration", `${[19,14,10][depth]}s`);
            field.style.setProperty("--snow-phase", `${[-7,-5,-2][depth]}s`);
            field.style.setProperty("--snow-sway-duration", `${[11,8,13][depth]}s`);
            snow.append(field);
        }
        const credits = document.createElement(creditMount === document.body ? "footer" : "span");
        credits.className = "preview-sky-credits";
        credits.textContent = creditLabel + " ";
        credits.insertAdjacentHTML("beforeend", `<a href="https://open-meteo.com/" target="_blank" rel="noopener">Open-Meteo</a>
            (<a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noopener">CC BY 4.0</a>)`);
        (mount ?? document.body).prepend(root);
        creditMount.append(credits);
        let destroyed = false, inputs = null, lastUpdate = null, animationSpeed = 1;
        const mobileClouds=document.createElement("div");
        mobileClouds.className="sky-mobile-clouds";
        const mobileLayers=["high","mid","low"].map(tier=>{
            const layer=document.createElement("div");layer.className="sky-mobile-layer";
            layer.dataset.tier=tier;
            mobileClouds.append(layer);return {tier,layer};
        });
        root.insertBefore(mobileClouds,rain);
        let mobileKey="";
        function refreshPhoneClouds() {
            if (destroyed) return;
            const width=root.clientWidth || (inPane ? 0 : document.documentElement.clientWidth);
            if (!width) return;
            const phone=width<=600 || (width<=1100 && window.matchMedia("(pointer: coarse)").matches);
            root.dataset.skyLayout=phone ? "phone" : "wide";
            if (!phone || !inputs) return;
            mobileClouds.hidden=!inputs.hasWeather || ![inputs.low,inputs.mid,inputs.high].some(value=>Number.isFinite(value) && value>0);
            if (mobileClouds.hidden) return;
            const fill=root.style.getPropertyValue("--cloud-high-fill");
            const key=JSON.stringify([width,inputs.total,inputs.low,inputs.mid,inputs.high,inputs.rendering,inputs.precipitation,fill]);
            if (key===mobileKey) return;
            mobileKey=key;
            const tileWidth=Math.round(width*1.4);
            root.style.setProperty("--mobile-tile-width",`${tileWidth}px`);
            root.style.setProperty("--mobile-cloud-duration",`${tileWidth/1.5}s`);
            for (const {tier,layer} of mobileLayers) {
                const svg=root.querySelector(`svg.preview-sky-clouds[data-tier="${tier}"]`);
                layer.style.backgroundImage=cloudTile(svg,fill,inputs.rendering);
                const {width,height}=svg.viewBox.baseVal;
                layer.style.backgroundSize=`${tileWidth}px ${tileWidth*height/width}px`;
            }
        }
        const sizeObserver=new ResizeObserver(()=>{refreshPhoneClouds();sizeRainField();applyAnimationSpeed();});
        sizeObserver.observe(root);
        function applyAnimationSpeed() {
            for (const animation of root.getAnimations({subtree:true})) {
                // Keep weather transitions at five seconds regardless of drift speed.
                if (animation instanceof CSSAnimation &&
                    ["individualCloudDrift","mobileCloudDrift"].includes(animation.animationName)) {
                    const tier=animation.effect?.target?.closest("[data-tier]")?.dataset.tier;
                    const driftRate=cloudDriftRates?.[tier] ?? 1;
                    animation.updatePlaybackRate(animationSpeed*driftRate);
                }
            }
        }

        return {
            root,
            credits,
            getInputs: () => inputs && Object.freeze({...inputs,motionEnabled:root.dataset.motion === "on"}),
            getTwilightBacking() {
                const revised = root.dataset.rendering === "revised";
                return {
                    dusk:getSkyPalette(-6,inputs,revised).gradient,
                    night:getSkyPalette(-18,inputs,revised).gradient
                };
            },
            update(beach, weather, options = {}) {
                if (destroyed) return;
                lastUpdate = {beach,weather,options};
                // First appearance and a newly selected beach commit immediately.
                // A separate wrapper moves each tier without replacing patch nodes.
                const locationKey = JSON.stringify([beach.id, beach.latitude, beach.longitude]);
                const immediate = !weather || !root.hasAttribute("data-clouds-ready") || root.dataset.locationKey !== locationKey;
                if (immediate) {
                    root.removeAttribute("data-clouds-ready");
                    void root.offsetWidth;
                }
                const time = parseCelestialTime(options.time || weather?.currentTime);
                const position = calculateSolarPosition(time, beach.latitude, beach.longitude, options.utcOffsetSeconds ?? getPortugalUtcOffsetSeconds(time));
                const cover = value => Number.isFinite(value) ? Math.max(0, Math.min(100, value)) : null;
                const normalized = {
                    total: cover(weather?.cloudCover), low: cover(weather?.cloudCoverLow),
                    mid: cover(weather?.cloudCoverMid), high: cover(weather?.cloudCoverHigh), weatherCode: weather?.weatherCode
                };
                const diagnostic = options.rainDiagnostics;
                const scenes = {
                    bright: [30,100], dark: [2,100], broken: [30,55],
                    clear: [40,0], twilight: [-4,30], night: [-18,0], overcastNight: [-18,100]
                };
                const scene = diagnostic?.enabled ? scenes[diagnostic.sky] : null;
                if (scene) Object.assign(normalized, {total:scene[1],low:scene[1],mid:scene[1],high:scene[1]});
                const elevation = scene?.[0] ?? position?.altitude ?? -12;
                const codes = {none:0,drizzle:51,light:61,moderate:63,heavy:65};
                const condition = weatherState.condition(diagnostic?.enabled ? codes[diagnostic.precipitation] : normalized.weatherCode);
                const raining = condition.precipitation === "rain";
                const palette = getSkyPalette(options.atmosphere === false ? -18 : elevation, normalized,root.dataset.rendering === "revised");
                root.style.setProperty("--sky-gradient", palette.gradient);
                for (const tier of ["high", "mid", "low"]) {
                    root.style.setProperty(`--cloud-${tier}-fill`, palette.cloudHighFill);
                    const cover = normalized[tier] ?? 0;
                    const deckStart = raining ? 40 : 60;
                    const progress = Math.max(0,Math.min(1,(cover-deckStart)/(90-deckStart)));
                    const blend = root.dataset.rendering === "revised" && decks[tier] ? progress*progress*(3-2*progress) : 0;
                    renderSkyClouds(groups[tier], tier, normalized[tier], palette[`${tier}Opacity`]*(1-.95*blend), id, inPane);
                    if (decks[tier]) {
                        decks[tier].deck.style.opacity=String(blend*.96);
                        decks[tier].texture.setAttribute("filter",`url(#${id}-${tier}-${raining ? "rain-texture" : "texture"})`);
                        const gap = 1.25*Math.sqrt(1-cover/100);
                        const shallow = Math.min(.95, .38 + (100-cover)*.014);
                        decks[tier].openings.querySelectorAll(".sky-deck-hole").forEach((hole, index) => {
                            // A few narrow gaps reveal the sky. The rest thin the cloud sheet.
                            const deep = index%5 === 0;
                            hole.style.opacity = String(deep ? 1 : shallow);
                            const width = gap*(raining ? 1.15 : 1);
                            const height = gap*(raining ? .65 : 1)*(deep ? .55 : 1);
                            hole.style.transform = `scale(${width},${height})`;
                        });
                    }
                }
                stars?.toggleAttribute("hidden", !(elevation < -4 && normalized.total !== null && normalized.total < 85));
                inputs = Object.freeze({...normalized,hasWeather:!!weather,solarElevation:elevation,solarAzimuth:position?.azimuth,
                    palette:palette.label,rendering:root.dataset.rendering,condition:condition.label,precipitation:condition.precipitation,
                    intensity:condition.intensity ?? null});
                rain.hidden = !raining;
                snow.hidden = condition.precipitation !== "snow";
                rain.dataset.intensity = snow.dataset.intensity = condition.intensity || "light";
                rain.dataset.drizzle = String(!!condition.drizzle);
                rain.dataset.mode = options.rainMode ?? "original";
                if (!rain.hidden) {
                    const intensity = condition.drizzle ? "drizzle" : rain.dataset.intensity;
                    const vertical = updateRainWind(weather, diagnostic, intensity, options);
                    const rainSettings = {...options, rainVertical:vertical, rainOffset:diagnostic?.enabled ? diagnostic.offset : options.rainOffset};
                    rain.style.setProperty("--rain-far",rainTile(intensity,"far",rainSettings));
                    rain.style.setProperty("--rain-near",rainTile(intensity,"near",rainSettings));
                }
                root.dataset.beachId = beach.id;
                root.dataset.locationKey = locationKey;
                root.dataset.solarElevation = String(elevation);
                if (immediate && weather) {
                    void root.offsetWidth;
                    root.setAttribute("data-clouds-ready", "");
                }
                refreshPhoneClouds();
                applyAnimationSpeed();
            },
            setAnimationSpeed(value) {
                if (destroyed || !Number.isFinite(value)) return;
                animationSpeed = Math.max(0,Math.min(maxAnimationSpeed,value));
                applyAnimationSpeed();
            },
            setRendering(value) {
                if (destroyed || !["revised","baseline"].includes(value) || value === root.dataset.rendering) return;
                root.dataset.rendering=value;
                root.removeAttribute("data-clouds-ready");
                if (lastUpdate) this.update(lastUpdate.beach,lastUpdate.weather,lastUpdate.options);
            },
            setMotionEnabled(enabled) {
                if (destroyed) return;
                root.dataset.motion = enabled ? "on" : "off";
            },
            setEnabled(enabled) {
                if (destroyed) return;
                root.hidden = !enabled;
                document.body.dataset.skyPreview = enabled ? "enabled" : "disabled";
                applyAnimationSpeed();
            },
            destroy() {
                destroyed = true;
                cancelAnimationFrame(rainFrame);
                sizeObserver.disconnect();
                root.remove();
                credits.remove();
                delete document.body.dataset.skyPreview;
            }
        };
    };
})();
