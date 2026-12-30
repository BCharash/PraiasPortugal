/* Persistent synthetic scene. Atmospheric time and display animation time remain independent.
   Position units km, speeds km/s, times seconds; E/N tangent-plane coordinates. */
(function(root){
"use strict";
const D=Math.PI/180,R=6371,A0=55,A1=305,clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),mix=(a,b,t)=>a+(b-a)*t;
const finite=Number.isFinite,wrap=a=>(a%360+360)%360,angle=(a,b)=>Math.abs(wrap(a-b+180)-180);
const smooth=(a,b,t)=>{const x=clamp((t-a)/(b-a),0,1);return x*x*(3-2*x)};
function windVector(speedKmh,from){return finite(speedKmh)&&finite(from)&&speedKmh>=0?{e:-speedKmh/3600*Math.sin(from*D),n:-speedKmh/3600*Math.cos(from*D)}:null;}
function interpolateWind(profile,h){
 const p=profile.filter(x=>finite(x.h)&&finite(x.e)&&finite(x.n)).sort((a,b)=>a.h-b.h);
 if(!p.length)return {e:0,n:0,source:'unavailable'};
 if(h<=p[0].h)return {...p[0]};if(h>=p.at(-1).h)return {...p.at(-1)};
 for(let i=1;i<p.length;i++)if(h<=p[i].h){const a=p[i-1],b=p[i],f=(h-a.h)/(b.h-a.h||1);return {e:mix(a.e,b.e,f),n:mix(a.n,b.n,f),source:a.source};}
}
// Render-only, deterministic subgrid velocity. No changes to forecast winds.
const pseudo=(id,salt)=>{let x=Math.imul(id+salt,0x45d9f3b);x=Math.imul(x^(x>>>16),0x45d9f3b);return ((x^(x>>>16))>>>0)/4294967295;};
function variation(c,strength=1){
 const phase=(c.motionAge??0)*(2*Math.PI/480),seed=c.id;
 const scale=1+strength*(.10*(2*pseudo(seed,17)-1)+.025*Math.sin(phase+pseudo(seed,62)*2*Math.PI));
 const angle=strength*(3*(2*pseudo(seed,41)-1)+Math.sin(phase*.75+pseudo(seed,88)*2*Math.PI))*D;
 return {e:scale*(c.vE*Math.cos(angle)+c.vN*Math.sin(angle)),n:scale*(c.vN*Math.cos(angle)-c.vE*Math.sin(angle))};
}
function project(c){
 const distance=Math.hypot(c.e,c.n),bearing=wrap(Math.atan2(c.e,c.n)/D);
 const arc=distance/R;
 const el=c.directional
  ?Math.atan2((R+c.h)*Math.cos(arc)-R,Math.max(.05,(R+c.h)*Math.sin(arc)))/D
  :Math.atan2(c.h-distance*distance/(2*R),Math.max(.05,distance))/D;
 const x=(bearing-A0)/(A1-A0),y=1-(el>=1?Math.sqrt(el/85):el/Math.sqrt(85));
 const width=2*Math.atan2(c.size/2,Math.max(.05,Math.hypot(distance,c.h)))/D/(A1-A0);
 // This panorama has no zenith projection: bearing becomes singular overhead.
 // Fade outside its reliable angular range, before a cloud can swing across.
 const zenithFade=1-smooth(60,78,el);
 const half=width*.65; // conservative margin for deformation and shear
 const edgeFade=smooth(-half,-half*.5,x)* (1-smooth(1+half*.5,1+half,x));
 const visibility=zenithFade*edgeFade;
 return {x,y,width,depth:distance,bearing,el,visibility,visible:el>-.5&&visibility>.001};
}
function groundDistance(h,el){const t=Math.tan(Math.max(.02,el)*D);return 2*h/(t+Math.sqrt(t*t+2*h/R));}
function deformation(c){
 // A continuous, seeded approximation to turbulent evolution. Distinct from wind
 // advection and weather family transitions. Slow near real time; bounded at fast demo.
 const phase=c.shapePhase??0,seed=c.id*2.39996323,kind=c.kind;
 const veil=["stratus","altostratus","cirrostratus","nimbostratus","bank"].includes(kind),fibrous=["cirrus","cirrus_fibrous","cirrocumulus"].includes(kind);
 const amp=veil?.045:fibrous?.08:.065;
 return {stretch:1+amp*Math.sin(phase*.78+seed),height:1+amp*1.35*Math.sin(phase*.63+seed+1.4),shear:amp*.47*Math.sin(phase*.71+seed*.8),ripple:amp*Math.sin(phase+seed*1.1),phase:phase*.85+seed};
}
function spriteAnchor(i){
 const h=([8.5,4,1.2,.7][i.layer]??1.2),el=85*Math.max(.015,1-i.y)**2,d=groundDistance(h,el),az=(55+i.x*250)*D;
 return {...i,h,e:d*Math.sin(az),n:d*Math.cos(az),size:2*Math.hypot(d,h)*Math.tan(Math.min(110,i.width*250)*D/2)};
}
class Scene{
 constructor({duration=12,max=96,variationEnabled=true}={}){this.variationEnabled=variationEnabled;this.variationBlend=variationEnabled?1:0;this.duration=duration;this.max=max;this.clouds=[];this.serial=0;this.wind=[];this.snapshot=null;this.last=null;this.mode='local';this.counts={matched:0,born:0,retired:0,unknown:0};}
 setWind(profile){
  if(this.wind===profile)return;
  this.wind=profile;
  for(const cloud of this.clouds)cloud.windAge=Infinity;
 }
 windAt(cloud,wind=this.wind){return typeof wind==="function"?wind(cloud):interpolateWind(wind,cloud.h);}
 create(a,initial=false){
  if(this.clouds.length>=this.max)return null;
  const w=this.windAt(a);
  const c={...a,anchor:{...a},id:++this.serial,shapePhase:0,motionAge:0,refE:a.e,refN:a.n,vE:w.e,vN:w.n,windSample:w,windAge:0,opacity:initial?a.opacity:0,targetOpacity:a.opacity,targetSize:a.size,targetH:a.h,targetName:a.name,targetKind:a.kind,oldName:null,morph:1,correctionE:0,correctionN:0,retire:false};
  const visual=variation(c,this.variationBlend);c.visualVE=visual.e;c.visualVN=visual.n;this.clouds.push(c);return c;
 }
 target(c,a,correct=false){
  c.anchor={...a};c.targetOpacity=a.opacity;c.targetSize=a.size;c.targetH=a.h;c.retire=false;
  if(a.directional)c.targetVerticalHalfKm=a.verticalHalfKm;
  if(c.targetName!==a.name){c.oldName=c.morph<.5&&c.oldName?c.oldName:(c.morph<1?c.targetName:c.name);c.oldKind=c.morph<.5&&c.oldKind?c.oldKind:(c.morph<1?c.targetKind:c.kind);c.targetName=a.name;c.targetKind=a.kind;c.morph=0;}
  if(correct){c.refE=a.e;c.refN=a.n;c.correctionE=a.e-c.e;c.correctionN=a.n-c.n;}
 }
 local(settings,initial=false){
  this.mode='local';this.last=settings;
  const target=root.CloudRender.scene(settings).map(spriteAnchor);
  for(const layer of [0,1,2]){const group=target.filter(a=>a.layer===layer);if(!group.length)continue;
   for(let j=0;j<Math.min(3,Math.ceil(group.length/5));j++){const a=group[j],v=this.windAt(a),az=(v.e>=0?22:335)*D,d=Math.max(2,Math.hypot(a.e,a.n)*(1+j*.35));target.push({...a,rank:100+j,e:d*Math.sin(az),n:d*Math.cos(az)});}
  }let born=0,matched=0,retired=0;
  for(const a of target){
   const c=this.clouds.find(c=>c.layer===a.layer&&c.rank===a.rank);
   if(c){this.target(c,a);matched++;}else if(this.create(a,initial))born++;
  }
  for(const c of this.clouds){if(!target.some(a=>a.rank===c.rank&&a.layer===c.layer)&&!c.retire){c.retire=true;c.targetOpacity=0;retired++;}}
  this.counts={matched,born,retired,unknown:0};return this.counts;
 }
 satellite(anchors,instant,knownAt,initial=false,revised=false){
  this.mode='satellite';if(this.snapshot!==null&&(instant<this.snapshot||(!revised&&instant===this.snapshot)))throw Error('Satellite scans must advance chronologically; reset to replay backwards');
  const dt=this.snapshot===null?0:(instant-this.snapshot)/1000,old=this.clouds.filter(c=>!c.retire),used=new Set();let matched=0,born=0,retired=0,unknown=0;
  // First-hit sprites are view anchors, not tracked meteorological objects. Match
  // against advected atmospheric references, allowing continuity at the prior anchor
  // as an explicitly lower-confidence representation match. Never use visual time.
  for(const c of old){
   c.prevE=c.refE;c.prevN=c.refN;
   const physical=this.windAt({e:c.refE,n:c.refN,h:c.anchor.h,windHeightKm:c.anchor.windHeightKm},this.snapshotWind??this.wind);
   // Treat long scan gaps as uncertain instead of extending an old vector indefinitely.
   const elapsed=Math.min(dt,1200);
   c.refE+=physical.e*elapsed;c.refN+=physical.n*elapsed;
  }
  const edges=[];
  for(let i=0;i<anchors.length;i++)for(const c of old){
   const a=anchors[i];if(c.layer!==a.layer)continue;
   const predicted=Math.hypot(c.refE-a.e,c.refN-a.n),stationary=Math.hypot(c.prevE-a.e,c.prevN-a.n);
   const gate=Math.max(5,Math.hypot(a.e,a.n)*.18),cost=Math.min(predicted,stationary+gate*.35)+Math.abs(c.h-a.h)*2;
   // Do not drag a visual object across the panorama to meet a new anchor.
   // Far corrections, especially after accelerated playback, get a crossfade.
   const p=project(c),q=project(a);
   const screenGap=Math.hypot((p.x-q.x)*250,p.el-q.el);
   if(cost<gate&&screenGap<=20&&Math.hypot(c.e-a.e,c.n-a.n)<=Math.max(3,Math.hypot(c.e,c.n)*.25))edges.push({i,c,cost});
  }
  edges.sort((a,b)=>a.cost-b.cost);const assigned=new Set();
  for(const edge of edges){if(assigned.has(edge.i)||used.has(edge.c.id))continue;assigned.add(edge.i);used.add(edge.c.id);this.target(edge.c,anchors[edge.i],true);edge.c.unresolvedScans=0;matched++;}
  // Reserve only a small bounded set of unknown anchors; retire redundant visual
  // representatives after a new scan, without asserting an observed cloud vanished.
  let reserved=0,replaced=0;
  for(const c of old)if(!used.has(c.id)){
   const state=knownAt(c.refE,c.refN);
   if(state==='unknown'&&(c.unresolvedScans??0)<1&&reserved<8){c.unresolvedScans=(c.unresolvedScans??0)+1;reserved++;unknown++;c.targetOpacity=Math.min(c.targetOpacity,.55);}
   else{c.retire=true;c.targetOpacity=0;retired++;if(state!=='clear')replaced++;}
  }
  // Old fading sprites remain for a graceful transition. If rapid updates exhaust
  // the hard cap, discard only already nearly invisible retired representatives.
  this.clouds=this.clouds.filter(c=>!(c.retire&&c.opacity<.012));
  let deferred=0;
  for(let i=0;i<anchors.length;i++)if(!assigned.has(i)){if(this.create(anchors[i],initial))born++;else deferred++;}
  this.snapshot=instant;this.snapshotWind=this.wind;this.counts={matched,born,retired,unknown,replaced,deferred};return this.counts;
 }
 step(realSeconds,multiplier){
  const dt=clamp(realSeconds,0,.25),motion=dt*clamp(multiplier,0,20),f=1-Math.exp(-dt*3/this.duration),windF=1-Math.exp(-dt/3);
  this.variationBlend=mix(this.variationBlend,this.variationEnabled?1:0,windF);
  for(const c of this.clouds){
   c.windAge+=motion;
   if(c.windAge>=3){c.windSample=this.windAt(c);c.windAge=0;}
   const v=c.windSample;
   if(motion>0&&(v.e||v.n))c.shapePhase+=dt*Math.min(.44,clamp(multiplier,0,20)*.022)*(.75+(c.id%7)*.065);
   c.vE=mix(c.vE,v.e,windF);c.vN=mix(c.vN,v.n,windF);
   c.motionAge+=motion;const visual=variation(c,this.variationBlend);c.visualVE=visual.e;c.visualVN=visual.n;
   c.e+=c.visualVE*motion+c.correctionE*f;c.n+=c.visualVN*motion+c.correctionN*f;c.correctionE*=1-f;c.correctionN*=1-f;
   c.opacity=mix(c.opacity,c.targetOpacity,f);c.size=mix(c.size,c.targetSize,f);c.h=mix(c.h,c.targetH,f);
   if(c.directional)c.verticalHalfKm=mix(c.verticalHalfKm,c.targetVerticalHalfKm??c.verticalHalfKm,f);
   if(c.morph<1){c.morph=Math.min(1,c.morph+dt/this.duration);if(c.morph===1){c.name=c.targetName;c.kind=c.targetKind;c.oldName=null;c.oldKind=null;}}
  }
  // A departing sprite is never teleported. Once well outside the view (or
  // past the zenith fade), replace it with a new identity starting upstream.
  if(this.mode==='local'&&this.last&&motion>0){
   const replacements=[];
   for(const c of this.clouds){
    const p=project(c),a=c.anchor,v=c.windSample,speed=Math.hypot(v.e,v.n);
    if(c.retire||p.visible||speed<1e-7||!finite(a.e))continue;
    const passed=(c.e-a.e)*v.e+(c.n-a.n)*v.n>0;
    const beyond=(p.x < -p.width*.75||p.x>1+p.width*.75||p.el>=78||p.el<=-.5||p.depth>230);
    if(!passed||!beyond)continue;
    let candidate={...a,h:c.h,size:c.targetSize,opacity:c.targetOpacity};
    const base=Math.max(2,Math.hypot(a.e,a.n)*.8);
    // Seek an upstream point, never loop the same object back into sight.
    for(let k=1;k<=8;k++){const d=base*k*.5;
     candidate={...candidate,e:a.e-v.e/speed*d,n:a.n-v.n/speed*d};
     if(!project(candidate).visible)break;
    }
    replacements.push({candidate,anchor:a});c.retire=true;c.opacity=0;c.targetOpacity=0;
   }
   this.clouds=this.clouds.filter(c=>!(c.retire&&c.opacity<.012));
   for(const {candidate,anchor} of replacements){const born=this.create(candidate,false);if(born)born.anchor={...anchor};}
  }
  this.clouds=this.clouds.filter(c=>!(c.retire&&c.opacity<.012));
 }
 activeTransition(){return this.clouds.some(c=>Math.abs(c.opacity-c.targetOpacity)>.012||Math.abs(c.size-c.targetSize)>.005||Math.abs(c.h-c.targetH)>.01||Math.hypot(c.correctionE,c.correctionN)>.005||c.morph<1);}
 items(){
  const out=[];for(const c of this.clouds){const p=project(c);if((c.directional?p.visibility<=.001:!p.visible)||c.opacity<.008)continue;
   const o={...c,...p,expanded:true,opacity:c.opacity*p.visibility,width:clamp(p.width,.003,.55),heightKm:c.h,deformation:deformation(c)};
   if(c.directional){
    const top=project({...c,h:c.h+c.verticalHalfKm}),base=project({...c,h:Math.max(0,c.h-c.verticalHalfKm)});
    if(top.el<=0)continue;
    o.topElevation=top.el;o.baseElevation=base.el;
    o.heightFraction=Math.max(.008,Math.min(.25,base.y-top.y));
   }
   if(c.morph<1){const f=smooth(0,1,c.morph);if(f<.99)out.push({...o,name:c.oldName??c.name,kind:c.oldKind??c.kind,opacity:o.opacity*(1-f)});if(f>.01)out.push({...o,name:c.targetName,kind:c.targetKind,opacity:o.opacity*f});}
   else out.push(o);
  }return out.sort((a,b)=>b.depth-a.depth);
 }
}
root.CloudMotion={Scene,windVector,interpolateWind,project,spriteAnchor,groundDistance,angle,deformation,variation};
})(typeof window==='undefined'?globalThis:window);
