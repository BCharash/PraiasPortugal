/* Original offline sprite renderer. Atlas is generated from 3-D density + light
   transport, not photography. All solar and cloud settings are synthetic. */
(function(root){
"use strict";
const clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,x)),mix=(a,b,t)=>a+(b-a)*t;
const smooth=(a,b,x)=>{const t=clamp((x-a)/(b-a));return t*t*(3-2*t)};
const rng=(n)=>{let x=Math.imul(n+13,0x45d9f3b);x=Math.imul(x^(x>>>16),0x45d9f3b);return ((x^(x>>>16))>>>0)/4294967295};
const types={cumulus:7,bank:4,cirrus:4,...(root.CloudFamilies?.counts||{})};
function scene(settings){
 const items=[],seed=settings.seed|0,merging=clamp(settings.merge/100);
 const config=[
  {kind:"cirrus",c:settings.high,count:13,w:.23,y:.13,ys:.51,opacity:.66,dist:45,layer:0},
  {kind:"bank",c:settings.mid,count:16,w:.24,y:.13,ys:.65,opacity:.9,dist:25,layer:1},
  {kind:"cumulus",c:settings.low,count:23,w:.19,y:.12,ys:.70,opacity:1,dist:9,layer:2},
  {kind:"bank",c:settings.west,count:12,w:.28,y:.78,ys:.19,opacity:.98,dist:100,layer:3},
 ];
 for(const cfg of config){const c=clamp(cfg.c/100);if(c===0)continue;
  for(let i=0;i<cfg.count;i++){
   const k=seed*131+cfg.layer*527+i*47;
   const activation=(i+.3)/cfg.count,active=smooth(activation-.12,activation+.12,c);
   if(active<.005)continue;
   // Stable stratified positions in 3 rows. No lattice: positions strongly jittered.
   const row=i%3;
   // Low discrepancy order spreads the first few active clouds over the whole view.
   // Fixed scene seed only changes placement on explicit New cloud shapes.
   let x=((i*.61803398875+rng(seed*117+cfg.layer*83+21))%1);
   x=clamp(.06+.88*x+.075*(rng(k+12)-.5),.03,.97);
   let y=cfg.y+cfg.ys*(settings.families?(.07+.90*rng(k+3)):(row*.33+.31*rng(k+3)));
   if(cfg.layer===3){x=.60+.49*x;y=.955+.038*(rng(k+3)-.5);}
   const group= x<.33?.24:x<.66?.52:.81;
   const pull=cfg.layer===3?0:merging*.28;
   x=mix(x,group,pull);y=mix(y,cfg.y+cfg.ys*.57,pull*.45);
   const areaScale=(.64+.96*c)*(1+.22*merging)*( .75+.54*rng(k+5));
   let width=cfg.w*areaScale*(.56+.44*Math.sqrt(active))*(cfg.layer===3?(.84+.25*c):1);
   const kind=settings.families&&root.CloudFamilies?root.CloudFamilies.select(settings.families[cfg.layer],cfg.layer===0?(rng(seed*117+83)+i*.61803398875)%1:rng(k+16)):cfg.kind;
   const name=kind+"-"+Math.min(types[kind]-1,Math.floor(rng(k+6)*types[kind]));
   if(settings.families&&cfg.layer!==3){
    const sheet=["stratus","altostratus","cirrostratus","nimbostratus"].includes(kind);
    // Sheets overlap as broad irregular decks rather than repeated small bars.
    if(sheet)width*=1.24+.54*c+.20*rng(k+22);
    else if(kind==="cumulonimbus"||kind==="congestus")y=Math.min(y,.73);
   }
   // Suppress illustrative bank objects overlapping the desired sunset opening.
   // Shared B/C geometry; not a measured gap or precisely carved cloud boundary.
   let gapFade=1;
   if(cfg.layer===3&&settings.westGap>0){
    const center=55+x*250,half=width*125,dist=Math.abs(center-(settings.sunsetAz??242));
    gapFade=smooth(settings.westGap*.5+half*.45,settings.westGap*.5+half+.8,dist);
   }
   if(gapFade<.005)continue;
   items.push({name,kind,expanded:!!settings.families,x,y,width,opacity:cfg.opacity*smooth(0,.35,active)*gapFade,depth:cfg.dist*(.75+.7*rng(k+7)),flip:rng(k+8)<.5,layer:cfg.layer,rank:i,aspect:.86+.28*rng(k+9)});
  }
 }
 // Far-to-near sorted. Clouds remain anchored between slider changes.
 return items.sort((a,b)=>b.depth-a.depth);
}
function solarWeights(azimuth,altitude,relativeAz,flip=false){
 const h=clamp(altitude,-90,90)*Math.PI/180,rel=(azimuth-relativeAz)*Math.PI/180;
 const vx=Math.sin(rel)*(flip?-1:1)*Math.cos(h),vz=Math.cos(rel)*Math.cos(h);
 // [left,right,front(observer),back,top]. Sun toward viewing azimuth is behind cloud.
 const w=[Math.max(0,-vx),Math.max(0,vx),Math.max(0,-vz),Math.max(0,vz),Math.max(0,Math.sin(h)),Math.max(0,-Math.sin(h))];
 const s=w.reduce((a,b)=>a+b,0)||1;return w.map(v=>v/s);
}
function lighting(altitude,kind,depth){
 const day=smooth(-9,12,altitude),gold=smooth(-10,-2,altitude)*(1-smooth(5,22,altitude));
 // High clouds receive approximate late illumination longer. This is purely aesthetic.
 const active=smooth(kind==="cirrus"?-9:kind==="bank"?-5:-4,kind==="cirrus"?-2:1,altitude);
 const ambient=[mix(24,128,day)+10*gold,mix(33,147,day),mix(56,171,day)];
 const direct=[mix(70,255,day)+90*gold,mix(77,252,day)+23*gold,mix(102,245,day)-48*gold];
 const haze=smooth(18,150,depth)*.52;
 return {ambient,direct,active,haze,aerial:[mix(32,190,day)+32*gold,mix(43,208,day)+8*gold,mix(71,225,day)-12*gold]};
}
const linearChannel = value => value<=.04045 ? value/12.92 : ((value+.055)/1.055)**2.4;
let cloudDisplay;
function diffuseDisplay(physical,light) {
    // Relative boundary flux to linear display RGB. The atlas supplies a
    // bounded gray response, with neither optical depth nor slab geometry.
    const fluxColor = ([x,y,z]) => [3.2406*x-1.5372*y-.4986*z,
        -.9689*x+1.8758*y+.0415*z,.0557*x-.204*y+1.057*z].map(value=>Math.max(0,value)*9/Math.PI);
    cloudDisplay ??= Uint8ClampedArray.from({length:4097},(_,i) => {
        const linear=i/4096;
        const mapped=linear/(1+.35*linear);
        return 255*(mapped<=.0031308 ? 12.92*mapped : 1.055*mapped**(1/2.4)-.055);
    });
    return {
        upper:fluxColor(physical.diffuse.upper),lower:fluxColor(physical.diffuse.lower),
        direct:light.direct.map(value=>linearChannel(value/255)*light.strength),
        foreground:light.aerial.map((value,i)=>linearChannel(clamp(value/255))*(1-physical.observer[i]))
    };
}
function shadePixels(entry,altitude,azimuth,relativeAz,depth,flip,fixed,options=null){
 const {width:w,height:h,maps,kind}=entry,N=w*h,out=new Uint8ClampedArray(N*4);
 const weights=fixed?[.23,.04,.32,.03,.38]:solarWeights(azimuth,Math.max(0,altitude),relativeAz,flip);
 const l=lighting(altitude,kind,depth);
 const enhanced=options?.enhanced&&!fixed&&root.SunsetAppearance;
 const height=options?.height??(kind==="cirrus"?8.5:kind==="bank"?3.5:1.2);
 const light=enhanced?root.SunsetAppearance.cloudLight(altitude,azimuth,relativeAz,depth,height,options.haze,options.incoming):null;
 const physical=options?.physicalLight;
 if(light&&physical){
  const maximum=Math.max(...physical.sunlight);
  light.q.local=physical.local;
  light.strength=physical.diskVisible*Math.sqrt(maximum);
  light.direct=physical.sunlight.map(channel=>maximum>0?255*Math.sqrt(channel/maximum):0);
 }
 const transport=light&&physical?.diffuse ? diffuseDisplay(physical,light) : null;
 // For low solar angles, the sixth precomputed underside map contributes to lighting.
 const advancedWeights=light?solarWeights(azimuth,light.q.local,relativeAz,flip):null;
 for(let i=0;i<N;i++){
  const p=i*4,alpha=maps[0][p];if(alpha===0)continue;
  const lights=[maps[0][p+1],maps[0][p+2],maps[1][p],maps[1][p+1],maps[1][p+2],maps[2][p+1]];
  let dir=0;for(let j=0;j<5;j++)dir+=weights[j]*lights[j]/255;
  const diffuse=maps[2][p]/255;
  if(light){
   let directional=0;for(let j=0;j<6;j++)directional+=advancedWeights[j]*lights[j]/255;
   const edge=1-alpha/255,lowSun=1-smooth(5,22,light.q.local);
   // Increase underside contribution as rays become tangential to a cloud.
   // Small extra bottom weighting represents illumination of exposed undersides,
   // not light that passes through Earth.
   directional=mix(directional,lights[5]/255,lowSun*.29);
   const diffusePow=options.layer===0?.44:options.layer===1?.59:.72;
   const normalResponse=clamp(.05+Math.pow(directional,diffusePow)*.98+edge*lowSun*.26);
   const scatter=normalResponse*light.strength;
   const ambientStrength=.53+diffuse*.84;
   if(transport){
    const topWeight=mix(.25,.65,diffuse);
    const directResponse=kind==="cirrocumulus"?mix(normalResponse,1,.48):normalResponse;
    const response=kind==="nimbostratus"?.56:kind==="cumulonimbus"?.78:1;
    for(let j=0;j<3;j++){
     const incoming=transport.direct[j]*directResponse+
         mix(transport.lower[j],transport.upper[j],topWeight)*ambientStrength;
     const outgoing=transport.foreground[j]+physical.observer[j]*incoming*response;
     out[p+j]=cloudDisplay[Math.round(clamp(outgoing)*4096)];
    }
    out[p+3]=alpha;
    continue;
   }
   for(let j=0;j<3;j++){
    const dim=kind==="nimbostratus"?.56:kind==="cumulonimbus"?.78:1;
    const lit=mix(light.ambient[j]*ambientStrength,light.direct[j],scatter)*dim;
    const edgeLight=physical ? .48*light.strength : .48;
    const colored=kind==="cirrocumulus"?mix(lit,light.direct[j],edgeLight):lit;
    out[p+j]=mix(colored,light.aerial[j],physical?1-physical.observer[j]:light.haze);
   }
   out[p+3]=alpha;continue;
  }
  // Nonlinear remap preserves cloud white, soft internal details, and dark underside.
  const scatter=clamp(.15+dir*.94)*l.active,amb=clamp(.45+diffuse*.88);
  for(let j=0;j<3;j++){const lit=mix(l.ambient[j]*amb,l.direct[j],scatter);out[p+j]=mix(kind==="cirrocumulus"?mix(lit,l.direct[j],.48):lit,l.aerial[j],l.haze);}
  out[p+3]=alpha;
 }
 return out;
}
function makeRenderer(atlas,createCanvas){
 const cache=new Map(), lightCache=new Map();
 function sprite(item,sun,fixed,options){
  const entry=atlas.get(item.name);
  // Quantize lighting only, not cloud shape or position; cache bounded.
  const enhanced=options?.enhanced&&!fixed,step=enhanced&&sun.altitude<12&&sun.altitude>-14?.25:3;
  const alt=Math.round(sun.altitude/step)*step,az=Math.round(sun.azimuth/(enhanced?3:10))*(enhanced?3:10);
  const rel=Math.round((55+item.x*250)/(options.motion?15:enhanced?5:20))*(options.motion?15:enhanced?5:20),depth=Math.round(item.depth/(options.motion?15:enhanced?5:15))*(options.motion?15:enhanced?5:15);
  const height=item.heightKm!==undefined?Math.round(item.heightKm*4)/4:(item.expanded&&item.layer===2?({congestus:3.5,cumulonimbus:6,nimbostratus:2.5}[item.kind]??1.2):([8.5,4,1.2,.7][item.layer]??1.2));
  const shadeOptions=enhanced?{...options,height,layer:item.layer}:null;
  const aod=enhanced&&Number.isFinite(sun.cloudAod)?sun.cloudAod:null;
  const lightBearing=aod===null?rel:Math.round((item.bearing??55+item.x*250)/5)*5;
  const lightDepth=aod===null?depth:Math.round(item.depth/5)*5;
  const key=[item.name,alt,fixed?"fixed":az,fixed?0:rel,depth,fixed?0:Number(item.flip),enhanced?height:0,enhanced?options.haze:0,enhanced?options.incoming:0,aod,lightBearing,lightDepth].join("/");
  if(cache.has(key)){const hit=cache.get(key);cache.delete(key);cache.set(key,hit);return hit;}
  const c=createCanvas(entry.width,entry.height),ctx=c.getContext("2d"),im=ctx.createImageData(entry.width,entry.height);
  if(aod!==null){
   const lightKey=[alt,az,lightBearing,lightDepth,height,aod].join("/");
   if(!lightCache.has(lightKey)){
    lightCache.set(lightKey,atmosphericCloudLight.calculate(alt,az,lightBearing,lightDepth,height,aod));
    if(lightCache.size>160)lightCache.delete(lightCache.keys().next().value);
   }
   shadeOptions.physicalLight=lightCache.get(lightKey);
  }
  im.data.set(shadePixels(entry,alt,az,rel,depth,item.flip,fixed,shadeOptions));ctx.putImageData(im,0,0);
  cache.set(key,c);while(cache.size>160)cache.delete(cache.keys().next().value);return c;
 }
 function draw(canvas,items,sun,fixed,options={}){
  const ctx=canvas.getContext("2d"),w=canvas.width,h=options.skyHeight??canvas.height;ctx.clearRect(0,0,w,canvas.height);ctx.imageSmoothingEnabled=true;ctx.imageSmoothingQuality="high";
  const bounds = Number.isFinite(sun.cloudAod) ? [] : null;
  ctx.save();ctx.beginPath();ctx.rect(0,0,w,h);ctx.clip();
  for(const item of items){const im=sprite(item,sun,fixed,options),width=w*item.width;
   // Perspective: apparent cloud height proportional to width; flattened bank and cirrus.
   const height=item.heightFraction!==undefined?h*item.heightFraction:width*im.height/im.width*item.aspect*(!item.expanded?(item.kind==="cirrus"?.60:item.layer===3?.48:item.kind==="bank"?.80:1.04):item.layer===3?.48:["cirrus","cirrus_fibrous","cirrostratus","cirrocumulus"].includes(item.kind)?.72:["bank","stratus","altostratus","nimbostratus","stratocumulus"].includes(item.kind)?.86:["congestus","cumulonimbus"].includes(item.kind)?1.20:1.04);
   const x=w*item.x-width/2,y=h*item.y-height/2;
   ctx.save();ctx.globalAlpha=item.opacity;
   // Continuous one-piece deformation: a single filtered texture draw.
   // No horizontal strip boundaries, duplicated translucent edges or gaps.
   const d=options.deform?item.deformation:null;
   if(bounds && item.opacity>0){
    const heightRadius=height*(d?.height??1)/2;
    const widthRadius=width*(d?.stretch??1)/2+Math.abs(d?.shear??0)*heightRadius;
    bounds.push([w*item.x-widthRadius,h*item.y-heightRadius,w*item.x+widthRadius,h*item.y+heightRadius]);
   }
   if(d){
    const sw=width*d.stretch,sh=height*d.height,cx=w*item.x,cy=h*item.y;
    ctx.translate(cx,cy);if(item.flip)ctx.scale(-1,1);
    ctx.transform(1,0,d.shear,1,0,0);
    ctx.drawImage(im,-sw/2,-sh/2,sw,sh);
   }else if(item.flip){ctx.translate(x+width,y);ctx.scale(-1,1);ctx.drawImage(im,0,0,width,height);}
   else ctx.drawImage(im,x,y,width,height);
   ctx.restore();
  }
  ctx.restore();
  return bounds;
 }
 return {draw,cacheSize:()=>cache.size};
}
root.CloudRender={scene,solarWeights,shadePixels,makeRenderer};
})(typeof window!=="undefined"?window:globalThis);
